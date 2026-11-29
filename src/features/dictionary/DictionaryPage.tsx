import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { toAskRepo } from '../../data';
import { keyWords } from '../../domain/dictionary/normalize';
import type { DictEntry } from '../../domain/dictionary/types';
import { emptyForms } from '../capture/draft';
import { useLessonSummaries, useSettings } from '../../hooks/data';
import { useDictionary, type DictionaryHit } from '../../hooks/useDictionary';
import {
  Button,
  Callout,
  Icon,
  IconButton,
  ListGroup,
  Page,
  SearchField,
  SectionTitle,
  TypeTag,
  useToast,
} from '../../ui';
import { useQuickAdd } from '../capture/QuickAddContext';
import { askText, headword, notFoundText, POS_TAG, themeLabel } from './labels';
import { addRecent, clearRecent, readRecent, type RecentSearch } from './recent';
import s from './Dictionary.module.css';

/** A search that stays on screen this long counts as a recent search. */
const RECENT_AFTER_MS = 1200;

/**
 * "Comment on dit… ?" — English → Darija look-up in DODa (DICTIONARY_PLAN.md §2). Results are
 * proposals: one tap adds one to Quick Add (French left to the learner) or to *À demander*.
 */
export function DictionaryPage() {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const navigate = useNavigate();
  const toast = useToast();
  const quickAdd = useQuickAdd();
  const settings = useSettings();
  const summaries = useLessonSummaries();
  const dict = useDictionary(q);
  const [arabicShown, setArabicShown] = useState(false);
  const [recent, setRecent] = useState<RecentSearch[]>(readRecent);
  const [askedNotFound, setAskedNotFound] = useState<string | null>(null);
  const lastRecorded = useRef<string | undefined>(undefined);

  const showArabic = !!settings?.showArabicByDefault || arabicShown;
  const latest = summaries?.[0];
  const defaultLessonId = latest?.lesson.status === 'in_progress' ? latest.lesson.id : null;
  const settledQuery = dict.query.trim();
  const ready = dict.status === 'ready' && settledQuery === q.trim();
  const direct = dict.results.filter((r) => r.level !== 'phrase');
  const phrases = dict.results.filter((r) => r.level === 'phrase');

  const setQuery = (v: string) => {
    const next = new URLSearchParams(params);
    if (v) next.set('q', v);
    else next.delete('q');
    setParams(next, { replace: true });
  };

  const record = () => {
    const first = dict.results[0];
    if (!settledQuery || !first) return;
    const prev = lastRecorded.current;
    setRecent(addRecent({ q: settledQuery, label: headword(first.entry) }, prev));
    lastRecorded.current = settledQuery;
  };

  // A search that stays on screen joins the recent searches.
  useEffect(() => {
    if (!ready || !dict.results.length) return;
    const t = window.setTimeout(record, RECENT_AFTER_MS);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, settledQuery, dict.results.length]);

  const addToNotebook = (e: DictEntry) => {
    record();
    const forms = emptyForms();
    if (e.pos === 'verb' && e.mudari) forms.inaccompli.howa = { latin: e.mudari, arabic: '' };
    quickAdd.open({
      type: e.pos === 'verb' ? 'verb' : 'word',
      lessonId: defaultLessonId,
      prefill: {
        darijaLatin: e.latin[0],
        darijaArabic: e.ar,
        notes: `Anglais : ${e.en} · Dictionnaire DODa`,
        forms,
        darijaOrigin: 'dictionary',
        dictionaryEn: e.en,
      },
    });
  };

  const ask = async (text: string) => {
    await toAskRepo.add(text);
    toast('Ajouté à « À demander »');
  };

  const back = () => {
    const idx = (window.history.state as { idx?: number } | null)?.idx ?? 0;
    if (idx > 0) navigate(-1);
    else navigate('/');
  };

  return (
    <Page className={s.page}>
      <header className={s.header}>
        <IconButton label="Retour" bare onClick={back}>
          <Icon name="chevronLeft" size={22} />
        </IconButton>
        <div className={s.heading}>
          <h1 className={s.title}>Dictionnaire</h1>
          <span className={s.subtitle}>Anglais → darija</span>
        </div>
      </header>

      <SearchField
        value={q}
        onChange={setQuery}
        label="Mot en anglais"
        placeholder="dog, to eat, beautiful…"
        lang="en"
        enterKeyHint="search"
        onEnter={record}
        clearLabel="Effacer la recherche"
        autoFocus
      />

      {dict.status === 'error' ? (
        <Callout
          tone="note"
          row
          actions={
            <Button size="sm" variant="secondary" onClick={dict.retry}>
              Réessayer
            </Button>
          }
        >
          Le dictionnaire n’a pas pu être chargé.
        </Callout>
      ) : !q.trim() ? (
        <>
          <p className={s.help}>
            Tape un mot en anglais. Le dictionnaire propose le mot en darija, en lettres latines et en arabe.
            Ce sont des propositions : vérifie-les avec ton prof.
          </p>
          {recent.length > 0 && (
            <section className={s.section}>
              <div className={s.sectionHead}>
                <SectionTitle small>Recherches récentes</SectionTitle>
                <button
                  type="button"
                  className={s.textButton}
                  onClick={() => {
                    clearRecent();
                    setRecent([]);
                  }}
                >
                  Effacer
                </button>
              </div>
              <ListGroup>
                {recent.map((r) => (
                  <button key={r.q} type="button" className={s.recentRow} onClick={() => setQuery(r.q)}>
                    <Icon name="search" size={18} />
                    <span lang="en" className={s.recentEn}>
                      {r.q}
                    </span>
                    {r.label && <span className={s.recentDj}>{r.label}</span>}
                  </button>
                ))}
              </ListGroup>
            </section>
          )}
          <p className={s.source}>
            Source : <Link to="/reglages">Darija Open Dataset</Link>, CC BY-NC 4.0. Fonctionne hors ligne.
          </p>
        </>
      ) : !ready ? (
        <p className={s.count} aria-live="polite">
          {dict.status === 'loading' ? 'Chargement du dictionnaire…' : 'Recherche…'}
        </p>
      ) : dict.results.length === 0 ? (
        <>
          <section className={s.notFound} aria-labelledby="dict-not-found">
            <div className={s.notFoundText}>
              <h2 id="dict-not-found" className={s.notFoundTitle}>
                Introuvable
              </h2>
              <p>
                Vérifie l’orthographe en anglais, ou essaie un mot plus simple. Sinon, garde la question pour
                ton prochain cours.
              </p>
            </div>
            <div className={s.preview}>
              <span className={s.previewLabel}>
                {askedNotFound === settledQuery ? 'Ajouté à À demander' : 'Sera ajouté à À demander'}
              </span>
              <span className={s.previewText}>{notFoundText(settledQuery)}</span>
            </div>
            <Button
              block
              disabled={askedNotFound === settledQuery}
              onClick={() => void ask(notFoundText(settledQuery)).then(() => setAskedNotFound(settledQuery))}
            >
              {askedNotFound === settledQuery ? 'Ajouté' : 'Demander au prof'}
            </Button>
          </section>
          <p className={s.source}>
            Tu peux aussi{' '}
            <Link to={`/bibliotheque?${new URLSearchParams({ q: settledQuery }).toString()}`}>
              chercher dans ta bibliothèque
            </Link>{' '}
            : le mot y est peut-être déjà, en français.
          </p>
        </>
      ) : (
        <>
          <div className={s.countRow}>
            <p className={s.count} aria-live="polite">
              {dict.results.length} résultat{dict.results.length > 1 ? 's' : ''}
            </p>
            {!settings?.showArabicByDefault && (
              <Button variant="ghost" size="sm" onClick={() => setArabicShown((v) => !v)}>
                {arabicShown ? 'Masquer l’arabe' : 'Afficher l’arabe'}
              </Button>
            )}
          </div>
          <div className={s.results}>
            {direct.map((r) => (
              <ResultCard
                key={r.index}
                hit={r}
                showArabic={showArabic}
                onAdd={() => addToNotebook(r.entry)}
                onAsk={() => {
                  record();
                  void ask(askText(r.entry));
                }}
              />
            ))}
            {phrases.length > 0 && (
              <>
                <SectionTitle small>Dans une expression</SectionTitle>
                {phrases.map((r) => (
                  <ResultCard
                    key={r.index}
                    hit={r}
                    showArabic={showArabic}
                    onAdd={() => addToNotebook(r.entry)}
                    onAsk={() => {
                      record();
                      void ask(askText(r.entry));
                    }}
                  />
                ))}
              </>
            )}
          </div>
          <p className={s.source}>
            Source : <Link to="/reglages">Darija Open Dataset</Link>, CC BY-NC 4.0. Ce sont des propositions,
            vérifie avec ton prof.
          </p>
        </>
      )}
    </Page>
  );
}

