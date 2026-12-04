import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { LibraryFilters } from '../../data';
import { lessonNumberLabel } from '../../domain/dates';
import {
  genderOf,
  ITEM_TYPE_TAG,
  STATUS_LABEL,
  type Item,
  type ItemStatus,
  type ItemType,
} from '../../domain/types';
import { verbHeadword, verbHeadwordArabic, type Mudari } from '../../domain/verbs';
import {
  useCategories,
  useItemCounts,
  useItemDetail,
  useItemIdsWithAudio,
  useLessons,
  useLibrary,
  useMediaQuery,
  useNoteSearch,
  useSettings,
} from '../../hooks/data';
import {
  ActionPill,
  AudioMark,
  BottomSheet,
  Button,
  EmptyState,
  FilterChip,
  GenderTag,
  Icon,
  ItemRow,
  LinkButton,
  ListGroup,
  Page,
  PageTitle,
  SearchField,
  Section,
  StatusDot,
  StatusLegend,
  TypeChips,
  cx,
  type TypeFilter,
} from '../../ui';
import { useQuickAdd } from '../capture/QuickAddContext';
import { afterOverlaysClosed } from '../../platform/backButton';
import { dictionaryLink } from '../dictionary/labels';
import { noteHeadline } from '../lessons/notes/noteHelpers';
import { ItemDetailView } from './ItemDetailView';
import { ThemeManager } from './ThemeManager';
import s from './Library.module.css';

const PAGE = 100;
const TYPES: ItemType[] = ['word', 'verb', 'sentence'];
const STATUSES: ItemStatus[] = ['due', 'learning', 'known', 'new'];
/** Under this many items, the type chips aren't worth their room (SIMPLIFICATION_PLAN.md §5.2). */
const TYPE_CHIPS_FROM = 12;
/** The URL params set from the Filtres sheet. */
const SHEET_KEYS = ['statut', 'lecon', 'theme', 'tri', 'archives'] as const;
type SheetFilters = Partial<Record<(typeof SHEET_KEYS)[number], string>>;

/**
 * Bibliothèque: the one search (items, then lesson notes, then the dictionary), type chips with
 * counts, at most two contextual chips (Incomplets, À vérifier) and one "Filtres" sheet for the rest
 * (SIMPLIFICATION_PLAN.md §1, §5.2). From 900px: table + detail side panel ("Bibliothèque — bureau").
 * Filters live in the URL, so a lesson can link to "its incomplete words" and Back keeps them.
 */
