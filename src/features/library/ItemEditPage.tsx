import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { useLocation, useParams } from 'react-router-dom';
import { cardsRepo, categoriesRepo, itemsRepo, type ItemDetail } from '../../data';
import { lessonNumberLabel } from '../../domain/dates';
import { PERSONS, TENSES } from '../../domain/schemas';
import {
  TENSE_LABEL,
  type AudioClip,
  type Gender,
  type Item,
  type Person,
  type Tense,
  type Variant,
} from '../../domain/types';
import { useCategories, useItemCards, useItemDetail, useLessons, useOwnRecording } from '../../hooks/data';
import { afterOverlaysClosed } from '../../platform/backButton';
import { reviewLine } from './reviewLine';
import { useArabicSources, useArabicSuggestion } from '../../hooks/useArabicSuggestion';
import { suggestArabic } from '../../domain/translit/suggest';
import { under, useLeave, useUnsavedChangesGuard } from '../../platform/navigation';
import {
  ActionPill,
  ArabicField,
  ArabicSuggestion,
  Badge,
  BottomSheet,
  Button,
  Checkbox,
  FilterChip,
  GenderPicker,
  Icon,
  ItemRow,
  ListGroup,
  Page,
  PageHeader,
  PageTitle,
  Section,
  Segmented,
  TextArea,
  TextField,
  useAsyncAction,
  useToast,
} from '../../ui';
import { NotFound } from '../../app/NotFound';
import { ItemPicker } from './ItemPicker';
import { AudioField, type AudioTake } from '../audio/AudioField';
import s from './ItemEdit.module.css';

const TITLE = { word: 'Modifier le mot', verb: 'Modifier le verbe', sentence: 'Modifier la phrase' } as const;
const DISCARD =
  'Quitter sans enregistrer ?\n\nTes modifications (sens, darija, genre, arabe, prononciation, notes, conjugaison) seront perdues.';

/**
 * Edit form: the main fields first, saved with the bar that appears once something changed. The
 * other sections are collapsed rows with a one-line summary (SIMPLIFICATION_PLAN.md §4.2); each
 * opens in a sheet that saves itself (variants, links, themes, lessons, review and archive at once;
 * the conjugation with its own button, and its unsaved rows still count for the save bar).
 */
export function ItemEditPage() {
  const { itemId } = useParams();
  const detail = useItemDetail(itemId);
  const clip = useOwnRecording(itemId);
  if (detail === undefined || clip === undefined) return null;
  if (!detail) return <NotFound what="Cet élément" />;
  return <EditForm key={detail.item.id} detail={detail} savedClip={clip} />;
}

/** The recording in the form: unchanged, a new take (saved with the button), or removed. */
type AudioChange = { kind: 'keep' } | { kind: 'set'; take: AudioTake } | { kind: 'remove' };

type SheetName = 'variants' | 'conjugation' | 'links' | 'themes' | 'lessons' | 'review';

