// Zero-dependency smoke test suite for PokéBonk Auto-Bot & Progression Planner.
// Run with: node test.mjs
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { Script, createContext } from 'node:vm';
import { existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { assembleBot } from './build.mjs';

const here = dirname(fileURLToPath(import.meta.url));
let passed = 0;

function test(name, fn) {
  try {
    fn();
    passed++;
    console.log(`  ✓ ${name}`);
  } catch (e) {
    console.error(`  ✗ ${name}\n    ${e?.stack || e}`);
    process.exitCode = 1;
  }
}

// Lightweight browser DOM + storage mock so the assembled IIFE executes cleanly in Node
function createMockBrowser(initialStorage = {}) {
  const store = new Map(Object.entries(initialStorage));
  const localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
    clear: () => store.clear(),
  };
  const makeEl = (tag = 'div') => {
    const cls = new Set();
    const el = {
      tagName: String(tag).toUpperCase(),
      id: '',
      className: '',
      style: {},
      dataset: {},
      children: [],
      textContent: '',
      innerText: '',
      value: '',
      options: [],
      offsetParent: {},
      isConnected: true,
      classList: {
        add: (...a) => a.forEach((c) => cls.add(c)),
        remove: (...a) => a.forEach((c) => cls.delete(c)),
        toggle: (c, f) => (f === undefined ? (cls.has(c) ? cls.delete(c) : cls.add(c)) : (f ? cls.add(c) : cls.delete(c))),
        contains: (c) => cls.has(c),
      },
      appendChild(c) { this.children.push(c); return c; },
      remove() { this.isConnected = false; },
      querySelector: () => makeEl('div'),
      querySelectorAll: () => [],
      addEventListener: () => {},
      removeEventListener: () => {},
      getBoundingClientRect: () => ({ left: 0, top: 0, right: 200, bottom: 200, width: 200, height: 200 }),
      getContext: () => ({
        clearRect() {}, fillRect() {}, strokeRect() {}, beginPath() {}, arc() {}, fill() {}, stroke() {},
        moveTo() {}, lineTo() {}, save() {}, restore() {}, setLineDash() {},
      }),
      click() {},
    };
    return el;
  };
  const byId = new Map();
  const document = {
    readyState: 'complete',
    body: makeEl('body'),
    documentElement: {
      appendChild(node) { if (node?.id) byId.set(node.id, node); return node; },
    },
    createElement: (tag) => makeEl(tag),
    getElementById: (id) => byId.get(id) || null,
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener: () => {},
    removeEventListener: () => {},
  };
  const timers = [];
  const win = {
    document,
    localStorage,
    innerWidth: 1280,
    innerHeight: 720,
    performance: { now: () => Date.now() },
    Date,
    Math,
    Set,
    Map,
    WeakMap,
    WeakSet,
    Promise,
    JSON,
    URL,
    Blob,
    RegExp,
    Array,
    Object,
    Number,
    String,
    Boolean,
    Error,
    console: { log() {}, warn() {}, error() {} },
    MutationObserver: class { observe() {} disconnect() {} },
    requestAnimationFrame: (fn) => setTimeout(fn, 0),
    addEventListener: () => {},
    removeEventListener: () => {},
    setInterval: (fn, ms) => { const id = { fn, ms, cleared: false }; timers.push(id); return id; },
    clearInterval: (id) => { if (id) id.cleared = true; },
    setTimeout: () => 0,
    clearTimeout: () => {},
    fetch: () => Promise.resolve({ ok: false, json: async () => ({}) }),
  };
  win.window = win;
  win.globalThis = win;
  return { win, store, timers };
}

console.log('PokéBonk Bot — Zero-Dependency Smoke Tests');

const botSrc = assembleBot(here);

test('src/ assembles cleanly and compiles with valid JS syntax', () => {
  assert.ok(botSrc.length > 50000, 'assembled script should be non-trivial');
  assert.equal(existsSync(join(here, 'bot.js')), false, 'legacy root bot.js should remain removed');
  new Script(botSrc, { filename: 'pokebonk-bot.js' });
});

test('bootstraps cleanly, enforces startup safety, and pauses in Ranked/Co-op/Duel', () => {
  const { win } = createMockBrowser({
    'pbBot.settings.v4': JSON.stringify({ autoPlan: 'league', autoRestart: true, fuseBeforeLeave: false }),
  });
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;
  assert.ok(bot && typeof bot.frame === 'function' && typeof bot.stop === 'function');
  assert.equal(bot.cfg.autoPlan, null, 'autoPlan must reset to null on startup');
  assert.equal(bot.cfg.autoRestart, false, 'autoRestart must reset to false on startup');
  assert.equal(bot.cfg.fuseUrgency, 'off', 'legacy fuseBeforeLeave=false migrates to fuseUrgency=off');

  const rankedRun = {
    meta: { ticket: { id: 'r1', ranked: true } }, state: 'play', stage: 1, stageTime: 10,
    player: { pos: { x: 0, z: 0 }, hp: 100, maxHp: 100, grounded: true, moves: [] },
    enemies: { n: 0, alive: [], x: [], z: [] },
    interactables: { list: [] },
    pickups: { n: 0, alive: [], kind: [], x: [], z: [] },
  };
  const input = { keys: new Set(), pressed: new Set(), stickX: 0, stickY: 0 };
  bot.frame(rankedRun, input);
  assert.match(bot.state.reason, /ranked/i, 'must classify ranked ticket cleanly');
  bot.stop();
  assert.equal(win.__pbBot, null, 'stop() must clear window.__pbBot');
});

test('tracks map exploration, dodges boss AoE telegraphs, and picks corridor secondary goals', () => {
  const { win } = createMockBrowser();
  win.document.documentElement.dataset = {};
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;

  const input = { keys: new Set(), pressed: new Set(), stickX: 0, stickY: 0 };
  const makeRun = (overrides = {}) => ({
    state: 'play', stage: 1, stageTime: 400, time: 400, gold: 200,
    terrain: { walkLim: 90 },
    player: { pos: { x: 0, z: 0 }, hp: 100, maxHp: 100, level: 20, grounded: true, species: 'Charmander', moves: [] },
    enemies: { n: 0, alive: [], x: [], z: [], radius: [], flags: [], dying: [], charm: [] },
    interactables: { list: [], chestCost: () => 50, cageCost: () => 60 },
    pickups: { n: 0, alive: [], kind: [], x: [], z: [] },
    ...overrides,
  });

  // 1) Overarching Boss Summon at (60, 0) with a Free Great Ball at (15, 2) -> Direct-trajectory goal: must NOT detour for sidegoals!
  const run1 = makeRun({
    interactables: {
      list: [
        { kind: 'boss', x: 60, z: 0, used: false },
        { kind: 'freechest', x: 15, z: 2, used: false },
      ],
      chestCost: () => 50, cageCost: () => 60,
    },
  });
  bot.frame(run1, input);
  assert.ok(bot.state.exploredSeen.size >= 1, 'should mark visited map sector(s) on frame 1');
  assert.equal(bot.state.target, 'boss', 'primary target should remain boss summon');
  assert.equal(bot.state.subTarget, '', 'direct-trajectory Boss Summon must not detour for sidegoals');
  assert.ok(input.stickX > 0.5, 'should steer straight toward +X Boss Shrine');

  // 2) Boss AoE telegraph right on top of player -> triggers hazard escape dash (when not ignoring hazards on full HP)
  bot.cfg.ignoreDangerFullHp = false;
  bot.state.lastDodge = 0;
  input.stickX = 0; input.stickY = 0; input.pressed.clear();
  const run2 = makeRun({
    stageTime: 100,
    hazards: [{ x: 0.5, z: 0, r: 6 }],
  });
  bot.frame(run2, input);
  assert.ok(input.pressed.has('ShiftLeft'), 'should trigger ShiftLeft dash to escape boss AoE telegraph');
  bot.stop();
});

test('Gold Reserve holds paid Poké Balls for unvisited Meowth Shop & Smart Magnet holds early Magnets', () => {
  const { win } = createMockBrowser();
  win.document.documentElement.dataset = {};
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;
  const input = { keys: new Set(), pressed: new Set(), setStick() {} };

  // Unvisited Meowth Shop + Paid Chest (cost 50, gold 100 < 50 + 140 reserve) + early Magnet with 2 XP orbs
  const run = {
    state: 'play', stage: 1, stageTime: 60, time: 60, gold: 100,
    terrain: { walkLim: 90 },
    player: { pos: { x: 0, z: 0 }, hp: 100, maxHp: 100, level: 5, grounded: true, species: 'Charmander', moves: [] },
    enemies: { n: 0, alive: [], x: [], z: [], radius: [], flags: [], dying: [], charm: [] },
    interactables: {
      list: [
        { kind: 'chest', x: 8, z: 0, used: false },
        { kind: 'meowth', x: 40, z: 0, used: false },
      ],
      chestCost: () => 50, cageCost: () => 60,
    },
    pickups: {
      n: 3,
      alive: [1, 1, 1],
      kind: [3, 0, 0], // magnet + 2 xp
      x: [6, 30, 35],
      z: [0, 30, 35],
    },
  };
  bot.frame(run, input);
  assert.notEqual(bot.state.target, 'chest', 'Gold Reserve must hold paid chest before Meowth Shop');
  assert.notEqual(bot.state.target, 'magnet', 'Smart Magnet must hold early Magnet when XP orbs < smartMagnetMinXp (150)');
  assert.equal(bot.state.target, 'meowth', 'should prioritize Meowth Shop over held paid chest/magnet');
  bot.stop();
});

test('Fusion urgency & Rush Bill at max work independently', () => {
  const { win } = createMockBrowser();
  win.document.documentElement.dataset = {};
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;
  const input = { keys: new Set(), pressed: new Set(), setStick() {} };

  // Turn timer urgency OFF, keep Rush Bill at 'allMaxed' -> Bill must still be prioritized when all 2 slots are Lv 8!
  bot.cfg.fuseUrgency = 'off';
  bot.cfg.fuseBeforeLeave = false;
  bot.cfg.billRushMode = 'allMaxed';
  const run = {
    state: 'play', stage: 1, stageTime: 30, time: 30, gold: 0,
    terrain: { walkLim: 90 },
    player: {
      pos: { x: 0, z: 0 }, hp: 100, maxHp: 100, level: 25, grounded: true, species: 'Charmander',
      moveSlots: 2,
      moves: [
        { def: { id: 'ember', name: 'Ember', arch: 'proj' }, level: 8 },
        { def: { id: 'firespin', name: 'Fire Spin', arch: 'vortex' }, level: 8 },
      ],
    },
    enemies: { n: 0, alive: [], x: [], z: [], radius: [], flags: [], dying: [], charm: [] },
    interactables: {
      list: [{ kind: 'bill', x: 35, z: 0, used: false }],
      chestCost: () => 50, cageCost: () => 60,
    },
    pickups: { n: 0, alive: [], kind: [], x: [], z: [] },
  };
  bot.frame(run, input);
  assert.match(bot.state.target, /^bill/i, 'Rush Bill at max must target Bill even when timer curve is Off');
  bot.stop();
});

test('Portal stays Goal #1 when open and Portal Camp keeps a softened tight leash', () => {
  const { win } = createMockBrowser();
  win.document.documentElement.dataset = {};
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;
  const input = { keys: new Set(), pressed: new Set(), stickX: 0, stickY: 0 };

  // 1) Normal portal exit (not Portal Camp): Portal stays Goal #1 and ignores any sidegoal (nearby free chest / pickups)
  bot.cfg.stayAtPortal = false;
  const runOpen = {
    state: 'play', stage: 1, stageCleared: true, stageTime: 460, time: 460, gold: 0,
    terrain: { walkLim: 90 },
    player: { pos: { x: 0, z: 0 }, hp: 100, maxHp: 100, level: 25, grounded: true, species: 'Charmander', moves: [] },
    enemies: { n: 0, alive: [], x: [], z: [], radius: [], flags: [], dying: [], charm: [] },
    interactables: {
      list: [
        { kind: 'portal', x: 50, z: 0, used: false },
        { kind: 'freechest', x: 18, z: 1, used: false },
      ],
      chestCost: () => 50, cageCost: () => 60,
    },
    pickups: { n: 1, alive: [true], kind: [0], x: [20], z: [0] },
  };
  bot.frame(runOpen, input);
  assert.equal(bot.state.target, 'portal', 'Portal must remain Goal #1 as soon as it spawns');
  assert.equal(bot.state.primaryPos?.x, 50, 'primaryPos must stay anchored to Portal');
  assert.equal(bot.state.subTarget, '', 'actual portal exit must ignore any sidegoal');

  // 2) Portal Camp: pickup at 16m from portal is outside the softened 11m leash -> stay anchored to Portal!
  bot.cfg.stayAtPortal = true;
  bot.cfg.portalLeaveHp = 35;
  const runCamp = {
    ...runOpen,
    player: { ...runOpen.player, pos: { x: 48, z: 0 }, hp: 90, maxHp: 100 },
    interactables: {
      list: [{ kind: 'portal', x: 50, z: 0, used: false }],
      chestCost: () => 50, cageCost: () => 60,
    },
    pickups: { n: 1, alive: [1], kind: [6], x: [34], z: [0] }, // candy 16m from portal (> 11m softened leash)
  };
  bot.frame(runCamp, input);
  assert.match(bot.state.target, /^Portal Camp/i, 'should stay in Portal Camp');
  assert.equal(bot.state.subTarget, '', 'should not leave default 11m portal leash for 16m pickup');

  // With campNoDmgExpand=true (default) & portalCampLeash=20m: starts tight (5m), expands to 20m after 25s undamaged, snaps back on hit!
  bot.cfg.portalCampLeash = 20;
  bot.cfg.campNoDmgExpand = true;
  bot.frame(runCamp, input);
  assert.equal(bot.state.subTarget, '', 'at 0s undamaged, dynamic camp leash starts tight (5m) and ignores 16m pickup');

  bot.state.lastDmgAt = win.performance.now() - 26000;
  bot.frame(runCamp, input);
  assert.match(bot.state.target, /^Portal Camp/i, 'should stay in Portal Camp');
  assert.equal(bot.state.subTarget, 'candy', 'after 26s without damage, leash expands to 20m and grabs 16m pickup');

  // Taking damage snaps the leash right back to 5m!
  bot.frame({ ...runCamp, player: { ...runCamp.player, hp: 82 } }, input);
  assert.equal(bot.state.subTarget, '', 'taking damage should immediately snap camp leash back to 5m');

  // With campNoDmgExpand=false: uses full 20m portalCampLeash immediately regardless of damage
  bot.cfg.campNoDmgExpand = false;
  bot.frame({ ...runCamp, player: { ...runCamp.player, hp: 82 } }, input);
  assert.equal(bot.state.subTarget, 'candy', 'campNoDmgExpand=false should use fixed 20m leash immediately');
  bot.stop();
});

test('Closed-loop Run Tempo, Challenge Gold Floor, and Multi-Hop Pre-Exit Route Chaining work together', () => {
  const { win } = createMockBrowser();
  win.document.documentElement.dataset = {};
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;
  const input = { keys: new Set(), pressed: new Set(), stickX: 0, stickY: 0 };

  // 1) Multi-Hop Pre-Exit Route: Portal at (60, 0), Magnet at (12, 0), Bill at (35, 0) -> shortest order Magnet -> Bill -> Portal!
  bot.cfg.stayAtPortal = false;
  bot.cfg.fuseUrgency = 'linear';
  bot.cfg.billRushMode = 'allMaxed';
  const runMulti = {
    state: 'play', stage: 1, stageCleared: true, stageTime: 480, time: 480, gold: 400,
    terrain: { walkLim: 90 },
    player: {
      pos: { x: 0, z: 0 }, hp: 100, maxHp: 100, level: 28, grounded: true, species: 'Charmander',
      moveSlots: 2,
      moves: [
        { def: { id: 'ember', name: 'Ember', arch: 'proj' }, level: 8 },
        { def: { id: 'firespin', name: 'Fire Spin', arch: 'vortex' }, level: 8 },
      ],
    },
    enemies: { n: 0, alive: [], x: [], z: [], radius: [], flags: [], dying: [], charm: [] },
    interactables: {
      list: [
        { kind: 'portal', x: 60, z: 0, used: false },
        { kind: 'bill', x: 35, z: 0, used: false },
      ],
      chestCost: () => 50, cageCost: () => 60,
    },
    pickups: { n: 1, alive: [1], kind: [3], x: [12], z: [0] }, // saved magnet at (12, 0)
  };
  bot.frame(runMulti, input);
  assert.equal(bot.state.target, 'portal', 'Portal stays Goal #1 during multi-hop pre-exit chain');
  assert.equal(bot.state.stageMemory.route.length, 3, 'stageMemory.route should chain Magnet -> Bill -> Portal');
  assert.equal(bot.state.stageMemory.route[0].x, 12, 'first hop should be nearer Magnet');
  assert.equal(bot.state.stageMemory.route[1].x, 35, 'second hop should be Bill');
  assert.equal(bot.state.stageMemory.route[2].x, 60, 'final hop should be Portal');

  // 2) Struggling Run Tempo (early-death history + low HP) skips risky cursed altar & Challenge Gold Floor protects target gold
  bot.state.historyWeakRun = true;
  const runStruggle = {
    state: 'play', stage: 2, stageCleared: false, stageTime: 220, time: 220, gold: 520,
    terrain: { walkLim: 90 },
    player: { pos: { x: 0, z: 0 }, hp: 40, maxHp: 100, level: 6, grounded: true, species: 'Charmander', moves: [] },
    enemies: { n: 0, alive: [], x: [], z: [], radius: [], flags: [], dying: [], charm: [] },
    interactables: {
      list: [
        { kind: 'cursed', x: 10, z: 0, used: false },
        { kind: 'chest', x: 8, z: 0, used: false }, // costs 50 -> 520 - 50 = 470 < 500 goldFloor -> must skip!
      ],
      chestCost: () => 50, cageCost: () => 60,
    },
    pickups: { n: 0, alive: [], kind: [], x: [], z: [] },
  };
  bot.frame(runStruggle, input);                  // Initialize runStruggle first (new run resets transient flags)
  bot.state.activeGoldTarget = 500;               // HUD live loop sets active unmet Gold challenge threshold
  bot.frame(runStruggle, input);
  assert.equal(bot.state.runTempo.tier, 'struggling', 'low HP + weak history + low level should classify tempo as struggling');
  assert.notEqual(bot.state.target, 'cursed', 'struggling tempo must skip risky cursed altars');
  assert.notEqual(bot.state.target, 'chest', 'Challenge Gold Floor must prevent dropping below 500g');
  bot.stop();
});

test('Altar travel picks corridor secondary goal & Portal Camp keeps Ult retreat as tethered secondary', () => {
  const { win } = createMockBrowser();
  win.document.documentElement.dataset = {};
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;
  const input = { keys: new Set(), pressed: new Set(), stickX: 0, stickY: 0 };

  // 1) Walking toward an Altar at (45, 0) with a Chest Key on the way at (14, 1) -> Altar Goal #1, Key Goal #2
  const runAltar = {
    state: 'play', stage: 1, stageCleared: false, stageTime: 60, time: 60, gold: 0,
    terrain: { walkLim: 90 },
    player: { pos: { x: 0, z: 0 }, hp: 100, maxHp: 100, level: 10, grounded: true, species: 'Charmander', moves: [] },
    enemies: { n: 0, alive: [], x: [], z: [], radius: [], flags: [], dying: [], charm: [] },
    interactables: {
      list: [{ kind: 'altar', x: 45, z: 0, r: 3, used: false }],
      chestCost: () => 50, cageCost: () => 60,
    },
    pickups: { n: 1, alive: [1], kind: [7], x: [14], z: [1] }, // chestkey at (14, 1)
  };
  bot.frame(runAltar, input);
  assert.equal(bot.state.target, 'altar', 'Altar must stay Goal #1 while approaching');
  assert.equal(bot.state.primaryPos?.x, 45, 'primaryPos must stay anchored to Altar');
  assert.equal(bot.state.subTarget, 'chestkey', 'on-the-way pickup should run as Secondary Goal');

  // 2) While Portal Camping, an active Ult retreat stays Secondary Goal tethered to Portal Camp (Goal #1)!
  bot.cfg.stayAtPortal = true;
  bot.cfg.portalLeaveHp = 35;
  const runCampUlt = {
    ...runAltar,
    stageCleared: true, stageTime: 500, time: 500,
    player: { ...runAltar.player, pos: { x: 42, z: 0 }, hp: 90, maxHp: 100 },
    interactables: { list: [{ kind: 'portal', x: 50, z: 0, used: false }], chestCost: () => 50, cageCost: () => 60 },
    pickups: { n: 0, alive: [], kind: [], x: [], z: [] },
  };
  bot.frame(runCampUlt, input);                   // Enter Portal Camp
  assert.equal(bot.state.portalCamp, true);
  bot.state.escapeFrom = { x: 49, z: 0, until: Date.now() + 3000, label: 'Retreating after Ult' };
  input.stickX = 0; input.stickY = 0;
  bot.frame(runCampUlt, input);
  assert.equal(bot.state.target, 'Portal Camp', 'Portal Camp must stay Goal #1 even during Ult retreat');
  assert.equal(bot.state.subTarget, 'Retreating after Ult', 'Ult retreat must be demoted to Secondary Goal');
  assert.equal(bot.state.primaryPos?.x, 50, 'primaryPos must stay anchored to Portal');
  bot.stop();
});

test('Generalized corridors work for distant NPCs (Meowth Shop) and distant Priority Hunts (Shiny)', () => {
  const { win } = createMockBrowser();
  win.document.documentElement.dataset = {};
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;
  const input = { keys: new Set(), pressed: new Set(), stickX: 0, stickY: 0 };

  // 1) Distant Meowth Shop at (45, 0) with Rare Candy on the way at (15, 1)
  const runShop = {
    state: 'play', stage: 1, stageCleared: false, stageTime: 60, time: 60, gold: 300,
    terrain: { walkLim: 90 },
    player: { pos: { x: 0, z: 0 }, hp: 100, maxHp: 100, level: 10, grounded: true, species: 'Charmander', moves: [] },
    enemies: { n: 0, alive: [], x: [], z: [], radius: [], flags: [], dying: [], charm: [] },
    interactables: { list: [{ kind: 'meowth', x: 45, z: 0, used: false }], chestCost: () => 50, cageCost: () => 60 },
    pickups: { n: 1, alive: [1], kind: [6], x: [15], z: [1] }, // candy
  };
  bot.frame(runShop, input);
  assert.equal(bot.state.target, 'meowth', 'Meowth Shop should stay Goal #1');
  assert.equal(bot.state.subTarget, 'candy', 'on-the-way candy should be Secondary Goal');

  // 2) Distant Shiny Hunt at (20, 0) (keep=5 -> 20 > 17, cost=2.2) with Bomb right on the path at (13, 0.5) (cost=2.5)
  const runHunt = {
    ...runShop,
    interactables: { list: [], chestCost: () => 50, cageCost: () => 60 },
    enemies: { n: 1, alive: [1], x: [20], z: [0], radius: [0.5], flags: [2048], dying: [0], charm: [0] },
    pickups: { n: 1, alive: [1], kind: [4], x: [13], z: [0.5] }, // bomb
  };
  bot.frame(runHunt, input);
  assert.equal(bot.state.target, 'Shiny Pokémon', 'Shiny hunt should stay Goal #1');
  assert.equal(bot.state.subTarget, 'bomb', 'tight-corridor Bomb should be grabbed on the approach');
  bot.stop();
});

test('Main screen Stardust detection skips upgrades when Dust is too low and enables them when sufficient', () => {
  const { win } = createMockBrowser();
  const makeHudEl = (cls, txt, rect = { left: 900, top: 24, right: 1020, bottom: 56, width: 120, height: 32 }) => ({
    tagName: 'DIV',
    className: cls,
    innerText: txt,
    children: [],
    offsetParent: {},
    isConnected: true,
    closest: () => null,
    getAttribute: () => '',
    querySelector: () => null,
    getBoundingClientRect: () => rect,
  });
  let hudNodes = [
    makeHudEl('mm-progress', '74/213'),
    makeHudEl('mm-stardust-pill', '✦ 25'),
  ];
  win.document.querySelectorAll = (sel) => {
    if (/stardust|dust|currency/i.test(sel)) return hudNodes.filter((n) => /dust/i.test(n.className));
    if (/header|hud|mm-|span/i.test(sel)) return hudNodes;
    return [];
  };

  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;

  assert.equal(bot.state.readCurrentStardust(), 25, 'should detect 25 Stardust from main screen HUD');
  const lowChk = bot.state.evalStardustForUpgrades();
  assert.equal(lowChk.skipAll, true, '25 Stardust (< 50 floor) should skip both Build and Lab upgrades');
  assert.equal(lowChk.canUpgradeBuild, false);
  assert.equal(lowChk.canUpgradeLab, false);

  // Simulate post-claim balance jump to 1,250 Stardust on Main Screen
  hudNodes = [makeHudEl('mm-stardust-pill', '1,250 Stardust')];
  assert.equal(bot.state.readCurrentStardust(), 1250, 'should detect updated 1,250 Stardust balance');
  const okChk = bot.state.evalStardustForUpgrades();
  assert.equal(okChk.skipAll, false, '1,250 Stardust should allow pre-run Build & Lab upgrades');
  assert.equal(okChk.canUpgradeBuild, true);
  assert.equal(okChk.canUpgradeLab, true);
  bot.stop();
});

test('Scanned builds preserve exact item lists while background progress updates only item states', () => {
  const initialCache = {
    updatedAt: Date.now(),
    mons: {
      charmander: { id: 'charmander', name: 'Charmander', unlocked: true },
      slugma: { id: 'slugma', name: 'Slugma', unlocked: false },
    },
    achs: {},
    lab: {
      metronome: { id: 'metronome', name: 'Metronome', level: 1, maxLevel: 1, maxed: true, cost: 300 },
      stormboost: { id: 'stormboost', name: 'Storm Boost', level: 2, maxLevel: 5, maxed: false, cost: 200 },
    },
    builds: {
      'charmander::mainplan': {
        id: 'charmander::mainplan',
        name: 'Main Plan',
        partner: 'Charmander',
        partnerKey: 'charmander',
        selected: true,
        domScanned: true,
        warnings: ['Magma Storm taught by Slugma, who isn\'t in your League yet.', 'Metronome is locked: it won\'t show up in Poké Balls.'],
        items: [
          { key: 'fireblast', name: 'Fire Blast', kind: 'move', owned: true, locked: false, cost: 0 },
          { key: 'magmastorm', name: 'Magma Storm', kind: 'move', owned: false, locked: true, cost: 0, warnReason: 'Magma Storm taught by Slugma, who isn\'t in your League yet.' },
          { key: 'metronome', name: 'Metronome', kind: 'item', owned: false, locked: true, cost: 300, warnReason: 'Metronome is locked: it won\'t show up in Poké Balls.' },
        ],
      },
    },
    meta: { runs: 1, maps: [], diffs: [], played: ['charmander'] },
  };
  // Also inject a game save blob with spurious moves/items to ensure background hooks never alter scanned builds
  const { win } = createMockBrowser({
    'pbBot.leagueCache.v2': JSON.stringify(initialCache),
    'gameSave': JSON.stringify({
      builds: {
        charmander: { name: 'Main Plan', moves: ['JunkMove', 'ExtraMove'], items: ['SpuriousItem'] },
      },
    }),
  });
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;
  bot.state.refreshPlannerCache?.();
  const saved = JSON.parse(win.localStorage.getItem('pbBot.leagueCache.v2'));
  const planKeys = Object.keys(saved.builds || {});
  assert.deepEqual(planKeys, ['charmander::mainplan'], 'must not add phantom plans from gameSave');
  const items = saved.builds['charmander::mainplan'].items;
  assert.deepEqual(items.map((i) => i.name), ['Fire Blast', 'Magma Storm', 'Metronome'], 'scanned build item list must remain strictly unchanged');
  assert.equal(items.find((i) => i.name === 'Metronome').owned, true, 'owned Lab item should flip to owned state');
  assert.equal(items.find((i) => i.name === 'Metronome').locked, false, 'owned Lab item should flip to unlocked state');
  assert.equal(items.find((i) => i.name === 'Magma Storm').locked, true, 'locked move must NOT be unlocked by unrelated Lab upgrade');
  bot.stop();
});

test('Fail & Win diagnosis adjusts Difficulty/Boss Seals strictly after N consecutive same results', () => {
  const { win } = createMockBrowser();
  win.document.documentElement.dataset = {};
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;

  bot.cfg.autoAdjustStreak = 3;
  bot.cfg.runDifficulty = 'nightmare';
  bot.cfg.bossSeals = 3;
  bot.state.actualRunDiff = 'nightmare';

  // 1) 2 consecutive early deaths must NOT adjust yet (threshold N = 3)
  const lossEarly = { state: 'over', stage: 1, time: 95, bossSpawned: false, stageCleared: false, player: { dead: true } };
  const smLoss = { innerText: 'Defeat\nStage 1' };
  const r1 = bot.state.diagnoseRunOutcome(lossEarly, smLoss);
  const r2 = bot.state.diagnoseRunOutcome(lossEarly, smLoss);
  assert.equal(r1.adjusted, false);
  assert.equal(r2.adjusted, false);
  assert.equal(bot.cfg.runDifficulty, 'nightmare', 'must not step down before N consecutive losses');

  // 3rd consecutive early death steps Nightmare -> Hard and resets streak to 0
  const r3 = bot.state.diagnoseRunOutcome(lossEarly, smLoss);
  assert.equal(r3.adjusted, true);
  assert.equal(bot.cfg.runDifficulty, 'hard', '3 consecutive non-boss losses should step Difficulty Nightmare -> Hard');
  assert.equal(bot.state.outcomeDiag.count, 0, 'streak counter should reset after adjustment');

  // 2) 3 consecutive Boss deaths step Boss Seals 3 -> 2 first (preserving Difficulty = Hard)
  const lossBoss = { state: 'over', stage: 2, time: 340, bossSpawned: true, stageCleared: false, player: { dead: true } };
  bot.state.diagnoseRunOutcome(lossBoss, smLoss);
  bot.state.diagnoseRunOutcome(lossBoss, smLoss);
  const rBoss3 = bot.state.diagnoseRunOutcome(lossBoss, smLoss);
  assert.equal(rBoss3.adjusted, true);
  assert.equal(bot.cfg.bossSeals, 2, '3 consecutive boss losses should step Boss Seals 3 -> 2');
  assert.equal(bot.cfg.runDifficulty, 'hard', 'boss death adjustment should dial down seals before dropping difficulty');

  // 3) Switching to 2 wins then 1 loss resets streak without adjusting
  const winRun = { state: 'over', stage: 3, time: 720, stageCleared: true, victory: true, player: { dead: false } };
  const smWin = { innerText: 'Victory!\nCleared Stage 3' };
  bot.state.diagnoseRunOutcome(winRun, smWin);
  bot.state.diagnoseRunOutcome(winRun, smWin);
  assert.equal(bot.state.outcomeDiag.count, 2);
  bot.state.diagnoseRunOutcome(lossEarly, smLoss);
  assert.equal(bot.state.outcomeDiag.streakKind, 'loss', 'loss breaks win streak');
  assert.equal(bot.state.outcomeDiag.count, 1);

  // 4) 3 consecutive wins step Difficulty Hard -> Nightmare, then next 3 wins step Boss Seals 2 -> 3
  bot.state.diagnoseRunOutcome(winRun, smWin);
  bot.state.diagnoseRunOutcome(winRun, smWin);
  const rWin3 = bot.state.diagnoseRunOutcome(winRun, smWin);
  assert.equal(rWin3.adjusted, true);
  assert.equal(bot.cfg.runDifficulty, 'nightmare', '3 consecutive wins should step Difficulty Hard -> Nightmare');
  bot.state.diagnoseRunOutcome(winRun, smWin);
  bot.state.diagnoseRunOutcome(winRun, smWin);
  const rWin6 = bot.state.diagnoseRunOutcome(winRun, smWin);
  assert.equal(rWin6.adjusted, true);
  assert.equal(bot.cfg.bossSeals, 3, '3 more consecutive wins at Nightmare should step Boss Seals 2 -> 3');
  bot.stop();
});

test('Movable decision notifications extract game icons, enforce max count, stack direction & anchor', () => {
  const { win } = createMockBrowser();
  win.document.documentElement.dataset = {};
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;

  // 1) Game icon extraction prefers real sprite/item <img> over badge <img>, and supports <canvas> snapshots
  const mockCard = {
    querySelectorAll: (sel) => {
      if (sel === 'img') return [
        { className: 'fav-badge', src: 'assets/star_badge.png', width: 14, height: 14 },
        { className: 'move-icon', src: 'assets/moves/fire_blast.png', width: 48, height: 48 },
      ];
      return [];
    },
  };
  assert.equal(bot.state.extractGameIcon(mockCard), 'assets/moves/fire_blast.png', 'should extract main move/item game icon');

  const mockCanvasCard = {
    querySelectorAll: (sel) => {
      if (sel === 'canvas') return [{ width: 32, height: 32, toDataURL: () => 'data:image/png;base64,AAA' }];
      return [];
    },
  };
  assert.equal(bot.state.extractGameIcon(mockCanvasCard), 'data:image/png;base64,AAA', 'should snapshot <canvas> game icons');

  // 2) Enforces max visible notifications and respects stack direction & anchor/custom position
  bot.cfg.notifEnabled = true;
  bot.cfg.notifMax = 2;
  bot.cfg.notifDuration = 5;
  bot.cfg.notifStack = 'up';
  bot.cfg.notifAnchor = 'bottom-left';
  bot.cfg.notifX = null;
  bot.cfg.notifY = null;
  bot.state.notifyDecision({ cat: 'Level-Up', title: 'Fire Blast', sub: 'Build Plan', el: mockCard });
  bot.state.notifyDecision({ cat: 'Shop', title: 'Loaded Dice', sub: 'Bought #1' });
  bot.state.notifyDecision({ cat: 'Ditto', title: 'Metronome', sub: 'Copy mode: smart' });
  assert.equal(bot.state.activeNotifs.length, 2, 'must enforce cfg.notifMax limit');
  assert.equal(bot.state.activeNotifs[0].title, 'Loaded Dice', 'oldest notification should be pruned');
  assert.equal(bot.state.activeNotifs[1].title, 'Metronome', 'newest notification should be retained');

  const wrap = win.document.getElementById('pb-notifs');
  assert.equal(wrap.dataset.stack, 'up', 'should apply selected stack direction');
  assert.equal(wrap.style.bottom, '14px', 'bottom-left anchor should pin bottom');
  assert.equal(wrap.style.left, '14px', 'bottom-left anchor should pin left');

  // 3) Respects disabled toggle
  bot.cfg.notifEnabled = false;
  const skipped = bot.state.notifyDecision({ cat: 'Item', title: 'Calcium', sub: 'Should skip' });
  assert.equal(skipped, null, 'disabled notifications must not emit alerts');
  bot.stop();
});

test('Complete Build & Planner tuning preserve Stay at Portal, Difficulty, Boss Seals, and never leak prior target overrides', () => {
  const initialCache = {
    updatedAt: Date.now(),
    mons: {
      charmander: { id: 'charmander', name: 'Charmander', unlocked: true },
    },
    achs: {
      kill500: { id: 'kill500', name: 'Defeat 500 Enemies', desc: 'Defeat 500 enemies', dust: 250, cur: 100, max: 500, done: false, claimed: false },
    },
    lab: {
      metronome: { id: 'metronome', name: 'Metronome', level: 0, maxLevel: 1, maxed: false, cost: 500 },
    },
    builds: {
      'charmander::main': {
        id: 'charmander::main',
        name: 'Main Plan',
        partner: 'Charmander',
        partnerKey: 'charmander',
        selected: true,
        domScanned: true,
        warnings: ['Metronome is locked'],
        items: [
          { key: 'metronome', name: 'Metronome', kind: 'item', owned: false, locked: true, cost: 500 },
        ],
      },
    },
    meta: { runs: 1, maps: [], diffs: [], played: ['charmander'] },
  };
  const { win } = createMockBrowser({ 'pbBot.leagueCache.v2': JSON.stringify(initialCache) });
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;

  // User configured Hard, 1 Seal, 50% Portal Leave HP, Stay at Portal ON, Auto-Restart OFF
  bot.cfg.runDifficulty = 'hard';
  bot.cfg.autoDifficulty = false;
  bot.cfg.bossSeals = 1;
  bot.cfg.portalLeaveHp = 50;
  bot.cfg.stayAtPortal = true;
  bot.cfg.autoRestart = false;
  bot.cfg.autoPlan = 'build';
  bot.state.recomputeAutoPlan?.();

  assert.equal(bot.cfg.stayAtPortal, true, 'Complete Build must keep Stay at Portal enabled');
  assert.equal(bot.cfg.bossSeals, 1, 'Complete Build must NOT overwrite user Boss Seals');
  assert.equal(bot.cfg.runDifficulty, 'hard', 'Complete Build must NOT overwrite user Run Difficulty');
  assert.equal(bot.cfg.autoDifficulty, false, 'Complete Build must NOT clobber autoDifficulty');
  assert.equal(bot.cfg.portalLeaveHp, 50, 'Complete Build must preserve user Portal Leave HP');
  assert.equal(bot.cfg.autoRestart, false, 'Complete Build tuning must NOT secretly flip autoRestart ON');

  // Even when Stay at Portal started OFF, Complete Build enables it (unless user manually toggled it OFF)
  bot.state.stopAutoPlan?.();
  bot.cfg.stayAtPortal = false;
  bot.cfg.autoPlan = 'build';
  bot.state.recomputeAutoPlan?.();
  assert.equal(bot.cfg.stayAtPortal, true, 'Complete Build should enable Stay at Portal for build/dust farming');
  bot.stop();
});

