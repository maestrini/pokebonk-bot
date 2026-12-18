  // ==================== Panel UI ====================
  const swRow = (key, label, hot = '', title = '') => `<div class="row" data-sw="${key}"${title ? ` title="${title}"` : ''}><span>${label}${hot ? `<kbd>${hot}</kbd>` : ''}</span><i class="sw"></i></div>`;
  const KIND_EN = { candy: 'Rare Candy', chestkey: 'Chest Key', coin: 'Coin', xp: 'XP', heal: 'Heal', magnet: 'Magnet', bomb: 'Bomb', repel: 'Repel',
    bonk: 'Bonk', freechest: 'Great Ball', chest: 'Poké Ball', cage: 'Caged Pokémon', berry: 'Berry', rock: 'Rock', snorlax: 'Snorlax', altar: 'Altar',
    challenge: 'Challenge Altar', boss: 'Summon Boss', shrine: 'Summon Boss', portal: 'Portal', cursed: 'Cursed Altar', cursedchest: 'Cursed Ball', greed: 'Gengar Altar', rhydon: 'Rhydon',
    meowth: 'Meowth Shop', slots: 'Slots', ditto: 'Ditto', hypno: 'Hypno', psyduck: 'Psyduck', porygon: 'Porygon', dojo: 'Dojo', nest: 'Nest', bill: 'Bill', fossil: 'Fossil',
    unown: 'Unown Altar', unownaltar: 'Unown Altar', glyph: 'Unown Glyph', ruin: 'Unown Ruins' };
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
        #pb-bot .hd{display:flex;align-items:center;gap:8px;padding:8px 10px;cursor:move;touch-action:none;background:rgba(255,255,255,.04);border-radius:10px 10px 0 0}
        #pb-bot .hd b{flex:1;font-size:13px}
        #pb-bot .hd button{background:none;border:0;color:#aab;font-size:15px;cursor:pointer;padding:0 4px}
        #pb-bot .hd button.live-btn{font-size:12px;padding:1px 5px;border-radius:5px;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.05);color:#9aa1b8}
        #pb-bot .hd button.live-btn.on{background:rgba(47,158,90,.28);border-color:rgba(82,224,116,.5);color:#d7ffdf}
        #pb-bot .hd button.live-btn:hover{border-color:rgba(255,255,255,.35);color:#fff}
        #pb-bot .live-stats{display:none;margin:4px 10px 4px;padding:4px 6px;border-radius:6px;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);font-size:10.5px;color:#cfd5ec;grid-template-columns:repeat(3,1fr);gap:2px 6px;text-align:center}
        #pb-bot .live-stats span{color:#8f96b0;display:block;font-size:9.5px}
        #pb-bot .live-stats b{color:#fff;font-weight:600}
        #pb-bot .move-hud{display:none;margin:4px 10px 4px;padding:5px 7px;border-radius:7px;background:rgba(14,22,34,.82);border:1px solid rgba(56,189,248,.3);border-left:3px solid #38bdf8;font-size:10px;color:#d6ecff;line-height:1.3}
        #pb-bot.move-off .move-hud{display:none!important}
        #pb-bot .move-hud .mh-top{display:flex;align-items:center;justify-content:space-between;gap:6px;font-weight:700}
        #pb-bot .move-hud .mh-spd{color:#7dd3fc}
        #pb-bot .move-hud .mh-spd.fast{color:#4ade80}
        #pb-bot .move-hud .mh-spd.turbo{color:#fbbf24}
        #pb-bot .move-hud .mh-bar{position:relative;height:4px;border-radius:2px;background:rgba(255,255,255,.1);margin-top:3px;overflow:hidden}
        #pb-bot .move-hud .mh-bar i{display:block;height:100%;background:linear-gradient(90deg,#38bdf8,#4ade80,#fbbf24);transition:width .16s ease}
        #pb-bot .move-hud .mh-bar::after{content:"";position:absolute;top:0;bottom:0;left:55.5%;width:1px;background:rgba(255,255,255,.45)}
        #pb-bot .move-hud .mh-vis{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:5px}
        #pb-bot .move-hud .mh-keys{display:flex;flex-direction:column;gap:3px;flex:0 0 auto;width:90px}
        #pb-bot .move-hud .mh-krow{display:flex;gap:3px;align-items:center}
        #pb-bot .move-hud .mh-k{display:inline-flex;align-items:center;justify-content:center;width:28px;flex:0 0 28px;height:17px;padding:0;box-sizing:border-box;border-radius:4px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.15);color:#7c8ca8;font:700 8.5px/1 ui-monospace,Consolas,monospace;transition:all .08s;white-space:nowrap}
        #pb-bot .move-hud .mh-k.sh{width:28px;flex:0 0 28px}
        #pb-bot .move-hud .mh-k.sp{width:59px;flex:0 0 59px}
        #pb-bot .move-hud .mh-k.on{background:rgba(56,189,248,.32);border-color:#38bdf8;color:#fff;box-shadow:0 0 6px rgba(56,189,248,.45)}
        #pb-bot .move-hud .mh-k.jump{background:rgba(74,222,128,.35);border-color:#4ade80;color:#fff;box-shadow:0 0 7px rgba(74,222,128,.55)}
        #pb-bot .move-hud .mh-k.glide{background:rgba(56,189,248,.38);border-color:#7dd3fc;color:#fff;box-shadow:0 0 7px rgba(125,211,252,.6)}
        #pb-bot .move-hud .mh-k.slide{background:rgba(251,191,36,.35);border-color:#fbbf24;color:#fff;box-shadow:0 0 7px rgba(251,191,36,.55)}
        #pb-bot .move-hud .mh-k.dive{background:rgba(248,113,113,.38);border-color:#f87171;color:#fff;box-shadow:0 0 7px rgba(248,113,113,.6)}
        #pb-bot .move-hud .mh-comp{flex:0 0 auto;width:46px;height:46px}
        #pb-bot .move-hud .mh-tip{margin-top:4px;padding:2px 5px;border-radius:4px;background:rgba(255,255,255,.06);color:#e2f1ff;font-size:9.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
        #pb-bot .move-hud .mh-pills{display:flex;flex-wrap:wrap;gap:3px;margin-top:4px}
        #pb-bot .move-hud .mh-p{padding:1px 4px;border-radius:3px;background:rgba(255,255,255,.09);color:#cde2ff;font-size:9px;font-weight:700;letter-spacing:.2px}
        #pb-bot .move-hud .mh-p.on{background:rgba(74,222,128,.24);color:#bbf7d0}
        #pb-bot .move-hud .mh-p.hi{background:rgba(251,191,36,.24);color:#fef08a}
        #pb-bot .move-hud .mh-p.cy{background:rgba(56,189,248,.24);color:#bae6fd}
        #pb-bot .sr-live{display:none;margin:4px 10px 4px;padding:5px 7px;border-radius:6px;background:rgba(245,158,11,.12);border:1px solid rgba(251,191,36,.35);border-left:3px solid #fbbf24;font-size:10.5px;color:#fff2cc;line-height:1.35}
        #pb-bot .sr-live .srl-top{display:flex;align-items:center;justify-content:space-between;gap:6px;font-weight:700}
        #pb-bot .sr-live .srl-map{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0;color:#ffe49c}
        #pb-bot .sr-live .srl-goal{flex:0 0 auto;font-size:9.5px;padding:1px 5px;border-radius:4px;background:rgba(251,191,36,.22);color:#fff2cc}
        #pb-bot .sr-live .srl-row{display:flex;align-items:center;justify-content:space-between;gap:6px;margin-top:3px;font-size:10px;color:#dce8ff}
        #pb-bot .sr-live .srl-ok{color:#8ff0a4;font-weight:700}
        #pb-bot .sr-live .srl-warn{color:#ffb4a2;font-weight:700}
        #pb-bot .sr-live .srl-bar{height:3px;border-radius:2px;background:rgba(255,255,255,.12);margin-top:4px;overflow:hidden}
        #pb-bot .sr-live .srl-bar i{display:block;height:100%;background:#4ade80;transition:width .25s ease}
        #pb-bot .sr-live .srl-bar.warn i{background:#f87171}
        #pb-bot .radar-box{display:none;margin:4px 10px 4px;padding:5px 7px;border-radius:6px;background:rgba(16,22,34,.55);border:1px solid rgba(110,168,255,.26);font-size:10.5px}
        #pb-bot .radar-hd{display:flex;align-items:center;gap:6px;cursor:pointer;font-weight:700;color:#b8d4ff}
        #pb-bot .radar-hd > span:first-child{flex:1}
        #pb-bot .radar-pct{font-size:10px;font-weight:700;color:#9ed4ff}
        #pb-bot .radar-box.full .radar-pct{color:#8ff0a4}
        #pb-bot .radar-hd i{font-style:normal;font-size:10px;opacity:.8}
        #pb-bot .radar-ebar{height:3px;border-radius:2px;background:rgba(255,255,255,.1);margin-top:4px;overflow:hidden}
        #pb-bot .radar-ebar i{display:block;height:100%;background:linear-gradient(90deg,#4ea1ff,#7ce38b);transition:width .25s ease}
        #pb-bot .radar-box.full .radar-ebar i{background:#46d369}
        #pb-bot .radar-box.closed .radar-body{display:none}
        #pb-bot .radar-body{display:flex;align-items:center;gap:8px;margin-top:5px}
        #pb-bot #pb-radar{width:118px;height:118px;border-radius:6px;background:#0d121e;border:1px solid rgba(255,255,255,.12);flex:0 0 auto;cursor:crosshair}
        #pb-bot .radar-leg{display:flex;flex-direction:column;gap:2px;font-size:9.5px;color:#9eb0d0;line-height:1.25}
        #pb-bot .radar-leg span{display:flex;align-items:center;gap:4px}
        #pb-bot .radar-leg i{display:inline-block;width:7px;height:7px;border-radius:50%;flex:0 0 auto}
        #pb-bot .bk-row{display:grid;grid-template-columns:1fr 1fr;gap:4px;margin-top:5px}
        #pb-bot.live-off .live-wrap{display:none}
        #pb-bot .tg-mini{display:none;margin:3px 10px 4px;padding:3px 6px;border-radius:5px;background:rgba(18,24,38,.72);border:1px solid rgba(114,166,255,.22);border-left:3px solid #5aa9ff;font-size:10.5px;line-height:1.3;color:#dce8ff;align-items:center;gap:5px;white-space:nowrap;overflow:hidden}
        #pb-bot.live-off .tg-mini.on{display:flex}
        #pb-bot .tg-mini .tgm-pri{font-weight:700;color:#fff;overflow:hidden;text-overflow:ellipsis;min-width:0}
        #pb-bot .tg-mini .tgm-sec{color:#ffe4a3;font-size:10px;overflow:hidden;text-overflow:ellipsis;min-width:0}
        #pb-bot .tg-mini .tgm-dist{margin-left:auto;flex:0 0 auto;font-size:9.5px;font-weight:700;color:#9ed4ff}
        #pb-bot .st{margin:8px 10px 2px;padding:4px 8px;border-radius:6px;font-weight:600;text-align:center}
        #pb-bot .on{background:#1d5e36;color:#c9f7d8}#pb-bot .off{background:#6b2525;color:#ffd6d6}
        #pb-bot .tg{display:none;margin:4px 10px 4px;padding:6px 7px;border-radius:7px;background:rgba(18,24,38,.72);border:1px solid rgba(114,166,255,.26);border-left:3px solid #5aa9ff;font-size:11px;line-height:1.35}
        #pb-bot .tg .tg-pri{display:flex;align-items:center;gap:6px}
        #pb-bot .tg .tg-ico{font-size:14px;flex:0 0 auto;line-height:1}
        #pb-bot .tg .tg-lbl{font-size:9px;font-weight:700;text-transform:uppercase;letter-spacing:.35px;padding:1px 4px;border-radius:4px;background:rgba(90,169,255,.22);color:#cce3ff;flex:0 0 auto}
        #pb-bot .tg .tg-name{flex:1;min-width:0;font-weight:700;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
        #pb-bot .tg .tg-dist{flex:0 0 auto;font-size:10px;font-weight:700;color:#9ed4ff}
        #pb-bot .tg .tg-sec{display:flex;align-items:center;gap:5px;margin-top:4px;padding-top:4px;border-top:1px dashed rgba(255,255,255,.09);font-size:10.5px;color:#ffe4a3}
        #pb-bot .tg .tg-sec .tg-lbl{background:rgba(251,191,36,.2);color:#ffe49c}
        #pb-bot .tg .tg-sec.next{color:#b4c6e2}
        #pb-bot .tg .tg-sec.next .tg-lbl{background:rgba(148,163,184,.2);color:#cbd5e1}
        #pb-bot .tg .tg-sec.idle{color:#77839e;opacity:.8}
        #pb-bot .tg .tg-sec.idle .tg-lbl{background:rgba(255,255,255,.07);color:#8f96b0}
        #pb-bot .tg .tg-route{display:flex;flex-wrap:wrap;align-items:center;gap:3px;margin-top:4px;padding-top:4px;border-top:1px solid rgba(255,255,255,.07);font-size:9.5px;color:#b8d4ff}
        #pb-bot .tg .tg-hop{padding:1px 5px;border-radius:4px;background:rgba(56,189,248,.16);color:#d7f1ff;font-weight:600}
        #pb-bot .tg .tg-hop.cur{background:rgba(251,191,36,.22);color:#ffebb3;border:1px solid rgba(251,191,36,.4)}
        #pb-bot .tg .tg-pills{display:flex;flex-wrap:wrap;gap:3px;margin-top:4px}
        #pb-bot .tg .tg-pill{padding:1px 5px;border-radius:4px;background:rgba(255,255,255,.08);color:#c7daf7;font-size:9.5px;font-weight:600}
        #pb-bot .tg .tg-pill.warn{background:rgba(242,165,22,.22);color:#ffe09c}
        #pb-bot .tg .tg-pill.ok{background:rgba(46,160,67,.25);color:#bdf5c9}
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
        #pb-bot .log{font:10.5px/1.38 ui-monospace,Consolas,monospace;color:#a8b2cc;white-space:pre-line;min-height:24px;max-height:175px;overflow-y:auto;padding:4px 5px;border-radius:5px;background:rgba(8,10,16,.55);border:1px solid rgba(255,255,255,.07);user-select:text}
        #pb-bot .log-bar{display:flex;align-items:center;justify-content:space-between;gap:6px;margin-bottom:4px;font-size:10px;color:#8f96b0}
        #pb-bot .log-btns{display:flex;gap:4px}
        #pb-bot .log-btns .pbtn{padding:1px 6px;font-size:10px}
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
        #pb-bot.min.live-off{opacity:.5;transition:opacity .15s}
        #pb-bot.min.live-off:hover{opacity:.92}
        #pb-bot.min .body{display:none}
        html.pb-mobile #pb-bot{width:min(300px,calc(100vw - 16px));max-height:calc(100dvh - 16px);font-size:13.5px;-webkit-overflow-scrolling:touch}
        html.pb-mobile #pb-bot .hd{padding:10px 10px;gap:6px}
        html.pb-mobile #pb-bot .hd button.live-btn{font-size:14px;padding:4px 7px}
        html.pb-mobile #pb-bot .hd button#pb-min{font-size:18px;padding:2px 8px}
        html.pb-mobile #pb-bot .row{padding:6px 0;min-height:32px}
        html.pb-mobile #pb-bot .sw{width:38px;height:22px;border-radius:11px}
        html.pb-mobile #pb-bot .sw::after{width:18px;height:18px;top:2px;left:2px}
        html.pb-mobile #pb-bot .sw.y::after{left:18px}
        html.pb-mobile #pb-bot select,html.pb-mobile #pb-bot input[type=number]{padding:5px 6px;font-size:13px;max-width:150px}
        html.pb-mobile #pb-bot .pbtn,html.pb-mobile #pb-bot .chip{padding:7px 4px;font-size:12px}
      </style>
      <div class="hd"><b>PokéBonk Bot</b><button type="button" id="pb-mute-tog" class="live-btn" title="Mute / Unmute Game Audio">🔊</button><button type="button" id="pb-move-tog" class="live-btn" title="Show / Hide Movement Indicators">🏃</button><button type="button" id="pb-live-tog" class="live-btn" title="Show / Hide Live Run Details (F3)">📊</button><button id="pb-min" title="Collapse / Expand (F2)">–</button></div>
      <div class="st off" id="pb-st">Waiting for run to start...</div>
      <button type="button" class="ap-stop" id="pb-stop-ap">⏹ Stop Auto-Run</button>
      <div class="tg-mini" id="pb-tg-mini"></div>
      <div class="live-wrap" id="pb-live-wrap">
        <div class="live-stats" id="pb-live-stats"></div>
        <div class="move-hud" id="pb-move-hud"></div>
        <div class="sr-live" id="pb-sr-live"></div>
        <div class="tg" id="pb-tg"></div>
        <div class="radar-box" id="pb-radar-box">
          <div class="radar-hd" id="pb-radar-tog"><span>🗺️ Map Radar</span><span class="radar-pct" id="pb-radar-pct">0% (0/25)</span><i id="pb-radar-arr">▾</i></div>
          <div class="radar-ebar"><i id="pb-radar-bar" style="width:0%"></i></div>
          <div class="radar-body">
            <canvas id="pb-radar" width="144" height="144"></canvas>
            <div class="radar-leg">
              <span><i style="background:#fff"></i>You</span>
              <span><i style="background:#ff5c5c"></i>Boss / Shrine</span>
              <span><i style="background:#b97cff"></i>Portal</span>
              <span><i style="background:#38bdf8"></i>Bill / Path</span>
              <span><i style="background:#fbbf24"></i>Chest / 2nd</span>
              <span><i style="background:#4ade80"></i>Catch / Seen</span>
            </div>
          </div>
        </div>
        <div class="goal-hud" id="pb-goal-hud"></div>
        <div class="bguide" id="pb-build-guide"></div>
      </div>
      <div class="body">
        <div class="sec" data-sec="Presets"><h4><span>🎛️ Presets</span><i>▾</i></h4><div class="sec-b">
          <div class="presets">
            <button type="button" class="pbtn" data-pre="balanced" title="Balanced farming defaults">Balanced</button>
            <button type="button" class="pbtn" data-pre="luck" title="Prioritize Luck/XP/Gold, allow Curse & Purple Altars, Overtime farm">Luck</button>
            <button type="button" class="pbtn" data-pre="rush" title="Immediate boss rush with DPS stats & 3 seals">Boss Rush</button>
            <button type="button" class="pbtn rst" data-pre="reset" title="Reset all settings to defaults">Reset</button>
          </div>
          <div class="bk-row">
            <button type="button" class="pbtn" id="pb-pre-save" title="Save your current settings to the Custom Preset slot (preserved across Reset)">💾 Save Custom</button>
            <button type="button" class="pbtn" id="pb-pre-load" title="Load your saved Custom Preset">⭐ Load Custom</button>
          </div>
          <div class="bk-row">
            <button type="button" class="pbtn" id="pb-sec-collapse" title="Collapse all settings sections">⊟ Collapse All</button>
            <button type="button" class="pbtn" id="pb-sec-expand" title="Expand all settings sections">⊞ Expand All</button>
          </div>
        </div></div>
        <div class="sec" data-sec="Run"><h4><span>🎮 Run</span><i>▾</i></h4><div class="sec-b">
          <label class="row">Difficulty <select id="pb-rdiff">
            <option value="highest">Auto (Highest)</option><option value="normal">Normal</option>
            <option value="hard">Hard</option><option value="nightmare">Nightmare</option>
            <option value="current">Keep current</option></select></label>
          <label class="row">Map <select id="pb-rmap">
            <option value="auto">Auto (Optimal)</option><option value="random">Random</option>
            <option value="cycle">Cycle</option><option value="specific">Pick (Specific)</option>
            <option value="keep">Keep current</option></select></label>
          <label class="row">Pick <select id="pb-rpick">
            <option value="auto">Auto (Top #1)</option><option value="random">Random (Equal)</option>
            <option value="cycle">Cycle (Equal)</option><option value="specific">Pick (Specific)</option>
            <option value="keep">Keep current</option></select></label>
          <label class="row">Auto-adjust diff/seals <select id="pb-adj">
            <option value="0">Off</option><option value="1">After 1 run</option>
            <option value="2">After 2 same</option><option value="3">After 3 same</option>
            <option value="4">After 4 same</option><option value="5">After 5 same</option></select></label>
        </div></div>
        <div class="sec" data-sec="Movement & Exploration"><h4><span>🧭 Movement &amp; Exploration</span><i>▾</i></h4><div class="sec-b">
          ${swRow('autoMove', 'Auto-move + loot', 'F8')}
          ${swRow('smoothMove', 'Smooth movement (anti-jerk)', '', 'Frame-rate-independent angular turn smoothing & micro-twitch deadband at full speed; hazards & fleeing always snap instantly')}
          ${swRow('autoDodge', 'Dash when surrounded')}
          ${swRow('safeDash', 'Safe dash vector &amp; adaptive kiting')}
          ${swRow('dodgeHazards', 'Dodge projectiles &amp; boss AoE')}
          ${swRow('hpScaledEvasion', 'Scale evasion down at high / full HP', '', 'Gradually weakens mob & projectile swerving the higher your HP and the longer you stay at full HP (snaps back on hit)')}
          ${swRow('ignoreDangerFullHp', 'Ignore hazards &amp; projectiles on full HP', '', 'Completely skip projectile, beam, and AoE dodging while at full HP (snaps back immediately on any hit)')}
          ${swRow('relaxEvasiveFullHp', 'Relax dashes &amp; kiting at full HP', '', 'Tone down evasive Shift-dashes and extra repulsion after staying untouched at full HP for 8+ seconds (snaps back on hit)')}
          ${swRow('autoJump', 'Auto-jump (anti-stuck)', 'F6')}
          <label class="row" title="Always jump | Bonk tech (true PokéBonk Quake air-strafe up to 1.7x speed, frame-1 landBuffer B-hop, 2.3x ice slide tap, glide-brake suppression) | Travel/Flee/Stuck | Only when stuck">Jump mode <select id="pb-jump">
            <option value="always">Always jump</option><option value="bonk">Bonk tech (B-hop / Slide)</option><option value="bonk_noglide">Bonk tech (no glide)</option><option value="combat">Travel / Flee / Stuck</option><option value="stuck">Only when stuck</option></select></label>
          ${swRow('autoMultiJump', 'Air Balloon / extra mid-air jumps', '', 'Automatically chain extra mid-air jumps (Air Balloon / multi-jump) while traveling, fleeing, or climbing')}
          ${swRow('autoGlide', 'Hold Space to glide (Flying / Air Balloon)', '', 'Hold Space while airborne with Charizard / Flying / floating Pokémon or Air Balloon to glide over mobs (drops cleanly onto close chests/portals)')}
          ${swRow('smartTerrain', 'Smart terrain, lava &amp; water routing', '', 'Uses exact arena radius, cliff/building lookahead, avoids lava (non-Fire), avoids/jumps deep water (non-Water), and surfs water (+35% speed on Water types)')}
          ${swRow('smartClimb', 'Cliff-climbing awareness', '', 'Lets Fighting, Bug, Ghost, and floating Pokémon climb straight up cliffs instead of sidestepping away')}
          ${swRow('iceSkate', 'Ice-skating momentum (+50% speed)', '', 'Smooths turns on ice (slip > 0.5) to maintain full skateT momentum alongside 2.3× ice slides')}
          ${swRow('exploreMap', 'Explore whole map for all zones')}
          ${swRow('exploreAfterClear', 'Explore after active enemies are cleared')}
          ${swRow('mapClickGoal', 'Map click overrides Goal #1', '', 'Click or tap any marker/location on the expanded map or Map Radar to override Goal #1 until done (works on Desktop, Mobile & Userscript)')}
          ${swRow('camFollowWalk', 'Camera looks in walking direction', '', 'Google-Maps-style camera lock: smoothly rotates the camera to face your walking direction (also toggleable via the bottom-right compass during a run)')}
          ${swRow('noExploreSanctuary', "Don't explore map in Sanctuary")}
          ${swRow('secondaryGoal', 'Secondary goals (loot/open on the way)')}
          ${swRow('secGoalBoss', 'Secondary goals during Boss fight', '', 'While fighting a Boss, safely scoop nearby high-value pickups, chests, or heals around your kiting ring without walking into the Boss')}
          <label class="row" title="Forward cone half-angle for 2nd goals (smaller = stricter straight ahead, never turns around)">2nd goal forward cone (°) <input type="number" id="pb-cone" min="25" max="120"></label>
          ${swRow('tryUnknown', 'Try unknown map objects', '', 'Future-proof: automatically approach and try newly added / unrecognized interactables on the map (E or stand-to-charge), skipping safely if unresponsive')}
        </div></div>
        <div class="sec" data-sec="Combat"><h4><span>⚔️ Combat</span><i>▾</i></h4><div class="sec-b">
          ${swRow('fight', 'Fight to level up (approach &amp; orbit)')}
          <label class="row">Combat priority (0-10) <input type="number" id="pb-fw" min="0" max="10"></label>
          ${swRow('hunt', 'Hunt: capture / shiny / treasure / elite / boss')}
          ${swRow('huntRoaming', 'Hunt roaming Pokémon', '', 'Immediately chase and intercept roaming/fleeing Legendary or timed event Pokémon with predictive lead pursuit')}
          ${swRow('focusLock', 'Focus-fire target lock (Boss / Shiny)', '', 'Sets PokéBonk target lock onto active Boss, Shiny, Treasure, or Elite so you and all allies focus-fire priority enemies')}
          ${swRow('itemSlideTech', 'Item &amp; Dive-Slam combat tech', '', 'Uses Shed Shell i-frame slides against AoEs, Mach Bike ramming slides through crowds, Iron Ball quake landings, and airborne Dive-Slam with Air Balloon / dive relics')}
          ${swRow('megaAggro', 'Mega Form crowd-push immunity', '', 'Relaxes crowd-repulsion while Mega/Max Form is active (enemies cannot push you), keeping full DPS uptime on Bosses & objectives')}
          ${swRow('autoOrbs', 'Auto-use Orbs (B)', '', 'Automatically fires carried Orbs via KeyB: Light immediately, Heal below 65% HP, Magnet on high XP/post-boss, Blast/Sleep/Stun on crowds & Bosses')}
          ${swRow('bossGimmicks', 'Boss arena weak-point gimmicks', '', 'Automatically plays boss arena mechanics such as luring Charizard over steam vents and taking high-ground mesas against Groudon quakes')}
          ${swRow('shrineBossEvade', 'Shrine Boss shape &amp; giant-circle evasion', '', 'Evades Shrine/Legendary special attack shapes even at full HP: Calm Bubbles, rotating multi-arm sweeps, flame cones, shockwave jumps, hazard pools & wall-safe giant circles')}
          ${swRow('clearMob', 'Clear large crowds (orbit edge)')}
          <label class="row">Clear mob: min within 15m <input type="number" id="pb-clr" min="5" max="200"></label>
        </div></div>
        <div class="sec" data-sec="Ult & Mega Form"><h4><span>⚡ Ult &amp; Mega Form</span><i>▾</i></h4><div class="sec-b">
          ${swRow('autoUlt', 'Auto Ultimate (R) on crowds')}
          ${swRow('bossRiftUltSpam', 'Spam Ult (R) in Boss &amp; Rift fights', '', 'Fire Ultimate (R) immediately whenever ready during active Boss fights and Rift fields, ignoring the crowd minimum')}
          <label class="row">Ult: min enemies within 10m <input type="number" id="pb-ult" min="1" max="60"></label>
          ${swRow('ultDive', 'Dive into crowd for Ult, then retreat')}
          ${swRow('autoForm', 'Auto Mega / Max Form (F)')}
          ${swRow('oneMegaPerZone', 'Only one Mega per zone', '', 'Restrict Mega Evolution / Forma Máxima (F) to at most once per zone/stage')}
          ${swRow('emergencyBurn', 'Emergency low-HP burn (<25% HP)', '', 'When HP drops below 25% near enemies, immediately fire Ult (R) or Mega (F) as a panic survival save (overrides crowd min & boss hold)')}
          <label class="row">Mega / Max Form <select id="pb-fmode">
            <option value="smart">Boss + End/Swarm/Low HP</option><option value="boss">Boss only</option>
            <option value="always">Whenever ready</option></select></label>
          <label class="row">Mega min boss stage <select id="pb-mstage">
            <option value="1">Stage 1+ (Any boss)</option><option value="2">Stage 2+ boss</option>
            <option value="3">Stage 3+ / Sanctuary</option><option value="4">Sanctuary / OT only</option></select></label>
          ${swRow('bossBurstAlign', 'Hold Ult &amp; Mega for Boss burst')}
        </div></div>
        <div class="sec" data-sec="Survival"><h4><span>🛡️ Survival</span><i>▾</i></h4><div class="sec-b">
          ${swRow('flee', 'Flee + seek heal at low HP')}
          <label class="row">Flee below HP % <input type="number" id="pb-flee" min="5" max="90"></label>
          ${swRow('smartCollapse', 'Exact Swarm Collapse &amp; Heal-Throttle exit', '', 'Uses PokéBonk exact collapseIn() countdown and tideHealK() heal-throttle to leave Portal Camp / Overtime safely right before collapse')}
          ${swRow('autoReleaseLevels', 'Auto-release held level-ups (L)', '', 'If PokéBonk in-game Hold Level-Ups is enabled, presses KeyL to cash in stacked levels before Bosses, Portals, or at 3+ stacked levels')}
          ${swRow('adaptiveTempo', 'Adaptive Run Tempo (seals/rifts/risk)')}
        </div></div>
        <div class="sec" data-sec="Loot & Catching"><h4><span>🧲 Loot &amp; Catching</span><i>▾</i></h4><div class="sec-b">
          ${swRow('getMeta', 'Meta resources (Bonk, leads)')}
          ${swRow('getMons', 'Catch weakened Pokémon')}
          ${swRow('replaceShinyAlly', 'Replace weakest ally for Shiny Alpha')}
          ${swRow('freeCage', 'Free caged Pokémon (paid)')}
          ${swRow('getLoot', 'Coins / Items / XP')}
          <label class="row">XP orb priority (0-10) <input type="number" id="pb-xpw" min="0" max="10"></label>
          ${swRow('xpClusters', 'Vacuum dense XP clusters first')}
          ${swRow('xpDensityField', 'XP / Coin density-field steering', '', 'Steer smoothly through the densest forward XP/coin patch instead of chasing single orbs in circles (always lowest priority)')}
          <label class="row" title="Sampling radius (m) for the XP / Coin density field">Density field radius (m) <input type="number" id="pb-xprad" min="8" max="35"></label>
          ${swRow('smartMagnet', 'Smart Magnet hold &amp; pre-exit sweep')}
          <label class="row" title="Minimum ground XP orbs to pop a held Magnet early (0 = hold strictly until late zone / post-boss)">Magnet min XP orbs <input type="number" id="pb-magxp" min="0" max="1000"></label>
        </div></div>
        <div class="sec" data-sec="Poké Balls & Altars"><h4><span>🔴 Poké Balls &amp; Altars</span><i>▾</i></h4><div class="sec-b">
          <label class="row">Interactable boost (1-5) <input type="number" id="pb-iab" min="1" max="5"></label>
          ${swRow('openFree', 'Free Poké Balls')}
          ${swRow('openPaid', 'Paid Poké Balls (if affordable)')}
          ${swRow('goldReserve', 'Reserve gold for Shop / Caged Mons')}
          ${swRow('useMisc', 'Magnemite / Berries / Rocks / Altars')}
          ${swRow('risky', 'Cursed Altar / Ball / Rhydon (risky)')}
          ${swRow('maxRhydon', 'Max Rhydon on interact (all 3 roars)', '', 'When interacting with Rhydon, stay and keep activating it until all 3 roars are maxed (unless boss is already awake)')}
          ${swRow('usePurpleAltars', 'Purple / Golden / Gengar altars')}
        </div></div>
        <div class="sec" data-sec="NPCs & Shop"><h4><span>🏪 NPCs &amp; Shop</span><i>▾</i></h4><div class="sec-b">
          ${swRow('useNpc', 'Shop / Ditto / Dojo / Bill etc.')}
          ${swRow('shopMultiBuy', 'Shop: buy multiple items')}
          ${swRow('shopQualityFloor', 'Shop: skip low-tier filler early')}
          ${swRow('shopBuyAll', 'Shop: use Buy All button', '', "Click Meowth's Buy All button when affordable to quickly spend surplus gold")}
          ${swRow('shopRestock', 'Shop: auto-Restock with spare gold', '', "Click Meowth's Restock button after buying while surplus gold remains")}
          <label class="row" title="Maximum Restocks per Meowth visit (0 = unlimited until out of gold)">Shop max restocks (0 = ∞) <input type="number" id="pb-srestock" min="0" max="50"></label>
          <label class="row">Slot machine <select id="pb-slots">
            <option value="off">Off (save gold)</option><option value="single">Single spin</option>
            <option value="x10">x10 multi-spin</option><option value="max">All-in (Máximo)</option></select></label>
          <label class="row">Ditto copy <select id="pb-ditto">
            <option value="smart">Smart (Plan &gt; Rarity &gt; Stage)</option><option value="plan">Build Plan First</option>
            <option value="rarity">Highest Rarity</option><option value="damage">Damage / Crit / Spd</option>
            <option value="econ">Gold / XP / Luck</option><option value="survival">HP / Armor / Sustain</option>
            <option value="skip">Skip (never visit)</option><option value="manual">Manual (let me pick)</option></select></label>
          ${swRow('dittoHold', 'Ditto: hold until strong item / pre-exit')}
          ${swRow('startMaxRevive', 'Start with Max Revive (Ditto copy right away)')}
          <label class="row">Fossil choice <select id="pb-fossil">
            <option value="smart">Smart (HP-aware)</option><option value="option1">Always Option #1</option>
            <option value="option2">Always Option #2</option><option value="skip">Skip (save HP)</option></select></label>
          <label class="row">Dojo / Porygon / Nest <select id="pb-dojo" title="Dojo: always presses Select (E) on the pre-picked challenge. Porygon / Nest: card choice mode. Skip: never visit the Dojo.">
            <option value="smart">Smart (HP-aware)</option><option value="safe">Safe (avoid risk)</option>
            <option value="risky">Risky (max reward)</option><option value="skip">Skip Dojo (Later)</option></select></label>
          <label class="row">Hypno (forget) <select id="pb-hypno">
            <option value="smart">Smart (Plan &amp; Softlock)</option><option value="skip">Skip (never visit)</option>
            <option value="manual">Manual (let me pick)</option></select></label>
          <label class="row">Psyduck <select id="pb-psyduck" title="1 = Calm down, 2 = Heal, 3 = Leave">
            <option value="auto">Auto (Heal &lt;75% else Calm)</option><option value="calm">Calm down (#1)</option>
            <option value="heal">Heal (#2)</option><option value="skip">Skip / Leave (#3)</option>
            <option value="manual">Manual (let me pick)</option></select></label>
        </div></div>
        <div class="sec" data-sec="Fusion & Rifts"><h4><span>🧬 Fusion &amp; Rifts</span><i>▾</i></h4><div class="sec-b">
          ${swRow('fuseBeforeLeave', 'Fuse moves before leaving zone')}
          <label class="row">Fusion urgency <select id="pb-furg">
            <option value="off">Off</option><option value="linear">Linear (0→100%)</option>
            <option value="late">Late / Back-loaded</option><option value="early">Early / Front-loaded</option>
            <option value="endOnly">End / Portal only</option><option value="always">Always high</option></select></label>
          <label class="row">Rush Bill at max <select id="pb-brush">
            <option value="off">Off</option><option value="allMaxed">All attacks maxed</option>
            <option value="fullSlots">Slots full + pair ready</option><option value="anyReady">Any Lv 8 pair ready</option></select></label>
          ${swRow('allowMissingNoSoftlock', 'Allow MissingNo. fusion if softlocked')}
          ${swRow('rifts', 'Rift automation (open &amp; enter)')}
          ${swRow('relicTakeNone', 'Rift relic: "Take none" instead of a downgrade')}
          ${swRow('saveIncense3', 'Save 3 incense for Fused Rifts')}
          <label class="row">Rift affix <select id="pb-raffix">
            <option value="smart">Goal &amp; Safe</option><option value="stars">Highest Stars</option>
            <option value="safe">Safest</option></select></label>
        </div></div>
        <div class="sec" data-sec="Boss, Portal & Sanctuary"><h4><span>🚪 Boss, Portal &amp; Sanctuary</span><i>▾</i></h4><div class="sec-b">
          ${swRow('bossAt3', 'Auto-summon stage boss')}
          <label class="row">Summon boss at <select id="pb-bmin">
            <option value="10">Immediately</option><option value="5">5 min left</option>
            <option value="4">4 min left</option><option value="3">3 min left</option>
            <option value="2">2 min left</option><option value="1">1 min left</option></select></label>
          <label class="row">Boss seals <select id="pb-seals">
            <option value="0">0 seals</option><option value="1">1 seal</option>
            <option value="2">2 seals</option><option value="3">3 seals</option></select></label>
          ${swRow('portal', 'Enter portal when ready')}
          ${swRow('stayAtPortal', 'Stay at portal until low HP')}
          ${swRow('sanctuaryStayAtPortal', 'Sanctuary: stay/camp at portal')}
          <label class="row">Leave portal below HP % <input type="number" id="pb-plhp" min="5" max="95"></label>
          ${swRow('campCollectDrops', 'Collect boss / portal drops before leaving', '', 'Sweeps boss drops & chests around the boss death spot or portal before leaving or starting Portal Camp (fast high-value-only sweep in Speedrun)')}
          ${swRow('campNoDmgExpand', 'Expand camp leash while taking no damage')}
          ${swRow('campReturnOnDamage', 'Return to portal after taking damage')}
          <div class="row" title="Max distance from portal for 2nd goals while camping (0 = strict; 300+ = full map; expands over time at full HP when Expand camp leash is ON)"><span>Portal camp max leash (m)</span><span style="display:flex;align-items:center;gap:4px"><input type="number" id="pb-pleash" min="0" max="400" style="width:52px"><button type="button" id="pb-pleash-full" class="pbtn" style="padding:1px 5px;font-size:10px" title="Set max leash to full map">Full</button></span></div>
          ${swRow('sanctuaryStrictCamp', 'Sanctuary: ignore camp leash (stay at portal, no circle)')}
          ${swRow('sanctuaryCampCircle', 'Sanctuary: portal camp run in circle')}
          ${swRow('portalCampCircle', 'Portal camp: run in circle (any map)')}
          ${swRow('campUltSpam', 'Portal camp: spam Ult (hold R)')}
          ${swRow('campMegaSpam', 'Portal camp: spam Mega (hold F)')}
          ${swRow('enterOvertime', 'Enter Overtime after Sanctuary')}
          <label class="row">Overtime tiers <select id="pb-ottier" title="Which Overtime tier/escalation card to pick first">
            <option value="soft">Soft first (safest)</option>
            <option value="hard">Hard first (max reward)</option></select></label>
          <label class="row">Max Overtime min (0 = off) <input type="number" id="pb-otmax" min="0" max="60" title="Auto-cash out via Sanctuary portal after N minutes in Overtime (0 = stay until low HP)"></label>
          <label class="row">Next zone choice <select id="pb-zchoice" title="How to pick between zones when a zone-selection modal opens">
            <option value="smart">Smart (Mode &amp; Goal-aware)</option><option value="shiny">Shiny First</option>
            <option value="fast">Fast (Speedrun / XP / DPS)</option><option value="farm">Farm (Dust / Gold / Loot)</option>
            <option value="safe">Safe (Avoid curses/hazards)</option><option value="risky">Risky (Max reward)</option>
            <option value="manual">Manual (let me pick)</option></select></label>
          ${swRow('zonePreferShiny', 'Prioritize Shiny zones', '', 'Strongly prioritize any next-zone card mentioning Shiny / ✨')}
        </div></div>
        <div class="sec" data-sec="Speedrun"><h4><span>⚡ Speedrun</span><i>▾</i></h4><div class="sec-b">
          ${swRow('speedrunUseBillNear', "Use Bill's Machine if nearby &amp; ready", '', 'In Speedrun: fuse Lv 8+ moves at Bill when within max detour distance (big DPS boost for faster Boss kills)')}
          <label class="row" title="Max distance (m) to detour to Bill's Machine during Speedrun">Bill max detour (m) <input type="number" id="pb-srbilld" min="8" max="120"></label>
          ${swRow('speedrunZeroSeals', 'Force 0 Boss Seals in Speedrun', '', 'Awaken Bosses with 0 Challenge Seals in Speedrun for the fastest kills')}
          ${swRow('speedrunSkipAltars', 'Skip Altars / Temples in Speedrun', '', 'Ignore stand-to-charge Altars and Temples during Speedrun')}
          ${swRow('speedrunBossDrops', 'Loot Boss / Portal drops in Speedrun', '', 'Quick high-value-only drop sweep (max 6s) around Boss / Portal before entering portal')}
          ${swRow('speedrunSkipHunts', 'Skip side hunts (Alphas / Treasure / Elites)', '', 'Ignore Alpha, Treasure, and Elite side hunts during Speedrun (still fights Boss & Shinies)')}
          ${swRow('speedrunInstantS23', 'Instant Stage 2 &amp; 3 Boss summon (0s)', '', 'Only wait on Stage 1 for early levels/items; summon Stage 2 and 3 Bosses immediately at 0s')}
          ${swRow('speedrunSkipPaidBalls', 'Skip Paid Poké Balls (Free Great Balls only)', '', 'Skip paid Poké Ball detours during Speedrun for pure forward speed')}
          ${swRow('speedrunSkipNpcs', 'Skip NPC power-ups (Snorlax/Porygon/Nest/Rocks)', '', 'Pure Boss-rush: skip Snorlax, Porygon, Nest, Psyduck, and Rocks during Speedrun')}
          ${swRow('speedrunUseDittoNear', 'Allow nearby Ditto without Max Revive', '', 'Duplicate a strong item at a nearby Ditto (within Bill detour distance) during Speedrun even when Start with Max Revive is OFF')}
        </div></div>
        <div class="sec" data-sec="Endless"><h4><span>♾️ Endless / Survival</span><i>▾</i></h4><div class="sec-b">
          <label class="row">Game mode <select id="pb-gmode" title="Select Classic or Survival (Endless) mode automatically on the Choose Map screen">
            <option value="classic">Classic (3 Zones + Shrine)</option>
            <option value="endless">♾️ Survival (Endless)</option></select></label>
          <label class="row">Milestone Pact <select id="pb-epact" title="How to choose 5-minute Milestone Pacts in Survival (Endless)">
            <option value="smart">Smart (HP &amp; Phase-aware)</option>
            <option value="greedy">Greedy (Max Boon)</option>
            <option value="safe">Safe (Avoid lethal banes)</option>
            <option value="skip">Skip (Always refuse)</option>
            <option value="manual">Manual (let me pick)</option></select></label>
          ${swRow('endlessApocSafe', 'Cataclysm / Apocalypse safe kiting', '', 'Widen kiting distance, disable full-HP hazard ignore, and boost survival cards once Endless Night or Apocalypse begins')}
          ${swRow('endlessRiftPrio', 'Prioritize Rifts in Survival', '', 'Prioritize sealing open Rifts in Survival so they do not overflow and buff the horde')}
        </div></div>
        <div class="sec" data-sec="Cards & Build Plan"><h4><span>🃏 Cards &amp; Build Plan</span><i>▾</i></h4><div class="sec-b">
          ${swRow('autoPick', 'Auto-pick level-up cards', 'F9')}
          <label class="row">Card preference <select id="pb-pref">
            <option value="farm">Farm (Rarity + XP/Gold)</option><option value="rarity">Rarity only</option>
            <option value="moves">Moves first</option><option value="stats">Stats first</option></select></label>
          ${swRow('usePlan', 'Prioritize Build Plan cards/items')}
          <label class="row">Build Plan vs rarity <select id="pb-planw" title="How many rarity tiers a Build Plan card/item/relic can overcome">
            <option value="0">Same rarity only (tie-break)</option><option value="1">Up to 1 rarity gap</option>
            <option value="2">Up to 2 rarity gaps</option><option value="3">Up to 3 rarity gaps</option>
            <option value="always">Always Build Plan</option></select></label>
          ${swRow('protectPlanSlots', 'Protect move slots for Build Plan')}
          ${swRow('stageDrafting', 'Stage-aware drafting (Econ → DPS)')}
          ${swRow('inRunCriteriaDraft', 'Boost cards for active challenge criteria')}
          ${swRow('reactionDraft', 'Elemental reaction combo drafting', '', 'Boost new-move level-up offers that complete an elemental reaction pair with your equipped moves (Water+Electric/Ice, Fire+Grass/Poison/Ice)')}
          ${swRow('autoPivotChallenge', 'Auto-pivot when challenge met')}
          ${swRow('allowCurse', 'Allow Difficulty / Curse cards')}
        </div></div>
        <div class="sec" data-sec="Rerolls, Banishes & Modals"><h4><span>🎲 Rerolls, Banishes &amp; Modals</span><i>▾</i></h4><div class="sec-b">
          ${swRow('autoReroll', 'Reroll if all 3 cards are junk')}
          ${swRow('smartReroll', 'Smart reroll/banish (Plan &amp; Fusion)')}
          <label class="row">Keep rerolls in reserve <input type="number" id="pb-kr" min="0" max="20"></label>
          ${swRow('autoBanish', 'Banish recurring junk cards')}
          <label class="row">Keep banishes in reserve <input type="number" id="pb-kb" min="0" max="20"></label>
          ${swRow('autoItem', 'Auto-pick Poké Ball items')}
          ${swRow('autoBless', 'Auto-pick blessings')}
          ${swRow('autoModal', 'Auto-handle other modals')}
          <label class="row" title="If clicking the same modal option N times in a row changes nothing, automatically switch to the next option">Switch option after no-ops <input type="number" id="pb-noop" min="1" max="50"></label>
        </div></div>
        <div class="sec" data-sec="Priority Stats"><h4><span>⭐ Priority Stats (Cards / Items / Shop)</span><i>▾</i></h4><div class="sec-b">
          <div class="chips" id="pb-prio"></div>
        </div></div>
        <div class="sec" data-sec="Auto-Restart & Watchdog"><h4><span>🔁 Auto-Restart &amp; Watchdog</span><i>▾</i></h4><div class="sec-b">
          ${swRow('autoRestart', 'Auto-start next run', 'F10')}
          ${swRow('autoDifficulty', 'Auto-select highest difficulty')}
          <label class="row">Next run delay (sec) <input type="number" id="pb-delay" min="0" max="60"></label>
          <label class="row">Max runs (0 = unlimited) <input type="number" id="pb-max" min="0" max="999"></label>
          ${swRow('watchdog', 'Watchdog: auto-restart if stuck')}
          <label class="row">Watchdog: stuck min to restart <input type="number" id="pb-wd" min="1" max="30"></label>
          ${swRow('restartOnCatch', 'Auto-restart after catching Pokémon')}
        </div></div>
        <div class="sec" data-sec="Notifications"><h4><span>🔔 Notifications</span><i>▾</i></h4><div class="sec-b">
          <div class="row" id="pb-ntog-row"><span>Show decision picks<kbd>F4</kbd></span><i class="sw" id="pb-ntog"></i></div>
          <div class="row" id="pb-ngoal-row" title="Keep a permanent live Goals card pinned at the oldest/top slot of the notification stack"><span>Permanent goal notification</span><i class="sw" id="pb-ngoal"></i></div>
          <div class="row" id="pb-nstore-row"><span>Store decisions for export</span><i class="sw" id="pb-nstore"></i></div>
          <label class="row">Duration (sec) <input type="number" id="pb-ndur" min="1" max="20"></label>
          <label class="row">Max visible <input type="number" id="pb-nmax" min="1" max="12"></label>
          <label class="row">Stack direction <select id="pb-nstack">
            <option value="down">Down (↓)</option><option value="up">Up (↑)</option>
            <option value="right">Right (→)</option><option value="left">Left (←)</option></select></label>
          <label class="row">Anchor / corner <select id="pb-nanc">
            <option value="top-left">Top-Left</option><option value="top-center">Top-Center</option>
            <option value="top-right">Top-Right</option><option value="bottom-left">Bottom-Left</option>
            <option value="bottom-center">Bottom-Center</option><option value="bottom-right">Bottom-Right</option></select></label>
          <div class="bk-row">
            <div class="pbtn" id="pb-nprev" title="Show a sample notification and movable drag frame">🔔 Preview / Move</div>
            <div class="pbtn" id="pb-nrst" title="Snap notifications back to the selected anchor">↺ Reset Pos</div>
          </div>
        </div></div>
        <div class="sec" data-sec="Stats"><h4><span>📊 Stats</span><i>▾</i></h4><div class="sec-b"><div class="stats" id="pb-stats"></div></div></div>
        <div class="sec" data-sec="Log"><h4><span id="pb-log-hd">📜 Log</span><i>▾</i></h4><div class="sec-b">
          <div class="row" id="pb-logg-row"><span>Log planned goals (1st &amp; 2nd)</span><i class="sw" id="pb-logg"></i></div>
          <div class="log-bar"><span id="pb-log-meta">Full run log</span><div class="log-btns"><button type="button" class="pbtn" id="pb-log-copy" title="Copy complete run log to clipboard">📋 Copy</button><button type="button" class="pbtn" id="pb-log-exp" title="Download gameplay run log, planned goals &amp; decisions JSON">💾 Export</button><button type="button" class="pbtn" id="pb-log-clr" title="Clear log">🧹 Clear</button></div></div>
          <div class="log" id="pb-log"></div>
        </div></div>
        <div class="sec" data-sec="Backup"><h4><span>💾 Backup</span><i>▾</i></h4><div class="sec-b">
          ${swRow('autoExportOnChange', 'Auto-export on change (menu)', '', 'Automatically overwrites backups/pokebonk-bot-latest.json whenever menu data (settings, planner cache, presets, or run history) changes (requires launcher.mjs)')}
          <div class="bk-row">
            <button type="button" class="pbtn" id="pb-export" title="Download Menu/Profile JSON backup (Bot settings, Custom Preset, Planner cache &amp; Run History — excludes gameplay logs)">💾 Export Menu</button>
            <button type="button" class="pbtn" id="pb-import" title="Restore Bot settings, Custom Preset, Planner cache, and Run History from a JSON backup">📥 Import JSON</button>
            <input type="file" id="pb-import-file" accept=".json,application/json" style="display:none">
          </div>
          <div class="bk-row" style="margin-top:4px">
            <button type="button" class="pbtn" id="pb-qr-exp" title="Show a scannable QR code (and copyable sync code) of your Bot &amp; Planner settings">📱 QR Export</button>
            <button type="button" class="pbtn" id="pb-qr-imp" title="Scan a QR code with your camera (or paste a sync code) to import settings">📷 QR Import</button>
          </div>
          ${swRow('lowBatteryStop', 'Stop Auto-Run below 15% battery (Android)', '', 'Automatically stops background Auto-Run and releases the WakeLock when Android battery drops below 15% while unplugged')}
        </div></div>
        <div class="sec" data-sec="Style"><h4><span>🎨 Style</span><i>▾</i></h4><div class="sec-b">
          <label class="row" title="Switch UI appearance across Bot, Planner, Analytics & Notifications">Style mode <select id="pb-theme">
            <option value="game">PokéBonk In-Game (default)</option>
            <option value="classic">Classic Dark</option>
            <option value="midnight">Midnight OLED</option>
            <option value="bright">Bright / Light</option></select></label>
          <div class="row" style="align-items:center;gap:6px"><span>Primary color</span><div id="pb-primaries" style="display:flex;gap:5px;flex-wrap:wrap;justify-content:flex-end">
            <button type="button" class="pb-swch" data-pri="auto" title="Theme Default" style="background:linear-gradient(135deg,#1d1236 50%,#f5f8fe 50%)"></button>
            <button type="button" class="pb-swch" data-pri="indigo" title="PokéBonk Violet" style="background:#1d1236"></button>
            <button type="button" class="pb-swch" data-pri="slate" title="Classic Slate" style="background:#151a28"></button>
            <button type="button" class="pb-swch" data-pri="obsidian" title="Midnight Black" style="background:#06080f"></button>
            <button type="button" class="pb-swch" data-pri="navy" title="Deep Ocean" style="background:#0d1f36"></button>
            <button type="button" class="pb-swch" data-pri="forest" title="Viridian Forest" style="background:#0f241b"></button>
            <button type="button" class="pb-swch" data-pri="crimson" title="Rocket Crimson" style="background:#2b111a"></button>
            <button type="button" class="pb-swch" data-pri="light" title="Daylight Pearl" style="background:#eef3fc"></button>
          </div></div>
          <div class="row" style="align-items:center;gap:6px"><span>Accent color</span><div id="pb-accents" style="display:flex;gap:5px;flex-wrap:wrap;justify-content:flex-end">
            <button type="button" class="pb-swch" data-acc="blue" title="Classic Blue" style="background:#2f81f7"></button>
            <button type="button" class="pb-swch" data-acc="gold" title="PokéBonk Gold" style="background:#f2b705"></button>
            <button type="button" class="pb-swch" data-acc="emerald" title="Emerald Green" style="background:#2ea043"></button>
            <button type="button" class="pb-swch" data-acc="violet" title="Psychic Violet" style="background:#a371f7"></button>
            <button type="button" class="pb-swch" data-acc="crimson" title="Poké Ball Red" style="background:#f85149"></button>
            <button type="button" class="pb-swch" data-acc="cyan" title="Ice Cyan" style="background:#38bdf8"></button>
            <button type="button" class="pb-swch" data-acc="amber" title="Fire Amber" style="background:#f0883e"></button>
            <button type="button" class="pb-swch" data-acc="pink" title="Fairy Pink" style="background:#ec6cb9"></button>
          </div></div>
          <label class="row" title="Panel background opacity (60% – 100%)">Panel opacity (%) <input type="number" id="pb-uop" min="60" max="100"></label>
          ${swRow('uiCompact', 'Compact density', '', 'Tighter spacing and slightly more compact rows across Bot & Planner panels')}
        </div></div>
        <div class="sec" style="color:#8f96b0;font-size:11px">F1 Planner · F2 Bot · F3 Live · F4 Notifs · WASD/Arrows override anytime · Auto-pauses in Ranked/Co-op/Duel</div>
      </div>`;
    document.documentElement.appendChild(el);
    const $ = (id) => el.querySelector('#' + id);

    const sws = {};                              // settingKey -> toggle switch element
    el.querySelectorAll('.row[data-sw]').forEach((row) => {
      const key = row.dataset.sw;
      sws[key] = row.querySelector('.sw');
      row.onclick = () => {
        cfg[key] = !cfg[key];
        if (key === 'stayAtPortal') {
          state.userToggledStay = true;
          if (cfg.preTuneSnap) cfg.preTuneSnap.stayAtPortal = cfg.stayAtPortal;
        } else if (cfg.preTuneSnap && key in cfg.preTuneSnap) {
          cfg.preTuneSnap[key] = cfg[key];
        }
        if (key === 'autoDifficulty') {
          cfg.runDifficulty = cfg.autoDifficulty ? 'highest' : 'current';
          try { document.querySelectorAll('#pbl-rdiff .ldiff-btn').forEach((b) => b.classList.toggle('on', b.dataset.d === cfg.runDifficulty)); } catch {}
        }
        if (key === 'fuseBeforeLeave') {
          if (cfg.fuseBeforeLeave) {
            if (!cfg.fuseUrgency || cfg.fuseUrgency === 'off') cfg.fuseUrgency = cfg.lastFuseUrgency || 'linear';
          } else {
            if (cfg.fuseUrgency && cfg.fuseUrgency !== 'off') cfg.lastFuseUrgency = cfg.fuseUrgency;
            cfg.fuseUrgency = 'off';
          }
        }
        save(); sync();
      };
    });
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
    const colAllBtn = $('pb-sec-collapse'), expAllBtn = $('pb-sec-expand');
    if (colAllBtn) colAllBtn.onclick = () => {
      el.querySelectorAll('.sec[data-sec]').forEach((sec) => {
        if (sec.dataset.sec !== 'Presets') cfg.secClosed[sec.dataset.sec] = true;
      });
      save(); bindSections();
    };
    if (expAllBtn) expAllBtn.onclick = () => {
      el.querySelectorAll('.sec[data-sec]').forEach((sec) => { cfg.secClosed[sec.dataset.sec] = false; });
      save(); bindSections();
    };
    // Quick presets, custom preset slot & reset defaults
    const CUSTOM_PRESET_KEY = 'pbBot.customPreset.v1';
    const PRESETS = {
      balanced: { prefer: 'farm', planWeight: '1', prioStats: [], allowCurse: false, bossAtMin: 4, bossSeals: 3, saveIncense3: true, usePurpleAltars: false, stayAtPortal: false, sanctuaryStayAtPortal: false, campNoDmgExpand: true, campReturnOnDamage: true, exploreAfterClear: false, noExploreSanctuary: true, sanctuaryStrictCamp: false, sanctuaryCampCircle: false, portalCampCircle: false, campUltSpam: false, campMegaSpam: false, relicTakeNone: true, enterOvertime: false, overtimeTierMode: 'soft', overtimeMaxMin: 0, shopMultiBuy: true, slotsMode: 'off' },
      luck: { prefer: 'farm', planWeight: '1', prioStats: ['luck', 'xpGain', 'gold'], allowCurse: true, bossAtMin: 2, bossSeals: 3, saveIncense3: true, usePurpleAltars: true, stayAtPortal: true, sanctuaryStayAtPortal: false, portalLeaveHp: 40, campNoDmgExpand: true, campReturnOnDamage: true, exploreAfterClear: false, noExploreSanctuary: true, sanctuaryStrictCamp: false, sanctuaryCampCircle: true, portalCampCircle: true, campUltSpam: true, campMegaSpam: true, relicTakeNone: true, enterOvertime: true, overtimeTierMode: 'soft', overtimeMaxMin: 10, shopMultiBuy: true, slotsMode: 'off' },
      rush: { prefer: 'farm', planWeight: '1', prioStats: ['damage', 'attackSpeed', 'crit'], allowCurse: false, bossAtMin: 10, bossSeals: 3, saveIncense3: false, usePurpleAltars: false, stayAtPortal: false, sanctuaryStayAtPortal: false, campReturnOnDamage: false, exploreAfterClear: false, noExploreSanctuary: true, portalCampCircle: false, campUltSpam: false, campMegaSpam: false, relicTakeNone: true, enterOvertime: false, overtimeMaxMin: 0, autoRestart: true, slotsMode: 'off' },
    };
    const savePreBtn = $('pb-pre-save'), loadPreBtn = $('pb-pre-load');
    const syncCustomPresetBtn = () => {
      if (!loadPreBtn) return;
      const has = !!localStorage.getItem(CUSTOM_PRESET_KEY);
      loadPreBtn.disabled = !has;
      loadPreBtn.style.opacity = has ? '' : '0.45';
      loadPreBtn.textContent = has ? '⭐ Load Custom' : '⭐ Custom (empty)';
    };
    const saveCustomPreset = () => {
      const snap = { ...cfg };
      for (const k of ['x', 'y', 'leagueX', 'leagueY', 'notifX', 'notifY', 'collapsed', 'leagueCollapsed', 'secClosed', 'autoPlan', 'preTuneSnap']) delete snap[k];
      if (Array.isArray(snap.prioStats)) snap.prioStats = [...snap.prioStats];
      localStorage.setItem(CUSTOM_PRESET_KEY, JSON.stringify(snap));
      syncCustomPresetBtn();
      log('💾 Saved current settings to Custom Preset');
      return snap;
    };
    const loadCustomPreset = () => {
      try {
        const raw = localStorage.getItem(CUSTOM_PRESET_KEY);
        if (!raw) return false;
        const snap = JSON.parse(raw);
        if (!snap || typeof snap !== 'object') return false;
        const keep = { x: cfg.x, y: cfg.y, leagueX: cfg.leagueX, leagueY: cfg.leagueY, notifX: cfg.notifX, notifY: cfg.notifY, collapsed: cfg.collapsed, leagueCollapsed: cfg.leagueCollapsed, secClosed: cfg.secClosed, autoPlan: cfg.autoPlan };
        Object.keys(cfg).forEach((k) => delete cfg[k]);
        Object.assign(cfg, defaults, snap, keep, { prioStats: Array.isArray(snap.prioStats) ? [...snap.prioStats] : [] });
        save(); sync(); bindSections();
        log('⭐ Loaded Custom Preset');
        return true;
      } catch { return false; }
    };
    state.saveCustomPreset = saveCustomPreset;
    state.loadCustomPreset = loadCustomPreset;
    syncCustomPresetBtn();
    if (savePreBtn) savePreBtn.onclick = () => {
      saveCustomPreset();
      savePreBtn.textContent = '✓ Saved!';
      setTimeout(() => { savePreBtn.textContent = '💾 Save Custom'; }, 1200);
    };
    if (loadPreBtn) loadPreBtn.onclick = () => { loadCustomPreset(); };
    el.querySelectorAll('.pbtn[data-pre]').forEach((btn) => {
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
    const pref = $('pb-pref'), planwSel = $('pb-planw'), ottierSel = $('pb-ottier'), zchoiceSel = $('pb-zchoice'), delay = $('pb-delay'), max = $('pb-max'), jump = $('pb-jump'), seals = $('pb-seals'), adjSel = $('pb-adj'), bmin = $('pb-bmin'), slotsSel = $('pb-slots'), fmodeSel = $('pb-fmode'), mstageSel = $('pb-mstage'), dittoSel = $('pb-ditto'), fossilSel = $('pb-fossil'), dojoSel = $('pb-dojo'), hypnoSel = $('pb-hypno'), psyduckSel = $('pb-psyduck'), raffixSel = $('pb-raffix'), furgSel = $('pb-furg'), brushSel = $('pb-brush'), rdiffSel = $('pb-rdiff'), rmapSel = $('pb-rmap'), rpickSel = $('pb-rpick');
    jump.onchange = () => { cfg.jumpMode = jump.value; save(); };   // Update jump mode
    seals.onchange = () => { cfg.bossSeals = Math.max(0, Math.min(3, Math.round(+seals.value))); if (state.outcomeDiag) { state.outcomeDiag.count = 0; state.outcomeDiag.causes = []; } save(); sync(); }; // Update boss seal count
    adjSel.onchange = () => { cfg.autoAdjustStreak = Math.max(0, Math.min(10, Math.floor(+adjSel.value || 0))); save(); sync(); }; // Update auto-adjust N-streak threshold
    bmin.onchange = () => { cfg.bossAtMin = Math.max(1, Math.min(10, Math.round(+bmin.value))); if (cfg.preTuneSnap) cfg.preTuneSnap.bossAtMin = cfg.bossAtMin; save(); sync(); };   // Update boss summon time
    slotsSel.onchange = () => { cfg.slotsMode = slotsSel.value; save(); sync(); }; // Update slot machine mode
    fmodeSel.onchange = () => { cfg.formMode = fmodeSel.value; save(); sync(); };  // Update Mega / Max Form timing mode
    mstageSel.onchange = () => { cfg.megaMinStage = Math.max(1, Math.min(4, Math.round(+mstageSel.value || 1))); save(); sync(); }; // Update minimum boss stage for Mega burst
    dittoSel.onchange = () => { cfg.dittoMode = dittoSel.value; save(); sync(); }; // Update Ditto copy ranking mode
    fossilSel.onchange = () => { cfg.fossilMode = fossilSel.value; save(); sync(); }; // Update Fossil choice mode
    dojoSel.onchange = () => { cfg.dojoMode = dojoSel.value; save(); sync(); };    // Update Dojo / Porygon / Nest choice mode
    hypnoSel.onchange = () => { cfg.hypnoMode = hypnoSel.value; save(); sync(); }; // Update Hypno forget-move mode
    psyduckSel.onchange = () => { cfg.psyduckMode = psyduckSel.value; save(); sync(); }; // Update Psyduck NPC mode
    raffixSel.onchange = () => { cfg.riftAffixMode = raffixSel.value; save(); sync(); }; // Update Rift Card affix selection mode
    furgSel.onchange = () => {
      cfg.fuseUrgency = furgSel.value;
      if (furgSel.value !== 'off') cfg.lastFuseUrgency = furgSel.value;
      cfg.fuseBeforeLeave = furgSel.value !== 'off';
      save(); sync();
    };
    brushSel.onchange = () => { cfg.billRushMode = brushSel.value; save(); sync(); };
    rdiffSel.onchange = () => {
      cfg.runDifficulty = rdiffSel.value;
      cfg.autoDifficulty = rdiffSel.value === 'highest';
      if (state.outcomeDiag) { state.outcomeDiag.count = 0; state.outcomeDiag.causes = []; }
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
    rpickSel.onchange = () => {
      cfg.runPickMode = rpickSel.value;
      state.autoPickedStarter = null;
      save(); sync();
      try {
        document.querySelectorAll('#pbl-rpick .ldiff-btn').forEach((b) => b.classList.toggle('on', b.dataset.p === cfg.runPickMode));
        const pl = document.getElementById('pbl-rpick-list');
        if (pl) pl.classList.toggle('show', cfg.runPickMode === 'specific');
      } catch {}
    };
    const ult = $('pb-ult');
    ult.onchange = () => { cfg.ultMin = Math.max(1, Math.min(60, Math.floor(+ult.value || 12))); save(); sync(); }; // Ult enemy threshold
    const nTogRow = $('pb-ntog-row'), nTogSw = $('pb-ntog'), nGoalRow = $('pb-ngoal-row'), nGoalSw = $('pb-ngoal'), nStoreRow = $('pb-nstore-row'), nStoreSw = $('pb-nstore'), logGRow = $('pb-logg-row'), logGSw = $('pb-logg'), nDurIn = $('pb-ndur'), nMaxIn = $('pb-nmax'), nStackSel = $('pb-nstack'), nAncSel = $('pb-nanc'), nPrevBtn = $('pb-nprev'), nRstBtn = $('pb-nrst');

    // ==================== Movable Decision Notifications Overlay (picks & choices only, with game icons) ====================
    function extractGameIcon(el) {
      if (!el || typeof el.querySelectorAll !== 'function') return '';
      try {
        // 1) Prefer real game <img> icons (skip tiny badge/check icons when a larger sprite/item icon exists)
        const imgs = [...el.querySelectorAll('img')].filter((im) => im.currentSrc || im.src);
        if (imgs.length) {
          imgs.sort((a, b) => {
            const sa = (a.naturalWidth || a.width || 0) * (a.naturalHeight || a.height || 0);
            const sb = (b.naturalWidth || b.width || 0) * (b.naturalHeight || b.height || 0);
            const badA = /lock|check|star|badge|warn|fav/i.test(`${a.className || ''} ${a.src || ''}`) ? 1 : 0;
            const badB = /lock|check|star|badge|warn|fav/i.test(`${b.className || ''} ${b.src || ''}`) ? 1 : 0;
            return (badA - badB) || (sb - sa);
          });
          const bestSrc = imgs[0].currentSrc || imgs[0].src || '';
          if (bestSrc) return bestSrc;
        }
        // 2) Fallback: PokéBonk renders some Pokémon/move/item sprites on <canvas>
        const cvs = [...el.querySelectorAll('canvas')].find((c) => (c.width || 0) >= 8 && (c.height || 0) >= 8);
        if (cvs && typeof cvs.toDataURL === 'function') {
          const url = cvs.toDataURL('image/png');
          if (url && url.startsWith('data:image/')) return url;
        }
        // 3) Fallback: CSS background-image url(...) on element or icon child
        const bgNodes = [el, ...el.querySelectorAll('[class*="ico" i], [class*="icon" i], [class*="spr" i], [class*="img" i], [class*="art" i]')];
        for (const n of bgNodes) {
          const bg = (typeof getComputedStyle === 'function' ? getComputedStyle(n)?.backgroundImage : '') || n.style?.backgroundImage || '';
          const m = /url\(["']?([^"')]+)["']?\)/i.exec(bg);
          if (m && m[1]) return m[1];
        }
      } catch {}
      return '';
    }
    state.extractGameIcon = extractGameIcon;

    // Rarity tier of a game card/element (0 Common · 1 Uncommon · 2 Rare · 3 Epic · 4 Legendary · 5 Mythic) or -1 if unknown.
    // Reads the game's own markers: class "rN" (relics/minis), CSS var "--rc: var(--rN)", or the rarity label text in ".top .rar".
    function rarityOfEl(el) {
      if (!el) return -1;
      try {
        let m = /\br([0-5])\b/.exec(String(el.className || ''));
        if (m) return +m[1];
        m = /--r([0-5])\b/.exec(el.style?.getPropertyValue?.('--rc') || '');
        if (m) return +m[1];
        const inner = el.querySelector?.('.rl-card, .card[class*=" r"], [class~="r0"], [class~="r1"], [class~="r2"], [class~="r3"], [class~="r4"], [class~="r5"]');
        if (inner && inner !== el) { const mi = /\br([0-5])\b/.exec(String(inner.className || '')); if (mi) return +mi[1]; }
        const t = (el.querySelector?.('.top .rar')?.textContent || '').toLowerCase();
        if (t) {
          if (/mythic|mítico|神话|神話/.test(t)) return 5;
          if (/legendary|legendario|传说|備說|傳說/.test(t)) return 4;
          if (/epic|épico|史诗|史詩/.test(t)) return 3;
          if (/uncommon|poco común|少见|少見|非凡/.test(t)) return 1;
          if (/rare|raro|稀有/.test(t)) return 2;
          if (/common|común|普通/.test(t)) return 0;
        }
      } catch {}
      return -1;
    }
    // Real rarity color: prefer the game's own CSS variable --rN, fall back to a sane palette (Legendary = gold/orange, not purple/blue!)
    const RARITY_FALLBACK = ['#9aa5b1', '#56d364', '#4ea1ff', '#bc8cff', '#ffb020', '#ff5c8a'];
    function rarityColor(n) {
      if (!(n >= 0)) return '';
      try {
        if (typeof getComputedStyle === 'function' && document.documentElement) {
          const v = String(getComputedStyle(document.documentElement).getPropertyValue(`--r${n}`) || '').trim();
          if (v && /^(#|rgb|hsl)/i.test(v)) return v;
        }
      } catch {}
      return RARITY_FALLBACK[Math.min(5, n)] || '';
    }
    state.rarityOfEl = rarityOfEl;
    state.rarityColor = rarityColor;

    let notifStyle = document.getElementById('pb-notifs-style');
    if (!notifStyle) {
      notifStyle = document.createElement('style');
      notifStyle.id = 'pb-notifs-style';
      notifStyle.textContent = `
        #pb-notifs{position:fixed;z-index:2147483646;display:flex;gap:6px;pointer-events:none;user-select:none;max-width:calc(100vw - 24px);box-sizing:border-box;padding:0;border-radius:10px;transition:border-color .15s,background .15s}
        #pb-notifs.editing{pointer-events:auto;cursor:move;touch-action:none;padding:6px;background:rgba(20,28,44,.72);border:1.5px dashed rgba(114,166,255,.78);box-shadow:0 8px 26px rgba(0,0,0,.45)}
        #pb-notifs .pbn-handle{display:none;align-items:center;justify-content:space-between;gap:8px;padding:2px 6px;border-radius:6px;background:rgba(47,129,247,.25);color:#dceaff;font:700 10.5px/1.3 system-ui,"Segoe UI",sans-serif;letter-spacing:.2px;cursor:move;pointer-events:auto;white-space:nowrap}
        #pb-notifs.editing .pbn-handle{display:flex}
        #pb-notifs .pbn-list{display:flex;gap:6px;pointer-events:none}
        #pb-notifs[data-stack="down"] .pbn-list{flex-direction:column;align-items:stretch}
        #pb-notifs[data-stack="up"] .pbn-list{flex-direction:column-reverse;align-items:stretch}
        #pb-notifs[data-stack="right"] .pbn-list{flex-direction:row;flex-wrap:nowrap;align-items:flex-start}
        #pb-notifs[data-stack="left"] .pbn-list{flex-direction:row-reverse;flex-wrap:nowrap;align-items:flex-start}
        #pb-notifs[data-stack="down"],#pb-notifs[data-stack="right"]{flex-direction:column}
        #pb-notifs[data-stack="up"],#pb-notifs[data-stack="left"]{flex-direction:column-reverse}
        #pb-notifs .pbn-item{pointer-events:auto;cursor:grab;touch-action:none;display:flex;align-items:center;gap:8px;width:248px;padding:6px 9px;border-radius:9px;
          background:rgba(16,19,30,.93);color:#eef1fb;border:1px solid rgba(255,255,255,.11);border-left:3px solid #5aa9ff;
          box-shadow:0 6px 20px rgba(0,0,0,.48);font:12px/1.3 system-ui,"Segoe UI",sans-serif;position:relative;overflow:hidden;
          animation:pbnIn .18s ease-out}
        #pb-notifs[data-stack="right"] .pbn-item,#pb-notifs[data-stack="left"] .pbn-item{width:210px}
        #pb-notifs .pbn-item.out{opacity:0;transform:scale(.95);transition:opacity .2s ease,transform .2s ease}
        #pb-notifs .pbn-item[data-rarity="4"]{box-shadow:0 0 10px rgba(255,176,32,.38)}
        #pb-notifs .pbn-item[data-rarity="5"]{box-shadow:0 0 10px rgba(255,92,138,.4)}
        #pb-notifs .pbn-ico{width:30px;height:30px;flex:0 0 30px;border-radius:7px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.1);
          display:flex;align-items:center;justify-content:center;font-size:16px;overflow:hidden}
        #pb-notifs .pbn-ico img{width:26px;height:26px;object-fit:contain;image-rendering:pixelated;display:block}
        #pb-notifs .pbn-txt{flex:1;min-width:0}
        #pb-notifs .pbn-top{display:flex;align-items:center;gap:5px}
        #pb-notifs .pbn-cat{flex:0 0 auto;font-size:9px;font-weight:700;text-transform:uppercase;letter-spacing:.35px;padding:1px 4px;border-radius:4px;background:rgba(255,255,255,.1);color:#cfe0ff}
        #pb-notifs .pbn-ttl{flex:1;min-width:0;font-weight:700;font-size:12px;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
        #pb-notifs .pbn-sub{margin-top:2px;font-size:10.5px;color:#a8b4cf;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
        #pb-notifs .pbn-goal{border-left-color:#38bdf8;background:rgba(14,22,36,.95);animation:none}
        #pb-notifs .pbn-goal .pbn-cat{background:rgba(56,189,248,.22);color:#7dd3fc}
        #pb-notifs .pbn-goal-lines{margin-top:2px;display:flex;flex-direction:column;gap:1px}
        #pb-notifs .pbn-goal-line{font-size:10.5px;color:#b8c7e0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
        #pb-notifs .pbn-goal-line b{color:#7dd3fc;font-weight:700}
        #pb-notifs .pbn-bar{position:absolute;left:0;right:0;bottom:0;height:2px;background:rgba(255,255,255,.08)}
        #pb-notifs .pbn-bar i{display:block;height:100%;width:100%;transform-origin:left center;background:#5aa9ff;animation:pbnDrain linear forwards}
        @keyframes pbnIn{from{opacity:0;transform:translateY(-4px) scale(.97)}to{opacity:1;transform:none}}
        @keyframes pbnDrain{from{transform:scaleX(1)}to{transform:scaleX(0)}}
      `;
      document.documentElement.appendChild(notifStyle);
    }

    let notifWrap = document.getElementById('pb-notifs');
    if (!notifWrap) {
      notifWrap = document.createElement('div');
      notifWrap.id = 'pb-notifs';
      notifWrap.innerHTML = `<div class="pbn-handle"><span>⋮⋮ Decision Alerts (drag to move)</span><span style="opacity:.75;font-weight:600">Done ✕</span></div><div class="pbn-list"></div>`;
      document.documentElement.appendChild(notifWrap);
    }
    const notifListEl = notifWrap.querySelector('.pbn-list');
    const notifHandle = notifWrap.querySelector('.pbn-handle');
    const activeNotifs = [];
    let goalNotifEl = null;
    let goalNotifSig = '';
    let notifEditTimer = 0;
    let notifDragging = false;
    let notifDragEnd = null;

    const placeNotifs = (fromDrag = false) => {
      if (!notifWrap || !notifWrap.isConnected) return;
      if (notifDragging && !fromDrag) return;
      const goalVisNow = !!(cfg.notifGoalPermanent && state.run && performance.now() - (state.lastFrame || 0) < 4000);
      notifWrap.style.display = (cfg.notifEnabled || goalVisNow || notifWrap.classList.contains('editing')) ? '' : 'none';
      const stack = ['down', 'up', 'right', 'left'].includes(cfg.notifStack) ? cfg.notifStack : 'down';
      notifWrap.dataset.stack = stack;
      notifWrap.style.left = ''; notifWrap.style.right = ''; notifWrap.style.top = ''; notifWrap.style.bottom = ''; notifWrap.style.transform = '';
      if (cfg.notifX != null && cfg.notifY != null) {
        if (typeof state.clampPanelToViewport === 'function') {
          state.clampPanelToViewport(notifWrap, { x: cfg.notifX, y: cfg.notifY, fallbackW: 240, fallbackH: 52, pad: 8 });
        } else {
          const x = Math.max(8, Math.min((typeof innerWidth === 'number' ? innerWidth : 1280) - 240, cfg.notifX));
          const y = Math.max(8, Math.min((typeof innerHeight === 'number' ? innerHeight : 720) - 52, cfg.notifY));
          notifWrap.style.left = x + 'px';
          notifWrap.style.top = y + 'px';
        }
        return;
      }
      const anc = cfg.notifAnchor || 'top-center';
      const pad = '14px';
      if (anc.startsWith('top')) notifWrap.style.top = pad;
      else notifWrap.style.bottom = pad;
      if (anc.endsWith('left')) notifWrap.style.left = pad;
      else if (anc.endsWith('right')) notifWrap.style.right = pad;
      else { notifWrap.style.left = '50%'; notifWrap.style.transform = 'translateX(-50%)'; }
    };
    state.placeNotifs = placeNotifs;

    // Make the entire #pb-notifs overlay draggable as a whole (from either the edit handle or any notification card)
    let notifDragged = false;
    notifWrap.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (e.target.closest?.('.pbn-handle') && e.target.textContent?.includes('Done')) {
        notifWrap.classList.remove('editing');
        if (notifEditTimer) { clearTimeout(notifEditTimer); notifEditTimer = 0; }
        return;
      }
      if (notifDragEnd) { try { notifDragEnd(); } catch {} }
      const pid = e.pointerId;
      const r = notifWrap.getBoundingClientRect();
      const ox = e.clientX - r.left, oy = e.clientY - r.top;
      notifDragged = false;
      notifDragging = true;
      try { if (pid != null) notifWrap.setPointerCapture?.(pid); } catch {}
      const mv = (ev) => {
        if (pid != null && ev.pointerId != null && ev.pointerId !== pid) return;
        if (ev.pointerType === 'mouse' && !(ev.buttons & 1)) { end(); return; }
        if (Math.hypot(ev.clientX - ox - r.left, ev.clientY - oy - r.top) > 4) notifDragged = true;
        if (!notifDragged) return;
        cfg.notifX = Math.round(ev.clientX - ox);
        cfg.notifY = Math.round(ev.clientY - oy);
        placeNotifs(true);
      };
      const end = (ev) => {
        if (ev && ev.type !== 'blur' && ev.type !== 'lostpointercapture' && pid != null && ev.pointerId != null && ev.pointerId !== pid) return;
        notifDragging = false;
        notifDragEnd = null;
        try { if (pid != null) notifWrap.releasePointerCapture?.(pid); } catch {}
        removeEventListener('pointermove', mv, true);
        removeEventListener('pointerup', end, true);
        removeEventListener('pointercancel', end, true);
        removeEventListener('blur', end);
        notifWrap.removeEventListener('lostpointercapture', end);
        if (notifDragged) save();
        if (cfg.notifGoalPermanent) updateGoalNotif();
      };
      notifDragEnd = end;
      addEventListener('pointermove', mv, true);
      addEventListener('pointerup', end, true);
      addEventListener('pointercancel', end, true);
      addEventListener('blur', end);
      notifWrap.addEventListener('lostpointercapture', end);
    });

    const escN = (s) => String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const dismissNotif = (entry) => {
      if (!entry || entry.removed) return;
      entry.removed = true;
      if (entry.timer) { clearTimeout(entry.timer); entry.timer = 0; }
      const idx = activeNotifs.indexOf(entry);
      if (idx >= 0) activeNotifs.splice(idx, 1);
      try {
        entry.el.classList.add('out');
        setTimeout(() => { try { entry.el.remove(); } catch {} }, 210);
      } catch {}
    };

    const notifyDecision = (opts) => {
      if (!opts) return null;
      const iconSrc = opts.icon || (opts.el ? extractGameIcon(opts.el) : '');
      const cat = String(opts.cat || 'Pick').slice(0, 18);
      const title = String(opts.title || 'Decision').slice(0, 42);
      const sub = String(opts.sub || '').slice(0, 64);
      // Store structured decision independently of visual popup visibility when cfg.storeDecisions is ON (skip preview samples)
      if (cfg.storeDecisions !== false && !opts.force) {
        if (!Array.isArray(state.runDecisions)) state.runDecisions = [];
        state.runDecisions.push({
          ts: new Date().toISOString(),
          runTime: state.run ? Math.floor(state.run.time || 0) : 0,
          stage: state.run?.stage || 0,
          cat,
          title,
          sub,
          icon: iconSrc && !iconSrc.startsWith('data:') ? iconSrc : '',
        });
        if (state.runDecisions.length > 500) state.runDecisions.shift();
      }
      if (!cfg.notifEnabled && !opts.force) return null;
      if (!notifListEl || !notifWrap.isConnected) return null;
      const maxN = Math.max(1, Math.min(12, Math.floor(+cfg.notifMax || 5)));
      const durSec = Math.max(1, Math.min(20, +cfg.notifDuration || 4));
      const accent = opts.accent || '#5aa9ff';
      const fb = opts.fallback || '✨';
      // Rarity-aware accent: legendary/epic/etc. cards show the game's real rarity color instead of the category color
      const rarTier = Number.isInteger(opts.rarity) ? opts.rarity : rarityOfEl(opts.el);
      const rarCol = rarTier >= 0 ? rarityColor(rarTier) : '';

      const card = document.createElement('div');
      card.className = 'pbn-item';
      if (rarTier >= 0) card.dataset.rarity = String(rarTier);
      card.style.borderLeftColor = rarCol || accent;
      const icoHtml = iconSrc
        ? `<img src="${escN(iconSrc)}" alt="">`
        : `<span>${escN(fb)}</span>`;
      card.innerHTML =
        `<div class="pbn-ico">${icoHtml}</div>` +
        `<div class="pbn-txt">` +
          `<div class="pbn-top"><span class="pbn-cat">${escN(cat)}</span><span class="pbn-ttl">${escN(title)}</span></div>` +
          (sub ? `<div class="pbn-sub">${escN(sub)}</div>` : '') +
        `</div>` +
        `<div class="pbn-bar"><i style="background:${escN(rarCol || accent)};animation-duration:${durSec}s"></i></div>`;

      const entry = { el: card, cat, title, sub, icon: iconSrc, removed: false, timer: 0 };
      card.addEventListener('click', () => { if (!notifDragged) dismissNotif(entry); });
      // Insert newest at the start of .pbn-list so CSS data-stack (down/up/right/left) flows cleanly in the user's chosen direction
      if (notifListEl.firstChild && typeof notifListEl.insertBefore === 'function') notifListEl.insertBefore(card, notifListEl.firstChild);
      else notifListEl.appendChild(card);
      activeNotifs.push(entry);
      while (activeNotifs.length > maxN) dismissNotif(activeNotifs[0]);
      entry.timer = setTimeout(() => dismissNotif(entry), durSec * 1000);
      if (cfg.notifGoalPermanent) updateGoalNotif();
      placeNotifs();
      return entry;
    };
    state.notifyDecision = notifyDecision;
    state.activeNotifs = activeNotifs;
    state.notifListEl = notifListEl;

    // Permanent live Goals notification card pinned at firstChild (anchored at the top/start of .pbn-list)
    const updateGoalNotif = () => {
      if (!notifListEl || !notifWrap?.isConnected) return null;
      if (notifDragging) return goalNotifEl;
      const inRunG = !!(state.run && performance.now() - (state.lastFrame || 0) < 4000);
      if (!cfg.notifGoalPermanent || !inRunG) {
        if (goalNotifEl) {
          try { goalNotifEl.remove(); } catch {}
          goalNotifEl = null;
          goalNotifSig = '';
          placeNotifs();
        }
        return null;
      }
      if (!goalNotifEl || !goalNotifEl.isConnected) {
        goalNotifEl = document.createElement('div');
        goalNotifEl.className = 'pbn-item pbn-goal';
        goalNotifEl.id = 'pb-notif-goal';
      }
      // Mount directly inside #pb-notifs right before .pbn-list so when stacking top-down it is ALWAYS the topmost card above all alerts
      if (goalNotifEl.parentNode !== notifWrap || goalNotifEl.nextSibling !== notifListEl) {
        if (typeof notifWrap.insertBefore === 'function') notifWrap.insertBefore(goalNotifEl, notifListEl);
        else notifWrap.appendChild(goalNotifEl);
      }

      const ppG = state.run?.player?.pos || null;
      const fmtD = (pos) => (ppG && pos && Number.isFinite(pos.x) && Number.isFinite(pos.z) ? ` (${Math.round(Math.hypot(pos.x - ppG.x, pos.z - ppG.z))}m)` : '');
      const g1 = state.target ? `${cn(state.target)}${fmtD(state.primaryPos)}` : 'Exploring';
      const lines = [];
      if (state.subTarget) lines.push(`<b>2nd</b> ${escN(cn(state.subTarget))}${escN(fmtD(state.subPos))}`);
      if (state.nextTarget && state.nextTarget !== state.subTarget) lines.push(`<b>Next</b> ${escN(cn(state.nextTarget))}${escN(fmtD(state.nextPos))}`);
      const pinCnt = Array.isArray(state.run?.ui?.marks) ? state.run.ui.marks.length : 0;
      if (pinCnt > 1) lines.push(`<b>Pins</b> +${pinCnt - 1} more queued`);
      if (!lines.length) lines.push(cfg.secondaryGoal !== false ? '<b>2nd</b> None' : '<b>Mode</b> Direct');
      const sig = `${g1}|${lines.join('|')}`;
      if (sig !== goalNotifSig) {
        goalNotifSig = sig;
        goalNotifEl.innerHTML =
          `<div class="pbn-ico"><span>🎯</span></div>` +
          `<div class="pbn-txt">` +
            `<div class="pbn-top"><span class="pbn-cat">GOALS</span><span class="pbn-ttl">${escN(g1)}</span></div>` +
            (lines.length ? `<div class="pbn-goal-lines">${lines.map((l) => `<div class="pbn-goal-line">${l}</div>`).join('')}</div>` : '') +
          `</div>`;
      }
      placeNotifs();
      return goalNotifEl;
    };
    state.updateGoalNotif = updateGoalNotif;

    if (nTogRow) nTogRow.onclick = () => { cfg.notifEnabled = !cfg.notifEnabled; save(); sync(); };
    if (nGoalRow) nGoalRow.onclick = () => { cfg.notifGoalPermanent = !cfg.notifGoalPermanent; save(); updateGoalNotif(); sync(); };
    if (nStoreRow) nStoreRow.onclick = () => { cfg.storeDecisions = !cfg.storeDecisions; save(); sync(); };
    if (logGRow) logGRow.onclick = () => { cfg.logGoals = !cfg.logGoals; save(); sync(); };
    if (nDurIn) nDurIn.onchange = () => { const v = Math.floor(+nDurIn.value); cfg.notifDuration = Number.isFinite(v) ? Math.max(1, Math.min(20, v)) : 4; save(); sync(); };
    if (nMaxIn) nMaxIn.onchange = () => {
      const v = Math.floor(+nMaxIn.value);
      cfg.notifMax = Number.isFinite(v) ? Math.max(1, Math.min(12, v)) : 5;
      while (activeNotifs.length > cfg.notifMax) dismissNotif(activeNotifs[0]);
      save(); sync();
    };
    if (nStackSel) nStackSel.onchange = () => { cfg.notifStack = nStackSel.value; save(); placeNotifs(); sync(); };
    if (nAncSel) nAncSel.onchange = () => { cfg.notifAnchor = nAncSel.value; cfg.notifX = null; cfg.notifY = null; save(); placeNotifs(); sync(); };
    if (nPrevBtn) nPrevBtn.onclick = () => {
      const nowEditing = !notifWrap.classList.contains('editing');
      notifWrap.classList.toggle('editing', nowEditing);
      if (notifEditTimer) { clearTimeout(notifEditTimer); notifEditTimer = 0; }
      if (nowEditing) {
        notifyDecision({ force: true, cat: 'Level-Up', title: 'Fire Blast', sub: 'Build Plan · Rarity ★4', fallback: '🔥', accent: '#ff944d' });
        notifyDecision({ force: true, cat: 'Shop', title: 'Loaded Dice', sub: 'Bought · Priority Stat', fallback: '🎲', accent: '#4ea1ff' });
        notifEditTimer = setTimeout(() => { notifWrap.classList.remove('editing'); notifEditTimer = 0; }, 12000);
      }
      placeNotifs();
    };
    if (nRstBtn) nRstBtn.onclick = () => { cfg.notifX = null; cfg.notifY = null; save(); placeNotifs(); };
    placeNotifs();
    const num = (id, key, lo, hi, def) => { const e = $(id); e.onchange = () => { const v = Math.floor(+e.value); cfg[key] = Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : def; save(); sync(); }; return e; };
    const fleeIn = num('pb-flee', 'fleeHp', 5, 90, 30), plhpIn = num('pb-plhp', 'portalLeaveHp', 5, 95, 40), pleashIn = num('pb-pleash', 'portalCampLeash', 0, 400, 11), otmaxIn = num('pb-otmax', 'overtimeMaxMin', 0, 60, 0), srBillDIn = num('pb-srbilld', 'speedrunBillDist', 8, 120, 28), krIn = num('pb-kr', 'keepReroll', 0, 20, 0),
      kbIn = num('pb-kb', 'keepBanish', 0, 20, 1), noopIn = num('pb-noop', 'retrySwitchAfter', 1, 50, 10), srestockIn = num('pb-srestock', 'shopMaxRestocks', 0, 50, 5), wdIn = num('pb-wd', 'watchMin', 1, 30, 2), xpIn = num('pb-xpw', 'xpW', 0, 10, 2), xpRadIn = num('pb-xprad', 'xpDensityRadius', 8, 35, 18), magXpIn = num('pb-magxp', 'smartMagnetMinXp', 0, 1000, 150), coneIn = num('pb-cone', 'secGoalConeDeg', 25, 120, 65), fwIn = num('pb-fw', 'fightW', 0, 10, 3), clrIn = num('pb-clr', 'clearMin', 5, 200, 30), iabIn = num('pb-iab', 'iaBoost', 1, 5, 2);
    const pleashFullBtn = $('pb-pleash-full');
    if (pleashFullBtn) pleashFullBtn.onclick = () => { cfg.portalCampLeash = 400; save(); sync(); };
    fwIn.addEventListener('change', () => { cfg.fightWSet = true; save(); });
    xpIn.addEventListener('change', () => { cfg.xpWSet = true; save(); });   // Mark user-customized weights; numeric inputs auto-clamp

    // ==================== Global UI Style / Theme Engine (Bot, Planner, Analytics & Notifications) ====================
    const themeSel = $('pb-theme'), uopIn = $('pb-uop'), priWrap = $('pb-primaries'), accWrap = $('pb-accents');
    const PRIMARY_PALETTE = {
      indigo:   { bg: '29,18,54',   hd: '48,31,88',   ctrl: '#140c28', bd: '#594092', light: false },
      slate:    { bg: '17,19,28',   hd: '24,28,42',   ctrl: '#0e111a', bd: '#2a334a', light: false },
      obsidian: { bg: '5,7,12',     hd: '10,13,22',   ctrl: '#0b0e17', bd: '#1e2638', light: false },
      navy:     { bg: '13,27,46',   hd: '20,41,69',   ctrl: '#0a1526', bd: '#2a4d78', light: false },
      forest:   { bg: '14,31,24',   hd: '21,46,36',   ctrl: '#0a1913', bd: '#295e45', light: false },
      crimson:  { bg: '38,16,24',   hd: '58,24,36',   ctrl: '#1c0b12', bd: '#6e2c42', light: false },
      light:    { bg: '245,248,254', hd: '232,239,252', ctrl: '#ffffff', bd: '#c6d1e6', light: true },
    };
    const ACCENT_PALETTE = {
      blue:    { main: '#2f81f7', hi: '#5aa9ff', bg: 'rgba(47,129,247,.22)', bd: 'rgba(90,169,255,.55)' },
      gold:    { main: '#f2b705', hi: '#ffd23a', bg: 'rgba(242,183,5,.22)',  bd: 'rgba(255,210,58,.6)' },
      emerald: { main: '#2ea043', hi: '#52e074', bg: 'rgba(46,160,67,.22)',  bd: 'rgba(82,224,116,.55)' },
      violet:  { main: '#a371f7', hi: '#c297ff', bg: 'rgba(163,113,247,.22)', bd: 'rgba(194,151,255,.58)' },
      crimson: { main: '#f85149', hi: '#ff7b72', bg: 'rgba(248,81,73,.22)',  bd: 'rgba(255,123,114,.58)' },
      cyan:    { main: '#38bdf8', hi: '#7dd3fc', bg: 'rgba(56,189,248,.22)', bd: 'rgba(125,211,252,.58)' },
      amber:   { main: '#f0883e', hi: '#ffa657', bg: 'rgba(240,136,62,.22)', bd: 'rgba(255,166,87,.58)' },
      pink:    { main: '#ec6cb9', hi: '#ff9bce', bg: 'rgba(236,108,185,.22)', bd: 'rgba(255,155,206,.58)' },
    };
    const applyUiTheme = () => {
      const theme = ['classic', 'game', 'midnight', 'bright'].includes(cfg.uiTheme) ? cfg.uiTheme : 'game';
      const priKey = PRIMARY_PALETTE[cfg.uiPrimary] ? cfg.uiPrimary : 'auto';
      const pri = priKey !== 'auto' ? PRIMARY_PALETTE[priKey] : null;
      const isLightSurface = pri ? pri.light : (theme === 'bright');
      const accKey = ACCENT_PALETTE[cfg.uiAccent] ? cfg.uiAccent : (theme === 'game' ? 'gold' : 'blue');
      const acc = ACCENT_PALETTE[accKey];
      const opPct = Math.max(60, Math.min(100, Math.round(+cfg.uiOpacity || 95)));
      const a = (opPct / 100).toFixed(2);
      const aSoft = (Math.max(0.5, (opPct - 6) / 100)).toFixed(2);
      const compact = !!cfg.uiCompact;
      try {
        document.documentElement.dataset.pbTheme = theme;
        document.documentElement.dataset.pbPrimary = priKey;
        document.documentElement.dataset.pbAccent = accKey;
        document.documentElement.dataset.pbCompact = compact ? '1' : '0';
      } catch {}
      let st = document.getElementById('pb-theme-style');
      if (!st) {
        st = document.createElement('style');
        st.id = 'pb-theme-style';
        document.documentElement.appendChild(st);
      }
      const swatchCss = `
        #pb-bot .pb-swch{width:16px;height:16px;border-radius:999px;border:2px solid rgba(255,255,255,.22);padding:0;cursor:pointer;transition:transform .12s,border-color .12s,box-shadow .12s}
        #pb-bot .pb-swch:hover{transform:scale(1.12)}
        #pb-bot .pb-swch.on{border-color:#fff;box-shadow:0 0 0 2px ${acc.main};transform:scale(1.12)}
      `;
      const accentCss = `
        :root{--pb-acc:${acc.main};--pb-acc-hi:${acc.hi};--pb-acc-bg:${acc.bg};--pb-acc-bd:${acc.bd}}
        #pb-bot .sw.y,#pb-league .sw.y{background:${acc.main}!important}
        #pb-bot .chip.y,#pb-bot .pbtn.on,#pb-bot .live-tog.on,#pb-bot .move-tog.on,
        #pb-league .ltab.on,#pb-league .ldiff-btn.on,#pb-league .lmode-btn.on,#pb-league .llim-btn.on,#pb-league .pbtn.on{
          background:${acc.bg}!important;border-color:${acc.bd}!important;color:${theme === 'bright' ? '#121826' : '#fff'}!important
        }
        #pb-notifs .pbn-goal{border-left-color:${acc.hi}!important}
        #pb-notifs .pbn-goal .pbn-cat{background:${acc.bg}!important;color:${theme === 'bright' ? acc.main : acc.hi}!important}
        #pb-notifs .pbn-goal-line b{color:${theme === 'bright' ? acc.main : acc.hi}!important}
      `;
      let themeCss = '';
      if (theme === 'classic') {
        themeCss = `
          #pb-bot,#pb-league,#pb-analytics{background:rgba(17,19,28,${a})!important}
          #pb-notifs .pbn-item{background:rgba(16,19,30,${aSoft})!important}
        `;
      } else if (theme === 'game') {
        const bgMix = `color-mix(in srgb, var(--w97, var(--paper, #1e2436)) ${opPct}%, transparent)`;
        const hdMix = `color-mix(in srgb, var(--paper-2, #171c2b) ${Math.min(100, opPct + 3)}%, transparent)`;
        const btnGradOn = `linear-gradient(180deg, color-mix(in srgb, ${acc.main} 82%, white) 0%, ${acc.main} 60%, color-mix(in srgb, ${acc.main} 78%, black) 100%)`;
        const btnLipOn = `0 3px 0 color-mix(in srgb, ${acc.main} 58%, black), var(--shadow-sm, 0 2px 6px rgba(0,0,0,.25))`;
        const btnLipOff = `0 2px 0 color-mix(in srgb, var(--line, rgba(0,0,0,.35)) 85%, black), var(--shadow-sm, 0 1px 4px rgba(0,0,0,.18))`;
        themeCss = `
          #pb-bot,#pb-league,#pb-analytics,#pb-notifs .pbn-item{
            font-family:var(--font,"Nunito",system-ui,sans-serif)!important;
            background:${bgMix}!important;
            color:var(--ink,#eef3ff)!important;
            border:1px solid var(--line,rgba(255,255,255,.14))!important;
            border-radius:var(--radius,18px)!important;
            box-shadow:var(--shadow,0 10px 28px rgba(0,0,0,.38)),inset 0 0 0 1px var(--edge,rgba(255,255,255,.08))!important
          }
          #pb-bot .hd,#pb-league .hd,#pb-analytics .pba-hd{
            font-family:var(--font-title,"M PLUS Rounded 1c","Nunito",system-ui,sans-serif)!important;
            background:${hdMix}!important;
            border-bottom:1px solid var(--line,rgba(255,255,255,.12))!important;
            color:var(--ink,#eef3ff)!important
          }
          #pb-bot .hd b,#pb-league .hd b,#pb-analytics .pba-hd b{color:var(--ink,#eef3ff)!important;font-weight:900}
          #pb-bot .sec,#pb-league .sec{border-color:var(--line,rgba(255,255,255,.1))!important}
          #pb-bot .sec h4,#pb-league .sec h4{
            font-family:var(--font-title,"M PLUS Rounded 1c","Nunito",system-ui,sans-serif)!important;
            color:var(--ink,#eef3ff)!important;font-weight:900;letter-spacing:.2px
          }
          #pb-bot .row,#pb-league .row,#pb-bot .muted,#pb-league .muted{color:var(--ink-2,var(--ink,#c8d0e4))}
          #pb-bot input,#pb-bot select,#pb-bot .log,#pb-bot .stats,
          #pb-league input,#pb-league select,
          #pb-analytics .pba-k,#pb-analytics .pba-sp{
            font-family:var(--font,"Nunito",system-ui,sans-serif)!important;
            background:var(--paper-2,#151a28)!important;color:var(--ink,#eef3ff)!important;
            border:1px solid var(--line,rgba(255,255,255,.14))!important;border-radius:10px!important
          }
          #pb-bot .pbtn,#pb-bot .chip,#pb-bot .live-tog,#pb-bot .move-tog,#pb-bot .mute-tog,
          #pb-league .pbtn,#pb-league .ltab,#pb-league .ldiff-btn,#pb-league .lmode-btn,#pb-league .llim-btn{
            font-family:var(--font-title,"M PLUS Rounded 1c","Nunito",system-ui,sans-serif)!important;
            font-weight:800!important;letter-spacing:.2px;
            background:var(--paper-2,#1a2133)!important;color:var(--ink,#eef3ff)!important;
            border:1px solid var(--line,rgba(255,255,255,.14))!important;border-radius:999px!important;
            box-shadow:${btnLipOff}!important;transition:transform .1s,box-shadow .1s,filter .12s!important
          }
          #pb-bot .pbtn:active,#pb-bot .chip:active,#pb-league .pbtn:active,#pb-league .ltab:active{transform:translateY(1px)!important}
          #pb-bot .chip.y,#pb-bot .pbtn.on,#pb-bot .live-tog.on,#pb-bot .move-tog.on,
          #pb-league .ltab.on,#pb-league .ldiff-btn.on,#pb-league .lmode-btn.on,#pb-league .llim-btn.on,#pb-league .pbtn.on{
            background:${btnGradOn}!important;border-color:transparent!important;
            color:${accKey === 'gold' || accKey === 'cyan' ? '#2c1e00' : '#ffffff'}!important;
            box-shadow:${btnLipOn}!important
          }
          #pb-bot .sw,#pb-league .sw{
            background:var(--paper-3,rgba(128,136,160,.35))!important;
            box-shadow:inset 0 2px 4px rgba(0,0,0,.22)!important
          }
          #pb-bot .sw.y,#pb-league .sw.y{
            background:${btnGradOn}!important;
            box-shadow:0 2px 0 color-mix(in srgb, ${acc.main} 62%, black)!important
          }
          #pb-bot kbd,#pb-league kbd{
            background:var(--paper-3,rgba(255,255,255,.14))!important;color:var(--ink,#fff)!important;
            box-shadow:inset 0 -2px rgba(0,0,0,.3)!important;border-radius:6px!important;font-weight:800
          }
          #pb-notifs .pbn-item{border-radius:14px!important;border-left:4px solid ${acc.hi}!important}
          #pb-notifs .pbn-ttl{font-family:var(--font-title,"M PLUS Rounded 1c","Nunito",system-ui,sans-serif)!important;color:var(--ink,#fff)!important;font-weight:900}
          #pb-notifs .pbn-sub,#pb-notifs .pbn-goal-line{color:var(--ink-2,#a8b4cf)!important}
          #pb-notifs .pbn-ico{background:var(--paper-2,rgba(255,255,255,.08))!important;border-color:var(--line,rgba(255,255,255,.12))!important}
          #pb-notifs .pbn-cat{background:var(--paper-3,rgba(255,255,255,.1))!important;color:var(--ink,#eef3ff)!important;font-weight:800}
        `;
      } else if (theme === 'midnight') {
        themeCss = `
          #pb-bot,#pb-league,#pb-analytics,#pb-notifs .pbn-item{
            background:rgba(5,7,12,${a})!important;color:#eef3ff!important;
            border-color:#1c2334!important;box-shadow:0 8px 28px rgba(0,0,0,.82)!important
          }
          #pb-bot .hd,#pb-league .hd,#pb-analytics .pba-hd{background:rgba(9,12,20,.98)!important;border-bottom-color:#1c2334!important}
          #pb-bot input,#pb-bot select,#pb-bot .pbtn,#pb-bot .chip,#pb-bot .log,#pb-bot .stats,
          #pb-league input,#pb-league select,#pb-league .pbtn,#pb-league .ltab,#pb-league .ldiff-btn,#pb-league .lmode-btn,#pb-league .llim-btn,
          #pb-analytics .pba-k,#pb-analytics .pba-sp{
            background:#0c1019!important;color:#e6eeff!important;border-color:#20293d!important
          }
        `;
      } else if (theme === 'bright') {
        themeCss = `
          #pb-bot,#pb-league,#pb-analytics,#pb-notifs .pbn-item{
            background:rgba(245,248,254,${a})!important;color:#141b2d!important;
            border-color:#c6d1e6!important;box-shadow:0 8px 24px rgba(15,23,42,.18)!important
          }
          #pb-bot .hd,#pb-league .hd,#pb-analytics .pba-hd{
            background:rgba(232,239,252,.98)!important;color:#101727!important;border-bottom-color:#c6d1e6!important
          }
          #pb-bot .hd b,#pb-bot .sec h4,#pb-league .hd b,#pb-league .sec h4,#pb-notifs .pbn-ttl{color:#101727!important}
          #pb-bot .sec,#pb-league .sec{border-color:#d8e1f0!important}
          #pb-bot .row,#pb-league .row,#pb-bot span,#pb-league span{color:#182136}
          #pb-bot input,#pb-bot select,#pb-bot .pbtn,#pb-bot .chip,#pb-bot .log,#pb-bot .stats,
          #pb-league input,#pb-league select,#pb-league .pbtn,#pb-league .ltab,#pb-league .ldiff-btn,#pb-league .lmode-btn,#pb-league .llim-btn,
          #pb-analytics .pba-k,#pb-analytics .pba-sp{
            background:#ffffff!important;color:#141b2d!important;border-color:#c4d0e4!important
          }
          #pb-bot .sw,#pb-league .sw{background:#bcc7dc!important}
          #pb-bot .pb-swch{border-color:rgba(16,23,39,.25)}
          #pb-bot .pb-swch.on{border-color:#101727}
          #pb-notifs .pbn-sub,#pb-notifs .pbn-goal-line{color:#41506b!important}
          #pb-notifs .pbn-ico{background:rgba(20,27,45,.07)!important;border-color:rgba(20,27,45,.12)!important}
          #pb-notifs .pbn-cat{background:rgba(20,27,45,.08)!important;color:#273652!important}
        `;
      }
      const priCss = pri ? `
        #pb-bot,#pb-league,#pb-analytics,#pb-notifs .pbn-item{
          background:rgba(${pri.bg},${a})!important;border-color:${pri.bd}!important;
          color:${pri.light ? '#141b2d' : '#eef3ff'}!important
        }
        #pb-bot .hd,#pb-league .hd,#pb-analytics .pba-hd{
          background:rgba(${pri.hd},0.97)!important;border-bottom-color:${pri.bd}!important;
          color:${pri.light ? '#101727' : (theme === 'game' ? '#ffe680' : '#eef3ff')}!important
        }
        #pb-bot input,#pb-bot select,#pb-bot .pbtn,#pb-bot .chip,#pb-bot .log,#pb-bot .stats,
        #pb-league input,#pb-league select,#pb-league .pbtn,#pb-league .ltab,#pb-league .ldiff-btn,#pb-league .lmode-btn,#pb-league .llim-btn,
        #pb-analytics .pba-k,#pb-analytics .pba-sp{
          background:${pri.ctrl}!important;border-color:${pri.bd}!important;
          color:${pri.light ? '#141b2d' : '#eef3ff'}!important
        }
        ${pri.light ? '#pb-bot .hd b,#pb-bot .sec h4,#pb-league .hd b,#pb-league .sec h4,#pb-notifs .pbn-ttl{color:#101727!important}#pb-bot .row,#pb-league .row,#pb-bot span,#pb-league span{color:#182136}#pb-bot .sw,#pb-league .sw{background:#bcc7dc!important}#pb-notifs .pbn-sub,#pb-notifs .pbn-goal-line{color:#41506b!important}' : ''}
      ` : '';
      const compactCss = compact ? `
        #pb-bot,#pb-league{font-size:11px!important}
        #pb-bot .sec,#pb-league .sec{padding:4px 7px!important}
        #pb-bot .row,#pb-league .row{padding:2px 0!important;min-height:20px!important}
        #pb-notifs .pbn-item{padding:4px 7px!important;width:224px!important}
      ` : '';
      st.textContent = swatchCss + accentCss + themeCss + priCss + compactCss;
      if (themeSel) themeSel.value = theme;
      if (uopIn) uopIn.value = opPct;
      if (priWrap) priWrap.querySelectorAll('.pb-swch').forEach((b) => b.classList.toggle('on', b.dataset.pri === priKey));
      if (accWrap) accWrap.querySelectorAll('.pb-swch').forEach((b) => b.classList.toggle('on', b.dataset.acc === accKey));
    };
    state.applyUiTheme = applyUiTheme;
    if (themeSel) themeSel.onchange = () => { cfg.uiTheme = themeSel.value; save(); applyUiTheme(); };
    if (uopIn) uopIn.onchange = () => { const v = Math.round(+uopIn.value); cfg.uiOpacity = Number.isFinite(v) ? Math.max(60, Math.min(100, v)) : 95; save(); applyUiTheme(); };
    if (priWrap) priWrap.querySelectorAll('.pb-swch').forEach((b) => {
      b.onclick = () => { cfg.uiPrimary = b.dataset.pri; save(); applyUiTheme(); };
    });
    if (accWrap) accWrap.querySelectorAll('.pb-swch').forEach((b) => {
      b.onclick = () => { cfg.uiAccent = b.dataset.acc; save(); applyUiTheme(); };
    });

    function sync() {                            // Sync settings to panel controls
      for (const k in sws) sws[k].classList.toggle('y', !!cfg[k]);
      const activePrio = prioList();
      for (const k in chips) chips[k].classList.toggle('y', activePrio.includes(k));
      pref.value = cfg.prefer; planwSel.value = String(cfg.planWeight ?? '1'); ottierSel.value = cfg.overtimeTierMode || 'soft'; zchoiceSel.value = cfg.zoneChoiceMode || 'smart'; delay.value = cfg.restartDelay; max.value = cfg.maxRuns; jump.value = cfg.jumpMode; seals.value = String(cfg.bossSeals ?? 3); adjSel.value = String(cfg.autoAdjustStreak ?? 3); bmin.value = String(cfg.bossAtMin ?? 4); slotsSel.value = cfg.slotsMode || 'off'; fmodeSel.value = cfg.formMode || 'smart'; mstageSel.value = String(cfg.megaMinStage ?? 1); dittoSel.value = cfg.dittoMode || 'smart'; fossilSel.value = cfg.fossilMode || 'smart'; dojoSel.value = cfg.dojoMode || 'smart'; hypnoSel.value = cfg.hypnoMode || 'smart'; psyduckSel.value = cfg.psyduckMode || 'auto'; raffixSel.value = cfg.riftAffixMode || 'smart'; furgSel.value = cfg.fuseUrgency || (cfg.fuseBeforeLeave === false ? 'off' : 'linear'); brushSel.value = cfg.billRushMode ?? 'allMaxed'; rdiffSel.value = cfg.runDifficulty || (cfg.autoDifficulty ? 'highest' : 'current'); rmapSel.value = cfg.runMapMode || 'auto'; rpickSel.value = cfg.runPickMode || 'auto'; ult.value = cfg.ultMin;
      fleeIn.value = cfg.fleeHp; plhpIn.value = cfg.portalLeaveHp; pleashIn.value = cfg.portalCampLeash ?? 11; otmaxIn.value = cfg.overtimeMaxMin ?? 0; srBillDIn.value = cfg.speedrunBillDist ?? 28; krIn.value = cfg.keepReroll; kbIn.value = cfg.keepBanish; noopIn.value = cfg.retrySwitchAfter ?? 10; srestockIn.value = cfg.shopMaxRestocks ?? 5; wdIn.value = cfg.watchMin; xpIn.value = cfg.xpW; xpRadIn.value = cfg.xpDensityRadius ?? 18; magXpIn.value = cfg.smartMagnetMinXp ?? 150; coneIn.value = cfg.secGoalConeDeg ?? 65; fwIn.value = cfg.fightW; clrIn.value = cfg.clearMin; iabIn.value = cfg.iaBoost;
      if (nTogSw) nTogSw.classList.toggle('y', !!cfg.notifEnabled);
      if (nGoalSw) nGoalSw.classList.toggle('y', !!cfg.notifGoalPermanent);
      if (nStoreSw) nStoreSw.classList.toggle('y', cfg.storeDecisions !== false);
      if (logGSw) logGSw.classList.toggle('y', !!cfg.logGoals);
      if (nDurIn) nDurIn.value = cfg.notifDuration ?? 4;
      if (nMaxIn) nMaxIn.value = cfg.notifMax ?? 5;
      if (nStackSel) nStackSel.value = cfg.notifStack || 'down';
      if (nAncSel) nAncSel.value = cfg.notifAnchor || 'top-center';
      updateGoalNotif();
      placeNotifs();
      applyUiTheme();
      el.classList.toggle('min', cfg.collapsed);
      $('pb-min').textContent = cfg.collapsed ? '+' : '–';
      const liveOn = cfg.liveDetailsOpen !== false;
      el.classList.toggle('live-off', !liveOn);
      const liveBtn = $('pb-live-tog');
      if (liveBtn) {
        liveBtn.classList.toggle('on', liveOn);
        liveBtn.title = liveOn ? 'Hide Live Run Details (F3)' : 'Show Live Run Details (F3)';
      }
      const moveOn = cfg.moveHudOpen !== false;
      el.classList.toggle('move-off', !moveOn);
      const moveBtn = $('pb-move-tog');
      if (moveBtn) {
        moveBtn.classList.toggle('on', moveOn);
        moveBtn.title = moveOn ? 'Hide Movement Indicators' : 'Show Movement Indicators';
      }
      const muteBtn = $('pb-mute-tog');
      if (muteBtn) {
        const mutedOn = !!cfg.userMuted;
        muteBtn.textContent = mutedOn ? '🔇' : '🔊';
        muteBtn.classList.toggle('on', mutedOn);
        muteBtn.title = mutedOn ? 'Unmute Game Audio' : 'Mute Game Audio';
      }
      const gmodeSel = $('pb-gmode'); if (gmodeSel) gmodeSel.value = cfg.runGameMode || 'classic';
      const epactSel = $('pb-epact'); if (epactSel) epactSel.value = cfg.endlessPactMode || 'smart';
      const buildAndroidBgStatus = (runObj, isInRun) => {
        const isEndl = !!(runObj?.endless || cfg.runGameMode === 'endless');
        const modeLbl = isEndl
          ? '♾️ Survival'
          : (cfg.autoPlan
            ? (cfg.autoPlan === 'speedrun' ? '⚡ Speedrun' : `Auto-Run (${cfg.autoPlan})`)
            : (cfg.enabled && cfg.autoRestart ? 'Auto-Restart' : '▶ In Run'));
        const mapLbl = state.actualRunMap || cfg.leagueTarget?.map || '';
        const runsPart = state.runsDone > 0 ? ` · ${state.runsDone} run${state.runsDone === 1 ? '' : 's'}` : '';
        if (isInRun && runObj?.player) {
          const stg = runObj.endless
            ? (runObj.endless.apocalypse ? 'Apoc' : runObj.endless.night ? 'Catac' : `M${runObj.endless.beaten || 0}`)
            : (runObj.sanctuary ? 'Sanct' : `S${runObj.stage || 1}`);
          const lv = runObj.player.level || 1;
          const hpPct = runObj.player.maxHp ? Math.round((runObj.player.hp / runObj.player.maxHp) * 100) : 100;
          const tSec = Math.max(0, Math.floor(runObj.time || 0));
          const tStr = `${Math.floor(tSec / 60)}:${String(tSec % 60).padStart(2, '0')}`;
          return `${modeLbl}${mapLbl ? ` · ${mapLbl}` : ''} · ${stg} Lv${lv} · ${tStr} · HP ${hpPct}%${runsPart}`;
        }
        return `${modeLbl}${mapLbl ? ` · ${mapLbl}` : ''} · Lobby${runsPart}`;
      };
      // Sync Android background keep-alive, low-battery guard & persistent notification whenever ANY run or Auto-Run is active
      try {
        const rNow = state.run;
        const inRunNow = !!(rNow && rNow.state !== 'over' && !rNow.__pbDisposed);
        const bgOn = !!(inRunNow || cfg.autoPlan || (cfg.enabled && cfg.autoRestart));
        window.__pbBgKeepAlive = bgOn;
        state.lastAndroidBgActive = bgOn;
        if (window.__pbAndroid) {
          if (typeof window.__pbAndroid.setLowBatteryStop === 'function') {
            window.__pbAndroid.setLowBatteryStop(cfg.lowBatteryStop !== false);
          }
          const statusTxt = buildAndroidBgStatus(rNow, inRunNow);
          if (typeof window.__pbAndroid.setBackgroundStateWithMute === 'function') {
            window.__pbAndroid.setBackgroundStateWithMute(bgOn, statusTxt, !!cfg.userMuted);
          } else if (typeof window.__pbAndroid.setBackgroundState === 'function') {
            window.__pbAndroid.setBackgroundState(bgOn, statusTxt);
          }
        }
      } catch {}
      const mobOn = !!cfg.mobileView;
      try { document.documentElement?.classList?.toggle('pb-mobile', mobOn); } catch {}
    }
    state.syncBotUI = sync;
    sync();
    pref.onchange = () => { cfg.prefer = pref.value; save(); };
    planwSel.onchange = () => { cfg.planWeight = planwSel.value; save(); sync(); };
    ottierSel.onchange = () => { cfg.overtimeTierMode = ottierSel.value; save(); sync(); };
    zchoiceSel.onchange = () => { cfg.zoneChoiceMode = zchoiceSel.value; save(); sync(); };
    const gmodeSelEl = $('pb-gmode'); if (gmodeSelEl) gmodeSelEl.onchange = () => { cfg.runGameMode = gmodeSelEl.value; save(); sync(); };
    const epactSelEl = $('pb-epact'); if (epactSelEl) epactSelEl.onchange = () => { cfg.endlessPactMode = epactSelEl.value; save(); sync(); };
    delay.onchange = () => { cfg.restartDelay = Math.max(0, Math.min(60, +delay.value || 0)); save(); sync(); };
    max.onchange = () => { cfg.maxRuns = Math.max(0, Math.floor(+max.value || 0)); save(); sync(); };
    $('pb-mute-tog').onclick = () => { state.setUserMute?.(!cfg.userMuted); sync(); };
    $('pb-move-tog').onclick = () => { cfg.moveHudOpen = !(cfg.moveHudOpen !== false); save(); sync(); };
    $('pb-live-tog').onclick = () => { cfg.liveDetailsOpen = !(cfg.liveDetailsOpen !== false); save(); sync(); };
    $('pb-min').onclick = () => { cfg.collapsed = !cfg.collapsed; save(); sync(); };
    const radarTog = $('pb-radar-tog');
    if (radarTog) radarTog.onclick = () => { cfg.radarOpen = !(cfg.radarOpen !== false); save(); };
    // Click on #pb-radar canvas to set a manual Goal #1 override (right-click clears it)
    const radarCv = $('pb-radar');
    if (radarCv) {
      radarCv.title = 'Click anywhere to set a manual Goal #1 override (right-click to clear)';
      radarCv.addEventListener('click', (ev) => {
        if (cfg.mapClickGoal === false) return;
        const rNow = state.run;
        if (!rNow || !rNow.player?.pos) return;
        const rect = radarCv.getBoundingClientRect();
        if (!(rect.width > 0 && rect.height > 0)) return;
        const pad = 8;
        const px = ((ev.clientX - rect.left) / rect.width) * radarCv.width;
        const py = ((ev.clientY - rect.top) / rect.height) * radarCv.height;
        const limR = Math.max(40, rNow.terrain?.walkLim || 95);
        const wx = ((px - pad) / Math.max(1, radarCv.width - 2 * pad)) * (2 * limR) - limR;
        const wz = ((py - pad) / Math.max(1, radarCv.height - 2 * pad)) * (2 * limR) - limR;
        state.setManualGoalFromWorld?.(wx, wz, 16);
      });
      radarCv.addEventListener('contextmenu', (ev) => {
        ev.preventDefault();
        state.clearManualGoal?.();
      });
    }
    // 1) Menu / Profile JSON backup (Bot settings + Custom Preset + Planner cache + Run History — excludes in-run gameplay logs/goals)
    const buildExportBundle = () => ({
      kind: 'menu-backup',
      version: 2,
      exportedAt: new Date().toISOString(),
      settings: cfg,
      customPreset: JSON.parse(localStorage.getItem(CUSTOM_PRESET_KEY) || 'null'),
      plannerCache: JSON.parse(localStorage.getItem(LEAGUE_KEY) || 'null'),
      runHistory: JSON.parse(localStorage.getItem(RUN_HIST_KEY) || '[]'),
      outcomeDiag: state.outcomeDiag || null,
    });
    state.buildExportBundle = buildExportBundle;
    // 2) Gameplay Run Log / Goals / Decisions JSON export (separate from menu backup)
    const buildGameplayLogBundle = () => ({
      kind: 'gameplay-log',
      version: 1,
      exportedAt: new Date().toISOString(),
      activeRun: state.run ? {
        species: state.run.player?.species || state.run.species || '',
        map: state.actualRunMap || cfg.leagueTarget?.map || '',
        diff: state.actualRunDiff || '',
        stage: state.run.stage || 0,
        time: Math.floor(state.run.time || 0),
        target: state.target || '',
        subTarget: state.subTarget || '',
        nextTarget: state.nextTarget || '',
      } : null,
      logGoalsEnabled: !!cfg.logGoals,
      storeDecisionsEnabled: cfg.storeDecisions !== false,
      currentRunLog: [...(state.log || [])].reverse(),
      currentRunDecisions: cfg.storeDecisions !== false ? [...(state.runDecisions || [])] : [],
      archivedRuns: [...(state.archivedRuns || [])],
      outcomeDiag: state.outcomeDiag || null,
    });
    state.buildGameplayLogBundle = buildGameplayLogBundle;
    // Fast menu-only change fingerprint for launcher.mjs Auto-Export on Change (zero full-JSON serialization when nothing changed)
    state.getExportSig = () => {
      try {
        const s1 = localStorage.getItem(SETTINGS_KEY) || '';
        const s2 = localStorage.getItem(LEAGUE_KEY) || '';
        const s3 = localStorage.getItem(RUN_HIST_KEY) || '';
        const s4 = localStorage.getItem(CUSTOM_PRESET_KEY) || '';
        const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
        return `${s1.length}:${hash(s1)}|${s2.length}:${hash(s2)}|${s3.length}:${hash(s3)}|${s4.length}:${hash(s4)}`;
      } catch { return ''; }
    };
    const downloadJson = (obj, filename) => {
      const json = JSON.stringify(obj, null, 2);
      if (window.__pbAndroid && typeof window.__pbAndroid.exportJsonFile === 'function') {
        window.__pbAndroid.exportJsonFile(filename, json);
        return;
      }
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
    };
    const expBtn = $('pb-export'), impBtn = $('pb-import'), impFile = $('pb-import-file');
    if (expBtn) expBtn.onclick = () => {
      try {
        const bundle = buildExportBundle();
        downloadJson(bundle, `pokebonk-bot-menu-${new Date().toISOString().slice(0, 10)}.json`);
        const monCnt = Object.keys(bundle.plannerCache?.mons || {}).length;
        log(`💾 Exported menu backup JSON (${monCnt} mons, ${bundle.runHistory.length} runs)`);
      } catch (e) { log('Menu export failed: ' + (e?.message || e)); }
    };
    const logCopyBtn = $('pb-log-copy'), logExpBtn = $('pb-log-exp'), logClrBtn = $('pb-log-clr');
    if (logCopyBtn) logCopyBtn.onclick = () => {
      try {
        const txt = [...(state.log || [])].reverse().join('\n');
        navigator.clipboard?.writeText?.(txt);
        logCopyBtn.textContent = '✓ Copied';
        setTimeout(() => { logCopyBtn.textContent = '📋 Copy'; }, 1200);
      } catch {}
    };
    if (logExpBtn) logExpBtn.onclick = () => {
      try {
        const bundle = buildGameplayLogBundle();
        downloadJson(bundle, `pokebonk-bot-log-${new Date().toISOString().slice(0, 10)}.json`);
        const dCnt = bundle.currentRunDecisions.length;
        log(`📜 Exported gameplay log JSON (${bundle.currentRunLog.length} lines${dCnt ? `, ${dCnt} decisions` : ''})`);
      } catch (e) { log('Log export failed: ' + (e?.message || e)); }
    };
    if (logClrBtn) logClrBtn.onclick = () => { state.log = []; state.runDecisions = []; const le = $('pb-log'); if (le) { le.textContent = ''; le.__sig = ''; } };
    if (impBtn && impFile) {
      impBtn.onclick = () => { impFile.value = ''; impFile.click(); };
      impFile.onchange = () => {
        const f = impFile.files?.[0];
        if (!f) return;
        const rd = new FileReader();
        rd.onload = () => {
          try {
            const data = JSON.parse(String(rd.result || '{}'));
            if (data.settings && typeof data.settings === 'object') {
              Object.assign(cfg, defaults, data.settings, { autoPlan: null, autoRestart: false });
              save();
            }
            if (data.customPreset && typeof data.customPreset === 'object') {
              localStorage.setItem(CUSTOM_PRESET_KEY, JSON.stringify(data.customPreset));
              syncCustomPresetBtn();
            }
            if (data.plannerCache && typeof data.plannerCache === 'object') {
              localStorage.setItem(LEAGUE_KEY, JSON.stringify(data.plannerCache));
            }
            if (Array.isArray(data.runHistory)) {
              localStorage.setItem(RUN_HIST_KEY, JSON.stringify(data.runHistory.slice(0, 25)));
            }
            if (Array.isArray(data.currentRunLog)) state.log = [...data.currentRunLog].reverse().slice(0, 2000);
            if (Array.isArray(data.currentRunDecisions)) state.runDecisions = data.currentRunDecisions.slice(-500);
            if (Array.isArray(data.archivedRuns)) state.archivedRuns = data.archivedRuns.slice(0, 5);
            sync(); bindSections();
            try { leagueApi?.render?.(); } catch {}
            log('📥 Imported backup JSON (press R or reopen Planner to refresh cache)');
          } catch (e) { log('Import failed: invalid JSON'); }
        };
        rd.readAsText(f);
      };
    }

    // ==================== Zero-Dependency QR Export & Camera QR Import ====================
    // Pure-JS ISO/IEC 18004 Byte-Mode QR encoder (Versions 1-20, ECC-L, up to 858 bytes) + compact diff payload
    const QR_V_ECC_L = [
      null,
      [26, 7, 1, 19, 0, 0], [44, 10, 1, 34, 0, 0], [70, 15, 1, 55, 0, 0], [100, 20, 1, 80, 0, 0],
      [134, 26, 1, 108, 0, 0], [172, 18, 2, 68, 0, 0], [196, 20, 2, 78, 0, 0], [242, 24, 2, 97, 0, 0],
      [292, 30, 2, 116, 0, 0], [346, 18, 2, 68, 2, 69], [404, 20, 4, 81, 0, 0], [466, 24, 2, 92, 2, 93],
      [532, 26, 4, 107, 0, 0], [581, 30, 3, 115, 1, 116], [655, 22, 5, 87, 1, 88], [733, 24, 5, 98, 1, 99],
      [815, 28, 1, 107, 5, 108], [901, 30, 5, 120, 1, 121], [991, 28, 3, 113, 4, 114], [1085, 28, 3, 107, 5, 108],
    ];
    const QR_ALIGN = [
      null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46],
      [6, 28, 50], [6, 30, 54], [6, 32, 58], [6, 34, 62], [6, 26, 46, 66], [6, 26, 48, 70],
      [6, 26, 50, 74], [6, 30, 54, 78], [6, 30, 56, 82], [6, 30, 58, 86], [6, 34, 62, 90],
    ];
    const encodeQrMatrix = (text) => {
      const bytes = new TextEncoder().encode(String(text || ''));
      let ver = 0;
      for (let v = 1; v <= 20; v++) {
        const [, , g1b, g1d, g2b, g2d] = QR_V_ECC_L[v];
        const capBytes = g1b * g1d + g2b * g2d;
        const hdrBits = 4 + (v < 10 ? 8 : 16);
        if (Math.ceil((hdrBits + bytes.length * 8) / 8) <= capBytes) { ver = v; break; }
      }
      if (!ver) throw new Error(`Payload too large for QR (${bytes.length} B > 858 B)`);
      const [, ecPerBlk, g1b, g1d, g2b, g2d] = QR_V_ECC_L[ver];
      const totalData = g1b * g1d + g2b * g2d;
      const bits = [];
      const pushBits = (val, len) => { for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
      pushBits(0b0100, 4); // Byte mode
      pushBits(bytes.length, ver < 10 ? 8 : 16);
      for (const b of bytes) pushBits(b, 8);
      for (let i = 0; i < 4 && bits.length < totalData * 8; i++) bits.push(0);
      while (bits.length % 8) bits.push(0);
      const dataCw = [];
      for (let i = 0; i < bits.length; i += 8) {
        let b = 0; for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
        dataCw.push(b);
      }
      for (let p = 0; dataCw.length < totalData; p++) dataCw.push(p & 1 ? 0x11 : 0xec);
      // GF(256) Reed-Solomon (poly 0x11d)
      const gfExp = new Uint8Array(512), gfLog = new Uint8Array(256);
      for (let i = 0, x = 1; i < 255; i++) { gfExp[i] = x; gfLog[x] = i; x = x & 0x80 ? ((x << 1) ^ 0x11d) & 255 : (x << 1); }
      for (let i = 255; i < 512; i++) gfExp[i] = gfExp[i - 255];
      const gfMul = (a, b) => (a && b ? gfExp[gfLog[a] + gfLog[b]] : 0);
      let gen = [1];
      for (let i = 0; i < ecPerBlk; i++) {
        const next = new Array(gen.length + 1).fill(0);
        for (let j = 0; j < gen.length; j++) { next[j] ^= gen[j]; next[j + 1] ^= gfMul(gen[j], gfExp[i]); }
        gen = next;
      }
      const rsEc = (block) => {
        const rem = new Uint8Array(ecPerBlk);
        for (const d of block) {
          const factor = d ^ rem[0];
          for (let j = 0; j < ecPerBlk - 1; j++) rem[j] = rem[j + 1] ^ gfMul(gen[j + 1], factor);
          rem[ecPerBlk - 1] = gfMul(gen[ecPerBlk], factor);
        }
        return rem;
      };
      const blocks = [], ecs = [];
      let off = 0;
      for (let i = 0; i < g1b; i++) { const b = dataCw.slice(off, off + g1d); off += g1d; blocks.push(b); ecs.push(rsEc(b)); }
      for (let i = 0; i < g2b; i++) { const b = dataCw.slice(off, off + g2d); off += g2d; blocks.push(b); ecs.push(rsEc(b)); }
      const codewords = [];
      const maxD = Math.max(g1d, g2d);
      for (let i = 0; i < maxD; i++) for (const b of blocks) if (i < b.length) codewords.push(b[i]);
      for (let i = 0; i < ecPerBlk; i++) for (const e of ecs) codewords.push(e[i]);

      const sz = ver * 4 + 17;
      const mod = Array.from({ length: sz }, () => new Int8Array(sz)); // 0=unset, 1=dark, -1=light
      const fn = Array.from({ length: sz }, () => new Uint8Array(sz));
      const setFn = (r, c, dark) => { if (r >= 0 && r < sz && c >= 0 && c < sz) { mod[r][c] = dark ? 1 : -1; fn[r][c] = 1; } };
      const drawFinder = (r0, c0) => {
        for (let dr = -1; dr <= 7; dr++) for (let dc = -1; dc <= 7; dc++) {
          const inB = dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6;
          const dark = inB && (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
          setFn(r0 + dr, c0 + dc, dark);
        }
      };
      drawFinder(0, 0); drawFinder(0, sz - 7); drawFinder(sz - 7, 0);
      for (let i = 8; i < sz - 8; i++) { setFn(6, i, i % 2 === 0); setFn(i, 6, i % 2 === 0); }
      const ap = QR_ALIGN[ver];
      for (const r of ap) for (const c of ap) {
        if (fn[r][c]) continue;
        for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) {
          setFn(r + dr, c + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1);
        }
      }
      setFn(sz - 8, 8, true); // Dark module
      // Reserve format & version info areas
      for (let i = 0; i < 9; i++) { if (!fn[8][i]) setFn(8, i, false); if (!fn[i][8]) setFn(i, 8, false); }
      for (let i = 0; i < 8; i++) { setFn(8, sz - 1 - i, false); setFn(sz - 1 - i, 8, false); }
      if (ver >= 7) {
        let vInfo = ver << 12;
        for (let i = 17; i >= 12; i--) if ((vInfo >>> i) & 1) vInfo ^= 0x1f25 << (i - 12);
        const vBits = (ver << 12) | vInfo;
        for (let i = 0; i < 18; i++) {
          const dark = ((vBits >>> i) & 1) === 1;
          const r = Math.floor(i / 3), c = sz - 11 + (i % 3);
          setFn(r, c, dark); setFn(c, r, dark);
        }
      }
      // Place data bits (mask 0: (r + c) % 2 === 0)
      let bitIdx = 0;
      const totalBits = codewords.length * 8;
      for (let col = sz - 1; col >= 1; col -= 2) {
        if (col === 6) col--;
        const up = (((sz - 1 - col) >> 1) & 1) === 0;
        for (let step = 0; step < sz; step++) {
          const r = up ? (sz - 1 - step) : step;
          for (let dx = 0; dx < 2; dx++) {
            const c = col - dx;
            if (fn[r][c]) continue;
            const b = bitIdx < totalBits ? ((codewords[bitIdx >> 3] >>> (7 - (bitIdx & 7))) & 1) : 0;
            bitIdx++;
            const masked = b ^ (((r + c) & 1) === 0 ? 1 : 0);
            mod[r][c] = masked ? 1 : -1;
          }
        }
      }
      // Format info for ECC-L (01) + Mask 0 (000) -> BCH(15,5) ^ 0x5412 = 0x77c4
      const fmt = 0x77c4;
      const fmtCoords1 = [[8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [8, 7], [8, 8], [7, 8], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8]];
      for (let i = 0; i < 15; i++) {
        const dark = ((fmt >>> (14 - i)) & 1) === 1;
        mod[fmtCoords1[i][0]][fmtCoords1[i][1]] = dark ? 1 : -1;
        if (i < 8) mod[sz - 1 - i][8] = dark ? 1 : -1;
        else mod[8][sz - 15 + i] = dark ? 1 : -1;
      }
      return { version: ver, size: sz, modules: mod };
    };
    state.encodeQrMatrix = encodeQrMatrix;

    const toB64Url = (u8) => {
      let s = ''; for (let i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]);
      return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    };
    const fromB64Url = (s) => {
      const p = String(s || '').replace(/-/g, '+').replace(/_/g, '/');
      const bin = atob(p + '='.repeat((4 - (p.length % 4)) % 4));
      const out = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
      return out;
    };
    const diffSettingsForQr = () => {
      const diff = {};
      const skipKeys = new Set(['panelX', 'panelY', 'leagueX', 'leagueY', 'notifX', 'notifY', 'leagueTarget', 'autoPlan']);
      for (const k of Object.keys(cfg)) {
        if (skipKeys.has(k)) continue;
        if (JSON.stringify(cfg[k]) !== JSON.stringify(defaults[k])) diff[k] = cfg[k];
      }
      return diff;
    };
    const encodeQrSyncPayload = async () => {
      const json = JSON.stringify(diffSettingsForQr());
      const raw = new TextEncoder().encode(json);
      if (typeof CompressionStream === 'function') {
        try {
          const cs = new CompressionStream('deflate-raw');
          const w = cs.writable.getWriter(); w.write(raw); w.close();
          const comp = new Uint8Array(await new Response(cs.readable).arrayBuffer());
          if (comp.length < raw.length) return 'PB1Z:' + toB64Url(comp);
        } catch {}
      }
      return 'PB1J:' + toB64Url(raw);
    };
    const decodeQrSyncPayload = async (codeStr) => {
      const clean = String(codeStr || '').trim();
      if (clean.startsWith('PB1Z:')) {
        if (typeof DecompressionStream !== 'function') throw new Error('Browser lacks DecompressionStream');
        const comp = fromB64Url(clean.slice(5));
        const ds = new DecompressionStream('deflate-raw');
        const w = ds.writable.getWriter(); w.write(comp); w.close();
        const raw = new Uint8Array(await new Response(ds.readable).arrayBuffer());
        return JSON.parse(new TextDecoder().decode(raw));
      }
      if (clean.startsWith('PB1J:')) {
        const raw = fromB64Url(clean.slice(5));
        return JSON.parse(new TextDecoder().decode(raw));
      }
      throw new Error('Invalid sync code (expected PB1J: or PB1Z:)');
    };
    state.encodeQrSyncPayload = encodeQrSyncPayload;
    state.decodeQrSyncPayload = decodeQrSyncPayload;

    const openQrSyncModal = (startTab = 'export') => {
      const prev = document.getElementById('pb-qr-modal');
      if (prev) prev.remove();
      let camStream = null, scanRaf = 0, closed = false;
      const stopCam = () => {
        if (scanRaf) { cancelAnimationFrame(scanRaf); scanRaf = 0; }
        if (camStream) { try { camStream.getTracks().forEach((t) => t.stop()); } catch {} camStream = null; }
      };
      const ov = document.createElement('div');
      ov.id = 'pb-qr-modal';
      ov.style.cssText = 'position:fixed;inset:0;z-index:2147483646;background:rgba(8,10,18,.78);display:flex;align-items:center;justify-content:center;padding:12px;font:12px/1.4 system-ui,sans-serif;color:#e8eefc';
      ov.innerHTML = `<div style="width:min(360px,96vw);max-height:92vh;overflow:auto;background:#141824;border:1px solid rgba(110,168,255,.35);border-radius:14px;padding:14px;box-shadow:0 16px 40px rgba(0,0,0,.6)">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px">
          <b style="font-size:14px">📱 Cross-Device QR Sync</b>
          <button type="button" id="pb-qr-x" style="background:none;border:0;color:#9aa7bd;font-size:18px;cursor:pointer;padding:0 4px">×</button>
        </div>
        <div style="display:flex;gap:6px;margin-bottom:10px">
          <button type="button" class="pbtn" id="pb-qr-t-exp" style="flex:1">📤 Show QR</button>
          <button type="button" class="pbtn" id="pb-qr-t-imp" style="flex:1">📷 Scan QR</button>
        </div>
        <div id="pb-qr-body"></div>
      </div>`;
      const closeModal = () => { closed = true; stopCam(); ov.remove(); };
      ov.onclick = (e) => { if (e.target === ov) closeModal(); };
      ov.querySelector('#pb-qr-x').onclick = closeModal;
      for (const ev of ['keydown', 'pointerdown', 'mousedown']) ov.addEventListener(ev, (e) => e.stopPropagation());
      document.body.appendChild(ov);

      const body = ov.querySelector('#pb-qr-body');
      const tExp = ov.querySelector('#pb-qr-t-exp');
      const tImp = ov.querySelector('#pb-qr-t-imp');
      const applyImportedCode = async (rawCode, statusEl) => {
        try {
          const patch = await decodeQrSyncPayload(rawCode);
          if (!patch || typeof patch !== 'object') throw new Error('Empty payload');
          const keys = Object.keys(patch).filter((k) => Object.prototype.hasOwnProperty.call(defaults, k));
          for (const k of keys) cfg[k] = patch[k];
          save(); sync(); bindSections();
          try { leagueApi?.render?.(); } catch {}
          log(`📱 QR Sync imported ${keys.length} setting(s)`);
          if (statusEl) { statusEl.textContent = `✓ Imported ${keys.length} setting(s)!`; statusEl.style.color = '#52e074'; }
          setTimeout(closeModal, 900);
        } catch (err) {
          if (statusEl) { statusEl.textContent = `✗ ${err?.message || 'Invalid QR code'}`; statusEl.style.color = '#f85149'; }
        }
      };

      const showExport = async () => {
        stopCam();
        tExp.style.background = '#2f72e8'; tImp.style.background = '';
        body.innerHTML = '<div style="text-align:center;padding:20px;color:#9aa7bd">Generating QR…</div>';
        try {
          const code = await encodeQrSyncPayload();
          let qrHtml = '';
          let qrInfo = `${code.length} chars`;
          try {
            const qr = encodeQrMatrix(code);
            qrInfo = `QR v${qr.version} (${qr.size}×${qr.size}) · ${code.length} chars`;
            qrHtml = '<div style="display:flex;justify-content:center;margin:6px 0"><canvas id="pb-qr-cv" style="background:#fff;border-radius:8px;max-width:260px;width:100%;height:auto;image-rendering:pixelated"></canvas></div>';
          } catch (qe) {
            qrHtml = `<div style="padding:10px;border-radius:8px;background:rgba(242,165,22,.15);color:#ffd23f;margin:6px 0">${qe.message} — use Copy Code below!</div>`;
          }
          body.innerHTML = `${qrHtml}
            <div style="text-align:center;color:#9aa7bd;font-size:11px;margin-bottom:8px">Scan on another device via <b>Backup → 📷 QR Import</b> (${qrInfo})</div>
            <div style="display:flex;gap:6px">
              <input id="pb-qr-txt" readonly style="flex:1;min-width:0;background:#0c101a;color:#9fd3ff;border:1px solid #2b354b;border-radius:7px;padding:5px 7px;font-size:11px">
              <button type="button" class="pbtn" id="pb-qr-copy">📋 Copy</button>
            </div>`;
          const inp = body.querySelector('#pb-qr-txt'); inp.value = code;
          body.querySelector('#pb-qr-copy').onclick = () => {
            try { navigator.clipboard?.writeText(code); } catch { inp.select(); document.execCommand('copy'); }
            body.querySelector('#pb-qr-copy').textContent = '✓ Copied';
          };
          const cv = body.querySelector('#pb-qr-cv');
          if (cv) {
            const qr = encodeQrMatrix(code);
            const qz = 4, scale = Math.max(2, Math.floor(260 / (qr.size + qz * 2)));
            cv.width = cv.height = (qr.size + qz * 2) * scale;
            const cx = cv.getContext('2d');
            cx.fillStyle = '#ffffff'; cx.fillRect(0, 0, cv.width, cv.height);
            cx.fillStyle = '#000000';
            for (let r = 0; r < qr.size; r++) for (let c = 0; c < qr.size; c++) {
              if (qr.modules[r][c] === 1) cx.fillRect((c + qz) * scale, (r + qz) * scale, scale, scale);
            }
          }
        } catch (err) {
          body.innerHTML = `<div style="color:#f85149">Export error: ${err?.message || err}</div>`;
        }
      };

      const showImport = async () => {
        stopCam();
        tImp.style.background = '#2f72e8'; tExp.style.background = '';
        body.innerHTML = `<div style="position:relative;border-radius:10px;overflow:hidden;background:#0a0d14;aspect-ratio:4/3;display:flex;align-items:center;justify-content:center;margin-bottom:8px">
            <video id="pb-qr-vid" playsinline muted style="width:100%;height:100%;object-fit:cover;display:none"></video>
            <div style="position:absolute;inset:16%;border:2px solid rgba(82,224,116,.75);border-radius:10px;pointer-events:none"></div>
            <div id="pb-qr-cammsg" style="padding:12px;text-align:center;color:#9aa7bd;font-size:11px">Starting camera…</div>
          </div>
          <div id="pb-qr-st" style="text-align:center;font-size:11px;min-height:16px;margin-bottom:8px;color:#9aa7bd">Point camera at a PokéBonk Bot QR code</div>
          <div style="display:flex;gap:6px">
            <input id="pb-qr-paste" placeholder="Or paste PB1J: / PB1Z: code…" style="flex:1;min-width:0;background:#0c101a;color:#e8eefc;border:1px solid #2b354b;border-radius:7px;padding:5px 7px;font-size:11px">
            <button type="button" class="pbtn" id="pb-qr-apply">✓ Apply</button>
          </div>`;
        const vid = body.querySelector('#pb-qr-vid');
        const camMsg = body.querySelector('#pb-qr-cammsg');
        const st = body.querySelector('#pb-qr-st');
        const pasteInp = body.querySelector('#pb-qr-paste');
        body.querySelector('#pb-qr-apply').onclick = () => applyImportedCode(pasteInp.value, st);

        const hasDetector = typeof window.BarcodeDetector === 'function';
        if (!navigator.mediaDevices?.getUserMedia) {
          camMsg.textContent = 'Camera unavailable in this browser — paste sync code below.';
          return;
        }
        try {
          camStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
          if (closed) { stopCam(); return; }
          vid.srcObject = camStream;
          vid.style.display = 'block';
          camMsg.style.display = 'none';
          await vid.play();
          if (!hasDetector) {
            st.textContent = 'Live QR decoding needs Chrome/Edge/Android — scan with phone camera & paste code below.';
            return;
          }
          const det = new window.BarcodeDetector({ formats: ['qr_code'] });
          let lastCheck = 0;
          const tick = async (ts) => {
            if (closed || !camStream) return;
            if (ts - lastCheck >= 220 && vid.readyState >= 2) {
              lastCheck = ts;
              try {
                const hits = await det.detect(vid);
                const hit = hits.find((h) => /^PB1[JZ]:/.test(h.rawValue || ''));
                if (hit) {
                  stopCam();
                  await applyImportedCode(hit.rawValue, st);
                  return;
                }
              } catch {}
            }
            scanRaf = requestAnimationFrame(tick);
          };
          scanRaf = requestAnimationFrame(tick);
        } catch (err) {
          camMsg.textContent = `Camera blocked (${err?.message || 'permission denied'}) — paste sync code below.`;
        }
      };

      tExp.onclick = showExport;
      tImp.onclick = showImport;
      if (startTab === 'import') showImport(); else showExport();
    };
    const qrExpBtn = $('pb-qr-exp'), qrImpBtn = $('pb-qr-imp');
    if (qrExpBtn) qrExpBtn.onclick = () => openQrSyncModal('export');
    if (qrImpBtn) qrImpBtn.onclick = () => openQrSyncModal('import');

    // Unified Viewport Bounds Clamping System: guarantees every dropdown/panel stays fully inside screen bounds
    // across drags, expand/collapse transitions, mobile rotation, browser resize, and Desktop Mode +/- scaling.
    const clampPanelToViewport = (panelEl, opts = {}) => {
      const vw = Math.max(240, Math.round((typeof visualViewport !== 'undefined' && visualViewport?.width) || (typeof innerWidth === 'number' ? innerWidth : 1280)));
      const vh = Math.max(200, Math.round((typeof visualViewport !== 'undefined' && visualViewport?.height) || (typeof innerHeight === 'number' ? innerHeight : 720)));
      const pad = opts.pad ?? 8;
      const maxW = Math.max(160, vw - pad * 2);
      const maxH = Math.max(120, vh - pad * 2);
      if (!panelEl) return { x: opts.x ?? null, y: opts.y ?? null, vw, vh, maxW, maxH };
      panelEl.style.maxWidth = `${maxW}px`;
      const r = panelEl.getBoundingClientRect ? panelEl.getBoundingClientRect() : { width: 0, height: 0, top: pad };
      const rawW = (r.width > 0 ? r.width : (panelEl.offsetWidth || opts.fallbackW || 260));
      const rawH = (r.height > 0 ? r.height : (panelEl.offsetHeight || opts.fallbackH || 48));
      const effW = Math.min(rawW, maxW);
      const effH = Math.min(rawH, maxH);
      if (opts.x != null || opts.y != null) {
        const maxX = Math.max(pad, vw - effW - pad);
        const maxY = Math.max(pad, vh - effH - pad);
        const x = Math.round(Math.max(pad, Math.min(maxX, opts.x ?? pad)));
        const y = Math.round(Math.max(pad, Math.min(maxY, opts.y ?? pad)));
        panelEl.style.left = `${x}px`;
        panelEl.style.top = `${y}px`;
        panelEl.style.right = 'auto';
        panelEl.style.bottom = 'auto';
        panelEl.style.maxHeight = `${Math.max(120, vh - y - pad)}px`;
        return { x, y, vw, vh, maxW, maxH };
      }
      panelEl.style.maxHeight = `${maxH}px`;
      return { x: null, y: null, vw, vh, maxW, maxH };
    };
    state.clampPanelToViewport = clampPanelToViewport;

    // Dragging: drag the header to reposition the panel; position is persisted and visually clamped inside viewport
    // without mutating saved cfg.x/cfg.y on transient resizes.
    const hd = el.querySelector('.hd');
    const place = (commitCfg = false) => {
      if (cfg.x != null || cfg.y != null) {
        const cl = clampPanelToViewport(el, { x: cfg.x ?? 8, y: cfg.y ?? 8, fallbackW: 260, fallbackH: 48, pad: 8 });
        if (commitCfg) { cfg.x = cl.x; cfg.y = cl.y; }
      } else {
        clampPanelToViewport(el, { pad: 8 });
      }
      el.style.overflowY = 'auto';
      placeNotifs();
      const anNode = document.getElementById('pb-analytics');
      if (anNode) clampPanelToViewport(anNode, { pad: 8 });
      try { state.placeLeague?.(); } catch {}
    };
    state.clampAllPanels = place;
    place();
    state.onResize = () => place(false);
    addEventListener('resize', state.onResize);           // Reposition all panels on window resize or desktop scale change
    if (typeof visualViewport !== 'undefined' && visualViewport?.addEventListener) {
      visualViewport.addEventListener('resize', state.onResize);
    }
    // Re-clamp smoothly whenever #pb-bot expands/collapses or toggles Live Run Details
    el.addEventListener('click', () => {
      try { requestAnimationFrame(() => place(false)); } catch { setTimeout(() => place(false), 0); }
    });
    // Use pointer capture on header so dragging reliably ends on release, cancel, blur, or lost capture.
    hd.addEventListener('pointerdown', (e) => {
      if ((e.pointerType === 'mouse' && e.button !== 0) || e.target.closest?.('button')) return; // Left-click/touch only; ignore header buttons
      const r = el.getBoundingClientRect(), ox = e.clientX - r.left, oy = e.clientY - r.top; // Cursor offset within panel
      const pid = e.pointerId;
      try { hd.setPointerCapture(pid); } catch {}
      let done = false;
      const end = (ev) => {                                         // Finish drag: remove listeners and save position
        if (done || (ev && ev.pointerId != null && ev.pointerId !== pid)) return;
        done = true;
        removeEventListener('pointermove', mv); removeEventListener('pointerup', end);
        removeEventListener('pointercancel', end); removeEventListener('blur', end);
        try { hd.releasePointerCapture(pid); } catch {}
        place(true);
        save();
      };
      const mv = (ev) => {
        if (ev.pointerId != null && ev.pointerId !== pid) return;
        if (ev.pointerType === 'mouse' && !(ev.buttons & 1)) return end();
        cfg.x = ev.clientX - ox; cfg.y = ev.clientY - oy; place(true);
      };
      addEventListener('pointermove', mv); addEventListener('pointerup', end);
      addEventListener('pointercancel', end); addEventListener('blur', end);
      e.preventDefault();                                           // Prevent text selection / page scroll while dragging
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
      if (e.code === 'F3') {
        cfg.liveDetailsOpen = !(cfg.liveDetailsOpen !== false);
        save(); sync(); e.preventDefault();
        return;
      }
      const map = { F2: 'collapsed', F4: 'notifEnabled', F6: 'autoJump', F7: 'collapsed', F8: 'autoMove', F9: 'autoPick', F10: 'autoRestart' };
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
    // ==================== Main-Menu-Only Bottom-Right Run Analytics & Time Attack Split Tracker ====================
    const ANALYTICS_KEY = 'pbBot.analytics.v1';
    const loadAnalyticsRuns = () => {
      try {
        const arr = JSON.parse(localStorage.getItem(ANALYTICS_KEY) || '[]');
        return Array.isArray(arr) ? arr : [];
      } catch { return []; }
    };
    const saveAnalyticsRuns = (arr) => {
      try { localStorage.setItem(ANALYTICS_KEY, JSON.stringify((arr || []).slice(0, 60))); } catch {}
    };
    let analyticsTab = 'overview';
    let analyticsDirty = true;
    const fmtClock = (s) => {
      if (s == null || !Number.isFinite(s) || s <= 0) return '—';
      const sec = Math.floor(s);
      return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
    };
    const fmtDelta = (cur, ref) => {
      if (cur == null || ref == null || !Number.isFinite(cur) || !Number.isFinite(ref)) return '';
      const d = Math.round(cur - ref);
      const sign = d <= 0 ? '−' : '+';
      const ad = Math.abs(d);
      const txt = `${sign}${Math.floor(ad / 60)}:${String(ad % 60).padStart(2, '0')}`;
      return `<span style="color:${d <= 0 ? '#52e074' : '#f85149'};font-weight:700">${txt}</span>`;
    };
    const recordAnalyticsRun = (entry) => {
      if (!entry || typeof entry !== 'object') return;
      const list = loadAnalyticsRuns();
      list.unshift({
        ts: entry.ts || Date.now(),
        outcome: entry.outcome === 'win' ? 'win' : 'loss',
        cause: String(entry.cause || (entry.outcome === 'win' ? 'victory' : 'mid_death')),
        stage: Number(entry.stage) || 1,
        sec: Math.max(0, Math.floor(Number(entry.sec) || 0)),
        kills: Math.max(0, Math.floor(Number(entry.kills) || 0)),
        map: String(entry.map || 'Unknown').slice(0, 32),
        diff: String(entry.diff || 'normal').toLowerCase(),
        species: String(entry.species || '').slice(0, 24),
        mode: String(entry.mode || 'classic'),
        splits: entry.splits && typeof entry.splits === 'object' ? entry.splits : {},
      });
      saveAnalyticsRuns(list);
      analyticsDirty = true;
    };
    const getAnalyticsSummary = () => {
      const list = loadAnalyticsRuns();
      const total = list.length;
      const wins = list.filter((r) => r.outcome === 'win').length;
      const winRate = total ? Math.round((wins / total) * 100) : 0;
      const sumSec = list.reduce((a, r) => a + (r.sec || 0), 0);
      const avgSec = total ? Math.round(sumSec / total) : 0;
      const avgKills = total ? Math.round(list.reduce((a, r) => a + (r.kills || 0), 0) / total) : 0;
      const runsPerHr = sumSec > 60 ? +(total / (sumSec / 3600)).toFixed(1) : 0;
      const causes = { boss_death: 0, early_death: 0, mid_death: 0, timeout: 0 };
      for (const r of list) if (r.outcome === 'loss' && causes[r.cause] != null) causes[r.cause]++;
      let topCause = '', topCauseN = 0;
      for (const [k, v] of Object.entries(causes)) if (v > topCauseN) { topCauseN = v; topCause = k; }
      const advice = topCause === 'boss_death' ? 'Boss deaths top cause → raise Boss Wait or lower Seals'
        : topCause === 'early_death' ? 'Early deaths top cause → raise Flee HP or lower Difficulty'
        : topCause === 'timeout' ? 'Zone timeouts → lower Boss Summon Wait'
        : topCause === 'mid_death' ? 'Mid-run defeats → check Build Plan & sustain cards'
        : total ? 'Clean win streak — pace looks great!' : 'Finish a run to populate analytics & splits.';
      const pbByMap = {};
      for (const r of list) {
        if (r.outcome !== 'win' || !(r.sec > 0)) continue;
        const mk = `${r.map}|${r.diff}`;
        if (!pbByMap[mk] || r.sec < pbByMap[mk].sec) pbByMap[mk] = r;
      }
      return { list, total, wins, winRate, avgSec, avgKills, runsPerHr, causes, topCause, advice, pbByMap };
    };
    state.recordAnalyticsRun = recordAnalyticsRun;
    state.getAnalyticsSummary = getAnalyticsSummary;

    const anEl = document.createElement('div');
    anEl.id = 'pb-analytics';
    anEl.style.display = 'none';
    anEl.innerHTML = `<style>
      #pb-analytics{position:fixed;right:10px;bottom:10px;z-index:999990;width:274px;max-width:calc(100vw - 20px);background:rgba(16,20,30,.93);color:#e8eefc;border:1px solid rgba(110,168,255,.32);border-radius:11px;font:11.5px/1.35 system-ui,sans-serif;box-shadow:0 10px 28px rgba(0,0,0,.55);overflow:hidden;transition:opacity .18s}
      #pb-analytics.closed{width:auto;opacity:.5}
      #pb-analytics.closed:hover{opacity:.85}
      #pb-analytics.closed .an-bd{display:none}
      #pb-analytics .an-hd{display:flex;align-items:center;gap:6px;padding:6px 9px;background:rgba(255,255,255,.04);cursor:pointer;user-select:none}
      #pb-analytics .an-hd b{flex:1;font-size:12px;white-space:nowrap}
      #pb-analytics .an-bd{padding:7px 9px;max-height:54vh;overflow:auto}
      #pb-analytics .an-tabs{display:flex;gap:5px;margin-bottom:7px}
      #pb-analytics .an-tab{flex:1;padding:4px 6px;border-radius:7px;border:1px solid #2b354b;background:#0e1320;color:#9aa7bd;cursor:pointer;font-size:11px;font-weight:600}
      #pb-analytics .an-tab.on{background:#2f72e8;border-color:#5aa0ff;color:#fff}
      #pb-analytics .an-kpi{display:grid;grid-template-columns:repeat(4,1fr);gap:4px;margin-bottom:7px}
      #pb-analytics .an-kpi div{background:#0d1220;border:1px solid #232c42;border-radius:7px;padding:4px;text-align:center}
      #pb-analytics .an-kpi span{display:block;font-size:9.5px;color:#8f9bb3}
      #pb-analytics .an-kpi b{font-size:12px;color:#fff}
      #pb-analytics .an-spark{display:flex;gap:3px;height:10px;margin-bottom:6px}
      #pb-analytics .an-spark i{flex:1;border-radius:2px;display:block}
      #pb-analytics .an-tip{font-size:10.5px;color:#b8c7e0;background:rgba(56,189,248,.1);border-left:2px solid #38bdf8;padding:4px 6px;border-radius:4px;margin-bottom:6px}
      #pb-analytics .an-row{display:flex;justify-content:space-between;align-items:center;gap:6px;padding:3px 0;border-bottom:1px solid rgba(255,255,255,.06);font-size:10.5px}
      #pb-analytics .an-row:last-child{border-bottom:0}
      #pb-analytics .an-clr{margin-top:6px;width:100%;padding:3px 6px;border-radius:6px;border:1px solid #2b354b;background:#141a2b;color:#9aa7bd;cursor:pointer;font-size:10.5px}
    </style>
    <div class="an-hd" id="pb-an-hd"><b>📊 Analytics &amp; Splits</b><span id="pb-an-pill" style="font-size:10px;color:#9aa7bd"></span></div>
    <div class="an-bd" id="pb-an-bd"></div>`;
    for (const ev of ['mousedown', 'mouseup', 'click', 'keydown', 'pointerdown', 'wheel']) anEl.addEventListener(ev, (e) => e.stopPropagation());
    document.body.appendChild(anEl);

    const renderAnalytics = () => {
      const open = !!cfg.analyticsOpen;
      anEl.classList.toggle('closed', !open);
      const sum = getAnalyticsSummary();
      const pill = anEl.querySelector('#pb-an-pill');
      if (pill) pill.textContent = sum.total ? `${sum.winRate}% W (${sum.total})` : '0 runs';
      if (!open) return;
      const bd = anEl.querySelector('#pb-an-bd');
      const escA = (s) => String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
      let inner = `<div class="an-tabs">
        <button type="button" class="an-tab ${analyticsTab === 'overview' ? 'on' : ''}" data-at="overview">📈 Overview</button>
        <button type="button" class="an-tab ${analyticsTab === 'splits' ? 'on' : ''}" data-at="splits">⏱ Splits</button>
      </div>`;
      if (analyticsTab === 'overview') {
        const spark = sum.list.slice(0, 14).reverse().map((r) => `<i style="background:${r.outcome === 'win' ? '#52e074' : '#f85149'}" title="${escA(r.map)} (${r.outcome} · ${fmtClock(r.sec)})"></i>`).join('');
        const recent = sum.list.slice(0, 5).map((r) => `<div class="an-row"><span>${r.outcome === 'win' ? '🏆' : '💀'} ${escA(r.map)} <span style="color:#8f9bb3">[${escA(r.diff)}]</span></span><b>${fmtClock(r.sec)}</b></div>`).join('');
        inner += `<div class="an-kpi">
            <div><span>Win Rate</span><b>${sum.winRate}%</b></div>
            <div><span>Runs/hr</span><b>${sum.runsPerHr || '—'}</b></div>
            <div><span>Avg Time</span><b>${fmtClock(sum.avgSec)}</b></div>
            <div><span>Kills/run</span><b>${sum.avgKills || '—'}</b></div>
          </div>` +
          (spark ? `<div class="an-spark">${spark}</div>` : '') +
          `<div class="an-tip">${escA(sum.advice)}</div>` +
          (recent || '<div style="color:#8f9bb3;font-size:10.5px;text-align:center;padding:6px">No runs recorded yet.</div>') +
          (sum.total ? '<button type="button" class="an-clr" id="pb-an-clr">🧹 Clear Analytics</button>' : '');
      } else {
        const last = sum.list[0] || null;
        if (!last) {
          inner += '<div style="color:#8f9bb3;font-size:10.5px;text-align:center;padding:8px">Complete a run to see Stage 1/2/3/Sanctuary Time Attack splits vs PB!</div>';
        } else {
          const pb = sum.pbByMap[`${last.map}|${last.diff}`] || null;
          const sp = last.splits || {};
          const psp = pb?.splits || {};
          const rows = [
            ['Stage 1', sp.s1, psp.s1],
            ['Stage 2', sp.s2, psp.s2],
            ['Stage 3', sp.s3, psp.s3],
            ['Sanctuary', sp.sanct, psp.sanct],
            ['Total', sp.total || last.sec, pb?.sec],
          ].map(([lbl, cur, ref]) => `<div class="an-row"><span>${lbl}</span><span><b>${fmtClock(cur)}</b> ${pb && pb !== last ? fmtDelta(cur, ref) : ''}</span></div>`).join('');
          const pbRows = Object.values(sum.pbByMap).slice(0, 4).map((r) => `<div class="an-row"><span>👑 ${escA(r.map)} <span style="color:#8f9bb3">[${escA(r.diff)}]</span></span><b>${fmtClock(r.sec)}</b></div>`).join('');
          inner += `<div style="font-size:10.5px;color:#9fd3ff;margin-bottom:4px"><b>Latest:</b> ${escA(last.map)} [${escA(last.diff)}] ${last.outcome === 'win' ? '🏆' : '💀'}</div>` +
            rows +
            (pbRows ? `<div style="font-size:10px;color:#8f9bb3;margin:6px 0 2px;font-weight:700">MAP PBs</div>${pbRows}` : '');
        }
      }
      bd.innerHTML = inner;
      bd.querySelectorAll('[data-at]').forEach((b) => { b.onclick = () => { analyticsTab = b.dataset.at; renderAnalytics(); }; });
      const clr = bd.querySelector('#pb-an-clr');
      if (clr) clr.onclick = () => { saveAnalyticsRuns([]); renderAnalytics(); };
    };
    anEl.querySelector('#pb-an-hd').onclick = () => { cfg.analyticsOpen = !cfg.analyticsOpen; save(); renderAnalytics(); };
    const isMainMenuVisible = () => {
      const playBtn = document.querySelector('button.mm-item.play');
      if (!playBtn) return false;
      if (playBtn.offsetParent !== null) return true;
      try { const r = playBtn.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(playBtn).display !== 'none'; } catch { return false; }
    };

    let lastPassiveScan = 0, lastBuildSnap = 0;
    every(() => {
      const st = $('pb-st'), run = state.run;
      // frame() is not called while a modal is open or paused, so check run state and modals in addition to frame freshness
      const fresh = performance.now() - state.lastFrame < 1500;
      const inRun = !!run && run.state !== 'over' && !run.__pbDisposed && (fresh || run.state !== 'play' || !!document.querySelector('.modal, .rc-card, .rl-wrap'));
      if (state.lastAndroidInRun !== inRun) {
        const wasInRun = state.lastAndroidInRun === true;
        state.lastAndroidInRun = inRun;
        try { window.__pbAndroid?.setInRun?.(inRun); } catch {}
        if (!inRun && wasInRun) {
          try { window.__pbAndroid?.checkUpdatesIfDue?.(); } catch {}
        }
      }
      // Keep ANY active run OR Auto-Run alive in background + push live progress to the Android lock-screen notification
      const bgActiveNow = !!(inRun || cfg.autoPlan || (cfg.enabled && cfg.autoRestart));
      const bgChanged = state.lastAndroidBgActive !== bgActiveNow;
      if (bgChanged) {
        state.lastAndroidBgActive = bgActiveNow;
        window.__pbBgKeepAlive = bgActiveNow;
      }
      if (window.__pbAndroid && (bgChanged || (bgActiveNow && performance.now() - (state.lastBgNotifPushAt || 0) >= 8000))) {
        state.lastBgNotifPushAt = performance.now();
        try {
          const isEndl = !!(run?.endless || cfg.runGameMode === 'endless');
          const modeLbl = isEndl
            ? '♾️ Survival'
            : (cfg.autoPlan
              ? (cfg.autoPlan === 'speedrun' ? '⚡ Speedrun' : `Auto-Run (${cfg.autoPlan})`)
              : (cfg.enabled && cfg.autoRestart ? 'Auto-Restart' : '▶ In Run'));
          const mapLbl = state.actualRunMap || cfg.leagueTarget?.map || '';
          const runsPart = state.runsDone > 0 ? ` · ${state.runsDone} run${state.runsDone === 1 ? '' : 's'}` : '';
          let statusTxt;
          if (inRun && run?.player) {
            const stg = run.endless
              ? (run.endless.apocalypse ? 'Apoc' : run.endless.night ? 'Catac' : `M${run.endless.beaten || 0}`)
              : (run.sanctuary ? 'Sanct' : `S${run.stage || 1}`);
            const lv = run.player.level || 1;
            const hpPct = run.player.maxHp ? Math.round((run.player.hp / run.player.maxHp) * 100) : 100;
            const tSec = Math.max(0, Math.floor(run.time || 0));
            const tStr = `${Math.floor(tSec / 60)}:${String(tSec % 60).padStart(2, '0')}`;
            statusTxt = `${modeLbl}${mapLbl ? ` · ${mapLbl}` : ''} · ${stg} Lv${lv} · ${tStr} · HP ${hpPct}%${runsPart}`;
          } else {
            statusTxt = `${modeLbl}${mapLbl ? ` · ${mapLbl}` : ''} · Lobby${runsPart}`;
          }
          if (typeof window.__pbAndroid.setBackgroundStateWithMute === 'function') {
            window.__pbAndroid.setBackgroundStateWithMute(bgActiveNow, statusTxt, !!cfg.userMuted);
          } else if (typeof window.__pbAndroid.setBackgroundState === 'function') {
            window.__pbAndroid.setBackgroundState(bgActiveNow, statusTxt);
          }
        } catch {}
      }
      const busy = inRun && !fresh;              // In run but paused / choosing
      st.textContent = state.restartTimer ? 'Starting next run...' : inRun ? state.reason + (busy ? ' (choosing)' : '') : 'Not in a run';
      st.className = 'st ' + ((inRun && state.allowed) || state.restartTimer ? 'on' : 'off');
      if (stopApBtn) {
        stopApBtn.style.display = cfg.autoPlan ? 'block' : 'none';
        if (cfg.autoPlan) {
          const stkTag = cfg.autoPlanStacked ? 'Stacked ' : '';
          stopApBtn.textContent = cfg.autoPlan === 'stardust' ? `⏹ Stop ${stkTag}Dust Auto-Run`
            : cfg.autoPlan === 'build' ? '⏹ Stop Build Auto-Run'
            : cfg.autoPlan === 'tasks' ? '⏹ Stop Tasks Auto-Run'
            : cfg.autoPlan === 'speedrun' ? `⏹ Stop Speedrun (${({ any: 'Any', bronze: 'Bronze', silver: 'Silver', gold: 'Gold', champion: 'Champion' })[cfg.speedrunTargetGrade] || 'Champion'})`
            : `⏹ Stop ${stkTag}League Auto-Run`;
        }
      }
      // Live Visual Movement Trainer HUD (WASD + Shift + Space keycaps, Vel vs Wishdir SVG compass, speed bar & live coaching tip)
      const moveHudEl = $('pb-move-hud');
      if (moveHudEl) {
        const mh = state.moveHud;
        if (inRun && mh && cfg.moveHudOpen !== false) {
          const mul = Number.isFinite(mh.mul) ? mh.mul : 1;
          const spdCls = mul >= 1.55 ? 'turbo' : mul >= 1.12 ? 'fast' : '';
          const barPct = Math.max(4, Math.min(100, Math.round((mul / 1.8) * 100)));
          const spCls = mh.glide ? ' glide' : (mh.spaceTap ? ' jump' : '');
          const shCls = mh.dive ? ' dive' : ((mh.slide || mh.shiftTap) ? ' slide' : '');
          const vx2 = 23 + Math.round((mh.vx || 0) * 16), vy2 = 23 + Math.round((mh.vy || 0) * 16);
          const wx2 = 23 + Math.round((mh.wx || 0) * 16), wy2 = 23 + Math.round((mh.wy || 0) * 16);
          const rimCol = mh.landBuf ? '#4ade80' : (mh.strafe ? '#fbbf24' : 'rgba(148,163,184,.35)');
          const wishCol = mh.strafe ? '#fbbf24' : '#38bdf8';
          const compSvg = `<svg class="mh-comp" viewBox="0 0 46 46" title="White = Velocity · Gold/Cyan = Input Wishdir · Green rim = 120ms B-hop window">`
            + `<circle cx="23" cy="23" r="20" fill="rgba(8,12,20,.75)" stroke="${rimCol}" stroke-width="${mh.landBuf ? 2.2 : 1.3}"/>`
            + `<line x1="23" y1="5" x2="23" y2="41" stroke="rgba(255,255,255,.08)" stroke-width="1"/>`
            + `<line x1="5" y1="23" x2="41" y2="23" stroke="rgba(255,255,255,.08)" stroke-width="1"/>`
            + `<line x1="23" y1="23" x2="${vx2}" y2="${vy2}" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round"/>`
            + `<line x1="23" y1="23" x2="${wx2}" y2="${wy2}" stroke="${wishCol}" stroke-width="2" stroke-linecap="round"/>`
            + `<circle cx="${wx2}" cy="${wy2}" r="2.4" fill="${wishCol}"/>`
            + `<circle cx="23" cy="23" r="2" fill="#fff"/></svg>`;
          const keyPad = `<div class="mh-keys">`
            + `<div class="mh-krow"><span style="width:28px;flex:0 0 28px"></span><span class="mh-k${mh.w ? ' on' : ''}">▲W</span></div>`
            + `<div class="mh-krow"><span class="mh-k${mh.a ? ' on' : ''}">◀A</span><span class="mh-k${mh.s ? ' on' : ''}">▼S</span><span class="mh-k${mh.d ? ' on' : ''}">D▶</span></div>`
            + `<div class="mh-krow"><span class="mh-k sh${shCls}" title="Shift (Slide / Dive)">⇧</span><span class="mh-k sp${spCls}">${mh.glide ? '🪂 HOLD' : '␣ SPACE'}</span></div>`
            + `</div>`;
          const pills = [];
          pills.push(`<span class="mh-p${mh.grounded ? '' : ' cy'}">${mh.grounded ? 'GND' : 'AIR'}</span>`);
          if (mh.jumps > 0) pills.push(`<span class="mh-p cy">🎈 +${mh.jumps}</span>`);
          if (mh.ice) pills.push('<span class="mh-p cy">❄️ ICE</span>');
          if (mh.surf) pills.push('<span class="mh-p cy">🌊 SURF</span>');
          if (mh.locked) pills.push('<span class="mh-p hi">🎯 LOCK</span>');
          if (mh.mega) pills.push('<span class="mh-p on">🔥 MEGA</span>');
          const mHtml = `<div class="mh-top"><span>🏃 Movement</span><span class="mh-spd ${spdCls}">${mul.toFixed(2)}× · ${mh.spd.toFixed(1)} m/s</span></div>`
            + `<div class="mh-bar" title="Tick = 1.0× base speed · Max = 1.7× B-hop cap"><i style="width:${barPct}%"></i></div>`
            + `<div class="mh-vis">${keyPad}${compSvg}</div>`
            + `<div class="mh-tip">${mh.tip || ''}</div>`
            + (pills.length ? `<div class="mh-pills">${pills.join('')}</div>` : '');
          if (moveHudEl.__html !== mHtml) { moveHudEl.__html = mHtml; moveHudEl.innerHTML = mHtml; }
          moveHudEl.style.display = 'block';
        } else {
          moveHudEl.style.display = 'none';
        }
      }
      // Dedicated always-visible Speedrun Live Card right at the top of Live Run Details
      const srLiveEl = $('pb-sr-live');
      if (srLiveEl) {
        const isSrNow = cfg.goalMode === 'speedrun' || cfg.autoPlan === 'speedrun';
        if (isSrNow) {
          const escS = (s) => String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
          const normS = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
          const wantG = cfg.speedrunTargetGrade || 'champion';
          const gLbl = { any: '⚡ Any', bronze: '🥉 Bronze', silver: '🥈 Silver', gold: '🥇 Gold', champion: '👑 Champ' }[wantG] || '👑 Champ';
          const mapNm = state.actualRunMap || state.autoPlanTarget?.map || cfg.leagueTarget?.map || 'Current Map';
          const rawDk = String(state.actualRunDiff || state.autoPlanTarget?.diff || cfg.leagueTarget?.diff || (cfg.speedrunDiff && !/^(?:auto|current)$/i.test(cfg.speedrunDiff) ? cfg.speedrunDiff : 'normal')).toLowerCase();
          const dk = /nightmare/i.test(rawDk) ? 'nightmare' : /hard/i.test(rawDk) ? 'hard' : 'normal';
          const dkLbl = dk[0].toUpperCase() + dk.slice(1);
          let cMap = null;
          try {
            const rawC = localStorage.getItem('pbBot.leagueCache.v2') || '';
            if (rawC !== state._hudMapsRaw) { state._hudMapsRaw = rawC; state._hudMapsObj = rawC ? (JSON.parse(rawC)?.maps || {}) : {}; }
            cMap = state._hudMapsObj?.[normS(mapNm)] || null;
          } catch {}
          const bud = state.computeSpeedrunWaitBudget ? state.computeSpeedrunWaitBudget(cMap, dk, wantG) : null;
          const fmtT = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
          const tgtSec = bud?.targetSec || null;
          const waitNow = state.getSpeedrunBossWaitSec ? state.getSpeedrunBossWaitSec(inRun ? run : null) : (bud?.suggestedSec ?? 0);
          const runSecNow = inRun && run ? Math.floor(run.time || 0) : 0;
          const stgSecNow = inRun && run ? Math.floor(run.stageTime || 0) : 0;
          const bossHtml = (inRun && run)
            ? (run.stageCleared ? '<span class="srl-ok">🚪 Portal Open</span>'
              : (run.boss?.alive || run.bossSpawned) ? '<span class="srl-warn">👹 Boss Active</span>'
              : stgSecNow >= waitNow ? '<span class="srl-ok">⚡ Boss Ready!</span>'
              : `<span>⏳ Boss in <b>${Math.max(0, waitNow - stgSecNow)}s</b> (Z${run.stage || 1})</span>`)
            : `<span>⏳ Wait <b>${waitNow}s</b> (${(cfg.speedrunWaitMode ?? 'auto') === 'auto' ? 'Auto' : 'Fixed'})</span>`;
          const overTgt = !!(tgtSec && runSecNow > tgtSec);
          const paceHtml = (inRun && run && tgtSec)
            ? `<span class="${overTgt ? 'srl-warn' : 'srl-ok'}">⏱ ${fmtT(runSecNow)} / ${fmtT(tgtSec)}</span>`
            : (tgtSec ? `<span>Target &lt;${fmtT(tgtSec)}</span>` : '');
          const pct = (inRun && run && tgtSec) ? Math.min(100, Math.round((runSecNow / tgtSec) * 100)) : -1;
          const html = `<div class="srl-top"><span class="srl-map">⚡ ${escS(mapNm)} [${dkLbl}]</span><span class="srl-goal">${gLbl}${tgtSec ? ` &lt;${fmtT(tgtSec)}` : ''}</span></div>`
            + `<div class="srl-row">${bossHtml}${paceHtml}</div>`
            + (pct >= 0 ? `<div class="srl-bar${overTgt ? ' warn' : ''}"><i style="width:${pct}%"></i></div>` : '');
          if (srLiveEl.__html !== html) { srLiveEl.__html = html; srLiveEl.innerHTML = html; }
          srLiveEl.style.display = 'block';
        } else {
          srLiveEl.style.display = 'none';
        }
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
          const isStackedRun = !!(cfg.autoPlanStacked || ap?.stacked || (tgt?.totalStacked || 0) >= 2);
          const modeLbl = cfg.autoPlan
            ? (cfg.autoPlan === 'stardust' ? (cfg.autoPlanStacked ? '📚 Dust Stack' : '🔄 Dust') : cfg.autoPlan === 'tasks' ? '📋 Tasks' : cfg.autoPlan === 'build' ? '🔄 Build' : cfg.autoPlan === 'speedrun' ? '⚡ Speedrun' : (cfg.autoPlanStacked ? '📚 Stacked' : '🔄 Auto'))
            : (tgt ? ((tgt.totalStacked || 0) >= 2 ? '📚 Stacked' : cfg.goalMode === 'speedrun' ? '⚡ Speedrun' : '🎯 Tuned') : '🧭 Plan');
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

          // Context chips (Stacked badge, Partner, Map, Difficulty, Build Plan, Wanted)
          const chips = [];
          const stackCnt = ap?.stackCount || tgt?.totalStacked || (tgt?.targets?.length || 0);
          if (isStackedRun && stackCnt >= 2) {
            chips.push(`<span class="gh-chip ok">📚 ${stackCnt}× Stacked</span>`);
          }
          if (partner && !/any.*partner/i.test(partner)) {
            chips.push(`<span class="gh-chip ${partMatch ? 'ok' : (inRun && curSpK ? 'warn' : '')}">${partMatch ? '✓ ' : ''}Play: ${escH(partner)}</span>`);
          }
          if (map) chips.push(`<span class="gh-chip">🗺 ${escH(map)}${escH(mapSuffix)}</span>`);
          else if (mapMode === 'random' || mapMode === 'cycle') chips.push(`<span class="gh-chip">🗺 ${mapMode === 'random' ? 'Random Map' : 'Cycle Maps'}</span>`);
          if (diff) chips.push(`<span class="gh-chip">⚔ ${escH(diff === 'highest' ? 'Highest' : diff)}</span>`);
          if (planNm) chips.push(`<span class="gh-chip">🔧 ${escH(planNm)}</span>`);
          if (wanted) chips.push(`<span class="gh-chip">🏷 ${escH(wanted)}</span>`);
          // Live Speedrun telemetry chips (Target medal & clock, Boss summon countdown/wait, Live pace)
          const isSrLive = cfg.goalMode === 'speedrun' || cfg.autoPlan === 'speedrun';
          let srInfo = null;
          if (isSrLive) {
            const wantG = cfg.speedrunTargetGrade || 'champion';
            const gBadge = { any: '⚡ Any', bronze: '🥉 Bronze', silver: '🥈 Silver', gold: '🥇 Gold', champion: '👑 Champ' }[wantG] || '👑 Champ';
            const dkLive = String(state.actualRunDiff || diff || 'normal').toLowerCase();
            const mapKLive = normK(map);
            let cachedMap = null;
            try {
              const rawC = localStorage.getItem('pbBot.leagueCache.v2') || '';
              if (rawC !== state._hudMapsRaw) { state._hudMapsRaw = rawC; state._hudMapsObj = rawC ? (JSON.parse(rawC)?.maps || {}) : {}; }
              cachedMap = state._hudMapsObj?.[mapKLive] || null;
            } catch {}
            const bud = state.computeSpeedrunWaitBudget ? state.computeSpeedrunWaitBudget(cachedMap, dkLive, wantG) : null;
            const fmtT = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
            const tgtSec = bud?.targetSec || null;
            const waitNow = state.getSpeedrunBossWaitSec ? state.getSpeedrunBossWaitSec(inRun ? run : null) : (tgt?.speedrunWaitSec ?? 0);
            const runSecNow = inRun && run ? Math.floor(run.time || 0) : 0;
            const stgSecNow = inRun && run ? Math.floor(run.stageTime || 0) : 0;
            srInfo = { wantG, gBadge, tgtSec, waitNow, runSecNow, stgSecNow, fmtT };
            chips.push(`<span class="gh-chip ok">${gBadge}${tgtSec ? ` &lt;${fmtT(tgtSec)}` : ''}</span>`);
            if (inRun && run) {
              if (run.stageCleared) chips.push(`<span class="gh-chip ok">🚪 Portal Open</span>`);
              else if (run.boss?.alive || run.bossSpawned) chips.push(`<span class="gh-chip warn">👹 Boss Active</span>`);
              else if (stgSecNow >= waitNow) chips.push(`<span class="gh-chip ok">⚡ Boss Ready!</span>`);
              else chips.push(`<span class="gh-chip">⏳ Boss in ${Math.max(0, waitNow - stgSecNow)}s</span>`);
              if (tgtSec) {
                const over = runSecNow > tgtSec;
                const tight = !over && runSecNow > tgtSec * 0.85;
                chips.push(`<span class="gh-chip ${over ? 'warn' : (tight ? '' : 'ok')}">⏱ ${fmtT(runSecNow)} / ${fmtT(tgtSec)}</span>`);
              }
            } else {
              const modeTag = (cfg.speedrunWaitMode ?? 'auto') === 'auto' ? 'Auto' : 'Fixed';
              chips.push(`<span class="gh-chip">⏳ Wait ${waitNow}s (${modeTag})</span>`);
            }
          }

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
            if (it.kind === 'speedrun' && srInfo) {
              const bossTxt = run.stageCleared ? 'Portal open'
                : (run.boss?.alive || run.bossSpawned) ? 'Boss active'
                : (srInfo.stgSecNow >= srInfo.waitNow ? 'Boss ready' : `Boss in ${Math.max(0, srInfo.waitNow - srInfo.stgSecNow)}s`);
              if (srInfo.tgtSec) {
                const pct = Math.min(100, Math.round((srInfo.runSecNow / srInfo.tgtSec) * 100));
                const onPace = srInfo.runSecNow <= srInfo.tgtSec;
                return { txt: `Zone ${run.stage || 1} · ${bossTxt} · ${srInfo.fmtT(srInfo.runSecNow)} / ${srInfo.fmtT(srInfo.tgtSec)}`, met: onPace && !!run.stageCleared, pct };
              }
              return { txt: `Zone ${run.stage || 1} · ${bossTxt} · ${srInfo.fmtT(srInfo.runSecNow)}`, met: false, pct: -1 };
            }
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
          // Closed-loop Challenge Gold Floor & Mid-Run Auto-Pivot:
          //   1) Extract any unmet Gold threshold so Gold Reserve & Meowth Shop protect exact challenge gold until met!
          //   2) Once the focused challenge flips to met:true mid-run, auto-pivot focus/drafting/pacing to the next unmet challenge!
          if (inRun && run) {
            let needGoldFloor = 0;
            for (const it of allItems) {
              const rx = `${it.reqText || ''} ${it.name || ''}`;
              const gmM = /(\d[\d,]*)\s*(?:gold|coins?|₽)/i.exec(rx);
              if (gmM && /gold|coin|hold|have|collect/i.test(rx) && !/spend/i.test(rx)) {
                const needG = +gmM[1].replace(/,/g, '');
                if (needG > 0 && Math.floor(run.gold || 0) < needG) needGoldFloor = Math.max(needGoldFloor, needG);
              }
            }
            state.activeGoldTarget = needGoldFloor;
            if (cfg.autoPivotChallenge !== false && state.focusInRunChallenge && allItems.length > 1) {
              const focItem = allItems.find((x) => x.id === focusedId) || allItems[0];
              const focLm = focItem ? liveMetric(focItem) : null;
              if (focItem && focLm?.met && !state.autoPivotedIds?.has(focItem.id)) {
                if (!state.autoPivotedIds) state.autoPivotedIds = new Set();
                state.autoPivotedIds.add(focItem.id);
                const nextUnmet = allItems.find((x) => x.id !== focItem.id && !state.autoPivotedIds.has(x.id) && !liveMetric(x)?.met);
                if (nextUnmet) {
                  log(`🎯 Auto-pivoted mid-run: ${focItem.name} met → focusing ${nextUnmet.name}`);
                  state.focusInRunChallenge(nextUnmet, allItems);
                }
              }
            }
          } else {
            state.activeGoldTarget = 0;
          }
          const showAll = !!state.goalHudExpanded;
          const defaultVis = isStackedRun ? Math.max(3, Math.min(6, stackCnt || 3)) : 3;
          const visibleItems = showAll ? filteredItems : filteredItems.slice(0, defaultVis);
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
          const moreBtnHtml = (hiddenCount > 0 || (showAll && filteredItems.length > defaultVis))
            ? `<button type="button" class="gh-more" id="pb-gh-more">${showAll ? 'Show fewer ▴' : `Show +${hiddenCount} more applicable challenge${hiddenCount === 1 ? '' : 's'} ▾`}</button>`
            : '';

          // Live in-run relevance metrics + active criteria boost tags + quick Stay-at-Portal toggle
          const tags = [...new Set([...(tgt?.tags || snap?.tags || []), ...(tgt?.types || [])])];
          const liveChips = [];
          if (inRun && run) {
            if (cfg.goalMode === 'speedrun') {
              const sec = Math.floor(run.time || 0);
              liveChips.push(`<span class="gh-tag live">⏱ ${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')} · S${run.stage || 1}</span>`);
            }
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
            if (stayBtn) stayBtn.onclick = () => { cfg.stayAtPortal = !cfg.stayAtPortal; state.userToggledStay = true; if (cfg.preTuneSnap) cfg.preTuneSnap.stayAtPortal = cfg.stayAtPortal; save(); sync(); goalHud.__lastHtml = ''; };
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
              const urgTxt = fp.fuseActive && fp.urgency > 0 ? ` · Urgency ${Math.round(fp.urgency * 100)}% (${fmtT(fp.timeLeft)})` : '';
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
            const urgBar = (fp.fuseActive && fp.urgency > 0)
              ? `<div class="bg-bar" title="Fusion urgency: ${Math.round(fp.urgency * 100)}%"><i style="width:${Math.round(fp.urgency * 100)}%"></i></div>`
              : '';
            const timedZone = !isEndless(run) && !run.tower && !run.expedition;
            let metaHtml = '';
            if (timedZone) {
              const bossSecLeft = Math.max(0, bossStartSec(run) - (run.stageTime || 0));
              const bossTxt = run.boss?.alive
                ? '⚔ Boss Active'
                : run.stageCleared
                  ? (fp.canFuseNow && fp.fuseActive ? '🚪 Portal Open · Fuse First' : '🚪 Portal Open')
                  : (cfg.bossAt3 && !run.bossSpawned ? (bossSecLeft > 0 ? `⚔ Boss in ${fmtT(bossSecLeft)}` : '⚔ Boss Summon Ready') : `Stage ${run.stage || 1}`);
              const rightTxt = fp.fuseActive && (fp.canFuseNow || fp.needsLeveling)
                ? `⚡ Fuse ${Math.round(fp.urgency * 100)}% · ${fmtT(fp.timeLeft)}`
                : `⏱ ${fmtT(fp.timeLeft)} left`;
              metaHtml = `<div class="bg-meta"><span>${escB(bossTxt)}</span><span>${escB(rightTxt)}</span></div>`;
            }
            const missingNoWarn = (state.billSkipReason === 'missingno' && state.billSkipSig === moveSig(run) && state.billSkipStage === run.stage)
              ? `<div class="bg-warn">⚠ Current Lv8 pair only makes MissingNo.${cfg.allowMissingNoSoftlock ? ' — will fuse if softlocked at max moves' : ' — level another move'}</div>`
              : '';
            const open = cfg.buildGuideOpen !== false;
            bGuide.className = 'bguide' + (open ? '' : ' closed');
            const ttl = bld.isArchitect
              ? `🏗️ ${escB(bld.partner || sp)} · ${escB(bld.name)}${bld.score ? ` (${bld.score})` : ''}`
              : `🧭 ${escB(bld.partner || sp)} · ${escB(bld.name)}`;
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
      // Rich Planned Action Visual Card (in Live Details) + compact 1-line goal bar (shown when Live Details is hidden via F3 / 📊)
      const tgEl = $('pb-tg'), tgMini = $('pb-tg-mini');
      if (tgEl || tgMini) {
        if (inRun && state.allowed && state.target) {
          const escA = (s) => String(s || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
          const actionMeta = (raw) => {
            const t = String(raw || '').toLowerCase();
            if (/portal/.test(t)) return { ico: '🚪', col: '#b97cff', tag: state.portalCamp ? 'Camp' : 'Exit' };
            if (/boss|shrine/.test(t)) return { ico: '⚔️', col: '#ff5c5c', tag: 'Boss' };
            if (/catch|shiny|alpha|elite|treasure/.test(t)) return { ico: '🎯', col: '#4ade80', tag: 'Hunt' };
            if (/bill|fuse/.test(t)) return { ico: '🧬', col: '#38bdf8', tag: 'Fuse' };
            if (/meowth|shop/.test(t)) return { ico: '🏪', col: '#fb923c', tag: 'Shop' };
            if (/rift/.test(t)) return { ico: '🌀', col: '#a371f7', tag: 'Rift' };
            if (/flee|retreat|heal|berry/.test(t)) return { ico: '🏃', col: '#f87171', tag: 'Safe' };
            if (/altar|challenge/.test(t)) return { ico: '✨', col: '#c084fc', tag: 'Altar' };
            if (/explore/.test(t)) return { ico: '🗺️', col: '#60a5fa', tag: 'Explore' };
            if (/fight|clear|ult/.test(t)) return { ico: '💥', col: '#f59e0b', tag: 'Combat' };
            return { ico: '🧭', col: '#5aa9ff', tag: 'Goal' };
          };
          const ppA = run?.player?.pos;
          const pPos = state.primaryPos || state.curTarget;
          const pDist = ppA && pPos && Number.isFinite(pPos.x) ? `${Math.round(Math.hypot(pPos.x - ppA.x, pPos.z - ppA.z))}m` : '';
          const am = actionMeta(state.target);
          const TIER_META = [
            ['T0 Reflex', 'rgba(248,113,113,.24)', '#ffb4b4'],
            ['T1 Hunt', 'rgba(74,222,128,.24)', '#bdf5c9'],
            ['T2 Milestone', 'rgba(185,124,255,.26)', '#e9d5ff'],
            ['T3 Objective', 'rgba(90,169,255,.24)', '#cce3ff'],
            ['T4 Meanwhile', 'rgba(251,191,36,.22)', '#ffe49c'],
            ['T5 Ambient', 'rgba(148,163,184,.2)', '#cbd5e1'],
          ];
          const gTier = Number.isInteger(state.goalTier) ? Math.max(0, Math.min(5, state.goalTier)) : 3;
          const [tLbl, tBg, tFg] = TIER_META[gTier];
          let htmlA = `<div class="tg-pri"><span class="tg-ico">${am.ico}</span><span class="tg-lbl" style="background:${tBg};color:${tFg}" title="Goal Stack Tier: ${tLbl}">T${gTier}</span><span class="tg-lbl">${escA(am.tag)}</span><span class="tg-name">${escA(cn(state.target))}</span>${pDist ? `<span class="tg-dist">${pDist}</span>` : ''}</div>`;
          if (state.subTarget) {
            const sDist = ppA && state.subPos && Number.isFinite(state.subPos.x) ? `${Math.round(Math.hypot(state.subPos.x - ppA.x, state.subPos.z - ppA.z))}m` : '';
            htmlA += `<div class="tg-sec"><span>↳</span><span class="tg-lbl">2nd</span><span class="tg-name">${escA(cn(state.subTarget))}</span>${sDist ? `<span class="tg-dist">${sDist}</span>` : ''}</div>`;
          } else if (state.nextTarget) {
            const nDist = ppA && state.nextPos && Number.isFinite(state.nextPos.x) ? `${Math.round(Math.hypot(state.nextPos.x - ppA.x, state.nextPos.z - ppA.z))}m` : '';
            htmlA += `<div class="tg-sec next"><span>⏭</span><span class="tg-lbl">Next</span><span class="tg-name">${escA(cn(state.nextTarget))}</span>${nDist ? `<span class="tg-dist">${nDist}</span>` : ''}</div>`;
          } else if (cfg.secondaryGoal !== false) {
            htmlA += `<div class="tg-sec idle"><span>↳</span><span class="tg-lbl">2nd</span><span class="tg-name">None</span></div>`;
          }
          const routeA = state.stageMemory?.stage === run?.stage && state.stageMemory.route?.length >= 2 ? state.stageMemory.route : null;
          if (routeA) {
            const hops = routeA.map((wp, i) => `<span class="tg-hop${i === 0 ? ' cur' : ''}">${escA(cn(wp.label || wp.kind || 'Stop'))}</span>`).join('<span>→</span>');
            htmlA += `<div class="tg-route">${hops}</div>`;
          }
          const pills = [];
          if (state.bossBurstHeld) pills.push(`<span class="tg-pill warn">⚡ Burst Held</span>`);
          if (state.activeGoldTarget > 0) pills.push(`<span class="tg-pill">💰 Floor ${state.activeGoldTarget}g</span>`);
          if (cfg.adaptiveTempo !== false && state.runTempo?.tier && state.runTempo.tier !== 'steady') {
            pills.push(`<span class="tg-pill ${state.runTempo.tier === 'snowballing' ? 'ok' : 'warn'}">${state.runTempo.tier === 'snowballing' ? '🔥 Snowballing' : '🛡 Struggling'}</span>`);
          }
          if (pills.length) htmlA += `<div class="tg-pills">${pills.join('')}</div>`;
          if (tgEl) {
            if (tgEl.__lastHtml !== htmlA) {
              tgEl.__lastHtml = htmlA;
              tgEl.style.borderLeftColor = am.col;
              tgEl.innerHTML = htmlA;
            }
            tgEl.style.display = 'block';
          }
          if (tgMini) {
            const miniHtml = `<span>${am.ico}</span><span class="tgm-pri">${escA(cn(state.target))}</span>`
              + (state.subTarget ? `<span class="tgm-sec">↳ ${escA(cn(state.subTarget))}</span>` : '')
              + (pDist ? `<span class="tgm-dist">${pDist}</span>` : '');
            if (tgMini.__lastHtml !== miniHtml) {
              tgMini.__lastHtml = miniHtml;
              tgMini.style.borderLeftColor = am.col;
              tgMini.innerHTML = miniHtml;
            }
            tgMini.classList.add('on');
          }
        } else {
          if (tgEl) { tgEl.style.display = 'none'; tgEl.__lastHtml = ''; }
          if (tgMini) { tgMini.classList.remove('on'); tgMini.__lastHtml = ''; }
        }
      }
      if (cfg.notifGoalPermanent) updateGoalNotif();
      const fmt = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
      const left = run && !isEndless(run) && !run.tower && !run.expedition ? fmt(Math.max(0, 600 - (run.stageTime || 0))) : '-';
      const expTotal = state.exploredTotal || 25;
      const expSeen = inRun && run && state.exploredStage === run.stage ? (state.exploredSeen?.size ?? state.exploredCells?.size ?? 0) : 0;
      const expPct = inRun && run ? Math.min(100, Math.round((expSeen / expTotal) * 100)) : null;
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
      const radarBox = $('pb-radar-box');
      if (radarBox) {
        if (inRun && run && run.player?.pos) {
          const rOpen = cfg.radarOpen !== false;
          const expFull = (expPct || 0) >= 100;
          radarBox.style.display = 'block';
          radarBox.classList.toggle('closed', !rOpen);
          radarBox.classList.toggle('full', expFull);
          radarBox.title = `Visited ${expSeen} of ${expTotal} map sectors in Stage ${run.stage || 1}`;
          const rPctEl = $('pb-radar-pct');
          const tTier = cfg.adaptiveTempo !== false ? (state.runTempo?.tier || 'steady') : 'steady';
          const tBadge = tTier === 'snowballing' ? '🔥 ' : tTier === 'struggling' ? '🛡 ' : '';
          if (rPctEl) rPctEl.textContent = `${tBadge}${expPct ?? 0}% (${expSeen}/${expTotal})`;
          const rBarEl = $('pb-radar-bar');
          if (rBarEl) rBarEl.style.width = `${expPct ?? 0}%`;
          const rArr = $('pb-radar-arr');
          if (rArr) rArr.textContent = rOpen ? '▾' : '▸';
          if (rOpen) {
            const cv = $('pb-radar');
            const ctx = cv?.getContext?.('2d');
            if (ctx) {
              const W = cv.width, H = cv.height, pad = 8;
              const limR = Math.max(40, run.terrain?.walkLim || 95);
              const toX = (wx) => pad + ((wx + limR) / (2 * limR)) * (W - 2 * pad);
              const toY = (wz) => pad + ((wz + limR) / (2 * limR)) * (H - 2 * pad);
              ctx.clearRect(0, 0, W, H);
              ctx.fillStyle = '#0d121e';
              ctx.fillRect(0, 0, W, H);
              // 5x5 explored sector grid
              const expSpanR = Math.min(limR * 0.76, 115);
              const cellStep = (expSpanR / 2);
              const seenR = state.exploredStage === run.stage ? (state.exploredSeen || state.exploredCells) : null;
              for (let gx = -2; gx <= 2; gx++) {
                for (let gz = -2; gz <= 2; gz++) {
                  const cx = gx * cellStep, cz = gz * cellStep;
                  const x0 = toX(cx - cellStep * 0.5), y0 = toY(cz - cellStep * 0.5);
                  const cw = Math.max(2, toX(cx + cellStep * 0.5) - x0);
                  const ch = Math.max(2, toY(cz + cellStep * 0.5) - y0);
                  const visited = seenR?.has(`${gx},${gz}`);
                  ctx.fillStyle = visited ? 'rgba(74, 222, 128, 0.16)' : 'rgba(255, 255, 255, 0.025)';
                  ctx.fillRect(x0 + 0.5, y0 + 0.5, cw - 1, ch - 1);
                }
              }
              ctx.strokeStyle = 'rgba(255,255,255,0.12)';
              ctx.strokeRect(pad, pad, W - 2 * pad, H - 2 * pad);
              const dot = (wx, wz, col, r = 2.6, ring = false) => {
                const sx = toX(wx), sy = toY(wz);
                ctx.beginPath(); ctx.arc(sx, sy, r, 0, Math.PI * 2);
                if (ring) { ctx.strokeStyle = col; ctx.lineWidth = 1.5; ctx.stroke(); }
                else { ctx.fillStyle = col; ctx.fill(); }
              };
              // Plot map interactables
              for (const o of run.interactables?.list || []) {
                if (!o || (o.used && o.kind !== 'portal')) continue;
                if (o.kind === 'boss' || o.kind === 'shrine') dot(o.x, o.z, '#ff5c5c', 3.8);
                else if (o.kind === 'portal') dot(o.x, o.z, '#b97cff', 4.2, true);
                else if (o.kind === 'bill') dot(o.x, o.z, '#38bdf8', 3.4);
                else if (o.kind === 'freechest' || o.kind === 'chest' || o.kind === 'bonk') dot(o.x, o.z, '#fbbf24', 2.2);
                else if (o.kind === 'magnet') dot(o.x, o.z, '#f472b6', 2.8);
                else if (o.kind === 'meowth') dot(o.x, o.z, '#fb923c', 2.8);
              }
              // Plot saved ground magnets
              const pkR = run.pickups;
              if (pkR) for (let i = 0; i < pkR.n; i++) {
                if (pkR.alive[i] && PICKUP_KINDS[pkR.kind[i]] === 'magnet') dot(pkR.x[i], pkR.z[i], '#f472b6', 2.4);
              }
              // Plot active boss & catchable Pokémon
              const enR = run.enemies;
              if (run.boss?.alive && run.boss.bossIndex >= 0 && enR?.alive?.[run.boss.bossIndex]) {
                dot(enR.x[run.boss.bossIndex], enR.z[run.boss.bossIndex], '#ff4d4d', 4.8, true);
              }
              if (run.capture && run.capture.index >= 0 && enR?.alive?.[run.capture.index]) {
                dot(enR.x[run.capture.index], enR.z[run.capture.index], '#4ade80', 4.2, true);
              }
              // Plot multi-hop Stage Memory route (e.g. You -> Magnet -> Bill -> Portal) or primary + secondary paths
              const pp = run.player.pos;
              const px = toX(pp.x), py = toY(pp.z);
              const pGoal = state.primaryPos || state.curTarget;
              const route = state.stageMemory?.stage === run.stage && state.stageMemory.route?.length >= 2 ? state.stageMemory.route : null;
              if (route) {
                let lx = px, ly = py;
                route.forEach((wp, idx) => {
                  const wx = toX(wp.x), wy = toY(wp.z);
                  ctx.save();
                  ctx.strokeStyle = idx === 0 ? '#fbbf24' : 'rgba(56,189,248,0.75)';
                  ctx.lineWidth = idx === 0 ? 1.5 : 1.2;
                  if (idx === 0) ctx.setLineDash([3, 2]);
                  ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(wx, wy); ctx.stroke();
                  ctx.restore();
                  if (idx < route.length - 1) dot(wp.x, wp.z, idx === 0 ? '#fbbf24' : '#38bdf8', 3.0, true);
                  lx = wx; ly = wy;
                });
              } else if (state.subPos) {
                const sx = toX(state.subPos.x), sy = toY(state.subPos.z);
                ctx.save(); ctx.setLineDash([3, 2]); ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 1.4;
                ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(sx, sy); ctx.stroke(); ctx.restore();
                dot(state.subPos.x, state.subPos.z, '#fbbf24', 3.2, true);
                if (pGoal && Math.hypot(pGoal.x - state.subPos.x, pGoal.z - state.subPos.z) > 3) {
                  ctx.save(); ctx.strokeStyle = 'rgba(56,189,248,0.65)'; ctx.lineWidth = 1.2;
                  ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(toX(pGoal.x), toY(pGoal.z)); ctx.stroke(); ctx.restore();
                }
              } else if (pGoal) {
                ctx.save(); ctx.strokeStyle = 'rgba(56,189,248,0.8)'; ctx.lineWidth = 1.3;
                ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(toX(pGoal.x), toY(pGoal.z)); ctx.stroke(); ctx.restore();
              }
              // Draw active Manual Goal crosshair ring on radar if set
              if (state.manualGoal && Number.isFinite(state.manualGoal.x) && Number.isFinite(state.manualGoal.z)) {
                const mx = toX(state.manualGoal.x), my = toY(state.manualGoal.z);
                ctx.save(); ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1.6;
                ctx.beginPath(); ctx.arc(mx, my, 5.5, 0, Math.PI * 2); ctx.stroke();
                ctx.beginPath(); ctx.moveTo(mx - 8, my); ctx.lineTo(mx + 8, my); ctx.moveTo(mx, my - 8); ctx.lineTo(mx, my + 8); ctx.stroke();
                ctx.restore();
              }
              // Player dot on top
              dot(pp.x, pp.z, '#000', 4.2);
              dot(pp.x, pp.z, '#fff', 2.8);
            }
          }
        } else {
          radarBox.style.display = 'none';
        }
      }
      const cell = (k, v) => `<div><span>${k}</span><b>${v}</b></div>`;
      const od = state.outcomeDiag;
      const adjN = Math.max(0, Math.floor(cfg.autoAdjustStreak ?? 3));
      const streakTxt = od?.streakKind && od.count > 0
        ? `${od.streakKind === 'win' ? '🏆 Win' : '💀 Loss'} ${od.count}${adjN > 0 ? `/${adjN}` : ''}`
        : (od?.lastAction ? od.lastAction.slice(0, 22) : (adjN > 0 ? `Ready (0/${adjN})` : 'Off'));
      const diagTitle = od?.lastAction || od?.lastCause || 'Consecutive win/loss auto-adjuster';
      $('pb-stats').innerHTML =
        cell('Run Time', run ? fmt(run.time || 0) : '-') + cell('Zone Left', left) +
        cell('Map Explored', expPct != null ? `${expPct}%` : '-') +
        cell('Level', run?.player?.level ?? '-') + cell('Gold', run ? Math.floor(run.gold || 0) : '-') +
        cell('Kills', run?.stats?.kills ?? '-') + cell('Runs Done', state.runsDone) +
        `<div title="${diagTitle.replace(/"/g, '&quot;')}"><span>Diag Streak</span><b>${streakTxt}</b></div>`;
      const logEl = $('pb-log');
      const logSig = `${state.log.length}|${state.log[0] || ''}`;
      if (logEl && logEl.__sig !== logSig) {
        logEl.__sig = logSig;
        logEl.textContent = state.log.join('\n');
      }
      const logHd = $('pb-log-hd');
      if (logHd) logHd.textContent = `📜 Log (${state.log.length})`;
      const logMeta = $('pb-log-meta');
      if (logMeta) {
        const dLen = state.runDecisions?.length || 0;
        logMeta.textContent = cfg.storeDecisions !== false ? `${state.log.length} lines · ${dLen} decisions stored` : `${state.log.length} lines · decisions off`;
      }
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
      const showAn = !inRun && isMainMenuVisible();
      anEl.style.display = showAn ? 'block' : 'none';
      if (showAn && analyticsDirty) { analyticsDirty = false; renderAnalytics(); }
    }, 300);

    // ---- Clickable Keybound HUD Elements (Desktop Mode / Mouse / Touch) ----
    // Lets players click/tap ANY keybound HUD widget (Ult [R], Mega [F], Rift [C]/[X], Orbs [B], Held Level [L],
    // Interact/Catch [E], [1]-[9], [Space], [Esc], [Tab], etc.) even when PokéBonk sets pointer-events:none on the HUD.
    if (!document.getElementById('pb-hud-click-style')) {
      const hSt = document.createElement('style');
      hSt.id = 'pb-hud-click-style';
      hSt.textContent = `
        html,body,#pb-bot,#pb-league,#pb-analytics,#pb-notifs{touch-action:manipulation}
        body :not(#pb-bot):not(#pb-league):not(#pb-analytics):not(#pb-notifs) kbd,
        .hud .key,.hud .hotkey,.hud .keycap,.hud .key-badge,.hud .key-hint,.hud .bind,
        #hud .key,#hud .hotkey,#hud .keycap,#hud .key-badge,#hud .key-hint,#hud .bind,
        .fm-ring,.inc-fk,.minimap,#minimap,.hud-map,.hud-player,.player-hud,.hud-portrait,.hud-mon,[data-key],[data-code] {
          cursor: pointer !important;
        }
      `;
      (document.head || document.documentElement).appendChild(hSt);
    }
    const KEY_MAP = {
      SPACE: { key: ' ', code: 'Space', keyCode: 32 },
      SPC: { key: ' ', code: 'Space', keyCode: 32 },
      SHIFT: { key: 'Shift', code: 'ShiftLeft', keyCode: 16 },
      TAB: { key: 'Tab', code: 'Tab', keyCode: 9 },
      ESC: { key: 'Escape', code: 'Escape', keyCode: 27 },
      ESCAPE: { key: 'Escape', code: 'Escape', keyCode: 27 },
      ENTER: { key: 'Enter', code: 'Enter', keyCode: 13 },
    };
    const parseHudKeyToken = (raw, allowAnyLetter = false) => {
      const s = String(raw || '').trim().replace(/^[\[\(\<\{\s]+|[\]\)\>\}\s]+$/g, '').toUpperCase();
      if (!s) return null;
      if (KEY_MAP[s]) return KEY_MAP[s];
      if (/^KEY([A-Z])$/.test(s)) {
        const ch = s.slice(3);
        return { key: ch.toLowerCase(), code: `Key${ch}`, keyCode: ch.charCodeAt(0) };
      }
      if (/^DIGIT([0-9])$/.test(s)) {
        const d = s.slice(5);
        return { key: d, code: `Digit${d}`, keyCode: 48 + Number(d) };
      }
      if (allowAnyLetter ? /^[A-Z]$/.test(s) : /^[RFEBLCXQGMPVTIK]$/.test(s)) {
        return { key: s.toLowerCase(), code: `Key${s}`, keyCode: s.charCodeAt(0) };
      }
      if (/^[0-9]$/.test(s)) {
        return { key: s, code: `Digit${s}`, keyCode: 48 + Number(s) };
      }
      return null;
    };
    const KEYCAP_SEL = 'kbd, .key, .hotkey, .keycap, .key-badge, .key-hint, .bind, .kbd, .shortcut, .hk, [data-key], [data-code], [data-hotkey]';
    const resolveHudKeybind = (target) => {
      try {
        if (!target || typeof target !== 'object') return null;
        if (target.closest?.('#pb-bot, #pb-league, #pb-analytics, #pb-notifs')) return null;
        const tag = String(target.tagName || '').toUpperCase();
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return null;
        const inHud = !!target.closest?.('.hud, #hud, .hud-top, .hud-bot, .hud-bottom, .hud-left, .hud-right, .hud-skills, .hud-bar, .action-bar, .pz-end, .fm-ring, .inc-fk');
        const inRunNow = !!(state.run && performance.now() - (state.lastFrame || 0) < 2500);
        if (!inHud && !inRunNow) return null;

        let cur = target;
        for (let depth = 0; depth < 5 && cur && cur !== document.body && cur !== document.documentElement; depth++, cur = cur.parentElement) {
          const attrVal = cur.dataset?.code || cur.dataset?.key || cur.dataset?.hotkey || cur.dataset?.bind || cur.getAttribute?.('data-key') || cur.getAttribute?.('data-code');
          if (attrVal) {
            const p = parseHudKeyToken(attrVal, true);
            if (p) return { ...p, el: cur };
          }
          const isKeycap = cur.matches?.(KEYCAP_SEL);
          if (isKeycap) {
            const p = parseHudKeyToken(cur.textContent || '', true);
            if (p) return { ...p, el: cur };
          }
          const badge = cur.querySelector?.(KEYCAP_SEL);
          if (badge) {
            const rect = cur.getBoundingClientRect?.();
            const compact = !rect || (rect.width <= 260 && rect.height <= 180);
            if (compact) {
              const p = parseHudKeyToken(badge.textContent || '', true);
              if (p) return { ...p, el: cur };
            }
          }
          if (inHud || inRunNow) {
            const rect = cur.getBoundingClientRect?.();
            const compact = !rect || (rect.width <= 240 && rect.height <= 160);
            if (compact) {
              const cls = `${cur.id || ''} ${typeof cur.className === 'string' ? cur.className : ''}`.toLowerCase();
              if (/\b(?:hud-?ult|ult-?box|ult-?btn|ultimate)\b/.test(cls)) return { ...parseHudKeyToken('R', true), el: cur };
              if (/\b(?:hud-?(?:mega|form)|mega-?box|form-?box|fm-ring)\b/.test(cls)) return { ...parseHudKeyToken('F', true), el: cur };
              if (/\b(?:hud-?orbs?|orb-?box)\b/.test(cls)) return { ...parseHudKeyToken('B', true), el: cur };
              if (/\b(?:hud-?(?:lvl|level)|held-?(?:lvl|level))\b/.test(cls)) return { ...parseHudKeyToken('L', true), el: cur };
              if (/\b(?:hud-?(?:ball|interact|catch))\b/.test(cls)) return { ...parseHudKeyToken('E', true), el: cur };
              if (/\binc-fk\b/.test(cls)) return { ...parseHudKeyToken('X', true), el: cur };
              if (/\b(?:minimap|hud-?map|map-?wrap)\b/.test(cls)) return { ...parseHudKeyToken('M', true), el: cur };
              if (/\b(?:hud-?player|player-?hud|hud-?mon|hud-?portrait|hud-?avatar|hud-?starter|hud-?tl)\b/.test(cls)) return { ...parseHudKeyToken('ESC', true), el: cur };
              const txt = String(cur.innerText || cur.textContent || '').trim();
              if (txt.length <= 28) {
                const bracketM = /\[([A-Za-z0-9]+)\]/.exec(txt);
                if (bracketM) {
                  const bp = parseHudKeyToken(bracketM[1], true);
                  if (bp) return { ...bp, el: cur };
                }
                const lines = txt.split(/\s*\n\s*|\s+/).filter(Boolean);
                const firstTok = parseHudKeyToken(lines[0], false);
                const isBareDigit = /^[0-9]$/.test(lines[0] || '');
                if (firstTok && !isBareDigit && (lines.length === 1 || /ult|mega|form|orb|lvl|level|catch|ball|use|interact|focus|dash|jump|pause|menu|map|stat|skill|rift|incense/i.test(txt))) {
                  return { ...firstTok, el: cur };
                }
              }
            }
          }
        }
        return null;
      } catch { return null; }
    };
    state.resolveHudKeybind = resolveHudKeybind;

    // Coordinate-based hit-tester: works even when PokéBonk puts pointer-events:none on the entire HUD overlay!
    const resolveHudKeybindAtPoint = (x, y) => {
      try {
        if (!Number.isFinite(x) || !Number.isFinite(y)) return null;
        const inRunNow = !!(state.run && performance.now() - (state.lastFrame || 0) < 2500);
        const hudVisible = !!document.querySelector?.('.hud, #hud, .hud-top, .minimap, .fm-ring, .bossbar, kbd');
        if (!inRunNow && !hudVisible) return null;
        const pad = 10;
        const hits = (r, p = pad) => r && r.width > 0 && r.height > 0 && x >= r.left - p && x <= r.right + p && y >= r.top - p && y <= r.bottom + p;

        // 1) Scan all visible keycap badges (<kbd>, .key, .hotkey, etc.) and their compact parent HUD boxes
        const caps = document.querySelectorAll?.(KEYCAP_SEL) || [];
        let best = null;
        for (const cap of caps) {
          if (!cap || cap.closest?.('#pb-bot, #pb-league, #pb-analytics, #pb-notifs, .modal')) continue;
          const attrV = cap.dataset?.code || cap.dataset?.key || cap.dataset?.hotkey || cap.getAttribute?.('data-key') || cap.getAttribute?.('data-code');
          const parsed = parseHudKeyToken(attrV || cap.textContent || '', true);
          if (!parsed) continue;
          const cr = cap.getBoundingClientRect?.();
          if (!cr || cr.width <= 0 || cr.height <= 0) continue;
          // Prefer clicking either the badge itself OR its immediate compact HUD container (e.g. Ult icon + <kbd>R</kbd>)
          let box = cap, boxR = cr;
          const par = cap.parentElement;
          if (par && par !== document.body && !par.closest?.('#pb-bot, #pb-league, #pb-analytics, #pb-notifs, .modal')) {
            const pr = par.getBoundingClientRect?.();
            if (pr && pr.width > 0 && pr.height > 0 && pr.width <= 180 && pr.height <= 140) {
              // Ensure parent doesn't contain multiple different keycaps (so we pick the exact button!)
              const sibCaps = par.querySelectorAll?.(KEYCAP_SEL)?.length || 0;
              if (sibCaps <= 1) { box = par; boxR = pr; }
            }
          }
          if (hits(cr, 12) || hits(boxR, 6)) {
            const area = boxR.width * boxR.height;
            if (!best || area < best.area) best = { ...parsed, el: box, area };
          }
        }
        if (best) return best;

        // 2) Fallback: check known semantic HUD rings/boxes without <kbd> (e.g. .fm-ring Mega, .minimap, top-left Pokémon HUD -> Esc)
        const semMap = [
          ['.fm-ring, .hud-mega, .hud-form, .mega-box', 'F'],
          ['.hud-ult, .ult-box, .ult-btn', 'R'],
          ['.hud-orb, .hud-orbs, .orb-box', 'B'],
          ['.hud-lvl, .hud-level, .held-lvl', 'L'],
          ['.minimap, #minimap, .hud-map, .map-wrap', 'M'],
          ['.hud-player, .player-hud, .hud-mon, .hud-portrait, .hud-avatar, .hud-starter, .hud-tl', 'ESC'],
        ];
        for (const [sel, k] of semMap) {
          const nodes = document.querySelectorAll?.(sel) || [];
          for (const nd of nodes) {
            if (!nd || nd.closest?.('#pb-bot, #pb-league, #pb-analytics, #pb-notifs, .modal')) continue;
            const nr = nd.getBoundingClientRect?.();
            if (hits(nr, 8)) return { ...parseHudKeyToken(k, true), el: nd };
          }
        }
        // 3) Top-left selected Pokémon HUD portrait/bar during active run (no modal open) -> normal game pause (Escape)
        if (inRunNow && x <= 380 && y <= 170 && !document.querySelector?.('.modal')) {
          const tlNodes = document.querySelectorAll?.('.hud img, #hud img, .hud-top img, .hud-left img, .hud > div, #hud > div, .hud-top > div') || [];
          let tlBest = null;
          for (const nd of tlNodes) {
            if (!nd || nd.closest?.('#pb-bot, #pb-league, #pb-analytics, #pb-notifs, .modal, .minimap')) continue;
            const nr = nd.getBoundingClientRect?.();
            if (!nr || nr.width < 24 || nr.height < 24 || nr.width > 380 || nr.height > 160) continue;
            if (nr.left <= 160 && nr.top <= 120 && hits(nr, 8)) {
              const area = nr.width * nr.height;
              if (!tlBest || area < tlBest.area) tlBest = { ...parseHudKeyToken('ESC', true), el: nd, area };
            }
          }
          if (tlBest) return tlBest;
        }
        return null;
      } catch { return null; }
    };
    state.resolveHudKeybindAtPoint = resolveHudKeybindAtPoint;

    const triggerHudKey = (info) => {
      if (!info?.code) return false;
      const nowT = performance.now();
      const isToggleKey = info.code === 'Escape' || info.code === 'KeyM';
      const debounceMs = isToggleKey ? 280 : 160;
      if (state.__lastHudKeyCode === info.code && nowT - (state.__lastHudKeyAt || 0) < debounceMs) return false;
      state.__lastHudKeyCode = info.code;
      state.__lastHudKeyAt = nowT;
      if (isToggleKey) {
        // Toggle hotkeys (Escape = Pause/Unpause, KeyM = Map Open/Close): dispatch ONCE on window
        // (never double-fire via tapKey + input.pressed + window!)
        if (info.code === 'Escape') state.userPausedAt = nowT;
        try {
          const mk = (type) => {
            const ev = new KeyboardEvent(type, { key: info.key, code: info.code, bubbles: true, cancelable: true, composed: true });
            try { Object.defineProperty(ev, 'keyCode', { get: () => info.keyCode }); Object.defineProperty(ev, 'which', { get: () => info.keyCode }); } catch {}
            return ev;
          };
          window.dispatchEvent(mk('keydown'));
          setTimeout(() => { try { window.dispatchEvent(mk('keyup')); } catch {} }, 85);
        } catch {}
      } else {
        // 1) Queue into next game frame's input.pressed/keys (guaranteed delivery inside frame())
        if (!Array.isArray(state.queuedHudKeys)) state.queuedHudKeys = [];
        state.queuedHudKeys.push(info.code);
        // 2) Dispatch a SINGLE bubbling keydown/keyup via tapKey (bubbles from #game/canvas up to window — no duplicate window dispatch!)
        tapKey(state.lastInput, info.key, info.code, info.keyCode);
      }
      // 3) Subtle visual tap feedback on the clicked HUD element
      try {
        const elT = info.el;
        if (elT?.style) {
          const prevTf = elT.style.transform || '';
          elT.style.transform = prevTf ? `${prevTf} scale(0.92)` : 'scale(0.92)';
          setTimeout(() => { try { elT.style.transform = prevTf; } catch {} }, 100);
        }
      } catch {}
      return true;
    };
    state.triggerHudKey = triggerHudKey;

    const handleHudActivation = (ev) => {
      if (!ev || (ev.pointerType === 'mouse' && ev.button > 0)) return;
      const t = ev.target;
      if (t?.closest?.('#pb-bot, #pb-league, #pb-analytics, #pb-notifs, #pb-compass, .bigmap, .bm-modal')) return;

      // 0) Clicking/tapping a marker or coordinate on PokéBonk's EXPANDED Map (all platforms: Desktop, Mobile & Userscript)
      const inRunNow = !!(state.run && performance.now() - (state.lastFrame || 0) < 3500);
      if (cfg.mapClickGoal !== false && inRunNow && ev.type === 'pointerdown') {
        const markerEl = t?.closest?.('.map-marker, .mm-pin, .map-pin, .marker, .pin, .mm-dot, .map-legend-item, [data-marker], [data-x][data-z]');
        if (markerEl && !markerEl.closest?.('#pb-bot, #pb-league, #pb-analytics, #pb-notifs')) {
          // Ignore semitransparent / finished / disabled map markers (e.g. completed NPCs like Rhydon)
          const mCls = `${markerEl.className || ''}`.toLowerCase();
          const mOp = (() => { try { const cs = getComputedStyle?.(markerEl)?.opacity; return parseFloat(cs || markerEl.style?.opacity || '1'); } catch { return parseFloat(markerEl.style?.opacity || '1'); } })();
          const isDimDone = /\b(?:done|used|dim|dimmed|faded|disabled|locked|spent|completed|cleared|inactive)\b/.test(mCls) || (Number.isFinite(mOp) && mOp < 0.85);
          if (isDimDone) return;
          const dxA = Number(markerEl.dataset?.x), dzA = Number(markerEl.dataset?.z);
          let setOk = null;
          if (Number.isFinite(dxA) && Number.isFinite(dzA)) setOk = state.setManualGoalFromWorld?.(dxA, dzA, 18);
          else {
            const hint = `${markerEl.dataset?.marker || ''} ${markerEl.dataset?.kind || ''} ${markerEl.title || ''} ${markerEl.getAttribute?.('aria-label') || ''} ${markerEl.textContent || ''}`;
            setOk = state.setManualGoalByHint?.(hint);
          }
          if (setOk) {
            try { ev.stopPropagation(); } catch {}
            return;
          }
        }
        const bigMapEl = t?.closest?.('.big-map, .full-map, .world-map, .map-modal, .map-overlay, .minimap');
        if (bigMapEl) {
          const br = bigMapEl.getBoundingClientRect?.();
          if (br && br.width > 160 && br.height > 160) {
            const limR = Math.max(40, state.run?.terrain?.walkLim || 95);
            const wx = ((ev.clientX - br.left) / br.width) * (2 * limR) - limR;
            const wz = ((ev.clientY - br.top) / br.height) * (2 * limR) - limR;
            if (state.setManualGoalFromWorld?.(wx, wz, 20)) {
              try { ev.stopPropagation(); } catch {}
              // Close the expanded map cleanly so the bot runs straight to the clicked goal
              triggerHudKey({ key: 'm', code: 'KeyM', keyCode: 77 });
              return;
            }
          }
        }
      }

      // Avoid double-triggering native menu buttons outside a run
      const isNativeBtn = !!t?.closest?.('button, a');
      const isDirectKeycap = !!t?.closest?.(KEYCAP_SEL);
      if (isNativeBtn && !isDirectKeycap) return;
      const info = resolveHudKeybind(t) || resolveHudKeybindAtPoint(ev.clientX, ev.clientY);
      if (info) {
        triggerHudKey(info);
        if (ev.type === 'pointerdown') {
          try { ev.stopPropagation(); } catch {}
        }
      }
    };
    state.onHudPointerDown = handleHudActivation;
    state.onHudClick = handleHudActivation;
    addEventListener('pointerdown', state.onHudPointerDown, true);
    addEventListener('click', state.onHudClick, true);

    // ==================== In-Run Google-Maps Compass + Click-Drag Camera Tilt/Orbit + In-Game Zoom ====================
    if (!document.getElementById('pb-compass-style')) {
      const cSt = document.createElement('style');
      cSt.id = 'pb-compass-style';
      cSt.textContent = `
        #pb-compass{position:fixed;right:14px;bottom:14px;z-index:2147483644;width:46px;height:46px;border-radius:999px;
          display:none;align-items:center;justify-content:center;cursor:pointer;user-select:none;touch-action:none;
          background:var(--w97,rgba(18,22,34,.9));color:var(--ink,#eef3ff);
          border:2px solid var(--line,rgba(255,255,255,.18));
          box-shadow:var(--shadow-sm,0 6px 18px rgba(0,0,0,.45));transition:transform .12s,border-color .15s,box-shadow .15s}
        #pb-compass:hover{transform:scale(1.06)}
        #pb-compass:active{transform:scale(.95)}
        #pb-compass.follow{border-color:var(--pb-acc-hi,#ffd23a);box-shadow:0 0 0 2px var(--pb-acc-bg,rgba(242,183,5,.3)),0 6px 18px rgba(0,0,0,.45)}
        #pb-compass .pbc-dial{position:relative;width:32px;height:32px;display:flex;align-items:center;justify-content:center;will-change:transform}
        #pb-compass .pbc-n{position:absolute;top:-2px;left:50%;transform:translateX(-50%);font:900 8px/1 system-ui,sans-serif;color:#ff5a5f;text-shadow:0 1px 2px rgba(0,0,0,.6)}
        #pb-compass svg{width:26px;height:26px;display:block}
        #pb-compass .pbc-dot{position:absolute;right:-2px;bottom:-2px;width:15px;height:15px;border-radius:999px;
          display:flex;align-items:center;justify-content:center;font-size:9px;
          background:var(--paper-2,#151a28);border:1.5px solid var(--line,rgba(255,255,255,.25))}
        #pb-compass.follow .pbc-dot{background:var(--pb-acc,#f2b705);border-color:#fff;color:#1b1200}
      `;
      document.documentElement.appendChild(cSt);
    }
    let compassEl = document.getElementById('pb-compass');
    if (!compassEl) {
      compassEl = document.createElement('button');
      compassEl.id = 'pb-compass';
      compassEl.type = 'button';
      compassEl.innerHTML =
        `<span class="pbc-dial"><span class="pbc-n">N</span>` +
          `<svg viewBox="0 0 24 24" aria-hidden="true">` +
            `<polygon points="12,3 15.2,12 12,10.6 8.8,12" fill="#ff5a5f"/>` +
            `<polygon points="12,21 15.2,12 12,13.4 8.8,12" fill="#cfd8ea"/>` +
            `<circle cx="12" cy="12" r="1.8" fill="#ffffff"/>` +
          `</svg>` +
        `</span>` +
        `<span class="pbc-dot" title="Camera mode">🔒</span>`;
      document.documentElement.appendChild(compassEl);
    }
    const compassDial = compassEl.querySelector('.pbc-dial');
    const compassDot = compassEl.querySelector('.pbc-dot');
    const updateCompassUi = () => {
      if (!compassEl || !compassEl.isConnected) return;
      const inRunC = !!(state.run && state.run.state === 'play' && performance.now() - (state.lastFrame || 0) < 3500);
      compassEl.style.display = inRunC ? 'flex' : 'none';
      if (!inRunC) return;
      const follow = !!cfg.camFollowWalk;
      compassEl.classList.toggle('follow', follow);
      compassEl.title = follow
        ? 'Compass: Following walking direction (click to lock/free camera)'
        : 'Compass: Free/locked camera (click to follow walking direction)';
      if (compassDot) compassDot.textContent = follow ? '🧭' : '🔒';
      const yawNow = Number.isFinite(state.run?.camYaw) ? state.run.camYaw : 0;
      if (compassDial) compassDial.style.transform = `rotate(${yawNow.toFixed(3)}rad)`;
    };
    state.updateCompassUi = updateCompassUi;
    compassEl.addEventListener('click', (ev) => {
      try { ev.stopPropagation(); } catch {}
      cfg.camFollowWalk = !cfg.camFollowWalk;
      save();
      sync();
      updateCompassUi();
    });
    every(updateCompassUi, 120);

    // Click-and-drag camera orbit & tilt (camYaw + camPitch) + 2-finger pinch zoom & mouse wheel zoom (camDist)
    const camPointers = new Map();
    let camPinchPrev = 0;
    const isCamSurface = (t) => {
      if (!t || typeof t !== 'object') return false;
      if (t.closest?.('#pb-bot, #pb-league, #pb-analytics, #pb-notifs, #pb-compass, .modal, .bigmap, .bm-modal, button, a, input, select, textarea, .minimap')) return false;
      return true;
    };
    const applyCamZoom = (delta) => {
      const r = state.run;
      if (!r || r.state !== 'play' || performance.now() - (state.lastFrame || 0) >= 3500) return false;
      const cur = Number.isFinite(r.camDist) ? r.camDist : 9;
      const next = Math.max(4, Math.min(26, cur + delta));
      r.camDist = next;
      if (r.meta?.profile?.settings) r.meta.profile.settings.camDist = Math.round(next * 10) / 10;
      return true;
    };
    state.applyCamZoom = applyCamZoom;

    const onCamPointerDown = (e) => {
      if (!e || (e.pointerType === 'mouse' && e.button !== 0)) return;
      const r = state.run;
      if (!r || r.state !== 'play' || performance.now() - (state.lastFrame || 0) >= 3500) return;
      if (document.querySelector?.('.modal, .bigmap, .bm-modal')) return;
      if (!isCamSurface(e.target)) return;
      // Don't hijack HUD keybind taps
      if (resolveHudKeybind(e.target) || resolveHudKeybindAtPoint(e.clientX, e.clientY)) return;

      const pid = e.pointerId ?? 0;
      camPointers.set(pid, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: false });
      if (camPointers.size === 2) {
        const [a, b] = [...camPointers.values()];
        camPinchPrev = Math.hypot(a.x - b.x, a.y - b.y);
      }
      if (camPointers.size > 1) return; // Already listening globally for active drag/pinch

      const mv = (ev) => {
        const id = ev.pointerId ?? 0;
        const rec = camPointers.get(id);
        if (!rec) return;
        if (ev.pointerType === 'mouse' && !(ev.buttons & 1)) { end(ev); return; }
        const dx = ev.clientX - rec.x;
        const dy = ev.clientY - rec.y;
        rec.x = ev.clientX; rec.y = ev.clientY;
        if (camPointers.size >= 2) {
          const [p1, p2] = [...camPointers.values()];
          const dist = Math.hypot(p1.x - p2.x, p1.y - p2.y);
          if (camPinchPrev > 0 && Math.abs(dist - camPinchPrev) > 2) {
            applyCamZoom(-(dist - camPinchPrev) * 0.045);
          }
          camPinchPrev = dist;
          state.camDragging = true;
          return;
        }
        if (!rec.moved && Math.hypot(ev.clientX - rec.sx, ev.clientY - rec.sy) < 5) return;
        rec.moved = true;
        state.camDragging = true;
        const runNow = state.run;
        if (!runNow || runNow.state !== 'play') return;
        const sens = Number(runNow.meta?.profile?.settings?.sensitivity) || 1;
        const invY = runNow.meta?.profile?.settings?.invertY ? -1 : 1;
        runNow.camYaw = (Number.isFinite(runNow.camYaw) ? runNow.camYaw : 0) - dx * 0.0055 * sens;
        const curPitch = Number.isFinite(runNow.camPitch) ? runNow.camPitch : 0.45;
        runNow.camPitch = Math.max(-0.25, Math.min(1.25, curPitch + dy * 0.0045 * sens * invY));
        // Manually rotating camera horizontally unlocks Google-Maps follow mode (just like Google Maps!)
        if (cfg.camFollowWalk && Math.abs(dx) > 3) {
          cfg.camFollowWalk = false;
          save();
          sync();
        }
        updateCompassUi();
      };
      const end = (ev) => {
        if (ev && ev.type !== 'blur') camPointers.delete(ev.pointerId ?? 0);
        else camPointers.clear();
        if (camPointers.size < 2) camPinchPrev = 0;
        if (camPointers.size === 0) {
          state.camDragging = false;
          removeEventListener('pointermove', mv, true);
          removeEventListener('pointerup', end, true);
          removeEventListener('pointercancel', end, true);
          removeEventListener('blur', end);
        }
      };
      addEventListener('pointermove', mv, true);
      addEventListener('pointerup', end, true);
      addEventListener('pointercancel', end, true);
      addEventListener('blur', end);
    };
    const onCamWheel = (e) => {
      if (!e || !e.deltaY) return;
      if (document.querySelector?.('.modal, .bigmap, .bm-modal')) return;
      if (!isCamSurface(e.target)) return;
      if (applyCamZoom(Math.sign(e.deltaY) * 1.2)) {
        try { e.preventDefault(); } catch {}
      }
    };
    state.onCamPointerDown = onCamPointerDown;
    state.onCamWheel = onCamWheel;
    addEventListener('pointerdown', state.onCamPointerDown, false);
    addEventListener('wheel', state.onCamWheel, { passive: false });
  }

