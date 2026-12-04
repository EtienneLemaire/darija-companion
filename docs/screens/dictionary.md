# Dictionnaire — `/dictionnaire`

| | |
|---|---|
| Layer | L2 (own header with a history-based back button; lights the "Bibliothèque" tab) |
| Code | [DictionaryPage.tsx](../../src/features/dictionary/DictionaryPage.tsx), [labels.ts](../../src/features/dictionary/labels.ts), [recent.ts](../../src/features/dictionary/recent.ts) |
| Moment | Consolidate ("comment on dit… ?"), Feed the next lesson |

## Goal

Answer "how do you say … ?" between lessons, offline, from the DODa lexicon (English → Darija), with every
result presented as a **proposal to check with the teacher**, never as the truth.

## For the learner

- Types an English word; gets Darija in Latin (and Arabic on demand), part of speech, theme, other spellings,
  and matches "in an expression".
- Sees immediately if the word is already in the notebook ("Déjà dans ton carnet : … · Voir").
- **"Ajouter au carnet"** opens Quick Add prefilled (Darija, Arabic, muḍāriʿ for verbs, an "Anglais : …" note);
  the learner writes the French themselves.
- **"Demander au prof"** sends the result to *À demander*; when nothing is found, "Demander au prof" adds « Comment
  dit-on « … » ? ».
- Recent searches (last 5) to come back to a word.

## For the teacher

- Every saved dictionary word is marked **"Dictionnaire · à vérifier"** until the learner confirms it was
  validated in class (Fiche › "Vérifié"); the library has an "À vérifier" filter for the lesson.
- Help and source lines repeat: "Ce sont des propositions : vérifie-les avec ton prof."

## Content and UX choices

- Own header: back (history, or Home when opened cold), "Dictionnaire · Anglais → darija". Search field in
  English, autofocus; the query is in the URL (`?q=`), so the library can link here prefilled.
- Idle: help text, recent searches (+ "Effacer"), source line (DODa, CC BY-NC 4.0, offline).
- Loading: "Chargement du dictionnaire…" (the lexicon is a lazily loaded chunk); error: "Réessayer".
- Results: count, "Afficher / Masquer l'arabe" toggle (unless Arabic is shown by default), result cards with
  compact actions (the words must outweigh the buttons), section "Dans une expression".
- Not found: "Introuvable", advice, preview of the question that will be added, "Demander au prof", and a link
  to search the library in French instead.
- A search that stays on screen 1.2 s counts as a recent search; half-typed prefixes are dropped.

## Links

- **Arrives from:** the last row of the one search, [Bibliothèque](library.md) "Chercher « … » dans le
  dictionnaire" (`?q=`), which Home's search icon opens. Home's "EN → ع" pill and Pratiquer's row were removed
  ([SIMPLIFICATION_PLAN.md](../../SIMPLIFICATION_PLAN.md) §1).
- **Leads to:** [Ajout rapide](quick-add.md), [À demander](to-ask.md) (write), [Fiche](item-detail.md) ("Voir"),
  [Bibliothèque](library.md) (not found), [Réglages](settings.md) (source link → À propos).

## Notes for later

- English → Darija only (DODa's glosses are English); French → Darija would need another source.
- The dictionary is reached through the library search only; if it grows (reverse lookup, browsing by
  theme), it may deserve a row in Pratiquer's "Référence" group with Alphabet and Nombres.
- "Ajouter au carnet" files into the current lesson (inferred from the dates) and saves once
  (`closeOnSave`).
