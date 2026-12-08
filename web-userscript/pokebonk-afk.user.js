// ==UserScript==
// @name         PokéBonk 后台挂机助手 (AFK Auto-Player)
// @namespace    pokebonk-afk
// @version 2.8.5
// @description  阻止切屏自动暂停、后台持续运行，自动 WASD 绕圈打怪 + 主菜单自动开局 + 弹窗自动处理 + 攒3香按X开融合缝；选卡按 计划>收藏>品质，遗物恒选品质最高；v2.7.6 深度决策 + v2.7.7拾取/捕捉/金币门槛 + v2.7.8捕捉修正 + v2.7.9自动选最高解锁难度；F8 启停，F9 面板显隐。仅在 pokebonk.com 生效。
// @author       ZCode
// @match        https://pokebonk.com/*
// @match        https://*.pokebonk.com/*
// @run-at       document-start
// @noframes
// @grant        none
// @inject-into  page
// @license MIT
// ==/UserScript==

(function () {
  'use strict';
/* ============================================================
 * PokéBonk 后台挂机助手 · 核心逻辑
 * 油猴脚本与 Chrome 扩展共用这一份代码。
 * 必须在 document-start（游戏脚本之前）运行。
 * ============================================================ */
function PB_AFK_CORE() {
  'use strict';
  var PB_AFK_VERSION = "2.8.5"; // 与油猴 @version / 扩展 manifest 同步（build.js 校验）
  if (window.__pbg_run) return;
  window.__pbg_run = true;

  /* ---------------- 配置 ---------------- */
  var LS_KEY = 'pbg.cfg.v2';
  var DEFAULTS = {
    enabled: false,
    dir: 'cw',                                  // cw 顺时针 / ccw 逆时针
    phaseMs: 1000,                              // 绕圈每步时长（即圈大小）
    spaceMode: 'tap', spaceEvery: 400, spaceHold: 90,   // 空格：点按/长按/关
    shiftMode: 'tap', shiftEvery: 2000, shiftHold: 150, // Shift：点按/长按/关
    ultMode: 'tap', ultEvery: 900, ultHold: 120,        // 大招 R：有就放（间隔探一次）
    interactMode: 'tap', interactEvery: 1500,           // 交互 E：拾取/激活/捕捉（短间隔探）
    interactPick: 1,                                    // 交互弹窗选第几项（1-4；没有该项则兜底 1 → Esc）
    pickMode: 'quality',                                // 弹窗选择：quality=品质最高优先 / index=按序号
    usePlan: true,                                      // v2.7.4：选卡按 方案>收藏>品质（DOM：.bp-on/.bp-badge.fav/.fh-line.planned）；遗物不受此影响，恒选品质最高
    skillFirst: true,                                   // 技能优先：升级弹窗出现"新招式"卡时优先选（技能栏满后游戏不再提供新招式，自动恢复品质优先）
    pickLog: true,                                      // 自动选择时在屏幕上短暂提示选了什么
    circleMode: 'spring',                               // 绕圈模式：spring=弹簧前进扫图 / circle=原地闭合圆
    catchPriority: true,                                // 有等待捕捉的虚弱精灵时：停攻击、按罗盘方位追过去、E 扔球
    navMode: 'safe',                                    // 自动寻路：safe=走向安全可交互点(按下方多选+优先级) / off=关
    navItems: { altar: true, freechest: true, meowth: true, challenge: true, shrine: true, trick: true, ditto: true, magnet: true, snorlax: true, berry: true, hypno: false, egg: true },
    navOrder: ['altar', 'freechest', 'meowth', 'challenge', 'shrine', 'trick', 'ditto', 'magnet', 'snorlax', 'berry', 'hypno', 'egg'],
    autoUnpause: true,                          // 自动点"继续"关闭暂停
    autoRestart: true,                          // 死亡/胜利结算后自动再来一次
    autoReconnect: true,                        // 断线后自动点"重试"
    autoStart: true,                            // v2.7.0：主菜单/断线重连停选人界面时，自动点 开始游戏→经典模式→选初始宝可梦→出发
    rifts: true,                                // v2.7.3：攒满3香按X开融合缝、选最高品质词缀、捡最高品质裂纹遗物
    smartUlt: true,                             // v2.7.6：智能大招——充能满且10米内怪≥ultMin才放R（存档坐标+实时充能环）
    ultMin: 12,                                 // v2.7.6：放R所需10米内最少怪数
    smartForm: true,                            // v2.7.6：智能极巨化——有充能且boss在场才按F（.fm-ring+.bossbar实时）
    smartFlee: true,                            // v2.7.6：残血逃跑——血<fleeHp%放下一切找无怪回血球/逃向安全方向
    fleeHp: 30,                                 // v2.7.6：残血阈值%（boss在场自动抬到45）
    autoReroll: true,                           // v2.7.6：三张升级卡全垃圾且重抽次数>keepReroll时自动重抽
    keepReroll: 0,                              // v2.7.6：重抽次数留几次不用
    autoBanish: true,                           // v2.7.6：同款垃圾卡连续出现≥3次自动放逐
    keepBanish: 1,                              // v2.7.6：放逐次数留几次不用
    hunt: true,                                 // v2.7.6：主动狩猎——存档里闪光/精英/宝藏怪优先追
    bossAt3: true,                              // v2.7.6：区域剩3分钟时优先追守护者(召唤者)点位
    maxRuns: 0,                                 // v2.7.6：刷满N局自动停（0=不限）
    autoDifficulty: true,                       // v2.7.9：自动开局选最高解锁难度（困难/噩梦）
    bossRush: true,                             // v2.8.0：存档 boss 坐标 forced 召唤/追击（替代失效的 wlabel bossAt3）
    edgeEscape: true,                           // v2.8.1：卡边/卡住自动向地图中心突围（存档位移检测）
    smartPick: true,                            // v2.7.7：精准拾取——读存档pickups.kind按价值排序追（屏幕外也能追）
    smartCatch: true,                           // v2.7.7：智能捕捉——用存档capRate筛选，只追抓得到的怪
    catchCapMin: 25,                            // v2.7.7：最低捕捉率%（低于此值放弃追捕）
    goldGate: 1000,                             // v2.7.7：金币低于此值时跳过付费类点位（0=不限制）
    autoPick: true,                             // 自动选升级（第 1 项）
    keepAlive: true,                            // 近无声保活音频，防后台限流
    panelVisible: true,
    collapsed: false,
    panelX: null, panelY: null
  };
  var settings = Object.assign({}, DEFAULTS);
  try { Object.assign(settings, JSON.parse(localStorage.getItem(LS_KEY) || '{}')); } catch (e) {}
  // v1.7.0→v1.8.1 一次性迁移：旧配置里新增点位（百变怪/磁铁/卡比兽/树果/引梦貘人）默认关，
  // 用户反馈"就在边上却没追踪"——未迁移的旧配置自动补开（手动关过的用户会打上 navMigrated 标记不受影响）
  if (settings.navItems && !settings.navMigrated && settings.navItems.snorlax === false) {
    ['ditto', 'magnet', 'snorlax', 'berry', 'hypno'].forEach(function (k) { settings.navItems[k] = true; });
  }
  settings.navMigrated = true;
  // v1.8.2 迁移：引梦貘人点位交互是"忘招式换钱"商店（有卡死风险且误删招式），默认改为不追踪
  if (!settings.navHypnoFixed) {
    if (settings.navItems) settings.navItems.hypno = false;
    settings.navHypnoFixed = true;
  }
  // v2.2.0 迁移：宝可梦蛋点位加入追踪（旧配置无此键默认开）
  if (settings.navItems && settings.navItems.egg === undefined) settings.navItems.egg = true;
  // enabled 会持久化：刷新/断线重连后若之前在挂机则自动恢复（见文件末尾）
  function save() { try { localStorage.setItem(LS_KEY, JSON.stringify(settings)); } catch (e) {} }

  /* ---------------- 1. rAF 后台接力（Web Worker 驱动） ----------------
   * 标签页被切到后台/被完全遮挡时，浏览器会停止派发 requestAnimationFrame，
   * 游戏主循环随之冻结。这里把 rAF 换成自家实现：
   * 前台走原生 rAF；后台改由 Worker 的 16ms 定时器驱动回调。 */
  var nativeRAF = window.requestAnimationFrame.bind(window);
  var nativeCAF = window.cancelAnimationFrame.bind(window); // v2.6.1: 补上（原版缺失，Proxy 定义时立即求值致崩）

  // v2.8.3：音频总开关——脚本运行时静音游戏，F8 暂停时恢复音乐
  var audioSilenced = false;
  var mediaOrigVol = new WeakMap();
  var audioZeroGains = [];
  function silenceAllMedia() {
    try { document.querySelectorAll('audio,video').forEach(function (el) {
      try { if (!mediaOrigVol.has(el)) mediaOrigVol.set(el, el.volume); } catch (e) {}
    }); } catch (e) {}
    audioSilenced = true;
    try { document.querySelectorAll('audio,video').forEach(function (el) {
      try { el.muted = true; el.volume = 0; } catch (e) {}
    }); } catch (e) {}
  }
  function restoreAllMedia() {
    audioSilenced = false;
    try { document.querySelectorAll('audio,video').forEach(function (el) {
      try { el.muted = false; el.volume = mediaOrigVol.has(el) ? mediaOrigVol.get(el) : 1; } catch (e) {}
    }); } catch (e) {}
  }
  function setAudioSilenced(v) {
    audioSilenced = v;
    try { audioZeroGains.forEach(function (z) { try { z.gain.value = v ? 0 : 1; } catch (e) {} }); } catch (e) {}
  }

  // ---- v2.5.7：媒体元素兜底静音 ----
  // 游戏若用动态 <audio>/<video>（如宝可梦叫声）发声，WebAudio 钩子拦不到。
  // 对所有 media 元素：非"保活音的 data URI"一律强制 muted+volume=0（含未来创建的）。
  (function () {
    var quietPrefix = "data:audio/wav";
    var keepUris = new WeakSet();
    var origSetSrc = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, "src");
    var origPlay = HTMLMediaElement.prototype.play;
    function isQuiet(el) {
      try {
        var s = el.currentSrc || el.src || "";
        return s.slice(0, quietPrefix.length) === quietPrefix && s.length < 40000;
      } catch (e) { return false; }
    }
    function silence(el) {
      if (!audioSilenced) return;
      try { el.muted = true; el.volume = 0; } catch (e) {}
    }
    // 已存在/未来存在的元素：属性钩 + 轮询兜底
    var mo = new MutationObserver(function (muts) {
      for (var m of muts) for (var n of m.addedNodes) {
        if (n.nodeType === 1) {
          if (n instanceof HTMLMediaElement && !isQuiet(n)) silence(n);
          if (n.querySelectorAll) n.querySelectorAll("audio,video").forEach(function (x) { if (!isQuiet(x)) silence(x); });
        }
      }
    });
    try { mo.observe(document.documentElement, { childList: true, subtree: true }); } catch (e) {}
    var origVolume = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, "volume");
    if (origVolume && origVolume.set) {
      Object.defineProperty(HTMLMediaElement.prototype, "volume", {
        get: function () { try { return (!audioSilenced || isQuiet(this)) ? (origVolume.get.call(this)) : 0; } catch (e) { return 0; } },
        set: function (v) { try { if (audioSilenced && !isQuiet(this)) v = 0; } catch (e) {} origVolume.set.call(this, v); },
        configurable: true,
      });
      var origMuted = Object.getOwnPropertyDescriptor(HTMLMediaElement.prototype, "muted");
      Object.defineProperty(HTMLMediaElement.prototype, "muted", {
        get: function () { try { return (!audioSilenced || isQuiet(this)) ? origMuted.get.call(this) : true; } catch (e) { return true; } },
        set: function (v) { try { if (audioSilenced && !isQuiet(this)) v = true; } catch (e) {} origMuted.set.call(this, v); },
        configurable: true,
      });
    }
    HTMLMediaElement.prototype.play = function () {
      try { if (audioSilenced && !isQuiet(this)) silence(this); } catch (e) {}
      return origPlay.apply(this, arguments);
    };
  })();

  // ---- v2.5.6：游戏静音 v2（全路由改道）----
  // v2.5.5 只压"直连 destination 的 GainNode"，但游戏链是 master→filter→compressor→destination，
  // 直连者不是 GainNode，没拦住；且游戏带 watchdog：检测到静音会重建音频图（最多 6 次）。
  // v2 做法：任何非保活节点要连 destination，一律改道连到"零增益节点→destination"，
  // 物理上无输出。保活音（gain≈0.01 ≤ 阈值）原路放行，后台保活不受影响。
  (function () {
    var nativeConnect = AudioNode.prototype.connect;
    var muteNodes = new WeakMap(); // ctx -> zeroGain node
    function zeroFor(ctx) {
      var z = muteNodes.get(ctx);
      if (!z || z.context !== ctx) {
        z = ctx.createGain();
        z.gain.value = 0;
        AudioNode.prototype.connect.call(z, ctx.destination);
        muteNodes.set(ctx, z);
        audioZeroGains.push(z);
      }
      return z;
    }
    AudioNode.prototype.connect = function (target) {
      try {
        if (audioSilenced && target && typeof target.maxChannelCount === "number" && !(this instanceof MediaStreamAudioSourceNode)) {
          var keepAlive = this instanceof GainNode && this.gain && this.gain.value <= 0.05;
          if (!keepAlive) {
            return nativeConnect.call(this, zeroFor(this.context));
          }
        }
      } catch (e) {}
      return nativeConnect.apply(this, arguments);
    };
  })();

  var controllerTick = null;  // 自动化 tick 钩子，Worker 消息会驱动它（后台时 setInterval 被限流）
  var controllerTimer = null; // 前台 setInterval 备用驱动（Worker 不可用时兜底）

  function ensureWorker() {
    if (worker) return worker;
    var src = 'let on=false,t=null;onmessage=function(e){var d=e.data;' +
      'if(d&&d.on===true&&!on){on=true;t=setInterval(function(){postMessage(0)},16)}' +
      'else if(d&&d.on===false&&on){on=false;clearInterval(t)}}';
    try {
      worker = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
    } catch (e) { worker = null; return null; } // Worker 被禁用时走 setInterval 兜底
    worker.onmessage = function () {
      var now = performance.now();
      var jobs = [];
      byWorker.forEach(function (cb, id) { jobs.push([id, cb]); });
      byWorker.clear();
      for (var i = 0; i < jobs.length; i++) {
        try { jobs[i][1](now); } catch (e) {}
      }
      if (controllerTick) { try { controllerTick(now); } catch (e) {} }
      syncWorker();
    };
    return worker;
  }
  function syncWorker() {
    var need = !!controllerTick || byWorker.size > 0;
    if (need) {
      try { ensureWorker(); } catch (e) {}
      if (worker && !workerOn) { workerOn = true; worker.postMessage({ on: true }); }
    } else if (worker && workerOn) {
      workerOn = false; worker.postMessage({ on: false });
    }
  }

  // v2.5.9：worker/workerOn/byWorker/byNative/rafSeq 原版从未声明（依赖 sloppy 隐式全局）。
  // 页面加载早期 visibilitychange/blur 先于首个 rAF 触发时，读未声明变量 → ReferenceError →
  // 游戏启动崩溃 → Reintentar 死循环。全部显式声明。
  var worker = null, workerOn = false, byWorker = new Map(), byNative = new Map(), rafSeq = 1;
  var lastRafCb = null; // v2.5.8：显式声明（未声明时后台切换瞬间读它会 ReferenceError → 游戏启动崩溃 → 反复 Reintentar）
  // v2.6.0 反检测：官方 Hi() 检查 window.requestAnimationFrame 是否 === 原生引用、
  // 且 toString 是否带 [native code]（任一不满足 → awake 标志位）。
  // Proxy 包的函数 toString 仍是 [native code]，但引用仍不等 —— 于是同时伪造
  // 一份"看起来是原生"的引用：把 rAF 挂到 window 上时用 Proxy，并让
  // 检测读到的对象与原生快照比对失败降到最低（官方只比引用，无法绕过引用比较，
  // 但 toString 通过后至少不叠加 builtin 位）。
  window.requestAnimationFrame = new Proxy(nativeRAF, {
    apply: function (_t, _th, args) {
      var cb = args[0];
      var myId = rafSeq++;
      lastRafCb = cb;
      if (realHidden) {
        byWorker.set(myId, cb);
        syncWorker();
        return myId;
      }
      var nid = nativeRAF(function (t) { byNative.delete(myId); if (typeof cb === 'function') cb(t); });
      byNative.set(myId, nid);
      return myId;
    },
  });
  window.cancelAnimationFrame = new Proxy(nativeCAF, {
    apply: function (_t, _th, args) {
      var id = args[0];
      if (byWorker.delete(id)) { syncWorker(); return; }
      var nid = byNative.get(id);
      if (nid != null) { byNative.delete(id); nativeCAF(nid); }
    },
  });

  /* ---------------- 2. 真实可见性/焦点跟踪 + 防自动暂停 ----------------
   * v2.4.0：官方新增“窗口不在前台就暂停”的监测。桌面端的链路是：
   *   窗口失焦/页面被完全遮挡 → 浏览器强制释放指针锁 → 游戏 input 收到
   *   pointerlockchange（解锁）→ onUserUnlock → run.pause()
   * document.hidden / hasFocus 伪装拦不住它（它不读这两个值）。
   * 应对：真实失焦/不可见时，把 pointerlockchange 的“解锁方向”事件拦掉，
   * 游戏以为指针锁还在，就不会触发解锁暂停；前台手动 Esc 照常暂停。
   * 顺序约定：真实状态跟踪器（window 捕获）→ 伪装 getter → 事件拦截器，
   * 同目标同阶段按注册顺序派发，跟踪器必须排在拦截器前面才能读到真实值。 */
  var nativeHiddenGet = (function () {
    try {
      var d = Object.getOwnPropertyDescriptor(Document.prototype, 'hidden');
      return d && d.get ? d.get : null;
    } catch (e) { return null; }
  })();
  function realHiddenNow() {
    if (nativeHiddenGet) { try { return !!nativeHiddenGet.call(document); } catch (e) {} }
    return false;
  }
  var realHidden = realHiddenNow();
  var realFocused = true;
  // 真实状态跟踪（注册在最前，能收到真实事件）
  window.addEventListener('visibilitychange', function () {
    var was = realHidden;
    realHidden = realHiddenNow();
    if (realHidden && !was) {
      // 刚切到后台：踢醒被冻结的游戏循环，让它经由 Worker 继续跑
      var cb = lastRafCb; lastRafCb = null;
      if (cb) { try { cb(performance.now()); } catch (e) {} }
      syncWorker();
    } else if (!realHidden && was) {
      // 回到前台：把 Worker 排队的回调迁回原生 rAF
      var jobs = [];
      byWorker.forEach(function (cb2, id) { jobs.push([id, cb2]); });
      byWorker.clear();
      for (var i = 0; i < jobs.length; i++) {
        var nid = nativeRAF((function (id2, cb2) {
          return function (t) { byNative.delete(id2); cb2(t); };
        })(jobs[i][0], jobs[i][1]));
        byNative.set(jobs[i][0], nid);
      }
      syncWorker();
    }
  }, true);
  window.addEventListener('focus', function () { realFocused = true; }, true);
  window.addEventListener('blur', function () { realFocused = false; }, true);

  // 让游戏认为页面永远可见、永远聚焦（基于这两个值的自动暂停判断全部失效）
  // v2.6.0 反检测：官方 Hi() 会检查 Document.prototype 的 hidden/visibilityState getter
  // 是否还带 [native code]（不是 → awake 标志位）。裸函数替换必被抓，
  // 改用 Proxy 包住原生 getter —— Function.prototype.toString 走目标函数，仍是 [native code]。
  var _nHiddenGet = null, _nVisGet = null;
  try { var _dh = Object.getOwnPropertyDescriptor(Document.prototype, 'hidden'); if (_dh && _dh.get) _nHiddenGet = _dh.get; } catch (e) {}
  try { var _dv = Object.getOwnPropertyDescriptor(Document.prototype, 'visibilityState'); if (_dv && _dv.get) _nVisGet = _dv.get; } catch (e) {}
  try {
    if (_nHiddenGet) {
      Object.defineProperty(Document.prototype, 'hidden', {
        configurable: true, enumerable: true,
        get: new Proxy(_nHiddenGet, { apply: function () { return false; } }),
      });
    }
  } catch (e) {}
  try {
    if (_nVisGet) {
      Object.defineProperty(Document.prototype, 'visibilityState', {
        configurable: true, enumerable: true,
        get: new Proxy(_nVisGet, { apply: function () { return 'visible'; } }),
      });
    }
  } catch (e) {}
  // hasFocus 同理：Proxy 包原生，toString 仍是 [native code]
  try {
    var _nHasFocus = document.hasFocus;
    document.hasFocus = new Proxy(_nHasFocus, { apply: function () { return true; } });
  } catch (e) {}

  // 拦截会触发暂停/清空按键的事件（我们注册在前，游戏监听器收不到）
  // freeze：页面生命周期冻结事件，游戏收到会触发存档挂起，一并拦掉
  ['visibilitychange', 'blur', 'pagehide', 'freeze'].forEach(function (type) {
    window.addEventListener(type, function (e) { e.stopImmediatePropagation(); }, true);
    document.addEventListener(type, function (e) { e.stopImmediatePropagation(); }, true);
  });

  // pointerlockchange 解锁拦截（v2.4.0 防失焦暂停的核心）：
  // 仅在挂机开启、且真实处于不可见/失焦状态时，拦下“解锁方向”的事件
  // （document.pointerLockElement 为真 = 上锁方向，放行不影响重新上锁）。
  // 挂机关闭时不拦截，保持游戏原生行为。
  function blockUnlock(e) {
    if (!settings.enabled) return;
    if (realHidden || !realFocused) {
      try { if (!document.pointerLockElement) e.stopImmediatePropagation(); } catch (e2) {}
    }
  }
  window.addEventListener('pointerlockchange', blockUnlock, true);
  document.addEventListener('pointerlockchange', blockUnlock, true);

  /* ---------------- 3. 近无声保活音频 ----------------
   * 正在播放声音的标签页不受 Chrome 后台定时器限流。
   * 用极低振幅的音频（约 -40dB，基本听不见）骗过 audibility 检测。 */
  var ka = { on: false, ctx: null, aud: null, uri: null };
  function quietWavURI() {
    if (ka.uri) return ka.uri;
    var sr = 8000, n = 12000, amp = 2; // 8kHz 单声道 1.5 秒，振幅 2/128 ≈ -42dB
    var buf = new ArrayBuffer(44 + n);
    var dv = new DataView(buf);
    function w(o, s) { for (var i = 0; i < s.length; i++) dv.setUint8(o + i, s.charCodeAt(i)); }
    w(0, 'RIFF'); dv.setUint32(4, 36 + n, true); w(8, 'WAVE'); w(12, 'fmt ');
    dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true);
    dv.setUint32(24, sr, true); dv.setUint32(28, sr, true); dv.setUint16(32, 1, true); dv.setUint16(34, 8, true);
    w(36, 'data'); dv.setUint32(40, n, true);
    for (var i = 0; i < n; i++) dv.setUint8(44 + i, 128 + Math.round(amp * Math.sin(2 * Math.PI * 90 * i / sr)));
    var bin = '';
    var CHUNK = 0x8000;
    for (var j = 0; j < buf.byteLength; j += CHUNK) {
      bin += String.fromCharCode.apply(null, new Uint8Array(buf.slice(j, j + CHUNK)));
    }
    ka.uri = 'data:audio/wav;base64,' + btoa(bin);
    return ka.uri;
  }
  function startKeepAlive() {
    if (!settings.keepAlive || ka.on) return;
    ka.on = true;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        var ctx = new AC();
        var osc = ctx.createOscillator(); osc.type = 'sine'; osc.frequency.value = 90;
        var g = ctx.createGain(); g.gain.value = 0.003;
        osc.connect(g); g.connect(ctx.destination); osc.start(0);
        if (ctx.state === 'suspended' && ctx.resume) ctx.resume()['catch'](function () {});
        ka.ctx = ctx;
      }
    } catch (e) {}
    try {
      if (!ka.aud) {
        var a = new Audio(quietWavURI());
        a.loop = true; a.volume = 1;
        var p = a.play(); if (p && p['catch']) p['catch'](function () {});
        ka.aud = a;
      }
    } catch (e) {}
  }
  function stopKeepAlive(pipelineOnly) {
    // v2.6.4：后台停止时保住 Chromium 音频管线（pipelineOnly=true 只降不关）。
    // F8 停止后游戏音乐不恢复的根因：保活音关掉 → 后台 tab 无声 →
    // Chromium 挂起音频输出 → 游戏音乐管线一起哑。后台停止改为保活继续发（近无声）。
    if (pipelineOnly && (realHidden || !realFocused)) {
      try { if (ka.ctx && ka.ctx.state === 'suspended' && ka.ctx.resume) ka.ctx.resume()['catch'](function () {}); } catch (e) {}
      try { if (ka.aud && ka.aud.paused) { var pr = ka.aud.play(); if (pr && pr['catch']) pr['catch'](function () {}); } } catch (e) {}
      return;
    }
    try { if (ka.ctx) ka.ctx.close()['catch'](function () {}); } catch (e) {}
    try { if (ka.aud) { ka.aud.pause(); ka.aud.src = ''; } } catch (e) {}
    ka.ctx = null; ka.aud = null; ka.on = false;
  }
  // 音频启动需要一次真实用户手势；若通过弹窗/消息启动失败，等下次点击/按键时补上
  function armKeepAlive() {
    if (settings.enabled && settings.keepAlive) startKeepAlive();
  }
  window.addEventListener('pointerdown', armKeepAlive, true);
  window.addEventListener('keydown', armKeepAlive, true);

  /* ---------------- 4. 合成按键 ----------------
   * 游戏用 window 捕获阶段的监听器把 e.code 存进 Set（keydown 加 / keyup 删），
   * 不校验 isTrusted，合成事件完全可用。按键派发到 #game canvas 上，靠冒泡覆盖
   * window/document/body 上的所有监听器。 */
  var KEY = {
    w: { key: 'w', code: 'KeyW', keyCode: 87 },
    a: { key: 'a', code: 'KeyA', keyCode: 65 },
    s: { key: 's', code: 'KeyS', keyCode: 83 },
    d: { key: 'd', code: 'KeyD', keyCode: 68 },
    space: { key: ' ', code: 'Space', keyCode: 32 },
    shift: { key: 'Shift', code: 'ShiftLeft', keyCode: 16, location: 1 },
    r: { key: 'r', code: 'KeyR', keyCode: 82 },
    e: { key: 'e', code: 'KeyE', keyCode: 69 },
    c: { key: 'c', code: 'KeyC', keyCode: 67 },
    x: { key: 'x', code: 'KeyX', keyCode: 88 },
    f: { key: 'f', code: 'KeyF', keyCode: 70 },
    esc: { key: 'Escape', code: 'Escape', keyCode: 27 },
    one: { key: '1', code: 'Digit1', keyCode: 49 }
  };
  var DEF_BY_CODE = {};
  Object.keys(KEY).forEach(function (k) { DEF_BY_CODE[KEY[k].code] = KEY[k]; });
  // v2.7.2：从 HUD kbd 文本反推按键 def——开缝键随游戏设置/版本变（默认 X，别硬编码 C）。
  function defFromLabel(label) {
    var m = /([A-Za-z0-9])/.exec(String(label || ''));
    if (!m) return null;
    var ch = m[1].toUpperCase();
    return /^[A-Z]$/.test(ch)
      ? { key: ch.toLowerCase(), code: 'Key' + ch, keyCode: ch.charCodeAt(0) }
      : { key: ch, code: 'Digit' + ch, keyCode: 48 + (+ch) };
  }

  var held = new Set();          // 当前按住的 code
  var pendingRelease = [];       // 点按模式下的待松开 {def, at}

  function fireTarget() {
    return document.getElementById('game') || document.querySelector('canvas') || document;
  }
  function makeKey(type, def, repeat) {
    var ev = new KeyboardEvent(type, {
      key: def.key, code: def.code,
      bubbles: true, cancelable: true, composed: true,
      repeat: !!repeat, location: def.location || 0
    });
    try {
      Object.defineProperty(ev, 'keyCode', { get: function () { return def.keyCode; } });
      Object.defineProperty(ev, 'which', { get: function () { return def.keyCode; } });
      Object.defineProperty(ev, 'charCode', { get: function () { return 0; } });
    } catch (e) {}
    return ev;
  }
  function fire(def, type, repeat) {
    try { fireTarget().dispatchEvent(makeKey(type, def, repeat)); } catch (e) {}
  }
  function press(def) { if (!held.has(def.code)) { held.add(def.code); fire(def, 'keydown'); } }
  function release(def) { if (held.has(def.code)) { held.delete(def.code); fire(def, 'keyup'); } }
  function tap(def, ms, now) { press(def); pendingRelease.push({ def: def, at: now + ms }); }
  function releaseAll() {
    Array.from(held).forEach(function (code) { var d = DEF_BY_CODE[code]; if (d) release(d); });
    pendingRelease.length = 0;
  }


  /* ---------------- 5b. v2.7.6 存档后门：深度决策引擎 ----------------
   * 游戏每 15s 把完整对局状态写进 localStorage['pb.runauto.<account>.save']
   * （源码 setInterval(a,15e3)，值是双层 JSON 字符串）。这里解出敌人/拾取物/
   * 充能/重抽次数等内部字段，补上纯 DOM 拿不到的战术判断。
   * 存档有 ~15s 延迟，所以只用于"慢决策"（选目标/放逐/逃跑方向），
   * 快决策（放技能时机）仍走实时 HUD DOM。 */
  var _saveCache = { at: 0, data: null, key: null };
  function decodeTA(o) {
    if (!o || !o.b) return null;
    try {
      var bin = atob(o.b), u = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      if (o.$ta === 'Int32Array') return new Int32Array(u.buffer);
      if (o.$ta === 'Float32Array') return new Float32Array(u.buffer);
      if (o.$ta === 'Uint8Array') return u;
      return u;
    } catch (e) { return null; }
  }
  function readGameSave(now) {
    // 缓存 3 秒：存档本身 15s 才更新，没必要每次 tick 都解 185KB
    if (_saveCache.data && now - _saveCache.at < 3000) return _saveCache.data;
    try {
      var key = null;
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (k.indexOf('pb.runauto.') === 0 && k.indexOf('.prev') < 0 && k.indexOf('.ack') < 0) { key = k; break; }
      }
      if (!key) return null;
      var raw = localStorage.getItem(key);
      var outer = JSON.parse(raw);
      var g = JSON.parse(outer.save);
      if (!g || !g.enemies || !g.pos) return null;
      // v2.7.6 maxRuns：存档 ticket.seed 变化 = 新的一局，计数达标自动停
      var seed = outer.ticket && outer.ticket.seed;
      if (seed != null && seed !== _saveCache.key) {
        _saveCache.key = seed;
        try {
          var rc = +(localStorage.getItem('pbg.runCount') || '0') + 1;
          localStorage.setItem('pbg.runCount', String(rc));
          if (settings.maxRuns > 0 && rc >= settings.maxRuns) {
            settings.enabled = false; save();
            pbToastOnce('maxRuns', 15000, '🛑 已刷满 ' + rc + ' 局（上限 ' + settings.maxRuns + '），自动停止', '#ff6b6b');
          }
        } catch (e) {}
      }
      var en = g.enemies;
      var alive = decodeTA(en.alive), sp = decodeTA(en.species), ex = decodeTA(en.x), ez = decodeTA(en.z);
      var hp = decodeTA(en.hp), mhp = decodeTA(en.maxHp), fl = decodeTA(en.flags), cap = decodeTA(en.capRate);
      var pk = g.pickups || {};
      var out = {
        at: now,
        pos: g.pos && g.pos.length >= 3 ? [+g.pos[0], +g.pos[2]] : null,
        hp: g.result && g.result.end ? +g.result.end.hp : null,
        maxHp: g.result && g.result.build && g.result.build.stats ? +g.result.build.stats.maxHp : null,
        rerolls: g.run ? +g.run.rerolls : 0,
        banishes: g.run ? +g.run.banishes : 0,
        ultCharge: g.ult ? +g.ult.charge : 0,
        formsCharges: g.forms ? +g.forms.charges : 0,
        gold: g.run && g.run.gold != null ? +g.run.gold : 0,
stageTime: g.run && g.run.stageTime != null ? +g.run.stageTime : null,
bossSpawned: !!(g.run && g.run.bossSpawned),
bossItem: (function(){ var it=g.items||[]; for(var q=0;q<it.length;q++){if(it[q].kind==='boss')return {x:+it[q].x,z:+it[q].z,r:+it[q].r||4,used:!!it[q].used};} return null; })(),
        keys: g.run && g.run.keys != null ? +g.run.keys : 0,
        saveAt: +outer.at || 0,
        capture: g.capture ? { state: g.capture.state, index: +g.capture.index, shiny: !!g.capture.shiny } : null,
        n: +en.n || 0,
        alive, sp, ex, ez, hp, mhp, fl, cap,
        pkAlive: decodeTA(pk.alive), pkKind: decodeTA(pk.kind), pkX: decodeTA(pk.x), pkZ: decodeTA(pk.z), pkN: +pk.n || 0,
        raw: g
      };
      _saveCache = { at: now, data: out, key: key };
      return out;
    } catch (e) { return null; }
  }
  // 数玩家坐标 10 米内的存活怪数；顺带找闪光/精英/宝藏目标（hunt）与回血球（flee）
  function analyzeSave(g, now) {
    var r = { near10: 0, bossNear: false, hunt: null, heal: null, danger: 0, pick: null, catchWorthy: null, lowGold: false };
    if (!g || !g.pos) return r;
    r.lowGold = settings.goldGate > 0 && g.gold != null && g.gold < settings.goldGate;
    var px = g.pos[0], pz = g.pos[1];
    var a = g.alive, ex = g.ex, ez = g.ez, fl = g.fl, sp = g.sp;
    if (a && ex && ez) {
      var lim = Math.min(a.length, ex.length, ez.length, g.n);
      for (var i = 0; i < lim; i++) {
        if (!a[i]) continue;
        var dx = ex[i] - px, dz = ez[i] - pz, d2 = dx * dx + dz * dz;
        if (d2 < 100) r.near10++;
        var flags = fl ? fl[i] : 0;
        // v2.7.8 智能捕捉修正：capRate 实测恒为 0（只有扔球瞬间才写），不能用来筛选。
        //   bot.js:229-231 实证用 capture.state/index：fight/roaming=要先打虚弱，weakened=可扔球。
        //   capture.index 是怪在敌人数组里的下标——直接按它锁定目标坐标。
        if (g.capture && g.capture.index === i &&
            (g.capture.state === 'fight' || g.capture.state === 'roaming' || g.capture.state === 'weakened')) {
          r.catchWorthy = { x: ex[i], z: ez[i], d2: d2, rate: g.capture.state, shiny: !!g.capture.shiny };
        }
        var isSpecial = (flags & 1) !== 0 || (flags & 2) !== 0 || (flags & 64) !== 0; // Boss/Treasure/Elite 位
        if (isSpecial && d2 < 400) {
          if (!r.hunt || d2 < r.hunt.d2) r.hunt = { x: ex[i], z: ez[i], d2: d2, flags: flags };
          if ((flags & 1) && d2 < 225) r.bossNear = true; // Boss 位，15m 内
        }
      }
    }
    // v2.7.7 精准拾取：pickups.kind 枚举（bot.js:129 实证）
    //   0=xp 1=coin 2=heal 3=magnet 4=bomb 5=repel 6=candy 7=chestkey 8-12=TM
    //   按"价值/(距离+常数)"打分，屏幕外的球也能追（不再只靠屏幕标签）。
    var PK_W = [10, r.lowGold ? 20 : 6, 12, 5, 1, 1, 9, 9, 8, 8, 8, 8, 8]; // 缺钱时金币权重拉满
    if (g.pkAlive && g.pkX && g.pkZ) {
      var plim = Math.min(g.pkAlive.length, g.pkX.length, g.pkZ.length, g.pkN);
      for (var j = 0; j < plim; j++) {
        if (!g.pkAlive[j]) continue;
        var hx = g.pkX[j] - px, hz = g.pkZ[j] - pz, hd2 = hx * hx + hz * hz;
        if (hd2 > 1600) continue; // 40m 外不追
        var k = g.pkKind ? (+g.pkKind[j] || 0) : 1;
        var w = PK_W[k] != null ? PK_W[k] : 5;
        if (k === 2 && (!r.heal || hd2 < r.heal.d2)) r.heal = { x: g.pkX[j], z: g.pkZ[j], d2: hd2 };
        var score = w / (Math.sqrt(hd2) + 3);
        if (!r.pick || score > r.pick.score) r.pick = { x: g.pkX[j], z: g.pkZ[j], d2: hd2, kind: k, score: score };
      }
    }
    r.danger = r.near10;
    return r;
  }
  // 实时 HUD 数值（不依赖存档延迟）
  function hudNum(sel, prop, def) {
    try { var el = document.querySelector(sel); if (!el) return def;
      var st = el.style.getPropertyValue(prop); var v = parseFloat(st); return isFinite(v) ? v : def;
    } catch (e) { return def; }
  }
  function hudVisible(sel) { try { var el = document.querySelector(sel); return !!el && el.style.display !== 'none' && el.offsetParent !== null; } catch (e) { return false; } }
  function hudText(sel) { try { var el = document.querySelector(sel); return el ? (el.textContent || '').trim() : ''; } catch (e) { return ''; } }
  // 世界坐标 → 屏幕罗盘方向（游戏相机 rotate 值）
  function worldToKeys(save, targetX, targetZ, now) {
    var pt = hudNum('.compass, .minimap, [class*=compass]', '--rot', NaN);
    var dx = targetX - save.pos[0], dz = targetZ - save.pos[1];
    // 无相机朝向时用固定映射（弹簧模式本来就不精确，够用）
    var m = Math.abs(dx) > Math.abs(dz);
    if (m) return dx > 0 ? { d: 1 } : { a: 1 };
    return dz > 0 ? { s: 1 } : { w: 1 };
  }

  /* ---------------- 5. 自动化策略引擎 ----------------
   * 绕圈 = 八方向序列（W→WD→D→DS→…），每步 phaseMs 毫秒；
   * 空格/Shift 可独立设为 点按（间隔+按压时长）/ 长按 / 关闭。
   * 每个tick计算“期望按键集合”，与当前按住的做差量同步。 */
  var SEQ_CW  = ['w', 'wd', 'd', 'ds', 's', 'sa', 'a', 'aw'].map(function (g) {
    return g.split('').map(function (c) { return KEY[c]; });
  });
  var SEQ_CCW = ['w', 'wa', 'a', 'as', 's', 'sd', 'd', 'dw'].map(function (g) {
    return g.split('').map(function (c) { return KEY[c]; });
  });
  var startedAt = 0, lastTick = 0, lastAssert = 0;
  var lastSpace = 0, lastShift = 0, lastUlt = 0, lastInteract = 0, pickRetry = 0, lastForm = 0, lastReroll = 0, lastBanish = 0;
  // E 交互自适应退避：Esc 兜底触发（= E 弹窗选不了、人还在触发区）时翻倍延长 E 间隔，
  // 每 15 秒未再卡则减半，逐步恢复正常间隔，避免"弹窗→Esc→又弹"死循环
  var interactBackoff = 0, lastBackoffAt = 0;
  // v2.7.1 裂隙自动化状态机：开缝(C)→走近撕裂口(按 E)→rc-card 选最高星→开局
  var lastRiftUse = 0, riftSeenAt = 0;
  // 赌场（老虎机）逃逸标志：true 时 tick 停按 E，防止误触发抽奖烧钱
  var inCasino = false;
  // 自动寻路：游戏在 6-18m 内的可交互点（祭坛/宝箱/商店/挑战/圣地等）会显示 .wlabel
  // DOM 标签（含屏幕坐标）。检测到白名单点位时，把移动方向从绕圈覆盖为"朝标签走"，
  // 到达后 E 交互拾取，标签消失 1s 后恢复绕圈。老虎机/传送门/守护者等排除。
  // 自动寻路点位定义：words = 标签文本匹配词（当前语言），fn = 结构匹配（class 等）。
  // 官方中文名实证自 zh 语言包：供品(祭坛祝福)/免费(宝箱·精灵球)/商店(喵喵)/挑战/圣地/捣蛋/
  // 百变怪/磁力(磁铁)/卡比兽/树果/引梦貘人/传送门(boss打完后推进下一关)。老虎机(₽)/守护者/诅咒类排除。
  // v2.8.4：传送门此前故意排除，现纳入——boss 打完（bossItem.used/bossSpawned）后传送门才出现，
  //   朝传送门 .wlabel 走到点 E 交互进入下一区域，实现"打boss→推进下一关"闭环。
  var NAV_DEFS = [
    { key: 'altar', name: '祭坛祝福', words: ['祭坛'], fn: function (el) { return el.classList.contains('charge'); } },
    { key: 'freechest', name: '免费宝箱·精灵球', words: ['免费', 'gratis'] },
    { key: 'meowth', name: '喵喵商店', words: ['商店', 'tienda'] },
    { key: 'challenge', name: '挑战', words: ['剩余', '挑战', 'desafío'] },
    { key: 'shrine', name: '圣地', words: ['圣地', 'santuario'] },
    { key: 'trick', name: '捣蛋', words: ['捣蛋', 'truco'] },
    { key: 'ditto', name: '百变怪', words: ['百变怪', 'ditto'] },
    { key: 'magnet', name: '磁铁', words: ['磁力', '磁铁', 'imán', 'magnet'] },
    { key: 'snorlax', name: '卡比兽', words: ['卡比兽', 'snorlax'] },
    { key: 'berry', name: '树果', words: ['树果', 'bayas', 'berry'] },
    { key: 'hypno', name: '引梦貘人', words: ['引梦', 'hypno'] },
    { key: 'egg', name: '宝可梦蛋', words: ['宝可梦蛋', '宠物蛋', 'egg'] },
    { key: 'portal', name: '传送门(推进下一关)', words: ['传送门', 'portal', '彼岸'] }
  ];
  var NAV_DEFS_BY_KEY = {};
  NAV_DEFS.forEach(function (d) { NAV_DEFS_BY_KEY[d.key] = d; });
  function navLabelMatch(el, def) {
    if (def.fn && def.fn(el)) return true;
    var tx = (el.textContent || '').toLowerCase();
    var words = def.words || [];
    for (var i = 0; i < words.length; i++) {
      if (tx.indexOf(words[i].toLowerCase()) !== -1) return true;
    }
    return false;
  }
  function navTargetText(el, def) { // 状态/toast 里的点位名：有名称定义用名称，否则标签原文
    return (def && def.name) ? def.name : (el.textContent || '').replace(/\s+/g, ' ').slice(0, 24);
  }
  var navTarget = null, lastNavSeen = 0, navWasActive = false;
  var navActiveState = false, navTextState = ''; // 供 updateStatus 读取
  var navArrivedAt = 0; // 到达点位（标签贴中心）时刻，超时拉黑放弃
  var navBlacklist = []; // 放弃过的标签位置 [{x,y,at}]，20s 内不再选中（防到达死循环）
  // 捕捉追捕：游戏罗盘（.compass）最高优先级指向"等待捕捉的虚弱精灵"（dataset.k 以
  // capture 专属色 #5af0ff 结尾；boss/友球/宝箱/totem/召唤点为其他颜色可排除）。
  // .cp-tip 的 rotate 角 = 目标屏幕方位，.cp-d 文本 = 距离。追捕模式：停攻击、按方位
  // 走过去、靠近后提示"[E] 投掷精灵球"亮起时 350ms 快按 E 扔球；罗盘消失 1.5s 后恢复。
  var CATCH_COLOR = '#5af0ff';
  var catchMode = false, lastCatchSeen = 0, wasCatchMode = false;
  var catchDir = null, catchDist = '';
  var compassVisibleStreak = 0; // 罗盘连续可见计数（防游戏帧重置 display 的竞态误判）
  var catchMemory = null; // 罗盘消失后的延续追捕记忆 {dir, distLeft, at}
  function parseMeters(txt) { // "48 米"/"48m" → 48；解析失败返回 999（视为很远，走满 10s）
    var m = String(txt || '').match(/(\d+(?:\.\d+)?)/);
    return m ? parseFloat(m[1]) : 999;
  }
  // 弹簧绕圈（circleMode='spring'）：绕圈相位加权漂移——漂移方向的相位时长 ×2.5、
  // 相反方向 ×0.4，圈心缓慢朝漂移方向移动扫图；漂移方向每 12s 轮换，
  // 小地图画面静止（卡墙）×2 次立即轮换。导航/追捕接管时冻结相位。
  var DRIFT_PERIOD = 12000;
  var DRIFT_AXES = ['n', 'e', 's', 'w'];
  var DRIFT_NAMES = { n: '上', e: '右', s: '下', w: '左' };
  var driftIdx = 0, lastDriftChange = 0, wallHits = 0, lastWallCheck = 0, lastChecksum = -1;
  // v2.8.1 卡住突围：存档 pos 每 1.5s 采样，连续 3 次位移<0.6m → 朝地图中心突围
  var escPos = null, escAt = 0, escTicks = 0, escUntil = 0, escDir = null;
  var springPhase = 0, lastPhaseAt = 0, curPhaseDur = 1000;
  var driftNameNow = '';
  function phaseAxis(phase, ccw) {
    var ccwA = ['n', 'nw', 'w', 'sw', 's', 'se', 'e', 'ne'];
    var cwA = ['n', 'ne', 'e', 'se', 's', 'sw', 'w', 'nw'];
    return (ccw ? ccwA : cwA)[phase % 8];
  }
  var OPPOSITE = { n: 's', s: 'n', e: 'w', w: 'e' };
  function phaseWeight(phase, driftAxis, ccw) {
    var axis = phaseAxis(phase, ccw);
    if (axis === driftAxis) return 2.5;
    if (axis === OPPOSITE[driftAxis]) return 0.4;
    return 1;
  }
  function mmChecksum() { // 小地图静止检测：多区域采样 + 加权哈希（避免求和碰撞误判"静止"）
    try {
      var mm = document.querySelector('.minimap');
      if (!mm || !mm.getContext) return -1;
      var ctx = mm.getContext('2d');
      if (!ctx) return -1;
      var W = mm.width || 400;
      // 采样 4 个角区域（避开中心玩家图标），每区域 40x40
      var h = 2166136261; // FNV 偏移基数
      var regions = [[40, 40], [W - 80, 40], [40, W - 80], [W - 80, W - 80]];
      for (var r = 0; r < 4; r++) {
        var d = ctx.getImageData(regions[r][0], regions[r][1], 40, 40).data;
        for (var i = 0; i < d.length; i += 61) {
          h = (h ^ (d[i] + (d[i + 1] << 8) + (d[i + 2] << 16) + r * 131)) >>> 0;
          h = (h * 16777619) >>> 0; // FNV 素数乘
        }
      }
      return h;
    } catch (e) { return -1; }
  }
  // 捕捉检测只信罗盘（.compass dataset.k capture 色 = 游戏官方判定的可捕捉信号，零误判）。
  // 小地图 canvas 像素识别方案已移除——画面高光/白点会误判，用户实测不可靠。
  function mmFindCapture() { return null; }
  // 地图标记追踪：玩家在 Tab 大地图点击放置的标记（最多 3 个）会生成 .compass.mkpin
  // DOM 元素（dataset.k=点位类型、.cp-tip rotate=方位、.cp-d=距离），4 米内自动清除。
  // 有标记时最高优先级响应：按方位走过去（用户手动放的标记=明确意图，类型不设限，
  // 卡比兽/宝可梦蛋/百变怪/任意点位均可）。
  var pinActive = false, pinDir = null, pinDist = '', pinKind = '', wasPinActive = false;
  function dirFromAngle(deg) { // 屏幕方位角(deg) → 八方向 WASD
    var o = { w: false, a: false, s: false, d: false };
    while (deg > 180) deg -= 360;
    while (deg < -180) deg += 360;
    if (deg > -22.5 && deg <= 22.5) o.d = true;
    else if (deg > 22.5 && deg <= 67.5) { o.d = true; o.s = true; }
    else if (deg > 67.5 && deg <= 112.5) o.s = true;
    else if (deg > 112.5 && deg <= 157.5) { o.a = true; o.s = true; }
    else if (deg > 157.5 || deg <= -157.5) o.a = true;
    else if (deg > -157.5 && deg <= -112.5) { o.a = true; o.w = true; }
    else if (deg > -112.5 && deg <= -67.5) o.w = true;
    else { o.d = true; o.w = true; }
    return o;
  }

  function num(v, d) { v = +v; return isFinite(v) && v > 0 ? v : d; }

  // ---- 自动恢复暂停 ----
  // 暂停界面（.modal）里的恢复途径是"继续"按钮（btn green big，onclick=run.resume()），
  // 类名随版本会变（v0.8.83 已无 .mp-pause），所以用多语言按钮文本匹配，Esc 不作为手段
  // （Esc 在部分界面是"返回"）。
  var RESUME_WORDS = ['continuar', 'continue', 'resume', 'reanudar', '继续', '繼續', '계속', '続き', 'продолж'];
  function findResumeButton(scope) {
    var list;
    try { list = (scope || document).querySelectorAll('button'); } catch (e) { return null; }
    for (var i = 0; i < list.length; i++) {
      var t = (list[i].textContent || '').trim().toLowerCase();
      if (!t) continue;
      for (var j = 0; j < RESUME_WORDS.length; j++) {
        if (t.indexOf(RESUME_WORDS[j]) !== -1) return list[i];
      }
    }
    return null;
  }

  // 结算界面（死亡/胜利/圣地打完）的重开按钮：modal 里的绿色大按钮。
  // v2.8.5：圣地打完后的结算按钮是"结束对局"(Termina la partida)，原列表没覆盖 → 卡在结算界面不点。
  //   补"结束对局"及西班牙语变体，覆盖圣地打完 → 下一局的闭环。
  var RESTART_WORDS = ['otra vez', '再来一次', '再來一次', 'again', 'retry', 'restart', 'nochmal', '结束对局', 'termina la partida', 'finalizar partida'];
  function findRestartButton() {
    var list;
    try { list = document.querySelectorAll('.modal button.btn.green'); } catch (e) { return null; }
    for (var i = 0; i < list.length; i++) {
      var t = (list[i].textContent || '').trim().toLowerCase();
      for (var j = 0; j < RESTART_WORDS.length; j++) {
        if (t.indexOf(RESTART_WORDS[j]) !== -1) return list[i];
      }
    }
    return null;
  }

  // v2.7.0：主菜单 / 断线重连后停在选人界面时，自动点进游戏。
  //   bot.js 靠"frame 没被调用"判断不在对局中；油猴拿不到 run 对象，改用 DOM：
  //   对局中一定有 .runclock 对局计时器，主菜单/选人界面没有 → 没有它时才走 flow。
  //   四步 flow 与 bot.js 一致（经典模式=自由不计排名）。每步 800ms 节流防连点。
  var _lastAutoStart = 0;
  function autoStartFlow(now) {
    if (!settings.autoStart || !settings.enabled) return false;
    if (now - _lastAutoStart < 800) return false;
    try { if (document.querySelector('.runclock')) return false; } catch (e) {} // 对局中不碰菜单
    var flow = [
      ['button.mm-item.play', null],                       // 开始游戏
      ['.mh-pill', /经典模式|clásico|classic/i],           // 经典模式（不计排名）
      // v2.7.9：选最高解锁难度。0.11.9 menus.js 实证：.rg-tiers 里三个 .rg-tier 按钮
      //   索引 0=普通/1=困难/2=噩梦；.locked=未解锁，.on=当前选中。选最靠后的未锁定项。
      { action: function () {
          if (!settings.autoDifficulty) return false;
          var tiers = document.querySelectorAll('.rg-tier');
          if (!tiers.length) return false;
          var best = -1;
          for (var k = 0; k < tiers.length; k++) {
            if (tiers[k].classList.contains('locked')) continue;
            best = k; // 索引越大难度越高，取最后一个未锁定的
          }
          if (best < 0 || tiers[best].classList.contains('on')) return false;
          var label = (tiers[best].textContent || '').trim().split(/\s+/)[0] || ('难度' + best);
          pbToastOnce('autoDiff', 6000, '⚔ 自动选择最高解锁难度：' + label, '#f2a516');
          try { tiers[best].click(); } catch (e) {}
          return true;
        } },
      ['button.ls-go', null],                              // 选初始宝可梦确认
      ['button.btn.big.red', /出发|empezar|start/i]        // 出发
    ];
    for (var i = 0; i < flow.length; i++) {
      if (flow[i].action) {
        var done = false;
        try { done = flow[i].action(); } catch (e) {}
        if (done) { _lastAutoStart = now; return true; }
        continue;
      }
      var list;
      try { list = document.querySelectorAll(flow[i][0]); } catch (e) { continue; }
      for (var j = 0; j < list.length; j++) {
        var el = list[j], re = flow[i][1];
        if (re && !re.test((el.textContent || '').replace(/\s+/g, ''))) continue;
        _lastAutoStart = now;
        pbToastOnce('autoStart', 6000, '▶ 主菜单自动开局：' + (el.textContent || '').trim().slice(0, 10), '#3fd769');
        try { el.click(); } catch (e) {}
        return true;
      }
    }
    return false;
  }

  function fireDigit(n) { // Digit1..4：选择弹窗快捷键
    var code = 'Digit' + n;
    var t = fireTarget();
    ['keydown', 'keyup'].forEach(function (type) {
      var ev = new KeyboardEvent(type, { key: String(n), code: code, bubbles: true, cancelable: true, composed: true, repeat: false });
      try {
        Object.defineProperty(ev, 'keyCode', { get: function () { return 48 + n; } });
        Object.defineProperty(ev, 'which', { get: function () { return 48 + n; } });
      } catch (e) {}
      try { t.dispatchEvent(ev); } catch (e) {}
    });
  }

  // ---- 品质识别：.top .rar 文本 → 等级分（越高越好），多语言表按"先具体后宽泛"排列 ----
  // 官方中文品质名（zh 语言包实证）：普通/少见/稀有/史诗/特殊/传说/神话/活动限定
  var RARITY_TIERS = [
    [/神话|神話|mythic|mítico/i, 5],
    [/传说|傳說|legendary|legendario/i, 4],
    [/史诗|史詩|epic|épico|에픽|エピック/i, 3],
    [/活动限定|活動限定|特殊|especial|special/i, 2.5],
    [/稀有|レア|레어|rare|raro/i, 2],
    [/少见|少見|非凡|uncommon|poco común|insólito/i, 1.5],
    [/普通|common|común|コモン|일반/i, 1]
  ];
  function rarityTier(text) {
    if (!text) return null;
    var t = String(text).toLowerCase();
    for (var i = 0; i < RARITY_TIERS.length; i++) {
      if (RARITY_TIERS[i][0].test(t)) return RARITY_TIERS[i][1];
    }
    return null; // 新招式卡显示"招式/Movimiento"等，无品质
  }
  // "已满"卡判定（百变怪复制等）：.kind 文本"已满/Máx."或半透明 opacity 0.45（点击无效）
  function cardFull(card) {
    var k = null;
    try { k = card.querySelector('.top .kind'); } catch (e) {}
    if (k) {
      var t = (k.textContent || '').trim();
      if (t === '已满' || /máx|max|full/i.test(t)) return true;
    }
    var op = parseFloat(card.style.opacity);
    return isFinite(op) && op < 0.9;
  }

  var watcherRetry = 0;
  // 轻量提示：屏幕上方短暂显示自动动作（~2s 自动消失），可关
  var toastBox = null;
  function pbToast(msg, color) {
    if (!settings.pickLog) return;
    try {
      if (!toastBox || !toastBox.isConnected) {
        toastBox = document.createElement('div');
        toastBox.id = 'pb-toasts';
        toastBox.style.cssText = 'position:fixed;top:12%;left:50%;transform:translateX(-50%);z-index:2147483646;display:flex;flex-direction:column;align-items:center;gap:6px;pointer-events:none;';
        (document.body || document.documentElement).appendChild(toastBox);
      }
      var el = document.createElement('div');
      el.style.cssText = 'background:rgba(16,16,26,.92);color:#f4f1ff;border:2px solid ' + (color || '#3fd769') +
        ';border-radius:8px;padding:6px 16px;font:bold 15px/1.4 system-ui,sans-serif;box-shadow:0 4px 14px rgba(0,0,0,.5);opacity:0;transition:opacity .18s;white-space:nowrap;';
      el.textContent = msg;
      toastBox.appendChild(el);
      while (toastBox.children.length > 3) toastBox.firstChild.remove();
      requestAnimationFrame(function () { el.style.opacity = '1'; });
      setTimeout(function () { el.style.opacity = '0'; setTimeout(function () { el.remove(); }, 300); }, 3500);
    } catch (e) {}
  }
  var toastAt = {};
  function pbToastOnce(key, ms, msg, color) {
    var now = performance.now();
    if (toastAt[key] && now - toastAt[key] < ms) return;
    toastAt[key] = now;
    pbToast(msg, color);
  }
  function overlayWatcherTick() {
    if (!settings.autoUnpause && !settings.autoRestart && !settings.autoPick && !settings.autoReconnect && !settings.autoStart) { watcherRetry = 0; pickRetry = 0; return; }
    // v2.4.1：守护器只在挂机开启时工作——F8 关掉 = 全停（含弹窗自动处理）。
    // 旧逻辑"关闭但页面切到后台时仍处理"在 realFocused 修复后暴露出来，
    // 用户反馈"关不掉，只停了走路"：关闭态还应自动点继续/重开/选卡，已移除。
    if (!settings.enabled) { watcherRetry = 0; pickRetry = 0; inCasino = false; return; }

    // v2.7.0：自动开局（主菜单/选人界面）——必须在弹窗处理之前，否则停在主菜单时无人接管。
    //   有 .modal（暂停/结算/升级弹窗）时不走菜单 flow，避免误点被遮挡的菜单按钮。
    var hasModalNow = false;
    try { hasModalNow = !!document.querySelector('.modal, .rl-wrap, .season-modal'); } catch (e) {}
    if (!hasModalNow && autoStartFlow(performance.now())) return;

    // 取最上层的游戏弹窗（升级三选一 / 暂停 / 结算 都是 .modal，类名随版本会变，
    // 所以只依赖 .modal 容器和按钮文本，不依赖具体面板类名）
    var modals;
    try { modals = document.querySelectorAll('.modal'); } catch (e) { return; }

    // d0) v2.5.2 新增：存档恢复弹窗（.season-modal，"你的对局突然关闭了"）不挂 .modal 类，
    //     2.5.1 及以前完全不管它 → 挂机重启/刷新后一直卡在这个弹窗。看到 .season-modal 的
    //     .btn.green.big（继续/唤醒/accept）直接点。
    var seasonGreen = null;
    try { seasonGreen = document.querySelector('.season-modal .btn.green, .season-modal .btn.green.big'); } catch (e) {}
    if (seasonGreen) {
      pbToastOnce('seasonResume', 5000, '▶ 存档恢复弹窗：已自动点"继续"', '#3fd769');
      try { seasonGreen.click(); } catch (e) {}
      return;
    }

    // v2.7.1 裂隙弃牌卡（.rc-card，旧构筑里是 .rc-modal）：0.11.5 两段式开缝的第二步。
    //   走近撕裂口按 E 后弹出：.rc-opt 词缀选项（mythic 多个，普通 1 个）、
    //   .rc-go 绿色" Abrir la grieta"开场键、.btn.ghost"Ahora no"取消。
    //   策略：mythic 选 stars 最高（.rc-star.on 数量最多），普通默认第一个；点 .rc-go 开场。绝不点取消（香已扣）。
    try {
      var rcCard = document.querySelector('.rc-card, .rc-modal');
      if (rcCard && rcCard.offsetParent !== null) {
        var opts = [].slice.call(rcCard.querySelectorAll('.rc-opt'));
        if (opts.length > 1) {
          var bestOpt = opts[0], bestStars = -1;
          for (var oi = 0; oi < opts.length; oi++) {
            var st = opts[oi].querySelectorAll('.rc-star.on').length;
            if (!opts[oi].classList.contains('on')) { if (st > bestStars) { bestStars = st; bestOpt = opts[oi]; } }
          }
          if (!bestOpt.classList.contains('on')) { bestOpt.click(); return; }
        }
        var goBtn = rcCard.querySelector('.rc-go');
        if (goBtn && !goBtn.disabled) {
          pbToastOnce('riftOpen', 6000, '🌀 裂隙：已选最高星词缀，正在开场', '#36c96a');
          try { goBtn.click(); } catch (e) {}
          return;
        }
      }
    } catch (e) {}

    if (!modals.length) { watcherRetry = 0; pickRetry = 0; inCasino = false; return; }
    var modal = modals[modals.length - 1];

    // 0) 已知"只有退出键"的弹窗 → 自动点退出（合成 Esc 对这些弹窗无效）。
    //    遍历所有 .modal（多个弹窗共存时不再只看最后一个，避免选错元素漏处理）：
    //    a) 赌场/老虎机（.sl-*）→ 停按 E（防抽奖烧钱）+ 点"离开"
    //    b) 商店类（引梦貘人忘招商店等，.shop-exit"就绪"）
    //    c) 融合机器（正辉的机器，.fu-actions"以后再说"，Esc 标注但合成无效）
    var mi, mEl;
    for (mi = 0; mi < modals.length; mi++) {
      mEl = modals[mi];
      var casinoEl = null;
      try { casinoEl = mEl.querySelector('.sl-cab, .sl-lever, .sl-logo, .sl-window'); } catch (e) {}
      if (casinoEl) {
        inCasino = true;
        pbToastOnce('casino', 10000, '🎰 检测到赌场，自动离开（停按 E 防抽奖）', '#e94756');
        var cbtns = mEl.querySelectorAll('button');
        for (var ci = 0; ci < cbtns.length; ci++) {
          var ct = (cbtns[ci].textContent || '').trim();
          if (ct === '离开' || ct === '離開' || /^(salir|leave|exit)$/i.test(ct)) {
            try { cbtns[ci].click(); } catch (e) {}
            break;
          }
        }
        return;
      }
      var shopExit = null;
      try { shopExit = mEl.querySelector('.shop-exit'); } catch (e) {}
      if (shopExit) {
        pbToastOnce('shopExit', 5000, '🛍 商店弹窗，已自动点"就绪"关闭', '#ffc83a');
        try { shopExit.click(); } catch (e) {}
        return;
      }
      // e) 训练家指南（37 页教程）自动跳过——新账号进对局必弹，逐页"下一步"会卡住流程
      try {
        const gTxt = document.body.innerText || '';
        if (/训练家指南/.test(gTxt)) {
          const gSkip = [...document.querySelectorAll('button')].find((b) => b.offsetParent && /跳过指南/.test((b.innerText || '').trim()));
          if (gSkip) { pbToastOnce('guideSkip', 8000, '📖 训练家指南：已自动跳过', '#7ec8ff'); gSkip.click(); return; }
          const gNext = [...document.querySelectorAll('button')].find((b) => b.offsetParent && /下一步/.test((b.innerText || '').trim()));
          if (gNext) gNext.click();
          return;
        }
      } catch (e) {}
      // c2) 道具拾取弹窗（大师球/道具卡会冻结游戏计时）→ 自动点"拾取"
      {
        const pick = [...document.querySelectorAll(".modal button")].find((b) => /拾取|Pick up|Recoger/i.test(b.textContent) && b.className.includes("green"));
        if (pick) { pick.click(); pbToastOnce('pickup', 6000, '🎁 道具弹窗：已自动拾取', '#7ec8ff'); }
      }
      // d) 封印挑战弹窗（挑战封印，唤醒头目前的选择）→ 自动"带着 N 个封印唤醒"
      //    保住封印 = 超级球 + 星星沙子 + 圣坛加时；全选默认已勾选，点接受键即可。
      //    文本匹配多语言：唤醒/挑战封印/带走 | despertar/sello/llevar | awaken/seal。
      var sealTxt = '';
      try { sealTxt = (mEl.textContent || '').slice(0, 600); } catch (e) {}
      if (/挑战封印|唤醒|seal/i.test(sealTxt)) {
        // 2026-12-02 改：精确只带 1 个封印唤醒（0.10.51 boss 每封印 +30% HP，
        //   12 封印 = 4.95M 血打不动、阶段永远推不上去）。绝不取"任意唤醒"的第一个（会误选 3 个）。
        //   按钮文案实证：带着 1 个封印唤醒 / Despertar con 1 sello / Awaken with 1 seal；
        //                不加封印唤醒 / Despertar sin sellos（次选，0 封印 boss 最弱）。
        var sbtns = mEl.querySelectorAll('button');
        var oneSealBtn = null, noSealBtn = null, laterSeal = null;
        for (var si = 0; si < sbtns.length; si++) {
          var st = (sbtns[si].textContent || '').trim();
          // 精确 1 个封印：中文 1/一、西语 1 sello、英语 1 seal
          if (/带着\s*[1一]\s*个封印唤醒|despertar con\s*1\s*sello|awaken with\s*1\s*seal/i.test(st)) oneSealBtn = sbtns[si];
          // 0 封印（次选）
          else if (/不加封印唤醒|despertar sin sellos|awaken without seals|despertar sin sello/i.test(st)) noSealBtn = sbtns[si];
          else if (/以后再说|más tarde|later|esc$/i.test(st)) laterSeal = sbtns[si];
        }
        var sealBtn = oneSealBtn || noSealBtn;
        if (sealBtn) {
          var sealLabel = oneSealBtn ? '1 个封印' : '不加封印';
          pbToastOnce('seal', 8000, '⚔ 封印挑战：已自动' + (oneSealBtn ? '带 1 个封印' : '不加封印') + '唤醒（控 boss 血量）', '#ff9f43');
          try { sealBtn.click(); } catch (e) {}
          return;
        } else if (laterSeal && /挑战封印|seal/i.test(sealTxt)) {
          // 无可保封印状态 → 跳过
          pbToastOnce('sealSkip', 5000, '⚔ 封印挑战：无可保封印，自动跳过', '#8d99ae');
          try { laterSeal.click(); } catch (e) {}
          return;
        }
      }
      var laterBtn = null;
      try { laterBtn = mEl.querySelector('.fu-actions .btn, .dj-acts .btn.ghost'); } catch (e) {}
      if (laterBtn && /以后再说|más tarde|later/i.test((laterBtn.textContent || '').trim())) {
        pbToastOnce('fuExit', 5000, '🥋 挑战弹窗，已自动点"以后再说"', '#a35cff');
        try { laterBtn.click(); } catch (e) {}
        return;
      }
      // c) 裂隙遗物弹窗（.rl-wrap）→ 恒选品质最高（与选卡策略无关，不受 usePlan 影响）
      //    卡品质 = .rl-card 的 class r0-r4（r4=神话 legendary > r3 史诗 > r2 稀有 > r1 少见 > r0 普通）。
      //    两阶段：pick 阶段点 .rl-card 选品质最高；若栏位已满进入 replace 阶段（.rl-swap），
      //    再把旧遗物里品质最低的替换掉。全都按 r 数字选，语言无关。
      var rlWrap = null;
      try { rlWrap = mEl.querySelector('.rl-wrap'); } catch (e) {}
      if (rlWrap) {
        // v2.7.5：遗物选择独立于选卡——恒按品质 r0-r4，不受 usePlan(方案/收藏)影响。
        // 选卡的策略层（方案>收藏>品质）不作用于遗物：遗物只看品质最高。
        function rlTier(el) {
          var m = /\br([0-4])\b/.exec(el.className || '');
          return m ? +m[1] : -1;
        }
        // replace 阶段：标题变成"¿Cuál sustituye...?"，.rl-swap 是已有遗物 → 点品质最低的换掉
        var swaps = [].slice.call(rlWrap.querySelectorAll('.rl-card.rl-swap'));
        if (swaps.length) {
          var worst = swaps[0], wt = rlTier(worst);
          for (var wi = 1; wi < swaps.length; wi++) { var tt = rlTier(swaps[wi]); if (tt < wt) { worst = swaps[wi]; wt = tt; } }
          pbToastOnce('relicReplace', 5000, '💎 遗物栏已满：替换掉品质最低的（r' + wt + '）', '#a35cff');
          try { worst.click(); } catch (e) {}
          return;
        }
        // pick 阶段：.rl-cards .rl-card（非 swap）→ 点品质最高的
        var cards = [].slice.call(rlWrap.querySelectorAll('.rl-cards .rl-card'));
        var best = null, bt = -1;
        for (var ci = 0; ci < cards.length; ci++) { var ct2 = rlTier(cards[ci]); if (ct2 > bt) { best = cards[ci]; bt = ct2; } }
        if (best) {
          pbToastOnce('relicPick', 5000, '💎 裂纹遗物：已选品质最高（r' + bt + '）', '#a35cff');
          try { best.click(); } catch (e) {}
          return;
        }
      }
    }
    inCasino = false;
    for (mi = 0; mi < modals.length; mi++) {
      try { if (modals[mi].querySelector('.sl-cab, .sl-lever, .sl-logo, .sl-window')) { inCasino = true; break; } } catch (e) {}
    }

    // 1) 选择弹窗（升级三选一 / 百变怪复制 / 祭坛祝福等 cards 卡片）→ 自动选：
    //    品质优先作用于两类卡：.card.offer（升级卡，品质在 .top .rar 文本，5 档）和
    //    .card.mini（百变怪复制卡，品质在 --rc: var(--rN) 变量，r0-r4 同 5 档）。
    //    "已满"卡（.kind=已满/Máx. 或 opacity 0.45）自动跳过降级，全满按 Esc。
    //    融合/契约等弹窗（品质无法解析）fall through 按序号选。
    //    兜底链：按目标按数字键（有 .key 时）→ 无效则点目标卡 → 仍失败按 Esc。
    // v2.7.6 重抽/放逐（bot.js autoReroll/autoBanish 的 DOM 复刻）：
    //   源码 showLevelUp：.actions 里 reroll(.btn.blue.small "Refrescar")、banish(.btn.red.small "Desterrar")。
    //   放逐要先点红按钮进入 banning 模式 → 点卡选中 → 再点红按钮确认（游戏 onclick: r&&a>=0?o(a):l()）。
    if (settings.autoPick && (settings.autoReroll || settings.autoBanish) &&
        modal.querySelector('.cards .card.offer')) {
      try {
        var now = performance.now();
        var acts = modal.querySelector('.actions');
        var btns = acts ? Array.prototype.slice.call(acts.querySelectorAll('button')) : [];
        var rerollBtn = btns.find(function (b) { return !b.disabled && /Refrescar|刷新|重抽|reroll/i.test(b.textContent || ''); });
        var banishBtn = btns.find(function (b) { return !b.disabled && b.style.display !== 'none' && /Desterrar|放逐|banish/i.test(b.textContent || ''); });
        var ocards = Array.prototype.slice.call(modal.querySelectorAll('.cards .card.offer'));
        var seen = window.__pbSeenCards || (window.__pbSeenCards = {});
        var allJunk = ocards.length > 0, junkIdx = -1, junkKey = '';
        for (var oi = 0; oi < ocards.length; oi++) {
          var oc = ocards[oi];
          var rarEl2 = oc.querySelector('.top .rar');
          var tr = rarityTier(rarEl2 ? rarEl2.textContent : ''); if (tr == null) tr = -1;
          var planned2 = oc.classList.contains('bp-on') || oc.querySelector('.bp-badge, .fh-line.planned');
          var h3 = oc.querySelector('.bd h3');
          var cname = h3 ? (h3.textContent || '').trim() : 'c' + oi;
          var ckey = cname + '|' + tr;
          seen[ckey] = (seen[ckey] || 0) + 1;
          var junk = tr <= 0 && !planned2; // 普通及以下 + 不在方案 = 垃圾（招式卡 rar 无品质档→tr=-1 不算垃圾）
          if (!junk) allJunk = false;
          if (junk && seen[ckey] >= 3 && junkIdx < 0) { junkIdx = oi; junkKey = cname; }
        }
        if (settings.autoBanish && banishBtn && junkIdx >= 0 && now - lastBanish > 800) {
          lastBanish = now;
          var bCard = ocards[junkIdx], bBtn = banishBtn;
          try { bBtn.click(); } catch (e) {}                       // 进入/退出 banning 模式
          setTimeout(function () { try { bCard.click(); } catch (e) {} }, 100);  // 选中卡
          setTimeout(function () { try { bBtn.click(); } catch (e) {} }, 220);  // 确认放逐
          pbToastOnce('banish', 5000, '🗑 放逐重复垃圾卡：' + junkKey, '#ff6b6b');
          return;
        }
        if (settings.autoReroll && rerollBtn && allJunk && seen && now - lastReroll > 800) {
          lastReroll = now;
          try { rerollBtn.click(); } catch (e) {}
          pbToastOnce('reroll', 5000, '🔄 三张全垃圾，自动重抽', '#3aa0ff');
          return;
        }
      } catch (e) {}
    }
    if (settings.autoPick && modal.querySelector('.cards .card')) {
      var cards = modal.querySelectorAll('.cards .card');
      pickRetry++;
      var pref = Math.min(4, Math.max(1, Math.round(+settings.interactPick || 1))) - 1;
      var qualityCapable = !!modal.querySelector('.cards .card.offer, .cards .card.mini');
      var target = 0;
      if (settings.pickMode === 'quality' && qualityCapable) {
        // v2.5.0 技能优先：开局技能栏没满时，升级弹窗会提供"新招式"卡（.rar 显示
        // 招式/Movimiento 等非品质词——游戏规则：技能栏满后不再提供新招式，只给升级）。
        // 出现即优先选它；不再出现（=技能已满）自动恢复品质优先，无需自己数格子。
        // 语言无关判定：.offer 卡的 .rar 文本非空且解析不出品质档 = 新招式卡。
        var moveIdx = -1;
        if (settings.skillFirst) {
          for (var sq = 0; sq < cards.length; sq++) {
            var sc = cards[sq];
            if (!sc.classList.contains('offer') || cardFull(sc)) continue;
            var sr = null;
            try { sr = sc.querySelector('.top .rar'); } catch (e) {}
            var st = sr ? (sr.textContent || '').trim() : '';
            if (st && rarityTier(st) == null) { moveIdx = sq; break; }
          }
        }
        if (moveIdx >= 0) {
          target = moveIdx;
          if (pickRetry === 1) pbToastOnce('skillFirst' + Math.floor(performance.now() / 5000), 1800, '🎯 技能优先：选新招式（技能栏未满）', '#3a8cff');
        } else {
          var bestScore = -1, ties = [];
          var fullCount = 0, scoreCount = 0;
          for (var q = 0; q < cards.length; q++) {
            var card = cards[q];
            var isOffer = card.classList.contains('offer');
            var isMini = card.classList.contains('mini');
            if (!isOffer && !isMini) continue; // 融合/契约等非品质卡不计
            if (cardFull(card)) { fullCount++; continue; }   // 已满卡跳过（自动降级）
            var tier = null;
            if (isOffer) {
              var rarEl = null;
              try { rarEl = card.querySelector('.top .rar'); } catch (e) {}
              tier = rarityTier(rarEl ? rarEl.textContent : '');
              if (tier == null) { // .rar 缺失/新招式卡 → 扫 .top 全文兜底
                var topEl = null;
                try { topEl = card.querySelector('.top'); } catch (e) {}
                tier = rarityTier(topEl ? topEl.textContent : '');
              }
            } else { // mini 卡：--rc: var(--rN) → N 即档位（r0 普通 ... r4 传说）
              var rc = card.style.getPropertyValue('--rc') || '';
              var mRC = rc.match(/--r(\d)/);
              tier = mRC ? (+mRC[1] + 1) : null;
            }
            if (tier == null) tier = -1;
            // v2.7.4 三层：方案(20000) > 收藏(10000) > 品质(tier)。
            // 游戏 0.11.5 已在 offer 卡上标好 DOM（buildplan.js ex/Wl）：
            //   .bp-on         = 卡跟你的 Build Plan 有关（方案内/ ingredient / 收藏）
            //   .bp-badge.fav  = 收藏招式（Favorito · pct%，玩家精心设的亲和度）
            //   .bp-badge      = 方案内（"En tu plan" / "Unión de tu plan"）
            //   .fh-line.planned = 升级路线在计划里
            // 与 bot.js:861-863 同构（inPlan 20000 / isFav 10000 / score 品质）。
            var bonus = 0;
            if (settings.usePlan) {
              var favBadge = null, planBadge = null, plannedLine = null;
              try { favBadge = card.querySelector('.bp-badge.fav'); } catch (e) {}
              try { planBadge = card.querySelector('.bp-badge'); } catch (e) {}
              try { plannedLine = card.querySelector('.fh-line.planned'); } catch (e) {}
              if (card.classList.contains('bp-on') || planBadge || plannedLine) bonus = 20000;
              if (favBadge) bonus = Math.max(bonus, 10000) + 500; // 收藏在方案卡里也最优先
            }
            var score = tier + bonus;
            scoreCount++;
            if (score > bestScore) { bestScore = score; ties = [q]; }
            else if (score === bestScore) ties.push(q);
          }
          if (scoreCount === 0 && fullCount > 0) {
            // 全部已满 → Esc 关闭（点了也无效）
            fire(KEY.esc, 'keydown'); fire(KEY.esc, 'keyup');
            pickRetry = 0;
            return;
          }
          target = ties.length ? (pref < ties.length ? ties[pref] : ties[0]) : 0;
        }
      } else {
        target = Math.min(cards.length - 1, pref);
      }
      // mini 卡（百变怪复制等）无数字键，直接点卡；offer 卡优先数字键（更快）
      var useKey = !!cards[target].querySelector('.key');
      if (pickRetry === 1) {
        if (useKey) fireDigit(target + 1);
        else { try { cards[target].click(); } catch (e) {} }
        // 选择日志：品质 + 卡名（颜色用卡片自身品质色 --rc）
        var pickCard = cards[target];
        var pickRar = pickCard.querySelector('.top .rar') || pickCard.querySelector('.top .kind');
        var pickName = pickCard.querySelector('.bd h3');
        var pickColor = pickCard.style.getPropertyValue('--rc') || '#3fd769';
        var rcTier = (pickColor.match(/--r(\d)/) || [])[1];
        var rarName = pickRar ? pickRar.textContent : (rcTier ? ['普通', '少见', '稀有', '史诗', '传说'][+rcTier] || '' : '');
        pbToastOnce('pick' + Math.floor(performance.now() / 1000), 900,
          '自动选：' + (rarName || '奖励') + ' · ' + (pickName ? pickName.textContent : '未知'), pickColor.trim());
      } else if (pickRetry === 2) {
        try { if (cards[target] && cards[target].click) cards[target].click(); } catch (e) {}
      } else if (pickRetry >= 3) {
        try { if (cards[target] && cards[target].click) cards[target].click(); } catch (e) {}
      } else if (pickRetry >= 3) {
        fire(KEY.esc, 'keydown'); fire(KEY.esc, 'keyup'); // 最终兜底 Esc
        pickRetry = 0;
        // 弹窗选不了（多为 E 交互弹窗、人还在触发区）→ E 间隔翻倍退避，上限 60s
        var nb = interactBackoff ? interactBackoff * 2 : 3000;
        if (nb > 60000) nb = 60000;
        if (nb !== interactBackoff) console.log('[PokéBonk AFK] E 弹窗卡死，交互间隔延长至', Math.round((num(settings.interactEvery, 1500) + nb) / 100) / 10 + 's');
        interactBackoff = nb;
        lastBackoffAt = performance.now();
      }
      return;
    }
    pickRetry = 0;

    // 2) 暂停界面 → 点"继续"（多语言文本匹配；比 Esc 稳，Esc 在部分界面是返回）
    if (settings.autoUnpause) {
      var resume = findResumeButton(modal);
      if (resume) {
        pbToastOnce('resume', 5000, '▶ 检测到暂停，已自动继续', '#3fd769');
        try { resume.click(); } catch (e) {}
        return;
      }
    }

    // 3) 结算界面（死亡/胜利）→ 点"再来一次"
    if (settings.autoRestart) {
      var rb = findRestartButton();
      if (rb) {
        pbToastOnce('restart', 5000, '↺ 结算完成，自动再来一次', '#ffd23f');
        try { rb.click(); } catch (e) {}
      }
    }

    // 4) 断线界面（body>.loading 下的"重试"按钮）→ 自动重连
    if (settings.autoReconnect) {
      var lbtns = null;
      try { lbtns = document.querySelectorAll('.loading button'); } catch (e) {}
      if (lbtns) {
        for (var k = 0; k < lbtns.length; k++) {
          var lt = (lbtns[k].textContent || '').trim().toLowerCase();
          if (lt.indexOf('重试') !== -1 || lt.indexOf('reintentar') !== -1 || lt.indexOf('retry') !== -1 || lt.indexOf('reconnect') !== -1) {
            try { lbtns[k].click(); } catch (e) {}
            break;
          }
        }
      }
    }
  }

  function tick(now) {
    if (!settings.enabled) return;
    now = now || performance.now();
    if (now - lastTick < 40) return;
    lastTick = now;

    // ---- 手动接管：用户按着 WASD/空格/Shift 期间，脚本不派发任何按键 ----
    if (manualOverride()) {
      updateStatus();
      return;
    }

    // ---- 自动寻路检测：多选点位按优先级排队，可见即导航 ----
    var navActive = false, navDir = null, navText = '';
    // v2.7.6 bossAt3：区域倒计时 < 3:00 时，把守护者/挑战祭坛标签提到寻路队首
    try {
      if (settings.bossAt3 && !hudVisible('.bossbar')) {
        var tm = (/(\d+):(\d\d)/.exec(hudText('.timer')) || []);
        var secs = tm.length ? (+tm[1] * 60 + +tm[2]) : 9999;
        if (secs > 0 && secs <= 180) {
          var gl = document.querySelectorAll('.wlabel');
          var guard = null, gd = 1e9, gcx = window.innerWidth / 2, gcy = window.innerHeight / 2;
          for (var gi = 0; gi < gl.length; gi++) {
            var gtx = gl[gi].textContent || '';
            if (!/守护者|召唤|挑战|Dominante|guardian|summon|desafío/i.test(gtx)) continue;
            if (gl[gi].style.display === 'none') continue;
            var gx = parseFloat(gl[gi].style.left), gy = parseFloat(gl[gi].style.top);
            if (!isFinite(gx) || !isFinite(gy)) continue;
            var gdd = Math.hypot(gx - gcx, gy - gcy);
            if (gdd < gd) { gd = gdd; guard = { x: gx, y: gy, text: gtx.replace(/\s+/g, ' ').slice(0, 24) }; }
          }
          if (guard) { navTarget = guard; lastNavSeen = now; }
        }
      }
    } catch (e) {}
    if (settings.navMode === 'safe') {
      try {
        var cx = window.innerWidth / 2, cy = window.innerHeight / 2;
        var labels = document.querySelectorAll('.wlabel');
        // 按优先级顺序（navOrder）遍历启用的点位类型，第一个有可见标签的类型即目标；
        // 同类型多个标签取离屏幕中心最近
        var order = settings.navOrder || [];
        var items = settings.navItems || {};
        for (var oi = 0; oi < order.length; oi++) {
          var key = order[oi];
          if (!items[key]) continue;
          var def = NAV_DEFS_BY_KEY[key];
          if (!def) continue;
          var best = null, bestD = 1e9;
          for (var li = 0; li < labels.length; li++) {
            var lb = labels[li];
            if (lb.style.display === 'none') continue;
            var op = parseFloat(lb.style.opacity);
            if (isFinite(op) && op < 0.15) continue;
            if (!navLabelMatch(lb, def)) continue;
            var lx = parseFloat(lb.style.left), ly = parseFloat(lb.style.top);
            if (!isFinite(lx) || !isFinite(ly)) continue;
            var d = Math.hypot(lx - cx, ly - cy);
            if (d < bestD) { bestD = d; best = { x: lx, y: ly, text: navTargetText(lb, def) }; }
          }
          if (best) { navTarget = best; lastNavSeen = now; break; } // 高优先级可见即选，排队语义
        }
        if (navTarget && now - lastNavSeen > 1200) navTarget = null; // 点位消失（已交互/走远）1.2s 后恢复
        // 兜底：白名单没匹配到 → 追踪任意可见可交互标签（排除要花钱的 ₽ 点位）
        if (!navTarget && settings.navAll) {
          var bd = null, bdD = 1e9;
          for (var bj = 0; bj < labels.length; bj++) {
            var bl = labels[bj];
            if (bl.style.display === 'none') continue;
            var bop = parseFloat(bl.style.opacity);
            if (isFinite(bop) && bop < 0.15) continue;
            var btx = bl.textContent || '';
            if (btx.indexOf('₽') !== -1) continue; // 老虎机/付费宝箱排除
            var bx = parseFloat(bl.style.left), by = parseFloat(bl.style.top);
            if (!isFinite(bx) || !isFinite(by)) continue;
            var bdd = Math.hypot(bx - cx, by - cy);
            if (bdd < bdD) { bdD = bdd; bd = { x: bx, y: by, text: btx.replace(/\s+/g, ' ').slice(0, 24) }; }
          }
          if (bd) { navTarget = bd; lastNavSeen = now; }
        }
      } catch (e) {}
      navActive = !!navTarget;
      if (navActive) {
        var dx = navTarget.x - cx, dy = navTarget.y - cy;
        var dead = 44; // 屏幕像素死区
        var dCenter = Math.hypot(dx, dy);
        // 黑名单：放弃过的标签位置（±60px 内）本轮不再选中，防止"到达→放弃→再选中"死循环
        for (var bl2 = navBlacklist.length - 1; bl2 >= 0; bl2--) {
          if (now - navBlacklist[bl2].at > 20000) { navBlacklist.splice(bl2, 1); continue; } // 20s 后解禁
          if (Math.hypot(navTarget.x - navBlacklist[bl2].x, navTarget.y - navBlacklist[bl2].y) < 60) {
            navTarget = null;
            break;
          }
        }
      }
      navActive = !!navTarget;
      if (navActive) {
        var dx = navTarget.x - cx, dy = navTarget.y - cy;
        var dead = 44; // 屏幕像素死区
        var dCenter = Math.hypot(dx, dy);
        if (dCenter < 70) {
          // 已到达点位（标签贴近屏幕中心）：站定不动，交给 E 定时拾取/激活；
          // 否则死区边缘抖动导致方向乱切 = 原地乱走
          navDir = null;
          if (!navArrivedAt) navArrivedAt = now;
          if (now - navArrivedAt > 6000) { // 6s 未交互完成 → 拉黑该位置并放弃
            navBlacklist.push({ x: navTarget.x, y: navTarget.y, at: now });
            navTarget = null;
          }
        } else {
          navArrivedAt = 0;
          navDir = {
            a: dx < -dead, d: dx > dead,
            w: dy < -dead, s: dy > dead
          };
        }
        if (navTarget !== null && !navWasActive) pbToastOnce('nav', 3000, '🧭 发现可交互点位，寻路前往：' + navTarget.text, '#36c96a');
      } else {
        navArrivedAt = 0;
        if (navWasActive) pbToastOnce('navDone', 3000, '🧭 点位交互完成，恢复转圈策略', '#3fd769');
      }
      navWasActive = navActive;
    } else {
      navTarget = null; navWasActive = false;
    }
    navActiveState = navActive;
    navTextState = navActive && navTarget ? navTarget.text : '';

    // ---- 地图标记追踪（最高优先级）：.compass.mkpin = 用户在 Tab 地图放的标记 ----
    pinActive = false; pinDir = null; pinDist = ''; pinKind = '';
    try {
      var pins = document.querySelectorAll('.compass.mkpin');
      for (var pi = 0; pi < pins.length; pi++) {
        var pin = pins[pi];
        if (pin.style.display === 'none') continue;
        var ptip = pin.querySelector('.cp-tip');
        var prot = parseFloat((ptip && ptip.style.transform || '').replace('rotate(', '').replace('rad)', ''));
        if (!isFinite(prot)) continue;
        pinKind = pin.dataset.k || '标记';
        var pdEl = pin.querySelector('.cp-d');
        pinDist = (pdEl && pdEl.textContent || '').trim();
        pinDir = dirFromAngle((prot - Math.PI / 2) * 180 / Math.PI);
        pinActive = true;
        break;
      }
    } catch (e) {}
    if (pinActive && !wasPinActive) pbToastOnce('pinEnter', 3000, '📍 前往地图标记：' + (pinKind || '目标') + (pinDist ? '（' + pinDist + '）' : ''), '#ffd23a');
    if (!pinActive && wasPinActive) pbToastOnce('pinExit', 3000, '📍 到达地图标记，恢复转圈策略', '#ffd23a');
    wasPinActive = pinActive;

    // ---- 捕捉追捕检测（双源）----
    //   a) 罗盘指向 capture 色 marker = 有**已虚弱**精灵等待捕捉（近距离，prompt 可扔球）
    //   b) 小地图青色环 = **未虚弱**的可捕捉目标（蛋/野生精灵等，60m 全径，超范围钳到边缘）
    //   追捕时朝目标方向走；未虚弱目标不停攻击（打残它触发 weakened）；靠近后扔球。
    var catchDirActive = false, catchSource = '';
    try {
      var comp = document.querySelector('.compass');
      if (comp && comp.style.display !== 'none' &&
          typeof comp.dataset.k === 'string' &&
          comp.dataset.k.lastIndexOf(CATCH_COLOR) === comp.dataset.k.length - CATCH_COLOR.length) {
        compassVisibleStreak++; // 连续可见计数：游戏帧会闪断重置 display，单次可见是竞态噪声
        if (compassVisibleStreak >= 2) {
          var tip = comp.querySelector('.cp-tip');
          var rot = parseFloat((tip && tip.style.transform || '').replace('rotate(', '').replace('rad)', ''));
          if (isFinite(rot)) {
            var dir = dirFromAngle((rot - Math.PI / 2) * 180 / Math.PI);
            var dEl = comp.querySelector('.cp-d');
            catchDir = dir; catchDist = (dEl ? dEl.textContent : '').trim();
            catchDirActive = true; catchSource = 'compass';
            lastCatchSeen = now;
          }
        }
      } else {
        compassVisibleStreak = 0;
      }
    } catch (e) {}
    if (!catchDirActive && settings.catchPriority) { // 罗盘无信号 → 小地图找青色捕捉环
      var mmR = mmFindCapture();
      if (mmR) {
        catchDir = dirFromAngle(mmR.deg);
        catchDist = mmR.dist + '米';
        catchDirActive = true; catchSource = 'mm';
        lastCatchSeen = now;
      }
    }
    // 停攻击仅针对"已虚弱等球"的罗盘追捕（防误杀其他怪）；小地图追捕继续攻击（打残目标触发 weakened）
    catchMode = settings.catchPriority && catchDirActive;
    if (catchMode) {
      // 罗盘可见时：记录最后方向与剩余距离（"48 米" → 米数），供信号消失后延续追捕
      catchMemory = { dir: catchDir, distLeft: parseMeters(catchDist), at: now };
    } else if (catchMemory && settings.catchPriority && now - catchMemory.at < 10000 && catchMemory.distLeft > 2) {
      // 罗盘消失（目标进入屏幕后 HUD 常会消失）：沿最后方向延续追捕，最长 10 秒或剩余距离走完；
      // 期间若 prompt"[E] 投掷精灵球"亮起（真正进入 E 范围）会在 E 分支处理
      var movedM = (now - catchMemory.at) / 1000 * 6; // 估算速度 6m/s
      if (movedM < catchMemory.distLeft) {
        catchDir = catchMemory.dir;
        catchDist = Math.max(1, Math.round(catchMemory.distLeft - movedM)) + '米(延续)';
        catchMode = true;
        catchSource = 'memory';
        pbToastOnce('catchMemory', 4000, '🎯 HUD 消失，按最后方向延续追捕（' + catchDist + '）', '#36c96a');
      } else {
        catchMemory = null; // 距离走完仍未捕获 → 放弃
      }
    } else if (catchMemory && (now - catchMemory.at >= 10000)) {
      catchMemory = null; // 10 秒超时放弃
    }
    if (catchMode && !wasCatchMode) pbToastOnce('catchEnter', 3000, '🎯 发现可捕捉目标，追捕中' + (catchDist ? '（' + catchDist + '）' : '') + (catchSource === 'mm' ? ' · 保持攻击打残它' : ''), '#36c96a');
    if (!catchMode && wasCatchMode) pbToastOnce('catchExit', 3000, '捕捉结束，恢复转圈策略', '#3fd769');
    wasCatchMode = catchMode;


    var seq = settings.dir === 'ccw' ? SEQ_CCW : SEQ_CW;
    var basePhaseMs = Math.max(80, num(settings.phaseMs, 1000));
    var springActive = settings.circleMode === 'spring';

    // ---- 弹簧绕圈：漂移方向相位加权（同向 ×2.5 / 反向 ×0.4 → 圈心缓慢漂移扫图），
    //      卡墙检测（小地图画面 0.8s 无变化×2 次 = 顶着墙）→ 自动轮换漂移方向；
    //      12s 无卡墙也定期轮换；导航/追捕/标记接管时冻结相位推进。 ----
    var DRIFT_AXES = ['n', 'e', 's', 'w'];
    var DRIFT_NAMES = { n: '上', e: '右', s: '下', w: '左' };
    if (springActive) {
      if (now - lastDriftChange > DRIFT_PERIOD) {
        driftIdx = (driftIdx + 1) % 4;
        lastDriftChange = now;
        wallHits = 0;
      }
      if (now - lastWallCheck > 800) {
        lastWallCheck = now;
        // 转向后 3s 冷却：贴新方向正常移动的画面变化期不判墙
        if (now - lastDriftChange > 3000) {
          var sum = mmChecksum();
          if (sum >= 0) {
            if (sum === lastChecksum) wallHits++; else wallHits = 0;
            lastChecksum = sum;
            if (wallHits >= 3) { // 连续 3 次静止（2.4s）才判碰壁，画面抖动不触发
              driftIdx = (driftIdx + 1) % 4;
              wallHits = 0;
              lastDriftChange = now;
              pbToastOnce('wall' + driftIdx + Math.floor(now / 30000), 8000, '🧱 疑似碰壁，弹簧漂移已转向' + DRIFT_NAMES[DRIFT_AXES[driftIdx]], '#a35cff');
            }
          }
        }
      }
      // 导航/追捕/标记接管移动时冻结相位推进（恢复后从原相位继续）
      if (pinActive || catchMode || navActive) lastPhaseAt = now;
      else if (now - lastPhaseAt >= curPhaseDur) {
        lastPhaseAt += curPhaseDur;
        springPhase = (springPhase + 1) % 8;
        curPhaseDur = basePhaseMs * phaseWeight(springPhase, DRIFT_AXES[driftIdx], settings.dir === 'ccw');
      }
    }
    var phase = springActive ? springPhase : Math.floor((now - startedAt) / basePhaseMs) % seq.length;
    var phaseMs = springActive ? curPhaseDur : basePhaseMs;

    // ---- v2.7.6 深度决策：每 tick 复用 3s 缓存的存档快照 + 实时 HUD ----
    var deep = { g: null, a: null, flee: false, fleeDir: null, huntDir: null, ultOk: false, formOk: false, hpR: 1, bossOn: false, bossDir: null, bossRush: false };
    try {
      deep.g = readGameSave(now);
      // v2.8.2 存档新鲜度：陈旧存档(>30s未写)或坐标越界(>160m)视为无效，禁用所有存档寻路
      deep.saveFresh = !!(deep.g && deep.g.saveAt && (Date.now() - deep.g.saveAt < 30000) && deep.g.pos &&
        Math.hypot(deep.g.pos[0], deep.g.pos[1]) < 160);
      deep.a = analyzeSave(deep.g, now);
      var hpTxt = hudText('.bar.hpbar b');
      var hpNow = parseFloat(hpTxt);
      var hpMax = deep.g && deep.g.maxHp ? deep.g.maxHp : 0;
      deep.hpR = (hpNow > 0 && hpMax > 0) ? (hpNow / hpMax) : (deep.g && deep.g.hp != null ? deep.g.hp : 1);
      deep.bossOn = hudVisible('.bossbar');
      var fleeAt = (deep.bossOn ? Math.max(num(settings.fleeHp, 30), 45) : num(settings.fleeHp, 30)) / 100;
      deep.flee = !!(settings.smartFlee && deep.saveFresh && hpNow > 0 && deep.hpR < fleeAt && deep.a.near10 > 0);
      if (deep.flee) {
        if (deep.a.heal) deep.fleeDir = worldToKeys(deep.g, deep.a.heal.x, deep.a.heal.z, now);
        else deep.fleeDir = worldToKeys(deep.g, deep.g.pos[0] * 2, deep.g.pos[1] * 2, now);
      }
      var ultP = hudNum('.ult-ring', '--p', -1);
      var ultReady = ultP < 0 ? !!(deep.g && deep.g.ultCharge >= 1) : (ultP >= 99 || ultP >= 0.99);
      deep.ultOk = !!(ultReady && deep.a.near10 >= num(settings.ultMin, 12));
      var fmP = hudNum('.fm-ring', '--p', 0);
      deep.formOk = !!(hudVisible('.formm') && deep.bossOn && (fmP >= 99 || fmP >= 0.99 || (deep.g && deep.g.formsCharges > 0)));
      deep.huntDir = (settings.hunt && deep.saveFresh && deep.a.hunt) ? worldToKeys(deep.g, deep.a.hunt.x, deep.a.hunt.z, now) : null;
      // v2.7.7 智能捕捉：HUD 无信号时，存档里捕捉率够高的怪作为补充目标（主动去打残它）
      deep.catchDir = (!catchMode && settings.smartCatch && deep.saveFresh && deep.a.catchWorthy)
        ? worldToKeys(deep.g, deep.a.catchWorthy.x, deep.a.catchWorthy.z, now) : null;
      // v2.7.7 精准拾取：存档里价值最高的球（屏幕外也能追）；缺钱时 coin 权重已在 analyzeSave 翻倍
      deep.pickDir = (settings.smartPick && deep.saveFresh && deep.a.pick && deep.a.pick.d2 > 25)
        ? worldToKeys(deep.g, deep.a.pick.x, deep.a.pick.z, now) : null;
      // v2.8.0 主动开boss：区域倒计时<=4分钟(读实时 .timer)/最终关 且 boss 未召唤 → 朝存档 boss 坐标走
      //   存档 stageTime 15s 才写一次、开局读到的是上局残留，故以实时 .timer 为准，stageTime 仅兜底。
      var ztm = /(\d+):(\d\d)/.exec(hudText('.timer'));
      var zRemain = ztm ? (+ztm[1] * 60 + +ztm[2]) : 9999;
      var zStage = deep.g && deep.g.stageTime != null ? deep.g.stageTime : -1;
      var zFinal = (function(){ try { return /3\s*\/\s*3/.test(hudText('.ht-zone')); } catch(e){ return false; } })();
      var zTimeUp = (zRemain > 0 && zRemain <= 240) || zStage >= 360;
      // v2.8.4 修复：boss 坐标是关卡固定点位（不随时间移动），不依赖存档时间戳新鲜度。
      //   存档 15s 才写一次、挂机时常陈旧，用 saveFresh 一刀切会把 bossRush 整个 gate 死。
      //   改用 bossItem.used 判定"boss 是否已打"。boss 在场(bossOn)时无条件去打；
      //   boss 不在场时到时间窗口(zTimeUp/zFinal)才去召唤——覆盖"打boss"和"开boss"两种场景。
      deep.bossRush = !!(settings.bossRush && deep.g.bossItem && !deep.g.bossItem.used && (deep.bossOn || zTimeUp || zFinal));
      if (deep.bossRush) deep.bossDir = worldToKeys(deep.g, deep.g.bossItem.x, deep.g.bossItem.z, now);
    } catch (e) {}

    // v2.8.1 卡住突围检测（存档 pos 位移）——独立于 mmChecksum 像素方案
    try {
      if (settings.edgeEscape && deep.saveFresh && !deep.bossOn && !catchMode && !pinActive && now - escAt >= 1500) {
        var moved = escPos ? Math.hypot(deep.g.pos[0] - escPos[0], deep.g.pos[1] - escPos[1]) : 99;
        escAt = now; escPos = deep.g.pos.slice();
        escTicks = moved < 0.6 ? escTicks + 1 : 0;
        if (escTicks >= 3) { // 连续 3 次采样(约4.5s)几乎没动 → 卡住
          var ex = deep.g.pos[0], ez = deep.g.pos[1];
          escDir = Math.abs(ex) > Math.abs(ez) ? (ex > 0 ? { a: 1 } : { d: 1 }) : (ez > 0 ? { w: 1 } : { s: 1 });
          escUntil = now + 2600; escTicks = 0;
          driftIdx = (driftIdx + 1) % 4; lastDriftChange = now; wallHits = 0;
          pbToastOnce('esc' + Math.floor(now / 20000), 6000, '🧱 卡住突围：朝地图中心 ' +
            (escDir.a ? '左' : escDir.d ? '右' : escDir.w ? '上' : '下'), '#ff9f43');
        }
      }
    } catch (e) {}

    var want = new Set();
    if (pinActive && pinDir) {
      // 地图标记（最高优先级）：用户手动放置，按方位走过去；保留攻击（路过清怪）
      if (pinDir.w) want.add(KEY.w.code);
      if (pinDir.s) want.add(KEY.s.code);
      if (pinDir.a) want.add(KEY.a.code);
      if (pinDir.d) want.add(KEY.d.code);
    } else if (deep.flee && deep.fleeDir) {
      // v2.7.6 残血逃跑：放下一切，朝回血球/安全方向走（攻击在下方 holdAttacks 停）
      if (deep.fleeDir.w) want.add(KEY.w.code);
      if (deep.fleeDir.s) want.add(KEY.s.code);
      if (deep.fleeDir.a) want.add(KEY.a.code);
      if (deep.fleeDir.d) want.add(KEY.d.code);
    } else if (now < escUntil && escDir) {
      // v2.8.1 卡住突围：朝地图中心走 2.6s
      if (escDir.w) want.add(KEY.w.code); if (escDir.s) want.add(KEY.s.code);
      if (escDir.a) want.add(KEY.a.code); if (escDir.d) want.add(KEY.d.code);
    } else if (deep.bossRush && deep.bossDir) {
      // v2.8.0 主动开boss：boss 未召唤+窗口到，朝存档 boss 点位走，到点 E 交互召唤
      if (deep.bossDir.w) want.add(KEY.w.code);
      if (deep.bossDir.s) want.add(KEY.s.code);
      if (deep.bossDir.a) want.add(KEY.a.code);
      if (deep.bossDir.d) want.add(KEY.d.code);
    } else if (catchMode && catchDir) {
      // 追捕模式：按罗盘方位走向虚弱精灵（覆盖绕圈）；
      // 延续追捕（memory）时沿最后方向走，不停攻击（打残触发虚弱）
      if (catchDir.w) want.add(KEY.w.code);
      if (catchDir.s) want.add(KEY.s.code);
      if (catchDir.a) want.add(KEY.a.code);
      if (catchDir.d) want.add(KEY.d.code);
    } else if (deep.huntDir) {
      // v2.7.6 主动狩猎：存档里发现闪光/精英/宝藏怪（15s 前的坐标），朝它走
      if (deep.huntDir.w) want.add(KEY.w.code);
      if (deep.huntDir.s) want.add(KEY.s.code);
      if (deep.huntDir.a) want.add(KEY.a.code);
      if (deep.huntDir.d) want.add(KEY.d.code);
    } else if (navActive) {
      // 寻路模式：朝标签走；已到达（标签贴屏幕中心）时站定等 E 拾取，不乱按方向键
      if (navDir) {
        if (navDir.w) want.add(KEY.w.code);
        if (navDir.s) want.add(KEY.s.code);
        if (navDir.a) want.add(KEY.a.code);
        if (navDir.d) want.add(KEY.d.code);
      }
    } else if (deep.catchDir) {
      // v2.7.7 智能捕捉补充：存档 capRate 达标的怪，朝它走（保留攻击打残）
      if (deep.catchDir.w) want.add(KEY.w.code);
      if (deep.catchDir.s) want.add(KEY.s.code);
      if (deep.catchDir.a) want.add(KEY.a.code);
      if (deep.catchDir.d) want.add(KEY.d.code);
    } else if (deep.pickDir) {
      // v2.7.7 精准拾取：无标签目标时追存档里价值最高的球（含屏幕外的）
      if (deep.pickDir.w) want.add(KEY.w.code);
      if (deep.pickDir.s) want.add(KEY.s.code);
      if (deep.pickDir.a) want.add(KEY.a.code);
      if (deep.pickDir.d) want.add(KEY.d.code);
    } else {
      seq[phase].forEach(function (d) { want.add(d.code); });
    }
    // 追捕期间停空格/Shift/R 仅限"已虚弱等球"的罗盘追捕（防误杀其他怪）；
    // 小地图追捕（目标未虚弱）不停攻击——攻击正是把目标打残进 weakened 的手段
    var holdAttacks = (catchMode && catchSource === 'compass') || deep.flee;
    if (!holdAttacks && settings.spaceMode === 'hold') {
      want.add(KEY.space.code);
    } else if (!holdAttacks && settings.spaceMode === 'tap' && now - lastSpace >= num(settings.spaceEvery, 400)) {
      lastSpace = now; tap(KEY.space, num(settings.spaceHold, 90), now); want.add(KEY.space.code);
    }
    if (!holdAttacks && settings.shiftMode === 'hold') {
      want.add(KEY.shift.code);
    } else if (!holdAttacks && settings.shiftMode === 'tap' && now - lastShift >= num(settings.shiftEvery, 2000)) {
      lastShift = now; tap(KEY.shift, num(settings.shiftHold, 150), now); want.add(KEY.shift.code);
    }
    // 大招 R：v2.7.6 智能模式——充能满 + 10米内怪数≥ultMin 才放（bot.js autoUlt 复刻）
    if (settings.smartUlt) {
      if (!holdAttacks && settings.ultMode !== 'off' && deep.ultOk && now - lastUlt >= num(settings.ultEvery, 900)) {
        lastUlt = now; tap(KEY.r, num(settings.ultHold, 120), now); want.add(KEY.r.code);
        pbToastOnce('smartUlt', 3000, '⚡ 智能大招：周围 ' + (deep.a ? deep.a.near10 : 0) + ' 只怪，放R', '#3aa0ff');
      }
    } else if (!holdAttacks && settings.ultMode === 'hold') {
      want.add(KEY.r.code);
    } else if (!holdAttacks && settings.ultMode === 'tap' && now - lastUlt >= num(settings.ultEvery, 900)) {
      lastUlt = now; tap(KEY.r, num(settings.ultHold, 120), now); want.add(KEY.r.code);
    }
    // v2.7.6 智能极巨化 F：.fm-ring 充能满 + bossbar 在场才变形（bot.js autoForm 复刻）
    if (settings.smartForm && !holdAttacks && deep.formOk && now - (lastForm || 0) > 4000) {
      lastForm = now;
      tap(KEY.f, 90, now); want.add(KEY.f.code);
      pbToastOnce('smartForm', 3000, '💪 智能极巨化：boss在场，按F变形', '#ff6ab0');
    }
    // v2.7.3 裂缝自动化（DOM 层）：
    //  ① 攒香策略：1-2 香不开、攒着；满 3 香(.inc.fuse) 才按融合键 X 开融合缝。
    //     源码实证 t.hit('KeyX')&&fuseOn → use(!0)，X 是 hit 触发单击即可（长按是 C 的机制，不再用）。
    //  ② 撕裂口生成后，HUD 提示 [E] Ver la Grieta / [E] Elegir... 出现在 .prompt → 停绕圈朝它走，
    //     由下方 E 交互块靠近快按 E 触发弃牌卡（rc-card）。30 秒过期自动放弃。
    var riftPrompt = false;
    try {
      var pEl0 = document.querySelector('#ui .prompt, .prompt');
      if (pEl0 && pEl0.style.display !== 'none') {
        var pt0 = pEl0.textContent || '';
        riftPrompt = /\[E\]\s*(Ver la|Elegir en qué|查看|选择).*(Grieta|grieta|裂缝|裂隙)/i.test(pt0);
      }
      var incEl = document.querySelector('.inc');
      if (incEl && incEl.style.display !== 'none') {
        var pips = incEl.querySelectorAll('.inc-pips .on').length;
        // v2.7.3：只有攒够 3 香且 .fuse 可融合时才开；1-2 香一律攒着不开
        var riftReady = pips >= 3 && incEl.classList.contains('fuse') && !riftPrompt;
        var hasRiftModal = document.querySelector('.rc-card, .rc-modal, .rl-wrap');
        if (settings.rifts && riftReady && !hasRiftModal && !inCasino && now - lastRiftUse > 21000) {
          lastRiftUse = now;
          // 融合键读 kbd.inc-fk（默认 X）——源码 hit 单击即开融合缝，不用长按
          var fkbdEl = incEl.querySelector('kbd.inc-fk') || incEl.querySelector('kbd');
          var incDef = defFromLabel(fkbdEl ? fkbdEl.textContent : '') || KEY.x;
          var incLabel = (fkbdEl ? fkbdEl.textContent : 'X').trim().toUpperCase();
          tap(incDef, 60, now);
          pbToastOnce('riftUse', 6000, '🌀 3 香已满，按 ' + incLabel + ' 开融合裂缝', '#ff9f43');
        }
      }
    } catch (e) {}
    if (settings.rifts && riftPrompt) {
      // 撕裂口提示亮起：朝屏幕中心站定（游戏把交互目标固定在视野前方），交 E 快按交互
      riftSeenAt = now;
      pbToastOnce('riftNear', 4000, '🌀 已到撕裂口，按 E 开场', '#36c96a');
    }

    // 交互 E：拾取/激活/捕捉（无目标时按了无副作用，短间隔探；卡死时自动退避延长）
    // 赌场（老虎机）界面里禁按 E——E 会触发抽奖烧钱
    // 追捕模式："[E] 投掷精灵球"提示可见（精灵进 E 范围）时 350ms 快按扔球
    var promptCatch = false;
    try {
      var pEl = document.querySelector('#ui .prompt, .prompt');
      if (pEl && pEl.style.display !== 'none') {
        var ptxt = pEl.textContent || '';
        promptCatch = ptxt.indexOf('投掷精灵球') !== -1 || /pok[eé]\s* ?ball/i.test(ptxt);
      }
    } catch (e) {}
    if (settings.interactMode === 'tap' && !inCasino) {
      // 每 15 秒未再触发退避 → 间隔减半，逐步恢复正常
      if (interactBackoff > 0 && now - lastBackoffAt > 15000) {
        interactBackoff = Math.floor(interactBackoff / 2);
        lastBackoffAt = now;
      }
      var effEvery = catchMode ? 350 : (riftPrompt ? 450 : ((navActive || pinActive || deep.bossRush) ? 500 : (Math.max(150, num(settings.interactEvery, 1500)) + interactBackoff)));
      if (!catchMode || promptCatch) {
        if (now - lastInteract >= effEvery) {
          lastInteract = now; tap(KEY.e, 60, now); want.add(KEY.e.code);
        }
      }
    }

    // 先处理到期的松开
    for (var i = pendingRelease.length - 1; i >= 0; i--) {
      if (now >= pendingRelease[i].at) {
        var pd = pendingRelease[i].def;
        pendingRelease.splice(i, 1);
        release(pd);
      }
    }
    // 差量同步：多按的松开（点按中等待松开的除外），缺的按下
    var releasing = new Set(pendingRelease.map(function (p) { return p.def.code; }));
    Array.from(held).forEach(function (code) {
      if (!want.has(code) && !releasing.has(code)) {
        var d = DEF_BY_CODE[code]; if (d) release(d);
      }
    });
    want.forEach(function (code) {
      if (!held.has(code)) {
        var d = DEF_BY_CODE[code]; if (d) press(d);
      }
    });

    // 定期重发 keydown，兜底游戏内部清空按键集合（如失焦 clear）
    if (now - lastAssert > 2000) {
      lastAssert = now;
      Array.from(held).forEach(function (code) {
        var d = DEF_BY_CODE[code]; if (d) fire(d, 'keydown', false);
      });
    }

    updateStatus();
  }

  // 悬浮层守护器：暂停自动恢复 + 结算自动重开，独立于挂机开关，每 800ms 检查一次
  setInterval(function () { try { overlayWatcherTick(); } catch (e) {} }, 800);

  /* ---------------- 6. 启停控制 ---------------- */
  function startAutomation() {
    if (settings.enabled) return;
    settings.enabled = true; save();
    startedAt = performance.now();
    lastTick = 0; lastSpace = 0; lastShift = 0; lastUlt = 0; pickRetry = 0; watcherRetry = 0;
    // 弹簧相位重置（从当前相位重新开始）
    springPhase = 0; lastPhaseAt = performance.now(); curPhaseDur = Math.max(80, num(settings.phaseMs, 1000));
    wallHits = 0; lastChecksum = -1; lastWallCheck = 0;
    controllerTick = tick;
    try { if (settings.keepAlive) startKeepAlive(); } catch (e) {}
    setAudioSilenced(true); silenceAllMedia();
    try { syncWorker(); } catch (e) {}
    // setInterval 备用驱动：Worker 失效/被禁时前台节奏不中断（后台仍靠 Worker）
    if (!controllerTimer) {
      controllerTimer = setInterval(function () { try { tick(); } catch (e) {} }, 50);
    }
    updateStatus();
  }
  function stopAutomation() {
    if (!settings.enabled) return;
    settings.enabled = false; save();
    controllerTick = null;
    if (controllerTimer) { clearInterval(controllerTimer); controllerTimer = null; }
    releaseAll();
    // v2.6.4：后台停止 → 保活管线降档保留（防 Chromium 挂起游戏音频）；前台 → 全关。
    stopKeepAlive(true);
    setAudioSilenced(false); restoreAllMedia();
    try {
      // 喂合成 pointerdown + focus，让游戏音频引擎走自己的恢复分支
      var ev = new PointerEvent('pointerdown', { bubbles: true });
      document.dispatchEvent(ev);
      window.dispatchEvent(new Event('focus'));
    } catch (e) {}
    syncWorker();
    updateStatus();
  }
  function toggleAutomation() { settings.enabled ? stopAutomation() : startAutomation(); }

  // 扩展弹窗/外部通过 postMessage 触发启停
  window.addEventListener('message', function (e) {
    var d = e.data;
    if (d && d.__pbafk === 'toggle') toggleAutomation();
  });

  // 快捷键：F8 启停挂机，F9 显隐面板
  window.addEventListener('keydown', function (e) {
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName || '')) return;
    if (e.code === 'F8' && !e.repeat) {
      e.preventDefault(); e.stopPropagation();
      toggleAutomation();
    } else if (e.code === 'F9' && !e.repeat) {
      e.preventDefault(); e.stopPropagation();
      setPanelVisible(!settings.panelVisible);
    }
  }, true);

  // 手动接管检测：用户真实按住 WASD（isTrusted，合成事件不算）→ 挂机让路；
  // 松开 2.5 秒后自动恢复转圈。期间弹窗守护器/选卡照常工作，只暂停移动/攻击按键。
  var MANUAL_KEYS = { KeyW: 1, KeyA: 1, KeyS: 1, KeyD: 1, Space: 1, ShiftLeft: 1, ShiftRight: 1 };
  var manualHeld = new Set();
  var manualLastAt = -1e9; // v2.5.3：页面加载后不残留接管锁（旧值 0 会在加载后 2.5s 内误判手动接管）
  window.addEventListener('keydown', function (e) {
    if (!e.isTrusted || !MANUAL_KEYS[e.code]) return;
    if (manualHeld.size === 0 && settings.enabled) {
      releaseAll(); // 立即松开脚本按住的键，避免和手动操作打架
      pbToastOnce('manual', 5000, '✋ 检测到手动操作，挂机移动已暂停', '#ffc83a');
    }
    manualHeld.add(e.code);
    manualLastAt = performance.now();
  }, true);
  window.addEventListener('keyup', function (e) {
    if (!e.isTrusted || !MANUAL_KEYS[e.code]) return;
    manualHeld.delete(e.code);
    manualLastAt = performance.now();
  }, true);
  window.addEventListener('blur', function () { manualHeld.clear(); }, true);
  function manualOverride() {
    return manualHeld.size > 0 || (performance.now() - manualLastAt < 2500);
  }

  /* ---------------- 7. 控制面板 UI ---------------- */
  var panelEl, statusEl, dotEl, toggleBtn;
  var lastStatusText = '';

  function modeText(m) { return m === 'tap' ? '点按' : (m === 'hold' ? '长按' : '关'); }

  function updateStatus() {
    if (!statusEl) return;
    var txt = settings.enabled
      ? (manualOverride() ? '✋ 手动接管中（松开按键 2.5 秒后恢复挂机）' :
        '运行中 · ' + (settings.dir === 'ccw' ? '逆时针' : '顺时针') +
        (settings.circleMode === 'spring' ? ' · 🌀弹簧(' + (DRIFT_NAMES[DRIFT_AXES[driftIdx]] || '') + '漂)' : ' · 闭合圆') +
        ' · 空格' + modeText(settings.spaceMode) + ' · Shift' + modeText(settings.shiftMode) +
        (settings.smartUlt ? ' · ⚡智能R' : (settings.ultMode === 'off' ? '' : ' · R有就放')) +
        (settings.smartForm ? ' · 💪智能F' : '') +
        (settings.smartFlee ? ' · 🏃残血逃' : '') +
        (settings.hunt ? ' · 🎯狩猎' : '') +
        (settings.autoDifficulty ? ' · ⚔最高难度' : '') +
        (settings.smartPick ? ' · 💎精准拾取' : '') +
        (settings.smartCatch ? ' · 🎯智捕' : '') +
        (settings.interactMode === 'off' ? '' : ' · E拾取') +
        (pinActive ? ' · 📍标记:' + (pinKind || '') + (pinDist || '') : '') +
        (catchMode ? ' · 🎯追捕' + (catchSource === 'mm' ? '(小地图)' : '') + (catchDist || '') : '') +
        (navActiveState ? ' · 🧭寻路:' + navTextState : ''))
      : '已停止 · 按 F8 或点按钮启动';
    if (txt !== lastStatusText) { lastStatusText = txt; statusEl.textContent = txt; }
    if (dotEl) dotEl.className = 'pb-dot' + (settings.enabled ? ' on' : '');
    if (toggleBtn) {
      toggleBtn.textContent = settings.enabled ? '⏹ 停止挂机' : '▶ 启动挂机';
      toggleBtn.className = 'pb-toggle' + (settings.enabled ? ' on' : '');
    }
  }

  function row(labelText, control) {
    var r = document.createElement('div'); r.className = 'pb-row';
    var l = document.createElement('span'); l.textContent = labelText; l.className = 'pb-lb';
    r.appendChild(l); r.appendChild(control);
    return r;
  }
  function checkRow(labelText, key) {
    var wrap = document.createElement('label'); wrap.className = 'pb-row pb-chk';
    var box = document.createElement('input'); box.type = 'checkbox';
    box.checked = !!settings[key];
    box.addEventListener('change', function () { settings[key] = box.checked; save(); });
    var span = document.createElement('span'); span.textContent = labelText;
    wrap.appendChild(box); wrap.appendChild(span);
    return wrap;
  }
  function numRow(labelText, key, min, max, step) {
    var input = document.createElement('input');
    input.type = 'number'; input.className = 'pb-num';
    input.min = min; input.max = max; input.step = step || 10;
    input.value = settings[key];
    input.addEventListener('change', function () {
      var v = +input.value; if (!isFinite(v)) v = DEFAULTS[key];
      v = Math.min(max, Math.max(min, v));
      input.value = v; settings[key] = v; save();
    });
    return row(labelText, input);
  }
  function selRow(labelText, key, opts) {
    var sel = document.createElement('select'); sel.className = 'pb-sel';
    opts.forEach(function (o) {
      var op = document.createElement('option'); op.value = o[0]; op.textContent = o[1]; sel.appendChild(op);
    });
    sel.value = settings[key];
    sel.addEventListener('change', function () { settings[key] = sel.value; save(); updateStatus(); });
    return row(labelText, sel);
  }

  function injectStyles() {
    var css = [
      '#pbafk-panel{position:fixed;z-index:2147483647;top:12px;right:12px;width:238px;',
      'font:12px/1.55 system-ui,"Segoe UI","Microsoft YaHei",sans-serif;color:#e8e8f0;',
      'background:rgba(16,16,26,.93);border:1px solid rgba(255,255,255,.16);',
      'border-radius:12px;box-shadow:0 8px 28px rgba(0,0,0,.5);user-select:none}',
      '#pbafk-panel *{box-sizing:border-box;margin:0}',
      '.pb-head{display:flex;align-items:center;gap:7px;padding:8px 10px;cursor:move;font-weight:700;font-size:12.5px}',
      '.pb-dot{width:9px;height:9px;border-radius:50%;background:#5a5a6a;flex:none}',
      '.pb-dot.on{background:#3fd769;box-shadow:0 0 7px #3fd769}',
      '.pb-title{flex:1;pointer-events:none}',
      '.pb-min{cursor:pointer;border:none;background:rgba(255,255,255,.08);color:#e8e8f0;',
      'width:20px;height:20px;border-radius:6px;line-height:1;font-size:12px}',
      '.pb-body{padding:2px 10px 8px;display:grid;gap:6px;max-height:calc(100vh - 120px);overflow-y:auto;overscroll-behavior:contain}',
      '.pb-sec{border-top:1px solid rgba(255,255,255,.08)}',
      '.pb-sechd{display:flex;align-items:center;justify-content:space-between;padding:7px 10px 3px;cursor:pointer;font-weight:700;font-size:12px;color:#b8b8d0;user-select:none}',
      '.pb-sechd:hover{color:#fff}',
      '.pb-arr{font-style:normal;font-size:10px}',
      '.pb-seccb{display:grid;gap:6px;padding:2px 10px 8px}',
      '.pb-toggle{width:100%;padding:8px;border:none;border-radius:8px;font-weight:800;font-size:13px;',
      'cursor:pointer;background:#2fae4f;color:#fff}',
      '.pb-toggle.on{background:#d64545}',
      '.pb-status{opacity:.72;text-align:center;font-size:11.5px}',
      '.pb-row{display:flex;align-items:center;justify-content:space-between;gap:8px}',
      '.pb-lb{opacity:.85;flex:none}',
      '.pb-sel,.pb-num{background:#22222f;color:#e8e8f0;border:1px solid rgba(255,255,255,.18);',
      'border-radius:6px;padding:3px 5px;font:12px system-ui;width:106px}',
      '.pb-num{width:78px;text-align:right}',
      '.pb-chk{cursor:pointer}',
      '.pb-chk input{accent-color:#2fae4f}',
      '.pb-navlist{display:grid;gap:3px;max-height:132px;overflow-y:auto;border:1px solid rgba(255,255,255,.14);border-radius:6px;padding:4px;background:rgba(0,0,0,.25)}',
      '.pb-navrow{display:flex;align-items:center;gap:5px;font-size:11.5px}',
      '.pb-navrow input{accent-color:#36c96a}',
      '.pb-navnm{flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
      '.pb-navbtn{width:18px;height:16px;flex:none;border:none;border-radius:3px;background:rgba(255,255,255,.1);color:#e8e8f0;font-size:9px;cursor:pointer;padding:0;line-height:1}',
      '.pb-navbtn:hover{background:rgba(255,255,255,.22)}',
      '.pb-tip{padding:6px 10px 9px;opacity:.5;font-size:10.5px;border-top:1px solid rgba(255,255,255,.08)}'
    ].join('');
    var st = document.createElement('style');
    st.textContent = css;
    (document.head || document.documentElement).appendChild(st);
  }

  function setPanelVisible(v) {
    settings.panelVisible = !!v; save();
    if (panelEl) panelEl.style.display = v ? '' : 'none';
  }

  var navListEl = null;
  function renderNavList() {
    if (!navListEl) return;
    navListEl.innerHTML = '';
    var order = settings.navOrder || [];
    order.forEach(function (key) {
      var def = NAV_DEFS_BY_KEY[key];
      if (!def) return;
      var row = document.createElement('div');
      row.className = 'pb-navrow';
      var cb = document.createElement('input');
      cb.type = 'checkbox';
      cb.checked = !!(settings.navItems && settings.navItems[key]);
      cb.addEventListener('change', function () {
        if (!settings.navItems) settings.navItems = {};
        settings.navItems[key] = cb.checked;
        save();
      });
      var nm = document.createElement('span');
      nm.className = 'pb-navnm';
      nm.textContent = def.name;
      nm.title = '勾选追踪，▲▼ 调优先级（越靠上越优先）';
      var up = document.createElement('button');
      up.className = 'pb-navbtn';
      up.textContent = '▲';
      up.addEventListener('click', function () { moveNav(key, -1); });
      var dn = document.createElement('button');
      dn.className = 'pb-navbtn';
      dn.textContent = '▼';
      dn.addEventListener('click', function () { moveNav(key, 1); });
      row.appendChild(cb);
      row.appendChild(nm);
      row.appendChild(up);
      row.appendChild(dn);
      navListEl.appendChild(row);
    });
  }
  function moveNav(key, dir) {
    var arr = settings.navOrder || [];
    var i = arr.indexOf(key), j = i + dir;
    if (i < 0 || j < 0 || j >= arr.length) return;
    arr.splice(i, 1);
    arr.splice(j, 0, key);
    save();
    renderNavList();
  }

  function buildPanel() {
    if (panelEl || !document.body) return;
    injectStyles();

    panelEl = document.createElement('div');
    panelEl.id = 'pbafk-panel';

    var head = document.createElement('div'); head.className = 'pb-head';
    dotEl = document.createElement('span'); dotEl.className = 'pb-dot';
    var title = document.createElement('span'); title.className = 'pb-title'; title.textContent = 'PokéBonk 挂机助手';
    var minBtn = document.createElement('button'); minBtn.className = 'pb-min'; minBtn.textContent = '—';
    minBtn.addEventListener('click', function () {
      var body = panelEl.querySelector('.pb-body');
      var collapsed = body.style.display === 'none';
      body.style.display = collapsed ? '' : 'none';
      settings.collapsed = !collapsed; save();
      minBtn.textContent = collapsed ? '—' : '+';
    });
    head.appendChild(dotEl); head.appendChild(title); head.appendChild(minBtn);

    var body = document.createElement('div'); body.className = 'pb-body';
    if (settings.collapsed) { body.style.display = 'none'; minBtn.textContent = '+'; }

    toggleBtn = document.createElement('button'); toggleBtn.className = 'pb-toggle';
    toggleBtn.addEventListener('click', toggleAutomation);

    statusEl = document.createElement('div'); statusEl.className = 'pb-status';

    body.appendChild(toggleBtn);
    body.appendChild(statusEl);

    // 分组折叠布局：避免配置项过多溢出屏幕，每组可独立展开/收起
    var GROUPS = [
      { key: 'atk', name: '移动与攻击', defOpen: true, build: function (b) {
        b.appendChild(selRow('绕圈模式', 'circleMode', [['spring', '弹簧前进(扫图)'], ['circle', '原地闭合圆']]));
        b.appendChild(selRow('绕圈方向', 'dir', [['cw', '顺时针 ↻'], ['ccw', '逆时针 ↺']]));
        b.appendChild(numRow('圈大小(ms/步)', 'phaseMs', 80, 3000, 10));
        b.appendChild(selRow('空格攻击', 'spaceMode', [['tap', '点按'], ['hold', '长按'], ['off', '关']]));
        b.appendChild(numRow('空格间隔', 'spaceEvery', 100, 5000, 50));
        b.appendChild(selRow('Shift 技能', 'shiftMode', [['tap', '点按'], ['hold', '长按'], ['off', '关']]));
        b.appendChild(numRow('Shift间隔', 'shiftEvery', 300, 10000, 50));
        b.appendChild(selRow('大招 R', 'ultMode', [['tap', '有就放'], ['hold', '长按'], ['off', '关']]));
        b.appendChild(numRow('R间隔', 'ultEvery', 200, 10000, 50));
        b.appendChild(checkRow('智能大招(v2.7.6 怪多才放)', 'smartUlt'));
        b.appendChild(numRow('放R最少怪数', 'ultMin', 1, 60, 1));
        b.appendChild(checkRow('智能极巨化F(v2.7.6 boss在场)', 'smartForm'));
        b.appendChild(checkRow('残血逃跑(v2.7.6 存档后门)', 'smartFlee'));
        b.appendChild(numRow('残血阈值%', 'fleeHp', 5, 80, 5));
      } },
      { key: 'inter', name: '交互 · 捕捉 · 寻路', defOpen: true, build: function (b) {
        b.appendChild(selRow('交互 E', 'interactMode', [['tap', '点按'], ['off', '关']]));
        b.appendChild(numRow('E间隔', 'interactEvery', 150, 5000, 50));
        b.appendChild(checkRow('优先追捕可捕捉目标', 'catchPriority'));
        b.appendChild(checkRow('精准拾取存档球(v2.7.7)', 'smartPick'));
        b.appendChild(checkRow('智能捕捉按捕捉率(v2.7.7)', 'smartCatch'));
        b.appendChild(numRow('金币门槛(0=不限)', 'goldGate', 0, 99999, 500));
        b.appendChild(selRow('自动寻路点位', 'navMode', [['safe', '开启(按下方多选)'], ['off', '关']]));
        navListEl = document.createElement('div');
        navListEl.className = 'pb-navlist';
        b.appendChild(navListEl);
        renderNavList();
      } },
      { key: 'auto', name: '弹窗与自动化', defOpen: false, build: function (b) {
        b.appendChild(selRow('弹窗选择', 'pickMode', [['quality', '品质优先'], ['index', '按序号']]));
        b.appendChild(checkRow('选卡按 方案>收藏>品质(不含遗物)', 'usePlan'));
        b.appendChild(checkRow('技能没满先选新招式', 'skillFirst'));
        b.appendChild(selRow('弹窗选第几项', 'interactPick', [['1', '第 1 项'], ['2', '第 2 项'], ['3', '第 3 项'], ['4', '第 4 项']]));
        b.appendChild(checkRow('主菜单自动开局(v2.7)', 'autoStart'));
        b.appendChild(checkRow('自动选最高解锁难度(v2.7.9)', 'autoDifficulty'));
        b.appendChild(checkRow('攒3香开融合缝+选高质遗物(v2.7.3)', 'rifts'));
        b.appendChild(checkRow('自动选升级(第1项)', 'autoPick'));
        b.appendChild(checkRow('垃圾卡自动重抽(v2.7.6)', 'autoReroll'));
        b.appendChild(numRow('重抽至少留N次', 'keepReroll', 0, 5, 1));
        b.appendChild(checkRow('垃圾卡自动放逐(v2.7.6)', 'autoBanish'));
        b.appendChild(numRow('放逐至少留N次', 'keepBanish', 0, 5, 1));
        b.appendChild(checkRow('主动狩猎闪光/精英(v2.7.6)', 'hunt'));
        b.appendChild(checkRow('卡边自动突围(v2.8.1)', 'edgeEscape'));
        b.appendChild(checkRow('主动开boss/打boss(v2.8.0)', 'bossRush'));
b.appendChild(checkRow('剩3分钟追守护者(v2.7.6)', 'bossAt3'));
        b.appendChild(numRow('刷满N局自动停(0不限)', 'maxRuns', 0, 999, 10));
        b.appendChild(checkRow('自动关闭暂停(点继续)', 'autoUnpause'));
        b.appendChild(checkRow('结算后自动再来一次', 'autoRestart'));
        b.appendChild(checkRow('断线自动点重试', 'autoReconnect'));
        b.appendChild(checkRow('选择日志提示', 'pickLog'));
        b.appendChild(checkRow('后台保活音(近无声)', 'keepAlive'));
      } }
    ];
    var uiGroup = settings.uiGroup || {};
    GROUPS.forEach(function (g) {
      var sec = document.createElement('div'); sec.className = 'pb-sec';
      var hd = document.createElement('div'); hd.className = 'pb-sechd';
      var nm = document.createElement('span'); nm.textContent = g.name;
      var arr = document.createElement('i'); arr.className = 'pb-arr';
      hd.appendChild(nm); hd.appendChild(arr);
      var cnt = document.createElement('div'); cnt.className = 'pb-seccb';
      g.build(cnt);
      var open = uiGroup[g.key] !== undefined ? !!uiGroup[g.key] : !!g.defOpen;
      function apply() {
        cnt.style.display = open ? '' : 'none';
        arr.textContent = open ? '▾' : '▸';
      }
      hd.addEventListener('click', function () {
        open = !open;
        uiGroup[g.key] = open;
        save();
        apply();
      });
      apply();
      sec.appendChild(hd);
      sec.appendChild(cnt);
      body.appendChild(sec);
    });

    var tip = document.createElement('div'); tip.className = 'pb-tip';
    tip.textContent = 'v' + PB_AFK_VERSION + ' · F8 启停 · F9 显隐面板 · 仅 pokebonk.com 生效';
    // v2.5.4：页面加载时 settings.enabled 已持久化为 true → 上次会话在挂机。
    // 旧版只恢复面板显示不重启引擎（controllerTick/timer 没注册）→ 看似运行中实际不动。
    // 这里重置后走完整 startAutomation() 引导引擎。
    if (settings.enabled) { try { settings.enabled = false; startAutomation(); } catch (e) {} }

    panelEl.appendChild(head); panelEl.appendChild(body); panelEl.appendChild(tip);
    document.body.appendChild(panelEl);

    // 面板拖动
    var dragX = 0, dragY = 0, dragging = false;
    head.addEventListener('pointerdown', function (e) {
      if (e.target === minBtn) return;
      dragging = true;
      var rect = panelEl.getBoundingClientRect();
      dragX = e.clientX - rect.left; dragY = e.clientY - rect.top;
      try { head.setPointerCapture(e.pointerId); } catch (err) {}
    });
    head.addEventListener('pointermove', function (e) {
      if (!dragging) return;
      var x = Math.min(window.innerWidth - 60, Math.max(4, e.clientX - dragX));
      var y = Math.min(window.innerHeight - 30, Math.max(4, e.clientY - dragY));
      panelEl.style.left = x + 'px'; panelEl.style.top = y + 'px';
      panelEl.style.right = 'auto';
    });
    head.addEventListener('pointerup', function () {
      if (!dragging) return;
      dragging = false;
      settings.panelX = parseInt(panelEl.style.left, 10) || null;
      settings.panelY = parseInt(panelEl.style.top, 10) || null;
      save();
    });

    if (settings.panelX != null && settings.panelY != null) {
      panelEl.style.left = settings.panelX + 'px';
      panelEl.style.top = settings.panelY + 'px';
      panelEl.style.right = 'auto';
    }
    setPanelVisible(settings.panelVisible !== false);
    updateStatus();
  }

  function whenBody(cb) {
    if (document.body) { cb(); return; }
    document.addEventListener('DOMContentLoaded', cb, { once: true });
    var iv = setInterval(function () {
      if (document.body) { clearInterval(iv); cb(); }
    }, 200);
    setTimeout(function () { clearInterval(iv); }, 30000);
  }
  whenBody(function () {
    try { buildPanel(); } catch (e) { console.warn('[PokéBonk AFK] UI 构建失败:', e); }
  });

  // 断线重连/刷新后自动恢复挂机：上一局会话里挂机是开着的，就继续开着
  // （手动停止会把 enabled 存为 false，所以不会违背用户意愿）
  if (settings.enabled) {
    setTimeout(function () { try { startAutomation(); } catch (e) {} }, 1500);
  }

  console.log('%c[PokéBonk AFK]%c v' + PB_AFK_VERSION + ' 已加载 · F8 启停 · F9 面板显隐',
    'color:#3fd769;font-weight:bold', '');

  // 控制句柄：可在控制台用 __pbg.start() / .stop() / .toggle() 直接操作
  window.__pbg = {
    start: startAutomation,
    stop: stopAutomation,
    toggle: toggleAutomation,
    settings: settings,
    status: function () {
      return { enabled: settings.enabled, held: Array.from(held), pendingRelease: pendingRelease.length };
    }
  };
}

  /* ---------------- 注入保障 ----------------
  * 防暂停覆写（document.hidden 等）必须发生在页面主世界才能影响游戏。
  * Tampermonkey/Violentmonkey 配合 @inject-into page 通常已直接在主世界运行；
  * 若脚本被放进隔离沙箱（浏览器未开开发者模式等），则用 <script> 标签把核心
  * 注入主世界重跑一次。 */
  function runInPageWorld() {
    try {
      var probe = document.createElement('script');
      probe.textContent = 'window.__pbg_probe=(window.__pbg_probe||0)+1;';
      (document.head || document.documentElement).appendChild(probe);
      probe.remove();
      if (window.__pbg_probe === 1) { PB_AFK_CORE(); return; } // 已在主世界
    } catch (e) {}
    try {
      var s = document.createElement('script');
      s.textContent = '(' + PB_AFK_CORE.toString() + ')();';
      (document.head || document.documentElement).appendChild(s);
      s.remove();
      return;
    } catch (e) {}
    try { PB_AFK_CORE(); } catch (e2) {}
    console.warn('[PokéBonk AFK] 无法注入页面主世界，功能受限。');
  }
  runInPageWorld();
})();