function EditForm({ detail, savedClip }: { detail: ItemDetail; savedClip: AudioClip | null }) {
  const { item } = detail;
  const leave = useLeave();
  const toast = useToast();
  const { busy, run } = useAsyncAction();
  const [french, setFrench] = useState(item.french);
  const [darijaLatin, setDarijaLatin] = useState(item.darijaLatin);
  const location = useLocation();
  // "+ arabe · suggestion" on the fiche: the field starts filled, still to be saved.
  const passed = (location.state as { suggestedArabic?: string } | null)?.suggestedArabic;
  const fromFiche = !item.darijaArabic && passed ? passed : undefined;
  const [darijaArabic, setDarijaArabic] = useState(item.darijaArabic ?? fromFiche ?? '');
  const [suggested, setSuggested] = useState<string | undefined>(
    fromFiche ?? (item.arabicOrigin === 'suggested' ? item.darijaArabic : undefined),
  );
  const arabicSources = useArabicSources();
  const suggestion = useArabicSuggestion(darijaArabic.trim() ? '' : darijaLatin, arabicSources);
  const [notes, setNotes] = useState(item.notes ?? '');
  const [gender, setGender] = useState<Gender | undefined>(item.type === 'word' ? item.gender : undefined);
  const [verified, setVerified] = useState(item.type === 'sentence' && !!item.verified);
  const [errors, setErrors] = useState<{ french?: string; darijaLatin?: string }>({});
  // Read once: Refaire replaces the clip on save; the old one stays until then.
  const [initialClip] = useState(savedClip);
  const [audio, setAudio] = useState<AudioChange>({ kind: 'keep' });
  const shownAudio: AudioTake | null =
    audio.kind === 'set' ? audio.take : audio.kind === 'remove' ? null : initialClip;
  const prof = detail.variants.find((v) => v.source === 'prof');
  const fiche = `/element/${item.id}`;
  // Opened from the library, the fiche, a review…: leave to wherever we came from.
  const leaveForm = () => leave.back(fiche);
  // Verbs: the conjugation sheet has its own button, but its rows live here, so closing the sheet
  // keeps them and unsaved rows count as unsaved changes (the guard asks, the save bar saves them).
  const conjugation = useVerbFormsDraft(item.id, detail.verbForms);
  const formsChanged = item.type === 'verb' && conjugation.changed;
  const [sheet, setSheet] = useState<SheetName | null>(null);
  const close = () => setSheet(null);
  // Leaving from a sheet (archive, delete) waits for the sheet's history entry to be gone.
  const [then, setThen] = useState<(() => void) | null>(null);
  useEffect(() => {
    if (sheet || !then) return;
    setThen(null);
    afterOverlaysClosed(then);
  }, [sheet, then]);
  const closeSheetThen = (fn: () => void) => {
    setThen(() => fn);
    close();
  };

  const mainDirty =
    french !== item.french ||
    darijaLatin !== item.darijaLatin ||
    darijaArabic !== (item.darijaArabic ?? '') ||
    notes !== (item.notes ?? '') ||
    (item.type === 'word' && gender !== item.gender) ||
    (item.type === 'sentence' && verified !== !!item.verified) ||
    audio.kind === 'set' ||
    (audio.kind === 'remove' && !!initialClip);
  const dirty = mainDirty || formsChanged;
  // Unsaved main fields or conjugation: any way of leaving (back link, Fiche, tabs, Android / browser back) asks first.
  const allowLeave = useUnsavedChangesGuard(dirty, DISCARD);

  const save = (e: FormEvent) => {
    e.preventDefault();
    const errs: typeof errors = {};
    if (!french.trim()) errs.french = 'Champ obligatoire';
    if (!darijaLatin.trim()) errs.darijaLatin = 'Champ obligatoire';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    const audioOpt =
      audio.kind === 'set'
        ? { audio: audio.take }
        : audio.kind === 'remove' && initialClip
          ? { audio: null }
          : {};
    void run(async () => {
      if (mainDirty)
        await itemsRepo.update(
          item.id,
          {
            french,
            darijaLatin,
            darijaArabic,
            // Still the tapped suggestion → "suggested"; edited by hand → confirmed.
            arabicOrigin: suggested && darijaArabic.trim() === suggested.trim() ? 'suggested' : null,
            notes,
            ...(item.type === 'word' ? { gender: gender ?? null } : {}),
            ...(item.type === 'sentence' ? { verified } : {}),
          },
          audioOpt,
        );
      if (formsChanged) await conjugation.persist();
      toast('Enregistré');
      allowLeave();
      leaveForm();
    });
  };

  return (
    <Page withHeader>
      <PageHeader
        backLabel={dirty ? 'Annuler' : 'Retour'}
        onBack={leaveForm}
        action={<ActionPill onClick={() => leave.up(fiche)}>Fiche</ActionPill>}
      />
      <PageTitle>{TITLE[item.type]}</PageTitle>

      <form id="item-edit" className={s.form} onSubmit={save} noValidate>
        <TextField label="Sens en français" value={french} onChange={setFrench} error={errors.french} />
        <TextField
          label="Darija (forme affichée)"
          latinDarija
          value={darijaLatin}
          onChange={setDarijaLatin}
          error={errors.darijaLatin}
          hint={
            prof && prof.darijaLatin !== darijaLatin
              ? `La forme du prof « ${prof.darijaLatin} » est conservée.`
              : undefined
          }
        />
        {item.type === 'word' && <GenderPicker value={gender} onChange={setGender} />}
        {suggestion && (
          <ArabicSuggestion
            suggestion={suggestion}
            onApply={(a) => {
              setDarijaArabic(a);
              setSuggested(a);
            }}
          />
        )}
        <ArabicField
          label="Écriture arabe"
          value={darijaArabic}
          onChange={setDarijaArabic}
          hint={
            suggested && darijaArabic.trim() === suggested.trim()
              ? 'Suggestion : vérifie-la, elle reste marquée « suggérée » tant que tu ne la modifies pas.'
              : undefined
          }
        />
        <AudioField
          itemType={item.type}
          value={shownAudio}
          onChange={(take) => setAudio(take ? { kind: 'set', take } : { kind: 'remove' })}
        />
        <TextArea
          label={item.type === 'sentence' ? 'Contexte / note' : 'Notes du prof'}
          value={notes}
          onChange={setNotes}
          placeholder="usage, registre, variante…"
        />
        {item.type === 'sentence' && (
          <Checkbox label="Vérifiée par le prof" checked={verified} onChange={setVerified} />
        )}
      </form>
      {/* Only the fields above wait for this button; the sections below save at once. */}
      {dirty && (
        <>
          <div className={s.saveBar}>
            <div className={s.saveInner}>
              <span className={s.saveLabel}>Modifications non enregistrées</span>
              <Button type="submit" form="item-edit" disabled={busy}>
                Enregistrer
              </Button>
            </div>
          </div>
          <div className={s.saveSpacer} aria-hidden />
        </>
      )}

      <SectionRows detail={detail} formsChanged={formsChanged} onOpen={setSheet} />

      <SectionSheet open={sheet === 'variants'} title="Variantes et orthographes" onClose={close}>
        <Variants
          itemId={item.id}
          variants={detail.variants}
          current={item.darijaLatin}
          onPreferred={(v) => {
            setDarijaLatin(v.darijaLatin);
            if (v.darijaArabic) setDarijaArabic(v.darijaArabic);
          }}
        />
      </SectionSheet>
      {item.type === 'verb' && (
        <SectionSheet open={sheet === 'conjugation'} title="Conjugaison" onClose={close} saved={false}>
          <VerbForms draft={conjugation} />
        </SectionSheet>
      )}
      <SectionSheet open={sheet === 'links'} title="Liés" onClose={close}>
        {item.type === 'sentence' && <SentenceLinks detail={detail} />}
        <RelatedItems detail={detail} />
      </SectionSheet>
      <SectionSheet open={sheet === 'themes'} title="Thèmes et situations" onClose={close}>
        <Themes itemId={item.id} selected={detail.categories.map((c) => c.id)} />
      </SectionSheet>
      <SectionSheet open={sheet === 'lessons'} title="Leçons" onClose={close}>
        <Lessons itemId={item.id} selected={detail.lessons.map((l) => l.id)} />
      </SectionSheet>
      <SectionSheet open={sheet === 'review'} title="Révision et archivage" onClose={close}>
        <ReviewReset itemId={item.id} />
        <Danger item={item} allowLeave={allowLeave} closeSheetThen={closeSheetThen} />
      </SectionSheet>
    </Page>
  );
}

