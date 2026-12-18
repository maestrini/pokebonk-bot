  function initLeaguePlanner(syncBot) {
    if (document.getElementById('pb-league')) return null;
    const el = document.createElement('div');
    el.id = 'pb-league';
    el.innerHTML = `
      <style>
        #pb-league{position:fixed;top:12px;left:12px;z-index:2147483646;width:340px;max-height:calc(100vh - 24px);overflow:hidden;display:flex;flex-direction:column;
          background:rgba(15,18,28,.95);color:#e8eaf2;font:12px/1.4 system-ui,"Segoe UI",sans-serif;border-radius:10px;
          box-shadow:0 8px 28px rgba(0,0,0,.55);border:1px solid rgba(110,168,255,.26);user-select:none;box-sizing:border-box}
        #pb-league *{box-sizing:border-box}
        #pb-league button{width:auto;min-width:0;max-width:none;height:auto;margin:0;line-height:1.25;white-space:nowrap;font-family:inherit;display:inline-flex;align-items:center;justify-content:center}
        #pb-league .lhd{display:flex;align-items:center;gap:6px;padding:8px 10px;cursor:move;touch-action:none;background:rgba(66,120,255,.15);border-bottom:1px solid rgba(255,255,255,.07)}
        #pb-league .lhd b{flex:1;font-size:12.5px;color:#dce8ff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
        #pb-league .lhd .lbadge{flex:0 0 auto;font-size:10.5px;padding:1px 6px;border-radius:10px;background:rgba(47,158,90,.28);color:#b9f6cd;border:1px solid rgba(47,158,90,.45);white-space:nowrap}
        #pb-league .lhd button{flex:0 0 auto;background:none;border:0;color:#c9d6f5;font-size:13px;cursor:pointer;padding:0 4px}
        #pb-league.closed{opacity:.5;transition:opacity .15s}
        #pb-league.closed:hover{opacity:.92}
        #pb-league.closed .lbody{display:none}
        #pb-league .lbody{padding:8px 10px;display:flex;flex-direction:column;gap:7px;overflow-y:auto;overflow-x:hidden;max-height:calc(100vh - 76px)}
        #pb-league #pbl-tgt:empty,#pb-league #pbl-note:empty{display:none}
        #pb-league .lbar{display:flex;flex-wrap:wrap;gap:4px;align-items:center}
        #pb-league .lbtn{padding:4px 8px;border-radius:6px;border:1px solid #445070;background:#252c40;color:#dce8ff;font-size:11px;cursor:pointer;flex:1 1 auto}
        #pb-league .lbtn:hover{background:#313b56;border-color:#6d84bd}
        #pb-league .lbtn.pri{background:#1d5e36;border-color:#2f9e5a;color:#eafff0;font-weight:600}
        #pb-league .lbtn.pri:hover{background:#257444}
        #pb-league .lbtn.act{background:#29497a;border-color:#6ea8ff;color:#e8f2ff;font-weight:600}
        #pb-league .lbtn.run{background:#5a3796;border-color:#9b72f2;color:#f3ebff;font-weight:600}
        #pb-league .lbtn.run:hover{background:#6d45b3}
        #pb-league .lbtn.stop{background:#8c2828;border-color:#e05252;color:#ffe6e6;font-weight:600}
        #pb-league .lbtn.stop:hover{background:#a83232}
        #pb-league .lbtn.sm{flex:0 1 auto;width:auto;max-width:100%;padding:2px 7px;font-size:10.5px;border-radius:5px;overflow:hidden;text-overflow:ellipsis}
        #pb-league .lbtn.icon{padding:2px 6px;min-width:24px;font-size:11px;line-height:1.2}
        #pb-league .lbtn.run.stk-on{background:#7c3aed;border-color:#c4b5fd;color:#fff;box-shadow:0 0 8px rgba(167,139,250,.45)}
        #pb-league .lacts{display:flex;flex-wrap:wrap;gap:4px;align-items:center;justify-content:flex-end;flex:0 1 auto;min-width:0;max-width:100%}
        #pb-league .ltabs{display:flex;flex-wrap:wrap;justify-content:space-between;gap:2px;background:rgba(255,255,255,.04);padding:3px;border-radius:7px}
        #pb-league .ltab{flex:0 0 auto;padding:4px 6px;border-radius:5px;border:0;background:transparent;color:#9aa5c4;font-size:10.5px;font-weight:600;cursor:pointer;white-space:nowrap}
        #pb-league .ltab.on{background:#2c3652;color:#fff;box-shadow:0 1px 4px rgba(0,0,0,.35)}
        #pb-league .lpills{display:flex;flex-wrap:wrap;gap:4px}
        #pb-league .lpill{padding:2px 7px;border-radius:12px;border:1px solid #3c4663;background:#202638;color:#b2bddb;font-size:10.5px;cursor:pointer}
        #pb-league .lpill.on{background:#29497a;border-color:#6ea8ff;color:#fff;font-weight:600}
        #pb-league .lpill .px{margin-left:4px;opacity:.7;font-weight:700}
        #pb-league .lrow{display:flex;align-items:center;gap:5px}
        #pb-league .lrow span{color:#9aa5c4;font-size:11px;flex:0 0 auto}
        #pb-league select,#pb-league .lsearch{flex:1;min-width:0;width:100%;background:#22283a;color:#e8eaf2;border:1px solid #424d6b;border-radius:5px;padding:3px 6px;font:11.5px system-ui;margin:0}
        #pb-league .lsearch::placeholder{color:#7682a4}
        #pb-league .lstats{display:grid;grid-template-columns:repeat(4,1fr);gap:4px;text-align:center}
        #pb-league .lstat{background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.07);border-radius:6px;padding:3px 2px}
        #pb-league .lstat b{display:block;font-size:12.5px;color:#fff}
        #pb-league .lstat span{font-size:9.5px;color:#8f9bb8}
        #pb-league .ltgt{background:rgba(47,158,90,.16);border:1px solid rgba(47,158,90,.42);border-radius:6px;padding:5px 7px;display:flex;align-items:center;gap:6px;font-size:11px}
        #pb-league .ltgt div{flex:1;min-width:0;overflow:hidden}
        #pb-league .ltgt b{color:#c9f7d8}
        #pb-league .llist{display:flex;flex-direction:column;gap:5px}
        #pb-league .lcard{background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.08);border-radius:7px;padding:6px 8px;display:flex;flex-direction:column;gap:3px}
        #pb-league .lcard.hi{border-color:rgba(110,168,255,.42);background:rgba(66,120,255,.1)}
        #pb-league .lcard.tuned{border-color:rgba(63,215,105,.55);background:rgba(47,158,90,.12)}
        #pb-league .lcard-top{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:4px 6px}
        #pb-league .lcard-top b{flex:1 1 110px;min-width:0;font-size:12px;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
        #pb-league .lstep{display:flex;gap:6px;align-items:flex-start;padding:5px 7px;border-radius:6px;background:rgba(255,255,255,.035);border-left:3px solid #445070}
        #pb-league .lstep.now{border-left-color:#3fd769;background:rgba(47,158,90,.09)}
        #pb-league .lstep.done{border-left-color:#6ea8ff;opacity:.75}
        #pb-league .lstep-n{flex:0 0 auto;font-size:10px;font-weight:700;padding:1px 5px;border-radius:4px;background:rgba(255,255,255,.09);color:#dce8ff;margin-top:1px}
        #pb-league .lstep-b{flex:1;min-width:0}
        #pb-league .lstep-b b{display:block;font-size:11.5px;color:#fff}
        #pb-league .lprog{height:4px;border-radius:3px;background:rgba(255,255,255,.08);overflow:hidden;margin-top:2px}
        #pb-league .lprog i{display:block;height:100%;background:linear-gradient(90deg,#2f9e5a,#6ea8ff)}
        #pb-league .lprog-row{display:flex;align-items:center;gap:6px;margin-top:3px}
        #pb-league .lprog-row .lprog{flex:1;margin-top:0}
        #pb-league .lprog-txt{flex:0 0 auto;font-size:9.5px;line-height:1;color:#9eb0d0;font-variant-numeric:tabular-nums;white-space:nowrap}
        #pb-league .ltags{display:flex;flex-wrap:wrap;gap:3px}
        #pb-league .ltag{font-size:9.5px;padding:1px 5px;border-radius:4px;background:rgba(255,255,255,.08);color:#c2cbe6}
        #pb-league .ltag.ok{background:rgba(47,158,90,.24);color:#b9f6cd}
        #pb-league .ltag.warn{background:rgba(245,166,35,.22);color:#ffd98e}
        #pb-league .ltag.blk{background:rgba(214,69,69,.24);color:#ffb3b3}
        #pb-league .ltag.dust{background:rgba(192,132,252,.22);color:#e9d5ff;border:1px solid rgba(192,132,252,.35);font-weight:600}
        #pb-league .lsub{font-size:11px;color:#a9b3cf;line-height:1.35;white-space:normal;overflow-wrap:anywhere;word-break:break-word}
        #pb-league .lhint{font-size:10.5px;color:#8b96b5;background:rgba(255,255,255,.03);border:1px dashed rgba(255,255,255,.12);border-radius:6px;padding:5px 7px}
        #pb-league .bmon-strip{display:flex;flex-wrap:wrap;gap:4px}
        #pb-league .bmon-chip{padding:2px 7px;border-radius:12px;border:1px solid #3c4663;background:#202638;color:#c2cbe6;font-size:10.5px;cursor:pointer;gap:4px}
        #pb-league .bmon-chip img{width:14px;height:14px;object-fit:contain;border-radius:2px;flex:0 0 auto}
        #pb-league .bmon-chip.on{background:#29497a;border-color:#6ea8ff;color:#fff;font-weight:600}
        #pb-league .bsheet{background:rgba(66,120,255,.08);border:1px solid rgba(110,168,255,.38);border-radius:8px;padding:7px 8px;display:flex;flex-direction:column;gap:5px}
        #pb-league .bsheet-hd{display:flex;align-items:center;gap:7px}
        #pb-league .bsheet-ico{width:28px;height:28px;border-radius:6px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.12);object-fit:contain;flex:0 0 auto;padding:2px}
        #pb-league .bsheet-ttl{flex:1;min-width:0}
        #pb-league .bsheet-ttl b{display:block;font-size:12.5px;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
        #pb-league .bsheet-ttl span{display:block;font-size:10.5px;color:#9eb0d8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
        #pb-league .bsec{font-size:9.5px;font-weight:700;letter-spacing:.4px;text-transform:uppercase;color:#8fa6d4;margin-top:3px;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:4px 6px}
        #pb-league .bgrid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:4px}
        #pb-league .btile{display:flex;align-items:center;gap:5px;padding:4px 6px;border-radius:5px;background:rgba(255,255,255,.045);border:1px solid rgba(255,255,255,.08);border-left:3px solid #445070;min-width:0}
        #pb-league .btile.ok{border-left-color:#3fd769}
        #pb-league .btile.dust{border-left-color:#c084fc;background:rgba(192,132,252,.08)}
        #pb-league .btile.warn{border-left-color:#f5a623;background:rgba(245,166,35,.07)}
        #pb-league .btile img{width:16px;height:16px;object-fit:contain;flex:0 0 auto;border-radius:2px}
        #pb-league .btile .bnm{flex:1;min-width:0;font-size:10.5px;color:#e8eefc;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
        #pb-league .btile .bst{flex:0 0 auto;font-size:9.5px;font-weight:600;color:#9aa5c4}
        #pb-league .btile.ok .bst{color:#86efac}
        #pb-league .btile.dust .bst{color:#e9d5ff}
        #pb-league .btile.warn .bst{color:#ffd98e}
        #pb-league .bscroll{max-height:270px;overflow-y:auto;display:flex;flex-direction:column;gap:4px;padding-right:2px}
        #pb-league .bwarn{background:rgba(214,69,69,.14);border:1px solid rgba(214,69,69,.42);border-radius:6px;padding:4px 6px;font-size:10px;color:#ffc4c4;line-height:1.35;max-height:96px;overflow-y:auto}
        #pb-league .bact-bar{display:flex;flex-wrap:wrap;gap:4px}
        #pb-league .bact-pill{background:rgba(214,69,69,.18);border:1px solid rgba(255,150,150,.45);color:#ffd6d6;border-radius:10px;padding:2px 7px;font-size:10px;cursor:pointer;display:inline-flex;align-items:center;gap:3px}
        #pb-league .bact-pill:hover{background:rgba(214,69,69,.32)}
        #pb-league .bact-pill.lab{background:rgba(155,114,242,.18);border-color:rgba(180,145,255,.45);color:#e9d5ff}
        #pb-league .bact-pill.lab:hover{background:rgba(155,114,242,.32)}
        #pb-league .lgoal-hd{background:linear-gradient(135deg,rgba(47,129,247,.16),rgba(139,92,246,.14));border:1px solid rgba(110,160,255,.35);border-radius:8px;padding:7px 8px;display:flex;flex-direction:column;gap:4px}
        #pb-league .lgoal-top{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:4px 6px}
        #pb-league .lgoal-top b{flex:1 1 110px;min-width:0;font-size:11.5px;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
        #pb-league .lchoices{display:flex;flex-direction:column;gap:5px}
        #pb-league .lchoice{background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.09);border-radius:7px;padding:6px 8px;display:flex;flex-direction:column;gap:3px}
        #pb-league .lchoice.top1{background:linear-gradient(135deg,rgba(47,129,247,.15),rgba(46,160,67,.12));border-color:rgba(92,166,255,.55)}
        #pb-league .lchoice.tuned{border-color:rgba(46,160,67,.75);background:rgba(46,160,67,.15)}
        #pb-league .lchoice-hd{display:flex;align-items:center;gap:6px}
        #pb-league .lrank{flex:0 0 auto;font-size:9.5px;font-weight:700;padding:1px 5px;border-radius:8px;background:rgba(255,255,255,.1);color:#d7e2ff}
        #pb-league .lchoice.top1 .lrank{background:linear-gradient(90deg,#f59e0b,#eab308);color:#141720}
        #pb-league .lchoice-hd b{flex:1;min-width:0;font-size:11px;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
        #pb-league .ltl{position:relative;display:flex;flex-direction:column;gap:0;padding-left:16px;margin-top:2px}
        #pb-league .ltl:before{content:'';position:absolute;left:6px;top:8px;bottom:10px;width:2px;background:linear-gradient(180deg,rgba(92,166,255,.55),rgba(255,255,255,.12))}
        #pb-league .ltl-item{position:relative;padding:0 0 6px 0}
        #pb-league .ltl-item:last-child{padding-bottom:0}
        #pb-league .ltl-dot{position:absolute;left:-15px;top:8px;width:12px;height:12px;border-radius:50%;border:2px solid #2b3552;background:#141827;display:flex;align-items:center;justify-content:center;font-size:8px;color:#fff;z-index:1}
        #pb-league .ltl-item.done .ltl-dot{background:#2ea043;border-color:#7ce38b}
        #pb-league .ltl-item.now .ltl-dot{background:#2f81f7;border-color:#93c5fd;box-shadow:0 0 6px rgba(47,129,247,.75)}
        #pb-league .ltl-item.stacked .ltl-dot{background:#7c3aed;border-color:#c4b5fd;box-shadow:0 0 6px rgba(139,92,246,.8)}
        #pb-league .ltl-item.later .ltl-dot{background:#1b2033;border-color:#5b678a}
        #pb-league .ltl-card{background:rgba(255,255,255,.035);border:1px solid rgba(255,255,255,.08);border-radius:6px;padding:5px 7px;display:flex;flex-direction:column;gap:3px}
        #pb-league .ltl-item.now .ltl-card{border-color:rgba(92,166,255,.32);background:rgba(47,129,247,.07)}
        #pb-league .ltl-item.stacked .ltl-card{border-color:rgba(167,139,250,.48);background:linear-gradient(135deg,rgba(124,58,237,.14),rgba(47,129,247,.08))}
        #pb-league .ltl-stack-kids{position:relative;display:flex;flex-direction:column;gap:4px;margin:4px 0 0 8px;padding-left:8px;border-left:2px solid rgba(167,139,250,.38)}
        #pb-league .ltl-subcard{background:rgba(255,255,255,.04);border:1px solid rgba(167,139,250,.26);border-radius:6px;padding:4px 6px;display:flex;flex-direction:column;gap:2px}
        #pb-league .ltl-subcard.tuned{border-color:rgba(63,215,105,.55);background:rgba(47,158,90,.12)}
        #pb-league .ltl-subcard .ltl-ph{font-size:8px;padding:1px 4px;background:rgba(139,92,246,.22);color:#d8b4fe}
        #pb-league .ltl-subcard .ltl-ph.bonus{background:rgba(47,158,90,.24);color:#b9f6cd}
        #pb-league .lcrit{display:flex;flex-direction:column;gap:3px;margin-top:3px;padding-top:3px;border-top:1px solid rgba(255,255,255,.07)}
        #pb-league .lcrit-row{display:flex;align-items:flex-start;gap:4px;font-size:10px;color:#c9d6f2;line-height:1.35;min-width:0}
        #pb-league .lcrit-row > span:last-child{flex:1;min-width:0;white-space:normal;overflow-wrap:anywhere;word-break:break-word}
        #pb-league .lcrit-num{flex:0 0 auto;font-size:9px;font-weight:700;padding:0 4px;border-radius:6px;background:rgba(110,168,255,.18);color:#a9cbff;margin-top:1px}
        #pb-league .lsyn{font-size:10px;color:#9ed4b8;line-height:1.35;margin-top:2px;white-space:normal;overflow-wrap:anywhere;word-break:break-word}
        #pb-league .ltl-item.done .ltl-card{opacity:.72}
        #pb-league .ltl-ph{font-size:8.5px;font-weight:700;letter-spacing:.4px;padding:1px 4px;border-radius:4px;background:rgba(255,255,255,.09);color:#9fb0d8;text-transform:uppercase}
        #pb-league .ltl-item.now .ltl-ph{background:rgba(47,129,247,.25);color:#b7d7ff}
        #pb-league .ltl-item.stacked .ltl-ph{background:rgba(139,92,246,.34);color:#e9d5ff}
        #pb-league .ltl-item.done .ltl-ph{background:rgba(46,160,67,.25);color:#98f2a7}
        #pb-league .lrun-sec{flex:0 0 auto;border-radius:7px;background:rgba(255,255,255,.035);border:1px solid rgba(110,168,255,.22);overflow:visible}
        #pb-league .lrun-hd{display:flex;align-items:center;gap:6px;padding:5px 7px;cursor:pointer;background:rgba(66,120,255,.1);border-radius:6px 6px 0 0;user-select:none}
        #pb-league .lrun-sec.closed .lrun-hd{border-radius:6px}
        #pb-league .lrun-hd:hover{background:rgba(66,120,255,.18)}
        #pb-league .lrun-hd b{font-size:10.5px;font-weight:700;letter-spacing:.5px;text-transform:uppercase;color:#dce8ff;flex:0 0 auto}
        #pb-league .lrun-sum{flex:1;min-width:0;font-size:10px;color:#a8b8dc;text-align:right;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
        #pb-league .lrun-hd i{font-style:normal;font-size:11px;color:#c9d6f5;flex:0 0 auto}
        #pb-league .lrun-body{display:flex;flex-direction:column;gap:4px;padding:5px 4px 4px}
        #pb-league .lrun-sec.closed .lrun-body{display:none}
        #pb-league .ldiff-bar{display:flex;align-items:center;gap:6px;padding:2px 3px;border-radius:6px;background:rgba(255,255,255,.02);border:1px solid rgba(255,255,255,.05)}
        #pb-league .ldiff-lbl{font-size:9.5px;font-weight:700;letter-spacing:.4px;text-transform:uppercase;color:#8f96b0;padding-left:3px;flex:0 0 32px}
        #pb-league .ldiff-seg{display:flex;flex:1;gap:2px;background:rgba(0,0,0,.22);padding:2px;border-radius:6px}
        #pb-league .ldiff-btn{flex:1;border:0;border-radius:4px;padding:3px 2px;background:transparent;color:#9aa1b8;font:600 10px/1.15 system-ui;cursor:pointer;transition:all .12s;text-align:center}
        #pb-league .ldiff-btn:hover{color:#e8eaf2;background:rgba(255,255,255,.06)}
        #pb-league .ldiff-btn.on{color:#fff;background:#2f81f7;box-shadow:0 1px 4px rgba(47,129,247,.35)}
        #pb-league .ldiff-btn.on[data-d="normal"]{background:#2a8a52;box-shadow:0 1px 4px rgba(42,138,82,.35)}
        #pb-league .ldiff-btn.on[data-d="hard"]{background:#c27803;box-shadow:0 1px 4px rgba(194,120,3,.35)}
        #pb-league .ldiff-btn.on[data-d="nightmare"]{background:#a8324c;box-shadow:0 1px 4px rgba(168,50,76,.35)}
        html.pb-mobile #pb-league{width:min(360px,calc(100vw - 16px))!important;max-height:calc(100dvh - 16px)!important;font-size:13px;-webkit-overflow-scrolling:touch}
        html.pb-mobile #pb-league .lbtn,html.pb-mobile #pb-league .ltab,html.pb-mobile #pb-league .ldiff-btn{padding:6px 8px;font-size:12px;min-height:30px}
        #pb-league .ldiff-btn.on[data-d="current"]{background:#4a5268;box-shadow:none}
        #pb-league .ldiff-btn.on[data-m="random"],#pb-league .ldiff-btn.on[data-p="random"]{background:#7c4dff;box-shadow:0 1px 4px rgba(124,77,255,.35)}
        #pb-league .ldiff-btn.on[data-m="cycle"],#pb-league .ldiff-btn.on[data-p="cycle"]{background:#0d9488;box-shadow:0 1px 4px rgba(13,148,136,.35)}
        #pb-league .ldiff-btn.on[data-m="specific"],#pb-league .ldiff-btn.on[data-p="specific"]{background:#2a8a52;box-shadow:0 1px 4px rgba(42,138,82,.35)}
        #pb-league .ldiff-btn.on[data-m="keep"],#pb-league .ldiff-btn.on[data-p="keep"]{background:#4a5268;box-shadow:none}
        #pb-league .lboss-rng{flex:1;min-width:0;height:14px;accent-color:#6ea8ff;cursor:pointer;margin:0 2px}
        #pb-league .lboss-val{flex:0 0 auto;min-width:34px;text-align:right;font:700 10px/1.15 system-ui;color:#dce8ff;font-variant-numeric:tabular-nums;padding-right:3px}
        #pb-league .lmap-pick{display:none;flex-wrap:wrap;gap:3px;padding:4px 5px;border-radius:6px;background:rgba(255,255,255,.025);border:1px solid rgba(255,255,255,.07);max-height:110px;overflow-y:auto}
        #pb-league .lmap-pick.show{display:flex}
        #pb-league .leq-row{display:flex;flex-wrap:wrap;gap:3px;margin-top:2px;align-items:center}
        #pb-league .leq-lbl{font-size:9.5px;color:#8fa6d4;font-weight:600}
        #pb-league .leq-chip{font-size:9.5px;padding:1px 5px;border-radius:9px;background:rgba(110,168,255,.12);border:1px solid rgba(110,168,255,.28);color:#cfe4ff;cursor:pointer}
        #pb-league .leq-chip:hover{background:rgba(110,168,255,.28);color:#fff}
        #pb-league .leq-chip.on{background:rgba(47,158,90,.3);border-color:rgba(82,224,116,.6);color:#d7ffdf;font-weight:600}
      </style>
      <div class="lhd"><b>🏆 Planner</b><span class="lbadge" id="pbl-badge">Menu Only</span><button type="button" class="lbtn sm stop" id="pbl-hd-stop" style="display:none" title="Stop Auto-Run">⏹ Stop</button><button id="pbl-tog" title="Expand / Collapse (F1)">▸</button></div>
      <div class="lbody">
        <div class="lstats" id="pbl-stats"></div>
        <div class="lbar">
          <button type="button" class="lbtn pri" id="pbl-scan" title="Auto-cycle League -> Maps &amp; Grades -> Dust (Achievements &amp; Tasks) -> Builds -> Lab and return to menu">🔍 Scan All Screens</button>
          <button type="button" class="lbtn sm" id="pbl-clear" title="Click twice to clear cached scan data">↺</button>
        </div>
        <div class="ltabs" id="pbl-tabs">
          <button type="button" class="ltab" data-tab="league">🏆 League</button>
          <button type="button" class="ltab" data-tab="dust">⭐ Dust</button>
          <button type="button" class="ltab" data-tab="maps">🗺️ Maps</button>
          <button type="button" class="ltab" data-tab="builds">🔧 Builds</button>
          <button type="button" class="ltab" data-tab="lab">🧪 Lab</button>
        </div>
        <div class="lrun-sec" id="pbl-run-sec">
          <div class="lrun-hd" id="pbl-run-hd" title="Expand / collapse Run selectors (Diff, Map/Goal, Pick, Boss wait)"><b>⚙ Run</b><span class="lrun-sum" id="pbl-run-sum"></span><i id="pbl-run-arr">▾</i></div>
          <div class="lrun-body">
            <div class="ldiff-bar" title="Difficulty selected when Auto-Run starts Classic matches">
              <span class="ldiff-lbl">Diff</span>
              <div class="ldiff-seg" id="pbl-rdiff">
                <button type="button" class="ldiff-btn" data-d="highest" title="Auto-select highest unlocked difficulty">Auto</button>
                <button type="button" class="ldiff-btn" data-d="normal" title="Always select Normal">Normal</button>
                <button type="button" class="ldiff-btn" data-d="hard" title="Always select Hard">Hard</button>
                <button type="button" class="ldiff-btn" data-d="nightmare" title="Always select Nightmare">Nightmare</button>
                <button type="button" class="ldiff-btn" data-d="current" title="Leave difficulty unchanged">Keep</button>
              </div>
            </div>
            <div class="ldiff-bar" id="pbl-sr-goal-bar" style="display:none" title="Target Time Attack medal for Speedrun Auto-Run (always runs as fast as possible)">
              <span class="ldiff-lbl">Goal</span>
              <div class="ldiff-seg" id="pbl-sr-goal">
                <button type="button" class="ldiff-btn" data-g="any" title="Continuously run lowest-graded maps to improve any medal / best time">Any</button>
                <button type="button" class="ldiff-btn" data-g="bronze" title="Target Bronze (any win) on all unlocked maps">Bronze</button>
                <button type="button" class="ldiff-btn" data-g="silver" title="Target Silver medal on all unlocked maps">Silver</button>
                <button type="button" class="ldiff-btn" data-g="gold" title="Target Gold medal on all unlocked maps">Gold</button>
                <button type="button" class="ldiff-btn" data-g="champion" title="Target Champion medal on all unlocked maps">Champ</button>
              </div>
            </div>
            <div class="ldiff-bar" title="Map selected when Auto-Run starts Classic matches (Pick also filters League/Dust recommendations to that map)">
              <span class="ldiff-lbl">Map</span>
              <div class="ldiff-seg" id="pbl-rmap">
                <button type="button" class="ldiff-btn" data-m="auto" title="Auto-pick optimal map from active League/Catch/Shiny/Dust challenge">Auto</button>
                <button type="button" class="ldiff-btn" data-m="random" title="Pick a random unlocked map each run">Random</button>
                <button type="button" class="ldiff-btn" data-m="cycle" title="Cycle through unlocked maps in order each run">Cycle</button>
                <button type="button" class="ldiff-btn" data-m="specific" title="Pick a specific map (and tailor League/Dust recommendations to it)">Pick</button>
                <button type="button" class="ldiff-btn" data-m="keep" title="Keep current map selection unchanged">Keep</button>
              </div>
            </div>
            <div class="lmap-pick" id="pbl-rmap-list"></div>
            <div class="ldiff-bar" title="Which Pokémon to select when a challenge can be handled equally by multiple suggested Pokémon">
              <span class="ldiff-lbl">Pick</span>
              <div class="ldiff-seg" id="pbl-rpick">
                <button type="button" class="ldiff-btn" data-p="auto" title="Auto-pick the #1 suggested challenge Pokémon">Auto</button>
                <button type="button" class="ldiff-btn" data-p="random" title="Randomly pick from equally capable suggested challenge Pokémon each run">Random</button>
                <button type="button" class="ldiff-btn" data-p="cycle" title="Cycle through equally capable suggested challenge Pokémon in order each run">Cycle</button>
                <button type="button" class="ldiff-btn" data-p="specific" title="Pick a specific Pokémon from the suggested equal challenge Pokémon">Pick</button>
                <button type="button" class="ldiff-btn" data-p="keep" title="Keep your currently selected Pokémon unchanged">Keep</button>
              </div>
            </div>
            <div class="lmap-pick" id="pbl-rpick-list"></div>
            <div class="ldiff-bar" id="pbl-rboss-bar" title="Minimum wait time before summoning the Zone Boss">
              <span class="ldiff-lbl">Boss</span>
              <div class="ldiff-seg" id="pbl-rboss" style="align-items:center;gap:4px">
                <button type="button" class="ldiff-btn" id="pbl-rboss-auto" style="flex:0 0 auto;padding:2px 6px" title="Auto mathematical wait budget + adaptive backoff on death/too-slow">Auto</button>
                <input type="range" class="lboss-rng" id="pbl-rboss-rng" min="0" max="10" step="1" value="6">
                <span class="lboss-val" id="pbl-rboss-val">6m</span>
              </div>
            </div>
            <div class="ldiff-bar" title="Auto-Run session limit: ∞ (until challenge/queue done), Max Runs, Max Time (h/m), Target Wins, or Consecutive Loss Guard">
              <span class="ldiff-lbl">Limit</span>
              <div class="ldiff-seg" id="pbl-rlimit">
                <button type="button" class="ldiff-btn" data-l="inf" title="Run until the active challenge, queue, or Auto-Run goal is done">∞</button>
                <button type="button" class="ldiff-btn" data-l="runs" title="Stop after a specific number of runs">Runs</button>
                <button type="button" class="ldiff-btn" data-l="time" title="Stop after a chosen duration (hours &amp; minutes)">Time</button>
                <button type="button" class="ldiff-btn" data-l="wins" title="Stop after reaching a target number of victories">Wins</button>
                <button type="button" class="ldiff-btn" data-l="losses" title="Safety guard: stop after N consecutive losses">Loss</button>
              </div>
            </div>
            <div class="lmap-pick" id="pbl-rlimit-list"></div>
          </div>
        </div>
        <div id="pbl-tgt"></div>
        <div id="pbl-pane"></div>
        <div class="lhint" id="pbl-note"></div>
      </div>`;
    document.documentElement.appendChild(el);
    const L = (id) => el.querySelector('#' + id);

    let cache = loadLeagueCache();
    state.plannerCache = cache;
    state.savePlannerCache = () => saveLeagueCache(cache);
    harvestSaveAndBundle(cache);
    harvestAchSaveAndBundle(cache);
    resolveMysteryMonsFromDex(cache);
    saveLeagueCache(cache);
    // Warm up the cached PokéAPI Dex list once (single tiny request, cached 30 days) and retroactively resolve any "??? #N" entries
    ensurePokeApiDex(() => {
      const n = resolveMysteryMonsFromDex(cache);
      if (n > 0) {
        saveLeagueCache(cache);
        try { render(); } catch {}
        log(`Resolved ${n} "???" Pokémon via PokéAPI`);
      }
    });
    let scanning = null;                         // null | 'league' | 'ach' | 'builds' | 'all'
    let scanStage = '';                          // Current stage label during Scan All Screens
    let scanRunId = 0;
    let query = '';
    let dustQuery = '';
    let labQuery = '';
    let buildSheetCat = 'all';                   // all | move | vitamin | fusion | item | relic | missing
    const normPickerKind = (k) => (k === 'all_league' || k === 'all_shinies') ? k : 'custom';
    let pickerKind = cfg.leagueGoal?.kind ? normPickerKind(cfg.leagueGoal.kind) : 'all_league';
    let clearArmUntil = 0;                       // 2-click confirmation timestamp for Clear button
    let tlExpanded = false;                      // Whether League Roadmap timeline shows all steps
    const expandedStacks = new Set();            // Stack signatures whose >5 child challenge cards are expanded
    let mapPickOpen = false;                     // Whether the specific map picker list is currently expanded
    let pickMonOpen = false;                     // Whether the specific Pokémon picker list is currently expanded
    let limitPickOpen = false;                   // Whether the Auto-Run Limit picker drawer is currently expanded

    // Shared Builds subscreen scanner: stays on "My Builds", opens each Pokémon's build popup, scans its plans/items, closes the popup (Esc / Close), and moves to the next Pokémon.
    // When upgradeLocked === true (used pre-run by Complete Build), also clicks affordable Unlock/Buy/Upgrade buttons for locked items in the target plan before harvesting.
    const scanBuildsSubscreenCore = ({ targetMonKey = '', targetPlanKey = '', upgradeLocked = false, activeOnly = false, alive, onProgress, onDone }) => {
      let buildUpgradeClicks = 0;
      const MAX_BUILD_UPGRADES = 12;
      const UPGRADE_ALLOW_RE = /^(?:[🔓✦✧⭐🌟⚡⬆+\s]*)?(?:unlock|buy|upgrade|level\s*up|enhance|desbloquear|comprar|mejorar|解锁|购买|升级)\b/i;
      const UPGRADE_DENY_RE = /remove|delete|archive|unequip|rename|duplicate|copy|rent|share|new|reset|refund|clear|close|back|cancel|ready|plan|star|fav/i;
      const findSafeUpgradeBtn = (scope, minLeft = 0) => {
        if (!scope || !scope.isConnected) return null;
        return [...scope.querySelectorAll('button')].find((b) => {
          if (!b.offsetParent || b.disabled || b.closest('#pb-bot, #pb-league')) return false;
          const r = b.getBoundingClientRect();
          if (r.width < 28 || r.width > 260 || r.height < 18 || r.height > 56 || (minLeft > 0 && r.left < minLeft)) return false;
          const txt = (b.innerText || b.textContent || '').replace(/\s+/g, ' ').trim();
          if (!txt || txt.length > 44 || UPGRADE_DENY_RE.test(txt)) return false;
          if (!UPGRADE_ALLOW_RE.test(txt)) return false;
          const cls = String(b.className || '').toLowerCase();
          if (/\bdisabled\b|\boff\b|\bcant\b|\bno-dust\b|\bno-gold\b/.test(cls)) return false;
          const op = parseFloat(getComputedStyle(b).opacity);
          return !Number.isFinite(op) || op >= 0.65;
        }) || null;
      };
      // Dispatch EXACTLY ONE Escape keypress (on document, which bubbles once to window — never multi-target!)
      const sendEscapeKey = () => {
        const opts = { key: 'Escape', code: 'Escape', keyCode: 27, which: 27, bubbles: true, cancelable: true };
        try { document.dispatchEvent(new KeyboardEvent('keydown', opts)); } catch {}
        try { document.dispatchEvent(new KeyboardEvent('keyup', opts)); } catch {}
      };
      const selectOption = (ctrl, item) => {
        if (!item) return false;
        try {
          if (ctrl.kind === 'select' && ctrl.el?.isConnected && !isForbiddenBuildClick(ctrl.el)) {
            ctrl.el.value = item.value;
            ctrl.el.dispatchEvent(new Event('input', { bubbles: true }));
            ctrl.el.dispatchEvent(new Event('change', { bubbles: true }));
            return true;
          } else if (item.el?.isConnected) {
            return safeClickBuildCard(item.el);
          }
        } catch {}
        return false;
      };
      const clickPopupCloseBtn = (popup) => {
        if (!popup || !popup.isConnected) return false;
        const btn = [...popup.querySelectorAll('button, [role="button"]')].find((b) => {
          if (!b.offsetParent || b.disabled || b.closest('#pb-bot, #pb-league')) return false;
          const t = (b.innerText || '').trim();
          const aria = (b.getAttribute('aria-label') || '').trim();
          const cls = String(b.className || '').toLowerCase();
          if (/main\s*menu|home|play|start|training|delete|reset/i.test(t)) return false;
          return /^([✓✔←‹<]\s*)?(ready|close|back|done|ok|volver|cerrar|返回|关闭|完成|✕|×|✖|←)$/i.test(t) || /^(close|back|dismiss|ready)$/i.test(aria) || /\bclose\b|\bback\b|\bdismiss\b/.test(cls);
        });
        if (btn) { try { btn.click(); } catch {} return true; }
        return false;
      };
      const closeOpenedPopup = (newPopup, beforePopups, hadPicker, cb) => {
        const getNewPop = () => {
          if (newPopup && !beforePopups.has(newPopup) && newPopup.isConnected && newPopup.offsetParent) return newPopup;
          return findVisibleBuildPopups().find((p) => !beforePopups.has(p)) || null;
        };
        const pickerGone = () => hadPicker && !(findBuildMonPickerDOM(findBuildContainer() || document, cache)?.items?.length >= 1);
        const stillOpen = () => !!getNewPop() || pickerGone();
        const atMenu = () => !!document.querySelector('button.mm-item.play')?.offsetParent;
        if (!stillOpen() || atMenu()) { cb(); return; }

        // 1) Prefer clicking the Close/Back button scoped strictly inside the newly opened popup (cannot close outer Builds screen)
        const curPop = getNewPop();
        const clickedClose = curPop ? clickPopupCloseBtn(curPop) : false;
        if (!clickedClose) sendEscapeKey();      // Otherwise send ONE single Escape keypress

        setTimeout(() => {
          if (!alive() || !stillOpen() || atMenu()) { cb(); return; }
          // 2) At most ONE fallback if the popup is genuinely still open
          const remPop = getNewPop();
          if (clickedClose) sendEscapeKey();
          else if (remPop) clickPopupCloseBtn(remPop);
          setTimeout(cb, 220);
        }, 260);
      };

      const scrollHarvestBuild = (rootEl, harvestOpts, cb) => {
        if (!alive() || !rootEl) { cb(); return; }
        try { harvestBuildsDOM(cache, { ...harvestOpts, root: rootEl }); } catch {}
        const scroller = findAchScroller(rootEl);
        if (!scroller) { cb(); return; }
        const origTop = scroller.scrollTop;
        let pos = 0, hops = 0;
        const stepH = Math.max(120, Math.floor(scroller.clientHeight * 0.75));
        const tick = () => {
          if (!alive() || !scroller.isConnected) {
            try { scroller.scrollTop = origTop; } catch {}
            cb(); return;
          }
          scroller.scrollTop = pos;
          setTimeout(() => {
            if (!alive()) { cb(); return; }
            try { harvestBuildsDOM(cache, { ...harvestOpts, root: rootEl }); } catch {}
            const maxTop = scroller.scrollHeight - scroller.clientHeight;
            if (pos >= maxTop || hops >= 24) {
              try { scroller.scrollTop = origTop; } catch {}
              cb(); return;
            }
            pos = Math.min(maxTop, pos + stepH);
            hops++;
            tick();
          }, 60);
        };
        tick();
      };

      // ---- Exact PokéBonk Build Plan Popup Helpers (matches "<Pokemon>'s build plan" layout 1-to-1, 100% non-destructive) ----
      const readPopupPokemonName = (popup, fallbackName = '') => {
        if (popup) {
          try {
            const pRect = popup.getBoundingClientRect();
            for (const h of popup.querySelectorAll('h1, h2, h3, [class*="title"], [class*="head"], div, span')) {
              if (!h.offsetParent || h.closest('#pb-bot, #pb-league') || h.children.length > 2) continue;
              const r = h.getBoundingClientRect();
              if (r.top > pRect.top + 90) continue;
              const m = /^(.+?)(?:'s|’s)\s+build\s+plan$/i.exec((h.innerText || '').trim());
              if (m && m[1].trim().length >= 2 && m[1].trim().length <= 32) return m[1].trim();
            }
          } catch {}
        }
        return fallbackName || '';
      };

      // Helper: detect whether a popup tab/pill is visually active (class/aria OR solid highlight background vs dark/transparent inactive siblings)
      const isPillHighlighted = (el) => {
        if (!el) return false;
        if (isElemActive(el)) return true;
        try {
          const st = getComputedStyle(el);
          const m = /rgba?\(\s*(\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/.exec(st.backgroundColor || '');
          if (!m) return false;
          const [r, g, b, a] = [+m[1], +m[2], +m[3], m[4] == null ? 1 : +m[4]];
          if (a < 0.25) return false;
          // Active pills in PokéBonk build popup are bright white/light-gray (sub-filters) or medium slate/blue (plan & category tabs)
          const lum = 0.299 * r + 0.587 * g + 0.114 * b;
          return lum >= 58;
        } catch { return false; }
      };

      // Row 2: Individual plan pills strictly between "Active plan" and "+ New"
      const findPopupPlanRowDOM = (popup, catTop = 0) => {
        if (!popup) return { items: [], activeItem: null };
        try {
          const pRect = popup.getBoundingClientRect();
          const maxY = catTop > 0 ? catTop - 10 : pRect.top + 320;
          const strip = (s) => String(s || '').replace(/\s+/g, ' ').trim();
          const SKIP_PLAN_TXT = /^(?:active\s*plan|(?:[+＋]\s*)?new(?:\s*plan)?|add\s*notes|rename|duplicate|delete|rent|screenshot|share|ready|starting\s*attack)$/i;

          // 1) Find the "Active plan" label on Row 2 (prefer exact leaf "Active plan", fallback to prefix)
          const allLbls = [...popup.querySelectorAll('span, div, label, b, strong, h3, h4, p')].filter((el) => {
            if (!el.offsetParent || el.closest('#pb-bot, #pb-league')) return false;
            const r = el.getBoundingClientRect();
            return r.top >= pRect.top - 4 && r.bottom <= maxY && r.height <= 84 && r.width <= 420;
          });
          const actLbl = allLbls.find((el) => el.children.length === 0 && /^active\s*plan$/i.test(strip(el.innerText)))
            || allLbls.find((el) => el.children.length <= 2 && /^active\s*plan\b/i.test(strip(el.innerText)));
          if (!actLbl) return { items: [], activeItem: null };
          const actR = actLbl.getBoundingClientRect();

          // 2) Find "+ New" button on the same row (or fallback to notes input / Rename button if max plans hides "+ New")
          const newBtn = [...popup.querySelectorAll('button, [role="button"], div, span')].find((b) => {
            if (b === actLbl || !b.offsetParent || b.closest('#pb-bot, #pb-league') || b.children.length > 3) return false;
            const br = b.getBoundingClientRect();
            if (br.bottom > maxY || Math.abs(br.top - actR.top) > 56 || br.left < actR.left + 30 || br.height > 56) return false;
            return /^(?:[+＋]\s*)?new(?:\s*plan)?$/i.test(strip(b.innerText));
          }) || [...popup.querySelectorAll('input, button, [role="button"]')].find((b) => {
            if (b === actLbl || !b.offsetParent || b.closest('#pb-bot, #pb-league')) return false;
            const br = b.getBoundingClientRect();
            if (br.bottom > maxY || Math.abs(br.top - actR.top) > 56 || br.left < actR.left + 60 || br.height > 56) return false;
            const ph = (b.getAttribute?.('placeholder') || '').toLowerCase();
            return ph.includes('note') || /^(?:add\s*notes|rename|duplicate)$/i.test(strip(b.innerText));
          });
          if (!newBtn) return { items: [], activeItem: null };
          const newR = newBtn.getBoundingClientRect();
          const rowMidY = (newR.top + newR.bottom) / 2;

          // Clear the whole left "Active plan + subtitle" block without crossing over into the plan pills
          let actBlock = actLbl;
          if (actLbl.parentElement && !actLbl.parentElement.contains(newBtn) && /the\s+one\s+your\s+next\s+run/i.test(actLbl.parentElement.innerText || '')) {
            actBlock = actLbl.parentElement;
          }
          const leftBound = actBlock.getBoundingClientRect().right - 8;
          const rightBound = newR.left + 8;

          const isValidPill = (el) => {
            if (!el || !el.offsetParent || el.disabled || el.closest('#pb-bot, #pb-league')) return false;
            if (el === actLbl || el === actBlock || el === newBtn || el.contains(actLbl) || el.contains(newBtn) || actBlock.contains(el) || newBtn.contains(el)) return false;
            if (el.querySelector('img, canvas, input')) return false;
            const r = el.getBoundingClientRect();
            if (r.width < 16 || r.width > 340 || r.height < 16 || r.height > 56) return false;
            const midY = (r.top + r.bottom) / 2;
            if (Math.abs(midY - rowMidY) > 34) return false;
            if (r.left < leftBound || r.right > rightBound) return false;
            const t = strip(el.innerText);
            if (!t || t.length > 52 || SKIP_PLAN_TXT.test(t) || COPYING_SKIP_RE.test(t) || /the\s+one\s+your\s+next\s+run/i.test(t)) return false;
            return true;
          };

          // Prefer direct siblings of "+ New" inside the same flex row FIRST (never splits label+count spans and never grabs a multi-pill wrapper!)
          let pills = [];
          if (newBtn.parentElement) {
            pills = [...newBtn.parentElement.children].filter(isValidPill);
          }
          // Fallback 1: explicit buttons/tabs in the [Active plan .. + New] horizontal band
          if (!pills.length) {
            const btns = [...popup.querySelectorAll('button, [role="tab"], [role="button"]')].filter(isValidPill);
            pills = btns.filter((el) => !btns.some((o) => o !== el && o.contains(el)));
          }
          // Fallback 2: clickable div/span pills in that band (skip any wrapper containing >= 2 sibling pills)
          if (!pills.length) {
            const rawDivs = [...popup.querySelectorAll('div, span')].filter((el) => isValidPill(el) && getComputedStyle(el).cursor === 'pointer');
            pills = rawDivs.filter((el) => {
              const inner = rawDivs.filter((o) => o !== el && el.contains(o));
              if (inner.length >= 2) return false;
              return !rawDivs.some((o) => o !== el && o.contains(el) && rawDivs.filter((x) => x !== o && o.contains(x)).length < 2);
            });
          }
          pills.sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left);

          const extractPlanName = (el) => {
            // If the pill has a trailing digit-only count badge child (e.g. "27" or "110"), read only the non-badge children!
            const kids = [...el.children].filter((c) => c.offsetParent);
            if (kids.length >= 2 && /^\d{1,3}$/.test(strip(kids[kids.length - 1].innerText))) {
              const namePart = kids.slice(0, -1).map((c) => strip(c.innerText)).filter(Boolean).join(' ').trim();
              if (namePart) return namePart;
            }
            const rawTxt = strip((el.innerText || '').replace(/\n/g, ' '));
            return rawTxt.replace(/\s+\d{1,3}$/, (m) => (/^(?:plan|slot|build|preset)\s+\d+$/i.test(rawTxt) || /^\d+$/.test(rawTxt) ? m : '')).trim() || rawTxt;
          };

          const items = pills.map((el) => {
            const cleanName = extractPlanName(el);
            let bgScore = 0;
            try {
              const st = getComputedStyle(el);
              const m = /rgba?\(\s*(\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/.exec(st.backgroundColor || '');
              if (m) {
                const a = m[4] == null ? 1 : +m[4];
                bgScore = a * (0.299 * +m[1] + 0.587 * +m[2] + 0.114 * +m[3]);
              }
            } catch {}
            const active = isElemActive(el) || bgScore >= 38;
            return { el, name: cleanName, active, bgScore };
          });
          let activeItem = items.find((x) => isElemActive(x.el)) || null;
          if (!activeItem && items.length) {
            const sorted = [...items].sort((a, b) => b.bgScore - a.bgScore);
            activeItem = (sorted[0].bgScore > (sorted[sorted.length - 1].bgScore + 6) || sorted[0].active) ? sorted[0] : items[0];
          }
          return { items, activeItem };
        } catch { return { items: [], activeItem: null }; }
      };

      // Row 3: Read active "Starting attack" pill (read-only)
      const readStartingAttackDOM = (popup) => {
        if (!popup) return '';
        try {
          const lbl = [...popup.querySelectorAll('span, div, label')].find((el) => el.offsetParent && el.children.length <= 1 && /^starting\s*attack\b/i.test((el.innerText || '').trim()));
          if (!lbl) return '';
          const lr = lbl.getBoundingClientRect();
          const pills = [...popup.querySelectorAll('button, [role="button"], div, span')].filter((el) => {
            if (el === lbl || !el.offsetParent || el.closest('#pb-bot, #pb-league') || el.contains(lbl)) return false;
            const r = el.getBoundingClientRect();
            return Math.abs(r.top - lr.top) <= 24 && r.left >= lr.right - 4 && r.height >= 18 && r.height <= 44 && r.width >= 30 && r.width <= 220;
          });
          const act = pills.find((p) => isPillHighlighted(p));
          return ((act || pills[0])?.innerText || '').replace(/\s+/g, ' ').trim().slice(0, 32);
        } catch { return ''; }
      };

      // Row 5: The 5 clickable Category Tabs (Moves | Vitamins | Fusions | Items | Relics) — strictly the tab bar (height <= 48px), NEVER the summary boxes above!
      const findPopupCategoryTabsDOM = (popup) => {
        if (!popup) return [];
        const CAT_MAP = [
          [/^moves?\b/i, 'move'],
          [/^vitamines?\b|^vitamins?\b/i, 'vitamin'],
          [/^fusions?\b/i, 'fusion'],
          [/^items?\b/i, 'item'],
          [/^relics?\b/i, 'relic'],
        ];
        const collectRows = (selector, requirePointer) => {
          const raw = [];
          try {
            popup.querySelectorAll(selector).forEach((el) => {
              if (!el.offsetParent || el.disabled || el.closest('#pb-bot, #pb-league')) return;
              if (el.children.length > 6) return;
              const r = el.getBoundingClientRect();
              if (r.width < 36 || r.width > 220 || r.height < 18 || r.height > 48) return;
              if (requirePointer && getComputedStyle(el).cursor !== 'pointer') return;
              const txt = (el.innerText || '').replace(/\s+/g, ' ').trim();
              if (!txt || txt.length > 36) return;
              const matched = CAT_MAP.find(([re]) => re.test(txt));
              if (!matched) return;
              const cntM = /(\d+(?:\s*\/\s*\d+)?)/.exec(txt);
              raw.push({ el, kind: matched[1], count: cntM ? cntM[1].replace(/\s+/g, '') : '', active: isPillHighlighted(el), rect: r });
            });
          } catch {}
          // Cluster by vertical proximity (<= 18px) instead of rounding buckets so subpixel differences never split a row!
          const clusters = [];
          for (const item of raw) {
            const grp = clusters.find((g) => Math.abs(g[0].rect.top - item.rect.top) <= 18);
            if (grp) grp.push(item); else clusters.push([item]);
          }
          // Pick the row with >= 3 distinct categories; if both Row 4 headers and Row 5 tabs match, prefer the LOWER row (Row 5)
          let best = [];
          let bestKinds = 0;
          let bestTop = -1;
          for (const grp of clusters) {
            const dedup = grp.filter((x) => !grp.some((o) => o !== x && o.el.contains(x.el)));
            const byKind = new Map();
            dedup.forEach((x) => { if (!byKind.has(x.kind)) byKind.set(x.kind, x); });
            const uniq = [...byKind.values()];
            const avgTop = uniq.reduce((s, x) => s + x.rect.top, 0) / Math.max(1, uniq.length);
            if (uniq.length >= 3 && (uniq.length > bestKinds || (uniq.length === bestKinds && avgTop > bestTop))) {
              best = uniq; bestKinds = uniq.length; bestTop = avgTop;
            }
          }
          return best.sort((a, b) => a.rect.left - b.rect.left);
        };
        const btnTabs = collectRows('button, [role="tab"], [role="button"]', false);
        return btnTabs.length >= 3 ? btnTabs : collectRows('div, span', true);
      };

      // Row 6: Read ALL lines from the red warning banner strictly between the 5 category tabs (catBottom) and the sub-filter bar (filterTop)
      // Returns structured entries: { text, itemNames[], kind } so every category's missing/locked warnings (even 10+ items!) are captured completely!
      const readPopupWarningsDOM = (popup, catBottom, filterTop = 0, kind = '') => {
        const out = [];
        const seen = new Set();
        if (!popup) return out;
        const WARN_PHRASE_RE = /isn'?t\s+in\s+your\s+league|not\s+in\s+your\s+league|not\s+unlocked|not\s+owned|locked|taught\s+by|buy\s+in\s+(?:the\s+)?lab|unlock\s+in\s+(?:the\s+)?lab|available\s+in\s+(?:the\s+)?lab|requires|missing|unavailable|haven'?t\s+unlocked|need(?:s)?\s+to\s+unlock|from\s+(?:the\s+)?lab|achievement/i;
        const maxBottom = filterTop > catBottom + 10 ? filterTop + 4 : catBottom + 440;
        const extractWarnNames = (line, leadTxt) => {
          const names = [];
          const pushNm = (raw) => {
            const cn = cleanBuildItemName(raw);
            if (cn && cn.length >= 2 && cn.length <= 52 && STARTS_CAP_RE.test(cn) && !WARN_PHRASE_RE.test(cn) && !names.some((x) => x.toLowerCase() === cn.toLowerCase())) names.push(cn);
          };
          const low = line.toLowerCase();
          if (leadTxt && leadTxt.length >= 2 && leadTxt.length <= 52 && !WARN_PHRASE_RE.test(leadTxt) && low.startsWith(leadTxt.toLowerCase())) {
            pushNm(leadTxt);
          }
          // Handle colon-separated list ("Not unlocked yet: Focus Sash, Choice Specs, Life Orb")
          const colonM = /:\s*(.+)$/.exec(line);
          if (colonM && colonM[1].length >= 2) {
            colonM[1].replace(/\.$/, '').split(/,|•|·|\band\b/i).forEach((part) => pushNm(part));
          }
          // Handle leading "<Name> <reason>" or "<Name 1>, <Name 2> <reason>"
          const wm = /^(.{2,160}?)\s+(?:taught\s+by|isn'?t\s+in|aren'?t\s+in|not\s+in|not\s+unlocked|not\s+owned|is\s+locked|are\s+locked|locked|requires|needs|missing|buy\s+in|unlock\s+in|available\s+in|from\s+the\s+lab|unavailable|—|:|-)/i.exec(line);
          if (wm) {
            const head = wm[1].trim();
            if (head.includes(',')) head.split(/,|\band\b/i).forEach((part) => pushNm(part));
            else if (head.length <= 52) pushNm(head);
          }
          return names;
        };
        try {
          popup.querySelectorAll('div, p, li').forEach((el) => {
            if (!el.offsetParent || el.closest('#pb-bot, #pb-league')) return;
            const r = el.getBoundingClientRect();
            if (r.top < catBottom - 4 || r.top > maxBottom - 4 || r.height > 420 || r.width < 150) return;
            const st = getComputedStyle(el);
            const bc = `${st.borderColor || ''} ${st.backgroundColor || ''}`;
            const isRedBox = /rgba?\(\s*(?:1[2-9]\d|2\d\d),\s*(?:[0-9]|[1-8]\d),\s*(?:[0-9]|[1-8]\d)/.test(bc) || /warn|err|alert|missing|danger/i.test(String(el.className || ''));
            const txt = (el.innerText || '').trim();
            if (!txt || txt.length < 6 || txt.length > 5000) return;
            if (!isRedBox && !WARN_PHRASE_RE.test(txt)) return;
            // Skip outer wrapper ONLY if a block child (div/p/li/ul/ol) already holds warning text — NEVER skip line rows with inline <b>/<span>!
            if ([...el.children].some((c) => c.offsetParent && /^(DIV|P|LI|UL|OL)$/.test(c.tagName) && (WARN_PHRASE_RE.test(c.innerText || '') || (isRedBox && (c.innerText || '').trim().length >= 8)))) return;
            const rawLines = txt.split(/\n/).map((l) => l.replace(/\s+/g, ' ').trim()).filter((l) => l.length >= 6);
            const leadNameEl = rawLines.length === 1 ? el.querySelector('b, strong, [class*="name"], [class*="title"], span:first-child') : null;
            const leadTxt = leadNameEl ? cleanBuildItemName(leadNameEl.innerText || '') : '';
            for (const line of rawLines) {
              const low = line.toLowerCase();
              if (seen.has(low)) continue;
              seen.add(low);
              out.push({ text: line, itemNames: extractWarnNames(line, rawLines.length === 1 ? leadTxt : ''), kind });
            }
          });
        } catch {}
        return out;
      };

      // Row 7: Locate the "In your plan" read-only filter pill below the 5 category tabs
      const findInYourPlanFilterDOM = (popup, catBottom) => {
        if (!popup) return null;
        try {
          const check = (b, reqPtr) => {
            if (!b.offsetParent || b.disabled || b.closest('#pb-bot, #pb-league') || b.children.length > 4) return false;
            const r = b.getBoundingClientRect();
            if (r.top < catBottom - 4 || r.top > catBottom + 280 || r.height < 16 || r.height > 46 || r.width > 220) return false;
            if (reqPtr && getComputedStyle(b).cursor !== 'pointer') return false;
            return /^in\s*(?:your\s*)?plan\b/i.test((b.innerText || '').replace(/\s+/g, ' ').trim());
          };
          return [...popup.querySelectorAll('button, [role="tab"], [role="button"]')].find((b) => check(b, false))
            || [...popup.querySelectorAll('div, span')].find((b) => check(b, true))
            || null;
        } catch { return null; }
      };

      // Harvest rows/cards from the list below the 5 category tabs (strictly READ-ONLY — never clicks any row or star!)
      const harvestPopupCategoryListDOM = (popup, catBottom, filterBottom, kind, inPlanOnly, warnings, collectedMap) => {
        if (!popup) return null;
        const listTop = Math.max(catBottom + 16, filterBottom > 0 ? filterBottom + 2 : catBottom + 16);
        // Find the scrollable list container below the category tabs & filter bar (the left list column, not the right detail pane)
        let listScroller = null;
        let bestArea = 0;
        try {
          popup.querySelectorAll('div, ul, section').forEach((el) => {
            if (!el.offsetParent || el.closest('#pb-bot, #pb-league')) return;
            const r = el.getBoundingClientRect();
            if (r.top < listTop - 24 || r.width < 160 || r.height < 70) return;
            const st = getComputedStyle(el);
            if ((st.overflowY === 'auto' || st.overflowY === 'scroll') && el.scrollHeight > el.clientHeight + 8) {
              const area = r.width * r.height;
              if (area > bestArea) { bestArea = area; listScroller = el; }
            }
          });
        } catch {}

        const scope = listScroller || popup;
        const warnObjs = (warnings || []).map((w) => {
          const raw = typeof w === 'string' ? w : (w.text || '');
          const nms = Array.isArray(w?.itemNames) ? w.itemNames : (w?.itemName ? [w.itemName] : []);
          return { raw, low: raw.toLowerCase(), itemKeys: nms.map((x) => normId(x)).filter(Boolean) };
        });
        const BADGE_RE = /^(?:for\s*your\s*fusion|archived|its\s*kit|its\s*line|physical|special|locked|owned|common|uncommon|rare|epic|legendary|mythic|kit|all|in\s*your\s*plan|order|form|by\s*level|by\s*name|fusion|fusions|move|moves|vitamin|vitamins|item|items|relic|relics|copying\s*(?:allowed|disabled|off|on|not\s*allowed)?|allow\s*copy(?:ing)?)$/i;
        const isWarmGold = (cssColor) => {
          const m = /rgba?\(\s*(\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/.exec(cssColor || '');
          if (!m) return false;
          const [r, g, b, a] = [+m[1], +m[2], +m[3], m[4] == null ? 1 : +m[4]];
          return a >= 0.35 && r >= 170 && g >= 115 && b <= 135;
        };
        const isWarnRed = (cssColor) => {
          const m = /rgba?\(\s*(\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/.exec(cssColor || '');
          if (!m) return false;
          const [r, g, b, a] = [+m[1], +m[2], +m[3], m[4] == null ? 1 : +m[4]];
          return a >= 0.35 && r >= 175 && g <= 95 && b <= 95;
        };
        const isRowPlanned = (row, txt) => {
          const st = getComputedStyle(row);
          const cls = String(row.className || '').toLowerCase();
          if (isWarmGold(st.borderColor) || isWarmGold(st.outlineColor) || isWarnRed(st.borderColor)) return true;
          if (/\bon\b|\bsel|\bactive\b|\bplanned\b|\bbp-on\b|\bin-plan\b|\bequipped\b|\bchosen\b/.test(cls)) return true;
          if (row.getAttribute('aria-selected') === 'true' || row.getAttribute('aria-pressed') === 'true') return true;
          if (/for\s*your\s*fusion|\bin\s*(?:your\s*)?plan\b|\bplanned\b/i.test(txt)) return true;
          // Also check if an inner star/toggle/badge element inside the row is highlighted gold, active, or warning-red
          for (const b of row.querySelectorAll('button, [role="button"], svg, span, div')) {
            if (!b.offsetParent) continue;
            if (isElemActive(b)) return true;
            const bst = getComputedStyle(b);
            if (isWarmGold(bst.backgroundColor) || isWarmGold(bst.fill) || isWarmGold(bst.borderColor)) return true;
            if ((b.tagName === 'SVG' || b.tagName === 'BUTTON' || b.children.length === 0) && isWarmGold(bst.color)) return true;
          }
          return false;
        };

        const parseRow = (row) => {
          if (!row.offsetParent || row.closest('#pb-bot, #pb-league')) return;
          const r = row.getBoundingClientRect();
          // Guard strictly below the category tabs (never Row 4 summary boxes above!), allow partial top visibility during scroll
          if (r.top < catBottom - 4 || r.bottom < listTop + 6 || r.width < 64 || r.height < 26 || r.height > 340) return;
          const txt = (row.innerText || '').trim();
          if (!txt || txt.length < 2 || txt.length > 520) return;
          if (/^pick\s+a\s+/i.test(txt)) return;
          // Skip the red warning banner box itself if scope fell back to popup
          if (/isn'?t\s+in\s+your\s+league|not\s+in\s+your\s+league/i.test(txt) && !row.querySelector('img, canvas')) return;
          const isArchived = /\barchived\b/i.test(txt) && !inPlanOnly;
          if (isArchived) return;
          if (!inPlanOnly && !isRowPlanned(row, txt)) return;
          const lines = txt.split(/\n/).map((l) => cleanBuildItemName(l)).filter((l) => l && l.length >= 2 && STARTS_CAP_RE.test(l) && !BADGE_RE.test(l) && !LEAGUE_UI_SKIP.test(l) && !COPYING_SKIP_RE.test(l));
          let nm = '';
          const headEl = row.querySelector('h3, h4, b, strong, [class*="name"], [class*="title"]');
          if (headEl) {
            const cand = cleanBuildItemName(headEl.innerText || '');
            if (cand && cand.length >= 2 && cand.length <= 72 && STARTS_CAP_RE.test(cand) && !BADGE_RE.test(cand) && !LEAGUE_UI_SKIP.test(cand) && !COPYING_SKIP_RE.test(cand)) nm = cand;
          }
          if (!nm) nm = lines[0] || '';
          if (!nm || nm.length < 2 || nm.length > 72 || !STARTS_CAP_RE.test(nm) || BADGE_RE.test(nm) || LEAGUE_UI_SKIP.test(nm) || COPYING_SKIP_RE.test(nm)) return;
          // Key strictly by normalized display name so list rows & warning-banner items never create duplicate entries!
          const k = normId(nm);
          if (!k || k.length < 2) return;
          const icon = row.querySelector('img')?.src || '';
          const forFusion = /for\s*your\s*fusion/i.test(txt);
          const nmLow = nm.toLowerCase();
          const nmEsc = nmLow.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
          const nmWordRe = nmLow.length >= 3 ? new RegExp(`(?:^|[^a-z0-9])${nmEsc}(?:$|[^a-z0-9])`, 'i') : null;
          const warnHit = warnObjs.find((w) => w.itemKeys.includes(k) || w.low.startsWith(nmLow) || (nmWordRe && nmWordRe.test(w.low)));
          const labIt = cache.lab?.[k] || (row.dataset?.id ? cache.lab?.[normId(row.dataset.id)] : null);
          const isArchivedTxt = /\barchived\b/i.test(txt);
          const hasLockedText = txt.includes('🔒') || /\blocked\b|\bnot\s+unlocked\b|\bunowned\b|\bisn'?t\s+in\s+your\s+league\b|\bnot\s+in\s+your\s+league\b|\bbuy\s+in\s+(?:the\s+)?lab\b|\bunlock\s+in\s+(?:the\s+)?lab\b|\bnot\s+in\s+(?:your\s+)?lab\b|\bmissing\b|\bunavailable\b|\bneed(?:s)?\s+to\s+unlock\b/i.test(txt);
          const hasLockClassOrAttr = /\block|unowned|missing|unavailable/.test(String(row.className || '').toLowerCase())
            || !!row.querySelector('[class*="lock" i], [class*="unowned" i], [class*="missing" i], [aria-label*="lock" i], [title*="lock" i], img[src*="lock" i], img[alt*="lock" i]');
          const hasRedBadge = [...row.querySelectorAll('span, div, svg, button')].some((c) => {
            if (!c.offsetParent || c.children.length > 2) return false;
            const ct = (c.innerText || '').trim();
            const cst = getComputedStyle(c);
            const redStyled = isWarnRed(cst.backgroundColor) || isWarnRed(cst.color) || isWarnRed(cst.borderColor);
            if (!redStyled) return false;
            return ct === '!' || ct === '⚠' || /\blocked\b|\bnot\s+unlocked\b|\bleague\b|\blab\b|\bmissing\b|\bunavailable\b/i.test(ct);
          });
          const rowSt = getComputedStyle(row);
          const imgEl = row.querySelector('img');
          const imgSt = imgEl ? getComputedStyle(imgEl) : null;
          const isDimmedLocked = !isArchivedTxt && (parseFloat(rowSt.opacity) < 0.72 || /grayscale/i.test(rowSt.filter || '') || (imgSt && (parseFloat(imgSt.opacity) < 0.68 || /grayscale/i.test(imgSt.filter || ''))));
          const isLocked = !!warnHit || hasLockedText || hasLockClassOrAttr || hasRedBadge || isDimmedLocked || (labIt && !labIt.maxed && labIt.level === 0);
          const cm = /(\d[\d,]*)\s*(?:stardust|dust|polvo|星尘|✦)/i.exec(txt);
          const cost = (cm ? +cm[1].replace(/,/g, '') : 0) || labIt?.cost || 0;
          const ex = collectedMap.get(k);
          if (!ex) {
            collectedMap.set(k, { key: k, name: nm, kind, icon, owned: !isLocked, locked: isLocked, cost, forFusion, warnReason: warnHit ? warnHit.raw : '' });
          } else {
            if (icon && !ex.icon) ex.icon = icon;
            if (kind && kind !== 'item' && ex.kind === 'item') ex.kind = kind;
            if (forFusion) ex.forFusion = true;
            if (warnHit || isLocked) { ex.locked = true; ex.owned = false; if (warnHit && !ex.warnReason) ex.warnReason = warnHit.raw; }
            if (cost > 0 && !ex.cost) ex.cost = cost;
          }
        };

        // Find the container holding the item rows/cards below the category tabs & filter bar.
        // Do NOT reject containers based on br.top (when scrolled down, inner list br.top goes negative, and un-scrolled Fusions wrappers may start above listTop!);
        // instead filter each child card strictly below listTop and weight icon-bearing rows heavily so 3-item tabs (Fusions/Relics) always beat text-only filter bars!
        let rowList = [];
        try {
          let bestKids = [];
          let bestScore = -1;
          const boxes = listScroller ? [listScroller, ...listScroller.querySelectorAll('div, ul, ol, section')] : [...scope.querySelectorAll('div, ul, ol, section')];
          for (const box of boxes) {
            if (!box.offsetParent || box.closest('#pb-bot, #pb-league')) continue;
            const kids = [...box.children].filter((c) => {
              if (!c.offsetParent) return false;
              const cr = c.getBoundingClientRect();
              if (cr.top < catBottom - 4 || cr.bottom < listTop + 6 || cr.width < 64 || cr.height < 26 || cr.height > 340) return false;
              const ct = (c.innerText || '').trim();
              if (ct.length < 2 || /^pick\s+a\s+/i.test(ct)) return false;
              const hasIcon = !!c.querySelector('img, canvas');
              if (!hasIcon && (c.tagName === 'SELECT' || cr.height < 38 || BADGE_RE.test(ct.split(/\n/)[0].trim()))) return false;
              return true;
            });
            if (!kids.length) continue;
            const imgKids = kids.filter((c) => !!c.querySelector('img, canvas')).length;
            const score = imgKids * 20 + kids.length;
            if (score > bestScore) { bestScore = score; bestKids = kids; }
          }
          rowList = bestKids;
        } catch {}
        rowList.forEach(parseRow);
        return listScroller;
      };

      // Scan ALL 5 category tabs (Moves, Vitamins, Fusions, Items, Relics) for the currently active plan inside a Pokémon's build popup!
      const scanActivePlanAllCategories = (popup, monName, monKey, planName, isSelectedPlan, donePlan) => {
        if (!alive() || !popup || !popup.isConnected) { donePlan(); return; }
        const initTabs = findPopupCategoryTabsDOM(popup);
        if (initTabs.length < 3) {
          // Fallback for any other layout
          scrollHarvestBuild(popup, { partner: monName, partnerKey: monKey, planName, markSelected: isSelectedPlan, inPopup: true }, donePlan);
          return;
        }
        const origCatKind = (initTabs.find((t) => t.active) || initTabs[0]).kind;
        const targetKinds = initTabs.map((t) => t.kind);
        const startingAttack = readStartingAttackDOM(popup);
        const counts = {};
        initTabs.forEach((t) => { if (t.count) counts[t.kind] = t.count; });
        const collectedMap = new Map();
        const allWarnEntries = []; // { text, itemName, kind }
        let ci = 0;

        const scrollAndHarvestTab = (kind, catBottom, nextTab) => {
          if (!alive() || !popup.isConnected) { donePlan(); return; }
          const inPlanBtn = findInYourPlanFilterDOM(popup, catBottom);
          const inPlanRect = inPlanBtn ? inPlanBtn.getBoundingClientRect() : null;
          // 1) Read ALL red warning banner lines strictly between the category tabs (catBottom) and the sub-filter bar (inPlanRect.top)
          const warns = readPopupWarningsDOM(popup, catBottom, inPlanRect ? inPlanRect.top : 0, kind);
          warns.forEach((w) => {
            const lw = w.text.toLowerCase();
            if (!allWarnEntries.some((x) => x.text.toLowerCase() === lw)) allWarnEntries.push(w);
          });

          // 2) Click "In your plan" read-only radio filter pill if present so we read ONLY items in this plan
          const runListScroll = (inPlanOnly, filterBottom) => {
            if (!alive() || !popup.isConnected) { donePlan(); return; }
            const runUpgradePass = (doneUp) => {
              if (!upgradeLocked || !alive() || !popup.isConnected || kind === 'fusion' || buildUpgradeClicks >= MAX_BUILD_UPGRADES) { doneUp(); return; }
              // Strictly click ONLY explicit Unlock/Buy/Upgrade/Level Up <button> controls — NEVER click item rows/cards (which toggle items in/out of the user's build plan!)
              const tryDirect = () => {
                if (!alive() || !popup.isConnected || buildUpgradeClicks >= MAX_BUILD_UPGRADES) { doneUp(); return; }
                const directBtn = findSafeUpgradeBtn(popup, 0);
                if (directBtn) {
                  const lbl = (directBtn.innerText || '').replace(/\s+/g, ' ').trim();
                  try { directBtn.click(); } catch {}
                  buildUpgradeClicks++;
                  log(`🔧 Build upgrade (${kind}): ${lbl}`);
                  setTimeout(tryDirect, 260);
                  return;
                }
                doneUp();
              };
              tryDirect();
            };

            runUpgradePass(() => {
              const scroller = harvestPopupCategoryListDOM(popup, catBottom, filterBottom, kind, inPlanOnly, warns, collectedMap);
              if (!scroller) { nextTab(); return; }
              const origTop = scroller.scrollTop;
              let pos = 0, hops = 0;
              const stepH = Math.max(120, Math.floor(scroller.clientHeight * 0.78));
              const tickS = () => {
                if (!alive() || !scroller.isConnected) {
                  try { scroller.scrollTop = origTop; } catch {}
                  nextTab(); return;
                }
                scroller.scrollTop = pos;
                setTimeout(() => {
                  if (!alive()) { donePlan(); return; }
                  runUpgradePass(() => {
                    if (!alive()) { donePlan(); return; }
                    harvestPopupCategoryListDOM(popup, catBottom, filterBottom, kind, inPlanOnly, warns, collectedMap);
                    const maxTop = scroller.scrollHeight - scroller.clientHeight;
                    if (pos >= maxTop - 2 || hops >= 80) {
                      try { scroller.scrollTop = origTop; } catch {}
                      nextTab(); return;
                    }
                    pos = Math.min(maxTop, pos + stepH);
                    hops++;
                    tickS();
                  });
                }, 55);
              };
              tickS();
            });
          };

          if (inPlanBtn) {
            const filterBottom = inPlanRect.bottom;
            // "In your plan" is a radio filter pill next to "All" / "Archived" — ALWAYS click it so we never miss it on Vitamins/Fusions/Items/Relics!
            try { inPlanBtn.click(); } catch {}
            setTimeout(() => runListScroll(true, filterBottom), 180);
          } else {
            runListScroll(false, 0);
          }
        };

        const stepCat = () => {
          if (!alive() || !popup.isConnected || ci >= targetKinds.length) {
            // Pass A: Match EVERY warning line against EVERY collected item by word-boundary match so multi-item error lines lock ALL mentioned items!
            for (const w of allWarnEntries) {
              const wLow = w.text.toLowerCase();
              for (const it of collectedMap.values()) {
                if (w.kind && it.kind && w.kind !== it.kind) continue;
                const iLow = it.name.toLowerCase();
                if (iLow.length < 3) continue;
                const esc = iLow.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                if (new RegExp(`(?:^|[^a-z0-9])${esc}(?:$|[^a-z0-9])`, 'i').test(wLow)) {
                  it.locked = true;
                  it.owned = false;
                  if (!it.warnReason) it.warnReason = w.text;
                }
              }
            }
            // Pass B: Register any warned-about missing items that did NOT appear in the list (deduped against collectedMap!)
            for (const w of allWarnEntries) {
              for (const rawNm of (w.itemNames || [])) {
                const cleanNm = cleanBuildItemName(rawNm);
                const wk = normId(cleanNm);
                if (!wk || wk.length < 2) continue;
                const existing = collectedMap.get(wk) || [...collectedMap.values()].find((it) => {
                  const ik = normId(it.name);
                  return ik === wk || (ik.length >= 4 && wk.length >= 4 && (ik.startsWith(wk) || wk.startsWith(ik)));
                });
                if (existing) {
                  existing.locked = true;
                  existing.owned = false;
                  if (!existing.warnReason) existing.warnReason = w.text;
                } else {
                  const wKind = w.kind || (/taught by/i.test(w.text) ? 'move' : 'item');
                  collectedMap.set(wk, { key: wk, name: cleanNm, kind: wKind, icon: '', owned: false, locked: true, cost: cache.lab?.[wk]?.cost || 0, forFusion: false, warnReason: w.text });
                }
              }
            }
            const finalName = planName || 'Selected Plan';
            upsertBuild(cache, {
              id: finalName,
              name: finalName,
              partner: monName,
              partnerKey: monKey,
              startingAttack,
              warnings: allWarnEntries.map((w) => w.text),
              replaceWarnings: !upgradeLocked,
              counts,
              selected: isSelectedPlan,
              items: [...collectedMap.values()],
              replaceItems: !upgradeLocked && collectedMap.size > 0,
              stateOnly: !!upgradeLocked,
              domScanned: !upgradeLocked,
            });
            // Restore original category tab cleanly (re-query live DOM)
            const restoreTab = findPopupCategoryTabsDOM(popup).find((t) => t.kind === origCatKind);
            if (restoreTab?.el?.isConnected) {
              try { restoreTab.el.click(); } catch {}
            }
            setTimeout(donePlan, 90);
            return;
          }
          const wantKind = targetKinds[ci++];
          // Always re-query live category tabs (in case React re-rendered the DOM) and ALWAYS click the target radio tab!
          const liveTab = findPopupCategoryTabsDOM(popup).find((t) => t.kind === wantKind);
          if (!liveTab?.el?.isConnected) { stepCat(); return; }
          if (liveTab.count) counts[liveTab.kind] = liveTab.count;
          if (onProgress) try { onProgress(`Scanning ${monName || 'build'} · ${wantKind}…`); } catch {}
          try { liveTab.el.click(); } catch {}
          setTimeout(() => {
            const refreshedTab = findPopupCategoryTabsDOM(popup).find((t) => t.kind === wantKind) || liveTab;
            const catBottom = refreshedTab.el.isConnected ? refreshedTab.el.getBoundingClientRect().bottom : liveTab.rect.bottom;
            scrollAndHarvestTab(wantKind, catBottom, stepCat);
          }, 220);
        };
        stepCat();
      };

      const scanPopupOrView = (viewRoot, monName, monKey, inPopup, doneMon) => {
        if (!alive() || !viewRoot) { doneMon(); return; }
        const exactMonName = readPopupPokemonName(viewRoot, monName) || monName;
        const exactMonKey = normId(exactMonName || monKey);

        // If this is the exact PokéBonk build plan popup (has Moves/Vitamins/Fusions/Items/Relics tabs),
        // switch ONLY plans between "Active plan" and "+ New" and scan all 5 category tabs cleanly (never clicking icons in summary boxes!)
        const catTabs = findPopupCategoryTabsDOM(viewRoot);
        if (catTabs.length >= 3) {
          const catTop = catTabs[0].rect?.top || 0;
          const getLivePopup = () => (viewRoot?.isConnected ? viewRoot : (findVisibleBuildPopups().find((p) => findPopupCategoryTabsDOM(p).length >= 3) || viewRoot));
          const initPlanRow = findPopupPlanRowDOM(getLivePopup(), catTop);
          const origPlanName = initPlanRow.activeItem?.name || 'Selected Plan';
          const origPlanIdx = initPlanRow.items.findIndex((p) => p === initPlanRow.activeItem);
          const otherPlans = initPlanRow.items
            .map((p, idx) => ({ name: p.name, idx }))
            .filter((p) => p.idx !== origPlanIdx);
          const clickLivePlan = (planName, planIdx) => {
            const pop = getLivePopup();
            const liveRow = findPopupPlanRowDOM(pop, catTop);
            const match = liveRow.items.find((p) => p.name === planName) || liveRow.items[planIdx] || null;
            if (!match?.el?.isConnected) return false;
            const target = match.el.querySelector?.('button, [role="tab"], [role="button"]') || match.el;
            try {
              const r = target.getBoundingClientRect();
              const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
              const evOpts = { bubbles: true, cancelable: true, view: window, button: 0, buttons: 1, clientX: cx, clientY: cy };
              try { target.dispatchEvent(new PointerEvent('pointerdown', { ...evOpts, pointerId: 1, isPrimary: true })); } catch {}
              try { target.dispatchEvent(new MouseEvent('mousedown', evOpts)); } catch {}
              try { target.dispatchEvent(new PointerEvent('pointerup', { ...evOpts, pointerId: 1, isPrimary: true, buttons: 0 })); } catch {}
              try { target.dispatchEvent(new MouseEvent('mouseup', { ...evOpts, buttons: 0 })); } catch {}
              target.click();
              return true;
            } catch { return false; }
          };
          // When upgrading locked items for a specific build plan (pre-run Complete Build), focus ONLY that target plan!
          if (upgradeLocked) {
            const wantPl = targetPlanKey ? initPlanRow.items.map((p, idx) => ({ name: p.name, idx })).find((p) => normId(p.name) === targetPlanKey) : null;
            if (wantPl && wantPl.idx !== origPlanIdx && clickLivePlan(wantPl.name, wantPl.idx)) {
              setTimeout(() => {
                const popAfter = getLivePopup();
                if (!alive() || !popAfter?.isConnected) { doneMon(); return; }
                scanActivePlanAllCategories(popAfter, exactMonName, exactMonKey, wantPl.name, false, doneMon);
              }, 300);
            } else {
              scanActivePlanAllCategories(getLivePopup(), exactMonName, exactMonKey, origPlanName, true, doneMon);
            }
            return;
          }
          // 1) Scan the active/selected plan FIRST (markSelected: true)
          scanActivePlanAllCategories(getLivePopup(), exactMonName, exactMonKey, origPlanName, true, () => {
            const pop1 = getLivePopup();
            if (!alive() || !pop1?.isConnected) { doneMon(); return; }
            if (!otherPlans.length) { doneMon(); return; }
            let pi = 0;
            const stepP = () => {
              const popNow = getLivePopup();
              if (!alive() || !popNow?.isConnected || pi >= otherPlans.length) {
                clickLivePlan(origPlanName, origPlanIdx);
                setTimeout(doneMon, 180);
                return;
              }
              const pl = otherPlans[pi++];
              if (!clickLivePlan(pl.name, pl.idx)) { stepP(); return; }
              setTimeout(() => {
                const popAfter = getLivePopup();
                if (!alive() || !popAfter?.isConnected) { doneMon(); return; }
                scanActivePlanAllCategories(popAfter, exactMonName, exactMonKey, pl.name, false, () => setTimeout(stepP, 100));
              }, 320);
            };
            stepP();
          });
          return;
        }

        // Generic fallback for any other layout (skip structural harvesting during pre-run upgradeLocked pass so scanned items are never altered)
        if (upgradeLocked) { doneMon(); return; }
        const monPicker = inPopup ? null : findBuildMonPickerDOM(viewRoot, cache);
        const planCtrl = findBuildPlanControlsDOM(viewRoot, monPicker);
        const origPlan = planCtrl.activeItem;
        scrollHarvestBuild(viewRoot, { partner: exactMonName, partnerKey: exactMonKey, planName: origPlan?.name || '', markSelected: true, inPopup }, () => {
          if (!alive()) { doneMon(); return; }
          const others = planCtrl.items.filter((p) => p !== origPlan);
          if (!others.length) { doneMon(); return; }
          let pi = 0;
          const stepP = () => {
            if (!alive() || pi >= others.length) {
              if (origPlan) selectOption(planCtrl, origPlan);
              setTimeout(doneMon, 100);
              return;
            }
            const pl = others[pi++];
            selectOption(planCtrl, pl);
            setTimeout(() => {
              if (!alive()) { doneMon(); return; }
              scrollHarvestBuild(viewRoot.isConnected ? viewRoot : (findOpenedMonBuildView(exactMonName, cache) || viewRoot), { partner: exactMonName, partnerKey: exactMonKey, planName: pl.name, markSelected: false, inPopup }, () => setTimeout(stepP, 70));
            }, 150);
          };
          stepP();
        });
      };

      // Click one Pokémon/build card -> wait for its popup/view -> scan it -> close popup with Esc/Close
      const openScanAndCloseMon = (picker, mon, shouldCloseAfter, cb) => {
        if (!alive()) { cb(); return; }
        const beforePopups = new Set(findVisibleBuildPopups());
        const hadPicker = (picker?.items?.length || 0) >= 1;
        if (!selectOption(picker, mon)) { cb(); return; }
        // Poll up to ~750ms for the build popup (or sub-view) to appear
        let tries = 8;
        const waitPopup = () => {
          if (!alive()) { cb(); return; }
          const newPop = findVisibleBuildPopups().find((p) => !beforePopups.has(p));
          const listHid = hadPicker && !(findBuildMonPickerDOM(findBuildContainer() || document, cache)?.items?.length >= 1);
          if (newPop || listHid || tries <= 0) {
            const viewRoot = newPop || findOpenedMonBuildView(mon.name, cache) || findBuildContainer();
            const isPopup = !!newPop || listHid;
            scanPopupOrView(viewRoot, mon.name, mon.key, isPopup, () => {
              if (!alive()) { cb(); return; }
              if (shouldCloseAfter && isPopup) {
                closeOpenedPopup(newPop || null, beforePopups, hadPicker, cb);
              } else {
                cb();
              }
            });
            return;
          }
          tries--;
          setTimeout(waitPopup, 90);
        };
        setTimeout(waitPopup, 140);
      };

      let pinnedMonContainer = null;

      const runInside = () => {
        if (!alive()) { onDone(false); return; }
        const root = findBuildContainer();
        const ensureWithBuild = (next) => {
          if (!alive()) return;
          // Pin the exact Pokémon list container BEFORE clicking "With a build" (while all Pokémon are visible),
          // so even if "With a build" shrinks the list to 0 or 1 Pokémon, we keep targeting the real Pokémon list — never a menu/filter bar!
          const prePk = findBuildMonPickerDOM(findBuildContainer() || document, cache);
          if (prePk?.container && prePk.items?.length >= 2) pinnedMonContainer = prePk.container;
          const wb = findWithBuildFilterDOM(findBuildContainer() || document) || findWithBuildFilterDOM(document);
          const wbActive = wb && (isElemActive(wb) || wb.getAttribute?.('aria-checked') === 'true' || wb.checked === true || !!wb.querySelector?.('input[type="checkbox"]:checked'));
          if (wb && !wbActive) {
            try { wb.click(); } catch {}
            setTimeout(() => { if (alive()) next(); }, 300);
            return;
          }
          next();
        };
        // Always stay on "My Builds" (never switch to Rental); if currently on Rental, click "My Builds" once first
        const myTab = findMyBuildsTabDOM(root || document) || findMyBuildsTabDOM(document);
        if (myTab && !isElemActive(myTab)) {
          try { myTab.click(); } catch {}
          setTimeout(() => { if (alive()) ensureWithBuild(runOnMyBuilds); }, 280);
          return;
        }
        ensureWithBuild(runOnMyBuilds);
      };

      const runOnMyBuilds = () => {
        if (!alive()) { onDone(false); return; }
        const root = findBuildContainer();
        const getLivePicker = () => findBuildMonPickerDOM(findBuildContainer() || document, cache, pinnedMonContainer);

        // Mode 1: Scan ONLY the active Pokémon
        if (activeOnly) {
          // If a Pokémon build popup is already open right now, scan it directly without closing it
          const openPops = findVisibleBuildPopups();
          const topPop = openPops[openPops.length - 1];
          const livePicker = getLivePicker();
          if (topPop && (!livePicker || !topPop.contains(livePicker.container))) {
            const curMon = detectActiveBuildMon(topPop, cache, null);
            if (typeof onProgress === 'function') onProgress(`Builds: ${curMon.name || 'Active Pokémon'}`);
            scanPopupOrView(topPop, curMon.name, curMon.key, true, () => {
              saveLeagueCache(cache); render();
              onDone(Object.keys(cache.builds || {}).length > 0);
            });
            return;
          }
          // Otherwise on the "My Builds" list: open the active/selected Pokémon -> scan its popup -> press Esc/Close
          const wantKey = normId(cfg.targetBuildMon || '');
          const pickItem = livePicker?.activeItem
            || (wantKey && livePicker?.items.find((m) => m.key === wantKey || normId(m.name) === wantKey))
            || livePicker?.items.find((m) => !m.locked)
            || null;
          if (pickItem && livePicker) {
            if (typeof onProgress === 'function') onProgress(`Builds: ${pickItem.name}`);
            openScanAndCloseMon(livePicker, pickItem, true, () => {
              saveLeagueCache(cache); render();
              onDone(Object.keys(cache.builds || {}).length > 0);
            });
            return;
          }
          const curMon = detectActiveBuildMon(root || document, cache, livePicker);
          if (typeof onProgress === 'function') onProgress(`Builds: ${curMon.name || 'Active Pokémon'}`);
          scanPopupOrView(root || findOpenedMonBuildView(curMon.name, cache), curMon.name, curMon.key, false, () => {
            saveLeagueCache(cache); render();
            onDone(Object.keys(cache.builds || {}).length > 0);
          });
          return;
        }

        // Mode 2: Scan ALL Pokémon in "My Builds" (open each element/Pokémon -> scan popup -> Esc/Close -> next, scrolling list for more)
        const initialPicker = getLivePicker();
        if (!initialPicker || !initialPicker.items.length) {
          // 0 Pokémon left under "With a build" — stop cleanly without clicking any outer filter buttons!
          log('Builds: 0 Pokémon with a build found');
          saveLeagueCache(cache); render();
          onDone(false);
          return;
        }
        const listScroller = initialPicker.scroller || findAchScroller(root || initialPicker.container);
        const origScrollTop = listScroller ? listScroller.scrollTop : 0;
        // Always scroll to the very top first so scanning starts strictly at the 0th element in the list
        if (listScroller && listScroller.scrollTop > 0) { try { listScroller.scrollTop = 0; } catch {} }
        const tgtK = normId(targetMonKey || '');
        const visited = new Set();
        const collectTargets = (pk) => {
          if (!pk?.items?.length) return [];
          if (tgtK) return pk.items.filter((m) => (m.key === tgtK || normId(m.name) === tgtK) && !visited.has(m.key));
          const unlocked = pk.items.filter((m) => !m.locked);
          const pool = unlocked.length ? unlocked : pk.items;
          return pool.filter((m) => !visited.has(m.key));
        };
        let doneCount = 0;
        let scrollAdvances = 0;

        const finishAllMons = () => {
          if (listScroller && listScroller.isConnected) { try { listScroller.scrollTop = origScrollTop; } catch {} }
          saveLeagueCache(cache); render();
          onDone(Object.keys(cache.builds || {}).length > 0);
        };

        const stepNextMon = () => {
          if (!alive() || document.querySelector('button.mm-item.play')?.offsetParent) { finishAllMons(); return; }
          // Ensure we stayed on "My Builds" (never Rental)
          const myTab = findMyBuildsTabDOM(document);
          if (myTab && !isElemActive(myTab)) { try { myTab.click(); } catch {} setTimeout(stepNextMon, 260); return; }
          const livePicker = getLivePicker();
          if (!livePicker || !livePicker.items.length) { finishAllMons(); return; }
          const remaining = collectTargets(livePicker);
          if (!remaining.length) {
            // If the list is scrollable, scroll down to reveal any offscreen/virtualized Pokémon cards before finishing
            const scr = livePicker.scroller || listScroller;
            if (scr && scr.isConnected && scrollAdvances < 25) {
              const prevTop = scr.scrollTop;
              const maxTop = scr.scrollHeight - scr.clientHeight;
              if (prevTop < maxTop - 8) {
                scrollAdvances++;
                scr.scrollTop = Math.min(maxTop, prevTop + Math.max(120, Math.floor(scr.clientHeight * 0.75)));
                if (scr.scrollTop > prevTop + 2) {
                  setTimeout(stepNextMon, 160);
                  return;
                }
              }
            }
            finishAllMons();
            return;
          }
          if (doneCount >= 90) { finishAllMons(); return; }
          const mon = remaining[0];
          visited.add(mon.key);
          doneCount++;
          const estTotal = Math.max(doneCount + remaining.length - 1, doneCount);
          if (typeof onProgress === 'function') onProgress(`Builds: ${mon.name} (${doneCount}/${estTotal})`);
          openScanAndCloseMon(livePicker, mon, true, () => {
            if (!alive()) { finishAllMons(); return; }
            if (doneCount % 3 === 0) { saveLeagueCache(cache); render(); }
            setTimeout(stepNextMon, 120);
          });
        };
        setTimeout(stepNextMon, listScroller && origScrollTop > 0 ? 140 : 20);
      };

      const subBtn = findBuildsSubscreenBtn(document);
      if (!findBuildContainer() && subBtn && !isElemActive(subBtn)) {
        try { subBtn.click(); } catch {}
        setTimeout(runInside, 500);
        return;
      }
      runInside();
    };

    // Throttled async full-UI refresher for live scanning (updates the real Planner UI smoothly every ~220ms without blocking card clicks!)
    let liveScanInfo = null;                     // { done, total, lastName } while scanning League
    let scanRenderTimer = 0;
    let lastScanRenderAt = 0;
    const scheduleScanRenderAsync = (done, total, lastName = '') => {
      liveScanInfo = { done, total, lastName };
      const bg = L('pbl-badge');
      const pct = total > 0 ? Math.min(100, Math.round((done / total) * 100)) : 0;
      if (bg) bg.textContent = `League ${done}/${total} (${pct}%)`;
      const now = performance.now();
      const wait = Math.max(0, 220 - (now - lastScanRenderAt));
      if (scanRenderTimer) return;
      scanRenderTimer = setTimeout(() => {
        scanRenderTimer = 0;
        if (scanning !== 'league' && scanning !== 'all') return;
        const raf = typeof requestAnimationFrame === 'function' ? requestAnimationFrame : (fn) => setTimeout(fn, 0);
        raf(() => {
          lastScanRenderAt = performance.now();
          try { render(); } catch {}
        });
      }, wait);
    };

    // Event-driven League card click helper: resolves immediately after DOM mutation settles (18ms) or 60ms cap for non-mutating cards (~2-3x faster!)
    const clickCardAndWait = (card, alive, cb) => {
      let done = false;
      let mo = null;
      let maxT = null;
      let settleT = null;
      const finish = () => {
        if (done) return;
        done = true;
        if (maxT) clearTimeout(maxT);
        if (settleT) clearTimeout(settleT);
        if (mo) { try { mo.disconnect(); } catch {} mo = null; }
        if (alive()) cb();
      };
      try {
        mo = new MutationObserver((muts) => {
          if (done) return;
          for (const m of muts) {
            if (m.target && m.target.closest?.('#pb-bot, #pb-league')) continue;
            if (!settleT) settleT = setTimeout(finish, 18);
            break;
          }
        });
        mo.observe(document.body, { childList: true, subtree: true, characterData: true });
      } catch {}
      try {
        if (card.isConnected) {
          card.scrollIntoView({ block: 'nearest' });
          card.click();
        }
      } catch {}
      maxT = setTimeout(finish, 60);
    };

    // Shared menu navigation helpers used by Scan All Screens and every individual manual Auto-Scan button
    const isVisMenuBtn = (b) => {
      if (!b || b.disabled || b.closest?.('#pb-bot, #pb-league')) return false;
      if (b.offsetParent !== null) return true;
      try { const r = b.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(b).display !== 'none' && getComputedStyle(b).visibility !== 'hidden'; } catch { return false; }
    };
    const isOnMainMenu = () => isVisMenuBtn(document.querySelector('button.mm-item.play'));
    const findMenuNavBtn = (re) => [...document.querySelectorAll('button, [role="button"]')].find((b) => isVisMenuBtn(b) && re.test((b.innerText || '').replace(/\n/g, ' ').trim()));
    const findMenuBackBtn = () => [...document.querySelectorAll('button, [role="button"]')].find((b) => {
      if (!isVisMenuBtn(b)) return false;
      const t = (b.innerText || '').trim();
      const aria = (b.getAttribute('aria-label') || '').trim();
      const cls = String(b.className || '').toLowerCase();
      if (/start|launch|play|empezar|出发/i.test(t)) return false;
      return /^([←‹<]\s*)?(back|menu|main menu|close|exit|volver|menú|cerrar|返回|主菜单|关闭|✕|×|←)$/i.test(t) || /^(back|close|exit)$/i.test(aria) || /\bback\b|\bclose\b/.test(cls);
    });
    const navigateToMainMenu = (alive, cb, tries = 7) => {
      if (!alive()) return;
      if (isOnMainMenu()) { setTimeout(() => { if (alive()) cb(); }, 220); return; }
      if (tries <= 0) { cb(); return; }
      const bk = findMenuBackBtn();
      if (bk) { try { bk.click(); } catch {} setTimeout(() => navigateToMainMenu(alive, cb, tries - 1), 480); }
      else {
        try { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true })); } catch {}
        setTimeout(() => navigateToMainMenu(alive, cb, tries - 1), 380);
      }
    };
    const isOnTargetScreen = (kind) => {
      if (isOnMainMenu()) return false;
      if (kind === 'league') return findLeagueCardsDOM().length >= 3;
      if (kind === 'ach') return !!findAchContainer() || findAchCardsDOM().length >= 2;
      if (kind === 'builds') return !isAchScreenOpen() && !isLabScreenOpen() && (isBuildScreenOpen() || findVisibleBuildPopups().length > 0 || !!findBuildsSubscreenBtn(document));
      if (kind === 'lab') return !!findLabContainer();
      return false;
    };
    // Ensure we are on the required screen before running a manual scan:
    // 1) Already on the right screen -> proceed immediately
    // 2) On Main Menu -> navigate directly to the target screen
    // 3) On any other screen -> return to Main Menu first, then navigate to the target screen
    const ensureOnScreen = (kind, alive, onReady, onFail) => {
      if (!alive()) return;
      if (isOnTargetScreen(kind)) { onReady(); return; }
      const openFromMain = () => {
        if (!alive()) return;
        if (isOnTargetScreen(kind)) { onReady(); return; }
        if (kind === 'league') {
          const directLeague = findMenuNavBtn(/the\s*league|\bleague\b|\bliga\b|联盟/i);
          if (directLeague) {
            try { directLeague.click(); } catch {}
            setTimeout(() => { if (!alive()) return; if (findLeagueCardsDOM().length >= 1) onReady(); else onFail(); }, 600);
            return;
          }
          const playBtn = document.querySelector('button.mm-item.play');
          if (!playBtn || !isVisMenuBtn(playBtn)) { onFail(); return; }
          try { playBtn.click(); } catch {}
          const waitForClassic = (tries = 14) => {
            if (!alive()) return;
            const classicBtn = [...document.querySelectorAll('.mh-pill')].find((b) => isVisMenuBtn(b) && /经典模式|clásico|classic/i.test((b.innerText || '').replace(/\n/g, ' ')) && !/ranked|clasificatoria|排位|co-?op|duel/i.test(b.innerText || ''));
            if (!classicBtn) {
              if (tries > 0) { setTimeout(() => waitForClassic(tries - 1), 250); return; }
              if (findLeagueCardsDOM().length >= 1) onReady(); else onFail();
              return;
            }
            setTimeout(() => {
              if (!alive()) return;
              try { if (classicBtn.isConnected) classicBtn.click(); } catch {}
              const waitForCards = (ctries = 14) => {
                if (!alive()) return;
                if (findLeagueCardsDOM().length >= 3) { setTimeout(() => { if (alive()) onReady(); }, 300); return; }
                if (ctries === 11) {
                  const stillPill = [...document.querySelectorAll('.mh-pill')].find((b) => isVisMenuBtn(b) && /经典模式|clásico|classic/i.test((b.innerText || '').replace(/\n/g, ' ')) && !/ranked|clasificatoria|排位|co-?op|duel/i.test(b.innerText || ''));
                  if (stillPill) { try { stillPill.click(); } catch {} }
                }
                if (ctries > 0) { setTimeout(() => waitForCards(ctries - 1), 250); return; }
                const openRoster = [...document.querySelectorAll('button')].find((b) => isVisMenuBtn(b) && !b.classList.contains('red') && /league|roster|starter|partner|select|choose|pok[eé]mon|next|continue/i.test(b.innerText || '') && !/start|launch|play|empezar|出发/i.test(b.innerText || ''));
                if (openRoster) {
                  try { openRoster.click(); } catch {}
                  setTimeout(() => { if (!alive()) return; if (findLeagueCardsDOM().length >= 1) onReady(); else onFail(); }, 700);
                } else if (findLeagueCardsDOM().length >= 1) {
                  onReady();
                } else {
                  onFail();
                }
              };
              setTimeout(() => waitForCards(14), 300);
            }, 350);
          };
          setTimeout(() => waitForClassic(14), 450);
          return;
        }
        if (kind === 'ach') {
          const btn = findMenuNavBtn(/achievements?|logros?|成就/i);
          if (!btn) { onFail(); return; }
          try { btn.click(); } catch {}
          setTimeout(() => { if (!alive()) return; if (findAchContainer() || findAchCardsDOM().length >= 2) onReady(); else onFail(); }, 600);
          return;
        }
        if (kind === 'builds') {
          const bBtn = findMenuNavBtn(/\bbuilds?\b|build\s*plans?|build\s*planner|构筑|配装/i) || findBuildsSubscreenBtn(document);
          if (!bBtn) { onFail(); return; }
          try { bBtn.click(); } catch {}
          setTimeout(() => { if (!alive()) return; if (isBuildScreenOpen() || !!findBuildsSubscreenBtn(document)) onReady(); else onFail(); }, 600);
          return;
        }
        if (kind === 'lab') {
          const btn = findMenuNavBtn(/\blab\b|laboratory|laboratorio|research|实验室|upgrades?/i);
          if (!btn) { onFail(); return; }
          try { btn.click(); } catch {}
          setTimeout(() => { if (!alive()) return; if (findLabContainer()) onReady(); else onFail(); }, 600);
          return;
        }
        onFail();
      };
      if (isOnMainMenu()) openFromMain();
      else navigateToMainMenu(alive, openFromMain);
    };

    // Shared Choose Map navigator + harvester used by BOTH Scan All Screens and Scan Maps (Desktop & Mobile).
    // Handles browse-only League (no .ls-go) by returning to Main Menu -> Play -> Classic -> Choose Starter -> Choose Map with polling.
    const findChooseStarterBtn = () => [...document.querySelectorAll('button.ls-go, button')].find((b) =>
      isVisMenuBtn(b) && !b.disabled && !b.closest('#pb-bot, #pb-league')
      && (b.classList.contains('ls-go') || /i\s+choose|choose\s+you|elegir|te\s+elijo|就决定是你|选择伙伴/i.test((b.innerText || '').trim()))
    );
    const hasClassicStarterSelect = () => !!(findChooseStarterBtn() || [...document.querySelectorAll('button.ls-go')].some((b) => {
      if (!b || b.closest('#pb-bot, #pb-league')) return false;
      try { const r = b.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(b).display !== 'none'; } catch { return false; }
    }));
    const openChooseMapScreen = (alive, onReady, onFail) => {
      if (!alive()) return;
      const waitForMaps = (tries = 16) => {
        if (!alive()) return;
        if (state.harvestVisibleMaps?.()) { onReady(); return; }
        if (tries <= 0) { onFail('Choose Map screen did not open'); return; }
        setTimeout(() => waitForMaps(tries - 1), 240);
      };
      const clickStarterAndGo = () => {
        if (!alive()) return;
        if (state.harvestVisibleMaps?.()) { onReady(); return; }
        const goBtn = findChooseStarterBtn();
        if (goBtn) {
          try { goBtn.scrollIntoView?.({ block: 'nearest', inline: 'nearest' }); } catch {}
          try { goBtn.click(); } catch {}
          setTimeout(() => waitForMaps(16), 300);
          return;
        }
        const cards = findLeagueCardsDOM();
        const unl = cards.find((c) => !isLeagueCardElLocked(c) && !isLeagueCardElEligible(c, false)) || cards.find((c) => !isLeagueCardElLocked(c));
        if (unl) {
          try { unl.scrollIntoView?.({ block: 'nearest', inline: 'nearest' }); } catch {}
          try { unl.click(); } catch {}
          setTimeout(() => {
            if (!alive()) return;
            const gb = findChooseStarterBtn();
            if (gb) {
              try { gb.scrollIntoView?.({ block: 'nearest', inline: 'nearest' }); } catch {}
              try { gb.click(); } catch {}
              setTimeout(() => waitForMaps(16), 300);
            } else {
              onFail('Starter confirm button not found');
            }
          }, 340);
          return;
        }
        onFail('No unlocked starter found');
      };

      // 1) Already on Choose Map screen
      if (state.harvestVisibleMaps?.()) { onReady(); return; }
      // 2) Already on Classic Starter Select screen (has .ls-go, NOT browse-only The League)
      if (hasClassicStarterSelect()) { clickStarterAndGo(); return; }
      // 3) Navigate from Main Menu -> Play -> Classic -> Choose Starter -> Choose Map (with polling for mobile transitions)
      navigateToMainMenu(alive, () => {
        if (!alive()) return;
        if (state.harvestVisibleMaps?.()) { onReady(); return; }
        if (hasClassicStarterSelect()) { clickStarterAndGo(); return; }
        const playBtn = document.querySelector('button.mm-item.play') || findMenuNavBtn(/^(?:play|jugar|开始|start)$/i);
        if (!playBtn || !isVisMenuBtn(playBtn)) { onFail('Main Menu Play button not found'); return; }
        try { playBtn.click(); } catch {}
        const waitModeHub = (tries = 16) => {
          if (!alive()) return;
          if (state.harvestVisibleMaps?.()) { onReady(); return; }
          if (hasClassicStarterSelect()) { clickStarterAndGo(); return; }
          const cls = [...document.querySelectorAll('.mh-pill, button')].find((b) =>
            isVisMenuBtn(b) && /经典模式|cl[aá]sico|classic/i.test((b.innerText || '').replace(/\n/g, ' '))
            && !/ranked|clasificatoria|排位|co-?op|duel/i.test(b.innerText || '')
          );
          if (cls) {
            try { cls.scrollIntoView?.({ block: 'nearest', inline: 'nearest' }); } catch {}
            try { cls.click(); } catch {}
            const waitAfterClassic = (ctries = 16) => {
              if (!alive()) return;
              if (state.harvestVisibleMaps?.()) { onReady(); return; }
              if (hasClassicStarterSelect()) { setTimeout(clickStarterAndGo, 220); return; }
              if (ctries === 12) {
                const stillCls = [...document.querySelectorAll('.mh-pill, button')].find((b) =>
                  isVisMenuBtn(b) && /经典模式|cl[aá]sico|classic/i.test((b.innerText || '').replace(/\n/g, ' '))
                  && !/ranked|clasificatoria|排位|co-?op|duel/i.test(b.innerText || '')
                );
                if (stillCls) { try { stillCls.click(); } catch {} }
              }
              if (ctries > 0) { setTimeout(() => waitAfterClassic(ctries - 1), 250); return; }
              onFail('Starter Select did not open after Classic');
            };
            setTimeout(() => waitAfterClassic(16), 300);
            return;
          }
          if (tries > 0) { setTimeout(() => waitModeHub(tries - 1), 250); return; }
          onFail('Classic mode button not found after Play');
        };
        setTimeout(() => waitModeHub(16), 350);
      });
    };
    const harvestAllMapsAndRegions = (alive, onStage, onDone) => {
      if (!alive()) return;
      const first = state.harvestVisibleMaps?.();
      if (!first) { onDone('Choose Map screen not found'); return; }
      const tabs = first.regionTabs || [];
      const origKey = first.activeRegion?.key || tabs[0]?.key || '';
      const toVisit = tabs.length ? tabs.map((t) => t.key) : [origKey || 'kanto'];
      let idx = 0;
      const stepReg = () => {
        if (!alive() || idx >= toVisit.length) {
          if (origKey) {
            const cur = state.harvestVisibleMaps?.();
            const origTab = cur?.regionTabs?.find((t) => t.key === origKey && !t.active);
            if (origTab?.el?.isConnected) { try { origTab.el.click(); } catch {} }
          }
          onDone('');
          return;
        }
        const wantKey = toVisit[idx++];
        if (typeof onStage === 'function') onStage(`Maps (${titleCase(wantKey)})`);
        const cur = state.harvestVisibleMaps?.();
        const tb = cur?.regionTabs?.find((t) => t.key === wantKey);
        if (tb?.el?.isConnected && !tb.active) {
          try { tb.el.scrollIntoView?.({ block: 'nearest', inline: 'nearest' }); } catch {}
          try { tb.el.click(); } catch {}
        }
        setTimeout(() => {
          if (!alive()) return;
          const hReg = state.harvestVisibleMaps?.(wantKey);
          const pills = (hReg?.mapList || []).filter((x) => x.el?.isConnected);
          let pi = 0;
          const stepPill = () => {
            if (!alive() || pi >= pills.length) {
              saveLeagueCache(cache); render();
              setTimeout(stepReg, 140);
              return;
            }
            const mp = pills[pi++];
            try { mp.el.scrollIntoView?.({ block: 'nearest', inline: 'nearest' }); } catch {}
            try { mp.el.click(); } catch {}
            setTimeout(() => {
              if (!alive()) return;
              const getUnlockedTiers = () => [...document.querySelectorAll('.rg-tier')].filter((t) => isVisMenuBtn(t) && !t.classList?.contains('locked') && !t.disabled);
              const initTiers = getUnlockedTiers();
              const origTierIdx = initTiers.findIndex((t) => t.classList?.contains('on'));
              const totalTiers = initTiers.length;
              let ti = 0;
              const stepTier = () => {
                if (!alive() || ti >= totalTiers) {
                  const endTiers = getUnlockedTiers();
                  if (origTierIdx >= 0 && endTiers[origTierIdx] && !endTiers[origTierIdx].classList?.contains('on')) {
                    try { endTiers[origTierIdx].click(); } catch {}
                  }
                  stepPill();
                  return;
                }
                const curTiers = getUnlockedTiers();
                const tr = curTiers[ti++];
                if (tr?.isConnected && !tr.classList?.contains('on')) {
                  try { tr.scrollIntoView?.({ block: 'nearest', inline: 'nearest' }); } catch {}
                  try { tr.click(); } catch {}
                }
                setTimeout(() => {
                  if (!alive()) return;
                  state.harvestVisibleMaps?.(wantKey);
                  stepTier();
                }, 140);
              };
              if (totalTiers) stepTier();
              else { state.harvestVisibleMaps?.(wantKey); stepPill(); }
            }, 160);
          };
          if (pills.length) stepPill();
          else { saveLeagueCache(cache); render(); setTimeout(stepReg, 140); }
        }, 300);
      };
      if (toVisit.length) setTimeout(stepReg, 140);
      else onDone('');
    };

    // Full automated multi-screen scanner in exact 4-tab order:
    // 1) 🏆 League (before Classic match) -> 2) ⭐ Dust (Achievements "All") -> 3) 🔧 Builds (My Builds -> With a build) -> 4) 🧪 Lab -> Main Menu (switches back to League tab)
    // Automatically selects the matching Planner tab before scanning each section.
    // Runs ONLY on explicit user click or when Auto-Run is started without scanned data (never on startup).
    const runScanAllScreens = (onComplete = null) => {
      if (scanning === 'all') {
        scanning = null; state.scanningAll = false; scanStage = ''; scanRunId++;
        saveLeagueCache(cache); render();
        log('Scan All Screens stopped');
        return;
      }
      if (scanning) return;
      const myId = ++scanRunId;
      scanning = 'all';
      state.scanningAll = true;
      scanStage = 'Init';
      harvestSaveAndBundle(cache);
      harvestAchSaveAndBundle(cache);
      render();

      const alive = () => scanning === 'all' && myId === scanRunId && el.style.display !== 'none';
      const selectScanTab = (tabName, stageLbl) => {
        cfg.leagueTab = tabName;
        scanStage = stageLbl;
        render();
      };
      const isVisBtn = isVisMenuBtn;
      const findMenuBtn = findMenuNavBtn;
      const toMainMenu = (cb, tries = 7) => navigateToMainMenu(alive, cb, tries);

      const finishAll = (msg) => {
        if (myId !== scanRunId) return;
        scanning = null; state.scanningAll = false; scanStage = '';
        cfg.leagueTab = 'league';                // Always return to the first tab (🏆 League) when Scan All Screens completes
        save();
        saveLeagueCache(cache);
        render();
        log(msg || `Scan All done: ${Object.keys(cache.mons).length} Mons · ${Object.keys(cache.achs || {}).length} Ach · ${Object.keys(cache.builds || {}).length} Builds · ${Object.keys(cache.lab || {}).length} Lab · ${(cache.meta?.knownMaps || []).length} Maps`);
        if (typeof onComplete === 'function') { try { onComplete(); } catch {} }
      };

      const scrollAndHarvest = (root, harvestFn, onDone) => {
        if (!alive()) return;
        try { harvestFn(cache); } catch {}
        const scroller = findAchScroller(root);
        if (!scroller) { onDone(); return; }
        const origTop = scroller.scrollTop;
        let pos = 0, hops = 0;
        const stepH = Math.max(120, Math.floor(scroller.clientHeight * 0.75));
        const tickScroll = () => {
          if (!alive() || !scroller.isConnected) { onDone(); return; }
          scroller.scrollTop = pos;
          setTimeout(() => {
            if (!alive()) return;
            try { harvestFn(cache); } catch {}
            const maxTop = scroller.scrollHeight - scroller.clientHeight;
            if (pos >= maxTop || hops >= 36) {
              try { scroller.scrollTop = origTop; } catch {}
              onDone();
              return;
            }
            pos = Math.min(maxTop, pos + stepH);
            hops++;
            tickScroll();
          }, 70);
        };
        tickScroll();
      };

      // Stage 1: 🏆 League (direct League menu OR via Play -> Classic pre-match screen — never clicks Start Run)
      const stageLeague = () => {
        if (!alive()) return;
        selectScanTab('league', 'League');
        const afterLeague = () => {
          if (!alive()) return;
          stageMapsFromLeague(stageDust);
        };
        const scanVisibleLeagueCards = () => {
          if (!alive()) return;
          const allCards = findLeagueCardsDOM();
          if (!allCards.length) { afterLeague(); return; }
          // Clear previous mystery* placeholders so every live "???" slot is rebuilt 1-to-1 with zero stale duplicates
          for (const mk of Object.keys(cache.mons || {})) { if (mk.startsWith('mystery')) delete cache.mons[mk]; }
          // Scan ALL League cards (unlocked + catchable + locked + "???", no 40-card cap!) so total counts & challenges are 100% accurate
          const origSelected = allCards.find((c) => isElemActive(c));
          const queue = allCards;
          const scannedKeys = new Set();
          const scanStats = { dupes: [], dropped: 0 };
          let li = 0;
          const stepL = () => {
            if (!alive() || li >= queue.length) {
              if (li >= queue.length && scannedKeys.size >= 4) {
                // Reconcile 1-to-1 with the live League grid: remove stale/phantom entries not present in the scan
                for (const k of Object.keys(cache.mons || {})) { if (!scannedKeys.has(k)) delete cache.mons[k]; }
                cache.leagueExact = true;
              }
              resolveMysteryMonsFromDex(cache);
              if (origSelected && origSelected.isConnected) { try { origSelected.click(); } catch {} }
              saveLeagueCache(cache); render();
              const allM = Object.values(cache.mons || {});
              const unlM = allM.filter((m) => m.unlocked).length;
              const apiCnt = allM.filter((m) => m.fromPokeApi).length;
              const hud = readLeagueProgressHUD();
              log(`League scan: ${unlM}/${allM.length} unlocked${hud ? ` (HUD: ${hud.unlocked}/${hud.total})` : ''} · ${queue.length} cards${apiCnt ? ` · ${apiCnt} via PokéAPI` : ''}${scanStats.dupes.length ? ` · ${scanStats.dupes.length} forms` : ''}`);
              afterLeague();
              return;
            }
            const card = queue[li++];
            const snap = snapshotDetailCandidates();
            clickCardAndWait(card, alive, () => {
              try { harvestLeagueDOM(cache, snap, card, li, scannedKeys, scanStats, queue); } catch {}
              scheduleScanRenderAsync(li, queue.length, scanStats.lastName || '');
              setTimeout(stepL, 12);
            });
          };
          stepL();
        };

        toMainMenu(() => {
          const directLeague = findMenuBtn(/the\s*league|\bleague\b|\bliga\b|联盟/i);
          if (directLeague) {
            try { directLeague.click(); } catch {}
            setTimeout(scanVisibleLeagueCards, 600);
            return;
          }
          const playBtn = document.querySelector('button.mm-item.play');
          if (!playBtn || !isVisBtn(playBtn)) { afterLeague(); return; }
          try { playBtn.click(); } catch {}
          const waitForClassic = (tries = 14) => {
            if (!alive()) return;
            const classicBtn = [...document.querySelectorAll('.mh-pill')].find((b) => isVisBtn(b) && /经典模式|clásico|classic/i.test((b.innerText || '').replace(/\n/g, ' ')) && !/ranked|clasificatoria|排位|co-?op|duel/i.test(b.innerText || ''));
            if (!classicBtn) {
              if (tries > 0) { setTimeout(() => waitForClassic(tries - 1), 250); return; }
              scanVisibleLeagueCards();
              return;
            }
            setTimeout(() => {
              if (!alive()) return;
              try { if (classicBtn.isConnected) classicBtn.click(); } catch {}
              const waitForCards = (ctries = 14) => {
                if (!alive()) return;
                if (findLeagueCardsDOM().length >= 3) { setTimeout(scanVisibleLeagueCards, 300); return; }
                if (ctries === 11) {
                  const stillPill = [...document.querySelectorAll('.mh-pill')].find((b) => isVisBtn(b) && /经典模式|clásico|classic/i.test((b.innerText || '').replace(/\n/g, ' ')) && !/ranked|clasificatoria|排位|co-?op|duel/i.test(b.innerText || ''));
                  if (stillPill) { try { stillPill.click(); } catch {} }
                }
                if (ctries > 0) { setTimeout(() => waitForCards(ctries - 1), 250); return; }
                const openRoster = [...document.querySelectorAll('button')].find((b) => isVisBtn(b) && !b.classList.contains('red') && /league|roster|starter|partner|select|choose|pok[eé]mon|next|continue/i.test(b.innerText || '') && !/start|launch|play|empezar|出发/i.test(b.innerText || ''));
                if (openRoster) {
                  try { openRoster.click(); } catch {}
                  setTimeout(scanVisibleLeagueCards, 700);
                } else {
                  scanVisibleLeagueCards();
                }
              };
              setTimeout(() => waitForCards(14), 300);
            }, 350);
          };
          setTimeout(() => waitForClassic(14), 450);
        });
      };

      // Stage 1b: 🗺️ Maps right after League (uses shared openChooseMapScreen so browse-only League cleanly routes via Main Menu -> Play -> Classic -> Choose Map!)
      const stageMapsFromLeague = (nextStage) => {
        if (!alive()) return;
        selectScanTab('league', 'Maps');
        const doneMaps = () => {
          if (!alive()) return;
          saveLeagueCache(cache); render();
          toMainMenu(nextStage);
        };
        openChooseMapScreen(
          alive,
          () => harvestAllMapsAndRegions(
            alive,
            (lbl) => { scanStage = lbl; render(); },
            () => {
              log(`Map scan: ${Object.keys(cache.maps || {}).length} maps (${Object.keys(cache.regions || {}).length} regions)`);
              doneMaps();
            }
          ),
          (reason) => {
            log(`Map scan skipped: ${reason}`);
            doneMaps();
          }
        );
      };

      // Helper: navigate to Tasks screen, auto-claim any claimable Daily/Weekly tasks & prizes (when allowClaim), harvest Tasks, then call cb()
      const visitTasksScreen = (allowClaim, cb) => {
        if (!alive()) return;
        toMainMenu(() => {
          if (!alive()) return;
          const tBtn = findMenuBtn(/\btasks?\b|tareas?|任务|daily\s*tasks?/i);
          if (!tBtn) { cb(); return; }
          try { tBtn.click(); } catch {}
          setTimeout(() => {
            if (!alive()) return;
            const claimLoop = (left = 10) => {
              if (!alive()) return;
              if (allowClaim && left > 0) {
                const btns = findClaimableAchButtons(document);
                if (btns.length) {
                  try { btns[0].click(); } catch {}
                  setTimeout(() => claimLoop(left - 1), 240);
                  return;
                }
              }
              try { harvestTasksDOM(cache); } catch {}
              saveLeagueCache(cache); render();
              toMainMenu(cb);
            };
            claimLoop(10);
          }, 550);
        });
      };

      // Stage 2: ⭐ Dust (Achievements "All" filter + smooth scroll -> Tasks scan & auto-claim)
      const stageDust = () => {
        if (!alive()) return;
        selectScanTab('dust', 'Achievements');
        toMainMenu(() => {
          const btn = findMenuBtn(/achievements?|logros?|成就/i);
          if (!btn) { visitTasksScreen(!!cfg.autoClaimAch, stageBuilds); return; }
          try { btn.click(); } catch {}
          setTimeout(() => {
            if (!alive()) return;
            const root = findAchContainer();
            if (!root) { visitTasksScreen(!!cfg.autoClaimAch, stageBuilds); return; }
            const tabs = findAchTabsDOM(root);
            const allTab = tabs.find((t) => /^(all|todos|todas|全部|所有)(\s*[\(\[]?\d+[\)\]]?)?$/i.test((t.innerText || '').trim()));
            const onAll = allTab && isElemActive(allTab);
            const doScroll = () => scrollAndHarvest(findAchContainer() || root, harvestAchDOM, () => {
              saveLeagueCache(cache); render();
              scanStage = 'Tasks'; render();
              visitTasksScreen(!!cfg.autoClaimAch, stageBuilds);
            });
            if (allTab && allTab.isConnected && !onAll) { try { allTab.click(); } catch {} setTimeout(doScroll, 220); }
            else doScroll();
          }, 550);
        });
      };

      // Stage 3: 🔧 Builds ("My Builds" -> "With a build" -> scan every Pokémon's plans & 5 category tabs)
      const stageBuilds = () => {
        if (!alive()) return;
        selectScanTab('builds', 'Builds');
        const runCoreBuilds = () => {
          if (!alive()) return;
          scanBuildsSubscreenCore({
            activeOnly: false,
            alive,
            onProgress: (lbl) => { scanStage = lbl; render(); },
            onDone: () => {
              if (!alive()) return;
              saveLeagueCache(cache); render();
              toMainMenu(stageLab);
            },
          });
        };
        toMainMenu(() => {
          if (!alive()) return;
          if (isBuildScreenOpen() || findBuildsSubscreenBtn(document)) {
            runCoreBuilds();
            return;
          }
          const bBtn = findMenuBtn(/\bbuilds?\b|build\s*plans?|build\s*planner|构筑|配装/i);
          if (bBtn) {
            try { bBtn.click(); } catch {}
            setTimeout(() => { if (alive()) runCoreBuilds(); }, 550);
            return;
          }
          stageLab();
        });
      };

      // Stage 4: 🧪 Lab (cycles any Lab sub-tabs + smooth scroll) -> Main Menu
      const stageLab = () => {
        if (!alive()) return;
        selectScanTab('lab', 'Lab');
        toMainMenu(() => {
          const btn = findMenuBtn(/\blab\b|laboratory|laboratorio|research|实验室|upgrades?/i);
          if (!btn) { finishAll(); return; }
          try { btn.click(); } catch {}
          setTimeout(() => {
            if (!alive()) return;
            const root = findLabContainer();
            if (!root) { toMainMenu(() => finishAll()); return; }
            const tabs = findLabTabsDOM(root);
            const origTab = tabs.find((t) => isElemActive(t)) || tabs[0] || null;
            if (tabs.length >= 2) {
              let ti = 0;
              const stepLabTab = () => {
                if (!alive() || ti >= tabs.length) {
                  if (origTab?.isConnected && !isElemActive(origTab)) { try { origTab.click(); } catch {} }
                  saveLeagueCache(cache); render();
                  toMainMenu(() => finishAll());
                  return;
                }
                const tb = tabs[ti++];
                if (tb?.isConnected) { try { tb.click(); } catch {} }
                setTimeout(() => {
                  if (!alive()) return;
                  scrollAndHarvest(findLabContainer() || root, harvestLabDOM, () => {
                    saveLeagueCache(cache); render();
                    setTimeout(stepLabTab, 80);
                  });
                }, 220);
              };
              stepLabTab();
            } else {
              scrollAndHarvest(root, harvestLabDOM, () => {
                saveLeagueCache(cache); render();
                toMainMenu(() => finishAll());
              });
            }
          }, 600);
        });
      };

      stageLeague();
    };

    const runMapsAutoScan = () => {
      if (scanning === 'maps') { scanning = null; scanStage = ''; scanRunId++; saveLeagueCache(cache); render(); return; }
      if (scanning) return;
      const myId = ++scanRunId;
      scanning = 'maps';
      scanStage = 'Maps';
      render();
      const alive = () => scanning === 'maps' && myId === scanRunId && el.style.display !== 'none';
      const finishMaps = (msg) => {
        if (myId !== scanRunId) return;
        scanning = null; scanStage = '';
        saveLeagueCache(cache); render();
        const nMaps = Object.keys(cache.maps || {}).length;
        log(msg || `Map scan done: ${nMaps} maps · ${Object.keys(cache.regions || {}).length} regions`);
        if (!nMaps) {
          const nRg = document.querySelectorAll('.rg-item').length;
          const nUnl = [...document.querySelectorAll('.rg-item')].filter((x) => !x.classList.contains('locked') && !x.classList.contains('soon')).length;
          const nRl = document.querySelectorAll('.rg-realm').length;
          const nTr = document.querySelectorAll('.rg-tier').length;
          const h1 = (document.querySelector('.rg-name h1, .rg-side-head span, h1')?.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 28);
          const sample = [...document.querySelectorAll('.rg-item')].slice(0, 2).map((x) => (x.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 18)).join('|');
          log(`Map scan diag: rg-item=${nRg}(unl=${nUnl}) realm=${nRl} tier=${nTr} h1="${h1}" sample="${sample}"`);
        }
      };
      openChooseMapScreen(
        alive,
        () => harvestAllMapsAndRegions(
          alive,
          (lbl) => { scanStage = lbl; render(); },
          (err) => finishMaps(err ? `Map scan: ${err}` : '')
        ),
        (reason) => finishMaps(`Map scan: ${reason}`)
      );
    };

    const runLeagueAutoScan = () => {
      if (scanning === 'league') { scanning = null; scanStage = ''; scanRunId++; saveLeagueCache(cache); render(); return; }
      if (scanning) return;
      const myId = ++scanRunId;
      scanning = 'league';
      scanStage = 'League';
      render();
      const alive = () => scanning === 'league' && myId === scanRunId && el.style.display !== 'none';
      const failLeague = () => {
        if (myId !== scanRunId) return;
        scanning = null; scanStage = '';
        harvestSaveAndBundle(cache);
        saveLeagueCache(cache);
        render();
        log('Could not open "The League" screen — navigate to it or Main Menu and retry');
      };
      const startLeagueScan = () => {
        if (!alive()) return;
        const allCards = findLeagueCardsDOM();
        if (!allCards.length) { failLeague(); return; }
        // Clear previous mystery* placeholders so every live "???" slot is rebuilt 1-to-1 with zero stale duplicates
        for (const mk of Object.keys(cache.mons || {})) { if (mk.startsWith('mystery')) delete cache.mons[mk]; }
        const origSelected = allCards.find((c) => isElemActive(c));
        // Detect if a restrictive filter tab (Locked / Unlocked / Shiny / Kanto...) is currently active instead of "All"
        const isFilteredView = (() => {
          try {
            const btns = [...document.querySelectorAll('button, [role="tab"]')].filter((b) => b.offsetParent && !b.closest('#pb-bot, #pb-league'));
            const allBtn = btns.find((b) => /^(all|todos|todas|全部)(\s*[\(\[]?\d+[\)\]]?)?$/i.test((b.innerText || '').trim()));
            const subActive = btns.find((b) => /^(locked|unlocked|shiny|shinies|eligible|catchable|kanto|johto|hoenn|sinnoh)(\s*[\(\[]?\d+[\)\]]?)?$/i.test((b.innerText || '').trim()) && isElemActive(b));
            return !!subActive && (!allBtn || !isElemActive(allBtn));
          } catch { return false; }
        })();
        // Click ALL League cards (unlocked + catchable + locked) so every sprite tile & detail panel is read accurately!
        const queue = allCards;
        const scannedKeys = new Set();
        const scanStats = { dupes: [], dropped: 0 };
        let idx = 0;
        const step = () => {
          if (!alive() || idx >= queue.length) {
            const finishedAll = idx >= queue.length;
            if (myId === scanRunId) { scanning = null; scanStage = ''; }
            if (finishedAll && scannedKeys.size >= 4 && !isFilteredView) {
              // Reconcile 1-to-1 with the live League grid: remove stale/phantom entries not present in the scan
              for (const k of Object.keys(cache.mons || {})) { if (!scannedKeys.has(k)) delete cache.mons[k]; }
              cache.leagueExact = true;
            }
            resolveMysteryMonsFromDex(cache);
            if (origSelected && origSelected.isConnected) { try { origSelected.click(); } catch {} }
            saveLeagueCache(cache);
            render();
            const allM = Object.values(cache.mons || {});
            const unlM = allM.filter((m) => m.unlocked).length;
            const apiCnt = allM.filter((m) => m.fromPokeApi).length;
            const hud = readLeagueProgressHUD();
            log(`League Auto-Scan done: ${unlM}/${allM.length} unlocked${hud ? ` (HUD: ${hud.unlocked}/${hud.total})` : ''} · ${idx}/${queue.length} cards${apiCnt ? ` · ${apiCnt} via PokéAPI` : ''}${scanStats.dupes.length ? ` · ${scanStats.dupes.length} forms` : ''}`);
            return;
          }
          const card = queue[idx++];
          const snap = snapshotDetailCandidates();
          clickCardAndWait(card, alive, () => {
            try { harvestLeagueDOM(cache, snap, card, idx, scannedKeys, scanStats, queue); } catch {}
            scheduleScanRenderAsync(idx, queue.length, scanStats.lastName || '');
            setTimeout(step, 12);
          });
        };
        step();
      };
      ensureOnScreen('league', alive, startLeagueScan, failLeague);
    };

    const runAchAutoScan = () => {
      if (scanning === 'ach') { scanning = null; scanStage = ''; scanRunId++; saveLeagueCache(cache); render(); return; }
      if (scanning) return;
      const myId = ++scanRunId;
      scanning = 'ach';
      scanStage = 'Achievements';
      harvestAchSaveAndBundle(cache);
      render();
      const alive = () => scanning === 'ach' && myId === scanRunId && el.style.display !== 'none';
      const failAch = () => {
        if (myId !== scanRunId) return;
        scanning = null; scanStage = '';
        saveLeagueCache(cache);
        render();
        log('Could not open "Achievements" screen — navigate to it or Main Menu and retry');
      };
      const startAchScan = () => {
        if (!alive()) return;
        const root = findAchContainer();
        const achHits0 = harvestAchDOM(cache);
        if (!root && findAchCardsDOM().length < 2) { failAch(); return; }
        // Stay on the "All" filter (it already contains every achievement) instead of clicking through other filter buttons
        const tabs = findAchTabsDOM(root);
        const allTab = tabs.find((t) => /^(all|todos|todas|全部|所有)(\s*[\(\[]?\d+[\)\]]?)?$/i.test((t.innerText || '').trim()));
        const alreadyOnAll = allTab && (/\bon\b|\bactive\b|\bsel/.test(String(allTab.className || '').toLowerCase()) || allTab.getAttribute('aria-selected') === 'true');
        let totalNew = achHits0;

        const finish = () => {
          const doneAll = () => {
            if (myId === scanRunId) { scanning = null; scanStage = ''; }
            saveLeagueCache(cache);
            render();
            log(`Dust Auto-Scan done: ${Object.keys(cache.achs || {}).length} total (+${totalNew} new)`);
          };
          // Also visit Tasks screen to scan Daily/Weekly Tasks & auto-claim if enabled!
          navigateToMainMenu(alive, () => {
            if (!alive()) { doneAll(); return; }
            const tBtn = findMenuNavBtn(/\btasks?\b|tareas?|任务|daily\s*tasks?/i);
            if (!tBtn) { doneAll(); return; }
            scanStage = 'Tasks'; render();
            try { tBtn.click(); } catch {}
            setTimeout(() => {
              if (!alive()) { doneAll(); return; }
              const claimTasks = (left = 10) => {
                if (!alive()) { doneAll(); return; }
                if (cfg.autoClaimAch && left > 0) {
                  const btns = findClaimableAchButtons(document);
                  if (btns.length) { try { btns[0].click(); } catch {} setTimeout(() => claimTasks(left - 1), 240); return; }
                }
                try { totalNew += harvestTasksDOM(cache); } catch {}
                doneAll();
              };
              claimTasks(10);
            }, 550);
          });
        };

        const scanScroll = () => {
          if (!alive() || !isAchScreenOpen()) { finish(); return; }
          const curRoot = findAchContainer() || root;
          const scroller = findAchScroller(curRoot);
          try { totalNew += harvestAchDOM(cache); } catch {}
          if (!scroller) { finish(); return; }
          const origTop = scroller.scrollTop;
          let pos = 0;
          const stepH = Math.max(120, Math.floor(scroller.clientHeight * 0.75));
          let hops = 0;
          const scrollStep = () => {
            if (!alive() || !scroller.isConnected || !isAchScreenOpen()) { finish(); return; }
            scroller.scrollTop = pos;
            setTimeout(() => {
              if (!alive()) return;
              try { totalNew += harvestAchDOM(cache); } catch {}
              const maxTop = scroller.scrollHeight - scroller.clientHeight;
              if (pos >= maxTop || hops >= 40) {
                try { scroller.scrollTop = origTop; } catch {}
                finish();
                return;
              }
              pos = Math.min(maxTop, pos + stepH);
              hops++;
              scrollStep();
            }, 75);
          };
          scrollStep();
        };

        if (allTab && allTab.isConnected && !alreadyOnAll) {
          try { allTab.click(); } catch {}
          setTimeout(scanScroll, 180);
        } else {
          scanScroll();
        }
      };
      ensureOnScreen('ach', alive, startAchScan, failAch);
    };

    let buildsScanMode = null;                   // null | 'active' | 'all'
    const runBuildsAutoScan = (mode = 'all') => {
      const m = mode === 'active' ? 'active' : 'all';
      if (scanning === 'builds') { scanning = null; buildsScanMode = null; scanStage = ''; scanRunId++; saveLeagueCache(cache); render(); return; }
      if (scanning) return;
      const myId = ++scanRunId;
      scanning = 'builds';
      buildsScanMode = m;
      scanStage = m === 'active' ? 'Active Pokémon' : 'All Pokémon';
      render();
      const alive = () => scanning === 'builds' && myId === scanRunId && el.style.display !== 'none';
      const failBuilds = () => {
        if (myId !== scanRunId) return;
        const saveHits = Object.keys(cache.builds || {}).length === 0 ? harvestBuildsFromSave(cache) : 0;
        scanning = null; buildsScanMode = null; scanStage = '';
        saveLeagueCache(cache);
        render();
        log(saveHits ? `Loaded ${saveHits} build plan(s) from save data` : 'Could not open "Builds" screen — navigate to it or Main Menu and retry');
      };
      ensureOnScreen('builds', alive, () => {
        if (!alive()) return;
        scanBuildsSubscreenCore({
          activeOnly: m === 'active',
          alive,
          onProgress: (lbl) => { scanStage = lbl; render(); },
          onDone: () => {
            if (myId !== scanRunId) return;
            scanning = null; buildsScanMode = null; scanStage = '';
            saveLeagueCache(cache);
            render();
            log(`Builds Auto-Scan (${m === 'active' ? 'Active Pokémon' : 'All Pokémon'}) done: ${Object.keys(cache.builds || {}).length} plan(s)`);
          },
        });
      }, failBuilds);
    };

    const runLabAutoScan = () => {
      if (scanning === 'lab') { scanning = null; scanStage = ''; scanRunId++; saveLeagueCache(cache); render(); return; }
      if (scanning) return;
      const myId = ++scanRunId;
      scanning = 'lab';
      scanStage = 'Lab';
      render();
      const alive = () => scanning === 'lab' && myId === scanRunId && el.style.display !== 'none';
      const failLab = () => {
        if (myId !== scanRunId) return;
        scanning = null; scanStage = '';
        saveLeagueCache(cache);
        render();
        log('Could not open "Lab" screen — navigate to it or Main Menu and retry');
      };
      const startLabScan = () => {
        if (!alive()) return;
        const root = findLabContainer();
        if (!root) { failLab(); return; }
        const scrollLab = (scope, done) => {
          if (!alive()) return;
          try { harvestLabDOM(cache); } catch {}
          const scroller = findAchScroller(scope);
          if (!scroller) { done(); return; }
          const origTop = scroller.scrollTop;
          let pos = 0, hops = 0;
          const stepH = Math.max(120, Math.floor(scroller.clientHeight * 0.75));
          const tickS = () => {
            if (!alive() || !scroller.isConnected) { done(); return; }
            scroller.scrollTop = pos;
            setTimeout(() => {
              if (!alive()) return;
              try { harvestLabDOM(cache); } catch {}
              const maxTop = scroller.scrollHeight - scroller.clientHeight;
              if (pos >= maxTop || hops >= 36) {
                try { scroller.scrollTop = origTop; } catch {}
                done(); return;
              }
              pos = Math.min(maxTop, pos + stepH);
              hops++;
              tickS();
            }, 70);
          };
          tickS();
        };
        const finishLab = () => {
          if (myId !== scanRunId) return;
          scanning = null; scanStage = '';
          saveLeagueCache(cache); render();
          log(`Lab Auto-Scan done: ${Object.keys(cache.lab || {}).length} upgrade(s)`);
        };
        const tabs = findLabTabsDOM(root);
        const origTab = tabs.find((t) => isElemActive(t)) || tabs[0] || null;
        if (tabs.length >= 2) {
          let ti = 0;
          const stepT = () => {
            if (!alive() || ti >= tabs.length) {
              if (origTab?.isConnected && !isElemActive(origTab)) { try { origTab.click(); } catch {} }
              finishLab(); return;
            }
            const tb = tabs[ti++];
            if (tb?.isConnected) { try { tb.click(); } catch {} }
            setTimeout(() => {
              if (!alive()) return;
              scrollLab(findLabContainer() || root, () => { saveLeagueCache(cache); render(); setTimeout(stepT, 80); });
            }, 220);
          };
          stepT();
        } else {
          scrollLab(root, finishLab);
        }
      };
      ensureOnScreen('lab', alive, startLabScan, failLab);
    };

    // Select a specific unlocked Pokémon inside The League using the exact same navigation as League Scan (ensureOnScreen('league')),
    // then click Confirm/Select if present and return to Main Menu (unless already on Classic pre-match Start screen).
    const selectPokemonInLeague = (monName, onDone = null) => {
      const wantName = String(monName || '').trim();
      const wantKey = normId(wantName);
      if (!wantKey || /any.*partner/i.test(wantName)) { if (typeof onDone === 'function') onDone(false); return; }
      if (scanning) { if (typeof onDone === 'function') onDone(false); return; }
      const myId = ++scanRunId;
      scanning = 'pick_mon';
      scanStage = `Select: ${wantName}`;
      render();
      const alive = () => scanning === 'pick_mon' && myId === scanRunId && el.style.display !== 'none';
      const finish = (ok, msg = '', needMain = true) => {
        if (myId === scanRunId) { scanning = null; scanStage = ''; }
        render();
        if (msg) log(msg);
        const onClassicReady = !!document.querySelector('button.btn.big.red, .rg-tier');
        if (needMain && !onClassicReady) {
          navigateToMainMenu(() => el.style.display !== 'none', () => { if (typeof onDone === 'function') onDone(ok); });
        } else {
          if (typeof onDone === 'function') onDone(ok);
        }
      };
      const NOISE_SEL = 'button, .badge, [class*="badge" i], [class*="rarity" i], [class*="tier" i], [class*="fav" i], [class*="star" i], [class*="heart" i], [class*="lock" i], [class*="shiny" i], [class*="tag" i], [class*="chip" i]';
      const BADGE_SKIP = /^(?:common|uncommon|rare|epic|legendary|mythic|starter|favorite|favourited|favorited|fav|locked|unlocked|new|ready|shiny|owned|all|in\s+my\s+league)$/i;
      const cardMatchKey = (card) => {
        const keys = [];
        const pushK = (raw) => {
          const t = String(raw || '').replace(/^#?\d+\s*/, '').replace(/[🔒✨★☆⭐♥❤✓✔]/g, '').trim();
          if (!t || BADGE_SKIP.test(t) || /^\?+$/.test(t)) return;
          const k = normId(t);
          if (k && k.length >= 2 && !keys.includes(k)) keys.push(k);
        };
        try {
          const nameNodes = [...card.querySelectorAll('[class*="name" i], h1, h2, h3, h4, figcaption, [class*="label" i]')]
            .filter((n) => !n.matches(NOISE_SEL) && !n.closest(NOISE_SEL));
          const leaves = nameNodes.filter((n) => !nameNodes.some((o) => o !== n && n.contains(o)));
          for (const n of (leaves.length ? leaves : nameNodes)) pushK(n.innerText || n.textContent || '');
        } catch {}
        pushK(card.dataset?.name);
        pushK(card.dataset?.species);
        pushK(card.dataset?.id);
        const img = card.querySelector('img');
        if (img) {
          pushK(img.alt);
          const src = img.getAttribute('src') || img.src || '';
          const stem = (src.split('/').pop() || '').split('?')[0].replace(/\.[a-z0-9]+$/i, '')
            .replace(/^(?:poke|mon|sprite|icon|char|thumb|shiny|normal|front|portrait)[_-]+/i, '')
            .replace(/[_-]+(?:sprite|icon|thumb|shiny|normal|front|portrait|small|mini)$/i, '');
          if (stem && !/^\d+$/.test(stem)) pushK(stem);
        }
        (card.innerText || '').split(/\n/).forEach(pushK);
        return keys;
      };
      const findMatchingCard = () => {
        const cards = findLeagueCardsDOM().filter((c) => !isLeagueCardElLocked(c));
        const exact = cards.find((c) => cardMatchKey(c).includes(wantKey));
        if (exact) return exact;
        return cards.find((c) => cardMatchKey(c).some((k) => k.length >= 3 && (k.includes(wantKey) || wantKey.includes(k)))) || null;
      };
      const clickConfirmOrDone = () => {
        if (!alive()) return;
        const btns = [...document.querySelectorAll('button, [role="button"]')].filter((b) => isVisMenuBtn(b));
        const goBtn = document.querySelector('button.ls-go');
        const confirmBtn = (goBtn && isVisMenuBtn(goBtn)) ? goBtn : btns.find((b) => {
          const t = (b.innerText || '').replace(/\s+/g, ' ').trim();
          if (!t || t.length > 40 || /locked|look\s+for\s+it|back|close|cancel|reset|random|filter|all|shiny|wardrobe|in\s+my\s+league/i.test(t)) return false;
          return /^(?:select|choose|use|equip|pick|confirm|ready|play(?:\s+with|\s+as)?|set\s+(?:active|partner|starter)|elegir|seleccionar|选择|确认|出战)\b/i.test(t);
        });
        if (confirmBtn) {
          try { confirmBtn.click(); } catch {}
          setTimeout(() => finish(true, `Auto-Run: selected ${wantName} in League`), 450);
        } else {
          finish(true, `Auto-Run: selected ${wantName} in League`);
        }
      };
      const tryPickInLeague = (usedSearch = false) => {
        if (!alive()) return;
        const match = findMatchingCard();
        if (match) {
          try { match.scrollIntoView({ block: 'center' }); } catch {}
          setTimeout(() => {
            if (!alive()) return;
            try { match.click(); } catch {}
            setTimeout(clickConfirmOrDone, 320);
          }, 120);
          return;
        }
        if (!usedSearch) {
          const searchInp = [...document.querySelectorAll('input[type="text"], input[type="search"], input:not([type])')]
            .find((i) => i.offsetParent && !i.closest('#pb-bot, #pb-league') && /search|name|buscar|搜索/i.test(`${i.placeholder || ''} ${i.getAttribute('aria-label') || ''}`));
          if (searchInp) {
            try {
              const nativeSet = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set;
              if (nativeSet) nativeSet.call(searchInp, wantName);
              else searchInp.value = wantName;
              searchInp.dispatchEvent(new Event('input', { bubbles: true }));
              searchInp.dispatchEvent(new Event('change', { bubbles: true }));
            } catch {}
            setTimeout(() => tryPickInLeague(true), 350);
            return;
          }
        }
        finish(false, `Auto-Run: could not find unlocked "${wantName}" in League — using current starter`);
      };
      ensureOnScreen('league', alive, () => setTimeout(() => tryPickInLeague(false), 260), () => finish(false, `Auto-Run: could not open League to pick ${wantName}`, false));
    };
    state.selectPokemonInLeague = selectPokemonInLeague;

    // Mark a Pokémon as "Wanted Pokémon" in The League ("Look for it" button) so its line spawns sooner on its habitat maps
    const markPokemonWanted = (monName, monKey = '', onDone = null, returnToMenu = false) => {
      const wantName = String(monName || '').trim();
      const wantKey = normId(monKey || wantName);
      if (!wantKey) { if (typeof onDone === 'function') onDone(false); return; }
      if (scanning) { if (typeof onDone === 'function') onDone(false); return; }
      const myId = ++scanRunId;
      scanning = 'wanted';
      scanStage = `Wanted: ${wantName}`;
      render();
      const alive = () => scanning === 'wanted' && myId === scanRunId && el.style.display !== 'none';
      const finish = (ok, msg = '') => {
        if (myId === scanRunId) { scanning = null; scanStage = ''; }
        saveLeagueCache(cache);
        render();
        if (msg) log(msg);
        if (returnToMenu) navigateToMainMenu(() => myId === scanRunId && el.style.display !== 'none', () => { if (typeof onDone === 'function') onDone(ok); });
        else if (typeof onDone === 'function') onDone(ok);
      };
      const findWantedButtons = () => {
        const btns = [...document.querySelectorAll('button, [role="button"]')].filter((b) => b.offsetParent && !b.closest('#pb-bot, #pb-league'));
        const txtOf = (b) => (b.innerText || b.textContent || '').replace(/\s+/g, ' ').trim();
        const lookBtn = btns.find((b) => /\blook\s+for\b/i.test(txtOf(b)) && !/\b(?:stop\s+looking|looking\s+for)\b/i.test(txtOf(b)));
        const alreadyBtn = btns.find((b) => /\b(?:looking\s+for|stop\s+looking|unmark)\b/i.test(txtOf(b)));
        return { lookBtn, alreadyBtn, txtOf };
      };
      const clickLookForIt = (onAfter = null) => {
        if (!alive()) return;
        const doneClean = (ok, msg) => {
          if (typeof onAfter === 'function') { try { onAfter(); } catch {} }
          finish(ok, msg);
        };
        const { lookBtn, alreadyBtn, txtOf } = findWantedButtons();
        if (alreadyBtn) {
          for (const [k, m] of Object.entries(cache.mons || {})) { if (m) m.wanted = (k === wantKey); }
          state.wantedVerifiedKey = wantKey;
          doneClean(true, `🏷 ${wantName} is already marked Wanted (${txtOf(alreadyBtn)})`);
          return;
        }
        if (lookBtn && !lookBtn.disabled) {
          const btnLbl = txtOf(lookBtn);
          try { lookBtn.click(); } catch {}
          setTimeout(() => {
            if (!alive()) return;
            // Verify click took effect (if button still says "Look for ...", click once more)
            const check = findWantedButtons();
            if (check.lookBtn && !check.lookBtn.disabled && !check.alreadyBtn) {
              try { check.lookBtn.click(); } catch {}
            }
            for (const [k, m] of Object.entries(cache.mons || {})) { if (m) m.wanted = (k === wantKey); }
            state.wantedVerifiedKey = wantKey;
            setTimeout(() => doneClean(true, `🏷 Marked Wanted: ${wantName} ("${btnLbl}")`), 240);
          }, 220);
          return;
        }
        doneClean(false, `Wanted: "Look for ${wantName}" button not available`);
      };
      const findAndClickCard = () => {
        if (!alive()) return;
        // Fast path: if the detail pane on the left is ALREADY showing wantName, click "Look for <name>" directly!
        const heads = [...document.querySelectorAll('h1, h2, h3, [class*="name" i], [class*="title" i]')]
          .filter((h) => h.offsetParent && !h.closest('#pb-bot, #pb-league') && h.getBoundingClientRect().left < window.innerWidth * 0.55);
        const alreadyShowing = heads.some((h) => normId((h.innerText || '').trim()) === wantKey);
        if (alreadyShowing) {
          const { lookBtn, alreadyBtn } = findWantedButtons();
          if (lookBtn || alreadyBtn) { clickLookForIt(); return; }
        }
        // Make sure League is on the "All" tab so locked / missing teacher Pokémon are visible!
        const allTab = [...document.querySelectorAll('button, [role="tab"], [role="button"]')]
          .find((b) => b.offsetParent && !b.closest('#pb-bot, #pb-league') && /^all$/i.test((b.innerText || '').trim()));
        if (allTab && !isElemActive(allTab) && !findAndClickCard.__tabSwitched) {
          findAndClickCard.__tabSwitched = true;
          try { allTab.click(); } catch {}
          setTimeout(findAndClickCard, 240);
          return;
        }
        const targetRec = cache.mons?.[wantKey] || Object.values(cache.mons || {}).find((m) => normId(m?.name) === wantKey || normId(m?.id) === wantKey) || null;
        const wantDex = targetRec?.dex ? String(targetRec.dex) : '';
        const wantRecId = normId(targetRec?.id || '');
        const dexRe = wantDex ? new RegExp(`(?:#|/|_|\\b)0*${wantDex}(?:\\D|$)`) : null;
        const cards = findLeagueCardsDOM();
        const matchCard = cards.find((c) => {
          const t = normId(c.innerText || '');
          const img = `${c.querySelector('img')?.alt || ''} ${c.querySelector('img')?.src || ''}`;
          const imgK = normId(img);
          const ds = normId(c.dataset?.id || c.dataset?.name || '');
          if ((t && t.includes(wantKey)) || (imgK && imgK.includes(wantKey)) || (ds && (ds === wantKey || (wantRecId && ds === wantRecId)))) return true;
          if (dexRe && (dexRe.test(c.innerText || '') || dexRe.test(img) || dexRe.test(c.dataset?.dex || c.dataset?.id || ''))) return true;
          return false;
        });
        if (matchCard) {
          try { matchCard.scrollIntoView({ block: 'center' }); } catch {}
          clickCardAndWait(matchCard, alive, () => setTimeout(() => clickLookForIt(), 200));
          return;
        }
        // Fallback: use League's "Search by name..." input to filter to wantName, then click first card!
        const searchInp = [...document.querySelectorAll('input[type="text"], input[type="search"], input:not([type])')]
          .find((i) => i.offsetParent && !i.closest('#pb-bot, #pb-league') && /search|buscar|name/i.test(`${i.placeholder || ''} ${i.className || ''}`));
        if (searchInp && wantName && !/^\?/.test(wantName)) {
          const prevVal = searchInp.value;
          try {
            const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
            if (setter) setter.call(searchInp, wantName); else searchInp.value = wantName;
            searchInp.dispatchEvent(new Event('input', { bubbles: true }));
          } catch {}
          setTimeout(() => {
            if (!alive()) return;
            const c2 = findLeagueCardsDOM();
            const hit = c2.find((c) => normId(c.innerText || '').includes(wantKey)) || c2[0];
            const restoreSearch = () => {
              try {
                const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set;
                if (setter) setter.call(searchInp, prevVal); else searchInp.value = prevVal;
                searchInp.dispatchEvent(new Event('input', { bubbles: true }));
              } catch {}
            };
            if (hit) {
              try { hit.scrollIntoView({ block: 'center' }); } catch {}
              clickCardAndWait(hit, alive, () => setTimeout(() => clickLookForIt(restoreSearch), 200));
            } else {
              restoreSearch();
              finish(false, `Wanted: could not find ${wantName} in League`);
            }
          }, 280);
          return;
        }
        finish(false, `Wanted: could not locate ${wantName} in League`);
      };
      ensureOnScreen('league', alive, findAndClickCard, () => finish(false, `Wanted: could not open League for ${wantName}`));
    };
    state.markPokemonWanted = markPokemonWanted;

    const buyNextLab = () => {
      const root = findLabContainer();
      if (!root) return false;
      harvestLabDOM(cache);
      const best = pickBestLabUpgrade(cache, root);
      if (!best || !best.buyBtn || !best.buyBtn.isConnected) return false;
      try { best.buyBtn.click(); } catch { return false; }
      log(`Lab Auto-Buy: ${best.name}${best.cost ? ` (${best.cost} Dust)` : ''}${best.isBuildItem ? ' [Build]' : ''}`);
      setTimeout(() => { try { harvestLabDOM(cache); syncBuildsWithProgress(cache); saveLeagueCache(cache); render(); } catch {} }, 350);
      return true;
    };
    state.buyNextLab = buyNextLab;

    // Pre-run Step 1: Open Achievements from any screen, switch to "To claim" / "All", click "Claim All" & every claimable reward, harvest, then return to Main Menu!
    const runPreRunClaimAchievements = (onDone = null) => {
      if (scanning) { if (typeof onDone === 'function') onDone(false, 0); return; }
      const myId = ++scanRunId;
      scanning = 'claim';
      scanStage = 'Claim Achievements';
      render();
      const alive = () => scanning === 'claim' && myId === scanRunId && el.style.display !== 'none';
      let claimedCount = 0;
      const MAX_CLAIMS = 40;
      const finish = (ok) => {
        const finalizeAll = () => {
          if (myId === scanRunId) { scanning = null; scanStage = ''; }
          try { harvestAchSaveAndBundle(cache); harvestAchDOM(cache); } catch {}
          saveLeagueCache(cache);
          render();
          if (claimedCount > 0) log(`⭐ Auto-Claim: claimed ${claimedCount} achievement/task reward(s)`);
          else if (ok) log('⭐ Auto-Claim: no claimable achievements or tasks');
          navigateToMainMenu(() => el.style.display !== 'none', () => {
            setTimeout(() => {
              readCurrentStardust();
              render();
              if (typeof onDone === 'function') onDone(ok, claimedCount);
            }, 260);
          });
        };
        // Also visit Tasks screen to auto-claim completed Daily/Weekly Tasks & Prize of the Day/Week!
        navigateToMainMenu(alive, () => {
          if (!alive()) { finalizeAll(); return; }
          const tBtn = findMenuNavBtn(/\btasks?\b|tareas?|任务|daily\s*tasks?/i);
          if (!tBtn) { finalizeAll(); return; }
          scanStage = 'Claim Tasks'; render();
          try { tBtn.click(); } catch {}
          setTimeout(() => {
            if (!alive()) { finalizeAll(); return; }
            claimVisibleLoop(document, () => {
              try { harvestTasksDOM(cache); } catch {}
              finalizeAll();
            });
          }, 550);
        });
      };

      const claimVisibleLoop = (scope, cb) => {
        if (!alive() || claimedCount >= MAX_CLAIMS) { cb(); return; }
        const btns = findClaimableAchButtons(scope || findAchContainer() || document);
        if (btns.length) {
          const btn = btns[0];
          const lbl = (btn.innerText || '').replace(/\s+/g, ' ').trim();
          try { btn.scrollIntoView({ block: 'nearest' }); btn.click(); } catch {}
          claimedCount++;
          log(`⭐ Auto-Claim: clicked "${lbl}"`);
          setTimeout(() => claimVisibleLoop(scope, cb), 270);
          return;
        }
        cb();
      };

      const scanAndClaim = (root, allowScroll, cb) => {
        if (!alive() || claimedCount >= MAX_CLAIMS) { cb(); return; }
        claimVisibleLoop(root, () => {
          if (!alive() || !allowScroll || claimedCount >= MAX_CLAIMS) { cb(); return; }
          const scroller = findAchScroller(root);
          if (!scroller) { cb(); return; }
          const origTop = scroller.scrollTop;
          const maxTop = scroller.scrollHeight - scroller.clientHeight;
          if (maxTop <= 10) { cb(); return; }
          let pos = 0, hops = 0;
          const stepH = Math.max(140, Math.floor(scroller.clientHeight * 0.8));
          const tick = () => {
            if (!alive() || !scroller.isConnected || claimedCount >= MAX_CLAIMS) {
              try { scroller.scrollTop = origTop; } catch {}
              cb(); return;
            }
            scroller.scrollTop = pos;
            setTimeout(() => {
              if (!alive()) { cb(); return; }
              claimVisibleLoop(root, () => {
                if (!alive() || !scroller.isConnected || claimedCount >= MAX_CLAIMS) {
                  try { scroller.scrollTop = origTop; } catch {}
                  cb(); return;
                }
                const curMax = scroller.scrollHeight - scroller.clientHeight;
                if (pos >= curMax - 4 || hops >= 14) {
                  try { scroller.scrollTop = origTop; } catch {}
                  cb(); return;
                }
                pos = Math.min(curMax, pos + stepH);
                hops++;
                tick();
              });
            }, 90);
          };
          tick();
        });
      };

      ensureOnScreen('ach', alive, () => {
        if (!alive()) { finish(false); return; }
        const root = findAchContainer();
        if (!root) { finish(false); return; }
        // 1) First click any immediately visible Claim / Claim All button
        claimVisibleLoop(root, () => {
          if (!alive()) { finish(false); return; }
          const liveRoot = findAchContainer() || root;
          // 2) Prefer switching to "To claim" / "Ready" tab so any claimable rewards are right at the top
          const toClaimTab = findAchToClaimTabDOM(liveRoot);
          if (toClaimTab && !isElemActive(toClaimTab)) {
            try { toClaimTab.click(); } catch {}
            setTimeout(() => {
              if (!alive()) { finish(false); return; }
              scanAndClaim(findAchContainer() || liveRoot, true, () => finish(true));
            }, 240);
            return;
          }
          // 3) Otherwise check "All" tab (if not already active) and scroll-claim
          const tabs = findAchTabsDOM(liveRoot);
          const allTab = tabs.find((t) => /^(all|todos|todas|全部|所有)(\s*[\(\[]?\d+[\)\]]?)?$/i.test((t.innerText || '').trim()));
          if (allTab && !isElemActive(allTab)) {
            try { allTab.click(); } catch {}
            setTimeout(() => {
              if (!alive()) { finish(false); return; }
              scanAndClaim(findAchContainer() || liveRoot, true, () => finish(true));
            }, 240);
            return;
          }
          scanAndClaim(liveRoot, true, () => finish(true));
        });
      }, () => finish(false));
    };
    state.runPreRunClaimAchievements = runPreRunClaimAchievements;
    state.evalStardustForUpgrades = () => evalStardustForUpgrades(cache);
    state.readCurrentStardust = readCurrentStardust;

    // Pre-run Complete Build Step A: open Builds, enter the target Pokémon's build plan, upgrade/unlock any affordable locked build items, and refresh cache!
    const runPreRunBuildUpgrades = (onDone = null) => {
      const res = resolveTargetBuild(cache);
      const bld = res.build;
      const monKey = res.monKey || normId(res.monName || bld?.partner || '');
      const planKey = normId(bld?.name || '');
      if (!bld || !monKey || scanning) { if (typeof onDone === 'function') onDone(false); return; }
      const myId = ++scanRunId;
      scanning = 'build_upgrade';
      scanStage = `Upgrade Build: ${res.monName || bld.partner}`;
      render();
      const alive = () => scanning === 'build_upgrade' && myId === scanRunId && el.style.display !== 'none';
      const finish = (ok) => {
        if (myId === scanRunId) { scanning = null; scanStage = ''; }
        syncBuildsWithProgress(cache);
        saveLeagueCache(cache);
        render();
        navigateToMainMenu(() => el.style.display !== 'none', () => { if (typeof onDone === 'function') onDone(ok); });
      };
      ensureOnScreen('builds', alive, () => {
        if (!alive()) { finish(false); return; }
        scanBuildsSubscreenCore({
          targetMonKey: monKey,
          targetPlanKey: planKey,
          upgradeLocked: true,
          alive,
          onProgress: (lbl) => { scanStage = `Upgrade: ${lbl}`; render(); },
          onDone: () => finish(true),
        });
      }, () => finish(false));
    };
    state.runPreRunBuildUpgrades = runPreRunBuildUpgrades;

    // Pre-run Complete Build Step B: open Lab, cycle ALL Lab tabs, and buy all affordable build-related Lab upgrades before launching!
    const runPreRunLabBuildUpgrades = (onDone = null) => {
      if (scanning) { if (typeof onDone === 'function') onDone(false); return; }
      const myId = ++scanRunId;
      scanning = 'lab_upgrade';
      scanStage = 'Upgrade Lab (Build)';
      render();
      const alive = () => scanning === 'lab_upgrade' && myId === scanRunId && el.style.display !== 'none';
      let totalBought = 0;
      const MAX_LAB_BUYS = 12;
      const finish = (ok) => {
        if (myId === scanRunId) { scanning = null; scanStage = ''; }
        try { harvestLabDOM(cache); } catch {}
        syncBuildsWithProgress(cache);
        saveLeagueCache(cache);
        render();
        if (totalBought > 0) log(`🧪 Pre-run Lab: bought ${totalBought} build-related upgrade(s)`);
        navigateToMainMenu(() => el.style.display !== 'none', () => { if (typeof onDone === 'function') onDone(ok); });
      };
      const buyAllOnCurrentView = (root, doneView) => {
        if (!alive() || totalBought >= MAX_LAB_BUYS) { doneView(); return; }
        const curRoot = findLabContainer() || root;
        try { harvestLabDOM(cache); } catch {}
        const best = pickBestLabUpgrade(cache, curRoot, { forceBuildOnly: !cfg.autoLab || cfg.labMode === 'build_only', prioritizeBuild: true });
        if (best && best.buyBtn?.isConnected && !best.buyBtn.disabled) {
          try { best.buyBtn.click(); } catch {}
          totalBought++;
          log(`🧪 Lab pre-run bought: ${best.name}${best.cost ? ` (${best.cost.toLocaleString()} Dust)` : ''}`);
          setTimeout(() => buyAllOnCurrentView(curRoot, doneView), 290);
          return;
        }
        doneView();
      };
      const scanAndBuyTab = (root, doneTab) => {
        if (!alive() || totalBought >= MAX_LAB_BUYS) { doneTab(); return; }
        const curRoot = findLabContainer() || root;
        const scroller = findAchScroller(curRoot);
        if (!scroller) { buyAllOnCurrentView(curRoot, doneTab); return; }
        const origTop = scroller.scrollTop;
        let pos = 0, hops = 0;
        const stepH = Math.max(120, Math.floor(scroller.clientHeight * 0.78));
        const tick = () => {
          if (!alive() || !scroller.isConnected || totalBought >= MAX_LAB_BUYS) {
            try { scroller.scrollTop = origTop; } catch {}
            doneTab(); return;
          }
          scroller.scrollTop = pos;
          setTimeout(() => {
            if (!alive()) { doneTab(); return; }
            buyAllOnCurrentView(curRoot, () => {
              if (!alive() || !scroller.isConnected || totalBought >= MAX_LAB_BUYS) {
                try { scroller.scrollTop = origTop; } catch {}
                doneTab(); return;
              }
              const maxTop = scroller.scrollHeight - scroller.clientHeight;
              if (pos >= maxTop - 2 || hops >= 24) {
                try { scroller.scrollTop = origTop; } catch {}
                doneTab(); return;
              }
              pos = Math.min(maxTop, pos + stepH);
              hops++;
              tick();
            });
          }, 90);
        };
        tick();
      };
      ensureOnScreen('lab', alive, () => {
        if (!alive()) { finish(false); return; }
        const root = findLabContainer();
        if (!root) { finish(false); return; }
        const tabs = findLabTabsDOM(root);
        if (tabs.length >= 2) {
          const origTab = tabs.find((t) => isElemActive(t)) || tabs[0];
          let ti = 0;
          const stepT = () => {
            if (!alive() || ti >= tabs.length || totalBought >= MAX_LAB_BUYS) {
              if (origTab?.isConnected && !isElemActive(origTab)) { try { origTab.click(); } catch {} }
              finish(true); return;
            }
            const tb = tabs[ti++];
            if (tb?.isConnected) { try { tb.click(); } catch {} }
            setTimeout(() => scanAndBuyTab(findLabContainer() || root, () => setTimeout(stepT, 120)), 220);
          };
          stepT();
        } else {
          scanAndBuyTab(root, () => finish(true));
        }
      }, () => finish(false));
    };
    state.runPreRunLabBuildUpgrades = runPreRunLabBuildUpgrades;
    state.refreshPlannerCache = () => {
      harvestSaveAndBundle(cache); harvestAchSaveAndBundle(cache);
      harvestAchDOM(cache); harvestLabDOM(cache);
      syncBuildsWithProgress(cache);
      saveLeagueCache(cache);
    };
    const GRADE_RANK = { none: 0, bronze: 1, silver: 2, gold: 3, champion: 4, platinum: 4, master: 4 };
    const gradeOfDiff = (m, dk) => {
      const dObj = dk ? m?.byDiff?.[dk] : null;
      if (dObj) return (dObj.grade && dObj.grade !== 'none') ? dObj.grade : (dObj.bestTimeSec != null ? 'bronze' : 'none');
      if (dk) return 'none';
      return (m?.grade && m.grade !== 'none') ? m.grade : (m?.bestTimeSec != null ? 'bronze' : 'none');
    };
    // Resolve which difficulty Speedrun should run on a given map:
    // - Specific Diff (normal/hard/nightmare): always use that difficulty.
    // - Auto: check unlocked/scanned difficulties in ascending order (Normal -> Hard -> Nightmare)
    //   and pick the lowest difficulty that hasn't satisfied wantGrade yet; only move to next map when ALL satisfy!
    const resolveSpeedrunDiffForMap = (m, diffPref = 'auto', wantGrade = 'champion') => {
      const dp = String(diffPref || 'auto').toLowerCase();
      if (dp === 'normal' || dp === 'hard' || dp === 'nightmare') return dp;
      if (dp === 'current') return state.actualRunDiff ? String(state.actualRunDiff).toLowerCase() : '';
      const wantRank = wantGrade === 'any' ? 4 : (GRADE_RANK[wantGrade] || 4);
      // Every map has Normal -> Hard -> Nightmare (beating Normal unlocks Hard; beating Hard unlocks Nightmare)
      const diffs = ['normal', 'hard', 'nightmare'];
      for (const dk of diffs) {
        if ((GRADE_RANK[gradeOfDiff(m, dk)] || 0) < wantRank) return dk;
      }
      return diffs[diffs.length - 1];
    };
    // Mathematical Speedrun Boss-summon wait budget from Time Attack target clocks, differentiated by difficulty (Normal / Hard / Nightmare):
    // 3 regular zones + 1 final Sanctuary boss; reserve max 120s (2 min) per boss + 30s travel/portal per regular zone.
    //   Hard (+70% enemies) & Nightmare (+160% enemies) get higher starting wait ratios, distinct fallback clocks, and larger death-backoff steps & survival caps.
    const normSrDiff = (raw) => {
      const s = String(raw || '').toLowerCase();
      return /nightmare/i.test(s) ? 'nightmare' : /hard/i.test(s) ? 'hard' : 'normal';
    };
    const computeSpeedrunWaitBudget = (mapObj, diffKey, wantGrade = 'champion') => {
      const parseLim = (s) => { const mm = /(\d+):(\d+(?:\.\d+)?)/.exec(String(s || '')); return mm ? (+mm[1] * 60 + +mm[2]) : null; };
      const dk = normSrDiff(diffKey);
      const th = (mapObj?.byDiff?.[dk]?.thresholds) || {};
      const g = ['any', 'bronze', 'silver', 'gold', 'champion'].includes(wantGrade) ? wantGrade : 'champion';
      const diffProf = {
        normal:    { ratio: 0.45, minFloor: 25, maxSug: 105, bronze: 60,  deathStep: 30, survFloor: 150, fb: { silver: 1320, gold: 1020, champion: 780, any: 780 } },
        hard:      { ratio: 0.60, minFloor: 45, maxSug: 150, bronze: 105, deathStep: 35, survFloor: 210, fb: { silver: 1500, gold: 1140, champion: 870, any: 870 } },
        nightmare: { ratio: 0.75, minFloor: 75, maxSug: 210, bronze: 150, deathStep: 45, survFloor: 270, fb: { silver: 1680, gold: 1290, champion: 990, any: 990 } },
      }[dk];
      if (g === 'bronze') return { suggestedSec: diffProf.bronze, maxWaitSec: 360, survCapSec: 360, deathStep: diffProf.deathStep, targetSec: null, diff: dk };
      const targetSec = parseLim(th[g === 'any' ? 'champion' : g]) ?? (diffProf.fb[g] || 840);
      const BOSS_MAX = 120, ZONE_OVERHEAD = 30;
      const maxWaitSec = Math.max(0, Math.floor((targetSec - BOSS_MAX) / 3 - (BOSS_MAX + ZONE_OVERHEAD)));
      const survCapSec = Math.min(360, Math.max(maxWaitSec + (dk === 'nightmare' ? 120 : dk === 'hard' ? 90 : 60), diffProf.survFloor));
      const rawSug = Math.round((maxWaitSec * diffProf.ratio) / 5) * 5;
      const suggestedSec = maxWaitSec < 20
        ? (dk === 'nightmare' ? 45 : dk === 'hard' ? 25 : 0)
        : Math.min(survCapSec, Math.max(Math.min(maxWaitSec, diffProf.minFloor), Math.min(diffProf.maxSug, Math.min(maxWaitSec, rawSug))));
      return { suggestedSec, maxWaitSec, survCapSec, deathStep: diffProf.deathStep, targetSec, diff: dk };
    };
    state.computeSpeedrunWaitBudget = computeSpeedrunWaitBudget;
    // Shared per-run Speedrun Boss-summon wait adjuster (called immediately in diagnoseRunOutcome on death/win AND as fallback on menu return; deduplicated per runRef)
    state.adjustSpeedrunWaitOnEnd = ({ outcome = 'loss', runSec = 0, stage = 1, mapName = '', diff = '', smGrade = '', runRef = null } = {}) => {
      if (runRef && state.speedrunAdjustedRunRef === runRef) return null;
      if (runRef) state.speedrunAdjustedRunRef = runRef;
      if (!cfg.speedrunDelays || typeof cfg.speedrunDelays !== 'object') cfg.speedrunDelays = {};
      const srMapNm = mapName || state.actualRunMap || state.autoPlanTarget?.map || cfg.leagueTarget?.map || 'any';
      const srDiff = normSrDiff(diff || state.actualRunDiff || state.autoPlanTarget?.diff || cfg.leagueTarget?.diff || (cfg.speedrunDiff && !/^(?:auto|current)$/i.test(cfg.speedrunDiff) ? cfg.speedrunDiff : 'normal'));
      const srMapK = normId(srMapNm);
      const srKey = `${srMapK || 'any'}|${srDiff}`;
      const srMapObj = srMapK ? (cache.maps?.[srMapK] || null) : null;
      const srBudget = computeSpeedrunWaitBudget(srMapObj, srDiff, cfg.speedrunTargetGrade || 'champion');
      const hasSavedD = Object.prototype.hasOwnProperty.call(cfg.speedrunDelays, srKey) && Number.isFinite(Number(cfg.speedrunDelays[srKey]));
      const curD = Math.max(0, Math.min(360, hasSavedD ? Number(cfg.speedrunDelays[srKey]) : srBudget.suggestedSec));
      let gradeUpText = '';
      if (outcome === 'win') {
        const fmtSec = `${Math.floor(runSec / 60)}:${String(Math.floor(runSec % 60)).padStart(2, '0')}`;
        const cachedDiff = srMapK ? cache.maps?.[srMapK]?.byDiff?.[srDiff] : null;
        const th = cachedDiff?.thresholds || {};
        const parseLim = (s) => { const mm = /(\d+):(\d+(?:\.\d+)?)/.exec(String(s || '')); return mm ? (+mm[1] * 60 + +mm[2]) : null; };
        const fbLim = {
          normal:    { silver: 1320, gold: 1020, champion: 780 },
          hard:      { silver: 1500, gold: 1140, champion: 870 },
          nightmare: { silver: 1680, gold: 1290, champion: 990 },
        }[srDiff] || { silver: 1320, gold: 1020, champion: 780 };
        let earnedG = 'bronze';
        const sLim = parseLim(th.silver) ?? fbLim.silver;
        const gLim = parseLim(th.gold) ?? fbLim.gold;
        const cLim = parseLim(th.champion) ?? fbLim.champion;
        if (runSec > 0) {
          if (cLim != null && runSec < cLim) earnedG = 'champion';
          else if (gLim != null && runSec < gLim) earnedG = 'gold';
          else if (sLim != null && runSec < sLim) earnedG = 'silver';
        }
        if (smGrade && (GRADE_RANK[smGrade] || 0) > (GRADE_RANK[earnedG] || 0)) earnedG = smGrade;
        const prevRank = GRADE_RANK[cachedDiff?.grade || 'none'] || 0;
        const nextRank = GRADE_RANK[earnedG] || 1;
        if (srMapNm && srMapNm !== 'any' && typeof state.registerMapTimeAttack === 'function') {
          state.registerMapTimeAttack({ mapName: srMapNm, diff: srDiff, grade: earnedG, bestTimeSec: runSec, bestTimeText: fmtSec });
        }
        if (nextRank > prevRank) gradeUpText = `⚡ ${srMapNm} (${titleCase(earnedG)} · ${fmtSec})`;
        let nextD = curD;
        let adjNote = '';
        if (srBudget.targetSec != null && runSec > srBudget.targetSec) {
          const overSec = Math.ceil(runSec - srBudget.targetSec);
          const cut = Math.max(15, Math.min(45, Math.ceil((overSec / 3) / 5) * 5));
          nextD = Math.max(0, curD - cut);
          const tgtFmt = `${Math.floor(srBudget.targetSec / 60)}:${String(Math.floor(srBudget.targetSec % 60)).padStart(2, '0')}`;
          adjNote = ` — too slow by ${overSec}s (target ${tgtFmt}), cutting Boss wait (${curD}s → ${nextD}s)`;
        } else {
          nextD = Math.max(0, curD - 10);
          if (nextD < curD) adjNote = ` — pushing Boss summon earlier (${curD}s → ${nextD}s)`;
        }
        cfg.speedrunDelays[srKey] = nextD;
        save();
        log(`⚡ Speedrun WIN on ${srMapNm} [${titleCase(srDiff)}] (${fmtSec} → ${titleCase(earnedG)})${adjNote}`);
        if (cfg.autoPlan === 'speedrun') { state.autoPlanRecomputed = false; recomputeAutoPlan(); state.autoPlanRecomputed = true; }
        return { key: srKey, prev: curD, next: nextD, gradeUpText };
      } else {
        // Death backoff: bump wait by difficulty-aware step (extra +10s on Stage 1 early death), up to survCapSec so repeated deaths keep giving more XP time!
        const step = (srBudget.deathStep || 30) + ((stage || 1) <= 1 ? 10 : 0);
        const cap = srBudget.survCapSec || Math.min(360, Math.max(srBudget.maxWaitSec + 60, 150));
        const nextD = Math.min(cap, curD + step);
        cfg.speedrunDelays[srKey] = nextD;
        save();
        log(`⚡ Speedrun death (Stage ${stage || 1}) on ${srMapNm} [${titleCase(srDiff)}] — raising Boss wait (${curD}s → ${nextD}s / cap ${cap}s) for more XP/levels`);
        if (cfg.autoPlan === 'speedrun') recomputeAutoPlan();
        return { key: srKey, prev: curD, next: nextD, gradeUpText: '' };
      }
    };
    // Rank all unlocked Pokémon for Speedrun (Time Attack) on a given map (or globally when mapObj is null)
    const rankSpeedrunMons = (mapObj, ld) => {
      const owned = ld?.owned || Object.values(cache.mons || {}).filter((m) => m?.unlocked);
      if (!owned.length) return [];
      const mapK = normId(mapObj?.name || mapObj?.id || '');
      const hist = loadRunHistory();
      return owned.map((m) => {
        const mk = normId(m.id || m.name);
        let sc = 0;
        const why = [];
        const bReady = ld?.cross?.monReadiness?.get?.(mk);
        if (bReady?.complete) { sc += 42; why.push('Build ✓'); }
        else if (bReady && bReady.pct >= 50) { sc += 22; why.push(`Build ${bReady.pct}%`); }
        const kit = String(m.reqText || '');
        if (/\blegendary\s*:/i.test(kit)) { sc += 16; why.push('Legendary'); }
        const spdM = /\bspeed\s+(\d{2,3})\b/i.exec(kit);
        const atkM = /\battack\s+(\d{2,3})\b/i.exec(kit);
        const spaM = /\bsp\.?\s*atk\s+(\d{2,3})\b/i.exec(kit);
        const spdV = spdM ? +spdM[1] : 0;
        const offV = Math.max(atkM ? +atkM[1] : 0, spaM ? +spaM[1] : 0);
        if (spdV >= 95) { sc += 14; why.push(`Spd ${spdV}`); }
        else if (spdV >= 80) { sc += 8; }
        if (offV >= 100) { sc += 12; if (why.length < 2) why.push(`DPS ${offV}`); }
        else if (offV >= 85) { sc += 6; }
        const mapWins = hist.filter((r) => normId(r.partner) === mk && (!mapK || normId(r.map) === mapK) && r.outcome === 'win');
        if (mapWins.length) { sc += 20; why.push(`${mapWins.length}W`); }
        return { mon: m, name: m.name, score: sc, reason: why.slice(0, 2).join(' · ') || 'Fast DPS' };
      }).sort((a, b) => (b.score - a.score) || a.name.localeCompare(b.name));
    };
    // Pick the active Speedrun Pokémon respecting cfg.speedrunPickMode (auto | random | cycle | specific | keep)
    const pickSpeedrunMon = (mapObj, ld, advanceCycle = false) => {
      const owned = ld?.owned || Object.values(cache.mons || {}).filter((m) => m?.unlocked);
      if (!owned.length) return { mon: null, name: '', reason: '', keep: false };
      const mode = cfg.speedrunPickMode || 'auto';
      if (mode === 'keep') return { mon: null, name: '', reason: 'Keep current', keep: true };
      if (mode === 'specific' && cfg.speedrunPickMon) {
        const sp = owned.find((m) => normId(m.name) === normId(cfg.speedrunPickMon));
        return { mon: sp || null, name: sp?.name || cfg.speedrunPickMon, reason: 'Picked', keep: false };
      }
      if (mode === 'random') {
        const ranked = rankSpeedrunMons(mapObj, ld);
        const lastK = normId(state.lastSpeedrunMon || '');
        const pool = (ranked.length >= 2 && lastK) ? ranked.filter((x) => normId(x.name) !== lastK) : ranked;
        const pick = pool[Math.floor(Math.random() * pool.length)] || ranked[0];
        if (advanceCycle && pick?.name) state.lastSpeedrunMon = pick.name;
        return { mon: pick?.mon || null, name: pick?.name || '', reason: `Random · ${pick?.reason || ''}`.replace(/ · $/, ''), keep: false };
      }
      if (mode === 'cycle') {
        const ranked = rankSpeedrunMons(mapObj, ld);
        const idx = Math.max(0, Math.floor(cfg.speedrunCycleIdx || 0)) % ranked.length;
        const pick = ranked[idx] || ranked[0];
        if (advanceCycle) { cfg.speedrunCycleIdx = (idx + 1) % ranked.length; save(); }
        return { mon: pick?.mon || null, name: pick?.name || '', reason: `Cycle #${idx + 1}`, keep: false };
      }
      const ranked = rankSpeedrunMons(mapObj, ld);
      const top = ranked[0];
      return { mon: top?.mon || null, name: top?.name || '', reason: top?.reason || 'Fast DPS', keep: false };
    };
    state.registerDiscoveredMaps = (names, regionKey = '', allRegionTabs = null) => {
      if (!cache.meta) cache.meta = { runs: 0, maps: [], diffs: [], played: [] };
      if (!Array.isArray(cache.meta.maps)) cache.meta.maps = [];
      if (!cache.meta.mapRegions || typeof cache.meta.mapRegions !== 'object') cache.meta.mapRegions = {};
      if (!cache.maps || typeof cache.maps !== 'object') cache.maps = {};
      if (!cache.regions || typeof cache.regions !== 'object') cache.regions = {};
      if (!state.mapRegions || typeof state.mapRegions !== 'object') state.mapRegions = { ...cache.meta.mapRegions };
      let added = false;
      if (Array.isArray(allRegionTabs)) {
        for (const rt of allRegionTabs) {
          if (!rt?.key) continue;
          const prevR = cache.regions[rt.key] || { key: rt.key, label: titleCase(rt.key), unlocked: false };
          const nextR = { ...prevR, label: rt.label || prevR.label, unlocked: !rt.locked };
          if (prevR.unlocked !== nextR.unlocked || prevR.label !== nextR.label || !cache.regions[rt.key]) {
            cache.regions[rt.key] = nextR; added = true;
          }
        }
      }
      if (!Array.isArray(names) || !names.length) {
        if (added) { cache.__rev = (cache.__rev || 0) + 1; saveLeagueCache(cache); if (cfg.leagueOpen) render(); }
        return;
      }
      const have = new Set(cache.meta.maps.map((m) => normId(m)));
      let ordIdx = 0;
      for (const n of names) {
        const clean = String(n || '').replace(/\s+/g, ' ').trim();
        const k = normId(clean);
        if (!k || k.length < 3 || /^(?:filters?|random|search|all|shiny|wardrobe)$/.test(k) || cache.mons?.[k]) continue;
        if (!have.has(k)) { have.add(k); cache.meta.maps.push(clean); added = true; }
        if (regionKey && cache.meta.mapRegions[k] !== regionKey) {
          cache.meta.mapRegions[k] = regionKey;
          state.mapRegions[k] = regionKey;
          added = true;
        }
        const prevM = cache.maps[k] || { id: k, name: clean, region: regionKey || '', unlocked: true, grade: 'none', bestTimeText: '', bestTimeSec: null, byDiff: {} };
        const nextM = { ...prevM, name: clean, unlocked: true, region: regionKey || prevM.region || cache.meta.mapRegions[k] || '', order: ordIdx };
        if (!cache.maps[k] || prevM.unlocked !== nextM.unlocked || prevM.region !== nextM.region || prevM.name !== nextM.name || prevM.order !== nextM.order) {
          cache.maps[k] = nextM; added = true;
        }
        ordIdx++;
      }
      if (added) { cache.__rev = (cache.__rev || 0) + 1; saveLeagueCache(cache); if (cfg.leagueOpen) render(); }
    };
    state.registerMapEndlessBest = (mapName, sec) => {
      if (!mapName || !(sec > 0)) return;
      if (!cache.maps || typeof cache.maps !== 'object') cache.maps = {};
      const k = normId(mapName);
      if (!k || k.length < 3 || cache.mons?.[k]) return;
      const prev = cache.maps[k] || { id: k, name: mapName, region: cache.meta?.mapRegions?.[k] || '', unlocked: true, grade: 'none', bestTimeText: '', bestTimeSec: null, byDiff: {} };
      if ((prev.endlessBestSec || 0) >= sec) return;
      const mm = Math.floor(sec / 60), ss = Math.floor(sec % 60);
      const txt = `${mm}:${String(ss).padStart(2, '0')}`;
      cache.maps[k] = { ...prev, endlessBestSec: sec, endlessBestText: txt };
      cache.__rev = (cache.__rev || 0) + 1;
      saveLeagueCache(cache);
      if (cfg.leagueOpen) render();
      log(`♾️ Survival PB on ${prev.name}: ${txt}`);
    };
    state.registerMapTimeAttack = (ta) => {
      if (!ta || !ta.mapName) return;
      if (!cache.maps || typeof cache.maps !== 'object') cache.maps = {};
      const k = normId(ta.mapName);
      if (!k || k.length < 3 || cache.mons?.[k]) return;
      const prev = cache.maps[k] || { id: k, name: ta.mapName, region: ta.region || cache.meta?.mapRegions?.[k] || '', unlocked: true, grade: 'none', bestTimeText: '', bestTimeSec: null, byDiff: {} };
      const byDiff = { ...(prev.byDiff || {}) };
      const dk = String(ta.diff || 'normal').toLowerCase();
      const prevD = byDiff[dk] || {};
      const nextGrade = (GRADE_RANK[ta.grade] || 0) >= (GRADE_RANK[prevD.grade] || 0) ? (ta.grade || 'none') : (prevD.grade || 'none');
      const nextSec = (ta.bestTimeSec != null && (prevD.bestTimeSec == null || ta.bestTimeSec < prevD.bestTimeSec)) ? ta.bestTimeSec : (prevD.bestTimeSec ?? ta.bestTimeSec ?? null);
      const nextTxt = (ta.bestTimeSec != null && nextSec === ta.bestTimeSec) ? (ta.bestTimeText || prevD.bestTimeText || '') : (prevD.bestTimeText || ta.bestTimeText || '');
      byDiff[dk] = {
        grade: nextGrade,
        bestTimeText: nextTxt,
        bestTimeSec: nextSec,
        thresholds: ta.thresholds && Object.keys(ta.thresholds).length ? ta.thresholds : (prevD.thresholds || {}),
        nextGrade: ta.nextGrade ?? prevD.nextGrade ?? '',
        nextNeed: ta.nextNeed ?? prevD.nextNeed ?? '',
      };
      let bestG = prev.grade || 'none', bestSec = prev.bestTimeSec ?? null, bestTxt = prev.bestTimeText || '';
      for (const dObj of Object.values(byDiff)) {
        if ((GRADE_RANK[dObj.grade] || 0) > (GRADE_RANK[bestG] || 0)) bestG = dObj.grade;
        if (dObj.bestTimeSec != null && (bestSec == null || dObj.bestTimeSec < bestSec)) { bestSec = dObj.bestTimeSec; bestTxt = dObj.bestTimeText || ''; }
      }
      const nextUnown = ta.unown ? { ...(prev.unown || {}), ...ta.unown } : (prev.unown || null);
      const next = { ...prev, name: ta.mapName, region: ta.region || prev.region || cache.meta?.mapRegions?.[k] || '', unlocked: true, grade: bestG, bestTimeSec: bestSec, bestTimeText: bestTxt, byDiff, ...(nextUnown ? { unown: nextUnown } : {}) };
      if (JSON.stringify(next) !== JSON.stringify(prev)) {
        cache.maps[k] = next;
        cache.__rev = (cache.__rev || 0) + 1;
        saveLeagueCache(cache);
      }
    };
    if (cache.meta?.mapRegions && typeof cache.meta.mapRegions === 'object') {
      // Prune any accidental non-map keys (Pokémon names or League UI buttons like "filters"/"random")
      for (const mk of Object.keys(cache.meta.mapRegions)) {
        if (/^(?:filters?|random|search|all|shiny|wardrobe)$/.test(mk) || cache.mons?.[mk]) delete cache.meta.mapRegions[mk];
      }
      state.mapRegions = { ...cache.meta.mapRegions, ...(state.mapRegions || {}) };
    }

    const placeLeague = (commitCfg = false) => {
      let availH = Math.max(120, (typeof innerHeight === 'number' ? innerHeight : 720) - 24);
      if (typeof state.clampPanelToViewport === 'function') {
        const cl = (cfg.leagueX != null && cfg.leagueY != null)
          ? state.clampPanelToViewport(el, { x: cfg.leagueX, y: cfg.leagueY, fallbackW: 340, fallbackH: 48, pad: 8 })
          : state.clampPanelToViewport(el, { pad: 8 });
        if (commitCfg && cl.x != null) { cfg.leagueX = cl.x; cfg.leagueY = cl.y; }
        availH = cl.y != null ? Math.max(120, cl.vh - cl.y - 8) : cl.maxH;
      } else {
        if (cfg.leagueX != null && cfg.leagueY != null) {
          const lx = Math.max(8, Math.min(innerWidth - 348, cfg.leagueX));
          const ly = Math.max(8, Math.min(innerHeight - 60, cfg.leagueY));
          if (commitCfg) { cfg.leagueX = lx; cfg.leagueY = ly; }
          el.style.left = lx + 'px'; el.style.top = ly + 'px';
        }
        const top = el.getBoundingClientRect().top;
        availH = Math.max(120, innerHeight - top - 8);
        el.style.maxHeight = availH + 'px';
      }
      const lbody = el.querySelector('.lbody');
      if (lbody) lbody.style.maxHeight = Math.max(90, availH - 48) + 'px';
    };
    state.placeLeague = placeLeague;
    const matchesQ = (...parts) => !query || parts.join(' ').toLowerCase().includes(query);
    const progBar = (m) => {
      if (!(m?.max > 0)) return '';
      const cur = Math.max(0, Number(m.cur) || 0), max = Number(m.max) || 0;
      const pct = Math.min(100, Math.round((cur / max) * 100));
      return `<div class="lprog-row"><div class="lprog"><i style="width:${pct}%"></i></div><span class="lprog-txt">${cur.toLocaleString()} / ${max.toLocaleString()}</span></div>`;
    };
    const isTuned = (nm) => !!cfg.leagueTarget && cfg.leagueTarget.name === nm;
    // Stuck-target rotation tracker, rolling Run History & pre/post-run progress snapshot
    let preRunSnap = null;
    let preRunTargetSig = '';
    let preRunMeta = null;
    const stuckTracker = { sig: '', streak: 0, skippedSigs: new Set() };
    const loadRunHistory = () => {
      try {
        const arr = JSON.parse(localStorage.getItem(RUN_HIST_KEY) || '[]');
        return Array.isArray(arr) ? arr : [];
      } catch { return []; }
    };
    const saveRunHistory = (list) => {
      try { localStorage.setItem(RUN_HIST_KEY, JSON.stringify((list || []).slice(0, 25))); } catch {}
    };
    const pushToGoalQueue = (item) => {
      if (!item || !item.mode) return;
      const q = Array.isArray(cfg.goalQueue) ? [...cfg.goalQueue] : [];
      const sig = `${item.mode}::${item.label || ''}::${item.goal?.kind || ''}:${item.goal?.key || ''}::${item.monKey || ''}:${item.planId || ''}`;
      if (q.some((x) => x.sig === sig)) { log(`Already in Goal Queue: ${item.label}`); return; }
      q.push({ ...item, sig, addedAt: Date.now() });
      cfg.goalQueue = q.slice(0, 12);
      save();
      log(`📋 Added to Goal Queue: ${item.label}`);
      render();
    };
    const startNextQueuedGoal = (completedLabel = '') => {
      const q = Array.isArray(cfg.goalQueue) ? [...cfg.goalQueue] : [];
      if (!q.length) return false;
      const next = q.shift();
      cfg.goalQueue = q;
      if (next.mode === 'league' && next.goal) {
        cfg.leagueGoal = next.goal;
        pickerKind = normPickerKind(next.goal.kind);
      } else if (next.mode === 'build') {
        if (next.monKey != null) cfg.targetBuildMon = next.monKey;
        if (next.planId != null) cfg.targetBuildPlan = next.planId;
      } else if (next.mode === 'speedrun') {
        if (next.targetGrade) cfg.speedrunTargetGrade = next.targetGrade;
        if (next.diff) cfg.speedrunDiff = next.diff;
        state.autoPlanPinSig = next.pinSig || '';
      }
      cfg.autoPlan = next.mode;
      cfg.autoRestart = true;
      state.autoPickedStarter = null;
      state.autoPickedPlan = null;
      state.autoStartAt = 0;
      stuckTracker.skippedSigs.clear();
      stuckTracker.streak = 0;
      save();
      if (typeof syncBot === 'function') syncBot();
      log(completedLabel ? `📋 "${completedLabel}" done → Queue advancing to: ${next.label}` : `📋 Starting Goal Queue: ${next.label}`);
      recomputeAutoPlan();
      return true;
    };
    const takeProgressSnapshot = (c) => {
      const unlockedSet = new Set();
      const monProg = {};
      let shinies = 0;
      for (const [k, m] of Object.entries(c?.mons || {})) {
        if (!m) continue;
        if (m.unlocked) unlockedSet.add(k);
        else monProg[k] = (m.cur || 0) + (m.eligible ? 1000000 : 0);
        if (m.shiny) shinies++;
      }
      const achProg = {};
      for (const [k, a] of Object.entries(c?.achs || {})) {
        if (!a) continue;
        achProg[k] = (a.cur || 0) + (a.done ? 100000 : 0) + (a.claimable ? 200000 : 0) + (a.claimed ? 500000 : 0);
      }
      let buildMissing = 0;
      for (const b of Object.values(c?.builds || {})) {
        for (const it of dedupeBuildItems(b?.items)) { if (!it.owned || it.locked) buildMissing++; }
      }
      return { unlockedSet, shinies, dust: readCurrentStardust(), monProg, achProg, buildMissing, ts: Date.now() };
    };
    const setGoal = (goal) => { cfg.leagueGoal = goal; pickerKind = normPickerKind(goal.kind); stuckTracker.skippedSigs.clear(); stuckTracker.streak = 0; save(); if (cfg.autoPlan === 'league') recomputeAutoPlan(); else render(); };
    const pinGoal = (goal) => {
      const list = Array.isArray(cfg.pinnedTargets) ? [...cfg.pinnedTargets] : [];
      if (!list.some((x) => x.kind === goal.kind && x.key === goal.key && x.label === goal.label)) {
        list.push(goal);
        cfg.pinnedTargets = list.slice(-8);
        save();
      }
    };

    // Sync active scanned Build Plan strictly for the matching Pokémon (never falls back to another Pokémon's build!)
    const syncActiveBuildItems = (partnerHint = '', strictInRun = false) => {
      const allB = Object.values(cache.builds || {});
      const candKeys = new Set();
      const addK = (v) => { const k = normId(v || ''); if (k && k.length >= 2) candKeys.add(k); };
      addK(partnerHint);
      if (strictInRun || state.run) {
        addK(state.runStarterSpecies);
        addK(state.run?.player?.starter);
        addK(state.run?.player?.baseSpecies);
        addK(state.run?.player?.species);
        addK(state.run?.player?.name);
      } else if (!candKeys.size) {
        addK(state.autoPlanTarget?.partner);
        addK(cfg.leagueTarget?.partner);
      }
      const matchesMon = (b) => {
        if (!b || !candKeys.size) return false;
        const bpk = b.partnerKey || normId(b.partner || '');
        return !!bpk && candKeys.has(bpk);
      };
      let bld = null;
      // Priority 1: Active Auto-Build Architect Blueprint if it matches this Pokémon
      if (cfg.architectBuild && matchesMon(cfg.architectBuild)) {
        bld = cfg.architectBuild;
      }
      // Priority 2: User-selected scanned Build Plan for this Pokémon
      if (!bld && cfg.targetBuildPlan && cache.builds?.[cfg.targetBuildPlan] && matchesMon(cache.builds[cfg.targetBuildPlan])) {
        bld = cache.builds[cfg.targetBuildPlan];
      }
      // Priority 3: In-game Selected or first scanned Build Plan for this Pokémon
      if (!bld && candKeys.size) {
        bld = allB.find((b) => matchesMon(b) && b.selected)
          || allB.find((b) => matchesMon(b))
          || null;
      }
      // Priority 4: Auto-Architect fallback when enabled and no scanned plan exists for this Pokémon
      if (!bld && cfg.autoArchitect && candKeys.size && typeof state.generateArchitectBlueprint === 'function') {
        const firstK = [...candKeys][0];
        const autoBp = state.generateArchitectBlueprint({
          cache, monKey: firstK, monName: partnerHint || state.runStarterSpecies || '',
          archetype: cfg.speedrunMode ? 'speedrun' : (cfg.endlessMode ? 'survival' : (cfg.architectArchetype || 'balanced')),
          mapKey: state.run?.mapId || cfg.architectMap || '',
        });
        if (autoBp && autoBp.items?.length) bld = autoBp;
      }
      const itemSet = new Set();
      const moveSet = new Set();
      const fusionMoveSet = new Set();
      const fusionSet = new Set();
      if (bld) {
        for (const it of dedupeBuildItems(bld.items)) {
          const keys = [it.key, normId(it.name || '')].filter((k) => k && k.length >= 3);
          for (const k of keys) {
            itemSet.add(k);
            if (it.kind === 'move') {
              moveSet.add(k);
              if (it.forFusion) fusionMoveSet.add(k);
            } else if (it.kind === 'fusion') {
              fusionSet.add(k);
            }
          }
        }
      }
      state.activeBuildItemNames = itemSet;
      state.activeBuildMoveNames = moveSet;
      state.activeBuildFusionMoveNames = fusionMoveSet;
      state.activeBuildFusionNames = fusionSet;
      state.activeBuildObj = bld;
      return bld;
    };
    state.syncActiveBuildItems = syncActiveBuildItems;
    const pickBuildPlanNameFor = (partnerName) => {
      const pk = normId(partnerName || '');
      if (!pk) return '';
      if (cfg.targetBuildPlan && cache.builds?.[cfg.targetBuildPlan]) {
        const tb = cache.builds[cfg.targetBuildPlan];
        const tbPk = tb.partnerKey || normId(tb.partner || '');
        if (tbPk && tbPk === pk) return tb.name || '';
      }
      return '';
    };

    // Resolve which Pokémon Auto-Run should play when a challenge has multiple equally capable suggested Pokémon
    const resolveRunPick = (equalMons, fallbackPartner = '', advanceCycle = false) => {
      const mode = cfg.runPickMode || 'auto';
      if (mode === 'keep') return '';
      const pool = [...new Set((Array.isArray(equalMons) ? equalMons : []).filter((n) => n && !/any\s*(unlocked\s*)?partner/i.test(n)))];
      const def = pool[0] || (fallbackPartner && !/any\s*(unlocked\s*)?partner/i.test(fallbackPartner) ? fallbackPartner : '');
      if (pool.length <= 1) return def;
      if (mode === 'random') {
        const prevK = normId(state.lastRandomPickMon || '');
        const varied = pool.length >= 2 ? pool.filter((n) => normId(n) !== prevK) : pool;
        const chosen = varied[Math.floor(Math.random() * varied.length)] || pool[0];
        if (advanceCycle) state.lastRandomPickMon = chosen;
        return chosen;
      }
      if (mode === 'cycle') {
        const idx = Math.max(0, Math.floor(+cfg.runPickCycleIdx || 0));
        const chosen = pool[idx % pool.length] || pool[0];
        if (advanceCycle) { cfg.runPickCycleIdx = (idx + 1) % pool.length; save(); }
        return chosen;
      }
      if (mode === 'specific' && cfg.runPickMon) {
        const wantK = normId(cfg.runPickMon);
        const match = pool.find((n) => normId(n) === wantK);
        if (match) return match;
      }
      return def;
    };

    const recomputeAutoPlan = () => {
      harvestSaveAndBundle(cache);
      harvestAchSaveAndBundle(cache);
      harvestAchDOM(cache);
      saveLeagueCache(cache);
      const ld = analyzeLeague(cache);
      state.autoPickedStarter = null;            // Re-evaluate starter selection cleanly for the newly computed run
      // Resolve the best Pokémon to mark via "Look for <name>" whenever a challenge or run requires capturing 1+ Pokémon!
      const resolveCaptureWantedMon = ({ explicitWanted = '', parsed = null, targets = null, tags = null, goalMode = '', title = '', map = '', ldObj = ld }) => {
        const allTags = new Set([...(tags || []), ...(parsed?.tags || [])]);
        const catchTgt = (targets || []).find((t) => t?.kind === 'catch' && t.name);
        const capNamed = parsed?.reqCaptureMonNames?.[0] || '';
        const needsCapture = !!(capNamed || catchTgt || allTags.has('catch') || goalMode === 'catch' || /\b(?:catch|capture|capturar|atrapar|捕获|捕捉)\b/i.test(title || ''));
        let wantMon = explicitWanted || capNamed || catchTgt?.name || '';
        if (!wantMon && (needsCapture || (cfg.autoWanted && allTags.has('shiny')))) {
          const mapK = normId(map || '');
          const elig = ldObj?.eligible || [];
          const pickElig = (mapK && elig.find((e) => e.mon?.habitats?.some((h) => normId(h) === mapK))) || elig[0] || null;
          if (pickElig) {
            wantMon = pickElig.mon.name;
          } else {
            const pool = (ldObj?.allMons || []).filter((m) => m && m.name && !/^#?\d+$/.test(m.name) && (!m.unlocked || (allTags.has('shiny') && !m.shiny)));
            const byMap = (mapK && pool.find((m) => m.habitats?.some((h) => normId(h) === mapK))) || pool[0] || null;
            if (byMap) wantMon = byMap.name;
          }
        }
        return { wantMon, requireWanted: !!(wantMon && (needsCapture || cfg.autoWanted)) };
      };
      state.resolveCaptureWantedMon = resolveCaptureWantedMon;

      if (cfg.autoPlan === 'league') {
        const rm = buildRoadmap(cfg.leagueGoal, ld);
        if (rm.done) {
          if (startNextQueuedGoal(rm.title)) return;
          cfg.autoPlan = null; cfg.autoRestart = false;
          state.autoPlanTarget = null;
          applyLeagueTune(null, syncBot); // Restore normal pre-tune settings when Auto-Run finishes
          save(); if (typeof syncBot === 'function') syncBot();
          log(`🏆 Target complete (${rm.title}) — Auto-Run finished & normal settings restored!`);
          render();
          return;
        }
        const candList = (Array.isArray(rm.choices) && rm.choices.length) ? rm.choices : (rm.next ? [rm.next] : []);
        const stackedPool = Array.isArray(rm.stackedChoices) && rm.stackedChoices.length
          ? rm.stackedChoices
          : candList.filter((c) => (c.stacked?.length || 0) >= 2);
        const notSkipped = (c) => !(cfg.autoRotateStuck && stuckTracker.skippedSigs.size && stuckTracker.skippedSigs.has(`league::${c.playMon || ''}::${c.title || ''}`));
        let nx = null;
        if (cfg.autoPlanStacked) {
          if (state.autoPlanPinSig) {
            const pinned = (rm.steps || []).find((s) => s.isStacked && s.stackSig === state.autoPlanPinSig && s.choice)?.choice
              || stackedPool.find((c) => c.stackSig === state.autoPlanPinSig)
              || null;
            if (pinned && notSkipped(pinned)) nx = pinned;
            else state.autoPlanPinSig = '';
          }
          if (!nx) nx = stackedPool.find(notSkipped) || stackedPool[0] || candList.find(notSkipped) || candList[0] || rm.next;
        } else {
          nx = candList.find(notSkipped) || candList[0] || rm.next;
        }
        const parsed = nx?.tunePayload ? parseChallenge({ id: 'tmp', name: nx.title, reqText: nx.tunePayload.reqText || nx.sub || '' }, ld.allMons, ld.cIdx) : null;
        const tgtMap = nx?.tunePayload?.map || nx?.catchMap || nx?.rec?.bestMap || nx?.ch?.p?.reqMap || parsed?.reqMap || '';
        const tgtDiff = nx?.tunePayload?.diff || nx?.rec?.bestDiff || nx?.ch?.p?.reqDiff || parsed?.reqDiff || '';
        const capInfo = resolveCaptureWantedMon({
          explicitWanted: nx?.tunePayload?.wantedMon || nx?.wantedMon || '',
          parsed,
          targets: nx?.tunePayload?.targets,
          tags: nx?.tunePayload?.tags,
          goalMode: nx?.tunePayload?.goalMode || parsed?.goalMode || '',
          title: nx?.title || '',
          map: tgtMap,
        });
        const wantMon = capInfo.wantMon;
        const wantMap = tgtMap || (wantMon ? (cache.mons?.[normId(wantMon)]?.habitats?.[0] || '') : '');
        const eqPool = nx?.equalMons?.length ? nx.equalMons : (nx?.tunePayload?.equalPartners?.length ? nx.tunePayload.equalPartners : (nx?.playMon ? [nx.playMon] : (ld.recommendations[0]?.equalMons || [])));
        const partnerName = resolveRunPick(eqPool, nx?.playMon || ld.recommendations[0]?.mon.name || '', true);
        if (nx?.tunePayload) applyLeagueTune({ ...nx.tunePayload, partner: partnerName || nx.tunePayload.partner, equalPartners: eqPool, map: wantMap, diff: tgtDiff, wantedMon: wantMon, goalLabel: rm.title, goalPct: rm.pct }, syncBot);
        state.autoPlanTarget = {
          mode: 'league',
          stacked: !!cfg.autoPlanStacked,
          stackCount: nx?.stacked?.length || nx?.tunePayload?.totalStacked || 0,
          partner: partnerName,
          equalPartners: eqPool,
          map: wantMap,
          diff: tgtDiff,
          wantedMon: wantMon,
          buildPlanName: pickBuildPlanNameFor(partnerName),
          goalLabel: rm.title,
          goalPct: rm.pct,
          title: nx?.title || cfg.leagueGoal?.label || 'League Run',
        };
        syncActiveBuildItems(partnerName);
        if (capInfo.requireWanted && wantMon && state.wantedVerifiedKey !== normId(wantMon)) {
          state.preRunWantedPending = wantMon;
          state.preRunWantedForce = true;
        }
        log(`Auto-Run (${cfg.autoPlanStacked ? 'League Stacked' : 'League'}): Play ${state.autoPlanTarget.partner || 'Current'}${eqPool.length > 1 ? ` (${cfg.runPickMode || 'auto'} of ${eqPool.length})` : ''}${wantMon && capInfo.requireWanted ? ` · Look for ${wantMon}` : ''}${wantMap ? ` on ${wantMap}` : ''} → ${state.autoPlanTarget.title}`);
      } else if (cfg.autoPlan === 'stardust') {
        const ad = analyzeAchievements(cache, ld);
        if (ad.all.length > 0 && ad.doable.length === 0 && Array.isArray(cfg.goalQueue) && cfg.goalQueue.length > 0) {
          if (startNextQueuedGoal('Stardust Achievements')) return;
        }
        const dustStackPool = [...(ad.mergedDustRuns || ad.dustRuns || [])]
          .filter((r) => (r.matched?.length || 0) >= 2)
          .sort((a, b) => (b.matched.length - a.matched.length) || (b.totalVal - a.totalVal) || (b.totalDust - a.totalDust));
        const stackedDustRun = cfg.autoPlanStacked
          ? (dustStackPool.find((r) => !(cfg.autoRotateStuck && stuckTracker.skippedSigs.size && stuckTracker.skippedSigs.has(`stardust::${r.mon?.name || ''}::${r.matched.length} Stacked (+${r.totalDust})`))) || dustStackPool[0] || null)
          : null;
        const topItem = stackedDustRun
          ? (stackedDustRun.matched[0]?.it || null)
          : ((cfg.autoRotateStuck && stuckTracker.skippedSigs.size)
            ? (ad.doable.find((it) => !stuckTracker.skippedSigs.has(`stardust::${it.bestMon?.name || ''}::${it.ach.name}${it.ach.dust ? ` (+${it.ach.dust})` : ''}`)) || ad.doable[0] || null)
            : (ad.doable[0] || null));
        const topRun = stackedDustRun || ad.dustRuns[0] || null;
        startStardustGrind(ld, ad, syncBot, topItem, stackedDustRun ? { stackedRun: stackedDustRun } : null);
        const eqPool = stackedDustRun?.equalMons?.length
          ? stackedDustRun.equalMons
          : (topItem?.bestMons?.length ? topItem.bestMons.map((m) => m.name) : (topRun?.equalMons?.length ? topRun.equalMons : [topItem?.bestMon?.name || topRun?.mon?.name || ld.owned[0]?.name].filter(Boolean)));
        const partnerName = resolveRunPick(eqPool, (stackedDustRun ? stackedDustRun.mon?.name : '') || topItem?.bestMon?.name || topRun?.mon?.name || ld.owned[0]?.name || '', true);
        const stackedItems = stackedDustRun ? stackedDustRun.matched.map((x) => x.it) : (topItem ? [topItem] : []);
        const dustCap = resolveCaptureWantedMon({
          parsed: topItem?.p || null,
          tags: [...new Set(stackedItems.flatMap((x) => x.p?.tags || []))],
          goalMode: topItem?.p?.goalMode || '',
          title: stackedDustRun ? stackedItems.map((x) => x.ach.name).join(' ') : (topItem?.ach?.name || ''),
          map: (stackedDustRun ? stackedDustRun.bestMap : '') || topItem?.p?.reqMap || '',
        });
        const dustMap = (stackedDustRun ? stackedDustRun.bestMap : '') || topItem?.p?.reqMap || (dustCap.wantMon ? (cache.mons?.[normId(dustCap.wantMon)]?.habitats?.[0] || '') : '');
        const dustDiff = (stackedDustRun ? stackedDustRun.bestDiff : '') || topItem?.p.reqDiff || '';
        if (cfg.leagueTarget) {
          if (partnerName) { cfg.leagueTarget.partner = partnerName; cfg.leagueTarget.equalPartners = eqPool; }
          if (dustCap.wantMon) cfg.leagueTarget.wantedMon = dustCap.wantMon;
          if (dustMap && !cfg.leagueTarget.map) cfg.leagueTarget.map = dustMap;
          if (dustDiff && !cfg.leagueTarget.diff) cfg.leagueTarget.diff = dustDiff;
          save();
        }
        state.autoPlanTarget = {
          mode: 'stardust',
          stacked: !!stackedDustRun,
          stackCount: stackedDustRun ? stackedDustRun.matched.length : (topItem ? 1 : 0),
          partner: partnerName,
          equalPartners: eqPool,
          map: dustMap,
          diff: dustDiff,
          wantedMon: dustCap.wantMon || '',
          buildPlanName: pickBuildPlanNameFor(partnerName),
          title: stackedDustRun
            ? `${stackedDustRun.matched.length} Stacked${stackedDustRun.totalDust ? ` (+${stackedDustRun.totalDust})` : ''}`
            : (topItem ? `${topItem.ach.name}${topItem.ach.dust ? ` (+${topItem.ach.dust})` : ''}` : 'Boss + Rift Stardust'),
        };
        if (dustCap.requireWanted && dustCap.wantMon && state.wantedVerifiedKey !== normId(dustCap.wantMon)) {
          state.preRunWantedPending = dustCap.wantMon;
          state.preRunWantedForce = true;
        }
        syncActiveBuildItems(partnerName);
        log(`Auto-Run (${cfg.autoPlanStacked ? 'Dust Stacked' : 'Dust'}): Play ${state.autoPlanTarget.partner || 'Current'}${eqPool.length > 1 ? ` (${cfg.runPickMode || 'auto'} of ${eqPool.length})` : ''}${dustCap.requireWanted && dustCap.wantMon ? ` · Look for ${dustCap.wantMon}` : ''} → ${state.autoPlanTarget.title}`);
      } else if (cfg.autoPlan === 'tasks') {
        const ad = analyzeAchievements(cache, ld);
        const isTaskItem = (it) => !!(it && (String(it.key || it.ach?.id || '').startsWith('task_') || /^\[task\]/i.test(it.ach?.name || '')) && !/prize\s+of\s+the\s+(?:day|week)/i.test(it.ach?.name || ''));
        const pendingTasks = (ad.incomplete || [])
          .filter(isTaskItem)
          .sort((a, b) => ((b.status === 'doable' ? 1 : 0) - (a.status === 'doable' ? 1 : 0)) || (b.pct - a.pct) || ((b.ach.dust || 0) - (a.ach.dust || 0)));
        if (!pendingTasks.length) {
          cfg.autoPlan = null; cfg.autoRestart = false; state.autoPlanTarget = null;
          applyLeagueTune(null, syncBot); // Restore normal pre-tune settings
          save(); if (typeof syncBot === 'function') syncBot();
          render();
          log('📋 Auto-Run (Tasks): all scanned Daily & Weekly Tasks complete!');
          if (Array.isArray(cfg.goalQueue) && cfg.goalQueue.length) startNextQueuedGoal('Daily & Weekly Tasks');
          return;
        }
        const topTask = ((cfg.autoRotateStuck && stuckTracker.skippedSigs.size)
          ? pendingTasks.find((it) => !stuckTracker.skippedSigs.has(`tasks::${it.bestMon?.name || ''}::${it.ach.name}`))
          : null) || pendingTasks[0];
        startStardustGrind(ld, ad, syncBot, topTask);
        const eqPool = topTask.bestMons?.length ? topTask.bestMons.map((m) => m.name) : [topTask.bestMon?.name || ld.owned[0]?.name].filter(Boolean);
        const partnerName = resolveRunPick(eqPool, topTask.bestMon?.name || ld.owned[0]?.name || '', true);
        const taskCap = resolveCaptureWantedMon({
          parsed: topTask.p || null,
          tags: pendingTasks.flatMap((it) => it.p?.tags || []),
          goalMode: topTask.p?.goalMode || '',
          title: topTask.ach?.name || '',
          map: topTask.p?.reqMap || '',
        });
        const taskMap = topTask.p?.reqMap || (taskCap.wantMon ? (cache.mons?.[normId(taskCap.wantMon)]?.habitats?.[0] || '') : '');
        const taskLabel = `📋 Finish Tasks (${pendingTasks.length} left)`;
        if (cfg.leagueTarget) {
          cfg.leagueTarget.goalLabel = taskLabel;
          cfg.leagueTarget.partner = partnerName || cfg.leagueTarget.partner;
          cfg.leagueTarget.equalPartners = eqPool;
          if (taskMap) cfg.leagueTarget.map = taskMap;
          if (taskCap.wantMon) cfg.leagueTarget.wantedMon = taskCap.wantMon;
          cfg.leagueTarget.targets = pendingTasks.slice(0, 6).map((it) => ({
            id: `dust:${it.key}`, kind: 'dust', name: it.ach.name, reqText: it.ach.desc || it.ach.name,
            cur: it.ach.cur || 0, max: it.ach.max || 0, dust: it.ach.dust || 0,
            oneRun: !!it.p?.oneRun, tags: it.p?.tags || [], types: it.p?.reqTypes || [], goalMode: it.p?.goalMode || 'stardust',
          }));
          save();
        }
        state.autoPlanTarget = {
          mode: 'tasks',
          partner: partnerName,
          equalPartners: eqPool,
          wantedMon: taskCap.wantMon || '',
          map: taskMap,
          diff: topTask.p?.reqDiff || '',
          buildPlanName: pickBuildPlanNameFor(partnerName),
          goalLabel: taskLabel,
          title: `${topTask.ach.name}${topTask.ach.dust ? ` (+${topTask.ach.dust})` : ''}`,
        };
        if (taskCap.requireWanted && taskCap.wantMon && state.wantedVerifiedKey !== normId(taskCap.wantMon)) {
          state.preRunWantedPending = taskCap.wantMon;
          state.preRunWantedForce = true;
        }
        syncActiveBuildItems(partnerName);
        log(`Auto-Run (Tasks): Play ${state.autoPlanTarget.partner || 'Current'}${taskCap.requireWanted && taskCap.wantMon ? ` · Look for ${taskCap.wantMon}` : ''} → ${state.autoPlanTarget.title} (${pendingTasks.length} task(s) left)`);
      } else if (cfg.autoPlan === 'speedrun') {
        // Speedrun (Time Attack) Auto-Run: pick the lowest-graded unlocked map (or pinned map) and run fastest DPS/Speed build!
        const allMapObjs = Object.values(cache.maps || {}).filter((m) => m && m.unlocked);
        // Backfill from cache.meta.mapRegions if user hasn't clicked individual maps yet
        if (!allMapObjs.length && cache.meta?.mapRegions) {
          for (const [mk, rk] of Object.entries(cache.meta.mapRegions)) {
            if (/^(?:filters?|random|search|all|shiny|wardrobe)$/.test(mk) || cache.mons?.[mk]) continue;
            const fullNm = (cache.meta.maps || []).find((x) => normId(x) === mk) || titleCase(mk);
            allMapObjs.push({ id: mk, name: fullNm, region: rk, unlocked: true, grade: 'none', bestTimeText: '', bestTimeSec: null, byDiff: {} });
          }
        }
        const effSrDiff = cfg.speedrunDiff || 'auto';
        const wantGrade = ['any', 'bronze', 'silver', 'gold', 'champion'].includes(cfg.speedrunTargetGrade) ? cfg.speedrunTargetGrade : 'champion';
        const wantRank = wantGrade === 'any' ? 5 : (GRADE_RANK[wantGrade] || 4);
        const resolveDiffKeyForMap = (m) => resolveSpeedrunDiffForMap(m, effSrDiff, wantGrade);
        const gradeForTargetDiff = (m) => gradeOfDiff(m, resolveDiffKeyForMap(m));
        const timeForTargetDiff = (m) => { const dk = resolveDiffKeyForMap(m); return dk ? (m.byDiff?.[dk]?.bestTimeText || '') : (m.bestTimeText || ''); };
        const srRegOrd = ['kanto', 'johto', 'hoenn', 'sinnoh', 'unova', 'kalos', 'alola', 'galar', 'paldea'];
        const regIdx = (r) => { const i = srRegOrd.indexOf(r || ''); return i >= 0 ? i : 99; };
        allMapObjs.sort((a, b) => (regIdx(a.region) - regIdx(b.region)) || ((a.order ?? 999) - (b.order ?? 999)) || (a.name || '').localeCompare(b.name || ''));
        const pinMapK = state.autoPlanPinSig?.startsWith('map:') ? state.autoPlanPinSig.slice(4) : '';
        const pendingMaps = wantGrade === 'any' ? allMapObjs : allMapObjs.filter((m) => (GRADE_RANK[gradeForTargetDiff(m)] || 0) < wantRank);
        if (!pinMapK && wantGrade !== 'any' && allMapObjs.length && !pendingMaps.length) {
          const diffTagDone = (effSrDiff === 'normal' || effSrDiff === 'hard' || effSrDiff === 'nightmare') ? ` [${titleCase(effSrDiff)}]` : ' [All Diffs]';
          cfg.autoPlan = null; cfg.autoRestart = false; state.autoPlanTarget = null;
          applyLeagueTune(null, syncBot); // Restore normal pre-tune settings
          save(); if (typeof syncBot === 'function') syncBot();
          render();
          log(`⚡ Speedrun complete — all ${allMapObjs.length} unlocked map(s) reached ${titleCase(wantGrade)}+${diffTagDone}!`);
          if (Array.isArray(cfg.goalQueue) && cfg.goalQueue.length) startNextQueuedGoal();
          return;
        }
        const targetMap = (pinMapK ? allMapObjs.find((m) => m.id === pinMapK) : null) || pendingMaps[0] || allMapObjs[0] || null;
        if (!targetMap) {
          cfg.autoPlan = null; cfg.autoRestart = false; state.autoPlanTarget = null;
          applyLeagueTune(null, syncBot); // Restore normal pre-tune settings
          save(); if (typeof syncBot === 'function') syncBot();
          render();
          log('Speedrun Auto-Run: no unlocked maps scanned yet — click Scan Maps first');
          return;
        }
        // Pick Speedrun Pokémon respecting cfg.speedrunPickMode (auto | random | cycle | specific | keep)
        const srPick = pickSpeedrunMon(targetMap, ld, true);
        const bestSp = srPick.keep ? '' : (srPick.name || '');
        const targetDiffKey = resolveDiffKeyForMap(targetMap);
        const curDiffGrade = gradeForTargetDiff(targetMap);
        const curDiffTime = timeForTargetDiff(targetMap);
        const gradeLbl = curDiffGrade && curDiffGrade !== 'none' ? titleCase(curDiffGrade) : 'Unranked';
        const diffTagLbl = targetDiffKey ? ` [${titleCase(targetDiffKey)}]` : '';
        const goalTagLbl = { any: '⚡ Any', bronze: '🥉 Bronze', silver: '🥈 Silver', gold: '🥇 Gold', champion: '👑 Champ' }[wantGrade] || '👑 Champ';
        const srBudget = computeSpeedrunWaitBudget(targetMap, targetDiffKey || 'normal', wantGrade);
        const srTitle = `⚡ Speedrun (${goalTagLbl}): ${targetMap.name}${diffTagLbl} (${gradeLbl}${curDiffTime ? ` · ${curDiffTime}` : ''})`;
        applyLeagueTune({
          name: targetMap.name,
          partner: bestSp,
          map: targetMap.name,
          diff: targetDiffKey ? titleCase(targetDiffKey) : '',
          reqText: `Time Attack Speedrun (${titleCase(wantGrade)} target) on ${targetMap.name} (${titleCase(targetMap.region || 'region')}) — min Boss wait ${srBudget.suggestedSec}s (max ${srBudget.maxWaitSec}s)`,
          goalMode: 'speedrun',
          speedrunWaitSec: srBudget.suggestedSec,
          speedrunMaxWaitSec: srBudget.maxWaitSec,
          goalLabel: srTitle,
          tags: ['boss', 'clear'],
          types: [],
          targets: [{ id: `map:${targetMap.id}`, kind: 'speedrun', name: targetMap.name, reqText: `Reach ${titleCase(wantGrade)} (current: ${gradeLbl})`, cur: GRADE_RANK[curDiffGrade] || 0, max: wantRank, tags: ['boss', 'clear'], goalMode: 'speedrun', map: targetMap.name }],
        }, syncBot);
        state.autoPickedMap = null; state.autoPickedMapMissing = ''; state.mapProbeTried = null;
        state.autoPlanTarget = {
          mode: 'speedrun',
          partner: bestSp,
          equalPartners: bestSp ? [bestSp] : [],
          map: targetMap.name,
          diff: targetDiffKey ? titleCase(targetDiffKey) : '',
          buildPlanName: pickBuildPlanNameFor(bestSp),
          goalLabel: srTitle,
          title: srTitle,
        };
        syncActiveBuildItems(bestSp);
        log(`Auto-Run (Speedrun · ${titleCase(wantGrade)}): ${bestSp || 'Current'} @ ${targetMap.name} (${gradeLbl})`);
      } else if (cfg.autoPlan === 'build') {
        const res = resolveTargetBuild(cache);
        const bld = res.build;
        if (!bld) {
          cfg.autoPlan = null; cfg.autoRestart = false; state.autoPlanTarget = null;
          applyLeagueTune(null, syncBot); // Restore normal pre-tune settings
          save(); if (typeof syncBot === 'function') syncBot();
          log('🔧 Complete Build Auto-Run: no scanned build selected — scan a build first.');
          render();
          return;
        }
        const blk = analyzeBuildBlockers(bld, cache, ld);
        if (!blk.missing.length) {
          const doneNm = `${res.monName || bld.partner} · ${bld.name}`;
          if (startNextQueuedGoal(`Build: ${doneNm}`)) return;
          cfg.autoPlan = null; cfg.autoRestart = false; state.autoPlanTarget = null;
          applyLeagueTune(null, syncBot); // Restore normal pre-tune settings when Build finishes
          save(); if (typeof syncBot === 'function') syncBot();
          log(`🔧 Build complete (${doneNm}) — Auto-Run finished & normal settings restored!`);
          render();
          return;
        }
        // Step 1: If a required move/fusion teacher Pokémon is still locked in League, unlock them first!
        const buildMonKey = res.monKey || normId(res.monName || bld.partner || '');
        const buildMonOwned = buildMonKey ? ld.owned.find((m) => normId(m.id || m.name) === buildMonKey) : null;
        const buildMonName = buildMonOwned?.name || res.monName || bld.partner || '';
        const bldPct = blk.items.length ? Math.round(((blk.items.length - blk.missing.length) / blk.items.length) * 100) : 0;
        const bldGoalLabel = `🔧 ${buildMonName || bld.partner} · ${bld.name} (${blk.items.length - blk.missing.length}/${blk.items.length})`;
        const nextLeagueBlk = blk.leagueBlockers[0] || null;
        if (nextLeagueBlk) {
          const rm = buildRoadmap({ kind: 'unlock_mon', key: nextLeagueBlk.key, label: `🔓 ${nextLeagueBlk.name}` }, ld);
          const nx = rm.next;
          const bTargets = [
            ...(nx?.tunePayload?.targets || []),
            { kind: 'build', name: `Unlock ${nextLeagueBlk.name}`, reqText: nextLeagueBlk.items.length ? `Teaches for build: ${nextLeagueBlk.items.join(', ')}` : 'Required League teacher for this build', cur: 0, max: 1, tags: [] },
          ].slice(0, 4);
          const parsed = nx?.tunePayload ? parseChallenge({ id: 'tmp', name: nx.title, reqText: nx.tunePayload.reqText || nx.sub || '' }, ld.allMons, ld.cIdx) : null;
          const blkEntry = ld.byKey.get(nextLeagueBlk.key) || null;
          const blkHabitat = blkEntry?.mon?.habitats?.[0] || '';
          const bMap = nx?.tunePayload?.map || nx?.catchMap || nx?.rec?.bestMap || nx?.ch?.p?.reqMap || parsed?.reqMap || (blkEntry?.status === 'eligible' ? blkHabitat : '') || '';
          const bDiff = nx?.tunePayload?.diff || nx?.rec?.bestDiff || nx?.ch?.p?.reqDiff || parsed?.reqDiff || '';
          const wantMon = nx?.tunePayload?.wantedMon || nx?.wantedMon || nextLeagueBlk.name || '';
          const eqPool = nx?.equalMons?.length ? nx.equalMons : [nx?.playMon || ld.recommendations[0]?.mon.name].filter(Boolean);
          // Prefer the build's own Pokémon whenever it is eligible for the teacher's challenge; otherwise use the teacher's required League partner!
          const buildCanDoStep = !!(buildMonName && (
            eqPool.some((n) => normId(n) === buildMonKey)
            || (buildMonOwned && nx?.ch && ld.monFit(buildMonOwned, nx.ch).pts > 0)
            || !(nx?.ch?.p?.reqPartners?.length)
          ));
          const partnerName = buildCanDoStep
            ? buildMonName
            : (eqPool[0] || nx?.playMon || buildMonName || ld.recommendations[0]?.mon.name || '');
          if (nx?.tunePayload) applyLeagueTune({ ...nx.tunePayload, forBuild: true, partner: partnerName || nx.tunePayload.partner, equalPartners: eqPool, map: bMap, diff: bDiff, wantedMon: wantMon, goalLabel: bldGoalLabel, goalPct: bldPct, targets: bTargets }, syncBot);
          state.autoPlanTarget = {
            mode: 'build',
            partner: partnerName,
            equalPartners: eqPool,
            forceSelectStarter: true,
            wantedMon: wantMon,
            map: bMap,
            diff: bDiff,
            buildPlanName: (normId(partnerName) === buildMonKey) ? (bld.name || '') : pickBuildPlanNameFor(partnerName),
            goalLabel: bldGoalLabel,
            goalPct: bldPct,
            title: `Unlock ${nextLeagueBlk.name}${nextLeagueBlk.items.length ? ` (for ${nextLeagueBlk.items[0]})` : ''}`,
          };
          // Always verify/mark the missing teacher Pokémon via "Look for <name>" in The League before starting a Complete Build run!
          if (wantMon && state.wantedVerifiedKey !== normId(wantMon)) {
            state.preRunWantedPending = wantMon;
            state.preRunWantedForce = true;
          }
          syncActiveBuildItems(partnerName);
          log(`Auto-Run (Build): Play ${state.autoPlanTarget.partner || 'Current'}${wantMon ? ` · Look for ${wantMon}` : ''}${bMap ? ` on ${bMap}` : ''} → ${state.autoPlanTarget.title}`);
        } else {
          // Step 2: Farm Stardust playing the build's own Pokémon (and auto-buy build Lab items between runs if Auto-Lab is enabled)
          const ad = analyzeAchievements(cache, ld);
          const buildDustRun = buildMonKey ? ad.dustRuns.find((r) => r.key === buildMonKey) : null;
          const topItem = buildDustRun?.matched?.[0]?.it
            || (buildMonKey ? ad.doable.find((it) => it.bestMons?.some((m) => normId(m.id || m.name) === buildMonKey)) : null)
            || ad.doable[0]
            || null;
          const topRun = buildDustRun || ad.dustRuns[0] || null;
          startStardustGrind(ld, ad, syncBot, topItem, { forBuild: true });
          const partnerName = buildMonName || topItem?.bestMon?.name || topRun?.mon?.name || ld.owned[0]?.name || '';
          const eqPool = partnerName ? [partnerName] : [];
          if (cfg.leagueTarget) {
            cfg.leagueTarget.goalLabel = bldGoalLabel;
            cfg.leagueTarget.goalPct = bldPct;
            if (partnerName) { cfg.leagueTarget.partner = partnerName; cfg.leagueTarget.equalPartners = eqPool; }
            const labNeed = blk.labBlockers.slice(0, 2).map((lb) => ({
              kind: 'build',
              name: lb.item.name,
              reqText: lb.cost ? `Lab unlock for build (${lb.cost.toLocaleString()} Dust)` : 'Missing build unlock',
              dust: lb.cost || 0, cur: 0, max: 0, tags: [],
            }));
            cfg.leagueTarget.targets = [...(cfg.leagueTarget.targets || []).slice(0, 2), ...labNeed].slice(0, 4);
            save();
          }
          const bDustCap = resolveCaptureWantedMon({
            parsed: topItem?.p || null,
            tags: topItem?.p?.tags,
            goalMode: topItem?.p?.goalMode || '',
            title: topItem?.ach?.name || '',
            map: topItem?.p?.reqMap || '',
          });
          const bDustMap = topItem?.p.reqMap || (bDustCap.wantMon ? (cache.mons?.[normId(bDustCap.wantMon)]?.habitats?.[0] || '') : '');
          state.autoPlanTarget = {
            mode: 'build',
            partner: partnerName,
            equalPartners: eqPool,
            forceSelectStarter: true,
            wantedMon: bDustCap.wantMon || '',
            map: bDustMap,
            diff: topItem?.p.reqDiff || '',
            buildPlanName: (normId(partnerName) === buildMonKey) ? (bld.name || '') : pickBuildPlanNameFor(partnerName),
            goalLabel: bldGoalLabel,
            goalPct: bldPct,
            title: `Farm Dust (${blk.missing.length} left${blk.totalLabDust ? ` · ${blk.totalLabDust.toLocaleString()} Dust` : ''})`,
          };
          if (bDustCap.requireWanted && bDustCap.wantMon && state.wantedVerifiedKey !== normId(bDustCap.wantMon)) {
            state.preRunWantedPending = bDustCap.wantMon;
            state.preRunWantedForce = true;
          }
          syncActiveBuildItems(partnerName);
          log(`Auto-Run (Build): Play ${state.autoPlanTarget.partner || 'Current'} → ${state.autoPlanTarget.title}`);
        }
      }
      // Run History Early-Death Backoff: flag cautious tempo when recent runs on this (Pokémon, Map) died early (<3 min)
      const apT = state.autoPlanTarget;
      state.historyWeakRun = !!(apT && ld.histStats?.isWeakPair?.(apT.partner, apT.map));
      if (state.historyWeakRun) log(`🛡 Early-death backoff active for ${apT.partner || 'run'} — starting with cautious Boss Seals & Rift affixes`);
      render();
    };
    state.recomputeAutoPlan = recomputeAutoPlan;

    const stopAutoPlan = () => {
      cfg.autoPlan = null;
      cfg.autoPlanStacked = false;
      state.autoPlanPinSig = '';
      state.autoPlanTarget = null;
      state.autoPlanRecomputed = false;
      state.autoPickedStarter = null;
      state.autoPickedPlan = null;
      state.autoPickedMap = null;
      state.postRunClaimPending = false;
      state.postRunLabPending = false;
      state.postRunPhase = null;
      state.preRunWantedPending = null;
      state.preRunWantedForce = false;
      state.preRunWantedBusy = false;
      state.preRunBuildUpgradePending = false;
      state.preRunLabUpgradePending = false;
      state.preRunDustChecked = false;
      state.preRunUpgradeBusy = false;
      state.wantedVerifiedKey = '';
      state.preRunPickBusy = false;
      stuckTracker.sig = '';
      stuckTracker.streak = 0;
      stuckTracker.skippedSigs.clear();
      if (scanning === 'all' || scanning === 'pick_mon' || scanning === 'wanted' || scanning === 'claim' || scanning === 'build_upgrade' || scanning === 'lab_upgrade') { scanning = null; state.scanningAll = false; scanStage = ''; scanRunId++; }
      if (state.restartTimer) { clearTimeout(state.restartTimer); state.restartTimer = null; }
      applyLeagueTune(null, syncBot);
      save(); if (typeof syncBot === 'function') syncBot();
      render();
      log('Auto-Run stopped');
    };
    state.stopAutoPlan = stopAutoPlan;
    state.abortMenuTask = () => {
      if (scanning && scanning !== 'all') {
        scanning = null;
        scanStage = '';
        scanRunId++;
        render();
      }
    };

    const toggleAutoPlan = (mode, opts = null) => {
      const wantStacked = !!opts?.stacked;
      const pinSig = opts?.pinSig || '';
      const validGrades = ['any', 'bronze', 'silver', 'gold', 'champion'];
      const wantGrade = mode === 'speedrun'
        ? (validGrades.includes(opts?.targetGrade) ? opts.targetGrade : (validGrades.includes(cfg.speedrunTargetGrade) ? cfg.speedrunTargetGrade : 'champion'))
        : null;
      if (cfg.autoPlan === mode && !!cfg.autoPlanStacked === wantStacked && (!wantGrade || (cfg.speedrunTargetGrade || 'champion') === wantGrade) && !pinSig) { stopAutoPlan(); return; }
      cfg.autoPlan = mode;
      cfg.autoPlanStacked = wantStacked;
      if (wantGrade) cfg.speedrunTargetGrade = wantGrade;
      state.autoLimitSession = { startedAt: Date.now(), runs: 0, wins: 0, lossStreak: 0 };
      state.autoPlanPinSig = pinSig;
      state.autoPickedStarter = null;
      state.autoPickedPlan = null;
      state.autoPickedMap = null;
      state.wantedVerifiedKey = '';
      state.userToggledStay = false;
      state.postRunClaimPending = (mode === 'build');
      state.preRunDustChecked = false;
      state.preRunBuildUpgradePending = (mode === 'build');
      state.preRunLabUpgradePending = (mode === 'build');
      state.preRunUpgradeBusy = false;
      state.autoStartAt = 0;
      // Only auto-scan all screens if Auto-Run is missing the scanned data it needs
      const needScan = (mode === 'league' && Object.keys(cache.mons || {}).length < 5)
        || (mode === 'stardust' && Object.keys(cache.achs || {}).length < 3)
        || (mode === 'tasks' && !Object.values(cache.achs || {}).some((a) => String(a?.id || '').startsWith('task_') || /^\[task\]/i.test(a?.name || '')))
        || (mode === 'build' && (!Object.keys(cache.builds || {}).length || Object.keys(cache.mons || {}).length < 5))
        || (cfg.autoLab && Object.keys(cache.lab || {}).length < 2);
      if (needScan && !scanning) {
        state.autoPlanRecomputed = false;
        save(); if (typeof syncBot === 'function') syncBot();
        log(`Auto-Run (${mode}): scanning missing screens first…`);
        runScanAllScreens(() => {
          if (cfg.autoPlan !== mode) return;
          state.autoPlanRecomputed = true;
          recomputeAutoPlan();
          state.autoStartAt = 0;
        });
        return;
      }
      state.autoPlanRecomputed = true;
      recomputeAutoPlan();
      save();
      if (typeof syncBot === 'function') syncBot();
      render();
    };
    state.toggleAutoPlan = toggleAutoPlan;

    // Memoized analysis cache: switching tabs/sub-views/Summary↔Detail does 0ms analysis unless cache or scoring settings actually changed!
    let memoLeagueKey = '', memoLeagueData = null;
    let memoAchKey = '', memoAchData = null;
    const getLeagueData = () => {
      const k = `${cache.__rev || 0}|${cfg.leagueDustCombo ? 1 : 0}|${cfg.dustSkipOneRun ? 1 : 0}|${cfg.runMapMode || 'auto'}:${cfg.runMapName || ''}|${(cfg.mutedAchs || []).join(',')}`;
      if (memoLeagueData && memoLeagueKey === k) return memoLeagueData;
      memoLeagueKey = k;
      memoLeagueData = analyzeLeague(cache);
      return memoLeagueData;
    };
    const getAchData = (ld = null) => {
      const data = ld || getLeagueData();
      const k = `${memoLeagueKey}|${cfg.dustStrategy || 'value'}|${cfg.dustSkipOneRun ? 1 : 0}|${(cfg.mutedAchs || []).join(',')}`;
      if (memoAchData && memoAchKey === k) return memoAchData;
      memoAchKey = k;
      memoAchData = analyzeAchievements(cache, data);
      return memoAchData;
    };

    // Cached snapshot for the in-game Challenge Visualization HUD: strictly shows ONLY challenges genuinely related to
    // the current run's Pokémon, active map, and selected Planner goal (no unrelated generic spam!).
    let snapSig = '', snapVal = null;
    state.getRunChallengeSnapshot = (speciesName = '') => {
      const spKey = normId(speciesName || state.runStarterSpecies || '');
      const activeMap = state.actualRunMap || (cfg.runMapMode === 'specific' ? (cfg.runMapName || '') : '') || cfg.leagueTarget?.map || '';
      const activeMapK = normId(activeMap);
      const sig = `${cache.__rev || 0}|${spKey}|${activeMapK}|${cfg.runMapMode || 'auto'}|${cfg.autoPlan || ''}|${cfg.autoPlanStacked ? 1 : 0}|${state.autoPlanPinSig || ''}|${cfg.goalMode || ''}|${cfg.leagueGoal?.kind || ''}:${cfg.leagueGoal?.key || ''}|${cfg.leagueTarget?.name || ''}|${cfg.leagueTarget?.focusedId || ''}|${cfg.leagueTarget?.targets?.length || 0}`;
      if (snapVal && snapSig === sig) return snapVal;
      snapSig = sig;
      const ld = getLeagueData();
      if (!ld.allMons.length && !cfg.leagueTarget) { snapVal = null; return null; }
      const rm = buildRoadmap(cfg.leagueGoal, ld);
      const spRec = spKey ? ld.recommendations.find((r) => r.key === spKey) : null;
      const playMonObj = spKey ? (ld.owned.find((m) => normId(m.name || m.id) === spKey) || null) : null;
      const playTypes = new Set((playMonObj?.types || []).map((t) => t.toLowerCase()));
      const focusTags = new Set((cfg.leagueTarget?.tags || []).filter((t) => !['clear', 'damage', 'kills'].includes(t)));
      const goalKind = cfg.leagueGoal?.kind || 'all_league';
      const isBuildMode = cfg.autoPlan === 'build';
      const isDustMode = cfg.autoPlan === 'stardust' || cfg.goalMode === 'stardust';
      const isFocusedSingleMon = !isBuildMode && !isDustMode && (goalKind === 'unlock_mon' || goalKind === 'shiny_mon');
      const isShinyMode = !isBuildMode && !isDustMode && (goalKind === 'all_shinies' || cfg.goalMode === 'catch');

      // Strictly check if a challenge is actually relevant to the current Pokémon & map (never dump unrelated generic challenges!)
      const isChallengeRelated = (p, monObj = null) => {
        if (!p) return false;
        if (activeMapK && p.reqMap && normId(p.reqMap) !== activeMapK) return false;
        if (spKey && p.reqPartners?.length && !p.reqPartners.includes(spKey)) return false;
        if (playTypes.size && p.reqTypes?.length && !p.reqTypes.some((t) => playTypes.has(t))) return false;
        if (playMonObj?.region && p.reqRegions?.length && !p.reqRegions.includes(String(playMonObj.region).toLowerCase())) return false;
        if (playMonObj?.className && p.reqClasses?.length && !p.reqClasses.some((c) => normId(c) === normId(playMonObj.className))) return false;
        // Must have a concrete connection: matches this Pokémon/type/region/class/hint, OR matches the active map, OR shares a focused criterion tag!
        const directMonMatch = (spKey && (p.reqPartners?.includes(spKey) || p.hintPartners?.includes(spKey)))
          || (playTypes.size && p.reqTypes?.some((t) => playTypes.has(t)))
          || (playMonObj?.region && p.reqRegions?.includes(String(playMonObj.region).toLowerCase()))
          || (playMonObj?.className && p.reqClasses?.some((c) => normId(c) === normId(playMonObj.className)));
        const directMapMatch = !!(activeMapK && p.reqMap && normId(p.reqMap) === activeMapK);
        const sharedTagMatch = !!(focusTags.size && (p.tags || []).some((t) => focusTags.has(t)));
        const habitatMatch = !!(activeMapK && monObj?.habitats?.some((h) => normId(h) === activeMapK));
        return directMonMatch || directMapMatch || sharedTagMatch || habitatMatch;
      };

      const seenIds = new Set();
      const mergedTargets = [];
      const pushT = (it) => {
        if (!it || !it.name) return;
        const id = it.id || `${it.kind || 'league'}:${normId(it.name)}`;
        if (seenIds.has(id)) return;
        seenIds.add(id);
        mergedTargets.push({ ...it, id });
      };

      // 1) Always include the explicitly selected / tuned targets first (filtering out conflicting maps if a different map was entered)
      for (const t of (cfg.leagueTarget?.targets || [])) {
        if (activeMapK && t.map && normId(t.map) !== activeMapK) continue;
        pushT(t);
      }

      // 2) Only pull related extras that fit the active Planner goal + current Pokémon + current map:
      if (isBuildMode) {
        // Build mode: keep strictly to the build's blockers & tuned targets already added above!
      } else if (isFocusedSingleMon) {
        // Specific Pokémon goal (Unlock <Mon> / Shiny <Mon>): include roadmap steps (or active stacked choice when Stacked Auto-Run is on)
        const srcChoice = (cfg.autoPlanStacked && rm.stackedChoices?.[0]) ? rm.stackedChoices[0] : rm.next;
        for (const t of (srcChoice?.tunePayload?.targets || [])) pushT(t);
      } else if (isDustMode) {
        // Stardust mode: include ONLY Stardust achievements directly related to this Pokémon/map/criteria (+ League combo if enabled)
        if (playMonObj && Object.keys(cache.achs || {}).length) {
          const ad = getAchData(ld);
          for (const a of ad.doable) {
            if (mergedTargets.length >= 10) break;
            if (!isChallengeRelated(a.p)) continue;
            pushT({ id: `dust:${a.key}`, kind: 'dust', name: a.ach.name, reqText: a.ach.desc || a.ach.name, cur: a.ach.cur || 0, max: a.ach.max || 0, dust: a.ach.dust || 0, oneRun: !!a.p.oneRun, tags: a.p.tags || [], types: a.p.reqTypes || [], goalMode: a.p.goalMode || 'stardust' });
          }
        }
        if (cfg.leagueDustCombo && spRec) {
          for (const m of spRec.matched) {
            if (mergedTargets.length >= 12) break;
            if (!isChallengeRelated(m.ch.p, m.ch.mon)) continue;
            pushT({ id: `league:${m.ch.key}`, kind: 'league', name: m.ch.mon.name, reqText: m.ch.mon.reqText || '', cur: m.ch.mon.cur || 0, max: m.ch.mon.max || 0, oneRun: !!m.ch.p.oneRun, tags: m.ch.p.tags || [], types: m.ch.p.reqTypes || [], goalMode: m.ch.p.goalMode || 'auto' });
          }
        }
      } else if (isShinyMode) {
        // Catch / All Shinies: show ONLY catchables & missing shinies living on THIS map (or matching current Pokémon)
        for (const elM of ld.eligible) {
          if (mergedTargets.length >= 10) break;
          const onThisMap = activeMapK && (elM.mon.habitats || []).some((h) => normId(h) === activeMapK);
          if (activeMapK && !onThisMap) continue;
          pushT({ id: `catch:${elM.key}`, kind: 'catch', name: elM.mon.name, reqText: onThisMap ? `Ready to catch here (${activeMap})!` : 'Ready to catch in solo run', cur: 1, max: 1, tags: ['catch'], types: elM.mon.types || [], goalMode: 'catch' });
        }
        if (activeMapK) {
          const shOnMap = ld.shinyMaps?.find((s) => normId(s.map) === activeMapK);
          for (const m of (shOnMap?.mons || []).slice(0, 6)) {
            pushT({ id: `shiny:${normId(m.name)}`, kind: 'shiny', name: `Shiny ${m.name}`, reqText: `Missing Shiny on ${activeMap}`, cur: 0, max: 1, tags: ['shiny', 'catch'], types: m.types || [], goalMode: 'catch' });
          }
        } else if (playMonObj && !playMonObj.shiny) {
          pushT({ id: `shiny:${spKey}`, kind: 'shiny', name: `Shiny ${playMonObj.name}`, reqText: 'Currently playing — missing Shiny ✨', cur: 0, max: 1, tags: ['shiny', 'catch'], types: playMonObj.types || [], goalMode: 'catch' });
        }
      } else {
        // 100% League / Custom / Manual run: show ONLY challenges truly related to this Pokémon, map, or focused criteria!
        if (spRec) {
          for (const m of spRec.matched) {
            if (mergedTargets.length >= 12) break;
            if (!isChallengeRelated(m.ch.p, m.ch.mon)) continue;
            pushT({ id: `league:${m.ch.key}`, kind: 'league', name: m.ch.mon.name, reqText: m.ch.mon.reqText || 'Unlock challenge', cur: m.ch.mon.cur || 0, max: m.ch.mon.max || 0, oneRun: !!m.ch.p.oneRun, tags: m.ch.p.tags || [], types: m.ch.p.reqTypes || [], goalMode: m.ch.p.goalMode || 'auto' });
          }
        }
        // Only show Ready-to-Catch Pokémon that actually live on the current map!
        if (activeMapK) {
          for (const elM of ld.eligible) {
            if (mergedTargets.length >= 14) break;
            if (!(elM.mon.habitats || []).some((h) => normId(h) === activeMapK)) continue;
            pushT({ id: `catch:${elM.key}`, kind: 'catch', name: elM.mon.name, reqText: `Ready to catch here (${activeMap})!`, cur: 1, max: 1, tags: ['catch'], types: elM.mon.types || [], goalMode: 'catch' });
          }
        }
        // Only show Dust achievements if League↔Dust Combo is enabled AND they are directly related to this Pokémon/map/criteria
        if (cfg.leagueDustCombo && playMonObj && Object.keys(cache.achs || {}).length) {
          const ad = getAchData(ld);
          for (const a of ad.doable) {
            if (mergedTargets.length >= 15) break;
            if (!isChallengeRelated(a.p)) continue;
            pushT({ id: `dust:${a.key}`, kind: 'dust', name: a.ach.name, reqText: a.ach.desc || a.ach.name, cur: a.ach.cur || 0, max: a.ach.max || 0, dust: a.ach.dust || 0, oneRun: !!a.p.oneRun, tags: a.p.tags || [], types: a.p.reqTypes || [], goalMode: a.p.goalMode || 'stardust' });
          }
        }
      }

      // Fallback to roadmap #1 only if nothing at all was added
      if (!mergedTargets.length && rm.next) {
        for (const t of (rm.next.tunePayload?.targets || []).slice(0, 3)) pushT(t);
        if (!mergedTargets.length) pushT({ id: `league:${normId(rm.next.title)}`, kind: 'league', name: rm.next.title, reqText: rm.next.sub || '', cur: 0, max: 0, tags: rm.next.tunePayload?.tags || [], types: rm.next.tunePayload?.types || [], goalMode: rm.next.tunePayload?.goalMode || 'auto' });
      }
      snapVal = {
        goalLabel: cfg.leagueTarget?.goalLabel || rm.title || cfg.leagueGoal?.label || 'The League',
        goalPct: cfg.leagueTarget?.goalPct ?? (rm.pct ?? 0),
        partner: cfg.leagueTarget?.partner || spRec?.mon.name || rm.next?.playMon || '',
        map: activeMap || cfg.leagueTarget?.map || spRec?.bestMap || rm.next?.tunePayload?.map || '',
        diff: cfg.leagueTarget?.diff || spRec?.bestDiff || rm.next?.tunePayload?.diff || '',
        targets: mergedTargets,
        totalStacked: mergedTargets.length,
        tags: spRec ? [...new Set(spRec.matched.slice(0, 6).flatMap((x) => x.ch.p.tags || []))] : (rm.next?.tunePayload?.tags || []),
      };
      return snapVal;
    };

    // Live mid-run focus switch: click any applicable challenge in the HUD to pivot card drafting, priority stats, & pacing immediately!
    state.focusInRunChallenge = (item, allItems = []) => {
      if (!item) return;
      const cur = cfg.leagueTarget || {};
      const list = (Array.isArray(allItems) && allItems.length ? allItems : (cur.targets || [item])).slice(0, 15);
      // Put focused item first while preserving all other applicable challenges in the list
      const ordered = [item, ...list.filter((x) => x.id !== item.id)];
      applyLeagueTune({
        name: item.name,
        goalLabel: cur.goalLabel || cfg.leagueGoal?.label || item.name,
        goalPct: cur.goalPct ?? null,
        partner: cur.partner || state.runStarterSpecies || '',
        map: cur.map || '',
        diff: cur.diff || '',
        wantedMon: cur.wantedMon || '',
        reqText: item.reqText || item.name,
        tags: item.tags || [],
        types: item.types || [],
        oneRun: !!item.oneRun,
        goalMode: item.goalMode || (item.kind === 'catch' || item.kind === 'shiny' ? 'catch' : item.kind === 'dust' ? 'stardust' : 'auto'),
        targets: ordered,
        focusedId: item.id,
        totalStacked: ordered.length,
      }, syncBot);
      snapSig = '';
      log(`🎯 Focused live challenge: ${item.name} (${cfg.goalMode})`);
    };

    const render = () => {
      el.classList.toggle('closed', !cfg.leagueOpen);
      L('pbl-tog').textContent = cfg.leagueOpen ? '▾' : '▸';
      const tab = (['league', 'dust', 'maps', 'builds', 'lab'].includes(cfg.leagueTab) ? cfg.leagueTab : 'league');
      if (cfg.leagueTab !== tab) cfg.leagueTab = tab;
      el.querySelectorAll('.ltab').forEach((b) => b.classList.toggle('on', b.dataset.tab === tab));

      const data = getLeagueData();
      // Lazy-compute achData ONLY when rendering the Dust tab (saves an entire pass on League / Builds / Lab tab switches & live League scans!)
      const achData = tab === 'dust' ? getAchData(data) : null;
      const allBuilds = Object.values(cache.builds || {});
      const allLab = Object.values(cache.lab || {});
      const resolvedBuild = (tab === 'builds' || tab === 'lab') ? resolveTargetBuild(cache) : { build: null, monKey: '', monName: '' };
      const curBlk = resolvedBuild.build ? analyzeBuildBlockers(resolvedBuild.build, cache, data) : null;

      // Header badge + Stop button ONLY shown in collapsed header (when expanded, the banner owns the single Stop button)
      if ((scanning === 'league' || scanning === 'all') && liveScanInfo && liveScanInfo.total > 0) {
        const pct = Math.min(100, Math.round((liveScanInfo.done / liveScanInfo.total) * 100));
        L('pbl-badge').textContent = `League ${liveScanInfo.done}/${liveScanInfo.total} (${pct}%)`;
      } else {
        liveScanInfo = null;
        L('pbl-badge').textContent = cfg.autoPlan
          ? (cfg.autoPlan === 'stardust' ? 'Auto: Dust' : cfg.autoPlan === 'build' ? 'Auto: Build' : 'Auto: League')
          : (data.allMons.length ? `${data.unlockedCount}/${data.allMons.length} · ${data.doable.length} doable` : 'Scan Screens');
      }
      const hdStop = L('pbl-hd-stop');
      if (hdStop) hdStop.style.display = (cfg.autoPlan && !cfg.leagueOpen) ? 'inline-flex' : 'none';

      // Context-aware 4-stat header bar tailored to the active tab
      if (tab === 'dust') {
        L('pbl-stats').innerHTML =
          `<div class="lstat"><b>${achData.totalAvailDust.toLocaleString()}</b><span>Dust Left</span></div>` +
          `<div class="lstat"><b>${achData.doable.length}</b><span>Doable</span></div>` +
          `<div class="lstat"><b>${achData.claimable.length}</b><span>Claimable</span></div>` +
          `<div class="lstat"><b>${achData.all.length}</b><span>Scanned</span></div>`;
      } else if (tab === 'builds') {
        const monSet = new Set(allBuilds.map((b) => b.partnerKey || normId(b.partner || '')).filter(Boolean));
        const curTot = curBlk ? curBlk.items.length : 0;
        const curMiss = curBlk ? curBlk.missing.length : 0;
        L('pbl-stats').innerHTML =
          `<div class="lstat"><b>${monSet.size}</b><span>Pokémon</span></div>` +
          `<div class="lstat"><b>${allBuilds.length}</b><span>Plans</span></div>` +
          `<div class="lstat"><b>${curTot ? `${curTot - curMiss}/${curTot}` : '-'}</b><span>Active Ready</span></div>` +
          `<div class="lstat"><b>${curMiss}</b><span>Missing</span></div>`;
      } else if (tab === 'lab') {
        const maxedCnt = allLab.filter((x) => x.maxed).length;
        const buildDust = curBlk ? curBlk.totalLabDust : 0;
        L('pbl-stats').innerHTML =
          `<div class="lstat"><b>${allLab.length}</b><span>Upgrades</span></div>` +
          `<div class="lstat"><b>${maxedCnt}</b><span>Maxed</span></div>` +
          `<div class="lstat"><b>${buildDust ? buildDust.toLocaleString() : '0'}</b><span>Build Dust</span></div>` +
          `<div class="lstat"><b>${cfg.autoLab ? 'ON' : 'OFF'}</b><span>Auto-Lab</span></div>`;
      } else {
        L('pbl-stats').innerHTML =
          `<div class="lstat"><b>${data.unlockedCount}/${data.allMons.length}</b><span>Unlocked</span></div>` +
          `<div class="lstat"><b>${data.doable.length}</b><span>Doable</span></div>` +
          `<div class="lstat"><b>${data.eligible.length}</b><span>Catchable</span></div>` +
          `<div class="lstat"><b>${data.shinyCount}</b><span>Shinies</span></div>`;
      }

      // Single clean status banner for active Auto-Run OR manual Tune (+ optional compact Last-Run Summary)
      let tgtHtml = '';
      if (cfg.autoPlan) {
        const ap = state.autoPlanTarget;
        const stkLbl = cfg.autoPlanStacked ? '📚 Stacked ' : '';
        const lbl = cfg.autoPlan === 'stardust' ? `${stkLbl}Stardust Auto-Run` : cfg.autoPlan === 'build' ? 'Complete Build Auto-Run' : `${stkLbl}League Auto-Run`;
        const sub = state.scanningAll ? `Scanning ${scanStage || 'screens'} before launching Classic match…` : (ap ? `Next: ${ap.partner || 'Current'}${ap.map ? ` · ${ap.map}` : ''}${ap.diff ? ` (${ap.diff})` : ''} → ${ap.title}` : 'Entering Classic match…');
        const stkBadge = (cfg.autoRotateStuck && stuckTracker.streak > 0) ? ` <span class="ltag warn" title="Consecutive runs without measurable progress (rotates at 3)">0-prog ${stuckTracker.streak}/3</span>` : '';
        tgtHtml += `<div class="ltgt" style="background:rgba(90,55,150,.22);border-color:rgba(155,114,242,.55)"><div><b>🔄 ${lbl} (Classic)</b>${stkBadge}<br>${escHtml(sub)}</div><button type="button" class="lbtn sm stop" id="pbl-stop-ap">⏹ Stop</button></div>`;
      } else if (cfg.leagueTarget) {
        tgtHtml += `<div class="ltgt"><div><b>Tuned: ${escHtml(cfg.leagueTarget.name)}</b><br>${escHtml((cfg.leagueTarget.partner ? `Play ${cfg.leagueTarget.partner} · ` : '') + (cfg.leagueTarget.reqText || cfg.leagueTarget.goalMode))}</div><button type="button" class="lbtn sm" id="pbl-clr-tgt">Clear</button></div>`;
      }
      if (state.lastRunSummary?.text) {
        const rs = state.lastRunSummary;
        tgtHtml += `<div class="ltgt" style="margin-top:${tgtHtml ? '4px' : '0'};background:rgba(47,129,247,.12);border-color:rgba(110,168,255,.35)"><div><b>📊 Last Run:</b> ${escHtml(rs.text)}</div><button type="button" class="lbtn sm" id="pbl-clr-sum" title="Dismiss">×</button></div>`;
      }
      const gQueue = Array.isArray(cfg.goalQueue) ? cfg.goalQueue : [];
      if (gQueue.length) {
        const qItemsHtml = gQueue.map((q, qi) => `<span class="lpill" style="cursor:default;display:inline-flex;align-items:center;gap:4px">${qi + 1}. ${escHtml(q.label)}` +
          `${qi > 0 ? `<span class="q-up" data-qi="${qi}" title="Move up" style="cursor:pointer;opacity:.8">↑</span>` : ''}` +
          `<span class="px q-rm" data-qi="${qi}" title="Remove from queue" style="cursor:pointer">×</span></span>`).join('');
        tgtHtml += `<div class="lcard" style="margin-top:${tgtHtml ? '4px' : '0'};background:rgba(255,204,102,.08);border-color:rgba(255,204,102,.32)">` +
          `<div class="lcard-top"><b>📋 Goal Queue (${gQueue.length})</b><span class="lacts">` +
          `${!cfg.autoPlan ? `<button type="button" class="lbtn sm run" id="pbl-q-run" title="Launch the first queued milestone now">▶ Run Queue</button>` : ''}` +
          `<button type="button" class="lbtn sm" id="pbl-q-clr" title="Clear goal queue">Clear</button></span></div>` +
          `<div class="lpills" style="margin-top:2px">${qItemsHtml}</div></div>`;
      }
      L('pbl-tgt').innerHTML = tgtHtml;
      const stopApEl = L('pbl-stop-ap');
      if (stopApEl) stopApEl.onclick = () => stopAutoPlan();
      const clrTgtEl = L('pbl-clr-tgt');
      if (clrTgtEl) clrTgtEl.onclick = () => { applyLeagueTune(null, syncBot); render(); };
      const clrSumEl = L('pbl-clr-sum');
      if (clrSumEl) clrSumEl.onclick = () => { state.lastRunSummary = null; render(); };
      const qRunEl = L('pbl-q-run');
      if (qRunEl) qRunEl.onclick = () => startNextQueuedGoal();
      const qClrEl = L('pbl-q-clr');
      if (qClrEl) qClrEl.onclick = () => { cfg.goalQueue = []; save(); render(); };
      el.querySelectorAll('#pbl-tgt .q-rm').forEach((b) => {
        b.onclick = () => { const i = +b.dataset.qi; if (Number.isFinite(i)) { cfg.goalQueue.splice(i, 1); save(); render(); } };
      });
      el.querySelectorAll('#pbl-tgt .q-up').forEach((b) => {
        b.onclick = () => {
          const i = +b.dataset.qi;
          if (i > 0 && i < cfg.goalQueue.length) {
            const tmp = cfg.goalQueue[i - 1]; cfg.goalQueue[i - 1] = cfg.goalQueue[i]; cfg.goalQueue[i] = tmp;
            save(); render();
          }
        };
      });

      const pane = L('pbl-pane');
      pane.innerHTML = '';

      // ==================== TAB 1: 🏆 LEAGUE (Roadmap + Best Runs + By Pokémon + Doable + Catch/Shiny + Blocked) ====================
      if (tab === 'league') {
        const wrap = document.createElement('div'); wrap.className = 'llist';
        const fullDet = !!cfg.leagueDetail;
        // Helper: render individual separated criteria + cross-matched synergies when Full Detail mode is active
        const renderCriteriaBlock = (ch, extra = {}) => {
          if (!fullDet || !ch) return '';
          const m = ch.mon || {};
          const p = ch.p || {};
          const crits = Array.isArray(p.criteria) && p.criteria.length ? p.criteria : (m.reqText ? [{ text: m.reqText, tags: p.tags || [], types: p.reqTypes || [], map: p.reqMap || '', diff: p.reqDiff || '', oneRun: !!p.oneRun }] : []);
          const metaParts = [];
          if (m.dexNum) metaParts.push(`#${m.dexNum}`);
          if (m.region) metaParts.push(titleCase(m.region));
          if (m.className) metaParts.push(m.className);
          if (m.types?.length) metaParts.push(m.types.map(titleCase).join('/'));
          if (m.max > 0) metaParts.push(`Progress: ${m.cur}/${m.max} (${Math.min(100, Math.round((m.cur / m.max) * 100))}%)`);
          if (ch.chainValue > 1) metaParts.push(`Unblocks +${ch.chainValue}`);
          let html = '<div class="lcrit">';
          if (metaParts.length) html += `<div class="lsub" style="color:#8fa6d4">${escHtml(metaParts.join(' · '))}</div>`;
          if (m.habitats?.length) html += `<div class="lsub" style="color:#9ed4b8">🗺 Lives in: ${escHtml(m.habitats.join(', '))}${m.wanted ? ' · 🏷 Wanted' : ''}</div>`;
          if (Array.isArray(m.challenges) && m.challenges.length > 1) {
            m.challenges.forEach((mc, ci) => {
              const pTxt = mc.max > 0 ? ` (${(mc.cur || 0).toLocaleString()}/${mc.max.toLocaleString()})` : '';
              html += `<div class="lcrit-row"><span class="lcrit-num">${mc.done ? '✓' : ci + 1}</span><span${mc.done ? ' style="opacity:.65;text-decoration:line-through"' : ''}>${escHtml(mc.text)}${pTxt ? ` <span style="color:${mc.done ? '#7ce38b' : '#89b4ff'}">${escHtml(pTxt)}</span>` : ''}</span></div>`;
            });
          } else {
            crits.forEach((c, ci) => {
              const cTags = [
                ...(c.map ? [c.map] : []),
                ...(c.diff ? [c.diff] : []),
                ...(c.types || []).map(titleCase),
                ...(c.oneRun ? ['One-Run'] : []),
                ...(c.tags || []).filter((t) => !['clear', 'damage', 'kills'].includes(t)).map(titleCase),
              ];
              html += `<div class="lcrit-row"><span class="lcrit-num">${crits.length > 1 ? ci + 1 : '•'}</span><span>${escHtml(c.text)}${cTags.length ? ` <span style="color:#89b4ff">[${escHtml(cTags.join(', '))}]</span>` : ''}</span></div>`;
            });
          }
          if (ch.synergies?.length) {
            const synTxt = ch.synergies.slice(0, 8).map((s) => `${s.name} (${s.shared.slice(0, 3).join(', ')})`).join(' · ');
            html += `<div class="lsyn">🔗 Cross-matches (${ch.synergies.length}): ${escHtml(synTxt)}</div>`;
          }
          if (ch.buildNeed) {
            html += `<div class="lsub" style="color:#ffd98e">🔧 Build teacher for: ${escHtml(ch.buildNeed.usedBy.join(', '))}${ch.buildNeed.items.length ? ` (${escHtml(ch.buildNeed.items.join(', '))})` : ''}</div>`;
          }
          if (extra.blockers?.length) {
            html += `<div class="lsub" style="color:#ffb3b3">Blockers: ${escHtml(extra.blockers.join(' · '))}</div>`;
          }
          html += '</div>';
          return html;
        };
        const renderStackedDetails = (chList) => {
          if (!fullDet || !Array.isArray(chList) || !chList.length) return '';
          let html = '<div class="lcrit">';
          for (const item of chList.slice(0, 30)) {
            const m = item.mon || {};
            const crits = Array.isArray(item.p?.criteria) && item.p.criteria.length ? item.p.criteria : [];
            const prog = m.max > 0 ? ` (${m.cur}/${m.max})` : '';
            html += `<div class="lcrit-row"><span class="lcrit-num">▸</span><span><b>${escHtml(m.name || '')}</b>${escHtml(prog)}: ${escHtml(crits.length > 1 ? crits.map((c, i) => `(${i + 1}) ${c.text}`).join(' · ') : (m.reqText || 'Doable'))}</span></div>`;
          }
          if (chList.length > 30) html += `<div class="lsub">+${chList.length - 30} more stacked challenges…</div>`;
          html += '</div>';
          return html;
        };

        const lScanBar = document.createElement('div'); lScanBar.className = 'lbar';
        lScanBar.innerHTML = `<button type="button" class="lbtn ${scanning === 'league' ? 'stop' : ''}" id="pbl-lscan" title="Navigates to The League (if needed) and scans all Pokémon challenges">${scanning === 'league' ? '⏹ Stop League' : '🔍 Scan League'}</button>` +
          `<button type="button" class="lbtn sm ${fullDet ? 'pri' : ''}" id="pbl-det-tog" title="Switch League lists between concise Summary and Full Detail (all separated criteria & cross-matches)">${fullDet ? '🔎 Full Detail' : '📋 Summary'}</button>`;
        lScanBar.querySelector('#pbl-lscan').onclick = runLeagueAutoScan;
        lScanBar.querySelector('#pbl-det-tog').onclick = () => { cfg.leagueDetail = !cfg.leagueDetail; save(); render(); };
        wrap.appendChild(lScanBar);

        const subViews = [['roadmap', '🎯 Roadmap'], ['recommend', 'Best Runs'], ['byMon', 'By Pokémon'], ['doable', 'Doable'], ['catches', 'Catch/Shiny'], ['blocked', 'Blocked']];
        const vBar = document.createElement('div'); vBar.className = 'lpills';
        const view = subViews.some(([k]) => k === cfg.leagueView) ? cfg.leagueView : 'roadmap';
        subViews.forEach(([k, lbl]) => {
          const b = document.createElement('button'); b.type = 'button'; b.className = 'lpill' + (view === k ? ' on' : '');
          b.textContent = lbl;
          b.onclick = () => { cfg.leagueView = k; save(); render(); };
          vBar.appendChild(b);
        });
        wrap.appendChild(vBar);

        if (view === 'roadmap') {
          const pins = Array.isArray(cfg.pinnedTargets) ? cfg.pinnedTargets : [];
          if (pins.length) {
            const pinRow = document.createElement('div'); pinRow.className = 'lpills';
            pins.forEach((pt, pi) => {
              const active = cfg.leagueGoal?.kind === pt.kind && cfg.leagueGoal?.key === pt.key && cfg.leagueGoal?.label === pt.label;
              const b = document.createElement('button'); b.type = 'button'; b.className = 'lpill' + (active ? ' on' : '');
              b.innerHTML = `${escHtml(pt.label)}<span class="px" title="Unpin">×</span>`;
              b.onclick = (ev) => {
                if (ev.target.classList.contains('px')) { cfg.pinnedTargets.splice(pi, 1); save(); render(); return; }
                setGoal(pt);
              };
              pinRow.appendChild(b);
            });
            wrap.appendChild(pinRow);
          }

          const box = document.createElement('div'); box.className = 'lcard';
          const kinds = [['all_league', '🏆 100% League'], ['all_shinies', '✨ All Shinies'], ['custom', '🎯 Custom']];
          const activePick = normPickerKind(pickerKind);
          box.innerHTML = `<div class="lrow" style="justify-content:space-between"><div class="lpills" id="pbl-k"></div>${activePick !== 'custom' ? `<button type="button" class="lbtn sm" id="pbl-pin" title="Pin current goal">+Pin</button>` : ''}</div><div class="lrow" id="pbl-pick-row" style="${activePick === 'custom' ? '' : 'display:none'}"></div>`;
          const kBar = box.querySelector('#pbl-k');
          kinds.forEach(([k, lbl]) => {
            const kb = document.createElement('button'); kb.type = 'button'; kb.className = 'lpill' + (activePick === k ? ' on' : '');
            kb.textContent = lbl;
            kb.onclick = () => {
              pickerKind = k;
              if (k === 'all_league') setGoal({ kind: 'all_league', key: '', label: '100% League' });
              else if (k === 'all_shinies') setGoal({ kind: 'all_shinies', key: '', label: 'All Shinies' });
              else render();
            };
            kBar.appendChild(kb);
          });
          const pickRow = box.querySelector('#pbl-pick-row');
          if (activePick === 'custom') {
            const monSug = data.allMons
              .filter((m) => m.name && !/^\?/.test(m.name))
              .slice(0, 260)
              .map((m) => `<option value="${escHtml(m.name)}"></option><option value="Shiny ${escHtml(m.name)}"></option>`)
              .join('');
            pickRow.innerHTML = `<input type="text" class="lsearch" id="pbl-custom" list="pbl-custom-list" placeholder="Pokémon, Shiny <Mon>, or goal (e.g. Heal 7000)">` +
              `<datalist id="pbl-custom-list">${monSug}</datalist>` +
              `<button type="button" class="lbtn sm pri" id="pbl-set">Set</button><button type="button" class="lbtn sm" id="pbl-pin" title="Pin target">+Pin</button>`;
            const inp = pickRow.querySelector('#pbl-custom');
            if (cfg.leagueGoal?.kind === 'custom') inp.value = cfg.leagueGoal.label || '';
            else if (cfg.leagueGoal?.kind === 'shiny_mon') inp.value = `Shiny ${String(cfg.leagueGoal.label || '').replace(/^✨\s*/, '')}`;
            else if (cfg.leagueGoal?.kind === 'unlock_mon') inp.value = String(cfg.leagueGoal.label || '').replace(/^🔓\s*/, '');
            const parseCustom = () => {
              const raw = (inp.value || '').trim(); if (!raw) return null;
              const sm = /^shiny\s+(.+)$/i.exec(raw);
              if (sm && data.byKey.has(normId(sm[1]))) {
                const nm = data.byKey.get(normId(sm[1])).mon.name;
                return { kind: 'shiny_mon', key: normId(sm[1]), label: `✨ ${nm}` };
              }
              if (data.byKey.has(normId(raw))) {
                const nm = data.byKey.get(normId(raw)).mon.name;
                return { kind: 'unlock_mon', key: normId(raw), label: `🔓 ${nm}` };
              }
              return { kind: 'custom', key: normId(raw), label: raw };
            };
            pickRow.querySelector('#pbl-set').onclick = () => { const g = parseCustom(); if (g) setGoal(g); };
            pickRow.querySelector('#pbl-pin').onclick = () => { const g = parseCustom(); if (g) { pinGoal(g); setGoal(g); } };
            inp.onkeydown = (ev) => { if (ev.key === 'Enter') { const g = parseCustom(); if (g) setGoal(g); } };
          } else {
            const pinBtn = box.querySelector('#pbl-pin');
            if (pinBtn) pinBtn.onclick = () => { pinGoal(cfg.leagueGoal || { kind: activePick, key: '', label: activePick === 'all_shinies' ? 'All Shinies' : '100% League' }); render(); };
          }
          wrap.appendChild(box);

          const rm = buildRoadmap(cfg.leagueGoal, data);
          const leagueAutoOn = cfg.autoPlan === 'league';
          const leagueStackedOn = leagueAutoOn && !!cfg.autoPlanStacked;

          // 1) Visual Goal Progress Banner (+ Auto-Run CTA + Icon-only Stacked Auto-Run + Optional Cross-Tab Settings)
          const gHd = document.createElement('div'); gHd.className = 'lgoal-hd';
          gHd.innerHTML = `<div class="lgoal-top"><b>🎯 ${escHtml(rm.title)}</b><span class="lacts">` +
            `<span class="ltag ${rm.done ? 'ok' : 'dust'}">${rm.pct ?? 0}%</span>` +
            `<button type="button" class="lbtn sm" id="pbl-nx-q" title="Append this League goal to the Multi-Goal Queue">+Queue</button>` +
            `${leagueAutoOn && !leagueStackedOn ? '<span class="ltag ok">Running</span>' : `<button type="button" class="lbtn sm run" id="pbl-nx-auto" title="Auto-Run Classic matches always picking the #1 optimal next run">▶ Auto-Run #1</button>`}` +
            `<button type="button" class="lbtn sm run icon${leagueStackedOn ? ' stk-on' : ''}" id="pbl-nx-auto-stack" title="${leagueStackedOn ? 'Stop Stacked Auto-Run' : 'Auto-Run Stacked: prioritize multi-challenge stacked runs (2+ goals in 1 run)'}">📚</button></span></div>` +
            `${rm.max > 0 ? `<div class="lprog-row"><div class="lprog"><i style="width:${rm.pct ?? 0}%"></i></div><span class="lprog-txt">${(rm.cur ?? 0).toLocaleString()} / ${rm.max.toLocaleString()}</span></div>` : `<div class="lprog"><i style="width:${rm.pct ?? 0}%"></i></div>`}` +
            `<div class="lpills" style="margin-top:2px">` +
            `<button type="button" class="lpill ${cfg.leagueDustCombo ? 'on' : ''}" id="pbl-ld-combo" title="Optional: cross-score League runs with compatible Stardust achievements">${cfg.leagueDustCombo ? '✓ ' : ''}🔗 Dust Combo</button>` +
            `<button type="button" class="lpill ${cfg.autoRotateStuck ? 'on' : ''}" id="pbl-stuck-rot" title="Optional: auto-rotate Auto-Run to #2 Alt after 3 zero-progress runs">${cfg.autoRotateStuck ? '✓ ' : ''}🔁 Auto-Rotate</button>` +
            `<button type="button" class="lpill ${cfg.autoWanted ? 'on' : ''}" id="pbl-auto-want" title="Optional: automatically click 'Look for it' (Wanted Pokémon) in League before Catch Auto-Runs">${cfg.autoWanted ? '✓ ' : ''}🏷 Auto-Wanted</button></div>`;
          const autoBtn = gHd.querySelector('#pbl-nx-auto');
          if (autoBtn) autoBtn.onclick = () => toggleAutoPlan('league', { stacked: false });
          const autoStkBtn = gHd.querySelector('#pbl-nx-auto-stack');
          if (autoStkBtn) autoStkBtn.onclick = () => toggleAutoPlan('league', { stacked: true });
          const nxQ = gHd.querySelector('#pbl-nx-q');
          if (nxQ) nxQ.onclick = () => {
            const gCopy = { ...(cfg.leagueGoal || { kind: 'all_league', key: '', label: '100% League' }) };
            pushToGoalQueue({ mode: 'league', label: `🏆 ${gCopy.label || rm.title}`, goal: gCopy });
          };
          gHd.querySelector('#pbl-ld-combo').onclick = () => { cfg.leagueDustCombo = !cfg.leagueDustCombo; save(); if (cfg.autoPlan === 'league' || cfg.autoPlan === 'stardust') recomputeAutoPlan(); else render(); };
          gHd.querySelector('#pbl-stuck-rot').onclick = () => { cfg.autoRotateStuck = !cfg.autoRotateStuck; save(); render(); };
          gHd.querySelector('#pbl-auto-want').onclick = () => { cfg.autoWanted = !cfg.autoWanted; save(); render(); };
          wrap.appendChild(gHd);

          // 2) Top 3 Next Choices (#1 Auto-Run Pick + #2 & #3 Alternatives for curious users!)
          const topChoices = Array.isArray(rm.choices) && rm.choices.length ? rm.choices : (rm.next ? [rm.next] : []);
          if (topChoices.length) {
            const cHdr = document.createElement('div'); cHdr.className = 'bsec';
            cHdr.innerHTML = `<span>⚡ Top ${topChoices.length} Pokémon to Play</span><span>Auto-Run uses #1</span>`;
            wrap.appendChild(cHdr);

            const cList = document.createElement('div'); cList.className = 'lchoices';
            const rankLabels = ['★ #1 Best', '🥈 #2 Alt', '🥉 #3 Alt'];
            const pickedMonK = (cfg.runPickMode === 'specific' && cfg.runPickMon) ? normId(cfg.runPickMon) : '';
            topChoices.forEach((ch, idx) => {
              const act = ch.tunePayload && isTuned(ch.tunePayload.name);
              const eqMons = Array.isArray(ch.equalMons) && ch.equalMons.length ? ch.equalMons : (ch.playMon ? [ch.playMon] : []);
              const shownPlay = (idx === 0 && pickedMonK && eqMons.find((n) => normId(n) === pickedMonK)) || ch.playMon;
              const playKey = normId(shownPlay || '');
              const hasBld = playKey && data.cross?.monReadiness?.get(playKey);
              const card = document.createElement('div');
              card.className = 'lchoice' + (idx === 0 ? ' top1' : '') + (act ? ' tuned' : '');
              const tagSlice = fullDet ? (ch.tags || []) : (ch.tags || []).slice(0, 4);
              const eqHtml = eqMons.length > 1
                ? `<div class="leq-row"><span class="leq-lbl">Equal (${eqMons.length}):</span>`
                  + eqMons.slice(0, fullDet ? 14 : 5).map((nm) => `<button type="button" class="leq-chip${normId(nm) === pickedMonK ? ' on' : ''}" data-eq="${escHtml(nm)}" title="Click to set Run Pick → ${escHtml(nm)}">${escHtml(nm)}</button>`).join('')
                  + (eqMons.length > (fullDet ? 14 : 5) ? `<span class="leq-lbl">+${eqMons.length - (fullDet ? 14 : 5)}</span>` : '')
                  + `</div>`
                : '';
              const detHtml = fullDet
                ? (ch.stacked?.length > 1 ? renderStackedDetails(ch.stacked) : (ch.ch ? renderCriteriaBlock(ch.ch) : (ch.stacked?.[0] ? renderCriteriaBlock(ch.stacked[0]) : '')))
                : '';
              const playTitle = eqMons.length > 1 ? `${shownPlay} (+${eqMons.length - 1} equal)` : shownPlay;
              card.innerHTML = `<div class="lchoice-hd"><span class="lrank">${rankLabels[idx] || `#${idx + 1}`}</span>` +
                `<b title="${escHtml(eqMons.join(', '))} — ${escHtml(ch.title)}">Play: ${escHtml(playTitle)}</b>` +
                `${hasBld ? `<button type="button" class="lbtn sm" data-act="bld" title="Inspect ${escHtml(shownPlay)}'s scanned Build (${hasBld.pct}%)">🔧</button>` : ''}` +
                `${ch.tunePayload ? `<button type="button" class="lbtn sm ${act ? 'act' : idx === 0 ? 'pri' : ''}" data-act="tune">${act ? 'Tuned ✓' : '🎯 Tune'}</button>` : ''}</div>` +
                `<div class="ltags"><span class="ltag ok">${escHtml(ch.title)}</span>${tagSlice.map((t) => `<span class="ltag">${escHtml(t)}</span>`).join('')}</div>` +
                eqHtml + `<div class="lsub">${escHtml(ch.sub)}</div>${ch.mon ? progBar(ch.mon) : ''}${detHtml}`;
              card.querySelectorAll('.leq-chip').forEach((eqb) => {
                eqb.onclick = () => {
                  cfg.runPickMode = 'specific';
                  cfg.runPickMon = eqb.dataset.eq || '';
                  pickMonOpen = false;
                  state.autoPickedStarter = null;
                  save();
                  if (typeof syncBot === 'function') syncBot();
                  if (cfg.autoPlan) recomputeAutoPlan();
                  else render();
                  log(`Auto-Run pick: ${cfg.runPickMon}`);
                };
              });
              const bBtn = card.querySelector('button[data-act="bld"]');
              if (bBtn && hasBld) {
                bBtn.onclick = () => { cfg.leagueTab = 'builds'; cfg.targetBuildMon = playKey; cfg.targetBuildPlan = ''; buildSheetCat = 'all'; save(); render(); };
              }
              const tBtn = card.querySelector('button[data-act="tune"]');
              if (tBtn && ch.tunePayload) {
                tBtn.onclick = () => { applyLeagueTune(act ? null : { ...ch.tunePayload, partner: shownPlay || ch.tunePayload.partner, equalPartners: eqMons }, syncBot); render(); };
              }
              cList.appendChild(card);
            });
            wrap.appendChild(cList);
          } else if (rm.done) {
            const doneC = document.createElement('div'); doneC.className = 'lcard tuned';
            doneC.innerHTML = `<b>✓ ${escHtml(rm.title)}</b><div class="lsub">Target complete! Pick another Pokémon above or switch to Dust / Builds.</div>`;
            wrap.appendChild(doneC);
          }

          // 3) Connected Visual Progression Timeline (All following choices: DONE -> CATCH -> STACK -> NOW -> NEXT -> LATER -> GOAL)
          if (rm.steps.length) {
            const stackedStepCnt = rm.steps.filter((s) => s.isStacked).length;
            const tlHdr = document.createElement('div'); tlHdr.className = 'bsec';
            const showCount = tlExpanded ? rm.steps.length : Math.min(rm.steps.length, 8);
            tlHdr.innerHTML = `<span>📍 Progression Timeline (${rm.steps.length}${stackedStepCnt ? ` · ${stackedStepCnt} stacked` : ''})</span>` +
              `<span class="lacts">` +
              `${stackedStepCnt ? `<button type="button" class="lbtn sm run icon${leagueStackedOn ? ' stk-on' : ''}" id="pbl-tl-stack" title="${leagueStackedOn ? 'Stop Stacked Auto-Run' : 'Auto-Run Stacked challenges from this timeline'}">📚</button>` : ''}` +
              `${rm.steps.length > 8 ? `<button type="button" class="lpill" id="pbl-tl-tog">${tlExpanded ? 'Collapse' : `Show all (${rm.steps.length})`}</button>` : '<span>Now → Goal</span>'}</span>`;
            const tlStkBtn = tlHdr.querySelector('#pbl-tl-stack');
            if (tlStkBtn) tlStkBtn.onclick = () => toggleAutoPlan('league', { stacked: true });
            const tlTog = tlHdr.querySelector('#pbl-tl-tog');
            if (tlTog) tlTog.onclick = () => { tlExpanded = !tlExpanded; render(); };
            wrap.appendChild(tlHdr);

            const tl = document.createElement('div'); tl.className = 'ltl';
            if (tlExpanded && rm.steps.length > 8) { tl.style.maxHeight = '360px'; tl.style.overflowY = 'auto'; tl.style.paddingRight = '3px'; }
            rm.steps.slice(0, showCount).forEach((st, idx) => {
              const stCls = st.state === 'done' ? 'done' : st.state === 'later' ? 'later' : 'now';
              const isStk = !!st.isStacked;
              const tpName = st.tunePayload?.name || st.ch?.mon?.name || '';
              const act = !!(tpName && isTuned(tpName));
              const isPinnedRun = !!(leagueStackedOn && st.stackSig && state.autoPlanPinSig === st.stackSig);
              const row = document.createElement('div'); row.className = `ltl-item ${stCls}${isStk ? ' stacked' : ''}`;
              const phaseLbl = st.phase || (stCls === 'done' ? 'DONE' : stCls === 'later' ? 'NEXT' : 'NOW');
              const dotTxt = stCls === 'done' ? '✓' : (isStk ? `${st.stackCount || st.groupedList?.length || '×'}` : (idx + 1));
              const stEntry = st.targetKey ? data.byKey.get(st.targetKey) : (st.ch || null);
              // Stacking challenges with their own unlock condition or progress get their own dedicated sub-cards in the timeline!
              const ownCards = isStk
                ? (st.groupedList || []).filter((x) => x?.mon && ((x.mon.reqText && String(x.mon.reqText).trim()) || (x.mon.max > 0) || (x.p?.criteria?.length > 0)))
                : [];
              const ownCardKeys = new Set(ownCards.map((x) => x.key));
              const plainStacked = isStk ? (st.groupedList || []).filter((x) => !ownCardKeys.has(x.key)) : [];
              const bonusKeys = new Set((st.bonusStacked || []).map((x) => x.key));
              const stkTagsHtml = isStk
                ? (() => {
                  const parts = [];
                  for (const x of plainStacked.slice(0, 4)) parts.push(`<span class="ltag ok">${escHtml(x.mon.name)}</span>`);
                  if (plainStacked.length > 4) parts.push(`<span class="ltag">+${plainStacked.length - 4}</span>`);
                  if (st.map) parts.push(`<span class="ltag">${escHtml(st.map)}</span>`);
                  if (st.diff) parts.push(`<span class="ltag warn">${escHtml(st.diff)}</span>`);
                  if (st.bonusDust) parts.push(`<span class="ltag dust">⭐ +${st.bonusDust.totalDust || st.bonusDust.count} Dust</span>`);
                  for (const sc of (st.sharedCriteria || []).slice(0, 2)) parts.push(`<span class="ltag">${escHtml(sc)}</span>`);
                  return parts.length ? `<div class="ltags">${parts.join('')}</div>` : '';
                })()
                : '';
              const stDetHtml = (fullDet && !ownCards.length)
                ? (st.groupedList?.length > 1 ? renderStackedDetails(st.groupedList) : (stEntry ? renderCriteriaBlock(stEntry, { blockers: stEntry.blockers }) : ''))
                : '';
              const showParentProg = !!(st.mon && !ownCards.length);
              const parentSub = ownCards.length
                ? (st.equalMons?.length > 1 ? `Equal Pokémon: ${st.equalMons.slice(0, 5).join(', ')}${st.equalMons.length > 5 ? ` +${st.equalMons.length - 5}` : ''}` : `${ownCards.length} stacked challenges in 1 run`)
                : st.sub;
              row.innerHTML = `<span class="ltl-dot">${dotTxt}</span><div class="ltl-card">` +
                `<div class="lcard-top"><span style="display:flex;align-items:center;gap:4px;min-width:0"><span class="ltl-ph">${escHtml(phaseLbl)}</span><b style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escHtml(st.title)}</b></span>` +
                `<span class="lacts">${(st.tunePayload || st.ch) ? `<button type="button" class="lbtn sm ${act ? 'act' : 'pri'}" data-act="tune">${act ? 'Active ✓' : 'Tune'}</button>` : (st.targetKey ? `<button type="button" class="lbtn sm" data-act="focus" title="Focus roadmap on ${escHtml(st.targetName || '')}">Focus</button>` : '')}` +
                `${isStk && st.stackSig ? `<button type="button" class="lbtn sm run icon${isPinnedRun ? ' stk-on' : ''}" data-act="run-stack" title="Auto-Run this stacked run now (then continue Stacked Auto-Run)">▶</button>` : ''}</span></div>` +
                stkTagsHtml +
                `<div class="lsub">${escHtml(parentSub)}</div>${showParentProg ? progBar(st.mon) : ''}${stDetHtml}</div>`;
              const tuneBtn = row.querySelector('button[data-act="tune"]');
              const focusBtn = row.querySelector('button[data-act="focus"]');
              const runStkBtn = row.querySelector('button[data-act="run-stack"]');
              if (tuneBtn && (st.tunePayload || st.ch)) {
                tuneBtn.onclick = () => {
                  if (act) { applyLeagueTune(null, syncBot); render(); return; }
                  if (st.tunePayload) {
                    applyLeagueTune({ ...st.tunePayload, equalPartners: st.equalMons || st.tunePayload.equalPartners }, syncBot);
                  } else {
                    const ch = st.ch;
                    const tList = (st.groupedList || [ch]).map((x) => ({ id: `league:${x.key}`, kind: 'league', name: x.mon.name, reqText: x.mon.reqText || '', cur: x.mon.cur || 0, max: x.mon.max || 0, oneRun: !!x.p.oneRun, tags: x.p.tags || [], types: x.p.reqTypes || [], goalMode: x.p.goalMode || 'auto', map: x.p.reqMap || '' }));
                    applyLeagueTune({ name: ch.mon.name, partner: ch.bestMon?.name || '', map: ch.p.reqMap || '', diff: ch.p.reqDiff || '', reqText: ch.mon.reqText, tags: ch.p.tags, types: ch.p.reqTypes, oneRun: ch.p.oneRun, goalMode: ch.p.goalMode, targets: tList }, syncBot);
                  }
                  render();
                };
              } else if (focusBtn && st.targetKey) {
                focusBtn.onclick = () => { setGoal({ kind: 'unlock_mon', key: st.targetKey, label: `🔓 ${st.targetName || titleCase(st.targetKey)}` }); };
              }
              if (runStkBtn && st.stackSig) {
                runStkBtn.onclick = () => toggleAutoPlan('league', { stacked: true, pinSig: st.stackSig });
              }
              if (ownCards.length) {
                const kidsBox = document.createElement('div');
                kidsBox.className = 'ltl-stack-kids';
                const sKey = st.stackSig || `${idx}`;
                const kidsExp = fullDet || expandedStacks.has(sKey);
                const maxKids = kidsExp ? ownCards.length : Math.min(ownCards.length, 5);
                ownCards.slice(0, maxKids).forEach((subCh) => {
                  const sm = subCh.mon;
                  const subAct = isTuned(sm.name);
                  const isBonus = bonusKeys.has(subCh.key);
                  const sc = document.createElement('div');
                  sc.className = `ltl-subcard${subAct ? ' tuned' : ''}`;
                  const subTags = [
                    subCh.p?.reqMap ? `<span class="ltag">${escHtml(subCh.p.reqMap)}</span>` : '',
                    subCh.p?.reqDiff ? `<span class="ltag warn">${escHtml(subCh.p.reqDiff)}</span>` : '',
                    subCh.p?.oneRun ? '<span class="ltag warn">One-Run</span>' : '',
                  ].filter(Boolean).join('');
                  const condHtml = fullDet
                    ? renderCriteriaBlock(subCh)
                    : `<div class="lsub">${escHtml(sm.reqText || 'Unlock challenge')}</div>`;
                  sc.innerHTML = `<div class="lcard-top"><span style="display:flex;align-items:center;gap:4px;min-width:0">` +
                    `<span class="ltl-ph${isBonus ? ' bonus' : ''}">${isBonus ? 'BONUS' : 'STACK'}</span>` +
                    `<b style="font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escHtml(sm.name)}</b></span>` +
                    `<span class="lacts">` +
                    `<button type="button" class="lbtn sm" data-sub="focus" title="Focus roadmap on ${escHtml(sm.name)}">Focus</button>` +
                    `<button type="button" class="lbtn sm ${subAct ? 'act' : ''}" data-sub="tune" title="Tune specifically for ${escHtml(sm.name)}">${subAct ? '✓' : 'Tune'}</button></span></div>` +
                    `${subTags ? `<div class="ltags">${subTags}</div>` : ''}` +
                    `${condHtml}${progBar(sm)}`;
                  sc.querySelector('button[data-sub="focus"]').onclick = () => {
                    setGoal({ kind: 'unlock_mon', key: subCh.key, label: `🔓 ${sm.name}` });
                  };
                  sc.querySelector('button[data-sub="tune"]').onclick = () => {
                    const playNm = st.playMon || subCh.bestMon?.name || '';
                    applyLeagueTune(subAct ? null : {
                      name: sm.name,
                      partner: playNm,
                      equalPartners: st.equalMons || (playNm ? [playNm] : []),
                      map: subCh.p?.reqMap || st.map || '',
                      diff: subCh.p?.reqDiff || st.diff || '',
                      wantedMon: subCh.p?.reqCaptureMonNames?.[0] || '',
                      reqText: sm.reqText || '',
                      tags: subCh.p?.tags || [],
                      types: subCh.p?.reqTypes || [],
                      oneRun: !!subCh.p?.oneRun,
                      goalMode: subCh.p?.goalMode || 'auto',
                      targets: [{ id: `league:${subCh.key}`, kind: 'league', name: sm.name, reqText: sm.reqText || '', cur: sm.cur || 0, max: sm.max || 0, oneRun: !!subCh.p?.oneRun, tags: subCh.p?.tags || [], types: subCh.p?.reqTypes || [], goalMode: subCh.p?.goalMode || 'auto', map: subCh.p?.reqMap || '' }],
                    }, syncBot);
                    render();
                  };
                  kidsBox.appendChild(sc);
                });
                if (!fullDet && ownCards.length > 5) {
                  const moreBtn = document.createElement('button');
                  moreBtn.type = 'button';
                  moreBtn.className = 'lpill';
                  moreBtn.style.alignSelf = 'flex-start';
                  moreBtn.textContent = kidsExp ? 'Collapse stacked cards' : `Show +${ownCards.length - 5} more stacked cards`;
                  moreBtn.onclick = () => {
                    if (expandedStacks.has(sKey)) expandedStacks.delete(sKey);
                    else expandedStacks.add(sKey);
                    render();
                  };
                  kidsBox.appendChild(moreBtn);
                }
                row.appendChild(kidsBox);
              }
              tl.appendChild(row);
            });
            wrap.appendChild(tl);
          }
        } else {
          if (view === 'byMon') {
            const mRow = document.createElement('div'); mRow.className = 'lrow';
            mRow.innerHTML = `<span>Owned</span><select id="pbl-mon">${data.owned.length ? data.owned.map((m) => `<option value="${escHtml(normId(m.id || m.name))}">${escHtml(m.name)}${m.shiny ? ' ✨' : ''}</option>`).join('') : '<option value="">Scan League first…</option>'}</select>`;
            const mSel = mRow.querySelector('select');
            if (cfg.leagueMon && [...mSel.options].some((o) => o.value === cfg.leagueMon)) mSel.value = cfg.leagueMon;
            cfg.leagueMon = mSel.value;
            mSel.onchange = () => { cfg.leagueMon = mSel.value; save(); render(); };
            wrap.appendChild(mRow);
          }

          const qInp = document.createElement('input'); qInp.type = 'text'; qInp.className = 'lsearch'; qInp.id = 'pbl-runs-q';
          qInp.placeholder = 'Filter Pokémon, type, map, or challenge…'; qInp.value = query;
          wrap.appendChild(qInp);

          const listEl = document.createElement('div'); listEl.className = 'llist';
          const fillRunsList = () => {
            listEl.innerHTML = '';
            if (!data.allMons.length) {
              listEl.innerHTML = '<div class="lcard"><div class="lsub">No Pokémon scanned yet. Click <b>Scan All Screens</b> above or open <b>The League</b> and click <b>Auto-Scan League</b>.</div></div>';
            } else if (view === 'recommend') {
              const recSource = data.mergedRecommendations || data.recommendations;
              const recs = recSource.filter((r) => matchesQ(r.mon.name, ...(r.equalMons || []), ...(r.mon.types || []), r.bestMap || '', r.bestDiff || '', ...(r.sharedCriteria || []), ...r.matched.map((x) => x.ch.mon.name + ' ' + x.ch.mon.reqText)));
              if (!recs.length) listEl.innerHTML = '<div class="lcard"><div class="lsub">No unlocked Pokémon match this filter.</div></div>';
              const pickedMonK = (cfg.runPickMode === 'specific' && cfg.runPickMon) ? normId(cfg.runPickMon) : '';
              for (const rec of recs.slice(0, 30)) {
                const top = rec.matched.slice(0, 4), primary = top[0]?.ch;
                const eqMons = Array.isArray(rec.equalMons) && rec.equalMons.length ? rec.equalMons : [rec.mon.name];
                const tgtName = `${rec.mon.name} (${rec.matched.length} goals)`, act = isTuned(tgtName);
                const c = document.createElement('div'); c.className = 'lcard' + (act ? ' tuned' : top.length >= 2 ? ' hi' : '');
                const names = top.slice(0, 3).map((x) => x.ch.mon.name).join(', ') + (rec.matched.length > 3 ? ` +${rec.matched.length - 3}` : '');
                const sharedTags = (rec.sharedCriteria || []).slice(0, fullDet ? 5 : 2).map((s) => `<span class="ltag dust">${escHtml(s)}</span>`).join('');
                const bInfo = rec.buildInfo;
                const eqHtml = eqMons.length > 1
                  ? `<div class="leq-row"><span class="leq-lbl">Equal (${eqMons.length}):</span>`
                    + eqMons.slice(0, fullDet ? 14 : 6).map((nm) => `<button type="button" class="leq-chip${normId(nm) === pickedMonK ? ' on' : ''}" data-eq="${escHtml(nm)}" title="Click to set Run Pick → ${escHtml(nm)}">${escHtml(nm)}</button>`).join('')
                    + (eqMons.length > (fullDet ? 14 : 6) ? `<span class="leq-lbl">+${eqMons.length - (fullDet ? 14 : 6)}</span>` : '')
                    + `</div>`
                  : '';
                c.innerHTML = `<div class="lcard-top"><b title="${escHtml(eqMons.join(', '))}">${escHtml(rec.mon.name)}${eqMons.length > 1 ? ` (+${eqMons.length - 1} equal)` : ''}${rec.mon.shiny ? ' ✨' : ''}</b><span class="lacts">${bInfo ? `<button type="button" class="lbtn sm" data-act="bld" title="Open ${escHtml(rec.mon.name)}'s Build (${bInfo.pct}%)">🔧</button>` : ''}<button type="button" class="lbtn sm ${act ? 'act' : 'pri'}" data-act="tune">${act ? 'Active ✓' : 'Tune'}</button></span></div>` +
                  `<div class="ltags"><span class="ltag ok">${rec.matched.length} stacked</span>${eqMons.length > 1 ? `<span class="ltag ok">${eqMons.length} equal</span>` : ''}${rec.bonusDust ? `<span class="ltag dust">⭐ +${rec.bonusDust.totalDust || rec.bonusDust.count} Dust</span>` : ''}${bInfo ? `<span class="ltag ${bInfo.complete ? 'ok' : 'warn'}">🔧 ${bInfo.complete ? 'Build ✓' : `${bInfo.pct}%`}</span>` : ''}${rec.bestMap ? `<span class="ltag">${escHtml(rec.bestMap)}</span>` : ''}${rec.bestDiff ? `<span class="ltag warn">${escHtml(rec.bestDiff)}</span>` : ''}${sharedTags}${rec.needsShiny ? '<span class="ltag warn">No Shiny</span>' : ''}${(rec.mon.types || []).map((t) => `<span class="ltag">${escHtml(titleCase(t))}</span>`).join('')}</div>` +
                  eqHtml + `<div class="lsub">${names ? 'Stacks in 1 run: ' + escHtml(names) : 'No overlapping challenges yet.'}</div>` +
                  (fullDet ? renderStackedDetails(rec.matched.map((x) => x.ch)) : '');
                c.querySelectorAll('.leq-chip').forEach((eqb) => {
                  eqb.onclick = () => {
                    cfg.runPickMode = 'specific';
                    cfg.runPickMon = eqb.dataset.eq || '';
                    pickMonOpen = false;
                    state.autoPickedStarter = null;
                    save();
                    if (typeof syncBot === 'function') syncBot();
                    if (cfg.autoPlan) recomputeAutoPlan();
                    else render();
                    log(`Auto-Run pick: ${cfg.runPickMon}`);
                  };
                });
                const bJump = c.querySelector('button[data-act="bld"]');
                if (bJump && bInfo) bJump.onclick = () => { cfg.leagueTab = 'builds'; cfg.targetBuildMon = rec.key; cfg.targetBuildPlan = ''; buildSheetCat = 'all'; save(); render(); };
                c.querySelector('button[data-act="tune"]').onclick = () => {
                  const tList = rec.matched.slice(0, 12).map((x) => ({ id: `league:${x.ch.key}`, kind: 'league', name: x.ch.mon.name, reqText: x.ch.mon.reqText || '', cur: x.ch.mon.cur || 0, max: x.ch.mon.max || 0, oneRun: !!x.ch.p.oneRun, tags: x.ch.p.tags || [], types: x.ch.p.reqTypes || [], goalMode: x.ch.p.goalMode || 'auto', map: x.ch.p.reqMap || '' }));
                  applyLeagueTune(act ? null : { name: tgtName, partner: rec.mon.name, equalPartners: eqMons, map: rec.bestMap || '', diff: rec.bestDiff || '', reqText: [rec.bestMap, rec.bestDiff, primary?.mon.reqText || names].filter(Boolean).join(' · '), tags: [...new Set(top.flatMap((x) => x.ch.p.tags))], types: [...new Set([...(rec.mon.types || []), ...top.flatMap((x) => x.ch.p.reqTypes)])], oneRun: top.some((x) => x.ch.p.oneRun), goalMode: primary?.p.goalMode || 'auto', targets: tList }, syncBot);
                  render();
                };
                listEl.appendChild(c);
              }
            } else if (view === 'byMon') {
              const rec = data.recommendations.find((r) => r.key === cfg.leagueMon);
              const pool = rec ? (rec.allCompatible || rec.matched) : [];
              const filtered = pool.filter((it) => matchesQ(it.ch.mon.name, it.ch.mon.reqText, ...(it.ch.p.reqTypes || []), it.ch.p.reqMap, it.ch.p.reqDiff));
              if (!rec || !filtered.length) listEl.innerHTML = `<div class="lcard"><div class="lsub">${rec ? `No matching doable challenges for ${escHtml(rec.mon.name)}.` : 'Select an unlocked Pokémon above.'}</div></div>`;
              for (const item of filtered.slice(0, 50)) {
                const ch = item.ch, m = ch.mon, act = isTuned(m.name);
                const critCnt = ch.p.criteria?.length || 0;
                const c = document.createElement('div'); c.className = 'lcard' + (act ? ' tuned' : '');
                c.innerHTML = `<div class="lcard-top"><b>${escHtml(m.name)}</b><button type="button" class="lbtn sm ${act ? 'act' : 'pri'}">${act ? 'Active ✓' : 'Tune'}</button></div>` +
                  (fullDet ? renderCriteriaBlock(ch) : `<div class="lsub">${escHtml(m.reqText || 'Scan card in League for exact text')}</div>`) + progBar(m) +
                  `<div class="ltags">${item.reasons.map((r) => `<span class="ltag ok">${escHtml(r)}</span>`).join('')}${critCnt > 1 ? `<span class="ltag dust">${critCnt} criteria</span>` : ''}${ch.p.oneRun ? '<span class="ltag warn">One-Run</span>' : ''}${ch.p.reqMap ? `<span class="ltag">${escHtml(ch.p.reqMap)}</span>` : ''}${ch.p.reqDiff ? `<span class="ltag warn">${escHtml(ch.p.reqDiff)}</span>` : ''}${m.max > 0 ? `<span class="ltag">${m.cur}/${m.max}</span>` : ''}</div>`;
                c.querySelector('button').onclick = () => { applyLeagueTune(act ? null : { name: m.name, partner: rec.mon.name, reqText: m.reqText, tags: ch.p.tags, types: ch.p.reqTypes, oneRun: ch.p.oneRun, goalMode: ch.p.goalMode }, syncBot); render(); };
                listEl.appendChild(c);
              }
            } else if (view === 'doable') {
              const list = data.doable.filter((ch) => matchesQ(ch.mon.name, ch.mon.reqText, ch.bestMon?.name || '', ...(ch.p.reqTypes || []), ch.p.reqMap, ch.p.reqDiff));
              if (!list.length) listEl.innerHTML = '<div class="lcard"><div class="lsub">No matching doable challenges.</div></div>';
              for (const ch of list.slice(0, 50)) {
                const m = ch.mon, p = ch.p, act = isTuned(m.name);
                const critCnt = p.criteria?.length || 0;
                const c = document.createElement('div'); c.className = 'lcard' + (act ? ' tuned' : '');
                c.innerHTML = `<div class="lcard-top"><b>${escHtml(m.name)}</b><button type="button" class="lbtn sm ${act ? 'act' : 'pri'}">${act ? 'Active ✓' : 'Tune'}</button></div>` +
                  (fullDet ? renderCriteriaBlock(ch) : `<div class="lsub">${escHtml(m.reqText || 'Scan card in League for requirement')}</div>`) + progBar(m) +
                  `<div class="ltags">${ch.bestMon ? `<span class="ltag ok" title="${escHtml((ch.bestMons || [ch.bestMon]).map((x) => x.name).join(', '))}">Play: ${escHtml(ch.bestMon.name)}${(ch.bestMons?.length || 0) > 1 ? ` (+${ch.bestMons.length - 1} equal)` : ''}</span>` : ''}${ch.buildNeed ? `<span class="ltag warn">🔧 For ${escHtml(ch.buildNeed.usedBy[0])}</span>` : ''}${critCnt > 1 ? `<span class="ltag dust">${critCnt} criteria</span>` : ''}${ch.synergies?.length ? `<span class="ltag dust">🔗 +${ch.synergies.length}</span>` : ''}${p.oneRun ? '<span class="ltag warn">One-Run</span>' : ''}${p.reqMap ? `<span class="ltag">${escHtml(p.reqMap)}</span>` : ''}${p.reqDiff ? `<span class="ltag warn">${escHtml(p.reqDiff)}</span>` : ''}${m.max > 0 ? `<span class="ltag">${m.cur}/${m.max}</span>` : ''}${ch.chainValue > 1 ? `<span class="ltag ok">Chain +${ch.chainValue}</span>` : ''}</div>`;
                c.querySelector('button').onclick = () => { applyLeagueTune(act ? null : { name: m.name, partner: ch.bestMon?.name || '', map: p.reqMap || '', diff: p.reqDiff || '', reqText: m.reqText, tags: p.tags, types: p.reqTypes, oneRun: p.oneRun, goalMode: p.goalMode, targets: [{ id: `league:${ch.key}`, kind: 'league', name: m.name, reqText: m.reqText || '', cur: m.cur || 0, max: m.max || 0, oneRun: !!p.oneRun, tags: p.tags || [], types: p.reqTypes || [], goalMode: p.goalMode || 'auto', map: p.reqMap || '' }] }, syncBot); render(); };
                listEl.appendChild(c);
              }
            } else if (view === 'catches') {
              const bestMapObj = data.catchMaps?.[0] || null;
              const huntAct = isTuned('Catch & Shiny Hunt');
              const bc = document.createElement('div'); bc.className = 'lcard ' + (huntAct ? 'tuned' : 'hi');
              bc.innerHTML = `<div class="lcard-top"><b>Catch & Shiny Hunt</b><button type="button" class="lbtn sm ${huntAct ? 'act' : 'pri'}">${huntAct ? 'Active ✓' : 'Tune'}</button></div>` +
                `<div class="lsub">${data.eligible.length} ready to catch · ${data.missingShinies.length} unlocked missing Shiny ✨${bestMapObj ? ` · Best catch map: <b>${escHtml(bestMapObj.map)}</b> (${bestMapObj.mons.length} ready)` : ''}</div>`;
              bc.querySelector('button').onclick = () => {
                applyLeagueTune(huntAct ? null : { name: 'Catch & Shiny Hunt', map: bestMapObj?.map || '', wantedMon: bestMapObj?.mons?.[0]?.mon?.name || data.eligible[0]?.mon?.name || '', reqText: bestMapObj ? `Luck + Capture on ${bestMapObj.map}` : 'Luck + Capture + Stay at Portal', tags: ['catch'], types: [], oneRun: false, goalMode: 'catch' }, syncBot);
                render();
              };
              listEl.appendChild(bc);
              if (data.catchMaps?.length) {
                const mapBar = document.createElement('div'); mapBar.className = 'lpills';
                for (const cm of data.catchMaps.slice(0, 6)) {
                  const mb = document.createElement('button'); mb.type = 'button'; mb.className = 'lpill';
                  mb.textContent = `🗺 ${cm.map} (${cm.mons.length})`;
                  mb.title = `Ready on ${cm.map}: ${cm.mons.map((x) => x.mon.name).join(', ')}`;
                  mb.onclick = () => {
                    applyLeagueTune({ name: `Catch on ${cm.map}`, map: cm.map, wantedMon: cm.mons[0]?.mon?.name || '', reqText: `Catch ${cm.mons.map((x) => x.mon.name).join(', ')} on ${cm.map}`, tags: ['catch'], types: [], oneRun: false, goalMode: 'catch' }, syncBot);
                    render();
                  };
                  mapBar.appendChild(mb);
                }
                listEl.appendChild(mapBar);
              }
              for (const ch of data.eligible.filter((x) => matchesQ(x.mon.name, ...(x.mon.habitats || []))).slice(0, 30)) {
                const c = document.createElement('div'); c.className = 'lcard';
                const habs = ch.mon.habitats || [];
                c.innerHTML = `<div class="lcard-top"><b>${escHtml(ch.mon.name)}</b><span class="lacts">${ch.mon.wanted ? '<span class="ltag dust">🏷 Wanted</span>' : ''}<button type="button" class="lbtn sm" data-act="want" title="Navigate to League and click 'Look for it' on ${escHtml(ch.mon.name)}">🏷 Look for it</button><span class="ltag ok">Ready</span></span></div>` +
                  `<div class="lsub">${habs.length ? `🗺 Lives in: ${escHtml(habs.join(', '))}` : 'Encounter & catch in a solo run.'}</div>${fullDet ? renderCriteriaBlock(ch) : ''}`;
                c.querySelector('button[data-act="want"]').onclick = () => markPokemonWanted(ch.mon.name, ch.key);
                listEl.appendChild(c);
              }
              const miss = data.missingShinies.filter((m) => matchesQ(m.name, ...(m.types || []), ...(m.habitats || [])));
              if (data.shinyMaps?.length) {
                const sMapBar = document.createElement('div'); sMapBar.className = 'lpills';
                for (const sm of data.shinyMaps.slice(0, 6)) {
                  const mb = document.createElement('button'); mb.type = 'button'; mb.className = 'lpill';
                  mb.textContent = `✨ ${sm.map} (${sm.mons.length})`;
                  mb.title = `Missing shinies on ${sm.map}: ${sm.mons.slice(0, 8).map((x) => x.name).join(', ')}`;
                  mb.onclick = () => {
                    const topMon = sm.mons.find((x) => x.unlocked) || sm.mons[0];
                    applyLeagueTune({ name: `Shiny Hunt (${sm.map})`, map: sm.map, wantedMon: topMon?.name || '', reqText: `Shiny hunt on ${sm.map} (${sm.mons.slice(0, 4).map((x) => x.name).join(', ')})`, tags: ['catch', 'shiny'], types: [], oneRun: false, goalMode: 'catch' }, syncBot);
                    render();
                  };
                  sMapBar.appendChild(mb);
                }
                listEl.appendChild(sMapBar);
              }
              if (miss.length) {
                const sc = document.createElement('div'); sc.className = 'lcard';
                sc.innerHTML = fullDet
                  ? `<b>Missing Shinies (${miss.length})</b><div class="lcrit">${miss.map((m) => `<div class="lcrit-row"><span class="lcrit-num">✨</span><span><b>${escHtml(m.name)}</b>${m.dexNum ? ` #${escHtml(m.dexNum)}` : ''}${m.types?.length ? ` · ${escHtml(m.types.map(titleCase).join('/'))}` : ''}${m.habitats?.length ? ` · 🗺 ${escHtml(m.habitats.join(', '))}` : ''}</span></div>`).join('')}</div>`
                  : `<b>Missing Shinies (${miss.length})</b><div class="lsub">${escHtml(miss.slice(0, 45).map((m) => m.name).join(', '))}${miss.length > 45 ? '…' : ''}</div>`;
                listEl.appendChild(sc);
              }
            } else if (view === 'blocked') {
              const list = data.blocked.filter((ch) => matchesQ(ch.mon.name, ch.mon.reqText, ...ch.blockers));
              if (!list.length) listEl.innerHTML = '<div class="lcard"><div class="lsub">No matching blocked challenges.</div></div>';
              for (const ch of list.slice(0, 50)) {
                const critCnt = ch.p.criteria?.length || 0;
                const c = document.createElement('div'); c.className = 'lcard';
                c.innerHTML = `<div class="lcard-top"><b>🔒 ${escHtml(ch.mon.name)}</b><button type="button" class="lbtn sm" title="Open roadmap to this Pokémon">Roadmap</button></div>` +
                  (fullDet ? renderCriteriaBlock(ch, { blockers: ch.blockers }) : `<div class="lsub">${escHtml(ch.mon.reqText)}</div>`) + progBar(ch.mon) +
                  `<div class="ltags">${critCnt > 1 ? `<span class="ltag dust">${critCnt} criteria</span>` : ''}${ch.blockers.map((b) => `<span class="ltag blk">${escHtml(b)}</span>`).join('')}</div>`;
                c.querySelector('button').onclick = () => { cfg.leagueView = 'roadmap'; setGoal({ kind: 'unlock_mon', key: ch.key, label: `🔓 ${ch.mon.name}` }); };
                listEl.appendChild(c);
              }
            }
          };
          qInp.oninput = () => { query = (qInp.value || '').trim().toLowerCase(); fillRunsList(); };
          fillRunsList();
          wrap.appendChild(listEl);
        }
        pane.appendChild(wrap);

      // ==================== TAB 2: ⭐ DUST (Options + Top 3 Choices + Mutable Achievements + Auto-Claim) ====================
      } else if (tab === 'dust') {
        const wrap = document.createElement('div'); wrap.className = 'llist';
        const toggleMuteAch = (achKey, achName = '') => {
          if (!achKey) return;
          const cur = Array.isArray(cfg.mutedAchs) ? [...cfg.mutedAchs] : [];
          const idx = cur.indexOf(achKey);
          if (idx >= 0) {
            cur.splice(idx, 1);
            log(`Unmuted achievement: ${achName || achKey}`);
          } else {
            cur.push(achKey);
            if (cfg.leagueTarget?.achKey === achKey) applyLeagueTune(null, syncBot);
            log(`Muted achievement: ${achName || achKey}`);
          }
          cfg.mutedAchs = cur;
          save();
          if (cfg.autoPlan === 'stardust' || cfg.autoPlan === 'build') recomputeAutoPlan();
          else render();
        };

        // 1) Scan + Auto-Claim bar
        const aScanBar = document.createElement('div'); aScanBar.className = 'lbar';
        aScanBar.innerHTML = `<button type="button" class="lbtn ${scanning === 'ach' ? 'stop' : ''}" title="Navigates to Achievements &amp; Daily/Weekly Tasks (if needed) and scans all Stardust rewards">${scanning === 'ach' ? '⏹ Stop Dust' : '🔍 Scan Dust &amp; Tasks'}</button>` +
          `<button type="button" class="lbtn sm ${cfg.autoClaimAch ? 'pri' : ''}" id="pbl-ac-tog" title="Automatically claim completed Achievements &amp; Tasks when opened or between Auto-Runs">Auto-Claim: ${cfg.autoClaimAch ? 'ON' : 'OFF'}</button>`;
        aScanBar.querySelector('button').onclick = runAchAutoScan;
        aScanBar.querySelector('#pbl-ac-tog').onclick = () => { cfg.autoClaimAch = !cfg.autoClaimAch; save(); render(); };
        wrap.appendChild(aScanBar);

        // 2) Stardust Grind Options & Auto-Run Header Banner (matches League visual style!)
        const isTaskRow = (it) => !!(it && (String(it.key || it.ach?.id || '').startsWith('task_') || /^\[task\]/i.test(it.ach?.name || '')) && !/prize\s+of\s+the\s+(?:day|week)/i.test(it.ach?.name || ''));
        const pendingTaskCnt = (achData.incomplete || []).filter(isTaskRow).length;
        const dustAutoOn = cfg.autoPlan === 'stardust';
        const tasksAutoOn = cfg.autoPlan === 'tasks';
        const dustStackedOn = dustAutoOn && !!cfg.autoPlanStacked;
        const gCard = document.createElement('div'); gCard.className = 'lgoal-hd';
        gCard.innerHTML = `<div class="lgoal-top"><b style="flex:0 1 auto">⭐ Stardust Grind</b><span class="ltag dust">+${achData.totalAvailDust.toLocaleString()} Dust</span><span class="lacts">` +
          `<button type="button" class="lbtn sm" id="pbl-dust-q" title="Append Stardust Grind to the Multi-Goal Queue">+Queue</button>` +
          `<button type="button" class="lbtn sm" id="pbl-tasks-q" title="Append Daily &amp; Weekly Tasks to the Multi-Goal Queue">📋+Q</button>` +
          `<button type="button" class="lbtn sm ${tasksAutoOn ? 'stop' : 'run'}" id="pbl-tasks-auto" title="${tasksAutoOn ? 'Stop Tasks Auto-Run' : 'Auto-Run Classic matches focused on finishing Daily & Weekly Tasks first'}">${tasksAutoOn ? '⏹ Stop Tasks' : `📋 Tasks${pendingTaskCnt ? ` (${pendingTaskCnt})` : ''}`}</button>` +
          `${dustAutoOn && !dustStackedOn ? '<span class="ltag ok">Running</span>' : `<button type="button" class="lbtn sm run" id="pbl-dust-auto" title="Auto-Run Classic matches always picking the #1 optimal Dust target (ignoring muted achievements)">▶ Auto-Run #1</button>`}` +
          `<button type="button" class="lbtn sm run icon${dustStackedOn ? ' stk-on' : ''}" id="pbl-dust-auto-stack" title="${dustStackedOn ? 'Stop Stacked Dust Auto-Run' : 'Auto-Run Stacked: prioritize multi-achievement Dust combos (2+ stacked achievements per run)'}">📚</button></span></div>` +
          `<div class="lrow"><span>Focus</span><select id="pbl-dust-strat">` +
          `<option value="value">Best Value (Dust × Progress)</option>` +
          `<option value="dust">Most Dust First</option>` +
          `<option value="progress">Almost Done First</option>` +
          `<option value="combo">Best Partner Combo</option></select></div>` +
          `<div class="lpills">` +
          `<button type="button" class="lpill ${cfg.dustSkipOneRun ? 'on' : ''}" id="pbl-skip-1r" title="Exclude tough single-run achievements from Top 3 & Auto-Run">${cfg.dustSkipOneRun ? '✓ ' : ''}Skip One-Run</button>` +
          `<button type="button" class="lpill ${cfg.dustOnlyDoable ? 'on' : ''}" id="pbl-only-do" title="Hide achievements that require locked Pokémon">${cfg.dustOnlyDoable ? '✓ ' : ''}Doable Only</button>` +
          `<button type="button" class="lpill ${cfg.leagueDustCombo ? 'on' : ''}" id="pbl-dl-combo" title="Optional: prefer Dust runs that also advance compatible League unlocks">${cfg.leagueDustCombo ? '✓ ' : ''}🔗 League Combo</button>` +
          `<button type="button" class="lpill ${cfg.autoRotateStuck ? 'on' : ''}" id="pbl-d-rot" title="Optional: auto-rotate Auto-Run after 3 zero-progress runs">${cfg.autoRotateStuck ? '✓ ' : ''}🔁 Auto-Rotate</button>` +
          `<button type="button" class="lpill ${cfg.dustSort === 'muted' ? 'on' : ''}" id="pbl-show-muted" title="View & restore muted achievements">🔇 Muted (${achData.mutedItems.length})</button></div>`;
        const daBtn = gCard.querySelector('#pbl-dust-auto');
        if (daBtn) daBtn.onclick = () => toggleAutoPlan('stardust', { stacked: false });
        const dtBtn = gCard.querySelector('#pbl-tasks-auto');
        if (dtBtn) dtBtn.onclick = () => toggleAutoPlan('tasks');
        const daStkBtn = gCard.querySelector('#pbl-dust-auto-stack');
        if (daStkBtn) daStkBtn.onclick = () => toggleAutoPlan('stardust', { stacked: true });
        const dqBtn = gCard.querySelector('#pbl-dust-q');
        if (dqBtn) dqBtn.onclick = () => pushToGoalQueue({ mode: 'stardust', label: '⭐ Stardust Grind' });
        const tqBtn = gCard.querySelector('#pbl-tasks-q');
        if (tqBtn) tqBtn.onclick = () => pushToGoalQueue({ mode: 'tasks', label: '📋 Finish Tasks' });
        const stSel = gCard.querySelector('#pbl-dust-strat');
        stSel.value = cfg.dustStrategy || 'value';
        stSel.onchange = () => { cfg.dustStrategy = stSel.value; save(); if (cfg.autoPlan === 'stardust') recomputeAutoPlan(); else render(); };
        gCard.querySelector('#pbl-skip-1r').onclick = () => { cfg.dustSkipOneRun = !cfg.dustSkipOneRun; save(); if (cfg.autoPlan === 'stardust') recomputeAutoPlan(); else render(); };
        gCard.querySelector('#pbl-only-do').onclick = () => { cfg.dustOnlyDoable = !cfg.dustOnlyDoable; save(); render(); };
        gCard.querySelector('#pbl-dl-combo').onclick = () => { cfg.leagueDustCombo = !cfg.leagueDustCombo; save(); if (cfg.autoPlan === 'stardust' || cfg.autoPlan === 'league') recomputeAutoPlan(); else render(); };
        gCard.querySelector('#pbl-d-rot').onclick = () => { cfg.autoRotateStuck = !cfg.autoRotateStuck; save(); render(); };
        gCard.querySelector('#pbl-show-muted').onclick = () => { cfg.dustSort = cfg.dustSort === 'muted' ? 'value' : 'muted'; save(); render(); };
        wrap.appendChild(gCard);

        // 3) Claimable Now Quick Bar
        const claimBtns = findClaimableAchButtons();
        if (achData.claimable.length || claimBtns.length) {
          const cc = document.createElement('div'); cc.className = 'lcard tuned';
          cc.innerHTML = `<div class="lcard-top"><b>🎁 Claimable Now${achData.totalClaimDust ? ` (+${achData.totalClaimDust.toLocaleString()} Dust)` : ''}</b>` +
            `${claimBtns.length ? `<button type="button" class="lbtn sm pri" id="pbl-claim-all">Claim All (${claimBtns.length})</button>` : ''}</div>` +
            `<div class="lsub">${achData.claimable.length ? escHtml(achData.claimable.slice(0, 5).map((x) => `${x.ach.name}${x.ach.dust ? ` (+${x.ach.dust})` : ''}`).join(', ')) : 'Claim buttons detected on Achievements screen.'}</div>`;
          if (claimBtns.length) {
            cc.querySelector('#pbl-claim-all').onclick = () => {
              findClaimableAchButtons().forEach((b, i) => setTimeout(() => { try { if (b.isConnected && !b.disabled) b.click(); } catch {} }, i * 140));
              setTimeout(() => { harvestAchDOM(cache); saveLeagueCache(cache); render(); }, claimBtns.length * 140 + 250);
              log(`Claimed ${claimBtns.length} achievement(s)`);
            };
          }
          wrap.appendChild(cc);
        }

        // 4) Top 3 Stardust Choices (#1 Auto-Run Pick + #2 & #3 Alternatives + 1-click Mute!)
        if (achData.choices.length && cfg.dustSort !== 'muted') {
          const cHdr = document.createElement('div'); cHdr.className = 'bsec';
          cHdr.innerHTML = `<span>⚡ Top ${achData.choices.length} Dust Choice${achData.choices.length > 1 ? 's' : ''}</span><span>Auto-Run uses #1</span>`;
          wrap.appendChild(cHdr);

          const cList = document.createElement('div'); cList.className = 'lchoices';
          const rankLabels = ['★ #1 Best', '🥈 #2 Alt', '🥉 #3 Alt'];
          const pickedDustK = (cfg.runPickMode === 'specific' && cfg.runPickMon) ? normId(cfg.runPickMon) : '';
          achData.choices.forEach((ch, idx) => {
            const act = cfg.goalMode === 'stardust' && cfg.leagueTarget?.achKey === ch.key;
            const eqMons = Array.isArray(ch.equalMons) && ch.equalMons.length ? ch.equalMons : (ch.playMon ? [ch.playMon] : []);
            const card = document.createElement('div');
            card.className = 'lchoice' + (idx === 0 ? ' top1' : '') + (act ? ' tuned' : '');
            const eqHtml = eqMons.length > 1
              ? `<div class="leq-row"><span class="leq-lbl">Equal (${eqMons.length}):</span>`
                + eqMons.slice(0, 5).map((nm) => `<button type="button" class="leq-chip${normId(nm) === pickedDustK ? ' on' : ''}" data-eq="${escHtml(nm)}" title="Click to set Run Pick → ${escHtml(nm)}">${escHtml(nm)}</button>`).join('')
                + (eqMons.length > 5 ? `<span class="leq-lbl">+${eqMons.length - 5}</span>` : '')
                + `</div>`
              : '';
            card.innerHTML = `<div class="lchoice-hd"><span class="lrank">${rankLabels[idx] || `#${idx + 1}`}</span>` +
              `<b title="${escHtml(ch.title)}">${escHtml(ch.title)}</b>` +
              `<button type="button" class="lbtn sm ${act ? 'act' : idx === 0 ? 'pri' : ''}" data-act="grind">${act ? 'Active ✓' : '🎯 Grind'}</button>` +
              `${!ch.isCombo ? `<button type="button" class="lbtn sm" data-act="mute" title="Mute this achievement (exclude from Top 3 & Auto-Run)">🔇</button>` : ''}</div>` +
              `<div class="ltags">${ch.dust ? `<span class="ltag dust">+${ch.dust.toLocaleString()} Dust</span>` : ''}` +
              `<span class="ltag ok" title="${escHtml(eqMons.join(', '))}">Play: ${escHtml(ch.playMon)}${eqMons.length > 1 ? ` (+${eqMons.length - 1})` : ''}</span>` +
              `${(ch.tags || []).slice(0, 2).map((t) => `<span class="ltag">${escHtml(t)}</span>`).join('')}</div>` +
              eqHtml + `<div class="lsub">${escHtml(ch.sub)}</div>${ch.ach ? progBar(ch.ach) : ''}`;
            card.querySelectorAll('.leq-chip').forEach((eqb) => {
              eqb.onclick = () => {
                cfg.runPickMode = 'specific';
                cfg.runPickMon = eqb.dataset.eq || '';
                pickMonOpen = false;
                state.autoPickedStarter = null;
                save();
                if (typeof syncBot === 'function') syncBot();
                if (cfg.autoPlan) recomputeAutoPlan();
                else render();
                log(`Auto-Run pick: ${cfg.runPickMon}`);
              };
            });
            card.querySelector('[data-act="grind"]').onclick = () => {
              if (act) applyLeagueTune(null, syncBot);
              else startStardustGrind(data, achData, syncBot, ch.item, ch.isCombo && ch.runObj ? { stackedRun: ch.runObj } : null);
              render();
            };
            const mBtn = card.querySelector('[data-act="mute"]');
            if (mBtn) mBtn.onclick = () => toggleMuteAch(ch.key, ch.title);
            cList.appendChild(card);
          });
          wrap.appendChild(cList);
        }

        // 5) Sort / View Pills + Searchable Achievement Browser (with Mute / Unmute on every row)
        const dSorts = [['value', 'Best Value'], ['tasks', `📋 Tasks (${pendingTaskCnt})`], ['dust', 'Most Dust'], ['progress', 'Almost Done'], ['byMon', 'By Pokémon'], ['muted', `🔇 Muted (${achData.mutedItems.length})`]];
        const dBar = document.createElement('div'); dBar.className = 'lpills';
        const dSort = cfg.dustSort || 'value';
        dSorts.forEach(([k, lbl]) => {
          const b = document.createElement('button'); b.type = 'button'; b.className = 'lpill' + (dSort === k ? ' on' : '');
          b.textContent = lbl;
          b.onclick = () => { cfg.dustSort = k; save(); render(); };
          dBar.appendChild(b);
        });
        wrap.appendChild(dBar);

        const dqInp = document.createElement('input'); dqInp.type = 'text'; dqInp.className = 'lsearch';
        dqInp.placeholder = dSort === 'muted' ? 'Filter muted achievements…' : 'Filter achievements, Pokémon, or reward…';
        dqInp.value = dustQuery;
        wrap.appendChild(dqInp);

        const dList = document.createElement('div'); dList.className = 'llist';
        const fillDustList = () => {
          dList.innerHTML = '';
          const dq = (s) => !dustQuery || String(s || '').toLowerCase().includes(dustQuery);
          if (!achData.all.length) {
            dList.innerHTML = '<div class="lcard"><div class="lsub">No achievements scanned yet. Click <b>Scan All Screens</b> above or <b>Scan Dust &amp; Tasks</b>.</div></div>';
            return;
          }
          if (dSort === 'muted') {
            if (achData.mutedItems.length) {
              const bar = document.createElement('div'); bar.className = 'lbar';
              bar.innerHTML = `<span class="lsub" style="flex:1">${achData.mutedItems.length} muted achievement(s) — skipped by Top 3 & Auto-Run.</span><button type="button" class="lbtn sm" id="pbl-unmute-all">🔊 Unmute All</button>`;
              bar.querySelector('#pbl-unmute-all').onclick = () => { cfg.mutedAchs = []; save(); render(); log('Unmuted all achievements'); };
              dList.appendChild(bar);
            }
            const mRows = achData.mutedItems.filter((it) => dq(`${it.ach.name} ${it.ach.desc} ${it.ach.dust}`));
            if (!mRows.length) {
              const emptyC = document.createElement('div'); emptyC.className = 'lcard';
              emptyC.innerHTML = '<div class="lsub">No muted achievements match. Click 🔇 on any achievement that feels too hard or misleading to hide it from Dust Grind & Auto-Run.</div>';
              dList.appendChild(emptyC);
              return;
            }
            for (const it of mRows) {
              const a = it.ach;
              const c = document.createElement('div'); c.className = 'lcard';
              c.style.opacity = '0.78';
              c.innerHTML = `<div class="lcard-top"><b>🔇 ${escHtml(a.name)}</b><button type="button" class="lbtn sm pri">🔊 Unmute</button></div>` +
                `<div class="lsub">${escHtml(a.desc || '')}</div>` +
                `<div class="ltags">${a.dust ? `<span class="ltag dust">+${a.dust.toLocaleString()} Dust</span>` : ''}${it.p.oneRun ? '<span class="ltag warn">One-Run</span>' : ''}</div>`;
              c.querySelector('button').onclick = () => toggleMuteAch(it.key, a.name);
              dList.appendChild(c);
            }
            return;
          }
          if (dSort === 'byMon') {
            const dustSrc = achData.mergedDustRuns || achData.dustRuns;
            const runs = dustSrc.filter((r) => r.matched.length && dq(r.mon.name + ' ' + (r.equalMons || []).join(' ') + ' ' + r.matched.map((x) => x.it.ach.name + ' ' + x.it.ach.desc).join(' ')));
            if (!runs.length) dList.innerHTML = '<div class="lcard"><div class="lsub">No unlocked Pokémon matched active doable achievements.</div></div>';
            for (const r of runs.slice(0, 30)) {
              const topA = r.matched[0]?.it;
              const eqMons = Array.isArray(r.equalMons) && r.equalMons.length ? r.equalMons : [r.mon.name];
              const c = document.createElement('div'); c.className = 'lcard hi';
              c.innerHTML = `<div class="lcard-top"><b title="${escHtml(eqMons.join(', '))}">${escHtml(r.mon.name)}${eqMons.length > 1 ? ` (+${eqMons.length - 1} equal)` : ''}</b><button type="button" class="lbtn sm pri">Grind</button></div>` +
                `<div class="ltags"><span class="ltag dust">+${r.totalDust.toLocaleString()} Dust potential</span><span class="ltag ok">${r.matched.length} achievements</span>${eqMons.length > 1 ? `<span class="ltag ok">${eqMons.length} equal</span>` : ''}</div>` +
                (eqMons.length > 1 ? `<div class="lsub">Equal Pokémon: ${escHtml(eqMons.slice(0, 6).join(', '))}${eqMons.length > 6 ? ` +${eqMons.length - 6}` : ''}</div>` : '') +
                `<div class="lsub">Top: ${escHtml(r.matched.slice(0, 3).map((x) => `${x.it.ach.name}${x.it.ach.dust ? ` (+${x.it.ach.dust})` : ''}`).join(', '))}</div>`;
              c.querySelector('button').onclick = () => { startStardustGrind(data, achData, syncBot, topA); render(); };
              dList.appendChild(c);
            }
            return;
          }
          let items = achData.incomplete.filter((it) => {
            if (dSort === 'tasks' && !isTaskRow(it)) return false;
            if (cfg.dustOnlyDoable && it.status !== 'doable') return false;
            if (cfg.dustSkipOneRun && it.p.oneRun) return false;
            return dq(`${it.ach.name} ${it.ach.desc} ${it.bestMon?.name || ''} ${it.ach.dust}`);
          });
          if (dSort === 'tasks') items = [...items].sort((a, b) => (b.pct - a.pct) || ((b.ach.dust || 0) - (a.ach.dust || 0)));
          else if (dSort === 'dust') items = [...items].sort((a, b) => ((b.ach.dust || 0) - (a.ach.dust || 0)) || (b.pct - a.pct));
          else if (dSort === 'progress') items = [...items].sort((a, b) => (b.pct - a.pct) || ((b.ach.dust || 0) - (a.ach.dust || 0)));
          else items = [...items].sort((a, b) => (b.valueScore - a.valueScore) || ((b.ach.dust || 0) - (a.ach.dust || 0)));
          if (!items.length) dList.innerHTML = `<div class="lcard"><div class="lsub">${dSort === 'tasks' ? 'No pending Daily/Weekly Tasks scanned yet — click <b>Scan Dust &amp; Tasks</b> above.' : 'No matching incomplete achievements!'}</div></div>`;
          for (const it of items.slice(0, 50)) {
            const a = it.ach, act = cfg.goalMode === 'stardust' && cfg.leagueTarget?.achKey === it.key;
            const c = document.createElement('div'); c.className = 'lcard' + (act ? ' tuned' : '');
            c.innerHTML = `<div class="lcard-top"><b>${escHtml(a.name)}</b><span class="lacts">` +
              `<button type="button" class="lbtn sm ${act ? 'act' : 'pri'}" data-act="grind">${act ? 'Active ✓' : 'Grind'}</button>` +
              `<button type="button" class="lbtn sm" data-act="mute" title="Mute achievement (skip in Dust Grind & Auto-Run)">🔇</button></span></div>` +
              `<div class="lsub">${escHtml(a.desc || 'Complete achievement for Stardust')}</div>` + progBar(a) +
              `<div class="ltags">${a.dust ? `<span class="ltag dust">+${a.dust.toLocaleString()} Dust</span>` : ''}` +
              `${a.max > 0 ? `<span class="ltag">${a.cur.toLocaleString()}/${a.max.toLocaleString()} (${Math.round(it.pct * 100)}%)</span>` : ''}` +
              `${it.bestMon ? `<span class="ltag ok">Play: ${escHtml(it.bestMon.name)}</span>` : ''}` +
              `${it.missingPartners.length ? `<span class="ltag blk">Needs ${escHtml(it.missingPartners.map(titleCase).join(', '))}</span>` : ''}` +
              `${it.p.oneRun ? '<span class="ltag warn">One-Run</span>' : ''}</div>`;
            c.querySelector('[data-act="grind"]').onclick = () => {
              if (act) applyLeagueTune(null, syncBot);
              else startStardustGrind(data, achData, syncBot, it);
              render();
            };
            c.querySelector('[data-act="mute"]').onclick = () => toggleMuteAch(it.key, a.name);
            dList.appendChild(c);
          }
        };
        dqInp.oninput = () => { dustQuery = (dqInp.value || '').trim().toLowerCase(); fillDustList(); };
        fillDustList();
        wrap.appendChild(dList);
        pane.appendChild(wrap);

      // ==================== TAB 3: 🗺️ MAPS (Unlocked Regions, Map Progress & Time Attack Speedrun Mode) ====================
      } else if (tab === 'maps') {
        const wrap = document.createElement('div'); wrap.className = 'llist';
        const mapScanBar = document.createElement('div'); mapScanBar.className = 'lbar';
        mapScanBar.innerHTML = `<button type="button" class="lbtn ${scanning === 'maps' ? 'stop' : ''}" title="Navigates to Choose Map (if needed), cycles Gen 1/2/3 region tabs, and reads every unlocked map's Time Attack best time &amp; grade">${scanning === 'maps' ? '⏹ Stop Maps' : '🔍 Scan Maps'}</button>`;
        mapScanBar.querySelector('button').onclick = runMapsAutoScan;
        wrap.appendChild(mapScanBar);
        const mapByKey = { ...(cache.maps || {}) };
        for (const [mk, rk] of Object.entries(cache.meta?.mapRegions || {})) {
          if (/^(?:filters?|random|search|all|shiny|wardrobe)$/.test(mk) || cache.mons?.[mk] || mapByKey[mk]) continue;
          const fullNm = (cache.meta?.maps || []).find((x) => normId(x) === mk) || titleCase(mk);
          mapByKey[mk] = { id: mk, name: fullNm, region: rk, unlocked: true, grade: 'none', bestTimeText: '', bestTimeSec: null, byDiff: {} };
        }
        const unlockedMapList = Object.values(mapByKey).filter((m) => m && m.unlocked);
        const lockedMapNames = (cache.meta?.maps || []).filter((nm) => {
          const k = normId(nm);
          return k && k.length >= 3 && !mapByKey[k] && !cache.mons?.[k];
        });
        const curSrDiff = cfg.speedrunDiff || 'auto';
        const activeSrDiff = (curSrDiff === 'normal' || curSrDiff === 'hard' || curSrDiff === 'nightmare') ? curSrDiff : '';
        const srAutoOn = cfg.autoPlan === 'speedrun';
        const srGoalGrade = ['any', 'bronze', 'silver', 'gold', 'champion'].includes(cfg.speedrunTargetGrade) ? cfg.speedrunTargetGrade : 'champion';
        const srGoalRank = srGoalGrade === 'any' ? 5 : (GRADE_RANK[srGoalGrade] || 4);
        const srGoalMeta = { any: ['⚡', 'Any'], bronze: ['🥉', 'Bronze'], silver: ['🥈', 'Silver'], gold: ['🥇', 'Gold'], champion: ['👑', 'Champ'] }[srGoalGrade];
        const mapDiffKey = (m) => resolveSpeedrunDiffForMap(m, curSrDiff, srGoalGrade);
        const mapDispGrade = (m) => gradeOfDiff(m, mapDiffKey(m));
        const mapDispTime = (m) => { const dk = mapDiffKey(m); return dk ? (m.byDiff?.[dk]?.bestTimeText || '') : (m.bestTimeText || ''); };
        const srBannerRunning = srAutoOn && !state.autoPlanPinSig;
        const goldCnt = unlockedMapList.filter((m) => (GRADE_RANK[mapDispGrade(m)] || 0) >= 3).length;
        const champCnt = unlockedMapList.filter((m) => (GRADE_RANK[mapDispGrade(m)] || 0) >= 4).length;
        const srRegOrder = ['kanto', 'johto', 'hoenn', 'sinnoh', 'unova', 'kalos', 'alola', 'galar', 'paldea'];
        const srRegIdx = (r) => { const i = srRegOrder.indexOf(r || ''); return i >= 0 ? i : 99; };
        const srSorted = [...unlockedMapList].sort((a, b) => (srRegIdx(a.region) - srRegIdx(b.region)) || ((a.order ?? 999) - (b.order ?? 999)) || (a.name || '').localeCompare(b.name || ''));
        const pinSrK = srAutoOn && state.autoPlanPinSig?.startsWith('map:') ? state.autoPlanPinSig.slice(4) : '';
        const srPending = srGoalGrade === 'any' ? srSorted : srSorted.filter((m) => (GRADE_RANK[mapDispGrade(m)] || 0) < srGoalRank);
        const nextSrMap = (pinSrK ? srSorted.find((m) => m.id === pinSrK) : null) || srPending[0] || null;
        const nextSrHtml = nextSrMap
          ? (() => {
            const ng = mapDispGrade(nextSrMap);
            const ngLbl = ng && ng !== 'none' ? titleCase(ng) : 'Unranked';
            const nDk = mapDiffKey(nextSrMap);
            const nDiffTxt = nDk ? ` [${titleCase(nDk)}]` : '';
            const nBudget = computeSpeedrunWaitBudget(nextSrMap, nDk || 'normal', srGoalGrade);
            const nWaitKey = `${nextSrMap.id}|${nDk || 'normal'}`;
            const nWMode = cfg.speedrunWaitMode ?? 'auto';
            const nWaitSec = (nWMode !== 'auto' && Number.isFinite(Number(nWMode)))
              ? Math.max(0, Math.min(360, Number(nWMode)))
              : ((cfg.speedrunDelays && Object.prototype.hasOwnProperty.call(cfg.speedrunDelays, nWaitKey))
                ? Math.min(360, Math.max(0, Number(cfg.speedrunDelays[nWaitKey]) || 0))
                : nBudget.suggestedSec);
            const goalPart = srGoalGrade === 'any' ? `${ngLbl} → Best Time` : `${ngLbl} → ${srGoalMeta[0]} ${srGoalMeta[1]}`;
            return `<div class="ltags" style="margin-top:2px"><span class="ltag ok" style="background:linear-gradient(90deg,#f59e0b,#eab308);color:#141720;font-weight:700">★ Next</span><span class="ltag ok">${escHtml(nextSrMap.name)}${escHtml(nDiffTxt)}</span><span class="ltag">${goalPart}</span><span class="ltag" title="Active Stage-1 Boss wait for next run (Stage 2: 65%, Stage 3: 50%; max ${nBudget.maxWaitSec}s)">⏳ ${nWaitSec}s</span>${srGoalGrade !== 'any' && srPending.length > 1 ? `<span class="ltag">${srPending.length} left</span>` : ''}</div>`;
          })()
          : (unlockedMapList.length ? `<div class="ltags" style="margin-top:2px"><span class="ltag ok">✓ All ${unlockedMapList.length} unlocked map(s) reached ${srGoalMeta[0]} ${srGoalMeta[1]}+</span></div>` : '');
        const srBanner = document.createElement('div'); srBanner.className = 'lgoal-hd';
        srBanner.innerHTML = `<div class="lgoal-top"><b>⚡ Time Attack Speedrun</b><span class="lacts">` +
          `<button type="button" class="lbtn sm" id="pbl-sr-q" title="Append this Speedrun target (${escHtml(titleCase(srGoalGrade))}) to the Multi-Goal Queue">+Queue</button>` +
          `<button type="button" class="lbtn sm ${srBannerRunning ? 'stop' : 'run'}" id="pbl-sr-auto" title="Auto-Run unlocked maps below ${escHtml(titleCase(srGoalGrade))} on the selected difficulty">${srBannerRunning ? `⏹ Stop (${srGoalMeta[1]})` : `${srGoalMeta[0]} Auto-Run ${srGoalMeta[1]}`}</button>` +
          `</span></div>` +
          nextSrHtml +
          `<div class="lsub">${unlockedMapList.length} unlocked · ${goldCnt} Gold+ · ${champCnt} Champion · Rushes Boss Shrine &amp; Portal immediately, skips slow NPCs/altars/overtime, drafts pure DPS &amp; Speed.</div>`;
        srBanner.querySelector('#pbl-sr-q').onclick = () => {
          const dKey = cfg.speedrunDiff || 'auto';
          const dLbl = dKey === 'auto' ? 'Auto' : titleCase(dKey);
          pushToGoalQueue({ mode: 'speedrun', targetGrade: srGoalGrade, diff: dKey, label: `⚡ Speedrun ${srGoalMeta[1]} (${dLbl})` });
        };
        srBanner.querySelector('#pbl-sr-auto').onclick = () => { state.autoPlanPinSig = ''; toggleAutoPlan('speedrun', { targetGrade: cfg.speedrunTargetGrade || 'champion' }); };
        wrap.appendChild(srBanner);

        // Compact Top 3 Speedrun Picks card (Diff & Pick modes live in the unified top ⚙ Run · Speedrun drawer!)
        const top3Mons = rankSpeedrunMons(null, data).slice(0, 3);
        const curSrMode = cfg.speedrunPickMode || 'auto';
        if (top3Mons.length) {
          const pickCard = document.createElement('div'); pickCard.className = 'lcard';
          const top3Html = `<div class="lpills" style="margin-top:2px">${top3Mons.map((t, i) => {
            const isSel = curSrMode === 'specific' && normId(cfg.speedrunPickMon) === normId(t.name);
            return `<button type="button" class="lpill${isSel ? ' on' : ''}" style="max-width:100%;overflow:hidden;text-overflow:ellipsis" data-top3="${escHtml(t.name)}" title="Click to pin #${i + 1} (${escHtml(t.reason)})">#${i + 1} ${escHtml(t.name)}${t.reason ? ` · ${escHtml(t.reason)}` : ''}</button>`;
          }).join('')}</div>`;
          pickCard.innerHTML = `<div class="lcard-top"><b>🏅 Top 3 Speedrun Picks</b><span class="lsub">${escHtml(curSrMode === 'specific' && cfg.speedrunPickMon ? cfg.speedrunPickMon : titleCase(curSrMode))}</span></div>${top3Html}`;
          pickCard.querySelectorAll('[data-top3]').forEach((b) => {
            b.onclick = () => {
              const nm = b.dataset.top3 || '';
              if (cfg.speedrunPickMode === 'specific' && normId(cfg.speedrunPickMon) === normId(nm)) {
                cfg.speedrunPickMode = 'auto';
              } else {
                cfg.speedrunPickMode = 'specific';
                cfg.speedrunPickMon = nm;
              }
              save();
              if (cfg.autoPlan === 'speedrun') recomputeAutoPlan(); else render();
            };
          });
          wrap.appendChild(pickCard);
        }

        // Regions summary card (Gen 1 Kanto / Gen 2 Johto / Gen 3 Hoenn ...)
        const regOrder = ['kanto', 'johto', 'hoenn', 'sinnoh', 'unova', 'kalos', 'alola', 'galar', 'paldea'];
        const regEntries = Object.values(cache.regions || {});
        for (const rk of new Set(unlockedMapList.map((m) => m.region).filter(Boolean))) {
          if (!regEntries.some((r) => r.key === rk)) regEntries.push({ key: rk, label: titleCase(rk), unlocked: true });
        }
        regEntries.sort((a, b) => (regOrder.indexOf(a.key) - regOrder.indexOf(b.key)) || a.key.localeCompare(b.key));
        if (regEntries.length) {
          const regCard = document.createElement('div'); regCard.className = 'lcard';
          const pills = regEntries.map((r) => {
            const cnt = unlockedMapList.filter((m) => m.region === r.key).length;
            const cls = r.unlocked ? 'ok' : 'warn';
            return `<span class="ltag ${cls}">${r.unlocked ? '✓' : '🔒'} ${escHtml(titleCase(r.key))}${r.unlocked ? ` (${cnt})` : ' (Locked)'}</span>`;
          }).join('');
          regCard.innerHTML = `<div class="lcard-top"><b>🌍 Regions</b><span class="lsub">${regEntries.filter((r) => r.unlocked).length}/${regEntries.length} unlocked</span></div><div class="ltags">${pills}</div>`;
          wrap.appendChild(regCard);
        }

        const gradeBadge = (g) => {
          const mapB = { champion: ['👑 Champion', 'ok'], master: ['👑 Champion', 'ok'], platinum: ['👑 Champion', 'ok'], gold: ['🥇 Gold', 'ok'], silver: ['🥈 Silver', 'dust'], bronze: ['🥉 Bronze', 'warn'] };
          const [lbl, cls] = mapB[g] || ['— Unranked', ''];
          return `<span class="ltag ${cls}">${lbl}</span>`;
        };
        const finishRank = srGoalGrade === 'any' ? 4 : srGoalRank;
        const isMapFinished = (m) => (GRADE_RANK[mapDispGrade(m)] || 0) >= finishRank;
        const metaOrder = new Map((cache.meta?.maps || []).map((nm, i) => [normId(nm), i]));
        const mapOrd = (m) => (Number.isFinite(m.order) ? m.order : (metaOrder.has(m.id) ? 1000 + metaOrder.get(m.id) : 9999));
        const renderMapCard = (m, isDone = false) => {
          const c = document.createElement('div');
          const isTuned = cfg.goalMode === 'speedrun' && normId(cfg.leagueTarget?.map || '') === m.id;
          const isPinnedRun = srAutoOn && state.autoPlanPinSig === `map:${m.id}`;
          const isNextAuto = !isDone && !!(nextSrMap && nextSrMap.id === m.id);
          c.className = 'lcard' + (isTuned || isPinnedRun ? ' tuned' : isNextAuto ? ' hi' : '');
          if (isDone && !isTuned && !isPinnedRun) c.style.opacity = '0.78';
          const srPick = pickSpeedrunMon(m, data);
          const diffOrder = ['normal', 'hard', 'nightmare'];
          const normCleared = (GRADE_RANK[gradeOfDiff(m, 'normal')] || 0) >= 1;
          const hardCleared = (GRADE_RANK[gradeOfDiff(m, 'hard')] || 0) >= 1;
          const diffRows = diffOrder.map((dk) => {
            const dv = m.byDiff?.[dk];
            if (!dv) {
              const isLocked = (dk === 'hard' && !normCleared) || (dk === 'nightmare' && !hardCleared);
              return `<div class="lsub" style="opacity:.68"><b>${escHtml(titleCase(dk))}:</b> ${isLocked ? '🔒 Locked' : 'Unranked (not scanned)'}</div>`;
            }
            const gLbl = dv.grade && dv.grade !== 'none' ? titleCase(dv.grade) : 'Unranked';
            const needTxt = dv.nextGrade ? ` → Need ${titleCase(dv.nextGrade)}${dv.nextNeed ? ` (${dv.nextNeed === 'any win' ? 'any win' : `< ${dv.nextNeed}`})` : ''}` : ' · ✓ MAX';
            return `<div class="lsub"><b>${escHtml(titleCase(dk))}:</b> ${escHtml(gLbl)}${dv.bestTimeText ? ` (⏱ ${escHtml(dv.bestTimeText)})` : ''}${escHtml(needTxt)}</div>`;
          }).join('');
          const cardG = mapDispGrade(m);
          const cardT = mapDispTime(m);
          const cardDk = mapDiffKey(m) || 'normal';
          const cardBudget = computeSpeedrunWaitBudget(m, cardDk, srGoalGrade);
          const delayKey = `${m.id}|${cardDk}`;
          const srWMode = cfg.speedrunWaitMode ?? 'auto';
          const activeWait = (srWMode !== 'auto' && Number.isFinite(Number(srWMode)))
            ? Math.max(0, Math.min(360, Number(srWMode)))
            : ((cfg.speedrunDelays && Object.prototype.hasOwnProperty.call(cfg.speedrunDelays, delayKey))
              ? Math.min(360, Math.max(0, Number(cfg.speedrunDelays[delayKey]) || 0))
              : cardBudget.suggestedSec);
          const unownBadge = m.unown
            ? (m.unown.masterRank
                ? `<span class="ltag dust" title="Earned Unown Master Rank on this map">🔮 ${escHtml(m.unown.masterRank)}</span>`
                : (m.unown.masterRankNeed ? `<span class="ltag" title="Win with Unown Glyphs at Danger ${m.unown.masterRankNeed.danger} for ${escHtml(m.unown.masterRankNeed.rank)}">🔮 Danger ${m.unown.masterRankNeed.danger} → ${escHtml(m.unown.masterRankNeed.rank.replace(/^Master\s+Rank\s+/i, 'MR '))}</span>` : ''))
            : '';
          const regTag = isDone && m.region ? `<span class="ltag">${escHtml(titleCase(m.region))}</span>` : '';
          const endlessBadge = m.endlessBestText ? `<span class="ltag dust" title="Best Survival (Endless) survival time on this map">♾️ ${escHtml(m.endlessBestText)}</span>` : '';
          c.innerHTML = `<div class="lcard-top"><b>${isDone ? '✓ ' : '🗺️ '}${escHtml(m.name)}</b><span class="lacts">` +
            `<button type="button" class="lbtn sm ${isTuned ? 'act' : ''}" data-a="tune">${isTuned ? 'Tuned ✓' : '⚡ Tune'}</button>` +
            `<button type="button" class="lbtn sm ${isPinnedRun ? 'stop' : 'run'}" data-a="run">${isPinnedRun ? '⏹ Stop' : '▶ Run'}</button></span></div>` +
            `<div class="ltags">${isNextAuto ? '<span class="ltag ok" style="background:linear-gradient(90deg,#f59e0b,#eab308);color:#141720;font-weight:700">★ Next</span>' : ''}${regTag}${gradeBadge(cardG)}${cardT ? `<span class="ltag ok">⏱ ${escHtml(cardT)}</span>` : ''}${endlessBadge}${unownBadge}<span class="ltag" title="Suggested Stage-1 Boss summon wait (Stage 2: 65%, Stage 3: 50%; max ${cardBudget.maxWaitSec}s for ${titleCase(srGoalGrade)} assuming ≤2m/boss)">⏳ Wait ${activeWait}s</span>${srPick.name ? `<span class="ltag ok">Play: ${escHtml(srPick.name)}${srPick.reason ? ` (${escHtml(srPick.reason)})` : ''}</span>` : ''}</div>` +
            diffRows;
          c.querySelector('[data-a="tune"]').onclick = () => {
            if (isTuned) { applyLeagueTune(null, syncBot); render(); return; }
            applyLeagueTune({ name: m.name, partner: srPick.name || '', map: m.name, diff: activeSrDiff ? titleCase(activeSrDiff) : '', goalMode: 'speedrun', speedrunWaitSec: cardBudget.suggestedSec, speedrunMaxWaitSec: cardBudget.maxWaitSec, goalLabel: `⚡ Speedrun: ${m.name}`, reqText: `Time Attack Speedrun on ${m.name} (Boss wait ${cardBudget.suggestedSec}s, max ${cardBudget.maxWaitSec}s)`, tags: ['boss', 'clear'], types: [] }, syncBot);
            render();
          };
          c.querySelector('[data-a="run"]').onclick = () => {
            if (isPinnedRun) { toggleAutoPlan('speedrun'); return; }
            state.autoPlanPinSig = `map:${m.id}`;
            if (cfg.autoPlan === 'speedrun') recomputeAutoPlan();
            else toggleAutoPlan('speedrun', { pinSig: `map:${m.id}` });
          };
          return c;
        };
        const unfinishedMaps = unlockedMapList.filter((m) => !isMapFinished(m));
        const finishedMaps = unlockedMapList.filter((m) => isMapFinished(m))
          .sort((a, b) => (srRegIdx(a.region) - srRegIdx(b.region)) || (mapOrd(a) - mapOrd(b)) || (a.name || '').localeCompare(b.name || ''));
        const byReg = new Map();
        for (const m of unfinishedMaps) {
          const rk = m.region || 'other';
          if (!byReg.has(rk)) byReg.set(rk, []);
          byReg.get(rk).push(m);
        }
        const sortedRegs = [...byReg.keys()].sort((a, b) => (regOrder.indexOf(a) - regOrder.indexOf(b)) || a.localeCompare(b));
        for (const rk of sortedRegs) {
          const list = byReg.get(rk).sort((a, b) => (mapOrd(a) - mapOrd(b)) || (a.name || '').localeCompare(b.name || ''));
          const hdr = document.createElement('div'); hdr.className = 'bsec';
          hdr.innerHTML = `<span>${escHtml(titleCase(rk))} Maps (${list.length})</span>`;
          wrap.appendChild(hdr);
          for (const m of list) wrap.appendChild(renderMapCard(m, false));
        }
        if (finishedMaps.length) {
          const doneHdr = document.createElement('div'); doneHdr.className = 'bsec';
          doneHdr.innerHTML = `<span>✓ Finished Maps (${finishedMaps.length})</span>`;
          wrap.appendChild(doneHdr);
          for (const m of finishedMaps) wrap.appendChild(renderMapCard(m, true));
        }
        if (lockedMapNames.length) {
          const lkCard = document.createElement('div'); lkCard.className = 'lcard';
          lkCard.innerHTML = `<div class="lcard-top"><b>🔒 Locked / Undiscovered Maps (${lockedMapNames.length})</b></div>` +
            `<div class="ltags">${lockedMapNames.map((nm) => `<span class="ltag">${escHtml(nm)}</span>`).join('')}</div>`;
          wrap.appendChild(lkCard);
        }
        if (!unlockedMapList.length) {
          const empty = document.createElement('div'); empty.className = 'lcard';
          empty.innerHTML = `<b>No Maps Scanned Yet</b><div class="lsub">Click <b>Scan All Screens</b> above to scan League, Regions, Maps, and Time Attack grades automatically.</div>`;
          wrap.appendChild(empty);
        }
        pane.appendChild(wrap);

      // ==================== TAB 4: 🔧 BUILDS (Clean Inspector + League/Lab Cross-Links + Complete Build Auto-Run) ====================
      } else if (tab === 'builds') {
        const wrap = document.createElement('div'); wrap.className = 'llist';
        const KIND_META = [
          ['move', '⚔️ Moves'],
          ['vitamin', '💊 Vitamins'],
          ['fusion', '🔀 Fusions'],
          ['item', '🎒 Items'],
          ['relic', '🏺 Relics'],
        ];
        const planStats = (b) => {
          const items = dedupeBuildItems(b?.items);
          const owned = items.filter((it) => it.owned && !it.locked);
          const missing = items.filter((it) => !it.owned || it.locked);
          const dust = missing.reduce((s, it) => s + (cache.lab?.[it.key]?.cost || it.cost || 0), 0);
          const pct = items.length ? Math.round((owned.length / items.length) * 100) : 0;
          const byKind = {};
          for (const it of items) {
            const kd = KIND_META.some(([k]) => k === it.kind) ? it.kind : 'item';
            if (!byKind[kd]) byKind[kd] = [];
            byKind[kd].push(it);
          }
          return { items, owned, missing, dust, pct, byKind, complete: items.length > 0 && missing.length === 0 };
        };

        // Group scanned plans by Pokémon
        const plansByMon = new Map();
        for (const b of allBuilds) {
          const pk = b.partnerKey || normId(b.partner || '');
          if (!pk) continue;
          if (!plansByMon.has(pk)) plansByMon.set(pk, { key: pk, name: b.partner || cache.mons?.[pk]?.name || titleCase(pk), icon: b.partnerIcon || '', plans: [] });
          const ent = plansByMon.get(pk);
          if (b.partnerIcon && !ent.icon) ent.icon = b.partnerIcon;
          ent.plans.push(b);
        }
        for (const entry of plansByMon.values()) {
          entry.plans.sort((a, b) => (b.selected ? 1 : 0) - (a.selected ? 1 : 0) || (b.items?.length || 0) - (a.items?.length || 0) || a.name.localeCompare(b.name));
          entry.primary = entry.plans.find((p) => p.selected) || entry.plans[0] || null;
          entry.stats = entry.primary ? planStats(entry.primary) : null;
        }
        const scannedMons = [...plansByMon.values()].sort((a, b) => a.name.localeCompare(b.name));

        // 1) Split Build Scan Bar
        const bScanBar = document.createElement('div'); bScanBar.className = 'lbar';
        const scanActOn = scanning === 'builds' && buildsScanMode === 'active';
        const scanAllOn = scanning === 'builds' && buildsScanMode === 'all';
        bScanBar.innerHTML = `<button type="button" class="lbtn ${scanActOn ? 'stop' : ''}" id="pbl-bscan-active" title="Scan only the currently active Pokémon's build popup inside My Builds">${scanActOn ? '⏹ Stop Active' : '🔍 Scan Active Build'}</button>` +
          `<button type="button" class="lbtn ${scanAllOn ? 'stop' : ''}" id="pbl-bscan-all" title="Navigates to My Builds (if needed), filters 'With a build', and scans every Pokémon's plans">${scanAllOn ? '⏹ Stop Builds' : '🔍 Scan All Builds'}</button>`;
        bScanBar.querySelector('#pbl-bscan-active').onclick = () => runBuildsAutoScan('active');
        bScanBar.querySelector('#pbl-bscan-all').onclick = () => runBuildsAutoScan('all');
        wrap.appendChild(bScanBar);

        const activePlans = resolvedBuild.plansForMon;
        const selPlanInMon = activePlans.find((b) => b.selected);
        const activeBuild = resolvedBuild.build;
        const st = activeBuild ? planStats(activeBuild) : null;
        const blk = activeBuild ? analyzeBuildBlockers(activeBuild, cache, data) : null;

        // 2) Single Streamlined Pokémon Selector (quick chips when <= 10 scanned, compact select + chips when many)
        if (scannedMons.length) {
          if (scannedMons.length > 8) {
            const selRow = document.createElement('div'); selRow.className = 'lrow';
            const monSelOpts = `<option value="">✨ Auto${resolvedBuild.isAutoMon && resolvedBuild.monName ? ` (${escHtml(resolvedBuild.monName)})` : ''}</option>` +
              scannedMons.map((mo) => {
                const s = mo.stats;
                const badge = ` · ${mo.plans.length}p${s?.items.length ? ` (${s.owned.length}/${s.items.length}✓)` : ''}`;
                return `<option value="${escHtml(mo.key)}">${escHtml(mo.name)}${badge}</option>`;
              }).join('');
            selRow.innerHTML = `<span>Pokémon</span><select id="pbl-tmon">${monSelOpts}</select>`;
            const tMonSel = selRow.querySelector('#pbl-tmon');
            tMonSel.value = (cfg.targetBuildMon && [...tMonSel.options].some((o) => o.value === cfg.targetBuildMon)) ? cfg.targetBuildMon : '';
            tMonSel.onchange = () => { cfg.targetBuildMon = tMonSel.value; cfg.targetBuildPlan = ''; buildSheetCat = 'all'; save(); render(); };
            wrap.appendChild(selRow);
          }
          const strip = document.createElement('div'); strip.className = 'bmon-strip';
          const addMonChip = (key, label, icon, on) => {
            const cb = document.createElement('button'); cb.type = 'button'; cb.className = 'bmon-chip' + (on ? ' on' : '');
            cb.innerHTML = `${icon ? `<img src="${escHtml(icon)}" alt="">` : ''}${escHtml(label)}`;
            cb.onclick = () => { cfg.targetBuildMon = key; cfg.targetBuildPlan = ''; buildSheetCat = 'all'; save(); render(); };
            strip.appendChild(cb);
          };
          addMonChip('', '✨ Auto', '', !cfg.targetBuildMon);
          scannedMons.slice(0, 18).forEach((mo) => {
            const s = mo.stats;
            const tag = s?.complete ? ' ✓' : (s?.missing.length ? ` (${s.missing.length})` : '');
            addMonChip(mo.key, `${mo.name}${tag}`, mo.icon, cfg.targetBuildMon === mo.key);
          });
          wrap.appendChild(strip);
        }

        // 3) Plan Switcher Strip (Selected Plan + Individual Plans)
        if (activePlans.length) {
          const pRow = document.createElement('div'); pRow.className = 'lpills';
          const addPlanPill = (val, lbl, on) => {
            const pb = document.createElement('button'); pb.type = 'button'; pb.className = 'lpill' + (on ? ' on' : '');
            pb.textContent = lbl;
            pb.onclick = () => { cfg.targetBuildPlan = val; if (val) cfg.targetBuild = val; buildSheetCat = 'all'; save(); render(); };
            pRow.appendChild(pb);
          };
          addPlanPill('', `⭐ Selected${selPlanInMon ? ` (${selPlanInMon.name})` : ''}`, !cfg.targetBuildPlan);
          activePlans.forEach((b) => {
            const ps = planStats(b);
            addPlanPill(b.id, `${b.selected ? '★ ' : ''}${b.name}${ps.items.length ? ` · ${ps.owned.length}/${ps.items.length}` : ''}`, cfg.targetBuildPlan === b.id);
          });
          wrap.appendChild(pRow);
        }

        // 4) Visual Build Sheet Card
        if (activeBuild && st && blk) {
          const monNm = resolvedBuild.monName || activeBuild.partner || 'Current Pokémon';
          const monIcon = activeBuild.partnerIcon || plansByMon.get(resolvedBuild.monKey)?.icon || '';
          const tuneNm = `Build: ${monNm} (${activeBuild.name})`;
          const tunedNow = isTuned(tuneNm);
          const buildAutoOn = cfg.autoPlan === 'build';
          const sheet = document.createElement('div'); sheet.className = 'bsheet';
          const badgeHtml = st.items.length
            ? `<span class="ltag ${st.complete ? 'ok' : st.dust ? 'dust' : 'warn'}">${st.complete ? '✓ Complete' : `${st.owned.length}/${st.items.length} · ${st.pct}%`}</span>`
            : `<span class="ltag">Empty</span>`;

          sheet.innerHTML = `<div class="bsheet-hd">` +
            `${monIcon ? `<img class="bsheet-ico" src="${escHtml(monIcon)}" alt="">` : ''}` +
            `<div class="bsheet-ttl"><b>${escHtml(monNm)} · ${escHtml(activeBuild.name)}</b>` +
            `<span>${activeBuild.selected ? '★ Active Plan' : 'Saved Plan'}${activeBuild.startingAttack ? ` · 🔥 ${escHtml(activeBuild.startingAttack)}` : ''}</span></div>` +
            `${badgeHtml}<button type="button" class="lbtn sm ${tunedNow ? 'act' : 'pri'}" id="pbl-bld-tune">${tunedNow ? 'Tuned ✓' : '🎯 Tune'}</button></div>` +
            `${st.items.length ? `<div class="lprog-row"><div class="lprog"><i style="width:${st.pct}%"></i></div><span class="lprog-txt">${st.owned.length} / ${st.items.length}</span></div>` : ''}`;

          sheet.querySelector('#pbl-bld-tune').onclick = () => {
            applyLeagueTune(tunedNow ? null : {
              name: tuneNm, partner: monNm,
              reqText: `Build: ${activeBuild.name} (${st.items.map((x) => x.name).slice(0, 6).join(', ')})`,
              tags: ['fusion'], types: cache.mons?.[resolvedBuild.monKey]?.types || [], oneRun: false, goalMode: 'auto',
            }, syncBot);
            render();
          };

          // Actionable Cross-Link Pills: League-locked teacher Pokémon + Lab-buyable Dust + Complete Build Auto-Run
          if (blk.leagueBlockers.length || blk.labBlockers.length || st.missing.length) {
            const actBar = document.createElement('div'); actBar.className = 'bact-bar';
            for (const lb of blk.leagueBlockers.slice(0, 5)) {
              const p = document.createElement('button'); p.type = 'button'; p.className = 'bact-pill';
              p.title = lb.reason || `Open League Roadmap to unlock ${lb.name}`;
              p.textContent = `🔓 Roadmap: ${lb.name}${lb.items.length ? ` (${lb.items.length})` : ''}`;
              p.onclick = () => {
                cfg.leagueTab = 'league';
                cfg.leagueView = 'roadmap';
                setGoal({ kind: 'unlock_mon', key: lb.key, label: `🔓 ${lb.name}` });
              };
              actBar.appendChild(p);
            }
            if (blk.labBlockers.length) {
              const lp = document.createElement('button'); lp.type = 'button'; lp.className = 'bact-pill lab';
              lp.title = 'Inspect missing build upgrades in the Lab tab';
              lp.textContent = `🧪 ${blk.labBlockers.length} Lab${blk.totalLabDust ? ` (${blk.totalLabDust.toLocaleString()} Dust)` : ''}`;
              lp.onclick = () => { cfg.leagueTab = 'lab'; cfg.labFilter = 'build'; save(); render(); };
              actBar.appendChild(lp);
            }
            sheet.appendChild(actBar);
          }

          if (Array.isArray(activeBuild.warnings) && activeBuild.warnings.length) {
            const wBox = document.createElement('div'); wBox.className = 'bwarn';
            wBox.innerHTML = activeBuild.warnings.map((w) => `⚠ ${escHtml(w)}`).join('<br>');
            sheet.appendChild(wBox);
          }

          if (st.items.length) {
            // Reset stale category filter if selected category has 0 items on this build
            if (buildSheetCat === 'missing' && !st.missing.length) buildSheetCat = 'all';
            else if (buildSheetCat !== 'all' && buildSheetCat !== 'missing' && !(st.byKind[buildSheetCat]?.length)) buildSheetCat = 'all';

            const catBar = document.createElement('div'); catBar.className = 'lpills';
            const addCatPill = (ck, clbl) => {
              const b = document.createElement('button'); b.type = 'button'; b.className = 'lpill' + (buildSheetCat === ck ? ' on' : '');
              b.textContent = clbl;
              b.onclick = () => { buildSheetCat = ck; render(); };
              catBar.appendChild(b);
            };
            addCatPill('all', `All ${st.items.length}`);
            for (const [kKind, kLbl] of KIND_META) {
              const cnt = (st.byKind[kKind] || []).length;
              if (cnt) addCatPill(kKind, `${kLbl.split(' ')[0]} ${activeBuild.counts?.[kKind] || cnt}`);
            }
            if (st.missing.length) addCatPill('missing', `⚠ ${st.missing.length}`);
            sheet.appendChild(catBar);

            const scArea = document.createElement('div'); scArea.className = 'bscroll';
            for (const [kKind, kLabel] of KIND_META) {
              if (buildSheetCat !== 'all' && buildSheetCat !== 'missing' && buildSheetCat !== kKind) continue;
              let list = st.byKind[kKind];
              if (!list || !list.length) continue;
              if (buildSheetCat === 'missing') list = list.filter((x) => !x.owned || x.locked);
              if (!list.length) continue;
              const sec = document.createElement('div'); sec.className = 'bsec';
              const ownCnt = list.filter((x) => x.owned && !x.locked).length;
              const cntTag = activeBuild.counts?.[kKind] ? `${activeBuild.counts[kKind]}` : `${list.length}`;
              sec.innerHTML = `<span>${kLabel} (${cntTag})</span><span>${ownCnt}/${list.length} ✓</span>`;
              scArea.appendChild(sec);
              const grid = document.createElement('div'); grid.className = 'bgrid';
              for (const it of list) {
                const ok = it.owned && !it.locked;
                const cost = cache.lab?.[it.key]?.cost || it.cost || 0;
                const cls = ok ? 'ok' : (cost ? 'dust' : 'warn');
                const statusTxt = ok ? (it.forFusion ? '★✓' : '✓') : (cost ? `🛒${cost}` : '🔒');
                const tile = document.createElement('div'); tile.className = `btile ${cls}`;
                tile.title = `${it.name}${it.forFusion ? ' [For your fusion]' : ''}${it.warnReason ? ` — ${it.warnReason}` : (ok ? ' (Unlocked)' : cost ? ` (Lab: ${cost} Dust)` : ' (Locked)')}`;
                tile.innerHTML = `${it.icon ? `<img src="${escHtml(it.icon)}" alt="">` : ''}` +
                  `<span class="bnm">${escHtml(it.name)}</span><span class="bst">${statusTxt}</span>`;
                grid.appendChild(tile);
              }
              scArea.appendChild(grid);
            }
            sheet.appendChild(scArea);

            if (st.missing.length) {
              const foot = document.createElement('div'); foot.className = 'lbar'; foot.style.marginTop = '3px';
              const autoBuyOn = cfg.autoLab && (cfg.labMode === 'build_only' || cfg.labMode === 'build_roi');
              foot.innerHTML =
                `${buildAutoOn ? '<span class="ltag ok" style="flex:1;text-align:center">🔄 Completing Build…</span>' : `<button type="button" class="lbtn sm run" id="pbl-bld-auto" title="Auto-Run Classic matches to unlock missing League Pokémon & farm Stardust for this build">▶ Complete Build</button>`}` +
                `<button type="button" class="lbtn sm" id="pbl-bld-q" title="Append completing this Build to the Multi-Goal Queue">+Queue</button>` +
                `<button type="button" class="lbtn sm ${autoBuyOn ? 'act' : ''}" id="pbl-bld-autobuy" title="Optional: auto-buy missing Lab items for this build between runs">${autoBuyOn ? '🧪 Auto-Lab ON' : '🧪 Auto-Lab'}</button>`;
              const autoBtn = foot.querySelector('#pbl-bld-auto');
              if (autoBtn) autoBtn.onclick = () => toggleAutoPlan('build');
              const bqBtn = foot.querySelector('#pbl-bld-q');
              if (bqBtn) bqBtn.onclick = () => pushToGoalQueue({ mode: 'build', label: `🔧 ${monNm} (${activeBuild.name})`, monKey: resolvedBuild.monKey || '', planId: activeBuild.id || '' });
              foot.querySelector('#pbl-bld-autobuy').onclick = () => {
                if (autoBuyOn) cfg.autoLab = false;
                else { cfg.autoLab = true; if (cfg.labMode !== 'build_only' && cfg.labMode !== 'build_roi') cfg.labMode = 'build_roi'; }
                save(); render();
              };
              sheet.appendChild(foot);
              if (buildAutoOn && blk.labBlockers.length && !cfg.autoLab) {
                const warnTip = document.createElement('div'); warnTip.className = 'lsub'; warnTip.style.color = '#ffd98e';
                warnTip.textContent = 'Note: Auto-Lab is OFF — Complete Build will farm Dust without auto-buying Lab items until you toggle Auto-Lab ON.';
                sheet.appendChild(warnTip);
              }
            }
          } else {
            const noIt = document.createElement('div'); noIt.className = 'lsub';
            noIt.textContent = 'No items/moves captured for this plan yet — click "Scan Active Build" above.';
            sheet.appendChild(noIt);
          }
          wrap.appendChild(sheet);
        } else {
          const empty = document.createElement('div'); empty.className = 'lcard';
          empty.innerHTML = `<b>No Scanned Builds Yet</b>` +
            `<div class="lsub">Click <b>Scan All Screens</b> above, or click <b>Scan All Builds</b> to load every Pokémon's plans, moves, vitamins, fusions, items, and relics.</div>`;
          wrap.appendChild(empty);
        }

        // 5) 🏗️ Auto-Build Architect (Dynamic, Zero-Hardcoding Build Optimizer)
        const archBp = generateArchitectBlueprint({
          cache,
          monKey: cfg.targetBuildMon || resolvedBuild.monKey || '',
          monName: resolvedBuild.monName || '',
          archetype: cfg.architectArchetype || 'balanced',
          mapKey: cfg.architectMap || '',
        });
        const archArmed = !!(cfg.architectBuild && cfg.architectBuild.id === archBp.id);
        const archOpen = cfg.architectOpen !== false;
        const archCard = document.createElement('div');
        archCard.className = 'bsheet';
        archCard.style.borderColor = archArmed ? 'rgba(63,215,105,.55)' : 'rgba(192,132,252,.42)';
        archCard.style.background = archArmed ? 'rgba(47,158,90,.09)' : 'rgba(155,114,242,.08)';
        const scoreCls = archBp.score >= 80 ? 'ok' : (archBp.score >= 55 ? 'dust' : 'warn');
        const archHd = document.createElement('div');
        archHd.className = 'bsheet-hd';
        archHd.style.cursor = 'pointer';
        archHd.innerHTML = `${archBp.partnerIcon ? `<img class="bsheet-ico" src="${escHtml(archBp.partnerIcon)}" alt="">` : ''}` +
          `<div class="bsheet-ttl"><b>🏗️ Auto-Build Architect · ${escHtml(archBp.partner)}</b>` +
          `<span>${escHtml(archBp.archetypeLabel)}${archBp.mapName ? ` · 🗺 ${escHtml(archBp.mapName)}` : ''} · Pool ${archBp.poolSize}</span></div>` +
          `${archArmed ? '<span class="ltag ok">ACTIVE ✓</span>' : ''}` +
          `<span class="ltag ${scoreCls}">${archBp.score}/100</span>` +
          `<span style="font-size:11px;color:#9eb0d8;padding:0 2px">${archOpen ? '▾' : '▸'}</span>`;
        archHd.onclick = () => { cfg.architectOpen = !archOpen; save(); render(); };
        archCard.appendChild(archHd);

        if (archOpen) {
          // Archetype pills
          const archPills = document.createElement('div'); archPills.className = 'lpills';
          for (const a of ARCHITECT_ARCHETYPES) {
            const ab = document.createElement('button'); ab.type = 'button';
            ab.className = 'lpill' + ((cfg.architectArchetype || 'balanced') === a.id ? ' on' : '');
            ab.textContent = a.label; ab.title = a.desc;
            ab.onclick = () => { cfg.architectArchetype = a.id; save(); render(); };
            archPills.appendChild(ab);
          }
          archCard.appendChild(archPills);

          // Optional Target Map selector for 2× Super-Effective scoring
          const mapEntries = Object.values(cache.maps || {}).filter((m) => m && m.name).sort((a, b) => a.name.localeCompare(b.name));
          if (mapEntries.length) {
            const mRow = document.createElement('div'); mRow.className = 'lrow';
            mRow.innerHTML = `<span>Target Map (2× Type)</span><select id="pbl-arch-map"><option value="">Any Map</option>` +
              mapEntries.map((m) => {
                const mk = normId(m.id || m.name);
                const tStr = m.types?.length ? ` (${m.types.slice(0, 3).join('/')})` : '';
                return `<option value="${escHtml(mk)}">${escHtml(m.name)}${escHtml(tStr)}</option>`;
              }).join('') + `</select>`;
            const mSel = mRow.querySelector('#pbl-arch-map');
            mSel.value = cfg.architectMap || '';
            mSel.onchange = () => { cfg.architectMap = mSel.value; save(); render(); };
            archCard.appendChild(mRow);
          }

          // Synergy Reasons & Breakdown
          if (archBp.reasons.length) {
            const rTags = document.createElement('div'); rTags.className = 'ltags';
            rTags.innerHTML = archBp.reasons.map((r) => `<span class="ltag dust">${escHtml(r)}</span>`).join('');
            archCard.appendChild(rTags);
          }

          // Blueprint preview grid
          if (archBp.items.length) {
            const addSec = (title, list, icon) => {
              if (!list.length) return;
              const sEl = document.createElement('div'); sEl.className = 'bsec';
              sEl.innerHTML = `<span>${icon} ${escHtml(title)} (${list.length})</span>`;
              archCard.appendChild(sEl);
              const gr = document.createElement('div'); gr.className = 'bgrid';
              for (const it of list) {
                const tl = document.createElement('div');
                tl.className = 'btile ' + (it.owned !== false ? 'ok' : 'warn');
                const subTag = it.forFusion ? '★Fuse' : (it.reactName ? '⚡' : (it.owned !== false ? '✓' : 'Lock'));
                tl.innerHTML = `<span class="bnm" title="${escHtml(it.name)}">${escHtml(it.name)}</span><span class="bst">${escHtml(subTag)}</span>`;
                gr.appendChild(tl);
              }
              archCard.appendChild(gr);
            };
            addSec('Recommended Moves', archBp.moves, '⚔️');
            addSec('Target Fusions', archBp.fusions, '🧬');
            addSec('Gear & Vitamins', [...archBp.gear, ...archBp.vitamins], '🎒');
          } else {
            const noPool = document.createElement('div'); noPool.className = 'lsub';
            noPool.textContent = 'Play 1 run or click "Scan All Builds" / "Scan Lab" so the Architect learns your unlocked moves & items.';
            archCard.appendChild(noPool);
          }

          // Action buttons: Activate Blueprint, Auto-Tune Bot, Auto-Fallback toggle
          const aBar = document.createElement('div'); aBar.className = 'lbar';
          aBar.innerHTML = `<button type="button" class="lbtn sm ${archArmed ? 'stop' : 'pri'}" id="pbl-arch-act" ${archBp.items.length ? '' : 'disabled'}>${archArmed ? '✖ Clear Blueprint' : '✨ Activate Blueprint'}</button>` +
            `<button type="button" class="lbtn sm act" id="pbl-arch-tune" title="Align Priority Stats, Fusion Urgency & Reaction Draft with this archetype">🎯 Auto-Tune</button>` +
            `<button type="button" class="lbtn sm ${cfg.autoArchitect ? 'pri' : ''}" id="pbl-arch-auto" title="Auto-generate an Architect Blueprint in-run whenever the active Pokémon has no scanned Build Plan">🤖 Auto: ${cfg.autoArchitect ? 'ON' : 'OFF'}</button>`;
          aBar.querySelector('#pbl-arch-act').onclick = () => {
            if (archArmed) {
              cfg.architectBuild = null;
              log('Architect Blueprint cleared — reverted to scanned/in-game Build Plan');
            } else {
              cfg.architectBuild = archBp;
              cfg.usePlan = true;
              log(`Architect Blueprint activated: ${archBp.partner} · ${archBp.archetypeLabel} (${archBp.items.length} picks, Score ${archBp.score})`);
            }
            save();
            try { syncActiveBuildItems(archBp.partner); } catch {}
            render();
          };
          aBar.querySelector('#pbl-arch-tune').onclick = () => {
            applyArchitectTuning(archBp, syncBot);
            render();
          };
          aBar.querySelector('#pbl-arch-auto').onclick = () => {
            cfg.autoArchitect = !cfg.autoArchitect;
            save();
            render();
          };
          archCard.appendChild(aBar);
        }
        wrap.appendChild(archCard);

        pane.appendChild(wrap);

      // ==================== TAB 4: 🧪 LAB (Lab Auto-Upgrader + Scanned Upgrades Inventory + Goal & Run Audit) ====================
      } else if (tab === 'lab') {
        const wrap = document.createElement('div'); wrap.className = 'llist';
        const activeBuild = resolvedBuild.build;
        const buildMissingKeys = new Set((curBlk?.missing || []).map((it) => it.key));

        // 0) Dedicated Lab Auto-Scan bar (matches League / Dust / Builds)
        const labScanBar = document.createElement('div'); labScanBar.className = 'lbar';
        labScanBar.innerHTML = `<button type="button" class="lbtn ${scanning === 'lab' ? 'stop' : ''}" title="Navigates to Lab (if needed), cycles tabs &amp; scrolls to harvest all upgrades and Stardust costs">${scanning === 'lab' ? '⏹ Stop Lab' : '🔍 Scan Lab'}</button>`;
        labScanBar.querySelector('button').onclick = runLabAutoScan;
        wrap.appendChild(labScanBar);

        // 1) Optional Lab Auto-Upgrader Card (+ Live Stardust Wallet)
        const curDust = readCurrentStardust();
        const labCard = document.createElement('div'); labCard.className = 'lcard ' + (cfg.autoLab ? 'tuned' : 'hi');
        const nextBuildItem = curBlk?.labBlockers[0]?.item || curBlk?.missing[0] || null;
        labCard.innerHTML = `<div class="lcard-top"><b>🧪 Lab Auto-Upgrader (Optional)</b><span class="lacts">` +
          `${curDust >= 0 ? `<span class="ltag dust">⭐ ${curDust.toLocaleString()}</span>` : ''}` +
          `<button type="button" class="lbtn sm ${cfg.autoLab ? 'pri' : ''}" id="pbl-lab-tog">${cfg.autoLab ? 'ON ✓' : 'OFF'}</button>` +
          `${isLabScreenOpen() ? '<button type="button" class="lbtn sm act" id="pbl-lab-now" title="Buy the top matching upgrade right now">Buy Next</button>' : ''}</span></div>` +
          `<div class="lrow"><span>Strategy</span><select id="pbl-lab-mode">` +
          `<option value="build_only">Complete Build Only (buy build items)</option>` +
          `<option value="build_roi">Complete Build → then Best ROI</option>` +
          `<option value="roi">Best ROI (Slots > Eco > DPS)</option>` +
          `<option value="cheapest">Cheapest Affordable First</option></select></div>` +
          `<div class="lsub" id="pbl-lab-sub"></div>`;
        labCard.querySelector('#pbl-lab-tog').onclick = () => { cfg.autoLab = !cfg.autoLab; save(); render(); };
        const buyNowBtn = labCard.querySelector('#pbl-lab-now');
        if (buyNowBtn) buyNowBtn.onclick = () => { if (!buyNextLab()) log('Lab: no matching affordable upgrade found'); render(); };
        const lmSel = labCard.querySelector('#pbl-lab-mode'); lmSel.value = cfg.labMode || 'build_roi';
        lmSel.onchange = () => { cfg.labMode = lmSel.value; save(); render(); };
        const labSub = labCard.querySelector('#pbl-lab-sub');
        if (lmSel.value === 'build_only' || lmSel.value === 'build_roi') {
          if (activeBuild && nextBuildItem) {
            const nc = cache.lab?.[nextBuildItem.key]?.cost || nextBuildItem.cost || 0;
            labSub.innerHTML = `Target: <b>${escHtml(resolvedBuild.monName || activeBuild.partner || 'Active')} · ${escHtml(activeBuild.name)}</b> → next: <b>${escHtml(nextBuildItem.name)}</b>${nc ? ` (${nc.toLocaleString()} Dust)` : ''} (${curBlk.missing.length} left)`;
          } else if (activeBuild && curBlk && !curBlk.missing.length) {
            labSub.textContent = lmSel.value === 'build_roi' ? `${resolvedBuild.monName || 'Target'} build complete ✓ — buying Best ROI next.` : `${resolvedBuild.monName || 'Target'} build complete ✓ — holding Stardust.`;
          } else {
            labSub.textContent = 'Scan or select a Pokémon build in the Builds tab to prioritize its Lab items.';
          }
        } else {
          labSub.textContent = lmSel.value === 'cheapest' ? 'Buys the cheapest affordable Lab upgrade first.' : 'Buys highest-ROI Lab upgrades (Slots > Economy > DPS).';
        }
        wrap.appendChild(labCard);

        // 2) Scanned Lab Upgrades Inventory (searchable & filterable, highlighting items needed by active build!)
        const lf = cfg.labFilter || 'all';
        const lFBar = document.createElement('div'); lFBar.className = 'lpills';
        [['all', `All (${allLab.length})`], ['build', `🎯 For Build`], ['avail', 'Unmaxed'], ['maxed', 'Maxed ✓']].forEach(([k, lbl]) => {
          const b = document.createElement('button'); b.type = 'button'; b.className = 'lpill' + (lf === k ? ' on' : '');
          b.textContent = lbl;
          b.onclick = () => { cfg.labFilter = k; save(); render(); };
          lFBar.appendChild(b);
        });
        wrap.appendChild(lFBar);

        const lqInp = document.createElement('input'); lqInp.type = 'text'; lqInp.className = 'lsearch';
        lqInp.placeholder = 'Search Lab upgrades…'; lqInp.value = labQuery;
        wrap.appendChild(lqInp);

        const lList = document.createElement('div'); lList.className = 'bscroll';
        const isForCurBuild = (u) => {
          if (!buildMissingKeys.size) return false;
          const uk = normId(u.id || u.name);
          return uk && [...buildMissingKeys].some((bk) => uk === bk || (uk.length >= 4 && bk.length >= 4 && (uk.includes(bk) || bk.includes(uk))));
        };
        const fillLabList = () => {
          lList.innerHTML = '';
          if (!allLab.length) {
            lList.innerHTML = '<div class="lcard"><div class="lsub">No Lab upgrades scanned yet. Open the <b>Lab</b> in-game or click <b>Scan All Screens</b> above.</div></div>';
            return;
          }
          const rows = allLab
            .filter((u) => {
              if (lf === 'build' && (!isForCurBuild(u) || u.maxed)) return false;
              if (lf === 'avail' && u.maxed) return false;
              if (lf === 'maxed' && !u.maxed) return false;
              if (labQuery && !`${u.name} ${u.desc || ''}`.toLowerCase().includes(labQuery)) return false;
              return true;
            })
            .sort((a, b) => (isForCurBuild(b) - isForCurBuild(a)) || ((a.maxed ? 1 : 0) - (b.maxed ? 1 : 0)) || ((a.cost || 999999) - (b.cost || 999999)));
          if (!rows.length) {
            lList.innerHTML = `<div class="lcard"><div class="lsub">${lf === 'build' ? 'No unmaxed Lab upgrades matched your active build\'s missing items.' : 'No Lab upgrades match this filter.'}</div></div>`;
            return;
          }
          for (const u of rows.slice(0, 60)) {
            const uk = normId(u.id || u.name);
            const forB = isForCurBuild(u) && !u.maxed;
            const usedIn = data.cross?.labUsage?.get(uk) || [];
            const needDust = (!u.maxed && u.cost > 0 && curDust >= 0) ? Math.max(0, u.cost - curDust) : -1;
            const c = document.createElement('div'); c.className = 'lcard' + (forB ? ' hi' : '');
            const lvTxt = u.maxLevel > 0 ? `Lv ${u.level || 0}/${u.maxLevel}` : (u.maxed ? 'MAX' : (u.level > 0 ? `Lv ${u.level}` : 'Lv 0'));
            const tagHtml = u.maxed
              ? '<span class="ltag ok">✓ Maxed</span>'
              : (u.cost
                  ? (needDust === 0 ? `<span class="ltag ok">✓ ${u.cost.toLocaleString()} Dust</span>` : `<span class="ltag dust">${u.cost.toLocaleString()} Dust</span>`)
                  : '<span class="ltag">Available</span>');
            c.innerHTML = `<div class="lcard-top"><b>${escHtml(u.name)}</b><span class="lacts">${forB ? '<span class="ltag warn">🎯 Build</span>' : ''}<span class="ltag">${lvTxt}</span>${tagHtml}</span></div>` +
              `${u.desc ? `<div class="lsub">${escHtml(u.desc.slice(0, 95))}</div>` : ''}`;
            if (usedIn.length || needDust > 0) {
              const bar = document.createElement('div'); bar.className = 'bact-bar'; bar.style.marginTop = '2px';
              for (const ref of usedIn.slice(0, 3)) {
                const bp = document.createElement('button'); bp.type = 'button'; bp.className = 'bact-pill lab';
                bp.textContent = `🔧 ${ref.monName}`;
                bp.title = `Open ${ref.monName}'s build (${ref.planName} · needs ${ref.itemName})`;
                bp.onclick = () => { cfg.leagueTab = 'builds'; cfg.targetBuildMon = ref.monKey; cfg.targetBuildPlan = ref.planId || ''; buildSheetCat = 'missing'; save(); render(); };
                bar.appendChild(bp);
              }
              if (needDust > 0) {
                const fp = document.createElement('button'); fp.type = 'button'; fp.className = 'bact-pill';
                fp.textContent = `⭐ Farm +${needDust.toLocaleString()} Dust`;
                fp.title = 'Switch to Stardust Grind tab to farm the remaining Dust';
                fp.onclick = () => { cfg.leagueTab = 'dust'; save(); render(); };
                bar.appendChild(fp);
              }
              c.appendChild(bar);
            }
            lList.appendChild(c);
          }
        };
        lqInp.oninput = () => { labQuery = (lqInp.value || '').trim().toLowerCase(); fillLabList(); };
        fillLabList();
        wrap.appendChild(lList);

        // 3) In-Run Build Goal & Last Run Audit
        const goalCard = document.createElement('div'); goalCard.className = 'lcard';
        goalCard.innerHTML = `<b>⚙ In-Run Goal Mode</b>` +
          `<div class="lrow"><span>Goal</span><select id="pbl-goal">
            <option value="auto">Auto Build Synergy (Phys/Spec/Lv8)</option>
            <option value="stardust">⭐ Stardust Grind (Achievements + Boss Dust)</option>
            <option value="speedrun">⚡ Speedrun (Time Attack)</option>
            <option value="heal">League: Sustain / Heal Run</option>
            <option value="gold">League: Gold Hoarder (No Spend)</option>
            <option value="fusion">League: Fusion / Lv 8 Push</option>
            <option value="catch">League: Capture & Shiny Hunter</option>
            <option value="clear">League: Boss / Difficulty Clear</option>
            <option value="runs">League: Fast Run Counter</option>
            <option value="off">Off (Manual settings only)</option></select></div>`;
        const gSel = goalCard.querySelector('#pbl-goal'); gSel.value = cfg.goalMode || 'auto';
        gSel.onchange = () => {
          if (gSel.value === 'stardust') startStardustGrind(data, getAchData(data), syncBot);
          else { cfg.goalMode = gSel.value; save(); if (typeof syncBot === 'function') syncBot(); }
          render();
        };
        wrap.appendChild(goalCard);

        let lastB = state.lastBuild;
        if (!lastB) { try { lastB = JSON.parse(localStorage.getItem(BUILD_KEY) || 'null'); } catch {} }
        const auditCard = document.createElement('div'); auditCard.className = 'lcard';
        if (lastB) {
          const spKey = normId(lastB.species || '');
          const spPlan = allBuilds.find((b) => (b.partnerKey || normId(b.partner || '')) === spKey && b.selected) || allBuilds.find((b) => (b.partnerKey || normId(b.partner || '')) === spKey) || null;
          const runMoves = new Set((lastB.moves || []).map((m) => normId(m.name)));
          const planHits = spPlan ? (spPlan.items || []).filter((it) => runMoves.has(it.key)).length : 0;
          auditCard.innerHTML = `<div class="lcard-top"><b>Last Run: ${escHtml(titleCase(lastB.species))}</b><span class="ltag">Lv ${lastB.level} · Stage ${lastB.stage}</span></div>` +
            `<div class="ltags"><span class="ltag ok">${escHtml(titleCase(lastB.dominant))} (${lastB.specMoves} Sp / ${lastB.physMoves} Ph)</span>` +
            `<span class="ltag">Items: ${lastB.itemCount}</span><span class="ltag">Lv8 Ready: ${lastB.fusibleReadyCount}</span>` +
            `${spPlan && spPlan.items.length ? `<span class="ltag dust">Plan Match: ${planHits}/${spPlan.items.length}</span>` : ''}` +
            `${lastB.needSustain ? '<span class="ltag warn">Low Sustain</span>' : ''}</div>` +
            `<div class="lsub">Moves: ${escHtml((lastB.moves || []).map((m) => `${m.name} Lv${m.level}`).join(', ') || 'None')}</div>`;
        } else {
          auditCard.innerHTML = `<b>Last Run Audit</b><div class="lsub">Start a run to inspect live scaling, Lv 8 fusion progress, and plan match rate.</div>`;
        }
        wrap.appendChild(auditCard);

        // 4) Compact Run History & Real Stardust/Hour Telemetry (rolling last 25 runs)
        const hist = loadRunHistory();
        const histCard = document.createElement('div'); histCard.className = 'lcard';
        if (hist.length) {
          const totSec = hist.reduce((s, r) => s + Math.max(1, r.durationSec || 0), 0);
          const totDust = hist.reduce((s, r) => s + Math.max(0, r.dustGain || 0), 0);
          const totUnl = hist.reduce((s, r) => s + (r.unlocks || 0), 0);
          const totSh = hist.reduce((s, r) => s + (r.shinies || 0), 0);
          const totKills = hist.reduce((s, r) => s + (r.kills || 0), 0);
          const dustPerHr = totSec >= 30 ? Math.round((totDust / totSec) * 3600) : 0;
          const avgSec = Math.round(totSec / hist.length);
          const fmtDur = (sec) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`;
          const rowsHtml = hist.slice(0, 12).map((r) => {
            const deltas = [];
            if (r.dustGain > 0) deltas.push(`+${r.dustGain.toLocaleString()}✦`);
            if (r.unlocks > 0) deltas.push(`+${r.unlocks}🔓`);
            if (r.shinies > 0) deltas.push(`+${r.shinies}✨`);
            return `<div class="lcrit-row"><span class="lcrit-num">${fmtDur(r.durationSec || 0)}</span><span><b>${escHtml(titleCase(r.partner || 'Run'))}</b>${r.map ? ` · ${escHtml(r.map)}` : ''} · ${r.kills || 0}k${deltas.length ? ` <span style="color:#a4f0c0">${escHtml(deltas.join(' '))}</span>` : ''}</span></div>`;
          }).join('');
          histCard.innerHTML = `<div class="lcard-top"><b>📈 Run History (${hist.length})</b><span class="lacts">` +
            `<span class="ltag dust">${dustPerHr.toLocaleString()} Dust/hr</span>` +
            `<button type="button" class="lbtn sm" id="pbl-hist-clr" title="Clear run history">Clear</button></span></div>` +
            `<div class="ltags"><span class="ltag">Avg ${fmtDur(avgSec)}</span><span class="ltag dust">+${totDust.toLocaleString()} Dust</span>` +
            `<span class="ltag ok">${totUnl} Unlocks${totSh ? ` · ${totSh}✨` : ''}</span><span class="ltag">${totKills.toLocaleString()} Kills</span></div>` +
            `<div class="lcrit" style="max-height:140px;overflow:auto">${rowsHtml}</div>`;
          histCard.querySelector('#pbl-hist-clr').onclick = () => { saveRunHistory([]); render(); };
        } else {
          histCard.innerHTML = `<b>📈 Run History & Dust/hr</b><div class="lsub">Complete solo runs (≥10s) to track real Stardust/hour, average duration, kills, unlocks, and shinies across your last 25 runs.</div>`;
        }
        wrap.appendChild(histCard);
        pane.appendChild(wrap);
      }

      const scanBtn = L('pbl-scan');
      if (scanBtn) {
        scanBtn.textContent = scanning === 'all' ? `⏹ Stop (${scanStage || 'Scan'})` : '🔍 Scan All Screens';
        scanBtn.className = 'lbtn ' + (scanning === 'all' ? 'stop' : 'pri');
      }
      const wantScanMute = !!scanning && el.style.display !== 'none';
      try { state.setScanMute?.(wantScanMute, wantScanMute ? 0 : 800); } catch {}
      const isMapsTab = tab === 'maps';
      const curDiff = isMapsTab
        ? ((cfg.speedrunDiff && cfg.speedrunDiff !== 'auto') ? cfg.speedrunDiff : 'highest')
        : (cfg.runDifficulty || (cfg.autoDifficulty ? 'highest' : 'current'));
      el.querySelectorAll('#pbl-rdiff .ldiff-btn').forEach((b) => b.classList.toggle('on', b.dataset.d === curDiff));
      const curMapMode = cfg.runMapMode || 'auto';
      const curPickMode = isMapsTab ? (cfg.speedrunPickMode || 'auto') : (cfg.runPickMode || 'auto');
      const curPickName = isMapsTab ? (cfg.speedrunPickMon || '') : (cfg.runPickMon || '');
      const runSecEl = L('pbl-run-sec');
      const curSrGoal = ['any', 'bronze', 'silver', 'gold', 'champion'].includes(cfg.speedrunTargetGrade) ? cfg.speedrunTargetGrade : 'champion';
      const curSrWait = String(cfg.speedrunWaitMode ?? 'auto');
      const curBossMin = Number.isFinite(+cfg.bossAtMin) ? +cfg.bossAtMin : 4;
      // Compute active Auto Boss wait for the next Speedrun map so the "Auto" button & summary show the real seconds!
      let autoSrWaitSec = computeSpeedrunWaitBudget(null, 'normal', curSrGoal).suggestedSec;
      let autoSrMaxSec = computeSpeedrunWaitBudget(null, 'normal', curSrGoal).maxWaitSec;
      if (isMapsTab) {
        const srMapsNow = Object.values(cache.maps || {}).filter((m) => m && m.unlocked);
        const srRegO = ['kanto', 'johto', 'hoenn', 'sinnoh', 'unova', 'kalos', 'alola', 'galar', 'paldea'];
        const srRi = (r) => { const i = srRegO.indexOf(r || ''); return i >= 0 ? i : 99; };
        srMapsNow.sort((a, b) => (srRi(a.region) - srRi(b.region)) || ((a.order ?? 999) - (b.order ?? 999)) || (a.name || '').localeCompare(b.name || ''));
        const srDiffPref = cfg.speedrunDiff || 'auto';
        const srRankGoal = curSrGoal === 'any' ? 5 : (GRADE_RANK[curSrGoal] || 4);
        const pinK = cfg.autoPlan === 'speedrun' && state.autoPlanPinSig?.startsWith('map:') ? state.autoPlanPinSig.slice(4) : '';
        const nextM = (pinK ? srMapsNow.find((m) => m.id === pinK) : null)
          || srMapsNow.find((m) => (GRADE_RANK[gradeOfDiff(m, resolveSpeedrunDiffForMap(m, srDiffPref, curSrGoal))] || 0) < srRankGoal)
          || srMapsNow[0] || null;
        if (nextM) {
          const nDk = resolveSpeedrunDiffForMap(nextM, srDiffPref, curSrGoal) || 'normal';
          const nb = computeSpeedrunWaitBudget(nextM, nDk, curSrGoal);
          const nk = `${nextM.id}|${nDk}`;
          autoSrMaxSec = nb.maxWaitSec;
          autoSrWaitSec = (cfg.speedrunDelays && Object.prototype.hasOwnProperty.call(cfg.speedrunDelays, nk) && Number.isFinite(Number(cfg.speedrunDelays[nk])))
            ? Math.min(360, Math.max(0, Number(cfg.speedrunDelays[nk])))
            : nb.suggestedSec;
        }
      }
      const fmtWaitSec = (s) => (s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : `${s}s`);
      if (runSecEl) {
        const runOpen = cfg.runOptsOpen !== false;
        runSecEl.classList.toggle('closed', !runOpen);
        const hdTitle = runSecEl.querySelector('#pbl-run-hd b');
        if (hdTitle) hdTitle.textContent = isMapsTab ? '⚙ Run · Speedrun' : '⚙ Run';
        const srGoalBarEl = L('pbl-sr-goal-bar');
        if (srGoalBarEl) srGoalBarEl.style.display = isMapsTab ? '' : 'none';
        el.querySelectorAll('#pbl-sr-goal .ldiff-btn').forEach((b) => b.classList.toggle('on', b.dataset.g === curSrGoal));
        const mapBarEl = L('pbl-rmap')?.closest?.('.ldiff-bar');
        if (mapBarEl) mapBarEl.style.display = isMapsTab ? 'none' : '';
        const mapListEl = L('pbl-rmap-list');
        if (mapListEl && isMapsTab) mapListEl.classList.remove('show');
        const bossAutoBtn = L('pbl-rboss-auto');
        const bossRng = L('pbl-rboss-rng');
        const bossVal = L('pbl-rboss-val');
        const isAutoSrWait = curSrWait === 'auto' || !Number.isFinite(Number(curSrWait));
        const activeSrSec = isAutoSrWait ? autoSrWaitSec : Math.max(0, Math.min(300, Number(curSrWait)));
        const waitMin = Math.max(0, Math.min(10, 10 - Math.round(curBossMin)));
        if (bossAutoBtn) {
          bossAutoBtn.style.display = isMapsTab ? '' : 'none';
          bossAutoBtn.classList.toggle('on', isMapsTab && isAutoSrWait);
          bossAutoBtn.title = `Auto math budget (${fmtWaitSec(autoSrWaitSec)} Stage 1, max ${fmtWaitSec(autoSrMaxSec)}) — adjusts up on death and down if too slow`;
        }
        if (bossRng) {
          if (isMapsTab) {
            bossRng.min = '0'; bossRng.max = '300'; bossRng.step = '15';
            bossRng.value = String(Math.round(activeSrSec / 15) * 15);
            bossRng.title = `Speedrun Stage-1 Boss wait (0s–5:00 in 15s steps; Stage 2: 65%, Stage 3: 50%)`;
          } else {
            bossRng.min = '0'; bossRng.max = '10'; bossRng.step = '1';
            bossRng.value = String(waitMin);
            bossRng.title = `Boss summon wait: ${waitMin}m (summons at ${10 - waitMin}:00 left on 10:00 timer)`;
          }
        }
        if (bossVal) {
          bossVal.textContent = isMapsTab ? fmtWaitSec(activeSrSec) : `${waitMin}m`;
        }
        const arrEl = L('pbl-run-arr');
        if (arrEl) arrEl.textContent = runOpen ? '▾' : '▸';
        const sumEl = L('pbl-run-sum');
        if (sumEl) {
          const dLbl = { highest: 'Auto', normal: 'Normal', hard: 'Hard', nightmare: 'Nightmare', current: 'Keep' }[curDiff] || 'Auto';
          const gLbl = { any: 'Any', bronze: 'Bronze', silver: 'Silver', gold: 'Gold', champion: 'Champ' }[curSrGoal] || 'Champ';
          const mLbl = curMapMode === 'specific' && cfg.runMapName ? cfg.runMapName : ({ auto: 'Auto', random: 'Random', cycle: 'Cycle', specific: 'Pick', keep: 'Keep' }[curMapMode] || 'Auto');
          const pLbl = curPickMode === 'specific' && curPickName ? curPickName : ({ auto: 'Auto', random: 'Random', cycle: 'Cycle', specific: 'Pick', keep: 'Keep' }[curPickMode] || 'Auto');
          const bLbl = isMapsTab
            ? (isAutoSrWait ? `Auto ${fmtWaitSec(autoSrWaitSec)}` : fmtWaitSec(activeSrSec))
            : `${waitMin}m`;
          const limInfo = state.checkAutoRunLimit?.() || { mode: 'inf', label: '∞', progress: '' };
          const limSum = limInfo.mode !== 'inf' ? ` · ${cfg.autoPlan && limInfo.progress ? limInfo.progress : limInfo.label}` : ' · ∞';
          sumEl.textContent = (isMapsTab ? `${dLbl} · ${gLbl} · ${pLbl} · ${bLbl}` : `${dLbl} · ${mLbl} · ${pLbl} · ${bLbl}`) + limSum;
        }
        // Render Auto-Run Limit segmented bar & picker drawer
        const curLimMode = cfg.autoLimitMode || 'inf';
        const limInfoNow = state.checkAutoRunLimit?.() || { mode: curLimMode, label: '∞', progress: '' };
        el.querySelectorAll('#pbl-rlimit .ldiff-btn').forEach((b) => {
          const lm = b.dataset.l;
          const active = lm === curLimMode;
          b.classList.toggle('on', active);
          if (lm === 'runs') b.textContent = active ? `${Math.max(1, Math.floor(cfg.autoLimitRuns || 10))}r` : 'Runs';
          else if (lm === 'time') b.textContent = active ? limInfoNow.label : 'Time';
          else if (lm === 'wins') b.textContent = active ? `${Math.max(1, Math.floor(cfg.autoLimitWins || 5))}W` : 'Wins';
          else if (lm === 'losses') b.textContent = active ? `${Math.max(1, Math.floor(cfg.autoLimitLosses || 3))}L` : 'Loss';
        });
        const limPickEl = L('pbl-rlimit-list');
        if (limPickEl) {
          const showLim = curLimMode !== 'inf' && limitPickOpen;
          limPickEl.classList.toggle('show', showLim);
          if (showLim) {
            const inpCss = 'width:54px;background:#1a2030;color:#eef3ff;border:1px solid #3c4663;border-radius:4px;padding:2px 5px;font-size:11px;text-align:center';
            if (curLimMode === 'runs' || curLimMode === 'wins' || curLimMode === 'losses') {
              const cfgKey = curLimMode === 'runs' ? 'autoLimitRuns' : (curLimMode === 'wins' ? 'autoLimitWins' : 'autoLimitLosses');
              const presets = curLimMode === 'runs' ? [1, 3, 5, 10, 20, 50, 100] : (curLimMode === 'wins' ? [1, 3, 5, 10, 25] : [2, 3, 5, 10]);
              const maxV = curLimMode === 'losses' ? 50 : 999;
              const unit = curLimMode === 'runs' ? 'runs' : (curLimMode === 'wins' ? 'wins' : 'losses');
              const curV = Math.max(1, Math.min(maxV, Math.floor(Number(cfg[cfgKey]) || presets[1])));
              limPickEl.innerHTML = presets.map((n) => `<button type="button" class="lpill${n === curV ? ' on' : ''}" data-lv="${n}">${n}</button>`).join('') +
                `<label style="display:inline-flex;align-items:center;gap:4px;margin-left:auto;font-size:10.5px;color:#9eb0d8">` +
                `<input type="number" id="pbl-lim-num" min="1" max="${maxV}" step="1" value="${curV}" style="${inpCss}"><span>${unit}</span></label>`;
              limPickEl.querySelectorAll('.lpill').forEach((pb) => {
                pb.onclick = () => {
                  cfg[cfgKey] = Math.max(1, Math.min(maxV, parseInt(pb.dataset.lv, 10) || 1));
                  limitPickOpen = false;
                  save(); render();
                  log(`Auto-Run limit: ${cfg[cfgKey]} ${unit}`);
                };
              });
              const numInp = limPickEl.querySelector('#pbl-lim-num');
              if (numInp) numInp.onchange = () => {
                const v = Math.max(1, Math.min(maxV, Math.floor(Number(numInp.value) || 1)));
                cfg[cfgKey] = v;
                save(); render();
                log(`Auto-Run limit: ${v} ${unit}`);
              };
            } else if (curLimMode === 'time') {
              const curH = Math.max(0, Math.min(24, Math.floor(Number(cfg.autoLimitHours) || 0)));
              const curM = Math.max(0, Math.min(59, Math.floor(Number(cfg.autoLimitMins) || 0)));
              const curTot = curH * 60 + curM;
              const tPresets = [[0, 15, '15m'], [0, 30, '30m'], [1, 0, '1h'], [2, 0, '2h'], [4, 0, '4h'], [8, 0, '8h']];
              const hOpts = Array.from({ length: 25 }, (_, i) => `<option value="${i}"${i === curH ? ' selected' : ''}>${i}h</option>`).join('');
              const mOpts = Array.from({ length: 60 }, (_, i) => `<option value="${i}"${i === curM ? ' selected' : ''}>${String(i).padStart(2, '0')}m</option>`).join('');
              limPickEl.innerHTML = tPresets.map(([h, m, lbl]) => `<button type="button" class="lpill${h * 60 + m === curTot ? ' on' : ''}" data-lh="${h}" data-lm="${m}">${lbl}</button>`).join('') +
                `<span style="display:inline-flex;align-items:center;gap:4px;margin-left:auto">` +
                `<select id="pbl-lim-h" style="${inpCss};width:52px">${hOpts}</select>` +
                `<select id="pbl-lim-m" style="${inpCss};width:56px">${mOpts}</select></span>`;
              limPickEl.querySelectorAll('.lpill').forEach((pb) => {
                pb.onclick = () => {
                  cfg.autoLimitHours = parseInt(pb.dataset.lh, 10) || 0;
                  cfg.autoLimitMins = parseInt(pb.dataset.lm, 10) || 0;
                  limitPickOpen = false;
                  save(); render();
                  log(`Auto-Run time limit: ${state.checkAutoRunLimit?.().label || ''}`);
                };
              });
              const hSel = limPickEl.querySelector('#pbl-lim-h');
              const mSel = limPickEl.querySelector('#pbl-lim-m');
              const onTimeChange = () => {
                let h = Math.max(0, Math.min(24, parseInt(hSel?.value, 10) || 0));
                let m = Math.max(0, Math.min(59, parseInt(mSel?.value, 10) || 0));
                if (h === 0 && m === 0) m = 1;
                cfg.autoLimitHours = h; cfg.autoLimitMins = m;
                save(); render();
                log(`Auto-Run time limit: ${state.checkAutoRunLimit?.().label || ''}`);
              };
              if (hSel) hSel.onchange = onTimeChange;
              if (mSel) mSel.onchange = onTimeChange;
            }
          }
        }
      }
      el.querySelectorAll('#pbl-sr-goal .ldiff-btn').forEach((b) => {
      b.onclick = () => {
        cfg.speedrunTargetGrade = b.dataset.g || 'champion';
        save();
        if (cfg.autoPlan === 'speedrun') recomputeAutoPlan();
        else render();
        log(`Speedrun target: ${b.textContent}`);
      };
    });
    const bossAutoEl = L('pbl-rboss-auto');
    if (bossAutoEl) {
      bossAutoEl.onclick = () => {
        cfg.speedrunWaitMode = 'auto';
        save();
        if (typeof syncBot === 'function') syncBot();
        render();
        log('Speedrun Boss wait: Auto');
      };
    }
    const bossRngEl = L('pbl-rboss-rng');
    if (bossRngEl) {
      const applyBossRange = (commit) => {
        const v = Number(bossRngEl.value);
        if (!Number.isFinite(v)) return;
        const valEl = L('pbl-rboss-val');
        if (cfg.leagueTab === 'maps') {
          cfg.speedrunWaitMode = String(Math.max(0, Math.min(300, Math.round(v))));
          if (valEl) valEl.textContent = v >= 60 ? `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}` : `${v}s`;
          if (commit) { save(); if (typeof syncBot === 'function') syncBot(); render(); log(`Speedrun Boss wait: ${valEl?.textContent || `${v}s`}`); }
          return;
        }
        const waitM = Math.max(0, Math.min(10, Math.round(v)));
        cfg.bossAtMin = 10 - waitM;
        if (valEl) valEl.textContent = `${waitM}m`;
        if (commit) { save(); if (typeof syncBot === 'function') syncBot(); render(); log(`Boss summon wait: ${waitM}m`); }
      };
      bossRngEl.oninput = () => applyBossRange(false);
      bossRngEl.onchange = () => applyBossRange(true);
    }
    el.querySelectorAll('#pbl-rmap .ldiff-btn').forEach((b) => {
        b.classList.toggle('on', b.dataset.m === curMapMode);
        if (b.dataset.m === 'specific') {
          const picked = curMapMode === 'specific' && cfg.runMapName ? cfg.runMapName : '';
          b.textContent = picked ? (picked.length > 9 ? picked.slice(0, 8) + '…' : picked) : 'Pick';
          b.title = picked ? `Picked: ${picked} — click to change map` : 'Pick a specific map (and tailor League/Dust recommendations to it)';
        }
      });
      const mapPickEl = L('pbl-rmap-list');
      if (mapPickEl) {
        const showPick = !isMapsTab && curMapMode === 'specific' && mapPickOpen;
        mapPickEl.classList.toggle('show', showPick);
        if (showPick) {
          const maps = data.knownMaps || [];
          if (!maps.length) {
            mapPickEl.innerHTML = `<span class="lsub">Scan League or open Classic to discover maps automatically.</span>`;
          } else {
            const curMapK = normId(cfg.runMapName || '');
            mapPickEl.innerHTML = maps.map((m) => `<button type="button" class="lpill${normId(m) === curMapK ? ' on' : ''}" data-mname="${escHtml(m)}">🗺 ${escHtml(m)}</button>`).join('');
            mapPickEl.querySelectorAll('.lpill').forEach((mb) => {
              mb.onclick = () => {
                cfg.runMapName = mb.dataset.mname || '';
                state.autoPickedMap = null;
                state.autoPickedMapMissing = '';
                state.mapProbeTried = null;
                mapPickOpen = false;             // Collapse map list immediately after picking
                state.autoPickedMap = null;
                save();
                if (cfg.autoPlan) recomputeAutoPlan();
                else render();
                log(`Auto-Run map: ${cfg.runMapName}`);
              };
            });
          }
        }
      }
      el.querySelectorAll('#pbl-rpick .ldiff-btn').forEach((b) => {
        b.classList.toggle('on', b.dataset.p === curPickMode);
        if (b.dataset.p === 'specific') {
          const picked = curPickMode === 'specific' && curPickName ? curPickName : '';
          b.textContent = picked ? (picked.length > 9 ? picked.slice(0, 8) + '…' : picked) : 'Pick';
          b.title = picked ? `Picked: ${picked} — click to change Pokémon` : (isMapsTab ? 'Pick any unlocked Pokémon for Speedrun' : 'Pick a specific Pokémon from the suggested equal challenge Pokémon');
        }
      });
      const pickMonEl = L('pbl-rpick-list');
      if (pickMonEl) {
        const showPickMon = curPickMode === 'specific' && pickMonOpen;
        pickMonEl.classList.toggle('show', showPickMon);
        if (showPickMon) {
          // Gather the equal suggested challenge Pokémon for the active plan / tab first
          let eqPool = [];
          if (state.autoPlanTarget?.equalPartners?.length) eqPool = state.autoPlanTarget.equalPartners;
          else if (cfg.leagueTarget?.equalPartners?.length) eqPool = cfg.leagueTarget.equalPartners;
          else if (tab === 'dust' && achData?.choices?.[0]?.equalMons?.length) eqPool = achData.choices[0].equalMons;
          else {
            const rmNow = buildRoadmap(cfg.leagueGoal, data);
            if (rmNow.next?.equalMons?.length) eqPool = rmNow.next.equalMons;
            else if (data.mergedRecommendations?.[0]?.equalMons?.length) eqPool = data.mergedRecommendations[0].equalMons;
          }
          const allOwnedNames = (data.owned || []).map((m) => m.name).filter(Boolean).sort((a, b) => a.localeCompare(b));
          const displayPool = isMapsTab ? allOwnedNames : (eqPool.length > 1 ? eqPool : (allOwnedNames.length ? allOwnedNames : eqPool));
          if (!displayPool.length) {
            pickMonEl.innerHTML = `<span class="lsub">Scan League to discover unlocked Pokémon.</span>`;
          } else {
            const curPickK = normId(curPickName);
            const hdrTxt = isMapsTab
              ? `<span class="lsub" style="width:100%">Pick any unlocked Pokémon for Speedrun (${displayPool.length}):</span>`
              : (eqPool.length > 1
                ? `<span class="lsub" style="width:100%">Equal for current challenge (${eqPool.length}):</span>`
                : `<span class="lsub" style="width:100%">Current challenge has 1 top pick — choose preferred Pokémon when multiple qualify:</span>`);
            pickMonEl.innerHTML = hdrTxt + displayPool.map((nm) => `<button type="button" class="lpill${normId(nm) === curPickK ? ' on' : ''}" data-pname="${escHtml(nm)}">${escHtml(nm)}</button>`).join('');
            pickMonEl.querySelectorAll('.lpill').forEach((pb) => {
              pb.onclick = () => {
                const chosenNm = pb.dataset.pname || '';
                if (isMapsTab) cfg.speedrunPickMon = chosenNm;
                else cfg.runPickMon = chosenNm;
                pickMonOpen = false;             // Collapse Pokémon list immediately after picking
                state.autoPickedStarter = null;
                save();
                if (typeof syncBot === 'function') syncBot();
                if (cfg.autoPlan) recomputeAutoPlan();
                else render();
                log(`${isMapsTab ? 'Speedrun' : 'Auto-Run'} pick: ${chosenNm}`);
              };
            });
          }
        }
      }
      const clrBtn = L('pbl-clear');
      if (clrBtn) {
        const armed = Date.now() < clearArmUntil;
        clrBtn.textContent = armed ? 'Clear?' : '↺';
        clrBtn.className = 'lbtn sm' + (armed ? ' stop' : '');
      }
      const achTotalCnt = Object.keys(cache.achs || {}).length;
      const mapTotalCnt = Object.keys(cache.maps || {}).length;
      const liveDust = state.run ? (state.lastKnownStardust?.amount ?? -1) : readCurrentStardust();
      const dustTag = liveDust >= 0 ? ` · ✨ ${liveDust.toLocaleString()} Dust` : '';
      L('pbl-note').textContent = scanning === 'all'
        ? `Scanning all screens: ${scanStage}${liveScanInfo ? ` (${liveScanInfo.done}/${liveScanInfo.total}${liveScanInfo.lastName ? ` · ${liveScanInfo.lastName}` : ''})` : ''}…`
        : scanning === 'league'
          ? `Scanning League${liveScanInfo ? ` ${liveScanInfo.done}/${liveScanInfo.total}${liveScanInfo.lastName ? ` · ${liveScanInfo.lastName}` : ''}` : ''}…`
          : scanning === 'maps'
            ? `Auto-scanning Maps & Grades${scanStage ? `: ${scanStage}` : ''}…`
            : scanning === 'ach'
              ? 'Auto-scanning Achievements & Tasks…'
              : scanning === 'claim'
                ? 'Auto-claiming Achievements & Tasks…'
                : scanning === 'builds'
                  ? `Auto-scanning Builds${scanStage ? `: ${scanStage}` : ''}…`
                  : scanning === 'lab'
                    ? 'Auto-scanning Lab upgrades…'
                    : scanning === 'wanted'
                      ? `Marking ${scanStage}…`
                      : scanning === 'build_upgrade' || scanning === 'lab_upgrade'
                        ? `${scanStage || 'Upgrading Build & Lab'}…`
                        : `Loaded: ${data.allMons.length} Mons · ${mapTotalCnt} Maps · ${achTotalCnt} Ach · ${allBuilds.length} Plans · ${allLab.length} Lab${dustTag}`;
    };

    // Live zero-click sync from PokéBonk's native run.meta.profile (exact Stardust, map Time Attack times/medals, unlocked biomes & counters)
    state.syncFromProfile = (prof) => {
      if (!prof || typeof prof !== 'object') return false;
      let changed = false;
      if (Number.isFinite(prof.stardust) && prof.stardust >= 0) {
        const amt = Math.floor(prof.stardust);
        if (state.lastKnownStardust?.amount !== amt) {
          state.lastKnownStardust = { amount: amt, at: Date.now(), source: 'profile' };
          changed = true;
        }
      }
      if (prof.counters && typeof prof.counters === 'object') {
        state.liveProfileCounters = prof.counters;
      }
      // Sync Time Attack times & medals into cache.maps (matches existing map entries by biome/map id or key)
      if ((prof.times && typeof prof.times === 'object') || (prof.medals && typeof prof.medals === 'object')) {
        cache.maps = cache.maps || {};
        const normG = (g) => {
          const s = String(g || '').toLowerCase();
          if (/champ|campe|冠军|plat/.test(s)) return 'champion';
          if (/gold|oro|金/.test(s)) return 'gold';
          if (/silv|plata|银/.test(s)) return 'silver';
          if (/bronz|bronce|铜/.test(s)) return 'bronze';
          return '';
        };
        const gradeRankP = { '': 0, bronze: 1, silver: 2, gold: 3, champion: 4 };
        const diffKeys = ['normal', 'hard', 'nightmare'];
        const applyMapRec = (rawId, diffKey, secVal, medalVal) => {
          const mk = normId(rawId);
          if (!mk) return;
          const existingKey = Object.keys(cache.maps).find((k) => {
            const nk = normId(k);
            return nk === mk || nk.includes(mk) || mk.includes(nk);
          });
          if (!existingKey) return;
          const rec = cache.maps[existingKey];
          rec.diffs = rec.diffs || {};
          const d = rec.diffs[diffKey] || (rec.diffs[diffKey] = { unlocked: true, grade: '', bestSec: 0 });
          d.unlocked = true;
          const ng = normG(medalVal);
          if (ng && (gradeRankP[ng] || 0) > (gradeRankP[d.grade || ''] || 0)) { d.grade = ng; changed = true; }
          if (Number.isFinite(secVal) && secVal > 0 && (!d.bestSec || secVal < d.bestSec)) { d.bestSec = Math.round(secVal * 10) / 10; changed = true; }
        };
        const scanObj = (obj, isMedal) => {
          if (!obj || typeof obj !== 'object') return;
          for (const [k, v] of Object.entries(obj)) {
            if (v && typeof v === 'object') {
              for (const dk of diffKeys) {
                if (v[dk] != null) applyMapRec(k, dk, isMedal ? 0 : Number(v[dk]), isMedal ? v[dk] : '');
              }
            } else {
              const m = /^(.+?)[_:\-/](normal|hard|nightmare)$/i.exec(k);
              if (m) applyMapRec(m[1], m[2].toLowerCase(), isMedal ? 0 : Number(v), isMedal ? v : '');
            }
          }
        };
        scanObj(prof.times, false);
        scanObj(prof.medals, true);
      }
      if (changed) {
        try { savePlannerCache(cache); } catch {}
      }
      return changed;
    };

    // Instant auto-scan whenever Achievements or Lab opens (debounced MutationObserver, menu-only; League & Builds are manual-scan only to prevent false positives)
    let mutTimer = null, lastAchToast = 0;
    const obs = new MutationObserver(() => {
      if (scanning || el.style.display === 'none') return;
      if (mutTimer) return;
      mutTimer = setTimeout(() => {
        mutTimer = null;
        if (scanning || el.style.display === 'none') return;
        try {
          const ah = harvestAchDOM(cache);
          const uh = harvestLabDOM(cache);
          if (ah || uh) {
            saveLeagueCache(cache);
            render();
            const tNow = performance.now();
            if (tNow - lastAchToast > 3000) {
              lastAchToast = tNow;
              if (ah) log(`Auto-scanned ${ah} achievement(s)`);
              else if (uh) log(`Auto-scanned ${uh} Lab upgrade(s)`);
            }
          }
        } catch {}
      }, 320);
    });
    try { obs.observe(document.body, { childList: true, subtree: true }); state.leagueObs = obs; } catch {}

    // Tab & button handlers
    L('pbl-tog').onclick = () => { cfg.leagueOpen = !cfg.leagueOpen; save(); render(); };
    L('pbl-hd-stop').onclick = (ev) => { ev.stopPropagation(); stopAutoPlan(); };
    el.querySelectorAll('.ltab').forEach((b) => { b.onclick = () => { cfg.leagueTab = b.dataset.tab; save(); render(); }; });
    L('pbl-scan').onclick = () => runScanAllScreens();
    L('pbl-run-hd').onclick = () => { cfg.runOptsOpen = !(cfg.runOptsOpen !== false); save(); render(); };
    el.querySelectorAll('#pbl-rdiff .ldiff-btn').forEach((b) => {
      b.onclick = () => {
        if (cfg.leagueTab === 'maps') {
          cfg.speedrunDiff = b.dataset.d === 'highest' ? 'auto' : b.dataset.d;
          save();
          if (cfg.autoPlan === 'speedrun') recomputeAutoPlan();
          else render();
          log(`Speedrun difficulty: ${b.textContent}`);
          return;
        }
        cfg.runDifficulty = b.dataset.d;
        cfg.autoDifficulty = b.dataset.d === 'highest';
        save();
        if (typeof syncBot === 'function') syncBot();
        render();
        log(`Auto-Run difficulty: ${b.textContent}`);
      };
    });
    el.querySelectorAll('#pbl-sr-goal .ldiff-btn').forEach((b) => {
      b.onclick = () => {
        cfg.speedrunTargetGrade = b.dataset.g || 'champion';
        save();
        if (cfg.autoPlan === 'speedrun') recomputeAutoPlan();
        else render();
        log(`Speedrun target: ${b.textContent}`);
      };
    });
    const bossAutoEl = L('pbl-rboss-auto');
    if (bossAutoEl) {
      bossAutoEl.onclick = () => {
        cfg.speedrunWaitMode = 'auto';
        save();
        if (typeof syncBot === 'function') syncBot();
        render();
        log('Speedrun Boss wait: Auto');
      };
    }
    const bossRngEl = L('pbl-rboss-rng');
    if (bossRngEl) {
      const applyBossRange = (commit) => {
        const v = Number(bossRngEl.value);
        if (!Number.isFinite(v)) return;
        const valEl = L('pbl-rboss-val');
        if (cfg.leagueTab === 'maps') {
          cfg.speedrunWaitMode = String(Math.max(0, Math.min(300, Math.round(v))));
          if (valEl) valEl.textContent = v >= 60 ? `${Math.floor(v / 60)}:${String(v % 60).padStart(2, '0')}` : `${v}s`;
          if (commit) { save(); if (typeof syncBot === 'function') syncBot(); render(); log(`Speedrun Boss wait: ${valEl?.textContent || `${v}s`}`); }
          return;
        }
        const waitM = Math.max(0, Math.min(10, Math.round(v)));
        cfg.bossAtMin = 10 - waitM;
        if (valEl) valEl.textContent = `${waitM}m`;
        if (commit) { save(); if (typeof syncBot === 'function') syncBot(); render(); log(`Boss summon wait: ${waitM}m`); }
      };
      bossRngEl.oninput = () => applyBossRange(false);
      bossRngEl.onchange = () => applyBossRange(true);
    }
    el.querySelectorAll('#pbl-rlimit .ldiff-btn').forEach((b) => {
      b.onclick = () => {
        const nextLim = b.dataset.l || 'inf';
        const wasSame = (cfg.autoLimitMode || 'inf') === nextLim;
        cfg.autoLimitMode = nextLim;
        limitPickOpen = nextLim === 'inf' ? false : (wasSame ? !limitPickOpen : true);
        if (nextLim !== 'inf') { mapPickOpen = false; pickMonOpen = false; }
        save();
        render();
        log(`Auto-Run limit: ${nextLim === 'inf' ? '∞ (until challenge/queue done)' : (state.checkAutoRunLimit?.().label || nextLim)}`);
      };
    });
    el.querySelectorAll('#pbl-rmap .ldiff-btn').forEach((b) => {
      b.onclick = () => {
        const nextMode = b.dataset.m;
        const wasSpecific = cfg.runMapMode === 'specific';
        cfg.runMapMode = nextMode;
        state.autoPickedMap = null;
        state.autoPickedMapMissing = '';
        state.mapProbeTried = null;
        state.autoPickedMap = null;
        if (nextMode === 'specific') {
          mapPickOpen = wasSpecific ? !mapPickOpen : true; // Open list on Pick; clicking Pick again toggles it
          if (!cfg.runMapName) {
            const km = getLeagueData().knownMaps || [];
            if (km.length) cfg.runMapName = km[0];
          }
        } else {
          mapPickOpen = false;
        }
        save();
        if (typeof syncBot === 'function') syncBot();
        if (cfg.autoPlan) recomputeAutoPlan();
        else render();
        log(`Auto-Run map mode: ${nextMode}${nextMode === 'specific' && cfg.runMapName ? ` (${cfg.runMapName})` : ''}`);
      };
    });
    el.querySelectorAll('#pbl-rpick .ldiff-btn').forEach((b) => {
      b.onclick = () => {
        const nextMode = b.dataset.p;
        if (cfg.leagueTab === 'maps') {
          const wasSpec = cfg.speedrunPickMode === 'specific';
          cfg.speedrunPickMode = nextMode;
          state.autoPickedStarter = null;
          if (nextMode === 'specific') {
            pickMonOpen = wasSpec ? !pickMonOpen : true;
            if (!cfg.speedrunPickMon) {
              const ldNow = getLeagueData();
              const top1 = rankSpeedrunMons(null, ldNow)[0]?.name || ldNow.owned?.[0]?.name || '';
              if (top1) cfg.speedrunPickMon = top1;
            }
          } else {
            pickMonOpen = false;
          }
          save();
          if (cfg.autoPlan === 'speedrun') recomputeAutoPlan();
          else render();
          log(`Speedrun pick mode: ${nextMode}${nextMode === 'specific' && cfg.speedrunPickMon ? ` (${cfg.speedrunPickMon})` : ''}`);
          return;
        }
        const wasSpecific = cfg.runPickMode === 'specific';
        cfg.runPickMode = nextMode;
        state.autoPickedStarter = null;
        if (nextMode === 'specific') {
          pickMonOpen = wasSpecific ? !pickMonOpen : true; // Open list on Pick; clicking Pick again toggles it
          if (!cfg.runPickMon) {
            const ldNow = getLeagueData();
            const rmNow = buildRoadmap(cfg.leagueGoal, ldNow);
            const firstEq = rmNow.next?.equalMons?.[0] || ldNow.owned?.[0]?.name || '';
            if (firstEq) cfg.runPickMon = firstEq;
          }
        } else {
          pickMonOpen = false;
        }
        save();
        if (typeof syncBot === 'function') syncBot();
        if (cfg.autoPlan) recomputeAutoPlan();
        else render();
        log(`Auto-Run pick mode: ${nextMode}${nextMode === 'specific' && cfg.runPickMon ? ` (${cfg.runPickMon})` : ''}`);
      };
    });
    L('pbl-clear').onclick = () => {
      if (Date.now() > clearArmUntil) {
        clearArmUntil = Date.now() + 3000;
        render();
        setTimeout(() => { if (Date.now() >= clearArmUntil) render(); }, 3100);
        return;
      }
      clearArmUntil = 0;
      try { localStorage.removeItem(LEAGUE_KEY); } catch {}
      cache = loadLeagueCache();
      harvestSaveAndBundle(cache);
      harvestAchSaveAndBundle(cache);
      harvestAchDOM(cache);
      harvestLabDOM(cache);
      saveLeagueCache(cache);
      render();
      log('Planner cache cleared');
    };

    // Header dragging (independent of #pb-bot)
    const lhd = el.querySelector('.lhd');
    lhd.addEventListener('pointerdown', (e) => {
      if ((e.pointerType === 'mouse' && e.button !== 0) || e.target.closest?.('button')) return;
      const r = el.getBoundingClientRect(), ox = e.clientX - r.left, oy = e.clientY - r.top;
      const pid = e.pointerId;
      let moved = false, done = false;
      try { lhd.setPointerCapture(pid); } catch {}
      const end = (ev) => {
        if (done || (ev && ev.pointerId != null && ev.pointerId !== pid)) return;
        done = true;
        removeEventListener('pointermove', mv); removeEventListener('pointerup', end);
        removeEventListener('pointercancel', end); removeEventListener('blur', end);
        try { lhd.releasePointerCapture(pid); } catch {}
        if (!moved) { cfg.leagueOpen = !cfg.leagueOpen; render(); try { requestAnimationFrame(() => placeLeague(false)); } catch { placeLeague(false); } }
        else placeLeague(true);
        save();
      };
      const mv = (ev) => {
        if (ev.pointerId != null && ev.pointerId !== pid) return;
        if (ev.pointerType === 'mouse' && !(ev.buttons & 1)) return end();
        if (Math.hypot(ev.clientX - ox - r.left, ev.clientY - oy - r.top) > 4) moved = true;
        cfg.leagueX = ev.clientX - ox;
        cfg.leagueY = ev.clientY - oy;
        placeLeague(true);
      };
      addEventListener('pointermove', mv); addEventListener('pointerup', end);
      addEventListener('pointercancel', end); addEventListener('blur', end);
      e.preventDefault();
    });
    // Safety net: ensure audio unmutes promptly if a scan ends or the planner hides during a run
    every(() => {
      const wantScanMute = !!scanning && el.style.display !== 'none';
      try { state.setScanMute?.(wantScanMute, wantScanMute ? 0 : 800); } catch {}
    }, 350);

    for (const ev of ['mousedown', 'mouseup', 'click', 'keydown', 'pointerdown', 'wheel']) el.addEventListener(ev, (e) => e.stopPropagation());
    placeLeague();
    if (state.wasHotReload) {
      if (cfg.autoPlan && !state.autoPlanTarget) recomputeAutoPlan();
      log(`♻ Hot-reloaded — preserved live map & run progress${cfg.autoPlan ? ` (resumed Auto-Run: ${cfg.autoPlan})` : ''}`);
    }
    render();
    return {
      toggleOpen: () => {
        cfg.leagueOpen = !cfg.leagueOpen;
        save();
        render();
      },
      setVisible: (vis) => {
        const want = vis ? '' : 'none';
        if (el.style.display !== want) {
          el.style.display = want;
          if (!vis) {
            // Entering a run: snapshot current progress for post-run delta summary, run history & stuck-target detection
            syncActiveBuildItems(state.runStarterSpecies || state.run?.player?.species || '', true);
            preRunSnap = takeProgressSnapshot(cache);
            preRunTargetSig = cfg.autoPlan && state.autoPlanTarget
              ? `${cfg.autoPlan}::${state.autoPlanTarget.partner || ''}::${state.autoPlanTarget.title || ''}`
              : '';
            preRunMeta = {
              ts: Date.now(),
              partner: state.run?.player?.species || state.autoPlanTarget?.partner || cfg.leagueTarget?.partner || '',
              map: state.actualRunMap || (cfg.runMapMode === 'specific' ? cfg.runMapName : '') || state.autoPlanTarget?.map || cfg.leagueTarget?.map || '',
              diff: state.actualRunDiff || state.autoPlanTarget?.diff || cfg.leagueTarget?.diff || '',
              mode: cfg.autoPlan || cfg.goalMode || 'manual',
              title: state.autoPlanTarget?.title || cfg.leagueTarget?.name || '',
            };
            state.lastRunStats = null;
          } else {
            harvestSaveAndBundle(cache);
            harvestAchSaveAndBundle(cache);
            syncBuildsWithProgress(cache);
            saveLeagueCache(cache);
            // Compute compact Last-Run Progress Summary + optional Stuck-Target Auto-Rotation
            if (preRunSnap) {
              const post = takeProgressSnapshot(cache);
              const newUnlocks = [...post.unlockedSet].filter((k) => !preRunSnap.unlockedSet.has(k));
              const newShinies = Math.max(0, post.shinies - preRunSnap.shinies);
              const dustDiff = (preRunSnap.dust >= 0 && post.dust >= 0) ? (post.dust - preRunSnap.dust) : 0;
              let monProgCnt = 0;
              for (const [k, v] of Object.entries(post.monProg)) { if (v > (preRunSnap.monProg[k] || 0)) monProgCnt++; }
              let achProgCnt = 0;
              for (const [k, v] of Object.entries(post.achProg)) { if (v > (preRunSnap.achProg[k] || 0)) achProgCnt++; }
              const buildSolved = Math.max(0, preRunSnap.buildMissing - post.buildMissing);
              const parts = [];
              if (newUnlocks.length) {
                const nms = newUnlocks.slice(0, 2).map((k) => cache.mons?.[k]?.name || titleCase(k)).join(', ');
                parts.push(`+${newUnlocks.length} Unlock (${nms}${newUnlocks.length > 2 ? '…' : ''})`);
              }
              if (newShinies > 0) parts.push(`+${newShinies} Shiny ✨`);
              if (dustDiff > 0) parts.push(`+${dustDiff.toLocaleString()} Dust`);
              if (monProgCnt > 0) parts.push(`${monProgCnt} League prog.`);
              if (achProgCnt > 0) parts.push(`${achProgCnt} Ach. prog.`);
              if (buildSolved > 0) parts.push(`+${buildSolved} Build item`);
              const madeProgress = parts.length > 0;
              state.lastRunSummary = { text: madeProgress ? parts.join(' · ') : 'No tracked unlock/dust delta detected', madeProgress, ts: Date.now() };
              if (madeProgress) log(`Last run: ${state.lastRunSummary.text}`);
              // Record completed run (>= 10s) into rolling 25-run telemetry history
              const wallSec = preRunMeta ? Math.round((Date.now() - preRunMeta.ts) / 1000) : 0;
              const durSec = Math.max(state.lastRunStats?.time || 0, wallSec);
              if (preRunMeta && durSec >= 10) {
                const histList = loadRunHistory();
                histList.unshift({
                  ts: Date.now(),
                  partner: state.lastRunStats?.species || preRunMeta.partner || state.lastBuild?.species || '',
                  map: preRunMeta.map || '',
                  diff: preRunMeta.diff || '',
                  mode: preRunMeta.mode || 'manual',
                  title: preRunMeta.title || '',
                  durationSec: durSec,
                  stage: state.lastRunStats?.stage || state.lastBuild?.stage || 1,
                  kills: state.lastRunStats?.kills || 0,
                  outcome: state.lastRunStats?.outcome || '',
                  cause: state.lastRunStats?.cause || '',
                  seals: state.lastRunStats?.seals ?? cfg.bossSeals ?? 3,
                  dustGain: Math.max(0, dustDiff),
                  unlocks: newUnlocks.length,
                  shinies: newShinies,
                });
                saveRunHistory(histList);
                // Adaptive Speedrun Boss-summon backoff (deduplicated per run so it works on BOTH direct "Play Again" restarts & menu returns!)
                if (preRunMeta.mode === 'speedrun' || cfg.goalMode === 'speedrun') {
                  const res = state.adjustSpeedrunWaitOnEnd?.({
                    outcome: state.lastRunStats?.outcome === 'win' ? 'win' : 'loss',
                    runSec: (state.lastRunStats?.time > 0) ? state.lastRunStats.time : durSec,
                    stage: state.lastRunStats?.stage || state.lastBuild?.stage || 1,
                    mapName: preRunMeta.map || state.actualRunMap || cfg.leagueTarget?.map || 'any',
                    diff: preRunMeta.diff || state.actualRunDiff || cfg.leagueTarget?.diff || 'normal',
                    runRef: state.run || null,
                  });
                  if (res?.gradeUpText) {
                    parts.push(res.gradeUpText);
                    state.lastRunSummary = { text: parts.join(' · '), madeProgress: true, ts: Date.now() };
                  }
                }
              }
              if (cfg.autoPlan && preRunTargetSig) {
                if (madeProgress || parts.length > 0) {
                  stuckTracker.sig = preRunTargetSig;
                  stuckTracker.streak = 0;
                } else {
                  if (stuckTracker.sig === preRunTargetSig) stuckTracker.streak++;
                  else { stuckTracker.sig = preRunTargetSig; stuckTracker.streak = 1; }
                  if (cfg.autoRotateStuck && stuckTracker.streak >= 3) {
                    stuckTracker.skippedSigs.add(preRunTargetSig);
                    stuckTracker.streak = 0;
                    log(`🔁 Auto-Rotate: 3 zero-progress runs on "${state.autoPlanTarget?.title || 'target'}" — switching to next option!`);
                    recomputeAutoPlan();
                  }
                }
              }
              preRunSnap = null;
              preRunTargetSig = '';
              preRunMeta = null;
            }
            // Auto-rotate Stardust Grind target if the active achievement just finished!
            if (cfg.goalMode === 'stardust' && cfg.leagueTarget?.achKey) {
              const curAch = cache.achs?.[cfg.leagueTarget.achKey];
              if (curAch && (curAch.done || curAch.claimed || curAch.claimable)) {
                const ld = analyzeLeague(cache);
                const ad = analyzeAchievements(cache, ld);
                startStardustGrind(ld, ad, syncBot);
              }
            }
            render();
          }
        }
      },
      passiveTick: () => {
        if (scanning) return;
        const h1 = harvestSaveAndBundle(cache) + harvestAchSaveAndBundle(cache);
        const h2 = harvestAchDOM(cache) + harvestLabDOM(cache);
        if (h1 || h2) {
          saveLeagueCache(cache);
          if (cfg.goalMode === 'stardust' && cfg.leagueTarget?.achKey) {
            const curAch = cache.achs?.[cfg.leagueTarget.achKey];
            if (curAch && (curAch.done || curAch.claimed || curAch.claimable)) {
              const ld = analyzeLeague(cache);
              const ad = analyzeAchievements(cache, ld);
              startStardustGrind(ld, ad, syncBot);
            }
          }
          if (cfg.leagueOpen) render();
        }
      },
    };
  }

