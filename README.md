# PokéBonk Auto-Bot & Autonomous Progression Planner

An offline/solo AFK farming bot **and** dynamic, menu-only progression planner for **PokéBonk Desktop**.

In addition to in-run combat, movement, looting, catching, Rift automation, Casino betting, and card selection, this fork adds a full **4-tab Progression Planner (`🏆 Planner`)** that dynamically scans your live game screens — **The League**, **Achievements (Stardust)**, **Builds**, and **Lab** — with zero hardcoded Pokémon, unlock rules, or build lists, and can autonomously plan and launch Classic runs toward your active goal.

> **Offline / Solo only:** The bot automatically pauses in Ranked, Co-op, and Duel modes (built-in and cannot be disabled).

---

## Highlights & Major Additions

### Two Draggable Overlay Panels
- **`🏆 Planner` (Menu-Only, toggle with `F1`)**: Visible only in menus / post-run (automatically hides during runs) so your gameplay screen stays unobstructed.
- **`PokéBonk Bot` (Always available, toggle with `F2` / `F7`)**: Real-time combat/farming controls, goal tuning, run stats, live log, and a global Stop button whenever an Auto-Run loop is active.

### 1. One-Click Multi-Screen & Smart Manual Scanning
- **`🔍 Scan All Screens`**: Automatically cycles through all 4 screens in exact tab order — **League → Dust (Achievements) → Builds → Lab** — selecting each Planner tab as it scans, then returns to the Main Menu and switches back to the **🏆 League** tab. Runs only when explicitly triggered (or when starting an Auto-Run with empty data), never on startup.
- **Smart Auto-Navigating Manual Scans**: Each tab has its own dedicated scan button (**Auto-Scan League**, **Auto-Scan Achievements**, **Scan Active Pokémon** / **Scan All Pokémon**, **Auto-Scan Lab**). If you're not already on the right screen, it checks whether you're on the Main Menu (or returns to the Main Menu first) and navigates directly to the required screen before scanning.
- **2-Click Cache Reset (`↺`)**: Requires a confirmation click (`Clear?`) so you never accidentally wipe scanned data.

### 2. `🏆 League` Tab — Criteria-Aware Roadmap & PokéAPI Resolver
- **3 Clean Goal Modes**: **`🏆 100% League`**, **`✨ All Shinies`**, and **`🎯 Custom`** (with Pokémon & `Shiny <Pokémon>` autocomplete plus freeform goals like `Heal 7000` or `Rocky Desert Hard`), with pinnable quick-switch targets (`+Pin`).
- **PokéAPI `"???"` Resolution**: Locked `"???"` League tiles that expose a National Dex number (from text `#N`, attributes, or sprite filenames) are automatically resolved to their real Pokémon names via a single cached PokéAPI species fetch (`localStorage`, 30-day TTL).
- **Multi-Criteria Separation & Cross-Matching**: Reads strictly the top `CHALLENGE TO ADD IT TO YOUR LEAGUE` block (ignoring lower boilerplate and ALL-CAPS headers), splits multi-part challenges into individual criteria (dynamically learned maps from `WHERE ITS LINE LIVES`, difficulty, region `Gen N · Region`, Pokémon class `CLASS: Beacon`, elemental types, required vs. parenthetical hint partners, status/mechanic tags, one-run constraints), cross-matches compatible challenges, boosts locked Build teacher Pokémon (`🔧 Build Teacher`), prefers Pokémon with complete scanned Build Plans on tough runs, and ranks each unlocked Pokémon by its **best mutually-compatible single-run cluster**.
- **Habitat-Aware Catch & Shiny Routing + Optional Auto-Wanted (`🏷 Auto-Wanted`)**: Captures `WHERE ITS LINE LIVES` habitat maps and green `"Ready! 100%"` catchable states, automatically picks the highest-overlap map for both **Ready-to-Catch** (`catchMaps`) and **Missing Shinies** (`shinyMaps` in `All Shinies` / `Shiny <Pokémon>`), offers 1-click **`🏷 Look for it`** and **`✨ <Map>`** buttons in **Catch/Shiny**, and optionally auto-marks the Wanted target before Catch/Shiny Auto-Runs.
- **Optional League ↔ Dust Double-Dipping (`🔗 Dust Combo`)**: Toggleable cross-scoring that boosts League runs which also advance compatible Stardust achievements (and Dust runs that also advance League unlocks), with direct `🔧` jump buttons to open a Pokémon's Build Plan.
- **Fast Event-Driven Scanning & Instant Tab Switching**: Uses a live `MutationObserver` to advance immediately as each detail panel settles, pre-compiled regex indexing + memoized analysis for zero-lag tab switches, live `PROGRESS X/Y` HUD verification, and throttled async `requestAnimationFrame` full-UI updates while scanning.
- **Visual Roadmap & Top 3 Choices**: Shows a Goal Progress Banner, **Top 3 distinct `Play: <Pokémon>` choices** (grouped strictly by Play Pokémon; Auto-Run always runs `#1`), and a full connected **Progression Timeline** of all following choices.
- **`📋 Summary` / `🔎 Full Detail` Toggle**: Switch all League lists (**Roadmap**, **Best Runs**, **By Pokémon**, **Doable**, **Catch/Shiny**, **Blocked**) between compact summaries and full breakdowns showing every separated criterion, cross-matched synergies, build teacher demand, Dex `#`, types, progress, and blockers.

