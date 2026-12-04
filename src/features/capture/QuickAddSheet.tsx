import { useEffect, useMemo, useRef, useState } from 'react';
import { categoriesRepo, itemsRepo, type DuplicateMatch } from '../../data';
import { lessonNumberLabel } from '../../domain/dates';
import { PERSONS, TENSES } from '../../domain/schemas';
import { TENSE_LABEL, type ItemType, type Tense, type VerbFormInput } from '../../domain/types';
import { useCategories, useLessons, useSearch } from '../../hooks/data';
import { useArabicSources, useArabicSuggestion } from '../../hooks/useArabicSuggestion';
import { suggestArabic } from '../../domain/translit/suggest';
import { inferItemType } from '../../domain/itemType';
import { base64ToBytes, bytesToBase64 } from '../../domain/base64';
import type { SuggestSources } from '../../domain/translit/types';
import {
  ArabicField,
  ArabicSuggestion,
  BottomSheet,
  Button,
  Callout,
  Checkbox,
  FilterChip,
  GenderPicker,
  LessonChip,
  MissingChip,
  SearchField,
  Segmented,
  TextField,
  useToast,
} from '../../ui';
import {
  clearDraft,
  draftHasContent,
  emptyForms,
  readDraft,
  writeDraft,
  type Draft,
  type DraftPrefill,
} from './draft';
import { AudioField, type AudioTake } from '../audio/AudioField';
import s from './QuickAddSheet.module.css';

const COPY: Record<ItemType, { title: string; fr: string; dj: string; ar: string; djHint?: string }> = {
  word: { title: 'Nouveau mot', fr: 'ex. la monnaie', dj: 'ex. s-sarf', ar: 'الصرف' },
  verb: {
    title: 'Nouveau verbe',
    fr: 'ex. vouloir',
    dj: 'ex. bgha',
    ar: 'بغا',
    djHint: 'Māḍī (il a fait), comme vue en cours.',
  },
  sentence: {
    title: 'Nouvelle phrase',
    fr: "ex. C'est combien ?",
    dj: 'ex. Bshhal hadi ?',
    ar: 'بشحال هادي؟',
  },
};

const THEME_PREVIEW = 6;

const TYPE_OPTIONS: Array<{ value: ItemType; label: string }> = [
  { value: 'word', label: 'Mot' },
  { value: 'verb', label: 'Verbe' },
  { value: 'sentence', label: 'Phrase' },
];

function freshDraft(type: ItemType, lessonId: string | null, typeChosen = true): Draft {
  return {
    open: true,
    type,
    typeChosen,
    lessonId,
    french: '',
    darijaLatin: '',
    darijaArabic: '',
    notes: '',
    categoryIds: [],
    forms: emptyForms(),
    linkedItemIds: [],
    verified: false,
  };
}

function initialDraft(
  type: ItemType | undefined,
  lessonId: string | null,
  prefill?: DraftPrefill,
): { draft: Draft; restored: boolean } {
  if (prefill) {
    // The provider asked before replacing an unsaved draft.
    return {
      draft: {
        ...freshDraft(type ?? 'word', lessonId),
        darijaLatin: prefill.darijaLatin,
        darijaArabic: prefill.darijaArabic ?? '',
        arabicSuggested: prefill.darijaArabic || undefined,
        notes: prefill.notes ?? '',
        forms: prefill.forms ?? emptyForms(),
        darijaOrigin: prefill.darijaOrigin,
        dictionaryEn: prefill.dictionaryEn,
      },
      restored: false,
    };
  }
  const saved = readDraft();
  // Without a preset type, any unfinished draft comes back, with the type it had.
  if (saved && (type === undefined || saved.type === type) && draftHasContent(saved)) {
    return { draft: { ...saved, open: true, lessonId, typeChosen: saved.typeChosen ?? true }, restored: true };
  }
  return { draft: freshDraft(type ?? 'word', lessonId, type !== undefined), restored: false };
}

function useDebounced<T>(value: T, ms: number): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = window.setTimeout(() => setV(value), ms);
    return () => window.clearTimeout(t);
  }, [value, ms]);
  return v;
}

