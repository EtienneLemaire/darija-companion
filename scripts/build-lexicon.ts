/**
 * npm run lexicon — builds src/data/lexicon/darija-lexicon.json from the Darija Open Dataset
 * (CC BY-NC 4.0) at the pinned commit. Run by hand when DODA_SHA changes; never part of `npm run apk`.
 * Same SHA → same file.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import {
  buildLexicon,
  DODA_SHA,
  LEXICON_PATH,
  loadTarball,
  readDoda,
  readTar,
  serializeLexicon,
} from './lexicon-lib.ts';

const data = readDoda(readTar(await loadTarball(DODA_SHA)));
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
