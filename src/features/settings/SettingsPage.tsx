import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useRef, useState } from 'react';
import {
  backupFileName,
  backupRepo,
  bumpPersistenceProbe,
  cardsRepo,
  carnetFileName,
  getPersistenceProbe,
  loadBulkData,
  loadSampleData,
  settingsRepo,
  starterRepo,
  DIALECT_LABEL,
  TABLE_LABEL,
  VOICE_SPEAKERS,
  type Dialect,
  wipeAllData,
  type ImportResult,
  type TableName,
  type ValidationReport,
} from '../../data';
import type { ItemType, Settings } from '../../domain/types';
import { inferLessonWeekday, WEEKDAY_NAMES } from '../../domain/lessonDay';
import {
  useAudioTotalBytes,
  useLastBackupAt,
  useLessonDates,
  useSettings,
  useStarterStatus,
} from '../../hooks/data';
import { formatBytes } from '../../domain/audio/format';
import { fileExportMode, readFileAsText, shareTextFile } from '../../platform/files';
import { storagePersisted } from '../../platform/pwa';
import { isIOS, runtime, runtimeLabel } from '../../platform/runtime';
import { useInstall } from '../install/useInstall';
import {
  Button,
  Callout,
  Checkbox,
  LinkButton,
  Page,
  PageTitle,
  Section,
  SelectField,
  TextField,
  useToast,
} from '../../ui';
import s from './Settings.module.css';

const DEVTOOLS_KEY = 'darija.devtools';