/** Still the tapped suggestion (not edited since)? */
const isSuggested = (arabic: string, suggested: string | undefined) =>
  !!suggested && !!arabic.trim() && arabic.trim() === suggested.trim();

function formsToInput(forms: Draft['forms']): VerbFormInput[] {
  const out: VerbFormInput[] = [];
  for (const tense of TENSES)
    for (const person of PERSONS) {
      const f = forms[tense][person];
      if (f?.latin.trim())
        out.push({
          tense,
          person,
          darijaLatin: f.latin,
          darijaArabic: f.arabic,
          arabicOrigin: isSuggested(f.arabic, f.suggested) ? 'suggested' : undefined,
        });
    }
  return out;
}

interface Props {
  initialType?: ItemType;
  closeOnSave?: boolean;
  initialLessonId: string | null;
  prefill?: DraftPrefill;
  onClose: () => void;
}

/**
 * Quick Add for a word, verb or sentence (spec §4). Only French + Darija Latin are required;
 * everything else hides under "Ajouter des détails". One "Enregistrer": it saves and clears the
 * fields for the next one, keeping the lesson, the themes and a picked type; "Fermer" ends the
 * session (SIMPLIFICATION_PLAN.md §3.1). `closeOnSave` (dictionary): save once and close.
 */
export function QuickAddSheet({ initialType, closeOnSave, initialLessonId, prefill, onClose }: Props) {
  const toast = useToast();
  const [{ draft: d, restored }, setState] = useState(() =>
    initialDraft(initialType, initialLessonId, prefill),
  );
  // From the dictionary, the details are open: the learner sees the Arabic and forms to be saved.
  const [detailsOpen, setDetailsOpen] = useState(() => (restored || !!prefill) && hasDetails(d));
  const fromDictionary = d.darijaOrigin === 'dictionary';
  const [pickingLesson, setPickingLesson] = useState(false);
  const [showAllThemes, setShowAllThemes] = useState(false);
  const [newTheme, setNewTheme] = useState<string | null>(null);
  const [tense, setTense] = useState<Tense>('inaccompli');
  const [linkQuery, setLinkQuery] = useState('');
  const [dismissedDupKey, setDismissedDupKey] = useState<string | null>(null);
  const [duplicates, setDuplicates] = useState<DuplicateMatch[]>([]);
  const [dupInLesson, setDupInLesson] = useState(false);
  const [saving, setSaving] = useState(false);
  const [showRestored, setShowRestored] = useState(restored);
  const frenchRef = useRef<HTMLInputElement>(null);
  const djRef = useRef<HTMLInputElement>(null);

  const lessons = useLessons();
  const categories = useCategories();
  const linkResults = useSearch(d.type === 'sentence' ? linkQuery : '', { limit: 8 });
  const lesson = lessons?.find((l) => l.id === d.lessonId);
  const copy = COPY[d.type];
  const valid = d.french.trim().length > 0 && d.darijaLatin.trim().length > 0;
  const arabicSources = useArabicSources();
  const suggestion = useArabicSuggestion(d.darijaArabic.trim() ? '' : d.darijaLatin, arabicSources);

  const update = (patch: Partial<Draft>) =>
    setState((st) => {
      const draft = { ...st.draft, ...patch };
      // Mot ↔ Phrase follows what is typed until the learner picks a type.
      if (!draft.typeChosen && ('french' in patch || 'darijaLatin' in patch))
        draft.type = inferItemType(draft.french, draft.darijaLatin);
      return { ...st, draft };
    });

  // The take lives in the draft as base64; decoded once per take.
  const audioTake = useMemo<AudioTake | null>(() => {
    if (!d.audio) return null;
    const { b64, ...rest } = d.audio;
    try {
      return { ...rest, data: base64ToBytes(b64) };
    } catch {
      return null;
    }
  }, [d.audio]);
  const setAudio = (take: AudioTake | null) => {
    if (!take) return update({ audio: undefined });
    const { data, ...rest } = take;
    update({ audio: { ...rest, b64: bytesToBase64(data) } });
  };

  // Persist the draft on every change so a killed app doesn't lose input.
  useEffect(() => {
    writeDraft(d);
  }, [d]);

  // Live duplicate check (debounced, advisory).
  const dupInput = useDebounced(`${d.type}\u0000${d.french}\u0000${d.darijaLatin}`, 300);
  useEffect(() => {
    const [type, french, dj] = dupInput.split('\u0000');
    let cancelled = false;
    if (!french.trim() && !dj.trim()) {
      setDuplicates([]);
      return;
    }
    void itemsRepo.findDuplicates(type as ItemType, french, dj).then(async (m) => {
      if (cancelled) return;
      setDuplicates(m);
      setDupInLesson(!!m[0] && !!d.lessonId && m[0].lessons.some((l) => l.id === d.lessonId));
    });
    return () => {
      cancelled = true;
    };
  }, [dupInput, d.lessonId]);

  const dupKey = `${d.type}|${d.french.trim()}|${d.darijaLatin.trim()}`;
  const dup = duplicates[0];
  const showDup = !!dup && dismissedDupKey !== dupKey;

  const resetForNext = (keepFocus = true) => {
    // The lesson and the themes stay (a lesson's words often share them); a picked type stays too.
    setState({
      draft: {
        ...freshDraft(d.typeChosen ? d.type : 'word', d.lessonId, !!d.typeChosen),
        categoryIds: d.categoryIds,
      },
      restored: false,
    });
    setDuplicates([]);
    setDismissedDupKey(null);
    setLinkQuery('');
    setShowRestored(false);
    if (keepFocus) requestAnimationFrame(() => frenchRef.current?.focus());
  };

  const close = () => {
    // An unfinished draft is kept (closed) and offered again next time; an empty one is dropped.
    if (draftHasContent(d)) writeDraft({ ...d, open: false });
    else clearDraft();
    onClose();
  };

  const once = fromDictionary || !!closeOnSave;
  const save = async () => {
    const another = !once;
    if (!valid || saving) return;
    setSaving(true);
    try {
      const item = await itemsRepo.create(
        {
          type: d.type,
          french: d.french,
          darijaLatin: d.darijaLatin,
          darijaArabic: d.darijaArabic,
          arabicOrigin: isSuggested(d.darijaArabic, d.arabicSuggested) ? 'suggested' : undefined,
          darijaOrigin: d.darijaOrigin,
          notes: d.notes,
          gender: d.type === 'word' ? d.gender : undefined,
          categoryIds: d.categoryIds,
          verbForms: d.type === 'verb' ? formsToInput(d.forms) : [],
          linkedItemIds: d.type === 'sentence' ? d.linkedItemIds : [],
          verified: d.type === 'sentence' ? d.verified : undefined,
        },
        { lessonId: d.lessonId ?? undefined, audio: audioTake ?? undefined },
      );
      toast(`Enregistré : ${item.french}`);
      if (another) resetForNext();
      else {
        clearDraft();
        onClose();
      }
    } catch (e) {
      toast(e instanceof Error ? e.message : 'Erreur à l’enregistrement');
    } finally {
      setSaving(false);
    }
  };

  const linkDuplicate = async () => {
    if (!dup || !d.lessonId) return;
    await itemsRepo.linkToLesson(dup.item.id, d.lessonId);
    toast(`${dup.item.darijaLatin} lié à la leçon ${lesson ? lessonNumberLabel(lesson.number) : ''}`.trim());
    resetForNext();
  };

  const addTheme = async () => {
    if (!newTheme?.trim()) return setNewTheme(null);
    const cat = await categoriesRepo.create(newTheme);
    update({ categoryIds: [...new Set([...d.categoryIds, cat.id])] });
    setNewTheme(null);
  };

  const toggle = (list: string[], id: string) =>
    list.includes(id) ? list.filter((x) => x !== id) : [...list, id];

  const orderedThemes = useMemo(() => {
    const all = categories ?? [];
    const selected = all.filter((c) => d.categoryIds.includes(c.id));
    const rest = all.filter((c) => !d.categoryIds.includes(c.id));
    return [...selected, ...rest];
  }, [categories, d.categoryIds]);
  const visibleThemes = showAllThemes
    ? orderedThemes
    : orderedThemes.slice(0, Math.max(THEME_PREVIEW, d.categoryIds.length));

  const linkedItems = useLinkedItems(d.linkedItemIds);
  const detailCount =
    Number(!!d.darijaArabic.trim()) +
    Number(d.categoryIds.length > 0) +
    Number(!!d.notes.trim()) +
    Number(d.type === 'word' && !!d.gender) +
    (d.type === 'verb' ? formsToInput(d.forms).length : 0) +
    (d.type === 'sentence' ? d.linkedItemIds.length + Number(d.verified) : 0);
  const detailHint = detailsOpen
    ? 'Masquer'
    : suggestion
      ? detailCount > 0
        ? `${detailCount} ajouté${detailCount > 1 ? 's' : ''} · arabe suggéré`
        : 'arabe suggéré'
      : detailCount > 0
        ? `${detailCount} ajouté${detailCount > 1 ? 's' : ''}`
        : d.type === 'verb'
          ? 'arabe, conjugaison, thème…'
          : d.type === 'sentence'
            ? 'arabe, mots liés, thème…'
            : 'genre, arabe, thème, notes';

  const footer = (
    <>
      {!valid && (d.french || d.darijaLatin) && (
        <div className={s.requiredHint}>Le sens en français et la darija suffisent pour enregistrer.</div>
      )}
      <Button size="lg" block disabled={!valid || saving} onClick={() => void save()}>
        Enregistrer
      </Button>
    </>
  );

  return (
    <BottomSheet open title={copy.title} onClose={close} footer={footer}>
      <div className={s.lessonRow}>
        <LessonChip
          label={lesson ? `Leçon ${lessonNumberLabel(lesson.number)} · ${lesson.title}` : 'Sans leçon'}
          empty={!lesson}
          aria-expanded={pickingLesson}
          aria-label={`Leçon : ${lesson ? lesson.title : 'aucune'}. Changer`}
          onClick={() => setPickingLesson((v) => !v)}
        />
      </div>
      {pickingLesson && (
        <div className={s.chips} role="group" aria-label="Choisir la leçon">
          <FilterChip
            selected={!d.lessonId}
            onClick={() => {
              update({ lessonId: null });
              setPickingLesson(false);
            }}
          >
            Sans leçon
          </FilterChip>
          {lessons?.map((l) => (
            <FilterChip
              key={l.id}
              selected={l.id === d.lessonId}
              onClick={() => {
                update({ lessonId: l.id });
                setPickingLesson(false);
              }}
            >
              {lessonNumberLabel(l.number)} · {l.title}
            </FilterChip>
          ))}
        </div>
      )}

      {!prefill && (
        <Segmented<ItemType>
          label="Type d'élément"
          variant="sunken"
          value={d.type}
          onChange={(type) => update({ type, typeChosen: true })}
          options={TYPE_OPTIONS}
        />
      )}

      {fromDictionary && (
        <div className={s.dictLine}>
          <MissingChip>Dictionnaire · à vérifier</MissingChip>
          {d.dictionaryEn && (
            <span>
              Anglais : <span lang="en">{d.dictionaryEn}</span>
            </span>
          )}
        </div>
      )}

      {showRestored && (
        <div className={s.restored}>
          Brouillon restauré.{' '}
          <button type="button" onClick={() => resetForNext(false)}>
            Effacer
          </button>
        </div>
      )}

      <TextField
        ref={frenchRef}
        label="Sens en français"
        placeholder={copy.fr}
        hint={fromDictionary ? 'C’est toi qui l’écris : c’est la question de la carte.' : undefined}
        value={d.french}
        onChange={(french) => update({ french })}
        autoFocus={!restored}
        enterKeyHint="next"
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            djRef.current?.focus();
          }
        }}
      />
      <TextField
        ref={djRef}
        label="Darija (lettres latines)"
        placeholder={copy.dj}
        hint={copy.djHint}
        latinDarija
        value={d.darijaLatin}
        onChange={(darijaLatin) => update({ darijaLatin })}
        enterKeyHint="done"
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            if (valid) void save();
            else if (!d.french.trim()) frenchRef.current?.focus();
          }
        }}
      />

      {d.type === 'verb' && (
        // Dictionary form, māḍī / muḍāriʿ (darija-pedagogy): the second form is always offered for a verb.
        <TextField
          label="Muḍāriʿ (il …)"
          placeholder="ex. ybghi"
          hint="Facultatif : la forme « il fait », si tu l'as vue."
          latinDarija
          value={d.forms.inaccompli.howa?.latin ?? ''}
          onChange={(latin) =>
            update({
              forms: {
                ...d.forms,
                inaccompli: {
                  ...d.forms.inaccompli,
                  howa: { arabic: '', ...d.forms.inaccompli.howa, latin },
                },
              },
            })
          }
          enterKeyHint="done"
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              if (valid) void save();
            }
          }}
        />
      )}

      <AudioField itemType={d.type} value={audioTake} onChange={setAudio} />

      {showDup && (
        <Callout
          tone="accent"
          role="status"
          actions={
            <>
              {d.lessonId && !dupInLesson && (
                <Button variant="dark" size="sm" onClick={() => void linkDuplicate()}>
                  Lier à cette leçon
                </Button>
              )}
              <Button variant="accentOutline" size="sm" onClick={() => setDismissedDupKey(dupKey)}>
                Créer quand même
              </Button>
            </>
          }
        >
          <span className={s.dupLead}>Déjà dans ta bibliothèque :</span> {dup.item.darijaLatin} —{' '}
          {dup.item.french}
          {dup.lessons.length > 0 &&
            ` (${dup.lessons.map((l) => `Leçon ${lessonNumberLabel(l.number)}`).join(', ')})`}
          {dupInLesson ? ', déjà dans cette leçon.' : '.'} Rien ne sera écrasé.
          {duplicates.length > 1 && (
            <span className={s.dupMore}>
              {' '}
              + {duplicates.length - 1} autre{duplicates.length > 2 ? 's' : ''} proche
              {duplicates.length > 2 ? 's' : ''}.
            </span>
          )}
        </Callout>
      )}

      <div className={s.details}>
        <button
          type="button"
          className={s.detailsToggle}
          aria-expanded={detailsOpen}
          onClick={() => setDetailsOpen((v) => !v)}
        >
          <span>Ajouter des détails</span>
          <span className={s.detailsHint}>{detailHint}</span>
        </button>

        {detailsOpen && (
          <div className={s.detailsBody}>
            {d.type === 'word' && <GenderPicker value={d.gender} onChange={(gender) => update({ gender })} />}
            {suggestion && (
              <ArabicSuggestion
                suggestion={suggestion}
                onApply={(arabic) => update({ darijaArabic: arabic, arabicSuggested: arabic })}
              />
            )}
            <ArabicField
              label="Écriture arabe"
              placeholder={copy.ar}
              hint={
                fromDictionary && isSuggested(d.darijaArabic, d.arabicSuggested)
                  ? 'Proposée par le dictionnaire. Ton prof aura le dernier mot.'
                  : undefined
              }
              value={d.darijaArabic}
              onChange={(darijaArabic) => update({ darijaArabic })}
            />

            {d.type === 'verb' && (
              <div className={s.block}>
                <span className={s.label}>Conjugaison (seulement les formes vues)</span>
                <Segmented
                  variant="sunken"
                  label="Temps"
                  value={tense}
                  onChange={setTense}
                  options={TENSES.map((t) => ({ value: t, label: TENSE_LABEL[t] }))}
                />
                <div className={s.forms}>
                  {PERSONS.map((p) => {
                    const f = d.forms[tense][p] ?? { latin: '', arabic: '' };
                    const set = (patch: Partial<typeof f>) =>
                      update({
                        forms: { ...d.forms, [tense]: { ...d.forms[tense], [p]: { ...f, ...patch } } },
                      });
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
                        <FormSuggestion
                          latin={f.latin}
                          arabic={f.arabic}
                          sources={arabicSources}
                          onApply={(arabic) => set({ arabic, suggested: arabic })}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {d.type === 'sentence' && (
              <div className={s.block}>
                <span className={s.label}>Mots et verbes utilisés</span>
                {linkedItems.length > 0 && (
                  <div className={s.chips}>
                    {linkedItems.map((it) => (
                      <FilterChip
                        key={it.id}
                        selected
                        aria-label={`Retirer ${it.darijaLatin}`}
                        onClick={() => update({ linkedItemIds: d.linkedItemIds.filter((x) => x !== it.id) })}
                      >
                        {it.darijaLatin} ×
                      </FilterChip>
                    ))}
                  </div>
                )}
                <SearchField
                  value={linkQuery}
                  onChange={setLinkQuery}
                  placeholder="Chercher un mot ou un verbe"
                  label="Chercher un mot ou un verbe à lier"
                />
                {linkQuery.trim() && (
                  <div className={s.chips}>
                    {(linkResults ?? [])
                      .filter((i) => i.type !== 'sentence' && !d.linkedItemIds.includes(i.id))
                      .slice(0, 6)
                      .map((i) => (
                        <FilterChip
                          key={i.id}
                          onClick={() => {
                            update({ linkedItemIds: [...d.linkedItemIds, i.id] });
                            setLinkQuery('');
                          }}
                        >
                          + {i.darijaLatin} · {i.french}
                        </FilterChip>
                      ))}
                    {linkResults && linkResults.filter((i) => i.type !== 'sentence').length === 0 && (
                      <span className={s.none}>Aucun mot trouvé.</span>
                    )}
                  </div>
                )}
                <Checkbox
                  label="Vérifiée par le prof"
                  checked={d.verified}
                  onChange={(verified) => update({ verified })}
                />
              </div>
            )}

            <div className={s.block}>
              <span className={s.label}>Thème</span>
              <div className={s.chips}>
                {visibleThemes.map((c) => (
                  <FilterChip
                    key={c.id}
                    selected={d.categoryIds.includes(c.id)}
                    onClick={() => update({ categoryIds: toggle(d.categoryIds, c.id) })}
                  >
                    {c.name}
                  </FilterChip>
                ))}
                {!showAllThemes && orderedThemes.length > visibleThemes.length && (
                  <FilterChip tone="dashed" onClick={() => setShowAllThemes(true)}>
                    Voir tout ({orderedThemes.length})
                  </FilterChip>
                )}
                {newTheme === null && (
                  <FilterChip tone="dashed" onClick={() => setNewTheme('')}>
                    + Thème
                  </FilterChip>
                )}
              </div>
              {newTheme !== null && (
                <div className={s.newTheme}>
                  <TextField
                    label="Nouveau thème"
                    compact
                    autoFocus
                    value={newTheme}
                    onChange={setNewTheme}
                    enterKeyHint="done"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        void addTheme();
                      }
                    }}
                  />
                  <Button size="sm" variant="dark" onClick={() => void addTheme()}>
                    Ajouter
                  </Button>
                </div>
              )}
            </div>

            <TextField
              label="Notes du prof"
              light
              placeholder="usage, registre, variante…"
              value={d.notes}
              onChange={(notes) => update({ notes })}
            />
          </div>
        )}
      </div>
    </BottomSheet>
  );
}