function ResultCard({
  hit,
  showArabic,
  onAdd,
  onAsk,
}: {
  hit: DictionaryHit;
  showArabic: boolean;
  onAdd: () => void;
  onAsk: () => void;
}) {
  const { entry: e, item, word } = hit;
  const others = e.latin.slice(1);
  const theme = themeLabel(e.theme);
  return (
    <article className={s.card} aria-label={headword(e)}>
      <div className={s.cardHead}>
        <h2 className={s.dj}>
          {e.latin[0]}
          {e.mudari && (
            <>
              {' '}
              <span className={s.slash}>/</span> {e.mudari}
            </>
          )}
        </h2>
        {showArabic && e.ar && (
          <span className={`ar ${s.ar}`} lang="ar" dir="rtl">
            {e.ar}
          </span>
        )}
      </div>
      <div className={s.meta}>
        <div className={s.metaLine}>
          <TypeTag>{POS_TAG[e.pos]}</TypeTag>
          <span>
            {theme ? `${theme} · ` : ''}« <Gloss en={e.en} word={word} /> »
          </span>
        </div>
        {others.length > 0 && (
          <p className={s.others}>
            Aussi écrit : <span>{others.join(', ')}</span>
          </p>
        )}
      </div>
      {item ? (
        <>
          <Link to={`/element/${item.id}`} className={s.known}>
            <Icon name="check" size={18} />
            <span className={s.knownText}>
              Déjà dans ton carnet : <strong>{item.french}</strong>
            </span>
            <span className={s.knownAction}>Voir</span>
          </Link>
          <div className={s.actions}>
            <Button variant="secondary" size="sm" onClick={onAsk}>
              Demander au prof
            </Button>
          </div>
        </>
      ) : (
        <div className={s.actions}>
          {/* Compact: with several results, the actions must not outweigh the words. */}
          <Button variant="secondary" size="sm" onClick={onAdd}>
            <Icon name="plus" size={18} />
            Ajouter au carnet
          </Button>
          <Button variant="ghost" size="sm" onClick={onAsk}>
            Demander
          </Button>
        </div>
      )}
    </article>
  );
}

/** The gloss, with the query word in bold for an "in a phrase" match. */
function Gloss({ en, word }: { en: string; word?: string }) {
  if (!word) return <span lang="en">{en}</span>;
  const parts = en.split(/(\s+)/);
  return (
    <span lang="en">
      {parts.map((p, i) =>
        keyWords(p.toLowerCase()).includes(word) ? (
          <strong key={i} className={s.glossHit}>
            {p}
          </strong>
        ) : (
          p
        ),
      )}
    </span>
  );
}
