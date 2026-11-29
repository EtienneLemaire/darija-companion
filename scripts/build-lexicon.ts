/**
 * npm run lexicon — builds, from the Darija Open Dataset (CC BY-NC 4.0) at the pinned commit:
 *   - src/data/lexicon/darija-lexicon.json (Latin → Arabic suggestions);
 *   - src/data/lexicon/darija-dictionary.json (English → Darija dictionary, DICTIONARY_PLAN.md §3).
 * Run by hand when DODA_SHA changes; never part of `npm run apk`. Same SHA → same files.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { buildDictionary, serializeDictionary } from '../src/domain/dictionary/build.ts';
import {
  buildLexicon,
  DICTIONARY_PATH,
  DODA_SHA,
  LEXICON_PATH,
  loadTarball,
  readDoda,
  readDodaDictionary,
  readTar,
  serializeLexicon,
} from './lexicon-lib.ts';

const files = readTar(await loadTarball(DODA_SHA));
const data = readDoda(files);
const { lexicon, stats } = buildLexicon(data, DODA_SHA);
const json = serializeLexicon(lexicon);
mkdirSync(dirname(LEXICON_PATH), { recursive: true });
writeFileSync(LEXICON_PATH, json);

console.log(`DODa @ ${DODA_SHA.slice(0, 7)}`);
console.log(`  liste de mots : ${stats.wordRows} lignes (${stats.heldOut} mises de côté pour l'éval)`);
console.log(`  phrases : ${stats.sentenceRows} paires, ${stats.alignedRows} alignées mot à mot`);
console.log(
  `  lexique : ${stats.keys} clés, ${(Buffer.byteLength(json) / 1e6).toFixed(2)} Mo → ${LEXICON_PATH}`,
);

const { dictionary, stats: dict } = buildDictionary(readDodaDictionary(files), DODA_SHA);
const dictJson = serializeDictionary(dictionary);
writeFileSync(DICTIONARY_PATH, dictJson);
console.log(
  `  dictionnaire : ${dict.entries} entrées (${dict.rows} lignes), ${Object.keys(dictionary.index).length} clés anglaises, ` +
    `verbes ${dict.verbsWithMudari}/${dict.verbs} avec moudariʿ, ${(Buffer.byteLength(dictJson) / 1e3).toFixed(0)} Ko → ${DICTIONARY_PATH}`,
);
