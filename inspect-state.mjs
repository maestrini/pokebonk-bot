#!/usr/bin/env node
/**
 * ============================================================================
 *  PokéBonk Bot — READ-ONLY State Inspector (inspect-state.mjs)
 * ============================================================================
 *  PURPOSE:
 *    Safely inspects a PokéBonk Bot JSON backup exported from the in-game
 *    panel ("💾 Export JSON") so you (and the assistant) can see exactly what
 *    the bot knows about your League roster, challenges, maps, builds, lab,
 *    and run history — without touching the game or browser.
 *
 *  SECURITY / SAFETY GUARANTEES:
 *    - 100% READ-ONLY: never writes, modifies, or deletes any file.
 *    - ZERO execution: no eval, no Function, no vm, no child_process, no net.
 *    - Strict allowlist: parses JSON strictly with JSON.parse() (max 20 MB)
 *      and outputs only whitelisted PokéBonk planner fields.
 *
 *  USAGE:
 *    node inspect-state.mjs <path-to-pokebonk-export.json> [options]
 *
 *  OPTIONS:
 *    --challenges      List all locked / eligible Pokémon challenges
 *    --unmatched       Show challenges with missing metadata or weak signals
 *    --mon <name>      Inspect everything known about a specific Pokémon
 *    --maps            List all discovered maps and their regions
 *    --builds          Summarize scanned builds & missing items
 *    --json            Output sanitized summary as JSON
 *    --help            Show this help message
 * ============================================================================
 */

import fs from 'node:fs';
import path from 'node:path';

const MAX_FILE_BYTES = 20 * 1024 * 1024; // 20 MB hard cap
const KNOWN_SIGNAL_RE = /\b(?:kanto|johto|hoenn|sinnoh|unova|kalos|alola|galar|hisui|paldea|fire|water|grass|electric|ice|fighting|poison|ground|flying|psychic|bug|rock|ghost|dragon|dark|steel|fairy|normal|burn|poison|freeze|paralyze|heal|recover|gold|coin|fuse|fusion|catch|capture|shiny|crit|boss|rift|seal|hard|nightmare|classic|overtime|level|survive|single\s+run|one\s+run)\b/i;

function printHelp() {
  console.log(`PokéBonk Bot — Read-Only State Inspector (inspect-state.mjs)

Usage:
  node inspect-state.mjs [export.json] [--challenges] [--unmatched] [--mon <name>] [--maps] [--builds] [--json]

If [export.json] is omitted, automatically reads backups/pokebonk-bot-latest.json (or the newest .json in backups/).

How to keep backups/pokebonk-bot-latest.json updated automatically:
  In-game -> open PokéBonk Bot panel (F2) -> "💾 Backup" -> enable "Auto-export on change" (or click "💾 Export JSON").

Safety:
  Read-only local JSON inspection only. No network, no shell, no eval, no file writes.`);
}

function findLatestBackup() {
  const bDir = path.resolve('backups');
  const preferred = path.join(bDir, 'pokebonk-bot-latest.json');
  try {
    if (fs.existsSync(preferred) && fs.statSync(preferred).isFile()) return preferred;
  } catch {}
  try {
    const files = fs.readdirSync(bDir)
      .filter((f) => /\.json$/i.test(f))
      .map((f) => { const full = path.join(bDir, f); return { full, mtime: fs.statSync(full).mtimeMs }; })
      .sort((a, b) => b.mtime - a.mtime);
    if (files.length) return files[0].full;
  } catch {}
  return '';
}

function normId(s) {
  return String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
}

function clampStr(s, maxLen = 240) {
  return String(s ?? '').replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, maxLen);
}

function parseArgs(argv) {
  const opts = { file: '', challenges: false, unmatched: false, maps: false, builds: false, json: false, help: false, mon: '' };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') opts.help = true;
    else if (a === '--challenges') opts.challenges = true;
    else if (a === '--unmatched') opts.unmatched = true;
    else if (a === '--maps') opts.maps = true;
    else if (a === '--builds') opts.builds = true;
    else if (a === '--json') opts.json = true;
    else if (a === '--mon' && i + 1 < argv.length) opts.mon = clampStr(argv[++i], 64);
    else if (!a.startsWith('-') && !opts.file) opts.file = a;
  }
  return opts;
}

