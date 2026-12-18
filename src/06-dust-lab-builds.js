  // ==================== Achievement & Stardust Planner (Zero Hardcoding) ====================
  function upsertAch(cache, patch) {
    if (!cache.achs) cache.achs = {};
    const rawTxt = `${patch.name || ''} ${patch.desc || ''}`;
    if (/\btop\s*100\b|badge,\s*frame\s+and\s+stardust|#1\s*[·•]\s*#2/i.test(rawTxt)) return false;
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
    // Exclude tab/filter/nav bars (but allow pill-styled action buttons!)
    if (/\btab\b|\bfilter\b|\bheader\b|\bhdr\b|\bnav\b|\bcat\b/.test(cls) || b.getAttribute('role') === 'tab') return false;
    const rawT = (b.innerText || '').replace(/\s+/g, ' ').trim();
    if (!rawT || rawT.length > 48) return false;
    if (/\b(to\s*claim|por\s*reclamar|待领取|unclaimed|claimed|reclamado|已领取|auto[-\s]*claim|change|reroll|swap)\b/i.test(rawT)) return false;
    const cleanT = rawT.replace(/^[\s✦✧✨⭐🌟★🎁🏆🎉•·+\-!]+/, '').trim();
    return /^(claim|reclamar|领取|collect)(\s+all|\s*\(\d+\)|\s*\+?\d[\d,]*.*|\s*reward.*|\s*prize.*|\s*premio.*|\s*gift.*|\s*bonus.*|\s*dust.*|\s*stardust.*|!|$)/i.test(cleanT);
  }

  function findClaimableAchButtons(scope = document) {
    const out = [];
    const seen = new Set();
    try {
      (scope || document).querySelectorAll('button, [role="button"]').forEach((b) => {
        if (!seen.has(b) && isRealClaimBtn(b)) { seen.add(b); out.push(b); }
      });
    } catch {}
    // Prioritize "Claim All" buttons first so one click claims everything when available
    out.sort((a, b) => {
      const aAll = /\b(claim\s*all|collect\s*all|reclamar\s*todo|全部领取|一键领取)\b/i.test(a.innerText || '') ? 1 : 0;
      const bAll = /\b(claim\s*all|collect\s*all|reclamar\s*todo|全部领取|一键领取)\b/i.test(b.innerText || '') ? 1 : 0;
      return bAll - aAll;
    });
    return out;
  }

  function findAchToClaimTabDOM(root = null) {
    const scope = root || findAchContainer();
    if (!scope) return null;
    try {
      const scopeRect = scope.getBoundingClientRect();
      const els = [...scope.querySelectorAll('button, [role="tab"]')].filter((el) => {
        if (!el.offsetParent || el.disabled || el.closest('#pb-bot, #pb-league')) return false;
        const r = el.getBoundingClientRect();
        if (r.width < 28 || r.width > 220 || r.height < 18 || r.height > 54) return false;
        if (r.top > scopeRect.top + Math.min(280, scopeRect.height * 0.45)) return false;
        const t = (el.innerText || '').replace(/\s+/g, ' ').trim();
        return /\b(to\s*claim|claimable|ready|unclaimed|por\s*reclamar)\b|待领取|可领取/i.test(t) && !/\bclaim\s*all\b/i.test(t);
      });
      return els[0] || null;
    } catch { return null; }
  }

  function findAchContainer() {
    try {
      if (document.querySelector('button.mm-item.play')?.offsetParent) return null;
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

  function isTasksScreenOpen() {
    try {
      const txt = String(document.body?.innerText || '');
      return /\btasks\s+of\s+the\s+day\b|\btasks\s+of\s+week\b|\bprize\s+of\s+the\s+day\b|\bprize\s+of\s+the\s+week\b/i.test(txt);
    } catch { return false; }
  }

  function harvestTasksDOM(cache) {
    if (!isTasksScreenOpen()) return 0;
    let hits = 0;
    const seen = new Set();
    const TASK_TIER_RE = /^(?:easy|medium|hard|perseverance|feat|challenge|daily|weekly|fácil|medio|difícil)\s+/i;
    try {
      const nodes = [...document.querySelectorAll('div, li, article, section')];
      for (const el of nodes) {
        if (!el.offsetParent || el.closest('#pb-bot, #pb-league')) continue;
        const r = el.getBoundingClientRect();
        if (r.width < 180 || r.width > 720 || r.height < 40 || r.height > 190) continue;
        const txt = (el.innerText || '').trim();
        if (txt.length < 12 || txt.length > 360) continue;
        if (/tasks\s+of\s+the\s+day|tasks\s+of\s+week|comes\s+back\s+every\s+day/i.test(txt)) continue;
        // Must look like a task row (has progress pair, +dust, or Done!/Completed)
        const hasProg = /(\d[\d,]*)\s*\/\s*(\d[\d,]*)/.test(txt);
        const hasDust = /\+\s*(\d[\d,]*)/.test(txt);
        const hasDone = /\bdone!\b|completed\s+and\s+claimed/i.test(txt);
        if (!hasProg && !hasDust && !hasDone) continue;
        // Skip parent wrappers containing multiple task rows
        const childRows = [...el.children].filter((ch) => {
          const ct = (ch.innerText || '').trim();
          return ct.length >= 12 && (/\d+\s*\/\s*\d+/.test(ct) || /\+\s*\d+/.test(ct));
        });
        if (childRows.length >= 2) continue;
        const lines = txt.split(/\n/).map((l) => l.trim()).filter(Boolean);
        if (lines.length < 2) continue;
        const isPrize = /prize\s+of\s+the\s+(?:day|week)/i.test(txt);
        const dustM = /\+\s*(\d[\d,]*)/.exec(txt);
        const dust = dustM ? +dustM[1].replace(/,/g, '') : 0;
        const pm = /(\d[\d,]*)\s*\/\s*(\d[\d,]*)/.exec(txt);
        const cur = pm ? +pm[1].replace(/,/g, '') : undefined;
        const max = pm ? +pm[2].replace(/,/g, '') : undefined;
        const claimBtn = [...el.querySelectorAll('button, [role="button"]')].find(isRealClaimBtn);
        const claimable = !!claimBtn;
        const claimed = /\bclaimed\b|\bdone!\b/i.test(txt);
        const done = claimed || claimable || (max > 0 && cur >= max);
        // Extract clean title (strip EASY / MEDIUM / HARD / PERSEVERANCE / FEAT / CHALLENGE prefix)
        let title = '';
        for (const l of lines) {
          if (/^(?:easy|medium|hard|perseverance|feat|challenge|change|done!|claim(?:\s+prize!?)?|stardust|bag|\+\d[\d,]*|\d+\/\d+)$/i.test(l)) continue;
          title = l.replace(TASK_TIER_RE, '').replace(/[✓✔🔒✨★☆⭐🌟✦✧]/g, '').trim();
          if (title.length >= 2) break;
        }
        if (!title || title.length > 64 || seen.has(normId(title))) continue;
        seen.add(normId(title));
        const desc = lines
          .filter((l) => l !== title && !l.endsWith(title) && !/^(?:easy|medium|hard|perseverance|feat|challenge|change|done!|claim(?:\s+prize!?)?|stardust|bag|\+\d[\d,]*|\d+\/\d+)$/i.test(l))
          .join(' · ').slice(0, 200);
        const taskName = isPrize ? title : `[Task] ${title}`;
        if (upsertAch(cache, { id: `task_${normId(title)}`, name: taskName, desc: desc || title, dust: dust || undefined, cur, max, done, claimed, claimable })) hits++;
      }
    } catch {}
    return hits;
  }

  function harvestAchDOM(cache) {
    if (isTasksScreenOpen()) return harvestTasksDOM(cache);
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
      let bestPts = 0, tiedMons = [];
      for (const avail of (leagueData?.owned || [])) {
        const f = leagueData.monFit(avail, { p, mon: fakeMon });
        if (f.pts > bestPts) { bestPts = f.pts; tiedMons = [avail]; }
        else if (f.pts > 0 && f.pts === bestPts) tiedMons.push(avail);
      }
      const bestMon = tiedMons[0] || null;
      return { ach: a, key, p, missingPartners, pct, status, valueScore, bestMon, bestMons: tiedMons, muted };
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

    // Merge / group Dust runs handled equally by multiple Pokémon (same matched achievements, map, & diff)
    const eqDustGroups = new Map();
    const mergedDustRuns = [];
    for (const r of dustRuns) {
      const mSig = r.matched.map((x) => x.it.key).sort().join(',');
      const eqKey = `${normId(r.bestMap || '')}|${r.bestDiff || ''}|${r.totalDust}|${mSig}`;
      if (!eqDustGroups.has(eqKey)) {
        const grp = { ...r, eqKey, equalMons: [r.mon.name] };
        eqDustGroups.set(eqKey, grp);
        mergedDustRuns.push(grp);
      } else {
        const grp = eqDustGroups.get(eqKey);
        if (!grp.equalMons.includes(r.mon.name)) grp.equalMons.push(r.mon.name);
      }
    }
    for (const r of dustRuns) {
      const mSig = r.matched.map((x) => x.it.key).sort().join(',');
      const eqKey = `${normId(r.bestMap || '')}|${r.bestDiff || ''}|${r.totalDust}|${mSig}`;
      const grp = eqDustGroups.get(eqKey);
      r.equalMons = grp ? [...grp.equalMons] : [r.mon.name];
      r.eqKey = eqKey;
    }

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
      const eqMons = it.bestMons?.length ? it.bestMons.map((m) => m.name) : (it.bestMon?.name ? [it.bestMon.name] : (dustRuns[0]?.equalMons || [dustRuns[0]?.mon?.name].filter(Boolean)));
      const pMon = eqMons[0] || 'Any partner';
      const dr = dustRuns.find((r) => r.mon.name === pMon);
      const lBonus = cfg.leagueDustCombo && dr?.bonusLeague ? dr.bonusLeague : null;
      choices.push({
        item: it,
        key: it.key,
        title: it.ach.name,
        sub: (it.ach.desc || 'Complete achievement for Stardust') + (lBonus ? ` · 🏆 Also advances: ${lBonus.names.slice(0, 2).join(', ')}` : ''),
        playMon: pMon,
        equalMons: eqMons,
        dust: it.ach.dust || 0,
        pct: it.pct,
        ach: it.ach,
        reason: reasonTag,
        tags: [reasonTag, ...(eqMons.length > 1 ? [`${eqMons.length} equal`] : []), ...(lBonus ? [`🏆 +${lBonus.count} League`] : []), ...(dr?.buildInfo?.complete ? ['🔧 Build ✓'] : []), ...(it.p.oneRun ? ['One-Run'] : []), ...(it.p.reqMap ? [it.p.reqMap] : []), ...(it.p.reqDiff ? [it.p.reqDiff] : [])],
      });
    };
    const pushComboChoice = (runObj, reasonTag) => {
      if (!runObj?.matched?.length || choices.length >= 3) return;
      const primary = runObj.matched[0].it;
      const sig = `combo::${runObj.eqKey || normId(runObj.mon.name)}`;
      if (seenKeys.has(sig)) return;
      seenKeys.add(sig);
      if (!seenKeys.has(primary.key)) seenKeys.add(primary.key);
      const topNames = runObj.matched.slice(0, 3).map((x) => x.it.ach.name).join(', ');
      const lBonus = cfg.leagueDustCombo && runObj.bonusLeague ? runObj.bonusLeague : null;
      const eqMons = runObj.equalMons?.length ? runObj.equalMons : [runObj.mon.name];
      choices.push({
        item: primary,
        key: primary.key,
        title: `${runObj.mon.name}${eqMons.length > 1 ? ` (+${eqMons.length - 1})` : ''} (${runObj.matched.length} Ach. Combo)`,
        sub: `Stacks: ${topNames}${runObj.matched.length > 3 ? ` +${runObj.matched.length - 3}` : ''}${lBonus ? ` · 🏆 +${lBonus.count} League (${lBonus.names[0]})` : ''}`,
        playMon: runObj.mon.name,
        equalMons: eqMons,
        dust: runObj.totalDust || primary.ach.dust || 0,
        pct: primary.pct,
        ach: primary.ach,
        reason: reasonTag,
        isCombo: true,
        runObj,
        tags: [reasonTag, `${runObj.matched.length} stacked`, ...(eqMons.length > 1 ? [`${eqMons.length} equal`] : []), ...(runObj.bestMap ? [runObj.bestMap] : []), ...(runObj.bestDiff ? [runObj.bestDiff] : []), ...(lBonus ? [`🏆 +${lBonus.count} League`] : []), ...(runObj.sharedCriteria?.slice(0, 1) || [])],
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
    return { all, items, claimable, incomplete, doable, mutedItems, choices, totalAvailDust, totalClaimDust, dustRuns, mergedDustRuns };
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
    if (patch.stateOnly && !existed) return false;
    const prev = cache.builds[k] || { id: k, name: patch.name || titleCase(baseK.split('::').pop() || baseK), partner: patch.partner || (pKey ? titleCase(pKey) : ''), partnerKey: pKey, partnerIcon: '', startingAttack: '', warnings: [], counts: {}, selected: false, items: [] };
    const next = { ...prev, id: k, warnings: Array.isArray(prev.warnings) ? [...prev.warnings] : [], counts: { ...(prev.counts || {}) }, items: Array.isArray(prev.items) ? prev.items.map((x) => ({ ...x })) : [] };
    let diff = !existed;
    // State-only update mode (used after pre-run upgrades / progress checks):
    // NEVER add, remove, rename, or replace any items in the scanned build — ONLY update owned/locked/cost/warnReason state on existing items!
    if (patch.stateOnly) {
      const obsByKey = new Map();
      for (const raw of (Array.isArray(patch.items) ? patch.items : [])) {
        if (!raw) continue;
        const ik = normId(raw.key || raw.name || '');
        if (ik) obsByKey.set(ik, raw);
      }
      const unlockedKeys = new Set();
      for (const it of next.items) {
        const ik = normId(it.key || it.name || '');
        const obs = ik ? obsByKey.get(ik) : null;
        if (!obs) continue;
        const newOwned = !!obs.owned;
        const newLocked = !!obs.locked;
        const newCost = (obs.cost > 0) ? obs.cost : (it.cost || 0);
        const newWarn = newLocked ? (obs.warnReason || it.warnReason || '') : '';
        if (it.owned !== newOwned || it.locked !== newLocked || it.cost !== newCost || (it.warnReason || '') !== newWarn) {
          it.owned = newOwned;
          it.locked = newLocked;
          it.cost = newCost;
          it.warnReason = newWarn;
          diff = true;
        }
        if (it.owned && !it.locked && ik) unlockedKeys.add(ik);
      }
      if (unlockedKeys.size && next.warnings.length) {
        const filteredW = next.warnings.filter((w) => {
          const wl = normId(w);
          for (const uk of unlockedKeys) { if (uk.length >= 4 && wl.includes(uk)) return false; }
          return true;
        });
        if (filteredW.length !== next.warnings.length) { next.warnings = filteredW; diff = true; }
      }
      if (diff) { cache.builds[k] = next; cache.__rev = (cache.__rev || 0) + 1; }
      return diff;
    }
    if (patch.domScanned === true && !next.domScanned) { next.domScanned = true; diff = true; }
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

  // Parse compact currency strings such as "0", "45", "1,250", "2.4K", "1.5M" -> integer (or -1)
  function parseCompactDustNumber(txt) {
    const s = String(txt || '').replace(/\s+/g, ' ').trim();
    if (!s || /[/%:]/.test(s) || /\blv\.?\s*\d/i.test(s) || /^\+/.test(s)) return -1;
    const m = /(\d[\d,]*(?:\.\d+)?)\s*([kKmM])?(?![a-zA-Z0-9])/.exec(s);
    if (!m) return -1;
    const base = parseFloat(m[1].replace(/,/g, ''));
    if (!Number.isFinite(base) || base < 0) return -1;
    const mult = m[2] ? (m[2].toLowerCase() === 'm' ? 1e6 : 1e3) : 1;
    return Math.floor(base * mult);
  }

  // Read live Stardust balance directly from the Main Screen / Lab / Builds HUD DOM first, then safe save fallback (zero hardcoding)
  function readDOMStardust() {
    let best = null;
    try {
      const topLimit = Math.max(200, (typeof innerHeight === 'number' ? innerHeight : 900) * 0.28);
      const BAD_TXT = /\b(buy|unlock|upgrade|claim|cost|price|play|classic|ranked|achievements?|league|builds?|settings?|version|v\d|fps|hp|xp|exp|gold|coins?|poke\s*balls?|shiny|shinies|runs?|kills?)\b/i;
      const seen = new Set();
      const scoreEl = (el, baseTier) => {
        if (!el || seen.has(el) || !el.offsetParent || el.closest('#pb-bot, #pb-league')) return;
        seen.add(el);
        const r = el.getBoundingClientRect();
        if (r.width < 18 || r.width > 320 || r.height < 12 || r.height > 84) return;
        const txt = (el.innerText || '').replace(/\s+/g, ' ').trim();
        if (!txt || txt.length > 40 || BAD_TXT.test(txt)) return;
        // Skip buttons inside shop/achievement cards (cost labels, not wallet balance)
        if (el.closest('button') && !/dust|stardust|currency|wallet|balance/i.test(`${el.className || ''} ${el.getAttribute('aria-label') || ''} ${el.getAttribute('title') || ''}`)) return;
        const val = parseCompactDustNumber(txt);
        if (val < 0) return;
        // Reject wrappers that contain multiple distinct numbers (e.g. "120  74/213")
        const numTokens = txt.match(/\d[\d,]*(?:\.\d+)?[kKmM]?/g) || [];
        if (numTokens.length !== 1) return;
        let sc = baseTier;
        if (r.top <= topLimit) sc += 30;
        const meta = `${el.className || ''} ${el.getAttribute('aria-label') || ''} ${el.getAttribute('title') || ''} ${el.getAttribute('data-testid') || ''}`.toLowerCase();
        if (/stardust|star_dust|star-dust/.test(meta) || /\bstardust\b/i.test(txt)) sc += 50;
        else if (/\bdust\b|polvo|星尘/.test(meta) || /\bdust\b|polvo|星尘/i.test(txt)) sc += 35;
        // Prefer innermost clean node over larger parent container
        sc -= Math.min(20, Math.floor((r.width * r.height) / 1500));
        if (!best || sc > best.score) best = { amount: val, score: sc, source: 'dom' };
      };

      // Pass 1: Explicit dust/stardust/currency/wallet selectors anywhere visible
      document.querySelectorAll('[class*="stardust" i], [class*="dust" i], [class*="currency" i], [class*="wallet" i], [class*="balance" i], [aria-label*="dust" i], [title*="dust" i], [data-testid*="dust" i]').forEach((el) => {
        const cls = String(el.className || '').toLowerCase();
        scoreEl(el, /dust/.test(cls) ? 110 : 75);
      });

      // Pass 2: Top-bar / Main Menu HUD compact elements showing "Stardust N", "✦ N", or a dust/star icon + single number
      const hudCandidates = document.querySelectorAll('header *, nav *, [class*="hud" i] *, [class*="top" i] *, [class*="bar" i] *, [class*="mm-" i] *, [class*="menu" i] *, div, span');
      let scanned = 0;
      for (const el of hudCandidates) {
        if (++scanned > 900) break;
        if (!el.offsetParent || el.closest('#pb-bot, #pb-league')) continue;
        if (el.children.length > 4) continue;
        const r = el.getBoundingClientRect();
        if (r.top > topLimit || r.height > 64 || r.width > 260 || r.width < 22) continue;
        const txt = (el.innerText || '').replace(/\s+/g, ' ').trim();
        if (!txt || txt.length > 32 || !/\d/.test(txt)) continue;
        if (/\b(?:stardust|dust|polvo)\b|星尘/i.test(txt)) {
          scoreEl(el, 115);
          continue;
        }
        const hasGlyph = /[✦✧✨⭐🌟★]/.test(txt);
        const iconEl = !hasGlyph && el.querySelector('img, svg, canvas');
        const iconMeta = iconEl ? `${iconEl.getAttribute?.('src') || ''} ${iconEl.getAttribute?.('alt') || ''} ${iconEl.getAttribute?.('title') || ''} ${iconEl.className || ''}`.toLowerCase() : '';
        if (hasGlyph || /stardust|dust|star|sparkle|crystal/.test(iconMeta)) {
          scoreEl(el, /stardust|dust/.test(iconMeta) ? 105 : 70);
        }
      }
    } catch {}
    return best ? best.amount : -1;
  }

  function readSaveStardust() {
    let best = -1;
    const SKIP_BRANCH = /ach|stat|hist|run|record|life|total|earn|reward|shop|upgrade|lab|cost|mission|quest|log|best|max/i;
    const scanDustObj = (obj, depth = 0) => {
      if (!obj || typeof obj !== 'object' || depth > 3) return;
      for (const [k, v] of Object.entries(obj)) {
        if (v == null) continue;
        const kl = k.toLowerCase();
        if (/^(?:stardust|dust|star_dust|polvo|currentstardust|currentdust)$/.test(kl) && typeof v === 'number' && Number.isFinite(v) && v >= 0) {
          if (best < 0 || depth === 0) best = Math.floor(v);
        } else if (typeof v === 'object' && !Array.isArray(v) && !SKIP_BRANCH.test(kl) && Object.keys(v).length <= 60) {
          scanDustObj(v, depth + 1);
        }
      }
    };
    try { if (state.run?.meta) scanDustObj(state.run.meta, 0); } catch {}
    if (best < 0) {
      try {
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i);
          if (!key || /^(pbBot\.|pbg\.|pb\.runauto\.)/i.test(key)) continue;
          const raw = localStorage.getItem(key);
          if (!raw || raw.length > 300000 || raw[0] !== '{') continue;
          try { scanDustObj(JSON.parse(raw), 0); } catch {}
        }
      } catch {}
    }
    return best;
  }

  function readCurrentStardust() {
    const domVal = readDOMStardust();
    if (domVal >= 0) {
      state.lastKnownStardust = { amount: domVal, at: performance.now(), source: 'dom' };
      return domVal;
    }
    const saveVal = readSaveStardust();
    if (saveVal >= 0) {
      state.lastKnownStardust = { amount: saveVal, at: performance.now(), source: 'save' };
      return saveVal;
    }
    return -1;
  }

  // Decide whether current Stardust is enough to justify opening Builds and/or Lab for pre-run upgrades
  function evalStardustForUpgrades(cache, dustOverride = null) {
    const dust = (typeof dustOverride === 'number') ? dustOverride : readCurrentStardust();
    const MIN_DUST_FLOOR = 50;
    const tgtBuild = resolveTargetBuild(cache).build;
    const buildItems = dedupeBuildItems(tgtBuild?.items || []);
    const missingItems = buildItems.filter((it) => !it.owned || it.locked);
    const knownMissingCosts = missingItems.map((it) => it.cost || 0).filter((c) => c > 0);
    // Only use exact build-item minimum if all missing items have known costs; otherwise fall back to MIN_DUST_FLOOR
    const minBuildCost = (missingItems.length > 0 && knownMissingCosts.length === missingItems.length)
      ? Math.min(...knownMissingCosts)
      : MIN_DUST_FLOOR;

    // Collect lowest non-maxed Lab upgrade cost related to the build (or general Lab if Auto-Lab is enabled in non-build-only mode)
    const buildItemKeys = new Set(buildItems.map((it) => normId(it.key || it.name)).filter((k) => k.length >= 3));
    for (const w of (tgtBuild?.warnings || [])) {
      const m = /^([A-Z][A-Za-z0-9' -]{1,36}?)\s+(?:is\s+locked|locked|missing|needs?|requires?)/i.exec(String(w || '').trim());
      if (m) { const wk = normId(m[1]); if (wk.length >= 3) buildItemKeys.add(wk); }
    }
    const labEntries = Object.values(cache?.lab || {}).filter((u) => u && !u.maxed && (u.cost || 0) > 0);
    const matchingLabCosts = labEntries.filter((u) => {
      if (cfg.autoLab && cfg.labMode !== 'build_only') return true;
      const uk = normId(u.id || u.name);
      const dk = normId(u.desc || '');
      for (const bk of buildItemKeys) {
        if (uk === bk || uk.includes(bk) || bk.includes(uk) || (bk.length >= 5 && dk.includes(bk))) return true;
      }
      return false;
    }).map((u) => u.cost);
    const minLabCost = matchingLabCosts.length ? Math.min(...matchingLabCosts) : MIN_DUST_FLOOR;

    if (dust < 0) {
      return { dust: -1, minBuildCost, minLabCost, canUpgradeBuild: true, canUpgradeLab: true, skipAll: false, reason: 'Stardust unreadable — checking upgrades' };
    }
    const canUpgradeBuild = dust >= minBuildCost;
    const canUpgradeLab = dust >= minLabCost;
    const skipAll = !canUpgradeBuild && !canUpgradeLab;
    const reason = skipAll
      ? `Stardust ${dust.toLocaleString()} < min upgrade threshold (${Math.min(minBuildCost, minLabCost).toLocaleString()})`
      : `Stardust ${dust.toLocaleString()} (Builds ≥${minBuildCost.toLocaleString()} ${canUpgradeBuild ? '✓' : 'skip'}, Lab ≥${minLabCost.toLocaleString()} ${canUpgradeLab ? '✓' : 'skip'})`;
    return { dust, minBuildCost, minLabCost, canUpgradeBuild, canUpgradeLab, skipAll, reason };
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
        // 2) Resolved because matching Lab upgrade is now owned/maxed? (Non-move/fusion items only, exact key match so unrelated Lab upgrades never corrupt build state!)
        if (it.key && it.kind !== 'move' && it.kind !== 'fusion' && ownedLabKeys.has(it.key)) {
          it.owned = true; it.locked = false; it.warnReason = '';
          updated++;
        }
      }
      if (Array.isArray(b.warnings) && b.warnings.length && (ownedKeys.size || ownedLabKeys.size)) {
        const before = b.warnings.length;
        b.warnings = b.warnings.filter((w) => {
          const tm = /(?:taught\s+by|from|requires|needs)\s+([A-Z][A-Za-z0-9'. -]{1,22}?)(?:,|\s+who\b|\s+isn'?t\b|\s+not\b|\.|$)/i.exec(w);
          if (tm && ownedKeys.has(normId(tm[1]))) return false;
          const lm = /^([A-Z][A-Za-z0-9' -]{1,36}?)\s+(?:is\s+locked|locked)\b/i.exec(String(w || '').trim());
          if (lm && ownedLabKeys.has(normId(lm[1]))) return false;
          return true;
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
      // NEVER mutate or add items to already DOM-scanned builds from save-file heuristics!
      const slugK = pKey ? `${pKey}::${planKeySlug(pid)}` : planKeySlug(pid);
      if (cache.builds?.[slugK]?.domScanned || (cache.builds?.[slugK]?.items?.length > 0)) return;
      if (pKey && Object.values(cache.builds || {}).some((eb) => (eb.partnerKey || normId(eb.partner || '')) === pKey && eb.domScanned)) return;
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
    const SKIP = /\b(?:my\s*builds?|back|close|exit|menu|buy|purchase|reset|refund|claim|max|maxed|start|play|classic|ranked|confirm|cancel|search|sort|stardust|active|off)\b/i;
    const TAB_HINT = /\b(?:upgrades?|items?|unlocks?|relics?|moves?|vitamins?|fusions?|stats?|combat|economy|general|passive|bag|shop|misc|other|mejoras?|objetos?|all)\b/i;
    const collectFrom = (container, topMax) => {
      const raw = [];
      try {
        container.querySelectorAll('button, [role="tab"], [role="button"]').forEach((b) => {
          if (!b.offsetParent || b.disabled || b.closest('#pb-bot, #pb-league')) return;
          const r = b.getBoundingClientRect();
          if (r.width < 32 || r.width > 360 || r.height < 18 || r.height > 76) return;
          if (topMax && r.top > topMax) return;
          const t = (b.innerText || '').replace(/\s+/g, ' ').trim();
          if (!t || t.length > 42 || SKIP.test(t) || /^\d[\d,]*$/.test(t) || /\+\d/.test(t)) return;
          raw.push({ el: b, top: r.top, left: r.left, text: t, hint: TAB_HINT.test(t) });
        });
      } catch {}
      // Cluster buttons sharing the same horizontal tab row (2..8 tabs)
      const clusters = [];
      for (const item of raw) {
        const grp = clusters.find((g) => Math.abs(g[0].top - item.top) <= 22);
        if (grp) grp.push(item); else clusters.push([item]);
      }
      const valid = clusters.filter((g) => g.length >= 2 && g.length <= 8).sort((a, b) => {
        const ha = a.filter((x) => x.hint).length;
        const hb = b.filter((x) => x.hint).length;
        return (hb - ha) || (a[0].top - b[0].top);
      });
      return valid.length ? valid[0].sort((a, b) => a.left - b.left).map((x) => x.el) : [];
    };
    const inHeader = collectFrom(document, Math.max(180, (window.innerHeight || 900) * 0.25));
    if (inHeader.length >= 2 && inHeader.some((b) => TAB_HINT.test((b.innerText || '').trim()))) return inHeader;
    const inScope = collectFrom(scope, 0);
    if (inScope.length >= 2) return inScope;
    return collectFrom(document, (window.innerHeight || 900) * 0.55);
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
    if (!title || title.length < 2 || title.length > 48 || LEAGUE_UI_SKIP.test(title) || !/[a-zA-Z\u00C0-\u024F\u4E00-\u9FFF]/.test(title) || /^[+\-]?\d+(?:\.\d+)?\s*%?$/.test(title)) return null;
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
    if (cache.lab && typeof cache.lab === 'object') {
      for (const [k, v] of Object.entries(cache.lab)) {
        if (!v?.name || !/[a-zA-Z\u00C0-\u024F\u4E00-\u9FFF]/.test(v.name)) delete cache.lab[k];
      }
    }
    for (const el of findLabCardsDOM(root)) {
      const info = parseLabCard(el);
      if (info && upsertLab(cache, info)) hits++;
    }
    return hits;
  }

  function pickBestLabUpgrade(cache, root = null, opts = null) {
    const scope = root || findLabContainer();
    if (!scope) return null;
    const forceBuildOnly = !!opts?.forceBuildOnly;
    const prioritizeBuild = !!opts?.prioritizeBuild;
    const mode = forceBuildOnly ? 'build_only' : (cfg.labMode || 'build_roi');
    const tgtBuild = resolveTargetBuild(cache).build;
    const missingBuildKeys = new Set((tgtBuild?.items || []).filter((it) => !it.owned || it.locked).map((it) => normId(it.key || it.name)));
    const ownedBuildKeys = new Set((tgtBuild?.items || []).filter((it) => it.owned && !it.locked).map((it) => normId(it.key || it.name)));
    // Also match warning text keywords (e.g. "Metronome is locked") in case a locked item wasn't in items[] yet
    for (const w of (tgtBuild?.warnings || [])) {
      const m = /^([A-Z][A-Za-z0-9' -]{1,36}?)\s+(?:is\s+locked|locked|missing|needs?|requires?)/i.exec(String(w || '').trim());
      if (m) { const wk = normId(m[1]); if (wk.length >= 3) missingBuildKeys.add(wk); }
    }
    const cards = findLabCardsDOM(scope).map(parseLabCard).filter((c) => c && c.affordable && !c.maxed);
    if (!cards.length) return null;

    const roiBase = (c) => {
      const s = `${c.name} ${c.desc}`.toLowerCase();
      if (/slot|reroll|banish|skip|team|ally|fusion|bill|mega|form|incense|rift/.test(s)) return 5000;
      if (/luck|xp|exp|gold|dust|stardust|magnet|pickup/.test(s)) return 3200;
      if (/damage|attack\s*speed|crit|area|projectile|special|physical|cooldown/.test(s)) return 2200;
      return 1300;
    };

    const matchesKeySet = (keySet, ck, descNorm) => {
      if (!keySet.size) return false;
      for (const bk of keySet) {
        if (bk.length < 3) continue;
        if (ck === bk || ck.includes(bk) || bk.includes(ck)) return true;
        if (bk.length >= 5 && descNorm && descNorm.includes(bk)) return true;
      }
      return false;
    };

    let best = null, bestScore = -Infinity;
    for (const c of cards) {
      const ck = normId(c.id || c.name);
      const descNorm = normId(c.desc || '');
      const isMissingBuildItem = matchesKeySet(missingBuildKeys, ck, descNorm);
      const isOwnedBuildItem = !isMissingBuildItem && matchesKeySet(ownedBuildKeys, ck, descNorm);
      const isBuildItem = isMissingBuildItem || isOwnedBuildItem;
      if (mode === 'build_only' && !isBuildItem) continue;
      let sc = 0;
      if (isMissingBuildItem && (mode === 'build_only' || mode === 'build_roi' || prioritizeBuild)) {
        sc = 200000 - (c.cost || 0);
      } else if (isOwnedBuildItem && (mode === 'build_only' || mode === 'build_roi' || prioritizeBuild)) {
        sc = 100000 - (c.cost || 0);
      } else if (mode === 'cheapest') {
        sc = 50000 - (c.cost || 999999);
      } else {
        sc = roiBase(c) / Math.max(50, c.cost || 100) * 100;
      }
      if (sc > bestScore) { bestScore = sc; best = { ...c, isBuildItem, isMissingBuildItem }; }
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

  function snapshotPreTune() {
    if (cfg.preTuneSnap) return;
    cfg.preTuneSnap = {
      goalMode: cfg.goalMode || 'auto',
      prioStats: [...prioList()],
      stayAtPortal: !!cfg.stayAtPortal,
      bossAtMin: cfg.bossAtMin ?? 4,
      rifts: !!cfg.rifts,
      saveIncense3: !!cfg.saveIncense3,
      getMons: !!cfg.getMons,
      hunt: !!cfg.hunt,
      freeCage: !!cfg.freeCage,
      enterOvertime: !!cfg.enterOvertime,
      useNpc: !!cfg.useNpc,
    };
  }

  function restorePreTuneBaseline() {
    if (!cfg.preTuneSnap || typeof cfg.preTuneSnap !== 'object') return;
    const s = cfg.preTuneSnap;
    cfg.goalMode = s.goalMode || 'auto';
    cfg.prioStats = Array.isArray(s.prioStats) ? [...s.prioStats] : [];
    cfg.stayAtPortal = !!s.stayAtPortal;
    cfg.bossAtMin = s.bossAtMin ?? 4;
    cfg.rifts = !!s.rifts;
    cfg.saveIncense3 = !!s.saveIncense3;
    cfg.getMons = !!s.getMons;
    cfg.hunt = !!s.hunt;
    cfg.freeCage = !!s.freeCage;
    cfg.enterOvertime = !!s.enterOvertime;
    cfg.useNpc = !!s.useNpc;
  }

  function startStardustGrind(leagueData, achData, syncBot, specificItem = null, opts = null) {
    snapshotPreTune();
    restorePreTuneBaseline();                    // Prevent stale overrides from an earlier target (e.g. 'runs') leaking in
    const stackedRun = opts?.stackedRun || null;
    const topItem = specificItem || stackedRun?.matched?.[0]?.it || achData.doable[0] || null;
    const topRun = stackedRun || (!specificItem ? achData.dustRuns[0] : null);
    const stackedIts = (topRun?.matched || []).map((x) => x?.it || x).filter(Boolean);
    const isStackedCombo = !!(stackedRun && stackedIts.length >= 2);
    const tags = isStackedCombo
      ? [...new Set(stackedIts.flatMap((x) => x.p?.tags || []))]
      : (topItem ? [...topItem.p.tags] : []);
    const types = isStackedCombo
      ? [...new Set([...(stackedRun.mon?.types || []), ...stackedIts.flatMap((x) => x.p?.reqTypes || [])])]
      : (topItem ? [...topItem.p.reqTypes] : []);
    const partner = (isStackedCombo ? stackedRun.mon?.name : '') || topItem?.bestMon?.name || topRun?.mon?.name || '';
    const equalPartners = isStackedCombo && stackedRun.equalMons?.length
      ? [...stackedRun.equalMons]
      : (topItem?.bestMons?.length ? topItem.bestMons.map((m) => m.name) : (partner ? [partner] : []));
    const dustLbl = isStackedCombo && stackedRun.totalDust
      ? `+${stackedRun.totalDust.toLocaleString()} Dust`
      : (topItem?.ach.dust ? `+${topItem.ach.dust} Dust` : (topRun?.totalDust ? `+${topRun.totalDust} Dust` : 'Boss + Rift Dust'));
    const isBuild = !!(opts?.forBuild || cfg.autoPlan === 'build');
    cfg.goalMode = 'stardust';
    // Never clobber user's Difficulty, Boss Seals, Portal Leave HP, or Auto-Restart!
    cfg.rifts = true;
    cfg.saveIncense3 = true;
    cfg.bossAtMin = tags.includes('runs') ? 10 : Math.min(cfg.bossAtMin || 4, 4);
    const stayBeneficial = !!(isBuild || tags.includes('heal') || tags.includes('gold') || tags.includes('survive') || tags.includes('catch') || tags.includes('shiny') || topItem?.p.oneRun);
    if (!state.userToggledStay) {
      cfg.stayAtPortal = tags.includes('runs') ? false : (!!cfg.preTuneSnap.stayAtPortal || stayBeneficial);
    }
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
        tags: topItem.p.tags || [],
        types: topItem.p.reqTypes || [],
        goalMode: topItem.p.goalMode || 'stardust',
      });
    }
    if (stackedIts.length) {
      for (const ex of stackedIts) {
        if (topItem && ex.key === topItem.key) continue;
        if (dustTargets.length >= 12) break;
        dustTargets.push({ id: `dust:${ex.key}`, kind: 'dust', name: ex.ach.name, reqText: ex.ach.desc || ex.ach.name, cur: ex.ach.cur || 0, max: ex.ach.max || 0, dust: ex.ach.dust || 0, oneRun: !!ex.p.oneRun, tags: ex.p.tags || [], types: ex.p.reqTypes || [], goalMode: ex.p.goalMode || 'stardust' });
      }
    }
    const stackedNames = stackedIts.slice(0, 3).map((x) => x.ach.name).join(', ');
    cfg.leagueTarget = {
      name: isStackedCombo
        ? `⭐ ${partner || 'Combo'} (${stackedIts.length} Stacked · ${dustLbl})`
        : (topItem ? `⭐ ${topItem.ach.name} (${dustLbl})` : `⭐ Stardust Grind (${dustLbl})`),
      goalLabel: `⭐ Stardust Grind (+${(achData.totalAvailDust || 0).toLocaleString()} Dust left)`,
      goalPct: achData.all.length ? Math.round(((achData.all.length - achData.doable.length) / achData.all.length) * 100) : 0,
      achKey: isStackedCombo ? `combo:${stackedRun.key}` : (topItem?.key || ''),
      partner,
      equalPartners,
      map: (isStackedCombo ? stackedRun.bestMap : '') || topItem?.p.reqMap || '',
      diff: (isStackedCombo ? stackedRun.bestDiff : '') || topItem?.p.reqDiff || '',
      reqText: isStackedCombo
        ? `Stacks ${stackedIts.length}: ${stackedNames}${stackedIts.length > 3 ? ` +${stackedIts.length - 3}` : ''}`
        : (topItem ? (topItem.ach.desc || topItem.ach.name) : 'Fused Rifts + Portal Farm for max Stardust'),
      tags, types,
      oneRun: isStackedCombo ? stackedIts.some((x) => x.p?.oneRun) : !!topItem?.p.oneRun,
      goalMode: 'stardust',
      targets: dustTargets,
      totalStacked: dustTargets.length,
    };
    save();
    if (typeof syncBot === 'function') syncBot();
    log(`Stardust Grind active: ${cfg.leagueTarget.name}`);
  }

  // One-click tune bot settings for a chosen League challenge or roadmap step
  function applyLeagueTune(target, syncBot) {
    if (!target) {
      cfg.leagueTarget = null;
      state.userToggledStay = false;
      if (cfg.preTuneSnap && typeof cfg.preTuneSnap === 'object') {
        restorePreTuneBaseline();
        cfg.preTuneSnap = null;
      } else {
        cfg.goalMode = 'auto';
      }
      save();
      if (typeof syncBot === 'function') syncBot();
      log('Cleared League target (restored settings)');
      return;
    }
    snapshotPreTune();
    restorePreTuneBaseline();                    // Always start from clean user baseline so previous target's overrides never leak!
    const tags = target.tags || [];
    const types = target.types || [];
    const isBuild = !!(target.forBuild || cfg.autoPlan === 'build');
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
      speedrunWaitSec: Number.isFinite(Number(target.speedrunWaitSec)) ? Number(target.speedrunWaitSec) : undefined,
      speedrunMaxWaitSec: Number.isFinite(Number(target.speedrunMaxWaitSec)) ? Number(target.speedrunMaxWaitSec) : undefined,
      targets: Array.isArray(target.targets) ? target.targets.slice(0, 15) : [],
      focusedId: target.focusedId || target.targets?.[0]?.id || '',
      totalStacked: target.totalStacked || (Array.isArray(target.targets) ? target.targets.length : 0),
    };
    cfg.goalMode = target.goalMode || 'auto';
    if (target.wantedMon && (tags.includes('catch') || cfg.goalMode === 'catch' || target.targets?.some((t) => t?.kind === 'catch')) && state.wantedVerifiedKey !== normId(target.wantedMon)) {
      state.preRunWantedPending = target.wantedMon;
      state.preRunWantedForce = true;
    }
    const prio = new Set();
    let wantStay = !!cfg.preTuneSnap.stayAtPortal;
    // Goal-tailored run pacing + stat priority (never clobbering user's Difficulty, Boss Seals, Portal Leave HP, or Auto-Restart)
    if (cfg.goalMode === 'heal' || tags.includes('heal')) {
      prio.add('survival'); wantStay = true; cfg.bossAtMin = Math.min(cfg.bossAtMin || 4, 2);
    }
    if (cfg.goalMode === 'gold' || tags.includes('gold')) {
      prio.add('gold'); prio.add('luck'); wantStay = true; cfg.bossAtMin = Math.min(cfg.bossAtMin || 4, 2);
    }
    if (cfg.goalMode === 'catch' || tags.includes('catch') || tags.includes('shiny')) {
      prio.add('luck'); cfg.getMons = true; cfg.hunt = true; cfg.freeCage = true;
      cfg.rifts = true; wantStay = true; cfg.bossAtMin = Math.min(cfg.bossAtMin || 4, 2);
    }
    if (cfg.goalMode === 'fusion' || tags.includes('fusion')) {
      prio.add('xpGain'); cfg.useNpc = true; wantStay = true; cfg.bossAtMin = Math.min(cfg.bossAtMin || 4, 3);
    }
    if (cfg.goalMode === 'clear' || tags.includes('clear')) {
      prio.add('damage'); prio.add('attackSpeed'); prio.add('survival');
    }
    if (tags.includes('crit')) prio.add('crit');
    if (tags.includes('survive') || target.oneRun || isBuild) {
      wantStay = true; cfg.bossAtMin = Math.min(cfg.bossAtMin || 4, 2);
    }
    if (cfg.goalMode === 'runs' || tags.includes('runs')) {
      cfg.bossAtMin = 10; wantStay = false;
      cfg.enterOvertime = false; cfg.rifts = false;
    }
    if (!state.userToggledStay) cfg.stayAtPortal = wantStay;
    if (prio.size) cfg.prioStats = [...prio];
    save();
    if (typeof syncBot === 'function') syncBot();
    log(`League tuned: ${target.name} (${cfg.goalMode})`);
  }

  // ---- Auto-Build Architect (Dynamic, Zero-Hardcoding Build Optimizer) ----
  const ARCHITECT_ARCHETYPES = [
    { id: 'balanced', label: '⚖️ All-Rounder', desc: 'Balanced STAB DPS, elemental reactions, sustain & Lv 8 fusions' },
    { id: 'speedrun', label: '⚡ Speedrun', desc: 'Max DPS, attack/move speed, crit & fast boss-burst fusions' },
    { id: 'survival', label: '♾️ Survival', desc: 'HP/Defense/Lifesteal sustain, AoE control & Apocalypse scaling' },
    { id: 'reaction', label: '🔥 Reactions', desc: 'Maximizes cross-elemental reaction pairs & status procs' },
    { id: 'farm',     label: '💎 Farm',     desc: 'Gold, XP, Luck & wide AoE wave-clear efficiency' },
  ];

  // Universal Pokémon type super-effective table (attacker -> defender types it hits for 2x)
  const ARCH_TYPE_SE = {
    fire: ['grass', 'ice', 'bug', 'steel'],
    water: ['fire', 'ground', 'rock'],
    grass: ['water', 'ground', 'rock'],
    electric: ['water', 'flying'],
    ice: ['grass', 'ground', 'flying', 'dragon'],
    fighting: ['normal', 'ice', 'rock', 'dark', 'steel'],
    poison: ['grass', 'fairy'],
    ground: ['fire', 'electric', 'poison', 'rock', 'steel'],
    flying: ['grass', 'fighting', 'bug'],
    psychic: ['fighting', 'poison'],
    bug: ['grass', 'psychic', 'dark'],
    rock: ['fire', 'ice', 'flying', 'bug'],
    ghost: ['psychic', 'ghost'],
    dragon: ['dragon'],
    dark: ['psychic', 'ghost'],
    steel: ['ice', 'rock', 'fairy'],
    fairy: ['fighting', 'dragon', 'dark'],
  };

  // Elemental reaction pairs (same universal synergy model as reactionDraft)
  const ARCH_REACTION_PAIRS = [
    ['water', 'electric', 'Electrocuted'],
    ['water', 'ice', 'Frozen'],
    ['fire', 'grass', 'Wildfire'],
    ['fire', 'poison', 'Toxic Burn'],
    ['fire', 'ice', 'Melt'],
    ['electric', 'steel', 'Overload'],
    ['ground', 'water', 'Mudslide'],
  ];

  // Infer lightweight dynamic tags from any move/item's live metadata or name (zero hardcoded catalog!)
  function inferArchTags(name, kind, meta = null) {
    const txt = `${name || ''} ${meta?.desc || ''} ${meta?.stat || ''} ${meta?.arch || ''} ${(meta?.tags || []).join(' ')}`.toLowerCase();
    const tags = new Set();
    if (meta?.type) tags.add(String(meta.type).toLowerCase());
    for (const tp of ELEM_TYPES) {
      if (new RegExp(`\\b${tp}\\b`, 'i').test(txt)) tags.add(tp);
    }
    if (/fire|flame|ember|burn|heat|magma|lava|pyro|inferno|flare|sun|solar/i.test(txt)) tags.add('fire');
    if (/water|aqua|hydro|surf|wave|bubble|rain|tide|brine|scald|whirl|splash/i.test(txt)) tags.add('water');
    if (/grass|leaf|vine|seed|petal|thorn|spore|bloom|solar|wood|razor leaf|giga drain/i.test(txt)) tags.add('grass');
    if (/electr|thunder|volt|spark|shock|bolt|zap|charge|magnet|plasma/i.test(txt)) tags.add('electric');
    if (/ice|frost|blizzard|freeze|snow|hail|glacier|avalanche|icicle|chill/i.test(txt)) tags.add('ice');
    if (/poison|toxic|venom|sludge|acid|smog|venoshock/i.test(txt)) tags.add('poison');
    if (/ground|quake|earth|sand|mud|dig|fissure|bulldoze|tremor/i.test(txt)) tags.add('ground');
    if (/psychic|psy|mind|confusion|zen|future|cosmic|dream|hypno|tele/i.test(txt)) tags.add('psychic');
    if (/ghost|shadow|hex|curse|phantom|spirit|nightmare|ominous/i.test(txt)) tags.add('ghost');
    if (/dragon|draco|outrage|twister|wyrm/i.test(txt)) tags.add('dragon');
    if (/dark|crunch|bite|foul|night|snarl|sucker|pursuit|throat/i.test(txt)) tags.add('dark');
    if (/steel|iron|metal|flash cannon|bullet|meteor|gear|gyro/i.test(txt)) tags.add('steel');
    if (/fairy|moon|dazzl|play rough|charm|gleam|misty|disarm/i.test(txt)) tags.add('fairy');
    if (/fight|punch|kick|chop|aura|close combat|focus|brick|drain punch|karate/i.test(txt)) tags.add('fighting');
    if (/fly|wing|gust|air|hurricane|brave bird|aerial|sky|tailwind|feather/i.test(txt)) tags.add('flying');
    if (/rock|stone|boulder|slide|tomb|edge|meteor|stealth/i.test(txt)) tags.add('rock');
    if (/bug|x-scissor|signal|swarm|sting|leech life|megahorn|web|pollen/i.test(txt)) tags.add('bug');

    // Role / stat tags
    if (/drain|leech|heal|recover|regen|lifesteal|vamp|berry|leftover|shell bell|potion|roost|wish|absorb|giga|sustain|hp\b|health|vital/i.test(txt)) tags.add('sustain');
    if (/def|armor|shield|vest|barrier|guard|protect|iron|fortif|evas|dodge|tank|resist|eviolite|rocky helmet|focus sash/i.test(txt)) tags.add('defense');
    if (/speed|swift|quick|agil|scarf|boot|wing|haste|tempo|cooldown|cdr|rapid|acceler|tailwind|extreme|mach/i.test(txt)) tags.add('speed');
    if (/crit|scope|razor|lens|sniper|slash|edge|claw|luck|focus energy|super luck|dire/i.test(txt)) tags.add('crit');
    if (/gold|coin|amulet|pay day|meowth|greed|wealth|nugget|rich|money|dollar/i.test(txt)) tags.add('gold');
    if (/xp|exp|level|candy|egg|lucky|learn|wisdom|growth|train|tutor/i.test(txt)) tags.add('xp');
    if (/aoe|wave|storm|quake|blizzard|surf|hurricane|eruption|discharge|nova|ring|area|radius|splash|pulse|aura|explosion|swarm|spin|whirl/i.test(txt)) tags.add('aoe');
    if (/beam|blast|cannon|bolt|hyper|mega|giga|overheat|draco|hydro|solar|meteor|frenzy|band|specs|life orb|muscle|wise|power|attack|damage|atk|spa|protein|calcium/i.test(txt)) tags.add('dps');
    if (/phys|claw|fang|punch|kick|slash|bite|crunch|tackle|slam|edge|horn|band|muscle|protein|attack\b|atk\b/i.test(txt) || meta?.category === 'physical') tags.add('physical');
    if (/spec|beam|pulse|wave|blast|ball|psychic|thunder|ice|flamethrower|surf|specs|wise|calcium|sp\.?\s*atk|spa\b/i.test(txt) || meta?.category === 'special') tags.add('special');
    if (meta?.forFusion || kind === 'fusion') tags.add('fusion');
    return [...tags];
  }

  // Passively harvest moves, items, vitamins & fusions from a live run into cache.architectPool
  function harvestRunIntoArchitectPool(run, extraOffers = null) {
    try {
      const cache = state.plannerCache;
      if (!cache) return 0;
      if (!cache.architectPool || typeof cache.architectPool !== 'object') cache.architectPool = {};
      const pool = cache.architectPool;
      let added = 0;
      const upsert = (rawName, kind, meta = {}) => {
        const name = cleanBuildItemName(rawName || '');
        const key = normId(name);
        if (!key || key.length < 2) return;
        const prev = pool[key];
        const nextType = meta.type ? String(meta.type).toLowerCase() : (prev?.type || '');
        const nextCat = meta.category || prev?.category || '';
        const nextForFusion = !!(meta.forFusion || prev?.forFusion);
        const nextParents = Array.isArray(meta.parents) && meta.parents.length ? meta.parents.map((p) => cleanBuildItemName(p)).filter(Boolean) : (prev?.parents || []);
        const nextDesc = meta.desc || prev?.desc || '';
        const nextStat = meta.stat || prev?.stat || '';
        if (!prev || prev.type !== nextType || prev.category !== nextCat || prev.forFusion !== nextForFusion || nextParents.length > (prev.parents?.length || 0)) {
          // Cap pool size at 320 entries to keep storage tiny
          if (!prev && Object.keys(pool).length >= 320) return;
          pool[key] = {
            key, name: prev?.name || name, kind: prev?.kind || kind || 'item',
            type: nextType, category: nextCat, forFusion: nextForFusion,
            parents: nextParents, desc: nextDesc.slice(0, 120), stat: nextStat,
            owned: true,
          };
          added++;
        }
      };
      const pl = run?.player;
      if (pl) {
        for (const m of (pl.moves || [])) {
          const d = m?.def || m;
          if (!d) continue;
          const isFus = !!(d.fusion || m.link || m.parents?.length || d.arch === 'fusion');
          const cat = (d.dmgType || d.category || (d.phys ? 'physical' : d.spec ? 'special' : '') || '').toLowerCase();
          upsert(d.name || d.id, isFus ? 'fusion' : 'move', {
            type: d.type || d.elem || '',
            category: cat.includes('phys') ? 'physical' : cat.includes('spec') ? 'special' : '',
            parents: Array.isArray(m.parents) ? m.parents.map((p) => p?.name || p?.id || p) : [],
            desc: d.desc || d.description || '',
          });
        }
        for (const it of (pl.items || pl.relics || [])) {
          const d = it?.def || it;
          if (!d) continue;
          upsert(d.name || d.id, 'item', {
            stat: d.stat || d.kind || '',
            desc: d.desc || d.description || '',
          });
        }
      }
      if (Array.isArray(extraOffers)) {
        for (const o of extraOffers) {
          if (!o) continue;
          if (o.kind === 'newMove' && (o.move || o.def || o.name)) {
            const d = o.move || o.def || o;
            upsert(d.name || o.name || d.id, 'move', { type: d.type || '', desc: d.desc || o.desc || '' });
          } else if ((o.kind === 'item' || o.kind === 'relic' || o.kind === 'vitamin' || o.kind === 'stat') && (o.name || o.item?.name)) {
            const d = o.item || o;
            const knd = (o.kind === 'vitamin' || o.kind === 'stat') ? 'vitamin' : 'item';
            upsert(d.name || o.name, knd, { stat: o.stat || d.stat || '', desc: d.desc || o.desc || '' });
          }
        }
      }
      if (added > 0 && typeof state.savePlannerCache === 'function') state.savePlannerCache();
      return added;
    } catch { return 0; }
  }
  state.harvestRunIntoArchitectPool = harvestRunIntoArchitectPool;

  // Assemble the dynamic owned catalog from cache.architectPool + cache.builds + cache.mons + cache.lab
  function buildArchitectPool(cache) {
    const map = new Map();
    const put = (key, entry) => {
      if (!key || key.length < 2) return;
      const ex = map.get(key);
      if (!ex) {
        map.set(key, {
          key, name: entry.name || titleCase(key), kind: entry.kind || 'item',
          type: entry.type || '', category: entry.category || '',
          forFusion: !!entry.forFusion, parents: entry.parents || [],
          desc: entry.desc || '', stat: entry.stat || '',
          owned: entry.owned !== false, useCount: entry.useCount || 0,
          monKeys: new Set(entry.monKeys || []),
        });
      } else {
        if (!ex.type && entry.type) ex.type = entry.type;
        if (!ex.category && entry.category) ex.category = entry.category;
        if (entry.forFusion) ex.forFusion = true;
        if (entry.parents?.length && !ex.parents.length) ex.parents = entry.parents;
        if (!ex.desc && entry.desc) ex.desc = entry.desc;
        if (!ex.stat && entry.stat) ex.stat = entry.stat;
        if (entry.owned) ex.owned = true;
        ex.useCount += (entry.useCount || 0);
        if (entry.monKeys) for (const mk of entry.monKeys) ex.monKeys.add(mk);
      }
    };

    // 1) Passively harvested live-run catalog
    for (const [k, v] of Object.entries(cache?.architectPool || {})) {
      if (v && v.name) put(k, { ...v, owned: true });
    }
    // 2) Scanned Build Plans (moves, fusions, items, vitamins, forFusion markers)
    for (const b of Object.values(cache?.builds || {})) {
      if (!b || !Array.isArray(b.items)) continue;
      const pk = b.partnerKey || normId(b.partner || '');
      for (const it of dedupeBuildItems(b.items)) {
        const k = it.key || normId(it.name || '');
        if (!k) continue;
        put(k, {
          name: it.name, kind: it.kind || 'item', forFusion: !!it.forFusion,
          owned: it.owned !== false, useCount: 1, monKeys: pk ? [pk] : [],
        });
      }
    }
    // 3) Unlocked Pokémon kits (kitMoves / kitPassives)
    for (const m of Object.values(cache?.mons || {})) {
      if (!m || !m.unlocked) continue;
      const mk = normId(m.id || m.name);
      const mTypes = Array.isArray(m.types) ? m.types : [];
      for (const km of (m.kitMoves || [])) {
        const nm = cleanBuildItemName(typeof km === 'string' ? km : km?.name || '');
        const k = normId(nm);
        if (k) put(k, { name: nm, kind: 'move', type: mTypes[0] || '', owned: true, monKeys: mk ? [mk] : [] });
      }
      for (const kp of (m.kitPassives || [])) {
        const nm = cleanBuildItemName(typeof kp === 'string' ? kp : kp?.name || '');
        const k = normId(nm);
        if (k) put(k, { name: nm, kind: 'item', owned: true, monKeys: mk ? [mk] : [] });
      }
    }
    // 4) Purchased / unlocked Lab upgrades
    for (const l of Object.values(cache?.lab || {})) {
      if (!l || !(l.maxed || (l.level || 0) > 0)) continue;
      const nm = cleanBuildItemName(l.name || l.id || '');
      const k = normId(nm);
      if (!k) continue;
      const isVit = /protein|calcium|iron|zinc|carbos|hp\s*up|vitamin|stat/i.test(nm);
      put(k, { name: nm, kind: isVit ? 'vitamin' : 'item', desc: l.desc || '', owned: true });
    }
    return [...map.values()].map((e) => ({ ...e, tags: inferArchTags(e.name, e.kind, e) }));
  }

  // Synthesize an optimal Blueprint for a Pokémon + Archetype + optional Map using live data & Run Analytics
  function generateArchitectBlueprint(opts = {}) {
    const cache = opts.cache || state.plannerCache || {};
    const archetype = ARCHITECT_ARCHETYPES.some((a) => a.id === opts.archetype) ? opts.archetype : (cfg.architectArchetype || 'balanced');
    const archMeta = ARCHITECT_ARCHETYPES.find((a) => a.id === archetype) || ARCHITECT_ARCHETYPES[0];
    const analytics = typeof state.getAnalyticsSummary === 'function' ? state.getAnalyticsSummary() : null;
    const topCause = analytics?.topCause || analytics?.topDeath?.cause || '';
    const topDeathLabel = analytics?.topDeath?.label || (topCause ? titleCase(topCause.replace(/_/g, ' ')) : '');

    // Resolve target Pokémon (explicit key -> active run -> targetBuildMon -> highest win-rate unlocked mon -> first unlocked mon)
    const allMons = Object.values(cache.mons || {}).filter((m) => m && m.name && !/^mystery/i.test(m.id || ''));
    const unlockedMons = allMons.filter((m) => m.unlocked);
    let monObj = null;
    const reqMonKey = normId(opts.monKey || cfg.targetBuildMon || '');
    if (reqMonKey) monObj = allMons.find((m) => normId(m.id || m.name) === reqMonKey) || null;
    if (!monObj && state.runStarterSpecies) {
      const rk = normId(state.runStarterSpecies);
      monObj = allMons.find((m) => normId(m.id || m.name) === rk) || null;
    }
    if (!monObj && unlockedMons.length) {
      // Pick the unlocked Pokémon with the best win rate or most scanned build synergy
      const winBySp = new Map();
      for (const r of (state.analytics?.runs || [])) {
        const sk = normId(r.species || '');
        if (!sk) continue;
        const e = winBySp.get(sk) || { w: 0, t: 0 };
        e.t++; if (r.won) e.w++;
        winBySp.set(sk, e);
      }
      monObj = [...unlockedMons].sort((a, b) => {
        const ka = normId(a.id || a.name), kb = normId(b.id || b.name);
        const wa = winBySp.get(ka), wb = winBySp.get(kb);
        const ra = wa ? (wa.w / wa.t) + wa.t * 0.02 : 0;
        const rb = wb ? (wb.w / wb.t) + wb.t * 0.02 : 0;
        return (rb - ra) || ((b.types?.length || 0) - (a.types?.length || 0)) || a.name.localeCompare(b.name);
      })[0];
    }

    const monName = monObj?.name || opts.monName || state.runStarterSpecies || 'Active Pokémon';
    const monKey = normId(monObj?.id || monName);
    const monTypes = (monObj?.types || []).map((t) => String(t).toLowerCase());
    const monIcon = monObj?.icon || Object.values(cache.builds || {}).find((b) => (b.partnerKey || normId(b.partner)) === monKey && b.partnerIcon)?.partnerIcon || '';

    // Resolve optional target map & its elemental types
    const mapKey = normId(opts.mapKey ?? cfg.architectMap ?? '');
    const mapObj = mapKey ? Object.values(cache.maps || {}).find((m) => normId(m.id || m.name) === mapKey) : null;
    const mapTypes = (mapObj?.types || []).map((t) => String(t).toLowerCase());

    // Build dynamic candidate pool (owned items/moves prioritized, unowned lightly penalized so Blueprint is immediately runnable)
    const pool = buildArchitectPool(cache);
    const movesPool = pool.filter((e) => e.kind === 'move');
    const fusionsPool = pool.filter((e) => e.kind === 'fusion');
    const itemsPool = pool.filter((e) => e.kind === 'item');
    const vitsPool = pool.filter((e) => e.kind === 'vitamin');

    // Determine dominant physical/special lean from Pokémon's own moves/builds
    let physVotes = 0, specVotes = 0;
    for (const e of movesPool) {
      if (e.monKeys.has(monKey)) {
        if (e.tags.includes('physical')) physVotes++;
        if (e.tags.includes('special')) specVotes++;
      }
    }
    const prefCat = physVotes > specVotes ? 'physical' : (specVotes > physVotes ? 'special' : '');

    // Death Forensics counter flags
    const needDefense = !!topCause && ['boss_death', 'boss_oneshot', 'sanctuary_wipe', 'endless_apocalypse'].includes(topCause);
    const needEarlyAoe = !!topCause && ['stage1_early', 'early_death', 'swarmed'].includes(topCause);

    // Score helper for Moves
    const scoreMove = (e, pickedTypes) => {
      let s = e.owned ? 40 : 12;
      const eTypes = ELEM_TYPES.filter((t) => e.tags.includes(t));
      const isNative = e.monKeys.has(monKey);
      if (isNative) s += 28; // Native kit or previously planned on this Pokémon
      // STAB match
      if (eTypes.some((t) => monTypes.includes(t))) s += 26;
      // Super-Effective vs Target Map
      let seHits = 0;
      if (mapTypes.length) {
        for (const et of eTypes) {
          const seList = ARCH_TYPE_SE[et] || [];
          for (const mt of mapTypes) if (seList.includes(mt)) seHits++;
        }
        s += seHits * 22;
      }
      // Elemental Reaction completion with Pokémon types or already-picked move types
      const refTypes = new Set([...monTypes, ...pickedTypes]);
      let reactName = '';
      for (const [t1, t2, rNm] of ARCH_REACTION_PAIRS) {
        if ((eTypes.includes(t1) && refTypes.has(t2)) || (eTypes.includes(t2) && refTypes.has(t1))) {
          reactName = rNm;
          s += archetype === 'reaction' ? 42 : 20;
          break;
        }
      }
      // Physical / Special coherence
      if (prefCat && e.tags.includes(prefCat)) s += 10;
      // Fusion ingredient bonus
      if (e.forFusion) s += archetype === 'speedrun' ? 24 : 18;
      // Archetype-specific role bonuses
      if (archetype === 'speedrun') {
        if (e.tags.includes('dps')) s += 20;
        if (e.tags.includes('speed') || e.tags.includes('crit')) s += 16;
        if (e.tags.includes('aoe')) s += 10;
      } else if (archetype === 'survival') {
        if (e.tags.includes('sustain') || e.tags.includes('defense')) s += 26;
        if (e.tags.includes('aoe')) s += 20;
      } else if (archetype === 'farm') {
        if (e.tags.includes('aoe')) s += 24;
        if (e.tags.includes('gold') || e.tags.includes('xp')) s += 24;
        if (e.tags.includes('speed')) s += 14;
      } else if (archetype === 'reaction') {
        if (e.tags.includes('aoe')) s += 14;
      } else { // balanced
        if (e.tags.includes('dps')) s += 14;
        if (e.tags.includes('aoe')) s += 12;
        if (e.tags.includes('sustain')) s += 10;
      }
      // Death forensics patching
      if (needDefense && (e.tags.includes('sustain') || e.tags.includes('defense'))) s += 16;
      if (needEarlyAoe && e.tags.includes('aoe')) s += 18;
      // Popularity across scanned builds
      s += Math.min(12, (e.useCount || 0) * 3);
      return { score: Math.round(s), seHits, reactName, eTypes };
    };

    // Greedily pick top 5 moves so reaction pairs compound dynamically!
    const chosenMoves = [];
    const pickedMoveKeys = new Set();
    const pickedTypes = new Set();
    const reactionsFound = new Set();
    let totalSeHits = 0;
    for (let slot = 0; slot < 5 && chosenMoves.length < movesPool.length; slot++) {
      let best = null;
      for (const e of movesPool) {
        if (pickedMoveKeys.has(e.key)) continue;
        const r = scoreMove(e, pickedTypes);
        if (!best || r.score > best.score) best = { entry: e, ...r };
      }
      if (!best) break;
      pickedMoveKeys.add(best.entry.key);
      best.eTypes.forEach((t) => pickedTypes.add(t));
      if (best.reactName) reactionsFound.add(best.reactName);
      totalSeHits += best.seHits;
      chosenMoves.push({
        key: best.entry.key, name: best.entry.name, kind: 'move',
        forFusion: !!best.entry.forFusion, owned: best.entry.owned,
        score: best.score, tags: best.entry.tags.slice(0, 4),
        reactName: best.reactName,
      });
    }

    // Pick top 2 Fusions (preferring those whose parents/monKeys match chosen moves or this Pokémon)
    const chosenFusions = [...fusionsPool]
      .map((e) => {
        let s = e.owned ? 35 : 10;
        if (e.monKeys.has(monKey)) s += 30;
        const parentHits = (e.parents || []).filter((p) => pickedMoveKeys.has(normId(p))).length;
        s += parentHits * 35;
        if (e.tags.some((t) => monTypes.includes(t))) s += 16;
        if (archetype === 'speedrun' && e.tags.includes('dps')) s += 16;
        if (archetype === 'survival' && (e.tags.includes('sustain') || e.tags.includes('aoe'))) s += 16;
        return { entry: e, score: Math.round(s), parentHits };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, 2)
      .map((x) => ({
        key: x.entry.key, name: x.entry.name, kind: 'fusion',
        forFusion: false, owned: x.entry.owned, score: x.score, tags: x.entry.tags.slice(0, 4),
      }));

    // Score helper for Items & Vitamins
    const scoreGear = (e) => {
      let s = e.owned ? 38 : 10;
      if (e.monKeys.has(monKey)) s += 20;
      if (prefCat && e.tags.includes(prefCat)) s += 14;
      if (archetype === 'speedrun') {
        if (e.tags.includes('dps')) s += 24;
        if (e.tags.includes('speed') || e.tags.includes('crit')) s += 24;
      } else if (archetype === 'survival') {
        if (e.tags.includes('sustain') || e.tags.includes('defense')) s += 32;
        if (e.tags.includes('xp')) s += 12;
      } else if (archetype === 'farm') {
        if (e.tags.includes('gold') || e.tags.includes('xp')) s += 34;
        if (e.tags.includes('speed') || e.tags.includes('crit')) s += 14;
      } else if (archetype === 'reaction') {
        if (e.tags.includes('speed') || e.tags.includes('dps') || e.tags.includes('aoe')) s += 20;
      } else {
        if (e.tags.includes('dps')) s += 18;
        if (e.tags.includes('sustain') || e.tags.includes('defense')) s += 16;
        if (e.tags.includes('speed') || e.tags.includes('crit')) s += 14;
      }
      if (needDefense && (e.tags.includes('sustain') || e.tags.includes('defense'))) s += 24;
      s += Math.min(12, (e.useCount || 0) * 3);
      return Math.round(s);
    };

    const chosenItems = [...itemsPool]
      .map((e) => ({ entry: e, score: scoreGear(e) }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 5)
      .map((x) => ({
        key: x.entry.key, name: x.entry.name, kind: 'item',
        forFusion: false, owned: x.entry.owned, score: x.score, tags: x.entry.tags.slice(0, 3),
      }));

    const chosenVitamins = [...vitsPool]
      .map((e) => ({ entry: e, score: scoreGear(e) }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .map((x) => ({
        key: x.entry.key, name: x.entry.name, kind: 'vitamin',
        forFusion: false, owned: x.entry.owned, score: x.score, tags: x.entry.tags.slice(0, 3),
      }));

    const allItems = dedupeBuildItems([...chosenMoves, ...chosenFusions, ...chosenItems, ...chosenVitamins]);
    const ownedCount = allItems.filter((x) => x.owned !== false).length;

    // Compute Synergy Score (0..100) + human-readable Architect Breakdown badges
    const reasons = [];
    let synScore = 45;
    if (chosenMoves.some((m) => m.tags.some((t) => monTypes.includes(t)))) { synScore += 12; reasons.push('STAB ✓'); }
    if (reactionsFound.size) { synScore += Math.min(18, reactionsFound.size * 10); reasons.push(`Reaction: ${[...reactionsFound].slice(0, 2).join(' + ')}`); }
    if (totalSeHits > 0 && mapObj) { synScore += Math.min(15, totalSeHits * 6); reasons.push(`2× vs ${mapObj.name}`); }
    if (chosenMoves.some((m) => m.forFusion) || chosenFusions.length) { synScore += 10; reasons.push('Fusion-Ready'); }
    if (needDefense) { synScore += 6; reasons.push(`Counter: ${topDeathLabel || 'Boss Burst'}`); }
    else if (needEarlyAoe) { synScore += 6; reasons.push('Early AoE Patch'); }
    if (allItems.length > 0 && ownedCount === allItems.length) { synScore += 6; reasons.push('100% Owned'); }
    if (!allItems.length) synScore = 0;
    else synScore = Math.max(20, Math.min(100, synScore));

    // Recommended bot tuning for this archetype
    const recommendedTuning = archetype === 'speedrun'
      ? { prioStats: ['damage', 'attackSpeed', 'moveSpeed', 'crit'], fuseUrgency: 'early', goalMode: 'auto', reactionDraft: true, emergencyBurn: true }
      : archetype === 'survival'
        ? { prioStats: ['survival', 'damage', 'xpGain'], fuseUrgency: 'linear', goalMode: 'heal', reactionDraft: true, emergencyBurn: true }
        : archetype === 'farm'
          ? { prioStats: ['gold', 'luck', 'xpGain'], fuseUrgency: 'linear', goalMode: 'gold', reactionDraft: true, emergencyBurn: true }
          : archetype === 'reaction'
            ? { prioStats: ['damage', 'attackSpeed', 'crit'], fuseUrgency: 'linear', goalMode: 'auto', reactionDraft: true, emergencyBurn: true }
            : { prioStats: ['damage', 'attackSpeed', 'survival'], fuseUrgency: 'linear', goalMode: 'auto', reactionDraft: true, emergencyBurn: true };
    if (needDefense && !recommendedTuning.prioStats.includes('survival')) recommendedTuning.prioStats.push('survival');

    return {
      id: `arch_${monKey || 'auto'}_${archetype}`,
      isArchitect: true,
      partner: monName,
      partnerKey: monKey,
      partnerIcon: monIcon,
      name: `Architect · ${archMeta.label.replace(/^[^\w]+/, '').trim()}`,
      archetype,
      archetypeLabel: archMeta.label,
      mapKey: mapObj ? normId(mapObj.id || mapObj.name) : '',
      mapName: mapObj?.name || '',
      score: synScore,
      poolSize: pool.length,
      moves: chosenMoves,
      fusions: chosenFusions,
      gear: chosenItems,
      vitamins: chosenVitamins,
      items: allItems,
      reasons,
      recommendedTuning,
      createdAt: Date.now(),
    };
  }
  state.generateArchitectBlueprint = generateArchitectBlueprint;

  function applyArchitectTuning(bp, syncBot = null) {
    if (!bp?.recommendedTuning) return;
    const t = bp.recommendedTuning;
    if (Array.isArray(t.prioStats) && t.prioStats.length) cfg.prioStats = [...t.prioStats];
    if (t.fuseUrgency) cfg.fuseUrgency = t.fuseUrgency;
    if (t.goalMode) cfg.goalMode = t.goalMode;
    if (t.reactionDraft != null) cfg.reactionDraft = !!t.reactionDraft;
    if (t.emergencyBurn != null) cfg.emergencyBurn = !!t.emergencyBurn;
    cfg.usePlan = true;
    save();
    if (typeof syncBot === 'function') syncBot();
    log(`Architect tuned bot for ${bp.partner} (${bp.archetypeLabel}): prio=${(cfg.prioStats || []).join(',')}, fuse=${cfg.fuseUrgency}`);
  }
  state.applyArchitectTuning = applyArchitectTuning;


