// ==UserScript==
// @name         PokéBonk Full Bot + Background AFK Helper
// @namespace    pokebonk-afk
// @version 3.0.6
// @updateURL    https://raw.githubusercontent.com/maestrini/pokebonk-bot/main/web-userscript/pokebonk-afk.user.js
// @downloadURL  https://raw.githubusercontent.com/maestrini/pokebonk-bot/main/web-userscript/pokebonk-afk.user.js
// @description  Runs the FULL PokéBonk Auto-Bot + Autonomous Progression Planner (all 13 engine hooks, 3D combat/evasion, Bonk Tech v2, live Radar, League/Map/Dust/Builds/Lab auto-scanner, auto-updating live from GitHub main) directly in the browser via ES-module importmap patching — with automatic fallback to the no-hook AFK helper if module interception is unavailable. Active only on pokebonk.com.
// @author       ZCode
// @match        https://pokebonk.com/*
// @match        https://*.pokebonk.com/*
// @run-at       document-start
// @noframes
// @grant        none
// @inject-into  page
// @license MIT
// ==/UserScript==

(function () {
  'use strict';

/* ============================================================
 * PokéBonk Full-Bot ES-Module Importmap Bootstrapper (v3.0.1)
 * Halts initial parse at document-start, patches the 2 Vite
 * chunks containing all 13 hooks (dexmoves + main), places
 * <script type="importmap"> first in <head> (100% HTML spec
 * compliant in Chrome, Firefox, Edge, Safari), and loads live
 * src/01-core.js..08-bootstrap.js from GitHub main.
 * Set localStorage['pb.userscript.mode'] = 'lite' to force lite mode.
 * ============================================================ */
function PB_FULL_BOT_BOOTSTRAP(fallbackToLite) {
  if (window.__pbFullBootRan || window.__pbAndroid || window.__pbBot) return;
  if (document.querySelector && document.querySelector('script[data-pb-importmap]')) return;
  window.__pbFullBootRan = true;
  var LOCAL_US_VER = '3.0.6';
  var USERSCRIPT_RAW = 'https://raw.githubusercontent.com/maestrini/pokebonk-bot/main/web-userscript/pokebonk-afk.user.js';
  console.log('[PokéBonk Userscript v' + LOCAL_US_VER + '] Booting on', location.href);

  function startLiteWithUpdateCheck() {
    fallbackToLite();
    try {
      var s = document.createElement('script');
      s.textContent = buildUserscriptUpdateCheckerSnippet(LOCAL_US_VER, USERSCRIPT_RAW);
      (document.head || document.documentElement).appendChild(s);
      s.remove();
    } catch (e) {}
  }

  try {
    if (localStorage.getItem('pb.userscript.mode') === 'lite') { startLiteWithUpdateCheck(); return; }
    if (sessionStorage.getItem('pb.userscript.fallbackOnce') === '1') {
      var prevErr = sessionStorage.getItem('pb.userscript.lastErr') || 'unknown';
      sessionStorage.removeItem('pb.userscript.fallbackOnce');
      sessionStorage.removeItem('pb.userscript.lastErr');
      console.warn('[PokéBonk Full Bot] Fell back to lite mode due to:', prevErr);
      startLiteWithUpdateCheck();
      return;
    }
  } catch (e) {}

  var supportsImportMap = typeof HTMLScriptElement !== 'undefined' && (
    typeof HTMLScriptElement.supports !== 'function' || HTMLScriptElement.supports('importmap')
  );
  if (!supportsImportMap) {
    startLiteWithUpdateCheck();
    return;
  }

  // Suppress PokéBonk's inline data-pb-recovery error handler before window.stop() so it doesn't redirect to ?pb-reload=...
  try {
    window.addEventListener('error', function (ev) {
      try { ev.stopImmediatePropagation(); } catch (e) {}
    }, true);
  } catch (e) {}

  // Stop the unpatched document parse BEFORE Chrome/Safari's preload scanner triggers module loading
  try { window.stop(); } catch (e) {}

  // Disable Service Worker so stale cached SWs don't interfere with module loading
  try {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.getRegistrations().then(function (rs) {
        rs.forEach(function (r) { r.unregister(); });
      }).catch(function () {});
      try {
        Object.defineProperty(navigator.serviceWorker, 'register', {
          value: function () { return Promise.resolve({}); },
          configurable: true
        });
      } catch (e) {}
    }
  } catch (e) {}

  var RAW_BASE = 'https://raw.githubusercontent.com/maestrini/pokebonk-bot/main/src/';
  var USERSCRIPT_RAW = 'https://raw.githubusercontent.com/maestrini/pokebonk-bot/main/web-userscript/pokebonk-afk.user.js';
  var LOCAL_US_VER = '3.0.6';
  var SRC_PARTS = [
    '01-core.js', '02-combat.js', '03-modals.js', '04-bot-ui.js',
    '05-league-analyzer.js', '06-dust-lab-builds.js', '07-planner-ui.js', '08-bootstrap.js'
  ];
  var CACHE_KEY = 'pb.userscript.botCache.v1';
  var detectedHooks = {};

  function buildUserscriptUpdateCheckerSnippet(curVer, rawUrl) {
    return '\n(function(){try{' +
      'var cur=' + JSON.stringify(curVer) + ',url=' + JSON.stringify(rawUrl) + ';' +
      'var cmp=function(a,b){var pa=String(a).split(".").map(Number),pb=String(b).split(".").map(Number);for(var i=0;i<Math.max(pa.length,pb.length);i++){var da=pa[i]||0,db=pb[i]||0;if(da!==db)return da>db?1:-1;}return 0;};' +
      'fetch(url+"?v="+Math.floor(Date.now()/1000),{cache:"no-store"}).then(function(r){return r.ok?r.text():"";}).then(function(txt){' +
        'var m=/\\/\\/\\s*@version\\s+([0-9]+(?:\\.[0-9]+)*)/i.exec(txt.slice(0,1200));' +
        'if(!m||cmp(m[1],cur)<=0)return;' +
        'var show=function(){' +
          'if(!document.body||document.getElementById("pb-us-upd"))return;' +
          'var d=document.createElement("div");d.id="pb-us-upd";' +
          'd.style.cssText="position:fixed;right:12px;bottom:12px;z-index:2147483647;display:flex;align-items:center;gap:8px;padding:7px 11px;border-radius:10px;background:rgba(16,20,30,.94);color:#e8eefc;border:1px solid rgba(82,224,116,.55);font:600 12px/1.2 system-ui,sans-serif;box-shadow:0 6px 20px rgba(0,0,0,.45)";' +
          'd.innerHTML="<span>⬆️ Userscript v"+m[1]+" available</span><a href=\\""+url+"\\" target=\\"_blank\\" rel=\\"noopener\\" style=\\"padding:4px 9px;border-radius:7px;background:#2ea043;color:#fff;text-decoration:none;font-weight:700\\">Update</a><button type=\\"button\\" style=\\"background:none;border:0;color:#9aa7bd;cursor:pointer;font-size:14px;padding:0 2px\\">×</button>";' +
          'd.querySelector("button").onclick=function(){d.remove();};' +
          'document.body.appendChild(d);' +
        '};' +
        'if(document.body)show();else document.addEventListener("DOMContentLoaded",show,{once:true});' +
      '}).catch(function(){});' +
    '}catch(e){}})();\n';
  }

  function safe(expr) {
    return '(()=>{try{return ' + expr + '}catch(_){return null}})()';
  }

  function detectHookMethods(src) {
    var capM = /\.capture\.(\$[\w$]+|throwBall)\(/.exec(src) || /\.hit\(['"]KeyE['"]\)[^;]{0,160}\.capture\.(?!canThrow\b|update\b|reset\b|clear\b|dispose\b)([\w$]+)\(/.exec(src);
    var allyM = /\.allies\.(\$[\w$]+|throwBall)\(/.exec(src) || /\.hit\(['"]KeyE['"]\)[^;]{0,160}\.allies\.(?!canThrow\b|update\b|reset\b|clear\b|dispose\b)([\w$]+)\(/.exec(src);
    var riftM = /\.rifts\.(\$[\w$]+|inspect)\(/.exec(src) || /\.hit\(['"]KeyE['"]\)[^;]{0,160}\.rifts\.(?!nearEntrance\b|use\b|update\b|reset\b|clear\b|dispose\b)([\w$]+)\(/.exec(src);
    if (capM) detectedHooks.capThrow = capM[1];
    if (allyM) detectedHooks.allyThrow = allyM[1];
    if (riftM) detectedHooks.riftInspect = riftM[1];
  }

  function patchChunkJs(orig) {
    var patched = orig;
    var count = 0;
    detectHookMethods(orig);

    // 1) Per-Frame Movement
    var reFrame = /let [\w$]+=([\w$]+)\.camYaw,[\w$]+=([\w$]+)\.axis\(/;
    var fm = reFrame.exec(patched);
    if (fm) {
      var call = '(window.__pbBot&&window.__pbBot.frame(' + fm[1] + ',' + fm[2] + '));';
      patched = patched.slice(0, fm.index) + call + patched.slice(fm.index);
      count++;
    }

    function hookAfter(re, build) {
      var m = re.exec(patched);
      if (!m) return;
      var c = build(m, patched);
      var at = m.index + m[0].length;
      patched = patched.slice(0, at) + c + patched.slice(at);
      count++;
    }

    var itemLookupRe = /let [\w$]+=([\w$]+)\([\w$]+\),[\w$]+=[\w$]+\.player\.items\.get\([\w$]+\)\?\?0,[\w$]+=([\w$]+)\.get\(/;

    // 2) Level-Up Choice
    hookAfter(/showLevelUp\(([\w$]+),([\w$]+),([\w$]+)\)\{/, function (m, src) {
      var vit = /([\w$]+)\.get\([\w$]+\.vit\)\.stat/.exec(src);
      var stats = vit ? safe(m[2] + '.map(o=>o.vit!=null?' + vit[1] + '.get(o.vit)?.stat??null:null)') : 'null';
      return '(window.__pbBot&&window.__pbBot.levelUp(' + m[1] + ',' + m[2] + ',' + stats + ',' + m[3] + '));';
    });
    // 3) Item Choice
    hookAfter(/showItemChoice\(([\w$]+),([\w$]+),[\w$]+\)\{/, function (m, src) {
      var x = itemLookupRe.exec(src);
      var info = x ? safe(m[2] + '.map(id=>({rarity:' + x[1] + '(id)?.rarity??0,stats:(' + x[2] + '.get(id)?.mods??[]).map(q=>q.stat)}))') : 'null';
      return '(window.__pbBot&&window.__pbBot.itemChoice(' + m[1] + ',' + m[2] + ',' + info + '));';
    });
    // 4) Blessing Choice
    hookAfter(/showBlessing\(([\w$]+),[\w$]+,([\w$]+),[\w$]+,[\w$]+\)\{/, function (m) {
      return '(window.__pbBot&&window.__pbBot.blessing(' + m[1] + ',' + m[2] + '));';
    });
    // 5) Sanctuary Path
    hookAfter(/showSanctuaryPath\(([\w$]+),([\w$]+),([\w$]+)\)\{/, function (m) {
      return '(window.__pbBot&&window.__pbBot.sanctuaryPath?.(' + m[1] + ',' + m[2] + ',' + m[3] + '));';
    });
    // 6) Boss Seals
    hookAfter(/showSeals\(([\w$]+),([\w$]+),([\w$]+)\)\{/, function (m) {
      return '(window.__pbBot&&window.__pbBot.seals?.(' + m[1] + ',' + m[2] + ',' + m[3] + '));';
    });
    // 7) Cash Overtime
    hookAfter(/showCashOvertime\(([\w$]+),([\w$]+)\)\{/, function (m) {
      return '(window.__pbBot&&window.__pbBot.cashOvertime?.(' + m[1] + ',' + m[2] + '));';
    });
    // 8) Leave Sanctuary
    hookAfter(/showLeaveSanctuary\(([\w$]+),([\w$]+)\)\{/, function (m) {
      return '(window.__pbBot&&window.__pbBot.leaveSanctuary?.(' + m[1] + ',' + m[2] + '));';
    });
    // 9) Shiny Ally Swap
    hookAfter(/showShinySwap\(([\w$]+),([\w$]+),([\w$]+),[\w$]+,([\w$]+)\)\{/, function (m) {
      return '(window.__pbBot&&window.__pbBot.shinySwap?.(' + m[1] + ',' + m[2] + ',' + m[3] + ',' + m[4] + '));';
    });
    // 10) Meowth Shop
    hookAfter(/showShop\(([\w$]+),([\w$]+)\)\{/, function (m, src) {
      var x = itemLookupRe.exec(src);
      var stock = x
        ? safe('(' + m[1] + '.shop?.stock??[]).map(s=>({key:s.key,price:s.price,sold:!!s.sold,rarity:' + x[1] + '(s.key)?.rarity??0,stats:(' + x[2] + '.get(s.key)?.mods??[]).map(q=>q.stat)}))')
        : safe('(' + m[1] + '.shop?.stock??[]).map(s=>({key:s.key,price:s.price,sold:!!s.sold,rarity:0,stats:[]}))');
      return '(window.__pbBot&&window.__pbBot.shopData?.(' + m[1] + ',' + stock + ',' + m[2] + '));';
    });
    // 11) Ditto Copy
    hookAfter(/showDitto\(([\w$]+),([\w$]+)\)\{/, function (m, src) {
      var x = itemLookupRe.exec(src);
      var list = x
        ? safe('[...(' + m[1] + '.player?.items??[])].map(([k,c])=>({key:k,count:c,rarity:' + x[1] + '(k)?.rarity??0,stats:(' + x[2] + '.get(k)?.mods??[]).map(q=>q.stat)}))')
        : safe('[...(' + m[1] + '.player?.items??[])].map(([k,c])=>({key:k,count:c,rarity:0,stats:[]}))');
      return '(window.__pbBot&&window.__pbBot.dittoData?.(' + m[1] + ',' + list + ',' + m[2] + '));';
    });
    // 12) Hypno Forget
    hookAfter(/showForget\(([\w$]+),([\w$]+)\)\{/, function (m) {
      return '(window.__pbBot&&window.__pbBot.forgetData?.(' + m[1] + ',' + m[2] + '));';
    });
    // 13) Between-Zones Route Offer
    var reRoute = /this\.routeOffer\[Number\(([\w$]+)\)\]/;
    var rm = reRoute.exec(patched);
    if (rm) {
      var rCall = '(window.__pbBot&&window.__pbBot.zoneRouteData?.(this.run,this.routeOffer));';
      patched = patched.slice(0, rm.index) + rCall + patched.slice(rm.index);
      count++;
    }
    // 14) Endless Milestone Pact
    hookAfter(/showPact\(([\w$]+),([\w$]+),([\w$]+)\)\{/, function (m) {
      return '(window.__pbBot&&window.__pbBot.pactData?.(' + m[1] + ',' + m[2] + ',' + m[3] + '));';
    });
    return { code: patched, count: count };
  }

  function rewriteRelativeImports(code, chunkUrl, assetsBase) {
    return code
      .replace(/\bimport\.meta\.url\b/g, JSON.stringify(chunkUrl))
      .replace(/(\bfrom\s*)(["'`])(\.\/[^"'`]+\.js)\2/g, function (_, pre, q, rel) {
        return pre + q + assetsBase + rel.slice(2) + q;
      })
      .replace(/(\bimport\s*\(\s*)(["'`])(\.\/[^"'`]+\.js)\2(\s*\))/g, function (_, pre, q, rel, post) {
        return pre + q + assetsBase + rel.slice(2) + q + post;
      })
      .replace(/(\bimport\s*)(["'`])(\.\/[^"'`]+\.js)\2/g, function (_, pre, q, rel) {
        return pre + q + assetsBase + rel.slice(2) + q;
      });
  }

  function fetchFullBotSource() {
    var bust = '?v=' + Math.floor(Date.now() / 1000);
    return Promise.all(SRC_PARTS.map(function (part) {
      return fetch(RAW_BASE + part + bust, { cache: 'no-store' }).then(function (r) {
        if (!r.ok) throw new Error('HTTP ' + r.status + ' for ' + part);
        return r.text();
      });
    })).then(function (parts) {
      var full = parts.join('\n');
      try { localStorage.setItem(CACHE_KEY, full); } catch (e) {}
      return full;
    }).catch(function (err) {
      var cached = '';
      try { cached = localStorage.getItem(CACHE_KEY) || ''; } catch (e) {}
      if (cached.length > 10000) return cached;
      throw err;
    });
  }

  setTimeout(async function () {
    try {
      var htmlRes = await fetch(location.href, { credentials: 'same-origin' });
      if (!htmlRes.ok) throw new Error('html HTTP ' + htmlRes.status);
      var html = await htmlRes.text();
      var entryM = /<script[^>]+type=["']module["'][^>]+src=["']([^"']*assets\/main-[^"']+\.js)["'][^>]*>/i.exec(html);
      if (!entryM) throw new Error('entry module tag not found');
      var bootUrl = new URL(entryM[1], location.href).href;
      var bootFile = bootUrl.split('/').pop().split('?')[0];
      var assetsBase = bootUrl.slice(0, bootUrl.lastIndexOf('/') + 1);

      var bootRes = await fetch(bootUrl);
      if (!bootRes.ok) throw new Error('boot HTTP ' + bootRes.status);
      var bootCode = await bootRes.text();
      var mapM = /m\.f=\[([^\]]+)\]/.exec(bootCode);
      if (!mapM) throw new Error('__vite__mapDeps not found');
      var jsFiles = [];
      mapM[1].replace(/"(\.\/[^"]+\.js)"/g, function (_, f) { jsFiles.push(f.slice(2)); });
      var dexFile = jsFiles.find(function (f) { return /^dexmoves-/i.test(f); });
      var gameFile = jsFiles.find(function (f) { return /^main-/i.test(f) && f !== bootFile; });
      if (!dexFile || !gameFile) throw new Error('target chunks not found');

      var dexUrl = assetsBase + dexFile;
      var gameUrl = assetsBase + gameFile;
      var results = await Promise.all([
        fetch(dexUrl).then(function (r) { if (!r.ok) throw new Error('dex HTTP ' + r.status); return r.text(); }),
        fetch(gameUrl).then(function (r) { if (!r.ok) throw new Error('game HTTP ' + r.status); return r.text(); }),
        fetchFullBotSource()
      ]);
      var dexPatched = patchChunkJs(results[0]);
      var gamePatched = patchChunkJs(results[1]);
      var botSrc = results[2];
      if (!dexPatched.count || !gamePatched.count) {
        throw new Error('hook mismatch (dex=' + dexPatched.count + ', game=' + gamePatched.count + ')');
      }

      var dexFinal = rewriteRelativeImports(dexPatched.code, dexUrl, assetsBase);
      var gameFinal = rewriteRelativeImports(gamePatched.code, gameUrl, assetsBase);
      var dexBlob = URL.createObjectURL(new Blob([dexFinal], { type: 'text/javascript' }));
      var gameBlob = URL.createObjectURL(new Blob([gameFinal], { type: 'text/javascript' }));

      var importsMap = {};
      importsMap[dexUrl] = dexBlob;
      importsMap[gameUrl] = gameBlob;
      var headInject = '\n<script data-pb-importmap="1" type="importmap">' + JSON.stringify({ imports: importsMap }) + '<\/script>' +
        '\n<script>window.__pbFullBootRan=true;window.__pbHooks=Object.assign(window.__pbHooks||{},' + JSON.stringify(detectedHooks) + ');<\/script>';
      var safeBotSrc = botSrc.replace(/<\/script/gi, '<\\/script');
      var usUpdateCheck = buildUserscriptUpdateCheckerSnippet(LOCAL_US_VER, USERSCRIPT_RAW);
      var bodyInject = '\n<script id="pb-fullbot-boot">try{\n' + safeBotSrc + usUpdateCheck + '\nconsole.log("[PokéBonk Full Bot] Active with ' + (dexPatched.count + gamePatched.count) + ' hooks via ES-module importmap!");\n}catch(e){console.error("[PokéBonk Full Bot] Boot error:",e);}<\/script>\n';

      // Strip inline data-pb-recovery script so it cannot force a ?pb-reload redirect during patched module boot
      var cleanHtml = html.replace(/<script[^>]*data-pb-recovery[^>]*>[\s\S]*?<\/script>/i, '');
      // IMPORTANT: use function replacers so $&, $1, $' inside botSrc are NEVER expanded by String.prototype.replace!
      var patchedHtml = cleanHtml.replace(/<head([^>]*)>/i, function (m) { return m + headInject; });
      if (/<\/body>/i.test(patchedHtml)) {
        patchedHtml = patchedHtml.replace(/<\/body>/i, function () { return bodyInject + '</body>'; });
      } else {
        patchedHtml += bodyInject;
      }

      // Mark any earlier data-pb-recovery closure as ready BEFORE document.open() clears its event listener,
      // otherwise its surviving 45s setTimeout would still draw #boot-retry over the running game!
      try { window.dispatchEvent(new Event('pokebonk:modules-ready')); } catch (e) {}
      document.open();
      document.write(patchedHtml);
      document.close();
    } catch (err) {
      var reason = err && err.message ? err.message : String(err);
      console.warn('[PokéBonk Full Bot] Falling back to lite AFK userscript:', reason);
      try {
        sessionStorage.setItem('pb.userscript.fallbackOnce', '1');
        sessionStorage.setItem('pb.userscript.lastErr', reason);
      } catch (e) {}
      location.reload();
    }
  }, 0);
}

/* ============================================================
 * PokéBonk Background AFK Helper · Lite Fallback Core
 * Runs automatically if Full-Bot importmap interception is
 * unavailable or if localStorage['pb.userscript.mode']='lite'.
 * ============================================================ */
function PB_AFK_CORE() {
  'use strict';
  var PB_AFK_VERSION = "3.0.6"; // Synced with userscript @version / extension manifest (verified by build.js)
  if (window.__pbg_run) return;
  window.__pbg_run = true;

  /* ---------------- Configuration ---------------- */
  var LS_KEY = 'pbg.cfg.v2';
  var DEFAULTS = {
    enabled: false,
    dir: 'cw',                                  // cw = clockwise / ccw = counter-clockwise
    phaseMs: 1000,                              // Duration per circling step (controls circle size)
    spaceMode: 'tap', spaceEvery: 400, spaceHold: 90,   // Space: tap / hold / off
    shiftMode: 'tap', shiftEvery: 2000, shiftHold: 150, // Shift: tap / hold / off
    ultMode: 'tap', ultEvery: 900, ultHold: 120,        // Ultimate R: cast when ready (probed periodically)
    interactMode: 'tap', interactEvery: 1500,           // Interact E: pick up / activate / catch
    interactPick: 1,                                    // Modal item index to pick (1-4; falls back to 1 -> Esc)
    pickMode: 'quality',                                // Modal pick mode: quality = highest rarity / index = fixed slot
    usePlan: true,                                      // v2.7.4: pick cards & relics by Plan > Fav > Goal > Priority Stats > Rarity
    planWeight: '1',                                    // v2.10.0: rarity tiers Build Plan can overcome: '0' (tie-break) | '1' (1 gap, default) | '2' | '3' | 'always'
    goalMode: 'auto',                                   // v2.12.0: In-run goal bias: auto | speedrun | heal | gold | catch | fusion | clear | off (gold skips Meowth Shop; speedrun rushes Boss immediately)
    prioStats: [],                                      // Priority stats to boost in card/shop picking (e.g. ['luck', 'xpGain'])
    allowCurse: false,                                  // Allow Difficulty/Curse cards without penalty
    skillFirst: true,                                   // New moves first: pick "new move" cards on level-up until move slots are full, then resume rarity priority
    pickLog: true,                                      // Show brief on-screen toast notifications for automated actions
    circleMode: 'spring',                               // Circle mode: spring = drifting sweep / circle = closed loop in place
    catchPriority: true,                                // When a weakened wild Pokémon awaits capture: pause attacks, follow compass, press E to throw Poké Ball
    navMode: 'safe',                                    // Auto-navigation: safe = walk toward selected interactables by priority / off = disabled
    navItems: { altar: true, freechest: true, meowth: true, challenge: true, shrine: true, trick: true, ditto: true, magnet: true, snorlax: true, berry: true, hypno: false, egg: true },
    navOrder: ['altar', 'freechest', 'meowth', 'challenge', 'shrine', 'trick', 'ditto', 'magnet', 'snorlax', 'berry', 'hypno', 'egg'],
    autoUnpause: true,                          // Auto-click "Continue" to dismiss pause menu
    autoRestart: true,                          // Auto-restart after defeat/victory summary screen
    autoReconnect: true,                        // Auto-click "Retry" after disconnect
    autoStart: true,                            // v2.7.0: on main menu / character select, auto-click Play -> Classic Mode -> Starter -> Start
    rifts: true,                                // v2.7.3: save 3 incense, press X for Fused Rift, pick affix & highest-rarity relic
    riftAffixMode: 'smart',                     // v2.9.0: Rift affix choice: smart (Goal & Safe) | stars (Highest Stars) | safe (Safest)
    smartUlt: true,                             // v2.7.6: Smart Ult — press R only when charged and enemies within 10m >= ultMin
    bossRiftUltSpam: true,                      // v2.13.0: Spam Ult (R) immediately whenever ready during Boss & Rift fights
    autoOrbs: true,                             // v2.14.0: Auto-use carried Orbs via KeyB during crowds, Bosses, or low HP
    autoReleaseLevels: true,                    // v2.14.0: Auto-release held level-ups via KeyL when 3+ stack or before Boss
    ultMin: 12,                                 // v2.7.6: minimum enemies within 10m to cast R
    smartForm: true,                            // v2.7.6: Auto Mega / Max Form (F) when charged
    formMode: 'smart',                          // smart (Boss + End/Swarm/Low HP) | boss (Boss only) | always (Whenever ready)
    bossBurstAlign: true,                       // v2.10.0: Hold Ult (R) & Mega Form (F) strictly while planning to summon Boss until Boss dies
    enterOvertime: false,                       // v2.10.0: Enter Overtime after Sanctuary boss instead of leaving
    overtimeTierMode: 'soft',                   // v2.10.0: Overtime tier choice order: soft (softest first) | hard (hardest first)
    zoneChoiceMode: 'smart',                    // v2.13.0: Between-zones choice: smart | shiny | fast | farm | safe | risky | manual
    zonePreferShiny: true,                      // v2.13.0: Strongly prioritize any next-zone card mentioning Shiny / ✨
    psyduckMode: 'auto',                        // v2.13.0: Psyduck NPC: auto (Heal <75% else Calm) | calm (#1) | heal (#2) | skip (#3) | manual
    speedrunZeroSeals: true,                    // v2.13.0: Force 0 Boss Seals in Speedrun mode
    relicTakeNone: true,                        // v2.11.0: Click "Take none" on Rift Relic swap when replacing would be a downgrade
    tryUnknown: true,                           // v2.12.0: Future-proof: try unrecognized / Unown / Glyph map labels automatically (skipped in Speedrun)
    smartFlee: true,                            // v2.7.6: Low-HP Flee — when HP < fleeHp%, seek heal orb or flee safely
    fleeHp: 30,                                 // v2.7.6: low-HP threshold % (automatically raised to 45 during boss fights)
    autoReroll: true,                           // v2.7.6: auto-reroll when all 3 level-up cards are junk and rerolls > keepReroll
    keepReroll: 0,                              // v2.7.6: number of rerolls to keep in reserve
    autoBanish: true,                           // v2.7.6: auto-banish the same junk card after appearing >= 3 times
    keepBanish: 1,                              // v2.7.6: number of banishes to keep in reserve
    hunt: true,                                 // v2.7.6: active hunt — chase shiny/elite/treasure Pokémon from save snapshot
    bossAt3: true,                              // v2.7.6: prioritize Guardian/summon point when remaining time reaches bossAtMin
    bossAtMin: '4',                             // Minutes remaining when boss summon/rush starts ('10'=Immediately, '5','4','3','2','1')
    bossSeals: '3',                             // Number of Challenge Seals to awaken boss with ('0' | '1' | '2' | '3')
    autoAdjustStreak: 3,                        // v2.9.0: Auto-adjust difficulty / boss seals after N consecutive same results (0 = off, default 3)
    maxRuns: 0,                                 // v2.7.6: stop automatically after N runs (0 = unlimited)
    autoDifficulty: true,                       // v2.7.9: legacy toggle synced with runDifficulty
    runDifficulty: 'highest',                   // v2.9.0: highest | normal | hard | nightmare | current
    bossRush: true,                             // v2.8.0: rush boss coordinates from save to summon/fight boss
    edgeEscape: true,                           // v2.8.1: detect stuck/edge-trapped via save pos and break out toward map center
    smartPick: true,                            // v2.7.7: Smart Pickup — prioritize pickups.kind from save by value (works off-screen)
    smartCatch: true,                           // v2.7.7: Smart Catch — chase active capture target from save
    catchCapMin: 25,                            // v2.7.7: minimum catch rate % (legacy parameter)
    goldGate: 1000,                             // v2.7.7: prioritize coins / skip paid spots below this gold amount (0 = unlimited)
    autoPick: true,                             // Auto-pick level-up cards
    keepAlive: true,                            // Near-silent keep-alive audio to prevent background throttling
    panelVisible: !(typeof window !== 'undefined' && ((window.matchMedia && window.matchMedia('(pointer: coarse)').matches) || window.innerWidth <= 900)),
    moveHudOpen: true,
    collapsed: false,
    panelX: null, panelY: null, fabX: null, fabY: null
  };
  var settings = Object.assign({}, DEFAULTS);
  try { Object.assign(settings, JSON.parse(localStorage.getItem(LS_KEY) || '{}')); } catch (e) {}
  // v1.7.0->v1.8.1 one-time migration: enable newly added interactables (Ditto/Magnet/Snorlax/Berry/Hypno) for older saved configs
  if (settings.navItems && !settings.navMigrated && settings.navItems.snorlax === false) {
    ['ditto', 'magnet', 'snorlax', 'berry', 'hypno'].forEach(function (k) { settings.navItems[k] = true; });
  }
  settings.navMigrated = true;
  // v1.8.2 migration: Hypno is a "forget move for gold" shop (risk of stuck modal or deleting moves); disable by default
  if (!settings.navHypnoFixed) {
    if (settings.navItems) settings.navItems.hypno = false;
    settings.navHypnoFixed = true;
  }
  // v2.2.0 migration: enable Pokémon Egg tracking for older configs
  if (settings.navItems && settings.navItems.egg === undefined) settings.navItems.egg = true;
  // enabled is persisted: auto-resumes after reload/reconnect if it was active (see end of file)
  function save() { try { localStorage.setItem(LS_KEY, JSON.stringify(settings)); } catch (e) {} }

  var STAT_DEFS = [
    { key: 'luck', label: 'Luck', re: /\bluck\b|suerte|幸运|幸運/i },
    { key: 'xpGain', label: 'XP Gain', re: /\bxp\b|\bexp\b|experiencia|经验|經驗/i },
    { key: 'gold', label: 'Gold', re: /\bgold\b|\boro\b|金币|金幣|金钱/i },
    { key: 'damage', label: 'Damage', re: /\bdamage\b|daño|伤害|傷害|攻击/i },
    { key: 'attackSpeed', label: 'Atk Spd', re: /attack\s*speed|cooldown|velocidad de ataque|攻速|冷却/i },
    { key: 'crit', label: 'Crit', re: /\bcrit|crít|暴击|暴擊/i },
    { key: 'area', label: 'Area', re: /\barea\b|área|范围|範圍/i },
    { key: 'projectiles', label: 'Proj', re: /projectile|proyectil|弹道|投射/i },
    { key: 'moveSpeed', label: 'Speed', re: /move\s*speed|\bspeed\b|velocidad|移速|速度/i },
    { key: 'pickupRange', label: 'Magnet', re: /pickup|magnet|alcance|拾取|磁/i },
    { key: 'survival', label: 'HP/Armor', re: /max\s*hp|armor|regen|shield|lifesteal|vida|armadura|血量|护甲/i },
    { key: 'curse', label: 'Curse/Diff', re: /difficulty|curse|elite\s*spawn|enemy\s*amount|dificultad|maldición|难度|诅咒/i }
  ];
  var CURSE_TEXT_RE = /difficulty|curse|elite\s*spawn|enemy\s*amount|dificultad|maldición|难度|诅咒/i;
  function prioList() { return Array.isArray(settings.prioStats) ? settings.prioStats : []; }
  function planRarityBonus(rarStep, alwaysVal) {
    if (!settings.usePlan) return 0;
    var pw = String(settings.planWeight != null ? settings.planWeight : '1');
    if (pw === 'always') return alwaysVal != null ? alwaysVal : 20000;
    var gap = Math.max(0, Math.min(3, parseInt(pw, 10) || 0));
    return (gap + 0.35) * rarStep;
  }
  function overtimeTierHardness(c, idx) {
    var txt = ((c && c.textContent) || '').toLowerCase();
    var cls = (((c && c.className) || '') + ' ' + ((c && c.style && c.style.getPropertyValue) ? (c.style.getPropertyValue('--rc') || '') : '')).toLowerCase();
    var h = 0;
    var tierM = /\b(?:tier|level|lvl|lv|rank|grado|nivel|层|阶)\s*[:#]?\s*(\d+)\b/i.exec(txt);
    if (tierM) h += (+tierM[1]) * 1000;
    var symM = txt.match(/[★⭐💀🔥]/g);
    if (symM && symM.length) h += symM.length * 600;
    if (/\b(?:soft|mild|calm|gentle|easy|light|safe|low|chill|steady|suave|fácil|facil|leve|轻|柔和|简单)\b/i.test(txt)) h -= 1200;
    else if (/\b(?:hard|harsh|tough|fierce|heavy|high|intense|difícil|dificil|duro|困难|强|高)\b/i.test(txt)) h += 1200;
    if (/\b(?:brutal|extreme|nightmare|savage|hell|insane|chaos|cataclysm|deadly|extremo|brutal|pesadilla|噩梦|地狱|极限|狂暴)\b/i.test(txt)) h += 2400;
    var pctSum = 0;
    var rePct = /\+\s*(\d{1,4})\s*%/g, mp;
    while ((mp = rePct.exec(txt))) pctSum += Math.min(2000, +mp[1]);
    var reMul = /(?:[x×]\s*(\d+(?:\.\d+)?)|(\d+(?:\.\d+)?)\s*[x×])\b/gi, mx;
    while ((mx = reMul.exec(txt))) {
      var mv = parseFloat(mx[1] || mx[2]);
      if (isFinite(mv) && mv > 1 && mv <= 50) pctSum += Math.round((mv - 1) * 100);
    }
    h += Math.min(3000, pctSum * 3);
    var mR = /\b(?:--)?r([0-5])\b/.exec(cls);
    if (mR) h += (+mR[1]) * 250;
    return h + (idx || 0) * 10;
  }
  function pickOvertimeTierIndex(cards, mode) {
    if (!cards || !cards.length) return 0;
    var hardFirst = (mode || settings.overtimeTierMode || 'soft') === 'hard';
    var bestIdx = 0, bestH = overtimeTierHardness(cards[0], 0);
    for (var i = 1; i < cards.length; i++) {
      var h = overtimeTierHardness(cards[i], i);
      if (hardFirst ? (h > bestH) : (h < bestH)) { bestH = h; bestIdx = i; }
    }
    return bestIdx;
  }
  function curseAllowed() { return !!settings.allowCurse || prioList().indexOf('curse') !== -1; }
  function prioTextMatch(text) {
    var active = prioList();
    if (!active.length || !text) return false;
    for (var i = 0; i < active.length; i++) {
      for (var j = 0; j < STAT_DEFS.length; j++) {
        if (STAT_DEFS[j].key === active[i] && STAT_DEFS[j].re.test(text)) return true;
      }
    }
    return false;
  }
  function goalBonusText(text) {
    var gm = settings.goalMode || 'auto';
    if (!text || gm === 'off' || gm === 'auto') return 0;
    if (gm === 'heal' && /heal|regen|lifesteal|overheal|max\s*hp|curar|vida|恢复|生命/i.test(text)) return 3200;
    if (gm === 'gold' && /\bgold\b|coin|luck|oro|suerte|金币|幸运/i.test(text)) return 3200;
    if (gm === 'catch' && /\bluck\b|catch|capture|shiny|suerte|幸运|捕获/i.test(text)) return 3200;
    if (gm === 'fusion' && /\bxp\b|\bexp\b|fusion|经验|融合/i.test(text)) return 2400;
    if (gm === 'clear' && /damage|attack\s*speed|crit|area|projectile|max\s*hp|armor|daño|伤害|护甲/i.test(text)) return 1600;
    if (gm === 'speedrun') {
      if (/damage|attack\s*speed|move\s*speed|speed|crit|cooldown|area|projectile|daño|velocidad|伤害|移速/i.test(text)) return 2600;
      if (/\bgold\b|coin|luck|oro|suerte|金币/i.test(text)) return -800;
    }
    return 0;
  }

  /* ---------------- 1. Background rAF Relay (Web Worker Driven) ----------------
   * When a tab is backgrounded or fully occluded, browsers stop firing requestAnimationFrame,
   * freezing the game loop. Replace rAF so foreground uses native rAF while background
   * callbacks are driven by a Web Worker's 16ms timer. */
  var nativeRAF = window.requestAnimationFrame.bind(window);
  var nativeCAF = window.cancelAnimationFrame.bind(window); // v2.6.1: bind native cAF (missing previously, caused Proxy crash)

  // v2.8.3: Master audio mute — mute game while AFK is active, restore music when paused via F8
  var audioSilenced = false;
  var mediaOrigVol = new WeakMap();
  var audioZeroGains = [];
  function silenceAllMedia() {
    try { document.querySelectorAll('audio,video').forEach(function (el) {
      try { if (!mediaOrigVol.has(el)) mediaOrigVol.set(el, el.volume); } catch (e) {}
    }); } catch (e) {}
    audioSilenced = true;
    try { document.querySelectorAll('audio,video').forEach(function (el) {
      try { el.muted = true; el.volume = 0; } catch (e) {}
    }); } catch (e) {}
  }
  function restoreAllMedia() {
    audioSilenced = false;
    try { document.querySelectorAll('audio,video').forEach(function (el) {
      try { el.muted = false; el.volume = mediaOrigVol.has(el) ? mediaOrigVol.get(el) : 1; } catch (e) {}
    }); } catch (e) {}
  }
  function setAudioSilenced(v) {
    audioSilenced = v;
    try { audioZeroGains.forEach(function (z) { try { z.gain.value = v ? 0 : 1; } catch (e) {} }); } catch (e) {}
  }

  // ---- v2.5.7: Fallback mute for HTMLMediaElement ----
  // Dynamic <audio>/<video> elements (e.g. Pokémon cries) bypass WebAudio hooks.
  // Force muted + volume=0 on all non-keepalive media elements (existing and future).
  (function () {
    var quietPrefix = "data:audio/wav";
    var keepUris = new WeakSet();
    var origSetSrc = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, "src");
    var origPlay = HTMLMediaElement.prototype.play;
    function isQuiet(el) {
      try {
        var s = el.currentSrc || el.src || "";
        return s.slice(0, quietPrefix.length) === quietPrefix && s.length < 40000;
      } catch (e) { return false; }
    }
    function silence(el) {
      if (!audioSilenced) return;
      try { el.muted = true; el.volume = 0; } catch (e) {}
    }
    // Existing and future media elements: property hooks + MutationObserver
    var mo = new MutationObserver(function (muts) {
      for (var m of muts) for (var n of m.addedNodes) {
        if (n.nodeType === 1) {
          if (n instanceof HTMLMediaElement && !isQuiet(n)) silence(n);
          if (n.querySelectorAll) n.querySelectorAll("audio,video").forEach(function (x) { if (!isQuiet(x)) silence(x); });
        }
      }
    });
    try { mo.observe(document.documentElement, { childList: true, subtree: true }); } catch (e) {}
    var origVolume = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, "volume");
    if (origVolume && origVolume.set) {
      Object.defineProperty(HTMLMediaElement.prototype, "volume", {
        get: function () { try { return (!audioSilenced || isQuiet(this)) ? (origVolume.get.call(this)) : 0; } catch (e) { return 0; } },
        set: function (v) { try { if (audioSilenced && !isQuiet(this)) v = 0; } catch (e) {} origVolume.set.call(this, v); },
        configurable: true,
      });
      var origMuted = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, "muted");
      Object.defineProperty(HTMLMediaElement.prototype, "muted", {
        get: function () { try { return (!audioSilenced || isQuiet(this)) ? origMuted.get.call(this) : true; } catch (e) { return true; } },
        set: function (v) { try { if (audioSilenced && !isQuiet(this)) v = true; } catch (e) {} origMuted.set.call(this, v); },
        configurable: true,
      });
    }
    HTMLMediaElement.prototype.play = function () {
      try { if (audioSilenced && !isQuiet(this)) silence(this); } catch (e) {}
      return origPlay.apply(this, arguments);
    };
  })();

  // ---- v2.5.6: Game Audio Mute v2 (full graph rerouting) ----
  // Reroute any non-keepalive node connecting to ctx.destination through a zero-gain node
  // so no audio escapes, while allowing keep-alive audio (gain <= 0.05) through.
  (function () {
    var nativeConnect = AudioNode.prototype.connect;
    var muteNodes = new WeakMap(); // ctx -> zeroGain node
    function zeroFor(ctx) {
      var z = muteNodes.get(ctx);
      if (!z || z.context !== ctx) {
        z = ctx.createGain();
        z.gain.value = 0;
        AudioNode.prototype.connect.call(z, ctx.destination);
        muteNodes.set(ctx, z);
        audioZeroGains.push(z);
      }
      return z;
    }
    AudioNode.prototype.connect = function (target) {
      try {
        if (audioSilenced && target && typeof target.maxChannelCount === "number" && !(this instanceof MediaStreamAudioSourceNode)) {
          var keepAlive = this instanceof GainNode && this.gain && this.gain.value <= 0.05;
          if (!keepAlive) {
            return nativeConnect.call(this, zeroFor(this.context));
          }
        }
      } catch (e) {}
      return nativeConnect.apply(this, arguments);
    };
  })();

  var controllerTick = null;  // Automation tick hook driven by Worker messages (setInterval is throttled in background)
  var controllerTimer = null; // Foreground setInterval fallback if Worker is unavailable

  function ensureWorker() {
    if (worker) return worker;
    var src = 'let on=false,t=null;onmessage=function(e){var d=e.data;' +
      'if(d&&d.on===true&&!on){on=true;t=setInterval(function(){postMessage(0)},16)}' +
      'else if(d&&d.on===false&&on){on=false;clearInterval(t)}}';
    try {
      worker = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
    } catch (e) { worker = null; return null; } // Fall back to setInterval if Worker creation is blocked
    worker.onmessage = function () {
      var now = performance.now();
      var jobs = [];
      byWorker.forEach(function (cb, id) { jobs.push([id, cb]); });
      byWorker.clear();
      for (var i = 0; i < jobs.length; i++) {
        try { jobs[i][1](now); } catch (e) {}
      }
      if (controllerTick) { try { controllerTick(now); } catch (e) {} }
      syncWorker();
    };
    return worker;
  }
  function syncWorker() {
    var need = !!controllerTick || byWorker.size > 0;
    if (need) {
      try { ensureWorker(); } catch (e) {}
      if (worker && !workerOn) { workerOn = true; worker.postMessage({ on: true }); }
    } else if (worker && workerOn) {
      workerOn = false; worker.postMessage({ on: false });
    }
  }

  // v2.5.9: Explicitly declare worker/workerOn/byWorker/byNative/rafSeq to avoid early ReferenceError crashes during page load
  var worker = null, workerOn = false, byWorker = new Map(), byNative = new Map(), rafSeq = 1;
  var lastRafCb = null; // v2.5.8: explicitly declared to avoid ReferenceError on early background switch
  // v2.6.0: Wrap native rAF/cAF in Proxy so Function.prototype.toString preserves [native code]
  window.requestAnimationFrame = new Proxy(nativeRAF, {
    apply: function (_t, _th, args) {
      var cb = args[0];
      var myId = rafSeq++;
      lastRafCb = cb;
      if (realHidden) {
        byWorker.set(myId, cb);
        syncWorker();
        return myId;
      }
      var nid = nativeRAF(function (t) { byNative.delete(myId); if (typeof cb === 'function') cb(t); });
      byNative.set(myId, nid);
      return myId;
    },
  });
  window.cancelAnimationFrame = new Proxy(nativeCAF, {
    apply: function (_t, _th, args) {
      var id = args[0];
      if (byWorker.delete(id)) { syncWorker(); return; }
      var nid = byNative.get(id);
      if (nid != null) { byNative.delete(id); nativeCAF(nid); }
    },
  });

  /* ---------------- 2. Real Visibility/Focus Tracking + Anti Auto-Pause ----------------
   * v2.4.0: The game pauses when the window loses focus via pointerlockchange -> onUserUnlock -> run.pause().
   * Spoofing document.hidden / hasFocus alone doesn't block this.
   * Solution: while actually unfocused/hidden, intercept pointerlockchange unlock events so the game thinks
   * pointer lock is still active; manual Esc in the foreground still pauses normally.
   * Ordering: real state trackers (window capture) -> spoofed getters -> event interceptors. */
  var nativeHiddenGet = (function () {
    try {
      var d = Object.getOwnPropertyDescriptor(Document.prototype, 'hidden');
      return d && d.get ? d.get : null;
    } catch (e) { return null; }
  })();
  function realHiddenNow() {
    if (nativeHiddenGet) { try { return !!nativeHiddenGet.call(document); } catch (e) {} }
    return false;
  }
  var realHidden = realHiddenNow();
  var realFocused = true;
  // Real state trackers (registered first so they see genuine browser events)
  window.addEventListener('visibilitychange', function () {
    var was = realHidden;
    realHidden = realHiddenNow();
    if (realHidden && !was) {
      // Just moved to background: kick the stalled game loop so it continues via the Worker
      var cb = lastRafCb; lastRafCb = null;
      if (cb) { try { cb(performance.now()); } catch (e) {} }
      syncWorker();
    } else if (!realHidden && was) {
      // Returned to foreground: migrate queued Worker callbacks back to native rAF
      var jobs = [];
      byWorker.forEach(function (cb2, id) { jobs.push([id, cb2]); });
      byWorker.clear();
      for (var i = 0; i < jobs.length; i++) {
        var nid = nativeRAF((function (id2, cb2) {
          return function (t) { byNative.delete(id2); cb2(t); };
        })(jobs[i][0], jobs[i][1]));
        byNative.set(jobs[i][0], nid);
      }
      syncWorker();
    }
  }, true);
  window.addEventListener('focus', function () { realFocused = true; }, true);
  window.addEventListener('blur', function () { realFocused = false; }, true);

  // Make the game think the page is always visible and focused
  // v2.6.0: Wrap native getters in Proxy so Function.prototype.toString returns [native code]
  var _nHiddenGet = null, _nVisGet = null;
  try { var _dh = Object.getOwnPropertyDescriptor(Document.prototype, 'hidden'); if (_dh && _dh.get) _nHiddenGet = _dh.get; } catch (e) {}
  try { var _dv = Object.getOwnPropertyDescriptor(Document.prototype, 'visibilityState'); if (_dv && _dv.get) _nVisGet = _dv.get; } catch (e) {}
  try {
    if (_nHiddenGet) {
      Object.defineProperty(Document.prototype, 'hidden', {
        configurable: true, enumerable: true,
        get: new Proxy(_nHiddenGet, { apply: function () { return false; } }),
      });
    }
  } catch (e) {}
  try {
    if (_nVisGet) {
      Object.defineProperty(Document.prototype, 'visibilityState', {
        configurable: true, enumerable: true,
        get: new Proxy(_nVisGet, { apply: function () { return 'visible'; } }),
      });
    }
  } catch (e) {}
  // Same for hasFocus: Proxy around native function
  try {
    var _nHasFocus = document.hasFocus;
    document.hasFocus = new Proxy(_nHasFocus, { apply: function () { return true; } });
  } catch (e) {}

  // Block events that trigger pause / clear held keys (registered before game listeners)
  // Also block 'freeze' (Page Lifecycle event that suspends saves)
  ['visibilitychange', 'blur', 'pagehide', 'freeze'].forEach(function (type) {
    window.addEventListener(type, function (e) { e.stopImmediatePropagation(); }, true);
    document.addEventListener(type, function (e) { e.stopImmediatePropagation(); }, true);
  });

  // Intercept pointerlockchange unlocks (v2.4.0 core anti-blur-pause):
  // Only block unlock events when AFK is enabled and the tab is genuinely hidden/unfocused.
  function blockUnlock(e) {
    if (!settings.enabled) return;
    if (realHidden || !realFocused) {
      try { if (!document.pointerLockElement) e.stopImmediatePropagation(); } catch (e2) {}
    }
  }
  window.addEventListener('pointerlockchange', blockUnlock, true);
  document.addEventListener('pointerlockchange', blockUnlock, true);

  /* ---------------- 3. Near-Silent Keep-Alive Audio ----------------
   * Tabs actively playing audio are exempt from Chrome background timer throttling.
   * Play a very low-amplitude tone (~-42 dB, virtually inaudible) to satisfy audibility checks. */
  var ka = { on: false, ctx: null, aud: null, uri: null };
  function quietWavURI() {
    if (ka.uri) return ka.uri;
    var sr = 8000, n = 12000, amp = 2; // 8 kHz mono 1.5s, amplitude 2/128 ~= -42 dB
    var buf = new ArrayBuffer(44 + n);
    var dv = new DataView(buf);
    function w(o, s) { for (var i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); }
    w(0, 'RIFF'); dv.setUint32(4, 36 + n, true); w(8, 'WAVE'); w(12, 'fmt ');
    dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true);
    dv.setUint32(24, sr, true); dv.setUint32(28, sr, true); dv.setUint16(32, 1, true); dv.setUint16(34, 8, true);
    w(36, 'data'); dv.setUint32(40, n, true);
    for (var i = 0; i < n; i++) dv.setUint8(44 + i, 128 + Math.round(amp * Math.sin(2 * Math.PI * 90 * i / sr)));
    var bin = '';
    var CHUNK = 0x8000;
    for (var j = 0; j < buf.byteLength; j += CHUNK) {
      bin += String.fromCharCode.apply(null, new Uint8Array(buf.slice(j, j + CHUNK)));
    }
    ka.uri = 'data:audio/wav;base64,' + btoa(bin);
    return ka.uri;
  }
  function startKeepAlive() {
    if (!settings.keepAlive || ka.on) return;
    ka.on = true;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        var ctx = new AC();
        var osc = ctx.createOscillator(); osc.type = 'sine'; osc.frequency.value = 90;
        var g = ctx.createGain(); g.gain.value = 0.003;
        osc.connect(g); g.connect(ctx.destination); osc.start(0);
        if (ctx.state === 'suspended' && ctx.resume) ctx.resume()['catch'](function () {});
        ka.ctx = ctx;
      }
    } catch (e) {}
    try {
      if (!ka.aud) {
        var a = new Audio(quietWavURI());
        a.loop = true; a.volume = 1;
        var p = a.play(); if (p && p['catch']) p['catch'](function () {});
        ka.aud = a;
      }
    } catch (e) {}
  }
  function stopKeepAlive(pipelineOnly) {
    // v2.6.4: When stopping in background, keep the Chromium audio pipeline alive so game music resumes properly.
    if (pipelineOnly && (realHidden || !realFocused)) {
      try { if (ka.ctx && ka.ctx.state === 'suspended' && ka.ctx.resume) ka.ctx.resume()['catch'](function () {}); } catch (e) {}
      try { if (ka.aud && ka.aud.paused) { var pr = ka.aud.play(); if (pr && pr['catch']) pr['catch'](function () {}); } } catch (e) {}
      return;
    }
    try { if (ka.ctx) ka.ctx.close()['catch'](function () {}); } catch (e) {}
    try { if (ka.aud) { ka.aud.pause(); ka.aud.src = ''; } } catch (e) {}
    ka.ctx = null; ka.aud = null; ka.on = false;
  }
  // Audio playback requires a real user gesture; retry on the next pointerdown/keydown if autoplay was blocked
  function armKeepAlive() {
    if (settings.enabled && settings.keepAlive) startKeepAlive();
  }
  window.addEventListener('pointerdown', armKeepAlive, true);
  window.addEventListener('keydown', armKeepAlive, true);

  /* ---------------- 4. Synthetic Key Events ----------------
   * The game stores e.code in a Set via a capture-phase listener on window (without checking isTrusted).
   * Dispatch synthetic events to #game canvas so they bubble through window/document/body listeners. */
  var KEY = {
    w: { key: 'w', code: 'KeyW', keyCode: 87 },
    a: { key: 'a', code: 'KeyA', keyCode: 65 },
    s: { key: 's', code: 'KeyS', keyCode: 83 },
    d: { key: 'd', code: 'KeyD', keyCode: 68 },
    space: { key: ' ', code: 'Space', keyCode: 32 },
    shift: { key: 'Shift', code: 'ShiftLeft', keyCode: 16, location: 1 },
    r: { key: 'r', code: 'KeyR', keyCode: 82 },
    e: { key: 'e', code: 'KeyE', keyCode: 69 },
    c: { key: 'c', code: 'KeyC', keyCode: 67 },
    x: { key: 'x', code: 'KeyX', keyCode: 88 },
    f: { key: 'f', code: 'KeyF', keyCode: 70 },
    b: { key: 'b', code: 'KeyB', keyCode: 66 },
    l: { key: 'l', code: 'KeyL', keyCode: 76 },
    esc: { key: 'Escape', code: 'Escape', keyCode: 27 },
    one: { key: '1', code: 'Digit1', keyCode: 49 }
  };
  var DEF_BY_CODE = {};
  Object.keys(KEY).forEach(function (k) { DEF_BY_CODE[KEY[k].code] = KEY[k]; });
  // v2.7.2: Parse key definition from HUD <kbd> text (rift key varies by settings/version; default X)
  function defFromLabel(label) {
    var m = /([A-Za-z0-9])/.exec(String(label || ''));
    if (!m) return null;
    var ch = m[1].toUpperCase();
    return /^[A-Z]$/.test(ch)
      ? { key: ch.toLowerCase(), code: 'Key' + ch, keyCode: ch.charCodeAt(0) }
      : { key: ch, code: 'Digit' + ch, keyCode: 48 + (+ch) };
  }

  var held = new Set();          // Currently held key codes
  var pendingRelease = [];       // Scheduled key releases for tap mode: {def, at}

  function fireTarget() {
    return document.getElementById('game') || document.querySelector('canvas') || document;
  }
  function makeKey(type, def, repeat) {
    var ev = new KeyboardEvent(type, {
      key: def.key, code: def.code,
      bubbles: true, cancelable: true, composed: true,
      repeat: !!repeat, location: def.location || 0
    });
    try {
      Object.defineProperty(ev, 'keyCode', { get: function () { return def.keyCode; } });
      Object.defineProperty(ev, 'which', { get: function () { return def.keyCode; } });
      Object.defineProperty(ev, 'charCode', { get: function () { return 0; } });
    } catch (e) {}
    return ev;
  }
  function fire(def, type, repeat) {
    try { fireTarget().dispatchEvent(makeKey(type, def, repeat)); } catch (e) {}
  }
  function press(def) { if (!held.has(def.code)) { held.add(def.code); fire(def, 'keydown'); } }
  function release(def) { if (held.has(def.code)) { held.delete(def.code); fire(def, 'keyup'); } }
  function tap(def, ms, now) { press(def); pendingRelease.push({ def: def, at: now + ms }); }
  function releaseAll() {
    Array.from(held).forEach(function (code) { var d = DEF_BY_CODE[code]; if (d) release(d); });
    pendingRelease.length = 0;
  }


  /* ---------------- 5b. v2.7.6 Save Snapshot Backdoor: Deep Decision Engine ----------------
   * The game writes full run state to localStorage['pb.runauto.<account>.save'] every ~15s
   * (double-encoded JSON string). Decode enemies, pickups, charges, rerolls, etc. to support
   * tactical decisions not visible from pure DOM.
   * Save snapshots have ~15s latency, so use them for slow decisions (targeting/fleeing),
   * while fast decisions (skill timing) still read live HUD DOM. */
  var _saveCache = { at: 0, data: null, key: null };
  function decodeTA(o) {
    if (!o || !o.b) return null;
    try {
      var bin = atob(o.b), u = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      if (o.$ta === 'Int32Array') return new Int32Array(u.buffer);
      if (o.$ta === 'Float32Array') return new Float32Array(u.buffer);
      if (o.$ta === 'Uint8Array') return u;
      return u;
    } catch (e) { return null; }
  }
  function readGameSave(now) {
    // Cache for 3s to avoid decoding ~185KB on every tick
    if (_saveCache.data && now - _saveCache.at < 3000) return _saveCache.data;
    try {
      var key = null;
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (k.indexOf('pb.runauto.') === 0 && k.indexOf('.prev') < 0 && k.indexOf('.ack') < 0) { key = k; break; }
      }
      if (!key) return null;
      var raw = localStorage.getItem(key);
      var outer = JSON.parse(raw);
      var g = JSON.parse(outer.save);
      if (!g || !g.enemies || !g.pos) return null;
      // v2.7.6 maxRuns: ticket.seed change indicates a new run; stop automatically once limit is reached
      var seed = outer.ticket && outer.ticket.seed;
      if (seed != null && seed !== _saveCache.key) {
        _saveCache.key = seed;
        try {
          var rc = +(localStorage.getItem('pbg.runCount') || '0') + 1;
          localStorage.setItem('pbg.runCount', String(rc));
          if (settings.maxRuns > 0 && rc >= settings.maxRuns) {
            settings.enabled = false; save();
            pbToastOnce('maxRuns', 15000, '🛑 Reached ' + rc + ' runs (limit ' + settings.maxRuns + '), auto-stopping', '#ff6b6b');
          }
        } catch (e) {}
      }
      var en = g.enemies;
      var alive = decodeTA(en.alive), sp = decodeTA(en.species), ex = decodeTA(en.x), ez = decodeTA(en.z);
      var hp = decodeTA(en.hp), mhp = decodeTA(en.maxHp), fl = decodeTA(en.flags), cap = decodeTA(en.capRate);
      var pk = g.pickups || {};
      var out = {
        at: now,
        pos: g.pos && g.pos.length >= 3 ? [+g.pos[0], +g.pos[2]] : null,
        hp: g.result && g.result.end ? +g.result.end.hp : null,
        maxHp: g.result && g.result.build && g.result.build.stats ? +g.result.build.stats.maxHp : null,
        rerolls: g.run ? +g.run.rerolls : 0,
        banishes: g.run ? +g.run.banishes : 0,
        ultCharge: g.ult ? +g.ult.charge : 0,
        formsCharges: g.forms ? +g.forms.charges : 0,
        gold: g.run && g.run.gold != null ? +g.run.gold : 0,
stageTime: g.run && g.run.stageTime != null ? +g.run.stageTime : null,
bossSpawned: !!(g.run && g.run.bossSpawned),
bossItem: (function(){ var it=g.items||[]; for(var q=0;q<it.length;q++){if(it[q].kind==='boss')return {x:+it[q].x,z:+it[q].z,r:+it[q].r||4,used:!!it[q].used};} return null; })(),
        keys: g.run && g.run.keys != null ? +g.run.keys : 0,
        saveAt: +outer.at || 0,
        capture: g.capture ? { state: g.capture.state, index: +g.capture.index, shiny: !!g.capture.shiny } : null,
        n: +en.n || 0,
        alive, sp, ex, ez, hp, mhp, fl, cap,
        pkAlive: decodeTA(pk.alive), pkKind: decodeTA(pk.kind), pkX: decodeTA(pk.x), pkZ: decodeTA(pk.z), pkN: +pk.n || 0,
        raw: g
      };
      _saveCache = { at: now, data: out, key: key };
      return out;
    } catch (e) { return null; }
  }
  // Count alive enemies within 10m; locate shiny/elite/treasure hunts, heal orbs, and best pickups
  function analyzeSave(g, now) {
    var r = { near10: 0, bossNear: false, hunt: null, heal: null, danger: 0, pick: null, catchWorthy: null, lowGold: false };
    if (!g || !g.pos) return r;
    r.lowGold = settings.goldGate > 0 && g.gold != null && g.gold < settings.goldGate;
    var px = g.pos[0], pz = g.pos[1];
    var a = g.alive, ex = g.ex, ez = g.ez, fl = g.fl, sp = g.sp;
    if (a && ex && ez) {
      var lim = Math.min(a.length, ex.length, ez.length, g.n);
      for (var i = 0; i < lim; i++) {
        if (!a[i]) continue;
        var dx = ex[i] - px, dz = ez[i] - pz, d2 = dx * dx + dz * dz;
        if (d2 < 100) r.near10++;
        var flags = fl ? fl[i] : 0;
        // v2.7.8 Smart Catch fix: capRate is always 0 until a ball is thrown.
        //   Use capture.state/index (same as bot.js): fight/roaming = weaken first, weakened = ready to throw.
        if (g.capture && g.capture.index === i &&
            (g.capture.state === 'fight' || g.capture.state === 'roaming' || g.capture.state === 'weakened')) {
          r.catchWorthy = { x: ex[i], z: ez[i], d2: d2, rate: g.capture.state, shiny: !!g.capture.shiny };
        }
        var isSpecial = (flags & 1) !== 0 || (flags & 2) !== 0 || (flags & 64) !== 0; // Boss / Treasure / Elite bits
        if (isSpecial && d2 < 400) {
          if (!r.hunt || d2 < r.hunt.d2) r.hunt = { x: ex[i], z: ez[i], d2: d2, flags: flags };
          if ((flags & 1) && d2 < 225) r.bossNear = true; // Boss bit, within 15m
        }
      }
    }
    // v2.7.7 Smart Pickup: pickups.kind enum (verified from bot.js):
    //   0=xp 1=coin 2=heal 3=magnet 4=bomb 5=repel 6=candy 7=chestkey 8-12=TM
    //   Score by weight / (distance + 3), works even off-screen.
    var PK_W = [10, r.lowGold ? 20 : 6, 12, 5, 1, 1, 9, 9, 8, 8, 8, 8, 8]; // Max coin weight when low on gold
    if (g.pkAlive && g.pkX && g.pkZ) {
      var plim = Math.min(g.pkAlive.length, g.pkX.length, g.pkZ.length, g.pkN);
      for (var j = 0; j < plim; j++) {
        if (!g.pkAlive[j]) continue;
        var hx = g.pkX[j] - px, hz = g.pkZ[j] - pz, hd2 = hx * hx + hz * hz;
        if (hd2 > 1600) continue; // Ignore pickups > 40m away
        var k = g.pkKind ? (+g.pkKind[j] || 0) : 1;
        var w = PK_W[k] != null ? PK_W[k] : 5;
        if (k === 2 && (!r.heal || hd2 < r.heal.d2)) r.heal = { x: g.pkX[j], z: g.pkZ[j], d2: hd2 };
        var score = w / (Math.sqrt(hd2) + 3);
        if (!r.pick || score > r.pick.score) r.pick = { x: g.pkX[j], z: g.pkZ[j], d2: hd2, kind: k, score: score };
      }
    }
    r.danger = r.near10;
    return r;
  }
  // Live HUD values (no save-snapshot delay)
  function hudNum(sel, prop, def) {
    try { var el = document.querySelector(sel); if (!el) return def;
      var st = el.style.getPropertyValue(prop); var v = parseFloat(st); return isFinite(v) ? v : def;
    } catch (e) { return def; }
  }
  function hudVisible(sel) { try { var el = document.querySelector(sel); return !!el && el.style.display !== 'none' && el.offsetParent !== null; } catch (e) { return false; } }
  function hudText(sel) { try { var el = document.querySelector(sel); return el ? (el.textContent || '').trim() : ''; } catch (e) { return ''; } }
  // World coordinates -> directional WASD keys
  function worldToKeys(save, targetX, targetZ, now) {
    var pt = hudNum('.compass, .minimap, [class*=compass]', '--rot', NaN);
    var dx = targetX - save.pos[0], dz = targetZ - save.pos[1];
    // Fixed axis mapping when camera rotation isn't available
    var m = Math.abs(dx) > Math.abs(dz);
    if (m) return dx > 0 ? { d: 1 } : { a: 1 };
    return dz > 0 ? { s: 1 } : { w: 1 };
  }

  /* ---------------- 5. Automation Strategy Engine ----------------
   * Circling = 8-direction sequence (W->WD->D->DS->...), phaseMs per step;
   * Space/Shift support tap (interval + hold), hold, or off independently.
   * Each tick computes desired held keys and diffs against currently held keys. */
  var SEQ_CW  = ['w', 'wd', 'd', 'ds', 's', 'sa', 'a', 'aw'].map(function (g) {
    return g.split('').map(function (c) { return KEY[c]; });
  });
  var SEQ_CCW = ['w', 'wa', 'a', 'as', 's', 'sd', 'd', 'dw'].map(function (g) {
    return g.split('').map(function (c) { return KEY[c]; });
  });
  var startedAt = 0, lastTick = 0, lastAssert = 0;
  var lastSpace = 0, lastShift = 0, lastUlt = 0, lastInteract = 0, pickRetry = 0, lastForm = 0, lastReroll = 0, lastBanish = 0;
  var rerollModalRef = null, rerollModalCnt = 0;
  var actualRunDiff = '';
  var diagnosedModalRef = null;
  var outcomeDiag = { streakKind: null, count: 0, causes: [], lastOutcome: '', lastCause: '', lastAction: '' };
  var uiCtrlMap = {};

  function syncUiControls() {
    try {
      Object.keys(uiCtrlMap).forEach(function (k) {
        var el = uiCtrlMap[k];
        if (!el) return;
        if (el.type === 'checkbox') el.checked = !!settings[k];
        else el.value = String(settings[k]);
      });
    } catch (e) {}
  }

  function diagnoseSummaryOutcome(smEl) {
    if (!smEl || smEl === diagnosedModalRef) return;
    diagnosedModalRef = smEl;
    var txt = String(smEl.innerText || smEl.textContent || '').replace(/\s+/g, ' ').trim();
    var isWin = /\b(victory|win|won|cleared|completed|champion|congrats?|triumph)\b|victoria|胜利|通关/i.test(txt);
    var isLoss = /\b(defeat|game\s*over|lost|died|fainted|failed)\b|derrota|失败|阵亡/i.test(txt);
    var outcome = (isWin && !isLoss) ? 'win' : 'loss';
    var cause = outcome === 'win' ? 'victory' : (/\bboss\b/i.test(txt) ? 'boss_death' : 'defeat');
    if (outcomeDiag.streakKind === outcome) {
      outcomeDiag.count++;
      outcomeDiag.causes.push(cause);
    } else {
      outcomeDiag.streakKind = outcome;
      outcomeDiag.count = 1;
      outcomeDiag.causes = [cause];
    }
    outcomeDiag.lastOutcome = outcome;
    outcomeDiag.lastCause = cause;
    var N = Math.max(0, Math.floor(+settings.autoAdjustStreak || 0));
    if (N <= 0 || outcomeDiag.count < N) {
      pbToastOnce('diagStreak', 3500, (outcome === 'win' ? '🏆 Win' : '💀 Loss') + ' [' + outcomeDiag.count + (N > 0 ? '/' + N : '') + ']', outcome === 'win' ? '#3fd769' : '#ff6b6b');
      updateStatus();
      return;
    }
    var DIFF_ORDER = ['normal', 'hard', 'nightmare'];
    var rd = settings.runDifficulty || (settings.autoDifficulty ? 'highest' : 'current');
    var curDiff = DIFF_ORDER.indexOf(rd) >= 0 ? rd : (DIFF_ORDER.indexOf(actualRunDiff) >= 0 ? actualRunDiff : (rd === 'highest' ? 'nightmare' : 'normal'));
    var curIdx = Math.max(0, DIFF_ORDER.indexOf(curDiff));
    var sealsNow = Math.max(0, Math.min(3, isFinite(+settings.bossSeals) ? Math.round(+settings.bossSeals) : 3));
    var action = '';
    var adjusted = false;
    if (outcome === 'loss') {
      var bossDeaths = outcomeDiag.causes.filter(function (c) { return c === 'boss_death'; }).length;
      if (bossDeaths >= Math.ceil(N / 2) && sealsNow > 0) {
        settings.bossSeals = String(sealsNow - 1);
        action = '📉 ' + N + ' losses (Boss) → Seals ' + sealsNow + '→' + settings.bossSeals;
        adjusted = true;
      } else if (rd !== 'current' && curIdx > 0) {
        settings.runDifficulty = DIFF_ORDER[curIdx - 1];
        settings.autoDifficulty = false;
        action = '📉 ' + N + ' losses → Diff ' + curDiff + '→' + settings.runDifficulty;
        adjusted = true;
      } else if (sealsNow > 0) {
        settings.bossSeals = String(sealsNow - 1);
        action = '📉 ' + N + ' losses → Seals ' + sealsNow + '→' + settings.bossSeals;
        adjusted = true;
      } else {
        action = '📉 ' + N + ' losses (already at Normal · 0 Seals)';
      }
    } else {
      if (rd !== 'current' && curIdx < DIFF_ORDER.length - 1) {
        settings.runDifficulty = DIFF_ORDER[curIdx + 1];
        settings.autoDifficulty = (settings.runDifficulty === 'nightmare');
        action = '📈 ' + N + ' wins → Diff ' + curDiff + '→' + settings.runDifficulty;
        adjusted = true;
      } else if (sealsNow < 3) {
        settings.bossSeals = String(sealsNow + 1);
        action = '📈 ' + N + ' wins → Seals ' + sealsNow + '→' + settings.bossSeals;
        adjusted = true;
      } else {
        action = '📈 ' + N + ' wins (already at Nightmare · 3 Seals)';
      }
    }
    outcomeDiag.count = 0;
    outcomeDiag.causes = [];
    outcomeDiag.lastAction = action;
    if (adjusted) { save(); syncUiControls(); }
    pbToastOnce('diagAdj', 6000, action, outcome === 'win' ? '#3fd769' : '#f2a516');
    updateStatus();
  }
  // Adaptive backoff for E interaction: doubles interval if Esc fallback fires (unpickable modal),
  // halves every 15s of clean operation to prevent modal -> Esc -> modal loops.
  var interactBackoff = 0, lastBackoffAt = 0;
  // v2.7.1 Rift automation state: open tear -> approach & press E -> pick highest-star rc-card -> start
  var lastRiftUse = 0, riftSeenAt = 0;
  // Casino (slot machine) escape flag: pauses E presses while true to avoid burning gold
  var inCasino = false;
  // Auto-navigation: interactables within 6-18m display .wlabel DOM labels with screen coordinates.
  // When a whitelisted label is visible, steer toward it, press E, and resume circling 1.2s after it disappears.
  // Excludes slots / guardians / cursed altars.
  // v2.8.4: Portal added so after boss defeat the bot walks to the portal and enters the next zone.
  var NAV_DEFS = [
    { key: 'altar', name: 'Blessing Altar', words: ['altar', 'offering', '祭坛'], fn: function (el) { return el.classList.contains('charge'); } },
    { key: 'freechest', name: 'Free Chest / Poké Ball', words: ['free', '免费', 'gratis'] },
    { key: 'meowth', name: 'Meowth Shop', words: ['shop', 'store', 'meowth', '商店', 'tienda'] },
    { key: 'challenge', name: 'Challenge', words: ['challenge', 'remaining', '剩余', '挑战', 'desafío'] },
    { key: 'shrine', name: 'Sanctuary / Shrine', words: ['shrine', 'sanctuary', '圣地', 'santuario'] },
    { key: 'trick', name: 'Trick', words: ['trick', '捣蛋', 'truco'] },
    { key: 'ditto', name: 'Ditto', words: ['ditto', '百变怪'] },
    { key: 'magnet', name: 'Magnemite / Magnet', words: ['magnet', 'magnemite', '磁力', '磁铁', 'imán'] },
    { key: 'snorlax', name: 'Snorlax', words: ['snorlax', '卡比兽'] },
    { key: 'berry', name: 'Berry', words: ['berry', 'berries', '树果', 'bayas'] },
    { key: 'hypno', name: 'Hypno', words: ['hypno', '引梦'] },
    { key: 'egg', name: 'Pokémon Egg', words: ['egg', '宝可梦蛋', '宠物蛋'] },
    { key: 'portal', name: 'Portal (Next Stage)', words: ['portal', '传送门', '彼岸'] }
  ];
  var NAV_DEFS_BY_KEY = {};
  NAV_DEFS.forEach(function (d) { NAV_DEFS_BY_KEY[d.key] = d; });
  function navLabelMatch(el, def) {
    if (def.fn && def.fn(el)) return true;
    var tx = (el.textContent || '').toLowerCase();
    var words = def.words || [];
    for (var i = 0; i < words.length; i++) {
      if (tx.indexOf(words[i].toLowerCase()) !== -1) return true;
    }
    return false;
  }
  function navTargetText(el, def) { // Display name for status/toast: definition name or trimmed label text
    return (def && def.name) ? def.name : (el.textContent || '').replace(/\s+/g, ' ').slice(0, 24);
  }
  var navTarget = null, lastNavSeen = 0, navWasActive = false;
  var navActiveState = false, navTextState = ''; // Read by updateStatus
  var navArrivedAt = 0; // Timestamp when arrived at target (label near screen center); blacklisted on timeout
  var navBlacklist = []; // Abandoned label positions [{x,y,at}], ignored for 20s to avoid arrival loops
  // Capture chase: the game compass (.compass) points to weakened catchable Pokémon (dataset.k ends with #5af0ff).
  // .cp-tip rotate = screen bearing, .cp-d = distance. Pause attacks, walk toward it, tap E rapidly (350ms) when prompt appears.
  var CATCH_COLOR = '#5af0ff';
  var catchMode = false, lastCatchSeen = 0, wasCatchMode = false;
  var catchDir = null, catchDist = '';
  var compassVisibleStreak = 0; // Consecutive visible ticks (filters single-frame display reset glitches)
  var catchMemory = null; // Continuation memory after compass hides: {dir, distLeft, at}
  function parseMeters(txt) { // "48m" / "48 米" -> 48; returns 999 on parse failure
    var m = String(txt || '').match(/(\d+(?:\.\d+)?)/);
    return m ? parseFloat(m[1]) : 999;
  }
  // Spring circling (circleMode='spring'): weighted phase drift — 2.5x duration along drift axis,
  // 0.4x opposite, slowly sweeping across the map; rotates drift axis every 12s or on wall hit.
  // Phase freezes while navigation/catch/pin overrides movement.
  var DRIFT_PERIOD = 12000;
  var DRIFT_AXES = ['n', 'e', 's', 'w'];
  var DRIFT_NAMES = { n: 'Up', e: 'Right', s: 'Down', w: 'Left' };
  var driftIdx = 0, lastDriftChange = 0, wallHits = 0, lastWallCheck = 0, lastChecksum = -1;
  // v2.8.1 Stuck breakout: sample save pos every 1.5s; 3 consecutive ticks with <0.6m move -> head toward map center
  var escPos = null, escAt = 0, escTicks = 0, escUntil = 0, escDir = null;
  var springPhase = 0, lastPhaseAt = 0, curPhaseDur = 1000;
  var driftNameNow = '';
  function phaseAxis(phase, ccw) {
    var ccwA = ['n', 'nw', 'w', 'sw', 's', 'se', 'e', 'ne'];
    var cwA = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'];
    return (ccw ? ccwA : cwA)[phase % 8];
  }
  var OPPOSITE = { n: 's', s: 'n', e: 'w', w: 'e' };
  function phaseWeight(phase, driftAxis, ccw) {
    var axis = phaseAxis(phase, ccw);
    if (axis === driftAxis) return 2.5;
    if (axis === OPPOSITE[driftAxis]) return 0.4;
    return 1;
  }
  function mmChecksum() { // Minimap stillness detection: multi-region weighted FNV hash
    try {
      var mm = document.querySelector('.minimap');
      if (!mm || !mm.getContext) return -1;
      var ctx = mm.getContext('2d');
      if (!ctx) return -1;
      var W = mm.width || 400;
      // Sample 4 corner 40x40 regions (avoiding center player icon)
      var h = 2166136261; // FNV offset basis
      var regions = [[40, 40], [W - 80, 40], [40, W - 80], [W - 80, W - 80]];
      for (var r = 0; r < 4; r++) {
        var d = ctx.getImageData(regions[r][0], regions[r][1], 40, 40).data;
        for (var i = 0; i < d.length; i += 61) {
          h = (h ^ (d[i] + (d[i + 1] << 8) + (d[i + 2] << 16) + r * 131)) >>> 0;
          h = (h * 16777619) >>> 0; // FNV prime multiply
        }
      }
      return h;
    } catch (e) { return -1; }
  }
  // Trust only the official compass capture marker (minimap pixel detection was removed due to false positives).
  function mmFindCapture() { return null; }
  // Map pin tracking: player-placed Tab map pins create .compass.mkpin elements (up to 3), auto-cleared within 4m.
  // Highest movement priority since pins reflect explicit user intent.
  var pinActive = false, pinDir = null, pinDist = '', pinKind = '', wasPinActive = false;
  function dirFromAngle(deg) { // Screen angle (deg) -> 8-way WASD
    var o = { w: false, a: false, s: false, d: false };
    while (deg > 180) deg -= 360;
    while (deg < -180) deg += 360;
    if (deg > -22.5 && deg <= 22.5) o.d = true;
    else if (deg > 22.5 && deg <= 67.5) { o.d = true; o.s = true; }
    else if (deg > 67.5 && deg <= 112.5) o.s = true;
    else if (deg > 112.5 && deg <= 157.5) { o.a = true; o.s = true; }
    else if (deg > 157.5 || deg <= -157.5) o.a = true;
    else if (deg > -157.5 && deg <= -112.5) { o.a = true; o.w = true; }
    else if (deg > -112.5 && deg <= -67.5) o.w = true;
    else { o.d = true; o.w = true; }
    return o;
  }

  function num(v, d) { v = +v; return isFinite(v) && v > 0 ? v : d; }

  // ---- Auto-Resume from Pause ----
  // Dismiss pause modal (.modal) via the "Continue" button (btn green big); class names vary across versions,
  // so match button text across languages instead of relying on Esc (which acts as "Back" on some screens).
  var RESUME_WORDS = ['continuar', 'continue', 'resume', 'reanudar', '继续', '繼續', '계속', '続き', 'продолж'];
  function findResumeButton(scope) {
    var list;
    try { list = (scope || document).querySelectorAll('button'); } catch (e) { return null; }
    for (var i = 0; i < list.length; i++) {
      var t = (list[i].textContent || '').trim().toLowerCase();
      if (!t) continue;
      for (var j = 0; j < RESUME_WORDS.length; j++) {
        if (t.indexOf(RESUME_WORDS[j]) !== -1) return list[i];
      }
    }
    return null;
  }

  // End-of-run summary (defeat/victory/sanctuary) restart button: green button inside modal.
  // v2.8.5: Also covers "End Run" (Termina la partida / 结束对局) shown after clearing Sanctuary.
  var RESTART_WORDS = ['otra vez', '再来一次', '再來一次', 'again', 'retry', 'restart', 'nochmal', 'end run', 'finish run', '结束对局', 'termina la partida', 'finalizar partida'];
  function findRestartButton() {
    var list;
    try { list = document.querySelectorAll('.modal button.btn.green'); } catch (e) { return null; }
    for (var i = 0; i < list.length; i++) {
      var t = (list[i].textContent || '').trim().toLowerCase();
      for (var j = 0; j < RESTART_WORDS.length; j++) {
        if (t.indexOf(RESTART_WORDS[j]) !== -1) return list[i];
      }
    }
    return null;
  }

  // v2.7.0: Main menu / character select auto-start after reload or reconnect.
  //   Detect out-of-run state via absence of .runclock timer; click Play -> Classic Mode -> Starter -> Start (800ms throttle).
  var _lastAutoStart = 0;
  function autoStartFlow(now) {
    if (!settings.autoStart || !settings.enabled) return false;
    if (now - _lastAutoStart < 800) return false;
    try { if (document.querySelector('.runclock')) return false; } catch (e) {} // Do not touch menus while in a run
    var flow = [
      ['button.mm-item.play', null],                       // Play
      ['.mh-pill', /经典模式|clásico|classic/i],           // Classic Mode (unranked)
      // v2.9.0: Select configured difficulty (.rg-tier: 0=Normal, 1=Hard, 2=Nightmare; .locked = locked, .on = selected).
      { action: function () {
          var rd = settings.runDifficulty || (settings.autoDifficulty ? 'highest' : 'current');
          var tiers = document.querySelectorAll('.rg-tier');
          if (!tiers.length) return false;
          function tierName(el, idx) {
            var t = String((el && el.textContent) || '').toLowerCase();
            if (/nightmare|pesadilla|噩梦/.test(t)) return 'nightmare';
            if (/hard|dif[íi]cil|困难/.test(t)) return 'hard';
            if (/normal|普通/.test(t)) return 'normal';
            return idx === 2 ? 'nightmare' : (idx === 1 ? 'hard' : 'normal');
          }
          for (var a = 0; a < tiers.length; a++) {
            if (tiers[a].classList.contains('on')) actualRunDiff = tierName(tiers[a], a);
          }
          if (rd === 'current') return false;
          var best = -1;
          if (rd === 'normal' || rd === 'hard' || rd === 'nightmare') {
            var idxMap = { normal: 0, hard: 1, nightmare: 2 };
            for (var k = 0; k < tiers.length; k++) {
              if (!tiers[k].classList.contains('locked') && tierName(tiers[k], k) === rd) { best = k; break; }
            }
            if (best < 0) {
              for (var fb = Math.min(idxMap[rd], tiers.length - 1); fb >= 0; fb--) {
                if (!tiers[fb].classList.contains('locked')) { best = fb; break; }
              }
            }
          } else {
            for (var h = 0; h < tiers.length; h++) {
              if (!tiers[h].classList.contains('locked')) best = h;
            }
          }
          if (best < 0 || tiers[best].classList.contains('on')) return false;
          var label = (tiers[best].textContent || '').trim().split(/\s+/)[0] || ('Tier ' + best);
          actualRunDiff = tierName(tiers[best], best);
          pbToastOnce('autoDiff', 6000, '⚔ Auto-selected difficulty: ' + label, '#f2a516');
          try { tiers[best].click(); } catch (e) {}
          return true;
        } },
      ['button.ls-go', null],                              // Confirm starter Pokémon
      ['button.btn.big.red', /出发|empezar|start/i]        // Start run
    ];
    for (var i = 0; i < flow.length; i++) {
      if (flow[i].action) {
        var done = false;
        try { done = flow[i].action(); } catch (e) {}
        if (done) { _lastAutoStart = now; return true; }
        continue;
      }
      var list;
      try { list = document.querySelectorAll(flow[i][0]); } catch (e) { continue; }
      for (var j = 0; j < list.length; j++) {
        var el = list[j], re = flow[i][1];
        if (re && !re.test((el.textContent || '').replace(/\s+/g, ''))) continue;
        _lastAutoStart = now;
        pbToastOnce('autoStart', 6000, '▶ Menu auto-start: ' + (el.textContent || '').trim().slice(0, 14), '#3fd769');
        try { el.click(); } catch (e) {}
        return true;
      }
    }
    return false;
  }

  function fireDigit(n) { // Digit1..4: modal selection hotkeys
    var code = 'Digit' + n;
    var t = fireTarget();
    ['keydown', 'keyup'].forEach(function (type) {
      var ev = new KeyboardEvent(type, { key: String(n), code: code, bubbles: true, cancelable: true, composed: true, repeat: false });
      try {
        Object.defineProperty(ev, 'keyCode', { get: function () { return 48 + n; } });
        Object.defineProperty(ev, 'which', { get: function () { return 48 + n; } });
      } catch (e) {}
      try { t.dispatchEvent(ev); } catch (e) {}
    });
  }

  // ---- Rarity detection: .top .rar text -> tier score (higher = better), ordered specific to general ----
  var RARITY_TIERS = [
    [/神话|神話|mythic|mítico/i, 5],
    [/传说|傳說|legendary|legendario/i, 4],
    [/史诗|史詩|epic|épico|에픽|エピック/i, 3],
    [/活动限定|活動限定|特殊|especial|special/i, 2.5],
    [/稀有|レア|레어|rare|raro/i, 2],
    [/少见|少見|非凡|uncommon|poco común|insólito/i, 1.5],
    [/普通|common|común|コモン|일반/i, 1]
  ];
  function rarityTier(text) {
    if (!text) return null;
    var t = String(text).toLowerCase();
    for (var i = 0; i < RARITY_TIERS.length; i++) {
      if (RARITY_TIERS[i][0].test(t)) return RARITY_TIERS[i][1];
    }
    return null; // New move cards display "Move/Movimiento" etc. with no rarity tier
  }
  // Detect maxed-out cards (e.g. Ditto copies): .kind says "Max/Full/已满" or semi-transparent opacity 0.45
  function cardFull(card) {
    var k = null;
    try { k = card.querySelector('.top .kind'); } catch (e) {}
    if (k) {
      var t = (k.textContent || '').trim();
      if (t === '已满' || /máx|max|full/i.test(t)) return true;
    }
    var op = parseFloat(card.style.opacity);
    return isFinite(op) && op < 0.9;
  }

  var watcherRetry = 0;
  // Lightweight on-screen toast notification (~3.5s fade-out), toggleable in panel
  var toastBox = null;
  function pbToast(msg, color) {
    if (!settings.pickLog) return;
    try {
      if (!toastBox || !toastBox.isConnected) {
        toastBox = document.createElement('div');
        toastBox.id = 'pb-toasts';
        toastBox.style.cssText = 'position:fixed;top:12%;left:50%;transform:translateX(-50%);z-index:2147483646;display:flex;flex-direction:column;align-items:center;gap:6px;pointer-events:none;';
        (document.body || document.documentElement).appendChild(toastBox);
      }
      var el = document.createElement('div');
      el.style.cssText = 'background:rgba(16,16,26,.92);color:#f4f1ff;border:2px solid ' + (color || '#3fd769') +
        ';border-radius:8px;padding:6px 16px;font:bold 15px/1.4 system-ui,sans-serif;box-shadow:0 4px 14px rgba(0,0,0,.5);opacity:0;transition:opacity .18s;white-space:nowrap;';
      el.textContent = msg;
      toastBox.appendChild(el);
      while (toastBox.children.length > 3) toastBox.firstChild.remove();
      requestAnimationFrame(function () { el.style.opacity = '1'; });
      setTimeout(function () { el.style.opacity = '0'; setTimeout(function () { el.remove(); }, 300); }, 3500);
    } catch (e) {}
  }
  var toastAt = {};
  function pbToastOnce(key, ms, msg, color) {
    var now = performance.now();
    if (toastAt[key] && now - toastAt[key] < ms) return;
    toastAt[key] = now;
    pbToast(msg, color);
  }
  function overlayWatcherTick() {
    if (!settings.autoUnpause && !settings.autoRestart && !settings.autoPick && !settings.autoReconnect && !settings.autoStart) { watcherRetry = 0; pickRetry = 0; return; }
    // v2.4.1: Watcher only runs while AFK is enabled — toggling off via F8 stops everything including modals.
    if (!settings.enabled) { watcherRetry = 0; pickRetry = 0; inCasino = false; return; }

    // v2.7.0: Main menu / character select auto-start (runs before modal handling; skipped while a modal is open).
    var hasModalNow = false;
    try { hasModalNow = !!document.querySelector('.modal, .rl-wrap, .season-modal'); } catch (e) {}
    if (!hasModalNow && autoStartFlow(performance.now())) return;

    // Inspect topmost game modals (level-up / pause / summary all use .modal)
    var modals;
    try { modals = document.querySelectorAll('.modal'); } catch (e) { return; }

    // d0) v2.5.2: Save recovery modal (.season-modal, "Your run closed unexpectedly") does not carry .modal;
    //     auto-click its green Continue button.
    var seasonGreen = null;
    try { seasonGreen = document.querySelector('.season-modal .btn.green, .season-modal .btn.green.big'); } catch (e) {}
    if (seasonGreen) {
      pbToastOnce('seasonResume', 5000, '▶ Save recovery modal: auto-clicked Continue', '#3fd769');
      try { seasonGreen.click(); } catch (e) {}
      return;
    }

    // v2.9.0 Rift Card modal (.rc-card / .rc-modal): goal/safety-aware affix selection (smart | stars | safe)
    try {
      var rcCard = document.querySelector('.rc-card, .rc-modal');
      if (rcCard && rcCard.offsetParent !== null) {
        var opts = [].slice.call(rcCard.querySelectorAll('.rc-opt'));
        if (opts.length > 1) {
          var mode = settings.riftAffixMode || 'smart';
          var lowHp = false;
          try { var snapR = getSaveState(); if (snapR && snapR.maxHp > 0 && (snapR.hp / snapR.maxHp) < 0.55) lowHp = true; } catch (e) {}
          var bestOpt = opts[0], bestSc = -1e9;
          for (var oi = 0; oi < opts.length; oi++) {
            var opt = opts[oi];
            var st = opt.querySelectorAll('.rc-star.on').length;
            var txt = (opt.textContent || '').toLowerCase();
            var sc = 0;
            if (mode === 'stars') {
              sc = st * 100;
            } else if (mode === 'safe') {
              sc = -st * 100;
              if (/no\s*heal|halve|one\s*hit|fragile|damage\s*taken|\+.*enemy\s*damage|boss\s*hp|regen\s*disabled/i.test(txt)) sc -= 120;
            } else {
              sc = st * (lowHp ? 15 : 40);
              if (lowHp && /no\s*heal|halve|one\s*hit|fragile|damage\s*taken|regen\s*disabled|enemy\s*damage/i.test(txt)) sc -= 160;
              if (settings.goalMode === 'heal' && /no\s*heal|heal.*reduc|regen\s*disabled/i.test(txt)) sc -= 200;
              if (/stardust|dust|luck|relic|shiny|drop|xp|gold/i.test(txt)) sc += 35;
            }
            if (sc > bestSc) { bestSc = sc; bestOpt = opt; }
          }
          if (bestOpt && !bestOpt.classList.contains('on')) { bestOpt.click(); return; }
        }
        var goBtn = rcCard.querySelector('.rc-go');
        if (goBtn && !goBtn.disabled) {
          pbToastOnce('riftOpen', 6000, '🌀 Rift (' + (settings.riftAffixMode || 'smart') + '): starting field', '#36c96a');
          try { goBtn.click(); } catch (e) {}
          return;
        }
      }
    } catch (e) {}

    var lastRelicOfferTier = null, lastRelicOfferAt = 0, lastOtConfirmAt = 0;
    function findOtConfirmBtn(scope) {
      try {
        var otRe = /to\s+overtime|enter\s+overtime|start\s+overtime|a\s+la\s+pr[óo]rroga|entrar.*pr[óo]rroga|进入加时|开始加时|前往加时/i;
        var cancelRe = /\b(?:cancel|back|leave|later|no|close|exit)\b|salir|volver|cancelar|取消|离开|以后再说/i;
        var btns = [].slice.call((scope || document).querySelectorAll('button, .btn'));
        for (var i = 0; i < btns.length; i++) {
          var b = btns[i];
          if (!b || b.disabled || b.offsetParent === null || (b.classList && b.classList.contains('ghost'))) continue;
          var txt = (b.textContent || '').replace(/\s+/g, ' ').trim();
          if (otRe.test(txt) && !cancelRe.test(txt)) return b;
        }
      } catch (e) {}
      return null;
    }
    function confirmOtPrompt(tries) {
      var btn = findOtConfirmBtn(document);
      if (btn) {
        lastOtConfirmAt = Date.now();
        pbToastOnce('otConfirm', 4000, '🔥 Overtime: confirmed "To Overtime!"', '#3fd769');
        try { btn.click(); } catch (e) {}
        return;
      }
      if ((tries || 0) > 0) setTimeout(function () { confirmOtPrompt(tries - 1); }, 100);
    }
    // Standalone Rift Relic modal check (works even if .rl-wrap is not inside .modal)
    try {
      var rlTop = document.querySelector('.rl-wrap');
      if (rlTop && rlTop.offsetParent !== null) {
        function rlTierTop(el) {
          var mm = /\br([0-4])\b/.exec(el.className || '');
          var base = mm ? +mm[1] : -1;
          var planBoost = (settings.usePlan && (el.classList.contains('bp-on') || !!el.querySelector('.bp-badge:not(.fav)'))) ? planRarityBonus(1, 10) : 0;
          return base + planBoost;
        }
        var swapsTop = [].slice.call(rlTop.querySelectorAll('.rl-card.rl-swap'));
        if (swapsTop.length) {
          var worstTop = swapsTop[0], wtTop = rlTierTop(worstTop);
          for (var wi2 = 1; wi2 < swapsTop.length; wi2++) { var tt2 = rlTierTop(swapsTop[wi2]); if (tt2 < wtTop) { worstTop = swapsTop[wi2]; wtTop = tt2; } }
          if (settings.relicTakeNone !== false) {
            var newT = (lastRelicOfferTier !== null && Date.now() - lastRelicOfferAt < 20000) ? lastRelicOfferTier : null;
            if (newT === null) {
              var incT = [].slice.call(rlTop.querySelectorAll('.rl-card:not(.rl-swap)'));
              if (incT.length) newT = Math.max.apply(null, incT.map(rlTierTop));
            }
            if (newT !== null && wtTop >= newT) {
              var noneTop = [].slice.call(rlTop.querySelectorAll('button, .btn')).find(function (b) {
                return !b.disabled && !b.classList.contains('rl-card') && (/\b(?:take\s*none|none|ninguno|skip|keep)\b|不拿|不要|无/i.test((b.textContent || '').trim()));
              });
              if (noneTop) {
                pbToastOnce('relicNone', 5000, '🚫 Rift Relic: Take none (replacement would be a downgrade)', '#8b949e');
                try { noneTop.click(); } catch (e) {}
                return;
              }
            }
          }
          pbToastOnce('relicReplace', 5000, '💎 Relic slots full: replacing lowest rarity (r' + wtTop + ')', '#a35cff');
          try { worstTop.click(); } catch (e) {}
          return;
        }
        var rcardsTop = [].slice.call(rlTop.querySelectorAll('.rl-cards .rl-card:not(.rl-swap), .rl-card:not(.rl-swap)'));
        var bestTop = null, btTop = -1;
        for (var ci2 = 0; ci2 < rcardsTop.length; ci2++) { var ct3 = rlTierTop(rcardsTop[ci2]); if (ct3 > btTop) { bestTop = rcardsTop[ci2]; btTop = ct3; } }
        if (bestTop) {
          lastRelicOfferTier = btTop; lastRelicOfferAt = Date.now();
          pbToastOnce('relicPick', 5000, '💎 Rift Relic: picked highest rarity (r' + btTop + ')', '#a35cff');
          try { bestTop.click(); } catch (e) {}
          return;
        }
      }
    } catch (e) {}

    if (!modals.length) { watcherRetry = 0; pickRetry = 0; inCasino = false; return; }
    var modal = modals[modals.length - 1];

    // 0) Modals requiring an explicit exit button (synthetic Esc does not close them):
    //    a) Casino / Slots (.sl-*) -> pause E (avoid burning gold) + click Leave
    //    b) Shop modals (Hypno etc., .shop-exit)
    //    c) Bill's Fusion Machine / Dojo (.fu-actions / .dj-acts "Later")
    var mi, mEl;
    for (mi = 0; mi < modals.length; mi++) {
      mEl = modals[mi];
      var casinoEl = null;
      try { casinoEl = mEl.querySelector('.sl-cab, .sl-lever, .sl-logo, .sl-window'); } catch (e) {}
      if (casinoEl) {
        inCasino = true;
        pbToastOnce('casino', 10000, '🎰 Casino detected, auto-leaving (E paused)', '#e94756');
        var cbtns = mEl.querySelectorAll('button');
        for (var ci = 0; ci < cbtns.length; ci++) {
          var ct = (cbtns[ci].textContent || '').trim();
          if (ct === '离开' || ct === '離開' || /^(salir|leave|exit)$/i.test(ct)) {
            try { cbtns[ci].click(); } catch (e) {}
            break;
          }
        }
        return;
      }
      var shopExit = null;
      try { shopExit = mEl.querySelector('.shop-exit'); } catch (e) {}
      if (shopExit) {
        // Smarter Meowth Shop: skip spending in Gold Hoarder mode; otherwise buy best affordable card (Plan > Fav > Priority Stat > Goal > Rarity)
        try {
          var mTxt = (mEl.textContent || '').slice(0, 400);
          var isForget = /forget|olvidar|遗忘|忘却|hypno|引梦貘人/i.test(mTxt);
          if (!isForget && settings.goalMode === 'gold') {
            pbToastOnce('shopSkipGold', 5000, '🛍 Shop: skipped (Gold Hoarder)', '#ffd23f');
            try { shopExit.click(); } catch (e) {}
            return;
          }
          if (!isForget) {
            var shopCards = [].slice.call(mEl.querySelectorAll('.card')).filter(function (c) {
              return !cardFull(c) && !!c.querySelector('.price.ok');
            });
            if (shopCards.length) {
              var bestShop = null, bestShopScore = -Infinity;
              for (var sci = 0; sci < shopCards.length; sci++) {
                var sc = shopCards[sci];
                var scTxt = sc.textContent || '';
                var scScore = 0;
                if (settings.usePlan) {
                  var sFav = sc.querySelector('.bp-badge.fav');
                  var sPlan = sc.classList.contains('bp-on') || sc.querySelector('.bp-badge:not(.fav), .fh-line.planned');
                  if (sPlan) scScore += planRarityBonus(100, 20000);
                  if (sFav) scScore = Math.max(scScore, 10000) + 500;
                }
                if (prioTextMatch(scTxt)) scScore += 4500;
                scScore += goalBonusText(scTxt);
                var sRar = sc.querySelector('.top .rar') || sc.querySelector('.top');
                var sTier = rarityTier(sRar ? sRar.textContent : '');
                if (sTier == null) {
                  var sRc = (sc.style.getPropertyValue('--rc') || '').match(/--r(\d)/);
                  sTier = sRc ? (+sRc[1] + 1) : 0;
                }
                scScore += sTier * 100;
                if (!curseAllowed() && CURSE_TEXT_RE.test(scTxt)) scScore -= 2000;
                if (scScore > bestShopScore) { bestShopScore = scScore; bestShop = sc; }
              }
              if (bestShop && bestShopScore > -500) {
                var sName = bestShop.querySelector('.bd h3');
                pbToastOnce('shopBuy', 1500, '🛍 Shop: buying ' + (sName ? sName.textContent.trim() : 'item'), '#3fd769');
                bestShop.click();
                return;
              }
            }
          }
        } catch (e) {}
        pbToastOnce('shopExit', 5000, '🛍 Shop modal: auto-closed', '#ffc83a');
        try { shopExit.click(); } catch (e) {}
        return;
      }
      // e) Trainer Guide tutorial auto-skip (blocks new accounts on first run)
      try {
        const gTxt = document.body.innerText || '';
        if (/训练家指南|trainer guide|guía del entrenador/i.test(gTxt)) {
          const gSkip = [...document.querySelectorAll('button')].find((b) => b.offsetParent && /跳过指南|skip guide|saltar guía/i.test((b.innerText || '').trim()));
          if (gSkip) { pbToastOnce('guideSkip', 8000, '📖 Trainer Guide: auto-skipped', '#7ec8ff'); gSkip.click(); return; }
          const gNext = [...document.querySelectorAll('button')].find((b) => b.offsetParent && /下一步|^next$|^siguiente$/i.test((b.innerText || '').trim()));
          if (gNext) gNext.click();
          return;
        }
      } catch (e) {}
      // c2) Item pickup modal (Master Ball / item card freezes run timer) -> auto-click Pick up
      {
        const pick = [...document.querySelectorAll(".modal button")].find((b) => /拾取|Pick up|Recoger/i.test(b.textContent) && b.className.includes("green"));
        if (pick) { pick.click(); pbToastOnce('pickup', 6000, '🎁 Item modal: auto-picked up', '#7ec8ff'); }
      }
      // d) Seal challenge modal (before awakening boss): individually select seals up to settings.bossSeals (0-3), then click Awaken!
      var sealTxt = '';
      try { sealTxt = (mEl.textContent || '').slice(0, 600); } catch (e) {}
      var isShrineOrOtSeal = /shrine\s*portal|sanctuary\s*portal|leave\s*overtime|straight\s*to\s*overtime|classic\s*path|choose\s*how\s*you\s*want\s*to\s*finish/i.test(sealTxt);
      if (!isShrineOrOtSeal && /挑战封印|唤醒|seal|sello|awaken|despertar/i.test(sealTxt)) {
        var sbtns = [].slice.call(mEl.querySelectorAll('button')).filter(function (b) { return !b.disabled && b.style.opacity !== '0.45'; });
        var baseSealsU = Math.max(0, Math.min(3, isFinite(+settings.bossSeals) ? Math.round(+settings.bossSeals) : 3));
        var wantSeals = (settings.goalMode === 'speedrun' && settings.speedrunZeroSeals !== false) ? 0 : baseSealsU;
        var numbered = [], anySealBtn = null, noSealBtn = null, laterSeal = null;
        for (var si = 0; si < sbtns.length; si++) {
          var st = (sbtns[si].textContent || '').trim();
          var sm = /带着\s*(\d+)\s*个封印唤醒|despertar con\s*(\d+)\s*sellos?|awaken with\s*(\d+)\s*seals?/i.exec(st);
          if (sm) {
            numbered.push({ n: +(sm[1] || sm[2] || sm[3] || 0), btn: sbtns[si] });
          } else if (/带着.*封印唤醒|despertar con.*sello|awaken with.*seal/i.test(st)) {
            anySealBtn = sbtns[si];
          } else if (/不加封印唤醒|despertar sin sellos?|awaken without seals?|^(?:awaken|despertar|唤醒)$/i.test(st)) {
            noSealBtn = sbtns[si];
          } else if (/以后再说|más tarde|later|esc$/i.test(st)) {
            laterSeal = sbtns[si];
          }
        }
        var actionList = numbered.map(function (x) { return x.btn; }).concat([anySealBtn, noSealBtn, laterSeal]).filter(Boolean);
        var awakenBtn = (numbered.length === 1 ? numbered[0].btn : null) || anySealBtn || noSealBtn || (numbered[0] && numbered[0].btn) || null;
        if (numbered.length >= 2) {
          if (wantSeals === 0) {
            var zeroBtn = noSealBtn || (numbered.find(function (x) { return x.n === 0; }) || {}).btn;
            if (zeroBtn) { pbToastOnce('seal', 8000, '⚔ Seal Challenge: awakening with 0 seals', '#ff9f43'); try { zeroBtn.click(); } catch (e) {} return; }
          } else {
            var chosen = numbered.find(function (x) { return x.n === wantSeals; }) || numbered.filter(function (x) { return x.n <= wantSeals; }).sort(function (a, b) { return b.n - a.n; })[0] || numbered[0];
            if (chosen && chosen.btn) { pbToastOnce('seal', 8000, '⚔ Seal Challenge: awakening with ' + chosen.n + ' seal(s)', '#ff9f43'); try { chosen.btn.click(); } catch (e) {} return; }
          }
        } else if (awakenBtn) {
          if (window.__pbSealModal !== mEl) { window.__pbSealModal = mEl; window.__pbSealClicks = 0; window.__pbSealClicked = new WeakSet(); }
          var isActTxt = function (el) { return /awaken|despertar|唤醒|later|más tarde|以后再说|cancel|close|esc$/i.test((el.textContent || '').trim()); };
          var cbs = [].slice.call(mEl.querySelectorAll('input[type="checkbox"]')).filter(function (el) { return el.offsetParent !== null && !el.disabled && !el.closest('.actions'); });
          var rawSeals = cbs.length ? cbs : [].slice.call(mEl.querySelectorAll('.cards button, .cards .card, [class*="seal" i] button, [class*="seal" i] .card, button, .card, [role="checkbox"], [role="button"], label')).filter(function (el) {
            if (!el.offsetParent || el.disabled || el.style.opacity === '0.45' || el.classList.contains('locked') || el.closest('.actions') || actionList.indexOf(el) !== -1 || isActTxt(el)) return false;
            var r = el.getBoundingClientRect();
            return r.width >= 28 && r.height >= 18 && r.height <= 260 && (el.textContent || '').trim().length >= 2;
          });
          var sealItems = rawSeals.filter(function (el) { return !rawSeals.some(function (o) { return o !== el && el.contains(o); }); });
          var isSealOn = function (el) {
            if (!el) return false;
            if (el.checked === true) return true;
            var icb = el.querySelector && el.querySelector('input[type="checkbox"]');
            if (icb && icb.checked) return true;
            if (el.getAttribute && (el.getAttribute('aria-pressed') === 'true' || el.getAttribute('aria-checked') === 'true')) return true;
            if (/\b(?:on|active|selected|sel|checked|enabled|picked|chosen)\b/i.test(String(el.className || ''))) return true;
            return !!(el.querySelector && el.querySelector('.on, .active, .selected, .checked, [aria-checked="true"], [aria-pressed="true"]'));
          };
          var curCount = numbered.length === 1 ? numbered[0].n : (noSealBtn && !anySealBtn ? 0 : sealItems.filter(isSealOn).length);
          var targetSeals = sealItems.length ? Math.min(wantSeals, sealItems.length) : wantSeals;
          if (curCount < targetSeals && sealItems.length && (window.__pbSealClicks || 0) < 6) {
            var nextOff = sealItems.find(function (el) { return !isSealOn(el) && !window.__pbSealClicked.has(el); }) || sealItems.find(function (el) { return !isSealOn(el); });
            if (nextOff) {
              window.__pbSealClicks = (window.__pbSealClicks || 0) + 1;
              window.__pbSealClicked.add(nextOff);
              try { nextOff.click(); } catch (e) {}
              return;
            }
          }
          if (curCount > targetSeals && sealItems.length && (window.__pbSealClicks || 0) < 6) {
            var onSeals = sealItems.filter(function (el) { return isSealOn(el) || window.__pbSealClicked.has(el); });
            var nextOn = onSeals[onSeals.length - 1];
            if (nextOn) {
              window.__pbSealClicks = (window.__pbSealClicks || 0) + 1;
              window.__pbSealClicked.delete(nextOn);
              try { nextOn.click(); } catch (e) {}
              return;
            }
          }
          pbToastOnce('seal', 8000, '⚔ Seal Challenge: awakening with ' + curCount + ' seal(s)', '#ff9f43');
          try { awakenBtn.click(); } catch (e) {}
          return;
        }
        if (laterSeal && /挑战封印|seal|sello/i.test(sealTxt)) {
          pbToastOnce('sealSkip', 5000, '⚔ Seal Challenge: no matching seals, skipping', '#8d99ae');
          try { laterSeal.click(); } catch (e) {}
          return;
        }
      }
      var selDojo = null;
      try { selDojo = mEl.querySelector('.dj-acts .btn:not(.ghost):not([disabled]), .dj-acts button:not(.ghost):not([disabled])'); } catch (e) {}
      if (selDojo && !/以后再说|más tarde|later|cancel|close/i.test((selDojo.textContent || '').trim())) {
        pbToastOnce('djSel', 5000, '🥋 Dojo: selected pre-picked challenge (E)', '#a35cff');
        try { selDojo.click(); } catch (e) {}
        return;
      }
      var laterBtn = null;
      try { laterBtn = mEl.querySelector('.fu-actions .btn, .dj-acts .btn.ghost'); } catch (e) {}
      if (laterBtn && /以后再说|más tarde|later/i.test((laterBtn.textContent || '').trim())) {
        pbToastOnce('fuExit', 5000, '🥋 Challenge modal: auto-clicked "Later"', '#a35cff');
        try { laterBtn.click(); } catch (e) {}
        return;
      }
      // c) Rift Relic modal (.rl-wrap) -> always pick highest rarity (r0-r4), independent of usePlan.
      //    Pick phase: click highest rN .rl-card. Replace phase (.rl-swap): replace lowest rN relic.
      var rlWrap = null;
      try { rlWrap = mEl.querySelector('.rl-wrap'); } catch (e) {}
      if (rlWrap) {
        // v2.7.5: Relic selection is decoupled from card selection — always highest r0-r4 rarity.
        function rlTier(el) {
          var m = /\br([0-4])\b/.exec(el.className || '');
          var base = m ? +m[1] : -1;
          var planBoost = (settings.usePlan && (el.classList.contains('bp-on') || !!el.querySelector('.bp-badge:not(.fav)'))) ? planRarityBonus(1, 10) : 0;
          return base + planBoost;
        }
        // Replace phase: .rl-swap shows equipped relics -> "Take none" if downgrade, else click lowest rarity to replace
        var swaps = [].slice.call(rlWrap.querySelectorAll('.rl-card.rl-swap'));
        if (swaps.length) {
          var worst = swaps[0], wt = rlTier(worst);
          for (var wi = 1; wi < swaps.length; wi++) { var tt = rlTier(swaps[wi]); if (tt < wt) { worst = swaps[wi]; wt = tt; } }
          if (settings.relicTakeNone !== false) {
            var newT2 = (lastRelicOfferTier !== null && Date.now() - lastRelicOfferAt < 20000) ? lastRelicOfferTier : null;
            if (newT2 === null) {
              var inc2 = [].slice.call(rlWrap.querySelectorAll('.rl-card:not(.rl-swap)'));
              if (inc2.length) newT2 = Math.max.apply(null, inc2.map(rlTier));
            }
            if (newT2 !== null && wt >= newT2) {
              var noneBtn2 = [].slice.call(rlWrap.querySelectorAll('button, .btn')).find(function (b) {
                return !b.disabled && !b.classList.contains('rl-card') && (/\b(?:take\s*none|none|ninguno|skip|keep)\b|不拿|不要|无/i.test((b.textContent || '').trim()));
              });
              if (noneBtn2) {
                pbToastOnce('relicNone', 5000, '🚫 Rift Relic: Take none (replacement would be a downgrade)', '#8b949e');
                try { noneBtn2.click(); } catch (e) {}
                return;
              }
            }
          }
          pbToastOnce('relicReplace', 5000, '💎 Relic slots full: replacing lowest rarity (r' + wt + ')', '#a35cff');
          try { worst.click(); } catch (e) {}
          return;
        }
        // Pick phase: .rl-cards .rl-card -> click highest rarity
        var cards = [].slice.call(rlWrap.querySelectorAll('.rl-cards .rl-card'));
        var best = null, bt = -1;
        for (var ci = 0; ci < cards.length; ci++) { var ct2 = rlTier(cards[ci]); if (ct2 > bt) { best = cards[ci]; bt = ct2; } }
        if (best) {
          lastRelicOfferTier = bt; lastRelicOfferAt = Date.now();
          pbToastOnce('relicPick', 5000, '💎 Rift Relic: picked highest rarity (r' + bt + ')', '#a35cff');
          try { best.click(); } catch (e) {}
          return;
        }
      }
    }
    inCasino = false;
    for (mi = 0; mi < modals.length; mi++) {
      try { if (modals[mi].querySelector('.sl-cab, .sl-lever, .sl-logo, .sl-window')) { inCasino = true; break; } } catch (e) {}
    }

    // 1) Choice modals (level-up / Ditto copy / altar blessings, etc.):
    //    Quality priority applies to .card.offer (rarity in .top .rar) and .card.mini (--rc: var(--rN)).
    //    Maxed cards (.kind=Max/Full or opacity 0.45) are skipped; press Esc if all maxed.
    // v2.7.6 Reroll / Banish (DOM port of bot.js autoReroll / autoBanish):
    //   Banish requires clicking Banish button -> selecting card -> clicking Banish again to confirm.
    if (settings.autoPick && (settings.autoReroll || settings.autoBanish) &&
        modal.querySelector('.cards .card.offer')) {
      try {
        var now = performance.now();
        var acts = modal.querySelector('.actions');
        var btns = acts ? Array.prototype.slice.call(acts.querySelectorAll('button')) : [];
        var rerollBtn = btns.find(function (b) { return !b.disabled && /Refrescar|刷新|重抽|reroll/i.test(b.textContent || ''); });
        var banishBtn = btns.find(function (b) { return !b.disabled && b.style.display !== 'none' && /Desterrar|放逐|banish/i.test(b.textContent || ''); });
        var ocards = Array.prototype.slice.call(modal.querySelectorAll('.cards .card.offer'));
        var seen = window.__pbSeenCards || (window.__pbSeenCards = {});
        var allJunk = ocards.length > 0, junkIdx = -1, junkKey = '';
        for (var oi = 0; oi < ocards.length; oi++) {
          var oc = ocards[oi];
          var ocTxt = oc.textContent || '';
          var rarEl2 = oc.querySelector('.top .rar');
          var tr = rarityTier(rarEl2 ? rarEl2.textContent : ''); if (tr == null) tr = -1;
          var planned2 = oc.classList.contains('bp-on') || oc.querySelector('.bp-badge, .fh-line.planned');
          var prio2 = prioTextMatch(ocTxt);
          var curseJunk = !curseAllowed() && CURSE_TEXT_RE.test(ocTxt);
          var h3 = oc.querySelector('.bd h3');
          var cname = h3 ? (h3.textContent || '').trim() : 'c' + oi;
          var ckey = cname + '|' + tr;
          seen[ckey] = (seen[ckey] || 0) + 1;
          var junk = (!planned2 && !prio2) && (curseJunk || tr === 0); // Common or blocked curse, and not planned/priority (new move cards have tr=-1)
          if (!junk) allJunk = false;
          if (junk && seen[ckey] >= 3 && junkIdx < 0) { junkIdx = oi; junkKey = cname; }
        }
        if (settings.autoBanish && banishBtn && junkIdx >= 0 && now - lastBanish > 800) {
          lastBanish = now;
          var bCard = ocards[junkIdx], bBtn = banishBtn;
          try { bBtn.click(); } catch (e) {}                       // Enter banish mode
          setTimeout(function () { try { bCard.click(); } catch (e) {} }, 100);  // Select card
          setTimeout(function () { try { bBtn.click(); } catch (e) {} }, 220);  // Confirm banish
          pbToastOnce('banish', 5000, '🗑 Banished recurring junk card: ' + junkKey, '#ff6b6b');
          return;
        }
        if (modal !== rerollModalRef) { rerollModalRef = modal; rerollModalCnt = 0; }
        if (settings.autoReroll && rerollBtn && allJunk && seen && rerollModalCnt < 2 && now - lastReroll > 800) {
          lastReroll = now;
          rerollModalCnt++;
          try { rerollBtn.click(); } catch (e) {}
          pbToastOnce('reroll', 5000, '🔄 All 3 cards are junk, auto-rerolling (' + rerollModalCnt + '/2)', '#3aa0ff');
          return;
        }
      } catch (e) {}
    }
    // Safety net: confirm follow-up "To Overtime!" prompt when enterOvertime is enabled (never in Speedrun)
    if (settings.enterOvertime && settings.goalMode !== 'speedrun' && Date.now() - lastOtConfirmAt > 1500) {
      var otConfirmEl = findOtConfirmBtn(modal);
      if (otConfirmEl) {
        lastOtConfirmAt = Date.now();
        pbToastOnce('otConfirm', 4000, '🔥 Overtime: confirmed "To Overtime!"', '#3fd769');
        try { otConfirmEl.click(); } catch (e) {}
        return;
      }
    }
    if (settings.autoPick && modal.querySelector('.cards .card')) {
      var cards = modal.querySelectorAll('.cards .card');
      // v2.10.0 Sanctuary Path / Leave Sanctuary & Overtime Tier selection
      try {
        var mList = [].slice.call(cards).filter(function (c) { return !cardFull(c); });
        var mTitle = ((modal.querySelector('h1, h2') || {}).textContent || '');
        var mHead = (mTitle + ' ' + ((modal.querySelector('.sub, p') || {}).textContent || '')).slice(0, 300);
        var pathCards = mList.filter(function (c) { return (c.className || '').indexOf('path') !== -1; });
        var pathTxts = pathCards.map(function (c) { return c.textContent || ''; });
        var mTxts = mList.map(function (c) { return c.textContent || ''; });
        // v2.13.0: "Leave Overtime?" modal (Card [1] = Collect and finish, Card [2] = Keep playing) -> always pick #1
        var isLeaveOt = mList.length >= 2 && (
          /leave\s*overtime|salir.*pr[oó]rroga|离开加时|退出加时/i.test(mHead) ||
          (mTxts.some(function (x) { return /collect\s*and\s*finish|cobrar.*terminar|收下.*结束/i.test(x); }) &&
           mTxts.some(function (x) { return /keep\s*playing|keep\s*going|seguir\s*jugando|继续/i.test(x); }))
        );
        if (isLeaveOt) {
          var colCard = mList.find(function (c) { return /collect\s*and\s*finish|\bcollect\b|cobrar|finish|terminar|收下|结束/i.test(c.textContent || ''); }) || mList[0];
          pbToastOnce('leaveOt', 4000, '🌀 Leave Overtime: Collect and finish (#1)', '#b97cff');
          try { colCard.click(); } catch (e) {}
          return;
        }
        // v2.13.0: Psyduck NPC (1 = Calm down, 2 = Heal, 3 = Leave)
        if (/psyduck|psykokwak|enton|可达鸭|可達鴨|コダック|headache|jaqueca/i.test(mHead) && mList.length) {
          var pMode = settings.psyduckMode || 'auto';
          if (pMode === 'manual') return;
          var hpP = (deep && typeof deep.hpR === 'number') ? deep.hpR : 1;
          var wantP = pMode === 'skip' ? 'leave' : pMode === 'calm' ? 'calm' : pMode === 'heal' ? 'heal' : (hpP < 0.75 ? 'heal' : 'calm');
          var pEl = wantP === 'calm'
            ? (mList.find(function (c) { return /calm\s*down|calm|soothe|calmar|安抚/i.test(c.textContent || ''); }) || mList[0])
            : wantP === 'heal'
              ? (mList.find(function (c) { return /\bheal\b|recover|restore|curar|治疗|恢复/i.test(c.textContent || ''); }) || mList[1] || mList[0])
              : (mList.find(function (c) { return /\bleave\b|later|cancel|salir|离开/i.test(c.textContent || ''); }) || mList[2] || mList[mList.length - 1]);
          pbToastOnce('psyduck', 3500, '🦆 Psyduck (' + pMode + '): ' + wantP, '#ffd23f');
          try { pEl.click(); } catch (e) {}
          return;
        }
        var sanctList = pathCards.length === 2 ? pathCards : (mList.length === 2 ? mList : []);
        var sanctTxts = sanctList.map(function (c) { return c.textContent || ''; });
        var hasShrineOpt = sanctTxts.some(function (x) { return /classic\s*path|\bshrine\b|sanctuary|the\s*fight\s*against/i.test(x); });
        var hasStraightOtOpt = sanctTxts.some(function (x) { return /straight\s*to\s*overtime|direct\s*overtime|fast\s*path/i.test(x); });
        var isSanctPath = sanctList.length === 2 && (
          /sanctuary\s*portal|shrine\s*portal|the\s*shrine|the\s*legendary|choose\s*how\s*you\s*want\s*to\s*finish|圣坛传送门|神殿传送门|portal del santuario|el legendario/i.test(mHead) ||
          (hasShrineOpt && hasStraightOtOpt)
        );
        var hasLeaveOpt = sanctTxts.some(function (x) { return /\bleave\b|end\s*run|retreat|exit\s*sanctuary|salir|terminar|离开|退出/i.test(x); });
        var hasOtOpt = sanctTxts.some(function (x) { return /overtime|direct|直接加时|directo|加时赛|prórroga|prorroga/i.test(x); });
        if (sanctList.length === 2 && (isSanctPath || (hasLeaveOpt && hasOtOpt))) {
          var otIdx0 = sanctTxts.findIndex(function (x) { return /overtime|direct|直接加时|directo|加时赛|prórroga|prorroga/i.test(x); });
          var wantOtNow = !!settings.enterOvertime && settings.goalMode !== 'speedrun';
          var shIdx0 = sanctTxts.findIndex(function (x) { return /classic\s*path|\bshrine\b|sanctuary|the\s*fight\s*against/i.test(x) && !/straight\s*to\s*overtime|fast\s*path/i.test(x); });
          var sPick = isSanctPath ? (shIdx0 >= 0 ? shIdx0 : 0) : (wantOtNow ? (otIdx0 >= 0 ? otIdx0 : 0) : (otIdx0 === 0 ? 1 : 0));
          var startsOt = !isSanctPath && wantOtNow;
          pbToastOnce('sanctChoice', 5000, '🏛 Shrine: ' + (isSanctPath ? 'Entering Shrine / Legendary' : (wantOtNow ? 'Entering Overtime' : 'Leaving Sanctuary')), '#7ec8ff');
          try { sanctList[sPick].click(); } catch (e) {}
          if (startsOt) setTimeout(function () { confirmOtPrompt(30); }, 350);
          return;
        }
        var isOtTierModal = mList.length >= 2 && !hasLeaveOpt &&
          /overtime|prórroga|prorroga|加时|escalation|intensity|tier\s*select|next\s*tier/i.test(mHead);
        if (isOtTierModal) {
          var otMode = settings.overtimeTierMode === 'hard' ? 'hard' : 'soft';
          var otPick = pickOvertimeTierIndex(mList, otMode);
          pbToastOnce('otTier', 4000, '🔥 Overtime tier (' + otMode + ' first): #' + (otPick + 1), otMode === 'hard' ? '#ff6b6b' : '#3fd769');
          try { mList[otPick].click(); } catch (e) {}
          return;
        }
        // v2.13.0: Between-Zones Choice with Shiny priority
        var isZoneChoice = mList.length >= 2 &&
          /choose.*(?:next\s*)?zone|select.*(?:next\s*)?zone|next\s*zone|zone\s*(?:select|choice|fork|path)|destination|elige.*zona|siguiente\s*zona|选择.*区域|下一.*区域/i.test(mHead);
        if (isZoneChoice) {
          var zMode = settings.zoneChoiceMode || 'smart';
          if (zMode === 'manual') return;
          var wantShZ = zMode === 'shiny' || settings.zonePreferShiny !== false;
          var bestZ = 0, bestZS = -1e9;
          for (var zi = 0; zi < mList.length; zi++) {
            var zt = (mList[zi].textContent || '').toLowerCase();
            var zs = 0;
            if (wantShZ && /\bshiny\b|✨|variocolor|闪光|色違い/i.test(zt)) zs += (zMode === 'shiny' ? 20000 : 12000);
            if (zMode === 'fast' || (zMode === 'smart' && settings.goalMode === 'speedrun')) {
              if (/\bxp\b|\bexp\b|speed|damage|crit|fast|quick|bill|ditto/i.test(zt)) zs += 2600;
              if (/curse|difficulty|enemy\s*(?:hp|dmg|damage)|brutal|hazard/i.test(zt)) zs -= 2400;
            } else if (zMode === 'safe') {
              if (/\bheal\b|berry|calm|safe|mild|soft|easy/i.test(zt)) zs += 3200;
              if (/curse|difficulty|enemy\s*(?:hp|dmg|damage)|brutal|hazard/i.test(zt)) zs -= 4500;
            } else if (zMode === 'risky') {
              if (/curse|difficulty|elite|alpha|brutal|reward/i.test(zt)) zs += 3200;
            } else {
              if (/stardust|\bdust\b/i.test(zt)) zs += 3200;
              if (/gold|coin|\bluck\b|chest|great\s*ball|loot|shop|ditto/i.test(zt)) zs += 2200;
            }
            if (zs > bestZS) { bestZS = zs; bestZ = zi; }
          }
          pbToastOnce('zoneChoice', 4000, '🗺️ Next Zone (' + zMode + '): #' + (bestZ + 1), '#58a6ff');
          try { mList[bestZ].click(); } catch (e) {}
          return;
        }
        // v2.13.0: Sequential 1 -> 2 -> 3 -> 4 Random Pokémon Map Encounter
        if (mList.length === 4 && mList.every(function (b, idx) { return new RegExp('(?:^|[\\s\\[(<])' + (idx + 1) + '(?:$|[\\s\\])>.:])').test((b.textContent || '').trim()); })) {
          var sStep = modal.__pbSeqStep || 0;
          if (sStep < 4) {
            modal.__pbSeqStep = sStep + 1;
            try { mList[sStep].click(); } catch (e) {}
            pbToastOnce('seq' + sStep, 1200, '🐾 Encounter sequence: ' + (sStep + 1) + '/4', '#56d364');
            return;
          }
        }
      } catch (e) {}
      pickRetry++;
      var pref = Math.min(4, Math.max(1, Math.round(+settings.interactPick || 1))) - 1;
      var qualityCapable = !!modal.querySelector('.cards .card.offer, .cards .card.mini');
      var target = 0;
      if (settings.pickMode === 'quality' && qualityCapable) {
        // v2.5.0 New moves first: pick non-rarity .offer cards ("Move/Movimiento") until move slots are full,
        // then naturally resume rarity-based picking.
        var moveIdx = -1;
        if (settings.skillFirst) {
          for (var sq = 0; sq < cards.length; sq++) {
            var sc = cards[sq];
            if (!sc.classList.contains('offer') || cardFull(sc)) continue;
            var sr = null;
            try { sr = sc.querySelector('.top .rar'); } catch (e) {}
            var st = sr ? (sr.textContent || '').trim() : '';
            if (st && rarityTier(st) == null) { moveIdx = sq; break; }
          }
        }
        if (moveIdx >= 0) {
          target = moveIdx;
          if (pickRetry === 1) pbToastOnce('skillFirst' + Math.floor(performance.now() / 5000), 1800, '🎯 New move first: picking new move (open slot)', '#3a8cff');
        } else {
          var bestScore = -Infinity, ties = [];
          var fullCount = 0, scoreCount = 0;
          for (var q = 0; q < cards.length; q++) {
            var card = cards[q];
            var isOffer = card.classList.contains('offer');
            var isMini = card.classList.contains('mini');
            if (!isOffer && !isMini) continue; // Skip non-rarity cards (fusion/pact)
            if (cardFull(card)) { fullCount++; continue; }   // Skip maxed cards
            var tier = null;
            if (isOffer) {
              var rarEl = null;
              try { rarEl = card.querySelector('.top .rar'); } catch (e) {}
              tier = rarityTier(rarEl ? rarEl.textContent : '');
              if (tier == null) { // Fallback: scan all of .top
                var topEl = null;
                try { topEl = card.querySelector('.top'); } catch (e) {}
                tier = rarityTier(topEl ? topEl.textContent : '');
              }
            } else { // mini card: --rc: var(--rN) -> N is tier (r0 Common ... r4 Legendary)
              var rc = card.style.getPropertyValue('--rc') || '';
              var mRC = rc.match(/--r(\d)/);
              tier = mRC ? (+mRC[1] + 1) : null;
            }
            if (tier == null) tier = 0;
            // Priority hierarchy: Plan (20000) > Favorite (10000) > Priority Stat (4500) > Rarity (tier * 100); Curse (-2000 unless allowed).
            var bonus = 0;
            var cardTxt = card.textContent || '';
            if (settings.usePlan) {
              var favBadge = null, planBadge = null, plannedLine = null;
              try { favBadge = card.querySelector('.bp-badge.fav'); } catch (e) {}
              try { planBadge = card.querySelector('.bp-badge:not(.fav)'); } catch (e) {}
              try { plannedLine = card.querySelector('.fh-line.planned'); } catch (e) {}
              if (card.classList.contains('bp-on') || planBadge || plannedLine) bonus = planRarityBonus(100, 20000);
              if (favBadge) bonus = Math.max(bonus, 10000) + 500; // Favorites also win ties among planned cards
            }
            if (prioTextMatch(cardTxt)) bonus += 4500;
            bonus += goalBonusText(cardTxt);
            if (!curseAllowed() && CURSE_TEXT_RE.test(cardTxt)) bonus -= 2000;
            var score = tier * 100 + bonus;
            scoreCount++;
            if (score > bestScore) { bestScore = score; ties = [q]; }
            else if (score === bestScore) ties.push(q);
          }
          if (scoreCount === 0 && fullCount > 0) {
            // All options maxed -> press Esc to dismiss
            fire(KEY.esc, 'keydown'); fire(KEY.esc, 'keyup');
            pickRetry = 0;
            return;
          }
          target = ties.length ? (pref < ties.length ? ties[pref] : ties[0]) : 0;
        }
      } else {
        // Generic / Ditto / non-rarity cards: score by Plan > Fav > Priority Stat, skipping maxed cards
        var gBest = -Infinity, gIdx = -1, gFull = 0;
        for (var gq = 0; gq < cards.length; gq++) {
          var gc = cards[gq];
          if (cardFull(gc)) { gFull++; continue; }
          var gTxt = gc.textContent || '';
          var gScore = 0;
          if (settings.usePlan) {
            if (gc.classList.contains('bp-on') || gc.querySelector('.bp-badge:not(.fav), .fh-line.planned')) gScore += planRarityBonus(100, 20000);
            if (gc.querySelector('.bp-badge.fav')) gScore = Math.max(gScore, 10000) + 500;
          }
          if (prioTextMatch(gTxt)) gScore += 4500;
          gScore += goalBonusText(gTxt);
          if (!curseAllowed() && CURSE_TEXT_RE.test(gTxt)) gScore -= 2000;
          if (gScore > gBest) { gBest = gScore; gIdx = gq; }
        }
        if (gIdx < 0 && gFull > 0) {
          fire(KEY.esc, 'keydown'); fire(KEY.esc, 'keyup');
          pickRetry = 0;
          return;
        }
        target = gBest > 0 ? gIdx : Math.min(cards.length - 1, pref);
      }
      // Mini cards have no digit hotkey -> click directly; offer cards prefer digit hotkey
      var useKey = !!cards[target].querySelector('.key');
      if (pickRetry === 1) {
        if (useKey) fireDigit(target + 1);
        else { try { cards[target].click(); } catch (e) {} }
        // Pick toast: rarity + card name colored by --rc
        var pickCard = cards[target];
        var pickRar = pickCard.querySelector('.top .rar') || pickCard.querySelector('.top .kind');
        var pickName = pickCard.querySelector('.bd h3');
        var pickColor = pickCard.style.getPropertyValue('--rc') || '#3fd769';
        var rcTier = (pickColor.match(/--r(\d)/) || [])[1];
        var rarName = pickRar ? pickRar.textContent : (rcTier ? ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary'][+rcTier] || '' : '');
        pbToastOnce('pick' + Math.floor(performance.now() / 1000), 900,
          'Auto-pick: ' + (rarName || 'Reward') + ' · ' + (pickName ? pickName.textContent : 'Unknown'), pickColor.trim());
      } else if (pickRetry === 2 || pickRetry === 3) {
        try { if (cards[target] && cards[target].click) cards[target].click(); } catch (e) {}
      } else if (pickRetry >= 4) {
        fire(KEY.esc, 'keydown'); fire(KEY.esc, 'keyup'); // Final fallback: Esc
        pickRetry = 0;
        // Unpickable E modal -> double E backoff up to 60s
        var nb = interactBackoff ? interactBackoff * 2 : 3000;
        if (nb > 60000) nb = 60000;
        if (nb !== interactBackoff) console.log('[PokéBonk AFK] E modal stuck, backing off interact interval to', Math.round((num(settings.interactEvery, 1500) + nb) / 100) / 10 + 's');
        interactBackoff = nb;
        lastBackoffAt = performance.now();
      }
      return;
    }
    pickRetry = 0;

    // 2) Pause modal -> click "Continue" (multilingual text match; safer than Esc)
    if (settings.autoUnpause) {
      var resume = findResumeButton(modal);
      if (resume) {
        pbToastOnce('resume', 5000, '▶ Pause detected, auto-resuming', '#3fd769');
        try { resume.click(); } catch (e) {}
        return;
      }
    }

    // 3) End-of-run summary (defeat/victory) -> diagnose Win/Loss streak & click "Play Again"
    try {
      var smEl = document.querySelector('.sm-modal');
      if (smEl && smEl.offsetParent !== null) diagnoseSummaryOutcome(smEl);
    } catch (e) {}
    if (settings.autoRestart) {
      var rb = findRestartButton();
      if (rb) {
        pbToastOnce('restart', 5000, '↺ Run finished, auto-restarting', '#ffd23f');
        try { rb.click(); } catch (e) {}
      }
    }

    // 4) Disconnect overlay (.loading button) -> auto-click Retry
    if (settings.autoReconnect) {
      var lbtns = null;
      try { lbtns = document.querySelectorAll('.loading button'); } catch (e) {}
      if (lbtns) {
        for (var k = 0; k < lbtns.length; k++) {
          var lt = (lbtns[k].textContent || '').trim().toLowerCase();
          if (lt.indexOf('重试') !== -1 || lt.indexOf('reintentar') !== -1 || lt.indexOf('retry') !== -1 || lt.indexOf('reconnect') !== -1) {
            try { lbtns[k].click(); } catch (e) {}
            break;
          }
        }
      }
    }
  }

  function tick(now) {
    if (!settings.enabled) return;
    now = now || performance.now();
    if (now - lastTick < 40) return;
    lastTick = now;

    // ---- Manual override: yield all synthetic keys while the user holds WASD / Space / Shift ----
    if (manualOverride()) {
      updateStatus();
      return;
    }

    // ---- Auto-navigation detection: check enabled interactables in priority order ----
    var navActive = false, navDir = null, navText = '';
    // v2.7.6 bossAt3: when zone countdown <= bossAtMin, prioritize Guardian / summon altar label
    try {
      if (settings.bossAt3 && !hudVisible('.bossbar')) {
        var tm = (/(\d+):(\d\d)/.exec(hudText('.timer')) || []);
        var secs = tm.length ? (+tm[1] * 60 + +tm[2]) : 9999;
        var isSrMode = settings.goalMode === 'speedrun';
        var bossMinCfg = isSrMode ? 10 : num(settings.bossAtMin, 4);
        var bossRemainSec = bossMinCfg >= 10 ? 9999 : Math.max(0, bossMinCfg * 60);
        if (secs > 0 && secs <= bossRemainSec) {
          var gl = document.querySelectorAll('.wlabel');
          var guard = null, gd = 1e9, gcx = window.innerWidth / 2, gcy = window.innerHeight / 2;
          for (var gi = 0; gi < gl.length; gi++) {
            var gtx = gl[gi].textContent || '';
            if (!/守护者|召唤|挑战|Dominante|guardian|summon|desafío/i.test(gtx)) continue;
            if (gl[gi].style.display === 'none') continue;
            var gx = parseFloat(gl[gi].style.left), gy = parseFloat(gl[gi].style.top);
            if (!isFinite(gx) || !isFinite(gy)) continue;
            var gdd = Math.hypot(gx - gcx, gy - gcy);
            if (gdd < gd) { gd = gdd; guard = { x: gx, y: gy, text: gtx.replace(/\s+/g, ' ').slice(0, 24) }; }
          }
          if (guard) { navTarget = guard; lastNavSeen = now; }
        }
      }
    } catch (e) {}
    if (settings.navMode === 'safe') {
      try {
        var cx = window.innerWidth / 2, cy = window.innerHeight / 2;
        var labels = document.querySelectorAll('.wlabel');
        // Iterate enabled navOrder types; pick the closest visible label of the highest-priority type
        var order = settings.navOrder || [];
        var items = settings.navItems || {};
        for (var oi = 0; oi < order.length; oi++) {
          var key = order[oi];
          if (!items[key]) continue;
          var def = NAV_DEFS_BY_KEY[key];
          if (!def) continue;
          var best = null, bestD = 1e9;
          for (var li = 0; li < labels.length; li++) {
            var lb = labels[li];
            if (lb.style.display === 'none') continue;
            var op = parseFloat(lb.style.opacity);
            if (isFinite(op) && op < 0.15) continue;
            if (!navLabelMatch(lb, def)) continue;
            var lx = parseFloat(lb.style.left), ly = parseFloat(lb.style.top);
            if (!isFinite(lx) || !isFinite(ly)) continue;
            var d = Math.hypot(lx - cx, ly - cy);
            if (d < bestD) { bestD = d; best = { x: lx, y: ly, text: navTargetText(lb, def) }; }
          }
          if (best) { navTarget = best; lastNavSeen = now; break; } // Higher priority wins
        }
        if (navTarget && now - lastNavSeen > 1200) navTarget = null; // Resume circling 1.2s after label disappears
        // Fallback: track any visible free interactable (skip paid ₽ spots)
        if (!navTarget && settings.navAll) {
          var bd = null, bdD = 1e9;
          for (var bj = 0; bj < labels.length; bj++) {
            var bl = labels[bj];
            if (bl.style.display === 'none') continue;
            var bop = parseFloat(bl.style.opacity);
            if (isFinite(bop) && bop < 0.15) continue;
            var btx = bl.textContent || '';
            if (btx.indexOf('₽') !== -1) continue; // Skip slots / paid chests
            var bx = parseFloat(bl.style.left), by = parseFloat(bl.style.top);
            if (!isFinite(bx) || !isFinite(by)) continue;
            var bdd = Math.hypot(bx - cx, by - cy);
            if (bdd < bdD) { bdD = bdd; bd = { x: bx, y: by, text: btx.replace(/\s+/g, ' ').slice(0, 24) }; }
          }
          if (bd) { navTarget = bd; lastNavSeen = now; }
        }
      } catch (e) {}
      navActive = !!navTarget;
      if (navActive) {
        var dx = navTarget.x - cx, dy = navTarget.y - cy;
        var dead = 44; // Screen pixel deadzone
        var dCenter = Math.hypot(dx, dy);
        // Blacklist: ignore abandoned positions (within 60px) for 20s to avoid arrival loops
        for (var bl2 = navBlacklist.length - 1; bl2 >= 0; bl2--) {
          if (now - navBlacklist[bl2].at > 20000) { navBlacklist.splice(bl2, 1); continue; } // Expire after 20s
          if (Math.hypot(navTarget.x - navBlacklist[bl2].x, navTarget.y - navBlacklist[bl2].y) < 60) {
            navTarget = null;
            break;
          }
        }
      }
      navActive = !!navTarget;
      if (navActive) {
        var dx = navTarget.x - cx, dy = navTarget.y - cy;
        var dead = 44; // Screen pixel deadzone
        var dCenter = Math.hypot(dx, dy);
        if (dCenter < 70) {
          // Arrived (label near screen center): stand still and let E interact
          navDir = null;
          if (!navArrivedAt) navArrivedAt = now;
          if (now - navArrivedAt > 6000) { // Timeout after 6s -> blacklist and abandon
            navBlacklist.push({ x: navTarget.x, y: navTarget.y, at: now });
            navTarget = null;
          }
        } else {
          navArrivedAt = 0;
          navDir = {
            a: dx < -dead, d: dx > dead,
            w: dy < -dead, s: dy > dead
          };
        }
        if (navTarget !== null && !navWasActive) pbToastOnce('nav', 3000, '🧭 Interactable spotted, navigating to: ' + navTarget.text, '#36c96a');
      } else {
        navArrivedAt = 0;
        if (navWasActive) pbToastOnce('navDone', 3000, '🧭 Interaction done, resuming circling', '#3fd769');
      }
      navWasActive = navActive;
    } else {
      navTarget = null; navWasActive = false;
    }
    navActiveState = navActive;
    navTextState = navActive && navTarget ? navTarget.text : '';

    // ---- Map Pin Tracking (highest priority): .compass.mkpin placed by user on Tab map ----
    pinActive = false; pinDir = null; pinDist = ''; pinKind = '';
    try {
      var pins = document.querySelectorAll('.compass.mkpin');
      for (var pi = 0; pi < pins.length; pi++) {
        var pin = pins[pi];
        if (pin.style.display === 'none') continue;
        var ptip = pin.querySelector('.cp-tip');
        var prot = parseFloat((ptip && ptip.style.transform || '').replace('rotate(', '').replace('rad)', ''));
        if (!isFinite(prot)) continue;
        pinKind = pin.dataset.k || 'Pin';
        var pdEl = pin.querySelector('.cp-d');
        pinDist = (pdEl && pdEl.textContent || '').trim();
        pinDir = dirFromAngle((prot - Math.PI / 2) * 180 / Math.PI);
        pinActive = true;
        break;
      }
    } catch (e) {}
    if (pinActive && !wasPinActive) pbToastOnce('pinEnter', 3000, '📍 Heading to map pin: ' + (pinKind || 'Target') + (pinDist ? ' (' + pinDist + ')' : ''), '#ffd23a');
    if (!pinActive && wasPinActive) pbToastOnce('pinExit', 3000, '📍 Reached map pin, resuming circling', '#ffd23a');
    wasPinActive = pinActive;

    // ---- Capture Chase Detection ----
    //   Compass capture color (#5af0ff) = weakened wild Pokémon awaiting Poké Ball throw.
    var catchDirActive = false, catchSource = '';
    try {
      var comp = document.querySelector('.compass');
      if (comp && comp.style.display !== 'none' &&
          typeof comp.dataset.k === 'string' &&
          comp.dataset.k.lastIndexOf(CATCH_COLOR) === comp.dataset.k.length - CATCH_COLOR.length) {
        compassVisibleStreak++; // Require 2 consecutive visible ticks to filter single-frame glitches
        if (compassVisibleStreak >= 2) {
          var tip = comp.querySelector('.cp-tip');
          var rot = parseFloat((tip && tip.style.transform || '').replace('rotate(', '').replace('rad)', ''));
          if (isFinite(rot)) {
            var dir = dirFromAngle((rot - Math.PI / 2) * 180 / Math.PI);
            var dEl = comp.querySelector('.cp-d');
            catchDir = dir; catchDist = (dEl ? dEl.textContent : '').trim();
            catchDirActive = true; catchSource = 'compass';
            lastCatchSeen = now;
          }
        }
      } else {
        compassVisibleStreak = 0;
      }
    } catch (e) {}
    if (!catchDirActive && settings.catchPriority) { // Fallback check
      var mmR = mmFindCapture();
      if (mmR) {
        catchDir = dirFromAngle(mmR.deg);
        catchDist = mmR.dist + 'm';
        catchDirActive = true; catchSource = 'mm';
        lastCatchSeen = now;
      }
    }
    // Pause attacks only during compass chase (already weakened) to avoid killing other mobs
    catchMode = settings.catchPriority && catchDirActive;
    if (catchMode) {
      // Save last direction & remaining distance for continuation after compass hides
      catchMemory = { dir: catchDir, distLeft: parseMeters(catchDist), at: now };
    } else if (catchMemory && settings.catchPriority && now - catchMemory.at < 10000 && catchMemory.distLeft > 2) {
      // Compass vanished (target entered viewport): continue along last bearing for up to 10s
      var movedM = (now - catchMemory.at) / 1000 * 6; // Estimated movement speed 6 m/s
      if (movedM < catchMemory.distLeft) {
        catchDir = catchMemory.dir;
        catchDist = Math.max(1, Math.round(catchMemory.distLeft - movedM)) + 'm (cont.)';
        catchMode = true;
        catchSource = 'memory';
        pbToastOnce('catchMemory', 4000, '🎯 Compass hidden, continuing chase (' + catchDist + ')', '#36c96a');
      } else {
        catchMemory = null; // Distance covered without catching -> give up
      }
    } else if (catchMemory && (now - catchMemory.at >= 10000)) {
      catchMemory = null; // 10s timeout -> give up
    }
    if (catchMode && !wasCatchMode) pbToastOnce('catchEnter', 3000, '🎯 Catchable target spotted, chasing' + (catchDist ? ' (' + catchDist + ')' : '') + (catchSource === 'mm' ? ' · attacking to weaken' : ''), '#36c96a');
    if (!catchMode && wasCatchMode) pbToastOnce('catchExit', 3000, 'Capture finished, resuming circling', '#3fd769');
    wasCatchMode = catchMode;


    var seq = settings.dir === 'ccw' ? SEQ_CCW : SEQ_CW;
    var basePhaseMs = Math.max(80, num(settings.phaseMs, 1000));
    var springActive = settings.circleMode === 'spring';

    // ---- Spring Circling: weighted phase drift (2.5x along drift axis, 0.4x opposite) + wall-hit rotation ----
    var DRIFT_AXES = ['n', 'e', 's', 'w'];
    var DRIFT_NAMES = { n: 'Up', e: 'Right', s: 'Down', w: 'Left' };
    if (springActive) {
      if (now - lastDriftChange > DRIFT_PERIOD) {
        driftIdx = (driftIdx + 1) % 4;
        lastDriftChange = now;
        wallHits = 0;
      }
      if (now - lastWallCheck > 800) {
        lastWallCheck = now;
        // 3s cooldown after turning before checking for wall hits again
        if (now - lastDriftChange > 3000) {
          var sum = mmChecksum();
          if (sum >= 0) {
            if (sum === lastChecksum) wallHits++; else wallHits = 0;
            lastChecksum = sum;
            if (wallHits >= 3) { // 3 consecutive static samples (2.4s) -> wall hit
              driftIdx = (driftIdx + 1) % 4;
              wallHits = 0;
              lastDriftChange = now;
              pbToastOnce('wall' + driftIdx + Math.floor(now / 30000), 8000, '🧱 Wall detected, spring drift turned ' + DRIFT_NAMES[DRIFT_AXES[driftIdx]], '#a35cff');
            }
          }
        }
      }
      // Freeze phase progression while pin / catch / nav overrides movement
      if (pinActive || catchMode || navActive) lastPhaseAt = now;
      else if (now - lastPhaseAt >= curPhaseDur) {
        lastPhaseAt += curPhaseDur;
        springPhase = (springPhase + 1) % 8;
        curPhaseDur = basePhaseMs * phaseWeight(springPhase, DRIFT_AXES[driftIdx], settings.dir === 'ccw');
      }
    }
    var phase = springActive ? springPhase : Math.floor((now - startedAt) / basePhaseMs) % seq.length;
    var phaseMs = springActive ? curPhaseDur : basePhaseMs;

    // ---- v2.7.6 Deep Decisions: reuse 3s cached save snapshot + live HUD each tick ----
    var deep = { g: null, a: null, flee: false, fleeDir: null, huntDir: null, ultOk: false, formOk: false, hpR: 1, bossOn: false, bossDir: null, bossRush: false };
    try {
      deep.g = readGameSave(now);
      // v2.8.2 Save freshness: stale (>30s old) or out-of-bounds (>160m) saves are treated as invalid for save-based nav
      deep.saveFresh = !!(deep.g && deep.g.saveAt && (Date.now() - deep.g.saveAt < 30000) && deep.g.pos &&
        Math.hypot(deep.g.pos[0], deep.g.pos[1]) < 160);
      deep.a = analyzeSave(deep.g, now);
      var hpTxt = hudText('.bar.hpbar b');
      var hpNow = parseFloat(hpTxt);
      var hpMax = deep.g && deep.g.maxHp ? deep.g.maxHp : 0;
      deep.hpR = (hpNow > 0 && hpMax > 0) ? (hpNow / hpMax) : (deep.g && deep.g.hp != null ? deep.g.hp : 1);
      deep.bossOn = hudVisible('.bossbar');
      var fleeAt = (deep.bossOn ? Math.max(num(settings.fleeHp, 30), 45) : num(settings.fleeHp, 30)) / 100;
      deep.flee = !!(settings.smartFlee && deep.saveFresh && hpNow > 0 && deep.hpR < fleeAt && deep.a.near10 > 0);
      if (deep.flee) {
        if (deep.a.heal) deep.fleeDir = worldToKeys(deep.g, deep.a.heal.x, deep.a.heal.z, now);
        else deep.fleeDir = worldToKeys(deep.g, deep.g.pos[0] * 2, deep.g.pos[1] * 2, now);
      }
      // v2.8.0 Boss Rush: when zone countdown <= bossAtMin (live .timer) or final stage, head to boss coordinates
      var ztm = /(\d+):(\d\d)/.exec(hudText('.timer'));
      var zRemain = ztm ? (+ztm[1] * 60 + +ztm[2]) : 9999;
      var zStage = deep.g && deep.g.stageTime != null ? deep.g.stageTime : -1;
      var zFinal = (function(){ try { return /3\s*\/\s*3/.test(hudText('.ht-zone')); } catch(e){ return false; } })();
      var isSrMode2 = settings.goalMode === 'speedrun';
      var bossMin2 = isSrMode2 ? 10 : num(settings.bossAtMin, 4);
      var bossRemain2 = bossMin2 >= 10 ? 9999 : Math.max(0, bossMin2 * 60);
      var bossStage2 = bossMin2 >= 10 ? 0 : Math.max(0, 600 - bossMin2 * 60);
      var zTimeUp = (zRemain > 0 && zRemain <= bossRemain2) || (zStage >= 0 && zStage >= bossStage2);
      // v2.10.0 Boss Burst Alignment: hold Ult/Mega ONLY while actively planning to summon Boss until Boss dies
      var bossSummonPlanned = !!(settings.bossBurstAlign !== false && settings.bossAt3 && deep.g && deep.g.bossItem && !deep.g.bossItem.used && !deep.bossOn && !zFinal && zTimeUp);
      var ultP = hudNum('.ult-ring', '--p', -1);
      var ultReady = ultP < 0 ? !!(deep.g && deep.g.ultCharge >= 1) : (ultP >= 99 || ultP >= 0.99);
      var inRiftField2 = !!(deep.g && (deep.g.inRift || deep.g.riftActive));
      var genUltOk = !!(ultReady && (deep.a.near10 >= num(settings.ultMin, 12) || (deep.hpR < 0.3 && deep.a.near10 >= 5)));
      var bossRiftUltNow = !!(settings.bossRiftUltSpam !== false && (deep.bossOn || (inRiftField2 && deep.a.near10 >= 1)));
      deep.ultOk = bossRiftUltNow ? ultReady : (deep.bossOn ? ultReady : (bossSummonPlanned ? (deep.hpR < 0.35 && genUltOk) : genUltOk));
      var fmP = hudNum('.fm-ring', '--p', 0);
      var fmReady = hudVisible('.formm') && (fmP >= 99 || fmP >= 0.99 || (deep.g && deep.g.formsCharges > 0));
      var fmMode = settings.formMode || 'smart';
      var fmLate = (deep.g && deep.g.stageTime >= 540) || (deep.a && deep.a.near10 >= 20) || (deep.hpR < 0.45 && deep.a && deep.a.near10 >= 4);
      var holdFm = bossSummonPlanned && deep.hpR >= 0.45 && fmMode !== 'always';
      deep.formOk = !!(fmReady && !holdFm && (deep.bossOn || fmMode === 'always' || (fmMode === 'smart' && fmLate)));
      deep.huntDir = (settings.hunt && deep.saveFresh && deep.a.hunt) ? worldToKeys(deep.g, deep.a.hunt.x, deep.a.hunt.z, now) : null;
      // v2.7.7 Smart Catch: when HUD compass is silent, chase active capture target from save
      deep.catchDir = (!catchMode && settings.smartCatch && deep.saveFresh && deep.a.catchWorthy)
        ? worldToKeys(deep.g, deep.a.catchWorthy.x, deep.a.catchWorthy.z, now) : null;
      // v2.7.7 Smart Pickup: chase highest-value pickup from save (works off-screen); coins boosted when low on gold
      deep.pickDir = (settings.smartPick && deep.saveFresh && deep.a.pick && deep.a.pick.d2 > 25)
        ? worldToKeys(deep.g, deep.a.pick.x, deep.a.pick.z, now) : null;
      // v2.8.4 Fix: boss coordinates are static per stage, so don't gate on saveFresh; check bossItem.used instead.
      deep.bossRush = !!(settings.bossRush && deep.g.bossItem && !deep.g.bossItem.used && (deep.bossOn || zTimeUp || zFinal));
      if (deep.bossRush) deep.bossDir = worldToKeys(deep.g, deep.g.bossItem.x, deep.g.bossItem.z, now);
    } catch (e) {}

    // v2.8.1 Stuck breakout detection (save pos displacement) — independent of minimap checksum
    try {
      if (settings.edgeEscape && deep.saveFresh && !deep.bossOn && !catchMode && !pinActive && now - escAt >= 1500) {
        var moved = escPos ? Math.hypot(deep.g.pos[0] - escPos[0], deep.g.pos[1] - escPos[1]) : 99;
        escAt = now; escPos = deep.g.pos.slice();
        escTicks = moved < 0.6 ? escTicks + 1 : 0;
        if (escTicks >= 3) { // 3 consecutive samples (~4.5s) with barely any movement -> stuck
          var ex = deep.g.pos[0], ez = deep.g.pos[1];
          escDir = Math.abs(ex) > Math.abs(ez) ? (ex > 0 ? { a: 1 } : { d: 1 }) : (ez > 0 ? { w: 1 } : { s: 1 });
          escUntil = now + 2600; escTicks = 0;
          driftIdx = (driftIdx + 1) % 4; lastDriftChange = now; wallHits = 0;
          pbToastOnce('esc' + Math.floor(now / 20000), 6000, '🧱 Stuck breakout: heading toward center (' +
            (escDir.a ? 'Left' : escDir.d ? 'Right' : escDir.w ? 'Up' : 'Down') + ')', '#ff9f43');
        }
      }
    } catch (e) {}

    var want = new Set();
    if (pinActive && pinDir) {
      // Map pin (highest priority): follow user-placed pin while keeping attacks active
      if (pinDir.w) want.add(KEY.w.code);
      if (pinDir.s) want.add(KEY.s.code);
      if (pinDir.a) want.add(KEY.a.code);
      if (pinDir.d) want.add(KEY.d.code);
    } else if (deep.flee && deep.fleeDir) {
      // v2.7.6 Low-HP flee: drop everything and move toward heal orb or away from danger
      if (deep.fleeDir.w) want.add(KEY.w.code);
      if (deep.fleeDir.s) want.add(KEY.s.code);
      if (deep.fleeDir.a) want.add(KEY.a.code);
      if (deep.fleeDir.d) want.add(KEY.d.code);
    } else if (now < escUntil && escDir) {
      // v2.8.1 Stuck breakout: move toward map center for 2.6s
      if (escDir.w) want.add(KEY.w.code); if (escDir.s) want.add(KEY.s.code);
      if (escDir.a) want.add(KEY.a.code); if (escDir.d) want.add(KEY.d.code);
    } else if (deep.bossRush && deep.bossDir) {
      // v2.8.0 Boss Rush: head to boss coordinates to summon/fight
      if (deep.bossDir.w) want.add(KEY.w.code);
      if (deep.bossDir.s) want.add(KEY.s.code);
      if (deep.bossDir.a) want.add(KEY.a.code);
      if (deep.bossDir.d) want.add(KEY.d.code);
    } else if (catchMode && catchDir) {
      // Capture chase: move toward weakened Pokémon along compass bearing
      if (catchDir.w) want.add(KEY.w.code);
      if (catchDir.s) want.add(KEY.s.code);
      if (catchDir.a) want.add(KEY.a.code);
      if (catchDir.d) want.add(KEY.d.code);
    } else if (deep.huntDir) {
      // v2.7.6 Active hunt: move toward shiny/elite/treasure Pokémon from save
      if (deep.huntDir.w) want.add(KEY.w.code);
      if (deep.huntDir.s) want.add(KEY.s.code);
      if (deep.huntDir.a) want.add(KEY.a.code);
      if (deep.huntDir.d) want.add(KEY.d.code);
    } else if (navActive) {
      // Auto-navigation: walk toward label; stand still once centered so E interacts cleanly
      if (navDir) {
        if (navDir.w) want.add(KEY.w.code);
        if (navDir.s) want.add(KEY.s.code);
        if (navDir.a) want.add(KEY.a.code);
        if (navDir.d) want.add(KEY.d.code);
      }
    } else if (deep.catchDir) {
      // v2.7.7 Smart Catch fallback: walk toward active capture target from save (keep attacking to weaken)
      if (deep.catchDir.w) want.add(KEY.w.code);
      if (deep.catchDir.s) want.add(KEY.s.code);
      if (deep.catchDir.a) want.add(KEY.a.code);
      if (deep.catchDir.d) want.add(KEY.d.code);
    } else if (deep.pickDir) {
      // v2.7.7 Smart Pickup: chase highest-value pickup from save (including off-screen)
      if (deep.pickDir.w) want.add(KEY.w.code);
      if (deep.pickDir.s) want.add(KEY.s.code);
      if (deep.pickDir.a) want.add(KEY.a.code);
      if (deep.pickDir.d) want.add(KEY.d.code);
    } else {
      seq[phase].forEach(function (d) { want.add(d.code); });
    }
    // Pause Space/Shift/R only during compass capture chase (already weakened) or low-HP flee
    var holdAttacks = (catchMode && catchSource === 'compass') || deep.flee;
    if (!holdAttacks && settings.spaceMode === 'bonk') {
      // v2.14.0 Bonk tech (B-hop & Air-Strafe): fast landing-window B-hop taps + gentle alternating strafe without Shift slide drag
      if (now - lastSpace >= 220) {
        lastSpace = now; tap(KEY.space, 55, now); want.add(KEY.space.code);
      }
      if ((want.has(KEY.w.code) || want.has(KEY.s.code)) && !want.has(KEY.a.code) && !want.has(KEY.d.code)) {
        want.add((Math.floor(now / 360) % 2 === 0) ? KEY.a.code : KEY.d.code);
      }
    } else if (!holdAttacks && settings.spaceMode === 'hold') {
      want.add(KEY.space.code);
    } else if (!holdAttacks && settings.spaceMode === 'tap' && now - lastSpace >= num(settings.spaceEvery, 400)) {
      lastSpace = now; tap(KEY.space, num(settings.spaceHold, 90), now); want.add(KEY.space.code);
    }
    if (!holdAttacks && settings.spaceMode !== 'bonk' && settings.shiftMode === 'hold') {
      want.add(KEY.shift.code);
    } else if (!holdAttacks && settings.spaceMode !== 'bonk' && settings.shiftMode === 'tap' && now - lastShift >= num(settings.shiftEvery, 2000)) {
      lastShift = now; tap(KEY.shift, num(settings.shiftHold, 150), now); want.add(KEY.shift.code);
    }
    // v2.14.0 Visual Movement Trainer Keycap Pad (WASD + Shift + Space + coaching tip)
    var mhEl = document.getElementById('pbafk-move-hud');
    if (mhEl && settings.moveHudOpen !== false) {
      var kOn = function (lbl, on, col) {
        return '<span style="display:inline-block;padding:1px 4px;margin:1px;border-radius:3px;font:700 9px/1.2 monospace;border:1px solid '
          + (on ? (col || '#38bdf8') : 'rgba(255,255,255,.15)') + ';background:'
          + (on ? 'rgba(56,189,248,.32)' : 'rgba(255,255,255,.06)') + ';color:' + (on ? '#fff' : '#7b8aa6') + '">' + lbl + '</span>';
      };
      var spOn = want.has(KEY.space.code) || (now - lastSpace < 260);
      var shOn = want.has(KEY.shift.code) || (now - lastShift < 260);
      var tipW = settings.spaceMode === 'bonk' ? '⚡ B-hop + Air-strafe (tap Space on land)'
        : settings.spaceMode === 'hold' ? '🪂 Gliding (hold Space)'
        : deep.flee ? '🛡 Fleeing low HP'
        : deep.bossRush ? '👹 Rushing Boss'
        : catchMode ? '🔴 Catching target' : '🏃 Moving';
      var mhHtml = '<div style="display:flex;align-items:center;justify-content:space-between;gap:4px">'
        + '<div>' + kOn('▲W', want.has(KEY.w.code)) + kOn('◀A', want.has(KEY.a.code)) + kOn('▼S', want.has(KEY.s.code)) + kOn('D▶', want.has(KEY.d.code)) + '</div>'
        + '<div>' + kOn('⇧', shOn, '#fbbf24') + kOn(settings.spaceMode === 'hold' ? '🪂␣' : '␣', spOn, '#4ade80') + '</div></div>'
        + '<div style="margin-top:3px;font-size:9.5px;color:#cde4ff">' + tipW + '</div>';
      if (mhEl.__html !== mhHtml) { mhEl.__html = mhHtml; mhEl.innerHTML = mhHtml; }
    }

    // v2.14.0 Auto-Use Orbs (KeyB): fire carried Orbs when crowds, Boss, or low HP
    if (settings.autoOrbs !== false && !holdAttacks && now - (window.__pbLastOrbAt || 0) > 2500) {
      var orbHud = document.querySelector('.orb-slot, .hud-orb, [class*="orb"][class*="ready"], [class*="orb-hud"]');
      var hasOrbSave = !!(deep.g && Array.isArray(deep.g.orbs) && deep.g.orbs.length > 0);
      if ((hasOrbSave || (orbHud && orbHud.offsetParent !== null)) && (deep.bossOn || deep.hpR < 0.65 || (deep.a && deep.a.near10 >= 5))) {
        window.__pbLastOrbAt = now;
        tap(KEY.b, 80, now);
        pbToastOnce('autoOrb', 3000, '🔮 Auto-Orb: pressing B', '#a855f7');
      }
    }
    // v2.14.0 Auto-Release Held Level-Ups (KeyL): cash in stacked levels before Boss or at 3+ stacked
    if (settings.autoReleaseLevels !== false && !holdAttacks && now - (window.__pbLastRelLv || 0) > 2500) {
      var heldLvEl = document.querySelector('.held-lv, [class*="hold-lv"], [class*="levels-held"]');
      var heldCount = (deep.g && deep.g.pendingLevels) ? deep.g.pendingLevels : (heldLvEl && heldLvEl.offsetParent !== null ? (parseInt(heldLvEl.textContent, 10) || 1) : 0);
      if (heldCount >= 3 || (heldCount >= 1 && (deep.bossOn || deep.bossRush))) {
        window.__pbLastRelLv = now;
        tap(KEY.l, 80, now);
        pbToastOnce('relLv', 3000, '⬆️ Released held level-ups (L)', '#4ade80');
      }
    }
    // Ultimate R: v2.7.6 Smart mode — cast only when charged and enemies within 10m >= ultMin
    if (settings.smartUlt) {
      if (!holdAttacks && settings.ultMode !== 'off' && deep.ultOk && now - lastUlt >= num(settings.ultEvery, 900)) {
        lastUlt = now; tap(KEY.r, num(settings.ultHold, 120), now); want.add(KEY.r.code);
        pbToastOnce('smartUlt', 3000, '⚡ Smart Ult: ' + (deep.a ? deep.a.near10 : 0) + ' enemies nearby, casting R', '#3aa0ff');
      }
    } else if (!holdAttacks && settings.ultMode === 'hold') {
      want.add(KEY.r.code);
    } else if (!holdAttacks && settings.ultMode === 'tap' && now - lastUlt >= num(settings.ultEvery, 900)) {
      lastUlt = now; tap(KEY.r, num(settings.ultHold, 120), now); want.add(KEY.r.code);
    }
    // Auto Mega / Max Form (F): transform based on settings.formMode
    if (settings.smartForm && !holdAttacks && deep.formOk && now - (lastForm || 0) > 4000) {
      lastForm = now;
      tap(KEY.f, 90, now); want.add(KEY.f.code);
      pbToastOnce('smartForm', 3000, '💪 Mega / Max Form: pressing F', '#ff6ab0');
    }
    // v2.7.3 Rift Automation (DOM layer):
    //  1) Save 1-2 incense; only open Fused Rift at 3 incense (.inc.fuse) via a single tap on fuse key (default X).
    //  2) When rift entrance prompt appears in .prompt, tap E rapidly to open the rift card (rc-card).
    var riftPrompt = false;
    try {
      var pEl0 = document.querySelector('#ui .prompt, .prompt');
      if (pEl0 && pEl0.style.display !== 'none') {
        var pt0 = pEl0.textContent || '';
        riftPrompt = /\[E\]\s*(Ver la|Elegir en qué|View|Inspect|Choose|Open|查看|选择).*(Grieta|grieta|Rift|rift|裂缝|裂隙)/i.test(pt0);
      }
      var incEl = document.querySelector('.inc');
      if (incEl && incEl.style.display !== 'none') {
        var pips = incEl.querySelectorAll('.inc-pips .on').length;
        // v2.7.3: Only open when 3 incense are collected and .fuse is active; save 1-2 incense
        var riftReady = pips >= 3 && incEl.classList.contains('fuse') && !riftPrompt;
        var hasRiftModal = document.querySelector('.rc-card, .rc-modal, .rl-wrap');
        if (settings.rifts && riftReady && !hasRiftModal && !inCasino && now - lastRiftUse > 21000) {
          lastRiftUse = now;
          // Read fuse key from kbd.inc-fk (default X) — single tap triggers Fused Rift
          var fkbdEl = incEl.querySelector('kbd.inc-fk') || incEl.querySelector('kbd');
          var incDef = defFromLabel(fkbdEl ? fkbdEl.textContent : '') || KEY.x;
          var incLabel = (fkbdEl ? fkbdEl.textContent : 'X').trim().toUpperCase();
          tap(incDef, 60, now);
          pbToastOnce('riftUse', 6000, '🌀 3 incense ready, pressing ' + incLabel + ' to open Fused Rift', '#ff9f43');
        }
      }
    } catch (e) {}
    if (settings.rifts && riftPrompt) {
      // Rift entrance prompt visible -> let E handler trigger it
      riftSeenAt = now;
      pbToastOnce('riftNear', 4000, '🌀 At rift entrance, pressing E to start', '#36c96a');
    }

    // Interact E: pick up / activate / catch (harmless when nothing is in range; backs off if modal gets stuck)
    // Disabled inside Casino (slot machine) to prevent burning gold
    // During capture chase: tap E every 350ms when the Poké Ball throw prompt appears
    var promptCatch = false;
    try {
      var pEl = document.querySelector('#ui .prompt, .prompt');
      if (pEl && pEl.style.display !== 'none') {
        var ptxt = pEl.textContent || '';
        promptCatch = ptxt.indexOf('投掷精灵球') !== -1 || /pok[eé]\s* ?ball/i.test(ptxt);
      }
    } catch (e) {}
    if (settings.interactMode === 'tap' && !inCasino) {
      // Halve backoff every 15s without hitting a stuck modal
      if (interactBackoff > 0 && now - lastBackoffAt > 15000) {
        interactBackoff = Math.floor(interactBackoff / 2);
        lastBackoffAt = now;
      }
      var effEvery = catchMode ? 350 : (riftPrompt ? 450 : ((navActive || pinActive || deep.bossRush) ? 500 : (Math.max(150, num(settings.interactEvery, 1500)) + interactBackoff)));
      if (!catchMode || promptCatch) {
        if (now - lastInteract >= effEvery) {
          lastInteract = now; tap(KEY.e, 60, now); want.add(KEY.e.code);
        }
      }
    }

    // Process scheduled key releases first
    for (var i = pendingRelease.length - 1; i >= 0; i--) {
      if (now >= pendingRelease[i].at) {
        var pd = pendingRelease[i].def;
        pendingRelease.splice(i, 1);
        release(pd);
      }
    }
    // Diff sync: release unwanted keys (except active taps) and press missing keys
    var releasing = new Set(pendingRelease.map(function (p) { return p.def.code; }));
    Array.from(held).forEach(function (code) {
      if (!want.has(code) && !releasing.has(code)) {
        var d = DEF_BY_CODE[code]; if (d) release(d);
      }
    });
    want.forEach(function (code) {
      if (!held.has(code)) {
        var d = DEF_BY_CODE[code]; if (d) press(d);
      }
    });

    // Periodically re-assert keydown in case the game clears its internal key set
    if (now - lastAssert > 2000) {
      lastAssert = now;
      Array.from(held).forEach(function (code) {
        var d = DEF_BY_CODE[code]; if (d) fire(d, 'keydown', false);
      });
    }

    updateStatus();
  }

  // Overlay watcher: checks pause/summary/upgrade modals every 800ms
  setInterval(function () { try { overlayWatcherTick(); } catch (e) {} }, 800);

  /* ---------------- 6. Start / Stop Controls ---------------- */
  function startAutomation() {
    if (settings.enabled) return;
    settings.enabled = true; save();
    startedAt = performance.now();
    lastTick = 0; lastSpace = 0; lastShift = 0; lastUlt = 0; pickRetry = 0; watcherRetry = 0;
    // Reset spring phase
    springPhase = 0; lastPhaseAt = performance.now(); curPhaseDur = Math.max(80, num(settings.phaseMs, 1000));
    wallHits = 0; lastChecksum = -1; lastWallCheck = 0;
    controllerTick = tick;
    try { if (settings.keepAlive) startKeepAlive(); } catch (e) {}
    setAudioSilenced(true); silenceAllMedia();
    try { syncWorker(); } catch (e) {}
    // Fallback foreground setInterval in case Web Worker is unavailable
    if (!controllerTimer) {
      controllerTimer = setInterval(function () { try { tick(); } catch (e) {} }, 50);
    }
    updateStatus();
  }
  function stopAutomation() {
    if (!settings.enabled) return;
    settings.enabled = false; save();
    controllerTick = null;
    if (controllerTimer) { clearInterval(controllerTimer); controllerTimer = null; }
    releaseAll();
    // v2.6.4: In background, keep audio pipeline alive so Chromium doesn't suspend game music; close fully in foreground.
    stopKeepAlive(true);
    setAudioSilenced(false); restoreAllMedia();
    try {
      // Dispatch synthetic pointerdown + focus so the game's audio engine resumes cleanly
      var ev = new PointerEvent('pointerdown', { bubbles: true });
      document.dispatchEvent(ev);
      window.dispatchEvent(new Event('focus'));
    } catch (e) {}
    syncWorker();
    updateStatus();
  }
  function toggleAutomation() { settings.enabled ? stopAutomation() : startAutomation(); }

  // Allow extension popup / external scripts to toggle via postMessage
  window.addEventListener('message', function (e) {
    var d = e.data;
    if (d && d.__pbafk === 'toggle') toggleAutomation();
  });

  // Hotkeys: F8 toggle AFK, F9 show/hide panel
  window.addEventListener('keydown', function (e) {
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName || '')) return;
    if (e.code === 'F8' && !e.repeat) {
      e.preventDefault(); e.stopPropagation();
      toggleAutomation();
    } else if (e.code === 'F9' && !e.repeat) {
      e.preventDefault(); e.stopPropagation();
      setPanelVisible(!settings.panelVisible);
    } else if (e.code === 'F2' && !e.repeat && panelEl) {
      e.preventDefault(); e.stopPropagation();
      var bodyEl = panelEl.querySelector('.pb-body');
      var mBtn = panelEl.querySelector('.pb-min');
      if (bodyEl) {
        var isHidden = bodyEl.style.display === 'none';
        bodyEl.style.display = isHidden ? '' : 'none';
        settings.collapsed = !isHidden; save();
        if (mBtn) mBtn.textContent = isHidden ? '—' : '+';
      }
    }
  }, true);

  // Manual override detection: real user WASD/Space/Shift presses pause bot movement/attacks
  // and auto-resume 2.5s after release (modal watcher / card picker stay active).
  var MANUAL_KEYS = { KeyW: 1, KeyA: 1, KeyS: 1, KeyD: 1, Space: 1, ShiftLeft: 1, ShiftRight: 1 };
  var manualHeld = new Set();
  var manualLastAt = -1e9; // v2.5.3: avoid false manual-override lock during first 2.5s after page load
  window.addEventListener('keydown', function (e) {
    if (!e.isTrusted || !MANUAL_KEYS[e.code]) return;
    if (manualHeld.size === 0 && settings.enabled) {
      releaseAll(); // Release bot-held keys immediately so they don't fight manual input
      pbToastOnce('manual', 5000, '✋ Manual input detected, AFK movement paused', '#ffc83a');
    }
    manualHeld.add(e.code);
    manualLastAt = performance.now();
  }, true);
  window.addEventListener('keyup', function (e) {
    if (!e.isTrusted || !MANUAL_KEYS[e.code]) return;
    manualHeld.delete(e.code);
    manualLastAt = performance.now();
  }, true);
  window.addEventListener('blur', function () { manualHeld.clear(); }, true);
  function manualOverride() {
    return manualHeld.size > 0 || (performance.now() - manualLastAt < 2500);
  }

  /* ---------------- 7. Control Panel UI ---------------- */
  var panelEl, statusEl, dotEl, toggleBtn;
  var lastStatusText = '';

  function modeText(m) { return m === 'tap' ? 'Tap' : (m === 'hold' ? 'Hold' : 'Off'); }

  function updateStatus() {
    if (!statusEl) return;
    var txt = settings.enabled
      ? (manualOverride() ? '✋ Manual override (resumes 2.5s after release)' :
        'Running · ' + (settings.dir === 'ccw' ? 'CCW' : 'CW') +
        (settings.circleMode === 'spring' ? ' · 🌀Spring(' + (DRIFT_NAMES[DRIFT_AXES[driftIdx]] || '') + ')' : ' · Circle') +
        ' · Space:' + modeText(settings.spaceMode) + ' · Shift:' + modeText(settings.shiftMode) +
        (settings.smartUlt ? ' · ⚡Smart R' : (settings.ultMode === 'off' ? '' : ' · Auto R')) +
        (settings.smartForm ? ' · 💪Smart F' : '') +
        (settings.smartFlee ? ' · 🏃Flee' : '') +
        (settings.hunt ? ' · 🎯Hunt' : '') +
        ((settings.runDifficulty && settings.runDifficulty !== 'current') ? ' · ⚔' + settings.runDifficulty : (settings.autoDifficulty ? ' · ⚔Max Diff' : '')) +
        (outcomeDiag.streakKind && outcomeDiag.count > 0 ? ' · ' + (outcomeDiag.streakKind === 'win' ? '🏆W' : '💀L') + outcomeDiag.count + (+settings.autoAdjustStreak > 0 ? '/' + settings.autoAdjustStreak : '') : '') +
        (settings.smartPick ? ' · 💎Smart Pick' : '') +
        (settings.smartCatch ? ' · 🎯Smart Catch' : '') +
        (settings.interactMode === 'off' ? '' : ' · E Loot') +
        (pinActive ? ' · 📍Pin:' + (pinKind || '') + (pinDist || '') : '') +
        (catchMode ? ' · 🎯Catch' + (catchSource === 'mm' ? '(map)' : '') + (catchDist || '') : '') +
        (navActiveState ? ' · 🧭Nav:' + navTextState : ''))
      : 'Stopped · Press F8 or click Start';
    if (txt !== lastStatusText) { lastStatusText = txt; statusEl.textContent = txt; }
    if (dotEl) dotEl.className = 'pb-dot' + (settings.enabled ? ' on' : '');
    if (toggleBtn) {
      toggleBtn.textContent = settings.enabled ? '⏹ Stop AFK' : '▶ Start AFK';
      toggleBtn.className = 'pb-toggle' + (settings.enabled ? ' on' : '');
    }
  }

  function row(labelText, control) {
    var r = document.createElement('div'); r.className = 'pb-row';
    var l = document.createElement('span'); l.textContent = labelText; l.className = 'pb-lb';
    r.appendChild(l); r.appendChild(control);
    return r;
  }
  function checkRow(labelText, key) {
    var wrap = document.createElement('label'); wrap.className = 'pb-row pb-chk';
    var box = document.createElement('input'); box.type = 'checkbox';
    box.checked = !!settings[key];
    uiCtrlMap[key] = box;
    box.addEventListener('change', function () { settings[key] = box.checked; save(); });
    var span = document.createElement('span'); span.textContent = labelText;
    wrap.appendChild(box); wrap.appendChild(span);
    return wrap;
  }
  function numRow(labelText, key, min, max, step) {
    var input = document.createElement('input');
    input.type = 'number'; input.className = 'pb-num';
    input.min = min; input.max = max; input.step = step || 10;
    input.value = settings[key];
    uiCtrlMap[key] = input;
    input.addEventListener('change', function () {
      var v = +input.value; if (!isFinite(v)) v = DEFAULTS[key];
      v = Math.min(max, Math.max(min, v));
      input.value = v; settings[key] = v; save();
    });
    return row(labelText, input);
  }
  function selRow(labelText, key, opts) {
    var sel = document.createElement('select'); sel.className = 'pb-sel';
    opts.forEach(function (o) {
      var op = document.createElement('option'); op.value = o[0]; op.textContent = o[1]; sel.appendChild(op);
    });
    sel.value = String(settings[key]);
    uiCtrlMap[key] = sel;
    sel.addEventListener('change', function () {
      settings[key] = sel.value;
      if (key === 'runDifficulty') { settings.autoDifficulty = sel.value === 'highest'; outcomeDiag.count = 0; outcomeDiag.causes = []; }
      if (key === 'bossSeals') { outcomeDiag.count = 0; outcomeDiag.causes = []; }
      save(); updateStatus();
    });
    return row(labelText, sel);
  }

  function injectStyles() {
    var css = [
      '#pbafk-panel{position:fixed;z-index:2147483647;top:12px;right:12px;width:238px;',
      'font:12px/1.55 system-ui,"Segoe UI","Microsoft YaHei",sans-serif;color:#e8e8f0;',
      'background:rgba(16,16,26,.93);border:1px solid rgba(255,255,255,.16);',
      'border-radius:12px;box-shadow:0 8px 28px rgba(0,0,0,.5);user-select:none;max-width:calc(100vw - 16px)}',
      '#pbafk-panel.pb-collapsed{opacity:.5;transition:opacity .15s}',
      '#pbafk-panel.pb-collapsed:hover{opacity:.92}',
      '#pbafk-panel *{box-sizing:border-box;margin:0}',
      '.pb-head{display:flex;align-items:center;gap:7px;padding:8px 10px;cursor:move;touch-action:none;font-weight:700;font-size:12.5px}',
      '#pbafk-fab{position:fixed;bottom:calc(14px + env(safe-area-inset-bottom,0px));right:14px;z-index:2147483647;display:none;align-items:center;gap:4px;padding:4px;border-radius:999px;background:rgba(16,18,28,.92);border:1px solid rgba(110,168,255,.35);box-shadow:0 4px 16px rgba(0,0,0,.55);font:700 12px/1 system-ui,sans-serif;user-select:none;touch-action:none}',
      '#pbafk-fab button{border:none;border-radius:999px;padding:8px 11px;color:#fff;font:700 12px/1 system-ui,sans-serif;cursor:pointer;touch-action:manipulation}',
      '#pbafk-fab .pb-fab-go{background:#2fae4f}',
      '#pbafk-fab .pb-fab-go.on{background:#d64545}',
      '#pbafk-fab .pb-fab-mode{background:#3b2d5e;color:#fde68a}',
      '#pbafk-fab .pb-fab-mode.sr{background:#b45309;color:#fffbeb}',
      '#pbafk-fab .pb-fab-ui{background:#2b3552;color:#dce8ff}',
      '.pb-presets{display:grid;grid-template-columns:repeat(4,1fr);gap:4px;margin:2px 0 4px}',
      '.pb-pre{border:1px solid rgba(255,255,255,.16);border-radius:7px;background:rgba(255,255,255,.07);color:#dce4f5;font:700 10.5px/1.2 system-ui,sans-serif;padding:6px 2px;cursor:pointer;text-align:center;touch-action:manipulation}',
      '.pb-pre:active,.pb-pre.on{background:rgba(56,189,248,.28);border-color:#38bdf8;color:#fff}',
      '@media (pointer:coarse),(max-width:900px){#pbafk-fab{display:flex}#pbafk-panel{width:min(280px,calc(100vw - 16px));top:calc(8px + env(safe-area-inset-top,0px));right:8px}.pb-body{max-height:70dvh;-webkit-overflow-scrolling:touch}.pb-toggle{padding:11px;font-size:14px}.pb-sel,.pb-num{padding:6px 6px;font-size:13px}.pb-sechd{padding:9px 10px 5px;font-size:13px}.pb-pre{padding:8px 2px;font-size:11px}.pb-min{width:28px;height:26px;font-size:13px}}',
      '.pb-dot{width:9px;height:9px;border-radius:50%;background:#5a5a6a;flex:none}',
      '.pb-dot.on{background:#3fd769;box-shadow:0 0 7px #3fd769}',
      '.pb-title{flex:1;pointer-events:none}',
      '.pb-min{cursor:pointer;border:none;background:rgba(255,255,255,.08);color:#e8e8f0;',
      'width:20px;height:20px;border-radius:6px;line-height:1;font-size:12px}',
      '.pb-body{padding:2px 10px 8px;display:grid;gap:6px;max-height:calc(100vh - 120px);overflow-y:auto;overscroll-behavior:contain}',
      '.pb-sec{border-top:1px solid rgba(255,255,255,.08)}',
      '.pb-sechd{display:flex;align-items:center;justify-content:space-between;padding:7px 10px 3px;cursor:pointer;font-weight:700;font-size:12px;color:#b8b8d0;user-select:none}',
      '.pb-sechd:hover{color:#fff}',
      '.pb-arr{font-style:normal;font-size:10px}',
      '.pb-seccb{display:grid;gap:6px;padding:2px 10px 8px}',
      '.pb-toggle{width:100%;padding:8px;border:none;border-radius:8px;font-weight:800;font-size:13px;',
      'cursor:pointer;background:#2fae4f;color:#fff}',
      '.pb-toggle.on{background:#d64545}',
      '.pb-status{opacity:.72;text-align:center;font-size:11.5px}',
      '.pb-row{display:flex;align-items:center;justify-content:space-between;gap:8px}',
      '.pb-lb{opacity:.85;flex:none}',
      '.pb-sel,.pb-num{background:#22222f;color:#e8e8f0;border:1px solid rgba(255,255,255,.18);',
      'border-radius:6px;padding:3px 5px;font:12px system-ui;width:106px}',
      '.pb-num{width:78px;text-align:right}',
      '.pb-chk{cursor:pointer}',
      '.pb-chk input{accent-color:#2fae4f}',
      '.pb-navlist{display:grid;gap:3px;max-height:132px;overflow-y:auto;border:1px solid rgba(255,255,255,.14);border-radius:6px;padding:4px;background:rgba(0,0,0,.25)}',
      '.pb-navrow{display:flex;align-items:center;gap:5px;font-size:11.5px}',
      '.pb-navrow input{accent-color:#36c96a}',
      '.pb-navnm{flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.pb-navbtn{width:18px;height:16px;flex:none;border:none;border-radius:3px;background:rgba(255,255,255,.1);color:#e8e8f0;font-size:9px;cursor:pointer;padding:0;line-height:1}',
      '.pb-navbtn:hover{background:rgba(255,255,255,.22)}',
      '.pb-chips{display:grid;grid-template-columns:repeat(3,1fr);gap:3px;margin:2px 0 4px}',
      '.pb-chip{padding:3px 2px;border-radius:5px;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.06);color:#b8b8d0;font-size:10.5px;cursor:pointer;text-align:center}',
      '.pb-chip:hover{background:rgba(255,255,255,.14)}',
      '.pb-chip.on{background:#2a6040;border-color:#3fd769;color:#eafff0;font-weight:700}',
      '.pb-tip{padding:6px 10px 9px;opacity:.5;font-size:10.5px;border-top:1px solid rgba(255,255,255,.08)}'
    ].join('');
    var st = document.createElement('style');
    st.textContent = css;
    (document.head || document.documentElement).appendChild(st);
  }

  var fabEl = null, fabGoBtn = null, fabModeBtn = null, wakeLockSentinel = null;
  function syncWakeLock(active) {
    try {
      if (active) {
        if (!wakeLockSentinel && navigator.wakeLock && typeof navigator.wakeLock.request === 'function') {
          navigator.wakeLock.request('screen').then(function (s) {
            wakeLockSentinel = s;
            s.addEventListener('release', function () { if (wakeLockSentinel === s) wakeLockSentinel = null; });
          }).catch(function () {});
        }
      } else if (wakeLockSentinel) {
        wakeLockSentinel.release().catch(function () {});
        wakeLockSentinel = null;
      }
    } catch (e) {}
  }
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden && settings.enabled) syncWakeLock(true);
  });
  function syncFabUI() {
    if (!fabEl) return;
    var isTouchOrNarrow = window.matchMedia && window.matchMedia('(pointer:coarse),(max-width:900px)').matches;
    fabEl.style.display = (!settings.panelVisible || isTouchOrNarrow) ? 'flex' : 'none';
    if (fabGoBtn) {
      fabGoBtn.textContent = settings.enabled ? '⏹ AFK' : '▶ AFK';
      fabGoBtn.classList.toggle('on', !!settings.enabled);
    }
    if (fabModeBtn) {
      var isSrF = settings.goalMode === 'speedrun';
      fabModeBtn.textContent = isSrF ? '⚡ SR' : '💰 Farm';
      fabModeBtn.classList.toggle('sr', isSrF);
    }
  }
  function setPanelVisible(v) {
    settings.panelVisible = !!v; save();
    if (panelEl) panelEl.style.display = v ? '' : 'none';
    syncFabUI();
  }

  var navListEl = null;
  function renderNavList() {
    if (!navListEl) return;
    navListEl.innerHTML = '';
    var order = settings.navOrder || [];
    order.forEach(function (key) {
      var def = NAV_DEFS_BY_KEY[key];
      if (!def) return;
      var row = document.createElement('div');
      row.className = 'pb-navrow';
      var cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = !!(settings.navItems && settings.navItems[key]);
      cb.addEventListener('change', function () {
        if (!settings.navItems) settings.navItems = {};
        settings.navItems[key] = cb.checked;
        save();
      });
      var nm = document.createElement('span');
      nm.className = 'pb-navnm';
      nm.textContent = def.name;
      nm.title = 'Check to track, ▲▼ to adjust priority (higher = higher priority)';
      var up = document.createElement('button');
      up.className = 'pb-navbtn';
      up.textContent = '▲';
      up.addEventListener('click', function () { moveNav(key, -1); });
      var dn = document.createElement('button');
      dn.className = 'pb-navbtn';
      dn.textContent = '▼';
      dn.addEventListener('click', function () { moveNav(key, 1); });
      row.appendChild(cb);
      row.appendChild(nm);
      row.appendChild(up);
      row.appendChild(dn);
      navListEl.appendChild(row);
    });
  }
  function moveNav(key, dir) {
    var arr = settings.navOrder || [];
    var i = arr.indexOf(key), j = i + dir;
    if (i < 0 || j < 0 || j >= arr.length) return;
    arr.splice(i, 1);
    arr.splice(j, 0, key);
    save();
    renderNavList();
  }

  function buildPanel() {
    if (panelEl || !document.body) return;
    injectStyles();

    panelEl = document.createElement('div');
    panelEl.id = 'pbafk-panel';

    var head = document.createElement('div'); head.className = 'pb-head';
    dotEl = document.createElement('span'); dotEl.className = 'pb-dot';
    var title = document.createElement('span'); title.className = 'pb-title'; title.textContent = 'PokéBonk AFK Helper';
    var moveBtn = document.createElement('button'); moveBtn.className = 'pb-min'; moveBtn.textContent = '🏃';
    moveBtn.title = 'Show / Hide Movement Indicators';
    moveBtn.style.marginRight = '4px';
    moveBtn.style.opacity = settings.moveHudOpen !== false ? '1' : '0.45';
    var minBtn = document.createElement('button'); minBtn.className = 'pb-min'; minBtn.textContent = '—';
    minBtn.addEventListener('click', function () {
      var body = panelEl.querySelector('.pb-body');
      var collapsed = body.style.display === 'none';
      body.style.display = collapsed ? '' : 'none';
      panelEl.classList.toggle('pb-collapsed', !collapsed);
      settings.collapsed = !collapsed; save();
      minBtn.textContent = collapsed ? '—' : '+';
    });
    head.appendChild(dotEl); head.appendChild(title); head.appendChild(moveBtn); head.appendChild(minBtn);

    var body = document.createElement('div'); body.className = 'pb-body';
    if (settings.collapsed) { body.style.display = 'none'; panelEl.classList.add('pb-collapsed'); minBtn.textContent = '+'; }

    toggleBtn = document.createElement('button'); toggleBtn.className = 'pb-toggle';
    toggleBtn.addEventListener('click', toggleAutomation);

    statusEl = document.createElement('div'); statusEl.className = 'pb-status';
    var moveHudEl = document.createElement('div');
    moveHudEl.id = 'pbafk-move-hud';
    moveHudEl.style.cssText = 'margin:4px 0 6px;padding:4px 6px;border-radius:6px;background:rgba(16,26,38,.78);border:1px solid rgba(56,189,248,.3);border-left:3px solid #38bdf8;font-size:10.5px;color:#d6ecff;display:' + (settings.moveHudOpen !== false ? 'block' : 'none');
    moveHudEl.textContent = '🏃 Ready';
    moveBtn.addEventListener('click', function () {
      settings.moveHudOpen = !(settings.moveHudOpen !== false);
      moveHudEl.style.display = settings.moveHudOpen ? 'block' : 'none';
      moveBtn.style.opacity = settings.moveHudOpen ? '1' : '0.45';
      save();
    });

    body.appendChild(toggleBtn);
    body.appendChild(statusEl);
    body.appendChild(moveHudEl);

    // v2.15.0 One-Tap Mobile Quick Presets (Speedrun / Farm / Shiny / Safe AFK)
    var preRow = document.createElement('div'); preRow.className = 'pb-presets';
    var PRESETS_MOB = [
      { id: 'speedrun', lbl: '⚡ Speed', apply: function () { settings.goalMode = 'speedrun'; settings.spaceMode = 'bonk'; settings.bossRiftUltSpam = true; settings.speedrunZeroSeals = true; settings.bossRush = true; settings.enterOvertime = false; } },
      { id: 'farm', lbl: '💰 Farm', apply: function () { settings.goalMode = 'auto'; settings.spaceMode = 'bonk'; settings.smartPick = true; settings.smartUlt = true; settings.autoOrbs = true; settings.autoReleaseLevels = true; settings.fleeHp = 30; } },
      { id: 'shiny', lbl: '✨ Shiny', apply: function () { settings.goalMode = 'catch'; settings.zoneChoiceMode = 'shiny'; settings.zonePreferShiny = true; settings.hunt = true; settings.catchPriority = true; settings.smartCatch = true; } },
      { id: 'safe', lbl: '🌙 Safe', apply: function () { settings.goalMode = 'heal'; settings.smartFlee = true; settings.fleeHp = 40; settings.autoRestart = true; settings.autoReconnect = true; settings.autoUnpause = true; settings.keepAlive = true; } }
    ];
    PRESETS_MOB.forEach(function (pr) {
      var b = document.createElement('button');
      b.type = 'button'; b.className = 'pb-pre'; b.textContent = pr.lbl;
      b.addEventListener('click', function () {
        pr.apply(); save(); syncFabUI(); updateStatus();
        pbToastOnce('pre_' + pr.id, 1800, 'Preset applied: ' + pr.lbl, '#38bdf8');
      });
      preRow.appendChild(b);
    });
    body.appendChild(preRow);

    // Collapsible sections so settings don't overflow the viewport
    var GROUPS = [
      { key: 'atk', name: 'Movement & Combat', defOpen: true, build: function (b) {
        b.appendChild(selRow('Circle Mode', 'circleMode', [['spring', 'Spring Drift (Sweep)'], ['circle', 'Closed Loop']]));
        b.appendChild(selRow('Direction', 'dir', [['cw', 'Clockwise ↻'], ['ccw', 'Counter-CW ↺']]));
        b.appendChild(numRow('Step (ms)', 'phaseMs', 80, 3000, 10));
        b.appendChild(selRow('Space / Jump', 'spaceMode', [['tap', 'Tap'], ['bonk', 'Bonk tech (B-hop & Strafe)'], ['hold', 'Hold (Glide)'], ['off', 'Off']]));
        b.appendChild(numRow('Space Interval', 'spaceEvery', 100, 5000, 50));
        b.appendChild(selRow('Shift Dash', 'shiftMode', [['tap', 'Tap'], ['hold', 'Hold'], ['off', 'Off']]));
        b.appendChild(numRow('Shift Interval', 'shiftEvery', 300, 10000, 50));
        b.appendChild(selRow('Ultimate R', 'ultMode', [['tap', 'Auto Cast'], ['hold', 'Hold'], ['off', 'Off']]));
        b.appendChild(numRow('R Interval', 'ultEvery', 200, 10000, 50));
        b.appendChild(checkRow('Smart Ult (crowds only)', 'smartUlt'));
        b.appendChild(checkRow('Spam Ult (R) in Boss & Rift fights', 'bossRiftUltSpam'));
        b.appendChild(checkRow('Auto-use Orbs (B)', 'autoOrbs'));
        b.appendChild(checkRow('Auto-release held level-ups (L)', 'autoReleaseLevels'));
        b.appendChild(numRow('Ult Min Enemies', 'ultMin', 1, 60, 1));
        b.appendChild(checkRow('Auto Mega / Max Form (F)', 'smartForm'));
        b.appendChild(selRow('Mega / Form Mode', 'formMode', [['smart', 'Boss + End/Swarm'], ['boss', 'Boss only'], ['always', 'Whenever ready']]));
        b.appendChild(checkRow('Hold Ult & Mega for Boss burst', 'bossBurstAlign'));
        b.appendChild(checkRow('Low-HP Flee (save snapshot)', 'smartFlee'));
        b.appendChild(numRow('Flee HP %', 'fleeHp', 5, 80, 5));
      } },
      { key: 'inter', name: 'Interact · Catch · Nav', defOpen: true, build: function (b) {
        b.appendChild(selRow('Interact E', 'interactMode', [['tap', 'Tap'], ['off', 'Off']]));
        b.appendChild(numRow('E Interval', 'interactEvery', 150, 5000, 50));
        b.appendChild(checkRow('Prioritize catchable targets', 'catchPriority'));
        b.appendChild(checkRow('Smart Pickup (save orbs)', 'smartPick'));
        b.appendChild(checkRow('Smart Catch (save target)', 'smartCatch'));
        b.appendChild(numRow('Gold Gate (0=off)', 'goldGate', 0, 99999, 500));
        b.appendChild(selRow('Auto-Nav Spots', 'navMode', [['safe', 'On (selected below)'], ['off', 'Off']]));
        navListEl = document.createElement('div');
        navListEl.className = 'pb-navlist';
        b.appendChild(navListEl);
        renderNavList();
      } },
      { key: 'auto', name: 'Modals & Automation', defOpen: false, build: function (b) {
        b.appendChild(selRow('Modal Pick', 'pickMode', [['quality', 'Highest Rarity'], ['index', 'By Index']]));
        b.appendChild(selRow('Goal Mode', 'goalMode', [['auto', 'Auto (Default)'], ['speedrun', '⚡ Speedrun (Time Attack)'], ['heal', 'Sustain / Heal'], ['gold', 'Gold Hoarder (No Shop)'], ['catch', 'Catch & Shiny'], ['fusion', 'Fusion / XP'], ['clear', 'Boss / DPS Clear'], ['off', 'Off']]));
        b.appendChild(checkRow('Cards & Relics: Plan > Fav > Goal > Prio', 'usePlan'));
        b.appendChild(selRow('Build Plan vs Rarity', 'planWeight', [['0', 'Same rarity (tie-break)'], ['1', 'Up to 1 rarity gap'], ['2', 'Up to 2 rarity gaps'], ['3', 'Up to 3 rarity gaps'], ['always', 'Always Build Plan']]));
        var prioLb = document.createElement('div'); prioLb.className = 'pb-lb'; prioLb.style.fontSize = '11px'; prioLb.textContent = 'Priority Stats (boosted on cards & shop):';
        b.appendChild(prioLb);
        var chips = document.createElement('div'); chips.className = 'pb-chips';
        STAT_DEFS.forEach(function (sd) {
          var btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'pb-chip' + (prioList().indexOf(sd.key) !== -1 ? ' on' : '');
          btn.textContent = sd.label;
          btn.addEventListener('click', function () {
            var cur = prioList().slice();
            var idx = cur.indexOf(sd.key);
            if (idx >= 0) cur.splice(idx, 1); else cur.push(sd.key);
            settings.prioStats = cur;
            btn.classList.toggle('on', idx < 0);
            save();
          });
          chips.appendChild(btn);
        });
        b.appendChild(chips);
        b.appendChild(checkRow('Allow Difficulty / Curse cards', 'allowCurse'));
        b.appendChild(checkRow('New moves first while slots open', 'skillFirst'));
        b.appendChild(selRow('Fallback Pick #', 'interactPick', [['1', '1st'], ['2', '2nd'], ['3', '3rd'], ['4', '4th']]));
        b.appendChild(checkRow('Main menu auto-start', 'autoStart'));
        b.appendChild(selRow('Run Difficulty', 'runDifficulty', [['highest', 'Auto (Highest)'], ['normal', 'Normal'], ['hard', 'Hard'], ['nightmare', 'Nightmare'], ['current', 'Keep Current']]));
        b.appendChild(checkRow('3-Incense Fused Rift + Best Relic', 'rifts'));
        b.appendChild(selRow('Rift Affix', 'riftAffixMode', [['smart', 'Goal & Safe'], ['stars', 'Highest Stars'], ['safe', 'Safest']]));
        b.appendChild(checkRow('Auto-pick level-up cards', 'autoPick'));
        b.appendChild(checkRow('Auto-reroll junk cards', 'autoReroll'));
        b.appendChild(numRow('Keep Rerolls', 'keepReroll', 0, 5, 1));
        b.appendChild(checkRow('Auto-banish recurring junk', 'autoBanish'));
        b.appendChild(numRow('Keep Banishes', 'keepBanish', 0, 5, 1));
        b.appendChild(checkRow('Hunt shiny / elite Pokémon', 'hunt'));
        b.appendChild(checkRow('Auto stuck/edge breakout', 'edgeEscape'));
        b.appendChild(checkRow('Auto boss summon / rush', 'bossRush'));
        b.appendChild(selRow('Summon Boss At', 'bossAtMin', [['10', 'Immediately (0m wait)'], ['9', '9m left (1m wait)'], ['8', '8m left (2m wait)'], ['7', '7m left (3m wait)'], ['6', '6m left (4m wait)'], ['5', '5m left (5m wait)'], ['4', '4m left (6m wait)'], ['3', '3m left (7m wait)'], ['2', '2m left (8m wait)'], ['1', '1m left (9m wait)'], ['0', '0m left (10m wait)']]));
        b.appendChild(checkRow('Try unknown / Unown map objects', 'tryUnknown'));
        b.appendChild(selRow('Boss Seals', 'bossSeals', [['0', '0 seals'], ['1', '1 seal'], ['2', '2 seals'], ['3', '3 seals']]));
        b.appendChild(checkRow('Force 0 Boss Seals in Speedrun', 'speedrunZeroSeals'));
        b.appendChild(selRow('Psyduck NPC', 'psyduckMode', [['auto', 'Auto (Heal <75% else Calm)'], ['calm', 'Calm down (#1)'], ['heal', 'Heal (#2)'], ['skip', 'Skip / Leave (#3)'], ['manual', 'Manual']]));
        b.appendChild(selRow('Next Zone Choice', 'zoneChoiceMode', [['smart', 'Smart (Mode-aware)'], ['shiny', 'Shiny First'], ['fast', 'Fast (Speedrun)'], ['farm', 'Farm (Dust/Gold/Loot)'], ['safe', 'Safe'], ['risky', 'Risky'], ['manual', 'Manual']]));
        b.appendChild(checkRow('Prioritize Shiny zones', 'zonePreferShiny'));
        b.appendChild(selRow('Auto-Adjust Diff/Seals', 'autoAdjustStreak', [['0', 'Off'], ['1', 'After 1 run'], ['2', 'After 2 same'], ['3', 'After 3 same'], ['4', 'After 4 same'], ['5', 'After 5 same']]));
        b.appendChild(checkRow('Chase Guardian at boss time', 'bossAt3'));
        b.appendChild(checkRow('Enter Overtime after Sanctuary', 'enterOvertime'));
        b.appendChild(selRow('Overtime Tiers', 'overtimeTierMode', [['soft', 'Soft first (safest)'], ['hard', 'Hard first (max reward)']]));
        b.appendChild(checkRow('Relic: Take none on downgrade', 'relicTakeNone'));
        b.appendChild(numRow('Max Runs (0=unlimited)', 'maxRuns', 0, 999, 10));
        b.appendChild(checkRow('Auto-resume pause menu', 'autoUnpause'));
        b.appendChild(checkRow('Auto-restart after run', 'autoRestart'));
        b.appendChild(checkRow('Auto-reconnect on disconnect', 'autoReconnect'));
        b.appendChild(checkRow('Show action toast alerts', 'pickLog'));
        b.appendChild(checkRow('Background keep-alive audio', 'keepAlive'));
      } }
    ];
    var uiGroup = settings.uiGroup || {};
    GROUPS.forEach(function (g) {
      var sec = document.createElement('div'); sec.className = 'pb-sec';
      var hd = document.createElement('div'); hd.className = 'pb-sechd';
      var nm = document.createElement('span'); nm.textContent = g.name;
      var arr = document.createElement('i'); arr.className = 'pb-arr';
      hd.appendChild(nm); hd.appendChild(arr);
      var cnt = document.createElement('div'); cnt.className = 'pb-seccb';
      g.build(cnt);
      var open = uiGroup[g.key] !== undefined ? !!uiGroup[g.key] : !!g.defOpen;
      function apply() {
        cnt.style.display = open ? '' : 'none';
        arr.textContent = open ? '▾' : '▸';
      }
      hd.addEventListener('click', function () {
        open = !open;
        uiGroup[g.key] = open;
        save();
        apply();
      });
      apply();
      sec.appendChild(hd);
      sec.appendChild(cnt);
      body.appendChild(sec);
    });

    var tip = document.createElement('div'); tip.className = 'pb-tip';
    tip.textContent = 'v' + PB_AFK_VERSION + ' · F8 Start/Stop · F9 Show/Hide · F2 Collapse · pokebonk.com only';
    // v2.5.4: If settings.enabled was persisted as true from the previous session,
    // reset and invoke startAutomation() so the engine and timers initialize properly.
    if (settings.enabled) { try { settings.enabled = false; startAutomation(); } catch (e) {} }

    panelEl.appendChild(head); panelEl.appendChild(body); panelEl.appendChild(tip);
    document.body.appendChild(panelEl);

    // Floating touch-friendly pill for mobile (Android/iOS) & when panel is hidden
    fabEl = document.createElement('div');
    fabEl.id = 'pbafk-fab';
    fabGoBtn = document.createElement('button');
    fabGoBtn.type = 'button';
    fabGoBtn.className = 'pb-fab-go';
    fabGoBtn.textContent = '▶ AFK';
    fabGoBtn.addEventListener('click', function () { toggleAutomation(); syncFabUI(); syncWakeLock(settings.enabled); });
    fabModeBtn = document.createElement('button');
    fabModeBtn.type = 'button';
    fabModeBtn.className = 'pb-fab-mode';
    fabModeBtn.textContent = settings.goalMode === 'speedrun' ? '⚡ SR' : '💰 Farm';
    fabModeBtn.title = '1-Tap Toggle: Speedrun ↔ Farm';
    fabModeBtn.addEventListener('click', function () {
      var nextSr = settings.goalMode !== 'speedrun';
      settings.goalMode = nextSr ? 'speedrun' : 'auto';
      if (nextSr) { settings.spaceMode = 'bonk'; settings.speedrunZeroSeals = true; settings.enterOvertime = false; }
      save(); syncFabUI(); updateStatus();
      pbToastOnce('fabMode', 1800, nextSr ? '⚡ Switched to Speedrun mode' : '💰 Switched to Farm mode', '#fbbf24');
    });
    var fabUiBtn = document.createElement('button');
    fabUiBtn.type = 'button';
    fabUiBtn.className = 'pb-fab-ui';
    fabUiBtn.textContent = '⚙';
    fabUiBtn.title = 'Show / Hide AFK Panel';
    fabUiBtn.addEventListener('click', function () { setPanelVisible(settings.panelVisible === false); });
    fabEl.appendChild(fabGoBtn);
    fabEl.appendChild(fabModeBtn);
    fabEl.appendChild(fabUiBtn);
    document.body.appendChild(fabEl);
    // Touch-draggable floating thumb pill (drag anywhere away from PokéBonk's mobile joystick)
    var fDrag = false, fMoved = false, fOx = 0, fOy = 0;
    fabEl.addEventListener('pointerdown', function (e) {
      fDrag = true; fMoved = false;
      var r = fabEl.getBoundingClientRect();
      fOx = e.clientX - r.left; fOy = e.clientY - r.top;
    });
    window.addEventListener('pointermove', function (e) {
      if (!fDrag) return;
      var nx = Math.max(6, Math.min(window.innerWidth - fabEl.offsetWidth - 6, e.clientX - fOx));
      var ny = Math.max(6, Math.min(window.innerHeight - fabEl.offsetHeight - 6, e.clientY - fOy));
      if (Math.abs(nx - (fabEl.offsetLeft || 0)) > 6 || Math.abs(ny - (fabEl.offsetTop || 0)) > 6) fMoved = true;
      if (fMoved) {
        fabEl.style.left = nx + 'px'; fabEl.style.top = ny + 'px';
        fabEl.style.right = 'auto'; fabEl.style.bottom = 'auto';
      }
    });
    window.addEventListener('pointerup', function () {
      if (!fDrag) return;
      fDrag = false;
      if (fMoved) {
        settings.fabX = parseInt(fabEl.style.left, 10) || null;
        settings.fabY = parseInt(fabEl.style.top, 10) || null;
        save();
      }
    });
    if (settings.fabX != null && settings.fabY != null) {
      fabEl.style.left = Math.min(window.innerWidth - 120, Math.max(6, settings.fabX)) + 'px';
      fabEl.style.top = Math.min(window.innerHeight - 50, Math.max(6, settings.fabY)) + 'px';
      fabEl.style.right = 'auto'; fabEl.style.bottom = 'auto';
    }
    setInterval(function () { syncFabUI(); syncWakeLock(settings.enabled); }, 2500);

    // Panel dragging
    var dragX = 0, dragY = 0, dragging = false;
    head.addEventListener('pointerdown', function (e) {
      if (e.target === minBtn) return;
      dragging = true;
      var rect = panelEl.getBoundingClientRect();
      dragX = e.clientX - rect.left; dragY = e.clientY - rect.top;
      try { head.setPointerCapture(e.pointerId); } catch (err) {}
    });
    head.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      var x = Math.min(window.innerWidth - 60, Math.max(4, e.clientX - dragX));
      var y = Math.min(window.innerHeight - 30, Math.max(4, e.clientY - dragY));
      panelEl.style.left = x + 'px'; panelEl.style.top = y + 'px';
      panelEl.style.right = 'auto';
    });
    head.addEventListener('pointerup', function () {
      if (!dragging) return;
      dragging = false;
      settings.panelX = parseInt(panelEl.style.left, 10) || null;
      settings.panelY = parseInt(panelEl.style.top, 10) || null;
      save();
    });

    if (settings.panelX != null && settings.panelY != null) {
      panelEl.style.left = settings.panelX + 'px';
      panelEl.style.top = settings.panelY + 'px';
      panelEl.style.right = 'auto';
    }
    setPanelVisible(settings.panelVisible !== false);
    updateStatus();
  }

  function whenBody(cb) {
    if (document.body) { cb(); return; }
    document.addEventListener('DOMContentLoaded', cb, { once: true });
    var iv = setInterval(function () {
      if (document.body) { clearInterval(iv); cb(); }
    }, 200);
    setTimeout(function () { clearInterval(iv); }, 30000);
  }
  whenBody(function () {
    try { buildPanel(); } catch (e) { console.warn('[PokéBonk AFK] UI build failed:', e); }
  });

  // Auto-resume AFK after refresh/reconnect if it was active in the previous session
  // (manual stop persists enabled=false, respecting user intent)
  if (settings.enabled) {
    setTimeout(function () { try { startAutomation(); } catch (e) {} }, 1500);
  }

  console.log('%c[PokéBonk AFK]%c v' + PB_AFK_VERSION + ' loaded · F8 Start/Stop · F9 Show/Hide Panel',
    'color:#3fd769;font-weight:bold', '');

  // Control handle: call __pbg.start() / .stop() / .toggle() directly from console
  window.__pbg = {
    start: startAutomation,
    stop: stopAutomation,
    toggle: toggleAutomation,
    settings: settings,
    status: function () {
      return { enabled: settings.enabled, held: Array.from(held), pendingRelease: pendingRelease.length };
    }
  };
}

  /* ---------------- Page-World Injection Guarantee ----------------
   * Anti-pause overrides (document.hidden, etc.) must execute in the page's main world.
   * Tampermonkey/Violentmonkey with @inject-into page normally run there directly;
   * if sandboxed, inject a <script> tag to run PB_AFK_CORE in the main world. */
  function runInPageWorld() {
    try {
      var probe = document.createElement('script');
      probe.textContent = 'window.__pbg_probe=(window.__pbg_probe||0)+1;';
      (document.head || document.documentElement).appendChild(probe);
      probe.remove();
      if (window.__pbg_probe === 1) { PB_FULL_BOT_BOOTSTRAP(PB_AFK_CORE); return; } // Already in page main world
    } catch (e) {}
    try {
      var s = document.createElement('script');
      s.textContent = '(' + PB_FULL_BOT_BOOTSTRAP.toString() + ')(' + PB_AFK_CORE.toString() + ');';
      (document.head || document.documentElement).appendChild(s);
      s.remove();
      return;
    } catch (e) {}
    try { PB_FULL_BOT_BOOTSTRAP(PB_AFK_CORE); } catch (e2) { try { PB_AFK_CORE(); } catch (e3) {} }
    console.warn('[PokéBonk AFK] Could not inject into page main world; functionality may be limited.');
  }
  runInPageWorld();
})();