/** A section of the edit page, in a sheet; Back closes it (its own history entry). */
function SectionSheet({
  open,
  title,
  onClose,
  saved = true,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  /** Changes apply at once: say so under the title. */
  saved?: boolean;
  children: ReactNode;
}) {
  return (
    <BottomSheet open={open} auto title={title} onClose={onClose}>
      <div className={s.sheetBody}>
        {saved && <span className={s.auto}>Enregistré aussitôt.</span>}
        {children}
      </div>
    </BottomSheet>
  );
}

const names = (xs: string[], none = '—') => (xs.length ? xs.join(', ') : none);

/** The collapsed sections, each with a one-line summary ("Thèmes · Café, Nourriture"). */
function SectionRows({
  detail,
  formsChanged,
  onOpen,
}: {
  detail: ItemDetail;
  formsChanged: boolean;
  onOpen: (name: SheetName) => void;
}) {
  const { item } = detail;
  const cards = useItemCards(item.id);
  const others = detail.variants.filter((v) => v.darijaLatin !== item.darijaLatin).map((v) => v.darijaLatin);
  const linked = [...(item.type === 'sentence' ? detail.usedItems : []), ...detail.related].map(
    (r) => r.darijaLatin,
  );
  if (item.type === 'sentence' && detail.replyTo) linked.push(`réponse : ${detail.replyTo.darijaLatin}`);
  const n = detail.verbForms.length;
  const rows: Array<{ name: SheetName; title: string; summary: string } | false> = [
    { name: 'variants', title: 'Variantes', summary: names(others, 'Aucune autre forme') },
    item.type === 'verb' && {
      name: 'conjugation',
      title: 'Conjugaison',
      summary: formsChanged
        ? 'Modifications non enregistrées'
        : n
          ? `${n} forme${n > 1 ? 's' : ''} saisie${n > 1 ? 's' : ''}`
          : 'Aucune forme saisie',
    },
    { name: 'links', title: 'Liés', summary: names(linked) },
    { name: 'themes', title: 'Thèmes', summary: names(detail.categories.map((c) => c.name)) },
    {
      name: 'lessons',
      title: 'Leçons',
      summary: names(detail.lessons.map((l) => `Leçon ${lessonNumberLabel(l.number)}`)),
    },
    {
      name: 'review',
      title: 'Révision et archivage',
      summary: item.archivedAt ? 'Archivé' : reviewLine(cards),
    },
  ];
  return (
    <ListGroup>
      {rows.map(
        (r) =>
          r && (
            <ItemRow
              key={r.name}
              title={r.title}
              subtitle={r.summary}
              onClick={() => onOpen(r.name)}
              trailing={<Icon name="chevronRight" size={16} />}
            />
          ),
      )}
    </ListGroup>
  );
}

