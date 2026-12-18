// PokéBonk bot script (page-side). Injected into the game page by launcher.mjs.
// Runs only in offline / unranked solo runs; automatically pauses in ranked, co-op, or duel matches (cannot be disabled).
(() => {                                         // IIFE: keep all variables in a private scope without polluting the game
  if (window.__pbBot && !window.__pbReload) return; // Skip if already injected (e.g. page reload or repeated launcher run)
  const isHotReload = !!(window.__pbReload && window.__pbBot);
  const prevReloadCfg = isHotReload ? window.__pbBot.cfg : null;
  const prevReloadState = isHotReload ? window.__pbBot.state : null;
  if (window.__pbBot?.stop) window.__pbBot.stop(); // Hot-reload (when window.__pbReload = true): stop previous instance first
  window.__pbReload = false;
  const timers = [], keyHandlers = [];          // Timers and hotkey listeners created by this instance; cleared in stop()
  const every = (f, ms) => timers.push(setInterval(f, ms));

  // ==================== Settings ====================
  const SETTINGS_KEY = 'pbBot.settings.v4';      // localStorage key for persisted settings
  const RUN_HIST_KEY = 'pbBot.runHistory.v1';    // localStorage key for rolling run history & Dust/hr telemetry
  const defaults = {                             // Default values for all toggles and parameters
    autoMove: true,       // Auto-movement (master toggle for looting and dodging)
    smoothMove: true,     // Anti-zigzag direction smoothing & forward-momentum sweep through dense coins/XP (instant bypass for hazards/flee/escape)
    autoDodge: true,      // Auto-dash (Shift) to escape when surrounded
    autoJump: true,       // Auto-jump (Space) to avoid getting stuck on ledges/walls
    autoMultiJump: true,  // Use Air Balloon / extra mid-air jumps (jumpsLeft > 0) while traveling, dodging, or climbing
    autoGlide: true,      // Hold Space to glide while airborne with Flying/floating Pokémon (e.g. Charizard) or Air Balloon
    smartTerrain: true,   // Exact engine terrain routing: read terrain.arenaR, walkClear/heightAt cliff lookahead, avoid lava (non-Fire), avoid/jump deep water (non-Water) & surf water (+35% on Water types)
    smartClimb: true,     // Let Fighting/Bug/Ghost/Floating Pokémon climb vertical cliffs instead of sidestepping away
    iceSkate: true,       // Preserve +50% ice-skating momentum (skateT) by avoiding sharp turns on ice (slip > 0.5)
    focusLock: true,      // Lock run.lockTarget onto active Boss, Shiny, Treasure, or Elite so you & all allies focus-fire priority targets
    itemSlideTech: true,  // Use Shed Shell i-frame slides on imminent AoEs, Mach Bike ramming slides through crowds, Iron Ball quake landings, and high-altitude Dive-Slam
    megaAggro: true,      // Relax crowd repulsion while Mega/Max Form (run.forms.on) grants crowd-push immunity
    autoOrbs: true,       // Auto-use consumable Orbs (KeyB): Light immediately, Heal <65% HP, Magnet on high XP/post-boss, Blast/Sleep/Stun on crowds/Boss
    autoReleaseLevels: true, // Auto-release held level-ups (KeyL) when PokéBonk's "Hold level-ups" is on before Boss/Portal or at 3+ stacked levels
    smartCollapse: true,  // Exit Portal Camp / Overtime automatically using PokéBonk's exact Final Swarm collapseIn() countdown & tideHealK() heal-throttle
    bossGimmicks: true,   // Play Boss arena weak-point gimmicks (e.g. lure Charizard over steam vents, hold high-ground mesa against Groudon quakes)
    shrineBossEvade: true, // Evade Shrine/Legendary Boss special shapes: safe Calm Bubbles, multi-arm rotating sweeps, flame cones, expanding shockwave jumps, pools/twisters & wall-safe giant circles
    exploreMap: false,    // Systematically explore all 25 sectors of the map in every zone before leaving
    exploreAfterClear: false, // Start exploring the remaining map after the active enemies in the zone are cleared
    mapClickGoal: true,   // Clicking/tapping a marker or point on the expanded map or Map Radar overrides Goal #1 until done (all platforms)
    camFollowWalk: false, // Google-Maps-style camera lock: smoothly rotate camera to look in the current walking direction (toggled via bottom-right compass)
    noExploreSanctuary: true, // Skip map exploration while inside Sanctuary (Stage 4)
    secondaryGoal: true,  // Secondary priority goal: loot/open safe items during fleeing, portal camping, Ult retreat, & on the way to main goals
    secGoalBoss: false,   // Allow safe secondary goals (nearby chests/heals/high-value pickups around your kiting ring) during active Boss fights
    dodgeHazards: true,   // Dodge enemy projectiles & boss AoE telegraph circles
    safeDash: true,       // Verify clear dash vector (away from boss/walls) & adapt combat/boss kiting distance
    goldReserve: true,    // Hold gold for unvisited Meowth Shop / Caged Pokémon before spending on paid Poké Balls
    smartMagnet: true,    // Hold ground Magnets until XP orb count is high, post-boss, or pre-exit sweep
    smartMagnetMinXp: 150, // Minimum ground XP orbs to trigger a held Magnet early (0 = hold strictly until late zone / post-boss)
    smartReroll: true,    // Spend spare rerolls/banishes for matched Build Plans & urgent Lv 8 fusions
    retrySwitchAfter: 10, // If clicking the same modal option N times in a row changes nothing, switch to the next option
    autoPivotChallenge: true, // Auto-pivot mid-run to next unmet challenge as soon as current focused challenge is met
    adaptiveTempo: true,  // Live Run Tempo: dynamically adapts Boss Seals, Rift affixes, risky altars, kiting & sustain to run strength
    jumpMode: 'always',   // always = jump continuously | bonk = Megabonk B-hop & Slide-Jump tech | bonk_noglide = Bonk tech without Space-hold gliding | combat = travel/flee/stuck | stuck = only when stuck
    autoUlt: true,        // Auto-cast Ultimate (R): hold until enough enemies are nearby
    bossRiftUltSpam: true, // Spam Ultimate (R) immediately whenever ready during Boss & Rift fights (ignores ultMin)
    autoForm: true,       // Auto-cast Mega Evolution / Forma Máxima (F) when charged
    oneMegaPerZone: false, // Restrict Mega Evolution / Forma Máxima (F) to at most once per zone/stage
    formMode: 'smart',    // smart (Boss + End/Swarm/Rift/Low HP) | boss (Boss only) | always (Whenever ready)
    bossBurstAlign: true, // Hold Ult (R) & Mega Form (F) when Boss summon is imminent for a synchronized opening burst
    megaMinStage: 1,      // Minimum Boss stage/level to trigger Mega Form burst (1 = Stage 1+, 2 = Stage 2+, 3 = Stage 3+/Sanctuary, 4 = Sanctuary/OT)
    rifts: true,          // Rift automation (2026-12-03): open tear / fused rift at 3 incense / walk to entrance and press E
    saveIncense3: true,   // Save up to 3 incense before opening a Fused Rift (instead of spending at 1-2 incense)
    ultMin: 12,           // Minimum enemies within 10m required to cast Ultimate
    iaBoost: 2,           // Global weight multiplier for map interactables (higher = prefer interactables over stray coins/XP)
    clearMob: true,       // Prioritize clearing crowds when surrounded by many enemies (orbit outer edge)
    clearMin: 30,         // Minimum enemies within 15m to count as a crowd
    restartOnCatch: false, // Auto-restart the run after catching a Pokémon with a Poké Ball
    ultDive: true,        // When Ultimate is ready, dive into the densest enemy cluster, cast, then retreat
    hunt: true,           // Actively hunt high-value Pokémon: capture targets, shinies, treasure, elites, bosses
    huntRoaming: true,    // Immediately chase & intercept roaming/fleeing Legendary/event Pokémon (zero hardcoding)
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
    planWeight: '1',      // How many rarity tiers Build Plan can overcome: '0' (tie-break) | '1' (1 tier, default) | '2' | '3' | 'always'
    stageDrafting: true,  // Stage-aware card drafting curve (Econ early -> DPS & Survival late)
    protectPlanSlots: true, // Protect open attack slots for Build Plan moves once >=2 moves are equipped
    prioStats: [],        // Custom priority stats (e.g. ['luck', 'xpGain']): boosted on level-up, items, blessings, and shop
    allowCurse: false,    // Allow difficulty/curse/enemy-count stats without applying the -2000 penalty
    autoReroll: true,     // Auto-reroll when all 3 level-up cards are junk
    keepReroll: 0,        // Number of rerolls to keep in reserve
    autoBanish: true,     // Auto-banish recurring junk cards
    keepBanish: 1,        // Number of banishes to keep in reserve
    flee: true,           // Survival protection: drop everything at low HP, flee + look for healing
    fleeHp: 30,           // HP percentage threshold to start fleeing
    runGameMode: 'classic', // Classic vs Survival (Endless) mode selection on Choose Map
    endlessPactMode: 'smart', // Survival 5-min Milestone Pact choice: smart | greedy | safe | skip | manual
    endlessApocSafe: true, // Widen kiting & disable full-HP hazard ignore during Cataclysm / Apocalypse in Survival
    endlessRiftPrio: true, // Prioritize sealing Rifts in Survival before they overflow and buff the horde
    emergencyBurn: true,  // Critical low-HP panic save (<25% HP): fire Ult (R), Mega (F), or Orb (B) immediately before dying
    reactionDraft: true,  // Boost newMove level-up offers that complete an elemental reaction pair (Water+Electric/Ice, Fire+Grass/Poison/Ice)
    watchdog: true,       // AFK watchdog: auto-restart run if stuck or modal won't close
    watchMin: 2,          // Minutes stuck before triggering watchdog restart
    getMeta: true,        // Meta resources (Bonk tokens, quest leads)
    getMons: true,        // Pokémon: catch weakened wild Pokémon
    freeCage: true,       // Pokémon: pay to free caged Pokémon (when gold is sufficient)
    getLoot: true,        // Ground pickups: coins, XP, items, TMs
    xpClusters: true,     // Vacuum dense ground XP clusters (4+ orbs) before stray single orbs
    xpDensityField: true, // Smooth forward-biased density-field steering for coins & XP (prevents circular tail-chasing)
    xpDensityRadius: 18,  // Density field sampling radius (m) for coins & XP (8..35)
    secGoalConeDeg: 65,   // Forward cone half-angle (degrees) for secondary goals so the bot never turns around (25..120)
    openFree: true,       // Free Poké Balls / Great Balls
    openPaid: true,       // Paid Poké Balls (when gold is sufficient; lower priority than free)
    useMisc: true,        // Other safe interactables: Magnemite, berries, rocks, Snorlax, altars, challenge altars
    risky: true,          // Risky interactables: cursed altar/ball, Rhydon (higher difficulty for rewards)
    maxRhydon: false,     // When interacting with Rhydon, keep activating until all 3 roars are maxed (unless boss is already awake)
    usePurpleAltars: false, // Purple (Epic) / Golden / Gengar altars (high difficulty, high reward)
    useNpc: true,         // All other NPCs: shop, Ditto, Hypno, Porygon, fossil, dojo, nest, Bill (simple modal handling)
    shopMultiBuy: true,   // Buy multiple affordable items per Meowth Shop visit (skips blocked curse items)
    shopQualityFloor: true, // Skip low-tier Common/Uncommon Meowth Shop filler early when gold < 600
    shopBuyAll: true,     // Click Meowth Shop's "Buy all" button when affordable
    shopRestock: true,    // Click Meowth Shop's "Restock" button to keep spending surplus gold
    shopMaxRestocks: 3,   // Max Restocks per Meowth Shop visit (0 = unlimited until out of gold)
    slotsMode: 'off',     // Slot machine (Casino Rocket): off | single | x10 | max (all-in)
    bossAt3: true,        // Auto-summon stage boss when remaining time reaches bossAtMin
    bossAtMin: 4,         // Minutes remaining in zone when boss summoning begins (10 = immediately, 4 = default)
    bossSeals: 3,         // Number of Challenge Seals to awaken boss with (0, 1, 2, or 3)
    autoAdjustStreak: 3,  // Auto-adjust difficulty / boss seals after N consecutive same results (0 = off, default 3)
    fuseBeforeLeave: true, // Legacy toggle synced with fuseUrgency !== 'off'
    fuseUrgency: 'linear', // Zone fusion urgency curve: off | linear | late | early | endOnly | always
    billRushMode: 'allMaxed', // Separate urgent-to-Bill trigger: off | allMaxed | fullSlots | anyReady
    allowMissingNoSoftlock: true, // Allow fusing into MissingNo. at Bill's Machine ONLY when softlocked (max attacks + no valid fusion left)
    dittoMode: 'smart',   // Ditto copy priority: smart | plan | rarity | damage | econ | survival | skip | manual
    dittoHold: true,      // Hold Ditto early until you have a strong/planned item (or >=4 items / pre-exit sweep)
    startMaxRevive: false, // Player starts runs with a Max Revive -> visit Ditto right away to duplicate it
    fossilMode: 'smart',  // Fossil (Aerodactyl) choice: smart | option1 | option2 | skip
    dojoMode: 'smart',    // Dojo / Porygon / Nest choice: smart | safe | risky
    hypnoMode: 'smart',   // Hypno (forget move): smart (Plan & MissingNo. softlock) | skip (never visit) | manual (open & wait)
    psyduckMode: 'auto',  // Psyduck NPC: auto (Heal if HP < 75%, else Calm down) | calm (#1) | heal (#2) | skip (#3 / ignore) | manual
    riftAffixMode: 'smart', // Rift Card affix choice: smart (Goal & Safe) | stars (Highest Stars) | safe (Safest)
    replaceShinyAlly: true, // Still throw Friend Ball at Shiny Alphas when team is full & replace weakest non-shiny ally
    radarOpen: true,      // Collapsible Live Mini-Radar inside Live Run Details
    buildGuideOpen: true, // Live Build-Guided View inside #pb-bot showing best next moves & fusion combos
    goalHudOpen: true,    // Collapsible Active Challenge Visualization inside #pb-bot
    liveDetailsOpen: true, // Toggleable Live Run Details drawer (button next to Collapse/Expand in #pb-bot header)
    moveHudOpen: false,    // Toggleable Live Movement Indicators card (🏃 button next to 📊 in #pb-bot header)
    analyticsOpen: false,  // Main-Menu-only bottom-right Run Analytics & Time Attack Split Tracker expanded state
    userMuted: false,      // Manual game audio mute toggle (🔇 / 🔊 button in #pb-bot header; persists across reloads)
    lowBatteryStop: true,  // Android APK: auto-stop background Auto-Run below 15% battery when unplugged
    mobileView: !!(typeof window !== 'undefined' && (window.__pbAndroid?.isMobileView?.() || (window.matchMedia?.('(pointer: coarse)')?.matches && window.innerWidth <= 960))), // Touch-friendly Mobile View for #pb-bot & #pb-league (📱 button in header)
    portal: true,         // Enter portal once available
    stayAtPortal: false,  // Stay in the map as long as possible: camp at portal after clearing until HP <= portalLeaveHp%
    sanctuaryStayAtPortal: false, // Sanctuary-only portal camping, independent of global Stay at portal
    campCollectDrops: true, // Collect nearby boss drops & chests right before starting Portal Camp
    campNoDmgExpand: true, // Gradually expand Portal Camp leash up to portalCampLeash while taking no damage (resets on hit)
    campReturnOnDamage: true, // Return to the portal briefly after taking damage while Portal Camping
    portalLeaveHp: 40,    // HP % threshold to stop camping and immediately enter the portal
    portalCampLeash: 11,  // Max distance (m) from portal for secondary goals while Portal Camping (0 = strict hug, 0..400, >=300 = full map)
    sanctuaryStrictCamp: false, // In Sanctuary, ignore portalCampLeash / expansion and stay strictly at normal portal camping
    sanctuaryCampCircle: false, // In Sanctuary Portal Camp, run in a smooth continuous circle around the portal to kite Overtime swarms
    portalCampCircle: false, // Portal Camp on ANY map: run in a smooth circle around the portal (radius follows the no-damage leash expansion)
    relicTakeNone: true,  // Rift relic swap: press "Take none" instead of replacing an owned relic when the swap would be a downgrade
    campUltSpam: false,   // While Portal Camping with enemies within 30m: fire Ult (R) the moment it is ready and keep R held
    campMegaSpam: false,  // While Portal Camping with enemies within 30m: fire Mega / Max Form (F) the moment it is ready and keep F held
    enterOvertime: false, // Enter Overtime after Sanctuary boss instead of leaving/ending the run
    overtimeTierMode: 'soft', // Overtime tier selection order: soft (softest first) | hard (hardest first)
    overtimeMaxMin: 0,    // Auto-exit Overtime via Sanctuary portal after N minutes (0 = stay until low HP)
    zoneChoiceMode: 'smart', // Between-zones selection: smart | shiny | fast | farm | safe | risky | manual
    zonePreferShiny: true, // Strongly prioritize any next-zone card mentioning Shiny / ✨
    speedrunDelays: {},   // Per-map|diff adaptive Boss summon wait (sec) for Speedrun mode: starts 0s, bumps up on fails, nudges down on wins
    speedrunPickMode: 'auto', // Speedrun Pokémon mode: auto (Top #1) | random | cycle | specific (any unlocked) | keep
    speedrunPickMon: '',  // Specific Pokémon name when speedrunPickMode === 'specific'
    speedrunCycleIdx: 0,  // Rolling index when speedrunPickMode === 'cycle'
    speedrunDiff: 'auto', // Speedrun difficulty override: auto (use global Diff) | normal | hard | nightmare | current
    speedrunTargetGrade: 'champion', // Speedrun Auto-Run target grade: 'any' | 'bronze' | 'silver' | 'gold' | 'champion'
    speedrunWaitMode: 'auto', // Speedrun Boss summon wait: 'auto' (math budget + adaptive) | '0' | '45' | '90' | '120'
    speedrunUseBillNear: true, // In Speedrun: use Bill's Fusion Machine if two Lv 8+ moves are ready and Bill is within speedrunBillDist
    speedrunBillDist: 28, // Max distance (m) to detour to Bill's Machine during Speedrun (8..120)
    speedrunZeroSeals: true, // In Speedrun: awaken Boss with 0 Challenge Seals for fastest kills
    speedrunSkipAltars: true, // In Speedrun: skip stand-to-charge Altars / Temples (too slow)
    speedrunBossDrops: true, // In Speedrun: fast high-value-only loot sweep around Boss / Portal before leaving
    speedrunSkipHunts: true, // In Speedrun: skip Alpha / Treasure / Elite side hunts (still fights Boss & Shinies)
    speedrunInstantS23: false, // In Speedrun: summon Stage 2 & 3 Bosses immediately at 0s (only wait on Stage 1)
    speedrunSkipPaidBalls: false, // In Speedrun: skip paid Poké Balls (free Great Balls only)
    speedrunSkipNpcs: false, // In Speedrun: skip Snorlax / Porygon / Nest / Psyduck / Rocks for pure Boss-rush
    speedrunUseDittoNear: false, // In Speedrun: also visit nearby Ditto (within Bill detour range) even without Max Revive
    tryUnknown: true,     // Future-proof: automatically approach & try newly added / unrecognized map interactables (E or stand-to-charge), skipping safely if unresponsive
    hpScaledEvasion: true, // Scale mob & projectile evasion down at high HP and the longer you stay untouched at full HP (snaps back on hit)
    ignoreDangerFullHp: true, // Completely ignore projectiles & hazard AoEs while at full HP (snaps back on hit)
    relaxEvasiveFullHp: true, // Tone down evasive dashes & extra repulsion after staying at full HP for >= 8s
    autoRestart: false,   // Auto-start next run after run ends
    autoDifficulty: true, // Legacy toggle synced with runDifficulty
    runDifficulty: 'highest', // Auto-Run / Auto-Start difficulty: highest | normal | hard | nightmare | current
    runMapMode: 'auto',   // Auto-Run / Auto-Start map mode: auto | random | cycle | specific | keep
    runMapName: '',       // Specific map name when runMapMode === 'specific'
    runMapCycleIdx: 0,    // Round-robin map index for runMapMode === 'cycle'
    runPickMode: 'auto',  // Auto-Run Pokémon pick mode when multiple equal challenge Pokémon exist: auto | random | cycle | specific | keep
    runPickMon: '',       // Specific Pokémon name when runPickMode === 'specific'
    runPickCycleIdx: 0,   // Round-robin index for runPickMode === 'cycle'
    runOptsOpen: true,    // Whether the collapsible Run section in Planner is expanded
    restartDelay: 3,      // Seconds to wait before auto-restarting
    maxRuns: 0,           // Max auto-runs (0 = unlimited)
    collapsed: false,     // Whether panel is collapsed
    secClosed: {},        // Persisted collapsed state per UI section title
    leagueOpen: false,    // Whether the separate menu-only League Planner dropdown is expanded
    leagueTab: 'league', // Active top tab: league | dust | builds | lab
    leagueView: 'roadmap', // Active sub-view in League tab: roadmap | recommend | byMon | doable | catches | blocked
    leagueDetail: false,  // false = Summary view, true = Full Detail view across all League lists
    leagueDustCombo: true, // Optional: cross-score League & Dust runs for double-dipping synergy
    autoRotateStuck: true, // Optional: auto-rotate Auto-Run to #2 Alt after 3 zero-progress runs
    autoWanted: true,     // Optional: auto-click "Look for it" (Wanted Pokémon) in League before Catch/Shiny Auto-Runs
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
    autoPlanStacked: true, // Prioritize multi-challenge stacked runs (2+ goals in 1 run) during Auto-Run
    autoLimitMode: 'inf', // Auto-Run session limit: inf (until challenge/queue/goal done) | runs | time | wins | losses
    autoLimitRuns: 10,    // Max runs when autoLimitMode === 'runs'
    autoLimitHours: 1,    // Max hours when autoLimitMode === 'time'
    autoLimitMins: 0,     // Max minutes when autoLimitMode === 'time'
    autoLimitWins: 5,     // Target victories when autoLimitMode === 'wins'
    autoLimitLosses: 3,   // Max consecutive losses safety guard when autoLimitMode === 'losses'
    autoClaimAch: true,   // Auto-claim completed achievements (on Achievements screen & between Auto-Runs)
    autoLab: false,       // Optional: auto-buy Lab upgrades between Auto-Runs
    labMode: 'build_roi', // Lab buy strategy: build_only | build_roi | roi | cheapest
    targetBuild: '',      // Legacy/fallback Build Plan key
    targetBuildMon: '',   // Selected Pokémon key for Complete Build mode ('' = Auto: active/Auto-Run Pokémon)
    targetBuildPlan: '',  // Selected Plan key within that Pokémon ('' = Use Pokémon's in-game Selected Plan)
    architectOpen: true,  // Expand Auto-Build Architect inside Planner Builds tab
    architectArchetype: 'balanced', // Auto-Build Architect goal: speedrun | survival | balanced | reaction | farm
    architectMap: '',     // Optional target map key for type-advantage scoring in Auto-Build Architect
    architectBuild: null, // Active Architect Blueprint object (overrides in-run Build Plan when set for matching Pokémon)
    autoArchitect: true,  // Auto-generate an Architect Blueprint in-run if the current Pokémon has no scanned Build Plan
    x: null, y: null,     // Saved panel position after dragging
    leagueX: null, leagueY: null, // Saved position of the separate League Planner dropdown
    notifEnabled: true,   // Show movable decision notifications for picks & choices (not movement goals)
    notifGoalPermanent: true, // Pin a permanent live Goals card at the top of the notification stack during runs
    storeDecisions: true, // Store structured decision history for the run & JSON backup exports
    autoExportOnChange: false, // Automatically overwrite backups/pokebonk-bot-latest.json whenever settings, planner cache, or run history change (via launcher.mjs)
    logGoals: false,      // Log planned 1st & 2nd movement goals into the run log (off by default)
    notifDuration: 4,     // Seconds each decision notification stays visible (1..20)
    notifMax: 4,          // Max simultaneous decision notifications shown (1..12)
    notifStack: 'down',   // Stack direction: down | up | right | left
    notifAnchor: 'top-center', // Anchor / orientation: top-left | top-center | top-right | bottom-left | bottom-center | bottom-right
    notifX: null, notifY: null, // Custom dragged position for the movable notification stack (null = use notifAnchor)
    uiTheme: 'game',      // UI style theme: classic | game | midnight | bright
    uiPrimary: 'auto',    // UI primary surface color preset: auto (follow theme) | indigo | slate | obsidian | navy | forest | crimson | light
    uiAccent: 'gold',     // UI accent preset: blue | gold | emerald | violet | crimson | cyan | amber | pink
    uiOpacity: 95,        // Panel background opacity % (60..100)
    uiCompact: false,     // Compact spacing & denser layout across Bot & Planner panels
  };
  let cfg = { ...defaults };                     // Active config initialized from defaults
  try {
    const savedCfg = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}');
    Object.assign(cfg, savedCfg);
    if (!savedCfg.runDifficulty && savedCfg.autoDifficulty === false) cfg.runDifficulty = 'current';
    if (!savedCfg.fuseUrgency && savedCfg.fuseBeforeLeave === false) cfg.fuseUrgency = 'off';
    cfg.fuseBeforeLeave = cfg.fuseUrgency !== 'off';
  } catch {} // Load saved settings over defaults
  if (isHotReload && prevReloadCfg) {
    // Hot-reload: preserve active Auto-Run & Auto-Restart seamlessly instead of aborting mid-session!
    cfg.autoPlan = prevReloadCfg.autoPlan || null;
    cfg.autoPlanStacked = !!prevReloadCfg.autoPlanStacked;
    cfg.autoRestart = !!prevReloadCfg.autoRestart;
  } else {
    cfg.autoPlan = null;                           // Must be explicitly reactivated on cold startup (never auto-launches or auto-scans on launch)
    cfg.autoPlanStacked = false;                   // Must be explicitly reactivated on cold startup
    cfg.autoRestart = false;                       // Must be explicitly reactivated on cold startup
  }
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
    subTarget: '',             // Current secondary goal label (shown alongside primary target in panel)
    subPos: null,              // World coordinates { x, z } of active secondary goal (for Live Mini-Radar)
    primaryPos: null,          // World coordinates { x, z } of overarching primary goal (for Live Mini-Radar)
    nextTarget: '',            // Runner-up planned goal label (shown when no corridor 2nd goal is active)
    nextPos: null,             // World coordinates { x, z } of runner-up planned goal
    lastLoggedGoalSig: '',     // Dedup signature for optional goal logging (cfg.logGoals)
    lastLoggedPrimary: '',     // Last logged primary goal label
    lastLoggedGoalAt: 0,       // Last timestamp a planned goal was logged
    runTempo: { tier: 'steady', score: 0, fleeAt: [] }, // Live run strength/tempo score (snowballing | steady | struggling)
    stageMemory: { stage: -1, berries: [], magnets: [], route: [] }, // Shared per-stage spatial memory & multi-hop pre-exit route
    activeGoldTarget: 0,       // Live unmet Gold challenge threshold (auto-released once met)
    autoPivotedIds: new Set(), // Challenges already auto-pivoted this run
    historyWeakRun: false,     // True if Run History shows repeated early deaths (<3m) on this (Pokémon, Map)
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
    holdShift: false,          // Whether the bot is holding ShiftLeft (for Bonk downhill/momentum slide); only releases its own hold
    actualRunDiff: '',         // Actual difficulty selected for the active/last run (normal | hard | nightmare)
    diagnosedRunRef: null,     // Guard so each finished run is diagnosed exactly once
    outcomeDiag: { streakKind: null, count: 0, causes: [], lastOutcome: '', lastCause: '', lastAction: '' }, // Consecutive Win/Loss diagnosis & adaptive knob adjustment
    menuStuck: { sig: '', since: 0, recoveries: 0 }, // Menu Stuck Recovery watchdog state for AFK Auto-Run
    log: [],                   // Complete action log for the current run (newest first, up to 2000 entries)
    runDecisions: [],          // Structured pick/choice decisions recorded during the current run (when cfg.storeDecisions is ON)
    archivedRuns: [],          // Last 5 completed runs' full logs & stored decisions (included in JSON export)
    bossBurstHeld: false,      // Live flag: holding Ult / Mega for imminent Boss burst (shown in Action HUD)
    autoPlanPinSig: '',        // Optional pinned stacked timeline signature to run first during Stacked Auto-Run
    wasHotReload: isHotReload, // True when this instance was created via launcher hot-reload
  };
  if (isHotReload && prevReloadState) {
    // Carry over live map exploration, stage memory, portal/overtime state, active Auto-Run target, and logs across hot-reload!
    const carryKeys = [
      'exploredCells', 'exploredStage', 'stageMemory', 'visited', 'altarBan', 'unknownBan', 'unknownTry',
      'seenMapEvents', 'seenUnknown', 'billVisitedSig', 'run', 'actualRunMap', 'actualRunDiff', 'runStarterSpecies',
      'lastKnownStardust', 'overtimeStarted', 'overtimeStartAt', 'fullHpSince', 'portalCamp', 'portalEscape', 'campNoDmgSince', 'campDropsDoneStage',
      'clearedAt', 'autoPivotedIds', 'runTempo', 'activeGoldTarget', 'historyWeakRun', 'diagnosedRunRef',
      'outcomeDiag', 'lastRunSummary', 'lastRunStats', 'lastBuild', 'autoPlanTarget', 'autoPlanPinSig',
      'autoPlanRecomputed', 'autoPickedStarter', 'autoPickedMap', 'autoPickedPlan', 'wantedVerifiedKey',
      'userToggledStay', 'lastRandomPickMon', 'lastSpeedrunMon', 'mapRegions', 'preRunWantedPending',
      'preRunWantedForce', 'postRunClaimPending', 'log', 'runDecisions', 'archivedRuns',
    ];
    for (const k of carryKeys) {
      if (prevReloadState[k] !== undefined) state[k] = prevReloadState[k];
    }
  }
  const MAX_RUN_LOG = 2000;
  const log = (msg) => {
    const line = new Date().toLocaleTimeString() + ' ' + msg;
    state.log.unshift(line);
    if (state.log.length > MAX_RUN_LOG) state.log.length = MAX_RUN_LOG;
  }; // Complete per-run action log (never truncated to 6 lines!)

  // Dispatch a synthetic key tap asynchronously so it enters input.pressed before the next frame's update loop
  // (also adds to input.pressed immediately if provided, covering handlers that run later in the same frame).
  function tapKey(input, key, code, keyCode) {
    if (code !== 'Escape' && performance.now() - (state.userPausedAt || 0) < 1600) return;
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

  // ==================== Auto-Scan Audio Mute (silences rapid UI clicks/cries during scans, restores immediately after) ====================
  if (typeof window !== 'undefined' && !window.__pbAudioHookedV2) {
    window.__pbAudioHookedV2 = true;
    window.__pbAudioCtxs = window.__pbAudioCtxs || new Set();
    window.__pbSuspendedCtxs = window.__pbSuspendedCtxs || new Set();
    window.__pbScanMuted = false;
    const suspendIfMuted = (ctx) => {
      if (!ctx) return;
      try { window.__pbAudioCtxs.add(ctx); } catch {}
      if (window.__pbScanMuted && ctx.state === 'running' && typeof ctx.suspend === 'function') {
        try { window.__pbSuspendedCtxs.add(ctx); ctx.suspend().catch(() => {}); } catch {}
      }
    };
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC && AC.prototype) {
      const origResume = window.__pbOrigAudioResume || AC.prototype.resume;
      window.__pbOrigAudioResume = origResume;
      if (typeof origResume === 'function') {
        AC.prototype.resume = function (...a) {
          try { window.__pbAudioCtxs.add(this); } catch {}
          if (window.__pbScanMuted) return Promise.resolve();
          return origResume.apply(this, a);
        };
      }
      const AN = window.AudioNode;
      if (AN && AN.prototype && typeof AN.prototype.connect === 'function' && !AN.prototype.connect.__pbWrapped) {
        const origConnect = AN.prototype.connect;
        const wrappedConnect = function (...a) {
          suspendIfMuted(this.context);
          return origConnect.apply(this, a);
        };
        wrappedConnect.__pbWrapped = true;
        AN.prototype.connect = wrappedConnect;
      }
      // Track cries/* fetches started during scan-mute so late-resolving fetches (1-10s after scan ends)
      // still populate PokéBonk's cry cache silently without bursting all at once after unmute!
      if (!window.__pbMutedScanBufs) window.__pbMutedScanBufs = new WeakSet();
      if (typeof window.__pbScanCryFetches !== 'number') window.__pbScanCryFetches = 0;
      if (typeof window.fetch === 'function' && !window.fetch.__pbCryWrapped) {
        const origFetch = window.fetch;
        const wrappedFetch = function (input, init) {
          const url = typeof input === 'string' ? input : (input && typeof input.url === 'string' ? input.url : '');
          const isScanCry = !!window.__pbScanMuted && /(?:^|\/)cries\//i.test(url);
          if (!isScanCry) return origFetch.apply(this, arguments);
          window.__pbScanCryFetches++;
          const p = origFetch.apply(this, arguments);
          const done = () => { setTimeout(() => { window.__pbScanCryFetches = Math.max(0, (window.__pbScanCryFetches || 1) - 1); }, 4000); };
          if (p && typeof p.then === 'function') p.then(done, done);
          else done();
          return p;
        };
        wrappedFetch.__pbCryWrapped = true;
        window.fetch = wrappedFetch;
      }
      if (typeof AC.prototype.decodeAudioData === 'function' && !AC.prototype.decodeAudioData.__pbWrapped) {
        const origDecode = AC.prototype.decodeAudioData;
        const wrappedDecode = function (arrBuf, okCb, errCb) {
          const inScanOrGrace = () => !!window.__pbScanMuted || (window.__pbScanCryFetches || 0) > 0 || (performance.now() - (window.__pbScanEndAt || 0)) < 5000;
          const startedDuringScan = inScanOrGrace();
          const maybeTag = (buf) => {
            if (!buf || !window.__pbMutedScanBufs) return;
            const isShortCry = !(buf.duration > 6); // Never suppress long background music tracks (>6s)
            if (isShortCry && (startedDuringScan || inScanOrGrace())) {
              try { window.__pbMutedScanBufs.add(buf); } catch {}
            }
          };
          const wrapOk = (buf) => {
            maybeTag(buf);
            if (typeof okCb === 'function') okCb(buf);
            return buf;
          };
          const res = origDecode.call(this, arrBuf, okCb ? wrapOk : undefined, errCb);
          if (res && typeof res.then === 'function') {
            return res.then((buf) => { maybeTag(buf); return buf; });
          }
          return res;
        };
        wrappedDecode.__pbWrapped = true;
        AC.prototype.decodeAudioData = wrappedDecode;
      }
      // Block ALL new Web Audio source starts while muted (plus one-shot suppress late scan-era cry buffers)!
      // Also wrap .stop() on the same prototypes so calling node.stop() after a suppressed .start() NEVER throws InvalidStateError!
      for (const Ctor of [window.AudioScheduledSourceNode, window.AudioBufferSourceNode, window.OscillatorNode, window.ConstantSourceNode]) {
        if (Ctor && Ctor.prototype && typeof Ctor.prototype.start === 'function' && !Ctor.prototype.start.__pbWrapped) {
          const origStart = Ctor.prototype.start;
          const wrappedStart = function (...a) {
            suspendIfMuted(this.context);
            if (window.__pbScanMuted) {
              try { this.__pbStartSkipped = true; } catch {}
              return;
            }
            if (this.buffer && window.__pbMutedScanBufs && window.__pbMutedScanBufs.has(this.buffer)) {
              window.__pbMutedScanBufs.delete(this.buffer);
              try { this.__pbStartSkipped = true; } catch {}
              return;
            }
            return origStart.apply(this, a);
          };
          wrappedStart.__pbWrapped = true;
          Ctor.prototype.start = wrappedStart;
        }
        if (Ctor && Ctor.prototype && typeof Ctor.prototype.stop === 'function' && !Ctor.prototype.stop.__pbWrapped) {
          const origStop = Ctor.prototype.stop;
          const wrappedStop = function (...a) {
            if (this.__pbStartSkipped) return;
            try { return origStop.apply(this, a); } catch (e) {
              if (e && (e.name === 'InvalidStateError' || /without calling start/i.test(String(e.message || e)))) return;
              throw e;
            }
          };
          wrappedStop.__pbWrapped = true;
          Ctor.prototype.stop = wrappedStop;
        }
      }
      // Also drop unmounted HTMLAudioElement / <audio> .play() calls while scan-muted so cries never queue up
      const HME = window.HTMLMediaElement;
      if (HME && HME.prototype && typeof HME.prototype.play === 'function' && !HME.prototype.play.__pbWrapped) {
        const origPlay = HME.prototype.play;
        const wrappedPlay = function (...a) {
          if (window.__pbScanMuted) return Promise.resolve();
          return origPlay.apply(this, a);
        };
        wrappedPlay.__pbWrapped = true;
        HME.prototype.play = wrappedPlay;
      }
    }
  }
  const mutedMediaEls = new Set();
  let scanUnmuteTimer = 0;
  const applyScanMute = (want) => {
    if (!!state.scanMuted === want) return;
    state.scanMuted = want;
    try { window.__pbScanMuted = want; if (!want) window.__pbScanEndAt = performance.now(); } catch {}
    const suspSet = (typeof window !== 'undefined' && window.__pbSuspendedCtxs) ? window.__pbSuspendedCtxs : new Set();
    try {
      if (want) {
        if (window.__pbAudioCtxs) {
          for (const ctx of window.__pbAudioCtxs) {
            try {
              if (ctx && ctx.state === 'running' && typeof ctx.suspend === 'function') {
                suspSet.add(ctx);
                ctx.suspend().catch(() => {});
              }
            } catch {}
          }
        }
        if (typeof document !== 'undefined' && typeof document.querySelectorAll === 'function') {
          for (const el of document.querySelectorAll('audio, video')) {
            if (!el.muted) { mutedMediaEls.add(el); el.muted = true; }
          }
        }
      } else {
        const rawResume = window.__pbOrigAudioResume;
        for (const ctx of suspSet) {
          try {
            if (ctx && ctx.state === 'suspended') {
              if (typeof rawResume === 'function') rawResume.call(ctx).catch(() => {});
              else if (typeof ctx.resume === 'function') ctx.resume().catch(() => {});
            }
          } catch {}
        }
        suspSet.clear();
        for (const el of mutedMediaEls) {
          try { el.muted = false; } catch {}
        }
        mutedMediaEls.clear();
      }
    } catch {}
  };
  let scanMuteActive = false;
  state.setScanMute = function setScanMute(on, unmuteDelayMs = 0) {
    scanMuteActive = !!on;
    const want = !!(scanMuteActive || cfg.userMuted);
    if (want) {
      if (scanUnmuteTimer) { clearTimeout(scanUnmuteTimer); scanUnmuteTimer = 0; }
      applyScanMute(true);
      return;
    }
    if (!state.scanMuted) {
      if (scanUnmuteTimer) { clearTimeout(scanUnmuteTimer); scanUnmuteTimer = 0; }
      return;
    }
    if (unmuteDelayMs > 0) {
      if (!scanUnmuteTimer) {
        scanUnmuteTimer = setTimeout(() => {
          scanUnmuteTimer = 0;
          if (!scanMuteActive && !cfg.userMuted) applyScanMute(false);
        }, unmuteDelayMs);
      }
      return;
    }
    if (scanUnmuteTimer) { clearTimeout(scanUnmuteTimer); scanUnmuteTimer = 0; }
    applyScanMute(false);
  };
  state.setUserMute = function setUserMute(on) {
    cfg.userMuted = !!on;
    save();
    if (scanUnmuteTimer) { clearTimeout(scanUnmuteTimer); scanUnmuteTimer = 0; }
    applyScanMute(!!(cfg.userMuted || scanMuteActive));
  };
  if (cfg.userMuted) applyScanMute(true);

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