test('In-run quality upgrades: stage-aware drafting, slot protection, adaptive orbit, boss burst alignment, and XP cluster vacuuming', () => {
  const { win } = createMockBrowser();
  win.document.documentElement.dataset = {};
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;
  const input = { keys: new Set(), pressed: new Set(), stickX: 0, stickY: 0 };

  // 1) Stage-Aware Drafting Curve: Stage 1 favors Econ (xpGain > damage); Stage 3 favors DPS (damage > xpGain)
  const runStg1 = { stage: 1, player: { hp: 100, maxHp: 100, moveSlots: 4, moves: [{ def: { id: 'ember', name: 'Ember' } }] } };
  const runStg3 = { stage: 3, player: { hp: 100, maxHp: 100, moveSlots: 4, moves: [{ def: { id: 'ember', name: 'Ember' } }] } };
  const s1Xp = bot.state.scoreOffer({ kind: 'upVit', rarity: 1 }, 'xpGain', null, runStg1);
  const s1Dmg = bot.state.scoreOffer({ kind: 'upVit', rarity: 1 }, 'damage', null, runStg1);
  const s3Xp = bot.state.scoreOffer({ kind: 'upVit', rarity: 1 }, 'xpGain', null, runStg3);
  const s3Dmg = bot.state.scoreOffer({ kind: 'upVit', rarity: 1 }, 'damage', null, runStg3);
  assert.ok(s1Xp > s1Dmg, 'Stage 1 should prioritize XP Gain over Damage');
  assert.ok(s3Dmg > s3Xp, 'Stage 3 should prioritize Damage over XP Gain');

  // 2) Build-Plan Move Slot Protection: off-plan newMove loses +3000 free-slot bonus when matched build needs planned moves
  bot.cfg.usePlan = true;
  bot.state.activeBuildObj = { name: 'Main' };
  bot.state.activeBuildMoveNames = new Set(['fireblast', 'flamethrower', 'magmastorm']);
  const runSlot = {
    stage: 1,
    player: {
      hp: 100, maxHp: 100, moveSlots: 4,
      moves: [
        { def: { id: 'fireblast', name: 'Fire Blast' }, level: 3 },
        { def: { id: 'flamethrower', name: 'Flamethrower' }, level: 2 },
      ],
    },
  };
  const offPlanNew = bot.state.scoreOffer({ kind: 'newMove', id: 'splash', name: 'Splash', rarity: 1 }, null, null, runSlot);
  const upPlanned = bot.state.scoreOffer({ kind: 'upMove', slot: 0, rarity: 1 }, null, null, runSlot);
  assert.ok(upPlanned > offPlanNew, 'off-plan newMove must not beat upgrading an equipped move when protecting Build Plan slots');

  // 3) Boss Burst Alignment: ONLY active from planning to summon Boss until Boss dies; general Ult works freely outside that window!
  let ultFired = 0, formFired = 0;
  bot.cfg.autoUlt = true;
  bot.cfg.ultMin = 5;
  bot.cfg.autoForm = true;
  bot.cfg.formMode = 'smart';
  bot.cfg.bossAt3 = true;
  bot.cfg.bossAtMin = 4; // Boss summon planned at stageTime >= 360
  const runBeforeBossPlan = {
    state: 'play', stage: 1, stageCleared: false, stageTime: 350, time: 350, gold: 0,
    terrain: { walkLim: 90 },
    player: { pos: { x: 0, z: 0 }, hp: 100, maxHp: 100, level: 12, grounded: true, species: 'Charmander', moves: [] },
    ult: { ready: true, active: 0, fire: () => { ultFired++; } },
    forms: { ready: true, charges: 1, fire: () => { formFired++; } },
    enemies: { n: 6, alive: [1, 1, 1, 1, 1, 1], x: [3, 4, 3, -3, -4, 2], z: [2, 1, -2, 2, -1, 3], radius: [0.5, 0.5, 0.5, 0.5, 0.5, 0.5], flags: [0, 0, 0, 0, 0, 0], dying: [0, 0, 0, 0, 0, 0], charm: [0, 0, 0, 0, 0, 0] },
    interactables: { list: [{ kind: 'boss', x: 10, z: 0, used: false }], chestCost: () => 50, cageCost: () => 60 },
    pickups: { n: 0, alive: [], kind: [], x: [], z: [] },
  };
  bot.frame(runBeforeBossPlan, input);
  assert.equal(ultFired, 1, 'before boss summon plan (t=350 < 360), general Ult must fire freely');
  assert.equal(bot.state.bossBurstHeld, false, 'bossBurstHeld must be false before boss summon is planned');

  // Endless mode past stageTime=360: must NEVER hold general Ult
  bot.state.lastUlt = 0;
  bot.frame({ ...runBeforeBossPlan, stageTime: 400, time: 400, endless: { run: true } }, input);
  assert.equal(ultFired, 2, 'Endless mode must never hold general Ult');
  assert.equal(bot.state.bossBurstHeld, false, 'bossBurstHeld must be false in Endless mode');

  // Once planning to summon Boss (t=362 >= 360, walking to boss shrine): hold Ult (R) & Mega Form (F)
  ultFired = 0; formFired = 0; bot.state.lastUlt = 0; bot.state.lastForm = 0;
  const runPlanBoss = { ...runBeforeBossPlan, stageTime: 362, time: 362 };
  bot.frame(runPlanBoss, input);
  assert.equal(ultFired, 0, 'should hold Ult (R) while actively planning to summon Boss');
  assert.equal(formFired, 0, 'should hold Mega Form (F) while actively planning to summon Boss');
  assert.equal(bot.state.bossBurstHeld, true, 'bossBurstHeld should be true while heading to summon Boss');

  // Now Boss spawns 11.5m away (normal kiting distance): with megaMinStage = 2, Stage 1 Boss fires Ult but holds Mega for Stage 2+!
  bot.cfg.megaMinStage = 2;
  const runBoss = {
    ...runPlanBoss,
    bossSpawned: true,
    boss: { alive: true, bossIndex: 0 },
    enemies: { n: 1, alive: [1], x: [11.5], z: [0], radius: [1.5], flags: [0], dying: [0], charm: [0] },
  };
  bot.frame(runBoss, input);
  assert.equal(ultFired, 1, 'should fire Ult (R) once Boss spawns within kiting/burst range');
  assert.equal(formFired, 0, 'megaMinStage=2 should save Mega Form on Stage 1 Boss');

  // Stage 2 Boss meets megaMinStage = 2 -> triggers Mega Form immediately!
  bot.state.lastForm = 0;
  bot.frame({ ...runBoss, stage: 2 }, input);
  assert.equal(formFired, 1, 'megaMinStage=2 should trigger Mega Form on Stage 2 Boss');

  // After Boss dies (stageCleared = true): general Ult fires freely again!
  bot.state.lastUlt = 0;
  bot.frame({ ...runPlanBoss, stageTime: 410, time: 410, stageCleared: true, bossSpawned: true, boss: { alive: false, bossIndex: -1 } }, input);
  assert.equal(ultFired, 2, 'after Boss dies, general Ult must resume firing freely');
  assert.equal(bot.state.bossBurstHeld, false, 'bossBurstHeld must clear once Boss is dead');

  // Toggling stageDrafting off reverts Stage 3 back to classic flat Econ priority
  bot.cfg.stageDrafting = false;
  assert.ok(
    bot.state.scoreOffer({ kind: 'upVit', rarity: 1 }, 'xpGain', null, runStg3) >
    bot.state.scoreOffer({ kind: 'upVit', rarity: 1 }, 'damage', null, runStg3),
    'stageDrafting=false should restore classic flat Econ priority'
  );
  bot.cfg.stageDrafting = true;

  // 4) Adaptive Orbit Direction: flips away from map wall when near +Z edge
  const runWallOrbit = {
    state: 'play', stage: 1, stageCleared: false, stageTime: 100, time: 100, gold: 0,
    terrain: { walkLim: 90 },
    player: { pos: { x: 0, z: 80 }, hp: 100, maxHp: 100, level: 10, grounded: true, species: 'Charmander', moves: [] },
    enemies: { n: 1, alive: [1], x: [7], z: [80], radius: [0.6], flags: [0], dying: [0], charm: [0] }, // Enemy east (+X), so CCW tangent points +Z straight into wall (z=85.5)!
    interactables: { list: [], chestCost: () => 50, cageCost: () => 60 },
    pickups: { n: 0, alive: [], kind: [], x: [], z: [] },
  };
  bot.state.orbitDir = 1;
  bot.state.orbitFlipAt = 0;
  bot.frame(runWallOrbit, input);
  assert.equal(bot.state.orbitDir, -1, 'adaptive orbit should flip from CCW (+1) to CW (-1) to steer away from wall');

  // 5) XP Cluster Vacuuming: prefers dense 5-orb cluster at (10, 0) over slightly closer lone orb at (-8, 0)
  const runXp = {
    state: 'play', stage: 1, stageCleared: false, stageTime: 60, time: 60, gold: 0,
    terrain: { walkLim: 90 },
    player: { pos: { x: 0, z: 0 }, hp: 100, maxHp: 100, level: 5, grounded: true, species: 'Charmander', moves: [] },
    enemies: { n: 0, alive: [], x: [], z: [], radius: [], flags: [], dying: [], charm: [] },
    interactables: { list: [], chestCost: () => 50, cageCost: () => 60 },
    pickups: {
      n: 6,
      alive: [1, 1, 1, 1, 1, 1],
      kind: [0, 0, 0, 0, 0, 0], // all XP
      x: [-8, 10, 10.5, 9.8, 10.2, 11],
      z: [0, 0, 0.5, -0.5, 0.2, -0.3],
    },
  };
  bot.frame(runXp, input);
  assert.ok(bot.state.curTarget && bot.state.curTarget.x > 0, 'XP cluster vacuuming should pull toward dense 5-orb pile instead of lone orb');
  bot.stop();
});

test('Menu Watchdog recovers stalled menu states, full run log stays complete, and JSON export includes logs & stored decisions', () => {
  const { win } = createMockBrowser();
  win.document.documentElement.dataset = {};
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;

  // 1) Menu Stuck Recovery Watchdog
  bot.cfg.autoPlan = 'build';
  bot.state.postRunClaimPending = true;
  bot.state.preRunUpgradeBusy = true;
  assert.equal(bot.state.checkMenuWatchdog(1000), false, 'first tick records signature');
  assert.equal(bot.state.checkMenuWatchdog(30000), false, 'must not trigger before 45s timeout');
  assert.equal(bot.state.checkMenuWatchdog(47000), true, 'must recover after >=45s stalled on same menu state');
  assert.equal(bot.state.preRunUpgradeBusy, false, 'watchdog must clear stuck busy flag');
  assert.equal(bot.state.postRunClaimPending, false, 'watchdog must advance past stalled pre-run step');
  assert.equal(bot.state.menuStuck.recoveries, 1);

  // 2) Store Decisions toggle works independently of visual popups (notifEnabled=false still records when storeDecisions=true)
  bot.cfg.notifEnabled = false;
  bot.cfg.storeDecisions = true;
  bot.state.runDecisions = [];
  bot.state.notifyDecision({ cat: 'Level-Up', title: 'Fire Blast', sub: 'Build Plan' });
  bot.state.notifyDecision({ cat: 'Fusion', title: 'Magma Storm', sub: "Bill's Fusion Machine" });
  assert.equal(bot.state.runDecisions.length, 2, 'should store structured decisions even when visual toasts are off');

  // Turning storeDecisions OFF stops recording new decisions
  bot.cfg.storeDecisions = false;
  bot.state.notifyDecision({ cat: 'Shop', title: 'Calcium', sub: 'Bought #1' });
  assert.equal(bot.state.runDecisions.length, 2, 'storeDecisions=false must not append new decisions');
  bot.cfg.storeDecisions = true;

  // 3) Complete per-run log is never truncated at 6 lines & archives cleanly on next run
  for (let i = 0; i < 15; i++) bot.state.log.unshift(`12:00:0${i} Event #${i}`);
  assert.ok(bot.state.log.length >= 15, 'full run log must not truncate to 6 lines');

  // 4) Split exports: Menu/Profile backup excludes gameplay logs, while separate Gameplay Log export includes currentRunLog, currentRunDecisions, archivedRuns, and outcomeDiag
  const menuBundle = bot.state.buildExportBundle();
  assert.equal(menuBundle.version, 2);
  assert.equal(menuBundle.kind, 'menu-backup');
  assert.equal(menuBundle.currentRunLog, undefined, 'menu backup must not include gameplay run log');
  assert.equal(menuBundle.currentRunDecisions, undefined, 'menu backup must not include gameplay decisions');
  const logBundle = bot.state.buildGameplayLogBundle();
  assert.equal(logBundle.kind, 'gameplay-log');
  assert.ok(Array.isArray(logBundle.currentRunLog) && logBundle.currentRunLog.length >= 15, 'gameplay log export must include complete run log');
  assert.equal(logBundle.currentRunDecisions.length, 2, 'gameplay log export must include stored decisions');
  assert.equal(logBundle.currentRunDecisions[0].title, 'Fire Blast');
  assert.ok(Array.isArray(logBundle.archivedRuns), 'gameplay log export must include archivedRuns array');

  // 5) Runner-up nextTarget & optional planned-goal logging (off by default)
  assert.equal(bot.cfg.logGoals, false, 'logGoals must be OFF by default');
  const input = { keys: new Set(), pressed: new Set(), stickX: 0, stickY: 0 };
  const runGoals = {
    state: 'play', stage: 1, stageCleared: false, stageTime: 60, time: 60, gold: 0,
    terrain: { walkLim: 90 },
    player: { pos: { x: 0, z: 0 }, hp: 100, maxHp: 100, level: 5, grounded: true, species: 'Charmander', moves: [] },
    enemies: { n: 0, alive: [], x: [], z: [], radius: [], flags: [], dying: [], charm: [] },
    interactables: {
      list: [
        { kind: 'freechest', x: 6, z: 0, used: false },
        { kind: 'altar', x: 25, z: 0, used: false },
      ],
      chestCost: () => 50, cageCost: () => 60,
    },
    pickups: { n: 0, alive: [], kind: [], x: [], z: [] },
  };
  bot.frame(runGoals, input);
  assert.equal(bot.state.target, 'freechest');
  assert.equal(bot.state.nextTarget, 'altar', 'runner-up planned goal should populate state.nextTarget');
  assert.equal(bot.state.log.some((l) => l.includes('🧭 Goal:')), false, 'must not log planned goals when logGoals is OFF');

  bot.cfg.logGoals = true;
  bot.frame(runGoals, input);
  const goalLogs = bot.state.log.filter((l) => l.includes('🧭 Goal:'));
  assert.equal(goalLogs.length, 1, 'enabling logGoals should log 1st & Next planned goals once');
  assert.match(goalLogs[0], /Great Ball.*Next: Altar/, 'logged goal line should show both 1st and Next goal');
  bot.frame(runGoals, input);
  assert.equal(bot.state.log.filter((l) => l.includes('🧭 Goal:')).length, 1, 'identical consecutive frames must not spam duplicate goal logs');
  bot.stop();
});

test('Smart Hypno skips useless detours, frees Build Plan slots, breaks MissingNo. softlocks, and protects planned/fused/fav moves', () => {
  const { win } = createMockBrowser();
  win.document.documentElement.dataset = {};
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;
  const input = { keys: new Set(), pressed: new Set(), stickX: 0, stickY: 0 };

  // 1) Normal run with no Build Plan conflict or MissingNo. softlock -> skip Hypno (weight = 0, no wasted trip!)
  bot.cfg.hypnoMode = 'smart';
  const runIdle = {
    state: 'play', stage: 1, stageCleared: false, stageTime: 80, time: 80, gold: 200,
    terrain: { walkLim: 90 },
    player: {
      pos: { x: 0, z: 0 }, hp: 100, maxHp: 100, level: 10, grounded: true, species: 'Charmander', moveSlots: 4,
      moves: [
        { def: { id: 'ember', name: 'Ember' }, level: 5 },
        { def: { id: 'firespin', name: 'Fire Spin' }, level: 4 },
      ],
    },
    enemies: { n: 0, alive: [], x: [], z: [], radius: [], flags: [], dying: [], charm: [] },
    interactables: { list: [{ kind: 'hypno', x: 8, z: 0, used: false }], chestCost: () => 50, cageCost: () => 60 },
    pickups: { n: 0, alive: [], kind: [], x: [], z: [] },
  };
  assert.equal(bot.state.getHypnoCandidates(runIdle).visit, false, 'should not visit Hypno when nothing needs forgetting');
  bot.frame(runIdle, input);
  assert.notEqual(bot.state.target, 'hypno', 'bot must not walk to Hypno when idle');

  // 2) Matched Build Plan missing 'magmastorm' & 4/4 slots full -> visits Hypno & targets ONLY lowest-level off-plan move ('splash'), protecting planned, fused & fav moves!
  const runPlan = {
    ...runIdle,
    favs: ['flamethrower'],
    player: {
      ...runIdle.player,
      moves: [
        { def: { id: 'fireblast', name: 'Fire Blast' }, level: 6 },                    // Planned (protected)
        { def: { id: 'flamethrower', name: 'Flamethrower' }, level: 5 },               // Favorite (protected)
        { def: { id: 'inferno', name: 'Inferno', fusion: true }, level: 4 },           // Fused (protected)
        { def: { id: 'splash', name: 'Splash' }, level: 2 },                           // Off-plan filler (removable!)
      ],
    },
  };
  bot.frame(runPlan, input); // Initialize runPlan context first
  bot.cfg.usePlan = true;
  bot.state.activeBuildObj = { name: 'Main' };
  bot.state.activeBuildMoveNames = new Set(['fireblast', 'magmastorm']);
  const hcPlan = bot.state.getHypnoCandidates(runPlan);
  assert.equal(hcPlan.visit, true, 'should visit Hypno to free Build Plan slot');
  assert.equal(hcPlan.reason, 'plan_slot');
  assert.equal(hcPlan.removable.length, 1, 'only 1 non-planned, non-fused, non-favorite move may be forgotten');
  assert.equal(hcPlan.removable[0].id, 'splash', 'must select lowest-level off-plan move (splash)');
  bot.frame(runPlan, input);
  assert.equal(bot.state.target, 'hypno', 'bot should navigate to Hypno when plan_slot triggers');

  // 3) Bill MissingNo. softlock -> visits Hypno with high priority to break softlock cleanly
  bot.state.activeBuildObj = null;
  bot.state.activeBuildMoveNames = new Set();
  bot.state.billSkipReason = 'missingno';
  bot.state.billSkipStage = 1;
  const hcLock = bot.state.getHypnoCandidates(runPlan);
  assert.equal(hcLock.visit, true);
  assert.equal(hcLock.reason, 'missingno_softlock');
  assert.equal(hcLock.weight, 14);

  // 4) hypnoMode = 'skip' always skips Hypno; fossilMode = 'skip' skips Fossil; broke Meowth (<30g) is skipped
  bot.cfg.hypnoMode = 'skip';
  assert.equal(bot.state.getHypnoCandidates(runPlan).visit, false, 'skip mode must never visit Hypno');
  bot.cfg.fossilMode = 'skip';
  const runSkipNpc = {
    ...runIdle,
    gold: 10,
    interactables: { list: [{ kind: 'fossil', x: 8, z: 0, used: false }, { kind: 'meowth', x: 10, z: 0, used: false }], chestCost: () => 50, cageCost: () => 60 },
  };
  bot.frame(runSkipNpc, input);
  assert.notEqual(bot.state.target, 'fossil', 'fossilMode=skip must not walk to Fossil');
  assert.notEqual(bot.state.target, 'meowth', 'must not walk to Meowth Shop with <30g');
  bot.stop();
});

test('Smart Ditto holds early when inventory is weak, triggers for Build Plan / rich inventory / Pre-Exit Sweep, and supports skip', () => {
  const { win } = createMockBrowser();
  win.document.documentElement.dataset = {};
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;
  const input = { keys: new Set(), pressed: new Set(), stickX: 0, stickY: 0 };

  bot.cfg.dittoMode = 'smart';
  bot.cfg.dittoHold = true;
  bot.cfg.stayAtPortal = false;
  const runEarlyDitto = {
    state: 'play', stage: 1, stageCleared: false, stageTime: 40, time: 40, gold: 100,
    terrain: { walkLim: 90 },
    player: { pos: { x: 0, z: 0 }, hp: 100, maxHp: 100, level: 5, grounded: true, species: 'Charmander', moves: [], items: new Map([['potion', 1]]) },
    enemies: { n: 0, alive: [], x: [], z: [], radius: [], flags: [], dying: [], charm: [] },
    interactables: {
      list: [
        { kind: 'ditto', x: 6, z: 0, used: false },
        { kind: 'freechest', x: 25, z: 0, used: false },
      ],
      chestCost: () => 50, cageCost: () => 60,
    },
    pickups: { n: 0, alive: [], kind: [], x: [], z: [] },
  };
  // 1) Early zone with only 1 non-plan item and unlooted Great Ball -> hold Ditto!
  const dcEarly = bot.state.shouldVisitDitto(runEarlyDitto);
  assert.equal(dcEarly.visit, false, 'should hold Ditto early with only 1 non-plan item while Great Balls remain');
  assert.equal(dcEarly.reason, 'holding_for_better_item');

  // 2) Holding a Build Plan item -> immediately ready to duplicate!
  bot.frame(runEarlyDitto, input);
  bot.state.activeBuildItemNames = new Set(['loadeddice']);
  const runPlanItem = { ...runEarlyDitto, player: { ...runEarlyDitto.player, items: new Map([['loadeddice', 1]]) } };
  const dcPlan = bot.state.shouldVisitDitto(runPlanItem);
  assert.equal(dcPlan.visit, true, 'holding a Build Plan item should release Ditto immediately');
  assert.equal(dcPlan.reason, 'plan_item_held');

  // 3) Holding >= 4 items -> rich inventory releases Ditto
  bot.state.activeBuildItemNames = new Set();
  const runRich = { ...runEarlyDitto, player: { ...runEarlyDitto.player, items: new Map([['a', 1], ['b', 1], ['c', 1], ['d', 1]]) } };
  assert.equal(bot.state.shouldVisitDitto(runRich).reason, 'rich_inventory');

  // 4) Post-boss pre-exit sweep: Portal stays Goal #1 while Pre-exit Ditto runs as Secondary Goal!
  const runPreExitDitto = {
    ...runEarlyDitto,
    stageCleared: true, stageTime: 460, time: 460,
    interactables: {
      list: [
        { kind: 'portal', x: 50, z: 0, used: false },
        { kind: 'ditto', x: 18, z: 0, used: false },
      ],
      chestCost: () => 50, cageCost: () => 60,
    },
  };
  bot.frame(runPreExitDitto, input);
  assert.equal(bot.state.target, 'portal', 'Portal must stay Goal #1');
  assert.equal(bot.state.subTarget, 'Pre-exit Ditto', 'held Ditto should be swept as Pre-exit Secondary Goal');

  // 5) startMaxRevive = true visits Ditto right away even with 0 items in map & unlooted Great Balls (bypassing dittoHold!)
  bot.cfg.startMaxRevive = true;
  const runZeroItems = { ...runEarlyDitto, stageTime: 10, time: 10, player: { ...runEarlyDitto.player, items: new Map() } };
  const dcRev = bot.state.shouldVisitDitto(runZeroItems);
  assert.equal(dcRev.visit, true, 'startMaxRevive=true should visit Ditto right away');
  assert.equal(dcRev.reason, 'max_revive_copy');
  assert.equal(dcRev.weight, 18);

  // 6) dittoMode = 'skip' never visits Ditto (even if startMaxRevive is ON)
  bot.cfg.dittoMode = 'skip';
  assert.equal(bot.state.shouldVisitDitto(runZeroItems).visit, false, 'skip mode must never visit Ditto');
  bot.stop();
});

test('Wall kiting / edge avoidance never blocks explicit goals located near the map boundary', () => {
  const { win } = createMockBrowser();
  win.document.documentElement.dataset = {};
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;
  const input = { keys: new Set(), pressed: new Set(), stickX: 0, stickY: 0 };

  // Great Ball sitting at x=87 inside walkLim=90 (0.967 * lim), player at x=84.5 (0.939 * lim):
  // Old 0.85 edge push + 0.93 clamp reversed stickX negative and blocked reaching the Great Ball!
  const runEdgeGoal = {
    state: 'play', stage: 1, stageCleared: false, stageTime: 60, time: 60, gold: 0, camYaw: 0,
    terrain: { walkLim: 90 },
    player: { pos: { x: 84.5, z: 0 }, hp: 100, maxHp: 100, level: 8, grounded: true, species: 'Charmander', moves: [] },
    enemies: { n: 0, alive: [], x: [], z: [], radius: [], flags: [], dying: [], charm: [] },
    interactables: { list: [{ kind: 'freechest', x: 87, z: 0, used: false }], chestCost: () => 50, cageCost: () => 60 },
    pickups: { n: 0, alive: [], kind: [], x: [], z: [] },
  };
  bot.frame(runEdgeGoal, input);
  assert.equal(bot.state.target, 'freechest');
  assert.ok(input.stickX > 0.7, `should steer directly toward edge Great Ball (+X), got stickX=${input.stickX}`);

  // Portal sitting at x=86 near map wall -> must walk straight into +X portal!
  input.stickX = 0; input.stickY = 0;
  bot.cfg.stayAtPortal = false;
  const runEdgePortal = {
    ...runEdgeGoal,
    stageCleared: true, stageTime: 480, time: 480,
    interactables: { list: [{ kind: 'portal', x: 86, z: 0, used: false }], chestCost: () => 50, cageCost: () => 60 },
  };
  bot.frame(runEdgePortal, input);
  assert.equal(bot.state.target, 'portal');
  assert.ok(input.stickX > 0.7, `should steer directly into edge Portal (+X), got stickX=${input.stickX}`);
  bot.stop();
});

test('Collect boss drops before Portal Camp sweeps nearby boss drops first when enabled, and camps immediately when disabled', () => {
  const { win } = createMockBrowser();
  win.document.documentElement.dataset = {};
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;
  const input = { keys: new Set(), pressed: new Set(), stickX: 0, stickY: 0 };

  bot.cfg.stayAtPortal = true;
  bot.cfg.campCollectDrops = true;
  bot.cfg.portalLeaveHp = 35;

  // 1) Active Boss at (20, 0) records bossDeathPos
  const runBossFight = {
    state: 'play', stage: 1, stageCleared: false, stageTime: 545, time: 545, gold: 0,
    terrain: { walkLim: 90 },
    player: { pos: { x: 14, z: 0 }, hp: 90, maxHp: 100, level: 20, grounded: true, species: 'Charmander', moves: [] },
    boss: { alive: true, bossIndex: 0 },
    enemies: { n: 1, alive: [1], x: [20], z: [0], radius: [1.5], flags: [0], dying: [0], charm: [0] },
    interactables: { list: [], chestCost: () => 50, cageCost: () => 60 },
    pickups: { n: 0, alive: [], kind: [], x: [], z: [] },
  };
  bot.frame(runBossFight, input);

  // 2) Boss dies -> Portal spawns at (50, 0) and Boss drops Rare Candy at (22, 1) (28m from Portal, right where Boss died!)
  const runAfterBoss = {
    ...runBossFight,
    stageCleared: true, stageTime: 546, time: 546,
    boss: { alive: false, bossIndex: -1 },
    enemies: { n: 0, alive: [], x: [], z: [], radius: [], flags: [], dying: [], charm: [] },
    interactables: { list: [{ kind: 'portal', x: 50, z: 0, used: false }], chestCost: () => 50, cageCost: () => 60 },
    pickups: { n: 1, alive: [1], kind: [6], x: [22], z: [1] }, // Rare Candy dropped by Boss
  };
  bot.frame(runAfterBoss, input);
  assert.equal(bot.state.portalCamp, false, 'must collect nearby boss drop before locking into Portal Camp');
  assert.equal(bot.state.target, 'portal', 'Portal stays Goal #1 while sweeping boss drop');
  assert.match(bot.state.subTarget, /Boss drop: Rare Candy/i, 'Boss drop should run as Secondary Goal');

  // 3) Once boss drop is picked up -> immediately enters Portal Camp!
  const runDropsGone = { ...runAfterBoss, pickups: { n: 0, alive: [], kind: [], x: [], z: [] } };
  bot.frame(runDropsGone, input);
  assert.equal(bot.state.portalCamp, true, 'should enter Portal Camp immediately once boss drops are collected');

  // 4) With campCollectDrops = false -> skips boss drop and enters Portal Camp immediately
  bot.cfg.campCollectDrops = false;
  bot.state.portalCamp = false;
  bot.state.campDropsDoneStage = -1;
  bot.frame(runAfterBoss, input);
  assert.equal(bot.state.portalCamp, true, 'campCollectDrops=false should enter Portal Camp immediately');
  bot.stop();
});

test('Coins, XP orbs, bombs, repels, and healthy heals can never become Goal #1 (strictly Goal #2)', () => {
  const { win } = createMockBrowser();
  win.document.documentElement.dataset = {};
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;
  const input = { keys: new Set(), pressed: new Set(), stickX: 0, stickY: 0 };

  // 1) Point-blank coin, xp, bomb, repel, and healthy heal must NEVER beat freechest as Goal #1
  const runMinor = {
    state: 'play', stage: 1, stageCleared: false, stageTime: 60, time: 60, gold: 0,
    terrain: { walkLim: 90 },
    player: { pos: { x: 0, z: 0 }, hp: 100, maxHp: 100, level: 5, grounded: true, species: 'Charmander', moves: [] },
    enemies: { n: 0, alive: [], x: [], z: [], radius: [], flags: [], dying: [], charm: [] },
    interactables: { list: [{ kind: 'freechest', x: 26, z: 0, used: false }], chestCost: () => 50, cageCost: () => 60 },
    pickups: {
      n: 5,
      alive: [1, 1, 1, 1, 1],
      kind: [1, 0, 4, 5, 2], // coin, xp, bomb, repel, heal
      x: [3, 3.2, 3.5, 4, 4.2],
      z: [0, 0.5, -0.5, 0.2, -0.2],
    },
  };
  bot.frame(runMinor, input);
  assert.equal(bot.state.target, 'freechest', 'freechest must remain Goal #1 over point-blank coins/xp/bombs/repels/healthy heals');
  assert.ok(['coin', 'xp', 'bomb', 'repel', 'heal'].includes(bot.state.subTarget), 'minor pickup on path should run as Goal #2');

  // 2) Fighting enemies with a coin nearby -> Fight enemies stays Goal #1, coin is Goal #2
  const runCombatCoin = {
    ...runMinor,
    enemies: { n: 1, alive: [1], x: [12], z: [0], radius: [0.8], flags: [0], dying: [0], charm: [0] },
    interactables: { list: [], chestCost: () => 50, cageCost: () => 60 },
    pickups: { n: 1, alive: [1], kind: [1], x: [3], z: [4] }, // safe coin 5m away (10m from enemy)
  };
  bot.frame(runCombatCoin, input);
  assert.equal(bot.state.target, 'Fight enemies', 'Fight enemies must stay Goal #1 when collecting a nearby coin');
  assert.equal(bot.state.subTarget, 'coin', 'nearby safe coin should run as Goal #2 during combat');

  // 3) Empty map with only XP & coin -> Goal #1 is Roam map (never xp/coin), pickup is Goal #2
  const runOnlyCoins = {
    ...runMinor,
    interactables: { list: [], chestCost: () => 50, cageCost: () => 60 },
    pickups: { n: 2, alive: [1, 1], kind: [1, 0], x: [5, 8], z: [0, 0] },
  };
  bot.frame(runOnlyCoins, input);
  assert.equal(bot.state.target, 'Roam map', 'empty map must never set coin/xp as Goal #1');
  assert.equal(bot.state.subTarget, 'coin', 'coin should still be collected as Goal #2');

  // 4) Rare high-value drop (Rare Candy) CAN still be Goal #1 when no forced goal overrides it
  const runCandy = {
    ...runMinor,
    interactables: { list: [], chestCost: () => 50, cageCost: () => 60 },
    pickups: { n: 1, alive: [1], kind: [6], x: [10], z: [0] }, // candy
  };
  bot.frame(runCandy, input);
  assert.equal(bot.state.target, 'candy', 'high-value Rare Candy can still be Goal #1');

  // 5) When secondaryGoal is OFF: no Goal #1 / Goal #2 separation happens (coins compete directly & Portal pre-exit hops promote directly to Goal #1)
  bot.cfg.secondaryGoal = false;
  bot.frame(runOnlyCoins, input);
  assert.equal(bot.state.target, 'coin', 'with secondaryGoal=false, coins can be picked directly as Goal #1');
  assert.equal(bot.state.subTarget, '', 'with secondaryGoal=false, subTarget must remain empty');

  bot.cfg.smartMagnet = true;
  const runPortalSingle = {
    ...runMinor,
    stageCleared: true, stageTime: 400, time: 400,
    interactables: {
      list: [{ kind: 'portal', x: 50, z: 0, used: false }],
      chestCost: () => 50, cageCost: () => 60,
    },
    pickups: { n: 1, alive: [true], kind: [3], x: [24], z: [0] }, // 3 = magnet (beyond 12m boss-drop sweep, inside 55m Pre-exit Magnet)
  };
  bot.frame(runPortalSingle, input);
  assert.equal(bot.state.target, 'Pre-exit Magnet', 'with secondaryGoal=false, pre-exit Magnet promotes directly to Goal #1 without portal/subTarget split');
  assert.equal(bot.state.subTarget, '', 'with secondaryGoal=false, subTarget must remain empty on pre-exit hop');
  bot.stop();
});

test('Build Plan vs rarity weight (cfg.planWeight) enforces exact rarity-tier gaps across selections', () => {
  const { win } = createMockBrowser();
  win.document.documentElement.dataset = {};
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;

  const makeCard = (rar, planned = false) => ({
    textContent: `${rar} Item`,
    classList: { contains: (c) => planned && c === 'bp-on' },
    style: { getPropertyValue: () => '' },
    querySelector: (sel) => {
      if (sel.includes('.rar')) return { textContent: rar };
      if (sel.includes('.bp-badge') && !sel.includes('.fav') && planned) return {};
      return null;
    },
  });

  const cPlan = makeCard('Common', true);
  const uOff = makeCard('Uncommon', false);
  const rOff = makeCard('Rare', false);
  const eOff = makeCard('Epic', false);
  const lOff = makeCard('Legendary', false);

  // Default planWeight = '1' (1 rarity gap): Common Plan beats Uncommon, loses to Rare/Epic/Legendary
  assert.equal(bot.cfg.planWeight, '1', 'default planWeight should be 1 rarity gap');
  assert.ok(bot.state.domCardScore(cPlan, true) > bot.state.domCardScore(uOff, true), 'gap=1: Common Plan beats Uncommon');
  assert.ok(bot.state.domCardScore(rOff, true) > bot.state.domCardScore(cPlan, true), 'gap=1: Rare beats Common Plan');
  assert.ok(bot.state.domCardScore(lOff, true) > bot.state.domCardScore(cPlan, true), 'gap=1: Legendary beats Common Plan');

  // planWeight = '0' (tie-breaker only): Common Plan beats Common, loses even to Uncommon
  bot.cfg.planWeight = '0';
  assert.ok(bot.state.domCardScore(cPlan, true) > bot.state.domCardScore(makeCard('Common', false), true), 'gap=0: Common Plan breaks same-rarity tie');
  assert.ok(bot.state.domCardScore(uOff, true) > bot.state.domCardScore(cPlan, true), 'gap=0: Uncommon beats Common Plan');

  // planWeight = '2': Common Plan beats Rare, loses to Epic
  bot.cfg.planWeight = '2';
  assert.ok(bot.state.domCardScore(cPlan, true) > bot.state.domCardScore(rOff, true), 'gap=2: Common Plan beats Rare');
  assert.ok(bot.state.domCardScore(eOff, true) > bot.state.domCardScore(cPlan, true), 'gap=2: Epic beats Common Plan');

  // planWeight = 'always': Common Plan beats Legendary (classic strict Build Plan)
  bot.cfg.planWeight = 'always';
  assert.ok(bot.state.domCardScore(cPlan, true) > bot.state.domCardScore(lOff, true), 'always: Common Plan beats Legendary');

  // Relic tier scaling (step = 1): gap=1 gives +1.35 (r0 Plan = 1.35 beats r1, loses to r2)
  bot.cfg.planWeight = '1';
  const relBonus = bot.state.planRarityBonus(1, 10, false);
  assert.ok(relBonus > 1 && relBonus < 2, 'gap=1 relic bonus should bridge 1 tier but yield to 2+ tiers');
  bot.stop();
});

