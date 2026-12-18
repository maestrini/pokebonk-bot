// PokéBonk bot launcher: starts the game with a remote debugging port and injects the assembled src/ bot and control panel.
// Usage: node launcher.mjs ["path/to/PokeBonk.exe"] (auto-detects if omitted and saves to game-path.txt)
// Does not modify game files: uses conditional breakpoints that always return false at game function entry points to call the bot and obtain the run and input objects.
import { spawn, execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync, readdirSync, watch, mkdirSync, renameSync } from 'node:fs';
import { Script } from 'node:vm';
import { fileURLToPath } from 'node:url';
import { dirname, join, basename } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { assembleBot } from './build.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const PORT = 9333;
const CFG = join(here, 'game-path.txt');                                 // Saved game path for instant reuse next time

// ---------- Auto-locate game exe so no manual path edits are needed ----------
const isGame = (p) => !!p && /^pokebonk\.exe$/i.test(basename(p)) && existsSync(p); // Must be PokeBonk.exe and exist (excludes uninstallers)
const clean = (s) => (s || '').trim().replace(/^["']|["']$/g, '');      // Strip surrounding whitespace and quotes (dragging files adds quotes)
const asExe = (p) => {                                                  // Accepts a folder too: automatically appends PokeBonk.exe
  p = clean(p); if (!p) return null;                                    // Ignore empty input
  if (isGame(p)) return p;                                              // Already an exe path
  const q = join(p, 'PokeBonk.exe'); return isGame(q) ? q : null;       // Folder path: append exe name
};

// Query running game process, Desktop/Start Menu shortcuts, and uninstall registry entries in one PowerShell call
function fromSystem() {
  const ps = `
[Console]::OutputEncoding=[Text.Encoding]::UTF8
$ErrorActionPreference='SilentlyContinue'
Get-Process PokeBonk | ForEach-Object { $_.Path }
$sh=New-Object -ComObject WScript.Shell
$dirs=@([Environment]::GetFolderPath('Desktop'),[Environment]::GetFolderPath('CommonDesktopDirectory'),[Environment]::GetFolderPath('StartMenu'),[Environment]::GetFolderPath('CommonStartMenu'))
foreach($d in $dirs){ if($d){ Get-ChildItem $d -Recurse -Filter *.lnk | Where-Object { $_.Name -match 'poke' } | ForEach-Object { $sh.CreateShortcut($_.FullName).TargetPath } } }
foreach($k in 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*','HKLM:\\Software\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*','HKLM:\\Software\\WOW6432Node\\Microsoft\\Windows\\CurrentVersion\\Uninstall\\*'){
  Get-ItemProperty $k | Where-Object { $_.DisplayName -match 'poke' } | ForEach-Object { $_.InstallLocation; ($_.DisplayIcon -split ',')[0] }
}`;
  try {
    const out = execFileSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', ps], { encoding: 'utf8', timeout: 20000, windowsHide: true });
    for (const line of out.split(/\r?\n/)) { const p = asExe(line); if (p) return p; } // Return first valid match
  } catch {}                                                            // Skip if PowerShell is unavailable
  return null;
}

// Common install locations (Electron defaults to %LOCALAPPDATA%\Programs)
function fromCommon() {
  const env = process.env;
  const c = [
    env.LOCALAPPDATA && join(env.LOCALAPPDATA, 'Programs', 'PokeBonk'),  // Electron per-user default install
    env.LOCALAPPDATA && join(env.LOCALAPPDATA, 'Programs', 'pokebonk'),
    env.ProgramFiles && join(env.ProgramFiles, 'PokeBonk'),              // All-users install
    env['ProgramFiles(x86)'] && join(env['ProgramFiles(x86)'], 'PokeBonk'),
    join(here, '..', 'PokeBonk'), here,                                 // Next to or inside the bot folder
  ];
  for (const d of c) { const p = d && asExe(d); if (p) return p; }      // Return first existing match
  return null;
}

// Last resort: scan all drives (depth-limited, skipping system folders to stay fast)
function fromScan() {
  const skip = /^(windows|\$recycle\.bin|system volume information|programdata|recovery|perflogs|node_modules|\$windows\.~ws|\$winreagent|msocache)$/i;
  const walk = (dir, depth) => {
    let ents; try { ents = readdirSync(dir, { withFileTypes: true }); } catch { return null; } // Skip unreadable folders
    for (const e of ents) if (e.isFile() && /^pokebonk\.exe$/i.test(e.name)) return join(dir, e.name); // Check current level first
    if (depth <= 0) return null;                                        // Stop at max depth
    for (const e of ents) if (e.isDirectory() && !skip.test(e.name)) { const r = walk(join(dir, e.name), depth - 1); if (r) return r; } // Recurse into subdirectories
    return null;
  };
  for (const L of 'CDEFGHIJKLMNOPQRSTUVWXYZ') {                         // Check each drive letter
    const root = `${L}:\\`; if (!existsSync(root)) continue;            // Skip missing drives
    console.log(`Searching ${root} ...`);
    const r = walk(root, 4); if (r && isGame(r)) return r;              // Search up to 4 levels deep
  }
  return null;
}

async function findExe() {
  const arg = asExe(process.argv[2]); if (arg) return arg;             // 1. CLI argument
  if (existsSync(CFG)) { const p = asExe(readFileSync(CFG, 'utf8')); if (p) return p; } // 2. Saved path (re-scan if game moved)
  console.log('First run: auto-locating PokeBonk.exe ...');
  let p = fromSystem() || fromCommon() || fromScan();                   // 3. System info -> common folders -> drive scan
  while (!p) {                                                          // 4. Ask user to drag-and-drop if not found
    const rl = createInterface({ input: process.stdin, output: process.stdout });
    const ans = await rl.question('Game not found. Please drag PokeBonk.exe (or the game folder) into this window and press Enter:\n> ');
    rl.close();
    p = asExe(ans); if (!p) console.log('PokeBonk.exe was not found at that path. Please try again.');
  }
  try { writeFileSync(CFG, p, 'utf8'); } catch {}                       // Save for instant launch next time
  console.log('Game path:', p);
  return p;
}
const BOT = assembleBot(here);

// Hook points: match game source via regex, placing breakpoints at the start or end of each match.
// cond(m, src) builds a conditional expression that invokes bot.js inside the game function and returns false so the game never actually pauses.
// The expression executes inside the game function scope, accessing local and module variables discovered via regex.
const safe = (expr) => `(()=>{try{return ${expr}}catch(_){return null}})()`; // Fall back to null on error; bot.js falls back to rarity
const HOOKS = [
  { name: 'Per-Frame Movement', re: /let [\w$]+=([\w$]+)\.camYaw,[\w$]+=([\w$]+)\.axis\(/, at: 'start',
    cond: (m) => `(window.__pbBot&&window.__pbBot.frame(${m[1]},${m[2]}),false)` },
  { name: 'Level-Up Choice', re: /showLevelUp\(([\w$]+),([\w$]+),([\w$]+)\)\{/, at: 'end',
    cond: (m, src) => {
      // Vitamin upgrade cards only have an id; look up their stat from the game's vitamin table (XX.get(n.vit).stat in offerCard)
      const vit = /([\w$]+)\.get\([\w$]+\.vit\)\.stat/.exec(src)?.[1];
      const stats = vit ? safe(`${m[2]}.map(o=>o.vit!=null?${vit}.get(o.vit)?.stat??null:null)`) : 'null';
      // 3rd parameter is the game's choice callback: (card, 'reroll' | 'banish'), matching clicking Reroll / Banish buttons
      return `(window.__pbBot&&window.__pbBot.levelUp(${m[1]},${m[2]},${stats},${m[3]}),false)`;
    } },
  { name: 'Item Choice', re: /showItemChoice\(([\w$]+),([\w$]+),[\w$]+\)\{/, at: 'end',
    cond: (m, src) => {
      // Items also only have an id; look up rarity and stat modifiers via the game's item info function and item table
      const x = /let [\w$]+=([\w$]+)\([\w$]+\),[\w$]+=[\w$]+\.player\.items\.get\([\w$]+\)\?\?0,[\w$]+=([\w$]+)\.get\(/.exec(src);
      const info = x ? safe(`${m[2]}.map(id=>({rarity:${x[1]}(id)?.rarity??0,stats:(${x[2]}.get(id)?.mods??[]).map(q=>q.stat)}))`) : 'null';
      return `(window.__pbBot&&window.__pbBot.itemChoice(${m[1]},${m[2]},${info}),false)`;
    } },
  { name: 'Blessing Choice', re: /showBlessing\(([\w$]+),[\w$]+,([\w$]+),[\w$]+,[\w$]+\)\{/, at: 'end',   // 3-choice blessing after charging an altar
    cond: (m) => `(window.__pbBot&&window.__pbBot.blessing(${m[1]},${m[2]}),false)` },
  // --- Exact Modal & Structured Data Hooks (zero-regex, language-independent) ---
  { name: 'Sanctuary Path', re: /showSanctuaryPath\(([\w$]+),([\w$]+),([\w$]+)\)\{/, at: 'end',
    cond: (m) => `(window.__pbBot&&window.__pbBot.sanctuaryPath?.(${m[1]},${m[2]},${m[3]}),false)` },
  { name: 'Boss Seals', re: /showSeals\(([\w$]+),([\w$]+),([\w$]+)\)\{/, at: 'end',
    cond: (m) => `(window.__pbBot&&window.__pbBot.seals?.(${m[1]},${m[2]},${m[3]}),false)` },
  { name: 'Cash Overtime', re: /showCashOvertime\(([\w$]+),([\w$]+)\)\{/, at: 'end',
    cond: (m) => `(window.__pbBot&&window.__pbBot.cashOvertime?.(${m[1]},${m[2]}),false)` },
  { name: 'Leave Sanctuary', re: /showLeaveSanctuary\(([\w$]+),([\w$]+)\)\{/, at: 'end',
    cond: (m) => `(window.__pbBot&&window.__pbBot.leaveSanctuary?.(${m[1]},${m[2]}),false)` },
  { name: 'Shiny Ally Swap', re: /showShinySwap\(([\w$]+),([\w$]+),([\w$]+),[\w$]+,([\w$]+)\)\{/, at: 'end',
    cond: (m) => `(window.__pbBot&&window.__pbBot.shinySwap?.(${m[1]},${m[2]},${m[3]},${m[4]}),false)` },
  { name: 'Meowth Shop', re: /showShop\(([\w$]+),([\w$]+)\)\{/, at: 'end',
    cond: (m, src) => {
      const x = /let [\w$]+=([\w$]+)\([\w$]+\),[\w$]+=[\w$]+\.player\.items\.get\([\w$]+\)\?\?0,[\w$]+=([\w$]+)\.get\(/.exec(src);
      const stock = x
        ? safe(`(${m[1]}.shop?.stock??[]).map(s=>({key:s.key,price:s.price,sold:!!s.sold,rarity:${x[1]}(s.key)?.rarity??0,stats:(${x[2]}.get(s.key)?.mods??[]).map(q=>q.stat)}))`)
        : safe(`(${m[1]}.shop?.stock??[]).map(s=>({key:s.key,price:s.price,sold:!!s.sold,rarity:0,stats:[]}))`);
      return `(window.__pbBot&&window.__pbBot.shopData?.(${m[1]},${stock},${m[2]}),false)`;
    } },
  { name: 'Ditto Copy', re: /showDitto\(([\w$]+),([\w$]+)\)\{/, at: 'end',
    cond: (m, src) => {
      const x = /let [\w$]+=([\w$]+)\([\w$]+\),[\w$]+=[\w$]+\.player\.items\.get\([\w$]+\)\?\?0,[\w$]+=([\w$]+)\.get\(/.exec(src);
      const list = x
        ? safe(`[...(${m[1]}.player?.items??[])].map(([k,c])=>({key:k,count:c,rarity:${x[1]}(k)?.rarity??0,stats:(${x[2]}.get(k)?.mods??[]).map(q=>q.stat)}))`)
        : safe(`[...(${m[1]}.player?.items??[])].map(([k,c])=>({key:k,count:c,rarity:0,stats:[]}))`);
      return `(window.__pbBot&&window.__pbBot.dittoData?.(${m[1]},${list},${m[2]}),false)`;
    } },
  { name: 'Hypno Forget', re: /showForget\(([\w$]+),([\w$]+)\)\{/, at: 'end',
    cond: (m) => `(window.__pbBot&&window.__pbBot.forgetData?.(${m[1]},${m[2]}),false)` },
  { name: 'Between-Zones Route', re: /this\.routeOffer\[Number\(([\w$]+)\)\]/, at: 'start',
    cond: () => `(window.__pbBot&&window.__pbBot.zoneRouteData?.(this.run,this.routeOffer),false)` },
  { name: 'Milestone Pact', re: /showPact\(([\w$]+),([\w$]+),([\w$]+)\)\{/, at: 'end',
    cond: (m) => `(window.__pbBot&&window.__pbBot.pactData?.(${m[1]},${m[2]},${m[3]}),false)` },
];

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function targets() {
  try { return await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json(); } catch { return null; }
}

async function main() {
  if (!(await targets())) {
    const EXE = await findExe();                                        // Auto-locate path (skipped if game is already running with debug port)
    console.log('Launching PokéBonk ...');
    spawn(EXE, [`--remote-debugging-port=${PORT}`], { detached: true, stdio: 'ignore' }).unref();
  }
  let page;
  for (let i = 0; i < 240 && !page; i++) {          // Wait up to 2 minutes (keeps waiting while splash screen loads)
    const list = await targets();
    // Only attach to the actual game page (https://pokebonk.com...). Because the install folder also contains "PokeBonk",
    // matching /pokebonk/ previously attached to the file:// splash screen and exited when the splash closed.
    page = list?.find((t) => t.type === 'page' && /^https:\/\/([\w-]+\.)?pokebonk\.com/i.test(t.url) && t.webSocketDebuggerUrl);
    if (!page) await sleep(500);
  }
  if (!page) {
    console.error('Could not connect to the game page. If PokéBonk is already running, close it completely and rerun this launcher.');
    process.exit(1);
  }
  console.log('Connected:', page.url);

  const ws = new WebSocket(page.webSocketDebuggerUrl);
  let seq = 0; const pending = new Map();
  const send = (method, params = {}) => new Promise((res, rej) => {
    const id = ++seq; pending.set(id, { res, rej }); ws.send(JSON.stringify({ id, method, params }));
  });
  const done = new Set();
  ws.onmessage = async (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id) {
      const p = pending.get(msg.id); pending.delete(msg.id);
      if (!p) return;
      msg.error ? p.rej(new Error(msg.error.message)) : p.res(msg.result);
      return;
    }
    if (msg.method === 'Debugger.paused') { send('Debugger.resume').catch(() => {}); return; }
    if (msg.method === 'Debugger.scriptParsed') {
      const { scriptId, url, length } = msg.params;
      if (!/pokebonk\.com\/.*\.js/i.test(url) || /three/i.test(url) || length > 20e6) return;
      let src;
      try { src = (await send('Debugger.getScriptSource', { scriptId })).scriptSource; } catch { return; }
      // Auto-discover obfuscated capture / ally throw / rift inspect method names from the live game bundle
      const capM = /\.capture\.(\$[\w$]+|throwBall)\(/.exec(src) || /\.hit\(['"]KeyE['"]\)[^;]{0,160}\.capture\.(?!canThrow\b|update\b|reset\b|clear\b|dispose\b)([\w$]+)\(/.exec(src);
      const allyM = /\.allies\.(\$[\w$]+|throwBall)\(/.exec(src) || /\.hit\(['"]KeyE['"]\)[^;]{0,160}\.allies\.(?!canThrow\b|update\b|reset\b|clear\b|dispose\b)([\w$]+)\(/.exec(src);
      const riftM = /\.rifts\.(\$[\w$]+|inspect)\(/.exec(src) || /\.hit\(['"]KeyE['"]\)[^;]{0,160}\.rifts\.(?!nearEntrance\b|use\b|update\b|reset\b|clear\b|dispose\b)([\w$]+)\(/.exec(src);
      if (capM || allyM || riftM) {
        const patch = {};
        if (capM) patch.capThrow = capM[1];
        if (allyM) patch.allyThrow = allyM[1];
        if (riftM) patch.riftInspect = riftM[1];
        send('Runtime.evaluate', { expression: `window.__pbHooks=Object.assign(window.__pbHooks||{},${JSON.stringify(patch)})` }).catch(() => {});
        console.log(`  ✓ Detected methods: ${Object.entries(patch).map(([k, v]) => `${k}=${v}`).join(', ')} (${url.split('/').pop()})`);
      }
      // Best-effort extraction of League species & unlock definitions from the live game bundle (order-independent, zero hardcoding;
      // supplemented by live localStorage save inspection and diff-based League DOM scanning in bot.js)
      try {
        const found = new Map();
        const addEntry = (id, name, reqText, types, scaling) => {
          if (!id && !name) return;
          const k = String(id || name).toLowerCase().replace(/[^a-z0-9]/g, '');
          if (!k || k.length < 2 || k.length > 32) return;
          const prev = found.get(k) || { id: id || k, name: name || id, reqText: '', types: [], scaling: '' };
          if (name && name.length >= (prev.name || '').length) prev.name = name;
          if (reqText && reqText.length > (prev.reqText || '').length) prev.reqText = reqText;
          if (types?.length) prev.types = [...new Set([...prev.types, ...types])];
          if (scaling) prev.scaling = scaling;
          found.set(k, prev);
        };
        // Match object literals with id + name (in either order) that look like Pokémon/species definitions
        const objRe = /\{[^{}]{10,700}\}/g;
        let om;
        while ((om = objRe.exec(src)) && found.size < 400) {
          const chunk = om[0];
          if (!/\bname\s*:/.test(chunk)) continue;
          const hasSpeciesSignal = /\b(?:types?|dex|dexNo|num|shiny|evolves?|unlock|challenge|req|starter|passive|baseHp|hp|speed)\s*:/.test(chunk);
          if (!hasSpeciesSignal) continue;
          const idM = /\bid\s*:\s*['"]([a-z0-9_-]{2,28})['"]/i.exec(chunk);
          const nameM = /\bname\s*:\s*['"]([^'"\\]{2,32})['"]/i.exec(chunk);
          if (!nameM) continue;
          const reqM = /\b(?:unlockText|unlockDesc|unlockHint|unlock|challenge|reqText|req|requirement|hint)\s*:\s*['"]([^'"\\]{4,240})['"]/i.exec(chunk);
          const typesM = /\btypes?\s*:\s*\[([^\]]{1,80})\]/i.exec(chunk) || /\btype\s*:\s*['"]([a-z]{3,12})['"]/i.exec(chunk);
          const types = typesM ? typesM[1].replace(/['"\s]/g, '').split(',').map((t) => t.toLowerCase()).filter(Boolean) : [];
          const catM = /\b(?:cat|category|style|scaling|dmgType)\s*:\s*['"](physical|special|mixed|phys|spec)['"]/i.exec(chunk);
          if (!reqM && !types.length && !/\b(?:dex|dexNo|evolves?|baseHp|starter)\s*:/.test(chunk)) continue;
          addEntry(idM ? idM[1] : nameM[1], nameM[1], reqM ? reqM[1] : '', types, catM ? catM[1].toLowerCase() : '');
        }
        if (found.size >= 5) {
          const arr = [...found.values()];
          send('Runtime.evaluate', { expression: `window.__pbLeagueBundle=(window.__pbLeagueBundle||[]).concat(${JSON.stringify(arr)})` }).catch(() => {});
          console.log(`  ✓ Extracted ${arr.length} League definitions (${url.split('/').pop()})`);
        }
        // Best-effort extraction of Achievement & Stardust reward definitions from the live game bundle (zero hardcoding)
        const achMap = new Map();
        const achRe = /\{[^{}]{12,500}\}/g;
        let am;
        while ((am = achRe.exec(src)) && achMap.size < 400) {
          const chunk = am[0];
          const dustM = /\b(?:dust|stardust|rewardDust|reward|polvo)\s*:\s*(\d{1,6})\b/i.exec(chunk);
          if (!dustM) continue;
          const idM = /\bid\s*:\s*['"]([a-z0-9_.-]{2,48})['"]/i.exec(chunk);
          const nameM = /\b(?:title|name)\s*:\s*['"]([^'"\\]{2,64})['"]/i.exec(chunk);
          const descM = /\b(?:desc|description|text|hint|goal|req)\s*:\s*['"]([^'"\\]{4,220})['"]/i.exec(chunk);
          if (!nameM && !descM) continue;
          const targetM = /\b(?:target|goal|max|count|need|amount)\s*:\s*(\d{1,9})\b/i.exec(chunk);
          const id = idM ? idM[1] : (nameM ? nameM[1] : descM[1]);
          const k = id.toLowerCase().replace(/[^a-z0-9]/g, '');
          if (!k || k.length < 2) continue;
          const dust = +dustM[1];
          if (!(dust > 0 && dust <= 500000)) continue;
          achMap.set(k, { id, name: nameM ? nameM[1] : id, desc: descM ? descM[1] : '', dust, max: targetM ? +targetM[1] : 0 });
        }
        if (achMap.size >= 3) {
          const aArr = [...achMap.values()];
          send('Runtime.evaluate', { expression: `window.__pbAchBundle=(window.__pbAchBundle||[]).concat(${JSON.stringify(aArr)})` }).catch(() => {});
          console.log(`  ✓ Extracted ${aArr.length} Achievement definitions (${url.split('/').pop()})`);
        }
        // Best-effort extraction of item / move / relic / vitamin ID -> display name mappings from the live bundle (zero hardcoding)
        const itemMap = {};
        const itemRe = /\{[^{}]{10,450}\}/g;
        let im, itemCount = 0;
        while ((im = itemRe.exec(src)) && itemCount < 1500) {
          const chunk = im[0];
          if (!/\bid\s*:/.test(chunk) || !/\bname\s*:/.test(chunk)) continue;
          if (!/\b(?:rarity|mods|stat|dmg|power|cd|cooldown|cost|price|slot|desc|icon|color|cat|category|kind|type|effect)\s*:/.test(chunk)) continue;
          const idM = /\bid\s*:\s*['"]([a-z0-9_.-]{2,40})['"]/i.exec(chunk);
          const nameM = /\bname\s*:\s*['"]([^'"\\]{2,42})['"]/i.exec(chunk);
          if (!idM || !nameM) continue;
          const k = idM[1].toLowerCase().replace(/[^a-z0-9]/g, '');
          if (k && k.length >= 2 && !itemMap[k]) { itemMap[k] = nameM[1]; itemCount++; }
        }
        if (itemCount >= 10) {
          send('Runtime.evaluate', { expression: `window.__pbItemNames=Object.assign(window.__pbItemNames||{},${JSON.stringify(itemMap)})` }).catch(() => {});
        }
      } catch {}
      for (const h of HOOKS) {
        const m = h.re.exec(src);
        if (!m) continue;
        const idx = h.at === 'end' ? m.index + m[0].length : m.index;
        const before = src.slice(0, idx);
        const lineNumber = (before.match(/\n/g) || []).length;
        const columnNumber = idx - (before.lastIndexOf('\n') + 1);
        try {
          await send('Debugger.setBreakpoint', { location: { scriptId, lineNumber, columnNumber }, condition: h.cond(m, src) });
          console.log(`  ✓ Hooked "${h.name}" (${url.split('/').pop()})`);
          done.add(h.name);
        } catch (e) { console.log(`  ✗ Failed to hook "${h.name}": ${e.message}`); }
      }
    }
  };
  let beatTimer = null;
  let srcWatcher = null;
  let reloadTimer = null;
  let docScriptId = null;
  let reloading = false;
  let queuedReload = null;
  let closing = false;
  const cleanupWatchers = () => {
    if (beatTimer) { clearInterval(beatTimer); beatTimer = null; }
    if (reloadTimer) { clearTimeout(reloadTimer); reloadTimer = null; }
    if (srcWatcher) { try { srcWatcher.close(); } catch {} srcWatcher = null; }
    try { if (process.stdin.isTTY && process.stdin.isRaw) process.stdin.setRawMode(false); } catch {}
  };
  const shutdown = async () => {
    if (closing) return;
    closing = true;
    cleanupWatchers();
    try {
      if (ws.readyState === 1) {
        await Promise.race([
          send('Runtime.evaluate', { expression: 'window.__pbBot?.stop?.()' }).catch(() => {}),
          sleep(400),
        ]);
      }
    } catch {}
    try { ws.close(); } catch {}
    process.exit(0);
  };
  for (const sig of ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK']) {
    try { process.on(sig, () => { shutdown(); }); } catch {}
  }

  ws.onclose = () => {
    cleanupWatchers();
    if (!closing) console.log('Game closed. Launcher exiting.');
    process.exit(0);
  };
  await new Promise((r) => (ws.onopen = r));

  const bootSrc = 'window.__pbLauncherBeat=Date.now();\n' + BOT;
  await send('Page.enable');
  const reg0 = await send('Page.addScriptToEvaluateOnNewDocument', { source: bootSrc }).catch(() => null);
  docScriptId = reg0?.identifier || null;
  await send('Runtime.evaluate', { expression: bootSrc });
  let beatTick = 0, lastExportSig = '', exportingState = false;
  const BACKUP_DIR = join(here, 'backups');
  const LATEST_BACKUP = join(BACKUP_DIR, 'pokebonk-bot-latest.json');
  const maybeAutoExport = async () => {
    if (closing || reloading || exportingState || ws.readyState !== 1) return;
    exportingState = true;
    try {
      const sigRes = await send('Runtime.evaluate', {
        expression: '(window.__pbBot && window.__pbBot.cfg && window.__pbBot.cfg.autoExportOnChange && window.__pbBot.state.getExportSig) ? window.__pbBot.state.getExportSig() : ""',
        returnByValue: true,
      }).catch(() => null);
      const sig = String(sigRes?.result?.value || '');
      if (!sig || sig === lastExportSig) return;
      const dumpRes = await send('Runtime.evaluate', {
        expression: '(window.__pbBot && window.__pbBot.state.buildExportBundle) ? JSON.stringify(window.__pbBot.state.buildExportBundle(), null, 2) : ""',
        returnByValue: true,
      }).catch(() => null);
      const payload = String(dumpRes?.result?.value || '');
      if (!payload || payload.length > 20 * 1024 * 1024) return;
      JSON.parse(payload); // Verify valid JSON before touching disk
      mkdirSync(BACKUP_DIR, { recursive: true });
      const tmp = `${LATEST_BACKUP}.tmp`;
      writeFileSync(tmp, payload, 'utf8');
      renameSync(tmp, LATEST_BACKUP);
      lastExportSig = sig;
    } catch {}
    finally { exportingState = false; }
  };
  beatTimer = setInterval(() => {
    if (ws.readyState === 1) {
      send('Runtime.evaluate', { expression: 'window.__pbLauncherBeat=Date.now()' }).catch(() => {});
      beatTick++;
      if (beatTick % 2 === 0) maybeAutoExport();
    }
  }, 2000);

  // Live Hot-Reload: re-assemble src/ in memory, syntax-check, and re-inject cleanly without restarting PokéBonk
  const hotReload = async (reason = 'src/') => {
    if (closing || ws.readyState !== 1) return;
    if (reloading) { queuedReload = reason; return; }
    reloading = true;
    try {
      const nextBot = assembleBot(here);
      new Script(nextBot, { filename: 'pokebonk-bot.js' }); // Syntax-check before touching the running game
      const nextBoot = 'window.__pbLauncherBeat=Date.now();\n' + nextBot;
      if (docScriptId) {
        await send('Page.removeScriptToEvaluateOnNewDocument', { identifier: docScriptId }).catch(() => {});
      }
      const reg = await send('Page.addScriptToEvaluateOnNewDocument', { source: nextBoot }).catch(() => null);
      docScriptId = reg?.identifier || null;
      await send('Runtime.evaluate', { expression: 'window.__pbReload=true;\n' + nextBoot });
      console.log(`  🔄 Hot-reloaded bot (${nextBot.split(/\r?\n/).length} lines) [${reason}]`);
    } catch (e) {
      console.log(`  ✗ Hot-reload skipped (${reason}): ${e.message}`);
    } finally {
      reloading = false;
      if (queuedReload && !closing && ws.readyState === 1) {
        const nextReason = queuedReload;
        queuedReload = null;
        hotReload(nextReason);
      }
    }
  };
  const srcDir = join(here, 'src');
  if (existsSync(srcDir)) {
    try {
      srcWatcher = watch(srcDir, { persistent: false }, (_ev, fname) => {
        if (fname && !/\.js$/i.test(String(fname))) return;
        if (reloadTimer) clearTimeout(reloadTimer);
        reloadTimer = setTimeout(() => { reloadTimer = null; hotReload(fname ? `src/${fname}` : 'src/'); }, 260);
      });
    } catch {}
  }
  if (process.stdin.isTTY) {
    try {
      process.stdin.setRawMode(true);
      process.stdin.resume();
      process.stdin.on('data', (buf) => {
        const s = buf.toString('utf8');
        if (s === '\u0003') { shutdown(); return; } // Ctrl+C
        if (s === 'r' || s === 'R') hotReload('manual R');
      });
    } catch {}
  }

  await send('Debugger.enable');
  await sleep(4000);
  const missing = HOOKS.filter((h) => !done.has(h.name)).map((h) => h.name);
  if (missing.length) console.log(`Warning: hook point(s) not found: ${missing.join(', ')} (the game may have updated). Corresponding features will not work.`);
  console.log('Panel is in the top-right corner of the game. Press R to hot-reload (src/ auto-watches). Closing this window stops the bot and closes the UI.');
}

main().catch((e) => { console.error(e); process.exit(1); });
