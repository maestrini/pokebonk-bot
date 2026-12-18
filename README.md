# PokéBonk Auto-Bot & Autonomous Progression Planner

> 📱 **Playing on Android, iOS, or Browser?** See the **[Mobile & Browser Setup Guide (1-Tap Full-Bot APK & Full-Bot Userscript)](MOBILE.md)**.

An offline/solo AFK farming bot **and** dynamic, menu-only progression planner for **PokéBonk Desktop & Mobile**.

In addition to in-run combat, movement, looting, catching, Rift automation, Casino betting, and card selection, this fork adds a full **5-tab Progression Planner (`🏆 Planner`)** that dynamically scans your live game screens — **The League**, **Maps & Time Attack Grades**, **Achievements & Daily/Weekly Tasks (Stardust)**, **Builds**, and **Lab (Upgrades + Items)** — with zero hardcoded Pokémon, unlock rules, or build lists, and can autonomously plan and launch Classic runs toward your active goal.

> **Offline / Solo only:** The bot automatically pauses in Ranked, Co-op, and Duel modes (built-in and cannot be disabled).

---

## Highlights & Major Additions

### Three Overlay Panels
- **`🏆 Planner` (Menu-Only, toggle with `F1`)**: Visible only in menus / post-run (automatically hides during runs) so your gameplay screen stays unobstructed.
- **`PokéBonk Bot` (Always available, toggle with `F2` / `F7`)**: Real-time combat/farming controls, goal tuning, audio mute (`🔊`/`🔇`), run stats, live log, and a global Stop button whenever an Auto-Run loop is active.
- **`📊 Analytics & Splits` (Main-Menu-Only, bottom-right)**: Collapsible pill showing Win Rate, Runs/hr, Avg Time, Kills/run, 14-run W/L sparkline, **Death Forensics** with actionable tuning advice, and **Time Attack Stage Splits** (Stage 1 / 2 / 3 / Sanctuary / Total vs Map PB).

### 1. One-Click Multi-Screen & Smart Manual Scanning
- **`🔍 Scan All Screens`**: Automatically cycles through all screens in order — **League → Maps & Time Attack Grades (Gen 1/2/3 region tabs & Unown Master Rank) → Dust (Achievements & Daily/Weekly Tasks) → Builds → Lab (Upgrades & Items tabs)** — then returns to the Main Menu and switches back to **`🏆 League`**. Runs only when explicitly triggered (or when starting an Auto-Run with empty data), never on startup, and **automatically mutes game audio** during scans (cleanly restoring it after an 800 ms settle delay so trailing cries never burst).
- **Unified Manual Scans**: Every tab has its own consistent auto-navigating scan button (**`🔍 Scan League`**, **`🔍 Scan Dust & Tasks`**, **`🔍 Scan Maps`**, **`🔍 Scan Active Build`** / **`🔍 Scan All Builds`**, **`🔍 Scan Lab`**) that navigates to the required screen if needed before scanning.
- **2-Click Cache Reset (`↺`)**: Requires a confirmation click (`Clear?`) so you never accidentally wipe scanned data.

### 2. `🏆 League` Tab — Criteria-Aware Roadmap & PokéAPI Resolver
- **3 Clean Goal Modes**: **`🏆 100% League`**, **`✨ All Shinies`**, and **`🎯 Custom`** (with Pokémon & `Shiny <Pokémon>` autocomplete plus freeform goals like `Heal 7000` or `Rocky Desert Hard`), with pinnable quick-switch targets (`+Pin`).
- **PokéAPI `"???"` Resolution**: Locked `"???"` League tiles that expose a National Dex number (from text `#N`, attributes, or sprite filenames) are automatically resolved to their real Pokémon names via a single cached PokéAPI species fetch (`localStorage`, 30-day TTL).
- **Multi-Challenge Extraction, Full Kit-Text Starter Matching & Cross-Matching**: Extracts all sibling challenge cards per Pokémon (`mon.challenges[]` with per-challenge progress & completion), enforces regional member counts (`Have N Johto/Hoenn members`), multi-Pokémon prerequisites, and Survival-only blockers (auto-healing stale `eligible` flags and `k`-suffixed counters), parses every unlocked Pokémon's actual **Class Passive, Ultimate, 4 Moves, and Evolution capability** from cached kit text so status/reaction/heal/dodge/evolve challenges pick exact kit-verified starters (and biases in-run card/move drafting toward the active challenge's status or missing reaction half, e.g. drafting Electric attacks on a Wet starter for `Electrocuted`), and supports **region-aware map selection** across Gen 1 Kanto / Gen 2 Johto / Gen 3 Hoenn tabs.
- **Habitat-Aware Catch & Shiny Routing + Optional Auto-Wanted (`🏷 Auto-Wanted`)**: Captures `WHERE ITS LINE LIVES` habitat maps and green `"Ready! 100%"` catchable states, automatically picks the highest-overlap map for both **Ready-to-Catch** (`catchMaps`) and **Missing Shinies** (`shinyMaps` in `All Shinies` / `Shiny <Pokémon>`), offers 1-click **`🏷 Look for it`** and **`✨ <Map>`** buttons in **Catch/Shiny**, and optionally auto-marks the Wanted target before Catch/Shiny Auto-Runs.
- **Optional League ↔ Dust Double-Dipping (`🔗 Dust Combo`)**: Toggleable cross-scoring that boosts League runs which also advance compatible Stardust achievements (and Dust runs that also advance League unlocks), with direct `🔧` jump buttons to open a Pokémon's Build Plan.
- **Fast Event-Driven Scanning & Instant Tab Switching**: Uses a live `MutationObserver` to advance immediately as each detail panel settles, pre-compiled regex indexing + memoized analysis for zero-lag tab switches, live `PROGRESS X/Y` HUD verification, and throttled async `requestAnimationFrame` full-UI updates while scanning.
- **Visual Roadmap & Top 3 Choices**: Shows a Goal Progress Banner, **Top 3 distinct `Play: <Pokémon>` choices** (grouped strictly by Play Pokémon; Auto-Run always runs `#1`), and a full connected **Progression Timeline** of all following choices.
- **`📋 Summary` / `🔎 Full Detail` Toggle**: Switch all League lists (**Roadmap**, **Best Runs**, **By Pokémon**, **Doable**, **Catch/Shiny**, **Blocked**) between compact summaries and full breakdowns showing every separated criterion, cross-matched synergies, build teacher demand, Dex `#`, types, progress, and blockers.