function loadExportSafe(filePath) {
  const resolved = path.resolve(filePath);
  let stat;
  try {
    stat = fs.statSync(resolved);
  } catch {
    throw new Error(`File not found: ${resolved}`);
  }
  if (!stat.isFile()) throw new Error(`Not a regular file: ${resolved}`);
  if (stat.size <= 0) throw new Error(`File is empty: ${resolved}`);
  if (stat.size > MAX_FILE_BYTES) throw new Error(`File exceeds 20 MB safety limit (${stat.size} bytes)`);
  if (!/\.json$/i.test(resolved)) throw new Error('Safety check: input file must have a .json extension');

  const raw = fs.readFileSync(resolved, 'utf8');
  let parsed;
  try {
    parsed = JSON.parse(raw);
  } catch (e) {
    throw new Error(`Invalid JSON: ${e.message}`);
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Expected a JSON object exported by PokéBonk Bot');
  }
  return { resolved, data: parsed };
}

function sanitizeBundle(raw) {
  const pc = (raw.plannerCache && typeof raw.plannerCache === 'object') ? raw.plannerCache
    : (raw.mons && typeof raw.mons === 'object') ? raw : {};
  const monsRaw = (pc.mons && typeof pc.mons === 'object') ? Object.values(pc.mons) : [];
  const mons = monsRaw
    .filter((m) => m && typeof m === 'object' && (m.name || m.id))
    .map((m) => ({
      id: normId(m.id || m.name),
      name: clampStr(m.name || m.id, 48),
      dexNum: clampStr(m.dexNum || '', 10),
      unlocked: !!m.unlocked,
      eligible: !!m.eligible,
      shiny: !!m.shiny,
      played: !!m.played,
      wanted: !!m.wanted,
      types: Array.isArray(m.types) ? m.types.map((t) => clampStr(t, 20).toLowerCase()).filter(Boolean) : [],
      region: clampStr(m.region || '', 24).toLowerCase(),
      className: clampStr(m.className || '', 32),
      habitats: Array.isArray(m.habitats) ? m.habitats.map((h) => clampStr(h, 40)).filter(Boolean) : [],
      reqText: clampStr(m.reqText || '', 400),
      cur: Number.isFinite(Number(m.cur)) ? Number(m.cur) : 0,
      max: Number.isFinite(Number(m.max)) ? Number(m.max) : 0,
      challenges: Array.isArray(m.challenges)
        ? m.challenges.slice(0, 10).map((c) => ({
            text: clampStr(c?.text || '', 260),
            cur: Number.isFinite(Number(c?.cur)) ? Number(c.cur) : 0,
            max: Number.isFinite(Number(c?.max)) ? Number(c.max) : 0,
            done: !!c?.done,
          })).filter((c) => c.text)
        : [],
    }))
    .sort((a, b) => a.name.localeCompare(b.name));

  const achsRaw = (pc.achs && typeof pc.achs === 'object') ? Object.values(pc.achs) : [];
  const achs = achsRaw
    .filter((a) => a && typeof a === 'object' && (a.name || a.id))
    .map((a) => ({
      id: normId(a.id || a.name),
      name: clampStr(a.name || a.id, 64),
      desc: clampStr(a.desc || '', 260),
      dust: Number.isFinite(Number(a.dust)) ? Number(a.dust) : 0,
      cur: Number.isFinite(Number(a.cur)) ? Number(a.cur) : 0,
      max: Number.isFinite(Number(a.max)) ? Number(a.max) : 0,
      done: !!a.done,
      claimed: !!a.claimed,
    }));

  const buildsRaw = (pc.builds && typeof pc.builds === 'object') ? Object.values(pc.builds) : [];
  const builds = buildsRaw
    .filter((b) => b && typeof b === 'object' && (b.name || b.partner))
    .map((b) => ({
      name: clampStr(b.name || 'Plan', 48),
      partner: clampStr(b.partner || '', 48),
      selected: !!b.selected,
      items: Array.isArray(b.items)
        ? b.items.slice(0, 40).map((it) => ({
            name: clampStr(it?.name || '', 48),
            kind: clampStr(it?.kind || '', 16),
            owned: !!it?.owned,
            locked: !!it?.locked,
            cost: Number.isFinite(Number(it?.cost)) ? Number(it.cost) : 0,
          }))
        : [],
      warnings: Array.isArray(b.warnings) ? b.warnings.slice(0, 10).map((w) => clampStr(w, 160)) : [],
    }));

  const labRaw = (pc.lab && typeof pc.lab === 'object') ? Object.values(pc.lab) : [];
  const meta = (pc.meta && typeof pc.meta === 'object') ? pc.meta : {};
  const maps = Array.isArray(meta.maps) ? [...new Set(meta.maps.map((m) => clampStr(m, 48)).filter(Boolean))].sort() : [];
  const mapRegions = {};
  if (meta.mapRegions && typeof meta.mapRegions === 'object') {
    for (const [k, v] of Object.entries(meta.mapRegions)) {
      const nk = normId(k), nv = clampStr(v, 24).toLowerCase();
      if (nk && nv) mapRegions[nk] = nv;
    }
  }
  const runHistory = Array.isArray(raw.runHistory) ? raw.runHistory.slice(0, 200) : [];
  return { mons, achs, builds, labCount: labRaw.length, maps, mapRegions, runHistoryCount: runHistory.length };
}

