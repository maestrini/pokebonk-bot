  // ==================== Auto-Selection ====================
  const FARM = { xpGain: 6, gold: 6, luck: 4, pickupRange: 2 };        // Farm strategy: prioritize XP & gold, then luck & pickup range
  const BAD = { difficulty: -30, eliteSpawn: -20, enemyAmount: -30, eliteDamage: -10 }; // Difficulty-increasing stats: penalized unless allowCurse/curse priority is active
  const DPS = { damage: 5, attackSpeed: 5, area: 3, projectiles: 4, critChance: 3, critDamage: 2, special: 3, physical: 3, maxHp: 2, armor: 2 }; // Bonus for offense and survivability stats
  const STAT_DEFS = [
    { key: 'luck', label: 'Luck', stats: ['luck'], re: /\bluck\b|suerte|幸运|幸運/i },
    { key: 'xpGain', label: 'XP Gain', stats: ['xpGain', 'xp'], re: /\bxp\b|\bexp\b|experience|experiencia|经验|經驗/i },
    { key: 'gold', label: 'Gold', stats: ['gold', 'coin'], re: /\bgold\b|\bcoins?\b|\boro\b|金币|金幣|金钱/i },
    { key: 'damage', label: 'Damage', stats: ['damage', 'special', 'physical', 'power', 'atk'], re: /\bdamage\b|\bdmg\b|\batk\b|sp\.?\s*atk|special\s*(?:atk|attack|dmg|damage|power)|physical\s*(?:atk|attack|dmg|damage|power)|\bpower\b|\bmight\b|daño|ataque|伤害|傷害|攻击/i },
    { key: 'attackSpeed', label: 'Atk Spd', stats: ['attackSpeed', 'cooldown', 'cdr', 'haste'], re: /attack\s*speed|atk\s*spd|fire\s*rate|cast\s*speed|cooldown|\bcdr\b|\bhaste\b|velocidad de ataque|攻速|冷却/i },
    { key: 'crit', label: 'Crit', stats: ['critChance', 'critDamage', 'crit'], re: /\bcrit|crít|暴击|暴擊/i },
    { key: 'area', label: 'Area', stats: ['area', 'size', 'radius', 'aoe'], re: /\barea\b|\baoe\b|\bsize\b|\bradius\b|área|tamaño|范围|範圍/i },
    { key: 'projectiles', label: 'Proj', stats: ['projectiles', 'projectile', 'count'], re: /projectile|\bproj\b|extra\s*shot|proyectil|弹道|投射/i },
    { key: 'moveSpeed', label: 'Speed', stats: ['moveSpeed', 'speed'], re: /move(?:ment)?\s*speed|\bms\b|velocidad\s*de\s*mov|移速/i, bareSpeedOk: true },
    { key: 'pickupRange', label: 'Magnet', stats: ['pickupRange', 'magnet', 'pickup'], re: /pickup|magnet|pull\s*range|vacuum|alcance|拾取|磁/i },
    { key: 'survival', label: 'HP/Armor', stats: ['maxHp', 'hp', 'armor', 'defense', 'regen', 'shieldMax', 'shield', 'overheal', 'lifesteal', 'evasion', 'dodge', 'heal'], re: /max\s*hp|\bhp\b|\bhealth\b|\barmor\b|\bdef(?:ense)?\b|regen|shield|overheal|lifesteal|evasion|dodge|vitality|vida|armadura|血量|护甲|生命/i },
    { key: 'curse', label: 'Curse/Diff', stats: ['difficulty', 'enemyAmount', 'eliteSpawn', 'eliteDamage', 'curse'], re: /difficulty|curse|elite\s*spawn|enemy\s*amount|dificultad|maldición|难度|诅咒/i },
  ];
  const prioList = () => Array.isArray(cfg.prioStats) ? cfg.prioStats : [];
  const prioDefMatchesText = (def, txt) => {
    if (!def || !txt) return false;
    if (def.re.test(txt)) return true;
    if (def.bareSpeedOk && /\bspeed\b|velocidad|速度/i.test(txt) && !/attack\s*speed|atk\s*spd|cast\s*speed|velocidad de ataque|攻速/i.test(txt)) return true;
    return false;
  };
  const prioStatMatch = (stats) => {
    const active = prioList();
    if (!active.length || !stats?.length) return false;
    for (const k of active) {
      const def = STAT_DEFS.find((d) => d.key === k);
      if (def && stats.some((s) => def.stats.includes(s))) return true;
    }
    return false;
  };
  // Sign- and order-aware priority score for any upgrade card text (Level-Up, Shop, Blessing, Porygon stat trades, Fossil, Ditto, Relics).
  // Positive boosts to a priority stat get +4500 (+ rank bonus); negative trade-offs (e.g. "-15% Luck" on Porygon) get penalized instead of rewarded!
  const prioTextScore = (text) => {
    const active = prioList();
    if (!active.length || !text) return 0;
    const chunks = String(text).split(/[\n,;•|/]+/).map((s) => s.trim()).filter(Boolean);
    const negRe = /(?:^|[\s(])-\s*\d|\b(?:lose|loses|minus|reduce|reduces|reduced|lower|lowers|penalty|pierde|menos|减少|降低)\b/i;
    const posRe = /(?:^|[\s(])\+\s*\d|\b(?:gain|gains|plus|increase|increases|bonus|boost|more|extra|más|aumenta|增加|提升)\b/i;
    let bestPos = 0, posHits = 0, negHits = 0;
    for (let idx = 0; idx < active.length; idx++) {
      const def = STAT_DEFS.find((d) => d.key === active[idx]);
      if (!def) continue;
      const rankBonus = Math.max(0, (active.length - idx) * 80);
      let matchedPos = false, matchedNeg = false;
      for (const ch of chunks) {
        if (!prioDefMatchesText(def, ch)) continue;
        if (negRe.test(ch) && !posRe.test(ch)) matchedNeg = true;
        else matchedPos = true;
      }
      if (!matchedPos && !matchedNeg && prioDefMatchesText(def, text)) {
        if (negRe.test(text) && !posRe.test(text)) matchedNeg = true;
        else matchedPos = true;
      }
      if (matchedPos) {
        posHits++;
        bestPos = Math.max(bestPos, 4500 + rankBonus);
      } else if (matchedNeg) {
        negHits++;
      }
    }
    if (posHits > 0) return bestPos + (posHits - 1) * 450 - negHits * 1500;
    if (negHits > 0) return -3500 * negHits;
    return 0;
  };
  const prioTextMatch = (text) => prioTextScore(text) > 0;
  const prioCombinedScore = (stats, text) => {
    const active = prioList();
    if (!active.length) return 0;
    const txtSc = text ? prioTextScore(text) : 0;
    if (txtSc !== 0) return txtSc;
    if (stats?.length) {
      for (let idx = 0; idx < active.length; idx++) {
        const def = STAT_DEFS.find((d) => d.key === active[idx]);
        if (def && stats.some((s) => def.stats.includes(s))) return 4500 + Math.max(0, (active.length - idx) * 80);
      }
    }
    return 0;
  };
  state.prioTextScore = prioTextScore;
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
    // 1b) Configurable Pre-Exit Move Fusion Urgency (cfg.fuseUrgency): scales 0 -> +9000 according to selected curve
    if (run) {
      const fp = getFusionPlan(run);
      if (fp.needsLeveling && fp.timerUrgency > 0) {
        if (o?.kind === 'upMove') {
          const mv = run.player?.moves?.[o.slot];
          const isSt = mv && !mv.def?.fusion && !mv.link && !(mv.parents?.length) && !['random', 'weather', 'fusion'].includes(mv.def?.arch) && (mv.level || 0) < 8;
          if (isSt) {
            const pairMul = fp.topPairSlots.has(o.slot) ? 1.0 : 0.72;
            g += Math.round(fp.timerUrgency * 9000 * pairMul);
          }
        } else if (o?.kind === 'newMove' && fp.timerUrgency > 0.3 && fp.standalone.length >= 2) {
          g -= Math.round(fp.timerUrgency * 2200);    // Prefer upgrading existing moves to Lv 8 over diluting slots when urgent
        }
      }
      // Boost planned fusion ingredient moves when cfg.usePlan is on so we assemble combinable pairs first
      if (fp.fuseActive && cfg.usePlan && state.activeBuildFusionMoveNames?.size && (o?.kind === 'newMove' || o?.kind === 'upMove')) {
        const mvNm = o.kind === 'newMove' ? String(o.name || o.id || '') : String(run.player?.moves?.[o.slot]?.def?.name || run.player?.moves?.[o.slot]?.def?.id || '');
        const mvK = mvNm.toLowerCase().replace(/[^a-z0-9]/g, '');
        if (mvK && state.activeBuildFusionMoveNames.has(mvK)) {
          g += o.kind === 'newMove' ? 3000 : Math.round(planRarityBonus(100, 3000) * 0.6);
        }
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
    if (gm === 'speedrun') {
      // Speedrun (Time Attack): maximize Boss melt DPS + movement speed; avoid slow gold/luck filler
      if (st.some((x) => DMG.has(x)) || /damage|attack\s*speed|crit|cooldown|pierce|projectile|area|burst/i.test(txt)) g += 3800;
      if (st.some((x) => SPD.has(x)) || /move\s*speed|movement\s*speed|\bspeed\b|agility|swift|haste/i.test(txt)) g += 3200;
      if ((st.includes('gold') || st.includes('luck')) && !st.some((x) => DMG.has(x) || SPD.has(x))) g -= 900;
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
      if (tags.includes('paralyze') && /paraly|thunder|electric|shock|volt|spark|discharge|paral|麻痹/i.test(txt)) g += 3000;
      if (tags.includes('wet') && /\bwet\b|\bsoak|water|surf|rain|hydro|bubble|splash|whirlpool|aqua|tide|潮湿/i.test(txt)) g += 3000;
      if (tags.includes('sleep') && /\bsleep|\basleep|drowsy|hypnosis|yawn|spore|sing|lullaby|dream|dormir|睡眠/i.test(txt)) g += 3000;
      if (tags.includes('dodge') && (st.includes('evasion') || /\bdodge|\bevade|\bevasion|double\s*team|minimize|agile|esquivar|闪避/i.test(txt))) g += 3200;
      // Reaction-pair completion (e.g. Electrocuted = Wet + Paralyze): inspect current moves and strongly boost the MISSING half!
      if (tags.includes('wet') && tags.includes('paralyze') && run?.player?.moves?.length) {
        const mvTxt = run.player.moves.map((m) => `${m?.def?.name || m?.name || ''} ${m?.def?.type || ''} ${m?.def?.desc || ''}`).join(' ').toLowerCase();
        const hasWet = /\bwet\b|\bsoak|water|surf|rain|hydro|bubble|splash|aqua|whirlpool/i.test(mvTxt);
        const hasElec = /paraly|thunder|electric|shock|volt|spark|discharge/i.test(mvTxt);
        if (hasWet && !hasElec && /paraly|thunder|electric|shock|volt|spark|discharge/i.test(txt)) g += 2200;
        if (hasElec && !hasWet && /\bwet\b|\bsoak|water|surf|rain|hydro|bubble|splash|aqua|whirlpool/i.test(txt)) g += 2200;
      }
      if ((tags.includes('burn') || tags.includes('poison') || tags.includes('freeze') || tags.includes('paralyze') || tags.includes('wet') || tags.includes('sleep')) && (st.includes('statusChance') || /status\s*chance|effect\s*chance/i.test(txt))) g += 2200;
      if (tags.includes('evolve') && (st.includes('xpGain') || /\bxp\b|\bexp\b|evolv|rare\s*candy|经验|进化/i.test(txt))) g += 2600;
      if (tags.includes('catch') && (st.includes('luck') || /\bluck\b|ball|catch|shiny|suerte|幸运/i.test(txt))) g += 2500;
      if ((tags.includes('fusion') || tags.includes('level')) && (st.includes('xpGain') || /\bxp\b|\bexp\b|fusion|evolv|经验|融合/i.test(txt))) g += 2200;
      if (tags.includes('survive') && (st.some((x) => LIVE.has(x)) || /armor|shield|max\s*hp|regen|lifesteal|evasion/i.test(txt))) g += 2200;
      if ((tags.includes('boss') || tags.includes('kills') || tags.includes('damage') || tags.includes('rift')) && (st.some((x) => DMG.has(x)) || /damage|attack\s*speed|projectile|area|pierce|cooldown/i.test(txt))) g += 1800;
      if (tags.includes('items') && (st.includes('gold') || st.includes('luck') || /luck|gold|shop|discount|reroll/i.test(txt))) g += 1800;
    }
    // 4) Live Run Tempo feedback: when struggling, boost sustain/survival cards automatically
    if (cfg.adaptiveTempo && state.runTempo?.tier === 'struggling' && (st.some((x) => LIVE.has(x)) || /heal|regen|armor|shield|max\s*hp|lifesteal|vida|armadura/i.test(txt))) {
      g += 900;
    }
    // 4b) Endless / Survival Cataclysm & Apocalypse survival scaling
    if (run?.endless && (run.endless.night || run.endless.apocalypse) && (st.some((x) => LIVE.has(x)) || /heal|regen|armor|shield|evasion|dodge|max\s*hp|lifesteal|vida|armadura|esquiv/i.test(txt))) {
      g += run.endless.apocalypse ? 2600 : 1500;
    }
    // 5) General Elemental Reaction Combo Drafting: boost newMove offers that complete a missing elemental reaction pair
    if (cfg.reactionDraft !== false && gm !== 'off' && o?.kind === 'newMove' && run?.player?.moves?.length) {
      const eqTxt = run.player.moves.map((m) => `${m?.def?.name || m?.name || ''} ${m?.def?.type || ''} ${m?.def?.desc || ''}`).join(' ').toLowerCase();
      const hasWater = /\bwater\b|\bwet\b|\bsoak|surf|hydro|bubble|aqua|rain|whirlpool/.test(eqTxt);
      const hasElec = /\belectric\b|thunder|volt|spark|shock|discharge|paraly/.test(eqTxt);
      const hasIce = /\bice\b|frost|blizzard|freeze|chill|icy|aurora/.test(eqTxt);
      const hasFire = /\bfire\b|flame|ember|inferno|burn|heat|magma|blaze/.test(eqTxt);
      const hasGrassPois = /\bgrass\b|\bpoison\b|vine|leaf|razor|spore|sludge|toxic|venom|acid/.test(eqTxt);
      const candTxt = `${String(o.name || o.id || '')} ${String(o.type || '')} ${txt}`.toLowerCase();
      const isWater = /\bwater\b|\bwet\b|\bsoak|surf|hydro|bubble|aqua|rain|whirlpool/.test(candTxt);
      const isElec = /\belectric\b|thunder|volt|spark|shock|discharge|paraly/.test(candTxt);
      const isIce = /\bice\b|frost|blizzard|freeze|chill|icy|aurora/.test(candTxt);
      const isFire = /\bfire\b|flame|ember|inferno|burn|heat|magma|blaze/.test(candTxt);
      const isGrassPois = /\bgrass\b|\bpoison\b|vine|leaf|razor|spore|sludge|toxic|venom|acid/.test(candTxt);
      if ((hasWater && !hasElec && isElec) || (hasElec && !hasWater && isWater)
        || (hasWater && !hasIce && isIce) || (hasIce && !hasWater && isWater)
        || (hasFire && !hasGrassPois && isGrassPois) || (hasGrassPois && !hasFire && isFire)
        || (hasFire && !hasIce && isIce) || (hasIce && !hasFire && isFire)) {
        g += 950;
      }
    }
    return g;
  }

  // Card priority (farm mode): Build Plan > Favorite > Priority Stat (+4500) > Goal/Build Synergy > new move (3000) > gold/XP (1000) > rarity*100 > damage 50 > speed 20 > survival 10
  const ECO = new Set(['gold', 'xpGain']);
  const DMG = new Set(['damage', 'attackSpeed', 'critChance', 'critDamage', 'area', 'projectiles', 'special', 'physical', 'duration', 'statusChance', 'pierce', 'cooldown']);
  const SPD = new Set(['moveSpeed', 'speed']);
  const LIVE = new Set(['maxHp', 'armor', 'regen', 'shieldMax', 'overheal', 'lifesteal', 'evasion', 'heal']);
  function tier(stats, noBad = false, text = '', o = null, run = state.run) { // noBad = true: do not penalize difficulty stats (blessings or allowCurse)
    // Stage-Aware Drafting Curve (toggleable via cfg.stageDrafting): strong Econ early -> balanced mid -> DPS & Survival late
    const useCurve = cfg.stageDrafting !== false;
    const stg = run?.stage || 1;
    const isLate = useCurve && !!(run && (stg >= 3 || run.sanctuary || isEndless(run) || run.boss?.alive));
    const isMid = useCurve && !isLate && stg === 2;
    const hpLow = useCurve && !!(run?.player?.maxHp && (run.player.hp / run.player.maxHp) < 0.65);
    const ecoW = isLate ? 120 : isMid ? 450 : 1000;
    const dmgW = isLate ? 380 : isMid ? 180 : 50;
    const liveW = (isLate ? 220 : isMid ? 70 : 10) + (hpLow ? 140 : 0);
    let t = 0;
    for (const st of stats || []) t = Math.max(t, ECO.has(st) ? ecoW : DMG.has(st) ? dmgW : SPD.has(st) ? 20 : LIVE.has(st) ? liveW : st === 'luck' || st === 'pickupRange' ? 5 : 0);
    t += prioCombinedScore(stats, text);
    t += goalBonus(stats, text, o, run);
    if (!noBad && !curseAllowed() && (stats || []).some((st) => BAD[st])) t -= 2000;
    return t;
  }
  function score(o, stat, domEl = null, run = state.run) { // Score a level-up card; stat = vitamin stat boosted
    const r = (o.rarity ?? 0);
    const move = o.kind === 'newMove' || o.kind === 'upMove';
    const isStat = o.kind === 'newVit' || o.kind === 'upVit';
    const txt = domEl?.textContent || '';
    const prio = prioCombinedScore(stat ? [stat] : [], txt);
    const gb = goalBonus(stat ? [stat] : [], txt, o, run);
    if (cfg.prefer === 'farm') {                 // Farm rewards while staying strong
      const pl = run?.player;
      const slotsCap = pl ? (pl.moveSlots ?? pl.moves.length) : 4;
      const eqMoves = pl ? pl.moves.filter((m, i) => i < slotsCap && !!m) : [];
      const freeSlot = pl ? eqMoves.length < slotsCap : true;    // Open move slot available
      let s = r * 100 + tier(stat ? [stat] : [], false, txt, o, run); // Priority Stat > Build/Goal Synergy > Stage-aware Econ/DPS/Surv > Rarity
      if (o.kind === 'newMove') {
        // Build-Plan Move Slot Protection: when a matched Build Plan still needs planned moves and we already have >=2 moves,
        // don't burn open attack slots on random off-plan filler moves!
        let protectSlot = false;
        if (freeSlot && cfg.protectPlanSlots !== false && cfg.usePlan && state.activeBuildObj && state.activeBuildMoveNames?.size && eqMoves.length >= 2) {
          const isPlanMv = inPlan(run, o, domEl) || matchesScannedBuildPlan(domEl);
          if (!isPlanMv) {
            const eqKeys = new Set(eqMoves.map((m) => String(m.def?.name || m.def?.id || '').toLowerCase().replace(/[^a-z0-9]/g, '')).filter(Boolean));
            for (const pk of state.activeBuildMoveNames) {
              if (!eqKeys.has(pk)) { protectSlot = true; break; }
            }
          }
        }
        s += freeSlot ? (protectSlot ? -400 : 3000) : 0;         // Learn new move: high priority when slot open (unless protecting for Build Plan)
      }
      if (o.kind === 'upMove') s += 50;
      return s;
    }
    if (cfg.prefer === 'moves') return (move ? 100 : 0) + r * 10 + (o.kind === 'upMove' ? 5 : 0) + prio + gb;
    if (cfg.prefer === 'stats') return (isStat ? 100 : 0) + r * 10 + farmBonus([stat]) + prio + gb;
    return r * 10 + (o.kind === 'upMove' ? 3 : 0) + (o.kind === 'newMove' ? 2 : 0) + prio + gb;
  }
  state.scoreOffer = score;

  function clickCard(selector, index, tries = 20) { // Click card at index inside modal; retry while DOM renders
    const cards = document.querySelectorAll(selector);
    if (cards[index]) { cards[index].click(); return; }
    if (tries > 0) setTimeout(() => clickCard(selector, index, tries - 1), 100);
  }
  const pickBest = (arr, f) => { let b = 0, bs = -Infinity; arr.forEach((x, i) => { const s = f(x, i); if (s > bs) { bs = s; b = i; } }); return b; };

  // Confirm the follow-up Overtime prompt opened by the Sanctuary choice.
  // Supports English, Spanish, Chinese, and optional icon/key prefixes (never matches cancel/back/leave).
  function findOvertimeConfirmBtn(scope = document) {
    try {
      const otConfirmRe = /to\s+overtime|enter\s+overtime|start\s+overtime|a\s+la\s+pr[óo]rroga|entrar.*pr[óo]rroga|进入加时|开始加时|前往加时/i;
      const otCancelRe = /\b(?:cancel|back|leave|later|no|close|exit)\b|salir|volver|cancelar|取消|离开|以后再说/i;
      return [...scope.querySelectorAll('button, .btn')].find((b) => {
        if (!b || b.disabled || b.offsetParent === null || b.classList?.contains?.('ghost')) return false;
        const txt = (b.textContent || '').replace(/\s+/g, ' ').trim();
        return otConfirmRe.test(txt) && !otCancelRe.test(txt);
      }) || null;
    } catch { return null; }
  }
  function confirmOvertimePrompt(tries = 30) {
    try {
      const btn = findOvertimeConfirmBtn(document);
      if (btn) {
        btn.click();
        state.overtimeStarted = true;
        if (!state.overtimeStartAt) state.overtimeStartAt = performance.now();
        state.overtimeConfirmAt = performance.now();
        log('Overtime: clicked "To Overtime!" confirmation');
        return;
      }
    } catch {}
    if (tries > 0) setTimeout(() => confirmOvertimePrompt(tries - 1), 100);
  }
  state.findOvertimeConfirmBtn = findOvertimeConfirmBtn;

  // ---- Build Plan: moves / vitamins / items / fusion ingredients in the user's Build Plan get configurable rarity-gap boost ----
  // Convert cfg.planWeight ('0'|'1'|'2'|'3'|'always', default '1') into a bonus scaled to a given 1-tier rarity step.
  //   '0' = tie-breaker only (+0.35*step), '1' = bridges 1 rarity tier (+1.35*step, loses to 2+ tiers higher), ..., 'always' = alwaysVal.
  function planRarityBonus(rarStep, alwaysVal = 20000, isScanned = false) {
    if (!cfg.usePlan) return 0;
    const pw = String(cfg.planWeight ?? '1');
    if (pw === 'always') return isScanned ? Math.round(alwaysVal * 0.7) : alwaysVal;
    const gap = Math.max(0, Math.min(3, parseInt(pw, 10) || 0));
    const frac = isScanned ? 0.25 : 0.35;
    return (gap + frac) * rarStep;
  }
  state.planRarityBonus = planRarityBonus;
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
      try { state.harvestRunIntoArchitectPool?.(run, offers); } catch {}

      // Wait 250ms so the game finishes rendering .cards .card.offer (allows inspecting .bp-on / .fh-line.planned fusion markers)
      setTimeout(() => {
        try {
          const domCards = document.querySelectorAll('.cards .card.offer');
          if (typeof cb === 'function') {
            const fp = getFusionPlan(run);
            const curLv = run.player?.level || 0;
            if (state.smartRerollLv !== curLv) { state.smartRerollLv = curLv; state.smartRerollCnt = 0; }
            const isPlanHit = (o, i) => inPlan(run, o, domCards[i]) || (cfg.usePlan && matchesScannedBuildPlan(domCards[i]));
            // Banish: recurring junk (>=3x, or >=2x for unwanted curses when smartReroll is ON) OR recurring off-plan newMove when attack slots are nearly full
            let bi = offers.findIndex((o, i) => o.key && isJunk(o, stats?.[i], run, domCards[i]) && seen.get(o.key) >= 3);
            let banishWhy = 'recurring junk';
            if (bi < 0 && cfg.smartReroll && cfg.usePlan && state.activeBuildMoveNames?.size && fp.moves.length >= Math.max(1, fp.slots - 1)) {
              bi = offers.findIndex((o, i) => o.key && o.kind === 'newMove' && !isPlanHit(o, i) && !isFav(run, o, domCards[i]) && seen.get(o.key) >= 2);
              if (bi >= 0) banishWhy = 'off-plan move (saving slot)';
            }
            if (bi < 0 && cfg.smartReroll && !curseAllowed()) {
              bi = offers.findIndex((o, i) => o.key && CURSE.has(stats?.[i]) && !isPlanHit(o, i) && seen.get(o.key) >= 2);
              if (bi >= 0) banishWhy = 'unwanted curse';
            }
            if (cfg.autoBanish && bi >= 0 && (run.banishes || 0) > cfg.keepBanish) {
              const bTitle = (domCards[bi]?.querySelector?.('.bd h3, h3')?.textContent || offers[bi]?.name || `Card #${bi + 1}`).trim().slice(0, 34);
              state.notifyDecision?.({ cat: 'Banish', title: bTitle, sub: banishWhy, el: domCards[bi], fallback: '🗑', accent: '#f85149' });
              log(`Banished card #${bi + 1} (${banishWhy})`);
              setTimeout(() => cb(offers[bi], 'banish'), 150);   // Game deals a new set and invokes levelUp again
              return;
            }
            // Reroll: (1) all 3 cards are junk, OR (2) smart reroll for urgent Lv 8 fusion / missing Build Plan cards (capped at 2 per level-up)
            if (cfg.autoReroll && (run.rerolls || 0) > cfg.keepReroll) {
              if (offers.every((o, i) => isJunk(o, stats?.[i], run, domCards[i]))) {
                state.notifyDecision?.({ cat: 'Reroll', title: 'Rerolled Offers', sub: 'All 3 cards were junk', fallback: '🔄', accent: '#3aa0ff' });
                log('All 3 cards are junk, rerolling');
                setTimeout(() => cb(null, 'reroll'), 150);
                return;
              }
              if (cfg.smartReroll && (state.smartRerollCnt || 0) < 2) {
                const hasKeeper = offers.some((o, i) => isPlanHit(o, i) || isFav(run, o, domCards[i]) || prioStatMatch([stats?.[i]]) || (o.rarity ?? 0) >= 4);
                if (!hasKeeper) {
                  // A) Urgent Fusion Reroll: high fusion urgency and no offer upgrades a standalone < Lv 8 move
                  const hasFuseUp = offers.some((o) => {
                    if (o?.kind !== 'upMove') return false;
                    const mv = run.player?.moves?.[o.slot];
                    return mv && !mv.def?.fusion && !mv.link && !(mv.parents?.length) && !['random', 'weather', 'fusion'].includes(mv.def?.arch) && (mv.level || 0) < 8;
                  });
                  if (fp.needsLeveling && fp.timerUrgency >= 0.65 && !hasFuseUp) {
                    state.smartRerollCnt = (state.smartRerollCnt || 0) + 1;
                    state.notifyDecision?.({ cat: 'Reroll', title: `Smart Reroll #${state.smartRerollCnt}`, sub: `Hunting Lv 8 fusion (${Math.round(fp.timerUrgency * 100)}% urgency)`, fallback: '🔄', accent: '#f0883e' });
                    log(`Smart reroll #${state.smartRerollCnt}: hunting Lv 8 fusion upgrade (${Math.round(fp.timerUrgency * 100)}% urgency)`);
                    setTimeout(() => cb(null, 'reroll'), 150);
                    return;
                  }
                  // B) Build Plan Reroll: strict matched build still missing planned moves & no Epic+ / planned offer appeared
                  if (cfg.usePlan && state.activeBuildObj && state.activeBuildMoveNames?.size) {
                    const eqKeys = new Set(fp.moves.map((mv) => mv.key));
                    let missingPlanMoves = 0;
                    for (const pk of state.activeBuildMoveNames) if (!eqKeys.has(pk)) missingPlanMoves++;
                    const hasEpicPlus = offers.some((o) => (o.rarity ?? 0) >= 3);
                    if (missingPlanMoves > 0 && !fp.maxAttacks && !hasEpicPlus) {
                      state.smartRerollCnt = (state.smartRerollCnt || 0) + 1;
                      state.notifyDecision?.({ cat: 'Reroll', title: `Smart Reroll #${state.smartRerollCnt}`, sub: `Fishing for Build Plan (${missingPlanMoves} left)`, fallback: '🔄', accent: '#52e074' });
                      log(`Smart reroll #${state.smartRerollCnt}: fishing for Build Plan card (${missingPlanMoves} moves missing)`);
                      setTimeout(() => cb(null, 'reroll'), 150);
                      return;
                    }
                  }
                }
              }
            }
          }
          // Priority tiers: Build Plan (scaled by cfg.planWeight rarity gap) / Favorite > Priority Stat (4500) > Build/Goal Synergy > New Move / Strategy / Rarity
          const rarStep = cfg.prefer === 'farm' ? 100 : 10;
          const best = pickBest(offers, (o, i) => {
            let bonus = 0;
            if (inPlan(run, o, domCards[i])) bonus = planRarityBonus(rarStep, 20000, false);
            else if (cfg.usePlan && matchesScannedBuildPlan(domCards[i])) bonus = planRarityBonus(rarStep, 14000, true);
            else if (isFav(run, o, domCards[i])) bonus = 10000;        // Favorite move
            return score(o, stats?.[i], domCards[i], run) + bonus;
          });
          const bestCard = domCards[best];
          const bestOffer = offers[best];
          const isPlanPick = inPlan(run, bestOffer, bestCard) || (cfg.usePlan && matchesScannedBuildPlan(bestCard));
          const isFavPick = isFav(run, bestOffer, bestCard);
          const isPrioPick = prioStatMatch([stats?.[best]]);
          const pickTitle = (bestCard?.querySelector?.('.bd h3, h3')?.textContent || bestOffer?.name || bestOffer?.kind || `Card #${best + 1}`).trim().slice(0, 34);
          const pickWhy = [isPlanPick ? 'Build Plan' : isFavPick ? 'Favorite' : isPrioPick ? 'Priority Stat' : null, bestOffer?.rarity ? `★${bestOffer.rarity}` : null, stats?.[best] || null].filter(Boolean).join(' · ');
          state.notifyDecision?.({ cat: 'Level-Up', title: pickTitle, sub: pickWhy || `Card #${best + 1}`, el: bestCard, fallback: '🃏', accent: isPlanPick ? '#52e074' : isFavPick ? '#ffd23f' : '#5aa9ff' });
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

  // Generic future-proof rarity detector for ANY option/card/button in any dialogue (returns 0..6: 0=none, 1=Common..6=Mythic)
  function detectOptionRarity(el) {
    if (!el || typeof el !== 'object') return 0;
    const parseRarText = (raw) => {
      if (!raw) return 0;
      // Strip "Rare Candy" / "Caramelo Raro" so item names don't falsely trigger Rare tier
      const s = String(raw).replace(/\brare\s+cand(?:y|ies)\b|\bcaramelo\s+raro\b/gi, '').toLowerCase();
      if (/\b(?:mythic|mythical|m[ií]tico|m[ií]tica)\b|神话|神話/i.test(s)) return 6;
      if (/\b(?:legendary|legendario|legendaria)\b|传说|傳說/i.test(s)) return 5;
      if (/\b(?:epic|[eé]pico|[eé]pica)\b|史诗|史詩/i.test(s)) return 4;
      if (/\b(?:special|especial)\b|特殊|活动限定/i.test(s)) return 3.5;
      if (/\b(?:rare|raro|rara)\b|稀有/i.test(s)) return 3;
      if (/\b(?:uncommon|poco\s+com[uú]n|ins[oó]lito|ins[oó]lita)\b|少见|少見|非凡/i.test(s)) return 2;
      if (/\b(?:common|com[uú]n)\b|普通/i.test(s)) return 1;
      return 0;
    };
    // 1) Explicit rarity sub-element (.top .rar, .rar, .rarity, .tier, .badge, .tag, .top)
    const rarEl = el.querySelector?.('.top .rar, .rar, .rarity, [class*="rarity" i], .top');
    const rSub = parseRarText(rarEl?.textContent || '');
    if (rSub > 0) return rSub;

    // 2) Explicit data-* rarity attributes (data-rarity, data-tier, data-r)
    const ds = el.dataset || {};
    const dRar = ds.rarity ?? ds.r ?? ds.tier ?? el.getAttribute?.('data-rarity') ?? el.getAttribute?.('data-tier');
    if (dRar != null && String(dRar).trim() !== '') {
      const rDsTxt = parseRarText(dRar);
      if (rDsTxt > 0) return rDsTxt;
      const nDs = Number(dRar);
      if (Number.isFinite(nDs) && nDs >= 0 && nDs <= 6) return Math.min(6, nDs === 0 ? 1 : (ds.rarity != null || ds.r != null ? nDs + 1 : nDs));
    }

    // 3) CSS custom property (--rc: var(--r3), --rarity) or class name (.r0..r5, .rarity-epic, .legendary)
    const rcVar = (el.style?.getPropertyValue?.('--rc') || el.style?.getPropertyValue?.('--rarity') || '') + ' ' + (el.className || '');
    const mRC = rcVar.match(/--r(\d)\b/) || rcVar.match(/\b(?:r|rar|rarity)[-_]?([0-5])\b/i);
    if (mRC) return Math.min(6, +mRC[1] + 1);
    const rCls = parseRarText(el.className || '');
    if (rCls > 0) return rCls;

    // 4) Full option text fallback (covers future plain-button dialogues like "Epic: +25% Speed" vs "Common: +5% Speed")
    const fullTxt = el.textContent || '';
    const rFull = parseRarText(fullTxt);
    if (rFull > 0) return rFull;

    // 5) Accent / border color heuristic (hex or rgb() from inline --rc/--c/borderColor)
    const colStr = `${el.style?.getPropertyValue?.('--rc') || ''} ${el.style?.getPropertyValue?.('--c') || ''} ${el.style?.borderColor || ''}`.trim();
    if (colStr) {
      let r = -1, g = -1, b = -1;
      const hm = colStr.match(/#([0-9a-f]{6}|[0-9a-f]{3})\b/i);
      if (hm) {
        const hx = hm[1].length === 3 ? hm[1].replace(/(.)/g, '$1$1') : hm[1];
        r = parseInt(hx.slice(0, 2), 16); g = parseInt(hx.slice(2, 4), 16); b = parseInt(hx.slice(4, 6), 16);
      } else {
        const rm = colStr.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
        if (rm) { r = +rm[1]; g = +rm[2]; b = +rm[3]; }
      }
      if (r >= 0) {
        const maxC = Math.max(r, g, b), minC = Math.min(r, g, b), sat = maxC - minC;
        if (sat >= 55 && maxC >= 130) {
          if (r >= 210 && g >= 145 && b <= 115) return 5;       // Gold / amber -> Legendary
          if (r >= 205 && b >= 95 && g <= 110) return 5.5;      // Crimson / magenta-red -> Mythic
          if (r >= 135 && b >= 180 && g <= 165) return 4;       // Purple / violet -> Epic
          if (b >= 180 && r <= 130) return 3;                   // Blue / cyan -> Rare
          if (g >= 170 && r <= 140 && b <= 150) return 2;       // Green -> Uncommon
        }
      }
    }

    // 6) Star count fallback (★ / ⭐) when no named/color rarity is present
    const stars = (fullTxt.match(/[★⭐]/g) || []).length;
    if (stars >= 1 && stars <= 6) return stars;
    return 0;
  }
  state.detectOptionRarity = detectOptionRarity;

  // DOM-based card score helper (used for Shop, Sanctuary, Fossil, Dojo, generic dialogues, and hook fallbacks): uniform 100pt rarity tiers + cfg.planWeight
  function domCardScore(el, usePlan) {
    let s = Math.round(detectOptionRarity(el) * 100);
    const txt = el.textContent || '';
    s += prioTextScore(txt);
    s += goalBonus([], txt, null, state.run);
    if (!curseAllowed() && /difficulty|curse|elite\s*spawn|enemy\s*amount|dificultad|maldición|难度|诅咒/i.test(txt)) s -= 2000;
    if (usePlan) {
      if (el.classList.contains('bp-on') || el.querySelector('.bp-badge:not(.fav), .fh-line.planned')) s += planRarityBonus(100, 20000, false);
      else if (matchesScannedBuildPlan(el)) s += planRarityBonus(100, 14000, true);
      if (el.querySelector('.bp-badge.fav')) s = Math.max(s, 10000) + 500;
    }
    return s;
  }
  state.domCardScore = domCardScore;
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
          const planBonus = inGamePlan ? planRarityBonus(100, 20000, false) : inScannedPlan ? planRarityBonus(100, 14000, true) : 0;
          const descTxt = [items[i], d?.name, d?.desc, d?.description].filter(Boolean).join(' ');
          return planBonus + (d?.rarity ?? 0) * 100 + tier(d?.stats, false, descTxt, null, run);
        });
        log(`Picked item #${best + 1}`);
        setTimeout(() => {
          const domIt = document.querySelectorAll('.cards button.card, .cards .card:not(.offer)')[best];
          const itNm = (domIt?.querySelector?.('.bd h3, h3')?.textContent || info[best]?.name || items[best] || `Item #${best + 1}`).trim().slice(0, 34);
          const inP = itemInPlan(run, items[best]) || (cfg.usePlan && matchesScannedBuildPlan(domIt));
          const itSub = [inP ? 'Build Plan' : null, info[best]?.rarity ? `★${info[best].rarity}` : null].filter(Boolean).join(' · ') || 'Poké Ball choice';
          state.notifyDecision?.({ cat: 'Item', title: itNm, sub: itSub, el: domIt, fallback: '🎒', accent: inP ? '#52e074' : '#56d364' });
          clickCard('.cards button.card, .cards .card:not(.offer)', best);
        }, 400);
      } else {
        // Fallback if item metadata hook missed: pick highest score directly from DOM
        setTimeout(() => {
          const cards = [...document.querySelectorAll('.modal .cards button.card, .modal .cards .card:not(.offer)')].filter((b) => !b.disabled && !isCardMaxed(b));
          if (!cards.length) return;
          const best = pickBest(cards, (el) => domCardScore(el, cfg.usePlan));
          const itNm = (cards[best].querySelector('.bd h3, h3')?.textContent || `Item #${best + 1}`).trim().slice(0, 34);
          state.notifyDecision?.({ cat: 'Item', title: itNm, sub: 'Poké Ball choice', el: cards[best], fallback: '🎒', accent: '#56d364' });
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
      setTimeout(() => {
        const bCard = document.querySelectorAll('.cards button.card')[best];
        const bNm = (bCard?.querySelector?.('.bd h3, h3')?.textContent || opts[best]?.name || opts[best]?.title || `Blessing #${best + 1}`).trim().slice(0, 34);
        const bSub = opts[best]?.rarity ? `Rarity ★${opts[best].rarity}` : 'Altar blessing';
        state.notifyDecision?.({ cat: 'Blessing', title: bNm, sub: bSub, el: bCard, fallback: '✨', accent: '#c297ff' });
        clickCard('.cards button.card', best);
      }, 400);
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

    // Persistent Repeated-Option Fallback: if selecting the exact same option N times in a row
    // (cfg.retrySwitchAfter, default 10) produces no real progression — even if the modal closes and reopens
    // seconds later, re-renders its DOM node, or changes a timer/attempt counter in its body text —
    // mark that option skipped and immediately switch to the next best option!
    const pickWithNoOpFallback = (modalEl, options, scoreOrOrder, scopeKey = 'modal', maxRepeatsOverride = 0) => {
      if (!options?.length) return -1;
      const ranked = Array.isArray(scoreOrOrder)
        ? scoreOrOrder.filter((i) => i >= 0 && i < options.length)
        : options.map((o, i) => ({ i, s: typeof scoreOrOrder === 'function' ? scoreOrOrder(o, i) : -i }))
            .sort((a, b) => b.s - a.s)
            .map((x) => x.i);
      if (!ranked.length) return 0;
      const cfgLim = Math.max(1, Math.floor(Number(cfg.retrySwitchAfter) || 10));
      const limit = maxRepeatsOverride > 0 ? Math.min(cfgLim, maxRepeatsOverride) : cfgLim;
      const normTxt = (s) => String(s || '').replace(/\d+/g, '#').replace(/\s+/g, ' ').trim().toLowerCase();
      const optKey = (o, idx) => {
        const t = normTxt(o?.querySelector?.('.bd h3, h3, .rl-name')?.textContent || o?.textContent || o?.name || o?.id || '');
        return t ? t.slice(0, 48) : `idx_${idx}`;
      };
      const headKey = normTxt(modalEl?.querySelector?.('h1, h2, .title')?.textContent || '').slice(0, 60);
      const optSig = options.map((o, i) => optKey(o, i)).join('|').slice(0, 180);
      const dialogKey = `${scopeKey}|${headKey}|${optSig}`;
      const curStage = state.run?.stage ?? 0;
      const nowT = performance.now();
      if (!state.noOpHistory || state.noOpHistoryStage !== curStage) {
        state.noOpHistory = new Map();
        state.noOpHistoryStage = curStage;
      }
      let tr = state.noOpHistory.get(dialogKey);
      if (!tr || nowT - tr.lastAt > 90000) {
        tr = { choiceKey: '', count: 0, skipped: new Set(), lastAt: nowT };
        state.noOpHistory.set(dialogKey, tr);
      }
      tr.lastAt = nowT;
      let chosen = ranked.find((i) => !tr.skipped.has(optKey(options[i], i)));
      if (chosen == null) {
        tr.skipped.clear();
        chosen = ranked[0];
      }
      const cKey = optKey(options[chosen], chosen);
      if (tr.choiceKey === cKey) {
        tr.count++;
        if (tr.count >= limit && ranked.length > 1) {
          tr.skipped.add(cKey);
          const next = ranked.find((i) => !tr.skipped.has(optKey(options[i], i)));
          const switched = next != null ? next : ranked[(ranked.indexOf(chosen) + 1) % ranked.length];
          const nextKey = optKey(options[switched], switched);
          log(`Option "${cKey}" selected ${limit}x with no change — switching to option #${switched + 1} ("${nextKey}")`);
          tr.choiceKey = nextKey;
          tr.count = 1;
          return switched;
        }
      } else {
        tr.choiceKey = cKey;
        tr.count = 1;
      }
      return chosen;
    };
    state.pickWithNoOpFallback = pickWithNoOpFallback;
    // ===== Rift Card Modal (.rc-card / .rc-modal, stage 2 of two-stage rifts) =====
    // Checked before .modal so it works whether nested inside .modal or rendered standalone.
    // Respects cfg.riftAffixMode: 'smart' (Goal & Safe) | 'stars' (Highest Stars) | 'safe' (Safest).
    const rcCard = document.querySelector('.rc-card, .rc-modal');
    if (rcCard && rcCard.offsetParent !== null) {
      if (cfg.rifts === false && !cfg.autoModal) return;
      if (state.modalEl !== rcCard) { state.modalEl = rcCard; state.modalSeen = now; return; }
      if (now - state.modalSeen < 700) return;                     // Wait for DOM to settle
      const opts = [...rcCard.querySelectorAll('.rc-opt')];
      if (opts.length > 1) {
        const strugglingTempo = !!(cfg.adaptiveTempo && state.runTempo?.tier === 'struggling');
        const mode = strugglingTempo ? 'safe' : (cfg.riftAffixMode || 'smart');
        const hpNow = state.run?.player?.maxHp ? (state.run.player.hp / state.run.player.maxHp) : 1;
        const gm = cfg.goalMode || 'auto';
        const tgtTags = cfg.leagueTarget?.tags || [];
        const scoreRiftOpt = (o) => {
          const stars = o.querySelectorAll('.rc-star.on').length;
          if (mode === 'stars') return stars * 100;
          const txt = (o.textContent || '').toLowerCase();
          const risky = /no\s*heal|half\s*hp|-\d+%\s*(?:max\s*)?hp|double\s*(?:enemy|boss)?\s*dmg|enemy\s*damage\s*\+|frenzy|enrag|berserk|lethal|glass|deadly|sin\s*curaci/i.test(txt);
          const moderateRisk = /faster\s*enem|more\s*elite|shield|armored|curse|maldici/i.test(txt);
          let sc = mode === 'safe' ? (100 - stars * 22) : (stars * 30);
          if (risky) sc -= (mode === 'safe' || hpNow < 0.65) ? 95 : 35;
          else if (moderateRisk && (mode === 'safe' || hpNow < 0.55)) sc -= 30;
          if (mode === 'smart') {
            if ((gm === 'stardust' || gm === 'catch') && /dust|stardust|luck|shiny|relic|rarity|drop|polvo|suerte/i.test(txt)) sc += 32;
            if ((gm === 'gold' || tgtTags.includes('gold')) && /gold|coin|treasure|oro/i.test(txt)) sc += 28;
            if ((gm === 'heal' || hpNow < 0.65) && /heal|regen|berry|hp|vida|curar/i.test(txt)) sc += 25;
            if ((gm === 'fusion' || tgtTags.includes('level')) && /xp|exp|level|candy/i.test(txt)) sc += 24;
          }
          return sc;
        };
        let bestOpt = opts[0], bestScore = -Infinity, bestStars = 0;
        for (const o of opts) {
          const sc = scoreRiftOpt(o);
          if (sc > bestScore) { bestScore = sc; bestOpt = o; bestStars = o.querySelectorAll('.rc-star.on').length; }
        }
        if (bestOpt && !bestOpt.classList.contains('on')) {
          const rNm = (bestOpt.querySelector('h3, h4, b, strong, .rc-name, .name')?.textContent || (bestOpt.textContent || '').trim().split(/\n/)[0] || `${bestStars}★ Affix`).trim().slice(0, 34);
          state.notifyDecision?.({ cat: 'Rift Affix', title: rNm, sub: `${bestStars}★ · ${mode}`, el: bestOpt, fallback: '🌀', accent: '#a371f7' });
          bestOpt.click();
          state.modalSeen = now - 300; // Brief settle before clicking .rc-go
          log(`Rift card: selected ${bestStars}★ affix (${mode})`);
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
    // Picks highest rarity (r4 > r3 > r2 > r1 > r0) with N-click no-op fallback so unresponsive/locked cards never loop!
    const rlWrap = document.querySelector('.rl-wrap');
    if (rlWrap && rlWrap.offsetParent !== null) {
      if (!cfg.autoItem && !cfg.autoModal) return;
      if (state.modalEl !== rlWrap) { state.modalEl = rlWrap; state.modalSeen = now; state.relicActAt = 0; return; }
      if (now - state.modalSeen < 600 || now - (state.relicActAt || 0) < 700) return;
      const rlIsPlan = (el) => !!(cfg.usePlan && (el.classList.contains('bp-on') || el.querySelector('.bp-badge:not(.fav)') || matchesScannedBuildPlan(el)));
      const rlTier = (el) => {
        const mm = /\br([0-4])\b/.exec(el.className || '');
        const base = mm ? +mm[1] : Math.max(-1, detectOptionRarity(el) - 1);
        const pSc = prioTextScore(el.textContent || '');
        const prioAdj = pSc > 0 ? 0.45 : (pSc < 0 ? -0.35 : 0);
        return base + prioAdj + (rlIsPlan(el) ? planRarityBonus(1, 10, false) : 0);
      };
      const isRlCardOk = (c) => !c.disabled && !/\b(?:locked|disabled|used|done|taken|owned)\b/i.test(c.className || '') && c.style?.opacity !== '0.45';
      const swaps = [...rlWrap.querySelectorAll('.rl-card.rl-swap')].filter(isRlCardOk);
      if (swaps.length) {
        const wIdx = pickWithNoOpFallback(rlWrap, swaps, (c) => -rlTier(c), 'relic_swap');
        const worst = swaps[wIdx >= 0 ? wIdx : 0];
        const wt = rlTier(worst);
        // "Take none": when the best replacement candidate is not strictly worse than the incoming relic, swapping would be a downgrade -> keep what we have
        if (cfg.relicTakeNone !== false) {
          let newTier = (state.relicNewTier != null && now - (state.relicNewAt || 0) < 20000) ? state.relicNewTier : null;
          if (newTier === null) { const incoming = [...rlWrap.querySelectorAll('.rl-card:not(.rl-swap)')]; if (incoming.length) newTier = Math.max(...incoming.map(rlTier)); }
          if (newTier !== null && wt >= newTier) {
            const noneBtn = [...rlWrap.querySelectorAll('button, .btn')].find((b) => !b.disabled && !b.classList.contains('rl-card') && (/\b(?:take\s*none|none|ninguno|skip|keep)\b|不拿|不要|无/i.test((b.textContent || '').trim())));
            if (noneBtn) {
              state.relicActAt = now;
              state.notifyDecision?.({ cat: 'Relic', title: 'Take none', sub: 'Replacement would be a downgrade', el: rlWrap, fallback: '🚫', accent: '#8b949e' });
              noneBtn.click();
              log(`Rift relic: Take none (lowest owned r${/\br([0-4])\b/.exec(worst.className || '')?.[1] ?? '?'} is not worse than the new relic)`);
              return;
            }
          }
        }
        state.relicActAt = now;
        const wRaw = /\br([0-4])\b/.exec(worst.className || '')?.[1] ?? '?';
        const wNm = (worst.querySelector('.rl-name, h3, .name')?.textContent || (worst.textContent || '').trim().split(/\n/)[0] || 'Relic').trim().slice(0, 34);
        state.notifyDecision?.({ cat: 'Relic Swap', title: `Replaced ${wNm}`, sub: `Lowest tier (r${wRaw})`, el: worst, fallback: '💎', accent: '#f0883e' });
        worst.click();
        log(`Rift relic slots full: replacing lowest (r${wRaw})`);
        return;
      }
      const rcards = [...rlWrap.querySelectorAll('.rl-cards .rl-card:not(.rl-swap), .rl-card:not(.rl-swap)')].filter(isRlCardOk);
      const takeRelic = rlWrap.querySelector('button.btn.green');
      // If a card is already selected/active and a green confirm button is ready, confirm it instead of re-clicking the card!
      const alreadySel = rcards.find((c) => c.classList?.contains?.('on') || c.classList?.contains?.('sel') || c.classList?.contains?.('selected') || c.getAttribute?.('aria-pressed') === 'true');
      if (alreadySel && takeRelic && !takeRelic.disabled) {
        state.relicActAt = now;
        takeRelic.click();
        log('Rift loot: confirmed selected card');
        return;
      }
      if (rcards.length) {
        const bIdx = pickWithNoOpFallback(rlWrap, rcards, rlTier, 'relic');
        const best = rcards[bIdx >= 0 ? bIdx : 0];
        const bt = rlTier(best);
        state.relicActAt = now;
        state.relicNewTier = bt; state.relicNewAt = now;
        const bRaw = /\br([0-4])\b/.exec(best.className || '')?.[1] ?? (detectOptionRarity(best) > 0 ? String(Math.round(detectOptionRarity(best) - 1)) : '?');
        const rNm = (best.querySelector('.rl-name, h3, .name')?.textContent || (best.textContent || '').trim().split(/\n/)[0] || 'Relic').trim().slice(0, 34);
        state.notifyDecision?.({ cat: 'Relic', title: rNm, sub: rlIsPlan(best) ? `Build Plan · r${bRaw}` : `Highest rarity (r${bRaw})`, el: best, fallback: '💎', accent: '#bc8cff' });
        best.click();
        log(`Rift relic: picked ${rlIsPlan(best) ? 'Build Plan ' : ''}r${bRaw}`);
        return;
      }
      if (takeRelic && !takeRelic.disabled) { state.relicActAt = now; takeRelic.click(); log('Rift loot: confirmed'); }
      return;
    }

    // Robust pause-menu detector: catches .pz-end, .pause-menu, or any "Paused" + "Resume" modal so the bot NEVER unpauses the game
    const isPauseModal = (modalEl) => {
      if (!modalEl) return false;
      if (modalEl.querySelector?.('.pz-end, .pause-menu') || modalEl.classList?.contains?.('pause-modal')) return true;
      const head = (modalEl.querySelector?.('h1, h2, .title, .hd')?.textContent || '').trim();
      const txt = (modalEl.textContent || '').slice(0, 400);
      if (/^(?:paused|pausa|暂停)$/i.test(head) || (/\b(?:paused|pausa|暂停)\b/i.test(txt) && /\b(?:resume|continue|reanudar|继续)\b/i.test(txt))) return true;
      return false;
    };
    state.isPauseModal = isPauseModal;

    if (performance.now() - (state.userPausedAt || 0) < 1600) return; // User just tapped Pause: never interfere while pause menu opens

    const m = document.querySelector('.modal');  // All other game modals use .modal
    if (state.modalEl && state.modalEl !== m && state.modalOurs) state.oursGoneAt = now; // Bot-opened modal just closed (e.g. shop refreshes after purchase)
    if (!m || m.classList.contains('sm-modal')) {
      state.modalEl = m || null;
      if (!m) state.modalOurs = false;
      return;
    }
    if (isPauseModal(m)) return;                 // Pause menu: never touch!
    if (m.querySelector('.card.offer')) {
      // Normally handled immediately by levelUp() hook; fallback to DOM picking if hook missed and modal sits >3.5s
      if (cfg.autoPick) {
        if (state.modalEl !== m) { state.modalEl = m; state.modalSeen = now; return; }
        if (now - state.modalSeen > 3500) {
          const offersDom = [...m.querySelectorAll('.cards .card.offer')].filter((b) => !b.disabled && b.style.opacity !== '0.45');
          if (offersDom.length) {
            const best = pickWithNoOpFallback(m, offersDom, (el) => domCardScore(el, cfg.usePlan), 'offer');
            state.modalSeen = now - 2500; // Allow quicker retry/fallback if click was a no-op
            const dNm = (offersDom[best].querySelector('.bd h3, h3')?.textContent || `Card #${best + 1}`).trim().slice(0, 34);
            state.notifyDecision?.({ cat: 'Level-Up', title: dNm, sub: 'DOM fallback pick', el: offersDom[best], fallback: '🃏', accent: '#5aa9ff' });
            offersDom[best].click();
            log(`Level-up pick #${best + 1} (DOM fallback)`);
          }
        }
      }
      return;
    }
    if (now - (state.hookHandledModalAt || 0) < 550) return; // Direct CDP hook already resolving this modal cleanly
    // Safety net: if a follow-up "To Overtime!" confirmation modal is open and cfg.enterOvertime is ON, click it cleanly!
    if (cfg.enterOvertime && cfg.goalMode !== 'speedrun' && cfg.autoPlan !== 'speedrun' && !state.portalEscape && now - (state.overtimeConfirmAt || 0) > 1500) {
      const otBtn = findOvertimeConfirmBtn(m);
      if (otBtn) {
        state.overtimeConfirmAt = now;
        state.overtimeStarted = true;
        if (!state.overtimeStartAt) state.overtimeStartAt = now;
        otBtn.click();
        log('Overtime: clicked "To Overtime!" confirmation (modal fallback)');
        return;
      }
    }
    const visible = (b) => !b.disabled && b.style.opacity !== '0.45';  // Skip disabled/greyed-out buttons (unaffordable/maxed)
    // Seal Challenge modal (before boss awakening): individually toggle seals on/off to reach cfg.bossSeals (0-3), then click Awaken!
    // Exclude Shrine/Sanctuary/Overtime modals whose card descriptions mention "Great Balls and seals"!
    const modalHeadTxt = (m.textContent || '').slice(0, 600);
    const isShrineOrOtHead = /shrine\s*portal|sanctuary\s*portal|leave\s*overtime|straight\s*to\s*overtime|classic\s*path|choose\s*how\s*you\s*want\s*to\s*finish/i.test(modalHeadTxt);
    if (!isShrineOrOtHead && /挑战封印|唤醒|seal|sello|awaken|despertar/i.test(modalHeadTxt)) {
      const sbtns = [...m.querySelectorAll('button')].filter(visible);
      const baseSeals = Math.max(0, Math.min(3, Number.isFinite(+cfg.bossSeals) ? Math.round(+cfg.bossSeals) : 3));
      const isSrSeal = (cfg.goalMode === 'speedrun' || cfg.autoPlan === 'speedrun') && cfg.speedrunZeroSeals !== false;
      const wantSeals = isSrSeal ? 0 : ((cfg.adaptiveTempo && state.runTempo?.tier === 'struggling' && baseSeals > 1) ? 1 : baseSeals);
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
      if (awakenBtn) {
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
              if (p0) {
                state.notifyDecision?.({ cat: 'Boss Seals', title: 'Awaken · 0 Seals', sub: 'Boss Challenge', el: m, fallback: '🔥', accent: '#ff7b72' });
                p0.click(); log('Seal Challenge: awakening with 0 seals');
              }
              return;
            }
            const ex = numbered.find((x) => x.n === wantSeals) || numbered.filter((x) => x.n <= wantSeals).sort((a, b) => b.n - a.n)[0] || numbered[0];
            if (ex?.btn) {
              state.notifyDecision?.({ cat: 'Boss Seals', title: `Awaken · ${ex.n} Seal${ex.n === 1 ? '' : 's'}`, sub: 'Boss Challenge', el: m, fallback: '🔥', accent: '#ff7b72' });
              ex.btn.click(); log(`Seal Challenge: awakening with ${ex.n} seal(s)`);
            }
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
            if (pick !== laterSeal) state.notifyDecision?.({ cat: 'Boss Seals', title: `Awaken · ${curCount} Seal${curCount === 1 ? '' : 's'}`, sub: 'Boss Challenge', el: m, fallback: '🔥', accent: '#ff7b72' });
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
      if (cfg.autoItem && state.modalEl !== m) {
        state.modalEl = m;
        setTimeout(() => {
          if (take.isConnected) {
            const tNm = (m.querySelector('h2, h3, .bd h3, .name, b')?.textContent || 'Item Drop').trim().slice(0, 34);
            state.notifyDecision?.({ cat: 'Item', title: tNm, sub: 'Took Poké Ball drop', el: m, fallback: '🎒', accent: '#56d364' });
            take.click(); log('Picked up item');
          }
        }, 400);
      }
      return;
    }
    if (!cfg.autoModal) return;
    if (m.classList.contains('bm-modal')) {      // Bill's Fusion Machine
      if (state.billModal === m) return;
      if (state.modalEl !== m) { state.modalEl = m; state.modalSeen = now; return; }
      if (now - state.modalSeen < 1200) return;
      state.billModal = m;
      const startSig = state.run ? moveSig(state.run) : '';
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
      const alreadySpent = /already\s+(?:used|fused)|one\s+fusion\s+per|used\s+this\s+(?:zone|stage)|no\s+uses?\s+left/i.test(m.textContent || '');
      if (!rows.length) {
        if (alreadySpent && state.run) {
          state.billUsedStage = state.run.stage;
          close('Fusion Machine: already used in this zone');
        } else {
          // Do NOT permanently mark Bill used if rows simply weren't ready/clickable yet — allow retry!
          state.billSkipReason = 'failed';
          state.billSkipAt = performance.now();
          close('Fusion Machine: no fusible rows ready yet — will retry');
        }
        return;
      }
      let sawMissingNo = false;
      const markFused = () => {
        if (state.run) state.billUsedStage = state.run.stage;
        state.billSkipSig = null;
        state.billSkipReason = null;
        state.billSkipAt = 0;
        state.billSkipStage = -1;
        state.billSoftlockTriedAt = 0;
      };
      const tryRow = (k) => {                    // Test each pair (planned first): select -> verify not MissingNo. -> fuse -> verify result
        if (!m.isConnected) return;
        if (k >= rows.length) {
          const fp = state.run ? getFusionPlan(state.run) : null;
          const isSoftlocked = !!(fp && fp.maxAttacks && (fp.allMaxed || fp.under8.length === 0 || state.run?.stageCleared || (fp.fuseActive && fp.urgency >= 0.85)));
          if (sawMissingNo && cfg.allowMissingNoSoftlock && isSoftlocked && rows.length) {
            // Softlock break: all slots full and no valid non-MissingNo. fusion exists -> fuse least-planned pair to free a slot!
            const fallbackRow = rows[rows.length - 1];
            state.billSoftlockTriedAt = performance.now();
            fallbackRow.r.click();
            setTimeout(() => {
              if (!m.isConnected) return;
              m.querySelector('.bm-tab:not([disabled])')?.click();
              setTimeout(() => {
                if (!m.isConnected) return;
                const go = m.querySelector('.bm-go');
                if (go && !go.disabled) {
                  const detEl = m.querySelector('.bm-detail') || fallbackRow.r;
                  state.notifyDecision?.({ cat: 'Fusion', title: 'MissingNo.', sub: 'Softlock break (freeing slot)', el: detEl, fallback: '🧬', accent: '#f0883e' });
                  go.click();
                  log('Fusion Machine: fusing MissingNo. (softlock break — freeing move slot)');
                  setTimeout(() => {
                    const fusedOk = !m.isConnected || (state.run && moveSig(state.run) !== startSig);
                    if (fusedOk) markFused();
                    else {
                      state.billSkipReason = 'failed';
                      state.billSkipAt = performance.now();
                      close('Fusion Machine: MissingNo. fuse did not trigger — will retry');
                    }
                  }, 900);
                } else {
                  state.billSkipReason = 'failed';
                  state.billSkipAt = performance.now();
                  close('Fusion Machine: could not fuse MissingNo. — will retry');
                }
              }, 350);
            }, 350);
            return;
          }
          if (sawMissingNo) {
            state.billSkipSig = startSig || null;
            state.billSkipReason = 'missingno';
            state.billSkipAt = performance.now();
            state.billSkipStage = state.run ? state.run.stage : -1;
            close('Fusion Machine: only produces MissingNo., skipping for now');
          } else {
            state.billSkipReason = 'failed';
            state.billSkipAt = performance.now();
            close('Fusion Machine: fusion button unavailable — will retry');
          }
          return;
        }
        rows[k].r.click();
        setTimeout(() => {
          if (!m.isConnected) return;
          m.querySelector('.bm-tab:not([disabled])')?.click();    // First tab = Fuse (not Merge)
          setTimeout(() => {
            if (!m.isConnected) return;
            if (isMissingNo()) { sawMissingNo = true; tryRow(k + 1); return; }
            const go = m.querySelector('.bm-go');
            if (go && !go.disabled) {
              const detEl = m.querySelector('.bm-detail');
              const fNm = (detEl?.querySelector?.('h2, h3, .name, b, strong')?.textContent || rows[k].r.textContent || 'Fused Move').replace(/\s+/g, ' ').trim().slice(0, 34);
              const isPl = rows[k].s > 0 || isPlannedDetail();
              state.notifyDecision?.({ cat: 'Fusion', title: fNm, sub: isPl ? 'Build Plan Fusion' : "Bill's Fusion Machine", el: detEl || rows[k].r, fallback: '🧬', accent: isPl ? '#52e074' : '#f0883e' });
              go.click();
              log(isPl ? 'Fused planned moves' : 'Fused moves');
              setTimeout(() => {
                const fusedOk = !m.isConnected || (state.run && moveSig(state.run) !== startSig);
                if (fusedOk) markFused();
                else tryRow(k + 1);              // Click didn't trigger fusion -> try next pair instead of giving up!
              }, 900);
            } else {
              tryRow(k + 1);                     // Button disabled/missing -> try next pair instead of hanging!
            }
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
      state.seqModal = null;
    }
    const ours = state.modalOurs;
    const age = now - state.modalSeen;
    // Meowth Shop & Hypno (Forget Move) handling
    const modalHeadShop = (m.querySelector('h1, h2, .title')?.textContent || m.textContent || '').slice(0, 220);
    const isHypnoModal = ses?.kind === 'hypno' || /hypno|forget\s*(?:a\s*)?move|olvidar|遗忘|忘却|引梦/i.test(modalHeadShop);
    if (isShop || isHypnoModal) {
      if (!ours) return;                         // Never touch user-opened shops/Hypno
      if (isHypnoModal) {
        const hMode = cfg.hypnoMode || 'smart';
        if (hMode === 'manual') {
          state.modalOurs = false;               // Leave open for user to choose
          log('Hypno: manual mode (waiting for your pick)');
          return;
        }
        if (hMode === 'skip' || ses?.acted) {
          if (age > 900) { state.modalStep = 1; state.modalSeen = now - 4000; }
          return;
        }
        if (age > 1200) {
          const hc = state.getHypnoCandidates?.(run) || { visit: false, removable: [], reason: '' };
          const goldFloorH = state.activeGoldTarget > 0 ? state.activeGoldTarget : 0;
          const curGoldH = Math.floor(state.run?.gold || 0);
          const parseHPrice = (c) => {
            const pm = /(\d[\d,]*)/.exec((c.querySelector('.price')?.textContent || ''));
            return pm ? +pm[1].replace(/,/g, '') : 0;
          };
          const hCards = [...m.querySelectorAll('.price.ok')]
            .map((p) => p.closest('button.card, .card'))
            .filter((c) => c && visible(c) && !isCardMaxed(c) && !(goldFloorH > 0 && curGoldH - parseHPrice(c) < goldFloorH));
          const normH = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
          let pickH = null, pickWhy = '';
          if (hc.visit && hc.removable.length && hCards.length) {
            // Strictly match ONLY safe removable off-plan non-fused non-favorite moves (sorted lowest level first)
            for (const rem of hc.removable) {
              const hit = hCards.find((c) => {
                if (c.classList.contains('bp-on') || c.querySelector('.bp-badge, .fh-line.planned') || matchesScannedBuildPlan(c)) return false;
                const rawNm = (c.querySelector('.bd h3, h3, .name, .title')?.textContent || (c.textContent || '').split(/\n/)[0] || '').trim();
                const ck = normH(rawNm);
                if (!ck || ck.length < 3) return false;
                return ck === rem.key || ck === rem.id || (rem.key.length >= 4 && (ck.includes(rem.key) || rem.key.includes(ck)));
              });
              if (hit) {
                pickH = hit;
                pickWhy = hc.reason === 'missingno_softlock' ? `Breaking MissingNo. softlock (Lv ${rem.level})` : `Freeing Build Plan slot (Lv ${rem.level})`;
                break;
              }
            }
          }
          // Secondary safe option: forget an unwanted Curse vitamin if Hypno offers one and curses are disallowed
          if (!pickH && !curseAllowed() && hCards.length) {
            const curseHit = hCards.find((c) => {
              if (c.classList.contains('bp-on') || c.querySelector('.bp-badge, .fh-line.planned') || matchesScannedBuildPlan(c)) return false;
              return /difficulty|curse|elite\s*spawn|enemy\s*amount|dificultad|maldición|难度|诅咒/i.test(c.textContent || '');
            });
            if (curseHit) { pickH = curseHit; pickWhy = 'Removing unwanted curse'; }
          }
          if (ses) ses.acted = true;
          if (pickH) {
            const nm = (pickH.querySelector('.bd h3, h3, .name, .title')?.textContent || '').trim().slice(0, 26);
            state.notifyDecision?.({ cat: 'Hypno', title: `Forgot ${nm || 'Move'}`, sub: pickWhy, el: pickH, fallback: '🌀', accent: '#f0883e' });
            pickH.click();
            if (hc.reason === 'missingno_softlock') { state.billSkipReason = null; state.billSkipSig = null; }
            log(`Hypno: forgot ${nm || 'off-plan move'} (${pickWhy})`);
            state.modalSeen = now - 3500;        // Close cleanly after forgetting
          } else {
            state.modalStep = 1;
            state.modalSeen = now - 4000;
            log('Hypno: no safe removable move affordable, leaving');
          }
        }
        return;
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
        const shopTr = ses || (state.shopFallbackSes = (state.shopFallbackSes?.el === m ? state.shopFallbackSes : { el: m }));
        const restocks = shopTr.shopRestocks || 0;
        const maxBuys = cfg.shopMultiBuy ? (6 * (restocks + 1)) : (1 + restocks);
        const buys = shopTr.shopBuys || 0;
        const ready = (buys === 0 && restocks === 0) ? age > 1200 : (now - (shopTr.lastBuyAt || 0) > 850);
        if (ready) {
          const goldFloor = state.activeGoldTarget > 0 ? state.activeGoldTarget : 0;
          const curGold = Math.floor(state.run?.gold || 0);
          const parseCardPrice = (c) => {
            const pm = /(\d[\d,]*)/.exec((c.querySelector?.('.price')?.textContent || c.textContent || ''));
            return pm ? +pm[1].replace(/,/g, '') : 0;
          };
          const shopCards = [...m.querySelectorAll('.price.ok')]
            .map((p) => p.closest('button.card, .card'))
            .filter((c) => c && visible(c) && !isCardMaxed(c) && !(goldFloor > 0 && curGold - parseCardPrice(c) < goldFloor));

          // 1) Optional Meowth "Buy all" button (spends surplus gold in 1 click when enabled & affordable)
          if (cfg.shopBuyAll && shopCards.length >= 1) {
            const buyAllBtn = m.querySelector('.shop-buy-all, .buy-all')
              || [...m.querySelectorAll('button, .btn')].find((b) => visible(b) && !b.disabled && !b.classList.contains('locked') && /\bbuy\s*all\b|comprar\s*todo|全部购买|すべて購入/i.test(b.textContent || ''));
            if (buyAllBtn && visible(buyAllBtn) && !buyAllBtn.disabled && !buyAllBtn.classList.contains('locked')) {
              const allPrice = parseCardPrice(buyAllBtn);
              if (allPrice <= curGold && !(goldFloor > 0 && curGold - allPrice < goldFloor)) {
                shopTr.shopBuys = buys + shopCards.length; shopTr.lastBuyAt = now;
                state.modalSeen = now;
                state.notifyDecision?.({ cat: 'Shop', title: 'Buy All', sub: `${shopCards.length} items${allPrice ? ` · ₽${allPrice}` : ''}`, el: buyAllBtn, fallback: '🏪', accent: '#52e074' });
                buyAllBtn.click();
                log(`Shop: clicked Buy All (${shopCards.length} items${allPrice ? `, ₽${allPrice}` : ''})`);
                return;
              }
            }
          }

          // 2) Smarter Meowth Shop Quality Floor (toggleable via cfg.shopQualityFloor): early/mid stages with tight gold skip Common/Uncommon filler
          const stgShop = state.run?.stage || 1;
          const shopMinScore = cfg.shopQualityFloor === false ? -499 : ((stgShop >= 3 || state.run?.stageCleared || curGold >= 600) ? 100 : 300);
          const scored = shopCards.map((c) => ({ c, s: domCardScore(c, cfg.usePlan) })).filter((x) => x.s >= shopMinScore).sort((a, b) => b.s - a.s);
          if (scored.length && buys < maxBuys) {
            const pick = scored[0].c;
            const pickScore = scored[0].s;
            shopTr.shopBuys = buys + 1; shopTr.lastBuyAt = now;
            state.modalSeen = now;               // Reset exit timer while actively buying
            const nm = (pick.querySelector('.bd h3, h3')?.textContent || '').trim().slice(0, 26);
            const tag = pickScore >= 14000 ? 'Build Plan' : pickScore >= 3000 ? 'Goal Synergy' : 'Best Value';
            state.notifyDecision?.({ cat: 'Shop', title: nm || `Item #${buys + 1}`, sub: `Bought #${buys + 1} · ${tag}`, el: pick, fallback: '🏪', accent: pickScore >= 14000 ? '#52e074' : '#ffd23f' });
            pick.click();
            log(`Shop: bought #${buys + 1}${nm ? ' ' + nm : ''}${pickScore >= 14000 ? ' [Plan]' : pickScore >= 3000 ? ' [Goal]' : ''}`);
            return;
          }

          // 3) Optional Meowth "Restock" button: refresh shop shelf while surplus gold remains
          const maxRestocks = Math.max(0, Math.floor(Number(cfg.shopMaxRestocks ?? 5)));
          if (cfg.shopRestock && (maxRestocks === 0 || restocks < maxRestocks)) {
            const restockBtn = m.querySelector('.shop-restock, .restock')
              || [...m.querySelectorAll('button, .btn')].find((b) => visible(b) && !b.disabled && !b.classList.contains('locked') && /\brestock\b|reponer|refresh\s*shop|补货|刷新/i.test(b.textContent || ''));
            if (restockBtn && visible(restockBtn) && !restockBtn.disabled && !restockBtn.classList.contains('locked')) {
              const rPrice = parseCardPrice(restockBtn);
              if (curGold > rPrice && !(goldFloor > 0 && curGold - rPrice < goldFloor)) {
                shopTr.shopRestocks = restocks + 1; shopTr.lastBuyAt = now;
                state.modalSeen = now;
                state.notifyDecision?.({ cat: 'Shop', title: `Restock #${restocks + 1}`, sub: rPrice ? `₽${rPrice}` : 'Refreshed shelf', el: restockBtn, fallback: '🔄', accent: '#79c0ff' });
                restockBtn.click();
                log(`Shop: clicked Restock #${restocks + 1}${rPrice ? ` (₽${rPrice})` : ''}`);
                return;
              }
            }
          }

          // Nothing else worth buying or restocking -> move to close phase
          shopTr.acted = true;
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
    // ---- Sequential 1 -> 2 -> 3 -> 4 Random Pokémon Map Encounter Handler ----
    // Handles map Pokémon interactions that require pressing 1, then 2, then 3, then 4 in sequence (keeps modal open until all 4 steps complete!)
    const inSeqActive = !!(state.seqModal && state.seqModal.el === m);
    if (!isShop && !isHypnoModal && !isSlots && state.modalStep === 0 && (inSeqActive || age > 700)) {
      const headSeq = `${(m.querySelector('h1, h2')?.textContent || '')} ${(m.querySelector('.sub, p')?.textContent || '')}`.slice(0, 300);
      const isKnownSingle = (ours && ['ditto', 'fossil', 'psyduck', 'dojo', 'porygon', 'nest'].includes(ses?.kind))
        || /ditto|aerodactyl|fossil|psyduck|dojo|porygon|nest|pact|sanctuary|overtime|replace.*ally|team.*full|百变怪|化石|道馆|多边兽/i.test(headSeq);
      if (!isKnownSingle) {
        const leaveSkipRe = /^(?:leave|cancel|close|back|exit|later|done|salir|cerrar|volver|离开|取消|关闭)$/i;
        const seqOpts = [...m.querySelectorAll('.cards button.card, .cards .card:not(.offer), button.opt, .opt, .pg-opt, button:not(.ghost):not(.close)')]
          .filter((b) => visible(b) && !isCardMaxed(b) && !b.classList.contains('locked') && !leaveSkipRe.test((b.textContent || '').trim()));
        const has1234 = seqOpts.length === 4 && seqOpts.every((b, idx) => new RegExp(`(?:^|[\\s\\[(<])${idx + 1}(?:$|[\\s\\])>.:])`).test((b.textContent || '').trim()));
        const inSeq = state.seqModal && state.seqModal.el === m;
        if (inSeq || (seqOpts.length === 4 && (has1234 || (ours && ses?.isUnknown)))) {
          const seq = inSeq ? state.seqModal : (state.seqModal = { el: m, step: 0, lastAt: 0 });
          if (seq.step < 4 && (seq.step === 0 || now - seq.lastAt >= 600)) {
            const wantNum = seq.step + 1;
            const numRe = new RegExp(`(?:^|[\\s\\[(<])${wantNum}(?:$|[\\s\\])>.:])`);
            const targetBtn = seqOpts.find((b) => numRe.test((b.textContent || '').trim())) || seqOpts[seq.step] || seqOpts[0];
            seq.step++;
            seq.lastAt = now;
            state.modalSeen = now;               // Keep modal open until all 4 steps complete
            if (targetBtn) {
              const nm = (targetBtn.querySelector('.bd h3, h3')?.textContent || (targetBtn.textContent || '').trim().split(/\n/)[0] || `Step ${wantNum}`).trim().slice(0, 26);
              if (wantNum === 1) {
                const titleSeq = (m.querySelector('h1, h2')?.textContent || cn(ses?.kind || 'Encounter')).trim().slice(0, 28);
                state.notifyDecision?.({ cat: 'Encounter', title: titleSeq || 'Pokémon Encounter', sub: 'Sequence 1 → 2 → 3 → 4', el: targetBtn, fallback: '🐾', accent: '#56d364' });
              }
              targetBtn.click();
              try {
                const code = `Digit${wantNum}`, key = String(wantNum), kc = 48 + wantNum;
                const ev = new KeyboardEvent('keydown', { key, code, keyCode: kc, which: kc, bubbles: true });
                document.dispatchEvent(ev);
                window.dispatchEvent(new KeyboardEvent('keyup', { key, code, keyCode: kc, which: kc, bubbles: true }));
              } catch {}
              log(`Encounter sequence: pressed ${wantNum}/4 (${nm})`);
            }
            if (seq.step >= 4) {
              state.modalStep = 1;
              if (ours && ses) ses.acted = true;
            }
          }
          return;
        }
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
            setTimeout(() => { if (maxBtn.isConnected) { state.notifyDecision?.({ cat: 'Slots', title: 'All-In Spin', sub: 'Casino Rocket (Máximo)', el: m, fallback: '🎰', accent: '#ffa657' }); maxBtn.click(); log('Slots: Máximo all-in confirmed'); } }, 700);
          } else {
            state.notifyDecision?.({ cat: 'Slots', title: 'All-In Spin', sub: 'Casino Rocket (Máximo)', el: m, fallback: '🎰', accent: '#ffa657' });
            maxBtn.click(); log('Slots: Máximo confirmed (already armed)');
          }
          return;
        }
        if ((cfg.slotsMode === 'x10' || cfg.slotsMode === 'max') && x10Btn && !x10Btn.disabled) { state.notifyDecision?.({ cat: 'Slots', title: 'x10 Multi-Spin', sub: 'Casino Rocket', el: m, fallback: '🎰', accent: '#ffa657' }); x10Btn.click(); log('Slots: xN multi-spin'); return; }
        if (spin && !spin.disabled) { state.notifyDecision?.({ cat: 'Slots', title: 'Single Spin', sub: 'Casino Rocket', el: m, fallback: '🎰', accent: '#ffa657' }); spin.click(); log('Slots: single spin'); }
        return;
      }
      const cardsRaw = [...m.querySelectorAll('.cards button.card, .cards .card:not(.offer)')].filter((c) => visible(c) && !isCardMaxed(c) && !c.classList.contains('locked'));
      const title = m.querySelector('h1, h2')?.textContent || '';
      const headText = `${title} ${(m.querySelector('.sub, p')?.textContent || '')}`.slice(0, 300);
      const isDitto = (ours && ses?.kind === 'ditto') || /ditto|百变怪|duplicate|copy\s+(?:an?\s+)?item|duplicar/i.test(headText);
      const isFossil = (ours && ses?.kind === 'fossil') || /aerodactyl|fossil|fósil|化石/i.test(headText);
      const isPsyduck = (ours && ses?.kind === 'psyduck') || /psyduck|psykokwak|enton|可达鸭|可達鴨|コダック|headache|jaqueca/i.test(headText);
      const isDojoLike = (ours && ['dojo', 'porygon', 'nest'].includes(ses?.kind)) || /dojo|porygon|nest|pact|pacto|道馆|多边兽/i.test(headText);
      const isShrineFallback = isShrineOrOtHead || /shrine\s*portal|sanctuary\s*portal|leave\s*overtime|straight\s*to\s*overtime|classic\s*path|choose\s*how\s*you\s*want\s*to\s*finish/i.test(headText);
      const GENERIC_EXIT_BTN_RE = /^(?:leave|walk\s*away|done|close|cancel|later|back|skip|no|nope|not\s*now|salir|cerrar|volver|m[aá]s\s*tarde|cancelar|离开|关闭|取消|以后再说)$/i;
      const genericOpts = [...m.querySelectorAll('.path, .card:not(.offer), button.opt, .opt, .choice, .option, .pg-opt, .pg-card, [role="option"], [data-rarity], button:not(.ghost):not(.close)')]
        .filter((c) => visible(c) && !c.disabled && !isCardMaxed(c) && !c.classList.contains('locked') && !/₽/.test(c.textContent || '') && !GENERIC_EXIT_BTN_RE.test((c.textContent || '').trim()));
      const cards = cardsRaw.length ? cardsRaw : ((isDojoLike || isPsyduck || isShrineFallback)
        ? [...m.querySelectorAll('.path, .card:not(.offer), button.opt, .opt, .pg-opt, .pg-card, button:not(.ghost):not(.close)')].filter((c) => visible(c) && !isCardMaxed(c) && !c.classList.contains('locked'))
        : (genericOpts.length >= 2 ? genericOpts : []));
      // ---- Dojo: the game already pre-selects the right challenge -> just press its primary "Select" (E) button; "Later" skips ----
      const isDojo = !!m.querySelector('.dj-acts') || (ours && ses?.kind === 'dojo')
        || (/dojo|道馆|dôjô/i.test(headText) && !/porygon|nest|pact|多边兽/i.test(headText));
      if (isDojo) {
        if (cfg.dojoMode === 'skip') { log('Dojo: skipped (mode = skip)'); return; }   // Exit handler clicks "Later"
        const laterRe = /以后再说|más tarde|later|cancel|close|leave|exit|not\s*now|back|取消|关闭|离开|salir|cerrar|volver/i;
        const selRe = /select|choose|accept|start|begin|fight|challenge|enter|选择|开始|挑战|进入|seleccionar|elegir|aceptar|empezar|desafío/i;
        const keyE = /(?:^|[\s\[(<])E(?:$|[\s\])>:])/;
        const bTxt = (b) => (b.textContent || '').trim();
        const okBtn = (b) => !laterRe.test(bTxt(b)) && !b.classList.contains('ghost');
        const djBtns = [...m.querySelectorAll('.dj-acts button, .dj-acts .btn')].filter(visible);
        const allBtns = [...m.querySelectorAll('button, .btn')].filter(visible);
        const selBtn = djBtns.find(okBtn)
          || allBtns.find((b) => okBtn(b) && (keyE.test(bTxt(b)) || selRe.test(bTxt(b))))
          || allBtns.find((b) => okBtn(b));
        if (selBtn) {
          const nm = (m.querySelector('h1, h2, h3, .dj-name, .dj-title, .title')?.textContent || '').trim().slice(0, 30);
          state.notifyDecision?.({ cat: 'Dojo', title: nm || 'Dojo Challenge', sub: 'Selected (E)', el: m, fallback: '🥋', accent: '#a35cff' });
          selBtn.click();
          log(`Dojo: selected challenge${nm ? ` "${nm}"` : ''}`);
        } else {
          log('Dojo: no Select button available, leaving');
        }
        return;
      }
      const isReplaceAlly = /replace.*(?:ally|partner|team)|team\s*(?:is\s*)?full|swap.*ally|reemplazar.*aliad|替换.*队友/i.test(headText);
      if (isReplaceAlly && cards.length) {
        // Smart Ally Replacement: replace the weakest non-shiny ally (never overwrite an existing Shiny unless all are Shiny)
        const allyRank = (c) => {
          const t = `${c.className || ''} ${c.textContent || ''}`.toLowerCase();
          let s = 0;
          if (/shiny|✨|★|variocolor|闪光/.test(t)) s += 10000;
          if (/mythic|legendary/.test(t)) s += 400;
          else if (/epic/.test(t)) s += 300;
          else if (/rare/.test(t)) s += 200;
          else if (/uncommon/.test(t)) s += 100;
          const lvM = /lv\.?\s*(\d+)/i.exec(t);
          if (lvM) s += +lvM[1];
          return s;
        };
        const sorted = cards.map((c) => ({ c, s: allyRank(c) })).sort((a, b) => a.s - b.s);
        if (sorted[0].s < 10000) {
          const nm = (sorted[0].c.textContent || '').trim().split(/\n/)[0].slice(0, 24);
          state.notifyDecision?.({ cat: 'Ally Swap', title: `Replaced ${nm || 'Ally'}`, sub: 'Making room for Shiny Alpha', el: sorted[0].c, fallback: '✨', accent: '#ffd23f' });
          sorted[0].c.click();
          log(`Replace Ally: swapped weakest (${nm || 'ally'}) for Shiny Alpha`);
        } else {
          log('Replace Ally: all allies already Shiny — skipping replacement');
        }
        return;
      }
      // ---- "Leave Overtime?" modal (Card [1] = Collect and finish, Card [2] = Keep playing): always pick #1 (Collect and finish) ----
      const cardsTxtArr = cards.map((c) => c.textContent || '');
      const isLeaveOvertime = cards.length >= 2 && (
        /leave\s*overtime|salir.*pr[oó]rroga|离开加时|退出加时/i.test(headText) ||
        (cardsTxtArr.some((x) => /collect\s*and\s*finish|cobrar.*terminar|收下.*结束/i.test(x)) &&
         cardsTxtArr.some((x) => /keep\s*playing|keep\s*going|seguir\s*jugando|继续/i.test(x)))
      );
      if (isLeaveOvertime) {
        const collectCard = cards.find((c) => /collect\s*and\s*finish|\bcollect\b|cobrar|finish|terminar|收下|结束/i.test(c.textContent || '')) || cards[0];
        if (collectCard) {
          const nm = (collectCard.querySelector('.bd h3, h3')?.textContent || (collectCard.textContent || '').trim().split(/\n/)[0] || 'Collect and finish').trim().slice(0, 26);
          state.notifyDecision?.({ cat: 'Overtime', title: nm || 'Collect and finish', sub: 'Leave Overtime (#1)', el: collectCard, fallback: '🌀', accent: '#b97cff' });
          collectCard.click();
          log(`Leave Overtime: picked #1 (${nm || 'Collect and finish'})`);
        }
        return;
      }

      // Sanctuary / Shrine modals:
      //   showSanctuaryPath ("The shrine portal" / "Sanctuary portal"): [1]=Classic path / Shrine (Legendary + Time Attack), [2]=Straight to Overtime -> ALWAYS pick Shrine (#1)!
      //   showLeaveSanctuary: [1]=Overtime, [2]=Leave -> pick Overtime if cfg.enterOvertime (and not Speedrun), else Leave
      const pathCards = cards.filter((c) => String(c.className || '').includes('path'));
      const sanctCards = pathCards.length === 2 ? pathCards : (cards.length === 2 ? cards : []);
      const pathTxt = sanctCards.map((c) => c.textContent || '');
      const hasShrineOpt = pathTxt.some((x) => /classic\s*path|\bshrine\b|sanctuary|the\s*fight\s*against/i.test(x));
      const hasStraightOtOpt = pathTxt.some((x) => /straight\s*to\s*overtime|direct\s*overtime|fast\s*path/i.test(x));
      const isSanctuaryPath = sanctCards.length === 2 && (
        /sanctuary\s*portal|shrine\s*portal|the\s*shrine|the\s*legendary|choose\s*how\s*you\s*want\s*to\s*finish|圣坛传送门|神殿传送门|portal del santuario|el legendario/i.test(headText) ||
        (hasShrineOpt && hasStraightOtOpt)
      );
      const hasLeaveOpt = pathTxt.some((x) => /\bleave\b|end\s*run|retreat|exit\s*sanctuary|salir|terminar|离开|退出/i.test(x));
      const hasOtOpt = pathTxt.some((x) => /overtime|direct|直接加时|directo|加时赛|prórroga|prorroga/i.test(x));
      const isSanctuaryChoice = sanctCards.length === 2 && (isSanctuaryPath || (hasLeaveOpt && hasOtOpt));
      let sanctPick = 1;  // Default for showLeaveSanctuary: pick 2nd card (Leave/End)
      let sanctPickLabel = 'Leave Sanctuary';
      let sanctStartsOvertime = false;
      if (isSanctuaryChoice) {
        const otIdx = pathTxt.findIndex((x) => /overtime|direct|直接加时|directo|加时赛|prórroga|prorroga/i.test(x));
        if (isSanctuaryPath) {
          const shIdx = pathTxt.findIndex((x) => /classic\s*path|\bshrine\b|sanctuary|the\s*fight\s*against/i.test(x) && !/straight\s*to\s*overtime|fast\s*path/i.test(x));
          sanctPick = shIdx >= 0 ? shIdx : 0; // Always enter Shrine / Legendary boss (required for Time Attack & capture!)
          sanctPickLabel = 'Shrine / Legendary';
        } else if (cfg.enterOvertime && cfg.goalMode !== 'speedrun' && cfg.autoPlan !== 'speedrun' && !state.portalEscape && !(run && isInOvertime(run))) {
          sanctPick = otIdx >= 0 ? otIdx : 0; // Enter Overtime
          sanctPickLabel = 'Enter Overtime';
          sanctStartsOvertime = true;
        } else {
          if (otIdx === 1) sanctPick = 0;
          else if (otIdx === 0) sanctPick = 1;
          sanctPickLabel = 'Leave Sanctuary';
        }
      }

      // ---- Overtime Tier Selection (user-configurable cfg.overtimeTierMode: soft | hard) ----
      const inOtNow = !!(run && isInOvertime(run));
      const cardsTxtAll = cards.map((c) => c.textContent || '').join(' ');
      const isOvertimeTier = !isSanctuaryChoice && !isDitto && !isFossil && !isDojoLike && !isReplaceAlly && cards.length >= 2 && (
        (/overtime|prórroga|prorroga|加时|escalation|intensity|tier\s*select|next\s*tier/i.test(headText) && !hasLeaveOpt) ||
        (inOtNow && (/tier|wave|soft|mild|brutal|hard|extreme|intense|difficulty|threat|danger|enemy\s*(?:hp|dmg|damage|speed)|[★⭐💀🔥]|suave|difícil|层|阶/i.test(`${headText} ${cardsTxtAll}`) || pathCards.length >= 2))
      );
      if (isOvertimeTier) {
        const otMode = cfg.overtimeTierMode === 'hard' ? 'hard' : 'soft';
        const otIdxPick = pickOvertimeTierIndex(cards, otMode);
        const otCard = cards[otIdxPick];
        if (otCard) {
          const nm = (otCard.querySelector('.bd h3, h3')?.textContent || (otCard.textContent || '').trim().split(/\n/)[0] || '').trim().slice(0, 26);
          state.notifyDecision?.({ cat: 'Overtime', title: nm || `Tier #${otIdxPick + 1}`, sub: otMode === 'hard' ? 'Hard first' : 'Soft first', el: otCard, fallback: '🔥', accent: otMode === 'hard' ? '#f85149' : '#56d364' });
          otCard.click();
          log(`Overtime tier (${otMode} first): picked #${otIdxPick + 1}${nm ? ' ' + nm : ''}`);
        }
        return;
      }

      // ---- Between-Zones Choice (user-configurable cfg.zoneChoiceMode + cfg.zonePreferShiny) ----
      const isZoneChoice = !isLeaveOvertime && !isSanctuaryChoice && !isOvertimeTier && !isDitto && !isFossil && !isPsyduck && !isDojoLike && !isReplaceAlly && cards.length >= 2 && (
        /choose.*(?:next\s*)?zone|select.*(?:next\s*)?zone|next\s*zone|zone\s*(?:select|choice|fork|path)|destination|elige.*zona|siguiente\s*zona|选择.*区域|下一.*区域/i.test(headText) ||
        (pathCards.length >= 2 && !inOtNow)
      );
      if (isZoneChoice) {
        const zMode = cfg.zoneChoiceMode || 'smart';
        if (zMode === 'manual') {
          state.modalOurs = false;
          log('Zone choice: manual mode (waiting for your pick)');
          return;
        }
        const hpNowZ = run?.player ? (run.player.hp / Math.max(1, run.player.maxHp)) : 1;
        const strugglingZ = !!(cfg.adaptiveTempo && state.runTempo?.tier === 'struggling') || hpNowZ < 0.5;
        const isSrZ = cfg.goalMode === 'speedrun' || cfg.autoPlan === 'speedrun';
        const wantShinyZ = zMode === 'shiny' || cfg.zonePreferShiny !== false;
        const shinyRe = /\bshiny\b|✨|variocolor|闪光|色違い/i;
        const riskZRe = /curse|difficulty|enemy\s*(?:hp|dmg|damage|speed)|brutal|extreme|hazard|danger|hard|dificultad|maldición|难度|诅咒/i;
        const safeZRe = /\bheal\b|berry|recover|calm|safe|mild|soft|easy|gentle|curar|suave|安全|恢复/i;
        const fastZRe = /\bxp\b|\bexp\b|speed|damage|crit|atk|attack|fast|quick|short|bill|ditto|velocidad|daño|经验|速度|伤害/i;
        const farmZRe = /stardust|\bdust\b|gold|coin|\bluck\b|chest|great\s*ball|loot|treasure|shop|meowth|ditto|rarity|oro|suerte|金币|星尘|宝箱|幸运/i;
        const wantedMonZ = String(cfg.leagueTarget?.wantedMon || state.autoPlanTarget?.wantedMon || '').toLowerCase();
        const reqTypesZ = (cfg.leagueTarget?.types || []).map((t) => String(t || '').toLowerCase()).filter(Boolean);
        const zoneScore = (c) => {
          const txt = (c.textContent || '').toLowerCase();
          let s = domCardScore(c, cfg.usePlan) * 0.2;
          if (wantShinyZ && shinyRe.test(txt)) s += (zMode === 'shiny' ? 20000 : 12000);
          if (wantedMonZ && wantedMonZ.length >= 3 && txt.includes(wantedMonZ)) s += 4500;
          if (reqTypesZ.some((t) => txt.includes(t))) s += 2800;
          const isRisk = riskZRe.test(txt);
          const isSafe = safeZRe.test(txt);
          const isFast = fastZRe.test(txt);
          const isFarm = farmZRe.test(txt);
          if (zMode === 'safe' || (zMode === 'smart' && strugglingZ)) {
            if (isSafe) s += 3200;
            if (isRisk) s -= 4500;
          } else if (zMode === 'risky') {
            if (isRisk) s += 3200;
            if (isFarm) s += 1600;
          } else if (zMode === 'fast' || (zMode === 'smart' && isSrZ)) {
            if (isFast) s += 2600;
            if (/stardust|gold|coin|chest|great\s*ball/i.test(txt)) s += 900;
            if (isRisk) s -= 2400;
          } else {
            // 'farm' or normal 'smart'
            if (/stardust|\bdust\b/i.test(txt)) s += 3200;
            if (isFarm) s += 2200;
            if (isFast) s += 1100;
            if (isRisk && !curseAllowed()) s -= 2200;
          }
          return s;
        };
        const zIdx = pickBest(cards, zoneScore);
        const zCard = cards[zIdx];
        if (zCard) {
          const nm = (zCard.querySelector('.bd h3, h3')?.textContent || (zCard.textContent || '').trim().split(/\n/)[0] || `Zone #${zIdx + 1}`).trim().slice(0, 26);
          const isSh = shinyRe.test(zCard.textContent || '');
          state.notifyDecision?.({ cat: 'Next Zone', title: nm || `Zone #${zIdx + 1}`, sub: isSh ? '✨ Shiny Priority' : `Mode: ${zMode}`, el: zCard, fallback: isSh ? '✨' : '🗺️', accent: isSh ? '#ffd23f' : '#58a6ff' });
          zCard.click();
          log(`Zone choice (${zMode}${isSh ? ' · Shiny' : ''}): picked #${zIdx + 1}${nm ? ' ' + nm : ''}`);
        }
        return;
      }

      // ---- Ditto Choice (user-configurable cfg.dittoMode: smart | plan | rarity | damage | econ | survival | skip | manual) ----
      if (isDitto && cards.length) {
        const dMode = cfg.dittoMode || 'smart';
        if (dMode === 'manual') {
          state.modalOurs = false; // Do not auto-close — let user choose!
          log('Ditto: manual mode (waiting for your pick)');
          return;
        }
        if (dMode === 'skip') {
          state.modalStep = 1;
          state.modalSeen = now - 4000;
          log('Ditto: skipped (mode = skip)');
          return;
        }
        const rarInfo = (el) => {
          const rTxt = (el.querySelector('.top .rar')?.textContent || el.querySelector('.top')?.textContent || '').toLowerCase();
          if (/mythic|mítico|神话|神話/i.test(rTxt)) return { pts: 13500, lbl: 'Mythic' };
          if (/legendary|legendario|传说|傳說/i.test(rTxt)) return { pts: 11000, lbl: 'Legendary' };
          if (/epic|épico|史诗|史詩/i.test(rTxt)) return { pts: 8500, lbl: 'Epic' };
          if (/special|especial|特殊/i.test(rTxt)) return { pts: 7250, lbl: 'Special' };
          if (/rare|raro|稀有/i.test(rTxt)) return { pts: 6000, lbl: 'Rare' };
          if (/uncommon|poco común|少见/i.test(rTxt)) return { pts: 3500, lbl: 'Uncommon' };
          const mRC = (el.style.getPropertyValue('--rc') || '').match(/--r(\d)/);
          if (mRC) {
            const lv = +mRC[1];
            const map = [{ pts: 1000, lbl: 'Common' }, { pts: 3500, lbl: 'Uncommon' }, { pts: 6000, lbl: 'Rare' }, { pts: 8500, lbl: 'Epic' }, { pts: 11000, lbl: 'Legendary' }, { pts: 13500, lbl: 'Mythic' }];
            return map[lv] || { pts: 1000, lbl: 'Common' };
          }
          return { pts: 1000, lbl: 'Common' };
        };
        const isLateD = !!(run && ((run.stage || 1) >= 3 || run.sanctuary || isEndless(run)));
        const strugglingD = !!(cfg.adaptiveTempo && state.runTempo?.tier === 'struggling');
        const dittoEval = (c) => {
          const txt = (c.textContent || '').toLowerCase();
          const ri = rarInfo(c);
          // Heavily penalize non-stackable / unique / capped items so Ditto never wastes a duplication!
          const nonStackable = /\b(?:unique|does\s+not\s+stack|doesn'?t\s+stack|no\s+stack|max\s*stack|already\s*maxed|capped)\b|不叠加|不可叠加|上限/i.test(txt);
          if (nonStackable) return { sc: -50000, tag: 'Non-stackable' };
          // Read current stack count for gentle diminishing returns on high stacks (x4+)
          const stackM = /(?:^|[\s(])(?:x|×)\s*(\d+)(?:\s*\/\s*(\d+))?\b/i.exec(txt);
          const curStack = stackM ? +stackM[1] : 1;
          const maxStack = stackM && stackM[2] ? +stackM[2] : 0;
          if (maxStack > 0 && curStack >= maxStack) return { sc: -50000, tag: 'Maxed' };
          const stackPen = curStack >= 4 ? (curStack - 3) * 450 : 0;

          const isPlan = cfg.usePlan && (c.classList.contains('bp-on') || !!c.querySelector('.bp-badge:not(.fav), .fh-line.planned') || matchesScannedBuildPlan(c));
          const isMaxRevive = /max\s*revive|revivir\s*m[aá]x|活力块/i.test(txt);
          const isPrio = prioTextMatch(txt);
          const isCurse = !curseAllowed() && /difficulty|curse|elite\s*spawn|enemy\s*amount|dificultad|maldición|难度|诅咒/i.test(txt);
          const gBon = goalBonus([], txt, null, run);
          const isDmg = /damage|attack\s*speed|crit|projectile|area|pierce|special|physical|sp\.?\s*atk|cooldown|daño|伤害|暴击|攻速/i.test(txt);
          const isEcon = /\bgold\b|coin|\bxp\b|\bexp\b|\bluck\b|pickup|magnet|stardust|oro|suerte|金币|经验|幸运/i.test(txt);
          const isSurv = isMaxRevive || /max\s*hp|armor|regen|lifesteal|shield|overheal|evasion|heal|revive|vida|armadura|血量|护甲|恢复/i.test(txt);
          const cursePen = isCurse ? -15000 : 0;
          const reviveBoost = (cfg.startMaxRevive && isMaxRevive) ? 26000 : 0;

          if (dMode === 'rarity') return { sc: ri.pts * 10 + (isPlan ? 800 : 0) + (isPrio ? 400 : 0) - stackPen + cursePen, tag: ri.lbl };
          if (dMode === 'plan') return { sc: (isPlan ? 50000 : 0) + ri.pts * 2 + (isPrio ? 3000 : 0) + gBon - stackPen + cursePen, tag: isPlan ? `${ri.lbl} · Plan` : ri.lbl };
          if (dMode === 'damage') return { sc: (isDmg ? 16000 : 0) + ri.pts + (isPlan ? 6000 : 0) - stackPen + cursePen, tag: isDmg ? `${ri.lbl} · DPS` : ri.lbl };
          if (dMode === 'econ') return { sc: (isEcon ? 16000 : 0) + ri.pts + (isPlan ? 6000 : 0) - stackPen + cursePen, tag: isEcon ? `${ri.lbl} · Econ` : ri.lbl };
          if (dMode === 'survival') return { sc: (isSurv ? 16000 : 0) + reviveBoost + ri.pts + (isPlan ? 6000 : 0) - stackPen + cursePen, tag: isMaxRevive ? 'Max Revive · Surv' : (isSurv ? `${ri.lbl} · Surv` : ri.lbl) };

          // 'smart': Max Revive (when startMaxRevive ON) > Rarity + Build Plan (scaled by cfg.planWeight) + Priority + Stage-aware Synergy - high-stack diminishing returns
          const planPts = isPlan ? planRarityBonus(2500, 20000, false) : 0;
          const prioPts = isPrio ? 4500 : 0;
          const rolePts = isLateD
            ? ((isDmg ? 2200 : 0) + (isSurv ? 1400 : 0) + (isEcon ? 250 : 0))
            : ((isEcon ? 1400 : 0) + (isDmg ? 900 : 0) + (isSurv ? (strugglingD ? 1100 : 300) : 0));
          const sc = ri.pts + reviveBoost + planPts + prioPts + gBon + rolePts - stackPen + cursePen;
          const tag = reviveBoost > 0
            ? 'Max Revive'
            : [ri.lbl, isPlan ? 'Plan' : isPrio ? 'Prio' : (isLateD && isDmg ? 'DPS' : isEcon ? 'Econ' : null)].filter(Boolean).join(' · ');
          return { sc, tag };
        };
        let bestIdx = 0, bestEval = { sc: -Infinity, tag: dMode };
        cards.forEach((c, i) => {
          const ev = dittoEval(c);
          if (ev.sc > bestEval.sc) { bestEval = ev; bestIdx = i; }
        });
        const bestD = cards[bestIdx];
        if (bestD && bestEval.sc > -20000) {
          const nm = (bestD.querySelector('.bd h3, h3')?.textContent || '').trim().slice(0, 26);
          state.notifyDecision?.({ cat: 'Ditto', title: nm || 'Copied Item', sub: `${bestEval.tag} (${dMode})`, el: bestD, fallback: '🔮', accent: '#d2a8ff' });
          bestD.click();
          log(`Ditto (${dMode}): copied ${nm || 'best item'} [${bestEval.tag}]`);
        } else {
          state.modalStep = 1;
          state.modalSeen = now - 4000;
          log('Ditto: no stackable item to copy, leaving');
        }
        return;
      }

      // ---- Psyduck NPC (1 = Calm down, 2 = Heal, 3 = Leave; user-configurable cfg.psyduckMode: auto | calm | heal | skip | manual) ----
      if (isPsyduck) {
        const pMode = cfg.psyduckMode || 'auto';
        if (pMode === 'manual') {
          state.modalOurs = false;
          log('Psyduck: manual mode (waiting for your pick)');
          return;
        }
        const psyOpts = cards.length ? cards : [...m.querySelectorAll('button, .btn, .card')].filter((c) => visible(c) && !c.disabled);
        const hpNowP = run?.player ? (run.player.hp / Math.max(1, run.player.maxHp)) : 1;
        const wantAct = pMode === 'skip' ? 'leave'
          : pMode === 'calm' ? 'calm'
          : pMode === 'heal' ? 'heal'
          : ((hpNowP < 0.75 || (cfg.goalMode === 'heal' && hpNowP < 0.95)) ? 'heal' : 'calm');
        const calmRe = /calm\s*down|calm|soothe|relax|calmar|tranquil|安抚|冷静/i;
        const healRe = /\bheal\b|recover|restore|curar|sanar|治疗|回复|恢复/i;
        const leaveRe = /\bleave\b|walk\s*away|ignore|later|cancel|close|salir|irse|离开|取消/i;
        let pickIdx = -1;
        if (wantAct === 'calm') pickIdx = psyOpts.findIndex((c) => calmRe.test(c.textContent || ''));
        else if (wantAct === 'heal') pickIdx = psyOpts.findIndex((c) => healRe.test(c.textContent || ''));
        else pickIdx = psyOpts.findIndex((c) => leaveRe.test(c.textContent || ''));
        if (pickIdx < 0) pickIdx = wantAct === 'calm' ? 0 : (wantAct === 'heal' ? Math.min(1, psyOpts.length - 1) : psyOpts.length - 1);
        const psyOrder = [pickIdx, ...psyOpts.map((_, i) => i).filter((i) => i !== pickIdx)];
        const finalPsyIdx = psyOpts.length ? pickWithNoOpFallback(m, psyOpts, psyOrder, 'calm_enc') : -1;
        const pickEl = finalPsyIdx >= 0 ? psyOpts[finalPsyIdx] : null;
        if (pickEl) {
          const nm = (pickEl.querySelector('.bd h3, h3')?.textContent || (pickEl.textContent || '').trim().split(/\n/)[0] || wantAct).trim().slice(0, 26);
          const lblMap = { calm: 'Calm down (#1)', heal: 'Heal (#2)', leave: 'Leave (#3)' };
          state.notifyDecision?.({ cat: 'Psyduck', title: nm || lblMap[wantAct], sub: `Mode: ${pMode} · ${lblMap[wantAct]}`, el: pickEl, fallback: '🦆', accent: wantAct === 'heal' ? '#52e074' : '#ffd23f' });
          pickEl.click();
          log(`Psyduck (${pMode}): ${lblMap[wantAct]}${nm ? ` — ${nm}` : ''}`);
        } else {
          log('Psyduck: no option button found, leaving');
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
        const nm = (cards[pickIdx].querySelector('.bd h3, h3')?.textContent || '').trim().slice(0, 26);
        state.notifyDecision?.({ cat: 'Fossil', title: nm || `Option #${pickIdx + 1}`, sub: `Aerodactyl (${fMode})`, el: cards[pickIdx], fallback: '🦴', accent: '#e3b341' });
        cards[pickIdx].click();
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
        const bestDjIdx = pickWithNoOpFallback(m, cards, dojoScore, 'dojo');
        const bestDj = cards[bestDjIdx];
        if (bestDj) {
          const nm = (bestDj.querySelector('.bd h3, h3')?.textContent || '').trim().slice(0, 26);
          state.notifyDecision?.({ cat: cn(ses?.kind || 'Choice'), title: nm || 'Best Option', sub: `Mode: ${djMode}`, el: bestDj, fallback: '⚡', accent: '#79c0ff' });
          bestDj.click();
          log(`${cn(ses?.kind || 'modal')} (${djMode}): picked ${nm || 'best option'}`);
        }
        return;
      }

      // Generic / Sanctuary card modal: pick Sanctuary choice or highest-scoring card (with N-no-op fallback)
      const sanctOrder = isSanctuaryChoice ? [sanctPick, ...sanctCards.map((_, i) => i).filter((i) => i !== sanctPick)] : null;
      const pickedIdx = isSanctuaryChoice
        ? pickWithNoOpFallback(m, sanctCards, sanctOrder, 'sanct')
        : pickWithNoOpFallback(m, cards, (c) => domCardScore(c, cfg.usePlan), 'generic');
      const card = isSanctuaryChoice ? sanctCards[pickedIdx] : cards[pickedIdx];
      if (card) {
        const nm = (card.querySelector('.bd h3, h3, b, strong')?.textContent || card.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 26);
        const detRar = detectOptionRarity(card);
        const rarLbl = detRar >= 6 ? 'Mythic' : detRar >= 5 ? 'Legendary' : detRar >= 4 ? 'Epic' : detRar >= 3.5 ? 'Special' : detRar >= 3 ? 'Rare' : detRar >= 2 ? 'Uncommon' : detRar >= 1 ? 'Common' : '';
        state.notifyDecision?.({
          cat: isSanctuaryChoice ? 'Sanctuary' : 'Choice',
          title: isSanctuaryChoice ? sanctPickLabel : (nm || 'Best Option'),
          sub: isSanctuaryChoice ? `Option #${sanctPick + 1}` : (rarLbl ? `${rarLbl} · Modal pick` : 'Modal pick'),
          el: card,
          fallback: isSanctuaryChoice ? '🏛' : '✨',
          accent: '#79c0ff',
        });
        if (sanctStartsOvertime) {
          state.overtimeStarted = true;
          state.overtimeStartAt = now;
          state.portalEscape = false;
          state.portalCamp = false;
          state.clearedAt = 0;
        }
        card.click();
        if (sanctStartsOvertime) setTimeout(confirmOvertimePrompt, 350);
        log(isSanctuaryChoice ? `Sanctuary: picked card #${sanctPick + 1} (${sanctPickLabel})` : `Modal: picked ${nm || 'best option'}`);
      }
      return;
    }
    // Still open after initial click -> retry via no-op fallback across BOTH .card and button/.opt choices (covers calm-down / random encounters!)
    if (state.modalStep >= 1 && age > 1100 && now - (state.noOpRetryAt || 0) > 550) {
      const retryCards = [...m.querySelectorAll('.cards .card, .card, button.opt, .opt, .pg-opt, button:not(.close)')]
        .filter((b) => visible(b) && !b.disabled && !/₽/.test(b.textContent || ''));
      if (retryCards.length > 1) {
        state.noOpRetryAt = now;
        const rIdx = pickWithNoOpFallback(m, retryCards, (c) => domCardScore(c, cfg.usePlan), 'retry');
        if (retryCards[rIdx]) { retryCards[rIdx].click(); return; }
      }
    }
    if (state.modalStep >= 1 && age > (ours ? 5000 : 12000) && age < 35000 && now - (state.exitTry || 0) > 2000) {
      state.modalStep = 2; state.exitTry = now;
      const exit = m.querySelector('.shop-exit') ||                    // Shop / Hypno "Done" button
        [...m.querySelectorAll('button.btn.ghost, button')].filter((b) => visible(b) && !/₽/.test(b.textContent || '') && /^(?:leave|walk\s*away|done|close|cancel|later|salir|cerrar|离开|取消)$/i.test((b.textContent || '').trim())).pop() ||
        [...m.querySelectorAll('button.btn.ghost')].filter((b) => visible(b) && !/₽/.test(b.textContent)).pop(); // "Leave / Not now"; skip buttons with ₽ (sell for gold)
      if (exit) { exit.click(); log('Closed modal'); }
    }
  }

  // Score an Overtime tier card by difficulty/hardness (lowest = softest, highest = hardest; left-to-right tie-breaker)
  function overtimeTierHardness(c, idx = 0) {
    const txt = (c?.textContent || '').toLowerCase();
    const cls = `${c?.className || ''} ${c?.style?.getPropertyValue?.('--rc') || ''}`.toLowerCase();
    let h = 0;
    const tierM = /\b(?:tier|level|lvl|lv|rank|grado|nivel|层|阶)\s*[:#]?\s*(\d+)\b/i.exec(txt);
    if (tierM) h += (+tierM[1]) * 1000;
    const symCnt = (txt.match(/[★⭐💀🔥]/g) || []).length;
    if (symCnt > 0) h += symCnt * 600;
    if (/\b(?:soft|mild|calm|gentle|easy|light|safe|low|chill|steady|suave|fácil|facil|leve|轻|柔和|简单)\b/i.test(txt)) h -= 1200;
    else if (/\b(?:hard|harsh|tough|fierce|heavy|high|intense|difícil|dificil|duro|困难|强|高)\b/i.test(txt)) h += 1200;
    if (/\b(?:brutal|extreme|nightmare|savage|hell|insane|chaos|cataclysm|deadly|extremo|brutal|pesadilla|噩梦|地狱|极限|狂暴)\b/i.test(txt)) h += 2400;
    let pctSum = 0;
    for (const mP of txt.matchAll(/\+\s*(\d{1,4})\s*%/g)) pctSum += Math.min(2000, +mP[1]);
    for (const mX of txt.matchAll(/(?:[x×]\s*(\d+(?:\.\d+)?)|(\d+(?:\.\d+)?)\s*[x×])\b/gi)) {
      const v = parseFloat(mX[1] || mX[2]);
      if (Number.isFinite(v) && v > 1 && v <= 50) pctSum += Math.round((v - 1) * 100);
    }
    h += Math.min(3000, pctSum * 3);
    const mR = /\b(?:--)?r([0-5])\b/.exec(cls);
    if (mR) h += (+mR[1]) * 250;
    return h + idx * 10;
  }
  function pickOvertimeTierIndex(cards, mode = cfg.overtimeTierMode || 'soft') {
    if (!cards?.length) return 0;
    const hardFirst = mode === 'hard';
    let bestIdx = 0;
    let bestH = overtimeTierHardness(cards[0], 0);
    for (let i = 1; i < cards.length; i++) {
      const h = overtimeTierHardness(cards[i], i);
      if (hardFirst ? (h > bestH) : (h < bestH)) { bestH = h; bestIdx = i; }
    }
    return bestIdx;
  }
  state.pickOvertimeTierIndex = pickOvertimeTierIndex;

  state.handleModal = handleModal;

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
    const stuckModal = run && run.state !== 'play' && run.state !== 'over' && !run.__pbDisposed && m && !state.isPauseModal?.(m) && !m.querySelector('.pz-end') && !m.classList.contains('sm-modal');
    if (!stuckModal) { state.wdModalSince = 0; return; }
    if (!state.wdModalSince) state.wdModalSince = now;
    else if (now - state.wdModalSince > cfg.watchMin * 60000) { state.wdModalSince = 0; restartRun(run, `modal stuck for ${cfg.watchMin} min`); }
  }

  // Harvest visible region tabs & unlocked map cards on the Map Select screen (shared by runMapSelectStep & Scan All Screens)
  function harvestVisibleMapsDOM(isVisFn, fallbackRegionKey = '') {
    const isVis = isVisFn || ((el) => {
      if (!el || el.isConnected === false || el.disabled || el.closest?.('#pb-bot, #pb-league')) return false;
      if (el.offsetParent !== null) return true;
      try { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).display !== 'none' && getComputedStyle(el).visibility !== 'hidden'; } catch { return false; }
    });
    const normMapId = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    // Guard: never harvest League Pokémon cards/buttons ("Filters", "Random", "Mew", "Moltres", ...) as maps!
    // Never trigger this guard when PokéBonk's native Choose Map container (.rg-regions / .rg-item) is visible.
    const hasNativeChooseMap = [...document.querySelectorAll('.rg-item, .rg-regions')].some((el) => isVis(el));
    if (!hasNativeChooseMap && typeof findLeagueCardsDOM === 'function' && findLeagueCardsDOM().length >= 6) return null;
    const isElActive = (el) => !!(el && (
      el.classList?.contains('on') || el.classList?.contains('active') || el.classList?.contains('selected') || el.classList?.contains('sel') || el.classList?.contains('current')
      || /\b(?:on|active|selected|sel|current|checked)\b/i.test(String(el.className || ''))
      || el.getAttribute?.('aria-selected') === 'true'
      || el.getAttribute?.('aria-pressed') === 'true'
      || el.dataset?.active === 'true'
    ));
    const isElLocked = (el) => {
      if (!el) return true;
      if (el.disabled || el.getAttribute?.('aria-disabled') === 'true') return true;
      if (/\block|\bsoon\b|\bmystery\b/i.test(String(el.className || '')) || el.dataset?.locked === 'true') return true;
      if ((el.innerText || el.textContent || '').includes('🔒')) return true;
      const lk = el.querySelector?.('.lock, .locked, [class*="lock" i]');
      if (lk && (/\block/i.test(String(lk.className || '')) || (lk.innerText || lk.textContent || '').includes('🔒'))) return true;
      return false;
    };
    const REGION_TAB_RE = /\b(?:gen\s*[1-9]|kanto|johto|hoenn|sinnoh|unova|kalos|alola|galar|hisui|paldea)\b|关都|城都|丰缘/i;
    const REGION_NAME_ALL_RE = /\b(?:kanto|johto|hoenn|sinnoh|unova|kalos|alola|galar|hisui|paldea)\b/gi;
    const canonRegionKey = (txt) => {
      const m = /\b(kanto|johto|hoenn|sinnoh|unova|kalos|alola|galar|hisui|paldea)\b/i.exec(txt || '');
      if (m) return m[1].toLowerCase();
      const gm = /\bgen\s*([1-9])\b/i.exec(txt || '');
      if (gm) return ({ '1': 'kanto', '2': 'johto', '3': 'hoenn', '4': 'sinnoh', '5': 'unova', '6': 'kalos', '7': 'alola', '8': 'galar', '9': 'paldea' }[gm[1]]) || `gen${gm[1]}`;
      return normMapId(txt);
    };

    // 1) Find map cards/pills: query PokéBonk's native .rg-item buttons directly (works identically on Desktop & Mobile!), then fallback to legacy cards / strip heuristic
    let maps = [...document.querySelectorAll('.rg-item, .rg-card, .map-card, .biome-card, [class*="region"] [class*="card"]')].filter((m) => isVis(m) && !isElLocked(m));
    if (!maps.length) {
      const onMapScreen = !!(document.querySelector('.rg-tier') || [...document.querySelectorAll('h1, h2, h3, div, span')].some((n) => isVis(n) && /^choose\s+map$|^elegir\s+mapa$|^选择地图$/i.test((n.innerText || n.textContent || '').trim())));
      if (onMapScreen) {
        const MAP_STRIP_DENY_RE = /^(?:choose\s+map|back|volver|classic|survival|normal|hard|nightmare|ranked|change|start!?|choose\s+glyphs?|leaderboard|bag|prepare\s+run|region|guardians?)$/i;
        const rawStrip = [...document.querySelectorAll('button, [role="button"], [role="tab"], .rg-map, .rg-pill, .map-pill, .biome-pill, [class*="map" i], [class*="biome" i]')].filter((el) => {
          if (!isVis(el) || isElLocked(el) || el.closest?.('#pb-bot, #pb-league')) return false;
          if (el.classList?.contains('rg-tier') || el.classList?.contains('mh-pill')) return false;
          const txt = (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim();
          if (!txt || txt.length < 3 || txt.length > 48 || MAP_STRIP_DENY_RE.test(txt) || REGION_TAB_RE.test(txt)) return false;
          try {
            const r = el.getBoundingClientRect();
            const maxTop = Math.max(360, (typeof innerHeight === 'number' ? innerHeight : 720) * 0.68);
            if (r.top < 16 || r.top > maxTop || r.height < 18 || r.height > 140 || r.width < 48 || r.width > 380) return false;
          } catch { return false; }
          return true;
        });
        // Group by horizontal row (top Y within 20px) and pick the widest row of map pills (excluding nested children)
        const dedup = rawStrip.filter((el) => !rawStrip.some((other) => other !== el && other.contains?.(el)));
        const rows = [];
        for (const el of dedup) {
          let y = 0; try { y = el.getBoundingClientRect().top; } catch {}
          let row = rows.find((rw) => Math.abs(rw.y - y) <= 20);
          if (!row) { row = { y, els: [] }; rows.push(row); }
          row.els.push(el);
        }
        rows.sort((a, b) => b.els.length - a.els.length);
        if (rows[0]?.els.length >= 2 || (rows[0]?.els.length >= 1 && document.querySelector('.rg-tier'))) maps = rows[0].els;
      }
    }
    if (!maps.length) return null;

    // 2) Detect Region selector pills: query PokéBonk's native button.rg-realm tabs directly first (works identically on Desktop & Mobile!)
    const mapTopY = Math.min(...maps.map((m) => { try { return m.getBoundingClientRect().top; } catch { return 9999; } }));
    const seenRegKeys = new Set();
    const regionTabs = [];
    const allRegionTabs = [];
    const isVisRegion = (el) => {
      if (!el || el.isConnected === false) return false;
      if (el.offsetParent !== null) return true;
      try { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).display !== 'none' && getComputedStyle(el).visibility !== 'hidden'; } catch { return false; }
    }; // Include disabled/locked & position:fixed mobile region pills!
    const nativeRealms = [...document.querySelectorAll('.rg-realm')].filter((el) => isVisRegion(el) && !el.closest?.('#pb-bot, #pb-league'));
    for (const el of nativeRealms) {
      const lockedReg = isElLocked(el);
      const bTxt = (el.querySelector?.('.rg-rn b, b')?.textContent || '').replace(/\s+/g, ' ').trim();
      const txt = (bTxt || el.textContent || el.innerText || '').replace(/\s+/g, ' ').trim();
      const rk = canonRegionKey(txt);
      if (!rk || seenRegKeys.has(rk)) continue;
      seenRegKeys.add(rk);
      const entry = { el, key: rk, label: txt, active: !lockedReg && isElActive(el), locked: lockedReg };
      allRegionTabs.push(entry);
      if (!lockedReg) regionTabs.push(entry);
    }
    const tabCands = nativeRealms.length ? [] : [...document.querySelectorAll('button, [role="tab"], [role="button"], .rg-gen, .rg-tab, .gen-tab, .region-tab, [class*="gen" i], [class*="region" i], a, div')];
    for (const rawEl of tabCands) {
      if (!isVisRegion(rawEl) || rawEl.closest?.('#pb-bot, #pb-league, .rg-card, .map-card, .biome-card')) continue;
      if (maps.includes(rawEl) || rawEl.classList?.contains('rg-tier') || rawEl.classList?.contains('mh-pill')) continue;
      const el = rawEl.closest?.('button, [role="tab"], [role="button"]') || rawEl;
      if (!isVisRegion(el) || el.closest?.('#pb-bot, #pb-league')) continue;
      const lockedReg = isElLocked(el);
      const txt = (el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim();
      if (!txt || txt.length > 48 || !REGION_TAB_RE.test(txt)) continue;
      // Never match an outer tab-bar container that holds multiple regions (e.g. "GEN 1 Kanto GEN 2 Johto GEN 3 Hoenn")
      const regHits = [...new Set((txt.match(REGION_NAME_ALL_RE) || []).map((x) => x.toLowerCase()))];
      if (regHits.length > 1) continue;
      const genHits = [...new Set((txt.match(/\bgen\s*[1-9]\b/gi) || []).map((x) => x.toLowerCase()))];
      if (genHits.length > 1) continue;
      try {
        const r = el.getBoundingClientRect();
        if (r.height < 16 || r.height > 96 || r.width < 36 || r.width > 320) continue;
        if (Number.isFinite(mapTopY) && mapTopY < 9000 && r.top > mapTopY - 2) continue;
      } catch {}
      const rk = canonRegionKey(txt);
      if (!rk || seenRegKeys.has(rk)) continue;
      seenRegKeys.add(rk);
      const entry = { el, key: rk, label: txt, active: !lockedReg && isElActive(el), locked: lockedReg };
      allRegionTabs.push(entry);
      if (!lockedReg) regionTabs.push(entry);
    }
    const activeRegion = regionTabs.find((t) => t.active) || (fallbackRegionKey ? { key: fallbackRegionKey, label: fallbackRegionKey, active: true } : null);
    const MAP_BADGE_SKIP_RE = /^(?:new|locked|unlocked|ranked|filters?|random|search|all|in\s+my\s+league|shiny|wardrobe|gen\s*\d+|kanto|johto|hoenn|sinnoh|unova|kalos|alola|galar|hisui|paldea|normal|hard|nightmare|classic|best|cleared|\d+%|\d+\/\d+|★+|stage\s*\d+)$/i;
    const getMapLabel = (m) => {
      const h = m.querySelector('.rg-tx b, b, h1, h2, h3, h4, .name, .title, [class*="name" i], [class*="title" i]');
      const hTxt = (h?.textContent || h?.innerText || '').replace(/\s+/g, ' ').trim();
      const lines = (m.textContent || m.innerText || '').split(/\n/).map((s) => s.replace(/\s+/g, ' ').trim()).filter((s) => s && !MAP_BADGE_SKIP_RE.test(s));
      const raw = (hTxt && !MAP_BADGE_SKIP_RE.test(hTxt) ? hTxt : (lines[0] || m.dataset?.name || m.dataset?.id || '')).replace(/\s+/g, ' ').trim();
      return raw.replace(/^(?:stage|zone|map)\s*\d+\s*[:·-]?\s*/i, '').trim();
    };
    const mapList = maps.map((el) => {
      const nm = getMapLabel(el);
      const fullK = normMapId(`${nm} ${el.innerText || el.textContent || ''} ${el.dataset?.id || ''} ${el.dataset?.name || ''} ${el.dataset?.map || ''} ${el.dataset?.biome || ''} ${el.dataset?.region || ''}`);
      return { el, name: nm, key: normMapId(nm || el.dataset?.id || ''), fullK };
    }).filter((x) => x.name && x.key);
    if (mapList.length) {
      const names = mapList.map((x) => x.name);
      if (!Array.isArray(state.discoveredMaps)) state.discoveredMaps = [];
      const haveDisc = new Set(state.discoveredMaps.map(normMapId));
      for (const nm of names) { const k = normMapId(nm); if (k && !haveDisc.has(k)) { haveDisc.add(k); state.discoveredMaps.push(nm); } }
      if (!state.mapRegions || typeof state.mapRegions !== 'object') state.mapRegions = {};
      if (activeRegion) {
        for (const x of mapList) state.mapRegions[x.key] = activeRegion.key;
      }
      try { state.registerDiscoveredMaps?.(names, activeRegion?.key || '', allRegionTabs); } catch {}
    }
    // 3) Read active map's Time Attack best time, grade (Bronze/Silver/Gold/Champion), and target thresholds from Prepare Run panel
    const parseClockSec = (s) => {
      const m = /^(\d{1,2}):(\d{2})(?:\.(\d+))?$/.exec(String(s || '').trim());
      if (!m) return null;
      return (+m[1]) * 60 + (+m[2]) + (m[3] ? Number(`0.${m[3]}`) : 0);
    };
    const GRADE_ORDER = ['none', 'bronze', 'silver', 'gold', 'champion'];
    let timeAttack = null;
    try {
      const sideEl = document.querySelector('.rg-side-body, .rg-side');
      const bodyTxt = String(sideEl ? (sideEl.innerText || sideEl.textContent || '') : (document.body?.innerText || ''));
      const taIdx = bodyTxt.search(/time\s+attack|contrarreloj|计时赛/i);
      if (taIdx >= 0) {
        const slice = bodyTxt.slice(taIdx, taIdx + 520);
        const diffM = /time\s+attack\s*[·•\-:]?\s*(normal|hard|nightmare)/i.exec(slice);
        const bestM = /\bbest\s+(\d{1,2}:\d{2}(?:\.\d+)?)/i.exec(slice);
        const bestTimeText = bestM ? bestM[1] : '';
        const bestTimeSec = bestTimeText ? parseClockSec(bestTimeText) : null;
        // Parse exact thresholds: Bronze ("any win"), Silver ("less than 25:12"), Gold ("less than 18:54"), Champion ("less than 14:11")
        const thresholds = {};
        if (/\bbronze\b[\s\S]{0,24}\bany\s+win\b/i.test(slice)) thresholds.bronze = 'any win';
        for (const g of ['silver', 'gold', 'champion']) {
          const gm = new RegExp(`\\b${g}\\b[\\s\\S]{0,32}?(\\d{1,2}:\\d{2}(?:\\.\\d+)?)`, 'i').exec(slice);
          if (gm) thresholds[g] = gm[1];
        }
        let grade = 'none';
        if (bestTimeSec != null) {
          grade = 'bronze'; // Bronze is "any win" — any recorded best time earns at least Bronze!
          for (const g of ['silver', 'gold', 'champion']) {
            if (!thresholds[g]) continue;
            const thr = parseClockSec(thresholds[g]);
            if (thr != null && bestTimeSec <= thr && GRADE_ORDER.indexOf(g) > GRADE_ORDER.indexOf(grade)) grade = g;
          }
        }
        // Compute the next target grade & time needed ("what we need")
        const nextIdx = GRADE_ORDER.indexOf(grade) + 1;
        const nextGrade = nextIdx < GRADE_ORDER.length ? GRADE_ORDER[nextIdx] : '';
        const nextNeed = nextGrade ? (thresholds[nextGrade] || (nextGrade === 'bronze' ? 'any win' : '')) : '';
        const activeM = mapList.find((x) => isElActive(x.el)) || null;
        const rgH1 = (document.querySelector('.rg-name h1, .rg-side-head span')?.textContent || '').replace(/\s+/g, ' ').trim();
        const regTitleM = /\b(?:region|regi[óo]n)\s*\n([^\n]{3,36})/i.exec(bodyTxt);
        const mapName = rgH1 || activeM?.name || (regTitleM ? regTitleM[1].trim() : '');
        const activeTierEl = [...document.querySelectorAll('.rg-tier.on')].find((el) => isVis(el));
        const activeTierTxt = String(activeTierEl?.textContent || '').toLowerCase();
        const activeTierDiff = /nightmare|pesadilla|噩梦/.test(activeTierTxt) ? 'nightmare' : /hard|dif[íi]cil|困难/.test(activeTierTxt) ? 'hard' : /normal|普通/.test(activeTierTxt) ? 'normal' : '';
        const diff = (diffM ? diffM[1].toLowerCase() : '') || activeTierDiff || (state.actualRunDiff || 'normal');
        // Also harvest UNOWN GLYPHS / Danger / Master Rank status from Prepare Run sidebar
        let unown = null;
        const uIdx = bodyTxt.search(/unown\s+glyphs?/i);
        if (uIdx >= 0) {
          const uSlice = bodyTxt.slice(uIdx, uIdx + 360);
          const hasGlyphs = !/no\s+glyphs/i.test(uSlice);
          const needM = /win\s+at\s+danger\s+(\d+)\s+for\s+(?:its\s+)?(master\s+rank\s+[IVX\d]+)/i.exec(uSlice);
          const curDangerM = hasGlyphs ? /\bdanger\s+(\d+)/i.exec(uSlice.replace(/win\s+at\s+danger\s+\d+/i, '')) : null;
          const curRankM = /\b(master\s+rank\s+[IVX\d]+)/i.exec(uSlice.replace(/for\s+(?:its\s+)?master\s+rank\s+[IVX\d]+/i, ''));
          unown = {
            hasGlyphs,
            danger: curDangerM ? Number(curDangerM[1]) : 0,
            masterRank: curRankM ? curRankM[1].trim() : '',
            masterRankNeed: needM ? { danger: Number(needM[1]), rank: needM[2].trim() } : null,
          };
        }
        if (mapName) {
          timeAttack = { mapName, region: activeRegion?.key || '', diff, bestTimeText, bestTimeSec, grade, thresholds, nextGrade, nextNeed, unown };
          try { state.registerMapTimeAttack?.(timeAttack); } catch {}
        }
      }
    } catch {}
    return { maps, mapList, regionTabs, allRegionTabs, activeRegion, timeAttack, isElActive, normMapId, REGION_TAB_RE, canonRegionKey };
  }
  state.harvestVisibleMaps = (fallbackRegionKey = '') => harvestVisibleMapsDOM(null, fallbackRegionKey);

  // Region-aware Map Select step: detects top region tabs (Gen 1 Kanto, Gen 2 Johto, Gen 3 Hoenn, ...),
  // remembers which region owns each discovered map, switches tabs when needed, and picks the target map.
  function runMapSelectStep(plan, now, isVisFn) {
    const h = harvestVisibleMapsDOM(isVisFn);
    if (!h) return false;
    const { mapList, regionTabs, activeRegion, timeAttack, isElActive, normMapId, REGION_TAB_RE, canonRegionKey } = h;
    const cleanMapKey = (s) => normMapId(String(s || '').replace(/^\s*the\s+/i, ''));
    // Live Speedrun verification on Prepare Run: harvestVisibleMapsDOM just read the REAL TIME ATTACK medal from the DOM.
    // Recompute Speedrun Auto-Run right here BEFORE clicking Start! so we NEVER rerun an already-completed map/difficulty!
    if (cfg.autoPlan === 'speedrun' && timeAttack && state.recomputeAutoPlan) {
      const prevM = cleanMapKey(plan?.map || '');
      const prevD = String(plan?.diff || '').toLowerCase();
      try { state.recomputeAutoPlan(); } catch {}
      const nextP = state.autoPlanTarget;
      const nextM = cleanMapKey(nextP?.map || '');
      const nextD = String(nextP?.diff || '').toLowerCase();
      if (!cfg.autoPlan || nextM !== prevM || nextD !== prevD) {
        state.autoPickedMap = null;
        state.autoPickedMapMissing = '';
        state.mapProbeTried = null;
        log(`⚡ Speedrun live check: ${timeAttack.mapName} [${timeAttack.diff || '?'}] is ${timeAttack.grade || 'checked'} → switching to ${nextP?.map || 'done'}${nextP?.diff ? ` [${nextP.diff}]` : ''}`);
        return true; // Re-run flow with the updated target map/difficulty before clicking Start!
      }
    }
    const activeMap = mapList.find((x) => isElActive(x.el));
    if (activeMap) state.actualRunMap = activeMap.name;
    const mode = cfg.runMapMode || 'auto';
    const challengeMap = plan?.map || cfg.leagueTarget?.map || '';
    const wantMap = mode === 'specific' ? (cfg.runMapName || '') : (mode === 'auto' ? challengeMap : '');
    // If Auto-Run target map changed since our last pick, clear stale state.autoPickedMap so we actually switch to the new map!
    if (state.autoPickedMap && wantMap && cleanMapKey(state.autoPickedMap) !== cleanMapKey(wantMap) && !state.autoPickedMapMissing) {
      state.autoPickedMap = null;
      state.mapProbeTried = null;
    }
    if (state.autoPickedMap) return false;

    const matchMapByName = (wantName) => {
      const wantK = cleanMapKey(wantName);
      if (!wantK) return null;
      return mapList.find((x) => cleanMapKey(x.name) === wantK || x.key === wantK)
        || mapList.find((x) => x.key.length >= 4 && (x.key.includes(wantK) || wantK.includes(x.key)))
        || mapList.find((x) => x.fullK.includes(wantK))
        || null;
    };
    const clickRegionTab = (tab, reason) => {
      if (!tab || !tab.el) return false;
      tab.el.click();
      state.autoStartAt = now; // Brief pause so the region's map cards mount before selecting
      log(`Auto-Run: switched region tab → ${tab.label}${reason ? ` (${reason})` : ''}`);
      return true;
    };
    if (mode === 'keep') {
      state.autoPickedMap = activeMap?.name || 'keep';
      state.actualRunMap = activeMap?.name || '';
      return false;
    }

    // 3) Target-named map modes ('specific' or 'auto' with a challenge map): switch region tab if map lives in another region!
    let chosen = null;
    if (wantMap) {
      chosen = matchMapByName(wantMap);
      if (!chosen && regionTabs.length > 1) {
        if (!state.mapProbeTried) state.mapProbeTried = new Set();
        if (activeRegion) state.mapProbeTried.add(activeRegion.key);
        const wantK = cleanMapKey(wantMap);
        const knownReg = state.mapRegions?.[wantK] || (REGION_TAB_RE.test(wantMap) ? canonRegionKey(wantMap) : '');
        const directTab = knownReg ? regionTabs.find((t) => t.key === knownReg && !t.active && !state.mapProbeTried.has(t.key)) : null;
        if (directTab) {
          state.mapProbeTried.add(directTab.key);
          return clickRegionTab(directTab, `for ${wantMap}`);
        }
        const nextTab = regionTabs.find((t) => !t.active && !state.mapProbeTried.has(t.key));
        if (nextTab) {
          state.mapProbeTried.add(nextTab.key);
          return clickRegionTab(nextTab, `searching for ${wantMap}`);
        }
      }
      if (!chosen) state.autoPickedMapMissing = wantMap;
      else state.autoPickedMapMissing = '';
    } else if (mode === 'random' && mapList.length) {
      if (regionTabs.length > 1 && !state.autoPickTargetRegion) {
        const pickTab = regionTabs[Math.floor(Math.random() * regionTabs.length)];
        state.autoPickTargetRegion = pickTab.key;
        if (!pickTab.active) return clickRegionTab(pickTab, 'random');
      }
      const lastK = normMapId(state.lastPlayedMap || '');
      const pool = (mapList.length >= 2 && lastK) ? mapList.filter((x) => x.key !== lastK) : mapList;
      chosen = pool[Math.floor(Math.random() * pool.length)] || mapList[0];
    } else if (mode === 'cycle' && mapList.length) {
      if (regionTabs.length > 1) {
        const rIdx = Math.max(0, Math.floor(cfg.runMapRegionIdx || 0)) % regionTabs.length;
        const targetTab = regionTabs[rIdx];
        if (targetTab && !targetTab.active) return clickRegionTab(targetTab, 'cycle');
      }
      const idx = Math.max(0, Math.floor(cfg.runMapCycleIdx || 0)) % mapList.length;
      chosen = mapList[idx];
      const nextIdx = (idx + 1) % mapList.length;
      cfg.runMapCycleIdx = nextIdx;
      if (nextIdx === 0 && regionTabs.length > 1) {
        cfg.runMapRegionIdx = (Math.max(0, Math.floor(cfg.runMapRegionIdx || 0)) + 1) % regionTabs.length;
      }
      save();
    }

    state.mapProbeTried = null;
    state.autoPickTargetRegion = '';
    if (!chosen) {
      state.autoPickedMap = activeMap?.name || 'default';
      state.actualRunMap = activeMap?.name || '';
      return false;
    }
    state.autoPickedMap = chosen.name;
    state.actualRunMap = chosen.name;
    state.lastPlayedMap = chosen.name;
    if (isElActive(chosen.el)) return false;
    chosen.el.click();
    log(`Auto-Run: selected map ${chosen.name}${activeRegion ? ` [${activeRegion.label}]` : ''} (${mode})`);
    return true;
  }
  state.runMapSelectStep = runMapSelectStep;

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
      const runLaunching = now < (state.runStartingUntil || 0);
      const hudVisible = !!document.querySelector('.hud, .hud-top, #hud, .minimap, .pz-end')?.offsetParent;
      if (!run && !runLaunching && !hudVisible && wantMenuAuto && cfg.watchdog !== false && !state.scanningAll && !state.restartTimer) {
        if (state.checkMenuWatchdog?.(now)) return;
      } else if (state.menuStuck) {
        state.menuStuck.sig = '';
        state.menuStuck.since = 0;
      }
      if (!run && !runLaunching && !hudVisible && wantMenuAuto && !state.scanningAll && !state.restartTimer && now - (state.autoStartAt || 0) > 850) {
        if (state.enforceAutoRunLimit?.()) return;
        const isVis = (el) => !!el && el.offsetParent !== null && !el.disabled && !el.closest('#pb-bot, #pb-league');
        const clickMenuBack = (why) => {
          const back = [...document.querySelectorAll('button')].find((b) => isVis(b) && (/^(back|menu|main menu|close|exit|volver|menú|cerrar|返回|主菜单|关闭|✕|×)$/i.test((b.innerText || '').trim()) || /\bback\b|\bclose\b/.test(String(b.className || '').toLowerCase())));
          if (!back) return false;
          back.click();
          log(why);
          return true;
        };

        // Phase A (Step 1): Auto-Claim Achievements (ALWAYS Step 1 for Complete Build, and post-run when Auto-Claim is on)
        if (cfg.autoPlan && state.postRunClaimPending && (cfg.autoPlan === 'build' || cfg.autoClaimAch)) {
          if (state.runPreRunClaimAchievements) {
            if (state.preRunUpgradeBusy) return;
            state.preRunUpgradeBusy = true;
            state.runPreRunClaimAchievements(() => {
              state.postRunClaimPending = false;
              state.preRunUpgradeBusy = false;
              state.preRunDustChecked = false;
              state.autoPlanRecomputed = false;
              state.autoStartAt = performance.now();
            });
            return;
          }
          // Fallback if planner runner unavailable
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
              state.preRunDustChecked = false;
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

        // Phase B: Post-run Optional Lab Auto-Upgrader (Complete Build uses the dedicated Stardust-gated Build + Lab passes below)
        if (cfg.autoPlan && cfg.autoPlan !== 'build' && cfg.autoLab && !state.postRunClaimPending && state.postRunLabPending) {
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
            const chkLab = state.evalStardustForUpgrades?.();
            if (chkLab && !chkLab.canUpgradeLab) {
              state.postRunLabPending = false;
              log(`✨ Auto-Run: Stardust ${chkLab.dust.toLocaleString()} < Lab min (${chkLab.minLabCost.toLocaleString()}) — skipping Lab`);
            } else {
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
        }

        // Phase C (Complete Build Step 2): Read Main Screen Stardust after Auto-Claim -> skip Build/Lab upgrades if Stardust is too low!
        if (cfg.autoPlan === 'build' && !state.postRunClaimPending && !state.preRunDustChecked && (state.preRunBuildUpgradePending || state.preRunLabUpgradePending)) {
          if (state.preRunUpgradeBusy) return;
          state.preRunDustChecked = true;
          const chk = state.evalStardustForUpgrades?.();
          if (chk) {
            if (chk.skipAll) {
              state.preRunBuildUpgradePending = false;
              state.preRunLabUpgradePending = false;
              log(`✨ Complete Build: ${chk.reason} — skipping Build & Lab upgrades, jumping to match`);
            } else {
              if (!chk.canUpgradeBuild) state.preRunBuildUpgradePending = false;
              if (!chk.canUpgradeLab) state.preRunLabUpgradePending = false;
              log(`✨ Complete Build: ${chk.reason}`);
            }
          }
        }

        // Phase D (Complete Build Step 3): Open Builds -> upgrade affordable planned items in the target build
        if (cfg.autoPlan === 'build' && !state.postRunClaimPending && state.preRunBuildUpgradePending && state.runPreRunBuildUpgrades) {
          if (state.preRunUpgradeBusy) return;
          state.preRunUpgradeBusy = true;
          state.runPreRunBuildUpgrades(() => {
            state.preRunBuildUpgradePending = false;
            state.preRunUpgradeBusy = false;
            state.autoPlanRecomputed = false;
            // Re-check remaining Stardust on Main Menu before deciding whether Lab is still affordable
            const afterChk = state.evalStardustForUpgrades?.();
            if (afterChk && !afterChk.canUpgradeLab) {
              state.preRunLabUpgradePending = false;
              log(`✨ Remaining Stardust ${afterChk.dust.toLocaleString()} < Lab min (${afterChk.minLabCost.toLocaleString()}) — skipping Lab, jumping to match`);
            }
            state.autoStartAt = performance.now();
          });
          return;
        }

        // Phase E (Complete Build Step 4): Open Lab -> cycle all Lab tabs & buy affordable build-related upgrades
        if (cfg.autoPlan === 'build' && !state.postRunClaimPending && !state.preRunBuildUpgradePending && state.preRunLabUpgradePending && state.runPreRunLabBuildUpgrades) {
          if (state.preRunUpgradeBusy) return;
          state.preRunUpgradeBusy = true;
          state.runPreRunLabBuildUpgrades(() => {
            state.preRunLabUpgradePending = false;
            state.preRunUpgradeBusy = false;
            state.autoPlanRecomputed = false;
            state.autoStartAt = performance.now();
          });
          return;
        }

        if (cfg.autoPlan && !state.autoPlanRecomputed && state.recomputeAutoPlan) {
          state.autoPlanRecomputed = true;
          try { state.recomputeAutoPlan(); } catch {}
          if (!cfg.autoPlan && !cfg.autoRestart) return;
        }
        const plan = cfg.autoPlan ? state.autoPlanTarget : null;
        const keepPick = (cfg.runPickMode || 'auto') === 'keep' && !plan?.forceSelectStarter;
        const wantStarter = (!keepPick && plan?.partner && !/any\s*(unlocked\s*)?partner/i.test(plan.partner)) ? plan.partner : '';
        const wantStarterKey = wantStarter ? normId(wantStarter) : '';
        // Auto-Wanted step: mark target Pokémon via "Look for <name>" in League (always runs for capture-requiring runs & Complete Build teacher unlocks, or when Auto-Wanted is enabled)
        if ((cfg.autoPlan || state.preRunWantedForce) && (cfg.autoWanted || state.preRunWantedForce) && state.preRunWantedPending && state.markPokemonWanted) {
          if (state.preRunWantedBusy) return;
          const targetWanted = state.preRunWantedPending;
          state.preRunWantedBusy = true;
          const needPickStarterNext = !!(wantStarterKey && state.autoPickedStarter !== wantStarterKey && state.selectPokemonInLeague);
          state.markPokemonWanted(targetWanted, normId(targetWanted), () => {
            state.preRunWantedPending = null;
            state.preRunWantedForce = false;
            state.preRunWantedBusy = false;
            state.autoStartAt = performance.now();
          }, !needPickStarterNext);              // Stay on League screen if we're selecting the starter right after!
          return;
        }
        // Open The League the exact same way League Scan does, select the planner's Pokémon, then continue into Classic
        if (cfg.autoPlan && !keepPick && wantStarterKey && state.autoPickedStarter !== wantStarterKey && state.selectPokemonInLeague) {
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
          // 3) Region (Gen 1 Kanto / Gen 2 Johto / Gen 3 Hoenn / ...) + Map selection:
          //    Switches region tabs when needed, merges discovered maps across all regions, and respects cfg.runMapMode (auto | random | cycle | specific | keep).
          { action: () => runMapSelectStep(plan, now, isVis) },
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
            if (cfg.autoPlan === 'speedrun' && plan?.diff) {
              // Speedrun Auto-Run computes the exact next difficulty per map (respecting cfg.speedrunDiff: auto -> Normal -> Hard -> Nightmare)
              pick = findTier(plan.diff);
            } else if (rd === 'normal' || rd === 'hard' || rd === 'nightmare') {
              // User explicitly set a target difficulty for Auto-Run
              pick = findTier(rd);
            } else {
              // 'highest' or 'current': honor challenge-required difficulty first if any
              if (plan?.diff) pick = findTier(plan.diff);
              if (pick < 0 && rd === 'highest') {
                for (let k = 0; k < tiers.length; k++) if (!tiers[k].classList.contains('locked')) pick = k;
              }
            }
            const activeTier = tiers.find((t) => t.classList.contains('on'));
            const tierNameOf = (el, idx) => {
              const txt = String(el?.textContent || '').toLowerCase();
              if (/nightmare|pesadilla|噩梦/.test(txt)) return 'nightmare';
              if (/hard|dif[íi]cil|困难/.test(txt)) return 'hard';
              if (/normal|普通/.test(txt)) return 'normal';
              return idx === 2 ? 'nightmare' : idx === 1 ? 'hard' : 'normal';
            };
            if (activeTier) state.actualRunDiff = tierNameOf(activeTier, tiers.indexOf(activeTier));
            if (pick < 0 || tiers[pick].classList.contains('on')) return false;
            const lbl = (tiers[pick].textContent || '').trim().split(/\s+/)[0] || ('Tier ' + pick);
            state.actualRunDiff = tierNameOf(tiers[pick], pick);
            tiers[pick].click();
            log('Auto-start: difficulty ' + lbl);
            return true;
          } },
          // 4c) Select Classic vs Survival (Endless) mode on Choose Map (.rg-mode)
          { action: () => {
            const wantEndless = cfg.runGameMode === 'endless' || cfg.autoPlan === 'endless';
            const modeBtns = [...document.querySelectorAll('button.rg-mode')].filter(isVis);
            if (modeBtns.length < 2) return false;
            const targetBtn = wantEndless
              ? modeBtns.find((b) => b.classList.contains('endless'))
              : modeBtns.find((b) => !b.classList.contains('endless'));
            if (!targetBtn || targetBtn.classList.contains('on')) return false;
            targetBtn.click();
            log(`Auto-start: mode ${wantEndless ? 'Survival (Endless)' : 'Classic'}`);
            return true;
          } },
          // 5) Select Suggested Starter Pokémon (when Auto-Run is active and starter selector is open)
          { action: () => {
            if (keepPick || !plan?.partner || /any\s*(unlocked\s*)?partner/i.test(plan.partner)) return false;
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
          { action: () => {                              // 7) Start run (set 8s launch grace so Step 8 / Watchdog NEVER clicks HUD Menu/Pause during 3D load!)
            const el = [...document.querySelectorAll('button.btn.big.red')].find((b) => isVis(b) && /出发|empezar|start|launch|begin|go/i.test((b.innerText || '').replace(/\n/g, '')));
            if (!el) return false;
            el.click();
            state.runStartingUntil = now + 8000;
            state.autoStartAt = now + 3000;
            log('Auto-start: ' + (el.innerText || '').replace(/\n/g, ' ').slice(0, 14));
            return true;
          } },
          // 8) If Auto-Run was started from a submenu (The League / Achievements) with no Play/Start button visible, click Back/Close to return to main menu
          { action: () => {
            if (!cfg.autoPlan || now < (state.runStartingUntil || 0)) return false;
            if (document.querySelector('button.mm-item.play, .mh-pill, .rg-tier, button.ls-go, button.btn.big.red, .sm-modal, .season-modal, .loading, .hud, .hud-top, #hud, .minimap, .pz-end')) return false;
            if (cfg.autoPlan === 'stardust' || cfg.autoPlan === 'build') {
              const claims = findClaimableAchButtons();
              if (claims.length) { claims[0].click(); log('Auto-Run: claimed achievement dust'); return true; }
            }
            const back = [...document.querySelectorAll('button')].find((b) => {
              if (!isVis(b) || b.closest('.hud, .hud-top, #hud')) return false;
              const txt = (b.innerText || '').trim();
              const cls = String(b.className || '').toLowerCase();
              if (/pause|pausa|暂停/i.test(txt) || /\bpause\b|\bhud\b/.test(cls)) return false;
              return /^(back|menu|main menu|close|exit|volver|menú|cerrar|返回|主菜单|关闭|✕|×)$/i.test(txt) || /\bback\b|\bclose\b/.test(cls);
            });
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
      if (!run && !runLaunching && wantMenuAuto && now - (state.autoStartAt || 0) > 800) {
        const contBtn = document.querySelector('.season-modal .btn.green, .season-modal .btn.green.big');
        if (contBtn && !document.querySelector('.season-modal .cl-mbtns')) { contBtn.click(); state.runStartingUntil = now + 8000; state.autoStartAt = now + 3000; log('Save recovery: clicked Continue'); }
      }
      // Offline confirmation prompt when server is unreachable after clicking Play Again -> pick "Play Offline"
      if (now - state.restartAt < 20000) {
        const btns = document.querySelectorAll('.season-modal .cl-mbtns button'); // Order: Cancel / Play Offline / Retry
        if (btns.length === 3) { btns[1].click(); log('Playing offline'); state.restartAt = 0; }
      }
      // Diagnose finished run once as soon as summary modal appears (works even if run was already disposed!)
      const sm = document.querySelector('.sm-modal');
      const runEnded = !!(sm && (!run || run.state === 'over' || run.__pbDisposed || now - (state.lastFrame || 0) > 1500));
      if (runEnded && state.runAllowed !== false) {
        const diagRef = run || sm;
        if (state.diagnosedRunRef !== diagRef) {
          state.diagnosedRunRef = diagRef;
          try { state.diagnoseRunOutcome?.(run, sm); } catch {}
        }
      }

      if (!wantMenuAuto || !runEnded || state.restartTimer) return;
      if (state.runAllowed === false) return;    // Previous run was not allowed (e.g. ranked) -> do not auto-restart
      const pickSummaryButtons = (modalEl) => {
        const ag = modalEl.querySelector('button.btn.green.big, button.btn.green');
        const allBtns = [...modalEl.querySelectorAll('button')].filter((b) => !b.disabled);
        const mb = allBtns.find((b) => b !== ag && /menu|menú|lobby|home|volver|back|return|title|主菜单|返回|exit|salir|leave|finish|done/i.test((b.textContent || '').trim()))
          || [...modalEl.querySelectorAll('button.btn.ghost')].find((b) => !b.disabled && b !== ag && !/share|screenshot|copy|replay|stats|details|compartir/i.test((b.textContent || '').trim()))
          || allBtns.find((b) => b !== ag && !/share|screenshot|copy|replay|stats|details|compartir|again|retry|reintentar/i.test((b.textContent || '').trim()));
        return { ag, mb };
      };
      const { ag: again, mb: menuBtn } = pickSummaryButtons(sm);
      const exitBtn = cfg.autoPlan ? (menuBtn || again) : again;
      if (!exitBtn) return;
      const lim = state.checkAutoRunLimit?.();
      if ((cfg.maxRuns > 0 && state.runsDone >= cfg.maxRuns) || lim?.reached) {
        const why = lim?.reached ? lim.reason : `Max runs reached (${state.runsDone}/${cfg.maxRuns})`;
        if (typeof state.stopAutoPlan === 'function') state.stopAutoPlan();
        cfg.autoRestart = false; cfg.autoPlan = null; save();
        try { state.notifyDecision?.({ cat: 'Auto-Run', title: '🏁 Auto-Run Complete', sub: why, fallback: '🏁', accent: '#3fd769' }); } catch {}
        log(`Auto-Run stopped: ${why}`);
        // Return cleanly to Main Menu if a menu button is present so the user isn't left on the summary screen
        if (menuBtn) {
          state.restartTimer = setTimeout(() => {
            state.restartTimer = null;
            const smNow = document.querySelector('.sm-modal');
            const mbNow = smNow ? pickSummaryButtons(smNow).mb : null;
            if (mbNow) { state.run = null; mbNow.click(); }
          }, Math.min(2000, Math.max(500, (cfg.restartDelay || 1) * 1000)));
        }
        return;
      }
      state.runsDone++;
      state.totalKills += run?.stats?.kills || 0;
      log(cfg.autoPlan
        ? `Run #${state.runsDone} finished — returning to menu in ${cfg.restartDelay}s for next suggestion`
        : `Run #${state.runsDone} finished, starting next in ${cfg.restartDelay}s`);
      state.restartTimer = setTimeout(() => {
        state.restartTimer = null;
        const smNow = document.querySelector('.sm-modal');
        if (!smNow || !(cfg.autoRestart || cfg.autoPlan)) return;
        const { ag, mb } = pickSummaryButtons(smNow);
        const btn = cfg.autoPlan ? (mb || ag) : ag;
        if (btn) {
          state.restartAt = performance.now();
          state.run = null;
          state.autoPlanRecomputed = false;
          state.autoPickedStarter = null;
          state.autoPickedPlan = null;
          state.autoPickedMap = null;
          state.autoPickedMapMissing = '';
          state.mapProbeTried = null;
        state.mapProbeTried = null;
        state.autoPickTargetRegion = '';
          state.postRunClaimPending = !!(cfg.autoPlan && (cfg.autoPlan === 'build' || cfg.autoClaimAch));
          state.postRunLabPending = !!(cfg.autoPlan && cfg.autoPlan !== 'build' && cfg.autoLab);
          state.preRunDustChecked = false;
          state.preRunBuildUpgradePending = (cfg.autoPlan === 'build');
          state.preRunLabUpgradePending = (cfg.autoPlan === 'build');
          state.preRunUpgradeBusy = false;
          state.postRunLabBuys = 0;
          state.postRunPhase = null;
          if (btn === ag) state.runStartingUntil = performance.now() + 8000; // Direct Play Again -> prevent Step 8 from clicking HUD Menu/Pause during load!
          btn.click();
        }
      }, cfg.restartDelay * 1000);
    } catch {}
  }, 500);

  // ---- Fail & Win Diagnosis + N-Consecutive Auto-Adjust Knob (Difficulty / Boss Seals) ----
  state.diagnoseRunOutcome = function diagnoseRunOutcome(runObj, smEl) {
    const d = state.outcomeDiag || (state.outcomeDiag = { streakKind: null, count: 0, causes: [], lastOutcome: '', lastCause: '', lastAction: '' });
    const smTxt = String(smEl?.innerText || smEl?.textContent || '').replace(/\s+/g, ' ').trim();
    const isWinText = /\b(victory|win|won|cleared|completed|champion|congrats?|triumph)\b|victoria|胜利|通关/i.test(smTxt);
    const isLossText = /\b(defeat|game\s*over|lost|died|fainted|failed)\b|derrota|失败|阵亡/i.test(smTxt);
    const outcome = isWinText && !isLossText
      ? 'win'
      : isLossText && !isWinText
        ? 'loss'
        : ((!runObj?.player?.dead && (runObj?.victory || runObj?.won || runObj?.stageCleared)) ? 'win' : 'loss');
    const stg = runObj?.stage || state.lastRunStats?.stage || 1;
    const smTimeM = /\b(\d{1,2}):(\d{2})(?:\.\d+)?\b/.exec(smTxt);
    const smSec = smTimeM ? (+smTimeM[1] * 60 + +smTimeM[2]) : 0;
    const sec = Math.floor(runObj?.time || state.lastRunStats?.time || smSec || 0);
    const sealsNow = Math.max(0, Math.min(3, Math.round(cfg.bossSeals ?? 3)));
    const bossActive = !!(runObj?.bossSpawned && !runObj?.stageCleared);
    let cause = 'victory';
    let causeLabel = `Cleared Stage ${stg}${sealsNow ? ` (${sealsNow}S)` : ''}`;
    if (outcome === 'loss') {
      if (bossActive || /\bboss\b/i.test(smTxt)) {
        cause = 'boss_death';
        causeLabel = `Boss death (Stage ${stg}, ${sealsNow}S)`;
      } else if (runObj?.stageTime != null && runObj.stageTime >= 595) {
        cause = 'timeout';
        causeLabel = `Zone timeout (Stage ${stg})`;
      } else if (sec > 0 && sec < 180) {
        cause = 'early_death';
        causeLabel = `Early death (${sec}s, Stage ${stg})`;
      } else {
        cause = 'mid_death';
        causeLabel = `Defeat (${sec}s, Stage ${stg})`;
      }
    }
    if (state.lastRunStats) {
      state.lastRunStats.outcome = outcome;
      state.lastRunStats.cause = cause;
      state.lastRunStats.diff = state.actualRunDiff || cfg.runDifficulty || '';
      state.lastRunStats.seals = sealsNow;
    }
    if (d.streakKind === outcome) {
      d.count++;
      d.causes.push(cause);
    } else {
      d.streakKind = outcome;
      d.count = 1;
      d.causes = [cause];
    }
    d.lastOutcome = outcome;
    d.lastCause = causeLabel;
    const N = Math.max(0, Math.floor(cfg.autoAdjustStreak ?? 3));
    log(`${outcome === 'win' ? '🏆 Win' : '💀 Loss'} [${d.count}${N > 0 ? `/${N}` : ''}]: ${causeLabel}`);
    // Record Survival (Endless) best survival time per map automatically
    if (runObj?.endless && sec > 0) {
      const eMap = state.actualRunMap || runObj?.biome?.name || cfg.leagueTarget?.map || '';
      if (eMap) {
        try { state.registerMapEndlessBest?.(eMap, sec); } catch {}
      }
    }
    // Record full Run Analytics & Time Attack Stage Splits for the Main-Menu Analytics widget
    try {
      const sp = { ...(state.curRunSplits || {}) };
      if (sec > 0) {
        if (outcome === 'win' && (stg >= 4 || runObj?.sanctuary)) sp.sanct = sec;
        else if (stg === 1 && sp.s1 == null) sp.s1 = sec;
        else if (stg === 2 && sp.s2 == null) sp.s2 = sec;
        else if (stg === 3 && sp.s3 == null) sp.s3 = sec;
        sp.total = sec;
      }
      state.recordAnalyticsRun?.({
        ts: Date.now(),
        outcome,
        cause,
        stage: stg,
        sec,
        kills: runObj?.stats?.kills || state.lastRunStats?.kills || 0,
        map: state.actualRunMap || runObj?.biome?.name || cfg.leagueTarget?.map || 'Unknown',
        diff: state.actualRunDiff || cfg.runDifficulty || 'normal',
        species: String(runObj?.player?.starter || runObj?.player?.species || state.lastRunStats?.species || ''),
        mode: runObj?.endless ? 'endless' : (cfg.autoPlan === 'speedrun' || cfg.goalMode === 'speedrun' ? 'speedrun' : 'classic'),
        splits: sp,
      });
    } catch {}
    // Update Auto-Run session limit counters (runs, wins, consecutive loss streak)
    try {
      if (!state.autoLimitSession) state.autoLimitSession = { startedAt: Date.now(), runs: 0, wins: 0, lossStreak: 0 };
      const ls = state.autoLimitSession;
      ls.runs = (ls.runs || 0) + 1;
      if (outcome === 'win') { ls.wins = (ls.wins || 0) + 1; ls.lossStreak = 0; }
      else ls.lossStreak = (ls.lossStreak || 0) + 1;
    } catch {}
    // Immediately adjust Speedrun Boss summon wait on death/win (covers direct "Play Again" restarts without returning to menu!)
    try {
      if (typeof state.adjustSpeedrunWaitOnEnd === 'function' && (cfg.autoPlan === 'speedrun' || cfg.goalMode === 'speedrun')) {
        const smGrade = /\bchampion\b/i.test(smTxt) ? 'champion' : /\bgold\b/i.test(smTxt) ? 'gold' : /\bsilver\b/i.test(smTxt) ? 'silver' : '';
        state.adjustSpeedrunWaitOnEnd({ outcome, runSec: sec, stage: stg, smGrade, runRef: runObj || state.run || null });
      }
    } catch {}
    if (N <= 0 || d.count < N) return { outcome, cause, causeLabel, adjusted: false };

    const DIFF_ORDER = ['normal', 'hard', 'nightmare'];
    const rd = cfg.runDifficulty || (cfg.autoDifficulty ? 'highest' : 'current');
    const curDiffName = DIFF_ORDER.includes(rd)
      ? rd
      : (DIFF_ORDER.includes(state.actualRunDiff) ? state.actualRunDiff : (rd === 'highest' ? 'nightmare' : 'normal'));
    const curIdx = Math.max(0, DIFF_ORDER.indexOf(curDiffName));
    const cap = (s) => s ? s[0].toUpperCase() + s.slice(1) : s;
    let action = '';
    let adjusted = false;

    if (outcome === 'loss') {
      const bossDeaths = d.causes.filter((c) => c === 'boss_death').length;
      if (bossDeaths >= Math.ceil(N / 2) && sealsNow > 0) {
        cfg.bossSeals = sealsNow - 1;
        action = `📉 ${N} losses (Boss) → Boss Seals ${sealsNow}→${cfg.bossSeals}`;
        adjusted = true;
      } else if (rd !== 'current' && curIdx > 0) {
        const nextDiff = DIFF_ORDER[curIdx - 1];
        cfg.runDifficulty = nextDiff;
        cfg.autoDifficulty = false;
        action = `📉 ${N} losses (${causeLabel.split('(')[0].trim()}) → Diff ${cap(curDiffName)}→${cap(nextDiff)}`;
        adjusted = true;
      } else if (sealsNow > 0) {
        cfg.bossSeals = sealsNow - 1;
        action = `📉 ${N} losses → Boss Seals ${sealsNow}→${cfg.bossSeals}`;
        adjusted = true;
      } else {
        action = `📉 ${N} losses (already at Normal · 0 Seals)`;
      }
    } else {
      if (rd !== 'current' && curIdx < DIFF_ORDER.length - 1) {
        const nextDiff = DIFF_ORDER[curIdx + 1];
        cfg.runDifficulty = nextDiff;
        cfg.autoDifficulty = (nextDiff === 'nightmare');
        action = `📈 ${N} wins → Diff ${cap(curDiffName)}→${cap(nextDiff)}`;
        adjusted = true;
      } else if (sealsNow < 3) {
        cfg.bossSeals = sealsNow + 1;
        action = `📈 ${N} wins → Boss Seals ${sealsNow}→${cfg.bossSeals}`;
        adjusted = true;
      } else {
        action = `📈 ${N} wins (already at Nightmare · 3 Seals)`;
      }
    }
    d.count = 0;
    d.causes = [];
    d.lastAction = action;
    if (adjusted) {
      save();
      try { state.syncBotUI?.(); } catch {}
      try { document.querySelectorAll('#pbl-rdiff .ldiff-btn').forEach((b) => b.classList.toggle('on', b.dataset.d === cfg.runDifficulty)); } catch {}
      state.notifyDecision?.({ cat: 'Auto-Tune', title: action.replace(/^[📉📈]\s*/, ''), sub: causeLabel, fallback: outcome === 'win' ? '📈' : '📉', accent: outcome === 'win' ? '#52e074' : '#f2a516' });
    }
    log(action);
    return { outcome, cause, causeLabel, adjusted, action };
  };

  // ---- AFK Menu Stuck Recovery Watchdog (recovers if Auto-Run stalls on any menu/subscreen > 45s) ----
  state.checkMenuWatchdog = function checkMenuWatchdog(now = performance.now()) {
    const ms = state.menuStuck || (state.menuStuck = { sig: '', since: 0, recoveries: 0 });
    const screen = document.querySelector('button.mm-item.play')?.offsetParent ? 'main'
      : document.querySelector('.mh-pill')?.offsetParent ? 'mode_hub'
      : document.querySelector('button.ls-go, button.btn.big.red')?.offsetParent ? 'classic_prep'
      : isAchScreenOpen() ? 'achievements'
      : isLabScreenOpen() ? 'lab'
      : isBuildScreenOpen() ? 'builds'
      : 'other';
    const sig = [
      screen,
      state.postRunClaimPending ? 'cl' : '',
      state.preRunBuildUpgradePending ? 'bu' : '',
      state.preRunLabUpgradePending ? 'lu' : '',
      state.preRunWantedPending || '',
      state.preRunUpgradeBusy ? 'ub' : '',
      state.preRunWantedBusy ? 'wb' : '',
      state.preRunPickBusy ? 'pb' : '',
      state.autoPickedStarter || '',
      state.autoPickedMap || '',
    ].join('|');
    if (sig !== ms.sig) {
      ms.sig = sig;
      ms.since = now;
      return false;
    }
    const timeoutMs = 45000;
    if (now - ms.since < timeoutMs) return false;
    // Stalled for >= 45s on the exact same menu state -> cleanly unwind stuck busy/subscreen flags and return to Main Menu!
    ms.since = now;
    ms.sig = '';
    ms.recoveries = (ms.recoveries || 0) + 1;
    let skipped = '';
    if (state.postRunClaimPending) { state.postRunClaimPending = false; skipped = 'Achievements Claim'; }
    else if (state.preRunBuildUpgradePending) { state.preRunBuildUpgradePending = false; skipped = 'Build Upgrades'; }
    else if (state.preRunLabUpgradePending) { state.preRunLabUpgradePending = false; skipped = 'Lab Upgrades'; }
    else if (state.preRunWantedPending) { state.preRunWantedPending = null; state.preRunWantedForce = false; skipped = 'Wanted Mark'; }
    state.preRunUpgradeBusy = false;
    state.preRunWantedBusy = false;
    state.preRunPickBusy = false;
    state.postRunPhase = null;
    state.autoStartAt = 0;
    try { state.abortMenuTask?.(); } catch {}
    // Attempt safe Back/Close click or Escape back toward Main Menu
    if (screen !== 'main') {
      const isVisW = (el) => !!el && el.offsetParent !== null && !el.disabled && !el.closest('#pb-bot, #pb-league');
      const bk = [...document.querySelectorAll('button')].find((b) => isVisW(b) && (/^(back|menu|main menu|close|exit|volver|menú|cerrar|返回|主菜单|关闭|✕|×)$/i.test((b.innerText || '').trim()) || /\bback\b|\bclose\b/.test(String(b.className || '').toLowerCase())));
      if (bk) { try { bk.click(); } catch {} }
      else {
        try { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true })); } catch {}
      }
    }
    log(`🛠 Menu Watchdog #${ms.recoveries}: recovered from stalled ${screen}${skipped ? ` (skipped ${skipped})` : ''}`);
    state.notifyDecision?.({ cat: 'Recovery', title: `Menu unstuck (${screen})`, sub: skipped ? `Skipped stalled ${skipped}` : 'Reset stalled menu state', fallback: '🛠', accent: '#f2a516' });
    return true;
  };

  // ==================== Direct CDP Modal & Structured Data Hooks (Zero-Regex, Language-Independent) ====================
  function pactData(run, offers, cb) {
    try {
      if (!run || !checkAllowed(run)[0] || typeof cb !== 'function') return;
      const mode = cfg.endlessPactMode || 'smart';
      if (mode === 'manual' || !cfg.autoModal) return;
      state.hookHandledModalAt = performance.now();
      const list = Array.isArray(offers) ? offers : [];
      if (!list.length || mode === 'skip') {
        setTimeout(() => { try { cb(null); log('♾️ Milestone Pact (hook): refused'); } catch {} }, 220);
        return;
      }
      const hpR = run.player?.maxHp ? (run.player.hp / run.player.maxHp) : 1;
      const apoc = !!run.endless?.apocalypse;
      const night = !!run.endless?.night;
      const lethalBaneRe = /no\s*heal|sin\s*curaci|half\s*hp|-\d+%\s*(?:max\s*)?hp|double\s*(?:enemy|boss)?\s*dmg|enemy\s*damage|da[ñn]o\s*enemigo|one\s*hit|fragile|glass|lethal|wounds|herida/i;
      const modBaneRe = /faster\s*enem|more\s*elite|swarm|horde|curse|maldici|cooldown|slow/i;
      const topBoonRe = /damage|dmg|da[ñn]o|crit|attack\s*speed|velocidad|pierce|projectile|area|armor|armadura|heal|lifesteal|regen|revive|relic|legendary|xp|level/i;
      let best = null, bestScore = -Infinity;
      for (const p of list) {
        const boonTxt = `${p?.name || ''} ${p?.boon || ''}`;
        const baneTxt = `${p?.bane || ''}`;
        const isLethal = lethalBaneRe.test(baneTxt);
        const isMod = modBaneRe.test(baneTxt);
        const goodBoon = topBoonRe.test(boonTxt);
        let sc = goodBoon ? 100 : 40;
        if (mode === 'greedy') {
          sc += goodBoon ? 60 : 0;
          if (isLethal) sc -= 15;
        } else if (mode === 'safe') {
          if (isLethal) sc -= 220;
          else if (isMod) sc -= 60;
        } else {
          // smart: protect life during Apocalypse / Cataclysm / low HP
          if (isLethal) sc -= (apoc || hpR < 0.65) ? 240 : (night ? 140 : 85);
          else if (isMod) sc -= (apoc ? 70 : 30);
        }
        if (sc > bestScore) { bestScore = sc; best = p; }
      }
      const refuseThreshold = mode === 'safe' ? 0 : ((apoc || hpR < 0.55) ? -20 : -150);
      const chosen = (best && bestScore >= refuseThreshold) ? best : null;
      setTimeout(() => {
        try {
          cb(chosen);
          if (chosen) {
            state.notifyDecision?.({ cat: 'Pact', title: String(chosen.name || 'Pact').slice(0, 32), sub: String(chosen.boon || mode).slice(0, 42), fallback: '♾️', accent: '#c297ff' });
            log(`♾️ Milestone Pact (hook): accepted "${chosen.name || chosen.id}" (${mode})`);
          } else {
            log(`♾️ Milestone Pact (hook): refused all (${mode}, too risky)`);
          }
        } catch {}
      }, 240);
    } catch {}
  }
  function sanctuaryPath(run, species, cb) {
    try {
      if (!run || !checkAllowed(run)[0] || typeof cb !== 'function') return;
      if (!cfg.autoPick && !cfg.portal) return;
      state.hookHandledModalAt = performance.now();
      setTimeout(() => {
        try {
          cb('sanct'); // Always choose Classic Shrine path (Legendaries, Great Balls, Seals, Time Attack & Achievements)
          log(`⛩️ Shrine Portal (hook): Classic Shrine${species ? ` (#${species})` : ''}`);
        } catch {}
      }, 180);
    } catch {}
  }
  function seals(run, data, cb) {
    try {
      if (!run || !checkAllowed(run)[0] || typeof cb !== 'function') return;
      if (!cfg.autoPick) return;
      state.hookHandledModalAt = performance.now();
      const offers = Array.isArray(data?.offers) ? data.offers : [];
      const srZero = (cfg.goalMode === 'speedrun' || cfg.autoPlan === 'speedrun') && cfg.speedrunZeroSeals !== false;
      const wantN = srZero ? 0 : Math.max(0, Math.min(offers.length, Math.round(cfg.bossSeals ?? 3)));
      const chosen = offers.slice(0, wantN);
      setTimeout(() => {
        try {
          cb(chosen);
          log(`🔮 Boss Seals (hook): awakened with ${chosen.length}/${offers.length} seal(s)`);
        } catch {}
      }, 180);
    } catch {}
  }
  function cashOvertime(run, cb) {
    try {
      if (!run || !checkAllowed(run)[0] || typeof cb !== 'function') return;
      state.hookHandledModalAt = performance.now();
      setTimeout(() => {
        try {
          cb(true); // Option #1: Collect and finish
          log('🌌 Leave Overtime (hook): Collect and finish');
        } catch {}
      }, 180);
    } catch {}
  }
  function leaveSanctuary(run, cb) {
    try {
      if (!run || !checkAllowed(run)[0] || typeof cb !== 'function') return;
      const wantOt = !!(cfg.enterOvertime && cfg.goalMode !== 'speedrun' && cfg.autoPlan !== 'speedrun' && !state.portalEscape);
      state.hookHandledModalAt = performance.now();
      setTimeout(() => {
        try {
          if (wantOt) {
            state.overtimeStarted = true;
            if (!state.overtimeStartAt) state.overtimeStartAt = performance.now();
            cb('ot');
            log('🌌 Sanctuary Portal (hook): Starting Overtime');
          } else {
            cb('leave');
            log('🏁 Sanctuary Portal (hook): Finish run with victory');
          }
        } catch {}
      }, 180);
    } catch {}
  }
  function shinySwap(run, newAlly, oldAlly, cb) {
    try {
      if (!run || !checkAllowed(run)[0] || typeof cb !== 'function') return;
      state.hookHandledModalAt = performance.now();
      const accept = !!cfg.replaceShinyAlly;
      setTimeout(() => {
        try {
          cb(accept);
          log(`✨ Shiny Swap (hook): ${accept ? `swapped in ${newAlly?.name || 'Shiny Alpha'}` : `kept ${oldAlly?.name || 'current ally'}`}`);
        } catch {}
      }, 180);
    } catch {}
  }
  function shopData(run, stock) {
    try {
      if (!run) return;
      state.hookShopStock = { run, stock: Array.isArray(stock) ? stock : [], at: performance.now() };
    } catch {}
  }
  function dittoData(run, list) {
    try {
      if (!run) return;
      state.hookDittoList = { run, list: Array.isArray(list) ? list : [], at: performance.now() };
    } catch {}
  }
  function forgetData(run) {
    try {
      if (!run) return;
      state.hookForgetAt = performance.now();
    } catch {}
  }
  function zoneRouteData(run, offers) {
    try {
      if (!run) return;
      state.hookZoneOffers = { run, offers: Array.isArray(offers) ? offers : [], at: performance.now() };
    } catch {}
  }

  // ---- Auto-Run Session Limit Evaluator (inf | runs | time | wins | losses) ----
  const fmtLimitDur = (mins) => {
    const m = Math.max(0, Math.floor(mins || 0));
    const h = Math.floor(m / 60), rem = m % 60;
    if (h > 0 && rem > 0) return `${h}h${rem}m`;
    if (h > 0) return `${h}h`;
    return `${rem}m`;
  };
  state.checkAutoRunLimit = (nowMs = Date.now()) => {
    const mode = cfg.autoLimitMode || 'inf';
    const s = state.autoLimitSession || { startedAt: nowMs, runs: 0, wins: 0, lossStreak: 0 };
    if (mode === 'runs') {
      const lim = Math.max(1, Math.floor(Number(cfg.autoLimitRuns) || 10));
      const cur = s.runs || 0;
      return { mode, reached: cur >= lim, label: `${lim}r`, progress: `${cur}/${lim}r`, reason: `Max runs reached (${cur}/${lim})` };
    }
    if (mode === 'time') {
      const h = Math.max(0, Math.min(24, Math.floor(Number(cfg.autoLimitHours) || 0)));
      const m = Math.max(0, Math.min(59, Math.floor(Number(cfg.autoLimitMins) || 0)));
      const totalMins = Math.max(1, h * 60 + m);
      const elapsedMs = Math.max(0, nowMs - (s.startedAt ?? nowMs));
      const elapsedMins = Math.floor(elapsedMs / 60000);
      const lbl = fmtLimitDur(totalMins);
      return { mode, reached: elapsedMs >= totalMins * 60000, label: lbl, progress: `${fmtLimitDur(elapsedMins)}/${lbl}`, reason: `Time limit reached (${lbl})` };
    }
    if (mode === 'wins') {
      const lim = Math.max(1, Math.floor(Number(cfg.autoLimitWins) || 5));
      const cur = s.wins || 0;
      return { mode, reached: cur >= lim, label: `${lim}W`, progress: `${cur}/${lim}W`, reason: `Target wins reached (${cur}/${lim})` };
    }
    if (mode === 'losses') {
      const lim = Math.max(1, Math.floor(Number(cfg.autoLimitLosses) || 3));
      const cur = s.lossStreak || 0;
      return { mode, reached: cur >= lim, label: `${lim}L`, progress: `${cur}/${lim}L`, reason: `Loss-streak guard triggered (${cur}/${lim} consecutive losses)` };
    }
    return { mode: 'inf', reached: false, label: '∞', progress: '', reason: '' };
  };
  state.enforceAutoRunLimit = (nowMs = Date.now()) => {
    const lim = state.checkAutoRunLimit(nowMs);
    if (!lim.reached) return false;
    if (typeof state.stopAutoPlan === 'function') state.stopAutoPlan();
    cfg.autoRestart = false; cfg.autoPlan = null; save();
    try { state.notifyDecision?.({ cat: 'Auto-Run', title: '🏁 Auto-Run Complete', sub: lim.reason, fallback: '🏁', accent: '#3fd769' }); } catch {}
    log(`Auto-Run stopped: ${lim.reason}`);
    return true;
  };

