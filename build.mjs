// Zero-dependency module assembler & syntax verifier for PokéBonk Bot.
// Concatenates src/*.js in sorted order into a single browser-injectable IIFE in memory.
// Used directly by launcher.mjs; run `node build.mjs` to syntax-check src/ (or `--out <file>` to emit a bundle).
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { Script } from 'node:vm';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));

export function assembleBot(baseDir = here) {
  const srcDir = join(baseDir, 'src');
  if (!existsSync(srcDir)) throw new Error(`Missing src/ directory in ${baseDir}`);
  const files = readdirSync(srcDir)
    .filter((f) => /^\d{2}-.+\.js$/i.test(f))
    .sort((a, b) => a.localeCompare(b));
  if (!files.length) throw new Error(`No numbered module files (01-*.js..) found in ${srcDir}`);
  return files
    .map((f) => readFileSync(join(srcDir, f), 'utf8').replace(/\r?\n$/, ''))
    .join('\r\n') + '\r\n';
}

const isMain = process.argv[1] && resolve(process.argv[1]) === resolve(fileURLToPath(import.meta.url));
if (isMain) {
  const out = assembleBot(here);
  new Script(out, { filename: 'pokebonk-bot.js' });
  const lines = out.split(/\r?\n/).length;
  const outIdx = process.argv.indexOf('--out');
  if (outIdx >= 0 && process.argv[outIdx + 1]) {
    const dest = resolve(here, process.argv[outIdx + 1]);
    writeFileSync(dest, out, 'utf8');
    console.log(`Built ${dest} (${lines} lines from src/) — syntax OK`);
  } else {
    console.log(`Verified src/ (${lines} lines assembled in memory) — syntax OK`);
  }
}