/** "Réinitialiser la révision", moved here from the fiche (SIMPLIFICATION_PLAN.md §4.3). */
function ReviewReset({ itemId }: { itemId: string }) {
  const data = useItemCards(itemId);
  const toast = useToast();
  if (!data) return null;
  return (
    <div className={s.reviewReset}>
      <div>{reviewLine(data)}</div>
      {data.status !== 'new' && (
        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            if (
              !window.confirm(
                'Réinitialiser la révision de cet élément ? Il repartira comme nouveau (l’historique est gardé).',
              )
            )
              return;
            void cardsRepo.reset(itemId).then(() => toast('Révision réinitialisée'));
          }}
        >
          Réinitialiser la révision
        </Button>
      )}
    </div>
  );
}

/** Variants: mark preferred (never deletes alternatives), add, edit, delete (not the prof form). */
function Variants({
  itemId,
  variants,
  current,
  onPreferred,
}: {
  itemId: string;
  variants: Variant[];
  current: string;
  /** The shown form changed: keep the main fields above in step. */
  onPreferred: (v: Variant) => void;
}) {
  const toast = useToast();
  const [editing, setEditing] = useState<string | 'new' | null>(null);
  // Optimistic choice until the database answers (the radio must not snap back).
  const [chosen, setChosen] = useState<string | null>(null);
  useEffect(() => setChosen(null), [current]);
  const preferredId =
    chosen ?? (variants.find((v) => v.isPreferred) ?? variants.find((v) => v.darijaLatin === current))?.id;

  return (
    <>
      <div className={s.list}>
        {variants.map((v) =>
          editing === v.id ? (
            <VariantForm
              key={v.id}
              variant={v}
              onCancel={() => setEditing(null)}
              onSave={async (patch) => {
                await itemsRepo.updateVariant(v.id, patch);
                setEditing(null);
                toast('Variante mise à jour');
              }}
            />
          ) : (
            <div key={v.id} className={s.variantRow}>
              <label className={s.radio}>
                <input
                  type="radio"
                  name={`preferred-${itemId}`}
                  checked={v.id === preferredId}
                  onChange={() => {
                    setChosen(v.id);
                    onPreferred(v);
                    void itemsRepo
                      .setPreferredVariant(v.id)
                      .then(() => toast(`Forme préférée : ${v.darijaLatin}`));
                  }}
                  aria-label={`Préférer ${v.darijaLatin}`}
                />
              </label>
              <div className={s.variantMain}>
                <div className={s.variantDj}>
                  {v.darijaLatin}
                  {v.darijaArabic && (
                    <span className="ar" lang="ar">
                      {' '}
                      {v.darijaArabic}
                    </span>
                  )}
                </div>
                <div className={s.variantMeta}>
                  {v.source === 'prof' ? <Badge tone="tint">Forme du prof · conservée</Badge> : v.source}
                  {v.notes ? ` · ${v.notes}` : ''}
                </div>
              </div>
              <Button variant="ghost" size="xs" onClick={() => setEditing(v.id)}>
                Modifier
              </Button>
              {v.source !== 'prof' && (
                <Button
                  variant="ghost"
                  size="xs"
                  onClick={() => {
                    if (!window.confirm(`Supprimer la variante « ${v.darijaLatin} » ?`)) return;
                    void itemsRepo.deleteVariant(v.id).then(() => toast('Variante supprimée'));
                  }}
                >
                  Supprimer
                </Button>
              )}
            </div>
          ),
        )}
      </div>
      {editing === 'new' ? (
        <VariantForm
          onCancel={() => setEditing(null)}
          onSave={async (v) => {
            await itemsRepo.addVariant(itemId, {
              darijaLatin: v.darijaLatin ?? '',
              darijaArabic: v.darijaArabic,
              source: v.source || 'autre',
              notes: v.notes,
            });
            setEditing(null);
            toast('Variante ajoutée');
          }}
        />
      ) : (
        <Button variant="secondary" size="sm" onClick={() => setEditing('new')}>
          + Ajouter une variante
        </Button>
      )}
      <div className={s.help}>
        La forme choisie devient celle affichée partout. Aucune variante n'est supprimée en changeant de
        préférée.
      </div>
    </>
  );
}

