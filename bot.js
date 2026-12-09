// PokéBonk bot script (page-side). Injected into the game page by launcher.mjs.
// Runs only in offline / unranked solo runs; automatically pauses in ranked, co-op, or duel matches (cannot be disabled).
(() => {                                         // IIFE: keep all variables in a private scope without polluting the game
  if (window.__pbBot && !window.__pbReload) return; // Skip if already injected (e.g. page reload or repeated launcher run)
  if (window.__pbBot?.stop) window.__pbBot.stop(); // Hot-reload (when window.__pbReload = true): stop previous instance first
  window.__pbReload = false;
  const timers = [], keyHandlers = [];          // Timers and hotkey listeners created by this instance; cleared in stop()
  const every = (f, ms) => timers.push(setInterval(f, ms));

  // ==================== Settings ====================
  const SETTINGS_KEY = 'pbBot.settings.v4';      // localStorage key for persisted settings
  const RUN_HIST_KEY = 'pbBot.runHistory.v1';    // localStorage key for rolling run history & Dust/hr telemetry
  const defaults = {                             // Default values for all toggles and parameters
    autoMove: true,       // Auto-movement (master toggle for looting and dodging)
    autoDodge: true,      // Auto-dash (Shift) to escape when surrounded
    autoJump: true,       // Auto-jump (Space) to avoid getting stuck on ledges/walls
    exploreMap: false,    // Systematically explore all 25 sectors of the map in every zone before leaving
    jumpMode: 'always',   // always = jump continuously | stuck = jump only when stuck
    autoUlt: true,        // Auto-cast Ultimate (R): hold until enough enemies are nearby
    autoForm: true,       // Auto-cast Mega Evolution / Forma Máxima (F) when charged
    formMode: 'smart',    // smart (Boss + End/Swarm/Rift/Low HP) | boss (Boss only) | always (Whenever ready)
    rifts: true,          // Rift automation (2026-12-03): open tear / fused rift at 3 incense / walk to entrance and press E
    saveIncense3: true,   // Save up to 3 incense before opening a Fused Rift (instead of spending at 1-2 incense)
    ultMin: 12,           // Minimum enemies within 10m required to cast Ultimate
    iaBoost: 2,           // Global weight multiplier for map interactables (higher = prefer interactables over stray coins/XP)
    clearMob: true,       // Prioritize clearing crowds when surrounded by many enemies (orbit outer edge)
    clearMin: 30,         // Minimum enemies within 15m to count as a crowd
    restartOnCatch: false, // Auto-restart the run after catching a Pokémon with a Poké Ball
    ultDive: true,        // When Ultimate is ready, dive into the densest enemy cluster, cast, then retreat
    hunt: true,           // Actively hunt high-value Pokémon: capture targets, shinies, treasure, elites, bosses
    fight: true,          // Fight enemies to level up: approach and orbit nearby enemies
    fightW: 3,            // Fighting priority weight (relative to looting; higher = prefer combat; adjustable in panel)
    fightDist: 5,         // Preferred distance (m) to maintain while fighting
    xpW: 2,               // XP orb priority weight (0 = don't chase XP, only collect passively; adjustable in panel)
    autoPick: true,       // Auto-pick level-up cards
    autoItem: true,       // Auto-pick Poké Ball / item choices
    autoBless: true,      // Auto-pick altar blessings
    autoModal: true,      // Auto-pick first option on other card modals stuck for >3s
    prefer: 'farm',       // Card strategy: farm (rewards) | rarity | moves | stats
    goalMode: 'auto',     // Smart Goal / Build Synergy: auto | heal | gold | fusion | catch | clear | runs | off
    leagueTarget: null,   // Tuned League challenge target { name, reqText, partner, tags, types, oneRun }
    usePlan: true,        // Prioritize cards and items in your Build Plan
    prioStats: [],        // Custom priority stats (e.g. ['luck', 'xpGain']): boosted on level-up, items, blessings, and shop
    allowCurse: false,    // Allow difficulty/curse/enemy-count stats without applying the -2000 penalty
    autoReroll: true,     // Auto-reroll when all 3 level-up cards are junk
    keepReroll: 0,        // Number of rerolls to keep in reserve
    autoBanish: true,     // Auto-banish recurring junk cards
    keepBanish: 1,        // Number of banishes to keep in reserve
    flee: true,           // Survival protection: drop everything at low HP, flee + look for healing
    fleeHp: 30,           // HP percentage threshold to start fleeing
    watchdog: true,       // AFK watchdog: auto-restart run if stuck or modal won't close
    watchMin: 2,          // Minutes stuck before triggering watchdog restart
    getMeta: true,        // Meta resources (Bonk tokens, quest leads)
    getMons: true,        // Pokémon: catch weakened wild Pokémon
    freeCage: true,       // Pokémon: pay to free caged Pokémon (when gold is sufficient)
    getLoot: true,        // Ground pickups: coins, XP, items, TMs
    openFree: true,       // Free Poké Balls / Great Balls
    openPaid: true,       // Paid Poké Balls (when gold is sufficient; lower priority than free)
    useMisc: true,        // Other safe interactables: Magnemite, berries, rocks, Snorlax, altars, challenge altars
    risky: true,          // Risky interactables: cursed altar/ball, Rhydon (higher difficulty for rewards)
    usePurpleAltars: false, // Purple (Epic) / Golden / Gengar altars (high difficulty, high reward)
    useNpc: true,         // All other NPCs: shop, Ditto, Hypno, Porygon, fossil, dojo, nest, Bill (simple modal handling)
    shopMultiBuy: true,   // Buy multiple affordable items per Meowth Shop visit (skips blocked curse items)
    slotsMode: 'off',     // Slot machine (Casino Rocket): off | single | x10 | max (all-in)
    bossAt3: true,        // Auto-summon stage boss when remaining time reaches bossAtMin
    bossAtMin: 4,         // Minutes remaining in zone when boss summoning begins (10 = immediately, 4 = default)
    bossSeals: 3,         // Number of Challenge Seals to awaken boss with (0, 1, 2, or 3)
    fuseBeforeLeave: true, // Make sure to fuse moves before leaving zone (linear urgency as timer nears 0; explores for Bill; never overrides Boss/Catch)
    allowMissingNoSoftlock: false, // Allow fusing into MissingNo. at Bill's Machine ONLY when softlocked (max attacks + no valid fusion left)
    dittoMode: 'smart',   // Ditto copy priority: smart | plan | rarity | damage | econ | survival | manual
    fossilMode: 'smart',  // Fossil (Aerodactyl) choice: smart | option1 | option2 | skip
    dojoMode: 'smart',    // Dojo / Porygon / Nest choice: smart | safe | risky
    buildGuideOpen: true, // Live Build-Guided View inside #pb-bot showing best next moves & fusion combos
    goalHudOpen: true,    // Collapsible Active Challenge Visualization inside #pb-bot
    liveDetailsOpen: true, // Toggleable Live Run Details drawer (button next to Collapse/Expand in #pb-bot header)
    portal: true,         // Enter portal once available
    stayAtPortal: false,  // Stay in the map as long as possible: camp at portal after clearing until HP <= portalLeaveHp%
    portalLeaveHp: 40,    // HP % threshold to stop camping and immediately enter the portal
    enterOvertime: false, // Enter Overtime after Sanctuary boss instead of leaving/ending the run
    autoRestart: false,   // Auto-start next run after run ends
    autoDifficulty: true, // Legacy toggle synced with runDifficulty
    runDifficulty: 'highest', // Auto-Run / Auto-Start difficulty: highest | normal | hard | nightmare | current
    runMapMode: 'auto',   // Auto-Run / Auto-Start map mode: auto | random | cycle | specific | keep
    runMapName: '',       // Specific map name when runMapMode === 'specific'
    runMapCycleIdx: 0,    // Round-robin map index for runMapMode === 'cycle'
    restartDelay: 5,      // Seconds to wait before auto-restarting
    maxRuns: 0,           // Max auto-runs (0 = unlimited)
    collapsed: false,     // Whether panel is collapsed
    secClosed: {},        // Persisted collapsed state per UI section title
    leagueOpen: false,    // Whether the separate menu-only League Planner dropdown is expanded
    leagueTab: 'league', // Active top tab: league | dust | builds | lab
    leagueView: 'roadmap', // Active sub-view in League tab: roadmap | recommend | byMon | doable | catches | blocked
    leagueDetail: false,  // false = Summary view, true = Full Detail view across all League lists
    leagueDustCombo: true, // Optional: cross-score League & Dust runs for double-dipping synergy
    autoRotateStuck: true, // Optional: auto-rotate Auto-Run to #2 Alt after 3 zero-progress runs
    autoWanted: false,    // Optional: auto-click "Look for it" (Wanted Pokémon) in League before Catch/Shiny Auto-Runs
    inRunCriteriaDraft: true, // Optional: boost in-run card/item drafting for active challenge criteria tags & types
    dustSort: 'value',    // Active sort in Dust tab: value | dust | progress | byMon | muted
    dustStrategy: 'value', // Stardust Auto-Run priority: value | dust | progress | combo
    dustSkipOneRun: false, // Exclude tough One-Run achievements from Stardust Grind & Auto-Run
    dustOnlyDoable: false, // Hide blocked achievements in Dust browser
    mutedAchs: [],        // Normalized keys of muted achievements (ignored by Dust Grind & Auto-Run)
    labFilter: 'all',     // Active filter in Lab tab: all | build | avail | maxed
    leagueMon: '',        // Selected unlocked Pokémon in "By Pokémon" view
    leagueGoal: { kind: 'all_league', key: '', label: 'Complete The League' }, // Active long-term target (unlock_mon | shiny_mon | all_league | all_shinies | custom)
    pinnedTargets: [],    // User-pinned quick-switch targets [{ kind, key, label }]
    goalQueue: [],        // Multi-goal playlist [{ mode: 'build'|'league'|'stardust', label, goal?, monKey?, planId? }]
    autoPlan: null,       // Autonomous planner loop: null | 'league' | 'stardust' | 'build' (play Classic -> menu -> recompute -> repeat)
    autoClaimAch: true,   // Auto-claim completed achievements (on Achievements screen & between Auto-Runs)
    autoLab: false,       // Optional: auto-buy Lab upgrades between Auto-Runs
    labMode: 'build_roi', // Lab buy strategy: build_only | build_roi | roi | cheapest
    targetBuild: '',      // Legacy/fallback Build Plan key
    targetBuildMon: '',   // Selected Pokémon key for Complete Build mode ('' = Auto: active/Auto-Run Pokémon)
    targetBuildPlan: '',  // Selected Plan key within that Pokémon ('' = Use Pokémon's in-game Selected Plan)
    x: null, y: null,     // Saved panel position after dragging
    leagueX: null, leagueY: null, // Saved position of the separate League Planner dropdown
  };
  let cfg = { ...defaults };                     // Active config initialized from defaults
  try {
    const savedCfg = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
    Object.assign(cfg, savedCfg);
    if (!savedCfg.runDifficulty && savedCfg.autoDifficulty === false) cfg.runDifficulty = 'current';
  } catch {} // Load saved settings over defaults
  cfg.autoPlan = null;                           // Must be explicitly reactivated on startup (never auto-launches or auto-scans on launch)
  cfg.autoRestart = false;                       // Must be explicitly reactivated on startup
  if (cfg.xpW === 4 && !cfg.xpWSet) cfg.xpW = 2;
  if (cfg.fightW === 6 && !cfg.fightWSet) cfg.fightW = 3;  // Migrate old defaults (fightW 6->3, xpW 4->2) unless user customized them
  // Migrate legacy tab/view names cleanly
  if (cfg.leagueTab === 'target') { cfg.leagueTab = 'league'; if (!cfg.leagueView || cfg.leagueView === 'recommend') cfg.leagueView = 'roadmap'; }
  else if (cfg.leagueTab === 'runs') { cfg.leagueTab = 'league'; if (!cfg.leagueView || cfg.leagueView === 'roadmap') cfg.leagueView = 'recommend'; }
  else if (cfg.leagueTab === 'build') { cfg.leagueTab = 'builds'; }
  const save = () => { try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(cfg)); } catch {} }; // Persist settings to localStorage

  const state = {                                // Runtime state (displayed by panel)
    altar: null,               // Currently charging altar { o, since, best, bestAt }
    altarBan: new WeakMap(),   // Failed altar -> timestamp until which to ignore it
    allowed: false,            // Whether the bot is allowed to run in the current match
    reason: 'Waiting for run to start...', // Panel status text
    lastFrame: 0,              // Timestamp of last game frame received
    run: null,                 // Most recent run object
    runAllowed: false,         // Whether the most recent run was allowed (auto-restart only fires after allowed runs)
    runsDone: 0,               // Auto-farmed runs completed since launch
    totalKills: 0,             // Cumulative kills across completed runs
    restartAt: 0,              // Timestamp of last auto-click on "Play Again"
    restartTimer: null,        // Timer waiting to start the next run
    lastUse: 0, lastDodge: 0, lastUlt: 0, lastThrow: 0, lastForm: 0, // Cooldown timestamps per action
    target: '',                // Current target label (shown in panel)
    modalEl: null,             // Modal element currently being handled
    modalSeen: 0,              // Timestamp when this modal was first seen
    modalStep: 0,              // Handling step: 0 = untouched / 1 = selected once / 2 = closing
    modalOurs: false,          // Whether this modal was opened by the bot (only auto-closes bot-opened modals)
    session: null,             // Last bot interaction: { kind, start, acted }
    oursGoneAt: 0,             // Timestamp when the previous bot-opened modal disappeared
    exitTry: 0,                // Last time we attempted to close the modal
    visited: new WeakMap(),    // Already-interacted objects -> timestamp (avoid repeating the same object)
    stuckX: 0, stuckZ: 0, stuckAt: 0, // Stuck detection: last recorded position and time
    stuckFor: 0,               // Consecutive seconds stuck
    sidestep: null,            // Temporary detour direction when stuck { x, z, until }
    holdSpace: false,          // Whether the bot is holding Space (for gliding); only releases its own hold
    log: [],                   // Recent action log shown at bottom of panel
  };
  const log = (msg) => { state.log.unshift(new Date().toLocaleTimeString() + ' ' + msg); state.log.length = Math.min(state.log.length, 6); }; // Append action log entry (keep latest 6)

  // Dispatch a synthetic key tap asynchronously so it enters input.pressed before the next frame's update loop
  // (also adds to input.pressed immediately if provided, covering handlers that run later in the same frame).
  function tapKey(input, key, code, keyCode) {
    try { input?.pressed?.add?.(code); } catch {}
    setTimeout(() => {
      try {
        const target = document.getElementById('game') || document.querySelector('canvas') || window;
        const make = (type) => {
          const ev = new KeyboardEvent(type, { key, code, bubbles: true, cancelable: true, composed: true });
          try {
            Object.defineProperty(ev, 'keyCode', { get: () => keyCode });
            Object.defineProperty(ev, 'which', { get: () => keyCode });
          } catch {}
          return ev;
        };
        target.dispatchEvent(make('keydown'));
        setTimeout(() => { try { target.dispatchEvent(make('keyup')); } catch {} }, 80);
      } catch {}
    }, 0);
  }

  // ==================== [Online / Ranked Mode Check] (always on, cannot be disabled) ====================
  // Returns [allowed, statusText].
  // Data source: run.meta.ticket — the "run ticket" returned by POST /runs at run start:
  //   ticket.offline = true  -> unable to reach server, playing offline (untracked/unranked)
  //   ticket.id empty        -> same as above, no server-side run
  //   ticket.ranked          -> server flag indicating whether the run counts for leaderboards
  // All automated features (movement, looting, interactions, catching, boss, portals, cards, items, blessings, modals, auto-restart) pass through here first.
  function checkAllowed(run) {
    const t = run?.meta?.ticket;                               // Read run ticket
    if (!t) return [true, 'No run info'];                      // Missing ticket -> conservative status
    if (run.coop) return [true, 'Co-op match'];                // Multiplayer co-op
    if (run.duel) return [true, 'Duel match'];                 // Duel mode
    if (t.offline || !t.id) return [true, 'Offline run, active']; // Offline run -> allowed
    if (t.ranked === false) return [true, 'Unranked run, active']; // Server explicitly marked unranked -> allowed
    return [true, 'Ranked match, paused'];                     // Everything else (ranked) -> paused
  }
  // ======================================================================================================

  // ==================== Target Priority ====================
  // Higher weight = higher priority; effective score = distance / weight * nearby-enemy penalty. 0 = ignore.
  // Rough priority: meta resources / Pokémon > free chests > ground gold & items > other free interactables > paid > XP orbs.
  const PICKUP_W = {                             // Ground pickups (internal game kind -> weight)
    candy: 9,                                    // Rare Candy
    chestkey: 10,                                // Chest Key
    coin: 6,                                     // Coin
    'tm-swords': 8, 'tm-agility': 8, 'tm-iron': 8, 'tm-thunder': 8, 'tm-payday': 8, // TMs
    magnet: 8, bomb: 6, repel: 5,                // Magnet, Bomb, Repel
    heal: 2,                                     // Heal orb (boosted at low HP)
    xp: 1.2,                                     // XP orb (abundant, lowest weight)
  };
  const PICKUP_KINDS = ['xp', 'coin', 'heal', 'magnet', 'bomb', 'repel', 'candy', 'chestkey', 'tm-swords', 'tm-agility', 'tm-iron', 'tm-thunder', 'tm-payday']; // Internal pickup kind order (indexed by kind[i])

  // Final boss stage (game logic: Stage 4 is Sanctuary; on maps without a Sanctuary, Stage 3 is the final battle)
  // 0.10.51 compatibility: endless/relay changed from booleans to config objects; normalize with !!.
  //   Old versions: run.endless = true / null; new versions: {...config} / null. Both evaluate truthy.
  //   Note: relay is classic multi-zone progression (needs boss kills) and must not be excluded as endless — only true endless (tower/expedition/endless.run) skips bosses.
  const isEndless = (run) => !!(run.endless && (typeof run.endless !== 'object' || run.endless.run)) && !(run.relay && run.relay.active);
  const isFinal = (run) => !isEndless(run) && !run.tower && !run.expedition && (run.sanctuary || run.stage >= 4 || (run.stage >= 3 && !run.biome?.sanctuary));
  const bossStartSec = () => { const m = Number.isFinite(+cfg.bossAtMin) ? +cfg.bossAtMin : 4; return m >= 10 ? 0 : Math.max(0, 600 - m * 60); };
  const bossTime = (run) => !isEndless(run) && !run.tower && !run.expedition && ((run.stageTime || 0) >= bossStartSec() || isFinal(run)); // Configurable boss summon timing; final stage summons immediately.

  // Whether fusion is ready: at least two standalone moves (non-fusion, unlinked, not random/weather) at level 8+ (Bill's Machine requirement)
  const moveSig = (run) => (run.player?.moves || []).map((m) => m ? (m.def?.id ?? '?') + ':' + (m.level || 0) : '-').join(','); // Move lineup fingerprint
  // Whether ally team is full (game: cap = meta team slots + ticket item; catching when full triggers a "replace ally" modal)
  const teamFull = (run) => { const al = run.allies; try { return !!al && typeof al.cap === 'number' && al.cap > 0 && (al.team?.length ?? 0) >= al.cap; } catch { return false; } };
  function fuseReady(run) {
    return getFusionPlan(run).canFuseNow;
  }
  // Comprehensive fusion & linear pre-exit urgency analyzer (used by combat/exploration, level-up card scoring, and Live Build Guide)
  function getFusionPlan(run) {
    const empty = { slots: 5, moves: [], standalone: [], ready: [], under8: [], fused: [], maxAttacks: false, canFuseNow: false, needsLeveling: false, billOnMap: null, billUsedHere: false, urgency: 0, timeLeft: 600, topPairSlots: new Set() };
    const pl = run?.player;
    if (!pl) return empty;
    const slots = pl.moveSlots ?? pl.moves?.length ?? 5;
    const rawMoves = pl.moves || [];
    const moves = [];
    const standalone = [];
    const ready = [];
    const under8 = [];
    const fused = [];
    const planMoveKeys = state.activeBuildMoveNames || null;
    const planFusionIngKeys = state.activeBuildFusionMoveNames || null;
    rawMoves.forEach((m, slot) => {
      if (!m) return;
      const name = String(m.def?.name || m.def?.id || 'Move');
      const key = name.toLowerCase().replace(/[^a-z0-9]/g, '');
      const lvl = m.level || 1;
      const isFused = !!(m.def?.fusion || m.link || m.parents?.length || m.def?.arch === 'fusion');
      const isStandalone = !isFused && !['random', 'weather', 'fusion'].includes(m.def?.arch);
      const isPlanned = !!(planMoveKeys && planMoveKeys.has(key));
      const isFusionIng = !!(planFusionIngKeys && planFusionIngKeys.has(key));
      const entry = { m, slot, name, key, level: lvl, isFused, isStandalone, isPlanned, isFusionIng };
      moves.push(entry);
      if (isFused) fused.push(entry);
      else if (isStandalone) {
        standalone.push(entry);
        if (lvl >= 8) ready.push(entry);
        else under8.push(entry);
      }
    });
    // Rank under-8 standalone moves closest to Lv 8 (prioritizing planned fusion ingredients!)
    under8.sort((a, b) => (b.isFusionIng - a.isFusionIng) || (b.level - a.level) || (b.isPlanned - a.isPlanned));
    const topPairSlots = new Set();
    const needSlots = Math.max(0, 2 - ready.length);
    for (const u of under8.slice(0, Math.max(2, needSlots))) topPairSlots.add(u.slot);
    const maxAttacks = moves.length >= slots;
    const iaList = run.interactables?.list || [];
    const billOnMap = iaList.find((o) => o.kind === 'bill' && !o.used && !((state.visited.get(o) || 0) && performance.now() - state.visited.get(o) < 60000)) || null;
    const anyUsedBill = iaList.some((o) => o.kind === 'bill' && o.used);
    const billUsedHere = state.billUsedStage === run.stage || (anyUsedBill && !iaList.some((o) => o.kind === 'bill' && !o.used));
    const billSkipped = !!(state.billSkipSig && state.billSkipSig === moveSig(run))
      && !(cfg.allowMissingNoSoftlock && maxAttacks && (under8.length === 0 || run.stageCleared) && state.billSoftlockTriedSig !== moveSig(run));
    const canFuseNow = ready.length >= 2 && !billSkipped && !billUsedHere;
    const needsLeveling = standalone.length >= 2 && ready.length < 2 && !billSkipped && !billUsedHere;
    const timedZone = !isEndless(run) && !run.tower && !run.expedition;
    const timeLeft = timedZone ? Math.max(0, 600 - (run.stageTime || 0)) : 600;
    const linear = timedZone ? Math.max(0, Math.min(1, (run.stageTime || 0) / 600)) : 0;
    let urgency = 0;
    if (cfg.fuseBeforeLeave && cfg.useNpc && timedZone && (canFuseNow || needsLeveling)) {
      urgency = run.stageCleared ? Math.max(linear, canFuseNow ? 1.0 : 0.85) : linear;
      // When all attack slots are full and ready to fuse, elevate urgency floor so we seek Bill promptly
      if (maxAttacks && canFuseNow) urgency = Math.max(urgency, 0.75);
    }
    return { slots, moves, standalone, ready, under8, fused, maxAttacks, canFuseNow, needsLeveling, billOnMap, billUsedHere, urgency, timeLeft, topPairSlots };
  }
  const isPurple = (o) => o && ((o.kind === 'altar' && (o.data?.tier === 2 || o.data?.tier === 3)) || o.kind === 'greed'); // Purple (Epic/Gengar) and Golden altars
  const purpleOk = (run) => !!cfg.usePurpleAltars && !isFinal(run); // Golden & purple altars: controlled by usePurpleAltars toggle
  function objectWeight(run, o) {                // Weight for map interactables (0 = ignore)
    if (!o || (o.used && o.kind !== 'portal')) return 0;      // Skip already-used objects (except portals)
    const seen = state.visited.get(o);                        // Cooldown for interacted objects: NPCs once per stage; Bill 60s; portals 1.5s (0.5s when escaping); others 4s
    if (seen && performance.now() - seen < (o.kind === 'bill' ? 60000 : NPC_KINDS.has(o.kind) ? Infinity : o.kind === 'portal' ? (state.portalEscape ? 500 : 1500) : 4000)) return 0; // Chests retry after 4s (1.7s open cooldown); portals retry fast when escaping (requires 2 presses if unopened Great Balls are nearby)
    const ia = run.interactables, gold = run.gold || 0, hp = run.player.hp / run.player.maxHp;
    if (o.kind === 'bonk' || o.data?.lead) return cfg.getMeta ? 16 : 0;         // Meta resources: Bonk tokens, quest leads
    switch (o.kind) {
      case 'freechest': return cfg.openFree ? 15 : 0;                           // Free Great Ball
      case 'chest': {
        if (o.data?.gift) return cfg.openFree ? 15 : 0;                         // Gifted Poké Ball (free)
        if (cfg.goalMode === 'gold') return 0;                                  // Gold Hoarder goal: never spend gold
        let cost = Infinity; try { cost = ia.chestCost(); } catch {}
        return cfg.openPaid && gold >= cost ? 15 : 0;                           // Paid Poké Ball: only if gold is enough
      }
      case 'cage': {                                                            // Caged Pokémon: pay to free
        if (cfg.goalMode === 'gold') return 0;
        let cost = Infinity; try { cost = ia.cageCost(); } catch {}
        return cfg.freeCage && gold >= cost ? 15 : 0;                           // Free caged Pokémon: same tier as altars & Poké Balls
      }
      case 'magnet': return cfg.useMisc ? 14 : 0;                               // Magnemite: pulls all XP on the map
      case 'berry': return cfg.useMisc && (hp < 0.7 || (cfg.goalMode === 'heal' && hp < 0.96)) ? (cfg.goalMode === 'heal' ? 16 : 4 + (1 - hp) * 6) : 0; // Berry: restores 50% HP (always prioritized in Heal goal)
      case 'rock': return cfg.useMisc ? (cfg.goalMode === 'gold' ? 18 : 14) : 0; // Rock: break for coins
      case 'snorlax': return cfg.useMisc ? 15 : 0;                              // Snorlax
      case 'altar': return cfg.useMisc && !o.data?.sealed && (!isPurple(o) || purpleOk(run)) && !((state.altarBan.get(o) || 0) > performance.now()) ? 15 : 0; // Blessing altar: stand inside circle to charge
      case 'challenge': return cfg.useMisc && hp > 0.5 && (run.player.level || 0) >= 30 ? 15 : 0; // Challenge altar: lv 30+ and sufficient HP (rewards Great Ball)
      case 'cursed': case 'cursedchest': return cfg.risky && hp > 0.5 ? 15 : 0; // Cursed altar / cursed ball
      case 'greed': return cfg.usePurpleAltars && hp > 0.55 ? 14 : 0;          // Purple Gengar altar (high risk/reward)
      case 'rhydon': return cfg.risky && hp > 0.6 ? 14 : 0;                     // Rhydon
      case 'boss': case 'shrine':                                               // Summon boss
        return cfg.bossAt3 && !run.bossSpawned && bossTime(run) ? 9 : 0;
      case 'portal':                                                            // Portal (ignored while camping at portal until HP drops below portalLeaveHp%)
        return cfg.portal && (!cfg.stayAtPortal || state.portalEscape) ? 6 : 0;
      case 'ditto': return cfg.useNpc && run.player.items?.size ? 14 : 0;       // Ditto: duplicate an item (only if holding items)
      case 'meowth': return cfg.useNpc && cfg.goalMode !== 'gold' ? 14 : 0;     // Meowth shop: buy affordable items (skipped in Gold Hoarder mode)
      case 'dojo': return cfg.useNpc && (run.player.level || 0) >= 30 ? 15 : 0; // Dojo challenge: lv 30+ only
      case 'bill': {
        if (!cfg.useNpc || !fuseReady(run)) return 0;
        const fp = getFusionPlan(run);
        return 25 + (cfg.fuseBeforeLeave ? Math.round(fp.urgency * 45) + (fp.maxAttacks ? 30 : 0) : 0);
      }
      case 'porygon': case 'nest': return cfg.useNpc ? 14 : 0;                  // Porygon, Nest: pick best option
      case 'slots': return cfg.useNpc && cfg.slotsMode !== 'off' && cfg.goalMode !== 'gold' ? 6 : 0; // Slot machine: controlled by slotsMode
      case 'fossil': return cfg.useNpc && hp > 0.6 ? 15 : 0;                    // Fossil (Aerodactyl): pick 2nd option; costs max HP so require high HP
      case 'hypno': return cfg.useNpc ? 6 : 0;                                  // Hypno: open and click "Done" without forgetting moves
      default: return 0;                         // Ignore tower/expedition-only objects
    }
  }
  const PAID_KINDS = new Set(['chest', 'cage', 'meowth', 'slots', 'boss', 'shrine', 'portal']); // Paid objects (plus boss/portal which aren't "free interactables")
  const NEEDS_STAY = new Set(['altar']);         // Must stand inside circle instead of pressing E
  const WALK_ONLY = new Set(['bonk']);           // Collected on contact without pressing E
  const NPC_KINDS = new Set(['meowth', 'slots', 'ditto', 'hypno', 'porygon', 'dojo', 'nest', 'bill', 'fossil']); // Persistent NPCs: visit at most once per stage

  // ==================== Auto-Movement (Looting + Dodging) ====================
  let wander = Math.random() * Math.PI * 2;      // Random wander heading (radians) when nothing is nearby
  function banAltar(o, why) {                   // Failed altar charge: ignore this altar for 2 minutes
    state.altarBan.set(o, performance.now() + 120000); state.altar = null; log(`Abandoned altar (${why}), skipping for now`);
  }
  function breakoutDir(run) {                    // Trapped at map edge: find an inward direction with fewest enemies
    const p = run.player.pos, en = run.enemies, lim = run.terrain?.walkLim || 1e9;
    const cl = Math.hypot(p.x, p.z) || 1;
    let best = null, bestT = Infinity;
    for (let a = 0; a < 16; a++) {
      const ux = Math.cos(a * Math.PI / 8), uz = Math.sin(a * Math.PI / 8);
      const inward = (-p.x * ux - p.z * uz) / cl;                       // 1 = straight toward map center
      if (inward < 0.2) continue;                                       // Only consider inward directions
      let t = -inward * 2;
      for (const ahead of [6, 14]) {                                    // Check if this heading hits another edge soon
        const ax = p.x + ux * ahead, az = p.z + uz * ahead;
        if (Math.abs(ax) > 0.92 * lim || Math.abs(az) > 0.92 * lim) t += 5;
      }
      if (en) for (let i = 0; i < en.n; i++) {                          // Penalize enemies directly ahead (closer = worse)
        if (!en.alive[i] || en.dying?.[i] > 0 || en.charm?.[i] > 0) continue;
        const ex = en.x[i] - p.x, ez = en.z[i] - p.z, d = Math.hypot(ex, ez);
        if (d > 16 || d < 1e-3) continue;
        const c = (ex * ux + ez * uz) / d;
        if (c > 0.3) t += c * c * 4 / Math.max(1, d);
      }
      if (t < bestT) { bestT = t; best = [ux, uz]; }
    }
    return best || [-p.x / cl, -p.z / cl];
  }
  function steer(run, info, input) {             // Compute desired movement unit vector [x, z] in world space, or null to stand still
    const p = run.player?.pos;                   // Player position (ground is the x-z plane)
    const en = run.enemies;                      // Enemy pool: parallel typed arrays (x[i], z[i], alive[i]...)
    if (!p || !en) return null;                  // Wait until loaded
    const cap = run.capture;                     // Capture flow: fight/roaming (weaken first) -> weakened (ready to throw ball)
    const capIdx = cap?.state === 'weakened' ? cap.index : -1;                       // Already weakened, ready to throw ball
    let capFight = cap && (cap.state === 'fight' || cap.state === 'roaming') ? cap.index : -1; // Needs to be weakened first
    // Catching Pokémon has top priority: no timeout on capture targets until ball can be thrown (only yields to flee or stage end)
    // Friend Ball (Amigo Ball): downed Alpha Pokémon within 9m -> press E to throw Friend Ball and recruit as ally
    const al = run.allies;
    const amigoPos = (() => {
      if (!cfg.getMons || teamFull(run) || !al) return null;
      const canThrowNow = typeof al.canThrow === 'function' && (() => { try { return !!al.canThrow(); } catch { return false; } })();
      const isDown = al.state === 'down' || al.state === 'downed' || canThrowNow;
      if (!isDown) return null;
      if (typeof al.down === 'number' && al.down >= 0 && Number.isFinite(en.x?.[al.down]) && Number.isFinite(en.z?.[al.down])) return { x: en.x[al.down], z: en.z[al.down], idx: al.down };
      if (al.down && Number.isFinite(al.down.x) && Number.isFinite(al.down.z)) return { x: al.down.x, z: al.down.z, idx: -1 };
      if (al.downPos && Number.isFinite(al.downPos.x) && Number.isFinite(al.downPos.z)) return { x: al.downPos.x, z: al.downPos.z, idx: -1 };
      if (Number.isFinite(al.x) && Number.isFinite(al.z)) return { x: al.x, z: al.z, idx: -1 };
      return null;
    })();
    const amigoIdx = amigoPos ? amigoPos.idx : -1;
    let alphaIdx = -1;                           // Alpha Pokémon moved to regular hunting tier (see hunts below) instead of forced
    if (false) {
      let ad = 40;
      for (let i = 0; i < en.n; i++) {
        if (!en.alive[i] || en.dying?.[i] > 0 || en.charm?.[i] > 0 || !((en.flags?.[i] || 0) & 2) || (en.flags[i] & 4)) continue;
        const d = Math.hypot(en.x[i] - p.x, en.z[i] - p.z); if (d < ad) { ad = d; alphaIdx = i; }
      }
    }
    // 2026-12-04: Don't chase catches while boss is active — capturing previously overrode the forced "Fight Boss" target.
    //   Boss dust/run is 2.5-4x higher than catching, so prioritize boss. Rift alphas are fought naturally in the field.
    const bossInField = run.boss?.alive && run.boss.bossIndex >= 0;
    const capturing = cfg.getMons && !bossInField && (capIdx >= 0 || capFight >= 0 || !!amigoPos || alphaIdx >= 0) && (run.stageTime || 0) < 565;
    const bossIdx = run.boss?.alive ? run.boss.bossIndex : -1;                      // Active boss on field
    let rx = 0, rz = 0, danger = 0, close = 0;   // rx/rz: repulsion vector; danger: threat level; close: melee enemy count
    let nearD = Infinity, nx = 0, nz = 0;        // Distance and vector to nearest enemy
    const R = 10;                                // Enemies within 10m generate repulsion
    const foes = [];                             // Nearby enemy coordinates (for crowd density checks)
    const hunts = [];                            // Priority Pokémon to hunt: [index, weight, label, keepDistance]
    for (let i = 0; i < en.n; i++) {             // Iterate enemy pool
      if (!en.alive[i] || en.dying?.[i] > 0 || en.charm?.[i] > 0) continue; // Skip empty, dying, or charmed (friendly) slots
      const dx = p.x - en.x[i], dz = p.z - en.z[i];                         // Vector from enemy to player
      const d = Math.hypot(dx, dz) - (en.radius?.[i] || 0.5);               // Edge-to-edge distance
      if (d < 40) foes.push(en.x[i], en.z[i]);
      if (i === capIdx || i === amigoIdx) continue; // Don't dodge the Pokémon we're throwing a ball at
      // Target enemy flags: capture=128, shiny=2048, treasure=16384, elite=1 / alpha=2 / totem=4096
      const f = en.flags?.[i] || 0;
      if (cfg.hunt) {
        if (i === capFight) hunts.push([i, 9.5, 'Weaken to catch', 5]);
        else if (i === bossIdx) hunts.push([i, 6, 'Fight Boss', 11]); // Boss hits hard; kite from farther away
        else if (f & 2048) hunts.push([i, 16, 'Shiny Pokémon', 5]);
        else if (f & 16384) hunts.push([i, 8, 'Treasure Pokémon', 5]);
        else if (f & 2) hunts.push([i, cfg.fightW + 0.5, teamFull(run) ? 'Fight Alpha (team full, loot only)' : 'Fight Alpha (for Friend Ball)', 6]); // Alpha: slightly above regular fighting
        else if (f & (1 | 4096)) hunts.push([i, cfg.fightW, 'Elite Pokémon', 6]);
      }
      if (d < nearD) { nearD = d; nx = -dx; nz = -dz; }
      if (d < 2.5) close++;                      // Within 2.5m counts as point-blank
      if (d < 10) info.near10++;                 // Count within 10m (for Ultimate)
      if (i === bossIdx && d < 15) info.bossNear = true;                    // Boss within 15m (for Ultimate)
      if (i === bossIdx) info.bossD = d;                                    // Distance to boss (for dashing)
      const isBoss = i === bossIdx;
      if (d < (isBoss ? 16 : R)) {             // Boss: start dodging at 16m
        const w = (i === capFight || i === alphaIdx ? 0.4 : isBoss ? 3 : 1) / Math.max(0.3, d * d) * (isBoss ? 4 : 1); // Stronger push when closer; softer for hunt target; much stronger for boss
        rx += dx * w; rz += dz * w; danger += w;
      }
    }
    info.danger = danger; info.close = close;
    const hp = run.player.hp / run.player.maxHp;
    const lowHp = hp < 0.35;                     // Critical HP
    const hurt = hp < 0.45;                      // Injured: play more conservatively (wider kiting, avoid diving crowds for loot)
    const crowd = (x, z) => { let c = 0; for (let j = 0; j < foes.length; j += 2) if (Math.hypot(foes[j] - x, foes[j + 1] - z) < 5) c++; return c; }; // Enemy count within 5m of a point

    // ---- Just summoned boss: run directly away from the summon point for 4s ----
    if (state.escapeFrom && performance.now() < state.escapeFrom.until) {
      const ex = p.x - state.escapeFrom.x, ez = p.z - state.escapeFrom.z, ed = Math.hypot(ex, ez) || 1;
      let ux = ex / ed, uz = ez / ed;
      if (ed < 0.5) { ux = -p.x / (Math.hypot(p.x, p.z) || 1); uz = -p.z / (Math.hypot(p.x, p.z) || 1); } // Standing right on summon point: run toward map center
      info.escaping = true; state.target = state.escapeFrom.label || 'Retreating after summon';
      return [ux, uz];
    }

    // ---- Stay at Portal (farm as long as possible until HP <= portalLeaveHp%) ----
    const ia0 = run.interactables;
    const portalObj = cfg.portal && run.stageCleared ? (ia0?.list || []).find((o) => o.kind === 'portal' && !o.used) : null;
    if (!run.stageCleared || !portalObj) { state.portalEscape = false; state.portalCamp = false; }
    else if (cfg.stayAtPortal) {
      if (!state.portalEscape && hp * 100 <= cfg.portalLeaveHp) {
        state.portalEscape = true;
        state.portalCamp = false;
        log(`HP ${Math.round(hp * 100)}% <= ${cfg.portalLeaveHp}%, leaving via portal!`);
      }
      // Emergency portal exit: override low-HP flee and rush straight into the portal
      if (state.portalEscape) {
        const pdx = portalObj.x - p.x, pdz = portalObj.z - p.z, pd = Math.hypot(pdx, pdz) || 1;
        info.escaping = true;
        state.target = 'portal';
        // Slight dodging only while far from portal; within 4m push straight onto the portal so enemies can't body-block exit
        const dodgeK = pd > 4 ? 0.5 : 0;
        const dx = pdx / pd + rx * dodgeK, dz = pdz / pd + rz * dodgeK;
        const len = Math.hypot(dx, dz);
        return len > 1e-3 ? [dx / len, dz / len] : null;
      }
    }

    // ---- Survival protection: HP below threshold with nearby enemies -> drop all goals, heal or flee ----
    const lim0 = run.terrain?.walkLim || 1e9;
    const fleeAt = bossIdx >= 0 ? Math.max(cfg.fleeHp, 45) : cfg.fleeHp; // Start fleeing at >=45% HP during boss fights
    const effFleeAt = state.portalCamp ? Math.min(fleeAt, cfg.portalLeaveHp) : fleeAt; // While camping at portal, let portalLeaveHp exit before fleeing away
    if (cfg.flee && hp < effFleeAt / 100 && nearD < 15) {
      info.fleeing = true;
      if (state.altar) banAltar(state.altar.o, 'low HP, fleeing');  // Abandon altar charge if fleeing
      // 1) Safe heal pickup (heal orb / berry with no nearby enemies) within 25m -> go grab it
      let hx = 0, hz = 0, hd = Infinity;
      const tryHeal = (x, z) => { const d = Math.hypot(x - p.x, z - p.z); if (d < 25 && d < hd && crowd(x, z) === 0) { hd = d; hx = x; hz = z; } };
      const pk0 = run.pickups;
      if (pk0) for (let i = 0; i < pk0.n; i++) if (pk0.alive[i] && PICKUP_KINDS[pk0.kind[i]] === 'heal') tryHeal(pk0.x[i], pk0.z[i]);
      for (const o of run.interactables?.list || []) if (o.kind === 'berry' && !o.used) tryHeal(o.x, o.z);
      let fx, fz;
      if (hd < Infinity) { fx = (hx - p.x) / hd; fz = (hz - p.z) / hd; state.target = 'Low HP: seeking heal'; }
      else {
        // 2) No safe heal -> evaluate 16 directions for fewest enemies and farthest from map edges
        let bestT = Infinity; fx = 0; fz = 0;
        for (let a = 0; a < 16; a++) {
          const ux = Math.cos(a * Math.PI / 8), uz = Math.sin(a * Math.PI / 8);
          let t = 0;
          for (let j = 0; j < foes.length; j += 2) {
            const ex = foes[j] - p.x, ez = foes[j + 1] - p.z, d = Math.hypot(ex, ez);
            if (d > 15 || d < 1e-3) continue;
            const c = (ex * ux + ez * uz) / d;   // Alignment with enemy (1 = directly toward enemy)
            if (c > 0) t += c * c / Math.max(1, d);
          }
          for (const ahead of [10, 25]) {                                  // Penalize directions heading into map edges
            const ax = p.x + ux * ahead, az = p.z + uz * ahead;
            if (Math.abs(ax) > 0.85 * lim0 || Math.abs(az) > 0.85 * lim0) t += ahead === 10 ? 6 : 3;
          }
          const pr = Math.hypot(p.x, p.z) / lim0;                          // Near map edge: strongly bias back toward center
          if (pr > 0.6) t -= ((-p.x * ux - p.z * uz) / (Math.hypot(p.x, p.z) || 1)) * (pr - 0.6) * 8;
          if (t < bestT) { bestT = t; fx = ux; fz = uz; }
        }
        state.target = 'Low HP: fleeing';
      }
      const dx = fx + rx * 2, dz = fz + rz * 2;  // Layer 2x enemy repulsion on top
      const len = Math.hypot(dx, dz);
      return len > 1e-3 ? [dx / len, dz / len] : null;
    }

    // Priority 2: Summon boss at bossAtMin / fuse moves before leaving / enter portal after boss -> skip ult dive and altars
    const fp = getFusionPlan(run);
    const billMaxTime = cfg.fuseBeforeLeave ? 588 : 560;
    const billObj = cfg.useNpc && (run.stageTime || 0) < billMaxTime && fp.canFuseNow ?
      (run.interactables?.list || []).find((o) => o.kind === 'bill' && objectWeight(run, o) > 0) : null; // Moves ready to fuse and Bill's Machine is on the map
    // Basic Boss-Convergence Path Planner:
    //   Before boss summon: clear far-from-boss sectors first, then smoothly funnel exploration & looting into the boss-containing region as bossStartSec() nears.
    //   After boss defeat: converge remaining exploration/looting toward the exit portal as zone time runs down.
    const iaAll = run.interactables?.list || [];
    const bossAnchor = (!run.bossSpawned && cfg.bossAt3 && !isEndless(run) && !run.tower && !run.expedition)
      ? iaAll.find((o) => (o.kind === 'boss' || o.kind === 'shrine') && !o.used) || null
      : null;
    const goalAnchor = bossAnchor || (run.stageCleared && portalObj ? portalObj : null);
    const anchorProgress = bossAnchor
      ? Math.max(0, Math.min(1, (run.stageTime || 0) / Math.max(60, bossStartSec())))
      : (run.stageCleared && portalObj ? Math.max(0.45, Math.min(1, ((run.stageTime || 0) - 360) / 195)) : 0);

    // Track visited 5x5 map sectors per stage (shared by "Explore whole map for all zones" & Bill exploration)
    if (state.exploredStage !== run.stage) { state.exploredStage = run.stage; state.exploredCells = new Set(); state.exploredAllStage = -1; }
    const limExp = run.terrain?.walkLim || 90;
    const expSpan = Math.min(limExp * 0.76, 115);
    const expTotal = 25;
    if (state.exploredCells) {
      for (let gx0 = -2; gx0 <= 2; gx0++) {
        for (let gz0 = -2; gz0 <= 2; gz0++) {
          const cx0 = (gx0 / 2) * expSpan, cz0 = (gz0 / 2) * expSpan;
          if (Math.hypot(cx0 - p.x, cz0 - p.z) <= 22) state.exploredCells.add(`${gx0},${gz0}`);
        }
      }
    }
    const findNextSector = () => {
      let bestS = null, bestScore = Infinity;
      const anchorK = goalAnchor ? (-0.35 + anchorProgress * 1.2) : 0; // Early: visit far-from-boss side first; Late: sweep into boss region!
      for (let gx0 = -2; gx0 <= 2; gx0++) {
        for (let gz0 = -2; gz0 <= 2; gz0++) {
          if (state.exploredCells?.has(`${gx0},${gz0}`)) continue;
          const cx0 = (gx0 / 2) * expSpan, cz0 = (gz0 / 2) * expSpan;
          const d0 = Math.hypot(cx0 - p.x, cz0 - p.z);
          const dA = goalAnchor ? Math.hypot(cx0 - goalAnchor.x, cz0 - goalAnchor.z) : 0;
          const sc = d0 + anchorK * dA;
          if (sc < bestScore) { bestScore = sc; bestS = { x: cx0, z: cz0, visited: state.exploredCells?.size || 0, total: expTotal }; }
        }
      }
      return bestS;
    };
    const nextSector = (cfg.exploreMap || (cfg.fuseBeforeLeave && fp.canFuseNow && !billObj && !fp.billUsedHere)) ? findNextSector() : null;
    if (cfg.exploreMap && !nextSector && state.exploredAllStage !== run.stage) {
      state.exploredAllStage = run.stage;
      log(`Explored whole map (Stage ${run.stage || 1})`);
    }
    const wantExploreMap = !!(cfg.exploreMap && nextSector && state.exploredAllStage !== run.stage && (run.stageTime || 0) < 560);
    const wantExploreForBill = !!(cfg.fuseBeforeLeave && fp.canFuseNow && !billObj && !fp.billUsedHere && (run.stageTime || 0) < 575 && (fp.maxAttacks || fp.urgency >= 0.45));
    const urgent = !!billObj || (wantExploreForBill && (fp.maxAttacks || fp.urgency >= 0.65)) || (cfg.bossAt3 && bossTime(run) && !run.bossSpawned) || state.portalCamp || state.portalEscape ||
      (cfg.portal && !cfg.stayAtPortal && !wantExploreMap && run.stageCleared && state.clearedAt && performance.now() - state.clearedAt > 15000);

    // ---- Priority 3: Ultimate dive: when Ult is ready and HP is healthy -> dive into densest cluster (fired in frame()), then retreat ----
    const u0 = run.ult, nowD = performance.now();
    if (!capturing && !urgent && cfg.autoUlt && cfg.ultDive && u0?.ready && u0.active <= 0 && hp >= 0.5 && nowD > (state.diveBanUntil || 0) &&
        !(info.bossD != null && info.bossD < 16) && (run.stageTime || 0) < 570) {
      let bx = 0, bz = 0, bc = 0;                // Find enemy within 30m that has the most neighbors within 8m
      for (let a = 0; a < foes.length; a += 2) {
        if (Math.hypot(foes[a] - p.x, foes[a + 1] - p.z) > 30) continue;
        let c = 0;
        for (let j = 0; j < foes.length; j += 2) if (Math.abs(foes[j] - foes[a]) < 8 && Math.abs(foes[j + 1] - foes[a + 1]) < 8) c++;
        if (c > bc) { bc = c; bx = foes[a]; bz = foes[a + 1]; }
      }
      if (bc >= Math.max(5, Math.min(cfg.ultMin, 15))) {       // Only dive if cluster is dense enough
        if (!state.diveSince) state.diveSince = nowD;
        if (nowD - state.diveSince > 7000) { state.diveSince = 0; state.diveBanUntil = nowD + 10000; } // Give up for 10s if dive lasts >7s without firing
        else {
          const dx = bx - p.x, dz = bz - p.z, dd = Math.hypot(dx, dz) || 1;
          info.diving = true; info.diveFrom = [bx, bz]; info.diveD = dd; state.target = `Ult dive (${bc} enemies)`;
          return [dx / dd, dz / dd];
        }
      } else state.diveSince = 0;
    } else state.diveSince = 0;


    // ---- Priority 4: Altars: once inside the circle, finish charging to 100%; if aborted (fleeing / >60s / 12s stalled) -> ban altar for 2 min ----
    const nowA = performance.now(), iaList = run.interactables?.list || [];
    if (capturing && state.altar) state.altar = null;  // Yield to catching without banning the altar
    const prePurple = state.purpleTarget && !run.bossSpawned && bossTime(run);    // Charging purple altar before boss summon
    if (urgent && state.altar && !(prePurple && state.altar.o === state.purpleTarget)) banAltar(state.altar.o, 'heading to boss/portal');
    if (!state.altar && cfg.useMisc && !capturing && (!urgent || prePurple)) {           // Entered an altar's circle -> lock onto it
      for (const o of iaList) {
        if (o.kind !== 'altar' || o.used || o.data?.sealed || (state.altarBan.get(o) || 0) > nowA) continue;
        if (isPurple(o) && !purpleOk(run)) continue;                          // Skip purple altars unless allowed
        if (Math.hypot(o.x - p.x, o.z - p.z) < (o.r || 3) + 0.5) { state.altar = { o, since: nowA, best: o.charge ?? 0, bestAt: nowA }; log('Started charging altar'); break; }
      }
    }
    if (state.altar && !capturing) {
      const A = state.altar, o = A.o, ch = o.charge ?? 0, st0 = run.stageTime || 0;
      if (ch > A.best + 0.005) { A.best = ch; A.bestAt = nowA; }
      if (o.used || ch >= 1 || !iaList.includes(o)) { state.altar = null; if (o.used || ch >= 1) log('Altar fully charged'); }
      else if (nowA - A.since > 60000) banAltar(o, 'not full after 60s');
      else if (nowA - A.bestAt > 12000) banAltar(o, 'no progress for 12s');
      else if (st0 >= 565 || (cfg.bossAt3 && bossTime(run) && !run.bossSpawned && st0 >= 540)) banAltar(o, 'running out of time');
      else {
        const r0 = o.r || 3, dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(dx, dz) || 1;
        let gx = 0, gz = 0;
        if (d > r0 * 0.45) { gx = dx / d * 1.5; gz = dz / d * 1.5; }   // Pull back toward center if drifting out
        const av = Math.hypot(rx, rz);                                  // Allow slight dodging near center
        if (av > 1e-3) { const k = Math.min(1, av) * (d < r0 * 0.45 ? 0.8 : 0.3); gx += rx / av * k; gz += rz / av * k; }
        state.target = `Charging altar ${Math.round(ch * 100)}%`;
        const gl = Math.hypot(gx, gz);
        return gl > 0.05 ? [gx / gl, gz / gl] : null;
      }
    }

    // ---- Target selection: pick candidate with lowest (distance / weight * crowd penalty * boss-path bias) ----
    let best = null, bestCost = Infinity;
    const prevT = state.curTarget;               // Target selected on previous frame
    const pAnchorD = goalAnchor ? Math.hypot(goalAnchor.x - p.x, goalAnchor.z - p.z) : 0;
    const anchorRamp = (goalAnchor && anchorProgress >= 0.45 && pAnchorD > 18) ? ((anchorProgress - 0.45) / 0.55) : 0;
    const consider = (x, z, w, label, stay, keep, crowdK = 0.6, maxD = 110, next = 0) => { // keep = kiting distance; crowdK = crowd penalty factor; next = distance to next hop
      if (!(w > 0)) return;
      const d = Math.hypot(x - p.x, z - p.z);
      if (d > maxD) return;                      // Ignore targets beyond max range (map interactables have infinite range)
      let cost = (d + 2 + 0.5 * next) / w * (1 + crowdK * crowd(x, z)); // Include half the next-hop distance to chain nearby targets and minimize backtracking
      // Funnel looting & interactables smoothly toward the boss-containing region (or portal) in the second half of the zone
      if (anchorRamp > 0 && label !== 'Catch Pokémon' && label !== 'heal' && label !== 'berry') {
        const tAnchorD = Math.hypot(goalAnchor.x - x, goalAnchor.z - z);
        const delta = Math.max(-1, Math.min(1, (tAnchorD - pAnchorD) / Math.max(25, pAnchorD)));
        cost *= Math.max(0.65, 1 + delta * 0.42 * anchorRamp);
      }
      if (prevT && prevT.label === label && Math.hypot(prevT.x - x, prevT.z - z) < 1.5) cost *= 0.7; // Target hysteresis: 30% discount for current target to avoid jittering
      if (cost < bestCost) { bestCost = cost; best = { x, z, d, label, stay, keep }; }
    };
    const ia = run.interactables;
    // ---- Forced targets: summon boss at 3 min left; enter portal after boss is defeated ----
    let forced = null; state.wantHeal = false;
    const nearestObj = (kinds) => {              // Nearest unused interactable of given kinds (any distance)
      let o0 = null, d0 = Infinity;
      for (const o of ia?.list || []) if (kinds.includes(o.kind) && !o.used) { const d = Math.hypot(o.x - p.x, o.z - p.z); if (d < d0) { d0 = d; o0 = o; } }
      return o0;
    };
    if (cfg.bossAt3 && bossTime(run) && !run.bossSpawned) {
      // Require >= 65% HP before summoning (otherwise look for heals first); bypass HP check once stageTime >= 360s
      let g = null;                              // At 7 min: activate purple altar first (before 520s), then summon boss
      if ((run.stageTime || 0) < 520 && !isFinal(run)) for (const o of ia?.list || []) if (isPurple(o) && !o.used && objectWeight(run, o) > 0 && (!g || Math.hypot(o.x - p.x, o.z - p.z) < Math.hypot(g.x - p.x, g.z - p.z))) g = o;
      state.purpleTarget = g;
      const o = nearestObj(['boss', 'shrine']);
      if (g) forced = { x: g.x, z: g.z, label: g.kind === 'greed' ? 'greed' : 'Purple Altar', stay: g.kind === 'altar' };
      // Unconditional summon threshold aligned with bossStartSec() (boss rewards far outweigh healing/looting)
      else if (o && (hp >= 0.65 || (run.stageTime || 0) >= bossStartSec())) forced = { x: o.x, z: o.z, label: o.kind };
      else if (o) state.wantHeal = true;
    } else if (cfg.portal && run.stageCleared) {
      if (!state.clearedAt) state.clearedAt = performance.now();         // After boss dies: spend 15s collecting its drops
      if (performance.now() - state.clearedAt > 15000) {
        if (cfg.stayAtPortal && !state.portalEscape) {
          // Stay as long as possible: finish remaining map interactables & full-map exploration first (before 570s), then camp right at the portal until HP <= portalLeaveHp%
          const hasOtherWork = wantExploreMap || ((run.stageTime || 0) < 570 && (ia?.list || []).some((o) => o.kind !== 'portal' && objectWeight(run, o) > 0));
          if (!hasOtherWork && portalObj) {
            if (!state.portalCamp) { state.portalCamp = true; log(`Everything done — camping at portal (leave <= ${cfg.portalLeaveHp}% HP)`); }
            const pd = Math.hypot(portalObj.x - p.x, portalObj.z - p.z);
            forced = pd > 5
              ? { x: portalObj.x, z: portalObj.z, label: 'Portal Camp (returning)' }
              : { x: portalObj.x, z: portalObj.z, label: `Portal Camp (leave <= ${cfg.portalLeaveHp}% HP)`, keep: 3.5 };
          } else {
            state.portalCamp = false;
          }
        } else {
          // Normal exit: delay portal if fuseBeforeLeave needs Bill OR exploreMap still has unvisited sectors (while HP is safe & time permits)
          const delayForFuse = !!(cfg.fuseBeforeLeave && fp.canFuseNow && (billObj || wantExploreForBill) && hp * 100 > (cfg.portalLeaveHp || 35) && (run.stageTime || 0) < 585);
          const delayForExplore = !!(wantExploreMap && hp * 100 > Math.max(40, cfg.portalLeaveHp || 35) && (run.stageTime || 0) < 555);
          if (!delayForFuse && !delayForExplore) {
            // Open nearby free Poké Balls within 45m before entering portal (game prompts otherwise); ignore after 570s to exit before 600s
            const free = (ia?.list || []).filter((o) => !o.used && (o.kind === 'freechest' || (o.kind === 'chest' && o.data?.gift)) && Math.hypot(o.x - p.x, o.z - p.z) < 45)
              .sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
            const o = free && (run.stageTime || 0) < 570 ? free : nearestObj(['portal']);
            if (o) forced = { x: o.x, z: o.z, label: o.kind };
          }
        }
      }
    } else state.clearedAt = 0;

    // ===== 2026-12-02 Boss progression fix (0.10.51) =====
    // Symptom: milestone-spawned boss (run.boss.alive) was active, yet target stayed coin/freechest and stageTime hit 1860s without advancing.
    // Root causes:
    //   1) 0.10.51 changed run.endless/run.relay from booleans to objects -> !run.endless was always false -> stopped summoning bosses.
    //   2) Boss only had weight 6 in hunts, losing to nearby coins/chests.
    // Fix: whenever a boss is alive, make it a forced target (overriding loot/interactables/fusion) at 11m kiting range.
    //      Low-HP survival still takes precedence (guarded below); clears automatically once boss dies.
    // ===== 2026-12-05 Rift navigation (0.11.5 two-stage: use -> tear entrance -> approach & press E -> rift card -> start field) =====
    //   Verified in 0.11.5 source (build mx9dj4qd buildplan.js): use() only spawns entrance (8m ahead, 30s lifetime);
    //   nearEntrance() = distance < 3.4m && !busy; press E -> inspect() -> rift card modal (pick options[0]) -> openOnMap -> startField.
    //   Lower priority than boss / catching: fight boss first if active.
    if (state.wantRift && bossIdx < 0 && !capturing) {
      const rw = state.wantRift;
      const nowR = performance.now();
      const d = Math.hypot(rw.x - p.x, rw.z - p.z);
      if (d < 2.6) {
        // Inside trigger radius (game checks 3.4m; press slightly early for safety): open rift card
        state.wantRift = null;
        let opened = false;
        const rHook = window.__pbHooks?.riftInspect;
        const rFn = (rHook && run.rifts?.[rHook]) || run.rifts?.inspect;
        if (typeof rFn === 'function') { try { rFn.call(run.rifts); opened = true; } catch {} }
        if (!opened) tapKey(input, 'e', 'KeyE', 69);
        state.target = 'Interact with Rift Entrance';
        log('Reached rift entrance, pressing E for rift card');
      } else if (d > 22 && nowR - (state.riftGiveUpAt || 0) > 8000) {
        state.wantRift = null;  // Too far (won't make the 30s lifetime or already consumed) -> give up with 8s log cooldown
        state.riftGiveUpAt = nowR;
        log('Rift entrance too far / expired, giving up navigation');
      }
      else forced = { x: rw.x, z: rw.z, label: 'Heading to Rift Entrance' };
    }
    if (bossIdx >= 0 && en.alive[bossIdx]) {
      forced = { x: en.x[bossIdx], z: en.z[bossIdx], label: 'Fight Boss (Stage Progress)', keep: 11 };
    }
    // Priority 2: Fuse moves at Bill's Machine (or explore map to find Bill when ready at max attacks / urgent).
    // Strictly yields to active Bosses, Boss Summon window, and Catching Pokémon!
    const bossWindowNow = !!(cfg.bossAt3 && bossTime(run) && !run.bossSpawned);
    if (billObj && bossIdx < 0 && !bossWindowNow) {
      forced = { x: billObj.x, z: billObj.z, label: `bill (fuse ${Math.round(fp.urgency * 100)}%)` };
    } else if (wantExploreForBill && bossIdx < 0 && !bossWindowNow && !capturing) {
      let exBest = nextSector;
      if (!exBest && state.exploredCells) { state.exploredCells.clear(); exBest = findNextSector(); }
      if (exBest && (fp.maxAttacks || fp.urgency >= 0.65 || run.stageCleared)) {
        forced = { x: exBest.x, z: exBest.z, label: `Explore for Bill (${Math.round(fp.urgency * 100)}%)` };
      } else if (exBest) {
        consider(exBest.x, exBest.z, 12 + fp.urgency * 40 + (fp.maxAttacks ? 28 : 0), 'Explore for Bill', false, 0, 0.3, Infinity);
      }
    }
    if (capturing) {                             // Catching Pokémon: overrides all other targets
      if (capIdx >= 0) forced = { x: en.x[capIdx], z: en.z[capIdx], label: 'Catch Pokémon: throw Poké Ball', keep: 0 };
      else if (amigoPos) forced = { x: amigoPos.x, z: amigoPos.z, label: 'Catch Alpha: throw Friend Ball', keep: 0 };
      else if (capFight >= 0) forced = { x: en.x[capFight], z: en.z[capFight], label: 'Catch Pokémon: weaken', keep: 2.5, noOrbit: true };
      else forced = { x: en.x[alphaIdx], z: en.z[alphaIdx], label: 'Catch Alpha: defeat for Friend Ball', keep: 6 };
    }
    const lockIdx = capturing ? (capFight >= 0 ? capFight : alphaIdx >= 0 ? alphaIdx : -1) : -1;
    if (lockIdx >= 0) { run.lockTarget = lockIdx; state.lockSet = true; }           // Lock onto Pokémon being weakened to focus attacks
    else if (state.lockSet) { if (run.lockTarget >= 0) run.lockTarget = -1; state.lockSet = false; } // Release bot lock once done
    if (forced && (state.portalCamp || !(lowHp && danger > 0.15))) {   // Forced target (stay anchored while portal camping; otherwise prioritize survival if low HP and in danger)
      best = forced;
    } else {
      if (cfg.getMons && capIdx >= 0) consider(en.x[capIdx], en.z[capIdx], 10, 'Catch Pokémon'); // Weakened Pokémon: top priority to throw ball
      if (!lowHp) for (const [i, w, label, keep] of hunts) consider(en.x[i], en.z[i], w, label, false, keep); // Priority hunts (skip at low HP)
      // Full-map exploration across all zones (when cfg.exploreMap is enabled): sweep unvisited sectors while looting/fighting along the way
      if (wantExploreMap && !lowHp && nextSector) {
        consider(nextSector.x, nextSector.z, Math.max(cfg.fightW + 2.5, 7), `Explore map (${nextSector.visited}/${nextSector.total})`, false, 0, 0.35, Infinity);
      }
      // Combat leveling: XP mainly comes from kills; approach and orbit nearby enemies when healthy (boosted linearly when urgent to level moves for fusion)
      const fuseXpMul = (fp.needsLeveling && fp.urgency > 0.1) ? (1 + fp.urgency * 1.1) : 1;
      if (cfg.fight && !lowHp && nearD < 30) consider(p.x + nx, p.z + nz, cfg.fightW * fuseXpMul, 'Fight enemies', false, hurt ? cfg.fightDist + 3 : cfg.fightDist); // nx/nz points to nearest enemy
      const iaW = new Map();                     // Precompute all desired interactables and their weights
      if (ia?.list) for (const o of ia.list) { const w = objectWeight(run, o); if (w) iaW.set(o, w); }
      const iaPts = [...iaW.keys()];
      const nextHop = (o) => { let m = Infinity; for (const q of iaPts) if (q !== o) { const dd = Math.hypot(q.x - o.x, q.z - o.z); if (dd < m) m = dd; } return m === Infinity ? 0 : Math.min(m, 60); };
      for (const o of iaPts) {                   // Map interactables
        let w = iaW.get(o);
        const d = Math.hypot(o.x - p.x, o.z - p.z);
        w *= cfg.iaBoost;                        // Global interactable weight boost (adjustable in panel)
        // Free interactables: higher weight when closer — multiplied by 1 + 2*(1 - d/30), up to 3x at point-blank, 1x beyond 30m
        if (!PAID_KINDS.has(o.kind) || o.data?.gift) w *= 1 + 2 * Math.max(0, 1 - d / 30);
        consider(o.x, o.z, w, o.kind, NEEDS_STAY.has(o.kind), 0, 0.3, Infinity, nextHop(o)); // Map-wide range; factor in next hop to chain routes
      }
      const pk = run.pickups;                    // Ground pickups
      if (cfg.getLoot && pk) for (let i = 0; i < pk.n; i++) {
        if (!pk.alive[i]) continue;
        const kind = PICKUP_KINDS[pk.kind[i]];
        let w = PICKUP_W[kind] ?? 2;
        if (kind === 'heal') w = lowHp ? 9 : cfg.goalMode === 'heal' && hp < 0.96 ? 11 : state.wantHeal && hp < 0.65 ? 8 : hurt ? 7 : hp < 0.8 ? 3 : 0.5; // Heal: boosted in Heal goal or low HP
        if (kind === 'coin' && cfg.goalMode === 'gold') w = 14;                  // Gold Hoarder goal: prioritize coins strongly
        if (kind === 'xp') w = cfg.xpW * ((fp.needsLeveling && fp.urgency > 0.1) ? (1 + fp.urgency * 0.9) : 1); // XP orb weight (boosted when pushing Lv 8 fusion)
        consider(pk.x[i], pk.z[i], w, kind, false, 0, (kind === 'xp' || kind === 'coin') && !hurt ? 0.2 : 0.5); // Slight crowd penalty for XP/coins when healthy; avoid crowds when hurt
      }
      if (lowHp && best && best.label !== 'heal' && best.label !== 'berry' && danger > 0.15) best = null; // Only seek heals if low HP and in danger
      // Crowd clear (>= clearMin enemies within 15m): orbit the outer edge of the pack safely while keeping dodge repulsion active
      if (cfg.clearMob && !lowHp && hp >= 0.4) {
        let cx = 0, cz = 0, cn = 0;
        for (let j = 0; j < foes.length; j += 2) if (Math.hypot(foes[j] - p.x, foes[j + 1] - p.z) < 15) { cx += foes[j]; cz += foes[j + 1]; cn++; }
        if (cn >= cfg.clearMin) {
          cx /= cn; cz /= cn;
          let rad = 0; for (let j = 0; j < foes.length; j += 2) if (Math.hypot(foes[j] - p.x, foes[j + 1] - p.z) < 15) rad += Math.hypot(foes[j] - cx, foes[j + 1] - cz);
          rad /= cn;                             // Average radius of the pack
          best = { x: cx, z: cz, label: `Clear mob (${cn}, orbiting edge)`, keep: rad + (hurt ? 7 : 5) }; // Orbit 5m outside pack edge (7m if hurt)
        }
      }
    }

    state.curTarget = best ? { x: best.x, z: best.z, label: best.label } : null; // Save for next-frame target hysteresis
    let gx = 0, gz = 0;                          // Attraction vector toward target
    state.target = best ? best.label : '';
    if (best) {
      const dx = best.x - p.x, dz = best.z - p.z, d = Math.hypot(dx, dz) || 1;
      if (best.keep) {                           // Combat target: orbit at kiting distance so auto-attacks hit
        const ux = dx / d, uz = dz / d;
        const radial = d > best.keep + (best.noOrbit ? 0.5 : 1.5) ? 1.2 : d < best.keep - 1.5 ? -1 : 0; // Approach if too far, back off if too close
        const orbit = best.noOrbit ? 0 : 0.8;    // Capture target: stay close without orbiting
        gx += ux * radial - uz * orbit; gz += uz * radial + ux * orbit;           // Add tangential component to circle around target
      } else {
        const pull = best.stay && d < 2 ? 0 : 1.2; // Stand still once at altar center
        gx += dx / d * pull; gz += dz / d * pull;
      }
    } else if (nearD < Infinity && nearD > 7 && !lowHp) {   // Nothing to loot: move closer to enemies so auto-attacks reach
      const d = Math.hypot(nx, nz) || 1; gx += nx / d * 0.7; gz += nz / d * 0.7;
    } else if (nearD === Infinity) {             // No enemies visible: wander randomly
      wander += (Math.random() - 0.5) * 0.1;
      gx = Math.cos(wander) * 0.5; gz = Math.sin(wander) * 0.5;
    }
    // Avoid stepping into golden/purple altar circles (standing inside triggers charging)
    if (!purpleOk(run)) for (const o of run.interactables?.list || []) {
      if (!isPurple(o) || o.used) continue;
      const ox = p.x - o.x, oz = p.z - o.z, od = Math.hypot(ox, oz) || 1, rr = (o.r || 4.5) + 1.5;
      if (od < rr) { gx += ox / od * 2; gz += oz / od * 2; }
    }
    // Keep away from map edges
    const lim = run.terrain?.walkLim;
    if (lim) {
      const edge = (bossIdx >= 0 ? 0.7 : 0.85) * lim; // Stay farther from edges during boss fights to avoid getting cornered
      if (Math.abs(p.x) > edge) gx -= Math.sign(p.x) * (Math.abs(p.x) - edge) / (lim - edge) * 2;
      if (Math.abs(p.z) > edge) gz -= Math.sign(p.z) * (Math.abs(p.z) - edge) / (lim - edge) * 2;
    }
    // Dodging: always blend enemy repulsion with target attraction; stronger when low HP
    const k = lowHp ? 3 : capturing ? 0.4 : bossIdx >= 0 ? 1.8 : hurt ? 1.8 : best ? 1.2 : 1.6;
    let dx = gx + rx * k, dz = gz + rz * k;      // Final vector = attraction + repulsion
    if (lim) {                                   // Hugging boundary: remove outward component (slide along wall) and nudge inward
      if (Math.abs(p.x) > 0.93 * lim && Math.sign(dx) === Math.sign(p.x)) dx = -Math.sign(p.x) * 0.3;
      if (Math.abs(p.z) > 0.93 * lim && Math.sign(dz) === Math.sign(p.z)) dz = -Math.sign(p.z) * 0.3;
    }
    const len = Math.hypot(dx, dz);
    if (!(len > 1e-3)) return null;              // Near-zero (or NaN): stand still
    return [dx / len, dz / len];
  }

  // ==================== Per-Frame Update ====================
  // Called from the game's player update function via a conditional breakpoint that never pauses. run = run object, input = input object.
  function frame(run, input) {
    try {
      const now = performance.now();
      state.lastFrame = now;                     // Used by panel to check if actively in a run
      if (state.run !== run) {                   // Started a new run
        state.run = run;                         // Track current run (for auto-restart and panel)
        state.billSkipSig = null;                // Reset per-run transient state so nothing leaks from previous run
        state.billSoftlockTriedSig = null;
        state.billModal = null;
        state.billUsedStage = -1;
        state.exploredStage = -1;
        state.exploredAllStage = -1;
        state.exploredCells = new Set();
        state.runStarterSpecies = String(run.player?.starter || run.player?.baseSpecies || run.player?.species || run.player?.name || run.player?.id || '');
        state.lastGuideSpecies = '';
        try { state.syncActiveBuildItems?.(state.runStarterSpecies, true); } catch {}
        state.altar = null;
        state.wantRift = null;
        state.escapeFrom = null;
        state.sidestep = null;
        state.curTarget = null;
        state.stuckFor = 0;
        state.clearedAt = 0;
        state.portalCamp = false;
        state.portalEscape = false;
        state.autoPlanRecomputed = false;
        state.autoPickedStarter = null;
        state.autoPickedPlan = null;
        state.autoPickedMap = null;
        state.postRunClaimPending = false;
        state.postRunLabPending = false;
        state.postRunPhase = null;
        state.diveSince = 0;
        state.diveBanUntil = 0;
        state.wdAt = 0;
        state.wdModalSince = 0;
        state.lockSet = false;
        state.lastRift = 0;
        const orig = run.dispose;                // Wrap dispose() so we know when the run exits to the main menu
        if (typeof orig === 'function' && !run.__pbWrapped) {
          run.__pbWrapped = true;
          run.dispose = function (...a) { this.__pbDisposed = true; return orig.apply(this, a); };
        }
      }
      if (state.holdSpace) { input.keys.delete('Space'); state.holdSpace = false; }   // Release Space held by bot on previous frame
      const [ok, why] = checkAllowed(run);       // Ranked mode check
      state.allowed = ok; state.reason = why; state.runAllowed = ok;
      if (!ok) return;                           // Not allowed -> do nothing this frame
      if (run.state !== 'play' || run.player?.dead) return;  // Do nothing while paused or dead

      const info = { danger: 0, close: 0, near10: 0, bossNear: false, bossD: null, fleeing: false, escaping: false };
      let dir = steer(run, info, input);         // Compute direction & situational stats (still needed for Ult even if autoMove is off)

      // --- Rift Automation (2026-12-05 updated for 0.11.5: use -> tear entrance -> approach & press E -> rift card -> start field) ---
      // Mechanic change (verified in 0.11.5 build mx9dj4qd buildplan.js):
      //   0.11.1: use(fused) called openField()->startField() immediately.
      //   0.11.5: use(fused) -> spotAhead() (8m ahead) -> openTear() -> buildEntrance() spawning entrance={x,z,tier,type,life:30,options,alphaIds,fused};
      //           30s countdown before auto-closing; within 3.4m (nearEntrance) press E -> inspect() -> riftCard modal -> openOnMap() -> startField on current map.
      // Bot two-stage strategy:
      //   1) No field, no entrance, have incense -> rf.use(wantFused) -> set state.wantRift={x,z} to navigate.
      //   2) Press E when close (wantRift branch in steer) -> handleModal picks options[0] to start field.
      //   3) Once consumed/expired, rf.entrance becomes null -> open next rift on next cycle.
      //   20s cooldown; skips during boss fights / sanctuary / stage 4.
      const rf = run.rifts;
      // 2026-12-04 yield optimization: yield rifts to boss during boss summon window (stageTime >= 360 and boss not yet spawned).
      //   Boss stardust/run is 2.5-4x higher than no-boss runs; don't open new rifts or overwrite target during the summon window.
      const bossWindow = !!(cfg.bossAt3 && bossTime(run) && !run.bossSpawned);
      if (cfg.rifts !== false && rf && run.state === 'play') {
        const field = rf.field;
        const inField = !!(field && field.phase);   // Rift field active on current map (waves/alpha phase)
        if (inField) {
          // Rift field active: don't open another; alphas are handled by regular combat logic
          //   Preserve boss navigation target during boss summon window
          if (!bossWindow) state.target = (state.target === 'boss' || state.target === 'Rift Alpha') ? state.target : 'Fighting in Rift Field';
          state.wantRift = null;
        } else if (rf.entrance) {
          // 0.11.5 two-stage: tear entrance already exists on map -> navigate there and press E
          //   Even during boss window, still enter an already-opened tear before its 30s timer wastes 1 incense
          if (!state.wantRift) state.wantRift = { x: rf.entrance.x, z: rf.entrance.z, at: now };
          if (!bossWindow) state.target = (state.target === 'boss' || state.target === 'Rift Alpha') ? state.target : 'Heading to Rift Entrance';
        } else if (!bossWindow && !rf.busy && now - (state.lastRift || 0) > 20000 && (run.stageTime || 0) > 55 &&
                   !run.sanctuary && !(run.stage >= 4 && !isEndless(run)) && !run.boss?.alive) {
          const incense = run.incense || 0;
          const minIncense = cfg.saveIncense3 ? 3 : 1;
          if (incense >= minIncense) {
            // canFuse is a getter that may depend on internal fuseOn state -> check incense >= 3 directly
            const wantFused = incense >= 3;
            try {
              if (typeof rf.use === 'function') rf.use(wantFused); // 0.11.5: use() only creates the tear entrance; approach & press E to start
              else tapKey(input, wantFused ? 'x' : 'c', wantFused ? 'KeyX' : 'KeyC', wantFused ? 88 : 67);
              state.lastRift = now;
              // entrance is created synchronously on the same frame -> pass coordinates to navigation
              if (rf.entrance) state.wantRift = { x: rf.entrance.x, z: rf.entrance.z, at: now };
              log(wantFused ? `Opened Fused Rift tear (${incense} incense)` : `Opened Normal Rift tear (${incense} incense)`);
            } catch (e) {
              tapKey(input, wantFused ? 'x' : 'c', wantFused ? 'KeyX' : 'KeyC', wantFused ? 88 : 67);
              state.lastRift = now - 15000;
            }  // Retry after 5s on error
          }
        }
      }

      // --- Auto Ultimate (R): save until enemies cluster ---
      // Cast when any condition holds: enemies within 10m >= threshold; boss within 15m; critical HP (<30%) with >=5 nearby; or Ult dive reached cluster
      const u = run.ult, hpR = run.player.hp / run.player.maxHp;
      if (cfg.autoUlt && u && u.ready && u.active <= 0 && now - state.lastUlt > 1000 &&
          (info.near10 >= cfg.ultMin || info.bossNear || (hpR < 0.3 && info.near10 >= 5) ||
           (info.diving && info.near10 >= 5 && (info.diveD < 4 || now - state.diveSince > 3500)))) { // Ult dive: fire once inside cluster or after 3.5s
        state.lastUlt = now;
        let fired = false;
        if (typeof u.fire === 'function') { try { u.fire(); fired = true; } catch {} }
        if (!fired) tapKey(input, 'r', 'KeyR', 82);
        log(`Cast Ultimate (${info.near10} nearby${info.bossNear ? ', boss nearby' : ''})`);
        if (cfg.ultDive && !info.bossNear) {     // After casting Ult: retreat away from cluster for 3s
          const pp = run.player.pos, nb = info.diveFrom || [pp.x - (dir?.[0] || 0), pp.z - (dir?.[1] || 0)];
          state.escapeFrom = { x: nb[0], z: nb[1], until: now + 3000, label: 'Retreating after Ult' };
        }
        state.diveSince = 0;
      }

      // --- Mega Evolution / Forma Máxima (F): transform based on cfg.formMode ---
      // Verified in 0.11.1 source (dexmoves Ol class):
      //   get ready() = charges>0 && !on && !player.dead && !locked; fire() transforms directly without checking ready.
      //   Check ready ourselves and call forms.fire() directly (with KeyF fallback if obfuscated).
      const fm = run.forms;
      const fmReady = !!fm && (typeof fm.ready === 'boolean' ? fm.ready : (fm.charges > 0 && !fm.on && !fm.active && !run.player?.dead && !fm.locked));
      const formBossIdx = run.boss?.alive ? run.boss.bossIndex : -1;
      const formBossAlive = formBossIdx >= 0 && run.enemies?.alive?.[formBossIdx];
      const inRiftField = !!(run.rifts?.inField || run.rifts?.active);
      const lateOrCamp = (state.portalCamp || (run.stageTime || 0) >= 540 || isEndless(run)) && info.near10 >= 1;
      const formEmergency = (hpR < 0.45 && info.near10 >= 4) || info.near10 >= Math.max(20, cfg.ultMin);
      const formMode = cfg.formMode || 'smart';
      const formReason = formBossAlive ? 'boss fight'
        : formMode === 'always' && info.near10 >= 1 ? 'ready'
        : formMode === 'smart' && inRiftField && info.near10 >= 1 ? 'rift field'
        : formMode === 'smart' && lateOrCamp ? (state.portalCamp ? 'portal camp' : 'late wave')
        : formMode === 'smart' && formEmergency ? (hpR < 0.45 ? 'low HP' : 'dense crowd')
        : '';
      if (cfg.autoForm && fmReady && now - state.lastForm > 4000 && formReason) {
        state.lastForm = now;
        let transformed = false;
        if (typeof fm.fire === 'function') { try { fm.fire(); transformed = true; } catch {} }
        if (!transformed) tapKey(input, 'f', 'KeyF', 70);
        log(`Mega / Max Form (${formReason}, charges: ${fm.charges ?? '?'})`);
      }

      // --- Catch Pokémon: throw ball when weakened Pokémon is within 9m ---
      // Uses live-detected throw method if available, falling back to async KeyE dispatch so obfuscation changes never break catching.
      const tryThrow = (obj, hookKey, label) => {
        const hookName = window.__pbHooks?.[hookKey];
        const fn = (hookName && obj[hookName]) || obj.throwBall || obj.$303d3r;
        const prevState = obj.state;
        if (typeof fn === 'function') {
          try { fn.call(obj); } catch {}
          if (obj.state !== prevState) { log(`Threw ${label}`); return; }
        }
        tapKey(input, 'e', 'KeyE', 69);
        log(`Threw ${label} (KeyE)`);
      };
      const cap = run.capture;
      const capIdxNow = cap?.state === 'weakened' ? cap.index : -1;
      const capDist = capIdxNow >= 0 && run.player?.pos && run.enemies
        ? Math.hypot(run.enemies.x[capIdxNow] - run.player.pos.x, run.enemies.z[capIdxNow] - run.player.pos.z) : Infinity;
      const canCapThrow = !!cap && (typeof cap.canThrow === 'function'
        ? (() => { try { return !!cap.canThrow(); } catch { return capIdxNow >= 0 && capDist < 9.5; } })()
        : (capIdxNow >= 0 && capDist < 9.5));
      if (cfg.getMons && canCapThrow && now - state.lastThrow > 1000) {
        state.lastThrow = now;
        tryThrow(cap, 'capThrow', 'Poké Ball');
      }
      const al = run.allies;
      const alIdxNow = (al?.state === 'down' || al?.state === 'downed') && typeof al.down === 'number' ? al.down : -1;
      const alDist = alIdxNow >= 0 && run.player?.pos && run.enemies
        ? Math.hypot(run.enemies.x[alIdxNow] - run.player.pos.x, run.enemies.z[alIdxNow] - run.player.pos.z) : Infinity;
      const canAllyThrow = !!al && !teamFull(run) && (typeof al.canThrow === 'function'
        ? (() => { try { return !!al.canThrow(); } catch { return alIdxNow >= 0 && alDist < 9.5; } })()
        : (alIdxNow >= 0 && alDist < 9.5));
      if (cfg.getMons && canAllyThrow && now - state.lastThrow > 1000) { // Skip if ally team is full; throw Friend Ball at downed Alpha
        state.lastThrow = now;
        tryThrow(al, 'allyThrow', 'Friend Ball');
      }

      // --- Auto Interact (E): interact when standing next to a desired object ---
      const ia = run.interactables, near = ia?.nearest;     // nearest = object currently in E range
      const busyForced = state.target === 'boss' || state.target === 'shrine' || state.target === 'portal'; // Rushing to summon boss or enter portal
      const throwingNow = cfg.getMons && (canCapThrow || canAllyThrow); // Prioritize ball throw over nearby interactables
      const useCd = state.portalEscape && near?.kind === 'portal' ? 350 : 800; // Snappier E presses when escaping via portal
      if (!throwingNow && near && !NEEDS_STAY.has(near.kind) && !WALK_ONLY.has(near.kind) && !(busyForced && NPC_KINDS.has(near.kind)) && objectWeight(run, near) > 0 && now - state.lastUse > useCd) {
        state.lastUse = now;
        state.visited.set(near, now);            // Remember to avoid repeating the same object
        state.session = { kind: near.kind, start: now, acted: false }; // Track who opened the modal and whether we acted
        if (near.kind === 'boss' || near.kind === 'shrine') state.escapeFrom = { x: near.x, z: near.z, until: now + 4000 }; // Retreat after summoning boss
        let okUse = false;
        if (typeof ia.interact === 'function') { try { ia.interact(near); okUse = true; } catch {} }
        if (!okUse) tapKey(input, 'e', 'KeyE', 69);
        log('Interact: ' + cn(near.kind));
      }

      // --- Watchdog: if player hasn't moved >3m in watchMin minutes -> genuinely stuck, restart run ---
      // 2026-12-04: moved before autoMove check so watchdog operates independently of autoMove toggle
      const wp = run.player.pos;
      if (state.portalCamp || !state.wdAt || Math.hypot(wp.x - state.wdX, wp.z - state.wdZ) > 3) { state.wdX = wp.x; state.wdZ = wp.z; state.wdAt = now; }
      else if (cfg.watchdog && now - state.wdAt > cfg.watchMin * 60000) { state.wdAt = now; restartRun(run, `no movement for ${cfg.watchMin} min`); return; }

      if (!cfg.autoMove) return;                 // Auto-move disabled -> do not take over movement
      if (input.stickX || input.stickY) return;  // Gamepad/touch stick active -> yield to player

      // --- Auto Dodge (Shift dash): when surrounded at point-blank ---
      const nearBoss = info.bossD != null && info.bossD < 7;            // Boss is close
      const dodgeCd = info.fleeing || nearBoss || info.escaping ? 1200 : 2000;  // Dash more frequently when fleeing, near boss, or retreating
      if (cfg.autoDodge && run.player.grounded && (nearBoss || info.escaping || (info.fleeing ? info.close >= 1 : info.close >= 3 || info.danger > 4)) && now - state.lastDodge > dodgeCd) {
        state.lastDodge = now;
        input.pressed.add('ShiftLeft');          // Equivalent to tapping Left Shift; read by game later in the same frame
      }

      // --- Auto Jump + Anti-Stuck ---
      let moveDir = dir;
      const pl = run.player, pos = pl.pos;
      if (now - state.stuckAt > 500) {           // Check displacement every 0.5s
        const moved = Math.hypot(pos.x - state.stuckX, pos.z - state.stuckZ);
        state.stuckFor = dir && moved < 0.4 ? state.stuckFor + 0.5 : 0; // Trying to move with negligible displacement -> stuck
        state.stuckX = pos.x; state.stuckZ = pos.z; state.stuckAt = now;
        const limE = run.terrain?.walkLim || 1e9;
        const atEdge = Math.abs(pos.x) > 0.88 * limE || Math.abs(pos.z) > 0.88 * limE;   // At map edge
        if (atEdge && state.stuckFor >= 1 && dir) {  // Stuck at map edge for 1s: break out inward
          const b = breakoutDir(run);
          state.sidestep = { x: b[0], z: b[1], until: now + 2500 };
          state.stuckFor = 0; log('Trapped at edge, breaking out');
          if (cfg.autoDodge && pl.grounded && now - state.lastDodge > 800) { state.lastDodge = now; input.pressed.add('ShiftLeft'); } // Dash out
        } else if (state.stuckFor >= 2 && dir) { // Stuck mid-map for 2s despite jumping: sidestep left/right for 1.2s
          const s = Math.random() < 0.5 ? 1 : -1;
          state.sidestep = { x: -dir[1] * s, z: dir[0] * s, until: now + 1200 };
          state.stuckFor = 0; log('Stuck on obstacle, sidestepping');
        }
      }
      if (state.sidestep && now < state.sidestep.until) moveDir = [state.sidestep.x, state.sidestep.z];
      const stuck = state.stuckFor >= 0.5;
      if (cfg.autoJump && moveDir && (cfg.jumpMode === 'always' || stuck)) {
        if (pl.grounded) input.pressed.add('Space');                                 // Grounded: jump
        else if (stuck && pl.jumpsLeft > 0 && pl.vel?.y < 0) input.pressed.add('Space'); // Stuck & falling: double-jump
        if (stuck && !pl.grounded && (pl.floats || pl.types?.includes?.('flying')) && !input.keys.has('Space')) {
          input.keys.add('Space'); state.holdSpace = true;                           // Flying/floating Pokémon: hold Space to glide onto ledges
        }
      }

      if (!moveDir) return;
      dir = moveDir;
      const yaw = run.camYaw || 0;               // Camera horizontal yaw; movement input is camera-relative
      // In-game basis: forward = (-sin yaw, -cos yaw), right = (cos yaw, -sin yaw)
      const fwd = dir[0] * -Math.sin(yaw) + dir[1] * -Math.cos(yaw);
      const right = dir[0] * Math.cos(yaw) + dir[1] * -Math.sin(yaw);
      input.stickX = right; input.stickY = fwd;  // Write virtual stick; keyboard arrows/WASD override it
    } catch (e) {
      // Never crash the game; record a throttled error fingerprint and log it to the panel so breakage after updates is visible
      try {
        const tNow = performance.now();
        if (tNow - (state.lastErrLog || 0) > 30000) {
          state.lastErrLog = tNow;
          state.lastError = String(e?.message || e).slice(0, 120);
          log('Err: ' + state.lastError.slice(0, 60));
        }
      } catch {}
    }
  }

  // ==================== Auto-Selection ====================
  const FARM = { xpGain: 6, gold: 6, luck: 4, pickupRange: 2 };        // Farm strategy: prioritize XP & gold, then luck & pickup range
  const BAD = { difficulty: -30, eliteSpawn: -20, enemyAmount: -30, eliteDamage: -10 }; // Difficulty-increasing stats: penalized unless allowCurse/curse priority is active
  const DPS = { damage: 5, attackSpeed: 5, area: 3, projectiles: 4, critChance: 3, critDamage: 2, special: 3, physical: 3, maxHp: 2, armor: 2 }; // Bonus for offense and survivability stats
  const STAT_DEFS = [
    { key: 'luck', label: 'Luck', stats: ['luck'], re: /\bluck\b|suerte|幸运|幸運/i },
    { key: 'xpGain', label: 'XP Gain', stats: ['xpGain', 'xp'], re: /\bxp\b|\bexp\b|experiencia|经验|經驗/i },
    { key: 'gold', label: 'Gold', stats: ['gold', 'coin'], re: /\bgold\b|\boro\b|金币|金幣|金钱/i },
    { key: 'damage', label: 'Damage', stats: ['damage', 'special', 'physical'], re: /\bdamage\b|daño|伤害|傷害|攻击/i },
    { key: 'attackSpeed', label: 'Atk Spd', stats: ['attackSpeed', 'cooldown'], re: /attack\s*speed|cooldown|velocidad de ataque|攻速|冷却/i },
    { key: 'crit', label: 'Crit', stats: ['critChance', 'critDamage'], re: /\bcrit|crít|暴击|暴擊/i },
    { key: 'area', label: 'Area', stats: ['area', 'size'], re: /\barea\b|área|范围|範圍/i },
    { key: 'projectiles', label: 'Proj', stats: ['projectiles', 'projectile'], re: /projectile|proyectil|弹道|投射/i },
    { key: 'moveSpeed', label: 'Speed', stats: ['moveSpeed', 'speed'], re: /move\s*speed|\bspeed\b|velocidad|移速|速度/i },
    { key: 'pickupRange', label: 'Magnet', stats: ['pickupRange', 'magnet'], re: /pickup|magnet|alcance|拾取|磁/i },
    { key: 'survival', label: 'HP/Armor', stats: ['maxHp', 'armor', 'regen', 'shieldMax', 'overheal', 'lifesteal', 'evasion', 'heal'], re: /max\s*hp|armor|regen|shield|lifesteal|vida|armadura|血量|护甲/i },
    { key: 'curse', label: 'Curse/Diff', stats: ['difficulty', 'enemyAmount', 'eliteSpawn', 'eliteDamage'], re: /difficulty|curse|elite\s*spawn|enemy\s*amount|dificultad|maldición|难度|诅咒/i },
  ];
  const prioList = () => Array.isArray(cfg.prioStats) ? cfg.prioStats : [];
  const prioStatMatch = (stats) => {
    const active = prioList();
    if (!active.length || !stats?.length) return false;
    for (const k of active) {
      const def = STAT_DEFS.find((d) => d.key === k);
      if (def && stats.some((s) => def.stats.includes(s))) return true;
    }
    return false;
  };
  const prioTextMatch = (text) => {
    const active = prioList();
    if (!active.length || !text) return false;
    for (const k of active) {
      const def = STAT_DEFS.find((d) => d.key === k);
      if (def && def.re.test(text)) return true;
    }
    return false;
  };
  const curseAllowed = () => !!cfg.allowCurse || prioList().includes('curse');
  const farmBonus = (stats) => Math.max(0, ...(stats || []).map((s) => FARM[s] || 0));

  // ---- Build & Item Synergy Analyzer (Physical vs Special, Types, Lv 8 Fusion Push, Goal Mode, League Target) ----
  const BUILD_KEY = 'pbBot.lastBuild.v1';
  function analyzeBuild(run) {
    const pl = run?.player;
    if (!pl) return null;
    const moves = (pl.moves || []).filter(Boolean);
    let physMoves = 0, specMoves = 0, fusibleReadyCount = 0;
    const nearFuseSlots = new Set();
    const types = new Set();
    if (Array.isArray(pl.types)) pl.types.forEach((t) => t && types.add(String(t).toLowerCase()));
    (pl.moves || []).forEach((m, idx) => {
      if (!m) return;
      const d = m.def || {};
      if (d.type) types.add(String(d.type).toLowerCase());
      if (Array.isArray(d.types)) d.types.forEach((t) => t && types.add(String(t).toLowerCase()));
      const cat = String(d.cat || d.category || d.split || d.dmgType || d.kind || '').toLowerCase();
      const nm = String(d.name || d.id || '').toLowerCase();
      if (/spec|sp\.?atk/.test(cat)) specMoves++;
      else if (/phys|atk/.test(cat)) physMoves++;
      else if (/beam|pulse|psychic|fire|flame|ember|thunder|bolt|ice|blizzard|shadow|water|surf|hydro|solar|hyper|blast|aura|energy|wave|storm|ray|sphere|wind|leaf|petal|spore|sludge|acid|dragon\s*breath|meteor|moon|dazzl|flash/.test(nm)) specMoves++;
      else if (/punch|kick|claw|slash|bite|crunch|tackle|slam|fang|crush|smash|strike|chop|throw|horn|tail|wing|peck|drill|quake|rock|stone|iron|steel|blade|hammer|whip|vine|seed|quick|extreme|aerial|acro/.test(nm)) physMoves++;
      const standalone = !d.fusion && !m.link && !(m.parents?.length) && !['random', 'weather', 'fusion'].includes(d.arch);
      if (standalone) {
        if ((m.level || 0) >= 8) fusibleReadyCount++;
        else if ((m.level || 0) >= 4) nearFuseSlots.add(idx);
      }
    });
    const dominant = specMoves > physMoves ? 'special' : physMoves > specMoves ? 'physical' : 'mixed';
    const slots = pl.moveSlots ?? pl.moves?.length ?? 5;
    const emptySlots = (pl.moves || []).filter((m, i) => i < slots && !m).length;
    const itemCount = pl.items?.size ?? (Array.isArray(pl.items) ? pl.items.length : 0);
    const needSustain = (run.stage || 1) >= 2 && (pl.armor || 0) < 3 && (pl.maxHp || 100) < 170;
    const summary = {
      species: String(pl.species || pl.name || pl.id || 'Partner'),
      level: pl.level || 1,
      stage: run.stage || 1,
      dominant, physMoves, specMoves,
      types: [...types],
      moveCount: moves.length, emptySlots, itemCount,
      nearFuse: nearFuseSlots.size, fusibleReadyCount, needSustain,
      moves: (pl.moves || []).filter(Boolean).map((m) => ({ name: m.def?.name || m.def?.id || 'Move', level: m.level || 1, type: m.def?.type || '' })),
      at: Date.now(),
    };
    state.lastBuild = summary;
    try { localStorage.setItem(BUILD_KEY, JSON.stringify(summary)); } catch {}
    return { ...summary, nearFuseSlots };
  }
  function goalBonus(stats, text, o, run) {
    const gm = cfg.goalMode || 'auto';
    const tgt = cfg.leagueTarget;
    if (gm === 'off' && !tgt) return 0;
    const st = stats || [];
    const txt = (text || '').toLowerCase();
    const b = run ? analyzeBuild(run) : null;
    let g = 0;
    // 1) Auto Build Synergy: match Physical/Special scaling, push Lv 4-7 moves toward Lv 8 fusion, patch low sustain
    if (gm !== 'off' && b) {
      const hasSpec = st.includes('special') || /\bspecial\b|sp\.?\s*atk|choice\s*specs|twisted\s*spoon|soul\s*dew|特攻/i.test(txt);
      const hasPhys = st.includes('physical') || /\bphysical\b|choice\s*band|muscle\s*band|protein|物攻/i.test(txt);
      if (b.dominant === 'special') {
        if (hasSpec) g += 1200;
        if (hasPhys && !hasSpec) g -= 800;
      } else if (b.dominant === 'physical') {
        if (hasPhys) g += 1200;
        if (hasSpec && !hasPhys) g -= 800;
      }
      if (o?.kind === 'upMove' && b.nearFuseSlots?.has(o.slot)) g += gm === 'fusion' ? 3500 : 1800;
      if (gm === 'fusion' && o?.kind === 'newMove' && (b.nearFuseSlots.size + b.fusibleReadyCount) >= 2) g -= 1500;
      if (b.needSustain && (st.some((x) => LIVE.has(x)) || /max\s*hp|armor|regen|lifesteal|shield|vida|armadura|血量|护甲/i.test(txt))) g += 600;
    }
    // 1b) Linear Pre-Exit Move Fusion Urgency (cfg.fuseBeforeLeave): scales linearly 0 -> +9000 as zone time nears 0
    if (run && cfg.fuseBeforeLeave) {
      const fp = getFusionPlan(run);
      if (fp.needsLeveling && fp.urgency > 0) {
        if (o?.kind === 'upMove') {
          const mv = run.player?.moves?.[o.slot];
          const isSt = mv && !mv.def?.fusion && !mv.link && !(mv.parents?.length) && !['random', 'weather', 'fusion'].includes(mv.def?.arch) && (mv.level || 0) < 8;
          if (isSt) {
            const pairMul = fp.topPairSlots.has(o.slot) ? 1.0 : 0.72;
            g += Math.round(fp.urgency * 9000 * pairMul);
          }
        } else if (o?.kind === 'newMove' && fp.urgency > 0.3 && fp.standalone.length >= 2) {
          g -= Math.round(fp.urgency * 2200);    // Prefer upgrading existing moves to Lv 8 over diluting slots when urgent
        }
      }
      // Boost planned fusion ingredient moves when cfg.usePlan is on so we assemble combinable pairs first
      if (cfg.usePlan && state.activeBuildFusionMoveNames?.size && (o?.kind === 'newMove' || o?.kind === 'upMove')) {
        const mvNm = o.kind === 'newMove' ? String(o.name || o.id || '') : String(run.player?.moves?.[o.slot]?.def?.name || run.player?.moves?.[o.slot]?.def?.id || '');
        const mvK = mvNm.toLowerCase().replace(/[^a-z0-9]/g, '');
        if (mvK && state.activeBuildFusionMoveNames.has(mvK)) g += 3000;
      }
    }
    // 2) Active Goal Mode boosts
    if (gm === 'heal' && (st.some((x) => LIVE.has(x)) || /heal|regen|lifesteal|overheal|max\s*hp|curar|vida|恢复|生命/i.test(txt))) g += 3500;
    if (gm === 'gold' && (st.includes('gold') || st.includes('luck') || /\bgold\b|coin|luck|oro|suerte|金币|幸运/i.test(txt))) g += 3500;
    if (gm === 'catch' && (st.includes('luck') || /\bluck\b|catch|capture|shiny|suerte|幸运|捕获/i.test(txt))) g += 3500;
    if (gm === 'fusion' && (st.includes('xpGain') || /\bxp\b|\bexp\b|fusion|经验|融合/i.test(txt))) g += 2000;
    if (gm === 'clear') {
      if (st.some((x) => DMG.has(x))) g += 1500;
      if (st.some((x) => LIVE.has(x))) g += 900;
    }
    if (gm === 'stardust') {
      // Stardust Grind: maximize reliable Hard/Nightmare + 3-Seal Boss + Fused Rift clears + achievement progression
      if (st.some((x) => DMG.has(x))) g += 1500;
      if (st.includes('xpGain') || st.includes('luck') || /\bluck\b|\bxp\b|stardust|dust/i.test(txt)) g += 1000;
      if (st.some((x) => LIVE.has(x))) g += 700;
    }
    // 3) Specific Tuned League / Dust Challenge criteria boosts (optional via cfg.inRunCriteriaDraft)
    if (tgt && cfg.inRunCriteriaDraft !== false) {
      if (Array.isArray(tgt.types) && tgt.types.some((tp) => txt.includes(tp))) g += 3500;
      const tags = tgt.tags || [];
      if (tags.includes('heal') && (st.some((x) => LIVE.has(x)) || /heal|regen|lifesteal|overheal|\bhp\b|curar|恢复/i.test(txt))) g += 3000;
      if (tags.includes('gold') && (st.includes('gold') || /\bgold\b|coin|pay\s*day|oro|金币/i.test(txt))) g += 3000;
      if (tags.includes('crit') && (st.includes('critChance') || st.includes('critDamage') || /\bcrit|crít|暴击/i.test(txt))) g += 3000;
      if (tags.includes('burn') && /burn|fire|flame|ember|inferno|scorching|quemar|灼烧/i.test(txt)) g += 3000;
      if (tags.includes('poison') && /poison|toxic|venom|sludge|acid|veneno|中毒/i.test(txt)) g += 3000;
      if (tags.includes('freeze') && /freeze|frost|ice|blizzard|chill|congel|冰冻/i.test(txt)) g += 3000;
      if (tags.includes('paralyze') && /paraly|thunder|electric|shock|volt|spark|paral|麻痹/i.test(txt)) g += 3000;
      if (tags.includes('catch') && (st.includes('luck') || /\bluck\b|ball|catch|shiny|suerte|幸运/i.test(txt))) g += 2500;
      if ((tags.includes('fusion') || tags.includes('level')) && (st.includes('xpGain') || /\bxp\b|\bexp\b|fusion|evolv|经验|融合/i.test(txt))) g += 2200;
      if (tags.includes('survive') && (st.some((x) => LIVE.has(x)) || /armor|shield|max\s*hp|regen|lifesteal|evasion/i.test(txt))) g += 2200;
      if ((tags.includes('boss') || tags.includes('kills') || tags.includes('damage') || tags.includes('rift')) && (st.some((x) => DMG.has(x)) || /damage|attack\s*speed|projectile|area|pierce|cooldown/i.test(txt))) g += 1800;
      if (tags.includes('items') && (st.includes('gold') || st.includes('luck') || /luck|gold|shop|discount|reroll/i.test(txt))) g += 1800;
    }
    return g;
  }

  // Card priority (farm mode): Build Plan > Favorite > Priority Stat (+4500) > Goal/Build Synergy > new move (3000) > gold/XP (1000) > rarity*100 > damage 50 > speed 20 > survival 10
  const ECO = new Set(['gold', 'xpGain']);
  const DMG = new Set(['damage', 'attackSpeed', 'critChance', 'critDamage', 'area', 'projectiles', 'special', 'physical', 'duration', 'statusChance', 'pierce', 'cooldown']);
  const SPD = new Set(['moveSpeed', 'speed']);
  const LIVE = new Set(['maxHp', 'armor', 'regen', 'shieldMax', 'overheal', 'lifesteal', 'evasion', 'heal']);
  function tier(stats, noBad = false, text = '', o = null, run = state.run) { // noBad = true: do not penalize difficulty stats (blessings or allowCurse)
    let t = 0;
    for (const st of stats || []) t = Math.max(t, ECO.has(st) ? 1000 : DMG.has(st) ? 50 : SPD.has(st) ? 20 : LIVE.has(st) ? 10 : st === 'luck' || st === 'pickupRange' ? 5 : 0);
    if (prioStatMatch(stats)) t += 4500;
    t += goalBonus(stats, text, o, run);
    if (!noBad && !curseAllowed() && (stats || []).some((st) => BAD[st])) t -= 2000;
    return t;
  }
  function score(o, stat, domEl = null, run = state.run) { // Score a level-up card; stat = vitamin stat boosted
    const r = (o.rarity ?? 0);
    const move = o.kind === 'newMove' || o.kind === 'upMove';
    const isStat = o.kind === 'newVit' || o.kind === 'upVit';
    const txt = domEl?.textContent || '';
    const prio = (prioStatMatch([stat]) || prioTextMatch(txt)) ? 4500 : 0;
    const gb = goalBonus(stat ? [stat] : [], txt, o, run);
    if (cfg.prefer === 'farm') {                 // Farm rewards while staying strong
      const pl = run?.player;
      const freeSlot = pl ? pl.moves.filter((m, i) => i < (pl.moveSlots ?? pl.moves.length) && !m).length > 0 : true; // Open move slot available
      let s = r * 100 + tier(stat ? [stat] : [], false, txt, o, run); // Priority Stat > Build/Goal Synergy > Gold/XP > rarity > damage > speed > survival
      if (o.kind === 'newMove') s += freeSlot ? 3000 : 0;        // Learn new move: high priority when an empty slot exists
      if (o.kind === 'upMove') s += 50;
      return s;
    }
    if (cfg.prefer === 'moves') return (move ? 100 : 0) + r * 10 + (o.kind === 'upMove' ? 5 : 0) + prio + gb;
    if (cfg.prefer === 'stats') return (isStat ? 100 : 0) + r * 10 + farmBonus([stat]) + prio + gb;
    return r * 10 + (o.kind === 'upMove' ? 3 : 0) + (o.kind === 'newMove' ? 2 : 0) + prio + gb;
  }

  function clickCard(selector, index, tries = 20) { // Click card at index inside modal; retry while DOM renders
    const cards = document.querySelectorAll(selector);
    if (cards[index]) { cards[index].click(); return; }
    if (tries > 0) setTimeout(() => clickCard(selector, index, tries - 1), 100);
  }
  const pickBest = (arr, f) => { let b = 0, bs = -Infinity; arr.forEach((x, i) => { const s = f(x, i); if (s > bs) { bs = s; b = i; } }); return b; };

  // ---- Build Plan: moves / vitamins / items / fusion ingredients in the user's Build Plan get top priority ----
  // Matches the game's own check: run.planSnap = { moves, vits, items } + DOM markers (.bp-on / .bp-badge / .fh-line.planned)
  function getPlan(run) {
    try { if (!run.planSnap && typeof run.snapPlan === 'function') run.snapPlan(); } catch {}
    return run.planSnap || null;
  }
  function inPlan(run, o, domEl) {               // Whether level-up offer is in the Build Plan (including fusion ingredients)
    if (!cfg.usePlan) return false;
    if (domEl && (domEl.classList.contains('bp-on') || domEl.querySelector('.bp-badge:not(.fav), .fh-line.planned'))) return true;
    const plan = getPlan(run);
    if (!plan) return false;
    if (o.kind === 'newVit' || o.kind === 'upVit') return !!plan.vits?.includes(o.vit);
    const id = o.kind === 'newMove' ? o.id : run.player?.moves?.[o.slot]?.def?.id;
    if (id == null) return false;
    if (plan.moves?.includes(id)) return true;
    // Check fusion ingredients if present in plan snapshot
    const fIng = plan.ingredients || plan.fusionMoves || plan.recipeMoves;
    if (Array.isArray(fIng) && fIng.includes(id)) return true;
    return false;
  }
  // Favorite check: move id in run.favs or DOM .bp-badge.fav
  function isFav(run, o, domEl) {
    if (domEl && domEl.querySelector('.bp-badge.fav')) return true;
    const favs = run?.favs;
    if (!Array.isArray(favs) || !favs.length) return false;
    const id = o.kind === 'newMove' ? o.id : o.kind === 'upMove' ? run.player?.moves?.[o.slot]?.def?.id : null;
    return id != null && favs.some((f) => (f?.id ?? f) === id);
  }
  const itemInPlan = (run, id) => cfg.usePlan && !!getPlan(run)?.items?.includes(id); // Whether item is in the Build Plan

  // Junk card: common-rarity vitamin card with no farm/priority value (moves, planned cards, and priority stats are never junk)
  const isJunk = (o, stat, run, domEl) => (o.kind === 'newVit' || o.kind === 'upVit') && (o.rarity ?? 0) === 0 && farmBonus([stat]) === 0 && !prioStatMatch([stat]) && !(run && inPlan(run, o, domEl));
  const seenOffers = new WeakMap();              // Per-run map: card key -> times seen

  function levelUp(run, offers, stats, cb) {     // Level-up modal; cb = game choice callback supporting 'reroll' / 'banish'
    try {
      const [ok] = checkAllowed(run);            // Ranked check
      if (!ok || !cfg.autoPick || !offers?.length) return;
      if (!seenOffers.has(run)) seenOffers.set(run, new Map());
      const seen = seenOffers.get(run);
      offers.forEach((o) => o.key && seen.set(o.key, (seen.get(o.key) || 0) + 1)); // Count occurrences per card

      // Wait 250ms so the game finishes rendering .cards .card.offer (allows inspecting .bp-on / .fh-line.planned fusion markers)
      setTimeout(() => {
        try {
          const domCards = document.querySelectorAll('.cards .card.offer');
          if (typeof cb === 'function') {
            // Banish: if the same junk card has appeared >= 3 times and we have spare banishes (> keepBanish) -> banish it
            const bi = offers.findIndex((o, i) => o.key && isJunk(o, stats?.[i], run, domCards[i]) && seen.get(o.key) >= 3);
            if (cfg.autoBanish && bi >= 0 && (run.banishes || 0) > cfg.keepBanish) {
              log(`Banished card #${bi + 1} (recurring junk)`);
              setTimeout(() => cb(offers[bi], 'banish'), 150);   // Game deals a new set and invokes levelUp again
              return;
            }
            // Reroll: if all 3 cards are junk and we have spare rerolls -> reroll
            if (cfg.autoReroll && (run.rerolls || 0) > cfg.keepReroll && offers.every((o, i) => isJunk(o, stats?.[i], run, domCards[i]))) {
              log('All 3 cards are junk, rerolling');
              setTimeout(() => cb(null, 'reroll'), 150);
              return;
            }
          }
          // Priority tiers: Build Plan (20000) > Favorite (10000) > Priority Stat (4500) > Build/Goal Synergy > New Move / Strategy / Rarity
          const best = pickBest(offers, (o, i) => {
            let bonus = 0;
            if (inPlan(run, o, domCards[i])) bonus = 20000;            // Tier 1: Build Plan card / fusion ingredient
            else if (isFav(run, o, domCards[i])) bonus = 10000;        // Tier 2: Favorite move
            return score(o, stats?.[i], domCards[i], run) + bonus;     // Tier 3+: Priority Stat > Build Synergy > Quality
          });
          log(`Level-up pick #${best + 1}: ` + offers.map((o, i) => `${o.kind}${o.rarity ? '★' + o.rarity : ''}${stats?.[i] ? '/' + stats[i] : ''}${inPlan(run, o, domCards[i]) ? '[Plan]' : isFav(run, o, domCards[i]) ? '[Fav]' : prioStatMatch([stats?.[i]]) ? '[Prio]' : ''}`).join(' '));
          setTimeout(() => clickCard('.cards .card.offer', best), 150);
        } catch {}
      }, 250);
    } catch {}
  }

  // Check if a DOM card/relic matches the user's scanned active Build Plan items/relics/moves/vitamins
  function matchesScannedBuildPlan(el) {
    const names = state.activeBuildItemNames;
    if (!names || !names.size || !el) return false;
    const raw = (el.querySelector('.bd h3, h3, .rl-name, .name, .title')?.textContent || (el.textContent || '').split(/\n/)[0] || '').trim();
    const key = raw.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (key.length < 3) return false;
    if (names.has(key)) return true;
    for (const n of names) {
      if (n.length >= 4 && (key === n || key.includes(n) || n.includes(key))) return true;
    }
    return false;
  }

  // DOM-based card score helper (used for Shop, Ditto, and hook fallbacks): Build Plan > Scanned Plan > Favorite > Priority Stat > Rarity
  function domCardScore(el, usePlan) {
    let s = 0;
    const rarTxt = (el.querySelector('.top .rar')?.textContent || el.querySelector('.top')?.textContent || '').toLowerCase();
    if (/mythic|mítico|神话|神話/i.test(rarTxt)) s = 500;
    else if (/legendary|legendario|传说|傳說/i.test(rarTxt)) s = 400;
    else if (/epic|épico|史诗|史詩/i.test(rarTxt)) s = 300;
    else if (/special|especial|特殊|活动限定/i.test(rarTxt)) s = 250;
    else if (/rare|raro|稀有/i.test(rarTxt)) s = 200;
    else if (/uncommon|poco común|insólito|少见|少見|非凡/i.test(rarTxt)) s = 150;
    else if (/common|común|普通/i.test(rarTxt)) s = 100;
    else {
      const mRC = (el.style.getPropertyValue('--rc') || '').match(/--r(\d)/);
      if (mRC) s = (+mRC[1] + 1) * 100;
    }
    const txt = el.textContent || '';
    if (prioTextMatch(txt)) s += 4500;
    s += goalBonus([], txt, null, state.run);
    if (!curseAllowed() && /difficulty|curse|elite\s*spawn|enemy\s*amount|dificultad|maldición|难度|诅咒/i.test(txt)) s -= 2000;
    if (usePlan) {
      if (el.classList.contains('bp-on') || el.querySelector('.bp-badge:not(.fav), .fh-line.planned')) s += 20000;
      else if (matchesScannedBuildPlan(el)) s += 14000;
      if (el.querySelector('.bp-badge.fav')) s = Math.max(s, 10000) + 500;
    }
    return s;
  }
  const isCardMaxed = (el) => {
    const k = el.querySelector('.top .kind');
    if (k && /^(已满|máx\.?|max\.?|full)$/i.test((k.textContent || '').trim())) return true;
    const op = parseFloat(el.style.opacity);
    return Number.isFinite(op) && op < 0.9;
  };

  function itemChoice(run, items, info) {        // Poké Ball / item choice: Build Plan > Scanned Plan > Priority Stat > Goal Synergy > Rarity + stats
    try {
      const [ok] = checkAllowed(run);            // Ranked check
      if (!ok || !cfg.autoItem || !items?.length) return;
      if (info && Array.isArray(info) && info.length === items.length) {
        const best = pickBest(info, (d, i) => {
          const itemKey = String(items[i] || '').toLowerCase().replace(/[^a-z0-9]/g, '');
          const inGamePlan = itemInPlan(run, items[i]);
          const inScannedPlan = !inGamePlan && cfg.usePlan && itemKey.length >= 3 && !!state.activeBuildItemNames?.has(itemKey);
          const planBonus = inGamePlan ? 20000 : inScannedPlan ? 14000 : 0;
          const descTxt = [items[i], d?.name, d?.desc, d?.description].filter(Boolean).join(' ');
          return planBonus + (d?.rarity ?? 0) * 100 + tier(d?.stats, false, descTxt, null, run);
        });
        log(`Picked item #${best + 1}`);
        setTimeout(() => clickCard('.cards button.card, .cards .card:not(.offer)', best), 400);
      } else {
        // Fallback if item metadata hook missed: pick highest score directly from DOM
        setTimeout(() => {
          const cards = [...document.querySelectorAll('.modal .cards button.card, .modal .cards .card:not(.offer)')].filter((b) => !b.disabled && !isCardMaxed(b));
          if (!cards.length) return;
          const best = pickBest(cards, (el) => domCardScore(el, cfg.usePlan));
          cards[best].click();
          log(`Picked item #${best + 1} (DOM fallback)`);
        }, 500);
      }
    } catch {}
  }

  function blessing(run, opts) {                 // Altar blessing: Build Synergy / Criteria > Priority Stat > Rarity + stat tier
    try {
      const [ok] = checkAllowed(run);            // Ranked check
      if (!ok || !cfg.autoBless || !opts?.length) return;
      // 2026-12-04: support stat / mod.stat / bare string in mods to guard against schema drift
      const best = pickBest(opts, (o) => {
        const mods = (o?.mods || []).map((m) => m?.stat ?? m?.mod?.stat ?? m);
        const txt = [o?.name, o?.title, o?.desc, o?.description].filter(Boolean).join(' ');
        return (o?.rarity ?? 0) * 100 + tier(mods, true, txt, null, run);
      });
      log(`Picked blessing #${best + 1}`);
      setTimeout(() => clickCard('.cards button.card', best), 400);
    } catch {}
  }

  // ==================== Other Modals: Simple Auto-Handling ====================
  // Step 1 (after 2.5s): pick the first valid option —
  //   Shop: first affordable item; Slots: max/x10/single spin; other card modals (relics, Ditto, Porygon, dojo, pacts...): first clickable card.
  //   Hypno: never pick (would forget a move).
  // Step 2 (after another 2.5s if still open): click exit button (Done / Leave / Not now). Only closes modals opened by the bot.
  function handleModal(run, now) {
    if (!run || run.state === 'over' || !checkAllowed(run)[0]) { // Ranked check
      state.modalEl = null; state.modalOurs = false; return;
    }
    // ===== Rift Card Modal (.rc-card / .rc-modal, stage 2 of two-stage rifts) =====
    // Checked before .modal so it works whether nested inside .modal or rendered standalone.
    // Picks highest-star .rc-opt affix (most .rc-star.on), then clicks .rc-go to start. Never cancels.
    const rcCard = document.querySelector('.rc-card, .rc-modal');
    if (rcCard && rcCard.offsetParent !== null) {
      if (cfg.rifts === false && !cfg.autoModal) return;
      if (state.modalEl !== rcCard) { state.modalEl = rcCard; state.modalSeen = now; return; }
      if (now - state.modalSeen < 700) return;                     // Wait for DOM to settle
      const opts = [...rcCard.querySelectorAll('.rc-opt')];
      if (opts.length > 1) {
        let bestOpt = opts[0], bestStars = -1;
        for (const o of opts) {
          const st = o.querySelectorAll('.rc-star.on').length;
          if (st > bestStars) { bestStars = st; bestOpt = o; }
        }
        if (bestOpt && !bestOpt.classList.contains('on')) {
          bestOpt.click();
          state.modalSeen = now - 300; // Brief settle before clicking .rc-go
          log(`Rift card: selected ${bestStars}★ affix`);
          return;
        }
      } else if (opts.length === 1 && !opts[0].classList.contains('on')) {
        opts[0].click();
        state.modalSeen = now - 300;
        log('Rift card: selected affix');
        return;
      }
      const go = rcCard.querySelector('.rc-go');
      if (go && !go.disabled) { go.click(); log('Rift card: starting field'); }
      return;
    }

    // ===== Rift Loot / Relic Modal (.rl-wrap) =====
    // Always picks highest rarity (r4 > r3 > r2 > r1 > r0); when slots are full (.rl-swap), replaces lowest rarity.
    const rlWrap = document.querySelector('.rl-wrap');
    if (rlWrap && rlWrap.offsetParent !== null) {
      if (!cfg.autoItem && !cfg.autoModal) return;
      if (state.modalEl !== rlWrap) { state.modalEl = rlWrap; state.modalSeen = now; state.relicActAt = 0; return; }
      if (now - state.modalSeen < 600 || now - (state.relicActAt || 0) < 700) return;
      const rlTier = (el) => {
        const mm = /\br([0-4])\b/.exec(el.className || '');
        const base = mm ? +mm[1] : -1;
        const planBoost = cfg.usePlan && (el.classList.contains('bp-on') || !!el.querySelector('.bp-badge:not(.fav)') || matchesScannedBuildPlan(el)) ? 10 : 0;
        return base + planBoost;
      };
      const swaps = [...rlWrap.querySelectorAll('.rl-card.rl-swap')];
      if (swaps.length) {
        let worst = swaps[0], wt = rlTier(worst);
        for (let i = 1; i < swaps.length; i++) { const tt = rlTier(swaps[i]); if (tt < wt) { worst = swaps[i]; wt = tt; } }
        state.relicActAt = now;
        worst.click();
        log(`Rift relic slots full: replacing lowest (r${wt})`);
        return;
      }
      const rcards = [...rlWrap.querySelectorAll('.rl-cards .rl-card:not(.rl-swap), .rl-card:not(.rl-swap)')];
      if (rcards.length) {
        let best = rcards[0], bt = rlTier(best);
        for (let i = 1; i < rcards.length; i++) { const tt = rlTier(rcards[i]); if (tt > bt) { best = rcards[i]; bt = tt; } }
        state.relicActAt = now;
        best.click();
        log(`Rift relic: picked highest rarity (r${bt})`);
        return;
      }
      const takeRelic = rlWrap.querySelector('button.btn.green');
      if (takeRelic && !takeRelic.disabled) { state.relicActAt = now; takeRelic.click(); log('Rift loot: confirmed'); }
      return;
    }

    const m = document.querySelector('.modal');  // All other game modals use .modal
    if (state.modalEl && state.modalEl !== m && state.modalOurs) state.oursGoneAt = now; // Bot-opened modal just closed (e.g. shop refreshes after purchase)
    if (!m || m.classList.contains('sm-modal')) {
      state.modalEl = m || null; if (!m) state.modalOurs = false; return;
    }
    if (m.querySelector('.card.offer')) {
      // Normally handled immediately by levelUp() hook; fallback to DOM picking if hook missed and modal sits >3.5s
      if (cfg.autoPick) {
        if (state.modalEl !== m) { state.modalEl = m; state.modalSeen = now; return; }
        if (now - state.modalSeen > 3500) {
          const offersDom = [...m.querySelectorAll('.cards .card.offer')].filter((b) => !b.disabled && b.style.opacity !== '0.45');
          if (offersDom.length) {
            const best = pickBest(offersDom, (el) => domCardScore(el, cfg.usePlan));
            state.modalSeen = now;
            offersDom[best].click();
            log(`Level-up pick #${best + 1} (DOM fallback)`);
          }
        }
      }
      return;
    }
    if (m.querySelector('.pz-end')) return;      // Pause menu: never touch
    const visible = (b) => !b.disabled && b.style.opacity !== '0.45';  // Skip disabled/greyed-out buttons (unaffordable/maxed)
    // Seal Challenge modal (before boss awakening): individually toggle seals on/off to reach cfg.bossSeals (0-3), then click Awaken!
    const modalHeadTxt = (m.textContent || '').slice(0, 600);
    if (/挑战封印|唤醒|seal|sello|awaken|despertar/i.test(modalHeadTxt)) {
      const sbtns = [...m.querySelectorAll('button')].filter(visible);
      const wantSeals = Math.max(0, Math.min(3, Number.isFinite(+cfg.bossSeals) ? Math.round(+cfg.bossSeals) : 3));
      const numbered = [];
      let anySealBtn = null, noSeal = null, laterSeal = null;
      for (const b of sbtns) {
        const st = (b.textContent || '').trim();
        const sm = /带着\s*(\d+)\s*个封印唤醒|despertar con\s*(\d+)\s*sellos?|awaken with\s*(\d+)\s*seals?/i.exec(st);
        if (sm) {
          numbered.push({ n: +(sm[1] || sm[2] || sm[3] || 0), btn: b });
        } else if (/带着.*封印唤醒|despertar con.*sello|awaken with.*seal/i.test(st)) {
          anySealBtn = b;
        } else if (/不加封印唤醒|despertar sin sellos?|awaken without seals?|^(?:awaken|despertar|唤醒)$/i.test(st)) {
          noSeal = b;
        } else if (/以后再说|más tarde|later|esc$/i.test(st)) {
          laterSeal = b;
        }
      }
      const actionBtns = new Set([...numbered.map((x) => x.btn), anySealBtn, noSeal, laterSeal].filter(Boolean));
      const awakenBtn = (numbered.length === 1 ? numbered[0].btn : null) || anySealBtn || noSeal || numbered[0]?.btn || null;
      if (awakenBtn || laterSeal) {
        if (state.modalEl !== m) {
          state.modalEl = m;
          state.modalSeen = now;
          state.sealClicks = 0;
          state.sealClickedSet = new WeakSet();
          return;
        }
        const waitMs = (state.sealClicks || 0) > 0 ? 320 : 550;
        if (now - state.modalSeen > waitMs) {
          state.modalSeen = now;
          // If the modal has multiple distinct pre-numbered Awaken buttons (legacy UI), pick the exact match directly
          if (numbered.length >= 2) {
            if (wantSeals === 0) {
              const p0 = noSeal || numbered.find((x) => x.n === 0)?.btn || laterSeal;
              if (p0) { p0.click(); log('Seal Challenge: awakening with 0 seals'); }
              return;
            }
            const ex = numbered.find((x) => x.n === wantSeals) || numbered.filter((x) => x.n <= wantSeals).sort((a, b) => b.n - a.n)[0] || numbered[0];
            if (ex?.btn) { ex.btn.click(); log(`Seal Challenge: awakening with ${ex.n} seal(s)`); }
            return;
          }
          // Modern UI: each seal is a separate toggleable card/button/checkbox inside the modal; select wantSeals individually before clicking Awaken!
          const isActionText = (el) => /awaken|despertar|唤醒|later|más tarde|以后再说|cancel|close|esc$/i.test((el.textContent || '').trim());
          const rawCands = (() => {
            const cbs = [...m.querySelectorAll('input[type="checkbox"]')].filter((el) => el.offsetParent !== null && !el.disabled && !el.closest('.actions'));
            if (cbs.length) return cbs;
            const inCards = [...m.querySelectorAll('.cards button, .cards .card, [class*="seal" i] button, [class*="seal" i] .card')]
              .filter((el) => el.offsetParent !== null && visible(el) && !el.classList.contains('locked') && !el.closest('.actions') && !actionBtns.has(el) && !isActionText(el));
            if (inCards.length) return inCards;
            return [...m.querySelectorAll('button, .card, [role="checkbox"], [role="button"], label, [class*="seal" i]')]
              .filter((el) => {
                if (!el.offsetParent || !visible(el) || el.classList.contains('locked') || el.closest('.actions') || actionBtns.has(el) || isActionText(el)) return false;
                const r = el.getBoundingClientRect();
                if (r.width < 28 || r.height < 18 || r.height > 260) return false;
                return (el.textContent || '').trim().length >= 2;
              });
          })();
          // Keep leaf toggle elements (drop outer wrappers that contain another candidate)
          const sealItems = rawCands.filter((el) => !rawCands.some((other) => other !== el && el.contains(other)));
          const isSealOn = (el) => {
            if (!el) return false;
            if (el.checked === true || el.querySelector?.('input[type="checkbox"]')?.checked === true) return true;
            if (el.getAttribute?.('aria-pressed') === 'true' || el.getAttribute?.('aria-checked') === 'true') return true;
            const cls = String(el.className || '');
            if (/\b(?:on|active|selected|sel|checked|enabled|picked|chosen)\b/i.test(cls)) return true;
            if (el.querySelector?.('.on, .active, .selected, .checked, [aria-checked="true"], [aria-pressed="true"]')) return true;
            return false;
          };
          // Current selected count: prefer authoritative count from the Awaken button text ("Awaken with N seals" / "Awaken without seals")
          let curCount = null;
          if (numbered.length === 1) curCount = numbered[0].n;
          else if (noSeal && !anySealBtn) curCount = 0;
          const domOnCount = sealItems.filter(isSealOn).length;
          if (curCount === null) curCount = domOnCount;
          const targetSeals = sealItems.length ? Math.min(wantSeals, sealItems.length) : wantSeals;
          const clicks = state.sealClicks || 0;
          if (curCount < targetSeals && sealItems.length && clicks < 6) {
            const nextOff = sealItems.find((el) => !isSealOn(el) && !state.sealClickedSet?.has(el))
              || sealItems.find((el) => !isSealOn(el))
              || sealItems.find((el) => !state.sealClickedSet?.has(el));
            if (nextOff) {
              state.sealClicks = clicks + 1;
              state.sealClickedSet?.add(nextOff);
              nextOff.click();
              log(`Seal Challenge: selecting seal (${curCount + 1}/${targetSeals})`);
              return;
            }
          }
          if (curCount > targetSeals && sealItems.length && clicks < 6) {
            const onList = sealItems.filter((el) => isSealOn(el) || state.sealClickedSet?.has(el));
            const nextOn = onList[onList.length - 1];
            if (nextOn) {
              state.sealClicks = clicks + 1;
              state.sealClickedSet?.delete(nextOn);
              nextOn.click();
              log(`Seal Challenge: deselecting seal (${curCount - 1}/${targetSeals})`);
              return;
            }
          }
          // Desired seal count reached (or no more toggleable seals) -> click Awaken!
          const pick = awakenBtn || laterSeal;
          if (pick) {
            pick.click();
            log(pick === laterSeal ? 'Seal Challenge: skipped' : `Seal Challenge: awakening with ${curCount} seal(s)`);
          }
        }
        return;
      }
    }
    const isShop = !!m.querySelector('.price'), isSlots = !!m.querySelector('.sl-msg');
    // Single item drop (from free Poké Ball / Great Ball): "Take" (big green button) vs "Sell" -> always take, never sell
    const take = !isSlots && !m.querySelector('.cards') && m.querySelector('.actions button.btn.green.big');
    if (take) {
      if (cfg.autoItem && state.modalEl !== m) { state.modalEl = m; setTimeout(() => { if (take.isConnected) { take.click(); log('Picked up item'); } }, 400); }
      return;
    }
    if (!cfg.autoModal) return;
    if (m.classList.contains('bm-modal')) {      // Bill's Fusion Machine
      if (state.billModal === m) return;
      if (state.modalEl !== m) { state.modalEl = m; state.modalSeen = now; return; }
      if (now - state.modalSeen < 1200) return;
      state.billModal = m;
      const rawRows = [...m.querySelectorAll('.bm-row:not(.off)')];  // All fusible move pairs
      // Prioritize rows marked in Build Plan (.bp-on / .bp-badge / .planned), scanned Build Plan fusions, or matching planSnap moves
      const plan = cfg.usePlan ? getPlan(run) : null;
      const planNames = new Set([
        ...(plan?.moves || []),
        ...(plan?.fusions || []),
        ...(state.activeBuildMoveNames || []),
        ...(state.activeBuildFusionNames || []),
      ].map((x) => String(x || '').toLowerCase().replace(/[^a-z0-9]/g, '')).filter(Boolean));
      const scannedFusions = state.activeBuildFusionNames || new Set();
      const rowPlanScore = (r) => {
        if (!cfg.usePlan) return 0;
        if (r.classList.contains('bp-on') || r.querySelector('.bp-badge, .planned, .fh-line.planned')) return 2000;
        const ds = `${r.dataset?.id || ''} ${r.dataset?.fusion || ''} ${r.textContent || ''}`.toLowerCase().replace(/[^a-z0-9]/g, '');
        for (const fn of scannedFusions) if (fn.length >= 4 && ds.includes(fn)) return 1500;
        let hits = 0;
        for (const pn of planNames) if (pn.length >= 4 && ds.includes(pn)) hits++;
        return hits * 500;
      };
      const rows = rawRows.map((r, i) => ({ r, i, s: rowPlanScore(r) })).sort((a, b) => (b.s - a.s) || (a.i - b.i));
      const isMissingNo = () => /missing\s*no/i.test(m.querySelector('.bm-detail')?.textContent || ''); // Skip pairs that produce MissingNo.
      const isPlannedDetail = () => cfg.usePlan && !!m.querySelector('.bm-detail .bp-on, .bm-detail .bp-badge, .bm-detail .planned');
      const close = (why) => { [...m.querySelectorAll('button.btn.ghost')].pop()?.click(); log(why); };
      if (!rows.length) {
        if (fuseReady(run)) state.billUsedStage = run.stage; // Bill already spent on this stage
        close('Fusion Machine: no fusible moves yet');
        return;
      }
      const tryRow = (k) => {                    // Test each pair (planned first): select -> verify not MissingNo. -> fuse
        if (!m.isConnected) return;
        if (k >= rows.length) {
          const fp = state.run ? getFusionPlan(state.run) : null;
          const isSoftlocked = !!(fp && fp.maxAttacks && (fp.under8.length === 0 || state.run?.stageCleared || (cfg.fuseBeforeLeave && fp.urgency >= 0.85)));
          if (cfg.allowMissingNoSoftlock && isSoftlocked && rows.length) {
            // Softlock break: all slots full and no valid non-MissingNo. fusion exists -> fuse least-planned pair to free a slot!
            const fallbackRow = rows[rows.length - 1];
            state.billSoftlockTriedSig = state.run ? moveSig(state.run) : null;
            fallbackRow.r.click();
            setTimeout(() => {
              if (!m.isConnected) return;
              m.querySelector('.bm-tab:not([disabled])')?.click();
              setTimeout(() => {
                const go = m.querySelector('.bm-go');
                if (go && !go.disabled) {
                  go.click();
                  state.billSkipSig = null;
                  log('Fusion Machine: fused MissingNo. (softlock break — freed move slot)');
                } else {
                  state.billSkipSig = state.run ? moveSig(state.run) : null;
                  close('Fusion Machine: could not fuse MissingNo.');
                }
              }, 350);
            }, 350);
            return;
          }
          state.billSkipSig = state.run ? moveSig(state.run) : null;
          close('Fusion Machine: only produces MissingNo., skipping');
          return;
        }
        rows[k].r.click();
        setTimeout(() => {
          m.querySelector('.bm-tab:not([disabled])')?.click();    // First tab = Fuse (not Merge)
          setTimeout(() => {
            if (isMissingNo()) { tryRow(k + 1); return; }
            const go = m.querySelector('.bm-go');
            if (go && !go.disabled) { go.click(); log(rows[k].s > 0 || isPlannedDetail() ? 'Fused planned moves' : 'Fused moves'); }
          }, 400);
        }, 400);
      };
      tryRow(0);
      return;
    }
    const ses = state.session;                   // Last bot interaction
    if (state.modalEl !== m) {                   // New modal: reset timer
      // Consider it bot-opened if it appeared within 3s of an interaction or 1.5s after a previous bot modal closed (shop refresh)
      const ours = !!ses && (now - ses.start < 3000 || now - (state.oursGoneAt || 0) < 1500);
      state.modalEl = m; state.modalSeen = now; state.modalStep = 0; state.modalOurs = ours; state.exitTry = 0;
    }
    const ours = state.modalOurs;
    const age = now - state.modalSeen;
    // Meowth Shop multi-buy: skip spending in Gold Hoarder mode; otherwise buy best affordable planned/synergy/non-curse items up to cap
    if (isShop) {
      if (!ours) return;                         // Never touch user-opened shops
      if (ses?.kind === 'hypno') {               // Hypno uses .price too -> never buy/forget moves
        if (age > 2500) state.modalStep = 1;
      } else if (!ses?.acted) {
        if (cfg.goalMode === 'gold') {
          if (age > 900) {
            if (ses) ses.acted = true;
            state.modalStep = 1;
            state.modalSeen = now - 4000;
            log('Shop: skipped (Gold Hoarder)');
          }
          return;
        }
        const maxBuys = cfg.shopMultiBuy ? 6 : 1;
        const buys = ses?.shopBuys || 0;
        const ready = buys === 0 ? age > 1200 : (now - (ses.lastBuyAt || 0) > 850);
        if (ready) {
          const shopCards = [...m.querySelectorAll('.price.ok')].map((p) => p.closest('button.card, .card')).filter((c) => c && visible(c) && !isCardMaxed(c));
          const scored = shopCards.map((c) => ({ c, s: domCardScore(c, cfg.usePlan) })).filter((x) => x.s > -500).sort((a, b) => b.s - a.s);
          if (scored.length && buys < maxBuys) {
            const pick = scored[0].c;
            const pickScore = scored[0].s;
            if (ses) { ses.shopBuys = buys + 1; ses.lastBuyAt = now; }
            state.modalSeen = now;               // Reset exit timer while actively buying
            pick.click();
            const nm = (pick.querySelector('.bd h3, h3')?.textContent || '').trim().slice(0, 18);
            const tag = pickScore >= 14000 ? ' [Plan]' : pickScore >= 3000 ? ' [Goal]' : '';
            log(`Shop: bought #${buys + 1}${nm ? ' ' + nm : ''}${tag}`);
            return;
          }
          // Nothing else worth buying (or reached buy cap) -> move to close phase
          if (ses) ses.acted = true;
          state.modalStep = 1;
          state.modalSeen = now - 4000;          // Close in ~1s
          return;
        }
        return;
      } else if (state.modalStep === 0 && age > 1200) {
        state.modalStep = 1;
        state.modalSeen = now - 4000;
      }
    }
    if (!isShop && state.modalStep === 0 && age > 2500) {
      state.modalStep = 1;
      if (ours && ses && (ses.acted || ses.kind === 'hypno')) return;  // Already acted or Hypno -> skip selecting and wait to close
      if (!ours && isSlots) return;                                    // Never touch user-opened slot machines
      if (ours && ses) ses.acted = true;                               // Act once per interaction
      if (isSlots) {
        // Slot Machine (Casino Rocket) controlled by cfg.slotsMode: off | single | x10 | max
        if (cfg.slotsMode === 'off') { log('Slots: skipped (mode = off)'); return; }
        const maxBtn = m.querySelector('.sl-max');
        const x10Btn = m.querySelector('.sl-x10');
        const spin = m.querySelector('button.btn.green.big');
        if (cfg.slotsMode === 'max' && maxBtn && !maxBtn.disabled && maxBtn.style.display !== 'none') {
          if (!maxBtn.classList.contains('armed')) {
            maxBtn.click();                                   // Step 1: arm confirmation
            setTimeout(() => { if (maxBtn.isConnected) { maxBtn.click(); log('Slots: Máximo all-in confirmed'); } }, 700);
          } else {
            maxBtn.click(); log('Slots: Máximo confirmed (already armed)');
          }
          return;
        }
        if ((cfg.slotsMode === 'x10' || cfg.slotsMode === 'max') && x10Btn && !x10Btn.disabled) { x10Btn.click(); log('Slots: xN multi-spin'); return; }
        if (spin && !spin.disabled) { spin.click(); log('Slots: single spin'); }
        return;
      }
      const cards = [...m.querySelectorAll('.cards button.card, .cards .card:not(.offer)')].filter((c) => visible(c) && !isCardMaxed(c) && !c.classList.contains('locked'));
      const title = m.querySelector('h1, h2')?.textContent || '';
      const headText = `${title} ${(m.querySelector('.sub, p')?.textContent || '')}`.slice(0, 300);
      const isDitto = (ours && ses?.kind === 'ditto') || /ditto|百变怪|duplicate|copy\s+(?:an?\s+)?item|duplicar/i.test(headText);
      const isFossil = (ours && ses?.kind === 'fossil') || /aerodactyl|fossil|fósil|化石/i.test(headText);
      const isDojoLike = (ours && ['dojo', 'porygon', 'nest'].includes(ses?.kind)) || /dojo|porygon|nest|pact|pacto|道馆|多边兽/i.test(headText);
      // Sanctuary modals:
      //   showSanctuaryPath:  cards[0]=sanctuary/legendary, cards[1]=direct overtime -> always pick Sanctuary/Legendary (0)
      //   showLeaveSanctuary: cards[0]=overtime, cards[1]=leave -> pick Overtime if cfg.enterOvertime, else Leave
      const pathCards = cards.filter((c) => c.className.includes('path'));
      const isSanctuaryChoice = pathCards.length === 2;
      let sanctPick = 1;  // Default for showLeaveSanctuary: pick 2nd card (Leave/End)
      if (isSanctuaryChoice) {
        const isSanctuaryPath = /sanctuary portal|the legendary|圣坛传送门|portal del santuario|el legendario/i.test(title);
        const txt = pathCards.map((c) => c.textContent || '');
        const otIdx = txt.findIndex((x) => /overtime|direct|直接加时|directo|加时赛|prórroga|prorroga/i.test(x));
        if (isSanctuaryPath) {
          sanctPick = 0;  // Always enter Sanctuary / Legendary boss before Overtime
        } else if (cfg.enterOvertime) {
          sanctPick = otIdx >= 0 ? otIdx : 0; // Enter Overtime
        } else {
          if (otIdx === 1) sanctPick = 0;
          else if (otIdx === 0) sanctPick = 1;
        }
      }

      // ---- Ditto Choice (user-configurable cfg.dittoMode: smart | plan | rarity | damage | econ | survival | manual) ----
      if (isDitto && cards.length) {
        const dMode = cfg.dittoMode || 'smart';
        if (dMode === 'manual') {
          state.modalOurs = false; // Do not auto-close — let user choose!
          log('Ditto: manual mode (waiting for your pick)');
          return;
        }
        const rarScore = (el) => {
          const rTxt = (el.querySelector('.top .rar')?.textContent || el.querySelector('.top')?.textContent || '').toLowerCase();
          if (/mythic|mítico|神话|神話/i.test(rTxt)) return 5000;
          if (/legendary|legendario|传说|傳說/i.test(rTxt)) return 4000;
          if (/epic|épico|史诗|史詩/i.test(rTxt)) return 3000;
          if (/special|especial|特殊/i.test(rTxt)) return 2500;
          if (/rare|raro|稀有/i.test(rTxt)) return 2000;
          if (/uncommon|poco común|少见/i.test(rTxt)) return 1500;
          const mRC = (el.style.getPropertyValue('--rc') || '').match(/--r(\d)/);
          return mRC ? (+mRC[1] + 1) * 1000 : 1000;
        };
        const dittoScore = (c) => {
          const txt = (c.textContent || '').toLowerCase();
          const base = domCardScore(c, cfg.usePlan);
          const rar = rarScore(c);
          const isPlan = c.classList.contains('bp-on') || !!c.querySelector('.bp-badge:not(.fav), .fh-line.planned') || matchesScannedBuildPlan(c);
          const isDmg = /damage|attack\s*speed|crit|projectile|area|pierce|special|physical|sp\.?\s*atk|cooldown|daño|伤害|暴击|攻速/i.test(txt);
          const isEcon = /\bgold\b|coin|\bxp\b|\bexp\b|\bluck\b|pickup|magnet|stardust|oro|suerte|金币|经验|幸运/i.test(txt);
          const isSurv = /max\s*hp|armor|regen|lifesteal|shield|overheal|evasion|heal|vida|armadura|血量|护甲|恢复/i.test(txt);
          if (dMode === 'rarity') return rar * 10 + (isPlan ? 300 : 0) + (prioTextMatch(txt) ? 150 : 0);
          if (dMode === 'plan') return (isPlan ? 50000 : 0) + rar * 4 + base;
          if (dMode === 'damage') return (isDmg ? 12000 : 0) + rar * 2 + base;
          if (dMode === 'econ') return (isEcon ? 12000 : 0) + rar * 2 + base;
          if (dMode === 'survival') return (isSurv ? 12000 : 0) + rar * 2 + base;
          // 'smart': Plan > Priority Stat > Goal Synergy > Rarity (weighted strongly for Ditto duplication!) > Offense/Econ
          return base + rar * 2 + (isDmg ? 600 : 0) + (isEcon ? 400 : 0);
        };
        const bestD = cards[pickBest(cards, dittoScore)];
        if (bestD) {
          bestD.click();
          const nm = (bestD.querySelector('.bd h3, h3')?.textContent || '').trim().slice(0, 22);
          log(`Ditto (${dMode}): copied ${nm || 'best item'}`);
        }
        return;
      }

      // ---- Fossil (Aerodactyl) Choice (user-configurable cfg.fossilMode: smart | option1 | option2 | skip) ----
      if (isFossil && cards.length >= 2) {
        const fMode = cfg.fossilMode || 'smart';
        if (fMode === 'skip') { log('Fossil: skipped (mode = skip)'); return; }
        let pickIdx = 1;
        if (fMode === 'option1') pickIdx = 0;
        else if (fMode === 'option2') pickIdx = 1;
        else {
          // 'smart': inspect HP cost / downside vs current HP & sustain
          const hpNow = run?.player ? (run.player.hp / Math.max(1, run.player.maxHp)) : 1;
          const riskyRe = /-\d+%|lose\s+\d+|cost.*hp|sacrifice|max\s*hp|cursed|curse|damage\s+taken|pierde|牺牲/i;
          const c0Risk = riskyRe.test(cards[0].textContent || '');
          const c1Risk = riskyRe.test(cards[1].textContent || '');
          if (hpNow < 0.65 && (c0Risk !== c1Risk)) pickIdx = c0Risk ? 1 : 0;
          else pickIdx = pickBest(cards, (c) => domCardScore(c, cfg.usePlan));
        }
        cards[pickIdx].click();
        const nm = (cards[pickIdx].querySelector('.bd h3, h3')?.textContent || '').trim().slice(0, 20);
        log(`Fossil (${fMode}): picked #${pickIdx + 1}${nm ? ' ' + nm : ''}`);
        return;
      }

      // ---- Dojo / Porygon / Nest / Pact Choices (user-configurable cfg.dojoMode: smart | safe | risky) ----
      if (isDojoLike && cards.length) {
        const djMode = cfg.dojoMode || 'smart';
        const hpNow = run?.player ? (run.player.hp / Math.max(1, run.player.maxHp)) : 1;
        const riskRe = /difficulty|curse|elite|-\d+%\s*(?:max\s*)?hp|lose\s+\d+|sacrifice|damage\s+taken|dificultad|maldición|难度|诅咒/i;
        const dojoScore = (c) => {
          let s = domCardScore(c, cfg.usePlan);
          const isRisky = riskRe.test(c.textContent || '');
          if (djMode === 'safe' && isRisky) s -= 6000;
          else if (djMode === 'risky' && isRisky) s += 3500;
          else if (djMode === 'smart' && isRisky && hpNow < 0.55) s -= 4000;
          return s;
        };
        const bestDj = cards[pickBest(cards, dojoScore)];
        if (bestDj) {
          bestDj.click();
          const nm = (bestDj.querySelector('.bd h3, h3')?.textContent || '').trim().slice(0, 20);
          log(`${cn(ses?.kind || 'modal')} (${djMode}): picked ${nm || 'best option'}`);
        }
        return;
      }

      // Generic / Sanctuary card modal: pick Sanctuary choice or highest-scoring card (Build Plan > Priority Stat > Goal > Rarity)
      const bestGeneric = cards.length ? cards[pickBest(cards, (c) => domCardScore(c, cfg.usePlan))] : null;
      const card = isSanctuaryChoice ? pathCards[sanctPick] : bestGeneric;
      if (card) {
        card.click();
        const nm = (card.querySelector('.bd h3, h3')?.textContent || '').trim().slice(0, 18);
        log(isSanctuaryChoice ? `Sanctuary: picked card #${sanctPick + 1} (${cfg.enterOvertime ? 'Overtime' : 'Leave'})` : `Modal: picked ${nm || 'best option'}`);
      }
      return;
    }
    // Still open and bot-opened -> close it; retry every 2s for up to 20s (Leave is disabled while slots spin)
    if (state.modalStep >= 1 && age > 5000 && ours && age < 25000 && now - (state.exitTry || 0) > 2000) {
      state.modalStep = 2; state.exitTry = now;
      const exit = m.querySelector('.shop-exit') ||                    // Shop / Hypno "Done" button
        [...m.querySelectorAll('button.btn.ghost')].filter((b) => visible(b) && !/₽/.test(b.textContent)).pop(); // "Leave / Not now"; skip buttons with ₽ (sell for gold)
      if (exit) { exit.click(); log('Closed modal'); }
    }
  }

  // ==================== Watchdog ====================
  // Restart current run (same as clicking "Restart" in pause menu; run.ui is the HUD). Rate-limited to once per 60s.
  function restartRun(run, why) {
    const now = performance.now();
    if (!cfg.watchdog || now - (state.wdLast || 0) < 60000 || !checkAllowed(run)[0]) return; // Ranked check
    state.wdLast = now; state.wdRestarts = (state.wdRestarts || 0) + 1;
    log(`Watchdog: ${why}, restarting run`);
    try { // Try closing any blocking modal first (skip buttons with ₽ which sell items)
      const b = document.querySelector('.modal .shop-exit') || [...document.querySelectorAll('.modal .actions button.btn.ghost')].find((x) => !/₽/.test(x.textContent));
      b?.click();
    } catch {}
    setTimeout(() => { try { run.ui?.onRestart?.(); } catch {} }, 500);
  }
  // Stuck modal check: if run is halted on a non-pause modal for > watchMin minutes -> restart
  function watchModal(run, now) {
    const m = document.querySelector('.modal, .rc-card, .rl-wrap');
    const stuckModal = run && run.state !== 'play' && run.state !== 'over' && !run.__pbDisposed && m && !m.querySelector('.pz-end') && !m.classList.contains('sm-modal');
    if (!stuckModal) { state.wdModalSince = 0; return; }
    if (!state.wdModalSince) state.wdModalSince = now;
    else if (now - state.wdModalSince > cfg.watchMin * 60000) { state.wdModalSince = 0; restartRun(run, `modal stuck for ${cfg.watchMin} min`); }
  }

  // ==================== Periodic Checks: Modals & Auto-Restart ====================
  every(() => {
    try {
      if (state.run?.__pbDisposed) state.run = null; // Clear disposed run so menu auto-start & save recovery can activate
      const run = state.run, now = performance.now();
      handleModal(run, now);                     // Handle other modals
      // Auto-click disconnect Retry button when autoRestart is enabled
      if (cfg.autoRestart && now - (state.reconnAt || 0) > 2000) {
        const lbtn = [...document.querySelectorAll('.loading button')].find((b) => /retry|reconnect|reintentar|重试/i.test((b.textContent || '').trim()));
        if (lbtn && !lbtn.disabled) { state.reconnAt = now; lbtn.click(); log('Disconnect: clicked Retry'); }
      }
      if (run) {                                 // Detect Pokémon catch: captured/shiny count increased or throwing -> done
        const n = (run.stats?.captured?.length || 0) + (run.stats?.shinies?.length || 0);
        const cs = run.capture?.state, thrownOk = state.capWas === 'throwing' && cs === 'done'; // throwing -> done = caught (fleeing transitions from another state)
        state.capWas = cs;
        if (state.catchRun !== run) { state.catchRun = run; state.catchCount = n; }   // New run: record baseline count
        else if (n > state.catchCount || thrownOk) {   // Duplicates already in dex don't increment count, so check both
          state.catchCount = n; state.caughtN = (state.caughtN || 0) + 1; log('Caught Pokémon!');
          if (cfg.restartOnCatch && !state.catchAt) state.catchAt = now;             // Schedule restart in 5s
        }
      }
      if (state.catchAt && now - state.catchAt > 5000) {                // 5s after catch: restart run
        state.catchAt = 0;
        if (cfg.restartOnCatch && run && checkAllowed(run)[0]) {       // Ranked check
          log('Caught Pokémon, auto-restarting run'); state.catchRestarts = (state.catchRestarts || 0) + 1;
          try { const b = document.querySelector('.modal .shop-exit') || [...document.querySelectorAll('.modal .actions button.btn.ghost')].find((x) => !/₽/.test(x.textContent)); b?.click(); } catch {}
          setTimeout(() => { try { run.ui?.onRestart?.(); } catch {} }, 500);
        }
      }
      watchModal(run, now);                      // Watchdog: restart if stuck on modal

      // Passive Auto-Claim Achievements whenever Achievements screen is open & cfg.autoClaimAch is enabled
      if (!run && cfg.autoClaimAch && isAchScreenOpen() && now - (state.lastClaimClick || 0) > 450) {
        const claims = findClaimableAchButtons();
        if (claims.length) {
          state.lastClaimClick = now;
          claims[0].click();
          log('Auto-claimed achievement!');
          return;
        }
      }

      // 2026-12-04: Main menu auto-start + Auto-Run Planner loop (Casual/Classic mode only, never Ranked).
      //   When cfg.autoPlan ('league' | 'stardust') is active:
      //   1) Optional post-run Auto-Claim Achievements -> 2) Optional post-run Lab Auto-Upgrader -> 3) Recompute next suggestion -> 4) Launch Casual/Classic match.
      const wantMenuAuto = cfg.autoRestart || !!cfg.autoPlan;
      if (!run && wantMenuAuto && !state.scanningAll && !state.restartTimer && now - (state.autoStartAt || 0) > 850) {
        const isVis = (el) => !!el && el.offsetParent !== null && !el.disabled && !el.closest('#pb-bot, #pb-league');
        const clickMenuBack = (why) => {
          const back = [...document.querySelectorAll('button')].find((b) => isVis(b) && (/^(back|menu|main menu|close|exit|volver|menú|cerrar|返回|主菜单|关闭|✕|×)$/i.test((b.innerText || '').trim()) || /\bback\b|\bclose\b/.test(String(b.className || '').toLowerCase())));
          if (!back) return false;
          back.click();
          log(why);
          return true;
        };

        // Phase A: Post-run Auto-Claim Achievements (when returning to menu in Auto-Run)
        if (cfg.autoPlan && cfg.autoClaimAch && state.postRunClaimPending) {
          if (isAchScreenOpen()) {
            const claims = findClaimableAchButtons();
            if (claims.length) {
              claims[0].click();
              state.autoStartAt = now;
              log('Auto-Run: claimed achievement Stardust');
              return;
            }
            if (now - (state.postRunEnteredAt || 0) > 700) {
              try { state.refreshPlannerCache?.(); } catch {}
              state.postRunClaimPending = false;
              state.postRunPhase = null;
              state.autoPlanRecomputed = false;
              if (clickMenuBack('Auto-Run: finished claiming, back to menu')) state.autoStartAt = now;
            }
            return;
          }
          if (state.postRunPhase === 'claim' && now - (state.postRunEnteredAt || 0) > 4000) {
            state.postRunClaimPending = false; state.postRunPhase = null;
          } else if (document.querySelector('button.mm-item.play')) {
            const achBtn = [...document.querySelectorAll('button')].find((b) => isVis(b) && /achievements?|logros?|成就|troph/i.test((b.innerText || '').trim()));
            if (achBtn) {
              achBtn.click();
              state.postRunPhase = 'claim';
              state.postRunEnteredAt = now;
              state.autoStartAt = now;
              log('Auto-Run: checking Achievements to claim');
              return;
            }
            state.postRunClaimPending = false;
          }
        }

        // Phase B: Post-run Optional Lab Auto-Upgrader (Complete Build / Best ROI / Cheapest)
        if (cfg.autoPlan && cfg.autoLab && !state.postRunClaimPending && state.postRunLabPending) {
          if (isLabScreenOpen()) {
            if (now - (state.postRunEnteredAt || 0) < 600) return;
            const bought = (state.postRunLabBuys || 0) < 5 && state.buyNextLab?.();
            if (bought) {
              state.postRunLabBuys = (state.postRunLabBuys || 0) + 1;
              state.autoStartAt = now;
              return;
            }
            state.postRunLabPending = false;
            state.postRunPhase = null;
            if (clickMenuBack('Auto-Run: Lab upgrades done, back to menu')) state.autoStartAt = now;
            return;
          }
          if (state.postRunPhase === 'lab' && now - (state.postRunEnteredAt || 0) > 4000) {
            state.postRunLabPending = false; state.postRunPhase = null;
          } else if (document.querySelector('button.mm-item.play')) {
            const labBtn = [...document.querySelectorAll('button')].find((b) => isVis(b) && /\blab\b|laboratory|laboratorio|实验室|upgrades?/i.test((b.innerText || '').trim()));
            if (labBtn) {
              labBtn.click();
              state.postRunPhase = 'lab';
              state.postRunEnteredAt = now;
              state.postRunLabBuys = 0;
              state.autoStartAt = now;
              log('Auto-Run: opening Lab for upgrades');
              return;
            }
            state.postRunLabPending = false;
          }
        }

        if (cfg.autoPlan && !state.autoPlanRecomputed && state.recomputeAutoPlan) {
          state.autoPlanRecomputed = true;
          try { state.recomputeAutoPlan(); } catch {}
        }
        // Optional Auto-Wanted step: before launching a Catch/Shiny Auto-Run, mark target Pokémon via "Look for it" in League
        if (cfg.autoPlan && cfg.autoWanted && state.preRunWantedPending && state.markPokemonWanted) {
          if (state.preRunWantedBusy) return;
          const targetWanted = state.preRunWantedPending;
          state.preRunWantedBusy = true;
          state.markPokemonWanted(targetWanted, normId(targetWanted), () => {
            state.preRunWantedPending = null;
            state.preRunWantedBusy = false;
            state.autoStartAt = performance.now();
          }, true);
          return;
        }
        const plan = cfg.autoPlan ? state.autoPlanTarget : null;
        const wantStarter = plan?.partner && !/any\s*(unlocked\s*)?partner/i.test(plan.partner) ? plan.partner : '';
        const wantStarterKey = wantStarter ? normId(wantStarter) : '';
        // Open The League the exact same way League Scan does, select the planner's Pokémon, then continue into Classic
        if (cfg.autoPlan && wantStarterKey && state.autoPickedStarter !== wantStarterKey && state.selectPokemonInLeague) {
          if (state.preRunPickBusy) return;
          state.preRunPickBusy = true;
          state.selectPokemonInLeague(wantStarter, () => {
            state.autoPickedStarter = wantStarterKey;
            state.preRunPickBusy = false;
            state.autoStartAt = performance.now();
          });
          return;
        }
        const flow = [
          // 1) Main Menu -> Play (pause ~1s afterward so Mode Hub finishes mounting before clicking Classic)
          { action: () => {
            const p = [...document.querySelectorAll('button.mm-item.play')].find(isVis);
            if (!p) return false;
            p.click();
            state.autoStartAt = now + 250; // Extra pause (~1.1s total) before clicking Classic
            log('Auto-start: Play');
            return true;
          } },
          // 2) Mode Select -> Classic Mode (explicitly never Ranked / Co-op / Duel; click even if highlighted .on since .mh-pill navigates into Classic)
          { action: () => {
            const pill = [...document.querySelectorAll('.mh-pill')].find((b) => isVis(b) && /经典模式|clásico|classic/i.test((b.innerText || '').replace(/\n/g, ' ')) && !/ranked|clasificatoria|排位|co-?op|duel/i.test(b.innerText || ''));
            if (!pill) return false;
            pill.click();
            state.autoStartAt = now + 250; // Pause (~1.1s total) for Classic screen to mount
            log('Auto-start: Classic mode');
            return true;
          } },
          // 3) Map / Region selection: respects cfg.runMapMode (auto | random | cycle | specific | keep) + dynamically harvests unlocked map names
          { action: () => {
            const maps = [...document.querySelectorAll('.rg-card, .map-card, .biome-card, [class*="region"] [class*="card"]')].filter((m) => isVis(m) && !m.classList.contains('locked'));
            if (!maps.length) return false;
            const getMapLabel = (m) => {
              const h = m.querySelector('h1, h2, h3, h4, .name, .title, [class*="name" i], [class*="title" i]');
              const raw = (h?.innerText || (m.innerText || '').split(/\n/)[0] || m.dataset?.name || m.dataset?.id || '').replace(/\s+/g, ' ').trim();
              return raw.replace(/^(?:stage|zone|map)\s*\d+\s*[:·-]?\s*/i, '').trim();
            };
            const mapList = maps.map((el) => {
              const nm = getMapLabel(el);
              const fullK = normId(`${nm} ${el.innerText || ''} ${el.dataset?.id || ''} ${el.dataset?.name || ''} ${el.dataset?.map || ''} ${el.dataset?.biome || ''} ${el.dataset?.region || ''}`);
              return { el, name: nm, key: normId(nm || el.dataset?.id || ''), fullK };
            }).filter((x) => x.name && x.key);
            if (mapList.length) {
              const names = mapList.map((x) => x.name);
              state.discoveredMaps = names;
              try { state.registerDiscoveredMaps?.(names); } catch {}
            }
            const isMapActive = (el) => el.classList.contains('on') || el.classList.contains('active') || el.classList.contains('selected');
            const activeMap = mapList.find((x) => isMapActive(x.el));
            if (activeMap && !state.actualRunMap) state.actualRunMap = activeMap.name;
            if (state.autoPickedMap) return false;
            const mode = cfg.runMapMode || 'auto';
            const matchMapByName = (wantName) => {
              const wantK = normId(wantName);
              if (!wantK) return null;
              return mapList.find((x) => x.key === wantK)
                || mapList.find((x) => x.key.includes(wantK) || wantK.includes(x.key))
                || mapList.find((x) => x.fullK.includes(wantK))
                || null;
            };
            if (mode === 'keep') {
              state.autoPickedMap = activeMap?.name || 'keep';
              state.actualRunMap = activeMap?.name || '';
              return false;
            }
            let chosen = null;
            const challengeMap = plan?.map || cfg.leagueTarget?.map || '';
            if (mode === 'specific' && cfg.runMapName) {
              chosen = matchMapByName(cfg.runMapName);
            } else if (mode === 'random' && mapList.length) {
              const lastK = normId(state.lastPlayedMap || '');
              const pool = (mapList.length >= 2 && lastK) ? mapList.filter((x) => x.key !== lastK) : mapList;
              chosen = pool[Math.floor(Math.random() * pool.length)] || mapList[0];
            } else if (mode === 'cycle' && mapList.length) {
              const idx = Math.max(0, Math.floor(cfg.runMapCycleIdx || 0)) % mapList.length;
              chosen = mapList[idx];
              cfg.runMapCycleIdx = (idx + 1) % mapList.length;
              save();
            } else if (mode === 'auto' && challengeMap) {
              chosen = matchMapByName(challengeMap);
            }
            if (!chosen) {
              state.autoPickedMap = activeMap?.name || 'default';
              state.actualRunMap = activeMap?.name || '';
              return false;
            }
            state.autoPickedMap = chosen.name;
            state.actualRunMap = chosen.name;
            state.lastPlayedMap = chosen.name;
            if (isMapActive(chosen.el)) return false;
            chosen.el.click();
            log(`Auto-Run: selected map ${chosen.name} (${mode})`);
            return true;
          } },
          // 4) Difficulty selection: respects user-selected cfg.runDifficulty (highest | normal | hard | nightmare | current) and challenge-required plan.diff
          { action: () => {
            const tiers = [...document.querySelectorAll('.rg-tier')].filter(isVis);
            if (!tiers.length) return false;
            const rd = cfg.runDifficulty || (cfg.autoDifficulty ? 'highest' : 'current');
            const findTier = (want) => {
              const w = String(want || '').toLowerCase();
              const idxMap = { normal: 0, hard: 1, nightmare: 2 };
              const reMap = { normal: /normal|普通/i, hard: /hard|dif[íi]cil|困难/i, nightmare: /nightmare|pesadilla|噩梦/i };
              const re = reMap[w] || (w ? new RegExp(w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') : null);
              let idx = re ? tiers.findIndex((t) => !t.classList.contains('locked') && re.test(t.textContent || '')) : -1;
              if (idx < 0 && w in idxMap) {
                const wantIdx = Math.min(idxMap[w], tiers.length - 1);
                for (let k = wantIdx; k >= 0; k--) { if (!tiers[k].classList.contains('locked')) { idx = k; break; } }
              }
              return idx;
            };
            let pick = -1;
            if (rd === 'normal' || rd === 'hard' || rd === 'nightmare') {
              // User explicitly set a target difficulty for Auto-Run
              pick = findTier(rd);
            } else {
              // 'highest' or 'current': honor challenge-required difficulty first if any
              if (plan?.diff) pick = findTier(plan.diff);
              if (pick < 0 && rd === 'highest') {
                for (let k = 0; k < tiers.length; k++) if (!tiers[k].classList.contains('locked')) pick = k;
              }
            }
            if (pick < 0 || tiers[pick].classList.contains('on')) return false;
            const lbl = (tiers[pick].textContent || '').trim().split(/\s+/)[0] || ('Tier ' + pick);
            tiers[pick].click();
            log('Auto-start: difficulty ' + lbl);
            return true;
          } },
          // 5) Select Suggested Starter Pokémon (when Auto-Run is active and starter selector is open)
          { action: () => {
            if (!plan?.partner || /any\s*(unlocked\s*)?partner/i.test(plan.partner)) return false;
            const wantKey = normId(plan.partner);
            if (!wantKey || state.autoPickedStarter === wantKey) return false;
            // Only pick starter when Confirm Starter (ls-go) or Start button is present so we don't click random menu items
            if (!document.querySelector('button.ls-go, .ls-grid, .ls-list, .char-grid')) return false;
            const cards = findLeagueCardsDOM().filter((c) => {
              const cls = String(c.className || '').toLowerCase();
              return !/\block|unowned|missing/.test(cls) && c.dataset?.locked !== 'true' && !(c.innerText || '').includes('🔒');
            });
            const match = cards.find((c) => {
              const nm = normId((c.innerText || '').split(/\n/)[0].replace(/^#?\d+\s*/, '') || c.dataset?.id || c.dataset?.name || c.querySelector('img')?.alt || '');
              return nm === wantKey || (nm && nm.includes(wantKey));
            });
            if (!match) { state.autoPickedStarter = wantKey; return false; }
            state.autoPickedStarter = wantKey;
            if (/\bon\b|\bactive\b|\bsel/.test(String(match.className || '').toLowerCase())) return false;
            match.click();
            log('Auto-Run: selected starter ' + plan.partner);
            return true;
          } },
          // 5b) Optional: Auto-select specific Build Plan pill / dropdown on Classic pre-match when configured
          { action: () => {
            if (!plan?.buildPlanName) return false;
            const wantPlan = normId(plan.buildPlanName);
            if (!wantPlan || state.autoPickedPlan === wantPlan) return false;
            if (!document.querySelector('button.ls-go, button.btn.big.red, .rg-tier')) return false;
            const denyRe = /^(?:start|launch|play|begin|go|back|menu|close|new|\+\s*new|rename|duplicate|delete|ready|rent|share|screenshot|normal|hard|nightmare|classic|ranked)$/i;
            // Check <select> dropdowns first
            for (const sel of document.querySelectorAll('select')) {
              if (!isVis(sel) || sel.closest('#pb-bot, #pb-league')) continue;
              const opt = [...sel.options].find((o) => {
                const ok = normId(o.textContent || o.value || '');
                return ok && (ok === wantPlan || ok.includes(wantPlan));
              });
              if (opt) {
                state.autoPickedPlan = wantPlan;
                if (sel.value === opt.value) return false;
                sel.value = opt.value;
                sel.dispatchEvent(new Event('change', { bubbles: true }));
                log('Auto-Run: selected build plan ' + plan.buildPlanName);
                return true;
              }
            }
            // Check visible plan pills / buttons (strip trailing planned count e.g. "Plan 1 27")
            const cands = [...document.querySelectorAll('button, [role="tab"], [role="button"]')].filter((b) => {
              if (!isVis(b) || b.closest('#pb-bot, #pb-league')) return false;
              const raw = (b.innerText || '').replace(/\s+/g, ' ').trim();
              if (!raw || raw.length > 48 || denyRe.test(raw)) return false;
              const stripped = normId(raw.replace(/\s+\d+$/, ''));
              return stripped === wantPlan || normId(raw) === wantPlan;
            });
            if (!cands.length) return false;
            const pick = cands[0];
            state.autoPickedPlan = wantPlan;
            if (/\bon\b|\bactive\b|\bsel/.test(String(pick.className || '').toLowerCase()) || pick.getAttribute('aria-selected') === 'true') return false;
            pick.click();
            log('Auto-Run: selected build plan ' + plan.buildPlanName);
            return true;
          } },
          ['button.ls-go', null],                        // 6) Confirm starter Pokémon
          ['button.btn.big.red', /出发|empezar|start|launch|begin|go/i], // 7) Start run
          // 8) If Auto-Run was started from a submenu (The League / Achievements) with no Play/Start button visible, click Back/Close to return to main menu
          { action: () => {
            if (!cfg.autoPlan) return false;
            if (document.querySelector('button.mm-item.play, .mh-pill, .rg-tier, button.ls-go, button.btn.big.red, .sm-modal, .season-modal')) return false;
            if (cfg.autoPlan === 'stardust' || cfg.autoPlan === 'build') {
              const claims = findClaimableAchButtons();
              if (claims.length) { claims[0].click(); log('Auto-Run: claimed achievement dust'); return true; }
            }
            const back = [...document.querySelectorAll('button')].find((b) => isVis(b) && (/^(back|menu|main menu|close|exit|volver|menú|cerrar|返回|主菜单|关闭|✕|×)$/i.test((b.innerText || '').trim()) || /\bback\b|\bclose\b/.test(String(b.className || '').toLowerCase())));
            if (!back) return false;
            back.click();
            log('Auto-Run: returning to main menu');
            return true;
          } },
        ];
        for (const step of flow) {
          if (step.action) {
            if (step.action()) { state.autoStartAt = now; break; }
            continue;
          }
          const [sel, re] = step;
          const el = [...document.querySelectorAll(sel)].find((b) => isVis(b) && (!re || re.test((b.innerText || '').replace(/\n/g, ''))));
          if (el) { el.click(); state.autoStartAt = now; log('Auto-start: ' + (el.innerText || '').replace(/\n/g, ' ').slice(0, 14)); break; }
        }
      }

      // Save recovery prompt (.season-modal with green Continue button after crash/reload)
      if (!run && wantMenuAuto && now - (state.autoStartAt || 0) > 800) {
        const contBtn = document.querySelector('.season-modal .btn.green, .season-modal .btn.green.big');
        if (contBtn && !document.querySelector('.season-modal .cl-mbtns')) { contBtn.click(); state.autoStartAt = now; log('Save recovery: clicked Continue'); }
      }
      // Offline confirmation prompt when server is unreachable after clicking Play Again -> pick "Play Offline"
      if (now - state.restartAt < 20000) {
        const btns = document.querySelectorAll('.season-modal .cl-mbtns button'); // Order: Cancel / Play Offline / Retry
        if (btns.length === 3) { btns[1].click(); log('Playing offline'); state.restartAt = 0; }
      }
      if (!wantMenuAuto || !run || run.state !== 'over' || state.restartTimer) return;
      if (!state.runAllowed) return;             // Previous run was not allowed (e.g. ranked) -> do not auto-restart
      const sm = document.querySelector('.sm-modal');
      if (!sm) return;
      const again = sm.querySelector('button.btn.green.big, button.btn.green');
      const menuBtn = [...sm.querySelectorAll('button')].find((b) => !b.disabled && /menu|menú|lobby|home|volver|主菜单|返回|exit|salir/i.test((b.textContent || '').trim()))
        || [...sm.querySelectorAll('button.btn.ghost')].find((b) => !b.disabled && b !== again);
      const exitBtn = cfg.autoPlan ? (menuBtn || again) : again;
      if (!exitBtn) return;
      if (cfg.maxRuns > 0 && state.runsDone >= cfg.maxRuns) {
        cfg.autoRestart = false; cfg.autoPlan = null; save();
        log('Max runs reached, stopping');
        return;
      }
      state.runsDone++;
      state.totalKills += run.stats?.kills || 0;
      log(cfg.autoPlan
        ? `Run #${state.runsDone} finished — returning to menu in ${cfg.restartDelay}s for next suggestion`
        : `Run #${state.runsDone} finished, starting next in ${cfg.restartDelay}s`);
      state.restartTimer = setTimeout(() => {
        state.restartTimer = null;
        const smNow = document.querySelector('.sm-modal');
        if (!smNow || !(cfg.autoRestart || cfg.autoPlan)) return;
        const ag = smNow.querySelector('button.btn.green.big, button.btn.green');
        const mb = [...smNow.querySelectorAll('button')].find((b) => !b.disabled && /menu|menú|lobby|home|volver|主菜单|返回|exit|salir/i.test((b.textContent || '').trim()))
          || [...smNow.querySelectorAll('button.btn.ghost')].find((b) => !b.disabled && b !== ag);
        const btn = cfg.autoPlan ? (mb || ag) : ag;
        if (btn) {
          state.restartAt = performance.now();
          state.run = null;
          state.autoPlanRecomputed = false;
          state.autoPickedStarter = null;
          state.autoPickedPlan = null;
          state.autoPickedMap = null;
          state.postRunClaimPending = !!(cfg.autoPlan && cfg.autoClaimAch);
          state.postRunLabPending = !!(cfg.autoPlan && cfg.autoLab);
          state.postRunLabBuys = 0;
          state.postRunPhase = null;
          btn.click();
        }
      }, cfg.restartDelay * 1000);
    } catch {}
  }, 500);

  // ==================== Panel UI ====================
  const TOGGLES = [                              // [Section, [[settingKey, label, hotkey], ...]]
    ['Movement', [['autoMove', 'Auto-move + loot', 'F8'], ['autoDodge', 'Dash when surrounded'], ['autoJump', 'Auto-jump (anti-stuck)', 'F6'], ['exploreMap', 'Explore whole map for all zones']]],
    ['Priority Loot', [['getMeta', 'Meta resources (Bonk, leads)'], ['getMons', 'Catch weakened Pokémon'], ['freeCage', 'Free caged Pokémon (paid)'],
      ['openFree', 'Free Poké Balls'], ['getLoot', 'Coins / Items / XP'], ['openPaid', 'Paid Poké Balls (if affordable)']]],
    ['Interactables', [['useMisc', 'Magnemite / Berries / Rocks / Altars'], ['risky', 'Cursed Altar / Ball / Rhydon (risky)'], ['usePurpleAltars', 'Purple / Golden / Gengar altars'],
      ['useNpc', 'Shop / Ditto / Dojo / Bill etc.'], ['shopMultiBuy', 'Shop: buy multiple items'], ['fuseBeforeLeave', 'Fuse moves before leaving zone'], ['allowMissingNoSoftlock', 'Allow MissingNo. fusion if softlocked'], ['rifts', 'Rift automation (open & enter)'], ['saveIncense3', 'Save 3 incense for Fused Rifts'], ['bossAt3', 'Auto-summon stage boss'], ['portal', 'Enter portal when ready'], ['stayAtPortal', 'Stay at portal until low HP'], ['enterOvertime', 'Enter Overtime after Sanctuary']]],
    ['Combat', [['fight', 'Fight to level up (approach & orbit)'], ['autoUlt', 'Auto Ultimate (R) on crowds'], ['autoForm', 'Auto Mega / Max Form (F)'], ['ultDive', 'Dive into crowd for Ult, then retreat'], ['clearMob', 'Clear large crowds (orbit edge)'], ['hunt', 'Hunt: capture / shiny / treasure / elite / boss']]],
    ['Survival', [['flee', 'Flee + seek heal at low HP']]],
    ['Choices', [['autoPick', 'Auto-pick level-up cards', 'F9'], ['usePlan', 'Prioritize Build Plan cards/items'], ['inRunCriteriaDraft', 'Boost cards for active challenge criteria'], ['allowCurse', 'Allow Difficulty / Curse cards'], ['autoReroll', 'Reroll if all 3 cards are junk'], ['autoBanish', 'Banish recurring junk cards'], ['autoItem', 'Auto-pick Poké Ball items'], ['autoBless', 'Auto-pick blessings'], ['autoModal', 'Auto-handle other modals']]],
    ['Farming', [['autoRestart', 'Auto-start next run', 'F10'], ['autoDifficulty', 'Auto-select highest difficulty'], ['watchdog', 'Watchdog: auto-restart if stuck'], ['restartOnCatch', 'Auto-restart after catching Pokémon']]],
  ];
  const KIND_EN = { candy: 'Rare Candy', chestkey: 'Chest Key', coin: 'Coin', xp: 'XP', heal: 'Heal', magnet: 'Magnet', bomb: 'Bomb', repel: 'Repel',
    bonk: 'Bonk', freechest: 'Great Ball', chest: 'Poké Ball', cage: 'Caged Pokémon', berry: 'Berry', rock: 'Rock', snorlax: 'Snorlax', altar: 'Altar',
    challenge: 'Challenge Altar', boss: 'Summon Boss', shrine: 'Summon Boss', portal: 'Portal', cursed: 'Cursed Altar', cursedchest: 'Cursed Ball', greed: 'Gengar Altar', rhydon: 'Rhydon',
    meowth: 'Meowth Shop', slots: 'Slots', ditto: 'Ditto', hypno: 'Hypno', porygon: 'Porygon', dojo: 'Dojo', nest: 'Nest', bill: 'Bill', fossil: 'Fossil' };
  const cn = (k) => KIND_EN[k] || (k?.startsWith('tm-') ? 'TM' : k);

  function panel() {
    if (document.getElementById('pb-bot')) return;
    const el = document.createElement('div');
    el.id = 'pb-bot';
    // Style: dark translucent card with sections and toggle switches; .on green = active, .off red = paused
    el.innerHTML = `
      <style>
        #pb-bot{position:fixed;top:12px;right:12px;z-index:2147483647;width:260px;max-height:calc(100vh - 24px);overflow:auto;
          background:rgba(18,20,28,.92);color:#e8eaf2;font:12.5px/1.45 system-ui,"Segoe UI",sans-serif;border-radius:10px;
          box-shadow:0 6px 24px rgba(0,0,0,.45);border:1px solid rgba(255,255,255,.08);user-select:none}
        #pb-bot .hd{display:flex;align-items:center;gap:8px;padding:8px 10px;cursor:move;background:rgba(255,255,255,.04);border-radius:10px 10px 0 0}
        #pb-bot .hd b{flex:1;font-size:13px}
        #pb-bot .hd button{background:none;border:0;color:#aab;font-size:15px;cursor:pointer;padding:0 4px}
        #pb-bot .hd button.live-btn{font-size:12px;padding:1px 5px;border-radius:5px;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.05);color:#9aa1b8}
        #pb-bot .hd button.live-btn.on{background:rgba(47,158,90,.28);border-color:rgba(82,224,116,.5);color:#d7ffdf}
        #pb-bot .hd button.live-btn:hover{border-color:rgba(255,255,255,.35);color:#fff}
        #pb-bot .live-stats{display:none;margin:4px 10px 4px;padding:4px 6px;border-radius:6px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);font-size:10.5px;color:#cfd5ec;grid-template-columns:repeat(3,1fr);gap:2px 6px;text-align:center}
        #pb-bot .live-stats span{color:#8f96b0;display:block;font-size:9.5px}
        #pb-bot .live-stats b{color:#fff;font-weight:600}
        #pb-bot.live-off .live-wrap{display:none}
        #pb-bot .st{margin:8px 10px 2px;padding:4px 8px;border-radius:6px;font-weight:600;text-align:center}
        #pb-bot .on{background:#1d5e36;color:#c9f7d8}#pb-bot .off{background:#6b2525;color:#ffd6d6}
        #pb-bot .tg{margin:2px 10px 4px;font-size:11.5px;color:#9aa1b8;text-align:center;min-height:16px}
        #pb-bot .sec{padding:4px 10px 6px;border-top:1px solid rgba(255,255,255,.06)}
        #pb-bot .sec h4{display:flex;align-items:center;justify-content:space-between;margin:4px 0 2px;font-size:11px;letter-spacing:.08em;color:#8f96b0;font-weight:600;cursor:pointer}
        #pb-bot .sec h4:hover{color:#cfd5ec}
        #pb-bot .sec h4 i{font-style:normal;font-size:10px;opacity:.75}
        #pb-bot .sec.closed .sec-b{display:none}
        #pb-bot .presets{display:grid;grid-template-columns:repeat(4,1fr);gap:4px;margin:2px 0 2px}
        #pb-bot .pbtn{padding:3px 2px;border-radius:5px;background:#262a39;border:1px solid #444a5e;color:#cfd5ec;font-size:10.5px;text-align:center;cursor:pointer}
        #pb-bot .pbtn:hover{background:#343b52;border-color:#687296}
        #pb-bot .pbtn.rst{color:#ffb3b3;border-color:#6b3535}
        #pb-bot .row{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:3px 0;cursor:pointer}
        #pb-bot .row kbd{font:10px monospace;color:#8f96b0;border:1px solid #444a5e;border-radius:3px;padding:0 3px;margin-left:4px}
        #pb-bot .sw{position:relative;width:30px;height:16px;border-radius:8px;background:#3a3f52;flex:none;transition:background .15s}
        #pb-bot .sw::after{content:"";position:absolute;top:2px;left:2px;width:12px;height:12px;border-radius:50%;background:#cfd3e0;transition:left .15s}
        #pb-bot .sw.y{background:#2f9e5a}#pb-bot .sw.y::after{left:16px;background:#fff}
        #pb-bot select,#pb-bot input[type=number]{background:#262a39;color:#e8eaf2;border:1px solid #444a5e;border-radius:4px;padding:1px 4px;font:inherit}
        #pb-bot select{max-width:132px}
        #pb-bot input[type=number]{width:52px}
        #pb-bot .stats{display:grid;grid-template-columns:1fr 1fr;gap:2px 10px}
        #pb-bot .stats span{color:#8f96b0}#pb-bot .stats b{float:right;color:#fff;font-weight:600}
        #pb-bot .chips{display:grid;grid-template-columns:repeat(3,1fr);gap:4px;margin-top:4px}
        #pb-bot .chip{padding:3px 4px;border-radius:5px;background:#262a39;border:1px solid #444a5e;color:#9aa1b8;font-size:11px;text-align:center;cursor:pointer;transition:all .12s}
        #pb-bot .chip.y{background:#1d5e36;border-color:#2f9e5a;color:#eafff0;font-weight:600}
        #pb-bot .log{font-size:11px;color:#9aa1b8;white-space:pre-line;min-height:14px}
        #pb-bot .ap-stop{display:none;width:calc(100% - 20px);margin:4px 10px 2px;padding:5px 8px;border-radius:6px;border:1px solid #e05252;background:#8c2828;color:#ffe6e6;font:600 12px/1.25 system-ui;cursor:pointer;text-align:center}
        #pb-bot .ap-stop:hover{background:#a83232}
        #pb-bot .goal-hud{display:none;margin:4px 10px 4px;padding:6px 7px;border-radius:7px;background:linear-gradient(180deg,rgba(44,68,118,.34),rgba(24,34,58,.46));border:1px solid rgba(114,166,255,.38);font-size:11px;line-height:1.35}
        #pb-bot .goal-hud .gh-hd{display:flex;align-items:center;gap:5px;cursor:pointer}
        #pb-bot .goal-hud .gh-mode{flex:0 0 auto;font-size:9px;font-weight:700;letter-spacing:.3px;padding:1px 5px;border-radius:4px;background:rgba(155,114,242,.3);color:#e7daff;text-transform:uppercase}
        #pb-bot .goal-hud .gh-mode.tuned{background:rgba(47,129,247,.32);color:#cce3ff}
        #pb-bot .goal-hud .gh-mode.plan{background:rgba(255,255,255,.1);color:#c4d2ea}
        #pb-bot .goal-hud .gh-ttl{flex:1;min-width:0;font-weight:700;color:#e6f0ff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
        #pb-bot .goal-hud .gh-pct{flex:0 0 auto;font-size:10px;font-weight:700;color:#9ed4ff}
        #pb-bot .goal-hud .gh-hd i{font-style:normal;font-size:10px;opacity:.75}
        #pb-bot .goal-hud.closed .gh-body{display:none}
        #pb-bot .goal-hud .gh-gbar{height:3px;border-radius:2px;background:rgba(255,255,255,.1);margin-top:4px;overflow:hidden}
        #pb-bot .goal-hud .gh-gbar i{display:block;height:100%;background:linear-gradient(90deg,#4ea1ff,#7ce38b)}
        #pb-bot .goal-hud .gh-ctx{display:flex;flex-wrap:wrap;gap:3px;margin-top:4px}
        #pb-bot .goal-hud .gh-chip{padding:1px 5px;border-radius:4px;background:rgba(255,255,255,.08);color:#c7daf7;font-size:9.5px}
        #pb-bot .goal-hud .gh-chip.ok{background:rgba(46,160,67,.28);color:#bdf5c9}
        #pb-bot .goal-hud .gh-chip.warn{background:rgba(255,193,7,.22);color:#ffe49c}
        #pb-bot .goal-hud .gh-list{display:flex;flex-direction:column;gap:4px;margin-top:5px}
        #pb-bot .goal-hud .gh-item{padding:4px 6px;border-radius:5px;background:rgba(12,16,28,.45);border:1px solid rgba(255,255,255,.08)}
        #pb-bot .goal-hud .gh-item.pri{border-color:rgba(114,166,255,.55);background:rgba(30,52,92,.44)}
        #pb-bot .goal-hud .gh-item.met{border-color:rgba(82,224,116,.5);background:rgba(28,68,42,.36)}
        #pb-bot .goal-hud .gh-it-top{display:flex;align-items:center;justify-content:space-between;gap:4px}
        #pb-bot .goal-hud .gh-it-top b{font-size:10.5px;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;flex:1;min-width:0}
        #pb-bot .goal-hud .gh-it-stat{flex:0 0 auto;font-size:9.5px;font-weight:700;color:#ffd98e}
        #pb-bot .goal-hud .gh-it-stat.ok{color:#8ff0a4}
        #pb-bot .goal-hud .gh-fbtn{flex:0 0 auto;border:1px solid rgba(114,166,255,.35);border-radius:4px;background:rgba(47,129,247,.16);color:#cfe4ff;font:600 9px/1.1 system-ui;padding:1px 4px;cursor:pointer}
        #pb-bot .goal-hud .gh-fbtn:hover{background:rgba(47,129,247,.38);color:#fff}
        #pb-bot .goal-hud .gh-fbtn.on{border-color:rgba(255,204,102,.65);background:rgba(255,204,102,.22);color:#ffe8a3;cursor:default}
        #pb-bot .goal-hud .gh-it-req{font-size:10px;color:#b8c8e2;margin-top:2px;line-height:1.3;white-space:normal;overflow-wrap:anywhere}
        #pb-bot .goal-hud .gh-it-live{margin-top:2px;font-size:9.5px;font-weight:600;color:#98f2a7}
        #pb-bot .goal-hud .gh-pbar{height:3px;border-radius:2px;background:rgba(255,255,255,.1);margin-top:3px;overflow:hidden}
        #pb-bot .goal-hud .gh-pbar i{display:block;height:100%;background:#5aa9ff}
        #pb-bot .goal-hud .gh-pbar.met i{background:#46d369}
        #pb-bot .goal-hud .gh-fbar{display:flex;flex-wrap:wrap;gap:3px;margin-top:4px}
        #pb-bot .goal-hud .gh-fpill{border:1px solid rgba(255,255,255,.12);border-radius:9px;background:rgba(255,255,255,.05);color:#a9bbd8;font:600 9px/1.2 system-ui;padding:1px 6px;cursor:pointer}
        #pb-bot .goal-hud .gh-fpill.on{background:rgba(47,129,247,.32);border-color:rgba(114,166,255,.6);color:#fff}
        #pb-bot .goal-hud .gh-more{width:100%;margin-top:4px;border:1px dashed rgba(114,166,255,.35);border-radius:5px;background:rgba(255,255,255,.03);color:#9ec5ff;font:600 9.5px/1.3 system-ui;padding:2px 6px;cursor:pointer;text-align:center}
        #pb-bot .goal-hud .gh-more:hover{background:rgba(47,129,247,.16);color:#fff}
        #pb-bot .goal-hud .gh-live{display:flex;flex-wrap:wrap;gap:3px;margin-top:5px;padding-top:4px;border-top:1px solid rgba(255,255,255,.08)}
        #pb-bot .goal-hud .gh-tag{padding:1px 5px;border-radius:4px;background:rgba(92,166,255,.16);color:#cfe4ff;font-size:9.5px}
        #pb-bot .goal-hud .gh-tag.live{background:rgba(52,208,88,.18);color:#c2f7cc}
        #pb-bot .goal-hud .gh-tag.btn{cursor:pointer;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.06);color:#d7e7ff}
        #pb-bot .goal-hud .gh-tag.btn.on{border-color:rgba(82,224,116,.55);background:rgba(46,160,67,.28);color:#c9f7d8}
        #pb-bot .goal-hud .gh-q{margin-top:4px;font-size:9.5px;color:#ffd98e;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
        #pb-bot .bguide{display:none;margin:4px 10px 4px;padding:6px 7px;border-radius:6px;background:rgba(36,52,44,.42);border:1px solid rgba(92,214,141,.35);font-size:11px;line-height:1.35}
        #pb-bot .bguide .bg-hd{display:flex;align-items:center;justify-content:space-between;cursor:pointer;font-weight:700;color:#b8f5cf}
        #pb-bot .bguide .bg-hd i{font-style:normal;font-size:10px;opacity:.8}
        #pb-bot .bguide.closed .bg-body{display:none}
        #pb-bot .bguide .bg-act{margin-top:4px;padding:4px 6px;border-radius:5px;background:rgba(255,204,102,.13);border:1px solid rgba(255,204,102,.35);color:#ffe4a8;font-weight:600;font-size:11px}
        #pb-bot .bguide .bg-act.ready{background:rgba(52,208,88,.18);border-color:rgba(82,224,116,.5);color:#caffd7}
        #pb-bot .bguide .bg-bar{height:4px;border-radius:2px;background:rgba(255,255,255,.1);margin-top:4px;overflow:hidden}
        #pb-bot .bguide .bg-bar i{display:block;height:100%;background:linear-gradient(90deg,#52d080,#ffcc66,#ff6b6b)}
        #pb-bot .bguide .bg-row{margin-top:4px;display:flex;flex-wrap:wrap;gap:3px}
        #pb-bot .bguide .bg-pill{padding:1px 5px;border-radius:4px;background:rgba(255,255,255,.08);color:#dce4f5;font-size:10px}
        #pb-bot .bguide .bg-pill.ok{background:rgba(47,158,90,.32);color:#c9f7d8}
        #pb-bot .bguide .bg-pill.fus{background:rgba(155,114,242,.32);color:#e6d8ff}
        #pb-bot .bguide .bg-pill.plan{background:rgba(255,193,7,.24);color:#ffe7a0;border:1px solid rgba(255,193,7,.4)}
        #pb-bot .bguide .bg-lbl{margin-top:4px;font-size:10px;color:#93a8b8;font-weight:600}
        #pb-bot .bguide .bg-meta{margin-top:3px;font-size:10px;color:#a8c4b8;display:flex;justify-content:space-between;gap:6px}
        #pb-bot .bguide .bg-warn{margin-top:4px;padding:3px 6px;border-radius:4px;background:rgba(220,76,76,.18);border:1px solid rgba(224,96,96,.42);color:#ffc4c4;font-size:10px;font-weight:600}
        #pb-bot.min .body{display:none}
      </style>
      <div class="hd"><b>PokéBonk Bot</b><button type="button" id="pb-live-tog" class="live-btn" title="Show / Hide Live Run Details">📊</button><button id="pb-min" title="Collapse / Expand (F2)">–</button></div>
      <div class="st off" id="pb-st">Waiting for run to start...</div>
      <button type="button" class="ap-stop" id="pb-stop-ap">⏹ Stop Auto-Run</button>
      <div class="live-wrap" id="pb-live-wrap">
        <div class="live-stats" id="pb-live-stats"></div>
        <div class="goal-hud" id="pb-goal-hud"></div>
        <div class="bguide" id="pb-build-guide"></div>
        <div class="tg" id="pb-tg"></div>
      </div>
      <div class="body">
        <div class="sec" data-sec="Presets"><h4><span>Presets</span><i>▾</i></h4><div class="sec-b">
          <div class="presets">
            <button type="button" class="pbtn" data-pre="balanced" title="Balanced farming defaults">Balanced</button>
            <button type="button" class="pbtn" data-pre="luck" title="Prioritize Luck/XP/Gold, allow Curse & Purple Altars">Luck</button>
            <button type="button" class="pbtn" data-pre="rush" title="Immediate boss rush with DPS stats & 3 seals">Boss Rush</button>
            <button type="button" class="pbtn rst" data-pre="reset" title="Reset all settings to defaults">Reset</button>
          </div>
        </div></div>
        <div id="pb-toggles"></div>
        <div class="sec" data-sec="Priority Stats"><h4><span>Priority Stats (Cards / Items / Shop)</span><i>▾</i></h4><div class="sec-b">
          <div class="chips" id="pb-prio"></div>
        </div></div>
        <div class="sec" data-sec="Strategy"><h4><span>Strategy</span><i>▾</i></h4><div class="sec-b">
          <label class="row">Ult: min enemies within 10m <input type="number" id="pb-ult" min="1" max="60"></label>
          <label class="row">Clear mob: min within 15m <input type="number" id="pb-clr" min="5" max="200"></label>
          <label class="row">Interactable boost (1-5) <input type="number" id="pb-iab" min="1" max="5"></label>
          <label class="row">Combat priority (0-10) <input type="number" id="pb-fw" min="0" max="10"></label>
          <label class="row">XP orb priority (0-10) <input type="number" id="pb-xpw" min="0" max="10"></label>
          <label class="row">Flee below HP % <input type="number" id="pb-flee" min="5" max="90"></label>
          <label class="row">Leave portal below HP % <input type="number" id="pb-plhp" min="5" max="95"></label>
          <label class="row">Keep rerolls in reserve <input type="number" id="pb-kr" min="0" max="20"></label>
          <label class="row">Keep banishes in reserve <input type="number" id="pb-kb" min="0" max="20"></label>
          <label class="row">Watchdog: stuck min to restart <input type="number" id="pb-wd" min="1" max="30"></label>
          <label class="row">Mega / Max Form <select id="pb-fmode">
            <option value="smart">Boss + End/Swarm/Low HP</option><option value="boss">Boss only</option>
            <option value="always">Whenever ready</option></select></label>
          <label class="row">Slot machine <select id="pb-slots">
            <option value="off">Off (save gold)</option><option value="single">Single spin</option>
            <option value="x10">x10 multi-spin</option><option value="max">All-in (Máximo)</option></select></label>
          <label class="row">Ditto copy <select id="pb-ditto">
            <option value="smart">Smart (Plan &gt; Prio &gt; Rarity)</option><option value="plan">Build Plan First</option>
            <option value="rarity">Highest Rarity</option><option value="damage">Damage / Crit / Spd</option>
            <option value="econ">Gold / XP / Luck</option><option value="survival">HP / Armor / Sustain</option>
            <option value="manual">Manual (let me pick)</option></select></label>
          <label class="row">Fossil choice <select id="pb-fossil">
            <option value="smart">Smart (HP-aware)</option><option value="option1">Always Option #1</option>
            <option value="option2">Always Option #2</option><option value="skip">Skip (save HP)</option></select></label>
          <label class="row">Dojo / Porygon / Nest <select id="pb-dojo">
            <option value="smart">Smart (HP-aware)</option><option value="safe">Safe (avoid risk)</option>
            <option value="risky">Risky (max reward)</option></select></label>
          <label class="row">Summon boss at <select id="pb-bmin">
            <option value="10">Immediately</option><option value="5">5 min left</option>
            <option value="4">4 min left</option><option value="3">3 min left</option>
            <option value="2">2 min left</option><option value="1">1 min left</option></select></label>
          <label class="row">Boss seals <select id="pb-seals">
            <option value="0">0 seals</option><option value="1">1 seal</option>
            <option value="2">2 seals</option><option value="3">3 seals</option></select></label>
          <label class="row">Jump mode <select id="pb-jump">
            <option value="always">Always jump</option><option value="stuck">Only when stuck</option></select></label>
          <label class="row">Card preference <select id="pb-pref">
            <option value="farm">Farm (Rarity + XP/Gold)</option><option value="rarity">Rarity only</option>
            <option value="moves">Moves first</option><option value="stats">Stats first</option></select></label>
          <label class="row">Run difficulty <select id="pb-rdiff">
            <option value="highest">Highest (Auto)</option><option value="normal">Normal</option>
            <option value="hard">Hard</option><option value="nightmare">Nightmare</option>
            <option value="current">Keep current</option></select></label>
          <label class="row">Run map <select id="pb-rmap">
            <option value="auto">Auto (Optimal)</option><option value="random">Random</option>
            <option value="cycle">Cycle all</option><option value="specific">Specific (Planner)</option>
            <option value="keep">Keep current</option></select></label>
          <label class="row">Next run delay (sec) <input type="number" id="pb-delay" min="0" max="60"></label>
          <label class="row">Max runs (0 = unlimited) <input type="number" id="pb-max" min="0" max="999"></label>
        </div></div>
        <div class="sec" data-sec="Stats"><h4><span>Stats</span><i>▾</i></h4><div class="sec-b"><div class="stats" id="pb-stats"></div></div></div>
        <div class="sec" data-sec="Log"><h4><span>Log</span><i>▾</i></h4><div class="sec-b"><div class="log" id="pb-log"></div></div></div>
        <div class="sec" style="color:#8f96b0;font-size:11px">F1 Planner · F2 Bot · WASD/Arrows override anytime · Auto-pauses in Ranked/Co-op/Duel</div>
      </div>`;
    document.documentElement.appendChild(el);
    const $ = (id) => el.querySelector('#' + id);

    const sws = {};                              // settingKey -> toggle switch element
    for (const [title, items] of TOGGLES) {      // Build collapsible toggle sections
      const sec = document.createElement('div'); sec.className = 'sec'; sec.dataset.sec = title;
      sec.innerHTML = `<h4><span>${title}</span><i>▾</i></h4><div class="sec-b"></div>`;
      const secBody = sec.querySelector('.sec-b');
      for (const [key, label, hot] of items) {
        const row = document.createElement('div'); row.className = 'row';
        row.innerHTML = `<span>${label}${hot ? `<kbd>${hot}</kbd>` : ''}</span><i class="sw"></i>`;
        row.onclick = () => {
          cfg[key] = !cfg[key];
          if (key === 'autoDifficulty') {
            cfg.runDifficulty = cfg.autoDifficulty ? 'highest' : 'current';
            try { document.querySelectorAll('#pbl-rdiff .ldiff-btn').forEach((b) => b.classList.toggle('on', b.dataset.d === cfg.runDifficulty)); } catch {}
          }
          save(); sync();
        };  // Toggle and save on click
        sws[key] = row.querySelector('.sw');
        secBody.appendChild(row);
      }
      $('pb-toggles').appendChild(sec);
    }
    // Wire collapsible headers for every section
    if (!cfg.secClosed || typeof cfg.secClosed !== 'object') cfg.secClosed = {};
    const bindSections = () => {
      el.querySelectorAll('.sec[data-sec]').forEach((sec) => {
        const key = sec.dataset.sec;
        const hd4 = sec.querySelector('h4');
        const arr = hd4?.querySelector('i');
        const applySec = () => {
          const closed = !!cfg.secClosed[key];
          sec.classList.toggle('closed', closed);
          if (arr) arr.textContent = closed ? '▸' : '▾';
        };
        if (hd4 && !hd4.__pbBound) {
          hd4.__pbBound = true;
          hd4.onclick = () => { cfg.secClosed[key] = !cfg.secClosed[key]; save(); applySec(); };
        }
        applySec();
      });
    };
    bindSections();
    // Quick presets & reset defaults
    const PRESETS = {
      balanced: { prefer: 'farm', prioStats: [], allowCurse: false, bossAtMin: 4, bossSeals: 3, saveIncense3: true, usePurpleAltars: false, stayAtPortal: false, enterOvertime: false, shopMultiBuy: true, slotsMode: 'off' },
      luck: { prefer: 'farm', prioStats: ['luck', 'xpGain', 'gold'], allowCurse: true, bossAtMin: 2, bossSeals: 3, saveIncense3: true, usePurpleAltars: true, stayAtPortal: true, portalLeaveHp: 40, shopMultiBuy: true, slotsMode: 'off' },
      rush: { prefer: 'farm', prioStats: ['damage', 'attackSpeed', 'crit'], allowCurse: false, bossAtMin: 10, bossSeals: 3, saveIncense3: false, usePurpleAltars: false, stayAtPortal: false, enterOvertime: false, autoRestart: true, slotsMode: 'off' },
    };
    el.querySelectorAll('.pbtn').forEach((btn) => {
      btn.onclick = () => {
        const p = btn.dataset.pre;
        if (p === 'reset') {
          const keepX = cfg.x, keepY = cfg.y, keepLX = cfg.leagueX, keepLY = cfg.leagueY;
          Object.keys(cfg).forEach((k) => delete cfg[k]);
          Object.assign(cfg, { ...defaults, prioStats: [], secClosed: {}, x: keepX, y: keepY, leagueX: keepLX, leagueY: keepLY });
          log('Settings reset to defaults');
        } else if (PRESETS[p]) {
          Object.assign(cfg, PRESETS[p], { prioStats: [...PRESETS[p].prioStats] });
          log(`Applied preset: ${btn.textContent}`);
        }
        save(); sync(); bindSections();
      };
    });
    const chips = {};                            // statKey -> chip element
    for (const def of STAT_DEFS) {
      const c = document.createElement('div'); c.className = 'chip'; c.textContent = def.label;
      c.title = `Prioritize ${def.label} in level-up cards, items, blessings, and shops`;
      c.onclick = () => {
        const list = Array.isArray(cfg.prioStats) ? [...cfg.prioStats] : [];
        const idx = list.indexOf(def.key);
        if (idx >= 0) list.splice(idx, 1); else list.push(def.key);
        cfg.prioStats = list; save(); sync();
      };
      chips[def.key] = c;
      $('pb-prio').appendChild(c);
    }
    const pref = $('pb-pref'), delay = $('pb-delay'), max = $('pb-max'), jump = $('pb-jump'), seals = $('pb-seals'), bmin = $('pb-bmin'), slotsSel = $('pb-slots'), fmodeSel = $('pb-fmode'), dittoSel = $('pb-ditto'), fossilSel = $('pb-fossil'), dojoSel = $('pb-dojo'), rdiffSel = $('pb-rdiff'), rmapSel = $('pb-rmap');
    jump.onchange = () => { cfg.jumpMode = jump.value; save(); };   // Update jump mode
    seals.onchange = () => { cfg.bossSeals = Math.max(0, Math.min(3, Math.round(+seals.value))); save(); sync(); }; // Update boss seal count
    bmin.onchange = () => { cfg.bossAtMin = Math.max(1, Math.min(10, Math.round(+bmin.value))); save(); sync(); };   // Update boss summon time
    slotsSel.onchange = () => { cfg.slotsMode = slotsSel.value; save(); sync(); }; // Update slot machine mode
    fmodeSel.onchange = () => { cfg.formMode = fmodeSel.value; save(); sync(); };  // Update Mega / Max Form timing mode
    dittoSel.onchange = () => { cfg.dittoMode = dittoSel.value; save(); sync(); }; // Update Ditto copy ranking mode
    fossilSel.onchange = () => { cfg.fossilMode = fossilSel.value; save(); sync(); }; // Update Fossil choice mode
    dojoSel.onchange = () => { cfg.dojoMode = dojoSel.value; save(); sync(); };    // Update Dojo / Porygon / Nest choice mode
    rdiffSel.onchange = () => {
      cfg.runDifficulty = rdiffSel.value;
      cfg.autoDifficulty = rdiffSel.value === 'highest';
      save(); sync();
      try { document.querySelectorAll('#pbl-rdiff .ldiff-btn').forEach((b) => b.classList.toggle('on', b.dataset.d === cfg.runDifficulty)); } catch {}
    };
    rmapSel.onchange = () => {
      cfg.runMapMode = rmapSel.value;
      state.autoPickedMap = null;
      save(); sync();
      try {
        document.querySelectorAll('#pbl-rmap .ldiff-btn').forEach((b) => b.classList.toggle('on', b.dataset.m === cfg.runMapMode));
        const ml = document.getElementById('pbl-rmap-list');
        if (ml) ml.classList.toggle('show', cfg.runMapMode === 'specific');
      } catch {}
    };
    const ult = $('pb-ult');
    ult.onchange = () => { cfg.ultMin = Math.max(1, Math.min(60, Math.floor(+ult.value || 12))); save(); sync(); }; // Ult enemy threshold
    const num = (id, key, lo, hi, def) => { const e = $(id); e.onchange = () => { const v = Math.floor(+e.value); cfg[key] = Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : def; save(); sync(); }; return e; };
    const fleeIn = num('pb-flee', 'fleeHp', 5, 90, 30), plhpIn = num('pb-plhp', 'portalLeaveHp', 5, 95, 40), krIn = num('pb-kr', 'keepReroll', 0, 20, 0),
      kbIn = num('pb-kb', 'keepBanish', 0, 20, 1), wdIn = num('pb-wd', 'watchMin', 1, 30, 2), xpIn = num('pb-xpw', 'xpW', 0, 10, 2), fwIn = num('pb-fw', 'fightW', 0, 10, 3), clrIn = num('pb-clr', 'clearMin', 5, 200, 30), iabIn = num('pb-iab', 'iaBoost', 1, 5, 2);
    fwIn.addEventListener('change', () => { cfg.fightWSet = true; save(); });
    xpIn.addEventListener('change', () => { cfg.xpWSet = true; save(); });   // Mark user-customized weights; numeric inputs auto-clamp
    function sync() {                            // Sync settings to panel controls
      for (const k in sws) sws[k].classList.toggle('y', !!cfg[k]);
      const activePrio = prioList();
      for (const k in chips) chips[k].classList.toggle('y', activePrio.includes(k));
      pref.value = cfg.prefer; delay.value = cfg.restartDelay; max.value = cfg.maxRuns; jump.value = cfg.jumpMode; seals.value = String(cfg.bossSeals ?? 3); bmin.value = String(cfg.bossAtMin ?? 4); slotsSel.value = cfg.slotsMode || 'off'; fmodeSel.value = cfg.formMode || 'smart'; dittoSel.value = cfg.dittoMode || 'smart'; fossilSel.value = cfg.fossilMode || 'smart'; dojoSel.value = cfg.dojoMode || 'smart'; rdiffSel.value = cfg.runDifficulty || (cfg.autoDifficulty ? 'highest' : 'current'); rmapSel.value = cfg.runMapMode || 'auto'; ult.value = cfg.ultMin;
      fleeIn.value = cfg.fleeHp; plhpIn.value = cfg.portalLeaveHp; krIn.value = cfg.keepReroll; kbIn.value = cfg.keepBanish; wdIn.value = cfg.watchMin; xpIn.value = cfg.xpW; fwIn.value = cfg.fightW; clrIn.value = cfg.clearMin; iabIn.value = cfg.iaBoost;
      el.classList.toggle('min', cfg.collapsed);
      $('pb-min').textContent = cfg.collapsed ? '+' : '–';
      const liveOn = cfg.liveDetailsOpen !== false;
      el.classList.toggle('live-off', !liveOn);
      const liveBtn = $('pb-live-tog');
      if (liveBtn) {
        liveBtn.classList.toggle('on', liveOn);
        liveBtn.title = liveOn ? 'Hide Live Run Details' : 'Show Live Run Details';
      }
    }
    sync();
    pref.onchange = () => { cfg.prefer = pref.value; save(); };
    delay.onchange = () => { cfg.restartDelay = Math.max(0, Math.min(60, +delay.value || 0)); save(); sync(); };
    max.onchange = () => { cfg.maxRuns = Math.max(0, Math.floor(+max.value || 0)); save(); sync(); };
    $('pb-live-tog').onclick = () => { cfg.liveDetailsOpen = !(cfg.liveDetailsOpen !== false); save(); sync(); };
    $('pb-min').onclick = () => { cfg.collapsed = !cfg.collapsed; save(); sync(); };

    // Dragging: drag the header to reposition the panel; position is persisted
    const hd = el.querySelector('.hd');
    const place = () => {
      if (cfg.x != null) {                       // Clamp saved position into viewport (e.g. after window resize)
        cfg.x = Math.max(0, Math.min(innerWidth - 120, cfg.x)); cfg.y = Math.max(0, Math.min(innerHeight - 300, cfg.y));
        el.style.left = cfg.x + 'px'; el.style.top = cfg.y + 'px'; el.style.right = 'auto';
      }
      const top = el.getBoundingClientRect().top;  // Scroll inside panel if taller than viewport
      el.style.maxHeight = Math.max(120, innerHeight - top - 8) + 'px'; el.style.overflowY = 'auto';
    };
    place();
    state.onResize = place;
    addEventListener('resize', place);           // Reposition on window resize
    // Use pointer capture on header so dragging reliably ends on release, cancel, blur, or lost capture.
    hd.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || e.target.tagName === 'BUTTON') return;  // Left-click only; ignore collapse button
      const r = el.getBoundingClientRect(), ox = e.clientX - r.left, oy = e.clientY - r.top; // Cursor offset within panel
      try { hd.setPointerCapture(e.pointerId); } catch {}           // Keep receiving move/up even outside window
      let done = false;
      const end = () => {                                           // Finish drag: remove listeners and save position
        if (done) return; done = true;
        hd.removeEventListener('pointermove', mv); hd.removeEventListener('pointerup', end);
        hd.removeEventListener('pointercancel', end); hd.removeEventListener('lostpointercapture', end);
        removeEventListener('blur', end);
        try { hd.releasePointerCapture(e.pointerId); } catch {}
        save();
      };
      const mv = (ev) => {
        if (!(ev.buttons & 1)) return end();                        // Safety check: left button already released -> stop
        cfg.x = Math.max(0, Math.min(innerWidth - 60, ev.clientX - ox)); cfg.y = Math.max(0, Math.min(innerHeight - 30, ev.clientY - oy)); place();
      };
      hd.addEventListener('pointermove', mv); hd.addEventListener('pointerup', end);
      hd.addEventListener('pointercancel', end); hd.addEventListener('lostpointercapture', end);
      addEventListener('blur', end);                                // Stop dragging on window blur
      e.preventDefault();                                           // Prevent text selection while dragging
    });

    // Prevent clicks/keys inside the panel from reaching the game
    for (const ev of ['mousedown', 'mouseup', 'click', 'keydown', 'pointerdown', 'wheel']) el.addEventListener(ev, (e) => e.stopPropagation());

    // Hotkeys (capture phase, intercepted before the game)
    let leagueApi = null;
    const onKey = (e) => {
      if (e.repeat || (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName || ''))) return;
      if (e.code === 'F1') {
        if (leagueApi?.toggleOpen) leagueApi.toggleOpen();
        else { cfg.leagueOpen = !cfg.leagueOpen; save(); }
        e.preventDefault();
        return;
      }
      const map = { F2: 'collapsed', F6: 'autoJump', F7: 'collapsed', F8: 'autoMove', F9: 'autoPick', F10: 'autoRestart' };
      const k = map[e.code];
      if (!k) return;
      cfg[k] = !cfg[k];
      if (k === 'autoRestart' && !cfg.autoRestart) {
        if (state.stopAutoPlan) state.stopAutoPlan();
        else cfg.autoPlan = null;
        if (state.restartTimer) { clearTimeout(state.restartTimer); state.restartTimer = null; } // Cancel pending restart & Auto-Run when toggled off
      }
      save(); sync(); e.preventDefault();
    };
    addEventListener('keydown', onKey, true); keyHandlers.push(onKey);

    // Refresh status bar, Stop Auto-Run button, current target, stats, log, and menu-only League Planner visibility every 0.3s
    try { leagueApi = initLeaguePlanner(sync); } catch {}
    const stopApBtn = $('pb-stop-ap');
    if (stopApBtn) stopApBtn.onclick = () => { if (state.stopAutoPlan) state.stopAutoPlan(); else { cfg.autoPlan = null; save(); sync(); } };
    let lastPassiveScan = 0, lastBuildSnap = 0;
    every(() => {
      const st = $('pb-st'), run = state.run;
      // frame() is not called while a modal is open or paused, so check run state and modals in addition to frame freshness
      const fresh = performance.now() - state.lastFrame < 1500;
      const inRun = !!run && run.state !== 'over' && !run.__pbDisposed && (fresh || run.state !== 'play' || !!document.querySelector('.modal, .rc-card, .rl-wrap'));
      const busy = inRun && !fresh;              // In run but paused / choosing
      st.textContent = state.restartTimer ? 'Starting next run...' : inRun ? state.reason + (busy ? ' (choosing)' : '') : 'Not in a run';
      st.className = 'st ' + ((inRun && state.allowed) || state.restartTimer ? 'on' : 'off');
      if (stopApBtn) {
        stopApBtn.style.display = cfg.autoPlan ? 'block' : 'none';
        if (cfg.autoPlan) stopApBtn.textContent = cfg.autoPlan === 'stardust' ? '⏹ Stop Dust Auto-Run' : cfg.autoPlan === 'build' ? '⏹ Stop Build Auto-Run' : '⏹ Stop League Auto-Run';
      }
      const goalHud = $('pb-goal-hud');
      if (goalHud) {
        const tgt = cfg.leagueTarget;
        const ap = cfg.autoPlan ? state.autoPlanTarget : null;
        const runSp = inRun && run?.player ? String(run.player.species || run.player.name || run.player.id || '') : '';
        const snap = state.getRunChallengeSnapshot ? state.getRunChallengeSnapshot(runSp) : null;
        const src = tgt || ap || (inRun ? snap : null);
        if (src) {
          const escH = (s) => String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
          const normK = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
          const modeLbl = cfg.autoPlan
            ? (cfg.autoPlan === 'stardust' ? '🔄 Dust' : cfg.autoPlan === 'build' ? '🔄 Build' : '🔄 Auto')
            : (tgt ? '🎯 Tuned' : '🧭 Plan');
          const modeCls = cfg.autoPlan ? 'gh-mode' : (tgt ? 'gh-mode tuned' : 'gh-mode plan');
          const goalLabel = ap?.goalLabel || tgt?.goalLabel || snap?.goalLabel || tgt?.name || ap?.title || 'Active Goal';
          const goalPct = ap?.goalPct ?? tgt?.goalPct ?? snap?.goalPct ?? null;
          const partner = ap?.partner || tgt?.partner || snap?.partner || '';
          const mapMode = cfg.runMapMode || 'auto';
          const map = state.actualRunMap || (mapMode === 'specific' ? cfg.runMapName : '') || ap?.map || tgt?.map || snap?.map || '';
          const mapSuffix = mapMode === 'random' ? ' (Rand)' : mapMode === 'cycle' ? ' (Cycle)' : mapMode === 'specific' ? ' (Pick)' : '';
          const diff = ap?.diff || tgt?.diff || snap?.diff || (cfg.runDifficulty && cfg.runDifficulty !== 'current' ? cfg.runDifficulty : '');
          const planNm = ap?.buildPlanName || '';
          const wanted = ap?.wantedMon || tgt?.wantedMon || '';
          const curSpK = normK(state.runStarterSpecies || runSp);
          const partK = normK(partner);
          const partMatch = inRun && curSpK && partK && (curSpK === partK || curSpK.includes(partK) || partK.includes(curSpK));

          // Context chips (Partner, Map, Difficulty, Build Plan, Wanted)
          const chips = [];
          if (partner && !/any.*partner/i.test(partner)) {
            chips.push(`<span class="gh-chip ${partMatch ? 'ok' : (inRun && curSpK ? 'warn' : '')}">${partMatch ? '✓ ' : ''}Play: ${escH(partner)}</span>`);
          }
          if (map) chips.push(`<span class="gh-chip">🗺 ${escH(map)}${escH(mapSuffix)}</span>`);
          else if (mapMode === 'random' || mapMode === 'cycle') chips.push(`<span class="gh-chip">🗺 ${mapMode === 'random' ? 'Random Map' : 'Cycle Maps'}</span>`);
          if (diff) chips.push(`<span class="gh-chip">⚔ ${escH(diff === 'highest' ? 'Highest' : diff)}</span>`);
          if (planNm) chips.push(`<span class="gh-chip">🔧 ${escH(planNm)}</span>`);
          if (wanted) chips.push(`<span class="gh-chip">🏷 ${escH(wanted)}</span>`);

          // Merge ALL applicable challenges for this run (primary tuned targets + all compatible League/Dust/Catch challenges!)
          const seenIt = new Set();
          const allItems = [];
          const pushIt = (it) => {
            if (!it || !it.name) return;
            const id = it.id || `${it.kind || 'league'}:${normK(it.name)}`;
            if (seenIt.has(id)) return;
            seenIt.add(id);
            allItems.push({ ...it, id });
          };
          for (const it of (tgt?.targets || [])) pushIt(it);
          for (const it of (snap?.targets || [])) pushIt(it);
          if (!allItems.length) {
            pushIt({
              id: `active:${normK(tgt?.name || ap?.title || goalLabel)}`,
              kind: cfg.goalMode === 'stardust' ? 'dust' : cfg.goalMode === 'catch' ? 'catch' : 'league',
              name: tgt?.name || ap?.title || goalLabel,
              reqText: tgt?.reqText || '',
              cur: 0, max: 0, oneRun: !!tgt?.oneRun,
              tags: tgt?.tags || [], types: tgt?.types || [],
              goalMode: cfg.goalMode || 'auto',
            });
          }

          // Category counts & filter pills (shown when 2+ categories apply to this run)
          const catCounts = { league: 0, dust: 0, catch: 0, build: 0 };
          for (const it of allItems) {
            if (it.kind === 'catch' || it.kind === 'shiny') catCounts.catch++;
            else if (it.kind === 'dust') catCounts.dust++;
            else if (it.kind === 'build') catCounts.build++;
            else catCounts.league++;
          }
          const activeCats = Object.entries(catCounts).filter(([, c]) => c > 0);
          let curCat = state.goalHudCat || 'all';
          if (curCat !== 'all' && !catCounts[curCat]) curCat = 'all';
          const filteredItems = curCat === 'all' ? allItems : allItems.filter((it) => {
            if (curCat === 'catch') return it.kind === 'catch' || it.kind === 'shiny';
            if (curCat === 'dust') return it.kind === 'dust';
            if (curCat === 'build') return it.kind === 'build';
            return it.kind !== 'catch' && it.kind !== 'shiny' && it.kind !== 'dust' && it.kind !== 'build';
          });
          const fBarHtml = activeCats.length >= 2
            ? `<div class="gh-fbar">`
              + `<button type="button" class="gh-fpill${curCat === 'all' ? ' on' : ''}" data-gcat="all">All (${allItems.length})</button>`
              + (catCounts.league ? `<button type="button" class="gh-fpill${curCat === 'league' ? ' on' : ''}" data-gcat="league">🔓 ${catCounts.league}</button>` : '')
              + (catCounts.dust ? `<button type="button" class="gh-fpill${curCat === 'dust' ? ' on' : ''}" data-gcat="dust">⭐ ${catCounts.dust}</button>` : '')
              + (catCounts.catch ? `<button type="button" class="gh-fpill${curCat === 'catch' ? ' on' : ''}" data-gcat="catch">🟢 ${catCounts.catch}</button>` : '')
              + (catCounts.build ? `<button type="button" class="gh-fpill${curCat === 'build' ? ' on' : ''}" data-gcat="build">🔧 ${catCounts.build}</button>` : '')
              + `</div>`
            : '';

          // Live per-challenge progress estimator against current in-run stats!
          const fpNow = inRun && run ? getFusionPlan(run) : null;
          const liveMetric = (it) => {
            if (!inRun || !run) return null;
            const rx = `${it.reqText || ''} ${it.name || ''}`;
            const numOf = (re) => { const m = re.exec(rx); return m ? +m[1].replace(/,/g, '') : 0; };
            const goldNeed = numOf(/(\d[\d,]*)\s*(?:gold|coins?|₽)/i);
            if (goldNeed > 0 && /gold|coin|hold|have|collect|spend/i.test(rx)) {
              const gNow = Math.floor(run.gold || 0);
              return { txt: gNow >= goldNeed ? `✓ Gold met (${gNow.toLocaleString()}g)` : `Live: ${gNow.toLocaleString()} / ${goldNeed.toLocaleString()}g`, met: gNow >= goldNeed, pct: Math.min(100, Math.round((gNow / goldNeed) * 100)) };
            }
            const lvNeed = numOf(/(?:reach|hit|get\s+to)?\s*(?:level|lv\.?)\s*(\d{1,3})\b/i);
            if (lvNeed >= 5 && lvNeed <= 200) {
              const lvNow = run.player?.level || 1;
              return { txt: lvNow >= lvNeed ? `✓ Level ${lvNeed} met!` : `Live: Lv ${lvNow} / ${lvNeed}`, met: lvNow >= lvNeed, pct: Math.min(100, Math.round((lvNow / lvNeed) * 100)) };
            }
            const minNeed = numOf(/(\d{1,3})\s*(?:min|minute|minutes)\b/i);
            if (minNeed >= 1 && minNeed <= 60 && /survive|last|stay|reach|play/i.test(rx)) {
              const sNow = Math.floor(run.time || 0), sNeed = minNeed * 60;
              const fm = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
              return { txt: sNow >= sNeed ? `✓ ${minNeed}m survived!` : `Live: ${fm(sNow)} / ${minNeed}:00`, met: sNow >= sNeed, pct: Math.min(100, Math.round((sNow / sNeed) * 100)) };
            }
            const fuseNeed = numOf(/fuse\s*(\d{1,2})\b|(\d{1,2})\s*fusions?/i);
            if (fpNow && (/fuse|fusion/i.test(rx))) {
              const fNeed = fuseNeed || 1, fNow = fpNow.fused.length;
              return { txt: fNow >= fNeed ? `✓ Fused ${fNow}/${fNeed}!` : `Live: ${fNow}/${fNeed} fused · Lv8: ${fpNow.ready.length}/2`, met: fNow >= fNeed, pct: Math.min(100, Math.round((fNow / fNeed) * 100)) };
            }
            const itemNeed = numOf(/(\d{1,2})\s*(?:items?|relics?)\b/i);
            if (itemNeed >= 2 && itemNeed <= 40 && /hold|have|equip|carry|collect/i.test(rx)) {
              const iNow = run.player?.items?.size ?? (Array.isArray(run.player?.items) ? run.player.items.length : 0);
              return { txt: iNow >= itemNeed ? `✓ ${iNow}/${itemNeed} items!` : `Live: ${iNow} / ${itemNeed} items`, met: iNow >= itemNeed, pct: Math.min(100, Math.round((iNow / itemNeed) * 100)) };
            }
            const capNow = (run.stats?.captured?.length || 0) + (run.stats?.shinies?.length || 0);
            if ((it.kind === 'catch' || /catch|capture/i.test(rx)) && capNow > 0) {
              return { txt: `Live: ${capNow} caught this run`, met: it.kind === 'catch' && capNow >= 1, pct: -1 };
            }
            const killNeed = numOf(/(?:defeat|kill|ko|beat)\s*(\d[\d,]*)\b/i);
            if (killNeed >= 20 && it.oneRun) {
              const kNow = run.stats?.kills || 0;
              return { txt: kNow >= killNeed ? `✓ ${killNeed.toLocaleString()} kills met!` : `Live: ${kNow.toLocaleString()} / ${killNeed.toLocaleString()} kills`, met: kNow >= killNeed, pct: Math.min(100, Math.round((kNow / killNeed) * 100)) };
            }
            return null;
          };

          const focusedId = tgt?.focusedId || allItems[0]?.id || '';
          const showAll = !!state.goalHudExpanded;
          const visibleItems = showAll ? filteredItems : filteredItems.slice(0, 3);
          const hiddenCount = Math.max(0, filteredItems.length - visibleItems.length);
          const iconFor = (k) => k === 'catch' ? '🟢' : k === 'shiny' ? '✨' : k === 'dust' ? '⭐' : k === 'build' ? '🔧' : '🔓';
          const listHtml = visibleItems.map((it) => {
            const isFoc = it.id === focusedId;
            const lm = liveMetric(it);
            const pct = it.max > 0 ? Math.min(100, Math.round(((it.cur || 0) / it.max) * 100)) : (lm && lm.pct >= 0 ? lm.pct : -1);
            const statTxt = it.kind === 'catch' ? 'Ready!'
              : it.max > 0 ? `${(it.cur || 0).toLocaleString()}/${it.max.toLocaleString()} (${pct}%)`
                : it.dust > 0 ? `+${it.dust.toLocaleString()}✦`
                  : it.oneRun ? 'One-Run' : '';
            const statOk = lm?.met || it.kind === 'catch' || (it.max > 0 && pct >= 100);
            return `<div class="gh-item${isFoc ? ' pri' : ''}${lm?.met ? ' met' : ''}">`
              + `<div class="gh-it-top"><b>${iconFor(it.kind)} ${escH(it.name)}</b>`
              + `${statTxt ? `<span class="gh-it-stat${statOk ? ' ok' : ''}">${escH(statTxt)}</span>` : ''}`
              + `<button type="button" class="gh-fbtn${isFoc ? ' on' : ''}" data-fid="${escH(it.id)}" title="${isFoc ? 'Currently focused for card drafting & pacing' : 'Switch live in-run focus & card drafting to this challenge'}">${isFoc ? '★ Focus' : 'Focus'}</button></div>`
              + (it.reqText ? `<div class="gh-it-req">${escH(it.reqText)}</div>` : '')
              + (lm ? `<div class="gh-it-live">${escH(lm.txt)}</div>` : '')
              + (pct >= 0 ? `<div class="gh-pbar${lm?.met ? ' met' : ''}"><i style="width:${pct}%"></i></div>` : '')
              + `</div>`;
          }).join('');
          const moreBtnHtml = (hiddenCount > 0 || (showAll && filteredItems.length > 3))
            ? `<button type="button" class="gh-more" id="pb-gh-more">${showAll ? 'Show fewer ▴' : `Show +${hiddenCount} more applicable challenge${hiddenCount === 1 ? '' : 's'} ▾`}</button>`
            : '';

          // Live in-run relevance metrics + active criteria boost tags + quick Stay-at-Portal toggle
          const tags = [...new Set([...(tgt?.tags || snap?.tags || []), ...(tgt?.types || [])])];
          const liveChips = [];
          if (inRun && run) {
            if (tags.includes('gold') || cfg.goalMode === 'gold') liveChips.push(`<span class="gh-tag live">💰 ${Math.floor(run.gold || 0).toLocaleString()}g</span>`);
            if (tags.includes('catch') || tags.includes('shiny') || cfg.goalMode === 'catch') liveChips.push(`<span class="gh-tag live">🔴 Caught: ${(run.stats?.captured?.length || 0) + (run.stats?.shinies?.length || 0)}</span>`);
            if (fpNow && (tags.includes('fusion') || cfg.goalMode === 'fusion')) liveChips.push(`<span class="gh-tag live">⚡ Lv8: ${fpNow.ready.length}/2 · Fused: ${fpNow.fused.length}</span>`);
            if (tags.includes('heal') || tags.includes('survive') || cfg.goalMode === 'heal') {
              const hpP = run.player?.maxHp ? Math.round((run.player.hp / run.player.maxHp) * 100) : 100;
              liveChips.push(`<span class="gh-tag live">❤ ${hpP}% HP · S${run.stage || 1}</span>`);
            }
            if (tags.includes('kills') || tags.includes('boss') || tags.includes('clear') || tags.includes('damage')) liveChips.push(`<span class="gh-tag live">💀 ${(run.stats?.kills || 0).toLocaleString()} kills</span>`);
            if (tags.includes('level')) liveChips.push(`<span class="gh-tag live">⬆ Lv ${run.player?.level || 1}</span>`);
            liveChips.push(`<button type="button" class="gh-tag btn${cfg.stayAtPortal ? ' on' : ''}" id="pb-gh-stay" title="Toggle Stay at Portal mid-run to extend or finish the zone">🚪 Stay: ${cfg.stayAtPortal ? 'ON' : 'OFF'}</button>`);
          }
          if (cfg.inRunCriteriaDraft !== false && tags.length) {
            for (const t of tags.slice(0, 4)) liveChips.push(`<span class="gh-tag">✨ ${escH(t)}</span>`);
          }

          const qArr = Array.isArray(cfg.goalQueue) ? cfg.goalQueue : [];
          const qHtml = qArr.length ? `<div class="gh-q">📋 Next in Queue (${qArr.length}): ${escH(qArr[0].label)}</div>` : '';
          const gOpen = cfg.goalHudOpen !== false;
          goalHud.className = 'goal-hud' + (gOpen ? '' : ' closed');
          const nextGoalHtml = `<div class="gh-hd" id="pb-gh-tog"><span class="${modeCls}">${modeLbl}</span><span class="gh-ttl" title="${escH(goalLabel)}">${escH(goalLabel)}</span>`
            + `${goalPct != null ? `<span class="gh-pct">${goalPct}%</span>` : ''}<i>${gOpen ? '▾' : '▸'}</i></div>`
            + (goalPct != null ? `<div class="gh-gbar"><i style="width:${Math.min(100, Math.max(0, goalPct))}%"></i></div>` : '')
            + `<div class="gh-body">`
            + (chips.length ? `<div class="gh-ctx">${chips.join('')}</div>` : '')
            + fBarHtml
            + `<div class="gh-list">${listHtml}</div>`
            + moreBtnHtml
            + (liveChips.length ? `<div class="gh-live">${liveChips.join('')}</div>` : '')
            + qHtml + `</div>`;
          if (goalHud.__lastHtml !== nextGoalHtml) {
            goalHud.__lastHtml = nextGoalHtml;
            goalHud.innerHTML = nextGoalHtml;
            const ghTog = goalHud.querySelector('#pb-gh-tog');
            if (ghTog) ghTog.onclick = () => {
              cfg.goalHudOpen = !(cfg.goalHudOpen !== false);
              save();
              goalHud.classList.toggle('closed', !cfg.goalHudOpen);
              const ic = ghTog.querySelector('i');
              if (ic) ic.textContent = cfg.goalHudOpen ? '▾' : '▸';
              goalHud.__lastHtml = '';
            };
            goalHud.querySelectorAll('.gh-fpill').forEach((b) => {
              b.onclick = () => { state.goalHudCat = b.dataset.gcat || 'all'; goalHud.__lastHtml = ''; };
            });
            const moreBtn = goalHud.querySelector('#pb-gh-more');
            if (moreBtn) moreBtn.onclick = () => { state.goalHudExpanded = !state.goalHudExpanded; goalHud.__lastHtml = ''; };
            const stayBtn = goalHud.querySelector('#pb-gh-stay');
            if (stayBtn) stayBtn.onclick = () => { cfg.stayAtPortal = !cfg.stayAtPortal; save(); sync(); goalHud.__lastHtml = ''; };
            goalHud.querySelectorAll('.gh-fbtn').forEach((b) => {
              b.onclick = () => {
                const picked = allItems.find((x) => x.id === b.dataset.fid);
                if (picked && state.focusInRunChallenge) { state.focusInRunChallenge(picked, allItems); goalHud.__lastHtml = ''; }
              };
            });
          }
          goalHud.style.display = 'block';
        } else {
          goalHud.style.display = 'none';
        }
      }
      const bGuide = $('pb-build-guide');
      if (bGuide) {
        if (inRun && run && run.player) {
          const sp = String(run.player.species || run.player.name || run.player.id || '');
          const guideSig = `${state.runStarterSpecies || ''}|${sp}`;
          if (state.syncActiveBuildItems && state.lastGuideSpecies !== guideSig) {
            state.lastGuideSpecies = guideSig;
            try { state.syncActiveBuildItems(sp, true); } catch {}
          }
          const bld = state.activeBuildObj;
          if (!bld) {
            bGuide.style.display = 'none';
          } else {
            const fp = getFusionPlan(run);
            const bldItems = dedupeBuildItems(bld.items);
            const escB = (s) => String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
            const eqMoveKeys = new Set(fp.moves.map((x) => x.key));
            const planMoves = bldItems.filter((it) => it.kind === 'move').sort((a, b) => (b.forFusion ? 1 : 0) - (a.forFusion ? 1 : 0));
            const missingMoves = planMoves.filter((it) => !eqMoveKeys.has(it.key));
            const missingFusionMoves = missingMoves.filter((it) => it.forFusion);
            const planFusions = bldItems.filter((it) => it.kind === 'fusion');
            const planGear = bldItems.filter((it) => it.kind === 'item' || it.kind === 'relic' || it.kind === 'vitamin');
            const emptySlots = Math.max(0, fp.slots - fp.moves.length);
            const fmtT = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
            // Compute Bill distance & compass direction if visible on map
            let billHint = '';
            if (fp.billOnMap && run.player.pos) {
              const bdx = fp.billOnMap.x - run.player.pos.x, bdz = fp.billOnMap.z - run.player.pos.z;
              const bd = Math.round(Math.hypot(bdx, bdz));
              const dirs = ['E', 'SE', 'S', 'SW', 'W', 'NW', 'N', 'NE'];
              const dirLbl = dirs[Math.round(Math.atan2(bdz, bdx) / (Math.PI / 4) + 8) % 8];
              billHint = ` · Bill ${bd}m ${dirLbl}`;
            } else if (fp.billUsedHere) {
              billHint = ' · Bill used here';
            } else {
              billHint = ' · Explore for Bill';
            }
            let actCls = 'bg-act';
            let actMsg = '';
            if (fp.canFuseNow) {
              actCls = 'bg-act ready';
              const pairTxt = fp.ready.slice(0, 2).map((x) => x.name).join(' + ');
              actMsg = `⚡ Fuse Now: ${pairTxt}${billHint}`;
            } else if (emptySlots > 0 && missingMoves.length) {
              const topPicks = (missingFusionMoves.length ? missingFusionMoves : missingMoves).slice(0, 3).map((x) => (x.forFusion ? `★${x.name}` : x.name)).join(', ');
              actMsg = `➕ Pick Move (${emptySlots} open): ${topPicks}`;
            } else if (fp.needsLeveling && fp.under8.length) {
              const needTxt = fp.under8.slice(0, 2).map((x) => `${x.name} (${x.level}/8)`).join(' & ');
              const urgTxt = cfg.fuseBeforeLeave ? ` · Urgency ${Math.round(fp.urgency * 100)}% (${fmtT(fp.timeLeft)})` : '';
              actMsg = `🔼 Level for Fusion: ${needTxt}${urgTxt}`;
            } else if (fp.fused.length) {
              const dom = state.lastBuild?.dominant || 'mixed';
              actMsg = `✓ ${fp.fused.length} Fused · Scale ${dom} & planned gear`;
            } else {
              actMsg = `Pick moves toward Lv 8 to unlock Bill's Fusion`;
            }
            const eqPills = fp.moves.map((x) => {
              const cls = x.isFused ? 'bg-pill fus' : x.level >= 8 ? 'bg-pill ok' : x.isFusionIng || x.isPlanned ? 'bg-pill plan' : 'bg-pill';
              const tag = x.isFused ? '⚡' : x.level >= 8 ? '✓' : x.isFusionIng ? '★' : '';
              return `<span class="${cls}">${tag}${escB(x.name)} Lv${x.level}</span>`;
            }).join('');
            const pickNextHtml = missingMoves.length
              ? `<div class="bg-lbl">Pick Moves for Combos (${planMoves.length - missingMoves.length}/${planMoves.length}):</div><div class="bg-row">${missingMoves.slice(0, 6).map((x) => `<span class="bg-pill ${x.forFusion ? 'plan' : ''}">${x.forFusion ? '★ ' : ''}${escB(x.name)}</span>`).join('')}</div>`
              : '';
            const fusionsHtml = planFusions.length
              ? `<div class="bg-lbl">Target Fusions:</div><div class="bg-row">${planFusions.slice(0, 4).map((x) => `<span class="bg-pill fus">🔮 ${escB(x.name)}</span>`).join('')}</div>`
              : '';
            const gearHtml = planGear.length
              ? `<div class="bg-lbl">Plan Gear (${planGear.length}):</div><div class="bg-row">${planGear.slice(0, 6).map((x) => `<span class="bg-pill">${escB(x.name)}</span>`).join('')}${planGear.length > 6 ? `<span class="bg-pill">+${planGear.length - 6}</span>` : ''}</div>`
              : '';
            const urgBar = (cfg.fuseBeforeLeave && fp.urgency > 0)
              ? `<div class="bg-bar" title="Pre-exit fusion urgency: ${Math.round(fp.urgency * 100)}%"><i style="width:${Math.round(fp.urgency * 100)}%"></i></div>`
              : '';
            const timedZone = !isEndless(run) && !run.tower && !run.expedition;
            let metaHtml = '';
            if (timedZone) {
              const bossSecLeft = Math.max(0, bossStartSec() - (run.stageTime || 0));
              const bossTxt = run.boss?.alive
                ? '⚔ Boss Active'
                : run.stageCleared
                  ? (fp.canFuseNow && cfg.fuseBeforeLeave ? '🚪 Portal Open · Fuse First' : '🚪 Portal Open')
                  : (cfg.bossAt3 && !run.bossSpawned ? (bossSecLeft > 0 ? `⚔ Boss in ${fmtT(bossSecLeft)}` : '⚔ Boss Summon Ready') : `Stage ${run.stage || 1}`);
              const rightTxt = cfg.fuseBeforeLeave && (fp.canFuseNow || fp.needsLeveling)
                ? `⚡ Fuse ${Math.round(fp.urgency * 100)}% · ${fmtT(fp.timeLeft)}`
                : `⏱ ${fmtT(fp.timeLeft)} left`;
              metaHtml = `<div class="bg-meta"><span>${escB(bossTxt)}</span><span>${escB(rightTxt)}</span></div>`;
            }
            const missingNoWarn = (state.billSkipSig && state.billSkipSig === moveSig(run))
              ? `<div class="bg-warn">⚠ Current Lv8 pair only makes MissingNo.${cfg.allowMissingNoSoftlock ? ' — will fuse if softlocked at max moves' : ' — level another move'}</div>`
              : '';
            const open = cfg.buildGuideOpen !== false;
            bGuide.className = 'bguide' + (open ? '' : ' closed');
            const ttl = `🧭 ${escB(bld.partner || sp)} · ${escB(bld.name)}`;
            const nextGuideHtml = `<div class="bg-hd" id="pb-bg-tog"><span>${ttl}</span><i>${open ? '▾' : '▸'}</i></div>`
              + `<div class="bg-body"><div class="${actCls}">${escB(actMsg)}</div>${urgBar}${metaHtml}${missingNoWarn}`
              + (eqPills ? `<div class="bg-lbl">Equipped Moves (${fp.moves.length}/${fp.slots}):</div><div class="bg-row">${eqPills}</div>` : '')
              + pickNextHtml + fusionsHtml + gearHtml + `</div>`;
            if (bGuide.__lastHtml !== nextGuideHtml) {
              bGuide.__lastHtml = nextGuideHtml;
              bGuide.innerHTML = nextGuideHtml;
              const bgTog = bGuide.querySelector('#pb-bg-tog');
              if (bgTog) bgTog.onclick = () => {
                cfg.buildGuideOpen = !(cfg.buildGuideOpen !== false);
                save();
                bGuide.classList.toggle('closed', !cfg.buildGuideOpen);
                const ic = bgTog.querySelector('i');
                if (ic) ic.textContent = cfg.buildGuideOpen ? '▾' : '▸';
                bGuide.__lastHtml = '';
              };
            }
            bGuide.style.display = 'block';
          }
        } else {
          state.lastGuideSpecies = '';
          bGuide.style.display = 'none';
        }
      }
      $('pb-tg').textContent = inRun && state.allowed && state.target ? 'Target: ' + cn(state.target) : '';
      const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
      const left = run && !isEndless(run) && !run.tower && !run.expedition ? fmt(Math.max(0, 600 - (run.stageTime || 0))) : '-';
      const liveStatsEl = $('pb-live-stats');
      if (liveStatsEl) {
        if (inRun && run) {
          const hpPct = run.player?.maxHp ? `${Math.round((run.player.hp / run.player.maxHp) * 100)}%` : '-';
          const lsHtml = `<div><span>Stage / Lv</span><b>S${run.stage || 1} · ${run.player?.level ?? '-'}</b></div>`
            + `<div><span>Zone Left</span><b>${left}</b></div>`
            + `<div><span>HP</span><b>${hpPct}</b></div>`
            + `<div><span>Time</span><b>${fmt(run.time || 0)}</b></div>`
            + `<div><span>Gold</span><b>${Math.floor(run.gold || 0)}</b></div>`
            + `<div><span>Kills</span><b>${run.stats?.kills ?? 0}</b></div>`;
          if (liveStatsEl.__lastHtml !== lsHtml) { liveStatsEl.__lastHtml = lsHtml; liveStatsEl.innerHTML = lsHtml; }
          liveStatsEl.style.display = 'grid';
        } else {
          liveStatsEl.style.display = 'none';
        }
      }
      const cell = (k, v) => `<div><span>${k}</span><b>${v}</b></div>`;
      $('pb-stats').innerHTML =
        cell('Run Time', run ? fmt(run.time || 0) : '-') + cell('Zone Left', left) +
        cell('Level', run?.player?.level ?? '-') + cell('Gold', run ? Math.floor(run.gold || 0) : '-') +
        cell('Kills', run?.stats?.kills ?? '-') + cell('Runs Done', state.runsDone) + cell('Total Kills', state.totalKills);
      $('pb-log').textContent = state.log.join('\n');
      const now = performance.now();
      if (inRun && run) {
        state.lastRunStats = {
          species: String(run.player?.species || run.player?.name || run.player?.id || ''),
          level: run.player?.level || 1,
          stage: run.stage || 1,
          time: Math.floor(run.time || 0),
          kills: run.stats?.kills || 0,
          gold: Math.floor(run.gold || 0),
        };
        if (now - lastBuildSnap > 8000) { lastBuildSnap = now; try { analyzeBuild(run); } catch {} }
      }
      if (leagueApi) {
        leagueApi.setVisible(!inRun);            // Strictly hidden during runs; visible only in menus / post-run
        if (!inRun && now - lastPassiveScan > 1500) {
          lastPassiveScan = now;
          leagueApi.passiveTick();
        }
      }
    }, 300);
  }

  // ==================== Separate Menu-Only League Planner & Build Optimizer ====================
  // 100% dynamically discovered from (1) live JS bundle, (2) localStorage save / run.meta, and (3) diff-based League DOM scanning. Zero hardcoded Pokémon or unlock rules.
  const LEAGUE_KEY = 'pbBot.leagueCache.v2';
  const ELEM_TYPES = ['fire', 'water', 'grass', 'electric', 'ice', 'psychic', 'ghost', 'poison', 'ground', 'rock', 'fighting', 'flying', 'dragon', 'dark', 'steel', 'fairy', 'bug', 'normal'];
  const normId = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/♀/g, 'f').replace(/♂/g, 'm').toLowerCase().replace(/[^a-z0-9]/g, '');
  const titleCase = (s) => String(s || '').replace(/[_-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()).trim();
  const escHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const COPYING_SKIP_RE = /^(?:copying\s*(?:allowed|disabled|off|on|not\s*allowed)?|allow\s*copy(?:ing)?)$/i;
  const NON_MON_PARTNER_RE = /^(?:builds?|my\s*builds?|build\s*plans?|build\s*planner|rental|rentals?|rental\s*builds?|community|loadouts?|selected\s*plan|active\s*build\s*plan|active\s*plan|all|with\s*a?\s*build|without\s*a?\s*build|lab|laboratory|shop|league|the\s*league|achievements?|moves?|vitamins?|vitamines?|fusions?|items?|relics?|training\s*grounds?|none|empty|copying\s*(?:allowed|disabled|off|on|not\s*allowed)?|allow\s*copy(?:ing)?)$/i;

  function cleanBuildItemName(raw) {
    return String(raw || '')
      .replace(/[★☆⭐✓✔🔒⚠]/g, '')
      .replace(/\s*(?:for\s*your\s*fusion|archived|not\s*in\s*your\s*league|isn'?t\s*in\s*your\s*league.*|taught\s*by\s+.*|not\s*unlocked.*|locked)\s*$/gi, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  const STARTS_CAP_RE = /^\p{Lu}/u;
  const REGIONS_LIST = ['kanto', 'johto', 'hoenn', 'sinnoh', 'unova', 'kalos', 'alola', 'galar', 'hisui', 'paldea'];
  // Detect ALL-CAPS UI headers / section labels (e.g. "UNLOCK REQUIREMENT", "CHALLENGE TO ADD IT TO YOUR LEAGUE", "PASSIVE", "LOCKED")
  function isAllCapsText(s) {
    const letters = String(s || '').replace(/[^\p{L}]/gu, '');
    return letters.length >= 2 && letters === letters.toUpperCase() && letters !== letters.toLowerCase();
  }
  const LEAGUE_BOILERPLATE_RE = /^(?:how\s+it\s+joins|complete\s+the\s+challenge\.?$|your\s+progress\s+is\s+saved|appears\s+in\s+the\s+wild|you'?ll\s+see\s+it\s+in\s+your\s+next\s+run|weaken\s+it\s+and\s+capture|throw\s+the\s+pok[eé]\s*ball|wanted\s+pok[eé]mon|mark\s+it\s+so\s+its\s+line|where\s+its\s+line\s+lives|look\s+for\s+it|class\s*&\s*kits?|its\s+passive\s+and\s+attack\s+kit|shares?\s+its\s+kit\s+with|can\s+learn\s+the\s+kits?\s+of|complete\s+its\s+challenge\s+so\s+it\s+appears|not\s+in\s+your\s+league(?:\s+yet)?|in\s+your\s+league|gen\s*\d+\s*[·•-]?|challenge\s+to\s+add\s+it\s+to\s+your\s+league|#\d+\b)/i;
  function cleanChallengeText(raw) {
    return String(raw || '')
      .split(/\s*(?:·|•|\r?\n)\s*/g)
      .map((seg) => seg.trim())
      .filter((seg) => seg.length >= 3 && !isAllCapsText(seg) && !LEAGUE_BOILERPLATE_RE.test(seg) && !/^\d[\d,]*\s*\/\s*\d[\d,]*$/.test(seg))
      .join(' · ')
      .trim();
  }

  function dedupeBuildItems(items) {
    if (!Array.isArray(items)) return [];
    const byName = new Map();
    const byKey = new Map();
    const out = [];
    for (const raw of items) {
      if (!raw) continue;
      const nm = cleanBuildItemName(raw.name || raw.key || '');
      if (!nm || nm.length < 2 || !STARTS_CAP_RE.test(nm) || COPYING_SKIP_RE.test(nm)) continue;
      const nk = normId(nm);
      const rk = normId(raw.key || nm);
      if (!nk && !rk) continue;
      const ex = (nk && byName.get(nk)) || (rk && byKey.get(rk)) || null;
      if (!ex) {
        const entry = {
          key: nk || rk,
          name: nm,
          kind: raw.kind || 'item',
          icon: raw.icon || '',
          owned: !!raw.owned,
          locked: !!raw.locked,
          cost: raw.cost || 0,
          forFusion: !!raw.forFusion,
          warnReason: raw.warnReason || '',
        };
        out.push(entry);
        if (nk) byName.set(nk, entry);
        if (rk) byKey.set(rk, entry);
      } else {
        // Merge into existing entry — never create a duplicate!
        if (raw.icon && !ex.icon) ex.icon = raw.icon;
        if (raw.kind && raw.kind !== 'item' && ex.kind === 'item') ex.kind = raw.kind;
        if (raw.cost > 0 && !ex.cost) ex.cost = raw.cost;
        if (raw.forFusion) ex.forFusion = true;
        if (raw.warnReason && !ex.warnReason) ex.warnReason = raw.warnReason;
        if (raw.locked || raw.warnReason) { ex.locked = true; ex.owned = false; }
        else if (raw.owned && !ex.locked) { ex.owned = true; }
        if (rk) byKey.set(rk, ex);
      }
    }
    return out;
  }

  function loadLeagueCache() {
    let c = { updatedAt: 0, mons: {}, achs: {}, lab: {}, builds: {}, meta: { runs: 0, maps: [], diffs: [], played: [] } };
    try { const raw = JSON.parse(localStorage.getItem(LEAGUE_KEY) || '{}'); if (raw && typeof raw === 'object') c = { ...c, ...raw, mons: { ...(raw.mons || {}) }, achs: { ...(raw.achs || {}) }, lab: { ...(raw.lab || {}) }, builds: { ...(raw.builds || {}) }, meta: { ...c.meta, ...(raw.meta || {}) } }; } catch {}
    // Prune any previously-cached rarity/UI junk entries ("Common", "Uncommon", "Favorite", etc.) and strip "Favorite" from cached names
    if (c.mons && typeof c.mons === 'object') {
      const JUNK_MON_RE = /^(?:common|uncommon|rare|epic|legendary|mythical|mythic|ultra|exotic|secret|special|physical|mixed|favorite|favorited|favorites|unfavorite|fav|pinned|pin|starter|starters|owned|unowned|caught|uncaught|locked|unlocked|shiny|shinies|all|new|max|active|selected|equipped|in\s*your\s*league|not\s*in\s*your\s*league)$/i;
      for (const [mk, m] of Object.entries(c.mons)) {
        const cleanNm = String(m?.name || '').replace(/[\r\n]+/g, ' ').replace(/\b(?:un)?favorit(?:e|ed|es)\b/gi, '').replace(/[★☆⭐♥❤✓✔🔒✨]/g, '').replace(/\s+/g, ' ').trim();
        if (!m || !cleanNm || JUNK_MON_RE.test(cleanNm) || JUNK_MON_RE.test(mk) || isAllCapsText(cleanNm)) { delete c.mons[mk]; continue; }
        if (m.reqText) {
          const cleanedReq = cleanChallengeText(m.reqText);
          if (cleanedReq !== m.reqText) m.reqText = cleanedReq;
        }
        if (cleanNm !== m.name) {
          m.name = cleanNm;
          const nk = normId(cleanNm);
          if (nk && nk !== mk && !mk.startsWith('mystery')) {
            if (!c.mons[nk]) c.mons[nk] = { ...m, id: nk };
            delete c.mons[mk];
          }
        }
      }
    }
    // Prune any previously-cached "Copying allowed" or generic screen-title ("Builds · Selected Plan") entries & deduplicate items/warnings
    if (c.builds && typeof c.builds === 'object') {
      for (const [bk, b] of Object.entries(c.builds)) {
        const bNm = String(b?.name || '').trim();
        const bPt = String(b?.partner || '').trim();
        if (!b || COPYING_SKIP_RE.test(bNm) || COPYING_SKIP_RE.test(bPt) || NON_MON_PARTNER_RE.test(bPt) || (!bPt && /^(?:selected\s*plan|active\s*build\s*plan)$/i.test(bNm))) {
          delete c.builds[bk];
          continue;
        }
        if (Array.isArray(b.items)) b.items = dedupeBuildItems(b.items);
        if (Array.isArray(b.warnings)) {
          const seenW = new Set();
          b.warnings = b.warnings.map((w) => String(w || '').replace(/\s+/g, ' ').trim()).filter((w) => {
            const lw = w.toLowerCase();
            if (!w || seenW.has(lw)) return false;
            seenW.add(lw);
            return true;
          });
        }
      }
    }
    return c;
  }
  // ==================== PokéAPI Dex Number -> Name Resolver (cached once in localStorage) ====================
  // Dynamically fetches the National Dex species list from PokéAPI (single request, cached 30 days)
  // so locked "??? #144" League cards automatically resolve to their real Pokémon names (e.g. "Articuno").
  const POKEAPI_DEX_KEY = 'pbBot.pokeApiDex.v1';
  let pokeApiDexMap = {};
  let pokeApiDexState = 'idle';                  // idle | loading | ready | failed
  const pokeApiWaiters = [];

  function formatPokeApiSlug(slug) {
    const s = String(slug || '').toLowerCase().trim();
    if (!s) return '';
    if (s === 'nidoran-f') return 'Nidoran♀';
    if (s === 'nidoran-m') return 'Nidoran♂';
    if (s === 'mr-mime') return 'Mr. Mime';
    if (s === 'mime-jr') return 'Mime Jr.';
    if (s === 'mr-rime') return 'Mr. Rime';
    if (s === 'farfetchd') return "Farfetch'd";
    if (s === 'sirfetchd') return "Sirfetch'd";
    if (s === 'type-null') return 'Type: Null';
    if (s === 'flabebe') return 'Flabébé';
    if (/^(?:ho-oh|porygon-z|jangmo-o|hakamo-o|kommo-o|wo-chien|chien-pao|ting-lu|chi-yu)$/.test(s)) {
      return s.split('-').map((p, i) => (i > 0 && p === 'o') ? 'o' : (p[0].toUpperCase() + p.slice(1))).join('-');
    }
    return s.split('-').map((p) => p ? (p[0].toUpperCase() + p.slice(1)) : '').join(' ').trim();
  }

  function loadPokeApiDexCache() {
    try {
      const raw = JSON.parse(localStorage.getItem(POKEAPI_DEX_KEY) || '{}');
      if (raw && raw.map && typeof raw.map === 'object' && Object.keys(raw.map).length >= 150) {
        pokeApiDexMap = raw.map;
        if (Date.now() - (raw.updatedAt || 0) < 30 * 86400 * 1000) pokeApiDexState = 'ready';
      }
    } catch {}
  }
  loadPokeApiDexCache();

  function lookupPokeApiName(dexNum) {
    const n = parseInt(String(dexNum || '').replace(/^#/, ''), 10);
    if (!Number.isFinite(n) || n < 1 || n > 2000) return '';
    return pokeApiDexMap[String(n)] || '';
  }

  function ensurePokeApiDex(onReady) {
    if (typeof onReady === 'function') {
      if (pokeApiDexState === 'ready') { try { onReady(pokeApiDexMap); } catch {} return; }
      pokeApiWaiters.push(onReady);
    }
    if (pokeApiDexState === 'loading' || pokeApiDexState === 'ready') return;
    pokeApiDexState = 'loading';
    try {
      fetch('https://pokeapi.co/api/v2/pokemon-species?limit=1500')
        .then((res) => (res && res.ok ? res.json() : null))
        .then((data) => {
          const results = Array.isArray(data?.results) ? data.results : [];
          if (results.length < 150) { pokeApiDexState = 'failed'; return; }
          const map = {};
          for (const item of results) {
            const m = /\/(\d+)\/?$/.exec(String(item?.url || ''));
            if (!m) continue;
            const num = String(parseInt(m[1], 10));
            const nm = formatPokeApiSlug(item.name);
            if (num && nm) map[num] = nm;
          }
          pokeApiDexMap = map;
          pokeApiDexState = 'ready';
          try { localStorage.setItem(POKEAPI_DEX_KEY, JSON.stringify({ updatedAt: Date.now(), map })); } catch {}
          while (pokeApiWaiters.length) {
            const cb = pokeApiWaiters.shift();
            try { cb(pokeApiDexMap); } catch {}
          }
        })
        .catch(() => { pokeApiDexState = 'failed'; pokeApiWaiters.length = 0; });
    } catch {
      pokeApiDexState = 'failed';
      pokeApiWaiters.length = 0;
    }
  }

  function resolveMysteryMonsFromDex(cache) {
    if (!cache?.mons || !Object.keys(pokeApiDexMap).length) return 0;
    let resolved = 0;
    for (const [mk, m] of Object.entries({ ...cache.mons })) {
      if (!m) continue;
      const isMystery = mk.startsWith('mystery') || /^\?{2,}/.test(String(m.name || '')) || mk.startsWith('monslot');
      if (!isMystery) continue;
      // Only resolve from an explicit National Dex # (never guess from grid slot position!)
      let dex = m.dexNum || '';
      if (!dex) {
        const dm = /^mysterydex0*(\d+)$/i.exec(mk);
        if (dm) dex = String(parseInt(dm[1], 10));
      }
      if (!dex) continue;
      const realName = lookupPokeApiName(dex);
      if (!realName) continue;
      const nk = normId(realName);
      if (!nk) continue;
      if (cache.mons[nk] && nk !== mk) {
        const ex = cache.mons[nk];
        if (!ex.dexNum) ex.dexNum = dex;
        if (!ex.reqText && m.reqText) ex.reqText = m.reqText;
        if (!ex.max && m.max) { ex.cur = m.cur; ex.max = m.max; }
        delete cache.mons[mk];
      } else {
        cache.mons[nk] = { ...m, id: nk, name: realName, dexNum: dex, fromPokeApi: true };
        if (nk !== mk) delete cache.mons[mk];
      }
      resolved++;
    }
    return resolved;
  }

  function saveLeagueCache(c) {
    c.updatedAt = Date.now();
    c.__rev = (c.__rev || 0) + 1;
    try { localStorage.setItem(LEAGUE_KEY, JSON.stringify(c)); } catch {}
  }
  function upsertMon(cache, patch) {
    const k = normId(patch.id || patch.name);
    if (!k || k.length < 2 || k.length > 44) return false;
    const existed = !!cache.mons[k];
    const prev = cache.mons[k] || { id: k, name: titleCase(patch.name || patch.id), types: [], reqText: '', unlocked: false, eligible: false, shiny: false, played: false, cur: 0, max: 0 };
    const next = { ...prev };
    let diff = !existed;
    const isMysteryKey = k.startsWith('mystery');
    if (patch.name && (!prev.name || isMysteryKey || patch.name.length > prev.name.length)) { if (next.name !== patch.name) { next.name = patch.name; diff = true; } }
    if (patch.dexNum && next.dexNum !== String(patch.dexNum)) { next.dexNum = String(patch.dexNum); diff = true; }
    if (patch.region && next.region !== String(patch.region).toLowerCase()) { next.region = String(patch.region).toLowerCase(); diff = true; }
    if (patch.className && next.className !== String(patch.className)) { next.className = String(patch.className); diff = true; }
    if (Array.isArray(patch.habitats) && patch.habitats.length) {
      const mergedH = [...new Set([...(prev.habitats || []), ...patch.habitats.map((h) => String(h).trim()).filter(Boolean)])];
      if (JSON.stringify(mergedH) !== JSON.stringify(prev.habitats || [])) { next.habitats = mergedH; diff = true; }
    }
    if (patch.wanted != null && next.wanted !== !!patch.wanted) { next.wanted = !!patch.wanted; diff = true; }
    if (patch.fromPokeApi && !next.fromPokeApi) { next.fromPokeApi = true; diff = true; }
    if (patch.types?.length) {
      const merged = [...new Set([...(prev.types || []), ...patch.types.map((t) => String(t).toLowerCase())])];
      if (merged.length !== (prev.types || []).length) { next.types = merged; diff = true; }
    }
    if (patch.reqText) {
      const cleanedReq = cleanChallengeText(patch.reqText);
      if (cleanedReq && cleanedReq !== prev.reqText && cleanedReq.length >= 4) {
        next.reqText = cleanedReq; diff = true;
      }
    }
    if (patch.unlocked != null) {
      const v = patch.forceLock ? !!patch.unlocked : (prev.unlocked || !!patch.unlocked);
      if (next.unlocked !== v) { next.unlocked = v; diff = true; }
    }
    if (patch.eligible != null) { const v = !!patch.eligible; if (next.eligible !== v) { next.eligible = v; diff = true; } }
    if (patch.shiny != null) { const v = prev.shiny || !!patch.shiny; if (next.shiny !== v) { next.shiny = v; diff = true; } }
    if (patch.played != null) { const v = prev.played || !!patch.played; if (next.played !== v) { next.played = v; diff = true; } }
    if (Number.isFinite(patch.cur) && patch.cur >= 0 && next.cur !== patch.cur) { next.cur = patch.cur; diff = true; }
    if (Number.isFinite(patch.max) && patch.max > 0 && next.max !== patch.max) { next.max = patch.max; diff = true; }
    if (diff) {
      cache.mons[k] = next;
      cache.__rev = (cache.__rev || 0) + 1;
      // If a real named Pokémon matches an older "???" mystery entry's exact reqText, prune the stale mystery entry!
      if (!isMysteryKey && next.reqText && next.reqText.length >= 10) {
        const nr = normId(next.reqText);
        for (const [mk, mv] of Object.entries(cache.mons)) {
          if (mk.startsWith('mystery') && mv?.reqText && normId(mv.reqText) === nr) delete cache.mons[mk];
        }
      }
    }
    return diff;
  }

  // Harvest League data from (1) live JS bundle extract, (2) localStorage save profile, (3) current run.meta
  function harvestSaveAndBundle(cache) {
    let changed = 0;
    const lockedRoster = !!cache.leagueExact && Object.keys(cache.mons || {}).length >= 8;
    const allowMon = (id, name) => {
      if (!lockedRoster) return true;
      const k1 = normId(id), k2 = normId(name);
      return (k1 && !!cache.mons[k1]) || (k2 && !!cache.mons[k2]);
    };
    if (Array.isArray(window.__pbLeagueBundle)) {
      for (const b of window.__pbLeagueBundle) {
        if (!b?.id && !b?.name) continue;
        if (!allowMon(b.id, b.name)) continue;
        if (upsertMon(cache, { id: b.id || b.name, name: b.name || titleCase(b.id), types: b.types || [], reqText: b.reqText || '' })) changed++;
      }
    }
    const addIdList = (val, flag) => {
      if (!val) return;
      const list = Array.isArray(val) ? val : (typeof val === 'object' ? Object.keys(val).filter((k) => val[k]) : []);
      for (const item of list) {
        const id = typeof item === 'string' ? item : (item?.id || item?.species || item?.name);
        if (!id || typeof id !== 'string' || id.length < 2 || id.length > 32 || /^\d+$/.test(id)) continue;
        if (!allowMon(id, id)) continue;
        if (upsertMon(cache, { id, name: titleCase(id), [flag]: true })) changed++;
      }
    };
    const scanObj = (obj, depth = 0) => {
      if (!obj || typeof obj !== 'object' || depth > 4) return;
      for (const [k, v] of Object.entries(obj)) {
        if (v == null) continue;
        const kl = k.toLowerCase();
        if (/^(unlocked|owned|league|roster|starters|partners|caught|captured|dex|unlockedmons|unlockedspecies|species)$/.test(kl)) addIdList(v, 'unlocked');
        else if (/^(shinies|shiny|shinymons|shinyspecies|unlockedshinies)$/.test(kl)) { addIdList(v, 'shiny'); addIdList(v, 'unlocked'); }
        else if (/^(eligible|ready|catchable|unlockable)$/.test(kl)) addIdList(v, 'eligible');
        else if (/^(played|used|playedmons|playedpartners)$/.test(kl)) {
          addIdList(v, 'played');
          const arr = Array.isArray(v) ? v : Object.keys(v);
          cache.meta.played = [...new Set([...(cache.meta.played || []), ...arr.map(normId).filter(Boolean)])];
        } else if (/^(runs|totalruns|completedruns|runcount)$/.test(kl) && typeof v === 'number') {
          cache.meta.runs = Math.max(cache.meta.runs || 0, v);
        } else if (/^(biomes|maps|clearedmaps|clears|difficulties)$/.test(kl)) {
          const arr = Array.isArray(v) ? v : (typeof v === 'object' ? Object.keys(v) : []);
          cache.meta.maps = [...new Set([...(cache.meta.maps || []), ...arr.map((x) => String(x).toLowerCase())])];
        } else if (typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length <= 120) {
          scanObj(v, depth + 1);
        }
      }
    };
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key || /^(pbBot\.|pbg\.|pb\.runauto\.)/i.test(key)) continue;
        const raw = localStorage.getItem(key);
        if (!raw || raw.length > 300000 || raw[0] !== '{') continue;
        try { scanObj(JSON.parse(raw), 0); } catch {}
      }
    } catch {}
    try { if (state.run?.meta) scanObj(state.run.meta, 0); } catch {}
    return changed;
  }

  // Universal League / Dex / Starter DOM detector (selector match + structural grid fallback — works across UI updates)
  const LEAGUE_UI_SKIP = /^(all|locked|unlocked|shiny|shinies|common|uncommon|rare|epic|legendary|mythical|mythic|ultra|exotic|secret|special|physical|mixed|starter|starters|owned|unowned|caught|uncaught|available|unavailable|kanto|johto|hoenn|sinnoh|unova|kalos|alola|galar|hisui|paldea|filter|sort|search|back|close|cancel|confirm|select|selected|active|play|start|launch|reset|clear|stats|moves|items|abilities|ability|passive|kit|signature|skills|info|details|overview|league|the league|in your league|not in your league|challenges|evolution|mega|form|forms|normal|hard|nightmare|classic|ranked|co-?op|duel|equipped|favorite|favorited|favorites|unfavorite|fav|pin|pinned|unpin|plan|build|build plan|claim|to claim|claimed|unclaimed|rewards|continue|retry|settings|lab|shop|rarity|tier|rank|class|type|types|gen\s*\d+|lv\.?\s*\d+|home|menu|profile|achievements|quests|codex|archive|dex|copying\s*(?:allowed|disabled|off|on|not\s*allowed)?|allow\s*copy(?:ing)?)$/i;

  function findLeagueCardsDOM() {
    // Never mistake Achievements, Lab, or Builds popup/subscreen sprite grids for The League!
    try {
      if (isAchScreenOpen() || isLabScreenOpen()) return [];
      const bSub = typeof findBuildsSubscreenBtn === 'function' ? findBuildsSubscreenBtn(document) : null;
      if (bSub && isElemActive(bSub)) return [];
    } catch {}
    const sels = [
      '[class*="league"] [class*="card"], [class*="league"] [class*="tile"], [class*="league"] [class*="slot"], [class*="league"] [class*="item"]',
      '.lg-grid > *, .lg-list > *, .ls-grid > *, .ls-list > *, .dex-grid > *, .char-grid > *, .roster-grid > *',
      '[class*="dex"] [class*="card"], [class*="starter"] [class*="card"], [class*="partner"] [class*="card"]',
    ];
    const seen = new Set();
    let out = [];
    const consider = (el) => {
      if (seen.has(el) || el.closest('#pb-bot, #pb-league')) return false;
      if (!el.offsetParent) return false;
      if (el.closest('[class*="detail"], [class*="info"], [class*="side"], [class*="req"], [class*="chal"], [class*="filter"], [class*="sort"], header, nav')) return false;
      const cls = String(el.className || '').toLowerCase();
      if (/\btab\b|\bnav\b|\bfilter\b|\bsort\b|\bclose\b|\bback\b/.test(cls)) return false;
      const r = el.getBoundingClientRect();
      if (r.width < 34 || r.height < 34 || r.width > 420 || r.height > 260) return false;
      const txt = (el.innerText || '').trim();
      const hasImg = !!el.querySelector('img, canvas, svg');
      const hasMysteryCue = /\?{2,}|^\?$|🔒/.test(txt);
      if (!hasImg && !hasMysteryCue && txt.length < 2) return false;
      const first = (txt.split(/\n/)[0] || el.querySelector('img')?.alt || el.dataset?.name || '').replace(/^#?\d+\s*/, '').replace(/[🔒✨★☆✓✔]/g, '').trim();
      // Never drop a sprite-bearing or mystery ("???" / "🔒") Pokémon card just because a locked tile says "Locked" / "???"
      if (first && !hasImg && !hasMysteryCue && LEAGUE_UI_SKIP.test(first)) return false;
      if (first && hasImg && /^(all|filter|sort|search|back|close|cancel|confirm|play|start|launch|reset|clear|settings|lab|shop|home|menu|achievements?)$/i.test(first)) return false;
      seen.add(el);
      out.push(el);
      return true;
    };
    for (const sel of sels) {
      try { document.querySelectorAll(sel).forEach(consider); } catch {}
    }
    // Structural fallback: find any visible grid/flex container holding >= 4 similarly-sized sprite or "???" tiles
    if (out.length < 4) {
      try {
        const containers = document.querySelectorAll('div, section, ul');
        let bestGroup = [];
        for (const box of containers) {
          if (box.closest('#pb-bot, #pb-league') || !box.offsetParent) continue;
          const kids = [...box.children];
          if (kids.length < 4 || kids.length > 1200) continue;
          const tiles = kids.filter((k) => {
            if (!k.offsetParent) return false;
            const r = k.getBoundingClientRect();
            const hasMedia = !!k.querySelector('img, canvas, svg');
            const isMyst = /\?{2,}|^\?$|🔒/.test((k.innerText || '').trim());
            return r.width >= 38 && r.height >= 38 && r.width <= 260 && r.height <= 260 && (hasMedia || isMyst);
          });
          if (tiles.length >= 4 && tiles.length > bestGroup.length) bestGroup = tiles;
        }
        bestGroup.forEach(consider);
      } catch {}
    }
    // Deduplicate nested elements: drop outer row/grid wrappers (containing >=2 cards) and inner badge/icon children inside a card
    if (out.length >= 2) {
      out = out.filter((a) => {
        let sub = 0;
        for (const b of out) { if (b !== a && a.contains(b)) { sub++; if (sub >= 2) return false; } }
        return true;
      });
      out = out.filter((b) => !out.some((a) => a !== b && a.contains(b)));
    }
    // Drop tiny stray non-card UI outliers (e.g. 1–4 header/filter/sidebar items whose container & tile size don't match the primary League grid)
    if (out.length >= 10) {
      const byParent = new Map();
      for (const el of out) {
        const p = el.parentElement || document.body;
        if (!byParent.has(p)) byParent.set(p, []);
        byParent.get(p).push(el);
      }
      const groups = [...byParent.values()].sort((a, b) => b.length - a.length);
      if (groups[0].length >= 8) {
        const rects = groups[0].map((e) => e.getBoundingClientRect());
        const ws = rects.map((r) => r.width).sort((a, b) => a - b);
        const hs = rects.map((r) => r.height).sort((a, b) => a - b);
        const medW = ws[ws.length >> 1] || 80, medH = hs[hs.length >> 1] || 80;
        const keep = new Set();
        for (const g of groups) {
          if (g.length >= 6) { g.forEach((e) => keep.add(e)); continue; }
          // Only keep tiny secondary groups if every card matches the primary grid card dimensions closely
          const allMatchSize = g.every((e) => {
            const r = e.getBoundingClientRect();
            return Math.abs(r.width - medW) <= medW * 0.25 && Math.abs(r.height - medH) <= medH * 0.25;
          });
          if (allMatchSize) g.forEach((e) => keep.add(e));
        }
        out = out.filter((e) => keep.has(e));
      }
    }
    return out;
  }

  function snapshotDetailCandidates() {
    const snap = new Map();
    try {
      document.querySelectorAll('div, section, aside').forEach((el) => {
        if (!el.offsetParent || el.closest('#pb-bot, #pb-league')) return;
        const r = el.getBoundingClientRect();
        if (r.width < 150 || r.height < 60 || r.width > innerWidth * 0.92) return;
        const t = (el.innerText || '').trim();
        if (t.length >= 6 && t.length <= 4500) snap.set(el, t);
      });
    } catch {}
    return snap;
  }

  function extractChangedDetailEl(prevSnap, cards = []) {
    const containsGrid = (el) => {
      if (!cards || cards.length < 4) return false;
      let hits = 0;
      for (const c of cards) { if (el.contains(c)) { hits++; if (hits >= 3) return true; } }
      return false;
    };
    if (prevSnap) {
      const changed = [];
      try {
        document.querySelectorAll('div, section, aside').forEach((el) => {
          if (!el.offsetParent || el.closest('#pb-bot, #pb-league')) return;
          if (containsGrid(el)) return;
          const r = el.getBoundingClientRect();
          if (r.width < 150 || r.height < 60 || r.width > innerWidth * 0.85) return;
          const t = (el.innerText || '').trim();
          if (t.length < 6 || t.length > 4500) return;
          if (prevSnap.get(el) !== t) changed.push({ el, text: t, area: r.width * r.height, lines: t.split(/\n/).filter((l) => l.trim()).length });
        });
      } catch {}
      if (changed.length) {
        // Keep the outermost changed detail panel (skip tiny inner child divs whose parent detail panel also changed!)
        const outer = changed.filter((c) => !changed.some((o) => o !== c && o.el.contains(c.el)));
        const pool = outer.length ? outer : changed;
        pool.sort((a, b) => (b.lines - a.lines) || (b.text.length - a.text.length) || (b.area - a.area));
        return { ...pool[0], changed: true };
      }
    }
    const sels = [
      '[class*="league"] [class*="detail"], [class*="league"] [class*="info"], [class*="league"] [class*="req"], [class*="league"] [class*="chal"]',
      '.lg-detail, .lg-info, .lg-side, .ls-detail, .ls-info, .dex-detail, .unlock-box, .challenge-box, .modal',
    ];
    for (const sel of sels) {
      try {
        const el = [...document.querySelectorAll(sel)].find((e) => e.offsetParent && !e.closest('#pb-bot, #pb-league') && !containsGrid(e) && (e.innerText || '').trim().length > 8);
        if (el) return { el, text: (el.innerText || '').trim(), changed: !prevSnap };
      } catch {}
    }
    return null;
  }

  function isLeagueCardElLocked(el) {
    if (!el) return false;
    const cls = String(el.className || '').toLowerCase();
    const raw = (el.innerText || '').trim();
    if (/\block(?:ed)?\b|\bis-lock|\bgray|\bgrey|\bdim|\bunowned|\bmissing|\bsilhouette/.test(cls) && !/\bunlocked\b/.test(cls)) return true;
    if (el.dataset?.locked === 'true') return true;
    if (raw.includes('🔒') || /\blocked\b|bloqueado|未解锁/i.test(raw)) return true;
    const isDarkFilter = (flt) => {
      const f = String(flt || '').toLowerCase();
      if (!f || f === 'none') return false;
      // Only match actual heavy grayscale (>=50%) or silhouette darkness (brightness <=0.49 / 0%), NOT grayscale(0) or brightness(0.85)!
      return /grayscale\(\s*(?:0?\.[5-9]\d*|1(?:\.0*)?|[5-9]\d%|100%)\s*\)|brightness\(\s*0(?:\.[0-4]\d*)?\s*%?\s*\)/.test(f);
    };
    try {
      const st = getComputedStyle(el);
      if (parseFloat(st.opacity) < 0.7 && !/\bon\b|\bactive\b|\bsel/.test(cls)) return true;
      if (isDarkFilter(st.filter)) return true;
      const img = el.querySelector('img, canvas');
      if (img) {
        const ist = getComputedStyle(img);
        if (parseFloat(ist.opacity) < 0.65 || isDarkFilter(ist.filter)) return true;
      }
      // Check descendant lock icons/badges WITHOUT false-matching "unlocked", "unlock", "block", or "clock"
      const kids = el.querySelectorAll('*');
      for (const k of kids) {
        const kc = String(k.className || '').toLowerCase();
        if (/\block(?:ed|icon|badge)?\b|\bis-lock/.test(kc) && !/\bunlock/.test(kc)) return true;
        if (k.tagName === 'IMG') {
          const sa = `${k.getAttribute('src') || ''} ${k.getAttribute('alt') || ''}`.toLowerCase();
          if (/(?:^|[^a-z])lock(?:ed|icon)?(?:[^a-z]|$)/.test(sa) && !/unlock/.test(sa)) return true;
        }
      }
    } catch {}
    return false;
  }

  // Detect green glowing "Ready to Catch! (100%)" silhouette cards in The League grid
  function isLeagueCardElEligible(el, isLocked = false) {
    if (!el) return false;
    const cls = String(el.className || '').toLowerCase();
    const raw = (el.innerText || '').trim();
    if (/\beligible\b|\bready\b|\bcatchable\b|\bwild\b/.test(cls)) return true;
    if (/ready to catch|ready!|eligible|capturar|可捕捉/i.test(raw)) return true;
    if (raw.includes('🔒')) return false;
    // Green glowing card holding a dark silhouette sprite (challenge 100% finished, ready to catch in the wild!)
    try {
      const st = getComputedStyle(el);
      const bg = `${st.backgroundColor || ''} ${st.backgroundImage || ''}`;
      const rgbMatches = [...bg.matchAll(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/gi)];
      const hasGreenGlow = rgbMatches.some((m) => (+m[2] >= 120 && +m[2] > +m[1] + 32 && +m[2] > +m[3] + 15));
      if (hasGreenGlow && isLocked) return true;
      const img = el.querySelector('img, canvas');
      if (hasGreenGlow && img) {
        const ist = getComputedStyle(img);
        if (/brightness\(\s*0(?:\.[0-4]\d*)?\s*%?\s*\)|contrast|grayscale/i.test(ist.filter || '')) return true;
      }
    } catch {}
    return false;
  }

  // Read PokéBonk's live "PROGRESS 74/213" League footer counter for 1-to-1 verification
  function readLeagueProgressHUD() {
    try {
      const nodes = [...document.querySelectorAll('div, span, p, section')];
      for (const n of nodes) {
        if (!n.offsetParent || n.closest('#pb-bot, #pb-league')) continue;
        const t = (n.innerText || '').replace(/\s+/g, ' ').trim();
        if (t.length < 7 || t.length > 60) continue;
        const m = /\bprogress\b[^0-9]{0,16}(\d{1,4})\s*\/\s*(\d{1,4})/i.exec(t);
        if (m && +m[2] >= 20) return { unlocked: +m[1], total: +m[2] };
      }
    } catch {}
    return null;
  }

  function harvestLeagueDOM(cache, prevSnap = null, clickedCard = null, cardIndex = 0, scannedKeys = null, scanStats = null, preCards = null) {
    let hits = 0;
    const cards = Array.isArray(preCards) ? preCards : findLeagueCardsDOM();
    const MYSTERY_RE = /^(?:\?{1,}|unknown|mystery|locked|question|silhouette|shadow|hidden|secret|\?\s*\?\s*\?)$/i;
    const CARD_BADGE_RE = /^(?:new|max|fav|favorite|favorited|favorites|unfavorite|pin|pinned|best|starter|starters|active|selected|equipped|plan|build|shiny|mega|evo|gmax|common|uncommon|rare|epic|legendary|mythical|mythic|ultra|exotic|secret|special|physical|mixed|owned|unowned|caught|uncaught|rarity|tier\s*\w*|rank\s*\w*|lv\.?\s*\d+|w\s*\d+|#?\d+|\d+\s*\/\s*\d+|[sabcdef][+-]?|fire|water|grass|electric|ice|psychic|ghost|poison|ground|rock|fighting|flying|dragon|dark|steel|fairy|bug|normal)$/i;
    const NOISE_EL_SEL = 'button, [role="button"], svg, [class*="fav" i], [class*="star" i], [class*="rarity" i], [class*="badge" i], [class*="tier" i], [class*="type" i], [class*="tag" i], [class*="pill" i], [class*="chip" i], [class*="btn" i], [class*="count" i], [class*="level" i], [class*="lv" i]';
    // Clean any Pokémon name candidate: take first line, strip #dex, icons, and glued UI badges ("Favorite", "Common", "Uncommon", etc.)
    const cleanKeepQ = (s) => String(s || '')
      .split(/[\r\n]+/)[0]
      .replace(/^#?\d+\s*/, '')
      .replace(/[🔒✨★☆⭐♥❤✓✔]/g, '')
      .replace(/\b(?:un)?favorit(?:e|ed|es)\b/gi, '')
      .replace(/\b(?:common|uncommon|rare|epic|legendary|mythical|mythic)\b/gi, '')
      .replace(/\s+/g, ' ')
      .trim();
    const cleanNameCand = (s) => cleanKeepQ(s).replace(/\?/g, '').trim();
    // Extract text from an element while skipping child buttons/badges/rarity/favorite controls!
    const textWithoutNoise = (root) => {
      if (!root) return '';
      const out = [];
      const walk = (node) => {
        if (!node) return;
        if (node.nodeType === 3) {
          const t = (node.nodeValue || '').trim();
          if (t) out.push(t);
          return;
        }
        if (node.nodeType !== 1) return;
        if (node !== root && node.matches?.(NOISE_EL_SEL)) return;
        for (const ch of node.childNodes) walk(ch);
      };
      walk(root);
      return out.join('\n').trim();
    };
    const stemFromImg = (el) => {
      const img = el?.querySelector?.('img');
      if (!img) return '';
      if (img.alt && img.alt.trim().length >= 2 && !MYSTERY_RE.test(img.alt.trim()) && !CARD_BADGE_RE.test(img.alt.trim()) && !LEAGUE_UI_SKIP.test(img.alt.trim())) return cleanNameCand(img.alt.trim());
      const src = img.getAttribute('src') || img.src || '';
      const file = (src.split('/').pop() || '').split('?')[0].replace(/\.[a-z0-9]+$/i, '');
      const clean = file.replace(/^(?:poke|mon|sprite|icon|char|thumb|shiny|normal|front|portrait)[_-]+/i, '').replace(/[_-]+(?:sprite|icon|thumb|shiny|normal|front|portrait|small|mini)$/i, '').replace(/[_-]+/g, ' ').trim();
      return (clean.length >= 2 && clean.length <= 28 && !/^\d+$/.test(clean) && !MYSTERY_RE.test(clean) && !CARD_BADGE_RE.test(clean) && !/\b(?:unknown|mystery|question|silhouette|shadow|hidden|secret|locked|favorite|common|uncommon|rare|epic|legendary)\b/i.test(clean) && !LEAGUE_UI_SKIP.test(clean)) ? titleCase(clean) : '';
    };
    const rawImgFile = (el) => {
      const src = el?.querySelector?.('img')?.getAttribute?.('src') || el?.querySelector?.('img')?.src || '';
      return (src.split('/').pop() || '').split('?')[0].replace(/\.[a-z0-9]+$/i, '').trim();
    };
    const extractDexNum = (txt, domEl = null) => {
      const validDex = (v) => {
        const n = parseInt(String(v || ''), 10);
        return (Number.isFinite(n) && n >= 1 && n <= 1200) ? String(n) : '';
      };
      // 1) Explicit #025 / No. 025 / Dex #025 in text
      const m = /(?:^|[\s(])(?:#|no\.?\s*|dex\s*#?\s*)0*(\d{1,4})\b/i.exec(String(txt || ''));
      if (m && validDex(m[1])) return validDex(m[1]);
      if (domEl) {
        // 2) Dataset attributes (data-dex, data-dex-no, data-num, data-species-id)
        for (const attr of ['dex', 'dexNo', 'dexNum', 'pokedex', 'num', 'speciesId', 'pokemonId']) {
          const dv = validDex(domEl.dataset?.[attr]);
          if (dv) return dv;
        }
        // 3) Numeric sprite filename (e.g. .../sprites/pokemon/144.png or .../0144_silhouette.webp)
        const imgs = domEl.tagName === 'IMG' ? [domEl] : [...(domEl.querySelectorAll?.('img') || [])];
        for (const im of imgs) {
          const src = im.getAttribute('src') || im.src || '';
          const sm = /(?:^|[\/_-])0*([1-9]\d{0,3})(?:[_-](?:shiny|front|back|icon|sprite|silhouette|s|f|m))?\.(?:png|webp|gif|svg|jpe?g)(?:\?|$)/i.exec(src);
          if (sm && validDex(sm[1])) return validDex(sm[1]);
        }
      }
      return '';
    };
    const isValidMonName = (s) => !!s && s.length >= 2 && s.length <= 30 && !/^\d/.test(s) && !isAllCapsText(s) && !MYSTERY_RE.test(s) && !LEAGUE_UI_SKIP.test(s) && !CARD_BADGE_RE.test(s) && s.split(/\s+/).length <= 3;
    const parseCardEl = (el, idxNum = 0) => {
      const cls = String(el.className || '').toLowerCase();
      const raw = (el.innerText || '').trim();
      const dexNum = extractDexNum(raw, el);
      // 1) First look for an explicit leaf name element inside the card (skipping buttons/badges/rarity/favorite controls)
      let explicitName = '';
      try {
        const nameNodes = [...el.querySelectorAll('[class*="name" i], h1, h2, h3, h4, figcaption, [class*="label" i]')]
          .filter((n) => !n.matches(NOISE_EL_SEL) && !n.closest(NOISE_EL_SEL));
        // Prefer innermost leaf elements first so wrapper divs don't concatenate sibling badges/buttons
        const leaves = nameNodes.filter((n) => !nameNodes.some((o) => o !== n && n.contains(o)));
        for (const n of (leaves.length ? leaves : nameNodes)) {
          const t = textWithoutNoise(n);
          const firstValid = t.split(/\n/).map(cleanNameCand).find(isValidMonName);
          if (firstValid) { explicitName = firstValid; break; }
        }
      } catch {}
      // 2) Fallback: clean text lines from the card excluding noise children (Favorite button, rarity badge, type tags, etc.)
      const cleanRaw = textWithoutNoise(el) || raw;
      const rawLines = cleanRaw.split(/\n/).map((l) => l.replace(/^#?\d+\s*/, '').replace(/[🔒✨★☆⭐♥❤✓✔]/g, '').trim()).filter(Boolean);
      const isMysteryCard = rawLines.some((l) => MYSTERY_RE.test(l) || /\?{2,}/.test(l)) || /\?{2,}/.test(raw);
      const alt = el.dataset?.name || el.dataset?.species || el.dataset?.id || stemFromImg(el) || '';
      const cardNameLine = !isMysteryCard
        ? (explicitName || rawLines.map(cleanNameCand).find(isValidMonName) || '')
        : '';
      const altClean = cleanNameCand(alt);
      const firstLine = cardNameLine || (isValidMonName(altClean) ? altClean : '');
      const isLocked = isMysteryCard || isLeagueCardElLocked(el);
      const isShiny = /\bshiny\b/.test(cls) || raw.includes('✨') || !!el.querySelector('[class*="shiny"]') || /shiny/i.test(el.querySelector('img')?.src || '');
      const isEligible = isLeagueCardElEligible(el, isLocked);
      const types = ELEM_TYPES.filter((t) => new RegExp(`\\b${t}\\b`, 'i').test(raw + ' ' + cls));
      const pm = /(\d[\d,]*)\s*\/\s*(\d[\d,]*)/.exec(raw);
      if (!isValidMonName(firstLine)) {
        return { id: '', datasetId: el.dataset?.id || '', imgFile: rawImgFile(el), name: '', raw, isMystery: isMysteryCard || isLocked, dexNum, idxNum, unlocked: !isLocked && !isEligible, locked: isLocked, eligible: isEligible, shiny: isShiny || undefined, types, cur: pm ? +pm[1].replace(/,/g, '') : undefined, max: pm ? +pm[2].replace(/,/g, '') : undefined };
      }
      return {
        id: el.dataset?.id || firstLine,
        datasetId: el.dataset?.id || '',
        imgFile: rawImgFile(el),
        name: firstLine,
        raw,
        isMystery: false,
        dexNum,
        idxNum,
        unlocked: !isLocked && !isEligible,
        locked: isLocked,
        eligible: isEligible,
        shiny: isShiny || undefined,
        types,
        cur: pm ? +pm[1].replace(/,/g, '') : undefined,
        max: pm ? +pm[2].replace(/,/g, '') : undefined,
      };
    };
    // Only scan visible named grid cards on passive ticks (NOT during click-by-click scans, where every card is read individually with its detail panel!)
    if (!clickedCard) {
      cards.forEach((el, i) => {
        const p = parseCardEl(el, i + 1);
        if (p && p.name && upsertMon(cache, p)) hits++;
      });
    }
    // Extract exact Pokémon name (or unique "??? #N" mystery entry!), unlocked/locked/eligible status, types, challenge description & progress from the detail panel!
    const detObj = extractChangedDetailEl(prevSnap, cards);
    const clickedIdx = cardIndex || (clickedCard ? (cards.indexOf(clickedCard) + 1) : 0);
    const clickedInfo = clickedCard ? parseCardEl(clickedCard, clickedIdx) : null;
    let det = detObj?.text || '';
    let detEl = detObj?.el || null;
    // Guard against stale detail panel (e.g. clicking an unclickable "???" card leaves the previous Pokémon's detail panel on screen!)
    if (clickedInfo && det && prevSnap && detObj && !detObj.changed) {
      const staleLines = det.split(/\n/).map((l) => l.trim()).filter(Boolean);
      const staleHeadLooksMystery = staleLines.slice(0, 2).some((l) => MYSTERY_RE.test(l.replace(/^#?\d+\s*/, '').replace(/[🔒✨★☆✓✔]/g, '').trim()) || /\?{2,}/.test(l));
      if (clickedInfo.name) {
        const nameRe = new RegExp(`\\b${clickedInfo.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
        if (!nameRe.test(det)) { det = ''; detEl = null; }
      } else if (clickedInfo.isMystery || clickedInfo.locked) {
        if (!staleHeadLooksMystery) { det = ''; detEl = null; }
      }
    }
    if (det || clickedInfo) {
      const lines = det ? det.split(/\n/).map((l) => l.trim()).filter(Boolean) : [];
      // Pick the innermost leaf Pokémon heading (h1/h2/h3 -> leaf name -> leaf title -> h4/b/strong), excluding Favorite buttons & rarity/type badges!
      let rawDomHead = '';
      if (detEl) {
        const isChallengeHeading = (s) => s.split(/\s+/).length > 3 || /\b(?:unlock|challenge|deal|heal|recover|defeat|kill|win|clear|complete|survive|catch|capture|fuse|evolve|level|reach|collect|spend|earn|play|run|runs|damage|gold|coin|partner|member|more)\b/i.test(s);
        for (const hSel of ['h1, h2, h3', '[class*="name" i]', '[class*="title" i]', 'h4, b, strong']) {
          const matched = [...detEl.querySelectorAll(hSel)].filter((he) => he.offsetParent && !he.matches(NOISE_EL_SEL) && !he.closest(NOISE_EL_SEL));
          // Prefer innermost leaf elements so outer title rows containing "<button>Favorite</button>" or "<span>Common</span>" don't hijack the name!
          const leaves = matched.filter((he) => !matched.some((o) => o !== he && he.contains(o)));
          for (const he of (leaves.length ? leaves : matched)) {
            const cleanText = textWithoutNoise(he);
            for (const ln of cleanText.split(/\n/)) {
              const rawLn = ln.replace(/^#?\d+\s*/, '').replace(/[🔒✨★☆⭐♥❤✓✔]/g, '').trim();
              if (!rawLn) continue;
              if (MYSTERY_RE.test(rawLn) || /\?{2,}/.test(rawLn)) { rawDomHead = rawLn; break; }
              const cc = cleanNameCand(rawLn);
              if (isValidMonName(cc) && !isChallengeHeading(cc)) { rawDomHead = cc; break; }
            }
            if (rawDomHead) break;
          }
          if (rawDomHead) break;
        }
      }
      const rawLine0 = (lines[0] || '').replace(/^#?\d+\s*/, '').replace(/[🔒✨★☆⭐♥❤✓✔]/g, '').trim();
      const detHasQ = MYSTERY_RE.test(rawDomHead) || MYSTERY_RE.test(rawLine0) || /\?{2,}/.test(rawDomHead) || /\?{2,}/.test(rawLine0) || lines.slice(0, 2).some((l) => MYSTERY_RE.test(l.replace(/^#?\d+\s*/, '').replace(/[🔒✨★☆⭐♥❤✓✔]/g, '').trim()));
      const headDomCand = cleanNameCand(rawDomHead);
      const hasValidHeadDom = !detHasQ && isValidMonName(headDomCand);
      const detIsMystery = detHasQ || (!!clickedInfo?.isMystery && !hasValidHeadDom);
      const headDom = !detIsMystery && hasValidHeadDom ? headDomCand : '';
      const isChallengeSentence = (s) => s.split(/\s+/).length > 3 || /\b(?:unlock|challenge|deal|heal|recover|defeat|kill|win|clear|complete|survive|catch|capture|fuse|evolve|level|reach|collect|spend|earn|play|run|runs|damage|gold|coin|partner|member|more)\b/i.test(s);
      const cleanDetLines = detEl ? textWithoutNoise(detEl).split(/\n/).map((l) => l.trim()).filter(Boolean) : lines;
      const firstNonUi = !detIsMystery ? (cleanDetLines.map(cleanNameCand).find((l) => isValidMonName(l) && !isChallengeSentence(l) && STARTS_CAP_RE.test(l)) || '') : '';
      let head = headDom || clickedInfo?.name || firstNonUi;
      // Extract ONLY the top challenge section ("CHALLENGE TO ADD IT TO YOUR LEAGUE" at the top of the detail panel) —
      // NEVER read lower boilerplate sections ("How it joins your League", "Wanted Pokémon / WHERE ITS LINE LIVES", "Class & kits", footer)!
      const SECTION_STOP_RE = /^(?:how\s+it\s+joins|wanted\s+pok[eé]mon|where\s+its\s+line\s+lives|class\s*&\s*kits?|shared\s+kits?|complete\s+its\s+challenge\s+so\s+it\s+appears|look\s+for\s+it)/i;
      const TOP_NOISE_RE = /^(?:locked|unlocked|favorite|favorited|unfavorite|play|select|selected|close|back|build|builds|stats|moves|items|relics|shiny|shinies|common|uncommon|rare|epic|legendary|mythical|physical|special|mixed|starter|passive|in\s*your\s*league|not\s*in\s*your\s*league(?:\s+yet)?|ready\s*to\s*catch|gen\s*\d+.*|#\d+.*|\d[\d,]*\s*\/\s*\d[\d,]*|\d+%?)$/i;
      let topChallengeText = '';
      let topProgressText = '';
      if (detEl) {
        try {
          const detRect = detEl.getBoundingClientRect();
          const topCutoff = detRect.top + Math.min(260, Math.max(170, detRect.height * 0.34));
          // 1) Look for the explicit "CHALLENGE TO ADD IT TO YOUR LEAGUE" / challenge heading in the top band of detEl
          const topHeading = [...detEl.querySelectorAll('*')].find((node) => {
            if (!node.offsetParent) return false;
            const r = node.getBoundingClientRect();
            if (r.top > topCutoff || r.height > 44) return false;
            const t = (node.innerText || '').trim();
            return t.length >= 6 && t.length <= 64 && /challenge\s+to\s+add|unlock\s+challenge|to\s+unlock|desaf[íi]o|解锁条件/i.test(t) && !/how\s+it\s+joins|so\s+it\s+appears/i.test(t);
          });
          if (topHeading) {
            // Walk up to the tight top-band container holding both the challenge heading and its body text + progress bar
            let box = topHeading.parentElement;
            while (box && box !== detEl) {
              const br = box.getBoundingClientRect();
              const bt = (box.innerText || '').trim();
              if (br.bottom <= topCutoff + 90 && bt.length > (topHeading.innerText || '').trim().length + 6 && !SECTION_STOP_RE.test(bt)) break;
              if (br.height > 260) { box = topHeading.parentElement; break; }
              box = box.parentElement;
            }
            if (box && box !== detEl) {
              const rawBoxLines = (box.innerText || '').split(/\n/).map((s) => s.trim()).filter(Boolean);
              const kept = [];
              for (const bl of rawBoxLines) {
                if (SECTION_STOP_RE.test(bl)) break;
                if (/^\d[\d,]*\s*\/\s*\d[\d,]*$/.test(bl)) { topProgressText = bl; continue; }
                if (isAllCapsText(bl) || TOP_NOISE_RE.test(bl) || LEAGUE_BOILERPLATE_RE.test(bl)) continue;
                const cl = cleanKeepQ(bl);
                if (!cl || MYSTERY_RE.test(cl) || (head && cleanNameCand(bl) === head)) continue;
                kept.push(bl);
              }
              topChallengeText = kept.join(' ').replace(/\s+/g, ' ').trim();
            }
          }
        } catch {}
      }
      // 2) Fallback: read ONLY lines in the top header slice BEFORE "How it joins" / "Wanted Pokémon" / "Class & kits"
      if (!topChallengeText) {
        const topLines = [];
        for (const l of lines) {
          if (SECTION_STOP_RE.test(l)) break;
          if (/^\d[\d,]*\s*\/\s*\d[\d,]*$/.test(l)) { if (!topProgressText) topProgressText = l; continue; }
          if (isAllCapsText(l) || TOP_NOISE_RE.test(l) || LEAGUE_BOILERPLATE_RE.test(l)) continue;
          const cl = cleanKeepQ(l);
          if (!cl || MYSTERY_RE.test(cl) || (head && cleanNameCand(l) === head) || LEAGUE_UI_SKIP.test(cl) || CARD_BADGE_RE.test(cl)) continue;
          if (l.length >= 6) topLines.push(l);
        }
        topChallengeText = topLines.join(' ').replace(/\s+/g, ' ').trim();
      }
      const reqLine = cleanChallengeText(topChallengeText);
      const pm = /(\d[\d,]*)\s*\/\s*(\d[\d,]*)/.exec(topProgressText || lines.slice(0, 12).join('\n'));
      const cur = pm ? +pm[1].replace(/,/g, '') : clickedInfo?.cur;
      const max = pm ? +pm[2].replace(/,/g, '') : clickedInfo?.max;
      // Extract region ("Gen 2 · Johto") strictly from the top header lines (never from challenge body text!)
      const topHeaderText = lines.slice(0, 8).join(' ');
      const genRegM = /gen\s*\d+\s*[·•\-:]?\s*(kanto|johto|hoenn|sinnoh|unova|kalos|alola|galar|hisui|paldea)\b/i.exec(topHeaderText);
      const monRegion = genRegM ? genRegM[1].toLowerCase() : (REGIONS_LIST.find((rg) => new RegExp(`\\b${rg}\\b`, 'i').test(lines.slice(0, 5).join(' '))) || '');
      // Extract Class (e.g. "#179 · BEACON" or "CLASS\nBeacon" inside "Class & kits")
      let monClass = '';
      const clsTopM = /#\d{1,4}\s*[·•\-]\s*([A-Za-z][A-Za-z -]{1,20})\b/.exec(lines.slice(0, 5).join('\n'));
      if (clsTopM && !LEAGUE_UI_SKIP.test(clsTopM[1].trim())) monClass = titleCase(clsTopM[1].trim().toLowerCase());
      if (!monClass) {
        const clsIdx = lines.findIndex((l) => /^class$/i.test(l.trim()));
        if (clsIdx >= 0 && lines[clsIdx + 1]) {
          const candC = lines[clsIdx + 1].trim();
          if (candC.length >= 2 && candC.length <= 24 && !LEAGUE_UI_SKIP.test(candC) && !/passive|kit|revealed/i.test(candC)) monClass = titleCase(candC);
        }
      }
      if (monClass) {
        if (!cache.meta) cache.meta = {};
        if (!Array.isArray(cache.meta.knownClasses)) cache.meta.knownClasses = [];
        if (!cache.meta.knownClasses.includes(monClass)) cache.meta.knownClasses.push(monClass);
      }
      // Extract Habitat Maps ("WHERE ITS LINE LIVES" -> ["Storm Coast", "Cerulean Cave", "Moomoo Farm"]) & Wanted status!
      const habitats = [];
      let isWanted = false;
      const pushHabitat = (rawH) => {
        const h = String(rawH || '').replace(/[•·]/g, '').replace(/\s+/g, ' ').trim();
        if (h.length < 3 || h.length > 34 || isAllCapsText(h) || LEAGUE_UI_SKIP.test(h)) return;
        if (/^(?:look\s+for\s+it|looking\s+for\s+it|stop\s+looking|wanted|mark\s+it|where\s+its|class|shared|how\s+it|complete\s+its|locked)/i.test(h)) return;
        if (!habitats.includes(h)) habitats.push(h);
      };
      if (detEl) {
        try {
          const habHdr = [...detEl.querySelectorAll('*')].find((n) => n.offsetParent && /^where\s+its\s+line\s+lives$/i.test((n.innerText || '').trim()));
          if (habHdr && habHdr.parentElement) {
            // Read pill/chip siblings right after "WHERE ITS LINE LIVES" before the "Look for it" button
            const sibs = [...habHdr.parentElement.children];
            const hi = sibs.indexOf(habHdr);
            for (let si = hi + 1; si < sibs.length; si++) {
              const sEl = sibs[si];
              if (!sEl.offsetParent) continue;
              const st = (sEl.innerText || '').trim();
              if (/look\s+for\s+it|stop\s+looking|looking\s+for/i.test(st)) break;
              const pills = [...sEl.querySelectorAll('span, div, a, li')].filter((p) => p.children.length === 0 && (p.innerText || '').trim().length >= 3);
              if (pills.length) pills.forEach((p) => pushHabitat(p.innerText));
              else st.split(/\n/).forEach(pushHabitat);
            }
          }
          const wantedBtn = [...detEl.querySelectorAll('button, [role="button"]')].find((b) => b.offsetParent && /look(?:ing)?\s+for\s+it|stop\s+looking|wanted|marked/i.test((b.innerText || '').trim()));
          if (wantedBtn && (/looking\s+for|stop\s+looking|marked|active/i.test((wantedBtn.innerText || '').trim()) || isElemActive(wantedBtn))) isWanted = true;
        } catch {}
      }
      if (!habitats.length) {
        const wIdx = lines.findIndex((l) => /^where\s+its\s+line\s+lives$/i.test(l.trim()));
        if (wIdx >= 0) {
          for (let wi = wIdx + 1; wi < Math.min(lines.length, wIdx + 8); wi++) {
            if (/^(?:look\s+for\s+it|looking\s+for|stop\s+looking|class\s*&\s*kits?|how\s+it\s+joins|complete\s+its)/i.test(lines[wi])) break;
            pushHabitat(lines[wi]);
          }
        }
      }
      if (habitats.length) {
        if (!cache.meta) cache.meta = {};
        if (!Array.isArray(cache.meta.knownMaps)) cache.meta.knownMaps = [];
        for (const h of habitats) { if (!cache.meta.knownMaps.includes(h)) cache.meta.knownMaps.push(h); }
      }
      // Extract Pokémon types from "Shares its kit with <Type>" or top header (never from challenge text!)
      const kitTypeM = /shares?\s+its\s+kit\s+with\s+([^\n.]+)/i.exec(det);
      const typeSource = `${kitTypeM ? kitTypeM[1] : ''} ${lines.slice(0, 6).join(' ')}`;
      const types = ELEM_TYPES.filter((t) => new RegExp(`\\b${t}\\b`, 'i').test(typeSource));
      const cardLooksUnlocked = !!clickedInfo && !clickedInfo.locked && !clickedInfo.eligible && !clickedInfo.isMystery;
      const detExplicitLocked = /\b(?:not in your league|isn'?t in your league|not yet unlocked|not unlocked)\b|bloqueado|未解锁/i.test(det)
        || lines.slice(0, 2).some((l) => /^\s*(?:🔒\s*)?locked\s*$/i.test(l));
      const detExplicitUnlocked = /\b(?:in your league|best run|wins?:|select partner|selected|active partner|build plan|play with|mastery|starter)\b/i.test(det)
        || (/\bunlocked\b/i.test(det) && !/\b(?:not|not yet|to)\s+unlocked?\b/i.test(det));
      const detExplicitEligible = /ready to catch|eligible|encounter.*catch|可捕捉/i.test(det);
      let eligible = false, isLockedDet = false;
      if (cardLooksUnlocked && !detExplicitLocked && !detExplicitEligible) {
        // Full-color unlocked grid card: do NOT let a locked Shiny / Mega / Move / completed challenge counter flip it to locked or eligible!
        eligible = false;
        isLockedDet = false;
      } else if (detExplicitUnlocked && !detExplicitLocked && !detIsMystery && !clickedInfo?.locked) {
        eligible = false;
        isLockedDet = false;
      } else {
        eligible = detExplicitEligible || !!clickedInfo?.eligible || (max > 0 && cur >= max && (detIsMystery || !!clickedInfo?.locked || detExplicitLocked));
        isLockedDet = !eligible && (detIsMystery || !!clickedInfo?.locked || detExplicitLocked || det.includes('🔒') || /\blocked\b|to unlock|unlock by|unlock:/i.test(det) || (!!reqLine && max > 0 && cur < max));
      }
      const isUnlockedDet = !isLockedDet && !eligible;
      const isShinyDet = /shiny\s*(?:unlocked|owned|caught)|✨/i.test(det) || !!clickedInfo?.shiny;

      // Resolve "???" mystery cards via PokéAPI when a National Dex # is present; otherwise give each its own guaranteed-unique slot/Dex entry!
      const dexNum = extractDexNum(det, detEl) || clickedInfo?.dexNum || '';
      let monId = clickedInfo?.datasetId || head || clickedInfo?.id;
      let fromPokeApi = false;
      if (!head && (detIsMystery || clickedInfo?.isMystery || isLockedDet || clickedIdx > 0)) {
        const apiName = dexNum ? lookupPokeApiName(dexNum) : '';
        if (apiName) {
          head = apiName;
          monId = apiName;
          fromPokeApi = true;
        } else {
          const slotTag = dexNum ? `#${dexNum}` : (clickedIdx ? `#${clickedIdx}` : '');
          if (isUnlockedDet && clickedIdx > 0) {
            // Unlocked card whose name wasn't read: preserve its unlocked count instead of dropping or locking it!
            monId = `monSlot${clickedIdx}`;
            head = clickedInfo?.imgFile ? titleCase(clickedInfo.imgFile) : `Mon ${slotTag}`;
            if (scanStats) scanStats.dropped++;
          } else {
            monId = dexNum ? `mysterydex${dexNum}` : (clickedIdx ? `mysteryslot${clickedIdx}` : '');
            head = slotTag ? `??? ${slotTag}` : '???';
          }
        }
      }

      if (monId && head && head.length >= 2 && head.length <= 36 && !LEAGUE_UI_SKIP.test(head)) {
        let finalKey = normId(monId);
        // Never silently overwrite another distinct card in the same League grid (e.g. regional/alternate forms like Alolan Vulpix or Galarian Meowth!)
        if (scannedKeys && finalKey && scannedKeys.has(finalKey)) {
          const formM = /\b(alolan|galarian|hisuian|paldean|mega\s*[xy]?|gmax|origin|therian|zen|dusk|dawn|midnight|midday|low\s*key|amped|male|female|attack|defense|speed|heat|wash|frost|fan|mow)\b/i.exec(`${det} ${clickedInfo?.raw || ''} ${clickedInfo?.imgFile || ''}`);
          const formTag = formM ? titleCase(formM[1]) : '';
          const altId = formTag ? `${monId}_${formTag}` : (clickedInfo?.imgFile && normId(clickedInfo.imgFile) !== finalKey ? clickedInfo.imgFile : `${monId}_${clickedIdx}`);
          const altKey = normId(altId);
          monId = (altKey && !scannedKeys.has(altKey)) ? altId : `${monId}_${clickedIdx}`;
          finalKey = normId(monId);
          if (formTag && !new RegExp(formTag, 'i').test(head)) head = `${head} (${formTag})`;
          if (scanStats) scanStats.dupes.push(head);
        }
        // Prevent any slot/dex double-counting when a card resolves to a Dex # or real Pokémon name
        if (clickedIdx && finalKey !== `mysteryslot${clickedIdx}`) delete cache.mons[`mysteryslot${clickedIdx}`];
        if (!finalKey.startsWith('mystery') && dexNum) delete cache.mons[`mysterydex${dexNum}`];
        const patch = {
          id: monId,
          name: head,
          dexNum: dexNum || undefined,
          region: monRegion || undefined,
          className: monClass || undefined,
          habitats: habitats.length ? habitats : undefined,
          wanted: isWanted || undefined,
          fromPokeApi: fromPokeApi || undefined,
          unlocked: isUnlockedDet,
          forceLock: isLockedDet,
          eligible,
          types: types.length ? types : (clickedInfo?.types || []),
          cur,
          max,
          shiny: isShinyDet || undefined,
        };
        if (reqLine) patch.reqText = reqLine.slice(0, 1500);
        if (upsertMon(cache, patch)) hits++;
        if (scannedKeys && finalKey) scannedKeys.add(finalKey);
        if (scanStats) scanStats.lastName = head;
      } else if (clickedCard && scanStats) {
        scanStats.dropped++;
      }
    }
    return hits;
  }

  const ELEM_TYPE_RE = new RegExp(`\\b(${ELEM_TYPES.join('|')})\\b`, 'gi');
  const REGION_NAME_RE = new RegExp(`\\b(${REGIONS_LIST.join('|')})\\b`, 'gi');
  const escRegex = (s) => String(s || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // Build pre-compiled lookup regexes ONCE per analysis pass (eliminates ~75,000 per-call RegExp allocations!)
  function buildChallengeIndex(allMons) {
    const monNames = [];
    const nameToKey = new Map();
    const keyToName = new Map();
    const mapSet = new Set();
    const classSet = new Set();
    for (const m of (allMons || [])) {
      if (!m) continue;
      if (Array.isArray(m.habitats)) { for (const h of m.habitats) { if (h && h.length >= 3) mapSet.add(h); } }
      if (m.className && m.className.length >= 3) classSet.add(m.className);
      const ok = normId(m.name || m.id);
      const nm = String(m.name || '').trim();
      if (ok && nm) keyToName.set(ok, nm);
      if (!ok || nm.length < 3 || /^\?/.test(nm) || ok.startsWith('mystery')) continue;
      const low = nm.toLowerCase();
      if (!nameToKey.has(low)) { nameToKey.set(low, ok); monNames.push(nm); }
    }
    monNames.sort((a, b) => b.length - a.length);
    const knownMaps = [...mapSet].sort((a, b) => b.length - a.length);
    const knownClasses = [...classSet].sort((a, b) => b.length - a.length);
    return {
      nameToKey,
      keyToName,
      monRe: monNames.length ? new RegExp(`\\b(?:${monNames.map(escRegex).join('|')})\\b`, 'gi') : null,
      mapRe: knownMaps.length ? new RegExp(`\\b(?:${knownMaps.map(escRegex).join('|')})\\b`, 'i') : null,
      mapCanon: new Map(knownMaps.map((mp) => [mp.toLowerCase(), mp])),
      classRe: knownClasses.length ? new RegExp(`\\b(?:${knownClasses.map(escRegex).join('|')})\\b`, 'gi') : null,
      classCanon: new Map(knownClasses.map((cn) => [cn.toLowerCase(), cn])),
    };
  }

  // Parse any live challenge description into individual separated criteria, cross-match signatures, tags, and recommended goal mode
  function parseChallenge(mon, allMons, idx = null) {
    const txt = String(mon.reqText || '').trim();
    const selfKey = normId(mon.name || mon.id);
    const MAP_RE = /(viridian\s*forest|rocky\s*desert|volcano|magma|snow|tundra|ice\s*cave|cave|forest|desert|sanctuary|cerulean|lavender|mt\.?\s*moon)/i;
    const TAG_DEFS = [
      ['heal', 'Heal', /heal|recover|regen|\bhp\b|lifesteal|curar|恢复/i],
      ['gold', 'Gold', /\bgold\b|coin|₽|oro|金币/i],
      ['fusion', 'Fusion', /fuse|fusion|bill|evolv|融合|进化/i],
      ['catch', 'Catch', /catch|capture|ball|shiny|captur|捕捉|闪光/i],
      ['crit', 'Crit', /\bcrit|crít|暴击/i],
      ['burn', 'Burn', /\bburn|灼烧|quemar/i],
      ['poison', 'Poison', /\bpoison|toxic|veneno|中毒/i],
      ['freeze', 'Freeze', /\bfreeze|frost|congel|冰冻/i],
      ['paralyze', 'Paralyze', /\bparaly|paral|麻痹/i],
      ['level', 'Level', /level\s*\d|reach\s*lv/i],
      ['survive', 'Survive', /survive|minute|overtime|stay|portal/i],
      ['boss', 'Boss', /\bboss|sanctuary|champion|gym/i],
      ['rift', 'Rift', /\brift|seal|seals\b/i],
      ['kills', 'Kills', /\b(?:defeat|kill|ko|slay|elimina)\b/i],
      ['damage', 'Damage', /\b(?:deal|damage|dps)\b/i],
      ['items', 'Items', /\b(?:item|items|relic|relics|vitamin|vitamins|equip|hold|buy|shop)\b/i],
      ['clear', 'Clear', /boss|clear|hard|nightmare|seal|rift|\bwin\b/i],
    ];
    const TAG_LABEL = Object.fromEntries(TAG_DEFS.map(([k, lbl]) => [k, lbl]));
    const cIdx = idx || buildChallengeIndex(allMons);

    // Split multi-part challenge descriptions into individual criteria
    const rawParts = txt
      ? txt
          .replace(/^(?:to\s*unlock|unlock(?:\s*by)?|challenge|requirement)\s*:\s*/i, '')
          .split(/\s*(?:·|•|;|\||\r?\n|\s+\/\s+)\s*/g)
          .flatMap((seg) => seg.split(/(?:\s+and\s+|\s*&\s*|,\s+(?:and\s+)?)(?=(?:deal|heal|recover|defeat|kill|win|clear|complete|survive|catch|capture|fuse|evolve|level|reach|collect|spend|earn|play|use|burn|poison|freeze|paralyze|crit|inflict|trigger|take|avoid|stay|open|seal|enter|have|get|obtain|unlock|equip|buy|hold|score|land|hit|with|in|on)\b)/i))
          .map((s) => s.replace(/^\s*(?:\d+[\.\)]\s*|[-–—*]\s*)/, '').replace(/^(?:to\s*unlock|unlock(?:\s*by)?|challenge)\s*:\s*/i, '').trim())
          .filter((s) => s.length >= 3 && !isAllCapsText(s))
      : [];
    const uniqParts = [];
    const seenParts = new Set();
    for (const p of rawParts) {
      const k = normId(p);
      if (!k || seenParts.has(k)) continue;
      seenParts.add(k);
      uniqParts.push(p);
    }

    const parseOneCriterion = (cTxt) => {
      const clow = cTxt.toLowerCase();
      const oneRun = /in (a |one |1 )?single run|in one run|en una (sola )?partida|单局/i.test(cTxt);
      const reqCountM = /(\d+)\s*(?:\+\s*)?(?:league\s*members?|pok[eé]mon\s*unlocked|unlocked\s*pok[eé]mon|miembros)/i.exec(cTxt);
      const reqCount = reqCountM ? +reqCountM[1] : (/all\s*(?:other\s*)?(?:league\s*members?|pok[eé]mon)/i.test(cTxt) ? 999 : 0);
      const reqDiffM = /(\d+)\s*different\s*(?:partners?|pok[eé]mon|members?)/i.exec(cTxt);
      const reqDiffPartners = reqDiffM ? +reqDiffM[1] : 0;
      const reqRunsM = /(\d+)\s*(?:completed\s*|solo\s*)?runs?/i.exec(cTxt);
      const reqRuns = reqRunsM ? +reqRunsM[1] : 0;
      const types = [...new Set((clow.match(ELEM_TYPE_RE) || []).map((t) => t.toLowerCase()))];
      const regions = [...new Set((clow.match(REGION_NAME_RE) || []).map((r) => r.toLowerCase()))];
      const classes = cIdx.classRe ? [...new Set((cTxt.match(cIdx.classRe) || []).map((cn) => cIdx.classCanon.get(cn.toLowerCase()) || titleCase(cn)))] : [];
      const dm = cIdx.mapRe ? cIdx.mapRe.exec(cTxt) : null;
      const dynMap = dm ? (cIdx.mapCanon.get(dm[0].toLowerCase()) || dm[0]) : '';
      const mapM = dynMap ? null : MAP_RE.exec(cTxt);
      const map = dynMap || (mapM ? titleCase(mapM[1]) : '');
      const diff = /\bnightmare\b|pesadilla|噩梦/i.test(cTxt) ? 'Nightmare' : /\bhard\b|difícil|困难/i.test(cTxt) ? 'Hard' : /\bclassic\b|clásico|经典/i.test(cTxt) ? 'Classic' : '';
      // Distinguish hard required partners from parenthetical hints like "(Dunsparce paralyzes)" using the single pre-compiled monRe!
      const parenParts = [...cTxt.matchAll(/\(([^)]+)\)/g)].map((m) => m[1]).join(' ');
      const mainClause = cTxt.replace(/\([^)]*\)/g, ' ');
      const partners = [];
      const hintPartners = [];
      if (cIdx.monRe) {
        const mainHits = mainClause.match(cIdx.monRe) || [];
        for (const h of mainHits) {
          const ok = cIdx.nameToKey.get(h.toLowerCase());
          if (ok && ok !== selfKey && !partners.includes(ok)) partners.push(ok);
        }
        if (parenParts) {
          const pHits = parenParts.match(cIdx.monRe) || [];
          for (const h of pHits) {
            const ok = cIdx.nameToKey.get(h.toLowerCase());
            if (ok && ok !== selfKey && !partners.includes(ok) && !hintPartners.includes(ok)) hintPartners.push(ok);
          }
        }
      }
      const tags = [];
      for (const [tk, , re] of TAG_DEFS) { if (re.test(clow)) tags.push(tk); }
      if (reqRuns > 0 || reqDiffPartners > 0) tags.push('runs');
      const numM = /(\d[\d,]*(?:\.\d+)?)\s*(?:k\b|m\b|%|min(?:ute)?s?)?/i.exec(cTxt);
      const targetNum = numM ? numM[0].trim() : '';
      const sigs = [];
      const sigLabels = {};
      const addSig = (k, lbl) => { if (!sigs.includes(k)) { sigs.push(k); sigLabels[k] = lbl; } };
      if (map) addSig(`map:${normId(map)}`, `Map: ${map}`);
      if (diff) addSig(`diff:${diff.toLowerCase()}`, diff);
      for (const rg of regions) addSig(`region:${rg}`, titleCase(rg));
      for (const cn of classes) addSig(`class:${normId(cn)}`, `Class: ${cn}`);
      for (const t of types) addSig(`type:${t}`, titleCase(t));
      for (const pk of partners) {
        const pn = cIdx.keyToName.get(pk) || titleCase(pk);
        addSig(`partner:${pk}`, `Partner: ${pn}`);
      }
      for (const tk of tags) {
        if (tk === 'clear' || tk === 'damage' || tk === 'kills' || tk === 'runs') {
          if (tk !== 'damage' || !types.length) addSig(`tag:${tk}`, TAG_LABEL[tk] || titleCase(tk));
        } else {
          addSig(`tag:${tk}`, TAG_LABEL[tk] || titleCase(tk));
        }
      }
      return { text: cTxt, oneRun, reqCount, reqDiffPartners, reqRuns, types, regions, classes, map, diff, partners, hintPartners, tags, targetNum, sigs, sigLabels };
    };

    const criteria = uniqParts.map(parseOneCriterion);
    const oneRun = criteria.some((c) => c.oneRun) || /in (a |one |1 )?single run|in one run|en una (sola )?partida|单局/i.test(txt);
    const reqCount = criteria.reduce((mx, c) => Math.max(mx, c.reqCount), 0);
    const reqDiffPartners = criteria.reduce((mx, c) => Math.max(mx, c.reqDiffPartners), 0);
    const reqRuns = criteria.reduce((mx, c) => Math.max(mx, c.reqRuns), 0);
    const reqTypes = [...new Set(criteria.flatMap((c) => c.types))];
    const reqRegions = [...new Set(criteria.flatMap((c) => c.regions || []))];
    const reqClasses = [...new Set(criteria.flatMap((c) => c.classes || []))];
    const reqMaps = [...new Set(criteria.map((c) => c.map).filter(Boolean))];
    const reqMap = reqMaps[0] || '';
    const reqDiffs = [...new Set(criteria.map((c) => c.diff).filter(Boolean))];
    const reqDiff = reqDiffs.includes('Nightmare') ? 'Nightmare' : reqDiffs.includes('Hard') ? 'Hard' : reqDiffs[0] || '';
    const reqPartners = [...new Set(criteria.flatMap((c) => c.partners))];
    const hintPartners = [...new Set(criteria.flatMap((c) => c.hintPartners || []))];
    const tags = [...new Set(criteria.flatMap((c) => c.tags))];
    const sigs = [...new Set(criteria.flatMap((c) => c.sigs))];
    const sigLabels = Object.assign({}, ...criteria.map((c) => c.sigLabels));
    const goalMode = tags.includes('heal') ? 'heal'
      : tags.includes('gold') ? 'gold'
      : tags.includes('fusion') ? 'fusion'
      : tags.includes('catch') ? 'catch'
      : (reqDiff || reqMap || tags.includes('clear')) ? 'clear'
      : tags.includes('runs') ? 'runs'
      : 'auto';
    return { criteria, oneRun, reqCount, reqDiffPartners, reqRuns, reqTypes, reqRegions, reqClasses, reqMap, reqMaps, reqDiff, reqDiffs, reqPartners, hintPartners, tags, sigs, sigLabels, goalMode };
  }

  // Analyze full League dependency graph + cross-match separated criteria across all challenges + rank best single-run Pokémon clusters
  function analyzeLeague(cache) {
    try { syncBuildsWithProgress(cache); } catch {}
    const allMons = Object.values(cache.mons || {}).sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    const cIdx = buildChallengeIndex(allMons);
    const owned = allMons.filter((m) => m.unlocked);
    const ownedSet = new Set(owned.map((m) => normId(m.id || m.name)));
    const unlockedCount = owned.length;
    const shinyCount = allMons.filter((m) => m.shiny).length;
    const entries = allMons.map((m) => ({ mon: m, key: normId(m.id || m.name), p: parseChallenge(m, allMons, cIdx) }));
    const byKey = new Map(entries.map((e) => [e.key, e]));
    const cross = buildCrossIndex(cache, { allMons, byKey });

    for (const e of entries) {
      const m = e.mon, p = e.p;
      const blockers = [];
      if (m.unlocked) {
        e.status = 'unlocked';
      } else if (m.eligible || (m.max > 0 && m.cur >= m.max)) {
        e.status = 'eligible';
      } else {
        const missingPartners = p.reqPartners.filter((pk) => !ownedSet.has(pk));
        if (missingPartners.length) blockers.push('Needs: ' + missingPartners.map((pk) => byKey.get(pk)?.mon.name || titleCase(pk)).join(', '));
        const targetCnt = p.reqCount === 999 ? Math.max(allMons.length - 1, unlockedCount + 1) : p.reqCount;
        if (targetCnt > unlockedCount) blockers.push(`Needs ${targetCnt - unlockedCount} more members (${unlockedCount}/${targetCnt})`);
        if (p.reqDiffPartners > unlockedCount) blockers.push(`Needs ${p.reqDiffPartners - unlockedCount} more partners`);
        e.status = blockers.length ? 'blocked' : 'doable';
      }
      e.blockers = blockers;
      e.missingPartners = p.reqPartners.filter((pk) => !ownedSet.has(pk));
      e.buildNeed = cross.teacherDemand.get(e.key) || null;
      e.chainValue = 0;
      e.synergies = [];
      e.synergyScore = 0;
    }
    const countBlocked = entries.filter((e) => e.status === 'blocked' && e.p.reqCount > unlockedCount).length;
    for (const e of entries) {
      if (e.status === 'unlocked') continue;
      let cv = 0;
      for (const other of entries) {
        if (other.key === e.key || other.status === 'unlocked') continue;
        if (other.p.reqPartners.includes(e.key)) cv += 3;
      }
      if (countBlocked > 0) cv += 1;
      // Boost locked League Pokémon that are required move/fusion teachers for your scanned Builds!
      if (e.buildNeed) cv += 2 + Math.min(4, e.buildNeed.usedBy.length * 2);
      e.chainValue = cv;
    }

    const doable = entries.filter((e) => e.status === 'doable');
    const eligible = entries.filter((e) => e.status === 'eligible');
    const missingShinies = owned.filter((m) => !m.shiny);
    const blocked = entries.filter((e) => e.status === 'blocked').sort((a, b) => a.blockers.length - b.blockers.length);

    // Cross-match individual criteria across all doable challenges!
    const SIG_WEIGHT = (sig) => {
      if (sig.startsWith('partner:')) return 22;
      if (sig.startsWith('region:')) return 16;
      if (sig.startsWith('class:')) return 16;
      if (sig.startsWith('map:')) return 16;
      if (sig.startsWith('diff:')) return 12;
      if (sig.startsWith('type:')) return 14;
      if (/^tag:(?:burn|poison|freeze|paralyze|heal|gold|fusion|catch|crit|rift|boss|survive|items)$/.test(sig)) return 11;
      return 5;
    };
    const areChallengesCompatible = (a, b) => {
      const pa = a.p, pb = b.p;
      if (pa.reqPartners.length && pb.reqPartners.length && !pa.reqPartners.some((pk) => pb.reqPartners.includes(pk))) return false;
      if (pa.reqRegions?.length && pb.reqRegions?.length && !pa.reqRegions.some((rg) => pb.reqRegions.includes(rg))) return false;
      if (pa.reqClasses?.length && pb.reqClasses?.length && !pa.reqClasses.some((cn) => pb.reqClasses.includes(cn))) return false;
      if (pa.reqMap && pb.reqMap && normId(pa.reqMap) !== normId(pb.reqMap)) return false;
      if (pa.reqDiff && pb.reqDiff && pa.reqDiff !== pb.reqDiff) return false;
      return true;
    };
    const matchCriteriaPair = (a, b) => {
      if (!areChallengesCompatible(a, b)) return null;
      const sharedSigs = [];
      const sharedLabels = [];
      let pts = 0;
      for (const s of (a.p.sigs || [])) {
        if ((b.p.sigs || []).includes(s)) {
          sharedSigs.push(s);
          sharedLabels.push(a.p.sigLabels?.[s] || b.p.sigLabels?.[s] || s);
          pts += SIG_WEIGHT(s);
        }
      }
      return { sharedSigs, sharedLabels, pts };
    };

    for (let i = 0; i < doable.length; i++) {
      for (let j = i + 1; j < doable.length; j++) {
        const a = doable[i], b = doable[j];
        const m = matchCriteriaPair(a, b);
        if (!m || !m.sharedSigs.length) continue;
        a.synergies.push({ key: b.key, name: b.mon.name, shared: m.sharedLabels, pts: m.pts });
        b.synergies.push({ key: a.key, name: a.mon.name, shared: m.sharedLabels, pts: m.pts });
        a.synergyScore += m.pts;
        b.synergyScore += m.pts;
      }
    }
    for (const ch of doable) {
      ch.synergies.sort((a, b) => (b.pts - a.pts) || a.name.localeCompare(b.name));
    }
    doable.sort((a, b) => {
      const pa = a.mon.max > 0 ? a.mon.cur / a.mon.max : 0;
      const pb = b.mon.max > 0 ? b.mon.cur / b.mon.max : 0;
      return (b.chainValue - a.chainValue) || (b.synergyScore - a.synergyScore) || (pb - pa) || (a.mon.name || '').localeCompare(b.mon.name || '');
    });

    const monFit = (avail, ch) => {
      const ak = normId(avail.id || avail.name);
      const p = ch.p;
      const reasons = [];
      let pts = 0;
      const at = new Set((avail.types || []).map((t) => t.toLowerCase()));
      if (p.reqPartners.length) {
        if (!p.reqPartners.includes(ak)) return { pts: 0, reasons };
        pts += 60; reasons.push('Required partner');
      }
      if (p.hintPartners?.length && p.hintPartners.includes(ak)) {
        pts += 32; reasons.push('Hint partner');
      }
      if (p.reqRegions?.length) {
        const ar = String(avail.region || '').toLowerCase();
        if (ar) {
          if (p.reqRegions.includes(ar)) { pts += 34; reasons.push(titleCase(ar)); }
          else return { pts: 0, reasons };
        }
      }
      if (p.reqClasses?.length) {
        const ac = normId(avail.className || '');
        if (ac) {
          if (p.reqClasses.some((cn) => normId(cn) === ac)) { pts += 34; reasons.push(`Class: ${avail.className}`); }
          else return { pts: 0, reasons };
        }
      }
      if (p.reqTypes.length) {
        const matchT = p.reqTypes.filter((t) => at.has(t));
        if (matchT.length) { pts += 24 + matchT.length * 8; reasons.push(`Type: ${matchT.map(titleCase).join('/')}`); }
        else if (at.size) return { pts: 0, reasons };
      }
      // Score individual criteria fit so multi-criteria challenges weigh every requirement
      const crits = p?.criteria?.length ? p.criteria : [{ tags: p?.tags || [], types: p?.reqTypes || [] }];
      const hitTags = new Set();
      for (const c of crits) {
        const ct = c?.tags || [];
        if (ct.includes('heal') && (at.has('grass') || at.has('water') || at.has('fairy')) && !hitTags.has('heal')) { hitTags.add('heal'); pts += 18; reasons.push('Sustain kit'); }
        if (ct.includes('burn') && at.has('fire') && !hitTags.has('burn')) { hitTags.add('burn'); pts += 20; reasons.push('Fire/Burn'); }
        if (ct.includes('poison') && at.has('poison') && !hitTags.has('poison')) { hitTags.add('poison'); pts += 20; reasons.push('Poison'); }
        if (ct.includes('paralyze') && at.has('electric') && !hitTags.has('paralyze')) { hitTags.add('paralyze'); pts += 20; reasons.push('Electric'); }
        if (ct.includes('freeze') && at.has('ice') && !hitTags.has('freeze')) { hitTags.add('freeze'); pts += 20; reasons.push('Ice'); }
        if (ct.includes('crit') && (at.has('dark') || at.has('fighting') || at.has('electric')) && !hitTags.has('crit')) { hitTags.add('crit'); pts += 12; reasons.push('Crit kit'); }
      }
      if (p?.reqDiffPartners > 0 && !avail.played) { pts += 25; reasons.push('Unplayed'); }
      if (!p?.reqPartners?.length && !p?.reqTypes?.length) { pts += 10; reasons.push('Any partner'); }
      if (ch?.synergies?.length) {
        pts += Math.min(24, Math.round((ch.synergyScore || 0) / 6));
        reasons.push(`Stacks w/ ${ch.synergies.length}`);
      }
      // Build Readiness tie-breaker: prefer unlocked Pokémon with a complete/ready scanned Build Plan (especially for Hard/Nightmare!)
      const bReady = cross.monReadiness.get(ak);
      if (bReady) {
        const isTough = p?.reqDiff === 'Nightmare' || p?.reqDiff === 'Hard' || p?.oneRun;
        if (bReady.complete) { pts += isTough ? 16 : 9; reasons.push('Build ✓'); }
        else if (bReady.pct >= 50) { pts += isTough ? 9 : 4; reasons.push(`Build ${bReady.pct}%`); }
      }
      return { pts, reasons };
    };

    // Pre-parse non-muted doable Dust achievements once for optional League <-> Dust double-dipping!
    const dustComboPool = [];
    if (cfg.leagueDustCombo) {
      const mutedSet = new Set(Array.isArray(cfg.mutedAchs) ? cfg.mutedAchs : []);
      for (const a of Object.values(cache.achs || {})) {
        if (!a || a.claimed || a.done || a.claimable) continue;
        const ak = normId(a.id || a.name);
        if (!ak || mutedSet.has(ak)) continue;
        const fp = parseChallenge({ id: a.id, name: a.name, reqText: `${a.name} ${a.desc || ''}`, types: [] }, allMons, cIdx);
        if (cfg.dustSkipOneRun && fp.oneRun) continue;
        if (fp.reqPartners.some((pk) => !ownedSet.has(pk))) continue;
        dustComboPool.push({ ach: a, key: ak, p: fp });
      }
    }

    // Build best SINGLE-RUN compatible cluster per unlocked Pokémon (respecting forced specific map when cfg.runMapMode === 'specific'!)
    const forcedMap = (cfg.runMapMode === 'specific' && cfg.runMapName) ? String(cfg.runMapName).trim() : '';
    const forcedMapK = forcedMap ? normId(forcedMap) : '';
    const recommendations = owned.map((avail) => {
      const allCompat = [];
      for (const ch of doable) {
        const chMapK = normId(ch.p.reqMap || '');
        if (forcedMapK && chMapK && chMapK !== forcedMapK) continue; // Skip challenges requiring a different map when user locked a specific map
        const fit = monFit(avail, ch);
        if (fit.pts > 0) {
          const mapBonus = (forcedMapK && chMapK === forcedMapK) ? 25 : 0;
          const baseScore = fit.pts + mapBonus + ch.chainValue * 6 + (ch.mon.max > 0 ? Math.round((ch.mon.cur / ch.mon.max) * 15) : 0);
          allCompat.push({ ch, pts: baseScore, reasons: fit.reasons });
        }
      }
      allCompat.sort((a, b) => b.pts - a.pts);

      // Evaluate compatible single-run clusters seeded by each distinct (map, diff) constraint present in allCompat
      const constraints = forcedMap ? [{ map: forcedMap, diff: '' }] : [{ map: '', diff: '' }];
      const seenCon = new Set([`${forcedMapK}|`]);
      for (const it of allCompat) {
        const mk = forcedMapK || normId(it.ch.p.reqMap || ''), dk = it.ch.p.reqDiff || '';
        const ck = `${mk}|${dk}`;
        if (!seenCon.has(ck)) { seenCon.add(ck); constraints.push({ map: forcedMap || it.ch.p.reqMap || '', diff: dk }); }
      }
      let bestCluster = [];
      let bestClusterScore = -1;
      let bestMap = '', bestDiff = '', bestShared = [];

      for (const con of constraints) {
        const pool = allCompat.filter((it) => {
          const m = it.ch.p.reqMap || '', d = it.ch.p.reqDiff || '';
          if (m && con.map && normId(m) !== normId(con.map)) return false;
          if (m && !con.map) return false;
          if (d && con.diff && d !== con.diff) return false;
          if (d && !con.diff) return false;
          return true;
        });
        if (!pool.length) continue;
        // Count shared criteria across challenges inside this single-run cluster!
        const sigCounts = new Map();
        const sigLblMap = {};
        let cScore = 0;
        for (const it of pool) {
          cScore += it.pts;
          for (const s of (it.ch.p.sigs || [])) {
            sigCounts.set(s, (sigCounts.get(s) || 0) + 1);
            if (!sigLblMap[s]) sigLblMap[s] = it.ch.p.sigLabels?.[s] || s;
          }
        }
        const shared = [];
        for (const [s, cnt] of sigCounts.entries()) {
          if (cnt >= 2) {
            cScore += (cnt - 1) * SIG_WEIGHT(s);
            shared.push({ sig: s, lbl: sigLblMap[s] || s, cnt });
          }
        }
        shared.sort((a, b) => (b.cnt - a.cnt) || (SIG_WEIGHT(b.sig) - SIG_WEIGHT(a.sig)));
        if (cScore > bestClusterScore) {
          bestClusterScore = cScore;
          bestCluster = pool;
          bestMap = con.map || pool.find((x) => x.ch.p.reqMap)?.ch.p.reqMap || '';
          bestDiff = con.diff || pool.find((x) => x.ch.p.reqDiff)?.ch.p.reqDiff || '';
          bestShared = shared.map((x) => `${x.lbl} (${x.cnt}×)`);
        }
      }

      const matched = bestCluster.length ? bestCluster : allCompat;
      const needsShiny = !avail.shiny;
      const ak = normId(avail.id || avail.name);
      const buildInfo = cross.monReadiness.get(ak) || null;
      // Optional League <-> Dust double-dipping: find compatible Dust achievements advanced in this same run!
      let bonusDust = null;
      let dustBonusPts = 0;
      if (cfg.leagueDustCombo && dustComboPool.length) {
        const clusterSigs = new Set(matched.flatMap((x) => x.ch.p.sigs || []));
        const hitAchs = [];
        for (const da of dustComboPool) {
          if (da.p.reqMap && bestMap && normId(da.p.reqMap) !== normId(bestMap)) continue;
          if (da.p.reqDiff && bestDiff && da.p.reqDiff !== bestDiff) continue;
          const f = monFit(avail, { p: da.p, mon: { id: da.ach.id, name: da.ach.name, reqText: da.ach.desc } });
          if (f.pts <= 0) continue;
          const sigMatch = (da.p.sigs || []).filter((s) => clusterSigs.has(s)).length;
          // Only count strong double-dips (partner/type/criteria overlap or non-generic achievement)
          if (sigMatch > 0 || da.p.reqPartners.includes(ak) || da.p.reqTypes.some((t) => (avail.types || []).includes(t))) {
            hitAchs.push({ ach: da.ach, key: da.key, dust: da.ach.dust || 0, sigMatch });
          }
        }
        if (hitAchs.length) {
          hitAchs.sort((a, b) => (b.sigMatch - a.sigMatch) || (b.dust - a.dust));
          const totD = hitAchs.reduce((s, x) => s + x.dust, 0);
          bonusDust = { count: hitAchs.length, totalDust: totD, topNames: hitAchs.slice(0, 3).map((x) => x.ach.name) };
          dustBonusPts = Math.min(35, hitAchs.length * 8 + Math.round(totD / 120));
        }
      }
      const totalScore = Math.max(0, bestClusterScore) + (needsShiny ? 5 : 0) + dustBonusPts;
      return { mon: avail, key: ak, matched, allCompatible: allCompat, bestMap, bestDiff, sharedCriteria: bestShared, buildInfo, bonusDust, totalScore, needsShiny };
    }).sort((a, b) => (b.totalScore - a.totalScore) || (b.matched.length - a.matched.length) || (a.mon.name || '').localeCompare(b.mon.name || ''));

    for (const ch of doable) {
      let best = null, bestPts = 0;
      for (const avail of owned) {
        const f = monFit(avail, ch);
        if (f.pts > bestPts) { bestPts = f.pts; best = avail; }
      }
      ch.bestMon = best;
    }

    // Group Ready-to-Catch (eligible) Pokémon by Habitat Map ("WHERE ITS LINE LIVES") so catch runs pick the highest-overlap map!
    const catchMapGroups = new Map();
    for (const ch of eligible) {
      for (const h of (ch.mon.habitats || [])) {
        const hk = normId(h);
        if (!hk) continue;
        if (!catchMapGroups.has(hk)) catchMapGroups.set(hk, { map: h, mons: [] });
        catchMapGroups.get(hk).mons.push(ch);
      }
    }
    const catchMaps = [...catchMapGroups.values()].sort((a, b) => {
      if (forcedMapK) {
        const am = normId(a.map) === forcedMapK ? 1 : 0, bm = normId(b.map) === forcedMapK ? 1 : 0;
        if (am !== bm) return bm - am;
      }
      return (b.mons.length - a.mons.length) || a.map.localeCompare(b.map);
    });

    // Group Missing-Shiny Pokémon by Habitat Map ("WHERE ITS LINE LIVES") so All Shinies routes to highest-yield shiny maps!
    const shinyMapGroups = new Map();
    for (const m of missingShinies) {
      for (const h of (m.habitats || [])) {
        const hk = normId(h);
        if (!hk) continue;
        if (!shinyMapGroups.has(hk)) shinyMapGroups.set(hk, { map: h, mons: [], unlockedCount: 0 });
        const grp = shinyMapGroups.get(hk);
        grp.mons.push(m);
        if (m.unlocked) grp.unlockedCount++;
      }
    }
    const shinyMaps = [...shinyMapGroups.values()].sort((a, b) => {
      if (forcedMapK) {
        const am = normId(a.map) === forcedMapK ? 1 : 0, bm = normId(b.map) === forcedMapK ? 1 : 0;
        if (am !== bm) return bm - am;
      }
      return (b.mons.length - a.mons.length) || (b.unlockedCount - a.unlockedCount) || a.map.localeCompare(b.map);
    });

    // Dynamically discovered map list (from League habitats, cache.meta.maps, and Classic pre-match DOM cards)
    const mapByKey = new Map();
    const addKnownMap = (nm) => {
      const clean = String(nm || '').replace(/\s+/g, ' ').trim();
      const k = normId(clean);
      if (k && k.length >= 3 && !mapByKey.has(k)) mapByKey.set(k, clean);
    };
    for (const nm of (cache.meta?.maps || [])) addKnownMap(nm);
    for (const nm of (state.discoveredMaps || [])) addKnownMap(nm);
    for (const m of allMons) { for (const h of (m.habitats || [])) addKnownMap(h); }
    const knownMaps = [...mapByKey.values()].sort((a, b) => a.localeCompare(b));

    return { allMons, owned, unlockedCount, shinyCount, entries, byKey, doable, eligible, missingShinies, blocked, recommendations, monFit, cross, catchMaps, shinyMaps, knownMaps, forcedMap, cIdx };
  }

  // Recursive dynamic roadmap builder for ANY user target (Unlock <Mon>, Shiny <Mon>, All League, All Shinies, or Custom)
  // Returns { done, title, pct, next, choices: [top1, alt2, alt3], steps } — Auto-Run always picks choices[0] (next).
  function buildRoadmap(goal, data) {
    const g = goal || { kind: 'all_league', key: '', label: 'Complete The League' };
    const steps = [];
    const choices = [];
    const nextAction = (playMon, title, sub, tunePayload, tags = [], meta = {}) => ({ playMon, title, sub, tunePayload, tags, ...meta });
    const pushChoice = (act) => {
      if (!act) return;
      const playK = normId(act.playMon || '');
      // Group strictly by "Play: <Pokémon>" so Top 3 Choices always offer 3 DISTINCT Pokémon options!
      const existing = playK ? choices.find((c) => normId(c.playMon || '') === playK) : null;
      if (existing) {
        // Merge extra goals/overlaps into the existing Pokémon choice instead of repeating the same Play Pokémon
        if (!Array.isArray(existing.extraGoals)) existing.extraGoals = [];
        const addTitle = String(act.title || '').replace(/^Unlock\s+/i, '').trim();
        if (addTitle && !existing.title.toLowerCase().includes(addTitle.toLowerCase()) && !existing.extraGoals.includes(addTitle)) {
          existing.extraGoals.push(addTitle);
          existing.sub = `${existing.sub.split(' · Also advances:')[0]} · Also advances: ${existing.extraGoals.slice(0, 3).join(', ')}`;
        }
        return;
      }
      if (choices.length >= 3) return;
      choices.push(act);
    };
    // Group doable challenges by their recommended "Play: <Pokémon>" for clean, non-repetitive timeline rows (includes ALL following choices!)
    const groupDoableByPlay = (chList, maxGroups = Infinity) => {
      const byPlay = new Map();
      for (const ch of (chList || [])) {
        const playName = ch.bestMon?.name || data.recommendations[0]?.mon.name || 'Any partner';
        const pk = normId(playName) || 'any';
        if (!byPlay.has(pk)) byPlay.set(pk, { playName, list: [], score: 0 });
        const ent = byPlay.get(pk);
        ent.list.push(ch);
        ent.score += 10 + (ch.chainValue || 0) * 3 + (ch.mon.max > 0 ? Math.round((ch.mon.cur / ch.mon.max) * 5) : 0);
      }
      return [...byPlay.values()]
        .sort((a, b) => (b.list.length - a.list.length) || (b.score - a.score) || a.playName.localeCompare(b.playName))
        .slice(0, maxGroups)
        .map(({ playName, list }) => {
          const primary = list[0];
          const names = list.map((x) => x.mon.name);
          const titleTxt = names.length > 1
            ? `Play ${playName} → ${names.slice(0, 2).join(', ')}${names.length > 2 ? ` +${names.length - 2}` : ''}`
            : `Play ${playName} → Unlock ${primary.mon.name}`;
          const subTxt = list.length > 1
            ? `${list.length} unlocks in one run · All: ${names.join(', ')}`
            : (primary.mon.reqText || 'Doable right now');
          const combinedCh = {
            ...primary,
            bestMon: primary.bestMon || { name: playName },
            mon: { ...primary.mon, name: list.length > 1 ? `${playName} (${list.length} unlocks)` : primary.mon.name, reqText: subTxt },
            p: {
              ...primary.p,
              tags: [...new Set(list.flatMap((x) => x.p.tags || []))],
              reqTypes: [...new Set(list.flatMap((x) => x.p.reqTypes || []))],
              oneRun: list.some((x) => x.p.oneRun),
            },
          };
          return { state: 'now', phase: list.length > 1 ? `${list.length}× NOW` : 'NOW', title: titleTxt, sub: subTxt, mon: primary.mon, ch: combinedCh, groupedList: list };
        });
    };
    const makeRecChoice = (rec, reasonTag = '') => {
      if (!rec) return null;
      const top = rec.matched.slice(0, 4);
      const primary = top[0]?.ch;
      if (!primary) return null;
      const overlaps = rec.matched.map((x) => x.ch.mon.name);
      const mapTag = rec.bestMap || primary.p.reqMap || '';
      const diffTag = rec.bestDiff || primary.p.reqDiff || '';
      const sharedLine = rec.sharedCriteria?.length ? `Shared criteria: ${rec.sharedCriteria.slice(0, 3).join(' · ')}` : '';
      const dustLine = rec.bonusDust ? ` · ⭐ +${rec.bonusDust.totalDust ? rec.bonusDust.totalDust.toLocaleString() : rec.bonusDust.count} Dust (${rec.bonusDust.topNames[0]})` : '';
      const buildNeedHit = top.find((x) => x.ch.buildNeed)?.ch.buildNeed || null;
      const hudTargets = rec.matched.slice(0, 12).map((x) => ({
        id: `league:${x.ch.key}`,
        kind: 'league',
        name: x.ch.mon.name,
        reqText: x.ch.mon.reqText || 'Complete unlock challenge',
        cur: x.ch.mon.cur || 0,
        max: x.ch.mon.max || 0,
        oneRun: !!x.ch.p.oneRun,
        tags: x.ch.p.tags || [],
        types: x.ch.p.reqTypes || [],
        goalMode: x.ch.p.goalMode || 'auto',
      }));
      if (rec.bonusDust?.topNames?.length) {
        hudTargets.push({
          id: `dust:${normId(rec.bonusDust.topNames[0])}`,
          kind: 'dust',
          name: rec.bonusDust.topNames[0] + (rec.bonusDust.count > 1 ? ` +${rec.bonusDust.count - 1}` : ''),
          reqText: `Double-dip Stardust achievement${rec.bonusDust.count > 1 ? 's' : ''}`,
          dust: rec.bonusDust.totalDust || 0,
          cur: 0, max: 0, tags: [], types: [], goalMode: 'stardust',
        });
      }
      return nextAction(
        rec.mon.name,
        overlaps.length > 1 ? `Unlock ${overlaps.slice(0, 2).join(', ')}${overlaps.length > 2 ? ` +${overlaps.length - 2}` : ''}` : `Unlock ${primary.mon.name}`,
        (sharedLine || primary.mon.reqText || 'Advance top stacked challenges') + dustLine,
        { name: `${rec.mon.name} (${rec.matched.length} unlocks)`, partner: rec.mon.name, map: mapTag, diff: diffTag, reqText: [mapTag, diffTag, primary.mon.reqText].filter(Boolean).join(' · '), tags: [...new Set(top.flatMap((x) => x.ch.p.tags))], types: [...new Set([...(rec.mon.types || []), ...top.flatMap((x) => x.ch.p.reqTypes)])], oneRun: top.some((x) => x.ch.p.oneRun), goalMode: primary.p.goalMode, targets: hudTargets, totalStacked: rec.matched.length },
        [reasonTag || `${rec.matched.length} stacked`, ...(diffTag ? [diffTag] : []), ...(mapTag ? [mapTag] : []), ...(rec.bonusDust ? [`⭐ +${rec.bonusDust.totalDust || rec.bonusDust.count} Dust`] : []), ...(buildNeedHit ? [`🔧 Build Teacher`] : []), ...(rec.buildInfo?.complete ? ['🔧 Build ✓'] : []), ...(rec.sharedCriteria?.slice(0, 2) || []), ...(rec.needsShiny ? ['No Shiny'] : [])].filter(Boolean),
        { mon: primary.mon, rec, stacked: rec.matched.map((x) => x.ch), sharedCriteria: rec.sharedCriteria || [], buildInfo: rec.buildInfo, bonusDust: rec.bonusDust, reason: reasonTag || `${rec.matched.length} goals in 1 run` }
      );
    };
    const makeChChoice = (ch, suffix = '', reasonTag = '') => {
      if (!ch) return null;
      const bestP = ch.bestMon?.name || data.recommendations[0]?.mon.name || 'Any partner';
      const rec = data.recommendations.find((r) => r.mon.name === bestP);
      const bonus = ch.synergies?.length
        ? ch.synergies.slice(0, 2).map((s) => `${s.name} (${s.shared.slice(0, 2).join('/')})`)
        : (rec ? rec.matched.filter((x) => x.ch.key !== ch.key).slice(0, 2).map((x) => x.ch.mon.name) : []);
      const hudTargets = [{
        id: `league:${ch.key}`,
        kind: 'league',
        name: ch.mon.name,
        reqText: ch.mon.reqText || 'Complete unlock challenge',
        cur: ch.mon.cur || 0,
        max: ch.mon.max || 0,
        oneRun: !!ch.p.oneRun,
        tags: ch.p.tags || [],
        types: ch.p.reqTypes || [],
        goalMode: ch.p.goalMode || 'auto',
      }];
      if (rec) {
        for (const extra of rec.matched.filter((x) => x.ch.key !== ch.key).slice(0, 9)) {
          hudTargets.push({ id: `league:${extra.ch.key}`, kind: 'league', name: extra.ch.mon.name, reqText: extra.ch.mon.reqText || '', cur: extra.ch.mon.cur || 0, max: extra.ch.mon.max || 0, oneRun: !!extra.ch.p.oneRun, tags: extra.ch.p.tags || [], types: extra.ch.p.reqTypes || [], goalMode: extra.ch.p.goalMode || 'auto' });
        }
      }
      return nextAction(
        bestP,
        `Unlock ${ch.mon.name}${suffix}`,
        (ch.mon.reqText || 'Complete unlock challenge') + (bonus.length ? ` · Stacks: ${bonus.join(', ')}` : ''),
        { name: `${ch.mon.name}${suffix}`, partner: bestP, map: ch.p.reqMap || '', diff: ch.p.reqDiff || '', reqText: ch.mon.reqText, tags: ch.p.tags, types: ch.p.reqTypes, oneRun: ch.p.oneRun, goalMode: ch.p.goalMode, targets: hudTargets },
        [reasonTag, ...(ch.buildNeed ? [`🔧 For ${ch.buildNeed.usedBy[0]}`] : []), ...(ch.p.reqMap ? [ch.p.reqMap] : []), ...(ch.p.reqDiff ? [ch.p.reqDiff] : []), ...(ch.p.oneRun ? ['One-Run'] : []), ...(ch.synergies?.length ? [`Stacks +${ch.synergies.length}`] : []), ...(ch.chainValue > 1 ? [`Unblocks +${ch.chainValue}`] : [])].filter(Boolean),
        { mon: ch.mon, ch, stacked: [ch], sharedCriteria: ch.synergies?.[0]?.shared || [], buildInfo: rec?.buildInfo || null, reason: reasonTag || (ch.chainValue > 1 ? `Chain +${ch.chainValue}` : 'Direct unlock') }
      );
    };

    if (g.kind === 'all_shinies') {
      const pct = data.allMons.length ? Math.round((data.shinyCount / data.allMons.length) * 100) : 0;
      const done = data.allMons.length > 0 && data.shinyCount >= data.allMons.length;
      if (done) return { done: true, title: 'All Shinies Collected ✨', pct: 100, next: null, choices: [], steps: [{ state: 'done', phase: 'DONE', title: 'Complete!', sub: `All ${data.shinyCount} discovered Pokémon are Shiny.` }] };
      const shinyRecs = data.recommendations.filter((r) => r.needsShiny);
      const topRec = shinyRecs[0] || data.recommendations[0];
      const bestShinyMap = data.shinyMaps?.[0] || null;
      const shinyMapName = bestShinyMap?.map || '';
      const shinyWanted = bestShinyMap?.mons?.find((m) => m.unlocked)?.name || bestShinyMap?.mons?.[0]?.name || '';
      const shinyMapList = bestShinyMap ? bestShinyMap.mons.slice(0, 3).map((m) => m.name).join(', ') : '';
      const shinyHudTargets = [
        ...(data.eligible.slice(0, 4).map((x) => ({ id: `catch:${x.key}`, kind: 'catch', name: x.mon.name, reqText: `Ready to catch${x.mon.habitats?.length ? ` (${x.mon.habitats.slice(0, 2).join(', ')})` : ''}`, cur: 1, max: 1, tags: ['catch'], types: x.mon.types || [], goalMode: 'catch' }))),
        ...((bestShinyMap ? bestShinyMap.mons : data.missingShinies).slice(0, 8).map((m) => ({ id: `shiny:${normId(m.name)}`, kind: 'shiny', name: `Shiny ${m.name}`, reqText: shinyMapName ? `Hunt on ${shinyMapName} (Luck + Stay at Portal)` : 'Maximize Luck + Rifts + Catch', cur: 0, max: 1, tags: ['shiny', 'catch'], types: m.types || [], goalMode: 'catch' }))),
      ].slice(0, 12);
      pushChoice(nextAction(
        topRec?.mon.name || 'Any unlocked partner',
        data.eligible.length
          ? `Catch ${data.eligible[0].mon.name} & Hunt Shinies${shinyMapName ? ` on ${shinyMapName}` : ''}`
          : (shinyMapName ? `Shiny Hunt on ${shinyMapName} (${bestShinyMap.mons.length} missing)` : `Shiny Hunt (${data.missingShinies.length} missing)`),
        `Maximize Luck + Stay at Portal + Rifts.${shinyMapName ? ` Top Shiny map: ${shinyMapName} (${shinyMapList}${bestShinyMap.mons.length > 3 ? ` +${bestShinyMap.mons.length - 3}` : ''}).` : ''}${topRec?.matched.length ? ` Bonus: advances ${topRec.matched.length} unlock(s).` : ''}`,
        { name: shinyMapName ? `Shiny Hunt (${shinyMapName})` : 'All Shinies Hunt', partner: topRec?.mon.name || '', map: shinyMapName, wantedMon: shinyWanted, reqText: shinyMapName ? `Luck + Capture on ${shinyMapName} (${shinyMapList})` : 'Luck + Capture + Stay at Portal', tags: ['catch', 'shiny'], types: [], oneRun: false, goalMode: 'catch', targets: shinyHudTargets },
        [...(shinyMapName ? [`Map: ${shinyMapName}`] : []), 'Luck + Catch', 'Stay at Portal'],
        { catchMap: shinyMapName, wantedMon: shinyWanted }
      ));
      for (const altRec of shinyRecs.slice(1, 3)) {
        const altMap = altRec.mon.habitats?.[0] || data.shinyMaps?.[1]?.map || shinyMapName;
        pushChoice(nextAction(
          altRec.mon.name,
          `Shiny Hunt w/ ${altRec.mon.name}${altMap ? ` (${altMap})` : ''}`,
          altRec.matched.length ? `No shiny yet · also advances ${altRec.matched.slice(0, 2).map((x) => x.ch.mon.name).join(', ')}.` : 'Unlocked Pokémon still missing Shiny ✨.',
          { name: `Shiny Hunt (${altRec.mon.name})`, partner: altRec.mon.name, map: altMap, wantedMon: altRec.mon.name, reqText: altMap ? `Luck + Capture on ${altMap}` : 'Luck + Capture + Stay at Portal', tags: ['catch', 'shiny'], types: altRec.mon.types || [], oneRun: false, goalMode: 'catch' },
          ['No Shiny', ...(altMap ? [`Map: ${altMap}`] : []), ...(altRec.matched.length ? [`${altRec.matched.length} overlaps`] : [])],
          { catchMap: altMap, wantedMon: altRec.mon.name }
        ));
      }
      if (choices.length < 3 && data.doable[0]) pushChoice(makeChChoice(data.doable[0], '', 'Expand Shiny Pool'));
      if (data.eligible.length) steps.push({ state: 'now', phase: 'CATCH', title: `Catch ${data.eligible.length} Ready Pokémon`, sub: data.eligible.map((x) => x.mon.name).join(', ') });
      for (const sr of shinyRecs) {
        const bonus = sr.matched.slice(0, 3).map((x) => x.ch.mon.name).join(', ');
        steps.push({ state: 'now', phase: 'HUNT', title: `Play ${sr.mon.name} → Shiny ✨${sr.matched.length ? ` (+${sr.matched.length} unlocks)` : ''}`, sub: bonus ? `Also advances: ${bonus}` : 'Unlocked Pokémon still missing Shiny ✨.' });
      }
      for (const grpStep of groupDoableByPlay(data.doable, Infinity)) steps.push({ ...grpStep, phase: 'UNLOCK' });
      for (const blk of data.blocked) steps.push({ state: 'later', phase: 'LATER', title: `🔒 ${blk.mon.name}`, sub: `${blk.mon.reqText || 'Locked'} · Needs: ${blk.blockers.join(', ')}`, mon: blk.mon, targetKey: blk.key, targetName: blk.mon.name });
      return { done: false, title: `All Shinies (${data.shinyCount}/${data.allMons.length})`, pct, next: choices[0] || null, choices, steps };
    }

    if (g.kind === 'all_league') {
      const pct = data.allMons.length ? Math.round((data.unlockedCount / data.allMons.length) * 100) : 0;
      const rem = data.allMons.length - data.unlockedCount;
      if (data.allMons.length > 0 && rem <= 0) return { done: true, title: 'The League Completed!', pct: 100, next: null, choices: [], steps: [{ state: 'done', phase: 'DONE', title: '100% Unlocked!', sub: `All ${data.unlockedCount} discovered League members are unlocked.` }] };
      if (data.eligible.length) {
        const bestCatchMap = data.catchMaps?.[0] || null;
        const el0 = bestCatchMap?.mons?.[0] || data.eligible[0];
        const catchMapName = bestCatchMap?.map || el0.mon.habitats?.[0] || '';
        const catchCountOnMap = bestCatchMap ? bestCatchMap.mons.length : data.eligible.length;
        const catchNamesOnMap = (bestCatchMap ? bestCatchMap.mons : data.eligible).slice(0, 3).map((x) => x.mon.name).join(', ');
        const topRec = data.recommendations[0];
        const catchTargets = (bestCatchMap ? bestCatchMap.mons : data.eligible).slice(0, 10).map((x) => ({
          id: `catch:${x.key}`,
          kind: 'catch',
          name: x.mon.name,
          reqText: x.mon.habitats?.length ? `Ready to catch · Lives in ${x.mon.habitats.join(', ')}` : 'Challenge 100% done — encounter & catch in solo run',
          cur: 1, max: 1, tags: ['catch'], types: x.mon.types || [], goalMode: 'catch',
        }));
        pushChoice(nextAction(
          topRec?.mon.name || 'Any partner',
          catchMapName ? `Catch ${el0.mon.name}${catchCountOnMap > 1 ? ` +${catchCountOnMap - 1}` : ''} on ${catchMapName}` : `Catch ${el0.mon.name} (Ready Now!)`,
          `${data.eligible.length} ready to catch${catchMapName ? ` · Best map: ${catchMapName} (${catchNamesOnMap})` : ' — encounter & catch in a solo run.'}`,
          { name: `Catch ${el0.mon.name}`, partner: topRec?.mon.name || '', map: catchMapName, wantedMon: el0.mon.name, reqText: catchMapName ? `Ready to catch on ${catchMapName}` : 'Ready to catch in solo run', tags: ['catch'], types: el0.mon.types || [], oneRun: false, goalMode: 'catch', targets: catchTargets },
          ['Ready to Catch', ...(catchMapName ? [`Map: ${catchMapName}`] : []), 'Luck'],
          { mon: el0.mon, wantedMon: el0.mon.name, catchMap: catchMapName }
        ));
      }
      for (const rec of data.recommendations.slice(0, 8)) {
        if (choices.length >= 3) break;
        pushChoice(makeRecChoice(rec));
      }
      const byNear = [...data.doable].sort((a, b) => ((b.mon.max > 0 ? b.mon.cur / b.mon.max : 0) - (a.mon.max > 0 ? a.mon.cur / a.mon.max : 0)) || (b.chainValue - a.chainValue));
      for (const ch of byNear) {
        if (choices.length >= 3) break;
        const pctDone = ch.mon.max > 0 ? Math.round((ch.mon.cur / ch.mon.max) * 100) : 0;
        pushChoice(makeChChoice(ch, '', pctDone >= 50 ? `${pctDone}% Done` : ch.chainValue > 1 ? `Chain +${ch.chainValue}` : 'Alt Unlock'));
      }
      if (data.eligible.length) steps.push({ state: 'now', phase: 'CATCH', title: `Catch Ready Pokémon (${data.eligible.length})`, sub: data.eligible.map((x) => x.mon.name).join(', ') });
      for (const grpStep of groupDoableByPlay(data.doable, Infinity)) steps.push(grpStep);
      const sortedBlocked = [...data.blocked].sort((a, b) => (a.blockers.length - b.blockers.length) || a.mon.name.localeCompare(b.mon.name));
      for (const blk of sortedBlocked) steps.push({ state: 'later', phase: 'LATER', title: `🔒 ${blk.mon.name}`, sub: `${blk.mon.reqText || 'Locked'} · Needs: ${blk.blockers.join(', ')}`, mon: blk.mon, targetKey: blk.key, targetName: blk.mon.name });
      return { done: false, title: `Complete The League (${data.unlockedCount}/${data.allMons.length})`, pct, next: choices[0] || null, choices, steps };
    }

    if (g.kind === 'custom') {
      const fakeMon = { id: 'custom', name: g.label || 'Custom Target', reqText: g.label || '', types: [] };
      const p = parseChallenge(fakeMon, data.allMons);
      const ranked = data.owned.map((m) => ({ m, f: data.monFit(m, { p, mon: fakeMon }) })).sort((a, b) => b.f.pts - a.f.pts);
      for (const [idx, cand] of ranked.slice(0, 3).entries()) {
        pushChoice(nextAction(cand.m.name, g.label || 'Custom Goal',
          `Mode: ${p.goalMode}${p.reqTypes.length ? ' · Types: ' + p.reqTypes.map(titleCase).join('/') : ''}${p.reqMap ? ' · Map: ' + p.reqMap : ''}`,
          { name: `${g.label || 'Custom Goal'} (${cand.m.name})`, partner: cand.m.name, reqText: g.label || '', tags: p.tags, types: p.reqTypes, oneRun: p.oneRun, goalMode: p.goalMode },
          [idx === 0 ? 'Best Fit' : 'Alt Fit', p.goalMode, ...(p.oneRun ? ['One-Run'] : [])]));
      }
      if (!choices.length) {
        pushChoice(nextAction('Any unlocked partner', g.label || 'Custom Goal', `Auto-parsed goal mode: ${p.goalMode}`,
          { name: g.label || 'Custom Goal', partner: '', reqText: g.label || '', tags: p.tags, types: p.reqTypes, oneRun: p.oneRun, goalMode: p.goalMode }, [p.goalMode]));
      }
      steps.push({ state: 'now', phase: 'NOW', title: g.label || 'Custom Goal', sub: `Bot tunes for ${p.goalMode} with matching keywords & Build Synergy.` });
      return { done: false, title: g.label || 'Custom Target', pct: 0, next: choices[0] || null, choices, steps };
    }

    // Specific Pokémon target: 'unlock_mon' or 'shiny_mon' (e.g. "Shiny Mew")
    const wantShiny = g.kind === 'shiny_mon';
    const targetKey = normId(g.key || g.label);
    const entry = data.byKey.get(targetKey);
    const targetName = entry?.mon.name || titleCase(g.label || g.key || 'Target');
    const title = wantShiny ? `Shiny ${targetName} ✨` : `Unlock ${targetName}`;

    if (!entry) {
      const scanChoice = nextAction(data.owned[0]?.name || 'Any partner', `Scan League to locate ${targetName}`,
        `Open "The League" in-game and click Auto-Scan League so the planner reads ${targetName}'s live requirements.`,
        wantShiny ? { name: title, reqText: `Shiny hunt ${targetName}`, tags: ['catch'], types: [], oneRun: false, goalMode: 'catch' } : null,
        ['Needs Scan']);
      return {
        done: false, title, pct: 0, next: scanChoice, choices: [scanChoice],
        steps: [{ state: 'now', phase: 'SCAN', title: `${targetName} not yet in scanned roster`, sub: 'Click Scan All Screens or open The League and click Auto-Scan League.' }],
      };
    }

    if (wantShiny && entry.mon.shiny) {
      return { done: true, title, pct: 100, next: null, choices: [], steps: [{ state: 'done', phase: 'DONE', title: `Already own Shiny ${targetName} ✨`, sub: 'Pick another target!' }] };
    }
    if (!wantShiny && entry.status === 'unlocked') {
      return { done: true, title, pct: 100, next: null, choices: [], steps: [{ state: 'done', phase: 'DONE', title: `${targetName} is already unlocked!`, sub: entry.mon.shiny ? 'Shiny owned too ✨' : `Tip: Switch mode to Shiny ✨ to hunt Shiny ${targetName}.` }] };
    }

    // If unlocked and target is Shiny <Target> -> straight to Shiny Hunt (with habitat routing + Wanted)!
    if (wantShiny && entry.status === 'unlocked') {
      const shMap = entry.mon.habitats?.[0] || '';
      pushChoice(nextAction(entry.mon.name, `Hunt Shiny ${targetName} ✨${shMap ? ` on ${shMap}` : ''}`,
        `${targetName} is unlocked! Maximize Luck, Stay at Portal, Rifts, and Capture priority${shMap ? ` on ${shMap}` : ''} to roll Shiny encounters.`,
        { name: title, partner: entry.mon.name, map: shMap, wantedMon: targetName, reqText: `Shiny hunt ${targetName}${shMap ? ` on ${shMap}` : ''} (Luck + Catch + Stay at Portal)`, tags: ['catch', 'shiny'], types: entry.mon.types || [], oneRun: false, goalMode: 'catch' },
        ['Shiny Hunt', ...(shMap ? [`Map: ${shMap}`] : []), 'Luck', 'Stay at Portal'],
        { catchMap: shMap, wantedMon: targetName }));
      for (const altRec of data.recommendations.filter((r) => r.mon.name !== entry.mon.name).slice(0, 2)) {
        pushChoice(nextAction(altRec.mon.name, `Shiny Hunt + ${altRec.matched.length} Unlocks`,
          `Roll shinies${shMap ? ` on ${shMap}` : ''} while advancing ${altRec.matched.slice(0, 2).map((x) => x.ch.mon.name).join(', ')}.`,
          { name: `${title} + ${altRec.mon.name}`, partner: altRec.mon.name, map: shMap, wantedMon: targetName, reqText: `Shiny hunt ${targetName}${shMap ? ` on ${shMap}` : ''}`, tags: ['catch', 'shiny'], types: altRec.mon.types || [], oneRun: false, goalMode: 'catch' },
          ['Alt Partner', ...(shMap ? [`Map: ${shMap}`] : []), `${altRec.matched.length} overlaps`],
          { catchMap: shMap, wantedMon: targetName }));
      }
      steps.push({ state: 'done', phase: 'DONE', title: `Unlock ${targetName}`, sub: 'Completed ✓' });
      steps.push({ state: 'now', phase: 'NOW', title: `Catch / Roll Shiny ${targetName} ✨`, sub: shMap ? `Habitat: ${entry.mon.habitats.join(', ')} · Luck + Catch + Stay at Portal.` : 'Play solo runs with Luck + Catch + Stay at Portal.' });
      return { done: false, title, pct: 50, next: choices[0] || null, choices, steps };
    }

    // Recursively trace prerequisites for locked / eligible target
    const visited = new Set();
    const leafDoable = [];
    const leafEligible = [];
    const midChain = [];
    let needMoreMembers = 0;

    const trace = (e, depth = 0) => {
      if (!e || visited.has(e.key) || depth > 5) return;
      visited.add(e.key);
      if (e.status === 'unlocked') return;
      if (e.status === 'eligible') { leafEligible.push(e); return; }
      if (e.status === 'doable') { leafDoable.push(e); return; }
      // Blocked: trace missing specific partners first
      midChain.push(e);
      for (const pk of e.missingPartners || []) {
        const sub = data.byKey.get(pk);
        if (sub) trace(sub, depth + 1);
      }
      const targetCnt = e.p.reqCount === 999 ? Math.max(data.allMons.length - 1, data.unlockedCount + 1) : e.p.reqCount;
      if (targetCnt > data.unlockedCount) needMoreMembers = Math.max(needMoreMembers, targetCnt - data.unlockedCount);
    };
    trace(entry, 0);

    // If blocked by total League member count, pull all doable / catchable unlocks to reach the count!
    const countHelpers = needMoreMembers > 0 ? data.doable.filter((d) => !leafDoable.some((x) => x.key === d.key)) : [];
    const eligibleHelpers = needMoreMembers > 0 ? data.eligible.filter((d) => !leafEligible.some((x) => x.key === d.key)) : [];

    // Populate Top 3 ranked choices for this target
    for (const el0 of [...leafEligible, ...eligibleHelpers].slice(0, 2)) {
      const bestP = data.recommendations[0]?.mon.name || 'Any partner';
      pushChoice(nextAction(bestP, `Catch ${el0.mon.name} (Challenge Done!)`,
        el0.key === entry.key ? `${targetName} is eligible right now — catch it in a solo run!` : `Catching ${el0.mon.name} directly unblocks ${targetName}.`,
        { name: `Catch ${el0.mon.name} → ${title}`, partner: bestP, reqText: `Catch eligible ${el0.mon.name}`, tags: ['catch'], types: el0.mon.types || [], oneRun: false, goalMode: 'catch' },
        ['Ready to Catch', 'Luck'], { mon: el0.mon }));
    }
    for (const ch of [...leafDoable, ...countHelpers]) {
      if (choices.length >= 3) break;
      const suffix = ch.key !== entry.key ? ` (for ${targetName})` : '';
      pushChoice(makeChChoice(ch, suffix, ch.key === entry.key ? 'Direct Unlock' : 'Prerequisite'));
    }
    if (choices.length < 3 && leafDoable[0]) {
      const mainCh = leafDoable[0];
      const altPartners = data.owned
        .map((m) => ({ m, fit: data.monFit(m, mainCh) }))
        .filter((x) => x.fit.ok && x.m.name !== choices[0]?.playMon)
        .sort((a, b) => b.fit.pts - a.fit.pts);
      for (const ap of altPartners.slice(0, 3 - choices.length)) {
        const rec = data.recommendations.find((r) => r.mon.name === ap.m.name);
        const bonus = rec ? rec.matched.filter((x) => x.ch.key !== mainCh.key).slice(0, 2).map((x) => x.ch.mon.name) : [];
        pushChoice(nextAction(
          ap.m.name,
          `Unlock ${mainCh.mon.name} w/ ${ap.m.name}`,
          (mainCh.mon.reqText || 'Complete unlock challenge') + (bonus.length ? ` · Bonus: ${bonus.join(', ')}` : ''),
          { name: `${mainCh.mon.name} (${ap.m.name})`, partner: ap.m.name, reqText: mainCh.mon.reqText, tags: mainCh.p.tags, types: mainCh.p.reqTypes, oneRun: mainCh.p.oneRun, goalMode: mainCh.p.goalMode },
          ['Alt Partner', ...ap.fit.reasons.slice(0, 2)], { mon: mainCh.mon }
        ));
      }
    }

    // Build ordered vertical timeline steps (ALL following choices grouped by Play Pokémon!)
    for (const el0 of [...leafEligible, ...eligibleHelpers]) {
      steps.push({ state: 'now', phase: 'CATCH', title: `Catch ${el0.mon.name} (Eligible now)`, sub: 'Challenge already complete — encounter & catch in a solo run.', mon: el0.mon });
    }
    for (const grpStep of groupDoableByPlay(leafDoable, Infinity)) steps.push(grpStep);
    if (needMoreMembers > 0) {
      steps.push({ state: 'now', phase: 'COUNT', title: `Need ${needMoreMembers} more League member${needMoreMembers === 1 ? '' : 's'}`, sub: 'Any of the following runs below advance your League count:' });
      for (const grpStep of groupDoableByPlay(countHelpers, Infinity)) steps.push({ ...grpStep, phase: 'NEXT' });
    }
    for (const mid of [...midChain].reverse()) {
      const isGoalNode = mid.key === entry.key;
      steps.push({ state: 'later', phase: isGoalNode ? 'GOAL' : 'NEXT', title: `Unlock ${mid.mon.name}`, sub: `${mid.mon.reqText || ''} (${mid.blockers.join(' · ')})`, mon: mid.mon, targetKey: isGoalNode ? '' : mid.key, targetName: mid.mon.name });
    }
    if (wantShiny) {
      steps.push({ state: 'later', phase: 'GOAL', title: `Hunt Shiny ${targetName} ✨`, sub: `Once ${targetName} is unlocked, run Luck + Capture + Stay at Portal.` });
    }
    const totalSteps = Math.max(1, steps.length);
    const doneSteps = steps.filter((s) => s.state === 'done').length;
    const directPct = entry.mon.max > 0 ? Math.round((entry.mon.cur / entry.mon.max) * 100) : Math.round((doneSteps / totalSteps) * 100);
    return { done: false, title, pct: Math.min(99, directPct), next: choices[0] || null, choices, steps };
  }

  // ==================== Achievement & Stardust Planner (Zero Hardcoding) ====================
  function upsertAch(cache, patch) {
    if (!cache.achs) cache.achs = {};
    const k = normId(patch.id || patch.name || patch.desc);
    if (!k || k.length < 2 || k.length > 48) return false;
    const existed = !!cache.achs[k];
    const prev = cache.achs[k] || { id: k, name: titleCase(patch.name || patch.id), desc: '', dust: 0, cur: 0, max: 0, done: false, claimed: false, claimable: false };
    const next = { ...prev };
    let diff = !existed;
    if (patch.name && (!prev.name || patch.name.length > prev.name.length)) { if (next.name !== patch.name) { next.name = patch.name; diff = true; } }
    if (patch.desc && patch.desc.length > (prev.desc || '').length) { next.desc = patch.desc; diff = true; }
    if (Number.isFinite(patch.dust) && patch.dust > 0 && next.dust !== patch.dust) { next.dust = patch.dust; diff = true; }
    if (Number.isFinite(patch.cur) && patch.cur >= 0 && patch.cur !== next.cur) { next.cur = patch.cur; diff = true; }
    if (Number.isFinite(patch.max) && patch.max > 0 && patch.max !== next.max) { next.max = patch.max; diff = true; }
    if (patch.done != null) { const v = prev.done || !!patch.done; if (next.done !== v) { next.done = v; diff = true; } }
    if (patch.claimed != null) { const v = prev.claimed || !!patch.claimed; if (next.claimed !== v) { next.claimed = v; next.done = next.done || v; diff = true; } }
    if (patch.claimable != null) { const v = !!patch.claimable; if (next.claimable !== v) { next.claimable = v; diff = true; } }
    if (diff) { cache.achs[k] = next; cache.__rev = (cache.__rev || 0) + 1; }
    return diff;
  }

  function harvestAchSaveAndBundle(cache) {
    let changed = 0;
    if (Array.isArray(window.__pbAchBundle)) {
      for (const a of window.__pbAchBundle) {
        if (!a?.id && !a?.name) continue;
        if (upsertAch(cache, { id: a.id || a.name, name: a.name || titleCase(a.id), desc: a.desc || '', dust: a.dust || 0, max: a.max || 0 })) changed++;
      }
    }
    const scanAchObj = (obj, depth = 0) => {
      if (!obj || typeof obj !== 'object' || depth > 4) return;
      for (const [k, v] of Object.entries(obj)) {
        if (v == null) continue;
        const kl = k.toLowerCase();
        if (/^(achievements|achs|claimedachievements|completedachievements|unlockedachievements|milestones)$/.test(kl)) {
          if (Array.isArray(v)) {
            for (const item of v) {
              if (typeof item === 'string') { if (upsertAch(cache, { id: item, name: titleCase(item), done: true, claimed: kl.includes('claim') })) changed++; }
              else if (item && typeof item === 'object') {
                if (upsertAch(cache, {
                  id: item.id || item.key || item.name || item.title,
                  name: item.title || item.name || titleCase(item.id || ''),
                  desc: item.desc || item.description || '',
                  dust: +(item.dust ?? item.stardust ?? item.reward ?? 0) || undefined,
                  cur: Number.isFinite(+item.cur) ? +item.cur : Number.isFinite(+item.progress) ? +item.progress : undefined,
                  max: Number.isFinite(+item.max) ? +item.max : Number.isFinite(+item.target) ? +item.target : undefined,
                  done: !!(item.done || item.completed || item.unlocked),
                  claimed: !!item.claimed,
                })) changed++;
              }
            }
          } else if (typeof v === 'object') {
            for (const [ak, av] of Object.entries(v)) {
              if (typeof av === 'boolean' && av) { if (upsertAch(cache, { id: ak, name: titleCase(ak), done: true, claimed: kl.includes('claim') })) changed++; }
              else if (typeof av === 'number') { if (upsertAch(cache, { id: ak, name: titleCase(ak), cur: av })) changed++; }
              else if (av && typeof av === 'object') {
                if (upsertAch(cache, {
                  id: ak, name: av.title || av.name || titleCase(ak), desc: av.desc || av.description || '',
                  dust: +(av.dust ?? av.stardust ?? av.reward ?? 0) || undefined,
                  cur: Number.isFinite(+av.cur) ? +av.cur : Number.isFinite(+av.progress) ? +av.progress : undefined,
                  max: Number.isFinite(+av.max) ? +av.max : Number.isFinite(+av.target) ? +av.target : undefined,
                  done: !!(av.done || av.completed || av.unlocked), claimed: !!av.claimed,
                })) changed++;
              }
            }
          }
        } else if (typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length <= 120) {
          scanAchObj(v, depth + 1);
        }
      }
    };
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key || /^(pbBot\.|pbg\.|pb\.runauto\.)/i.test(key)) continue;
        const raw = localStorage.getItem(key);
        if (!raw || raw.length > 300000 || raw[0] !== '{') continue;
        try { scanAchObj(JSON.parse(raw), 0); } catch {}
      }
    } catch {}
    try { if (state.run?.meta) scanAchObj(state.run.meta, 0); } catch {}
    return changed;
  }

  function isRealClaimBtn(b) {
    if (!b || !b.offsetParent || b.disabled || b.closest('#pb-bot, #pb-league')) return false;
    const cls = String(b.className || '').toLowerCase();
    // Exclude "To claim" headers, filter tabs, and nav pills
    if (/\btab\b|\bfilter\b|\bpill\b|\bheader\b|\bhdr\b|\bnav\b|\bcat\b/.test(cls) || b.getAttribute('role') === 'tab') return false;
    const t = (b.innerText || '').trim();
    if (!t || /\b(to\s*claim|por\s*reclamar|待领取|unclaimed|claimed|reclamado|已领取)\b/i.test(t)) return false;
    return /^(claim|reclamar|领取|collect)(\s+all|\s*\+?\d.*|\s*reward.*|\s*dust.*|$)/i.test(t);
  }

  function findClaimableAchButtons() {
    const out = [];
    try {
      document.querySelectorAll('button').forEach((b) => { if (isRealClaimBtn(b)) out.push(b); });
    } catch {}
    return out;
  }

  function findAchContainer() {
    try {
      // 1) Look for a visible Achievements heading and walk up to its panel/modal root
      const heads = document.querySelectorAll('h1, h2, h3, [class*="head"], [class*="title"], [class*="hdr"]');
      for (const h of heads) {
        if (!h.offsetParent || h.closest('#pb-bot, #pb-league')) continue;
        const t = (h.innerText || '').trim();
        if (t.length <= 48 && /achievements?|logros?|成就|troph(?:y|ies)|milestones?|missions?|quests?/i.test(t)) {
          let cur = h.parentElement;
          while (cur && cur !== document.body && cur !== document.documentElement) {
            const r = cur.getBoundingClientRect();
            if (r.width >= 300 && r.height >= 220) return cur;
            cur = cur.parentElement;
          }
          return h.parentElement || document.body;
        }
      }
      // 2) Fallback: visible container with achievement/trophy class
      const els = [...document.querySelectorAll('[class*="ach"], [class*="achievement"], [class*="trophy"]')].filter((e) => e.offsetParent && !e.closest('#pb-bot, #pb-league') && e.getBoundingClientRect().width >= 260 && e.getBoundingClientRect().height >= 160);
      if (els.length) return els.sort((a, b) => (b.getBoundingClientRect().height * b.getBoundingClientRect().width) - (a.getBoundingClientRect().height * a.getBoundingClientRect().width))[0];
    } catch {}
    return null;
  }

  function isAchScreenOpen() { return !!findAchContainer(); }

  function findAchCardsDOM(root = null) {
    const scope = root || findAchContainer() || document;
    const seen = new Set();
    const candidates = [];
    const achOpen = !!root || isAchScreenOpen();
    const sels = [
      '[class*="ach"] [class*="card"], [class*="ach"] [class*="item"], [class*="ach"] [class*="row"], [class*="achievement"] > *',
      '.ac-card, .ac-item, .ac-row, .ach-card, .ach-item, .ach-row',
      '[class*="quest"] [class*="card"], [class*="quest"] [class*="item"], [class*="quest"] [class*="row"]',
      '[class*="trophy"] [class*="card"], [class*="milestone"] [class*="card"]',
    ];
    const addCand = (el) => {
      if (seen.has(el) || !el.offsetParent || el.closest('#pb-bot, #pb-league')) return;
      const cls = String(el.className || '').toLowerCase();
      if (/\btab\b|\bnav\b|\bfilter\b|\bheader\b|\bhdr\b/.test(cls)) return;
      const r = el.getBoundingClientRect();
      if (r.width < 120 || r.height < 30 || r.height > 320) return;
      const txt = (el.innerText || '').trim();
      if (txt.length < 8 || txt.length > 460) return;
      seen.add(el); candidates.push(el);
    };
    for (const sel of sels) {
      try { scope.querySelectorAll(sel).forEach(addCand); } catch {}
    }
    // Structural fallback 1: when Achievements screen is open, find the grid/list with >= 2 similar cards inside the Achievements container
    if (candidates.length < 3 && achOpen) {
      try {
        let bestGroup = [];
        scope.querySelectorAll('div, ul, section').forEach((box) => {
          if (!box.offsetParent || box.closest('#pb-bot, #pb-league')) return;
          const kids = [...box.children].filter((k) => {
            if (!k.offsetParent) return false;
            const r = k.getBoundingClientRect();
            const t = (k.innerText || '').trim();
            return r.width >= 130 && r.height >= 32 && r.height <= 300 && t.length >= 10 && t.length <= 460 && (t.includes('\n') || /\d+\s*\/\s*\d+|\+\s*\d+/.test(t));
          });
          if (kids.length >= 2 && kids.length > bestGroup.length) bestGroup = kids;
        });
        bestGroup.forEach(addCand);
      } catch {}
    }
    // Structural fallback 2: any leaf card showing explicit dust/reward markers
    if (candidates.length < 3) {
      try {
        scope.querySelectorAll('div, li').forEach((el) => {
          if (seen.has(el) || !el.offsetParent || el.closest('#pb-bot, #pb-league')) return;
          const r = el.getBoundingClientRect();
          if (r.width < 140 || r.width > 820 || r.height < 34 || r.height > 260) return;
          const txt = (el.innerText || '').trim();
          if (txt.length < 14 || txt.length > 420) return;
          if (!/(?:stardust|dust|polvo|星尘|✦|✧|✨|⭐|🌟)/i.test(txt)) return;
          const childDust = [...el.children].filter((ch) => /(?:stardust|dust|polvo|星尘|✦|✧|✨|⭐|🌟)/i.test(ch.innerText || '')).length;
          if (childDust >= 2) return;
          addCand(el);
        });
      } catch {}
    }
    return candidates;
  }

  function findAchTabsDOM(root = null) {
    const scope = root || findAchContainer();
    if (!scope) return [];
    const scopeRect = scope.getBoundingClientRect();
    const DANGER_BTN = /back|close|exit|menu|home|play|start|league|lab|shop|settings|profile|dex|claim|collect|reset|clear|cancel|reclamar|volver|cerrar|salir|menú|返回|关闭|主菜单|领取|[←→✕×✖]/i;
    const DANGER_CLS = /close|back|exit|claim|play|start|cancel|leave|dismiss/;
    // Group candidate tab buttons by parentElement and pick ONLY the single cleanest horizontal tab bar inside scope
    const byParent = new Map();
    try {
      scope.querySelectorAll('button, [role="tab"]').forEach((el) => {
        if (!el.offsetParent || el.disabled || el.closest('#pb-bot, #pb-league')) return;
        const cls = String(el.className || '').toLowerCase();
        if (DANGER_CLS.test(cls)) return;
        const r = el.getBoundingClientRect();
        // Category tabs sit in the upper half of the Achievements panel and have modest pill/tab dimensions
        if (r.width < 28 || r.width > 190 || r.height < 18 || r.height > 48) return;
        if (r.top > scopeRect.top + Math.min(260, scopeRect.height * 0.45)) return;
        const t = (el.innerText || '').trim();
        if (!t || t.length < 2 || t.length > 24 || !/[a-zA-Z\u00C0-\u024F\u4E00-\u9FFF]/.test(t)) return;
        if (DANGER_BTN.test(t)) return;
        const p = el.parentElement;
        if (!p) return;
        if (!byParent.has(p)) byParent.set(p, []);
        byParent.get(p).push(el);
      });
    } catch {}
    let bestBar = [];
    for (const group of byParent.values()) {
      if (group.length < 2 || group.length > 14) continue;
      // Verify it's a horizontal tab strip (or compact wrapping chip strip) and NOT a vertical list of cards
      const ys = group.map((g) => Math.round(g.getBoundingClientRect().top / 16));
      const uniqueRows = new Set(ys).size;
      if (uniqueRows > 2) continue;
      if (group.length > bestBar.length) bestBar = group;
    }
    return bestBar;
  }

  function findAchScroller(root) {
    if (!root) return null;
    let best = null, bestOverflow = 0;
    try {
      const all = [root, ...root.querySelectorAll('div, ul, section')];
      for (const el of all) {
        if (!el.offsetParent || el.closest('#pb-bot, #pb-league')) continue;
        const ov = el.scrollHeight - el.clientHeight;
        if (ov > 30 && el.clientHeight >= 140 && ov > bestOverflow) { bestOverflow = ov; best = el; }
      }
    } catch {}
    return best;
  }

  function harvestAchDOM(cache) {
    let hits = 0;
    const candidates = findAchCardsDOM();
    const dustTextRe = /(?:\+\s*(\d[\d,]*)\s*(?:stardust|dust|polvo|星尘|✦|✧|✨|⭐|🌟|★))|(?:(\d[\d,]*)\s*(?:stardust|dust|polvo|星尘|✦|✧|✨|⭐|🌟|★))|(?:(?:stardust|dust|polvo|星尘|✦|✧|✨|⭐|🌟|★)\s*\+?\s*(\d[\d,]*))/i;
    for (const el of candidates) {
      const txt = (el.innerText || '').trim();
      const lines = txt.split(/\n/).map((l) => l.trim()).filter(Boolean);
      if (lines.length < 2) continue;
      // Extract Stardust reward: (1) explicit dust/icon text, (2) reward badge element, (3) standalone "+NNN" line
      let dust = 0;
      const dm = dustTextRe.exec(txt);
      if (dm) dust = +(dm[1] || dm[2] || dm[3] || '0').replace(/,/g, '');
      if (!dust) {
        const rewEl = el.querySelector('[class*="rew"], [class*="dust"], [class*="prize"], [class*="pts"], [class*="val"]');
        const rm = rewEl && /\+?\s*(\d[\d,]*)/.exec(rewEl.innerText || '');
        if (rm) dust = +rm[1].replace(/,/g, '');
      }
      if (!dust) {
        for (const l of lines) {
          const pm2 = /^\+\s*(\d[\d,]*)$/.exec(l);
          if (pm2) { dust = +pm2[1].replace(/,/g, ''); break; }
        }
      }
      if (dust > 500000) dust = 0;
      const cls = String(el.className || '').toLowerCase();
      const claimBtn = [...el.querySelectorAll('button')].find(isRealClaimBtn);
      const claimable = !!claimBtn;
      const claimed = /\bclaimed\b/.test(cls) || /\bclaimed\b|reclamado|已领取/i.test(txt);
      const done = claimed || claimable || /\bdone\b|\bcomplete|\bunlocked\b/.test(cls) || /completed|completado|已完成|✓|✔/i.test(txt);
      const pm = /(\d[\d,]*)\s*\/\s*(\d[\d,]*)/.exec(txt);
      const cur = pm ? +pm[1].replace(/,/g, '') : undefined;
      const max = pm ? +pm[2].replace(/,/g, '') : undefined;
      const title = (el.querySelector('h3, h4, b, strong, [class*="title"], [class*="name"]')?.innerText || lines[0] || '').replace(/[✓✔🔒✨★☆⭐🌟✦✧]/g, '').trim();
      if (!title || title.length < 2 || title.length > 64 || LEAGUE_UI_SKIP.test(title)) continue;
      const desc = lines.filter((l) => l !== title && !/^\+?\d[\d,]*\s*(stardust|dust|polvo|星尘|✦|✧|✨|⭐|🌟|★)?$/i.test(l) && !/^(claim|claimed|done|completed)$/i.test(l) && !/^\d[\d,]*\s*\/\s*\d[\d,]*$/.test(l)).join(' · ').slice(0, 220);
      if (!dust && !desc && !max) continue;
      if (upsertAch(cache, { id: el.dataset?.id || title, name: title, desc, dust: dust || undefined, cur, max, done, claimed, claimable })) hits++;
    }
    return hits;
  }

  function analyzeAchievements(cache, leagueData) {
    const all = Object.values(cache.achs || {});
    const ownedSet = new Set((leagueData?.owned || []).map((m) => normId(m.id || m.name)));
    const mutedSet = new Set(Array.isArray(cfg.mutedAchs) ? cfg.mutedAchs : []);
    const skipOneRun = !!cfg.dustSkipOneRun;
    const strat = cfg.dustStrategy || 'value';
    const forcedMap = (cfg.runMapMode === 'specific' && cfg.runMapName) ? String(cfg.runMapName).trim() : '';
    const forcedMapK = forcedMap ? normId(forcedMap) : '';

    const achCIdx = leagueData?.cIdx || buildChallengeIndex(leagueData?.allMons || []);
    const items = all.map((a) => {
      const key = normId(a.id || a.name);
      const fakeMon = { id: a.id, name: a.name, reqText: `${a.name} ${a.desc || ''}`, types: [] };
      const p = parseChallenge(fakeMon, leagueData?.allMons || [], achCIdx);
      const missingPartners = p.reqPartners.filter((pk) => !ownedSet.has(pk));
      const pct = a.done || a.claimed ? 1 : (a.max > 0 ? Math.min(1, (a.cur || 0) / a.max) : 0);
      const status = a.claimed ? 'claimed' : (a.claimable || (a.done && !a.claimed)) ? 'claimable' : missingPartners.length ? 'blocked' : 'doable';
      const muted = mutedSet.has(key);
      const baseDust = a.dust || 100;
      const achMapK = normId(p.reqMap || '');
      const mapAdj = forcedMapK ? (achMapK === forcedMapK ? 260 : (achMapK ? -900 : 0)) : 0;
      const valueScore = Math.round(baseDust * (1 + pct * 1.6) * (status === 'blocked' ? 0.15 : 1) + (p.oneRun ? 0 : 15) + mapAdj);
      let bestMon = null, bestPts = 0;
      for (const avail of (leagueData?.owned || [])) {
        const f = leagueData.monFit(avail, { p, mon: fakeMon });
        if (f.pts > bestPts) { bestPts = f.pts; bestMon = avail; }
      }
      return { ach: a, key, p, missingPartners, pct, status, valueScore, bestMon, muted };
    });

    const claimable = items.filter((x) => x.status === 'claimable').sort((a, b) => (b.ach.dust || 0) - (a.ach.dust || 0));
    const mutedItems = items.filter((x) => x.muted && x.status !== 'claimed').sort((a, b) => (b.ach.dust || 0) - (a.ach.dust || 0));
    const incomplete = items.filter((x) => !x.muted && (x.status === 'doable' || x.status === 'blocked'));
    const rawDoable = items.filter((x) => !x.muted && x.status === 'doable' && !(skipOneRun && x.p.oneRun) && !(forcedMapK && x.p.reqMap && normId(x.p.reqMap) !== forcedMapK));

    const byValue = [...rawDoable].sort((a, b) => (b.valueScore - a.valueScore) || ((b.ach.dust || 0) - (a.ach.dust || 0)));
    const byDust = [...rawDoable].sort((a, b) => ((b.ach.dust || 0) - (a.ach.dust || 0)) || (b.pct - a.pct));
    const byProg = [...rawDoable].sort((a, b) => (b.pct - a.pct) || ((b.ach.dust || 0) - (a.ach.dust || 0)));

    // Best single-run compatible Stardust cluster per unlocked Pokémon (no conflicting maps/diffs + optional League double-dip bonus!)
    const dustRuns = (leagueData?.owned || []).map((avail) => {
      const ak = normId(avail.id || avail.name);
      const allCompat = [];
      for (const it of rawDoable) {
        const f = leagueData.monFit(avail, { p: it.p, mon: { id: it.ach.id, name: it.ach.name, reqText: it.ach.desc } });
        if (f.pts > 0) allCompat.push({ it, pts: f.pts + it.valueScore });
      }
      allCompat.sort((a, b) => b.pts - a.pts);
      const cons = forcedMap ? [{ map: forcedMap, diff: '' }] : [{ map: '', diff: '' }];
      const seenC = new Set([`${forcedMapK}|`]);
      for (const x of allCompat) {
        const mk = forcedMapK || normId(x.it.p.reqMap || ''), dk = x.it.p.reqDiff || '';
        const ck = `${mk}|${dk}`;
        if (!seenC.has(ck)) { seenC.add(ck); cons.push({ map: forcedMap || x.it.p.reqMap || '', diff: dk }); }
      }
      let bestPool = allCompat, bestDust = 0, bestVal = -1, bestMap = '', bestDiff = '', bestShared = [];
      for (const con of cons) {
        const pool = allCompat.filter((x) => {
          const m = x.it.p.reqMap || '', d = x.it.p.reqDiff || '';
          if (m && con.map && normId(m) !== normId(con.map)) return false;
          if (m && !con.map) return false;
          if (d && con.diff && d !== con.diff) return false;
          if (d && !con.diff) return false;
          return true;
        });
        if (!pool.length) continue;
        const sigCnt = new Map();
        const sigLbl = {};
        let tDust = 0, tVal = 0;
        for (const x of pool) {
          tDust += (x.it.ach.dust || 0);
          tVal += x.it.valueScore;
          for (const s of (x.it.p.sigs || [])) {
            sigCnt.set(s, (sigCnt.get(s) || 0) + 1);
            if (!sigLbl[s]) sigLbl[s] = x.it.p.sigLabels?.[s] || s;
          }
        }
        const shared = [...sigCnt.entries()].filter(([, c]) => c >= 2).sort((a, b) => b[1] - a[1]).map(([s, c]) => `${sigLbl[s] || s} (${c}×)`);
        tVal += shared.length * 40;
        if (tVal > bestVal || (tVal === bestVal && tDust > bestDust)) {
          bestVal = tVal; bestDust = tDust; bestPool = pool;
          bestMap = con.map || pool.find((x) => x.it.p.reqMap)?.it.p.reqMap || '';
          bestDiff = con.diff || pool.find((x) => x.it.p.reqDiff)?.it.p.reqDiff || '';
          bestShared = shared;
        }
      }
      // Optional Dust <-> League double-dip: count compatible League unlocks advanced in the same run!
      let bonusLeague = null;
      if (cfg.leagueDustCombo && leagueData?.doable?.length) {
        const lHits = [];
        for (const ch of leagueData.doable) {
          if (ch.p.reqMap && bestMap && normId(ch.p.reqMap) !== normId(bestMap)) continue;
          if (ch.p.reqDiff && bestDiff && ch.p.reqDiff !== bestDiff) continue;
          const lf = leagueData.monFit(avail, ch);
          if (lf.pts >= 15) lHits.push(ch.mon.name);
        }
        if (lHits.length) {
          bonusLeague = { count: lHits.length, names: lHits.slice(0, 3) };
          bestVal += Math.min(240, lHits.length * 45);
        }
      }
      const bReady = leagueData?.cross?.monReadiness?.get(ak) || null;
      if (bReady?.complete) bestVal += 35;
      return { mon: avail, key: ak, matched: bestPool, totalDust: bestDust, totalVal: bestVal, bestMap, bestDiff, sharedCriteria: bestShared, bonusLeague, buildInfo: bReady };
    }).filter((r) => r.matched.length > 0).sort((a, b) => (b.totalVal - a.totalVal) || (b.totalDust - a.totalDust));

    // Order `doable` by active dustStrategy so Auto-Run (#1) respects the user's chosen Dust Focus!
    let doable = byValue;
    if (strat === 'dust') doable = byDust;
    else if (strat === 'progress') doable = byProg;
    else if (strat === 'combo' && dustRuns[0]?.matched[0]?.it) {
      const topComboIt = dustRuns[0].matched[0].it;
      doable = [topComboIt, ...byValue.filter((x) => x.key !== topComboIt.key)];
    }

    // Build Top 3 distinct Stardust Grind Choices (#1 matches active dustStrategy; #2 & #3 offer complementary angles!)
    const choices = [];
    const seenKeys = new Set();
    const pushAchChoice = (it, reasonTag) => {
      if (!it || choices.length >= 3 || seenKeys.has(it.key)) return;
      seenKeys.add(it.key);
      const pMon = it.bestMon?.name || dustRuns[0]?.mon?.name || 'Any partner';
      const dr = dustRuns.find((r) => r.mon.name === pMon);
      const lBonus = cfg.leagueDustCombo && dr?.bonusLeague ? dr.bonusLeague : null;
      choices.push({
        item: it,
        key: it.key,
        title: it.ach.name,
        sub: (it.ach.desc || 'Complete achievement for Stardust') + (lBonus ? ` · 🏆 Also advances: ${lBonus.names.slice(0, 2).join(', ')}` : ''),
        playMon: pMon,
        dust: it.ach.dust || 0,
        pct: it.pct,
        ach: it.ach,
        reason: reasonTag,
        tags: [reasonTag, ...(lBonus ? [`🏆 +${lBonus.count} League`] : []), ...(dr?.buildInfo?.complete ? ['🔧 Build ✓'] : []), ...(it.p.oneRun ? ['One-Run'] : []), ...(it.p.reqMap ? [it.p.reqMap] : []), ...(it.p.reqDiff ? [it.p.reqDiff] : [])],
      });
    };
    const pushComboChoice = (runObj, reasonTag) => {
      if (!runObj?.matched?.length || choices.length >= 3) return;
      const primary = runObj.matched[0].it;
      const sig = `combo::${normId(runObj.mon.name)}`;
      if (seenKeys.has(sig)) return;
      seenKeys.add(sig);
      if (!seenKeys.has(primary.key)) seenKeys.add(primary.key);
      const topNames = runObj.matched.slice(0, 3).map((x) => x.it.ach.name).join(', ');
      const lBonus = cfg.leagueDustCombo && runObj.bonusLeague ? runObj.bonusLeague : null;
      choices.push({
        item: primary,
        key: primary.key,
        title: `${runObj.mon.name} (${runObj.matched.length} Ach. Combo)`,
        sub: `Stacks: ${topNames}${runObj.matched.length > 3 ? ` +${runObj.matched.length - 3}` : ''}${lBonus ? ` · 🏆 +${lBonus.count} League (${lBonus.names[0]})` : ''}`,
        playMon: runObj.mon.name,
        dust: runObj.totalDust || primary.ach.dust || 0,
        pct: primary.pct,
        ach: primary.ach,
        reason: reasonTag,
        isCombo: true,
        tags: [reasonTag, `${runObj.matched.length} stacked`, ...(runObj.bestMap ? [runObj.bestMap] : []), ...(runObj.bestDiff ? [runObj.bestDiff] : []), ...(lBonus ? [`🏆 +${lBonus.count} League`] : []), ...(runObj.sharedCriteria?.slice(0, 1) || [])],
      });
    };

    if (strat === 'dust') {
      pushAchChoice(byDust[0], 'Most Dust');
      pushAchChoice(byProg.find((x) => x.pct > 0) || byValue[0], 'Almost Done');
      pushComboChoice(dustRuns[0], 'Partner Combo');
    } else if (strat === 'progress') {
      pushAchChoice(byProg[0], 'Closest Done');
      pushAchChoice(byDust[0], 'Most Dust');
      pushComboChoice(dustRuns[0], 'Partner Combo');
    } else if (strat === 'combo') {
      pushComboChoice(dustRuns[0], 'Best Combo');
      pushAchChoice(byValue[0], 'Best Value');
      pushAchChoice(byDust[0], 'Most Dust');
    } else {
      pushAchChoice(byValue[0], 'Best Value');
      pushAchChoice(byDust[0], 'Most Dust');
      const near = byProg.find((x) => x.pct >= 0.25 && !seenKeys.has(x.key));
      if (near) pushAchChoice(near, `${Math.round(near.pct * 100)}% Done`);
      else pushComboChoice(dustRuns[0], 'Partner Combo');
    }
    // Fill any remaining choice slots with next best doable achievements
    for (const it of byValue) {
      if (choices.length >= 3) break;
      pushAchChoice(it, 'Alt Pick');
    }

    const totalAvailDust = incomplete.reduce((s, x) => s + (x.ach.dust || 0), 0);
    const totalClaimDust = claimable.reduce((s, x) => s + (x.ach.dust || 0), 0);
    return { all, items, claimable, incomplete, doable, mutedItems, choices, totalAvailDust, totalClaimDust, dustRuns };
  }

  // ==================== Lab Upgrader & Builds Screen Scanners (Zero Hardcoding) ====================
  function upsertLab(cache, patch) {
    if (!cache.lab) cache.lab = {};
    const k = normId(patch.id || patch.name);
    if (!k || k.length < 2 || k.length > 48) return false;
    const existed = !!cache.lab[k];
    const prev = cache.lab[k] || { id: k, name: titleCase(patch.name || patch.id), desc: '', level: 0, maxLevel: 0, cost: 0, maxed: false, locked: false, affordable: false };
    const next = { ...prev };
    let diff = !existed;
    if (patch.name && (!prev.name || patch.name.length > prev.name.length)) { if (next.name !== patch.name) { next.name = patch.name; diff = true; } }
    if (patch.desc && patch.desc.length > (prev.desc || '').length) { next.desc = patch.desc; diff = true; }
    if (Number.isFinite(patch.level) && patch.level >= 0 && next.level !== patch.level) { next.level = patch.level; diff = true; }
    if (Number.isFinite(patch.maxLevel) && patch.maxLevel > 0 && next.maxLevel !== patch.maxLevel) { next.maxLevel = patch.maxLevel; diff = true; }
    if (Number.isFinite(patch.cost) && patch.cost >= 0 && next.cost !== patch.cost) { next.cost = patch.cost; diff = true; }
    if (patch.maxed != null && next.maxed !== !!patch.maxed) { next.maxed = !!patch.maxed; diff = true; }
    if (patch.locked != null && next.locked !== !!patch.locked) { next.locked = !!patch.locked; diff = true; }
    if (patch.affordable != null && next.affordable !== !!patch.affordable) { next.affordable = !!patch.affordable; diff = true; }
    if (diff) { cache.lab[k] = next; cache.__rev = (cache.__rev || 0) + 1; }
    return diff;
  }

  function planKeySlug(s) {
    return String(s || '').toLowerCase().replace(/[^\p{L}\p{N}:]+/gu, '');
  }

  function upsertBuild(cache, patch) {
    if (!cache.builds) cache.builds = {};
    const pRawName = String(patch.partner || '').trim();
    const bRawName = String(patch.name || '').trim();
    if (COPYING_SKIP_RE.test(bRawName) || COPYING_SKIP_RE.test(pRawName) || NON_MON_PARTNER_RE.test(pRawName)) return false;
    if (!pRawName && !patch.partnerKey && /^(?:selected\s*plan|active\s*build\s*plan)$/i.test(bRawName)) return false;
    const pKey = normId(patch.partnerKey || patch.partner || '');
    if (pKey && NON_MON_PARTNER_RE.test(pKey)) return false;
    const rawId = String(patch.id || patch.name || '').trim();
    const baseK = planKeySlug(rawId);
    if (!baseK || baseK.length < 1 || baseK.length > 72) return false;
    const k = pKey && !baseK.includes('::') ? `${pKey}::${baseK}` : baseK;
    const existed = !!cache.builds[k];
    const prev = cache.builds[k] || { id: k, name: patch.name || titleCase(baseK.split('::').pop() || baseK), partner: patch.partner || (pKey ? titleCase(pKey) : ''), partnerKey: pKey, partnerIcon: '', startingAttack: '', warnings: [], counts: {}, selected: false, items: [] };
    const next = { ...prev, id: k, warnings: Array.isArray(prev.warnings) ? [...prev.warnings] : [], counts: { ...(prev.counts || {}) }, items: Array.isArray(prev.items) ? prev.items.map((x) => ({ ...x })) : [] };
    let diff = !existed;
    if (patch.name && (!prev.name || patch.name.length > prev.name.length)) { if (next.name !== patch.name) { next.name = patch.name; diff = true; } }
    if (patch.partner && next.partner !== patch.partner) { next.partner = patch.partner; diff = true; }
    if (pKey && next.partnerKey !== pKey) { next.partnerKey = pKey; diff = true; }
    if (patch.partnerIcon && next.partnerIcon !== patch.partnerIcon) { next.partnerIcon = patch.partnerIcon; diff = true; }
    if (patch.startingAttack && next.startingAttack !== patch.startingAttack) { next.startingAttack = patch.startingAttack; diff = true; }
    if (Array.isArray(patch.warnings) && patch.warnings.length) {
      const seenW = new Set();
      const mergedW = [...(patch.replaceWarnings ? [] : next.warnings), ...patch.warnings]
        .map((w) => String(w || '').replace(/\s+/g, ' ').trim())
        .filter((w) => { const lw = w.toLowerCase(); if (!w || seenW.has(lw)) return false; seenW.add(lw); return true; });
      if (JSON.stringify(mergedW) !== JSON.stringify(next.warnings)) { next.warnings = mergedW; diff = true; }
    } else if (patch.replaceWarnings && next.warnings.length) {
      next.warnings = []; diff = true;
    }
    if (patch.counts && typeof patch.counts === 'object') {
      for (const [ck, cv] of Object.entries(patch.counts)) {
        if (cv && next.counts[ck] !== cv) { next.counts[ck] = cv; diff = true; }
      }
    }
    if (patch.selected === true) {
      if (!next.selected) { next.selected = true; diff = true; }
      if (next.partnerKey) {
        for (const [ok, ob] of Object.entries(cache.builds)) {
          if (ok !== k && (ob.partnerKey || normId(ob.partner || '')) === next.partnerKey && ob.selected) {
            ob.selected = false; diff = true;
          }
        }
      }
    } else if (patch.selected === false && !existed) {
      next.selected = false;
    }
    if (Array.isArray(patch.items) && (patch.items.length || patch.replaceItems)) {
      const merged = dedupeBuildItems(patch.replaceItems ? patch.items : [...next.items, ...patch.items]);
      if (JSON.stringify(merged) !== JSON.stringify(next.items) || patch.replaceItems) {
        next.items = merged;
        diff = true;
      }
    }
    if (diff) { cache.builds[k] = next; cache.__rev = (cache.__rev || 0) + 1; }
    return diff;
  }

  // Cross-link a scanned Build Plan's missing/locked items against League (locked Pokémon teachers/partners) & Lab (buyable upgrades)
  function analyzeBuildBlockers(build, cache, leagueData) {
    const items = dedupeBuildItems(build?.items);
    const missing = items.filter((it) => !it.owned || it.locked);
    const leagueBlockersMap = new Map();
    const labBlockers = [];
    const otherMissing = [];
    const allMons = leagueData?.allMons || [];
    const byMonKey = leagueData?.byKey || new Map();

    const addLeagueBlocker = (monObj, itemName, reason) => {
      if (!monObj) return;
      const mk = normId(monObj.id || monObj.name);
      if (!mk) return;
      if (!leagueBlockersMap.has(mk)) {
        leagueBlockersMap.set(mk, { key: mk, name: monObj.name || titleCase(mk), unlocked: !!monObj.unlocked, eligible: !!monObj.eligible, items: [], reason: reason || '' });
      }
      const ent = leagueBlockersMap.get(mk);
      if (itemName && !ent.items.includes(itemName)) ent.items.push(itemName);
      if (reason && !ent.reason) ent.reason = reason;
    };

    // Check if the build's own Pokémon is still locked in League
    const partnerK = normId(build?.partnerKey || build?.partner || '');
    const partnerEntry = partnerK ? byMonKey.get(partnerK) : null;
    if (partnerEntry && !partnerEntry.mon.unlocked) {
      addLeagueBlocker(partnerEntry.mon, build.partner || partnerEntry.mon.name, `${partnerEntry.mon.name} isn't unlocked in your League yet.`);
    }

    const matchMonInText = (text) => {
      if (!text) return null;
      // Direct "Taught by <Mon>" / "<Mon>, who isn't in your League" extraction first
      const m1 = /(?:taught\s+by|from|requires|needs)\s+([A-Z][A-Za-z0-9'. -]{1,22}?)(?:,|\s+who\b|\s+isn'?t\b|\s+not\b|\.|$)/i.exec(text);
      if (m1) {
        const hit = byMonKey.get(normId(m1[1]));
        if (hit) return hit.mon;
      }
      const low = text.toLowerCase();
      for (const m of allMons) {
        if (m.unlocked || !m.name || m.name.length < 3) continue;
        const esc = m.name.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        if (new RegExp(`(?:^|[^a-z0-9])${esc}(?:$|[^a-z0-9])`, 'i').test(low)) return m;
      }
      return null;
    };

    // Inspect build warnings for locked League Pokémon (even if not attached to a specific item yet)
    for (const w of (build?.warnings || [])) {
      const m = matchMonInText(w);
      if (m && !m.unlocked) addLeagueBlocker(m, '', w);
    }

    // Classify every missing item into League-locked, Lab-buyable, or other
    for (const it of missing) {
      const monBlocker = matchMonInText(it.warnReason || '');
      if (monBlocker && !monBlocker.unlocked) {
        addLeagueBlocker(monBlocker, it.name, it.warnReason);
        continue;
      }
      const labIt = cache?.lab?.[it.key] || Object.values(cache?.lab || {}).find((l) => {
        const lk = normId(l.id || l.name);
        return lk && (lk === it.key || (lk.length >= 4 && it.key.length >= 4 && (lk.includes(it.key) || it.key.includes(lk))));
      }) || null;
      const cost = labIt?.cost || it.cost || 0;
      if ((labIt && !labIt.maxed) || cost > 0 || /\blab\b/i.test(it.warnReason || '')) {
        labBlockers.push({ item: it, labEntry: labIt, cost, affordable: !!labIt?.affordable });
      } else {
        otherMissing.push(it);
      }
    }

    const leagueBlockers = [...leagueBlockersMap.values()].filter((b) => !b.unlocked);
    const totalLabDust = labBlockers.reduce((s, x) => s + (x.cost || 0), 0);
    return { items, missing, leagueBlockers, labBlockers, otherMissing, totalLabDust };
  }

  // Read live Stardust balance dynamically from save data, run.meta, or visible menu HUD (zero hardcoding)
  function readCurrentStardust() {
    let best = -1;
    const scanDustObj = (obj, depth = 0) => {
      if (!obj || typeof obj !== 'object' || depth > 4) return;
      for (const [k, v] of Object.entries(obj)) {
        if (v == null) continue;
        const kl = k.toLowerCase();
        if (/^(?:stardust|dust|star_dust|polvo)$/.test(kl) && typeof v === 'number' && Number.isFinite(v) && v >= 0) {
          best = Math.max(best, Math.floor(v));
        } else if (typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length <= 80) {
          scanDustObj(v, depth + 1);
        }
      }
    };
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key || /^(pbBot\.|pbg\.|pb\.runauto\.)/i.test(key)) continue;
        const raw = localStorage.getItem(key);
        if (!raw || raw.length > 300000 || raw[0] !== '{') continue;
        try { scanDustObj(JSON.parse(raw), 0); } catch {}
      }
    } catch {}
    try { if (state.run?.meta) scanDustObj(state.run.meta, 0); } catch {}
    if (best < 0) {
      try {
        const nodes = document.querySelectorAll('[class*="dust" i], [class*="stardust" i], [class*="currency" i]');
        for (const n of nodes) {
          if (!n.offsetParent || n.closest('#pb-bot, #pb-league')) continue;
          const t = (n.innerText || '').trim();
          if (t.length > 36) continue;
          const m = /(\d[\d,]*)/.exec(t);
          if (m) {
            const val = parseInt(m[1].replace(/,/g, ''), 10);
            if (Number.isFinite(val) && val >= 0) best = Math.max(best, val);
          }
        }
      } catch {}
    }
    return best;
  }

  // Build unified cross-tab index connecting Builds <-> League <-> Lab:
  // - monReadiness: per-Pokémon scanned build completeness (used for Play Pokémon tie-breaking + quick Build jump)
  // - teacherDemand: locked League Pokémon needed as move/fusion teachers by your scanned Builds
  // - labUsage: Lab upgrades referenced by missing items across ALL scanned Builds
  function buildCrossIndex(cache, leagueData) {
    const monReadiness = new Map();
    const teacherDemand = new Map();
    const labUsage = new Map();
    const builds = Object.values(cache?.builds || {});
    const labEntries = Object.values(cache?.lab || {});
    for (const b of builds) {
      if (!b) continue;
      const pk = normId(b.partnerKey || b.partner || '');
      const items = dedupeBuildItems(b.items);
      const missing = items.filter((it) => !it.owned || it.locked);
      const pct = items.length ? Math.round(((items.length - missing.length) / items.length) * 100) : 0;
      if (pk) {
        const prev = monReadiness.get(pk);
        if (!prev || b.selected || pct > prev.pct) {
          monReadiness.set(pk, {
            key: pk,
            name: b.partner || leagueData?.byKey?.get(pk)?.mon?.name || titleCase(pk),
            planId: b.id,
            planName: b.name || 'Plan',
            hasBuild: true,
            complete: items.length > 0 && missing.length === 0,
            pct,
            missingCount: missing.length,
            totalItems: items.length,
            icon: b.partnerIcon || '',
          });
        }
      }
      const blk = analyzeBuildBlockers(b, cache, leagueData);
      for (const lb of blk.leagueBlockers) {
        if (!teacherDemand.has(lb.key)) teacherDemand.set(lb.key, { key: lb.key, name: lb.name, usedBy: [], items: [] });
        const td = teacherDemand.get(lb.key);
        const ownerName = b.partner || titleCase(pk) || b.name;
        if (ownerName && !td.usedBy.includes(ownerName)) td.usedBy.push(ownerName);
        for (const itNm of lb.items) { if (itNm && !td.items.includes(itNm)) td.items.push(itNm); }
      }
      for (const lbb of blk.labBlockers) {
        const lk = normId(lbb.labEntry?.id || lbb.labEntry?.name || lbb.item.key || lbb.item.name);
        if (!lk) continue;
        if (!labUsage.has(lk)) labUsage.set(lk, []);
        const list = labUsage.get(lk);
        const ownerName = b.partner || titleCase(pk) || b.name;
        if (!list.some((x) => x.monKey === pk && x.itemName === lbb.item.name)) {
          list.push({ monKey: pk, monName: ownerName, planId: b.id, planName: b.name, itemName: lbb.item.name });
        }
      }
      // Also match missing items against any scanned Lab entry key by substring so Lab cards link back to Builds
      for (const it of missing) {
        for (const lu of labEntries) {
          const lk = normId(lu.id || lu.name);
          if (!lk || !it.key) continue;
          if (lk === it.key || (lk.length >= 4 && it.key.length >= 4 && (lk.includes(it.key) || it.key.includes(lk)))) {
            if (!labUsage.has(lk)) labUsage.set(lk, []);
            const list = labUsage.get(lk);
            const ownerName = b.partner || titleCase(pk) || b.name;
            if (!list.some((x) => x.monKey === pk && x.itemName === it.name)) {
              list.push({ monKey: pk, monName: ownerName, planId: b.id, planName: b.name, itemName: it.name });
            }
          }
        }
      }
    }
    return { monReadiness, teacherDemand, labUsage };
  }

  // Immediately reflect newly unlocked League Pokémon or newly purchased/maxed Lab upgrades inside cached Builds (no full rescan required!)
  function syncBuildsWithProgress(cache, leagueData = null) {
    if (!cache?.builds) return 0;
    const ownedNames = new Set();
    const ownedKeys = new Set();
    for (const m of Object.values(cache.mons || {})) {
      if (m?.unlocked) {
        const k = normId(m.id || m.name);
        if (k) ownedKeys.add(k);
        if (m.name) ownedNames.add(m.name.toLowerCase());
      }
    }
    const ownedLabKeys = new Set();
    for (const l of Object.values(cache.lab || {})) {
      if (l && (l.maxed || (l.level || 0) > 0)) {
        const lk = normId(l.id || l.name);
        if (lk) ownedLabKeys.add(lk);
      }
    }
    let updated = 0;
    for (const b of Object.values(cache.builds)) {
      if (!b || !Array.isArray(b.items)) continue;
      for (const it of b.items) {
        if (it.owned && !it.locked) continue;
        // 1) Resolved because teacher Pokémon is now unlocked in League?
        const wr = String(it.warnReason || '');
        const tm = /(?:taught\s+by|from|requires|needs)\s+([A-Z][A-Za-z0-9'. -]{1,22}?)(?:,|\s+who\b|\s+isn'?t\b|\s+not\b|\.|$)/i.exec(wr);
        if (tm && ownedKeys.has(normId(tm[1]))) {
          it.owned = true; it.locked = false; it.warnReason = '';
          updated++;
          continue;
        }
        // 2) Resolved because matching Lab upgrade is now owned/maxed?
        if (it.key && [...ownedLabKeys].some((lk) => lk === it.key || (lk.length >= 4 && it.key.length >= 4 && (lk.includes(it.key) || it.key.includes(lk))))) {
          it.owned = true; it.locked = false; it.warnReason = '';
          updated++;
        }
      }
      if (Array.isArray(b.warnings) && b.warnings.length && ownedKeys.size) {
        const before = b.warnings.length;
        b.warnings = b.warnings.filter((w) => {
          const tm = /(?:taught\s+by|from|requires|needs)\s+([A-Z][A-Za-z0-9'. -]{1,22}?)(?:,|\s+who\b|\s+isn'?t\b|\s+not\b|\.|$)/i.exec(w);
          return !(tm && ownedKeys.has(normId(tm[1])));
        });
        if (b.warnings.length !== before) updated++;
      }
    }
    return updated;
  }

  // Resolve active Target Build from (cfg.targetBuildMon, cfg.targetBuildPlan):
  // - targetBuildMon === '' -> Auto-uses current Auto-Run / tuned / last-run Pokémon
  // - targetBuildPlan === '' -> Uses that Pokémon's in-game Selected Plan
  function resolveTargetBuild(cache) {
    const allBuilds = Object.values(cache.builds || {});
    const byMon = (mk) => allBuilds.filter((b) => (b.partnerKey || normId(b.partner || '')) === mk);
    const isAutoMon = !cfg.targetBuildMon;
    let monKey = normId(cfg.targetBuildMon || '');
    if (!monKey) {
      const cands = [
        normId(state.autoPlanTarget?.partner || ''),
        normId(cfg.leagueTarget?.partner || ''),
        normId(state.lastBuild?.species || ''),
      ].filter(Boolean);
      monKey = cands.find((ck) => byMon(ck).length > 0) || cands[0] || '';
      if (!monKey) {
        const selB = allBuilds.find((b) => b.selected) || (cfg.targetBuild ? cache.builds?.[cfg.targetBuild] : null) || allBuilds[0];
        monKey = selB ? (selB.partnerKey || normId(selB.partner || '')) : '';
      }
    }
    const plansForMon = monKey ? byMon(monKey) : allBuilds;
    const usingSelected = !cfg.targetBuildPlan;
    let build = null;
    if (cfg.targetBuildPlan && cache.builds?.[cfg.targetBuildPlan]) {
      const b = cache.builds[cfg.targetBuildPlan];
      if (!monKey || (b.partnerKey || normId(b.partner || '')) === monKey) build = b;
    }
    if (!build && plansForMon.length) {
      build = plansForMon.find((b) => b.selected)
        || [...plansForMon].sort((a, b) => (b.items?.length || 0) - (a.items?.length || 0))[0];
    }
    if (!build && !cfg.targetBuildMon && cfg.targetBuild && cache.builds?.[cfg.targetBuild]) {
      build = cache.builds[cfg.targetBuild];
    }
    const monName = (monKey && (cache.mons?.[monKey]?.name || plansForMon[0]?.partner || titleCase(monKey))) || build?.partner || '';
    return { monKey, monName, build, plansForMon, usingSelected, isAutoMon };
  }

  // Strict click-safety blocklists for Builds scanning:
  // HARD_DENY blocks game modes (Training Grounds), Rental/Community tabs, and other screens on ANY element.
  // CLICK_DENY additionally blocks standalone action buttons (Delete, New, Save, Copy, Back, etc.) — never used to reject a full Pokémon card that merely contains a small inner icon button.
  const BUILD_HARD_DENY_RE = /training\s*grounds?|practice|sandbox|test\s*build|try\s*build|trial|tutorial|rental|rentals?|community|popular|shared|featured|top\s*builds?|browse|public|alquiler|租借|推荐|classic|ranked|co-?op|duel|endless|boss\s*rush|achievements?|the\s*league|settings|credits|discord/i;
  const BUILD_CLICK_DENY_RE = /training|grounds|practice|sandbox|test\s*build|try\s*build|trial|tutorial|rental|rentals?|community|popular|shared|featured|top\s*builds?|browse|public|alquiler|租借|推荐|play|start|launch|battle|fight|classic|ranked|co-?op|duel|endless|arena|boss\s*rush|tier|season|leaderboard|settings|options|audio|credits|discord|wiki|guide|support|donate|shop|store|lab|laboratory|achievements?|league|archive|codex|dex|pokedex|back|close|exit|menu|home|delete|remove|reset|clear|save|new|create|add|import|export|copy|paste|share|duplicate|rename|edit|cancel|buy|unlock|claim|confirm|apply|equip\s*all|unequip|auto|random|filter|sort|search|volver|cerrar|borrar|entrenamiento|训练场|训练|返回|关闭|删除|[←→✕×✖+]/i;

  function isForbiddenBuildClick(el) {
    if (!el) return true;
    try {
      if (el.closest?.('#pb-bot, #pb-league, .mh-pill, .mm-item, .rg-card, .rg-tier, .ls-go, [class*="footer"], [class*="actions"], [class*="mode-hub"]')) return true;
      if (el.classList?.contains('red') || el.classList?.contains('green') || el.classList?.contains('play')) return true;
      const txt = `${el.innerText || ''} ${el.getAttribute?.('title') || ''} ${el.getAttribute?.('aria-label') || ''}`.replace(/\s+/g, ' ').trim();
      if (txt && BUILD_CLICK_DENY_RE.test(txt)) return true;
    } catch {}
    return false;
  }

  // Lighter safety gate for Pokémon / build cards in the "My Builds" list (allows cards that contain small inner edit/delete/copy icons)
  function isForbiddenBuildCard(el) {
    if (!el) return true;
    try {
      if (el.closest?.('#pb-bot, #pb-league, .mh-pill, .mm-item, .rg-card, .rg-tier, .ls-go, [class*="mode-hub"]')) return true;
      if (el.classList?.contains('red') || el.classList?.contains('play')) return true;
      const ownTxt = (el.innerText || '').replace(/\s+/g, ' ').trim();
      if (ownTxt && BUILD_HARD_DENY_RE.test(ownTxt)) return true;
      // Reject standalone short action buttons (e.g. "Back", "+ New", "Delete", "My Builds")
      if (el.tagName === 'BUTTON' && ownTxt.length <= 26 && !el.querySelector('img, canvas') && (BUILD_CLICK_DENY_RE.test(ownTxt) || /^my\s*builds?$/i.test(ownTxt))) return true;
    } catch {}
    return false;
  }

  // Find all visible popup / modal / overlay dialogs currently rendered on top of the Builds screen
  function findVisibleBuildPopups() {
    const seen = new Set(), out = [];
    const add = (e) => {
      if (!e || seen.has(e) || !e.offsetParent || e.closest('#pb-bot, #pb-league')) return;
      if (e.querySelector?.('button.mm-item.play, .mh-pill')) return;
      const r = e.getBoundingClientRect();
      if (r.width < 220 || r.height < 140) return;
      seen.add(e); out.push(e);
    };
    try {
      document.querySelectorAll('.modal, [role="dialog"], [aria-modal="true"], [class*="modal"], [class*="popup"], [class*="dialog"], [class*="drawer"], [class*="sheet"], [class*="bp-edit"], [class*="bp-modal"], [class*="build-modal"], [class*="overlay"]').forEach(add);
      // Also detect fixed/absolute high-zIndex panels that don't use "modal" in className
      document.querySelectorAll('body > div, #app > div, #root > div').forEach((e) => {
        if (!e.offsetParent || e.closest('#pb-bot, #pb-league')) return;
        const st = getComputedStyle(e);
        const z = parseInt(st.zIndex, 10) || 0;
        if ((st.position === 'fixed' || st.position === 'absolute') && z >= 10) add(e);
      });
    } catch {}
    return out;
  }

  // Safely click a Pokémon/build card (clicking its title/avatar/body — never an inner Delete/Copy/Share/Training button)
  function safeClickBuildCard(cardEl) {
    if (!cardEl || !cardEl.isConnected || isForbiddenBuildCard(cardEl)) return false;
    try { cardEl.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } catch {}
    try {
      const innerSafe = cardEl.querySelector('img, canvas, h2, h3, h4, [class*="name"], [class*="title"], [class*="head"], [class*="avatar"], [class*="sprite"]');
      if (innerSafe && innerSafe.offsetParent && !innerSafe.closest('button') && !isForbiddenBuildCard(innerSafe)) {
        innerSafe.click();
        return true;
      }
      cardEl.click();
      return true;
    } catch { return false; }
  }

  // Resolve an item / move / relic / vitamin ID to a readable display name using live bundle names & Lab cache
  function resolveItemDisplayName(rawId, cache = null) {
    const raw = String(rawId || '').trim();
    const k = normId(raw);
    if (!k) return '';
    return window.__pbItemNames?.[k] || cache?.lab?.[k]?.name || titleCase(raw.replace(/[_-]+/g, ' '));
  }

  // Direct zero-click harvesting of per-Pokémon Build Plans & Selected Plans from PokéBonk's live localStorage / meta save
  function harvestBuildsFromSave(cache) {
    let changed = 0;
    const knownMons = new Map();
    for (const m of Object.values(cache.mons || {})) {
      const k1 = normId(m.id || m.name), k2 = normId(m.name);
      if (k1) knownMons.set(k1, m.name || titleCase(k1));
      if (k2) knownMons.set(k2, m.name || titleCase(k2));
    }
    const extractItemList = (planObj) => {
      const out = [], seen = new Set();
      const pushId = (val, kind = 'item') => {
        if (val == null) return;
        const id = typeof val === 'string' ? val : (val.id || val.key || val.item || val.move || val.name || '');
        if (!id || typeof id !== 'string') return;
        const k = normId(id);
        if (!k || k.length < 2 || k.length > 40 || /^\d+$/.test(k) || seen.has(k)) return;
        seen.add(k);
        const labIt = cache.lab?.[k];
        const owned = val && typeof val === 'object' && val.owned != null ? !!val.owned : !(labIt && !labIt.maxed && labIt.level === 0);
        const locked = val && typeof val === 'object' && val.locked != null ? !!val.locked : !owned;
        out.push({ key: k, name: (typeof val === 'object' && val.name) || resolveItemDisplayName(id, cache), kind, owned, locked, cost: labIt?.cost || 0 });
      };
      if (!planObj || typeof planObj !== 'object') return out;
      const fieldKinds = [
        ['moves', 'move'], ['fusions', 'fusion'], ['vitamins', 'vitamin'], ['vits', 'vitamin'],
        ['relics', 'relic'], ['items', 'item'], ['held', 'item'], ['equipped', 'item'],
        ['favorites', 'fav'], ['favs', 'fav'], ['passives', 'item'], ['upgrades', 'item'],
        ['slots', 'item'], ['picks', 'item'], ['targets', 'item'], ['entries', 'item'],
      ];
      for (const [f, kind] of fieldKinds) {
        const v = planObj[f];
        if (Array.isArray(v)) v.forEach((x) => pushId(x, kind));
        else if (v && typeof v === 'object') Object.entries(v).forEach(([ek, ev]) => { if (ev) pushId(typeof ev === 'string' || typeof ev === 'object' ? ev : ek, kind); });
      }
      return out;
    };
    const isPlanLike = (o) => {
      if (!o || typeof o !== 'object' || Array.isArray(o)) return false;
      return ['items', 'moves', 'relics', 'vitamins', 'vits', 'fusions', 'slots', 'picks', 'targets', 'entries'].some((f) => Array.isArray(o[f]) || (o[f] && typeof o[f] === 'object'));
    };
    const selectedByMon = new Map();
    const recordPlan = (partnerRaw, planObj, fallbackName, forceSelected) => {
      const items = extractItemList(planObj);
      const pKey = normId(partnerRaw || planObj.species || planObj.pokemon || planObj.partner || planObj.mon || planObj.starter || '');
      const pName = (pKey && (knownMons.get(pKey) || titleCase(pKey))) || '';
      const nm = String(planObj.name || planObj.title || planObj.label || fallbackName || 'Plan 1').trim();
      if (!nm || nm.length > 48 || BUILD_CLICK_DENY_RE.test(nm)) return;
      if (!items.length && !planObj.name && !planObj.title) return;
      const pid = String(planObj.id || nm);
      const selHint = pKey && selectedByMon.has(pKey) ? selectedByMon.get(pKey) : null;
      const sel = forceSelected != null
        ? forceSelected
        : (planObj.selected === true || planObj.active === true || planObj.equipped === true || (selHint != null && (String(selHint) === pid || normId(selHint) === normId(nm))) ? true : undefined);
      if (upsertBuild(cache, { id: pid, name: nm, partner: pName, partnerKey: pKey, selected: sel, items })) changed++;
    };
    const scanBuildNode = (node, keyHint = '', depth = 0) => {
      if (!node || typeof node !== 'object' || depth > 5) return;
      const kl = String(keyHint || '').toLowerCase();
      // Collect selected-plan-per-Pokémon lookup tables first
      if (!Array.isArray(node)) {
        for (const [k, v] of Object.entries(node)) {
          if (/^(selected|active|current|equipped)(build|plan|loadout)s?$/i.test(k) && v && typeof v === 'object' && !Array.isArray(v)) {
            for (const [mk, pv] of Object.entries(v)) {
              const nk = normId(mk);
              if (nk && pv != null) selectedByMon.set(nk, pv);
            }
          }
        }
      }
      // 1) Array of build plans
      if (Array.isArray(node)) {
        const planObjs = node.filter(isPlanLike);
        if (planObjs.length) {
          const monFromKey = knownMons.has(normId(keyHint)) ? normId(keyHint) : '';
          planObjs.forEach((po, idx) => recordPlan(monFromKey, po, `Plan ${idx + 1}`, null));
          return;
        }
      }
      // 2) Single plan object directly under a Pokémon key
      if (!Array.isArray(node) && isPlanLike(node) && (knownMons.has(normId(keyHint)) || node.species || node.pokemon || node.partner || node.mon || /build|plan|loadout/i.test(kl))) {
        const pRaw = knownMons.has(normId(keyHint)) ? keyHint : (node.species || node.pokemon || node.partner || node.mon || '');
        recordPlan(pRaw, node, node.name || 'Selected Plan', node.selected === false ? false : true);
        return;
      }
      // 3) Per-Pokémon container: { plans: [...], selected / active / activeIndex }
      if (!Array.isArray(node) && Array.isArray(node.plans) && node.plans.some(isPlanLike)) {
        const pRaw = knownMons.has(normId(keyHint)) ? keyHint : (node.species || node.pokemon || node.partner || node.mon || '');
        const selRef = node.selected ?? node.active ?? node.activeId ?? node.activeIndex ?? node.current ?? null;
        node.plans.forEach((po, idx) => {
          if (!isPlanLike(po)) return;
          const isSel = selRef != null ? (selRef === idx || String(selRef) === String(po.id) || normId(selRef) === normId(po.name || '')) : null;
          recordPlan(pRaw, po, `Plan ${idx + 1}`, isSel);
        });
        return;
      }
      // 4) Recurse into build/plan-named properties or Pokémon-keyed maps
      if (!Array.isArray(node)) {
        const entries = Object.entries(node);
        if (entries.length > 250) return;
        for (const [k, v] of entries) {
          if (!v || typeof v !== 'object') continue;
          const subL = k.toLowerCase();
          if (/build|plan|loadout|preset|bplan/i.test(subL) || /build|plan|loadout|preset|bplan/i.test(kl) || knownMons.has(normId(k))) {
            scanBuildNode(v, k, depth + 1);
          } else if (depth <= 1 && !Array.isArray(v)) {
            scanBuildNode(v, k, depth + 1);
          }
        }
      }
    };
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key || /^(pbBot\.|pbg\.|pb\.runauto\.)/i.test(key)) continue;
        const raw = localStorage.getItem(key);
        if (!raw || raw.length > 400000 || (raw[0] !== '{' && raw[0] !== '[')) continue;
        try { scanBuildNode(JSON.parse(raw), key, 0); } catch {}
      }
    } catch {}
    try { if (state.run?.meta) scanBuildNode(state.run.meta, 'meta', 0); } catch {}
    return changed;
  }

  function isElemActive(el) {
    if (!el) return false;
    const cls = String(el.className || '').toLowerCase();
    return /\bon\b|\bactive\b|\bsel|\bcur|\bchecked\b/.test(cls) || el.getAttribute('aria-selected') === 'true' || el.getAttribute('aria-pressed') === 'true';
  }

  // Locate a visible "Builds" subscreen button / tab inside the current screen (Lab, Classic pre-match, Main Menu, or a Builds hub)
  function findBuildsSubscreenBtn(scope = document) {
    try {
      const stripSym = (s) => String(s || '').replace(/[^\p{L}\p{N}\s\(\)\[\]-]/gu, ' ').replace(/\s+/g, ' ').trim();
      const EXACT_RE = /^(?:builds?|build\s*plans?|build\s*planner|my\s*builds?|loadouts?|构筑|配装|方案)(\s*[\(\[]?\d+[\)\]]?)?$/i;
      const LOOSE_RE = /\b(?:builds?|build\s*plans?|build\s*planner|loadouts?)\b|构筑|配装/i;
      const SKIP_RE = /training|grounds|practice|rental|rentals?|community|popular|featured|browse|start|launch|play|back|close|exit|delete|remove|reset|clear|save|new|create|add|import|export|buy|unlock|claim|equip|apply|copy|share|ranked|classic/i;
      const cands = [...(scope || document).querySelectorAll('button, [role="tab"], [role="button"], a')].filter((b) => {
        if (!b.offsetParent || b.disabled || b.closest('#pb-bot, #pb-league')) return false;
        if (b.classList.contains('red') || b.classList.contains('play')) return false;
        const r = b.getBoundingClientRect();
        return r.width >= 28 && r.width <= 360 && r.height >= 18 && r.height <= 96;
      });
      // Pass 1: exact "Builds" label on first line or full text
      for (const b of cands) {
        const raw = (b.innerText || '').trim();
        const first = stripSym(raw.split(/\n/)[0] || '');
        const full = stripSym(raw);
        if (SKIP_RE.test(full)) continue;
        if ((first && EXACT_RE.test(first)) || (full && EXACT_RE.test(full))) return b;
      }
      // Pass 2: short label containing "Builds" (e.g. "Builds · Plan")
      for (const b of cands) {
        const full = stripSym((b.innerText || '').replace(/\n/g, ' '));
        if (full && full.length <= 28 && LOOSE_RE.test(full) && !SKIP_RE.test(full)) return b;
      }
    } catch {}
    return null;
  }

  function hasActiveBuildsSubscreen() {
    try {
      const subBtn = findBuildsSubscreenBtn(document);
      if (subBtn && isElemActive(subBtn)) return true;
      const heads = document.querySelectorAll('h1, h2, h3, [class*="head"], [class*="title"], [class*="hdr"]');
      for (const h of heads) {
        if (!h.offsetParent || h.closest('#pb-bot, #pb-league')) continue;
        const t = (h.innerText || '').replace(/[^\p{L}\p{N}\s\(\)\[\]-]/gu, ' ').replace(/\s+/g, ' ').trim();
        if (t.length >= 4 && t.length <= 48 && /^(?:builds?|build\s*plans?|build\s*planner|my\s*builds?|loadouts?|构筑|配装|方案)(\s*[\(\[]?\d+[\)\]]?)?$/i.test(t)) return true;
      }
      const bEls = [...document.querySelectorAll('[class*="bplan"], [class*="build-plan"], [class*="builds-panel"], [class*="builds-view"], [class*="builds-screen"], [class*="loadout"]')]
        .filter((e) => e.offsetParent && !e.closest('#pb-bot, #pb-league') && e.tagName !== 'BUTTON' && e.getAttribute('role') !== 'tab' && e.getBoundingClientRect().width >= 260 && e.getBoundingClientRect().height >= 160);
      if (bEls.length) return true;
    } catch {}
    return false;
  }

  function findLabContainer() {
    if (isAchScreenOpen() || hasActiveBuildsSubscreen()) return null;
    try {
      const heads = document.querySelectorAll('h1, h2, h3, [class*="head"], [class*="title"], [class*="hdr"]');
      for (const h of heads) {
        if (!h.offsetParent || h.closest('#pb-bot, #pb-league')) continue;
        const t = (h.innerText || '').trim();
        if (t.length <= 56 && /\b(lab|laboratory|laboratorio|research|upgrades?|stardust\s*shop|shop)\b|实验室|升级|mejoras/i.test(t) && !/build|league|achievement/i.test(t)) {
          let cur = h.parentElement;
          while (cur && cur !== document.body && cur !== document.documentElement) {
            const r = cur.getBoundingClientRect();
            if (r.width >= 300 && r.height >= 220) return cur;
            cur = cur.parentElement;
          }
          return h.parentElement || document.body;
        }
      }
      const els = [...document.querySelectorAll('[class*="lab"], [class*="upgrade"], [class*="shop"]')].filter((e) => e.offsetParent && !e.closest('#pb-bot, #pb-league') && e.getBoundingClientRect().width >= 280 && e.getBoundingClientRect().height >= 180);
      if (els.length) return els.sort((a, b) => (b.getBoundingClientRect().height * b.getBoundingClientRect().width) - (a.getBoundingClientRect().height * a.getBoundingClientRect().width))[0];
    } catch {}
    return null;
  }
  function isLabScreenOpen() { return !!findLabContainer(); }

  function findLabTabsDOM(root = null) {
    const scope = root || findLabContainer();
    if (!scope) return [];
    const SKIP = /build|back|close|exit|menu|buy|unlock|upgrade|purchase|reset|refund|claim|max|start|play|classic|ranked|confirm|cancel|search|sort/i;
    const raw = [];
    try {
      scope.querySelectorAll('button, [role="tab"], [role="button"]').forEach((b) => {
        if (!b.offsetParent || b.disabled || b.closest('#pb-bot, #pb-league')) return;
        const r = b.getBoundingClientRect();
        if (r.width < 32 || r.width > 200 || r.height < 18 || r.height > 48) return;
        const t = (b.innerText || '').replace(/\s+/g, ' ').trim();
        if (!t || t.length > 28 || SKIP.test(t) || /^\d[\d,]*$/.test(t)) return;
        raw.push({ el: b, top: r.top, left: r.left, text: t });
      });
    } catch {}
    // Cluster buttons sharing the same horizontal tab row (2..8 tabs)
    const clusters = [];
    for (const item of raw) {
      const grp = clusters.find((g) => Math.abs(g[0].top - item.top) <= 16);
      if (grp) grp.push(item); else clusters.push([item]);
    }
    const valid = clusters.filter((g) => g.length >= 2 && g.length <= 8).sort((a, b) => a[0].top - b[0].top);
    return valid.length ? valid[0].sort((a, b) => a.left - b.left).map((x) => x.el) : [];
  }

  function findLabCardsDOM(root = null) {
    const scope = root || findLabContainer();
    if (!scope) return [];
    const seen = new Set(), out = [];
    const add = (el) => {
      if (seen.has(el) || !el.offsetParent || el.closest('#pb-bot, #pb-league')) return;
      const cls = String(el.className || '').toLowerCase();
      if (/\btab\b|\bnav\b|\bfilter\b|\bheader\b|\bhdr\b/.test(cls)) return;
      const r = el.getBoundingClientRect();
      if (r.width < 90 || r.height < 40 || r.height > 320) return;
      const txt = (el.innerText || '').trim();
      if (txt.length < 4 || txt.length > 420) return;
      seen.add(el); out.push(el);
    };
    for (const sel of ['[class*="lab"] [class*="card"], [class*="lab"] [class*="item"], [class*="up"] [class*="card"], .lab-card, .up-card, .shop-card']) {
      try { scope.querySelectorAll(sel).forEach(add); } catch {}
    }
    if (out.length < 3) {
      try {
        let best = [];
        scope.querySelectorAll('div, ul, section').forEach((box) => {
          if (!box.offsetParent || box.closest('#pb-bot, #pb-league')) return;
          const kids = [...box.children].filter((k) => {
            if (!k.offsetParent) return false;
            const r = k.getBoundingClientRect();
            const t = (k.innerText || '').trim();
            return r.width >= 90 && r.height >= 44 && r.height <= 300 && t.length >= 4 && t.length <= 420 && (t.includes('\n') || /\d/.test(t));
          });
          if (kids.length >= 3 && kids.length > best.length) best = kids;
        });
        best.forEach(add);
      } catch {}
    }
    return out;
  }

  function parseLabCard(el) {
    const txt = (el.innerText || '').trim();
    const lines = txt.split(/\n/).map((l) => l.trim()).filter(Boolean);
    if (!lines.length) return null;
    const title = (el.querySelector('h3, h4, b, strong, [class*="title"], [class*="name"]')?.innerText || lines[0] || '').replace(/[✓✔🔒✨★☆⭐]/g, '').trim();
    if (!title || title.length < 2 || title.length > 48 || LEAGUE_UI_SKIP.test(title)) return null;
    const cls = String(el.className || '').toLowerCase();
    const lm = /(?:lv\.?\s*)?(\d+)\s*\/\s*(\d+)/i.exec(txt);
    const level = lm ? +lm[1] : 0;
    const maxLevel = lm ? +lm[2] : 0;
    const maxed = /\bmax\b|已满|máx/i.test(txt) || (maxLevel > 0 && level >= maxLevel) || /\bmax\b/.test(cls);
    const locked = /\block/.test(cls) || txt.includes('🔒');
    const buyBtn = [...el.querySelectorAll('button')].find((b) => b.offsetParent && !/back|close|cancel|info/i.test(b.innerText || '')) || (el.tagName === 'BUTTON' ? el : null);
    let cost = 0;
    const costSrc = (buyBtn?.innerText || '') + ' ' + (el.querySelector('[class*="cost"], [class*="price"], [class*="dust"]')?.innerText || '') + ' ' + txt;
    const cm = /(?:buy|unlock|upgrade|comprar|desbloquear|升级|购买)?\s*(?:✦|✧|✨|⭐|🌟)?\s*(\d[\d,]*)\s*(?:stardust|dust|polvo|星尘|✦|✧)?/i.exec(buyBtn?.innerText || '')
      || /(\d[\d,]*)\s*(?:stardust|dust|polvo|星尘|✦|✧)/i.exec(costSrc)
      || /(?:✦|✧)\s*(\d[\d,]*)/i.exec(costSrc);
    if (cm) cost = +cm[1].replace(/,/g, '');
    if (cost > 1000000) cost = 0;
    const dim = parseFloat(getComputedStyle(buyBtn || el).opacity) < 0.65;
    const affordable = !maxed && !locked && !!buyBtn && !buyBtn.disabled && !/\bdisabled\b|\boff\b|\bcant\b|\bno-gold\b|\bno-dust\b/.test(String(buyBtn.className || '').toLowerCase()) && !dim;
    const desc = lines.filter((l) => l !== title && l !== (buyBtn?.innerText || '').trim()).join(' · ').slice(0, 180);
    return { id: el.dataset?.id || title, name: title, desc, level, maxLevel, cost, maxed, locked, affordable, el, buyBtn };
  }

  function harvestLabDOM(cache) {
    const root = findLabContainer();
    if (!root) return 0;
    let hits = 0;
    for (const el of findLabCardsDOM(root)) {
      const info = parseLabCard(el);
      if (info && upsertLab(cache, info)) hits++;
    }
    return hits;
  }

  function pickBestLabUpgrade(cache, root = null) {
    const scope = root || findLabContainer();
    if (!scope) return null;
    const mode = cfg.labMode || 'build_roi';
    const tgtBuild = resolveTargetBuild(cache).build;
    const missingBuildKeys = new Set((tgtBuild?.items || []).filter((it) => !it.owned || it.locked).map((it) => normId(it.key || it.name)));
    const cards = findLabCardsDOM(scope).map(parseLabCard).filter((c) => c && c.affordable && !c.maxed);
    if (!cards.length) return null;

    const roiBase = (c) => {
      const s = `${c.name} ${c.desc}`.toLowerCase();
      if (/slot|reroll|banish|skip|team|ally|fusion|bill|mega|form|incense|rift/.test(s)) return 5000;
      if (/luck|xp|exp|gold|dust|stardust|magnet|pickup/.test(s)) return 3200;
      if (/damage|attack\s*speed|crit|area|projectile|special|physical|cooldown/.test(s)) return 2200;
      return 1300;
    };

    let best = null, bestScore = -Infinity;
    for (const c of cards) {
      const ck = normId(c.id || c.name);
      const isBuildItem = missingBuildKeys.size > 0 && ([...missingBuildKeys].some((bk) => ck === bk || ck.includes(bk) || bk.includes(ck)));
      if (mode === 'build_only' && !isBuildItem) continue;
      let sc = 0;
      if (isBuildItem && (mode === 'build_only' || mode === 'build_roi')) {
        sc = 100000 - (c.cost || 0);
      } else if (mode === 'cheapest') {
        sc = 50000 - (c.cost || 999999);
      } else {
        sc = roiBase(c) / Math.max(50, c.cost || 100) * 100;
      }
      if (sc > bestScore) { bestScore = sc; best = { ...c, isBuildItem }; }
    }
    return best;
  }

  // ---- Builds Subscreen Scanner (automatically scans Builds & their item/move checklists inside the "Builds" subscreen) ----
  function findBuildContainer() {
    if (isAchScreenOpen()) return null;
    try {
      const isOuterMenuWrapper = (el) => !el || el === document.body || el === document.documentElement || !!el.querySelector?.('button.mm-item.play, .mh-pill');
      const walkPanel = (node) => {
        let best = null;
        let cur = node?.parentElement;
        while (cur && cur !== document.body && cur !== document.documentElement) {
          const r = cur.getBoundingClientRect();
          if (r.width >= 280 && r.height >= 200) {
            if (!isOuterMenuWrapper(cur)) return cur;
            if (!best) best = cur;
            break;
          }
          cur = cur.parentElement;
        }
        // If the enclosing parent also contains Mode Hub / Main Menu controls, look for a sibling content panel next to node's nav bar
        if (best && node?.parentElement) {
          const sibs = [...(node.parentElement.parentElement?.children || [])].filter((s) => s !== node.parentElement && s.offsetParent && !s.closest('#pb-bot, #pb-league') && !isOuterMenuWrapper(s) && s.getBoundingClientRect().width >= 260 && s.getBoundingClientRect().height >= 180);
          if (sibs.length) return sibs.sort((a, b) => (b.getBoundingClientRect().width * b.getBoundingClientRect().height) - (a.getBoundingClientRect().width * a.getBoundingClientRect().height))[0];
        }
        return best && !isOuterMenuWrapper(best) ? best : null;
      };
      const pickExplicitPanel = () => {
        const bPanels = [...document.querySelectorAll('[class*="bplan"], [class*="build-plan"], [class*="builds-panel"], [class*="builds-view"], [class*="builds-screen"], [class*="bp-wrap"], [class*="bp-modal"], [class*="bp-panel"], [class*="loadout"], [class*="build"]')]
          .filter((e) => e.offsetParent && !e.closest('#pb-bot, #pb-league') && e.tagName !== 'BUTTON' && e.getAttribute('role') !== 'tab' && !isOuterMenuWrapper(e) && e.getBoundingClientRect().width >= 260 && e.getBoundingClientRect().height >= 160);
        if (!bPanels.length) return null;
        return bPanels.sort((a, b) => (b.getBoundingClientRect().height * b.getBoundingClientRect().width) - (a.getBoundingClientRect().height * a.getBoundingClientRect().width))[0];
      };
      // 1) Explicit active "Builds" subscreen tab/button (works even when Builds is a subscreen inside Lab or Classic)
      const subBtn = findBuildsSubscreenBtn(document);
      if (subBtn && isElemActive(subBtn)) {
        return pickExplicitPanel() || walkPanel(subBtn);
      }
      // 2) Explicit "Builds" screen heading inside a modal/panel
      const heads = document.querySelectorAll('h1, h2, h3, [class*="head"], [class*="title"], [class*="hdr"]');
      for (const h of heads) {
        if (!h.offsetParent || h.closest('#pb-bot, #pb-league')) continue;
        const t = (h.innerText || '').trim();
        if (t.length <= 48 && /build\s*plans?|build\s*planner|\bbuilds?\b|loadouts?|plan\s*de\s*construcci|构筑|配装|方案/i.test(t) && !/achievement|league|training/i.test(t)) {
          const p = walkPanel(h);
          if (p) return p;
        }
      }
      // 3) If an INACTIVE "Builds" subscreen button is visible and no Builds heading is shown, we are on a parent screen — wait until inside "Builds"
      if (subBtn && !isElemActive(subBtn)) return null;
      // 4) Fallback: explicit builds/bplan/loadout panel
      return pickExplicitPanel();
    } catch {}
    return null;
  }
  function isBuildScreenOpen() { return !!findBuildContainer(); }

  // Detect the Pokémon selector inside (or adjacent to) the "Builds" subscreen (dropdown or clickable Pokémon list/grid/strip)
  function findBuildMonPickerDOM(root = null, cache = null, pinnedContainer = null) {
    const scope = root || findBuildContainer();
    if (!scope) return null;
    const known = new Map();
    const knownNames = [];
    if (cache?.mons) {
      for (const m of Object.values(cache.mons)) {
        const k1 = normId(m.id || m.name), k2 = normId(m.name);
        const disp = m.name || titleCase(k1);
        if (k1 && !known.has(k1)) { known.set(k1, disp); knownNames.push([k1, disp]); }
        if (k2 && !known.has(k2)) { known.set(k2, disp); }
      }
    }
    const cleanTok = (s) => String(s || '').replace(/^#?\d+\s*/, '').replace(/\blv\.?\s*\d+\b/gi, '').replace(/[✓✔🔒✨★☆⭐•·]/g, ' ').replace(/\s+/g, ' ').trim();
    const matchKnown = (raw) => {
      const c = cleanTok(raw);
      if (!c || c.length < 2) return null;
      const nk = normId(c);
      if (nk && known.has(nk)) return { key: nk, name: known.get(nk), knownHit: true };
      // Check word-boundary substring match for labels like "Pikachu (2 plans)"
      if (c.length <= 48) {
        for (const [kk, disp] of knownNames) {
          if (disp.length >= 3 && new RegExp(`\\b${disp.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(c)) {
            return { key: kk, name: disp, knownHit: true };
          }
        }
      }
      return null;
    };
    const extractMon = (el) => {
      if (isForbiddenBuildCard(el)) return null;
      const img = el.querySelector?.('img');
      const srcStem = img?.src ? (img.src.split('/').pop() || '').replace(/\.[a-z0-9]+(\?.*)?$/i, '').replace(/[_-]?(shiny|icon|sprite|front|small|thumb)$/i, '') : '';
      const headEl = el.querySelector?.('h2, h3, h4, b, strong, [class*="name"], [class*="title"]');
      const lines = (el.innerText || '').split(/\n/).map((l) => l.trim()).filter(Boolean);
      const rawCands = [
        el.dataset?.species, el.dataset?.mon, el.dataset?.pokemon, el.dataset?.starter, el.dataset?.id,
        headEl?.innerText, el.getAttribute?.('title'), el.getAttribute?.('aria-label'), img?.alt, srcStem,
        ...lines,
      ].filter(Boolean);
      for (const raw of rawCands) {
        const hit = matchKnown(raw);
        if (hit) return hit;
      }
      // Fallback when League hasn't been scanned yet (or custom build card title)
      const fallback = cleanTok(headEl?.innerText || el.getAttribute?.('title') || img?.alt || lines.find((l) => !/^#?\d+$/.test(l) && !/^(lv\.?\s*\d+|\d+\s*(?:plans?|items?|moves?)|my\s*builds?|rental|active|selected|equipped|edit|delete|copy|share|\+)$/i.test(l)) || '');
      const fk = normId(fallback);
      if (fk && fk.length >= 2 && fk.length <= 34 && !LEAGUE_UI_SKIP.test(fallback) && !BUILD_HARD_DENY_RE.test(fallback) && !/^\d+$/.test(fallback)) {
        return { key: fk, name: fallback, knownHit: false };
      }
      return null;
    };
    const isLockedMon = (el) => {
      const cls = String(el.className || '').toLowerCase();
      const txt = (el.innerText || '');
      return /\block|unowned|missing|disabled/.test(cls) || el.disabled || txt.includes('🔒');
    };

    const wbFilterEl = findWithBuildFilterDOM(document);
    const isFilterChild = (ch) => {
      if (!ch) return true;
      if (wbFilterEl && (ch === wbFilterEl || ch.contains(wbFilterEl))) return true;
      if (ch.querySelector?.('input[type="text"], input[type="search"]')) return true;
      if (!ch.querySelector?.('img, canvas') && ch.querySelector?.('input[type="checkbox"]')) return true;
      const ct = (ch.innerText || '').replace(/\s+/g, ' ').trim();
      if (!ch.querySelector?.('img, canvas') && (/^(?:all|with\s*a?\s*build|without\s*a?\s*build|my\s*builds?|rental|rentals?|filter|sort|no\s*builds?.*|empty|none)(\s*[\(\[]?\d+[\)\]]?)?$/i.test(ct) || COPYING_SKIP_RE.test(ct))) return true;
      return false;
    };

    // Fast path: if we already pinned the exact Pokémon list container BEFORE clicking "With a build",
    // read its live Pokémon card children directly so a 0- or 1-card filtered list can NEVER drift to a menu/filter bar!
    if (pinnedContainer && pinnedContainer.isConnected && pinnedContainer.offsetParent) {
      const ordered = [];
      const seenK = new Set();
      [...pinnedContainer.children].forEach((ch, idx) => {
        if (!ch.offsetParent || ch.closest('#pb-bot, #pb-league') || isForbiddenBuildCard(ch) || isFilterChild(ch)) return;
        const r = ch.getBoundingClientRect();
        if (r.width < 32 || r.height < 24) return;
        const info = extractMon(ch);
        const hasSprite = !!ch.querySelector?.('img, canvas');
        // Skip empty-state banners ("No Pokémon with a build yet") that have neither a known Pokémon nor a sprite
        if (!info?.knownHit && !hasSprite) return;
        const rawFallback = cleanTok((ch.querySelector?.('h2, h3, h4, b, strong, [class*="name"], [class*="title"]')?.innerText || ch.getAttribute?.('title') || ch.querySelector?.('img')?.alt || (ch.innerText || '').split(/\n/)[0] || '').trim());
        const name = info?.name || rawFallback || `Build #${idx + 1}`;
        let key = info?.key || normId(name) || `slot_${idx}`;
        if (seenK.has(key)) key = `${key}_${idx}`;
        seenK.add(key);
        ordered.push({ el: ch, key, name, knownHit: !!info?.knownHit, active: isElemActive(ch), locked: isLockedMon(ch) });
      });
      return { kind: 'buttons', el: pinnedContainer, container: pinnedContainer, scroller: findAchScroller(scope) || findAchScroller(pinnedContainer), items: ordered, activeItem: ordered.find((x) => x.active) || null };
    }

    const searchIn = (searchRoot, requireKnownOnly) => {
      const listScroller = findAchScroller(searchRoot);
      // 1) Check <select> dropdowns for a Pokémon picker
      try {
        for (const sel of searchRoot.querySelectorAll('select')) {
          if (!sel.offsetParent || sel.disabled || sel.closest('#pb-bot, #pb-league')) continue;
          const opts = [...sel.options].map((o) => {
            const hit = matchKnown(o.value) || matchKnown(o.textContent);
            const clean = cleanTok(o.textContent || o.value);
            const k = hit?.key || normId(clean || o.value);
            return { el: sel, value: o.value, key: k, name: hit?.name || clean, active: o.selected, locked: o.disabled, knownHit: !!hit };
          }).filter((o) => o.key && o.name && !BUILD_CLICK_DENY_RE.test(o.name));
          const hits = opts.filter((o) => o.knownHit).length;
          const cls = `${sel.className || ''} ${sel.id || ''} ${sel.getAttribute('aria-label') || ''}`.toLowerCase();
          if (hits >= 2 || (!requireKnownOnly && opts.length >= 3 && /mon|poke|species|partner|starter|char|roster/.test(cls))) {
            return { kind: 'select', el: sel, container: sel, scroller: listScroller, items: opts, activeItem: opts.find((o) => o.active) || opts[0] || null };
          }
        }
      } catch {}

      // 2) Check clickable Pokémon / build cards inside the scrollable list or Builds container
      const byParent = new Map();
      try {
        searchRoot.querySelectorAll('button, li, article, [role="option"], [role="button"], [class*="mon"], [class*="poke"], [class*="char"], [class*="partner"], [class*="starter"], [class*="card"], [class*="tile"], [class*="row"], [class*="item"], [class*="build"], div').forEach((el) => {
          if (!el.offsetParent || el.closest('#pb-bot, #pb-league') || isForbiddenBuildCard(el)) return;
          const r = el.getBoundingClientRect();
          if (r.width < 36 || r.width > 950 || r.height < 26 || r.height > 320) return;
          // Skip giant outer wrappers that contain many cards themselves
          if (el.children.length >= 6 && r.height > 260) return;
          const info = extractMon(el);
          if (!info) return;
          if (requireKnownOnly && !info.knownHit) return;
          const inScroller = !!(listScroller && (listScroller === el.parentElement || listScroller.contains(el)));
          const hasSprite = !!el.querySelector('img, canvas');
          const cls = `${el.className || ''} ${el.parentElement?.className || ''}`.toLowerCase();
          const isSlotBar = /\b(move-slot|item-slot|relic-slot|vit-slot|chip|tag|badge)\b/.test(cls);
          if (isSlotBar && !info.knownHit) return;
          if (!info.knownHit && !hasSprite && !inScroller && !/mon|poke|species|starter|partner|roster|char|build|card/.test(cls)) return;
          const p = el.parentElement;
          if (!p) return;
          if (!byParent.has(p)) byParent.set(p, []);
          byParent.get(p).push({ el, ...info, hasSprite, inScroller, w: r.width, h: r.height, active: isElemActive(el), locked: isLockedMon(el) });
        });
      } catch {}

      let bestMulti = null, bestMultiScore = 0, bestMultiKnown = 0;
      let bestSingle = null, bestSingleScore = 0, bestSingleKnown = 0;
      const MENU_BAR_CLS_RE = /\b(nav|tab|tabs|menu|filter|filters|toolbar|header|hdr|actions|controls|pills|sort|types)\b/;
      for (const [parent, items] of byParent.entries()) {
        if (items.length < 1) continue;
        const cls = String(parent.className || '').toLowerCase();
        if (MENU_BAR_CLS_RE.test(cls)) continue;
        // Never treat a top-level mode/nav bar as the Pokémon list (do NOT reject a list just because a filter sibling says "With a build")
        const sibs = [...parent.children].filter((c) => c.offsetParent);
        if (sibs.some((c) => /training|grounds|my\s*builds?|rental|rentals?|community|classic|ranked|achievements?|the\s*league/i.test((c.innerText || '').trim()))) continue;
        const uniq = [];
        const seenK = new Set();
        for (const it of items) {
          if (isFilterChild(it.el)) continue;
          if (!seenK.has(it.key)) { seenK.add(it.key); uniq.push(it); }
        }
        if (uniq.length < 1) continue;
        const knownHits = uniq.filter((x) => x.knownHit).length;
        const spriteHits = uniq.filter((x) => x.hasSprite).length;
        // If we already know the Pokémon roster, NEVER pick a menu/filter bar with 0 Pokémon matches!
        if (known.size >= 10 && knownHits === 0) continue;
        const inScr = uniq.some((x) => x.inScroller);
        const avgH = uniq.reduce((s, x) => s + x.h, 0) / uniq.length;
        const consistent = uniq.length === 1 || uniq.filter((x) => Math.abs(x.h - avgH) <= Math.max(24, avgH * 0.35)).length >= Math.ceil(uniq.length * 0.7);
        const sc = knownHits * 20 + spriteHits * 5 + uniq.length * 2 + (inScr ? 45 : 0) + (consistent ? 25 : 0) + (/mon|poke|species|starter|partner|roster|char|grid|list|build/.test(cls) ? 15 : 0);
        if (uniq.length >= 2) {
          if (requireKnownOnly && knownHits < 3) continue;
          if (knownHits < 2 && !(spriteHits >= 2 && (inScr || consistent)) && !(inScr && consistent && uniq.length >= 3)) continue;
          if (sc > bestMultiScore) { bestMultiScore = sc; bestMultiKnown = knownHits; bestMulti = { kind: 'buttons', el: parent, container: parent, scroller: listScroller, items: uniq, activeItem: uniq.find((x) => x.active) || null }; }
        } else if (!requireKnownOnly) {
          // Single-card fallback when "With a build" leaves exactly 1 Pokémon (never match a grid wrapper with 2+ sprites or a filter button)
          const onlyEl = uniq[0].el;
          if (!isFilterChild(onlyEl) && onlyEl.querySelectorAll('img, canvas').length <= 1 && (knownHits >= 1 || (spriteHits >= 1 && (inScr || /mon|poke|grid|list|build/.test(cls)))) && sc > bestSingleScore) {
            bestSingleScore = sc; bestSingleKnown = knownHits;
            bestSingle = { kind: 'buttons', el: parent, container: parent, scroller: listScroller, items: uniq, activeItem: uniq.find((x) => x.active) || null };
          }
        }
      }
      const best = (bestSingle && bestSingleKnown > 0 && bestMultiKnown === 0) ? bestSingle : (bestMulti || bestSingle);
      // Rebuild winning container's items strictly in DOM order starting from child index 0 (skipping any filter-bar child)
      if (best && best.container) {
        const ordered = [];
        const seenK = new Set();
        [...best.container.children].forEach((ch, idx) => {
          if (!ch.offsetParent || ch.closest('#pb-bot, #pb-league') || isForbiddenBuildCard(ch) || isFilterChild(ch)) return;
          const r = ch.getBoundingClientRect();
          if (r.width < 32 || r.height < 24) return;
          const info = extractMon(ch);
          const rawFallback = cleanTok((ch.querySelector?.('h2, h3, h4, b, strong, [class*="name"], [class*="title"]')?.innerText || ch.getAttribute?.('title') || ch.querySelector?.('img')?.alt || (ch.innerText || '').split(/\n/)[0] || '').trim());
          const name = info?.name || rawFallback || `Build #${idx + 1}`;
          let key = info?.key || normId(name) || `slot_${idx}`;
          if (seenK.has(key)) key = `${key}_${idx}`;
          seenK.add(key);
          ordered.push({ el: ch, key, name, knownHit: !!info?.knownHit, active: isElemActive(ch), locked: isLockedMon(ch) });
        });
        best.items = ordered;
        best.activeItem = ordered.find((x) => x.active) || null;
      }
      return best;
    };

    // First search inside the Builds container; if Builds is a side-panel next to the Pokémon roster, fall back to its parent strictly requiring >= 3 known Pokémon matches
    return searchIn(scope, false) || (scope.parentElement && scope.parentElement !== document.body ? searchIn(scope.parentElement, true) : null);
  }

  // Fallback container finder when clicking a Pokémon opens a dedicated per-Pokémon Build detail screen/modal (whose heading is the Pokémon's name rather than "Builds")
  function findOpenedMonBuildView(monName = '', cache = null) {
    const base = findBuildContainer();
    if (base) return base;
    if (isAchScreenOpen() || isLabScreenOpen()) return null;
    if (document.querySelector('button.mm-item.play, .mh-pill')?.offsetParent) return null;
    try {
      const modal = [...document.querySelectorAll('.modal, [class*="bp-"], [class*="plan"], [class*="build"], [class*="detail"], [class*="editor"], main, section')]
        .filter((e) => e.offsetParent && !e.closest('#pb-bot, #pb-league') && e.tagName !== 'BUTTON' && !e.querySelector('button.mm-item.play, .mh-pill') && e.getBoundingClientRect().width >= 260 && e.getBoundingClientRect().height >= 180)
        .sort((a, b) => (b.getBoundingClientRect().width * b.getBoundingClientRect().height) - (a.getBoundingClientRect().width * a.getBoundingClientRect().height))[0];
      if (modal) return modal;
      if (monName) {
        const mnRe = new RegExp(`\\b${monName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
        for (const h of document.querySelectorAll('h1, h2, h3, [class*="head"], [class*="title"]')) {
          if (!h.offsetParent || h.closest('#pb-bot, #pb-league')) continue;
          if (mnRe.test(h.innerText || '')) {
            let cur = h.parentElement;
            while (cur && cur !== document.body && cur !== document.documentElement) {
              const r = cur.getBoundingClientRect();
              if (r.width >= 260 && r.height >= 180 && !cur.querySelector('button.mm-item.play, .mh-pill')) return cur;
              cur = cur.parentElement;
            }
          }
        }
      }
    } catch {}
    return null;
  }

  function detectActiveBuildMon(root = null, cache = null, picker = null) {
    const scope = root || findBuildContainer();
    if (!scope) return { key: '', name: '' };
    const pk = picker || findBuildMonPickerDOM(scope, cache);
    if (pk?.activeItem?.key && !NON_MON_PARTNER_RE.test(String(pk.activeItem.name || '').trim())) return { key: pk.activeItem.key, name: pk.activeItem.name };
    if (cache?.mons) {
      const known = new Map();
      const knownNames = [];
      for (const m of Object.values(cache.mons)) {
        const k1 = normId(m.id || m.name), k2 = normId(m.name);
        const disp = m.name || titleCase(k1);
        if (k1 && !known.has(k1)) { known.set(k1, disp); knownNames.push([k1, disp]); }
        if (k2 && !known.has(k2)) known.set(k2, disp);
      }
      try {
        for (const el of scope.querySelectorAll('h1, h2, h3, h4, [class*="mon"], [class*="poke"], [class*="partner"], [class*="starter"], [class*="selected"], [class*="active"], img[alt]')) {
          if (!el.offsetParent || el.closest('#pb-bot, #pb-league')) continue;
          if (pk?.container && pk.container.contains(el) && !isElemActive(el)) continue;
          const raw = el.tagName === 'IMG' ? el.alt : (el.innerText || '');
          for (const line of String(raw || '').split(/\n/)) {
            const clean = line.replace(/^#?\d+\s*/, '').replace(/[✓✔🔒✨★☆⭐]/g, '').trim();
            const nk = normId(clean);
            if (nk && known.has(nk)) return { key: nk, name: known.get(nk) };
            if (clean.length >= 3 && clean.length <= 56) {
              for (const [kk, disp] of knownNames) {
                if (disp.length >= 3 && new RegExp(`\\b${disp.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(clean)) return { key: kk, name: disp };
              }
            }
          }
        }
      } catch {}
    }
    return { key: '', name: '' };
  }

  // Detect selectable Build Plans within the currently selected Pokémon (tabs, preset buttons, plan cards, or <select>)
  // Strictly rejects mode/navigation/action bars (such as Training Grounds, Play, Lab, Back, etc.)!
  function findBuildPlanControlsDOM(root = null, monPicker = null) {
    const scope = root || findBuildContainer();
    if (!scope) return { kind: 'none', items: [], activeItem: null };
    const inMonPicker = (el) => !!(monPicker?.container && (monPicker.container === el || monPicker.container.contains(el)));
    const SCREEN_NAV_RE = /^(?:lab|laboratory|upgrades?|shop|stats?|archive|collection|dex|pokedex|builds?|my\s*builds?|rental|rentals?|community|popular|build\s*plans?|league|achievements?|all|items?|moves?|vitamins?|relics?|fusions?|classic|ranked|training\s*grounds?)$/i;
    const isPlanSelected = (el) => {
      if (!el) return false;
      const t = (el.innerText || '');
      return isElemActive(el) || /\b(?:selected|active|equipped|in\s*use)\b|已装备|使用中|✓|✔|★/i.test(t) || !!el.querySelector('[class*="active"], [class*="selected"], [class*="equip"], [class*="check"]');
    };

    // 1) Check for a plan <select> distinct from the Pokémon picker
    try {
      for (const sel of scope.querySelectorAll('select')) {
        if (!sel.offsetParent || sel.disabled || sel.closest('#pb-bot, #pb-league') || inMonPicker(sel) || isForbiddenBuildClick(sel)) continue;
        const opts = [...sel.options].map((o) => ({
          el: sel, value: o.value, name: (o.textContent || o.value || '').replace(/[✓✔🔒✨★☆⭐]/g, '').trim(),
          active: o.selected, selected: o.selected,
        })).filter((o) => o.name && o.name.length >= 2 && !BUILD_CLICK_DENY_RE.test(o.name));
        if (opts.length >= 1) return { kind: 'select', el: sel, items: opts, activeItem: opts.find((o) => o.active) || opts[0] };
      }
    } catch {}

    // 2) Check clickable plan tabs / preset buttons / selectable plan cards
    const byParent = new Map();
    try {
      scope.querySelectorAll('button, [role="tab"], [class*="plan"], [class*="preset"], [class*="build-item"], [class*="bp-tab"], [class*="bp-plan"], [class*="loadout"]').forEach((el) => {
        if (!el.offsetParent || el.disabled || el.closest('#pb-bot, #pb-league') || inMonPicker(el)) return;
        const r = el.getBoundingClientRect();
        if (r.width < 32 || r.width > 360 || r.height < 20 || r.height > 110) return;
        const p = el.parentElement;
        if (!p || inMonPicker(p)) return;
        if (!byParent.has(p)) byParent.set(p, []);
        byParent.get(p).push(el);
      });
    } catch {}

    let best = [], bestScore = 0;
    for (const [parent, rawGroup] of byParent.entries()) {
      // CRITICAL: If ANY sibling button in this bar is a forbidden mode/action button or top-level My Builds/Rental switcher, reject the ENTIRE bar!
      const allSibs = [...parent.children].filter((c) => c.offsetParent);
      if (allSibs.some((c) => /training|grounds|rental|rentals?|my\s*builds?|with\s*a?\s*build|without\s*a?\s*build|community|popular|featured|browse|classic|ranked|co-?op|duel|play|start|launch|achievements?|the\s*league/i.test((c.innerText || '').trim()))) continue;

      const items = [];
      for (const el of rawGroup) {
        if (isForbiddenBuildClick(el)) continue;
        const t = (el.innerText || '').trim().split(/\n/)[0].replace(/[✓✔🔒✨★☆⭐]/g, '').trim();
        if (!t || t.length < 2 || t.length > 36 || BUILD_CLICK_DENY_RE.test(t) || LEAGUE_UI_SKIP.test(t)) continue;
        items.push({ el, name: t, active: isElemActive(el), selected: isPlanSelected(el) });
      }
      if (items.length < 1 || items.length > 24) continue;
      // Skip outer screen-level navigation tab bars (e.g. Lab | Upgrades | Builds | Archive)
      const navHits = items.filter((b) => SCREEN_NAV_RE.test(b.name.replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim())).length;
      if (navHits >= 2 || items.some((b) => /^(?:lab|upgrades?|builds?|shop|archive|items?|moves?|vitamins?|relics?)$/i.test(b.name.replace(/[^\p{L}\p{N}\s]/gu, ' ').trim()))) continue;
      // Require positive signal that this group actually represents Build Plans (not random UI buttons)
      const pCls = `${parent.className || ''} ${items.map((x) => x.el.className || '').join(' ')}`.toLowerCase();
      const hasPlanClass = /plan|preset|build|bp-|loadout|slot/.test(pCls);
      const hasPlanText = items.some((x) => /\b(?:plan|build|preset|default|custom|slot)\b|\b#\d\b/i.test(x.name) || x.selected);
      if (!hasPlanClass && !hasPlanText) continue;
      const sc = items.length * 4 + (hasPlanClass ? 20 : 0) + (items.some((x) => x.selected) ? 10 : 0);
      if (sc > bestScore) { bestScore = sc; best = items; }
    }
    return { kind: best.length ? 'tabs' : 'none', items: best, activeItem: best.find((x) => x.selected || x.active) || best[0] || null };
  }

  function findBuildTabsDOM(root = null, monPicker = null) {
    return findBuildPlanControlsDOM(root, monPicker).items.map((x) => x.el).filter((e) => e && e.tagName !== 'SELECT');
  }

  function findMyBuildsTabDOM(scope = document) {
    try {
      const stripSym = (s) => String(s || '').replace(/[^\p{L}\p{N}\s\(\)\[\]-]/gu, ' ').replace(/\s+/g, ' ').trim();
      return [...(scope || document).querySelectorAll('button, [role="tab"], [role="button"]')].find((b) => {
        if (!b.offsetParent || b.disabled || b.closest('#pb-bot, #pb-league')) return false;
        const t = stripSym((b.innerText || '').split(/\n/)[0] || '');
        return /^(?:my\s*builds?|mis\s*builds?|我的构筑)(\s*[\(\[]?\d+[\)\]]?)?$/i.test(t);
      }) || null;
    } catch { return null; }
  }

  function findWithBuildFilterDOM(scope = document) {
    try {
      const stripSym = (s) => String(s || '').replace(/[^\p{L}\p{N}\s\(\)\[\]-]/gu, ' ').replace(/\s+/g, ' ').trim();
      return [...(scope || document).querySelectorAll('button, [role="tab"], [role="button"], label')].find((b) => {
        if (!b.offsetParent || b.disabled || b.closest('#pb-bot, #pb-league') || b.children.length > 3) return false;
        const t = stripSym((b.innerText || '').replace(/\n/g, ' '));
        return /^(?:with\s*a\s*build|with\s*build)(\s*[\(\[]?\d+[\)\]]?)?$/i.test(t);
      }) || null;
    } catch { return null; }
  }

  function isRentalBuildsTabActive(scope = document) {
    try {
      const stripSym = (s) => String(s || '').replace(/[^\p{L}\p{N}\s\(\)\[\]-]/gu, ' ').replace(/\s+/g, ' ').trim();
      return [...(scope || document).querySelectorAll('button, [role="tab"], [role="button"]')].some((b) => {
        if (!b.offsetParent || b.closest('#pb-bot, #pb-league') || !isElemActive(b)) return false;
        const t = stripSym((b.innerText || '').split(/\n/)[0] || '');
        return /^(?:rental|rentals?|rental\s*builds?|community|popular|alquiler|租借)(\s*[\(\[]?\d+[\)\]]?)?$/i.test(t);
      });
    } catch { return false; }
  }

  function harvestBuildsDOM(cache, opts = {}) {
    // Passive calls on the Builds overview list page (no individual Pokémon build popup open) MUST NOT create bogus "Builds · Selected Plan" entries!
    if (!opts.inPopup) {
      const openPop = findVisibleBuildPopups().find((p) => /'s\s+build\s+plan|’s\s+build\s+plan|starting\s*attack|active\s*plan/i.test(p.innerText || ''));
      if (!openPop) return 0;
      opts = { ...opts, root: openPop, inPopup: true };
    }
    const root = opts.root || findBuildContainer();
    if (!root) return 0;
    // Stay strictly on "My Builds" — never harvest Rental / Community builds into the player's own builds cache
    if (isRentalBuildsTabActive(root) || isRentalBuildsTabActive(document)) return 0;
    let hits = 0;
    const monPicker = opts.inPopup ? null : findBuildMonPickerDOM(root, cache);
    const inMonPicker = (el) => !!(monPicker?.container && (monPicker.container === el || monPicker.container.contains(el)));
    const activeMon = (opts.partner || opts.partnerKey)
      ? { key: normId(opts.partnerKey || opts.partner), name: opts.partner || titleCase(opts.partnerKey || '') }
      : detectActiveBuildMon(root, cache, monPicker);
    const partnerKey = activeMon.key;
    const partnerName = activeMon.name;
    if (!partnerName || NON_MON_PARTNER_RE.test(partnerName) || NON_MON_PARTNER_RE.test(partnerKey)) return 0;
    const GENERIC_BLD_RE = /^(?:builds?|build\s*plans?|build\s*planner|my\s*builds?|rental|rentals?|rental\s*builds?|community|loadouts?|lab|upgrades?|shop|items?|moves?|relics?|vitamins?|fusions?|passives?|all|active\s*build\s*plan|training\s*grounds?|构筑|配装|方案)$/i;
    const BADGE_LINE_RE = /^(?:move|item|relic|vitamin|fusion|passive|held|slot\s*\d*|lv\.?\s*\d+|max|locked|owned|equipped|selected|active|common|uncommon|rare|epic|legendary|mythic|\d+\/\d+|\d+)$/i;
    const inferTileKind = (el, txt, src) => {
      const own = `${el.className || ''} ${el.dataset?.kind || ''} ${el.dataset?.type || ''} ${el.dataset?.category || ''} ${src || ''}`.toLowerCase();
      if (/fusion|fuse/.test(own)) return 'fusion';
      if (/vitamin|\bvit\b/.test(own)) return 'vitamin';
      if (/relic/.test(own)) return 'relic';
      if (/\bmove\b|moves|attack|skill/.test(own)) return 'move';
      if (/\bfav\b|favorite/.test(own)) return 'fav';
      // Walk up up to 3 ancestors to check enclosing section class or heading (e.g. "Moves", "Vitamins", "Relics", "Held Items", "Fusions")
      let cur = el.parentElement;
      for (let i = 0; i < 4 && cur && cur !== root.parentElement; i++, cur = cur.parentElement) {
        const pc = String(cur.className || '').toLowerCase();
        if (/fusion|fuse/.test(pc)) return 'fusion';
        if (/vitamin|\bvits?\b/.test(pc)) return 'vitamin';
        if (/relic/.test(pc)) return 'relic';
        if (/moves?/.test(pc) && !/items?/.test(pc)) return 'move';
        if (/fav/.test(pc)) return 'fav';
        const secHead = cur.querySelector(':scope > h2, :scope > h3, :scope > h4, :scope > [class*="head"], :scope > [class*="title"], :scope > [class*="lbl"], :scope > [class*="label"]');
        const ht = (secHead?.innerText || '').trim();
        if (ht && ht.length <= 36) {
          if (/fusion|融合/i.test(ht)) return 'fusion';
          if (/vitamin|营养|维生素/i.test(ht)) return 'vitamin';
          if (/relic|遗物/i.test(ht)) return 'relic';
          if (/move|技能|招式/i.test(ht)) return 'move';
          if (/fav|收藏/i.test(ht)) return 'fav';
          if (/item|held|道具|装备/i.test(ht)) return 'item';
        }
      }
      if (/\bfusion\b/i.test(txt)) return 'fusion';
      if (/\bvitamin\b/i.test(txt)) return 'vitamin';
      if (/\brelic\b/i.test(txt)) return 'relic';
      if (/\bmove\b/i.test(txt)) return 'move';
      return 'item';
    };
    const partnerImg = (() => {
      try {
        const imgs = [...root.querySelectorAll('img')].filter((im) => im.offsetParent && im.src && !im.closest('#pb-bot, #pb-league'));
        const hit = partnerKey ? imgs.find((im) => normId(im.alt || '') === partnerKey || (im.src || '').toLowerCase().includes(partnerKey)) : null;
        return hit?.src || '';
      } catch { return ''; }
    })();
    const parseTileItem = (el, buildNameNorm) => {
      if (!el || !el.offsetParent || el.closest('#pb-bot, #pb-league') || inMonPicker(el) || isForbiddenBuildClick(el)) return null;
      const cls = String(el.className || '').toLowerCase();
      if (/\btab\b|\bnav\b|\bheader\b|\bhdr\b/.test(cls)) return null;
      const r = el.getBoundingClientRect();
      if (r.width < 20 || r.height < 20 || r.width > 420 || r.height > 220) return null;
      const txt = (el.innerText || '').trim();
      const lines = txt.split(/\n/).map((l) => l.replace(/[✓✔🔒✨★☆⭐]/g, '').trim()).filter((l) => l && !BADGE_LINE_RE.test(l));
      const img = el.querySelector?.('img');
      const icon = img?.src || '';
      const srcStem = icon ? (icon.split('/').pop() || '').replace(/\.[a-z0-9]+(\?.*)?$/i, '').replace(/[_-]?(icon|item|move|small|thumb)$/i, '') : '';
      const attrRaw = el.dataset?.name || el.dataset?.item || el.dataset?.move || el.dataset?.id || el.getAttribute('title') || el.getAttribute('aria-label') || img?.alt || el.querySelector('[title]')?.getAttribute('title') || srcStem || '';
      const headNm = (el.querySelector('h3, h4, b, strong, [class*="name"], [class*="title"]')?.innerText || '').replace(/[✓✔🔒✨★☆⭐]/g, '').trim();
      let nm = (headNm && !BADGE_LINE_RE.test(headNm) ? headNm : '') || lines[0] || (attrRaw ? resolveItemDisplayName(attrRaw, cache) : '');
      nm = String(nm || '').replace(/[✓✔🔒✨★☆⭐]/g, '').trim();
      if (!nm || nm.length < 2 || nm.length > 38 || !STARTS_CAP_RE.test(nm) || LEAGUE_UI_SKIP.test(nm) || BUILD_CLICK_DENY_RE.test(nm) || /^\d+$/.test(nm) || GENERIC_BLD_RE.test(nm)) return null;
      const k = normId(el.dataset?.id || el.dataset?.item || el.dataset?.move || nm);
      if (!k || k === buildNameNorm || (partnerKey && k === partnerKey)) return null;
      const displayName = window.__pbItemNames?.[k] || cache.lab?.[k]?.name || nm;
      const isPlannedOrSelected = /\bon\b|\bsel|\bactive\b|\bbp-on\b|\bplanned\b|\bin-plan\b|\bequip/.test(cls) || !!el.querySelector('.bp-on, .bp-badge, [class*="check"], [class*="selected"]');
      const isLocked = /\block|unowned|missing|buy/.test(cls) || txt.includes('🔒') || /locked|buy|unlock|stardust|dust/i.test(txt) || (parseFloat(getComputedStyle(el).opacity) < 0.72 && !isPlannedOrSelected);
      const cm = /(\d[\d,]*)\s*(?:stardust|dust|polvo|星尘|✦)?/i.exec(txt);
      const cost = isLocked && cm ? +cm[1].replace(/,/g, '') : 0;
      const labEntry = cache.lab?.[k];
      return {
        key: k,
        name: displayName,
        kind: inferTileKind(el, txt, icon),
        icon,
        owned: !isLocked && !(labEntry && !labEntry.maxed && labEntry.level === 0),
        locked: isLocked,
        cost: cost || labEntry?.cost || 0,
        isPlannedOrSelected,
      };
    };

    // Pass 1: Multi-plan cards layout inside the selected Pokémon's "Builds" subscreen (each card = 1 Plan for this Pokémon)
    let multiCardCount = 0;
    try {
      const cardGroups = new Map();
      root.querySelectorAll('div, li, article, section').forEach((box) => {
        if (!box.offsetParent || box.closest('#pb-bot, #pb-league') || inMonPicker(box)) return;
        const kids = [...box.children].filter((k) => {
          if (!k.offsetParent || inMonPicker(k) || isForbiddenBuildClick(k)) return false;
          const r = k.getBoundingClientRect();
          const t = (k.innerText || '').trim();
          return r.width >= 150 && r.height >= 64 && r.height <= 460 && t.length >= 6 && t.length <= 700;
        });
        if (kids.length >= 2) cardGroups.set(box, kids);
      });
      for (const kids of cardGroups.values()) {
        const parsedCards = [];
        for (const card of kids) {
          const headEl = card.querySelector('h2, h3, h4, b, strong, [class*="title"], [class*="name"]');
          const cTitle = ((headEl?.innerText || (card.innerText || '').split(/\n/)[0] || '').replace(/[✓✔🔒✨★☆⭐]/g, '').trim());
          if (!cTitle || cTitle.length < 2 || cTitle.length > 42 || LEAGUE_UI_SKIP.test(cTitle) || BUILD_CLICK_DENY_RE.test(cTitle) || GENERIC_BLD_RE.test(cTitle)) continue;
          const ck = normId(cTitle);
          const subItems = [];
          const seenK = new Set();
          card.querySelectorAll('[class*="item"], [class*="move"], [class*="slot"], [class*="chip"], [class*="tag"], [class*="relic"], [class*="vit"], [class*="icon"], [title], img[alt], span').forEach((sub) => {
            if (sub === card || sub === headEl) return;
            const target = sub.tagName === 'IMG' ? (sub.parentElement && sub.parentElement !== card ? sub.parentElement : sub) : sub;
            const it = parseTileItem(target, ck);
            if (it && !seenK.has(it.key)) { seenK.add(it.key); subItems.push(it); }
          });
          if (subItems.length >= 2) {
            const cardSel = isElemActive(card) || /\b(?:selected|active|equipped|in\s*use)\b|已装备|使用中|✓|✔|★/i.test(card.innerText || '');
            parsedCards.push({ id: cTitle, name: cTitle, partner: partnerName, partnerKey, selected: cardSel ? true : undefined, items: subItems });
          }
        }
        if (parsedCards.length >= 2) {
          for (const pc of parsedCards) {
            if (upsertBuild(cache, pc)) hits++;
            multiCardCount++;
          }
          break;
        }
      }
    } catch {}

    // Pass 2: Active / tabbed Plan view for the selected Pokémon
    const planCtrl = findBuildPlanControlsDOM(root, monPicker);
    const planTabEls = planCtrl.items.map((x) => x.el);
    const activePlan = planCtrl.activeItem;
    const nameInput = root.querySelector('input[type="text"]');
    const rawHeading = (root.querySelector('h2, h3, [class*="build-name"], [class*="plan-name"]')?.innerText || '').replace(/[✓✔🔒✨★☆⭐]/g, '').trim();
    const buildName = opts.planName
      || activePlan?.name
      || (nameInput?.value || '').trim()
      || (rawHeading && !GENERIC_BLD_RE.test(rawHeading) && !BUILD_CLICK_DENY_RE.test(rawHeading) && normId(rawHeading) !== partnerKey ? rawHeading : '')
      || (multiCardCount ? '' : (partnerName ? 'Selected Plan' : 'Active Build Plan'));

    if (buildName && !BUILD_CLICK_DENY_RE.test(buildName)) {
      const items = [];
      const seen = new Set();
      const bNorm = normId(buildName);
      const scanTile = (el) => {
        if (seen.has(el) || planTabEls.includes(el) || inMonPicker(el)) return;
        const it = parseTileItem(el, bNorm);
        if (!it) return;
        const inSlotArea = opts.inPopup || !!el.closest('[class*="slot"], [class*="selected"], [class*="plan"], [class*="build"], [class*="bp-"], [class*="list"], [class*="grid"], [class*="moves"], [class*="items"], [class*="relic"], [class*="vit"]');
        if (!it.isPlannedOrSelected && !inSlotArea) return;
        seen.add(el);
        if (!items.some((x) => x.key === it.key)) items.push(it);
      };
      for (const sel of ['[class*="bp-"] [class*="card"], [class*="bp-"] [class*="slot"], [class*="bp-"] [class*="item"], [class*="bp-"] [class*="chip"], [class*="build"] [class*="card"], [class*="build"] [class*="item"], [class*="build"] [class*="slot"], [class*="plan"] [class*="card"], [class*="plan"] [class*="item"], [class*="plan"] [class*="slot"]']) {
        try { root.querySelectorAll(sel).forEach(scanTile); } catch {}
      }
      if (items.length < 2) {
        try {
          root.querySelectorAll('div, button, li, span').forEach((el) => {
            const r = el.getBoundingClientRect();
            if (r.width >= 24 && r.width <= 320 && r.height >= 20 && r.height <= 160 && (el.querySelector('img, canvas, svg') || /\b(slot|chip|tag|pill|item|move|relic|vit|bp-)\b/i.test(String(el.className || '')))) scanTile(el);
          });
        } catch {}
      }
      // When inside a build editor popup that displays both selected/planned items AND a full unselected catalog,
      // prefer the explicitly planned/selected items so the Build View reflects the actual build rather than unselected catalog items.
      const plannedOnly = items.filter((x) => x.isPlannedOrSelected);
      const finalItems = (opts.inPopup && plannedOnly.length >= 2 && items.length > plannedOnly.length + 4) ? plannedOnly : items;
      const selFlag = opts.markSelected === true ? true : (opts.markSelected === false ? false : (activePlan?.selected || (!planCtrl.items.length && !multiCardCount) ? true : undefined));
      if (finalItems.length || activePlan) {
        if (upsertBuild(cache, { id: buildName, name: buildName, partner: partnerName, partnerKey, partnerIcon: partnerImg, selected: selFlag, items: finalItems })) hits++;
      }
    }
    // Also register discovered selectable plan names for this Pokémon
    for (const pi of planCtrl.items) {
      const tn = pi.name;
      if (tn && tn.length >= 2 && tn.length <= 36 && !GENERIC_BLD_RE.test(tn) && !BUILD_CLICK_DENY_RE.test(tn) && normId(tn) !== partnerKey) {
        const isSel = opts.markSelected === false ? undefined : (pi.selected ? true : undefined);
        if (upsertBuild(cache, { id: tn, name: tn, partner: partnerName, partnerKey, selected: isSel, items: [] })) hits++;
      }
    }
    return hits;
  }

  function startStardustGrind(leagueData, achData, syncBot, specificItem = null) {
    if (!cfg.preTuneSnap) {
      cfg.preTuneSnap = {
        goalMode: cfg.goalMode || 'auto',
        prioStats: [...prioList()],
        stayAtPortal: !!cfg.stayAtPortal,
        portalLeaveHp: cfg.portalLeaveHp ?? 40,
        bossAtMin: cfg.bossAtMin ?? 4,
        bossSeals: cfg.bossSeals ?? 3,
        rifts: !!cfg.rifts,
        saveIncense3: !!cfg.saveIncense3,
        autoRestart: !!cfg.autoRestart,
        autoDifficulty: !!cfg.autoDifficulty,
        getMons: !!cfg.getMons,
        hunt: !!cfg.hunt,
        freeCage: !!cfg.freeCage,
        enterOvertime: !!cfg.enterOvertime,
        useNpc: !!cfg.useNpc,
      };
    }
    const topItem = specificItem || achData.doable[0] || null;
    const topRun = !specificItem ? achData.dustRuns[0] : null;
    const tags = topItem ? [...topItem.p.tags] : [];
    const types = topItem ? [...topItem.p.reqTypes] : [];
    const partner = topItem?.bestMon?.name || topRun?.mon?.name || '';
    const dustLbl = topItem?.ach.dust ? `+${topItem.ach.dust} Dust` : (topRun?.totalDust ? `+${topRun.totalDust} Dust` : 'Boss + Rift Dust');
    cfg.goalMode = 'stardust';
    cfg.autoDifficulty = true;                   // Hard / Nightmare multiply Stardust
    cfg.bossSeals = 3;                           // 3 Seals maximize Boss Stardust
    cfg.rifts = true;
    cfg.saveIncense3 = true;
    cfg.autoRestart = true;
    cfg.bossAtMin = tags.includes('runs') ? 10 : 4;
    cfg.stayAtPortal = !!(tags.includes('heal') || tags.includes('survive') || tags.includes('catch') || topItem?.p.oneRun);
    const prio = new Set(['damage', 'attackSpeed']);
    if (tags.includes('heal')) prio.add('survival');
    if (tags.includes('gold')) { prio.add('gold'); prio.add('luck'); }
    if (tags.includes('catch')) prio.add('luck');
    if (tags.includes('crit')) prio.add('crit');
    if (tags.includes('fusion') || tags.includes('level')) prio.add('xpGain');
    cfg.prioStats = [...prio];
    const dustTargets = [];
    if (topItem) {
      dustTargets.push({
        id: `dust:${topItem.key}`,
        kind: 'dust',
        name: topItem.ach.name,
        reqText: topItem.ach.desc || topItem.ach.name,
        cur: topItem.ach.cur || 0,
        max: topItem.ach.max || 0,
        dust: topItem.ach.dust || 0,
        oneRun: !!topItem.p.oneRun,
        tags, types,
        goalMode: topItem.p.goalMode || 'stardust',
      });
    }
    if (topRun?.items?.length) {
      for (const ex of topRun.items) {
        if (topItem && ex.key === topItem.key) continue;
        if (dustTargets.length >= 10) break;
        dustTargets.push({ id: `dust:${ex.key}`, kind: 'dust', name: ex.ach.name, reqText: ex.ach.desc || ex.ach.name, cur: ex.ach.cur || 0, max: ex.ach.max || 0, dust: ex.ach.dust || 0, oneRun: !!ex.p.oneRun, tags: ex.p.tags || [], types: ex.p.reqTypes || [], goalMode: ex.p.goalMode || 'stardust' });
      }
    }
    cfg.leagueTarget = {
      name: topItem ? `⭐ ${topItem.ach.name} (${dustLbl})` : `⭐ Stardust Grind (${dustLbl})`,
      goalLabel: `⭐ Stardust Grind (+${(achData.totalAvailDust || 0).toLocaleString()} Dust left)`,
      goalPct: achData.all.length ? Math.round(((achData.all.length - achData.doable.length) / achData.all.length) * 100) : 0,
      achKey: topItem?.key || '',
      partner,
      map: topItem?.p.reqMap || '',
      diff: topItem?.p.reqDiff || '',
      reqText: topItem ? (topItem.ach.desc || topItem.ach.name) : 'Hard/Nightmare + 3 Seals + Fused Rifts for max Stardust',
      tags, types,
      oneRun: !!topItem?.p.oneRun,
      goalMode: 'stardust',
      targets: dustTargets,
    };
    save();
    if (typeof syncBot === 'function') syncBot();
    log(`Stardust Grind active: ${cfg.leagueTarget.name}`);
  }

  // One-click tune bot settings for a chosen League challenge or roadmap step
  function applyLeagueTune(target, syncBot) {
    if (!target) {
      cfg.leagueTarget = null;
      if (cfg.preTuneSnap && typeof cfg.preTuneSnap === 'object') {
        Object.assign(cfg, cfg.preTuneSnap, { prioStats: Array.isArray(cfg.preTuneSnap.prioStats) ? [...cfg.preTuneSnap.prioStats] : [] });
        cfg.preTuneSnap = null;
      } else {
        cfg.goalMode = 'auto';
      }
      save();
      if (typeof syncBot === 'function') syncBot();
      log('Cleared League target (restored settings)');
      return;
    }
    if (!cfg.preTuneSnap) {
      cfg.preTuneSnap = {
        goalMode: cfg.goalMode || 'auto',
        prioStats: [...prioList()],
        stayAtPortal: !!cfg.stayAtPortal,
        portalLeaveHp: cfg.portalLeaveHp ?? 40,
        bossAtMin: cfg.bossAtMin ?? 4,
        bossSeals: cfg.bossSeals ?? 3,
        rifts: !!cfg.rifts,
        saveIncense3: !!cfg.saveIncense3,
        autoRestart: !!cfg.autoRestart,
        autoDifficulty: !!cfg.autoDifficulty,
        getMons: !!cfg.getMons,
        hunt: !!cfg.hunt,
        freeCage: !!cfg.freeCage,
        enterOvertime: !!cfg.enterOvertime,
        useNpc: !!cfg.useNpc,
      };
    }
    const tags = target.tags || [];
    const types = target.types || [];
    cfg.leagueTarget = {
      name: target.name,
      goalLabel: target.goalLabel || cfg.leagueGoal?.label || '',
      goalPct: target.goalPct ?? null,
      partner: target.partner || '',
      map: target.map || '',
      diff: target.diff || '',
      wantedMon: target.wantedMon || '',
      reqText: target.reqText || '',
      tags, types, oneRun: !!target.oneRun,
      goalMode: target.goalMode || 'auto',
      targets: Array.isArray(target.targets) ? target.targets.slice(0, 15) : [],
      focusedId: target.focusedId || target.targets?.[0]?.id || '',
      totalStacked: target.totalStacked || (Array.isArray(target.targets) ? target.targets.length : 0),
    };
    cfg.goalMode = target.goalMode || 'auto';
    const prio = new Set();
    // Goal-tailored run pacing + stat priority
    if (cfg.goalMode === 'heal' || tags.includes('heal')) {
      prio.add('survival'); cfg.stayAtPortal = true; cfg.bossAtMin = 2; cfg.portalLeaveHp = 35;
    }
    if (cfg.goalMode === 'gold' || tags.includes('gold')) {
      prio.add('gold'); prio.add('luck'); cfg.stayAtPortal = true; cfg.bossAtMin = 2; cfg.portalLeaveHp = 35;
    }
    if (cfg.goalMode === 'catch' || tags.includes('catch') || tags.includes('shiny')) {
      prio.add('luck'); cfg.getMons = true; cfg.hunt = true; cfg.freeCage = true;
      cfg.rifts = true; cfg.stayAtPortal = true; cfg.bossAtMin = 2; cfg.portalLeaveHp = 30;
    }
    if (cfg.goalMode === 'fusion' || tags.includes('fusion')) {
      prio.add('xpGain'); cfg.useNpc = true; cfg.bossAtMin = 3;
    }
    if (cfg.goalMode === 'clear' || tags.includes('clear')) {
      prio.add('damage'); prio.add('attackSpeed'); prio.add('survival');
      cfg.autoDifficulty = true; cfg.bossSeals = 3;
    }
    if (cfg.goalMode === 'runs' || tags.includes('runs')) {
      cfg.bossAtMin = 10; cfg.autoRestart = true; cfg.stayAtPortal = false;
      cfg.enterOvertime = false; cfg.rifts = false;
    }
    if (tags.includes('crit')) prio.add('crit');
    if (tags.includes('survive') || target.oneRun) {
      cfg.stayAtPortal = true; cfg.bossAtMin = Math.min(cfg.bossAtMin || 4, 2); cfg.portalLeaveHp = Math.min(cfg.portalLeaveHp || 40, 35);
    }
    if (prio.size) cfg.prioStats = [...prio];
    save();
    if (typeof syncBot === 'function') syncBot();
    log(`League tuned: ${target.name} (${cfg.goalMode})`);
  }

  function initLeaguePlanner(syncBot) {
    if (document.getElementById('pb-league')) return null;
    const el = document.createElement('div');
    el.id = 'pb-league';
    el.innerHTML = `
      <style>
        #pb-league{position:fixed;top:12px;left:12px;z-index:2147483646;width:340px;max-height:calc(100vh - 24px);overflow:hidden;display:flex;flex-direction:column;
          background:rgba(15,18,28,.95);color:#e8eaf2;font:12px/1.4 system-ui,"Segoe UI",sans-serif;border-radius:10px;
          box-shadow:0 8px 28px rgba(0,0,0,.55);border:1px solid rgba(110,168,255,.26);user-select:none;box-sizing:border-box}
        #pb-league *{box-sizing:border-box}
        #pb-league button{width:auto;min-width:0;max-width:none;height:auto;margin:0;line-height:1.25;white-space:nowrap;font-family:inherit;display:inline-flex;align-items:center;justify-content:center}
        #pb-league .lhd{display:flex;align-items:center;gap:6px;padding:8px 10px;cursor:move;background:rgba(66,120,255,.15);border-bottom:1px solid rgba(255,255,255,.07)}
        #pb-league .lhd b{flex:1;font-size:12.5px;color:#dce8ff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
        #pb-league .lhd .lbadge{flex:0 0 auto;font-size:10.5px;padding:1px 6px;border-radius:10px;background:rgba(47,158,90,.28);color:#b9f6cd;border:1px solid rgba(47,158,90,.45);white-space:nowrap}
        #pb-league .lhd button{flex:0 0 auto;background:none;border:0;color:#c9d6f5;font-size:13px;cursor:pointer;padding:0 4px}
        #pb-league.closed .lbody{display:none}
        #pb-league .lbody{padding:8px 10px;display:flex;flex-direction:column;gap:7px;overflow-y:auto;max-height:calc(100vh - 76px)}
        #pb-league .lbar{display:flex;gap:5px;align-items:center}
        #pb-league .lbtn{padding:4px 8px;border-radius:6px;border:1px solid #445070;background:#252c40;color:#dce8ff;font-size:11px;cursor:pointer;flex:1 1 auto}
        #pb-league .lbtn:hover{background:#313b56;border-color:#6d84bd}
        #pb-league .lbtn.pri{background:#1d5e36;border-color:#2f9e5a;color:#eafff0;font-weight:600}
        #pb-league .lbtn.pri:hover{background:#257444}
        #pb-league .lbtn.act{background:#29497a;border-color:#6ea8ff;color:#e8f2ff;font-weight:600}
        #pb-league .lbtn.run{background:#5a3796;border-color:#9b72f2;color:#f3ebff;font-weight:600}
        #pb-league .lbtn.run:hover{background:#6d45b3}
        #pb-league .lbtn.stop{background:#8c2828;border-color:#e05252;color:#ffe6e6;font-weight:600}
        #pb-league .lbtn.stop:hover{background:#a83232}
        #pb-league .lbtn.sm{flex:0 0 auto;width:auto;padding:2px 8px;font-size:10.5px;border-radius:5px}
        #pb-league .lacts{display:inline-flex;gap:4px;align-items:center;flex:0 0 auto}
        #pb-league .ltabs{display:grid;grid-template-columns:repeat(4,1fr);gap:3px;background:rgba(255,255,255,.04);padding:3px;border-radius:7px}
        #pb-league .ltab{padding:4px 2px;border-radius:5px;border:0;background:transparent;color:#9aa5c4;font-size:10.5px;font-weight:600;cursor:pointer}
        #pb-league .ltab.on{background:#2c3652;color:#fff;box-shadow:0 1px 4px rgba(0,0,0,.35)}
        #pb-league .lpills{display:flex;flex-wrap:wrap;gap:4px}
        #pb-league .lpill{padding:2px 7px;border-radius:12px;border:1px solid #3c4663;background:#202638;color:#b2bddb;font-size:10.5px;cursor:pointer}
        #pb-league .lpill.on{background:#29497a;border-color:#6ea8ff;color:#fff;font-weight:600}
        #pb-league .lpill .px{margin-left:4px;opacity:.7;font-weight:700}
        #pb-league .lrow{display:flex;align-items:center;gap:5px}
        #pb-league .lrow span{color:#9aa5c4;font-size:11px;flex:0 0 auto}
        #pb-league select,#pb-league .lsearch{flex:1;min-width:0;width:100%;background:#22283a;color:#e8eaf2;border:1px solid #424d6b;border-radius:5px;padding:3px 6px;font:11.5px system-ui;margin:0}
        #pb-league .lsearch::placeholder{color:#7682a4}
        #pb-league .lstats{display:grid;grid-template-columns:repeat(4,1fr);gap:4px;text-align:center}
        #pb-league .lstat{background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.07);border-radius:6px;padding:3px 2px}
        #pb-league .lstat b{display:block;font-size:12.5px;color:#fff}
        #pb-league .lstat span{font-size:9.5px;color:#8f9bb8}
        #pb-league .ltgt{background:rgba(47,158,90,.16);border:1px solid rgba(47,158,90,.42);border-radius:6px;padding:5px 7px;display:flex;align-items:center;gap:6px;font-size:11px}
        #pb-league .ltgt div{flex:1;min-width:0;overflow:hidden}
        #pb-league .ltgt b{color:#c9f7d8}
        #pb-league .llist{display:flex;flex-direction:column;gap:5px}
        #pb-league .lcard{background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);border-radius:7px;padding:6px 8px;display:flex;flex-direction:column;gap:3px}
        #pb-league .lcard.hi{border-color:rgba(110,168,255,.42);background:rgba(66,120,255,.1)}
        #pb-league .lcard.tuned{border-color:rgba(63,215,105,.55);background:rgba(47,158,90,.12)}
        #pb-league .lcard-top{display:flex;align-items:center;justify-content:space-between;gap:8px}
        #pb-league .lcard-top b{flex:1;min-width:0;font-size:12px;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
        #pb-league .lstep{display:flex;gap:6px;align-items:flex-start;padding:5px 7px;border-radius:6px;background:rgba(255,255,255,.035);border-left:3px solid #445070}
        #pb-league .lstep.now{border-left-color:#3fd769;background:rgba(47,158,90,.09)}
        #pb-league .lstep.done{border-left-color:#6ea8ff;opacity:.75}
        #pb-league .lstep-n{flex:0 0 auto;font-size:10px;font-weight:700;padding:1px 5px;border-radius:4px;background:rgba(255,255,255,.09);color:#dce8ff;margin-top:1px}
        #pb-league .lstep-b{flex:1;min-width:0}
        #pb-league .lstep-b b{display:block;font-size:11.5px;color:#fff}
        #pb-league .lprog{height:4px;border-radius:3px;background:rgba(255,255,255,.08);overflow:hidden;margin-top:2px}
        #pb-league .lprog i{display:block;height:100%;background:linear-gradient(90deg,#2f9e5a,#6ea8ff)}
        #pb-league .ltags{display:flex;flex-wrap:wrap;gap:3px}
        #pb-league .ltag{font-size:9.5px;padding:1px 5px;border-radius:4px;background:rgba(255,255,255,.08);color:#c2cbe6}
        #pb-league .ltag.ok{background:rgba(47,158,90,.24);color:#b9f6cd}
        #pb-league .ltag.warn{background:rgba(245,166,35,.22);color:#ffd98e}
        #pb-league .ltag.blk{background:rgba(214,69,69,.24);color:#ffb3b3}
        #pb-league .ltag.dust{background:rgba(192,132,252,.22);color:#e9d5ff;border:1px solid rgba(192,132,252,.35);font-weight:600}
        #pb-league .lsub{font-size:11px;color:#a9b3cf;line-height:1.35;white-space:normal;overflow-wrap:anywhere;word-break:break-word}
        #pb-league .lhint{font-size:10.5px;color:#8b96b5;background:rgba(255,255,255,.03);border:1px dashed rgba(255,255,255,.12);border-radius:6px;padding:5px 7px}
        #pb-league .bmon-strip{display:flex;flex-wrap:wrap;gap:4px}
        #pb-league .bmon-chip{padding:2px 7px;border-radius:12px;border:1px solid #3c4663;background:#202638;color:#c2cbe6;font-size:10.5px;cursor:pointer;gap:4px}
        #pb-league .bmon-chip img{width:14px;height:14px;object-fit:contain;border-radius:2px;flex:0 0 auto}
        #pb-league .bmon-chip.on{background:#29497a;border-color:#6ea8ff;color:#fff;font-weight:600}
        #pb-league .bsheet{background:rgba(66,120,255,.08);border:1px solid rgba(110,168,255,.38);border-radius:8px;padding:7px 8px;display:flex;flex-direction:column;gap:5px}
        #pb-league .bsheet-hd{display:flex;align-items:center;gap:7px}
        #pb-league .bsheet-ico{width:28px;height:28px;border-radius:6px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.12);object-fit:contain;flex:0 0 auto;padding:2px}
        #pb-league .bsheet-ttl{flex:1;min-width:0}
        #pb-league .bsheet-ttl b{display:block;font-size:12.5px;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
        #pb-league .bsheet-ttl span{display:block;font-size:10.5px;color:#9eb0d8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
        #pb-league .bsec{font-size:9.5px;font-weight:700;letter-spacing:.4px;text-transform:uppercase;color:#8fa6d4;margin-top:3px;display:flex;align-items:center;justify-content:space-between}
        #pb-league .bgrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px}
        #pb-league .btile{display:flex;align-items:center;gap:5px;padding:4px 6px;border-radius:5px;background:rgba(255,255,255,.045);border:1px solid rgba(255,255,255,.08);border-left:3px solid #445070;min-width:0}
        #pb-league .btile.ok{border-left-color:#3fd769}
        #pb-league .btile.dust{border-left-color:#c084fc;background:rgba(192,132,252,.08)}
        #pb-league .btile.warn{border-left-color:#f5a623;background:rgba(245,166,35,.07)}
        #pb-league .btile img{width:16px;height:16px;object-fit:contain;flex:0 0 auto;border-radius:2px}
        #pb-league .btile .bnm{flex:1;min-width:0;font-size:10.5px;color:#e8eefc;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
        #pb-league .btile .bst{flex:0 0 auto;font-size:9.5px;font-weight:600;color:#9aa5c4}
        #pb-league .btile.ok .bst{color:#86efac}
        #pb-league .btile.dust .bst{color:#e9d5ff}
        #pb-league .btile.warn .bst{color:#ffd98e}
        #pb-league .bscroll{max-height:270px;overflow-y:auto;display:flex;flex-direction:column;gap:4px;padding-right:2px}
        #pb-league .bwarn{background:rgba(214,69,69,.14);border:1px solid rgba(214,69,69,.42);border-radius:6px;padding:4px 6px;font-size:10px;color:#ffc4c4;line-height:1.35;max-height:96px;overflow-y:auto}
        #pb-league .bact-bar{display:flex;flex-wrap:wrap;gap:4px}
        #pb-league .bact-pill{background:rgba(214,69,69,.18);border:1px solid rgba(255,150,150,.45);color:#ffd6d6;border-radius:10px;padding:2px 7px;font-size:10px;cursor:pointer;display:inline-flex;align-items:center;gap:3px}
        #pb-league .bact-pill:hover{background:rgba(214,69,69,.32)}
        #pb-league .bact-pill.lab{background:rgba(155,114,242,.18);border-color:rgba(180,145,255,.45);color:#e9d5ff}
        #pb-league .bact-pill.lab:hover{background:rgba(155,114,242,.32)}
        #pb-league .lgoal-hd{background:linear-gradient(135deg,rgba(47,129,247,.16),rgba(139,92,246,.14));border:1px solid rgba(110,160,255,.35);border-radius:8px;padding:7px 8px;display:flex;flex-direction:column;gap:4px}
        #pb-league .lgoal-top{display:flex;align-items:center;justify-content:space-between;gap:6px}
        #pb-league .lgoal-top b{font-size:11.5px;color:#fff}
        #pb-league .lchoices{display:flex;flex-direction:column;gap:5px}
        #pb-league .lchoice{background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.09);border-radius:7px;padding:6px 8px;display:flex;flex-direction:column;gap:3px}
        #pb-league .lchoice.top1{background:linear-gradient(135deg,rgba(47,129,247,.15),rgba(46,160,67,.12));border-color:rgba(92,166,255,.55)}
        #pb-league .lchoice.tuned{border-color:rgba(46,160,67,.75);background:rgba(46,160,67,.15)}
        #pb-league .lchoice-hd{display:flex;align-items:center;gap:6px}
        #pb-league .lrank{flex:0 0 auto;font-size:9.5px;font-weight:700;padding:1px 5px;border-radius:8px;background:rgba(255,255,255,.1);color:#d7e2ff}
        #pb-league .lchoice.top1 .lrank{background:linear-gradient(90deg,#f59e0b,#eab308);color:#141720}
        #pb-league .lchoice-hd b{flex:1;font-size:11px;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
        #pb-league .ltl{position:relative;display:flex;flex-direction:column;gap:0;padding-left:16px;margin-top:2px}
        #pb-league .ltl:before{content:'';position:absolute;left:6px;top:8px;bottom:10px;width:2px;background:linear-gradient(180deg,rgba(92,166,255,.55),rgba(255,255,255,.12))}
        #pb-league .ltl-item{position:relative;padding:0 0 6px 0}
        #pb-league .ltl-item:last-child{padding-bottom:0}
        #pb-league .ltl-dot{position:absolute;left:-15px;top:8px;width:12px;height:12px;border-radius:50%;border:2px solid #2b3552;background:#141827;display:flex;align-items:center;justify-content:center;font-size:8px;color:#fff;z-index:1}
        #pb-league .ltl-item.done .ltl-dot{background:#2ea043;border-color:#7ce38b}
        #pb-league .ltl-item.now .ltl-dot{background:#2f81f7;border-color:#93c5fd;box-shadow:0 0 6px rgba(47,129,247,.75)}
        #pb-league .ltl-item.later .ltl-dot{background:#1b2033;border-color:#5b678a}
        #pb-league .ltl-card{background:rgba(255,255,255,.035);border:1px solid rgba(255,255,255,.08);border-radius:6px;padding:5px 7px;display:flex;flex-direction:column;gap:3px}
        #pb-league .ltl-item.now .ltl-card{border-color:rgba(92,166,255,.32);background:rgba(47,129,247,.07)}
        #pb-league .lcrit{display:flex;flex-direction:column;gap:3px;margin-top:3px;padding-top:3px;border-top:1px solid rgba(255,255,255,.07)}
        #pb-league .lcrit-row{display:flex;align-items:flex-start;gap:4px;font-size:10px;color:#c9d6f2;line-height:1.35;min-width:0}
        #pb-league .lcrit-row > span:last-child{flex:1;min-width:0;white-space:normal;overflow-wrap:anywhere;word-break:break-word}
        #pb-league .lcrit-num{flex:0 0 auto;font-size:9px;font-weight:700;padding:0 4px;border-radius:6px;background:rgba(110,168,255,.18);color:#a9cbff;margin-top:1px}
        #pb-league .lsyn{font-size:10px;color:#9ed4b8;line-height:1.35;margin-top:2px;white-space:normal;overflow-wrap:anywhere;word-break:break-word}
        #pb-league .ltl-item.done .ltl-card{opacity:.72}
        #pb-league .ltl-ph{font-size:8.5px;font-weight:700;letter-spacing:.4px;padding:1px 4px;border-radius:4px;background:rgba(255,255,255,.09);color:#9fb0d8;text-transform:uppercase}
        #pb-league .ltl-item.now .ltl-ph{background:rgba(47,129,247,.25);color:#b7d7ff}
        #pb-league .ltl-item.done .ltl-ph{background:rgba(46,160,67,.25);color:#98f2a7}
        #pb-league .ldiff-bar{display:flex;align-items:center;gap:6px;padding:3px 4px;border-radius:7px;background:rgba(255,255,255,.03);border:1px solid rgba(255,255,255,.07)}
        #pb-league .ldiff-lbl{font-size:9.5px;font-weight:700;letter-spacing:.4px;text-transform:uppercase;color:#8f96b0;padding-left:3px;flex:0 0 auto}
        #pb-league .ldiff-seg{display:flex;flex:1;gap:2px;background:rgba(0,0,0,.22);padding:2px;border-radius:6px}
        #pb-league .ldiff-btn{flex:1;border:0;border-radius:4px;padding:3px 2px;background:transparent;color:#9aa1b8;font:600 10px/1.15 system-ui;cursor:pointer;transition:all .12s;text-align:center}
        #pb-league .ldiff-btn:hover{color:#e8eaf2;background:rgba(255,255,255,.06)}
        #pb-league .ldiff-btn.on{color:#fff;background:#2f81f7;box-shadow:0 1px 4px rgba(47,129,247,.35)}
        #pb-league .ldiff-btn.on[data-d="normal"]{background:#2a8a52;box-shadow:0 1px 4px rgba(42,138,82,.35)}
        #pb-league .ldiff-btn.on[data-d="hard"]{background:#c27803;box-shadow:0 1px 4px rgba(194,120,3,.35)}
        #pb-league .ldiff-btn.on[data-d="nightmare"]{background:#a8324c;box-shadow:0 1px 4px rgba(168,50,76,.35)}
        #pb-league .ldiff-btn.on[data-d="current"]{background:#4a5268;box-shadow:none}
        #pb-league .ldiff-btn.on[data-m="random"]{background:#7c4dff;box-shadow:0 1px 4px rgba(124,77,255,.35)}
        #pb-league .ldiff-btn.on[data-m="cycle"]{background:#0d9488;box-shadow:0 1px 4px rgba(13,148,136,.35)}
        #pb-league .ldiff-btn.on[data-m="specific"]{background:#2a8a52;box-shadow:0 1px 4px rgba(42,138,82,.35)}
        #pb-league .ldiff-btn.on[data-m="keep"]{background:#4a5268;box-shadow:none}
        #pb-league .lmap-pick{display:none;flex-wrap:wrap;gap:3px;padding:4px 5px;border-radius:6px;background:rgba(255,255,255,.025);border:1px solid rgba(255,255,255,.07)}
        #pb-league .lmap-pick.show{display:flex}
      </style>
      <div class="lhd"><b>🏆 Planner</b><span class="lbadge" id="pbl-badge">Menu Only</span><button type="button" class="lbtn sm stop" id="pbl-hd-stop" style="display:none" title="Stop Auto-Run">⏹ Stop</button><button id="pbl-tog" title="Expand / Collapse (F1)">▸</button></div>
      <div class="lbody">
        <div class="lstats" id="pbl-stats"></div>
        <div class="lbar">
          <button type="button" class="lbtn pri" id="pbl-scan" title="Auto-cycle League -> Dust (Achievements) -> Builds -> Lab and return to menu">🔍 Scan All Screens</button>
          <button type="button" class="lbtn sm" id="pbl-clear" title="Click twice to clear cached scan data">↺</button>
        </div>
        <div class="ldiff-bar" title="Difficulty selected when Auto-Run starts Classic matches">
          <span class="ldiff-lbl">Run Diff</span>
          <div class="ldiff-seg" id="pbl-rdiff">
            <button type="button" class="ldiff-btn" data-d="highest" title="Auto-select highest unlocked difficulty">Auto</button>
            <button type="button" class="ldiff-btn" data-d="normal" title="Always select Normal">Normal</button>
            <button type="button" class="ldiff-btn" data-d="hard" title="Always select Hard">Hard</button>
            <button type="button" class="ldiff-btn" data-d="nightmare" title="Always select Nightmare">Nightmare</button>
            <button type="button" class="ldiff-btn" data-d="current" title="Leave difficulty unchanged">Keep</button>
          </div>
        </div>
        <div class="ldiff-bar" title="Map selected when Auto-Run starts Classic matches (Specific also filters League/Dust recommendations to that map)">
          <span class="ldiff-lbl">Run Map</span>
          <div class="ldiff-seg" id="pbl-rmap">
            <button type="button" class="ldiff-btn" data-m="auto" title="Auto-pick optimal map from active League/Catch/Shiny/Dust challenge">Auto</button>
            <button type="button" class="ldiff-btn" data-m="random" title="Pick a random unlocked map each run">Random</button>
            <button type="button" class="ldiff-btn" data-m="cycle" title="Cycle through unlocked maps in order each run">Cycle</button>
            <button type="button" class="ldiff-btn" data-m="specific" title="Pick a specific map (and tailor League/Dust recommendations to it)">Pick</button>
            <button type="button" class="ldiff-btn" data-m="keep" title="Keep current map selection unchanged">Keep</button>
          </div>
        </div>
        <div class="lmap-pick" id="pbl-rmap-list"></div>
        <div class="ltabs" id="pbl-tabs">
          <button type="button" class="ltab" data-tab="league">🏆 League</button>
          <button type="button" class="ltab" data-tab="dust">⭐ Dust</button>
          <button type="button" class="ltab" data-tab="builds">🔧 Builds</button>
          <button type="button" class="ltab" data-tab="lab">🧪 Lab</button>
        </div>
        <div id="pbl-tgt"></div>
        <div id="pbl-pane"></div>
        <div class="lhint" id="pbl-note"></div>
      </div>`;
    document.documentElement.appendChild(el);
    const L = (id) => el.querySelector('#' + id);

    let cache = loadLeagueCache();
    harvestSaveAndBundle(cache);
    harvestAchSaveAndBundle(cache);
    resolveMysteryMonsFromDex(cache);
    saveLeagueCache(cache);
    // Warm up the cached PokéAPI Dex list once (single tiny request, cached 30 days) and retroactively resolve any "??? #N" entries
    ensurePokeApiDex(() => {
      const n = resolveMysteryMonsFromDex(cache);
      if (n > 0) {
        saveLeagueCache(cache);
        try { render(); } catch {}
        log(`Resolved ${n} "???" Pokémon via PokéAPI`);
      }
    });
    let scanning = null;                         // null | 'league' | 'ach' | 'builds' | 'all'
    let scanStage = '';                          // Current stage label during Scan All Screens
    let scanRunId = 0;
    let query = '';
    let dustQuery = '';
    let labQuery = '';
    let buildSheetCat = 'all';                   // all | move | vitamin | fusion | item | relic | missing
    const normPickerKind = (k) => (k === 'all_league' || k === 'all_shinies') ? k : 'custom';
    let pickerKind = cfg.leagueGoal?.kind ? normPickerKind(cfg.leagueGoal.kind) : 'all_league';
    let clearArmUntil = 0;                       // 2-click confirmation timestamp for Clear button
    let tlExpanded = false;                      // Whether League Roadmap timeline shows all steps
    let mapPickOpen = false;                     // Whether the specific map picker list is currently expanded

    // Shared Builds subscreen scanner: stays on "My Builds", opens each Pokémon's build popup, scans its plans/items, closes the popup (Esc / Close), and moves to the next Pokémon.
    const scanBuildsSubscreenCore = ({ targetMonKey = '', activeOnly = false, alive, onProgress, onDone }) => {
      // Dispatch EXACTLY ONE Escape keypress (on document, which bubbles once to window — never multi-target!)
      const sendEscapeKey = () => {
        const opts = { key: 'Escape', code: 'Escape', keyCode: 27, which: 27, bubbles: true, cancelable: true };
        try { document.dispatchEvent(new KeyboardEvent('keydown', opts)); } catch {}
        try { document.dispatchEvent(new KeyboardEvent('keyup', opts)); } catch {}
      };
      const selectOption = (ctrl, item) => {
        if (!item) return false;
        try {
          if (ctrl.kind === 'select' && ctrl.el?.isConnected && !isForbiddenBuildClick(ctrl.el)) {
            ctrl.el.value = item.value;
            ctrl.el.dispatchEvent(new Event('input', { bubbles: true }));
            ctrl.el.dispatchEvent(new Event('change', { bubbles: true }));
            return true;
          } else if (item.el?.isConnected) {
            return safeClickBuildCard(item.el);
          }
        } catch {}
        return false;
      };
      const clickPopupCloseBtn = (popup) => {
        if (!popup || !popup.isConnected) return false;
        const btn = [...popup.querySelectorAll('button, [role="button"]')].find((b) => {
          if (!b.offsetParent || b.disabled || b.closest('#pb-bot, #pb-league')) return false;
          const t = (b.innerText || '').trim();
          const aria = (b.getAttribute('aria-label') || '').trim();
          const cls = String(b.className || '').toLowerCase();
          if (/main\s*menu|home|play|start|training|delete|reset/i.test(t)) return false;
          return /^([✓✔←‹<]\s*)?(ready|close|back|done|ok|volver|cerrar|返回|关闭|完成|✕|×|✖|←)$/i.test(t) || /^(close|back|dismiss|ready)$/i.test(aria) || /\bclose\b|\bback\b|\bdismiss\b/.test(cls);
        });
        if (btn) { try { btn.click(); } catch {} return true; }
        return false;
      };
      const closeOpenedPopup = (newPopup, beforePopups, hadPicker, cb) => {
        const getNewPop = () => {
          if (newPopup && !beforePopups.has(newPopup) && newPopup.isConnected && newPopup.offsetParent) return newPopup;
          return findVisibleBuildPopups().find((p) => !beforePopups.has(p)) || null;
        };
        const pickerGone = () => hadPicker && !(findBuildMonPickerDOM(findBuildContainer() || document, cache)?.items?.length >= 1);
        const stillOpen = () => !!getNewPop() || pickerGone();
        const atMenu = () => !!document.querySelector('button.mm-item.play')?.offsetParent;
        if (!stillOpen() || atMenu()) { cb(); return; }

        // 1) Prefer clicking the Close/Back button scoped strictly inside the newly opened popup (cannot close outer Builds screen)
        const curPop = getNewPop();
        const clickedClose = curPop ? clickPopupCloseBtn(curPop) : false;
        if (!clickedClose) sendEscapeKey();      // Otherwise send ONE single Escape keypress

        setTimeout(() => {
          if (!alive() || !stillOpen() || atMenu()) { cb(); return; }
          // 2) At most ONE fallback if the popup is genuinely still open
          const remPop = getNewPop();
          if (clickedClose) sendEscapeKey();
          else if (remPop) clickPopupCloseBtn(remPop);
          setTimeout(cb, 220);
        }, 260);
      };

      const scrollHarvestBuild = (rootEl, harvestOpts, cb) => {
        if (!alive() || !rootEl) { cb(); return; }
        try { harvestBuildsDOM(cache, { ...harvestOpts, root: rootEl }); } catch {}
        const scroller = findAchScroller(rootEl);
        if (!scroller) { cb(); return; }
        const origTop = scroller.scrollTop;
        let pos = 0, hops = 0;
        const stepH = Math.max(120, Math.floor(scroller.clientHeight * 0.75));
        const tick = () => {
          if (!alive() || !scroller.isConnected) {
            try { scroller.scrollTop = origTop; } catch {}
            cb(); return;
          }
          scroller.scrollTop = pos;
          setTimeout(() => {
            if (!alive()) { cb(); return; }
            try { harvestBuildsDOM(cache, { ...harvestOpts, root: rootEl }); } catch {}
            const maxTop = scroller.scrollHeight - scroller.clientHeight;
            if (pos >= maxTop || hops >= 24) {
              try { scroller.scrollTop = origTop; } catch {}
              cb(); return;
            }
            pos = Math.min(maxTop, pos + stepH);
            hops++;
            tick();
          }, 60);
        };
        tick();
      };

      // ---- Exact PokéBonk Build Plan Popup Helpers (matches "<Pokemon>'s build plan" layout 1-to-1, 100% non-destructive) ----
      const readPopupPokemonName = (popup, fallbackName = '') => {
        if (popup) {
          try {
            const pRect = popup.getBoundingClientRect();
            for (const h of popup.querySelectorAll('h1, h2, h3, [class*="title"], [class*="head"], div, span')) {
              if (!h.offsetParent || h.closest('#pb-bot, #pb-league') || h.children.length > 2) continue;
              const r = h.getBoundingClientRect();
              if (r.top > pRect.top + 90) continue;
              const m = /^(.+?)(?:'s|’s)\s+build\s+plan$/i.exec((h.innerText || '').trim());
              if (m && m[1].trim().length >= 2 && m[1].trim().length <= 32) return m[1].trim();
            }
          } catch {}
        }
        return fallbackName || '';
      };

      // Helper: detect whether a popup tab/pill is visually active (class/aria OR solid highlight background vs dark/transparent inactive siblings)
      const isPillHighlighted = (el) => {
        if (!el) return false;
        if (isElemActive(el)) return true;
        try {
          const st = getComputedStyle(el);
          const m = /rgba?\(\s*(\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/.exec(st.backgroundColor || '');
          if (!m) return false;
          const [r, g, b, a] = [+m[1], +m[2], +m[3], m[4] == null ? 1 : +m[4]];
          if (a < 0.25) return false;
          // Active pills in PokéBonk build popup are bright white/light-gray (sub-filters) or medium slate/blue (plan & category tabs)
          const lum = 0.299 * r + 0.587 * g + 0.114 * b;
          return lum >= 58;
        } catch { return false; }
      };

      // Row 2: Individual plan pills strictly between "Active plan" and "+ New"
      const findPopupPlanRowDOM = (popup, catTop = 0) => {
        if (!popup) return { items: [], activeItem: null };
        try {
          const pRect = popup.getBoundingClientRect();
          const maxY = catTop > 0 ? catTop - 10 : pRect.top + 320;
          const strip = (s) => String(s || '').replace(/\s+/g, ' ').trim();
          const SKIP_PLAN_TXT = /^(?:active\s*plan|(?:[+＋]\s*)?new(?:\s*plan)?|add\s*notes|rename|duplicate|delete|rent|screenshot|share|ready|starting\s*attack)$/i;

          // 1) Find the "Active plan" label on Row 2 (prefer exact leaf "Active plan", fallback to prefix)
          const allLbls = [...popup.querySelectorAll('span, div, label, b, strong, h3, h4, p')].filter((el) => {
            if (!el.offsetParent || el.closest('#pb-bot, #pb-league')) return false;
            const r = el.getBoundingClientRect();
            return r.top >= pRect.top - 4 && r.bottom <= maxY && r.height <= 84 && r.width <= 420;
          });
          const actLbl = allLbls.find((el) => el.children.length === 0 && /^active\s*plan$/i.test(strip(el.innerText)))
            || allLbls.find((el) => el.children.length <= 2 && /^active\s*plan\b/i.test(strip(el.innerText)));
          if (!actLbl) return { items: [], activeItem: null };
          const actR = actLbl.getBoundingClientRect();

          // 2) Find "+ New" button on the same row (or fallback to notes input / Rename button if max plans hides "+ New")
          const newBtn = [...popup.querySelectorAll('button, [role="button"], div, span')].find((b) => {
            if (b === actLbl || !b.offsetParent || b.closest('#pb-bot, #pb-league') || b.children.length > 3) return false;
            const br = b.getBoundingClientRect();
            if (br.bottom > maxY || Math.abs(br.top - actR.top) > 56 || br.left < actR.left + 30 || br.height > 56) return false;
            return /^(?:[+＋]\s*)?new(?:\s*plan)?$/i.test(strip(b.innerText));
          }) || [...popup.querySelectorAll('input, button, [role="button"]')].find((b) => {
            if (b === actLbl || !b.offsetParent || b.closest('#pb-bot, #pb-league')) return false;
            const br = b.getBoundingClientRect();
            if (br.bottom > maxY || Math.abs(br.top - actR.top) > 56 || br.left < actR.left + 60 || br.height > 56) return false;
            const ph = (b.getAttribute?.('placeholder') || '').toLowerCase();
            return ph.includes('note') || /^(?:add\s*notes|rename|duplicate)$/i.test(strip(b.innerText));
          });
          if (!newBtn) return { items: [], activeItem: null };
          const newR = newBtn.getBoundingClientRect();
          const rowMidY = (newR.top + newR.bottom) / 2;

          // Clear the whole left "Active plan + subtitle" block without crossing over into the plan pills
          let actBlock = actLbl;
          if (actLbl.parentElement && !actLbl.parentElement.contains(newBtn) && /the\s+one\s+your\s+next\s+run/i.test(actLbl.parentElement.innerText || '')) {
            actBlock = actLbl.parentElement;
          }
          const leftBound = actBlock.getBoundingClientRect().right - 8;
          const rightBound = newR.left + 8;

          const isValidPill = (el) => {
            if (!el || !el.offsetParent || el.disabled || el.closest('#pb-bot, #pb-league')) return false;
            if (el === actLbl || el === actBlock || el === newBtn || el.contains(actLbl) || el.contains(newBtn) || actBlock.contains(el) || newBtn.contains(el)) return false;
            if (el.querySelector('img, canvas, input')) return false;
            const r = el.getBoundingClientRect();
            if (r.width < 16 || r.width > 340 || r.height < 16 || r.height > 56) return false;
            const midY = (r.top + r.bottom) / 2;
            if (Math.abs(midY - rowMidY) > 34) return false;
            if (r.left < leftBound || r.right > rightBound) return false;
            const t = strip(el.innerText);
            if (!t || t.length > 52 || SKIP_PLAN_TXT.test(t) || COPYING_SKIP_RE.test(t) || /the\s+one\s+your\s+next\s+run/i.test(t)) return false;
            return true;
          };

          // Prefer direct siblings of "+ New" inside the same flex row FIRST (never splits label+count spans and never grabs a multi-pill wrapper!)
          let pills = [];
          if (newBtn.parentElement) {
            pills = [...newBtn.parentElement.children].filter(isValidPill);
          }
          // Fallback 1: explicit buttons/tabs in the [Active plan .. + New] horizontal band
          if (!pills.length) {
            const btns = [...popup.querySelectorAll('button, [role="tab"], [role="button"]')].filter(isValidPill);
            pills = btns.filter((el) => !btns.some((o) => o !== el && o.contains(el)));
          }
          // Fallback 2: clickable div/span pills in that band (skip any wrapper containing >= 2 sibling pills)
          if (!pills.length) {
            const rawDivs = [...popup.querySelectorAll('div, span')].filter((el) => isValidPill(el) && getComputedStyle(el).cursor === 'pointer');
            pills = rawDivs.filter((el) => {
              const inner = rawDivs.filter((o) => o !== el && el.contains(o));
              if (inner.length >= 2) return false;
              return !rawDivs.some((o) => o !== el && o.contains(el) && rawDivs.filter((x) => x !== o && o.contains(x)).length < 2);
            });
          }
          pills.sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left);

          const extractPlanName = (el) => {
            // If the pill has a trailing digit-only count badge child (e.g. "27" or "110"), read only the non-badge children!
            const kids = [...el.children].filter((c) => c.offsetParent);
            if (kids.length >= 2 && /^\d{1,3}$/.test(strip(kids[kids.length - 1].innerText))) {
              const namePart = kids.slice(0, -1).map((c) => strip(c.innerText)).filter(Boolean).join(' ').trim();
              if (namePart) return namePart;
            }
            const rawTxt = strip((el.innerText || '').replace(/\n/g, ' '));
            return rawTxt.replace(/\s+\d{1,3}$/, (m) => (/^(?:plan|slot|build|preset)\s+\d+$/i.test(rawTxt) || /^\d+$/.test(rawTxt) ? m : '')).trim() || rawTxt;
          };

          const items = pills.map((el) => {
            const cleanName = extractPlanName(el);
            let bgScore = 0;
            try {
              const st = getComputedStyle(el);
              const m = /rgba?\(\s*(\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/.exec(st.backgroundColor || '');
              if (m) {
                const a = m[4] == null ? 1 : +m[4];
                bgScore = a * (0.299 * +m[1] + 0.587 * +m[2] + 0.114 * +m[3]);
              }
            } catch {}
            const active = isElemActive(el) || bgScore >= 38;
            return { el, name: cleanName, active, bgScore };
          });
          let activeItem = items.find((x) => isElemActive(x.el)) || null;
          if (!activeItem && items.length) {
            const sorted = [...items].sort((a, b) => b.bgScore - a.bgScore);
            activeItem = (sorted[0].bgScore > (sorted[sorted.length - 1].bgScore + 6) || sorted[0].active) ? sorted[0] : items[0];
          }
          return { items, activeItem };
        } catch { return { items: [], activeItem: null }; }
      };

      // Row 3: Read active "Starting attack" pill (read-only)
      const readStartingAttackDOM = (popup) => {
        if (!popup) return '';
        try {
          const lbl = [...popup.querySelectorAll('span, div, label')].find((el) => el.offsetParent && el.children.length <= 1 && /^starting\s*attack\b/i.test((el.innerText || '').trim()));
          if (!lbl) return '';
          const lr = lbl.getBoundingClientRect();
          const pills = [...popup.querySelectorAll('button, [role="button"], div, span')].filter((el) => {
            if (el === lbl || !el.offsetParent || el.closest('#pb-bot, #pb-league') || el.contains(lbl)) return false;
            const r = el.getBoundingClientRect();
            return Math.abs(r.top - lr.top) <= 24 && r.left >= lr.right - 4 && r.height >= 18 && r.height <= 44 && r.width >= 30 && r.width <= 220;
          });
          const act = pills.find((p) => isPillHighlighted(p));
          return ((act || pills[0])?.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 32);
        } catch { return ''; }
      };

      // Row 5: The 5 clickable Category Tabs (Moves | Vitamins | Fusions | Items | Relics) — strictly the tab bar (height <= 48px), NEVER the summary boxes above!
      const findPopupCategoryTabsDOM = (popup) => {
        if (!popup) return [];
        const CAT_MAP = [
          [/^moves?\b/i, 'move'],
          [/^vitamines?\b|^vitamins?\b/i, 'vitamin'],
          [/^fusions?\b/i, 'fusion'],
          [/^items?\b/i, 'item'],
          [/^relics?\b/i, 'relic'],
        ];
        const collectRows = (selector, requirePointer) => {
          const raw = [];
          try {
            popup.querySelectorAll(selector).forEach((el) => {
              if (!el.offsetParent || el.disabled || el.closest('#pb-bot, #pb-league')) return;
              if (el.children.length > 6) return;
              const r = el.getBoundingClientRect();
              if (r.width < 36 || r.width > 220 || r.height < 18 || r.height > 48) return;
              if (requirePointer && getComputedStyle(el).cursor !== 'pointer') return;
              const txt = (el.innerText || '').replace(/\s+/g, ' ').trim();
              if (!txt || txt.length > 36) return;
              const matched = CAT_MAP.find(([re]) => re.test(txt));
              if (!matched) return;
              const cntM = /(\d+(?:\s*\/\s*\d+)?)/.exec(txt);
              raw.push({ el, kind: matched[1], count: cntM ? cntM[1].replace(/\s+/g, '') : '', active: isPillHighlighted(el), rect: r });
            });
          } catch {}
          // Cluster by vertical proximity (<= 18px) instead of rounding buckets so subpixel differences never split a row!
          const clusters = [];
          for (const item of raw) {
            const grp = clusters.find((g) => Math.abs(g[0].rect.top - item.rect.top) <= 18);
            if (grp) grp.push(item); else clusters.push([item]);
          }
          // Pick the row with >= 3 distinct categories; if both Row 4 headers and Row 5 tabs match, prefer the LOWER row (Row 5)
          let best = [];
          let bestKinds = 0;
          let bestTop = -1;
          for (const grp of clusters) {
            const dedup = grp.filter((x) => !grp.some((o) => o !== x && o.el.contains(x.el)));
            const byKind = new Map();
            dedup.forEach((x) => { if (!byKind.has(x.kind)) byKind.set(x.kind, x); });
            const uniq = [...byKind.values()];
            const avgTop = uniq.reduce((s, x) => s + x.rect.top, 0) / Math.max(1, uniq.length);
            if (uniq.length >= 3 && (uniq.length > bestKinds || (uniq.length === bestKinds && avgTop > bestTop))) {
              best = uniq; bestKinds = uniq.length; bestTop = avgTop;
            }
          }
          return best.sort((a, b) => a.rect.left - b.rect.left);
        };
        const btnTabs = collectRows('button, [role="tab"], [role="button"]', false);
        return btnTabs.length >= 3 ? btnTabs : collectRows('div, span', true);
      };

      // Row 6: Read ALL lines from the red warning banner strictly between the 5 category tabs (catBottom) and the sub-filter bar (filterTop)
      // Returns structured entries: { text, itemNames[], kind } so every category's missing/locked warnings (even 10+ items!) are captured completely!
      const readPopupWarningsDOM = (popup, catBottom, filterTop = 0, kind = '') => {
        const out = [];
        const seen = new Set();
        if (!popup) return out;
        const WARN_PHRASE_RE = /isn'?t\s+in\s+your\s+league|not\s+in\s+your\s+league|not\s+unlocked|not\s+owned|locked|taught\s+by|buy\s+in\s+(?:the\s+)?lab|unlock\s+in\s+(?:the\s+)?lab|available\s+in\s+(?:the\s+)?lab|requires|missing|unavailable|haven'?t\s+unlocked|need(?:s)?\s+to\s+unlock|from\s+(?:the\s+)?lab|achievement/i;
        const maxBottom = filterTop > catBottom + 10 ? filterTop + 4 : catBottom + 440;
        const extractWarnNames = (line, leadTxt) => {
          const names = [];
          const pushNm = (raw) => {
            const cn = cleanBuildItemName(raw);
            if (cn && cn.length >= 2 && cn.length <= 52 && STARTS_CAP_RE.test(cn) && !WARN_PHRASE_RE.test(cn) && !names.some((x) => x.toLowerCase() === cn.toLowerCase())) names.push(cn);
          };
          const low = line.toLowerCase();
          if (leadTxt && leadTxt.length >= 2 && leadTxt.length <= 52 && !WARN_PHRASE_RE.test(leadTxt) && low.startsWith(leadTxt.toLowerCase())) {
            pushNm(leadTxt);
          }
          // Handle colon-separated list ("Not unlocked yet: Focus Sash, Choice Specs, Life Orb")
          const colonM = /:\s*(.+)$/.exec(line);
          if (colonM && colonM[1].length >= 2) {
            colonM[1].replace(/\.$/, '').split(/,|•|·|\band\b/i).forEach((part) => pushNm(part));
          }
          // Handle leading "<Name> <reason>" or "<Name 1>, <Name 2> <reason>"
          const wm = /^(.{2,160}?)\s+(?:taught\s+by|isn'?t\s+in|aren'?t\s+in|not\s+in|not\s+unlocked|not\s+owned|is\s+locked|are\s+locked|locked|requires|needs|missing|buy\s+in|unlock\s+in|available\s+in|from\s+the\s+lab|unavailable|—|:|-)/i.exec(line);
          if (wm) {
            const head = wm[1].trim();
            if (head.includes(',')) head.split(/,|\band\b/i).forEach((part) => pushNm(part));
            else if (head.length <= 52) pushNm(head);
          }
          return names;
        };
        try {
          popup.querySelectorAll('div, p, li').forEach((el) => {
            if (!el.offsetParent || el.closest('#pb-bot, #pb-league')) return;
            const r = el.getBoundingClientRect();
            if (r.top < catBottom - 4 || r.top > maxBottom - 4 || r.height > 420 || r.width < 150) return;
            const st = getComputedStyle(el);
            const bc = `${st.borderColor || ''} ${st.backgroundColor || ''}`;
            const isRedBox = /rgba?\(\s*(?:1[2-9]\d|2\d\d),\s*(?:[0-9]|[1-8]\d),\s*(?:[0-9]|[1-8]\d)/.test(bc) || /warn|err|alert|missing|danger/i.test(String(el.className || ''));
            const txt = (el.innerText || '').trim();
            if (!txt || txt.length < 6 || txt.length > 5000) return;
            if (!isRedBox && !WARN_PHRASE_RE.test(txt)) return;
            // Skip outer wrapper ONLY if a block child (div/p/li/ul/ol) already holds warning text — NEVER skip line rows with inline <b>/<span>!
            if ([...el.children].some((c) => c.offsetParent && /^(DIV|P|LI|UL|OL)$/.test(c.tagName) && (WARN_PHRASE_RE.test(c.innerText || '') || (isRedBox && (c.innerText || '').trim().length >= 8)))) return;
            const rawLines = txt.split(/\n/).map((l) => l.replace(/\s+/g, ' ').trim()).filter((l) => l.length >= 6);
            const leadNameEl = rawLines.length === 1 ? el.querySelector('b, strong, [class*="name"], [class*="title"], span:first-child') : null;
            const leadTxt = leadNameEl ? cleanBuildItemName(leadNameEl.innerText || '') : '';
            for (const line of rawLines) {
              const low = line.toLowerCase();
              if (seen.has(low)) continue;
              seen.add(low);
              out.push({ text: line, itemNames: extractWarnNames(line, rawLines.length === 1 ? leadTxt : ''), kind });
            }
          });
        } catch {}
        return out;
      };

      // Row 7: Locate the "In your plan" read-only filter pill below the 5 category tabs
      const findInYourPlanFilterDOM = (popup, catBottom) => {
        if (!popup) return null;
        try {
          const check = (b, reqPtr) => {
            if (!b.offsetParent || b.disabled || b.closest('#pb-bot, #pb-league') || b.children.length > 4) return false;
            const r = b.getBoundingClientRect();
            if (r.top < catBottom - 4 || r.top > catBottom + 280 || r.height < 16 || r.height > 46 || r.width > 220) return false;
            if (reqPtr && getComputedStyle(b).cursor !== 'pointer') return false;
            return /^in\s*(?:your\s*)?plan\b/i.test((b.innerText || '').replace(/\s+/g, ' ').trim());
          };
          return [...popup.querySelectorAll('button, [role="tab"], [role="button"]')].find((b) => check(b, false))
            || [...popup.querySelectorAll('div, span')].find((b) => check(b, true))
            || null;
        } catch { return null; }
      };

      // Harvest rows/cards from the list below the 5 category tabs (strictly READ-ONLY — never clicks any row or star!)
      const harvestPopupCategoryListDOM = (popup, catBottom, filterBottom, kind, inPlanOnly, warnings, collectedMap) => {
        if (!popup) return null;
        const listTop = Math.max(catBottom + 16, filterBottom > 0 ? filterBottom + 2 : catBottom + 16);
        // Find the scrollable list container below the category tabs & filter bar (the left list column, not the right detail pane)
        let listScroller = null;
        let bestArea = 0;
        try {
          popup.querySelectorAll('div, ul, section').forEach((el) => {
            if (!el.offsetParent || el.closest('#pb-bot, #pb-league')) return;
            const r = el.getBoundingClientRect();
            if (r.top < listTop - 24 || r.width < 160 || r.height < 70) return;
            const st = getComputedStyle(el);
            if ((st.overflowY === 'auto' || st.overflowY === 'scroll') && el.scrollHeight > el.clientHeight + 8) {
              const area = r.width * r.height;
              if (area > bestArea) { bestArea = area; listScroller = el; }
            }
          });
        } catch {}

        const scope = listScroller || popup;
        const warnObjs = (warnings || []).map((w) => {
          const raw = typeof w === 'string' ? w : (w.text || '');
          const nms = Array.isArray(w?.itemNames) ? w.itemNames : (w?.itemName ? [w.itemName] : []);
          return { raw, low: raw.toLowerCase(), itemKeys: nms.map((x) => normId(x)).filter(Boolean) };
        });
        const BADGE_RE = /^(?:for\s*your\s*fusion|archived|its\s*kit|its\s*line|physical|special|locked|owned|common|uncommon|rare|epic|legendary|mythic|kit|all|in\s*your\s*plan|order|form|by\s*level|by\s*name|fusion|fusions|move|moves|vitamin|vitamins|item|items|relic|relics|copying\s*(?:allowed|disabled|off|on|not\s*allowed)?|allow\s*copy(?:ing)?)$/i;
        const isWarmGold = (cssColor) => {
          const m = /rgba?\(\s*(\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/.exec(cssColor || '');
          if (!m) return false;
          const [r, g, b, a] = [+m[1], +m[2], +m[3], m[4] == null ? 1 : +m[4]];
          return a >= 0.35 && r >= 170 && g >= 115 && b <= 135;
        };
        const isWarnRed = (cssColor) => {
          const m = /rgba?\(\s*(\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/.exec(cssColor || '');
          if (!m) return false;
          const [r, g, b, a] = [+m[1], +m[2], +m[3], m[4] == null ? 1 : +m[4]];
          return a >= 0.35 && r >= 175 && g <= 95 && b <= 95;
        };
        const isRowPlanned = (row, txt) => {
          const st = getComputedStyle(row);
          const cls = String(row.className || '').toLowerCase();
          if (isWarmGold(st.borderColor) || isWarmGold(st.outlineColor) || isWarnRed(st.borderColor)) return true;
          if (/\bon\b|\bsel|\bactive\b|\bplanned\b|\bbp-on\b|\bin-plan\b|\bequipped\b|\bchosen\b/.test(cls)) return true;
          if (row.getAttribute('aria-selected') === 'true' || row.getAttribute('aria-pressed') === 'true') return true;
          if (/for\s*your\s*fusion|\bin\s*(?:your\s*)?plan\b|\bplanned\b/i.test(txt)) return true;
          // Also check if an inner star/toggle/badge element inside the row is highlighted gold, active, or warning-red
          for (const b of row.querySelectorAll('button, [role="button"], svg, span, div')) {
            if (!b.offsetParent) continue;
            if (isElemActive(b)) return true;
            const bst = getComputedStyle(b);
            if (isWarmGold(bst.backgroundColor) || isWarmGold(bst.fill) || isWarmGold(bst.borderColor)) return true;
            if ((b.tagName === 'SVG' || b.tagName === 'BUTTON' || b.children.length === 0) && isWarmGold(bst.color)) return true;
          }
          return false;
        };

        const parseRow = (row) => {
          if (!row.offsetParent || row.closest('#pb-bot, #pb-league')) return;
          const r = row.getBoundingClientRect();
          // Guard strictly below the category tabs (never Row 4 summary boxes above!), allow partial top visibility during scroll
          if (r.top < catBottom - 4 || r.bottom < listTop + 6 || r.width < 64 || r.height < 26 || r.height > 340) return;
          const txt = (row.innerText || '').trim();
          if (!txt || txt.length < 2 || txt.length > 520) return;
          if (/^pick\s+a\s+/i.test(txt)) return;
          // Skip the red warning banner box itself if scope fell back to popup
          if (/isn'?t\s+in\s+your\s+league|not\s+in\s+your\s+league/i.test(txt) && !row.querySelector('img, canvas')) return;
          const isArchived = /\barchived\b/i.test(txt) && !inPlanOnly;
          if (isArchived) return;
          if (!inPlanOnly && !isRowPlanned(row, txt)) return;
          const lines = txt.split(/\n/).map((l) => cleanBuildItemName(l)).filter((l) => l && l.length >= 2 && STARTS_CAP_RE.test(l) && !BADGE_RE.test(l) && !LEAGUE_UI_SKIP.test(l) && !COPYING_SKIP_RE.test(l));
          let nm = '';
          const headEl = row.querySelector('h3, h4, b, strong, [class*="name"], [class*="title"]');
          if (headEl) {
            const cand = cleanBuildItemName(headEl.innerText || '');
            if (cand && cand.length >= 2 && cand.length <= 72 && STARTS_CAP_RE.test(cand) && !BADGE_RE.test(cand) && !LEAGUE_UI_SKIP.test(cand) && !COPYING_SKIP_RE.test(cand)) nm = cand;
          }
          if (!nm) nm = lines[0] || '';
          if (!nm || nm.length < 2 || nm.length > 72 || !STARTS_CAP_RE.test(nm) || BADGE_RE.test(nm) || LEAGUE_UI_SKIP.test(nm) || COPYING_SKIP_RE.test(nm)) return;
          // Key strictly by normalized display name so list rows & warning-banner items never create duplicate entries!
          const k = normId(nm);
          if (!k || k.length < 2) return;
          const icon = row.querySelector('img')?.src || '';
          const forFusion = /for\s*your\s*fusion/i.test(txt);
          const nmLow = nm.toLowerCase();
          const nmEsc = nmLow.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const nmWordRe = nmLow.length >= 3 ? new RegExp(`(?:^|[^a-z0-9])${nmEsc}(?:$|[^a-z0-9])`, 'i') : null;
          const warnHit = warnObjs.find((w) => w.itemKeys.includes(k) || w.low.startsWith(nmLow) || (nmWordRe && nmWordRe.test(w.low)));
          const labIt = cache.lab?.[k] || (row.dataset?.id ? cache.lab?.[normId(row.dataset.id)] : null);
          const isArchivedTxt = /\barchived\b/i.test(txt);
          const hasLockedText = txt.includes('🔒') || /\blocked\b|\bnot\s+unlocked\b|\bunowned\b|\bisn'?t\s+in\s+your\s+league\b|\bnot\s+in\s+your\s+league\b|\bbuy\s+in\s+(?:the\s+)?lab\b|\bunlock\s+in\s+(?:the\s+)?lab\b|\bnot\s+in\s+(?:your\s+)?lab\b|\bmissing\b|\bunavailable\b|\bneed(?:s)?\s+to\s+unlock\b/i.test(txt);
          const hasLockClassOrAttr = /\block|unowned|missing|unavailable/.test(String(row.className || '').toLowerCase())
            || !!row.querySelector('[class*="lock" i], [class*="unowned" i], [class*="missing" i], [aria-label*="lock" i], [title*="lock" i], img[src*="lock" i], img[alt*="lock" i]');
          const hasRedBadge = [...row.querySelectorAll('span, div, svg, button')].some((c) => {
            if (!c.offsetParent || c.children.length > 2) return false;
            const ct = (c.innerText || '').trim();
            const cst = getComputedStyle(c);
            const redStyled = isWarnRed(cst.backgroundColor) || isWarnRed(cst.color) || isWarnRed(cst.borderColor);
            if (!redStyled) return false;
            return ct === '!' || ct === '⚠' || /\blocked\b|\bnot\s+unlocked\b|\bleague\b|\blab\b|\bmissing\b|\bunavailable\b/i.test(ct);
          });
          const rowSt = getComputedStyle(row);
          const imgEl = row.querySelector('img');
          const imgSt = imgEl ? getComputedStyle(imgEl) : null;
          const isDimmedLocked = !isArchivedTxt && (parseFloat(rowSt.opacity) < 0.72 || /grayscale/i.test(rowSt.filter || '') || (imgSt && (parseFloat(imgSt.opacity) < 0.68 || /grayscale/i.test(imgSt.filter || ''))));
          const isLocked = !!warnHit || hasLockedText || hasLockClassOrAttr || hasRedBadge || isDimmedLocked || (labIt && !labIt.maxed && labIt.level === 0);
          const cm = /(\d[\d,]*)\s*(?:stardust|dust|polvo|星尘|✦)/i.exec(txt);
          const cost = (cm ? +cm[1].replace(/,/g, '') : 0) || labIt?.cost || 0;
          const ex = collectedMap.get(k);
          if (!ex) {
            collectedMap.set(k, { key: k, name: nm, kind, icon, owned: !isLocked, locked: isLocked, cost, forFusion, warnReason: warnHit ? warnHit.raw : '' });
          } else {
            if (icon && !ex.icon) ex.icon = icon;
            if (kind && kind !== 'item' && ex.kind === 'item') ex.kind = kind;
            if (forFusion) ex.forFusion = true;
            if (warnHit || isLocked) { ex.locked = true; ex.owned = false; if (warnHit && !ex.warnReason) ex.warnReason = warnHit.raw; }
            if (cost > 0 && !ex.cost) ex.cost = cost;
          }
        };

        // Find the container holding the item rows/cards below the category tabs & filter bar.
        // Do NOT reject containers based on br.top (when scrolled down, inner list br.top goes negative, and un-scrolled Fusions wrappers may start above listTop!);
        // instead filter each child card strictly below listTop and weight icon-bearing rows heavily so 3-item tabs (Fusions/Relics) always beat text-only filter bars!
        let rowList = [];
        try {
          let bestKids = [];
          let bestScore = -1;
          const boxes = listScroller ? [listScroller, ...listScroller.querySelectorAll('div, ul, ol, section')] : [...scope.querySelectorAll('div, ul, ol, section')];
          for (const box of boxes) {
            if (!box.offsetParent || box.closest('#pb-bot, #pb-league')) continue;
            const kids = [...box.children].filter((c) => {
              if (!c.offsetParent) return false;
              const cr = c.getBoundingClientRect();
              if (cr.top < catBottom - 4 || cr.bottom < listTop + 6 || cr.width < 64 || cr.height < 26 || cr.height > 340) return false;
              const ct = (c.innerText || '').trim();
              if (ct.length < 2 || /^pick\s+a\s+/i.test(ct)) return false;
              const hasIcon = !!c.querySelector('img, canvas');
              if (!hasIcon && (c.tagName === 'SELECT' || cr.height < 38 || BADGE_RE.test(ct.split(/\n/)[0].trim()))) return false;
              return true;
            });
            if (!kids.length) continue;
            const imgKids = kids.filter((c) => !!c.querySelector('img, canvas')).length;
            const score = imgKids * 20 + kids.length;
            if (score > bestScore) { bestScore = score; bestKids = kids; }
          }
          rowList = bestKids;
        } catch {}
        rowList.forEach(parseRow);
        return listScroller;
      };

      // Scan ALL 5 category tabs (Moves, Vitamins, Fusions, Items, Relics) for the currently active plan inside a Pokémon's build popup!
      const scanActivePlanAllCategories = (popup, monName, monKey, planName, isSelectedPlan, donePlan) => {
        if (!alive() || !popup || !popup.isConnected) { donePlan(); return; }
        const initTabs = findPopupCategoryTabsDOM(popup);
        if (initTabs.length < 3) {
          // Fallback for any other layout
          scrollHarvestBuild(popup, { partner: monName, partnerKey: monKey, planName, markSelected: isSelectedPlan, inPopup: true }, donePlan);
          return;
        }
        const origCatKind = (initTabs.find((t) => t.active) || initTabs[0]).kind;
        const targetKinds = initTabs.map((t) => t.kind);
        const startingAttack = readStartingAttackDOM(popup);
        const counts = {};
        initTabs.forEach((t) => { if (t.count) counts[t.kind] = t.count; });
        const collectedMap = new Map();
        const allWarnEntries = []; // { text, itemName, kind }
        let ci = 0;

        const scrollAndHarvestTab = (kind, catBottom, nextTab) => {
          if (!alive() || !popup.isConnected) { donePlan(); return; }
          const inPlanBtn = findInYourPlanFilterDOM(popup, catBottom);
          const inPlanRect = inPlanBtn ? inPlanBtn.getBoundingClientRect() : null;
          // 1) Read ALL red warning banner lines strictly between the category tabs (catBottom) and the sub-filter bar (inPlanRect.top)
          const warns = readPopupWarningsDOM(popup, catBottom, inPlanRect ? inPlanRect.top : 0, kind);
          warns.forEach((w) => {
            const lw = w.text.toLowerCase();
            if (!allWarnEntries.some((x) => x.text.toLowerCase() === lw)) allWarnEntries.push(w);
          });

          // 2) Click "In your plan" read-only radio filter pill if present so we read ONLY items in this plan
          const runListScroll = (inPlanOnly, filterBottom) => {
            if (!alive() || !popup.isConnected) { donePlan(); return; }
            const scroller = harvestPopupCategoryListDOM(popup, catBottom, filterBottom, kind, inPlanOnly, warns, collectedMap);
            if (!scroller) { nextTab(); return; }
            const origTop = scroller.scrollTop;
            let pos = 0, hops = 0;
            const stepH = Math.max(120, Math.floor(scroller.clientHeight * 0.78));
            const tickS = () => {
              if (!alive() || !scroller.isConnected) {
                try { scroller.scrollTop = origTop; } catch {}
                nextTab(); return;
              }
              scroller.scrollTop = pos;
              setTimeout(() => {
                if (!alive()) { donePlan(); return; }
                harvestPopupCategoryListDOM(popup, catBottom, filterBottom, kind, inPlanOnly, warns, collectedMap);
                const maxTop = scroller.scrollHeight - scroller.clientHeight;
                if (pos >= maxTop - 2 || hops >= 80) {
                  try { scroller.scrollTop = origTop; } catch {}
                  nextTab(); return;
                }
                pos = Math.min(maxTop, pos + stepH);
                hops++;
                tickS();
              }, 55);
            };
            tickS();
          };

          if (inPlanBtn) {
            const filterBottom = inPlanRect.bottom;
            // "In your plan" is a radio filter pill next to "All" / "Archived" — ALWAYS click it so we never miss it on Vitamins/Fusions/Items/Relics!
            try { inPlanBtn.click(); } catch {}
            setTimeout(() => runListScroll(true, filterBottom), 180);
          } else {
            runListScroll(false, 0);
          }
        };

        const stepCat = () => {
          if (!alive() || !popup.isConnected || ci >= targetKinds.length) {
            // Pass A: Match EVERY warning line against EVERY collected item by word-boundary match so multi-item error lines lock ALL mentioned items!
            for (const w of allWarnEntries) {
              const wLow = w.text.toLowerCase();
              for (const it of collectedMap.values()) {
                if (w.kind && it.kind && w.kind !== it.kind) continue;
                const iLow = it.name.toLowerCase();
                if (iLow.length < 3) continue;
                const esc = iLow.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                if (new RegExp(`(?:^|[^a-z0-9])${esc}(?:$|[^a-z0-9])`, 'i').test(wLow)) {
                  it.locked = true;
                  it.owned = false;
                  if (!it.warnReason) it.warnReason = w.text;
                }
              }
            }
            // Pass B: Register any warned-about missing items that did NOT appear in the list (deduped against collectedMap!)
            for (const w of allWarnEntries) {
              for (const rawNm of (w.itemNames || [])) {
                const cleanNm = cleanBuildItemName(rawNm);
                const wk = normId(cleanNm);
                if (!wk || wk.length < 2) continue;
                const existing = collectedMap.get(wk) || [...collectedMap.values()].find((it) => {
                  const ik = normId(it.name);
                  return ik === wk || (ik.length >= 4 && wk.length >= 4 && (ik.startsWith(wk) || wk.startsWith(ik)));
                });
                if (existing) {
                  existing.locked = true;
                  existing.owned = false;
                  if (!existing.warnReason) existing.warnReason = w.text;
                } else {
                  const wKind = w.kind || (/taught by/i.test(w.text) ? 'move' : 'item');
                  collectedMap.set(wk, { key: wk, name: cleanNm, kind: wKind, icon: '', owned: false, locked: true, cost: cache.lab?.[wk]?.cost || 0, forFusion: false, warnReason: w.text });
                }
              }
            }
            const finalName = planName || 'Selected Plan';
            upsertBuild(cache, {
              id: finalName,
              name: finalName,
              partner: monName,
              partnerKey: monKey,
              startingAttack,
              warnings: allWarnEntries.map((w) => w.text),
              replaceWarnings: true,
              counts,
              selected: isSelectedPlan,
              items: [...collectedMap.values()],
              replaceItems: collectedMap.size > 0,
            });
            // Restore original category tab cleanly (re-query live DOM)
            const restoreTab = findPopupCategoryTabsDOM(popup).find((t) => t.kind === origCatKind);
            if (restoreTab?.el?.isConnected) {
              try { restoreTab.el.click(); } catch {}
            }
            setTimeout(donePlan, 90);
            return;
          }
          const wantKind = targetKinds[ci++];
          // Always re-query live category tabs (in case React re-rendered the DOM) and ALWAYS click the target radio tab!
          const liveTab = findPopupCategoryTabsDOM(popup).find((t) => t.kind === wantKind);
          if (!liveTab?.el?.isConnected) { stepCat(); return; }
          if (liveTab.count) counts[liveTab.kind] = liveTab.count;
          if (onProgress) try { onProgress(`Scanning ${monName || 'build'} · ${wantKind}…`); } catch {}
          try { liveTab.el.click(); } catch {}
          setTimeout(() => {
            const refreshedTab = findPopupCategoryTabsDOM(popup).find((t) => t.kind === wantKind) || liveTab;
            const catBottom = refreshedTab.el.isConnected ? refreshedTab.el.getBoundingClientRect().bottom : liveTab.rect.bottom;
            scrollAndHarvestTab(wantKind, catBottom, stepCat);
          }, 220);
        };
        stepCat();
      };

      const scanPopupOrView = (viewRoot, monName, monKey, inPopup, doneMon) => {
        if (!alive() || !viewRoot) { doneMon(); return; }
        harvestBuildsFromSave(cache);
        const exactMonName = readPopupPokemonName(viewRoot, monName) || monName;
        const exactMonKey = normId(exactMonName || monKey);

        // If this is the exact PokéBonk build plan popup (has Moves/Vitamins/Fusions/Items/Relics tabs),
        // switch ONLY plans between "Active plan" and "+ New" and scan all 5 category tabs cleanly (never clicking icons in summary boxes!)
        const catTabs = findPopupCategoryTabsDOM(viewRoot);
        if (catTabs.length >= 3) {
          const catTop = catTabs[0].rect?.top || 0;
          const getLivePopup = () => (viewRoot?.isConnected ? viewRoot : (findVisibleBuildPopups().find((p) => findPopupCategoryTabsDOM(p).length >= 3) || viewRoot));
          const initPlanRow = findPopupPlanRowDOM(getLivePopup(), catTop);
          const origPlanName = initPlanRow.activeItem?.name || 'Selected Plan';
          const origPlanIdx = initPlanRow.items.findIndex((p) => p === initPlanRow.activeItem);
          const otherPlans = initPlanRow.items
            .map((p, idx) => ({ name: p.name, idx }))
            .filter((p) => p.idx !== origPlanIdx);
          const clickLivePlan = (planName, planIdx) => {
            const pop = getLivePopup();
            const liveRow = findPopupPlanRowDOM(pop, catTop);
            const match = liveRow.items.find((p) => p.name === planName) || liveRow.items[planIdx] || null;
            if (!match?.el?.isConnected) return false;
            const target = match.el.querySelector?.('button, [role="tab"], [role="button"]') || match.el;
            try {
              const r = target.getBoundingClientRect();
              const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
              const evOpts = { bubbles: true, cancelable: true, view: window, button: 0, buttons: 1, clientX: cx, clientY: cy };
              try { target.dispatchEvent(new PointerEvent('pointerdown', { ...evOpts, pointerId: 1, isPrimary: true })); } catch {}
              try { target.dispatchEvent(new MouseEvent('mousedown', evOpts)); } catch {}
              try { target.dispatchEvent(new PointerEvent('pointerup', { ...evOpts, pointerId: 1, isPrimary: true, buttons: 0 })); } catch {}
              try { target.dispatchEvent(new MouseEvent('mouseup', { ...evOpts, buttons: 0 })); } catch {}
              target.click();
              return true;
            } catch { return false; }
          };
          // 1) Scan the active/selected plan FIRST (markSelected: true)
          scanActivePlanAllCategories(getLivePopup(), exactMonName, exactMonKey, origPlanName, true, () => {
            const pop1 = getLivePopup();
            if (!alive() || !pop1?.isConnected) { doneMon(); return; }
            if (!otherPlans.length) { doneMon(); return; }
            let pi = 0;
            const stepP = () => {
              const popNow = getLivePopup();
              if (!alive() || !popNow?.isConnected || pi >= otherPlans.length) {
                clickLivePlan(origPlanName, origPlanIdx);
                setTimeout(doneMon, 180);
                return;
              }
              const pl = otherPlans[pi++];
              if (!clickLivePlan(pl.name, pl.idx)) { stepP(); return; }
              setTimeout(() => {
                const popAfter = getLivePopup();
                if (!alive() || !popAfter?.isConnected) { doneMon(); return; }
                scanActivePlanAllCategories(popAfter, exactMonName, exactMonKey, pl.name, false, () => setTimeout(stepP, 100));
              }, 320);
            };
            stepP();
          });
          return;
        }

        // Generic fallback for any other layout
        const monPicker = inPopup ? null : findBuildMonPickerDOM(viewRoot, cache);
        const planCtrl = findBuildPlanControlsDOM(viewRoot, monPicker);
        const origPlan = planCtrl.activeItem;
        scrollHarvestBuild(viewRoot, { partner: exactMonName, partnerKey: exactMonKey, planName: origPlan?.name || '', markSelected: true, inPopup }, () => {
          if (!alive()) { doneMon(); return; }
          const others = planCtrl.items.filter((p) => p !== origPlan);
          if (!others.length) { doneMon(); return; }
          let pi = 0;
          const stepP = () => {
            if (!alive() || pi >= others.length) {
              if (origPlan) selectOption(planCtrl, origPlan);
              setTimeout(doneMon, 100);
              return;
            }
            const pl = others[pi++];
            selectOption(planCtrl, pl);
            setTimeout(() => {
              if (!alive()) { doneMon(); return; }
              scrollHarvestBuild(viewRoot.isConnected ? viewRoot : (findOpenedMonBuildView(exactMonName, cache) || viewRoot), { partner: exactMonName, partnerKey: exactMonKey, planName: pl.name, markSelected: false, inPopup }, () => setTimeout(stepP, 70));
            }, 150);
          };
          stepP();
        });
      };

      // Click one Pokémon/build card -> wait for its popup/view -> scan it -> close popup with Esc/Close
      const openScanAndCloseMon = (picker, mon, shouldCloseAfter, cb) => {
        if (!alive()) { cb(); return; }
        const beforePopups = new Set(findVisibleBuildPopups());
        const hadPicker = (picker?.items?.length || 0) >= 1;
        if (!selectOption(picker, mon)) { cb(); return; }
        // Poll up to ~750ms for the build popup (or sub-view) to appear
        let tries = 8;
        const waitPopup = () => {
          if (!alive()) { cb(); return; }
          const newPop = findVisibleBuildPopups().find((p) => !beforePopups.has(p));
          const listHid = hadPicker && !(findBuildMonPickerDOM(findBuildContainer() || document, cache)?.items?.length >= 1);
          if (newPop || listHid || tries <= 0) {
            const viewRoot = newPop || findOpenedMonBuildView(mon.name, cache) || findBuildContainer();
            const isPopup = !!newPop || listHid;
            scanPopupOrView(viewRoot, mon.name, mon.key, isPopup, () => {
              if (!alive()) { cb(); return; }
              if (shouldCloseAfter && isPopup) {
                closeOpenedPopup(newPop || null, beforePopups, hadPicker, cb);
              } else {
                cb();
              }
            });
            return;
          }
          tries--;
          setTimeout(waitPopup, 90);
        };
        setTimeout(waitPopup, 140);
      };

      let pinnedMonContainer = null;

      const runInside = () => {
        if (!alive()) { onDone(false); return; }
        const root = findBuildContainer();
        const ensureWithBuild = (next) => {
          if (!alive()) return;
          // Pin the exact Pokémon list container BEFORE clicking "With a build" (while all Pokémon are visible),
          // so even if "With a build" shrinks the list to 0 or 1 Pokémon, we keep targeting the real Pokémon list — never a menu/filter bar!
          const prePk = findBuildMonPickerDOM(findBuildContainer() || document, cache);
          if (prePk?.container && prePk.items?.length >= 2) pinnedMonContainer = prePk.container;
          const wb = findWithBuildFilterDOM(findBuildContainer() || document) || findWithBuildFilterDOM(document);
          const wbActive = wb && (isElemActive(wb) || wb.getAttribute?.('aria-checked') === 'true' || wb.checked === true || !!wb.querySelector?.('input[type="checkbox"]:checked'));
          if (wb && !wbActive) {
            try { wb.click(); } catch {}
            setTimeout(() => { if (alive()) next(); }, 300);
            return;
          }
          next();
        };
        // Always stay on "My Builds" (never switch to Rental); if currently on Rental, click "My Builds" once first
        const myTab = findMyBuildsTabDOM(root || document) || findMyBuildsTabDOM(document);
        if (myTab && !isElemActive(myTab)) {
          try { myTab.click(); } catch {}
          setTimeout(() => { if (alive()) ensureWithBuild(runOnMyBuilds); }, 280);
          return;
        }
        ensureWithBuild(runOnMyBuilds);
      };

      const runOnMyBuilds = () => {
        if (!alive()) { onDone(false); return; }
        const root = findBuildContainer();
        const getLivePicker = () => findBuildMonPickerDOM(findBuildContainer() || document, cache, pinnedMonContainer);

        // Mode 1: Scan ONLY the active Pokémon
        if (activeOnly) {
          // If a Pokémon build popup is already open right now, scan it directly without closing it
          const openPops = findVisibleBuildPopups();
          const topPop = openPops[openPops.length - 1];
          const livePicker = getLivePicker();
          if (topPop && (!livePicker || !topPop.contains(livePicker.container))) {
            const curMon = detectActiveBuildMon(topPop, cache, null);
            if (typeof onProgress === 'function') onProgress(`Builds: ${curMon.name || 'Active Pokémon'}`);
            scanPopupOrView(topPop, curMon.name, curMon.key, true, () => {
              saveLeagueCache(cache); render();
              onDone(Object.keys(cache.builds || {}).length > 0);
            });
            return;
          }
          // Otherwise on the "My Builds" list: open the active/selected Pokémon -> scan its popup -> press Esc/Close
          const wantKey = normId(cfg.targetBuildMon || '');
          const pickItem = livePicker?.activeItem
            || (wantKey && livePicker?.items.find((m) => m.key === wantKey || normId(m.name) === wantKey))
            || livePicker?.items.find((m) => !m.locked)
            || null;
          if (pickItem && livePicker) {
            if (typeof onProgress === 'function') onProgress(`Builds: ${pickItem.name}`);
            openScanAndCloseMon(livePicker, pickItem, true, () => {
              saveLeagueCache(cache); render();
              onDone(Object.keys(cache.builds || {}).length > 0);
            });
            return;
          }
          const curMon = detectActiveBuildMon(root || document, cache, livePicker);
          if (typeof onProgress === 'function') onProgress(`Builds: ${curMon.name || 'Active Pokémon'}`);
          scanPopupOrView(root || findOpenedMonBuildView(curMon.name, cache), curMon.name, curMon.key, false, () => {
            saveLeagueCache(cache); render();
            onDone(Object.keys(cache.builds || {}).length > 0);
          });
          return;
        }

        // Mode 2: Scan ALL Pokémon in "My Builds" (open each element/Pokémon -> scan popup -> Esc/Close -> next, scrolling list for more)
        const initialPicker = getLivePicker();
        if (!initialPicker || !initialPicker.items.length) {
          // 0 Pokémon left under "With a build" — stop cleanly without clicking any outer filter buttons!
          log('Builds: 0 Pokémon with a build found');
          saveLeagueCache(cache); render();
          onDone(false);
          return;
        }
        const listScroller = initialPicker.scroller || findAchScroller(root || initialPicker.container);
        const origScrollTop = listScroller ? listScroller.scrollTop : 0;
        // Always scroll to the very top first so scanning starts strictly at the 0th element in the list
        if (listScroller && listScroller.scrollTop > 0) { try { listScroller.scrollTop = 0; } catch {} }
        const tgtK = normId(targetMonKey || '');
        const visited = new Set();
        const collectTargets = (pk) => {
          if (!pk?.items?.length) return [];
          if (tgtK) return pk.items.filter((m) => (m.key === tgtK || normId(m.name) === tgtK) && !visited.has(m.key));
          const unlocked = pk.items.filter((m) => !m.locked);
          const pool = unlocked.length ? unlocked : pk.items;
          return pool.filter((m) => !visited.has(m.key));
        };
        let doneCount = 0;
        let scrollAdvances = 0;

        const finishAllMons = () => {
          if (listScroller && listScroller.isConnected) { try { listScroller.scrollTop = origScrollTop; } catch {} }
          saveLeagueCache(cache); render();
          onDone(Object.keys(cache.builds || {}).length > 0);
        };

        const stepNextMon = () => {
          if (!alive() || document.querySelector('button.mm-item.play')?.offsetParent) { finishAllMons(); return; }
          // Ensure we stayed on "My Builds" (never Rental)
          const myTab = findMyBuildsTabDOM(document);
          if (myTab && !isElemActive(myTab)) { try { myTab.click(); } catch {} setTimeout(stepNextMon, 260); return; }
          const livePicker = getLivePicker();
          if (!livePicker || !livePicker.items.length) { finishAllMons(); return; }
          const remaining = collectTargets(livePicker);
          if (!remaining.length) {
            // If the list is scrollable, scroll down to reveal any offscreen/virtualized Pokémon cards before finishing
            const scr = livePicker.scroller || listScroller;
            if (scr && scr.isConnected && scrollAdvances < 25) {
              const prevTop = scr.scrollTop;
              const maxTop = scr.scrollHeight - scr.clientHeight;
              if (prevTop < maxTop - 8) {
                scrollAdvances++;
                scr.scrollTop = Math.min(maxTop, prevTop + Math.max(120, Math.floor(scr.clientHeight * 0.75)));
                if (scr.scrollTop > prevTop + 2) {
                  setTimeout(stepNextMon, 160);
                  return;
                }
              }
            }
            finishAllMons();
            return;
          }
          if (doneCount >= 90) { finishAllMons(); return; }
          const mon = remaining[0];
          visited.add(mon.key);
          doneCount++;
          const estTotal = Math.max(doneCount + remaining.length - 1, doneCount);
          if (typeof onProgress === 'function') onProgress(`Builds: ${mon.name} (${doneCount}/${estTotal})`);
          openScanAndCloseMon(livePicker, mon, true, () => {
            if (!alive()) { finishAllMons(); return; }
            if (doneCount % 3 === 0) { saveLeagueCache(cache); render(); }
            setTimeout(stepNextMon, 120);
          });
        };
        setTimeout(stepNextMon, listScroller && origScrollTop > 0 ? 140 : 20);
      };

      const subBtn = findBuildsSubscreenBtn(document);
      if (!findBuildContainer() && subBtn && !isElemActive(subBtn)) {
        try { subBtn.click(); } catch {}
        setTimeout(runInside, 500);
        return;
      }
      runInside();
    };

    // Throttled async full-UI refresher for live scanning (updates the real Planner UI smoothly every ~220ms without blocking card clicks!)
    let liveScanInfo = null;                     // { done, total, lastName } while scanning League
    let scanRenderTimer = 0;
    let lastScanRenderAt = 0;
    const scheduleScanRenderAsync = (done, total, lastName = '') => {
      liveScanInfo = { done, total, lastName };
      const bg = L('pbl-badge');
      const pct = total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0;
      if (bg) bg.textContent = `League ${done}/${total} (${pct}%)`;
      const now = performance.now();
      const wait = Math.max(0, 220 - (now - lastScanRenderAt));
      if (scanRenderTimer) return;
      scanRenderTimer = setTimeout(() => {
        scanRenderTimer = 0;
        if (scanning !== 'league' && scanning !== 'all') return;
        const raf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame : (fn) => setTimeout(fn, 0);
        raf(() => {
          lastScanRenderAt = performance.now();
          try { render(); } catch {}
        });
      }, wait);
    };

    // Event-driven League card click helper: resolves immediately after DOM mutation settles (18ms) or 60ms cap for non-mutating cards (~2-3x faster!)
    const clickCardAndWait = (card, alive, cb) => {
      let done = false;
      let mo = null;
      let maxT = null;
      let settleT = null;
      const finish = () => {
        if (done) return;
        done = true;
        if (maxT) clearTimeout(maxT);
        if (settleT) clearTimeout(settleT);
        if (mo) { try { mo.disconnect(); } catch {} mo = null; }
        if (alive()) cb();
      };
      try {
        mo = new MutationObserver((muts) => {
          if (done) return;
          for (const m of muts) {
            if (m.target && m.target.closest?.('#pb-bot, #pb-league')) continue;
            if (!settleT) settleT = setTimeout(finish, 18);
            break;
          }
        });
        mo.observe(document.body, { childList: true, subtree: true, characterData: true });
      } catch {}
      try {
        if (card.isConnected) {
          card.scrollIntoView({ block: 'nearest' });
          card.click();
        }
      } catch {}
      maxT = setTimeout(finish, 60);
    };

    // Shared menu navigation helpers used by Scan All Screens and every individual manual Auto-Scan button
    const isVisMenuBtn = (b) => !!b && b.offsetParent !== null && !b.disabled && !b.closest('#pb-bot, #pb-league');
    const isOnMainMenu = () => !!document.querySelector('button.mm-item.play')?.offsetParent;
    const findMenuNavBtn = (re) => [...document.querySelectorAll('button, [role="button"]')].find((b) => isVisMenuBtn(b) && re.test((b.innerText || '').replace(/\n/g, ' ').trim()));
    const findMenuBackBtn = () => [...document.querySelectorAll('button, [role="button"]')].find((b) => {
      if (!isVisMenuBtn(b)) return false;
      const t = (b.innerText || '').trim();
      const aria = (b.getAttribute('aria-label') || '').trim();
      const cls = String(b.className || '').toLowerCase();
      if (/start|launch|play|empezar|出发/i.test(t)) return false;
      return /^([←‹<]\s*)?(back|menu|main menu|close|exit|volver|menú|cerrar|返回|主菜单|关闭|✕|×|←)$/i.test(t) || /^(back|close|exit)$/i.test(aria) || /\bback\b|\bclose\b/.test(cls);
    });
    const navigateToMainMenu = (alive, cb, tries = 7) => {
      if (!alive()) return;
      if (isOnMainMenu()) { setTimeout(() => { if (alive()) cb(); }, 220); return; }
      if (tries <= 0) { cb(); return; }
      const bk = findMenuBackBtn();
      if (bk) { try { bk.click(); } catch {} setTimeout(() => navigateToMainMenu(alive, cb, tries - 1), 480); }
      else {
        try { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true })); } catch {}
        setTimeout(() => navigateToMainMenu(alive, cb, tries - 1), 380);
      }
    };
    const isOnTargetScreen = (kind) => {
      if (isOnMainMenu()) return false;
      if (kind === 'league') return findLeagueCardsDOM().length >= 3;
      if (kind === 'ach') return !!findAchContainer() || findAchCardsDOM().length >= 2;
      if (kind === 'builds') return !isAchScreenOpen() && !isLabScreenOpen() && (isBuildScreenOpen() || findVisibleBuildPopups().length > 0 || !!findBuildsSubscreenBtn(document));
      if (kind === 'lab') return !!findLabContainer();
      return false;
    };
    // Ensure we are on the required screen before running a manual scan:
    // 1) Already on the right screen -> proceed immediately
    // 2) On Main Menu -> navigate directly to the target screen
    // 3) On any other screen -> return to Main Menu first, then navigate to the target screen
    const ensureOnScreen = (kind, alive, onReady, onFail) => {
      if (!alive()) return;
      if (isOnTargetScreen(kind)) { onReady(); return; }
      const openFromMain = () => {
        if (!alive()) return;
        if (isOnTargetScreen(kind)) { onReady(); return; }
        if (kind === 'league') {
          const directLeague = findMenuNavBtn(/the\s*league|\bleague\b|\bliga\b|联盟/i);
          if (directLeague) {
            try { directLeague.click(); } catch {}
            setTimeout(() => { if (!alive()) return; if (findLeagueCardsDOM().length >= 1) onReady(); else onFail(); }, 600);
            return;
          }
          const playBtn = document.querySelector('button.mm-item.play');
          if (!playBtn || !isVisMenuBtn(playBtn)) { onFail(); return; }
          try { playBtn.click(); } catch {}
          const waitForClassic = (tries = 14) => {
            if (!alive()) return;
            const classicBtn = [...document.querySelectorAll('.mh-pill')].find((b) => isVisMenuBtn(b) && /经典模式|clásico|classic/i.test((b.innerText || '').replace(/\n/g, ' ')) && !/ranked|clasificatoria|排位|co-?op|duel/i.test(b.innerText || ''));
            if (!classicBtn) {
              if (tries > 0) { setTimeout(() => waitForClassic(tries - 1), 250); return; }
              if (findLeagueCardsDOM().length >= 1) onReady(); else onFail();
              return;
            }
            setTimeout(() => {
              if (!alive()) return;
              try { if (classicBtn.isConnected) classicBtn.click(); } catch {}
              const waitForCards = (ctries = 14) => {
                if (!alive()) return;
                if (findLeagueCardsDOM().length >= 3) { setTimeout(() => { if (alive()) onReady(); }, 300); return; }
                if (ctries === 11) {
                  const stillPill = [...document.querySelectorAll('.mh-pill')].find((b) => isVisMenuBtn(b) && /经典模式|clásico|classic/i.test((b.innerText || '').replace(/\n/g, ' ')) && !/ranked|clasificatoria|排位|co-?op|duel/i.test(b.innerText || ''));
                  if (stillPill) { try { stillPill.click(); } catch {} }
                }
                if (ctries > 0) { setTimeout(() => waitForCards(ctries - 1), 250); return; }
                const openRoster = [...document.querySelectorAll('button')].find((b) => isVisMenuBtn(b) && !b.classList.contains('red') && /league|roster|starter|partner|select|choose|pok[eé]mon|next|continue/i.test(b.innerText || '') && !/start|launch|play|empezar|出发/i.test(b.innerText || ''));
                if (openRoster) {
                  try { openRoster.click(); } catch {}
                  setTimeout(() => { if (!alive()) return; if (findLeagueCardsDOM().length >= 1) onReady(); else onFail(); }, 700);
                } else if (findLeagueCardsDOM().length >= 1) {
                  onReady();
                } else {
                  onFail();
                }
              };
              setTimeout(() => waitForCards(14), 300);
            }, 350);
          };
          setTimeout(() => waitForClassic(14), 450);
          return;
        }
        if (kind === 'ach') {
          const btn = findMenuNavBtn(/achievements?|logros?|成就|troph/i);
          if (!btn) { onFail(); return; }
          try { btn.click(); } catch {}
          setTimeout(() => { if (!alive()) return; if (findAchContainer() || findAchCardsDOM().length >= 2) onReady(); else onFail(); }, 600);
          return;
        }
        if (kind === 'builds') {
          const bBtn = findMenuNavBtn(/\bbuilds?\b|build\s*plans?|build\s*planner|构筑|配装/i) || findBuildsSubscreenBtn(document);
          if (!bBtn) { onFail(); return; }
          try { bBtn.click(); } catch {}
          setTimeout(() => { if (!alive()) return; if (isBuildScreenOpen() || !!findBuildsSubscreenBtn(document)) onReady(); else onFail(); }, 600);
          return;
        }
        if (kind === 'lab') {
          const btn = findMenuNavBtn(/\blab\b|laboratory|laboratorio|research|实验室|upgrades?/i);
          if (!btn) { onFail(); return; }
          try { btn.click(); } catch {}
          setTimeout(() => { if (!alive()) return; if (findLabContainer()) onReady(); else onFail(); }, 600);
          return;
        }
        onFail();
      };
      if (isOnMainMenu()) openFromMain();
      else navigateToMainMenu(alive, openFromMain);
    };

    // Full automated multi-screen scanner in exact 4-tab order:
    // 1) 🏆 League (before Classic match) -> 2) ⭐ Dust (Achievements "All") -> 3) 🔧 Builds (My Builds -> With a build) -> 4) 🧪 Lab -> Main Menu (switches back to League tab)
    // Automatically selects the matching Planner tab before scanning each section.
    // Runs ONLY on explicit user click or when Auto-Run is started without scanned data (never on startup).
    const runScanAllScreens = (onComplete = null) => {
      if (scanning === 'all') {
        scanning = null; state.scanningAll = false; scanStage = ''; scanRunId++;
        saveLeagueCache(cache); render();
        log('Scan All Screens stopped');
        return;
      }
      if (scanning) return;
      const myId = ++scanRunId;
      scanning = 'all';
      state.scanningAll = true;
      scanStage = 'Init';
      harvestSaveAndBundle(cache);
      harvestAchSaveAndBundle(cache);
      render();

      const alive = () => scanning === 'all' && myId === scanRunId && el.style.display !== 'none';
      const selectScanTab = (tabName, stageLbl) => {
        cfg.leagueTab = tabName;
        scanStage = stageLbl;
        render();
      };
      const isVisBtn = isVisMenuBtn;
      const findMenuBtn = findMenuNavBtn;
      const toMainMenu = (cb, tries = 7) => navigateToMainMenu(alive, cb, tries);

      const finishAll = (msg) => {
        if (myId !== scanRunId) return;
        scanning = null; state.scanningAll = false; scanStage = '';
        cfg.leagueTab = 'league';                // Always return to the first tab (🏆 League) when Scan All Screens completes
        save();
        saveLeagueCache(cache);
        render();
        log(msg || `Scan All done: ${Object.keys(cache.mons).length} Mons · ${Object.keys(cache.achs || {}).length} Ach · ${Object.keys(cache.builds || {}).length} Builds · ${Object.keys(cache.lab || {}).length} Lab`);
        if (typeof onComplete === 'function') { try { onComplete(); } catch {} }
      };

      const scrollAndHarvest = (root, harvestFn, onDone) => {
        if (!alive()) return;
        try { harvestFn(cache); } catch {}
        const scroller = findAchScroller(root);
        if (!scroller) { onDone(); return; }
        const origTop = scroller.scrollTop;
        let pos = 0, hops = 0;
        const stepH = Math.max(120, Math.floor(scroller.clientHeight * 0.75));
        const tickScroll = () => {
          if (!alive() || !scroller.isConnected) { onDone(); return; }
          scroller.scrollTop = pos;
          setTimeout(() => {
            if (!alive()) return;
            try { harvestFn(cache); } catch {}
            const maxTop = scroller.scrollHeight - scroller.clientHeight;
            if (pos >= maxTop || hops >= 36) {
              try { scroller.scrollTop = origTop; } catch {}
              onDone();
              return;
            }
            pos = Math.min(maxTop, pos + stepH);
            hops++;
            tickScroll();
          }, 70);
        };
        tickScroll();
      };

      // Stage 1: 🏆 League (direct League menu OR via Play -> Classic pre-match screen — never clicks Start Run)
      const stageLeague = () => {
        if (!alive()) return;
        selectScanTab('league', 'League');
        const afterLeague = () => {
          if (!alive()) return;
          toMainMenu(stageDust);
        };
        const scanVisibleLeagueCards = () => {
          if (!alive()) return;
          const allCards = findLeagueCardsDOM();
          if (!allCards.length) { afterLeague(); return; }
          // Clear previous mystery* placeholders so every live "???" slot is rebuilt 1-to-1 with zero stale duplicates
          for (const mk of Object.keys(cache.mons || {})) { if (mk.startsWith('mystery')) delete cache.mons[mk]; }
          // Scan ALL League cards (unlocked + catchable + locked + "???", no 40-card cap!) so total counts & challenges are 100% accurate
          const origSelected = allCards.find((c) => isElemActive(c));
          const queue = allCards;
          const scannedKeys = new Set();
          const scanStats = { dupes: [], dropped: 0 };
          let li = 0;
          const stepL = () => {
            if (!alive() || li >= queue.length) {
              if (li >= queue.length && scannedKeys.size >= 4) {
                // Reconcile 1-to-1 with the live League grid: remove stale/phantom entries not present in the scan
                for (const k of Object.keys(cache.mons || {})) { if (!scannedKeys.has(k)) delete cache.mons[k]; }
                cache.leagueExact = true;
              }
              resolveMysteryMonsFromDex(cache);
              if (origSelected && origSelected.isConnected) { try { origSelected.click(); } catch {} }
              saveLeagueCache(cache); render();
              const allM = Object.values(cache.mons || {});
              const unlM = allM.filter((m) => m.unlocked).length;
              const apiCnt = allM.filter((m) => m.fromPokeApi).length;
              const hud = readLeagueProgressHUD();
              log(`League scan: ${unlM}/${allM.length} unlocked${hud ? ` (HUD: ${hud.unlocked}/${hud.total})` : ''} · ${queue.length} cards${apiCnt ? ` · ${apiCnt} via PokéAPI` : ''}${scanStats.dupes.length ? ` · ${scanStats.dupes.length} forms` : ''}`);
              afterLeague();
              return;
            }
            const card = queue[li++];
            const snap = snapshotDetailCandidates();
            clickCardAndWait(card, alive, () => {
              try { harvestLeagueDOM(cache, snap, card, li, scannedKeys, scanStats, queue); } catch {}
              scheduleScanRenderAsync(li, queue.length, scanStats.lastName || '');
              setTimeout(stepL, 12);
            });
          };
          stepL();
        };

        toMainMenu(() => {
          const directLeague = findMenuBtn(/the\s*league|\bleague\b|\bliga\b|联盟/i);
          if (directLeague) {
            try { directLeague.click(); } catch {}
            setTimeout(scanVisibleLeagueCards, 600);
            return;
          }
          const playBtn = document.querySelector('button.mm-item.play');
          if (!playBtn || !isVisBtn(playBtn)) { afterLeague(); return; }
          try { playBtn.click(); } catch {}
          const waitForClassic = (tries = 14) => {
            if (!alive()) return;
            const classicBtn = [...document.querySelectorAll('.mh-pill')].find((b) => isVisBtn(b) && /经典模式|clásico|classic/i.test((b.innerText || '').replace(/\n/g, ' ')) && !/ranked|clasificatoria|排位|co-?op|duel/i.test(b.innerText || ''));
            if (!classicBtn) {
              if (tries > 0) { setTimeout(() => waitForClassic(tries - 1), 250); return; }
              scanVisibleLeagueCards();
              return;
            }
            setTimeout(() => {
              if (!alive()) return;
              try { if (classicBtn.isConnected) classicBtn.click(); } catch {}
              const waitForCards = (ctries = 14) => {
                if (!alive()) return;
                if (findLeagueCardsDOM().length >= 3) { setTimeout(scanVisibleLeagueCards, 300); return; }
                if (ctries === 11) {
                  const stillPill = [...document.querySelectorAll('.mh-pill')].find((b) => isVisBtn(b) && /经典模式|clásico|classic/i.test((b.innerText || '').replace(/\n/g, ' ')) && !/ranked|clasificatoria|排位|co-?op|duel/i.test(b.innerText || ''));
                  if (stillPill) { try { stillPill.click(); } catch {} }
                }
                if (ctries > 0) { setTimeout(() => waitForCards(ctries - 1), 250); return; }
                const openRoster = [...document.querySelectorAll('button')].find((b) => isVisBtn(b) && !b.classList.contains('red') && /league|roster|starter|partner|select|choose|pok[eé]mon|next|continue/i.test(b.innerText || '') && !/start|launch|play|empezar|出发/i.test(b.innerText || ''));
                if (openRoster) {
                  try { openRoster.click(); } catch {}
                  setTimeout(scanVisibleLeagueCards, 700);
                } else {
                  scanVisibleLeagueCards();
                }
              };
              setTimeout(() => waitForCards(14), 300);
            }, 350);
          };
          setTimeout(() => waitForClassic(14), 450);
        });
      };

      // Stage 2: ⭐ Dust (Achievements "All" filter + smooth scroll)
      const stageDust = () => {
        if (!alive()) return;
        selectScanTab('dust', 'Achievements');
        toMainMenu(() => {
          const btn = findMenuBtn(/achievements?|logros?|成就|troph/i);
          if (!btn) { stageBuilds(); return; }
          try { btn.click(); } catch {}
          setTimeout(() => {
            if (!alive()) return;
            const root = findAchContainer();
            if (!root) { toMainMenu(stageBuilds); return; }
            const tabs = findAchTabsDOM(root);
            const allTab = tabs.find((t) => /^(all|todos|todas|全部|所有)(\s*[\(\[]?\d+[\)\]]?)?$/i.test((t.innerText || '').trim()));
            const onAll = allTab && isElemActive(allTab);
            const doScroll = () => scrollAndHarvest(findAchContainer() || root, harvestAchDOM, () => {
              saveLeagueCache(cache); render();
              toMainMenu(stageBuilds);
            });
            if (allTab && allTab.isConnected && !onAll) { try { allTab.click(); } catch {} setTimeout(doScroll, 220); }
            else doScroll();
          }, 550);
        });
      };

      // Stage 3: 🔧 Builds ("My Builds" -> "With a build" -> scan every Pokémon's plans & 5 category tabs)
      const stageBuilds = () => {
        if (!alive()) return;
        selectScanTab('builds', 'Builds');
        const runCoreBuilds = () => {
          if (!alive()) return;
          scanBuildsSubscreenCore({
            activeOnly: false,
            alive,
            onProgress: (lbl) => { scanStage = lbl; render(); },
            onDone: () => {
              if (!alive()) return;
              saveLeagueCache(cache); render();
              toMainMenu(stageLab);
            },
          });
        };
        toMainMenu(() => {
          if (!alive()) return;
          if (isBuildScreenOpen() || findBuildsSubscreenBtn(document)) {
            runCoreBuilds();
            return;
          }
          const bBtn = findMenuBtn(/\bbuilds?\b|build\s*plans?|build\s*planner|构筑|配装/i);
          if (bBtn) {
            try { bBtn.click(); } catch {}
            setTimeout(() => { if (alive()) runCoreBuilds(); }, 550);
            return;
          }
          stageLab();
        });
      };

      // Stage 4: 🧪 Lab (cycles any Lab sub-tabs + smooth scroll) -> Main Menu
      const stageLab = () => {
        if (!alive()) return;
        selectScanTab('lab', 'Lab');
        toMainMenu(() => {
          const btn = findMenuBtn(/\blab\b|laboratory|laboratorio|research|实验室|upgrades?/i);
          if (!btn) { finishAll(); return; }
          try { btn.click(); } catch {}
          setTimeout(() => {
            if (!alive()) return;
            const root = findLabContainer();
            if (!root) { toMainMenu(() => finishAll()); return; }
            const tabs = findLabTabsDOM(root);
            const origTab = tabs.find((t) => isElemActive(t)) || tabs[0] || null;
            if (tabs.length >= 2) {
              let ti = 0;
              const stepLabTab = () => {
                if (!alive() || ti >= tabs.length) {
                  if (origTab?.isConnected && !isElemActive(origTab)) { try { origTab.click(); } catch {} }
                  saveLeagueCache(cache); render();
                  toMainMenu(() => finishAll());
                  return;
                }
                const tb = tabs[ti++];
                if (tb?.isConnected) { try { tb.click(); } catch {} }
                setTimeout(() => {
                  if (!alive()) return;
                  scrollAndHarvest(findLabContainer() || root, harvestLabDOM, () => {
                    saveLeagueCache(cache); render();
                    setTimeout(stepLabTab, 80);
                  });
                }, 220);
              };
              stepLabTab();
            } else {
              scrollAndHarvest(root, harvestLabDOM, () => {
                saveLeagueCache(cache); render();
                toMainMenu(() => finishAll());
              });
            }
          }, 600);
        });
      };

      stageLeague();
    };

    const runLeagueAutoScan = () => {
      if (scanning === 'league') { scanning = null; scanStage = ''; scanRunId++; saveLeagueCache(cache); render(); return; }
      if (scanning) return;
      const myId = ++scanRunId;
      scanning = 'league';
      scanStage = 'League';
      render();
      const alive = () => scanning === 'league' && myId === scanRunId && el.style.display !== 'none';
      const failLeague = () => {
        if (myId !== scanRunId) return;
        scanning = null; scanStage = '';
        harvestSaveAndBundle(cache);
        saveLeagueCache(cache);
        render();
        log('Could not open "The League" screen — navigate to it or Main Menu and retry');
      };
      const startLeagueScan = () => {
        if (!alive()) return;
        const allCards = findLeagueCardsDOM();
        if (!allCards.length) { failLeague(); return; }
        // Clear previous mystery* placeholders so every live "???" slot is rebuilt 1-to-1 with zero stale duplicates
        for (const mk of Object.keys(cache.mons || {})) { if (mk.startsWith('mystery')) delete cache.mons[mk]; }
        const origSelected = allCards.find((c) => isElemActive(c));
        // Detect if a restrictive filter tab (Locked / Unlocked / Shiny / Kanto...) is currently active instead of "All"
        const isFilteredView = (() => {
          try {
            const btns = [...document.querySelectorAll('button, [role="tab"]')].filter((b) => b.offsetParent && !b.closest('#pb-bot, #pb-league'));
            const allBtn = btns.find((b) => /^(all|todos|todas|全部)(\s*[\(\[]?\d+[\)\]]?)?$/i.test((b.innerText || '').trim()));
            const subActive = btns.find((b) => /^(locked|unlocked|shiny|shinies|eligible|catchable|kanto|johto|hoenn|sinnoh)(\s*[\(\[]?\d+[\)\]]?)?$/i.test((b.innerText || '').trim()) && isElemActive(b));
            return !!subActive && (!allBtn || !isElemActive(allBtn));
          } catch { return false; }
        })();
        // Click ALL League cards (unlocked + catchable + locked) so every sprite tile & detail panel is read accurately!
        const queue = allCards;
        const scannedKeys = new Set();
        const scanStats = { dupes: [], dropped: 0 };
        let idx = 0;
        const step = () => {
          if (!alive() || idx >= queue.length) {
            const finishedAll = idx >= queue.length;
            if (myId === scanRunId) { scanning = null; scanStage = ''; }
            if (finishedAll && scannedKeys.size >= 4 && !isFilteredView) {
              // Reconcile 1-to-1 with the live League grid: remove stale/phantom entries not present in the scan
              for (const k of Object.keys(cache.mons || {})) { if (!scannedKeys.has(k)) delete cache.mons[k]; }
              cache.leagueExact = true;
            }
            resolveMysteryMonsFromDex(cache);
            if (origSelected && origSelected.isConnected) { try { origSelected.click(); } catch {} }
            saveLeagueCache(cache);
            render();
            const allM = Object.values(cache.mons || {});
            const unlM = allM.filter((m) => m.unlocked).length;
            const apiCnt = allM.filter((m) => m.fromPokeApi).length;
            const hud = readLeagueProgressHUD();
            log(`League Auto-Scan done: ${unlM}/${allM.length} unlocked${hud ? ` (HUD: ${hud.unlocked}/${hud.total})` : ''} · ${idx}/${queue.length} cards${apiCnt ? ` · ${apiCnt} via PokéAPI` : ''}${scanStats.dupes.length ? ` · ${scanStats.dupes.length} forms` : ''}`);
            return;
          }
          const card = queue[idx++];
          const snap = snapshotDetailCandidates();
          clickCardAndWait(card, alive, () => {
            try { harvestLeagueDOM(cache, snap, card, idx, scannedKeys, scanStats, queue); } catch {}
            scheduleScanRenderAsync(idx, queue.length, scanStats.lastName || '');
            setTimeout(step, 12);
          });
        };
        step();
      };
      ensureOnScreen('league', alive, startLeagueScan, failLeague);
    };

    const runAchAutoScan = () => {
      if (scanning === 'ach') { scanning = null; scanStage = ''; scanRunId++; saveLeagueCache(cache); render(); return; }
      if (scanning) return;
      const myId = ++scanRunId;
      scanning = 'ach';
      scanStage = 'Achievements';
      harvestAchSaveAndBundle(cache);
      render();
      const alive = () => scanning === 'ach' && myId === scanRunId && el.style.display !== 'none';
      const failAch = () => {
        if (myId !== scanRunId) return;
        scanning = null; scanStage = '';
        saveLeagueCache(cache);
        render();
        log('Could not open "Achievements" screen — navigate to it or Main Menu and retry');
      };
      const startAchScan = () => {
        if (!alive()) return;
        const root = findAchContainer();
        const achHits0 = harvestAchDOM(cache);
        if (!root && findAchCardsDOM().length < 2) { failAch(); return; }
        // Stay on the "All" filter (it already contains every achievement) instead of clicking through other filter buttons
        const tabs = findAchTabsDOM(root);
        const allTab = tabs.find((t) => /^(all|todos|todas|全部|所有)(\s*[\(\[]?\d+[\)\]]?)?$/i.test((t.innerText || '').trim()));
        const alreadyOnAll = allTab && (/\bon\b|\bactive\b|\bsel/.test(String(allTab.className || '').toLowerCase()) || allTab.getAttribute('aria-selected') === 'true');
        let totalNew = achHits0;

        const finish = () => {
          if (myId === scanRunId) { scanning = null; scanStage = ''; }
          saveLeagueCache(cache);
          render();
          log(`Achievements Auto-Scan done: ${Object.keys(cache.achs || {}).length} total (+${totalNew} new)`);
        };

        const scanScroll = () => {
          if (!alive() || !isAchScreenOpen()) { finish(); return; }
          const curRoot = findAchContainer() || root;
          const scroller = findAchScroller(curRoot);
          try { totalNew += harvestAchDOM(cache); } catch {}
          if (!scroller) { finish(); return; }
          const origTop = scroller.scrollTop;
          let pos = 0;
          const stepH = Math.max(120, Math.floor(scroller.clientHeight * 0.75));
          let hops = 0;
          const scrollStep = () => {
            if (!alive() || !scroller.isConnected || !isAchScreenOpen()) { finish(); return; }
            scroller.scrollTop = pos;
            setTimeout(() => {
              if (!alive()) return;
              try { totalNew += harvestAchDOM(cache); } catch {}
              const maxTop = scroller.scrollHeight - scroller.clientHeight;
              if (pos >= maxTop || hops >= 40) {
                try { scroller.scrollTop = origTop; } catch {}
                finish();
                return;
              }
              pos = Math.min(maxTop, pos + stepH);
              hops++;
              scrollStep();
            }, 75);
          };
          scrollStep();
        };

        if (allTab && allTab.isConnected && !alreadyOnAll) {
          try { allTab.click(); } catch {}
          setTimeout(scanScroll, 180);
        } else {
          scanScroll();
        }
      };
      ensureOnScreen('ach', alive, startAchScan, failAch);
    };

    let buildsScanMode = null;                   // null | 'active' | 'all'
    const runBuildsAutoScan = (mode = 'all') => {
      const m = mode === 'active' ? 'active' : 'all';
      if (scanning === 'builds') { scanning = null; buildsScanMode = null; scanStage = ''; scanRunId++; saveLeagueCache(cache); render(); return; }
      if (scanning) return;
      const saveHits = harvestBuildsFromSave(cache);
      const myId = ++scanRunId;
      scanning = 'builds';
      buildsScanMode = m;
      scanStage = m === 'active' ? 'Active Pokémon' : 'All Pokémon';
      render();
      const alive = () => scanning === 'builds' && myId === scanRunId && el.style.display !== 'none';
      const failBuilds = () => {
        if (myId !== scanRunId) return;
        scanning = null; buildsScanMode = null; scanStage = '';
        saveLeagueCache(cache);
        render();
        log(saveHits ? `Loaded ${saveHits} build plan(s) from save data` : 'Could not open "Builds" screen — navigate to it or Main Menu and retry');
      };
      ensureOnScreen('builds', alive, () => {
        if (!alive()) return;
        scanBuildsSubscreenCore({
          activeOnly: m === 'active',
          alive,
          onProgress: (lbl) => { scanStage = lbl; render(); },
          onDone: () => {
            if (myId !== scanRunId) return;
            harvestBuildsFromSave(cache);
            scanning = null; buildsScanMode = null; scanStage = '';
            saveLeagueCache(cache);
            render();
            log(`Builds Auto-Scan (${m === 'active' ? 'Active Pokémon' : 'All Pokémon'}) done: ${Object.keys(cache.builds || {}).length} plan(s)`);
          },
        });
      }, failBuilds);
    };

    const runLabAutoScan = () => {
      if (scanning === 'lab') { scanning = null; scanStage = ''; scanRunId++; saveLeagueCache(cache); render(); return; }
      if (scanning) return;
      const myId = ++scanRunId;
      scanning = 'lab';
      scanStage = 'Lab';
      render();
      const alive = () => scanning === 'lab' && myId === scanRunId && el.style.display !== 'none';
      const failLab = () => {
        if (myId !== scanRunId) return;
        scanning = null; scanStage = '';
        saveLeagueCache(cache);
        render();
        log('Could not open "Lab" screen — navigate to it or Main Menu and retry');
      };
      const startLabScan = () => {
        if (!alive()) return;
        const root = findLabContainer();
        if (!root) { failLab(); return; }
        const scrollLab = (scope, done) => {
          if (!alive()) return;
          try { harvestLabDOM(cache); } catch {}
          const scroller = findAchScroller(scope);
          if (!scroller) { done(); return; }
          const origTop = scroller.scrollTop;
          let pos = 0, hops = 0;
          const stepH = Math.max(120, Math.floor(scroller.clientHeight * 0.75));
          const tickS = () => {
            if (!alive() || !scroller.isConnected) { done(); return; }
            scroller.scrollTop = pos;
            setTimeout(() => {
              if (!alive()) return;
              try { harvestLabDOM(cache); } catch {}
              const maxTop = scroller.scrollHeight - scroller.clientHeight;
              if (pos >= maxTop || hops >= 36) {
                try { scroller.scrollTop = origTop; } catch {}
                done(); return;
              }
              pos = Math.min(maxTop, pos + stepH);
              hops++;
              tickS();
            }, 70);
          };
          tickS();
        };
        const finishLab = () => {
          if (myId !== scanRunId) return;
          scanning = null; scanStage = '';
          saveLeagueCache(cache); render();
          log(`Lab Auto-Scan done: ${Object.keys(cache.lab || {}).length} upgrade(s)`);
        };
        const tabs = findLabTabsDOM(root);
        const origTab = tabs.find((t) => isElemActive(t)) || tabs[0] || null;
        if (tabs.length >= 2) {
          let ti = 0;
          const stepT = () => {
            if (!alive() || ti >= tabs.length) {
              if (origTab?.isConnected && !isElemActive(origTab)) { try { origTab.click(); } catch {} }
              finishLab(); return;
            }
            const tb = tabs[ti++];
            if (tb?.isConnected) { try { tb.click(); } catch {} }
            setTimeout(() => {
              if (!alive()) return;
              scrollLab(findLabContainer() || root, () => { saveLeagueCache(cache); render(); setTimeout(stepT, 80); });
            }, 220);
          };
          stepT();
        } else {
          scrollLab(root, finishLab);
        }
      };
      ensureOnScreen('lab', alive, startLabScan, failLab);
    };

    // Select a specific unlocked Pokémon inside The League using the exact same navigation as League Scan (ensureOnScreen('league')),
    // then click Confirm/Select if present and return to Main Menu (unless already on Classic pre-match Start screen).
    const selectPokemonInLeague = (monName, onDone = null) => {
      const wantName = String(monName || '').trim();
      const wantKey = normId(wantName);
      if (!wantKey || /any.*partner/i.test(wantName)) { if (typeof onDone === 'function') onDone(false); return; }
      if (scanning) { if (typeof onDone === 'function') onDone(false); return; }
      const myId = ++scanRunId;
      scanning = 'pick_mon';
      scanStage = `Select: ${wantName}`;
      render();
      const alive = () => scanning === 'pick_mon' && myId === scanRunId && el.style.display !== 'none';
      const finish = (ok, msg = '', needMain = true) => {
        if (myId === scanRunId) { scanning = null; scanStage = ''; }
        render();
        if (msg) log(msg);
        const onClassicReady = !!document.querySelector('button.btn.big.red, .rg-tier');
        if (needMain && !onClassicReady) {
          navigateToMainMenu(() => el.style.display !== 'none', () => { if (typeof onDone === 'function') onDone(ok); });
        } else {
          if (typeof onDone === 'function') onDone(ok);
        }
      };
      const NOISE_SEL = 'button, .badge, [class*="badge" i], [class*="rarity" i], [class*="tier" i], [class*="fav" i], [class*="star" i], [class*="heart" i], [class*="lock" i], [class*="shiny" i], [class*="tag" i], [class*="chip" i]';
      const BADGE_SKIP = /^(?:common|uncommon|rare|epic|legendary|mythic|starter|favorite|favourited|favorited|fav|locked|unlocked|new|ready|shiny|owned|all|in\s+my\s+league)$/i;
      const cardMatchKey = (card) => {
        const keys = [];
        const pushK = (raw) => {
          const t = String(raw || '').replace(/^#?\d+\s*/, '').replace(/[🔒✨★☆⭐♥❤✓✔]/g, '').trim();
          if (!t || BADGE_SKIP.test(t) || /^\?+$/.test(t)) return;
          const k = normId(t);
          if (k && k.length >= 2 && !keys.includes(k)) keys.push(k);
        };
        try {
          const nameNodes = [...card.querySelectorAll('[class*="name" i], h1, h2, h3, h4, figcaption, [class*="label" i]')]
            .filter((n) => !n.matches(NOISE_SEL) && !n.closest(NOISE_SEL));
          const leaves = nameNodes.filter((n) => !nameNodes.some((o) => o !== n && n.contains(o)));
          for (const n of (leaves.length ? leaves : nameNodes)) pushK(n.innerText || n.textContent || '');
        } catch {}
        pushK(card.dataset?.name);
        pushK(card.dataset?.species);
        pushK(card.dataset?.id);
        const img = card.querySelector('img');
        if (img) {
          pushK(img.alt);
          const src = img.getAttribute('src') || img.src || '';
          const stem = (src.split('/').pop() || '').split('?')[0].replace(/\.[a-z0-9]+$/i, '')
            .replace(/^(?:poke|mon|sprite|icon|char|thumb|shiny|normal|front|portrait)[_-]+/i, '')
            .replace(/[_-]+(?:sprite|icon|thumb|shiny|normal|front|portrait|small|mini)$/i, '');
          if (stem && !/^\d+$/.test(stem)) pushK(stem);
        }
        (card.innerText || '').split(/\n/).forEach(pushK);
        return keys;
      };
      const findMatchingCard = () => {
        const cards = findLeagueCardsDOM().filter((c) => !isLeagueCardElLocked(c));
        const exact = cards.find((c) => cardMatchKey(c).includes(wantKey));
        if (exact) return exact;
        return cards.find((c) => cardMatchKey(c).some((k) => k.length >= 3 && (k.includes(wantKey) || wantKey.includes(k)))) || null;
      };
      const clickConfirmOrDone = () => {
        if (!alive()) return;
        const btns = [...document.querySelectorAll('button, [role="button"]')].filter((b) => isVisMenuBtn(b));
        const goBtn = document.querySelector('button.ls-go');
        const confirmBtn = (goBtn && isVisMenuBtn(goBtn)) ? goBtn : btns.find((b) => {
          const t = (b.innerText || '').replace(/\s+/g, ' ').trim();
          if (!t || t.length > 40 || /locked|look\s+for\s+it|back|close|cancel|reset|random|filter|all|shiny|wardrobe|in\s+my\s+league/i.test(t)) return false;
          return /^(?:select|choose|use|equip|pick|confirm|ready|play(?:\s+with|\s+as)?|set\s+(?:active|partner|starter)|elegir|seleccionar|选择|确认|出战)\b/i.test(t);
        });
        if (confirmBtn) {
          try { confirmBtn.click(); } catch {}
          setTimeout(() => finish(true, `Auto-Run: selected ${wantName} in League`), 450);
        } else {
          finish(true, `Auto-Run: selected ${wantName} in League`);
        }
      };
      const tryPickInLeague = (usedSearch = false) => {
        if (!alive()) return;
        const match = findMatchingCard();
        if (match) {
          try { match.scrollIntoView({ block: 'center' }); } catch {}
          setTimeout(() => {
            if (!alive()) return;
            try { match.click(); } catch {}
            setTimeout(clickConfirmOrDone, 320);
          }, 120);
          return;
        }
        if (!usedSearch) {
          const searchInp = [...document.querySelectorAll('input[type="text"], input[type="search"], input:not([type])')]
            .find((i) => i.offsetParent && !i.closest('#pb-bot, #pb-league') && /search|name|buscar|搜索/i.test(`${i.placeholder || ''} ${i.getAttribute('aria-label') || ''}`));
          if (searchInp) {
            try {
              const nativeSet = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set;
              if (nativeSet) nativeSet.call(searchInp, wantName);
              else searchInp.value = wantName;
              searchInp.dispatchEvent(new Event('input', { bubbles: true }));
              searchInp.dispatchEvent(new Event('change', { bubbles: true }));
            } catch {}
            setTimeout(() => tryPickInLeague(true), 350);
            return;
          }
        }
        finish(false, `Auto-Run: could not find unlocked "${wantName}" in League — using current starter`);
      };
      ensureOnScreen('league', alive, () => setTimeout(() => tryPickInLeague(false), 260), () => finish(false, `Auto-Run: could not open League to pick ${wantName}`, false));
    };
    state.selectPokemonInLeague = selectPokemonInLeague;

    // Mark a Pokémon as "Wanted Pokémon" in The League ("Look for it" button) so its line spawns sooner on its habitat maps
    const markPokemonWanted = (monName, monKey = '', onDone = null, returnToMenu = false) => {
      const wantName = String(monName || '').trim();
      const wantKey = normId(monKey || wantName);
      if (!wantKey) { if (typeof onDone === 'function') onDone(false); return; }
      if (scanning) { if (typeof onDone === 'function') onDone(false); return; }
      const myId = ++scanRunId;
      scanning = 'wanted';
      scanStage = `Wanted: ${wantName}`;
      render();
      const alive = () => scanning === 'wanted' && myId === scanRunId && el.style.display !== 'none';
      const finish = (ok, msg = '') => {
        if (myId === scanRunId) { scanning = null; scanStage = ''; }
        saveLeagueCache(cache);
        render();
        if (msg) log(msg);
        if (returnToMenu) navigateToMainMenu(() => myId === scanRunId && el.style.display !== 'none', () => { if (typeof onDone === 'function') onDone(ok); });
        else if (typeof onDone === 'function') onDone(ok);
      };
      const clickLookForIt = () => {
        if (!alive()) return;
        const btns = [...document.querySelectorAll('button, [role="button"]')].filter((b) => b.offsetParent && !b.closest('#pb-bot, #pb-league'));
        const lookBtn = btns.find((b) => /^look\s+for\s+it$/i.test((b.innerText || '').replace(/\s+/g, ' ').trim()));
        const alreadyBtn = btns.find((b) => /^(?:looking\s+for\s+it|stop\s+looking|wanted|marked)$/i.test((b.innerText || '').replace(/\s+/g, ' ').trim()));
        if (alreadyBtn) {
          for (const [k, m] of Object.entries(cache.mons || {})) { if (m) m.wanted = (k === wantKey); }
          finish(true, `🏷 ${wantName} is already marked Wanted`);
          return;
        }
        if (lookBtn && !lookBtn.disabled) {
          try { lookBtn.click(); } catch {}
          for (const [k, m] of Object.entries(cache.mons || {})) { if (m) m.wanted = (k === wantKey); }
          setTimeout(() => finish(true, `🏷 Marked Wanted: ${wantName} ("Look for it")`), 280);
          return;
        }
        finish(false, `Wanted: "Look for it" button not available for ${wantName}`);
      };
      const findAndClickCard = () => {
        if (!alive()) return;
        const cards = findLeagueCardsDOM();
        const matchCard = cards.find((c) => {
          const t = normId(c.innerText || '');
          const img = normId(c.querySelector('img')?.alt || c.querySelector('img')?.src || '');
          const ds = normId(c.dataset?.id || c.dataset?.name || '');
          return (t && t.includes(wantKey)) || (img && img.includes(wantKey)) || (ds && ds === wantKey);
        });
        if (matchCard) {
          clickCardAndWait(matchCard, alive, () => setTimeout(clickLookForIt, 140));
          return;
        }
        // Fallback: use League's "Search by name..." input to filter to wantName, then click first card!
        const searchInp = [...document.querySelectorAll('input[type="text"], input[type="search"], input:not([type])')]
          .find((i) => i.offsetParent && !i.closest('#pb-bot, #pb-league') && /search|buscar|name/i.test(`${i.placeholder || ''} ${i.className || ''}`));
        if (searchInp && wantName && !/^\?/.test(wantName)) {
          const prevVal = searchInp.value;
          try {
            const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
            if (setter) setter.call(searchInp, wantName); else searchInp.value = wantName;
            searchInp.dispatchEvent(new Event('input', { bubbles: true }));
          } catch {}
          setTimeout(() => {
            if (!alive()) return;
            const c2 = findLeagueCardsDOM();
            const hit = c2.find((c) => normId(c.innerText || '').includes(wantKey)) || c2[0];
            const restoreSearch = () => {
              try {
                const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
                if (setter) setter.call(searchInp, prevVal); else searchInp.value = prevVal;
                searchInp.dispatchEvent(new Event('input', { bubbles: true }));
              } catch {}
            };
            if (hit) {
              clickCardAndWait(hit, alive, () => setTimeout(() => {
                const btns = [...document.querySelectorAll('button, [role="button"]')].filter((b) => b.offsetParent && !b.closest('#pb-bot, #pb-league'));
                const lookBtn = btns.find((b) => /^look\s+for\s+it$/i.test((b.innerText || '').replace(/\s+/g, ' ').trim()));
                if (lookBtn && !lookBtn.disabled) { try { lookBtn.click(); } catch {} }
                for (const [k, m] of Object.entries(cache.mons || {})) { if (m) m.wanted = (k === wantKey); }
                restoreSearch();
                setTimeout(() => finish(true, `🏷 Marked Wanted: ${wantName}`), 220);
              }, 140));
            } else {
              restoreSearch();
              finish(false, `Wanted: could not find ${wantName} in League`);
            }
          }, 260);
          return;
        }
        finish(false, `Wanted: could not locate ${wantName} in League`);
      };
      ensureOnScreen('league', alive, findAndClickCard, () => finish(false, `Wanted: could not open League for ${wantName}`));
    };
    state.markPokemonWanted = markPokemonWanted;

    const buyNextLab = () => {
      const root = findLabContainer();
      if (!root) return false;
      harvestLabDOM(cache);
      const best = pickBestLabUpgrade(cache, root);
      if (!best || !best.buyBtn || !best.buyBtn.isConnected) return false;
      try { best.buyBtn.click(); } catch { return false; }
      log(`Lab Auto-Buy: ${best.name}${best.cost ? ` (${best.cost} Dust)` : ''}${best.isBuildItem ? ' [Build]' : ''}`);
      setTimeout(() => { try { harvestLabDOM(cache); syncBuildsWithProgress(cache); saveLeagueCache(cache); render(); } catch {} }, 350);
      return true;
    };
    state.buyNextLab = buyNextLab;
    state.refreshPlannerCache = () => {
      harvestSaveAndBundle(cache); harvestAchSaveAndBundle(cache);
      harvestAchDOM(cache); harvestLabDOM(cache);
      syncBuildsWithProgress(cache);
      saveLeagueCache(cache);
    };
    state.registerDiscoveredMaps = (names) => {
      if (!Array.isArray(names) || !names.length) return;
      if (!cache.meta) cache.meta = { runs: 0, maps: [], diffs: [], played: [] };
      if (!Array.isArray(cache.meta.maps)) cache.meta.maps = [];
      const have = new Set(cache.meta.maps.map((m) => normId(m)));
      let added = false;
      for (const n of names) {
        const clean = String(n || '').replace(/\s+/g, ' ').trim();
        const k = normId(clean);
        if (k && k.length >= 3 && !have.has(k)) { have.add(k); cache.meta.maps.push(clean); added = true; }
      }
      if (added) { cache.__rev = (cache.__rev || 0) + 1; saveLeagueCache(cache); if (cfg.leagueOpen) render(); }
    };

    const placeLeague = () => {
      if (cfg.leagueX != null && cfg.leagueY != null) {
        cfg.leagueX = Math.max(0, Math.min(innerWidth - 100, cfg.leagueX));
        cfg.leagueY = Math.max(0, Math.min(innerHeight - 60, cfg.leagueY));
        el.style.left = cfg.leagueX + 'px'; el.style.top = cfg.leagueY + 'px';
      }
      const top = el.getBoundingClientRect().top;
      el.style.maxHeight = Math.max(120, innerHeight - top - 8) + 'px';
    };
    const matchesQ = (...parts) => !query || parts.join(' ').toLowerCase().includes(query);
    const progBar = (m) => m.max > 0 ? `<div class="lprog"><i style="width:${Math.min(100, Math.round((m.cur / m.max) * 100))}%"></i></div>` : '';
    const isTuned = (nm) => !!cfg.leagueTarget && cfg.leagueTarget.name === nm;
    // Stuck-target rotation tracker, rolling Run History & pre/post-run progress snapshot
    let preRunSnap = null;
    let preRunTargetSig = '';
    let preRunMeta = null;
    const stuckTracker = { sig: '', streak: 0, skippedSigs: new Set() };
    const loadRunHistory = () => {
      try {
        const arr = JSON.parse(localStorage.getItem(RUN_HIST_KEY) || '[]');
        return Array.isArray(arr) ? arr : [];
      } catch { return []; }
    };
    const saveRunHistory = (list) => {
      try { localStorage.setItem(RUN_HIST_KEY, JSON.stringify((list || []).slice(0, 25))); } catch {}
    };
    const pushToGoalQueue = (item) => {
      if (!item || !item.mode) return;
      const q = Array.isArray(cfg.goalQueue) ? [...cfg.goalQueue] : [];
      const sig = `${item.mode}::${item.label || ''}::${item.goal?.kind || ''}:${item.goal?.key || ''}::${item.monKey || ''}:${item.planId || ''}`;
      if (q.some((x) => x.sig === sig)) { log(`Already in Goal Queue: ${item.label}`); return; }
      q.push({ ...item, sig, addedAt: Date.now() });
      cfg.goalQueue = q.slice(0, 12);
      save();
      log(`📋 Added to Goal Queue: ${item.label}`);
      render();
    };
    const startNextQueuedGoal = (completedLabel = '') => {
      const q = Array.isArray(cfg.goalQueue) ? [...cfg.goalQueue] : [];
      if (!q.length) return false;
      const next = q.shift();
      cfg.goalQueue = q;
      if (next.mode === 'league' && next.goal) {
        cfg.leagueGoal = next.goal;
        pickerKind = normPickerKind(next.goal.kind);
      } else if (next.mode === 'build') {
        if (next.monKey != null) cfg.targetBuildMon = next.monKey;
        if (next.planId != null) cfg.targetBuildPlan = next.planId;
      }
      cfg.autoPlan = next.mode;
      cfg.autoRestart = true;
      state.autoPickedStarter = null;
      state.autoPickedPlan = null;
      state.autoStartAt = 0;
      stuckTracker.skippedSigs.clear();
      stuckTracker.streak = 0;
      save();
      if (typeof syncBot === 'function') syncBot();
      log(completedLabel ? `📋 "${completedLabel}" done → Queue advancing to: ${next.label}` : `📋 Starting Goal Queue: ${next.label}`);
      recomputeAutoPlan();
      return true;
    };
    const takeProgressSnapshot = (c) => {
      const unlockedSet = new Set();
      const monProg = {};
      let shinies = 0;
      for (const [k, m] of Object.entries(c?.mons || {})) {
        if (!m) continue;
        if (m.unlocked) unlockedSet.add(k);
        else monProg[k] = (m.cur || 0) + (m.eligible ? 1000000 : 0);
        if (m.shiny) shinies++;
      }
      const achProg = {};
      for (const [k, a] of Object.entries(c?.achs || {})) {
        if (!a) continue;
        achProg[k] = (a.cur || 0) + (a.done ? 100000 : 0) + (a.claimable ? 200000 : 0) + (a.claimed ? 500000 : 0);
      }
      let buildMissing = 0;
      for (const b of Object.values(c?.builds || {})) {
        for (const it of dedupeBuildItems(b?.items)) { if (!it.owned || it.locked) buildMissing++; }
      }
      return { unlockedSet, shinies, dust: readCurrentStardust(), monProg, achProg, buildMissing, ts: Date.now() };
    };
    const setGoal = (goal) => { cfg.leagueGoal = goal; pickerKind = normPickerKind(goal.kind); stuckTracker.skippedSigs.clear(); stuckTracker.streak = 0; save(); if (cfg.autoPlan === 'league') recomputeAutoPlan(); else render(); };
    const pinGoal = (goal) => {
      const list = Array.isArray(cfg.pinnedTargets) ? [...cfg.pinnedTargets] : [];
      if (!list.some((x) => x.kind === goal.kind && x.key === goal.key && x.label === goal.label)) {
        list.push(goal);
        cfg.pinnedTargets = list.slice(-8);
        save();
      }
    };

    // Sync active scanned Build Plan strictly for the matching Pokémon (never falls back to another Pokémon's build!)
    const syncActiveBuildItems = (partnerHint = '', strictInRun = false) => {
      const allB = Object.values(cache.builds || {});
      const candKeys = new Set();
      const addK = (v) => { const k = normId(v || ''); if (k && k.length >= 2) candKeys.add(k); };
      addK(partnerHint);
      if (strictInRun || state.run) {
        addK(state.runStarterSpecies);
        addK(state.run?.player?.starter);
        addK(state.run?.player?.baseSpecies);
        addK(state.run?.player?.species);
        addK(state.run?.player?.name);
      } else if (!candKeys.size) {
        addK(state.autoPlanTarget?.partner);
        addK(cfg.leagueTarget?.partner);
      }
      const matchesMon = (b) => {
        if (!b || !candKeys.size) return false;
        const bpk = b.partnerKey || normId(b.partner || '');
        return !!bpk && candKeys.has(bpk);
      };
      let bld = null;
      if (cfg.targetBuildPlan && cache.builds?.[cfg.targetBuildPlan] && matchesMon(cache.builds[cfg.targetBuildPlan])) {
        bld = cache.builds[cfg.targetBuildPlan];
      }
      if (!bld && candKeys.size) {
        bld = allB.find((b) => matchesMon(b) && b.selected)
          || allB.find((b) => matchesMon(b))
          || null;
      }
      const itemSet = new Set();
      const moveSet = new Set();
      const fusionMoveSet = new Set();
      const fusionSet = new Set();
      if (bld) {
        for (const it of dedupeBuildItems(bld.items)) {
          const keys = [it.key, normId(it.name || '')].filter((k) => k && k.length >= 3);
          for (const k of keys) {
            itemSet.add(k);
            if (it.kind === 'move') {
              moveSet.add(k);
              if (it.forFusion) fusionMoveSet.add(k);
            } else if (it.kind === 'fusion') {
              fusionSet.add(k);
            }
          }
        }
      }
      state.activeBuildItemNames = itemSet;
      state.activeBuildMoveNames = moveSet;
      state.activeBuildFusionMoveNames = fusionMoveSet;
      state.activeBuildFusionNames = fusionSet;
      state.activeBuildObj = bld;
      return bld;
    };
    state.syncActiveBuildItems = syncActiveBuildItems;
    const pickBuildPlanNameFor = (partnerName) => {
      const pk = normId(partnerName || '');
      if (!pk) return '';
      if (cfg.targetBuildPlan && cache.builds?.[cfg.targetBuildPlan]) {
        const tb = cache.builds[cfg.targetBuildPlan];
        const tbPk = tb.partnerKey || normId(tb.partner || '');
        if (tbPk && tbPk === pk) return tb.name || '';
      }
      return '';
    };

    const recomputeAutoPlan = () => {
      harvestSaveAndBundle(cache);
      harvestAchSaveAndBundle(cache);
      harvestAchDOM(cache);
      saveLeagueCache(cache);
      const ld = analyzeLeague(cache);
      if (cfg.autoPlan === 'league') {
        const rm = buildRoadmap(cfg.leagueGoal, ld);
        if (rm.done) {
          if (startNextQueuedGoal(rm.title)) return;
          cfg.autoPlan = null; cfg.autoRestart = false;
          state.autoPlanTarget = null;
          save(); if (typeof syncBot === 'function') syncBot();
          log(`🏆 Target complete (${rm.title}) — Auto-Run stopped!`);
          render();
          return;
        }
        const candList = (Array.isArray(rm.choices) && rm.choices.length) ? rm.choices : (rm.next ? [rm.next] : []);
        const nx = (cfg.autoRotateStuck && stuckTracker.skippedSigs.size)
          ? (candList.find((c) => !stuckTracker.skippedSigs.has(`league::${c.playMon || ''}::${c.title || ''}`)) || candList[0] || rm.next)
          : (candList[0] || rm.next);
        const parsed = nx?.tunePayload ? parseChallenge({ id: 'tmp', name: nx.title, reqText: nx.tunePayload.reqText || nx.sub || '' }, ld.allMons, ld.cIdx) : null;
        const tgtMap = nx?.tunePayload?.map || nx?.catchMap || nx?.rec?.bestMap || nx?.ch?.p?.reqMap || parsed?.reqMap || '';
        const tgtDiff = nx?.tunePayload?.diff || nx?.rec?.bestDiff || nx?.ch?.p?.reqDiff || parsed?.reqDiff || '';
        const wantMon = nx?.tunePayload?.wantedMon || nx?.wantedMon || '';
        const partnerName = nx?.playMon || ld.recommendations[0]?.mon.name || '';
        if (nx?.tunePayload) applyLeagueTune({ ...nx.tunePayload, map: tgtMap, diff: tgtDiff, goalLabel: rm.title, goalPct: rm.pct }, syncBot);
        state.autoPlanTarget = {
          mode: 'league',
          partner: partnerName,
          map: tgtMap,
          diff: tgtDiff,
          wantedMon: wantMon,
          buildPlanName: pickBuildPlanNameFor(partnerName),
          goalLabel: rm.title,
          goalPct: rm.pct,
          title: nx?.title || cfg.leagueGoal?.label || 'League Run',
        };
        syncActiveBuildItems(partnerName);
        if (cfg.autoWanted && wantMon && !cache.mons?.[normId(wantMon)]?.wanted) state.preRunWantedPending = wantMon;
        log(`Auto-Run (League): Play ${state.autoPlanTarget.partner || 'Current'}${tgtMap ? ` on ${tgtMap}` : ''} → ${state.autoPlanTarget.title}`);
      } else if (cfg.autoPlan === 'stardust') {
        const ad = analyzeAchievements(cache, ld);
        if (ad.all.length > 0 && ad.doable.length === 0 && Array.isArray(cfg.goalQueue) && cfg.goalQueue.length > 0) {
          if (startNextQueuedGoal('Stardust Achievements')) return;
        }
        const topItem = (cfg.autoRotateStuck && stuckTracker.skippedSigs.size)
          ? (ad.doable.find((it) => !stuckTracker.skippedSigs.has(`stardust::${it.bestMon?.name || ''}::${it.ach.name}${it.ach.dust ? ` (+${it.ach.dust})` : ''}`)) || ad.doable[0] || null)
          : (ad.doable[0] || null);
        const topRun = ad.dustRuns[0] || null;
        startStardustGrind(ld, ad, syncBot, topItem);
        const partnerName = topItem?.bestMon?.name || topRun?.mon?.name || ld.owned[0]?.name || '';
        state.autoPlanTarget = {
          mode: 'stardust',
          partner: partnerName,
          map: topItem?.p.reqMap || '',
          diff: topItem?.p.reqDiff || '',
          buildPlanName: pickBuildPlanNameFor(partnerName),
          title: topItem ? `${topItem.ach.name}${topItem.ach.dust ? ` (+${topItem.ach.dust})` : ''}` : 'Boss + Rift Stardust',
        };
        syncActiveBuildItems(partnerName);
        log(`Auto-Run (Dust): Play ${state.autoPlanTarget.partner || 'Current'} → ${state.autoPlanTarget.title}`);
      } else if (cfg.autoPlan === 'build') {
        const res = resolveTargetBuild(cache);
        const bld = res.build;
        if (!bld) {
          cfg.autoPlan = null; state.autoPlanTarget = null;
          save(); if (typeof syncBot === 'function') syncBot();
          log('🔧 Complete Build Auto-Run: no scanned build selected — scan a build first.');
          render();
          return;
        }
        const blk = analyzeBuildBlockers(bld, cache, ld);
        if (!blk.missing.length) {
          const doneNm = `${res.monName || bld.partner} · ${bld.name}`;
          if (startNextQueuedGoal(`Build: ${doneNm}`)) return;
          cfg.autoPlan = null; cfg.autoRestart = false; state.autoPlanTarget = null;
          save(); if (typeof syncBot === 'function') syncBot();
          log(`🔧 Build complete (${doneNm}) — Auto-Run stopped!`);
          render();
          return;
        }
        // Step 1: If a required move/fusion teacher Pokémon is still locked in League, unlock them first!
        const bldPct = blk.items.length ? Math.round(((blk.items.length - blk.missing.length) / blk.items.length) * 100) : 0;
        const bldGoalLabel = `🔧 ${res.monName || bld.partner} · ${bld.name} (${blk.items.length - blk.missing.length}/${blk.items.length})`;
        const nextLeagueBlk = blk.leagueBlockers[0] || null;
        if (nextLeagueBlk) {
          const rm = buildRoadmap({ kind: 'unlock_mon', key: nextLeagueBlk.key, label: `🔓 ${nextLeagueBlk.name}` }, ld);
          const nx = rm.next;
          const bTargets = [
            ...(nx?.tunePayload?.targets || []),
            { kind: 'build', name: `Unlock ${nextLeagueBlk.name}`, reqText: nextLeagueBlk.items.length ? `Teaches for build: ${nextLeagueBlk.items.join(', ')}` : 'Required League teacher for this build', cur: 0, max: 1, tags: [] },
          ].slice(0, 4);
          const parsed = nx?.tunePayload ? parseChallenge({ id: 'tmp', name: nx.title, reqText: nx.tunePayload.reqText || nx.sub || '' }, ld.allMons, ld.cIdx) : null;
          const bMap = nx?.tunePayload?.map || nx?.catchMap || nx?.rec?.bestMap || nx?.ch?.p?.reqMap || parsed?.reqMap || '';
          const bDiff = nx?.tunePayload?.diff || nx?.rec?.bestDiff || nx?.ch?.p?.reqDiff || parsed?.reqDiff || '';
          if (nx?.tunePayload) applyLeagueTune({ ...nx.tunePayload, map: bMap, diff: bDiff, goalLabel: bldGoalLabel, goalPct: bldPct, targets: bTargets }, syncBot);
          const partnerName = nx?.playMon || ld.recommendations[0]?.mon.name || '';
          state.autoPlanTarget = {
            mode: 'build',
            partner: partnerName,
            map: bMap,
            diff: bDiff,
            buildPlanName: pickBuildPlanNameFor(partnerName),
            goalLabel: bldGoalLabel,
            goalPct: bldPct,
            title: `Unlock ${nextLeagueBlk.name}${nextLeagueBlk.items.length ? ` (for ${nextLeagueBlk.items[0]})` : ''}`,
          };
          syncActiveBuildItems(partnerName);
          log(`Auto-Run (Build): Play ${state.autoPlanTarget.partner || 'Current'} → ${state.autoPlanTarget.title}`);
        } else {
          // Step 2: Farm Stardust (and auto-buy build Lab items between runs if Auto-Lab is enabled)
          const ad = analyzeAchievements(cache, ld);
          const topItem = ad.doable[0] || null;
          const topRun = ad.dustRuns[0] || null;
          startStardustGrind(ld, ad, syncBot, topItem);
          if (cfg.leagueTarget) {
            cfg.leagueTarget.goalLabel = bldGoalLabel;
            cfg.leagueTarget.goalPct = bldPct;
            const labNeed = blk.labBlockers.slice(0, 2).map((lb) => ({
              kind: 'build',
              name: lb.item.name,
              reqText: lb.cost ? `Lab unlock for build (${lb.cost.toLocaleString()} Dust)` : 'Missing build unlock',
              dust: lb.cost || 0, cur: 0, max: 0, tags: [],
            }));
            cfg.leagueTarget.targets = [...(cfg.leagueTarget.targets || []).slice(0, 2), ...labNeed].slice(0, 4);
            save();
          }
          const partnerName = topItem?.bestMon?.name || topRun?.mon?.name || res.monName || ld.owned[0]?.name || '';
          state.autoPlanTarget = {
            mode: 'build',
            partner: partnerName,
            map: topItem?.p.reqMap || '',
            diff: topItem?.p.reqDiff || '',
            buildPlanName: (normId(partnerName) === (res.monKey || normId(bld.partner || ''))) ? (bld.name || '') : pickBuildPlanNameFor(partnerName),
            goalLabel: bldGoalLabel,
            goalPct: bldPct,
            title: `Farm Dust (${blk.missing.length} left${blk.totalLabDust ? ` · ${blk.totalLabDust.toLocaleString()} Dust` : ''})`,
          };
          syncActiveBuildItems(partnerName);
          log(`Auto-Run (Build): Play ${state.autoPlanTarget.partner || 'Current'} → ${state.autoPlanTarget.title}`);
        }
      }
      render();
    };
    state.recomputeAutoPlan = recomputeAutoPlan;

    const stopAutoPlan = () => {
      cfg.autoPlan = null;
      state.autoPlanTarget = null;
      state.autoPlanRecomputed = false;
      state.autoPickedStarter = null;
      state.autoPickedPlan = null;
      state.autoPickedMap = null;
      state.postRunClaimPending = false;
      state.postRunLabPending = false;
      state.postRunPhase = null;
      state.preRunWantedPending = null;
      state.preRunWantedBusy = false;
      state.preRunPickBusy = false;
      stuckTracker.sig = '';
      stuckTracker.streak = 0;
      stuckTracker.skippedSigs.clear();
      if (scanning === 'all' || scanning === 'pick_mon' || scanning === 'wanted') { scanning = null; state.scanningAll = false; scanStage = ''; scanRunId++; }
      if (state.restartTimer) { clearTimeout(state.restartTimer); state.restartTimer = null; }
      applyLeagueTune(null, syncBot);
      save(); if (typeof syncBot === 'function') syncBot();
      render();
      log('Auto-Run stopped');
    };
    state.stopAutoPlan = stopAutoPlan;

    const toggleAutoPlan = (mode) => {
      if (cfg.autoPlan === mode) { stopAutoPlan(); return; }
      cfg.autoPlan = mode;
      state.autoPickedStarter = null;
      state.autoPickedPlan = null;
      state.autoPickedMap = null;
      state.autoStartAt = 0;
      // Only auto-scan all screens if Auto-Run is missing the scanned data it needs
      const needScan = (mode === 'league' && Object.keys(cache.mons || {}).length < 5)
        || (mode === 'stardust' && Object.keys(cache.achs || {}).length < 3)
        || (mode === 'build' && (!Object.keys(cache.builds || {}).length || Object.keys(cache.mons || {}).length < 5))
        || (cfg.autoLab && Object.keys(cache.lab || {}).length < 2);
      if (needScan && !scanning) {
        state.autoPlanRecomputed = false;
        save(); if (typeof syncBot === 'function') syncBot();
        log(`Auto-Run (${mode}): scanning missing screens first…`);
        runScanAllScreens(() => {
          if (cfg.autoPlan !== mode) return;
          state.autoPlanRecomputed = true;
          recomputeAutoPlan();
          state.autoStartAt = 0;
        });
        return;
      }
      state.autoPlanRecomputed = true;
      recomputeAutoPlan();
      save();
      if (typeof syncBot === 'function') syncBot();
      render();
    };

    // Memoized analysis cache: switching tabs/sub-views/Summary↔Detail does 0ms analysis unless cache or scoring settings actually changed!
    let memoLeagueKey = '', memoLeagueData = null;
    let memoAchKey = '', memoAchData = null;
    const getLeagueData = () => {
      const k = `${cache.__rev || 0}|${cfg.leagueDustCombo ? 1 : 0}|${cfg.dustSkipOneRun ? 1 : 0}|${cfg.runMapMode || 'auto'}:${cfg.runMapName || ''}|${(cfg.mutedAchs || []).join(',')}`;
      if (memoLeagueData && memoLeagueKey === k) return memoLeagueData;
      memoLeagueKey = k;
      memoLeagueData = analyzeLeague(cache);
      return memoLeagueData;
    };
    const getAchData = (ld = null) => {
      const data = ld || getLeagueData();
      const k = `${memoLeagueKey}|${cfg.dustStrategy || 'value'}|${cfg.dustSkipOneRun ? 1 : 0}|${(cfg.mutedAchs || []).join(',')}`;
      if (memoAchData && memoAchKey === k) return memoAchData;
      memoAchKey = k;
      memoAchData = analyzeAchievements(cache, data);
      return memoAchData;
    };

    // Cached snapshot for the in-game Challenge Visualization HUD: strictly shows ONLY challenges genuinely related to
    // the current run's Pokémon, active map, and selected Planner goal (no unrelated generic spam!).
    let snapSig = '', snapVal = null;
    state.getRunChallengeSnapshot = (speciesName = '') => {
      const spKey = normId(speciesName || state.runStarterSpecies || '');
      const activeMap = state.actualRunMap || (cfg.runMapMode === 'specific' ? (cfg.runMapName || '') : '') || cfg.leagueTarget?.map || '';
      const activeMapK = normId(activeMap);
      const sig = `${cache.__rev || 0}|${spKey}|${activeMapK}|${cfg.runMapMode || 'auto'}|${cfg.autoPlan || ''}|${cfg.goalMode || ''}|${cfg.leagueGoal?.kind || ''}:${cfg.leagueGoal?.key || ''}|${cfg.leagueTarget?.name || ''}|${cfg.leagueTarget?.focusedId || ''}`;
      if (snapVal && snapSig === sig) return snapVal;
      snapSig = sig;
      const ld = getLeagueData();
      if (!ld.allMons.length && !cfg.leagueTarget) { snapVal = null; return null; }
      const rm = buildRoadmap(cfg.leagueGoal, ld);
      const spRec = spKey ? ld.recommendations.find((r) => r.key === spKey) : null;
      const playMonObj = spKey ? (ld.owned.find((m) => normId(m.name || m.id) === spKey) || null) : null;
      const playTypes = new Set((playMonObj?.types || []).map((t) => t.toLowerCase()));
      const focusTags = new Set((cfg.leagueTarget?.tags || []).filter((t) => !['clear', 'damage', 'kills'].includes(t)));
      const goalKind = cfg.leagueGoal?.kind || 'all_league';
      const isBuildMode = cfg.autoPlan === 'build';
      const isDustMode = cfg.autoPlan === 'stardust' || cfg.goalMode === 'stardust';
      const isFocusedSingleMon = !isBuildMode && !isDustMode && (goalKind === 'unlock_mon' || goalKind === 'shiny_mon');
      const isShinyMode = !isBuildMode && !isDustMode && (goalKind === 'all_shinies' || cfg.goalMode === 'catch');

      // Strictly check if a challenge is actually relevant to the current Pokémon & map (never dump unrelated generic challenges!)
      const isChallengeRelated = (p, monObj = null) => {
        if (!p) return false;
        if (activeMapK && p.reqMap && normId(p.reqMap) !== activeMapK) return false;
        if (spKey && p.reqPartners?.length && !p.reqPartners.includes(spKey)) return false;
        if (playTypes.size && p.reqTypes?.length && !p.reqTypes.some((t) => playTypes.has(t))) return false;
        if (playMonObj?.region && p.reqRegions?.length && !p.reqRegions.includes(String(playMonObj.region).toLowerCase())) return false;
        if (playMonObj?.className && p.reqClasses?.length && !p.reqClasses.some((c) => normId(c) === normId(playMonObj.className))) return false;
        // Must have a concrete connection: matches this Pokémon/type/region/class/hint, OR matches the active map, OR shares a focused criterion tag!
        const directMonMatch = (spKey && (p.reqPartners?.includes(spKey) || p.hintPartners?.includes(spKey)))
          || (playTypes.size && p.reqTypes?.some((t) => playTypes.has(t)))
          || (playMonObj?.region && p.reqRegions?.includes(String(playMonObj.region).toLowerCase()))
          || (playMonObj?.className && p.reqClasses?.some((c) => normId(c) === normId(playMonObj.className)));
        const directMapMatch = !!(activeMapK && p.reqMap && normId(p.reqMap) === activeMapK);
        const sharedTagMatch = !!(focusTags.size && (p.tags || []).some((t) => focusTags.has(t)));
        const habitatMatch = !!(activeMapK && monObj?.habitats?.some((h) => normId(h) === activeMapK));
        return directMonMatch || directMapMatch || sharedTagMatch || habitatMatch;
      };

      const seenIds = new Set();
      const mergedTargets = [];
      const pushT = (it) => {
        if (!it || !it.name) return;
        const id = it.id || `${it.kind || 'league'}:${normId(it.name)}`;
        if (seenIds.has(id)) return;
        seenIds.add(id);
        mergedTargets.push({ ...it, id });
      };

      // 1) Always include the explicitly selected / tuned targets first (filtering out conflicting maps if a different map was entered)
      for (const t of (cfg.leagueTarget?.targets || [])) {
        if (activeMapK && t.map && normId(t.map) !== activeMapK) continue;
        pushT(t);
      }

      // 2) Only pull related extras that fit the active Planner goal + current Pokémon + current map:
      if (isBuildMode) {
        // Build mode: keep strictly to the build's blockers & tuned targets already added above!
      } else if (isFocusedSingleMon) {
        // Specific Pokémon goal (Unlock <Mon> / Shiny <Mon>): include ONLY roadmap steps for that goal!
        for (const t of (rm.next?.tunePayload?.targets || [])) pushT(t);
      } else if (isDustMode) {
        // Stardust mode: include ONLY Stardust achievements directly related to this Pokémon/map/criteria (+ League combo if enabled)
        if (playMonObj && Object.keys(cache.achs || {}).length) {
          const ad = getAchData(ld);
          for (const a of ad.doable) {
            if (mergedTargets.length >= 10) break;
            if (!isChallengeRelated(a.p)) continue;
            pushT({ id: `dust:${a.key}`, kind: 'dust', name: a.ach.name, reqText: a.ach.desc || a.ach.name, cur: a.ach.cur || 0, max: a.ach.max || 0, dust: a.ach.dust || 0, oneRun: !!a.p.oneRun, tags: a.p.tags || [], types: a.p.reqTypes || [], goalMode: a.p.goalMode || 'stardust' });
          }
        }
        if (cfg.leagueDustCombo && spRec) {
          for (const m of spRec.matched) {
            if (mergedTargets.length >= 12) break;
            if (!isChallengeRelated(m.ch.p, m.ch.mon)) continue;
            pushT({ id: `league:${m.ch.key}`, kind: 'league', name: m.ch.mon.name, reqText: m.ch.mon.reqText || '', cur: m.ch.mon.cur || 0, max: m.ch.mon.max || 0, oneRun: !!m.ch.p.oneRun, tags: m.ch.p.tags || [], types: m.ch.p.reqTypes || [], goalMode: m.ch.p.goalMode || 'auto' });
          }
        }
      } else if (isShinyMode) {
        // Catch / All Shinies: show ONLY catchables & missing shinies living on THIS map (or matching current Pokémon)
        for (const elM of ld.eligible) {
          if (mergedTargets.length >= 10) break;
          const onThisMap = activeMapK && (elM.mon.habitats || []).some((h) => normId(h) === activeMapK);
          if (activeMapK && !onThisMap) continue;
          pushT({ id: `catch:${elM.key}`, kind: 'catch', name: elM.mon.name, reqText: onThisMap ? `Ready to catch here (${activeMap})!` : 'Ready to catch in solo run', cur: 1, max: 1, tags: ['catch'], types: elM.mon.types || [], goalMode: 'catch' });
        }
        if (activeMapK) {
          const shOnMap = ld.shinyMaps?.find((s) => normId(s.map) === activeMapK);
          for (const m of (shOnMap?.mons || []).slice(0, 6)) {
            pushT({ id: `shiny:${normId(m.name)}`, kind: 'shiny', name: `Shiny ${m.name}`, reqText: `Missing Shiny on ${activeMap}`, cur: 0, max: 1, tags: ['shiny', 'catch'], types: m.types || [], goalMode: 'catch' });
          }
        } else if (playMonObj && !playMonObj.shiny) {
          pushT({ id: `shiny:${spKey}`, kind: 'shiny', name: `Shiny ${playMonObj.name}`, reqText: 'Currently playing — missing Shiny ✨', cur: 0, max: 1, tags: ['shiny', 'catch'], types: playMonObj.types || [], goalMode: 'catch' });
        }
      } else {
        // 100% League / Custom / Manual run: show ONLY challenges truly related to this Pokémon, map, or focused criteria!
        if (spRec) {
          for (const m of spRec.matched) {
            if (mergedTargets.length >= 12) break;
            if (!isChallengeRelated(m.ch.p, m.ch.mon)) continue;
            pushT({ id: `league:${m.ch.key}`, kind: 'league', name: m.ch.mon.name, reqText: m.ch.mon.reqText || 'Unlock challenge', cur: m.ch.mon.cur || 0, max: m.ch.mon.max || 0, oneRun: !!m.ch.p.oneRun, tags: m.ch.p.tags || [], types: m.ch.p.reqTypes || [], goalMode: m.ch.p.goalMode || 'auto' });
          }
        }
        // Only show Ready-to-Catch Pokémon that actually live on the current map!
        if (activeMapK) {
          for (const elM of ld.eligible) {
            if (mergedTargets.length >= 14) break;
            if (!(elM.mon.habitats || []).some((h) => normId(h) === activeMapK)) continue;
            pushT({ id: `catch:${elM.key}`, kind: 'catch', name: elM.mon.name, reqText: `Ready to catch here (${activeMap})!`, cur: 1, max: 1, tags: ['catch'], types: elM.mon.types || [], goalMode: 'catch' });
          }
        }
        // Only show Dust achievements if League↔Dust Combo is enabled AND they are directly related to this Pokémon/map/criteria
        if (cfg.leagueDustCombo && playMonObj && Object.keys(cache.achs || {}).length) {
          const ad = getAchData(ld);
          for (const a of ad.doable) {
            if (mergedTargets.length >= 15) break;
            if (!isChallengeRelated(a.p)) continue;
            pushT({ id: `dust:${a.key}`, kind: 'dust', name: a.ach.name, reqText: a.ach.desc || a.ach.name, cur: a.ach.cur || 0, max: a.ach.max || 0, dust: a.ach.dust || 0, oneRun: !!a.p.oneRun, tags: a.p.tags || [], types: a.p.reqTypes || [], goalMode: a.p.goalMode || 'stardust' });
          }
        }
      }

      // Fallback to roadmap #1 only if nothing at all was added
      if (!mergedTargets.length && rm.next) {
        for (const t of (rm.next.tunePayload?.targets || []).slice(0, 3)) pushT(t);
        if (!mergedTargets.length) pushT({ id: `league:${normId(rm.next.title)}`, kind: 'league', name: rm.next.title, reqText: rm.next.sub || '', cur: 0, max: 0, tags: rm.next.tunePayload?.tags || [], types: rm.next.tunePayload?.types || [], goalMode: rm.next.tunePayload?.goalMode || 'auto' });
      }
      snapVal = {
        goalLabel: cfg.leagueTarget?.goalLabel || rm.title || cfg.leagueGoal?.label || 'The League',
        goalPct: cfg.leagueTarget?.goalPct ?? (rm.pct ?? 0),
        partner: cfg.leagueTarget?.partner || spRec?.mon.name || rm.next?.playMon || '',
        map: activeMap || cfg.leagueTarget?.map || spRec?.bestMap || rm.next?.tunePayload?.map || '',
        diff: cfg.leagueTarget?.diff || spRec?.bestDiff || rm.next?.tunePayload?.diff || '',
        targets: mergedTargets,
        totalStacked: mergedTargets.length,
        tags: spRec ? [...new Set(spRec.matched.slice(0, 6).flatMap((x) => x.ch.p.tags || []))] : (rm.next?.tunePayload?.tags || []),
      };
      return snapVal;
    };

    // Live mid-run focus switch: click any applicable challenge in the HUD to pivot card drafting, priority stats, & pacing immediately!
    state.focusInRunChallenge = (item, allItems = []) => {
      if (!item) return;
      const cur = cfg.leagueTarget || {};
      const list = (Array.isArray(allItems) && allItems.length ? allItems : (cur.targets || [item])).slice(0, 15);
      // Put focused item first while preserving all other applicable challenges in the list
      const ordered = [item, ...list.filter((x) => x.id !== item.id)];
      applyLeagueTune({
        name: item.name,
        goalLabel: cur.goalLabel || cfg.leagueGoal?.label || item.name,
        goalPct: cur.goalPct ?? null,
        partner: cur.partner || state.runStarterSpecies || '',
        map: cur.map || '',
        diff: cur.diff || '',
        wantedMon: cur.wantedMon || '',
        reqText: item.reqText || item.name,
        tags: item.tags || [],
        types: item.types || [],
        oneRun: !!item.oneRun,
        goalMode: item.goalMode || (item.kind === 'catch' || item.kind === 'shiny' ? 'catch' : item.kind === 'dust' ? 'stardust' : 'auto'),
        targets: ordered,
        focusedId: item.id,
        totalStacked: ordered.length,
      }, syncBot);
      snapSig = '';
      log(`🎯 Focused live challenge: ${item.name} (${cfg.goalMode})`);
    };

    const render = () => {
      el.classList.toggle('closed', !cfg.leagueOpen);
      L('pbl-tog').textContent = cfg.leagueOpen ? '▾' : '▸';
      const tab = (['league', 'dust', 'builds', 'lab'].includes(cfg.leagueTab) ? cfg.leagueTab : 'league');
      if (cfg.leagueTab !== tab) cfg.leagueTab = tab;
      el.querySelectorAll('.ltab').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));

      const data = getLeagueData();
      // Lazy-compute achData ONLY when rendering the Dust tab (saves an entire pass on League / Builds / Lab tab switches & live League scans!)
      const achData = tab === 'dust' ? getAchData(data) : null;
      const allBuilds = Object.values(cache.builds || {});
      const allLab = Object.values(cache.lab || {});
      const resolvedBuild = (tab === 'builds' || tab === 'lab') ? resolveTargetBuild(cache) : { build: null, monKey: '', monName: '' };
      const curBlk = resolvedBuild.build ? analyzeBuildBlockers(resolvedBuild.build, cache, data) : null;

      // Header badge + Stop button ONLY shown in collapsed header (when expanded, the banner owns the single Stop button)
      if ((scanning === 'league' || scanning === 'all') && liveScanInfo && liveScanInfo.total > 0) {
        const pct = Math.min(100, Math.round((liveScanInfo.done / liveScanInfo.total) * 100));
        L('pbl-badge').textContent = `League ${liveScanInfo.done}/${liveScanInfo.total} (${pct}%)`;
      } else {
        liveScanInfo = null;
        L('pbl-badge').textContent = cfg.autoPlan
          ? (cfg.autoPlan === 'stardust' ? 'Auto: Dust' : cfg.autoPlan === 'build' ? 'Auto: Build' : 'Auto: League')
          : (data.allMons.length ? `${data.unlockedCount}/${data.allMons.length} · ${data.doable.length} doable` : 'Scan Screens');
      }
      const hdStop = L('pbl-hd-stop');
      if (hdStop) hdStop.style.display = (cfg.autoPlan && !cfg.leagueOpen) ? 'inline-flex' : 'none';

      // Context-aware 4-stat header bar tailored to the active tab
      if (tab === 'dust') {
        L('pbl-stats').innerHTML =
          `<div class="lstat"><b>${achData.totalAvailDust.toLocaleString()}</b><span>Dust Left</span></div>` +
          `<div class="lstat"><b>${achData.doable.length}</b><span>Doable</span></div>` +
          `<div class="lstat"><b>${achData.claimable.length}</b><span>Claimable</span></div>` +
          `<div class="lstat"><b>${achData.all.length}</b><span>Scanned</span></div>`;
      } else if (tab === 'builds') {
        const monSet = new Set(allBuilds.map((b) => b.partnerKey || normId(b.partner || '')).filter(Boolean));
        const curTot = curBlk ? curBlk.items.length : 0;
        const curMiss = curBlk ? curBlk.missing.length : 0;
        L('pbl-stats').innerHTML =
          `<div class="lstat"><b>${monSet.size}</b><span>Pokémon</span></div>` +
          `<div class="lstat"><b>${allBuilds.length}</b><span>Plans</span></div>` +
          `<div class="lstat"><b>${curTot ? `${curTot - curMiss}/${curTot}` : '-'}</b><span>Active Ready</span></div>` +
          `<div class="lstat"><b>${curMiss}</b><span>Missing</span></div>`;
      } else if (tab === 'lab') {
        const maxedCnt = allLab.filter((x) => x.maxed).length;
        const buildDust = curBlk ? curBlk.totalLabDust : 0;
        L('pbl-stats').innerHTML =
          `<div class="lstat"><b>${allLab.length}</b><span>Upgrades</span></div>` +
          `<div class="lstat"><b>${maxedCnt}</b><span>Maxed</span></div>` +
          `<div class="lstat"><b>${buildDust ? buildDust.toLocaleString() : '0'}</b><span>Build Dust</span></div>` +
          `<div class="lstat"><b>${cfg.autoLab ? 'ON' : 'OFF'}</b><span>Auto-Lab</span></div>`;
      } else {
        L('pbl-stats').innerHTML =
          `<div class="lstat"><b>${data.unlockedCount}/${data.allMons.length}</b><span>Unlocked</span></div>` +
          `<div class="lstat"><b>${data.doable.length}</b><span>Doable</span></div>` +
          `<div class="lstat"><b>${data.eligible.length}</b><span>Catchable</span></div>` +
          `<div class="lstat"><b>${data.shinyCount}</b><span>Shinies</span></div>`;
      }

      // Single clean status banner for active Auto-Run OR manual Tune (+ optional compact Last-Run Summary)
      let tgtHtml = '';
      if (cfg.autoPlan) {
        const ap = state.autoPlanTarget;
        const lbl = cfg.autoPlan === 'stardust' ? 'Stardust Auto-Run' : cfg.autoPlan === 'build' ? 'Complete Build Auto-Run' : 'League Auto-Run';
        const sub = state.scanningAll ? `Scanning ${scanStage || 'screens'} before launching Classic match…` : (ap ? `Next: ${ap.partner || 'Current'}${ap.map ? ` · ${ap.map}` : ''}${ap.diff ? ` (${ap.diff})` : ''} → ${ap.title}` : 'Entering Classic match…');
        const stkBadge = (cfg.autoRotateStuck && stuckTracker.streak > 0) ? ` <span class="ltag warn" title="Consecutive runs without measurable progress (rotates at 3)">0-prog ${stuckTracker.streak}/3</span>` : '';
        tgtHtml += `<div class="ltgt" style="background:rgba(90,55,150,.22);border-color:rgba(155,114,242,.55)"><div><b>🔄 ${lbl} (Classic)</b>${stkBadge}<br>${escHtml(sub)}</div><button type="button" class="lbtn sm stop" id="pbl-stop-ap">⏹ Stop</button></div>`;
      } else if (cfg.leagueTarget) {
        tgtHtml += `<div class="ltgt"><div><b>Tuned: ${escHtml(cfg.leagueTarget.name)}</b><br>${escHtml((cfg.leagueTarget.partner ? `Play ${cfg.leagueTarget.partner} · ` : '') + (cfg.leagueTarget.reqText || cfg.leagueTarget.goalMode))}</div><button type="button" class="lbtn sm" id="pbl-clr-tgt">Clear</button></div>`;
      }
      if (state.lastRunSummary?.text) {
        const rs = state.lastRunSummary;
        tgtHtml += `<div class="ltgt" style="margin-top:${tgtHtml ? '4px' : '0'};background:rgba(47,129,247,.12);border-color:rgba(110,168,255,.35)"><div><b>📊 Last Run:</b> ${escHtml(rs.text)}</div><button type="button" class="lbtn sm" id="pbl-clr-sum" title="Dismiss">×</button></div>`;
      }
      const gQueue = Array.isArray(cfg.goalQueue) ? cfg.goalQueue : [];
      if (gQueue.length) {
        const qItemsHtml = gQueue.map((q, qi) => `<span class="lpill" style="cursor:default;display:inline-flex;align-items:center;gap:4px">${qi + 1}. ${escHtml(q.label)}` +
          `${qi > 0 ? `<span class="q-up" data-qi="${qi}" title="Move up" style="cursor:pointer;opacity:.8">↑</span>` : ''}` +
          `<span class="px q-rm" data-qi="${qi}" title="Remove from queue" style="cursor:pointer">×</span></span>`).join('');
        tgtHtml += `<div class="lcard" style="margin-top:${tgtHtml ? '4px' : '0'};background:rgba(255,204,102,.08);border-color:rgba(255,204,102,.32)">` +
          `<div class="lcard-top"><b>📋 Goal Queue (${gQueue.length})</b><span class="lacts">` +
          `${!cfg.autoPlan ? `<button type="button" class="lbtn sm run" id="pbl-q-run" title="Launch the first queued milestone now">▶ Run Queue</button>` : ''}` +
          `<button type="button" class="lbtn sm" id="pbl-q-clr" title="Clear goal queue">Clear</button></span></div>` +
          `<div class="lpills" style="margin-top:2px">${qItemsHtml}</div></div>`;
      }
      L('pbl-tgt').innerHTML = tgtHtml;
      const stopApEl = L('pbl-stop-ap');
      if (stopApEl) stopApEl.onclick = () => stopAutoPlan();
      const clrTgtEl = L('pbl-clr-tgt');
      if (clrTgtEl) clrTgtEl.onclick = () => { applyLeagueTune(null, syncBot); render(); };
      const clrSumEl = L('pbl-clr-sum');
      if (clrSumEl) clrSumEl.onclick = () => { state.lastRunSummary = null; render(); };
      const qRunEl = L('pbl-q-run');
      if (qRunEl) qRunEl.onclick = () => startNextQueuedGoal();
      const qClrEl = L('pbl-q-clr');
      if (qClrEl) qClrEl.onclick = () => { cfg.goalQueue = []; save(); render(); };
      el.querySelectorAll('#pbl-tgt .q-rm').forEach((b) => {
        b.onclick = () => { const i = +b.dataset.qi; if (Number.isFinite(i)) { cfg.goalQueue.splice(i, 1); save(); render(); } };
      });
      el.querySelectorAll('#pbl-tgt .q-up').forEach((b) => {
        b.onclick = () => {
          const i = +b.dataset.qi;
          if (i > 0 && i < cfg.goalQueue.length) {
            const tmp = cfg.goalQueue[i - 1]; cfg.goalQueue[i - 1] = cfg.goalQueue[i]; cfg.goalQueue[i] = tmp;
            save(); render();
          }
        };
      });

      const pane = L('pbl-pane');
      pane.innerHTML = '';

      // ==================== TAB 1: 🏆 LEAGUE (Roadmap + Best Runs + By Pokémon + Doable + Catch/Shiny + Blocked) ====================
      if (tab === 'league') {
        const wrap = document.createElement('div'); wrap.className = 'llist';
        const fullDet = !!cfg.leagueDetail;
        // Helper: render individual separated criteria + cross-matched synergies when Full Detail mode is active
        const renderCriteriaBlock = (ch, extra = {}) => {
          if (!fullDet || !ch) return '';
          const m = ch.mon || {};
          const p = ch.p || {};
          const crits = Array.isArray(p.criteria) && p.criteria.length ? p.criteria : (m.reqText ? [{ text: m.reqText, tags: p.tags || [], types: p.reqTypes || [], map: p.reqMap || '', diff: p.reqDiff || '', oneRun: !!p.oneRun }] : []);
          const metaParts = [];
          if (m.dexNum) metaParts.push(`#${m.dexNum}`);
          if (m.region) metaParts.push(titleCase(m.region));
          if (m.className) metaParts.push(m.className);
          if (m.types?.length) metaParts.push(m.types.map(titleCase).join('/'));
          if (m.max > 0) metaParts.push(`Progress: ${m.cur}/${m.max} (${Math.min(100, Math.round((m.cur / m.max) * 100))}%)`);
          if (ch.chainValue > 1) metaParts.push(`Unblocks +${ch.chainValue}`);
          let html = '<div class="lcrit">';
          if (metaParts.length) html += `<div class="lsub" style="color:#8fa6d4">${escHtml(metaParts.join(' · '))}</div>`;
          if (m.habitats?.length) html += `<div class="lsub" style="color:#9ed4b8">🗺 Lives in: ${escHtml(m.habitats.join(', '))}${m.wanted ? ' · 🏷 Wanted' : ''}</div>`;
          crits.forEach((c, ci) => {
            const cTags = [
              ...(c.map ? [c.map] : []),
              ...(c.diff ? [c.diff] : []),
              ...(c.types || []).map(titleCase),
              ...(c.oneRun ? ['One-Run'] : []),
              ...(c.tags || []).filter((t) => !['clear', 'damage', 'kills'].includes(t)).map(titleCase),
            ];
            html += `<div class="lcrit-row"><span class="lcrit-num">${crits.length > 1 ? ci + 1 : '•'}</span><span>${escHtml(c.text)}${cTags.length ? ` <span style="color:#89b4ff">[${escHtml(cTags.join(', '))}]</span>` : ''}</span></div>`;
          });
          if (ch.synergies?.length) {
            const synTxt = ch.synergies.slice(0, 8).map((s) => `${s.name} (${s.shared.slice(0, 3).join(', ')})`).join(' · ');
            html += `<div class="lsyn">🔗 Cross-matches (${ch.synergies.length}): ${escHtml(synTxt)}</div>`;
          }
          if (ch.buildNeed) {
            html += `<div class="lsub" style="color:#ffd98e">🔧 Build teacher for: ${escHtml(ch.buildNeed.usedBy.join(', '))}${ch.buildNeed.items.length ? ` (${escHtml(ch.buildNeed.items.join(', '))})` : ''}</div>`;
          }
          if (extra.blockers?.length) {
            html += `<div class="lsub" style="color:#ffb3b3">Blockers: ${escHtml(extra.blockers.join(' · '))}</div>`;
          }
          html += '</div>';
          return html;
        };
        const renderStackedDetails = (chList) => {
          if (!fullDet || !Array.isArray(chList) || !chList.length) return '';
          let html = '<div class="lcrit">';
          for (const item of chList.slice(0, 30)) {
            const m = item.mon || {};
            const crits = Array.isArray(item.p?.criteria) && item.p.criteria.length ? item.p.criteria : [];
            const prog = m.max > 0 ? ` (${m.cur}/${m.max})` : '';
            html += `<div class="lcrit-row"><span class="lcrit-num">▸</span><span><b>${escHtml(m.name || '')}</b>${escHtml(prog)}: ${escHtml(crits.length > 1 ? crits.map((c, i) => `(${i + 1}) ${c.text}`).join(' · ') : (m.reqText || 'Doable'))}</span></div>`;
          }
          if (chList.length > 30) html += `<div class="lsub">+${chList.length - 30} more stacked challenges…</div>`;
          html += '</div>';
          return html;
        };

        const lScanBar = document.createElement('div'); lScanBar.className = 'lbar';
        lScanBar.innerHTML = `<button type="button" class="lbtn ${scanning === 'league' ? 'stop' : ''}" id="pbl-lscan" title="Navigates to The League / Classic roster if needed and scans all Pokémon challenges">${scanning === 'league' ? '⏹ Stop League Scan' : '🔍 Auto-Scan League'}</button>` +
          `<button type="button" class="lbtn sm ${fullDet ? 'pri' : ''}" id="pbl-det-tog" title="Switch League lists between concise Summary and Full Detail (all separated criteria & cross-matches)">${fullDet ? '🔎 Full Detail' : '📋 Summary'}</button>`;
        lScanBar.querySelector('#pbl-lscan').onclick = runLeagueAutoScan;
        lScanBar.querySelector('#pbl-det-tog').onclick = () => { cfg.leagueDetail = !cfg.leagueDetail; save(); render(); };
        wrap.appendChild(lScanBar);

        const subViews = [['roadmap', '🎯 Roadmap'], ['recommend', 'Best Runs'], ['byMon', 'By Pokémon'], ['doable', 'Doable'], ['catches', 'Catch/Shiny'], ['blocked', 'Blocked']];
        const vBar = document.createElement('div'); vBar.className = 'lpills';
        const view = subViews.some(([k]) => k === cfg.leagueView) ? cfg.leagueView : 'roadmap';
        subViews.forEach(([k, lbl]) => {
          const b = document.createElement('button'); b.type = 'button'; b.className = 'lpill' + (view === k ? ' on' : '');
          b.textContent = lbl;
          b.onclick = () => { cfg.leagueView = k; save(); render(); };
          vBar.appendChild(b);
        });
        wrap.appendChild(vBar);

        if (view === 'roadmap') {
          const pins = Array.isArray(cfg.pinnedTargets) ? cfg.pinnedTargets : [];
          if (pins.length) {
            const pinRow = document.createElement('div'); pinRow.className = 'lpills';
            pins.forEach((pt, pi) => {
              const active = cfg.leagueGoal?.kind === pt.kind && cfg.leagueGoal?.key === pt.key && cfg.leagueGoal?.label === pt.label;
              const b = document.createElement('button'); b.type = 'button'; b.className = 'lpill' + (active ? ' on' : '');
              b.innerHTML = `${escHtml(pt.label)}<span class="px" title="Unpin">×</span>`;
              b.onclick = (ev) => {
                if (ev.target.classList.contains('px')) { cfg.pinnedTargets.splice(pi, 1); save(); render(); return; }
                setGoal(pt);
              };
              pinRow.appendChild(b);
            });
            wrap.appendChild(pinRow);
          }

          const box = document.createElement('div'); box.className = 'lcard';
          const kinds = [['all_league', '🏆 100% League'], ['all_shinies', '✨ All Shinies'], ['custom', '🎯 Custom']];
          const activePick = normPickerKind(pickerKind);
          box.innerHTML = `<div class="lrow" style="justify-content:space-between"><div class="lpills" id="pbl-k"></div>${activePick !== 'custom' ? `<button type="button" class="lbtn sm" id="pbl-pin" title="Pin current goal">+Pin</button>` : ''}</div><div class="lrow" id="pbl-pick-row" style="${activePick === 'custom' ? '' : 'display:none'}"></div>`;
          const kBar = box.querySelector('#pbl-k');
          kinds.forEach(([k, lbl]) => {
            const kb = document.createElement('button'); kb.type = 'button'; kb.className = 'lpill' + (activePick === k ? ' on' : '');
            kb.textContent = lbl;
            kb.onclick = () => {
              pickerKind = k;
              if (k === 'all_league') setGoal({ kind: 'all_league', key: '', label: '100% League' });
              else if (k === 'all_shinies') setGoal({ kind: 'all_shinies', key: '', label: 'All Shinies' });
              else render();
            };
            kBar.appendChild(kb);
          });
          const pickRow = box.querySelector('#pbl-pick-row');
          if (activePick === 'custom') {
            const monSug = data.allMons
              .filter((m) => m.name && !/^\?/.test(m.name))
              .slice(0, 260)
              .map((m) => `<option value="${escHtml(m.name)}"></option><option value="Shiny ${escHtml(m.name)}"></option>`)
              .join('');
            pickRow.innerHTML = `<input type="text" class="lsearch" id="pbl-custom" list="pbl-custom-list" placeholder="Pokémon, Shiny <Mon>, or goal (e.g. Heal 7000)">` +
              `<datalist id="pbl-custom-list">${monSug}</datalist>` +
              `<button type="button" class="lbtn sm pri" id="pbl-set">Set</button><button type="button" class="lbtn sm" id="pbl-pin" title="Pin target">+Pin</button>`;
            const inp = pickRow.querySelector('#pbl-custom');
            if (cfg.leagueGoal?.kind === 'custom') inp.value = cfg.leagueGoal.label || '';
            else if (cfg.leagueGoal?.kind === 'shiny_mon') inp.value = `Shiny ${String(cfg.leagueGoal.label || '').replace(/^✨\s*/, '')}`;
            else if (cfg.leagueGoal?.kind === 'unlock_mon') inp.value = String(cfg.leagueGoal.label || '').replace(/^🔓\s*/, '');
            const parseCustom = () => {
              const raw = (inp.value || '').trim(); if (!raw) return null;
              const sm = /^shiny\s+(.+)$/i.exec(raw);
              if (sm && data.byKey.has(normId(sm[1]))) {
                const nm = data.byKey.get(normId(sm[1])).mon.name;
                return { kind: 'shiny_mon', key: normId(sm[1]), label: `✨ ${nm}` };
              }
              if (data.byKey.has(normId(raw))) {
                const nm = data.byKey.get(normId(raw)).mon.name;
                return { kind: 'unlock_mon', key: normId(raw), label: `🔓 ${nm}` };
              }
              return { kind: 'custom', key: normId(raw), label: raw };
            };
            pickRow.querySelector('#pbl-set').onclick = () => { const g = parseCustom(); if (g) setGoal(g); };
            pickRow.querySelector('#pbl-pin').onclick = () => { const g = parseCustom(); if (g) { pinGoal(g); setGoal(g); } };
            inp.onkeydown = (ev) => { if (ev.key === 'Enter') { const g = parseCustom(); if (g) setGoal(g); } };
          } else {
            const pinBtn = box.querySelector('#pbl-pin');
            if (pinBtn) pinBtn.onclick = () => { pinGoal(cfg.leagueGoal || { kind: activePick, key: '', label: activePick === 'all_shinies' ? 'All Shinies' : '100% League' }); render(); };
          }
          wrap.appendChild(box);

          const rm = buildRoadmap(cfg.leagueGoal, data);
          const leagueAutoOn = cfg.autoPlan === 'league';

          // 1) Visual Goal Progress Banner (+ Auto-Run CTA + Optional Cross-Tab Settings)
          const gHd = document.createElement('div'); gHd.className = 'lgoal-hd';
          gHd.innerHTML = `<div class="lgoal-top"><b>🎯 ${escHtml(rm.title)}</b><span class="lacts">` +
            `<span class="ltag ${rm.done ? 'ok' : 'dust'}">${rm.pct ?? 0}%</span>` +
            `<button type="button" class="lbtn sm" id="pbl-nx-q" title="Append this League goal to the Multi-Goal Queue">+Queue</button>` +
            `${leagueAutoOn ? '<span class="ltag ok">Running</span>' : `<button type="button" class="lbtn sm run" id="pbl-nx-auto" title="Auto-Run Classic matches always picking the #1 optimal next run">▶ Auto-Run #1</button>`}</span></div>` +
            `<div class="lprog"><i style="width:${rm.pct ?? 0}%"></i></div>` +
            `<div class="lpills" style="margin-top:2px">` +
            `<button type="button" class="lpill ${cfg.leagueDustCombo ? 'on' : ''}" id="pbl-ld-combo" title="Optional: cross-score League runs with compatible Stardust achievements">${cfg.leagueDustCombo ? '✓ ' : ''}🔗 Dust Combo</button>` +
            `<button type="button" class="lpill ${cfg.autoRotateStuck ? 'on' : ''}" id="pbl-stuck-rot" title="Optional: auto-rotate Auto-Run to #2 Alt after 3 zero-progress runs">${cfg.autoRotateStuck ? '✓ ' : ''}🔁 Auto-Rotate</button>` +
            `<button type="button" class="lpill ${cfg.autoWanted ? 'on' : ''}" id="pbl-auto-want" title="Optional: automatically click 'Look for it' (Wanted Pokémon) in League before Catch Auto-Runs">${cfg.autoWanted ? '✓ ' : ''}🏷 Auto-Wanted</button></div>`;
          const autoBtn = gHd.querySelector('#pbl-nx-auto');
          if (autoBtn) autoBtn.onclick = () => toggleAutoPlan('league');
          const nxQ = gHd.querySelector('#pbl-nx-q');
          if (nxQ) nxQ.onclick = () => {
            const gCopy = { ...(cfg.leagueGoal || { kind: 'all_league', key: '', label: '100% League' }) };
            pushToGoalQueue({ mode: 'league', label: `🏆 ${gCopy.label || rm.title}`, goal: gCopy });
          };
          gHd.querySelector('#pbl-ld-combo').onclick = () => { cfg.leagueDustCombo = !cfg.leagueDustCombo; save(); if (cfg.autoPlan === 'league' || cfg.autoPlan === 'stardust') recomputeAutoPlan(); else render(); };
          gHd.querySelector('#pbl-stuck-rot').onclick = () => { cfg.autoRotateStuck = !cfg.autoRotateStuck; save(); render(); };
          gHd.querySelector('#pbl-auto-want').onclick = () => { cfg.autoWanted = !cfg.autoWanted; save(); render(); };
          wrap.appendChild(gHd);

          // 2) Top 3 Next Choices (#1 Auto-Run Pick + #2 & #3 Alternatives for curious users!)
          const topChoices = Array.isArray(rm.choices) && rm.choices.length ? rm.choices : (rm.next ? [rm.next] : []);
          if (topChoices.length) {
            const cHdr = document.createElement('div'); cHdr.className = 'bsec';
            cHdr.innerHTML = `<span>⚡ Top ${topChoices.length} Pokémon to Play</span><span>Auto-Run uses #1</span>`;
            wrap.appendChild(cHdr);

            const cList = document.createElement('div'); cList.className = 'lchoices';
            const rankLabels = ['★ #1 Best', '🥈 #2 Alt', '🥉 #3 Alt'];
            topChoices.forEach((ch, idx) => {
              const act = ch.tunePayload && isTuned(ch.tunePayload.name);
              const playKey = normId(ch.playMon || '');
              const hasBld = playKey && data.cross?.monReadiness?.get(playKey);
              const card = document.createElement('div');
              card.className = 'lchoice' + (idx === 0 ? ' top1' : '') + (act ? ' tuned' : '');
              const tagSlice = fullDet ? (ch.tags || []) : (ch.tags || []).slice(0, 4);
              const detHtml = fullDet
                ? (ch.stacked?.length > 1 ? renderStackedDetails(ch.stacked) : (ch.ch ? renderCriteriaBlock(ch.ch) : (ch.stacked?.[0] ? renderCriteriaBlock(ch.stacked[0]) : '')))
                : '';
              card.innerHTML = `<div class="lchoice-hd"><span class="lrank">${rankLabels[idx] || `#${idx + 1}`}</span>` +
                `<b title="${escHtml(ch.playMon)} — ${escHtml(ch.title)}">Play: ${escHtml(ch.playMon)}</b>` +
                `${hasBld ? `<button type="button" class="lbtn sm" data-act="bld" title="Inspect ${escHtml(ch.playMon)}'s scanned Build (${hasBld.pct}%)">🔧</button>` : ''}` +
                `${ch.tunePayload ? `<button type="button" class="lbtn sm ${act ? 'act' : idx === 0 ? 'pri' : ''}" data-act="tune">${act ? 'Tuned ✓' : '🎯 Tune'}</button>` : ''}</div>` +
                `<div class="ltags"><span class="ltag ok">${escHtml(ch.title)}</span>${tagSlice.map((t) => `<span class="ltag">${escHtml(t)}</span>`).join('')}</div>` +
                `<div class="lsub">${escHtml(ch.sub)}</div>${ch.mon ? progBar(ch.mon) : ''}${detHtml}`;
              const bBtn = card.querySelector('button[data-act="bld"]');
              if (bBtn && hasBld) {
                bBtn.onclick = () => { cfg.leagueTab = 'builds'; cfg.targetBuildMon = playKey; cfg.targetBuildPlan = ''; buildSheetCat = 'all'; save(); render(); };
              }
              const tBtn = card.querySelector('button[data-act="tune"]');
              if (tBtn && ch.tunePayload) {
                tBtn.onclick = () => { applyLeagueTune(act ? null : ch.tunePayload, syncBot); render(); };
              }
              cList.appendChild(card);
            });
            wrap.appendChild(cList);
          } else if (rm.done) {
            const doneC = document.createElement('div'); doneC.className = 'lcard tuned';
            doneC.innerHTML = `<b>✓ ${escHtml(rm.title)}</b><div class="lsub">Target complete! Pick another Pokémon above or switch to Dust / Builds.</div>`;
            wrap.appendChild(doneC);
          }

          // 3) Connected Visual Progression Timeline (All following choices: DONE -> CATCH -> NOW -> NEXT -> LATER -> GOAL)
          if (rm.steps.length) {
            const tlHdr = document.createElement('div'); tlHdr.className = 'bsec';
            const showCount = tlExpanded ? rm.steps.length : Math.min(rm.steps.length, 8);
            tlHdr.innerHTML = `<span>📍 Progression Timeline (${rm.steps.length})</span>` +
              `${rm.steps.length > 8 ? `<button type="button" class="lpill" id="pbl-tl-tog">${tlExpanded ? 'Collapse' : `Show all (${rm.steps.length})`}</button>` : '<span>Now → Goal</span>'}`;
            const tlTog = tlHdr.querySelector('#pbl-tl-tog');
            if (tlTog) tlTog.onclick = () => { tlExpanded = !tlExpanded; render(); };
            wrap.appendChild(tlHdr);

            const tl = document.createElement('div'); tl.className = 'ltl';
            if (tlExpanded && rm.steps.length > 8) { tl.style.maxHeight = '360px'; tl.style.overflowY = 'auto'; tl.style.paddingRight = '3px'; }
            rm.steps.slice(0, showCount).forEach((st, idx) => {
              const stCls = st.state === 'done' ? 'done' : st.state === 'later' ? 'later' : 'now';
              const act = st.ch && isTuned(st.ch.mon.name);
              const row = document.createElement('div'); row.className = `ltl-item ${stCls}`;
              const phaseLbl = st.phase || (stCls === 'done' ? 'DONE' : stCls === 'later' ? 'NEXT' : 'NOW');
              const dotTxt = stCls === 'done' ? '✓' : (idx + 1);
              const stEntry = st.targetKey ? data.byKey.get(st.targetKey) : (st.ch || null);
              const stDetHtml = fullDet
                ? (st.groupedList?.length > 1 ? renderStackedDetails(st.groupedList) : (stEntry ? renderCriteriaBlock(stEntry, { blockers: stEntry.blockers }) : ''))
                : '';
              row.innerHTML = `<span class="ltl-dot">${dotTxt}</span><div class="ltl-card">` +
                `<div class="lcard-top"><span style="display:flex;align-items:center;gap:4px;min-width:0"><span class="ltl-ph">${escHtml(phaseLbl)}</span><b style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escHtml(st.title)}</b></span>` +
                `${st.ch ? `<button type="button" class="lbtn sm ${act ? 'act' : 'pri'}" data-act="tune">${act ? 'Active ✓' : 'Tune'}</button>` : (st.targetKey ? `<button type="button" class="lbtn sm" data-act="focus" title="Focus roadmap on ${escHtml(st.targetName || '')}">Focus</button>` : '')}</div>` +
                `<div class="lsub">${escHtml(st.sub)}</div>${st.mon ? progBar(st.mon) : ''}${stDetHtml}</div>`;
              const btn = row.querySelector('button');
              if (btn && btn.dataset.act === 'tune' && st.ch) {
                btn.onclick = () => {
                  const ch = st.ch;
                  const tList = (st.groupedList || [ch]).map((x) => ({ id: `league:${x.key}`, kind: 'league', name: x.mon.name, reqText: x.mon.reqText || '', cur: x.mon.cur || 0, max: x.mon.max || 0, oneRun: !!x.p.oneRun, tags: x.p.tags || [], types: x.p.reqTypes || [], goalMode: x.p.goalMode || 'auto', map: x.p.reqMap || '' }));
                  applyLeagueTune(act ? null : { name: ch.mon.name, partner: ch.bestMon?.name || '', map: ch.p.reqMap || '', diff: ch.p.reqDiff || '', reqText: ch.mon.reqText, tags: ch.p.tags, types: ch.p.reqTypes, oneRun: ch.p.oneRun, goalMode: ch.p.goalMode, targets: tList }, syncBot);
                  render();
                };
              } else if (btn && btn.dataset.act === 'focus' && st.targetKey) {
                btn.onclick = () => { setGoal({ kind: 'unlock_mon', key: st.targetKey, label: `🔓 ${st.targetName || titleCase(st.targetKey)}` }); };
              }
              tl.appendChild(row);
            });
            wrap.appendChild(tl);
          }
        } else {
          if (view === 'byMon') {
            const mRow = document.createElement('div'); mRow.className = 'lrow';
            mRow.innerHTML = `<span>Owned</span><select id="pbl-mon">${data.owned.length ? data.owned.map((m) => `<option value="${escHtml(normId(m.id || m.name))}">${escHtml(m.name)}${m.shiny ? ' ✨' : ''}</option>`).join('') : '<option value="">Scan League first…</option>'}</select>`;
            const mSel = mRow.querySelector('select');
            if (cfg.leagueMon && [...mSel.options].some((o) => o.value === cfg.leagueMon)) mSel.value = cfg.leagueMon;
            cfg.leagueMon = mSel.value;
            mSel.onchange = () => { cfg.leagueMon = mSel.value; save(); render(); };
            wrap.appendChild(mRow);
          }

          const qInp = document.createElement('input'); qInp.type = 'text'; qInp.className = 'lsearch'; qInp.id = 'pbl-runs-q';
          qInp.placeholder = 'Filter Pokémon, type, map, or challenge…'; qInp.value = query;
          wrap.appendChild(qInp);

          const listEl = document.createElement('div'); listEl.className = 'llist';
          const fillRunsList = () => {
            listEl.innerHTML = '';
            if (!data.allMons.length) {
              listEl.innerHTML = '<div class="lcard"><div class="lsub">No Pokémon scanned yet. Click <b>Scan All Screens</b> above or open <b>The League</b> and click <b>Auto-Scan League</b>.</div></div>';
            } else if (view === 'recommend') {
              const recs = data.recommendations.filter((r) => matchesQ(r.mon.name, ...(r.mon.types || []), r.bestMap || '', r.bestDiff || '', ...(r.sharedCriteria || []), ...r.matched.map((x) => x.ch.mon.name + ' ' + x.ch.mon.reqText)));
              if (!recs.length) listEl.innerHTML = '<div class="lcard"><div class="lsub">No unlocked Pokémon match this filter.</div></div>';
              for (const rec of recs.slice(0, 30)) {
                const top = rec.matched.slice(0, 4), primary = top[0]?.ch;
                const tgtName = `${rec.mon.name} (${rec.matched.length} goals)`, act = isTuned(tgtName);
                const c = document.createElement('div'); c.className = 'lcard' + (act ? ' tuned' : top.length >= 2 ? ' hi' : '');
                const names = top.slice(0, 3).map((x) => x.ch.mon.name).join(', ') + (rec.matched.length > 3 ? ` +${rec.matched.length - 3}` : '');
                const sharedTags = (rec.sharedCriteria || []).slice(0, fullDet ? 5 : 2).map((s) => `<span class="ltag dust">${escHtml(s)}</span>`).join('');
                const bInfo = rec.buildInfo;
                c.innerHTML = `<div class="lcard-top"><b>${escHtml(rec.mon.name)}${rec.mon.shiny ? ' ✨' : ''}</b><span class="lacts">${bInfo ? `<button type="button" class="lbtn sm" data-act="bld" title="Open ${escHtml(rec.mon.name)}'s Build (${bInfo.pct}%)">🔧</button>` : ''}<button type="button" class="lbtn sm ${act ? 'act' : 'pri'}" data-act="tune">${act ? 'Active ✓' : 'Tune'}</button></span></div>` +
                  `<div class="ltags"><span class="ltag ok">${rec.matched.length} stacked</span>${rec.bonusDust ? `<span class="ltag dust">⭐ +${rec.bonusDust.totalDust || rec.bonusDust.count} Dust</span>` : ''}${bInfo ? `<span class="ltag ${bInfo.complete ? 'ok' : 'warn'}">🔧 ${bInfo.complete ? 'Build ✓' : `${bInfo.pct}%`}</span>` : ''}${rec.bestMap ? `<span class="ltag">${escHtml(rec.bestMap)}</span>` : ''}${rec.bestDiff ? `<span class="ltag warn">${escHtml(rec.bestDiff)}</span>` : ''}${sharedTags}${rec.needsShiny ? '<span class="ltag warn">No Shiny</span>' : ''}${(rec.mon.types || []).map((t) => `<span class="ltag">${escHtml(titleCase(t))}</span>`).join('')}</div>` +
                  `<div class="lsub">${names ? 'Stacks in 1 run: ' + escHtml(names) : 'No overlapping challenges yet.'}</div>` +
                  (fullDet ? renderStackedDetails(rec.matched.map((x) => x.ch)) : '');
                const bJump = c.querySelector('button[data-act="bld"]');
                if (bJump && bInfo) bJump.onclick = () => { cfg.leagueTab = 'builds'; cfg.targetBuildMon = rec.key; cfg.targetBuildPlan = ''; buildSheetCat = 'all'; save(); render(); };
                c.querySelector('button[data-act="tune"]').onclick = () => {
                  const tList = rec.matched.slice(0, 12).map((x) => ({ id: `league:${x.ch.key}`, kind: 'league', name: x.ch.mon.name, reqText: x.ch.mon.reqText || '', cur: x.ch.mon.cur || 0, max: x.ch.mon.max || 0, oneRun: !!x.ch.p.oneRun, tags: x.ch.p.tags || [], types: x.ch.p.reqTypes || [], goalMode: x.ch.p.goalMode || 'auto', map: x.ch.p.reqMap || '' }));
                  applyLeagueTune(act ? null : { name: tgtName, partner: rec.mon.name, map: rec.bestMap || '', diff: rec.bestDiff || '', reqText: [rec.bestMap, rec.bestDiff, primary?.mon.reqText || names].filter(Boolean).join(' · '), tags: [...new Set(top.flatMap((x) => x.ch.p.tags))], types: [...new Set([...(rec.mon.types || []), ...top.flatMap((x) => x.ch.p.reqTypes)])], oneRun: top.some((x) => x.ch.p.oneRun), goalMode: primary?.p.goalMode || 'auto', targets: tList }, syncBot);
                  render();
                };
                listEl.appendChild(c);
              }
            } else if (view === 'byMon') {
              const rec = data.recommendations.find((r) => r.key === cfg.leagueMon);
              const pool = rec ? (rec.allCompatible || rec.matched) : [];
              const filtered = pool.filter((it) => matchesQ(it.ch.mon.name, it.ch.mon.reqText, ...(it.ch.p.reqTypes || []), it.ch.p.reqMap, it.ch.p.reqDiff));
              if (!rec || !filtered.length) listEl.innerHTML = `<div class="lcard"><div class="lsub">${rec ? `No matching doable challenges for ${escHtml(rec.mon.name)}.` : 'Select an unlocked Pokémon above.'}</div></div>`;
              for (const item of filtered.slice(0, 50)) {
                const ch = item.ch, m = ch.mon, act = isTuned(m.name);
                const critCnt = ch.p.criteria?.length || 0;
                const c = document.createElement('div'); c.className = 'lcard' + (act ? ' tuned' : '');
                c.innerHTML = `<div class="lcard-top"><b>${escHtml(m.name)}</b><button type="button" class="lbtn sm ${act ? 'act' : 'pri'}">${act ? 'Active ✓' : 'Tune'}</button></div>` +
                  (fullDet ? renderCriteriaBlock(ch) : `<div class="lsub">${escHtml(m.reqText || 'Scan card in League for exact text')}</div>`) + progBar(m) +
                  `<div class="ltags">${item.reasons.map((r) => `<span class="ltag ok">${escHtml(r)}</span>`).join('')}${critCnt > 1 ? `<span class="ltag dust">${critCnt} criteria</span>` : ''}${ch.p.oneRun ? '<span class="ltag warn">One-Run</span>' : ''}${ch.p.reqMap ? `<span class="ltag">${escHtml(ch.p.reqMap)}</span>` : ''}${ch.p.reqDiff ? `<span class="ltag warn">${escHtml(ch.p.reqDiff)}</span>` : ''}${m.max > 0 ? `<span class="ltag">${m.cur}/${m.max}</span>` : ''}</div>`;
                c.querySelector('button').onclick = () => { applyLeagueTune(act ? null : { name: m.name, partner: rec.mon.name, reqText: m.reqText, tags: ch.p.tags, types: ch.p.reqTypes, oneRun: ch.p.oneRun, goalMode: ch.p.goalMode }, syncBot); render(); };
                listEl.appendChild(c);
              }
            } else if (view === 'doable') {
              const list = data.doable.filter((ch) => matchesQ(ch.mon.name, ch.mon.reqText, ch.bestMon?.name || '', ...(ch.p.reqTypes || []), ch.p.reqMap, ch.p.reqDiff));
              if (!list.length) listEl.innerHTML = '<div class="lcard"><div class="lsub">No matching doable challenges.</div></div>';
              for (const ch of list.slice(0, 50)) {
                const m = ch.mon, p = ch.p, act = isTuned(m.name);
                const critCnt = p.criteria?.length || 0;
                const c = document.createElement('div'); c.className = 'lcard' + (act ? ' tuned' : '');
                c.innerHTML = `<div class="lcard-top"><b>${escHtml(m.name)}</b><button type="button" class="lbtn sm ${act ? 'act' : 'pri'}">${act ? 'Active ✓' : 'Tune'}</button></div>` +
                  (fullDet ? renderCriteriaBlock(ch) : `<div class="lsub">${escHtml(m.reqText || 'Scan card in League for requirement')}</div>`) + progBar(m) +
                  `<div class="ltags">${ch.bestMon ? `<span class="ltag ok">Play: ${escHtml(ch.bestMon.name)}</span>` : ''}${ch.buildNeed ? `<span class="ltag warn">🔧 For ${escHtml(ch.buildNeed.usedBy[0])}</span>` : ''}${critCnt > 1 ? `<span class="ltag dust">${critCnt} criteria</span>` : ''}${ch.synergies?.length ? `<span class="ltag dust">🔗 +${ch.synergies.length}</span>` : ''}${p.oneRun ? '<span class="ltag warn">One-Run</span>' : ''}${p.reqMap ? `<span class="ltag">${escHtml(p.reqMap)}</span>` : ''}${p.reqDiff ? `<span class="ltag warn">${escHtml(p.reqDiff)}</span>` : ''}${m.max > 0 ? `<span class="ltag">${m.cur}/${m.max}</span>` : ''}${ch.chainValue > 1 ? `<span class="ltag ok">Chain +${ch.chainValue}</span>` : ''}</div>`;
                c.querySelector('button').onclick = () => { applyLeagueTune(act ? null : { name: m.name, partner: ch.bestMon?.name || '', map: p.reqMap || '', diff: p.reqDiff || '', reqText: m.reqText, tags: p.tags, types: p.reqTypes, oneRun: p.oneRun, goalMode: p.goalMode, targets: [{ id: `league:${ch.key}`, kind: 'league', name: m.name, reqText: m.reqText || '', cur: m.cur || 0, max: m.max || 0, oneRun: !!p.oneRun, tags: p.tags || [], types: p.reqTypes || [], goalMode: p.goalMode || 'auto', map: p.reqMap || '' }] }, syncBot); render(); };
                listEl.appendChild(c);
              }
            } else if (view === 'catches') {
              const bestMapObj = data.catchMaps?.[0] || null;
              const huntAct = isTuned('Catch & Shiny Hunt');
              const bc = document.createElement('div'); bc.className = 'lcard ' + (huntAct ? 'tuned' : 'hi');
              bc.innerHTML = `<div class="lcard-top"><b>Catch & Shiny Hunt</b><button type="button" class="lbtn sm ${huntAct ? 'act' : 'pri'}">${huntAct ? 'Active ✓' : 'Tune'}</button></div>` +
                `<div class="lsub">${data.eligible.length} ready to catch · ${data.missingShinies.length} unlocked missing Shiny ✨${bestMapObj ? ` · Best catch map: <b>${escHtml(bestMapObj.map)}</b> (${bestMapObj.mons.length} ready)` : ''}</div>`;
              bc.querySelector('button').onclick = () => {
                applyLeagueTune(huntAct ? null : { name: 'Catch & Shiny Hunt', map: bestMapObj?.map || '', wantedMon: bestMapObj?.mons?.[0]?.mon?.name || data.eligible[0]?.mon?.name || '', reqText: bestMapObj ? `Luck + Capture on ${bestMapObj.map}` : 'Luck + Capture + Stay at Portal', tags: ['catch'], types: [], oneRun: false, goalMode: 'catch' }, syncBot);
                render();
              };
              listEl.appendChild(bc);
              if (data.catchMaps?.length) {
                const mapBar = document.createElement('div'); mapBar.className = 'lpills';
                for (const cm of data.catchMaps.slice(0, 6)) {
                  const mb = document.createElement('button'); mb.type = 'button'; mb.className = 'lpill';
                  mb.textContent = `🗺 ${cm.map} (${cm.mons.length})`;
                  mb.title = `Ready on ${cm.map}: ${cm.mons.map((x) => x.mon.name).join(', ')}`;
                  mb.onclick = () => {
                    applyLeagueTune({ name: `Catch on ${cm.map}`, map: cm.map, wantedMon: cm.mons[0]?.mon?.name || '', reqText: `Catch ${cm.mons.map((x) => x.mon.name).join(', ')} on ${cm.map}`, tags: ['catch'], types: [], oneRun: false, goalMode: 'catch' }, syncBot);
                    render();
                  };
                  mapBar.appendChild(mb);
                }
                listEl.appendChild(mapBar);
              }
              for (const ch of data.eligible.filter((x) => matchesQ(x.mon.name, ...(x.mon.habitats || []))).slice(0, 30)) {
                const c = document.createElement('div'); c.className = 'lcard';
                const habs = ch.mon.habitats || [];
                c.innerHTML = `<div class="lcard-top"><b>${escHtml(ch.mon.name)}</b><span class="lacts">${ch.mon.wanted ? '<span class="ltag dust">🏷 Wanted</span>' : ''}<button type="button" class="lbtn sm" data-act="want" title="Navigate to League and click 'Look for it' on ${escHtml(ch.mon.name)}">🏷 Look for it</button><span class="ltag ok">Ready</span></span></div>` +
                  `<div class="lsub">${habs.length ? `🗺 Lives in: ${escHtml(habs.join(', '))}` : 'Encounter & catch in a solo run.'}</div>${fullDet ? renderCriteriaBlock(ch) : ''}`;
                c.querySelector('button[data-act="want"]').onclick = () => markPokemonWanted(ch.mon.name, ch.key);
                listEl.appendChild(c);
              }
              const miss = data.missingShinies.filter((m) => matchesQ(m.name, ...(m.types || []), ...(m.habitats || [])));
              if (data.shinyMaps?.length) {
                const sMapBar = document.createElement('div'); sMapBar.className = 'lpills';
                for (const sm of data.shinyMaps.slice(0, 6)) {
                  const mb = document.createElement('button'); mb.type = 'button'; mb.className = 'lpill';
                  mb.textContent = `✨ ${sm.map} (${sm.mons.length})`;
                  mb.title = `Missing shinies on ${sm.map}: ${sm.mons.slice(0, 8).map((x) => x.name).join(', ')}`;
                  mb.onclick = () => {
                    const topMon = sm.mons.find((x) => x.unlocked) || sm.mons[0];
                    applyLeagueTune({ name: `Shiny Hunt (${sm.map})`, map: sm.map, wantedMon: topMon?.name || '', reqText: `Shiny hunt on ${sm.map} (${sm.mons.slice(0, 4).map((x) => x.name).join(', ')})`, tags: ['catch', 'shiny'], types: [], oneRun: false, goalMode: 'catch' }, syncBot);
                    render();
                  };
                  sMapBar.appendChild(mb);
                }
                listEl.appendChild(sMapBar);
              }
              if (miss.length) {
                const sc = document.createElement('div'); sc.className = 'lcard';
                sc.innerHTML = fullDet
                  ? `<b>Missing Shinies (${miss.length})</b><div class="lcrit">${miss.map((m) => `<div class="lcrit-row"><span class="lcrit-num">✨</span><span><b>${escHtml(m.name)}</b>${m.dexNum ? ` #${escHtml(m.dexNum)}` : ''}${m.types?.length ? ` · ${escHtml(m.types.map(titleCase).join('/'))}` : ''}${m.habitats?.length ? ` · 🗺 ${escHtml(m.habitats.join(', '))}` : ''}</span></div>`).join('')}</div>`
                  : `<b>Missing Shinies (${miss.length})</b><div class="lsub">${escHtml(miss.slice(0, 45).map((m) => m.name).join(', '))}${miss.length > 45 ? '…' : ''}</div>`;
                listEl.appendChild(sc);
              }
            } else if (view === 'blocked') {
              const list = data.blocked.filter((ch) => matchesQ(ch.mon.name, ch.mon.reqText, ...ch.blockers));
              if (!list.length) listEl.innerHTML = '<div class="lcard"><div class="lsub">No matching blocked challenges.</div></div>';
              for (const ch of list.slice(0, 50)) {
                const critCnt = ch.p.criteria?.length || 0;
                const c = document.createElement('div'); c.className = 'lcard';
                c.innerHTML = `<div class="lcard-top"><b>🔒 ${escHtml(ch.mon.name)}</b><button type="button" class="lbtn sm" title="Open roadmap to this Pokémon">Roadmap</button></div>` +
                  (fullDet ? renderCriteriaBlock(ch, { blockers: ch.blockers }) : `<div class="lsub">${escHtml(ch.mon.reqText)}</div>`) + progBar(ch.mon) +
                  `<div class="ltags">${critCnt > 1 ? `<span class="ltag dust">${critCnt} criteria</span>` : ''}${ch.blockers.map((b) => `<span class="ltag blk">${escHtml(b)}</span>`).join('')}</div>`;
                c.querySelector('button').onclick = () => { cfg.leagueView = 'roadmap'; setGoal({ kind: 'unlock_mon', key: ch.key, label: `🔓 ${ch.mon.name}` }); };
                listEl.appendChild(c);
              }
            }
          };
          qInp.oninput = () => { query = (qInp.value || '').trim().toLowerCase(); fillRunsList(); };
          fillRunsList();
          wrap.appendChild(listEl);
        }
        pane.appendChild(wrap);

      // ==================== TAB 2: ⭐ DUST (Options + Top 3 Choices + Mutable Achievements + Auto-Claim) ====================
      } else if (tab === 'dust') {
        const wrap = document.createElement('div'); wrap.className = 'llist';
        const toggleMuteAch = (achKey, achName = '') => {
          if (!achKey) return;
          const cur = Array.isArray(cfg.mutedAchs) ? [...cfg.mutedAchs] : [];
          const idx = cur.indexOf(achKey);
          if (idx >= 0) {
            cur.splice(idx, 1);
            log(`Unmuted achievement: ${achName || achKey}`);
          } else {
            cur.push(achKey);
            if (cfg.leagueTarget?.achKey === achKey) applyLeagueTune(null, syncBot);
            log(`Muted achievement: ${achName || achKey}`);
          }
          cfg.mutedAchs = cur;
          save();
          if (cfg.autoPlan === 'stardust' || cfg.autoPlan === 'build') recomputeAutoPlan();
          else render();
        };

        // 1) Scan + Auto-Claim bar
        const aScanBar = document.createElement('div'); aScanBar.className = 'lbar';
        aScanBar.innerHTML = `<button type="button" class="lbtn ${scanning === 'ach' ? 'stop' : ''}" title="While on Achievements screen, scrolls through All to capture Stardust rewards">${scanning === 'ach' ? '⏹ Stop Achievement Scan' : '🔍 Auto-Scan Achievements'}</button>` +
          `<button type="button" class="lbtn sm ${cfg.autoClaimAch ? 'pri' : ''}" id="pbl-ac-tog" title="Automatically claim completed achievements when Achievements opens or between Auto-Runs">Auto-Claim: ${cfg.autoClaimAch ? 'ON' : 'OFF'}</button>`;
        aScanBar.querySelector('button').onclick = runAchAutoScan;
        aScanBar.querySelector('#pbl-ac-tog').onclick = () => { cfg.autoClaimAch = !cfg.autoClaimAch; save(); render(); };
        wrap.appendChild(aScanBar);

        // 2) Stardust Grind Options & Auto-Run Header Banner (matches League visual style!)
        const dustAutoOn = cfg.autoPlan === 'stardust';
        const gCard = document.createElement('div'); gCard.className = 'lgoal-hd';
        gCard.innerHTML = `<div class="lgoal-top"><b>⭐ Stardust Grind</b><span class="lacts">` +
          `<span class="ltag dust">+${achData.totalAvailDust.toLocaleString()} Dust</span>` +
          `<button type="button" class="lbtn sm" id="pbl-dust-q" title="Append Stardust Grind to the Multi-Goal Queue">+Queue</button>` +
          `${dustAutoOn ? '<span class="ltag ok">Running</span>' : `<button type="button" class="lbtn sm run" id="pbl-dust-auto" title="Auto-Run Classic matches always picking the #1 optimal Dust target (ignoring muted achievements)">▶ Auto-Run #1</button>`}</span></div>` +
          `<div class="lrow"><span>Focus</span><select id="pbl-dust-strat">` +
          `<option value="value">Best Value (Dust × Progress)</option>` +
          `<option value="dust">Most Dust First</option>` +
          `<option value="progress">Almost Done First</option>` +
          `<option value="combo">Best Partner Combo</option></select></div>` +
          `<div class="lpills">` +
          `<button type="button" class="lpill ${cfg.dustSkipOneRun ? 'on' : ''}" id="pbl-skip-1r" title="Exclude tough single-run achievements from Top 3 & Auto-Run">${cfg.dustSkipOneRun ? '✓ ' : ''}Skip One-Run</button>` +
          `<button type="button" class="lpill ${cfg.dustOnlyDoable ? 'on' : ''}" id="pbl-only-do" title="Hide achievements that require locked Pokémon">${cfg.dustOnlyDoable ? '✓ ' : ''}Doable Only</button>` +
          `<button type="button" class="lpill ${cfg.leagueDustCombo ? 'on' : ''}" id="pbl-dl-combo" title="Optional: prefer Dust runs that also advance compatible League unlocks">${cfg.leagueDustCombo ? '✓ ' : ''}🔗 League Combo</button>` +
          `<button type="button" class="lpill ${cfg.autoRotateStuck ? 'on' : ''}" id="pbl-d-rot" title="Optional: auto-rotate Auto-Run after 3 zero-progress runs">${cfg.autoRotateStuck ? '✓ ' : ''}🔁 Auto-Rotate</button>` +
          `<button type="button" class="lpill ${cfg.dustSort === 'muted' ? 'on' : ''}" id="pbl-show-muted" title="View & restore muted achievements">🔇 Muted (${achData.mutedItems.length})</button></div>`;
        const daBtn = gCard.querySelector('#pbl-dust-auto');
        if (daBtn) daBtn.onclick = () => toggleAutoPlan('stardust');
        const dqBtn = gCard.querySelector('#pbl-dust-q');
        if (dqBtn) dqBtn.onclick = () => pushToGoalQueue({ mode: 'stardust', label: '⭐ Stardust Grind' });
        const stSel = gCard.querySelector('#pbl-dust-strat');
        stSel.value = cfg.dustStrategy || 'value';
        stSel.onchange = () => { cfg.dustStrategy = stSel.value; save(); if (cfg.autoPlan === 'stardust') recomputeAutoPlan(); else render(); };
        gCard.querySelector('#pbl-skip-1r').onclick = () => { cfg.dustSkipOneRun = !cfg.dustSkipOneRun; save(); if (cfg.autoPlan === 'stardust') recomputeAutoPlan(); else render(); };
        gCard.querySelector('#pbl-only-do').onclick = () => { cfg.dustOnlyDoable = !cfg.dustOnlyDoable; save(); render(); };
        gCard.querySelector('#pbl-dl-combo').onclick = () => { cfg.leagueDustCombo = !cfg.leagueDustCombo; save(); if (cfg.autoPlan === 'stardust' || cfg.autoPlan === 'league') recomputeAutoPlan(); else render(); };
        gCard.querySelector('#pbl-d-rot').onclick = () => { cfg.autoRotateStuck = !cfg.autoRotateStuck; save(); render(); };
        gCard.querySelector('#pbl-show-muted').onclick = () => { cfg.dustSort = cfg.dustSort === 'muted' ? 'value' : 'muted'; save(); render(); };
        wrap.appendChild(gCard);

        // 3) Claimable Now Quick Bar
        const claimBtns = findClaimableAchButtons();
        if (achData.claimable.length || claimBtns.length) {
          const cc = document.createElement('div'); cc.className = 'lcard tuned';
          cc.innerHTML = `<div class="lcard-top"><b>🎁 Claimable Now${achData.totalClaimDust ? ` (+${achData.totalClaimDust.toLocaleString()} Dust)` : ''}</b>` +
            `${claimBtns.length ? `<button type="button" class="lbtn sm pri" id="pbl-claim-all">Claim All (${claimBtns.length})</button>` : ''}</div>` +
            `<div class="lsub">${achData.claimable.length ? escHtml(achData.claimable.slice(0, 5).map((x) => `${x.ach.name}${x.ach.dust ? ` (+${x.ach.dust})` : ''}`).join(', ')) : 'Claim buttons detected on Achievements screen.'}</div>`;
          if (claimBtns.length) {
            cc.querySelector('#pbl-claim-all').onclick = () => {
              findClaimableAchButtons().forEach((b, i) => setTimeout(() => { try { if (b.isConnected && !b.disabled) b.click(); } catch {} }, i * 140));
              setTimeout(() => { harvestAchDOM(cache); saveLeagueCache(cache); render(); }, claimBtns.length * 140 + 250);
              log(`Claimed ${claimBtns.length} achievement(s)`);
            };
          }
          wrap.appendChild(cc);
        }

        // 4) Top 3 Stardust Choices (#1 Auto-Run Pick + #2 & #3 Alternatives + 1-click Mute!)
        if (achData.choices.length && cfg.dustSort !== 'muted') {
          const cHdr = document.createElement('div'); cHdr.className = 'bsec';
          cHdr.innerHTML = `<span>⚡ Top ${achData.choices.length} Dust Choice${achData.choices.length > 1 ? 's' : ''}</span><span>Auto-Run uses #1</span>`;
          wrap.appendChild(cHdr);

          const cList = document.createElement('div'); cList.className = 'lchoices';
          const rankLabels = ['★ #1 Best', '🥈 #2 Alt', '🥉 #3 Alt'];
          achData.choices.forEach((ch, idx) => {
            const act = cfg.goalMode === 'stardust' && cfg.leagueTarget?.achKey === ch.key;
            const card = document.createElement('div');
            card.className = 'lchoice' + (idx === 0 ? ' top1' : '') + (act ? ' tuned' : '');
            card.innerHTML = `<div class="lchoice-hd"><span class="lrank">${rankLabels[idx] || `#${idx + 1}`}</span>` +
              `<b title="${escHtml(ch.title)}">${escHtml(ch.title)}</b>` +
              `<button type="button" class="lbtn sm ${act ? 'act' : idx === 0 ? 'pri' : ''}" data-act="grind">${act ? 'Active ✓' : '🎯 Grind'}</button>` +
              `${!ch.isCombo ? `<button type="button" class="lbtn sm" data-act="mute" title="Mute this achievement (exclude from Top 3 & Auto-Run)">🔇</button>` : ''}</div>` +
              `<div class="ltags">${ch.dust ? `<span class="ltag dust">+${ch.dust.toLocaleString()} Dust</span>` : ''}` +
              `<span class="ltag ok">Play: ${escHtml(ch.playMon)}</span>` +
              `${(ch.tags || []).slice(0, 2).map((t) => `<span class="ltag">${escHtml(t)}</span>`).join('')}</div>` +
              `<div class="lsub">${escHtml(ch.sub)}</div>${ch.ach ? progBar(ch.ach) : ''}`;
            card.querySelector('[data-act="grind"]').onclick = () => {
              if (act) applyLeagueTune(null, syncBot);
              else startStardustGrind(data, achData, syncBot, ch.item);
              render();
            };
            const mBtn = card.querySelector('[data-act="mute"]');
            if (mBtn) mBtn.onclick = () => toggleMuteAch(ch.key, ch.title);
            cList.appendChild(card);
          });
          wrap.appendChild(cList);
        }

        // 5) Sort / View Pills + Searchable Achievement Browser (with Mute / Unmute on every row)
        const dSorts = [['value', 'Best Value'], ['dust', 'Most Dust'], ['progress', 'Almost Done'], ['byMon', 'By Pokémon'], ['muted', `🔇 Muted (${achData.mutedItems.length})`]];
        const dBar = document.createElement('div'); dBar.className = 'lpills';
        const dSort = cfg.dustSort || 'value';
        dSorts.forEach(([k, lbl]) => {
          const b = document.createElement('button'); b.type = 'button'; b.className = 'lpill' + (dSort === k ? ' on' : '');
          b.textContent = lbl;
          b.onclick = () => { cfg.dustSort = k; save(); render(); };
          dBar.appendChild(b);
        });
        wrap.appendChild(dBar);

        const dqInp = document.createElement('input'); dqInp.type = 'text'; dqInp.className = 'lsearch';
        dqInp.placeholder = dSort === 'muted' ? 'Filter muted achievements…' : 'Filter achievements, Pokémon, or reward…';
        dqInp.value = dustQuery;
        wrap.appendChild(dqInp);

        const dList = document.createElement('div'); dList.className = 'llist';
        const fillDustList = () => {
          dList.innerHTML = '';
          const dq = (s) => !dustQuery || String(s || '').toLowerCase().includes(dustQuery);
          if (!achData.all.length) {
            dList.innerHTML = '<div class="lcard"><div class="lsub">No achievements scanned yet. Click <b>Scan All Screens</b> above or open <b>Achievements</b> and click <b>Auto-Scan Achievements</b>.</div></div>';
            return;
          }
          if (dSort === 'muted') {
            if (achData.mutedItems.length) {
              const bar = document.createElement('div'); bar.className = 'lbar';
              bar.innerHTML = `<span class="lsub" style="flex:1">${achData.mutedItems.length} muted achievement(s) — skipped by Top 3 & Auto-Run.</span><button type="button" class="lbtn sm" id="pbl-unmute-all">🔊 Unmute All</button>`;
              bar.querySelector('#pbl-unmute-all').onclick = () => { cfg.mutedAchs = []; save(); render(); log('Unmuted all achievements'); };
              dList.appendChild(bar);
            }
            const mRows = achData.mutedItems.filter((it) => dq(`${it.ach.name} ${it.ach.desc} ${it.ach.dust}`));
            if (!mRows.length) {
              const emptyC = document.createElement('div'); emptyC.className = 'lcard';
              emptyC.innerHTML = '<div class="lsub">No muted achievements match. Click 🔇 on any achievement that feels too hard or misleading to hide it from Dust Grind & Auto-Run.</div>';
              dList.appendChild(emptyC);
              return;
            }
            for (const it of mRows) {
              const a = it.ach;
              const c = document.createElement('div'); c.className = 'lcard';
              c.style.opacity = '0.78';
              c.innerHTML = `<div class="lcard-top"><b>🔇 ${escHtml(a.name)}</b><button type="button" class="lbtn sm pri">🔊 Unmute</button></div>` +
                `<div class="lsub">${escHtml(a.desc || '')}</div>` +
                `<div class="ltags">${a.dust ? `<span class="ltag dust">+${a.dust.toLocaleString()} Dust</span>` : ''}${it.p.oneRun ? '<span class="ltag warn">One-Run</span>' : ''}</div>`;
              c.querySelector('button').onclick = () => toggleMuteAch(it.key, a.name);
              dList.appendChild(c);
            }
            return;
          }
          if (dSort === 'byMon') {
            const runs = achData.dustRuns.filter((r) => r.matched.length && dq(r.mon.name + ' ' + r.matched.map((x) => x.it.ach.name + ' ' + x.it.ach.desc).join(' ')));
            if (!runs.length) dList.innerHTML = '<div class="lcard"><div class="lsub">No unlocked Pokémon matched active doable achievements.</div></div>';
            for (const r of runs.slice(0, 30)) {
              const topA = r.matched[0]?.it;
              const c = document.createElement('div'); c.className = 'lcard hi';
              c.innerHTML = `<div class="lcard-top"><b>${escHtml(r.mon.name)}</b><button type="button" class="lbtn sm pri">Grind</button></div>` +
                `<div class="ltags"><span class="ltag dust">+${r.totalDust.toLocaleString()} Dust potential</span><span class="ltag ok">${r.matched.length} achievements</span></div>` +
                `<div class="lsub">Top: ${escHtml(r.matched.slice(0, 3).map((x) => `${x.it.ach.name}${x.it.ach.dust ? ` (+${x.it.ach.dust})` : ''}`).join(', '))}</div>`;
              c.querySelector('button').onclick = () => { startStardustGrind(data, achData, syncBot, topA); render(); };
              dList.appendChild(c);
            }
            return;
          }
          let items = achData.incomplete.filter((it) => {
            if (cfg.dustOnlyDoable && it.status !== 'doable') return false;
            if (cfg.dustSkipOneRun && it.p.oneRun) return false;
            return dq(`${it.ach.name} ${it.ach.desc} ${it.bestMon?.name || ''} ${it.ach.dust}`);
          });
          if (dSort === 'dust') items = [...items].sort((a, b) => ((b.ach.dust || 0) - (a.ach.dust || 0)) || (b.pct - a.pct));
          else if (dSort === 'progress') items = [...items].sort((a, b) => (b.pct - a.pct) || ((b.ach.dust || 0) - (a.ach.dust || 0)));
          else items = [...items].sort((a, b) => (b.valueScore - a.valueScore) || ((b.ach.dust || 0) - (a.ach.dust || 0)));
          if (!items.length) dList.innerHTML = '<div class="lcard"><div class="lsub">No matching incomplete achievements!</div></div>';
          for (const it of items.slice(0, 50)) {
            const a = it.ach, act = cfg.goalMode === 'stardust' && cfg.leagueTarget?.achKey === it.key;
            const c = document.createElement('div'); c.className = 'lcard' + (act ? ' tuned' : '');
            c.innerHTML = `<div class="lcard-top"><b>${escHtml(a.name)}</b><span class="lacts">` +
              `<button type="button" class="lbtn sm ${act ? 'act' : 'pri'}" data-act="grind">${act ? 'Active ✓' : 'Grind'}</button>` +
              `<button type="button" class="lbtn sm" data-act="mute" title="Mute achievement (skip in Dust Grind & Auto-Run)">🔇</button></span></div>` +
              `<div class="lsub">${escHtml(a.desc || 'Complete achievement for Stardust')}</div>` + progBar(a) +
              `<div class="ltags">${a.dust ? `<span class="ltag dust">+${a.dust.toLocaleString()} Dust</span>` : ''}` +
              `${a.max > 0 ? `<span class="ltag">${a.cur.toLocaleString()}/${a.max.toLocaleString()} (${Math.round(it.pct * 100)}%)</span>` : ''}` +
              `${it.bestMon ? `<span class="ltag ok">Play: ${escHtml(it.bestMon.name)}</span>` : ''}` +
              `${it.missingPartners.length ? `<span class="ltag blk">Needs ${escHtml(it.missingPartners.map(titleCase).join(', '))}</span>` : ''}` +
              `${it.p.oneRun ? '<span class="ltag warn">One-Run</span>' : ''}</div>`;
            c.querySelector('[data-act="grind"]').onclick = () => {
              if (act) applyLeagueTune(null, syncBot);
              else startStardustGrind(data, achData, syncBot, it);
              render();
            };
            c.querySelector('[data-act="mute"]').onclick = () => toggleMuteAch(it.key, a.name);
            dList.appendChild(c);
          }
        };
        dqInp.oninput = () => { dustQuery = (dqInp.value || '').trim().toLowerCase(); fillDustList(); };
        fillDustList();
        wrap.appendChild(dList);
        pane.appendChild(wrap);

      // ==================== TAB 3: 🔧 BUILDS (Clean Inspector + League/Lab Cross-Links + Complete Build Auto-Run) ====================
      } else if (tab === 'builds') {
        const wrap = document.createElement('div'); wrap.className = 'llist';
        const KIND_META = [
          ['move', '⚔️ Moves'],
          ['vitamin', '💊 Vitamins'],
          ['fusion', '🔀 Fusions'],
          ['item', '🎒 Items'],
          ['relic', '🏺 Relics'],
        ];
        const planStats = (b) => {
          const items = dedupeBuildItems(b?.items);
          const owned = items.filter((it) => it.owned && !it.locked);
          const missing = items.filter((it) => !it.owned || it.locked);
          const dust = missing.reduce((s, it) => s + (cache.lab?.[it.key]?.cost || it.cost || 0), 0);
          const pct = items.length ? Math.round((owned.length / items.length) * 100) : 0;
          const byKind = {};
          for (const it of items) {
            const kd = KIND_META.some(([k]) => k === it.kind) ? it.kind : 'item';
            if (!byKind[kd]) byKind[kd] = [];
            byKind[kd].push(it);
          }
          return { items, owned, missing, dust, pct, byKind, complete: items.length > 0 && missing.length === 0 };
        };

        // Group scanned plans by Pokémon
        const plansByMon = new Map();
        for (const b of allBuilds) {
          const pk = b.partnerKey || normId(b.partner || '');
          if (!pk) continue;
          if (!plansByMon.has(pk)) plansByMon.set(pk, { key: pk, name: b.partner || cache.mons?.[pk]?.name || titleCase(pk), icon: b.partnerIcon || '', plans: [] });
          const ent = plansByMon.get(pk);
          if (b.partnerIcon && !ent.icon) ent.icon = b.partnerIcon;
          ent.plans.push(b);
        }
        for (const entry of plansByMon.values()) {
          entry.plans.sort((a, b) => (b.selected ? 1 : 0) - (a.selected ? 1 : 0) || (b.items?.length || 0) - (a.items?.length || 0) || a.name.localeCompare(b.name));
          entry.primary = entry.plans.find((p) => p.selected) || entry.plans[0] || null;
          entry.stats = entry.primary ? planStats(entry.primary) : null;
        }
        const scannedMons = [...plansByMon.values()].sort((a, b) => a.name.localeCompare(b.name));

        // 1) Split Build Scan Bar
        const bScanBar = document.createElement('div'); bScanBar.className = 'lbar';
        const scanActOn = scanning === 'builds' && buildsScanMode === 'active';
        const scanAllOn = scanning === 'builds' && buildsScanMode === 'all';
        bScanBar.innerHTML = `<button type="button" class="lbtn ${scanActOn ? 'stop' : 'pri'}" id="pbl-bscan-active" title="Scan only the currently active Pokémon's build popup inside My Builds">${scanActOn ? '⏹ Stop Scan' : '🔍 Scan Active Pokémon'}</button>` +
          `<button type="button" class="lbtn ${scanAllOn ? 'stop' : ''}" id="pbl-bscan-all" title="Clicks 'With a build', then opens & scans each Pokémon from the 0th entry">${scanAllOn ? `⏹ Stop (${escHtml(scanStage || 'Scan')})` : '🔍 Scan All Pokémon'}</button>`;
        bScanBar.querySelector('#pbl-bscan-active').onclick = () => runBuildsAutoScan('active');
        bScanBar.querySelector('#pbl-bscan-all').onclick = () => runBuildsAutoScan('all');
        wrap.appendChild(bScanBar);

        const activePlans = resolvedBuild.plansForMon;
        const selPlanInMon = activePlans.find((b) => b.selected);
        const activeBuild = resolvedBuild.build;
        const st = activeBuild ? planStats(activeBuild) : null;
        const blk = activeBuild ? analyzeBuildBlockers(activeBuild, cache, data) : null;

        // 2) Single Streamlined Pokémon Selector (quick chips when <= 10 scanned, compact select + chips when many)
        if (scannedMons.length) {
          if (scannedMons.length > 8) {
            const selRow = document.createElement('div'); selRow.className = 'lrow';
            const monSelOpts = `<option value="">✨ Auto${resolvedBuild.isAutoMon && resolvedBuild.monName ? ` (${escHtml(resolvedBuild.monName)})` : ''}</option>` +
              scannedMons.map((mo) => {
                const s = mo.stats;
                const badge = ` · ${mo.plans.length}p${s?.items.length ? ` (${s.owned.length}/${s.items.length}✓)` : ''}`;
                return `<option value="${escHtml(mo.key)}">${escHtml(mo.name)}${badge}</option>`;
              }).join('');
            selRow.innerHTML = `<span>Pokémon</span><select id="pbl-tmon">${monSelOpts}</select>`;
            const tMonSel = selRow.querySelector('#pbl-tmon');
            tMonSel.value = (cfg.targetBuildMon && [...tMonSel.options].some((o) => o.value === cfg.targetBuildMon)) ? cfg.targetBuildMon : '';
            tMonSel.onchange = () => { cfg.targetBuildMon = tMonSel.value; cfg.targetBuildPlan = ''; buildSheetCat = 'all'; save(); render(); };
            wrap.appendChild(selRow);
          }
          const strip = document.createElement('div'); strip.className = 'bmon-strip';
          const addMonChip = (key, label, icon, on) => {
            const cb = document.createElement('button'); cb.type = 'button'; cb.className = 'bmon-chip' + (on ? ' on' : '');
            cb.innerHTML = `${icon ? `<img src="${escHtml(icon)}" alt="">` : ''}${escHtml(label)}`;
            cb.onclick = () => { cfg.targetBuildMon = key; cfg.targetBuildPlan = ''; buildSheetCat = 'all'; save(); render(); };
            strip.appendChild(cb);
          };
          addMonChip('', '✨ Auto', '', !cfg.targetBuildMon);
          scannedMons.slice(0, 18).forEach((mo) => {
            const s = mo.stats;
            const tag = s?.complete ? ' ✓' : (s?.missing.length ? ` (${s.missing.length})` : '');
            addMonChip(mo.key, `${mo.name}${tag}`, mo.icon, cfg.targetBuildMon === mo.key);
          });
          wrap.appendChild(strip);
        }

        // 3) Plan Switcher Strip (Selected Plan + Individual Plans)
        if (activePlans.length) {
          const pRow = document.createElement('div'); pRow.className = 'lpills';
          const addPlanPill = (val, lbl, on) => {
            const pb = document.createElement('button'); pb.type = 'button'; pb.className = 'lpill' + (on ? ' on' : '');
            pb.textContent = lbl;
            pb.onclick = () => { cfg.targetBuildPlan = val; if (val) cfg.targetBuild = val; buildSheetCat = 'all'; save(); render(); };
            pRow.appendChild(pb);
          };
          addPlanPill('', `⭐ Selected${selPlanInMon ? ` (${selPlanInMon.name})` : ''}`, !cfg.targetBuildPlan);
          activePlans.forEach((b) => {
            const ps = planStats(b);
            addPlanPill(b.id, `${b.selected ? '★ ' : ''}${b.name}${ps.items.length ? ` · ${ps.owned.length}/${ps.items.length}` : ''}`, cfg.targetBuildPlan === b.id);
          });
          wrap.appendChild(pRow);
        }

        // 4) Visual Build Sheet Card
        if (activeBuild && st && blk) {
          const monNm = resolvedBuild.monName || activeBuild.partner || 'Current Pokémon';
          const monIcon = activeBuild.partnerIcon || plansByMon.get(resolvedBuild.monKey)?.icon || '';
          const tuneNm = `Build: ${monNm} (${activeBuild.name})`;
          const tunedNow = isTuned(tuneNm);
          const buildAutoOn = cfg.autoPlan === 'build';
          const sheet = document.createElement('div'); sheet.className = 'bsheet';
          const badgeHtml = st.items.length
            ? `<span class="ltag ${st.complete ? 'ok' : st.dust ? 'dust' : 'warn'}">${st.complete ? '✓ Complete' : `${st.owned.length}/${st.items.length} · ${st.pct}%`}</span>`
            : `<span class="ltag">Empty</span>`;

          sheet.innerHTML = `<div class="bsheet-hd">` +
            `${monIcon ? `<img class="bsheet-ico" src="${escHtml(monIcon)}" alt="">` : ''}` +
            `<div class="bsheet-ttl"><b>${escHtml(monNm)} · ${escHtml(activeBuild.name)}</b>` +
            `<span>${activeBuild.selected ? '★ Active Plan' : 'Saved Plan'}${activeBuild.startingAttack ? ` · 🔥 ${escHtml(activeBuild.startingAttack)}` : ''}</span></div>` +
            `${badgeHtml}<button type="button" class="lbtn sm ${tunedNow ? 'act' : 'pri'}" id="pbl-bld-tune">${tunedNow ? 'Tuned ✓' : '🎯 Tune'}</button></div>` +
            `${st.items.length ? `<div class="lprog"><i style="width:${st.pct}%"></i></div>` : ''}`;

          sheet.querySelector('#pbl-bld-tune').onclick = () => {
            applyLeagueTune(tunedNow ? null : {
              name: tuneNm, partner: monNm,
              reqText: `Build: ${activeBuild.name} (${st.items.map((x) => x.name).slice(0, 6).join(', ')})`,
              tags: ['fusion'], types: cache.mons?.[resolvedBuild.monKey]?.types || [], oneRun: false, goalMode: 'auto',
            }, syncBot);
            render();
          };

          // Actionable Cross-Link Pills: League-locked teacher Pokémon + Lab-buyable Dust + Complete Build Auto-Run
          if (blk.leagueBlockers.length || blk.labBlockers.length || st.missing.length) {
            const actBar = document.createElement('div'); actBar.className = 'bact-bar';
            for (const lb of blk.leagueBlockers.slice(0, 5)) {
              const p = document.createElement('button'); p.type = 'button'; p.className = 'bact-pill';
              p.title = lb.reason || `Open League Roadmap to unlock ${lb.name}`;
              p.textContent = `🔓 Roadmap: ${lb.name}${lb.items.length ? ` (${lb.items.length})` : ''}`;
              p.onclick = () => {
                cfg.leagueTab = 'league';
                cfg.leagueView = 'roadmap';
                setGoal({ kind: 'unlock_mon', key: lb.key, label: `🔓 ${lb.name}` });
              };
              actBar.appendChild(p);
            }
            if (blk.labBlockers.length) {
              const lp = document.createElement('button'); lp.type = 'button'; lp.className = 'bact-pill lab';
              lp.title = 'Inspect missing build upgrades in the Lab tab';
              lp.textContent = `🧪 ${blk.labBlockers.length} Lab${blk.totalLabDust ? ` (${blk.totalLabDust.toLocaleString()} Dust)` : ''}`;
              lp.onclick = () => { cfg.leagueTab = 'lab'; cfg.labFilter = 'build'; save(); render(); };
              actBar.appendChild(lp);
            }
            sheet.appendChild(actBar);
          }

          if (Array.isArray(activeBuild.warnings) && activeBuild.warnings.length) {
            const wBox = document.createElement('div'); wBox.className = 'bwarn';
            wBox.innerHTML = activeBuild.warnings.map((w) => `⚠ ${escHtml(w)}`).join('<br>');
            sheet.appendChild(wBox);
          }

          if (st.items.length) {
            // Reset stale category filter if selected category has 0 items on this build
            if (buildSheetCat === 'missing' && !st.missing.length) buildSheetCat = 'all';
            else if (buildSheetCat !== 'all' && buildSheetCat !== 'missing' && !(st.byKind[buildSheetCat]?.length)) buildSheetCat = 'all';

            const catBar = document.createElement('div'); catBar.className = 'lpills';
            const addCatPill = (ck, clbl) => {
              const b = document.createElement('button'); b.type = 'button'; b.className = 'lpill' + (buildSheetCat === ck ? ' on' : '');
              b.textContent = clbl;
              b.onclick = () => { buildSheetCat = ck; render(); };
              catBar.appendChild(b);
            };
            addCatPill('all', `All ${st.items.length}`);
            for (const [kKind, kLbl] of KIND_META) {
              const cnt = (st.byKind[kKind] || []).length;
              if (cnt) addCatPill(kKind, `${kLbl.split(' ')[0]} ${activeBuild.counts?.[kKind] || cnt}`);
            }
            if (st.missing.length) addCatPill('missing', `⚠ ${st.missing.length}`);
            sheet.appendChild(catBar);

            const scArea = document.createElement('div'); scArea.className = 'bscroll';
            for (const [kKind, kLabel] of KIND_META) {
              if (buildSheetCat !== 'all' && buildSheetCat !== 'missing' && buildSheetCat !== kKind) continue;
              let list = st.byKind[kKind];
              if (!list || !list.length) continue;
              if (buildSheetCat === 'missing') list = list.filter((x) => !x.owned || x.locked);
              if (!list.length) continue;
              const sec = document.createElement('div'); sec.className = 'bsec';
              const ownCnt = list.filter((x) => x.owned && !x.locked).length;
              const cntTag = activeBuild.counts?.[kKind] ? `${activeBuild.counts[kKind]}` : `${list.length}`;
              sec.innerHTML = `<span>${kLabel} (${cntTag})</span><span>${ownCnt}/${list.length} ✓</span>`;
              scArea.appendChild(sec);
              const grid = document.createElement('div'); grid.className = 'bgrid';
              for (const it of list) {
                const ok = it.owned && !it.locked;
                const cost = cache.lab?.[it.key]?.cost || it.cost || 0;
                const cls = ok ? 'ok' : (cost ? 'dust' : 'warn');
                const statusTxt = ok ? (it.forFusion ? '★✓' : '✓') : (cost ? `🛒${cost}` : '🔒');
                const tile = document.createElement('div'); tile.className = `btile ${cls}`;
                tile.title = `${it.name}${it.forFusion ? ' [For your fusion]' : ''}${it.warnReason ? ` — ${it.warnReason}` : (ok ? ' (Unlocked)' : cost ? ` (Lab: ${cost} Dust)` : ' (Locked)')}`;
                tile.innerHTML = `${it.icon ? `<img src="${escHtml(it.icon)}" alt="">` : ''}` +
                  `<span class="bnm">${escHtml(it.name)}</span><span class="bst">${statusTxt}</span>`;
                grid.appendChild(tile);
              }
              scArea.appendChild(grid);
            }
            sheet.appendChild(scArea);

            if (st.missing.length) {
              const foot = document.createElement('div'); foot.className = 'lbar'; foot.style.marginTop = '3px';
              const autoBuyOn = cfg.autoLab && (cfg.labMode === 'build_only' || cfg.labMode === 'build_roi');
              foot.innerHTML =
                `${buildAutoOn ? '<span class="ltag ok" style="flex:1;text-align:center">🔄 Completing Build…</span>' : `<button type="button" class="lbtn sm run" id="pbl-bld-auto" title="Auto-Run Classic matches to unlock missing League Pokémon & farm Stardust for this build">▶ Complete Build</button>`}` +
                `<button type="button" class="lbtn sm" id="pbl-bld-q" title="Append completing this Build to the Multi-Goal Queue">+Queue</button>` +
                `<button type="button" class="lbtn sm ${autoBuyOn ? 'act' : ''}" id="pbl-bld-autobuy" title="Optional: auto-buy missing Lab items for this build between runs">${autoBuyOn ? '🧪 Auto-Lab ON' : '🧪 Auto-Lab'}</button>`;
              const autoBtn = foot.querySelector('#pbl-bld-auto');
              if (autoBtn) autoBtn.onclick = () => toggleAutoPlan('build');
              const bqBtn = foot.querySelector('#pbl-bld-q');
              if (bqBtn) bqBtn.onclick = () => pushToGoalQueue({ mode: 'build', label: `🔧 ${monNm} (${activeBuild.name})`, monKey: resolvedBuild.monKey || '', planId: activeBuild.id || '' });
              foot.querySelector('#pbl-bld-autobuy').onclick = () => {
                if (autoBuyOn) cfg.autoLab = false;
                else { cfg.autoLab = true; if (cfg.labMode !== 'build_only' && cfg.labMode !== 'build_roi') cfg.labMode = 'build_roi'; }
                save(); render();
              };
              sheet.appendChild(foot);
              if (buildAutoOn && blk.labBlockers.length && !cfg.autoLab) {
                const warnTip = document.createElement('div'); warnTip.className = 'lsub'; warnTip.style.color = '#ffd98e';
                warnTip.textContent = 'Note: Auto-Lab is OFF — Complete Build will farm Dust without auto-buying Lab items until you toggle Auto-Lab ON.';
                sheet.appendChild(warnTip);
              }
            }
          } else {
            const noIt = document.createElement('div'); noIt.className = 'lsub';
            noIt.textContent = 'No items/moves captured for this plan yet — open My Builds and click "Scan Active Pokémon".';
            sheet.appendChild(noIt);
          }
          wrap.appendChild(sheet);
        } else {
          const empty = document.createElement('div'); empty.className = 'lcard';
          empty.innerHTML = `<b>No Scanned Builds Yet</b>` +
            `<div class="lsub">Click <b>Scan All Screens</b> above, or open <b>My Builds</b> in-game and click <b>Scan All Pokémon</b> (auto-clicks "With a build") to load every Pokémon's plans, moves, vitamins, fusions, items, and relics.</div>`;
          wrap.appendChild(empty);
        }
        pane.appendChild(wrap);

      // ==================== TAB 4: 🧪 LAB (Lab Auto-Upgrader + Scanned Upgrades Inventory + Goal & Run Audit) ====================
      } else if (tab === 'lab') {
        const wrap = document.createElement('div'); wrap.className = 'llist';
        const activeBuild = resolvedBuild.build;
        const buildMissingKeys = new Set((curBlk?.missing || []).map((it) => it.key));

        // 0) Dedicated Lab Auto-Scan bar (matches League / Dust / Builds)
        const labScanBar = document.createElement('div'); labScanBar.className = 'lbar';
        labScanBar.innerHTML = `<button type="button" class="lbtn ${scanning === 'lab' ? 'stop' : ''}" title="While on the Lab screen, cycles tabs & scrolls to harvest all upgrades and Stardust costs">${scanning === 'lab' ? '⏹ Stop Lab Scan' : '🔍 Auto-Scan Lab'}</button>`;
        labScanBar.querySelector('button').onclick = runLabAutoScan;
        wrap.appendChild(labScanBar);

        // 1) Optional Lab Auto-Upgrader Card (+ Live Stardust Wallet)
        const curDust = readCurrentStardust();
        const labCard = document.createElement('div'); labCard.className = 'lcard ' + (cfg.autoLab ? 'tuned' : 'hi');
        const nextBuildItem = curBlk?.labBlockers[0]?.item || curBlk?.missing[0] || null;
        labCard.innerHTML = `<div class="lcard-top"><b>🧪 Lab Auto-Upgrader (Optional)</b><span class="lacts">` +
          `${curDust >= 0 ? `<span class="ltag dust">⭐ ${curDust.toLocaleString()}</span>` : ''}` +
          `<button type="button" class="lbtn sm ${cfg.autoLab ? 'pri' : ''}" id="pbl-lab-tog">${cfg.autoLab ? 'ON ✓' : 'OFF'}</button>` +
          `${isLabScreenOpen() ? '<button type="button" class="lbtn sm act" id="pbl-lab-now" title="Buy the top matching upgrade right now">Buy Next</button>' : ''}</span></div>` +
          `<div class="lrow"><span>Strategy</span><select id="pbl-lab-mode">` +
          `<option value="build_only">Complete Build Only (buy build items)</option>` +
          `<option value="build_roi">Complete Build → then Best ROI</option>` +
          `<option value="roi">Best ROI (Slots > Eco > DPS)</option>` +
          `<option value="cheapest">Cheapest Affordable First</option></select></div>` +
          `<div class="lsub" id="pbl-lab-sub"></div>`;
        labCard.querySelector('#pbl-lab-tog').onclick = () => { cfg.autoLab = !cfg.autoLab; save(); render(); };
        const buyNowBtn = labCard.querySelector('#pbl-lab-now');
        if (buyNowBtn) buyNowBtn.onclick = () => { if (!buyNextLab()) log('Lab: no matching affordable upgrade found'); render(); };
        const lmSel = labCard.querySelector('#pbl-lab-mode'); lmSel.value = cfg.labMode || 'build_roi';
        lmSel.onchange = () => { cfg.labMode = lmSel.value; save(); render(); };
        const labSub = labCard.querySelector('#pbl-lab-sub');
        if (lmSel.value === 'build_only' || lmSel.value === 'build_roi') {
          if (activeBuild && nextBuildItem) {
            const nc = cache.lab?.[nextBuildItem.key]?.cost || nextBuildItem.cost || 0;
            labSub.innerHTML = `Target: <b>${escHtml(resolvedBuild.monName || activeBuild.partner || 'Active')} · ${escHtml(activeBuild.name)}</b> → next: <b>${escHtml(nextBuildItem.name)}</b>${nc ? ` (${nc.toLocaleString()} Dust)` : ''} (${curBlk.missing.length} left)`;
          } else if (activeBuild && curBlk && !curBlk.missing.length) {
            labSub.textContent = lmSel.value === 'build_roi' ? `${resolvedBuild.monName || 'Target'} build complete ✓ — buying Best ROI next.` : `${resolvedBuild.monName || 'Target'} build complete ✓ — holding Stardust.`;
          } else {
            labSub.textContent = 'Scan or select a Pokémon build in the Builds tab to prioritize its Lab items.';
          }
        } else {
          labSub.textContent = lmSel.value === 'cheapest' ? 'Buys the cheapest affordable Lab upgrade first.' : 'Buys highest-ROI Lab upgrades (Slots > Economy > DPS).';
        }
        wrap.appendChild(labCard);

        // 2) Scanned Lab Upgrades Inventory (searchable & filterable, highlighting items needed by active build!)
        const lf = cfg.labFilter || 'all';
        const lFBar = document.createElement('div'); lFBar.className = 'lpills';
        [['all', `All (${allLab.length})`], ['build', `🎯 For Build`], ['avail', 'Unmaxed'], ['maxed', 'Maxed ✓']].forEach(([k, lbl]) => {
          const b = document.createElement('button'); b.type = 'button'; b.className = 'lpill' + (lf === k ? ' on' : '');
          b.textContent = lbl;
          b.onclick = () => { cfg.labFilter = k; save(); render(); };
          lFBar.appendChild(b);
        });
        wrap.appendChild(lFBar);

        const lqInp = document.createElement('input'); lqInp.type = 'text'; lqInp.className = 'lsearch';
        lqInp.placeholder = 'Search Lab upgrades…'; lqInp.value = labQuery;
        wrap.appendChild(lqInp);

        const lList = document.createElement('div'); lList.className = 'bscroll';
        const isForCurBuild = (u) => {
          if (!buildMissingKeys.size) return false;
          const uk = normId(u.id || u.name);
          return uk && [...buildMissingKeys].some((bk) => uk === bk || (uk.length >= 4 && bk.length >= 4 && (uk.includes(bk) || bk.includes(uk))));
        };
        const fillLabList = () => {
          lList.innerHTML = '';
          if (!allLab.length) {
            lList.innerHTML = '<div class="lcard"><div class="lsub">No Lab upgrades scanned yet. Open the <b>Lab</b> in-game or click <b>Scan All Screens</b> above.</div></div>';
            return;
          }
          const rows = allLab
            .filter((u) => {
              if (lf === 'build' && (!isForCurBuild(u) || u.maxed)) return false;
              if (lf === 'avail' && u.maxed) return false;
              if (lf === 'maxed' && !u.maxed) return false;
              if (labQuery && !`${u.name} ${u.desc || ''}`.toLowerCase().includes(labQuery)) return false;
              return true;
            })
            .sort((a, b) => (isForCurBuild(b) - isForCurBuild(a)) || ((a.maxed ? 1 : 0) - (b.maxed ? 1 : 0)) || ((a.cost || 999999) - (b.cost || 999999)));
          if (!rows.length) {
            lList.innerHTML = `<div class="lcard"><div class="lsub">${lf === 'build' ? 'No unmaxed Lab upgrades matched your active build\'s missing items.' : 'No Lab upgrades match this filter.'}</div></div>`;
            return;
          }
          for (const u of rows.slice(0, 60)) {
            const uk = normId(u.id || u.name);
            const forB = isForCurBuild(u) && !u.maxed;
            const usedIn = data.cross?.labUsage?.get(uk) || [];
            const needDust = (!u.maxed && u.cost > 0 && curDust >= 0) ? Math.max(0, u.cost - curDust) : -1;
            const c = document.createElement('div'); c.className = 'lcard' + (forB ? ' hi' : '');
            const lvTxt = u.maxLevel > 0 ? `Lv ${u.level || 0}/${u.maxLevel}` : (u.maxed ? 'MAX' : (u.level > 0 ? `Lv ${u.level}` : 'Lv 0'));
            const tagHtml = u.maxed
              ? '<span class="ltag ok">✓ Maxed</span>'
              : (u.cost
                  ? (needDust === 0 ? `<span class="ltag ok">✓ ${u.cost.toLocaleString()} Dust</span>` : `<span class="ltag dust">${u.cost.toLocaleString()} Dust</span>`)
                  : '<span class="ltag">Available</span>');
            c.innerHTML = `<div class="lcard-top"><b>${escHtml(u.name)}</b><span class="lacts">${forB ? '<span class="ltag warn">🎯 Build</span>' : ''}<span class="ltag">${lvTxt}</span>${tagHtml}</span></div>` +
              `${u.desc ? `<div class="lsub">${escHtml(u.desc.slice(0, 95))}</div>` : ''}`;
            if (usedIn.length || needDust > 0) {
              const bar = document.createElement('div'); bar.className = 'bact-bar'; bar.style.marginTop = '2px';
              for (const ref of usedIn.slice(0, 3)) {
                const bp = document.createElement('button'); bp.type = 'button'; bp.className = 'bact-pill lab';
                bp.textContent = `🔧 ${ref.monName}`;
                bp.title = `Open ${ref.monName}'s build (${ref.planName} · needs ${ref.itemName})`;
                bp.onclick = () => { cfg.leagueTab = 'builds'; cfg.targetBuildMon = ref.monKey; cfg.targetBuildPlan = ref.planId || ''; buildSheetCat = 'missing'; save(); render(); };
                bar.appendChild(bp);
              }
              if (needDust > 0) {
                const fp = document.createElement('button'); fp.type = 'button'; fp.className = 'bact-pill';
                fp.textContent = `⭐ Farm +${needDust.toLocaleString()} Dust`;
                fp.title = 'Switch to Stardust Grind tab to farm the remaining Dust';
                fp.onclick = () => { cfg.leagueTab = 'dust'; save(); render(); };
                bar.appendChild(fp);
              }
              c.appendChild(bar);
            }
            lList.appendChild(c);
          }
        };
        lqInp.oninput = () => { labQuery = (lqInp.value || '').trim().toLowerCase(); fillLabList(); };
        fillLabList();
        wrap.appendChild(lList);

        // 3) In-Run Build Goal & Last Run Audit
        const goalCard = document.createElement('div'); goalCard.className = 'lcard';
        goalCard.innerHTML = `<b>⚙ In-Run Goal Mode</b>` +
          `<div class="lrow"><span>Goal</span><select id="pbl-goal">
            <option value="auto">Auto Build Synergy (Phys/Spec/Lv8)</option>
            <option value="stardust">⭐ Stardust Grind (Achievements + Boss Dust)</option>
            <option value="heal">League: Sustain / Heal Run</option>
            <option value="gold">League: Gold Hoarder (No Spend)</option>
            <option value="fusion">League: Fusion / Lv 8 Push</option>
            <option value="catch">League: Capture & Shiny Hunter</option>
            <option value="clear">League: Boss / Difficulty Clear</option>
            <option value="runs">League: Fast Run Counter</option>
            <option value="off">Off (Manual settings only)</option></select></div>`;
        const gSel = goalCard.querySelector('#pbl-goal'); gSel.value = cfg.goalMode || 'auto';
        gSel.onchange = () => {
          if (gSel.value === 'stardust') startStardustGrind(data, getAchData(data), syncBot);
          else { cfg.goalMode = gSel.value; save(); if (typeof syncBot === 'function') syncBot(); }
          render();
        };
        wrap.appendChild(goalCard);

        let lastB = state.lastBuild;
        if (!lastB) { try { lastB = JSON.parse(localStorage.getItem(BUILD_KEY) || 'null'); } catch {} }
        const auditCard = document.createElement('div'); auditCard.className = 'lcard';
        if (lastB) {
          const spKey = normId(lastB.species || '');
          const spPlan = allBuilds.find((b) => (b.partnerKey || normId(b.partner || '')) === spKey && b.selected) || allBuilds.find((b) => (b.partnerKey || normId(b.partner || '')) === spKey) || null;
          const runMoves = new Set((lastB.moves || []).map((m) => normId(m.name)));
          const planHits = spPlan ? (spPlan.items || []).filter((it) => runMoves.has(it.key)).length : 0;
          auditCard.innerHTML = `<div class="lcard-top"><b>Last Run: ${escHtml(titleCase(lastB.species))}</b><span class="ltag">Lv ${lastB.level} · Stage ${lastB.stage}</span></div>` +
            `<div class="ltags"><span class="ltag ok">${escHtml(titleCase(lastB.dominant))} (${lastB.specMoves} Sp / ${lastB.physMoves} Ph)</span>` +
            `<span class="ltag">Items: ${lastB.itemCount}</span><span class="ltag">Lv8 Ready: ${lastB.fusibleReadyCount}</span>` +
            `${spPlan && spPlan.items.length ? `<span class="ltag dust">Plan Match: ${planHits}/${spPlan.items.length}</span>` : ''}` +
            `${lastB.needSustain ? '<span class="ltag warn">Low Sustain</span>' : ''}</div>` +
            `<div class="lsub">Moves: ${escHtml((lastB.moves || []).map((m) => `${m.name} Lv${m.level}`).join(', ') || 'None')}</div>`;
        } else {
          auditCard.innerHTML = `<b>Last Run Audit</b><div class="lsub">Start a run to inspect live scaling, Lv 8 fusion progress, and plan match rate.</div>`;
        }
        wrap.appendChild(auditCard);

        // 4) Compact Run History & Real Stardust/Hour Telemetry (rolling last 25 runs)
        const hist = loadRunHistory();
        const histCard = document.createElement('div'); histCard.className = 'lcard';
        if (hist.length) {
          const totSec = hist.reduce((s, r) => s + Math.max(1, r.durationSec || 0), 0);
          const totDust = hist.reduce((s, r) => s + Math.max(0, r.dustGain || 0), 0);
          const totUnl = hist.reduce((s, r) => s + (r.unlocks || 0), 0);
          const totSh = hist.reduce((s, r) => s + (r.shinies || 0), 0);
          const totKills = hist.reduce((s, r) => s + (r.kills || 0), 0);
          const dustPerHr = totSec >= 30 ? Math.round((totDust / totSec) * 3600) : 0;
          const avgSec = Math.round(totSec / hist.length);
          const fmtDur = (sec) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
          const rowsHtml = hist.slice(0, 12).map((r) => {
            const deltas = [];
            if (r.dustGain > 0) deltas.push(`+${r.dustGain.toLocaleString()}✦`);
            if (r.unlocks > 0) deltas.push(`+${r.unlocks}🔓`);
            if (r.shinies > 0) deltas.push(`+${r.shinies}✨`);
            return `<div class="lcrit-row"><span class="lcrit-num">${fmtDur(r.durationSec || 0)}</span><span><b>${escHtml(titleCase(r.partner || 'Run'))}</b>${r.map ? ` · ${escHtml(r.map)}` : ''} · ${r.kills || 0}k${deltas.length ? ` <span style="color:#a4f0c0">${escHtml(deltas.join(' '))}</span>` : ''}</span></div>`;
          }).join('');
          histCard.innerHTML = `<div class="lcard-top"><b>📈 Run History (${hist.length})</b><span class="lacts">` +
            `<span class="ltag dust">${dustPerHr.toLocaleString()} Dust/hr</span>` +
            `<button type="button" class="lbtn sm" id="pbl-hist-clr" title="Clear run history">Clear</button></span></div>` +
            `<div class="ltags"><span class="ltag">Avg ${fmtDur(avgSec)}</span><span class="ltag dust">+${totDust.toLocaleString()} Dust</span>` +
            `<span class="ltag ok">${totUnl} Unlocks${totSh ? ` · ${totSh}✨` : ''}</span><span class="ltag">${totKills.toLocaleString()} Kills</span></div>` +
            `<div class="lcrit" style="max-height:140px;overflow:auto">${rowsHtml}</div>`;
          histCard.querySelector('#pbl-hist-clr').onclick = () => { saveRunHistory([]); render(); };
        } else {
          histCard.innerHTML = `<b>📈 Run History & Dust/hr</b><div class="lsub">Complete solo runs (≥10s) to track real Stardust/hour, average duration, kills, unlocks, and shinies across your last 25 runs.</div>`;
        }
        wrap.appendChild(histCard);
        pane.appendChild(wrap);
      }

      const scanBtn = L('pbl-scan');
      if (scanBtn) {
        scanBtn.textContent = scanning === 'all' ? `⏹ Stop (${scanStage || 'Scan'})` : '🔍 Scan All Screens';
        scanBtn.className = 'lbtn ' + (scanning === 'all' ? 'stop' : 'pri');
      }
      const curDiff = cfg.runDifficulty || (cfg.autoDifficulty ? 'highest' : 'current');
      el.querySelectorAll('#pbl-rdiff .ldiff-btn').forEach((b) => b.classList.toggle('on', b.dataset.d === curDiff));
      const curMapMode = cfg.runMapMode || 'auto';
      el.querySelectorAll('#pbl-rmap .ldiff-btn').forEach((b) => {
        b.classList.toggle('on', b.dataset.m === curMapMode);
        if (b.dataset.m === 'specific') {
          const picked = curMapMode === 'specific' && cfg.runMapName ? cfg.runMapName : '';
          b.textContent = picked ? (picked.length > 9 ? picked.slice(0, 8) + '…' : picked) : 'Pick';
          b.title = picked ? `Picked: ${picked} — click to change map` : 'Pick a specific map (and tailor League/Dust recommendations to it)';
        }
      });
      const mapPickEl = L('pbl-rmap-list');
      if (mapPickEl) {
        const showPick = curMapMode === 'specific' && mapPickOpen;
        mapPickEl.classList.toggle('show', showPick);
        if (showPick) {
          const maps = data.knownMaps || [];
          if (!maps.length) {
            mapPickEl.innerHTML = `<span class="lsub">Scan League or open Classic to discover maps automatically.</span>`;
          } else {
            const curMapK = normId(cfg.runMapName || '');
            mapPickEl.innerHTML = maps.map((m) => `<button type="button" class="lpill${normId(m) === curMapK ? ' on' : ''}" data-mname="${escHtml(m)}">🗺 ${escHtml(m)}</button>`).join('');
            mapPickEl.querySelectorAll('.lpill').forEach((mb) => {
              mb.onclick = () => {
                cfg.runMapName = mb.dataset.mname || '';
                mapPickOpen = false;             // Collapse map list immediately after picking
                state.autoPickedMap = null;
                save();
                if (cfg.autoPlan) recomputeAutoPlan();
                else render();
                log(`Auto-Run map: ${cfg.runMapName}`);
              };
            });
          }
        }
      }
      const clrBtn = L('pbl-clear');
      if (clrBtn) {
        const armed = Date.now() < clearArmUntil;
        clrBtn.textContent = armed ? 'Clear?' : '↺';
        clrBtn.className = 'lbtn sm' + (armed ? ' stop' : '');
      }
      const achTotalCnt = Object.keys(cache.achs || {}).length;
      L('pbl-note').textContent = scanning === 'all'
        ? `Scanning all screens: ${scanStage}${liveScanInfo ? ` (${liveScanInfo.done}/${liveScanInfo.total}${liveScanInfo.lastName ? ` · ${liveScanInfo.lastName}` : ''})` : ''}…`
        : scanning === 'league'
          ? `Scanning League${liveScanInfo ? ` ${liveScanInfo.done}/${liveScanInfo.total}${liveScanInfo.lastName ? ` · ${liveScanInfo.lastName}` : ''}` : ''}…`
          : scanning === 'ach'
            ? 'Auto-scanning Achievements (All)…'
            : scanning === 'builds'
              ? `Auto-scanning Builds${scanStage ? `: ${scanStage}` : ''}…`
              : scanning === 'lab'
                ? 'Auto-scanning Lab upgrades…'
                : scanning === 'wanted'
                  ? `Marking ${scanStage}…`
                  : `Loaded: ${data.allMons.length} Mons · ${achTotalCnt} Ach · ${allBuilds.length} Plans · ${allLab.length} Lab`;
    };

    // Instant auto-scan whenever Achievements or Lab opens (debounced MutationObserver, menu-only; League & Builds are manual-scan only to prevent false positives)
    let mutTimer = null, lastAchToast = 0;
    const obs = new MutationObserver(() => {
      if (scanning || el.style.display === 'none') return;
      if (mutTimer) return;
      mutTimer = setTimeout(() => {
        mutTimer = null;
        if (scanning || el.style.display === 'none') return;
        try {
          const ah = harvestAchDOM(cache);
          const uh = harvestLabDOM(cache);
          if (ah || uh) {
            saveLeagueCache(cache);
            render();
            const tNow = performance.now();
            if (tNow - lastAchToast > 3000) {
              lastAchToast = tNow;
              if (ah) log(`Auto-scanned ${ah} achievement(s)`);
              else if (uh) log(`Auto-scanned ${uh} Lab upgrade(s)`);
            }
          }
        } catch {}
      }, 320);
    });
    try { obs.observe(document.body, { childList: true, subtree: true }); state.leagueObs = obs; } catch {}

    // Tab & button handlers
    L('pbl-tog').onclick = () => { cfg.leagueOpen = !cfg.leagueOpen; save(); render(); };
    L('pbl-hd-stop').onclick = (ev) => { ev.stopPropagation(); stopAutoPlan(); };
    el.querySelectorAll('.ltab').forEach((b) => { b.onclick = () => { cfg.leagueTab = b.dataset.tab; save(); render(); }; });
    L('pbl-scan').onclick = () => runScanAllScreens();
    el.querySelectorAll('#pbl-rdiff .ldiff-btn').forEach((b) => {
      b.onclick = () => {
        cfg.runDifficulty = b.dataset.d;
        cfg.autoDifficulty = b.dataset.d === 'highest';
        save();
        if (typeof syncBot === 'function') syncBot();
        render();
        log(`Auto-Run difficulty: ${b.textContent}`);
      };
    });
    el.querySelectorAll('#pbl-rmap .ldiff-btn').forEach((b) => {
      b.onclick = () => {
        const nextMode = b.dataset.m;
        const wasSpecific = cfg.runMapMode === 'specific';
        cfg.runMapMode = nextMode;
        state.autoPickedMap = null;
        if (nextMode === 'specific') {
          mapPickOpen = wasSpecific ? !mapPickOpen : true; // Open list on Pick; clicking Pick again toggles it
          if (!cfg.runMapName) {
            const km = getLeagueData().knownMaps || [];
            if (km.length) cfg.runMapName = km[0];
          }
        } else {
          mapPickOpen = false;
        }
        save();
        if (typeof syncBot === 'function') syncBot();
        if (cfg.autoPlan) recomputeAutoPlan();
        else render();
        log(`Auto-Run map mode: ${nextMode}${nextMode === 'specific' && cfg.runMapName ? ` (${cfg.runMapName})` : ''}`);
      };
    });
    L('pbl-clear').onclick = () => {
      if (Date.now() > clearArmUntil) {
        clearArmUntil = Date.now() + 3000;
        render();
        setTimeout(() => { if (Date.now() >= clearArmUntil) render(); }, 3100);
        return;
      }
      clearArmUntil = 0;
      try { localStorage.removeItem(LEAGUE_KEY); } catch {}
      cache = loadLeagueCache();
      harvestSaveAndBundle(cache);
      harvestAchSaveAndBundle(cache);
      harvestAchDOM(cache);
      harvestLabDOM(cache);
      saveLeagueCache(cache);
      render();
      log('Planner cache cleared');
    };

    // Header dragging (independent of #pb-bot)
    const lhd = el.querySelector('.lhd');
    lhd.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || e.target.tagName === 'BUTTON') return;
      const r = el.getBoundingClientRect(), ox = e.clientX - r.left, oy = e.clientY - r.top;
      let moved = false, done = false;
      try { lhd.setPointerCapture(e.pointerId); } catch {}
      const end = () => {
        if (done) return; done = true;
        lhd.removeEventListener('pointermove', mv); lhd.removeEventListener('pointerup', end);
        lhd.removeEventListener('pointercancel', end); lhd.removeEventListener('lostpointercapture', end);
        removeEventListener('blur', end);
        try { lhd.releasePointerCapture(e.pointerId); } catch {}
        if (!moved) { cfg.leagueOpen = !cfg.leagueOpen; render(); }
        save();
      };
      const mv = (ev) => {
        if (!(ev.buttons & 1)) return end();
        if (Math.hypot(ev.clientX - ox - r.left, ev.clientY - oy - r.top) > 4) moved = true;
        cfg.leagueX = Math.max(0, Math.min(innerWidth - 80, ev.clientX - ox));
        cfg.leagueY = Math.max(0, Math.min(innerHeight - 40, ev.clientY - oy));
        placeLeague();
      };
      lhd.addEventListener('pointermove', mv); lhd.addEventListener('pointerup', end);
      lhd.addEventListener('pointercancel', end); lhd.addEventListener('lostpointercapture', end);
      addEventListener('blur', end);
      e.preventDefault();
    });
    for (const ev of ['mousedown', 'mouseup', 'click', 'keydown', 'pointerdown', 'wheel']) el.addEventListener(ev, (e) => e.stopPropagation());
    placeLeague();
    render();
    return {
      toggleOpen: () => {
        cfg.leagueOpen = !cfg.leagueOpen;
        save();
        render();
      },
      setVisible: (vis) => {
        const want = vis ? '' : 'none';
        if (el.style.display !== want) {
          el.style.display = want;
          if (!vis) {
            // Entering a run: snapshot current progress for post-run delta summary, run history & stuck-target detection
            syncActiveBuildItems(state.runStarterSpecies || state.run?.player?.species || '', true);
            preRunSnap = takeProgressSnapshot(cache);
            preRunTargetSig = cfg.autoPlan && state.autoPlanTarget
              ? `${cfg.autoPlan}::${state.autoPlanTarget.partner || ''}::${state.autoPlanTarget.title || ''}`
              : '';
            preRunMeta = {
              ts: Date.now(),
              partner: state.run?.player?.species || state.autoPlanTarget?.partner || cfg.leagueTarget?.partner || '',
              map: state.actualRunMap || (cfg.runMapMode === 'specific' ? cfg.runMapName : '') || state.autoPlanTarget?.map || cfg.leagueTarget?.map || '',
              diff: state.autoPlanTarget?.diff || '',
              mode: cfg.autoPlan || cfg.goalMode || 'manual',
              title: state.autoPlanTarget?.title || cfg.leagueTarget?.name || '',
            };
            state.lastRunStats = null;
          } else {
            harvestSaveAndBundle(cache);
            harvestAchSaveAndBundle(cache);
            syncBuildsWithProgress(cache);
            saveLeagueCache(cache);
            // Compute compact Last-Run Progress Summary + optional Stuck-Target Auto-Rotation
            if (preRunSnap) {
              const post = takeProgressSnapshot(cache);
              const newUnlocks = [...post.unlockedSet].filter((k) => !preRunSnap.unlockedSet.has(k));
              const newShinies = Math.max(0, post.shinies - preRunSnap.shinies);
              const dustDiff = (preRunSnap.dust >= 0 && post.dust >= 0) ? (post.dust - preRunSnap.dust) : 0;
              let monProgCnt = 0;
              for (const [k, v] of Object.entries(post.monProg)) { if (v > (preRunSnap.monProg[k] || 0)) monProgCnt++; }
              let achProgCnt = 0;
              for (const [k, v] of Object.entries(post.achProg)) { if (v > (preRunSnap.achProg[k] || 0)) achProgCnt++; }
              const buildSolved = Math.max(0, preRunSnap.buildMissing - post.buildMissing);
              const parts = [];
              if (newUnlocks.length) {
                const nms = newUnlocks.slice(0, 2).map((k) => cache.mons?.[k]?.name || titleCase(k)).join(', ');
                parts.push(`+${newUnlocks.length} Unlock (${nms}${newUnlocks.length > 2 ? '…' : ''})`);
              }
              if (newShinies > 0) parts.push(`+${newShinies} Shiny ✨`);
              if (dustDiff > 0) parts.push(`+${dustDiff.toLocaleString()} Dust`);
              if (monProgCnt > 0) parts.push(`${monProgCnt} League prog.`);
              if (achProgCnt > 0) parts.push(`${achProgCnt} Ach. prog.`);
              if (buildSolved > 0) parts.push(`+${buildSolved} Build item`);
              const madeProgress = parts.length > 0;
              state.lastRunSummary = { text: madeProgress ? parts.join(' · ') : 'No tracked unlock/dust delta detected', madeProgress, ts: Date.now() };
              if (madeProgress) log(`Last run: ${state.lastRunSummary.text}`);
              // Record completed run (>= 10s) into rolling 25-run telemetry history
              const wallSec = preRunMeta ? Math.round((Date.now() - preRunMeta.ts) / 1000) : 0;
              const durSec = Math.max(state.lastRunStats?.time || 0, wallSec);
              if (preRunMeta && durSec >= 10) {
                const histList = loadRunHistory();
                histList.unshift({
                  ts: Date.now(),
                  partner: state.lastRunStats?.species || preRunMeta.partner || state.lastBuild?.species || '',
                  map: preRunMeta.map || '',
                  diff: preRunMeta.diff || '',
                  mode: preRunMeta.mode || 'manual',
                  title: preRunMeta.title || '',
                  durationSec: durSec,
                  stage: state.lastRunStats?.stage || state.lastBuild?.stage || 1,
                  kills: state.lastRunStats?.kills || 0,
                  dustGain: Math.max(0, dustDiff),
                  unlocks: newUnlocks.length,
                  shinies: newShinies,
                });
                saveRunHistory(histList);
              }
              if (cfg.autoPlan && preRunTargetSig) {
                if (madeProgress) {
                  stuckTracker.sig = preRunTargetSig;
                  stuckTracker.streak = 0;
                } else {
                  if (stuckTracker.sig === preRunTargetSig) stuckTracker.streak++;
                  else { stuckTracker.sig = preRunTargetSig; stuckTracker.streak = 1; }
                  if (cfg.autoRotateStuck && stuckTracker.streak >= 3) {
                    stuckTracker.skippedSigs.add(preRunTargetSig);
                    stuckTracker.streak = 0;
                    log(`🔁 Auto-Rotate: 3 zero-progress runs on "${state.autoPlanTarget?.title || 'target'}" — switching to next option!`);
                    recomputeAutoPlan();
                  }
                }
              }
              preRunSnap = null;
              preRunTargetSig = '';
              preRunMeta = null;
            }
            // Auto-rotate Stardust Grind target if the active achievement just finished!
            if (cfg.goalMode === 'stardust' && cfg.leagueTarget?.achKey) {
              const curAch = cache.achs?.[cfg.leagueTarget.achKey];
              if (curAch && (curAch.done || curAch.claimed || curAch.claimable)) {
                const ld = analyzeLeague(cache);
                const ad = analyzeAchievements(cache, ld);
                startStardustGrind(ld, ad, syncBot);
              }
            }
            render();
          }
        }
      },
      passiveTick: () => {
        if (scanning) return;
        const h1 = harvestSaveAndBundle(cache) + harvestAchSaveAndBundle(cache);
        const h2 = harvestAchDOM(cache) + harvestLabDOM(cache);
        if (h1 || h2) {
          saveLeagueCache(cache);
          if (cfg.goalMode === 'stardust' && cfg.leagueTarget?.achKey) {
            const curAch = cache.achs?.[cfg.leagueTarget.achKey];
            if (curAch && (curAch.done || curAch.claimed || curAch.claimable)) {
              const ld = analyzeLeague(cache);
              const ad = analyzeAchievements(cache, ld);
              startStardustGrind(ld, ad, syncBot);
            }
          }
          if (cfg.leagueOpen) render();
        }
      },
    };
  }

  function stop() {                              // Tear down this instance: clear timers, hotkeys, and panels (for hot-reload or launcher close)
    timers.forEach(clearInterval); timers.length = 0;
    keyHandlers.forEach((h) => removeEventListener('keydown', h, true)); keyHandlers.length = 0;
    if (state.onResize) { removeEventListener('resize', state.onResize); state.onResize = null; }
    if (state.leagueObs) { try { state.leagueObs.disconnect(); } catch {} state.leagueObs = null; }
    if (state.restartTimer) { clearTimeout(state.restartTimer); state.restartTimer = null; }
    document.getElementById('pb-bot')?.remove();
    document.getElementById('pb-league')?.remove();
    if (window.__pbBot?.stop === stop) window.__pbBot = null;
  }
  // Auto-close bot & planner UI if launcher.mjs / start.bat console is closed (heartbeat timeout > 7.5s)
  every(() => {
    if (typeof window.__pbLauncherBeat === 'number' && Date.now() - window.__pbLauncherBeat > 7500) stop();
  }, 1500);
  window.__pbBot = { frame, levelUp, itemChoice, blessing, cfg, state, stop }; // Exposed for launcher conditional breakpoints
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', panel); else panel(); // Build panel once DOM is ready
})();

