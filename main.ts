// Ember & Tide — hand-in program for make.fun bounty
// best-card-game-20261218-0000. Copies the playable game and its real
// screenshots into the output directory, then writes dossier.json with the
// kit's own buildDossier so the scorer recomputes identical bytes.
//
// Run locally:  mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { buildDossier } from "./vendor/makefun-game.ts";

const here = dirname(fileURLToPath(import.meta.url));
const outputDir = resolve(process.env.MAKEFUN_OUTPUT_DIR || "/output");

// Start from a clean output tree so stale files can never leak into the
// dossier the scorer rebuilds.
for (const name of ["game", "screenshots", "dossier.json"]) {
  const target = join(outputDir, name);
  if (existsSync(target)) rmSync(target, { recursive: true, force: true });
}
mkdirSync(outputDir, { recursive: true });

for (const name of ["game", "screenshots"]) {
  const source = join(here, name);
  if (!existsSync(source)) {
    throw new Error(`main.ts: missing ${name}/ next to main.ts — nothing to hand in`);
  }
  cpSync(source, join(outputDir, name), { recursive: true });
  console.log(`copied ${name}/ -> ${join(outputDir, name)}`);
}

// The bounty's caps: dossier text, screenshot count/size, game tree size.
const dossier = buildDossier(outputDir, {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
});
const dossierPath = join(outputDir, "dossier.json");
writeFileSync(dossierPath, dossier);
console.log(`wrote ${dossierPath} (${statSync(dossierPath).size} bytes)`);