function VariantForm({
  variant,
  onSave,
  onCancel,
}: {
  variant?: Variant;
  onSave: (v: {
    darijaLatin?: string;
    darijaArabic?: string;
    source?: string;
    notes?: string;
  }) => Promise<void>;
  onCancel: () => void;
}) {
  const isProf = variant?.source === 'prof';
  const [latin, setLatin] = useState(variant?.darijaLatin ?? '');
  const [arabic, setArabic] = useState(variant?.darijaArabic ?? '');
  const [source, setSource] = useState(variant?.source ?? 'manuel');
  const [notes, setNotes] = useState(variant?.notes ?? '');
  return (
    <form
      className={s.subForm}
      onSubmit={(e) => {
        e.preventDefault();
        if (!latin.trim()) return;
        void onSave({ darijaLatin: latin, darijaArabic: arabic, source, notes });
      }}
    >
      <TextField
        label="Darija"
        latinDarija
        compact
        autoFocus={!variant}
        value={latin}
        onChange={setLatin}
        disabled={isProf}
        hint={isProf ? 'La forme du prof ne se modifie pas.' : undefined}
      />
      <ArabicField label="Écriture arabe" compact value={arabic} onChange={setArabic} />
      {!isProf && (
        <TextField label="Source (manuel, région, personne…)" compact value={source} onChange={setSource} />
      )}
      <TextField label="Note" compact light value={notes} onChange={setNotes} />
      <div className={s.row}>
        <Button type="submit" size="sm" disabled={!latin.trim()}>
          Enregistrer
        </Button>
        <Button variant="ghost" size="sm" onClick={onCancel}>
          Annuler
        </Button>
      </div>
    </form>
  );
}