export function LibraryPage() {
  const [params, setParams] = useSearchParams();
  const desktop = useMediaQuery('(min-width: 900px)');
  const quickAdd = useQuickAdd();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [draft, setDraft] = useState<SheetFilters>({});
  const [shown, setShown] = useState(PAGE);
  const withAudio = useItemIdsWithAudio();

  const q = params.get('q') ?? '';
  // No `type` param: every type ("Tout"), so a search spans them all.
  const type = (TYPES.includes(params.get('type') as ItemType) ? params.get('type') : undefined) as
    ItemType | undefined;
  const status = (
    STATUSES.includes(params.get('statut') as ItemStatus) ? params.get('statut') : undefined
  ) as ItemStatus | undefined;
  const lessonId = params.get('lecon') ?? undefined;
  const categoryId = params.get('theme') ?? undefined;
  const incomplete = params.get('incomplets') === '1';
  const toVerify = params.get('verifier') === '1';
  const recent = params.get('tri') === 'recent';
  const archived = params.get('archives') === '1';
  const selectedId = params.get('sel') ?? undefined;
  // Home's search icon opens the library with the field focused (SIMPLIFICATION_PLAN.md §1).
  const [focusOnArrival] = useState(() => params.get('focus') === '1');

  const set = (patch: Record<string, string | undefined>) => {
    setShown(PAGE);
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete('focus');
        for (const [k, v] of Object.entries(patch)) {
          if (v === undefined || v === '') next.delete(k);
          else next.set(k, v);
        }
        return next;
      },
      { replace: true },
    );
  };

  // The Filtres sheet applies its choices when it closes (button, Back, backdrop), once its history
  // entry is gone (backButton.ts): Back then leaves the library instead of undoing the filter.
  const [picked, setPicked] = useState<SheetFilters | null>(null);
  useEffect(() => {
    if (sheetOpen || !picked) return;
    setPicked(null);
    afterOverlaysClosed(() => set(picked));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sheetOpen, picked]);

  const filters: LibraryFilters = {
    type,
    status,
    lessonId,
    categoryId,
    incomplete,
    toVerify,
    archivedOnly: archived,
    sort: recent ? 'recent' : 'alpha',
    limit: shown,
  };
  const counts = useItemCounts();
  const settings = useSettings();
  const lib = useLibrary(q, filters);
  const lessons = useLessons();
  const categories = useCategories();
  const anyFilter = !!(status || lessonId || categoryId || incomplete || toVerify || recent || archived);
  const sheetCount = [status, lessonId, categoryId, recent, archived].filter(Boolean).length;
  const totalItems = counts ? counts.word + counts.verb + counts.sentence : 0;
  const showTypes = totalItems >= TYPE_CHIPS_FROM || !!type;
  const openFilters = () => {
    setDraft({
      statut: status,
      lecon: lessonId,
      theme: categoryId,
      tri: recent ? 'recent' : undefined,
      archives: archived ? '1' : undefined,
    });
    setSheetOpen(true);
  };
  const closeFilters = () => {
    setPicked(Object.fromEntries(SHEET_KEYS.map((k) => [k, draft[k]])));
    setSheetOpen(false);
  };

  const rows = lib?.items ?? [];
  const selected = desktop ? (selectedId ?? rows[0]?.id) : undefined;

  // At most two contextual chips, shown when they have something (or are on), then "Filtres".
  const chips = (
    <div className={s.chips} role="group" aria-label="Filtres">
      {(incomplete || !!lib?.counts.incomplete) && (
        <FilterChip selected={incomplete} onClick={() => set({ incomplets: incomplete ? undefined : '1' })}>
          Incomplets{lib ? ` · ${lib.counts.incomplete}` : ''}
        </FilterChip>
      )}
      {(toVerify || !!lib?.counts.toVerify) && (
        // Dictionary words not yet checked with the teacher (DICTIONARY_PLAN.md §5.2).
        <FilterChip selected={toVerify} onClick={() => set({ verifier: toVerify ? undefined : '1' })}>
          À vérifier{lib ? ` · ${lib.counts.toVerify}` : ''}
        </FilterChip>
      )}
      <FilterChip selected={sheetCount > 0} onClick={openFilters} aria-haspopup="dialog">
        {sheetCount ? `Filtres · ${sheetCount}` : 'Filtres'}
      </FilterChip>
    </div>
  );

  // Not in the notebook? The English → Darija dictionary is the fallback (DICTIONARY_PLAN.md §1).
  const dictionaryRow = q.trim() && !archived && (
    <ListGroup>
      <ItemRow
        to={dictionaryLink(q)}
        title={
          <>
            Chercher « <span lang="en">{q.trim()}</span> » dans le dictionnaire
          </>
        }
        subtitle="Anglais → darija, à vérifier avec ton prof"
        trailing={<Icon name="chevronRight" size={16} />}
      />
    </ListGroup>
  );

  // The one search (SIMPLIFICATION_PLAN.md §1): items, then lesson notes, then the dictionary.
  const notesGroup = !archived && <NotesGroup q={q} />;

  const empty =
    lib && rows.length === 0 && q.trim() && !anyFilter ? (
      <>
        <p className={s.nothing}>Rien dans ton carnet pour « {q.trim()} ».</p>
        {notesGroup}
        {dictionaryRow}
      </>
    ) : (
      lib &&
      rows.length === 0 && (
        <EmptyState
          title={q ? 'Aucun résultat' : anyFilter ? 'Rien avec ces filtres' : 'Rien ici pour l’instant'}
          action={
            !q && !anyFilter ? (
              <Button size="sm" onClick={() => quickAdd.open(type ? { type } : {})}>
                + Ajouter
              </Button>
            ) : undefined
          }
        >
          {q
            ? 'Essaie en français, en darija (lettres latines) ou en arabe. Les tirets et accents ne comptent pas.'
            : anyFilter
              ? 'Change ou efface les filtres.'
              : 'Les éléments ajoutés depuis une leçon apparaissent ici automatiquement.'}
        </EmptyState>
      )
    );

  const more = lib && lib.total > rows.length && (
    <Button variant="secondary" size="sm" onClick={() => setShown((n) => n + PAGE)}>
      Afficher plus ({lib.total - rows.length})
    </Button>
  );

  const header = (
    <>
      <div className={s.titleRow}>
        <PageTitle>Bibliothèque</PageTitle>
        <div className={s.titleActions}>
          {desktop && (
            <Button size="sm" onClick={() => quickAdd.open()}>
              + Ajouter
            </Button>
          )}
        </div>
      </div>
      <SearchField value={q} onChange={(v) => set({ q: v, sel: undefined })} autoFocus={focusOnArrival} />
      {showTypes && (
        <TypeChips
          value={type ?? 'all'}
          counts={counts && { all: totalItems, ...counts }}
          onChange={(t: TypeFilter) => set({ type: t === 'all' ? undefined : t, sel: undefined })}
        />
      )}
      {chips}
      {incomplete && !archived && settings?.suggestArabic && lib && lib.total > 0 && (
        <LinkButton
          variant="secondary"
          size="sm"
          to={`/bibliotheque/arabe?${new URLSearchParams(
            Object.entries({ q, type, lecon: lessonId, theme: categoryId }).filter(
              (e): e is [string, string] => !!e[1],
            ),
          ).toString()}`}
        >
          Proposer l'arabe pour {lib.total} élément{lib.total > 1 ? 's' : ''}
        </LinkButton>
      )}
    </>
  );

  const sheets = (
    <FilterSheet
      open={sheetOpen}
      onClose={closeFilters}
      lessons={lessons ?? []}
      categories={categories ?? []}
      draft={draft}
      onChange={(patch) => setDraft((d) => ({ ...d, ...patch }))}
    />
  );

  if (desktop) {
    return (
      <Page wide className={s.desktopPage}>
        <div className={s.desktop}>
          <div className={s.listCol}>
            {header}
            {empty || (
              <div className={s.table} role="table" aria-label="Éléments">
                <div className={s.thead} role="row">
                  <span role="columnheader">Darija</span>
                  <span role="columnheader">Français</span>
                  <span role="columnheader" className={s.colAr}>
                    Arabe
                  </span>
                  <span role="columnheader">Leçon</span>
                  <span role="columnheader" className="visually-hidden">
                    Statut
                  </span>
                </div>
                {rows.map((i) => (
                  <TableRow
                    key={i.id}
                    item={i}
                    status={lib?.statuses.get(i.id)}
                    audio={!!withAudio?.has(i.id)}
                    lessons={lib?.lessonNumbers.get(i.id) ?? []}
                    mudari={lib?.mudari.get(i.id)}
                    tag={i.type !== type ? ITEM_TYPE_TAG[i.type] : null}
                    selected={i.id === selected}
                    onSelect={() => set({ sel: i.id })}
                  />
                ))}
              </div>
            )}
            {more}
            {rows.length > 0 && notesGroup}
            {rows.length > 0 && dictionaryRow}
            <StatusLegend />
          </div>
          <aside className={s.panel} aria-label="Détail">
            {selected ? (
              <SidePanel itemId={selected} />
            ) : (
              <div className={s.panelEmpty}>Choisis un élément.</div>
            )}
          </aside>
        </div>
        {sheets}
      </Page>
    );
  }

  return (
    <Page>
      {header}
      {empty || (
        <ListGroup>
          {rows.map((i) => {
            const ls = lib?.lessonNumbers.get(i.id) ?? [];
            return (
              <ItemRow
                key={i.id}
                to={`/element/${i.id}`}
                title={verbHeadword(i.darijaLatin, lib?.mudari.get(i.id))}
                gender={genderOf(i)}
                subtitle={[i.french, ls.length ? `Leçon ${lessonNumberLabel(ls[ls.length - 1])}` : null]
                  .filter(Boolean)
                  .join(' · ')}
                arabic={verbHeadwordArabic(i.darijaArabic, lib?.mudari.get(i.id))}
                showMissingArabic={incomplete}
                tag={i.type !== type ? ITEM_TYPE_TAG[i.type] : null}
                audio={!!withAudio?.has(i.id)}
                status={lib?.statuses.get(i.id)}
              />
            );
          })}
        </ListGroup>
      )}
      {more}
      {rows.length > 0 && notesGroup}
      {rows.length > 0 && dictionaryRow}
      {rows.length > 0 && <StatusLegend />}
      {sheets}
    </Page>
  );
}

