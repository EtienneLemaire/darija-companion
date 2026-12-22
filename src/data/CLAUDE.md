# Data rules

## Model

- One `items` table with `type: word | verb | sentence` (Zod discriminated union), not three tables.
- Review state is per **card** = `(itemId, direction)` (`fr_dj`, `dj_fr`, `cloze`). Item status is derived from its
  cards. Every rating is a `reviewLog` row.
- `audioClips`: one recording per item, bytes as `ArrayBuffer`, base64 in backups.

## Schema changes

Bump the Dexie version in `db.ts` with an `upgrade()`, add a unit test migrating a fixture of the previous version,
and update the import validation in `backup.ts`.

## Backup and merge

- Newest `updatedAt` wins per row, so **every write to a mergeable row must move `updatedAt`** or the change never
  survives a merge. Older files without it fall back to `createdAt`.
- Device-local meta isn't exported.
- A *carnet* export (`kind: 'carnet'`) has no cards / reviewLog / toAsk / meta and only merges; its items arrive as
  new cards.

## Lesson notes

- `lessonNotes`: kind, title, body in the light markup of `src/domain/noteText.ts`, inline examples.
  `notePhotos`: one per note, resized JPEG, base64 in backups.
- A note's Darija is *matched* with the notebook (`notesRepo.matchTerms`), never linked or added without the
  learner's tap.
- Deleting a lesson deletes its notes. A carnet carries notes only with the lessons.

## Lexicon and Arabic suggestions

- The DODa lexicon is a lazily loaded JSON chunk (`lexicon/load.ts`). Suggestions combine notebook + lexicon + rules.
- `npm run lexicon` rebuilds it and `npm run lexicon:eval` evaluates it: by hand, only when `DODA_SHA` changes.
- DODa is CC BY-NC 4.0 and must stay credited in Réglages › À propos.