type FormsState = Record<
  Tense,
  Partial<Record<Person, { latin: string; arabic: string; suggested?: string }>>
>;

function toState(forms: ItemDetail['verbForms']): FormsState {
  const st: FormsState = { accompli: {}, inaccompli: {} };
  for (const f of forms)
    st[f.tense][f.person] = {
      latin: f.darijaLatin,
      arabic: f.darijaArabic ?? '',
      suggested: f.arabicOrigin === 'suggested' ? f.darijaArabic : undefined,
    };
  return st;
}

/**
 * The conjugation rows being edited: all 8 persons of both tenses. Only filled rows are saved,
 * cleared rows are deleted, in one transaction. Owned by the page, so closing the sheet keeps them.
 */
function useVerbFormsDraft(verbId: string, forms: ItemDetail['verbForms']) {
  const [state, setState] = useState<FormsState>(() => toState(forms));
  const key = forms.map((f) => `${f.id}:${f.updatedAt}`).join(',');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => setState(toState(forms)), [key]);

  const changed = TENSES.some((t) =>
    PERSONS.some((p) => {
      const cur = state[t][p] ?? { latin: '', arabic: '' };
      const orig = forms.find((f) => f.tense === t && f.person === p);
      return (
        cur.latin.trim() !== (orig?.darijaLatin ?? '') || cur.arabic.trim() !== (orig?.darijaArabic ?? '')
      );
    }),
  );

  const persist = async () => {
    const set: Parameters<typeof itemsRepo.saveVerbForms>[1]['set'] = [];
    const remove: string[] = [];
    for (const t of TENSES)
      for (const p of PERSONS) {
        const cur = state[t][p];
        const orig = forms.find((f) => f.tense === t && f.person === p);
        if (cur?.latin.trim()) {
          if (cur.latin.trim() !== orig?.darijaLatin || cur.arabic.trim() !== (orig?.darijaArabic ?? ''))
            set.push({
              tense: t,
              person: p,
              darijaLatin: cur.latin,
              darijaArabic: cur.arabic,
              arabicOrigin: cur.suggested && cur.arabic.trim() === cur.suggested.trim() ? 'suggested' : null,
            });
        } else if (orig) {
          remove.push(orig.id);
        }
      }
    await itemsRepo.saveVerbForms(verbId, { set, remove });
  };
  return { state, setState, changed, persist };
}