/** "Notes de cours": up to 3 lesson notes matching the search, each opening its lesson at the note. */
function NotesGroup({ q }: { q: string }) {
  const found = useNoteSearch(q.trim(), 3);
  if (!found || found.total === 0) return null;
  return (
    <Section title="Notes de cours" small>
      <ListGroup>
        {found.entries.map(({ note, lesson }) => (
          <ItemRow
            key={note.id}
            to={`/lecons/${lesson.id}?note=${note.id}`}
            title={noteHeadline(note)}
            subtitle={`Leçon ${lessonNumberLabel(lesson.number)} · ${lesson.title}`}
            trailing={<Icon name="chevronRight" size={16} />}
          />
        ))}
        {found.total > found.entries.length && (
          <ItemRow
            to={`/bibliotheque/memo?q=${encodeURIComponent(q.trim())}`}
            title={`Voir les ${found.total} notes`}
            trailing={<Icon name="chevronRight" size={16} />}
          />
        )}
      </ListGroup>
    </Section>
  );
}

function TableRow({
  item,
  status,
  audio,
  lessons,
  mudari,
  tag,
  selected,
  onSelect,
}: {
  item: Item;
  mudari?: Mudari;
  status?: ItemStatus;
  audio: boolean;
  lessons: number[];
  tag: string | null;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      type="button"
      role="row"
      aria-selected={selected}
      className={cx(s.tr, selected && s.trSelected)}
      onClick={onSelect}
    >
      <span role="cell" className={s.cellDj}>
        {verbHeadword(item.darijaLatin, mudari)}
        <GenderTag gender={genderOf(item)} />
        {tag && <span className={s.tag}>{tag}</span>}
        {audio && <AudioMark />}
      </span>
      <span role="cell" className={s.cellFr}>
        {item.french}
      </span>
      <span role="cell" className={cx(s.colAr, s.cellAr)}>
        {item.darijaArabic ? (
          <span className="ar" lang="ar">
            {verbHeadwordArabic(item.darijaArabic, mudari)}
          </span>
        ) : (
          <span className={s.missing}>+ arabe</span>
        )}
      </span>
      <span role="cell" className={s.cellLesson}>
        {lessons.length ? lessons.map((n) => `L${lessonNumberLabel(n)}`).join(', ') : '—'}
      </span>
      <span role="cell" className={s.cellDot}>
        {status && <StatusDot status={status} />}
      </span>
    </button>
  );
}

