// Gol Kilat — the hand-in program (Node 22, standard library only).
// It stages the entry for the grader: copy game/ and screenshots/
// beside this file into the output directory, then write the
// dossier.json the judge reads, using the vendored make.fun library.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output.

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  INDEX_HTML_MAX_BYTES,
  buildDossier,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps: only text_max_bytes shapes the dossier's
// bytes; the rest refuse an entry the scorer would refuse anyway.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function fail(message: string): never {
  console.error(`main.ts: ${message}`);
  process.exit(1);
}

// Stage the entry: game/ and screenshots/ land in the output dir.
const gameSrc = join(here, 'game');
if (!existsSync(gameSrc) || !statSync(gameSrc).isDirectory()) {
  fail('game/ is missing — the playable game lives there');
}
mkdirSync(outDir, { recursive: true });
cpSync(gameSrc, join(outDir, 'game'), { recursive: true });

const shotsSrc = join(here, 'screenshots');
if (!existsSync(shotsSrc) || !statSync(shotsSrc).isDirectory()) {
  fail('screenshots/ is missing — the judge reads the game from its screenshots');
}
const shots = readdirSync(shotsSrc)
  .filter((name) => !name.startsWith('.'))
  .sort();
if (shots.length === 0 || shots.length > DOSSIER_MAX_IMAGES) {
  fail(`screenshots/ holds ${shots.length} images (the entry needs 1–${DOSSIER_MAX_IMAGES})`);
}
for (const name of shots) {
  const size = statSync(join(shotsSrc, name)).size;
  if (size > DOSSIER_MAX_BYTES) fail(`screenshots/${name} is ${size} bytes (max ${DOSSIER_MAX_BYTES})`);
}
mkdirSync(join(outDir, 'screenshots'), { recursive: true });
cpSync(shotsSrc, join(outDir, 'screenshots'), { recursive: true });

// The dossier is the judge's view of the entry; the vendored library
// writes it and refuses anything the gate would refuse.
let dossier: string;
try {
  dossier = buildDossier(outDir, caps);
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  const index = join(gameSrc, 'index.html');
  const indexBytes = existsSync(index) ? statSync(index).size : -1;
  const lines = [
    `buildDossier refuses this entry: ${err.message}`,
    `  game/index.html: ${indexBytes < 0 ? 'missing' : `${indexBytes} bytes (max ${INDEX_HTML_MAX_BYTES})`}`,
    `  screenshots: ${shots.map((n) => `${n} ${statSync(join(shotsSrc, n)).size}B`).join(', ')}`,
  ];
  fail(lines.join('\n'));
}
writeFileSync(join(outDir, 'dossier.json'), dossier);
console.log(
  `Gol Kilat handed in: ${shots.length} screenshots, dossier.json ${dossier.length} bytes -> ${outDir}`,
);