### 3. `⭐ Dust` Tab — Stardust Grind, Mutable Achievements & Auto-Claim
- **Grind Focus Strategies**: Choose between **`Best Value`**, **`Most Dust`**, **`Almost Done`**, and **`Best Partner Combo`**, plus **`Skip One-Run`** and **`Doable Only`** filters.
- **Top 3 Dust Choices**: Recommends 3 distinct optimal Stardust runs with one-click **`🎯 Tune`** or **`▶ Auto-Run #1`**.
- **Mutable Achievements (`🔇` / `🔊`)**: Mute hard or misleading achievements individually so they are excluded from Dust rankings and Auto-Run, with a **`🔇 Muted (N)`** view and **`Unmute All`**.
- **Auto-Claim Achievements**: Automatically claims completed achievements on the Achievements screen and between Auto-Runs (toggleable).

### 4. `🔧 Builds` Tab — Non-Destructive Build Scanner & Complete Build Auto-Run
- **Popup-Aware Scanning**: Stays strictly on **My Builds**, filters to **With a build**, opens each Pokémon's build popup, cycles through every individual plan (between `Active plan` and `+ New`), inspects all 5 categories (**Moves**, **Vitamins**, **Fusions**, **Items**, **Relics**), reads all warning banners and per-item locked/missing states, and closes cleanly with `Esc` without modifying your builds.
- **Two Manual Build Scans**: **`Scan Active Pokémon`** (inspects only the currently active/open Pokémon) and **`Scan All Pokémon`** (iterates every Pokémon with a build from index `0`). Passive background build scanning is disabled to prevent false positives.
- **Structured Build Sheet & Blocker Cross-Linking**: Select any scanned Pokémon and any of its plans (or use its in-game Selected Plan) to view a color-coded Build Sheet by category with direct links to missing teacher Pokémon (`🔓 Roadmap: <Pokémon>`) and Lab unlocks (`🧪 N Lab`).
- **`▶ Complete Build` Auto-Run**: Automatically unlocks missing League teacher Pokémon first, then farms Stardust and buys missing Lab items for the selected build.

### 5. `🧪 Lab` Tab — Lab Scanner, Wallet Awareness & Optional Auto-Upgrader
- Scans all Lab tabs and upgrades, reads your live Stardust wallet, and shows `✓ Can Buy` vs `⭐ Farm +X Dust` (clickable jump to the Dust tab) plus clickable **`🔧 <Pokémon>`** chips showing every scanned Build that uses each Lab upgrade.
- Automatically syncs newly unlocked League Pokémon and newly purchased Lab upgrades back into your cached Builds immediately without needing a manual rescan.
- **Optional Auto-Buy Lab Upgrades**: Toggleable between Auto-Runs (`Build Only` / `Build → Best ROI` / `Best ROI` / `Cheapest`) so your Stardust is spent only when you want it to be.

