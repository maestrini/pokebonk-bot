// Zero-dependency module assembler for PokéBonk Bot.
// Concatenates src/*.js in sorted order into a single browser-injectable IIFE.
// Used directly in memory by launcher.mjs, or run `node build.mjs` to regenerate bot.js on disk.
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));

export function assembleBot(baseDir = here) {
  const srcDir = join(baseDir, 'src');
  if (!existsSync(srcDir)) return readFileSync(join(baseDir, 'bot.js'), 'utf8');
  const files = readdirSync(srcDir)
    .filter((f) => /^\d{2}-.+\.js$/i.test(f))
    .sort((a, b) => a.localeCompare(b));
  if (!files.length) return readFileSync(join(baseDir, 'bot.js'), 'utf8');
  return files
    .map((f) => readFileSync(join(srcDir, f), 'utf8').replace(/\r?\n$/, ''))
    .join('\r\n') + '\r\n';
}

const isMain = process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url));
if (isMain) {
  const out = assembleBot(here);
  writeFileSync(join(here, 'bot.js'), out, 'utf8');
  console.log(`Built bot.js (${out.split(/\r?\n/).length} lines from src/)`);
}
