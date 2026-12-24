// Nusantara Courier — Senja Archipelago, entered in make.fun's
// "Make the best open world game" bounty.
//
// The game is plain static files under game/: index.html, style.css and
// the ES modules in game/src (config, world, audio, input, particles,
// render-actors, render-world, hud, shots, main). It plays offline in
// desktop Chrome with keyboard, mouse and touch: walk six sunset
// islands, sail a perahu between them, and deliver five parcels along
// a golden route — post office, lighthouse, floating market, wayang
// gate, volcano — with minimap, route line and task card always on
// screen. Every island, character, boat and note of music is drawn or
// synthesized in code; there are no assets and no network requests.
//
// This program hands the entry in. It checks the repository layout,
// copies game/ and screenshots/ to /output, and writes the dossier
// the judge reads using the vendored make.fun library
// (vendor/makefun-game.ts, unchanged from the kit).
//
// Outside the grader, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The gate's caps for this bounty, from its RULES: dossier text capped
// at 160 KiB, at most 4 screenshots of 256 KiB, game/ within 993
// entries and 48 MiB, every path within 1,000 UTF-8 bytes.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

// Fail loudly here, where the maker can read it, rather than in the
// grader: the layout must be exactly what the rules describe.
function checkLayout(): string[] {
  const problems: string[] = [];
  if (!existsSync(join(here, 'game', 'index.html'))) {
    problems.push('game/index.html is missing');
  }
  const shotsDir = join(here, 'screenshots');
  const shots = existsSync(shotsDir)
    ? readdirSync(shotsDir).filter((name) => !name.startsWith('.'))
    : [];
  if (shots.length < 3 || shots.length > 4) {
    problems.push(`screenshots/ holds ${shots.length} files, the bounty wants 3 or 4`);
  }
  for (const shot of shots) {
    const bytes = statSync(join(shotsDir, shot)).size;
    if (bytes > caps.screenshots!.max_bytes) {
      problems.push(`screenshots/${shot} is ${bytes} bytes, over the 256 KiB cap`);
    }
    if (!/\.(png|jpe?g)$/i.test(shot)) {
      problems.push(`screenshots/${shot} is not a PNG or JPEG`);
    }
  }
  if (!existsSync(join(here, 'LICENSE'))) problems.push('LICENSE is missing');
  if (!existsSync(join(here, 'vendor', 'makefun-game.ts'))) {
    problems.push('vendor/makefun-game.ts is missing');
  }
  return problems;
}

const problems = checkLayout();
if (problems.length > 0) {
  for (const problem of problems) console.error(`main.ts: ${problem}`);
  process.exit(1);
}

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });

const dossier = buildDossier(out, caps);
writeFileSync(join(out, 'dossier.json'), dossier);
console.log(`Nusantara Courier handed in: game/, screenshots/ and dossier.json (${dossier.length} bytes) written to ${out}`);