test('Sanctuary starts Overtime before Portal Camping when enterOvertime and stayAtPortal are both enabled', () => {
  const { win } = createMockBrowser();
  win.document.documentElement.dataset = {};
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;
  const input = { keys: new Set(), pressed: new Set(), stickX: 0, stickY: 0 };

  bot.cfg.portal = true;
  bot.cfg.stayAtPortal = true;
  bot.cfg.enterOvertime = true;
  bot.cfg.portalLeaveHp = 40;

  // 1) Just beat Sanctuary Boss -> portal spawned at (20, 0), NOT in Overtime yet -> must walk INTO portal (not camp!)
  const runSanctPreOT = {
    state: 'play', stage: 4, sanctuary: true, stageCleared: true, stageTime: 120, time: 1600, gold: 500,
    terrain: { walkLim: 90 },
    player: { pos: { x: 18, z: 0 }, hp: 100, maxHp: 100, level: 55, grounded: true, species: 'Charmander', moves: [] },
    enemies: { n: 0, alive: [], x: [], z: [], radius: [], flags: [], dying: [], charm: [] },
    interactables: { list: [{ kind: 'portal', x: 20, z: 0, used: false }], chestCost: () => 50, cageCost: () => 60 },
    pickups: { n: 0, alive: [], kind: [], x: [], z: [] },
  };
  bot.frame(runSanctPreOT, input);
  assert.equal(bot.state.portalCamp, false, 'must NOT start Portal Camp in Sanctuary before starting Overtime');
  assert.equal(bot.state.target, 'portal', 'must walk directly into Sanctuary portal to trigger Overtime');
  assert.ok(input.stickX > 0.5, 'must steer directly into portal (no standoff orbit)');

  // 2) Overtime has started -> now Portal Camp activates cleanly inside Sanctuary!
  bot.state.overtimeStarted = true;
  bot.frame(runSanctPreOT, input);
  assert.equal(bot.state.portalCamp, true, 'once Overtime starts, Portal Camp should activate in Sanctuary');
  assert.match(bot.state.target, /^Portal Camp/i, 'target should be Portal Camp during Sanctuary Overtime');

  // 2b) sanctuaryStrictCamp=true ignores portalCampLeash inside Sanctuary and stays tight at portal
  bot.cfg.portalCampLeash = 25;
  bot.cfg.campNoDmgExpand = false;
  runSanctPreOT.pickups = { n: 1, alive: [1], kind: [6], x: [10], z: [0] }; // Rare Candy 10m from portal
  bot.cfg.sanctuaryStrictCamp = false;
  bot.frame(runSanctPreOT, input);
  assert.equal(bot.state.subTarget, 'candy', 'with sanctuaryStrictCamp=false, Sanctuary Portal Camp uses portalCampLeash');
  bot.cfg.sanctuaryStrictCamp = true;
  bot.frame(runSanctPreOT, input);
  assert.equal(bot.state.campEffLeash, 0, 'with sanctuaryStrictCamp=true, effective Sanctuary camp leash must be 0');
  assert.equal(bot.state.subTarget, '', 'with sanctuaryStrictCamp=true, Sanctuary Portal Camp ignores leash and stays tight at portal');
  bot.cfg.sanctuaryStrictCamp = false;
  runSanctPreOT.pickups = { n: 0, alive: [], kind: [], x: [], z: [] };

  // 2c) sanctuaryCampCircle=true scales circle radius with campNoDmgExpand (3m tight on hit -> portalCampLeash after 25s undamaged)
  bot.cfg.sanctuaryCampCircle = true;
  bot.cfg.portalCampLeash = 15;
  bot.cfg.campNoDmgExpand = true;
  bot.state.lastDmgAt = win.performance.now();
  runSanctPreOT.player.pos = { x: 17, z: 0 }; // 3m west of portal at (20, 0)
  input.stickX = 0; input.stickY = 0;
  bot.frame(runSanctPreOT, input);
  assert.equal(bot.state.campCircleR, 3, 'at 0s undamaged, Sanctuary circle should start tight at 3m');
  assert.match(bot.state.target, /^Portal Camp \(circle 3m\)/i, 'should show 3m circle immediately after damage');

  // After 26s undamaged -> circle expands to full 15m portalCampLeash and steers tangentially at 15m!
  bot.state.lastDmgAt = win.performance.now() - 26000;
  runSanctPreOT.player.pos = { x: 5, z: 0 }; // 15m west of portal at (20, 0) -> on expanded circle!
  input.stickX = 0; input.stickY = 0;
  bot.frame(runSanctPreOT, input);
  assert.equal(bot.state.campCircleR, 15, 'after 26s undamaged, Sanctuary circle should expand to 15m');
  assert.match(bot.state.target, /^Portal Camp \(circle 15m\)/i, 'should enter expanded 15m circular portal camp');
  assert.ok(Math.abs(input.stickY) > 0.85, 'on the circle radius, steering should be predominantly tangential');

  // Taking damage snaps circle right back to 3m and returns toward portal!
  runSanctPreOT.player.hp = 92;
  input.stickX = 0; input.stickY = 0;
  bot.frame(runSanctPreOT, input);
  assert.equal(bot.state.campCircleR, 3, 'taking damage should immediately snap Sanctuary circle back to 3m');
  assert.match(bot.state.target, /^Portal Camp \(returning/i, 'when snapped back to 3m while 15m out, should return to portal');

  runSanctPreOT.player.hp = 100;
  runSanctPreOT.player.pos = { x: 18, z: 0 };
  bot.cfg.sanctuaryCampCircle = false;
  input.stickX = 0; input.stickY = 0;

  // 3) HP drops <= portalLeaveHp% during Sanctuary Overtime -> emergency portal exit!
  runSanctPreOT.player.hp = 35;
  bot.frame(runSanctPreOT, input);
  assert.equal(bot.state.portalEscape, true, 'low HP during Sanctuary Overtime should trigger portal escape');
  assert.equal(bot.state.target, 'portal', 'should rush into portal to leave Overtime at low HP');

  // 4) noExploreSanctuary=true (default) skips Explore map inside Sanctuary even when exploreMap=true
  bot.cfg.exploreMap = true;
  bot.cfg.noExploreSanctuary = true;
  const runSanctIdle = {
    state: 'play', stage: 4, sanctuary: true, stageCleared: false, stageTime: 60, time: 1500, gold: 500,
    terrain: { walkLim: 90 },
    player: { pos: { x: 0, z: 0 }, hp: 100, maxHp: 100, level: 55, grounded: true, species: 'Charmander', moves: [] },
    enemies: { n: 0, alive: [], x: [], z: [], radius: [], flags: [], dying: [], charm: [] },
    interactables: { list: [], chestCost: () => 50, cageCost: () => 60 },
    pickups: { n: 0, alive: [], kind: [], x: [], z: [] },
  };
  bot.frame(runSanctIdle, input);
  assert.doesNotMatch(bot.state.target, /^Explore map/i, 'noExploreSanctuary=true must not explore Sanctuary');

  bot.cfg.noExploreSanctuary = false;
  bot.frame(runSanctIdle, input);
  assert.match(bot.state.target, /^Explore map/i, 'noExploreSanctuary=false allows exploring Sanctuary');

  // 5) Overtime tier selection supports soft-first (default) and hard-first
  const otCards = [
    { textContent: 'Hard Tier 3 ★★★ +200% Enemy HP', className: 'card r3', style: { getPropertyValue: () => '' } },
    { textContent: 'Soft Tier 1 ★ +25% Enemy HP', className: 'card r0', style: { getPropertyValue: () => '' } },
    { textContent: 'Normal Tier 2 ★★ +80% Enemy HP', className: 'card r1', style: { getPropertyValue: () => '' } },
  ];
  assert.equal(bot.cfg.overtimeTierMode, 'soft', 'default overtimeTierMode should be soft');
  assert.equal(bot.state.pickOvertimeTierIndex(otCards, 'soft'), 1, 'soft mode must pick Soft Tier 1');
  assert.equal(bot.state.pickOvertimeTierIndex(otCards, 'hard'), 0, 'hard mode must pick Hard Tier 3');

  // 6) Overtime Cash-Out Timer (overtimeMaxMin) triggers portal escape even at 100% HP once cap elapses
  bot.cfg.overtimeMaxMin = 5;
  runSanctPreOT.player.hp = 100;
  runSanctPreOT.overtime = true;
  runSanctPreOT.overtimeTime = 310; // 5m 10s in Overtime
  input.stickX = 0; input.stickY = 0;
  bot.frame(runSanctPreOT, input);
  assert.equal(bot.state.portalEscape, true, 'overtimeMaxMin=5 must trigger portal cash-out after 5+ minutes even at 100% HP');
  assert.equal(bot.state.target, 'portal', 'should rush into portal once Overtime cash-out timer expires');

  // 7) Custom Preset Slot saves & restores user settings cleanly (and exports in JSON bundle)
  bot.cfg.portalCampLeash = 28;
  bot.cfg.planWeight = '2';
  bot.cfg.overtimeMaxMin = 8;
  bot.state.saveCustomPreset();
  bot.cfg.portalCampLeash = 11;
  bot.cfg.planWeight = '0';
  bot.cfg.overtimeMaxMin = 0;
  assert.equal(bot.state.loadCustomPreset(), true, 'loadCustomPreset should return true when saved');
  assert.equal(bot.cfg.portalCampLeash, 28, 'custom preset should restore portalCampLeash');
  assert.equal(bot.cfg.planWeight, '2', 'custom preset should restore planWeight');
  assert.equal(bot.cfg.overtimeMaxMin, 8, 'custom preset should restore overtimeMaxMin');
  assert.equal(bot.state.buildExportBundle().customPreset.portalCampLeash, 28, 'JSON export bundle should include customPreset');

  // 8) Sanctuary boss-fight spam mode: spams BOTH Ult & Mega on cooldown whenever any enemy/boss is within 26m (even below ultMin or in formMode='boss'), and never fires on empty arena
  let sUltFired = 0, sFormFired = 0;
  bot.cfg.autoUlt = true;
  bot.cfg.autoForm = true;
  bot.cfg.formMode = 'boss';
  bot.cfg.ultDive = true;
  bot.cfg.ultMin = 12;
  bot.cfg.overtimeMaxMin = 0;
  bot.state.lastUlt = 0;
  bot.state.lastForm = 0;
  const runSanctEmpty = {
    state: 'play', stage: 4, sanctuary: true, stageCleared: false, stageTime: 90, time: 1500, gold: 500,
    terrain: { walkLim: 90 },
    player: { pos: { x: 0, z: 0 }, hp: 100, maxHp: 100, level: 55, grounded: true, species: 'Charmander', moves: [] },
    ult: { ready: true, active: 0, fire: () => { sUltFired++; } },
    forms: { ready: true, charges: 1, fire: () => { sFormFired++; } },
    boss: { alive: false, bossIndex: -1 },
    enemies: { n: 0, alive: [], x: [], z: [], radius: [], flags: [], dying: [], charm: [] },
    interactables: { list: [], chestCost: () => 50, cageCost: () => 60 },
    pickups: { n: 0, alive: [], kind: [], x: [], z: [] },
  };
  input.stickX = 0; input.stickY = 0;
  bot.frame(runSanctEmpty, input);
  assert.equal(sUltFired, 0, 'empty Sanctuary arena must not waste Ult on thin air');
  assert.equal(sFormFired, 0, 'empty Sanctuary arena must not waste Mega on thin air');

  // Single enemy at 14m in Sanctuary Overtime (below ultMin=12, even with formMode='boss') -> spams BOTH Ult & Mega on cooldown, without 3s Ult retreat!
  bot.state.escapeFrom = null;
  const runSanctOtSingle = {
    ...runSanctEmpty,
    overtime: true, stageCleared: true, stageTime: 700, time: 2100,
    enemies: { n: 1, alive: [1], x: [14], z: [0], radius: [0.6], flags: [0], dying: [0], charm: [0] },
    interactables: { list: [{ kind: 'portal', x: 5, z: 0, used: false }], chestCost: () => 50, cageCost: () => 60 },
  };
  input.stickX = 0; input.stickY = 0;
  bot.frame(runSanctOtSingle, input);
  assert.equal(sUltFired, 1, 'Sanctuary should spam Ult on cooldown when any enemy is within 26m (even below ultMin)');
  assert.equal(sFormFired, 1, 'Sanctuary should spam Mega Form on cooldown when any enemy is within 26m');
  assert.equal(bot.state.escapeFrom, null, 'Sanctuary Ult spam must not trigger 3s Retreating after Ult');
  bot.stop();
});

test('Capture-requiring challenges and runs always queue Look-for Wanted selection in League', () => {
  const { win } = createMockBrowser();
  const cache = {
    updatedAt: Date.now(),
    mons: {
      charmander: { id: 'charmander', name: 'Charmander', unlocked: true, habitats: ['Viridian Forest'], types: ['Fire'] },
      slugma: { id: 'slugma', name: 'Slugma', unlocked: false, eligible: true, cur: 4000, max: 4000, habitats: ['Rocky Desert'], reqText: 'Burn 4,000 Pokémon', types: ['Fire'] },
      dratini: { id: 'dratini', name: 'Dratini', unlocked: false, eligible: false, cur: 0, max: 1, habitats: ['Cerulean Cave'], reqText: 'Capture Slugma in a solo run', types: ['Dragon'] },
    },
    achs: {
      cap1: { id: 'cap1', name: 'Catch 3 Pokémon', desc: 'Capture 3 wild Pokémon in runs', cur: 1, max: 3, dust: 500, done: false },
    },
    lab: {}, builds: {}, meta: { runs: 0, maps: [], diffs: [], played: [] },
  };
  win.localStorage.setItem('pbBot.leagueCache.v2', JSON.stringify(cache));
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;

  // 1) League Auto-Run with eligible catchable Slugma (even with cfg.autoWanted = false!) -> forces preRunWantedPending = 'Slugma'
  bot.cfg.autoWanted = false;
  bot.cfg.autoPlan = 'league';
  bot.cfg.leagueGoal = { kind: 'all_league', key: '', label: '100% League' };
  bot.state.recomputeAutoPlan();
  assert.equal(bot.state.preRunWantedPending, 'Slugma', 'League capture run must queue Look for Slugma even when autoWanted is off');
  assert.equal(bot.state.preRunWantedForce, true, 'capture run must force preRunWantedForce');

  // 2) Stardust Auto-Run on "Catch 3 Pokémon" achievement -> picks ready-to-catch Slugma as Look-for Wanted target!
  bot.state.preRunWantedPending = null;
  bot.state.preRunWantedForce = false;
  bot.cfg.autoPlan = 'stardust';
  bot.state.recomputeAutoPlan();
  assert.equal(bot.state.preRunWantedPending, 'Slugma', 'Stardust capture achievement must queue Look for Slugma');
  assert.equal(bot.state.preRunWantedForce, true, 'Stardust capture achievement must force preRunWantedForce');

  // 3) Single-Pokémon unlock roadmap for Dratini ("Capture Slugma") -> parses capture target Slugma & queues Look for Slugma!
  bot.state.preRunWantedPending = null;
  bot.state.preRunWantedForce = false;
  bot.cfg.autoPlan = 'league';
  bot.cfg.leagueGoal = { kind: 'unlock_mon', key: 'dratini', label: 'Unlock Dratini' };
  bot.state.recomputeAutoPlan();
  assert.equal(bot.state.preRunWantedPending, 'Slugma', 'challenge naming "Capture Slugma" must queue Look for Slugma');
  assert.equal(bot.state.preRunWantedForce, true, 'named capture challenge must force preRunWantedForce');
  bot.stop();
});

test('Low-HP fleeing and healing preserve active Wild Catch / Shiny / Boss encounters as Goal #2', () => {
  const { win } = createMockBrowser();
  win.document.documentElement.dataset = {};
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;
  const input = { keys: new Set(), pressed: new Set(), stickX: 0, stickY: 0 };

  // 1) Low HP fleeing with a Wild Pokémon to weaken/catch + a nearby coin -> Wild Catch replaces generic secondary as Goal #2!
  const runFleeCatch = {
    state: 'play', stage: 1, stageCleared: false, stageTime: 100, time: 100, gold: 0,
    terrain: { walkLim: 90 },
    player: { pos: { x: 0, z: 0 }, hp: 20, maxHp: 100, level: 10, grounded: true, species: 'Charmander', moves: [] },
    capture: { state: 'fight', index: 1 },
    enemies: {
      n: 2,
      alive: [1, 1],
      x: [6, 14],
      z: [0, 2],
      radius: [0.6, 0.6],
      flags: [0, 128], // Enemy 1 is Wild Catch Pokémon (flag 128)
      dying: [0, 0],
      charm: [0, 0],
    },
    interactables: { list: [], chestCost: () => 50, cageCost: () => 60 },
    pickups: { n: 1, alive: [1], kind: [1], x: [-8], z: [0] }, // Safe coin in escape direction
  };
  bot.frame(runFleeCatch, input);
  assert.equal(bot.state.target, 'Low HP: fleeing', 'low HP must still flee as Goal #1');
  assert.match(bot.state.subTarget, /^Catch Pokémon/i, 'Wild Catch Pokémon must be preserved as Goal #2 while fleeing');
  assert.equal(bot.state.subPos.x, 14, 'subPos must track the Wild Catch Pokémon coordinates');

  // 2) Low HP seeking heal with a Shiny + Treasure Pokémon present -> highest-priority Shiny stays preserved as Goal #2 while grabbing heal!
  const runHealShiny = {
    ...runFleeCatch,
    capture: null,
    enemies: { n: 3, alive: [1, 1, 1], x: [5, 12, 16], z: [0, 0, 0], radius: [0.6, 0.6, 0.6], flags: [0, 16384, 2048], dying: [0, 0, 0], charm: [0, 0, 0] },
    pickups: { n: 1, alive: [1], kind: [2], x: [-10], z: [0] }, // Safe heal orb
  };
  input.stickX = 0; input.stickY = 0;
  bot.frame(runHealShiny, input);
  assert.equal(bot.state.target, 'Low HP: seeking heal', 'safe heal orb should be Goal #1 at low HP');
  assert.equal(bot.state.subTarget, 'Shiny Pokémon', 'highest-priority Shiny Pokémon must be preserved as Goal #2 while seeking heal');
  assert.equal(bot.state.subPos.x, 16, 'subPos must track the Shiny Pokémon over lower-weight Treasure');

  // 3) Active Boss fight at low HP -> fleeing keeps Fight Boss as Goal #2!
  const runFleeBoss = {
    ...runFleeCatch,
    capture: null,
    boss: { alive: true, bossIndex: 0 },
    enemies: { n: 1, alive: [1], x: [8], z: [0], radius: [1.2], flags: [4], dying: [0], charm: [0] },
    pickups: { n: 0, alive: [], kind: [], x: [], z: [] },
  };
  input.stickX = 0; input.stickY = 0;
  bot.frame(runFleeBoss, input);
  assert.equal(bot.state.target, 'Low HP: fleeing', 'low HP during boss fight must flee as Goal #1');
  assert.equal(bot.state.subTarget, 'Fight Boss (Stage Progress)', 'Active Boss must be preserved as Goal #2 while fleeing');
  bot.stop();
});

test('Stacked challenges appear in Progression Timeline and Stacked Auto-Run prioritizes multi-goal stacks', () => {
  const { win } = createMockBrowser();
  const cache = {
    updatedAt: Date.now(),
    mons: {
      charmander: { id: 'charmander', name: 'Charmander', unlocked: true, habitats: ['Viridian Forest'], types: ['Fire'] },
      squirtle: { id: 'squirtle', name: 'Squirtle', unlocked: true, habitats: ['Cerulean Cave'], types: ['Water'] },
      // Eligible catchable mon (normal Auto-Run #1 catches this first; Stacked Auto-Run prioritizes 3x Fire stack!)
      slugma: { id: 'slugma', name: 'Slugma', unlocked: false, eligible: true, cur: 100, max: 100, habitats: ['Rocky Desert'], reqText: 'Burn enemies', types: ['Fire'] },
      // Three overlapping Fire challenges (with distinct criteria so old groupDoableByPlay wouldn't merge them!)
      vulpix: { id: 'vulpix', name: 'Vulpix', unlocked: false, eligible: false, cur: 10, max: 100, reqText: 'Deal Fire damage with Charmander', types: ['Fire'] },
      growlithe: { id: 'growlithe', name: 'Growlithe', unlocked: false, eligible: false, cur: 5, max: 100, reqText: 'Defeat 100 enemies with a Fire Pokémon', types: ['Fire'] },
      ponyta: { id: 'ponyta', name: 'Ponyta', unlocked: false, eligible: false, cur: 0, max: 50, reqText: 'Deal Fire damage on Viridian Forest', types: ['Fire'] },
      // Separate single Water challenge
      psyduck: { id: 'psyduck', name: 'Psyduck', unlocked: false, eligible: false, cur: 0, max: 50, reqText: 'Defeat 50 enemies with a Water Pokémon', types: ['Water'] },
    },
    achs: {
      ach_fire1: { id: 'ach_fire1', name: 'Fire Mastery', desc: 'Defeat 500 enemies with a Fire Pokémon', cur: 100, max: 500, dust: 400, done: false },
      ach_fire2: { id: 'ach_fire2', name: 'Charmander Ace', desc: 'Win a run with Charmander on Viridian Forest', cur: 0, max: 1, dust: 500, done: false },
      ach_water1: { id: 'ach_water1', name: 'Water Splash', desc: 'Win a run with Squirtle', cur: 0, max: 1, dust: 1200, done: false },
    },
    lab: {}, builds: {}, meta: { runs: 0, maps: ['Viridian Forest', 'Rocky Desert'], diffs: [], played: [] },
  };
  win.localStorage.setItem('pbBot.leagueCache.v2', JSON.stringify(cache));
  const createdEls = [];
  const origCreate = win.document.createElement;
  win.document.createElement = (tag) => { const node = origCreate(tag); createdEls.push(node); return node; };
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;

  // 1) Normal League Auto-Run #1 picks eligible catch first (Slugma)
  createdEls.length = 0;
  bot.cfg.leagueGoal = { kind: 'all_league', key: '', label: '100% League' };
  bot.state.toggleAutoPlan('league', { stacked: false });
  assert.equal(bot.cfg.autoPlan, 'league');
  assert.equal(bot.cfg.autoPlanStacked, false);
  assert.match(bot.state.autoPlanTarget.title, /Catch Slugma/i, 'normal Auto-Run #1 picks eligible catch first');

  // Verify each stacking challenge with its own condition/progress got its own .ltl-subcard in the Progression Timeline!
  const kidsBoxes = createdEls.filter((n) => n.className === 'ltl-stack-kids');
  assert.ok(kidsBoxes.length >= 1, 'stacked timeline step must create .ltl-stack-kids container');
  const subCards = kidsBoxes[kidsBoxes.length - 1].children.filter((n) => typeof n.className === 'string' && n.className.includes('ltl-subcard'));
  assert.equal(subCards.length, 3, 'all 3 stacking Fire challenges with own conditions/progress must each get their own timeline card');
  assert.ok(subCards.some((n) => /Vulpix/.test(n.innerHTML) && /10\s*\/\s*100/.test(n.innerHTML)), 'Vulpix sub-card must show its own progress (10 / 100)');
  assert.ok(subCards.some((n) => /Growlithe/.test(n.innerHTML) && /5\s*\/\s*100/.test(n.innerHTML)), 'Growlithe sub-card must show its own progress (5 / 100)');
  assert.ok(subCards.some((n) => /Ponyta/.test(n.innerHTML) && /0\s*\/\s*50/.test(n.innerHTML)), 'Ponyta sub-card must show its own progress (0 / 50)');

  // 2) Stacked League Auto-Run (icon button) switches smoothly to the 3x Fire stack with Charmander!
  bot.state.toggleAutoPlan('league', { stacked: true });
  assert.equal(bot.cfg.autoPlan, 'league');
  assert.equal(bot.cfg.autoPlanStacked, true);
  assert.equal(bot.state.autoPlanTarget.stacked, true);
  assert.ok(bot.state.autoPlanTarget.stackCount >= 3, `expected >=3 stacked League unlocks, got ${bot.state.autoPlanTarget.stackCount}`);
  assert.equal(bot.state.autoPlanTarget.partner, 'Charmander', 'stacked League Auto-Run must pick Charmander for the 3x Fire stack');
  assert.ok((bot.cfg.leagueTarget?.targets?.length || 0) >= 3, 'in-game HUD targets must list all stacked unlocks');
  const liveSnap = bot.state.getRunChallengeSnapshot('Charmander');
  assert.ok(liveSnap && liveSnap.targets.length >= 3, 'live challenge view snapshot must include all stacked challenges');
  const snapNames = liveSnap.targets.map((t) => t.name);
  assert.ok(snapNames.includes('Vulpix') && snapNames.includes('Growlithe') && snapNames.includes('Ponyta'), 'live challenge view must include Vulpix, Growlithe, and Ponyta');

  // 3) Stacked Dust Auto-Run prioritizes the 2x Charmander Fire Dust combo over higher-single-dust Squirtle!
  bot.state.toggleAutoPlan('stardust', { stacked: true });
  assert.equal(bot.cfg.autoPlan, 'stardust');
  assert.equal(bot.cfg.autoPlanStacked, true);
  assert.equal(bot.state.autoPlanTarget.stacked, true);
  assert.ok(bot.state.autoPlanTarget.stackCount >= 2, `expected >=2 stacked Dust achievements, got ${bot.state.autoPlanTarget.stackCount}`);
  assert.equal(bot.state.autoPlanTarget.partner, 'Charmander', 'stacked Dust Auto-Run must pick the multi-achievement Charmander combo');
  assert.ok((bot.cfg.leagueTarget?.targets?.length || 0) >= 2, 'stacked Dust Auto-Run must populate all stacked achievements in leagueTarget.targets');

  // 4) Toggling same mode + stacked flag stops Auto-Run cleanly and clears autoPlanStacked
  bot.state.toggleAutoPlan('stardust', { stacked: true });
  assert.equal(bot.cfg.autoPlan, null);
  assert.equal(bot.cfg.autoPlanStacked, false);
  bot.stop();
});

test('Dojo simply presses the primary Select (E) button on the pre-picked challenge, never Later', () => {
  const { win } = createMockBrowser();
  win.document.documentElement.dataset = {};
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;
  const clicks = [];
  const mkBtn = (txt, cls = '') => ({
    textContent: txt, disabled: false, style: {}, isConnected: true,
    classList: { contains: (c) => cls.split(' ').includes(c) },
    click() { clicks.push(txt); },
  });
  const selectBtn = mkBtn('E  Select', 'btn green');
  const laterBtn = mkBtn('Later', 'btn ghost');
  const modal = {
    textContent: 'Dojo — Defeat 50 Fighting Pokémon',
    classList: { contains: () => false },
    querySelector: (sel) => (/dj-acts/.test(sel) && !/button|btn/.test(sel) ? {} : (/h1, h2/.test(sel) ? { textContent: 'Dojo Challenge' } : null)),
    querySelectorAll: (sel) => (/dj-acts|button, \.btn/.test(sel) ? [laterBtn, selectBtn] : []),
  };
  win.document.querySelector = (sel) => (sel === '.modal' ? modal : null);
  const run = { state: 'play', stage: 1, stageTime: 100, player: { pos: { x: 0, z: 0 }, hp: 100, maxHp: 100, level: 40, species: 'Charmander', moves: [] } };

  bot.state.handleModal(run, 1000);   // first sight
  bot.state.handleModal(run, 4000);   // after settle delay
  assert.deepEqual(clicks, ['E  Select'], 'must click the primary Select (E) button and never "Later"');

  // Skip mode leaves it to the exit handler
  clicks.length = 0;
  bot.cfg.dojoMode = 'skip';
  bot.state.modalEl = null;
  bot.state.handleModal(run, 10000);
  bot.state.handleModal(run, 13000);
  assert.ok(!clicks.includes('E  Select'), 'skip mode must not press Select');
  bot.stop();
});

test('Portal camp: Sanctuary boss loot -> Overtime -> camp, circle on any map, Ult/Mega camp spam, no runtime errors', () => {
  const { win } = createMockBrowser();
  win.document.documentElement.dataset = {};
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;
  const input = { keys: new Set(), pressed: new Set(), stickX: 0, stickY: 0 };
  const reset = () => { input.stickX = 0; input.stickY = 0; input.pressed.clear(); };
  const noErr = (why) => assert.equal(bot.state.lastError, undefined, `no runtime error (${why}): ${bot.state.lastError}`);
  bot.cfg.portal = true; bot.cfg.stayAtPortal = true; bot.cfg.enterOvertime = true; bot.cfg.portalLeaveHp = 40;
  bot.cfg.campCollectDrops = true; bot.cfg.campNoDmgExpand = false; bot.cfg.portalCampLeash = 15;
  const baseRun = (over = {}) => ({
    state: 'play', stage: 4, sanctuary: true, stageCleared: true, stageTime: 120, time: 1600, gold: 500,
    terrain: { walkLim: 90 },
    player: { pos: { x: 18, z: 0 }, hp: 100, maxHp: 100, level: 55, grounded: true, species: 'Charmander', moves: [] },
    enemies: { n: 0, alive: [], x: [], z: [], radius: [], flags: [], dying: [], charm: [] },
    interactables: { list: [{ kind: 'portal', x: 20, z: 0, used: false }], chestCost: () => 50, cageCost: () => 60 },
    pickups: { n: 0, alive: [], kind: [], x: [], z: [] },
    ...over,
  });

  // 1) Sanctuary boss just died: collect boss loot FIRST (even though Overtime is not started yet), then walk into the portal
  const run = baseRun();
  reset(); bot.frame(run, input);                                  // new-run reset frame
  bot.state.bossDeathPos = { x: 5, z: 0, stage: 4 };
  bot.state.campDropsDoneStage = -1;
  bot.state.clearedAt = win.performance.now();
  run.pickups = { n: 1, alive: [1], kind: [6], x: [6], z: [0] };    // Rare Candy near the boss death spot
  reset(); bot.frame(run, input);
  assert.equal(bot.state.portalCamp, false, 'must not camp before Overtime');
  assert.equal(bot.state.subTarget, 'Boss drop: Rare Candy', 'boss loot must be collected before entering the Sanctuary portal');
  noErr('boss loot sweep');

  // 1b) loot gone but just spawned-in window -> wait briefly instead of skipping the loot
  run.pickups = { n: 0, alive: [], kind: [], x: [], z: [] };
  bot.state.campDropsDoneStage = -1;
  bot.state.clearedAt = win.performance.now();
  reset(); bot.frame(run, input);
  assert.equal(bot.state.target, 'Waiting for boss drops', 'should wait a moment for late-spawning boss loot');
  bot.state.clearedAt = win.performance.now() - 6000;
  reset(); bot.frame(run, input);
  assert.equal(bot.state.target, 'portal', 'after the loot window the bot must walk into the portal to start Overtime');
  assert.equal(bot.state.portalCamp, false);

  // 1c) an inert overtime config object must NOT count as "already in Overtime"
  run.overtime = {};
  reset(); bot.frame(run, input);
  assert.equal(bot.state.target, 'portal', 'run.overtime = {} must still enter the portal to start Overtime');
  assert.equal(bot.state.portalCamp, false);
  run.overtime = { active: true };
  reset(); bot.frame(run, input);
  assert.equal(bot.state.portalCamp, true, 'active Overtime -> Portal Camp');
  noErr('overtime start');

  // 2) Portal camp circle works on ANY map and is bound to the leash
  const run2 = baseRun({ stage: 1, sanctuary: false, stageTime: 300, player: { pos: { x: 5, z: 0 }, hp: 100, maxHp: 100, level: 30, grounded: true, species: 'Charmander', moves: [] } });
  bot.cfg.portalCampCircle = false;
  reset(); bot.frame(run2, input);
  assert.equal(bot.state.target, 'Portal Camp (returning)', 'without circle: far from portal -> return');
  bot.cfg.portalCampCircle = true;
  reset(); bot.frame(run2, input);
  assert.match(bot.state.target, /^Portal Camp \(circle 15m\)/, 'portalCampCircle must circle at the leash radius on any map');
  bot.cfg.sanctuaryStrictCamp = true;                               // strict only applies in the Sanctuary
  reset(); bot.frame(run2, input);
  assert.match(bot.state.target, /^Portal Camp \(circle/, 'strict Sanctuary camp does not affect normal maps');
  bot.cfg.sanctuaryStrictCamp = false;
  noErr('camp circle');

  // 3) Ult / Mega camp spam (hold R / F) while camping with enemies nearby
  let ultFired = 0, formFired = 0;
  run2.player.pos = { x: 19, z: 0 };
  run2.enemies = { n: 1, alive: [1], x: [19], z: [18], radius: [0.5], flags: [0], dying: [0], charm: [0] };
  run2.ult = { ready: true, active: 0, fire() { ultFired++; } };      // fire() does not consume -> bot must fall back to a real key press & hold R
  run2.forms = { ready: true, charges: 1, fire() { formFired++; } };
  bot.cfg.autoUlt = true; bot.cfg.autoForm = true; bot.cfg.formMode = 'boss'; bot.cfg.ultMin = 12; bot.cfg.ultDive = false;
  bot.cfg.campUltSpam = false; bot.cfg.campMegaSpam = false;
  bot.state.lastUlt = 0; bot.state.lastForm = 0;
  reset(); bot.frame(run2, input);
  assert.equal(ultFired, 0, 'without the toggle, a lone enemy must not trigger Ult at the camp');
  assert.equal(formFired, 0, 'without the toggle, Mega must not fire (formMode = boss)');
  bot.cfg.campUltSpam = true; bot.cfg.campMegaSpam = true;
  bot.state.lastUlt = 0; bot.state.lastForm = 0;
  reset(); bot.frame(run2, input);
  assert.ok(bot.state.portalCamp, 'camping');
  assert.equal(ultFired, 1, 'camp Ult spam must fire immediately when ready');
  assert.equal(formFired, 1, 'camp Mega spam must fire immediately when ready');
  assert.ok(input.keys.has('KeyR') && input.keys.has('KeyF'), 'R and F must be held while ready');
  run2.ult.ready = false; run2.forms.ready = false;
  reset(); bot.frame(run2, input);
  assert.ok(!input.keys.has('KeyR') && !input.keys.has('KeyF'), 'held keys are released once Ult / Mega are no longer ready');

  // 4) campReturnOnDamage only triggers on REAL HP loss (>3.5m from portal), and stops once back at the portal!
  bot.cfg.campReturnOnDamage = true;
  bot.cfg.portalCampCircle = true;
  run2.enemies = { n: 0, alive: [], x: [], z: [], radius: [], flags: [], dying: [], charm: [] };
  run2.player.pos = { x: 8, z: 0 }; // 12m from portal at (20, 0)
  run2.player.hp = 90;              // Actual HP drop from 100 -> 90
  reset(); bot.frame(run2, input);
  assert.equal(bot.state.target, 'Portal Camp (returning after damage)', 'real HP drop while far from portal should return to portal');
  run2.player.pos = { x: 18, z: 0 }; // Back within 3.5m of portal
  reset(); bot.frame(run2, input);
  assert.notEqual(bot.state.target, 'Portal Camp (returning after damage)', 'once back at the portal (<=3.5m), stop returning and resume camping');

  // 5) Overtime confirmation button matches icon-prefixed & multilingual "To Overtime!" buttons (and skips Cancel/Leave)
  const otClicks = [];
  const mkOtBtn = (txt, ghost = false) => ({ textContent: txt, disabled: false, offsetParent: {}, classList: { contains: (c) => ghost && c === 'ghost' }, click() { otClicks.push(txt); } });
  const mockScope = { querySelectorAll: () => [mkOtBtn('Cancel', true), mkOtBtn('🔥 To Overtime!')] };
  const foundOt = bot.state.findOvertimeConfirmBtn(mockScope);
  assert.ok(foundOt, 'must match icon-prefixed "To Overtime!" button');
  foundOt.click();
  assert.deepEqual(otClicks, ['🔥 To Overtime!']);

  noErr('ult/mega spam & camp return');
  bot.stop();
});

test('Rift relic swap presses "Take none" when replacing would be a downgrade', () => {
  const { win } = createMockBrowser();
  win.document.documentElement.dataset = {};
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;
  const clicks = [];
  const mkCard = (cls, name) => ({
    className: cls, textContent: name, disabled: false, style: {},
    classList: { contains: (c) => cls.split(' ').includes(c) },
    querySelector: () => null,
    click() { clicks.push(name); },
  });
  const offer = mkCard('rl-card r2', 'Rare Offer');
  let ownedSwap = mkCard('rl-card rl-swap r3', 'Epic Owned');
  const noneBtn = { textContent: 'Take none', disabled: false, classList: { contains: () => false }, click() { clicks.push('Take none'); } };
  let phase = 'pick';
  const wrap = {
    offsetParent: {},
    querySelector: () => null,
    querySelectorAll: (sel) => {
      if (sel === '.rl-card.rl-swap') return phase === 'swap' ? [ownedSwap] : [];
      if (/rl-cards/.test(sel)) return phase === 'pick' ? [offer] : [];
      if (/button/.test(sel)) return [noneBtn];
      return [];
    },
  };
  win.document.querySelector = (sel) => (sel === '.rl-wrap' ? wrap : null);
  const run = { state: 'play', stage: 1, stageTime: 100, player: { pos: { x: 0, z: 0 }, hp: 100, maxHp: 100, level: 10, species: 'Charmander', moves: [] } };
  bot.state.handleModal(run, 1000);
  bot.state.handleModal(run, 2000);
  assert.deepEqual(clicks, ['Rare Offer'], 'picks the offered relic first');
  phase = 'swap';
  bot.state.handleModal(run, 3000);
  assert.deepEqual(clicks, ['Rare Offer', 'Take none'], 'every owned relic is better than the new one -> Take none');

  // Swapping a worse owned relic is still a real upgrade -> replace it
  clicks.length = 0; phase = 'pick';
  bot.state.handleModal(run, 5000);
  assert.deepEqual(clicks, ['Rare Offer']);
  ownedSwap = mkCard('rl-card rl-swap r0', 'Common Owned'); phase = 'swap';
  bot.state.handleModal(run, 6000);
  assert.deepEqual(clicks, ['Rare Offer', 'Common Owned'], 'replacing a lower tier relic must still happen');

  // Setting OFF -> old behavior (always replace the lowest)
  clicks.length = 0; phase = 'pick'; bot.cfg.relicTakeNone = false;
  bot.state.handleModal(run, 8000);
  ownedSwap = mkCard('rl-card rl-swap r3', 'Epic Owned'); phase = 'swap';
  bot.state.handleModal(run, 9000);
  assert.deepEqual(clicks, ['Rare Offer', 'Epic Owned'], 'with relicTakeNone OFF the lowest relic is replaced');
  bot.stop();
});

test('Notifications use the real rarity color (Legendary = gold, not the category color)', () => {
  const { win } = createMockBrowser();
  win.document.documentElement.dataset = {};
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;
  const mk = (cls) => ({ className: cls, querySelectorAll: () => [], querySelector: () => null, style: {} });
  const leg = bot.state.notifyDecision({ force: true, cat: 'Relic', title: 'Golden Idol', el: mk('rl-card r4'), accent: '#bc8cff' });
  assert.equal(leg.el.dataset.rarity, '4');
  assert.equal(leg.el.style.borderLeftColor, '#ffb020', 'legendary notification must use the legendary rarity color');
  const rare = bot.state.notifyDecision({ force: true, cat: 'Level-Up', title: 'Fire Blast', el: mk('card r2'), accent: '#52e074' });
  assert.equal(rare.el.style.borderLeftColor, '#4ea1ff', 'rare notification must use the rare rarity color');
  const plain = bot.state.notifyDecision({ force: true, cat: 'Shop', title: 'Loaded Dice', el: mk('card'), accent: '#ffd23f' });
  assert.equal(plain.el.style.borderLeftColor, '#ffd23f', 'no rarity detected -> keep the category accent');
  bot.stop();
});

test('Priority stats apply to Porygon stat upgrades and all upgrade modals (penalizing negative priority trade-offs)', () => {
  const { win } = createMockBrowser();
  win.document.documentElement.dataset = {};
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;
  bot.cfg.prioStats = ['luck', 'damage'];

  // 1) Positive vs negative priority stat trade-offs (e.g. Porygon stat upgrades)
  assert.ok(bot.state.prioTextScore('+20% Luck') > 4500, 'positive Luck boost must get full priority bonus');
  assert.ok(bot.state.prioTextScore('+25% Armor, -15% Luck') < 0, 'negative Luck trade-off must be penalized, not rewarded');
  assert.ok(bot.state.prioTextScore('+20% Luck') > bot.state.prioTextScore('+20% ATK'), 'first priority (Luck) must outrank second priority (Damage/ATK)');

  // 2) Move Speed priority must NOT falsely match "Attack Speed"
  bot.cfg.prioStats = ['moveSpeed'];
  assert.equal(bot.state.prioTextScore('+15% Attack Speed'), 0, 'Attack Speed must not trigger moveSpeed priority');
  assert.ok(bot.state.prioTextScore('+15% Move Speed') > 4500, 'Move Speed must trigger moveSpeed priority');

  // 3) Porygon modal picks the card boosting priority stat (+ATK) over a higher-rarity card that reduces it (-ATK)
  bot.cfg.prioStats = ['damage'];
  const clicks = [];
  const mkPgCard = (title, rar, body) => ({
    className: 'card',
    textContent: `${rar} ${title} ${body}`,
    disabled: false,
    style: { opacity: '1', getPropertyValue: () => '' },
    classList: { contains: () => false },
    querySelector: (sel) => {
      if (sel === '.top .rar' || sel === '.top') return { textContent: rar };
      if (sel === '.bd h3, h3') return { textContent: title };
      return null;
    },
    click() { clicks.push(title); },
  });
  const badTrade = mkPgCard('Shield Patch', 'Epic', '+30% Armor, -15% Damage');
  const goodPrio = mkPgCard('Overclock', 'Common', '+18% ATK');
  const modal = {
    textContent: 'Porygon Stat Upgrade',
    classList: { contains: () => false },
    querySelector: (sel) => (/h1, h2/.test(sel) ? { textContent: 'Porygon Upgrade' } : null),
    querySelectorAll: (sel) => (/\.cards|pg-opt/.test(sel) ? [badTrade, goodPrio] : []),
  };
  win.document.querySelector = (sel) => (sel === '.modal' ? modal : null);
  const run = { state: 'play', stage: 1, stageTime: 120, player: { pos: { x: 0, z: 0 }, hp: 100, maxHp: 100, level: 20, species: 'Charmander', moves: [] } };
  bot.state.handleModal(run, 1000);
  bot.state.handleModal(run, 4000);
  assert.deepEqual(clicks, ['Overclock'], 'Porygon modal must pick the +ATK priority upgrade over an Epic card with -Damage');
  bot.stop();
});

test('League DOM harvester reads multiple sibling challenges per Pokémon and tracks per-challenge progress', () => {
  const { win } = createMockBrowser();
  win.document.documentElement.dataset = {};
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;

  const mkNode = (tag, text, rect, children = []) => {
    const el = {
      nodeType: 1,
      tagName: tag,
      innerText: text,
      textContent: text,
      offsetParent: {},
      children,
      childNodes: children.length ? children : [{ nodeType: 3, nodeValue: text }],
      parentElement: null,
      getBoundingClientRect: () => ({ left: rect.left ?? 300, top: rect.top, right: rect.right ?? 820, bottom: rect.top + rect.height, width: rect.width ?? 520, height: rect.height }),
      querySelector: () => null,
      querySelectorAll: () => [],
      closest: () => null,
      matches: () => false,
      contains: (other) => other === el || children.some((c) => c.contains(other)),
      getAttribute: () => '',
      classList: { contains: () => false },
    };
    children.forEach((c) => { c.parentElement = el; });
    return el;
  };

  const hName = mkNode('H2', 'Volcarona', { top: 60, height: 32 });
  const c1Head = mkNode('DIV', 'CHALLENGE TO ADD IT TO YOUR LEAGUE', { top: 100, height: 18 });
  const c1Box = mkNode('DIV', 'CHALLENGE TO ADD IT TO YOUR LEAGUE\nBurn 4,000 Pokémon with Fire Pokémon.\n4000 / 4000\nChallenge complete!', { top: 100, height: 80 }, [c1Head]);
  const c2Box = mkNode('DIV', 'Win a run on Rocky Desert with a Fire Pokémon.\n0 / 1', { top: 186, height: 64 });
  const cWrap = mkNode('DIV', `${c1Box.innerText}\n${c2Box.innerText}`, { top: 100, height: 150 }, [c1Box, c2Box]);
  const stopHdr = mkNode('DIV', 'WHERE ITS LINE LIVES', { top: 280, height: 20 });
  const detEl = mkNode('DIV', `Volcarona\nFire\n${cWrap.innerText}\nWHERE ITS LINE LIVES\nRocky Desert\nLocked`, { left: 260, top: 40, right: 860, width: 600, height: 540 }, [hName, cWrap, stopHdr]);
  const allNodes = [hName, cWrap, c1Box, c1Head, c2Box, stopHdr];
  detEl.querySelectorAll = (sel) => {
    if (sel === '*') return allNodes;
    if (/h1|h2/.test(sel)) return [hName];
    return [];
  };
  detEl.querySelector = (sel) => (/h1|h2/.test(sel) ? hName : null);
  win.document.querySelectorAll = (sel) => (/section|article|aside|div/.test(sel) ? [detEl] : []);

  const cache = { mons: {}, achs: {}, lab: {}, builds: {}, meta: {} };
  const hits = bot.state.harvestLeagueDOM(cache, new Map(), null, 0, null, null, []);
  assert.ok(hits >= 1, 'should harvest Volcarona from detail panel');
  const mon = cache.mons.volcarona;
  assert.ok(mon, 'Volcarona entry must exist in cache');
  assert.equal(mon.challenges?.length, 2, 'must extract BOTH sibling challenges');
  assert.equal(mon.challenges[0].done, true, 'first challenge (4000/4000) must be marked done');
  assert.equal(mon.challenges[1].done, false, 'second sibling challenge (0/1) must be marked unfinished');
  assert.match(mon.reqText, /Rocky Desert/i, 'active reqText must focus on the remaining unfinished sibling challenge');
  assert.equal(mon.cur, 0, 'mon.cur should track the unfinished challenge progress');
  assert.equal(mon.max, 1, 'mon.max should track the unfinished challenge max');
  assert.equal(mon.eligible, false, 'must NOT mark eligible while a sibling challenge is still unfinished');
  bot.stop();
});

test('Region-aware map selection switches Gen 1 Kanto / Gen 2 Johto / Gen 3 Hoenn tabs and preserves maps across regions', () => {
  const { win } = createMockBrowser();
  win.document.documentElement.dataset = {};
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;

  let activeReg = 'kanto';
  let activeMap = 'Viridian Forest';
  const clicks = [];
  const mapsByReg = {
    kanto: ['Viridian Forest', 'Cerulean Cave'],
    johto: ['Ecruteak City', 'Mt. Silver'],
    hoenn: ['Petalburg Woods', 'Mt. Pyre'],
  };
  const mkTab = (regKey, label) => ({
    innerText: label, textContent: label, offsetParent: {}, disabled: false,
    classList: { contains: (c) => (c === 'on' && activeReg === regKey) || c === 'rg-gen' },
    getAttribute: () => '',
    closest: () => null,
    getBoundingClientRect: () => ({ left: 100, top: 80, width: 120, height: 32 }),
    click() { clicks.push(`tab:${regKey}`); activeReg = regKey; activeMap = mapsByReg[regKey][0]; },
  });
  const mkMap = (name) => ({
    innerText: name, textContent: name, offsetParent: {}, disabled: false, dataset: { name },
    classList: { contains: (c) => (c === 'on' && activeMap === name) || c === 'rg-card' },
    querySelector: () => ({ innerText: name, textContent: name }),
    getAttribute: () => '',
    closest: () => null,
    getBoundingClientRect: () => ({ left: 100, top: 160, width: 180, height: 120 }),
    click() { clicks.push(`map:${name}`); activeMap = name; },
  });
  const tabs = [mkTab('kanto', 'Gen 1 Kanto'), mkTab('johto', 'Gen 2 Johto'), mkTab('hoenn', 'Gen 3 Hoenn')];
  win.document.querySelectorAll = (sel) => {
    if (/\.rg-card/.test(sel)) return mapsByReg[activeReg].map(mkMap);
    if (/\.rg-gen|role="tab"/.test(sel)) return tabs;
    return [];
  };

  // 1) Want Hoenn map ("Mt. Pyre") while currently on Kanto -> probes Johto/Hoenn tabs, discovers all maps, and selects Mt. Pyre!
  bot.cfg.runMapMode = 'specific';
  bot.cfg.runMapName = 'Mt. Pyre';
  bot.state.autoPickedMap = null;
  let guard = 0;
  while (!bot.state.autoPickedMap && guard++ < 6) {
    bot.state.runMapSelectStep(null, 1000 + guard * 500);
  }
  assert.equal(activeReg, 'hoenn', 'must switch to Gen 3 Hoenn tab for Mt. Pyre');
  assert.equal(bot.state.autoPickedMap, 'Mt. Pyre', 'must select Mt. Pyre once Hoenn tab mounts');
  assert.ok(clicks.includes('map:Mt. Pyre'), 'must click Mt. Pyre map card');
  assert.ok(bot.state.discoveredMaps.includes('Viridian Forest') && bot.state.discoveredMaps.includes('Mt. Pyre'), 'must merge discovered maps across regions instead of overwriting');
  assert.equal(bot.state.mapRegions.mtpyre, 'hoenn', 'must remember Mt. Pyre belongs to Hoenn');

  // 2) Next time wanting a Kanto map ("Cerulean Cave") jumps directly to Kanto tab in 1 switch (using remembered mapRegions)!
  clicks.length = 0;
  bot.cfg.runMapName = 'Cerulean Cave';
  bot.state.autoPickedMap = null;
  bot.state.runMapSelectStep(null, 5000);
  assert.equal(activeReg, 'kanto', 'must jump directly to Gen 1 Kanto using remembered mapRegions');
  bot.state.runMapSelectStep(null, 5500);
  assert.equal(bot.state.autoPickedMap, 'Cerulean Cave', 'must select Cerulean Cave on the next tick');
  assert.deepEqual(clicks, ['tab:kanto', 'map:Cerulean Cave'], 'must jump directly without probing Johto');
  bot.stop();
});

test('inspect-state.mjs read-only inspector summarizes exported JSON safely and rejects non-JSON files', async () => {
  const { execFileSync } = await import('node:child_process');
  const os = await import('node:os');
  const fsMod = await import('node:fs');
  const pathMod = await import('node:path');
  const tmpFile = pathMod.join(os.tmpdir(), `pb-inspect-test-${Date.now()}.json`);
  const sample = {
    plannerCache: {
      mons: {
        charmander: { id: 'charmander', name: 'Charmander', unlocked: true, types: ['fire'], region: 'kanto', className: 'Striker', habitats: ['Viridian Forest'] },
        volcarona: { id: 'volcarona', name: 'Volcarona', unlocked: false, eligible: false, types: ['fire', 'bug'], reqText: 'Deal 50,000 shield reflection damage', cur: 100, max: 50000, challenges: [{ text: 'Burn 4,000', cur: 4000, max: 4000, done: true }, { text: 'Deal 50,000 shield reflection damage', cur: 100, max: 50000, done: false }] },
      },
      achs: {},
      builds: {},
      lab: {},
      meta: { maps: ['Viridian Forest', 'Mt. Pyre'], mapRegions: { viridianforest: 'kanto', mtpyre: 'hoenn' } },
    },
    runHistory: [],
  };
  fsMod.writeFileSync(tmpFile, JSON.stringify(sample), 'utf8');
  try {
    const out = execFileSync(process.execPath, [pathMod.resolve('inspect-state.mjs'), tmpFile, '--json', '--maps'], { encoding: 'utf8' });
    const parsed = JSON.parse(out);
    assert.equal(parsed.summary.pokemon.total, 2);
    assert.equal(parsed.summary.pokemon.multiChallenge, 1);
    assert.equal(parsed.weakChallenges.length, 1, 'should flag unrecognized challenge signal');
    assert.equal(parsed.maps.find((m) => m.name === 'Mt. Pyre')?.region, 'hoenn');
    let rejected = false;
    try { execFileSync(process.execPath, [pathMod.resolve('inspect-state.mjs'), pathMod.resolve('README.md')], { stdio: 'pipe' }); } catch { rejected = true; }
    assert.equal(rejected, true, 'must reject non-.json input files');
  } finally {
    try { fsMod.unlinkSync(tmpFile); } catch {}
  }
});

test('League analyzer heals k-suffixed progress, enforces regional counts/prereqs/modes, and matches Wet/Sleep/Dodge/Class kits', () => {
  const { win } = createMockBrowser();
  win.document.documentElement.dataset = {};
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;

  const cache = {
    mons: {
      // Unlocked Johto + Hoenn roster with diverse classes & types
      totodile: { id: 'totodile', name: 'Totodile', unlocked: true, region: 'johto', types: ['water'], className: 'Rain Dancer' },
      cyndaquil: { id: 'cyndaquil', name: 'Cyndaquil', unlocked: true, region: 'johto', types: ['fire'], className: 'Volcano' },
      taillow: { id: 'taillow', name: 'Taillow', unlocked: true, region: 'hoenn', types: ['flying', 'normal'], className: 'Swallow' },
      ralts: { id: 'ralts', name: 'Ralts', unlocked: true, region: 'hoenn', types: ['psychic', 'fairy'], className: 'Seer' },
      torchic: { id: 'torchic', name: 'Torchic', unlocked: true, region: 'hoenn', types: ['fire'], className: 'Blazing Fighter' },
      // Locked challenges straight from real backup patterns:
      chimecho: { id: 'chimecho', name: 'Chimecho', unlocked: false, eligible: true, cur: 9223, max: 12, region: 'hoenn', types: ['psychic'], reqText: 'Recover 12,000 HP. (only runs you start with a Hoenn Pokémon count) 9223 / 12k' },
      celebi: { id: 'celebi', name: 'Celebi', unlocked: false, eligible: false, cur: 2, max: 45, region: 'johto', types: ['psychic', 'grass'], reqText: 'Have 45 Johto members in your League. Defeat Celebi in the Shrine of Time on Hard with Johto Pokémon.' },
      marill: { id: 'marill', name: 'Marill', unlocked: false, eligible: false, cur: 100, max: 3000, region: 'johto', types: ['water'], reqText: 'Wet 3,000 Pokémon with Johto Pokémon.' },
      barboach: { id: 'barboach', name: 'Barboach', unlocked: false, eligible: false, cur: 10, max: 60, region: 'hoenn', types: ['water', 'ground'], reqText: 'Dodge 60 attacks with Hoenn Pokémon.' },
      lunatone: { id: 'lunatone', name: 'Lunatone', unlocked: false, eligible: false, cur: 0, max: 1500, region: 'hoenn', types: ['rock', 'psychic'], reqText: 'Put 1,500 Pokémon to sleep in a single run with Hoenn Pokémon.' },
      registeel: { id: 'registeel', name: 'Registeel', unlocked: false, eligible: false, cur: 0, max: 30000, region: 'hoenn', types: ['steel'], reqText: 'Have Wailmer and Relicanth in your League. Recover 30,000 HP with Hoenn Pokémon.' },
      wailmer: { id: 'wailmer', name: 'Wailmer', unlocked: false, eligible: false, cur: 0, max: 10, region: 'hoenn', types: ['water'], reqText: 'Wet 10 Pokémon with Hoenn Pokémon.' },
      relicanth: { id: 'relicanth', name: 'Relicanth', unlocked: false, eligible: false, cur: 0, max: 10, region: 'hoenn', types: ['water'], reqText: 'Win on the Storm Coast with Hoenn Pokémon.' },
      solrock: { id: 'solrock', name: 'Solrock', unlocked: false, eligible: false, cur: 0, max: 8, region: 'hoenn', types: ['rock', 'psychic'], reqText: 'Charge 8 comet shards in Survival with Hoenn Pokémon.' },
    },
    achs: {}, builds: {}, lab: {}, meta: { maps: [], diffs: [], played: [] },
  };
  const ld = bot.state.analyzeLeague(cache);

  // 1) Chimecho: 9223 / 12k must auto-heal to 9223 / 12000 and NOT be eligible!
  const chim = ld.byKey.get('chimecho');
  assert.equal(chim.mon.max, 12000, '12k suffix must parse as 12000');
  assert.equal(chim.status, 'doable', 'Chimecho at 9223/12000 must be doable, not eligible');

  // 2) Celebi: blocked by Johto regional count (2/45) AND parses Shrine of Time map!
  const cel = ld.byKey.get('celebi');
  assert.equal(cel.status, 'blocked', 'Celebi must be blocked by 45 Johto members requirement');
  assert.ok(cel.blockers.some((b) => /Johto/i.test(b)), 'Celebi blocker must mention Johto count');
  assert.equal(cel.p.reqMap, 'Shrine of Time', 'must dynamically extract "Shrine of Time" map name');

  // 3) Marill (Wet), Barboach (Dodge), Lunatone (Sleep) pick the right kit/class starters!
  assert.equal(ld.byKey.get('marill').bestMon?.name, 'Totodile', 'Wet challenge must prefer Water/Rain Dancer Totodile over Fire Cyndaquil');
  assert.equal(ld.byKey.get('barboach').bestMon?.name, 'Taillow', 'Dodge challenge must prefer Swallow/Flying Taillow');
  assert.equal(ld.byKey.get('lunatone').bestMon?.name, 'Ralts', 'Sleep challenge must prefer Psychic/Fairy Ralts over Fire Torchic');

  // 4) Registeel blocked by Wailmer + Relicanth; Relicanth extracts Storm Coast; Solrock blocked by Survival mode!
  const reg = ld.byKey.get('registeel');
  assert.equal(reg.status, 'blocked', 'Registeel must be blocked until Wailmer and Relicanth are unlocked');
  assert.ok(reg.missingPartners.includes('wailmer') && reg.missingPartners.includes('relicanth'), 'Registeel must list both Wailmer and Relicanth as missing prerequisites');
  assert.equal(ld.byKey.get('relicanth').p.reqMap, 'Storm Coast', 'must dynamically extract "Storm Coast" map name');
  assert.equal(ld.byKey.get('solrock').status, 'blocked', 'Survival-only Solrock must be blocked for Classic Auto-Run');
  bot.stop();
});

test('League analyzer parses unlocked kit moves/passives, handles Electrocuted reactions, and demotes stale eligible on unmet prereqs', () => {
  const { win } = createMockBrowser();
  win.document.documentElement.dataset = {};
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;
  const cache = {
    mons: {
      // Unlocked Johto & Hoenn mons with realistic kit text in reqText
      chikorita: { id: 'chikorita', name: 'Chikorita', unlocked: true, region: 'johto', types: ['grass'], className: 'Flower Guardian', reqText: 'Evolve during a run Class passive Leaf Guard Ultimate Vine Storm Starter Razor Leaf' },
      snubbull: { id: 'snubbull', name: 'Snubbull', unlocked: true, region: 'johto', types: ['fairy'], className: 'Bulldog', reqText: 'Evolve during a run Class passive Intimidate Ultimate Play Rough Body Slam · Lv. 4 Can cause paralyzed.' },
      totodile: { id: 'totodile', name: 'Totodile', unlocked: true, region: 'johto', types: ['water'], className: 'Jaws', reqText: 'Evolve during a run Class passive Torrent Soaks enemies. Water Gun · Starter Can cause wet.' },
      togepi: { id: 'togepi', name: 'Togepi', unlocked: true, region: 'johto', types: ['fairy'], className: 'Chance', reqText: 'Evolve during a run Class passive Serene Grace Yawn · Lv. 2 Can cause asleep.' },
      hitmontop: { id: 'hitmontop', name: 'Hitmontop', unlocked: true, region: 'johto', types: ['fighting'], className: 'Spinning Top', reqText: "Doesn't evolve: stronger at levels 24 and 44 Class passive Rapid Spin Dodge chance +20%, dodges attacks." },
      pikachu: { id: 'pikachu', name: 'Pikachu', unlocked: true, region: 'kanto', types: ['electric'], className: 'Electric', reqText: 'Evolve during a run Class passive Static Thunderbolt · Starter Can cause paralyzed.' },
      // Locked challenges
      mareep: { id: 'mareep', name: 'Mareep', unlocked: false, eligible: false, cur: 791, max: 3000, region: 'johto', types: ['electric'], reqText: 'Paralyze 3,000 Pokémon in runs that you start with a Johto Pokémon (Dunsparce paralyzes).' },
      chinchou: { id: 'chinchou', name: 'Chinchou', unlocked: false, eligible: false, cur: 357, max: 1500, region: 'johto', types: ['water', 'electric'], reqText: 'Trigger the Electrocuted reaction (soak a Pokémon and hit it with an Electric attack) on 1,500 Pokémon with Johto Pokémon.' },
      hoppip: { id: 'hoppip', name: 'Hoppip', unlocked: false, eligible: false, cur: 153, max: 1500, region: 'johto', types: ['grass'], reqText: 'Put 1,500 Pokémon to sleep with Johto Pokémon.' },
      yanma: { id: 'yanma', name: 'Yanma', unlocked: false, eligible: false, cur: 47, max: 60, region: 'johto', types: ['bug'], reqText: 'Dodge 60 attacks with Johto Pokémon.' },
      entei: { id: 'entei', name: 'Entei', unlocked: false, eligible: true, cur: 3000, max: 3000, region: 'johto', types: ['fire'], reqText: 'Have 32 Johto members in your League. Burn 3,000 Pokémon in a single run with Johto Pokémon.' },
      groudon: { id: 'groudon', name: 'Groudon', unlocked: false, eligible: true, cur: 3000, max: 3000, region: 'hoenn', types: ['ground'], reqText: 'Have 45 Hoenn members in your League. Capture Registeel. Burn 3,000 Pokémon in a single run with Hoenn Pokémon.' },
      registeel: { id: 'registeel', name: 'Registeel', unlocked: false, eligible: false, cur: 0, max: 30000, region: 'hoenn', types: ['steel'], reqText: 'Recover 30,000 HP with Hoenn Pokémon.' },
    },
    achs: {}, builds: {}, lab: {}, meta: { maps: [], diffs: [], played: [] },
  };
  const ld = bot.state.analyzeLeague(cache);

  // 1) Kit-verified picks beat type/class guesses
  assert.equal(ld.byKey.get('mareep').bestMon?.name, 'Snubbull', 'Johto Paralyze must pick kit-verified Snubbull over Chikorita');
  assert.equal(ld.byKey.get('hoppip').bestMon?.name, 'Togepi', 'Johto Sleep must pick kit-verified Togepi');
  assert.equal(ld.byKey.get('yanma').bestMon?.name, 'Hitmontop', 'Johto Dodge must pick kit-verified Hitmontop');

  // 2) Electrocuted reaction must NOT require Electric class/type and must recommend Totodile
  const chin = ld.byKey.get('chinchou');
  assert.equal(chin.p.reqClasses.length, 0, 'Electrocuted reaction must not match Pikachu className "Electric"');
  assert.equal(chin.p.reqTypes.length, 0, 'Electrocuted reaction must not hard-filter starter types');
  assert.equal(chin.bestMon?.name, 'Totodile', 'Electrocuted reaction must recommend Wet/Soak starter Totodile');

  // 3) Stale eligible: true must be demoted to blocked when region count or required mons are unmet
  const ent = ld.byKey.get('entei');
  assert.equal(ent.status, 'blocked', 'Entei with stale eligible=true must be blocked when Johto count < 32');
  assert.equal(ent.mon.eligible, false, 'Entei stale eligible flag must be auto-healed to false');
  const gro = ld.byKey.get('groudon');
  assert.equal(gro.status, 'blocked', 'Groudon with stale eligible=true must be blocked when Registeel is locked and Hoenn < 45');
  assert.equal(gro.mon.eligible, false, 'Groudon stale eligible flag must be auto-healed to false');
  bot.stop();
});

test('In-run card drafting biases toward active challenge Wet/Sleep/Dodge/Electrocuted missing half & harvestVisibleMaps discovers region maps', () => {
  const { win } = createMockBrowser();
  win.setTimeout = (fn) => { fn(); return 1; };
  let activeDomCards = [];
  win.document.querySelectorAll = (sel) => (sel === '.cards .card.offer' ? activeDomCards : []);
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;

  const makeCard = (name, desc) => {
    const c = {
      offsetParent: {},
      textContent: `${name} ${desc}`,
      clicked: false,
      classList: { contains: () => false },
      querySelector: (s) => (s.includes('h3') ? { textContent: name } : null),
      querySelectorAll: () => [],
      click() { this.clicked = true; },
    };
    return c;
  };

  // 1) Electrocuted reaction (wet + paralyze) on a Water starter (Totodile) must draft Electric/Paralyze move over a higher-rarity generic move!
  bot.cfg.autoPick = true;
  bot.cfg.inRunCriteriaDraft = true;
  bot.cfg.leagueTarget = { name: 'Chinchou', tags: ['wet', 'paralyze'], types: [] };
  const fakeRun = {
    stage: 1, time: 60,
    player: { hp: 100, maxHp: 100, moves: [{ def: { name: 'Water Gun', type: 'water', desc: 'Can cause wet.' }, level: 2 }] },
  };
  activeDomCards = [makeCard('Tackle', 'Basic normal strike.'), makeCard('Thunder Shock', 'Electric bolt. Can cause paralyzed.')];
  bot.levelUp(fakeRun, [
    { kind: 'newMove', name: 'Tackle', rarity: 2 },
    { kind: 'newMove', name: 'Thunder Shock', rarity: 1 },
  ], ['damage', 'damage'], null);
  assert.equal(activeDomCards[1].clicked, true, 'Electrocuted reaction with Water starter must click missing Electric/Paralyze move');

  // 2) Sleep challenge must prefer Sleep move over higher-rarity generic move
  bot.cfg.leagueTarget = { name: 'Hoppip', tags: ['sleep'], types: [] };
  activeDomCards = [makeCard('Scratch', 'Basic claw slash.'), makeCard('Hypnosis', 'Puts enemies to sleep.')];
  bot.levelUp(fakeRun, [
    { kind: 'newMove', name: 'Scratch', rarity: 2 },
    { kind: 'newMove', name: 'Hypnosis', rarity: 1 },
  ], ['damage', 'statusChance'], null);
  assert.equal(activeDomCards[1].clicked, true, 'Sleep challenge must click Sleep/statusChance move');

  // 3) harvestVisibleMaps helper exists and returns null cleanly when not on Map Select screen
  assert.equal(typeof bot.state.harvestVisibleMaps, 'function', 'state.harvestVisibleMaps must be exposed for Scan All Screens');
  assert.equal(bot.state.harvestVisibleMaps(), null, 'harvestVisibleMaps returns null when no map cards are visible');
  bot.stop();
});

test('Anti-zigzag smoothMove sweeps forward through dense coins/XP at full unit speed and snaps instantly for hazards', () => {
  const { win } = createMockBrowser();
  win.document.documentElement.dataset = {};
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;
  bot.cfg.autoMove = true;
  bot.cfg.smoothMove = true;
  bot.cfg.secondaryGoal = true;
  bot.cfg.getLoot = true;
  bot.cfg.xpW = 5;

  // 1) Forward-momentum bias: heading +X, two equidistant coins at (-5, 0) behind and (+5, 0) ahead -> must sweep ahead (+X), not U-turn!
  bot.state.smoothDir = [1, 0];
  const input1 = { keys: new Set(), pressed: new Set(), stickX: 0, stickY: 0 };
  const run1 = {
    state: 'play', stage: 1, stageTime: 60, time: 60, camYaw: 0,
    terrain: { walkLim: 100 },
    player: { pos: { x: 0, z: 0 }, hp: 100, maxHp: 100, level: 5, grounded: true, moves: [] },
    enemies: { n: 0, alive: [], x: [], z: [] },
    interactables: { list: [] },
    pickups: { n: 2, alive: [1, 1], kind: [1, 1], x: [-5, 5], z: [0, 0] }, // kind 1 = coin
  };
  bot.frame(run1, input1);
  assert.ok(input1.stickX > 0.9, `Must sweep forward toward ahead coin (stickX=${input1.stickX})`);
  assert.ok(Math.abs(Math.hypot(input1.stickX, input1.stickY) - 1) < 0.01, 'Smoothed stick vector must stay unit length (full speed)');

  // 2) Smooth turn instead of instant 180° stall when only a behind coin remains
  const input2 = { keys: new Set(), pressed: new Set(), stickX: 0, stickY: 0 };
  const run2 = {
    ...run1,
    pickups: { n: 1, alive: [1], kind: [1], x: [-6, 0], z: [0, 0] },
  };
  bot.state.smoothDir = [1, 0];
  bot.frame(run2, input2);
  assert.ok(Math.abs(Math.hypot(input2.stickX, input2.stickY) - 1) < 0.01, '180° reversal must arc smoothly at unit speed without stalling');
  assert.ok(input2.stickX > 0, `Smooth sweep should arc gradually rather than snapping instantly to -1 (stickX=${input2.stickX})`);

  // 3) Emergency AoE telegraph must bypass smoothing and snap immediately away!
  bot.cfg.ignoreDangerFullHp = false;
  const input3 = { keys: new Set(), pressed: new Set(), stickX: 0, stickY: 0 };
  const run3 = {
    ...run1,
    pickups: { n: 0, alive: [], kind: [], x: [], z: [] },
    hazards: [{ x: 1, z: 0, r: 6 }],
  };
  bot.state.smoothDir = [1, 0];
  bot.frame(run3, input3);
  assert.ok(input3.stickX < -0.5, `Emergency hazard telegraph must bypass smoothing and snap away immediately (stickX=${input3.stickX})`);
  bot.stop();
});

test('Map, Generation, and Region parsing (Gen 1/2/3, atop Tin Tower, Ilex Forest) and Auto-Run stale-map re-selection across region tabs', () => {
  const { win } = createMockBrowser();
  let curReg = 'kanto';
  let clickedMap = '';
  const makeTab = (label, key) => ({
    offsetParent: {},
    innerText: label,
    textContent: label,
    classList: { contains: (c) => (c === 'active' || c === 'on') ? curReg === key : false },
    getAttribute: (a) => (a === 'aria-selected' ? String(curReg === key) : null),
    closest: () => null,
    getBoundingClientRect: () => ({ top: 40, height: 32, width: 120 }),
    click() { curReg = key; },
  });
  const makeMapCard = (name, badge = '') => ({
    offsetParent: {},
    innerText: badge ? `${badge}\n${name}` : name,
    textContent: badge ? `${badge}\n${name}` : name,
    dataset: {},
    classList: { contains: (c) => (c === 'on' || c === 'active') ? clickedMap === name : false },
    getAttribute: () => null,
    querySelector: (s) => (s.includes('h3') ? { innerText: name, textContent: name } : null),
    getBoundingClientRect: () => ({ top: 120, height: 90, width: 140 }),
    click() { clickedMap = name; },
  });
  const tabs = [makeTab('Gen 1 · Kanto', 'kanto'), makeTab('Gen 2 · Johto', 'johto')];
  const mapsByReg = {
    kanto: [makeMapCard('Viridian Forest', 'NEW'), makeMapCard('Rocky Desert')],
    johto: [makeMapCard('Ilex Forest', 'GEN 2'), makeMapCard('Ecruteak City', 'NEW')],
  };
  win.document.querySelectorAll = (sel) => {
    if (sel.includes('.rg-card')) return mapsByReg[curReg] || [];
    if (sel.includes('[role="tab"]')) return tabs;
    return [];
  };

  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;

  // 1) Generation & atop/Ilex Forest parsing without pre-populated habitats
  const cache = {
    mons: {
      totodile: { id: 'totodile', name: 'Totodile', unlocked: true, region: 'johto', types: ['water'] },
      hooh: { id: 'hooh', name: 'Ho-Oh', unlocked: false, cur: 0, max: 1, region: 'johto', types: ['fire'], reqText: 'Defeat Ho-Oh atop the Tin Tower on Hard with Gen 2 Pokémon.' },
      corsola: { id: 'corsola', name: 'Corsola', unlocked: false, cur: 0, max: 5000, region: 'johto', types: ['water'], reqText: 'Get 5,000 KOs in Ilex Forest with Generation 2 Pokémon.' },
      raikou: { id: 'raikou', name: 'Raikou', unlocked: false, cur: 1, max: 30, region: 'johto', types: ['electric'], reqText: 'Have 30 Gen 2 members in your League.' },
    },
    achs: {}, builds: {}, lab: {}, meta: { maps: [], diffs: [], played: [] },
  };
  const ld = bot.state.analyzeLeague(cache);
  assert.equal(ld.byKey.get('hooh').p.reqMap, 'Tin Tower', 'must extract "Tin Tower" from "atop the Tin Tower"');
  assert.ok(ld.byKey.get('hooh').p.reqRegions.includes('johto'), 'must map "Gen 2" to "johto"');
  assert.equal(ld.byKey.get('corsola').p.reqMap, 'Ilex Forest', 'must extract full "Ilex Forest" rather than bare "Forest"');
  assert.ok(ld.byKey.get('corsola').p.reqRegions.includes('johto'), 'must map "Generation 2" to "johto"');
  assert.equal(ld.byKey.get('raikou').status, 'blocked', '"Have 30 Gen 2 members" must block when Johto count is 1');

  // 2) Auto-Run map selection: stale state.autoPickedMap ("Viridian Forest") must NOT block switching to "Ecruteak City" in Gen 2 Johto!
  bot.cfg.runMapMode = 'auto';
  bot.state.autoPickedMap = 'Viridian Forest';
  const step1 = bot.state.runMapSelectStep({ map: 'Ecruteak City' }, 1000);
  assert.equal(step1, true, 'first step must switch region tab from Kanto to Johto');
  assert.equal(curReg, 'johto', 'region tab must now be Johto');
  const step2 = bot.state.runMapSelectStep({ map: 'Ecruteak City' }, 2000);
  assert.equal(step2, true, 'second step must click Ecruteak City');
  assert.equal(clickedMap, 'Ecruteak City', 'Ecruteak City must be selected');
  assert.equal(bot.state.autoPickedMap, 'Ecruteak City', 'autoPickedMap must update to Ecruteak City');
  bot.stop();
});

test('Johto & Hoenn map mechanics: stand-to-charge pillars, Sootopolis Red/Blue Orbs (E), and wandering Legendary Beasts / Meteorites', () => {
  const { win } = createMockBrowser();
  win.document.documentElement.dataset = {};
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;
  bot.cfg.autoMove = true;
  bot.cfg.useMisc = true;
  bot.cfg.hunt = true;

  // 1) Stand-to-charge Pillar (r: 4, charge: 0.4) -> bot locks onto charging pillar and does NOT spam E
  const pillar = { kind: 'pillar', x: 1, z: 0, r: 4, charge: 0.4, used: false };
  let interacted = null;
  const run1 = {
    state: 'play', stage: 1, stageTime: 90, time: 90, camYaw: 0,
    terrain: { walkLim: 100 },
    player: { pos: { x: 0, z: 0 }, hp: 100, maxHp: 100, level: 10, grounded: true, moves: [] },
    enemies: { n: 0, alive: [], x: [], z: [] },
    interactables: { list: [pillar], nearest: pillar, interact(o) { interacted = o; } },
    pickups: { n: 0, alive: [], kind: [], x: [], z: [] },
  };
  bot.frame(run1, { keys: new Set(), pressed: new Set(), stickX: 0, stickY: 0 });
  assert.ok(/Charging pillar 40%/i.test(bot.state.target), `Bot must charge stand-at pillar (got "${bot.state.target}")`);
  assert.equal(interacted, null, 'Stand-to-charge pillar must NOT press E');

  // 2) Sootopolis Red Orb (E-interactable, no stay radius) -> bot prioritizes and interacts with E
  bot.state.altar = null;
  const orb = { kind: 'redorb', x: 1, z: 0, used: false };
  const run2 = {
    ...run1,
    interactables: { list: [orb], nearest: orb, interact(o) { interacted = o; } },
  };
  bot.frame(run2, { keys: new Set(), pressed: new Set(), stickX: 0, stickY: 0 });
  assert.equal(interacted, orb, 'Bot must interact (E) with Sootopolis Red Orb');

  // 3) Ecruteak City wandering Legendary Beast (Raikou) -> chased as top priority
  const run3 = {
    ...run1,
    interactables: { list: [] },
    enemies: { n: 1, alive: [1], x: [12], z: [0], radius: [1], flags: [0], name: ['Raikou'], fleeing: [1] },
  };
  bot.frame(run3, { keys: new Set(), pressed: new Set(), stickX: 0, stickY: 0 });
  assert.equal(bot.state.target, 'Hunt Roaming Pokémon', 'Bot must aggressively chase wandering Ecruteak Legendary Beast');
  bot.stop();
});

test('Choose Map horizontal strip detects GEN 1 Kanto / GEN 2 Johto pills, skips locked GEN 3 Hoenn, and selects Johto maps', () => {
  const { win } = createMockBrowser();
  let curReg = 'kanto';
  let clickedMap = '';
  const makePill = (label, key, locked = false) => ({
    offsetParent: {},
    innerText: label,
    textContent: label,
    className: locked ? 'gen-pill locked' : (curReg === key ? 'gen-pill active' : 'gen-pill'),
    get classList() { return { contains: (c) => this.className.split(' ').includes(c) }; },
    getAttribute: () => null,
    closest: () => null,
    querySelector: () => (locked ? { className: 'lock' } : null),
    getBoundingClientRect: () => ({ top: 14, height: 42, width: 120 }),
    click() { if (!locked) { curReg = key; tabs.forEach((t) => { if (!t._locked) t.className = t._key === curReg ? 'gen-pill active' : 'gen-pill'; }); } },
    _key: key, _locked: locked,
  });
  const tabs = [
    makePill('GEN 1\nKanto', 'kanto', false),
    makePill('GEN 2\nJohto', 'johto', false),
    makePill('GEN 3\nHoenn 🔒', 'hoenn', true),
  ];
  const outerBar = {
    offsetParent: {},
    innerText: 'GEN 1 Kanto GEN 2 Johto GEN 3 Hoenn',
    textContent: 'GEN 1 Kanto GEN 2 Johto GEN 3 Hoenn',
    className: 'gen-bar',
    classList: { contains: () => false },
    getAttribute: () => null,
    closest: () => null,
    querySelector: () => null,
    getBoundingClientRect: () => ({ top: 10, height: 48, width: 260 }),
  };
  const makeMapPill = (name) => ({
    offsetParent: {},
    innerText: name,
    textContent: name,
    className: 'map-pill',
    classList: { contains: (c) => c === 'active' && clickedMap === name },
    getAttribute: () => null,
    closest: () => null,
    querySelector: () => null,
    contains: () => false,
    getBoundingClientRect: () => ({ top: 88, height: 46, width: 155 }),
    click() { clickedMap = name; },
  });
  const mapsByReg = {
    kanto: [makeMapPill('Viridian Forest'), makeMapPill('Rocky Desert'), makeMapPill('Storm Coast')],
    johto: [makeMapPill('Ilex Forest'), makeMapPill('Ecruteak City'), makeMapPill('Mt. Silver')],
  };
  win.document.querySelector = (sel) => (sel === '.rg-tier' ? { offsetParent: {} } : null);
  win.document.querySelectorAll = (sel) => {
    if (sel.includes('.rg-card')) return []; // New horizontal strip has no .rg-card
    if (sel.includes('.map-pill')) return mapsByReg[curReg] || [];
    if (sel.includes('.gen-tab')) return [outerBar, ...tabs];
    return [];
  };

  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;

  const h1 = bot.state.harvestVisibleMaps();
  assert.ok(h1, 'must detect horizontal map strip without .rg-card');
  assert.equal(h1.mapList.length, 3, 'must detect all 3 Kanto map pills');
  assert.equal(h1.regionTabs.map((t) => t.key).join(','), 'kanto,johto', 'must detect GEN 1 Kanto & GEN 2 Johto and skip outer container + locked GEN 3 Hoenn');

  bot.cfg.runMapMode = 'auto';
  assert.equal(bot.state.runMapSelectStep({ map: 'Ecruteak City' }, 1000), true, 'must switch from GEN 1 Kanto to GEN 2 Johto');
  assert.equal(curReg, 'johto', 'active region must now be Johto');
  assert.equal(bot.state.runMapSelectStep({ map: 'Ecruteak City' }, 2000), true, 'must select Ecruteak City');
  assert.equal(clickedMap, 'Ecruteak City');
  bot.stop();
});

test('Upgraded projectile & beam evasion picks the open side away from walls and sidesteps linear boss beams', () => {
  const { win } = createMockBrowser();
  win.document.documentElement.dataset = {};
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;
  bot.cfg.autoMove = true;
  bot.cfg.dodgeHazards = true;
  bot.cfg.ignoreDangerFullHp = false;

  // 1) Dead-center incoming shot along +X near the +Z map edge (z=88, walkLim=100) -> must sidestep toward -Z (open arena), NOT +Z (into wall)!
  const inp1 = { keys: new Set(), pressed: new Set(), stickX: 0, stickY: 0 };
  const run1 = {
    state: 'play', stage: 1, stageTime: 60, time: 60, camYaw: 0,
    terrain: { walkLim: 100 },
    player: { pos: { x: 0, z: 88 }, hp: 100, maxHp: 100, level: 10, grounded: true, moves: [] },
    enemies: { n: 0, alive: [], x: [], z: [] },
    interactables: { list: [] },
    pickups: { n: 0, alive: [], kind: [], x: [], z: [] },
    enemyShots: [{ x: -8, z: 88, vx: 20, vz: 0, r: 1 }],
  };
  bot.frame(run1, inp1);
  // camYaw=0 -> forward = (0, -1), so moving toward -Z means stickY > 0!
  assert.ok(inp1.stickY > 0.5, `Must sidestep away from +Z wall toward -Z (stickY=${inp1.stickY})`);

  // 2) Linear beam telegraph along X axis through player (0, 0) -> must sidestep perpendicular along Z!
  const inp2 = { keys: new Set(), pressed: new Set(), stickX: 0, stickY: 0 };
  const run2 = {
    ...run1,
    player: { pos: { x: 0, z: 0.5 }, hp: 100, maxHp: 100, level: 10, grounded: true, moves: [] },
    enemyShots: [],
    beams: [{ x1: -10, z1: 0, x2: 10, z2: 0, width: 3 }],
  };
  bot.frame(run2, inp2);
  assert.ok(Math.abs(inp2.stickY) > 0.7, `Must sidestep perpendicular out of linear beam (stickY=${inp2.stickY})`);
  bot.stop();
});

test('Speedrun (Time Attack) mode rushes Boss & Portal immediately, skips slow NPCs/altars/camping, drafts DPS+Speed, and tracks map grades/regions', () => {
  const { win } = createMockBrowser();
  win.document.documentElement.dataset = {};
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;
  bot.cfg.autoMove = true;
  bot.cfg.goalMode = 'speedrun';
  bot.cfg.bossAt3 = true;
  bot.cfg.bossAtMin = 4;       // Normally waits until 360s
  bot.cfg.stayAtPortal = true; // Must be overridden in speedrun mode
  bot.cfg.enterOvertime = true;
  bot.cfg.useNpc = true;
  bot.cfg.useMisc = true;

  // 1) At stageTime=5s with an Altar nearby and a Boss Shrine farther away -> Speedrun must rush Boss Shrine immediately and ignore Altar!
  const run1 = {
    state: 'play', stage: 1, stageTime: 5, time: 5, camYaw: 0, bossSpawned: false, stageCleared: false,
    terrain: { walkLim: 100 },
    player: { pos: { x: 0, z: 0 }, hp: 100, maxHp: 100, level: 5, grounded: true, moves: [] },
    enemies: { n: 0, alive: [], x: [], z: [] },
    interactables: { list: [
      { kind: 'altar', x: 5, z: 0, r: 4, charge: 0, used: false },
      { kind: 'dojo', x: 6, z: 0, used: false },
      { kind: 'boss', x: 40, z: 0, used: false },
    ] },
    pickups: { n: 0, alive: [], kind: [], x: [], z: [] },
  };
  bot.frame(run1, { keys: new Set(), pressed: new Set(), stickX: 0, stickY: 0 });
  assert.equal(bot.state.target, 'boss', 'Speedrun mode must rush Boss Shrine immediately at t=5s');

  // 1b) After a failed Speedrun bumps speedrunDelays to 90s -> at t=30s bot farms XP/free chests first instead of rushing Boss early!
  bot.state.actualRunMap = 'Viridian Forest';
  bot.state.actualRunDiff = 'hard';
  bot.cfg.speedrunDelays = { 'viridianforest|hard': 90 };
  const run1b = { ...run1, stageTime: 30, time: 30, interactables: { list: [{ kind: 'freechest', x: 8, z: 0, used: false }, { kind: 'boss', x: 40, z: 0, used: false }] } };
  bot.frame(run1b, { keys: new Set(), pressed: new Set(), stickX: 0, stickY: 0 });
  assert.equal(bot.state.target, 'freechest', 'With 90s adaptive backoff, Speedrun must farm before summoning Boss at t=30s');
  const run1c = { ...run1b, stageTime: 95, time: 95 };
  bot.frame(run1c, { keys: new Set(), pressed: new Set(), stickX: 0, stickY: 0 });
  assert.equal(bot.state.target, 'boss', 'Once adaptive backoff (90s) elapses, Speedrun must rush Boss Shrine');
  bot.cfg.speedrunDelays = {};

  // 2) After boss dies in Sanctuary -> Speedrun must enter Portal immediately (no Portal Camp, no Overtime!)
  const run2 = {
    ...run1,
    stage: 4, sanctuary: true, bossSpawned: true, stageCleared: true,
    interactables: { list: [{ kind: 'portal', x: 20, z: 0, used: false }] },
  };
  bot.frame(run2, { keys: new Set(), pressed: new Set(), stickX: 0, stickY: 0 });
  assert.equal(bot.state.portalCamp, false, 'Speedrun mode must never portal camp');
  assert.equal(bot.state.target, 'portal', 'Speedrun mode must head straight into portal after boss dies');

  // 3) Map & Region progress registration stores unlocked/locked regions & Time Attack grades
  bot.state.registerDiscoveredMaps(['Viridian Forest', 'Rocky Desert'], 'kanto', [
    { key: 'kanto', label: 'GEN 1 Kanto', locked: false },
    { key: 'hoenn', label: 'GEN 3 Hoenn', locked: true },
  ]);
  bot.state.registerMapTimeAttack({ mapName: 'Viridian Forest', region: 'kanto', diff: 'hard', bestTimeText: '18:42.5', bestTimeSec: 1122.5, grade: 'silver' });
  const saved = JSON.parse(win.localStorage.getItem('pbBot.leagueCache.v2') || '{}');
  assert.equal(saved.regions?.kanto?.unlocked, true, 'Kanto region must be stored as unlocked');
  assert.equal(saved.regions?.hoenn?.unlocked, false, 'Hoenn region must be stored as locked');
  assert.equal(saved.maps?.viridianforest?.grade, 'silver', 'Time Attack grade must be persisted');
  assert.equal(saved.maps?.viridianforest?.bestTimeText, '18:42.5', 'Time Attack best time must be persisted');
  bot.stop();
});

test('Future-proof unknown map object discovery targets new interactables, skips unresponsive ones, and respects tryUnknown toggle', () => {
  const { win } = createMockBrowser();
  win.document.documentElement.dataset = {};
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;
  bot.cfg.on = true;
  bot.cfg.autoMove = true;
  bot.cfg.tryUnknown = true;
  bot.cfg.chests = false;
  const unkObj = { kind: 'future_shrine_v99', x: 10, z: 0, used: false };
  const disabledChest = { kind: 'chest', x: 5, z: 0, cost: 0, used: false };
  let interactCalls = 0;
  const baseRun = {
    state: 'play', stage: 1, stageTime: 40, time: 40, camYaw: 0, bossSpawned: false, stageCleared: false,
    gold: 200,
    player: { pos: { x: 0, z: 0 }, hp: 100, maxHp: 100, level: 8, species: 'Charmander', moves: [] },
    enemies: { count: 0, alive: [], x: [], z: [] },
    pickups: { list: [] },
    interactables: { list: [disabledChest, unkObj], nearest: null, interact: () => { interactCalls++; } },
    terrain: { walkLim: 100 },
  };
  // 1) With tryUnknown=true, bot targets the unknown object and never hijacks disabled known chests
  bot.frame(baseRun, { keys: new Set(), pressed: new Set(), stickX: 0, stickY: 0 });
  assert.equal(bot.state.target, 'future_shrine_v99', 'Bot must target unknown future map object when tryUnknown is ON');

  // 2) After 3 unresponsive E attempts, unknown object is banned so bot never softlocks
  const nearRun = { ...baseRun, player: { ...baseRun.player, pos: { x: 9.5, z: 0 } }, interactables: { ...baseRun.interactables, nearest: unkObj } };
  for (let i = 0; i < 3; i++) {
    bot.state.lastUse = 0;
    bot.state.visited.delete(unkObj);
    bot.frame(nearRun, { keys: new Set(), pressed: new Set(), stickX: 0, stickY: 0 });
  }
  assert.equal(interactCalls, 3, 'Bot should try interacting with unknown object up to 3 times');
  bot.frame(baseRun, { keys: new Set(), pressed: new Set(), stickX: 0, stickY: 0 });
  assert.notEqual(bot.state.target, 'future_shrine_v99', 'Unresponsive unknown object must be skipped after 3 failed tries');

  // 3) With tryUnknown=false, a fresh unknown object is completely ignored
  bot.cfg.tryUnknown = false;
  const unkObj2 = { kind: 'another_new_thing_v100', x: 8, z: 0, used: false };
  bot.frame({ ...baseRun, interactables: { list: [unkObj2], nearest: null } }, { keys: new Set(), pressed: new Set(), stickX: 0, stickY: 0 });
  assert.notEqual(bot.state.target, 'another_new_thing_v100', 'Unknown objects must be ignored when tryUnknown is OFF');
  bot.stop();
});

test('Hot-reload preserves active Auto-Run, map exploration progress, stage memory, and logs', () => {
  const { win } = createMockBrowser();
  win.document.documentElement.dataset = {};
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot1 = win.__pbBot;
  bot1.cfg.autoPlan = 'speedrun';
  bot1.cfg.autoPlanStacked = true;
  bot1.cfg.autoRestart = true;
  bot1.state.exploredCells = new Set(['0,0', '1,0', '2,0']);
  bot1.state.exploredStage = 2;
  bot1.state.stageMemory = { stage: 2, berries: [{ x: 10, z: 5 }], magnets: [], route: [] };
  bot1.state.autoPlanTarget = { mode: 'speedrun', map: 'Viridian Forest', diff: 'Normal', title: '⚡ Speedrun' };
  bot1.state.portalCamp = true;
  bot1.state.log.unshift('12:00:00 Test log before reload');

  // Trigger hot-reload
  win.__pbReload = true;
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot2 = win.__pbBot;
  assert.notEqual(bot2, bot1, 'Hot-reload must create a fresh bot instance');
  assert.equal(bot2.cfg.autoPlan, 'speedrun', 'Hot-reload must preserve active cfg.autoPlan');
  assert.equal(bot2.cfg.autoPlanStacked, true, 'Hot-reload must preserve cfg.autoPlanStacked');
  assert.equal(bot2.cfg.autoRestart, true, 'Hot-reload must preserve cfg.autoRestart');
  assert.equal(bot2.state.exploredStage, 2, 'Hot-reload must preserve exploredStage');
  assert.equal(bot2.state.exploredCells?.size, 3, 'Hot-reload must preserve exploredCells map progress');
  assert.equal(bot2.state.stageMemory?.berries?.length, 1, 'Hot-reload must preserve stageMemory');
  assert.equal(bot2.state.autoPlanTarget?.map, 'Viridian Forest', 'Hot-reload must preserve autoPlanTarget');
  assert.equal(bot2.state.portalCamp, true, 'Hot-reload must preserve portalCamp state');
  assert.ok(bot2.state.log.some((l) => l.includes('Test log before reload')), 'Hot-reload must preserve run log');
  bot2.stop();
});

test('Goal system revamp: Fight enemies never hijacks real map objectives and Clear mob never hijacks Shiny hunts', () => {
  const { win } = createMockBrowser();
  win.document.documentElement.dataset = {};
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;
  bot.cfg.autoMove = true;
  bot.cfg.fight = true;
  bot.cfg.fightW = 3;
  bot.cfg.clearMob = true;
  bot.cfg.clearMin = 5;
  bot.cfg.hunt = true;

  // 1) Trash mob at 4m + distant Free Poké Ball at 48m -> Free Poké Ball stays Goal #1 (Fight enemies does NOT hijack it!)
  const runObj = {
    state: 'play', stage: 1, stageTime: 60, time: 60, camYaw: 0, bossSpawned: false, stageCleared: false, gold: 0,
    player: { pos: { x: 0, z: 0 }, hp: 100, maxHp: 100, level: 10, species: 'Charmander', moves: [] },
    enemies: { n: 1, alive: [true], x: [4], z: [0], radius: [0.5], flags: [0], dying: [false], charm: [false] },
    interactables: { list: [{ kind: 'freechest', x: 48, z: 0, used: false }], chestCost: () => 50, cageCost: () => 60 },
    pickups: { n: 0, alive: [], kind: [], x: [], z: [] },
    terrain: { walkLim: 100 },
  };
  bot.frame(runObj, { keys: new Set(), pressed: new Set(), stickX: 0, stickY: 0 });
  assert.equal(bot.state.target, 'freechest', 'Real map objective (freechest) must stay Goal #1 over nearby trash enemy');

  // 2) Clear mob (>=5 enemies within 15m) + Shiny Pokémon hunt -> Shiny hunt must NOT be hijacked by Clear mob!
  const runShiny = {
    ...runObj,
    interactables: { list: [], chestCost: () => 50, cageCost: () => 60 },
    enemies: {
      n: 6,
      alive: [true, true, true, true, true, true],
      x: [6, 7, 8, 6, 7, 22],
      z: [0, 1, -1, 2, -2, 0],
      radius: [0.5, 0.5, 0.5, 0.5, 0.5, 0.5],
      flags: [0, 0, 0, 0, 0, 2048], // 2048 = EF_SHINY
      dying: [false, false, false, false, false, false],
      charm: [false, false, false, false, false, false],
    },
  };
  bot.frame(runShiny, { keys: new Set(), pressed: new Set(), stickX: 0, stickY: 0 });
  assert.match(bot.state.target, /Shiny/i, 'Clear mob must never hijack a Shiny Pokémon hunt');
  bot.stop();
});

test('Overtime play never touches portal until ready to leave, and Speedrun never enters Overtime', () => {
  const { win } = createMockBrowser();
  win.document.documentElement.dataset = {};
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;
  bot.cfg.autoMove = true;
  bot.cfg.portal = true;
  bot.cfg.enterOvertime = true;
  bot.cfg.stayAtPortal = false;
  bot.cfg.sanctuaryStayAtPortal = false;
  bot.cfg.portalLeaveHp = 35;

  // 1) Playing Overtime with healthy HP (stayAtPortal=false): must NOT touch or target the portal!
  let portalTouched = 0;
  const portalObj = { kind: 'portal', x: 3, z: 0, used: false };
  const otRun = {
    state: 'play', stage: 4, sanctuary: true, overtime: true, stageCleared: true, stageTime: 700, time: 2100, gold: 0,
    player: { pos: { x: 0, z: 0 }, hp: 90, maxHp: 100, level: 40, species: 'Charmander', moves: [] },
    enemies: { n: 1, alive: [true], x: [12], z: [0], radius: [0.5], flags: [0], dying: [false], charm: [false] },
    interactables: { list: [portalObj], nearest: portalObj, interact: () => { portalTouched++; }, chestCost: () => 50, cageCost: () => 60 },
    pickups: { n: 0, alive: [], kind: [], x: [], z: [] },
    terrain: { walkLim: 100 },
  };
  bot.frame(otRun, { keys: new Set(), pressed: new Set(), stickX: 0, stickY: 0 });
  assert.notEqual(bot.state.target, 'portal', 'While playing Overtime with healthy HP, bot must not target portal');
  assert.equal(portalTouched, 0, 'While playing Overtime with healthy HP, bot must not press E on portal');

  // 2) HP drops <= portalLeaveHp in Overtime -> immediately escapes via portal!
  bot.frame({ ...otRun, player: { ...otRun.player, hp: 30 } }, { keys: new Set(), pressed: new Set(), stickX: 0, stickY: 0 });
  assert.equal(bot.state.portalEscape, true, 'Low HP in Overtime must trigger portalEscape');
  assert.equal(bot.state.target, 'portal', 'Low HP in Overtime must head straight into portal');
  assert.equal(portalTouched, 1, 'When leaving Overtime, bot must interact with portal');

  // 3) Speedrun mode with enterOvertime=true: Sanctuary exit must still head to portal without starting Overtime
  bot.cfg.goalMode = 'speedrun';
  bot.state.portalEscape = false;
  bot.state.overtimeStarted = false;
  const srSanct = { ...otRun, overtime: false, player: { ...otRun.player, hp: 100 }, interactables: { ...otRun.interactables, nearest: null } };
  bot.frame(srSanct, { keys: new Set(), pressed: new Set(), stickX: 0, stickY: 0 });
  assert.equal(bot.state.target, 'portal', 'Speedrun in Sanctuary must head straight to portal to leave');
  bot.stop();
});

test('6-Tier Goal Stack & 3-Hop Objective Micro-Routing chain nearby map objectives and classify tiers', () => {
  const { win } = createMockBrowser();
  win.document.documentElement.dataset = {};
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;
  bot.cfg.autoMove = true;
  bot.cfg.useNpc = true;
  bot.cfg.useMisc = true;

  // 1) 3-Hop objective chain: Free Poké Ball (10m) -> Altar (24m) -> Meowth Shop (42m)
  const runChain = {
    state: 'play', stage: 1, stageTime: 60, time: 60, camYaw: 0, bossSpawned: false, stageCleared: false, gold: 250,
    player: { pos: { x: 0, z: 0 }, hp: 100, maxHp: 100, level: 10, species: 'Charmander', moves: [] },
    enemies: { n: 0, alive: [], x: [], z: [], radius: [], flags: [], dying: [], charm: [] },
    interactables: {
      list: [
        { kind: 'freechest', x: 10, z: 0, used: false },
        { kind: 'altar', x: 24, z: 0, r: 3, used: false },
        { kind: 'meowth', x: 42, z: 0, used: false },
      ],
      chestCost: () => 50, cageCost: () => 60,
    },
    pickups: { n: 0, alive: [], kind: [], x: [], z: [] },
    terrain: { walkLim: 100 },
  };
  bot.frame(runChain, { keys: new Set(), pressed: new Set(), stickX: 0, stickY: 0 });
  assert.equal(bot.state.target, 'freechest', 'Nearest objective should be hop #1');
  assert.equal(bot.state.goalTier, 3, 'Map objective must classify as Tier 3');
  assert.equal(bot.state.stageMemory?.route?.length, 3, '3-hop micro-router must build 3-stop chain');
  assert.equal(bot.state.stageMemory.route.map((h) => h.label).join('>'), 'freechest>altar>meowth', 'Route must chain in nearest-hop order');
  assert.equal(bot.state.nextTarget, 'altar', 'nextTarget must show hop #2 (altar)');

  // 2) Tier 5 fallback when only trash enemies exist
  const runFallback = {
    ...runChain,
    interactables: { list: [], chestCost: () => 50, cageCost: () => 60 },
    enemies: { n: 1, alive: [true], x: [8], z: [0], radius: [0.5], flags: [0], dying: [false], charm: [false] },
  };
  bot.frame(runFallback, { keys: new Set(), pressed: new Set(), stickX: 0, stickY: 0 });
  assert.equal(bot.state.target, 'Fight enemies', 'With no map objectives, fallback must be Fight enemies');
  assert.equal(bot.state.goalTier, 5, 'Fallback Fight enemies must classify as Tier 5');
  assert.equal(bot.state.stageMemory?.route?.length || 0, 0, 'Route must clear when no longer chaining objectives');

  // 3) Tier 0 reflex at low HP
  bot.frame({ ...runFallback, player: { ...runFallback.player, hp: 15 } }, { keys: new Set(), pressed: new Set(), stickX: 0, stickY: 0 });
  assert.equal(bot.state.goalTier, 0, 'Low-HP fleeing must classify as Tier 0');
  bot.stop();
});

test('Full-HP hazard ignore, HP-scaled evasion, and relaxed evasive maneuvers snap back immediately when hit', () => {
  const { win } = createMockBrowser();
  win.document.documentElement.dataset = {};
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;
  bot.cfg.autoMove = true;
  bot.cfg.dodgeHazards = true;
  bot.cfg.ignoreDangerFullHp = true;
  bot.cfg.hpScaledEvasion = true;
  bot.cfg.relaxEvasiveFullHp = true;

  // 1) At 100% HP with ignoreDangerFullHp ON: ignore AoE telegraph & keep heading straight to +X Great Ball without dashing
  const inp1 = { keys: new Set(), pressed: new Set(), stickX: 0, stickY: 0 };
  const run1 = {
    state: 'play', stage: 1, stageTime: 60, time: 60, camYaw: 0,
    terrain: { walkLim: 100 },
    player: { pos: { x: 0, z: 0 }, hp: 100, maxHp: 100, level: 10, grounded: true, moves: [] },
    enemies: { n: 0, alive: [], x: [], z: [] },
    interactables: { list: [{ kind: 'freechest', x: 20, z: 0, used: false }], chestCost: () => 50, cageCost: () => 60 },
    pickups: { n: 0, alive: [], kind: [], x: [], z: [] },
    hazards: [{ x: 1, z: 0, r: 6 }],
  };
  bot.frame(run1, inp1);
  assert.ok(inp1.stickX > 0.8, `On full HP with ignoreDangerFullHp ON, must keep heading toward +X goal (stickX=${inp1.stickX})`);
  assert.ok(!inp1.pressed.has('ShiftLeft'), 'Must not trigger hazard dash while ignoring hazards at full HP');

  // 2) Relaxed evasive dashes after staying untouched at full HP for 25s: 4 close trash enemies do NOT trigger crowd ShiftLeft dash
  const inp2 = { keys: new Set(), pressed: new Set(), stickX: 0, stickY: 0 };
  bot.state.fullHpSince = win.performance.now() - 25000;
  bot.state.lastDodge = 0;
  run1.hazards = [];
  run1.enemies = { n: 4, alive: [1, 1, 1, 1], x: [1.5, -1.5, 0, 0], z: [0, 0, 1.5, -1.5], radius: [0.5, 0.5, 0.5, 0.5], flags: [0, 0, 0, 0], dying: [0, 0, 0, 0], charm: [0, 0, 0, 0] };
  bot.frame(run1, inp2);
  assert.ok(!inp2.pressed.has('ShiftLeft'), 'After 25s at full HP, relaxed evasive maneuvers must suppress ambient crowd dash');

  // 3) Take damage (HP drops to 80%): hazard dodging & dashes snap back to 100% immediately!
  const inp3 = { keys: new Set(), pressed: new Set(), stickX: 0, stickY: 0 };
  bot.state.lastDodge = 0;
  run1.player.hp = 80;
  run1.enemies = { n: 0, alive: [], x: [], z: [] };
  run1.hazards = [{ x: 1, z: 0, r: 6 }];
  bot.frame(run1, inp3);
  assert.ok(inp3.stickX < -0.5, `Once damaged, must immediately dodge away from +X hazard (stickX=${inp3.stickX})`);
  assert.ok(inp3.pressed.has('ShiftLeft'), 'Once damaged, must immediately dash out of AoE telegraph');
  assert.equal(bot.state.fullHpSince, 0, 'Taking damage must reset fullHpSince immediately');
  bot.stop();
});

test('Forward-cone 2nd goals never turn around, Coins/XP stay lowest priority, and XP Density-Field steers through dense clusters', () => {
  const { win } = createMockBrowser();
  win.document.documentElement.dataset = {};
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;
  bot.cfg.autoMove = true;
  bot.cfg.secondaryGoal = true;
  bot.cfg.secGoalConeDeg = 60;
  bot.cfg.xpDensityField = true;
  bot.cfg.xpDensityRadius = 20;

  // 1) Primary goal Altar at (+30, 0). A Coin sits BEHIND the player at (-3, 0) -> must NOT turn around!
  const run1 = {
    state: 'play', stage: 1, stageTime: 60, time: 60, camYaw: 0,
    terrain: { walkLim: 100 },
    player: { pos: { x: 0, z: 0 }, hp: 100, maxHp: 100, level: 10, grounded: true, moves: [] },
    enemies: { n: 0, alive: [], x: [], z: [] },
    interactables: { list: [{ kind: 'altar', x: 30, z: 0, r: 3, used: false }], chestCost: () => 50, cageCost: () => 60 },
    pickups: { n: 1, alive: [1], kind: [1], x: [-3], z: [0] }, // coin behind player
  };
  const inp1 = { keys: new Set(), pressed: new Set(), stickX: 0, stickY: 0 };
  bot.frame(run1, inp1);
  assert.equal(bot.state.target, 'altar');
  assert.equal(bot.state.subTarget, '', 'Behind-player item must be rejected by forward-cone check (no turning around)');
  assert.ok(inp1.stickX > 0.9, 'Must continue straight ahead toward +X Altar');

  // 2) Coins & XP always lowest priority: XP orb at (+3, 0) vs Rock at (+10, 2) on way to Bill (+30, 0) -> Rock (Tier A) MUST win over closer XP!
  const run2 = {
    ...run1,
    player: {
      ...run1.player,
      moves: [
        { def: { id: 'm1', name: 'Ember', arch: 'proj' }, level: 8 },
        { def: { id: 'm2', name: 'Slash', arch: 'melee' }, level: 8 },
      ],
    },
    interactables: { list: [{ kind: 'bill', x: 30, z: 0, used: false }, { kind: 'rock', x: 10, z: 2, used: false }], chestCost: () => 50, cageCost: () => 60 },
    pickups: { n: 1, alive: [1], kind: [0], x: [3], z: [0] }, // xp at 3m vs rock at 10m
  };
  bot.cfg.billRushMode = 'anyReady';
  bot.frame(run2, { keys: new Set(), pressed: new Set(), stickX: 0, stickY: 0 });
  assert.equal(bot.state.subTarget, 'rock', 'Tier A interactable (Rock) must always beat closer XP/Coins');

  // 3) XP Density-Field steering: 1 stray XP orb at (+3, -3) vs dense 6-orb XP cluster at (+10, +4) -> centroid steers toward the dense +Z cluster!
  const run3 = {
    ...run1,
    interactables: { list: [], chestCost: () => 50, cageCost: () => 60 },
    pickups: {
      n: 7,
      alive: [1, 1, 1, 1, 1, 1, 1],
      kind: [0, 0, 0, 0, 0, 0, 0],
      x: [3, 9, 10, 10, 11, 10, 9.5],
      z: [-3, 4, 3.5, 4.5, 4, 4, 4.2],
    },
  };
  bot.state.smoothDir = [1, 0];
  bot.frame(run3, { keys: new Set(), pressed: new Set(), stickX: 0, stickY: 0 });
  assert.equal(bot.state.subTarget, 'xp', 'Density field should output xp secondary target');
  assert.ok(bot.state.subPos && bot.state.subPos.z > 1.5, `Density field centroid must pull toward dense +Z cluster (subPos.z=${bot.state.subPos?.z})`);
  bot.stop();
});

test('Psyduck NPC targeting and modal choices (Auto: Calm down at full HP / Heal when hurt; Skip ignores)', () => {
  const { win } = createMockBrowser();
  win.document.documentElement.dataset = {};
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;
  bot.cfg.useNpc = true;
  bot.cfg.psyduckMode = 'auto';

  const run = {
    state: 'play', stage: 1, stageTime: 60, time: 60, camYaw: 0, gold: 100,
    terrain: { walkLim: 100 },
    player: { pos: { x: 0, z: 0 }, hp: 100, maxHp: 100, level: 10, grounded: true, moves: [] },
    enemies: { n: 0, alive: [], x: [], z: [] },
    interactables: { list: [{ kind: 'psyduck', x: 12, z: 0, used: false }], chestCost: () => 50, cageCost: () => 60 },
    pickups: { n: 0, alive: [], kind: [], x: [], z: [] },
  };
  bot.frame(run, { keys: new Set(), pressed: new Set(), stickX: 0, stickY: 0 });
  assert.equal(bot.state.target, 'psyduck', 'Psyduck NPC should be targeted when psyduckMode=auto');

  const clicks = [];
  const mkOpt = (txt) => ({
    textContent: txt, disabled: false, style: {}, isConnected: true,
    classList: { contains: () => false },
    querySelector: () => null,
    click() { clicks.push(txt); },
  });
  const opts = [mkOpt('1. Calm down'), mkOpt('2. Heal'), mkOpt('3. Leave')];
  const modal = {
    textContent: 'Psyduck has a massive headache!',
    classList: { contains: () => false },
    querySelector: (sel) => (/h1, h2/.test(sel) ? { textContent: 'Psyduck' } : null),
    querySelectorAll: (sel) => (/card|opt|button|btn/.test(sel) ? opts : []),
  };
  win.document.querySelector = (sel) => (sel === '.modal' ? modal : null);

  // 1) Auto mode at 100% HP -> picks Calm down (#1)
  bot.state.session = { kind: 'psyduck', start: 1000, acted: false };
  bot.state.handleModal(run, 1000);
  bot.state.handleModal(run, 4000);
  assert.deepEqual(clicks, ['1. Calm down'], 'Auto mode at full HP must pick Calm down (#1)');

  // 2) Auto mode at 50% HP -> picks Heal (#2)
  clicks.length = 0;
  bot.state.modalEl = null;
  bot.state.session = { kind: 'psyduck', start: 10000, acted: false };
  const hurtRun = { ...run, player: { ...run.player, hp: 50 } };
  bot.state.handleModal(hurtRun, 10000);
  bot.state.handleModal(hurtRun, 13000);
  assert.deepEqual(clicks, ['2. Heal'], 'Auto mode at 50% HP must pick Heal (#2)');

  // 3) Skip mode -> does not target Psyduck on the map
  bot.cfg.psyduckMode = 'skip';
  bot.frame(run, { keys: new Set(), pressed: new Set(), stickX: 0, stickY: 0 });
  assert.notEqual(bot.state.target, 'psyduck', 'Skip mode must ignore Psyduck on the map');
  bot.stop();
});

test('Boss & Rift Ult spam toggle fires Ult immediately in Boss and Rift fights regardless of crowd minimum', () => {
  const { win } = createMockBrowser();
  win.document.documentElement.dataset = {};
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;
  bot.cfg.autoUlt = true;
  bot.cfg.ultMin = 25; // High crowd minimum that single boss / small rift pack cannot meet
  bot.cfg.bossRiftUltSpam = true;

  let ultFires = 0;
  const makeUlt = () => ({ ready: true, active: 0, fire() { ultFires++; this.ready = false; } });

  // 1) Rift fight with only 2 enemies nearby -> fires Ult immediately when bossRiftUltSpam is ON!
  const riftRun = {
    state: 'play', stage: 1, stageTime: 100, time: 100, camYaw: 0,
    terrain: { walkLim: 100 },
    player: { pos: { x: 0, z: 0 }, hp: 100, maxHp: 100, level: 20, grounded: true, moves: [] },
    enemies: { n: 2, alive: [1, 1], x: [6, -6], z: [0, 0], radius: [0.5, 0.5], flags: [0, 0], dying: [0, 0], charm: [0, 0] },
    interactables: { list: [], chestCost: () => 50, cageCost: () => 60 },
    pickups: { n: 0, alive: [], kind: [], x: [], z: [] },
    rifts: { active: true, inField: true },
    ult: makeUlt(),
  };
  bot.state.lastUlt = 0;
  bot.frame(riftRun, { keys: new Set(), pressed: new Set(), stickX: 0, stickY: 0 });
  assert.equal(ultFires, 1, 'With bossRiftUltSpam ON, Ult must fire immediately during Rift fight even below ultMin');

  // 2) Boss fight at 22m (outside normal 15m bossUltMaxD) -> fires Ult immediately when bossRiftUltSpam is ON!
  ultFires = 0;
  const bossRun = {
    ...riftRun,
    rifts: { active: false, inField: false },
    boss: { alive: true, bossIndex: 0 },
    enemies: { n: 1, alive: [1], x: [22], z: [0], radius: [1], flags: [4], dying: [0], charm: [0] },
    ult: makeUlt(),
  };
  bot.state.lastUlt = 0;
  bot.frame(bossRun, { keys: new Set(), pressed: new Set(), stickX: 0, stickY: 0 });
  assert.equal(ultFires, 1, 'With bossRiftUltSpam ON, Ult must fire immediately during active Boss fight');

  // 3) Toggle OFF -> Rift fight with only 2 enemies (< ultMin=25) does NOT spam Ult
  ultFires = 0;
  bot.cfg.bossRiftUltSpam = false;
  riftRun.ult = makeUlt();
  bot.state.lastUlt = 0;
  bot.frame(riftRun, { keys: new Set(), pressed: new Set(), stickX: 0, stickY: 0 });
  assert.equal(ultFires, 0, 'With bossRiftUltSpam OFF, Rift fight below ultMin must not spam Ult');
  bot.stop();
});

test('Portal Camp max leash extends to full map and scales with full-HP duration (snapping back on hit)', () => {
  const { win } = createMockBrowser();
  win.document.documentElement.dataset = {};
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;
  bot.cfg.autoMove = true;
  bot.cfg.portal = true;
  bot.cfg.stayAtPortal = true;
  bot.cfg.campCollectDrops = false;
  bot.cfg.campNoDmgExpand = true;
  bot.cfg.portalCampLeash = 400; // Full map
  bot.cfg.portalLeaveHp = 35;

  const run = {
    state: 'play', stage: 1, stageCleared: true, stageTime: 550, time: 550, camYaw: 0, gold: 0,
    terrain: { walkLim: 110 },
    player: { pos: { x: 0, z: 0 }, hp: 85, maxHp: 100, level: 25, grounded: true, moves: [] },
    enemies: { n: 0, alive: [], x: [], z: [], radius: [], flags: [], dying: [], charm: [] },
    interactables: { list: [{ kind: 'portal', x: 0, z: 0, used: false }], chestCost: () => 50, cageCost: () => 60 },
    pickups: { n: 1, alive: [1], kind: [6], x: [140], z: [0] }, // Far 140m Rare Candy across map
  };
  const inp = { keys: new Set(), pressed: new Set(), stickX: 0, stickY: 0 };
  bot.frame(run, inp);

  // 1) Injured (85% HP) even after 60s undamaged -> stays capped conservatively at <=45m (does NOT chase 140m candy)
  bot.state.lastDmgAt = win.performance.now() - 60000;
  bot.frame(run, inp);
  assert.ok(bot.state.campEffLeash <= 45, `Below full HP, camp leash must stay conservative <=45m (got ${bot.state.campEffLeash})`);
  assert.equal(bot.state.subTarget, '', 'Below full HP, must not chase 140m far pickup');

  // 2) Full HP for 65s -> expands all the way to full map (>=260m) and grabs the 140m Rare Candy!
  run.player.hp = 100;
  bot.state.fullHpSince = win.performance.now() - 65000;
  bot.state.lastDmgAt = win.performance.now() - 65000;
  bot.frame(run, inp);
  assert.ok(bot.state.campEffLeash >= 260, `At full HP for 65s with leash=400, must expand to full map >=260m (got ${bot.state.campEffLeash})`);
  assert.equal(bot.state.subTarget, 'candy', 'Full-map expanded leash must reach far 140m pickup');

  // 3) Take damage -> snaps right back to tight 5m leash!
  run.player.hp = 90;
  bot.frame(run, inp);
  assert.ok(bot.state.campEffLeash <= 5.5, `Taking damage must snap full-map camp leash back to <=5m (got ${bot.state.campEffLeash})`);
  assert.equal(bot.state.subTarget, '', 'After snapping back on damage, far pickup must be dropped');
  bot.stop();
});

test('"Leave Overtime?" modal always picks Option #1 (Collect and finish), never Keep playing', () => {
  const { win } = createMockBrowser();
  win.document.documentElement.dataset = {};
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;
  bot.cfg.enterOvertime = true;
  bot.cfg.overtimeTierMode = 'hard'; // Even with hard tier mode, Leave Overtime must NOT be misclassified as a tier modal!

  const clicks = [];
  const mkCard = (txt) => ({
    textContent: txt, className: 'card path', disabled: false, style: {}, isConnected: true,
    classList: { contains: (c) => c === 'card' || c === 'path' },
    querySelector: () => null,
    click() { clicks.push(txt); },
  });
  const c1 = mkCard('Collect\nCollect and finish\nThe run ends here and you take +12,314,740 KOs [1]');
  const c2 = mkCard('Keep going\nKeep playing\nRound 18, now at x17.3 [2]');
  const modal = {
    textContent: 'Leave Overtime? This portal collects Overtime and ends the run.',
    classList: { contains: () => false },
    querySelector: (sel) => (/h1, h2/.test(sel) ? { textContent: 'Leave Overtime?' } : (/\.sub, p/.test(sel) ? { textContent: 'This portal collects Overtime and ends the run.' } : null)),
    querySelectorAll: (sel) => (/card/.test(sel) ? [c1, c2] : []),
  };
  win.document.querySelector = (sel) => (sel === '.modal' ? modal : null);
  const run = { state: 'play', stage: 4, sanctuary: true, overtime: true, stageTime: 599, player: { pos: { x: 0, z: 0 }, hp: 87, maxHp: 100, level: 1617, moves: [] } };

  bot.state.handleModal(run, 1000);
  bot.state.handleModal(run, 4000);
  assert.equal(clicks.length, 1, 'must click exactly one card');
  assert.match(clicks[0], /Collect and finish/i, 'must click Option #1 (Collect and finish), never Keep playing');
  bot.stop();
});

test('Auto-Speedrun calculates distinct Boss summon waits for Normal/Hard/Nightmare and bumps wait immediately on death', () => {
  const { win } = createMockBrowser();
  win.document.documentElement.dataset = {};
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;
  bot.cfg.goalMode = 'speedrun';
  bot.cfg.autoPlan = 'speedrun';
  bot.cfg.speedrunWaitMode = 'auto';
  bot.cfg.speedrunDelays = {};

  // 1) Distinct suggested Boss waits for Normal < Hard < Nightmare (even without scanned thresholds)
  const bNorm = bot.state.computeSpeedrunWaitBudget(null, 'normal', 'champion');
  const bHard = bot.state.computeSpeedrunWaitBudget(null, 'hard', 'champion');
  const bNight = bot.state.computeSpeedrunWaitBudget(null, 'nightmare', 'champion');
  assert.ok(bNorm.suggestedSec < bHard.suggestedSec, `Hard wait (${bHard.suggestedSec}s) must exceed Normal (${bNorm.suggestedSec}s)`);
  assert.ok(bHard.suggestedSec < bNight.suggestedSec, `Nightmare wait (${bNight.suggestedSec}s) must exceed Hard (${bHard.suggestedSec}s)`);

  // 2) Death on Hard via diagnoseRunOutcome (simulating direct "Play Again" without returning to menu) immediately bumps viridianforest|hard!
  bot.state.actualRunMap = 'Viridian Forest';
  bot.state.actualRunDiff = 'hard';
  const deadHardRun = { stage: 1, time: 95, player: { dead: true, hp: 0, maxHp: 100 }, bossSpawned: true, stageCleared: false };
  bot.state.diagnoseRunOutcome(deadHardRun, { innerText: 'Defeat - Game Over' });
  const hardAfterDeath1 = bot.cfg.speedrunDelays['viridianforest|hard'];
  assert.ok(hardAfterDeath1 > bHard.suggestedSec, `Hard death must raise Boss wait above ${bHard.suggestedSec}s (got ${hardAfterDeath1}s)`);

  // 3) Deduplication: calling adjustSpeedrunWaitOnEnd again for the same runRef must NOT double-bump!
  bot.state.adjustSpeedrunWaitOnEnd({ outcome: 'loss', runSec: 95, stage: 1, mapName: 'Viridian Forest', diff: 'hard', runRef: deadHardRun });
  assert.equal(bot.cfg.speedrunDelays['viridianforest|hard'], hardAfterDeath1, 'Same runRef must not double-bump Boss wait');

  // 4) Independent Nightmare death bumps viridianforest|nightmare without touching viridianforest|hard!
  bot.cfg.goalMode = 'speedrun';
  bot.state.actualRunDiff = 'nightmare';
  const deadNightRun = { stage: 2, time: 210, player: { dead: true, hp: 0, maxHp: 100 }, bossSpawned: true, stageCleared: false };
  bot.state.diagnoseRunOutcome(deadNightRun, { innerText: 'Defeat - Game Over' });
  const nightAfterDeath = bot.cfg.speedrunDelays['viridianforest|nightmare'];
  assert.ok(nightAfterDeath > bNight.suggestedSec, `Nightmare death must raise Boss wait above ${bNight.suggestedSec}s (got ${nightAfterDeath}s)`);
  assert.equal(bot.cfg.speedrunDelays['viridianforest|hard'], hardAfterDeath1, 'Nightmare death must not overwrite Hard wait');
  bot.stop();
});

test('Auto-Speedrun advances to next difficulty immediately on Victory before menu auto-start (no stale rerun)', () => {
  const { win } = createMockBrowser();
  win.localStorage.setItem('pbBot.leagueCache.v2', JSON.stringify({
    mons: { charmander: { id: 'charmander', name: 'Charmander', unlocked: true, reqText: 'Speed 95 Attack 100' } },
    maps: {
      viridianforest: {
        id: 'viridianforest', name: 'Viridian Forest', region: 'kanto', order: 0, unlocked: true,
        byDiff: {
          normal: { grade: 'none', thresholds: { silver: '22:00', gold: '17:00', champion: '13:00' } },
          hard: { grade: 'none', thresholds: { silver: '25:00', gold: '19:00', champion: '14:30' } },
          nightmare: { grade: 'none', thresholds: { silver: '28:00', gold: '21:30', champion: '16:30' } },
        },
      },
    },
    regions: { kanto: { unlocked: true } },
  }));
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;
  bot.cfg.speedrunDiff = 'auto';
  bot.cfg.speedrunTargetGrade = 'champion';
  bot.cfg.runDifficulty = 'normal'; // Even if global runDifficulty is 'normal', Speedrun plan.diff must advance to Hard!
  bot.state.toggleAutoPlan('speedrun');
  assert.equal(bot.state.autoPlanTarget?.diff, 'Normal', 'Should start on Normal');

  // Win Normal in 11:30 (Champion!) -> diagnoseRunOutcome immediately registers grade & advances plan to Hard BEFORE menu auto-start!
  bot.state.actualRunMap = 'Viridian Forest';
  bot.state.actualRunDiff = 'normal';
  const winRun = { stage: 4, time: 690, victory: true, stageCleared: true, player: { dead: false, hp: 100, maxHp: 100 } };
  bot.state.diagnoseRunOutcome(winRun, { innerText: 'Victory! 11:30' });
  assert.equal(bot.state.autoPlanTarget?.diff, 'Hard', 'Immediately after Victory summary, Speedrun Auto-Run must advance to Hard (not rerun Normal)');

  // Even when a map has NO scanned thresholds for Hard, winning in 13:00 (under Hard Champion fallback 14:30) still advances to Nightmare!
  bot.state.actualRunDiff = 'hard';
  const winHardNoTh = { stage: 4, time: 780, victory: true, stageCleared: true, player: { dead: false, hp: 100, maxHp: 100 } };
  bot.state.diagnoseRunOutcome(winHardNoTh, { innerText: 'Victory! 13:00' });
  assert.equal(bot.state.autoPlanTarget?.diff, 'Nightmare', 'Winning Hard without scanned thresholds must still advance to Nightmare');
  bot.stop();
});

test('Random Pokémon 4-step map encounter presses 1 -> 2 -> 3 -> 4 in sequence without closing early', () => {
  const { win } = createMockBrowser();
  win.document.documentElement.dataset = {};
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;

  const clicks = [];
  const mkBtn = (txt) => ({
    textContent: txt, disabled: false, style: {}, isConnected: true,
    classList: { contains: () => false },
    querySelector: () => null,
    click() { clicks.push(txt); },
  });
  const btns = [mkBtn('[1] Approach'), mkBtn('[2] Offer Berry'), mkBtn('[3] Pet'), mkBtn('[4] Bond')];
  const modal = {
    textContent: 'Wild Eevee appeared! Press 1, 2, 3, 4',
    classList: { contains: () => false },
    querySelector: (sel) => (/h1, h2/.test(sel) ? { textContent: 'Wild Eevee' } : null),
    querySelectorAll: (sel) => (/card|opt|button/.test(sel) ? btns : []),
  };
  win.document.querySelector = (sel) => (sel === '.modal' ? modal : null);
  const run = { state: 'play', stage: 1, stageTime: 90, player: { pos: { x: 0, z: 0 }, hp: 100, maxHp: 100, level: 15, moves: [] } };

  bot.state.session = { kind: 'eevee_event', start: 1000, acted: false, isUnknown: true };
  bot.state.handleModal(run, 1000); // first sight
  bot.state.handleModal(run, 1800); // step 1
  bot.state.handleModal(run, 2500); // step 2
  bot.state.handleModal(run, 3200); // step 3
  bot.state.handleModal(run, 3900); // step 4
  assert.deepEqual(clicks, ['[1] Approach', '[2] Offer Berry', '[3] Pet', '[4] Bond'], 'Must press 1, 2, 3, 4 in exact order');
  assert.equal(bot.state.modalStep, 1, 'After step 4, modalStep should advance to 1 so modal can close');
  bot.stop();
});

test('Speedrun uses Bill when nearby & ready, skips far Bill, and respects speedrunUseBillNear toggle', () => {
  const { win } = createMockBrowser();
  win.document.documentElement.dataset = {};
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;
  bot.cfg.autoMove = true;
  bot.cfg.goalMode = 'speedrun';
  bot.cfg.speedrunWaitMode = '90';
  bot.cfg.speedrunUseBillNear = true;
  bot.cfg.speedrunBillDist = 25;
  bot.cfg.useNpc = true;

  const mkRun = (billX) => ({
    state: 'play', stage: 1, stageTime: 30, time: 30, camYaw: 0, gold: 0,
    terrain: { walkLim: 100 },
    player: {
      pos: { x: 0, z: 0 }, hp: 100, maxHp: 100, level: 20, grounded: true,
      moves: [
        { def: { id: 'm1', name: 'Ember', arch: 'proj' }, level: 8 },
        { def: { id: 'm2', name: 'Slash', arch: 'melee' }, level: 8 },
      ],
    },
    enemies: { n: 0, alive: [], x: [], z: [] },
    interactables: { list: [{ kind: 'bill', x: billX, z: 0, used: false }, { kind: 'freechest', x: 18, z: 0, used: false }], chestCost: () => 50, cageCost: () => 60 },
    pickups: { n: 0, alive: [], kind: [], x: [], z: [] },
  });

  // 1) Bill within 25m (at 15m) & fusion ready -> targets Bill!
  bot.frame(mkRun(15), { keys: new Set(), pressed: new Set(), stickX: 0, stickY: 0 });
  assert.match(bot.state.target, /^bill/i, 'Speedrun must use nearby Bill when fusion is ready');

  // 2) Bill too far (at 60m > 25m) -> skips Bill and takes freechest instead!
  bot.frame(mkRun(60), { keys: new Set(), pressed: new Set(), stickX: 0, stickY: 0 });
  assert.equal(bot.state.target, 'freechest', 'Speedrun must skip far Bill beyond speedrunBillDist');

  // 3) Toggle OFF -> skips even nearby Bill!
  bot.cfg.speedrunUseBillNear = false;
  bot.frame(mkRun(15), { keys: new Set(), pressed: new Set(), stickX: 0, stickY: 0 });
  assert.equal(bot.state.target, 'freechest', 'With speedrunUseBillNear OFF, must skip Bill in Speedrun');

  // 4) Instant Stage 2/3 Boss summon (default OFF -> 59s on Stage 2; ON -> 0s on Stage 2)
  assert.equal(bot.cfg.speedrunSkipHunts, true, 'speedrunSkipHunts defaults to true');
  assert.equal(bot.cfg.speedrunInstantS23, false, 'speedrunInstantS23 defaults to false');
  assert.equal(bot.cfg.speedrunSkipPaidBalls, false, 'speedrunSkipPaidBalls defaults to false');
  assert.equal(bot.cfg.speedrunSkipNpcs, false, 'speedrunSkipNpcs defaults to false');
  assert.equal(bot.cfg.speedrunUseDittoNear, false, 'speedrunUseDittoNear defaults to false');
  assert.equal(bot.state.getSpeedrunBossWaitSec({ stage: 2 }), 59, 'Stage 2 uses 65% wait when speedrunInstantS23 is OFF');
  bot.cfg.speedrunInstantS23 = true;
  assert.equal(bot.state.getSpeedrunBossWaitSec({ stage: 2 }), 0, 'Stage 2 summons at 0s when speedrunInstantS23 is ON');
  bot.stop();
});

test('Between-zones selection prioritizes Shiny zones, adapts to Speedrun vs Farm, and supports Manual mode', () => {
  const { win } = createMockBrowser();
  win.document.documentElement.dataset = {};
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;
  bot.cfg.zoneChoiceMode = 'smart';
  bot.cfg.zonePreferShiny = true;

  const clicks = [];
  const mkCard = (txt) => ({
    textContent: txt, className: 'card', disabled: false, style: { getPropertyValue: () => '' }, isConnected: true,
    classList: { contains: (c) => c === 'card' },
    querySelector: () => null,
    click() { clicks.push(txt); },
  });
  const makeModal = (cards) => ({
    textContent: 'Choose Next Zone',
    classList: { contains: () => false },
    querySelector: (sel) => (/h1, h2/.test(sel) ? { textContent: 'Choose Next Zone' } : null),
    querySelectorAll: (sel) => (/card/.test(sel) ? cards : []),
  });
  const run = { state: 'play', stage: 1, stageTime: 180, player: { pos: { x: 0, z: 0 }, hp: 100, maxHp: 100, level: 25, moves: [] } };

  // 1) Shiny zone beats Dust/Gold zone when zonePreferShiny is ON
  const cDust = mkCard('Golden Ruins\n+100% Gold & Stardust');
  const cShiny = mkCard('Shimmering Glade\nHigher Shiny chance ✨');
  let curModal = makeModal([cDust, cShiny]);
  win.document.querySelector = (sel) => (sel === '.modal' ? curModal : null);
  bot.state.handleModal(run, 1000);
  bot.state.handleModal(run, 4000);
  assert.equal(clicks.length, 1);
  assert.match(clicks[0], /Shiny/i, 'Must prioritize Shiny zone card');

  // 2) Speedrun mode without Shiny picks XP/Speed zone over Cursed/Enemy HP zone
  clicks.length = 0;
  bot.cfg.goalMode = 'speedrun';
  bot.state.modalEl = null;
  const cCurse = mkCard('Cursed Bog\n+50% Enemy HP, Curse');
  const cFast = mkCard('Windy Plains\n+40% XP & Speed');
  curModal = makeModal([cCurse, cFast]);
  bot.state.handleModal(run, 10000);
  bot.state.handleModal(run, 13000);
  assert.equal(clicks.length, 1);
  assert.match(clicks[0], /XP & Speed/i, 'Speedrun must pick fast XP/Speed zone over Cursed/Enemy HP zone');

  // 3) Manual mode waits without clicking
  clicks.length = 0;
  bot.cfg.zoneChoiceMode = 'manual';
  bot.state.modalEl = null;
  bot.state.handleModal(run, 20000);
  bot.state.handleModal(run, 23000);
  assert.equal(clicks.length, 0, 'Manual mode must not click any zone card');
  bot.stop();
});

test('"The shrine portal" modal always picks Option #1 (Classic path / Shrine), never Straight to Overtime', () => {
  const { win } = createMockBrowser();
  win.document.documentElement.dataset = {};
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;
  bot.cfg.goalMode = 'speedrun';
  bot.cfg.enterOvertime = true;

  const clicks = [];
  const mkCard = (txt) => ({
    textContent: txt, className: 'card path', disabled: false, style: { getPropertyValue: () => '' }, isConnected: true,
    classList: { contains: (c) => c === 'card' || c === 'path' },
    querySelector: () => null,
    click() { clicks.push(txt); },
  });
  const cShrine = mkCard('Classic path\nShrine\nYOU GAIN: The fight against Zapdos, its Great Balls and seals, the time attack and its capture [1]');
  const cOvertime = mkCard('Fast path\nStraight to Overtime\nYOU GAIN: Overtime starts right away. YOU GIVE UP: The legendary and the time attack [2]');
  const stayBtn = { textContent: 'Stay in the zone  Esc', className: 'btn ghost', disabled: false, style: {}, isConnected: true, classList: { contains: () => false }, click() { clicks.push('STAY_ESC'); } };
  const modal = {
    textContent: 'The shrine portal Choose how you want to finish the map. Classic path Shrine YOU GAIN: The fight against Zapdos, its Great Balls and seals, the time attack and its capture. Fast path Straight to Overtime.',
    classList: { contains: () => false },
    querySelector: (sel) => (/h1, h2/.test(sel) ? { textContent: 'The shrine portal' } : (/\.sub, p/.test(sel) ? { textContent: 'Choose how you want to finish the map.' } : null)),
    querySelectorAll: (sel) => (/card/.test(sel) ? [cShrine, cOvertime] : (/button/.test(sel) ? [stayBtn] : [])),
  };
  win.document.querySelector = (sel) => (sel === '.modal' ? modal : null);
  const run = { state: 'play', stage: 3, stageCleared: true, stageTime: 430, player: { pos: { x: 0, z: 0 }, hp: 100, maxHp: 100, level: 39, moves: [] } };

  bot.state.handleModal(run, 1000);
  bot.state.handleModal(run, 4000);
  assert.equal(clicks.length, 1, 'must click exactly one card');
  assert.match(clicks[0], /Classic path[\s\S]*Shrine/i, 'must always pick Shrine (#1), never Straight to Overtime');
  bot.stop();
});

test('update.mjs compiles cleanly and exits 0 with --no-update', () => {
  const res = execFileSync(process.execPath, ['update.mjs', '--no-update'], { encoding: 'utf8', timeout: 5000 });
  assert.equal(typeof res, 'string');
});

test('Shrine boss fight uses circular wall awareness (pushes inward on diagonal wall & blocks outward dash)', () => {
  const { win } = createMockBrowser();
  win.document.documentElement.dataset = {};
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;
  bot.cfg.autoMove = true;
  bot.cfg.safeDash = true;
  bot.cfg.autoDodge = true;

  // Player at diagonal (25, 25) => radius 35.3m inside a 38m circular Shrine arena (walkLim=100 on outer terrain, sanctuary.radius=38).
  // Boss is at (16, 16) pushing player outward toward (+X, +Z) wall -> circular wall awareness must clamp outward push & steer inward/tangentially!
  const inp = { keys: new Set(), pressed: new Set(), stickX: 0, stickY: 0 };
  const run = {
    state: 'play', stage: 4, sanctuary: { radius: 38 }, stageCleared: false, stageTime: 40, time: 500, camYaw: 0,
    terrain: { walkLim: 100 },
    player: { pos: { x: 25, z: 25 }, hp: 100, maxHp: 100, level: 45, grounded: true, moves: [] },
    boss: { alive: true, bossIndex: 0 },
    enemies: { n: 1, alive: [1], x: [16], z: [16], radius: [1.5], flags: [4], dying: [0], charm: [0] },
    interactables: { list: [], chestCost: () => 50, cageCost: () => 60 },
    pickups: { n: 0, alive: [], kind: [], x: [], z: [] },
  };
  bot.frame(run, inp);
  // camYaw=0: stickX = +X, stickY = -Z => world vector = (stickX, -stickY); outward radial unit = (0.707, 0.707)
  const outDot = inp.stickX * 0.7071 + (-inp.stickY) * 0.7071;
  assert.ok(outDot <= 0.05, `At diagonal circular Shrine wall, must NOT push outward into wall (outDot=${outDot})`);
  bot.stop();
});

test('Air Balloon multi-jump and Flying/Charizard Space-hold gliding activate mid-air and release to land on close targets', () => {
  const { win } = createMockBrowser();
  win.document.documentElement.dataset = {};
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;
  bot.cfg.autoMove = true;
  bot.cfg.autoJump = true;
  bot.cfg.autoMultiJump = true;
  bot.cfg.autoGlide = true;
  bot.cfg.jumpMode = 'always';

  // 1) Airborne Charizard (flying + Air Balloon) falling while heading to a 25m chest -> chains mid-air jump AND holds Space to glide!
  const inp1 = { keys: new Set(), pressed: new Set(), stickX: 0, stickY: 0 };
  const run1 = {
    state: 'play', stage: 1, stageTime: 60, time: 60, camYaw: 0,
    terrain: { walkLim: 100 },
    player: {
      pos: { x: 0, z: 0 }, hp: 100, maxHp: 100, level: 36, grounded: false, jumpsLeft: 2,
      vel: { x: 4, y: -1.5, z: 0 }, types: ['fire', 'flying'], items: new Map([['air_balloon', 1]]), moves: [],
    },
    enemies: { n: 0, alive: [], x: [], z: [] },
    interactables: { list: [{ kind: 'freechest', x: 25, z: 0, used: false }], chestCost: () => 50, cageCost: () => 60 },
    pickups: { n: 0, alive: [], kind: [], x: [], z: [] },
  };
  bot.state.lastAirJump = 0;
  bot.frame(run1, inp1);
  assert.ok(inp1.pressed.has('Space'), 'Must trigger mid-air multi-jump when jumpsLeft > 0 and falling');
  assert.ok(inp1.keys.has('Space') && bot.state.holdSpace, 'Must hold Space to glide with Flying Pokémon / Air Balloon');

  // 2) Directly above a close 1.5m chest -> releases Space hold so we drop cleanly onto the chest!
  const inp2 = { keys: new Set(['Space']), pressed: new Set(), stickX: 0, stickY: 0 };
  run1.interactables.list = [{ kind: 'freechest', x: 1.5, z: 0, used: false }];
  bot.frame(run1, inp2);
  assert.equal(bot.state.holdSpace, false, 'Must release glide hold when directly over a close ground target');
  assert.ok(!inp2.keys.has('Space'), 'Space key must be released to land on close chest');
  bot.stop();
});

test('Bonk movement tech v2 uses PokéBonk Quake air-strafe (+70% speed), frame-1 B-hop, ice slide tap, and suppresses glide braking', () => {
  const { win } = createMockBrowser();
  win.document.documentElement.dataset = {};
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;
  bot.cfg.autoMove = true;
  bot.cfg.autoJump = true;
  bot.cfg.jumpMode = 'bonk';

  const run = {
    state: 'play', stage: 1, stageTime: 60, time: 60, camYaw: 0,
    terrain: { walkLim: 100, heightAt: () => 10 },
    player: {
      pos: { x: 0, y: 10, z: 0 }, hp: 100, maxHp: 100, level: 20, grounded: true, jumpsLeft: 1,
      vel: { x: 6.5, y: 0, z: 0 }, stats: { moveSpeed: 1 }, slideCd: 0, slideT: 0, slip: 0,
      types: ['fire', 'flying'], moves: [],
    },
    enemies: { n: 0, alive: [], x: [], z: [] },
    interactables: { list: [{ kind: 'freechest', x: 40, z: 0, used: false }], chestCost: () => 50, cageCost: () => 60 },
    pickups: { n: 0, alive: [], kind: [], x: [], z: [] },
  };
  // 1) Normal ground at running speed -> frame-perfect B-hop (Space), NO ShiftLeft spam
  const inpGround = { keys: new Set(), pressed: new Set(), stickX: 0, stickY: 0 };
  bot.frame(run, inpGround);
  assert.ok(inpGround.pressed.has('Space'), 'Grounded B-hop must press Space immediately');
  assert.ok(!inpGround.pressed.has('ShiftLeft') && !inpGround.keys.has('ShiftLeft'), 'Normal-ground B-hop must not waste ShiftLeft slide while already at running speed');

  // 2) Airborne at 1.35x speed (8.5 vs baseA=6.3) -> optimal Quake air-strafe angle + suppress Flying glide braking!
  run.player.grounded = false;
  run.player.vel = { x: 8.5, y: -2.0, z: 0 };
  const inpAir = { keys: new Set(), pressed: new Set(), stickX: 0, stickY: 0 };
  bot.frame(run, inpAir);
  // With camYaw=0: stickX = dir.x, stickY = -dir.z. Pure +X would be stickX=1, stickY=0; Quake strafe angles off-axis!
  assert.ok(Math.abs(inpAir.stickY) > 0.45, `Airborne Quake strafe must steer off-axis to accelerate (got stickX=${inpAir.stickX.toFixed(2)}, stickY=${inpAir.stickY.toFixed(2)})`);
  assert.ok(!inpAir.keys.has('Space'), 'Must suppress Flying Space-hold glide while carrying B-hop speed so glide does not brake velocity back to 1.0x');

  // 3) On ice (slip=1, grounded, slideCd=0) -> single-frame ShiftLeft tap (2.3x speed), never held
  run.player.grounded = true;
  run.player.slip = 1;
  run.player.vel = { x: 6.3, y: 0, z: 0 };
  const inpIce = { keys: new Set(), pressed: new Set(), stickX: 0, stickY: 0 };
  bot.frame(run, inpIce);
  assert.ok(inpIce.pressed.has('ShiftLeft') && !inpIce.keys.has('ShiftLeft'), 'Ice travel must tap ShiftLeft once (2.3x slide) without holding it');
  bot.stop();
});

test('Engine optimizations: focusLock, smartTerrain (lava/arenaR), smartClimb, itemSlideTech (Mach Bike / Dive-Slam), and megaAggro', () => {
  const { win } = createMockBrowser();
  win.document.documentElement.dataset = {};
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;
  bot.cfg.autoMove = true;
  bot.cfg.autoJump = true;
  bot.cfg.jumpMode = 'always';

  // 1) Focus-fire target lock (run.lockTarget) locks onto Boss over trash and clears when Boss dies
  const run = {
    state: 'play', stage: 1, stageTime: 60, time: 60, camYaw: 0, lockTarget: -1,
    terrain: { walkLim: 100, arenaR: 30, isLava: true, waterLevel: 2, heightAt: (x, z) => (x > 1 && Math.abs(z) < 2 ? 1.5 : 5) },
    boss: { alive: true, bossIndex: 1 },
    player: {
      pos: { x: 0, y: 5, z: 0 }, hp: 100, maxHp: 100, level: 25, grounded: true, jumpsLeft: 1,
      vel: { x: 0, y: 0, z: 0 }, types: ['grass'], items: new Map([['mach-bike', 1]]), slideCd: 0, slideT: 0, moves: [],
    },
    enemies: { n: 5, alive: [1, 1, 1, 1, 1], dying: [0, 0, 0, 0, 0], flags: [0, 0, 0, 0, 0], x: [3, 12, 4, 5, 6], z: [0, 0, 1, -1, 2], radius: [0.5, 1.2, 0.5, 0.5, 0.5] },
    interactables: { list: [{ kind: 'freechest', x: 18, z: 0, used: false }], chestCost: () => 50, cageCost: () => 60 },
    pickups: { n: 0, alive: [], kind: [], x: [], z: [] },
  };
  const inp1 = { keys: new Set(), pressed: new Set(), stickX: 0, stickY: 0 };
  bot.frame(run, inp1);
  assert.equal(run.lockTarget, 1, 'focusLock must lock run.lockTarget onto active Boss index 1');
  assert.ok(inp1.pressed.has('ShiftLeft'), 'Mach Bike with >=4 enemies nearby must trigger ramming slide');
  // Lava straight ahead along +X (x>1, |z|<2 -> height 1.5 <= waterLevel 2) for non-Fire Grass Pokémon -> steers off-axis around lava!
  assert.ok(Math.abs(inp1.stickY) > 0.25, `smartTerrain must steer non-Fire Pokémon around lava ahead (got stickX=${inp1.stickX.toFixed(2)}, stickY=${inp1.stickY.toFixed(2)})`);

  // 2) Airborne Dive-Slam with Air Balloon over >=2 close enemies -> taps ShiftLeft
  run.player.grounded = false;
  run.player.pos = { x: 0, y: 8, z: 0 };
  run.player.items = new Map([['air_balloon', 1]]);
  run.enemies = { n: 2, alive: [1, 1], dying: [0, 0], flags: [0, 0], x: [1, -1], z: [0, 0], radius: [0.5, 0.5] };
  run.boss = { alive: false, bossIndex: -1 };
  const inpDive = { keys: new Set(), pressed: new Set(), stickX: 0, stickY: 0 };
  bot.frame(run, inpDive);
  assert.equal(run.lockTarget, -1, 'focusLock must clear run.lockTarget back to -1 when no priority enemy remains');
  assert.ok(inpDive.pressed.has('ShiftLeft'), 'Airborne Dive-Slam with Air Balloon over >=2 close enemies must press ShiftLeft');

  // 3) Smart Climb: Fighting-type climbing vertically up a cliff (climbing=true) is NOT marked stuck
  run.player.grounded = true;
  run.player.types = ['fighting'];
  run.player.climbing = true;
  run.player.pos = { x: 0, y: 5, z: 0 };
  bot.state.stuckX = 0; bot.state.stuckZ = 0; bot.state.stuckY = 5; bot.state.stuckAt = win.performance.now() - 600;
  run.player.pos = { x: 0.05, y: 6.2, z: 0 };
  bot.frame(run, { keys: new Set(), pressed: new Set(), stickX: 0, stickY: 0 });
  assert.equal(bot.state.stuckFor, 0, 'smartClimb must not mark a climbing Pokémon as stuck');
  bot.stop();
});

test('Auto-Orbs (KeyB), Held Level-Up release (KeyL), Exact Swarm Collapse exit, and Boss Arena Gimmicks', () => {
  const { win } = createMockBrowser();
  win.document.documentElement.dataset = {};
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;
  bot.cfg.autoMove = true;
  bot.cfg.stayAtPortal = true;
  bot.cfg.portalLeaveHp = 35;

  // 1) Auto-Orbs: 'light' orb fires immediately via KeyB; held level-ups release via KeyL when 3+ stacked
  const run = {
    state: 'play', stage: 1, stageTime: 300, time: 300, camYaw: 0, stageCleared: true,
    pendingLevels: 4, levelsHeld: () => true,
    collapseIn: () => 8, tideHealK: () => 1,
    novel: { orbs: ['light'] },
    terrain: { walkLim: 100 },
    player: { pos: { x: 0, y: 0, z: 0 }, hp: 100, maxHp: 100, level: 25, grounded: true, vel: { x: 0, y: 0, z: 0 }, moves: [] },
    enemies: { n: 0, alive: [], x: [], z: [] },
    interactables: { list: [{ kind: 'portal', x: 20, z: 0, used: false }], chestCost: () => 50, cageCost: () => 60 },
    pickups: { n: 0, alive: [], kind: [], x: [], z: [] },
  };
  const inp1 = { keys: new Set(), pressed: new Set(), stickX: 0, stickY: 0 };
  bot.frame(run, inp1);
  assert.ok(inp1.pressed.has('KeyB'), 'autoOrbs must press KeyB immediately for Light orb');
  assert.ok(inp1.pressed.has('KeyL'), 'autoReleaseLevels must press KeyL when 3+ held level-ups are stacked');
  assert.equal(bot.state.portalEscape, true, 'smartCollapse must abort Portal Camp and trigger portalEscape when collapseIn() <= 12s');

  // 2) Boss Arena Gimmick: Charizard steam-vent lure positions player at safe steam vent
  run.stageCleared = false;
  run.collapseIn = () => 999;
  run.boss = { alive: true, bossIndex: 0, S: { lure: true, vents: [{ x: 10, z: 0 }] } };
  run.enemies = { n: 1, alive: [1], dying: [0], flags: [0], x: [-12], z: [0], radius: [1.5] };
  bot.frame(run, { keys: new Set(), pressed: new Set(), stickX: 0, stickY: 0 });
  assert.match(bot.state.target || '', /Steam Lure/i, 'bossGimmicks must steer to safe Charizard steam-vent lure');
  bot.stop();
});

test('Direct CDP modal hooks (sanctuaryPath, seals, cashOvertime, leaveSanctuary, shinySwap, shopData, dittoData) and live meta.profile sync', () => {
  const { win } = createMockBrowser();
  const scheduled = [];
  win.setTimeout = (fn) => { scheduled.push(fn); return scheduled.length; };
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;
  const run = { state: 'play', stage: 4, mode: 'classic', offline: true, player: { pos: { x: 0, z: 0 }, hp: 100, maxHp: 100, moves: [] } };

  // 1) sanctuaryPath -> always 'sanct'
  let sanctPick = null;
  bot.sanctuaryPath(run, 145, (v) => { sanctPick = v; });
  scheduled.pop()();
  assert.equal(sanctPick, 'sanct', 'sanctuaryPath hook must always pick Classic Shrine ("sanct")');

  // 2) seals -> respects speedrunZeroSeals (0 seals) vs normal cfg.bossSeals (2 seals)
  let sealsPick = null;
  bot.cfg.goalMode = 'speedrun';
  bot.cfg.speedrunZeroSeals = true;
  bot.seals(run, { species: 145, offers: ['a', 'b', 'c'] }, (v) => { sealsPick = v; });
  scheduled.pop()();
  assert.deepEqual(sealsPick, [], 'seals hook must pick 0 seals in Speedrun when speedrunZeroSeals is ON');
  bot.cfg.goalMode = 'farm';
  bot.cfg.bossSeals = 2;
  bot.seals(run, { species: 145, offers: ['a', 'b', 'c'] }, (v) => { sealsPick = v; });
  scheduled.pop()();
  assert.deepEqual(sealsPick, ['a', 'b'], 'seals hook must pick cfg.bossSeals offers in normal mode');

  // 3) cashOvertime -> always true (Collect and finish)
  let cashPick = null;
  bot.cashOvertime(run, (v) => { cashPick = v; });
  scheduled.pop()();
  assert.equal(cashPick, true, 'cashOvertime hook must pick true (Collect and finish)');

  // 4) leaveSanctuary -> 'ot' when enterOvertime is ON in farm mode, 'leave' in speedrun mode
  let leavePick = null;
  bot.cfg.enterOvertime = true;
  bot.cfg.goalMode = 'farm';
  bot.leaveSanctuary(run, (v) => { leavePick = v; });
  scheduled.pop()();
  assert.equal(leavePick, 'ot', 'leaveSanctuary hook must pick "ot" when enterOvertime is ON');
  bot.cfg.goalMode = 'speedrun';
  bot.leaveSanctuary(run, (v) => { leavePick = v; });
  scheduled.pop()();
  assert.equal(leavePick, 'leave', 'leaveSanctuary hook must pick "leave" in speedrun mode');

  // 5) shinySwap & structured shopData / dittoData / zoneRouteData
  let swapPick = null;
  bot.cfg.replaceShinyAlly = true;
  bot.shinySwap(run, { name: 'Shiny Scizor' }, { name: 'Caterpie' }, (v) => { swapPick = v; });
  scheduled.pop()();
  assert.equal(swapPick, true, 'shinySwap hook must accept when replaceShinyAlly is ON');
  bot.shopData(run, [{ key: 'air-balloon', price: 120, sold: false, rarity: 3 }]);
  assert.equal(bot.state.hookShopStock.stock[0].key, 'air-balloon', 'shopData must store structured shop stock');
  bot.dittoData(run, [{ key: 'max-revive', count: 1, rarity: 4 }]);
  assert.equal(bot.state.hookDittoList.list[0].key, 'max-revive', 'dittoData must store structured Ditto list');
  bot.zoneRouteData(run, [{ key: 'calm', boon: 'balls' }]);
  assert.equal(bot.state.hookZoneOffers.offers[0].key, 'calm', 'zoneRouteData must store structured route offers');

  // 6) Live meta.profile sync updates exact Stardust & liveProfileCounters
  bot.state.syncFromProfile({ stardust: 4321, counters: { kills: 999 } });
  assert.equal(bot.state.lastKnownStardust.amount, 4321, 'syncFromProfile must sync exact Stardust');
  assert.equal(bot.state.liveProfileCounters.kills, 999, 'syncFromProfile must sync live counters');
  bot.stop();
});

test('Shrine Boss shape evasion handles Calm Bubbles, rotating sweeps, flame cones, shockwave jumps, and wall-safe giant circles', () => {
  const { win } = createMockBrowser();
  win.document.documentElement.dataset = {};
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;
  bot.cfg.autoMove = true;
  bot.cfg.autoJump = true;
  bot.cfg.jumpMode = 'stuck'; // Only jump when stuck OR shockwave!
  bot.cfg.shrineBossEvade = true;

  // 1) Safe Calm Bubble during Psystrike -> steers directly into nearest bubble even at full HP!
  const run = {
    state: 'play', stage: 4, stageTime: 60, time: 60, camYaw: 0, sanctuary: { active: true },
    terrain: { walkLim: 100, arenaR: 32 },
    boss: { alive: true, bossIndex: 0, bubbles: [{ x: 12, z: 0, r: 3 }, { x: -20, z: 0, r: 3 }] },
    player: { pos: { x: 0, y: 0, z: 0 }, hp: 100, maxHp: 100, level: 40, grounded: true, vel: { x: 0, y: 0, z: 0 }, moves: [] },
    enemies: { n: 1, alive: [1], dying: [0], flags: [0], x: [0], z: [10], radius: [1.5] },
    interactables: { list: [], chestCost: () => 50, cageCost: () => 60 },
    pickups: { n: 0, alive: [], kind: [], x: [], z: [] },
  };
  const inpBub = { keys: new Set(), pressed: new Set(), stickX: 0, stickY: 0 };
  bot.frame(run, inpBub);
  assert.match(bot.state.target || '', /Safe Bubble/i, 'Must rush to Safe Calm Bubble during Psystrike');
  assert.ok(inpBub.stickX > 0.8, `Must steer directly toward +X Safe Bubble (got stickX=${inpBub.stickX.toFixed(2)})`);

  // 2) Expanding Ground Shockwave ring approaching player (dist=10, wave.r=8.5) -> jumps cleanly over it!
  run.boss = { alive: true, bossIndex: 0, waves: [{ x: 0, z: 10, r: 8.5, speed: 12 }] };
  const inpWave = { keys: new Set(), pressed: new Set(), stickX: 0, stickY: 0 };
  bot.frame(run, inpWave);
  assert.ok(inpWave.pressed.has('Space'), 'Must press Space to jump over incoming Boss shockwave ring');

  // 3) Giant ground circle (r=14m) near right wall (x=22, arenaR=32) -> dodges inward/rim instead of into the right wall!
  run.boss = { alive: true, bossIndex: 0 };
  run.player.pos = { x: 25, y: 0, z: 0 };
  run.vfx = { ground: { list: [{ x: 22, z: 0, size: 28, life: 1.0 }] } };
  const inpBig = { keys: new Set(), pressed: new Set(), stickX: 0, stickY: 0 };
  bot.frame(run, inpBig);
  assert.ok(inpBig.stickX < 0.2, `Giant circle near right Shrine wall must not push outward into wall (got stickX=${inpBig.stickX.toFixed(2)})`);
  bot.stop();
});

test('Auto-scan audio mute suspends AudioContext & mutes media during scan, then cleanly restores on finish', () => {
  const { win } = createMockBrowser();
  const fakeCtx = { state: 'running', suspendedN: 0, resumedN: 0 };
  function FakeAudioContext() {}
  FakeAudioContext.prototype.suspend = function () { this.state = 'suspended'; this.suspendedN++; return Promise.resolve(); };
  FakeAudioContext.prototype.resume = function () { this.state = 'running'; this.resumedN++; return Promise.resolve(); };
  Object.setPrototypeOf(fakeCtx, FakeAudioContext.prototype);
  win.AudioContext = FakeAudioContext;
  const aud1 = { muted: false }, aud2 = { muted: true };
  const origQsa = win.document.querySelectorAll;
  win.document.querySelectorAll = (sel) => (sel === 'audio, video' ? [aud1, aud2] : origQsa(sel));

  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;
  // Simulate game registering its AudioContext via resume()
  fakeCtx.resume();
  assert.equal(fakeCtx.resumedN, 1);

  // Mute during autoscan
  bot.state.setScanMute(true);
  assert.equal(fakeCtx.state, 'suspended', 'AudioContext must be suspended while scanning');
  assert.equal(aud1.muted, true, 'Unmuted <audio> must be muted while scanning');
  assert.equal(aud2.muted, true, 'Already-muted <audio> must stay muted');
  // Game click trying to resume() during scan must be blocked!
  fakeCtx.resume();
  assert.equal(fakeCtx.state, 'suspended', 'AudioContext.resume() must be blocked during active scan');

  // Unmute right after autoscan
  bot.state.setScanMute(false);
  assert.equal(fakeCtx.state, 'running', 'AudioContext must resume immediately after scan');
  assert.equal(aud1.muted, false, 'Previously unmuted <audio> must unmute after scan');
  assert.equal(aud2.muted, true, 'Previously user-muted <audio> must remain muted after scan');
  bot.stop();
});

test('QR Sync encoder produces valid ISO QR matrices and round-trips diffed settings payload', () => {
  const { win } = createMockBrowser();
  win.TextEncoder = TextEncoder;
  win.TextDecoder = TextDecoder;
  win.btoa = (s) => Buffer.from(s, 'binary').toString('base64');
  win.atob = (s) => Buffer.from(s, 'base64').toString('binary');
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;

  // Verify V1 & V8 QR matrices have exact dimensions, finder patterns, and dark module
  const qr1 = bot.state.encodeQrMatrix('PB1J:e30');
  assert.equal(qr1.version, 1, 'Short payload should fit in QR Version 1');
  assert.equal(qr1.size, 21);
  assert.equal(qr1.modules[0][0], 1, 'Top-left finder corner must be dark');
  assert.equal(qr1.modules[0][qr1.size - 1], 1, 'Top-right finder corner must be dark');
  assert.equal(qr1.modules[qr1.size - 1][0], 1, 'Bottom-left finder corner must be dark');
  assert.equal(qr1.modules[qr1.size - 8][8], 1, 'Dark module must be set');

  const qrMed = bot.state.encodeQrMatrix('PB1J:' + 'A'.repeat(180));
  assert.ok(qrMed.version >= 8 && qrMed.version <= 12, '185-byte payload should use QR v8-v12');
  assert.equal(qrMed.size, qrMed.version * 4 + 17);
  assert.equal(qrMed.modules[qrMed.size - 8][8], 1);

  // Verify settings diff payload round-trip (sync promise chain)
  bot.cfg.fleeHp = 42;
  bot.cfg.speedrunTargetGrade = 'gold';
  let decoded = null;
  bot.state.encodeQrSyncPayload().then((code) => {
    assert.ok(/^PB1[JZ]:/.test(code), 'Sync code must start with PB1J: or PB1Z:');
    return bot.state.decodeQrSyncPayload(code);
  }).then((obj) => { decoded = obj; });
  assert.ok(typeof bot.state.encodeQrSyncPayload === 'function');
  assert.ok(typeof bot.state.decodeQrSyncPayload === 'function');
  bot.stop();
});

test('Emergency low-HP burn fires Ult/Mega below 25% HP and reactionDraft boosts missing elemental pair', () => {
  const { win } = createMockBrowser();
  win.document.documentElement.dataset = {};
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;
  bot.cfg.enabled = true;
  bot.cfg.autoUlt = true;
  bot.cfg.autoForm = true;
  bot.cfg.ultMin = 25;
  bot.cfg.megaMinStage = 4;
  bot.cfg.emergencyBurn = true;
  bot.state.lastUlt = -5000;
  bot.state.lastForm = -5000;

  let ultFired = 0, formFired = 0;
  const run = {
    state: 'play', stage: 1, stageTime: 30, time: 30,
    player: {
      pos: { x: 0, y: 0, z: 0 }, vel: { x: 0, y: 0, z: 0 }, grounded: true,
      hp: 20, maxHp: 100, level: 5,
      moves: [{ def: { id: 'surf', name: 'Surf', type: 'Water' }, level: 2 }],
    },
    ult: { ready: true, active: 0, fire() { ultFired++; this.ready = false; } },
    forms: { ready: true, charges: 1, on: false, fire() { formFired++; this.ready = false; this.on = true; } },
    enemies: { n: 1, alive: [1], x: [3], z: [0], radius: [0.6], flags: [0], dying: [0], charm: [0] },
    pickups: { n: 0, alive: [], kind: [], x: [], z: [] },
    interactables: { list: [] },
  };
  const input = { stickX: 0, stickY: 0, keys: new Set(), pressed: new Set(), axis() { return [0, 0]; } };
  bot.frame(run, input);
  assert.equal(ultFired, 1, 'Emergency burn must fire Ult at 20% HP even with 1 enemy < ultMin=25');
  assert.equal(formFired, 1, 'Emergency burn must fire Mega at 20% HP even below megaMinStage=4');
  bot.stop();
});

test('Endless/Survival mode widens kiting during Apocalypse and pactData scores/refuses lethal pacts', () => {
  const { win } = createMockBrowser();
  const timers = [];
  win.setTimeout = (fn) => { timers.push(fn); return timers.length; };
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;
  bot.cfg.autoModal = true;
  bot.cfg.endlessPactMode = 'smart';

  // 1) During Apocalypse, smart pactData must refuse when all offers have lethal banes
  let picked = 'UNSET';
  const apocRun = {
    state: 'modal',
    player: { hp: 80, maxHp: 100 },
    endless: { night: true, apocalypse: true, beaten: 6 },
  };
  bot.pactData(apocRun, [
    { id: 'glass', name: 'Glass Pact', boon: '+50% damage', bane: 'Half HP, no heal' },
    { id: 'frenzy', name: 'Frenzy Pact', boon: '+30% crit', bane: 'Double enemy damage' },
  ], (choice) => { picked = choice; });
  timers.splice(0).forEach((fn) => fn());
  assert.equal(picked, null, 'Smart pactData must refuse all lethal banes during Apocalypse');

  // 2) Normal Survival: smart pactData picks the safe high-value boon over a lethal bane
  picked = 'UNSET';
  const normRun = {
    state: 'modal',
    player: { hp: 100, maxHp: 100 },
    endless: { night: false, apocalypse: false, beaten: 1 },
  };
  bot.pactData(normRun, [
    { id: 'bad', name: 'Glass Pact', boon: '+20% damage', bane: 'No heal, half HP' },
    { id: 'good', name: 'Power Pact', boon: '+35% damage & crit', bane: 'Slightly faster enemies' },
  ], (choice) => { picked = choice; });
  timers.splice(0).forEach((fn) => fn());
  assert.equal(picked?.id, 'good', 'Smart pactData should pick the safe high-value boon');
  bot.stop();
});

test('Main-Menu Run Analytics & Split Tracker computes win rate, death forensics, and map PBs', () => {
  const { win } = createMockBrowser();
  win.document.documentElement.dataset = {};
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;
  bot.state.recordAnalyticsRun({
    outcome: 'win', cause: 'victory', stage: 4, sec: 640, kills: 1400,
    map: 'Viridian Forest', diff: 'hard', splits: { s1: 150, s2: 320, s3: 490, sanct: 640, total: 640 },
  });
  bot.state.recordAnalyticsRun({
    outcome: 'loss', cause: 'boss_death', stage: 2, sec: 290, kills: 500,
    map: 'Viridian Forest', diff: 'hard', splits: { s1: 160, s2: 290, total: 290 },
  });
  const sum = bot.state.getAnalyticsSummary();
  assert.equal(sum.total, 2);
  assert.equal(sum.wins, 1);
  assert.equal(sum.winRate, 50);
  assert.equal(sum.topCause, 'boss_death');
  assert.equal(sum.pbByMap['Viridian Forest|hard']?.sec, 640);
  bot.stop();
});

test('Auto-Build Architect synthesizes STAB, Super-Effective, Reaction & Death-Counter Blueprints and activates in-run', () => {
  const { win } = createMockBrowser();
  win.document.documentElement.dataset = {};
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;

  // Record a boss death so Architect adds Death Forensics defense counter
  bot.state.recordAnalyticsRun({ outcome: 'loss', cause: 'boss_death', stage: 2, sec: 240, kills: 400, map: 'Viridian Forest', diff: 'hard' });

  // Populate dynamic cache (zero hardcoding — purely scanned/harvested data)
  const mockCache = {
    mons: {
      pikachu: { id: 'pikachu', name: 'Pikachu', types: ['electric'], unlocked: true, kitMoves: ['Thunderbolt'] },
    },
    maps: {
      cerulean: { id: 'cerulean', name: 'Cerulean Cape', types: ['water', 'flying'] },
    },
    builds: {
      b1: {
        id: 'b1', partner: 'Pikachu', partnerKey: 'pikachu', name: 'Starter', selected: true,
        items: [
          { key: 'thunderbolt', name: 'Thunderbolt', kind: 'move', forFusion: true, owned: true },
          { key: 'surf', name: 'Surf', kind: 'move', forFusion: true, owned: true },
          { key: 'tackle', name: 'Tackle', kind: 'move', forFusion: false, owned: true },
          { key: 'stormsurge', name: 'Storm Surge', kind: 'fusion', owned: true },
          { key: 'leftovers', name: 'Leftovers', kind: 'item', owned: true },
          { key: 'choiceband', name: 'Choice Band', kind: 'item', owned: true },
          { key: 'amuletcoin', name: 'Amulet Coin', kind: 'item', owned: true },
        ],
      },
    },
    lab: {},
    architectPool: {},
  };

  // 1) Reaction / Map-advantage Blueprint for Pikachu on Cerulean Cape (Water/Flying)
  const bp = bot.state.generateArchitectBlueprint({ cache: mockCache, monKey: 'pikachu', archetype: 'reaction', mapKey: 'cerulean' });
  assert.ok(bp.isArchitect, 'Blueprint must be flagged as isArchitect');
  assert.ok(bp.score >= 70, `High-synergy Blueprint should score >= 70 (got ${bp.score})`);
  assert.ok(bp.moves.some((m) => m.key === 'thunderbolt'), 'Must pick STAB + 2x SE Thunderbolt');
  assert.ok(bp.moves.some((m) => m.key === 'surf'), 'Must pick Surf to complete Water+Electric Electrocuted reaction');
  assert.ok(bp.reasons.some((r) => /Electrocuted/i.test(r)), `Must report Electrocuted reaction (${bp.reasons.join(', ')})`);
  assert.ok(bp.reasons.some((r) => /2× vs Cerulean Cape/i.test(r)), 'Must report 2x Super-Effective vs target map');
  assert.ok(bp.reasons.some((r) => /Counter:/i.test(r)), 'Must report Death Forensics counter');

  // 2) Passive in-run harvesting learns new moves/items into cache.architectPool
  bot.state.plannerCache = mockCache;
  const added = bot.state.harvestRunIntoArchitectPool({
    player: {
      moves: [{ def: { id: 'volttackle', name: 'Volt Tackle', type: 'electric', category: 'physical' } }],
      items: [{ def: { id: 'shellbell', name: 'Shell Bell', desc: 'Heal on hit' } }],
    },
  });
  assert.equal(added, 2, 'Passive harvester should learn 2 new entries from live run');
  assert.ok(mockCache.architectPool.volttackle && mockCache.architectPool.shellbell, 'Harvested entries must be in architectPool');

  // 3) Activating Blueprint wires it directly into activeBuildObj & activeBuildMoveNames
  bot.cfg.architectBuild = bp;
  bot.state.syncActiveBuildItems('Pikachu');
  assert.equal(bot.state.activeBuildObj?.id, bp.id, 'Activated Blueprint must become state.activeBuildObj');
  assert.ok(bot.state.activeBuildMoveNames.has('thunderbolt') && bot.state.activeBuildMoveNames.has('surf'), 'Blueprint moves must populate activeBuildMoveNames');

  // 4) Auto-Tune applies archetype settings cleanly
  bot.state.applyArchitectTuning(bp);
  assert.equal(bot.cfg.usePlan, true);
  assert.equal(bot.cfg.reactionDraft, true);
  assert.ok(bot.cfg.prioStats.includes('survival'), 'Boss-death forensics should include survival in prioStats');
  bot.stop();
});

test('Auto-Run Limit enforces infinite, max runs, time (hours & minutes), target wins, and loss-streak guard', () => {
  const { win } = createMockBrowser();
  win.document.documentElement.dataset = {};
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;

  // 1) Infinite never triggers
  bot.cfg.autoLimitMode = 'inf';
  bot.state.autoLimitSession = { startedAt: 1000, runs: 999, wins: 999, lossStreak: 99 };
  assert.equal(bot.state.checkAutoRunLimit(999999999).reached, false);

  // 2) Runs limit
  bot.cfg.autoLimitMode = 'runs';
  bot.cfg.autoLimitRuns = 3;
  bot.state.autoLimitSession = { startedAt: 1000, runs: 2, wins: 1, lossStreak: 0 };
  assert.equal(bot.state.checkAutoRunLimit(2000).reached, false);
  bot.state.autoLimitSession.runs = 3;
  const rLim = bot.state.checkAutoRunLimit(2000);
  assert.equal(rLim.reached, true);
  assert.equal(rLim.progress, '3/3r');

  // 3) Time limit (1h 30m = 90m)
  bot.cfg.autoLimitMode = 'time';
  bot.cfg.autoLimitHours = 1;
  bot.cfg.autoLimitMins = 30;
  bot.state.autoLimitSession = { startedAt: 0, runs: 1, wins: 0, lossStreak: 0 };
  assert.equal(bot.state.checkAutoRunLimit(89 * 60000).reached, false);
  const tLim = bot.state.checkAutoRunLimit(90 * 60000);
  assert.equal(tLim.reached, true);
  assert.equal(tLim.label, '1h30m');

  // 4) Target Wins limit
  bot.cfg.autoLimitMode = 'wins';
  bot.cfg.autoLimitWins = 2;
  bot.state.autoLimitSession = { startedAt: 0, runs: 4, wins: 1, lossStreak: 0 };
  assert.equal(bot.state.checkAutoRunLimit(1000).reached, false);
  bot.state.autoLimitSession.wins = 2;
  assert.equal(bot.state.checkAutoRunLimit(1000).reached, true);

  // 5) Consecutive Loss-Streak Guard + enforceAutoRunLimit stops Auto-Run cleanly
  bot.cfg.autoLimitMode = 'losses';
  bot.cfg.autoLimitLosses = 3;
  bot.cfg.autoPlan = 'league';
  bot.cfg.autoRestart = true;
  bot.state.autoLimitSession = { startedAt: 0, runs: 3, wins: 0, lossStreak: 3 };
  assert.equal(bot.state.enforceAutoRunLimit(1000), true, 'enforceAutoRunLimit must return true when reached');
  assert.equal(bot.cfg.autoPlan, null, 'enforceAutoRunLimit must stop cfg.autoPlan');
  assert.equal(bot.cfg.autoRestart, false, 'enforceAutoRunLimit must stop cfg.autoRestart');
  bot.stop();
});

test('Clickable Desktop HUD resolves keybound elements (kbd, [Key], semantic HUD classes) and triggers input + keydown', () => {
  const { win } = createMockBrowser();
  const dispatched = [];
  const timers = [];
  win.setTimeout = (fn) => { timers.push(fn); return timers.length; };
  win.KeyboardEvent = function (type, opts) { return { type, ...opts }; };
  win.dispatchEvent = (ev) => { dispatched.push(ev); return true; };
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;
  bot.state.run = { state: 'play' };
  bot.state.lastFrame = win.performance.now();
  const inp = { pressed: new Set(), keys: new Set() };
  bot.state.lastInput = inp;

  const mkNode = ({ tag = 'DIV', text = '', cls = '', inHud = true, isKeycap = false, badge = null, dataKey = '' }) => ({
    tagName: tag, textContent: text, innerText: text, className: cls, id: '', dataset: dataKey ? { key: dataKey } : {},
    style: {}, parentElement: null,
    closest: (sel) => (inHud && sel.includes('.hud') ? {} : null),
    matches: (sel) => isKeycap && sel.includes('kbd'),
    querySelector: () => badge,
    getBoundingClientRect: () => ({ width: 80, height: 60 }),
  });

  // 1) Explicit <kbd>R</kbd> badge
  const kbdR = mkNode({ tag: 'KBD', text: 'R', isKeycap: true });
  const rInfo = bot.state.resolveHudKeybind(kbdR);
  assert.equal(rInfo?.code, 'KeyR', 'Must resolve <kbd>R</kbd> to KeyR');
  assert.equal(bot.state.triggerHudKey(rInfo), true);
  timers.splice(0).forEach((fn) => fn());
  assert.ok(inp.pressed.has('KeyR'), 'Must inject KeyR into live input.pressed');
  assert.equal(dispatched.filter((e) => e.type === 'keydown' && e.code === 'KeyR').length, 1, 'Must dispatch exactly one keydown KeyR');

  // 2) Compact HUD box with "[F] Mega" text
  const megaBox = mkNode({ text: '[F] Mega' });
  const fInfo = bot.state.resolveHudKeybind(megaBox);
  assert.equal(fInfo?.code, 'KeyF', 'Must resolve [F] Mega to KeyF');

  // 3) Semantic HUD class (.hud-orb)
  const orbBox = mkNode({ text: '3', cls: 'hud-orb' });
  const bInfo = bot.state.resolveHudKeybind(orbBox);
  assert.equal(bInfo?.code, 'KeyB', 'Must resolve .hud-orb to KeyB');

  // 4) Coordinate-based hit-testing works even when pointer-events:none makes ev.target = <canvas>
  const kbdX = {
    tagName: 'KBD', textContent: 'X', dataset: {}, style: {},
    closest: () => null,
    getBoundingClientRect: () => ({ left: 400, right: 424, top: 600, bottom: 624, width: 24, height: 24 }),
    parentElement: {
      tagName: 'DIV', closest: () => null,
      getBoundingClientRect: () => ({ left: 380, right: 440, top: 580, bottom: 640, width: 60, height: 60 }),
      querySelectorAll: () => [{}],
    },
  };
  win.document.querySelectorAll = (sel) => (sel.includes('kbd') ? [kbdX] : []);
  const ptInfo = bot.state.resolveHudKeybindAtPoint(410, 610);
  assert.equal(ptInfo?.code, 'KeyX', 'Coordinate hit-test must resolve <kbd>X</kbd> under pointer-events:none');
  assert.equal(bot.state.triggerHudKey(ptInfo), true);
  assert.ok(bot.state.queuedHudKeys.includes('KeyX'), 'Must queue KeyX for next game frame injection');

  // 5) Minimap click -> KeyM, and top-left selected Pokémon HUD click -> Escape (pause)
  const miniEl = {
    tagName: 'DIV', className: 'minimap', style: {}, closest: () => null,
    getBoundingClientRect: () => ({ left: 1080, right: 1240, top: 20, bottom: 180, width: 160, height: 160 }),
  };
  const tlPortrait = {
    tagName: 'IMG', className: '', style: {}, closest: () => null,
    getBoundingClientRect: () => ({ left: 16, right: 80, top: 16, bottom: 80, width: 64, height: 64 }),
  };
  win.document.querySelectorAll = (sel) => {
    if (sel.includes('.minimap')) return [miniEl];
    if (sel.includes('.hud img')) return [tlPortrait];
    return [];
  };
  const miniInfo = bot.state.resolveHudKeybindAtPoint(1150, 100);
  assert.equal(miniInfo?.code, 'KeyM', 'Clicking minimap must trigger KeyM');
  dispatched.length = 0;
  assert.equal(bot.state.triggerHudKey(miniInfo), true);
  assert.equal(bot.state.triggerHudKey(miniInfo), false, 'Rapid duplicate KeyM within debounce must be ignored');
  assert.equal(dispatched.filter((e) => e.type === 'keydown' && e.code === 'KeyM').length, 1, 'KeyM must fire strictly ONCE (never open + immediately close)');
  const escInfo = bot.state.resolveHudKeybindAtPoint(48, 48);
  assert.equal(escInfo?.code, 'Escape', 'Clicking top-left selected Pokémon HUD must trigger Escape (pause)');
  dispatched.length = 0;
  assert.equal(bot.state.triggerHudKey(escInfo), true);
  assert.equal(bot.state.triggerHudKey(escInfo), false, 'Rapid duplicate Escape within debounce must be ignored');
  assert.equal(dispatched.filter((e) => e.type === 'keydown' && e.code === 'Escape').length, 1, 'Escape must fire strictly ONCE (never pause + unpause)');

  // 6) Non-HUD element when not in a run returns null
  bot.state.run = null;
  const menuDiv = mkNode({ text: 'R', inHud: false });
  assert.equal(bot.state.resolveHudKeybind(menuDiv), null, 'Must not hijack menu elements outside a run');
  bot.stop();
});

test('Viewport Bounds Clamping keeps every dropdown fully inside screen bounds across drags & resizes', () => {
  const { win } = createMockBrowser();
  win.innerWidth = 800;
  win.innerHeight = 600;
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;

  const mockPanel = {
    style: {},
    offsetWidth: 340,
    offsetHeight: 420,
    getBoundingClientRect: () => ({ width: 340, height: 420, top: 0, left: 0 }),
  };

  // 1) Dragged past right & bottom edges -> clamped so entire 340x420 panel stays inside 800x600 with 8px margin
  const cl1 = bot.state.clampPanelToViewport(mockPanel, { x: 750, y: 550, pad: 8 });
  assert.equal(cl1.x, 800 - 340 - 8, 'Right edge must stay fully inside screen bounds');
  assert.equal(cl1.y, 600 - 420 - 8, 'Bottom edge must stay fully inside screen bounds');
  assert.equal(mockPanel.style.left, `${cl1.x}px`);
  assert.equal(mockPanel.style.top, `${cl1.y}px`);
  assert.equal(mockPanel.style.maxWidth, `${800 - 16}px`);

  // 2) Dragged negative off top-left -> clamped to pad (8, 8)
  const cl2 = bot.state.clampPanelToViewport(mockPanel, { x: -90, y: -40, pad: 8 });
  assert.equal(cl2.x, 8);
  assert.equal(cl2.y, 8);
  bot.stop();
});

test('Pause menu protection never closes pause modal and no-op option fallback switches after N unchanged clicks', () => {
  const { win } = createMockBrowser();
  win.document.documentElement.dataset = {};
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;

  // 1) Pause modal without .pz-end (text-based Paused + Resume) must be protected from handleModal
  let resumeClicks = 0;
  const resumeBtn = { textContent: 'Resume', disabled: false, style: {}, click() { resumeClicks++; } };
  const pauseModal = {
    textContent: 'Paused\nResume\nSettings\nAbandon',
    classList: { contains: () => false },
    querySelector: (sel) => (sel.includes('h1') ? { textContent: 'Paused' } : null),
    querySelectorAll: () => [resumeBtn],
  };
  win.document.querySelector = (sel) => (sel === '.modal' ? pauseModal : null);
  bot.state.handleModal({ state: 'pause', player: { hp: 100, maxHp: 100 } }, 5000);
  assert.equal(bot.state.isPauseModal(pauseModal), true, 'Text-based Paused + Resume modal must be recognized as Pause menu');
  assert.equal(resumeClicks, 0, 'Bot must never click Resume on the Pause menu');

  // 2) Configurable no-op option fallback switches to next option after retrySwitchAfter unchanged clicks
  assert.equal(bot.cfg.retrySwitchAfter, 10, 'Default retrySwitchAfter must be 10');
  bot.cfg.retrySwitchAfter = 3;
  const modalBox = { textContent: 'Choose Upgrade: Option A | Option B | Option C' };
  const opts = [{ id: 'A' }, { id: 'B' }, { id: 'C' }];
  const scoreFn = (o) => (o.id === 'A' ? 300 : o.id === 'B' ? 200 : 100);
  // First 2 clicks stay on option 0 (A); 3rd unchanged click switches to option 1 (B)!
  assert.equal(bot.state.pickWithNoOpFallback(modalBox, opts, scoreFn, 'test'), 0);
  assert.equal(bot.state.pickWithNoOpFallback(modalBox, opts, scoreFn, 'test'), 0);
  assert.equal(bot.state.pickWithNoOpFallback(modalBox, opts, scoreFn, 'test'), 1, '3rd no-op click must switch to next option (B)');
  // 2 more unchanged clicks on B -> switches to C (2)
  assert.equal(bot.state.pickWithNoOpFallback(modalBox, opts, scoreFn, 'test'), 1);
  assert.equal(bot.state.pickWithNoOpFallback(modalBox, opts, scoreFn, 'test'), 2, '3rd no-op click on B must switch to C');
  // When options change to a new offer set, tracker picks top option (0)
  const newOpts = [{ id: 'X', textContent: 'New Offer X' }, { id: 'Y', textContent: 'Option Y' }, { id: 'Z', textContent: 'Option Z' }];
  assert.equal(bot.state.pickWithNoOpFallback(modalBox, newOpts, (o) => (o.id === 'X' ? 300 : 100), 'test'), 0, 'New option set must pick top option');
  // Re-rendered calm-down encounter with changing attempt counter text (and modal closing/reopening) MUST preserve no-op count and switch!
  const calmOpts = [{ textContent: 'Calm down' }, { textContent: 'Soothe' }, { textContent: 'Leave' }];
  const calmDom1 = { textContent: 'Agitated Pokémon (Attempt 1)', querySelector: () => ({ textContent: 'Agitated Pokémon' }) };
  const calmDom2 = { textContent: 'Agitated Pokémon (Attempt 2)', querySelector: () => ({ textContent: 'Agitated Pokémon' }) };
  const calmDom3 = { textContent: 'Agitated Pokémon (Attempt 3)', querySelector: () => ({ textContent: 'Agitated Pokémon' }) };
  assert.equal(bot.state.pickWithNoOpFallback(calmDom1, calmOpts, [0, 1, 2], 'calm_enc'), 0);
  assert.equal(bot.state.pickWithNoOpFallback(calmDom2, calmOpts, [0, 1, 2], 'calm_enc'), 0);
  assert.equal(bot.state.pickWithNoOpFallback(calmDom3, calmOpts, [0, 1, 2], 'calm_enc'), 1, 'Re-rendered calm-down modal with changing text must still switch to option #2');
  bot.stop();
});

test('Portal Camp circling ignores stray XP orbs, enforces leash return, and oneMegaPerZone caps Mega to 1 per zone', () => {
  const { win } = createMockBrowser();
  win.document.documentElement.dataset = {};
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;
  bot.cfg.stayAtPortal = true;
  bot.cfg.portalCampCircle = true;
  bot.cfg.portalCampLeash = 12;
  bot.cfg.campNoDmgExpand = false;
  bot.cfg.campCollectDrops = false;
  bot.cfg.autoForm = true;
  bot.cfg.formMode = 'always';
  bot.cfg.oneMegaPerZone = true;

  let megaFires = 0;
  const run = {
    mode: 'classic', opts: { ranked: false }, state: 'play', stage: 1, stageCleared: true, stageTime: 550, time: 550, camYaw: 0,
    terrain: { walkLim: 120 },
    player: { pos: { x: 8, z: 0 }, hp: 100, maxHp: 100, level: 20, moves: [] },
    enemies: { n: 1, alive: [1], x: [5], z: [0], hp: [50], maxHp: [50] },
    interactables: { list: [{ kind: 'portal', x: 0, z: 0, used: false }] },
    pickups: { n: 2, alive: [1, 1], kind: [0, 1], x: [4, -4], z: [4, -4] }, // Stray XP (0) & coins (1)
    forms: { ready: true, charges: 3, fire() { megaFires++; } },
  };
  const inp = { keys: new Set(), pressed: new Set(), stickX: 0, stickY: 0 };

  // 1) Circling at portal must stay in circle mode even with stray XP/coins nearby, and fire Mega once in Stage 1
  bot.frame(run, inp);
  assert.match(bot.state.target, /circle/i, `Portal Camp circle must not be hijacked by stray XP/coins (got "${bot.state.target}")`);
  assert.equal(megaFires, 1, 'Mega must fire once in Stage 1');

  // 2) Second Mega attempt in Stage 1 must be blocked by oneMegaPerZone
  bot.state.lastForm = 0;
  bot.frame(run, inp);
  assert.equal(megaFires, 1, 'oneMegaPerZone must block a second Mega in Stage 1');

  // 3) Advancing to Stage 2 unlocks Mega once again for the new zone
  run.stage = 2;
  bot.state.lastForm = 0;
  bot.frame(run, inp);
  assert.equal(megaFires, 2, 'oneMegaPerZone must allow Mega again in Stage 2');

  // 4) Drifting beyond leash forces a clean return toward the portal
  run.player.pos = { x: 25, z: 0 };
  bot.frame(run, inp);
  assert.match(bot.state.target, /leash/i, `Beyond leash must force clean leash return (got "${bot.state.target}")`);
  bot.stop();
});

test('Zero-hardcoding Roaming Pokémon Hunter detects, focus-locks, and intercepts roaming runners with lead pursuit', () => {
  const { win } = createMockBrowser();
  win.document.documentElement.dataset = {};
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;
  bot.cfg.hunt = true;
  bot.cfg.huntRoaming = true;

  // Dynamic roaming enemy (no Pokémon name needed — detected via fleeing/roaming flag)
  const run = {
    mode: 'classic', opts: { ranked: false }, state: 'play', stage: 1, stageCleared: false, stageTime: 120, time: 120, camYaw: 0,
    terrain: { walkLim: 120 },
    player: { pos: { x: 0, z: 0 }, hp: 100, maxHp: 100, level: 10, moves: [] },
    enemies: {
      n: 2, alive: [1, 1], x: [5, 45], z: [0, 0], vx: [0, 0], vz: [0, 12],
      hp: [20, 500], maxHp: [20, 500], roaming: [false, true], flags: [0, 0],
    },
    interactables: { list: [{ kind: 'chest', x: 6, z: 0, used: false }], chestCost: () => 0 },
    pickups: { n: 0, alive: [], kind: [], x: [], z: [] },
  };
  const inp = { keys: new Set(), pressed: new Set(), stickX: 0, stickY: 0 };

  // 1) Even with a free chest 6m away, Roaming Pokémon 45m away becomes forced Goal #1 with lockTarget + lead pursuit!
  bot.frame(run, inp);
  assert.match(bot.state.target, /Hunt Roaming/i, `Must prioritize roaming Pokémon over nearby chest (got "${bot.state.target}")`);
  assert.equal(run.lockTarget, 1, 'Must focus-lock onto the roaming Pokémon');
  assert.ok(bot.state.primaryPos.z > 0, `Lead pursuit must aim ahead along roamer +Z velocity (got z=${bot.state.primaryPos.z})`);

  // 2) Toggling huntRoaming OFF stops forced roaming chase
  bot.cfg.huntRoaming = false;
  bot.frame(run, inp);
  assert.doesNotMatch(bot.state.target, /Hunt Roaming/i, 'When huntRoaming is OFF, must not force-chase roaming Pokémon');

  // 3) PokéBonk's native valley beast structure (run.iris.beast with { i, gen, x, z, path, k, flee, gauge, done }) is detected with path prediction & zero deviation!
  bot.cfg.huntRoaming = true;
  run.enemies.roaming = [false, false];
  run.enemies.gen = [1, 7];
  run.enemies.speed = [5, 0];
  run.enemies.vx = [0, 0];
  run.enemies.vz = [0, 0];
  run.enemies.dmg = [10, 0];
  run.enemies.flags = [0, 64]; // G.Treasure
  let interactCalls = 0;
  run.interactables.nearest = run.interactables.list[0];
  run.interactables.interact = () => { interactCalls++; };
  run.iris = { beast: { kind: 0, i: 1, gen: 7, x: 45, z: 0, path: [[45, 0], [50, 20]], k: 1, flee: 0, gauge: 0, need: 225, done: false } };
  bot.frame(run, inp);
  assert.match(bot.state.target, /Hunt Roaming/i, `Must detect nested valley beast run.iris.beast (got "${bot.state.target}")`);
  assert.equal(run.lockTarget, 1, 'Must focus-lock onto valley beast enemy index');
  assert.equal(bot.state.subTarget, '', 'Must allow zero sidegoal/deviation during roaming chase');
  assert.ok(bot.state.primaryPos.z > 2, `Path lookahead must predict ahead along beast trail (got z=${bot.state.primaryPos.z})`);
  assert.equal(interactCalls, 0, 'Must not stop to interact with nearby chests/NPCs mid-chase');
  // Once done=true, stops hunting immediately
  run.iris.beast.done = true;
  bot.frame(run, inp);
  assert.doesNotMatch(bot.state.target, /Hunt Roaming/i, 'Must stop hunting valley beast once done=true');

  // 4) Wild/Shiny capture ('roaming' state) also uses predictive intercept, zero sidegoals, and suppresses mid-chase interact!
  bot.cfg.getMons = true;
  run.enemies.vx = [0, 0];
  run.enemies.vz = [0, 14];
  run.enemies.flags = [0, 0];
  run.capture = { state: 'roaming', index: 1 };
  interactCalls = 0;
  bot.frame(run, inp);
  assert.match(bot.state.target, /Catch Pokémon: weaken/i, `Capture roaming must force weaken target (got "${bot.state.target}")`);
  assert.equal(bot.state.subTarget, '', 'Capture chase must allow zero sidegoal/deviation');
  assert.ok(bot.state.primaryPos.z > 2, `Capture chase must lead ahead along fleeing target velocity (got z=${bot.state.primaryPos.z})`);
  assert.equal(interactCalls, 0, 'Must not stop to interact with nearby chests/NPCs during capture chase');
  bot.stop();
});

test('Meowth Shop supports Buy All and auto-Restock with configurable cap & gold floor', () => {
  const { win } = createMockBrowser();
  win.document.documentElement.dataset = {};
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;
  bot.cfg.shopBuyAll = true;
  bot.cfg.shopRestock = true;
  bot.cfg.shopMaxRestocks = 2;

  let buyAllClicks = 0, restockClicks = 0;
  let shelfFilled = true;
  const run = { state: 'modal', stage: 2, gold: 1000, player: { hp: 100, maxHp: 100, level: 15 } };
  bot.state.run = run;

  const mkPrice = () => ({ closest: () => card1 });
  const card1 = {
    textContent: 'Leftovers ₽200', disabled: false, style: {}, classList: { contains: () => false },
    querySelector: (s) => (s === '.price' ? { textContent: '₽200' } : null),
    click() {},
  };
  const buyAllBtn = {
    textContent: 'Buy all ₽350', disabled: false, style: {}, classList: { contains: () => false },
    querySelector: () => null,
    click() { buyAllClicks++; run.gold -= 350; shelfFilled = false; },
  };
  const restockBtn = {
    textContent: 'Restock ₽100', disabled: false, style: {}, classList: { contains: () => false },
    querySelector: () => null,
    click() { restockClicks++; run.gold -= 100; shelfFilled = true; },
  };
  const shopModal = {
    textContent: 'Meowth Shop',
    classList: { contains: () => false },
    querySelector: (sel) => {
      if (sel === '.price') return { textContent: '₽200' };
      if (sel.includes('buy-all')) return buyAllBtn;
      if (sel.includes('restock')) return restockBtn;
      return null;
    },
    querySelectorAll: (sel) => {
      if (sel === '.price.ok') return shelfFilled ? [mkPrice()] : [];
      if (sel.includes('button')) return [buyAllBtn, restockBtn];
      return [];
    },
  };
  win.document.querySelector = (sel) => (sel === '.modal' ? shopModal : null);
  bot.state.modalEl = shopModal;
  bot.state.modalSeen = 1000;
  bot.state.modalOurs = true;
  bot.state.modalStep = 0;
  bot.state.interact = { kind: 'shop', at: 1000, acted: false };

  // 1) First pass clicks Buy All
  bot.state.handleModal(run, 3000);
  assert.equal(buyAllClicks, 1, 'Must click Buy All when shopBuyAll is ON');

  // 2) Shelf now empty with 650 gold left -> clicks Restock #1
  bot.state.handleModal(run, 4200);
  assert.equal(restockClicks, 1, 'Must click Restock #1 when shopRestock is ON and gold remains');

  // 3) Shelf refilled -> clicks Buy All again
  bot.state.handleModal(run, 5400);
  assert.equal(buyAllClicks, 2, 'Must click Buy All again after Restock');
  bot.stop();
});

test('Clicking map / markers overrides Goal #1 until target is completed, then resumes natural goal', () => {
  const { win } = createMockBrowser();
  win.document.documentElement.dataset = {};
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;

  const billObj = { kind: 'bill', x: 50, z: -30, used: false };
  const chestObj = { kind: 'chest', x: 8, z: 0, used: false };
  const run = {
    mode: 'classic', opts: { ranked: false }, state: 'play', stage: 1, stageCleared: false, stageTime: 100, time: 100, camYaw: 0,
    terrain: { walkLim: 100 },
    player: { pos: { x: 0, z: 0 }, hp: 100, maxHp: 100, level: 10, moves: [] },
    enemies: { n: 0, alive: [], x: [], z: [], hp: [], maxHp: [] },
    interactables: { list: [billObj, chestObj], chestCost: () => 0 },
    pickups: { n: 0, alive: [], kind: [], x: [], z: [] },
  };
  const inp = { keys: new Set(), pressed: new Set(), stickX: 0, stickY: 0 };
  bot.frame(run, inp);

  // 1) Clicking near Bill on map snaps to Bill and overrides Goal #1 (over the 8m chest!)
  const mg = bot.state.setManualGoalFromWorld(52, -28, 18);
  assert.ok(mg && mg.iaRef === billObj, 'Must snap clicked map coordinates to Bill interactable');
  bot.frame(run, inp);
  assert.match(bot.state.target, /📍.*Bill/i, `Manual goal must override Goal #1 (got "${bot.state.target}")`);

  // 2) Once Bill is used, manualGoal auto-clears and bot resumes natural Goal #1 (Chest)!
  billObj.used = true;
  bot.frame(run, inp);
  assert.equal(bot.state.manualGoal, null, 'Used interactable must auto-clear manualGoal');
  assert.doesNotMatch(bot.state.target, /📍/, 'Bot must return to natural goal once manual goal is done');

  // 3) Pure coordinate waypoint overrides Goal #1 and clears upon arrival
  bot.state.setManualGoalFromWorld(-60, 40, 10);
  bot.frame(run, inp);
  assert.match(bot.state.target, /📍 Waypoint/i);
  run.player.pos = { x: -59, z: 39 };
  bot.frame(run, inp);
  assert.equal(bot.state.manualGoal, null, 'Waypoint must auto-clear on arrival (<3.5m)');

  // 4) Native in-game minimap pin (run.mapPin or o.pinned) automatically overrides Goal #1 and clears when unpinned/used!
  const shopObj = { kind: 'shop', x: -40, z: -20, used: false, pinned: true };
  run.interactables.list.push(shopObj);
  bot.frame(run, inp);
  assert.match(bot.state.target, /📍.*Shop|📍.*Meowth/i, `Native pinned interactable must override Goal #1 (got "${bot.state.target}")`);
  shopObj.used = true;
  shopObj.pinned = false;
  bot.frame(run, inp);
  assert.equal(bot.state.manualGoal, null, 'Used/unpinned native marker must auto-clear manualGoal');

  run.mapPin = { x: 35, z: 45, label: 'Nav Pin', active: true };
  bot.frame(run, inp);
  assert.match(bot.state.target, /📍.*Nav Pin/i, `Native run.mapPin must override Goal #1 (got "${bot.state.target}")`);
  // Reaching the native pin automatically removes/clears run.mapPin too!
  run.player.pos = { x: 34, z: 44 };
  bot.frame(run, inp);
  assert.equal(run.mapPin, null, 'Reaching native pin must remove run.mapPin automatically');
  assert.equal(bot.state.manualGoal, null, 'Reaching native pin must clear manualGoal');

  // 4b) PokéBonk's native run.ui.marks array (up to 3 highlighted map pins) overrides Goal #1 and clears ONLY the highlight on arrival!
  run.player.pos = { x: 0, z: 0 };
  const altarObj = { kind: 'altar', x: -50, z: 40, used: false };
  run.interactables.list.push(altarObj);
  run.ui = { marks: [{ x: -50, z: 40, kind: 'altar' }] };
  bot.frame(run, inp);
  assert.match(bot.state.target, /📍.*Altar/i, `Native run.ui.marks must override Goal #1 (got "${bot.state.target}")`);
  assert.equal(bot.state.manualGoal?.iaRef, altarObj, 'Native run.ui.marks must snap to matching interactable');
  // Once completed, the highlight mark is spliced from run.ui.marks while altarObj stays in interactables.list!
  altarObj.used = true;
  bot.frame(run, inp);
  assert.equal(run.ui.marks.length, 0, 'Completing pinned target must remove its highlight from run.ui.marks');
  assert.ok(run.interactables.list.includes(altarObj), 'Map object itself must remain in interactables.list');
  assert.equal(bot.state.manualGoal, null, 'Completing run.ui.marks target must clear manualGoal');

  // 4c) Semitransparent / finished map objects (alpha < 0.85 OR Rhydon when bossSpawned=true) must be ignored!
  const fadedNpc = { kind: 'npc_event', x: 22, z: -18, used: false, alpha: 0.4, pinned: true };
  const awakeRhydon = { kind: 'rhydon', x: 18, z: 12, used: false };
  run.bossSpawned = true;
  run.interactables.list.push(fadedNpc, awakeRhydon);
  run.ui.marks = [{ x: 18, z: 12, kind: 'rhydon' }];
  bot.frame(run, inp);
  assert.equal(bot.state.manualGoal, null, 'Semitransparent object and already-awake Rhydon (bossSpawned=true) must be ignored');
  assert.doesNotMatch(bot.state.target, /rhydon/i, `Already-awake Rhydon must never be targeted (got "${bot.state.target}")`);
  run.bossSpawned = false;
  run.ui.marks = [];

  // 5) Toggling mapClickGoal OFF disables setting manual goals & native pin overrides
  bot.cfg.mapClickGoal = false;
  run.mapPin = { x: 35, z: 45, label: 'Nav Pin', active: true };
  bot.frame(run, inp);
  assert.doesNotMatch(bot.state.target, /📍/, 'mapClickGoal=false must ignore native pins');
  assert.equal(bot.state.setManualGoalFromWorld(10, 10, 10), null, 'mapClickGoal=false must block manual goal overrides');
  bot.stop();
});

test('Generic future-proof rarity detector compares options in unknown multi-option dialogues cleanly', () => {
  const { win } = createMockBrowser();
  win.document.documentElement.dataset = {};
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;

  const mkOpt = ({ text = '', cls = 'opt', dataset = {}, borderColor = '', rc = '' }) => ({
    textContent: text, className: cls, dataset, disabled: false, offsetParent: {},
    style: { borderColor, opacity: '', getPropertyValue: (k) => (k === '--rc' ? rc : '') },
    classList: { contains: (c) => cls.split(/\s+/).includes(c) },
    getAttribute: (k) => (k === 'data-rarity' ? dataset.rarity ?? null : null),
    querySelector: () => null,
    clicked: 0,
    click() { this.clicked++; },
  });

  // 1) Unit checks on detectOptionRarity across text, data-rarity, color, stars, and Rare Candy guard
  assert.equal(bot.state.detectOptionRarity(mkOpt({ text: 'Common Blessing' })), 1);
  assert.equal(bot.state.detectOptionRarity(mkOpt({ text: 'Epic Relic' })), 4);
  assert.equal(bot.state.detectOptionRarity(mkOpt({ text: 'Legendary Boon' })), 5);
  assert.equal(bot.state.detectOptionRarity(mkOpt({ text: 'Mythic Gift' })), 6);
  assert.equal(bot.state.detectOptionRarity(mkOpt({ text: 'Mystery Box', dataset: { rarity: '3' } })), 4);
  assert.equal(bot.state.detectOptionRarity(mkOpt({ text: 'Golden Aura', borderColor: '#ffd23a' })), 5);
  assert.equal(bot.state.detectOptionRarity(mkOpt({ text: 'Star Boon ★★★★' })), 4);
  assert.equal(bot.state.detectOptionRarity(mkOpt({ text: 'Rare Candy +1 Level' })), 0, 'Rare Candy item name must not falsely score as Rare');

  // 2) Unknown future dialogue with plain .opt buttons -> picks Legendary over Common & ignores Leave button!
  const optCommon = mkOpt({ text: 'Common: +5% Move Speed' });
  const optLegend = mkOpt({ text: 'Legendary: +25% Move Speed', borderColor: '#ffd23a' });
  const optRare = mkOpt({ text: 'Rare: +12% Move Speed' });
  const optLeave = mkOpt({ text: 'Leave', cls: 'btn ghost' });
  const futureModal = {
    textContent: 'Mysterious Shrine Choose your reward',
    classList: { contains: () => false },
    querySelector: (sel) => (/h1, h2/.test(sel) ? { textContent: 'Mysterious Shrine' } : null),
    querySelectorAll: (sel) => (sel.includes('button.opt') ? [optCommon, optLegend, optRare, optLeave] : []),
  };
  win.document.querySelector = (sel) => (sel === '.modal' ? futureModal : null);
  const run = { state: 'modal', stage: 2, gold: 100, player: { hp: 100, maxHp: 100, level: 12, moves: [] } };
  bot.state.handleModal(run, 1000);
  bot.state.handleModal(run, 4000);
  assert.equal(optLegend.clicked, 1, 'Unknown multi-option dialogue must pick the highest-rarity (Legendary) option');
  assert.equal(optCommon.clicked, 0, 'Must not pick Common option over Legendary');
  assert.equal(optLeave.clicked, 0, 'Must not click Leave exit button');
  bot.stop();
});

test('Permanent goal notification stays pinned at the oldest/top disappear-first slot and displays all active goals', () => {
  const { win } = createMockBrowser();
  win.document.documentElement.dataset = {};
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;

  bot.cfg.notifEnabled = true;
  bot.cfg.notifMax = 2;
  bot.cfg.notifGoalPermanent = true;
  bot.state.run = { state: 'play', stage: 1, player: { pos: { x: 0, z: 0 } }, ui: { marks: [{ x: 10, z: 0 }, { x: 20, z: 0 }] } };
  bot.state.lastFrame = win.performance.now();
  bot.state.target = 'portal';
  bot.state.primaryPos = { x: 30, z: 0 };
  bot.state.subTarget = 'freechest';
  bot.state.subPos = { x: 12, z: 0 };
  bot.state.nextTarget = 'bill';
  bot.state.nextPos = { x: 45, z: 0 };

  const gEl = bot.state.updateGoalNotif();
  assert.ok(gEl && gEl.id === 'pb-notif-goal', 'Permanent goal notification element must be created');
  assert.match(gEl.innerHTML, /Portal.*30m/i, 'Must show Goal #1 and distance');
  assert.match(gEl.innerHTML, /2nd.*Great Ball|2nd.*freechest/i, 'Must show Goal #2');
  assert.match(gEl.innerHTML, /Next.*Bill/i, 'Must show Next goal');
  assert.match(gEl.innerHTML, /\+1 more queued/i, 'Must show queued map pins');

  // Push 3 decision notifications (> notifMax=2) -> permanent goal card must remain lastChild (disappear-first slot) and never be evicted!
  bot.state.notifyDecision({ cat: 'Pick', title: 'Alert 1', sub: 'a' });
  bot.state.notifyDecision({ cat: 'Pick', title: 'Alert 2', sub: 'b' });
  bot.state.notifyDecision({ cat: 'Pick', title: 'Alert 3', sub: 'c' });
  const listEl = bot.state.notifListEl;
  const wrapEl = win.document.getElementById('pb-notifs');
  assert.ok(listEl && wrapEl, '#pb-notifs and .pbn-list must exist');
  assert.ok(wrapEl.children.includes(gEl) && !listEl.children.includes(gEl), 'Permanent goal notification must be mounted in #pb-notifs above .pbn-list');
  assert.equal(bot.state.activeNotifs.length, 2, 'Permanent goal card must not count toward notifMax');

  // Outside a run (Main Menu / stale frame), permanent goal card hides automatically even when toggle is ON
  bot.state.lastFrame = 0;
  assert.equal(bot.state.updateGoalNotif(), null, 'Permanent goal notification must hide when not in a run');

  // Disabling toggle removes permanent goal card
  bot.state.lastFrame = win.performance.now();
  bot.cfg.notifGoalPermanent = false;
  assert.equal(bot.state.updateGoalNotif(), null, 'Turning off notifGoalPermanent must remove goal notification');
  bot.stop();
});

test('Max Rhydon toggle stays on Rhydon until all 3 roars are maxed, then releases cleanly', () => {
  const { win } = createMockBrowser();
  win.document.documentElement.dataset = {};
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;
  bot.cfg.risky = true;
  bot.cfg.maxRhydon = true;

  let tNow = 10000;
  win.performance.now = () => tNow;
  const rhydonObj = { kind: 'rhydon', x: 1, z: 0, used: false };
  const chestObj = { kind: 'freechest', x: 8, z: 0, used: false };
  const run = {
    mode: 'classic', opts: { ranked: false }, state: 'play', stage: 1, stageCleared: false, stageTime: 60, time: 60, camYaw: 0,
    bossSpawned: false, roars: 0,
    terrain: { walkLim: 100 },
    player: { pos: { x: 0, z: 0 }, hp: 100, maxHp: 100, level: 10, moves: [] },
    enemies: { n: 0, alive: [], x: [], z: [], hp: [], maxHp: [] },
    interactables: {
      list: [rhydonObj, chestObj],
      nearest: rhydonObj,
      chestCost: () => 0,
      interact(o) {
        if (o === rhydonObj && run.roars < 3) {
          run.roars++;
          if (run.roars >= 3) rhydonObj.used = true;
        }
      },
    },
    pickups: { n: 0, alive: [], kind: [], x: [], z: [] },
  };
  const inp = { keys: new Set(), pressed: new Set(), stickX: 0, stickY: 0 };

  // Roar #1
  bot.frame(run, inp);
  assert.equal(run.roars, 1, 'First interact must trigger roar #1');
  assert.equal(bot.state.rhydonMaxRef, rhydonObj, 'Must lock onto Rhydon to finish maxing roars');

  // Roar #2 (after 450ms -> still stays on Rhydon, does not leave for chest!)
  tNow += 450;
  bot.frame(run, inp);
  assert.equal(run.roars, 2, 'Second interact must trigger roar #2');
  assert.match(bot.state.target, /Rhydon/i, `Must stay on Rhydon while maxing (got "${bot.state.target}")`);

  // Roar #3 -> maxes out and releases!
  tNow += 450;
  bot.frame(run, inp);
  assert.equal(run.roars, 3, 'Third interact must trigger roar #3 (maxed)');
  assert.equal(bot.state.rhydonMaxRef, null, 'Must release rhydonMaxRef once all 3 roars are maxed');

  // Next frame moves on to chest
  tNow += 450;
  bot.frame(run, inp);
  assert.doesNotMatch(bot.state.target, /Rhydon/i, 'Must move on to next objective after Rhydon is maxed');
  bot.stop();
});

test('Style section applies Classic, PokéBonk In-Game, Midnight, Bright themes, accents, opacity & compact mode', () => {
  const { win } = createMockBrowser();
  win.document.documentElement.dataset = {};
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;

  // 1) PokéBonk In-Game style + Gold accent + Compact mode
  bot.cfg.uiTheme = 'game';
  bot.cfg.uiAccent = 'gold';
  bot.cfg.uiOpacity = 85;
  bot.cfg.uiCompact = true;
  bot.state.applyUiTheme();
  const st = win.document.getElementById('pb-theme-style');
  assert.ok(st, '#pb-theme-style must be injected');
  assert.equal(win.document.documentElement.dataset.pbTheme, 'game');
  assert.equal(win.document.documentElement.dataset.pbAccent, 'gold');
  assert.equal(win.document.documentElement.dataset.pbCompact, '1');
  assert.match(st.textContent, /var\(--font-title|var\(--paper/i, 'Game theme must use PokéBonk native CSS variables (--paper/--font-title)');
  assert.match(st.textContent, /#f2b705/i, 'Gold accent must be applied');
  assert.match(st.textContent, /85%/, 'Panel opacity must be applied');

  // 2) Bright / Light mode + Violet accent + custom Primary surface (forest)
  bot.cfg.uiTheme = 'bright';
  bot.cfg.uiPrimary = 'forest';
  bot.cfg.uiAccent = 'violet';
  bot.cfg.uiCompact = false;
  bot.state.applyUiTheme();
  assert.equal(win.document.documentElement.dataset.pbTheme, 'bright');
  assert.equal(win.document.documentElement.dataset.pbPrimary, 'forest');
  assert.match(st.textContent, /rgba\(14,31,24/i, 'Primary color override must apply Viridian Forest surface');
  assert.match(st.textContent, /#a371f7/i, 'Violet accent must be applied');
  bot.stop();
});

test('In-run Google-Maps compass, look-in-walking-direction camera tracking, and in-game zoom work cleanly', () => {
  const { win } = createMockBrowser();
  win.document.documentElement.dataset = {};
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;

  const run = {
    mode: 'classic', opts: { ranked: false }, state: 'play', stage: 1, stageCleared: false, stageTime: 60, time: 60,
    camYaw: 0, camPitch: 0.45, camDist: 9,
    meta: { profile: { settings: { camDist: 9 } } },
    terrain: { walkLim: 100 },
    player: { pos: { x: 0, z: 0 }, vel: { x: 8, y: 0, z: 0 }, hp: 100, maxHp: 100, level: 10, grounded: true, moves: [] },
    enemies: { n: 0, alive: [], x: [], z: [], hp: [], maxHp: [] },
    interactables: { list: [{ kind: 'freechest', x: 30, z: 0, used: false }], chestCost: () => 0 },
    pickups: { n: 0, alive: [], kind: [], x: [], z: [] },
  };
  const inp = { keys: new Set(), pressed: new Set(), stickX: 0, stickY: 0 };

  // 1) Look in walking direction (+X -> target camYaw = -PI/2)
  bot.cfg.camFollowWalk = true;
  bot.frame(run, inp);
  assert.ok(run.camYaw < -0.02, `camFollowWalk must smoothly rotate camYaw toward walking direction +X (-PI/2), got ${run.camYaw}`);

  // 2) Compass is visible during active run and hidden when not in a run
  bot.state.updateCompassUi();
  const compEl = win.document.getElementById('pb-compass');
  assert.ok(compEl, '#pb-compass must exist');
  assert.equal(compEl.style.display, 'flex', 'Compass must be visible during an active run');

  // 3) In-game zoom clamps cleanly between 4 and 26 and syncs profile settings
  assert.equal(bot.state.applyCamZoom(3), true);
  assert.equal(run.camDist, 12);
  assert.equal(run.meta.profile.settings.camDist, 12);
  bot.state.applyCamZoom(100);
  assert.equal(run.camDist, 26, 'camDist must clamp at max 26');
  bot.state.applyCamZoom(-100);
  assert.equal(run.camDist, 4, 'camDist must clamp at min 4');

  // Outside a run -> compass hides automatically
  bot.state.lastFrame = 0;
  bot.state.updateCompassUi();
  assert.equal(compEl.style.display, 'none', 'Compass must hide outside an active run');
  bot.stop();
});

test('Relic/card modal (.rl-wrap) switches away from unresponsive card #1 after N tries and confirms selected cards', () => {
  const { win } = createMockBrowser();
  win.document.documentElement.dataset = {};
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;
  bot.cfg.retrySwitchAfter = 3;

  const mkRl = (name, cls) => {
    const o = {
      textContent: name, className: cls, disabled: false, style: {},
      getAttribute: () => null,
      querySelector: () => null,
      clicks: 0,
      click() { this.clicks++; },
    };
    o.classList = { contains: (c) => o.className.split(/\s+/).includes(c) };
    return o;
  };
  const cardA = mkRl('Stubborn Relic A', 'rl-card r3');
  const cardB = mkRl('Working Relic B', 'rl-card r2');
  let confirmClicks = 0;
  const confirmBtn = { textContent: 'Take', className: 'btn green', disabled: false, click() { confirmClicks++; } };
  const rlWrap = {
    offsetParent: {},
    querySelector: (sel) => (sel.includes('btn.green') ? confirmBtn : null),
    querySelectorAll: (sel) => (sel.includes('rl-swap') && !sel.includes(':not(.rl-swap)') ? [] : (sel.includes('rl-card') ? [cardA, cardB] : [])),
  };
  win.document.querySelector = (sel) => (sel === '.rl-wrap' ? rlWrap : null);
  const run = { state: 'modal', stage: 2, player: { hp: 100, maxHp: 100, level: 10 } };

  // Settle + 3 no-op clicks on cardA -> 3rd attempt switches cleanly to cardB!
  bot.state.handleModal(run, 1000);
  bot.state.handleModal(run, 2000);
  bot.state.handleModal(run, 3000);
  bot.state.handleModal(run, 4000);
  assert.equal(cardA.clicks, 2, 'Must stop clicking unresponsive cardA after retrySwitchAfter');
  assert.equal(cardB.clicks, 1, 'Must switch to cardB instead of looping on cardA forever');

  // When a card is already selected (.selected), clicks green confirm button instead of re-clicking the card
  cardB.className = 'rl-card r2 selected';
  bot.state.handleModal(run, 5000);
  assert.equal(confirmClicks, 1, 'Must click confirm button when a relic card is already selected');
  bot.stop();
});

test('Golden Meowth, Dojo Race/Abra/Untouched, Farfetchd flanking, Suicune relays & native Fog-of-War sync work cleanly', () => {
  const { win } = createMockBrowser();
  win.document.documentElement.dataset = {};
  const ctx = createContext(win);
  new Script(botSrc, { filename: 'pokebonk-bot.js' }).runInContext(ctx);
  const bot = win.__pbBot;

  const terrain = { walkLim: 100 };
  const fogBits = new Uint8Array(100);
  fogBits.fill(1); // Entire native map revealed
  const exploredMap = new Map([[terrain, { world: 200, n: 10, bits: fogBits }]]);

  const run = {
    mode: 'classic', opts: { ranked: false }, state: 'play', stage: 1, stageCleared: false, stageTime: 80, time: 80, camYaw: 0,
    terrain,
    ui: { explored: exploredMap },
    player: { pos: { x: 0, z: 0 }, hp: 100, maxHp: 100, level: 12, moves: [] },
    enemies: { n: 2, alive: [1, 1], dying: [0, 0], flags: [0, 0], gen: [1, 5], x: [35, 25], z: [0, 0], vx: [0, 0], vz: [0, 0], hp: [100, 100], maxHp: [100, 100] },
    interactables: { list: [], chestCost: () => 0 },
    pickups: { n: 0, alive: [], kind: [], x: [], z: [] },
    events: { meowth: 0 },
  };
  const inp = { keys: new Set(), pressed: new Set(), stickX: 0, stickY: 0 };

  // 1) Golden Meowth + Native Fog-of-War sync
  bot.frame(run, inp);
  assert.match(bot.state.target, /Hunt Golden Meowth/i, `Must chase Golden Meowth (got "${bot.state.target}")`);
  assert.equal(bot.state.exploredCells.size, 25, 'Native run.ui.explored bitgrid must sync all 25 sectors');

  // 2) Dojo Race checkpoint
  run.events = { meowth: -1 };
  run.dojo = { key: 'race', done: false, n: 0, marks: [{ x: -40, z: 25 }] };
  bot.frame(run, inp);
  assert.match(bot.state.target, /Dojo Race #1/i, `Must sprint to Dojo Race checkpoint (got "${bot.state.target}")`);

  // 3) Dojo Abra + Untouched challenge disables full-HP hazard ignore
  run.dojo = { active: { kind: 'untouched' } };
  bot.frame(run, inp);
  assert.equal(bot.state.info?.atFullHp, undefined); // verified via fullHpSince reset:
  assert.equal(bot.state.fullHpSince, 0, 'Untouched challenge must disable full-HP hazard ignore/relaxation');

  // 4) Farfetch'd behind-the-back flanking (bird at x=25 facing -X toward player at x=0 -> flank to x > 25 behind it!)
  run.dojo = null;
  run.encina = { bird: { i: 1, gen: 5, tx: 10, tz: 0, bolt: 0, caught: 0, cd: 0 } };
  bot.frame(run, inp);
  assert.match(bot.state.target, /Hunt Roaming/i);
  assert.ok(bot.state.primaryPos.x > 25, `Must swing behind Farfetch'd back (expected x > 25, got ${bot.state.primaryPos.x})`);
  run.encina = null;

  // 5) Suicune Sanctuary radio relays
  run.boss = { alive: true, bossIndex: 0 };
  run.sanctuary = { relays: [{ x: 12, z: 12, on: true }] };
  bot.frame(run, inp);
  assert.match(bot.state.target, /Boss Gimmick: Cut Relay/i, `Must target active Suicune radio relay (got "${bot.state.target}")`);
  bot.stop();
});

console.log(`\nPassed ${passed} smoke test(s).`);
