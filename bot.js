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
  const defaults = {                             // Default values for all toggles and parameters
    autoMove: true,       // Auto-movement (master toggle for looting and dodging)
    autoDodge: true,      // Auto-dash (Shift) to escape when surrounded
    autoJump: true,       // Auto-jump (Space) to avoid getting stuck on ledges/walls
    jumpMode: 'always',   // always = jump continuously | stuck = jump only when stuck
    autoUlt: true,        // Auto-cast Ultimate (R): hold until enough enemies are nearby
    autoForm: true,       // Auto-cast Forma Máxima / Dynamax (F): transform when charged and boss is active (2026-12-04)
    rifts: true,          // Rift automation (2026-12-03): open tear / fused rift at 3 incense / walk to entrance and press E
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
    usePlan: true,        // Prioritize cards and items in your Build Plan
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
    risky: true,          // Risky interactables: cursed altar/ball, Gengar altar, Rhydon (higher difficulty for rewards)
    useNpc: true,         // All other NPCs: shop, slots, Ditto, Hypno, Porygon, fossil, dojo, nest, Bill (simple modal handling)
    bossAt3: true,        // Summon stage boss when 3 minutes remain in the zone
    portal: true,         // Enter portal once available
    autoRestart: false,   // Auto-start next run after run ends
    restartDelay: 5,      // Seconds to wait before auto-restarting
    maxRuns: 0,           // Max auto-runs (0 = unlimited)
    collapsed: false,     // Whether panel is collapsed
    x: null, y: null,     // Saved panel position after dragging
  };
  let cfg = { ...defaults };                     // Active config initialized from defaults
  try { Object.assign(cfg, JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}')); } catch {} // Load saved settings over defaults
  if (cfg.xpW === 4 && !cfg.xpWSet) cfg.xpW = 2;
  if (cfg.fightW === 6 && !cfg.fightWSet) cfg.fightW = 3;  // Migrate old defaults (fightW 6->3, xpW 4->2) unless user customized them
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
  const bossTime = (run) => !isEndless(run) && !run.tower && !run.expedition && ((run.stageTime || 0) >= 360 || isFinal(run)); // 2026-12-04: 420->360 (summon with 4 min left) to give a wider boss kill window before progressing through the portal; final stage summons immediately.

  // Whether fusion is ready: at least two standalone moves (non-fusion, unlinked, not random/weather) at level 8+ (Bill's Machine requirement)
  const moveSig = (run) => (run.player?.moves || []).map((m) => m ? (m.def?.id ?? '?') + ':' + (m.level || 0) : '-').join(','); // Move lineup fingerprint
  // Whether ally team is full (game: cap = meta team slots + ticket item; catching when full triggers a "replace ally" modal)
  const teamFull = (run) => { const al = run.allies; try { return !!al && (al.team?.length ?? 0) >= al.cap; } catch { return false; } };
  function fuseReady(run) {
    if (state.billSkipSig && state.billSkipSig === moveSig(run)) return false;   // Current moves only fuse into MissingNo. -> skip until moves change
    const mv = run.player?.moves || [];
    return mv.filter((m) => m && !m.def?.fusion && !m.link && !(m.parents?.length) && !['random', 'weather', 'fusion'].includes(m.def?.arch) && (m.level || 0) >= 8).length >= 2;
  }
  const isPurple = (o) => o && ((o.kind === 'altar' && (o.data?.tier === 2 || o.data?.tier === 3)) || o.kind === 'greed'); // Purple (Epic/Gengar) and Golden altars
  const purpleOk = (run) => false;               // Golden & purple altars: never activate
  function objectWeight(run, o) {                // Weight for map interactables (0 = ignore)
    if (!o || (o.used && o.kind !== 'portal')) return 0;      // Skip already-used objects (except portals)
    const seen = state.visited.get(o);                        // Cooldown for interacted objects: NPCs once per stage; Bill 60s; portals 1.5s; others 4s
    if (seen && performance.now() - seen < (o.kind === 'bill' ? 60000 : NPC_KINDS.has(o.kind) ? Infinity : o.kind === 'portal' ? 1500 : 4000)) return 0; // Chests retry after 4s (1.7s open cooldown); portals retry after 1.5s (requires 2 presses if unopened Great Balls are nearby)
    const ia = run.interactables, gold = run.gold || 0, hp = run.player.hp / run.player.maxHp;
    if (o.kind === 'bonk' || o.data?.lead) return cfg.getMeta ? 16 : 0;         // Meta resources: Bonk tokens, quest leads
    switch (o.kind) {
      case 'freechest': return cfg.openFree ? 15 : 0;                           // Free Great Ball
      case 'chest': {
        if (o.data?.gift) return cfg.openFree ? 15 : 0;                         // Gifted Poké Ball (free)
        let cost = Infinity; try { cost = ia.chestCost(); } catch {}
        return cfg.openPaid && gold >= cost ? 15 : 0;                           // Paid Poké Ball: only if gold is enough
      }
      case 'cage': {                                                            // Caged Pokémon: pay to free
        let cost = Infinity; try { cost = ia.cageCost(); } catch {}
        return cfg.freeCage && gold >= cost ? 15 : 0;                           // Free caged Pokémon: same tier as altars & Poké Balls
      }
      case 'magnet': return cfg.useMisc ? 14 : 0;                               // Magnemite: pulls all XP on the map
      case 'berry': return cfg.useMisc && hp < 0.7 ? 4 + (1 - hp) * 6 : 0;      // Berry: restores 50% HP, higher priority at lower HP
      case 'rock': return cfg.useMisc ? 14 : 0;                                 // Rock: break for coins
      case 'snorlax': return cfg.useMisc ? 15 : 0;                              // Snorlax
      case 'altar': return cfg.useMisc && !o.data?.sealed && (!isPurple(o) || purpleOk(run)) && !((state.altarBan.get(o) || 0) > performance.now()) ? 15 : 0; // Blessing altar: stand inside circle to charge
      case 'challenge': return cfg.useMisc && hp > 0.5 && (run.player.level || 0) >= 30 ? 15 : 0; // Challenge altar: lv 30+ and sufficient HP (rewards Great Ball)
      case 'cursed': case 'cursedchest': return cfg.risky && hp > 0.5 ? 15 : 0; // Cursed altar / cursed ball
      case 'greed': return 0;                                                   // Purple Gengar altar: never open
      case 'rhydon': return cfg.risky && hp > 0.6 ? 14 : 0;                     // Rhydon
      case 'boss': case 'shrine':                                               // Summon boss
        return cfg.bossAt3 && !run.bossSpawned && bossTime(run) ? 9 : 0;
      case 'portal':                                                            // Portal
        return cfg.portal ? 6 : 0;
      case 'ditto': return cfg.useNpc && run.player.items?.size ? 14 : 0;       // Ditto: duplicate an item (only if holding items)
      case 'meowth': return cfg.useNpc ? 14 : 0;                                // Meowth shop: buy first affordable item
      case 'dojo': return cfg.useNpc && (run.player.level || 0) >= 30 ? 15 : 0; // Dojo challenge: lv 30+ only
      case 'bill': return cfg.useNpc && fuseReady(run) ? 25 : 0;                // Bill's Fusion Machine: only when 2 moves are lv 8+
      case 'porygon': case 'nest': return cfg.useNpc ? 14 : 0;                  // Porygon, Nest: pick first option
      case 'slots': return cfg.useNpc ? 6 : 0;                                  // Slot machine: spin then leave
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
  function steer(run, info) {                    // Compute desired movement unit vector [x, z] in world space, or null to stand still
    const p = run.player?.pos;                   // Player position (ground is the x-z plane)
    const en = run.enemies;                      // Enemy pool: parallel typed arrays (x[i], z[i], alive[i]...)
    if (!p || !en) return null;                  // Wait until loaded
    const cap = run.capture;                     // Capture flow: fight/roaming (weaken first) -> weakened (ready to throw ball)
    const capIdx = cap?.state === 'weakened' ? cap.index : -1;                       // Already weakened, ready to throw ball
    let capFight = cap && (cap.state === 'fight' || cap.state === 'roaming') ? cap.index : -1; // Needs to be weakened first
    // Catching Pokémon has top priority: no timeout on capture targets until ball can be thrown (only yields to flee or stage end)
    // Friend Ball (Amigo Ball): downed Alpha Pokémon within 9m -> press E to throw Friend Ball and recruit as ally
    const al = run.allies, amigoIdx = cfg.getMons && !teamFull(run) && al?.state === 'down' && al.down >= 0 && en.alive[al.down] ? al.down : -1;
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
    const capturing = cfg.getMons && !bossInField && (capIdx >= 0 || capFight >= 0 || amigoIdx >= 0 || alphaIdx >= 0) && (run.stageTime || 0) < 565;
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

    // ---- Survival protection: HP below threshold with nearby enemies -> drop all goals, heal or flee ----
    const lim0 = run.terrain?.walkLim || 1e9;
    const fleeAt = bossIdx >= 0 ? Math.max(cfg.fleeHp, 45) : cfg.fleeHp; // Start fleeing at >=45% HP during boss fights
    if (cfg.flee && hp < fleeAt / 100 && nearD < 15) {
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

    // Priority 2: Summon boss at 3 min left / enter portal after boss -> skip ult dive and altars
    const billObj = cfg.useNpc && (run.stageTime || 0) < 560 && fuseReady(run) ?
      (run.interactables?.list || []).find((o) => o.kind === 'bill' && objectWeight(run, o) > 0) : null; // Moves ready to fuse and Bill's Machine is on the map
    const urgent = !!billObj || (cfg.bossAt3 && bossTime(run) && !run.bossSpawned) ||
      (cfg.portal && run.stageCleared && state.clearedAt && performance.now() - state.clearedAt > 15000);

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

    // ---- Target selection: pick candidate with lowest (distance / weight * crowd penalty) ----
    let best = null, bestCost = Infinity;
    const prevT = state.curTarget;               // Target selected on previous frame
    const consider = (x, z, w, label, stay, keep, crowdK = 0.6, maxD = 110, next = 0) => { // keep = kiting distance; crowdK = crowd penalty factor; next = distance to next hop
      if (!(w > 0)) return;
      const d = Math.hypot(x - p.x, z - p.z);
      if (d > maxD) return;                      // Ignore targets beyond max range (map interactables have infinite range)
      let cost = (d + 2 + 0.5 * next) / w * (1 + crowdK * crowd(x, z)); // Include half the next-hop distance to chain nearby targets and minimize backtracking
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
      // 2026-12-04: lowered unconditional summon threshold 540->360 to match bossTime (boss rewards far outweigh healing/looting)
      else if (o && (hp >= 0.65 || (run.stageTime || 0) >= 360)) forced = { x: o.x, z: o.z, label: o.kind };
      else if (o) state.wantHeal = true;
    } else if (cfg.portal && run.stageCleared) {
      if (!state.clearedAt) state.clearedAt = performance.now();         // After boss dies: spend 15s collecting its drops
      if (performance.now() - state.clearedAt > 15000) {
        // Open nearby free Poké Balls within 45m before entering portal (game prompts otherwise); ignore after 570s to exit before 600s
        const free = (ia?.list || []).filter((o) => !o.used && (o.kind === 'freechest' || (o.kind === 'chest' && o.data?.gift)) && Math.hypot(o.x - p.x, o.z - p.z) < 45)
          .sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0];
        const o = free && (run.stageTime || 0) < 570 ? free : nearestObj(['portal']);
        if (o) forced = { x: o.x, z: o.z, label: o.kind };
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
      const d = Math.hypot(rw.x - p.x, rw.z - p.z);
      if (d < 2.6) {
        // Inside trigger radius (game checks 3.4m; press slightly early for safety): press E to open rift card
        input.pressed.add('KeyE'); state.wantRift = null;
        state.target = 'Interact with Rift Entrance';
        log('Reached rift entrance, pressing E for rift card');
      } else if (d > 22 && performance.now() - (state.riftGiveUpAt || 0) > 8000) {
        state.wantRift = null;  // Too far (won't make the 30s lifetime or already consumed) -> give up with 8s log cooldown
        state.riftGiveUpAt = now;
        log('Rift entrance too far / expired, giving up navigation');
      }
      else forced = { x: rw.x, z: rw.z, label: 'Heading to Rift Entrance' };
    }
    if (bossIdx >= 0 && en.alive[bossIdx]) {
      forced = { x: en.x[bossIdx], z: en.z[bossIdx], label: 'Fight Boss (Stage Progress)', keep: 11 };
    }
    // Priority 2: Fuse moves at Bill's Machine. 2026-12-04: yield during boss summon window and while boss is alive.
    if (billObj && bossIdx < 0 && !(cfg.bossAt3 && bossTime(run) && !run.bossSpawned)) forced = { x: billObj.x, z: billObj.z, label: 'bill' };
    if (capturing) {                             // Catching Pokémon: overrides all other targets
      if (capIdx >= 0) forced = { x: en.x[capIdx], z: en.z[capIdx], label: 'Catch Pokémon: throw Poké Ball', keep: 0 };
      else if (amigoIdx >= 0) forced = { x: en.x[amigoIdx], z: en.z[amigoIdx], label: 'Catch Pokémon: throw Friend Ball', keep: 0 };
      else if (capFight >= 0) forced = { x: en.x[capFight], z: en.z[capFight], label: 'Catch Pokémon: weaken', keep: 2.5, noOrbit: true };
      else forced = { x: en.x[alphaIdx], z: en.z[alphaIdx], label: 'Catch Pokémon: defeat Alpha (Friend Ball)', keep: 6 };
    }
    const lockIdx = capturing ? (capFight >= 0 ? capFight : alphaIdx >= 0 ? alphaIdx : -1) : -1;
    if (lockIdx >= 0) { run.lockTarget = lockIdx; state.lockSet = true; }           // Lock onto Pokémon being weakened to focus attacks
    else if (state.lockSet) { if (run.lockTarget >= 0) run.lockTarget = -1; state.lockSet = false; } // Release bot lock once done
    if (forced && !(lowHp && danger > 0.15)) {   // Forced target (still prioritize survival if low HP and in danger)
      best = forced;
    } else {
      if (cfg.getMons && capIdx >= 0) consider(en.x[capIdx], en.z[capIdx], 10, 'Catch Pokémon'); // Weakened Pokémon: top priority to throw ball
      if (!lowHp) for (const [i, w, label, keep] of hunts) consider(en.x[i], en.z[i], w, label, false, keep); // Priority hunts (skip at low HP)
      // Combat leveling: XP mainly comes from kills; approach and orbit nearby enemies when healthy
      if (cfg.fight && !lowHp && nearD < 30) consider(p.x + nx, p.z + nz, cfg.fightW, 'Fight enemies', false, hurt ? cfg.fightDist + 3 : cfg.fightDist); // nx/nz points to nearest enemy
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
        if (kind === 'heal') w = lowHp ? 9 : state.wantHeal && hp < 0.65 ? 8 : hurt ? 7 : hp < 0.8 ? 3 : 0.5; // Heal: highest priority when low HP or preparing for boss; skip at full HP
        if (kind === 'xp') w = cfg.xpW;          // XP orb weight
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
        state.billSkipSig = null;                // 2026-12-04: reset Bill skip signature across runs so fusible moves aren't permanently skipped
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
      let dir = steer(run, info);                // Compute direction & situational stats (still needed for Ult even if autoMove is off)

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
          if (incense > 0) {
            // canFuse is a getter that may depend on internal fuseOn state -> check incense >= 3 directly
            const wantFused = incense >= 3;
            try {
              rf.use(wantFused);          // 0.11.5: use() only creates the tear entrance; approach & press E to start
              state.lastRift = now;
              // entrance is created synchronously on the same frame -> pass coordinates to navigation
              if (rf.entrance) state.wantRift = { x: rf.entrance.x, z: rf.entrance.z, at: now };
              log(wantFused ? `Opened Fused Rift tear (${incense} incense)` : `Opened Normal Rift tear (${incense} incense)`);
            } catch (e) { state.lastRift = now - 15000; }  // Retry after 5s on error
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
        try { u.fire(); log(`Cast Ultimate (${info.near10} nearby${info.bossNear ? ', boss nearby' : ''})`); } catch {}
        if (cfg.ultDive && !info.bossNear) {     // After casting Ult: retreat away from cluster for 3s
          const pp = run.player.pos, nb = info.diveFrom || [pp.x - (dir?.[0] || 0), pp.z - (dir?.[1] || 0)];
          state.escapeFrom = { x: nb[0], z: nb[1], until: now + 3000, label: 'Retreating after Ult' };
        }
        state.diveSince = 0;
      }

      // --- Forma Máxima / Dynamax (F): transform during boss fights when charged ---
      // Verified in 0.11.1 source (dexmoves Ol class):
      //   get ready() = charges>0 && !on && !player.dead && !locked; fire() transforms directly without checking ready.
      //   Check ready ourselves and call forms.fire() directly (more reliable than simulating keystrokes).
      // Condition: cfg.autoForm enabled + forms.ready + boss alive + 4s cooldown.
      const fm = run.forms;
      const formBossIdx = run.boss?.alive ? run.boss.bossIndex : -1;
      const formBossAlive = formBossIdx >= 0 && run.enemies?.alive?.[formBossIdx];
      if (cfg.autoForm && fm && fm.ready && now - state.lastForm > 4000 && formBossAlive) {
        state.lastForm = now;
        try { fm.fire(); log('Forma Máxima (boss fight, charges: ' + fm.charges + ')'); } catch {}
      }

      // --- Catch Pokémon: throw ball when weakened Pokémon is within 9m ---
      // 2026-12-04 fix: in 0.11.1 throwBall was obfuscated to $303d3r (in-game: t.hit('KeyE')&&capture.$303d3r()).
      //   Call $303d3r directly for reliability; fall back to KeyE if renamed.
      const cap = run.capture;
      if (cfg.getMons && cap?.state === 'weakened' && now - state.lastThrow > 1000) {
        try {
          if (cap.canThrow()) {
            state.lastThrow = now;
            const fn = cap.$303d3r || cap.throwBall;
            if (typeof fn === 'function') { fn.call(cap); log('Threw Poké Ball'); }
            else { input.pressed.add('KeyE'); log('Threw Poké Ball (KeyE)'); }
          }
        } catch {}
      }
      if (cfg.getMons && run.allies?.state === 'down' && !teamFull(run) && now - state.lastThrow > 1000) { // Skip if ally team is full; throw Friend Ball at downed Alpha
        try {
          if (run.allies.canThrow()) {
            state.lastThrow = now;
            const fn = run.allies.$303d3r || run.allies.throwBall;
            if (typeof fn === 'function') { fn.call(run.allies); log('Threw Friend Ball'); }
            else { input.pressed.add('KeyE'); log('Threw Friend Ball (KeyE)'); }
          }
        } catch {}
      }

      // --- Auto Interact (E): interact when standing next to a desired object ---
      const ia = run.interactables, near = ia?.nearest;     // nearest = object currently in E range
      const busyForced = state.target === 'boss' || state.target === 'shrine' || state.target === 'portal'; // Rushing to summon boss or enter portal
      if (near && !NEEDS_STAY.has(near.kind) && !WALK_ONLY.has(near.kind) && !(busyForced && NPC_KINDS.has(near.kind)) && objectWeight(run, near) > 0 && now - state.lastUse > 800) {
        state.lastUse = now;
        state.visited.set(near, now);            // Remember to avoid repeating the same object
        state.session = { kind: near.kind, start: now, acted: false }; // Track who opened the modal and whether we acted
        if (near.kind === 'boss' || near.kind === 'shrine') state.escapeFrom = { x: near.x, z: near.z, until: now + 4000 }; // Retreat after summoning boss
        try { ia.interact(near); log('Interact: ' + cn(near.kind)); } catch {}
      }

      // --- Watchdog: if player hasn't moved >3m in watchMin minutes -> genuinely stuck, restart run ---
      // 2026-12-04: moved before autoMove check so watchdog operates independently of autoMove toggle
      const wp = run.player.pos;
      if (!state.wdAt || Math.hypot(wp.x - state.wdX, wp.z - state.wdZ) > 3) { state.wdX = wp.x; state.wdZ = wp.z; state.wdAt = now; }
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
      // Never crash the game; record a throttled error fingerprint so silent breakage after updates can be spotted
      try { if (now - (state.lastErrLog || 0) > 30000) { state.lastErrLog = now; state.lastError = String(e?.message || e).slice(0, 120); } } catch {}
    }
  }

  // ==================== 自动选择 ====================
  const FARM = { xpGain: 6, gold: 6, luck: 4, pickupRange: 2 };        // 刷奖励：经验、金钱优先，其次幸运、拾取范围
  const BAD = { difficulty: -30, eliteSpawn: -20, enemyAmount: -30, eliteDamage: -10 }; // 让游戏变难的属性卡：大幅扣分，基本不会选
  const DPS = { damage: 5, attackSpeed: 5, area: 3, projectiles: 4, critChance: 3, critDamage: 2, special: 3, physical: 3, maxHp: 2, armor: 2 }; // 输出和保命属性的加分
  const farmBonus = (stats) => Math.max(0, ...(stats || []).map((s) => FARM[s] || 0));

  // 选卡优先级（farm 模式）：学新技能 3000 > 金钱/经验 1000 > 稀有度每星 100 > 伤害类 50 > 速度 20 > 保命 10；变难的卡 -2000
  const ECO = new Set(['gold', 'xpGain']);
  const DMG = new Set(['damage', 'attackSpeed', 'critChance', 'critDamage', 'area', 'projectiles', 'special', 'physical', 'duration', 'statusChance', 'pierce', 'cooldown']);
  const SPD = new Set(['moveSpeed', 'speed']);
  const LIVE = new Set(['maxHp', 'armor', 'regen', 'shieldMax', 'overheal', 'lifesteal', 'evasion', 'heal']);
  function tier(stats, noBad = false) {          // noBad = true：不扣“变难”的分（祭坛祝福用）                         // 一组属性里最好的那一档
    let t = 0;
    for (const st of stats || []) t = Math.max(t, ECO.has(st) ? 1000 : DMG.has(st) ? 50 : SPD.has(st) ? 20 : LIVE.has(st) ? 10 : st === 'luck' || st === 'pickupRange' ? 5 : 0);
    if (!noBad && (stats || []).some((st) => BAD[st])) t -= 2000;
    return t;
  }
  function score(o, stat) {                      // 升级卡打分；stat = 属性卡加的属性
    const r = (o.rarity ?? 0);
    const move = o.kind === 'newMove' || o.kind === 'upMove';
    const isStat = o.kind === 'newVit' || o.kind === 'upVit';
    if (cfg.prefer === 'farm') {                 // 刷奖励（也要打得过）：输出 > 稀有度 > 经验/金钱
      const pl = state.run?.player;
      const freeSlot = pl ? pl.moves.filter((m, i) => i < (pl.moveSlots ?? pl.moves.length) && !m).length > 0 : true; // 还有空的招式槽
      let s = r * 100 + tier([stat]);            // 金钱/经验 > 稀有度 > 伤害 > 速度 > 保命
      if (o.kind === 'newMove') s += freeSlot ? 3000 : 0;        // 学新技能：最优先（有空招式槽时），压过金钱/经验
      if (o.kind === 'upMove') s += 50;
      return s;
    }
    if (cfg.prefer === 'moves') return (move ? 100 : 0) + r * 10 + (o.kind === 'upMove' ? 5 : 0);
    if (cfg.prefer === 'stats') return (isStat ? 100 : 0) + r * 10 + farmBonus([stat]);
    return r * 10 + (o.kind === 'upMove' ? 3 : 0) + (o.kind === 'newMove' ? 2 : 0);
  }

  function clickCard(selector, index, tries = 20) { // 点击弹窗里的第 index 张卡；还没渲染出来就重试
    const cards = document.querySelectorAll(selector);
    if (cards[index]) { cards[index].click(); return; }
    if (tries > 0) setTimeout(() => clickCard(selector, index, tries - 1), 100);
  }
  const pickBest = (arr, f) => { let b = 0, bs = -Infinity; arr.forEach((x, i) => { const s = f(x, i); if (s > bs) { bs = s; b = i; } }); return b; };

  // ---- 方案（游戏里的“配置计划”）：方案里的招式 / 维生素 / 道具最优先 ----
  // 和游戏自己判断“这张卡在你的方案里”的规则一样：run.planSnap = { moves, vits, items }
  function getPlan(run) {
    try { if (!run.planSnap && typeof run.snapPlan === 'function') run.snapPlan(); } catch {}
    return run.planSnap || null;
  }
  function inPlan(run, o) {                      // 升级卡是不是在方案里
    const plan = getPlan(run);
    if (!plan || !cfg.usePlan) return false;
    if (o.kind === 'newVit' || o.kind === 'upVit') return !!plan.vits?.includes(o.vit);
    const id = o.kind === 'newMove' ? o.id : run.player?.moves?.[o.slot]?.def?.id;
    // 收藏招式已独立成层（见 isFav），不再混进方案层，保证「方案 > 收藏 > 品质」顺序
    return id != null && !!plan.moves?.includes(id);
  }
  // 收藏标识：favs 里的招式 id（新招式 o.id / 升级招式取当前槽位的 def.id）
  function isFav(run, o) {
    const favs = run?.favs;
    if (!Array.isArray(favs) || !favs.length) return false;
    const id = o.kind === 'newMove' ? o.id : o.kind === 'upMove' ? run.player?.moves?.[o.slot]?.def?.id : null;
    return id != null && favs.some((f) => (f?.id ?? f) === id);
  }
  const itemInPlan = (run, id) => cfg.usePlan && !!getPlan(run)?.items?.includes(id); // 道具是不是在方案里

  // 垃圾卡：普通稀有度、加的属性对刷奖励没用的属性卡（招式卡永远不算垃圾）
  const isJunk = (o, stat, run) => (o.kind === 'newVit' || o.kind === 'upVit') && (o.rarity ?? 0) === 0 && farmBonus([stat]) === 0 && !(run && inPlan(run, o)); // 方案里的卡永远不算垃圾
  const seenOffers = new WeakMap();              // 每局：卡的 key → 出现过几次

  function levelUp(run, offers, stats, cb) {     // 升级界面；cb = 游戏的选择回调，能“重抽 / 放逐”
    try {
      const [ok] = checkAllowed(run);            // 排名检测
      if (!ok || !cfg.autoPick || !offers?.length) return;
      if (!seenOffers.has(run)) seenOffers.set(run, new Map());
      const seen = seenOffers.get(run);
      offers.forEach((o) => o.key && seen.set(o.key, (seen.get(o.key) || 0) + 1)); // 记录每张卡出现的次数

      if (typeof cb === 'function') {
        // 放逐：同一张垃圾卡已经出现 3 次以上，而且还有放逐次数（留 cfg.keepBanish 次不用）→ 放逐它，这局不再出现
        const bi = offers.findIndex((o, i) => o.key && isJunk(o, stats?.[i], run) && seen.get(o.key) >= 3);
        if (cfg.autoBanish && bi >= 0 && (run.banishes || 0) > cfg.keepBanish) {
          log(`放逐第 ${bi + 1} 张（总是出现的垃圾卡）`);
          setTimeout(() => cb(offers[bi], 'banish'), 400);   // 游戏会马上给一组新卡，这个函数会被再调用一次
          return;
        }
        // 重抽：三张全是垃圾卡，而且还有重抽次数 → 换一批
        if (cfg.autoReroll && (run.rerolls || 0) > cfg.keepReroll && offers.every((o, i) => isJunk(o, stats?.[i], run))) {
          log('三张都不好，重抽');
          setTimeout(() => cb(null, 'reroll'), 400);
          return;
        }
      }
      // 选卡三层优先级：方案内(20000) > 收藏(10000) > 品质(score 里 rarity×100 + 属性档位)
      //   层级间距拉大到 10000，确保压过 score 内部的 newMove+3000 等差异，不串层。
      const best = pickBest(offers, (o, i) => {
        let bonus = 0;
        if (inPlan(run, o)) bonus = 20000;            // 第一层：方案（配置计划）内的卡
        else if (isFav(run, o)) bonus = 10000;        // 第二层：收藏标识的招式
        return score(o, stats?.[i]) + bonus;          // 第三层：品质（稀有度 + 属性档位）
      });
      log(`升级选第 ${best + 1} 张：` + offers.map((o, i) => `${o.kind}${o.rarity ? '★' + o.rarity : ''}${stats?.[i] ? '/' + stats[i] : ''}${inPlan(run, o) ? '[方案]' : isFav(run, o) ? '[收藏]' : ''}`).join(' '));
      setTimeout(() => clickCard('.cards .card.offer', best), 400);
    } catch {}
  }

  function itemChoice(run, items, info) {        // 精灵球/道具选择：最稀有的，同稀有度时经验/金钱优先
    try {
      const [ok] = checkAllowed(run);            // 排名检测
      if (!ok || !cfg.autoItem || !items?.length) return;
      // 2026-12-04 修复：info 缺失/长度不匹配时不再盲选第一个（可能选错道具）
      if (!info || !Array.isArray(info) || info.length !== items.length) return;
      const best = pickBest(info, (d, i) => (itemInPlan(run, items[i]) ? 5000 : 0) + (d?.rarity ?? 0) * 100 + tier(d?.stats)); // 方案里的道具最优先
      log(`道具选第 ${best + 1} 个`);
      setTimeout(() => clickCard('.cards button.card', best), 400);
    } catch {}
  }

  function blessing(run, opts) {                 // 祭坛祝福：选最稀有的
    try {
      const [ok] = checkAllowed(run);            // 排名检测
      if (!ok || !cfg.autoBless || !opts?.length) return;
      // 2026-12-04：mods 结构兜底 stat/mod.stat/裸字符串，避免版本变化后全部同分变固定选第一张
      const best = pickBest(opts, (o) => (o?.rarity ?? 0) * 100 + tier((o?.mods || []).map((m) => m?.stat ?? m?.mod?.stat ?? m), true)); // 和升级卡同样的优先级，但不排除变难的祝福
      log(`祝福选第 ${best + 1} 个`);
      setTimeout(() => clickCard('.cards button.card', best), 400);
    } catch {}
  }

  // ==================== 其它弹窗：最简单的处理方式 ====================
  // 第 1 步（弹窗出现 2.5 秒后）：选第一个能选的——
  //   商店：第一个买得起的；老虎机：转一次；其它卡片弹窗（遗物、百变怪、多边兽、道场、契约…）：第一张能点的卡。
  //   催眠貘不选（选了会忘掉招式）。
  // 第 2 步（再过 2.5 秒还开着）：点退出按钮（完成 / 离开 / 现在不要）。只关脚本自己互动打开的弹窗，你自己打开的不关。
  function handleModal(run, now) {
    const m = document.querySelector('.modal');  // 游戏所有弹窗都用 .modal 外壳
    if (state.modalEl && state.modalEl !== m && state.modalOurs) state.oursGoneAt = now; // 脚本打开的弹窗刚消失（商店买完会马上换一个新的）
    if (!m || !run || run.state === 'over' || m.classList.contains('sm-modal') || !checkAllowed(run)[0]) { // 排名检测
      state.modalEl = m || null; if (!m) state.modalOurs = false; return;
    }
    if (m.querySelector('.card.offer')) return;  // 升级弹窗交给 levelUp()
    if (m.querySelector('.pz-end')) return;      // 暂停菜单：永远不碰
    // ===== 2026-12-05：裂隙弃牌卡（rc-modal，0.11.5 两段式的第二步）=====
    //   inspect() 弹出 rc-modal：普通缝=直接"Abrir la grieta"（rc-go 绿钮）；mythic 缝=多个 rc-opt 选项。
    //   这是脚本自己开的缝（wantRift 流程），必须立刻开（口 30 秒就过期）：
    //   mythic → 选第一个 .rc-opt（options[0]）→ 点 .rc-go；普通缝直接点 .rc-go。
    //   "Ahora no"（Esc）永远不点——点了缝就白开了（香已扣）。
    if (m.classList.contains('rc-modal')) {
      if (state.modalEl !== m) { state.modalEl = m; state.modalSeen = now; return; }
      if (now - state.modalSeen < 700) return;                     // 等渲染稳定
      const opt = m.querySelector('.rc-opt');
      if (opt && !opt.classList.contains('on')) { opt.click(); log('裂隙卡：选第 1 个词缀'); return; }
      const go = m.querySelector('.rc-go');
      if (go && !go.disabled) { go.click(); log('裂隙卡：当场开场'); }
      return;
    }
    const visible = (b) => !b.disabled && b.style.opacity !== '0.45';  // 灰掉的（买不起/已满）不点
    const isShop = !!m.querySelector('.price'), isSlots = !!m.querySelector('.sl-msg');
    // 单件道具（免费球/超级球开出来的）：“拿取”（绿色大按钮）+“出售”。直接拿，绝不出售
    const take = !isSlots && !m.querySelector('.cards') && m.querySelector('.actions button.btn.green.big');
    if (take) {
      if (cfg.autoItem && state.modalEl !== m) { state.modalEl = m; setTimeout(() => { if (take.isConnected) { take.click(); log('拿取道具'); } }, 400); }
      return;
    }
    if (!cfg.autoModal) return;
    if (m.classList.contains('bm-modal')) {      // Bill 融合机
      if (state.billModal === m) return;
      if (state.modalEl !== m) { state.modalEl = m; state.modalSeen = now; return; }
      if (now - state.modalSeen < 1200) return;
      state.billModal = m;
      const rows = [...m.querySelectorAll('.bm-row:not(.off)')];  // 所有“已经可以融合”的组合
      const isMissingNo = () => /missings*no/i.test(m.querySelector('.bm-detail')?.textContent || ''); // 融合结果是 MissingNo. → 不要
      const close = (why) => { [...m.querySelectorAll('button.btn.ghost')].pop()?.click(); log(why); };
      if (!rows.length) { close('融合机：还没有能融合的'); return; }
      const tryRow = (k) => {                    // 一个一个试：选中组合 → 看结果是不是 MissingNo. → 不是就融合
        if (!m.isConnected) return;
        if (k >= rows.length) { state.billSkipSig = state.run ? moveSig(state.run) : null; close('融合机：只能融合出 MissingNo.，不融合'); return; }
        rows[k].click();
        setTimeout(() => {
          m.querySelector('.bm-tab:not([disabled])')?.click();    // 第一个页签 = 融合（不是“合并”）
          setTimeout(() => {
            if (isMissingNo()) { tryRow(k + 1); return; }
            const go = m.querySelector('.bm-go'); if (go && !go.disabled) { go.click(); log('融合招式'); }
          }, 400);
        }, 400);
      };
      tryRow(0);
      return;
    }
    const ses = state.session;                   // 最近一次脚本互动
    if (state.modalEl !== m) {                   // 新弹窗：重新开始计时
      // 算“脚本打开的”：互动后 3 秒内出现，或者紧接着上一个脚本弹窗出现（商店买完重新生成）
      const ours = !!ses && (now - ses.start < 3000 || now - (state.oursGoneAt || 0) < 1500);
      state.modalEl = m; state.modalSeen = now; state.modalStep = 0; state.modalOurs = ours; state.exitTry = 0;
    }
    const ours = state.modalOurs;
    const age = now - state.modalSeen;
    if (state.modalStep === 0 && age > 2500) {
      state.modalStep = 1;
      if (ours && ses && (ses.acted || ses.kind === 'hypno')) return;  // 这次互动已经选过一次 / 催眠貘 → 不再选，等着关（ses 可能为空：继发弹窗）
      if (!ours && (isShop || isSlots)) return;                       // 你自己打开的商店、老虎机不碰
      if (ours && ses) ses.acted = true;                               // 每次互动只买一样 / 只转一次
      if (isSlots) {
        // ===== 2026-12-05 最大赌博（0.11.5 Casino Rocket）：Máximo → ×N → 单次 =====
        //   0.11.5 弹窗实证：.sl-max（红钮）= 所有钱梭哈，两段确认（点一下 class 加 .armed、
        //   文案变"¿Gastar X ₽?"，再点才执行）；.sl-x10（蓝钮）= ×N 连拉（r.n<2 时 disabled）；
        //   button.btn.green.big = 单次 Tirar。价格每拉 +8%，连拉/梭哈是官方摊平涨价的手段，
        //   保底保险（pity）按次数累计 → 梭哈期望收益最高。
        const maxBtn = m.querySelector('.sl-max');
        const x10Btn = m.querySelector('.sl-x10');
        if (maxBtn && !maxBtn.disabled && maxBtn.style.display !== 'none') {
          if (!maxBtn.classList.contains('armed')) {
            maxBtn.click();                                   // 第一段：进入 armed 确认态
            setTimeout(() => { if (maxBtn.isConnected) { maxBtn.click(); log('老虎机：Máximo 梭哈执行'); } }, 700);
          } else {
            maxBtn.click(); log('老虎机：Máximo 确认（已 armed，补第二下）');
          }
          return;
        }
        if (x10Btn && !x10Btn.disabled) { x10Btn.click(); log('老虎机：×N 连拉'); return; }
        const spin = m.querySelector('button.btn.green.big');
        if (spin) { spin.click(); log('老虎机：钱不够连拉，转一次'); }
        return;
      }
      const ok = m.querySelector('.price.ok');                         // 商店：标着“买得起”的价格
      const cards = [...m.querySelectorAll('.cards button.card')].filter(visible);
      const fossil = ours && ses.kind === 'fossil' && cards.length >= 2;              // 化石（翼龙）：选第二个选项
      // ===== 2026-12-04 修复：圣地两个弹窗卡片顺序相反，不能无脑选第二张 =====
      // 用户口径：打完 boss 后"点离开/结束"，绝不进加时赛（加时=无限刷怪，收益低又拖时间，还会卡循环）。
      // 0.11.1 源码实证（main-w9TWcdXP）：
      //   showLeaveSanctuary 标题"不进行加时赛就结束吗？"  cards[0]=ot(开始加时) cards[1]=leave(结束对局) → 选 cards[1]
      //   showSanctuaryPath  标题"圣坛传送门"              cards[0]=sanct(圣地/打传说) cards[1]=direct(直接加时) → 选 cards[0]
      // 旧代码无脑选 pathCards[1]，在 showSanctuaryPath 上正好选到"直接加时赛"→ 卡循环。
      // 改为按标题区分两个弹窗，各自选正确的那张；标题读不到时按卡片文字兜底。
      const pathCards = cards.filter((c) => c.className.includes('path'));
      const isSanctuaryChoice = pathCards.length === 2;
      const title = m.querySelector('h1')?.textContent || '';
      let sanctPick = 1;  // 默认按 showLeaveSanctuary：选第二张（结束）
      if (isSanctuaryChoice) {
        if (/圣坛传送门|portal del santuario|el legendario/i.test(title)) sanctPick = 0;  // 圣地路线弹窗：选第一张（圣地/打传说），第二张是直接加时
        else {
          // 标题读不到时按卡片文字判断：含"直接加时/directo"的是错误项，选另一张
          const txt = pathCards.map((c) => c.textContent || '');
          const otIdx = txt.findIndex((x) => /直接加时|directo|加时赛|prórroga|prorroga/i.test(x));
          if (otIdx === 1) sanctPick = 0;
          else if (otIdx === 0) sanctPick = 1;
        }
      }
      const card = isShop ? ok?.closest('button.card')
        : fossil ? cards[1]
        : isSanctuaryChoice ? pathCards[sanctPick]
        : cards[0];
      if (card) {
        card.click();
        log(isShop ? '商店买一样' : fossil ? '化石选第二个' : isSanctuaryChoice ? `圣地选择：选第${sanctPick + 1}张（避开加时赛）` : '弹窗选第一个');
      }
      return;
    }
    // 还开着、是脚本打开的 → 关掉；每 2 秒试一次（老虎机转动时“离开”点不动），最多试 20 秒
    if (state.modalStep >= 1 && age > 5000 && ours && age < 25000 && now - (state.exitTry || 0) > 2000) {
      state.modalStep = 2; state.exitTry = now;
      const exit = m.querySelector('.shop-exit') ||                    // 商店/催眠貘的“完成”
        [...m.querySelectorAll('button.btn.ghost')].filter((b) => visible(b) && !/₽/.test(b.textContent)).pop(); // “离开 / 现在不要”；带 ₽ 的是“卖掉换钱”，不点
      if (exit) { exit.click(); log('关闭弹窗'); }
    }
  }

  // ==================== 看门狗 ====================
  // 重开这一局：和暂停菜单里点“重新开始”一样（run.ui 就是游戏的 HUD）。60 秒内最多一次。
  function restartRun(run, why) {
    const now = performance.now();
    if (!cfg.watchdog || now - (state.wdLast || 0) < 60000 || !checkAllowed(run)[0]) return; // 排名检测
    state.wdLast = now; state.wdRestarts = (state.wdRestarts || 0) + 1;
    log(`看门狗：${why}，重开这一局`);
    try { // 先尽量关掉挡着的弹窗（带 ₽ 的是“卖掉换钱”，不点）
      const b = document.querySelector('.modal .shop-exit') || [...document.querySelectorAll('.modal .actions button.btn.ghost')].find((x) => !/₽/.test(x.textContent));
      b?.click();
    } catch {}
    setTimeout(() => { try { run.ui?.onRestart?.(); } catch {} }, 500);
  }
  // 弹窗卡住：对局停在某个弹窗（不是你按的暂停菜单）超过 watchMin 分钟 → 重开
  function watchModal(run, now) {
    const m = document.querySelector('.modal');
    const stuckModal = run && run.state !== 'play' && run.state !== 'over' && !run.__pbDisposed && m && !m.querySelector('.pz-end') && !m.classList.contains('sm-modal');
    if (!stuckModal) { state.wdModalSince = 0; return; }
    if (!state.wdModalSince) state.wdModalSince = now;
    else if (now - state.wdModalSince > cfg.watchMin * 60000) { state.wdModalSince = 0; restartRun(run, `弹窗卡了 ${cfg.watchMin} 分钟`); }
  }

  // ==================== 定时检查：卡住的弹窗、自动下一局 ====================
  every(() => {
    try {
      const run = state.run, now = performance.now();
      handleModal(run, now);                     // 其它弹窗：用最简单的方式处理
      if (run) {                                 // 精灵球抓到了没有：这一局“已抓到”的数量变多 = 抓到了
        const n = (run.stats?.captured?.length || 0) + (run.stats?.shinies?.length || 0);
        const cs = run.capture?.state, thrownOk = state.capWas === 'throwing' && cs === 'done'; // 扔出去的球 → done = 抓到（逃跑是从别的状态变 done）
        state.capWas = cs;
        if (state.catchRun !== run) { state.catchRun = run; state.catchCount = n; }   // 新的一局：记下起始数量
        else if (n > state.catchCount || thrownOk) {   // 已经在联盟里的宝可梦再抓到不会记数，所以两种判断都用
          state.catchCount = n; state.caughtN = (state.caughtN || 0) + 1; log('抓到了！');
          if (cfg.restartOnCatch && !state.catchAt) state.catchAt = now;             // 5 秒后自动重开
        }
      }
      if (state.catchAt && now - state.catchAt > 5000) {                // 抓到 5 秒后：重开这一局
        state.catchAt = 0;
        if (cfg.restartOnCatch && run && checkAllowed(run)[0]) {       // 排名检测
          log('抓到宝可梦，自动重开这一局'); state.catchRestarts = (state.catchRestarts || 0) + 1;
          try { const b = document.querySelector('.modal .shop-exit') || [...document.querySelectorAll('.modal .actions button.btn.ghost')].find((x) => !/₽/.test(x.textContent)); b?.click(); } catch {}
          setTimeout(() => { try { run.ui?.onRestart?.(); } catch {} }, 500);
        }
      }
      watchModal(run, now);                      // 看门狗：弹窗卡太久就重开

      // 2026-12-05 OBSERVE-MODE（YG 要求）：选人界面出现时按 Esc 关掉，不自动开局——
      //   留在主菜单/弹窗上让用户肉眼观察断线重连后的真实落点。日志写 localStorage+console。
      if (!run && document.querySelector('.ls-grid, .ls-go, .scr-title')) {
        if (now - (state.obsEscAt || 0) > 1500) {
          state.obsEscAt = now;
          try { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, which: 27, bubbles: true })); window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, which: 27, bubbles: true })); } catch {}
          const t = document.querySelector('.scr-title')?.textContent || '';
          console.log('[pb-observe] 选人界面出现(' + t.trim().slice(0, 20) + ') → Esc 关闭 ' + new Date().toLocaleTimeString());
          try { localStorage.setItem('pbObserve.log', ((localStorage.getItem('pbObserve.log') || '') + '\n' + Date.now() + ' esc-select ' + t.trim().slice(0, 20)).slice(-4000)); } catch {}
        }
        state.autoStartAt = now; // 持续抑制 flow（不点 开始游戏/出发）
      }
      // 2026-12-04：主菜单自动开局。崩溃/重建后页面停在主菜单，没有 run → frame 不会被调用，
      //   state.run 一直为空。这里用独立定时器检测菜单按钮，按 开始游戏→经典模式→选初始宝可梦→出发
      //   顺序点进游戏（经典模式=自由不计排名，符合挂机刷日常）。每步 800ms 节流防连点。
      if (!run && cfg.autoRestart && !state.restartTimer && now - (state.autoStartAt || 0) > 800) {
        const flow = [
          ['button.mm-item.play', null],                 // 开始游戏
          ['.mh-pill', /经典模式/],                       // 经典模式（自由，不计排名）
          ['button.ls-go', null],                        // 我选你了（选初始宝可梦）
          ['button.btn.big.red', /^出发/],               // 出发
        ];
        for (const [sel, re] of flow) {
          const el = [...document.querySelectorAll(sel)].find((b) => !re || re.test((b.innerText || '').replace(/\n/g, '')));
          if (el) { el.click(); state.autoStartAt = now; log('主菜单自动开局：' + (el.innerText || '').replace(/\n/g, ' ').slice(0, 12)); break; }
        }
      }

      // 离线确认框：自动下一局刚点完、服务器连不上时——选“离线游玩（不计）”
      if (now - state.restartAt < 20000) {
        const btns = document.querySelectorAll('.season-modal .cl-mbtns button'); // 顺序：取消 / 离线游玩 / 重试
        if (btns.length === 3) { btns[1].click(); log('离线游玩'); state.restartAt = 0; }
      }
      if (!cfg.autoRestart || !run || run.state !== 'over' || state.restartTimer) return;
      if (!state.runAllowed) return;             // 刚结束的这局不允许（排名局等）→ 不自动开下一局
      const again = document.querySelector('.sm-modal button.btn.green.big'); // 结算界面的“再来一局”
      if (!again) return;
      if (cfg.maxRuns > 0 && state.runsDone >= cfg.maxRuns) { cfg.autoRestart = false; save(); log('已达局数上限，停止'); return; }
      state.runsDone++;
      state.totalKills += run.stats?.kills || 0;
      log(`第 ${state.runsDone} 局结束，${cfg.restartDelay} 秒后开始下一局`);
      state.restartTimer = setTimeout(() => {
        state.restartTimer = null;
        const btn = document.querySelector('.sm-modal button.btn.green.big');
        if (cfg.autoRestart && btn) { state.restartAt = performance.now(); state.run = null; btn.click(); }
      }, cfg.restartDelay * 1000);
    } catch {}
  }, 500);

  // ==================== 面板 UI ====================
  const TOGGLES = [                              // [分区, [[设置名, 显示文字, 快捷键], …]]
    ['移动', [['autoMove', '自动走位 + 收集', 'F8'], ['autoDodge', '被包围时滑铲'], ['autoJump', '自动跳跃（防卡墙）', 'F6']]],
    ['优先收集', [['getMeta', '局外资源（Bonk、线索）'], ['getMons', '捕捉虚弱的精灵'], ['freeCage', '解救笼中精灵（花钱）'],
      ['openFree', '免费精灵球'], ['getLoot', '金币 / 道具 / 经验'], ['openPaid', '付费精灵球（钱够时）']]],
    ['互动', [['useMisc', 'Magnemite / 浆果 / 岩石 / 祭坛'], ['risky', '诅咒/耿鬼/钻角犀兽（变难换奖励）'],
      ['useNpc', '商店/老虎机/百变怪/道场等（选第一个）'], ['bossAt3', '剩 3 分钟召唤首领'], ['portal', '有传送门就进']]],
    ['战斗', [['fight', '打怪升级优先（靠近绕着打）'], ['autoUlt', '自动终极技 (R)，怪多再放'], ['autoForm', '极巨化 (F)：boss 战有充能就用'], ['ultDive', '大招好了冲进怪群放，放完跑开'], ['clearMob', '怪多时优先清怪（外圈绕打）'], ['hunt', '主动击杀：捕捉目标/闪光/宝藏/精英/首领']]],
    ['保命', [['flee', '残血时逃跑 + 找回血']]],
    ['选择', [['autoPick', '自动选升级卡', 'F9'], ['usePlan', '方案里的卡/道具最优先'], ['autoReroll', '三张都是垃圾卡时重抽'], ['autoBanish', '总出现的垃圾卡放逐'], ['autoItem', '精灵球里的东西自动选'], ['autoBless', '祝福自动选'], ['autoModal', '其它弹窗自动选/关闭']]],
    ['刷局', [['autoRestart', '结束后自动下一局', 'F10'], ['watchdog', '看门狗：卡死时自动重开'], ['restartOnCatch', '精灵球抓到宝可梦后自动重开']]],
  ];
  const KIND_CN = { candy: '神奇糖果', chestkey: '宝箱钥匙', coin: '金币', xp: '经验', heal: '回血', magnet: '磁铁', bomb: '炸弹', repel: '喷雾',
    bonk: 'Bonk', freechest: '超级球', chest: '精灵球', cage: '笼中精灵', berry: '浆果', rock: '岩石', snorlax: '卡比兽', altar: '祭坛',
    challenge: '挑战祭坛', boss: '召唤首领', shrine: '召唤首领', portal: '传送门', cursed: '诅咒祭坛', cursedchest: '诅咒球', greed: '耿鬼祭坛', rhydon: '钻角犀兽',
    meowth: '喵喵商店', slots: '老虎机', ditto: '百变怪', hypno: '催眠貘', porygon: '多边兽', dojo: '道场', nest: '巢穴', bill: 'Bill', fossil: '化石' };
  const cn = (k) => KIND_CN[k] || (k?.startsWith('tm-') ? '招式学习器' : k);

  function panel() {
    if (document.getElementById('pb-bot')) return;
    const el = document.createElement('div');
    el.id = 'pb-bot';
    // 样式：深色半透明卡片，分区标题，开关做成小拨杆；.on 绿 = 运行，.off 红 = 暂停
    el.innerHTML = `
      <style>
        #pb-bot{position:fixed;top:12px;right:12px;z-index:2147483647;width:260px;max-height:calc(100vh - 24px);overflow:auto;
          background:rgba(18,20,28,.92);color:#e8eaf2;font:12.5px/1.45 system-ui,"Microsoft YaHei",sans-serif;border-radius:10px;
          box-shadow:0 6px 24px rgba(0,0,0,.45);border:1px solid rgba(255,255,255,.08);user-select:none}
        #pb-bot .hd{display:flex;align-items:center;gap:8px;padding:8px 10px;cursor:move;background:rgba(255,255,255,.04);border-radius:10px 10px 0 0}
        #pb-bot .hd b{flex:1;font-size:13px}
        #pb-bot .hd button{background:none;border:0;color:#aab;font-size:15px;cursor:pointer;padding:0 4px}
        #pb-bot .st{margin:8px 10px 2px;padding:4px 8px;border-radius:6px;font-weight:600;text-align:center}
        #pb-bot .on{background:#1d5e36;color:#c9f7d8}#pb-bot .off{background:#6b2525;color:#ffd6d6}
        #pb-bot .tg{margin:2px 10px 4px;font-size:11.5px;color:#9aa1b8;text-align:center;min-height:16px}
        #pb-bot .sec{padding:4px 10px 6px;border-top:1px solid rgba(255,255,255,.06)}
        #pb-bot .sec h4{margin:4px 0 2px;font-size:11px;letter-spacing:.08em;color:#8f96b0;font-weight:600}
        #pb-bot .row{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:3px 0;cursor:pointer}
        #pb-bot .row kbd{font:10px monospace;color:#8f96b0;border:1px solid #444a5e;border-radius:3px;padding:0 3px;margin-left:4px}
        #pb-bot .sw{position:relative;width:30px;height:16px;border-radius:8px;background:#3a3f52;flex:none;transition:background .15s}
        #pb-bot .sw::after{content:"";position:absolute;top:2px;left:2px;width:12px;height:12px;border-radius:50%;background:#cfd3e0;transition:left .15s}
        #pb-bot .sw.y{background:#2f9e5a}#pb-bot .sw.y::after{left:16px;background:#fff}
        #pb-bot select,#pb-bot input[type=number]{background:#262a39;color:#e8eaf2;border:1px solid #444a5e;border-radius:4px;padding:1px 4px;font:inherit}
        #pb-bot input[type=number]{width:52px}
        #pb-bot .stats{display:grid;grid-template-columns:1fr 1fr;gap:2px 10px}
        #pb-bot .stats span{color:#8f96b0}#pb-bot .stats b{float:right;color:#fff;font-weight:600}
        #pb-bot .log{font-size:11px;color:#9aa1b8;white-space:pre-line;min-height:14px}
        #pb-bot.min .body{display:none}
      </style>
      <div class="hd"><b>PokéBonk 辅助</b><button id="pb-min" title="折叠 (F7)">–</button></div>
      <div class="st off" id="pb-st">等待对局开始…</div>
      <div class="tg" id="pb-tg"></div>
      <div class="body">
        <div id="pb-toggles"></div>
        <div class="sec"><h4>策略</h4>
          <label class="row">终极技：10 米内至少几只怪 <input type="number" id="pb-ult" min="1" max="60"></label>
          <label class="row">清怪：15 米内至少几只 <input type="number" id="pb-clr" min="5" max="200"></label>
          <label class="row">互动点倍率（1-5）<input type="number" id="pb-iab" min="1" max="5"></label>
          <label class="row">打怪优先级（0-10）<input type="number" id="pb-fw" min="0" max="10"></label>
          <label class="row">经验球优先级（0-10）<input type="number" id="pb-xpw" min="0" max="10"></label>
          <label class="row">血量低于 % 开始逃跑 <input type="number" id="pb-flee" min="5" max="90"></label>
          <label class="row">重抽留几次不用 <input type="number" id="pb-kr" min="0" max="20"></label>
          <label class="row">放逐留几次不用 <input type="number" id="pb-kb" min="0" max="20"></label>
          <label class="row">看门狗：卡住几分钟重开 <input type="number" id="pb-wd" min="1" max="30"></label>
          <label class="row">跳跃方式 <select id="pb-jump">
            <option value="always">一直跳</option><option value="stuck">只在卡住时跳</option></select></label>
          <label class="row">升级卡优先 <select id="pb-pref">
            <option value="farm">刷奖励（稀有+经验/金钱）</option><option value="rarity">只看稀有度</option>
            <option value="moves">招式优先</option><option value="stats">属性优先</option></select></label>
          <label class="row">下一局前等待（秒）<input type="number" id="pb-delay" min="0" max="60"></label>
          <label class="row">最多刷几局（0=不限）<input type="number" id="pb-max" min="0" max="999"></label>
        </div>
        <div class="sec"><h4>统计</h4><div class="stats" id="pb-stats"></div></div>
        <div class="sec"><h4>记录</h4><div class="log" id="pb-log"></div></div>
        <div class="sec" style="color:#8f96b0;font-size:11px">WASD/方向键随时手动接管 · 排名局/合作/对战自动暂停</div>
      </div>`;
    document.documentElement.appendChild(el);
    const $ = (id) => el.querySelector('#' + id);

    const sws = {};                              // 设置名 → 拨杆元素
    for (const [title, items] of TOGGLES) {      // 生成各分区的开关
      const sec = document.createElement('div'); sec.className = 'sec';
      sec.innerHTML = `<h4>${title}</h4>`;
      for (const [key, label, hot] of items) {
        const row = document.createElement('div'); row.className = 'row';
        row.innerHTML = `<span>${label}${hot ? `<kbd>${hot}</kbd>` : ''}</span><i class="sw"></i>`;
        row.onclick = () => { cfg[key] = !cfg[key]; save(); sync(); };  // 点一下切换并保存
        sws[key] = row.querySelector('.sw');
        sec.appendChild(row);
      }
      $('pb-toggles').appendChild(sec);
    }
    const pref = $('pb-pref'), delay = $('pb-delay'), max = $('pb-max'), jump = $('pb-jump');
    jump.onchange = () => { cfg.jumpMode = jump.value; save(); };   // 切换跳跃方式
    const ult = $('pb-ult');
    ult.onchange = () => { cfg.ultMin = Math.max(1, Math.min(60, Math.floor(+ult.value || 12))); save(); sync(); }; // 终极技门槛
    const num = (id, key, lo, hi, def) => { const e = $(id); e.onchange = () => { const v = Math.floor(+e.value); cfg[key] = Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : def; save(); sync(); }; return e; };
    const fleeIn = num('pb-flee', 'fleeHp', 5, 90, 30), krIn = num('pb-kr', 'keepReroll', 0, 20, 0),
      kbIn = num('pb-kb', 'keepBanish', 0, 20, 1), wdIn = num('pb-wd', 'watchMin', 1, 30, 2), xpIn = num('pb-xpw', 'xpW', 0, 10, 2), fwIn = num('pb-fw', 'fightW', 0, 10, 3), clrIn = num('pb-clr', 'clearMin', 5, 200, 30), iabIn = num('pb-iab', 'iaBoost', 1, 5, 2);
    fwIn.addEventListener('change', () => { cfg.fightWSet = true; save(); });
    xpIn.addEventListener('change', () => { cfg.xpWSet = true; save(); });   // 记住是自己改过的 // 数字设置：超出范围自动夹回去
    function sync() {                            // 把设置同步到界面
      for (const k in sws) sws[k].classList.toggle('y', !!cfg[k]);
      pref.value = cfg.prefer; delay.value = cfg.restartDelay; max.value = cfg.maxRuns; jump.value = cfg.jumpMode; ult.value = cfg.ultMin;
      fleeIn.value = cfg.fleeHp; krIn.value = cfg.keepReroll; kbIn.value = cfg.keepBanish; wdIn.value = cfg.watchMin; xpIn.value = cfg.xpW; fwIn.value = cfg.fightW; clrIn.value = cfg.clearMin; iabIn.value = cfg.iaBoost;
      el.classList.toggle('min', cfg.collapsed);
      $('pb-min').textContent = cfg.collapsed ? '+' : '–';
    }
    sync();
    pref.onchange = () => { cfg.prefer = pref.value; save(); };
    delay.onchange = () => { cfg.restartDelay = Math.max(0, Math.min(60, +delay.value || 0)); save(); sync(); };
    max.onchange = () => { cfg.maxRuns = Math.max(0, Math.floor(+max.value || 0)); save(); sync(); };
    $('pb-min').onclick = () => { cfg.collapsed = !cfg.collapsed; save(); sync(); };

    // 拖动：按住标题栏移动面板，位置会记住
    const hd = el.querySelector('.hd');
    const place = () => {
      if (cfg.x != null) {                       // 记住的位置超出窗口（比如换了窗口大小）→ 拉回屏幕内，至少露出标题栏
        cfg.x = Math.max(0, Math.min(innerWidth - 120, cfg.x)); cfg.y = Math.max(0, Math.min(innerHeight - 300, cfg.y));
        el.style.left = cfg.x + 'px'; el.style.top = cfg.y + 'px'; el.style.right = 'auto';
      }
      const top = el.getBoundingClientRect().top;  // 面板太长时在窗口内滚动，不会伸到屏幕外
      el.style.maxHeight = Math.max(120, innerHeight - top - 8) + 'px'; el.style.overflowY = 'auto';
    };
    place();
    addEventListener('resize', place);           // 窗口大小变了也重新摆
    // 拖动标题栏移动面板。以前在 window 上等 mouseup，但面板自己拦掉了 mouseup（不传给游戏），
    // 松手时收不到 → 面板一直跟着鼠标。现在用指针捕获：松手、取消、失焦、鼠标键已松开，任何一种都结束拖动。
    hd.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || e.target.tagName === 'BUTTON') return;  // 只认左键，按钮不算拖动
      const r = el.getBoundingClientRect(), ox = e.clientX - r.left, oy = e.clientY - r.top; // 鼠标在面板里的偏移
      try { hd.setPointerCapture(e.pointerId); } catch {}           // 之后的移动/松开都发给标题栏，鼠标甩出去也不丢
      let done = false;
      const end = () => {                                           // 结束拖动：撤掉所有监听，保存位置
        if (done) return; done = true;
        hd.removeEventListener('pointermove', mv); hd.removeEventListener('pointerup', end);
        hd.removeEventListener('pointercancel', end); hd.removeEventListener('lostpointercapture', end);
        removeEventListener('blur', end);
        try { hd.releasePointerCapture(e.pointerId); } catch {}
        save();
      };
      const mv = (ev) => {
        if (!(ev.buttons & 1)) return end();                        // 保险：左键其实已经松开了 → 立刻停
        cfg.x = Math.max(0, Math.min(innerWidth - 60, ev.clientX - ox)); cfg.y = Math.max(0, Math.min(innerHeight - 30, ev.clientY - oy)); place();
      };
      hd.addEventListener('pointermove', mv); hd.addEventListener('pointerup', end);
      hd.addEventListener('pointercancel', end); hd.addEventListener('lostpointercapture', end);
      addEventListener('blur', end);                                // 切出窗口也停
      e.preventDefault();                                           // 拖动时不选中文字
    });

    // 面板上的点击/按键不传给游戏
    for (const ev of ['mousedown', 'mouseup', 'click', 'keydown', 'pointerdown', 'wheel']) el.addEventListener(ev, (e) => e.stopPropagation());

    // 快捷键（捕获阶段，比游戏先收到）
    const onKey = (e) => {
      const map = { F6: 'autoJump', F7: 'collapsed', F8: 'autoMove', F9: 'autoPick', F10: 'autoRestart' };
      const k = map[e.code];
      if (!k) return;
      cfg[k] = !cfg[k]; save(); sync(); e.preventDefault();
      if (k === 'autoRestart' && !cfg.autoRestart && state.restartTimer) { clearTimeout(state.restartTimer); state.restartTimer = null; } // 关掉时取消正在等待的下一局
    };
    addEventListener('keydown', onKey, true); keyHandlers.push(onKey);

    // 每 0.3 秒刷新状态栏、当前目标、统计和记录
    every(() => {
      const st = $('pb-st'), run = state.run;
      // 游戏开着弹窗（选道具、升级、商店）或暂停时不会调用每帧函数，所以不能只看“最近有没有帧”：
      // 对局对象还在、没结束，并且（1.5 秒内有帧 / 不是“进行中”状态 / 屏幕上有弹窗）都算在对局中
      const fresh = performance.now() - state.lastFrame < 1500;
      const inRun = !!run && run.state !== 'over' && !run.__pbDisposed && (fresh || run.state !== 'play' || !!document.querySelector('.modal'));
      const busy = inRun && !fresh;              // 对局中但游戏停着（选择中 / 暂停）
      st.textContent = state.restartTimer ? '准备下一局…' : inRun ? state.reason + (busy ? '（选择中）' : '') : '不在对局中';
      st.className = 'st ' + ((inRun && state.allowed) || state.restartTimer ? 'on' : 'off');
      $('pb-tg').textContent = inRun && state.allowed && state.target ? '正在去拿：' + cn(state.target) : '';
      const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
      const left = run && !run.endless && !run.tower && !run.expedition ? fmt(Math.max(0, 600 - (run.stageTime || 0))) : '-';
      const cell = (k, v) => `<div><span>${k}</span><b>${v}</b></div>`;
      $('pb-stats').innerHTML =
        cell('本局时间', run ? fmt(run.time || 0) : '-') + cell('区域剩余', left) +
        cell('等级', run?.player?.level ?? '-') + cell('金钱', run ? Math.floor(run.gold || 0) : '-') +
        cell('击杀', run?.stats?.kills ?? '-') + cell('已刷局数', state.runsDone) + cell('累计击杀', state.totalKills);
      $('pb-log').textContent = state.log.join('\n');
    }, 300);
  }

  function stop() {                              // 停掉这个版本：清定时器、热键、面板（热更新用）
    timers.forEach(clearInterval); keyHandlers.forEach((h) => removeEventListener('keydown', h, true));
    if (state.restartTimer) clearTimeout(state.restartTimer);
    document.getElementById('pb-bot')?.remove();
  }
  window.__pbBot = { frame, levelUp, itemChoice, blessing, cfg, state, stop }; // 给启动器的条件断点调用
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', panel); else panel(); // 页面加载完再画面板
})();
