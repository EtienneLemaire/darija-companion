// Typed by hand: letting TypeScript infer the 2 MB generated file would slow every typecheck.
declare module '*/darija-lexicon.json' {
  const lexicon: import('../../domain/translit/types').Lexicon;
  export default lexicon;
}

// Same for the dictionary (DICTIONARY_PLAN.md §3).
declare module '*/darija-dictionary.json' {
  const dictionary: import('../../domain/dictionary/types').DictionaryFile;
  export default dictionary;
}