### 3. `⭐ Dust` Tab — Stardust Grind, Daily/Weekly Tasks, Mutable Achievements & Auto-Claim
- **Grind Focus Strategies**: Choose between **`Best Value`**, **`Most Dust`**, **`Almost Done`**, and **`Best Partner Combo`**, plus **`Skip One-Run`** and **`Doable Only`** filters.
- **Daily & Weekly Tasks (`📋 Tasks` & `📋 Auto-Run Tasks`)**: Scans Daily & Weekly Tasks (and Prize of the Day/Week, strictly ignoring `Change` reroll buttons), adds a **`📋 Tasks (N)`** filter view, and includes a dedicated **`📋 Tasks (N)`** Auto-Run button that finishes pending Daily & Weekly tasks first (and auto-claims completed rewards).
- **Top 3 Dust Choices**: Recommends 3 distinct optimal Stardust runs with one-click **`🎯 Grind`** or **`▶ Auto-Run #1`** / **`📚` Stacked Auto-Run**.
- **Mutable Achievements (`🔇` / `🔊`)**: Mute hard or misleading achievements individually so they are excluded from Dust rankings and Auto-Run, with a **`🔇 Muted (N)`** view and **`Unmute All`**.
- **Auto-Claim Achievements & Tasks**: Automatically claims completed achievements and tasks when opened or between Auto-Runs (toggleable).