function VerbForms({ draft }: { draft: ReturnType<typeof useVerbFormsDraft> }) {
  const { state, setState, changed, persist } = draft;
  const toast = useToast();
  const { busy, run } = useAsyncAction();
  const [tense, setTense] = useState<Tense>('inaccompli');
  const arabicSources = useArabicSources();

  return (
    <>
      <Segmented<Tense>
        variant="sunken"
        label="Temps"
        value={tense}
        onChange={setTense}
        options={TENSES.map((t) => ({ value: t, label: TENSE_LABEL[t] }))}
      />
      <div className={s.forms}>
        {PERSONS.map((p) => {
          const f = state[tense][p] ?? { latin: '', arabic: '' };
          const set = (patch: Partial<typeof f>) =>
            setState({ ...state, [tense]: { ...state[tense], [p]: { ...f, ...patch } } });
          return (
            <div key={p} className={s.formRowWrap}>
              <div className={s.formRow}>
                <span className={s.person}>{p}</span>
                <input
                  className={s.formInput}
                  aria-label={`${TENSE_LABEL[tense]}, ${p}, darija`}
                  placeholder="non saisi"
                  autoCapitalize="off"
                  autoCorrect="off"
                  spellCheck={false}
                  value={f.latin}
                  onChange={(e) => set({ latin: e.target.value })}
                />
                <input
                  className={`${s.formInput} ${s.formAr} ar`}
                  aria-label={`${TENSE_LABEL[tense]}, ${p}, arabe`}
                  dir="rtl"
                  lang="ar"
                  value={f.arabic}
                  onChange={(e) => set({ arabic: e.target.value })}
                />
              </div>
              {arabicSources && f.latin.trim() && !f.arabic.trim() && (
                <RowSuggestion
                  latin={f.latin}
                  sources={arabicSources}
                  onApply={(arabic) => set({ arabic, suggested: arabic })}
                />
              )}
            </div>
          );
        })}
      </div>
      <Button
        variant="secondary"
        size="sm"
        disabled={!changed || busy}
        onClick={() =>
          void run(async () => {
            await persist();
            toast('Conjugaison enregistrée');
          })
        }
      >
        Enregistrer la conjugaison
      </Button>
    </>
  );
}

function SentenceLinks({ detail }: { detail: ItemDetail }) {
  const { item, usedItems, replyTo } = detail;
  const toast = useToast();
  const setUsed = (ids: string[]) => void itemsRepo.setUsedItems(item.id, ids);
  return (
    <>
      <Section title="Mots et verbes utilisés" small>
        <ItemPicker
          label="Chercher un mot ou un verbe à lier"
          placeholder="Chercher un mot ou un verbe"
          types={['word', 'verb']}
          selected={usedItems}
          onAdd={(i) => setUsed([...usedItems.map((u) => u.id), i.id])}
          onRemove={(i) => setUsed(usedItems.filter((u) => u.id !== i.id).map((u) => u.id))}
        />
      </Section>
      <Section title="Réponse possible" small>
        <div className={s.help}>
          Si cette phrase est une question que tu pourrais entendre, choisis la réponse à proposer
          (situations).
        </div>
        <ItemPicker
          label="Chercher une phrase réponse"
          placeholder="Chercher une phrase"
          types={['sentence']}
          single
          excludeIds={[item.id]}
          selected={replyTo ? [replyTo] : []}
          onAdd={(i) => void itemsRepo.update(item.id, { replyToId: i.id }).then(() => toast('Réponse liée'))}
          onRemove={() => void itemsRepo.update(item.id, { replyToId: '' })}
        />
      </Section>
    </>
  );
}

function RelatedItems({ detail }: { detail: ItemDetail }) {
  const { item, related } = detail;
  return (
    <Section title="Éléments liés" small>
      <ItemPicker
        label="Chercher un élément lié"
        selected={related}
        excludeIds={[item.id]}
        onAdd={(i) => void itemsRepo.linkRelated(item.id, i.id)}
        onRemove={(i) => void itemsRepo.unlinkRelated(item.id, i.id)}
      />
    </Section>
  );
}

