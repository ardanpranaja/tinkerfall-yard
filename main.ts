// main.ts — hands Tinkerfall Yard in to make.fun (Node 22, stdlib only).
//
// It copies game/ and screenshots/ from beside this file into /output (or
// MAKEFUN_OUTPUT_DIR outside the grader) and writes /output/dossier.json
// with buildDossier from the kit's vendored library. It runs twice in the
// grader and both runs must write the same bytes, so it does nothing
// time-dependent: no timestamps, no random file order, no network.
//
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps for this bounty: only text_max_bytes shapes the
// dossier bytes; the rest refuse an entry the scorer would refuse anyway
// (more than 4 screenshots or one over 256 KiB; more than 993 files in
// game/ or 48 MiB of game files, or a path under game/ over 1000 bytes).
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function copyClean(source: string, dest: string): void {
  // cpSync follows the source tree as-is; remove the destination first so
  // a stale file from an earlier run can never survive into the output.
  if (existsSync(dest)) rmSync(dest, { recursive: true, force: true });
  cpSync(source, dest, { recursive: true });
}

function listTree(dir: string, prefix: string, lines: string[]): void {
  for (const name of readdirSync(dir).sort()) {
    const path = join(dir, name);
    const rel = prefix ? prefix + '/' + name : name;
    const st = statSync(path);
    if (st.isDirectory()) {
      lines.push(rel + '/');
      listTree(path, rel, lines);
    } else {
      lines.push(rel + ' (' + st.size + ' bytes)');
    }
  }
}

mkdirSync(out, { recursive: true });
copyClean(join(here, 'game'), join(out, 'game'));
if (existsSync(join(here, 'screenshots'))) {
  copyClean(join(here, 'screenshots'), join(out, 'screenshots'));
}

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
} catch (err) {
  if (!(err instanceof DossierError)) throw err;
  // buildDossier stops at its first refusal; print a plain report of what
  // it refused so a local run shows the problem before submission.
  const lines: string[] = ['dossier refused: ' + err.message];
  if (err.limit) lines.push('limit: ' + err.limit);
  const gameLines: string[] = [];
  if (existsSync(join(out, 'game'))) listTree(join(out, 'game'), 'game', gameLines);
  console.error(lines.join('\n') + '\n' + gameLines.join('\n'));
  process.exitCode = 1;
}

// Print a short manifest of what was handed in (stdout only; the grader
// keeps the run's output, and a local run is where this is read).
const shotNames = existsSync(join(out, 'screenshots')) ? readdirSync(join(out, 'screenshots')).sort() : [];
const dossierBytes = statSync(join(out, 'dossier.json')).size;
console.log('Tinkerfall Yard handed in:');
console.log('  game/: ' + readdirSync(join(out, 'game')).sort().join(', '));
console.log('  screenshots/: ' + shotNames.join(', '));
console.log('  dossier.json: ' + dossierBytes + ' bytes');
