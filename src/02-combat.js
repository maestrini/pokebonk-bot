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
  const SECONDARY_ONLY_PICKUPS = new Set(['xp', 'coin', 'bomb', 'repel']); // Minor ambient pickups: never Goal #1 (only scooped as Goal #2 secondary targets)

  // Final boss stage (game logic: Stage 4 is Sanctuary; on maps without a Sanctuary, Stage 3 is the final battle)
  // 0.10.51 compatibility: endless/relay changed from booleans to config objects; normalize with !!.
  //   Old versions: run.endless = true / null; new versions: {...config} / null. Both evaluate truthy.
  //   Note: relay is classic multi-zone progression (needs boss kills) and must not be excluded as endless — only true endless (tower/expedition/endless.run) skips bosses.
  const isEndless = (run) => !!(run.endless && (typeof run.endless !== 'object' || run.endless.run)) && !(run.relay && run.relay.active);
  const isFinal = (run) => !isEndless(run) && !run.tower && !run.expedition && (run.sanctuary || run.stage >= 4 || (run.stage >= 3 && !run.biome?.sanctuary));
  const isSanctuary = (run) => !!(run && !run.tower && !run.expedition && (run.sanctuary || (run.stage >= 4 && !isEndless(run))));
  // Strict Overtime detection: a bare/inert config object (e.g. run.overtime = {}) must NOT count as "already in Overtime",
  // otherwise the bot would skip entering Overtime in the Sanctuary and go straight to Portal Camp.
  const otFlag = (v) => v === true || (typeof v === 'number' && v > 0)
    || (!!v && typeof v === 'object' && !!(v.active || v.on || v.started || v.running || v.inOvertime || v.time > 0 || v.elapsed > 0 || v.t > 0));
  const isInOvertime = (run) => !!(run && (state.overtimeStarted || otFlag(run.overtime) || otFlag(run.inOvertime) || otFlag(run.sanctuaryOvertime) || (typeof run.overtimeTime === 'number' && run.overtimeTime > 0)));
  const isSpeedrun = () => cfg.goalMode === 'speedrun' || cfg.autoPlan === 'speedrun';
  const speedrunDelayKey = () => {
    const m = String(state.actualRunMap || cfg.leagueTarget?.map || 'any').toLowerCase().replace(/[^a-z0-9]/g, '') || 'any';
    const rawD = String(state.actualRunDiff || cfg.leagueTarget?.diff || state.autoPlanTarget?.diff || (cfg.speedrunDiff && !/^(?:auto|current)$/i.test(cfg.speedrunDiff) ? cfg.speedrunDiff : '') || 'normal').toLowerCase();
    const d = /nightmare/i.test(rawD) ? 'nightmare' : /hard/i.test(rawD) ? 'hard' : 'normal';
    return `${m}|${d}`;
  };
  const getSpeedrunBossWaitSec = (run = null) => {
    const mode = cfg.speedrunWaitMode ?? 'auto';
    if (mode !== 'auto' && Number.isFinite(Number(mode))) {
      const fixed = Math.max(0, Math.min(360, Number(mode)));
      const st = run?.stage || 1;
      if (cfg.speedrunInstantS23 && st >= 2) return 0;
      const mult = st <= 1 ? 1 : (st === 2 ? 0.65 : 0.5);
      return Math.round(fixed * mult);
    }
    const mapObj = cfg.speedrunDelays && typeof cfg.speedrunDelays === 'object' ? cfg.speedrunDelays : null;
    const k = speedrunDelayKey();
    const hasOverride = !!(mapObj && Object.prototype.hasOwnProperty.call(mapObj, k) && Number.isFinite(Number(mapObj[k])));
    const base = hasOverride ? Number(mapObj[k]) : Number(cfg.leagueTarget?.speedrunWaitSec ?? 0);
    const maxCap = Number(cfg.leagueTarget?.speedrunMaxWaitSec);
    // Respect adaptive death-backoff overrides up to 360s (don't clamp them back down to tight target maxWaitSec!)
    const cap = hasOverride ? 360 : (Number.isFinite(maxCap) && maxCap >= 0 ? Math.min(360, maxCap) : 360);
    const clamped = Number.isFinite(base) ? Math.max(0, Math.min(cap, base)) : 0;
    // Stage 1 starts at Lv 1 so it gets the full suggested wait; Stage 2/3 are already leveled up so they summon faster
    const st = run?.stage || 1;
    if (cfg.speedrunInstantS23 && st >= 2) return 0;
    const mult = st <= 1 ? 1 : (st === 2 ? 0.65 : 0.5);
    return Math.round(clamped * mult);
  };
  state.getSpeedrunBossWaitSec = getSpeedrunBossWaitSec;
  const wantsPortalCamp = (run) => !isSpeedrun() && !!(cfg.stayAtPortal || (cfg.sanctuaryStayAtPortal && isSanctuary(run)));
  const needStartOvertime = (run) => !isSpeedrun() && !!(cfg.enterOvertime && isSanctuary(run) && !isInOvertime(run)); // Must enter Sanctuary portal first to start Overtime before Portal Camping
  const bossStartSec = (run = null) => { if (isSpeedrun()) return getSpeedrunBossWaitSec(run); const m = Number.isFinite(+cfg.bossAtMin) ? +cfg.bossAtMin : 4; return m >= 10 ? 0 : Math.max(0, 600 - m * 60); };
  const bossTime = (run) => !isEndless(run) && !run.tower && !run.expedition && ((run.stageTime || 0) >= bossStartSec(run) || isFinal(run)); // Configurable boss summon timing; final stage summons immediately.

  // Whether fusion is ready: at least two standalone moves (non-fusion, unlinked, not random/weather) at level 8+ (Bill's Machine requirement)
  const moveSig = (run) => (run.player?.moves || []).map((m) => m ? (m.def?.id ?? '?') + ':' + (m.level || 0) : '-').join(','); // Move lineup fingerprint
  // Whether ally team is full (game: cap = meta team slots + ticket item; catching when full triggers a "replace ally" modal)
  const teamFull = (run) => { const al = run.allies; try { return !!al && typeof al.cap === 'number' && al.cap > 0 && (al.team?.length ?? 0) >= al.cap; } catch { return false; } };
  const isDownedAlphaShiny = (al, en) => {
    if (!al) return false;
    if (al.shiny || al.isShiny || al.downShiny || al.down?.shiny || al.down?.isShiny) return true;
    if (typeof al.down === 'number' && al.down >= 0 && en?.flags && ((en.flags[al.down] || 0) & 2048)) return true;
    return false;
  };
  const canRecruitAlpha = (run, al, en) => {
    if (!al) return false;
    if (!teamFull(run)) return true;
    if (!cfg.replaceShinyAlly || !isDownedAlphaShiny(al, en)) return false;
    const team = al.team || [];
    return !team.length || team.some((a) => !(a?.shiny || a?.isShiny));
  };
  function fuseReady(run) {
    return getFusionPlan(run).canFuseNow;
  }
  // Comprehensive fusion & configurable urgency analyzer (used by combat/exploration, level-up card scoring, and Live Build Guide)
  function getFusionPlan(run) {
    const empty = { slots: 5, moves: [], standalone: [], ready: [], under8: [], fused: [], maxAttacks: false, allMaxed: false, rushBillNow: false, fuseActive: false, curveMode: 'linear', rushMode: 'allMaxed', canFuseNow: false, needsLeveling: false, billOnMap: null, billCooling: false, billUsedHere: false, billCdMs: 10000, urgency: 0, timerUrgency: 0, timeLeft: 600, topPairSlots: new Set() };
    const pl = run?.player;
    if (!pl) return empty;
    const now = performance.now();
    const curSig = moveSig(run);
    // If move lineup or levels changed since our last Bill attempt, clear stale skip/cooldown state so we retry immediately
    if (state.billVisitedSig && state.billVisitedSig !== curSig) {
      state.billVisitedSig = curSig;
      if (state.billSkipSig && state.billSkipSig !== curSig) { state.billSkipSig = null; state.billSkipReason = null; }
      for (const o of run.interactables?.list || []) if (o.kind === 'bill') state.visited.delete(o);
    }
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
    const allMaxed = maxAttacks && ready.length >= 2 && under8.length === 0;
    const curveMode = cfg.fuseUrgency || (cfg.fuseBeforeLeave === false ? 'off' : 'linear');
    const rushMode = cfg.billRushMode ?? 'allMaxed';
    const rushBillNow = rushMode === 'anyReady' ? ready.length >= 2
      : rushMode === 'fullSlots' ? (maxAttacks && ready.length >= 2)
      : rushMode === 'allMaxed' ? allMaxed
      : false;
    const fuseActive = curveMode !== 'off' || rushBillNow;
    const timedZone = !isEndless(run) && !run.tower && !run.expedition;
    const timeLeft = timedZone ? Math.max(0, 600 - (run.stageTime || 0)) : 600;
    const t = timedZone ? Math.max(0, Math.min(1, (run.stageTime || 0) / 600)) : 0;
    const timerCurve = curveMode === 'linear' ? t
      : curveMode === 'late' ? (t * t)
      : curveMode === 'early' ? Math.sqrt(t)
      : curveMode === 'endOnly' ? (run.stageCleared ? 1.0 : Math.max(0, (t - 0.75) / 0.25))
      : curveMode === 'always' ? 0.95
      : 0;
    const iaList = run.interactables?.list || [];
    const anyUsedBill = iaList.some((o) => o.kind === 'bill' && o.used);
    const billUsedHere = state.billUsedStage === run.stage || (anyUsedBill && !iaList.some((o) => o.kind === 'bill' && !o.used));
    // Only skip Bill when all rows genuinely produced MissingNo. on this exact stage & move lineup — never permanently lock out on transient failures!
    const missingNoSame = state.billSkipReason === 'missingno' && state.billSkipSig === curSig && state.billSkipStage === run.stage;
    const softlockRetryOk = !!(cfg.allowMissingNoSoftlock && maxAttacks && (allMaxed || run.stageCleared || (curveMode !== 'off' && timerCurve >= 0.75))
      && now - (state.billSoftlockTriedAt || 0) >= 8000);
    // When Rush Bill is active (or fuse urgency is ON) and all attacks are maxed, periodically re-check Bill even if an earlier check only saw MissingNo.
    const maxedRecheckOk = !!(fuseActive && allMaxed && now - (state.billSkipAt || 0) >= 25000);
    const billSkipped = missingNoSame && !softlockRetryOk && !maxedRecheckOk;
    const billCdMs = missingNoSame
      ? (rushBillNow ? 18000 : 30000)
      : (rushBillNow ? 4500 : 10000);
    const unusedBill = iaList.find((o) => o.kind === 'bill' && !o.used) || null;
    const billOnMap = iaList.find((o) => o.kind === 'bill' && !o.used && !((state.visited.get(o) || 0) && now - state.visited.get(o) < billCdMs)) || null;
    const billCooling = !!(unusedBill && !billOnMap && !billUsedHere);
    const canFuseNow = ready.length >= 2 && !billSkipped && !billUsedHere;
    const needsLeveling = standalone.length >= 2 && ready.length < 2 && !billSkipped && !billUsedHere;
    let timerUrgency = 0;
    if (curveMode !== 'off' && cfg.useNpc && timedZone && (canFuseNow || needsLeveling)) {
      timerUrgency = run.stageCleared ? Math.max(timerCurve, canFuseNow ? 1.0 : 0.85) : timerCurve;
    }
    const rushUrgency = (rushBillNow && cfg.useNpc && canFuseNow)
      ? (allMaxed ? 0.92 : (maxAttacks ? 0.82 : 0.75))
      : 0;
    const urgency = Math.max(timerUrgency, rushUrgency);
    return { slots, moves, standalone, ready, under8, fused, maxAttacks, allMaxed, rushBillNow, fuseActive, curveMode, rushMode, canFuseNow, needsLeveling, billOnMap, billCooling, billUsedHere, billCdMs, urgency, timerUrgency, timeLeft, topPairSlots };
  }
  const isPurple = (o) => o && ((o.kind === 'altar' && (o.data?.tier === 2 || o.data?.tier === 3)) || o.kind === 'greed'); // Purple (Epic/Gengar) and Golden altars
  const purpleOk = (run) => !isSpeedrun() && !!cfg.usePurpleAltars && !isFinal(run) && !(cfg.adaptiveTempo && state.runTempo?.tier === 'struggling'); // Golden & purple altars (skipped automatically in Speedrun or when struggling)
  function countMissingBuildShopItems(run) {     // How many scanned Build Plan items are still missing from player's inventory
    const names = state.activeBuildItemNames;
    if (!cfg.usePlan || !state.activeBuildObj || !names?.size) return -1; // -1 = no active matched build
    const held = new Set();
    try {
      const itMap = run?.player?.items;
      if (itMap && typeof itMap.forEach === 'function') {
        itMap.forEach((v, k) => { if (v > 0) held.add(String(k || '').toLowerCase().replace(/[^a-z0-9]/g, '')); });
      }
    } catch {}
    let miss = 0;
    for (const nm of names) {
      if (nm.length < 3) continue;
      let has = held.has(nm);
      if (!has) { for (const h of held) if (h.length >= 4 && (h.includes(nm) || nm.includes(h))) { has = true; break; } }
      if (!has) miss++;
    }
    return miss;
  }
  function updateStageMemory(run) {              // Shared per-stage POI memory (untouched Berries, Magnets, Bill, Shop, Portal)
    const st = run?.stage ?? -1;
    if (!state.stageMemory || state.stageMemory.stage !== st) {
      state.stageMemory = { stage: st, berries: [], magnets: [], bill: null, meowth: null, ditto: null, portal: null, route: [] };
    }
    const mem = state.stageMemory;
    const iaL = run?.interactables?.list || [];
    const berries = [];
    const magnets = [];
    let bill = null, meowth = null, ditto = null, portal = null;
    for (const o of iaL) {
      if (!o || (o.used && o.kind !== 'portal')) continue;
      if (o.kind === 'berry') berries.push({ x: o.x, z: o.z });
      else if (o.kind === 'magnet' && !state.visited.get(o)) magnets.push({ x: o.x, z: o.z, label: 'Pre-exit Magnemite' });
      else if (o.kind === 'bill') bill = { x: o.x, z: o.z };
      else if (o.kind === 'meowth' && !state.visited.get(o)) meowth = { x: o.x, z: o.z };
      else if (o.kind === 'ditto' && !state.visited.get(o)) ditto = { x: o.x, z: o.z };
      else if (o.kind === 'portal') portal = { x: o.x, z: o.z };
    }
    const pkM = run?.pickups;
    if (cfg.getLoot && pkM) {
      for (let i = 0; i < pkM.n; i++) {
        if (pkM.alive[i] && PICKUP_KINDS[pkM.kind[i]] === 'magnet') magnets.push({ x: pkM.x[i], z: pkM.z[i], label: 'Pre-exit Magnet' });
      }
    }
    mem.berries = berries;
    mem.magnets = magnets;
    mem.bill = bill;
    mem.meowth = meowth;
    mem.ditto = ditto;
    mem.portal = portal;
    mem.route = [];
    return mem;
  }
  function updateRunTempo(run, hp, fp, fleeingNow) { // Rolling Live Run Tempo: snowballing | steady | struggling
    const now = performance.now();
    if (!state.runTempo) state.runTempo = { tier: 'steady', score: 0, fleeAt: [] };
    const rt = state.runTempo;
    if (fleeingNow && (!rt.lastFleeMark || now - rt.lastFleeMark > 4000)) {
      rt.lastFleeMark = now;
      rt.fleeAt.push(now);
    }
    rt.fleeAt = (rt.fleeAt || []).filter((t) => now - t < 60000);
    if (cfg.adaptiveTempo === false) { rt.tier = 'steady'; rt.score = 0; return rt; }
    let sc = state.historyWeakRun ? -20 : 0;     // Early-death Run History backoff starts cautious
    if (hp >= 0.85) sc += 18;
    else if (hp < 0.45) sc -= 28;
    else if (hp < 0.65) sc -= 10;
    sc -= rt.fleeAt.length * 14;                 // Repeated fleeing in last 60s -> struggling
    const mins = Math.max(0.5, (run.time || run.stageTime || 0) / 60);
    const lv = run.player?.level || 1;
    const expectedLv = 4 + mins * 3.2;
    if (lv >= expectedLv + 4) sc += 15;
    else if (mins >= 2 && lv < expectedLv - 4) sc -= 14;
    if (fp?.fused?.length) sc += Math.min(24, fp.fused.length * 12);
    if (run.stage >= 2 && !(fp?.fused?.length)) sc -= 10;
    sc = Math.max(-100, Math.min(100, Math.round(sc)));
    rt.score = sc;
    rt.tier = sc <= -25 ? 'struggling' : sc >= 25 ? 'snowballing' : 'steady';
    return rt;
  }
  // Smart Hypno evaluation: decide whether forgetting an off-plan/softlocked move is genuinely worthwhile (otherwise skip Hypno completely!)
  function getHypnoCandidates(run) {
    const mode = cfg.hypnoMode || 'smart';
    if (!cfg.useNpc || mode === 'skip') return { visit: false, weight: 0, reason: '', removable: [] };
    if (mode === 'manual') return { visit: true, weight: 6, reason: 'manual', removable: [] };
    if (cfg.goalMode === 'gold') return { visit: false, weight: 0, reason: '', removable: [] };
    const pl = run?.player;
    const moves = Array.isArray(pl?.moves) ? pl.moves : [];
    const fp = getFusionPlan(run);
    if (fp.moves.length < 2) return { visit: false, weight: 0, reason: '', removable: [] }; // Never forget your last/only move!
    const normK = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const planSnap = run?.planSnap || null;
    const protectedKeys = new Set();
    const addProt = (arr) => { if (Array.isArray(arr)) arr.forEach((x) => { const k = normK(x?.id ?? x?.name ?? x); if (k) protectedKeys.add(k); }); };
    addProt(planSnap?.moves);
    addProt(planSnap?.ingredients);
    addProt(planSnap?.fusionMoves);
    addProt(planSnap?.recipeMoves);
    addProt(run?.favs);
    if (cfg.usePlan && state.activeBuildMoveNames?.size) state.activeBuildMoveNames.forEach((k) => protectedKeys.add(k));
    if (cfg.usePlan && state.activeBuildFusionMoveNames?.size) state.activeBuildFusionMoveNames.forEach((k) => protectedKeys.add(k));
    const isProtected = (mv) => {
      if (!mv || !mv.def) return true;
      if (mv.def.fusion || mv.link || mv.parents?.length || mv.def.arch === 'fusion') return true; // Never forget a fused move!
      const k1 = normK(mv.def.id), k2 = normK(mv.def.name);
      if ((k1 && protectedKeys.has(k1)) || (k2 && protectedKeys.has(k2))) return true;
      for (const pk of protectedKeys) {
        if (pk.length >= 4 && ((k1 && (k1 === pk || k1.includes(pk) || pk.includes(k1))) || (k2 && (k2 === pk || k2.includes(pk) || pk.includes(k2))))) return true;
      }
      return false;
    };
    const removable = [];
    for (let i = 0; i < moves.length; i++) {
      const mv = moves[i];
      if (!mv || !mv.def || isProtected(mv)) continue;
      removable.push({ slot: i, id: normK(mv.def.id), key: normK(mv.def.name || mv.def.id), name: mv.def.name || mv.def.id || '', level: mv.level || 1 });
    }
    removable.sort((a, b) => a.level - b.level); // Prefer forgetting the lowest-level off-plan move first!
    if (!removable.length) return { visit: false, weight: 0, reason: '', removable: [] };

    // Trigger 1: Bill MissingNo. softlock -> forget weakest non-planned move to open a slot for a real fusible move!
    const isMissingNoLock = state.billSkipReason === 'missingno' && state.billSkipStage === run.stage && fp.maxAttacks;
    if (isMissingNoLock) {
      return { visit: true, weight: 14, reason: 'missingno_softlock', removable };
    }
    // Trigger 2: Matched Build Plan still missing planned moves & move slots are full/nearly full
    if (cfg.usePlan && state.activeBuildObj && state.activeBuildMoveNames?.size && fp.moves.length >= Math.max(2, fp.slots - 1)) {
      const eqKeys = new Set(fp.moves.map((m) => m.key));
      let missingPlanMoves = 0;
      for (const pk of state.activeBuildMoveNames) {
        if (![...eqKeys].some((ek) => ek === pk || (pk.length >= 4 && (ek.includes(pk) || pk.includes(ek))))) missingPlanMoves++;
      }
      if (missingPlanMoves > 0) {
        return { visit: true, weight: fp.maxAttacks ? 13 : 9, reason: 'plan_slot', removable };
      }
    }
    return { visit: false, weight: 0, reason: '', removable: [] };
  }
  state.getHypnoCandidates = getHypnoCandidates;

  // Smart Ditto timing: hold Ditto early in the zone until you hold a Build Plan item / >=4 items / map loot exhausted / late or post-boss pre-exit!
  function shouldVisitDitto(run) {
    if (!cfg.useNpc || cfg.dittoMode === 'skip') return { visit: false, weight: 0, reason: 'skip' };
    if (cfg.startMaxRevive) return { visit: true, weight: 18, reason: 'max_revive_copy' }; // Starting with Max Revive -> copy right away!
    const items = run?.player?.items;
    const itemCount = items ? (typeof items.size === 'number' ? items.size : (Array.isArray(items) ? items.length : Object.keys(items).length)) : 0;
    if (itemCount <= 0) return { visit: false, weight: 0, reason: 'no_items' };
    if (cfg.dittoHold === false || cfg.dittoMode === 'manual') return { visit: true, weight: 14, reason: 'immediate' };
    if (run.stageCleared) return { visit: true, weight: 18, reason: 'post_boss' };
    if ((run.stageTime || 0) >= 480) return { visit: true, weight: 16, reason: 'late_zone' };
    if (itemCount >= 4) return { visit: true, weight: 14, reason: 'rich_inventory' };
    // Check if player already holds a Build Plan item (great early duplication target!)
    const heldKeys = new Set();
    try {
      if (items && typeof items.forEach === 'function') {
        items.forEach((v, k) => { if (v > 0) heldKeys.add(String(k || '').toLowerCase().replace(/[^a-z0-9]/g, '')); });
      } else if (items && typeof items === 'object') {
        for (const [k, v] of Object.entries(items)) { if (v > 0) heldKeys.add(String(k || '').toLowerCase().replace(/[^a-z0-9]/g, '')); }
      }
    } catch {}
    const planItems = new Set([
      ...(run?.planSnap?.items || []).map((x) => String(x || '').toLowerCase().replace(/[^a-z0-9]/g, '')),
      ...(cfg.usePlan && state.activeBuildItemNames ? [...state.activeBuildItemNames] : []),
    ].filter((k) => k.length >= 3));
    for (const hk of heldKeys) {
      if (planItems.has(hk) || [...planItems].some((pk) => pk.length >= 4 && (hk.includes(pk) || pk.includes(hk)))) {
        return { visit: true, weight: 14, reason: 'plan_item_held' };
      }
    }
    // If all free Great Balls and Meowth Shop on this map are already looted, visit Ditto now
    const iaD = run?.interactables?.list || [];
    const hasFreeOrShop = iaD.some((o) => o && !o.used && !state.visited.get(o) && (o.kind === 'freechest' || (o.kind === 'chest' && o.data?.gift) || (o.kind === 'meowth' && cfg.goalMode !== 'gold')));
    if (!hasFreeOrShop) return { visit: true, weight: 14, reason: 'loot_exhausted' };
    return { visit: false, weight: 0, reason: 'holding_for_better_item' };
  }
  state.shouldVisitDitto = shouldVisitDitto;

  // Detect finished / unavailable / semitransparent map objects (e.g. completed NPCs/shrines or Rhydon when boss is already awake)
  function isInteractableDone(o, runRef = state.run) {
    if (!o) return true;
    if (o.kind === 'portal') return false;
    if (o.used || o.done || o.completed || o.finished || o.spent || o.claimed || o.disabled || o.exhausted || o.inactive || o.locked || o.cleared || o.dimmed || o.faded) return true;
    if (o.usesLeft === 0 || o.charges === 0 || o.remaining === 0) return true;
    if ((typeof o.alpha === 'number' && o.alpha < 0.85) || (typeof o.opacity === 'number' && o.opacity < 0.85)) return true;
    // PokéBonk dims Rhydon on the map via uN=(run,ia)=>ia.kind==='rhydon'&&(ia.used||run.bossSpawned) when the boss is already awake
    if (o.kind === 'rhydon' && (runRef?.bossSpawned || (runRef?.roars || 0) >= 3)) return true;
    if ((o.kind === 'boss' || o.kind === 'shrine') && runRef?.bossSpawned) return true;
    return false;
  }
  function objectWeight(run, o) {                // Weight for map interactables (0 = ignore)
    if (!o || isInteractableDone(o, run)) return 0;   // Skip already-used, finished, or semitransparent objects (except portals)
    const seen = state.visited.get(o);                        // Cooldown for interacted objects: NPCs once per stage; Bill dynamic retry cd; portals 1.5s (0.5s when escaping); maxRhydon 350ms; others 4s
    const billCd = o.kind === 'bill' ? (getFusionPlan(run).billCdMs || 10000) : 0;
    const maxRhyNow = !!(o.kind === 'rhydon' && cfg.maxRhydon && !run.bossSpawned && (run.roars || 0) < 3 && (state.rhydonMaxFail || 0) < 5);
    if (seen && performance.now() - seen < (o.kind === 'bill' ? billCd : NPC_KINDS.has(o.kind) ? Infinity : o.kind === 'portal' ? (state.portalEscape ? 500 : 1500) : maxRhyNow ? 350 : 4000)) return 0; // Chests retry after 4s (1.7s open cooldown); portals retry fast when escaping (requires 2 presses if unopened Great Balls are nearby)
    const ia = run.interactables, gold = run.gold || 0, hp = run.player.hp / run.player.maxHp;
    const struggling = !!(cfg.adaptiveTempo && state.runTempo?.tier === 'struggling');
    const goldFloor = state.activeGoldTarget > 0 ? state.activeGoldTarget : 0;
    if (o.kind === 'bonk' || o.data?.lead) return cfg.getMeta ? 16 : 0;         // Meta resources: Bonk tokens, quest leads
    if (isSpeedrun()) {
      // Speedrun (Time Attack) mode: rush Boss Shrine once wait elapses & Portal immediately;
      // during Boss wait, target the closest quick power-ups (Great Balls, affordable Poké Balls, Rocks, Snorlax, Porygon, Nest, Magnets, Berries)
      // and grab them along the corridor, while skipping slow stand-to-charge Altars, Slots, Dojo, Cursed, Rifts, Portal Camp & Overtime!
      if (o.kind === 'portal') return cfg.portal ? 65 : 0;
      if (o.kind === 'boss' || o.kind === 'shrine') return (!run.bossSpawned && bossTime(run)) ? 48 : 0;
      if (o.kind === 'bill' && cfg.speedrunUseBillNear !== false && cfg.useNpc && fuseReady(run)) {
        const bp = run.player?.pos;
        const maxBillD = Math.max(8, Math.min(120, Number(cfg.speedrunBillDist) || 28));
        if (bp && Math.hypot(o.x - bp.x, o.z - bp.z) <= maxBillD) return 24;
        return 0;
      }
      if (o.kind === 'ditto' && cfg.useNpc && cfg.dittoMode !== 'skip') {
        if (cfg.startMaxRevive) return 18;
        if (cfg.speedrunUseDittoNear && (run.player?.items?.size || 0) > 0) {
          const dp = run.player?.pos;
          const maxD = Math.max(8, Math.min(120, Number(cfg.speedrunBillDist) || 28));
          if (dp && Math.hypot(o.x - dp.x, o.z - dp.z) <= maxD) return 16;
        }
        return 0;
      }
      if (o.kind === 'altar' && cfg.speedrunSkipAltars === false && cfg.useMisc && !o.data?.sealed && !isPurple(o) && !((state.altarBan.get(o) || 0) > performance.now())) return 14;
      if (o.kind === 'freechest' || (o.kind === 'chest' && o.data?.gift)) return cfg.openFree ? 15 : 0;
      if (o.kind === 'chest' && cfg.openPaid && !cfg.speedrunSkipPaidBalls) {
        let cSr = Infinity; try { cSr = ia.chestCost(); } catch {}
        return gold >= cSr ? 14 : 0;
      }
      if (!cfg.speedrunSkipNpcs) {
        if (o.kind === 'rock' && cfg.useMisc) return 14;
        if (o.kind === 'snorlax' && cfg.useMisc) return 14;
        if ((o.kind === 'porygon' || o.kind === 'nest') && cfg.useNpc) return 14;
        if (o.kind === 'psyduck' && cfg.useNpc && cfg.psyduckMode !== 'skip') return (hp < 0.6 || cfg.psyduckMode === 'calm') ? 14 : 0;
      }
      if (o.kind === 'magnet' && cfg.useMisc) return 13;
      if (o.kind === 'berry' && hp < 0.55) return 15;
      return 0;
    }
    switch (o.kind) {
      case 'freechest': return cfg.openFree ? 15 : 0;                           // Free Great Ball
      case 'chest': {
        if (o.data?.gift) return cfg.openFree ? 15 : 0;                         // Gifted Poké Ball (free)
        if (cfg.goalMode === 'gold') return 0;                                  // Gold Hoarder goal: never spend gold
        let cost = Infinity; try { cost = ia.chestCost(); } catch {}
        if (!cfg.openPaid || !(gold >= cost)) return 0;
        if (goldFloor > 0 && gold - cost < goldFloor) return 0;                 // Challenge Gold Floor: protect exact gold needed for active challenge
        // Challenge- & Build-Aware Gold Reserve: scales with missing Build Plan shop items (releases once build items complete or shop visited)
        if (cfg.goldReserve && !run.stageCleared && (run.stageTime || 0) < 540) {
          const list0 = ia?.list || [];
          const hasShop = cfg.useNpc && list0.some((x) => x.kind === 'meowth' && !x.used && !state.visited.get(x));
          const hasCage = cfg.freeCage && list0.some((x) => x.kind === 'cage' && !x.used && !state.visited.get(x));
          const missPlan = countMissingBuildShopItems(run);
          let reserve = 0;
          if (hasShop && missPlan !== 0) {
            reserve += missPlan > 0 ? Math.max(Math.round(cost * 2), 180) : Math.max(Math.round(cost * 1.5), 140);
          }
          if (hasCage) {
            let cageC = 0; try { cageC = ia.cageCost() || 0; } catch {}
            reserve += cageC > 0 ? cageC : cost;
          }
          if (reserve > 0 && gold < cost + reserve) return 0;
        }
        return 15;                                                              // Paid Poké Ball: affordable above reserve
      }
      case 'cage': {                                                            // Caged Pokémon: pay to free
        if (cfg.goalMode === 'gold') return 0;
        let cost = Infinity; try { cost = ia.cageCost(); } catch {}
        if (goldFloor > 0 && gold - cost < goldFloor) return 0;
        return cfg.freeCage && gold >= cost ? 16 : 0;                           // Free caged Pokémon: slightly above paid Poké Balls
      }
      case 'magnet': {                                                          // Magnemite: pulls all XP on the map (held if smartMagnet wants more XP first)
        if (!cfg.useMisc) return 0;
        if (cfg.smartMagnet && !run.stageCleared && (run.stageTime || 0) < 510) {
          const pkM = run.pickups;
          let xpCnt = 0;
          if (pkM) for (let i = 0; i < pkM.n; i++) if (pkM.alive[i] && PICKUP_KINDS[pkM.kind[i]] === 'xp') xpCnt++;
          const magMin = Number.isFinite(+cfg.smartMagnetMinXp) ? Math.max(0, Math.round(+cfg.smartMagnetMinXp)) : 150;
          const xpTrig = magMin > 0 && xpCnt >= magMin;
          const fpM = getFusionPlan(run);
          if (!xpTrig && !(fpM.needsLeveling && fpM.urgency >= 0.55)) return 0;
        }
        return 14;
      }
      case 'berry': return cfg.useMisc && (hp < 0.7 || (cfg.goalMode === 'heal' && hp < 0.96) || (struggling && hp < 0.85)) ? (cfg.goalMode === 'heal' ? 16 : 4 + (1 - hp) * 8) : 0;
      case 'rock': return cfg.useMisc ? (cfg.goalMode === 'gold' || goldFloor > 0 ? 18 : 14) : 0; // Rock: boosted when chasing gold target
      case 'snorlax': return cfg.useMisc ? 15 : 0;                              // Snorlax
      case 'altar': return cfg.useMisc && !o.data?.sealed && (!isPurple(o) || purpleOk(run)) && !((state.altarBan.get(o) || 0) > performance.now()) ? 15 : 0;
      case 'challenge': return cfg.useMisc && !struggling && hp > 0.5 && (run.player.level || 0) >= 30 ? 15 : 0;
      case 'cursed': case 'cursedchest': return cfg.risky && !struggling && hp > 0.5 ? 15 : 0; // Skipped automatically when struggling
      case 'greed': return cfg.usePurpleAltars && !struggling && hp > 0.55 ? 14 : 0;
      case 'rhydon': return cfg.risky && !struggling && hp > 0.6 ? 14 : 0;
      case 'boss': case 'shrine':                                               // Summon boss
        return cfg.bossAt3 && !run.bossSpawned && bossTime(run) ? 9 : 0;
      case 'portal':                                                            // Portal: always top priority once open (ignored while camping until HP <= portalLeaveHp%, or when starting Sanctuary Overtime)
        // Portal: never touch/interact with portal while playing Overtime (until portalEscape) or while Portal Camping (unless escaping or starting Overtime)
        const playOtNoLeave = isInOvertime(run) && !state.portalEscape;
        return cfg.portal && !playOtNoLeave && (!wantsPortalCamp(run) || state.portalEscape || needStartOvertime(run)) ? ((run.stageTime || 0) >= 565 ? 50 : 28) : 0;
      case 'ditto': {                                                           // Ditto: smart hold until strong/planned item, >=4 items, or pre-exit
        const dc = shouldVisitDitto(run);
        return dc.visit ? dc.weight : 0;
      }
      case 'meowth': {                                                          // Meowth shop: skip when broke (<30g) or under Gold Floor; boosted when Build Plan needs items!
        if (!cfg.useNpc || cfg.goalMode === 'gold') return 0;
        if (gold < Math.max(30, goldFloor + 30)) return 0;
        const missPlan = countMissingBuildShopItems(run);
        return missPlan > 0 ? 20 : 14;
      }
      case 'dojo': return cfg.useNpc && cfg.dojoMode !== 'skip' && !struggling && (run.player.level || 0) >= 30 ? 15 : 0;
      case 'bill': {
        if (!cfg.useNpc || !fuseReady(run)) return 0;
        const fp = getFusionPlan(run);
        return 25 + Math.round(fp.urgency * 45) + (fp.rushBillNow ? 30 : 0);
      }
      case 'porygon': case 'nest': return cfg.useNpc ? 14 : 0;                  // Porygon, Nest: pick best option
      case 'slots': return cfg.useNpc && cfg.slotsMode !== 'off' && cfg.goalMode !== 'gold' && !(goldFloor > 0 && gold <= goldFloor) ? 6 : 0;
      case 'fossil': return cfg.useNpc && cfg.fossilMode !== 'skip' && !struggling && hp > 0.6 ? 15 : 0; // Fossil: skipped when fossilMode=skip or struggling
      case 'hypno': {                                                           // Hypno (forget move): only visit when Smart trigger fires (or Manual) & gold is safe
        const hc = getHypnoCandidates(run);
        if (!hc.visit) return 0;
        if (hc.reason !== 'manual' && gold < Math.max(40, goldFloor + 40)) return 0;
        return hc.weight;
      }
      case 'psyduck': {                                                         // Psyduck NPC: 1=Calm down, 2=Heal, 3=Leave
        const pm = cfg.psyduckMode || 'auto';
        if (!cfg.useNpc || pm === 'skip') return 0;
        if (pm === 'heal' && hp >= 0.95) return 0;                              // Don't waste a heal-only Psyduck visit at full HP
        return (hp < 0.65 && (pm === 'auto' || pm === 'heal')) ? 17 : 14;
      }
      default: {
        // Dynamic Johto / Hoenn / Unown map-specific mechanics: stand-to-charge pillars, Red/Blue Orbs, meteorites, bells, comet shards, beacons, obelisks, pedestals, Unown altars, etc.
        if (run.tower || run.expedition) return 0;
        if (o.data?.sealed) return 0;
        const nowW = performance.now();
        if (isMapEventInteractable(o)) {
          if (!cfg.useMisc) return 0;
          if ((state.altarBan.get(o) || 0) > nowW) return 0;
          const kLow = String(o.kind || '').toLowerCase();
          if (!state.seenMapEvents) state.seenMapEvents = new Set();
          const evSig = `${run.stage}:${kLow}`;
          if (!state.seenMapEvents.has(evSig)) { state.seenMapEvents.add(evSig); log(`🗺️ Map event: ${o.kind}`); }
          return /orb|meteor|legend|track|bell|whirl/i.test(kLow) ? 22 : 18;
        }
        // Future-proof discovery: try newly added / unrecognized map interactables safely (skipped in Speedrun or if banned/unaffordable)
        if (!cfg.tryUnknown || isSpeedrun()) return 0;
        const kRaw = String(o.kind || '').trim();
        if (!kRaw || /^(?:wall|decor|prop|tree|bush|fence|water|rock_decor|ground)$/i.test(kRaw)) return 0;
        if (o.cost > 0 && gold < o.cost) return 0;
        if (state.unknownBan && (state.unknownBan.get(o) || 0) > nowW) return 0;
        if (!state.seenUnknown) state.seenUnknown = new Set();
        const uSig = `${run.stage}:${kRaw.toLowerCase()}`;
        if (!state.seenUnknown.has(uSig)) { state.seenUnknown.add(uSig); log(`❓ Trying unknown object: ${kRaw}`); }
        return 14;
      }
    }
  }
  const KNOWN_INTERACTABLE_KINDS = new Set([
    'freechest', 'chest', 'cage', 'altar', 'challenge', 'bonk', 'berry', 'rock', 'snorlax',
    'cursed', 'cursedchest', 'greed', 'rhydon', 'meowth', 'slots', 'ditto', 'hypno', 'psyduck', 'porygon',
    'dojo', 'nest', 'bill', 'fossil', 'boss', 'shrine', 'portal',
  ]);
  const isUnknownInteractable = (o) => !!(o && o.kind && !KNOWN_INTERACTABLE_KINDS.has(o.kind) && !String(o.kind).startsWith('tm-') && !isMapEventInteractable(o));
  const PAID_KINDS = new Set(['chest', 'cage', 'meowth', 'slots', 'hypno', 'boss', 'shrine', 'portal']); // Paid objects (plus boss/portal which aren't "free interactables")
  const NEEDS_STAY = new Set(['altar']);         // Must stand inside circle instead of pressing E
  const WALK_ONLY = new Set(['bonk']);           // Collected on contact without pressing E
  const NPC_KINDS = new Set(['meowth', 'slots', 'ditto', 'hypno', 'psyduck', 'porygon', 'dojo', 'nest', 'bill', 'fossil']); // Persistent NPCs: visit at most once per stage
  const MAP_EVENT_KIND_RE = /pillar|orb|meteor|comet|shard|bell|seal|totem|obelisk|beacon|crystal|weather|track|legend|tomb|chamber|whirl|geyser|rune|monolith|statue|torch|brazier|gong|pedestal|relay|unown|glyph|ruin/i;
  const isStayInteractable = (o) => {
    if (!o) return false;
    if (NEEDS_STAY.has(o.kind)) return true;
    const hasProg = typeof o.charge === 'number' || typeof o.progress === 'number';
    const explicitStay = !!(o.stay || o.hold || o.data?.stay || o.data?.hold);
    return !!(o.r > 0 && (hasProg || explicitStay || /pillar|shard|comet|beacon|obelisk|totem|rune|pedestal|circle|zone|unown|glyph/i.test(o.kind || '')));
  };
  const isMapEventInteractable = (o) => {
    if (!o || !o.kind) return false;
    if (MAP_EVENT_KIND_RE.test(o.kind)) return true;
    return !!(o.r > 0 && (typeof o.charge === 'number' || typeof o.progress === 'number'));
  };

  // ==================== Auto-Movement (Looting + Dodging) ====================
  let wander = Math.random() * Math.PI * 2;      // Random wander heading (radians) when nothing is nearby
  function banAltar(o, why) {                   // Failed altar charge: ignore this altar for 2 minutes
    state.altarBan.set(o, performance.now() + 120000); state.altar = null; log(`Abandoned altar (${why}), skipping for now`);
  }
  // Dynamic arena boundary helper: normal maps are square (`walkLim`), while the Shrine / Sanctuary boss arena is circular.
  // Reads explicit runtime arena/sanctuary radius fields when present, or self-calibrates `state.learnedArenaR` on first outward wall contact.
  function getArenaBounds(run) {
    const walkLim = Number(run?.terrain?.walkLim) || 0;
    const directArenaR = Number(run?.terrain?.arenaR);
    if (cfg.smartTerrain !== false && Number.isFinite(directArenaR) && directArenaR >= 10 && directArenaR < 1e6) {
      return { lim: directArenaR, radial: true };
    }
    if (!isSanctuary(run)) return { lim: walkLim, radial: false };
    const explicitR = Number(
      run?.terrain?.arenaR
      ?? run?.sanctuary?.radius ?? run?.sanctuary?.r ?? run?.sanctuary?.arenaRadius
      ?? run?.arenaRadius ?? run?.arena?.radius ?? run?.arena?.r
      ?? run?.terrain?.arenaRadius ?? run?.terrain?.sanctuaryLim ?? run?.terrain?.radius
    );
    if (Number.isFinite(explicitR) && explicitR >= 10 && explicitR < 1e6) return { lim: explicitR, radial: true };
    if (state.learnedArenaR && state.learnedArenaStage === run.stage) {
      return { lim: state.learnedArenaR, radial: true };
    }
    const est = walkLim > 0 ? Math.min(walkLim, 40) : 36;
    return { lim: est, radial: true };
  }
  function wallPenalty(x, z, b, startFrac = 0.78) {
    if (!b || !(b.lim > 0)) return 0;
    const denom = Math.max(1, (1 - startFrac) * b.lim);
    if (b.radial) return Math.max(0, Math.hypot(x, z) - startFrac * b.lim) / denom;
    return (Math.max(0, Math.abs(x) - startFrac * b.lim) + Math.max(0, Math.abs(z) - startFrac * b.lim)) / denom;
  }
  function isPastWall(x, z, b, frac = 0.92) {
    if (!b || !(b.lim > 0)) return false;
    if (b.radial) return Math.hypot(x, z) > frac * b.lim;
    return Math.abs(x) > frac * b.lim || Math.abs(z) > frac * b.lim;
  }
  function breakoutDir(run) {                    // Trapped at map edge: find an inward direction with fewest enemies
    const p = run.player.pos, en = run.enemies, bnd = getArenaBounds(run);
    const cl = Math.hypot(p.x, p.z) || 1;
    let best = null, bestT = Infinity;
    for (let a = 0; a < 16; a++) {
      const ux = Math.cos(a * Math.PI / 8), uz = Math.sin(a * Math.PI / 8);
      const inward = (-p.x * ux - p.z * uz) / cl;                       // 1 = straight toward map center
      if (inward < 0.2) continue;                                       // Only consider inward directions
      let t = -inward * 2;
      for (const ahead of [6, 14]) {                                    // Check if this heading hits another edge soon
        const ax = p.x + ux * ahead, az = p.z + uz * ahead;
        if (isPastWall(ax, az, bnd, 0.92)) t += 5;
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
  function updateExplored(run, p) {              // Track visited 5x5 map sectors per stage (always live for HUD & exploration)
    if (state.exploredStage !== run.stage) {
      const prevStg = state.exploredStage;
      const tNowRun = Math.floor(run.time || 0);
      if (!state.curRunSplits || run.stage === 1 || prevStg == null || run.stage < prevStg) {
        state.curRunSplits = { s1: null, s2: null, s3: null, sanct: null, total: null };
      } else if (tNowRun > 0) {
        if (prevStg === 1 && state.curRunSplits.s1 == null) state.curRunSplits.s1 = tNowRun;
        else if (prevStg === 2 && state.curRunSplits.s2 == null) state.curRunSplits.s2 = tNowRun;
        else if (prevStg === 3 && state.curRunSplits.s3 == null) state.curRunSplits.s3 = tNowRun;
      }
      state.exploredStage = run.stage;
      state.exploredCells = new Set();
      state.exploredSeen = new Set();
      state.exploredAllStage = -1;
      // Fresh zone -> always clear previous zone's Bill skip/retry state
      state.billSkipSig = null;
      state.billSkipReason = null;
      state.billSkipAt = 0;
      state.billSkipStage = -1;
      state.billSoftlockTriedAt = 0;
    }
    const limExp = run.terrain?.walkLim || 90;
    const expSpan = Math.min(limExp * 0.76, 115);
    state.exploredTotal = 25;
    if (!state.exploredCells) state.exploredCells = new Set();
    if (!state.exploredSeen) state.exploredSeen = new Set();
    const fogGrid = (run.ui?.explored && typeof run.ui.explored.get === 'function' && run.terrain) ? run.ui.explored.get(run.terrain) : null;
    for (let gx0 = -2; gx0 <= 2; gx0++) {
      for (let gz0 = -2; gz0 <= 2; gz0++) {
        const cx0 = (gx0 / 2) * expSpan, cz0 = (gz0 / 2) * expSpan;
        let revealed = Math.hypot(cx0 - p.x, cz0 - p.z) <= 22;
        if (!revealed && fogGrid && fogGrid.bits && fogGrid.n > 0 && fogGrid.world > 0) {
          const fn = fogGrid.n, halfW = fogGrid.world / 2;
          const fx = Math.max(0, Math.min(fn - 1, Math.floor(((cx0 + halfW) / fogGrid.world) * fn)));
          const fz = Math.max(0, Math.min(fn - 1, Math.floor(((cz0 + halfW) / fogGrid.world) * fn)));
          if (fogGrid.bits[fz * fn + fx]) revealed = true;
        }
        if (revealed) {
          const key = `${gx0},${gz0}`;
          state.exploredCells.add(key);
          state.exploredSeen.add(key);
        }
      }
    }
    return expSpan;
  }
  function steer(run, info, input) {             // Compute desired movement unit vector [x, z] in world space, or null to stand still
    const p = run.player?.pos;                   // Player position (ground is the x-z plane)
    const en = run.enemies;                      // Enemy pool: parallel typed arrays (x[i], z[i], alive[i]...)
    if (!p || !en) return null;                  // Wait until loaded
    const expSpan = updateExplored(run, p);
    const stageMem = updateStageMemory(run);
    const cap = run.capture;                     // Capture flow: fight/roaming (weaken first) -> weakened (ready to throw ball)
    const capIdx = cap?.state === 'weakened' ? cap.index : -1;                       // Already weakened, ready to throw ball
    let capFight = cap && (cap.state === 'fight' || cap.state === 'roaming') ? cap.index : -1; // Needs to be weakened first
    // Catching Pokémon has top priority: no timeout on capture targets until ball can be thrown (only yields to flee or stage end)
    // Friend Ball (Amigo Ball): downed Alpha Pokémon within 9m -> press E to throw Friend Ball and recruit as ally
    const al = run.allies;
    const amigoPos = (() => {
      if (!cfg.getMons || !canRecruitAlpha(run, al, en)) return null;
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
    let bossIdx = (run.boss?.alive && run.boss.bossIndex >= 0 && en.alive[run.boss.bossIndex]) ? run.boss.bossIndex : -1;
    if (bossIdx < 0) {
      // Fallback: detect any alive Boss-flagged enemy (flag bit 4 — e.g. Sanctuary Legendary or Overtime bosses)
      let bd0 = Infinity;
      for (let i = 0; i < en.n; i++) {
        if (!en.alive[i] || en.dying?.[i] > 0 || en.charm?.[i] > 0 || !((en.flags?.[i] || 0) & 4)) continue;
        const d = Math.hypot(en.x[i] - p.x, en.z[i] - p.z);
        if (d < bd0) { bd0 = d; bossIdx = i; }
      }
    }
    const bossInField = bossIdx >= 0;
    const capturing = cfg.getMons && !bossInField && !(isSpeedrun() && (bossTime(run) || run.stageCleared || !isDownedAlphaShiny(al, en))) && (capIdx >= 0 || capFight >= 0 || !!amigoPos || alphaIdx >= 0) && (isInOvertime(run) || isEndless(run) || (run.stageTime || 0) < 565);
    info.bossIdx = bossIdx;
    info.bossAlive = bossInField;
    if (bossIdx >= 0 && en.alive[bossIdx]) {
      state.bossDeathPos = { x: en.x[bossIdx], z: en.z[bossIdx], stage: run.stage };
    }                      // Active boss on field
    let rx = 0, rz = 0, danger = 0, close = 0;   // rx/rz: repulsion vector; danger: threat level; close: melee enemy count
    let nearD = Infinity, nx = 0, nz = 0;        // Distance and vector to nearest enemy
    const R = 10;                                // Enemies within 10m generate repulsion
    const foes = [];                             // Nearby enemy coordinates (for crowd density checks)
    const hunts = [];                            // Priority Pokémon to hunt: [index, weight, label, keepDistance]
    let roamTarget = null;                       // Active roaming/fleeing Pokémon (detected dynamically, zero hardcoding)
    let livingEnemyCount = 0;
    const nowMob = performance.now();
    const hpPre = run.player.maxHp > 0 ? (run.player.hp / run.player.maxHp) : 1;
    const justHit = !!(state.lastActualDmgAt && nowMob - state.lastActualDmgAt < 1500);
    const endlessObj = run.endless || null;
    const inEndless = !!endlessObj;
    const inCataclysm = !!(endlessObj && endlessObj.night);
    const inApocalypse = !!(endlessObj && endlessObj.apocalypse);
    const endlessSafeOn = !!(inEndless && cfg.endlessApocSafe !== false && (inCataclysm || inApocalypse));
    const untouchedChallenge = !!(run.dojo?.active?.kind === 'untouched' || run.events?.active?.kind === 'untouched');
    const atFullHp = hpPre >= 0.99 && !justHit && !endlessSafeOn && !untouchedChallenge;
    if (atFullHp) {
      if (!state.fullHpSince) state.fullHpSince = nowMob;
    } else {
      state.fullHpSince = 0;
    }
    const fullHpSec = state.fullHpSince ? Math.max(0, (nowMob - state.fullHpSince) / 1000) : 0;
    let mobEvasionMul = 1;
    if (cfg.hpScaledEvasion !== false && !endlessSafeOn && !untouchedChallenge) {
      const hpScale = hpPre <= 0.5 ? 1 : (1 - 0.45 * Math.min(1, (hpPre - 0.5) / 0.5)); // 1.0 at <=50% HP -> 0.55 at 100% HP
      const fullScale = fullHpSec > 0 ? (1 - 0.65 * Math.min(1, fullHpSec / 30)) : 1;   // Extra ramp down over 30s untouched at full HP
      mobEvasionMul = Math.max(0.18, hpScale * fullScale);
    }
    // Relax evasive maneuvers (dashes & extra repulsion) after staying untouched at full HP for >= 8s (snaps to 0 on hit)
    const evasiveRelax = (!endlessSafeOn && !untouchedChallenge && cfg.relaxEvasiveFullHp !== false && atFullHp && fullHpSec >= 8) ? Math.min(1, (fullHpSec - 8) / 22) : 0;
    // Mega / Max Form (run.forms.on) zeroes out enemy crowd push (crowdX = crowdZ = 0) -> stay tight on Bosses & objectives!
    const megaActive = !!(cfg.megaAggro !== false && run.forms?.on);
    if (megaActive && hpPre > 0.35) mobEvasionMul *= 0.35;
    info.atFullHp = atFullHp;
    info.evasiveRelax = evasiveRelax;
    info.megaActive = megaActive;
    for (let i = 0; i < en.n; i++) {             // Iterate enemy pool
      if (!en.alive[i] || en.dying?.[i] > 0 || en.charm?.[i] > 0) continue; // Skip empty, dying, or charmed (friendly) slots
      livingEnemyCount++;
      const dx = p.x - en.x[i], dz = p.z - en.z[i];                         // Vector from enemy to player
      const d = Math.hypot(dx, dz) - (en.radius?.[i] || 0.5);               // Edge-to-edge distance
      if (d < 40) foes.push(en.x[i], en.z[i]);
      if (i === capIdx || i === amigoIdx) continue; // Don't dodge the Pokémon we're throwing a ball at
      // Target enemy flags: capture=128, shiny=2048, treasure=16384, elite=1 / alpha=2 / totem=4096
      const f = en.flags?.[i] || 0;
      // Zero-hardcoding dynamic detection of roaming / fleeing / timed event Pokémon (by flags, timers, or role metadata — never Pokémon names!)
      const enMeta = `${en.kind?.[i] || ''} ${en.role?.[i] || ''} ${en.ai?.[i] || ''} ${en.tag?.[i] || ''}`;
      const isRoamEvent = i !== bossIdx && !!(
        en.fleeing?.[i] || en.roaming?.[i] || en.wander?.[i] || en.legendary?.[i] || en.isRoamer?.[i]
        || (en.fleeT?.[i] > 0) || (en.despawnT?.[i] > 0 && (f !== 0 || (en.maxHp?.[i] || 0) >= 300))
        || /\b(?:roam(?:er|ing)?|flee(?:ing)?|wander(?:er|ing)?|legend(?:ary)?|mythic(?:al)?|beast|runner|escape|meteor|comet)\b/i.test(enMeta)
      );
      if (isRoamEvent && i !== capIdx && i !== amigoIdx) {
        if (!roamTarget || d < roamTarget.d) {
          const isMet = /\b(?:meteor|comet)\b/i.test(enMeta);
          roamTarget = { idx: i, x: en.x[i], z: en.z[i], vx: en.vx?.[i] || 0, vz: en.vz?.[i] || 0, d, isMet, label: isMet ? 'Crack Meteorite' : 'Hunt Roaming Pokémon' };
        }
      }
      if (cfg.hunt) {
        const srNoSideHunt = isSpeedrun() && cfg.speedrunSkipHunts !== false;
        if (i === capFight && !srNoSideHunt) hunts.push([i, 9.5, 'Weaken to catch', 5]);
        else if (isRoamEvent && cfg.huntRoaming !== false && !srNoSideHunt) hunts.push([i, 24, /\b(?:meteor|comet)\b/i.test(enMeta) ? 'Crack Meteorite' : 'Hunt Roaming Pokémon', 3.5]);
        else if (i === bossIdx) hunts.push([i, 6, 'Fight Boss', 11]); // Boss hits hard; kite from farther away
        else if (f & 2048) hunts.push([i, 16, 'Shiny Pokémon', 5]);
        else if ((f & 16384) && !srNoSideHunt) hunts.push([i, 8, 'Treasure Pokémon', 5]);
        else if ((f & 2) && !srNoSideHunt) hunts.push([i, cfg.fightW + 0.5, teamFull(run) ? 'Fight Alpha (team full, loot only)' : 'Fight Alpha (for Friend Ball)', 6]); // Alpha: slightly above regular fighting
        else if ((f & (1 | 4096)) && !srNoSideHunt) hunts.push([i, cfg.fightW, 'Elite Pokémon', 6]);
      }
      if (d < nearD) { nearD = d; nx = -dx; nz = -dz; }
      if (d < 2.5) close++;                      // Within 2.5m counts as point-blank
      if (d < 10) info.near10++;                 // Count within 10m (for Ultimate)
      if (i === bossIdx && d < 15) info.bossNear = true;                    // Boss within 15m (for Ultimate)
      if (i === bossIdx) info.bossD = d;                                    // Distance to boss (for dashing)
      const isBoss = i === bossIdx;
      if (d < (isBoss ? 16 : R)) {             // Boss: start dodging at 16m
        const baseW = (isRoamEvent ? 0.25 : i === capFight || i === alphaIdx ? 0.4 : isBoss ? 3 : 1) / Math.max(0.3, d * d) * (isBoss ? 4 : 1); // Stronger push when closer; softer for hunt/roaming targets; much stronger for boss
        const w = isBoss ? baseW : baseW * mobEvasionMul; // Scale trash-mob evasion down at high/full HP (boss repulsion stays 100%)
        rx += dx * w; rz += dz * w; danger += baseW;
      }
    }
    if (state.enemySeenStage !== run.stage) {
      state.enemySeenStage = run.stage;
      state.stageHadEnemies = false;
      state.enemiesClearedSince = 0;
    }
    const nowDmg = performance.now();
    if (livingEnemyCount > 0) {
      state.stageHadEnemies = true;
      state.enemiesClearedSince = 0;
    } else if (state.stageHadEnemies && !state.enemiesClearedSince) {
      state.enemiesClearedSince = nowDmg;
    }
    info.danger = danger; info.close = close; info.nearD = nearD;
    const hp = run.player.hp / run.player.maxHp;
    if (state.dmgTrackStage !== run.stage || !state.lastDmgAt) {
      state.dmgTrackStage = run.stage;
      state.lastHpSeen = run.player.hp;
      state.lastDmgAt = nowDmg;
      state.lastActualDmgAt = 0;
    } else {
      if (run.player.hp < (state.lastHpSeen ?? run.player.hp) - 0.5) {
        state.lastDmgAt = nowDmg;
        state.lastActualDmgAt = nowDmg;
      }
      state.lastHpSeen = run.player.hp;
    }
    const lowHp = hp < 0.35;                     // Critical HP
    const hurt = hp < 0.45;                      // Injured: play more conservatively (wider kiting, avoid diving crowds for loot)
    // Adaptive kiting range: estimate effective range from equipped moves & HP when cfg.safeDash is enabled
    const moveRangeHint = (() => {
      if (cfg.safeDash === false) return 6;
      const mvs = (run.player?.moves || []).filter(Boolean);
      if (!mvs.length) return 6;
      let sum = 0, cnt = 0;
      for (const mv of mvs) {
        const d = mv.def || {};
        const r = Number.isFinite(d.range) && d.range > 0 ? d.range
          : Number.isFinite(d.radius) && d.radius > 0 ? d.radius
          : /strike|slash|melee|aura|spin|vortex/i.test(`${d.arch || ''} ${d.kind || ''} ${d.name || ''}`) ? 4.5 : 8;
        sum += Math.max(3.5, Math.min(13, r));
        cnt++;
      }
      return cnt ? sum / cnt : 6;
    })();
    const fpEarly = getFusionPlan(run);
    const tempo = updateRunTempo(run, hp, fpEarly, false);
    const tempoKeepAdj = tempo.tier === 'struggling' ? 2.0 : (tempo.tier === 'snowballing' && hp > 0.78 ? -0.8 : 0);
    const endlessKeepAdj = endlessSafeOn ? (inApocalypse ? 4.5 : 2.2) : 0;
    const bossKeepDist = (cfg.safeDash === false ? 11
      : Math.max(8, (hp < 0.45 ? 14 : hp > 0.8 ? Math.max(8.5, Math.min(11.5, moveRangeHint + 2.5)) : 11) + tempoKeepAdj)) + endlessKeepAdj;
    info.bossKeep = bossKeepDist;
    const combatKeepDist = (cfg.safeDash === false ? (hurt ? cfg.fightDist + 3 : cfg.fightDist)
      : Math.max(3.5, (hurt ? Math.max(cfg.fightDist + 3, 7) : hp > 0.82 ? Math.max(3.5, Math.min(cfg.fightDist, moveRangeHint * 0.78)) : cfg.fightDist) + tempoKeepAdj)) + endlessKeepAdj;
    info.inEndless = inEndless;
    info.inCataclysm = inCataclysm;
    info.inApocalypse = inApocalypse;
    // Count ground XP orbs once per frame for Smart Magnet hold/release timing
    const pkCount = run.pickups;
    let xpOnGround = 0;
    if (pkCount) for (let i = 0; i < pkCount.n; i++) if (pkCount.alive[i] && PICKUP_KINDS[pkCount.kind[i]] === 'xp') xpOnGround++;

    // ---- Projectile & Boss AoE / Beam Telegraph Dodging (dynamic zero-hardcoding runtime scan) ----
    const crowd = (x, z) => { let c = 0; for (let j = 0; j < foes.length; j += 2) if (Math.hypot(foes[j] - x, foes[j + 1] - z) < 5) c++; return c; }; // Enemy count within 5m of a point
    const skipHazardsFullHp = !!(cfg.ignoreDangerFullHp !== false && atFullHp);
    const hazEvasionMul = cfg.hpScaledEvasion !== false ? Math.max(0.25, mobEvasionMul) : 1;
    if (cfg.dodgeHazards !== false && !skipHazardsFullHp) {
      try {
        const bndH = getArenaBounds(run);
        const pickOpenSide = (ax, az, bx, bz) => {
          const scoreSide = (sx, sz) => {
            const tx = p.x + sx * 4.5, tz = p.z + sz * 4.5;
            let pen = crowd(tx, tz) * 1.5;
            if (bndH.lim > 0) pen += wallPenalty(tx, tz, bndH, 0.80) * 8.0;
            return pen;
          };
          return scoreSide(ax, az) <= scoreSide(bx, bz) ? [ax, az] : [bx, bz];
        };
        const addProjDodge = (px, pz, vx, vz, rad = 0.8) => {
          if (!Number.isFinite(px) || !Number.isFinite(pz)) return;
          const relX = p.x - px, relZ = p.z - pz;
          const dist = Math.hypot(relX, relZ);
          if (dist > 18 || dist < 0.05) return;
          const spd2 = (vx || 0) * (vx || 0) + (vz || 0) * (vz || 0);
          if (spd2 > 0.25) {
            // Predict closest point of approach within next 1.25s
            const tHit = Math.max(0, Math.min(1.25, (relX * vx + relZ * vz) / spd2));
            if (tHit <= 0.01 && dist > rad + 2.5) return; // Moving away from player
            const cx = px + vx * tHit, cz = pz + vz * tHit;
            const missX = p.x - cx, missZ = p.z - cz;
            const missD = Math.hypot(missX, missZ);
            const safeR = Math.max(1.8, rad + 1.8);
            if (missD < safeR) {
              // Sidestep perpendicular to projectile velocity — when aimed dead-center, pick the open side away from walls & crowds!
              const spd = Math.sqrt(spd2);
              let sx, sz;
              if (missD > 0.25) { sx = missX / missD; sz = missZ / missD; }
              else { [sx, sz] = pickOpenSide(-vz / spd, vx / spd, vz / spd, -vx / spd); }
              const urgencyP = (1 - missD / safeR) * (1.8 / Math.max(0.25, tHit + 0.15));
              rx += sx * urgencyP * 2.2 * hazEvasionMul;
              rz += sz * urgencyP * 2.2 * hazEvasionMul;
              danger += urgencyP * 1.4;
              if (tHit < 0.55) info.hazardNear = true;
            }
          } else if (dist < rad + 2.5) {
            const push = (rad + 2.5 - dist) / Math.max(0.4, dist);
            rx += (relX / dist) * push * 2.5 * hazEvasionMul;
            rz += (relZ / dist) * push * 2.5 * hazEvasionMul;
            danger += push;
            info.hazardNear = true;
          }
        };
        const addZoneDodge = (zx, zz, zr = 4, mulOverride = null) => {
          if (!Number.isFinite(zx) || !Number.isFinite(zz)) return;
          const rad = Math.max(1.8, Math.min(34, Number(zr) || 4));
          const ox = p.x - zx, oz = p.z - zz;
          const dist = Math.hypot(ox, oz);
          const margin = rad + 2.4;
          if (dist < margin) {
            let ux = dist > 0.1 ? ox / dist : (-p.x / (Math.hypot(p.x, p.z) || 1));
            let uz = dist > 0.1 ? oz / dist : (-p.z / (Math.hypot(p.x, p.z) || 1));
            // For really big circles (r >= 7.5m): if straight-outward runs into the circular Shrine wall, steer to the closest safe rim point INSIDE the arena!
            if (rad >= 7.5 && bndH.lim > 0 && isPastWall(zx + ux * (rad + 2.5), zz + uz * (rad + 2.5), bndH, 0.90)) {
              let bestRim = null, bestRimD = Infinity;
              for (let k = 0; k < 12; k++) {
                const ang = (k / 12) * Math.PI * 2;
                const ex = zx + Math.cos(ang) * (rad + 2.5), ez = zz + Math.sin(ang) * (rad + 2.5);
                if (isPastWall(ex, ez, bndH, 0.90)) continue;
                const dRim = Math.hypot(ex - p.x, ez - p.z);
                if (dRim < bestRimD) { bestRimD = dRim; bestRim = [ex - p.x, ez - p.z]; }
              }
              if (bestRim) {
                const rl = Math.hypot(bestRim[0], bestRim[1]) || 1;
                ux = bestRim[0] / rl; uz = bestRim[1] / rl;
              }
            }
            const mulZ = mulOverride != null ? mulOverride : hazEvasionMul;
            const strength = (dist < rad ? 7.2 : 3.0 * (1 - (dist - rad) / 2.4)) * mulZ;
            rx += ux * strength;
            rz += uz * strength;
            danger += dist < rad ? 5.0 : 1.6;
            if (dist < rad + 0.5) info.inTelegraph = true;
          }
        };
        const addBeamDodge = (x1, z1, x2, z2, halfW = 2.0) => {
          if (!Number.isFinite(x1) || !Number.isFinite(z1) || !Number.isFinite(x2) || !Number.isFinite(z2)) return;
          const bx = x2 - x1, bz = z2 - z1, bLen2 = bx * bx + bz * bz;
          if (bLen2 < 0.25) { addZoneDodge(x1, z1, halfW); return; }
          const bLen = Math.sqrt(bLen2);
          const t = Math.max(0, Math.min(1, ((p.x - x1) * bx + (p.z - z1) * bz) / bLen2));
          const cx = x1 + bx * t, cz = z1 + bz * t;
          const ox = p.x - cx, oz = p.z - cz;
          const dist = Math.hypot(ox, oz);
          const hw = Math.max(1.2, Math.min(12, Number(halfW) || 2.0));
          const margin = hw + 2.2;
          if (dist < margin) {
            let sx, sz;
            if (dist > 0.25) { sx = ox / dist; sz = oz / dist; }
            else { [sx, sz] = pickOpenSide(-bz / bLen, bx / bLen, bz / bLen, -bx / bLen); }
            const strength = (dist < hw ? 6.8 : 3.0 * (1 - (dist - hw) / 2.2)) * hazEvasionMul;
            rx += sx * strength;
            rz += sz * strength;
            danger += dist < hw ? 4.8 : 1.6;
            if (dist < hw + 0.5) info.inTelegraph = true;
          }
        };
        const scanPool = (pool, isZone = false, assumeHostile = false) => {
          if (!pool) return;
          if (typeof pool.n === 'number' && pool.x && pool.z) {
            const n = Math.min(pool.n, 250);
            for (let i = 0; i < n; i++) {
              if (pool.alive && !pool.alive[i]) continue;
              if (!assumeHostile && !isZone) {
                const isHostile = !!(pool.enemy?.[i] || pool.hostile?.[i] || pool.fromEnemy?.[i] || pool.team?.[i] === 1 || pool.owner?.[i] === 'enemy');
                if (!isHostile) continue;
              }
              if (isZone) {
                if (pool.x2 && pool.z2 && Number.isFinite(pool.x2[i]) && Number.isFinite(pool.z2[i])) {
                  addBeamDodge(pool.x[i], pool.z[i], pool.x2[i], pool.z2[i], (pool.w?.[i] || pool.width?.[i] || 3) * 0.5);
                } else {
                  addZoneDodge(pool.x[i], pool.z[i], pool.r?.[i] || pool.radius?.[i] || 4);
                }
              } else {
                addProjDodge(pool.x[i], pool.z[i], pool.vx?.[i] || 0, pool.vz?.[i] || 0, pool.r?.[i] || pool.radius?.[i] || 0.8);
              }
            }
          } else if (Array.isArray(pool)) {
            const n = Math.min(pool.length, 150);
            for (let i = 0; i < n; i++) {
              const it = pool[i];
              if (!it || it.dead || it.done || it.alive === false) continue;
              const ix = it.x ?? it.x1 ?? it.pos?.x, iz = it.z ?? it.z1 ?? it.pos?.z;
              if (!Number.isFinite(ix) || !Number.isFinite(iz)) continue;
              if (isZone) {
                const ix2 = it.x2 ?? it.end?.x ?? it.to?.x, iz2 = it.z2 ?? it.end?.z ?? it.to?.z;
                const bLen = Number(it.length ?? it.len ?? 0);
                const hw = Number(it.halfWidth ?? it.halfW ?? ((it.width ?? it.w ?? 0) * 0.5) ?? it.r ?? it.radius ?? 2) || 2;
                if (Number.isFinite(ix2) && Number.isFinite(iz2)) {
                  addBeamDodge(ix, iz, ix2, iz2, hw);
                } else if (bLen > 1 && (Number.isFinite(it.angle) || Number.isFinite(it.yaw) || (Number.isFinite(it.dx ?? it.dirX) && Number.isFinite(it.dz ?? it.dirZ)))) {
                  const dxB = Number.isFinite(it.dx ?? it.dirX) ? (it.dx ?? it.dirX) : Math.cos(it.angle ?? it.yaw);
                  const dzB = Number.isFinite(it.dz ?? it.dirZ) ? (it.dz ?? it.dirZ) : Math.sin(it.angle ?? it.yaw);
                  const dl = Math.hypot(dxB, dzB) || 1;
                  addBeamDodge(ix, iz, ix + (dxB / dl) * bLen, iz + (dzB / dl) * bLen, hw);
                } else {
                  addZoneDodge(ix, iz, it.r ?? it.radius ?? it.size ?? 4);
                }
              } else {
                const isHostile = assumeHostile || !!(it.enemy || it.hostile || it.fromEnemy || it.isEnemy || it.team === 1 || it.team === 'enemy');
                if (!isHostile) continue;
                addProjDodge(ix, iz, it.vx ?? it.vel?.x ?? 0, it.vz ?? it.vel?.z ?? 0, it.r ?? it.radius ?? 0.8);
              }
            }
          }
        };
        scanPool(run.enemyProjectiles || run.eProj || run.enemyBullets || run.enemyShots, false, true);
        scanPool(run.projectiles || run.bullets || run.shots, false, false);
        scanPool(run.boss?.projectiles || run.boss?.shots, false, true);
        scanPool(run.hazards || run.telegraphs || run.aoes || run.dangerZones || run.beams || run.lasers, true, true);
        scanPool(run.boss?.hazards || run.boss?.telegraphs || run.boss?.aoes || run.boss?.beams || run.boss?.attacks, true, true);
        if (run.boss?.telegraph && Number.isFinite(run.boss.telegraph.x)) addZoneDodge(run.boss.telegraph.x, run.boss.telegraph.z, run.boss.telegraph.r ?? run.boss.telegraph.radius ?? 5);
        info.danger = danger;
      } catch {}
    }

    // ---- Shrine / Legendary Boss Special Attack Shape Evasion (runs even at full HP since Shrine specials can one-shot!) ----
    // Handles: Safe Calm Bubbles (Psystrike), Rotating Multi-Arm Sweeps, Sweeping Beams, Flame Cones, Expanding Shockwave Jumps, Hazard Pools/Twisters & Wall-Safe Giant Circles!
    if (cfg.shrineBossEvade !== false && (bossIdx >= 0 || run.sanctuary?.boss || run.boss?.alive)) {
      try {
        const sb = run.sanctuary?.boss || run.boss;
        const bndS = getArenaBounds(run);
        const sbx = (bossIdx >= 0 && en.alive[bossIdx]) ? en.x[bossIdx] : (Number.isFinite(sb?.bx) ? sb.bx : 0);
        const sbz = (bossIdx >= 0 && en.alive[bossIdx]) ? en.z[bossIdx] : (Number.isFinite(sb?.bz) ? sb.bz : 0);
        const wrapAng = (a) => Math.atan2(Math.sin(a), Math.cos(a));
        // 1) Safe Calm Bubbles (Mewtwo Psystrike / arena-wide blast): rush straight inside the nearest safe bubble!
        if (Array.isArray(sb?.bubbles) && sb.bubbles.length > 0) {
          let bestB = null, bestBD = Infinity;
          for (const bub of sb.bubbles) {
            if (!bub || !Number.isFinite(bub.x) || !Number.isFinite(bub.z)) continue;
            const db = Math.hypot(bub.x - p.x, bub.z - p.z);
            if (db < bestBD) { bestBD = db; bestB = bub; }
          }
          if (bestB) {
            state.goalTier = 0;
            state.target = 'Shrine Evade: Safe Bubble';
            state.primaryPos = { x: bestB.x, z: bestB.z };
            if (bestBD > 1.2) {
              info.inTelegraph = true;
              return [(bestB.x - p.x) / bestBD, (bestB.z - p.z) / bestBD];
            }
            return null; // Already safe inside Calm Bubble!
          }
        }
        // 2) Rotating Multi-Arm Sweep (boss.sweep = { t, a, spd, arms }): rotate tangentially WITH sweep direction (or jump if arm is close)
        if (sb?.sweep && Number.isFinite(sb.sweep.a)) {
          const arms = Math.max(1, Math.min(8, Math.round(sb.sweep.arms || 3)));
          const pAng = Math.atan2(p.z - sbz, p.x - sbx);
          const pDist = Math.hypot(p.x - sbx, p.z - sbz);
          if (pDist > 1.5 && pDist < 34) {
            let minDiff = Infinity, nearDiff = 0;
            for (let k = 0; k < arms; k++) {
              const armA = sb.sweep.a + (k * Math.PI * 2) / arms;
              const diff = wrapAng(pAng - armA);
              if (Math.abs(diff) < minDiff) { minDiff = Math.abs(diff); nearDiff = diff; }
            }
            if (minDiff < 0.52) { // Within ~30° of a sweeping laser/leaf arm
              const sgn = (sb.sweep.spd || 1) >= 0 ? 1 : -1;
              const tanA = pAng + sgn * (Math.PI / 2);
              const str = minDiff < 0.25 ? 8.5 : 4.5;
              rx += Math.cos(tanA) * str;
              rz += Math.sin(tanA) * str;
              info.inTelegraph = true;
              if (minDiff < 0.24) info.wantWaveJump = true;
            }
          }
        }
        // 3) Sweeping Single Beam (boss.beam = { t, a0, dir }): sidestep tangentially ahead of beam sweep
        if (sb?.beam && Number.isFinite(sb.beam.a0)) {
          const prog = 1 - Math.max(0, sb.beam.t || 0) / 2.2;
          const bAng = sb.beam.a0 + (sb.beam.dir || 1) * 3.5 * Math.min(1, Math.max(0, prog));
          const pAng = Math.atan2(p.z - sbz, p.x - sbx);
          const diff = Math.abs(wrapAng(pAng - bAng));
          if (diff < 0.45 && Math.hypot(p.x - sbx, p.z - sbz) < 28) {
            const sgn = (sb.beam.dir || 1) >= 0 ? 1 : -1;
            const tanA = pAng + sgn * (Math.PI / 2);
            rx += Math.cos(tanA) * 8.0;
            rz += Math.sin(tanA) * 8.0;
            info.inTelegraph = true;
          }
        }
        // 4) Flamethrower / Cone Sector (boss.flame = { t, a0, a1 }): exit out the nearest cone edge (wall-aware)
        if (sb?.flame && Number.isFinite(sb.flame.a0) && Number.isFinite(sb.flame.a1)) {
          const pAng = Math.atan2(p.z - sbz, p.x - sbx);
          const pDist = Math.hypot(p.x - sbx, p.z - sbz);
          const mid = sb.flame.a0 + wrapAng(sb.flame.a1 - sb.flame.a0) * 0.5;
          const halfSpan = Math.abs(wrapAng(sb.flame.a1 - sb.flame.a0)) * 0.5 + 0.22;
          const dMid = wrapAng(pAng - mid);
          if (pDist < 24 && Math.abs(dMid) < halfSpan) {
            const exitSgn = dMid >= 0 ? 1 : -1;
            const tanA = pAng + exitSgn * (Math.PI / 2);
            rx += Math.cos(tanA) * 7.8;
            rz += Math.sin(tanA) * 7.8;
            info.inTelegraph = true;
          }
        }
        // 5) Expanding Ground Shockwave Rings (boss.waves): jump cleanly over incoming rings!
        if (Array.isArray(sb?.waves)) {
          for (const w of sb.waves) {
            if (!w || !Number.isFinite(w.x) || !Number.isFinite(w.z) || !Number.isFinite(w.r)) continue;
            const dw = Math.hypot(p.x - w.x, p.z - w.z);
            if (dw > 1.2 && Math.abs(dw - w.r) < 3.6) {
              info.wantWaveJump = true;
              info.hazardNear = true;
            }
          }
        }
        // 6) Persistent Hazard Pools & Twisters (boss.pools / boss.twisters) + Giant Ground Circles (vfx.ground)
        const dodgeBigCircle = (cx, cz, rad) => {
          if (!Number.isFinite(cx) || !Number.isFinite(cz) || !(rad > 0)) return;
          const ox = p.x - cx, oz = p.z - cz, dist = Math.hypot(ox, oz);
          if (dist >= rad + 2.4) return;
          let ux = dist > 0.1 ? ox / dist : (-p.x / (Math.hypot(p.x, p.z) || 1));
          let uz = dist > 0.1 ? oz / dist : (-p.z / (Math.hypot(p.x, p.z) || 1));
          if (rad >= 7.0 && bndS.lim > 0 && isPastWall(cx + ux * (rad + 2.5), cz + uz * (rad + 2.5), bndS, 0.90)) {
            let bestR = null, bestRD = Infinity;
            for (let k = 0; k < 12; k++) {
              const ang = (k / 12) * Math.PI * 2;
              const ex = cx + Math.cos(ang) * (rad + 2.5), ez = cz + Math.sin(ang) * (rad + 2.5);
              if (isPastWall(ex, ez, bndS, 0.90)) continue;
              const dRim = Math.hypot(ex - p.x, ez - p.z);
              if (dRim < bestRD) { bestRD = dRim; bestR = [ex - p.x, ez - p.z]; }
            }
            if (bestR) { const rl = Math.hypot(bestR[0], bestR[1]) || 1; ux = bestR[0] / rl; uz = bestR[1] / rl; }
          }
          const str = dist < rad ? 7.8 : 3.2 * (1 - (dist - rad) / 2.4);
          rx += ux * str; rz += uz * str;
          if (dist < rad + 0.5) info.inTelegraph = true;
        };
        if (Array.isArray(sb?.pools)) for (const plO of sb.pools) dodgeBigCircle(plO.x, plO.z, plO.r || 4.8);
        if (Array.isArray(sb?.twisters)) for (const tw of sb.twisters) dodgeBigCircle(tw.x, tw.z, tw.r || 3.5);
        const gList = run.vfx?.ground?.list || run.vfx?.ground?.active;
        if (Array.isArray(gList)) {
          for (let i = 0; i < Math.min(gList.length, 40); i++) {
            const g = gList[i];
            if (!g || (g.life != null && g.life <= 0)) continue;
            const sz = Number(g.size || 0);
            if (sz >= 14 && sz < 55) dodgeBigCircle(g.x, g.z, sz * 0.5); // Giant ground telegraph circles (r = 7m..27m)
          }
        }
      } catch {}
    }
    state.subTarget = '';                        // Clear secondary goal each frame unless actively used
    state.subPos = null;
    state.primaryPos = null;
    state.nextTarget = '';
    state.nextPos = null;

    // ---- Secondary Priority Goal Picker (reused during Ult retreat, Low-HP flee, Portal camping, combat/roam sweeps, & traveling to overarching goals) ----
    // Finds the best safe, quick interactable or pickup that fits within the primary action's safety/corridor constraints.
    // Pre-compute local XP cluster density bonus once per frame so secondary XP sweeps vacuum dense piles first.
    const xpClusterBonus = new Map();
    if (cfg.getLoot && cfg.xpClusters !== false && pkCount && xpOnGround >= 4) {
      const xpNear = [];
      for (let i = 0; i < pkCount.n; i++) {
        if (!pkCount.alive[i] || PICKUP_KINDS[pkCount.kind[i]] !== 'xp') continue;
        const xd = Math.hypot(pkCount.x[i] - p.x, pkCount.z[i] - p.z);
        if (xd <= 26 && xpNear.length < 60) xpNear.push({ i, x: pkCount.x[i], z: pkCount.z[i] });
      }
      if (xpNear.length >= 4) {
        for (let a = 0; a < xpNear.length; a++) {
          let nb = 0;
          const ax = xpNear[a].x, az = xpNear[a].z;
          for (let b = 0; b < xpNear.length; b++) {
            if (a !== b && Math.hypot(xpNear[b].x - ax, xpNear[b].z - az) <= 4.5) nb++;
          }
          if (nb >= 3) xpClusterBonus.set(xpNear[a].i, 1 + Math.min(1.8, nb * 0.28));
        }
      }
    }
    const useSecGoal = cfg.secondaryGoal !== false;
    const ia0 = run.interactables;
    const portalObj = cfg.portal && (run.stageCleared || isInOvertime(run)) ? (ia0?.list || []).find((o) => o.kind === 'portal' && !o.used) : null;
    const findSecondaryTarget = (opts) => {
      if (!useSecGoal && !opts?.ignoreToggle) return null;
      const {
        mode = 'corridor',
        dirX = 0, dirZ = 0, minDot = 0.2,
        anchorX = 0, anchorZ = 0, maxAnchorDist = Infinity,
        goalX = 0, goalZ = 0, maxDetour = 14,
        maxDist = 28, maxCrowd = 2, onlyHeal = false, highValueOnly = false, pickupsOnly = false,
      } = opts || {};
      const goalD = mode === 'corridor' ? Math.hypot(goalX - p.x, goalZ - p.z) : 0;
      const goalUx = goalD > 0.1 ? (goalX - p.x) / goalD : 0;
      const goalUz = goalD > 0.1 ? (goalZ - p.z) / goalD : 0;
      const curDir = cfg.smoothMove !== false ? state.smoothDir : null;
      const coneDeg = Math.max(25, Math.min(120, Number(cfg.secGoalConeDeg) || 65));
      const coneCos = Math.cos(coneDeg * Math.PI / 180);
      const prevSub = state.lastSubPos;
      // Strict 2-tier separation: Tier A (interactables + high-value pickups) ALWAYS beats Tier B (coins & XP)
      let secMain = null, secMainScore = Infinity;
      const needHealSec = !!(onlyHeal || lowHp || state.wantHeal || hurt || (cfg.goalMode === 'heal' && hp < 0.96));
      let secAmb = null, secAmbScore = Infinity;
      const evalCand = (x, z, w, label) => {
        if (!(w > 0)) return;
        const isHealthyHeal = label === 'heal' && !needHealSec;
        const isCoinXp = label === 'coin' || label === 'xp' || isHealthyHeal;
        const isAmbient = SECONDARY_ONLY_PICKUPS.has(label) || isHealthyHeal;
        const d = Math.hypot(x - p.x, z - p.z);
        if (d < (isCoinXp ? 1.2 : 0.8) || d > maxDist) return;
        const cr = crowd(x, z);
        if (cr > maxCrowd) return;
        if (highValueOnly && isCoinXp) return;
        const uxC = (x - p.x) / d, uzC = (z - p.z) / d;
        if (mode === 'retreat' || (mode === 'flee' && (dirX || dirZ))) {
          const dot = uxC * dirX + uzC * dirZ;
          if (dot < minDot) return;
        }
        if (mode === 'camp') {
          if (Math.hypot(x - anchorX, z - anchorZ) > maxAnchorDist) return;
        }
        let detour = 0;
        if (mode === 'corridor') {
          // Strict forward-cone check: secondary goals must lie in front of the player toward Goal #1 (never turn around!)
          const gDot = uxC * goalUx + uzC * goalUz;
          const inReach = d <= (isAmbient ? 4.5 : 6.0);
          const reqCos = inReach ? Math.min(coneCos, 0.25) : coneCos; // Even close items must be in front (<=75°), never behind!
          if (gDot < reqCos) return;
          if (!inReach) {
            if (d >= goalD - 1.5) return;        // Never overshoot past the main goal
            const toGoal = Math.hypot(goalX - x, goalZ - z);
            detour = d + toGoal - goalD;
            const effDetour = isAmbient ? Math.min(maxDetour, 9.0) : maxDetour;
            if (detour > effDetour) return;
          }
        } else if (mode === 'free' && isCoinXp && curDir) {
          // Soft forward preference in free mode so individual orbs behind us don't cause 180° turns
          const hDot = uxC * curDir[0] + uzC * curDir[1];
          if (hDot < -0.25 && d < 6) return;
        }
        let sc = (d + 2 + detour * 1.5) / w * (1 + 0.5 * cr);
        if (isAmbient && curDir) {
          const hDot = uxC * curDir[0] + uzC * curDir[1];
          if (hDot >= 0.35) sc *= 0.88;
          else if (hDot < -0.35) sc *= 1.2;
        }
        // Secondary hysteresis: 30% discount for current secondary target to prevent jittery target switching
        if (prevSub && prevSub.label === label && Math.hypot(prevSub.x - x, prevSub.z - z) < 1.8) sc *= 0.70;
        if (isCoinXp) {
          if (sc < secAmbScore) { secAmbScore = sc; secAmb = { x, z, d, label }; }
        } else {
          if (sc < secMainScore) { secMainScore = sc; secMain = { x, z, d, label }; }
        }
      };
      // 1) Quick safe map interactables (chests, bonk, berries, cages, rocks — never altars/pillars/NPC modals during flee/retreat/corridor)
      if (!pickupsOnly) for (const o of ia0?.list || []) {
        if (!o || o.used || o.kind === 'portal' || o.kind === 'boss' || o.kind === 'shrine') continue;
        if (isStayInteractable(o) || NPC_KINDS.has(o.kind)) continue;
        if (onlyHeal && o.kind !== 'berry') continue;
        if ((mode === 'flee' || mode === 'retreat') && (o.kind === 'cursed' || o.kind === 'cursedchest' || o.kind === 'rhydon' || o.kind === 'greed')) continue;
        let w = objectWeight(run, o);
        if (!(w > 0)) continue;
        if (o.kind === 'berry' && hp < 0.75) w = Math.max(w, 18);
        evalCand(o.x, o.z, w * 1.15, o.kind);
      }
      // 2) Ground pickups: high-value pickups go into Tier A; coins & XP go strictly into Tier B (lowest priority!)
      const pkSec = run.pickups;
      const useField = cfg.xpDensityField !== false;
      if (cfg.getLoot && pkSec) {
        for (let i = 0; i < pkSec.n; i++) {
          if (!pkSec.alive[i]) continue;
          const kind = PICKUP_KINDS[pkSec.kind[i]];
          if (onlyHeal && kind !== 'heal') continue;
          if (useField && (kind === 'coin' || kind === 'xp' || (kind === 'heal' && !needHealSec))) continue; // Handled below by smooth Density-Field steering ONLY if Tier A is empty
          if (kind === 'heal' && !needHealSec && hp >= 0.99) continue; // Ignore useless heal orbs at full HP
          const magMinSec = Number.isFinite(+cfg.smartMagnetMinXp) ? Math.max(0, Math.round(+cfg.smartMagnetMinXp)) : 150;
          if (kind === 'magnet' && cfg.smartMagnet && !run.stageCleared && (run.stageTime || 0) < 510 && !(magMinSec > 0 && xpOnGround >= magMinSec)) continue;
          let w = PICKUP_W[kind] ?? 2;
          if (kind === 'heal') w = hp < 0.55 ? 20 : hp < 0.8 ? 8 : 1;
          else if (kind === 'coin' && cfg.goalMode === 'gold') w = 14;
          else if (kind === 'xp') w = (cfg.xpW || 0) * ((fpEarly.needsLeveling && fpEarly.urgency > 0.1) ? (1 + fpEarly.urgency * 0.9) : 1) * (xpClusterBonus.get(i) || 1);
          evalCand(pkSec.x[i], pkSec.z[i], w, kind);
        }
      }
      // Tier A (real interactables & high-value pickups) ALWAYS wins over coins & XP!
      if (secMain) return secMain;
      if (onlyHeal || highValueOnly || !cfg.getLoot || !pkSec) return secAmb;
      // 3) Smooth Forward-Biased Density Field for Coins & XP (prevents circular tail-chasing!)
      if (useField) {
        const fieldR = Math.min(maxDist, Math.max(8, Math.min(35, Number(cfg.xpDensityRadius) || 18)));
        const fwdX = mode === 'corridor' ? goalUx : ((mode === 'retreat' || mode === 'flee') && (dirX || dirZ)) ? dirX : (curDir ? curDir[0] : 0);
        const fwdZ = mode === 'corridor' ? goalUz : ((mode === 'retreat' || mode === 'flee') && (dirX || dirZ)) ? dirZ : (curDir ? curDir[1] : 0);
        const hasFwd = Math.hypot(fwdX, fwdZ) > 0.5;
        let sumW = 0, sumX = 0, sumZ = 0, sumUx = 0, sumUz = 0, coinMass = 0, xpMass = 0, cnt = 0;
        const xpBaseW = (cfg.xpW || 0) > 0 ? Math.max(0.25, (cfg.xpW || 0) * 0.5) * ((fpEarly.needsLeveling && fpEarly.urgency > 0.1) ? (1 + fpEarly.urgency * 0.6) : 1) : 0;
        const coinBaseW = cfg.goalMode === 'gold' ? 3.2 : 1.35;
        for (let i = 0; i < pkSec.n; i++) {
          if (!pkSec.alive[i]) continue;
          const kind = PICKUP_KINDS[pkSec.kind[i]];
          const isFieldHeal = kind === 'heal' && !needHealSec && hp < 0.99;
          if (kind !== 'coin' && kind !== 'xp' && !isFieldHeal) continue;
          const baseW = kind === 'coin' ? coinBaseW : kind === 'xp' ? xpBaseW : (hp < 0.8 ? 1.6 : 0.5);
          if (!(baseW > 0)) continue;
          const ox = pkSec.x[i] - p.x, oz = pkSec.z[i] - p.z;
          const d = Math.hypot(ox, oz);
          if (d < 1.3 || d > fieldR) continue;   // Ignore orbs already under our feet so we never spin in place
          if (mode === 'camp' && Math.hypot(pkSec.x[i] - anchorX, pkSec.z[i] - anchorZ) > maxAnchorDist) continue;
          if (crowd(pkSec.x[i], pkSec.z[i]) > maxCrowd) continue;
          const ux = ox / d, uz = oz / d;
          const dot = hasFwd ? (ux * fwdX + uz * fwdZ) : 1;
          if (mode === 'corridor') {
            if (dot < coneCos) continue;         // Strict forward cone: never turn around for XP/coins!
            if (d >= goalD - 1.5) continue;
            const det = d + Math.hypot(goalX - pkSec.x[i], goalZ - pkSec.z[i]) - goalD;
            if (det > Math.min(maxDetour, 9.0)) continue;
          } else if (mode === 'retreat' || (mode === 'flee' && (dirX || dirZ))) {
            if (dot < minDot) continue;
          }
          const kDist = 1 / (1 + (d / (fieldR * 0.45)) * (d / (fieldR * 0.45)));
          const kFwd = hasFwd ? Math.max(0.06, 0.3 + 0.7 * Math.max(0, dot)) : 1;
          const mass = baseW * kDist * kFwd;
          sumW += mass; sumX += pkSec.x[i] * mass; sumZ += pkSec.z[i] * mass;
          sumUx += ux * mass; sumUz += uz * mass;
          if (kind === 'coin') coinMass += mass; else xpMass += mass;
          cnt++;
        }
        if (cnt > 0 && sumW > 0) {
          const cx = sumX / sumW, cz = sumZ / sumW;
          const cDist = Math.hypot(cx - p.x, cz - p.z);
          const gLen = Math.hypot(sumUx, sumUz);
          let tx = cx, tz = cz, td = cDist;
          // If orbs surround us so centroid sits near our feet, project cleanly along the forward-biased density gradient instead of spinning!
          if (cDist < 3.5 && gLen > 1e-3) {
            const look = Math.min(fieldR * 0.65, 7.5);
            tx = p.x + (sumUx / gLen) * look;
            tz = p.z + (sumUz / gLen) * look;
            td = look;
          }
          if (td >= 1.2) {
            return { x: tx, z: tz, d: td, label: coinMass >= xpMass ? 'coin' : 'xp' };
          }
        }
        return null;
      }
      return secAmb;
    };

    // ---- Stay at Portal (emergency exit ALWAYS runs first; Portal Camp ALWAYS stays Goal #1) ----
    const inOtPortal = isInOvertime(run);
    if (inOtPortal && !state.overtimeStartAt) state.overtimeStartAt = performance.now();
    const otCapMin = Math.max(0, Math.min(60, Math.floor(+cfg.overtimeMaxMin || 0)));
    const otElapsedSec = inOtPortal && state.overtimeStartAt
      ? Math.max((typeof run.overtimeTime === 'number' && run.overtimeTime > 0) ? run.overtimeTime : 0, (performance.now() - state.overtimeStartAt) / 1000)
      : 0;
    const otTimedOut = !!(otCapMin > 0 && inOtPortal && otElapsedSec >= otCapMin * 60);
    const collapseIn = (cfg.smartCollapse !== false && typeof run.collapseIn === 'function') ? run.collapseIn() : Infinity;
    const healK = (cfg.smartCollapse !== false && typeof run.tideHealK === 'function') ? run.tideHealK() : 1;
    const collapseUrgent = !!(cfg.smartCollapse !== false && ((Number.isFinite(collapseIn) && collapseIn <= 12) || (Number.isFinite(healK) && healK <= 0.35 && hp <= 0.55)));
    if ((!run.stageCleared && !inOtPortal) || !portalObj) { state.portalEscape = false; state.portalCamp = false; }
    else if ((wantsPortalCamp(run) || inOtPortal || otTimedOut || collapseUrgent) && !needStartOvertime(run)) {
      if (!state.portalEscape && (hp * 100 <= cfg.portalLeaveHp || otTimedOut || collapseUrgent)) {
        state.portalEscape = true;
        state.portalCamp = false;
        log(otTimedOut
          ? `Overtime ${otCapMin}m cap reached, cashing out via portal!`
          : collapseUrgent
            ? (Number.isFinite(collapseIn) && collapseIn <= 12 ? `Swarm collapse in ${Math.max(0, Math.round(collapseIn))}s — rushing portal!` : `Heal throttled (${Math.round(healK * 100)}%) at ${Math.round(hp * 100)}% HP — leaving via portal!`)
            : `HP ${Math.round(hp * 100)}% <= ${cfg.portalLeaveHp}%, leaving via portal!`);
      }
      // Emergency portal exit: override low-HP flee & Ult retreat and rush straight into the portal
      if (state.portalEscape) {
        const pdx = portalObj.x - p.x, pdz = portalObj.z - p.z, pd = Math.hypot(pdx, pdz) || 1;
        info.escaping = true;
        state.goalTier = 0;
        state.target = 'portal';
        state.primaryPos = { x: portalObj.x, z: portalObj.z };
        // Slight dodging only while far from portal; within 4m push straight onto the portal so enemies can't body-block exit
        const dodgeK = pd > 4 ? 0.5 : 0;
        const dx = pdx / pd + rx * dodgeK, dz = pdz / pd + rz * dodgeK;
        const len = Math.hypot(dx, dz);
        return len > 1e-3 ? [dx / len, dz / len] : null;
      }
    }

    // Preserve high-value live encounters (Wild Catch Pokémon, Friend Ball Alpha, Shiny, Treasure, Recruitable Alpha, Active Boss)
    // so survival actions (Low-HP flee / heal / retreat) demote them to Goal #2 instead of dropping them completely!
    const priorityEncounter = (() => {
      if (capturing) {
        if (capIdx >= 0 && en.alive[capIdx]) return { x: en.x[capIdx], z: en.z[capIdx], label: 'Catch Pokémon: throw Poké Ball', urgentCatch: true };
        if (amigoPos) return { x: amigoPos.x, z: amigoPos.z, label: 'Catch Alpha: throw Friend Ball', urgentCatch: true };
        if (capFight >= 0 && en.alive[capFight]) return { x: en.x[capFight], z: en.z[capFight], label: 'Catch Pokémon: weaken' };
        if (alphaIdx >= 0 && en.alive[alphaIdx]) return { x: en.x[alphaIdx], z: en.z[alphaIdx], label: 'Catch Alpha: defeat' };
      }
      if (bossIdx >= 0 && en.alive[bossIdx]) return { x: en.x[bossIdx], z: en.z[bossIdx], label: 'Fight Boss (Stage Progress)' };
      let bestH = null, bestW = 0, bestD = Infinity;
      const wantAlpha = cfg.getMons && !teamFull(run);
      for (const h of hunts) {
        const isHigh = h[1] >= 8 || (wantAlpha && ((en.flags?.[h[0]] || 0) & 2));
        if (!isHigh) continue;
        const hd0 = Math.hypot(en.x[h[0]] - p.x, en.z[h[0]] - p.z);
        if (h[1] > bestW || (h[1] === bestW && hd0 < bestD)) { bestW = h[1]; bestD = hd0; bestH = h; }
      }
      if (bestH) return { x: en.x[bestH[0]], z: en.z[bestH[0]], label: bestH[2] };
      return null;
    })();

    // ---- Just summoned boss / retreated from Ult: move away safely (when Portal Camping, Portal Camp stays Goal #1 and Ult retreat is Goal #2 tethered to portal!) ----
    if (state.escapeFrom && performance.now() < state.escapeFrom.until) {
      const ex = p.x - state.escapeFrom.x, ez = p.z - state.escapeFrom.z, ed = Math.hypot(ex, ez) || 1;
      let ux = ex / ed, uz = ez / ed;
      if (ed < 0.5) { ux = -p.x / (Math.hypot(p.x, p.z) || 1); uz = -p.z / (Math.hypot(p.x, p.z) || 1); } // Standing right on summon point: run toward map center
      info.escaping = true;
      state.goalTier = 0;
      if (state.portalCamp && portalObj) {
        // Portal Camp remains Goal #1; Ult retreat is only a tethered Secondary Goal so we never leave the portal!
        state.target = 'Portal Camp';
        state.primaryPos = { x: portalObj.x, z: portalObj.z };
        if (useSecGoal) state.subTarget = state.escapeFrom.label || 'Retreating after Ult';
        const px0 = portalObj.x - p.x, pz0 = portalObj.z - p.z, pd0 = Math.hypot(px0, pz0) || 1;
        const ptx = px0 / pd0, ptz = pz0 / pd0;
        const pW = pd0 > 8 ? 0.8 : 0.45;
        const rW = pd0 > 8 ? 0.3 : 0.55;
        const bx = ptx * pW + ux * rW + rx * 0.6, bz = ptz * pW + uz * rW + rz * 0.6;
        const bl = Math.hypot(bx, bz);
        return bl > 1e-3 ? [bx / bl, bz / bl] : [ptx, ptz];
      }
      state.target = state.escapeFrom.label || 'Retreating after summon';
      const sec = findSecondaryTarget({ mode: 'retreat', dirX: ux, dirZ: uz, minDot: 0.2, maxDist: 26, maxCrowd: lowHp ? 0 : 1, onlyHeal: lowHp });
      if (sec) {
        state.subTarget = sec.label;
        state.subPos = { x: sec.x, z: sec.z };
        if (priorityEncounter && (!state.nextTarget)) {
          state.nextTarget = priorityEncounter.label;
          state.nextPos = { x: priorityEncounter.x, z: priorityEncounter.z };
        }
        const sx = (sec.x - p.x) / (sec.d || 1), sz = (sec.z - p.z) / (sec.d || 1);
        const bx = ux * 0.65 + sx * 0.55 + rx * 0.6, bz = uz * 0.65 + sz * 0.55 + rz * 0.6;
        const bl = Math.hypot(bx, bz);
        if (bl > 1e-3) return [bx / bl, bz / bl];
      } else if (useSecGoal && priorityEncounter) {
        state.subTarget = priorityEncounter.label;
        state.subPos = { x: priorityEncounter.x, z: priorityEncounter.z };
      }
      return [ux, uz];
    }

    // ---- Survival protection: HP below threshold with nearby enemies -> heal or flee safely toward a secondary goal ----
    const bnd0 = getArenaBounds(run);
    const lim0 = bnd0.lim || 1e9;
    const fleeAt = bossIdx >= 0 ? Math.max(cfg.fleeHp, 45) : cfg.fleeHp; // Start fleeing at >=45% HP during boss fights
    const effFleeAt = state.portalCamp ? Math.min(fleeAt, cfg.portalLeaveHp) : fleeAt; // While camping at portal, let portalLeaveHp exit before fleeing away
    if (cfg.flee && hp < effFleeAt / 100 && nearD < 15) {
      info.fleeing = true;
      state.goalTier = 0;
      updateRunTempo(run, hp, fpEarly, true);
      if (state.altar) banAltar(state.altar.o, 'low HP, fleeing');  // Abandon altar charge if fleeing
      // 1) Safe heal pickup (heal orb / berry with no nearby enemies) within 25m -> go grab it
      let hx = 0, hz = 0, hd = Infinity;
      const tryHeal = (x, z) => { const d = Math.hypot(x - p.x, z - p.z); if (d < 25 && d < hd && crowd(x, z) === 0) { hd = d; hx = x; hz = z; } };
      const pk0 = run.pickups;
      if (pk0) for (let i = 0; i < pk0.n; i++) if (pk0.alive[i] && PICKUP_KINDS[pk0.kind[i]] === 'heal') tryHeal(pk0.x[i], pk0.z[i]);
      for (const o of run.interactables?.list || []) if (o.kind === 'berry' && !o.used) tryHeal(o.x, o.z);
      let fx, fz;
      if (hd < Infinity) {
        fx = (hx - p.x) / hd; fz = (hz - p.z) / hd;
        state.target = 'Low HP: seeking heal';
        state.primaryPos = { x: hx, z: hz };
        if (useSecGoal && priorityEncounter) {
          state.subTarget = priorityEncounter.label;
          state.subPos = { x: priorityEncounter.x, z: priorityEncounter.z };
        }
      } else {
        // 2) No close heal -> evaluate 16 directions, softly guided toward known untouched Berry (Stage Memory), live Wild Catch / Shiny / Boss (stay within range), safe secondary target, or Portal
        let memBerry = null, mbD = 75;
        for (const b of stageMem.berries || []) {
          const d = Math.hypot(b.x - p.x, b.z - p.z);
          if (d >= 20 && d < mbD && crowd(b.x, b.z) === 0) { mbD = d; memBerry = { x: b.x, z: b.z, d, label: 'Known Berry' }; }
        }
        const fleeSec = findSecondaryTarget({ mode: 'flee', maxDist: 30, maxCrowd: 0 });
        const encFar = priorityEncounter && Math.hypot(priorityEncounter.x - p.x, priorityEncounter.z - p.z) > 12 ? priorityEncounter : null;
        const fleeGuide = memBerry || encFar || fleeSec || (portalObj && Math.hypot(portalObj.x - p.x, portalObj.z - p.z) > 10 ? { x: portalObj.x, z: portalObj.z, label: 'portal' } : null);
        let fgx = 0, fgz = 0;
        if (fleeGuide) {
          const gd = Math.hypot(fleeGuide.x - p.x, fleeGuide.z - p.z) || 1;
          fgx = (fleeGuide.x - p.x) / gd; fgz = (fleeGuide.z - p.z) / gd;
        }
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
          for (const ahead of [10, 25]) {                                  // Penalize directions heading into map/shrine edges
            const ax = p.x + ux * ahead, az = p.z + uz * ahead;
            if (isPastWall(ax, az, bnd0, 0.85)) t += ahead === 10 ? 6 : 3;
          }
          const pr = Math.hypot(p.x, p.z) / lim0;                          // Near map edge: strongly bias back toward center
          if (pr > 0.6) t -= ((-p.x * ux - p.z * uz) / (Math.hypot(p.x, p.z) || 1)) * (pr - 0.6) * 8;
          // Gentle tie-breaker toward safe secondary target (never overrides enemy danger or edge penalties)
          if (fleeGuide) t -= (fgx * ux + fgz * uz) * 0.55;
          if (t < bestT) { bestT = t; fx = ux; fz = uz; }
        }
        state.target = 'Low HP: fleeing';
        // Preserve Wild Catch / Shiny / Boss as Goal #2 during flee (unless actively scooping a safe heal in the escape cone, in which case keep it as Next)
        const fleeSecIsHeal = !!(fleeSec && (fleeSec.label === 'heal' || fleeSec.label === 'berry'));
        if (useSecGoal && fleeSec && (fleeSecIsHeal || !priorityEncounter) && (fgx * fx + fgz * fz) >= 0.45) {
          state.subTarget = fleeSec.label;
          state.subPos = { x: fleeSec.x, z: fleeSec.z };
          if (priorityEncounter) { state.nextTarget = priorityEncounter.label; state.nextPos = { x: priorityEncounter.x, z: priorityEncounter.z }; }
          if (fleeSec.d <= 14) { fx = fx * 0.55 + fgx * 0.45; fz = fz * 0.55 + fgz * 0.45; }
        } else if (useSecGoal && priorityEncounter) {
          state.subTarget = priorityEncounter.label;
          state.subPos = { x: priorityEncounter.x, z: priorityEncounter.z };
        } else if (useSecGoal && fleeGuide && (fgx * fx + fgz * fz) >= 0.5) {
          state.subTarget = fleeGuide.label;
          state.subPos = { x: fleeGuide.x, z: fleeGuide.z };
        }
      }
      const dx = fx + rx * 2, dz = fz + rz * 2;  // Layer 2x enemy repulsion on top
      const len = Math.hypot(dx, dz);
      return len > 1e-3 ? [dx / len, dz / len] : null;
    }

    // Priority 2: Summon boss at bossAtMin / fuse moves before leaving / enter portal after boss -> skip ult dive and altars
    const fp = getFusionPlan(run);
    const billMaxTime = fp.fuseActive ? 588 : 560;
    const srBillOk = isSpeedrun() && cfg.speedrunUseBillNear !== false;
    const billObj = (!isSpeedrun() || srBillOk) && cfg.useNpc && (run.stageTime || 0) < billMaxTime && fp.canFuseNow ?
      (run.interactables?.list || []).find((o) => o.kind === 'bill' && objectWeight(run, o) > 0) : null; // Moves ready to fuse and Bill's Machine is on the map (within speedrunBillDist in Speedrun)
    // Basic Boss-Convergence Path Planner:
    //   Before boss summon: clear far-from-boss sectors first, then smoothly funnel exploration & looting into the boss-containing region as bossStartSec(run) nears.
    //   After boss defeat: converge remaining exploration/looting toward the exit portal as zone time runs down.
    const iaAll = run.interactables?.list || [];
    const bossAnchor = (!run.bossSpawned && cfg.bossAt3 && !isEndless(run) && !run.tower && !run.expedition)
      ? iaAll.find((o) => (o.kind === 'boss' || o.kind === 'shrine') && !o.used) || null
      : null;
    const goalAnchor = bossAnchor || (run.stageCleared && portalObj ? portalObj : null);
    const anchorProgress = bossAnchor
      ? Math.max(0, Math.min(1, (run.stageTime || 0) / Math.max(60, bossStartSec(run))))
      : (run.stageCleared && portalObj ? Math.max(0.45, Math.min(1, ((run.stageTime || 0) - 360) / 195)) : 0);

    // 5x5 sector exploration helper (visited cells updated at top of steer() via updateExplored)
    const expTotal = state.exploredTotal || 25;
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
    const clearExplore = !!(cfg.exploreAfterClear && !state.portalCamp && state.stageHadEnemies && livingEnemyCount === 0
      && state.enemiesClearedSince && (nowDmg - state.enemiesClearedSince >= 1500) && !bossInField && !capturing
      && !(cfg.noExploreSanctuary && isSanctuary(run)));
    const exploreAllowed = !!((cfg.exploreMap || clearExplore) && !(cfg.noExploreSanctuary && isSanctuary(run)));
    const nextSector = (exploreAllowed || (fp.fuseActive && fp.canFuseNow && !billObj && !fp.billCooling && !fp.billUsedHere && !(cfg.noExploreSanctuary && isSanctuary(run)))) ? findNextSector() : null;
    if (exploreAllowed && !nextSector && state.exploredAllStage !== run.stage) {
      state.exploredAllStage = run.stage;
      log(`Explored whole map (Stage ${run.stage || 1})`);
    }
    const wantExploreMap = !!(!isSpeedrun() && exploreAllowed && nextSector && state.exploredAllStage !== run.stage && (run.stageTime || 0) < 560 && !(run.stageCleared && portalObj && !wantsPortalCamp(run)));
    const wantExploreForBill = !!(!isSpeedrun() && cfg.useNpc && !(cfg.noExploreSanctuary && isSanctuary(run)) && fp.canFuseNow && !billObj && !fp.billCooling && !fp.billUsedHere && (run.stageTime || 0) < 580 && !(run.stageCleared && portalObj && !wantsPortalCamp(run)) && (fp.rushBillNow || (fp.curveMode !== 'off' && fp.urgency >= 0.45)));
    const urgent = !!billObj || (wantExploreForBill && (fp.rushBillNow || fp.urgency >= 0.65)) || (cfg.bossAt3 && bossTime(run) && !run.bossSpawned && !run.stageCleared && !isInOvertime(run)) || state.portalCamp || state.portalEscape ||
      (cfg.portal && !wantsPortalCamp(run) && !isInOvertime(run) && run.stageCleared && !!portalObj);

    // ---- Priority 3: Ultimate dive: when Ult is ready and HP is healthy -> dive into densest cluster (fired in frame()), then retreat ----
    const u0 = run.ult, nowD = performance.now();
    if (!capturing && !urgent && !isSpeedrun() && !priorityEncounter && bossIdx < 0 && !isSanctuary(run) && cfg.autoUlt && cfg.ultDive && u0?.ready && u0.active <= 0 && hp >= 0.5 && nowD > (state.diveBanUntil || 0) &&
        !(info.bossD != null && info.bossD < 16) && (isEndless(run) || isInOvertime(run) || (run.stageTime || 0) < 570)) {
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


    // ---- Priority 4: Altars & Stand-to-Charge Pillars/Shards/Beacons: once inside the circle, finish charging to 100%; if aborted -> ban for 2 min ----
    // Skipped completely in Speedrun mode (temples/altars/pillars take too long to charge!)
    const nowA = performance.now(), iaList = run.interactables?.list || [];
    const srSkipAlt = isSpeedrun() && cfg.speedrunSkipAltars !== false;
    if ((capturing || srSkipAlt) && state.altar) state.altar = null;  // Yield to catching or Speedrun without banning
    const prePurple = !isSpeedrun() && state.purpleTarget && !run.bossSpawned && bossTime(run);    // Charging purple altar before boss summon
    if (urgent && state.altar && !(prePurple && state.altar.o === state.purpleTarget)) banAltar(state.altar.o, 'heading to boss/portal');
    if (!state.altar && !srSkipAlt && cfg.useMisc && !capturing && (!urgent || prePurple)) {           // Entered a stand-to-charge altar/pillar/shard circle -> lock onto it
      for (const o of iaList) {
        if (!isStayInteractable(o) || o.used || o.data?.sealed || (state.altarBan.get(o) || 0) > nowA) continue;
        if (isPurple(o) && !purpleOk(run)) continue;                          // Skip purple altars unless allowed
        if (Math.hypot(o.x - p.x, o.z - p.z) < (o.r || 3) + 0.5) {
          const curCh = o.charge ?? o.progress ?? 0;
          state.altar = { o, since: nowA, best: curCh, bestAt: nowA };
          log(`Started charging ${cn(o.kind)}`);
          break;
        }
      }
    }
    if (state.altar && !capturing) {
      const A = state.altar, o = A.o, ch = o.charge ?? o.progress ?? 0, st0 = run.stageTime || 0;
      if (ch > A.best + 0.005) { A.best = ch; A.bestAt = nowA; }
      if (o.used || ch >= 1 || !iaList.includes(o)) { state.altar = null; if (o.used || ch >= 1) log(`${cn(o.kind)} fully charged`); }
      else if (nowA - A.since > 60000) banAltar(o, 'not full after 60s');
      else if (nowA - A.bestAt > 12000) banAltar(o, 'no progress for 12s');
      else if (st0 >= 565 || (cfg.bossAt3 && bossTime(run) && !run.bossSpawned && st0 >= 540)) banAltar(o, 'running out of time');
      else {
        const r0 = o.r || 3, dx = o.x - p.x, dz = o.z - p.z, d = Math.hypot(dx, dz) || 1;
        let gx = 0, gz = 0;
        if (d > r0 * 0.45) { gx = dx / d * 1.5; gz = dz / d * 1.5; }   // Pull back toward center if drifting out
        const av = Math.hypot(rx, rz);                                  // Allow slight dodging near center
        if (av > 1e-3) { const k = Math.min(1, av) * (d < r0 * 0.45 ? 0.8 : 0.3); gx += rx / av * k; gz += rz / av * k; }
        state.goalTier = 3;
        state.target = `Charging ${cn(o.kind)} ${Math.round(ch * 100)}%`;
        const gl = Math.hypot(gx, gz);
        return gl > 0.05 ? [gx / gl, gz / gl] : null;
      }
    }

    // ---- Target selection: pick candidate with lowest (distance / weight * crowd penalty * boss-path bias) ----
    let best = null, bestCost = Infinity;
    let runnerUp = null, runnerCost = Infinity;
    const prevT = state.curTarget;               // Target selected on previous frame
    const pAnchorD = goalAnchor ? Math.hypot(goalAnchor.x - p.x, goalAnchor.z - p.z) : 0;
    // In Speedrun mode, bias immediately toward the Boss Shrine from t=0 (ramping 0.45 -> 1.0) so we loot Rocks/Balls on the way to the Boss!
    const anchorRamp = (isSpeedrun() && bossAnchor && pAnchorD > 14)
      ? Math.max(0.45, Math.min(1, (run.stageTime || 0) / Math.max(25, bossStartSec(run))))
      : ((goalAnchor && anchorProgress >= 0.45 && pAnchorD > 18) ? ((anchorProgress - 0.45) / 0.55) : 0);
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
      const cand = { x, z, d, label, stay, keep };
      if (cost < bestCost) {
        if (best && (best.label !== label || Math.hypot(best.x - x, best.z - z) > 4) && bestCost < runnerCost) {
          runnerCost = bestCost; runnerUp = best;
        }
        bestCost = cost; best = cand;
      } else if (cost < runnerCost && (!best || best.label !== label || Math.hypot(best.x - x, best.z - z) > 4)) {
        runnerCost = cost; runnerUp = cand;
      }
    };
    const ia = run.interactables;
    // ---- Forced targets: summon boss at 3 min left; enter portal after boss is defeated ----
    let forced = null; state.wantHeal = false;
    const nearestObj = (kinds) => {              // Nearest unused interactable of given kinds (any distance)
      let o0 = null, d0 = Infinity;
      for (const o of ia?.list || []) if (kinds.includes(o.kind) && !o.used) { const d = Math.hypot(o.x - p.x, o.z - p.z); if (d < d0) { d0 = d; o0 = o; } }
      return o0;
    };
    if (cfg.bossAt3 && bossTime(run) && !run.bossSpawned && !run.stageCleared) {
      // Require >= 65% HP before summoning (otherwise look for heals first); bypass HP check once stageTime >= 360s
      let g = null;                              // At 7 min: activate purple altar first (before 520s), then summon boss (skipped in Speedrun)
      if (!isSpeedrun() && (run.stageTime || 0) < 520 && !isFinal(run)) for (const o of ia?.list || []) if (isPurple(o) && !o.used && objectWeight(run, o) > 0 && (!g || Math.hypot(o.x - p.x, o.z - p.z) < Math.hypot(g.x - p.x, g.z - p.z))) g = o;
      state.purpleTarget = g;
      const o = nearestObj(['boss', 'shrine']);
      if (g) forced = { x: g.x, z: g.z, label: g.kind === 'greed' ? 'greed' : 'Purple Altar', stay: g.kind === 'altar' };
      // Unconditional summon threshold aligned with bossStartSec(run) (boss rewards far outweigh healing/looting)
      else if (o && (hp >= 0.65 || (run.stageTime || 0) >= bossStartSec(run))) forced = { x: o.x, z: o.z, label: o.kind };
      else if (o) state.wantHeal = true;
    } else if (cfg.portal && (run.stageCleared || isInOvertime(run)) && portalObj && !(isInOvertime(run) && !wantsPortalCamp(run) && !state.portalEscape)) {
      if (!state.clearedAt) state.clearedAt = performance.now();
      const sinceClear = performance.now() - state.clearedAt;
      const pdPortal = Math.hypot(portalObj.x - p.x, portalObj.z - p.z);
      const hpPctNow = hp * 100;
      const leaveHp = cfg.portalLeaveHp || 35;
      // Boss Drop Sweep (used before Portal Camp AND before entering the Sanctuary portal to start Overtime):
      // collect boss drops & chests around the boss death spot first. Waits a moment after the boss dies so late-spawning loot isn't missed.
      // Returns a forced hop while there is loot left, or null once finished / unavailable (never blocks forever).
      const dropCenter = (state.bossDeathPos && state.bossDeathPos.stage === run.stage) ? state.bossDeathPos : null;
      const bossDropStep = () => {
        const srFast = isSpeedrun();
        const dropsOn = srFast ? (cfg.speedrunBossDrops !== false && cfg.campCollectDrops !== false) : (cfg.campCollectDrops !== false);
        if (!dropsOn || state.campDropsDoneStage === run.stage) return null;
        const timeOk = isSanctuary(run) || (run.stageTime || 0) < 582;
        const maxSweepMs = srFast ? 6000 : (dropCenter ? 24000 : 14000);
        if (sinceClear >= maxSweepMs || hpPctNow <= leaveHp + 10 || !timeOk) { state.campDropsDoneStage = run.stage; return null; }
        const cxD = dropCenter ? dropCenter.x : (portalObj && pdPortal <= 18 ? portalObj.x : p.x);
        const czD = dropCenter ? dropCenter.z : (portalObj && pdPortal <= 18 ? portalObj.z : p.z);
        const dropPick = findSecondaryTarget({
          mode: 'camp',
          anchorX: cxD, anchorZ: czD,
          maxAnchorDist: srFast ? (dropCenter ? 14 : 10) : (dropCenter ? 22 : 12),
          maxDist: srFast ? (dropCenter ? 18 : 10.5) : (dropCenter ? 28 : 12.5),
          maxCrowd: hurt ? 1 : (srFast ? 4 : 3),
          highValueOnly: srFast,                 // Speedrun only scoops high-value boss drops (chests/candies/keys/TMs), never stray XP/coins
          ignoreToggle: true,
        });
        if (dropPick) {
          return { x: dropPick.x, z: dropPick.z, label: 'portal', subLabel: `Boss drop: ${cn(dropPick.label)}`, subRaw: { x: dropPick.x, z: dropPick.z }, isSecondary: true, isPortalPrimary: true, sweep: true };
        }
        if (dropCenter && sinceClear < (srFast ? 1200 : 3000)) {
          return { x: p.x, z: p.z, label: 'Waiting for boss drops', stay: true, isPortalPrimary: true, sweep: true };
        }
        state.campDropsDoneStage = run.stage;
        return null;
      };
      if (wantsPortalCamp(run) && !state.portalEscape && !needStartOvertime(run)) {
        // Stay at Portal: once HP gets within +20% of leave threshold, or late zone (>=540s), or in Overtime, or no remaining map work -> anchor tightly at Portal as Goal #1
        const urgentCampNow = hpPctNow <= leaveHp + 20 || (run.stageTime || 0) >= 540 || isInOvertime(run);
        const hasOtherWork = !urgentCampNow && (wantExploreMap || wantExploreForBill || !!billObj || (fp.fuseActive && fp.canFuseNow && fp.billCooling && (run.stageTime || 0) < 575)
          || ((run.stageTime || 0) < 540 && (ia?.list || []).some((o) => o.kind !== 'portal' && objectWeight(run, o) > 0)));
        if (!hasOtherWork) {
          // Optional pre-camp Boss Drop Sweep (also used before starting Sanctuary Overtime): collect boss drops before locking into Portal Camp!
          if (!state.portalCamp) { const sweepC = bossDropStep(); if (sweepC) forced = sweepC; }
          if (!forced) {
            state.campDropsDoneStage = run.stage;
            if (!state.portalCamp) {
              state.portalCamp = true;
              log(`Camping at portal (leave <= ${leaveHp}% HP)${isInOvertime(run) ? ' · Overtime' : ''}`);
              if (isSanctuary(run) && !isInOvertime(run) && !cfg.enterOvertime) log('Sanctuary: Overtime not started because "Enter Overtime after Sanctuary" is OFF');
            }
            // Softened secondary goal while Portal Camping: uses cfg.portalCampLeash (0..400m; >=300 = full map; 0 = strict).
            // When cfg.campNoDmgExpand is ON, starts tight (<=5m), ramps to 60m over 25s undamaged, and at full HP continues expanding all the way to full map over 60s (snapping back on any hit)!
            const sanctStrict = !!(cfg.sanctuaryStrictCamp && isSanctuary(run));
            const fullMapLeash = Math.max(260, Math.round((run.terrain?.walkLim || 120) * 2.85));
            const cfgLeash = Math.max(0, Math.min(400, Math.round(cfg.portalCampLeash ?? 11)));
            const rawMaxLeash = cfgLeash >= 300 ? fullMapLeash : cfgLeash;
            const maxLeash = sanctStrict ? 0 : rawMaxLeash;
            const noDmgSec = Math.max(0, (performance.now() - (state.lastDmgAt || performance.now())) / 1000);
            const calmSec = atFullHp ? Math.max(noDmgSec, fullHpSec) : noDmgSec;
            const noDmgFrac = Math.min(1, calmSec / 25);
            const baseLeash = Math.min(maxLeash, 5);
            let campLeash = maxLeash;
            if (cfg.campNoDmgExpand !== false && maxLeash > baseLeash) {
              if (maxLeash <= 60) {
                campLeash = Math.round((baseLeash + (maxLeash - baseLeash) * noDmgFrac) * 10) / 10;
              } else if (!atFullHp) {
                // Injured / below full HP: expand conservatively up to 45m while undamaged, saving full-map roam for full HP
                const safeCap = Math.min(maxLeash, 45);
                campLeash = Math.round((baseLeash + (safeCap - baseLeash) * Math.min(1, noDmgSec / 25)) * 10) / 10;
              } else if (calmSec <= 25) {
                campLeash = Math.round((baseLeash + (60 - baseLeash) * (calmSec / 25)) * 10) / 10;
              } else {
                const fullMapFrac = Math.min(1, (calmSec - 25) / 35);
                campLeash = Math.round((60 + (maxLeash - 60) * fullMapFrac) * 10) / 10;
              }
            }
            state.campEffLeash = campLeash;
            const useCircle = !sanctStrict && (cfg.portalCampCircle || (cfg.sanctuaryCampCircle && isSanctuary(run)));
            // Circle radius starts tight at 3m on hit and smoothly expands up to min(24m, leash) over 25s undamaged
            const circleMax = Math.max(3, Math.min(24, rawMaxLeash || 3));
            const circleBase = Math.min(circleMax, 3);
            const circleR = (cfg.campNoDmgExpand !== false && circleMax > circleBase)
              ? Math.round((circleBase + (circleMax - circleBase) * noDmgFrac) * 10) / 10
              : circleMax;
            if (useCircle) state.campCircleR = circleR;
            const actualDmgSec = state.lastActualDmgAt ? Math.max(0, (performance.now() - state.lastActualDmgAt) / 1000) : Infinity;
            const recentCampDamage = cfg.campReturnOnDamage !== false && actualDmgSec < 2.0 && pdPortal > 3.5;
            const outsideLeash = maxLeash === 0 ? pdPortal > 3.5 : pdPortal > campLeash + 2.5;
            const campDangerLim = atFullHp ? (2.0 + evasiveRelax * 4.5) : 2.0;
            const campMaxCrowd = hurt ? 0 : (atFullHp && evasiveRelax > 0.35 ? 4 : 1);
            // When circling at the portal, only step off the circle for high-value loot (chests/candies/keys/TMs/magnets/heals),
            // never for stray XP/coins — the circle itself sweeps those up smoothly!
            const campSec = !recentCampDamage && !outsideLeash && campLeash > 0 && hpPctNow > leaveHp + 15 && danger < campDangerLim
              ? findSecondaryTarget({ mode: 'camp', anchorX: portalObj.x, anchorZ: portalObj.z, maxAnchorDist: campLeash, maxDist: campLeash + pdPortal + 2, maxCrowd: campMaxCrowd, highValueOnly: useCircle || campLeash <= 11 })
              : null;
            if (recentCampDamage) {
              forced = { x: portalObj.x, z: portalObj.z, label: 'Portal Camp (returning after damage)' };
            } else if (outsideLeash) {
              forced = { x: portalObj.x, z: portalObj.z, label: `Portal Camp (leash ${Math.round(campLeash)}m)` };
            } else if (campSec) {
              forced = { x: campSec.x, z: campSec.z, label: 'Portal Camp', subLabel: campSec.label, subRaw: { x: campSec.x, z: campSec.z }, isSecondary: true };
            } else if (useCircle) {
              forced = pdPortal > circleR + 5.0
                ? { x: portalObj.x, z: portalObj.z, label: 'Portal Camp (returning to circle)' }
                : { x: portalObj.x, z: portalObj.z, label: `Portal Camp (circle ${Math.round(circleR)}m)`, keep: circleR, steadyCircle: true };
            } else {
              forced = pdPortal > 4.5
                ? { x: portalObj.x, z: portalObj.z, label: 'Portal Camp (returning)' }
                : { x: portalObj.x, z: portalObj.z, label: `Portal Camp (leave <= ${leaveHp}% HP)`, keep: 3.0 };
            }
          }
        } else {
          state.portalCamp = false;
          // Even while finishing remaining work, keep Portal as overarching anchor!
          state.primaryPos = { x: portalObj.x, z: portalObj.z };
        }
      } else {
        // Normal exit: Portal ALWAYS stays Goal #1 as soon as it is on the map!
        // Never detour to explore the map once Portal is open; only explicit pre-exit sweeps (Magnet / Ditto / Bill / Sanctuary Overtime boss drops) may run before entering.
        forced = { x: portalObj.x, z: portalObj.z, label: 'portal', isPortalPrimary: true };
        const safeTime = !isSpeedrun() && (run.stageTime || 0) < 572 && hpPctNow > Math.max(leaveHp + 5, 42);
        const delayForFuse = !isSpeedrun() && !!(fp.fuseActive && fp.canFuseNow && (billObj || wantExploreForBill || fp.billCooling) && hpPctNow > leaveHp && (run.stageTime || 0) < 582);
        // Collect boss / portal-surroundings drops before leaving (even when Portal Camp is OFF; skipped in Speedrun or if cfg.campCollectDrops is OFF)
        const sweepF = bossDropStep();
        if (sweepF) {
          forced = sweepF;
        } else if (!delayForFuse && safeTime) {
          // 1) Pre-Exit Magnet Sweep (only within 55m so we don't trek across the whole map away from portal)
          let secPick = null;
          if (cfg.smartMagnet) {
            let md = 55;
            const pkE = run.pickups;
            if (cfg.getLoot && pkE) {
              for (let i = 0; i < pkE.n; i++) {
                if (!pkE.alive[i] || PICKUP_KINDS[pkE.kind[i]] !== 'magnet') continue;
                const d = Math.hypot(pkE.x[i] - p.x, pkE.z[i] - p.z);
                if (d < md) { md = d; secPick = { x: pkE.x[i], z: pkE.z[i], label: 'Pre-exit Magnet' }; }
              }
            }
            for (const o of ia?.list || []) {
              if (o.kind !== 'magnet' || o.used || state.visited.get(o)) continue;
              const d = Math.hypot(o.x - p.x, o.z - p.z);
              if (d < md) { md = d; secPick = { x: o.x, z: o.z, label: 'Pre-exit Magnemite' }; }
            }
          }
          // 2) Pre-Exit Ditto Sweep (if Ditto was held during the zone and is within 60m with items to copy!)
          if (!secPick && cfg.useNpc && cfg.dittoMode !== 'skip' && (run.stageTime || 0) < 568 && (cfg.startMaxRevive || (run.player?.items?.size || 0) > 0)) {
            const dObj = (ia?.list || []).find((o) => o.kind === 'ditto' && !o.used && !state.visited.get(o) && Math.hypot(o.x - p.x, o.z - p.z) < 60);
            if (dObj) secPick = { x: dObj.x, z: dObj.z, label: 'Pre-exit Ditto' };
          }
          if (secPick) {
            forced = { x: secPick.x, z: secPick.z, label: 'portal', subLabel: secPick.label, subRaw: { x: secPick.x, z: secPick.z }, isSecondary: true, isPortalPrimary: true };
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
    if (state.wantRift && bossIdx < 0 && !capturing && !(forced?.isPortalPrimary && !wantsPortalCamp(run))) {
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
      forced = { x: en.x[bossIdx], z: en.z[bossIdx], label: 'Fight Boss (Stage Progress)', keep: bossKeepDist };
      // Boss Arena Weak-Point Gimmicks (e.g. Suicune radio relays, Entei ledge boulders, Charizard steam-vent lure, Groudon high-ground mesa)
      if (cfg.bossGimmicks !== false && run.boss) {
        const b = run.boss, bx = en.x[bossIdx], bz = en.z[bossIdx];
        const relays = Array.isArray(run.sanctuary?.relays) ? run.sanctuary.relays.filter((r) => r && r.on && Number.isFinite(r.x) && Number.isFinite(r.z)) : [];
        const boulders = ((b.ctrl?.shell || b.shell) && Array.isArray(run.sanctuary?.rocks || run.sanctuary?.boulders))
          ? (run.sanctuary.rocks || run.sanctuary.boulders).filter((rk) => rk && !rk.rolling && !rk.used && Number.isFinite(rk.x) && Number.isFinite(rk.z))
          : [];
        const vents = b.S?.vents || b.vents || b.geysers || b.steamVents;
        if (relays.length && !lowHp && !info.inTelegraph) {
          let bestR = null, bestRD = Infinity;
          for (const rl of relays) {
            if (Math.hypot(rl.x - bx, rl.z - bz) < 4.0) continue;
            const dr = Math.hypot(rl.x - p.x, rl.z - p.z);
            if (dr < bestRD) { bestRD = dr; bestR = rl; }
          }
          if (bestR) forced = { x: bestR.x, z: bestR.z, label: 'Boss Gimmick: Cut Relay', noOrbit: true };
        } else if (boulders.length && !lowHp && !info.inTelegraph) {
          let bestB = null, bestBD = Infinity;
          for (const rk of boulders) {
            const db = Math.hypot(rk.x - p.x, rk.z - p.z);
            if (db < bestBD) { bestBD = db; bestB = rk; }
          }
          if (bestB) forced = { x: bestB.x, z: bestB.z, label: 'Boss Gimmick: Drop Boulder', keep: 2.8, noOrbit: true };
        } else if ((b.S?.lure || (Array.isArray(vents) && vents.length)) && !b.downed && !(b.daze > 0)) {
          const listV = Array.isArray(vents) ? vents : (b.S?.x != null ? [b.S] : []);
          let bestV = null, bestVD = Infinity;
          for (const v of listV) {
            if (!v || !Number.isFinite(v.x) || !Number.isFinite(v.z)) continue;
            if (Math.hypot(v.x - bx, v.z - bz) < 4.5) continue; // Don't walk directly into Boss hitbox
            const dv = Math.hypot(v.x - p.x, v.z - p.z);
            if (dv < bestVD) { bestVD = dv; bestV = v; }
          }
          if (bestV) forced = { x: bestV.x, z: bestV.z, label: 'Boss Gimmick: Steam Lure' };
        } else if (typeof b.onMesa === 'function' && !b.onMesa() && typeof run.terrain?.heightAt === 'function') {
          let bestM = null, bestMD = Infinity;
          const bndM = getArenaBounds(run);
          for (const rad of [6, 12, 18]) {
            for (let k = 0; k < 12; k++) {
              const ang = (k / 12) * Math.PI * 2;
              const mx = p.x + Math.cos(ang) * rad, mz = p.z + Math.sin(ang) * rad;
              if (isPastWall(mx, mz, bndM, 0.90)) continue;
              if (Math.hypot(mx - bx, mz - bz) < 6.0) continue;
              try {
                const mh = run.terrain.heightAt(mx, mz, p.y || 0);
                if (Number.isFinite(mh) && mh > 2.6 && rad < bestMD) { bestMD = rad; bestM = { x: mx, z: mz }; }
              } catch {}
            }
            if (bestM) break;
          }
          if (bestM) forced = { x: bestM.x, z: bestM.z, label: 'Boss Gimmick: High Mesa' };
        }
      }
    }
    // Priority 2: Fuse moves at Bill's Machine (or explore map to find Bill when ready at max attacks / urgent).
    // Strictly yields to active Bosses, Boss Summon window, and Catching Pokémon! When Portal is Goal #1, Bill runs as Secondary Goal so Portal stays Goal #1.
    const bossWindowNow = !!(cfg.bossAt3 && bossTime(run) && !run.bossSpawned && !run.stageCleared);
    const portalGoal1 = !!(forced?.isPortalPrimary && portalObj);
    if (billObj && bossIdx < 0 && !bossWindowNow) {
      if (portalGoal1) {
        // Multi-Hop Pre-Exit Route Chaining: if a saved Magnet is ALSO nearby (<=55m), pick shortest order (Magnet -> Bill -> Portal vs Bill -> Magnet -> Portal)!
        let bestMag = null, bestMagD = 55;
        if (cfg.smartMagnet && (run.stageTime || 0) < 572) {
          for (const mg of stageMem.magnets || []) {
            const d = Math.hypot(mg.x - p.x, mg.z - p.z);
            if (d < bestMagD) { bestMagD = d; bestMag = mg; }
          }
        }
        const billPt = { x: billObj.x, z: billObj.z, label: `bill (fuse ${Math.round(fp.urgency * 100)}%)` };
        if (bestMag) {
          const dMagFirst = Math.hypot(bestMag.x - p.x, bestMag.z - p.z) + Math.hypot(billPt.x - bestMag.x, billPt.z - bestMag.z) + Math.hypot(portalObj.x - billPt.x, portalObj.z - billPt.z);
          const dBillFirst = Math.hypot(billPt.x - p.x, billPt.z - p.z) + Math.hypot(bestMag.x - billPt.x, bestMag.z - billPt.z) + Math.hypot(portalObj.x - bestMag.x, portalObj.z - bestMag.z);
          const firstHop = dMagFirst < dBillFirst ? bestMag : billPt;
          const secondHop = dMagFirst < dBillFirst ? billPt : bestMag;
          stageMem.route = [firstHop, secondHop, { x: portalObj.x, z: portalObj.z, label: 'portal' }];
          forced = { x: firstHop.x, z: firstHop.z, label: 'portal', subLabel: firstHop.label, subRaw: { x: firstHop.x, z: firstHop.z }, isSecondary: true, isPortalPrimary: true };
        } else {
          stageMem.route = [billPt, { x: portalObj.x, z: portalObj.z, label: 'portal' }];
          forced = { x: billObj.x, z: billObj.z, label: 'portal', subLabel: billPt.label, subRaw: { x: billObj.x, z: billObj.z }, isSecondary: true, isPortalPrimary: true };
        }
      } else {
        forced = { x: billObj.x, z: billObj.z, label: `bill (fuse ${Math.round(fp.urgency * 100)}%)` };
      }
    } else if (wantExploreForBill && bossIdx < 0 && !bossWindowNow && !capturing) {
      let exBest = nextSector;
      if (!exBest && state.exploredCells) { state.exploredCells.clear(); exBest = findNextSector(); }
      if (exBest && (fp.rushBillNow || fp.urgency >= 0.65 || run.stageCleared)) {
        if (portalGoal1) forced = { x: exBest.x, z: exBest.z, label: 'portal', subLabel: `Explore for Bill (${Math.round(fp.urgency * 100)}%)`, subRaw: { x: exBest.x, z: exBest.z }, isSecondary: true, isPortalPrimary: true };
        else forced = { x: exBest.x, z: exBest.z, label: `Explore for Bill (${Math.round(fp.urgency * 100)}%)` };
      } else if (exBest) {
        consider(exBest.x, exBest.z, 12 + fp.urgency * 40 + (fp.rushBillNow ? 28 : 0), 'Explore for Bill', false, 0, 0.3, Infinity);
      }
    }
    if (!roamTarget) {
      // 1) Golden Meowth map event (run.events.meowth >= 0) & Dojo/Event fleeing Abra (active.kind === 'abra')
      const gmIdx = Number.isInteger(run.events?.meowth) ? run.events.meowth : -1;
      if (gmIdx >= 0 && en.alive?.[gmIdx] && !(en.dying?.[gmIdx] > 0)) {
        roamTarget = {
          idx: gmIdx, x: en.x[gmIdx], z: en.z[gmIdx],
          vx: Number.isFinite(en.vx?.[gmIdx]) ? en.vx[gmIdx] : 0,
          vz: Number.isFinite(en.vz?.[gmIdx]) ? en.vz[gmIdx] : 0,
          d: Math.hypot(en.x[gmIdx] - p.x, en.z[gmIdx] - p.z), isMet: false, label: 'Hunt Golden Meowth',
        };
      }
      const actCh = run.dojo?.active || run.events?.active || null;
      if (!roamTarget && actCh?.kind === 'abra' && Number.isInteger(actCh.abra) && actCh.abra >= 0 && en.alive?.[actCh.abra] && (actCh.abraGen == null || !en.gen || en.gen[actCh.abra] === actCh.abraGen)) {
        const ai = actCh.abra;
        roamTarget = {
          idx: ai, x: en.x[ai], z: en.z[ai],
          vx: Number.isFinite(en.vx?.[ai]) ? en.vx[ai] : 0,
          vz: Number.isFinite(en.vz?.[ai]) ? en.vz[ai] : 0,
          d: Math.hypot(en.x[ai] - p.x, en.z[ai] - p.z), isMet: false, label: 'Hunt Dojo Abra',
        };
      }
    }
    if (!roamTarget) {
      // 2) Check top-level run encounter objects AND 1-level-deep zone mechanic handlers (e.g. run.iris.beast, run.encina.bird — zero hardcoding of Pokémon or map names!)
      const checkRoamObj = (ro, keyHint = '') => {
        if (!ro || typeof ro !== 'object' || Array.isArray(ro)) return null;
        if (ro.done === true || ro.dead === true || ro.defeated === true || ro.caught === true || ro.used === true || ro.active === false || ro.alive === false) return null;
        const rIdx = Number.isInteger(ro.i) ? ro.i : (Number.isInteger(ro.index) ? ro.index : (Number.isInteger(ro.enemyIdx) ? ro.enemyIdx : -1));
        if (rIdx >= 0 && (!en.alive?.[rIdx] || (ro.gen != null && en.gen && en.gen[rIdx] !== ro.gen))) return null;
        const rx0 = rIdx >= 0 && en.alive?.[rIdx] ? en.x[rIdx] : (ro.pos?.x ?? ro.x);
        const rz0 = rIdx >= 0 && en.alive?.[rIdx] ? en.z[rIdx] : (ro.pos?.z ?? ro.z);
        if (!Number.isFinite(rx0) || !Number.isFinite(rz0)) return null;
        const hasRoamSig = !!(ro.path != null || ro.flee != null || ro.gauge != null || ro.bolt != null || /beast|bird|roam|wander|runner|chase|flee|legend|eventMon/i.test(keyHint));
        if (keyHint && !hasRoamSig) return null;
        const evx = rIdx >= 0 && Number.isFinite(en.vx?.[rIdx]) ? en.vx[rIdx] : (ro.vx || ro.vel?.x || 0);
        const evz = rIdx >= 0 && Number.isFinite(en.vz?.[rIdx]) ? en.vz[rIdx] : (ro.vz || ro.vel?.z || 0);
        // Farfetch'd-style "catch from behind" flanking: when a runner has a walk target (tx, tz) and isn't bolting, approach behind its back!
        const flankBehind = !!(ro.bolt != null && !(ro.bolt > 0) && Number.isFinite(ro.tx) && Number.isFinite(ro.tz));
        return {
          idx: rIdx, x: rx0, z: rz0, vx: evx, vz: evz,
          path: Array.isArray(ro.path) ? ro.path : null,
          pathIdx: Number.isInteger(ro.k) ? ro.k : -1,
          paused: (ro.pause || 0) > 0.35,
          flankBehind, faceX: flankBehind ? (ro.tx - rx0) : 0, faceZ: flankBehind ? (ro.tz - rz0) : 0,
          d: Math.hypot(rx0 - p.x, rz0 - p.z), isMet: false, label: 'Hunt Roaming Pokémon',
        };
      };
      const roamObjs = [run.roamer, run.roaming, run.wanderer, run.beast, run.legendary, run.eventMon, run.specialEvent];
      for (const ro of roamObjs) {
        const hit = checkRoamObj(ro, '');
        if (hit) { roamTarget = hit; break; }
      }
      if (!roamTarget) {
        const SKIP_ZONE_KEYS = /^(?:__|player|enemies|pickups|interactables|terrain|boss|rifts|ui|audio|vfx|r|meta|opts|stats|director|allies|forms|ult|coop|versus|expedition|endless|events|capture|sanctuary|teamRifts|maxDens|camera|input|scene|combat|shop|dojo|mewtwo|relics)$/i;
        for (const zk of Object.keys(run)) {
          if (SKIP_ZONE_KEYS.test(zk)) continue;
          const zObj = run[zk];
          if (!zObj || typeof zObj !== 'object' || Array.isArray(zObj)) continue;
          for (const sk of Object.keys(zObj)) {
            if (sk === 'run' || sk === 'plan' || sk === 'rng' || sk === 'terrainRef') continue;
            const sub = zObj[sk];
            if (!sub || typeof sub !== 'object' || Array.isArray(sub)) continue;
            const hit = checkRoamObj(sub, sk);
            if (hit) { roamTarget = hit; break; }
          }
          if (roamTarget) break;
        }
      }
    }
    const wantRoamHunt = !!(roamTarget && cfg.huntRoaming !== false && !capturing && bossIdx < 0 && !state.portalEscape && !(isSpeedrun() && cfg.speedrunSkipHunts !== false) && (isInOvertime(run) || isEndless(run) || (run.stageTime || 0) < 572));
    if (wantRoamHunt) {
      // Predictive intercept: cut corners along upcoming path waypoints (when available) or solve velocity lead-pursuit
      const prevR = state.roamTrack;
      let vx = roamTarget.vx || 0, vz = roamTarget.vz || 0;
      const nowR = performance.now();
      if (!vx && !vz && prevR && prevR.idx === roamTarget.idx && nowR - prevR.at > 10 && nowR - prevR.at < 500) {
        const dtR = (nowR - prevR.at) / 1000;
        const rawVx = (roamTarget.x - prevR.x) / dtR;
        const rawVz = (roamTarget.z - prevR.z) / dtR;
        // Exponential smoothing prevents noisy frame jitter while keeping turns responsive
        vx = prevR.vx != null ? prevR.vx * 0.45 + rawVx * 0.55 : rawVx;
        vz = prevR.vz != null ? prevR.vz * 0.45 + rawVz * 0.55 : rawVz;
      }
      state.roamTrack = { idx: roamTarget.idx, x: roamTarget.x, z: roamTarget.z, vx, vz, at: nowR };
      const pSpd = Math.max(8, run.player?.stats?.moveSpeed || run.player?.speed || 10.5);
      const spdR = Math.hypot(vx, vz);
      let leadX = roamTarget.x, leadZ = roamTarget.z;
      if (roamTarget.flankBehind && roamTarget.d > 3.5) {
        // Approach 3.5m behind a front-spooked runner (e.g. Farfetch'd) so it doesn't bolt head-on
        const fl = Math.hypot(roamTarget.faceX, roamTarget.faceZ);
        if (fl > 0.4) {
          const uxF = roamTarget.faceX / fl, uzF = roamTarget.faceZ / fl;
          const dotFront = ((p.x - roamTarget.x) * uxF + (p.z - roamTarget.z) * uzF) / Math.max(0.1, roamTarget.d);
          if (dotFront > -0.25) { // Currently in front or to the side -> swing behind its back!
            leadX = roamTarget.x - uxF * 3.8;
            leadZ = roamTarget.z - uzF * 3.8;
          }
        }
      } else if (!roamTarget.paused && roamTarget.d > 3.5) {
        const tInt = Math.min(1.5, roamTarget.d / Math.max(8, pSpd * 1.15));
        const predDist = Math.min(14, Math.max(spdR, roamTarget.path ? 8.5 : 0) * tInt);
        if (roamTarget.path && roamTarget.pathIdx >= 0 && roamTarget.pathIdx < roamTarget.path.length && predDist > 0.5) {
          // Walk forward along the roamer's upcoming trail to cut corners & intercept ahead!
          let rem = predDist, cx = roamTarget.x, cz = roamTarget.z;
          for (let pi = roamTarget.pathIdx; pi < roamTarget.path.length && rem > 0; pi++) {
            const pt = roamTarget.path[pi];
            if (!pt || !Number.isFinite(pt[0]) || !Number.isFinite(pt[1])) break;
            const dSeg = Math.hypot(pt[0] - cx, pt[1] - cz);
            if (dSeg <= rem) { cx = pt[0]; cz = pt[1]; rem -= dSeg; }
            else { cx += (pt[0] - cx) / dSeg * rem; cz += (pt[1] - cz) / dSeg * rem; rem = 0; }
          }
          leadX = cx; leadZ = cz;
        } else if (spdR > 0.5) {
          leadX = roamTarget.x + (vx / spdR) * predDist;
          leadZ = roamTarget.z + (vz / spdR) * predDist;
        }
        const limR = run.terrain?.walkLim || 0;
        if (limR > 0) {
          leadX = Math.max(-limR + 2, Math.min(limR - 2, leadX));
          leadZ = Math.max(-limR + 2, Math.min(limR - 2, leadZ));
        }
      }
      if (state.roamLoggedStage !== run.stage || state.roamLoggedIdx !== roamTarget.idx) {
        state.roamLoggedStage = run.stage;
        state.roamLoggedIdx = roamTarget.idx;
        log(`⚡ ${roamTarget.label} spotted (${Math.round(roamTarget.d)}m) — intercepting!`);
      }
      // Strictly no deviation / no sidegoal while hunting a roaming Pokémon
      state.subTarget = ''; state.subPos = null; state.nextTarget = ''; state.nextPos = null;
      info.roamD = roamTarget.d;
      info.roamNear = roamTarget.d <= 14;
      forced = { x: leadX, z: leadZ, label: roamTarget.label, keep: 2.2, noOrbit: true, isRoam: true };
    }
    // Active Dojo Race checkpoint (run.dojo.key === 'race' && !done): sprint directly through marks[n]!
    if (!forced && !capturing && run.dojo && !run.dojo.done && run.dojo.key === 'race') {
      const rMk = run.dojo.marks?.[run.dojo.n];
      if (rMk && Number.isFinite(rMk.x) && Number.isFinite(rMk.z)) {
        state.subTarget = ''; state.subPos = null;
        forced = { x: rMk.x, z: rMk.z, label: `Dojo Race #${(run.dojo.n || 0) + 1}`, keep: 0, noOrbit: true };
      }
    }
    // ---- Native In-Game Minimap Pin / Navigation Marker Detector (zero hardcoding!) ----
    // Detects PokéBonk's native run.ui.marks array (up to 3 highlighted pins placed on the expanded map)
    // as well as any future interactable flags or single-pin fields.
    const detectNativeMapPin = () => {
      if (cfg.mapClickGoal === false) return null;
      const list = ia?.list || [];
      const limChk = Math.max(120, (run.terrain?.walkLim || 120) * 1.6);
      const snapToIa = (px0, pz0) => {
        let snapIa = null, snapD = 8;
        for (const o of list) {
          if (!o || !Number.isFinite(o.x) || !Number.isFinite(o.z)) continue;
          const d = Math.hypot(o.x - px0, o.z - pz0);
          if (d < snapD) {
            if (isInteractableDone(o, run)) return { blocked: true, ia: null };
            snapD = d; snapIa = o;
          }
        }
        return { blocked: false, ia: snapIa };
      };
      // 0) PokéBonk's native big-map / minimap navigation pins: run.ui.marks = [{ x, z, kind? }, ...]
      const marksArr = Array.isArray(run.ui?.marks) ? run.ui.marks : (Array.isArray(run.marks) ? run.marks : null);
      if (marksArr && marksArr.length) {
        for (let mi = 0; mi < marksArr.length; mi++) {
          const mk = marksArr[mi];
          if (!mk || typeof mk !== 'object') continue;
          const px0 = Number.isFinite(mk.pos?.x) ? mk.pos.x : mk.x;
          const pz0 = Number.isFinite(mk.pos?.z) ? mk.pos.z : mk.z;
          if (!Number.isFinite(px0) || !Number.isFinite(pz0)) continue;
          if (Math.abs(px0) > limChk || Math.abs(pz0) > limChk) continue;
          const sn = snapToIa(px0, pz0);
          if (sn.blocked) continue; // Points to a finished/dimmed interactable (e.g. Rhydon when boss is awake) -> ignore!
          if (sn.ia) {
            return { x: sn.ia.x, z: sn.ia.z, label: cn(sn.ia.kind || mk.kind || 'Pin'), iaRef: sn.ia, enemyIdx: -1, isNativePin: true, marksArr, markRef: mk };
          }
          const lbl = mk.kind ? cn(mk.kind) : String(mk.label || mk.name || `Pin (${Math.round(px0)}, ${Math.round(pz0)})`).slice(0, 28);
          return { x: px0, z: pz0, label: lbl, iaRef: null, enemyIdx: -1, isNativePin: true, marksArr, markRef: mk };
        }
      }
      // 1) Check if any unused, non-dimmed interactable itself is marked pinned / tracked / highlighted / selected
      for (const o of list) {
        if (!o || isInteractableDone(o, run) || !Number.isFinite(o.x) || !Number.isFinite(o.z)) continue;
        if (o.pinned || o.tracked || o.highlighted || o.marked || o.navTarget || o.isPinned || o.isTracked) {
          return { x: o.x, z: o.z, label: cn(o.kind || o.name || 'Pin'), iaRef: o, enemyIdx: -1, isNativePin: true };
        }
      }
      // 2) Check common native single-pin/waypoint containers on run, run.minimap, run.map, run.ui, run.nav
      const extractPin = (val, pinRoot = null, pinKey = '') => {
        if (!val || typeof val !== 'object' || Array.isArray(val)) return null;
        if (val.active === false || val.enabled === false || val.visible === false || val.used === true || val.done === true || val.disabled === true || val.dimmed === true) return null;
        if ((typeof val.alpha === 'number' && val.alpha < 0.85) || (typeof val.opacity === 'number' && val.opacity < 0.85)) return null;
        // Direct reference to an interactable in list
        if (val.ia && !isInteractableDone(val.ia, run) && Number.isFinite(val.ia.x) && Number.isFinite(val.ia.z)) {
          return { x: val.ia.x, z: val.ia.z, label: cn(val.ia.kind || val.label || 'Pin'), iaRef: val.ia, enemyIdx: -1, isNativePin: true, pinRoot, pinKey };
        }
        if (val.target && typeof val.target === 'object' && !isInteractableDone(val.target, run) && Number.isFinite(val.target.x) && Number.isFinite(val.target.z)) {
          const isIa = list.includes(val.target);
          return { x: val.target.x, z: val.target.z, label: cn(val.target.kind || val.label || val.name || 'Pin'), iaRef: isIa ? val.target : null, enemyIdx: -1, isNativePin: true, pinRoot, pinKey };
        }
        const px0 = Number.isFinite(val.pos?.x) ? val.pos.x : val.x;
        const pz0 = Number.isFinite(val.pos?.z) ? val.pos.z : val.z;
        if (!Number.isFinite(px0) || !Number.isFinite(pz0)) return null;
        if (Math.abs(px0) > limChk || Math.abs(pz0) > limChk) return null;
        const sn = snapToIa(px0, pz0);
        if (sn.blocked) return null;
        if (sn.ia) return { x: sn.ia.x, z: sn.ia.z, label: cn(sn.ia.kind || val.label || 'Pin'), iaRef: sn.ia, enemyIdx: -1, isNativePin: true, pinRoot, pinKey };
        return { x: px0, z: pz0, label: String(val.label || val.name || val.kind || `Pin (${Math.round(px0)}, ${Math.round(pz0)})`).slice(0, 28), iaRef: null, enemyIdx: -1, isNativePin: true, pinRoot, pinKey };
      };
      const pinKeys = ['pin', 'mapPin', 'minimapPin', 'waypoint', 'navTarget', 'navPin', 'tracked', 'trackTarget', 'selectedMarker', 'highlightedMarker', 'markerPin', 'guideTarget', 'compassTarget'];
      const roots = [run, run.minimap, run.map, run.ui, run.nav];
      for (const rt of roots) {
        if (!rt || typeof rt !== 'object') continue;
        for (const k of pinKeys) {
          if (rt[k]) {
            const pRes = extractPin(rt[k], rt, k);
            if (pRes) return pRes;
          }
        }
      }
      // 3) Lightweight dynamic key scan on run (throttled every 400ms) for any future/obfuscated pin/waypoint/marker property
      const nowPin = performance.now();
      if (!state.pinScanAt || nowPin - state.pinScanAt > 400) {
        state.pinScanAt = nowPin;
        state.pinScanKey = '';
        for (const k of Object.keys(run)) {
          if (/^__|lockTarget|player|enemies|pickups|interactables|terrain|boss|capture|ally|rifts|ult|forms|meta|opts|stats/i.test(k)) continue;
          if (/pin|waypoint|nav|track|marker|beacon|highlight|compass/i.test(k)) {
            const pRes = extractPin(run[k], run, k);
            if (pRes) { state.pinScanKey = k; return pRes; }
          }
        }
      } else if (state.pinScanKey && run[state.pinScanKey]) {
        const pRes = extractPin(run[state.pinScanKey], run, state.pinScanKey);
        if (pRes) return pRes;
      }
      return null;
    };
    const clearNativeMapPin = (pin) => {
      if (!pin) return;
      try {
        if (Array.isArray(pin.marksArr) && pin.markRef) {
          const idx = pin.marksArr.indexOf(pin.markRef);
          if (idx >= 0) pin.marksArr.splice(idx, 1);
        }
        if (pin.iaRef) {
          for (const fk of ['pinned', 'tracked', 'highlighted', 'marked', 'navTarget', 'isPinned', 'isTracked']) {
            if (pin.iaRef[fk]) pin.iaRef[fk] = false;
          }
        }
        if (pin.pinRoot && pin.pinKey) {
          const rt = pin.pinRoot;
          if (typeof rt.clearPin === 'function') { try { rt.clearPin(); } catch {} }
          else if (typeof rt.clearWaypoint === 'function') { try { rt.clearWaypoint(); } catch {} }
          else if (typeof rt.clearTrack === 'function') { try { rt.clearTrack(); } catch {} }
          if (rt[pin.pinKey] != null) rt[pin.pinKey] = null;
        }
      } catch {}
    };

    // ---- Manual Map / Marker Goal Override (set by native in-game minimap pin, Map Radar click, or expanded map click) ----
    let activeManualGoal = null;
    const nativePin = detectNativeMapPin();
    if (nativePin) {
      const reachedPin = Math.hypot(nativePin.x - p.x, nativePin.z - p.z) <= 3.5;
      // If we reached a coordinate pin (or an interactable pin that is now done/visited), clear the highlight!
      if (!nativePin.iaRef && reachedPin) {
        clearNativeMapPin(nativePin);
        log(`📍 Reached & cleared map highlight: ${nativePin.label}`);
        state.manualGoal = null;
      } else if (nativePin.iaRef && (isInteractableDone(nativePin.iaRef, run) || (reachedPin && state.visited.has(nativePin.iaRef)))) {
        clearNativeMapPin(nativePin);
        log(`📍 Completed & cleared map highlight: ${nativePin.label}`);
        state.manualGoal = null;
      } else {
        activeManualGoal = nativePin;
        state.manualGoal = { ...nativePin, stage: run.stage || 1, setAt: performance.now() };
      }
    } else if (state.manualGoal?.isNativePin) {
      // PokéBonk auto-clears run.ui.marks at < 4m; if we are right next to an unfinished iaRef, finish interacting before clearing!
      const mg0 = state.manualGoal;
      const nearUnfinishedIa = !!(mg0.iaRef && !isInteractableDone(mg0.iaRef, run) && !state.visited.has(mg0.iaRef) && Math.hypot(mg0.iaRef.x - p.x, mg0.iaRef.z - p.z) <= 5.5);
      if (nearUnfinishedIa) {
        state.manualGoal = { ...mg0, isNativePin: false, marksArr: null, markRef: null };
      } else {
        clearNativeMapPin(mg0);
        state.manualGoal = null;
      }
    }
    if (!activeManualGoal && state.manualGoal) {
      const mg = state.manualGoal;
      const curStg = run.stage || 1;
      if (mg.stage != null && mg.stage !== curStg) {
        state.manualGoal = null;
      } else if (mg.iaRef) {
        const list = ia?.list || [];
        const stillThere = !isInteractableDone(mg.iaRef) && (!list.length || list.includes(mg.iaRef));
        if (!stillThere) {
          log(`📍 Manual goal complete: ${mg.label}`);
          state.manualGoal = null;
        } else {
          mg.x = mg.iaRef.x; mg.z = mg.iaRef.z;
          activeManualGoal = mg;
        }
      } else if (mg.enemyIdx >= 0) {
        if (!en.alive?.[mg.enemyIdx] || en.dying?.[mg.enemyIdx] > 0) {
          log(`📍 Manual goal defeated: ${mg.label}`);
          state.manualGoal = null;
        } else {
          mg.x = en.x[mg.enemyIdx]; mg.z = en.z[mg.enemyIdx];
          activeManualGoal = mg;
        }
      } else {
        const md = Math.hypot(mg.x - p.x, mg.z - p.z);
        if (md <= 3.5) {
          log(`📍 Arrived at manual waypoint: ${mg.label}`);
          state.manualGoal = null;
        } else {
          activeManualGoal = mg;
        }
      }
    }
    if (activeManualGoal && !capturing) {
      forced = {
        x: activeManualGoal.x,
        z: activeManualGoal.z,
        label: `📍 ${activeManualGoal.label}`,
        keep: activeManualGoal.enemyIdx >= 0 ? 4.5 : 0,
        noOrbit: activeManualGoal.enemyIdx >= 0 ? false : true,
        isManual: true,
      };
    } else if (cfg.maxRhydon && state.rhydonMaxRef && !capturing && !wantRoamHunt && !lowHp) {
      const rRef = state.rhydonMaxRef;
      const rAlive = !!(rRef && !isInteractableDone(rRef, run) && !run.bossSpawned && (run.roars || 0) < 3 && (state.rhydonMaxFail || 0) < 5 && (!ia?.list?.length || ia.list.includes(rRef)) && Math.hypot(rRef.x - p.x, rRef.z - p.z) <= 14);
      if (rAlive) {
        forced = { x: rRef.x, z: rRef.z, label: `Rhydon (${run.roars || 0}/3)`, stay: true, noOrbit: true };
      } else {
        state.rhydonMaxRef = null;
        state.rhydonMaxFail = 0;
      }
    }
    if (capturing) {                             // Catching Pokémon: overrides all other targets with zero deviation & predictive intercept
      const predictCatchPos = (idx, maxLead = 12) => {
        const cx = en.x[idx], cz = en.z[idx];
        const dc = Math.hypot(cx - p.x, cz - p.z);
        if (!(dc > 3.5)) return { x: cx, z: cz };
        let vx = Number.isFinite(en.vx?.[idx]) ? en.vx[idx] : 0;
        let vz = Number.isFinite(en.vz?.[idx]) ? en.vz[idx] : 0;
        const nowC = performance.now();
        const prevC = state.capTrack;
        if (!vx && !vz && prevC && prevC.idx === idx && nowC - prevC.at > 10 && nowC - prevC.at < 500) {
          const dtC = (nowC - prevC.at) / 1000;
          const rawVx = (cx - prevC.x) / dtC, rawVz = (cz - prevC.z) / dtC;
          vx = prevC.vx != null ? prevC.vx * 0.45 + rawVx * 0.55 : rawVx;
          vz = prevC.vz != null ? prevC.vz * 0.45 + rawVz * 0.55 : rawVz;
        }
        state.capTrack = { idx, x: cx, z: cz, vx, vz, at: nowC };
        const spdC = Math.hypot(vx, vz);
        if (spdC <= 0.5) return { x: cx, z: cz };
        const pSpdC = Math.max(8, run.player?.stats?.moveSpeed || run.player?.speed || 10.5);
        const leadC = Math.min(maxLead, spdC * Math.min(1.2, dc / Math.max(8, pSpdC * 1.15)));
        let lx = cx + (vx / spdC) * leadC, lz = cz + (vz / spdC) * leadC;
        const limC = run.terrain?.walkLim || 0;
        if (limC > 0) {
          lx = Math.max(-limC + 2, Math.min(limC - 2, lx));
          lz = Math.max(-limC + 2, Math.min(limC - 2, lz));
        }
        return { x: lx, z: lz };
      };
      // Strictly zero sidegoal / deviation while catching
      state.subTarget = ''; state.subPos = null; state.nextTarget = ''; state.nextPos = null;
      if (capIdx >= 0) {
        const pt = predictCatchPos(capIdx, 6);
        forced = { x: pt.x, z: pt.z, label: 'Catch Pokémon: throw Poké Ball', keep: 0, noOrbit: true };
      } else if (amigoPos) {
        forced = { x: amigoPos.x, z: amigoPos.z, label: 'Catch Alpha: throw Friend Ball', keep: 0, noOrbit: true };
      } else if (capFight >= 0) {
        const pt = predictCatchPos(capFight, 12);
        forced = { x: pt.x, z: pt.z, label: 'Catch Pokémon: weaken', keep: 2.2, noOrbit: true };
      } else {
        const pt = predictCatchPos(alphaIdx, 8);
        forced = { x: pt.x, z: pt.z, label: 'Catch Alpha: defeat for Friend Ball', keep: 6 };
      }
    }
    const lockIdx = capturing
      ? (capFight >= 0 ? capFight : alphaIdx >= 0 ? alphaIdx : -1)
      : (activeManualGoal && activeManualGoal.enemyIdx >= 0 ? activeManualGoal.enemyIdx : (wantRoamHunt && roamTarget.idx >= 0 ? roamTarget.idx : -1));
    if (lockIdx >= 0) { run.lockTarget = lockIdx; state.lockSet = true; }           // Lock onto Pokémon being weakened to focus attacks
    else if (state.lockSet) { if (run.lockTarget >= 0) run.lockTarget = -1; state.lockSet = false; } // Release bot lock once done
    if (forced && (state.portalCamp || forced.isPortalPrimary || !(lowHp && danger > 0.15))) {   // Portal stays Goal #1 when present; otherwise yield to survival if low HP and in danger
      if (!useSecGoal && forced.subLabel) {
        // Secondary Goal is OFF: no Goal #1 / Goal #2 separation — promote the active hop directly to Goal #1
        best = { x: forced.x, z: forced.z, label: forced.subLabel, stay: forced.stay, keep: forced.keep, noOrbit: forced.noOrbit };
        state.primaryPos = { x: forced.x, z: forced.z };
      } else {
        best = forced;
        state.primaryPos = (forced.isPortalPrimary || state.portalCamp) && portalObj ? { x: portalObj.x, z: portalObj.z } : { x: forced.x, z: forced.z };
        if (forced.subLabel) {
          state.subTarget = forced.subLabel;
          state.subPos = forced.subRaw || { x: forced.x, z: forced.z };
        }
      }
      // Direct-trajectory goals (Summon Boss, Portal Exit, Rift Entrance, Active Boss Fight, Catching, Emergency Escape)
      // NEVER allow any sidegoal to modify their trajectory — head straight there!
      const isDirectTrajectoryGoal = !!(forced.isManual || forced.isPortalPrimary || /^(?:portal|boss|shrine|Heading to Rift|Fight Boss|Catch |Hunt Roaming|Crack Meteorite|📍)/i.test(forced.label || ''));
      const isTravelForced = !forced.isSecondary && !isDirectTrajectoryGoal && !state.altar && !capturing && bossIdx < 0 && !state.portalEscape && !state.portalCamp
        && (run.stageTime || 0) < 578;
      if (isTravelForced) {
        const forcedD = Math.hypot(forced.x - p.x, forced.z - p.z);
        const minTravelD = forced.stay ? 7 : 8;
        if (forcedD > minTravelD) {
          const onWay = findSecondaryTarget({
            mode: 'corridor',
            goalX: forced.x, goalZ: forced.z,
            maxDetour: 18,
            maxDist: Math.min(34, forcedD - 1.5),
            maxCrowd: lowHp ? 0 : (hurt ? 2 : 6),
            onlyHeal: lowHp,
            highValueOnly: false,
          });
          if (onWay) {
            best = { x: onWay.x, z: onWay.z, label: forced.label };
            state.subTarget = onWay.label;
            state.subPos = { x: onWay.x, z: onWay.z };
          }
        }
      } else if (cfg.secGoalBoss && useSecGoal && bossIdx >= 0 && en.alive[bossIdx] && !lowHp && !state.portalEscape && !state.portalCamp && !info.inTelegraph && !info.hazardNear) {
        // Optional secondary goals during Boss fight: safely scoop nearby high-value pickups/chests/heals around the Boss kiting ring without walking into the Boss
        const bx0 = en.x[bossIdx], bz0 = en.z[bossIdx];
        const bossSec = findSecondaryTarget({
          mode: 'camp',
          anchorX: bx0, anchorZ: bz0,
          maxAnchorDist: Math.max(bossKeepDist + 8, 22),
          maxDist: 18,
          maxCrowd: hurt ? 0 : 2,
          onlyHeal: hurt,
          highValueOnly: !hurt,
        });
        if (bossSec && Math.hypot(bossSec.x - bx0, bossSec.z - bz0) >= Math.max(5.5, bossKeepDist * 0.55)) {
          best = { x: bossSec.x, z: bossSec.z, label: forced.label };
          state.subTarget = bossSec.label;
          state.subPos = { x: bossSec.x, z: bossSec.z };
        }
      }
    } else {
      if (cfg.getMons && capIdx >= 0) consider(en.x[capIdx], en.z[capIdx], 10, 'Catch Pokémon'); // Weakened Pokémon: top priority to throw ball
      if (!lowHp) for (const [i, w, label, keep] of hunts) consider(en.x[i], en.z[i], w, label, false, keep); // Priority hunts (skip at low HP)
      // Full-map exploration across all zones (when cfg.exploreMap is enabled): sweep unvisited sectors while looting/fighting along the way
      if (wantExploreMap && !lowHp && nextSector) {
        consider(nextSector.x, nextSector.z, Math.max(cfg.fightW + 2.5, 7), `Explore map (${nextSector.visited}/${nextSector.total})`, false, 0, 0.35, Infinity);
      }
      // Combat leveling: only compete directly against map objectives if user explicitly maxed Combat priority (>= 8);
      // otherwise Fight enemies acts strictly as a fallback Goal #1 when no real map objective (Chest/Altar/NPC/Hunt/Explore) exists!
      const fuseXpMul = (fp.needsLeveling && fp.urgency > 0.1) ? (1 + fp.urgency * 1.1) : 1;
      if (cfg.fight && cfg.fightW >= 8 && !lowHp && nearD < 30) consider(p.x + nx, p.z + nz, cfg.fightW * fuseXpMul, 'Fight enemies', false, combatKeepDist);
      const iaW = new Map();                     // Precompute all desired interactables and their weights
      if (ia?.list) for (const o of ia.list) { const w = objectWeight(run, o); if (w) iaW.set(o, w); }
      const iaPts = [...iaW.keys()];
      const nextHop = (o) => { let m = Infinity; for (const q of iaPts) if (q !== o) { const dd = Math.hypot(q.x - o.x, q.z - o.z); if (dd < m) m = dd; } return m === Infinity ? 0 : Math.min(m, 60); };
      // Goal-aware "Meanwhile" multipliers during dead time before Boss Summon or in Overtime
      const meanwhileNeedXp = !!(fp.needsLeveling && fp.urgency > 0.15);
      const meanwhileNeedGold = !!(cfg.goalMode === 'gold' || state.activeGoldTarget > 0);
      for (const o of iaPts) {                   // Map interactables
        let w = iaW.get(o);
        const d = Math.hypot(o.x - p.x, o.z - p.z);
        w *= cfg.iaBoost;                        // Global interactable weight boost (adjustable in panel)
        // Free interactables: higher weight when closer — multiplied by 1 + 2*(1 - d/30), up to 3x at point-blank, 1x beyond 30m
        if (!PAID_KINDS.has(o.kind) || o.data?.gift) w *= 1 + 2 * Math.max(0, 1 - d / 30);
        if (meanwhileNeedXp && (o.kind === 'freechest' || o.kind === 'altar')) w *= 1.2;
        if (meanwhileNeedGold && (o.kind === 'freechest' || o.kind === 'bonk' || o.kind === 'greed')) w *= 1.25;
        const nh = nextHop(o);
        if (nh > 0 && nh <= 24) w *= 1.12;       // 2-hop cluster bonus: favor dense objective clusters to reduce cross-map backtracking
        consider(o.x, o.z, w, o.kind, isStayInteractable(o), 0, 0.3, Infinity, nh); // Map-wide range; factor in next hop to chain routes
      }
      const pk = run.pickups;                    // Ground pickups (when 2nd Goal is ON, coins/XP/bombs/repels & healthy heals stay strictly Goal #2)
      if (cfg.getLoot && pk) {
        for (let i = 0; i < pk.n; i++) {
          if (!pk.alive[i]) continue;
          const kind = PICKUP_KINDS[pk.kind[i]];
          if (useSecGoal && SECONDARY_ONLY_PICKUPS.has(kind)) continue; // XP, Coin, Bomb, Repel can NEVER become Goal #1 when 2nd Goal is ON
          if (useSecGoal && kind === 'heal' && !lowHp && !state.wantHeal && !(cfg.goalMode === 'heal' && hp < 0.96)) continue; // Healthy heal orbs stay Goal #2 when 2nd Goal is ON
          let w = PICKUP_W[kind] ?? 2;
          if (kind === 'heal') w = lowHp ? 9 : cfg.goalMode === 'heal' && hp < 0.96 ? 11 : state.wantHeal && hp < 0.65 ? 8 : hurt ? 7 : hp < 0.8 ? 3 : 0.5;
          if (kind === 'magnet' && cfg.smartMagnet) {
            const magMinP = Number.isFinite(+cfg.smartMagnetMinXp) ? Math.max(0, Math.round(+cfg.smartMagnetMinXp)) : 150;
            const magReady = run.stageCleared || (run.stageTime || 0) >= 510 || (magMinP > 0 && xpOnGround >= magMinP) || (fp.needsLeveling && fp.urgency >= 0.55);
            w = magReady ? (run.stageCleared ? 16 : 10) : 0; // Hold Magnet early when XP orb count is low; grab big sweeps later!
          }
          if (kind === 'coin' && cfg.goalMode === 'gold') w = 14;
          if (kind === 'xp') w = cfg.xpW * ((fp.needsLeveling && fp.urgency > 0.1) ? (1 + fp.urgency * 0.9) : 1) * (xpClusterBonus.get(i) || 1);
          consider(pk.x[i], pk.z[i], w, kind, false, 0, (kind === 'xp' || kind === 'coin') && !hurt ? 0.2 : 0.5);
        }
      }
      if (lowHp && best && best.label !== 'heal' && best.label !== 'berry' && danger > 0.15) best = null; // Only seek heals if low HP and in danger
      // Fallback Goal #1: when no real map objective (Chest, Altar, NPC, Hunt, Explore, High-value Pickup) exists, fight nearby enemies to level up!
      // Lake of Rage bonus: when healthy and a red Team Rocket Antenna (2x XP & 2x gold) is nearby, prefer fighting inside its 34m signal radius!
      if (!best && cfg.fight && !lowHp && !hurt && !untouchedChallenge && !run.furia?.blackout && Array.isArray(run.furia?.ants)) {
        const redAnt = run.furia.ants.find((a) => a && a.state === 'rocket' && Number.isFinite(a.x) && Number.isFinite(a.z) && Math.hypot(a.x - p.x, a.z - p.z) <= 48);
        if (redAnt && !run.furia.inRed && Math.hypot(redAnt.x - p.x, redAnt.z - p.z) > 22) {
          best = { x: redAnt.x, z: redAnt.z, label: 'Rocket Signal (2× XP/₽)', keep: 12 };
        }
      }
      if (!best && cfg.fight && !lowHp && nearD < 30) {
        best = { x: p.x + nx, z: p.z + nz, label: 'Fight enemies', keep: combatKeepDist };
      }
      // Generalized secondary corridor goal for distant non-forced travel:
      //   1) Any distant interactable/NPC/Altar/Explore sector (>12m, Altar >9m), AND
      //   2) Long approach to a distant priority hunt (Shiny/Treasure/Alpha/Elite when > keep+12m away, tight 5m corridor)
      if (best && !state.altar && !capturing && bossIdx < 0 && best.label !== 'heal' && best.label !== 'berry'
        && !/^Fight enemies|^Clear mob|^Catch /i.test(best.label || '')) {
        const bestD = Math.hypot(best.x - p.x, best.z - p.z);
        const isDistantHunt = !!(best.keep && !best.noOrbit && bestD > best.keep + 8);
        const isDistantTravel = !best.keep && bestD > 7;
        const isCloseReach = !best.keep && bestD > 2.5 && bestD <= 7;
        if (isDistantTravel || isDistantHunt || isCloseReach) {
          const isExplore = /^Explore map/i.test(best.label || '');
          const maxDet = isDistantHunt ? 6 : isExplore ? 16 : (best.stay || best.label === 'altar') ? 13 : 14;
          state.primaryPos = { x: best.x, z: best.z };
          const onWayG = findSecondaryTarget({
            mode: 'corridor',
            goalX: best.x, goalZ: best.z,
            maxDetour: maxDet,
            maxDist: isCloseReach ? 5.5 : Math.min(isDistantHunt ? 22 : 30, bestD - 1.5),
            maxCrowd: lowHp ? 0 : (hurt ? 2 : (isDistantHunt ? 3 : 6)),
            onlyHeal: lowHp,
            highValueOnly: isDistantHunt,
          });
          if (onWayG) {
            best = { x: onWayG.x, z: onWayG.z, label: best.label };
            state.subTarget = onWayG.label;
            state.subPos = { x: onWayG.x, z: onWayG.z };
          }
        }
      } else if (best && best.label === 'Fight enemies' && !lowHp && !capturing && bossIdx < 0) {
        // Keep 'Fight enemies' as Goal #1 while sweeping safe nearby XP clusters / coins / minor drops as Goal #2
        state.primaryPos = { x: best.x, z: best.z };
        const combatSec = findSecondaryTarget({
          mode: 'free',
          maxDist: hurt ? 10 : 18,
          maxCrowd: hurt ? 0 : 2,
          pickupsOnly: true,
        });
        if (combatSec) {
          best = { x: combatSec.x, z: combatSec.z, label: best.label };
          state.subTarget = combatSec.label;
          state.subPos = { x: combatSec.x, z: combatSec.z };
        }
      } else if (!best && !lowHp && !capturing && bossIdx < 0) {
        // Nothing else active on the map: keep Goal #1 as Roam / Seek enemies and sweep XP clusters / coins strictly as Goal #2
        const idleSec = findSecondaryTarget({
          mode: 'free',
          maxDist: 36,
          maxCrowd: hurt ? 0 : 2,
          pickupsOnly: true,
        });
        if (idleSec) {
          best = { x: idleSec.x, z: idleSec.z, label: nearD < Infinity ? 'Seek enemies' : 'Roam map' };
          state.subTarget = idleSec.label;
          state.subPos = { x: idleSec.x, z: idleSec.z };
        }
      }
      // Crowd clear (>= clearMin enemies within 15m): orbit the outer edge of the pack safely while keeping dodge repulsion active
      // Never hijack high-priority Shiny / Treasure / Alpha / Catch hunts!
      const isPriorityHuntGoal = !!(best && /Shiny|Treasure|Alpha|Catch|Boss/i.test(best.label || ''));
      if (cfg.clearMob && !isSpeedrun() && !lowHp && hp >= 0.4 && !isPriorityHuntGoal) {
        let cx = 0, cz = 0, cn = 0;
        for (let j = 0; j < foes.length; j += 2) if (Math.hypot(foes[j] - p.x, foes[j + 1] - p.z) < 15) { cx += foes[j]; cz += foes[j + 1]; cn++; }
        if (cn >= cfg.clearMin) {
          cx /= cn; cz /= cn;
          let rad = 0; for (let j = 0; j < foes.length; j += 2) if (Math.hypot(foes[j] - p.x, foes[j + 1] - p.z) < 15) rad += Math.hypot(foes[j] - cx, foes[j + 1] - cz);
          rad /= cn;                             // Average radius of the pack
          const prevRealGoal = best && !/^Fight |^Clear mob|^Seek |^Roam /i.test(best.label || '') ? best : null;
          if (best && (!runnerUp || best.label !== `Clear mob (${cn}, orbiting edge)`)) runnerUp = best;
          if (useSecGoal && prevRealGoal) {
            state.subTarget = prevRealGoal.label;
            state.subPos = { x: prevRealGoal.x, z: prevRealGoal.z };
          } else {
            state.subTarget = ''; state.subPos = null;
          }
          best = { x: cx, z: cz, label: `Clear mob (${cn}, orbiting edge)`, keep: rad + (hurt ? 7 : 5) }; // Orbit 5m outside pack edge (7m if hurt)
        }
      }
    }

    // Lightweight 3-hop objective micro-router: chains nearby map objectives (e.g. Chest -> Altar -> Shop) to cut backtracking and feed HUD breadcrumbs
    let builtObjRoute = false;
    if (!forced && best && !best.keep && !lowHp && !capturing && bossIdx < 0 && ia?.list?.length >= 2) {
      const routePool = [];
      for (const o of ia.list) {
        if (!o || o.used || o.kind === 'portal') continue;
        const w = objectWeight(run, o);
        if (w > 0) routePool.push({ o, w });
      }
      const startIdx = routePool.findIndex((x) => x.o.kind === best.label && Math.hypot(x.o.x - (state.primaryPos?.x ?? best.x), x.o.z - (state.primaryPos?.z ?? best.z)) < 2.5);
      if (startIdx >= 0 && routePool.length >= 2) {
        const first = routePool.splice(startIdx, 1)[0];
        const hops = [{ x: first.o.x, z: first.o.z, label: first.o.kind }];
        let curX = first.o.x, curZ = first.o.z;
        for (let step = 0; step < 2 && routePool.length; step++) {
          let bestIdx = -1, bestSc = Infinity;
          for (let ri = 0; ri < routePool.length; ri++) {
            const cand = routePool[ri];
            const dd = Math.hypot(cand.o.x - curX, cand.o.z - curZ);
            if (dd > 55) continue;
            const dAnch = goalAnchor ? Math.hypot(cand.o.x - goalAnchor.x, cand.o.z - goalAnchor.z) : 0;
            const sc = (dd + 0.2 * dAnch) / Math.sqrt(Math.max(1, cand.w));
            if (sc < bestSc) { bestSc = sc; bestIdx = ri; }
          }
          if (bestIdx < 0) break;
          const picked = routePool.splice(bestIdx, 1)[0];
          hops.push({ x: picked.o.x, z: picked.o.z, label: picked.o.kind });
          curX = picked.o.x; curZ = picked.o.z;
        }
        if (hops.length >= 2) {
          stageMem.route = hops;
          builtObjRoute = true;
        }
      }
    }
    if (!forced?.isPortalPrimary && !builtObjRoute && stageMem.route?.length) stageMem.route = []; // Clear finished route so stale nextTarget never leaks
    if (!state.subTarget) {
      const memRoute = state.stageMemory?.stage === run.stage && state.stageMemory.route?.length >= 2 ? state.stageMemory.route : null;
      if (memRoute && memRoute[1]) {
        state.nextTarget = memRoute[1].label || memRoute[1].kind || '';
        state.nextPos = { x: memRoute[1].x, z: memRoute[1].z };
      } else if (runnerUp && (!best || runnerUp.label !== best.label)) {
        state.nextTarget = runnerUp.label;
        state.nextPos = { x: runnerUp.x, z: runnerUp.z };
      }
    }
    // 6-Tier Goal Stack classification (0=Reflex, 1=Encounter, 2=Zone Milestone, 3=Map Objective, 4=Meanwhile, 5=Ambient/Fallback)
    const classifyGoalTier = (lbl) => {
      const s = String(lbl || '');
      if (!s) return 5;
      if (/^Low HP|^Retreating/i.test(s) || state.portalEscape) return 0;
      if (/^Fight Boss|^Catch |Shiny|Treasure|Alpha/i.test(s)) return 1;
      if (/^(?:portal|boss|shrine|Purple Altar|greed|Waiting for boss drops)$/i.test(s) || forced?.sweep) return 2;
      if (/^Explore map|^Portal Camp|^Clear mob/i.test(s)) return 4;
      if (/^Fight enemies|^Seek enemies|^Roam map/i.test(s)) return 5;
      return 3;
    };
    state.goalTier = classifyGoalTier(best ? best.label : '');
    state.curTarget = best ? { x: best.x, z: best.z, label: best.label } : null; // Save for next-frame target hysteresis
    state.lastSubPos = state.subPos && state.subTarget ? { x: state.subPos.x, z: state.subPos.z, label: state.subTarget } : null;
    let gx = 0, gz = 0;                          // Attraction vector toward target
    state.target = best ? best.label : '';
    if (best) {
      const dx = best.x - p.x, dz = best.z - p.z, d = Math.hypot(dx, dz) || 1;
      if (best.keep) {                           // Combat target: orbit at kiting distance with adaptive clockwise/CCW anti-cornering
        const ux = dx / d, uz = dz / d;
        const radial = best.steadyCircle
          ? Math.max(-1.0, Math.min(1.2, (d - best.keep) / 2.2)) // Smooth proportional spring onto circular kiting path
          : (d > best.keep + (best.noOrbit ? 0.5 : 1.5) ? 1.2 : d < best.keep - 1.5 ? -1 : 0); // Approach if too far, back off if too close
        let orbitSign = state.orbitDir || 1;
        if (!best.noOrbit) {
          const bndO = getArenaBounds(run);
          const evalOrbit = (sgn) => {
            const tx = -uz * sgn, tz = ux * sgn;
            const pxO = p.x + tx * 5.5, pzO = p.z + tz * 5.5;
            let pen = best.steadyCircle ? 0 : crowd(pxO, pzO) * 1.4;
            if (bndO.lim > 0) pen += wallPenalty(pxO, pzO, bndO, bndO.radial ? 0.72 : 0.78) * (bndO.radial ? 7.5 : 5.0);
            if (!best.steadyCircle) {
              const hazDot = tx * rx + tz * rz;
              if (hazDot < 0) pen += (-hazDot) * 0.9;
            }
            return pen;
          };
          const penCur = evalOrbit(orbitSign);
          const penAlt = evalOrbit(-orbitSign);
          const nowO = performance.now();
          const flipGap = best.steadyCircle ? 2.0 : 1.2;
          const flipCd = best.steadyCircle ? 2200 : 900;
          if (penAlt + flipGap < penCur && nowO - (state.orbitFlipAt || 0) > flipCd) {
            orbitSign = -orbitSign;
            state.orbitDir = orbitSign;
            state.orbitFlipAt = nowO;
          }
        }
        const orbit = best.noOrbit ? 0 : (best.steadyCircle ? 1.15 : 0.8) * orbitSign; // Capture target: stay close without orbiting
        gx += ux * radial - uz * orbit; gz += uz * radial + ux * orbit;           // Add adaptive tangential component to circle around target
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
    // Keep away from map/Shrine edges during combat kiting / wandering — NEVER fight an explicit goal (Portal, Altar, Chest, NPC, Catch, Pickup) located near that wall!
    const bnd = getArenaBounds(run);
    const lim = bnd.lim;
    const isExplicitPointGoal = !!(best && (!best.keep || best.noOrbit || capturing) && !/^Fight |^Clear mob|^Roam map|^Seek enemies/i.test(best.label || ''));
    const goalDNow = best ? Math.hypot(best.x - p.x, best.z - p.z) : Infinity;
    const edge = lim ? (bossIdx >= 0 ? 0.7 : 0.85) * lim : Infinity;
    const pRad = Math.hypot(p.x, p.z);
    const goalNearWallR = !!(lim && bnd.radial && isExplicitPointGoal && goalDNow < 28 && Math.hypot(best.x, best.z) > edge * 0.9);
    const goalNearWallX = !!(lim && !bnd.radial && isExplicitPointGoal && goalDNow < 28 && Math.sign(best.x) === Math.sign(p.x) && Math.abs(best.x) > edge * 0.9);
    const goalNearWallZ = !!(lim && !bnd.radial && isExplicitPointGoal && goalDNow < 28 && Math.sign(best.z) === Math.sign(p.z) && Math.abs(best.z) > edge * 0.9);
    if (lim) {
      if (bnd.radial) {
        if (pRad > edge && !goalNearWallR && pRad > 0.1) {
          const pushR = ((pRad - edge) / Math.max(1, lim - edge)) * (bossIdx >= 0 ? 3.2 : 2.2);
          gx -= (p.x / pRad) * pushR;
          gz -= (p.z / pRad) * pushR;
        }
      } else {
        if (Math.abs(p.x) > edge && !goalNearWallX) gx -= Math.sign(p.x) * (Math.abs(p.x) - edge) / (lim - edge) * 2;
        if (Math.abs(p.z) > edge && !goalNearWallZ) gz -= Math.sign(p.z) * (Math.abs(p.z) - edge) / (lim - edge) * 2;
      }
    }
    // Dodging: always blend enemy repulsion with target attraction; stronger when low HP or Untouched Dojo challenge, toned down on steadyCircle, roaming chase & full HP
    let k = lowHp ? 3 : untouchedChallenge ? 2.4 : capturing ? 0.4 : best?.isRoam ? 0.35 : best?.steadyCircle && !hurt ? 0.3 : bossIdx >= 0 ? 1.8 : hurt ? 1.8 : best ? 1.2 : 1.6;
    if (evasiveRelax > 0 && !lowHp && !hurt && !capturing) {
      k *= (bossIdx >= 0 ? (1 - 0.35 * evasiveRelax) : (1 - 0.65 * evasiveRelax));
    }
    let dx = gx + rx * k, dz = gz + rz * k;      // Final vector = attraction + repulsion
    if (lim) {                                   // Hugging boundary: remove outward component unless reaching an explicit goal inside walkLim
      if (bnd.radial) {
        const clampR = goalNearWallR ? 0.985 * lim : 0.90 * lim;
        if (pRad > clampR && pRad > 0.1) {
          const rxU = p.x / pRad, rzU = p.z / pRad;
          const outDot = dx * rxU + dz * rzU;
          if (outDot > 0) { dx -= rxU * (outDot + 0.35); dz -= rzU * (outDot + 0.35); }
        }
      } else {
        const clampX = goalNearWallX ? 0.985 * lim : 0.93 * lim;
        const clampZ = goalNearWallZ ? 0.985 * lim : 0.93 * lim;
        if (Math.abs(p.x) > clampX && Math.sign(dx) === Math.sign(p.x)) dx = -Math.sign(p.x) * 0.3;
        if (Math.abs(p.z) > clampZ && Math.sign(dz) === Math.sign(p.z)) dz = -Math.sign(p.z) * 0.3;
      }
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
      state.lastInput = input;                   // Used by clickable desktop HUD keybind dispatcher
      if (state.queuedHudKeys?.length) {
        const qk = state.queuedHudKeys.splice(0);
        for (const code of qk) {
          try { input?.pressed?.add?.(code); } catch {}
          try { input?.keys?.add?.(code); } catch {}
          setTimeout(() => { try { input?.keys?.delete?.(code); } catch {} }, 90);
        }
      }
      if (state.run !== run) {                   // Started a new run
        state.run = run;                         // Track current run (for auto-restart and panel)
        state.runStartingUntil = 0;              // Clear menu launch grace window once run frames begin
        // Archive previous run's full log & decisions before resetting for the new run
        if (state.log.length > 0 || state.runDecisions.length > 0) {
          const prevSp = state.runStarterSpecies || state.lastRunStats?.species || '';
          if (state.runsDone > 0 || state.runDecisions.length > 0 || state.log.length > 8) {
            state.archivedRuns.unshift({
              endedAt: new Date().toISOString(),
              species: prevSp,
              map: state.actualRunMap || '',
              diff: state.actualRunDiff || cfg.runDifficulty || '',
              stage: state.lastRunStats?.stage || 1,
              time: state.lastRunStats?.time || 0,
              kills: state.lastRunStats?.kills || 0,
              outcome: state.lastRunStats?.outcome || '',
              cause: state.lastRunStats?.cause || '',
              log: [...state.log].reverse(),
              decisions: cfg.storeDecisions ? [...state.runDecisions] : [],
            });
            if (state.archivedRuns.length > 5) state.archivedRuns.length = 5;
          }
        }
        state.log = [];                          // Fresh complete log for this run
        state.runDecisions = [];                 // Fresh decision log for this run
        state.lastLoggedGoalSig = '';
        state.lastLoggedPrimary = '';
        state.lastLoggedGoalAt = 0;
        state.menuStuck = { sig: '', since: 0, recoveries: state.menuStuck?.recoveries || 0 };
        state.bossBurstHeld = false;
        log(`Run started: ${String(run.player?.starter || run.player?.species || 'Pokémon')} · Stage ${run.stage || 1}`);
        state.billSkipSig = null;                // Reset per-run transient state so nothing leaks from previous run
        state.billSkipReason = null;
        state.billSkipAt = 0;
        state.billSkipStage = -1;
        state.billSoftlockTriedAt = 0;
        state.billVisitedSig = null;
        state.billModal = null;
        state.billUsedStage = -1;
        state.exploredStage = -1;
        state.exploredAllStage = -1;
        state.dmgTrackStage = -1;
        state.lastDmgAt = 0;
        state.lastActualDmgAt = 0;
        state.lastHpSeen = null;
        state.enemySeenStage = -1;
        state.stageHadEnemies = false;
        state.enemiesClearedSince = 0;
        state.campEffLeash = 0;
        state.megaUsedStage = '';
        state.manualGoal = null;
        state.exploredCells = new Set();
        state.exploredSeen = new Set();
        state.runTempo = { tier: 'steady', score: 0, fleeAt: [] };
        state.stageMemory = { stage: -1, berries: [], magnets: [], route: [] };
        state.activeGoldTarget = 0;
        state.autoPivotedIds = new Set();
        state.runStarterSpecies = String(run.player?.starter || run.player?.baseSpecies || run.player?.species || run.player?.name || run.player?.id || '');
        state.lastGuideSpecies = '';
        state.lastArchHarvestTs = 0;
        try { state.syncActiveBuildItems?.(state.runStarterSpecies, true); } catch {}
        try { state.harvestRunIntoArchitectPool?.(run); } catch {}
        state.altar = null;
        state.learnedArenaR = 0;
        state.learnedArenaStage = -1;
        state.wantRift = null;
        state.escapeFrom = null;
        state.sidestep = null;
        state.curTarget = null;
        state.orbitDir = 1;
        state.orbitFlipAt = 0;
        state.lastSidestepSign = 0;
        state.lastSidestepAt = 0;
        state.stuckFor = 0;
        state.clearedAt = 0;
        state.bossDeathPos = null;
        state.campDropsDoneStage = -1;
        state.portalCamp = false;
        state.overtimeStarted = false;
        state.overtimeStartAt = 0;
        state.fullHpSince = 0;
        state.portalEscape = false;
        state.autoPlanRecomputed = false;
        state.autoPickedStarter = null;
        state.autoPickedPlan = null;
        state.autoPickedMap = null;
        state.postRunClaimPending = false;
        state.postRunLabPending = false;
        state.preRunDustChecked = false;
        state.preRunBuildUpgradePending = false;
        state.preRunLabUpgradePending = false;
        state.preRunUpgradeBusy = false;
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
      if (state.holdShift) { input.keys.delete('ShiftLeft'); state.holdShift = false; } // Release ShiftLeft held by Bonk slide on previous frame
      if (state.holdUlt) { input.keys.delete('KeyR'); state.holdUlt = false; }       // Release Ult / Mega keys held by Portal Camp spam mode on previous frame
      if (state.holdForm) { input.keys.delete('KeyF'); state.holdForm = false; }
      const [ok, why] = checkAllowed(run);       // Ranked mode check
      state.allowed = ok; state.reason = why; state.runAllowed = ok;
      if (!ok) return;                           // Not allowed -> do nothing this frame
      if (run.meta?.profile && now - (state.lastProfileSyncAt || 0) > 3000) {
        state.lastProfileSyncAt = now;
        try { state.syncFromProfile?.(run.meta.profile); } catch {}
      }
      if (run.state !== 'play' || run.player?.dead) return;  // Do nothing while paused or dead

      const info = { danger: 0, close: 0, near10: 0, bossNear: false, bossD: null, fleeing: false, escaping: false, hazardNear: false, inTelegraph: false };
      let dir = steer(run, info, input);         // Compute direction & situational stats (still needed for Ult even if autoMove is off)
      // Optional planned-goal logging (cfg.logGoals, off by default): records primary & 2nd/next goal changes into the complete run log
      if (cfg.logGoals && state.target) {
        const g1 = cn(state.target);
        const g2 = state.subTarget ? cn(state.subTarget) : '';
        const gn = !g2 && state.nextTarget ? cn(state.nextTarget) : '';
        const gSig = `${g1}|${g2}|${gn}`;
        if (gSig !== state.lastLoggedGoalSig && (g1 !== state.lastLoggedPrimary || now - (state.lastLoggedGoalAt || 0) > 600)) {
          state.lastLoggedGoalSig = gSig;
          state.lastLoggedPrimary = g1;
          state.lastLoggedGoalAt = now;
          log(g2 ? `🧭 Goal: ${g1} ↳ 2nd: ${g2}` : gn ? `🧭 Goal: ${g1} · Next: ${gn}` : `🧭 Goal: ${g1}`);
        }
      }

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
      if (!isSpeedrun() && cfg.rifts !== false && rf && run.state === 'play') {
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

      // --- Boss Burst Alignment: ONLY active while planning to summon the Boss until the Boss is dead ---
      const u = run.ult, hpR = run.player.hp / run.player.maxHp;
      const formBossIdx = info.bossAlive ? info.bossIdx : (run.boss?.alive ? run.boss.bossIndex : -1);
      const formBossAlive = !!(info.bossAlive || (formBossIdx >= 0 && run.enemies?.alive?.[formBossIdx]));
      const burstAlign = cfg.bossBurstAlign !== false;
      const hasUnusedBossShrine = !!(run.interactables?.list || []).some((o) => o && !o.used && (o.kind === 'boss' || o.kind === 'shrine'));
      const bossSummonPlanned = !!(burstAlign && cfg.bossAt3 && !isEndless(run) && !run.tower && !run.expedition && !isFinal(run) &&
        !run.stageCleared && !run.bossSpawned && !formBossAlive &&
        (state.target === 'boss' || state.target === 'shrine' || (bossTime(run) && hasUnusedBossShrine)));
      state.bossBurstHeld = !!(bossSummonPlanned && ((u?.ready && hpR >= 0.35) || (run.forms?.charges > 0 && hpR >= 0.45)));

      // --- Auto Ultimate (R): normal general usage outside Boss summon/fight; Boss Burst Alignment applies strictly from Boss summon plan until Boss death ---
      // In Sanctuary (Legendary fight & Overtime), treat the entire arena like a boss fight: spam Ult & Mega on cooldown whenever any enemy is within 26m!
      const inSanct = isSanctuary(run);
      const inRiftField = !!(run.rifts?.inField || run.rifts?.active || run.rift?.active || run.inRift);
      // Portal Camp spam mode: while camping with any enemy within 30m, fire Ult / Mega the moment they are ready and keep the key held
      const campFoeNear = !!(state.portalCamp && Number.isFinite(info.nearD) && info.nearD < 30);
      const ultSpamNow = !!(cfg.campUltSpam && campFoeNear);
      const formSpamNow = !!(cfg.campMegaSpam && campFoeNear);
      const bossRiftSpamNow = !!(cfg.bossRiftUltSpam !== false && (formBossAlive || (inRiftField && (info.near10 >= 1 || (Number.isFinite(info.nearD) && info.nearD < 26)))));
      const sanctHasFoe = !!(inSanct && (formBossAlive || info.near10 >= 1 || (info.nearD != null && info.nearD < 26)));
      const bossUltMaxD = inSanct
        ? Math.max(16, (info.bossKeep || 11) + 5)
        : (burstAlign ? Math.min(15, Math.max(12.5, (info.bossKeep || 11) + 2)) : 15);
      const bossInUltRange = formBossAlive && info.bossD != null && info.bossD <= bossUltMaxD;
      const emergencyPanic = !!(cfg.emergencyBurn !== false && hpR > 0 && hpR < 0.25 && (info.near10 >= 1 || formBossAlive || info.inTelegraph));
      const generalUltTrig = emergencyPanic || info.roamNear || info.near10 >= cfg.ultMin || info.bossNear || (hpR < 0.3 && info.near10 >= 5) ||
        (info.diving && info.near10 >= 5 && (info.diveD < 4 || now - state.diveSince > 3500));
      const ultReadyTrig = (ultSpamNow || bossRiftSpamNow || emergencyPanic) ? true : sanctHasFoe
        ? true
        : formBossAlive
          ? (bossInUltRange || info.near10 >= cfg.ultMin || (hpR < 0.3 && info.near10 >= 5))
          : bossSummonPlanned
            ? (hpR < 0.35 && generalUltTrig)
            : generalUltTrig;
      const ultIsReady = !!(u && u.ready && !(u.active > 0));
      if (cfg.autoUlt && ultIsReady && now - state.lastUlt > ((ultSpamNow || bossRiftSpamNow || sanctHasFoe) ? 300 : 1000) && ultReadyTrig) {
        state.lastUlt = now;
        let fired = false;
        if (typeof u.fire === 'function') { try { u.fire(); fired = true; } catch {} }
        // Verify the direct call actually consumed the Ult; otherwise fall back to a real R key press
        if (!fired || (u.ready && !(u.active > 0))) tapKey(input, 'r', 'KeyR', 82);
        log(`Cast Ultimate (${info.near10} nearby${formBossAlive ? `, boss ${Math.round(info.bossD || 0)}m` : inRiftField ? ', rift' : inSanct ? ', sanctuary' : info.bossNear ? ', boss nearby' : ''})`);
        if (cfg.ultDive && info.diving && !info.bossNear && !formBossAlive) { // Only retreat after an actual Ult dive (never interrupt normal/Sanctuary camping!)
          const pp = run.player.pos, nb = info.diveFrom || [pp.x - (dir?.[0] || 0), pp.z - (dir?.[1] || 0)];
          state.escapeFrom = { x: nb[0], z: nb[1], until: now + 3000, label: 'Retreating after Ult' };
        }
        state.diveSince = 0;
      }
      // Keep R held while spamming at the portal camp or in Boss/Rift spam mode ONLY if the Ult is still ready after fire()
      if ((ultSpamNow || bossRiftSpamNow) && cfg.autoUlt && !!(u && u.ready && !(u.active > 0))) { input.keys.add('KeyR'); state.holdUlt = true; }

      // --- Mega Evolution / Forma Máxima (F): transform based on cfg.formMode & cfg.megaMinStage (aligned with Boss burst; spams on cooldown in Sanctuary!) ---
      const fm = run.forms;
      const megaZoneKey = run.sanctuary ? 'sanct' : (isEndless(run) ? `endless_${run.endless?.beaten || 0}` : String(run.stage || 1));
      if (fm && (fm.on || fm.active)) state.megaUsedStage = megaZoneKey;
      const megaBlockedOnePerZone = !!(cfg.oneMegaPerZone && state.megaUsedStage === megaZoneKey);
      const fmReady = !!fm && !megaBlockedOnePerZone && (typeof fm.ready === 'boolean' ? fm.ready : (fm.charges > 0 && !fm.on && !fm.active && !run.player?.dead && !fm.locked));
      const lateOrCamp = (state.portalCamp || (run.stageTime || 0) >= 540 || isEndless(run)) && info.near10 >= 1;
      const formEmergency = (hpR < 0.45 && info.near10 >= 4) || info.near10 >= Math.max(20, cfg.ultMin);
      const formMode = cfg.formMode || 'smart';
      const megaMinStg = Math.max(1, Math.min(4, Math.round(cfg.megaMinStage ?? 1)));
      const curBossStage = (run.sanctuary || isEndless(run)) ? 4 : (run.stage || 1);
      const megaBossStageOk = curBossStage >= megaMinStg;
      const holdFormForBoss = bossSummonPlanned && megaBossStageOk && hpR >= 0.45 && formMode !== 'always';
      const formReason = emergencyPanic ? 'emergency <25% HP'
        : formSpamNow ? 'camp spam' : sanctHasFoe ? (formBossAlive ? 'sanctuary boss' : 'sanctuary')
        : (formBossAlive && (megaBossStageOk || hpR < 0.35)) ? (megaBossStageOk ? 'boss fight' : 'boss low HP')
        : holdFormForBoss ? ''
        : formMode === 'always' && info.near10 >= 1 ? 'ready'
        : formMode === 'smart' && inRiftField && info.near10 >= 1 ? 'rift field'
        : formMode === 'smart' && lateOrCamp ? (state.portalCamp ? 'portal camp' : 'late wave')
        : formMode === 'smart' && formEmergency ? (hpR < 0.45 ? 'low HP' : 'dense crowd')
        : '';
      if (cfg.autoForm && fmReady && now - state.lastForm > ((formSpamNow || sanctHasFoe) ? 700 : 4000) && formReason) {
        state.lastForm = now;
        state.megaUsedStage = megaZoneKey;
        let transformed = false;
        if (typeof fm.fire === 'function') { try { fm.fire(); transformed = true; } catch {} }
        // Verify the direct call actually transformed; otherwise fall back to a real F key press
        const stillReady = typeof fm.ready === 'boolean' ? fm.ready : (fm.charges > 0 && !fm.on && !fm.active && !fm.locked);
        if (!transformed || stillReady) tapKey(input, 'f', 'KeyF', 70);
        log(`Mega / Max Form (${formReason}, charges: ${fm.charges ?? '?'})`);
      }
      const fmStillReady = !!fm && !(cfg.oneMegaPerZone && state.megaUsedStage === megaZoneKey) && (typeof fm.ready === 'boolean' ? fm.ready : (fm.charges > 0 && !fm.on && !fm.active && !run.player?.dead && !fm.locked));
      if (formSpamNow && cfg.autoForm && fmStillReady) { input.keys.add('KeyF'); state.holdForm = true; }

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
      const canAllyThrow = !!al && canRecruitAlpha(run, al, run.enemies) && (typeof al.canThrow === 'function'
        ? (() => { try { return !!al.canThrow(); } catch { return alIdxNow >= 0 && alDist < 9.5; } })()
        : (alIdxNow >= 0 && alDist < 9.5));
      if (cfg.getMons && canAllyThrow && now - state.lastThrow > 1000) { // Skip if ally team is full; throw Friend Ball at downed Alpha
        state.lastThrow = now;
        tryThrow(al, 'allyThrow', 'Friend Ball');
      }

      // --- Auto Interact (E): interact when standing next to a desired object ---
      const ia = run.interactables, near = ia?.nearest;     // nearest = object currently in E range
      const isManualIa = !!(state.manualGoal?.iaRef && near && state.manualGoal.iaRef === near);
      const busyForced = state.target === 'boss' || state.target === 'shrine' || state.target === 'portal'; // Rushing to summon boss or enter portal
      const chasingPriority = !!(info.roamD < Infinity && /^Hunt Roaming/i.test(state.target || '')) || /^Catch /i.test(state.target || '');
      const throwingNow = cfg.getMons && (canCapThrow || canAllyThrow); // Prioritize ball throw over nearby interactables
      const maxingRhydonNear = !!(near?.kind === 'rhydon' && cfg.maxRhydon && !run.bossSpawned && (run.roars || 0) < 3 && (state.rhydonMaxFail || 0) < 5);
      const useCd = (state.portalEscape && near?.kind === 'portal') ? 350 : maxingRhydonNear ? 400 : 800; // Snappier E presses when escaping via portal or maxing Rhydon
      // Suicune Sanctuary radio repeaters: tap E when standing next to an active relay
      if (state.target === 'Boss Gimmick: Cut Relay' && Array.isArray(run.sanctuary?.relays) && now - state.lastUse > 500) {
        const nearRelay = run.sanctuary.relays.find((rl) => rl && rl.on && Math.hypot(rl.x - run.player.pos.x, rl.z - run.player.pos.z) <= 4.5);
        if (nearRelay) {
          state.lastUse = now;
          tapKey(input, 'e', 'KeyE', 69);
          log('Boss Gimmick: toggled Suicune radio relay (E)');
        }
      }
      if (!throwingNow && !chasingPriority && near && !isStayInteractable(near) && !WALK_ONLY.has(near.kind) && (isManualIa || maxingRhydonNear || (!(busyForced && NPC_KINDS.has(near.kind)) && objectWeight(run, near) > 0)) && now - state.lastUse > useCd) {
        state.lastUse = now;
        state.visited.set(near, now);            // Remember to avoid repeating the same object
        if (near.kind === 'bill') state.billVisitedSig = moveSig(run);
        state.session = { kind: near.kind, start: now, acted: false, isUnknown: isUnknownInteractable(near) }; // Track who opened the modal and whether we acted
        if (near.kind === 'boss' || near.kind === 'shrine') state.escapeFrom = { x: near.x, z: near.z, until: now + 4000 }; // Retreat after summoning boss
        const roarsBefore = run.roars || 0;
        let okUse = false;
        if (typeof ia.interact === 'function') { try { ia.interact(near); okUse = true; } catch {} }
        if (!okUse) tapKey(input, 'e', 'KeyE', 69);
        if (near.kind === 'rhydon' && cfg.maxRhydon && !run.bossSpawned) {
          if ((run.roars || 0) >= 3 || near.used) {
            state.rhydonMaxRef = null;
            state.rhydonMaxFail = 0;
          } else {
            state.rhydonMaxRef = near;
            state.rhydonMaxFail = (run.roars || 0) > roarsBefore ? 0 : ((state.rhydonMaxFail || 0) + 1);
            if (state.rhydonMaxFail >= 5) state.rhydonMaxRef = null;
          }
        }
        log('Interact: ' + cn(near.kind));
        // Anti-softlock for future-proof unknown objects: ban for 2 min after 3 unresponsive E attempts
        if (isUnknownInteractable(near)) {
          if (!state.unknownTry) state.unknownTry = new WeakMap();
          if (!state.unknownBan) state.unknownBan = new WeakMap();
          const rec = state.unknownTry.get(near) || { tries: 0, firstAt: now };
          rec.tries++;
          state.unknownTry.set(near, rec);
          if (rec.tries >= 3 && !near.used) {
            state.unknownBan.set(near, now + 120000);
            if (state.target === near.kind) state.target = null;
            log(`❓ Unknown "${near.kind}" unresponsive — skipping`);
          }
        }
      }
      // Also handle unknown stand-near objects that aren't reported via ia.nearest (e.g. walk-up/charge objects with no E prompt)
      if (cfg.tryUnknown && !isSpeedrun() && !throwingNow && ia?.list?.length && run.player?.pos) {
        const up = run.player.pos;
        for (const uo of ia.list) {
          if (!uo || uo.used || !isUnknownInteractable(uo)) continue;
          if (state.unknownBan && (state.unknownBan.get(uo) || 0) > now) continue;
          const ud = Math.hypot(uo.x - up.x, uo.z - up.z);
          if (ud > Math.max(2.8, uo.r || 0)) continue;
          if (!state.unknownTry) state.unknownTry = new WeakMap();
          if (!state.unknownBan) state.unknownBan = new WeakMap();
          const curProg = uo.charge ?? uo.progress ?? null;
          const rec = state.unknownTry.get(uo) || { tries: 0, firstAt: now, initProg: curProg };
          if (curProg != null && rec.initProg != null && curProg > rec.initProg) {
            rec.initProg = curProg; rec.firstAt = now; rec.tries = 0; // Actively charging!
          } else if (now - rec.firstAt >= 3500 && rec.tries < 2 && now - state.lastUse > 900) {
            state.lastUse = now; rec.tries++;
            tapKey(input, 'e', 'KeyE', 69);
          } else if (now - rec.firstAt >= 5500 && !uo.used) {
            state.unknownBan.set(uo, now + 120000);
            if (state.target === uo.kind) state.target = null;
            log(`❓ Unknown "${uo.kind}" unresponsive — skipping`);
          }
          state.unknownTry.set(uo, rec);
          break;
        }
      }

      // --- Watchdog: if player hasn't moved >3m in watchMin minutes -> genuinely stuck, restart run ---
      // 2026-12-04: moved before autoMove check so watchdog operates independently of autoMove toggle
      const wp = run.player.pos;
      if (state.portalCamp || !state.wdAt || Math.hypot(wp.x - state.wdX, wp.z - state.wdZ) > 3) { state.wdX = wp.x; state.wdZ = wp.z; state.wdAt = now; }
      else if (cfg.watchdog && now - state.wdAt > cfg.watchMin * 60000) { state.wdAt = now; restartRun(run, `no movement for ${cfg.watchMin} min`); return; }

      // --- Focus-Fire Target Lock (run.lockTarget): makes partner & all allies focus Boss / Shiny / Treasure / Elite ---
      if (cfg.focusLock !== false && run.enemies && run.player?.pos) {
        const enL = run.enemies, lp = run.player.pos;
        const bIdxL = run.boss?.alive ? run.boss.bossIndex : -1;
        let bestLock = -1, bestScore = -1;
        for (let i = 0; i < enL.n; i++) {
          if (!enL.alive[i] || enL.dying?.[i] > 0 || enL.charm?.[i] > 0) continue;
          const fl = enL.flags?.[i] || 0;
          if (fl & 128) continue; // Never lock a weakened capture target!
          const d = Math.hypot(enL.x[i] - lp.x, enL.z[i] - lp.z);
          if (d > 24) continue;
          let sc = -1;
          if (i === bIdxL) sc = 1000 - d;
          else if (fl & 2048) sc = 900 - d;              // Shiny
          else if (fl & 16384) sc = 800 - d;             // Treasure
          else if (fl & (2 | 1 | 4096)) sc = 600 - d;    // Alpha / Elite / Totem
          if (sc > bestScore) { bestScore = sc; bestLock = i; }
        }
        if (bestLock >= 0) {
          run.lockTarget = bestLock;
          state.botLockedTarget = true;
        } else if (state.botLockedTarget) {
          run.lockTarget = -1;
          state.botLockedTarget = false;
        }
      } else if (state.botLockedTarget && 'lockTarget' in run) {
        run.lockTarget = -1;
        state.botLockedTarget = false;
      }

      // --- Auto-Use Consumable Orbs (KeyB -> run.novel.orbs[0] / run.orbs[0]) ---
      if (cfg.autoOrbs !== false && now - (state.lastOrbAt || 0) > 900) {
        const orbs = run.novel?.orbs || run.orbs;
        if (Array.isArray(orbs) && orbs.length > 0) {
          const orbType = String(orbs[0] || '').toLowerCase();
          const hpFracO = run.player.hp / Math.max(1, run.player.maxHp);
          const xpGround = (run.pickups && run.pickups.n) ? (() => {
            let c = 0; for (let i = 0; i < run.pickups.n; i++) if (run.pickups.alive[i] && run.pickups.kind[i] === 'xp') c++; return c;
          })() : 0;
          const portalOpenO = !!(run.interactables?.list?.some?.((o) => o.kind === 'portal' && !o.used));
          const magThreshold = Math.max(15, Number(cfg.smartMagnetMinXp ?? 150) || 150);
          const wantOrb =
            orbType === 'light' ||
            (orbType === 'heal' && hpFracO < 0.65) ||
            (orbType === 'magnet' && (portalOpenO || xpGround >= magThreshold || (run.stageTime || 0) > 480)) ||
            (orbType === 'blast' && (info.near10 >= 5 || (info.bossD != null && info.bossD < 10))) ||
            ((orbType === 'sleep' || orbType === 'stun') && (info.near10 >= 6 || info.close >= 3 || info.fleeing));
          if (wantOrb) {
            state.lastOrbAt = now;
            input.pressed.add('KeyB');
            log(`🔮 Used ${orbType} orb (B)`);
          }
        }
      }

      // --- Auto-Release Held Level-Ups (KeyL -> openHeldLevels) ---
      if (cfg.autoReleaseLevels !== false && (run.pendingLevels || 0) > 0 && now - (state.lastReleaseLvAt || 0) > 1500) {
        const held = typeof run.levelsHeld === 'function' ? !!run.levelsHeld() : false;
        if (held) {
          const bossOrPortalNear = !!(run.boss?.alive || state.portalCamp || run.interactables?.list?.some?.((o) => (o.kind === 'portal' || o.kind === 'boss' || o.kind === 'shrine') && !o.used && Math.hypot(o.x - wp.x, o.z - wp.z) < 14));
          const safeStack = (run.pendingLevels >= 3) && !info.fleeing && !info.inTelegraph;
          if (bossOrPortalNear || safeStack) {
            state.lastReleaseLvAt = now;
            input.pressed.add('KeyL');
            log(`⬆️ Released ${run.pendingLevels} held level-up(s) (L)`);
          }
        }
      }

      if (!cfg.autoMove) return;                 // Auto-move disabled -> do not take over movement
      if (input.stickX || input.stickY) return;  // Gamepad/touch stick active -> yield to player

      // --- Auto Dodge (Shift dash): verify safe escape vector when cfg.safeDash is ON so we never dash into walls or straight into a boss ---
      const nearBoss = info.bossD != null && info.bossD < 7;            // Boss is close
      const relaxEvasive = info.evasiveRelax || 0;
      const crowdDash = (relaxEvasive > 0.25 || (info.megaActive && !info.inTelegraph)) ? false : (info.close >= 3 || info.danger > 4); // Turn down crowd/ambient dashes after staying at full HP or during Mega Form crowd-push immunity
      const hasShedShell = !!(cfg.itemSlideTech !== false && run.player?.items?.has?.('shed-shell'));
      const shedIframeReady = hasShedShell && (info.inTelegraph || info.hazardNear) && run.player.grounded && (run.player.slideCd ?? 0) <= 0;
      const wantDash = shedIframeReady || nearBoss || info.escaping || info.inTelegraph || info.hazardNear || (info.fleeing ? info.close >= 1 : crowdDash);
      const baseDodgeCd = shedIframeReady ? 150 : (info.inTelegraph || info.fleeing || nearBoss || info.escaping ? 1100 : 2000);
      const dodgeCd = (!info.fleeing && !info.escaping && !nearBoss && relaxEvasive > 0) ? Math.round(baseDodgeCd * (1 + relaxEvasive * 1.2)) : baseDodgeCd;
      if (cfg.autoDodge && run.player.grounded && wantDash && now - state.lastDodge > dodgeCd) {
        let dashOk = true;
        if (cfg.safeDash !== false && dir && run.player?.pos) {
          const dp = run.player.pos, bndD = getArenaBounds(run);
          const landX = dp.x + dir[0] * 7.5, landZ = dp.z + dir[1] * 7.5;
          // Don't dash straight into a map/Shrine wall
          if (isPastWall(landX, landZ, bndD, bndD.radial ? 0.90 : 0.93)) dashOk = false;
          // Don't dash straight toward an active close Boss
          const bIdxD = run.boss?.alive ? run.boss.bossIndex : -1;
          if (dashOk && bIdxD >= 0 && run.enemies?.alive?.[bIdxD]) {
            const bx = run.enemies.x[bIdxD] - dp.x, bz = run.enemies.z[bIdxD] - dp.z, bd = Math.hypot(bx, bz) || 1;
            if (bd < 14 && (dir[0] * bx + dir[1] * bz) / bd > 0.35) dashOk = false;
          }
          // If trapped in an AoE/boss danger and current dir is blocked by wall/boss, redirect dash cleanly inward!
          if (!dashOk && (info.inTelegraph || nearBoss)) {
            const safeV = breakoutDir(run);
            if (safeV) { dir = safeV; dashOk = true; }
          }
        }
        if (dashOk) {
          state.lastDodge = now;
          input.pressed.add('ShiftLeft');          // Equivalent to tapping Left Shift; read by game later in the same frame
        }
      }

      // --- Auto Jump + Anti-Stuck + Smart Climb / Terrain / Lava / Water Routing ---
      let moveDir = dir;
      const pl = run.player, pos = pl.pos;
      const canClimb = !!(cfg.smartClimb !== false && (pl.floats || pl.climbing || pl.types?.some?.((t) => t === 'fighting' || t === 'bug' || t === 'ghost')));
      if (!state.stuckAt) { state.stuckX = pos.x; state.stuckZ = pos.z; state.stuckY = pos.y || 0; state.stuckAt = now; state.stuckFor = 0; }
      else if (now - state.stuckAt > 500) {      // Check displacement every 0.5s
        const moved = Math.hypot(pos.x - state.stuckX, pos.z - state.stuckZ);
        const climbedY = canClimb ? Math.abs((pos.y || 0) - (state.stuckY || 0)) : 0;
        const climbingNow = !!(canClimb && (pl.climbing || climbedY > 0.35));
        state.stuckFor = (dir && moved < 0.4 && !climbingNow) ? state.stuckFor + 0.5 : 0; // Climbers moving vertically up cliffs are NOT stuck!
        state.stuckX = pos.x; state.stuckZ = pos.z; state.stuckY = pos.y || 0; state.stuckAt = now;
        const bndE = getArenaBounds(run);
        // Self-calibrate circular Shrine arena radius if we hit an invisible wall while pushing radially outward!
        if (isSanctuary(run) && state.stuckFor >= 0.5 && dir) {
          const rNow = Math.hypot(pos.x, pos.z);
          if (rNow >= 12 && (pos.x * dir[0] + pos.z * dir[1]) / rNow > 0.4) {
            if (!state.learnedArenaR || state.learnedArenaStage !== run.stage || rNow < state.learnedArenaR) {
              state.learnedArenaR = Math.round((rNow + 1.5) * 10) / 10;
              state.learnedArenaStage = run.stage;
              log(`🧭 Shrine wall calibrated (~${Math.round(state.learnedArenaR)}m radius)`);
            }
          }
        }
        const atEdge = isPastWall(pos.x, pos.z, getArenaBounds(run), bndE.radial ? 0.84 : 0.88);   // At map/Shrine edge
        const atExplicitEdgeTarget = !!(state.curTarget && !/^Fight |^Clear mob|^Roam map|^Seek enemies/i.test(state.curTarget.label || '') && Math.hypot(state.curTarget.x - pos.x, state.curTarget.z - pos.z) < 4.5);
        if (atEdge && !atExplicitEdgeTarget && state.stuckFor >= 1 && dir) { // Stuck at map edge for 1s (and not standing at an explicit goal): break out inward
          const b = breakoutDir(run);
          state.sidestep = { x: b[0], z: b[1], until: now + 2500 };
          state.stuckFor = 0; log('Trapped at edge, breaking out');
          if (cfg.autoDodge && pl.grounded && now - state.lastDodge > 800) { state.lastDodge = now; input.pressed.add('ShiftLeft'); } // Dash out
        } else if (state.stuckFor >= 1.2 && dir) { // Clearance-aware obstacle sidestepping: pick the open side away from walls & enemy crowds!
          const angles = [1.13, -1.13, 1.66, -1.66, 2.18, -2.18]; // ±65°, ±95°, ±125°
          const enS = run.enemies;
          const recentSign = (now - (state.lastSidestepAt || 0) < 4000) ? (state.lastSidestepSign || 0) : 0;
          let bestV = [-dir[1], dir[0]], bestSign = 1, bestPen = Infinity;
          for (const ang of angles) {
            const c = Math.cos(ang), s = Math.sin(ang);
            const vx = dir[0] * c - dir[1] * s, vz = dir[0] * s + dir[1] * c;
            const pxS = pos.x + vx * 5.0, pzS = pos.z + vz * 5.0;
            let pen = 0;
            if (bndE.lim > 0) pen += wallPenalty(pxS, pzS, bndE, 0.80) * 6.0;
            if (enS) {
              let cr = 0;
              for (let j = 0; j < enS.n; j++) {
                if (enS.alive[j] && !enS.dying?.[j] && Math.hypot(enS.x[j] - pxS, enS.z[j] - pzS) < 5) cr++;
              }
              pen += cr * 1.1;
            }
            const sgn = ang > 0 ? 1 : -1;
            if (recentSign && sgn === recentSign) pen += 1.5; // Avoid bouncing back into the same obstacle twice
            pen += Math.abs(ang) * 0.25;                      // Slightly prefer forward-angled detours (±65°/±95°)
            if (pen < bestPen) { bestPen = pen; bestV = [vx, vz]; bestSign = sgn; }
          }
          state.sidestep = { x: bestV[0], z: bestV[1], until: now + 1000 };
          state.lastSidestepSign = bestSign;
          state.lastSidestepAt = now;
          state.stuckFor = 0; log('Stuck on obstacle, sidestepping clear');
        }
      }
      if (state.sidestep && now < state.sidestep.until) moveDir = [state.sidestep.x, state.sidestep.z];
      // Smart Terrain, Lava, Water & Obstacle Lookahead (uses PokéBonk's exact terrain.heightAt / walkClear / waterAt / isLava)
      let wantWaterJump = false;
      if (cfg.smartTerrain !== false && moveDir && run.terrain && !state.altar && !info.inTelegraph) {
        const tr = run.terrain;
        const isFire = !!pl.types?.includes?.('fire');
        const isWater = !!pl.types?.includes?.('water');
        const plR = pl.radius || 0.6;
        const curYT = Number.isFinite(pos.y) ? pos.y : 0;
        const evalTerrainDir = (ux, uz) => {
          let pen = 0;
          try {
            if (!canClimb && typeof tr.walkClear === 'function') {
              if (!tr.walkClear(pos.x, pos.z, ux, uz, 4.2, plR)) pen += 5.5;
            }
            if (typeof tr.heightAt === 'function') {
              for (const distT of [2.5, 4.8]) {
                const tx = pos.x + ux * distT, tz = pos.z + uz * distT;
                const h = tr.heightAt(tx, tz, curYT);
                if (!Number.isFinite(h)) continue;
                if (tr.isLava && !isFire && h <= (tr.waterLevel ?? -99) + 0.15) pen += 12.0; // Non-Fire takes 8% max HP + knockup in lava!
                if (!tr.isLava && !tr.frozen && typeof tr.waterAt === 'function') {
                  const wl = tr.waterAt(tx, tz);
                  if (Number.isFinite(wl) && h < wl - 0.55) pen += isWater ? -1.2 : 2.6; // Water surfs +35%; non-Water slowed to 70%
                }
                if (!canClimb && h > curYT + 1.45) pen += 4.5; // Steep unwalkable cliff ahead
              }
            }
          } catch {}
          return pen;
        };
        const fwdPen = evalTerrainDir(moveDir[0], moveDir[1]);
        if (fwdPen >= 2.2) {
          let bestDirT = moveDir, bestScoreT = fwdPen;
          for (const angT of [0.44, -0.44, 0.87, -0.87, 1.35, -1.35]) { // ±25°, ±50°, ±77°
            const cT = Math.cos(angT), sT = Math.sin(angT);
            const vx = moveDir[0] * cT - moveDir[1] * sT, vz = moveDir[0] * sT + moveDir[1] * cT;
            const sc = evalTerrainDir(vx, vz) + Math.abs(angT) * 0.7;
            if (sc < bestScoreT - 0.4) { bestScoreT = sc; bestDirT = [vx, vz]; }
          }
          if (bestDirT !== moveDir) {
            moveDir = bestDirT;
          } else if (!isWater && !tr.isLava && !tr.frozen && typeof tr.waterAt === 'function' && typeof tr.heightAt === 'function') {
            // Unavoidable deep water puddle ahead for non-Water Pokémon -> jump cleanly over it!
            wantWaterJump = true;
          }
        }
      }
      const stuck = state.stuckFor >= 0.5;
      const hasAirBalloon = (() => {
        try {
          const it = pl.items;
          if (!it) return false;
          const re = /air\s*balloon|balloon|globo|气球/i;
          if (typeof it.forEach === 'function') {
            let ok = false;
            it.forEach((v, k) => { if (v > 0 && re.test(String(k || ''))) ok = true; });
            return ok;
          }
          if (Array.isArray(it)) return it.some((x) => re.test(String(x?.id || x?.name || x || '')));
          if (typeof it === 'object') return Object.entries(it).some(([k, v]) => v > 0 && re.test(k));
        } catch {}
        return false;
      })();
      const canGlide = !!(pl.floats || pl.canGlide || pl.glide || pl.types?.includes?.('flying') || hasAirBalloon);
      const nearGroundGoal = !!(state.curTarget && !state.curTarget.keep && !/^Fight |^Clear mob|^Roam map|^Seek enemies/i.test(state.curTarget.label || '') && Math.hypot(state.curTarget.x - pos.x, state.curTarget.z - pos.z) < 2.8);
      const airUrgent = !!(stuck || info.fleeing || info.inTelegraph || info.hazardNear);
      const wantJumpNow = wantWaterJump || !!info.wantWaveJump || (cfg.jumpMode === 'always'
        ? !nearGroundGoal || stuck
        : cfg.jumpMode === 'combat'
          ? (airUrgent || (!nearGroundGoal && !!(state.curTarget && Math.hypot(state.curTarget.x - pos.x, state.curTarget.z - pos.z) > 10)))
          : stuck);
      // --- Bonk Movement Tech v2 (Calibrated to PokéBonk's real physics engine!) ---
      // Engine facts:
      //  • Airborne Quake/Source air-accel: addSpeed = max(0, min(0.9*A - dot(vel, wish), 5*A*dt)), capped at 1.7*A (+70% speed!)
      //  • Landing with vel.y < -8 grants landBuffer = 0.12s (preserves 97% horizontal momentum on frame-1 B-hop!)
      //  • ShiftLeft is a TAP (never hold): sets vel = 1.9*A (2.3*A on ice) with slideT=0.55s (0.9s ice) & exp(-2.2*dt) decay
      //    -> On normal ground, slideT decays to 0.57*A so DON'T spam slide during B-hop; DO tap slide on ice (1.71*A avg) or from standstill!
      //    -> NEVER tap ShiftLeft while airborne (triggers ground-slam dive: vel *= 0.35!)
      //  • Flying/Charizard Space-hold gliding lerps vel back to 1.0*A and caps vel.y = -2 (preventing landBuffer), so skip glide during fast B-hop!
      const isBonkMode = cfg.jumpMode === 'bonk' || cfg.jumpMode === 'bonk_noglide';
      const useBonk = cfg.autoJump && (isBonkMode || cfg.bonkMove === true);
      let bonkHandledGround = false;
      let bonkAirStrafeActive = false;
      let bonkPreStrafeDir = null;
      let bonkSuppressGlide = false;
      const curY = Number.isFinite(pos.y) ? pos.y : 0;
      const prevY = Number.isFinite(state.bonkPrevY) ? state.bonkPrevY : curY;
      const bonkDt = state.bonkPrevAt ? Math.max(0.008, Math.min(0.05, (now - state.bonkPrevAt) / 1000)) : (1 / 60);
      const rawSlopeVy = (curY - prevY) / bonkDt;
      state.bonkSlopeEma = Number.isFinite(state.bonkSlopeEma) ? (state.bonkSlopeEma * 0.65 + rawSlopeVy * 0.35) : rawSlopeVy;
      state.bonkPrevY = curY;
      state.bonkPrevAt = now;
      const moveSpdStat = (pl.stats?.moveSpeed > 0 ? pl.stats.moveSpeed : (run.stats?.moveSpeed > 0 ? run.stats.moveSpeed : 1));
      const statBaseA = 6.3 * moveSpdStat; // Exact PokéBonk base speed constant (Zc = 6.3)
      const vxB = Number.isFinite(pl.vel?.x) ? pl.vel.x : 0;
      const vzB = Number.isFinite(pl.vel?.z) ? pl.vel.z : 0;
      const velSpdB = Math.hypot(vxB, vzB);
      if (pl.grounded && !(pl.slideT > 0) && !(pl.landBuffer > 0) && !(pl.slip > 0.5) && velSpdB > statBaseA * 0.9 && velSpdB < statBaseA * 1.45) {
        state.bonkBaseA = state.bonkBaseA ? (state.bonkBaseA * 0.85 + velSpdB * 0.15) : velSpdB;
      }
      const baseA = Math.max(statBaseA, state.bonkBaseA || statBaseA);
      if (useBonk && moveDir && !state.altar && !state.portalCamp && !info.fleeing && !info.inTelegraph && !info.hazardNear) {
        const tgtDistB = state.curTarget ? Math.hypot(state.curTarget.x - pos.x, state.curTarget.z - pos.z) : 99;
        const longTravel = tgtDistB > 7.5 && !nearGroundGoal;
        const straightHead = !state.smoothDir || (moveDir[0] * state.smoothDir[0] + moveDir[1] * state.smoothDir[1]) >= 0.88;
        const bndB = getArenaBounds(run);
        const landBX = pos.x + moveDir[0] * 9, landBZ = pos.z + moveDir[1] * 9;
        let slideSafe = !isPastWall(landBX, landBZ, bndB, bndB.radial ? 0.86 : 0.89);
        const bIdxB = run.boss?.alive ? run.boss.bossIndex : -1;
        if (slideSafe && bIdxB >= 0 && run.enemies?.alive?.[bIdxB]) {
          const bbx = run.enemies.x[bIdxB] - pos.x, bbz = run.enemies.z[bIdxB] - pos.z, bbd = Math.hypot(bbx, bbz) || 1;
          if (bbd < 16 && (moveDir[0] * bbx + moveDir[1] * bbz) / bbd > 0.25) slideSafe = false;
        }
        // Lookahead slope via terrain.heightAt if available, else smoothed EMA
        let steepUphill = pl.grounded && state.bonkSlopeEma > 1.4;
        if (pl.grounded && typeof run.terrain?.heightAt === 'function') {
          try {
            const hAhead = run.terrain.heightAt(pos.x + moveDir[0] * 3.5, pos.z + moveDir[1] * 3.5, curY);
            if (Number.isFinite(hAhead)) steepUphill = (hAhead - curY) > 1.35;
          } catch {}
        }
        const onIce = (pl.slip || 0) > 0.5;
        const slidingNow = (pl.slideT || 0) > 0.02;
        const slideReady = (pl.slideCd || 0) <= 0 && !slidingNow;
        const hasSlideProc = !!(pl.items && typeof pl.items.has === 'function' && (pl.items.has('soda-pop') || pl.items.has('shed-shell')));
        bonkHandledGround = !stuck;
        // 1) Ice Slide (2.3x speed, 1.71x avg over 0.9s) or Standstill/Proc launch tap (single-frame ShiftLeft tap, never held, never airborne!)
        if (pl.grounded && longTravel && straightHead && slideSafe && slideReady && (onIce || (velSpdB < baseA * 0.55 && tgtDistB > 12) || (hasSlideProc && velSpdB < baseA * 1.15 && tgtDistB > 14))) {
          input.pressed.add('ShiftLeft');
          state.lastBonkSlide = now;
        } else if (pl.grounded && longTravel && !steepUphill && !slidingNow && !onIce) {
          // 2) Frame-perfect Bunny-Hop on landing (catches PokéBonk's 120ms landBuffer = 0.12 momentum window!)
          input.pressed.add('Space');
          state.lastAirJump = now;
        }
        // 3) Exact Quake/Source Optimal Air-Strafing: steers wishDir at acos((0.9*A - 5*A*dt)/spd) to accelerate up to 1.70*A (+70% speed!)
        if (!pl.grounded && longTravel && !slidingNow && !airUrgent && velSpdB > baseA * 0.65) {
          const tgtAng = Math.atan2(moveDir[1], moveDir[0]);
          const velAng = Math.atan2(vzB, vxB);
          const angErr = Math.atan2(Math.sin(tgtAng - velAng), Math.cos(tgtAng - velAng));
          if (Math.abs(angErr) < 1.35) {
            if (angErr > 0.18) state.bonkStrafeSign = 1;
            else if (angErr < -0.18) state.bonkStrafeSign = -1;
            else if (!state.bonkStrafeSign) state.bonkStrafeSign = 1;
            const cosOpt = Math.max(-0.5, Math.min(0.98, (0.9 * baseA - 5 * baseA * bonkDt) / velSpdB));
            const wishAng = velAng + Math.acos(cosOpt) * state.bonkStrafeSign;
            bonkPreStrafeDir = [moveDir[0], moveDir[1]];
            moveDir = [Math.cos(wishAng), Math.sin(wishAng)];
            bonkAirStrafeActive = true;
          }
          // Suppress Space-hold gliding while carrying B-hop momentum (>1.05x) so glide doesn't brake vel back to 1.0x or skip landBuffer!
          if (velSpdB > baseA * 1.05) bonkSuppressGlide = true;
        }
      }

      // --- Item & Dive-Slam Combat Tech (Mach Bike ram, Iron Ball quake hop, Airborne Dive-Slam) ---
      if (cfg.itemSlideTech !== false && moveDir && !state.altar && !info.fleeing && !info.inTelegraph) {
        const hasMachBike = !!(pl.items && typeof pl.items.has === 'function' && pl.items.has('mach-bike'));
        const hasIronBall = !!(pl.items && typeof pl.items.has === 'function' && pl.items.has('iron-ball'));
        // 1) Mach Bike ramming slide through enemy crowds (scales with moveSpeed)
        if (hasMachBike && pl.grounded && (pl.slideCd ?? 0) <= 0 && !(pl.slideT > 0) && info.near10 >= 4 && !input.pressed.has('ShiftLeft')) {
          input.pressed.add('ShiftLeft');
          state.lastDodge = now;
        }
        // 2) Iron Ball quake hop near enemies (landing with vel.y < -8 triggers armor-scaling AoE Quake + Stun!)
        if (hasIronBall && pl.grounded && (pl.landCd ?? 0) <= 0 && info.near10 >= 3 && !nearGroundGoal && !input.pressed.has('Space')) {
          input.pressed.add('Space');
          state.lastAirJump = now;
        }
        // 3) Airborne Ground-Slam Dive (ShiftLeft while >1.5m above ground over >=2 close enemies: height-scaled AoE + Stun + 0.3s i-frames!)
        if (!pl.grounded && !pl.diving && !pl.climbing && (pl.slamCd ?? 0) <= 0 && info.close >= 2 && !input.pressed.has('ShiftLeft')) {
          const gH = (typeof run.terrain?.heightAt === 'function') ? run.terrain.heightAt(pos.x, pos.z, curY) : 0;
          const airH = curY - (Number.isFinite(gH) ? gH : 0);
          const diveBuffed = hasAirBalloon || (typeof run.relics?.diveArea === 'function' && run.relics.diveArea() > 1);
          if (airH >= (diveBuffed ? 1.5 : 2.4)) {
            input.pressed.add('ShiftLeft');
            state.holdSpace = false;
            input.keys.delete('Space');
          }
        }
      }

      if (cfg.autoJump && moveDir) {
        if (pl.grounded && wantJumpNow && !bonkHandledGround) {
          input.pressed.add('Space');                                                // Grounded: jump
          state.lastAirJump = now;
        } else if (!pl.grounded) {
          const vy = pl.vel?.y ?? -1;
          const allowMulti = cfg.autoMultiJump !== false && (pl.jumpsLeft || 0) > 0 && vy <= 0 && (now - (state.lastAirJump || 0) >= 180);
          if (allowMulti && (airUrgent || ((wantJumpNow || useBonk) && !nearGroundGoal) || (hasAirBalloon && !nearGroundGoal))) {
            input.pressed.add('Space');                                              // Air Balloon / extra mid-air jump
            state.lastAirJump = now;
          }
          const allowGlideMode = cfg.autoGlide !== false && cfg.jumpMode !== 'bonk_noglide';
          if (allowGlideMode && canGlide && !bonkSuppressGlide && vy <= 0.25 && (airUrgent || ((wantJumpNow || useBonk) && !nearGroundGoal)) && !input.keys.has('Space')) {
            input.keys.add('Space'); state.holdSpace = true;                         // Flying / floating Pokémon (e.g. Charizard) or Air Balloon: hold Space to glide!
          }
        }
      }

      if (!moveDir) { state.smoothDir = null; state.lastSmoothAt = now; return; }
      dir = moveDir;
      // Frame-rate-independent angular turn-rate smoothing: eliminates jerky 1-frame snaps and micro-twitches at any FPS
      // while keeping full unit speed (1.0) and snapping instantaneously for hazards, AoE telegraphs, fleeing, portal escape, dashes, and sidesteps!
      const rawDt = state.lastSmoothAt ? (now - state.lastSmoothAt) / 1000 : (1 / 60);
      const smoothDt = rawDt > 0.001 ? Math.min(0.08, rawDt) : (1 / 60);
      const smPos = run.player?.pos;
      const teleported = !!(smPos && state.lastSmoothPos && Math.hypot(smPos.x - state.lastSmoothPos.x, smPos.z - state.lastSmoothPos.z) > 6);
      if (smPos) state.lastSmoothPos = { x: smPos.x, z: smPos.z };
      state.lastSmoothAt = now;
      if (cfg.smoothMove !== false) {
        const urgentTurn = !!(teleported || bonkAirStrafeActive || info.escaping || info.inTelegraph || info.hazardNear || info.fleeing || (state.sidestep && now < state.sidestep.until) || (now - (state.lastDodge || 0) < 350));
        const ambientSweep = !!(SECONDARY_ONLY_PICKUPS.has(state.subTarget) || /^Roam map|^Seek enemies/i.test(state.target || ''));
        if (urgentTurn || !state.smoothDir) {
          state.smoothDir = bonkPreStrafeDir ? bonkPreStrafeDir : [dir[0], dir[1]];
        } else {
          const cx = state.smoothDir[0], cz = state.smoothDir[1];
          const dAng = Math.atan2(cx * dir[1] - cz * dir[0], cx * dir[0] + cz * dir[1]);
          const absAng = Math.abs(dAng);
          if (absAng < 0.035) {
            // Tiny <2° micro-twitch deadband: keep steady heading
            dir = [cx, cz];
          } else {
            const nearObjTurn = !!(smPos && state.curTarget && Math.hypot(state.curTarget.x - smPos.x, state.curTarget.z - smPos.z) < 6.5);
            const iceSkating = !!(cfg.iceSkate !== false && (pl.slip || 0) > 0.5 && pl.grounded && !nearObjTurn);
            const maxRate = iceSkating ? 5.5 : (nearObjTurn ? 22.0 : (ambientSweep ? 8.5 : 16.5)); // On ice: smooth sweeping arcs (<45°) preserve +50% skateT speed bonus!
            const maxStep = maxRate * smoothDt;
            const step = absAng <= maxStep ? dAng : (dAng >= 0 ? maxStep : -maxStep);
            const cs = Math.cos(step), sn = Math.sin(step);
            const nxS = cx * cs - cz * sn, nzS = cx * sn + cz * cs;
            const nLen = Math.hypot(nxS, nzS) || 1;
            dir = [nxS / nLen, nzS / nLen];
            state.smoothDir = [dir[0], dir[1]];
          }
        }
      } else {
        state.smoothDir = [dir[0], dir[1]];
      }
      // Google-Maps-style "look in walking direction" camera tracking (when compass lock is active & user isn't dragging)
      if (cfg.camFollowWalk && !state.camDragging && run.state === 'play') {
        const wxC = velSpdB > 1.2 ? vxB : dir[0];
        const wzC = velSpdB > 1.2 ? vzB : dir[1];
        if (Math.hypot(wxC, wzC) > 0.25) {
          const wantYaw = Math.atan2(-wxC, -wzC);
          const curYaw = Number.isFinite(run.camYaw) ? run.camYaw : 0;
          const diffYaw = Math.atan2(Math.sin(wantYaw - curYaw), Math.cos(wantYaw - curYaw));
          run.camYaw = curYaw + diffYaw * Math.min(1, smoothDt * 4.5);
        }
      }
      const yaw = run.camYaw || 0;               // Camera horizontal yaw; movement input is camera-relative
      // In-game basis: forward = (-sin yaw, -cos yaw), right = (cos yaw, -sin yaw)
      const fwd = dir[0] * -Math.sin(yaw) + dir[1] * -Math.cos(yaw);
      const right = dir[0] * Math.cos(yaw) + dir[1] * -Math.sin(yaw);
      input.stickX = right; input.stickY = fwd;  // Write virtual stick; keyboard arrows/WASD override it

      // Publish visual movement trainer telemetry (camera-relative WASD, velocity vs wishdir compass, tap flash timestamps & coaching tip)
      if (input.pressed.has('Space')) state.mhSpaceTapAt = now;
      if (input.pressed.has('ShiftLeft')) state.mhShiftTapAt = now;
      const vFwd = velSpdB > 0.2 ? ((vxB / velSpdB) * -Math.sin(yaw) + (vzB / velSpdB) * -Math.cos(yaw)) : fwd;
      const vRight = velSpdB > 0.2 ? ((vxB / velSpdB) * Math.cos(yaw) + (vzB / velSpdB) * -Math.sin(yaw)) : right;
      const strafeDeg = (velSpdB > 0.5)
        ? Math.round(Math.abs(Math.atan2(vRight * fwd - vFwd * right, vRight * right + vFwd * fwd)) * 180 / Math.PI)
        : 0;
      const landBufOn = (pl.landBuffer || 0) > 0;
      let moveTip = '';
      if (pl.diving) moveTip = '💥 Dive-Slam: Shift in air → AoE stun + i-frames';
      else if (bonkAirStrafeActive) moveTip = `⚡ Air-strafe ${state.bonkStrafeSign > 0 ? 'R' : 'L'} (${strafeDeg}° off vel) → +speed`;
      else if (state.holdSpace) moveTip = '🪂 Gliding: hold Space to float over mobs';
      else if (pl.climbing) moveTip = '🧗 Climbing cliff straight up';
      else if ((pl.slideT || 0) > 0.02) moveTip = (pl.slip || 0) > 0.5 ? '❄️ Ice Slide (2.3× burst!)' : '💨 Slide burst (tap Shift)';
      else if (landBufOn) moveTip = '🦘 Landing buffer (120ms) → tap Space now!';
      else if (pl.surfing) moveTip = '🌊 Surfing water (+35% speed)';
      else if ((pl.slip || 0) > 0.5) moveTip = '❄️ Ice skating: smooth turns keep +50% speed';
      else if (isBonkMode && pl.grounded) moveTip = '⚡ B-hop ready: tap Space on landing';
      else moveTip = pl.grounded ? '🏃 Running' : '🦘 Airborne';
      state.moveHud = {
        spd: Math.round(velSpdB * 10) / 10,
        base: Math.round(baseA * 10) / 10,
        mul: baseA > 0 ? Math.round((velSpdB / baseA) * 100) / 100 : 1,
        grounded: !!pl.grounded,
        landBuf: landBufOn,
        strafe: bonkAirStrafeActive ? (state.bonkStrafeSign > 0 ? 'R' : 'L') : '',
        strafeDeg,
        glide: !!state.holdSpace,
        climb: !!pl.climbing,
        surf: !!pl.surfing,
        ice: (pl.slip || 0) > 0.5,
        slide: (pl.slideT || 0) > 0.02,
        dive: !!pl.diving,
        jumps: Math.max(0, Math.floor(pl.jumpsLeft || 0)),
        locked: (run.lockTarget ?? -1) >= 0,
        mega: !!run.forms?.on,
        mode: cfg.jumpMode || 'always',
        w: fwd > 0.28, s: fwd < -0.28, d: right > 0.28, a: right < -0.28,
        spaceTap: (now - (state.mhSpaceTapAt || 0)) < 280,
        shiftTap: (now - (state.mhShiftTapAt || 0)) < 280,
        wx: right, wy: -fwd, vx: vRight, vy: -vFwd,
        tip: moveTip,
        at: now,
      };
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

  // ---- Manual Map / Marker Goal Setters (called by clicking #pb-radar or PokéBonk's expanded map / markers) ----
  state.clearManualGoal = () => {
    if (state.manualGoal) {
      log(`📍 Cleared manual goal: ${state.manualGoal.label}`);
      state.manualGoal = null;
    }
  };
  state.setManualGoalFromWorld = (wx, wz, snapRadius = 18) => {
    if (cfg.mapClickGoal === false) return null;
    const run = state.run;
    if (!run || !Number.isFinite(wx) || !Number.isFinite(wz)) return null;
    const stage = run.stage || 1;
    let bestIa = null, bestIaD = snapRadius;
    for (const o of (run.interactables?.list || [])) {
      if (!o || isInteractableDone(o) || !Number.isFinite(o.x) || !Number.isFinite(o.z)) continue;
      const d = Math.hypot(o.x - wx, o.z - wz);
      if (d < bestIaD) { bestIaD = d; bestIa = o; }
    }
    if (bestIa) {
      const lbl = cn(bestIa.kind || 'Object');
      state.manualGoal = { x: bestIa.x, z: bestIa.z, label: lbl, stage, iaRef: bestIa, enemyIdx: -1, setAt: performance.now() };
      state.notifyDecision?.({ cat: 'Map Goal', title: `📍 ${lbl}`, sub: 'Overriding Goal #1 until done', fallback: '📍', accent: '#38bdf8' });
      log(`📍 Manual goal set: ${lbl} (${Math.round(bestIa.x)}, ${Math.round(bestIa.z)})`);
      return state.manualGoal;
    }
    // Check live priority enemies (Boss / Shiny / Roamer / Alpha / Elite / Treasure) near clicked point
    const en = run.enemies;
    let bestEn = -1, bestEnD = snapRadius;
    if (en && en.n) {
      for (let i = 0; i < en.n; i++) {
        if (!en.alive?.[i] || en.dying?.[i] > 0) continue;
        const f = en.flags?.[i] || 0;
        const isSpec = !!(f & (1 | 2 | 4 | 128 | 2048 | 4096 | 16384)) || !!en.roaming?.[i] || !!en.fleeing?.[i] || (run.boss?.alive && i === run.boss.bossIndex);
        if (!isSpec) continue;
        const d = Math.hypot(en.x[i] - wx, en.z[i] - wz);
        if (d < bestEnD) { bestEnD = d; bestEn = i; }
      }
    }
    if (bestEn >= 0) {
      const f = en.flags?.[bestEn] || 0;
      const lbl = (run.boss?.alive && bestEn === run.boss.bossIndex) ? 'Boss' : (f & 2048) ? 'Shiny Pokémon' : (en.roaming?.[bestEn] || en.fleeing?.[bestEn]) ? 'Roaming Pokémon' : (f & 2) ? 'Alpha Pokémon' : 'Priority Pokémon';
      state.manualGoal = { x: en.x[bestEn], z: en.z[bestEn], label: lbl, stage, iaRef: null, enemyIdx: bestEn, setAt: performance.now() };
      state.notifyDecision?.({ cat: 'Map Goal', title: `📍 ${lbl}`, sub: 'Overriding Goal #1 until defeated', fallback: '📍', accent: '#38bdf8' });
      log(`📍 Manual goal set: ${lbl}`);
      return state.manualGoal;
    }
    const rx = Math.round(wx), rz = Math.round(wz);
    const lbl = `Waypoint (${rx}, ${rz})`;
    state.manualGoal = { x: wx, z: wz, label: lbl, stage, iaRef: null, enemyIdx: -1, setAt: performance.now() };
    state.notifyDecision?.({ cat: 'Map Goal', title: `📍 ${lbl}`, sub: 'Heading there until arrived', fallback: '📍', accent: '#38bdf8' });
    log(`📍 Manual waypoint set: (${rx}, ${rz})`);
    return state.manualGoal;
  };
  state.setManualGoalByHint = (hintText) => {
    if (cfg.mapClickGoal === false) return null;
    const run = state.run;
    const h = String(hintText || '').toLowerCase().trim();
    if (!run || !h) return null;
    const p = run.player?.pos || { x: 0, z: 0 };
    const stage = run.stage || 1;
    const kindAliases = [
      [/bill|fusion|fus/i, ['bill']],
      [/meowth|shop|store|tienda|商店/i, ['shop', 'meowth']],
      [/boss|guardian|shrine|jefe|头目/i, ['boss', 'shrine']],
      [/portal|exit|salida|传送/i, ['portal']],
      [/ditto|copy|duplic/i, ['ditto']],
      [/hypno|forget|olvidar/i, ['hypno']],
      [/psyduck|calm|heal/i, ['psyduck']],
      [/dojo|challenge|trial/i, ['dojo']],
      [/porygon|stat/i, ['porygon']],
      [/fossil|aerodactyl/i, ['fossil']],
      [/slot|casino|rocket/i, ['slots', 'casino']],
      [/chest|ball|cofre|宝箱/i, ['chest', 'pokeball', 'greatball']],
      [/altar|temple|shrine|pillar|orb/i, ['altar', 'purple_altar', 'gold_altar', 'temple', 'pillar']],
      [/cage|ally|friend|jaula/i, ['cage']],
      [/rift|tear|grieta/i, ['rift']],
    ];
    let wantKinds = null;
    for (const [re, ks] of kindAliases) { if (re.test(h)) { wantKinds = ks; break; } }
    let bestIa = null, bestD = Infinity;
    for (const o of (run.interactables?.list || [])) {
      if (!o || isInteractableDone(o)) continue;
      const k = String(o.kind || '').toLowerCase();
      const hit = wantKinds ? wantKinds.some((w) => k.includes(w)) : (k && h.includes(k));
      if (!hit) continue;
      const d = Math.hypot(o.x - p.x, o.z - p.z);
      if (d < bestD) { bestD = d; bestIa = o; }
    }
    if (bestIa) {
      const lbl = cn(bestIa.kind || hintText);
      state.manualGoal = { x: bestIa.x, z: bestIa.z, label: lbl, stage, iaRef: bestIa, enemyIdx: -1, setAt: performance.now() };
      state.notifyDecision?.({ cat: 'Map Goal', title: `📍 ${lbl}`, sub: 'Overriding Goal #1 until done', fallback: '📍', accent: '#38bdf8' });
      log(`📍 Manual marker goal: ${lbl}`);
      return state.manualGoal;
    }
    return null;
  };

