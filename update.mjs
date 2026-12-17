// Zero-dependency auto-updater for PokéBonk Bot (called by start.bat before launcher.mjs).
// Mode 1: If this folder is a git repo and `git` is installed -> fast-forward `git pull` (skips safely if local edits exist).
// Mode 2: Otherwise -> checks latest GitHub commit SHA and downloads + extracts the HTTPS ZIP archive, preserving user backups/config.
// Never blocks startup: network errors or --no-update / POKEBONK_NO_UPDATE=1 exit cleanly with code 0.
import { execFileSync } from 'node:child_process';
import {
  cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync,
  rmSync, statSync, writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = dirname(fileURLToPath(import.meta.url));
const DEFAULT_REPO = (process.env.POKEBONK_REPO || 'https://github.com/maestrini/pokebonk-bot').replace(/\/+$/, '');
const DEFAULT_BRANCH = process.env.POKEBONK_BRANCH || 'main';
const SHA_FILE = join(ROOT, '.update-sha');
const PRESERVE = new Set(['.git', 'backups', 'config.json', '.update-sha', 'node_modules']);

const args = new Set(process.argv.slice(2));
if (args.has('--no-update') || process.env.POKEBONK_NO_UPDATE === '1') {
  process.exit(0);
}

const run = (cmd, argv, opts = {}) => execFileSync(cmd, argv, {
  cwd: ROOT,
  encoding: 'utf8',
  stdio: ['ignore', 'pipe', 'pipe'],
  timeout: opts.timeout ?? 10000,
  windowsHide: true,
  ...opts,
}).trim();

function hasGit() {
  try {
    run('git', ['--version'], { timeout: 3000 });
    return true;
  } catch {
    return false;
  }
}

function parseGithubSlug(repoUrl) {
  const m = /github\.com[/:]([^/]+)\/([^/.]+?)(?:\.git)?$/i.exec(String(repoUrl || ''));
  return m ? { owner: m[1], repo: m[2] } : null;
}

async function fetchWithTimeout(url, ms = 8000, headers = {}) {
  const ac = new AbortController();
  const t = setTimeout(() => ac.abort(), ms);
  try {
    return await fetch(url, {
      redirect: 'follow',
      signal: ac.signal,
      headers: { 'User-Agent': 'pokebonk-bot-updater', ...headers },
    });
  } finally {
    clearTimeout(t);
  }
}

function updateViaGit() {
  const branch = (() => {
    try {
      const b = run('git', ['rev-parse', '--abbrev-ref', 'HEAD'], { timeout: 3000 });
      return b && b !== 'HEAD' ? b : DEFAULT_BRANCH;
    } catch {
      return DEFAULT_BRANCH;
    }
  })();

  const dirty = run('git', ['status', '--porcelain'], { timeout: 4000 });
  if (dirty) {
    console.log('[update] Local uncommitted changes detected — skipping git pull.');
    return true;
  }

  console.log(`[update] Checking git origin/${branch}...`);
  run('git', ['fetch', '--quiet', 'origin', branch], { timeout: 10000 });
  const behind = Number(run('git', ['rev-list', '--count', `HEAD..origin/${branch}`], { timeout: 4000 })) || 0;
  if (behind <= 0) {
    console.log('[update] Already up to date (git).');
    return true;
  }
  run('git', ['pull', '--ff-only', 'origin', branch], { timeout: 15000 });
  console.log(`[update] Updated via git (${behind} new commit${behind === 1 ? '' : 's'}).`);
  return true;
}

function extractZip(zipPath, destDir) {
  // Windows 10/11 includes bsdtar (`tar -xf`), which extracts .zip fast without spawning PowerShell
  try {
    execFileSync('tar', ['-xf', zipPath, '-C', destDir], { stdio: 'ignore', timeout: 20000, windowsHide: true });
    return;
  } catch {}
  execFileSync('powershell', [
    '-NoProfile', '-NonInteractive', '-Command',
    `Expand-Archive -LiteralPath '${zipPath.replace(/'/g, "''")}' -DestinationPath '${destDir.replace(/'/g, "''")}' -Force`,
  ], { stdio: 'ignore', timeout: 30000, windowsHide: true });
}

function syncDir(srcDir, dstDir) {
  for (const name of readdirSync(srcDir)) {
    if (PRESERVE.has(name)) continue;
    const from = join(srcDir, name);
    const to = join(dstDir, name);
    const st = statSync(from);
    if (st.isDirectory()) {
      cpSync(from, to, { recursive: true, force: true });
    } else {
      cpSync(from, to, { force: true });
    }
  }
}

async function updateViaZip() {
  const slug = parseGithubSlug(DEFAULT_REPO);
  const zipUrl = slug
    ? `https://github.com/${slug.owner}/${slug.repo}/archive/refs/heads/${DEFAULT_BRANCH}.zip`
    : `${DEFAULT_REPO}/archive/refs/heads/${DEFAULT_BRANCH}.zip`;

  let remoteSha = '';
  if (slug) {
    try {
      const res = await fetchWithTimeout(
        `https://api.github.com/repos/${slug.owner}/${slug.repo}/commits/${DEFAULT_BRANCH}`,
        6000,
        { Accept: 'application/vnd.github+json' },
      );
      if (res.ok) {
        const data = await res.json();
        if (data?.sha) remoteSha = String(data.sha);
      }
    } catch {}
  }

  const localSha = existsSync(SHA_FILE) ? readFileSync(SHA_FILE, 'utf8').trim() : '';
  if (remoteSha && localSha && remoteSha === localSha) {
    console.log(`[update] Already up to date (${remoteSha.slice(0, 7)}).`);
    return;
  }

  console.log(`[update] Downloading ${zipUrl}...`);
  const res = await fetchWithTimeout(zipUrl, 20000);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());

  const tmp = mkdtempSync(join(tmpdir(), 'pokebonk-upd-'));
  try {
    const zipPath = join(tmp, 'repo.zip');
    const outDir = join(tmp, 'out');
    mkdirSync(outDir, { recursive: true });
    writeFileSync(zipPath, buf);
    extractZip(zipPath, outDir);
    const entries = readdirSync(outDir).map((n) => join(outDir, n)).filter((p) => statSync(p).isDirectory());
    const extractedRoot = entries.length === 1 ? entries[0] : outDir;
    syncDir(extractedRoot, ROOT);
    if (remoteSha) writeFileSync(SHA_FILE, remoteSha + '\n', 'utf8');
    console.log(`[update] Updated from HTTPS archive${remoteSha ? ` (${remoteSha.slice(0, 7)})` : ''}.`);
  } finally {
    try { rmSync(tmp, { recursive: true, force: true }); } catch {}
  }
}

async function main() {
  try {
    if (existsSync(join(ROOT, '.git')) && hasGit()) {
      updateViaGit();
    } else {
      await updateViaZip();
    }
  } catch (e) {
    const msg = String(e?.message || e || '').split(/\r?\n/)[0].slice(0, 120);
    console.log(`[update] Update check skipped (${msg || 'offline'}).`);
  }
}

main();