### 6. Smarter In-Run Automation, Pre-Exit Fusion, Live Build Guide & Telemetry
- **Pre-Exit Move Fusion (`Fuse moves before leaving zone`)**: Linearly ramps fusion urgency from `0% → 100%` as zone time approaches `0:00` (and elevates at max attacks or portal open): progressively boosts move power-ups up to `+9,000` on the top standalone pair approaching Lv 8, targets Bill's Fusion Machine with high priority, delays portal exit until fused (at safe HP), and explores unvisited map sectors to locate Bill — while strictly yielding to **Bosses**, **Catching Pokémon**, and **Low-HP Flee**.
- **Configurable Modal Choices (`Ditto`, `Fossil`, `Dojo / Porygon / Nest`, `Bill`, `Blessings`)**:
  - **Ditto Copy**: `Smart (Plan > Prio > Rarity)`, `Build Plan First`, `Highest Rarity`, `Damage / Crit / Spd`, `Gold / XP / Luck`, `HP / Armor / Sustain`, or `Manual (let me pick)`.
  - **Fossil (Aerodactyl)**: `Smart (HP-aware)`, `Always Option #1`, `Always Option #2`, or `Skip (save HP)`.
  - **Dojo / Porygon / Nest**: `Smart (HP-aware)`, `Safe (avoid risk)`, or `Risky (max reward)`.
  - **Smart Meowth Shop, Relics, Poké Balls & Blessings**: Cross-checks your matched active Build Plan (`+14,000` for items, `+10` tier for relics, planned fusion priority at Bill's Machine), skips Meowth Shop in **`Gold Hoarder`** mode, and feeds active challenge criteria into Altar Blessings.
- **Live Build-Guided View (`🧭 Build Guide`)**: Collapsible live HUD inside `PokéBonk Bot` that appears strictly when a scanned Build Plan matches your run's selected Pokémon (and stays hidden otherwise). Shows your **Next Best Action** (e.g. `⚡ Fuse Now` with Bill distance/compass, `➕ Pick Move` highlighting `★` fusion ingredients, or `🔼 Level for Fusion`), a **Boss Summon vs. Fusion countdown**, a **MissingNo. warning** if current Lv 8 moves only fuse into MissingNo., equipped move levels, target fusions, and remaining plan gear.
- **Goal-Tailored Run Pacing**: Tuning or Auto-Running dynamically adapts run pacing — **`Catch / Shiny`** extends runs (`bossAtMin = 2`, `stayAtPortal = true`, `portalLeaveHp = 30`, `freeCage = true`, `rifts = true`), **`Fast Runs`** rushes exits (`bossAtMin = 10`, `stayAtPortal = false`, `rifts = false`), and **`Heal / Survive / Gold / One-Run`** maximizes survival time — and cleanly snapshots/restores all settings when cleared.
- **Live Active-Challenge HUD (`#pb-goal-hud`)**: Compact banner inside `PokéBonk Bot` that stays visible during runs (while `🏆 Planner` hides), showing your active goal, partner/map/plan, criteria tags, and queue count.
- **Auto-Run League Pokémon & Build Plan Auto-Selector**: Before launching Classic, Auto-Run opens **The League** using the same navigation as League Scan to select the planner's Pokémon (and selects any configured Build Plan pill/dropdown). League DOM scanning is strictly manual (never runs passively in the background) to avoid false positives.
- **Multi-Goal Playlist (`📋 Goal Queue`)**: Append milestones via **`+Queue`** across **League**, **Dust**, and **Builds** (e.g. *Complete Charmander Build → 100% League → All Shinies*), reorder or remove items, and launch with **`▶ Run Queue`** — when one milestone finishes, Auto-Run seamlessly advances to the next.
- **Rolling Run History & Real Stardust/Hour Telemetry (`📈 Run History`)**: Located in the **🧪 Lab** tab, records your last 25 completed runs (Pokémon, map, duration, kills, Stardust gained, unlocks, shinies) and calculates real **Dust/hr** and average run duration.
- **Startup Safety & Controls**: Both `Auto-Run` and `Auto-Restart` reset to **OFF** on every launch; dedicated **`⏹ Stop`** buttons sit in the Planner banner, collapsed header, and main Bot panel (and `F10` off stops Auto-Run). Includes **`📊 Last Run`** delta summary, optional **`🔁 Auto-Rotate`** (rotates after 3 zero-progress runs), and optional **`Boost cards for active challenge criteria`**.

### 7. Zero-Dependency Modular Architecture, Live Hot-Reload & Web Userscript Parity
- **`src/` Modules + `build.mjs` + Live Hot-Reload**: Organized into 8 focused zero-dependency modules under `src/` (`01-core.js` through `08-bootstrap.js`). `launcher.mjs` assembles them live in memory on launch, watches `src/` for edits (or press **`R`** in the console) to **hot-reload the bot live inside the running game** with syntax validation, and automatically tears down both overlay panels if the launcher console is closed (instant on `Ctrl+C`, ~7.5s heartbeat timeout on hard close).
- **Web Userscript Parity (`web-userscript/pokebonk-afk.user.js` v2.8.6)**: Updated with Goal Mode card/shop scoring, Gold Hoarder Meowth Shop skip, Build-Plan-aware Rift Relic priority, and `F2` panel collapse/expand alongside `F8` / `F9`.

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

Not using the desktop client and only playing in the browser on pokebonk.com? Install the [Tampermonkey](https://www.tampermonkey.net/) extension, then one-click install the userscript version:

**[Click here to install pokebonk-afk 2.7.9](https://cdn.jsdelivr.net/gh/Hrh97/pokebonk-bot@b1ca9ab89e83607d50cd689f27f73953e6c0f24d/web-userscript/pokebonk-afk.user.js)** (Tampermonkey will automatically pop up the install page)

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