function buildReport(s) {
  const unlocked = s.mons.filter((m) => m.unlocked);
  const eligible = s.mons.filter((m) => !m.unlocked && m.eligible);
  const locked = s.mons.filter((m) => !m.unlocked && !m.eligible);
  const multiChal = s.mons.filter((m) => m.challenges.length > 1);
  const shinyCount = s.mons.filter((m) => m.shiny).length;

  const coverage = {
    totalMons: s.mons.length,
    withTypes: s.mons.filter((m) => m.types.length > 0).length,
    withRegion: s.mons.filter((m) => !!m.region).length,
    withClass: s.mons.filter((m) => !!m.className).length,
    withHabitats: s.mons.filter((m) => m.habitats.length > 0).length,
    withReqText: locked.filter((m) => !!m.reqText).length,
    lockedTotal: locked.length,
  };

  const byRegion = {};
  const byType = {};
  const byClass = {};
  for (const m of unlocked) {
    if (m.region) byRegion[m.region] = (byRegion[m.region] || 0) + 1;
    if (m.className) byClass[m.className] = (byClass[m.className] || 0) + 1;
    for (const t of m.types) byType[t] = (byType[t] || 0) + 1;
  }

  const weakChallenges = locked
    .filter((m) => m.reqText && !KNOWN_SIGNAL_RE.test(m.reqText))
    .map((m) => ({ name: m.name, reqText: m.reqText, cur: m.cur, max: m.max }));

  const missingMetaUnlocked = unlocked
    .filter((m) => !m.types.length || !m.region || !m.className)
    .map((m) => ({
      name: m.name,
      missing: [!m.types.length && 'types', !m.region && 'region', !m.className && 'className'].filter(Boolean),
    }));

  return {
    summary: {
      pokemon: { total: s.mons.length, unlocked: unlocked.length, eligible: eligible.length, locked: locked.length, shiny: shinyCount, multiChallenge: multiChal.length },
      achievements: { total: s.achs.length, done: s.achs.filter((a) => a.done || a.claimed).length, remaining: s.achs.filter((a) => !a.done && !a.claimed).length },
      builds: s.builds.length,
      labUpgrades: s.labCount,
      knownMaps: s.maps.length,
      mappedRegions: Object.keys(s.mapRegions).length,
      runHistory: s.runHistoryCount,
    },
    coverage,
    unlockedRoster: { byRegion, byType, byClass },
    weakChallenges,
    missingMetaUnlockedCount: missingMetaUnlocked.length,
    missingMetaSample: missingMetaUnlocked.slice(0, 15),
  };
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    printHelp();
    process.exit(0);
  }
  const targetFile = opts.file || findLatestBackup();
  if (!targetFile) {
    printHelp();
    console.error('\nNo .json file provided and none found in backups/.');
    process.exit(1);
  }
  const { resolved, data } = loadExportSafe(targetFile);
  const s = sanitizeBundle(data);
  const report = buildReport(s);

  if (opts.json) {
    const out = { file: path.basename(resolved), ...report };
    if (opts.challenges) out.challenges = s.mons.filter((m) => !m.unlocked);
    if (opts.maps) out.maps = s.maps.map((nm) => ({ name: nm, region: s.mapRegions[normId(nm)] || '' }));
    if (opts.builds) out.builds = s.builds;
    if (opts.mon) {
      const q = normId(opts.mon);
      out.matchedMons = s.mons.filter((m) => m.id.includes(q) || normId(m.name).includes(q));
    }
    console.log(JSON.stringify(out, null, 2));
    return;
  }

  const p = report.summary.pokemon;
  console.log(`=== PokéBonk Bot State Inspector (READ-ONLY) ===`);
  console.log(`File: ${path.basename(resolved)}`);
  console.log(`Pokémon: ${p.total} total | ${p.unlocked} unlocked | ${p.eligible} ready to catch | ${p.locked} locked | ${p.shiny} shiny | ${p.multiChallenge} multi-challenge`);
  console.log(`Achievements: ${report.summary.achievements.total} total (${report.summary.achievements.remaining} remaining) | Builds: ${report.summary.builds} | Lab: ${report.summary.labUpgrades} | Runs: ${report.summary.runHistory}`);
  console.log(`Maps: ${report.summary.knownMaps} known (${report.summary.mappedRegions} with region mapping)`);
  console.log(`\nMetadata Coverage: types ${report.coverage.withTypes}/${p.total} | region ${report.coverage.withRegion}/${p.total} | class ${report.coverage.withClass}/${p.total} | habitats ${report.coverage.withHabitats}/${p.total} | locked reqText ${report.coverage.withReqText}/${p.locked}`);

  const fmtMap = (obj) => Object.entries(obj).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}:${v}`).join(', ') || '(none)';
  console.log(`Unlocked by Region: ${fmtMap(report.unlockedRoster.byRegion)}`);
  console.log(`Unlocked by Class:  ${fmtMap(report.unlockedRoster.byClass)}`);
  console.log(`Unlocked by Type:   ${fmtMap(report.unlockedRoster.byType)}`);

  if (opts.mon) {
    const q = normId(opts.mon);
    const hits = s.mons.filter((m) => m.id.includes(q) || normId(m.name).includes(q));
    console.log(`\n--- Pokémon Match: "${opts.mon}" (${hits.length}) ---`);
    for (const m of hits) {
      console.log(`• ${m.name}${m.dexNum ? ` #${m.dexNum}` : ''} [${m.unlocked ? 'Unlocked' : m.eligible ? 'Eligible' : 'Locked'}${m.shiny ? ' ✨' : ''}]`);
      console.log(`  Types: ${m.types.join(', ') || '?'} | Region: ${m.region || '?'} | Class: ${m.className || '?'} | Habitats: ${m.habitats.join(', ') || '?'}`);
      if (m.challenges.length > 1) {
        m.challenges.forEach((c, idx) => console.log(`  Challenge ${idx + 1}: [${c.done ? '✓' : ' '}] ${c.text}${c.max > 0 ? ` (${c.cur}/${c.max})` : ''}`));
      } else if (m.reqText) {
        console.log(`  Challenge: ${m.reqText}${m.max > 0 ? ` (${m.cur}/${m.max})` : ''}`);
      }
    }
  }

  if (opts.challenges) {
    const list = s.mons.filter((m) => !m.unlocked);
    console.log(`\n--- Locked & Eligible Challenges (${list.length}) ---`);
    for (const m of list) {
      const st = m.eligible ? 'READY' : (m.max > 0 ? `${m.cur}/${m.max}` : 'LOCKED');
      console.log(`• ${m.name} [${st}] — ${m.reqText || '(no reqText scanned)'}`);
      if (m.challenges.length > 1) {
        m.challenges.forEach((c, idx) => console.log(`    ${idx + 1}. [${c.done ? '✓' : ' '}] ${c.text}${c.max > 0 ? ` (${c.cur}/${c.max})` : ''}`));
      }
    }
  }

  if (opts.unmatched || (!opts.challenges && !opts.maps && !opts.builds && !opts.mon)) {
    console.log(`\n--- Challenges With Weak / Unrecognized Signals (${report.weakChallenges.length}) ---`);
    for (const w of report.weakChallenges.slice(0, 20)) {
      console.log(`• ${w.name}${w.max > 0 ? ` (${w.cur}/${w.max})` : ''}: ${w.reqText}`);
    }
    if (report.weakChallenges.length > 20) console.log(`  ...and ${report.weakChallenges.length - 20} more (use --json for full list)`);
    if (report.missingMetaUnlockedCount > 0) {
      console.log(`\n--- Unlocked Pokémon Missing Metadata (${report.missingMetaUnlockedCount}) ---`);
      for (const mm of report.missingMetaSample) console.log(`• ${mm.name}: missing ${mm.missing.join(', ')}`);
    }
  }

  if (opts.maps) {
    console.log(`\n--- Discovered Maps (${s.maps.length}) ---`);
    for (const nm of s.maps) {
      const rg = s.mapRegions[normId(nm)] || 'unknown';
      console.log(`• ${nm} [${rg}]`);
    }
  }

  if (opts.builds) {
    console.log(`\n--- Scanned Builds (${s.builds.length}) ---`);
    for (const b of s.builds) {
      const owned = b.items.filter((i) => i.owned).length;
      const missing = b.items.filter((i) => !i.owned).map((i) => i.name);
      console.log(`• ${b.partner} · ${b.name}${b.selected ? ' ★' : ''} (${owned}/${b.items.length})${missing.length ? ` — missing: ${missing.slice(0, 6).join(', ')}` : ''}`);
    }
  }
}

main();