/** Compact chip under a verb-form row, when its Latin is filled and its Arabic empty. */
function FormSuggestion({
  latin,
  arabic,
  sources,
  onApply,
}: {
  latin: string;
  arabic: string;
  sources: SuggestSources | null;
  onApply: (arabic: string) => void;
}) {
  const suggestion = useMemo(
    () => (sources && latin.trim() && !arabic.trim() ? suggestArabic(latin, sources) : null),
    [latin, arabic, sources],
  );
  if (!suggestion) return null;
  return (
    <div className={s.formSuggestion}>
      <ArabicSuggestion compact suggestion={suggestion} onApply={onApply} />
    </div>
  );
}

function hasDetails(d: Draft): boolean {
  return !!(
    d.darijaArabic.trim() ||
    d.notes.trim() ||
    (d.type === 'word' && d.gender) ||
    d.categoryIds.length ||
    d.linkedItemIds.length ||
    d.verified ||
    formsToInput(d.forms).length
  );
}

function useLinkedItems(ids: string[]) {
  const [items, setItems] = useState<Array<{ id: string; darijaLatin: string }>>([]);
  const key = ids.join(',');
  useEffect(() => {
    let cancelled = false;
    void Promise.all(ids.map((id) => itemsRepo.get(id))).then((res) => {
      if (!cancelled) setItems(res.filter((i): i is NonNullable<typeof i> => !!i));
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return items;
}
