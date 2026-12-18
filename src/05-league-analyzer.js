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
    let c = { updatedAt: 0, mons: {}, achs: {}, lab: {}, builds: {}, maps: {}, regions: {}, meta: { runs: 0, maps: [], diffs: [], played: [] } };
    try { const raw = JSON.parse(localStorage.getItem(LEAGUE_KEY) || '{}'); if (raw && typeof raw === 'object') c = { ...c, ...raw, mons: { ...(raw.mons || {}) }, achs: { ...(raw.achs || {}) }, lab: { ...(raw.lab || {}) }, builds: { ...(raw.builds || {}) }, maps: { ...(raw.maps || {}) }, regions: { ...(raw.regions || {}) }, meta: { ...c.meta, ...(raw.meta || {}) } }; } catch {}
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
    if (Array.isArray(patch.challenges) && patch.challenges.length) {
      const normCh = patch.challenges
        .map((c) => ({ text: cleanChallengeText(c.text || ''), cur: Number.isFinite(c.cur) ? c.cur : 0, max: Number.isFinite(c.max) ? c.max : 0, done: !!c.done }))
        .filter((c) => c.text.length >= 4);
      if (normCh.length && JSON.stringify(normCh) !== JSON.stringify(prev.challenges || [])) {
        next.challenges = normCh; diff = true;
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
      if (el.offsetParent === null) {
        try { const st = getComputedStyle(el); if (st.display === 'none' || st.visibility === 'hidden') return false; } catch { return false; }
      }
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
      const extractedChallenges = [];
      const seenChallengeKeys = new Set();
      const pushExtractedChallenge = (chObj) => {
        if (!chObj || !chObj.text) return false;
        const cleaned = cleanChallengeText(chObj.text);
        if (!cleaned || cleaned.length < 6) return false;
        const ck = normId(cleaned);
        if (!ck || seenChallengeKeys.has(ck)) return false;
        seenChallengeKeys.add(ck);
        extractedChallenges.push({
          text: cleaned,
          cur: Number.isFinite(chObj.cur) ? chObj.cur : 0,
          max: Number.isFinite(chObj.max) ? chObj.max : 0,
          done: !!chObj.done || (chObj.max > 0 && chObj.cur >= chObj.max),
        });
        return true;
      };
      const extractOneChallengeBox = (nodeEl) => {
        if (!nodeEl) return null;
        const rawBoxLines = (nodeEl.innerText || '').split(/\n/).map((s) => s.trim()).filter(Boolean);
        if (!rawBoxLines.length) return null;
        const kept = [];
        let cCur = 0, cMax = 0, cDone = false;
        for (const bl of rawBoxLines) {
          if (SECTION_STOP_RE.test(bl)) break;
          const pmL = PROGRESS_LINE_RE.exec(bl);
          if (pmL) {
            cCur = parseCompactNum(pmL[1]);
            cMax = parseCompactNum(pmL[2]);
            if (!topProgressText) topProgressText = bl;
            continue;
          }
          if (/challenge\s+complete|✓|✔|已完成|completado/i.test(bl)) cDone = true;
          if (isAllCapsText(bl) || TOP_NOISE_RE.test(bl) || LEAGUE_BOILERPLATE_RE.test(bl)) continue;
          const cl = cleanKeepQ(bl);
          if (!cl || MYSTERY_RE.test(cl) || (head && cleanNameCand(bl) === head)) continue;
          kept.push(bl);
        }
        const text = kept.join(' ').replace(/\s+/g, ' ').trim();
        if (text.length < 6) return null;
        return { text, cur: cCur, max: cMax, done: cDone || (cMax > 0 && cCur >= cMax) };
      };
      if (detEl) {
        try {
          const detRect = detEl.getBoundingClientRect();
          const allNodes = [...detEl.querySelectorAll('*')];
          // Find the top of the first lower boilerplate section ("How it joins", "Wanted Pokémon", "Class & kits") so sibling challenges never bleed into it
          let stopTop = Infinity;
          for (const node of allNodes) {
            if (!node.offsetParent) continue;
            const t = (node.innerText || '').trim();
            if (t.length >= 6 && t.length <= 64 && SECTION_STOP_RE.test(t)) {
              const r = node.getBoundingClientRect();
              if (r.top > detRect.top + 40 && r.top < stopTop) stopTop = r.top;
            }
          }
          const topCutoff = Math.min(stopTop - 4, detRect.top + Math.min(480, Math.max(260, detRect.height * 0.58)));
          // 1) Find ALL challenge headings above the stop boundary (supports multiple challenges per Pokémon!)
          const topHeadings = allNodes.filter((node) => {
            if (!node.offsetParent) return false;
            const r = node.getBoundingClientRect();
            if (r.top > topCutoff || r.height > 44) return false;
            const t = (node.innerText || '').trim();
            return t.length >= 6 && t.length <= 64 && /challenges?\s+to\s+add|unlock\s+challenges?|to\s+unlock|desaf[íi]os?|解锁条件/i.test(t) && !/how\s+it\s+joins|so\s+it\s+appears/i.test(t);
          });
          const scannedBoxes = new Set();
          for (const topHeading of topHeadings) {
            // Walk up to the tight challenge container holding both the heading and its body text + progress bar
            let box = topHeading.parentElement;
            while (box && box !== detEl) {
              const br = box.getBoundingClientRect();
              const bt = (box.innerText || '').trim();
              if (br.bottom <= Math.min(stopTop, topCutoff + 110) && bt.length > (topHeading.innerText || '').trim().length + 6 && !SECTION_STOP_RE.test(bt)) break;
              if (br.height > 280 || br.bottom > stopTop) { box = topHeading.parentElement; break; }
              box = box.parentElement;
            }
            if (!box || box === detEl || scannedBoxes.has(box)) continue;
            scannedBoxes.add(box);
            // Case A: box itself contains multiple direct (or single-wrapper-nested) child challenge blocks (each with its own text/progress)
            let listHost = box;
            let directKids = [...(listHost.children || [])].filter((k) => k.offsetParent && k !== topHeading);
            for (let d = 0; d < 3 && directKids.length === 1; d++) {
              const innerKids = [...(directKids[0].children || [])].filter((k) => k.offsetParent);
              if (innerKids.length >= 2) { listHost = directKids[0]; directKids = innerKids; break; }
              if (innerKids.length === 1) { listHost = directKids[0]; directKids = innerKids; }
              else break;
            }
            const kidChals = directKids.map(extractOneChallengeBox).filter((c) => c && (c.max > 0 || isChallengeSentence(c.text)));
            if (kidChals.length >= 2) {
              kidChals.forEach(pushExtractedChallenge);
            } else {
              const one = extractOneChallengeBox(box);
              if (one) pushExtractedChallenge(one);
            }
            // Case B: sibling elements right next to `box` in `box.parentElement` can ALSO be additional challenges!
            const parentEl = box.parentElement;
            if (parentEl && parentEl !== detEl) {
              const sibs = [...(parentEl.children || [])];
              const bi = sibs.indexOf(box);
              for (let si = bi + 1; si < sibs.length; si++) {
                const sib = sibs[si];
                if (!sib || !sib.offsetParent || scannedBoxes.has(sib)) continue;
                const sr = sib.getBoundingClientRect();
                if (sr.top >= stopTop - 2) break;
                const sTxt = (sib.innerText || '').trim();
                if (!sTxt || SECTION_STOP_RE.test(sTxt)) break;
                const sibCh = extractOneChallengeBox(sib);
                if (sibCh && (sibCh.max > 0 || isChallengeSentence(sibCh.text))) {
                  scannedBoxes.add(sib);
                  pushExtractedChallenge(sibCh);
                }
              }
            }
          }
        } catch {}
      }
      if (extractedChallenges.length) {
        const unfinished = extractedChallenges.filter((c) => !c.done);
        const activeChals = unfinished.length ? unfinished : extractedChallenges;
        topChallengeText = activeChals.map((c) => c.text).join(' · ');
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
      const pm = PROGRESS_PAIR_RE.exec(topProgressText || lines.slice(0, 12).join('\n'));
      const unfinishedChals = extractedChallenges.filter((c) => !c.done);
      const multiPrimary = extractedChallenges.length > 1
        ? (unfinishedChals.find((c) => c.max > 0) || (unfinishedChals.length ? { cur: 0, max: 1 } : extractedChallenges.find((c) => c.max > 0)) || null)
        : null;
      const cur = multiPrimary ? multiPrimary.cur : (extractedChallenges.length === 1 && extractedChallenges[0].max > 0 ? extractedChallenges[0].cur : (pm ? parseCompactNum(pm[1]) : clickedInfo?.cur));
      const max = multiPrimary ? multiPrimary.max : (extractedChallenges.length === 1 && extractedChallenges[0].max > 0 ? extractedChallenges[0].max : (pm ? parseCompactNum(pm[2]) : clickedInfo?.max));
      const allExtractedDone = extractedChallenges.length > 0 && extractedChallenges.every((c) => c.done);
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
        const allProgressDone = extractedChallenges.length > 1 ? allExtractedDone : (max > 0 && cur >= max);
        eligible = detExplicitEligible || !!clickedInfo?.eligible || (allProgressDone && (detIsMystery || !!clickedInfo?.locked || detExplicitLocked));
        isLockedDet = !eligible && (detIsMystery || !!clickedInfo?.locked || detExplicitLocked || det.includes('🔒') || /\blocked\b|to unlock|unlock by|unlock:/i.test(det) || (!!reqLine && ((max > 0 && cur < max) || (extractedChallenges.length > 1 && !allExtractedDone))));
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
        if (extractedChallenges.length > 1) patch.challenges = extractedChallenges;
        if (upsertMon(cache, patch)) hits++;
        if (scannedKeys && finalKey) scannedKeys.add(finalKey);
        if (scanStats) scanStats.lastName = head;
      } else if (clickedCard && scanStats) {
        scanStats.dropped++;
      }
    }
    return hits;
  }
  state.harvestLeagueDOM = harvestLeagueDOM;

  const parseCompactNum = (raw) => {
    const m = /^(\d[\d,]*(?:\.\d+)?)\s*([km])?$/i.exec(String(raw || '').trim());
    if (!m) return NaN;
    const n = parseFloat(m[1].replace(/,/g, ''));
    const suf = (m[2] || '').toLowerCase();
    return Math.round(n * (suf === 'm' ? 1e6 : suf === 'k' ? 1e3 : 1));
  };
  const PROGRESS_PAIR_RE = /(\d[\d,]*(?:\.\d+)?[km]?)\s*\/\s*(\d[\d,]*(?:\.\d+)?[km]?)/i;
  const PROGRESS_LINE_RE = /^(\d[\d,]*(?:\.\d+)?[km]?)\s*\/\s*(\d[\d,]*(?:\.\d+)?[km]?)$/i;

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
      if (m.className && m.className.length >= 4 && !/^(?:normal|fire|water|grass|electric|ice|fighting|poison|ground|flying|psychic|bug|rock|ghost|dragon|dark|steel|fairy|guardian|star|bomb|seal|shell|chance|king|queen|magnet|runner|fighter|explorer|tracker|defender|swimmer|digger|weaver|pecks?|smoke|vines|jaws|ink|eggs|leek|mole|mime|king|queen|omen|seer|fury|yogi|sumo|boxer|kicker|radars?|claws?|blades?)$/i.test(m.className.trim())) classSet.add(m.className);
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
      ['fusion', 'Fusion', /\bfus(?:e|ion|ed)\b|bill|融合/i],
      ['evolve', 'Evolve', /\bevolv(?:e|ed|ing|ution)\b|进化/i],
      ['mega', 'Mega/Max', /\bmega\b|max\s*form|transform\s+into\s+mega|forma\s+m[áa]xima/i],
      ['catch', 'Catch', /catch|capture|ball|shiny|captur|捕捉|闪光/i],
      ['crit', 'Crit', /\bcrit|crít|暴击/i],
      ['burn', 'Burn', /\bburn|灼烧|quemar/i],
      ['poison', 'Poison', /\bpoison|toxic|veneno|中毒/i],
      ['freeze', 'Freeze', /\bfreeze|frost|congel|冰冻/i],
      ['paralyze', 'Paralyze', /\bparaly|paral|electrocute|electrocuted|麻痹/i],
      ['wet', 'Wet/Soak', /\bwet\b|\bsoak(?:ed|ing)?\b|electrocute|electrocuted|潮湿/i],
      ['sleep', 'Sleep', /\bsleep\b|\basleep\b|drowsy|dormir|睡眠/i],
      ['dodge', 'Dodge', /\bdodge\b|\bevade\b|esquivar|闪避/i],
      ['altar', 'Altar', /\baltars?\b|challenge\s+altar|unown\s+altar|祭坛/i],
      ['glyph', 'Unown Glyphs', /\bunown\b|\bglyphs?\b|\bdanger\s*\d+|\bmaster\s+rank/i],
      ['level', 'Level', /level\s*\d|reach\s*lv/i],
      ['survive', 'Survive', /survive|minute|overtime|stay|portal/i],
      ['boss', 'Boss', /\bboss|guardian|sanctuary|champion|gym|legendary/i],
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
      // Regional member count ("Have 45 Johto members" or "Have 30 Gen 2 members") vs total League count ("Have 45 League members")
      const GEN_TO_REG = { '1': 'kanto', '2': 'johto', '3': 'hoenn', '4': 'sinnoh', '5': 'unova', '6': 'kalos', '7': 'alola', '8': 'galar', '9': 'paldea' };
      const regCountM = /(\d+)\s*(?:\+\s*)?(kanto|johto|hoenn|sinnoh|unova|kalos|alola|galar|hisui|paldea|gen(?:eration)?\s*[1-9])\s+(?:league\s*)?(?:members?|pok[eé]mon)/i.exec(cTxt);
      const regCountRaw = regCountM ? regCountM[2].toLowerCase() : '';
      const regCountGenM = /^gen(?:eration)?\s*([1-9])$/.exec(regCountRaw);
      const reqRegionCount = regCountM ? { region: regCountGenM ? (GEN_TO_REG[regCountGenM[1]] || regCountRaw) : regCountRaw, count: +regCountM[1] } : null;
      const reqCountM = !reqRegionCount ? /(\d+)\s*(?:\+\s*)?(?:league\s*members?|pok[eé]mon\s*unlocked|unlocked\s*pok[eé]mon|miembros)/i.exec(cTxt) : null;
      const reqCount = reqCountM ? +reqCountM[1] : (/all\s*(?:other\s*)?(?:league\s*members?|pok[eé]mon)/i.test(cTxt) ? 999 : 0);
      const reqDiffM = /(\d+)\s*different\s*(?:(?:kanto|johto|hoenn|sinnoh|unova|kalos|alola|galar|hisui|paldea|gen(?:eration)?\s*[1-9])\s+)?(?:partners?|pok[eé]mon|members?)/i.exec(cTxt);
      const reqDiffPartners = reqDiffM ? +reqDiffM[1] : 0;
      const reqRunsM = /(\d+)\s*(?:completed\s*|solo\s*)?runs?/i.exec(cTxt);
      const reqRuns = reqRunsM ? +reqRunsM[1] : 0;
      const reqGameMode = /\bin\s+survival\b/i.test(cTxt) ? 'survival' : /\bin\s+(?:the\s+)?tower\b/i.test(cTxt) ? 'tower' : /\bin\s+expedition\b/i.test(cTxt) ? 'expedition' : '';
      // Only extract hard required starter types from mainClause (never from parenthetical explanations like "(soak a Pokémon and hit it with an Electric attack)")
      const mainLow = cTxt.replace(/\([^)]*\)/g, ' ').toLowerCase();
      const isReactionClause = /\breaction\b|\belectrocuted?\b/i.test(txt) || /\b(?:electric|water|fire|ice|grass|poison)\s+attack\b/i.test(cTxt);
      const types = isReactionClause ? [] : [...new Set((mainLow.match(ELEM_TYPE_RE) || []).map((t) => t.toLowerCase()))];
      const genRegs = [...clow.matchAll(/\bgen(?:eration)?\s*([1-9])\b/gi)].map((m) => GEN_TO_REG[m[1]]).filter(Boolean);
      const regions = [...new Set([...(clow.match(REGION_NAME_RE) || []).map((r) => r.toLowerCase()), ...genRegs])];
      const classes = (!isReactionClause && cIdx.classRe) ? [...new Set((cTxt.replace(/\([^)]*\)/g, ' ').match(cIdx.classRe) || []).map((cn) => cIdx.classCanon.get(cn.toLowerCase()) || titleCase(cn)))] : [];
      const dm = cIdx.mapRe ? cIdx.mapRe.exec(cTxt) : null;
      const dynMap = dm ? (cIdx.mapCanon.get(dm[0].toLowerCase()) || dm[0]) : '';
      // Dynamic capitalized map name extraction from "in/on/atop/at (the) <Map Name>" (e.g. "Ecruteak City", "Ilex Forest", "Tin Tower", "Shrine of Time", "Whirl Grotto", "Mt. Silver")
      let inferredMap = '';
      if (!dynMap) {
        const LOC_STOP_RE = /^(?:hard|nightmare|classic|normal|survival|tower|expedition|endless|your\s+league|a\s+single|single\s+run|one\s+run|runs?|kanto|johto|hoenn|sinnoh|unova|kalos|alola|galar|hisui|paldea)$/i;
        for (const lm of cTxt.matchAll(/\b(?:in|on|atop|at)\s+(?:the\s+)?([A-Z][a-zA-Z.'-]*(?:\s+(?:of\s+)?[A-Z][a-zA-Z.'-]*){1,3})\b/g)) {
          const cand = lm[1].trim();
          if (cand.length < 4 || LOC_STOP_RE.test(cand) || /\b(?:pok[eé]mon|league|members?|runs?|hard|nightmare|classic)\b/i.test(cand)) continue;
          inferredMap = cand;
          break;
        }
      }
      const mapM = (!dynMap && !inferredMap) ? MAP_RE.exec(cTxt) : null;
      const map = dynMap || inferredMap || (mapM ? titleCase(mapM[1]) : '');
      const diff = /\bnightmare\b|pesadilla|噩梦/i.test(cTxt) ? 'Nightmare' : /\bhard\b|difícil|困难/i.test(cTxt) ? 'Hard' : /\bclassic\b|clásico|经典/i.test(cTxt) ? 'Classic' : '';
      // Distinguish hard required partners, owned-mon prerequisites ("Have X and Y in your League" / "Capture X, Y and Z"), and parenthetical hints like "(Dunsparce paralyzes)"!
      const parenParts = [...cTxt.matchAll(/\(([^)]+)\)/g)].map((m) => m[1]).join(' ');
      const mainClause = cTxt.replace(/\([^)]*\)/g, ' ');
      const partners = [];
      const ownedPrereqs = [];
      const hintPartners = [];
      const captureMons = [];
      if (cIdx.monRe) {
        const haveLeagueRe = /\bhave\b[^.;\n]{1,70}\bin\s+your\s+league\b/gi;
        for (const hm of mainClause.matchAll(haveLeagueRe)) {
          const hHits = hm[0].match(cIdx.monRe) || [];
          for (const h of hHits) {
            const ok = cIdx.nameToKey.get(h.toLowerCase());
            if (ok && ok !== selfKey && !ownedPrereqs.includes(ok)) ownedPrereqs.push(ok);
          }
        }
        const captureClauseRe = /\b(?:catch|capture|recruit|trap|befriend|capturar|atrapar|捕获|捕捉)\b[^.;\n]{0,65}/gi;
        for (const cm of mainClause.matchAll(captureClauseRe)) {
          const cHits = cm[0].match(cIdx.monRe) || [];
          for (const h of cHits) {
            const ok = cIdx.nameToKey.get(h.toLowerCase());
            if (ok && ok !== selfKey) {
              if (!captureMons.includes(ok)) captureMons.push(ok);
              if (!ownedPrereqs.includes(ok)) ownedPrereqs.push(ok);
            }
          }
        }
        const defeatClauseRe = /\b(?:defeat|beat|fill)\b[^.;\n]{0,50}/gi;
        const playClause = mainClause.replace(haveLeagueRe, ' ').replace(captureClauseRe, ' ').replace(defeatClauseRe, ' ');
        const mainHits = playClause.match(cIdx.monRe) || [];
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
      return { text: cTxt, oneRun, reqCount, reqRegionCount, reqDiffPartners, reqRuns, reqGameMode, types, regions, classes, map, diff, partners, ownedPrereqs, hintPartners, captureMons, tags, targetNum, sigs, sigLabels };
    };

    const criteria = uniqParts.map(parseOneCriterion);
    const oneRun = criteria.some((c) => c.oneRun) || /in (a |one |1 )?single run|in one run|en una (sola )?partida|单局/i.test(txt);
    const reqCount = criteria.reduce((mx, c) => Math.max(mx, c.reqCount), 0);
    const reqRegionCounts = [];
    for (const c of criteria) {
      if (!c.reqRegionCount) continue;
      const ex = reqRegionCounts.find((x) => x.region === c.reqRegionCount.region);
      if (ex) ex.count = Math.max(ex.count, c.reqRegionCount.count);
      else reqRegionCounts.push({ ...c.reqRegionCount });
    }
    const reqGameMode = criteria.map((c) => c.reqGameMode).find(Boolean) || '';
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
    const reqOwnedMons = [...new Set(criteria.flatMap((c) => c.ownedPrereqs || []))];
    const hintPartners = [...new Set(criteria.flatMap((c) => c.hintPartners || []))];
    const reqCaptureMons = [...new Set(criteria.flatMap((c) => c.captureMons || []))];
    const reqCaptureMonNames = reqCaptureMons.map((k) => cIdx.keyToName.get(k) || titleCase(k));
    const tags = [...new Set(criteria.flatMap((c) => c.tags))];
    const sigs = [...new Set(criteria.flatMap((c) => c.sigs))];
    const sigLabels = Object.assign({}, ...criteria.map((c) => c.sigLabels));
    const goalMode = tags.includes('heal') ? 'heal'
      : tags.includes('gold') ? 'gold'
      : tags.includes('fusion') ? 'fusion'
      : (tags.includes('catch') || reqCaptureMons.length > 0) ? 'catch'
      : (reqDiff || reqMap || tags.includes('clear')) ? 'clear'
      : tags.includes('runs') ? 'runs'
      : 'auto';
    return { criteria, oneRun, reqCount, reqRegionCounts, reqGameMode, reqDiffPartners, reqRuns, reqTypes, reqRegions, reqClasses, reqMap, reqMaps, reqDiff, reqDiffs, reqPartners, reqOwnedMons, hintPartners, reqCaptureMons, reqCaptureMonNames, tags, sigs, sigLabels, goalMode };
  }

  // Analyze full League dependency graph + cross-match separated criteria across all challenges + rank best single-run Pokémon clusters
  function analyzeLeague(cache) {
    try { syncBuildsWithProgress(cache); } catch {}
    const allMons = Object.values(cache.mons || {}).sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    const cIdx = buildChallengeIndex(allMons);
    const owned = allMons.filter((m) => m.unlocked);
    const ownedSet = new Set(owned.map((m) => normId(m.id || m.name)));
    const unlockedByRegion = {};
    for (const m of owned) {
      const rg = String(m.region || '').toLowerCase();
      if (rg) unlockedByRegion[rg] = (unlockedByRegion[rg] || 0) + 1;
    }
    const unlockedCount = owned.length;
    const shinyCount = allMons.filter((m) => m.shiny).length;
    // Auto-heal stale k/m-suffixed progress from earlier scans (e.g. "9223 / 12k" previously parsed as 9223 / 12 -> false eligible!)
    for (const m of allMons) {
      if (m.unlocked || !m.reqText) continue;
      const km = /(\d[\d,]*(?:\.\d+)?[km]?)\s*\/\s*(\d[\d,]*(?:\.\d+)?[km])\b/i.exec(m.reqText);
      if (km) {
        const cV = parseCompactNum(km[1]), mV = parseCompactNum(km[2]);
        if (Number.isFinite(cV) && Number.isFinite(mV) && mV > 0) {
          m.cur = cV; m.max = mV;
          if (cV < mV && m.eligible) m.eligible = false;
        }
      }
    }
    const entries = allMons.map((m) => ({ mon: m, key: normId(m.id || m.name), p: parseChallenge(m, allMons, cIdx) }));
    const byKey = new Map(entries.map((e) => [e.key, e]));
    const cross = buildCrossIndex(cache, { allMons, byKey });

    for (const e of entries) {
      const m = e.mon, p = e.p;
      const blockers = [];
      const reqAllMons = [...new Set([...(p.reqPartners || []), ...(p.reqOwnedMons || [])])];
      const missingMons = reqAllMons.filter((pk) => !ownedSet.has(pk));
      if (m.unlocked) {
        e.status = 'unlocked';
      } else {
        if (missingMons.length) blockers.push('Needs: ' + missingMons.map((pk) => byKey.get(pk)?.mon.name || titleCase(pk)).join(', '));
        for (const rc of (p.reqRegionCounts || [])) {
          const haveR = unlockedByRegion[rc.region] || 0;
          if (rc.count > haveR) blockers.push(`Needs ${rc.count - haveR} more ${titleCase(rc.region)} (${haveR}/${rc.count})`);
        }
        const targetCnt = p.reqCount === 999 ? Math.max(allMons.length - 1, unlockedCount + 1) : p.reqCount;
        if (targetCnt > unlockedCount) blockers.push(`Needs ${targetCnt - unlockedCount} more members (${unlockedCount}/${targetCnt})`);
        const diffPoolCnt = p.reqRegions?.length === 1 ? (unlockedByRegion[p.reqRegions[0]] || 0) : unlockedCount;
        if (p.reqDiffPartners > diffPoolCnt) blockers.push(`Needs ${p.reqDiffPartners - diffPoolCnt} more partners`);
        if (p.reqGameMode) blockers.push(`Requires ${titleCase(p.reqGameMode)} mode`);
        const hasUnfinishedChal = Array.isArray(m.challenges) && m.challenges.length > 0 && m.challenges.some((c) => !c.done);
        if (hasUnfinishedChal && m.max > 0 && m.cur >= m.max) {
          const ufNum = m.challenges.find((c) => !c.done && c.max > 0);
          m.cur = ufNum ? ufNum.cur : 0;
          m.max = ufNum ? ufNum.max : 1;
        }
        if (blockers.length) {
          if (m.eligible) m.eligible = false; // Auto-heal stale eligible flag when hard prereqs (region count, required mons, mode) are unmet
          e.status = 'blocked';
        } else if (!hasUnfinishedChal && (m.eligible || (m.max > 0 && m.cur >= m.max))) {
          e.status = 'eligible';
        } else {
          if (hasUnfinishedChal && m.eligible) m.eligible = false;
          e.status = 'doable';
        }
      }
      e.blockers = blockers;
      e.missingPartners = missingMons;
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

    // Parse actual unlocked Pokémon kit text (Class passive + Ultimate + Starter/Lv.2/Lv.4/Lv.7 moves) once per owned Pokémon!
    const kitCache = new Map();
    const KIT_RES = {
      burn: /can\s+cause\s+burn|\bburns?\b/gi,
      poison: /can\s+cause\s+poison|\bpoisons?\b|\btoxic\b/gi,
      paralyze: /can\s+cause\s+paralyz|\bparalyz(?:e|es|ed|ing)\b/gi,
      freeze: /can\s+cause\s+froz|\bfreez(?:e|es|ing)\b/gi,
      wet: /can\s+cause\s+wet|\bsoak(?:s|ed|ing)?\b|\brain\s+danc/gi,
      sleep: /can\s+cause\s+asleep|\bhypnosis\b|\byawn\b|\bspore\b|\bsleep\s+powder\b|\bputs?\b[^.]{0,20}\bto\s+sleep\b/gi,
      heal: /\b(?:heal|heals|healing|recover|recovers|restore|restores|lifesteal|drain|leech)\b/gi,
      dodge: /\b(?:dodge|dodges|dodging|evade|evades|evasion)\b/gi,
      crit: /\bhigh\s+crit\b|\bcrit(?:ical)?\s*(?:chance|rate|hit|damage)\b/gi,
    };
    const getMonKit = (avail) => {
      const ak = normId(avail?.id || avail?.name);
      if (kitCache.has(ak)) return kitCache.get(ak);
      const raw = avail?.unlocked ? String(avail.reqText || '') : '';
      const hasKit = /class\s+passive|ultimate|can\s+cause|\bstarter\b/i.test(raw);
      const clean = hasKit ? raw.replace(/\brain\s+down\b/gi, '') : '';
      const kit = {
        hasKit,
        canEvolve: hasKit && /\bevolve\s+during\s+a\s+run\b/i.test(clean),
        noEvolve: hasKit && /\bdoesn['’]?t\s+evolve\b/i.test(clean),
        counts: {},
      };
      if (hasKit) {
        for (const [tag, re] of Object.entries(KIT_RES)) {
          const m = clean.match(re);
          if (m && m.length) kit.counts[tag] = m.length;
        }
      }
      kitCache.set(ak, kit);
      return kit;
    };

    const monFit = (avail, ch) => {
      const ak = normId(avail.id || avail.name);
      const p = ch.p;
      const reasons = [];
      let pts = 0;
      const at = new Set((avail.types || []).map((t) => t.toLowerCase()));
      const kit = getMonKit(avail);
      if (p.reqPartners.length) {
        if (!p.reqPartners.includes(ak)) return { pts: 0, reasons };
        pts += 60; reasons.push('Required partner');
      }
      if (p.hintPartners?.length && p.hintPartners.includes(ak)) {
        pts += 44; reasons.push('Hint partner');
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
      // Score individual criteria fit using VERIFIED Kit moves/passive first, then Types + Pokédex Class descriptors!
      const crits = p?.criteria?.length ? p.criteria : [{ tags: p?.tags || [], types: p?.reqTypes || [] }];
      const clsLow = String(avail.className || '').toLowerCase();
      const hitTags = new Set();
      const scoreTag = (tag, label, fallbackFn) => {
        if (hitTags.has(tag)) return;
        const kc = kit.counts[tag] || 0;
        if (kc > 0) {
          hitTags.add(tag);
          pts += 34 + Math.min(18, (kc - 1) * 5);
          reasons.push(`Kit: ${label}${kc > 1 ? ` (${kc}×)` : ''}`);
          return;
        }
        fallbackFn();
      };
      for (const c of crits) {
        const ct = c?.tags || [];
        if (ct.includes('heal')) scoreTag('heal', 'Heal', () => {
          if (/healer|nurse|mother|flower|vampire|glutton|stomach/.test(clsLow)) { hitTags.add('heal'); pts += 18; reasons.push(`Sustain (${avail.className})`); }
          else if (at.has('grass') || at.has('water') || at.has('fairy')) { hitTags.add('heal'); pts += 12; reasons.push('Sustain kit'); }
        });
        if (ct.includes('burn')) scoreTag('burn', 'Burn', () => {
          if (at.has('fire') || /volcano|magma|blazing|fiery|fire|hellhound|smoke/.test(clsLow)) { hitTags.add('burn'); pts += 18; reasons.push('Fire/Burn'); }
        });
        if (ct.includes('poison')) scoreTag('poison', 'Poison', () => {
          if (at.has('poison') || /sludge|stinger|venom|toxic|mushroom|thorny/.test(clsLow)) { hitTags.add('poison'); pts += 18; reasons.push('Poison'); }
        });
        if (ct.includes('paralyze')) scoreTag('paralyze', 'Paralyze', () => {
          if (at.has('electric') || /electric|magnet|radar/.test(clsLow)) { hitTags.add('paralyze'); pts += 18; reasons.push('Electric/Paralyze'); }
        });
        if (ct.includes('wet')) scoreTag('wet', 'Wet/Soak', () => {
          if (at.has('water') || /rain|swim|swamp|whale|torpedo|jellyfish|abyss|pond|swordfish|seal/.test(clsLow)) { hitTags.add('wet'); pts += 18; reasons.push('Water/Wet'); }
        });
        if (ct.includes('freeze')) scoreTag('freeze', 'Freeze', () => {
          if (at.has('ice') || /absolute\s*zero|ice|frost|glacier/.test(clsLow)) { hitTags.add('freeze'); pts += 18; reasons.push('Ice/Freeze'); }
        });
        if (ct.includes('sleep')) scoreTag('sleep', 'Sleep', () => {
          if (/hypno|singer|lullaby|night|dream|mushroom|lunar|spore/.test(clsLow)) { hitTags.add('sleep'); pts += 18; reasons.push(`Sleep (${avail.className})`); }
          else if (at.has('grass') || at.has('psychic') || at.has('fairy')) { hitTags.add('sleep'); pts += 12; reasons.push('Sleep kit'); }
        });
        if (ct.includes('dodge')) scoreTag('dodge', 'Dodge', () => {
          if (/sprint|runner|swallow|skater|ninja|owl|trickster|quick/.test(clsLow)) { hitTags.add('dodge'); pts += 16; reasons.push(`Dodge (${avail.className})`); }
          else if (at.has('flying') || at.has('ghost') || at.has('electric')) { hitTags.add('dodge'); pts += 10; reasons.push('Agile/Dodge'); }
        });
        if (ct.includes('evolve') && !hitTags.has('evolve')) {
          if (kit.hasKit) {
            if (kit.canEvolve) { hitTags.add('evolve'); pts += 18; reasons.push('Evolves ✓'); }
            else if (kit.noEvolve) { pts -= 18; }
          } else {
            const likelyNoEvo = /imposter|alphabet|virtual|genetic|mythic|legendary|electric\s*bird|ice\s*bird|blazing\s*bird|rock\s*colossus|living\s*fossil/.test(clsLow);
            if (likelyNoEvo) { pts -= 14; }
            else { hitTags.add('evolve'); pts += 12; reasons.push('Evolves'); }
          }
        }
        if (ct.includes('crit')) scoreTag('crit', 'Crit', () => {
          if (at.has('dark') || at.has('fighting') || at.has('electric') || /blades|pincers|fang|claw|sniper|ninja/.test(clsLow)) { hitTags.add('crit'); pts += 12; reasons.push('Crit kit'); }
        });
      }
      // Bonus for Electrocuted reaction (needs both Wet + Paralyze)
      if (hitTags.has('wet') && hitTags.has('paralyze')) { pts += 20; reasons.push('Electrocuted ✓'); }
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
      return { mon: avail, key: ak, matched, allCompatible: allCompat, bestMap, bestDiff, sharedCriteria: bestShared, buildInfo, bonusDust, clusterScore: Math.max(0, bestClusterScore), totalScore, needsShiny };
    }).sort((a, b) => (b.totalScore - a.totalScore) || (b.matched.length - a.matched.length) || (a.mon.name || '').localeCompare(b.mon.name || ''));

    // Empirical Run History telemetry (from pbBot.runHistory.v1): real Dust/hr, avg survival duration, & early-death backoff
    const histStats = (() => {
      const byMon = new Map();
      const byPair = new Map();
      try {
        const arr = JSON.parse(localStorage.getItem(RUN_HIST_KEY) || '[]');
        if (Array.isArray(arr)) {
          for (const h of arr) {
            const mk = normId(h?.species || '');
            if (!mk) continue;
            const dur = Math.max(0, +h.durSec || 0);
            const dust = Math.max(0, +h.dust || 0);
            const dph = dur >= 30 ? (dust / dur) * 3600 : 0;
            if (!byMon.has(mk)) byMon.set(mk, { runs: 0, totalDur: 0, totalDph: 0, earlyDeaths: 0 });
            const ms = byMon.get(mk);
            ms.runs++; ms.totalDur += dur; ms.totalDph += dph;
            if (dur > 0 && dur < 180) ms.earlyDeaths++;
            const pk = `${mk}|${normId(h?.map || '')}`;
            if (!byPair.has(pk)) byPair.set(pk, []);
            byPair.get(pk).push(dur);
          }
        }
      } catch {}
      const monBonus = (k) => {
        const ms = byMon.get(k);
        if (!ms || !ms.runs) return 0;
        const avgDur = ms.totalDur / ms.runs;
        const avgDph = ms.totalDph / ms.runs;
        const earlyRate = ms.earlyDeaths / ms.runs;
        return Math.round(Math.min(18, avgDph / 200) + Math.min(10, avgDur / 90) - earlyRate * 18);
      };
      const isWeakPair = (monName, mapName) => {
        const mk = normId(monName || ''), mapK = normId(mapName || '');
        if (!mk) return false;
        const list = (mapK && byPair.get(`${mk}|${mapK}`)) || byPair.get(`${mk}|`) || null;
        if (list && list.length >= 2) {
          const recent = list.slice(0, 3);
          if (recent.filter((d) => d > 0 && d < 180).length >= 2) return true;
        }
        const ms = byMon.get(mk);
        return !!(ms && ms.runs >= 3 && (ms.earlyDeaths / ms.runs) >= 0.65);
      };
      return { byMon, monBonus, isWeakPair };
    })();

    // Merge / group recommendations that advance the exact same challenge set, map, & difficulty equally!
    // Equal Pokémon within each group are ordered by real Run History Dust/hr + survival + Build completeness.
    const eqRecGroups = new Map();
    const mergedRecommendations = [];
    for (const rec of recommendations) {
      const mSig = rec.matched.map((x) => x.ch.key).sort().join(',');
      const eqKey = `${normId(rec.bestMap || '')}|${rec.bestDiff || ''}|${rec.clusterScore}|${mSig}`;
      if (!eqRecGroups.has(eqKey)) {
        const grp = { ...rec, eqKey, equalMons: [rec.mon.name], equalRecs: [rec] };
        eqRecGroups.set(eqKey, grp);
        mergedRecommendations.push(grp);
      } else {
        const grp = eqRecGroups.get(eqKey);
        if (!grp.equalMons.includes(rec.mon.name)) {
          grp.equalMons.push(rec.mon.name);
          grp.equalRecs.push(rec);
        }
      }
    }
    for (const grp of mergedRecommendations) {
      if (grp.equalRecs.length > 1) {
        grp.equalRecs.sort((a, b) => {
          const ha = histStats.monBonus(a.key), hb = histStats.monBonus(b.key);
          const ba = a.buildInfo?.complete ? 12 : (a.buildInfo ? Math.round((a.buildInfo.pct || 0) / 15) : 0);
          const bb = b.buildInfo?.complete ? 12 : (b.buildInfo ? Math.round((b.buildInfo.pct || 0) / 15) : 0);
          return ((b.totalScore + hb + bb) - (a.totalScore + ha + ba)) || (a.mon.name || '').localeCompare(b.mon.name || '');
        });
        const topR = grp.equalRecs[0];
        grp.mon = topR.mon;
        grp.key = topR.key;
        grp.buildInfo = topR.buildInfo;
        grp.equalMons = grp.equalRecs.map((r) => r.mon.name);
      }
    }
    const recRank = new Map(recommendations.map((r, i) => [r.key, i]));
    for (const rec of recommendations) {
      const mSig = rec.matched.map((x) => x.ch.key).sort().join(',');
      const eqKey = `${normId(rec.bestMap || '')}|${rec.bestDiff || ''}|${rec.clusterScore}|${mSig}`;
      const grp = eqRecGroups.get(eqKey);
      rec.equalMons = grp ? [...grp.equalMons] : [rec.mon.name];
      rec.eqKey = eqKey;
    }

    for (const ch of doable) {
      let bestPts = 0;
      let tied = [];
      for (const avail of owned) {
        const f = monFit(avail, ch);
        if (f.pts > bestPts) { bestPts = f.pts; tied = [avail]; }
        else if (f.pts > 0 && f.pts === bestPts) tied.push(avail);
      }
      tied.sort((a, b) => {
        const ka = normId(a.id || a.name), kb = normId(b.id || b.name);
        return (histStats.monBonus(kb) - histStats.monBonus(ka)) || ((recRank.get(ka) ?? 9999) - (recRank.get(kb) ?? 9999));
      });
      ch.bestMons = tied;
      ch.bestMon = tied[0] || null;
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

    return { allMons, owned, unlockedCount, shinyCount, entries, byKey, doable, eligible, missingShinies, blocked, recommendations, mergedRecommendations, histStats, monFit, cross, catchMaps, shinyMaps, knownMaps, forcedMap, cIdx };
  }
  state.analyzeLeague = analyzeLeague;

  // Recursive dynamic roadmap builder for ANY user target (Unlock <Mon>, Shiny <Mon>, All League, All Shinies, or Custom)
  // Returns { done, title, pct, next, choices: [top1, alt2, alt3], steps } — Auto-Run always picks choices[0] (next).
  function buildRoadmap(goal, data) {
    const g = goal || { kind: 'all_league', key: '', label: 'Complete The League' };
    const steps = [];
    const choices = [];
    const nextAction = (playMon, title, sub, tunePayload, tags = [], meta = {}) => {
      const eq = Array.isArray(meta.equalMons) && meta.equalMons.length ? [...new Set(meta.equalMons.filter(Boolean))] : (playMon && !/any\s*(unlocked\s*)?partner/i.test(playMon) ? [playMon] : []);
      const tp = tunePayload ? { ...tunePayload, equalPartners: (Array.isArray(tunePayload.equalPartners) && tunePayload.equalPartners.length ? tunePayload.equalPartners : eq) } : null;
      return { playMon, title, sub, tunePayload: tp, tags, ...meta, equalMons: eq };
    };
    const pushChoice = (act) => {
      if (!act) return;
      const playK = normId(act.playMon || '');
      const chSig = act.eqKey || (act.stacked?.length ? `${normId(act.tunePayload?.map || '')}|${act.tunePayload?.diff || ''}|${act.stacked.map((x) => x.key).sort().join(',')}` : '');
      // Merge choices handled equally by multiple Pokémon (same challenge set, map, & difficulty) OR same Play Pokémon!
      const existing = (chSig && choices.find((c) => {
        const cs = c.eqKey || (c.stacked?.length ? `${normId(c.tunePayload?.map || '')}|${c.tunePayload?.diff || ''}|${c.stacked.map((x) => x.key).sort().join(',')}` : '');
        return cs && cs === chSig;
      })) || (playK ? choices.find((c) => normId(c.playMon || '') === playK) : null);
      if (existing) {
        // Merge equal Pokémon names into the existing choice
        const addMons = act.equalMons?.length ? act.equalMons : (act.playMon && !/any\s*(unlocked\s*)?partner/i.test(act.playMon) ? [act.playMon] : []);
        if (!Array.isArray(existing.equalMons)) existing.equalMons = existing.playMon ? [existing.playMon] : [];
        for (const mn of addMons) if (mn && !existing.equalMons.includes(mn)) existing.equalMons.push(mn);
        if (existing.tunePayload) existing.tunePayload.equalPartners = [...existing.equalMons];
        // Merge extra goals/overlaps into the existing choice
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
    // Group doable challenges by their equal-partner set (or recommended Play Pokémon) for clean, non-repetitive timeline rows!
    const groupDoableByPlay = (chList, maxGroups = Infinity) => {
      const byPlay = new Map();
      for (const ch of (chList || [])) {
        const eqNames = (ch.bestMons?.length ? ch.bestMons.map((m) => m.name) : (ch.bestMon?.name ? [ch.bestMon.name] : [])).filter(Boolean);
        const playName = eqNames[0] || data.recommendations[0]?.mon.name || 'Any partner';
        const pk = eqNames.length > 1 ? `eq:${eqNames.map(normId).sort().join(',')}` : (normId(playName) || 'any');
        if (!byPlay.has(pk)) byPlay.set(pk, { playName, equalMons: eqNames.length ? eqNames : [playName], list: [], score: 0 });
        const ent = byPlay.get(pk);
        ent.list.push(ch);
        ent.score += 10 + (ch.chainValue || 0) * 3 + (ch.mon.max > 0 ? Math.round((ch.mon.cur / ch.mon.max) * 5) : 0);
      }
      return [...byPlay.values()]
        .sort((a, b) => (b.list.length - a.list.length) || (b.score - a.score) || a.playName.localeCompare(b.playName))
        .slice(0, maxGroups)
        .map(({ playName, equalMons, list }) => {
          const primary = list[0];
          const names = list.map((x) => x.mon.name);
          const playLbl = equalMons.length > 1 ? `${playName} (+${equalMons.length - 1} equal)` : playName;
          const titleTxt = names.length > 1
            ? `Play ${playLbl} → ${names.slice(0, 2).join(', ')}${names.length > 2 ? ` +${names.length - 2}` : ''}`
            : `Play ${playLbl} → Unlock ${primary.mon.name}`;
          const eqSub = equalMons.length > 1 ? `Equal Pokémon: ${equalMons.slice(0, 5).join(', ')}${equalMons.length > 5 ? ` +${equalMons.length - 5}` : ''} · ` : '';
          const subTxt = eqSub + (list.length > 1
            ? `${list.length} unlocks in one run · All: ${names.join(', ')}`
            : (primary.mon.reqText || 'Doable right now'));
          const combinedCh = {
            ...primary,
            bestMon: primary.bestMon || { name: playName },
            bestMons: primary.bestMons?.length ? primary.bestMons : [{ name: playName }],
            mon: { ...primary.mon, name: list.length > 1 ? `${playName} (${list.length} unlocks)` : primary.mon.name, reqText: subTxt },
            p: {
              ...primary.p,
              tags: [...new Set(list.flatMap((x) => x.p.tags || []))],
              reqTypes: [...new Set(list.flatMap((x) => x.p.reqTypes || []))],
              oneRun: list.some((x) => x.p.oneRun),
            },
          };
          return { state: 'now', phase: list.length > 1 ? `${list.length}× NOW` : 'NOW', title: titleTxt, sub: subTxt, mon: primary.mon, ch: combinedCh, groupedList: list, equalMons };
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
        map: x.ch.p.reqMap || '',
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
      const eqMons = Array.isArray(rec.equalMons) && rec.equalMons.length ? rec.equalMons : [rec.mon.name];
      const recCapWant = top.map((x) => x.ch.p.reqCaptureMonNames?.[0]).find(Boolean) || '';
      return nextAction(
        rec.mon.name,
        overlaps.length > 1 ? `Unlock ${overlaps.slice(0, 2).join(', ')}${overlaps.length > 2 ? ` +${overlaps.length - 2}` : ''}` : `Unlock ${primary.mon.name}`,
        (sharedLine || primary.mon.reqText || 'Advance top stacked challenges') + dustLine,
        { name: `${rec.mon.name} (${rec.matched.length} unlocks)`, partner: rec.mon.name, equalPartners: eqMons, map: mapTag, diff: diffTag, wantedMon: recCapWant, reqText: [mapTag, diffTag, primary.mon.reqText].filter(Boolean).join(' · '), tags: [...new Set(top.flatMap((x) => x.ch.p.tags))], types: [...new Set([...(rec.mon.types || []), ...top.flatMap((x) => x.ch.p.reqTypes)])], oneRun: top.some((x) => x.ch.p.oneRun), goalMode: primary.p.goalMode, targets: hudTargets, totalStacked: rec.matched.length },
        [reasonTag || `${rec.matched.length} stacked`, ...(eqMons.length > 1 ? [`${eqMons.length} equal`] : []), ...(diffTag ? [diffTag] : []), ...(mapTag ? [mapTag] : []), ...(rec.bonusDust ? [`⭐ +${rec.bonusDust.totalDust || rec.bonusDust.count} Dust`] : []), ...(buildNeedHit ? [`🔧 Build Teacher`] : []), ...(rec.buildInfo?.complete ? ['🔧 Build ✓'] : []), ...(rec.sharedCriteria?.slice(0, 2) || []), ...(rec.needsShiny ? ['No Shiny'] : [])].filter(Boolean),
        { mon: primary.mon, rec, wantedMon: recCapWant, eqKey: rec.eqKey || '', equalMons: eqMons, stacked: rec.matched.map((x) => x.ch), sharedCriteria: rec.sharedCriteria || [], buildInfo: rec.buildInfo, bonusDust: rec.bonusDust, reason: reasonTag || `${rec.matched.length} goals in 1 run` }
      );
    };
    const makeChChoice = (ch, suffix = '', reasonTag = '') => {
      if (!ch) return null;
      const eqMons = ch.bestMons?.length ? ch.bestMons.map((m) => m.name) : (ch.bestMon?.name ? [ch.bestMon.name] : (data.recommendations[0]?.equalMons || [data.recommendations[0]?.mon.name].filter(Boolean)));
      const bestP = eqMons[0] || 'Any partner';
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
      const chCapWant = ch.p.reqCaptureMonNames?.[0] || '';
      return nextAction(
        bestP,
        `Unlock ${ch.mon.name}${suffix}`,
        (ch.mon.reqText || 'Complete unlock challenge') + (bonus.length ? ` · Stacks: ${bonus.join(', ')}` : ''),
        { name: `${ch.mon.name}${suffix}`, partner: bestP, equalPartners: eqMons, map: ch.p.reqMap || '', diff: ch.p.reqDiff || '', wantedMon: chCapWant, reqText: ch.mon.reqText, tags: ch.p.tags, types: ch.p.reqTypes, oneRun: ch.p.oneRun, goalMode: ch.p.goalMode, targets: hudTargets },
        [reasonTag, ...(eqMons.length > 1 ? [`${eqMons.length} equal`] : []), ...(ch.buildNeed ? [`🔧 For ${ch.buildNeed.usedBy[0]}`] : []), ...(ch.p.reqMap ? [ch.p.reqMap] : []), ...(ch.p.reqDiff ? [ch.p.reqDiff] : []), ...(ch.p.oneRun ? ['One-Run'] : []), ...(ch.synergies?.length ? [`Stacks +${ch.synergies.length}`] : []), ...(ch.chainValue > 1 ? [`Unblocks +${ch.chainValue}`] : [])].filter(Boolean),
        { mon: ch.mon, ch, wantedMon: chCapWant, equalMons: eqMons, stacked: [ch], sharedCriteria: ch.synergies?.[0]?.shared || [], buildInfo: rec?.buildInfo || null, reason: reasonTag || (ch.chainValue > 1 ? `Chain +${ch.chainValue}` : 'Direct unlock') }
      );
    };
    // Build Progression Timeline steps that surface true multi-challenge STACKED runs first, then remaining 1x steps!
    const stackedChoices = [];
    const pushStackedChoice = (act, stackSig = '') => {
      if (!act || !((act.stacked?.length || 0) >= 2)) return;
      const sig = stackSig || act.stackSig || act.eqKey || `${normId(act.playMon || '')}|${act.stacked.map((x) => x.key).sort().join(',')}`;
      if (stackedChoices.some((c) => c.stackSig === sig)) return;
      stackedChoices.push({ ...act, stackSig: sig });
    };
    const buildStackedTimelineSteps = (chList, opts = {}) => {
      const { phaseOverride = '', allowExtraStack = false } = opts;
      const list = Array.isArray(chList) ? chList.filter(Boolean) : [];
      if (!list.length) return [];
      const out = [];
      const recSource = (data.mergedRecommendations && data.mergedRecommendations.length) ? data.mergedRecommendations : (data.recommendations || []);
      if (!allowExtraStack) {
        // Greedily extract multi-challenge stacked runs (>=2 challenges in 1 run) from real recommendation clusters
        const remaining = new Map(list.map((c) => [c.key, c]));
        const usedRecKeys = new Set();
        while (remaining.size >= 2) {
          let bestRec = null, bestCov = null, bestRank = 0;
          for (const rec of recSource) {
            const rk = rec.eqKey || rec.key;
            if (usedRecKeys.has(rk)) continue;
            const cov = (rec.matched || []).map((x) => x.ch).filter((ch) => remaining.has(ch.key));
            if (cov.length < 2) continue;
            const rank = cov.length * 1000 + (rec.matched?.length || 0) * 15 + (rec.totalScore || 0);
            if (rank > bestRank) { bestRank = rank; bestRec = rec; bestCov = cov; }
          }
          if (!bestRec || !bestCov) break;
          usedRecKeys.add(bestRec.eqKey || bestRec.key);
          for (const ch of bestCov) remaining.delete(ch.key);
          const recChoice = makeRecChoice(bestRec, `${bestCov.length}× Stacked`);
          const eqMons = Array.isArray(bestRec.equalMons) && bestRec.equalMons.length ? bestRec.equalMons : [bestRec.mon.name];
          const playLbl = eqMons.length > 1 ? `${bestRec.mon.name} (+${eqMons.length - 1} equal)` : bestRec.mon.name;
          const names = bestCov.map((x) => x.mon.name);
          const mapTag = bestRec.bestMap || bestCov.find((x) => x.p.reqMap)?.p.reqMap || '';
          const diffTag = bestRec.bestDiff || bestCov.find((x) => x.p.reqDiff)?.p.reqDiff || '';
          const stackSig = `stack:${normId(mapTag)}|${diffTag}|${bestCov.map((x) => x.key).sort().join(',')}`;
          const sharedPart = bestRec.sharedCriteria?.length ? `${bestRec.sharedCriteria.slice(0, 2).join(' · ')} · ` : '';
          const dustPart = bestRec.bonusDust ? ` · ⭐ +${bestRec.bonusDust.totalDust || bestRec.bonusDust.count} Dust` : '';
          const primary = bestCov[0];
          const covTargets = bestCov.slice(0, 12).map((x) => ({
            id: `league:${x.key}`,
            kind: 'league',
            name: x.mon.name,
            reqText: x.mon.reqText || 'Complete unlock challenge',
            cur: x.mon.cur || 0,
            max: x.mon.max || 0,
            oneRun: !!x.p.oneRun,
            tags: x.p.tags || [],
            types: x.p.reqTypes || [],
            goalMode: x.p.goalMode || 'auto',
            map: x.p.reqMap || '',
          }));
          if (bestRec.bonusDust?.topNames?.length) {
            covTargets.push({
              id: `dust:${normId(bestRec.bonusDust.topNames[0])}`,
              kind: 'dust',
              name: bestRec.bonusDust.topNames[0] + (bestRec.bonusDust.count > 1 ? ` +${bestRec.bonusDust.count - 1}` : ''),
              reqText: `Double-dip Stardust achievement${bestRec.bonusDust.count > 1 ? 's' : ''}`,
              dust: bestRec.bonusDust.totalDust || 0,
              cur: 0, max: 0, tags: [], types: [], goalMode: 'stardust',
            });
          }
          const stepTp = recChoice?.tunePayload
            ? {
                ...recChoice.tunePayload,
                name: `${bestRec.mon.name} (${bestCov.length} stacked)`,
                map: mapTag || recChoice.tunePayload.map || '',
                diff: diffTag || recChoice.tunePayload.diff || '',
                targets: covTargets,
                totalStacked: bestCov.length,
              }
            : null;
          const stepChoice = recChoice ? { ...recChoice, tunePayload: stepTp, stackSig, stacked: bestCov } : null;
          if (stepChoice) pushStackedChoice(stepChoice, stackSig);
          const combinedCh = {
            ...primary,
            bestMon: bestRec.mon,
            bestMons: eqMons.map((nm) => ({ name: nm })),
            mon: { ...primary.mon, name: `${bestRec.mon.name} (${bestCov.length} stacked)`, reqText: `${sharedPart}Stacks ${bestCov.length} unlocks: ${names.join(', ')}${dustPart}` },
            p: {
              ...primary.p,
              reqMap: mapTag || primary.p.reqMap || '',
              reqDiff: diffTag || primary.p.reqDiff || '',
              tags: [...new Set(bestCov.flatMap((x) => x.p.tags || []))],
              reqTypes: [...new Set([...(bestRec.mon.types || []), ...bestCov.flatMap((x) => x.p.reqTypes || [])])],
              oneRun: bestCov.some((x) => x.p.oneRun),
            },
          };
          out.push({
            state: 'now',
            phase: phaseOverride || `${bestCov.length}× STACK`,
            isStacked: true,
            stackCount: bestCov.length,
            stackSig,
            playMon: bestRec.mon.name,
            equalMons: eqMons,
            map: mapTag,
            diff: diffTag,
            sharedCriteria: bestRec.sharedCriteria || [],
            bonusDust: bestRec.bonusDust || null,
            title: `Play ${playLbl} → ${names.slice(0, 2).join(', ')}${names.length > 2 ? ` +${names.length - 2}` : ''}`,
            sub: `${sharedPart}${bestCov.length} stacked in 1 run: ${names.join(', ')}${dustPart}`,
            mon: primary.mon,
            ch: combinedCh,
            groupedList: bestCov,
            tunePayload: stepChoice?.tunePayload || null,
            choice: stepChoice,
          });
        }
        for (const grpStep of groupDoableByPlay([...remaining.values()], Infinity)) {
          const isGrpStack = (grpStep.groupedList?.length || 0) >= 2;
          if (isGrpStack) {
            const gSig = `stack:${normId(grpStep.ch?.p?.reqMap || '')}|${grpStep.ch?.p?.reqDiff || ''}|${grpStep.groupedList.map((x) => x.key).sort().join(',')}`;
            const gPrimary = grpStep.groupedList[0];
            const gPlay = grpStep.equalMons?.[0] || gPrimary.bestMon?.name || 'Any partner';
            const gTargets = grpStep.groupedList.slice(0, 12).map((x) => ({ id: `league:${x.key}`, kind: 'league', name: x.mon.name, reqText: x.mon.reqText || '', cur: x.mon.cur || 0, max: x.mon.max || 0, oneRun: !!x.p.oneRun, tags: x.p.tags || [], types: x.p.reqTypes || [], goalMode: x.p.goalMode || 'auto', map: x.p.reqMap || '' }));
            const gTp = { name: `${gPlay} (${grpStep.groupedList.length} unlocks)`, partner: gPlay, equalPartners: grpStep.equalMons || [gPlay], map: grpStep.ch?.p?.reqMap || '', diff: grpStep.ch?.p?.reqDiff || '', wantedMon: grpStep.groupedList.map((x) => x.p.reqCaptureMonNames?.[0]).find(Boolean) || '', reqText: grpStep.sub, tags: grpStep.ch?.p?.tags || [], types: grpStep.ch?.p?.reqTypes || [], oneRun: !!grpStep.ch?.p?.oneRun, goalMode: gPrimary.p.goalMode || 'auto', targets: gTargets, totalStacked: grpStep.groupedList.length };
            const gChoice = nextAction(gPlay, grpStep.title.replace(/^Play\s+[^→]+→\s*/i, 'Unlock '), grpStep.sub, gTp, [`${grpStep.groupedList.length}× Stacked`], { mon: gPrimary.mon, equalMons: grpStep.equalMons, stacked: grpStep.groupedList, stackSig: gSig });
            pushStackedChoice(gChoice, gSig);
            out.push({ ...grpStep, phase: phaseOverride || `${grpStep.groupedList.length}× STACK`, isStacked: true, stackCount: grpStep.groupedList.length, stackSig: gSig, playMon: gPlay, map: gTp.map, diff: gTp.diff, tunePayload: gTp, choice: gChoice });
          } else {
            out.push(phaseOverride ? { ...grpStep, phase: phaseOverride } : grpStep);
          }
        }
        return out;
      }
      // Specific Pokémon roadmap: keep prerequisites front-and-center AND surface bonus challenges that stack in the same run!
      for (const grpStep of groupDoableByPlay(list, Infinity)) {
        const gPlay = grpStep.equalMons?.[0] || grpStep.ch?.bestMon?.name || '';
        const baseKeys = new Set((grpStep.groupedList || []).map((x) => x.key));
        const baseMap = grpStep.ch?.p?.reqMap || '';
        const baseDiff = grpStep.ch?.p?.reqDiff || '';
        const rec = gPlay ? (data.recommendations || []).find((r) => normId(r.mon.name) === normId(gPlay)) : null;
        const extras = rec
          ? (rec.matched || []).map((x) => x.ch).filter((ch) => !baseKeys.has(ch.key)
            && (!baseMap || !ch.p.reqMap || normId(ch.p.reqMap) === normId(baseMap))
            && (!baseDiff || !ch.p.reqDiff || ch.p.reqDiff === baseDiff))
          : [];
        const fullList = [...(grpStep.groupedList || []), ...extras];
        if (fullList.length >= 2) {
          const mapTag = baseMap || rec?.bestMap || fullList.find((x) => x.p.reqMap)?.p.reqMap || '';
          const diffTag = baseDiff || rec?.bestDiff || fullList.find((x) => x.p.reqDiff)?.p.reqDiff || '';
          const sSig = `stack:${normId(mapTag)}|${diffTag}|${fullList.map((x) => x.key).sort().join(',')}`;
          const tList = fullList.slice(0, 12).map((x) => ({ id: `league:${x.key}`, kind: 'league', name: x.mon.name, reqText: x.mon.reqText || '', cur: x.mon.cur || 0, max: x.mon.max || 0, oneRun: !!x.p.oneRun, tags: x.p.tags || [], types: x.p.reqTypes || [], goalMode: x.p.goalMode || 'auto', map: x.p.reqMap || '' }));
          const gTp = { name: `${gPlay} (${fullList.length} stacked)`, partner: gPlay, equalPartners: grpStep.equalMons || [gPlay], map: mapTag, diff: diffTag, wantedMon: fullList.map((x) => x.p.reqCaptureMonNames?.[0]).find(Boolean) || '', reqText: grpStep.sub, tags: [...new Set(fullList.flatMap((x) => x.p.tags || []))], types: [...new Set(fullList.flatMap((x) => x.p.reqTypes || []))], oneRun: fullList.some((x) => x.p.oneRun), goalMode: fullList[0].p.goalMode || 'auto', targets: tList, totalStacked: fullList.length };
          const extraNote = extras.length ? ` · Also stacks: ${extras.slice(0, 3).map((x) => x.mon.name).join(', ')}${extras.length > 3 ? ` +${extras.length - 3}` : ''}` : '';
          const gChoice = nextAction(gPlay, grpStep.title.replace(/^Play\s+[^→]+→\s*/i, 'Unlock '), grpStep.sub + extraNote, gTp, [`${fullList.length}× Stacked`], { mon: fullList[0].mon, equalMons: grpStep.equalMons, stacked: fullList, stackSig: sSig });
          pushStackedChoice(gChoice, sSig);
          out.push({
            ...grpStep,
            phase: phaseOverride || `${fullList.length}× STACK`,
            isStacked: true,
            stackCount: fullList.length,
            stackSig: sSig,
            playMon: gPlay,
            map: mapTag,
            diff: diffTag,
            bonusStacked: extras,
            bonusDust: rec?.bonusDust || null,
            sub: grpStep.sub + extraNote,
            groupedList: fullList,
            tunePayload: gTp,
            choice: gChoice,
          });
        } else {
          out.push(phaseOverride ? { ...grpStep, phase: phaseOverride } : grpStep);
        }
      }
      return out;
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
      const shinyEq = shinyRecs.length ? shinyRecs.map((r) => r.mon.name) : (topRec?.equalMons || data.owned.map((m) => m.name));
      pushChoice(nextAction(
        topRec?.mon.name || 'Any unlocked partner',
        data.eligible.length
          ? `Catch ${data.eligible[0].mon.name} & Hunt Shinies${shinyMapName ? ` on ${shinyMapName}` : ''}`
          : (shinyMapName ? `Shiny Hunt on ${shinyMapName} (${bestShinyMap.mons.length} missing)` : `Shiny Hunt (${data.missingShinies.length} missing)`),
        `Maximize Luck + Stay at Portal + Rifts.${shinyMapName ? ` Top Shiny map: ${shinyMapName} (${shinyMapList}${bestShinyMap.mons.length > 3 ? ` +${bestShinyMap.mons.length - 3}` : ''}).` : ''}${topRec?.matched.length ? ` Bonus: advances ${topRec.matched.length} unlock(s).` : ''}`,
        { name: shinyMapName ? `Shiny Hunt (${shinyMapName})` : 'All Shinies Hunt', partner: topRec?.mon.name || '', equalPartners: shinyEq, map: shinyMapName, wantedMon: shinyWanted, reqText: shinyMapName ? `Luck + Capture on ${shinyMapName} (${shinyMapList})` : 'Luck + Capture + Stay at Portal', tags: ['catch', 'shiny'], types: [], oneRun: false, goalMode: 'catch', targets: shinyHudTargets },
        [...(shinyMapName ? [`Map: ${shinyMapName}`] : []), ...(shinyEq.length > 1 ? [`${shinyEq.length} equal`] : []), 'Luck + Catch', 'Stay at Portal'],
        { catchMap: shinyMapName, wantedMon: shinyWanted, equalMons: shinyEq }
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
      for (const grpStep of buildStackedTimelineSteps(data.doable)) steps.push(grpStep.isStacked ? grpStep : { ...grpStep, phase: 'UNLOCK' });
      for (const blk of data.blocked) steps.push({ state: 'later', phase: 'LATER', title: `🔒 ${blk.mon.name}`, sub: `${blk.mon.reqText || 'Locked'} · Needs: ${blk.blockers.join(', ')}`, mon: blk.mon, targetKey: blk.key, targetName: blk.mon.name });
      return { done: false, title: `All Shinies (${data.shinyCount}/${data.allMons.length})`, pct, cur: data.shinyCount, max: data.allMons.length, next: choices[0] || null, choices, stackedChoices, steps };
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
        const catchEq = topRec?.equalMons?.length ? topRec.equalMons : data.owned.map((m) => m.name);
        pushChoice(nextAction(
          topRec?.mon.name || 'Any partner',
          catchMapName ? `Catch ${el0.mon.name}${catchCountOnMap > 1 ? ` +${catchCountOnMap - 1}` : ''} on ${catchMapName}` : `Catch ${el0.mon.name} (Ready Now!)`,
          `${data.eligible.length} ready to catch${catchMapName ? ` · Best map: ${catchMapName} (${catchNamesOnMap})` : ' — encounter & catch in a solo run.'}`,
          { name: `Catch ${el0.mon.name}`, partner: topRec?.mon.name || '', equalPartners: catchEq, map: catchMapName, wantedMon: el0.mon.name, reqText: catchMapName ? `Ready to catch on ${catchMapName}` : 'Ready to catch in solo run', tags: ['catch'], types: el0.mon.types || [], oneRun: false, goalMode: 'catch', targets: catchTargets },
          ['Ready to Catch', ...(catchMapName ? [`Map: ${catchMapName}`] : []), ...(catchEq.length > 1 ? [`${catchEq.length} equal`] : []), 'Luck'],
          { mon: el0.mon, wantedMon: el0.mon.name, catchMap: catchMapName, equalMons: catchEq }
        ));
      }
      for (const rec of (data.mergedRecommendations || data.recommendations).slice(0, 12)) {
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
      for (const grpStep of buildStackedTimelineSteps(data.doable)) steps.push(grpStep);
      const sortedBlocked = [...data.blocked].sort((a, b) => (a.blockers.length - b.blockers.length) || a.mon.name.localeCompare(b.mon.name));
      for (const blk of sortedBlocked) steps.push({ state: 'later', phase: 'LATER', title: `🔒 ${blk.mon.name}`, sub: `${blk.mon.reqText || 'Locked'} · Needs: ${blk.blockers.join(', ')}`, mon: blk.mon, targetKey: blk.key, targetName: blk.mon.name });
      return { done: false, title: `Complete The League (${data.unlockedCount}/${data.allMons.length})`, pct, cur: data.unlockedCount, max: data.allMons.length, next: choices[0] || null, choices, stackedChoices, steps };
    }

    if (g.kind === 'custom') {
      const fakeMon = { id: 'custom', name: g.label || 'Custom Target', reqText: g.label || '', types: [] };
      const p = parseChallenge(fakeMon, data.allMons);
      const ranked = data.owned.map((m) => ({ m, f: data.monFit(m, { p, mon: fakeMon }) })).sort((a, b) => b.f.pts - a.f.pts);
      // Group equally-scoring Pokémon for custom goals into a single choice
      const customGroups = [];
      for (const cand of ranked) {
        const last = customGroups[customGroups.length - 1];
        if (last && last.pts === cand.f.pts) last.mons.push(cand.m);
        else customGroups.push({ pts: cand.f.pts, mons: [cand.m] });
      }
      for (const [idx, grp] of customGroups.slice(0, 3).entries()) {
        const eqNames = grp.mons.map((m) => m.name);
        pushChoice(nextAction(eqNames[0], g.label || 'Custom Goal',
          `Mode: ${p.goalMode}${p.reqTypes.length ? ' · Types: ' + p.reqTypes.map(titleCase).join('/') : ''}${p.reqMap ? ' · Map: ' + p.reqMap : ''}`,
          { name: `${g.label || 'Custom Goal'} (${eqNames[0]})`, partner: eqNames[0], equalPartners: eqNames, map: p.reqMap || '', diff: p.reqDiff || '', reqText: g.label || '', tags: p.tags, types: p.reqTypes, oneRun: p.oneRun, goalMode: p.goalMode },
          [idx === 0 ? 'Best Fit' : 'Alt Fit', ...(eqNames.length > 1 ? [`${eqNames.length} equal`] : []), p.goalMode, ...(p.oneRun ? ['One-Run'] : [])],
          { equalMons: eqNames }));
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
      const elMap = el0.mon.habitats?.[0] || '';
      pushChoice(nextAction(bestP, `Catch ${el0.mon.name} (Challenge Done!)`,
        el0.key === entry.key ? `${targetName} is eligible right now${elMap ? ` on ${elMap}` : ''} — catch it in a solo run!` : `Catching ${el0.mon.name}${elMap ? ` on ${elMap}` : ''} directly unblocks ${targetName}.`,
        { name: `Catch ${el0.mon.name} → ${title}`, partner: bestP, map: elMap, wantedMon: el0.mon.name, reqText: `Catch eligible ${el0.mon.name}${elMap ? ` on ${elMap}` : ''}`, tags: ['catch'], types: el0.mon.types || [], oneRun: false, goalMode: 'catch', targets: [{ id: `catch:${el0.key}`, kind: 'catch', name: el0.mon.name, reqText: elMap ? `Ready to catch · Lives in ${el0.mon.habitats.join(', ')}` : 'Ready to catch in solo run', cur: 1, max: 1, tags: ['catch'], types: el0.mon.types || [], goalMode: 'catch' }] },
        ['Ready to Catch', ...(elMap ? [`Map: ${elMap}`] : []), 'Luck'], { mon: el0.mon, wantedMon: el0.mon.name, catchMap: elMap }));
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
    for (const grpStep of buildStackedTimelineSteps(leafDoable, { allowExtraStack: true })) steps.push(grpStep);
    if (needMoreMembers > 0) {
      steps.push({ state: 'now', phase: 'COUNT', title: `Need ${needMoreMembers} more League member${needMoreMembers === 1 ? '' : 's'}`, sub: 'Any of the following runs below advance your League count:' });
      for (const grpStep of buildStackedTimelineSteps(countHelpers)) steps.push(grpStep.isStacked ? grpStep : { ...grpStep, phase: 'NEXT' });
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
    return { done: false, title, pct: Math.min(99, directPct), cur: entry.mon.max > 0 ? entry.mon.cur : doneSteps, max: entry.mon.max > 0 ? entry.mon.max : totalSteps, next: choices[0] || null, choices, stackedChoices, steps };
  }

