import { useSearchParams } from 'react-router-dom';
import { noteMatches } from '../../../data';
import { lessonNumberLabel } from '../../../domain/dates';
import { NOTE_KINDS } from '../../../domain/schemas';
import { NOTE_KIND_PLURAL, type NoteKind } from '../../../domain/types';
import { useMemoEntries } from '../../../hooks/data';
import {
  EmptyState,
  FilterChip,
  Icon,
  ItemRow,
  ListGroup,
  Page,
  PageHeader,
  PageTitle,
  SearchField,
} from '../../../ui';
import { noteHeadline } from './noteHelpers';
import s from './Notes.module.css';

/** Section order: what is most useful to look up first. */
const ORDER: NoteKind[] = ['grammar', 'trap', 'culture', 'tip', 'context', 'board'];
const isKind = (v: string | null): v is NoteKind => !!v && (NOTE_KINDS as readonly string[]).includes(v);

/** "Mémo": the notes of every lesson, by kind — the learner's own little grammar book. */
export function MemoPage() {
  const entries = useMemoEntries();
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const kindParam = params.get('type');
  const kind = isKind(kindParam) ? kindParam : undefined;
  const set = (patch: Record<string, string | undefined>) =>
    setParams(
      (p) => {
        const next = new URLSearchParams(p);
        for (const [k, v] of Object.entries(patch)) {
          if (v) next.set(k, v);
          else next.delete(k);
        }
        return next;
      },
      { replace: true },
    );

  const found = (entries ?? []).filter((e) => noteMatches(e.note, q));
  const counts = new Map<NoteKind, number>();
  for (const e of found) counts.set(e.note.kind, (counts.get(e.note.kind) ?? 0) + 1);
  const sections = ORDER.filter((k) => (!kind || k === kind) && counts.get(k));

  return (
    <Page withHeader>
      <PageHeader backLabel="Leçons" backTo="/lecons" />
      <div className={s.titleBlock}>
        <PageTitle>Mémo</PageTitle>
        <p className={s.intro}>
          Les notes de toutes tes leçons, rangées par thème. Ton petit livre de grammaire.
        </p>
      </div>

      {entries && entries.length === 0 ? (
        <EmptyState title="Pas encore de notes">
          Pendant la leçon, ouvre l'onglet « Cours » et touche « + Note » : une règle, un piège, un point de
          culture, une photo du tableau. Tout se retrouve ici.
        </EmptyState>
      ) : (
        <>
          <SearchField
            value={q}
            onChange={(v) => set({ q: v || undefined })}
            placeholder="Chercher : ka-, futur, prix…"
            label="Chercher dans le mémo"
          />
          {/* The kind chips repeat the section headers: only worth it on a long Mémo. */}
          {(entries?.length ?? 0) > 10 && (
            <div className={s.chips}>
              <FilterChip selected={!kind} onClick={() => set({ type: undefined })}>
                Tout · {found.length}
              </FilterChip>
              {/* The selected kind stays, even with no match, so it can always be turned off. */}
              {ORDER.filter((k) => counts.get(k) || k === kind).map((k) => (
                <FilterChip
                  key={k}
                  selected={kind === k}
                  onClick={() => set({ type: kind === k ? undefined : k })}
                >
                  {NOTE_KIND_PLURAL[k]} · {counts.get(k) ?? 0}
                </FilterChip>
              ))}
            </div>
          )}

          {entries && sections.length === 0 && (
            <EmptyState title="Aucune note">Essaie un autre mot : les accents ne comptent pas.</EmptyState>
          )}

          {sections.map((k) => (
            <section key={k} className={s.memoSection} aria-labelledby={`memo-${k}`}>
              <h2 id={`memo-${k}`} className={s.listTitle}>
                {NOTE_KIND_PLURAL[k].toUpperCase()}
              </h2>
              <ListGroup>
                {found
                  .filter((e) => e.note.kind === k)
                  .map(({ note, lesson }) => {
                    const n = note.examples.length;
                    return (
                      <ItemRow
                        key={note.id}
                        to={`/lecons/${lesson.id}?note=${note.id}`}
                        title={noteHeadline(note)}
                        subtitle={[
                          `Leçon ${lessonNumberLabel(lesson.number)} · ${lesson.title}`,
                          n ? `${n} exemple${n > 1 ? 's' : ''}` : '',
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                        trailing={<Icon name="chevronRight" size={16} />}
                      />
                    );
                  })}
              </ListGroup>
            </section>
          ))}
        </>
      )}
    </Page>
  );
}