function SidePanel({ itemId }: { itemId: string }) {
  const detail = useItemDetail(itemId);
  if (!detail) return null;
  return (
    <div className={s.panelInner}>
      <div className={s.panelHead}>
        <ActionPill to={`/element/${itemId}`}>Ouvrir</ActionPill>
        <ActionPill to={`/element/${itemId}/modifier`}>Modifier</ActionPill>
      </div>
      <ItemDetailView detail={detail} />
    </div>
  );
}

/**
 * "Filtres": Récents, Thème, Leçon, Statut (À réviser first), Archivés, in one sheet. Choices are a
 * draft applied when the sheet closes. "Gérer les thèmes" opens the theme manager in place.
 */
function FilterSheet({
  open,
  onClose,
  lessons,
  categories,
  draft,
  onChange,
}: {
  open: boolean;
  onClose: () => void;
  lessons: Array<{ id: string; number: number; title: string }>;
  categories: Array<{ id: string; name: string; isSituation: boolean }>;
  draft: SheetFilters;
  onChange: (patch: SheetFilters) => void;
}) {
  const [managing, setManaging] = useState(false);
  useEffect(() => {
    if (!open) setManaging(false);
  }, [open]);
  const toggle = (key: keyof SheetFilters, value: string) =>
    onChange({ [key]: draft[key] === value ? undefined : value });
  const any = SHEET_KEYS.some((k) => draft[k]);

  return (
    <BottomSheet
      open={open}
      title={managing ? 'Thèmes et situations' : 'Filtres'}
      onClose={onClose}
      footer={
        managing ? (
          <Button variant="secondary" block onClick={() => setManaging(false)}>
            Retour aux filtres
          </Button>
        ) : (
          <Button size="lg" block onClick={onClose}>
            Voir les résultats
          </Button>
        )
      }
    >
      {managing ? (
        <ThemeManager />
      ) : (
        <div className={s.filterSheet}>
          <div className={s.chips}>
            <FilterChip selected={draft.tri === 'recent'} onClick={() => toggle('tri', 'recent')}>
              Récents
            </FilterChip>
            <FilterChip selected={draft.archives === '1'} onClick={() => toggle('archives', '1')}>
              Archivés
            </FilterChip>
            {any && (
              <FilterChip
                tone="dashed"
                onClick={() => onChange(Object.fromEntries(SHEET_KEYS.map((k) => [k, undefined])))}
              >
                Effacer les filtres
              </FilterChip>
            )}
          </div>

          <section className={s.filterGroup} aria-labelledby="filter-status">
            <h3 id="filter-status" className={s.filterTitle}>
              Statut
            </h3>
            <div className={s.chips}>
              {STATUSES.map((st) => (
                <FilterChip key={st} selected={draft.statut === st} onClick={() => toggle('statut', st)}>
                  {st === 'due' ? 'À réviser' : STATUS_LABEL[st]}
                </FilterChip>
              ))}
            </div>
          </section>

          <section className={s.filterGroup} aria-labelledby="filter-theme">
            <div className={s.filterHead}>
              <h3 id="filter-theme" className={s.filterTitle}>
                Thème
              </h3>
              <Button variant="ghost" size="xs" onClick={() => setManaging(true)}>
                Gérer les thèmes
              </Button>
            </div>
            <div className={s.chips}>
              {categories.map((c) => (
                <FilterChip key={c.id} selected={c.id === draft.theme} onClick={() => toggle('theme', c.id)}>
                  {c.name}
                  {c.isSituation ? ' (situation)' : ''}
                </FilterChip>
              ))}
            </div>
          </section>

          {lessons.length > 0 && (
            <section className={s.filterGroup} aria-labelledby="filter-lesson">
              <h3 id="filter-lesson" className={s.filterTitle}>
                Leçon
              </h3>
              <div className={s.chips}>
                {lessons.map((l) => (
                  <FilterChip
                    key={l.id}
                    selected={l.id === draft.lecon}
                    onClick={() => toggle('lecon', l.id)}
                  >
                    {lessonNumberLabel(l.number)} · {l.title}
                  </FilterChip>
                ))}
              </div>
            </section>
          )}
        </div>
      )}
    </BottomSheet>
  );
}