### 3b. `🗺️ Maps` Tab — Regions, Time Attack Speedrun Mode & Unown Master Rank
- **Region & Map Progress**: Tracks unlocked/locked regions (**Gen 1 Kanto**, **Gen 2 Johto**, **Gen 3 Hoenn**, …) in in-game order, per-difficulty Time Attack best times & grades (**Bronze**, **Silver**, **Gold**, **Champion**), and **`UNOWN GLYPHS` / `Master Rank`** requirements (`🔮`) from the `Prepare run` sidebar. Maps that have already reached your active target grade/difficulty are automatically moved to a **`✓ Finished Maps`** section at the bottom.
- **Time Attack Speedrun Auto-Run (`⚡ Speedrun`) & Dedicated `⚡ Speedrun` Bot Section**:
  - Always plays each map as fast as possible (zero Portal Camp, zero Overtime, zero Rifts, skips slow Altars/Temples & side hunts by default, pure DPS + Move Speed drafting, **0 Boss Seals** by default, **nearby Bill's Machine fusion** within configurable detour range, **Ditto** priority when `Start with Max Revive` is on, and optional fast high-value Boss/Portal drop sweep) and automatically restores your normal settings when finished.
  - **`Goal`** selector (**`Any` | `Bronze` | `Silver` | `Gold` | `Champ`**) + **`★ Next`** live indicator on the banner and next map card, plus an **always-visible Speedrun Live Card** right at the top of Live Run Details showing map/difficulty, target clock, live Boss summon countdown, and pace progress bar.
  - **`Diff: Auto`** clears unlocked difficulties per map in ascending order (**`Normal` → `Hard` → `Nightmare`**) and only moves to the next map once all unlocked difficulties satisfy the target medal; live `Prepare run` verification + instant post-run grade updates ensure Auto-Run immediately advances to the next difficulty/map without stale reruns.
  - **Difficulty-Aware Boss-Summon Wait Budget (`Boss: Auto <N>s` + `0s–5:00` slider)**: calculates distinct starting waits and backoff steps for **Normal**, **Hard**, and **Nightmare** from each map's target Time Attack clock, immediately raising wait on death (even across direct "Play Again" restarts) and cutting wait (`-15s..-45s`) if a win was too slow for the target medal.
  - **`⚡ Speedrun` Bot Dropdown Toggles**: `Use Bill's Machine if nearby & ready` + `Bill max detour (m)`, `Force 0 Boss Seals`, `Skip Altars / Temples`, `Loot Boss / Portal drops`, `Skip side hunts (Alphas / Treasure / Elites)` (ON by default), plus opt-in `Instant Stage 2 & 3 Boss summon (0s)`, `Skip Paid Poké Balls`, `Skip NPC power-ups`, and `Allow nearby Ditto without Max Revive`.
  - **`🏅 Top 3 Speedrun Picks`** compact card + full unlocked Pokémon picker (`Auto` / `Random` / `Cycle` / `Pick` / `Keep`) inside **`⚙ Run · Speedrun`**.

### 4. `🔧 Builds` Tab — Non-Destructive Build Scanner, Complete Build Auto-Run & `🏗️ Auto-Build Architect`
- **Popup-Aware Scanning**: Stays strictly on **My Builds**, filters to **With a build**, opens each Pokémon's build popup, cycles through every individual plan (between `Active plan` and `+ New`), inspects all 5 categories (**Moves**, **Vitamins**, **Fusions**, **Items**, **Relics**), reads all warning banners and per-item locked/missing states, and closes cleanly with `Esc` without modifying your builds.
- **Two Manual Build Scans**: **`Scan Active Pokémon`** (inspects only the currently active/open Pokémon) and **`Scan All Pokémon`** (iterates every Pokémon with a build from index `0`). Passive background build scanning is disabled to prevent false positives.
- **Structured Build Sheet & Blocker Cross-Linking**: Select any scanned Pokémon and any of its plans (or use its in-game Selected Plan) to view a color-coded Build Sheet by category with direct links to missing teacher Pokémon (`🔓 Roadmap: <Pokémon>`) and Lab unlocks (`🧪 N Lab`).
- **`🏗️ Auto-Build Architect` (Zero-Hardcoding Build Optimizer)**: Dynamically synthesizes optimal Blueprints from your live/scanned catalog (learned from scanned Builds, unlocked Pokémon kits, Lab upgrades, and passively harvested from live runs) across 5 archetypes (**`⚖️ All-Rounder`**, **`⚡ Speedrun`**, **`♾️ Survival`**, **`🔥 Reactions`**, **`💎 Farm`**) — scoring STAB, **2× Super-Effective** advantage against an optional Target Map, elemental reaction pair completion, fusion readiness, and **Death Forensics counters** from Run Analytics. Supports one-click **`✨ Activate Blueprint`** (feeds directly into in-run drafting, rerolls, Bill's Fusion Machine, and the Live Build Guide), **`🎯 Auto-Tune`**, and **`🤖 Auto-Fallback`**.
- **`▶ Complete Build` Auto-Run**: Automatically runs **Auto-Claim Achievements → Main Screen Stardust Check → Upgrade Build Items → Upgrade Build-Related Lab Items** (skipping Builds/Lab immediately when Stardust is below threshold), then marks any missing League teacher Pokémon (`Look for <Pokémon>`), selects the build's Pokémon from The League, and launches Classic. Post-scan background sync is strictly **state-only** so scanned item lists never get altered.

### 5. `🧪 Lab` Tab — Lab Scanner (Upgrades + Items), Wallet Awareness & Optional Auto-Upgrader
- Scans **both** top-bar Lab tabs (**`Upgrades`** and **`Items`**) separately, reads your live Stardust wallet, and shows `✓ Can Buy` vs `⭐ Farm +X Dust` (clickable jump to the Dust tab) plus clickable **`🔧 <Pokémon>`** chips showing every scanned Build that uses each Lab upgrade.
- Automatically syncs newly unlocked League Pokémon and newly purchased Lab upgrades back into your cached Builds immediately without needing a manual rescan.
- **Optional Auto-Buy Lab Upgrades**: Toggleable between Auto-Runs (`Build Only` / `Build → Best ROI` / `Best ROI` / `Cheapest`) so your Stardust is spent only when you want it to be.

### 6. Smarter In-Run Combat, Path Planning, Sanctuary Overtime, Fusion & Live HUDs
- **Boss-Convergence Path Planning & Full-Map Exploration (`Explore whole map for all zones`, `Don't explore map in Sanctuary`)**: Sweeps far-from-boss sectors early in the zone, smoothly funnels exploration and looting into the boss-containing region as summon time approaches (and toward the portal post-boss), tracks all 25 map sectors live even during manual play, and skips exploring empty Sanctuary rooms by default.
- **6-Tier Goal Stack, 3-Hop Micro-Routing, Forward-Cone 2nd Goals, XP/Coin Density Field & Full-Map Portal Camp Leash**:
  - **6-Tier Goal Stack (`T0`–`T5`) & 3-Hop Objective Micro-Router**: demotes `Fight enemies` to fallback-only, keeps direct-trajectory goals (`Summon Boss`, `Portal`, `Rift`, `Fight Boss`, `Catch`) free of sidegoal detours, and chains nearby map objectives to minimize backtracking.
  - **Forward-Cone 2nd Goals (`2nd goal forward cone (°)`) + Lowest-Priority Coin/XP/Healthy-Heal Density Field (`XP / Coin density-field steering`, `Density field radius (m)`)**: secondary goals stay strictly inside your forward cone (no turning around), coins, XP, and healthy heal orbs always have the lowest priority behind real interactables/pickups (ignored completely at full HP), and a forward-biased density-field centroid smoothly sweeps dense patches without spinning in circles.
  - **`Collect boss / portal drops before leaving`** sweeps drops around the boss's death spot or portal before leaving or starting Portal Camp (and runs a fast high-value-only sweep in Speedrun); **`Expand camp leash while taking no damage`** starts tight (`5` m), expands cautiously while below full HP, and at full HP smoothly ramps all the way up to **`Portal camp max leash (m)`** (`0–400` m + **`Full`** button for full-map roaming), snapping back immediately on any hit; **`Portal camp circle`** runs a smooth high-value-only circle with relaxed crowd repulsion and clean leash return.
  - **Map Highlight Goal #1 Override (`Map click overrides Goal #1`)**: Clicking/pinning markers on PokéBonk's native expanded map (`run.ui.marks`, queuing up to 3 pins) or the bot's Map Radar immediately overrides Goal #1 until completed, ignores finished/dimmed map objects (including already-awake Rhydon), and clears the highlight automatically on arrival.
  - **Zero-Hardcoding Roaming Pokémon Hunter & Predictive Catch Interception (`Hunt roaming Pokémon`)**: Dynamically detects nested zone roamers (e.g. valley roaming legendaries, Ilex Farfetch'd), the **Golden Meowth** map event, Dojo **Abra** chases, and fleeing Wild/Shiny/Legendary capture targets with **strictly zero deviation** (no sidegoals or mid-chase chest/NPC stops), **trail corner-cutting lookahead** + smoothed velocity lead interception, **behind-the-back flanking** for front-spooked runners like Farfetch'd, and instant focus-lock.
  - **Event, Dojo & Zone Bonuses**: Sprints through active **Dojo Race** checkpoints, switches to maximum evasion (no full-HP hazard ignore) during the **Dojo `Untouched`** challenge, and at **Lake of Rage** steers toward the red Team Rocket antenna (`2× XP & ₽`) when no better goal exists.
  - **Sanctuary Boss Gimmicks (`Boss arena weak-point gimmicks`)**: Cuts **Suicune's** radio relays (walk up + `E`), drops ledge boulders onto **Entei's** fire shell, alongside the existing Charizard steam-vent and Groudon mesa plays.
  - **Native Fog-of-War Sync**: `Explore map` reads PokéBonk's own explored-terrain bitgrid (`run.ui.explored`) so already-revealed sectors are never re-walked.
- **Sanctuary Overtime Suite (`Enter Overtime`, `Overtime tiers`, `Max Overtime min`, `Leave Overtime?` auto-collect) & Between-Zones Choice (`Next zone choice`, `Prioritize Shiny zones`)**:
  - Always enters the Sanctuary portal to **start Overtime first** before beginning Portal Camping, never touches the portal while actively playing Overtime until `portalLeaveHp` or `overtimeMaxMin`, and automatically picks **Option #1 (`Collect and finish`)** on the **`Leave Overtime?`** confirmation modal.
  - Configurable **`Next zone choice`** (`Smart` / `Shiny First` / `Fast` / `Farm` / `Safe` / `Risky` / `Manual`) with **`Prioritize Shiny zones`** (ON by default) strongly favoring any next-zone card mentioning `Shiny` / `✨`.
- **Engine-Native Movement, Physics & Combat Optimizations (All Individually Toggleable)**:
  - **Bonk Movement Tech v2 (`Jump mode: Bonk tech (B-hop / Slide)` & `Bonk tech (no glide)`)**: Calibrated directly to PokéBonk's real movement engine — computes optimal Quake/Source airborne air-strafing (`acos((0.9*A - 5*A*dt) / |vel|)`) up to **`1.70×`** speed (~`+67%` sustained straight-line travel speed), catches the 120 ms `landBuffer = 0.12` window on frame-1 landing B-hops, taps single-frame **`2.3×` ice slides** (`slip > 0.5`), suppresses Flying/Charizard `Space`-hold glide braking while carrying B-hop speed (or disables gliding completely in `Bonk tech (no glide)`), and chains **Air Balloon multi-jumps** (`Air Balloon / extra mid-air jumps`) & **Flying/Charizard gliding** (`Hold Space to glide`).
  - **Smart Terrain, Lava, Water & Cliff-Climbing (`Smart terrain, lava & water routing`, `Cliff-climbing awareness`, `Ice-skating momentum`)**: Reads exact circular boss arena radius (`terrain.arenaR`), queries `walkClear()`/`heightAt()` ahead of cliffs and buildings, avoids lava for non-Fire Pokémon, avoids/jumps deep water for non-Water Pokémon while surfing water (`+35%` speed) on Water types, lets Fighting/Bug/Ghost/Floating Pokémon climb cliffs straight up, and preserves `+50%` `skateT` speed on ice.
  - **Focus-Fire Target Lock, Item/Dive-Slam Tech, Mega Form Aggro, Auto-Orbs, Held Level-Ups, Exact Collapse Exit & Boss Gimmicks**: Sets `run.lockTarget` onto active Bosses/Shinies/Treasure/Elites (`Focus-fire target lock`); uses **`shed-shell`** i-frame slides, **`mach-bike`** crowd rams, **`iron-ball`** quake hops, and airborne **Ground-Slam Dives** (`Item & Dive-Slam combat tech`); relaxes crowd repulsion during **`Mega Form`** crowd-push immunity (`Mega Form crowd-push immunity`); fires carried Orbs via **`KeyB`** (`Auto-use Orbs (B)`); cashes in held level-ups via **`KeyL`** (`Auto-release held level-ups (L)`); exits Portal Camp/Overtime via exact `collapseIn()` & `tideHealK()` (`Exact Swarm Collapse & Heal-Throttle exit`); plays Boss weak-point gimmicks like Charizard steam-vent lures & Groudon high-ground mesas (`Boss arena weak-point gimmicks`); and supports **`Secondary goals during Boss fight`** (OFF by default).
- **Full-HP Adaptive Evasion, Smooth Movement, Johto/Hoenn/Unown Mechanics, Psyduck & 1→2→3→4 Encounters**:
  - **Full-HP Evasion & Hazard Scaling**: **`Scale evasion down at high / full HP`**, **`Ignore hazards & projectiles on full HP`**, and **`Relax dashes & kiting at full HP`** (suppresses ambient crowd dashes & lowers repulsion after 8+ seconds untouched at full HP) — all snap instantaneously back to 100% defensive mode on any hit.
  - Frame-rate-independent angular turn smoothing (`Smooth movement (anti-jerk)`), runtime projectile/AoE/beam evasion, stand-to-charge pillars/Unown Altars, **Psyduck NPC** (`Auto: Heal <75% else Calm` | `Calm down (#1)` | `Heal (#2)` | `Skip` | `Manual`), **1 → 2 → 3 → 4 sequential random Pokémon encounters**, and **`Try unknown map objects`** future-proof discovery.
- **Boss & Rift Ult Spam (`Spam Ult (R) in Boss & Rift fights`), Boss Burst Alignment, `Only one Mega per zone` & `Max Rhydon`**: Fires `R` immediately whenever ready during active Boss fights and Rift fields (ignoring `ultMin`, toggleable), holds `R` & `F` strictly while planning to summon the Boss, supports `Mega min boss stage` + **`Only one Mega per zone`**, and includes an optional **`Max Rhydon on interact (all 3 roars)`** toggle.
- **Smart Gold Reserve, Meowth Shop Buy All & Auto-Restock, XP Cluster Vacuuming & Configurable Smart Magnet (`Magnet min XP orbs`, default `150`, `0` = late-zone/post-boss only)**: Holds paid Poké Ball spending while an unvisited **Meowth Shop** or **Caged Pokémon** exists, supports Meowth Shop **`Buy all`** and **`Auto-Restock`** (with configurable max restocks, respecting Gold Floor), vacuums dense 4+ XP orb clusters first, and holds ground **Magnets / Magnemites** early until XP orb count hits your threshold or right before exiting the portal (**Pre-Exit Magnet Sweep**).
- **Build Plan vs Rarity Gap (`Build Plan vs rarity`), Stage-Aware Drafting & Move Slot Protection**:
  - **`Build Plan vs rarity`** (`Same rarity tie-break` / `1` / `2` / `3` rarity gaps / `Always Build Plan`, default **`1` gap**) prevents Common/Uncommon Build Plan cards, items, shop offers, relics, and Ditto picks from overriding much higher-rarity selections.
  - Smoothly tapers Econ (`XP`/`Gold`) priority down and scales DPS/Survival up across Stages 1 → 3/Sanctuary (toggleable), and suppresses the off-plan `newMove` free-slot bonus when a matched Build Plan still needs planned moves.
- **Configurable Move Fusion (`Fusion urgency`, `Rush Bill at max`, `Allow MissingNo. fusion if softlocked`)**:
  - Choose urgency curve (`Off`, `Linear`, `Late`, `Early`, `End / Portal only`, `Always high`) independently from **`Rush Bill at max`** (`Off`, `All attacks maxed`, `Slots full + pair ready`, `Any Lv 8 pair ready`), with automatic retries after failed clicks/modals so a single hiccup never locks out Bill.
- **Build- & Fusion-Aware Reroll / Banish + Configurable Modal Choices (`Ditto`, `Fossil`, `Dojo / Porygon / Nest`, `Hypno`, `Rift affix`, `Bill`, `Boss Seals`, `Shiny Ally Replace`)**:
  - Spends spare rerolls (capped at 2 per level-up, preserving Plan/Fav/Priority/Legendary offers) for urgent Lv 8 fusion moves and missing Build Plan cards, and banishes recurring off-plan moves/curses faster.
  - **`Ditto copy` + `Ditto: hold` + `Start with Max Revive`**: Holds Ditto early until holding a Build Plan item / ≥4 items / Pre-Exit Sweep (or visits right away to copy a starting Max Revive), detects non-stackable/capped items and high-stack diminishing returns, and supports `Skip` / `Manual`.
  - **`Hypno (forget)`**: `Smart (Plan & Softlock)` skips wasted detours and only forgets the weakest non-planned, non-fused, non-favorite move to free a Build Plan slot or break a Bill MissingNo. softlock (`Skip` / `Manual` also available).
  - **`Rift affix`**: `Goal & Safe`, `Highest Stars`, or `Safest`.
  - **`Replace weakest ally for Shiny Alpha`**: Still throws Friend Balls at Shiny Alphas when the ally team is full and swaps out the lowest-rarity non-shiny ally.
  - **Boss Seal Challenge**: Toggles individual seals one-by-one up to your configured `Boss seals` (0–3) before awakening.
- **Endless / Survival Mode Auto-Pilot (`♾️ Endless / Survival`), Emergency Burn & Reaction Drafting**:
  - Full Survival/Endless support via Hook #14 (`showPact` → `pactData`: **`Smart`** / **`Greedy`** / **`Safe`** / **`Skip`** / **`Manual`**, refusing lethal banes during Apocalypse), widened Apocalypse kiting & survival drafting, auto-selecting Survival mode on Choose Map, and per-map Survival PB tracking (`♾️ MM:SS` on Maps).
  - **Emergency Low-HP Burn (`emergencyBurn`)**: fires Ult (`R`) / Mega (`F`) immediately as a panic survival save when HP drops below `25%`.
  - **Elemental Reaction Drafting (`reactionDraft`)**: boosts new-move offers that complete elemental reaction pairs (`Water+Electric`, `Water+Ice`, `Fire+Grass/Poison/Ice`, `Electric+Steel`, `Ground+Water`).
- **Clickable Keybound Desktop HUD, Camera Drag/Zoom, Google-Maps Compass, Pause Protection & Generic Rarity / No-Op Fallback**:
  - Click or tap any keybound HUD element during a run (Ult `[R]`, Mega `[F]`, Rift `[C]`/`[X]`, Orbs `[B]`, Held Level-Ups `[L]`, Interact/Catch `[E]`, `[1]`–`[9]`, etc.), tap the **Minimap** to toggle the map (`M`), or tap the **top-left selected Pokémon HUD** to open the normal pause menu (`Esc`) — works even when PokéBonk sets `pointer-events: none` on the HUD.
  - **Click-and-Drag Camera Orbit/Tilt + In-Game Zoom + Bottom-Right Compass (`#pb-compass`)**: Drag on the game canvas to orbit `camYaw` and tilt `camPitch`, scroll or 2-finger pinch to zoom `camDist` (`4–26`), and tap the active-run-only bottom-right **Google-Maps-style Compass** (or **`Camera looks in walking direction`**) to toggle between locked/free camera (`🔒`) and smooth walk-direction tracking (`🧭`).
  - Built-in **Pause Menu Protection** ensures the bot never unpauses or closes your pause menu; **Future-Proof Generic Rarity Detection** compares options across unknown multi-option dialogues via badges, `data-rarity`, CSS vars, accent colors, and stars; and **`Switch option after no-ops`** (default **`10`**, configurable `1–50` across all modals including `.rl-wrap` Relic/card modals) automatically switches to the next highest-ranked option if clicking the top option produces no change.
- **Unified Viewport Bounds Clamping & Anti-Zoom**: Every overlay panel (`#pb-bot`, `#pb-league`, `#pb-analytics`, `#pb-notifs`) stays fully inside screen bounds across drags, expand/collapse, mobile rotation, and scaling without corrupting saved positions, with `touch-action: manipulation` blocking accidental double-tap zoom.
- **Unified Tab-Aware `⚙ Run` Drawer (`Diff`, `Map`/`Goal`, `Pick`, `Boss` Slider, `Limit`) & Merged Equal-Pokémon Challenges**:
  - Challenges handled equally by multiple Pokémon are merged/grouped (`+N equal` with clickable chips) across League & Dust views.
  - Sits directly under the tab bar and adapts automatically: on **League / Dust / Builds / Lab** shows `Diff`, `Map`, `Pick`, a `0m–10m` (1m step) **`Boss`** wait slider, and **`Limit`** (`∞` until challenge/queue/goal done, **`Runs`** integer picker, **`Time`** hours & minutes picker, **`Wins`** target victories, or **`Loss`** consecutive loss-streak safety guard); on **`🗺️ Maps`** switches to **`⚙ Run · Speedrun`** with `Diff`, `Goal` (`Any`/`Bronze`/`Silver`/`Gold`/`Champ`), `Pick` (any unlocked Pokémon), **`Boss`** (`Auto <N>s` + `0s–5:00` slider), and **`Limit`**.
- **Cross-Device QR Sync & Camera QR Import (`📷 QR Sync`)**: Export diffed settings as a scannable ISO QR code (`PB1Z:`/`PB1J:`) and import on another device via live camera scanning (`BarcodeDetector`) or paste fallback, alongside JSON Backup Export/Import (with native Android file picker support).
- **Closed-Loop Feedback, Adaptive Fail/Win Diagnosis (`Auto-adjust diff/seals`) & Menu Watchdog**:
  - **Live Run Tempo** (`🔥` Dominating / `🛡` Struggling) dynamically adapts Boss Seals, Rift affixes, and cursed altar risk mid-run; **Mid-Run Challenge Auto-Pivot** switches focus automatically when the active challenge finishes; **Challenge Gold Floor** protects unmet Gold-challenge thresholds; **Run History** empirically ranks equal Pokémon and applies early-death backoff.
  - **Fail & Win Diagnosis + N-Consecutive Auto-Adjuster** (configurable in **`PokéBonk Bot`**, default **3 consecutive**): diagnoses every finished run (Win, Boss Death, Early Death, Timeout) and automatically steps **Difficulty** (`Normal ↔ Hard ↔ Nightmare`) or **Boss Seals** (`0–3`) down after `N` consecutive losses (prioritizing Boss Seals on boss deaths) or up after `N` consecutive wins.
  - **AFK Menu Watchdog**: automatically recovers if Auto-Run stalls on any menu/subscreen for ≥45s, clearing stuck busy flags and returning cleanly to Main Menu.
- **Compact Iconized Panel, `🎨 Style` Theme Studio, Custom Preset Slot, Live Run Details Drawer (`📊`), Movable Notifications & JSON Backup v2**:
  - Settings are organized into **20 iconized, independently collapsible subgroups** with **`⊟ Collapse All` / `⊞ Expand All`**, refreshed built-in presets, a persistent **`💾 Save Custom` / `⭐ Load Custom`** preset slot (preserved across `Reset` and included in JSON Backup), **`💾 Backup`** (`Export` / `Import` / `QR Sync`), and **`🎨 Style`** at the bottom.
  - **`🎨 Style` Theme Studio**: Themes all overlays (`#pb-bot`, `#pb-league`, `#pb-analytics`, `#pb-notifs`) together — **`PokéBonk In-Game` (default)** pulls PokéBonk's real live `:root` CSS tokens (`--paper`/`--w97`/`--ink`/`--font-title`) and glossy 3D pill buttons, alongside **`Classic Dark`**, **`Midnight OLED`**, and **`Bright / Light`**, plus **8 Primary surface colors**, **8 Accent colors**, **Panel opacity (`60–100%`)**, and **Compact density**.
  - Header **`📊`** toggle opens/closes Live Run Stats, the top-mounted **Planned Action Card** (Goal #1 + live distance, active `↳ 2nd` or runner-up `⏭ Next` goal, route breadcrumbs, and status pills), the unified **🗺️ Map Radar**, the **Active-Challenge HUD**, and the **🧭 Build Guide** (shown strictly when a scanned build matches the run's Pokémon).
  - **Movable Decision Notifications (`🔔 Notifications`) + Permanent In-Run Goals Card**: pointer-captured draggable overlay displaying pick/choice decisions with live extracted **game icons** (`<img>`/`<canvas>`), an optional **`Permanent goal notification`** (ON by default, anchored above all alerts only during active runs, showing Goal #1, 2nd, Next, and queued map pins), configurable duration, max count, stack direction (`↓/↑/→/←`), anchor/corner, preview/drag mode, and **`Store decisions for export`**.
  - **Complete Per-Run Log + Optional Goal Logging (`Log planned goals`, OFF by default)**: scrollable full-run log with Copy/Clear and automatic archiving of the last 5 runs.
  - **Multi-Goal Queue (`📋 Goal Queue`), Run History (`📈 Dust/hr`), Split JSON Exports & `Auto-export on change (menu)`**: Queue milestones across League, Dust, and Builds; track real Dust/hr across your last 25 runs; export menu/profile/planner backups cleanly via **`💾 Export Menu`** (and optional **`Auto-export on change (menu)`** overwriting `backups/pokebonk-bot-latest.json`) separately from gameplay run logs & stored decisions via **`💾 Export`** inside **`📜 Log`**.
  - **Read-Only State Inspector (`inspect-state.mjs`)**: Run `node inspect-state.mjs` (zero args auto-loads `backups/pokebonk-bot-latest.json`, or pass `--challenges --all` / `--runs` / `--builds`) to safely summarize your exported planner cache, coverage, challenges, and run history with zero writes, zero network, and zero `eval`.

### 7. Zero-Dependency `src/` Architecture, Expanded CDP Hooks, Live `meta.profile` Sync, Auto-Updater & Smoke Tests
- **14 Non-Blocking CDP Hooks (`launcher.mjs`) + Live `meta.profile` Sync**: Beyond the original 4 hooks (`Per-Frame Movement`, `Level-Up Choice`, `Item Choice`, `Blessing Choice`), `launcher.mjs` adds **10 direct, zero-regex, language-independent hooks** — `Sanctuary Path` (`showSanctuaryPath`), `Boss Seals` (`showSeals`), `Cash Overtime` (`showCashOvertime`), `Leave Sanctuary` (`showLeaveSanctuary`), `Shiny Ally Swap` (`showShinySwap`), `Meowth Shop` (`showShop`), `Ditto Copy` (`showDitto`), `Hypno Forget` (`showForget`), `Between-Zones Route` (`routeOffer`), and `Endless / Survival Pact` (`showPact`) — all with full DOM fallbacks preserved. During runs, `run.meta.profile` is also synced live every 3 s for exact **Stardust**, **Time Attack times & medals** per map/difficulty, and **live challenge counters**.
- **Pure `src/` Modules + Queued Hot-Reload + Auto-Updater (`update.mjs`)**: Organized into 8 focused zero-dependency modules under `src/` (`01-core.js` through `08-bootstrap.js`, no generated `bot.js` cluttering the root). `launcher.mjs` assembles them live in memory, queues overlapping `src/` edits so multi-file saves never drop a reload (or press **`R`** in the console) to **hot-reload live inside the running game without losing active Auto-Run, map exploration progress, stage memory, or run logs**, and automatically closes both UI panels when the launcher closes. `start.bat` runs standalone `update.mjs` before launch (via `git pull --ff-only` when cloned, or live GitHub `main` branch ZIP checked by commit SHA, preserving `backups/`, `config.json`, and supporting `--no-update`).
- **Verification**: Run `node build.mjs` to syntax-verify `src/` in memory (or `node build.mjs --out bundle.js` to emit a single file), and `node test.mjs` to run the **89-test** zero-dependency smoke test suite.
- **Android 1-Tap Full-Bot APK (`android/` + `.github/workflows/android-apk.yml` — [📱 Mobile & Browser Setup Guide](MOBILE.md))**: Zero-maintenance native Kotlin WebView wrapper (~2 MB APK, persistent-signed & auto-built in GitHub Actions to `android-latest`) that fetches `src/01-core.js`..`src/08-bootstrap.js` live from `main`, checks for updates on launch & lobby return (15-min cooldown) with an in-app **`⬆️ Update`** APK self-installer, patches all **14 desktop hooks** in memory via `shouldInterceptRequest()`, keeps **any active run or Auto-Run** alive in the background and while **screen-locked** (even when muted — rolling WakeLock, WifiLock, one-time Battery Optimization prompt, WebGL context-lost recovery, high-priority silent **lock-screen notification** with Poké Ball status icon + full-color app icon and `Mute`/`Stop`/`Close` actions, and Low-Battery `<15%` auto-stop), native JSON Export/Import + Camera QR Import, and a subtle bottom-left pill with Mobile/Desktop toggle (`📱`/`🖥️`), locked Desktop Mode **`−`/`+`** live viewport scaling, and Bot Panel toggle (`🤖`).
- **Browser & Mobile Full-Bot Userscript (`web-userscript/pokebonk-afk.user.js` v3.0.6 — [📱 Mobile & Browser Setup Guide](MOBILE.md))**: Runs the **exact same Full Bot + 5-tab Planner (`src/01-core.js`..`08-bootstrap.js`) with all 14 engine hooks** directly in Chrome, Edge, Firefox, Android, or iOS Safari via ES-module `<script type="importmap">` chunk patching, auto-updating live from GitHub `main` on every load (with a dismissible update banner when a newer userscript version is available, and automatic fallback to the built-in no-hook AFK helper if a browser blocks module interception, or set `localStorage['pb.userscript.mode'] = 'lite'`). On Chrome/Edge Tampermonkey 5+, enable **Allow User Scripts** / **Developer Mode** in `chrome://extensions`.

---

## Quick Start

1. **Close PokéBonk** completely if it is already running.
2. Double-click **`start.bat`** (or run `node launcher.mjs` with Node.js ≥ 22).
3. On first run, `start.bat` will offer to install Node.js LTS if missing and auto-locate `PokeBonk.exe` (or prompt you to drag it into the console).
4. Keep the console window open — closing it stops the bot and automatically closes the in-game UI without modifying any game files (press **`R`** in the console to hot-reload `src/` live).

### Hotkeys

| Hotkey    | Action                                  |
| --------- | --------------------------------------- |
| **F1**    | Collapse / Expand **🏆 Planner** panel  |
| **F2**    | Collapse / Expand **PokéBonk Bot** panel|
| **F3**    | Show / Hide **Live Run Details** drawer |
| **F4**    | Toggle **Decision Notifications** overlay |
| **F6**    | Toggle Auto-Jump                        |
| **F7**    | Collapse / Expand **PokéBonk Bot** (alias) |
| **F8**    | Toggle Auto-Move                        |
| **F9**    | Toggle Auto-Pick Level-Up Cards         |
| **F10**   | Toggle Auto-Restart (also stops Auto-Run) |

---

## Original Forked README

> The section below is preserved from the upstream fork this repository was originally branched from.

# PokéBonk Auto-Bot (YG Maintained Fork)

THIS FORK ONLY AIMS AT TRANSLATING THE ORIGINAL PROJECT! ALL RIGHTS AT THE ORIGINAL CREATOR!

AFK farming bot for PokéBonk Desktop: automatic movement, looting, catching Pokémon, Rift automation, Casino all-in betting, and auto-restart between runs.

> **This repository is a heavily modified fork**, not the original version. See "Upstreams & Credits" below for upstream and related projects.

---

## Upstreams & Credits (Absorbed Upstreams)

This repository is built upon the following open-source projects. Thanks to the original authors:

| Project                                                                 | Relationship                                            | What Was Absorbed                                                                                                                                                                                                               |
| ----------------------------------------------------------------------- | ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [geekRoy0126/pokebonk-bot](https://github.com/geekRoy0126/pokebonk-bot) | **Direct upstream** (origin of this repo's git history) | Page injection architecture (`launcher.mjs` conditional breakpoint injection), movement/looting/modal handling framework, `start.bat` one-click launcher, README usage skeleton. Original version stopped around late November. |
| [Ikaros-521/pokebonk-afk](https://github.com/Ikaros-521/pokebonk-afk)   | Reference implementation (no direct code imported)      | Background AFK concepts (spoofing `document.hidden`, Web Worker rAF keep-alive). This repo uses desktop client injection and does not require Tampermonkey.                                                                     |

Other researched but unabsorbed projects: `Insomnia-7/pokebonk-afk-helper` (broken after 0.10), `pkeios/PokebonkBotardo` (Playwright automation), `YileinaPiFa/PokeBonkModifier` (cheat modifier).

## Additions / Changes in This Fork (vs. Upstream)

- **0.11.5 Two-Stage Rifts** (2026-12-05, verified against build `mx9dj4qd` source): `use()` opens a rift tear entrance (30s lifetime) → walk within 2.6m and press E → auto-select affix on the rift card → start field on the spot. The old "open field directly" mechanic no longer works.
- **Casino Max Bet** (2026-12-05): Casino Rocket's red `Máximo` button two-step confirmation all-in → ×N multi-spin → single-spin fallback.
- **Sanctuary Modal Fix** (2026-12-04): Distinguishes reversed card ordering between `showLeaveSanctuary` and `showSanctuaryPath`, never entering Overtime.
- **Forced Target While Boss Is Active** (2026-12-02): Compensates for 0.10.51+ changing `run.endless`/`relay` to objects, which prevented boss progression.
- **Rifts Yield During Boss Summon Window** (2026-12-04): Increased stardust yield from 453 → 1334 dust/run.
- Observe mode, auto-cast Forma Máxima (Dynamax), obfuscated Poké Ball throw method `$303d3r` adaptation, etc. — see `git log` for details.

---

## Web Version Players (Tampermonkey)

Not using the desktop client and only playing in the browser on pokebonk.com? Install [Tampermonkey](https://www.tampermonkey.net/) (on Chrome/Edge, enable **Allow User Scripts** / **Developer Mode** in `chrome://extensions`), then one-click install the **Full-Bot Userscript**:

**[Click here to install pokebonk-afk v3.0.6 (Full Bot + Planner + Auto-Update)](https://raw.githubusercontent.com/maestrini/pokebonk-bot/main/web-userscript/pokebonk-afk.user.js)** (Tampermonkey will automatically pop up the install page)

Userscript features: prevents auto-pause when switching tabs, keeps running in background, auto WASD circling to fight enemies, auto modal handling, auto seal challenge selection; **F8 to start/stop, F9 to show/hide panel**. Since v2.6.4, stopping with F8 automatically restores game music (fixes Chromium suspending the audio pipeline when stopped in the background).

**v2.7.9 Auto-Select Highest Difficulty (2026-12-07)**: During auto-start on the difficulty selection screen (verified in 0.11.9 `menus.js`: three `.rg-tier` items inside `.rg-tiers`, indices 0/1/2 = Normal/Hard/Nightmare, `.locked` = locked), automatically selects the highest unlocked difficulty — Hard if unlocked, Nightmare if unlocked. Toggleable in panel under "Auto-select highest unlocked difficulty".

**v2.7.8 Capture Fix (2026-12-07)**: Tested `capRate` is always 0 (only written at the moment a ball is thrown); switched to `capture.state`/`index` to lock onto capture targets, matching `bot.js`.

**v2.7.7 Tier-1 Optimizations (2026-12-07)**: Three read-only save-file enhancements: ① Smart Pickup: reads `pickups.kind` and prioritizes by value (heal > xp > candy/key > TM > coin), even off-screen, no longer relying solely on on-screen labels; coin weight is maxed out when low on gold. ② Smart Catch: reads `capture.state`/`index` from save (same as `bot.js`) to lock onto active capture targets (`fight`/`roaming`/`weakened`), avoiding the always-0 `capRate` trap (fixed in v2.7.8). ③ Gold Gate: prioritizes gold pickups when `run.gold` is below threshold. Investigation showed saves are written on state changes rather than strictly every 15s, so coordinate freshness is better than expected.

**v2.7.6 Deep Decision Integration (2026-12-07)**: Ports `bot.js`'s tactical decision layer into the userscript — using the full save snapshot written to `localStorage` every ~15s (containing all enemy coordinates/HP/shiny/elite flags, pickups, charges, rerolls) + real-time HUD DOM. Seven features: ① Smart Ult (press R only when charged and enemies within 10m ≥ `ultMin`) ② Smart Forma Máxima (press F only when `.fm-ring` is full and `.bossbar` is visible) ③ Low-HP Flee (when HP < `fleeHp`%, seek safe heal orb or flee in safest direction) ④ Auto Reroll/Banish junk cards (reroll when all 3 are junk; banish junk cards seen ≥ 3 times) ⑤ Active Hunt for shiny/elite/treasure Pokémon ⑥ Rush Guardian to summon boss at 3 minutes remaining ⑦ Auto-stop after `maxRuns` runs. Save-based decisions have ~15s latency (fine for slow decisions), while skill timing uses real-time HUD. Smart dodge still requires per-frame distance and was not ported.

**v2.7.5 Relic / Card Selection Decoupling (2026-12-07)**: Relic selection always chooses highest rarity, completely decoupled from card selection — "Pick cards by Plan > Fav > Rarity" applies only to level-up cards, not relics.

**v2.7.4 Tiered Card Selection (2026-12-07)**: Level-up cards are now chosen in **Plan > Favorite > Rarity** priority order (aligned with `bot.js`), instead of pure rarity — the game marks cards with `.bp-on`/`.bp-badge.fav`/`.fh-line.planned`, which the script reads directly; relic selection follows v2.7.5 (always highest rarity, unaffected by this toggle). Can be toggled off under Panel → "Modals & Automation → Pick cards by Plan > Fav > Rarity".

**v2.7.3 Save-Incense Strategy (2026-12-07)**: Changed from "open with 1 incense" — now 1–2 incense are always saved without wasting them, and X is pressed to open a Fused Rift only at 3 incense. Verified in source that Fused Rifts only require a single X tap (`hit(KeyX)`), no need to hold C.

**v2.7.2 Rift Key Fix (2026-12-07)**: The rift key is no longer hardcoded to C — reads the key displayed on the HUD incense slot `<kbd>` (default X), and reads `kbd.inc-fk` for Fused Rifts; respects custom keybinds (hold strategy changed to single tap in v2.7.3).

**v2.7.1 Rift Automation (2026-12-07)**: Added **Auto Open Rifts + Pick Highest-Rarity Relics** — automatically presses the rift key (read from HUD prompt, default X) to open a Fused Rift at 3 incense, presses E at the rift entrance, picks the highest-star affix on the rift card to start; **Rift Relic modals now pick the highest rarity** (previously blindly abandoned them), replacing the lowest-rarity relic when slots are full. Toggleable under Panel → "Modals & Automation → Save 3 Incense for Fused Rift + High-Rarity Relics". Fully DOM-based and language-independent.

**v2.7.0 All-in-One Release (2026-12-07)**: Added **Main Menu Auto-Start** — when stuck on the character select screen or main menu after a disconnect/refresh, automatically clicks Play → Classic Mode → Select Starter → Start to enter a run without manual clicks (toggleable under Panel → "Modals & Automation → Main Menu Auto-Start"). Integrates the daily capabilities of the desktop injection branch (`bot.js` + launcher) into a single userscript, so you no longer need ego/CDP/driver. Deep tactical decisions (exact rarity values, per-frame danger) remain stronger in the desktop injection branch, but daily farming/quests/stardust are fully covered by the userscript.

Future updates: Tampermonkey automatically checks the raw link for new versions, or you can click the link above to reinstall manually.

---

## 1. Download

1. Open **Releases** on the right and download the latest **`bot.zip`**
   (or click the green **Code → Download ZIP** button).
2. **Do not extract yet!** Right-click the zip → **Properties** → check **"Unblock"** at the bottom → OK.
   Without this step, Windows may show "Smart App Control blocked...".
3. Extract the zip to any folder.

## 2. Run

1. If PokéBonk is already open, **close it completely first**.
2. Double-click **`start.bat`**.
3. On first run it will:
   - **Check Node.js**: If not installed, it will ask `Install Node.js LTS automatically now [Y,N]?` — press **Y** to install automatically.
   - **Auto-locate the game**: If not found, **drag `PokeBonk.exe` (or the game folder) into the black console window** and press Enter. Once found, it will be saved for next time.
4. Once the game launches automatically and the **"PokéBonk Bot"** panel appears in the top-right corner, you're all set.

> **Do not close** the black console window — closing it stops the bot.

## 3. Usage

Start an offline run and the bot will begin automatically. Every option in the panel can be toggled, and settings are saved automatically.

| Hotkey | Action                          |
| ------ | ------------------------------- |
| F6     | Toggle Auto-Jump                |
| F7     | Collapse/Expand Panel           |
| F8     | Toggle Auto-Move                |
| F9     | Toggle Auto-Pick Level-Up Cards |
| F10    | Toggle Auto-Restart After Run   |

## 4. FAQ

**`'node' is not recognized as an internal or external command`**
Use the latest `start.bat`, which installs Node.js automatically. You can also install the LTS version manually from <https://nodejs.org>.

**"Smart App Control blocked an app that may be unsafe"**
Go back to Step 1: right-click the zip → Properties → Unblock, then re-extract.
Or type `cmd` in the folder's address bar, press Enter, and run `node launcher.mjs`.

**Blocked by antivirus**
The bot controls the game via a remote debugging port, which some antivirus tools flag as a false positive. Add the bot folder to your antivirus exclusion / trust list.

**Cannot connect to the game page**
Completely close PokéBonk first (including any lingering processes in Task Manager), then double-click `start.bat`.

**Game moved to a different folder**
No action needed — it will automatically re-scan. You can also delete `game-path.txt` in the folder to force a re-scan.

**Panel shows "Paused"**
You are currently in a Ranked / Co-op / Duel match, where the bot will not run. Switch to an offline run instead.

**Rift tear opened but the bot doesn't enter it**
Rift tears only last 30 seconds. Make sure "Rift Automation" is enabled in the panel; if the tear is too far away (>22m), the bot gives up navigating and waits for the next cycle to reopen — this is normal.

---

## Files

| File            | Purpose                                                               |
| --------------- | --------------------------------------------------------------------- |
| `start.bat`     | Double-click this to launch                                           |
| `launcher.mjs`  | Launcher: locates the game, launches with debugging port, injects bot |
| `bot.js`        | Core bot logic (movement, card picking, UI panel)                     |
| `game-path.txt` | Auto-generated; remembers the game path                               |

The bot does not modify any game files. Close the console window and restart the game to return completely to normal.

---

## Running from Source / Development

```bash
git clone https://github.com/Hrh97/pokebonk-bot.git
cd pokebonk-bot
# Only dependency: Node.js >= 22 (start.bat installs it automatically)
node launcher.mjs        # or simply double-click start.bat
```

- `bot.js` is a pure browser script with no npm dependencies; after editing, just restart `start.bat` to apply changes.
- If behavior breaks after a game update: the game's main bundle rotates obfuscated names between builds — check `git log` for the `0.11.5 build mx9dj4qd` source-verification notes to locate obfuscated symbols that need updating.
- This repository does not farm ranked matches; it only runs in offline/solo modes and automatically pauses in ranked matches (built-in, cannot be disabled).