function Themes({ itemId, selected }: { itemId: string; selected: string[] }) {
  const categories = useCategories();
  const [newTheme, setNewTheme] = useState<string | null>(null);
  const toggle = (id: string) =>
    void itemsRepo.setCategories(
      itemId,
      selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id],
    );
  const add = async () => {
    if (newTheme?.trim()) {
      const c = await categoriesRepo.create(newTheme);
      await itemsRepo.setCategories(itemId, [...new Set([...selected, c.id])]);
    }
    setNewTheme(null);
  };
  return (
    <>
      <div className={s.chips}>
        {categories?.map((c) => (
          <FilterChip key={c.id} selected={selected.includes(c.id)} onClick={() => toggle(c.id)}>
            {c.isSituation ? `${c.name} (situation)` : c.name}
          </FilterChip>
        ))}
        {newTheme === null && (
          <FilterChip tone="dashed" onClick={() => setNewTheme('')}>
            + Thème
          </FilterChip>
        )}
      </div>
      {newTheme !== null && (
        <div className={s.row}>
          <TextField
            label="Nouveau thème"
            compact
            autoFocus
            value={newTheme}
            onChange={setNewTheme}
            className={s.grow}
          />
          <Button size="sm" variant="dark" onClick={() => void add()}>
            Ajouter
          </Button>
        </div>
      )}
    </>
  );
}

function Lessons({ itemId, selected }: { itemId: string; selected: string[] }) {
  const lessons = useLessons();
  if (!lessons?.length) return <div className={s.help}>Aucune leçon pour l'instant.</div>;
  const toggle = (id: string) =>
    void itemsRepo.setLessons(
      itemId,
      selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id],
    );
  return (
    <div className={s.chips}>
      {lessons.map((l) => (
        <FilterChip key={l.id} selected={selected.includes(l.id)} onClick={() => toggle(l.id)}>
          {lessonNumberLabel(l.number)} · {l.title}
        </FilterChip>
      ))}
    </div>
  );
}

function Danger({
  item,
  allowLeave,
  closeSheetThen,
}: {
  item: Item;
  allowLeave: () => void;
  /** Closes the sheet it lives in, then runs the navigation once the sheet's history entry is gone. */
  closeSheetThen: (fn: () => void) => void;
}) {
  const toast = useToast();
  const leave = useLeave();
  const { busy, run } = useAsyncAction();
  const fiche = `/element/${item.id}`;
  return (
    <section className={s.danger}>
      {item.archivedAt ? (
        <Button
          variant="secondary"
          block
          disabled={busy}
          onClick={() =>
            void run(async () => {
              await itemsRepo.unarchive(item.id);
              toast('Désarchivé');
            })
          }
        >
          Désarchiver
        </Button>
      ) : (
        <Button
          variant="secondary"
          block
          disabled={busy}
          onClick={() =>
            void run(async () => {
              await itemsRepo.archive(item.id);
              toast('Archivé : retiré des listes et des révisions');
              closeSheetThen(() => leave.up(fiche));
            })
          }
        >
          Archiver
        </Button>
      )}
      <div className={s.help}>Archiver retire l'élément des listes et des révisions, sans rien effacer.</div>
      <Button
        variant="danger"
        block
        disabled={busy}
        onClick={() => {
          if (
            !window.confirm(
              `Supprimer définitivement « ${item.darijaLatin} » ?\n\nSes variantes, formes, liens et son historique de révision seront effacés. Cette action est irréversible.`,
            )
          )
            return;
          void run(async () => {
            await itemsRepo.deletePermanently(item.id);
            toast('Élément supprimé');
            allowLeave();
            // Back past the deleted item's pages (fiche, this form), to where the learner was before.
            closeSheetThen(() => leave.afterDelete(under(fiche), '/bibliotheque'));
          });
        }}
      >
        Supprimer définitivement
      </Button>
    </section>
  );
}

function RowSuggestion({
  latin,
  sources,
  onApply,
}: {
  latin: string;
  sources: NonNullable<ReturnType<typeof useArabicSources>>;
  onApply: (arabic: string) => void;
}) {
  const suggestion = suggestArabic(latin, sources);
  if (!suggestion) return null;
  return (
    <div className={s.formSuggestion}>
      <ArabicSuggestion compact suggestion={suggestion} onApply={onApply} />
    </div>
  );
}