const formatDate = (t: number) =>
  new Intl.DateTimeFormat('fr-FR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(t);

function ago(t: number, now = Date.now()): string {
  const days = Math.floor((now - t) / 86_400_000);
  if (days <= 0) return "aujourd'hui";
  if (days === 1) return 'hier';
  return `il y a ${days} jours`;
}

/** Réglages: backup (export / import), review and display options, themes, version. */
export function SettingsPage() {
  const settings = useSettings();
  const toast = useToast();
  const [devtools, setDevtools] = useState(
    () => import.meta.env.DEV || localStorage.getItem(DEVTOOLS_KEY) === '1',
  );
  const [taps, setTaps] = useState(0);

  const tapVersion = () => {
    const n = taps + 1;
    setTaps(n);
    if (n >= 5 && !devtools) {
      localStorage.setItem(DEVTOOLS_KEY, '1');
      setDevtools(true);
      toast('Outils de développement activés');
    }
  };

  return (
    <Page>
      <PageTitle>Réglages</PageTitle>

      <InstallSection />

      <BackupSection />

      {settings && <ReviewSettings settings={settings} />}

      <StarterSection />

      {settings && (
        <Section title="Écriture arabe">
          <div className={s.card}>
            <Checkbox
              label="Suggérer l'écriture arabe"
              checked={settings.suggestArabic}
              onChange={(v) => void settingsRepo.set({ suggestArabic: v })}
            />
            <p className={s.text}>
              Quand tu saisis la darija en lettres latines, l'application propose l'arabe : d'abord tes
              propres mots, puis un dictionnaire hors ligne. Rien n'est enregistré sans que tu touches la
              suggestion, et l'arabe reste marqué « suggéré » jusqu'à ce que tu le confirmes.
            </p>
          </div>
        </Section>
      )}


      <Section title="À propos">
        <button type="button" className={s.version} onClick={tapVersion}>
          Darija Companion · version {__APP_VERSION__} · {runtimeLabel()}
        </button>
        <p className={s.text}>
          Tes données restent uniquement sur cet appareil. La sauvegarde JSON est ta copie de secours.
        </p>
        <p className={s.text}>
          Suggestions d'écriture arabe et dictionnaire anglais → darija :{' '}
          <a href="https://github.com/darija-open-dataset/dataset" target="_blank" rel="noreferrer">
            Darija Open Dataset
          </a>
          , CC BY-NC 4.0 (© 2024 Aissam &amp; Hamza).
        </p>
        <p>
          Comparaison de la prononciation : Whisper (© OpenAI, licence MIT), adapté avec le Multilingual Spoken
          Words Corpus (MLCommons) et l'Arabic Speech Commands Dataset (A. Ghandoura), CC BY 4.0.
        </p>
        <p className={s.text}>
          Voix du vocabulaire marocain : {VOICE_SPEAKERS.join(', ')}, sur{' '}
          <a
            href="https://commons.wikimedia.org/wiki/Category:Lingua_Libre_pronunciation-ary"
            target="_blank"
            rel="noreferrer"
          >
            Lingua Libre
          </a>{' '}
          (Wikimedia Commons),{' '}
          <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.fr" target="_blank" rel="noreferrer">
            CC BY-SA 4.0
          </a>{' '}
          ou CC0. Extraits coupés et mis au même volume, sous la même licence.
        </p>
      </Section>

      {devtools && <DevTools />}
    </Page>
  );
}

/** "Installer l'application", while running in a browser tab (PWA_PLAN.md §5). */
function InstallSection() {
  const installer = useInstall();
  if (!installer.available) return null;
  return (
    <Section title="Application">
      <div className={s.card}>
        <Button block onClick={installer.install}>
          Installer l'application
        </Button>
        <p className={s.text}>
          Elle s'ouvre ensuite depuis ton écran d'accueil et marche sans internet, comme une vraie app.
        </p>
      </div>
      {installer.sheet}
    </Section>
  );
}

/** "Stockage protégé" from navigator.storage.persisted() (PWA_PLAN.md §8). Web only. */
function PersistenceStatus() {
  const [persisted, setPersisted] = useState<boolean | undefined>(undefined);
  useEffect(() => {
    let live = true;
    void storagePersisted().then((p) => live && setPersisted(p));
    return () => {
      live = false;
    };
  }, []);
  if (runtime() === 'apk' || persisted === undefined) return null;
  return (
    <p className={s.text}>
      {persisted ? 'Stockage protégé ✓' : 'Stockage non garanti — exporte régulièrement.'}
    </p>
  );
}

function BackupSection() {
  const toast = useToast();
  const last = useLastBackupAt();
  const fileInput = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [report, setReport] = useState<(ValidationReport & { fileName: string }) | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const audioBytes = useAudioTotalBytes();
  const [includeAudio, setIncludeAudio] = useState(true);
  const [carnetLessons, setCarnetLessons] = useState(false);

  const exportNow = async () => {
    setBusy(true);
    try {
      // Recordings left out on purpose: the file isn't a full backup.
      const complete = includeAudio || !audioBytes;
      const backup = await backupRepo.exportAll(Date.now(), { includeAudio: complete });
      const shared = await shareTextFile(backupFileName(), JSON.stringify(backup));
      // Only a file actually handed over, with everything in it, counts as "Dernière sauvegarde".
      if (shared && complete) await backupRepo.markBackedUp(backup.exportedAt);
      toast(
        !shared
          ? 'Export annulé'
          : complete
            ? 'Sauvegarde exportée'
            : 'Exportée sans les enregistrements : ce n’est pas une sauvegarde complète',
      );
    } catch (e) {
      toast(e instanceof Error ? `Export impossible : ${e.message}` : 'Export impossible');
    } finally {
      setBusy(false);
    }
  };

  const shareCarnet = async () => {
    setBusy(true);
    try {
      const carnet = await backupRepo.exportCarnet({ includeLessons: carnetLessons });
      const shared = await shareTextFile(carnetFileName(), JSON.stringify(carnet));
      toast(shared ? 'Carnet partagé' : 'Partage annulé');
    } catch (e) {
      toast(e instanceof Error ? `Partage impossible : ${e.message}` : 'Partage impossible');
    } finally {
      setBusy(false);
    }
  };

  const pick = async (file: File | undefined) => {
    setResult(null);
    if (!file) return;
    try {
      const text = await readFileAsText(file);
      let json: unknown;
      try {
        json = JSON.parse(text);
      } catch {
        setReport({
          ok: false,
          counts: {},
          errors: [{ message: "Ce fichier n'est pas du JSON valide." }],
          warnings: [],
          fileName: file.name,
        });
        return;
      }
      setReport({ ...backupRepo.validate(json), fileName: file.name });
    } finally {
      if (fileInput.current) fileInput.current.value = '';
    }
  };

  const runImport = async (mode: 'merge' | 'replace') => {
    if (!report?.backup) return;
    if (
      mode === 'replace' &&
      !window.confirm(
        'Remplacer toutes les données de cet appareil par celles de la sauvegarde ?\n\nTout ce qui n’est pas dans le fichier sera effacé.',
      )
    )
      return;
    setBusy(true);
    try {
      const r =
        mode === 'merge'
          ? await backupRepo.importMerge(report.backup)
          : await backupRepo.importReplace(report.backup);
      setResult(r);
      setReport(null);
      toast(mode === 'merge' ? 'Sauvegarde fusionnée' : 'Sauvegarde restaurée');
    } catch (e) {
      toast(e instanceof Error ? `Import impossible : ${e.message}` : 'Import impossible');
    } finally {
      setBusy(false);
    }
  };

  const mainTables: TableName[] = [
    'lessons',
    'items',
    'verbForms',
    'variants',
    'audioClips',
    'cards',
    'reviewLog',
    'toAsk',
  ];
  const isCarnet = report?.kind === 'carnet';

  return (
    <Section title="Sauvegarde">
      <div className={s.card}>
        <p className={s.text}>
          <span className={s.strong}>Dernière sauvegarde : </span>
          {last === undefined ? 'jamais' : `${formatDate(last)} (${ago(last)})`}
        </p>
        <PersistenceStatus />
        {!!audioBytes && (
          <Checkbox
            label={`Inclure les enregistrements audio (≈ ${formatBytes(audioBytes)})`}
            checked={includeAudio}
            onChange={setIncludeAudio}
          />
        )}
        {!!audioBytes && !includeAudio && (
          <p className={s.text}>
            Sans les enregistrements, l’export ne compte pas comme sauvegarde : la date ci-dessus et le rappel
            ne changent pas.
          </p>
        )}
        <Button block disabled={busy} onClick={() => void exportNow()}>
          Exporter une sauvegarde
        </Button>
        <p className={s.text}>
          {fileExportMode() === 'share'
            ? 'Le fichier s’ouvre dans le menu de partage : choisis Fichiers, Drive ou un e-mail.'
            : 'Le fichier JSON est téléchargé.'}{' '}
          Les enregistrements prennent environ 3 Ko par mot.
        </p>
      </div>

      <div className={s.card}>
        <span className={s.strong}>Partager mon carnet</span>
        <p className={s.text}>
          Pour donner tes mots, phrases et enregistrements à un autre élève. Ta progression, tes questions « À
          demander » et tes réglages restent ici.
        </p>
        <Checkbox label="Inclure les leçons" checked={carnetLessons} onChange={setCarnetLessons} />
        <Button variant="secondary" block disabled={busy} onClick={() => void shareCarnet()}>
          Partager mon carnet
        </Button>
        <p className={s.text}>
          Les enregistrements contiennent la voix de ton prof ou d’un natif : demande-lui avant de partager.
        </p>
      </div>

      <div className={s.card}>
        <div className={s.fileLabel}>
          <span className={s.strong}>Importer une sauvegarde</span>
          {/* The native picker reads « Choose File / No file chosen »: a styled button opens it instead. */}
          <Button variant="secondary" block disabled={busy} onClick={() => fileInput.current?.click()}>
            Choisir un fichier
          </Button>
          <input
            ref={fileInput}
            type="file"
            // iOS sometimes greys out .json files with a MIME list: no filter there, the import
            // validates the file anyway.
            accept={isIOS() ? undefined : 'application/json,.json'}
            className="visually-hidden"
            tabIndex={-1}
            aria-label="Choisir un fichier de sauvegarde"
            onChange={(e) => void pick(e.target.files?.[0])}
          />
        </div>

        {report && (
          <div className={s.report} aria-live="polite">
            <div className={s.strong}>{report.fileName}</div>
            {report.exportedAt !== undefined && (
              <div className={s.text}>Exportée le {formatDate(report.exportedAt)}</div>
            )}
            {report.ok ? (
              <>
                {isCarnet ? (
                  <p className={s.text}>
                    Carnet partagé : <b>{report.backup!.data.items.length}</b> éléments,{' '}
                    <b>{report.backup!.data.audioClips.length}</b> enregistrements. Ils arrivent comme
                    nouvelles cartes ; ta progression ne change pas.
                  </p>
                ) : (
                  <ul className={s.counts}>
                    {mainTables.map((t) => (
                      <li key={t}>
                        {TABLE_LABEL[t]} : <b>{report.backup!.data[t].length}</b>
                      </li>
                    ))}
                  </ul>
                )}
                {report.warnings.map((w, i) => (
                  <div key={i} className={s.warning}>
                    {w.message}
                  </div>
                ))}
                <Button block disabled={busy} onClick={() => void runImport('merge')}>
                  {isCarnet ? 'Ajouter ce carnet à mes données' : 'Fusionner avec mes données'}
                </Button>
                <p className={s.text}>
                  Ajoute ce qui manque ; pour un même élément, la version la plus récente gagne.
                </p>
                {!isCarnet && (
                  <Button variant="danger" block disabled={busy} onClick={() => void runImport('replace')}>
                    Tout remplacer par la sauvegarde
                  </Button>
                )}
              </>
            ) : (
              <Callout tone="accent" role="alert">
                <div className={s.strong}>Fichier refusé, rien n'a été importé.</div>
                <ul className={s.errors}>
                  {report.errors.map((e, i) => (
                    <li key={i}>{e.message}</li>
                  ))}
                </ul>
              </Callout>
            )}
          </div>
        )}

        {result && (
          <div className={s.report} role="status">
            <div className={s.strong}>
              {result.kind === 'carnet'
                ? 'Carnet ajouté'
                : result.mode === 'merge'
                  ? 'Fusion terminée'
                  : 'Restauration terminée'}
            </div>
            {result.kind === 'carnet' && (
              <p className={s.text}>
                {result.newCards ?? 0} nouvelle{(result.newCards ?? 0) > 1 ? 's' : ''} carte
                {(result.newCards ?? 0) > 1 ? 's' : ''} : elles entrent en révision au rythme des nouvelles
                cartes du jour.
              </p>
            )}
            <ul className={s.counts}>
              {mainTables
                .filter((t) => result.written[t] !== undefined)
                .map((t) => (
                  <li key={t}>
                    {TABLE_LABEL[t]} : {result.written[t]}{' '}
                    {result.mode === 'merge' ? 'ajouté(s) ou mis à jour' : ''}
                  </li>
                ))}
            </ul>
          </div>
        )}
      </div>
    </Section>
  );
}

/** Vocabulaire de départ: a Moroccan or Algerian set of beginner words, verbs and sentences. */
function StarterSection() {
  const toast = useToast();
  const status = useStarterStatus();
  const [dialect, setDialect] = useState<Dialect>('ma');
  const [counts, setCounts] = useState<Record<ItemType, number> | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    void starterRepo.counts().then((c) => live && setCounts(c));
    return () => {
      live = false;
    };
  }, []);

  if (status === undefined) return null;

  const add = async () => {
    setBusy(true);
    try {
      const r = await starterRepo.add(dialect);
      toast(
        `${r.added} élément${r.added > 1 ? 's' : ''} ajouté${r.added > 1 ? 's' : ''}` +
          (r.skipped ? ` (${r.skipped} déjà dans ton carnet)` : ''),
      );
    } catch (e) {
      toast(e instanceof Error ? `Ajout impossible : ${e.message}` : 'Ajout impossible');
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (
      !window.confirm(
        'Retirer du carnet les éléments du vocabulaire de départ que tu n’as pas encore révisés ?\n\nCeux que tu as révisés, modifiés ou mis dans une leçon restent.',
      )
    )
      return;
    setBusy(true);
    try {
      const r = await starterRepo.removeUntouched();
      toast(`${r.removed} élément${r.removed > 1 ? 's' : ''} retiré${r.removed > 1 ? 's' : ''}`);
    } catch (e) {
      toast(e instanceof Error ? `Retrait impossible : ${e.message}` : 'Retrait impossible');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Section title="Vocabulaire de départ">
      <div className={s.card}>
        {status ? (
          <>
            <p className={s.text}>
              <span className={s.strong}>{DIALECT_LABEL[status.dialect]} : </span>
              {status.count} élément{status.count > 1 ? 's' : ''} dans ton carnet, dont {status.reviewed} déjà
              révisé{status.reviewed > 1 ? 's' : ''}.
            </p>
            <Button variant="secondary" block disabled={busy} onClick={() => void remove()}>
              Retirer ceux pas encore révisés
            </Button>
            <p className={s.text}>Pour passer à l’autre darija, retire d’abord celle-ci.</p>
          </>
        ) : (
          <>
            <p className={s.text}>
              Pour commencer à parler :{' '}
              {counts
                ? `${counts.word} mots, ${counts.verb} verbes et ${counts.sentence} phrases`
                : 'des mots, des verbes et des phrases'}{' '}
              de tous les jours, classés par thème. Ils entrent en révision petit à petit, après les mots de
              tes leçons.
            </p>
            <SelectField
              label="Darija"
              value={dialect}
              onChange={(v) => setDialect(v as Dialect)}
              options={(['ma', 'dz'] as const).map((d) => ({ value: d, label: DIALECT_LABEL[d] }))}
            />
            <Button block disabled={busy} onClick={() => void add()}>
              Ajouter à mon carnet
            </Button>
            <p className={s.text}>
              Écrits par l’application, pas par un prof : fais-les vérifier en cours, et corrige-les si ton prof
              les dit autrement.
            </p>
          </>
        )}
      </div>
    </Section>
  );
}

function ReviewSettings({ settings }: { settings: Settings }) {
  const toast = useToast();
  const [newLimit, setNewLimit] = useState(String(settings.dailyNewLimit));
  const [size, setSize] = useState(String(settings.sessionSize));
  const lessonDates = useLessonDates();
  const inferred = lessonDates ? inferLessonWeekday(lessonDates) : null;
  // Monday first, as on a French calendar.
  const weekdays = [1, 2, 3, 4, 5, 6, 0];

  const saveNumber = async (key: 'dailyNewLimit' | 'sessionSize', raw: string, min: number, max: number) => {
    const n = Math.round(Number(raw));
    if (!Number.isFinite(n) || n < min || n > max) {
      toast(`Choisis un nombre entre ${min} et ${max}`);
      return;
    }
    await settingsRepo.set({ [key]: n });
  };

  return (
    <Section title="Révision">
      <div className={s.card}>
        <div className={s.twoCols}>
          <TextField
            label="Nouvelles cartes par jour"
            inputMode="numeric"
            compact
            value={newLimit}
            onChange={(v) => setNewLimit(v.replace(/\D/g, ''))}
            onBlur={() => void saveNumber('dailyNewLimit', newLimit, 0, 100)}
          />
          <TextField
            label="Cartes par séance"
            inputMode="numeric"
            compact
            value={size}
            onChange={(v) => setSize(v.replace(/\D/g, ''))}
            onBlur={() => void saveNumber('sessionSize', size, 1, 200)}
          />
        </div>
        <SelectField
          label="Jour de ta leçon"
          hint="Pour « Avant ta leçon » dans Pratiquer, et pour mettre une carte en pause."
          value={settings.lessonWeekday === null ? 'auto' : String(settings.lessonWeekday)}
          onChange={(v) => void settingsRepo.set({ lessonWeekday: v === 'auto' ? null : Number(v) })}
          options={[
            {
              value: 'auto',
              label: inferred === null ? 'Automatique' : `Automatique (${WEEKDAY_NAMES[inferred]})`,
            },
            ...weekdays.map((d) => ({ value: String(d), label: WEEKDAY_NAMES[d] })),
          ]}
        />
        <Checkbox
          label="Afficher l'arabe par défaut en révision"
          checked={settings.showArabicByDefault}
          onChange={(v) => void settingsRepo.set({ showArabicByDefault: v })}
        />
        <Checkbox
          label="Lecture automatique de l'audio"
          checked={settings.autoPlayAudio}
          onChange={(v) => void settingsRepo.set({ autoPlayAudio: v })}
        />
        <Checkbox
          label="Cartes « phrase à compléter » (un mot caché dans tes phrases)"
          checked={settings.enableCloze}
          onChange={(v) =>
            void settingsRepo.set({ enableCloze: v }).then(async () => {
              if (v) {
                const n = await cardsRepo.ensureClozeCards();
                toast(n ? `${n} carte${n > 1 ? 's' : ''} à compléter créée${n > 1 ? 's' : ''}` : 'Activé');
              }
            })
          }
        />
      </div>
    </Section>
  );
}

function DevTools() {
  const toast = useToast();
  const probe = useLiveQuery(() => getPersistenceProbe(), []);

  return (
    <Section title="Développement">
      <div className={s.card}>
        <div className={s.row}>
          <div>
            <div className={s.strong}>Test de persistance : {probe ?? '…'}</div>
            <div className={s.text}>
              Augmente la valeur, installe un nouvel APK par-dessus, vérifie qu'elle est restée.
            </div>
          </div>
          <Button size="sm" variant="secondary" onClick={() => void bumpPersistenceProbe()}>
            +1
          </Button>
        </div>
        <LinkButton to="/dev/ui" variant="secondary" size="sm" block>
          Galerie des composants
        </LinkButton>
        <LinkButton to="/dev/prononciation" variant="secondary" size="sm" block>
          Labo prononciation (calibrage)
        </LinkButton>
        <LinkButton to="/dev/alphabet" variant="secondary" size="sm" block>
          Studio alphabet (enregistrer les lettres)
        </LinkButton>
        <Button
          variant="secondary"
          size="sm"
          block
          onClick={() =>
            void loadSampleData()
              .then(() => toast('Données d’exemple chargées'))
              .catch((e: Error) => toast(e.message))
          }
        >
          Charger les données d'exemple
        </Button>
        <Button
          variant="secondary"
          size="sm"
          block
          onClick={() => {
            const t = performance.now();
            void loadBulkData(2000).then(() =>
              toast(`2 000 éléments ajoutés en ${Math.round(performance.now() - t)} ms`),
            );
          }}
        >
          Charger 2 000 éléments (performance)
        </Button>
        <Button
          variant="danger"
          size="sm"
          block
          onClick={() => {
            if (
              window.confirm('Tout effacer ? Leçons, éléments et révisions seront supprimés définitivement.')
            )
              void wipeAllData().then(() => toast('Données effacées'));
          }}
        >
          Tout effacer
        </Button>
      </div>
    </Section>
  );
}
