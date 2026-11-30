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
  StatusDot,
  StatusLegend,
  Tabs,
  cx,
} from '../../ui';
import { useQuickAdd } from '../capture/QuickAddContext';
import { afterOverlaysClosed } from '../../platform/backButton';
import { dictionaryLink } from '../dictionary/labels';
import { ItemDetailView } from './ItemDetailView';
import s from './Library.module.css';

const PAGE = 100;
const TYPES: ItemType[] = ['word', 'verb', 'sentence'];
const STATUSES: ItemStatus[] = ['due', 'learning', 'known', 'new'];
type Picker = 'theme' | 'lesson' | 'status' | null;

/**
 * Bibliothèque (designed): search, tabs with counts, filter chips, status dots + legend.
 * From 900px: table + detail side panel ("Bibliothèque — bureau").
 * Filters live in the URL, so a lesson can link to "its incomplete words" and Back keeps them.
 */
export function LibraryPage() {
  const [params, setParams] = useSearchParams();
  const desktop = useMediaQuery('(min-width: 900px)');
  const quickAdd = useQuickAdd();
  const [picker, setPicker] = useState<Picker>(null);
  const [shown, setShown] = useState(PAGE);
  const withAudio = useItemIdsWithAudio();

  const q = params.get('q') ?? '';
  const type = (TYPES.includes(params.get('type') as ItemType) ? params.get('type') : 'word') as ItemType;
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

  const set = (patch: Record<string, string | undefined>) => {
    setShown(PAGE);
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        for (const [k, v] of Object.entries(patch)) {
          if (v === undefined || v === '') next.delete(k);
          else next.set(k, v);
        }
        return next;
      },
      { replace: true },
    );
  };

  // A filter picked in a sheet is applied once the sheet's history entry is gone (backButton.ts):
  // Back then leaves the library instead of undoing the filter.
  const [picked, setPicked] = useState<Record<string, string | undefined> | null>(null);
  useEffect(() => {
    if (picker || !picked) return;
    setPicked(null);
    afterOverlaysClosed(() => set(picked));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [picker, picked]);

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
  const lesson = lessons?.find((l) => l.id === lessonId);
  const category = categories?.find((c) => c.id === categoryId);
  const anyFilter = !!(status || lessonId || categoryId || incomplete || toVerify || recent || archived);

  const rows = lib?.items ?? [];
  const selected = desktop ? (selectedId ?? rows[0]?.id) : undefined;

  const chips = (
    <div className={s.chips} role="group" aria-label="Filtres">
      <FilterChip
        // Accent only when there is something to review: at 0 it read as an active filter.
        tone={lib?.counts.due ? 'accent' : 'default'}
        selected={status === 'due'}
        onClick={() => set({ statut: status === 'due' ? undefined : 'due' })}
      >
        À réviser{lib ? ` · ${lib.counts.due}` : ''}
      </FilterChip>
      <FilterChip selected={incomplete} onClick={() => set({ incomplets: incomplete ? undefined : '1' })}>
        Incomplets{lib ? ` · ${lib.counts.incomplete}` : ''}
      </FilterChip>
      {(toVerify || !!lib?.counts.toVerify) && (
        // Dictionary words not yet checked with the teacher (DICTIONARY_PLAN.md §5.2).
        <FilterChip selected={toVerify} onClick={() => set({ verifier: toVerify ? undefined : '1' })}>
          À vérifier{lib ? ` · ${lib.counts.toVerify}` : ''}
        </FilterChip>
      )}
      <FilterChip selected={recent} onClick={() => set({ tri: recent ? undefined : 'recent' })}>
        Récents
      </FilterChip>
      <FilterChip selected={!!category} onClick={() => setPicker('theme')}>
        {category ? `Thème : ${category.name}` : 'Thème'}
      </FilterChip>
      <FilterChip selected={!!lesson} onClick={() => setPicker('lesson')}>
        {lesson ? `Leçon ${lessonNumberLabel(lesson.number)}` : 'Leçon'}
      </FilterChip>
      <FilterChip selected={!!status && status !== 'due'} onClick={() => setPicker('status')}>
        {status && status !== 'due' ? STATUS_LABEL[status] : 'Statut'}
      </FilterChip>
      <FilterChip selected={archived} onClick={() => set({ archives: archived ? undefined : '1' })}>
        Archivés
      </FilterChip>
      {anyFilter && (
        <FilterChip
          tone="dashed"
          onClick={() =>
            set({
              statut: undefined,
              lecon: undefined,
              theme: undefined,
              incomplets: undefined,
              verifier: undefined,
              tri: undefined,
              archives: undefined,
            })
          }
        >
          Effacer les filtres
        </FilterChip>
      )}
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

  const empty =
    lib && rows.length === 0 && q.trim() && !anyFilter ? (
      <>
        <p className={s.nothing}>Rien dans ton carnet pour « {q.trim()} ».</p>
        {dictionaryRow}
      </>
    ) : (
      lib &&
      rows.length === 0 && (
        <EmptyState
          title={q ? 'Aucun résultat' : anyFilter ? 'Rien avec ces filtres' : 'Rien ici pour l’instant'}
          action={
            !q && !anyFilter ? (
              <Button size="sm" onClick={() => quickAdd.open({ type })}>
                + Ajouter {type === 'word' ? 'un mot' : type === 'verb' ? 'un verbe' : 'une phrase'}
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
          <LinkButton variant="secondary" size="sm" to="/bibliotheque/memo">
            Mémo
          </LinkButton>
          {desktop && (
            <Button size="sm" onClick={() => quickAdd.open({ type })}>
              + Ajouter
            </Button>
          )}
        </div>
      </div>
      <SearchField value={q} onChange={(v) => set({ q: v, sel: undefined })} />
      <Tabs<ItemType>
        label="Type d'élément"
        value={type}
        onChange={(t) => set({ type: t === 'word' ? undefined : t, sel: undefined })}
        options={[
          { value: 'word', label: `Mots${counts ? ` · ${counts.word}` : ''}` },
          { value: 'verb', label: `Verbes${counts ? ` · ${counts.verb}` : ''}` },
          { value: 'sentence', label: `Phrases${counts ? ` · ${counts.sentence}` : ''}` },
        ]}
      />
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
      picker={picker}
      onClose={() => setPicker(null)}
      lessons={lessons ?? []}
      categories={categories ?? []}
      current={{ lessonId, categoryId, status }}
      onPick={(patch) => {
        setPicked(patch);
        setPicker(null);
      }}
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
                to={`/element/${i.id}/modifier`}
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
      {rows.length > 0 && dictionaryRow}
      {rows.length > 0 && <StatusLegend />}
      {sheets}
    </Page>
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

function FilterSheet({
  picker,
  onClose,
  lessons,
  categories,
  current,
  onPick,
}: {
  picker: Picker;
  onClose: () => void;
  lessons: Array<{ id: string; number: number; title: string }>;
  categories: Array<{ id: string; name: string; isSituation: boolean }>;
  current: { lessonId?: string; categoryId?: string; status?: ItemStatus };
  onPick: (patch: Record<string, string | undefined>) => void;
}) {
  if (!picker) return null;
  const title =
    picker === 'theme'
      ? 'Filtrer par thème'
      : picker === 'lesson'
        ? 'Filtrer par leçon'
        : 'Filtrer par statut';
  return (
    <BottomSheet open auto title={title} onClose={onClose}>
      <div className={s.chips}>
        {picker === 'theme' && (
          <>
            <FilterChip selected={!current.categoryId} onClick={() => onPick({ theme: undefined })}>
              Tous
            </FilterChip>
            {categories.map((c) => (
              <FilterChip
                key={c.id}
                selected={c.id === current.categoryId}
                onClick={() => onPick({ theme: c.id })}
              >
                {c.name}
                {c.isSituation ? ' (situation)' : ''}
              </FilterChip>
            ))}
          </>
        )}
        {picker === 'lesson' && (
          <>
            <FilterChip selected={!current.lessonId} onClick={() => onPick({ lecon: undefined })}>
              Toutes
            </FilterChip>
            {lessons.map((l) => (
              <FilterChip
                key={l.id}
                selected={l.id === current.lessonId}
                onClick={() => onPick({ lecon: l.id })}
              >
                {lessonNumberLabel(l.number)} · {l.title}
              </FilterChip>
            ))}
          </>
        )}
        {picker === 'status' && (
          <>
            <FilterChip selected={!current.status} onClick={() => onPick({ statut: undefined })}>
              Tous
            </FilterChip>
            {STATUSES.map((st) => (
              <FilterChip key={st} selected={st === current.status} onClick={() => onPick({ statut: st })}>
                {STATUS_LABEL[st]}
              </FilterChip>
            ))}
          </>
        )}
      </div>
    </BottomSheet>
  );
}
