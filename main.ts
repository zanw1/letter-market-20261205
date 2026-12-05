// Letter Market — the hand-in program (Node 22+, standard library only).
//
// It copies this repository's game/ (plain static files: game/index.html and
// its ES modules, no library, no network request) and screenshots/ into the
// output directory, then writes /output/dossier.json with the vendored
// make.fun dossier library, so the judge can read the entry.
//
// Serve the game locally with any static server pointed at game/, then open
// index.html. Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DossierError,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// Rebuild the output from scratch, so a second run writes byte-identical
// files instead of layering over the first run's leftovers. Clear the
// directory's contents instead of removing the directory itself: in the
// grading sandbox /output is a mount point the program cannot delete
// (rmSync on it fails with EACCES and the run exits 1).
if (existsSync(out)) {
  for (const entry of readdirSync(out)) {
    rmSync(join(out, entry), { recursive: true, force: true });
  }
} else {
  mkdirSync(out, { recursive: true });
}
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The gate's own caps for this bounty: at most 4 screenshots of 256 KiB,
// game/ within 993 files and 48 MiB, and the dossier's source text within
// 160 KiB. buildDossier refuses anything over them, so a local run is where
// that is caught, before the entry is submitted.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
  console.log(`Letter Market dossier written to ${join(out, 'dossier.json')}`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
