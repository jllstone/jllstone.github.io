/* 一脉蓝 · game.js — 主循环、建模、交互、演出与界面。 */
(function () {
  'use strict';
  var L = window.SY_LOGIC, G = window.SY_GFX, AU = window.SY_AUDIO, LEVELS = window.SY_LEVELS, M = G.M;
  var CAP = !!window.__CAPTURE;
  var $ = function (id) { return document.getElementById(id); };
  var RX = [0.70710678, 0, -0.70710678], UY = [-0.40824829, 0.81649658, -0.40824829], VZ = [0.57735027, 0.57735027, 0.57735027];
  var ISO_YAW = Math.PI / 4, ISO_PITCH = Math.asin(1 / Math.sqrt(3)), CAMA = { yaw: ISO_YAW, pitch: ISO_PITCH };
  function setCam(yaw, pitch) { // 相机朝向：yaw 绕竖轴，pitch 俯角；等距视角为 (45°, 35.26°)
    CAMA.yaw = yaw; CAMA.pitch = pitch;
    var f = [Math.cos(pitch) * Math.sin(yaw), Math.sin(pitch), Math.cos(pitch) * Math.cos(yaw)];
    var r = [f[2], 0, -f[0]], rl = Math.hypot(r[0], r[2]) || 1; r = [r[0] / rl, 0, r[2] / rl];
    var u = [f[1] * r[2] - f[2] * r[1], f[2] * r[0] - f[0] * r[2], f[0] * r[1] - f[1] * r[0]];
    RX = r; UY = u; VZ = f;
  }
  function isIso() { return Math.abs(CAMA.yaw - ISO_YAW) < 1e-3 && Math.abs(CAMA.pitch - ISO_PITCH) < 1e-3; }
  var TOPP = Math.PI / 2 - 0.012; // 正顶视图（留一丝角度，避免相机基底退化）
  // —— 触感：不同材质、不同动作，各有一种震动（Android 用 vibrate；iOS 18+ Safari 借系统开关控件的 Taptic 轻触）——
  var HAP = (function () {
    var lab = null, last = 0, canV = typeof navigator !== 'undefined' && !!navigator.vibrate;
    var P = { tap: [8], wire: [3], copper: [16], stone: [10], snap: [18], deny: [28, 50, 28], fill: [6, 30, 6, 30, 12], tremble: [7, 16, 7, 16, 7, 16, 7], steady: [36, 40, 90], seam: [12, 24, 12], scrape: [4], top: [12, 40, 12, 40, 34], open: [24, 70, 46], step: [3] };
    function ios() { if (lab) return lab; try { var i = document.createElement('input'); i.type = 'checkbox'; i.setAttribute('switch', ''); i.id = 'hapsw'; i.tabIndex = -1; i.setAttribute('aria-hidden', 'true'); i.style.cssText = 'position:fixed;left:-60px;top:0;width:1px;height:1px;opacity:0;pointer-events:none'; lab = document.createElement('label'); lab.htmlFor = 'hapsw'; lab.style.cssText = i.style.cssText; document.body.appendChild(i); document.body.appendChild(lab); } catch (e) { lab = null; } return lab; }
    var f = function (k) {
      if (f.off) return; var now = performance.now(); if ((k === 'scrape' || k === 'wire' || k === 'stone' || k === 'copper') && now - last < 60) return; last = now;
      var pat = P[k] || P.tap; f.log.push(k); if (f.log.length > 40) f.log.shift();
      if (canV) { try { navigator.vibrate(pat); } catch (e) { } return; }
      var l = ios(); if (!l) return; try { l.click(); } catch (e) { } for (var j = 2; j < pat.length; j += 2) setTimeout(function () { try { l.click(); } catch (e) { } }, pat.slice(0, j).reduce(function (a, b) { return a + b; }, 0));
    };
    f.log = []; return f;
  })();
  function atHome() { return !S.orbit && !S.orbAnim && Math.abs(CAMA.yaw - S.home.yaw) < 1e-3 && Math.abs(CAMA.pitch - S.home.pitch) < 1e-3; }
  function hasRing() { return S.world && S.world.parts.some(function (p) { return p.def.ring; }); }
  function camTo(yaw, pitch, dur, top) { S.orbAnim = { t: 0, dur: dur, y0: CAMA.yaw, p0: CAMA.pitch, y1: yaw, p1: pitch, top: top === true, side: top === 'side' }; }
  // 第九版·制胎「转坯对缝」（第十七版移回）：关卡声明 views: ['iso', 'side'] 时，拖到接近纯侧面松手就吸附过去
  var SIDE_YAW = -Math.PI / 2, SIDE_P = 0.08;
  function nearSide() { if (!S.def || (S.def.views || []).indexOf('side') < 0) return false; var dy = CAMA.yaw - SIDE_YAW; while (dy > Math.PI) dy -= 6.2832; while (dy < -Math.PI) dy += 6.2832; return Math.abs(dy) < 1.45 && CAMA.pitch < 0.8; } // 18.3：往右拖约 150px 就吸附到纯侧面（原来要拖过半屏，手机上几乎拖不到）
  function goHome() { if (!atHome()) camTo(S.home.yaw, S.home.pitch, 0.55, false); }
  var s2 = function (v) { return [v[0] * RX[0] + v[2] * RX[2], v[0] * UY[0] + v[1] * UY[1] + v[2] * UY[2]]; };
  var hex = function (h) { if (h[0] !== '#') { var m = h.match(/[\d.]+/g); return [+m[0] / 255, +m[1] / 255, +m[2] / 255]; } return [1, 3, 5].map(function (i) { return parseInt(h.substr(i, 2), 16) / 255; }); };
  var mulc = function (c, k) { return [Math.min(1, c[0] * k), Math.min(1, c[1] * k), Math.min(1, c[2] * k)]; };
  var mixc = function (a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; };
  var rgba = function (h, a) { var c = typeof h === 'string' ? hex(h) : h; return 'rgba(' + ((c[0] * 255) | 0) + ',' + ((c[1] * 255) | 0) + ',' + ((c[2] * 255) | 0) + ',' + a + ')'; };
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };
  var ease = function (t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  var easeOut = function (t) { return 1 - Math.pow(1 - t, 3); };
  var MAT = { rk: 0, wd: 0, kl: 0, cu: 1, cuL: 1, au: 2, en: 3, en2: 3, rg: 4 };
  var GOLD = hex('#d9b45a'), GOLDL = hex('#ffe7a3');

  var bgc = $('bg'), vzc = $('vz'), glc = $('gl'), fxc = $('fx'), bg = bgc.getContext('2d'), vzx = vzc.getContext('2d'), fx = fxc.getContext('2d');
  var R;
  try { R = new G.Renderer(glc); } catch (e) { $('nogl').classList.add('on'); console.error(e); return; }

  var W = 1, H = 1, DPR = 1;
  var save = { done: 0, mute: false };
  try { var sv = JSON.parse(localStorage.getItem('chengqi.v6') || '{}'); if (sv && typeof sv === 'object') { save.done = sv.done | 0; save.mute = !!sv.mute; if (sv.seed) save.seed = sv.seed >>> 0; save.jn = sv.jn | 0 || 1; if (typeof sv.name === 'string') save.name = sv.name; if ((sv.v | 0) >= 11) { if (sv.form) save.form = String(sv.form); if (sv.qi && typeof sv.qi === 'object') save.qi = sv.qi; if (sv.qg && typeof sv.qg === 'object') save.qg = sv.qg; } /* 第十版存下的器形按旧规则定的，不沿用 */ } } catch (e) { }
  // 第十版：每位玩家一颗「器种」（首次进入时随机生成，存在本机）。器形 = 器种 + 前两章里你的走法、锤法、转法、停留。
  if (!save.seed) { try { var sa = new Uint32Array(1); crypto.getRandomValues(sa); save.seed = sa[0] || 1; } catch (e) { save.seed = (Math.random() * 4294967295 >>> 0) || 1; } }
  save.v = 11; if (!save.jn) save.jn = 1;
  if (!save.qi) save.qi = { steps: 0, knocks: 0, turns: 0, secs: 0, fp: 2166136261, kt: 0, kn: 0, lastK: 0 };
  // 第十二版：把游戏里发生的事告诉硬件层（js/hw.js）；没有硬件层时什么也不做
  function HWE(type, d) { if (window.HW && HW.ev) { try { HW.ev(type, d || {}); } catch (e) { if (window.console) console.warn('[hw]', e); } } }
  var persist = function () { try { localStorage.setItem('chengqi.v6', JSON.stringify(save)); } catch (e) { } };
  // ───────────── 第十一版：主角的名字由玩家来起（不起也行：随机一个）─────────────
  // 第十六版：前八章是做器（寻矿……复磨），之后两章是祭礼（陈设、释奠）。终局的器层、成器签的行迹只算做器的八章
  var NCRAFT = 8; function CRAFT() { return LEVELS.slice(0, NCRAFT); }
  var NAMES = ['阿蓝', '阿青', '阿翠', '阿砚', '阿竹', '阿禾', '阿月', '阿石', '阿墨', '阿杏', '阿棠', '阿溪', '阿苗', '阿松', '阿柚', '小釉', '小丝', '小满', '小雪', '小禾', '小砚',
    '霁蓝', '霁青', '月白', '松烟', '青禾', '素丝', '云岫', '星遥', '竹笙', '丹砂', '玉衡', '晴岚', '秋棠', '春芽', '雨芷', '山青', '溪宁', '石青', '金缕', '银丝', '点翠',
    '琉璃', '铜铃', '松针', '梅子', '桃枝', '柳烟', '海棠', '青黛', '绀青', '赭石', '藤黄', '胭脂', '石绿', '群青', '天水碧', '雨过天青', '知白', '守拙'];
  function randName(not) { var n; do { n = NAMES[Math.floor(Math.random() * NAMES.length)]; } while (n === not); return n; }
  function cleanName(v) { // 去掉空白与控制字符；最多 4 个汉字，或 8 个字母宽
    var out = '', wdt = 0, t = String(v || '').replace(/[\u0000-\u001f\u007f<>]/g, '').replace(/\s+/g, ' ').trim(); if (/[\u2e80-\uffff]/.test(t)) t = t.replace(/ /g, ''); /* 外文名留一个空格 */ Array.from(t).forEach(function (q) { var k = /[\u2e80-\uffff]/.test(q) ? 2 : 1; if (wdt + k <= 8) { out += q; wdt += k; } });
    return out.trim();
  }
  function NAME() { return save.name || '阿蓝'; }
  function NM(t) { return t == null ? t : String(t).replace(/阿蓝/g, NAME()); } // 剧情、提示里的「阿蓝」都换成玩家起的名字
  AU.muted = save.mute;
  try { localStorage.setItem('chengqi.v6', JSON.stringify(save)); } catch (e) { }

  var TRAIL = []; // 第四版：记下这一程每一章走过、灌过、磨过的格子，终章把它们印成瓶纹
  var S = { fac: [], mode: 'title', idx: 0, t: 0, world: null, def: null, pal: null, pc: {}, seq: [], cam: { c: [0, 0, 0], ppu: 60, base: 0, intro: 0 }, ga: 1, ext: 14,
    ptr: null, drag: null, scrub: null, pendingTap: null, ripples: [], dust: [], parts: [], pulses: [], fills: [], spills: [], halos: [],
    rimRun: [], wrip: [], gRun: [], hintI: 0, hintT: 0, did: {}, beat: 0, vase: { st: 0, anim: null }, orb: null, tokenTaken: false, drains: [], camAnim: null, negVase: null, vz: { flash: 0, band: 0 }, sel: 0, duo: null, won: false, canContinue: false, flash: 0, fire: 0, kilnLit: 1, stepN: 0 };
  function mkChar(i) { return { i: i, node: null, pos: [0, 0, 0], path: [], step: null, face: 0.8, faceT: 0.8, ref: 0, idle: 0, hop: 0, cheer: 0, vis: 1, fade: null, on: false, prev: null, wave: 0 }; }
  var C = [mkChar(0), mkChar(1)];
  var CM = {}; // 场景道具缓存，人物图像由 CQActors 管理

  // ───────────── 投影 ─────────────
  function proj(p) {
    var c = S.cam.c, d = [p[0] - c[0], p[1] - c[1], p[2] - c[2]], s = s2(d);
    return [W / 2 + s[0] * S.cam.ppu, H / 2 - s[1] * S.cam.ppu + S.cam.base + S.cam.intro];
  }
  function fitCamera() {
    var mn = [1e9, 1e9], mx = [-1e9, -1e9], lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    var add = function (p) {
      var s = s2(p); mn[0] = Math.min(mn[0], s[0]); mn[1] = Math.min(mn[1], s[1]); mx[0] = Math.max(mx[0], s[0]); mx[1] = Math.max(mx[1], s[1]);
      for (var k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], p[k]); hi[k] = Math.max(hi[k], p[k]); }
    };
    S.world.parts.forEach(function (p) {
      var sts = p.kind === 'rot' ? [0, 1, 2, 3] : p.kind === 'slide' ? (p.handles.length ? [p.min, p.max] : [p.max]) : [0];
      if (p.def.wire) return;
      sts.forEach(function (st) {
        (p.def.boxes || []).forEach(function (b) {
          var y0 = Math.max(b[1], -1.6) - 0.5, y1 = b[4] + 0.5;
          if (y1 < y0) return;
          [b[0] - 0.5, b[3] + 0.5].forEach(function (x) { [y0, y1 + 1.2].forEach(function (y) { [b[2] - 0.5, b[5] + 0.5].forEach(function (z) { add(L.tPoint(p, st, [x, y, z])); }); }); });
        });
        p.nodes.forEach(function (n) { add(L.tPoint(p, st, [n.c[0], n.c[1] + 2.0, n.c[2]])); add(L.tPoint(p, st, [n.c[0], n.c[1] - 0.6, n.c[2]])); });
      });
    });
    var top = CAP ? 130 : 76, bot = CAP ? 90 : 110, side = 24, rr = 0;
    var ppu = Math.max(6, Math.min((W - side * 2 - rr) / (mx[0] - mn[0]), (H - top - bot) / (mx[1] - mn[1]), 80 * Math.max(1, Math.min(W, H) / 720)));
    var cu = (mn[0] + mx[0]) / 2 + rr / 2 / ppu, cv = (mn[1] + mx[1]) / 2;
    S.cam.c = [RX[0] * cu + UY[0] * cv, RX[1] * cu + UY[1] * cv, RX[2] * cu + UY[2] * cv];
    S.cam.ppu = ppu; S.cam.base = (top - bot) / 2;
    S.ext = Math.max(hi[0] - lo[0], hi[1] - lo[1] + 4, hi[2] - lo[2]) * 0.95 + 3;
    S.cam0 = { c: S.cam.c.slice(), ppu: ppu }; applyCine();
  }
  function applyCine() { // 宣传片用的镜头推拉：以 fitCamera 的结果为基准，缩放并沿屏幕轴平移
    var b = S.cam0; if (!b) return; var q = S.cine || {}, z = q.z || 1, du = q.x || 0, dv = q.y || 0;
    S.cam.ppu = b.ppu * z; S.cam.c = [b.c[0] + RX[0] * du + UY[0] * dv, b.c[1] + RX[1] * du + UY[1] * dv, b.c[2] + RX[2] * du + UY[2] * dv];
  }

  // ───────────── 建模 ─────────────
  function colOf(k) { return S.pc[k] || S.pc.cu; }
  function deco(g, p, x) {
    var c = S.pc, t = x[0], X = x[1], Y = x[2], Z = x[3], by = Y + 0.5, i;
    var gold = function () { g.m = 2; }, plain = function () { g.m = 0; }, cop = function () { g.m = 1; }, ena = function () { g.m = 3; };
    if (t === 'door') { // 极简长方形金框门
      // side：'+z' '-z' '+x' '-x' 时门贴在格子那一侧的边沿上（与台面侧壁齐平），不再立在路中间
      gold(); var w = 0.36, h = 1.18, sd = (x[4] && x[4].side) || '', ax = sd.charAt(1) === 'x', zz = Z - 0.36, xx = X;
      if (sd) { if (ax) xx = X + (sd.charAt(0) === '+' ? 0.47 : -0.47), zz = Z; else zz = Z + (sd.charAt(0) === '+' ? 0.47 : -0.47); }
      var bx = function (cx, cy, cz, a, b2, d2) { if (ax) g.box(xx + (cz - zz), cy, zz + (cx - X), d2, b2, a, c.au); else g.box(cx, cy, cz, a, b2, d2, c.au); };
      bx(X - w, by + h / 2, zz, 0.035, h / 2, 0.035); bx(X + w, by + h / 2, zz, 0.035, h / 2, 0.035);
      bx(X, by + h, zz, w + 0.035, 0.035, 0.035); bx(X, by + 0.012, zz, w + 0.06, 0.012, 0.07);
      bx(X, by + h + 0.09, zz, w * 0.55, 0.012, 0.02);
      S.doorPanels.push([xx, by, zz, w, h, ax]);
      S.doors.push({ part: p, p: [xx, by, zz], w: w, h: h });
    } else if (t === 'ore') { // 矿脉踏板：嵌在石中的釉色矿晶
      ena(); g.e = 0.35;
      for (i = 0; i < 5; i++) { var a = i * 1.26 + 0.3, rr = 0.18 + (i % 2) * 0.08; g.frustum(X + Math.cos(a) * rr, by - 0.06, Z + Math.sin(a) * rr, 0.07, 0.0, 0.2 + (i % 3) * 0.07, c[x[4]]); }
      g.e = 0; plain();
    } else if (t === 'crystal') {
      ena(); for (i = 0; i < 4; i++) g.frustum(X + (i - 1.5) * 0.11, by - 0.05, Z + (i % 2) * 0.1, 0.06, 0, 0.3 + i * 0.09, i % 2 ? c.en2 : c.en); plain();
    } else if (t === 'vein') { // 升起的矿脉：侧面的釉色纹
      ena(); g.e = 0.3; for (i = X; i <= x[4]; i++) { g.box(i, Y + 0.2, Z + 0.505, 0.38, 0.03, 0.004, c.en2); g.box(i - 0.12, Y - 0.1, Z + 0.505, 0.22, 0.025, 0.004, c.en); } g.e = 0; plain();
    } else if (t === 'scrap') { // 废铜料堆
      cop(); g.box(X + 0.1, by + 0.05, Z + 0.1, 0.28, 0.05, 0.14, c.cuL); g.box(X - 0.12, by + 0.13, Z - 0.05, 0.16, 0.035, 0.22, c.cu); g.cyl(X + 0.18, by + 0.1, Z - 0.2, 0.09, 0.09, 0.18, c.cuL, 10, 'x'); plain();
    } else if (t === 'anvil') {
      plain(); g.box(X, by + 0.1, Z, 0.13, 0.1, 0.1, [0.16, 0.16, 0.18]); g.box(X, by + 0.25, Z, 0.24, 0.05, 0.12, [0.22, 0.22, 0.24]);
      cop(); g.box(X + 0.05, by + 0.33, Z, 0.16, 0.025, 0.1, c.cuL); plain();
    } else if (t === 'vase') { // 半成的铜胎——第十版：不再固定是梅瓶，随你的锤声变形，见 vdecoMesh()
      S.vdeco = { part: p, pos: [X, by, Z], m: null, v: -1, bt: -1 };
    } else if (t === 'lattice') { // 墙面上的金丝冰裂格窗
      gold(); var ax = x[4];
      var q = function (u, v, du, dv) { if (ax === 'x') g.box(X + 0.505, Y + v, Z + u, 0.006, dv, du, c.au); else g.box(X + u, Y + v, Z + 0.505, du, dv, 0.006, c.au); };
      q(0, 0, 0.32, 0.02); q(0, 0.32, 0.32, 0.02); q(0, -0.32, 0.32, 0.02); q(-0.32, 0, 0.02, 0.34); q(0.32, 0, 0.02, 0.34); q(0, 0, 0.015, 0.32); q(-0.12, 0.16, 0.2, 0.012); q(0.14, -0.16, 0.18, 0.012);
      ena(); g.e = 0.15; if (ax === 'x') g.box(X + 0.502, Y, Z, 0.003, 0.3, 0.3, c.en); else g.box(X, Y, Z + 0.502, 0.3, 0.3, 0.003, c.en); g.e = 0; plain();
    } else if (t === 'hub') { // 转盘轴：铜鼓座 + 金箍
      cop(); g.cyl(X, Y - 0.5, Z, 0.32, 0.32, 0.6, c.cu, 18); gold(); g.cyl(X, Y + 0.08, Z, 0.335, 0.335, 0.03, c.au, 18); g.cyl(X, Y - 0.3, Z, 0.335, 0.335, 0.03, c.au, 18); plain();
    } else if (t === 'book') { // 旧纹样谱
      plain(); g.box(X, by + 0.05, Z, 0.2, 0.05, 0.15, [0.48, 0.18, 0.14]); g.box(X, by + 0.1, Z, 0.19, 0.006, 0.14, [0.9, 0.85, 0.72]);
      gold(); g.box(X - 0.05, by + 0.106, Z, 0.08, 0.002, 0.08, c.au); plain();
    } else if (t === 'fret') { // 第十七版·掐丝：回纹小路两侧立起的金丝（只在路的外沿立丝），路面嵌一线宝蓝釉
      var fr = S.def && S.def.fret; if (fr) { var key = {}; fr.cells.forEach(function (q) { key[q[0] + ',' + q[1]] = 1; }); gold();
        fr.cells.forEach(function (q) { var cx2 = q[0], cz2 = q[1], yy = Y + 0.5 + 0.05;
          if (!key[(cx2 - 1) + ',' + cz2]) g.box(cx2 - 0.47, yy, cz2, 0.016, 0.06, 0.5, c.au); if (!key[(cx2 + 1) + ',' + cz2]) g.box(cx2 + 0.47, yy, cz2, 0.016, 0.06, 0.5, c.au);
          if (!key[cx2 + ',' + (cz2 - 1)] && !(cx2 === fr.exit[0] && cz2 === fr.exit[2])) g.box(cx2, yy, cz2 - 0.47, 0.5, 0.06, 0.016, c.au); if (!key[cx2 + ',' + (cz2 + 1)]) g.box(cx2, yy, cz2 + 0.47, 0.5, 0.06, 0.016, c.au); });
        ena(); g.e = 0.2; fr.cells.forEach(function (q) { g.box(q[0], Y + 0.503, q[1], 0.36, 0.004, 0.36, hex('#2a54a8')); }); g.e = 0; plain(); }
    } else if (t === 'spool') { // 铜丝线轴
      gold(); g.cyl(X, by, Z, 0.16, 0.16, 0.03, c.au, 14); g.cyl(X, by + 0.03, Z, 0.11, 0.11, 0.2, c.cuL, 14); g.cyl(X, by + 0.23, Z, 0.16, 0.16, 0.03, c.au, 14); plain();
    } else if (t === 'pots') { // 釉料碟
      var cs = [c.en, c.en2, [0.85, 0.3, 0.25], [0.95, 0.85, 0.55]];
      for (i = 0; i < 4; i++) { plain(); g.cyl(X + (i % 2) * 0.26, by, Z + (i >> 1) * 0.26, 0.11, 0.12, 0.05, [0.92, 0.9, 0.85], 12); ena(); g.cyl(X + (i % 2) * 0.26, by + 0.045, Z + (i >> 1) * 0.26, 0.085, 0.085, 0.01, cs[i], 12); }
      plain();
    } else if (t === 'bowl') { // 第六版·点蓝：盛满宝石蓝釉浆的瓷釉碗 + 一柄铜釉勺
      plain(); g.lathe(X, by, Z, [[0.12, 0], [0.16, 0.02], [0.3, 0.14], [0.34, 0.24], [0.33, 0.26]], [0.93, 0.9, 0.84], 20);
      gold(); g.cyl(X, by + 0.245, Z, 0.345, 0.345, 0.012, c.au, 22);
      // 第八版：碗里不止一种釉——宝石蓝、松石绿两大块（这一章真正用到的两种），再点一角珊瑚红、一角明黄，金丝隔开
      // S 形金丝把釉面分成宝石蓝、松石绿两半，两只「眼」点珊瑚红与明黄，各绕一圈金丝
      var ey = by + 0.262, er = 0.315, hr = er / 2, rotA = 0.75, ca = Math.cos(rotA), sa = Math.sin(rotA);
      var T = function (u, w, y) { return [X + u * ca - w * sa, y === undefined ? ey : y, Z + u * sa + w * ca]; };
      var sOf = function (w) { return er * 0.16 * Math.sin(w / er * 3.6 + 0.4) + er * 0.05; }; // 一道舒缓的水波金丝，而不是太极
      ena(); g.e = 0.5; var NS = 28, j2, up = [0, 1, 0];
      for (j2 = 0; j2 < NS; j2++) {
        var w0 = -er + 2 * er * j2 / NS, w1 = -er + 2 * er * (j2 + 1) / NS, e0 = Math.sqrt(Math.max(0, er * er - w0 * w0)), e1 = Math.sqrt(Math.max(0, er * er - w1 * w1)), s0 = sOf(w0), s1 = sOf(w1);
        g.quad(T(-e0, w0), T(s0, w0), T(s1, w1), T(-e1, w1), up, c.en); g.quad(T(s0, w0), T(e0, w0), T(e1, w1), T(s1, w1), up, c.en2);
      }
      var eye = function (u0, w, col, rr) { var m2 = 14, k2; for (k2 = 0; k2 < m2; k2++) { var q0 = k2 / m2 * 6.2832, q1 = (k2 + 1) / m2 * 6.2832; g.tri(T(u0, w, ey + 0.003), T(u0 + Math.cos(q0) * rr, w + Math.sin(q0) * rr, ey + 0.003), T(u0 + Math.cos(q1) * rr, w + Math.sin(q1) * rr, ey + 0.003), up, col); } return rr; };
      var dots = [[-0.17, -0.06, [0.88, 0.4, 0.32], 0.045], [0.17, 0.09, [0.97, 0.82, 0.38], 0.04], [-0.12, 0.14, [0.96, 0.94, 0.88], 0.026], [0.13, -0.15, [0.88, 0.4, 0.32], 0.024]];
      dots.forEach(function (d2) { eye(d2[0], d2[1], d2[2], d2[3]); });
      g.e = 0; gold();
      var prevP = null; for (j2 = 0; j2 <= 24; j2++) { var ww = -er + 2 * er * j2 / 24, pp = T(sOf(ww), ww, ey + 0.004); if (prevP) g.rod(prevP, pp, 0.006, c.au, 4); prevP = pp; }
      dots.forEach(function (e) { var pq = null; for (var k3 = 0; k3 <= 14; k3++) { var q = k3 / 14 * 6.2832, P2 = T(e[0] + Math.cos(q) * e[3], e[1] + Math.sin(q) * e[3], ey + 0.004); if (pq) g.rod(pq, P2, 0.005, c.au, 4); pq = P2; } });
      cop(); var sp0 = T(0.02, -0.22, ey + 0.02), sp1 = T(0.06, -0.6, by + 0.48); g.rod(sp0, sp1, 0.014, c.cuL, 8); g.sphere(sp0[0], sp0[1] - 0.005, sp0[2], 0.045, 0.02, 0.045, c.cuL, 8); plain();
    } else if (t === 'stones') { // 磨石
      plain(); g.box(X - 0.1, by + 0.05, Z, 0.16, 0.05, 0.09, [0.5, 0.48, 0.44]); g.box(X + 0.16, by + 0.04, Z + 0.15, 0.1, 0.04, 0.07, [0.72, 0.62, 0.38]); g.box(X + 0.1, by + 0.03, Z - 0.18, 0.12, 0.03, 0.05, [0.12, 0.11, 0.11]);
    } else if (t === 'tongs') { gold(); g.rod([X - 0.2, by + 0.02, Z], [X + 0.25, by + 0.02, Z - 0.05], 0.015, c.au, 6); g.rod([X - 0.2, by + 0.02, Z + 0.03], [X + 0.25, by + 0.02, Z + 0.1], 0.015, c.au, 6); plain();
    } else if (t === 'rails') { // 升降台的金导轨：让玩家一眼看到“这里能上下”
      gold(); var top = x[4];
      [-0.5, 0.5].forEach(function (dx) { g.box(X + dx, (Y - 0.5 + top) / 2, Z + 0.52, 0.025, (top - Y + 0.5) / 2, 0.025, c.au); });
      for (i = Math.ceil(Y); i <= top; i++) g.box(X, i, Z + 0.52, 0.5, 0.012, 0.012, c.au);
      g.box(X, top + 0.05, Z + 0.52, 0.58, 0.03, 0.04, c.auL); plain();
    } else if (t === 'kiln') { // 瓶形窑：砖砌窑身、金箍、方形窑口（不用圆拱）
      plain(); var kc = c.kl;
      // 第十版：窑身上半截就是你的器形（砖砌的「瓶」），下半截仍是方口火膛
      var kP = FORM ? FORM.vp : VP, kk = 0.55 / vmaxR(kP), kb = profAt(kP, 0) * kk, kpr = [[0.62, 0], [0.64, 0.12], [0.6, 0.42], [Math.min(0.58, kb + 0.08), 0.5]], kn = 0.62, kr = 9;
      resampleVP(kP).forEach(function (q) { kpr.push([q[1] * kk, 0.5 + q[0] * 1.3]); if (q[0] > 0.55 && q[0] < 0.96 && q[1] < kr) { kr = q[1]; kn = q[0]; } });
      g.lathe(X, by, Z, kpr, kc, 22); var kt = profAt(kP, 1) * kk; g.cyl(X, by + 1.8 + 0.001, Z, kt * 0.78, kt * 0.78, 0.003, mulc(kc, 0.22), 18); // 窑顶出烟口
      gold(); g.cyl(X, by + 0.5, Z, 0.605, 0.605, 0.035, c.au, 22); g.cyl(X, by + 0.5 + kn * 1.3, Z, kr * kk + 0.012, kr * kk + 0.012, 0.03, c.au, 14);
      plain(); g.box(X, by + 0.26, Z + 0.5, 0.3, 0.27, 0.16, mulc(kc, 0.75));
      g.m = 6; g.e = 1; g.box(X, by + 0.25, Z + 0.661, 0.2, 0.19, 0.004, c.fire); g.e = 0;
      gold(); g.box(X - 0.22, by + 0.26, Z + 0.665, 0.022, 0.23, 0.01, c.au); g.box(X + 0.22, by + 0.26, Z + 0.665, 0.022, 0.23, 0.01, c.au); g.box(X, by + 0.49, Z + 0.665, 0.25, 0.022, 0.01, c.au);
      plain(); S.kiln = { p: [X, by + 0.3, Z + 0.85] };
    } else if (window.RITE) RITE.deco(g, p, x, c); // 第十六版：大成殿的供案、神龛、殿柱、乐舞生……见 js/rite.js
    g.m = 0;
  }
  // 可走砖的面：古铜面上嵌一圈细金丝（每块砖都是一个丝格）
  function tileTop(g, q, col, mat, glow) {
    g.m = mat; g.box(q[0], q[1] + 0.502, q[2], 0.44, 0.006, 0.44, col);
    g.m = 2; var y = q[1] + 0.511, r = 0.012, k = 0.44;
    g.box(q[0], y, q[2] - k, k, r, r, S.pc.au); g.box(q[0], y, q[2] + k, k, r, r, S.pc.au); g.box(q[0] - k, y, q[2], r, r, k, S.pc.au); g.box(q[0] + k, y, q[2], r, r, k, S.pc.au);
    g.m = 0; void glow;
  }
  // 珐琅丝格：灌满后的釉板（含表面金丝）；未灌时只有镂空金丝骨架
  function enamelCell(g, q, col, thick, motif, kind, gf) {
    var y1 = q[1] + 0.5, y0 = thick ? q[1] - 0.5 : q[1] + 0.12, cy = (y0 + y1) / 2, hy = (y1 - y0) / 2;
    if (kind === 'fired') { // 第十五版·烧蓝：烧好的路褪去热色，落到哑光灰，只隐约看见丝线和釉纹
      var gy = mixc([0.4, 0.4, 0.41], col, 0.16), ln = mixc([0.46, 0.45, 0.43], S.pc.au, 0.28);
      g.m = 0; g.e = 0; g.box(q[0], cy, q[2], 0.5, hy, 0.5, gy);
      var yl = y1 + 0.003, rl = 0.012; g.box(q[0], yl, q[2] - 0.47, 0.49, rl, rl, ln); g.box(q[0], yl, q[2] + 0.47, 0.49, rl, rl, ln); g.box(q[0] - 0.47, yl, q[2], rl, rl, 0.49, ln); g.box(q[0] + 0.47, yl, q[2], rl, rl, 0.49, ln);
      var gc = mixc(gy, col, 0.22); g.bar([q[0] - 0.28, yl, q[2] - 0.12], [q[0] + 0.05, yl, q[2] - 0.12], 0.009, ln); g.bar([q[0] + 0.05, yl, q[2] - 0.12], [q[0] + 0.05, yl, q[2] + 0.2], 0.009, ln); g.box(q[0] - 0.12, yl - 0.001, q[2] + 0.05, 0.12, 0.002, 0.12, gc);
      g.m = 0; return [y0, y1];
    }
    if (kind === 'moon') { g.m = 0; g.e = 0.34; g.box(q[0], q[1] + 0.47, q[2], 0.47, 0.03, 0.47, [0.72, 0.79, 0.93]); g.e = 0; g.m = 0; return [q[1] + 0.12, y1]; } // 第十五版·掐丝：合拢的格面上只铺一层月色
    g.m = kind === 'gilt' ? 2 : 3; if (kind === 'gem') g.e = 0.22; g.box(q[0], cy, q[2], 0.47, hy, 0.47, col); g.e = kind === 'gem' ? 0.35 : 0;
    g.m = 2; var r = kind === 'gem' ? 0.014 : 0.022, y = y1 + 0.006;
    g.box(q[0], y, q[2] - 0.47, 0.49, r, r, S.pc.au); g.box(q[0], y, q[2] + 0.47, 0.49, r, r, S.pc.au); g.box(q[0] - 0.47, y, q[2], r, r, 0.49, S.pc.au); g.box(q[0] + 0.47, y, q[2], r, r, 0.49, S.pc.au);
    // 掐丝纹：如意云头的折线 + 小圆点
    var rr = 0.011;
    if (S.idx >= 3 && !kind && save.glazeStyle) { // 第十四版：点蓝起，丝格里点的是一朵小花——地色 / 花色按铜壁上挑的花地
      var kc = craft(), fc = hex(kc.heads ? kc.heads[motif % kc.heads.length] : kc.flower), hc = hex(kc.glz.id === 'multi' ? '#f6efe0' : kc.flower2), fy = y + 0.002;
      if (gf) g = gf; // 第十五版：花单独成件，液面静下来才慢慢看清
      g.m = 3; g.e = 0.12;
      // 第十七版：缠枝莲——一道金丝卷枝穿过丝格、挂一片叶，中间一朵俯看的莲（外八瓣、内五瓣、金心），花头颜色按五供轮着来
      var sd = motif % 2 ? 1 : -1, tw = [], ti; for (ti = 0; ti <= 10; ti++) { var tu = ti / 10; tw.push([q[0] - 0.44 + tu * 0.88, fy + 0.006, q[2] + sd * (0.22 * Math.sin(tu * 6.2832) + 0.04)]); }
      g.m = 2; for (ti = 1; ti < tw.length; ti++) g.rod(tw[ti - 1], tw[ti], 0.01, S.pc.au, 5);
      g.m = 3; g.e = 0.1; var lc = hex(kc.leaf || WG.bl); g.sphere(q[0] + 0.3, fy + 0.004, q[2] - sd * 0.2, 0.09, 0.012, 0.05, lc, 8); g.sphere(q[0] - 0.3, fy + 0.004, q[2] + sd * 0.24, 0.05, 0.012, 0.085, hex(WG.gr), 8);
      g.e = 0.12; for (var pk = 0; pk < 8; pk++) { var pa = pk * 0.7854 + motif * 0.3; g.cyl(q[0] + Math.cos(pa) * 0.135, fy + 0.012, q[2] + Math.sin(pa) * 0.135, 0.068, 0.068, 0.01, fc, 10); }
      var fc2 = mixc(fc, [1, 1, 1], 0.42); for (pk = 0; pk < 6; pk++) { var pb = pk * 1.0472 + motif * 0.3 + 0.3; g.cyl(q[0] + Math.cos(pb) * 0.07, fy + 0.02, q[2] + Math.sin(pb) * 0.07, 0.05, 0.05, 0.01, fc2, 10); }
      g.m = 2; g.e = 0; g.cyl(q[0], fy + 0.028, q[2], 0.045, 0.045, 0.012, S.pc.au, 10); g.m = 3; g.cyl(q[0], fy + 0.032, q[2], 0.028, 0.028, 0.012, hc, 10);
      g.m = 0; g.e = 0; return [y0, y1];
    }
    if (motif % 2 === 0) { g.bar([q[0] - 0.28, y, q[2] - 0.12], [q[0] + 0.05, y, q[2] - 0.12], rr, S.pc.au); g.bar([q[0] + 0.05, y, q[2] - 0.12], [q[0] + 0.05, y, q[2] + 0.2], rr, S.pc.au); g.bar([q[0] - 0.12, y, q[2] + 0.2], [q[0] + 0.28, y, q[2] + 0.2], rr, S.pc.au); }
    else { g.bar([q[0] - 0.2, y, q[2] - 0.24], [q[0] - 0.2, y, q[2] + 0.1], rr, S.pc.au); g.bar([q[0] - 0.2, y, q[2] + 0.1], [q[0] + 0.22, y, q[2] + 0.1], rr, S.pc.au); g.bar([q[0] + 0.22, y, q[2] - 0.2], [q[0] + 0.22, y, q[2] + 0.1], rr, S.pc.au); }
    g.sphere(q[0] + 0.26, y, q[2] - 0.28, 0.035, 0.012, 0.035, S.pc.au, 8);
    g.m = 0; g.e = 0;
    return [y0, y1];
  }
  // 丝格的金丝立方框。第四版：缺的那一根（金丝转到位才补上）不画，只留三粒金点作“缺口”的提示
  function skeleton(g, q, y0, y1, miss) {
    g.m = 2; var r = 0.02, k = 0.47, ys = [y0, y1], i; miss = miss || {};
    for (i = 0; i < 2; i++) {
      var y = ys[i], top = i === 1;
      if (!(top && miss.n)) g.box(q[0], y, q[2] - k, k, r, r, S.pc.au);
      if (!(top && miss.s)) g.box(q[0], y, q[2] + k, k, r, r, S.pc.au);
      if (!(top && miss.w)) g.box(q[0] - k, y, q[2], r, r, k, S.pc.au);
      if (!(top && miss.e)) g.box(q[0] + k, y, q[2], r, r, k, S.pc.au);
    }
    ['n', 's', 'w', 'e'].forEach(function (d) {
      if (!miss[d]) return; var dz = d === 'n' ? -k : d === 's' ? k : 0, dx = d === 'w' ? -k : d === 'e' ? k : 0;
      for (var j = -1; j <= 1; j++) g.sphere(q[0] + dx + (dz ? j * 0.3 : 0), y1, q[2] + dz + (dx ? j * 0.3 : 0), 0.026, S.pc.auL, 6);
    });
    for (i = 0; i < 4; i++) g.box(q[0] + (i & 1 ? k : -k), (y0 + y1) / 2, q[2] + (i & 2 ? k : -k), r, (y1 - y0) / 2, r, S.pc.au);
    g.bar([q[0] - k, y1, q[2]], [q[0] + k, y1, q[2]], 0.01, S.pc.au);
    g.m = 0;
  }
  // 哪几条顶边要靠金丝来补：金丝在所需状态下恰好躺在这条边上
  function missFor(p, q) {
    var out = {};
    p.glaze.need.forEach(function (nd) {
      var w = S.world.byId[nd[0]]; if (!w || !w.def.wire) return;
      var wd = w.def.wire, pv = wd.at || w.pivot, A = L.tPoint(w, nd[1], pv), B = L.tPoint(w, nd[1], [pv[0] + wd.dir[0] * wd.len, pv[1], pv[2] + wd.dir[2] * wd.len]);
      if (Math.abs(A[1] - q[1]) > 0.2) return;
      var on = function (x, z) { var vx = B[0] - A[0], vz = B[2] - A[2], l2 = vx * vx + vz * vz, t = clamp(((x - A[0]) * vx + (z - A[2]) * vz) / l2, 0, 1); return Math.hypot(A[0] + vx * t - x, A[2] + vz * t - z) < 0.08; };
      var E = { n: [[-0.5, -0.5], [0.5, -0.5]], s: [[-0.5, 0.5], [0.5, 0.5]], w: [[-0.5, -0.5], [-0.5, 0.5]], e: [[0.5, -0.5], [0.5, 0.5]] };
      for (var dk in E) { var e = E[dk]; if (on(q[0] + e[0][0], q[2] + e[0][1]) && on(q[0] + e[1][0], q[2] + e[1][1])) out[dk] = 1; }
    });
    return out;
  }
  // 顶视闭圈：四根金丝各在不同高度，45° 看是断的，正上方看下去才首尾相接（内外两圈）
  function ringFrame(g, q, y1, off) {
    g.m = 2; var r = 0.022;
    [[0.47, 0], [0.3, 2]].forEach(function (rk) {
      var k = rk[0];
      for (var i = 0; i < 4; i++) {
        var y = y1 + off[(i + rk[1]) % 4], ax = i % 2 === 0; // n, e, s, w
        var cx = q[0] + (i === 1 ? k : i === 3 ? -k : 0), cz = q[2] + (i === 0 ? -k : i === 2 ? k : 0);
        g.box(cx, y, cz, ax ? k : r, r, ax ? r : k, S.pc.au);
        g.sphere(cx + (ax ? k : 0), y, cz + (ax ? 0 : k), 0.04, S.pc.auL, 8); g.sphere(cx - (ax ? k : 0), y, cz - (ax ? 0 : k), 0.04, S.pc.auL, 8);
      }
    });
    g.m = 0;
  }
  // 第九版·制胎（第十七版移回）：翘曲的生铜片——每格单独成件，渲染时按剩余锤数翘起、错开
  function buildWarp(p) {
    var c = S.pc;
    p.warpCells = p.nodes.map(function (n, k) { var q = n.c, gg = new G.Geo(); gg.m = 1; gg.box(q[0], q[1] + 0.32, q[2], 0.46, 0.06, 0.46, k % 2 ? c.cuL : mixc(c.cuL, c.cu, 0.4));
      gg.m = 2; gg.box(q[0], q[1] + 0.385, q[2] - 0.45, 0.47, 0.012, 0.012, c.au); gg.box(q[0], q[1] + 0.385, q[2] + 0.45, 0.47, 0.012, 0.012, c.au);
      for (var hk = 0; hk < 4; hk++) { gg.m = 1; gg.sphere(q[0] + Math.sin(hk * 2.1 + q[0]) * 0.28, q[1] + 0.385, q[2] + Math.cos(hk * 1.3 + q[2]) * 0.28, 0.05, 0.012, 0.05, mulc(c.cuL, 1.15), 8); } // 锤痕
      return { m: R.mesh(gg), c: [q[0], q[1] + 0.32, q[2]], k: k }; });
  }
  function buildPart(p) {
    var d = p.def, c = S.pc, g = new G.Geo(), ge = new G.Geo(), gw = new G.Geo(), gr = new G.Geo(), gfl = new G.Geo(), mi = 0;
    var special = p.glaze || p.rough, warp = !!p.warp;
    (d.boxes || []).forEach(function (b) {
      if (special || warp) return;
      var col = colOf(b[6]), hx = (b[3] - b[0] + 1) / 2, hz = (b[5] - b[2] + 1) / 2, cx = (b[0] + b[3]) / 2, cz = (b[2] + b[5]) / 2;
      g.m = MAT[b[6]] || 0;
      if (d.thin) g.box(cx, b[4] + 0.3, cz, hx, 0.2, hz, col);
      else {
        var y0 = Math.max(b[1], -7);
        g.box(cx, (y0 + b[4]) / 2, cz, hx, (b[4] - y0 + 1) / 2, hz, col);
        if (b[4] - y0 >= 1) { g.m = 2; g.box(cx, b[4] + 0.5 - 0.05, cz, hx + 0.012, 0.018, hz + 0.012, c.au); g.m = 0; } // 檐口金线
      }
    });
    p.nodes.forEach(function (n) {
      var q = n.c;
      if (n.stair) {
        var dr = n.stair;
        for (var i = 0; i < 4; i++) {
          var al = -0.375 + i * 0.25, h = (i + 1) * 0.25;
          g.m = 1; g.box(q[0] + dr[0] * al, q[1] - 0.5 + h / 2, q[2] + dr[2] * al, dr[0] ? 0.125 : 0.5, h / 2, dr[2] ? 0.125 : 0.5, i % 2 ? c.cuL : c.cu);
          g.m = 2; g.box(q[0] + dr[0] * (al + 0.125), q[1] - 0.5 + h, q[2] + dr[2] * (al + 0.125), dr[0] ? 0.012 : 0.5, 0.012, dr[2] ? 0.012 : 0.5, c.au);
        }
        g.m = 0; return;
      }
      if (n.halo || warp) return;
      if (special) {
        var col = colOf((d.boxes && d.boxes[0] && d.boxes[0][6]) || 'en'), yy = enamelCell(ge, q, col, !d.thin && !p.glaze && !(p.kind === 'slide'), mi++, d.gilt ? 'gilt' : S.def.wireOnly ? 'moon' : d.hold && S.def.feel === 'kiln' ? 'fired' : p.rough ? 'gem' : '', gfl);
        if (p.glaze && d.ring) ringFrame(gw, q, yy[1], d.ring);
        else if (p.glaze) skeleton(gw, q, yy[0], yy[1], missFor(p, q));
        if (p.rough) { gr.m = 4; gr.box(q[0], (yy[0] + yy[1] - 0.006) / 2, q[2], 0.508, (yy[1] - 0.006 - yy[0]) / 2, 0.508, c.rg); } // 第十五版：侧面一圈渣皮；顶面的渣拆成小块（slagList）
        if (n.goal) goalMark(ge, q);
        return;
      }
      var nn = n.n;
      if (nn[1] === 1 && !S.def.rite) tileTop(g, q, mixc(c.cuL, c.cu, 0.45), 1); // 第十七版：终章是观礼，师徒站的那几格不铺铜砖
      if (n.goal || n.goal2) goalMark(g, q);
      if (n.plate) { g.m = 2; g.cyl(q[0], q[1] + 0.5, q[2], 0.3, 0.28, 0.04, c.au, 20); g.m = 3; g.e = 0.4; g.cyl(q[0], q[1] + 0.54, q[2], 0.2, 0.2, 0.008, c.en2, 16); g.e = 0; g.m = 0; }
      if (n.holdOf) { g.m = 2; g.box(q[0], q[1] + 0.52, q[2], 0.34, 0.02, 0.34, c.au); g.m = 6; g.e = 1; g.box(q[0], q[1] + 0.53, q[2], 0.22, 0.008, 0.22, c.fire); g.e = 0; g.m = 0; }
    });
    if (d.wire) { // 可转动的金丝：一根贴地的扁丝，末端一颗金珠
      g.m = 2; var pv = d.wire.at || p.pivot, dv = d.wire.dir, ln = d.wire.len, y = pv[1] + 0.5; // 与丝格框的顶边同高：转到位就严丝合缝
      g.bar([pv[0], y, pv[2]], [pv[0] + dv[0] * ln, y, pv[2] + dv[2] * ln], 0.03, c.au);
      g.box(pv[0] + dv[0] * ln / 2, y - 0.04, pv[2] + dv[2] * ln / 2, Math.abs(dv[0]) * ln / 2 + 0.012, 0.05, Math.abs(dv[2]) * ln / 2 + 0.012, c.au);
      if (!d.wire.at) g.cyl(pv[0], y - 0.08, pv[2], 0.07, 0.07, 0.14, c.au, 12);
      g.sphere(pv[0] + dv[0] * ln, y + 0.04, pv[2] + dv[2] * ln, 0.1, c.auL, 12);
      if (d.wire.at) g.sphere(pv[0], y + 0.04, pv[2], 0.08, c.auL, 10);
      g.m = 0;
    }
    (d.deco || []).forEach(function (x) { deco(g, p, x); });
    p.handles.forEach(function (h) {
      if (d.wire) return;
      g.m = 2;
      if (p.kind === 'rot' && p.axis === 'y') {
        var pv = p.pivot, dx = h[0] - pv[0], dz = h[2] - pv[2];
        g.box((h[0] + pv[0]) / 2, h[1] - 0.06, (h[2] + pv[2]) / 2, Math.abs(dx) / 2 + (dx ? 0 : 0.03), 0.03, Math.abs(dz) / 2 + (dz ? 0 : 0.03), c.au);
        g.cyl(h[0], h[1] - 0.12, h[2], 0.06, 0.06, 0.1, c.au, 10);
        g.sphere(h[0], h[1] + 0.02, h[2], 0.13, c.auL, 14);
      } else {
        var ax = Math.abs(h[0] - Math.round(h[0])) > 0.3 ? 'x' : 'z';
        if (ax === 'x') g.cyl(h[0] - 0.14, h[1], h[2], 0.1, 0.1, 0.1, c.au, 14, 'x'); else g.cyl(h[0], h[1], h[2] - 0.14, 0.1, 0.1, 0.1, c.au, 14, 'z');
        g.sphere(h[0], h[1], h[2], 0.14, c.auL, 14);
      }
      g.m = 0;
    });
    if (warp) buildWarp(p);
    return { main: R.mesh(g), en: R.mesh(ge), wire: R.mesh(gw), rough: R.mesh(gr), fl: gfl.d.length ? R.mesh(gfl) : null };
  }
  function goalMark(g, q) { g.m = 2; g.cyl(q[0], q[1] + 0.505, q[2], 0.36, 0.36, 0.012, S.pc.au, 4); g.m = 3; g.e = 0.6; g.cyl(q[0], q[1] + 0.515, q[2], 0.26, 0.26, 0.008, S.pc.en, 4); g.e = 0; g.m = 0; }
  function buildHalo() {
    S.halos.forEach(function (h) { R.free(h.ghost); R.free(h.solid); }); S.halos = [];
    S.world.nodes.forEach(function (n) {
      if (!n.halo) return;
      var q = n.c, g = new G.Geo(), s = new G.Geo(), c = S.pc;
      g.m = 2; g.e = 0.6; var k = 0.44, r = 0.015, y = q[1] + 0.5;
      g.box(q[0], y, q[2] - k, k, r, r, c.auL); g.box(q[0], y, q[2] + k, k, r, r, c.auL); g.box(q[0] - k, y, q[2], r, r, k, c.auL); g.box(q[0] + k, y, q[2], r, r, k, c.auL);
      g.box(q[0], y, q[2], 0.2, r, r, c.auL); g.box(q[0], y, q[2], r, r, 0.2, c.auL);
      s.m = 2; s.box(q[0], q[1] + 0.32, q[2], 0.48, 0.18, 0.48, c.au); s.m = 2; s.e = 0.25; s.box(q[0], q[1] + 0.505, q[2], 0.4, 0.004, 0.4, c.auL);
      S.halos.push({ n: n, ghost: R.mesh(g), solid: R.mesh(s), v: 0 });
    });
  }
  // 第十八版 · 七格腰带沿用原有釉色，点亮进度随人物图像提交。
  var bandColors = ['#3fb6a8', '#e0786a', '#f0c24b', '#3a6fc4', '#6fae7e', '#f2a7a0', '#f3efe6'].map(hex);
  function chapterBelt(filled) {
    return bandColors.map(function (col, i) { return i < filled ? col : hex('#efe3c8'); });
  }
  function miniVP(hh, P) { var h2 = hh * fitOf(P || VP); return (P || VP).map(function (q) { return [Math.max(0.004, q[1] * h2 * 0.5 * 1.15), q[0] * h2]; }); } // 手中小器的车削剖面
  function vdecoMesh() { // 制胎台上那只半成的铜胎：器形一变就重车一遍（最多每 0.12 秒一次）
    var d = S.vdeco; if (!d) return null;
    if (d.v !== VPV && (!d.m || S.t - d.bt > 0.12)) {
      if (d.m) R.free(d.m); var g = new G.Geo(), hh = 0.62 * VFIT; g.m = 1;
      g.lathe(0, 0, 0, VP.map(function (q) { return [Math.max(0.01, q[1] * hh * 0.5), q[0] * hh]; }), S.pc.cuL, 18);
      var rt = profAt(VP, 1) * hh * 0.5; g.m = 2; g.cyl(0, hh - 0.01, 0, rt + 0.005, rt + 0.005, 0.012, S.pc.au || S.pc.cuL, 18); if (!(FORM && FORM.ext === 'lu')) { g.m = 0; g.cyl(0, hh + 0.002, 0, rt * 0.82, rt * 0.82, 0.002, [0.09, 0.05, 0.03], 18); } // 器口：金口沿 + 黑洞洞的口（炉有盖，不开口）
      if (FORM && !VPT) { g.m = 1; formExtras3D(g, 0, 0, 0, hh, FORM, S.pc.cuL, S.pc.cuL); } // 第十七版：炉的三足与冲耳
      d.m = R.mesh(g); d.v = VPV; d.bt = S.t;
    }
    return d.m;
  }
  function buildToken(i) {
    if (CM.token) R.free(CM.token);
    var g = new G.Geo(), c = S.pc, k;
    g.e = 0.5;
    if (i === 0) { g.m = 3; for (k = 0; k < 4; k++) g.frustum((k - 1.5) * 0.07, -0.12, (k % 2) * 0.06 - 0.03, 0.05, 0, 0.22 + (k % 3) * 0.06, k % 2 ? c.en2 : c.en); }
    else if (i === 1) { g.m = 1; g.lathe(0, -0.15, 0, miniVP(0.3), c.cuL, 16); CM.tokenV = VPV; }
    else if (i === 2) { g.m = 2; for (k = 0; k < 4; k++) g.cyl(0, -0.08 + k * 0.045, 0, 0.11 - k * 0.005, 0.11 - k * 0.005, 0.016, c.auL, 18); }
    else if (i === 3) { g.m = 3; g.sphere(0, -0.04, 0, 0.09, 0.09, 0.09, c.en, 14); g.cyl(0, 0.03, 0, 0.078, 0, 0.14, c.en, 14); }
    else if (i === 4) { g.m = 6; g.e = 1; g.cyl(0, -0.12, 0, 0.09, 0, 0.3, c.fire, 10); g.cyl(0.05, -0.12, 0.03, 0.05, 0, 0.18, [1, 0.85, 0.5], 8); g.cyl(-0.05, -0.12, -0.02, 0.05, 0, 0.2, [1, 0.6, 0.2], 8); }
    else if (i === 5) { g.m = 3; g.e = 0.7; g.cyl(0, -0.02, 0, 0.13, 0.13, 0.03, [0.55, 0.78, 1], 20, 'z'); g.m = 2; g.e = 0.3; g.cyl(0, -0.02, -0.004, 0.15, 0.15, 0.038, c.au, 20, 'z'); }
    else if (i === 6) { g.m = 2; g.e = 0.4; g.box(0, 0, 0, 0.12, 0.004, 0.12, c.auL); g.box(0.03, 0.03, 0.02, 0.1, 0.004, 0.1, c.au); }
    else { var mh = 0.3 * VFIT, mr = function (y) { return vr(mh, y) * 1.15 + 0.004; }; g.m = 3; g.lathe(0, -0.16, 0, miniVP(0.3), c.en, 16); g.m = 2; g.cyl(0, -0.16 + 0.47 * mh, 0, mr(0.47), mr(0.47), 0.012, c.au, 16); g.cyl(0, -0.16 + 0.8 * mh, 0, mr(0.8), mr(0.8), 0.01, c.au, 16); }
    g.e = 0; CM.token = R.mesh(g);
  }

  // ───────────── 关卡载入 ─────────────
  function loadLevel(i) {
    GD.pend = null; GD.note = 0; GD.txt = 0; GD.key = null; setHint(''); GD.idle = 0; GD.st = 0; GD.wrong = 0; GD.ask = 0; GD.nk++; FM.length = 0; S.knockFx = null; S.rimRun = []; S.wrip = []; S.gRun = []; S.poolBoth = 0; S.poolBothT = 0; C.forEach(function (c) { c.off2 = null; c.nod = 0; c.reach = 0; c.ovr = null; }); S.riteK = 0; S.riteKd = -1; // 第十五版：重来、选章后按当前状态重新判断
    var def = LEVELS[i], k;
    if (!FORM && i >= 2) lockForm(qiPick(save.qi), true); // 没经过制胎就来到后面的章（选章 / 旧存档）：按已有的器缘直接定形
    S.idx = i; S.def = def; S.pal = def.rite ? JSON.parse(JSON.stringify(def.pal)) : def.pal; S.pc = {}; HWE('level', { i: i }); if (S.vdeco && S.vdeco.m) R.free(S.vdeco.m); S.vdeco = null;
    for (k in def.pal) if (typeof def.pal[k] === 'string' && def.pal[k][0] === '#') S.pc[k] = hex(def.pal[k]);
    if (i >= 1 && !save.oreColor) save.oreColor = 'turq';               // 第十七版：没在矿壁上选色 → 默认松石蓝（五供本色）
    if (i >= 3 && !save.glazeStyle) save.glazeStyle = 'multi';          // 没在铜壁上选花地 → 默认「松石地彩莲」（五供本色）
    S.orePickedHere = 0; S.glzPickedHere = 0; craftPal();
    S.parts.forEach(function (m) { ['main', 'en', 'wire', 'rough', 'fl'].forEach(function (q) { R.free(m[q]); }); if (m.part && m.part.warpCells) m.part.warpCells.forEach(function (w) { R.free(w.m); }); }); S.parts = [];
    S.seq = []; S.doors = []; S.doorPanels = []; S.kiln = null;
    S.world = L.build(def);
    S.world.parts.forEach(function (p) { p.anim = null; p.shake = 0; p.polish = 0; p.fillK = p.filled && !p.def.spread ? 1 : 0; p.spreadDone = 0; var ms = buildPart(p); ms.part = p; S.parts.push(ms); });
    if (CM.rail) R.free(CM.rail); var grl = new G.Geo(); grl.m = 2;
    S.world.parts.forEach(function (p) { var lv = p.def.lever; if (!lv) return; grl.rod(lv.from, lv.to, 0.032, S.pc.au, 8); [lv.from, lv.to].forEach(function (e) { grl.box(e[0], (e[1] + 1.48) / 2, e[2], 0.03, (e[1] - 1.48) / 2, 0.03, S.pc.au); grl.sphere(e[0], e[1], e[2], 0.05, S.pc.auL, 8); }); });
    S.world.parts.forEach(function (p) { var rl = p.def.rail; if (!rl) return; var y = rl.from[1] + 0.515, z = rl.from[2] + 0.13; grl.bar([rl.from[0], y, z], [rl.to[0], y, z], 0.01, S.pc.au); for (var x = Math.ceil(rl.from[0]); x <= rl.to[0]; x += 2) grl.box(x, y, z, 0.02, 0.025, 0.04, S.pc.au); });
    CM.rail = R.mesh(grl);
    if (CM.door) R.free(CM.door); var gd = new G.Geo(); gd.m = 6; gd.e = 1;
    S.doorPanels.forEach(function (d) { if (d[5]) { gd.box(d[0], d[1] + d[4] / 2, d[2], 0.006, d[4] / 2 - 0.02, d[3] - 0.03, [1, 0.86, 0.6]); gd.box(d[0] + 0.005, d[1] + d[4] * 0.4, d[2], 0.006, d[4] * 0.36, d[3] * 0.6, [1, 0.97, 0.88]); } else { gd.box(d[0], d[1] + d[4] / 2, d[2], d[3] - 0.03, d[4] / 2 - 0.02, 0.006, [1, 0.86, 0.6]); gd.box(d[0], d[1] + d[4] * 0.4, d[2] + 0.005, d[3] * 0.6, d[4] * 0.36, 0.006, [1, 0.97, 0.88]); } });
    CM.door = R.mesh(gd);
    buildHalo(); buildFacades(i);
    S.belt = chapterBelt(i);
    // 18.1 修：再次进入关卡时画面被放大——终章（rite.js）会改相机朝向并写入 S.cine 的推近量，之前载入关卡时两者都没复位，
    //   终章之后再进任何一章都沿用终章最后的镜头（偏到正面、推近）。刷新页面才清掉。现在每次载入都复位到等距视角、取消推近。
    S.cine = null; S.camAnim = null; setCam(ISO_YAW, ISO_PITCH);
    fitCamera();
    S.duo = def.duo || null;
    C.forEach(function (c) {
      c.on = false; c.path = []; c.step = null; c.fade = null; c.vis = 1; c.hidden = false;
      c.cheer = c.wave = c.hop = c.idle = c.tremble = c.stride = c.offering = c.liftTime = 0;
      c.raised = false; c.offerDur = 1.2; c.lanP = c.lanG = c.foot = c.action = null;
      c.prev = null; c.face = c.faceT = 0.8; c.stay = 0; c.pull = 0;
    });
    S.lead = def.lead === 'm' && S.duo === 'follow' ? 1 : 0; // 第六版：烧蓝之前由师傅领路，阿蓝跟着学
    S.hat = !!def.hat; S.hatK = S.hat ? 1 : 0; S.hatOff = null;
    C[S.lead].on = true; setNode(C[S.lead], S.world.start);
    if (S.duo === 'stay' && def.master) { // 师傅守在原地：他不跟着走，替阿蓝转动机关（镀金里，他只活在“那年的火”里）
      var mp = def.master.pos; C[1].on = true; C[1].stay = 1; C[1].node = { part: { kind: 'static', val: 0, axis: 'y' }, stand: mp.slice(), c: mp.slice(), n: [0, 1, 0], cell: mp.map(Math.round), adj: [], active: true };
      C[1].pos = mp.slice(); C[1].ref = 0; C[1].face = C[1].faceT = def.master.face || 0;
    } else if (S.duo && S.world.start2) { var fo = C[1 - S.lead]; fo.on = true; setNode(fo, S.world.start2); fo.face = fo.faceT = 0.8; }
    if (def.meet) { C[1].faceT = C[1].face = -1.2; }
    S.sel = 0; S.won = false; S.canContinue = false; S.drag = null; S.scrub = null; S.ptr = null; S.pendingTap = null; S.ripples = []; S.pulses = []; S.fills = []; S.spills = [];
    S.fretDone = 0; S.fret = null; S.pendHammer = null; S.warpAnim = null; S.knock = 0; S.hintI = 0; S.hintT = 0; S.did = {}; S.beat = 0; S.flash = 0; S.vase = { st: i, anim: null }; S.orb = null; S.tokenTaken = false; buildToken(i); if (i === 1 && !FORM) shapeLive(); S.drains = []; S.camAnim = null; S.sideOn = 0; S.negVase = null; S.negDone = 0; S.collapsed = 0; S.vz = { flash: 0, band: def.band || i, lit: 0 }; setCam(ISO_YAW, ISO_PITCH); S.kilnLit = def.reunite ? 0.25 : 1;
    S.home = { yaw: ISO_YAW, pitch: ISO_PITCH }; S.orbit = null; S.orbAnim = null; S.seamV = def.seam ? def.seam.at : null; S.seamDrag = null; S.met = 0; S.autoW = null; S.shellK = 0;
    TRAIL[i] = { walk: [], fill: [], polish: [], crack: 0 };
    initDust(); drawBG();
    var rs = document.documentElement.style; rs.setProperty('--ink', def.pal.ink); rs.setProperty('--scrim', def.pal.dark ? 'rgba(6,8,16,.42)' : 'rgba(255,250,240,.62)'); rs.setProperty('--ink-soft', rgba(def.pal.ink, 0.45)); rs.setProperty('--ts', def.pal.dark ? '0 1px 10px rgba(0,0,0,.55)' : '0 0 12px rgba(255,250,240,.8)'); rs.setProperty('--gold', def.pal.dark ? '#d9b45a' : '#9a6d22'); rs.setProperty('--paper', def.pal.sky[0]);
    $('chname').textContent = chLabel(def) + ' · ' + def.name;
    $('endline').classList.remove('on'); $('endgo').classList.remove('on'); setHint('');
    $('who').classList.toggle('on', S.duo === 'ctrl' && !def.meet && !def.rite); updWho();
    AU.music(def.music.ch);
    if (window.RITE) RITE.load(i, def);
  }
  // 第六版：幕、道统一为“章”——第一章 … 第七章，最后一章为“终章”
  function chLabel(d) { return d.no === '终' ? '终章' : '第' + d.no + '章'; }
  function setNode(c, n) { c.node = n; c.pos = n.stand.slice(); c.ref = n.part.val; }
  function updWho() { $('w0').classList.toggle('sel', S.sel === 0); $('w1').classList.toggle('sel', S.sel === 1); }
  function after(sec, fn) { S.seq.push({ at: S.t + sec, fn: fn }); }
  function setHint(t) { var h = $('hint'); if (t) { h.textContent = NM(t); h.classList.add('on'); } else h.classList.remove('on'); HWE('hint', { text: t ? NM(t) : '' }); }
  function applyName() { var n = NAME(), w = $('w0'); w.setAttribute('aria-label', n); w.title = n + '（Tab 切换）'; w.querySelector('span').textContent = n; var tp = document.querySelector('.t-pro'); if (tp) tp.innerHTML = tp.innerHTML.replace(/徒弟[^，<]*，/, '徒弟' + (save.name ? n.replace(/[&<>"]/g, '') : '') + '，'); }
  function nextHint() {
    var hs = S.def.hints || []; while (hs[S.hintI] && S.did[hs[S.hintI][1]]) S.hintI++;
    if (S.hintI >= hs.length) { if (!GD.note) setHint(''); GD.txt = 0; return; }
    S.hintT = 0; if (GD.note) return; if (GD.st >= 3) gdShow(hs[S.hintI][0]); else gdShow(''); // 第十五版：提示词只在卡住时出现
  }
  function hintEvent(ev) {
    gdOk(); HWE('ok', { ev: ev });
    S.did[ev] = 1;
    var hs = S.def.hints || [], h = hs[S.hintI]; if (!h || S.mode !== 'play') return;
    if (h[1] === ev) { S.hintI++; setHint(''); after(0.9, nextHint); }
  }
  function veil(on, cb) { var v = $('veil'); v.classList.toggle('on', on); if (cb) { if (CAP) cb(); else setTimeout(cb, on ? 750 : 60); } }
  function start(i, withCard) {
    if (LVS.covered) lvResume();
    S.mode = 'load'; document.body.classList.remove('opening');
    veil(true, function () {
      ['title', 'levels', 'finale'].forEach(function (id) { $(id).classList.remove('on'); });
      enterChapter(i, withCard);
      veil(false);
    });
  }

  // ───────────── 背景：深靛水彩 + 矿物颗粒 + 铜锈暖褐 + 哑金细线 ─────────────
  function rnd(seed) { var s = (seed * 9301 + 49297) % 233280; return function () { s = (s * 9301 + 49297) % 233280; return s / 233280; }; }
  var grain = null;
  function makeGrain() {
    var c = document.createElement('canvas'); c.width = c.height = 256; var x = c.getContext('2d'), d = x.createImageData(256, 256), r = rnd(7);
    for (var i = 0; i < d.data.length; i += 4) { var v = r(); var on = v > 0.84, cu = v > 0.995; d.data[i] = cu ? 168 : on ? 236 : 0; d.data[i + 1] = cu ? 120 : on ? 220 : 0; d.data[i + 2] = cu ? 80 : on ? 176 : 0; d.data[i + 3] = cu ? 120 : on ? (r() * 44) | 0 : (r() * 30) | 0; }
    x.putImageData(d, 0, 0);
    x.globalAlpha = 0.07; x.strokeStyle = '#f0e6d0'; x.lineWidth = 0.6; // 宣纸纤维
    for (i = 0; i < 70; i++) { var px = r() * 256, py = r() * 256, a = r() * 6.28, l = 6 + r() * 22; x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + Math.cos(a + 0.6) * l * 0.5, py + Math.sin(a + 0.6) * l * 0.5, px + Math.cos(a) * l, py + Math.sin(a) * l); x.stroke(); }
    grain = c;
  }
  var SEAMBG = null;
  var RITEBG = null;
  function drawBG() {
    if (S.def && S.def.rite && S.def.pal.dusk && !drawBG.inner) { // 第十七版·二：终章的天光由暖渐冷——两张天，逐帧按进度叠
      var mk2 = function (pl) { var cv = document.createElement('canvas'); cv.width = bgc.width; cv.height = bgc.height; var cx = cv.getContext('2d'); cx.setTransform(DPR, 0, 0, DPR, 0, 0); var sv = bg, sp = S.pal; bg = cx; S.pal = pl; drawBG.inner = 1; drawBG(); drawBG.inner = 0; bg = sv; S.pal = sp; return cv; };
      var pd = {}, k1; for (k1 in S.def.pal) pd[k1] = S.def.pal[k1]; for (k1 in S.def.pal.dusk) pd[k1] = S.def.pal.dusk[k1]; pd.stars = 0.7;
      RITEBG = { a: mk2(S.def.pal), b: mk2(pd) }; riteBG(); return;
    }
    if (!drawBG.inner) RITEBG = null;
    if (S.def && S.def.seam && !drawBG.inner) { // 冷暖两张天：每帧按裂隙位置拼起来
      var mk = function (pl) { var cv = document.createElement('canvas'); cv.width = bgc.width; cv.height = bgc.height; var cx = cv.getContext('2d'); cx.setTransform(DPR, 0, 0, DPR, 0, 0); var sv = bg, sp = S.pal; bg = cx; S.pal = pl; drawBG.inner = 1; drawBG(); drawBG.inner = 0; bg = sv; S.pal = sp; return cv; };
      var pw = {}, k0; for (k0 in S.pal) pw[k0] = S.pal[k0]; for (k0 in S.pal.warm) pw[k0] = S.pal.warm[k0]; pw.stars = 0.15;
      SEAMBG = { cold: mk(S.pal), warm: mk(pw) }; seamBG(); return;
    }
    if (!drawBG.inner) SEAMBG = null;
    var pal = S.pal, g, i, k, r = rnd(S.idx * 13 + 5);
    g = bg.createLinearGradient(0, 0, 0, H); g.addColorStop(0, pal.sky[0]); g.addColorStop(0.55, pal.sky[1]); g.addColorStop(1, pal.sky[2]);
    bg.fillStyle = g; bg.fillRect(0, 0, W, H);
    // 水彩晕染：大小不一的淡色水渍
    for (i = 0; i < 46; i++) {
      var x = r() * W, y = r() * H, rr = (0.08 + r() * 0.3) * Math.max(W, H), col = r() < 0.7 ? pal.mist : pal.sky[r() < 0.5 ? 0 : 2], a = 0.035 + r() * 0.07;
      bg.save(); bg.translate(x, y); bg.rotate(r() * 3.14); bg.scale(1, 0.45 + r() * 0.5);
      g = bg.createRadialGradient(0, 0, rr * 0.1, 0, 0, rr); g.addColorStop(0, rgba(col, a)); g.addColorStop(0.7, rgba(col, a * 0.6)); g.addColorStop(1, rgba(col, 0));
      bg.fillStyle = g; bg.beginPath(); bg.arc(0, 0, rr, 0, 6.2832); bg.fill(); bg.restore();
    }
    // 铜锈暖褐：角落沉淀
    for (i = 0; i < 5; i++) { var cx = (r() < 0.5 ? 0.05 : 0.95) * W, cy = (0.75 + r() * 0.3) * H, cr = (0.2 + r() * 0.25) * W; g = bg.createRadialGradient(cx, cy, 0, cx, cy, cr); g.addColorStop(0, 'rgba(168,113,74,0.10)'); g.addColorStop(1, 'rgba(168,113,74,0)'); bg.fillStyle = g; bg.fillRect(0, 0, W, H); }
    if (pal.stars) { for (i = 0; i < 160 * pal.stars; i++) { var sx = r() * W, sy = r() * H * 0.75, sr = 0.4 + r() * 1.1; bg.fillStyle = 'rgba(255,244,214,' + (0.2 + r() * 0.6) + ')'; bg.beginPath(); bg.arc(sx, sy, sr, 0, 6.2832); bg.fill(); } }
    if (pal.skylight) { // 天窗冷光
      bg.save(); bg.globalCompositeOperation = 'lighter';
      for (i = 0; i < 3; i++) { var x0 = W * (0.12 + i * 0.13); g = bg.createLinearGradient(x0, 0, x0 + W * 0.35, H); g.addColorStop(0, 'rgba(255,250,235,0.3)'); g.addColorStop(1, 'rgba(255,250,235,0)'); bg.fillStyle = g; bg.beginPath(); bg.moveTo(x0, 0); bg.lineTo(x0 + W * 0.06, 0); bg.lineTo(x0 + W * 0.5, H); bg.lineTo(x0 + W * 0.36, H); bg.fill(); }
      bg.restore();
    }
    // 远山：墨色层叠，山脊勾一笔哑金细线
    for (k = 0; k < 3; k++) {
      var by = H * (0.56 + 0.13 * k), amp = H * (0.12 - 0.025 * k), sd = S.idx * 3.7 + k * 9.1, fr = 3.0 * (1 + k * 0.35), pts = [];
      for (var px = 0; px <= W + 8; px += 6) {
        var u = px / W * fr, rg = Math.sin(u * 1.3 + sd) * 0.5 + Math.sin(u * 2.9 + sd * 1.7) * 0.25 + Math.sin(u * 6.1 + sd * 2.3) * 0.12 + Math.sin(u * 13 + sd) * 0.03;
        pts.push([px, by - amp * (0.5 + rg)]);
      }
      bg.beginPath(); bg.moveTo(0, H); pts.forEach(function (p) { bg.lineTo(p[0], p[1]); }); bg.lineTo(W, H); bg.closePath();
      g = bg.createLinearGradient(0, by - amp * 1.4, 0, by + H * 0.3); g.addColorStop(0, rgba(pal.mist, 0.34 + 0.14 * k)); g.addColorStop(1, rgba(pal.mist, 0.04));
      bg.fillStyle = g; bg.fill();
      if (k < 2) { bg.strokeStyle = 'rgba(190,150,70,' + (0.3 + 0.15 * k) + ')'; bg.lineWidth = 0.9; bg.beginPath(); pts.forEach(function (p, j) { if (j) bg.lineTo(p[0], p[1] + 0.5); else bg.moveTo(p[0], p[1] + 0.5); }); bg.stroke(); }
    }
    if (pal.moon) { var mx2 = W * 0.8, my2 = H * 0.16, mr = Math.min(W, H) * 0.045; g = bg.createRadialGradient(mx2, my2, mr * 0.8, mx2, my2, mr * 4); g.addColorStop(0, 'rgba(230,236,255,0.22)'); g.addColorStop(1, 'rgba(230,236,255,0)'); bg.fillStyle = g; bg.fillRect(mx2 - mr * 4, my2 - mr * 4, mr * 8, mr * 8);
      bg.fillStyle = 'rgba(236,240,255,0.9)'; bg.beginPath(); bg.arc(mx2, my2, mr, 0, 6.2832); bg.fill(); bg.fillStyle = rgba(pal.sky[0], 1); bg.beginPath(); bg.arc(mx2 + mr * 0.45, my2 - mr * 0.2, mr * 0.92, 0, 6.2832); bg.fill(); }
    if (pal.beams) { // 暗场里的冷暖斜光：左下窑光，右上冷白硬光
      bg.save(); bg.globalCompositeOperation = 'lighter';
      g = bg.createLinearGradient(0, H, W * 0.55, H * 0.2); g.addColorStop(0, 'rgba(255,120,50,0.34)'); g.addColorStop(0.5, 'rgba(255,120,50,0.1)'); g.addColorStop(1, 'rgba(255,120,50,0)');
      bg.fillStyle = g; bg.beginPath(); bg.moveTo(0, H * 0.62); bg.lineTo(W * 0.22, H); bg.lineTo(W * 0.78, H * 0.18); bg.lineTo(W * 0.5, H * 0.05); bg.closePath(); bg.fill();
      g = bg.createLinearGradient(W, 0, W * 0.45, H * 0.7); g.addColorStop(0, 'rgba(220,232,255,0.3)'); g.addColorStop(0.6, 'rgba(220,232,255,0.06)'); g.addColorStop(1, 'rgba(220,232,255,0)');
      bg.fillStyle = g; bg.beginPath(); bg.moveTo(W * 0.72, 0); bg.lineTo(W, 0); bg.lineTo(W * 0.62, H * 0.8); bg.lineTo(W * 0.45, H * 0.7); bg.closePath(); bg.fill();
      bg.restore();
    }
    if (pal.lamp) { var lx = W * 0.12, ly = H * 0.62; g = bg.createRadialGradient(lx, ly, 0, lx, ly, 40); g.addColorStop(0, 'rgba(255,190,110,0.8)'); g.addColorStop(0.15, 'rgba(255,170,90,0.35)'); g.addColorStop(1, 'rgba(255,170,90,0)'); bg.fillStyle = g; bg.fillRect(lx - 40, ly - 40, 80, 80); }
    // 雾
    g = bg.createLinearGradient(0, H * 0.7, 0, H); g.addColorStop(0, rgba(pal.fog, 0)); g.addColorStop(1, rgba(pal.fog, 0.8));
    bg.fillStyle = g; bg.fillRect(0, H * 0.7, W, H * 0.3);
    if (!grain) makeGrain();
    bg.fillStyle = bg.createPattern(grain, 'repeat'); bg.fillRect(0, 0, W, H);
    // 纸边暗角
    g = bg.createRadialGradient(W / 2, H * 0.45, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, pal.dark ? 'rgba(4,5,12,0.5)' : rgba(pal.ink, 0.16));
    bg.fillStyle = g; bg.fillRect(0, 0, W, H);
  }


  // ───────────── 天上的器：一件梅瓶，随每道工序成形 ─────────────
  function vaseBox() { var h = clamp(Math.min(H * 0.26, W * 0.2), 84, 220); var land = W > H * 1.05; return { h: h, x: land ? W - h * 0.42 - 34 : W - h * 0.32 - 18, y: land ? H * 0.42 : 70 + h * 0.5, res: land ? h * 0.84 + 40 : 0 }; }
  // ───────────── 第十七版：五供里的三种器形 ─────────────
  // 目标器物：纳尔逊—阿特金斯艺术博物馆藏清代掐丝珐琅五供（一炉、二烛台、二花觚，45-70/28 A–F）。一程只成其中一件，由这一程的手迹（器缘）定。
  // vp：剖面 [t 自下而上 0..1, r = 半宽/(高×0.5)]，按实拍抠图量出来；2D 瓶影、瓶形窗、3D 铜胎、手中小器都从它长出来。
  // 炉的三足与两只冲耳不是回转体：vp 里只留中间那只足（正面看得见的那只），两侧足和冲耳由 formExtras 另画（ext）。
  // b：抽签时的偏置；why：成形时告诉玩家的那句话；pos：在五供里的位置。
  var NA = '纳尔逊—阿特金斯艺术博物馆', NA_EN = 'The Nelson-Atkins Museum of Art, Bequest of Ella C. Loose';
  var FORMS = [
    { id: 'lu', name: '香炉', full: '掐丝珐琅缠枝莲纹冲耳三足炉', med: '铜胎掐丝珐琅 · 鎏金', meta: '铜胎掐丝珐琅 · 清 · 高 50.2 cm', src: NA + ' 45-70/28 A,B', card: NA_EN + ', 45-70/28 A,B · 清 · 高 50.2 cm', why: '你落锤密、停得久，铜胎沉成了一只香炉。', b: 0, pos: '居中', ext: 'lu',
      vp: [[0, 0.09], [0.03, 0.095], [0.17, 0.09], [0.2, 0.15], [0.24, 0.36], [0.3, 0.44], [0.4, 0.46], [0.47, 0.445], [0.53, 0.38], [0.57, 0.3], [0.62, 0.29], [0.635, 0.375], [0.68, 0.375], [0.695, 0.32], [0.73, 0.27], [0.77, 0.18], [0.795, 0.07], [0.83, 0.09], [0.88, 0.105], [0.93, 0.1], [0.97, 0.065], [1, 0.02]] },
    { id: 'zhutai', name: '烛台', full: '掐丝珐琅缠枝莲纹烛台', med: '铜胎掐丝珐琅 · 鎏金', meta: '铜胎掐丝珐琅 · 清 · 高 62.2 cm', src: NA + ' 45-70/28 E', card: NA_EN + ', 45-70/28 E · 清 · 高 62.2 cm', why: '你一回回转动、走得又远，铜胎拔成了一座烛台。', b: 0, pos: '两侧', pair: 1,
      vp: [[0, 0.27], [0.03, 0.28], [0.07, 0.25], [0.12, 0.205], [0.2, 0.18], [0.23, 0.16], [0.26, 0.115], [0.29, 0.1], [0.33, 0.13], [0.36, 0.13], [0.39, 0.1], [0.43, 0.095], [0.45, 0.2], [0.48, 0.28], [0.52, 0.34], [0.55, 0.386], [0.565, 0.386], [0.575, 0.08], [0.7, 0.066], [0.74, 0.06], [0.77, 0.034], [0.8, 0.04], [0.83, 0.055], [0.85, 0.13], [0.875, 0.176], [0.885, 0.17], [0.895, 0.012], [1, 0.006]] },
    { id: 'gu', name: '花觚', full: '掐丝珐琅缠枝莲纹花觚', med: '铜胎掐丝珐琅 · 鎏金', meta: '铜胎掐丝珐琅 · 清 · 高 38.4 cm', src: NA + ' 45-70/28 C', card: NA_EN + ', 45-70/28 C · 清 · 高 38.4 cm', why: '你步子轻快、锤落得轻，铜胎长成了一只挺拔的花觚。', b: 0, pos: '最外', pair: 1,
      vp: [[0, 0.26], [0.03, 0.27], [0.06, 0.26], [0.1, 0.21], [0.15, 0.185], [0.175, 0.14], [0.2, 0.15], [0.25, 0.19], [0.3, 0.215], [0.35, 0.24], [0.42, 0.265], [0.47, 0.27], [0.52, 0.255], [0.56, 0.2], [0.58, 0.17], [0.62, 0.165], [0.65, 0.185], [0.67, 0.172], [0.75, 0.19], [0.85, 0.23], [0.9, 0.276], [0.95, 0.367], [0.985, 0.43], [1, 0.435]] }
  ];
  // 炉的冲耳与两侧兽首足（2D）：返回几段闭合折线（与 vasePath 同参、同绕向），由 vasePath 一并画进路径——填充、描边、裁切都自动带上
  function qbez(o, a, b, c, n) { for (var i = 1; i <= n; i++) { var t = i / n, u = 1 - t; o.push([u * u * a[0] + 2 * u * t * b[0] + t * t * c[0], u * u * a[1] + 2 * u * t * b[1] + t * t * c[1]]); } }
  function extraPolys(cx, cy, h, F) {
    if (!F || F.ext !== 'lu') return [];
    var w = h * 0.5, y0 = cy + h / 2, out = [];
    [-1, 1].forEach(function (sg) {
      var P = function (r, t) { return [cx + sg * r * w, y0 - t * h]; }, e = [P(0.36, 0.66), P(0.47, 0.66), P(0.5, 0.46), P(0.56, 0.46), P(0.55, 0.7)];
      qbez(e, P(0.55, 0.7), P(0.56, 0.77), P(0.74, 0.8), 6); e.push(P(0.68, 0.765)); qbez(e, P(0.68, 0.765), P(0.5, 0.75), P(0.5, 0.68), 5); e.push(P(0.36, 0.68));
      var l = [P(0.2, 0.3)]; qbez(l, P(0.2, 0.3), P(0.46, 0.33), P(0.46, 0.22), 6); l.push(P(0.42, 0.13)); qbez(l, P(0.42, 0.13), P(0.48, 0.02), P(0.4, 0), 5); l.push(P(0.27, 0.01), P(0.26, 0.17)); qbez(l, P(0.26, 0.17), P(0.2, 0.22), P(0.2, 0.3), 4);
      out.push(e, l);
    });
    return out;
  }
  function polyArea(P) { var s = 0; for (var i = 0, j = P.length - 1; i < P.length; j = i++) s += (P[j][0] - P[i][0]) * (P[j][1] + P[i][1]); return s; }
  // 炉的冲耳与两侧足（3D）：铜胎 / 釉 / 金三种材质由调用方选；hh 器高，r 缩放到世界半径的系数
  function formExtras3D(g, x, y, z, hh, F, col, colB) {
    F = F || FORM; if (!F || F.ext !== 'lu') return;
    var w = hh * 0.5; colB = colB || col;
    for (var k = 0; k < 3; k++) { var a = k * 2.0944 + 0.5236, rx = Math.cos(a) * 0.32 * w, rz = Math.sin(a) * 0.32 * w; g.cyl(x + rx, y, z + rz, 0.06 * w, 0.085 * w, 0.24 * hh, col, 8); g.sphere(x + rx * 1.08, y + 0.25 * hh, z + rz * 1.08, 0.1 * w, colB, 8); }
    [-1, 1].forEach(function (sg) { g.box(x + sg * 0.47 * w, y + 0.66 * hh, z, 0.06 * w, 0.012 * hh, 0.05 * w, colB); g.box(x + sg * 0.53 * w, y + 0.59 * hh, z, 0.035 * w, 0.12 * hh, 0.045 * w, col); g.bar([x + sg * 0.53 * w, y + 0.7 * hh, z], [x + sg * 0.71 * w, y + 0.8 * hh, z], 0.035 * w, col); });
  }
  function profSlopes(P) { // 保形三次插值（PCHIP）的切线：轮廓顺滑、不过冲、不起波纹
    var n = P.length, d = [], m = [], i; for (i = 0; i < n - 1; i++) d.push((P[i + 1][1] - P[i][1]) / Math.max(1e-6, P[i + 1][0] - P[i][0]));
    m[0] = d[0]; m[n - 1] = d[n - 2];
    for (i = 1; i < n - 1; i++) { if (d[i - 1] * d[i] <= 0) { m[i] = 0; continue; } var h0 = P[i][0] - P[i - 1][0], h1 = P[i + 1][0] - P[i][0], w1 = 2 * h1 + h0, w2 = h1 + 2 * h0; m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]); }
    return m;
  }
  function profAt(P, y) { // 剖面在高度 y 处的 r
    if (y <= P[0][0]) return P[0][1];
    var m = P._m && P._mn === P.length && P._mv === P[1][1] ? P._m : (P._m = profSlopes(P), P._mn = P.length, P._mv = P[1][1], P._m);
    for (var i = 1; i < P.length; i++) if (P[i][0] >= y) { var a = P[i - 1], b = P[i], h = Math.max(1e-6, b[0] - a[0]), k = (y - a[0]) / h, k2 = k * k, k3 = k2 * k; return (2 * k3 - 3 * k2 + 1) * a[1] + (k3 - 2 * k2 + k) * h * m[i - 1] + (-2 * k3 + 3 * k2) * b[1] + (k3 - k2) * h * m[i]; }
    return P[P.length - 1][1];
  }
  var VPN = 96; // 第十七版：烛台承盘的陡边要采得密一点
  function resampleVP(P) { var o = []; for (var i = 0; i <= VPN; i++) o.push([i / VPN, profAt(P, i / VPN)]); return o; }
  // 还没定形的铜胎「坯」：一只素净的卵形罐——开场案上、俯身走进的、寻矿时背景里的，都是它；制胎时才长成你的器形
  var VP0 = resampleVP([[0, 0.31], [0.08, 0.36], [0.3, 0.5], [0.5, 0.54], [0.68, 0.5], [0.82, 0.38], [0.9, 0.27], [0.95, 0.235], [1, 0.245]]);
  var VP = VP0, VFIT = 1, VPV = 0, FORM = null, VPT = null, VPM = null, QI_LIVE = -1;
  function vmaxR(P) { var m = 0; (P || VP).forEach(function (q) { m = Math.max(m, q[1]); }); return m; }
  function fitOf(P) { return Math.min(1, (FORM && FORM.ext === 'lu' ? 0.5 : 0.62) / vmaxR(P)); } // 宽口器（广口瓶）整体缩小一点，免得撑出画面
  function setVP(P) { P._m = null; VP = P; VFIT = fitOf(P); VPV++; if (STACK) { STACK.forEach(function (sl) { R.free(sl.m); }); STACK = null; } }
  function morphTo(P, now) { // 器形渐变到 P（now：立刻）
    var T = resampleVP(P); if (now || !VPM) { VPM = T.map(function (q) { return q.slice(); }); VPT = null; setVP(P.length === T.length ? VPM : P); return; }
    VPT = T;
  }
  function tickVP(dt) {
    if (!VPT) return; var done = true, k = 1 - Math.exp(-dt * 3.2);
    for (var i = 0; i < VPT.length; i++) { var d = VPT[i][1] - VPM[i][1]; if (Math.abs(d) > 0.003) { VPM[i][1] += d * k; done = false; } else VPM[i][1] = VPT[i][1]; }
    if (done) { VPT = null; if (FORM) { setVP(FORM.vp); return; } }
    setVP(VPM);
  }
  // ───────────── 第十一版：器缘 = 器种 × 你这一程的手迹 ─────────────
  // 第十版按「走得远／锤得密……」打分取最高，结果一路走得顺的人（比如项目组）几乎都成了同一只觚。
  // 现在改成「抽签」：每种器形先有一份保底（六成平均分给七种），其余四成按你的性情倾斜；
  // 签由器种（每台设备一颗）、第几程、和这一程的手迹指纹（每一步落在哪、每一锤隔了多少毫秒、每一次转到哪）一起摇出。
  // 于是同样走得顺的两个人，器也多半不同；而你走得远、锤得密，又会让对应的器形更常出现。tools/qi_sim.js 有分布模拟。
  var FORM_FIXED = null; // 第十七版：三种器形由器缘抽签
  var QI_BASE = 25, QI_FLOOR = 0.6, QI_BETA = 1.3; // QI_FLOOR：六成按三种平分、四成看手迹——手迹只把签往一边推，不把人锁死在同一种
  var QI_TYP = [34, 14, 3, 200]; // 「寻矿 + 制胎」的典型值：步数（求解器最短 28）、锤数（五锤校形 + 点路面）、转动（一次侧看 + 几回机关）、秒数
  function qiFresh() { return { steps: 0, knocks: 0, turns: 0, secs: 0, fp: 2166136261, kt: 0, kn: 0, lastK: 0 }; }
  function qiFeat(q) {
    q = q || save.qi; if (!q || (!q.steps && !q.knocks && !q.turns)) return [0.5, 0.5, 0.5, 0.5];
    // 第十七版：器形在制胎章末就定下，按「寻矿 + 制胎」两章里的典型值居中（典型玩家每一维≈0.5），免得大家都偏向同一种
    return [clamp(0.5 + (q.steps - QI_TYP[0]) / 30, 0, 1), clamp(0.5 + (q.knocks - QI_TYP[1]) / 22, 0, 1), clamp(0.5 + (q.turns - QI_TYP[2]) / 6, 0, 1), clamp(0.5 + (q.secs - QI_TYP[3]) / 240, 0, 1)];
  }
  function mix32(x) { x = x >>> 0; x ^= x >>> 16; x = Math.imul(x, 0x7feb352d); x ^= x >>> 15; x = Math.imul(x, 0x846ca68b); x ^= x >>> 16; return x >>> 0; }
  function qiProbs(q) { // 次序与 FORMS 相同：香炉 锤密·停久、烛台 转多·走远、花觚 锤轻·快·转少
    var c = qiFeat(q).map(function (x) { return (x - 0.5) * 2; }), w = c[0], k = c[1], t = c[2], m = c[3];
    var sc = [(k + m) / 2, (t + w) / 2, -(k + m + t + w) / 4], z = 0;
    var e = sc.map(function (v, i) { var x = Math.exp(QI_BETA * v + FORMS[i].b); z += x; return x; });
    return e.map(function (x) { return QI_FLOOR / FORMS.length + (1 - QI_FLOOR) * x / z; });
  }
  function qiPick(q) { // 摇签
    if (FORM_FIXED) return formIdx(FORM_FIXED);
    q = q || save.qi; var p = qiProbs(q), u = mix32(mix32(save.seed ^ Math.imul(save.jn || 1, 0x9e3779b1)) ^ (q.fp >>> 0)) / 4294967296, i = 0;
    while (i < p.length - 1 && (u -= p[i]) > 0) i++;
    return i;
  }
  function qiMark(v) { var h = save.qi.fp >>> 0; v = String(v); for (var i = 0; i < v.length; i++) { h ^= v.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } save.qi.fp = h; } // 手迹指纹（FNV-1a）
  function formIdx(id) { for (var i = 0; i < FORMS.length; i++) if (FORMS[i].id === id) return i; return -1; }
  function qiNo() { return 1000 + mix32(save.seed ^ Math.imul(save.jn || 1, 0x85ebca6b)) % 9000; } // 器谱编号：每台设备、每一程各不相同
  var QI_LINE = { lu: '铜胎沉成了一只香炉。', zhutai: '铜胎拔成了一座烛台。', gu: '铜胎长成了一只挺拔的花觚。' };
  var QI_LIKE = { lu: ['锤密', '久', '锤缓'], zhutai: ['转多', '远'], gu: ['锤轻', '快', '直', '转少', '匀'] };
  function qiTraits(q) { // 这一程里确实发生过的事（只说真的）
    q = q || save.qi; var T = [], rh = q.kn > 2 ? q.kt / q.kn : 0;
    if (q.steps >= 45) T.push(['远', '你走了很远的路', (q.steps - 45) / 20 + 0.5]); else if (q.steps > 0 && q.steps <= 30) T.push(['直', '你的步子很干脆', (30 - q.steps) / 10 + 0.3]);
    if (q.knocks >= 25) T.push(['锤密', '你落锤很密', (q.knocks - 25) / 15 + 0.5]); else if (q.knocks > 0 && q.knocks <= 8) T.push(['锤轻', '你落锤很轻', (8 - q.knocks) / 6 + 0.3]);
    if (rh && rh < 0.6) T.push(['锤急', '你的锤声很急', (0.6 - rh) * 2 + 0.3]); else if (rh > 1.5) T.push(['锤缓', '你的锤声很缓', (rh - 1.5) / 2 + 0.3]);
    if (q.turns >= 10) T.push(['转多', '你一回回转动机关', (q.turns - 10) / 8 + 0.5]); else if (q.turns > 0 && q.turns <= 3) T.push(['转少', '你很少多转一下', 0.3]);
    if (q.secs >= 480) T.push(['久', '你停得很久', (q.secs - 480) / 300 + 0.5]); else if (q.secs > 0 && q.secs <= 150) T.push(['快', '你一路走得很快', (150 - q.secs) / 90 + 0.3]);
    if (!T.length) T.push(['匀', '你不急不缓', 0.2]);
    return T.sort(function (a, b) { return b[2] - a[2]; });
  }
  function qiWhy() { // 「你这一程的样子」+「铜胎长成了什么」：两件都是真的，不硬说因果
    var F2 = FORM || FORMS[qiPick(save.qi)], T = qiTraits(), like = QI_LIKE[F2.id] || [], pick = T[0];
    for (var i = 0; i < T.length; i++) if (like.indexOf(T[i][0]) >= 0) { pick = T[i]; break; }
    return pick[1] + '，' + QI_LINE[F2.id];
  }
  function qiLine() { var q = save.qi; return '走了 ' + (q.steps | 0) + ' 步 · 敲了 ' + (q.knocks | 0) + ' 锤 · 转了 ' + (q.turns | 0) + ' 回 · 停了 ' + Math.max(1, Math.round(q.secs / 60)) + ' 分钟'; }
  function lockForm(i, now) { FORM = FORMS[i]; save.form = FORM.id; persist(); morphTo(FORM.vp, now); loadPhoto(); HWE('form', { id: FORM.id }); }
  function newJourney() { // 第十一版：「再走一遍」从寻矿重新开始，就是新的一程——器形重新长
    FORM = null; save.form = null; save.oreColor = null; save.orePick = 0; save.glazeStyle = null; save.glazePick = 0; FINPAT = null; save.qi = qiFresh(); save.jn = (save.jn || 1) + 1; persist(); morphTo(VP0, true); HWE('journey', { jn: save.jn });
  }
  function shapeLive() { // 制胎进行中：每一锤、每一步都重新摇一次签，铜胎朝那只器形变一点；最后由仪式定下
    if (FORM || !S.def || S.idx !== 1) return;
    var i = qiPick(save.qi), m = 0.22 + 0.6 * clamp((save.qi.knocks || 0) / 26, 0, 1), F2 = resampleVP(FORMS[i].vp);
    QI_LIVE = i; morphTo(VP0.map(function (q, j) { return [q[0], q[1] + (F2[j][1] - q[1]) * m]; }));
  }
  // ═════════ 第十五版·器格：八维只用这一程真实发生过的操作 ═════════
  // 每一维先算一个原始值（0..1），再按一张「参考分布」换成「胜过参考玩家的几成」（0.50–0.99）。
  // 参考分布现在是估计值（内测后按 50 局以上的分位数替换 QG_REF）；没走过的章记五成，不参与选器格。
  function qgNow() { return performance.now() / 1000; }
  function qg() {
    if (!save.qg || save.qg.jn !== save.jn) { var d = new Date(); save.qg = { jn: save.jn, t0: {}, dur: {}, orb: 0, oreT: -1, kts: [], top: 0, wrong: {}, recov: [], lastBad: 0, scrub: 0, over: 0, seam: 0, st: {}, sw: 0, meet: -1, hour: d.getHours() + d.getMinutes() / 60 }; }
    return save.qg;
  }
  function qgStart(i) { var q = qg(); if (!q.dur[i]) q.t0[i] = qgNow(); q.st[i] = 0; }
  function qgWin(i) { var q = qg(); if (q.t0[i]) q.dur[i] = Math.round(qgNow() - q.t0[i]); persist(); }
  function qgBad() { var q = qg(); q.wrong[S.idx] = (q.wrong[S.idx] || 0) + 1; q.lastBad = qgNow(); }
  function qgOk() { var q = qg(); if (q.lastBad) { q.recov.push(Math.min(30, qgNow() - q.lastBad)); if (q.recov.length > 40) q.recov.shift(); q.lastBad = 0; } }
  var QG_REF = [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5]; // 参考玩家原始值的中位数（估计）
  function qgRaw() {
    var q = qg(), cl = function (v) { return clamp(v, 0, 1); }, has = function (i) { return q.dur[i] > 0; }, r = [], i;
    // 洞察力：矿脉发现得早 + 全程肯转视角
    r[0] = cl((q.oreT >= 0 ? 0.55 * cl(1 - q.oreT / 90) : 0) + 0.45 * cl(q.orb / 10));
    // 心流度：制胎时落锤的间隔稳不稳（1 − 变异系数），少有长停顿
    (function () { var ts = q.kts, iv = []; for (var j = 1; j < ts.length; j++) iv.push(ts[j] - ts[j - 1]); var gap = iv.filter(function (v) { return v > 8; }).length; iv = iv.filter(function (v) { return v <= 8; });
      if (iv.length < 3) { r[1] = 0.35; return; } var m = iv.reduce(function (a, b) { return a + b; }, 0) / iv.length, sd = Math.sqrt(iv.reduce(function (a, b) { return a + (b - m) * (b - m); }, 0) / iv.length); r[1] = cl((1 - cl(sd / (m + 0.01))) * (1 - 0.15 * gap)); })();
    // 破局力：掐丝用时短 + 提示出来之前自己转到正顶视图
    r[2] = cl(0.6 * cl(1 - ((q.dur[2] || 240) - 45) / 240) + 0.4 * q.top);
    // 审美力：亲手选了矿色、选了花地
    r[3] = cl((save.orePick ? 0.45 : 0) + (save.glazePick ? 0.45 : 0) + 0.1);
    // 大心脏：点错之后多快做出下一步有效动作；烧蓝不犹豫
    (function () { var rc = q.recov.length ? q.recov.reduce(function (a, b) { return a + b; }, 0) / q.recov.length : 4; r[4] = cl(0.6 * cl(1 - (rc - 1) / 10) + 0.4 * cl(1 - ((q.dur[4] || 150) - 40) / 200)); })();
    // 细节控：磨亮之后还在多擦
    r[5] = cl(0.35 + 0.65 * cl(q.over / Math.max(4, q.scrub * 0.35)));
    // 直觉力：镀金章裂隙来回拨的次数少 + 用时短
    r[6] = cl(0.55 * cl(1 - (q.seam - 3) / 8) + 0.45 * cl(1 - ((q.dur[6] || 150) - 35) / 200));
    // 默契值：终章相认得快、换人换得勤
    r[7] = cl(0.5 * (q.meet >= 0 ? cl(1 - (q.meet - 15) / 120) : 0.3) + 0.5 * cl(q.sw / 6));
    for (i = 0; i < 8; i++) if (!has(i) && !(i === 7 && q.meet >= 0)) r[i] = -1;
    return r;
  }
  function qige() { // → { v:[8 个 0.50–0.99], top, sec, rise, xiu, sc }
    var raw = qgRaw(), v = raw.map(function (x, i) { if (x < 0) return 0.5; var d = x - QG_REF[i]; return clamp(0.5 + 0.49 * (d >= 0 ? Math.pow(d / (1 - QG_REF[i]), 0.8) : -Math.pow(-d / QG_REF[i], 1.2)) * 0.98 + 0.01, 0.5, 0.99); });
    var ord = [0, 1, 2, 3, 4, 5, 6, 7].filter(function (i) { return raw[i] >= 0; }).sort(function (a, b) { return v[b] - v[a] || a - b; });
    if (ord.length < 2) ord = [3, 2].concat(ord);
    var q = qg(), h = q.hour, sc = '子丑寅卯辰巳午未申酉戌亥'.charAt(Math.floor(((h + 1) % 24) / 2)), xiu = Math.floor(((h + 6) % 24) / 24 * 28) % 28;
    return { v: v, top: ord[0], sec: ord[1], rise: Math.floor(xiu / 3.5) % 8, xiu: xiu, sc: sc, raw: raw };
  }
  function qiTick(dt) {
    if (FORM || !S.def || S.idx > 1) return;
    if (S.mode === 'play') { save.qi.secs += dt; S.qiSave = (S.qiSave || 0) + dt; if (S.qiSave > 5) { S.qiSave = 0; persist(); } }
  }
  function qiCount(k, v) {
    if (FORM || !S.def || S.idx > 1 || S.mode !== 'play') return; var q = save.qi; q[k] = (q[k] || 0) + 1;
    var now = performance.now();
    if (k === 'knocks') { if (q.lastK && now - q.lastK < 4000) { q.kt += (now - q.lastK) / 1000; q.kn++; } q.lastK = now; }
    qiMark(k.charAt(0) + (v == null ? '' : v) + ':' + Math.round(now / 40)); // 毫秒级的节奏：没有两个人会完全一样
    if (k !== 'steps' || S.idx === 1) shapeLive();
  }
  if (save.form && formIdx(save.form) < 0) save.form = null; // 第十七版：旧存档里的梅瓶等器形已不在五供之列，重新由器缘定
  if (save.form && formIdx(save.form) >= 0) { FORM = FORMS[formIdx(save.form)]; morphTo(FORM.vp, true); } else { save.form = null; morphTo(VP0, true); }
  function vasePath(c, cx, cy, h, P, noExt) { // 第十版：按剖面密采样成折线（任何器形都顺滑）；第十七版：定形后的炉带上冲耳与两侧足
    var mine = !P || P === VP || (FORM && P === FORM.vp); P = P || VP; var w = h * 0.5, y0 = cy + h / 2, N = 96, i, pts = [], body = [];
    for (i = 0; i <= N; i++) pts.push([profAt(P, i / N) * w, y0 - i / N * h]);
    for (i = 0; i <= N; i++) body.push([cx + pts[i][0], pts[i][1]]);
    for (i = N; i >= 0; i--) body.push([cx - pts[i][0], pts[i][1]]);
    c.beginPath(); c.moveTo(cx - pts[0][0], pts[0][1]); body.forEach(function (q) { c.lineTo(q[0], q[1]); }); c.closePath();
    if (mine && !noExt && FORM && FORM.ext && !VPT) { var sa = polyArea(body) > 0; extraPolys(cx, cy, h, FORM).forEach(function (E) { if ((polyArea(E) > 0) !== sa) E = E.slice().reverse(); c.moveTo(E[0][0], E[0][1]); for (var k = 1; k < E.length; k++) c.lineTo(E[k][0], E[k][1]); c.closePath(); }); }
  }
  function vr(h, y, P) { return profAt(P || VP, y) * h * 0.5; } // 高度 y(0..1) 处的半宽
  // ───────────── 第十七版：五供的纹带（自下而上 t0..t1） ─────────────
  // foot 鎏金兽足 · gilt 鎏金带 · meander 回纹 · lotus 缠枝莲 · leaf 蕉叶（花觚颈部，粉红地）· petal 莲瓣
  var DECO2 = {
    lu: [[0, 0.2, 'gilt'], [0.2, 0.25, 'gilt'], [0.25, 0.53, 'lotus'], [0.53, 0.62, 'lotus'], [0.62, 0.635, 'gilt'], [0.635, 0.68, 'meander'], [0.68, 0.79, 'gilt'], [0.79, 1, 'gilt']],
    zhutai: [[0, 0.035, 'meander'], [0.035, 0.24, 'lotus'], [0.24, 0.27, 'gilt'], [0.27, 0.4, 'lotus'], [0.4, 0.45, 'meander'], [0.45, 0.545, 'lotus'], [0.545, 0.575, 'meander'], [0.575, 0.76, 'lotus'], [0.76, 0.85, 'gilt'], [0.85, 0.89, 'meander'], [0.89, 1, 'gilt']],
    gu: [[0, 0.035, 'meander'], [0.035, 0.17, 'petal'], [0.17, 0.2, 'gilt'], [0.2, 0.55, 'lotus'], [0.55, 0.58, 'gilt'], [0.58, 0.66, 'meander'], [0.66, 0.69, 'gilt'], [0.69, 0.955, 'leaf'], [0.955, 1, 'meander']]
  };
  function decoOf(F) { return DECO2[(F || FORM || {}).id] || [[0, 0.1, 'petal'], [0.1, 0.8, 'lotus'], [0.8, 0.9, 'meander'], [0.9, 1, 'gilt']]; }
  function paintDeco(c, cx, cy, h, kw, ke, ks, kg, t, F) {
    if (kw <= 0 && ke <= 0) return;
    var y0 = cy + h / 2, Y = function (y) { return y0 - y * h; }, kc = craft(), P = F ? F.vp : VP, vrr = function (y) { return profAt(P, y) * h * 0.5; };
    var gnd = hex(kc.ground), heads = kc.heads || [kc.flower], i;
    var sat = function (col, a) { var q = mixc(mixc(col, [0.45, 0.45, 0.45], 0.45 * (1 - ks)), [0, 0, 0], 0); return rgba(q, a); };
    decoOf(F).forEach(function (b) {
      var t0 = b[0], t1 = b[1], ty = b[2], yA = Y(t1), yB = Y(t0), hb = yB - yA, wm = Math.max(vrr(t0), vrr(t1), vrr((t0 + t1) / 2)) * 1.05;
      if (ke > 0) { // 釉 / 金
        var col = ty === 'gilt' ? hex(WG.au) : ty === 'meander' ? hex(WG.bl) : ty === 'leaf' ? hex(WG.pk) : gnd;
        c.fillStyle = ty === 'gilt' ? rgba(mixc(hex('#8a5a32'), hex(WG.au), kg), ke) : sat(col, ke); c.fillRect(cx - wm - 2, yA, wm * 2 + 4, hb + 0.5);
        if (ty === 'lotus') for (i = 0; i < 5; i++) { var px = cx + (i - 2) * wm * 0.4, py = yA + hb * (0.5 + 0.18 * Math.sin(i * 2.1)), pr = Math.min(hb * 0.2, wm * 0.14); c.fillStyle = sat(hex(heads[i % heads.length]), ke); c.beginPath(); c.arc(px, py, pr, 0, 6.2832); c.fill(); c.fillStyle = sat(hex(kc.leaf || WG.bl), ke); c.beginPath(); c.ellipse(px + pr * 1.6, py - pr * 0.8, pr * 0.7, pr * 0.35, -0.5, 0, 6.2832); c.fill(); }
        if (ty === 'leaf') for (i = -3; i <= 3; i++) { var lx = cx + i * wm * 0.3; c.fillStyle = sat(hex(i % 2 ? WG.bl : WG.gr), ke); c.beginPath(); c.moveTo(lx - wm * 0.11, yB); c.lineTo(lx, yA + hb * 0.12); c.lineTo(lx + wm * 0.11, yB); c.fill(); }
        if (ty === 'petal') for (i = -3; i <= 3; i++) { var qx = cx + i * wm * 0.3; c.fillStyle = sat(hex(i % 2 ? WG.co : WG.ye), ke * 0.9); c.beginPath(); c.ellipse(qx, yB - hb * 0.42, wm * 0.09, hb * 0.32, 0, 0, 6.2832); c.fill(); }
      }
      if (kw > 0 && ty !== 'gilt') { // 金丝
        c.save(); c.strokeStyle = 'rgba(' + (220 + 35 * kg) + ',' + (176 + 50 * kg) + ',' + (90 + 50 * kg) + ',' + kw + ')'; c.lineWidth = 0.8 + 0.6 * kg;
        if (kg > 0) { c.shadowColor = 'rgba(255,220,140,' + 0.7 * kg + ')'; c.shadowBlur = 5 * kg; }
        c.beginPath(); c.moveTo(cx - wm, yA); c.lineTo(cx + wm, yA); c.moveTo(cx - wm, yB); c.lineTo(cx + wm, yB); c.stroke();
        if (ty === 'meander') { var st2 = Math.max(4, hb * 0.9), m0 = yA + hb * 0.2, m1 = yB - hb * 0.2; c.beginPath(); for (var xm = cx - wm; xm < cx + wm; xm += st2) { c.moveTo(xm, m1); c.lineTo(xm, m0); c.lineTo(xm + st2 * 0.7, m0); c.lineTo(xm + st2 * 0.7, (m0 + m1) / 2); c.lineTo(xm + st2 * 0.35, (m0 + m1) / 2); } c.stroke(); }
        if (ty === 'lotus') { c.beginPath(); for (i = 0; i <= 40; i++) { var u = -1 + i / 20, yy = yA + hb * (0.5 + 0.28 * Math.sin(u * 7 + 0.5)); if (i) c.lineTo(cx + u * wm, yy); else c.moveTo(cx + u * wm, yy); } c.stroke(); for (i = 0; i < 5; i++) { var sx = cx + (i - 2) * wm * 0.4, sy = yA + hb * (0.5 + 0.18 * Math.sin(i * 2.1)); c.beginPath(); c.arc(sx, sy, Math.min(hb * 0.2, wm * 0.14), 0, 6.2832); c.stroke(); } }
        if (ty === 'leaf') { c.beginPath(); for (i = -3; i <= 3; i++) { var lx2 = cx + i * wm * 0.3; c.moveTo(lx2 - wm * 0.11, yB); c.lineTo(lx2, yA + hb * 0.12); c.lineTo(lx2 + wm * 0.11, yB); c.moveTo(lx2, yA + hb * 0.2); c.lineTo(lx2, yB); } c.stroke(); }
        if (ty === 'petal') { c.beginPath(); for (i = -3; i <= 3; i++) { var qx2 = cx + i * wm * 0.3; c.ellipse(qx2, yB - hb * 0.42, wm * 0.09, hb * 0.32, 0, 0, 6.2832); } c.stroke(); }
        c.restore();
      }
    });
  }
  function drawVase(c, cx, cy, h, st, t) {
    h *= VFIT;
    var k = function (n) { return clamp(st - n + 1, 0, 1); }, y0 = cy + h / 2, Y = function (y) { return y0 - y * h; }, i;
    c.save();
    if (k(8) > 0) { var g0 = c.createRadialGradient(cx, cy, h * 0.1, cx, cy, h * 0.6); g0.addColorStop(0, 'rgba(255,226,160,' + 0.5 * k(8) + ')'); g0.addColorStop(1, 'rgba(255,226,160,0)'); c.fillStyle = g0; c.fillRect(cx - h * 0.6, cy - h * 0.6, h * 1.2, h * 1.2); }
    // 空器：虚线金轮廓
    vasePath(c, cx, cy, h); c.setLineDash([3, 5]); c.lineWidth = 1; c.strokeStyle = S.pal && S.pal.dark ? 'rgba(255,226,150,' + (0.6 * (1 - k(2)) + 0.05) + ')' : 'rgba(176,128,40,' + (0.7 * (1 - k(2)) + 0.05) + ')'; c.stroke(); c.setLineDash([]);
    // 一 色样：几粒蓝矿在器旁浮着
    if (k(1) > 0) for (i = 0; i < 5; i++) { var a = t * 0.4 + i * 1.26, rx = cx + Math.cos(a) * h * 0.38, ry = cy + Math.sin(a * 1.3) * h * 0.12 + h * 0.05; var gg = c.createRadialGradient(rx, ry, 0, rx, ry, 7); gg.addColorStop(0, 'rgba(110,190,255,' + 0.9 * k(1) * (1 - k(4)) + ')'); gg.addColorStop(1, 'rgba(110,190,255,0)'); c.fillStyle = gg; c.fillRect(rx - 7, ry - 7, 14, 14); }
    c.save(); vasePath(c, cx, cy, h); c.clip();
    // 二 铜胎
    if (k(2) > 0) { var gc = c.createLinearGradient(cx - h * 0.3, 0, cx + h * 0.3, 0); gc.addColorStop(0, 'rgba(70,42,26,' + k(2) + ')'); gc.addColorStop(0.42, 'rgba(178,112,64,' + k(2) + ')'); gc.addColorStop(1, 'rgba(60,36,24,' + k(2) + ')'); c.fillStyle = gc; c.fillRect(cx - h, cy - h, h * 2, h * 2); }
    // 第十七版：纹带按五供实物分（DECO2）——三 掐丝描金丝、四 点蓝上釉、五 烧蓝釉色转亮、七 镀金口足
    paintDeco(c, cx, cy, h, k(3), k(4), k(5), k(7), t);
    // 六 磨光：一道竖向高光
    if (k(6) > 0) { var gh = c.createLinearGradient(cx - h * 0.22, 0, cx - h * 0.05, 0); gh.addColorStop(0, 'rgba(255,255,255,0)'); gh.addColorStop(0.5, 'rgba(255,255,255,' + 0.38 * k(6) + ')'); gh.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gh; c.fillRect(cx - h * 0.25, Y(0.95), h * 0.22, h * 0.9); }
    c.restore();
    if (k(2) > 0) { vasePath(c, cx, cy, h); c.lineWidth = 1.2 + k(7); c.strokeStyle = 'rgba(255,226,150,' + (0.35 + 0.5 * k(7)) * k(2) + ')'; c.stroke(); }
    c.restore();
  }


  // ───────────── 器即空间（一）：背景水雾里的淡墨瓶影 ─────────────
  // 平时几乎隐身；完成一道工序的瞬间，对应的那一圈像宣纸吸墨般亮起，随后沉回去。
  var BANDS = [[0, 0.1], [0.1, 0.3], [0.3, 0.46], [0.46, 0.6], [0.6, 0.74], [0.74, 0.86], [0.86, 1]];
  var BANDC = ['#3fb6a8', '#b5794b', '#5a9cf0', '#ff8a3c', '#2b7cf0', '#f0c860', '#ffe0a0', '#ffe0a0'];
  function inkBox() { var h = Math.min(H * 0.9, W * 1.7) * VFIT; return { cx: W / 2, h: h, cy: H * 0.965 - h / 2 }; }
  function bandPoint(k) { var b = inkBox(), r = BANDS[Math.min(k, 6)]; return [b.cx, b.cy + b.h / 2 - (r[0] + r[1]) / 2 * b.h]; }
  // 器影独占 #vz 画布。器形、釉层和闪光都未变化时，沿用上次的完整像素。
  var inkStamp = null;
  function drawInkVase(c, t) {
    var blank = !S.pal || S.mode === 'stack' || S.mode === 'final' || S.mode === 'dive' || S.mode === 'open' || S.mode === 'fin';
    if (blank) {
      if (inkStamp) { c.clearRect(0, 0, W, H); inkStamp = null; }
      return;
    }
    if (inkStamp && inkStamp.v === VPV && inkStamp.form === FORM && inkStamp.tween === !!VPT &&
        inkStamp.dark === S.pal.dark && inkStamp.st === S.vase.st && inkStamp.flash === S.vz.flash &&
        inkStamp.band === S.vz.band) return;
    inkStamp = { v: VPV, form: FORM, tween: !!VPT, dark: S.pal.dark, st: S.vase.st, flash: S.vz.flash, band: S.vz.band };
    c.clearRect(0, 0, W, H); // 方案三：终章也画天上那只淡淡的器影（与各章一致）
    var b = inkBox(), cx = b.cx, h = b.h, cy = b.cy, y0 = cy + h / 2, dark = !!S.pal.dark, ink = dark ? [0.92, 0.88, 0.8] : [0.25, 0.2, 0.3], k, i;
    var Y = function (y) { return y0 - y * h; };
    c.save(); vasePath(c, cx, cy, h);
    var g = c.createLinearGradient(cx - h * 0.3, 0, cx + h * 0.3, 0); g.addColorStop(0, rgba(ink, 0.015)); g.addColorStop(0.42, rgba(ink, dark ? 0.06 : 0.05)); g.addColorStop(1, rgba(ink, 0.02));
    c.fillStyle = g; c.fill(); c.lineWidth = 1; c.strokeStyle = rgba(ink, dark ? 0.09 : 0.08); c.stroke();
    c.clip();
    for (k = 0; k < 7; k++) { // 已完成的工序：留下很淡的釉色与金线
      var lit = clamp(S.vase.st - k, 0, 1); if (lit <= 0) continue;
      var r = BANDS[k]; c.fillStyle = rgba(BANDC[k], 0.065 * lit); c.fillRect(cx - h, Y(r[1]), h * 2, Y(r[0]) - Y(r[1]));
      c.strokeStyle = rgba('#e8c46a', 0.2 * lit); c.lineWidth = 0.8; c.beginPath(); c.moveTo(cx - h, Y(r[1])); c.lineTo(cx + h, Y(r[1])); c.stroke();
      if (k === 2 || k === 6) { c.beginPath(); for (i = 0; i <= 60; i++) { var u = -1 + i / 30, yy = (r[0] + r[1]) / 2 + Math.sin(u * 9) * (r[1] - r[0]) * 0.25, w3 = vr(h, yy) * 0.92; if (i) c.lineTo(cx + u * w3, Y(yy)); else c.moveTo(cx + u * w3, Y(yy)); } c.stroke(); }
    }
    var f = S.vz.flash, kb = S.vz.band;
    if (f > 0.01) { // 当前工序：吸墨般晕开
      var rr = kb >= 7 ? [0, 1] : BANDS[kb], my = Y((rr[0] + rr[1]) / 2), rad = h * (0.25 + 0.5 * (1 - f) + (kb >= 7 ? 0.4 : 0));
      if (kb < 7) { c.save(); c.beginPath(); c.rect(cx - h, Y(rr[1]), h * 2, Y(rr[0]) - Y(rr[1])); c.clip(); }
      var gg = c.createRadialGradient(cx, my, 0, cx, my, rad); gg.addColorStop(0, rgba(BANDC[kb], 0.55 * f)); gg.addColorStop(0.6, rgba(BANDC[kb], 0.3 * f)); gg.addColorStop(1, rgba(BANDC[kb], 0));
      c.fillStyle = gg; c.fillRect(cx - h, cy - h, h * 2, h * 2);
      c.strokeStyle = rgba('#ffe0a0', 0.7 * f); c.lineWidth = 1.2; c.beginPath(); c.moveTo(cx - h, Y(rr[1])); c.lineTo(cx + h, Y(rr[1])); c.moveTo(cx - h, Y(rr[0])); c.lineTo(cx + h, Y(rr[0])); c.stroke();
      if (kb < 7) c.restore();
    }
    c.restore();
  }

  // 负空间瓶影：两塔之间的留白，被金丝弧线围成一只瓶
  function drawNegVase(t) {
    var nv = S.def.negVase, a = proj([nv.l[0], nv.y1, 0]), b = proj([nv.r[0], nv.y1, 0]), c0 = proj([nv.l[0], nv.y0, 0]);
    var cx = (a[0] + b[0]) / 2, top = Math.min(a[1], b[1]), bot = c0[1], h = bot - top, w = Math.abs(b[0] - a[0]);
    var grow = clamp(t / 0.7, 0, 1), al = t < 1.2 ? 1 : clamp(1 - (t - 1.2) / 2, 0, 1), sc = w / (h * 2 * vmaxR());
    fx.save(); fx.translate(cx, top + h / 2); fx.scale(sc, 1); fx.translate(-cx, -(top + h / 2));
    vasePath(fx, cx, top + h / 2, h);
    var g = fx.createRadialGradient(cx, top + h * 0.45, 0, cx, top + h * 0.45, h * 0.6); g.addColorStop(0, 'rgba(255,244,220,' + 0.22 * al * grow + ')'); g.addColorStop(1, 'rgba(255,244,220,0)');
    fx.fillStyle = g; fx.fill();
    fx.setLineDash([h * 3 * grow, h * 3]); fx.lineWidth = 1.6 / sc; fx.strokeStyle = 'rgba(255,214,130,' + 0.85 * al + ')'; fx.shadowColor = 'rgba(255,200,120,' + al + ')'; fx.shadowBlur = 10; fx.stroke();
    fx.restore();
  }
  // ───────────── 器即空间（二）：开场三秒，俯身入器 ─────────────
  function drawDive(c, t) {
    var T1 = 0.8, T2 = 2.7, T3 = 3.5, z = 1;
    if (t > T1) z = Math.exp(Math.pow(clamp((t - T1) / (T2 - T1), 0, 1), 1.6) * 3.2);
    var vh = Math.min(H * 0.44, W * 0.62), cx = W / 2, base = H * 0.72, cy = base - vh / 2, mx = cx, my = base - vh * 0.985;
    c.save();
    c.fillStyle = '#0c0a09'; c.fillRect(0, 0, W, H);
    c.translate(mx, my); c.scale(z, z); c.translate(-mx, -my);
    var g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#120f0d'); g.addColorStop(1, '#231a13'); c.fillStyle = g; c.fillRect(-W, -H, W * 3, H * 3);
    g = c.createRadialGradient(W * 0.28, H * 0.42, 0, W * 0.28, H * 0.42, W * 0.6); g.addColorStop(0, 'rgba(255,170,90,0.28)'); g.addColorStop(1, 'rgba(255,170,90,0)'); c.fillStyle = g; c.fillRect(-W, -H, W * 3, H * 3);
    c.fillStyle = '#3a2a1e'; c.beginPath(); c.moveTo(-W, base + 4); c.lineTo(W * 2, base + 4); c.lineTo(W * 2, H * 3); c.lineTo(-W, H * 3); c.fill();
    c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 1; for (var i = 0; i < 9; i++) { c.beginPath(); c.moveTo(-W, base + 12 + i * 14); c.lineTo(W * 2, base + 10 + i * 15); c.stroke(); }
    g = c.createRadialGradient(cx, base + 6, 0, cx, base + 6, vh * 0.5); g.addColorStop(0, 'rgba(0,0,0,0.5)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(cx - vh, base - 20, vh * 2, 60);
    vasePath(c, cx, cy, vh, VP0); // 第十版：俯身走进的，永远是那只还没成形的「坯」
    g = c.createLinearGradient(cx - vh * 0.3, 0, cx + vh * 0.3, 0); g.addColorStop(0, '#24170f'); g.addColorStop(0.35, '#6a4630'); g.addColorStop(0.55, '#4a3020'); g.addColorStop(1, '#1a110b');
    c.fillStyle = g; c.fill(); c.strokeStyle = 'rgba(220,170,110,0.35)'; c.lineWidth = 1; c.stroke();
    c.save(); vasePath(c, cx, cy, vh, VP0); c.clip(); var rn = rnd(3);
    for (i = 0; i < 14; i++) { var px = cx + (rn() - 0.5) * vh * 0.6, py = cy + (rn() - 0.3) * vh * 0.8, pr = vh * (0.03 + rn() * 0.06); g = c.createRadialGradient(px, py, 0, px, py, pr); g.addColorStop(0, 'rgba(95,165,150,0.35)'); g.addColorStop(1, 'rgba(95,165,150,0)'); c.fillStyle = g; c.fillRect(px - pr, py - pr, pr * 2, pr * 2); }
    c.restore();
    var mw = VP0[VP0.length - 1][1] * vh * 0.5; c.fillStyle = '#050403'; c.beginPath(); c.ellipse(mx, my, mw, mw * 0.32, 0, 0, 6.2832); c.fill();
    c.strokeStyle = 'rgba(230,180,120,0.5)'; c.lineWidth = 1.2; c.beginPath(); c.ellipse(mx, my, mw, mw * 0.32, 0, 0, 6.2832); c.stroke();
    c.restore();
    var dk = t < T2 ? clamp((t - (T2 - 0.6)) / 0.6, 0, 1) : 1 - clamp((t - T2) / (T3 - T2), 0, 1);
    if (t < 0.6) dk = Math.max(dk, 1 - t / 0.6);
    c.fillStyle = 'rgba(5,4,3,' + dk + ')'; c.fillRect(0, 0, W, H);
    if (t > T2) { c.globalAlpha = 1 - clamp((t - T2) / (T3 - T2), 0, 1); c.fillStyle = '#050403'; c.globalAlpha *= 0; c.globalAlpha = 1; }
  }

  // ───────────── 器即空间（三）：终章拉远，七重空间叠合成器 ─────────────
  var STACK = null, SH = 8;
  function buildStack() {
    if (STACK) return STACK;
    var cols = { stone: hex('#7c7f92'), cu: hex('#a8714a'), au: hex('#d9b45a'), auL: hex('#ffe9b0'), tq: hex('#3fb6a8'), co: hex('#e0786a'), ye: hex('#f0c24b'), lb: hex('#3a6fc4'), gb: hex('#2b7cf0'), fire: hex('#ff8a3c') };
    STACK = BANDS.map(function (r, k) {
      var g = new G.Geo(), prof = [], n = 7, j, y;
      for (j = 0; j <= n; j++) { var f = r[0] + (r[1] - r[0]) * j / n; prof.push([vr(SH, f), f * SH]); }
      var shrink = function (q) { return prof.map(function (p) { return [p[0] * q, p[1]]; }); };
      if (k === 0) { g.m = 0; g.lathe(0, 0, 0, prof, cols.stone, 28); g.m = 3; g.e = 0.6; for (j = 0; j < 10; j++) { var a = j * 0.628, rr = vr(SH, 0.05); g.frustum(Math.cos(a) * rr, 0.25, Math.sin(a) * rr, 0.09, 0, 0.3 + (j % 3) * 0.12, j % 2 ? cols.tq : cols.co); } g.e = 0; }
      else if (k === 1) { g.m = 1; g.lathe(0, 0, 0, prof, cols.cu, 28); }
      else if (k === 2) { // 镂空金丝笼，里面是铜胎
        g.m = 1; g.lathe(0, 0, 0, shrink(0.86), cols.cu, 24); g.m = 2;
        for (j = 0; j < 20; j++) { var aa = j / 20 * 6.2832; for (var q = 0; q < n; q++) { var p0 = prof[q], p1 = prof[q + 1]; g.rod([Math.cos(aa) * p0[0], p0[1], Math.sin(aa) * p0[0]], [Math.cos(aa) * p1[0], p1[1], Math.sin(aa) * p1[0]], 0.018, cols.au, 5); } }
        for (y = 0; y <= n; y += 2) g.cyl(0, prof[y][1] - 0.02, 0, prof[y][0] + 0.02, prof[y][0] + 0.02, 0.04, cols.au, 28);
      }
      else if (k === 3) { g.m = 3; g.lathe(0, 0, 0, prof, cols.tq, 28); g.e = 0.3; for (j = 0; j < 12; j++) { var a3 = j * 0.5236, ym = (r[0] + r[1]) / 2, r3 = vr(SH, ym); g.sphere(Math.cos(a3) * r3, ym * SH, Math.sin(a3) * r3, 0.16, [cols.co, cols.ye, cols.lb][j % 3], 10); } g.e = 0; }
      else if (k === 4) { g.m = 3; g.lathe(0, 0, 0, prof, cols.lb, 28); g.m = 6; g.e = 1; var ym4 = (r[0] + r[1]) / 2; g.cyl(0, ym4 * SH - 0.06, 0, vr(SH, ym4) + 0.015, vr(SH, ym4) + 0.015, 0.12, cols.fire, 28); g.e = 0; }
      else if (k === 5) { g.m = 3; g.lathe(0, 0, 0, prof, cols.gb, 28); }
      else { g.m = 2; g.lathe(0, 0, 0, prof, cols.au, 28); }
      g.m = 2; g.cyl(0, r[0] * SH - 0.03, 0, vr(SH, r[0]) + 0.03, vr(SH, r[0]) + 0.03, 0.06, cols.auL, 28);
      return { m: R.mesh(g), r: r };
    });
    return STACK;
  }
  function stackList(t) {
    var list = [];
    buildStack().forEach(function (sl, k) {
      var ti = 0.6 + k * 0.62, pr = clamp((t - ti) / 1.25, 0, 1), e = ease(pr);
      if (pr <= 0) return;
      var dy = (1 - e) * (-7 - k * 0.6), spin = (1 - e) * (1.4 + k * 0.2);
      list.push({ m: sl.m, model: M.chain(M.tr(0, dy, 0), M.rot('y', spin)), o: { alpha: Math.min(1, pr * 1.6), emis: t > 5.6 ? 0.08 * Math.sin((t - 5.6) * 2) * Math.exp(-(t - 5.6) * 0.5) : 0 } });
    });
    return list;
  }

  // ───────────── 粒子 / 特效 ─────────────
  function initDust() {
    var t = S.pal.fx, n = t === 'ember' ? 46 : t === 'star' ? 40 : t === 'grit' ? 30 : 40; S.dust = [];
    for (var i = 0; i < n; i++) S.dust.push({ x: Math.random(), y: Math.random(), r: 0.5 + Math.random(), ph: Math.random() * 6.28, sp: 0.5 + Math.random() });
  }
  function glowDot(x, y, r, col, a) {
    if (!(r > 0.5) || !(a > 0.002)) return;
    var g = fx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, rgba(col, a)); g.addColorStop(1, rgba(col, 0));
    fx.fillStyle = g; fx.beginPath(); fx.arc(x, y, r, 0, 6.2832); fx.fill();
  }
  var parts = [];
  function burst(p, n, col, sp, life, grav) { for (var i = 0; i < n; i++) parts.push({ p: p.slice(), v: [(Math.random() - 0.5) * sp, Math.random() * sp * 0.8, (Math.random() - 0.5) * sp], t: 0, life: life * (0.6 + Math.random() * 0.6), col: col, g: grav || 0, r: 1 + Math.random() * 2 }); }
  function lampPos(c) {
    if (c.lanP) return c.lanP;
    // 首次载入前的估值，后续用整张图内的灯芯位置。
    var p = c.foot || c.pos, f = c.node ? faceOf(c) : c.face;
    return [p[0] - Math.cos(f) * 0.23 + Math.sin(f) * 0.12, p[1] + (c.raised ? 0.96 : 0.22), p[2] + Math.sin(f) * 0.23 + Math.cos(f) * 0.12];
  }
  function riteBG() {
    if (!RITEBG) return; var k = clamp(S.riteK || 0, 0, 1); bg.save(); bg.setTransform(1, 0, 0, 1, 0, 0);
    bg.drawImage(RITEBG.a, 0, 0); if (k > 0.002) { bg.globalAlpha = k; bg.drawImage(RITEBG.b, 0, 0); } bg.restore();
  }
  function seamBG() {
    if (!SEAMBG || S.seamV === null || !S.world) return;
    var sx = clamp(seamX(S.seamV), -2, W + 2) * DPR; bg.save(); bg.setTransform(1, 0, 0, 1, 0, 0);
    bg.drawImage(SEAMBG.cold, 0, 0); if (sx > 0) { bg.beginPath(); bg.rect(0, 0, sx, bgc.height); bg.clip(); bg.drawImage(SEAMBG.warm, 0, 0); }
    bg.restore();
  }
  function drawSeam(t) { // 带金珠的金丝裂隙（第十五版：珠子是霜白芯 + 墨圈 + 金边，在炉火红和霜夜蓝上都看得清；一道短拖影指向裂隙）
    if (!S.def.seam || S.seamV === null || (S.mode !== 'play' && S.mode !== 'end' && S.mode !== 'intro')) return;
    var sx = seamX(S.seamV), by = seamBeadY(), a = S.ga, nud = 0;
    FM.forEach(function (f) { if (f.k === 'bead') nud = f.dir * 16 * Math.sin(Math.PI * Math.min(1, f.t / f.dur)); });
    fx.save(); fx.globalAlpha = a; fx.globalCompositeOperation = 'lighter';
    var g = fx.createLinearGradient(sx - 18, 0, sx + 18, 0); g.addColorStop(0, 'rgba(255,140,60,0)'); g.addColorStop(0.45, 'rgba(255,170,80,0.10)'); g.addColorStop(0.55, 'rgba(160,200,255,0.10)'); g.addColorStop(1, 'rgba(160,200,255,0)'); fx.fillStyle = g; fx.fillRect(sx - 18, 0, 36, H);
    fx.strokeStyle = 'rgba(255,226,150,0.85)'; fx.lineWidth = 1.3; fx.beginPath(); for (var y = 0; y <= H; y += 12) fx.lineTo(sx + Math.sin(y * 0.05 + t * 2) * 1.2, y); fx.stroke();
    // 短拖影：从珠子往下，顺着裂隙淡出（指向裂隙）；拖动 / 先动一次时，影子拖在身后
    var bx = sx + nud, tl = S.seamDrag ? 0 : 1, flow = fract(t * 0.6);
    var gt = fx.createLinearGradient(bx, by + 8, bx, by + 46); gt.addColorStop(0, 'rgba(240,246,255,' + 0.55 * tl + ')'); gt.addColorStop(1, 'rgba(240,246,255,0)'); fx.fillStyle = gt; fx.beginPath(); fx.moveTo(bx - 3.2, by + 6); fx.lineTo(bx + 3.2, by + 6); fx.lineTo(bx, by + 46); fx.closePath(); fx.fill();
    glowDotOn(fx, bx, by + 10 + flow * 32, 3, '#f4f8ff', 0.55 * tl * (1 - flow));
    if (nud) { var gs = fx.createLinearGradient(bx, 0, bx - Math.sign(nud) * 30, 0); gs.addColorStop(0, 'rgba(240,246,255,0.45)'); gs.addColorStop(1, 'rgba(240,246,255,0)'); fx.fillStyle = gs; fx.fillRect(Math.min(bx, bx - Math.sign(nud) * 30), by - 3, 30, 6); }
    fx.globalCompositeOperation = 'source-over';
    glowDot(bx, by, 22, '#eef4ff', 0.45);
    fx.fillStyle = '#f6f9ff'; fx.beginPath(); fx.arc(bx, by, 7.5, 0, 6.2832); fx.fill();
    fx.strokeStyle = 'rgba(24,16,34,0.9)'; fx.lineWidth = 2; fx.beginPath(); fx.arc(bx, by, 8.6, 0, 6.2832); fx.stroke();
    fx.strokeStyle = 'rgba(255,214,120,0.95)'; fx.lineWidth = 1.2; fx.beginPath(); fx.arc(bx, by, 10.4, 0, 6.2832); fx.stroke();
    fx.fillStyle = 'rgba(190,205,235,0.9)'; fx.beginPath(); fx.arc(bx + 2, by + 2, 3, 0, 6.2832); fx.fill();
    fx.restore();
  }
  // 镀金：冷定接通时桥沿金线亮一遍；过桥时一点金辉沿足下铜边游走，留下安静的镀金细边
  function giltFX(dt, t) {
    if (!S.world || !S.def.seam) return;
    for (var i = S.gRun.length - 1; i >= 0; i--) {
      var r = S.gRun[i]; r.t += dt; var u = r.t / (r.slow ? 1.1 : 0.8); if (u >= 1.2) { S.gRun.splice(i, 1); if (r.gild) r.p.gildEdge = 1; continue; }
      var Q = partRim(r.p, r.p.nodes[0].c[1] + 0.53), per = 0; for (var j = 0; j < 4; j++) per += Math.hypot(Q[(j + 1) % 4][0] - Q[j][0], Q[(j + 1) % 4][1] - Q[j][1]);
      fx.save(); fx.globalCompositeOperation = 'lighter'; fx.lineCap = 'round'; fx.lineJoin = 'round'; pathQ(fx, Q);
      if (r.gild) { fx.strokeStyle = 'rgba(255,214,120,' + 0.4 * Math.min(1, u) + ')'; fx.lineWidth = 1.2; fx.setLineDash([per * Math.min(1, u), per]); fx.stroke(); }
      fx.strokeStyle = 'rgba(255,236,170,' + 0.9 * Math.min(1, (1.2 - u) * 4) + ')'; fx.lineWidth = 2.2; fx.shadowColor = 'rgba(255,214,120,0.9)'; fx.shadowBlur = 9; fx.setLineDash([per * 0.07, per]); fx.lineDashOffset = -per * Math.min(1, u); fx.stroke(); fx.restore();
    }
    S.world.parts.forEach(function (p) { if (!p.gildEdge) return; var Q = partRim(p, p.nodes[0].c[1] + 0.53); fx.save(); fx.strokeStyle = 'rgba(255,214,120,0.32)'; fx.lineWidth = 1; pathQ(fx, Q); fx.stroke(); fx.restore(); });
    void t;
  }
  function drawFX(dt) {
    var pal = S.pal, t = S.t, i, d, s, ppu = S.cam.ppu;
    fx.clearRect(0, 0, W, H);
    if (SEAMBG && S.world && (S.mode === 'play' || S.mode === 'end' || S.mode === 'intro' || S.mode === 'card')) seamBG();
    if (RITEBG && S.world && S.def && S.def.rite && (S.mode === 'play' || S.mode === 'end' || S.mode === 'intro' || S.mode === 'card') && Math.abs((S.riteK || 0) - (S.riteKd || 0)) > 0.004) { S.riteKd = S.riteK; riteBG(); }
    drawInkVase(vzx, t);
    if (S.mode === 'dive') { drawDive(fx, S.diveT || 0); return; }
    if (S.mode === 'title' || S.mode === 'load' || S.mode === 'open' || S.mode === 'trans' || S.mode === 'fin' || S.mode === 'final' || !S.world) return;
    fx.globalAlpha = 1;
    if (S.mode === 'play' || S.mode === 'end') S.fac.forEach(function (f2) { if (f2.fx) f2.fx(t, ppu); }); // 第十四版：立面上的微光
    if (S.vase.anim) { var va = S.vase.anim; va.t += dt / 1.8; S.vase.st = va.from + (va.to - va.from) * ease(clamp(va.t, 0, 1)); if (va.t >= 1) S.vase.anim = null; }
    if (S.orb) {
      var o = S.orb; o.t += dt / o.dur; var u = ease(clamp(o.t, 0, 1)), a0 = o.a, b0 = bandPoint(S.vz.band), qx0 = (a0[0] + b0[0]) / 2, qy0 = Math.min(a0[1], b0[1]) - 80;
      var ox = (1 - u) * (1 - u) * a0[0] + 2 * u * (1 - u) * qx0 + u * u * b0[0], oy = (1 - u) * (1 - u) * a0[1] + 2 * u * (1 - u) * qy0 + u * u * b0[1];
      fx.globalCompositeOperation = 'lighter'; glowDot(ox, oy, 30, '#9cc8ff', 0.75); glowDot(ox, oy, 8, '#ffffff', 0.95); fx.globalCompositeOperation = 'source-over';
      if (o.t >= 1) { S.orb = null; S.vase.anim = { from: S.vase.st, to: S.idx + 1, t: 0 }; vzPulse(1); AU.vase(); }
    }
    if (S.negVase && S.def.negVase) drawNegVase(S.negVase.t);
    fx.globalAlpha = S.ga;
    fx.globalCompositeOperation = 'lighter';
    // 双晕
    if (S.def.haloR && C[1].on) C.forEach(function (c, k) {
      s = heroPoint(c, 0.4); var rr = S.def.haloR * ppu * 1.02;
      var g = fx.createRadialGradient(s[0], s[1], rr * 0.2, s[0], s[1], rr); g.addColorStop(0, 'rgba(255,214,130,0.0)'); g.addColorStop(0.8, 'rgba(255,214,130,' + (k === S.sel ? 0.06 : 0.04) + ')'); g.addColorStop(0.97, 'rgba(255,224,150,0.13)'); g.addColorStop(1, 'rgba(255,224,150,0)');
      fx.fillStyle = g; fx.beginPath(); fx.arc(s[0], s[1], rr, 0, 6.2832); fx.fill();
    });
    if (!S.tokenTaken) { var gn2 = S.world.nodes.filter(function (n) { return n.goal; })[0]; if (gn2 && gn2.active) { s = proj([gn2.stand[0], gn2.stand[1] + 0.95, gn2.stand[2]]); glowDot(s[0], s[1], ppu * 1.1, S.def.farewell ? '#ff9a4a' : '#9cc8ff', 0.4); } }
    // 门的光
    S.doors.forEach(function (dr) { var p = L.tPoint(dr.part, dr.part.val, [dr.p[0], dr.p[1] + dr.h * 0.5, dr.p[2]]); s = proj(p); glowDot(s[0], s[1], ppu * 1.3, '#ffd98a', 0.25 + 0.05 * Math.sin(t * 1.7)); });
    // 窑火
    if (S.kiln) { s = proj(S.kiln.p); var fl = S.kilnLit * (0.8 + 0.2 * Math.sin(t * 7.3) * Math.sin(t * 3.1)) + S.fire; glowDot(s[0], s[1], ppu * (2.4 + S.fire * 2), '#ff7a30', 0.32 * fl); glowDot(s[0], s[1], ppu * 0.6, '#ffd08a', 0.5 * fl); }
    // 阿蓝的釉灯
    if (C[0].on && C[0].vis > 0.05) lanternGlow(C[0], t, ppu);
    // 踏板与托举
    S.world.nodes.forEach(function (n) {
      if (n.plate && !n.pressed && n.active) { s = proj(n.stand); glowDot(s[0], s[1], ppu * (0.6 + 0.08 * Math.sin(t * 2)), '#6fd0e0', 0.32); }
      if (n.holdOf && n.active) { s = proj(n.stand); glowDot(s[0], s[1], ppu * (0.7 + 0.1 * Math.sin(t * 3)), '#ff8a3c', L.occupied(S.world, n) ? 0.45 : 0.22); }
    });
    // 光的节拍：机关落定后的一闪
    for (i = S.pulses.length - 1; i >= 0; i--) { var pu = S.pulses[i]; pu.t += dt / pu.dur; if (pu.t >= 1) { S.pulses.splice(i, 1); continue; } s = proj(pu.p); glowDot(s[0], s[1], ppu * (1 + 2.2 * easeOut(Math.max(0, pu.t))), pu.col, 0.3 * (1 - Math.max(0, pu.t))); }
    fx.globalCompositeOperation = 'source-over';
    drawMoonFX(dt, t); drawGlazeFX(dt, t); slagFX(dt, t); giltFX(dt, t);
    // 托举的金丝：师傅手里绷紧的线
    S.world.parts.forEach(function (p) {
      if (!p.hold || p.state !== p.hold.on) return;
      var holder = null; S.world.nodes.forEach(function (n) { if (n.holdOf === p.id && L.occupied(S.world, n)) holder = n; });
      if (!holder) return;
      var c = C[S.world.chars.indexOf(holder)] || C[1], hs = heroPoint(c, 0.42);
      p.nodes.forEach(function (n, j) { if (j % 2) return; var e = proj(L.tPoint(p, p.val, [n.c[0], n.c[1] + 0.5, n.c[2]])); fx.strokeStyle = 'rgba(255,220,140,' + (0.35 + 0.15 * Math.sin(t * 5 + j)) + ')'; fx.lineWidth = 1; fx.beginPath(); fx.moveTo(hs[0], hs[1]); fx.quadraticCurveTo((hs[0] + e[0]) / 2, Math.min(hs[1], e[1]) - ppu * 0.3, e[0], e[1]); fx.stroke(); });
    });
    // 把手呼吸环（金）
    if (S.mode === 'play') S.world.parts.forEach(function (p) {
      if (!p.handles.length || p.anim || L.locked(S.world, p)) return;
      p.handles.forEach(function (h) {
        var hw = handlePos(p, h); if (hw[1] < -0.8) return;
        s = proj(hw); var k = 0.5 + 0.5 * Math.sin(t * 2.2), rr = ppu * 0.3 * (1 + 0.16 * k);
        fx.strokeStyle = S.pal.dark ? 'rgba(255,226,150,' + (0.16 + 0.14 * (1 - k)) + ')' : 'rgba(176,128,40,' + (0.16 + 0.14 * (1 - k)) + ')'; /* 第十五版：金珠只留一圈淡环，强调交给卡住时的轮廓 */ fx.lineWidth = 1.5; fx.beginPath(); fx.arc(s[0], s[1], rr, 0, 6.2832); fx.stroke();
      });
    });
    // 选中人物的标记
    if (canSel() && !S.def.rite && S.mode === 'play' && C[1].on) { var cc = C[S.sel]; s = heroPoint(cc, 1.16 + 0.04 * Math.sin(t * 3)); s[1] -= 7; fx.fillStyle = S.pal.dark ? 'rgba(255,226,150,0.95)' : 'rgba(176,128,40,0.95)'; fx.beginPath(); fx.moveTo(s[0], s[1] + 6); fx.lineTo(s[0] - 4.5, s[1] - 1); fx.lineTo(s[0] + 4.5, s[1] - 1); fx.closePath(); fx.fill(); }
    // 未灌釉丝格的提示：金丝闪烁表示可灌
    S.world.parts.forEach(function (p) {
      if (!p.glaze || p.filled || p.fillK > 0) return;
      if (!L.canFill(S.world, p) || S.def.wireOnly) return; // 第十五版：不再给所有可点的格子打蓝光（同屏只一个主提示）
      p.nodes.forEach(function (n) { s = proj(L.tPoint(p, p.val, [n.c[0], n.c[1] + 0.5, n.c[2]])); fx.globalCompositeOperation = 'lighter'; glowDot(s[0], s[1], ppu * 0.42, '#9cc4ff', 0.07); fx.globalCompositeOperation = 'source-over'; });
    });
    // 粒子
    fx.globalCompositeOperation = 'lighter';
    for (i = parts.length - 1; i >= 0; i--) {
      d = parts[i]; d.t += dt; if (d.t >= d.life) { parts.splice(i, 1); continue; }
      d.v[1] -= d.g * dt; d.p[0] += d.v[0] * dt; d.p[1] += d.v[1] * dt; d.p[2] += d.v[2] * dt;
      s = proj(d.p); var al = 1 - d.t / d.life; glowDot(s[0], s[1], d.r * 3, d.col, 0.7 * al); fx.fillStyle = rgba(d.col, al); fx.fillRect(s[0] - d.r * 0.5, s[1] - d.r * 0.5, d.r, d.r);
    }
    // 飘尘
    for (i = 0; i < S.dust.length; i++) {
      d = S.dust[i]; var x, y;
      if (pal.fx === 'ember') { d.y -= dt * 0.03 * d.sp; d.x += Math.sin(t * 0.8 + d.ph) * 0.0006; x = d.x * W; y = d.y * H; glowDot(x, y, 3 + 2 * d.r, '#ff9a4a', 0.4 + 0.3 * Math.sin(t * 3 + d.ph)); }
      else if (pal.fx === 'star') { d.y -= dt * 0.006 * d.sp; x = d.x * W; y = d.y * H; glowDot(x, y, 2.5 + 2 * d.r, '#ffe3a0', 0.25 + 0.25 * Math.sin(t * 1.4 + d.ph)); }
      else if (pal.fx === 'grit') { d.y += dt * 0.01 * d.sp; d.x += Math.sin(t * 0.3 + d.ph) * 0.0004; fx.fillStyle = 'rgba(110,105,115,' + (0.18 + 0.1 * Math.sin(t + d.ph)) + ')'; fx.fillRect(d.x * W, d.y * H, 1.4 * d.r, 1.4 * d.r); }
      else if (pal.fx === 'frost') { // 裂隙左侧窑火的火星往上飘，右侧霜夜的霜屑往下落
        x = d.x * W; var wsd = S.seamV !== null && x < seamX(S.seamV);
        if (wsd) { d.y -= dt * 0.03 * d.sp; d.x += Math.sin(t * 0.8 + d.ph) * 0.0006; glowDot(d.x * W, d.y * H, 3 + 2 * d.r, '#ff9a4a', 0.4 + 0.3 * Math.sin(t * 3 + d.ph)); }
        else { d.y += dt * 0.012 * d.sp; d.x += Math.sin(t * 0.5 + d.ph) * 0.0004; fx.fillStyle = 'rgba(225,238,255,' + (0.35 + 0.3 * Math.sin(t + d.ph)) + ')'; fx.beginPath(); fx.arc(d.x * W, d.y * H, 0.7 + 0.8 * d.r, 0, 6.2832); fx.fill(); }
      }
      else if (pal.fx === 'dust') { d.y += dt * 0.008 * d.sp; d.x += dt * 0.004; fx.fillStyle = 'rgba(255,250,235,' + (0.45 + 0.3 * Math.sin(t * 0.7 + d.ph)) + ')'; fx.beginPath(); fx.arc(d.x * W, d.y * H, 0.8 + 0.9 * d.r, 0, 6.2832); fx.fill(); }
      else { d.y -= dt * 0.01 * d.sp; d.x += Math.sin(t * 0.4 + d.ph) * 0.0003; glowDot(d.x * W, d.y * H, 2.5 + 2 * d.r, '#fff6e0', 0.45 + 0.3 * Math.sin(t + d.ph)); }
      if (d.y > 1.03) { d.y = -0.03; d.x = Math.random(); } if (d.y < -0.04) { d.y = 1.02; d.x = Math.random(); } if (d.x > 1.03) d.x = -0.02; if (d.x < -0.03) d.x = 1.02;
    }
    fx.globalCompositeOperation = 'source-over';
    // 点击涟漪
    for (i = S.ripples.length - 1; i >= 0; i--) {
      var rp = S.ripples[i]; rp.t += dt * 2.2; if (rp.t >= 1) { S.ripples.splice(i, 1); continue; }
      var k2 = easeOut(rp.t); fx.strokeStyle = rp.ok ? (S.pal.dark ? 'rgba(255,226,150,' : 'rgba(176,128,40,') + (1 - rp.t) * 0.8 + ')' : 'rgba(230,110,80,' + (1 - rp.t) * 0.8 + ')'; fx.lineWidth = rp.ok ? 1.4 : 2;
      var rr2 = rp.ok ? 6 + 20 * k2 : 14 - 6 * k2;
      fx.beginPath(); fx.moveTo(rp.x, rp.y - rr2 * 0.58); fx.lineTo(rp.x + rr2, rp.y); fx.lineTo(rp.x, rp.y + rr2 * 0.58); fx.lineTo(rp.x - rr2, rp.y); fx.closePath(); fx.stroke();
    }
    if (S.flash > 0) { fx.fillStyle = 'rgba(255,240,210,' + S.flash * 0.5 + ')'; fx.fillRect(0, 0, W, H); }
    fx.globalAlpha = 1;
    drawSeam(t);
    drawGuide(fx, t);
    if (window.RITE) { fx.save(); fx.globalAlpha = 1; fx.globalCompositeOperation = 'source-over'; RITE.fx(fx, dt, t); fx.restore(); }
  }
  function handlePos(p, h) {
    if (p.def.wire) { var pv = p.def.wire.at || p.pivot, dv = p.def.wire.dir, ln = p.def.wire.len, k = p.def.wire.at ? 0.5 : 1; return L.tPoint(p, p.val, [pv[0] + dv[0] * ln * k, pv[1] + 0.6, pv[2] + dv[2] * ln * k]); }
    return L.tPoint(p, p.val, h);
  }

  // ───────────── 人物 ─────────────
  function standNow(n) {
    var p = n.part, loc = n.stair ? n.c : [n.c[0] + n.n[0] * 0.5, n.c[1] + n.n[1] * 0.5, n.c[2] + n.n[2] * 0.5];
    return L.tPoint(p, p.val, loc);
  }
  function faceOf(c) { var p = c.node.part; return c.face + (!c.step && p.kind === 'rot' && p.axis === 'y' ? (p.val - c.ref) * Math.PI / 2 : 0); }
  function anyAnim() { var ps = S.world.parts; for (var i = 0; i < ps.length; i++) if (ps[i].anim) return true; return S.fills.length > 0 || !!S.camAnim || !!S.orbAnim || !!S.seamAnim; }
  function canWalk() { return S.mode === 'play' && !anyAnim() && !(S.drag && S.drag.on) && S.beat <= 0 && !S.camAnim && atHome() && !S.seamDrag && !S.seamAnim; }
  function ctrlIdx(c) { return S.duo === 'ctrl' ? c.i : (c.i === S.lead ? 0 : -1); }
  function leader() { return C[S.duo === 'ctrl' ? S.sel : S.lead]; }
  function canSel() { return S.duo === 'ctrl' && (!S.def.meet || S.met && !S.autoW); } // 终章：相认之前只能操控阿蓝
  function blockedFor(i) {
    var b = []; if (S.duo === 'ctrl') { var o = C[1 - i]; if (o.on) b.push(o.step ? o.step.to : o.node); }
    if (i === 1) S.world.nodes.forEach(function (n) { if (n.part.onlyA) b.push(n); });
    return b;
  }
  // 18.2 · 每格一步。师傅先落杖、再移重心，连走时保留前一步的余速。
  // 跟走时阿蓝略短一拍，独自行走和双人解谜时保持原来的操控速度。
  var PACE = { master: [0.52, 0.60], behind: [0.46, 0.54], alan: [0.28, 0.32] };
  function stepProgress(c, st) {
    var t = st.t;
    if (c.i !== 1) return t;
    // 三次 Hermite 曲线。杖尖先点地，身子随即前移，落脚时收势。
    var enter = st.moving ? 0.68 : 0.08, leave = st.continues ? 0.76 : 0.04;
    return t + t * (1 - t) * ((enter - 1) * (1 - t) + (1 - leave) * t);
  }
  function beginStep(c, nx) {
    var e = L.edge(c.node, nx);
    if (!e) { c.path = []; return; }
    var f = c.node.stand, t = nx.stand, p0 = f.slice(), p1 = t.slice(), dir;
    if (e.ill) {
      var sh = [t[0] - f[0] - e.step[0], t[1] - f[1], t[2] - f[2] - e.step[2]];
      if (sh[1] > 0) p0 = [f[0] + sh[0], f[1] + sh[1], f[2] + sh[2]]; else p1 = [t[0] - sh[0], t[1] - sh[1], t[2] - sh[2]];
      dir = e.step;
    } else dir = [t[0] - f[0], 0, t[2] - f[2]];
    c.faceT = Math.atan2(dir[0], dir[2]);
    var stair = !!(nx.stair || c.node.stair);
    var pace = c.i ? PACE.master : S.duo === 'follow' && S.lead === 1 && !c.path.length ? PACE.behind : PACE.alan;
    c.step = { from: c.node, to: nx, p0: p0, p1: p1, t: 0, dur: pace[+stair], stair: stair, moving: c.idle === 0, continues: c.path.length > 0 };
    // 单格窄路相向换位时各自向右侧过半步，路网和机关占位不变。
    var other = C[1 - c.i].step;
    if (other && other.from === nx && other.to === c.node) {
      c.step.pass = other.pass = true;
      c.step.dur = other.dur = Math.max(other.dur, c.step.dur);
    }
    if (c.i === S.lead) c.prev = c.node;
    if (c.i === S.lead && S.duo === 'follow' && C[1 - S.lead].on && !C[1 - S.lead].step && !C[1 - S.lead].fade && C[1 - S.lead].node === nx) { // 让路：跟着的人侧身让开，实在没地方就换位
      // 18.3：一律相向换位（各让半步擦肩而过），跟着的人始终落在领路人身后——不再侧身踩到旁边的机关格上
      var m = C[1 - S.lead]; m.path = []; beginStep(m, c.node);
    }
    var ci = ctrlIdx(c); if (ci >= 0) { S.world.chars[ci] = nx; L.settle(S.world); }
    AU.step(matOfNode(nx), c.i, S.stepN++);
  }
  function matOfNode(n) { var p = n.part; if (n.halo) return 'gold'; if (p.glaze || p.rough) return 'glaze'; var b = p.def.boxes && p.def.boxes[0]; return b && (b[6] === 'rk' || b[6] === 'kl') ? 'stone' : b && b[6] === 'wd' ? 'wood' : 'copper'; }
  function updChar(c, dt) {
    if (!c.on) return;
    c.hop = 0;
    if (c.ovr) { // 第十七版·二：终章开场的长阶——位置由 rite.js 逐帧给出
      c.pos = c.ovr.p.slice(); c.hop = c.ovr.hop || 0; if (c.ovr.f !== undefined) c.faceT = c.ovr.f;
      var dfo = c.faceT - c.face; while (dfo > Math.PI) dfo -= 6.2832; while (dfo < -Math.PI) dfo += 6.2832; c.face += dfo * Math.min(1, dt * 8); return;
    }
    if (c.stay) { // 守在原地的师傅：拉机关时转身、前倾
      var md = S.def.master, ph = S.drag && S.drag.on && S.drag.part.def.master;
      c.pull += ((ph ? 1 : 0) - c.pull) * Math.min(1, dt * 6);
      if (ph) { var hp = handlePos(S.drag.part, S.drag.part.handles[0]); c.faceT = Math.atan2(hp[0] - md.pos[0], hp[2] - md.pos[2]); } else c.faceT = md.face || 0;
      c.pos = [md.pos[0], md.pos[1], md.pos[2]]; c.hop = 0.02 * c.pull * Math.abs(Math.sin(S.t * 9));
      if (md.ghost) c.vis = clamp((S.seamV - (md.pos[0] - md.pos[2])) / 1.2, 0, 1) * 0.65; // 只在“那年的火”里看得见他
      var df0 = c.faceT - c.face; while (df0 > Math.PI) df0 -= 6.2832; while (df0 < -Math.PI) df0 += 6.2832; c.face += df0 * Math.min(1, dt * 6);
      return;
    }
    if (c.fade) { // 师傅跟不上时化作金屑，在阿蓝身后重新聚形
      if (c.fade.t === 0) burst([c.pos[0], c.pos[1] + 0.45, c.pos[2]], 12, '#ffd98a', 1.15, 0.55, -0.7);
      c.fade.t += dt;
      if (!c.fade.to) { c.vis = Math.max(0, 1 - c.fade.t / 0.4); if (c.fade.t >= 0.4) { c.fade = null; c.hidden = true; c.vis = 0; } return; }
      if (c.fade.t < 0.4) c.vis = 1 - c.fade.t / 0.4;
      else { if (!c.fade.done) { c.fade.done = 1; setNode(c, c.fade.to); c.path = []; burst([c.pos[0], c.pos[1] + 0.4, c.pos[2]], 14, '#ffd98a', 1.4, 0.8, -0.6); AU.gather(); } c.vis = clamp((c.fade.t - 0.4) / 0.45, 0, 1); }
      if (c.fade.t > 0.85) { c.fade = null; c.vis = 1; }
      c.pos = standNow(c.node); return;
    }
    if (c.step) {
      var st = c.step; st.t += dt / st.dur; c.idle = 0;
      if (st.t >= 1) { c.stride = 1 - c.stride; c.step = null; setNode(c, st.to); arrive(c, st.to); }
      else {
        var k = stepProgress(c, st), a = st.p0, b = st.p1;
        c.pos = [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
        c.hop = Math.sin(Math.PI * k) * (c.i ? (st.stair ? 0.024 : 0.016) : st.stair ? 0.05 : 0.08);
      }
    } else if (c.path.length && canWalk()) {
      beginStep(c, c.path.shift());
    } else {
      c.pos = standNow(c.node); c.idle += dt;
      if (c.idle > 1.6 && S.mode === 'play' && !c.path.length && !c.nod && !c.reach && S.beat <= 0 && !steadyHold()) c.faceT = 0.8;
      if (c.cheer > 0) { c.cheer -= dt; c.hop = Math.abs(Math.sin(c.cheer * 6)) * 0.14 * clamp(c.cheer, 0, 1); }
    }
    var df = c.faceT - c.face; while (df > Math.PI) df -= 6.2832; while (df < -Math.PI) df += 6.2832; c.face += df * Math.min(1, dt * (c.i && c.step ? 7.5 : 10));
  }
  function syncFol() { // 跟随者脚下的砖交给逻辑层：机关锁、通关判定都把她算进去
    if (!S.world) return; var F = C[1 - S.lead];
    S.world.fol = S.duo === 'follow' && F && F.on && !F.hidden && F.node ? F.node : null;
  }
  function follower(dt) { // 跟随模式：跟着的人走在领路人身后一步（第六版：烧蓝之前是阿蓝跟着师傅）
    var m = C[1 - S.lead], a = C[S.lead]; if (!m.on || S.duo !== 'follow' || m.step || m.fade || S.mode !== 'play' && S.mode !== 'end') return;
    var target = a.step ? a.step.from : a.prev;
    var freeNear = function () { return a.node.adj.map(function (e) { return e.to; }).filter(function (n) { return n.active && !n.stair && n !== a.node && a.path.indexOf(n) < 0; })[0] || null; };
    if (m.hidden) { var nr = freeNear(); if (nr && !a.step) { m.hidden = false; m.fade = { t: 0.4, to: nr }; } return; }
    if (!m.node.active && !a.step) { m.path = []; var nr2 = freeNear(); if (nr2) m.fade = { t: 0, to: nr2 }; else { m.fade = { t: 0, to: null }; } return; }
    // 师傅已让出脚下位置时，阿蓝可动身跟上，不必逐格等到师傅走停。
    if (!target || target === m.node || !target.active || (a.step ? a.step.t < 0.34 : target === a.node)) return;
    if (!canWalk() && !(S.mode === 'end')) return;
    if (m.path.length) return;
    // 18.3 · 评委反馈 3：跟着的人不再「化作金屑」闪到领路人身后——只走真实的路；路不通就原地等着（机关的锁保证两人不会被拆开）。
    if (m.node.active) { var p = L.path(m.node, target, [a.step ? a.step.to : a.node]); if (p) { m.path = p; return; } }
    void dt;
  }
  function arrive(c, n) {
    stepRipple(c, n);
    if (n.part && n.part.temper && !n.part.gildEdge && !L.warm(S.world, n.part) && !S.gRun.some(function (r) { return r.p === n.part && r.gild; })) { S.gRun.push({ p: n.part, t: 0, gild: 1 }); AU.gild(); HWE('gilt', { id: n.part.id }); }
    if (c.i === S.lead || S.duo === 'ctrl') hintEvent('walk'); else if (c === leader()) gdOk();
    if (c === leader()) qiCount('steps', n.stand.map(Math.round).join(',')); // 器缘·步（落在哪一格也记进手迹）
    var tr0 = TRAIL[S.idx]; if (tr0 && n.cell) tr0.walk.push([n.cell[0], n.cell[1], n.cell[2], c.i, n.stair ? 1 : 0]);
    var ci = ctrlIdx(c);
    if (ci < 0) { checkWin(); return; } // 跟随中的人不触发机关——但跟上来的那一步落定时也要查一次通关（第十七版：走得快时领路人先到、跟随者还在半步上，原先就漏判了）
    if (S.pendHammer && c === leader() && !c.path.length) { var ph0 = S.pendHammer; S.pendHammer = null; if (L.canHammer(S.world, ph0)) after(0.15, function () { hammerTap(ph0); }); }
    L.settle(S.world);
    if (n.halo && !n.gilded) { n.gilded = 1; AU.gild(); S.pulses.push({ p: n.stand.slice(), t: 0, dur: 0.9, col: '#ffd98a' }); hintEvent('halo'); }
    if (n.plate && !n.pressed) {
      n.pressed = true; c.path = []; hintEvent('plate');
      var p = S.world.byId[n.plate.part], dur = clamp(1.3 + 0.2 * Math.abs(n.plate.to - p.val), 1.6, 3.6);
      AU.plate(); AU.rise(dur); vzPulse(0.6); animPart(p, n.plate.to, dur, ease); burst([n.stand[0], n.stand[1] + 0.2, n.stand[2]], 18, '#6fd0e0', 1.6, 1.2, 0.4);
      return;
    }
    if (n.holdOf) { hintEvent('hold'); }
    if (S.def.meet && !S.met && L.meetCheck(S.world)) meetUp();
    checkFollows();
    checkWin();
  }
  // 第六版·终章重逢：阿蓝走到师傅身边——停步、摘下笠帽，师傅认出她；此后两人都能操控
  function meetUp() {
    var qm = qg(); if (qm.t0[7]) qm.meet = qgNow() - qm.t0[7];
    S.met = 1; C[0].path = []; C[1].path = []; S.did.meet = 1; setHint('');
    var a0 = C[0].pos, b0 = C[1].pos; C[0].faceT = Math.atan2(b0[0] - a0[0], b0[2] - a0[2]); C[1].faceT = Math.atan2(a0[0] - b0[0], a0[2] - b0[2]);
    S.beat = 6.6; S.hatOff = { t: 0 }; AU.steady(); HAP('steady');
    // 第十五版·首尾呼应：这回是阿蓝先停下，侧身给师傅让出落脚处；两双鞋进同一片暖光
    var dx = b0[0] - a0[0], dz = b0[2] - a0[2], dl = Math.hypot(dx, dz) || 1, px = -dz / dl, pz = dx / dl;
    C[0].off2 = { v: [px * 0.24 - dx / dl * 0.05, pz * 0.24 - dz / dl * 0.05], k: 0, t: 0, d: 0.1 }; C[1].off2 = { v: [-dx / dl * 0.2 + px * 0.06, -dz / dl * 0.2 + pz * 0.06], k: 0, t: 0, d: 0.9 };
    S.poolBothT = 1.1;
    after(0.25, function () { AU.select(0); });
    after(1.5, function () { C[1].nod = 0.7; });
    var ln = S.def.meet, t = 1.5;
    ln.forEach(function (l) { after(t, function () { say(l); }); t += 2.5; });
    after(t, function () { say(null); S.fire = 0.8; if (S.def.reunite) autoLever(); else { $('who').classList.add('on'); updWho(); nextHint(); } });
  }
  // 第十七版·二：相认之后，师傅自己走回拉杆边，阿蓝跟到他身旁扶住——不再要玩家去找站位
  function autoLever() {
    var lv = S.world.byId.lv; if (!lv || !lv.steady) return;
    S.autoW = { ph: 0, t: 0 };
    var m = findNode(lv.steady.m[0], lv.steady.m[1], lv.steady.m[2]);
    var p = m && L.path(C[1].step ? C[1].step.to : C[1].node, m, [C[0].node]);
    C[1].path = p || []; if (!p && m) C[1].fade = { t: 0, to: m };
  }
  function autoLeverTick(dt) {
    var A = S.autoW; if (!A || !S.world) return; A.t += dt;
    var lv = S.world.byId.lv, sd = lv.steady;
    if (A.ph === 0) {
      if (C[1].step || C[1].path.length || C[1].fade) return;
      A.ph = 1; var best = null, bl = 1e9;
      sd.a.forEach(function (c) { var n = findNode(c[0], c[1], c[2]); if (!n) return; var p = n === C[0].node ? [] : L.path(C[0].step ? C[0].step.to : C[0].node, n, [C[1].node]); if (p && p.length < bl) { bl = p.length; best = { n: n, p: p }; } });
      if (best) { C[0].path = best.p; if (!best.p.length) A.ph = 1; } else { var n0 = findNode(sd.a[0][0], sd.a[0][1], sd.a[0][2]); if (n0) C[0].fade = { t: 0, to: n0 }; }
      return;
    }
    if (A.ph === 1) {
      if (C[0].step || C[0].path.length || C[0].fade) return;
      S.autoW = null; S.did.select = 1; S.did.walkLever = 1;
      $('who').classList.add('on'); updWho(); HAP('steady');
      nextHint();
    }
  }
  function checkWin() {
    if (S.won) return;
    if (C[0].step || (C[1].on && C[1].step)) return;
    if (!L.atGoal(S.world)) return;
    win();
  }

  // ───────────── 机关 ─────────────
  function partModel(p) {
    var v = p.val + (p.shake > 0 ? Math.sin(p.shake * 46) * 0.035 * (p.shake / 0.35) : 0) + gdNudgeVal(p);
    if (p.kind === 'rot') { var pv = p.pivot; return M.chain(M.tr(pv[0], pv[1], pv[2]), M.rot(p.axis, v * Math.PI / 2), M.tr(-pv[0], -pv[1], -pv[2])); }
    if (p.kind === 'slide') { var a = L.AXV[p.axis]; return M.tr(a[0] * v, a[1] * v, a[2] * v); }
    return M.id();
  }
  function animPart(p, to, dur, ez) { p.anim = { from: p.val, to: to, t: 0, dur: dur, ez: ez || easeOut }; }
  function partCenter(p) { var s = [0, 0, 0], n = 0; p.nodes.forEach(function (q) { s[0] += q.c[0]; s[1] += q.c[1]; s[2] += q.c[2]; n++; }); if (!n) { var pv = p.pivot; return L.tPoint(p, p.val, [pv[0], pv[1] + 0.5, pv[2]]); } return L.tPoint(p, p.val, [s[0] / n, s[1] / n + 0.5, s[2] / n]); }
  function finishPart(p) {
    var to = p.anim.to, was = p.state; p.anim = null;
    if (p.kind === 'rot') {
      C.forEach(function (c) { if (c.on && c.node.part === p && p.axis === 'y') { c.face += (to - c.ref) * Math.PI / 2; c.faceT = c.face; } });
      p.state = ((to % 4) + 4) % 4; p.val = p.state; C.forEach(function (c) { if (c.on && c.node.part === p) c.ref = p.val; });
    } else { p.state = p.val = to; }
    L.settle(S.world);
    L.drain(S.world).forEach(startDrain); autoClose();
    if (p.state !== was) {
      if (p.handles.length) hintEvent('part');
      // 半拍停顿：光先变，人后走
      S.beat = 0.34; S.pulses.push({ p: partCenter(p), t: 0, dur: 0.8, col: p.def.wire ? '#ffe3a0' : '#bcd6ff' }); AU.settle(p.def.wire ? 'wire' : 'stone');
      if (p.def.wire) S.world.parts.forEach(function (q) { if (q.glaze && !q.filled && L.canFill(S.world, q)) { AU.closed(); q.nodes.forEach(function (n) { S.pulses.push({ p: [n.c[0], n.c[1] + 0.5, n.c[2]], t: -0.2, dur: 1.0, col: '#5aa8ff' }); }); } });
    }
    if (p.hold && p.state !== was) { if (p.state === p.hold.on) { AU.thud(); HAP('copper'); HWE('thud', { id: p.id }); p.nodes.forEach(function (n, j) { if (j && j < p.nodes.length - 1) return; var e = L.tPoint(p, p.val, [n.c[0], n.c[1] + 0.45, n.c[2]]); burst(e, 7, '#b9b1a6', 1.1, 0.9, 1.6); S.pulses.push({ p: e, t: 0, dur: 0.6, col: '#d8d0c4' }); }); } } // 第十五版：桥面升齐、边线接上、窑砖落稳的一声闷响
    if (p.def.spread && p.state === p.max && !p.spreadDone) { p.spreadDone = 1; p.fillK = 0.001; S.fills.push({ part: p, t: 0, dur: 1.6, o: [2, 1.5, 1.2] }); AU.pour(1.6); HAP('steady'); }
    checkFollows();
    if (!anyAnim() && S.pendingTap) { var q = S.pendingTap; S.pendingTap = null; tap(q[0], q[1]); }
  }
  // 第六版·掐丝：金丝一合拢，框自己亮成一条金丝路（不用灌釉）
  function autoClose() {
    if (!S.def.wireOnly) return;
    S.world.parts.forEach(function (q) {
      if (!q.glaze || q.filled || q.fillK > 0 || !L.needsMet(S.world, q)) return;
      if (S.fills.some(function (f) { return f.part === q; })) return;
      AU.closed(); AU.moon(1); HAP('wire'); hintEvent('fill');
      S.fills.push({ part: q, t: 0, dur: 0.9, o: moonCorner(q, 1), wire: 1 }); S.rimRun.push({ p: q, t: 0 }); HWE('moon', { id: q.id, on: 1 }); if (C[1].on) C[1].reach = 0.9; // 合拢：亮线绕框一圈，斜月光铺过格面；师傅收手
    });
  }

  // ═════════ 第十五版·掐丝：框一合，月光便铺满这一格 ═════════
  function moonCorner(p, far) { // 月光从哪个角斜铺进来（月在右上：取 x−z 最大的角）
    var best = null, bv = -1e9; p.nodes.forEach(function (n) { [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]].forEach(function (d) { var v = (n.c[0] + d[0]) - (n.c[2] + d[1]); if (v > bv) { bv = v; best = [n.c[0] + d[0] * 1.3, n.c[1] + 0.5, n.c[2] + d[1] * 1.3]; } }); });
    return far ? L.tPoint(p, p.val, best) : best;
  }
  function partRim(p, y) { // 丝格外框（各格并起来的矩形）→ 屏幕折线
    var x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; p.nodes.forEach(function (n) { x0 = Math.min(x0, n.c[0]); x1 = Math.max(x1, n.c[0]); z0 = Math.min(z0, n.c[2]); z1 = Math.max(z1, n.c[2]); });
    var yy = y === undefined ? p.nodes[0].c[1] + 0.52 : y, k = 0.47; return [[x0 - k, z0 - k], [x1 + k, z0 - k], [x1 + k, z1 + k], [x0 - k, z1 + k]].map(function (q) { return proj(L.tPoint(p, p.val, [q[0], yy, q[1]])); });
  }
  function drawMoonFX(dt, t) {
    if (!S.def || !S.def.wireOnly) return;
    // 亮线顺着边框走一圈
    for (var i = S.rimRun.length - 1; i >= 0; i--) {
      var r = S.rimRun[i]; r.t += dt; var u = r.t / 0.85; if (u >= 1.25) { S.rimRun.splice(i, 1); continue; }
      var Q = partRim(r.p), per = 0, segs = []; for (var j = 0; j < 4; j++) { var a = Q[j], b = Q[(j + 1) % 4], l = Math.hypot(b[0] - a[0], b[1] - a[1]); segs.push(l); per += l; }
      fx.save(); fx.globalCompositeOperation = 'lighter'; fx.lineCap = 'round'; fx.lineJoin = 'round'; pathQ(fx, Q);
      fx.strokeStyle = 'rgba(255,240,200,' + 0.85 * Math.min(1, (1.25 - u) * 3) + ')'; fx.lineWidth = 2; fx.shadowColor = 'rgba(255,230,170,0.9)'; fx.shadowBlur = 8;
      fx.setLineDash([per * 0.22, per]); fx.lineDashOffset = -per * Math.min(1, u); fx.stroke(); fx.restore();
    }
    // 合拢中的格：一道斜的冷光扫过格面
    S.fills.forEach(function (f) {
      if (!f.wire) return; var p = f.part, u = clamp(f.t, 0, 1), Q = partRim(p, p.nodes[0].c[1] + 0.5); fx.save(); pathQ(fx, Q); fx.clip(); fx.globalCompositeOperation = 'lighter';
      var o = proj(f.o), far = proj(L.tPoint(p, p.val, [2 * partCenter(p)[0] - (f.o[0]), p.nodes[0].c[1] + 0.5, 2 * partCenter(p)[2] - f.o[2]])), sx = o[0] + (far[0] - o[0]) * u, sy = o[1] + (far[1] - o[1]) * u;
      var g2 = fx.createLinearGradient(sx - (far[0] - o[0]) * 0.25, sy - (far[1] - o[1]) * 0.25, sx + (far[0] - o[0]) * 0.1, sy + (far[1] - o[1]) * 0.1); g2.addColorStop(0, 'rgba(210,225,255,0)'); g2.addColorStop(0.8, 'rgba(230,238,255,' + 0.45 * Math.sin(Math.PI * u) + ')'); g2.addColorStop(1, 'rgba(230,238,255,0)');
      fx.fillStyle = g2; fx.fillRect(0, 0, W, H); fx.restore();
    });
    // 缺口张开时：铜丝上只有一线冷白反光
    S.world.parts.forEach(function (w) {
      if (!w.def.wire || w.anim) return; var open = S.world.parts.some(function (q) { return q.glaze && !q.filled && q.glaze.need.some(function (nd) { return nd[0] === w.id; }); }); if (!open) return;
      var wd = w.def.wire, pv = wd.at || w.pivot, A = proj(L.tPoint(w, w.val, [pv[0], pv[1] + 0.53, pv[2]])), B = proj(L.tPoint(w, w.val, [pv[0] + wd.dir[0] * wd.len, pv[1] + 0.53, pv[2] + wd.dir[2] * wd.len])), u = fract(t / 3.2) * 1.6 - 0.3;
      if (u < 0 || u > 1) return; var c0 = [A[0] + (B[0] - A[0]) * Math.max(0, u - 0.12), A[1] + (B[1] - A[1]) * Math.max(0, u - 0.12)], c1 = [A[0] + (B[0] - A[0]) * u, A[1] + (B[1] - A[1]) * u];
      fx.save(); fx.globalCompositeOperation = 'lighter'; fx.lineCap = 'round'; var gl = fx.createLinearGradient(c0[0], c0[1], c1[0], c1[1]); gl.addColorStop(0, 'rgba(225,238,255,0)'); gl.addColorStop(1, 'rgba(235,244,255,0.75)'); fx.strokeStyle = gl; fx.lineWidth = 1.3; fx.beginPath(); fx.moveTo(c0[0], c0[1]); fx.lineTo(c1[0], c1[1]); fx.stroke(); fx.restore();
    });
  }

  // ═════════ 第十五版·点蓝：一勺釉落下，波纹止于丝边 ═════════
  function masterGlance(p) { // 师傅只看一眼花纹，再向阿蓝点头（不停操作、不替人解谜）
    var m = C[1]; if (!m.on || m.step || S.duo === 'ctrl') return; var pc = partCenter(p);
    m.faceT = Math.atan2(pc[0] - m.pos[0], pc[2] - m.pos[2]);
    after(0.9, function () { if (!m.step && C[0].on) { m.faceT = Math.atan2(C[0].pos[0] - m.pos[0], C[0].pos[2] - m.pos[2]); m.nod = 0.7; } });
  }
  function ringPath(c, cx, y, cz, r, p) { var pts = []; for (var i = 0; i <= 28; i++) { var a = i / 28 * 6.2832; pts.push(proj([cx + Math.cos(a) * r, y, cz + Math.sin(a) * r])); } c.beginPath(); pts.forEach(function (q, i) { if (i) c.lineTo(q[0], q[1]); else c.moveTo(q[0], q[1]); }); void p; }
  function drawGlazeFX(dt, t) {
    if (!S.world) return;
    // 刚点的一格：落点先微凹，再推出一两圈短而缓的细纹，到铜丝边收住
    S.fills.forEach(function (f) {
      if (!f.glz) return; var p = f.part, u = f.t * f.dur, Q = partRim(p, p.nodes[0].c[1] + 0.51), o = f.o, y = p.nodes[0].c[1] + 0.51, sp = proj([o[0], y, o[2]]);
      fx.save(); pathQ(fx, Q); fx.clip();
      if (u < 0.35) { var dk = Math.sin(u / 0.35 * Math.PI); var e2 = groundEll(o[0], y, o[2], 0.12 * dk + 0.02); fx.save(); fx.transform(e2[0], e2[1], e2[2], e2[3], e2[4], e2[5]); var gd = fx.createRadialGradient(0, -0.3, 0, 0, 0, 1); gd.addColorStop(0, 'rgba(0,10,40,' + 0.45 * dk + ')'); gd.addColorStop(0.7, 'rgba(0,10,40,' + 0.15 * dk + ')'); gd.addColorStop(1, 'rgba(255,255,255,' + 0.35 * dk + ')'); fx.fillStyle = gd; fx.beginPath(); fx.arc(0, 0, 1, 0, 6.2832); fx.fill(); fx.restore(); }
      [0.25, 0.85].forEach(function (d0, j) { var v = (u - d0) / 1.5; if (v <= 0 || v >= 1) return; var r = 0.08 + 0.9 * easeOut(v); fx.strokeStyle = 'rgba(235,245,255,' + (j ? 0.42 : 0.62) * (1 - v) + ')'; fx.lineWidth = 1.4; ringPath(fx, o[0], y, o[2], r); fx.stroke(); });
      fx.restore(); void sp;
    });
    // 湿边：点好的格沿丝边留一线湿亮
    S.world.parts.forEach(function (p) {
      if (!p.glaze || !p.wet || !p.filled) return; var Q = partRim(p, p.nodes[0].c[1] + 0.515); fx.save(); fx.lineJoin = 'round'; fx.strokeStyle = 'rgba(220,236,255,' + (0.2 + 0.05 * Math.sin(t * 1.3 + p.nodes.length)) + ')'; fx.lineWidth = 1; pathQ(fx, Q); fx.stroke(); fx.restore();
    });
    // 师徒走过釉面：脚下漾开一圈（可以略出格）
    for (var i = S.wrip.length - 1; i >= 0; i--) {
      var w = S.wrip[i]; w.t += dt; var v2 = w.t / 1.3; if (v2 >= 1) { S.wrip.splice(i, 1); continue; }
      var Q2 = partRim(w.p, w.y), cx = 0, cy = 0; Q2.forEach(function (q) { cx += q[0] / 4; cy += q[1] / 4; }); var Qx = Q2.map(function (q) { return [cx + (q[0] - cx) * 1.18 + (q[0] > cx ? 6 : -6), cy + (q[1] - cy) * 1.18]; });
      fx.save(); pathQ(fx, Qx); fx.clip(); fx.strokeStyle = 'rgba(230,242,255,' + 0.38 * (1 - v2) + ')'; fx.lineWidth = 1; ringPath(fx, w.at[0], w.y, w.at[2], 0.12 + 0.55 * easeOut(v2)); fx.stroke();
      if (v2 > 0.25) { ringPath(fx, w.at[0], w.y, w.at[2], 0.05 + 0.4 * easeOut(v2 - 0.25)); fx.strokeStyle = 'rgba(230,242,255,' + 0.22 * (1 - v2) + ')'; fx.stroke(); } fx.restore();
    }
  }
  function stepRipple(c, n) { var p = n && n.part; if (!p || !p.glaze || !p.filled || !p.wet) return; S.wrip.push({ p: p, at: n.stand.slice(), y: n.stand[1] + 0.01, t: 0 }); if (S.wrip.length > 8) S.wrip.shift(); void c; }
  // ═════════ 第十五版·磨光：光从手指擦过的地方显出来 ═════════
  // 氧化渣拆成一小块一小块（每格 4×4）；手指划过哪里，哪里的渣就顺着划的方向退开、缩掉，先露出细铜线和釉色；
  // 磨开的地方随视角泛一道高光（光泽动，纹样不动）；整段磨完，柔光才映上人物衣摆。停在半途，已磨/未磨的边界一眼可辨。
  function slagMeshes() {
    if (CM.slag) return CM.slag; CM.slag = [];
    for (var v = 0; v < 3; v++) { var g = new G.Geo(), r = rnd(17 + v * 5), col = S.pc.rg || hex('#5e5a56'); g.m = 4;
      g.box(0, -0.02, 0, 0.128, 0.05, 0.128, col);
      for (var k = 0; k < 3; k++) g.sphere((r() - 0.5) * 0.14, 0.03 + r() * 0.02, (r() - 0.5) * 0.14, 0.05 + r() * 0.03, 0.03 + r() * 0.025, 0.05 + r() * 0.03, mulc(col, 0.82 + r() * 0.3), 7);
      CM.slag.push(R.mesh(g)); }
    return CM.slag;
  }
  function slagInit(p) {
    p.chunks = []; var r = rnd(p.nodes.length * 13 + (p.id.charCodeAt(0) || 1));
    p.nodes.forEach(function (n) { for (var i = 0; i < 4; i++) for (var j = 0; j < 4; j++) p.chunks.push({ x: n.c[0] - 0.375 + i * 0.25, z: n.c[2] - 0.375 + j * 0.25, y: n.c[1] + 0.5, k: 1, v: (r() * 3) | 0, a: r() * 6.28, s: 0.92 + r() * 0.2, dx: 0, dz: 0, lit: 0 }); });
  }
  function slagRub(p, x0, y0, x1, y1) { // 屏幕上的一段擦痕 → 落在附近的渣块退开
    if (!p.chunks) slagInit(p); var R0 = Math.max(14, S.cam.ppu * 0.3), hit = 0, sdx = x1 - x0, sdy = y1 - y0, sl = Math.hypot(sdx, sdy) || 1;
    var wx = RX[0] * sdx / sl - UY[0] * 0, wz = RX[2] * sdx / sl; // 屏幕横向 → 世界里的退开方向
    p.chunks.forEach(function (c) {
      if (c.k <= 0) return; var s = proj(L.tPoint(p, p.val, [c.x, c.y, c.z])), t = clamp(((s[0] - x0) * sdx + (s[1] - y0) * sdy) / (sl * sl), 0, 1), d = Math.hypot(x0 + sdx * t - s[0], (y0 + sdy * t - s[1]) * 1.4);
      if (d > R0) return; var a = (1 - d / R0) * Math.min(1, sl / 30) * 0.9; c.k = Math.max(0, c.k - a); c.dx += wx * a * 0.12; c.dz += wz * a * 0.12; hit++;
    });
    return hit;
  }
  function slagSweep(p, amt) { // 没有真实落点（实体磨石 / 调试）：沿着这一段从近到远依次磨开
    if (!p.chunks) slagInit(p); var left = amt * p.chunks.length;
    p.chunks.slice().sort(function (a, b) { return (a.x + a.z) - (b.x + b.z); }).forEach(function (c) { if (left <= 0 || c.k <= 0) return; var d = Math.min(c.k, left); c.k -= d; left -= d; });
  }
  function slagProg(p) { if (!p.chunks) return p.polished ? 1 : 0; var s = 0; p.chunks.forEach(function (c) { s += 1 - c.k; }); return s / p.chunks.length; }
  function slagDone(p) { // 整段磨完
    p.polished = true; p.chunks.forEach(function (c) { c.k = 0; }); L.settle(S.world); if (TRAIL[S.idx]) p.nodes.forEach(function (n) { TRAIL[S.idx].polish.push(n.cell.slice()); });
    AU.polished(); S.beat = 0.36; hintEvent('polish'); p.hemT = 0.001; HWE('polished', { id: p.id });
    p.nodes.forEach(function (n) { burst(L.tPoint(p, p.val, [n.c[0], n.c[1] + 0.6, n.c[2]]), 5, '#e8f4ff', 1.0, 0.9, 0.6); }); checkFollows();
  }
  function slagList(list, p, model) {
    if (!p.chunks) slagInit(p); var ms = slagMeshes();
    p.chunks.forEach(function (c) {
      if (c.k <= 0.02) return; var k = c.k, sh = Math.sqrt(k);
      list.push({ m: ms[c.v], model: M.chain(model, M.tr(c.x + c.dx * (1 - k) * 3, c.y + 0.02 - 0.05 * (1 - k), c.z + c.dz * (1 - k) * 3), M.rot('y', c.a), M.sc(c.s * (0.55 + 0.45 * sh), 0.25 + 0.75 * k, c.s * (0.55 + 0.45 * sh))), o: {} });
    });
  }
  function slagFX(dt, t) { // 磨开处的高光：位置随视角走（转一转，光泽在釉面上挪动），纹样不动
    if (!S.world) return;
    S.world.parts.forEach(function (p) {
      if (!p.rough || !p.chunks) return; var yaw = CAMA.yaw, pit = CAMA.pitch;
      if (p.hemT > 0) p.hemT = Math.min(2, p.hemT + dt);
      fx.save(); fx.globalCompositeOperation = 'lighter';
      p.chunks.forEach(function (c) {
        if (c.k > 0.05) { c.lit = 0; return; } c.lit = Math.min(1, c.lit + dt * 1.4); if (c.lit < 0.25) return;
        var u = c.x * Math.cos(yaw) - c.z * Math.sin(yaw) + pit * 2.2, band = Math.exp(-Math.pow(fract(u * 0.33 + 0.1) - 0.5, 2) / 0.012), a = (c.lit - 0.25) / 0.75 * band * 0.22;
        if (a < 0.01) return; var h = 0.125, Q = [[-h, -h], [h, -h], [h, h], [-h, h]].map(function (d) { return proj(L.tPoint(p, p.val, [c.x + d[0], c.y + 0.012, c.z + d[1]])); });
        fx.fillStyle = 'rgba(225,238,255,' + a + ')'; pathQ(fx, Q); fx.fill();
      });
      fx.restore();
    });
  }
  function startDrain(p) { // 金丝离开：釉散回空框
    if (S.def.wireOnly) { S.drains.push({ part: p, t: 0, dur: 0.7, o: moonCorner(p, 1) }); AU.moon(0); HWE('moon', { id: p.id, on: 0 }); return; } // 第十五版：月光随金丝撤去，边框重新显空
    S.drains.push({ part: p, t: 0, dur: 0.9, o: partCenter(p) }); AU.drain();
    p.nodes.forEach(function (n) { for (var i = 0; i < 6; i++) parts.push({ p: L.tPoint(p, p.val, [n.c[0] + (Math.random() - 0.5) * 0.8, n.c[1] + 0.4, n.c[2] + (Math.random() - 0.5) * 0.8]), v: [(Math.random() - 0.5) * 0.3, -0.4 - Math.random(), (Math.random() - 0.5) * 0.3], t: 0, life: 1.3, col: '#4f9be8', g: 3, r: 1.4 + Math.random() }); });
  }
  function checkFollows() {
    S.world.parts.forEach(function (p) {
      if (!(p.follow || p.hold || p.collapse) || p.anim) return;
      var t = L.followTarget(S.world, p);
      if (p.state !== t && !L.anyOn(S.world, p) && !C.some(function (c) { return c.on && c.step && (c.step.to.part === p || c.step.from.part === p); })) {
        var d = p.hold ? 1.3 : p.collapse ? 2.6 : 1.7; if (!p.collapse) AU.rise(d);
        if (p.collapse) { if (TRAIL[S.idx]) TRAIL[S.idx].crack++; if (!S.collapsed) { S.collapsed = 1; AU.collapse(); S.fire = 1.4; } burst(partCenter(p), 26, '#ff8a3c', 2.2, 1.6, 1.2); }
        if (p.hold) { AU.hold(t === p.hold.on); if (t === p.hold.on) { S.fire = 0.6; vzPulse(0.5); } }
        if (p.follow && t < p.state) { AU.collapse(); burst(partCenter(p), 30, '#ff8a3c', 2, 1.4, 1); }
        animPart(p, t, d, p.hold && t === p.hold.on ? settleEase : ease);
      }
    });
  }
  function settleEase(u) { var e = ease(Math.min(1, u * 1.08)); return u < 0.92 ? e : 1 - 0.012 * Math.sin((u - 0.92) / 0.08 * Math.PI); }
  function handleAt(x, y) {
    var best = null, bd = 1e9;
    S.world.parts.forEach(function (p) {
      if (!p.handles.length || p.anim) return;
      p.handles.forEach(function (h) {
        var hw = handlePos(p, h); if (hw[1] < -0.8) return;
        var s = proj(hw), d = Math.hypot(x - s[0], y - s[1]), r = Math.max(32, 0.62 * S.cam.ppu);
        if (d < r && d < bd) { bd = d; best = p; }
      });
    });
    return best;
  }
  function planeAngle(p, x, y) {
    var pv = proj(p.pivot), qx = (x - pv[0]) / S.cam.ppu, qy = -(y - pv[1]) / S.cam.ppu;
    var B = { y: [[0, 0, 1], [1, 0, 0]], z: [[1, 0, 0], [0, 1, 0]], x: [[0, 1, 0], [0, 0, 1]] }[p.axis], a = s2(B[0]), b = s2(B[1]);
    var det = a[0] * b[1] - a[1] * b[0];
    return Math.atan2((a[0] * qy - a[1] * qx) / det, (qx * b[1] - qy * b[0]) / det);
  }
  function nearPivot(p, x, y) { var pv = proj(p.pivot); return Math.hypot(x - pv[0], y - pv[1]) < 0.4 * S.cam.ppu; }
  // 师傅独自拉不住的颤杆：他在杆边、却没人扶
  function weakSteady(p) { return !!(p.steady && !L.steadyOK(S.world, p) && C[1].on && C[1].node && C[1].node.cell && C[1].node.cell.join() === p.steady.m.join() && !C[1].step); }
  function startDrag(p, x, y) {
    S.drag = { part: p, on: true, val0: p.val, x0: x, y0: y, acc: 0, last: p.kind === 'rot' ? planeAngle(p, x, y) : 0, dead: p.kind === 'rot' && nearPivot(p, x, y), k: Math.round(p.val * (p.kind === 'rot' ? 3 : 2)), tgt: p.val, weak: weakSteady(p) };
    C.forEach(function (c) { c.path = []; });
  }
  // 手感：金丝顺滑跟手；铜胎、石块沉重带阻尼；颤杆只挪得动一点，还抖
  function dragFeel(dt) {
    var d = S.drag; if (!d || !d.on) return; var p = d.part, tg = d.tgt;
    if (d.weak) { tg = d.val0 + clamp(tg - d.val0, -0.3, 0.3) * 0.7 + Math.sin(S.t * 41) * 0.045 * (0.4 + Math.abs(tg - d.val0)); C[1].tremble = 0.4; if (Math.random() < dt * 6) HAP('tremble'); }
    var rate = p.def.wire ? 40 : p.def.master ? 6 : p.def.temper ? 9 : S.def.feel === 'kiln' ? 4.5 : 14; // 烧蓝：沉重的阻尼
    p.val += (tg - p.val) * Math.min(1, dt * rate);
    var k = Math.round(p.val * (p.kind === 'rot' ? 3 : 2)); if (k !== d.k) { d.k = k; AU.tick(k, p.def.wire ? 'wire' : 'stone'); HAP(p.def.wire ? 'wire' : p.def.master || p.def.temper ? 'copper' : 'stone'); }
  }
  function moveDrag(x, y) {
    var d = S.drag, p = d.part;
    if (p.kind === 'rot') {
      var a = planeAngle(p, x, y), da;
      if (nearPivot(p, x, y)) { d.dead = true; return; }
      if (d.dead) { d.dead = false; d.last = a; }
      da = a - d.last; while (da > Math.PI) da -= 6.2832; while (da < -Math.PI) da += 6.2832;
      d.acc += da; d.last = a; d.tgt = d.val0 + d.acc / (Math.PI / 2);
    } else {
      var sa = s2(L.AXV[p.axis]), qx = (x - d.x0) / S.cam.ppu, qy = -(y - d.y0) / S.cam.ppu;
      d.tgt = clamp(d.val0 + (qx * sa[0] + qy * sa[1]) / (sa[0] * sa[0] + sa[1] * sa[1]), p.min, p.max);
    }
  }
  function endDrag() {
    var d = S.drag, p = d.part; S.drag = null; if (!d.on) return;
    if (d.weak) { // 拉不住：弹回原处，师傅的手在抖
      animPart(p, d.val0, 0.42, easeOutBack); p.shake = 0.5; C[1].tremble = 1; AU.tremble(); HAP('tremble'); hintEvent('select');
      if (!S.did.trembleTip) { S.did.trembleTip = 1; after(0.5, function () { if (S.mode === 'play') { var hs = S.def.hints || [], si = hs.map(function (h) { return h[1]; }).indexOf('steady'); S.hintI = Math.max(S.hintI, si < 0 ? S.hintI : si); nextHint(); } }); }
      return;
    }
    var to = Math.round(d.tgt + (p.val - d.tgt) * 0.3); if (p.kind === 'slide') to = clamp(to, p.min, p.max);
    animPart(p, to, 0.16 + 0.3 * Math.abs(to - p.val)); if (Math.abs(to - d.val0) > 0.5) { qiCount('turns', p.id + to); HWE('turn', { id: p.id, val: to, kind: p.kind }); AU.snap(p.def.wire ? 'wire' : 'stone'); HAP('snap'); if (p.steady) hintEvent('steady'); }
  }
  function stepOn(p) { return C.some(function (c) { return c.on && c.step && (c.step.to.part === p || c.node.part === p); }); }
  function denyPart(p) {
    p.shake = 0.35; AU.deny(); HAP('deny');
    var dw = L.duoWhy(S.world, p), fn = C[1 - S.lead] && C[1 - S.lead].i === 0 ? NAME() : '师傅';
    if (dw === 'wait') gdBad('等' + fn + '也站上来——两个人一起走', 3);
    else if (dw === 'cell') gdBad(fn + '还站在上面——先挪一步，把人带下来', 3);
    else if (p.temper && !L.warm(S.world, p)) gdBad('先拖金珠，把窑火拉过来', 3); else gdBad('');
  }
  function easeOutBack(t) { var c1 = 1.9, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); }

  // 灌釉
  function tryFill(p, at) {
    if (p.filled || p.fillK > 0) return;
    if (L.canFill(S.world, p)) {
      S.fills.push({ part: p, t: 0, dur: 2.2, o: at, glz: 1 }); AU.drip(); AU.pour(1.6); hintEvent('fill'); HWE('fill', { id: p.id, glaze: p.glaze && p.glaze.col || null });
      C.forEach(function (c) { c.path = []; });
    } else if (L.needsMet(S.world, p) && L.chainWhy(S.world, p)) { // 第六版·点蓝：釉还接不过来 / 师傅离得太远
      var why = L.chainWhy(S.world, p); p.shake = 0.3; AU.deny(); HAP('deny');
      gdBad(why === 'chain' ? '从有釉的邻格接过来' : '让师傅靠近这一格', 2.8); S.did.chainTip = (S.did.chainTip || 0) + 1;
    } else { // 丝格没合拢：釉从缺口漏下去
      p.shake = 0.35; AU.spill();
      for (var i = 0; i < 26; i++) parts.push({ p: [at[0] + (Math.random() - 0.5) * 0.6, at[1] + 0.4, at[2] + (Math.random() - 0.5) * 0.6], v: [(Math.random() - 0.5) * 0.4, -0.3 - Math.random(), (Math.random() - 0.5) * 0.4], t: 0, life: 1.4, col: '#3d86e8', g: 3, r: 1.6 + Math.random() * 1.5 });
      gdBad('先合拢丝格，再点釉', 2.6);
      p.glaze.need.forEach(function (nd) { var w = S.world.byId[nd[0]]; if (w && w.state !== nd[1]) w.shake = 0.35; });
    }
  }
  function updFills(dt) {
    for (var i = S.fills.length - 1; i >= 0; i--) {
      var f = S.fills[i]; f.t += dt / f.dur; f.part.fillK = clamp(f.t, 0, 1);
      if (!f.wire && !f.glz && Math.random() < 0.5) burst([f.o[0], f.o[1] + 0.55, f.o[2]], 1, '#7fb8ff', 0.6, 0.6, -0.2);
      if (f.wire && f.t < 1 && !L.needsMet(S.world, f.part)) { S.fills.splice(i, 1); f.part.fillK = 0; continue; }
      if (f.t >= 1) {
        S.fills.splice(i, 1); f.part.filled = true; f.part.fillK = 1; L.settle(S.world); if (f.glz) { f.part.wet = 1; masterGlance(f.part); }
        if (TRAIL[S.idx]) f.part.nodes.forEach(function (n) { TRAIL[S.idx].fill.push(n.cell.slice()); });
        S.beat = 0.36; S.pulses.push({ p: partCenter(f.part), t: 0, dur: 1, col: '#5aa8ff' }); AU.filled(); vzPulse(0.8);
        checkFollows();
      }
    }
    for (i = S.drains.length - 1; i >= 0; i--) {
      var d = S.drains[i]; d.t += dt / d.dur; d.part.fillK = clamp(1 - d.t, 0, 1);
      if (d.t >= 1) { S.drains.splice(i, 1); d.part.fillK = 0; }
    }
  }
  function vzPulse(k) { S.vz.flash = Math.max(S.vz.flash, k || 0.7); }
  // 磨光
  function roughAt(x, y) {
    var best = null; S.world.parts.forEach(function (p) {
      if (!p.rough || p.polished) return;
      p.nodes.forEach(function (n) { var s = proj(L.tPoint(p, p.val, [n.c[0], n.c[1] + 0.5, n.c[2]])); if (Math.hypot(x - s[0], (y - s[1]) * 1.6) < S.cam.ppu * 0.8) best = p; });
    });
    return best;
  }
  function scrubMove(x, y) {
    var sc = S.scrub, p = sc.part, x0 = sc.x, y0 = sc.y, d = Math.hypot(x - x0, y - y0); sc.x = x; sc.y = y;
    var qs2 = qg(); if (p.polished) { qs2.over += d / S.cam.ppu; return; } qs2.scrub += d / S.cam.ppu;
    var hit = sc.virtual ? (slagSweep(p, d / (S.cam.ppu * 9 * Math.max(1, p.nodes.length * 0.6))), 1) : slagRub(p, x0, y0, x, y); // 第十五版：渣只在擦过的地方退开
    p.polish = slagProg(p); if (d > 2 && hit) gdOk();
    sc.e = Math.min(1, sc.e + d / 40); if (d > 2) HAP('scrape');
    AU.scrub(hit ? sc.e : sc.e * 0.3, p.polish);
    if (hit && Math.random() < d / 30) { var n = p.nodes[(Math.random() * p.nodes.length) | 0]; burst(L.tPoint(p, p.val, [n.c[0] + (Math.random() - 0.5) * 0.7, n.c[1] + 0.55, n.c[2] + (Math.random() - 0.5) * 0.7]), 1, Math.random() < 0.5 ? '#9fd0ff' : '#bdb5a5', 1.2, 0.6, 1.5); }
    HWE('polish', { id: p.id, k: p.polish });
    if (p.polish >= 0.9) slagDone(p);
  }


  // ───────────── 输入 ─────────────
  function pickNode(x, y, strict) {
    var best = null, bd = -1e9, near = null, nd = 0.95, ns = S.world.nodes;
    for (var i = 0; i < ns.length; i++) {
      var n = ns[i]; if (!n.active) continue;
      var s = proj(n.stand), du = (x - s[0]) / S.cam.ppu, dv = -(y - s[1]) / S.cam.ppu, a = du * 1.41421356, b = -dv * 2.44948974, dx = (a + b) / 2, dz = (b - a) / 2, m = Math.max(Math.abs(dx), Math.abs(dz));
      if (!isIso()) m = Math.hypot(du, dv * 1.4) * 0.85;
      var depth = n.stand[0] * VZ[0] + n.stand[1] * VZ[1] + n.stand[2] * VZ[2];
      if (m <= 0.5) { if (depth > bd) { bd = depth; best = n; } }
      else if (m < nd) { nd = m; near = n; }
    }
    return best || (strict ? null : near);
  }
  function pickGlaze(x, y) { // 可灌釉的丝格判定范围放宽（手指点不准），未合拢的保持原范围
    var best = null, bm = 1e9, px = Math.max(1, 30 / S.cam.ppu);
    S.world.parts.forEach(function (p) {
      if (!p.glaze || p.filled || p.fillK > 0) return;
      var ok = L.canFill(S.world, p), thr = ok ? Math.max(0.98, px) : 0.55;
      p.nodes.forEach(function (n) {
        var w = L.tPoint(p, p.val, [n.c[0], n.c[1] + 0.5, n.c[2]]), s = proj(w), du = (x - s[0]) / S.cam.ppu, dv = -(y - s[1]) / S.cam.ppu, a = du * 1.41421356, b = -dv * 2.44948974;
        var m = isIso() ? Math.max(Math.abs((a + b) / 2), Math.abs((b - a) / 2)) : Math.hypot(du, dv * 1.4) * 0.85;
        if (m <= thr && m - (ok ? 0.3 : 0) < bm) { bm = m - (ok ? 0.3 : 0); best = { p: p, at: w }; }
      });
    });
    return best;
  }
  function pickChar(x, y) {
    if (!canSel()) return -1;
    var best = -1, bd = Math.max(26, S.cam.ppu * 0.5);
    C.forEach(function (c, i) { if (!c.on || c.hidden || c.vis < 0.1) return; var s = heroPoint(c, 0.45), d = Math.hypot(x - s[0], (y - s[1]) * 0.8); if (d < bd) { bd = d; best = i; } });
    return best;
  }
  function select(i) { if (S.sel === i) return; if (S.idx === 7) qg().sw++; S.sel = i; updWho(); AU.select(i); hintEvent('select'); HWE('select', { i: i }); }
  function tap(x, y) {
    if (S.mode !== 'play') return;
    if (S.autoW) return; // 师徒自己走回拉杆边的那几步，不接受点按
    if (S.def.arrange && window.RITE && RITE.tap(x, y)) return; // 第十六版·陈设：点供器
    if (anyAnim()) { S.pendingTap = [x, y]; return; }
    if (!atHome()) { var g0 = pickGlaze(x, y); if (g0) { tryFill(g0.p, g0.at); return; } goHome(); return; } // 转开的视角里不走路：点空白处回到原来的视角
    var wp = warpAt(x, y); if (wp && !pickNode(x, y, true)) { hammerTap(wp, x, y); return; } // 第九版·制胎：点翘起的铜片落锤
    if (S.def.feel === 'hammer') { var kn = pickNode(x, y); if (kn && pickChar(x, y) < 0) knockAt(kn, x, y); } // 第十五版·制胎：只有敲在有效路面上才落锤（同一下点按也让领路人走过去）
    var ch = pickChar(x, y); if (ch >= 0 && ch !== S.sel) { select(ch); return; }
    if (facadeTap(x, y)) return;                                         // 第十四版：墙上的矿晶 / 花地色样
    var gz = pickGlaze(x, y);
    if (gz && S.def.wireOnly) { gz.p.shake = 0.3; gz.p.glaze.need.forEach(function (nd) { var w = S.world.byId[nd[0]]; if (w) w.shake = 0.35; }); AU.deny(); gdBad('转动金丝，补上这格缺的那根', 2.6); return; }
    if (gz) { tryFill(gz.p, gz.at); return; }
    var c = leader();
    var n = pickNode(x, y), from = c.step ? c.step.to : c.node;
    if (!n) { var rp = roughAt(x, y); if (rp) gdBad('来回划动，把它磨亮', 2.6); return; }
    var s = proj(n.stand);
    if (n === from) { c.path = []; return; }
    var pth = L.path(from, n, blockedFor(c.i));
    if (pth) { c.path = pth; S.ripples.push({ x: s[0], y: s[1], t: 0, ok: true }); }
    else {
      S.ripples.push({ x: s[0], y: s[1], t: 0, ok: false }); AU.deny();
      if (c.i === 1 && n.part.onlyA) gdBad('换阿蓝走——这段路师傅走不了', 2.6); else gdBad('');
    }
  }
  // 输入优先级（第四版修复真机“点了没反应”）：
  //   按下时同时记下“可灌的丝格”和“金珠”两个候选；松手时没拖动 → 合拢的丝格优先灌釉，拖动了 → 才算拧金丝。
  //   空白处拖动 → 自由转动视角（松手弹回；有顶视闭圈的章节，转到够高会吸附到正顶视图）。
  function seamX(u) { return proj([u / 2, 0.5, -u / 2])[0]; }
  function seamBeadY() { return Math.max(96, H * 0.16); }
  function seamAt(x, y) {
    if (!S.def.seam || S.seamV === null || S.mode !== 'play') return 0;
    var sx = seamX(S.seamV); if (Math.abs(x - sx) < 36 && Math.abs(y - seamBeadY()) < 46) return 2;
    return Math.abs(x - sx) < 15 ? 1 : 0;
  }
  function onDown(e) {
    AU.init();
    var x = e.clientX, y = e.clientY;
    S.guideIdle = 0;
    if (S.mode === 'open') { opDown(x, y, e.pointerId); return; }
    if (S.mode === 'card') { cardTap(); return; }
    if (S.mode === 'trans') { transTap(); return; }
    if (S.mode === 'inter') { interTap(); return; }
    if (S.mode === 'end') { if (S.canContinue) nextLevel(); return; }
    if (S.mode === 'fin') { finDown(x, y, e.pointerId); return; }
    if (S.mode !== 'play' || S.ptr) return;
    if (S.def.rite && window.RITE) { RITE.down(x, y, e.pointerId); return; } // 第十六版·释奠：输入全交给礼生
    var sm = seamAt(x, y), hp = sm === 2 ? null : handleAt(x, y), rp = hp || sm ? null : roughAt(x, y), gz = pickGlaze(x, y);
    if (sm === 1 && hp) sm = 0;
    S.ptr = { id: e.pointerId, x: x, y: y, x0: x, y0: y, part: hp, rough: rp, seam: sm, glz: gz && L.canFill(S.world, gz.p) ? gz : null, moved: false };
    try { fxc.setPointerCapture(e.pointerId); } catch (er) { }
  }
  function onMove(e) {
    if (S.mode === 'open') { opMove(e.clientX, e.clientY, e.pointerId); return; }
    if (S.mode === 'fin') { finMove(e.clientX, e.clientY, e.pointerId); return; }
    if (S.mode === 'play' && S.def.rite && window.RITE) { RITE.move(e.clientX, e.clientY, e.pointerId); return; }
    var q = S.ptr; if (!q || q.id !== e.pointerId) return;
    q.x = e.clientX; q.y = e.clientY;
    if (!q.moved && Math.hypot(q.x - q.x0, q.y - q.y0) > 7) {
      q.moved = true;
      if (q.seam) { S.seamDrag = { v0: S.seamV, x0: q.x0, k: Math.round(S.seamV) }; S.seamAnim = null; C.forEach(function (c) { c.path = []; }); }
      else if (q.part) {
        var lk = L.locked(S.world, q.part);
        if (lk && !weakSteady(q.part)) { denyPart(q.part); q.part = null; }
        else if (q.part.anim) q.part = null;
        else { S.drag = { part: q.part, on: false }; C.forEach(function (c) { c.path = []; }); }
      } else if (q.rough) { S.scrub = { part: q.rough, x: q.x0, y: q.y0, e: 0 }; }
      else if (!S.camAnim && !anyPartAnim()) { qg().orb++; S.orbit = { y0: CAMA.yaw, p0: CAMA.pitch }; S.orbAnim = null; S.world.view = 'free'; C.forEach(function (c) { c.path = []; }); }
    }
    if (S.seamDrag) seamMove(q.x);
    if (S.drag && S.drag.on) moveDrag(q.x, q.y);
    if (S.scrub) scrubMove(q.x, q.y);
    if (S.orbit) orbitMove(q.x - q.x0, q.y - q.y0);
    e.preventDefault();
  }
  function anyPartAnim() { return S.world.parts.some(function (p) { return p.anim; }); }
  function orbitMove(dx, dy) {
    var o = S.orbit; setCam(o.y0 - dx * 0.0068, clamp(o.p0 + dy * 0.0052, 0.08, TOPP)); fitCamera();
    var top = CAMA.pitch > 1.25; if (hasRing() && top !== !!o.near) { o.near = top; if (top) { AU.orbit(0); HAP('tap'); } }
    var sd = nearSide(); if (sd !== !!o.nearS) { o.nearS = sd; if (sd) { AU.orbit(0); HAP('tap'); } }
  }
  function endOrbit() {
    var o = S.orbit; S.orbit = null; if (o && !o.hw) qiCount('turns', 'o' + Math.round(CAMA.yaw * 10)); // 第十七版：转一回视角，也记进器缘
    if (hasRing() && CAMA.pitch > 1.05) camTo(ISO_YAW, TOPP, 0.5, true); // 吸附到正顶视图
    else if (nearSide()) camTo(SIDE_YAW, SIDE_P, 0.5, 'side'); // 吸附到纯侧面
    else camTo(S.home.yaw, S.home.pitch, 0.6, false);
    void o;
  }
  function updOrbit(dt) {
    var a = S.orbAnim; if (!a) return;
    a.t += dt / a.dur; var k = ease(clamp(a.t, 0, 1)), dy = a.y1 - a.y0; while (dy > Math.PI) dy -= 6.2832; while (dy < -Math.PI) dy += 6.2832;
    setCam(a.y0 + dy * k, a.p0 + (a.p1 - a.p0) * k); fitCamera();
    if (a.t >= 1) {
      S.orbAnim = null;
      if (a.top) { // 顶视闭圈：不同高度的金丝在投影里接成一圈
        if (S.idx === 2 && !qg().top) qg().top = GD.st >= 3 ? 0.4 : 1; S.world.view = 'top'; AU.orbit(1); HAP('top'); hintEvent('view'); autoClose();
        S.world.parts.forEach(function (p) { if (p.def.ring && !p.filled) p.nodes.forEach(function (n) { S.pulses.push({ p: [n.c[0], n.c[1] + 0.6, n.c[2]], t: -0.1, dur: 1.2, col: '#ffe3a0' }); }); });
        if (!S.did.topTip) { S.did.topTip = 1; gdNote(S.def.wireOnly ? '从正上方看，金丝合成了一圈' : '从正上方看，金丝合成了一圈——轻点它灌釉', 3); }
      } else if (a.side) { // 纯侧面：错开的那段铜胎一眼看正——“叮”一声定型锁合，随后自动回正到 45°
        S.world.view = 'side'; HAP('top'); hintEvent('view'); var any = 0;
        S.world.parts.forEach(function (p) {
          if (!p.align || p.state === p.align.to || p.align.view !== 'side') return; any = 1;
          var from = p.val; L.autoAlign(S.world); p.val = from; animPart(p, p.align.to, 0.55, easeOutBack); p.state = p.align.to; p.alignDone = 1;
          after(0.5, function () { AU.align(); HAP('snap'); vzPulse(0.6); var pc = partCenter(p); S.pulses.push({ p: pc, t: 0, dur: 1.3, col: '#ffe3a0' }); burst([pc[0], pc[1] + 0.2, pc[2]], 22, '#ffe3a0', 1.6, 1.1, 0.2); hintEvent('align'); qiCount('turns', 'side'); });
          after(1.3, function () { if (S.mode === 'play' && !atHome()) camTo(S.home.yaw, S.home.pitch, 0.7, false); });
        });
        if (!any && !S.did.sideTip) { S.did.sideTip = 1; gdNote('这是纯侧面——轻点空白处回到 45°', 2.6); }
      } else { S.world.view = 'iso'; setCam(S.home.yaw, S.home.pitch); fitCamera(); if (S.did.topTip === 1) { S.did.topTip = 2; nextHint(); } }
    }
  }
  function seamMove(x) {
    var d = S.seamDrag, du = seamX(1) - seamX(0), st = S.def.seam.stops, v = d.v0 + (x - S.ptr.x0) / (du || 1);
    S.seamV = clamp(v, st[0] - 0.7, st[st.length - 1] + 0.7);
    var k = Math.round(S.seamV); if (k !== d.k) { d.k = k; HAP('tap'); AU.tick(k, 'wire'); }
  }
  function endSeam(moved) {
    var W0 = S.world, st = S.def.seam.stops, from = W0.seam, best = from, bd = 1e9;
    if (moved) st.forEach(function (k) { var dd = Math.abs(k - S.seamV); if (dd < bd) { bd = dd; best = k; } });
    else { var i0 = st.indexOf(from); best = st[(i0 + 1) % st.length]; } // 轻点金珠：挪到下一档
    S.seamDrag = null;
    if (best !== from && !L.canSeam(W0, best)) { var why = L.seamWhy(W0, best); best = from; AU.deny(); HAP('deny'); gdBad(why === 'stand' ? '火不能烧到阿蓝脚下——人只走霜夜这一边' : '先走下铜丝桥，再拨金珠', 2.6); }
    S.seamAnim = { from: S.seamV, to: best, t: 0 };
    if (best !== from) {
      W0.seam = best; L.settle(W0); L.drain(W0).forEach(startDrain);
      qg().seam++; var warmer = best > from; AU.seam(warmer); HAP('seam'); hintEvent(warmer ? 'seam' : 'cool'); HWE('seam', { v: best, warmer: warmer });
      if (!warmer) W0.parts.forEach(function (p) { if (p.temper && (L.uOf(p) < best) !== (L.uOf(p) < from)) { S.gRun.push({ p: p, t: -0.2, slow: 1 }); AU.gild(); } }); // 冷定：桥沿金线接通
      W0.parts.forEach(function (p) { if (p.temper && (L.uOf(p) < best) !== (L.uOf(p) < from)) { S.pulses.push({ p: partCenter(p), t: 0, dur: 1, col: warmer ? '#ff8a3c' : '#bfe0ff' }); burst(partCenter(p), 18, warmer ? '#ff9a4a' : '#e8f4ff', 1.4, 1.1, warmer ? -0.6 : 0.8); } });
      checkFollows();
    }
  }
  function updSeam(dt) {
    var a = S.seamAnim; if (!a) return; a.t += dt / 0.45; S.seamV = a.from + (a.to - a.from) * easeOut(clamp(a.t, 0, 1));
    if (a.t >= 1) { S.seamAnim = null; S.seamV = a.to; }
  }
  function onUp(e) {
    if (S.mode === 'open') { opUp(e.clientX, e.clientY, e.pointerId); return; }
    if (S.mode === 'fin') { finUp(e.pointerId); return; }
    if (S.mode === 'play' && S.def.rite && window.RITE) { RITE.up(e.clientX, e.clientY, e.pointerId); return; }
    var q = S.ptr; if (!q || q.id !== e.pointerId) return; S.ptr = null;
    if (S.seamDrag || (q.seam && !q.moved)) { endSeam(q.moved); return; }
    if (S.orbit) { endOrbit(); return; }
    if (S.scrub) { S.scrub = null; AU.scrub(0, 0); return; }
    if (S.drag) { if (!S.drag.on && !stepOn(S.drag.part)) { startDrag(S.drag.part, q.x0, q.y0); moveDrag(q.x, q.y); } endDrag(); return; }
    if (q.moved || S.mode !== 'play') return;
    var gz = pickGlaze(q.x, q.y) || q.glz;
    if (gz && L.canFill(S.world, gz.p) && !anyAnim()) { HAP('fill'); tryFill(gz.p, gz.at); return; } // 合拢的丝格优先：手指压着金珠也照样灌得进
    if (q.part && !pickNode(q.x, q.y, true)) {
      var p = q.part;
      if (p.kind === 'rot') {
        if (L.locked(S.world, p) || stepOn(p)) { denyPart(p); return; }
        if (!p.anim) { qiCount('turns', p.id + (p.val + 1)); HWE('turn', { id: p.id, val: p.val + 1, kind: p.kind }); C.forEach(function (c) { c.path = []; }); animPart(p, p.val + 1, 0.5, ease); AU.tick(p.state + 1, p.def.wire ? 'wire' : 'stone'); AU.snap(p.def.wire ? 'wire' : 'stone'); HAP(p.def.wire ? 'snap' : 'copper'); }
      }
      return;
    }
    tap(q.x, q.y);
  }
  fxc.addEventListener('pointerdown', onDown); fxc.addEventListener('pointermove', onMove);
  fxc.addEventListener('pointerup', onUp); fxc.addEventListener('pointercancel', function (e) { if (S.mode === 'open') { opUp(0, 0, e.pointerId); return; } if (S.mode === 'fin') { finUp(e.pointerId); return; } if (S.ptr && S.ptr.id === e.pointerId) { S.ptr = null; S.scrub = null; if (S.drag) endDrag(); if (S.orbit) endOrbit(); if (S.seamDrag) endSeam(true); } });
  fxc.addEventListener('contextmenu', function (e) { e.preventDefault(); });

  // ───────────── 通关演出 ─────────────
  function win() {
    S.won = true; S.mode = 'end'; C.forEach(function (c) { c.path = []; }); setHint(''); AU.goal(S.idx); HWE('win', { i: S.idx }); qgWin(S.idx);
    var farewell = !!S.def.farewell, reunite = !!S.def.reunite;
    C[0].faceT = farewell ? -2.36 : 0.8 + (reunite ? Math.PI : 0) * 0; C[0].cheer = farewell ? 0 : 1.2;
    if (farewell) { // 烧蓝：阿蓝回望，师傅守着窑火
      after(0.6, function () { C[1].faceT = 0.78; C[1].wave = 1; S.fire = 1.2; AU.farewell(); });
    }
    if (reunite) { after(0.4, function () { S.kilnAnim = { t: 0 }; AU.reignite(); }); C[0].faceT = C[1].faceT = Math.PI; }
    startCeremony();
    after(farewell ? 1.8 : 0.9, function () { var d = S.doors[0]; if (d) { S.pulses.push({ p: [d.p[0], d.p[1] + 0.6, d.p[2]], t: 0, dur: 1.4, col: '#ffd98a' }); burst([d.p[0], d.p[1] + 0.6, d.p[2]], 36, '#ffd98a', 1.6, 1.6, -0.3); } AU.door(); });
  }
  function nextLevel() {
    if (S.hwGate) return;
    var go = function () { S.hwGate = 0; S.canContinue = false; AU.ui(); startInter(); };
    if (window.HW && HW.gate && HW.gate('end', S.idx, go)) { S.hwGate = 1; S.canContinue = false; return; } // 第十二版：有硬件时，个别章末多一个实物动作（合上窑门 / 两只手按住器座），见 js/hw.js
    go();
  }
  function afterInter() {
    if (S.idx < LEVELS.length - 1) { $('hud').classList.add('on'); startTrans(S.idx + 1); }
    else startFinale();
  }

  // ── 第六版：章末过场——一段简短的文字：剧情一句、工艺一句、承上启下一句 ──
  // 金丝先勾出本章的纹样，文字一行行浮现；轻触可加速，读完再轻触继续（停留够久会自动继续）。
  var INTER = [
    { s: ['「颜色藏在石头里。」师傅掂了掂那块矿，递给阿蓝。', '这回的器，是要送进孔庙的。阿蓝跟着师傅出了门。'],
      k: '珐琅釉料以矿石研磨配制，掺入不同的金属氧化物，才烧得出蓝、绿、红、黄。', n: '有了颜色，还得先有一副器骨。' },
    { s: ['红铜片在师傅锤下一点点收成器身。', '阿蓝蹲在一旁数锤声，数到后来，就忘了数。'],
      k: '制胎：把紫铜板裁剪、锤打成形，再焊接成器，叫作“铜胎”。之后所有的纹样，都长在这副铜骨上。', n: '下一步要在铜胎上画线——用的不是笔，是金丝。' },
    { s: ['「丝要掐得严，一个口子都不能留。」', '师傅把镊子交到阿蓝手里，看她掐完了第一朵云头。'],
      k: '掐丝：用镊子把扁细的铜丝掐、掰成纹样，粘在铜胎上。每个闭合的小格，日后各盛一种釉色。', n: '格子掐好了，就等着填上颜色。' },
    { s: ['釉一勺勺点进丝格，像往小池子里注水。', '阿蓝点得满满当当。师傅没说话，只点了点头。'],
      k: '点蓝：用小铲把调好的釉料一格格填进丝格。釉烧后会下沉，往往要反复点、反复烧好几遍。', n: '湿的釉，要进窑里过一遍火，才算定下来。' },
    { s: ['窑火起了。「火候我来看，你先走。」', '师傅把那顶旧笠帽扣在她头上：「路上有风。」'],
      k: '烧蓝：点好釉的器入炉，以八百摄氏度上下烧结，釉料熔融，与铜胎、铜丝结为一体。', n: '从这里起，阿蓝要一个人走了。' },
    { s: ['一个人的路很长。', '阿蓝把灰暗的残阶一级级磨出光来，才看清脚下。'],
      k: '磨光：依次用粗砂石、黄石、木炭打磨，把高出的釉和铜丝磨平，再磨出温润的光。', n: '磨亮的铜丝露在外面，还要镀上一层金。' },
    { s: ['霜夜里，阿蓝常想起那年窑火边，师傅的背影。', '金丝的这头是现在，那头是从前。'],
      k: '镀金：把磨好的器件镀上一层金，铜丝与铜边从此不锈不褪，金线与釉色相映。旧时用火镀，如今多用电镀。', n: '器快成了。她该回作坊了。' },
    { s: ['作坊的窑重新亮起来。师傅接过阿蓝的器，就着火光看了很久。', '「再磨一遍吧。」两个人的手，一起落在那件器上。'],
      k: '一件掐丝珐琅，要经上百道工序。七道只是纲目——磨了又磨，才叫成器。', n: '器成了，该送去阙里了。' },
    { s: ['礼成。殿上那一缕香，笔直地升进天光里。', '阿蓝举着灯站在阶下。她的器在上头，她在下头。'],
      k: '释奠：祭祀先师孔子的典礼，依迎神、奠帛、三献、送神、望燎为序；乐用中和韶乐，舞用六佾。', n: '玉不琢，不成器。器以藏礼。' }
  ];
  function interEnd(it) { return 1.0 + (it.rows.length - 1) * 1.5 + 0.7; }
  function startInter() {
    HWE('inter', { i: S.idx });
    var d = INTER[S.idx] || { s: [], k: '', n: '' }, rows = [];
    d.s.forEach(function (x) { rows.push({ t: NM(x), ty: 's' }); }); if (d.k) rows.push({ t: NM(d.k), ty: 'k' }); if (d.n) rows.push({ t: NM(d.n), ty: 'n' });
    S.mode = 'inter'; S.inter = { t: 0, out: -1, rows: rows, shape: emblem(EMB[S.idx]), idle: 0 };
    var el = $('endline'); el.style.transition = 'none'; el.classList.remove('on'); setTimeout(function () { el.style.transition = ''; }, 50);
    $('endgo').classList.remove('on'); setHint(''); say(null);
    ['hud', 'chapter', 'who'].forEach(function (id) { $(id).classList.remove('on'); });
    AU.card(S.idx);
  }
  function updInter(dt) {
    var it = S.inter; if (!it) return; it.t += dt;
    if (it.out >= 0) { it.out += dt; if (it.out >= 0.75) { S.inter = null; afterInter(); } return; }
    if (it.t > interEnd(it) + 9) it.out = 0; // 停留够久就自己往下走
  }
  function interTap() {
    var it = S.inter; if (!it || it.out >= 0) return;
    if (it.t < interEnd(it)) it.t = interEnd(it); else { it.out = 0; AU.ui(); }
  }
  function wrapText(c, text, maxW) {
    var out = [], line = '';
    for (var i = 0; i < text.length; i++) {
      var ch = text[i], tryL = line + ch;
      if (c.measureText(tryL).width > maxW && line) {
        if ('，。、；：！？」』）'.indexOf(ch) >= 0) { line = tryL; continue; } // 标点不落行首：允许挂在行尾
        out.push(line); line = ch;
      } else line = tryL;
    }
    if (line) out.push(line); return out;
  }
  function drawInter(c) {
    var it = S.inter; if (!it) return; var t = it.t, cc = CARDC[S.idx] || CARDC[0];
    var a = clamp(t / 0.6, 0, 1) * (it.out >= 0 ? 1 - clamp(it.out / 0.75, 0, 1) : 1);
    c.save(); c.globalAlpha = a;
    stage(c, 0.52); c.fillStyle = rgba(cc[0], 0.1); c.fillRect(0, 0, W, H); // 18.4：知识卡也落在同一张展台底上，只染一层本章的釉色
    var isc = S.interScale || 1, small = W < 520, fsS = clamp(Math.min(W / 19.5, H * 0.028), 16, 28) * isc, fsK = Math.max(13.5, fsS * 0.74);
    var mw = Math.min(W * 0.84, fsS * 24), x0 = W / 2, scl = Math.min(W, H) * (small ? 0.085 : 0.07) * (0.6 + 0.4 * isc);
    // 纹样：金丝一笔笔勾出来
    var ey = Math.max(H * (small ? 0.17 : 0.2), 70), dk = clamp((t - 0.25) / 1.6, 0, 1);
    c.save(); c.translate(x0, ey); c.rotate(t * 0.12); c.lineCap = 'round'; c.strokeStyle = 'rgba(255,226,150,0.9)'; c.lineWidth = 1.4; c.shadowColor = 'rgba(255,210,120,0.8)'; c.shadowBlur = 8;
    var tot = 0; it.shape.forEach(function (pl) { tot += pl.length; }); var shown = dk * tot, cnt = 0;
    it.shape.forEach(function (pl) { c.beginPath(); for (var j = 0; j < pl.length && cnt < shown; j++, cnt++) { var q = pl[j]; if (j) c.lineTo(q[0] * scl, q[1] * scl); else c.moveTo(q[0] * scl, q[1] * scl); } c.stroke(); });
    c.restore();
    var ha = clamp((t - 0.5) / 0.6, 0, 1);
    spaced(c, chLabel(S.def) + ' · ' + S.def.name, x0, ey + scl + 30, Math.round(fsK * 0.95), 8, 'rgba(232,196,106,' + 0.9 * ha + ')');
    // 正文
    var y = ey + scl + 30 + fsS * 2.6;
    it.rows.forEach(function (r, k) {
      var ra = clamp((t - 1.0 - k * 1.5) / 0.7, 0, 1); if (ra <= 0) return;
      var fs = r.ty === 's' ? fsS : fsK, lh = fs * 1.75, dy = (1 - ease(ra)) * 8;
      c.font = (r.ty === 's' ? '400 ' : '400 ') + fs + 'px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle';
      if (r.ty === 'k') y += fsS * 0.6 + 12;
      var lines = wrapText(c, r.t, r.ty === 'k' ? mw - 40 : mw);
      if (r.ty === 'k') { // 工艺注：细金框里的一段，框顶居中一枚“工艺”小签
        var bh = lines.length * lh + 30, bt = y - 6 + dy;
        c.fillStyle = 'rgba(232,196,106,' + 0.06 * ra + ')'; c.fillRect(x0 - mw / 2, bt, mw, bh);
        c.strokeStyle = 'rgba(232,196,106,' + 0.55 * ra + ')'; c.lineWidth = 1;
        c.beginPath(); c.moveTo(x0 - 34, bt); c.lineTo(x0 - mw / 2, bt); c.lineTo(x0 - mw / 2, bt + bh); c.lineTo(x0 + mw / 2, bt + bh); c.lineTo(x0 + mw / 2, bt); c.lineTo(x0 + 34, bt); c.stroke();
        spaced(c, S.def && S.def.rite ? '礼 制' : '工 艺', x0, bt, Math.round(fsK * 0.8), 6, 'rgba(232,196,106,' + ra + ')');
        y += 12;
      }
      lines.forEach(function (ln) {
        c.fillStyle = r.ty === 's' ? 'rgba(246,238,222,' + ra + ')' : r.ty === 'k' ? 'rgba(236,214,170,' + 0.92 * ra + ')' : 'rgba(200,190,175,' + 0.85 * ra + ')';
        c.fillText(ln, x0, y + lh / 2 + dy); y += lh;
      });
      y += r.ty === 'k' ? 26 : r.ty === 's' ? 4 : 0;
      if (r.ty === 'k') y += 6;
    });
    if (t > interEnd(it) + 0.3 && it.out < 0) { var pa = 0.45 + 0.35 * Math.sin(t * 2.6); spaced(c, '轻 触 继 续', x0, H - Math.max(46, H * 0.08), Math.round(fsK * 0.85), 6, 'rgba(232,196,106,' + pa * clamp((t - interEnd(it) - 0.3) / 0.5, 0, 1) + ')'); }
    c.restore();
  }


  // ═════════════ 舞台（参考《纪念碑谷3》的带入与转场）═════════════
  // 开场（第十五版）：一件明代实物与几行景泰蓝的介绍 → 手指擦去釉色见铜胎 → 铜胎上掐出「成器」→ 镜头从器口入器 → 起名；
  // 关卡结尾：光升起，金丝在天上勾出这一章的纹样，凝成一粒光落进背景里的瓶影；
  // 章节之间：上一关缩进一只梅瓶形的窗，窗里先以金丝勾出下一关，再填上颜色，菱形一层层推开，进入章节卡；
  // 章节卡滑开后，关卡先是金丝骨架，再填成实体——每一章开场都是一次「掐丝 → 点蓝」。
  var trc = $('tr'), tr = trc.getContext('2d');
  var GLY = window.SY_GLYPHS, GPATH = {};
  function gpath(ch) { if (!GPATH[ch]) GPATH[ch] = new Path2D(GLY.g[ch].d); return GPATH[ch]; }
  var CARDC = [['#3f7a8c', '#7a5a8c'], ['#8a5a3a', '#3e5a6a'], ['#2f5fb0', '#c09040'], ['#2a4fa8', '#3fb6a8'], ['#a8442e', '#22283a'], ['#4a5566', '#2b6fd0'], ['#a83a1c', '#1c2350'], ['#d98a5a', '#3a8f9a'], ['#7a2a22', '#2f4a6a']]; // 第十七版：陈设并入释奠（深朱 · 青）
  var EMB = [0, 1, 2, 3, 4, 5, 6, 7, 9]; // 第十七版：陈设并入释奠，终章用「天圆地方」那一枚 // 第六版：掐丝、点蓝重新分章，八章各用自己的纹样
  function fract(x) { return x - Math.floor(x); }
  function hash(i) { return fract(Math.sin(i * 127.1 + 311.7) * 43758.5453); }

  // —— 景泰蓝字：金丝勾边、釉色填心、入火、磨光、镀金 ——
  // ph: {wire, fill, fire, fireDone, polish, gild, alpha}
  function clText(c, text, cx, cy, size, ph, vertical, pal2) {
    var chars = text.split(''), n = chars.length, gap = size * 0.04, tot = n * size + (n - 1) * gap;
    c.save(); c.globalAlpha = ph.alpha === undefined ? 1 : ph.alpha;
    chars.forEach(function (ch, i) {
      var ox = vertical ? cx - size / 2 : cx - tot / 2 + i * (size + gap), oy = vertical ? cy - tot / 2 + i * (size + gap) : cy - size / 2;
      clGlyph(c, ch, ox, oy, size, ph, i, pal2);
    });
    c.restore();
  }
  function clGlyph(c, ch, ox, oy, size, ph, gi, pal2) {
    var g = GLY.g[ch]; if (!g) return;
    var P = gpath(ch), k = size / 1000, b = g.b, gw = b[2] - b[0], gh = b[3] - b[1], sc = Math.min(1, 940 / Math.max(gw, gh));
    var kk = k * sc, tx = ox + (size - gw * kk) / 2 - b[0] * kk, ty = oy + (size - gh * kk) / 2 + b[3] * kk;
    var col = pal2 || ['#2fa596', '#2f5fb0', '#e0786a', '#f0c24b', '#f6f0e2'];
    c.save(); c.translate(tx, ty); c.scale(kk, -kk);
    var fill = ph.fill || 0, wire = ph.wire === undefined ? 1 : ph.wire;
    if (fill > 0) {
      c.save(); c.shadowColor = 'rgba(0,0,0,' + 0.4 * fill + ')'; c.shadowBlur = size * 0.07; c.shadowOffsetY = size * 0.025; c.fillStyle = 'rgba(0,0,0,0.6)'; c.globalAlpha *= fill; c.fill(P); c.restore();
      c.save(); c.clip(P);
      var y0 = b[1] + (b[3] - b[1]) * (1 - fill) * 0.0, top = b[1] + (b[3] - b[1]) * Math.min(1, fill * 1.25);
      c.beginPath(); c.rect(b[0] - 50, b[1] - 50, gw + 100, top - b[1] + 50); c.clip();
      var gr = c.createLinearGradient(0, b[1], 0, b[3]); gr.addColorStop(0, col[1]); gr.addColorStop(0.55, col[0]); gr.addColorStop(1, mixHex(col[0], '#ffffff', 0.25));
      c.fillStyle = gr; c.fillRect(b[0] - 50, b[1] - 50, gw + 100, gh + 100);
      // 字心里的掐丝小花：珊瑚、明黄、乳白，每朵一圈金丝
      for (var i = 0; i < 14; i++) {
        var px = b[0] + gw * hash(gi * 31 + i), py = b[1] + gh * hash(gi * 17 + i * 3 + 7), pr = 26 + 22 * hash(i * 5 + gi);
        c.fillStyle = col[2 + (i % 3)]; c.beginPath(); c.arc(px, py, pr, 0, 6.2832); c.fill();
        c.fillStyle = col[3]; c.beginPath(); c.arc(px, py, pr * 0.35, 0, 6.2832); c.fill();
        c.strokeStyle = '#e8c46a'; c.lineWidth = 7; c.beginPath(); c.arc(px, py, pr, 0, 6.2832); c.stroke();
      }
      c.strokeStyle = '#e8c46a'; c.lineWidth = 6; // 字心卷草金丝
      for (i = 0; i < 4; i++) { var sx = b[0] + gw * hash(gi * 7 + i + 40), sy = b[1] + gh * hash(gi * 9 + i + 50); c.beginPath(); for (var a = 0; a < 7; a += 0.25) { var rr = 8 + a * 9; c.lineTo(sx + Math.cos(a + i) * rr, sy + Math.sin(a + i) * rr); } c.stroke(); }
      var fd = ph.fireDone || 0; // 入火之前，釉是哑的
      if (fd < 1) { c.fillStyle = 'rgba(200,196,186,' + 0.42 * (1 - fd) + ')'; c.fillRect(b[0] - 50, b[1] - 50, gw + 100, gh + 100); }
      if (ph.fire > 0) { var fg = c.createLinearGradient(0, b[1], 0, b[3]); fg.addColorStop(0, 'rgba(255,120,40,' + 0.7 * ph.fire + ')'); fg.addColorStop(1, 'rgba(255,200,120,' + 0.25 * ph.fire + ')'); c.fillStyle = fg; c.fillRect(b[0] - 50, b[1] - 50, gw + 100, gh + 100); }
      if (ph.polish > 0 && ph.polish < 1) { var px2 = b[0] - 300 + (gw + 600) * ph.polish, pg = c.createLinearGradient(px2 - 160, 0, px2 + 160, 0); pg.addColorStop(0, 'rgba(255,255,255,0)'); pg.addColorStop(0.5, 'rgba(255,255,255,0.75)'); pg.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = pg; c.fillRect(b[0] - 50, b[1] - 50, gw + 100, gh + 100); }
      if (ph.polish >= 1) { var sg = c.createLinearGradient(b[0], 0, b[2], 0); sg.addColorStop(0.1, 'rgba(255,255,255,0)'); sg.addColorStop(0.32, 'rgba(255,255,255,0.22)'); sg.addColorStop(0.42, 'rgba(255,255,255,0)'); c.fillStyle = sg; c.fillRect(b[0] - 50, b[1] - 50, gw + 100, gh + 100); }
      c.restore();
    }
    if (wire > 0) {
      c.lineJoin = 'round'; c.lineCap = 'round';
      var D = 5200; if (wire < 1) c.setLineDash([wire * D, D]);
      var gl = c.createLinearGradient(0, b[3], 0, b[1]); gl.addColorStop(0, '#fff2bf'); gl.addColorStop(0.5, '#e0b04c'); gl.addColorStop(1, '#a8742a');
      if (ph.gild > 0) { c.shadowColor = 'rgba(255,214,120,' + 0.9 * ph.gild + ')'; c.shadowBlur = size * 0.05 * ph.gild; }
      c.strokeStyle = gl; c.lineWidth = Math.max(14, 0.03 * 1000 * (size < 90 ? 1.35 : 1)); c.stroke(P);
      c.shadowBlur = 0; c.strokeStyle = 'rgba(255,246,210,' + (0.55 + 0.4 * (ph.gild || 0)) + ')'; c.lineWidth *= 0.32; c.stroke(P);
      c.setLineDash([]);
    }
    c.restore();
  }
  function mixHex(a, b, t) { var A = hex(a), B = hex(b); return 'rgb(' + [0, 1, 2].map(function (i) { return Math.round((A[i] + (B[i] - A[i]) * t) * 255); }).join(',') + ')'; }
  function phaseAt(t, w0, w1, f0, f1, fi0, fi1, p0, p1, g0, g1) { // 依时间给出各道工序的进度
    var r = function (a, b) { return clamp((t - a) / (b - a), 0, 1); };
    var fp = r(fi0, fi1);
    return { wire: ease(r(w0, w1)), fill: ease(r(f0, f1)), fire: Math.sin(Math.PI * fp) * (fp < 1 ? 1 : 0), fireDone: clamp(fp * 1.4 - 0.2, 0, 1), polish: r(p0, p1), gild: r(g0, g1) };
  }

  // —— 关卡的金丝骨架（组装、章节卡、转场窗里都用） ——
  function levelEdges() {
    var E = [];
    S.world.parts.forEach(function (p) {
      (p.def.boxes || []).forEach(function (b) {
        var yb = Math.max(b[1], b[4] - 2.5) - 0.5, yt = b[4] + 0.5;
        if (p.def.thin) { yb = b[4] + 0.1; }
        if (p.glaze || p.rough) yb = b[4] + 0.12;
        var X = [b[0] - 0.5, b[3] + 0.5], Y = [yb, yt], Z = [b[2] - 0.5, b[5] + 0.5], pt = function (i, j, k) { return L.tPoint(p, p.val, [X[i], Y[j], Z[k]]); };
        if (pt(0, 1, 0)[1] < -3) return;
        var es = [[0, 0, 0, 1, 0, 0], [0, 1, 0, 1, 1, 0], [0, 0, 1, 1, 0, 1], [0, 1, 1, 1, 1, 1], [0, 0, 0, 0, 1, 0], [1, 0, 0, 1, 1, 0], [0, 0, 1, 0, 1, 1], [1, 0, 1, 1, 1, 1], [0, 0, 0, 0, 0, 1], [1, 0, 0, 1, 0, 1], [0, 1, 0, 0, 1, 1], [1, 1, 0, 1, 1, 1]];
        es.forEach(function (e) { var a = pt(e[0], e[1], e[2]), c2 = pt(e[3], e[4], e[5]); E.push([a, c2, Math.min(a[1], c2[1]) + (e[1] + e[4]) * 0.01]); });
      });
    });
    E.sort(function (a, b) { return a[2] - b[2]; });
    return E;
  }
  function drawEdges(c, E, prog, alpha, xf) { // prog 0..1：自下而上逐条勾出
    if (!E || alpha <= 0) return;
    c.save(); c.lineCap = 'round'; c.strokeStyle = 'rgba(240,200,110,' + alpha + ')'; c.lineWidth = 1.2;
    c.shadowColor = 'rgba(255,210,120,' + 0.6 * alpha + ')'; c.shadowBlur = 4;
    var n = E.length;
    for (var i = 0; i < n; i++) {
      var k = clamp(prog * 1.25 * n - i * 1.0, 0, n) / Math.max(1, n * 0.25); if (k <= 0) break; k = Math.min(1, k * 4);
      var a = proj(E[i][0]), b = proj(E[i][1]);
      if (xf) { a = [xf.x + (a[0] - W / 2) * xf.s, xf.y + (a[1] - H / 2) * xf.s]; b = [xf.x + (b[0] - W / 2) * xf.s, xf.y + (b[1] - H / 2) * xf.s]; }
      c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k); c.stroke();
    }
    c.restore();
  }
  function paper(c, col0, col1) {
    var g = c.createRadialGradient(W / 2, H * 0.45, 0, W / 2, H * 0.5, Math.max(W, H) * 0.8); g.addColorStop(0, col0); g.addColorStop(1, col1);
    c.fillStyle = g; c.fillRect(0, 0, W, H); if (grain) { c.fillStyle = c.createPattern(grain, 'repeat'); c.fillRect(0, 0, W, H); }
  }
  function snapshot() {
    var o = document.createElement('canvas'); o.width = glc.width; o.height = glc.height; var x = o.getContext('2d');
    [bgc, vzc, glc, fxc].forEach(function (cv) { x.drawImage(cv, 0, 0); }); return o;
  }

  // ── 一、开场：作坊案头，轻触铜胎，金丝掐出「成器」 ──
  function opLayout() {
    var land = W > H * 1.1, vh = land ? Math.min(H * 0.5, W * 0.3) : Math.min(H * 0.36, W * 0.62), base = H * (land ? 0.86 : 0.8);
    var mouth = base - vh * 0.985, size = Math.min(land ? H * 0.2 : W * 0.33, (mouth - 70) * 0.62);
    return { cx: W / 2, vh: vh, base: base, cy: base - vh / 2, mouth: mouth, ty: Math.max(48 + size / 2, mouth * 0.42), size: size };
  }
  // 夹层里的小世界：等距的金丝阶梯、蓝釉台面，阿蓝和师傅
  function drawInner(c, cx, cy, vh, t, op) {
    c.save(); vasePath(c, cx, cy, vh, VP0); c.clip();
    var g = c.createRadialGradient(cx, cy - vh * 0.05, 0, cx, cy, vh * 0.6); g.addColorStop(0, 'rgba(70,52,40,1)'); g.addColorStop(0.6, 'rgba(26,18,14,1)'); g.addColorStop(1, 'rgba(8,6,5,1)'); c.fillStyle = g; c.fillRect(cx - vh, cy - vh, vh * 2, vh * 2);
    g = c.createRadialGradient(cx, cy + vh * 0.1, 0, cx, cy + vh * 0.1, vh * 0.42); g.addColorStop(0, 'rgba(120,170,255,' + 0.28 * op + ')'); g.addColorStop(1, 'rgba(120,170,255,0)'); c.fillStyle = g; c.fillRect(cx - vh, cy - vh, vh * 2, vh * 2);
    var u = vh * 0.052, tile = function (x, y, z, top, col) { // 等距小砖：x 右下、z 左下、y 向上
      var sx = cx + (x - z) * u * 0.87, sy = cy + vh * 0.3 + (x + z) * u * 0.5 - y * u;
      c.beginPath(); c.moveTo(sx, sy - u * 0.5); c.lineTo(sx + u * 0.87, sy); c.lineTo(sx, sy + u * 0.5); c.lineTo(sx - u * 0.87, sy); c.closePath(); c.fillStyle = top; c.fill();
      c.strokeStyle = 'rgba(255,214,130,0.95)'; c.lineWidth = 1; c.stroke();
      c.beginPath(); c.moveTo(sx - u * 0.87, sy); c.lineTo(sx, sy + u * 0.5); c.lineTo(sx, sy + u * 1.3); c.lineTo(sx - u * 0.87, sy + u * 0.8); c.closePath(); c.fillStyle = col; c.fill();
      c.beginPath(); c.moveTo(sx + u * 0.87, sy); c.lineTo(sx, sy + u * 0.5); c.lineTo(sx, sy + u * 1.3); c.lineTo(sx + u * 0.87, sy + u * 0.8); c.closePath(); c.fillStyle = mixHex(col, '#000000', 0.35); c.fill();
      return [sx, sy];
    };
    var steps = [[2, 0, 2], [1, 0, 2], [0, 0, 2], [0, 1, 1], [0, 2, 0], [-1, 2, 0], [-2, 2, 0], [-2, 3, -1], [-2, 4, -2], [-1, 4, -2], [0, 5, -3], [0, 6, -4]], spots = [];
    steps.forEach(function (q, i) { var k = clamp(op * 1.6 - i * 0.05, 0, 1); if (k <= 0) return; c.globalAlpha = k; spots.push(tile(q[0], q[1], q[2], i % 3 === 1 ? '#3fb6a8' : '#2f5fb0', '#8a5a38')); });
    c.globalAlpha = 1;
    if (spots.length > 6) { // 两个小人
      window.CQActors.icon(c, 'master', 'idle', spots[2][0], spots[2][1], u * 1.24, 'diag');
      window.CQActors.icon(c, 'alan', 'idle', spots[6][0], spots[6][1], u * 1.36, 'diag');
      glowDotOn(c, spots[6][0] + u * 0.3, spots[6][1] - u * 0.45, u * 0.7, '#ffd39a', 0.55 + 0.08 * Math.sin(t * 3)); glowDotOn(c, spots[6][0] + u * 0.3, spots[6][1] + u * 0.1, u * 1.1, '#ffb070', 0.18); // 第十五版：阿蓝手里是一盏暖光提灯
    }
    for (var i = 0; i < 18; i++) { var a = hash(i) * 6.28 + t * 0.3, rr = vh * (0.08 + 0.18 * hash(i + 2)); glowDotOn(c, cx + Math.cos(a) * rr * 0.8, cy + Math.sin(a) * rr * 1.3, 3, '#ffd98a', 0.5 * op); }
    c.restore();
  }
  function drawBench(c, t, zoom, open, zc) {
    var Lo = opLayout(), cx = Lo.cx, vh = Lo.vh, base = Lo.base, cy = Lo.cy, mx = cx, my = Lo.mouth, g, i;
    var dr = 1 + 0.015 * Math.sin(t * 0.25), zx = zc ? zc[0] : mx, zy = zc ? zc[1] : my; // 镜头像呼吸一样极慢地漂
    c.save(); c.translate(zx, zy); c.scale(zoom * dr, zoom * dr); c.translate(-zx + Math.sin(t * 0.17) * 4, -zy);
    g = c.createLinearGradient(0, -H, 0, H * 2); g.addColorStop(0, '#0d0b0b'); g.addColorStop(0.55, '#1a1411'); g.addColorStop(1, '#2a1f17'); c.fillStyle = g; c.fillRect(-W, -H, W * 3, H * 3);
    var lf = 0.85 + 0.15 * Math.sin(t * 7.1) * Math.sin(t * 2.3); // 油灯
    g = c.createRadialGradient(cx - vh * 0.75, base - vh * 0.55, 0, cx - vh * 0.75, base - vh * 0.55, Math.max(W, H) * 0.7); g.addColorStop(0, 'rgba(255,176,96,' + 0.34 * lf + ')'); g.addColorStop(0.4, 'rgba(255,140,70,' + 0.1 * lf + ')'); g.addColorStop(1, 'rgba(255,140,70,0)'); c.fillStyle = g; c.fillRect(-W, -H, W * 3, H * 3);
    c.fillStyle = '#3a2a1e'; c.fillRect(-W, base + 4, W * 3, H * 3);
    g = c.createLinearGradient(0, base, 0, base + 60); g.addColorStop(0, 'rgba(255,190,120,0.18)'); g.addColorStop(1, 'rgba(255,190,120,0)'); c.fillStyle = g; c.fillRect(-W, base + 4, W * 3, 60);
    c.strokeStyle = 'rgba(0,0,0,0.25)'; c.lineWidth = 1; for (i = 0; i < 12; i++) { c.beginPath(); c.moveTo(-W, base + 14 + i * 16); c.lineTo(W * 2, base + 12 + i * 17); c.stroke(); }
    // 灯盏
    var lx = cx - vh * 0.78, ly = base; c.fillStyle = '#5a4030'; c.fillRect(lx - 12, ly - 8, 24, 8); c.fillStyle = '#7a5a3a'; c.beginPath(); c.ellipse(lx, ly - 10, 16, 5, 0, 0, 6.2832); c.fill();
    g = c.createRadialGradient(lx, ly - 22, 0, lx, ly - 22, 26); g.addColorStop(0, 'rgba(255,236,180,' + lf + ')'); g.addColorStop(0.3, 'rgba(255,170,80,' + 0.6 * lf + ')'); g.addColorStop(1, 'rgba(255,150,60,0)'); c.fillStyle = g; c.fillRect(lx - 30, ly - 50, 60, 50);
    // 散落的工具：镊子、铜丝卷、釉碟
    c.strokeStyle = '#c9a050'; c.lineWidth = 2; c.beginPath(); c.moveTo(cx + vh * 0.5, base + 18); c.lineTo(cx + vh * 0.95, base + 10); c.moveTo(cx + vh * 0.5, base + 20); c.lineTo(cx + vh * 0.95, base + 24); c.stroke();
    c.strokeStyle = '#b07445'; c.lineWidth = 1.5; for (i = 0; i < 5; i++) { c.beginPath(); c.ellipse(cx - vh * 0.42, base + 22, 14 - i, 5 - i * 0.6, 0, 0, 6.2832); c.stroke(); }
    [['#3fb6a8', 0.66], ['#e0786a', 0.8], ['#f0c24b', 0.94]].forEach(function (q, k) { var px = cx + vh * q[1] * (k % 2 ? 1 : 1) - vh * 0.05, py = base + 40 + k * 3; c.fillStyle = '#e8e0d0'; c.beginPath(); c.ellipse(px, py, 13, 5, 0, 0, 6.2832); c.fill(); c.fillStyle = q[0]; c.beginPath(); c.ellipse(px, py - 1, 9, 3, 0, 0, 6.2832); c.fill(); });
    // 空铜胎（第四版：一只可以亲手拉开的机关铜胎——外壳左右分开，露出夹层里的金丝阶梯和师徒二人）
    g = c.createRadialGradient(cx, base + 6, 0, cx, base + 6, vh * 0.5); g.addColorStop(0, 'rgba(0,0,0,0.55)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(cx - vh, base - 20, vh * 2, 60);
    var op = ease(clamp(open || 0, 0, 1)), off = op * vh * 0.36;
    if (op > 0.001) drawInner(c, cx, cy, vh, t, op);
    var shell = function (sg) {
      c.save(); c.beginPath(); if (sg < 0) c.rect(cx - vh, cy - vh, vh, vh * 2); else if (sg > 0) c.rect(cx, cy - vh, vh, vh * 2); else c.rect(cx - vh, cy - vh, vh * 2, vh * 2); c.clip();
      c.translate(sg * off, 0);
      vasePath(c, cx, cy, vh, VP0); // 开场案上的空铜胎：还没定形
      g = c.createLinearGradient(cx - vh * 0.3, 0, cx + vh * 0.3, 0); g.addColorStop(0, '#2a1a10'); g.addColorStop(0.3, '#8a5a38'); g.addColorStop(0.42, '#b07a4c'); g.addColorStop(0.6, '#5a3a24'); g.addColorStop(1, '#1a110b');
      c.fillStyle = g; c.fill(); c.strokeStyle = 'rgba(240,190,120,0.35)'; c.lineWidth = 1; c.stroke();
      c.save(); vasePath(c, cx, cy, vh, VP0); c.clip(); var rn = rnd(3);
      for (var j = 0; j < 16; j++) { var px2 = cx + (rn() - 0.5) * vh * 0.6, py2 = cy + (rn() - 0.3) * vh * 0.8, pr = vh * (0.03 + rn() * 0.06); g = c.createRadialGradient(px2, py2, 0, px2, py2, pr); g.addColorStop(0, 'rgba(95,165,150,0.3)'); g.addColorStop(1, 'rgba(95,165,150,0)'); c.fillStyle = g; c.fillRect(px2 - pr, py2 - pr, pr * 2, pr * 2); }
      // 机关缝：一道细金线，提示它是可以分开的
      c.strokeStyle = 'rgba(255,214,140,' + (0.22 + 0.25 * (sg ? 1 : 0.5 + 0.5 * Math.sin(t * 2.2))) + ')'; c.lineWidth = sg ? 2.2 : 1; c.beginPath(); c.moveTo(cx, cy - vh); c.lineTo(cx, cy + vh); c.stroke();
      if (sg) { g = c.createLinearGradient(cx - sg * 10, 0, cx, 0); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.45)'); c.fillStyle = g; c.fillRect(Math.min(cx, cx - sg * 10), cy - vh, 10, vh * 2); }
      c.restore();
      var mw = VP0[VP0.length - 1][1] * vh * 0.5; c.fillStyle = '#050403'; c.beginPath(); c.ellipse(mx, my, mw, mw * 0.32, 0, 0, 6.2832); c.fill();
      c.strokeStyle = 'rgba(230,180,120,0.55)'; c.lineWidth = 1.2; c.beginPath(); c.ellipse(mx, my, mw, mw * 0.32, 0, 0, 6.2832); c.stroke();
      c.restore();
    };
    if (op > 0.001) { shell(-1); shell(1); } else shell(0);
    // 灯下飘浮的尘
    for (i = 0; i < 26; i++) { var dx = (hash(i) * 1.6 - 0.3) * W, dy = fract(hash(i + 9) - t * 0.012 * (0.5 + hash(i + 3))) * H; c.fillStyle = 'rgba(255,220,170,' + (0.15 + 0.2 * Math.sin(t + i)) + ')'; c.fillRect(dx, dy, 1.5, 1.5); }
    c.restore();
  }
  function ring(c, x, y, r, t, col, label) { // 纪念碑谷式的引导环：一圈呼吸的光，告诉你“点这里”
    var k = fract(t * 0.7);
    c.save(); c.strokeStyle = col || 'rgba(255,240,210,'; c.lineWidth = 1.6;
    c.strokeStyle = (col || 'rgba(255,240,210,') + (0.9 * (1 - k)) + ')'; c.beginPath(); c.arc(x, y, r * (0.7 + 0.8 * k), 0, 6.2832); c.stroke();
    c.strokeStyle = (col || 'rgba(255,240,210,') + '0.9)'; c.lineWidth = 1.4; c.beginPath(); c.arc(x, y, r * 0.5, 0, 6.2832); c.stroke();
    c.fillStyle = (col || 'rgba(255,240,210,') + '0.9)'; c.beginPath(); c.arc(x, y, 2.2, 0, 6.2832); c.fill();
    if (label) { c.font = (UIK > 1.15 ? '700 ' : '600 ') + Math.round(12 * UIK) + 'px ' + FONT; c.textAlign = 'center'; c.fillStyle = (col || 'rgba(255,240,210,') + '0.8)'; c.fillText(label, x, y + r * 1.4 + 14 * UIK); }
    c.restore();
  }
  var UIK = 1; // 第十一版：画布里的提示字也乘这个系数
  var FONT = '"Songti SC","STSong","Noto Serif CJK SC","Source Han Serif SC","Noto Serif SC",serif';
  function spaced(c, text, x, y, size, sp, col, align) { // 宽字距的小字
    c.save(); c.font = '600 ' + size + 'px ' + FONT; c.fillStyle = col; c.textBaseline = 'middle';
    var w = 0, ws = text.split('').map(function (ch) { var m = c.measureText(ch).width; w += m + sp; return m; }); w -= sp;
    var x0 = align === 'left' ? x : x - w / 2; text.split('').forEach(function (ch, i) { c.fillText(ch, x0, y); x0 += ws[i] + sp; });
    c.restore();
  }
  // ═════════ 第十五版·开场：一件明代实物 → 擦去釉色见铜胎 → 镜头入器 → 起名 → 入局 ═════════
  // 每次进来随机一件「明」的实物（终局会成的那几件里挑），配几行字讲景泰蓝与明文化；
  // 手指在器身上来回擦，釉色退去、露出同一只器的铜胎；铜胎上掐出「成器」，镜头从器口进去，器里是师徒的小世界。
  var OPEN_MING = ['_lineup']; // 第十七版：开场是一整堂五供（纳尔逊—阿特金斯藏清代掐丝珐琅五供，按馆方标注高度同比例排开）——以终为始
  // 问题反馈 2：开篇点明时间、地点（紫禁城 · 内务府养心殿造办处——清宫造器的部门，珐琅作是其中一作）、人物（珐琅作的老匠人与徒弟；评委反馈：徒弟由玩家起名，开篇不写死名字）与差事
  var OPEN_TXT = ['雍正七年 · 冬', '紫禁城 · 内务府养心殿造办处', '珐琅作的老匠人，带着一个小徒弟。', '曲阜孔庙重修将成，内廷传旨：', '为文庙造一堂珐琅五供，', '一炉、二烛台、二花觚。', '其中一件，由你来成。'];
  function opPhotoSrc(id) { var Q = window.QIFORMS || {}; return (Q[id] || Q._lineup || {}).img; }
  function opPrep(o) { // 解码一整堂五供的抠图；第十七版·二：不再做铜胎版与擦拭遮罩——开篇不擦色，直接看器、入器
    var im = new Image(); o.img = im; o.ok = 0;
    im.onload = function () {
      var hh = Math.min(900, im.naturalHeight), ww = Math.round(im.naturalWidth * hh / im.naturalHeight), a = document.createElement('canvas'); a.width = ww; a.height = hh;
      a.getContext('2d').drawImage(im, 0, 0, ww, hh); o.src = a; o.mouth = [0.5, 0.2, 0.2];
      var LU = window.QIFORMS && QIFORMS._lineup; if (o.form === '_lineup' && LU && LU.slots) { var sl = LU.slots[2]; o.mouth = [sl[0], 1 - 0.62 * (1 - sl[1]), sl[2] * 0.55]; } // 从居中那只炉的口沿入器
      o.ok = 1;
    };
    im.src = opPhotoSrc(o.form);
  }
  function opLay() { // 实物与文字的位置（横屏左右分，竖屏上下分）；第十七版：一整堂五供是宽幅，横竖屏都上图下文
    var o = S.op, land = W > H * 1.05, ar = o && o.src ? o.src.width / o.src.height : 0.5;
    if (ar > 1.3) { var pw0 = Math.min(W * (land ? 0.8 : 0.94), H * (land ? 0.5 : 0.36) * ar), ph0 = pw0 / ar, top0 = land ? H * 0.06 : Math.max(H * 0.17, 60), base0 = top0 + ph0, rest = H - base0;
      return { land: false, wide: 1, ph: ph0, pw: pw0, x: W / 2 - pw0 / 2, y: top0, hintY: land ? H - 20 * UIK : H - 34 * UIK, cx: W / 2, base: base0, tx: W / 2, ty: base0 + rest * 0.2, size: Math.min(W * 0.26, rest * 0.34), fs: Math.round(clamp(Math.min(W * (land ? 0.042 : 0.048), rest / (land ? 19.5 : 14)), 13, 26)) }; }
    var ph = land ? H * 0.74 : Math.min(H * 0.46, W * 0.8 / ar), pw = ph * ar, cx = land ? W * 0.33 : W / 2, base = land ? H * 0.88 : H * 0.08 + ph;
    return { land: land, ph: ph, pw: pw, x: cx - pw / 2, y: base - ph, cx: cx, base: base, tx: land ? W * 0.66 : W / 2, ty: land ? H * 0.34 : base + (H - base) * 0.18, size: land ? Math.min(H * 0.2, W * 0.15) : Math.min(W * 0.26, (H - base) * 0.34) };
  }
  function openScene() {
    var prev = S.op && S.op.form, pick; do { pick = OPEN_MING[(Math.random() * OPEN_MING.length) | 0]; } while (pick === prev && OPEN_MING.length > 1);
    if (window.__openForm) pick = window.__openForm;
    S.mode = 'open'; S.op = { t: 0, ph: 'photo', pt: 0, form: pick, wipe: 0, dust: [], idle: 0 }; S.seq = [];
    opPrep(S.op);
    if (OPB_ON && !OPB.img && window.OPBG) { OPB.img = new Image(); OPB.img.onload = function () { OPB.ok = 1; OPB.key = ''; }; OPB.img.src = window.OPBG; } // 入器之后的底图先解码（仅 ?opbg=1）
    ['title', 'levels', 'finale', 'card'].forEach(function (id) { $(id).classList.remove('on'); });
    $('chapter').classList.remove('on'); $('who').classList.remove('on'); $('endline').classList.remove('on'); setHint(''); say(null);
    $('hud').classList.add('on'); document.body.classList.add('opening');
    AU.music(0);
  }
  function opForm() { return FORMS.filter(function (f) { return f.id === S.op.form; })[0] || FORMS[0]; }
  function opTap() {
    var o = S.op;
    if (o.ph === 'photo') { if (o.pt < 5.6) o.pt = 5.6; else opGo('enter'); }
  }
  function opGo(ph) { var o = S.op; o.ph = ph; o.pt = 0; o.idle = 0; if (ph === 'enter') { AU.titleForm(); AU.dive(); } }
  function needName() { return !save.name || save.done === 0 || save.done >= LEVELS.length; } // 新的一程（或从没起过名）才问
  function opNext() { var o = S.op; if (needName() && !o.named) { o.ph = 'name'; o.pt = 0; showNameCard(); } else { o.ph = 'dive'; o.pt = 0; AU.shell(1); } }
  function showNameCard() {
    var el = $('namecard'), inp = $('nmin'); inp.value = save.name || randName(); $('nmerr').textContent = '';
    el.style.top = Math.max(12, Math.min(H * 0.5 - el.offsetHeight * 0.35, H - el.offsetHeight - 12)) + 'px';
    el.classList.add('on');
    if (!(window.matchMedia && matchMedia('(pointer:coarse)').matches)) setTimeout(function () { try { inp.focus({ preventScroll: true }); inp.select(); } catch (e) { } }, 450); // 手机上不自动弹键盘
  }
  function confirmName() {
    var o = S.op, n = cleanName($('nmin').value); if (!n) n = randName();
    save.name = n; persist(); applyName(); $('namecard').classList.remove('on'); try { $('nmin').blur(); } catch (e) { } HWE('name', { name: n });
    AU.ui(); HAP('snap'); if (o && o.ph === 'name') { o.named = 1; o.ph = 'dive'; o.pt = 0; AU.shell(1); }
  }
  function opDown(x, y, id) { var o = S.op; if (o.ph === 'name') return; void x; void y; void id; opTap(); }
  function opMove() { }
  function opUp() { }
  function updOpen(dt) {
    var o = S.op; o.t += dt; o.pt += dt; o.idle += dt;
    if (o.ph !== o.lastPh) { o.lastPh = o.ph; HWE('open', { ph: o.ph }); }
    o.dust = o.dust.filter(function (p) { p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 30 * dt; return p.t < p.life; });
    if (o.ph === 'photo' && o.pt > 9.5 && o.ok) opGo('enter');          // 读完介绍，没点也自己往里走
    if (o.ph === 'enter' && o.pt > 3.1) { o.ph = 'tunnel'; o.pt = 0; AU.shell(1); }
    if (o.ph === 'tunnel' && o.pt > 2.0) opNext();
    if (o.ph === 'dive' && o.pt > 2.1) { document.body.classList.remove('opening'); if (save.done >= LEVELS.length) newJourney(); enterChapter(save.done >= LEVELS.length ? 0 : save.done, true); }
  }
  function opBG(c, t, L2, k) { // 18.4：五供放上与关卡同一套「展台」——靛青夜色、哑金台沿、顶光（原来是棕色木案和油灯，和后面各屏是两个世界）
    stageLight(c, L2.cx, L2.y + L2.ph * 0.45, Math.max(L2.pw * 0.7, L2.ph * 1.1), k);
    stageLedge(c, L2.base + 2, L2.cx, Math.max(L2.pw * 0.75, W * 0.42), k);
    var g = c.createRadialGradient(L2.cx, L2.base + 4, 0, L2.cx, L2.base + 4, L2.pw * 0.75); g.addColorStop(0, 'rgba(0,0,0,' + 0.5 * k + ')'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.save(); c.translate(L2.cx, L2.base + 4); c.scale(1, 0.18); c.translate(-L2.cx, -L2.base - 4); c.fillStyle = g; c.fillRect(L2.cx - L2.pw, L2.base - L2.pw, L2.pw * 2, L2.pw * 2); c.restore();
  }
  function opVessel(c, L2) { // 器：一整堂五供，保持珐琅本色（第十七版·二：不擦色、不变铜黄）
    var o = S.op; if (!o.ok) return;
    c.save(); c.globalAlpha = clamp(o.t / 1.2, 0, 1); c.drawImage(o.src, L2.x, L2.y, L2.pw, L2.ph); c.restore();
  }
  function opText(c, L2, a) { // 介绍：景泰蓝与「明文化」
    var o = S.op, F = opForm(), opt = o.ph === 'photo' ? o.pt : 99, fs = L2.fs || Math.round(clamp((L2.land ? H * 0.027 : W * 0.04), 13, 30)), lh = fs * 2.05, y0 = L2.land ? H * 0.5 - lh * 2.6 : L2.base + fs * (L2.wide ? 3.3 : 2.2);
    if (L2.wide && W < H) y0 = Math.max(y0, L2.base + (H - 60 * UIK - L2.base - (OPEN_TXT.length - 1) * lh * 0.86) / 2 - fs); // 竖屏：文字在图与底部提示之间居中
    OPEN_TXT.forEach(function (ln, i) {
      var k = clamp((opt - 0.6 - i * 0.68) / 0.8, 0, 1) * a; if (k <= 0) return;
      if (i === 0) spaced(c, ln, L2.tx, y0, Math.round(fs * 0.86), Math.round(fs * 0.35), 'rgba(232,196,106,' + k + ')');
      else spaced(c, ln, L2.tx, y0 + lh * 0.35 + i * lh * (L2.land ? 1 : 0.86), fs, Math.round(fs * 0.12), 'rgba(239,232,218,' + 0.92 * k + ')');
    });
    var kc = clamp((opt - 1.2) / 0.8, 0, 1) * a; if (kc > 0) {
      spaced(c, o.form === '_lineup' ? '图 · 清代掐丝珐琅五供 · ' + NA + '藏' : '此器 · ' + F.full + ' · ' + F.src, L2.tx, L2.wide ? L2.base + fs * 1.15 : y0 + lh * 0.35 + 5 * lh * (L2.land ? 1 : 0.86) + fs * 0.3, Math.round(fs * 0.68), 2, 'rgba(232,196,106,' + 0.7 * kc + ')');
    }
  }
  function drawOpen(c) {
    var o = S.op, L2 = opLay(), t = o.t;
    if (o.ph === 'name' || o.ph === 'dive') { // 器里：墨青烟云、金线器形（团队参考图）
      var z = o.ph === 'dive' ? Math.exp(Math.pow(clamp(o.pt / 2.0, 0, 1), 1.7) * 2.2) : 1;
      opInside(c, t, z, o.ph === 'name' ? o.pt : 9);
      if (o.ph === 'name') { spaced(c, '器里的路，要两个人走。', W / 2, Math.max(40, H * 0.5 - ($('namecard').offsetHeight || 260) * 0.35 - 34 * UIK), Math.round(15 * UIK), Math.round(5 * UIK), 'rgba(239,232,218,' + 0.85 * clamp(o.pt / 1.2, 0, 1) + ')'); }
      var fl = o.ph === 'name' ? 1 - clamp(o.pt / 0.9, 0, 1) : (o.named ? 0 : 1 - clamp(o.pt / 0.9, 0, 1)); // 从隧道尽头的光里淡出来
      if (fl > 0) { c.fillStyle = 'rgba(214,236,238,' + fl + ')'; c.fillRect(0, 0, W, H); }
      if (o.ph === 'dive') { var dk = clamp((o.pt - 1.3) / 0.8, 0, 1); c.fillStyle = 'rgba(11,15,31,' + dk + ')'; c.fillRect(0, 0, W, H); }
      return;
    }
    if (o.ph === 'tunnel') { opTunnel(c, o.pt); return; }
    var mx = L2.cx, my = L2.y, mw = (o.mouth ? o.mouth[2] : 0.2) * L2.pw * 0.5, en = o.ph === 'enter', pt = en ? o.pt : 0;
    if (o.ok && o.mouth) { mx = L2.x + o.mouth[0] * L2.pw; my = L2.y + o.mouth[1] * L2.ph; }
    // 第十七版·二 入器（参考团队镜头小样）：镜头推近居中的炉 → 炉盖化烟升起 → 炉口透光、口沿渐渐朝向镜头 → 一头扎进去
    var zb = Math.max(1.4, Math.min(W * 0.78, H * 0.62) / (mw * 3.6)), zk = ease(clamp(pt / 1.5, 0, 1)), zd = Math.pow(clamp((pt - 1.6) / 1.4, 0, 1), 2.2);
    var z2 = Math.pow(zb, zk) * Math.exp(zd * Math.log(Math.max(4, Math.max(W, H) / mw)));
    var fk = ease(clamp(pt / 1.4, 0, 1)), fx2 = W / 2 + (mx - W / 2) * (1 - fk), fy2 = H * 0.5 + (my - H * 0.5) * (1 - fk);
    var lift = ease(clamp((pt - 0.45) / 1.2, 0, 1)), glow = clamp((pt - 0.8) / 1.0, 0, 1), tilt = 0.3 + 0.55 * ease(clamp((pt - 1.0) / 1.6, 0, 1));
    c.save(); var zs = Math.pow(z2, 0.25); c.translate(W / 2, H / 2); c.scale(zs, zs); c.translate(-W / 2, -H / 2); stage(c, 0.12); c.restore(); // 天幕略随镜头推近（视差）
    stageSnow(c, t, 1 - clamp(pt / 1.2, 0, 1), 30);
    c.save();
    c.translate(fx2, fy2); c.scale(z2, z2); c.translate(-mx, -my);
    opBG(c, t, L2, 1);
    if (o.ok) {
      var lt = L2.y + (window.QIFORMS && QIFORMS._lineup && QIFORMS._lineup.slots ? QIFORMS._lineup.slots[2][1] : 0.2) * L2.ph - 4, lw = mw * 1.12, lb = my + mw * 0.06;
      c.save(); c.globalAlpha = clamp(o.t / 1.2, 0, 1);
      if (lift > 0) { c.beginPath(); c.rect(-W * 4, -H * 4, W * 9, H * 9); c.rect(mx + lw, lt, -2 * lw, lb - lt); c.clip('evenodd'); }
      c.drawImage(o.src, L2.x, L2.y, L2.pw, L2.ph); c.restore();
      if (lift > 0) {
        var ew = mw * 0.8, eh = ew * tilt; // 炉口：深处透出冷白的光
        c.save(); c.beginPath(); c.ellipse(mx, my, ew, eh, 0, 0, 6.2832); c.fillStyle = '#071a22'; c.fill(); c.clip();
        var gg = c.createRadialGradient(mx, my + eh * 0.15, 0, mx, my + eh * 0.15, ew); gg.addColorStop(0, 'rgba(236,250,252,' + glow + ')'); gg.addColorStop(0.45, 'rgba(120,200,210,' + 0.7 * glow + ')'); gg.addColorStop(1, 'rgba(20,70,90,' + 0.4 * glow + ')'); c.fillStyle = gg; c.fillRect(mx - ew, my - eh, ew * 2, eh * 2);
        c.restore();
        c.save(); c.strokeStyle = '#d8b46a'; c.lineWidth = Math.max(0.8, mw * 0.035); c.beginPath(); c.ellipse(mx, my, ew, eh, 0, 0, 6.2832); c.stroke(); c.restore();
        var la = 1 - clamp((pt - 0.9) / 0.8, 0, 1); // 炉盖：上升、化烟
        if (la > 0) { c.save(); c.globalAlpha = la; c.translate(0, -(lb - lt) * 0.9 * lift); c.beginPath(); c.rect(mx - lw, lt, 2 * lw, lb - lt); c.clip(); c.drawImage(o.src, L2.x, L2.y, L2.pw, L2.ph); c.restore(); }
        for (var si = 0; si < 9; si++) { var sk = clamp((pt - 0.6 - si * 0.07) / 1.4, 0, 1); if (sk <= 0 || sk >= 1) continue; var sx = mx + (hash(si + 3) - 0.5) * lw * 1.6 + Math.sin(pt * 2 + si) * mw * 0.1, sy = lt + (lb - lt) * 0.5 - sk * (lb - lt) * 1.6, sr = mw * (0.35 + 0.5 * sk);
          var sg = c.createRadialGradient(sx, sy, 0, sx, sy, sr); sg.addColorStop(0, 'rgba(214,236,238,' + 0.22 * Math.sin(Math.PI * sk) + ')'); sg.addColorStop(1, 'rgba(214,236,238,0)'); c.fillStyle = sg; c.fillRect(sx - sr, sy - sr, sr * 2, sr * 2); }
      }
    }
    c.restore();
    if (en) { var wk = clamp((pt - 2.55) / 0.5, 0, 1); if (wk > 0) { c.fillStyle = 'rgba(214,236,238,' + wk + ')'; c.fillRect(0, 0, W, H); } }
    var fadeIn = clamp(t / 1.2, 0, 1); if (fadeIn < 1) { c.fillStyle = 'rgba(11,15,31,' + (1 - fadeIn) + ')'; c.fillRect(0, 0, W, H); }
    var ta = o.ph === 'photo' ? 1 : 1 - clamp(o.pt / 0.5, 0, 1);
    if (ta > 0) opText(c, L2, ta);
    if (o.ph === 'photo' && o.pt > 5.4) { var pa = clamp((o.pt - 5.4) / 0.8, 0, 1) * (0.55 + 0.3 * Math.sin(t * 2.2)); spaced(c, '轻点，入器', W / 2, L2.hintY ? L2.hintY : H - 34 * UIK, Math.round(13 * UIK), Math.round(6 * UIK), 'rgba(255,232,190,' + pa + ')'); }
  }
  // 第十七版·二：入器——炉口里一圈圈掐丝珐琅的内壁迎面而来，尽头一点光（参考团队的镜头小样，色彩保持珐琅的青蓝，不变黄）
  function opTunnel(c, pt) {
    var cx = W / 2, cy = H / 2, R = Math.hypot(W, H) * 0.62, N = 13, sp = 2.6, sh = pt * sp;
    c.fillStyle = '#0f1428'; c.fillRect(0, 0, W, H); // 18.4：底色与展台同一靛青；釉色压到关卡砖面的饱和度
    var g0 = c.createRadialGradient(cx, cy, 0, cx, cy, R); g0.addColorStop(0, 'rgba(70,96,140,0.5)'); g0.addColorStop(1, 'rgba(15,20,40,0)'); c.fillStyle = g0; c.fillRect(0, 0, W, H);
    var EN = ['#2f5b7e', '#357d79', '#33497e', '#3b7088'], DOT = ['#d9a99f', '#d9b95e', '#c0684f', '#efe6d4'];
    for (var i = N - 1; i >= 0; i--) {
      var zz = ((i - sh) % N + N) % N + 0.55, r1 = R / zz * 1.15, r0 = r1 * 0.8, fog = clamp((zz - 1) / (N - 1), 0, 1), rot = (Math.floor(i + sh) * 0.7) % 6.28 + pt * 0.25;
      if (r1 < 2) continue;
      c.save(); c.globalAlpha = (1 - fog * 0.85) * clamp((N - zz) / 1.5, 0, 1);
      c.beginPath(); c.arc(cx, cy, r1, 0, 6.2832); c.arc(cx, cy, r0, 6.2832, 0, true); c.fillStyle = EN[(Math.floor(i + sh) % 4 + 4) % 4]; c.fill();
      c.fillStyle = 'rgba(10,12,26,0.35)'; c.beginPath(); c.arc(cx, cy, r0 + (r1 - r0) * 0.25, 0, 6.2832); c.arc(cx, cy, r0, 6.2832, 0, true); c.fill();
      c.strokeStyle = '#d0ad62'; c.lineWidth = Math.max(0.6, 5 / zz); c.beginPath(); c.arc(cx, cy, r1, 0, 6.2832); c.stroke();
      c.lineWidth = Math.max(0.4, 2.4 / zz); c.beginPath(); c.arc(cx, cy, r0, 0, 6.2832); c.stroke();
      var nd = 16, rm = (r0 + r1) / 2, ds = (r1 - r0) * 0.16;
      for (var k = 0; k < nd; k++) { var a = rot + k / nd * 6.2832, px = cx + Math.cos(a) * rm, py = cy + Math.sin(a) * rm; c.fillStyle = DOT[k % 4]; c.beginPath(); c.arc(px, py, ds, 0, 6.2832); c.fill(); c.strokeStyle = '#d8b46a'; c.lineWidth = Math.max(0.3, 1.4 / zz); c.beginPath(); c.arc(px, py, ds * 1.7, a + 1.2, a + 4.4); c.stroke(); }
      c.restore();
    }
    var lr = R * (0.05 + 0.5 * Math.pow(clamp(pt / 2.0, 0, 1), 2.4)), g = c.createRadialGradient(cx, cy, 0, cx, cy, lr);
    g.addColorStop(0, 'rgba(245,252,252,1)'); g.addColorStop(0.4, 'rgba(190,232,236,0.75)'); g.addColorStop(1, 'rgba(120,200,210,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    var a0 = 1 - clamp(pt / 0.45, 0, 1), a1 = clamp((pt - 1.55) / 0.45, 0, 1), aa = Math.max(a0, a1);
    if (aa > 0) { c.fillStyle = 'rgba(214,236,238,' + aa + ')'; c.fillRect(0, 0, W, H); }
  }
  // 器里的底：团队参考图（js/opbg.js）。横屏两侧用同图的模糊放大补满；金屑缓缓上浮
  // 18.4：「器里」改用与关卡、目录同一套画法——展台夜色上一只大器的哑金双线轮廓（我们就在它里面），器口洒下一束光、底雾缓缓流动。
  //   原来的团队参考图（js/opbg.js，水彩烟云+景深虚化）与前后各屏画法不一，默认不再使用；地址栏加 ?opbg=1 可切回。
  var OPB = { img: null, ok: 0, key: '', cv: null }, OPB_ON = /[?&]opbg=1/.test(location.search);
  function opInside(c, t, z, pt) {
    if (OPB_ON) return opInsideImg(c, t, z, pt);
    var fx = W / 2, fy = H * 0.42, br = 1.0 + 0.02 * Math.sin(t * 0.25), k = clamp(pt / 0.8, 0, 1);
    c.save(); c.translate(fx, fy); c.scale(z * br, z * br); c.translate(-fx, -fy);
    stage(c, 0.1);
    var vh = Math.min(Math.max(H * 1.05, W * 1.48), W * 1.63), vcx = W / 2, vcy = H * 0.56, mn = Math.min(W, H); // 器腹两壁贴着屏幕两侧：我们就在器里
    var beam = c.createLinearGradient(0, 0, 0, H * 0.85); beam.addColorStop(0, 'rgba(255,238,206,' + 0.15 * k + ')'); beam.addColorStop(1, 'rgba(255,238,206,0)');
    c.fillStyle = beam; c.beginPath(); c.moveTo(vcx - mn * 0.12, 0); c.lineTo(vcx + mn * 0.12, 0); c.lineTo(vcx + mn * 0.5, H * 0.85); c.lineTo(vcx - mn * 0.5, H * 0.85); c.closePath(); c.fill();
    c.lineWidth = 1.3; c.strokeStyle = 'rgba(217,180,90,' + 0.42 * k + ')'; vasePath(c, vcx, vcy, vh, VP0); c.stroke();
    c.lineWidth = 0.8; c.strokeStyle = 'rgba(217,180,90,' + 0.18 * k + ')'; vasePath(c, vcx, vcy, vh * 0.955, VP0); c.stroke();
    for (var b = 0; b < 3; b++) { var yy = H * (0.66 + b * 0.11) + Math.sin(t * 0.3 + b * 2) * 6, fg = c.createLinearGradient(0, yy - 40, 0, yy + 40); fg.addColorStop(0, 'rgba(120,132,180,0)'); fg.addColorStop(0.5, 'rgba(120,132,180,' + 0.07 * k + ')'); fg.addColorStop(1, 'rgba(120,132,180,0)'); c.fillStyle = fg; c.fillRect(-W, yy - 40, W * 3, 80); }
    c.restore();
    for (var i = 0; i < 36; i++) { // 金屑（与器口的光同色，缓缓上浮）
      var px = hash(i * 3.1) * W, py = H - fract(hash(i + 7.7) + t * 0.012 * (0.6 + hash(i + 2))) * H * 1.1, tw = 0.35 + 0.65 * Math.max(0, Math.sin(t * (0.8 + hash(i)) + i));
      c.fillStyle = 'rgba(236,206,140,' + (0.2 + 0.45 * tw) * clamp(pt / 1.2, 0, 1) + ')'; var rs = 0.8 + 1.4 * hash(i + 5); c.fillRect(px, py, rs, rs);
    }
  }
  function opInsideImg(c, t, z, pt) {
    if (!OPB.img && window.OPBG) { OPB.img = new Image(); OPB.img.onload = function () { OPB.ok = 1; OPB.key = ''; }; OPB.img.src = window.OPBG; }
    c.fillStyle = '#0b1c22'; c.fillRect(0, 0, W, H);
    if (OPB.ok && OPB.key !== W + 'x' + H) {
      OPB.key = W + 'x' + H; var cv = OPB.cv || document.createElement('canvas'); OPB.cv = cv; cv.width = Math.round(W * 1.12); cv.height = Math.round(H * 1.12);
      var x = cv.getContext('2d'), im = OPB.img, iw = im.naturalWidth, ih = im.naturalHeight, CW = cv.width, CH = cv.height, sc = Math.max(CW / iw, CH / ih);
      var tiny = document.createElement('canvas'); tiny.width = 18; tiny.height = 32; tiny.getContext('2d').drawImage(im, 0, 0, 18, 32);
      x.imageSmoothingEnabled = true; x.drawImage(tiny, (CW - iw * sc) / 2, (CH - ih * sc) / 2, iw * sc, ih * sc);
      var sh = Math.min(CH / ih, CW / iw * 3), dw = iw * sh, dh = ih * sh;
      if (dw < CW * 0.98) { // 横屏：主图居中，两侧羽化
        var tmp = document.createElement('canvas'); tmp.width = Math.round(dw); tmp.height = Math.round(dh); var tx = tmp.getContext('2d'); tx.drawImage(im, 0, 0, dw, dh);
        tx.globalCompositeOperation = 'destination-in'; var gm = tx.createLinearGradient(0, 0, dw, 0); gm.addColorStop(0, 'rgba(0,0,0,0)'); gm.addColorStop(0.16, '#000'); gm.addColorStop(0.84, '#000'); gm.addColorStop(1, 'rgba(0,0,0,0)'); tx.fillStyle = gm; tx.fillRect(0, 0, dw, dh);
        x.drawImage(tmp, (CW - dw) / 2, (CH - dh) / 2);
      } else { sc = Math.max(CW / iw, CH / ih); x.drawImage(im, (CW - iw * sc) / 2, (CH - ih * sc) * 0.35, iw * sc, ih * sc); }
    }
    var fx = W / 2, fy = H * 0.36, br = 1.0 + 0.025 * Math.sin(t * 0.25);
    c.save(); c.translate(fx, fy); c.scale(z * br, z * br); c.translate(-fx + Math.sin(t * 0.13) * W * 0.008, -fy);
    if (OPB.ok && OPB.cv) { c.globalAlpha = clamp(pt / 0.6, 0, 1); c.drawImage(OPB.cv, -W * 0.06, -H * 0.06); c.globalAlpha = 1; }
    c.restore();
    for (var i = 0; i < 36; i++) { // 金屑
      var px = hash(i * 3.1) * W, py = H - fract(hash(i + 7.7) + t * 0.012 * (0.6 + hash(i + 2))) * H * 1.1, tw = 0.35 + 0.65 * Math.max(0, Math.sin(t * (0.8 + hash(i)) + i));
      c.fillStyle = 'rgba(236,200,120,' + (0.25 + 0.55 * tw) * clamp(pt / 1.2, 0, 1) + ')'; var rs = 0.8 + 1.6 * hash(i + 5); c.fillRect(px, py, rs, rs);
    }
  }

  function glowDotOn(c, x, y, r, col, a) { var g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, rgba(col, a)); g.addColorStop(1, rgba(col, 0)); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }

  // ── 二、章节卡：沙漏形的两块釉色，中间是景泰蓝字的章名 ──
  function enterChapter(i, withCard) {
    loadLevel(i); S.edges = levelEdges(); S.ga = 0; S.cam.intro = 0;
    $('chapter').classList.add('on'); $('hud').classList.add('on'); $('who').classList.remove('on');
    if (withCard) { S.mode = 'card'; S.card = { t: 0, out: -1 }; AU.card(i); } else beginAssembly();
  }
  function beginAssembly() { qgStart(S.idx); S.mode = 'intro'; S.introT = 0; S.seq = []; $('who').classList.toggle('on', S.duo === 'ctrl' && !S.def.rite); AU.assemble(); }
  function cardTap() { var cd = S.card; if (cd.out < 0) cd.out = 0; }
  function updCard(dt) { var cd = S.card; cd.t += dt; if (cd.out < 0 && cd.t > 3.6) cd.out = 0; if (cd.out >= 0) { cd.out += dt; if (cd.out > 0.8) beginAssembly(); } }
  function drawCard(c) {
    var cd = S.card, d = S.def, cc = CARDC[S.idx], inn = ease(clamp(cd.t / 0.5, 0, 1)), out = cd.out < 0 ? 0 : ease(clamp(cd.out / 0.75, 0, 1));
    drawEdges(c, S.edges, clamp(cd.t / 1.6, 0, 1), 0.85, null);
    var off = (1 - inn) * H * 0.6 + out * H * 0.7;
    c.save(); c.globalAlpha = 0.95;
    c.fillStyle = cc[0]; c.beginPath(); c.moveTo(-10, -off); c.lineTo(W + 10, -off); c.lineTo(W / 2, H * 0.53 - off); c.closePath(); c.fill();
    c.fillStyle = cc[1]; c.beginPath(); c.moveTo(-10, H + off); c.lineTo(W + 10, H + off); c.lineTo(W / 2, H * 0.47 + off); c.closePath(); c.fill();
    if (grain) { c.globalAlpha = 0.6; c.fillStyle = c.createPattern(grain, 'repeat'); c.beginPath(); c.moveTo(-10, -off); c.lineTo(W + 10, -off); c.lineTo(W / 2, H * 0.53 - off); c.closePath(); c.moveTo(-10, H + off); c.lineTo(W + 10, H + off); c.lineTo(W / 2, H * 0.47 + off); c.closePath(); c.fill(); }
    c.restore();
    var ta = (1 - out) * clamp((cd.t - 0.3) / 0.4, 0, 1);
    if (ta > 0) drawTitleSlip(c, d, cd.t, ta, out);
  }
  // 题签：章序、工艺名、印、诗句收成一个居中的整体（第八版：原来章序悬在顶上，与字不成比例）
  function drawTitleSlip(c, d, t, ta, out) {
    var size = Math.round(Math.min(W * 0.24, H * 0.135, 150)), n = d.name.length, tot = n * size + (n - 1) * size * 0.04;
    var cy = H * 0.5 + out * 30, lab = Math.max(13, Math.min(20, Math.round(size * 0.17))), pw = Math.round(size * 1.42);
    var top = cy - tot / 2 - lab * 2.6, bot = cy + tot / 2 + size * 0.22, x0 = W / 2 - pw / 2, grow = ease(clamp((t - 0.3) / 0.6, 0, 1));
    c.save(); c.globalAlpha = ta;
    // 底：半透的墨色签条，金线双框，四角内收
    var hh = (bot - top) * (0.55 + 0.45 * grow), my = (top + bot) / 2, t0 = my - hh / 2, b0 = my + hh / 2, k = Math.max(5, size * 0.07);
    var slip = function (inset) { var l = x0 + inset, r = x0 + pw - inset, tt = t0 + inset, bb = b0 - inset, kk = Math.max(2, k - inset * 0.6); c.beginPath(); c.moveTo(l + kk, tt); c.lineTo(r - kk, tt); c.lineTo(r, tt + kk); c.lineTo(r, bb - kk); c.lineTo(r - kk, bb); c.lineTo(l + kk, bb); c.lineTo(l, bb - kk); c.lineTo(l, tt + kk); c.closePath(); };
    c.save(); c.shadowColor = 'rgba(0,0,0,0.35)'; c.shadowBlur = size * 0.25; c.shadowOffsetY = size * 0.06; slip(0); c.fillStyle = 'rgba(16,13,22,0.8)'; c.fill(); c.restore();
    slip(0); c.strokeStyle = 'rgba(232,196,106,0.9)'; c.lineWidth = 1.6; c.stroke();
    slip(Math.max(4, size * 0.055)); c.strokeStyle = 'rgba(232,196,106,0.45)'; c.lineWidth = 0.8; c.stroke();
    // 章序：签头，字号跟着题字走
    var ly = top + lab * 1.3, la = clamp((t - 0.45) / 0.4, 0, 1);
    if (grow > 0.9) {
      spaced(c, chLabel(d), W / 2, ly, lab, Math.round(lab * 0.55), 'rgba(246,226,170,' + 0.95 * la + ')');
      var lw = pw * 0.26 * la; c.strokeStyle = 'rgba(232,196,106,' + 0.6 * la + ')'; c.lineWidth = 0.8; c.beginPath(); c.moveTo(W / 2 - lw, ly + lab * 0.95); c.lineTo(W / 2 + lw, ly + lab * 0.95); c.stroke();
      c.fillStyle = 'rgba(232,196,106,' + 0.8 * la + ')'; c.beginPath(); var dy = ly + lab * 0.95, dd = 2.6; c.moveTo(W / 2, dy - dd); c.lineTo(W / 2 + dd, dy); c.lineTo(W / 2, dy + dd); c.lineTo(W / 2 - dd, dy); c.closePath(); c.fill();
    }
    c.restore();
    var ph = phaseAt(t, 0.35, 1.35, 1.1, 1.8, 1.6, 2.2, 2.1, 2.7, 2.4, 3.0); ph.alpha = ta;
    clText(c, d.name, W / 2, cy + lab * 0.35, size, ph, true, ['#3fb6a8', '#2f5fb0', '#e0786a', '#f0c24b', '#f6f0e2']);
    // 朱印：压在签条右下角
    var sa = ta * clamp((t - 2.2) / 0.35, 0, 1);
    if (sa > 0) {
      // 18.1：朱印不再是章序数字，统一为「器以藏礼」四字印——右行「器以」、左行「藏礼」，自上而下、自右而左读
      var ss = Math.round(size * 0.44), sx = x0 + pw - ss * 0.42, sy = b0 - ss * 0.32, pop = 1 + 0.25 * (1 - clamp((t - 2.2) / 0.25, 0, 1)), rr = ss * 0.12, hs = ss / 2;
      c.save(); c.globalAlpha = sa; c.translate(sx, sy); c.rotate(-0.06); c.scale(pop, pop);
      var rrect = function (h, r) { c.beginPath(); c.moveTo(-h + r, -h); c.lineTo(h - r, -h); c.quadraticCurveTo(h, -h, h, -h + r); c.lineTo(h, h - r); c.quadraticCurveTo(h, h, h - r, h); c.lineTo(-h + r, h); c.quadraticCurveTo(-h, h, -h, h - r); c.lineTo(-h, -h + r); c.quadraticCurveTo(-h, -h, -h + r, -h); c.closePath(); };
      c.fillStyle = '#b8322a'; rrect(hs, rr); c.fill();
      c.strokeStyle = 'rgba(255,214,196,0.8)'; c.lineWidth = Math.max(1.2, ss * 0.035); rrect(hs - ss * 0.07, rr * 0.6); c.stroke();
      c.fillStyle = '#fff2e4'; c.font = '700 ' + Math.round(ss * 0.33) + 'px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle';
      var q = ss * 0.2; [['器', q, -q], ['以', q, q], ['藏', -q, -q], ['礼', -q, q]].forEach(function (g) { c.fillText(g[0], g[1], g[2] + ss * 0.015); });
      c.restore();
    }
    var pa = ta * clamp((t - 1.4) / 0.6, 0, 1), ps = Math.max(13, Math.min(17, Math.round(size * 0.15)));
    if (pa > 0) spaced(c, d.poem, W / 2, Math.min(H - 40, b0 + ps * 2.6), ps, Math.max(4, Math.round(ps * 0.45)), 'rgba(255,246,228,' + 0.95 * pa + ')');
  }
  function drawAssembly(c) { var k = S.introT; drawEdges(c, S.edges, 1, 0.85 * (1 - clamp((k - 0.35) / 0.6, 0, 1)), null); }

  // ── 三、仪式：光升起，金丝在天上勾出这一章的纹样，凝成一粒光，落进背景里的瓶影 ──
  function emblem(k) { // 每章一枚纹样（单位坐标 -1..1 的折线组）
    var P = [], i, a, arc = function (cx, cy, r, a0, a1, n) { var o = []; for (var j = 0; j <= n; j++) { var t = a0 + (a1 - a0) * j / n; o.push([cx + Math.cos(t) * r, cy + Math.sin(t) * r]); } return o; };
    if (k === 0) { var hx = []; for (i = 0; i <= 6; i++) hx.push([Math.cos(i * 1.0472 + 0.5236) * 0.9, Math.sin(i * 1.0472 + 0.5236) * 0.9]); P.push(hx); P.push([[0, 0], [0, -0.9]], [[0, 0], [0.78, 0.45]], [[0, 0], [-0.78, 0.45]]); P.push(arc(0, 0, 0.35, 0, 6.2832, 24)); }
    else if (k === 1 || k === 7) { var L1 = [], R1 = [], EP = FORM ? FORM.vp : VP, ef = fitOf(EP), eT = EP[EP.length - 1][1] * 1.5 * ef, eB = EP[0][1] * 1.5 * ef; EP.forEach(function (q) { L1.push([-q[1] * 1.5 * ef, (1 - q[0] * 2) * ef]); R1.push([q[1] * 1.5 * ef, (1 - q[0] * 2) * ef]); }); P.push(L1, R1, [[-eT, -ef], [eT, -ef]], [[-eB, ef], [eB, ef]]); if (k === 7) { P.push([[-0.8, 0.1], [0.8, 0.1]], [[-0.7, -0.45], [0.7, -0.45]], arc(0, -0.17, 0.2, 0, 6.2832, 20)); } }
    else if (k === 2) { var s1 = []; for (a = 0; a < 9.4; a += 0.3) s1.push([-0.45 + Math.cos(a) * a * 0.055, Math.sin(a) * a * 0.055]); var s2 = s1.map(function (q) { return [-q[0], -q[1]]; }); P.push(s1, s2, [[-0.45 + 0.5, 0], [0.45 - 0.5, 0]], arc(0, 0, 0.95, 0, 6.2832, 32)); }
    else if (k === 3) { for (i = 0; i < 6; i++) { var a0 = i * 1.0472; P.push(arc(Math.cos(a0) * 0.45, Math.sin(a0) * 0.45, 0.45, a0 + 2.2, a0 + 4.1, 12)); } P.push(arc(0, 0, 0.22, 0, 6.2832, 18), arc(0, 0, 0.92, 0, 6.2832, 36)); }
    else if (k === 4) { [[0, 0.9, 1], [-0.45, 0.55, 0.6], [0.45, 0.55, 0.6]].forEach(function (f) { var o = []; for (var j = 0; j <= 24; j++) { var t = j / 24 * 6.2832, r = f[2] * 0.42; o.push([f[0] + Math.sin(t) * r * (0.5 + 0.5 * Math.cos(t * 0.5)), 0.85 - (1 - Math.cos(t)) * f[1] * 0.5 - 0.2]); } P.push(o); }); P.push([[-0.8, 0.85], [0.8, 0.85]]); }
    else if (k === 5) { P.push(arc(0, 0, 0.5, 0, 6.2832, 30), arc(0, 0, 0.25, 0, 6.2832, 20)); for (i = 0; i < 12; i++) { a = i * 0.5236; P.push([[Math.cos(a) * 0.6, Math.sin(a) * 0.6], [Math.cos(a) * (i % 2 ? 0.8 : 0.98), Math.sin(a) * (i % 2 ? 0.8 : 0.98)]]); } }
    else if (k === 8) { // 第十六版·陈设：供案上的五供——中间香鼎，两侧花觚、烛台各成一对
      P.push([[-0.95, 0.55], [0.95, 0.55]]);
      P.push(arc(0, 0.12, 0.22, 3.4, 6.03, 12), [[-0.16, 0.3], [-0.2, 0.52]], [[0.16, 0.3], [0.2, 0.52]], [[0, 0.3], [0, 0.52]], [[-0.24, 0.05], [-0.3, -0.05]], [[0.24, 0.05], [0.3, -0.05]], arc(0, -0.12, 0.08, 0, 6.2832, 10));
      [-1, 1].forEach(function (sd) { var x = sd * 0.48; P.push([[x - 0.12, -0.55], [x - 0.04, -0.2], [x - 0.07, 0.25], [x - 0.04, 0.52], [x + 0.04, 0.52], [x + 0.07, 0.25], [x + 0.04, -0.2], [x + 0.12, -0.55]]); var x2 = sd * 0.8; P.push([[x2 - 0.1, 0.52], [x2 + 0.1, 0.52]], [[x2, 0.52], [x2, -0.1]], [[x2 - 0.08, -0.1], [x2 + 0.08, -0.1]], [[x2, -0.1], [x2, -0.35]]); });
    }
    else if (k === 9) { // 第十六版·释奠：天圆地方，一缕香烟从中升起
      P.push(arc(0, 0, 0.92, 0, 6.2832, 40), [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5], [-0.5, -0.5]]);
      var sm = []; for (i = 0; i <= 26; i++) { var u = i / 26; sm.push([Math.sin(u * 7) * 0.12 * u, 0.42 - u * 1.2]); } P.push(sm);
      P.push(arc(0, 0.42, 0.06, 0, 6.2832, 10));
    }
    else if (k === 6) { P.push([[0, -0.95], [0.95, 0], [0, 0.95], [-0.95, 0], [0, -0.95]], [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5], [-0.5, -0.5]], [[0, -0.95], [0, 0.95]], [[-0.95, 0], [0.95, 0]], arc(0, 0, 0.2, 0, 6.2832, 16)); }
    return P;
  }
  function startCeremony() {
    if (S.idx === 1 && !FORM) lockForm(window.__forceForm ? formIdx(window.__forceForm) : qiPick(save.qi)); // 制胎一成，器形就定下了（__forceForm 只给宣传片录制用）
    var gn = S.world.nodes.filter(function (n) { return n.goal; })[0], dp = gn ? proj([gn.stand[0], gn.stand[1] + 0.9, gn.stand[2]]) : [W / 2, H / 2];
    S.cer = { t: 0, door: dp, E: [clamp(dp[0], W * 0.3, W * 0.7), Math.max(H * 0.2, 110)], shape: emblem(EMB[S.idx]), landed: false };
    S.tokenTaken = true; AU.emblem(EMB[S.idx]);
  }
  function updCeremony(dt) {
    var c = S.cer; if (!c) return; c.t += dt;
    if (!c.landed && c.t > 4.0) { c.landed = true; S.belt = chapterBelt(S.idx + 1); S.vase.anim = { from: S.vase.st, to: S.idx + 1, t: 0 }; vzPulse(1); AU.vase(); HWE('landed', { i: S.idx }); }
    if (c.t > 4.2 && !c.text) { c.text = 1; $('endvase').textContent = S.def.vase; $('endtext').textContent = S.idx === 1 && FORM ? '是一只' + FORM.name + '的骨。' : S.def.end; $('endwhy').textContent = S.idx === 1 && FORM ? qiWhy() : ''; $('endline').classList.add('on'); save.done = Math.max(save.done, S.idx + 1); persist(); }
    if (c.t > 5.2 && !S.canContinue) { S.canContinue = true; $('endgo').classList.add('on'); }
  }
  function drawCeremony(c) {
    var cr = S.cer; if (!cr) return; var t = cr.t, E = cr.E, R0 = Math.min(W, H) * 0.12, cols = [S.pal.en, S.pal.en2, '#f0c24b', S.pal.mist];
    var env = clamp(t / 0.8, 0, 1) * clamp((3.6 - t) / 0.8, 0, 1);
    if (env > 0) { // 天色随纹样流转（参考《纪念碑谷3》通关时的整屏变色）
      var cu = fract(t * 0.32) * cols.length, c0 = cols[Math.floor(cu) % cols.length], c1 = cols[(Math.floor(cu) + 1) % cols.length], m = mixHex(c0, c1, cu % 1);
      var g = c.createRadialGradient(E[0], E[1], 0, E[0], E[1], Math.max(W, H)); g.addColorStop(0, m.replace('rgb', 'rgba').replace(')', ',' + 0.32 * env + ')')); g.addColorStop(1, m.replace('rgb', 'rgba').replace(')', ',' + 0.12 * env + ')'));
      c.fillStyle = g; c.fillRect(0, 0, W, H);
    }
    var sc2 = clamp((t - 3.9) / 0.8, 0, 1); if (sc2 > 0) { var sg = c.createLinearGradient(0, H * 0.62, 0, H); sg.addColorStop(0, 'rgba(8,8,14,0)'); sg.addColorStop(1, 'rgba(8,8,14,' + (S.pal.dark ? 0.55 : 0.22) * sc2 + ')'); c.fillStyle = sg; c.fillRect(0, H * 0.62, W, H * 0.38); }
    var bk = clamp(t / 0.8, 0, 1), bfade = clamp((2.2 - t) / 0.6, 0, 1); // 光柱
    if (bfade > 0) { var by = cr.door[1] + (E[1] - cr.door[1]) * ease(bk); var lg = c.createLinearGradient(0, cr.door[1], 0, by); lg.addColorStop(0, 'rgba(255,230,170,0)'); lg.addColorStop(1, 'rgba(255,240,200,' + 0.85 * bfade + ')'); c.strokeStyle = lg; c.lineWidth = 3; c.beginPath(); c.moveTo(cr.door[0], cr.door[1]); c.lineTo(cr.door[0] + (E[0] - cr.door[0]) * ease(bk), by); c.stroke(); glowDotOn(c, cr.door[0] + (E[0] - cr.door[0]) * ease(bk), by, 22, '#fff0c8', 0.8 * bfade); }
    var dk = clamp((t - 0.7) / 1.7, 0, 1), sh = clamp((t - 2.7) / 0.6, 0, 1), rot = t * 0.25 + sh * 2;
    var scl = R0 * (1 - 0.92 * ease(sh)), cxE = E[0], cyE = E[1];
    if (t > 3.3) { var fk = ease(clamp((t - 3.3) / 0.75, 0, 1)), bp = bandPoint(S.vz.band); cxE = E[0] + (bp[0] - E[0]) * fk; cyE = E[1] + (bp[1] - E[1]) * fk - Math.sin(Math.PI * fk) * 60; }
    if (t < 4.05 && dk > 0) {
      c.save(); c.translate(cxE, cyE); c.rotate(rot); c.lineCap = 'round';
      c.strokeStyle = 'rgba(255,226,150,0.95)'; c.lineWidth = 1.6; c.shadowColor = 'rgba(255,210,120,0.9)'; c.shadowBlur = 8;
      var tot = 0; cr.shape.forEach(function (pl) { tot += pl.length; }); var shown = dk * tot * 1.05, cnt = 0;
      cr.shape.forEach(function (pl) {
        c.beginPath(); for (var j = 0; j < pl.length && cnt < shown; j++, cnt++) { var q = pl[j]; if (j) c.lineTo(q[0] * scl, q[1] * scl); else c.moveTo(q[0] * scl, q[1] * scl); } c.stroke();
        var q0 = pl[0]; c.fillStyle = 'rgba(255,248,220,0.95)'; c.beginPath(); c.arc(q0[0] * scl, q0[1] * scl, 2.4, 0, 6.2832); c.fill();
      });
      c.restore();
      glowDotOn(c, cxE, cyE, 16 + 40 * sh, '#fff4d0', 0.35 + 0.6 * sh);
      if (t < 2.2) for (var i = 0; i < 30; i++) { var k = clamp((t - 0.6 - hash(i) * 0.9) / 1.0, 0, 1); if (k <= 0 || k >= 1) continue; var a = hash(i + 3) * 6.28, r0 = Math.max(W, H) * 0.45 * (1 - ease(k)); glowDotOn(c, E[0] + Math.cos(a) * r0, E[1] + Math.sin(a) * r0, 7, '#ffe6a8', 0.8 * (1 - k)); }
    }
  }

  // ── 四、章节转场：缩进梅瓶窗 → 金丝勾出下一关 → 填色 → 菱形推开 → 章节卡 ──
  function skyOf(cv) { var x = cv.getContext('2d'), w = cv.width, h = cv.height, avg = function (y) { var r = [0, 0, 0]; [3, w >> 3, w - (w >> 3), w - 4].forEach(function (xx) { var d = x.getImageData(xx, y, 1, 1).data; r[0] += d[0] / 4; r[1] += d[1] / 4; r[2] += d[2] / 4; }); return 'rgb(' + (r[0] | 0) + ',' + (r[1] | 0) + ',' + (r[2] | 0) + ')'; }; return [avg(2), avg(h - 3)]; }
  function startTrans(next) { S.mode = 'trans'; S.trn = { t: 0, next: next, A: null, B: null, loaded: false }; S.snapReq = function (cv) { S.trn.A = cv; S.trn.Ac = skyOf(cv); }; var el = $('endline'); el.style.transition = 'none'; el.classList.remove('on'); setTimeout(function () { el.style.transition = ''; }, 50); $('endgo').classList.remove('on'); $('who').classList.remove('on'); $('chapter').classList.remove('on'); setHint(''); say(null); AU.iris(); }
  function winRect() { var h = Math.min(H * 0.78, W * 1.25); return { cx: W / 2, cy: H * 0.5, h: h, s: Math.min(0.66 * h / W, 0.9 * h / H) }; }
  function updTrans(dt) {
    var tn = S.trn; tn.t += dt;
    if (!tn.loaded && tn.t > 0.95 && tn.A) { tn.loaded = true; loadLevel(tn.next); S.edges = levelEdges(); S.ga = 0; S.mode = 'trans'; $('who').classList.remove('on'); $('chapter').classList.remove('on'); }
    if (tn.loaded && !tn.B && tn.t > 2.35 && !S.snapReq) { S.gaHold = S.ga; S.ga = 1; S.snapReq = function (cv) { tn.B = cv; tn.Bc = skyOf(cv); S.ga = 0; }; }
    if (tn.t > 3.9 && tn.loaded) { S.mode = 'card'; S.card = { t: 0.35, out: -1 }; AU.card(S.idx); $('chapter').classList.add('on'); }
  }
  function transTap() { var tn = S.trn; if (tn.loaded && tn.B) tn.t = Math.max(tn.t, 3.0); }
  function transWin() { // 窗里画面放在哪一截、缩多少：腰身够宽（梅瓶等）就照旧居中
    if (profAt(VP, 0.5) >= 0.4) return { tc: 0.5, k: 1 };
    var tc = 0.5, rb = 0; for (var y = 0.2; y <= 0.89; y += 0.01) { var r = 9; for (var u = Math.max(0, y - 0.1); u <= Math.min(1, y + 0.1); u += 0.01) r = Math.min(r, profAt(VP, u)); if (r > rb) { rb = r; tc = y; } }
    return { tc: tc, k: clamp(rb / 0.45, 0.4, 1) };
  }
  function drawTrans(c) {
    var tn = S.trn, t = tn.t, wr = winRect(), cc = CARDC[tn.loaded ? S.idx : Math.min(CARDC.length - 1, tn.next)];
    stage(c, 0.45);
    var shr = ease(clamp(t / 0.9, 0, 1)), big = Math.max(W, H) * 3.2 / wr.h, sc = big + (1 - big) * shr, vh = wr.h * sc * VFIT;
    var cs = 1 + (wr.s - 1) * shr; // 窗里的画面跟着缩小
    var tw = transWin(), cyC = wr.cy + (0.5 - tw.tc) * wr.h * VFIT * shr; cs *= 1 + (tw.k - 1) * shr; // 第十版：腰细的器形（葫芦、觚），把画面挪到最宽的那一截
    var wrC = { cx: wr.cx, cy: cyC };
    c.save(); vasePath(c, wr.cx, wr.cy, vh); c.clip();
    c.fillStyle = '#0c0d14'; c.fillRect(0, 0, W, H);
    var sky = function (cs2, a) { if (!cs2 || a <= 0) return; var g = c.createLinearGradient(0, wr.cy - H * cs / 2, 0, wr.cy + H * cs / 2); g.addColorStop(0, cs2[0]); g.addColorStop(1, cs2[1]); c.globalAlpha = a; c.fillStyle = g; c.fillRect(0, 0, W, H); c.globalAlpha = 1; };
    sky(tn.Ac, 1 - clamp((t - 1.0) / 0.45, 0, 1)); if (tn.loaded) sky(tn.Bc, clamp((t - 2.45) / 0.55, 0, 1));
    var drawImg = function (img, a) { if (!img || a <= 0) return; c.save(); c.globalAlpha = a; c.translate(wrC.cx, wrC.cy); c.scale(cs, cs); c.drawImage(img, -W / 2, -H / 2, W, H); c.restore(); };
    drawImg(tn.A, 1 - clamp((t - 1.0) / 0.45, 0, 1));
    if (tn.loaded) {
      var wp = clamp((t - 1.05) / 1.25, 0, 1), fa = clamp((t - 2.45) / 0.55, 0, 1);
      drawImg(tn.B, fa);
      drawEdges(c, S.edges, wp, 0.95 * (1 - fa * 0.7), { x: wrC.cx, y: wrC.cy, s: cs });
    }
    c.restore();
    c.save(); vasePath(c, wr.cx, wr.cy, vh); c.strokeStyle = 'rgba(232,196,106,0.85)'; c.lineWidth = 2; c.shadowColor = 'rgba(255,210,120,0.6)'; c.shadowBlur = 10; c.stroke(); c.restore();
    if (t > 1.0 && t < 3.0) spaced(c, tn.loaded ? chLabel(S.def) + ' · ' + S.def.name : '', W / 2, wr.cy + wr.h * VFIT / 2 + Math.min(30 * UIK, (H - wr.cy - wr.h * VFIT / 2) / 2), Math.round(13 * UIK), 8, 'rgba(232,196,106,' + clamp((t - 1.2) / 0.5, 0, 1) * clamp((3.0 - t) / 0.4, 0, 1) + ')');
    if (t > 2.95) { // 菱形一层层推开
      var cols = ['#f0c24b', cc[1], cc[0]], md = (W + H) * 1.1;
      cols.forEach(function (col, k) { var p = ease(clamp((t - 2.95 - k * 0.14) / 0.75, 0, 1)), r = md * p; if (r <= 0) return; c.fillStyle = col; c.beginPath(); c.moveTo(wr.cx, wr.cy - r); c.lineTo(wr.cx + r, wr.cy); c.lineTo(wr.cx, wr.cy + r); c.lineTo(wr.cx - r, wr.cy); c.closePath(); c.fill(); });
    }
  }

  // ── 五、终章：一只景泰蓝梅瓶，按七道工序在眼前长成 ──
  // 纹样画在瓶身的「展开图」上（θ 绕一周，v 自下而上），再按圆柱投影贴回瓶身，所以会随转动而流转。
  function vaseFrame(cx, cy, h) { return { cx: cx, cy: cy, h: h, y0: cy + h / 2, R: function (v) { return vr(h, clamp(v, 0, 1)); } }; }
  function vmap(F, th, v, rot) { var a = th - rot, s = Math.sin(a), cz = Math.cos(a); return [F.cx + F.R(v) * s, F.y0 - v * F.h, cz]; }
  function vpoly(c, F, pts, rot) { // 按可见性绘制折线（背面的段不画）
    var started = false, ok = false; c.beginPath();
    for (var i = 0; i < pts.length; i++) { var q = vmap(F, pts[i][0], pts[i][1], rot); if (q[2] > 0.02) { if (!started) { c.moveTo(q[0], q[1]); started = true; } else c.lineTo(q[0], q[1]); ok = true; } else started = false; }
    return ok;
  }
  function vshape(c, F, pts, rot) { // 闭合面：只在整体朝前时绘制
    var cz = 0; pts.forEach(function (p) { cz += Math.cos(p[0] - rot); }); if (cz / pts.length < 0.08) return false;
    c.beginPath(); pts.forEach(function (p, i) { var q = vmap(F, p[0], Math.max(0, p[1]), rot); if (i) c.lineTo(q[0], q[1]); else c.moveTo(q[0], q[1]); }); c.closePath(); return true;
  }
  var VASEPAT = null;
  function vasePattern() {
    if (VASEPAT) return VASEPAT;
    var E = [], i, j, k, TAU = 6.2832;
    var petal = function (tc, dt, v0, v1) { var o = []; for (j = 0; j <= 16; j++) { var u = -1 + 2 * j / 16; o.push([tc + u * dt, v0 + (v1 - v0) * Math.pow(Math.max(0, 1 - u * u), 0.6)]); } return o; };
    for (i = 0; i < 12; i++) { var tc = i * TAU / 12; E.push({ z: 1, pts: petal(tc, TAU / 26, 0.05, 0.19), fill: i % 2 ? '#e0786a' : '#f0c24b' }); E.push({ z: 2, pts: petal(tc, TAU / 52, 0.06, 0.15), fill: i % 2 ? '#f6b0a0' : '#f8e3a0' }); }
    var stem = []; for (j = 0; j <= 240; j++) { var th = j / 240 * TAU; stem.push([th, 0.47 + 0.1 * Math.sin(3 * th)]); } E.push({ z: 3, pts: stem, line: 1 });
    for (i = 0; i < 12; i++) { var t0 = i * TAU / 12 + 0.2, vb = 0.47 + 0.1 * Math.sin(3 * t0), dir = i % 2 ? 1 : -1, sp = []; for (j = 0; j <= 30; j++) { var a = j / 30 * 5.2, r = 0.018 + a * 0.012; sp.push([t0 + Math.cos(a) * r * 2.2 * dir, vb + dir * 0.03 + Math.sin(a) * r]); } E.push({ z: 3, pts: sp, line: 1 }); }
    var RB = 0.27; // 腹部半径约 0.27h：展开图里 1 弧度 ≈ 0.27h，用它把“h 单位”的花形换算成 θ
    var leaf = function (t0, v0, ang, len, wid) { var o = [], jj, ax = Math.sin(ang), ay = Math.cos(ang); for (jj = 0; jj <= 18; jj++) { var u = jj / 18, w = Math.sin(Math.PI * u) * wid; o.push([t0 + (ax * u * len + ay * w) / RB, v0 + ay * u * len - ax * w]); } for (jj = 18; jj >= 0; jj--) { var u2 = jj / 18, w2 = -Math.sin(Math.PI * u2) * wid * 0.75; o.push([t0 + (ax * u2 * len + ay * w2) / RB, v0 + ay * u2 * len - ax * w2]); } return o; };
    for (i = 0; i < 18; i++) { var tl = i * TAU / 18 + 0.12, vl = 0.47 + 0.1 * Math.sin(3 * tl), up = i % 2 ? 1 : -1; E.push({ z: 4, pts: leaf(tl, vl, up > 0 ? 0.5 : 2.6, 0.075, 0.022), fill: i % 3 ? '#6fae7e' : '#4f9a6a' }); }
    for (i = 0; i < 6; i++) { // 缠枝莲：七瓣扇开的莲花，花萼、花心
      var tf = i * TAU / 6 + TAU / 12, vf = 0.47 + 0.1 * Math.sin(3 * tf) + (i % 2 ? 0.075 : -0.08), cols = [['#e0786a', '#fbd0c0'], ['#f2a7a0', '#fff2ea'], ['#3a6fc4', '#cfe0f7']][i % 3];
      E.push({ z: 5, pts: leaf(tf, vf - 0.012, 3.14159, 0.028, 0.03), fill: '#4f9a6a' });
      for (k = 0; k < 7; k++) { var ang2 = -1.25 + k * (2.5 / 6), ln = 0.072 - Math.abs(ang2) * 0.012; E.push({ z: 5 + (k === 3 ? 0.5 : 0), pts: leaf(tf, vf, ang2, ln, 0.02), fill: cols[0], fill2: cols[1] }); }
      var ctr = []; for (j = 0; j <= 16; j++) { var w4 = j / 16 * TAU; ctr.push([tf + 0.014 * Math.cos(w4) / RB, vf + 0.012 + 0.01 * Math.sin(w4)]); } E.push({ z: 6, pts: ctr, fill: '#f0c24b' });
    }
    for (i = 0; i < 12; i++) { var tb = i * TAU / 12, bud = []; for (j = 0; j <= 16; j++) { var w5 = j / 16 * TAU; bud.push([tb + 0.012 * Math.cos(w5) / RB, 0.29 + 0.012 * Math.sin(w5)]); } E.push({ z: 6, pts: bud, fill: i % 2 ? '#f0c24b' : '#e0786a' }); }
    var fret = []; for (j = 0; j <= 96; j++) { var tq = j / 96 * TAU; fret.push([tq, 0.905 + ((j % 4) < 2 ? 0.02 : -0.012)]); } E.push({ z: 9, pts: fret, line: 1 });
    for (i = 0; i < 6; i++) { // 肩部如意云头
      var tr0 = i * TAU / 6, la = [], w3 = TAU / 13;
      for (j = 0; j <= 24; j++) { var u3 = -1 + 2 * j / 24, vv = 0.86 - 0.1 * (1 - Math.pow(Math.abs(u3), 1.6)) - 0.025 * Math.sin(Math.abs(u3) * 6.2832) * (1 - Math.abs(u3)); la.push([tr0 + u3 * w3, vv]); }
      la.push([tr0 + w3, 0.875], [tr0 - w3, 0.875]); E.push({ z: 7, pts: la, fill: '#2f5fb0' });
      var lb = la.slice(0, 25).map(function (q) { return [tr0 + (q[0] - tr0) * 0.62, 0.86 - (0.86 - q[1]) * 0.62]; }); lb.push([tr0 + w3 * 0.62, 0.865], [tr0 - w3 * 0.62, 0.865]); E.push({ z: 8, pts: lb, fill: '#3fb6a8' });
    }
    VASEPAT = E.sort(function (a, b) { return a.z - b.z; }); return VASEPAT;
  }
  function drawMeiping(c, F, ph, rot) {
    var TAU = 6.2832, i, sat = ph.fireDone, mut = function (col) { return sat >= 1 ? col : mixHex(col, '#b9b4aa', 0.45 * (1 - sat)); };
    var band = function (v0, v1, col) { c.fillStyle = col; c.fillRect(F.cx - F.h, F.y0 - v1 * F.h - (v1 >= 1 ? 6 : 0.5), F.h * 2, (v1 - v0) * F.h + (v0 <= 0 ? 6 : 1)); };
    var ring2 = function (v, w) { if (vpoly(c, F, (function () { var o = []; for (var j = 0; j <= 60; j++) o.push([rot - 1.57 + j / 60 * 3.14, v]); return o; })(), rot)) { c.lineWidth = w; c.stroke(); } };
    c.save();
    // 地上的影子与光
    var g = c.createRadialGradient(F.cx, F.y0 + 4, 0, F.cx, F.y0 + 4, F.h * 0.4); g.addColorStop(0, 'rgba(0,0,0,' + 0.5 * ph.copper + ')'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(F.cx - F.h * 0.5, F.y0 - 20, F.h, 50);
    vasePath(c, F.cx, F.cy, F.h); c.save(); c.clip();
    c.globalAlpha = ph.copper; g = c.createLinearGradient(F.cx - F.h * 0.3, 0, F.cx + F.h * 0.3, 0); g.addColorStop(0, '#2a1a10'); g.addColorStop(0.32, '#9a6440'); g.addColorStop(0.44, '#c48a5c'); g.addColorStop(0.62, '#6a4228'); g.addColorStop(1, '#1e120b'); c.fillStyle = g; c.fillRect(F.cx - F.h, F.cy - F.h, F.h * 2, F.h * 2);
    c.globalAlpha = 1;
    var fa = ph.fill; // 釉地
    if (fa > 0) {
      c.globalAlpha = fa;
      band(0.0, 0.045, mut('#c9a050')); band(0.045, 0.205, mut('#2f5fb0')); band(0.205, 0.74, mut('#3fb6a8')); band(0.74, 0.875, mut('#f3efe6')); band(0.875, 0.95, mut('#e0786a')); band(0.95, 1.0, mut('#d9b45a'));
      vasePattern().forEach(function (el, n) {
        if (!el.fill) return; var a2 = clamp(fa * 1.6 - n / VASEPAT.length * 0.6, 0, 1); if (a2 <= 0) return;
        if (vshape(c, F, el.pts, rot)) { c.globalAlpha = a2; var col = mut(el.fill); if (el.fill2) { var bb = vmap(F, el.pts[0][0], el.pts[0][1], rot); var gg = c.createRadialGradient(bb[0], bb[1], 0, bb[0], bb[1], F.h * 0.06); gg.addColorStop(0, mut(el.fill2)); gg.addColorStop(1, col); c.fillStyle = gg; } else c.fillStyle = col; c.fill(); }
      });
      c.globalAlpha = 1;
    }
    if (ph.fire > 0) { var fy = F.y0 - F.h * clamp(ph.fireP * 1.2 - 0.1, 0, 1); g = c.createLinearGradient(0, fy + F.h * 0.25, 0, fy - F.h * 0.25); g.addColorStop(0, 'rgba(255,110,40,0)'); g.addColorStop(0.5, 'rgba(255,130,50,' + 0.65 * ph.fire + ')'); g.addColorStop(1, 'rgba(255,200,120,0)'); c.fillStyle = g; c.fillRect(F.cx - F.h, F.cy - F.h, F.h * 2, F.h * 2); }
    // 圆柱明暗：两侧压暗、右侧一线暖光
    g = c.createLinearGradient(F.cx - F.h * 0.3, 0, F.cx + F.h * 0.3, 0); g.addColorStop(0, 'rgba(10,8,14,0.66)'); g.addColorStop(0.16, 'rgba(10,8,14,0.3)'); g.addColorStop(0.36, 'rgba(10,8,14,0)'); g.addColorStop(0.62, 'rgba(10,8,14,0.06)'); g.addColorStop(0.82, 'rgba(10,8,14,0.34)'); g.addColorStop(1, 'rgba(10,8,14,0.66)');
    c.fillStyle = g; c.fillRect(F.cx - F.h, F.cy - F.h, F.h * 2, F.h * 2);
    if (ph.polish > 0) { // 磨光：一道竖向高光，外加一次掠过的光
      var hx = F.cx - F.h * 0.12; g = c.createLinearGradient(hx - F.h * 0.06, 0, hx + F.h * 0.06, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,' + 0.34 * ph.polish + ')'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(F.cx - F.h, F.cy - F.h, F.h * 2, F.h * 2);
      if (ph.polish < 1) { var sx = F.cx - F.h * 0.5 + F.h * ph.polish; g = c.createLinearGradient(sx - 40, 0, sx + 40, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,0.5)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(F.cx - F.h, F.cy - F.h, F.h * 2, F.h * 2); }
    }
    c.restore();
    // 金丝：按工序逐根掐上去；镀金后更亮、带光晕
    var wk = ph.wire; if (wk > 0) {
      var gold = ph.gild > 0 ? 'rgba(255,' + Math.round(214 + 30 * ph.gild) + ',' + Math.round(120 + 60 * ph.gild) + ',' : 'rgba(224,180,90,';
      c.lineJoin = 'round'; c.lineCap = 'round'; if (ph.gild > 0) { c.shadowColor = 'rgba(255,220,140,' + 0.7 * ph.gild + ')'; c.shadowBlur = 4 * ph.gild; }
      var lw = Math.max(1, F.h * 0.0045);
      c.strokeStyle = gold + '0.95)';
      [0.045, 0.205, 0.74, 0.875, 0.95].forEach(function (v, n) { if (wk * 1.4 > n / 5) ring2(v, lw * 1.3); });
      var pat = vasePattern(); pat.forEach(function (el, n) { if (wk * 1.25 < n / pat.length) return; c.lineWidth = el.line ? lw * 1.1 : lw; if (el.line) { if (vpoly(c, F, el.pts, rot)) c.stroke(); } else if (vshape(c, F, el.pts, rot)) c.stroke(); });
      c.shadowBlur = 0;
    }
    vasePath(c, F.cx, F.cy, F.h); c.strokeStyle = 'rgba(232,196,106,' + (0.25 + 0.6 * ph.gild) * ph.copper + ')'; c.lineWidth = 1.2; c.stroke();
    if (ph.gild > 0) for (i = 0; i < 10; i++) { var sp = fract(S.t * 0.4 + hash(i)), vy = hash(i + 4), q = vmap(F, rot + (hash(i + 8) - 0.5) * 2.4, vy, rot); if (q[2] > 0.3) glowDotOn(c, q[0], q[1], 8 * Math.sin(Math.PI * sp), '#fff4d0', 0.9 * ph.gild * Math.sin(Math.PI * sp)); }
    c.restore();
  }
  function finCaption() { // 终章图注：你的器，以及它在世上的那一件
    var F2 = FORM || FORMS[0], cp = document.querySelector('#finale .f-cap'), cr = document.querySelector('#finale .f-cred'); if (!cp) return;
    cp.innerHTML = ''; var b = document.createElement('b'), sp = document.createElement('span'), em = document.createElement('em');
    b.textContent = F2.full; sp.textContent = F2.meta; em.textContent = qiWhy().replace(/。$/, '') + ' · 器谱第 ' + qiNo() + ' 号'; cp.appendChild(b); cp.appendChild(sp); cp.appendChild(em); var cl = document.createElement('i'); cl.className = 'f-craft'; cl.textContent = craftLine(); cp.appendChild(cl);
    var pr = document.createElement('i'); pr.className = 'f-craft f-pos'; pr.textContent = F2.pair ? (W > H * 1.1 ? '五供里它摆在' + F2.pos + '，成对——师傅照着你这只，再做一只一模一样的' : '五供里它摆在' + F2.pos + '，成对') : '一堂五供只有这一只炉，摆在正中'; cp.appendChild(pr); // 第十七版：在五供里的位置 · 成对彩蛋
    if (cr) cr.textContent = '实物图：' + F2.src + ' · 清代掐丝珐琅五供之一';
  }
  function finLayout() {
    var land = W > H * 1.1;
    if (land) { var h = H * 0.8; return { land: 1, F: vaseFrame(W * 0.36, H * 0.48, h * VFIT), tx: W * 0.7, ty: H * 0.36, ts: Math.min(H * 0.17, W * 0.1), row: H * 0.93, rowX: W * 0.36 }; }
    // 18.1：器的高度按下方文字实际占的位置算（量「器，成了」那一行的版面位置），器足不再压到字上
    var fsub = document.querySelector('#finale .f-sub'), tTop = fsub && fsub.offsetTop > 0 ? fsub.offsetTop : H - 390;
    var P8a = V8.img ? PH() : null, arv = P8a ? P8a.w / P8a.h : 0.5; // 宽身的炉（带双耳）别顶到屏幕两边
    var hv = Math.min(H * 0.56, W * 1.35, W * 0.84 / (VFIT * 1.02 * arv), tTop - 34 - H * 0.025 - 26), cy = 34 + hv / 2 + H * 0.025, ts = Math.min(W * 0.2, H * 0.085);
    return { land: 0, F: vaseFrame(W / 2, cy + hv * (1 - VFIT) / 2, hv * VFIT), tx: W / 2, ty: cy + hv / 2 + 46 + ts / 2, ts: ts, row: cy + hv / 2 + 20, rowX: W / 2 };
  }
  // ── 终章（第四版）：「走过的路，印成瓶纹」——一路走过、灌过、磨过的格子依次亮起，顺着瓶身弯过去，印在铜胎上 ──
  var FIN_T = { lit: [0.8, 3.6], wrap: [3.6, 5.6], fill: [5.4, 6.4], fire: [5.6, 6.6], polish: [6.2, 7.0], gild: [6.6, 7.4] };
  var FINPAT = null;
  function fallbackTrail(i) { // 没亲自走过的章（直接跳到终章时）：按这一章的路网补一条路
    var W0 = L.build(LEVELS[i]), out = { walk: [], fill: [], polish: [], crack: LEVELS[i].farewell ? 3 : 0, tree: [] }, seen = {}, q = [W0.start];
    if (!W0.start) return out; seen[W0.start.id] = 1;
    W0.parts.forEach(function (p) { if (p.glaze || p.rough || p.temper) { p.filled = true; p.polished = true; } }); W0.seam = 99; L.settle(W0); W0.seam = -99; L.settle(W0);
    while (q.length) { var n = q.shift(); out.walk.push([n.cell[0], n.cell[1], n.cell[2], 0, n.stair ? 1 : 0]); n.adj.forEach(function (e) { if (!seen[e.to.id]) { seen[e.to.id] = 1; out.tree.push([n.cell.slice(), e.to.cell.slice()]); q.push(e.to); } }); }
    W0.parts.forEach(function (p) { if (p.glaze) p.nodes.forEach(function (n) { out.fill.push(n.cell.slice()); }); if (p.rough) p.nodes.forEach(function (n) { out.polish.push(n.cell.slice()); }); });
    return out;
  }
  function finPattern() {
    if (FINPAT) return FINPAT;
    var E = [], RB = 0.27, TAU = 6.2832, NL = NCRAFT;
    var iso = function (c) { return [(c[0] - c[2]) * 0.7071, -(c[0] + c[2]) * 0.4082 + (c[1] + 0.5) * 0.8165]; };
    CRAFT().forEach(function (lv, i) {
      var tr0 = TRAIL[i] && TRAIL[i].walk.length > 1 ? TRAIL[i] : fallbackTrail(i), segs = [], k;
      if (tr0.tree) segs = tr0.tree;
      else for (k = 1; k < tr0.walk.length; k++) { var a = tr0.walk[k - 1], b = tr0.walk[k]; if (Math.abs(a[0] - b[0]) + Math.abs(a[2] - b[2]) + Math.abs(a[1] - b[1]) <= 3) segs.push([a, b, a[3]]); }
      var pts = []; segs.forEach(function (sg) { pts.push(iso(sg[0]), iso(sg[1])); }); tr0.fill.concat(tr0.polish).forEach(function (c) { pts.push(iso(c)); });
      if (!pts.length) return;
      var mn = [1e9, 1e9], mx = [-1e9, -1e9]; pts.forEach(function (q) { mn[0] = Math.min(mn[0], q[0]); mn[1] = Math.min(mn[1], q[1]); mx[0] = Math.max(mx[0], q[0]); mx[1] = Math.max(mx[1], q[1]); });
      var v0 = 0.075 + i * (0.79 / NL), v1 = v0 + 0.79 / NL - 0.014, vm = (v0 + v1) / 2, wx = Math.max(1, mx[0] - mn[0] + 1.4), hy = Math.max(1, mx[1] - mn[1] + 1.2);
      var sc = Math.min(1.25 * RB / wx, (v1 - v0) / hy), cx0 = (mn[0] + mx[0]) / 2, cy0 = (mn[1] + mx[1]) / 2, span = wx * sc / RB, n = Math.max(2, Math.floor(TAU / (span + 0.25)));
      var lve = lvEn(i), col = lve.en, col2 = lve.en2, lit = 0.8 + i * 0.36, tileC = mixHex(lv.pal.cuL || '#c48a5c', lv.pal.sky[1], 0.35), cells = {};
      segs.forEach(function (sg) { cells[sg[0].slice(0, 3).join()] = sg[0]; cells[sg[1].slice(0, 3).join()] = sg[1]; });
      E.push({ ring: v1 + 0.007, lvl: i });
      for (var cp = 0; cp < n; cp++) {
        var th0 = -0.05 + (i % 2 ? 0.22 : -0.22) + cp * TAU / n, front = cp === 0, ctr = [th0, vm];
        var M = function (c) { var q = iso(c); return [th0 + (q[0] - cx0) * sc / RB, vm + (q[1] - cy0) * sc]; };
        var Q = function (c) { var d = 0.5, a2 = [[c[0] - d, c[1], c[2] - d], [c[0] + d, c[1], c[2] - d], [c[0] + d, c[1], c[2] + d], [c[0] - d, c[1], c[2] + d]]; return a2.map(M); };
        Object.keys(cells).forEach(function (kk, j) { var c3 = cells[kk]; E.push({ q: Q([c3[0], c3[1], c3[2]]), fill: tileC, tile: 1, lit: lit + j * 0.4 / Math.max(1, segs.length), front: front, lvl: i, c: ctr }); });
        tr0.fill.forEach(function (c, j) { E.push({ q: Q(c), fill: j % 3 === 2 ? col2 : col, lit: lit + 0.2, front: front, lvl: i, c: ctr }); });
        tr0.polish.forEach(function (c) { E.push({ q: Q(c), fill: craft().light, gem: 1, lit: lit + 0.25, front: front, lvl: i, c: ctr }); });
        segs.forEach(function (sg, j) { E.push({ l: [M(sg[0]), M(sg[1])], who: sg[2] || 0, lit: lit + j * 0.6 / Math.max(1, segs.length), front: front, lvl: i, c: ctr }); });
        if (tr0.crack || lv.farewell) { var rn = rnd(i * 31 + cp * 7 + 3); for (k = 0; k < 4 + (tr0.crack || 0); k++) { var cr = [], t0 = th0 + (rn() - 0.5) * span, vv = v0 + rn() * (v1 - v0); for (var j2 = 0; j2 < 6; j2++) { cr.push([t0, vv]); t0 += (rn() - 0.3) * 0.06; vv += (rn() - 0.5) * 0.02; } E.push({ crack: cr, lit: lit + 0.3, front: front, lvl: i, c: ctr }); } }
      }
    });
    FINPAT = E; return E;
  }
  function startFinale() {
    HWE('finale', {});
    if (!FORM) lockForm(qiPick(save.qi), true); loadPhoto(); finCaption();
    S.mode = 'fin'; FINPAT = null; S.fin = { t: 0, rot: -0.6, vel: 0.11, drag: null, user: 0, px: 0, py: 0, tpx: 0, tpy: 0, lx: -1, lt: -99 };
    ['hud', 'chapter', 'who'].forEach(function (id) { $(id).classList.remove('on'); }); $('endline').classList.remove('on'); $('endgo').classList.remove('on'); setHint(''); say(null); AU.finaleRise();
  }
  function updFinale(dt) {
    var f = S.fin; f.t += dt;
    if (!f.drag) { if (f.user) { f.vel *= Math.pow(0.12, dt); if (Math.abs(f.vel) < 0.12) f.vel += (0.12 * Math.sign(f.vel || 1) - f.vel) * dt * 0.5; } f.rot += f.vel * dt; }
    f.px += (f.tpx - f.px) * Math.min(1, dt * 3); f.py += (f.tpy - f.py) * Math.min(1, dt * 3);
    if (f.t > REV8 + 2.3 && !f.dom) { f.dom = 1; $('finale').classList.add('on'); AU.finale(); HWE('reveal', {}); }
  }
  // 第八版：不再转动；指尖拂过瓶身，一道光跟着手走（像磨光后金丝映出的亮）
  function finDown(x, y, id) { var f = S.fin; if (!f || f.t < REV8 + 1.2) return; f.drag = { id: id }; finMove(x, y, id); }
  function finMove(x, y, id) {
    var f = S.fin; if (!f) return; f.tpx = clamp((x / W - 0.5) * 2, -1, 1); f.tpy = clamp((y / H - 0.5) * 2, -1, 1);
    if (f.drag && f.drag.id === id && V8.ok & 1) { var r = photoRect(finLayout().F); f.lx = clamp((x - r.x) / r.w, -0.3, 1.3); f.lt = f.t; }
  }
  function finUp(id) { var f = S.fin, d = f && f.drag; if (!d || d.id !== id) return; f.drag = null; f.lt = f.t; }
  function drawPathVase(c, F, ph, rot, wrapK, litT, zoomed) {
    var TAU = 6.2832, sat = ph.fireDone, mut = function (col) { return sat >= 1 ? col : mixHex(col, '#b9b4aa', 0.45 * (1 - sat)); }, pat = finPattern();
    var Z = 1 + 0.9 * (1 - wrapK), ZE = null; // 亮起时先放大，弯上瓶身时缩回原尺寸
    var P = function (th, v) { if (ZE && ZE.front && Z > 1.001) { th = ZE.c[0] + (th - ZE.c[0]) * Z; v = ZE.c[1] + (v - ZE.c[1]) * Z; } var a = th - rot, wa = Math.atan2(Math.sin(a), Math.cos(a)), fx2 = F.cx + F.R(v) * wa, q = vmap(F, th, v, rot); return [fx2 + (q[0] - fx2) * wrapK, q[1], wrapK < 0.5 ? (Math.abs(wa) < 1.4 ? 1 : -1) : q[2]]; };
    var visible = function (el) { return wrapK >= 0.99 || el.front; };
    c.save();
    var g = c.createRadialGradient(F.cx, F.y0 + 4, 0, F.cx, F.y0 + 4, F.h * 0.4); g.addColorStop(0, 'rgba(0,0,0,' + 0.5 * ph.copper + ')'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(F.cx - F.h * 0.5, F.y0 - 20, F.h, 50);
    if (ph.copper > 0) {
      vasePath(c, F.cx, F.cy, F.h); c.save(); c.clip(); c.globalAlpha = ph.copper;
      g = c.createLinearGradient(F.cx - F.h * 0.3, 0, F.cx + F.h * 0.3, 0); g.addColorStop(0, '#2a1a10'); g.addColorStop(0.32, '#9a6440'); g.addColorStop(0.44, '#c48a5c'); g.addColorStop(0.62, '#6a4228'); g.addColorStop(1, '#1e120b'); c.fillStyle = g; c.fillRect(F.cx - F.h, F.cy - F.h, F.h * 2, F.h * 2);
      if (ph.fill > 0) { c.globalAlpha = ph.fill * ph.copper; var bandc = function (v0, v1, col) { c.fillStyle = col; c.fillRect(F.cx - F.h, F.y0 - v1 * F.h, F.h * 2, (v1 - v0) * F.h + 1); };
        bandc(0, 0.045, mut('#c9a050')); bandc(0.045, 0.875, mut(save.glazeStyle === 'flower' ? '#d8ccb0' : mixH(craft().main, '#0a1024', 0.78))); bandc(0.875, 0.95, mut('#e0786a')); bandc(0.95, 1.02, mut('#d9b45a'));
        CRAFT().forEach(function (lv, i) { var v0 = 0.075 + i * (0.79 / NCRAFT), v1 = v0 + 0.79 / NCRAFT; c.fillStyle = mut(save.glazeStyle === 'flower' ? mixHex(lvEn(i).en, '#c9bb9a', 0.5) : mixHex(lvEn(i).en, '#0e1a3c', 0.62)); c.fillRect(F.cx - F.h, F.y0 - v1 * F.h, F.h * 2, (v1 - v0) * F.h); }); }
      c.restore(); c.globalAlpha = 1;
    }
    // 走过的路：釉格、磨亮的宝石蓝、窑裂、金丝路
    var inside = ph.copper > 0.5 && wrapK > 0.98;
    if (inside) { c.save(); vasePath(c, F.cx, F.cy, F.h); c.clip(); }
    pat.forEach(function (el) {
      if (el.ring !== undefined || !el.q || !visible(el)) return; var a = clamp((litT - el.lit) / 0.5, 0, 1); if (a <= 0) return;
      ZE = el; var qs = el.q.map(function (q) { return P(q[0], q[1]); }); ZE = null; if (qs.some(function (q) { return q[2] < 0.05; })) return;
      c.globalAlpha = a * (wrapK > 0.98 ? 1 : 0.92); c.beginPath(); qs.forEach(function (q, j) { if (j) c.lineTo(q[0], q[1]); else c.moveTo(q[0], q[1]); }); c.closePath(); c.fillStyle = mut(el.fill); c.fill();
      if (el.tile) { c.strokeStyle = 'rgba(236,196,110,' + 0.85 * a + ')'; c.lineWidth = Math.max(0.6, F.h * 0.0016); c.stroke(); }
      if (el.gem) { c.fillStyle = 'rgba(200,230,255,' + 0.35 * a + ')'; c.fill(); }
    });
    c.globalAlpha = 1;
    pat.forEach(function (el) {
      if (!el.crack || !visible(el)) return; var a = clamp((litT - el.lit) / 0.5, 0, 1); if (a <= 0) return;
      c.strokeStyle = 'rgba(40,12,6,' + 0.7 * a + ')'; c.lineWidth = 1; var ok = false; c.beginPath(); ZE = el; el.crack.forEach(function (q, j) { var r2 = P(q[0], q[1]); if (r2[2] < 0.05) return; if (!ok) { c.moveTo(r2[0], r2[1]); ok = true; } else c.lineTo(r2[0], r2[1]); }); ZE = null; c.stroke();
      c.strokeStyle = 'rgba(255,190,110,' + 0.35 * a + ')'; c.lineWidth = 0.6; c.stroke();
    });
    var gold = ph.gild > 0 ? 'rgba(255,' + Math.round(214 + 30 * ph.gild) + ',' + Math.round(120 + 60 * ph.gild) + ',' : 'rgba(236,196,110,', lw = Math.max(1, F.h * 0.0042) * (zoomed || 1);
    c.lineCap = 'round'; if (wrapK < 0.98 || ph.gild > 0) { c.shadowColor = 'rgba(255,210,130,0.8)'; c.shadowBlur = wrapK < 0.98 ? 6 : 4 * ph.gild; }
    pat.forEach(function (el) {
      if (!el.l || !visible(el)) return; var a = clamp((litT - el.lit) / 0.35, 0, 1); if (a <= 0) return;
      ZE = el; var p0 = P(el.l[0][0], el.l[0][1]), p1 = P(el.l[1][0], el.l[1][1]); ZE = null; if (p0[2] < 0.05 || p1[2] < 0.05) return;
      var e2 = [p0[0] + (p1[0] - p0[0]) * a, p0[1] + (p1[1] - p0[1]) * a];
      c.strokeStyle = el.who ? 'rgba(255,170,100,0.95)' : gold + '0.95)'; c.lineWidth = lw * (1.3 + 0.9 * (1 - wrapK)); c.beginPath(); c.moveTo(p0[0], p0[1]); c.lineTo(e2[0], e2[1]); c.stroke();
    });
    c.shadowBlur = 0;
    if (inside) c.restore();
    if (ph.copper > 0.5) {
      c.save(); vasePath(c, F.cx, F.cy, F.h); c.clip();
      if (ph.fire > 0) { var fy = F.y0 - F.h * clamp(ph.fireP * 1.2 - 0.1, 0, 1); g = c.createLinearGradient(0, fy + F.h * 0.25, 0, fy - F.h * 0.25); g.addColorStop(0, 'rgba(255,110,40,0)'); g.addColorStop(0.5, 'rgba(255,130,50,' + 0.6 * ph.fire + ')'); g.addColorStop(1, 'rgba(255,200,120,0)'); c.fillStyle = g; c.fillRect(F.cx - F.h, F.cy - F.h, F.h * 2, F.h * 2); }
      g = c.createLinearGradient(F.cx - F.h * 0.3, 0, F.cx + F.h * 0.3, 0); g.addColorStop(0, 'rgba(10,8,14,0.66)'); g.addColorStop(0.16, 'rgba(10,8,14,0.3)'); g.addColorStop(0.36, 'rgba(10,8,14,0)'); g.addColorStop(0.62, 'rgba(10,8,14,0.06)'); g.addColorStop(0.82, 'rgba(10,8,14,0.34)'); g.addColorStop(1, 'rgba(10,8,14,0.66)');
      c.globalAlpha = wrapK; c.fillStyle = g; c.fillRect(F.cx - F.h, F.cy - F.h, F.h * 2, F.h * 2); c.globalAlpha = 1;
      if (ph.polish > 0) { var hx = F.cx - F.h * 0.12; g = c.createLinearGradient(hx - F.h * 0.06, 0, hx + F.h * 0.06, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,' + 0.3 * ph.polish + ')'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(F.cx - F.h, F.cy - F.h, F.h * 2, F.h * 2);
        if (ph.polish < 1) { var sx = F.cx - F.h * 0.5 + F.h * ph.polish; g = c.createLinearGradient(sx - 40, 0, sx + 40, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,0.5)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(F.cx - F.h, F.cy - F.h, F.h * 2, F.h * 2); } }
      c.restore();
      // 章与章之间的金线圈
      c.strokeStyle = gold + (0.9 * ph.fill) + ')'; c.lineWidth = lw * 1.2;
      pat.forEach(function (el) { if (el.ring === undefined) return; if (vpoly(c, F, (function () { var o = []; for (var j = 0; j <= 60; j++) o.push([rot - 1.57 + j / 60 * 3.14, el.ring]); return o; })(), rot)) c.stroke(); });
      [0.045, 0.875, 0.95].forEach(function (v) { if (vpoly(c, F, (function () { var o = []; for (var j = 0; j <= 60; j++) o.push([rot - 1.57 + j / 60 * 3.14, v]); return o; })(), rot)) c.stroke(); });
      vasePath(c, F.cx, F.cy, F.h); c.strokeStyle = 'rgba(232,196,106,' + (0.25 + 0.6 * ph.gild) * ph.copper + ')'; c.lineWidth = 1.2; c.stroke();
      if (ph.gild > 0) for (var i = 0; i < 10; i++) { var sp = fract(S.t * 0.4 + hash(i)), q = vmap(F, rot + (hash(i + 8) - 0.5) * 2.4, hash(i + 4), rot); if (q[2] > 0.3) glowDotOn(c, q[0], q[1], 8 * Math.sin(Math.PI * sp), '#fff4d0', 0.9 * ph.gild * Math.sin(Math.PI * sp)); }
    }
    c.restore();
  }
  function drawFinale(c) {
    var f = S.fin, t = f.t, Lo = finLayout(), r = function (k) { var q = FIN_T[k]; return clamp((t - q[0]) / (q[1] - q[0]), 0, 1); };
    stage(c, 0.38); // 18.4：成器与实物，同一张展台底（原为近黑紫色纸底）
    var wrapK = ease(r('wrap')), zoom = 1 - 0.14 * Math.sin(Math.PI * clamp((t - 3.6) / 3.8, 0, 1)); // 一缩一扩
    var F0 = Lo.F, F = vaseFrame(F0.cx, F0.cy, F0.h * zoom);
    stageLedge(c, F0.y0, F0.cx, Math.max(F0.h * 0.75, Math.min(W * 0.42, F0.h * 1.4)), clamp(t / 1.5, 0, 1)); stageSnow(c, S.t, 0.8, 24);
    var tone = c.createRadialGradient(F.cx, F.cy + F.h * 0.1, 0, F.cx, F.cy, F.h * 1.3); tone.addColorStop(0, rgba(craft().main, 0.16 * clamp(t / 2, 0, 1))); tone.addColorStop(1, rgba(craft().main, 0)); c.fillStyle = tone; c.fillRect(0, 0, W, H); // 第十四版：终章的色调随这一程选的矿色
    var sp = c.createRadialGradient(F.cx, F.cy - F.h * 0.2, 0, F.cx, F.cy, F.h * 0.9); sp.addColorStop(0, 'rgba(255,214,160,' + 0.2 * wrapK + ')'); sp.addColorStop(1, 'rgba(255,214,160,0)'); c.fillStyle = sp; c.fillRect(0, 0, W, H);
    var fp = r('fire'), ph = { copper: ease(clamp((t - 4.2) / 1.2, 0, 1)), fill: ease(r('fill')), fire: Math.sin(Math.PI * fp), fireP: fp, fireDone: clamp(fp * 1.3 - 0.15, 0, 1), polish: r('polish'), gild: ease(r('gild')) };
    if (t < 4.4) { c.save(); vasePath(c, F.cx, F.cy, F.h); c.strokeStyle = 'rgba(232,196,106,' + 0.12 * clamp(t / 0.8, 0, 1) + ')'; c.setLineDash([3, 6]); c.lineWidth = 1; c.stroke(); c.restore(); }
    var litT = (t - FIN_T.lit[0]) * ((NCRAFT * 0.36 + 1.2) / (FIN_T.lit[1] - FIN_T.lit[0])) + 0.8;
    drawPathVase(c, F, ph, f.rot, wrapK, litT, 1);
    if (t > 5.5 && t < 6.6) { var fl = Math.sin(Math.PI * (t - 5.5) / 1.1); c.fillStyle = 'rgba(255,240,210,' + 0.22 * fl + ')'; c.fillRect(0, 0, W, H); }
    if (t > REV8 && (V8.ok & 1)) { var veil = clamp((t - REV8 - 0.35) / 1.1, 0, 1); if (veil > 0) { c.save(); c.globalAlpha = veil; stage(c, 0.38); c.restore(); } drawRealVase(c, F0, t - REV8, f); }
  }
  // ── 第八版：成器之后，落成一只真实存世的梅瓶（实拍抠图在 js/vase8.js，可整体替换）──
  // 第十版：实拍随你的器形而换——梅瓶在 js/vase8.js，其余六件在 js/forms.js；只解码你自己那一件
  var REV8 = 7.5, V8 = { img: null, det: null, ok: 0, off: null, refl: null, id: null };
  function PH() { var Q = window.QIFORMS || {}, id = FORM ? FORM.id : 'gu'; return Q[id] || Q.gu; }
  function loadPhoto() {
    var ph = PH(), id = FORM ? FORM.id : 'gu'; if (!ph || V8.id === id) return;
    V8.id = id; V8.ok = 0; V8.refl = null;
    var a = new Image(); a.onload = function () { if (V8.img === a) V8.ok |= 1; }; V8.img = a; a.src = ph.img;
    var b = new Image(); b.onload = function () { if (V8.det === b) V8.ok |= 2; }; V8.det = b; b.src = ph.detail;
  }
  if (FORM) loadPhoto();
  function footY(r) { // 18.4：实拍抠图里器足真正落地的那一行（逐行看不透明像素），展台金线就画在这里——器稳稳立在台上，不悬空
    if (V8.footId !== V8.id && V8.img && (V8.ok & 1)) { try { var cw = 64, ch = Math.max(8, Math.round(64 * V8.img.naturalHeight / V8.img.naturalWidth)), o = document.createElement('canvas'); o.width = cw; o.height = ch; var x = o.getContext('2d'); x.drawImage(V8.img, 0, 0, cw, ch); var d = x.getImageData(0, 0, cw, ch).data, y, i, last = ch - 1; for (y = ch - 1; y >= 0; y--) { var n = 0; for (i = 0; i < cw; i++) if (d[(y * cw + i) * 4 + 3] > 140) n++; if (n >= 2) { last = y; break; } } V8.foot = (last + 0.7) / ch; } catch (e) { V8.foot = null; } V8.footId = V8.id; }
    var P8 = PH(); return r.y + r.h * (V8.foot || P8.prof[P8.prof.length - 1][0]);
  }
  function photoRect(F) { var P8 = PH(), h = F.h * 1.02, w = h * P8.w / P8.h; return { x: F.cx - w / 2, y: F.y0 - h, w: w, h: h }; }
  function silAt(r, y01) { // 剪影在某高度的左右边（0 顶 1 底）
    var P = PH().prof, i = 0; while (i < P.length - 2 && P[i + 1][0] < y01) i++;
    var a = P[i], b = P[i + 1], k = clamp((y01 - a[0]) / Math.max(1e-4, b[0] - a[0]), 0, 1);
    return [r.x + r.w * (a[1] + (b[1] - a[1]) * k), r.x + r.w * (a[2] + (b[2] - a[2]) * k)];
  }
  function silPath(c, r, k) { // k<1 时从足底中线向上、两侧同时描到 k
    // 18.1 修：剪影是逐行的最左、最右边；炉的双耳、三足处左右边会从器身一下跳到耳尖 / 另一条腿，连线就成了横贯器身的「金线」。
    //   现在相邻两行横向跳得太远就断开重起，只描真正的轮廓；k ≥ 1 时也不再把左右两边首尾相连。
    var P = PH().prof, n = P.length, m = Math.max(1, Math.min(n - 1, Math.round((n - 1) * k))), i, q, pv, JMP = 0.05;
    var side = function (col) { pv = null; for (i = 0; i <= m; i++) { q = P[n - 1 - i]; var x = r.x + r.w * q[col], y = r.y + r.h * q[0]; if (!pv || Math.abs(q[col] - pv) > JMP) c.moveTo(x, y); else c.lineTo(x, y); pv = q[col]; } };
    c.beginPath(); side(1); side(2);
  }
  // 把实拍瓶画进 r；sweep∈[-0.4,1.4] 时一道斜光扫过（只落在瓶身上）
  function paintVase(c, r, sweep, sAmt, dpr) {
    dpr = dpr || 1; var ow = Math.max(2, Math.ceil(r.w * dpr)), oh = Math.max(2, Math.ceil(r.h * dpr));
    if (!V8.off) V8.off = document.createElement('canvas'); var o = V8.off; if (o.width !== ow || o.height !== oh) { o.width = ow; o.height = oh; }
    var x = o.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'source-over'; x.clearRect(0, 0, ow, oh); x.drawImage(V8.img, 0, 0, ow, oh);
    if (sAmt > 0.01 && sweep > -0.5 && sweep < 1.5) {
      x.globalCompositeOperation = 'source-atop'; var cx2 = ow * sweep, bw = ow * 0.22, g = x.createLinearGradient(cx2 - bw, oh * 0.1, cx2 + bw, oh * 0.9);
      g.addColorStop(0, 'rgba(255,244,214,0)'); g.addColorStop(0.45, 'rgba(255,244,214,' + 0.16 * sAmt + ')'); g.addColorStop(0.5, 'rgba(255,255,240,' + 0.34 * sAmt + ')'); g.addColorStop(0.55, 'rgba(255,244,214,' + 0.16 * sAmt + ')'); g.addColorStop(1, 'rgba(255,244,214,0)');
      x.fillStyle = g; x.fillRect(0, 0, ow, oh);
    }
    // 两侧压暗一点，让它更有体积
    x.globalCompositeOperation = 'source-atop'; var e = x.createLinearGradient(0, 0, ow, 0); e.addColorStop(0, 'rgba(6,5,10,0.42)'); e.addColorStop(0.2, 'rgba(6,5,10,0)'); e.addColorStop(0.8, 'rgba(6,5,10,0)'); e.addColorStop(1, 'rgba(6,5,10,0.42)'); x.fillStyle = e; x.fillRect(0, 0, ow, oh);
    x.globalCompositeOperation = 'source-over';
    c.drawImage(o, r.x, r.y, r.w, r.h);
  }
  function vaseFloor(c, r, a, rk) { // 足下的影与倒影
    var P8 = PH(), fy = r.y + r.h * P8.prof[P8.prof.length - 1][0], fw = (silAt(r, 0.985)[1] - silAt(r, 0.985)[0]);
    var g = c.createRadialGradient(r.x + r.w / 2, fy, 0, r.x + r.w / 2, fy, fw * 0.9); g.addColorStop(0, 'rgba(0,0,0,' + 0.55 * a + ')'); g.addColorStop(1, 'rgba(0,0,0,0)');
    c.save(); c.translate(r.x + r.w / 2, fy); c.scale(1, 0.16); c.translate(-(r.x + r.w / 2), -fy); c.fillStyle = g; c.fillRect(r.x - fw, fy - fw, r.w + fw * 2, fw * 2); c.restore();
    if (!V8.img || !(V8.ok & 1)) return; /* 实拍还没解码好就先不画倒影 */
    if (!V8.refl) { var o = document.createElement('canvas'), ih = Math.round(368 * P8.h / P8.w), rh = Math.round(ih * 0.4727); o.width = 368; o.height = rh; var x = o.getContext('2d'); x.translate(0, ih * P8.prof[P8.prof.length - 1][0]); x.scale(1, -1); x.drawImage(V8.img, 0, 0, 368, ih); x.setTransform(1, 0, 0, 1, 0, 0); x.globalCompositeOperation = 'destination-in'; var gg = x.createLinearGradient(0, 0, 0, rh); gg.addColorStop(0, 'rgba(0,0,0,0.5)'); gg.addColorStop(0.55, 'rgba(0,0,0,0.08)'); gg.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gg; x.fillRect(0, 0, 368, rh); V8.refl = o; }
    c.save(); c.globalAlpha = 0.5 * a; c.drawImage(V8.refl, r.x, fy - 1, r.w, r.w * V8.refl.height / 368 * (rk || 1)); c.restore();
  }
  function drawRealVase(c, F, u, f) {
    var r = photoRect(F), px = f ? f.px : 0, py = f ? f.py : 0, k = ease(clamp(u / 1.0, 0, 1)), wipe = ease(clamp((u - 0.35) / 1.3, 0, 1));
    r.x += px * 4; r.y += py * 2;
    // 背光：一盏暖灯从瓶后亮起
    var la = clamp((u - 0.2) / 1.2, 0, 1), sp = c.createRadialGradient(r.x + r.w / 2 - px * 16, r.y + r.h * 0.42, 0, r.x + r.w / 2, r.y + r.h * 0.5, r.h * 0.85);
    sp.addColorStop(0, 'rgba(255,214,160,' + 0.22 * la + ')'); sp.addColorStop(0.45, 'rgba(120,170,190,' + 0.07 * la + ')'); sp.addColorStop(1, 'rgba(255,214,160,0)'); c.fillStyle = sp; c.fillRect(0, 0, W, H);
    for (var i = 0; i < 18; i++) { var ph2 = fract(S.t * 0.05 + hash(i * 3.1)), mx = r.x + r.w * (-0.3 + 1.6 * hash(i + 11)) + Math.sin(S.t * 0.6 + i) * 6, my = r.y + r.h * (1.05 - 1.2 * ph2); glowDotOn(c, mx, my, 2.4 + 2 * hash(i + 5), '#ffe3a8', 0.5 * la * Math.sin(Math.PI * ph2)); }
    var P8b = PH(); if (P8b) { var fyb = footY(r); stageLedge(c, fyb, r.x + r.w / 2, Math.max(r.w * 0.9, Math.min(W * 0.42, r.h * 1.4)), clamp(u / 0.8, 0, 1)); stageLight(c, r.x + r.w / 2, r.y + r.h * 0.45, r.h * 0.9, la); }
    if (wipe > 0) vaseFloor(c, r, wipe);
    // 由下往上「上釉」：金线描出剪影后，实拍一层层显出来
    if (wipe > 0) {
      var top = r.y + r.h * (1 - wipe) - 2; c.save(); c.beginPath(); c.rect(r.x - 4, top, r.w + 8, r.h + 8); c.clip();
      var auto = (u - 2.4) / 6.5, sw = f && f.lx > -1 && f.t - f.lt < 2.2 ? f.lx : (fract(Math.max(0, auto)) * 1.9 - 0.45), sAmt = u > 2.0 ? 1 : 0;
      paintVase(c, r, sw, sAmt, DPR); c.restore();
      if (wipe < 1) { var ed = silAt(r, 1 - wipe); c.save(); c.strokeStyle = 'rgba(255,226,150,0.95)'; c.shadowColor = 'rgba(255,210,120,0.9)'; c.shadowBlur = 12; c.lineWidth = 2; c.beginPath(); c.moveTo(ed[0], top + 2); c.lineTo(ed[1], top + 2); c.stroke(); c.restore(); }
    }
    var oa = k * (1 - clamp((u - 1.7) / 1.0, 0, 1)); /* 18.1：描完剪影就淡出，不再残留一道细金线 */
    if (oa > 0.01) { c.save(); silPath(c, r, k); c.strokeStyle = 'rgba(236,200,120,' + oa + ')'; c.lineWidth = 1.4; c.shadowColor = 'rgba(255,210,130,0.8)'; c.shadowBlur = 6; c.stroke(); c.restore(); }
    if (u > 1.4 && u < 2.6) { var fl = Math.sin(Math.PI * (u - 1.4) / 1.2), bl = c.createRadialGradient(r.x + r.w / 2, r.y + r.h * 0.45, 0, r.x + r.w / 2, r.y + r.h * 0.45, r.h * 0.7); bl.addColorStop(0, 'rgba(255,246,220,' + 0.28 * fl + ')'); bl.addColorStop(1, 'rgba(255,246,220,0)'); c.fillStyle = bl; c.fillRect(0, 0, W, H); }
  }

  // ── 分享卡：1080×1620 竖幅，可长按保存 ──
  function cnDate(d) { var D = '〇一二三四五六七八九', n2 = function (n) { return n <= 10 ? (n === 10 ? '十' : D[n]) : n < 20 ? '十' + D[n - 10] : D[Math.floor(n / 10)] + '十' + (n % 10 ? D[n % 10] : ''); }; return String(d.getFullYear()).split('').map(function (ch) { return D[+ch]; }).join('') + '年' + n2(d.getMonth() + 1) + '月' + n2(d.getDate()) + '日'; }
  function drawSeal(c, x, y, name) { // 朱印：1 字大印、2–3 字竖排、4 字田字格（右起竖读）、外文横排
    var ch = Array.from(name), cjk = ch.every(function (q) { return /[\u3400-\u9fff\uf900-\ufaff]/.test(q); }), w, h, cells = [];
    if (cjk && ch.length === 1) { w = 84; h = 84; cells = [[ch[0], 0, 0, 52]]; }
    else if (cjk && ch.length <= 3) { w = 68; h = 20 + ch.length * 38; ch.forEach(function (q, i) { cells.push([q, 0, (i - (ch.length - 1) / 2) * 38, 34]); }); }
    else if (cjk && ch.length === 4) { w = 92; h = 92; [[1, 0], [1, 1], [0, 0], [0, 1]].forEach(function (g, i) { cells.push([ch[i], g[0] ? 19 : -19, g[1] ? 19 : -19, 32]); }); }
    else { c.save(); c.font = '700 30px ' + FONT; var tw = Math.min(200, c.measureText(name).width); c.restore(); w = tw + 36; h = 64; cells = [[name, 0, 0, 30, tw]]; }
    c.save(); c.translate(x, y); c.rotate(-0.04); c.fillStyle = '#b8322a'; c.fillRect(-w / 2, -h / 2, w, h); c.strokeStyle = 'rgba(255,230,210,0.85)'; c.lineWidth = 2; c.strokeRect(-w / 2 + 6, -h / 2 + 6, w - 12, h - 12);
    c.fillStyle = '#fff2e4'; c.textAlign = 'center'; c.textBaseline = 'middle';
    cells.forEach(function (q) { c.font = '700 ' + q[3] + 'px ' + FONT; if (q[4]) c.fillText(q[0], q[1], q[2] + 1, q[4]); else c.fillText(q[0], q[1], q[2] + 1); });
    c.restore();
  }
  function vtext(c, text, x, y, size, gap, col) { c.save(); c.font = size + 'px ' + FONT; c.fillStyle = col; c.textAlign = 'center'; c.textBaseline = 'middle'; text.split('').forEach(function (ch, i) { c.fillText(ch, x, y + i * (size + gap)); }); c.restore(); }
  function makeShareCard() {
    var w = 1080, h = 1620, cv = document.createElement('canvas'); cv.width = w; cv.height = h; var c = cv.getContext('2d'), sW = W, sH = H, sD = DPR;
    W = w; H = h; DPR = 1;
    try {
      // 底：墨色宣纸 + 瓶后一盏暖光
      c.drawImage(lvBack(w, h), 0, 0); c.fillStyle = 'rgba(11,15,31,0.42)'; c.fillRect(0, 0, w, h); // 18.4：分享图与成器页同一张展台底
      var P8c = PH(), F = vaseFrame(w / 2 + 10, 0, Math.min(880 * VFIT, 560 / 1.02 * P8c.h / P8c.w)); F.y0 = 1090; /* 第十版：宽身的器收窄一点，别压到右侧图注和局部圆 */ F.cy = F.y0 - F.h / 2; var r = photoRect(F);
      var sp = c.createRadialGradient(w / 2, r.y + r.h * 0.4, 0, w / 2, r.y + r.h * 0.5, 720); sp.addColorStop(0, 'rgba(255,214,160,0.24)'); sp.addColorStop(0.5, 'rgba(90,150,170,0.08)'); sp.addColorStop(1, 'rgba(255,214,160,0)'); c.fillStyle = sp; c.fillRect(0, 0, w, h);
      // 金线双框，四角内收（与章节题签同一语言）
      var frame = function (m, kk, a, lw) { c.beginPath(); c.moveTo(m + kk, m); c.lineTo(w - m - kk, m); c.lineTo(w - m, m + kk); c.lineTo(w - m, h - m - kk); c.lineTo(w - m - kk, h - m); c.lineTo(m + kk, h - m); c.lineTo(m, h - m - kk); c.lineTo(m, m + kk); c.closePath(); c.strokeStyle = 'rgba(232,196,106,' + a + ')'; c.lineWidth = lw; c.stroke(); };
      frame(40, 26, 0.85, 2); frame(52, 20, 0.4, 1);
      // 题头
      spaced(c, '七 道 工 序 · 一 只 器', w / 2, 112, 24, 6, 'rgba(232,196,106,0.85)');
      // 器
      stageLedge(c, footY(r), w / 2, 430, 1); vaseFloor(c, r, 0.8, 0.45); paintVase(c, r, 0.3, 0.9, 1);
      // 左：竖排题字「成器」+ 朱印
      var ph = { alpha: 1, wire: 1, fill: 1, fireDone: 1, gild: 1, polish: 1 }; clText(c, '成器', 150, 400, 128, ph, true, ['#3fb6a8', '#2f5fb0', '#e0786a', '#f0c24b', '#f6f0e2']);
      drawSeal(c, 150, 620, NAME()); // 第十一版：落款是玩家自己起的名字
      // 右：竖排图注
      var FM = FORM || FORMS[0];
      vtext(c, FM.full, 948, 250, 30, 8, 'rgba(246,236,214,0.92)');
      vtext(c, FM.med, 902, 274, 22, 8, 'rgba(232,196,106,0.75)');
      // 掐丝局部：一枚圆形放大
      if (V8.ok & 2) { var mx = 900, my = 900, mr = 92; c.save(); c.beginPath(); c.arc(mx, my, mr, 0, 6.2832); c.clip(); c.drawImage(V8.det, mx - mr, my - mr, mr * 2, mr * 2); c.restore(); c.strokeStyle = 'rgba(232,196,106,0.95)'; c.lineWidth = 3; c.beginPath(); c.arc(mx, my, mr + 2, 0, 6.2832); c.stroke(); c.strokeStyle = 'rgba(232,196,106,0.4)'; c.lineWidth = 1; c.beginPath(); c.arc(mx, my, mr + 10, 0, 6.2832); c.stroke(); spaced(c, '掐 丝 · 局 部', mx, my + mr + 34, 18, 4, 'rgba(232,196,106,0.75)'); }
      // 下：一句话 + 走过的七章
      c.fillStyle = '#f3ead6'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '400 64px ' + FONT; c.fillText('器，成了。', w / 2, 1206);
      c.fillStyle = 'rgba(246,236,214,0.82)'; c.font = '400 30px ' + FONT; c.fillText(qiWhy(), w / 2, 1262); // 第十版：这只器为什么长成这样
      c.fillStyle = rgba(mixH(craft().main, '#f3ead6', 0.55), 0.9); c.font = '400 24px ' + FONT; c.fillText(craftLine(), w / 2, 1302); // 第十四版：工艺归因
      var names = LEVELS.slice(0, 7).map(function (d) { return d.name; }), fs = 27, gap = 24; c.font = '600 ' + fs + 'px ' + FONT;
      var tw = names.reduce(function (s2, n) { return s2 + c.measureText(n).width; }, 0) + gap * 2 * (names.length - 1), x0 = w / 2 - tw / 2;
      names.forEach(function (n, i) { var nw = c.measureText(n).width; c.fillStyle = 'rgba(246,236,214,0.88)'; c.textAlign = 'left'; c.fillText(n, x0, 1344); x0 += nw; if (i < names.length - 1) { var dx = x0 + gap, d2 = 5; c.fillStyle = mixHex(names.length > i ? lvEn(i).en : '#e8c46a', '#e8c46a', 0.35); c.beginPath(); c.moveTo(dx, 1344 - d2); c.lineTo(dx + d2, 1344); c.lineTo(dx, 1344 + d2); c.lineTo(dx - d2, 1344); c.closePath(); c.fill(); x0 += gap * 2; } });
      c.strokeStyle = 'rgba(232,196,106,0.4)'; c.lineWidth = 1; c.beginPath(); c.moveTo(w / 2 - 300, 1378); c.lineTo(w / 2 + 300, 1378); c.stroke();
      spaced(c, qiLine(), w / 2, 1410, 21, 2, 'rgba(246,236,214,0.62)');
      spaced(c, cnDate(new Date()) + ' · 器谱第 ' + qiNo() + ' 号', w / 2, 1442, 22, 3, 'rgba(232,196,106,0.8)');
      // 落款
      c.fillStyle = 'rgba(246,236,214,0.9)'; c.font = '600 30px ' + FONT; c.textAlign = 'center'; c.fillText('成 器', w / 2, 1490);
      c.fillStyle = 'rgba(246,236,214,0.42)'; c.font = '16px ' + FONT; c.fillText('实物图：' + FM.card, w / 2, 1526);
      c.fillText('八道工序，为孔庙造一堂五供 · 每个人成的器、纹样、釉色各不相同', w / 2, 1550);
    } finally { W = sW; H = sH; DPR = sD; }
    return cv;
  }
  function saveVase() {
    var cv = makeShareCard(), url = cv.toDataURL('image/jpeg', 0.92), img = $('shimg'); img.src = url; $('share').classList.add('on');
    S.shareCv = cv;
  }
  function shareBlob(cb) { S.shareCv.toBlob(function (b) { cb(b); }, 'image/jpeg', 0.92); }
  function downloadShare() { shareBlob(function (blob) { if (!blob) return; var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = '成器_我的' + (FORM ? FORM.name : '供器') + '.jpg'; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500); }); }
  function nativeShare() {
    shareBlob(function (blob) {
      if (!blob) return; var file = null; try { file = new File([blob], '成器_我的' + (FORM ? FORM.name : '供器') + '.jpg', { type: 'image/jpeg' }); } catch (e) { }
      if (file && navigator.canShare && navigator.canShare({ files: [file] })) navigator.share({ files: [file], title: '成器·器以藏礼', text: '八道工序，为孔庙造一堂五供——我成的是' + (FORM ? FORM.name : '一件供器') + '。' }).catch(function () { });
      else downloadShare();
    });
  }
  function stageUpdate(dt) {
    if (S.mode === 'open') updOpen(dt);
    else if (S.mode === 'card') updCard(dt);
    else if (S.mode === 'trans') updTrans(dt);
    else if (S.mode === 'inter') updInter(dt);
    else if (S.mode === 'fin' || (S.mode === 'final' && S.fin)) updFinale(dt);
    if (S.mode === 'end') updCeremony(dt);
  }
  var stageEmpty = false;
  function stageDraw() {
    if (stageEmpty && S.mode === 'play') return;
    stageEmpty = S.mode === 'play';
    tr.setTransform(DPR, 0, 0, DPR, 0, 0); tr.clearRect(0, 0, W, H);
    if (S.mode === 'open') drawOpen(tr);
    else if (S.mode === 'card') drawCard(tr);
    else if (S.mode === 'intro') drawAssembly(tr);
    else if (S.mode === 'end') drawCeremony(tr);
    else if (S.mode === 'trans') drawTrans(tr);
    else if (S.mode === 'inter') drawInter(tr);
    else if (S.mode === 'fin' || S.mode === 'final') drawFinale(tr);
  }

  // —— 引导环（纪念碑谷式）与对白 ——
  function say(line) {
    var el = $('say'); if (!line) { el.classList.remove('on'); return; }
    var who = typeof line[0] === 'string' ? line[0] : line[0] ? '师傅' : NAME(); $('saywho').textContent = who; $('saytext').textContent = NM(line[1]); HWE('say', { who: who, text: NM(line[1]) }); // 第十六版：line[0] 可直接写说话人（百户官、典仪……）
    el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
  }
  function startTalk() {
    var lines = (S.def.talk || []).slice(), t = 0.4;
    lines.forEach(function (ln) { after(t, function () { if (S.mode === 'play' || S.mode === 'intro') say(ln); }); t += 2.9; });
    after(t, function () { say(null); nextHint(); });
  }
  function guideTarget(gd) {
    var ty = gd[1], tg = gd[2], n, p;
    if (gd[0] === 'view') { p = S.world.byId[tg]; return p && !p.filled && atHome() ? proj(partCenter(p)) : null; }
    if (ty === 'seam') return S.seamV !== null && !S.seamDrag && S.world.seam !== tg ? [seamX(S.seamV), seamBeadY()] : null;
    if (ty === 'node') { n = S.world.nodes.filter(function (q) { return q.cell[0] === tg[0] && q.cell[1] === tg[1] && q.cell[2] === tg[2]; })[0]; return n && n.active ? proj(n.stand) : null; }
    if (ty === 'handle') { p = S.world.byId[tg]; return p && p.handles.length && !p.anim ? proj(handlePos(p, p.handles[0])) : null; }
    if (ty === 'cell' || ty === 'rough') { p = S.world.byId[tg]; if (!p || (ty === 'cell' && (p.filled || !L.canFill(S.world, p))) || (ty === 'rough' && p.polished)) return null; return proj(partCenter(p)); }
    if (ty === 'char') { var c = C[tg]; return c.on && S.sel !== tg ? heroPoint(c, 0.5) : null; }
    if (ty === 'warp') { p = S.world.byId[tg]; return p && !p.flat ? proj(L.tPoint(p, p.val, [partCenter(p)[0], p.nodes[0].c[1] + 0.45, partCenter(p)[2]])) : null; }
    if (ty === 'align') { p = S.world.byId[tg]; return p && p.align && p.state !== p.align.to && atHome() ? proj(partCenter(p)) : null; }
    return null;
  }
  // ═════════ 第十五版：引导——只回答眼前这一步 ═════════
  // 第一次遇到：可操作物自己先动一次（缺口金丝亮一下 / 第一格泛湿光 / 金珠挪出一道短影 / 砖面轻轻一漾）。
  // 卡住：约 4 秒描出目标轮廓并轻响一声 → 约 8 秒演示方向 → 约 12 秒或反复点错，才补一句动词开头的短提示。
  // 看场景（转视角）、读过场（对白、机关在动）、正在拖动时不计时；做对一步就立刻撤掉提示。不靠计时跳步。
  var GD = { pend: null, idle: 0, st: 0, wrong: 0, key: null, first: {}, txt: 0, note: 0, ask: 0, tip: 0 };
  var GD_T = [4, 8, 12];
  var TDONE = { // 'time' 一类的提示：按当前状态判断是否已经过了这一步
    1: function () { var c = leader(); return c.node && c.node.cell && c.node.cell[1] >= 3; },
    2: function () { var c = leader(); return c.node && c.node.cell && c.node.cell[0] <= 1 && c.node.cell[2] >= 5; },
    3: function () { var c = leader(); return c.node && c.node.cell && c.node.cell[2] >= 9; }
  };
  function gdStep() {
    if (!S.def || !S.world) return null;
    var hs = S.def.hints || [], h = hs[S.hintI]; if (!h) return null;
    var gd = (S.def.guide || []).filter(function (g) { return g[0] === h[1]; })[0] || null;
    return { h: h, gd: gd, key: S.idx + ':' + S.hintI };
  }
  function gdQuiet() {
    if (S.mode !== 'play') return true;
    if (S.ptr || S.orbit || S.orbAnim || S.camAnim || S.seamDrag || S.seamAnim || S.drag || S.scrub || S.fret) return true;
    if (S.beat > 0 || S.fills.length || S.hatOff && S.hatOff.t < 6.6) return true;
    if ($('say').classList.contains('on')) return true;
    if (C.some(function (c) { return c.on && (c.step || c.path.length || c.fade); })) return true;
    if (S.world.parts.some(function (p) { return p.anim; })) return true;
    if ($('levels').classList.contains('on')) return true;
    return false;
  }
  function gdText(st) { return st && st.h ? st.h[0] : ''; }
  function gdShow(t) { GD.txt = t ? 1 : 0; GD.note = 0; setHint(t || ''); }
  function gdReset(keepText) { GD.idle = 0; GD.st = 0; GD.wrong = 0; GD.ask = 0; if (!keepText && GD.txt) gdShow(''); }
  function gdOk() { gdReset(false); qgOk(); } // 做对一步：撤掉对应提示
  function gdBad(text, dur) { // 按原因纠错：立刻说清是哪里不对
    qgBad();
    GD.wrong++; if (text) { GD.txt = 0; GD.note = 1; setHint(text); var k = ++GD.nk; after(dur || 2.6, function () { if (GD.nk === k && GD.note) { GD.note = 0; if (S.mode === 'play') setHint(GD.st >= 3 ? gdText(gdStep()) : ''); if (GD.st >= 3) GD.txt = 1; } }); }
  }
  GD.nk = 0;
  function gdNote(text, dur) { // 旁白式的一句（立面、选色）：只在没有别的主提示时出现
    if (S.mode !== 'play') return; if (GD.txt || GD.note || GD.st >= 1) { GD.pend = [text, dur]; return; } GD.pend = null; GD.note = 1; setHint(text); var k = ++GD.nk;
    after(dur || 3, function () { if (GD.nk === k && GD.note) { GD.note = 0; setHint(''); } });
  }
  function gdTick(dt) {
    if (S.mode !== 'play' || !S.world) return;
    var hs = S.def.hints || [], h = hs[S.hintI];
    if (h && h[1] === 'time' && TDONE[S.idx] && TDONE[S.idx]()) { S.did.time = 1; S.hintI++; gdOk(); }
    while (hs[S.hintI] && S.did[hs[S.hintI][1]]) S.hintI++;
    var stp = gdStep(); if (!stp) { if (GD.txt) gdShow(''); GD.idle = 0; if (GD.pend && !GD.note) { var pd0 = GD.pend; GD.pend = null; gdNote(pd0[0], pd0[1]); } return; }
    if (stp.key !== GD.key) { GD.key = stp.key; gdReset(false); }
    if (gdQuiet() && !GD.ask) { GD.idle = Math.min(GD.idle, GD.st >= 1 ? GD_T[GD.st - 1] : 0); return; }
    GD.idle += dt;
    if (!GD.first[stp.key] && GD.idle > 0.9) { GD.first[stp.key] = 1; gdFirst(stp); }
    var T3 = S.def.seam ? 2.5 : GD_T[2]; // 镀金：按状态给一句话（拉火 → 趁热转 → 推回霜夜），不必等到卡住
    var st = GD.idle >= T3 || GD.wrong >= 2 ? 3 : GD.idle >= GD_T[1] ? 2 : GD.idle >= GD_T[0] ? 1 : 0;
    if (st > GD.st) {
      GD.st = st; HWE('guide', { st: st, text: st >= 3 ? NM(gdText(stp)) : '' });
      if (st === 1) AU.nudge(1);
      if (st === 2) { AU.nudge(2); if (!GD.tip && !GD.note) { GD.tip = 1; GD.note = 1; setHint('一时想不出，点右上角的灯笼，看一句提示'); var k = ++GD.nk; after(4.5, function () { if (GD.nk === k && GD.note) { GD.note = 0; setHint(''); } }); } }
      if (st === 3 && !GD.note) gdShow(gdText(stp));
    }
    if (GD.st >= 3 && !GD.txt && !GD.note) gdShow(gdText(stp));
    if (GD.pend && GD.st === 0 && !GD.txt && !GD.note && GD.idle > 1.2) { var pd = GD.pend; GD.pend = null; gdNote(pd[0], pd[1]); }
  }
  function gdAsk() { // 右上角的灯笼：看一句提示（同时演示一次方向）
    if (S.mode !== 'play') return;
    if (S.def.rite && window.RITE) { AU.ui(); RITE.ask(); return; } // 第十六版·释奠：说眼前这一仪要做的事
    var stp = gdStep(); AU.ui(); HAP('tap');
    if (!stp) { gdBad(S.won ? '' : '朝着发光的门走', 2.4); return; }
    GD.ask = 1; GD.idle = Math.max(GD.idle, GD_T[2]); GD.st = 3; GD.note = 0; gdShow(gdText(stp)); HWE('guide', { st: 3, ask: 1, text: NM(gdText(stp)) });
  }
  // —— 第一次遇到：让可操作物自己先动一次 ——
  var FM = []; // 正在播的「先动一次」
  function gdFirst(stp) {
    var gd = stp.gd; if (!gd) return;
    var ty = gd[1], tg = gd[2], p;
    if (gd[0] === 'view') { p = S.world.byId[tg]; if (p) FM.push({ k: 'glint', p: p, t: 0, dur: 1.4 }); AU.nudge(0); return; }
    if (ty === 'handle') { p = S.world.byId[tg]; if (!p) return; p.nudge = 0.0001; AU.nudge(0); if (p.def.wire) FM.push({ k: 'gap', p: p, t: 0, dur: 1.5 }); return; }
    if (ty === 'seam') { FM.push({ k: 'bead', t: 0, dur: 1.3, dir: tg > S.world.seam ? 1 : -1 }); AU.nudge(0); return; }
    if (ty === 'cell') { p = S.world.byId[tg]; if (p) FM.push({ k: 'wet', p: p, t: 0, dur: 1.6 }); AU.nudge(3); return; }
    if (ty === 'rough') { p = S.world.byId[tg]; if (p) { FM.push({ k: 'grit', p: p, t: 0, dur: 1.2 }); p.nodes.forEach(function (n) { burst(L.tPoint(p, p.val, [n.c[0], n.c[1] + 0.6, n.c[2]]), 3, '#bdb5a5', 0.8, 0.7, 1.5); }); } AU.nudge(0); return; }
    if (ty === 'node') { var n = S.world.nodes.filter(function (q) { return q.cell && q.cell[0] === tg[0] && q.cell[1] === tg[1] && q.cell[2] === tg[2]; })[0]; if (n) FM.push({ k: 'tile', n: n, t: 0, dur: 1.2 }); AU.nudge(0); return; }
    if (ty === 'char') { var c = C[tg]; if (c && c.on) { c.nod = 0.7; } return; }
  }
  function gdNudgeVal(p) { // 机关「先动一次」：轻轻转/推一下再回原位（只是样子）
    if (!p.nudge) return 0; var u = p.nudge / 0.8; if (u >= 1) { p.nudge = 0; return 0; }
    return Math.sin(u * Math.PI) * (p.kind === 'rot' ? 0.09 : 0.12) * (1 - 0.3 * u);
  }
  function gdTickFM(dt) {
    S.world && S.world.parts.forEach(function (p) { if (p.nudge) p.nudge += dt; });
    for (var i = FM.length - 1; i >= 0; i--) { FM[i].t += dt; if (FM[i].t >= FM[i].dur) FM.splice(i, 1); }
  }
  function cellQuad(p, n, y, inset) { // 丝格顶面（含转动）→ 屏幕四角
    var k = 0.5 - (inset || 0); return [[-k, -k], [k, -k], [k, k], [-k, k]].map(function (d) { return proj(L.tPoint(p, p.val, [n.c[0] + d[0], (y === undefined ? n.c[1] + 0.5 : y), n.c[2] + d[1]])); });
  }
  function pathQ(c, Q) { c.beginPath(); Q.forEach(function (q, i) { if (i) c.lineTo(q[0], q[1]); else c.moveTo(q[0], q[1]); }); c.closePath(); }
  function drawFM(c, t) {
    FM.forEach(function (f) {
      var u = f.t / f.dur, al = Math.sin(Math.PI * Math.min(1, u));
      if (f.k === 'wet') { // 第一格轻泛湿光：一道斜的高光从格面上滑过
        f.p.nodes.forEach(function (n) { var Q = cellQuad(f.p, n, undefined, 0.04); c.save(); pathQ(c, Q); c.clip(); var a = Q[0], b = Q[2], sx = a[0] + (b[0] - a[0]) * (u * 1.4 - 0.2), sy = a[1] + (b[1] - a[1]) * (u * 1.4 - 0.2), g = c.createLinearGradient(sx - 30, sy - 18, sx + 30, sy + 18);
          g.addColorStop(0, 'rgba(200,225,255,0)'); g.addColorStop(0.5, 'rgba(225,240,255,' + 0.42 * al + ')'); g.addColorStop(1, 'rgba(200,225,255,0)'); c.fillStyle = g; c.fillRect(Math.min(a[0], b[0]) - 80, Math.min(a[1], b[1]) - 80, Math.abs(b[0] - a[0]) + 160, Math.abs(b[1] - a[1]) + 160); c.restore(); });
      } else if (f.k === 'tile') { // 砖面轻轻一漾：一圈描边向外扩开
        var Q = cellQuad(f.n.part, f.n, f.n.stand[1] + 0.01, 0.06 - 0.12 * u); c.save(); c.strokeStyle = 'rgba(255,236,190,' + 0.75 * (1 - u) + ')'; c.lineWidth = 1.6; pathQ(c, Q); c.stroke(); c.restore();
      } else if (f.k === 'gap') { gapGhost(c, f.p, al, t); }
      else if (f.k === 'glint' || f.k === 'grit') {
        f.p.nodes.forEach(function (n) { var Q = cellQuad(f.p, n, undefined, 0.02); c.save(); c.strokeStyle = f.k === 'glint' ? 'rgba(235,242,255,' + 0.8 * al + ')' : 'rgba(230,220,200,' + 0.5 * al + ')'; c.lineWidth = 1.2; c.setLineDash([10, 400]); c.lineDashOffset = -u * 120; pathQ(c, Q); c.stroke(); c.restore(); });
      }
    });
  }
  // 缺口金丝：在该补上的那条边上亮一线冷白（只亮那一条，不填格）
  function gapGhost(c, w, al, t) {
    S.world.parts.forEach(function (p) {
      if (!p.glaze || p.filled || L.canFill(S.world, p)) return;
      p.glaze.need.forEach(function (nd) {
        if (nd[0] !== w.id || !w.def.wire) return; var wd = w.def.wire, pv = wd.at || w.pivot;
        var A = proj(L.tPoint(w, nd[1], [pv[0], pv[1] + 0.5, pv[2]])), B = proj(L.tPoint(w, nd[1], [pv[0] + wd.dir[0] * wd.len, pv[1] + 0.5, pv[2] + wd.dir[2] * wd.len]));
        c.save(); c.lineCap = 'round'; c.strokeStyle = 'rgba(236,244,255,' + 0.85 * al + ')'; c.lineWidth = 1.6; c.shadowColor = 'rgba(200,225,255,' + 0.8 * al + ')'; c.shadowBlur = 6; c.beginPath(); c.moveTo(A[0], A[1]); c.lineTo(B[0], B[1]); c.stroke(); c.restore();
      });
    });
    void t;
  }
  // —— 卡住时：4 秒描轮廓，8 秒演示方向 ——
  function drawGuide(c, t) {
    drawFM(c, t);
    if (S.mode !== 'play' || S.ptr || window.__noGuide) return;
    var stp = gdStep(); if (!stp || !stp.gd) return;
    if (S.def.seam && stp.gd[1] === 'handle') { var tp = S.world.byId[stp.gd[2]]; if (tp && tp.temper && L.warm(S.world, tp) && !tp.anim) { var hq = proj(handlePos(tp, tp.handles[0])), pvq = proj([tp.pivot[0], tp.pivot[1] + 0.35, tp.pivot[2]]), rr2 = Math.hypot(hq[0] - pvq[0], hq[1] - pvq[1]), a00 = Math.atan2(hq[1] - pvq[1], hq[0] - pvq[0]), sw2 = 0.9 + 0.25 * Math.sin(t * 2); c.save(); c.strokeStyle = 'rgba(255,236,190,0.8)'; c.lineWidth = 1.6; c.setLineDash([5, 4]); c.beginPath(); c.ellipse(pvq[0], pvq[1], rr2, rr2 * 0.58, 0, a00 + 0.15, a00 + 0.15 + sw2); c.stroke(); c.setLineDash([]); var ea = a00 + 0.15 + sw2, ex2 = pvq[0] + Math.cos(ea) * rr2, ey2 = pvq[1] + Math.sin(ea) * rr2 * 0.58; c.beginPath(); c.arc(ex2, ey2, 3, 0, 6.2832); c.fillStyle = 'rgba(255,236,190,0.9)'; c.fill(); c.restore(); } } // 受热后：转轴上出现弧形提示
    if (GD.st < 1) return;
    var gd = stp.gd, q = guideTarget(gd); if (!q) return;
    var col = S.pal.dark ? 'rgba(255,240,210,' : 'rgba(120,80,30,', r = Math.max(18, S.cam.ppu * 0.34), ty = gd[1];
    // 轮廓：目标本身描一圈（砖 / 丝格描边，机关和金珠是一圈环）
    if (ty === 'node' || ty === 'cell' || ty === 'rough') {
      var tgts = []; if (ty === 'node') { var n0 = S.world.nodes.filter(function (n) { return n.cell && n.cell.join() === gd[2].join(); })[0]; if (n0) tgts.push([n0.part, n0]); }
      else { var p0 = S.world.byId[gd[2]]; if (p0) p0.nodes.forEach(function (n) { tgts.push([p0, n]); }); }
      var k = 0.5 + 0.5 * Math.sin(t * 2.4);
      tgts.forEach(function (pn) { var Q = cellQuad(pn[0], pn[1], (pn[1].stand ? pn[1].stand[1] : pn[1].c[1] + 0.5) + 0.01, 0.05 - 0.03 * k); c.save(); c.lineJoin = 'round'; c.strokeStyle = 'rgba(20,14,10,' + (0.35 + 0.2 * k) + ')'; c.lineWidth = 4; pathQ(c, Q); c.stroke(); c.strokeStyle = col + (0.7 + 0.3 * k) + ')'; c.lineWidth = 2; c.setLineDash([7, 4]); c.lineDashOffset = -t * 14; pathQ(c, Q); c.stroke(); c.restore(); });
    } else ring(c, q[0], q[1], r, t, col);
    if (GD.st < 2) return;
    // 演示方向
    if (ty === 'handle') { c.save(); c.strokeStyle = col + '0.75)'; c.lineWidth = 1.5; var a0 = -2.2 + fract(t * 0.5) * 0.9; c.beginPath(); c.arc(q[0], q[1], r * 1.9, a0, a0 + 1.1); c.stroke(); var ex = q[0] + Math.cos(a0 + 1.1) * r * 1.9, ey = q[1] + Math.sin(a0 + 1.1) * r * 1.9, ta = a0 + 1.1 + Math.PI / 2; c.beginPath(); c.moveTo(ex - Math.cos(ta - 0.5) * 8, ey - Math.sin(ta - 0.5) * 8); c.lineTo(ex, ey); c.lineTo(ex - Math.cos(ta + 0.5) * 8, ey - Math.sin(ta + 0.5) * 8); c.stroke(); c.restore(); }
    if (gd[0] === 'view' && ty === 'align') { c.save(); c.strokeStyle = col + '0.75)'; c.lineWidth = 1.6; var k6 = fract(t * 0.6), x6 = q[0] + r * 1.4 + k6 * r * 3.2; c.beginPath(); c.moveTo(q[0] + r * 1.4, q[1]); c.lineTo(x6, q[1]); c.stroke(); c.beginPath(); c.moveTo(x6 - 7, q[1] - 6); c.lineTo(x6, q[1]); c.lineTo(x6 - 7, q[1] + 6); c.stroke(); c.restore(); } // 18.3：转到纯侧面是往右拖，演示箭头跟提示一致
    else if (gd[0] === 'view') { c.save(); c.strokeStyle = col + '0.75)'; c.lineWidth = 1.6; var k3 = fract(t * 0.6), y3 = q[1] + r * 2 + k3 * r * 3; c.beginPath(); c.moveTo(q[0], q[1] + r * 2); c.lineTo(q[0], y3); c.stroke(); c.beginPath(); c.moveTo(q[0] - 6, y3 - 7); c.lineTo(q[0], y3); c.lineTo(q[0] + 6, y3 - 7); c.stroke(); c.restore(); }
    if (ty === 'seam') { c.save(); c.strokeStyle = col + '0.75)'; c.lineWidth = 1.6; var dir = gd[2] > S.world.seam ? 1 : -1, k4 = fract(t * 0.6), x4 = q[0] + dir * (r * 1.4 + k4 * r * 3); c.beginPath(); c.moveTo(q[0] + dir * r * 1.4, q[1]); c.lineTo(x4, q[1]); c.stroke(); c.beginPath(); c.moveTo(x4 - dir * 7, q[1] - 6); c.lineTo(x4, q[1]); c.lineTo(x4 - dir * 7, q[1] + 6); c.stroke(); c.restore(); }
    if (ty === 'rough') { c.save(); c.strokeStyle = col + '0.75)'; c.lineWidth = 1.4; var ph2 = fract(t * 0.7); c.beginPath(); for (var i = 0; i <= 8; i++) { if (i / 8 > ph2 + 0.05) break; c.lineTo(q[0] - r * 1.6 + i * r * 0.4, q[1] + r * 1.4 + (i % 2 ? -6 : 6)); } c.stroke(); c.restore(); }
    if (ty === 'node' && C[0].on) { // 脚印：从领路人脚下点点走向目标
      var ld = leader(), n1 = S.world.nodes.filter(function (n) { return n.cell && n.cell.join() === gd[2].join(); })[0], pth = n1 && ld.node && L.path(ld.node, n1, blockedFor(ld.i));
      if (pth) { var pts = [ld.node].concat(pth), m = pts.length, ph3 = fract(t * 0.45) * (m + 1); c.save(); for (var j = 1; j < m; j++) { var a1 = Math.max(0, 1 - Math.abs(ph3 - j) / 1.6); if (a1 <= 0) continue; var sp = proj(pts[j].stand); c.fillStyle = col + (0.7 * a1) + ')'; c.beginPath(); c.ellipse(sp[0], sp[1], 3.2, 1.8, 0, 0, 6.2832); c.fill(); } c.restore(); }
    }
    if (ty === 'cell' || ty === 'char') { var k5 = fract(t * 0.8); c.save(); c.strokeStyle = col + (0.8 * (1 - k5)) + ')'; c.lineWidth = 1.4; c.beginPath(); c.arc(q[0], q[1], 4 + k5 * r, 0, 6.2832); c.stroke(); c.fillStyle = col + '0.85)'; c.beginPath(); c.arc(q[0], q[1], 3.2 * (1 - 0.4 * Math.abs(Math.sin(k5 * Math.PI))), 0, 6.2832); c.fill(); c.restore(); }
  }

  // ───────────── 帧 ─────────────
  function update(dt) {
    S.t += dt; tickVP(dt); qiTick(dt); facadeTick(dt);
    if (S.warpAnim) S.warpAnim = S.warpAnim.filter(function (a) { a.t += dt / 0.25; a.p.warpK = a.from + (a.to - a.from) * easeOut(clamp(a.t, 0, 1)); return a.t < 1; });
    if (S.world) S.world.parts.forEach(function (p) { if (p.hitT > 0) p.hitT = Math.max(0, p.hitT - dt); });
    if (S.mode === 'play' && !S.won && S.world && !S.def.rite) { S.winChk = (S.winChk || 0) + dt; if (S.winChk > 0.25) { S.winChk = 0; checkWin(); } } // 第十七版：每 0.25 秒兜底查一次通关
    if (S.vdHit > 0) S.vdHit = Math.max(0, S.vdHit - dt * 3.5); if (S.knockFx) S.knockFx.t += dt;
    var due = []; S.seq = S.seq.filter(function (s) { if (s.at <= S.t) { due.push(s); return false; } return true; });
    due.forEach(function (s) { s.fn(); });
    stageUpdate(dt); applyCine();
    if (!S.world || S.mode === 'open' || S.mode === 'fin' || S.mode === 'final') return;
    if (S.mode === 'card') { S.ga = 0; }
    if (S.mode === 'intro') { // 组装：金丝骨架先到，实体随后填满
      S.introT += dt / 1.6; S.ga = clamp((S.introT - 0.3) * 1.9, 0, 1); S.cam.intro = 0;
      if (S.introT >= 1) { S.mode = 'play'; S.ga = 1; S.guideIdle = 0; startTalk(); }
    }
    if (S.mode === 'play') S.guideIdle = (S.guideIdle || 0) + dt;
    if (S.beat > 0) S.beat -= dt;
    if (S.autoW) autoLeverTick(dt);
    var sv = S.def && S.def.side;
    if (sv && !S.camAnim && !S.sideOn && S.world.byId[sv.part].state === sv.at && !S.world.byId[sv.part].anim) { S.sideOn = 1; S.camAnim = { t: 0, dur: 2.6, y0: CAMA.yaw, p0: CAMA.pitch, y1: sv.yaw, p1: sv.pitch }; AU.turn(); C.forEach(function (c) { c.path = []; }); }
    if (S.camAnim) { var ca = S.camAnim; ca.t += dt / ca.dur; var ke = ease(clamp(ca.t, 0, 1)); setCam(ca.y0 + (ca.y1 - ca.y0) * ke, ca.p0 + (ca.p1 - ca.p0) * ke); fitCamera(); if (ca.t >= 1) { S.camAnim = null; S.beat = 0.4; S.home = { yaw: ca.y1, pitch: ca.p1 }; } }
    var fr = S.def && S.def.fret; // 第十七版·掐丝：走出回纹的那一刻，镜头升到正上方
    if (fr && !S.fretDone && S.mode === 'play' && C.some(function (c) { return Math.abs(c.pos[0] - fr.exit[0]) < 0.3 && Math.abs(c.pos[2] - fr.exit[2]) < 0.3; })) {
      S.fretDone = 1; S.fret = { t: 0 }; AU.gild && AU.gild(); HAP('top'); HWE('fret', {});
      fr.cells.forEach(function (q, i) { S.pulses.push({ p: [q[0], 0.7, q[1]], t: -0.5 - i * 0.07, dur: 1.1, col: '#ffe3a0' }); });
    }
    if (S.fret) { var ff = S.fret; ff.t += dt; var up = ease(clamp(ff.t / 1.5, 0, 1)) * (1 - ease(clamp((ff.t - 4.6) / 1.4, 0, 1)));
      setCam(S.home.yaw, S.home.pitch + (1.3 - S.home.pitch) * up); fitCamera();
      if (ff.t > 1.4 && !ff.said) { ff.said = 1; gdNote('一圈回纹——器口沿上那道金丝，就是这样一折一回掐出来的', 4); }
      if (ff.t >= 6) { S.fret = null; setCam(S.home.yaw, S.home.pitch); fitCamera(); } }
    var nv = S.def && S.def.negVase;
    if (nv && !S.negDone && S.world.byId[nv.part].state === nv.at && !S.world.byId[nv.part].anim) { S.negDone = 1; S.negVase = { t: 0 }; AU.negVase(); }
    if (S.negVase) { S.negVase.t += dt; if (S.negVase.t > 3.4) S.negVase = null; }
    if (S.vz.flash > 0) S.vz.flash = Math.max(0, S.vz.flash - dt * 0.45);
    if (S.flash > 0) S.flash -= dt * 1.5;
    if (S.fire > 0) S.fire = Math.max(0, S.fire - dt * 0.4);
    if (S.kilnAnim) { S.kilnAnim.t += dt; S.kilnLit = Math.min(1.6, 0.25 + S.kilnAnim.t * 0.6); if (S.kilnAnim.t > 0.4 && S.kilnAnim.t < 3 && Math.random() < 0.5 && S.kiln) burst(S.kiln.p, 2, '#ff9a4a', 1.4, 1.6, -0.8); }
    if (S.drag && !S.drag.on && !stepOn(S.drag.part) && S.ptr) { startDrag(S.drag.part, S.ptr.x0, S.ptr.y0); moveDrag(S.ptr.x, S.ptr.y); }
    S.world.parts.forEach(function (p) {
      if (p.shake > 0) p.shake -= dt;
      if (p.anim) { var a = p.anim; a.t += dt / a.dur; if (a.t >= 1) { p.val = a.to; finishPart(p); } else p.val = a.from + (a.to - a.from) * a.ez(a.t); }
    });
    updFills(dt); dragFeel(dt); updOrbit(dt); updSeam(dt);
    if (C[1].tremble > 0) C[1].tremble = Math.max(0, C[1].tremble - dt * 1.6);
    if (S.hatOff) S.hatOff.t += dt;
    syncFol(); updChar(C[0], dt); follower(dt); updChar(C[1], dt); syncFol(); charAnim(C[0], dt); charAnim(C[1], dt);
    S.halos.forEach(function (h) { var on = h.n.active ? 1 : 0; h.v += (on - h.v) * Math.min(1, dt * 6); });
    gdTick(dt); gdTickFM(dt); // 第十五版：不因计时结束跳到下一步
    if (window.RITE) RITE.tick(dt);
  }
  function lights() {
    var ls = [], t = S.t;
    if (C[0].on && C[0].vis > 0.05) ls.push({ p: lampPos(C[0]), c: [0.62, 0.42, 0.22], r: 1.5 });
    if (S.world) S.world.parts.forEach(function (p) { if (p.rough && p.hemT > 0) { var pc = partCenter(p), k = Math.min(1, p.hemT); ls.push({ p: [pc[0], pc[1] + 0.25, pc[2]], c: [0.3 * k, 0.45 * k, 0.75 * k], r: 1.9 }); } }); // 整段磨完：柔光映上衣摆
    if (S.kiln) { var f = S.kilnLit * (0.85 + 0.15 * Math.sin(t * 7.3) * Math.sin(t * 3.1)) + S.fire; ls.push({ p: S.kiln.p, c: [1.0 * f, 0.45 * f, 0.18 * f], r: 6.5 }); }
    if (window.RITE) RITE.lights(ls, t);
    S.doors.forEach(function (d) { if (ls.length < 5) ls.push({ p: L.tPoint(d.part, d.part.val, [d.p[0], d.p[1] + 0.6, d.p[2] + 0.3]), c: [0.7, 0.55, 0.25], r: 2.6 }); });
    S.pulses.forEach(function (pu) { if (ls.length < 6 && pu.t > 0) ls.push({ p: pu.p, c: mulc(hex(pu.col), 0.9 * (1 - pu.t)), r: 3.5 }); });
    return ls;
  }
  // 第十八版 · 角色是一个带透明边缘的完整画面。移动、碰撞、灯光仍跟随原来的世界坐标。
  function heroPoint(c, h) {
    var p = c.foot || c.pos;
    return proj([p[0], p[1] + h, p[2]]);
  }
  function placeHeroes() {
    C.forEach(function (c) {
      if (!c.on || c.hidden) { c.foot = null; return; }
      var p = c.pos.slice(), st = c.step, jitter = c.tremble * 0.03;
      if (c.off2) { var u = ease(c.off2.k); p[0] += c.off2.v[0] * u; p[2] += c.off2.v[1] * u; }
      if (st && st.pass) {
        var dx = st.p1[0] - st.p0[0], dz = st.p1[2] - st.p0[2];
        var bend = 0.35 * Math.sin(Math.PI * st.t) / (Math.hypot(dx, dz) || 1);
        p[0] += dz * bend; p[2] -= dx * bend;
      }
      p[0] += Math.sin(S.t * 53) * jitter; p[2] += Math.cos(S.t * 47) * jitter;
      if (steadyHold()) p[2] += Math.min(0.25, Math.max(0, S.world.byId.lv.def.lever.from[2] - p[2] - 0.25));
      c.foot = p;
    });
    // 兼顾机关移动、同格重聚和脚步先后。只修正实际落脚点，不改解谜路径。
    var a = C[0].foot, b = C[1].foot;
    if (!a || !b || !C[0].vis || !C[1].vis || Math.abs(b[1] - a[1]) > 0.55) return;
    var x = b[0] - a[0], z = b[2] - a[2], d = Math.hypot(x, z);
    if (d >= 0.65) return;
    var push = (0.65 - d) / 2, ux = d > 0.001 ? x / d : RX[0], uz = d > 0.001 ? z / d : RX[2];
    a[0] -= push * ux; a[2] -= push * uz; b[0] += push * ux; b[2] += push * uz;
  }
  function heroAction(c, opt) {
    // 连续步之间保留交替落脚的相位，避免到每个格心时闪回站姿。
    var walk = c.ovr ? c.ovr.walk : c.step || c.path.length && canWalk();
    if (!c.i) {
      if (c.raised) { opt.phase = Math.min(0.999, c.liftTime / 1.15); return 'raise'; }
      if (c.offering > 0) { opt.phase = 1 - c.offering / c.offerDur; return 'offer'; }
      if (S.hatOff && S.hatOff.t < 6.5) {
        opt.phase = Math.min(0.999, S.hatOff.t / 1.4); return 'hatOff';
      }
      if (steadyHold()) { opt.phase = 0.62; return 'lever'; }
    } else {
      if (c.wave > 0) { opt.phase = fract((1 - c.wave) * 2); return 'wave'; }
      if (!walk && (masterBusy(c) || c.tremble > 0)) { if (steadyHold()) opt.phase = 0.22 + 0.55 * S.world.byId.lv.val; return 'lever'; }
    }
    var hat = !c.i && S.hat && !S.hatOff;
    if (walk) {
      if (!c.ovr) opt.phase = fract((c.stride + (c.step ? c.step.t : 0) + (c.i ? 0.14 : 0)) / 2);
      else opt.phase = fract(c.ovr.stride);
      return hat ? 'hatWalk' : (c.ovr || (c.step && c.step.stair)) ? 'climb' : 'walk';
    }
    if (hat) return 'hatIdle';
    if (!c.i && c.cheer > 0 && !S.def.rite) { opt.phase = 1 - c.cheer / 1.2; return 'cheer'; }
    if (c.i && c.reach > 0) { opt.phase = 1 - c.reach / 0.9; return S.idx === 0 ? 'ore' : 'reach'; }
    if (c.nod > 0) { opt.phase = 1 - c.nod / 0.7; return S.def.feel === 'hammer' ? 'hammer' : 'nod'; }
    var delta = Math.abs(Math.atan2(Math.sin(c.faceT-c.face), Math.cos(c.faceT-c.face)));
    if (delta > 0.12) { opt.phase = clamp(0.89 - delta / Math.PI * 0.75, 0.2, 0.87); return 'turn'; }
    return 'idle';
  }
  function charList(list, c) {
    if (!c.foot || c.vis <= 0.01) return;
    var p = c.foot.slice(), opt = { alpha: c.vis, groundY: p[1], time: S.t, cam: [RX, UY, VZ] };
    opt.stair = !!(c.ovr && c.ovr.stair || c.step && c.step.stair);
    if (!c.i) opt.belt = S.belt;
    p[1] += c.hop || 0;
    c.action = heroAction(c, opt);
    var h = c.i ? 0.97 : c.action === 'hatIdle' || c.action === 'hatWalk' ? 1.13 : 1.06;
    var info = window.CQActors.add(list, c.i ? 'master' : 'alan', c.action, p, faceOf(c), h, opt);
    if (!c.i) {
      c.lanP = info && info.lamp || null;
      c.lanP = lampPos(c);
      c.lanG = [c.lanP[0], c.foot[1] + 0.025, c.lanP[2]];
    }
  }
  function groundEll(cx, y, cz, r) { // 地面上半径 r 的圆 → 屏幕上的仿射（正交相机下圆投成椭圆）
    var o = proj([cx, y, cz]), ax = proj([cx + r, y, cz]), az = proj([cx, y, cz + r]);
    return [ax[0] - o[0], ax[1] - o[1], az[0] - o[0], az[1] - o[1], o[0], o[1]];
  }
  function ellFill(m, stops, alpha) {
    fx.save(); fx.transform(m[0], m[1], m[2], m[3], m[4], m[5]);
    var g = fx.createRadialGradient(0, 0, 0, 0, 0, 1); stops.forEach(function (q) { g.addColorStop(q[0], q[1]); });
    fx.globalAlpha = alpha; fx.fillStyle = g; fx.beginPath(); fx.arc(0, 0, 1, 0, 6.2832); fx.fill(); fx.restore();
  }
  function lanternGlow(c, t, ppu) { // 灯罩的暖光 + 落到脚边的一小片光
    var lp = lampPos(c), s = proj(lp), fl = 0.94 + 0.06 * Math.sin(t * 2.1) * Math.sin(t * 3.7), both = S.poolBoth || 0;
    glowDot(s[0], s[1], ppu * 0.34 * fl, '#ffd9a0', 0.26);
    var gy = c.lanG ? c.lanG[1] : c.pos[1] + 0.025, gx = lp[0], gz = lp[2];
    if (both > 0 && C[1].on) { gx += (C[1].pos[0] - gx) * 0.5 * both; gz += (C[1].pos[2] - gz) * 0.5 * both; }
    var m = groundEll(gx, gy, gz, 0.95 + 0.35 * both);
    ellFill(m, [[0, 'rgba(255,196,120,0.32)'], [0.45, 'rgba(255,170,90,0.12)'], [1, 'rgba(255,150,70,0)']], fl * (0.85 + 0.15 * both) * S.ga);
  }
  function charAnim(c, dt) {
    if (!c.on) return;
    if (c.wave > 0) c.wave = Math.max(0, c.wave - dt / 2.4);
    if (c.offering > 0) c.offering = Math.max(0, c.offering - dt);
    if (c.raised) c.liftTime += dt;
    if (c.off2) {
      if (c.step) { c.off2.k -= dt / 0.2; if (c.off2.k <= 0) c.off2 = null; }
      else { c.off2.t += dt; if (c.off2.t > c.off2.d) c.off2.k = Math.min(1, c.off2.k + dt / 0.7); }
    }
    if (c.i === 0) { if (S.poolBothT > 0) { S.poolBothT -= dt; if (S.poolBothT <= 0) S.poolBothT = -1; } var pbT = S.poolBothT === -1 && !c.step && C[1].on && Math.hypot(C[1].pos[0] - c.pos[0], C[1].pos[2] - c.pos[2]) < 1.6 ? 1 : 0; S.poolBoth = (S.poolBoth || 0) + (pbT - (S.poolBoth || 0)) * Math.min(1, dt * 1.5); }
    if (c.i === 1 && S.duo === 'follow' && S.lead === 1 && !c.step && !c.path.length && C[0].on && !C[0].hidden && (C[0].step || C[0].path.length || C[0].fade) && Math.hypot(C[0].pos[0] - c.pos[0], C[0].pos[2] - c.pos[2]) > 0.9) c.faceT = Math.atan2(C[0].pos[0] - c.pos[0], C[0].pos[2] - c.pos[2]); // 师傅走在前头，停半步回身等阿蓝
    if (steadyHold()) { var lvd = S.world.byId.lv.def.lever, lx2 = clamp(c.pos[0], lvd.from[0], lvd.to[0]), lz2 = lvd.from[2]; c.faceT = Math.atan2(lx2 - c.pos[0], lz2 - c.pos[2]); }
    if (c.nod > 0) c.nod = Math.max(0, c.nod - dt); if (c.reach > 0) c.reach = Math.max(0, c.reach - dt);
  }
  function steadyHold() { // 终章：两人都在杆边扶住
    if (!S.def || !S.def.reunite || !S.met || !S.world) return false; var lv = S.world.byId.lv; if (!lv || !lv.steady) return false;
    return L.steadyOK(S.world, lv) && !C[0].step && !C[1].step && C[1].node && C[1].node.cell && C[1].node.cell.join() === lv.steady.m.join();
  }
  function masterBusy(c) {
    if (c.i !== 1) return false;
    if (c.pull > 0.2) return true;
    var d = S.drag; if (d && d.on && d.part && (d.part.def.master || (c.node && c.node.part === d.part))) return true;
    if (S.def && S.def.reunite && S.world) { var lv = S.world.byId.lv; if (lv && (lv.anim || steadyHold())) return true; }
    return false;
  }
  function renderStack() {
    var pal = S.pal, st = S.stackT || 0, ppu = Math.min(H * 0.72 / (SH + 1.2), W * 0.86 / 6.4) * (1.25 - 0.25 * ease(clamp(st / 8, 0, 1)));
    var c = [0, SH * 0.5, 0], up = (S.mode === 'final' ? -H * 0.1 : 0);
    var ls = [{ p: [2.6, SH * 0.66, 3], c: [0.9, 0.6, 0.3], r: 9 }, { p: [-3, SH * 0.3, 2], c: [0.3, 0.5, 0.9], r: 8 }, { p: [0, SH + 1.5, 0], c: [1, 0.85, 0.5], r: 7 }];
    R.frame({ cam: [RX, UY, VZ], center: c, sx: 2 * ppu / W, sy: 2 * ppu / H, offY: -2 * up / H, key: [-0.45, 0.8, 0.4], keyC: hex(pal.keyC), sky: mulc(hex(pal.mist), 0.75), gnd: [0.28, 0.2, 0.16],
      fogC: hex(pal.fog), fog: [-2, 1.2, -4, -0.6], lights: ls, time: S.t, ga: 1, ext: 9, shadows: true }, stackList(st));
    if (S.flash > 0) { fx.fillStyle = 'rgba(255,240,210,' + S.flash * 0.4 + ')'; fx.fillRect(0, 0, W, H); }
  }
  // ═════════ 第十四版：立面——矿壁选色、铜柱器影、铜壁花地、透亮井壁 ═════════
  // 器形（骨）照旧由这一程的手迹长出来；颜色和花地（皮与纹）改由玩家在墙上挑：
  //   一 · 寻矿：脚下矿台背后的岩壁里藏着三道矿脉，转开视角才看得全；矿台边沿冒出三簇矿晶，轻点一簇收作「色样」→ 主釉色
  //   四 · 点蓝：铜壁上嵌着三块花地色样，轻点一块 → 这一章往后的丝格按它点（地色 / 花色）
  //   二 · 制胎：天窗斜光打在铜柱上，墙上的器影随着这一程的手迹撑开、收腰
  //   六 · 磨光：两段残阶磨得越亮，背后那两面冷灰井壁就越透——先下半截泛出釉光，再整面亮起缠枝莲金丝、斜光一道道扫过
  // 都不改路、不改解法；不点就用默认（松石蓝 · 松石地彩莲，就是那堂五供的本色），照样通关。
  // 第十七版：釉色全部取自五供实拍——松石蓝地、宝蓝勾叶、珊瑚红莲瓣、粉红蕉叶地、黄白莲心、草绿叶、鎏金口足（WG）。
  var WG = { tq: '#36a39d', bl: '#24478f', co: '#cf5a40', pk: '#e7a79c', ye: '#e9c34e', wh: '#f4ecdb', gr: '#3f7d4c', au: '#c9a256' };
  var WG_NAMES = [['松石蓝', WG.tq], ['宝蓝', WG.bl], ['珊瑚红', WG.co], ['粉红', WG.pk], ['明黄', WG.ye], ['月白', WG.wh], ['草绿', WG.gr]];
  var ORES = [{ id: 'turq', name: '松石蓝', ch: '松石', c: WG.tq }, { id: 'lapis', name: '宝蓝', ch: '宝蓝', c: WG.bl }, { id: 'coral', name: '珊瑚红', ch: '珊瑚', c: WG.co }];
  var GLZS = [{ id: 'multi', fmt: '{c}地彩莲' }, { id: 'ground', fmt: '{c}地白莲' }, { id: 'flower', fmt: '白地{c}莲' }];
  var CREAM = '#f0e6cf';
  function oreOf(id) { id = id || save.oreColor; return ORES.filter(function (o) { return o.id === id; })[0] || ORES[0]; }
  function glzOf(id) { id = id || save.glazeStyle; return GLZS.filter(function (g) { return g.id === id; })[0] || GLZS[0]; }
  function glzName(g, o) { return (g || glzOf()).fmt.replace('{c}', (o || oreOf()).ch); }
  function hx(c) { return '#' + c.map(function (v) { var s = Math.round(clamp(v, 0, 1) * 255).toString(16); return s.length < 2 ? '0' + s : s; }).join(''); }
  function mixH(a, b, t) { return hx(mixc(hex(a), hex(b), t)); }
  function craft(oid, gid) { // 这一程的釉色：main 主色（矿色）、ground 地、flower 花、flower2 花心
    var o = oreOf(oid), g = glzOf(gid), m = o.c, acc = o.id === 'coral' ? [WG.tq, WG.ye] : [WG.co, WG.ye];
    return { ore: o, glz: g, main: m, deep: mixH(m, '#0a1024', 0.58), light: mixH(m, '#ffffff', 0.3),
      ground: g.id === 'flower' ? CREAM : m, ground2: g.id === 'flower' ? mixH(CREAM, '#e8d2a8', 0.45) : mixH(m, '#ffffff', 0.16),
      flower: g.id === 'flower' ? m : g.id === 'multi' ? acc[0] : CREAM, flower2: g.id === 'multi' ? acc[1] : g.id === 'flower' ? mixH(m, '#0a1024', 0.25) : '#f6d98a',
      heads: g.id === 'multi' ? (o.id === 'coral' ? [WG.tq, WG.ye, WG.wh, WG.bl] : [WG.co, WG.ye, WG.wh, WG.pk]) : null, leaf: o.id === 'turq' ? WG.bl : o.id === 'lapis' ? WG.gr : WG.bl };
  }
  function lvEn(i, pal) { // 第 i 章里 en / en2 两种釉的实际颜色（寻矿之后带上矿色；点蓝起按花地）
    pal = pal || LEVELS[i].pal; var k = craft();
    if (!save.oreColor || (i < 1 && !save.orePick)) return { en: pal.en, en2: pal.en2 };
    if (i < 1) return { en: mixH(pal.en, k.main, 0.6), en2: k.main };                    // 寻矿：选了矿脉，矿脉踏板与升起的矿脉就换成那种色
    if (i === 5) return { en: k.main, en2: k.light };                                        // 磨光：磨出来的是宝石，按矿色
    if (i < 3 || (i === 3 && !save.glazeStyle)) return { en: mixH(pal.en, k.main, 0.72), en2: pal.en2 };
    return { en: k.ground, en2: k.ground2 };
  }
  function craftPal() { // loadLevel 建好 S.pc 之后调用；选色之后也调用（再重建部件）
    var i = S.idx, e = lvEn(i, S.def.pal); S.pc.en = hex(e.en); S.pc.en2 = hex(e.en2);
  }
  function craftLine() { // 终章与分享卡上的一句工艺归因（只说真的：点过才说「择」「取」）
    var o = oreOf(), F2 = FORM || FORMS[0];
    return (save.orePick ? '于矿壁择' + o.name : '矿料用了常备的' + o.name) + '、' + (save.glazePick ? '于铜壁取' + glzName() : '花地依老样子点了' + glzName()) + '，随步履成' + F2.name;
  }
  function rebuildParts() {
    S.parts.forEach(function (m) { ['main', 'en', 'wire', 'rough', 'fl'].forEach(function (q) { R.free(m[q]); }); if (m.part && m.part.warpCells) m.part.warpCells.forEach(function (w) { R.free(w.m); }); });
    var dp = S.doorPanels.length, dr = S.doors.length; S.parts = [];
    S.world.parts.forEach(function (p) { var ms = buildPart(p); ms.part = p; S.parts.push(ms); });
    S.doorPanels.length = dp; S.doors.length = dr; // 门的发光面在 loadLevel 里已经建过，别重复
  }
  function freeFacades() { (S.fac || []).forEach(function (f) { (f.meshes || []).forEach(function (m) { R.free(m); }); }); S.fac = []; }
  // 在一面竖墙上铺几何：face = { ax:'x'|'z', at: 墙面坐标, sgn: 法线方向 ±1 }；(u, v) = (沿墙的另一水平轴, y)
  function wallPt(f, u, v, off) { var d = f.at + f.sgn * (off || 0.012); return f.ax === 'x' ? [d, v, u] : [u, v, d]; }
  function wallN(f) { return f.ax === 'x' ? [f.sgn, 0, 0] : [0, 0, f.sgn]; }
  function wallQuad(g, f, u0, v0, u1, v1, col, off) { var n = wallN(f), a = wallPt(f, u0, v0, off), b = wallPt(f, u1, v0, off), c2 = wallPt(f, u1, v1, off), d = wallPt(f, u0, v1, off); if ((f.ax === 'x') === (f.sgn > 0)) g.quad(a, d, c2, b, n, col); else g.quad(a, b, c2, d, n, col); }
  function wallPoly(g, f, pts, col, off) { var n = wallN(f), P = pts.map(function (q) { return wallPt(f, q[0], q[1], off); }), flip = (f.ax === 'x') === (f.sgn > 0); for (var i = 1; i < P.length - 1; i++) { if (flip) g.tri(P[0], P[i + 1], P[i], n, col); else g.tri(P[0], P[i], P[i + 1], n, col); } }
  function wallLine(g, f, pts, w, col, off) { // 折线 → 墙面上的细条（金丝、矿脉）
    for (var i = 1; i < pts.length; i++) { var a = pts[i - 1], b = pts[i], du = b[0] - a[0], dv = b[1] - a[1], L2 = Math.hypot(du, dv) || 1, nu = -dv / L2 * w / 2, nv = du / L2 * w / 2;
      wallPoly(g, f, [[a[0] + nu, a[1] + nv], [b[0] + nu, b[1] + nv], [b[0] - nu, b[1] - nv], [a[0] - nu, a[1] - nv]], col, off); }
  }
  function ellipsePts(cu, cv, ru, rv, n, a0) { var o = []; for (var i = 0; i < n; i++) { var a = (a0 || 0) + i / n * 6.2832; o.push([cu + Math.cos(a) * ru, cv + Math.sin(a) * rv]); } return o; }
  function scrPick(pts3, x, y, pad) { // 3D 多边形投到屏幕后，点是否落在里面（外扩 pad 像素）
    var P = pts3.map(proj), cx = 0, cy = 0; P.forEach(function (q) { cx += q[0]; cy += q[1]; }); cx /= P.length; cy /= P.length;
    var inside = false; for (var i = 0, j = P.length - 1; i < P.length; j = i++) { var xi = P[i][0] + Math.sign(P[i][0] - cx) * pad, yi = P[i][1] + Math.sign(P[i][1] - cy) * pad, xj = P[j][0] + Math.sign(P[j][0] - cx) * pad, yj = P[j][1] + Math.sign(P[j][1] - cy) * pad; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside; }
    return inside;
  }
  function facing(nrm) { return nrm[0] * VZ[0] + nrm[1] * VZ[1] + nrm[2] * VZ[2]; } // 墙面朝镜头的程度（>0 看得见）

  // —— 一 · 寻矿：三道矿脉 + 三簇矿晶 ——
  var VEIN_FACE = { ax: 'z', at: 3.5, sgn: -1 }, VEIN_X = [4.05, 5.0, 5.95];
  function buildVeins() {
    var f = { kind: 'ore', meshes: [], items: [] }, rn = rnd(7);
    ORES.forEach(function (o, i) {
      var g = new G.Geo(), gc = new G.Geo(), col = hex(o.c), core = mixc(col, [1, 1, 1], 0.55), pts = [], x = VEIN_X[i], y;
      for (y = -5.6; y < 0.3; y += 0.42 + rn() * 0.2) { pts.push([x + (rn() - 0.5) * 0.42, y]); } pts.push([x + (rn() - 0.5) * 0.2, 0.38]);
      g.m = 6; g.e = 1; wallLine(g, VEIN_FACE, pts, 0.15, mulc(col, 0.8), 0.014); wallLine(g, VEIN_FACE, pts, 0.055, core, 0.02);
      for (var k = 0; k < pts.length - 1; k += 2) { var p = pts[k]; g.m = 3; g.e = 0.6; var w3 = wallPt(VEIN_FACE, p[0] + 0.08, p[1], 0.02); g.frustum(w3[0], w3[1] - 0.06, w3[2] - 0.04, 0.05, 0, 0.16, col); }
      // 矿台边沿冒出来的一簇矿晶（默认视角里看得见的那一点微光；点它就选这道矿脉）
      gc.m = 3; gc.e = 0.5; var top = pts[pts.length - 1], cx = top[0], cz = 3.44;
      for (var j = 0; j < 4; j++) gc.frustum(cx + (j - 1.5) * 0.07, 0.36, cz - (j % 2) * 0.05, 0.045, 0, 0.2 + (j % 3) * 0.08, j % 2 ? col : core);
      f.items.push({ ore: o, vein: R.mesh(g), cry: R.mesh(gc), at: [cx, 0.55, cz], pick: [[cx - 0.2, 0.52, cz], [cx + 0.2, 0.52, cz], [cx + 0.2, 0.92, cz], [cx - 0.2, 0.92, cz]] });
      f.meshes.push(f.items[i].vein, f.items[i].cry);
    });
    f.draw = function (list, t) {
      var picked = save.orePick ? save.oreColor : null, seen = S.oreSeen;
      f.items.forEach(function (it, i) {
        var on = !picked || picked === it.ore.id, pulse = 0.5 + 0.5 * Math.sin(t * 2.2 + i * 2.1);
        list.push({ m: it.vein, model: M.id(), o: { alpha: on ? 0.95 : 0.35, emis: on && picked ? 0.25 : 0, noShadow: true } });
        list.push({ m: it.cry, model: M.id(), o: { alpha: on ? 1 : 0.5, emis: (seen ? 0.35 + 0.35 * pulse : 0.12 + 0.12 * pulse) * (on ? 1 : 0.4) + (picked === it.ore.id ? 0.4 : 0), noShadow: true } });
      });
    };
    f.fx = function (t, ppu) { // 矿台边沿那三簇矿晶的微光：没发现时只是一点点，发现之后呼吸着亮
      if (!atHome()) return; var picked = save.orePick ? save.oreColor : null;
      fx.globalCompositeOperation = 'lighter';
      f.items.forEach(function (it, i) { var s = proj([it.at[0], 0.62, it.at[2]]), p2 = 0.5 + 0.5 * Math.sin(t * 2.2 + i * 2.1), on = !picked || picked === it.ore.id, a = (S.oreSeen ? 0.35 + 0.3 * p2 : 0.12 + 0.12 * p2) * (on ? 1 : 0.35) + (picked === it.ore.id ? 0.25 : 0); glowDot(s[0], s[1], ppu * (0.42 + 0.12 * p2), it.ore.c, a); });
      fx.globalCompositeOperation = 'source-over';
    };
    f.idle = 0;
    f.tick = function (dt) { // 转开视角、看见了那面岩壁：算「发现」
      if (S.mode === 'play' && !S.oreSeen && !save.orePick) { f.idle += dt; if (f.idle > 10 && !S.did.oreTip && !S.orbit && !S.drag) { S.did.oreTip = 1; gdNote('按住空白处往左拖，转到矿台背后——岩壁里好像有光', 4.5); } }
      if (S.oreSeen && !S.orbit && S.did.oreSeen === 1 && atHome() && S.mode === 'play') { S.did.oreSeen = 2; if (!save.orePick || !S.orePickedHere) { gdNote('岩壁里三道矿脉：松石蓝、宝蓝、珊瑚红——都是那堂五供上的釉色。轻点矿台边沿的一簇矿晶，收作色样', 5); } }
      if (S.oreSeen || !S.orbit || S.mode !== 'play') return;
      if (facing([0, 0, -1]) > 0.18) { S.oreSeen = 1; var qq = qg(); if (qq.oreT < 0 && qq.t0[0]) qq.oreT = qgNow() - qq.t0[0]; AU.vein(); HAP('top'); S.did.oreSeen = 1; f.items.forEach(function (it) { S.pulses.push({ p: it.at.slice(), t: -0.1, dur: 1.4, col: it.ore.c }); }); }
    };
    f.tap = function (x, y) {
      for (var i = 0; i < f.items.length; i++) { var it = f.items[i]; if (scrPick(it.pick, x, y, 0.08 * S.cam.ppu)) { chooseOre(it.ore.id, it); return true; } }
      return false;
    };
    return f;
  }
  function chooseOre(id, it) {
    var o = oreOf(id), first = !save.orePick;
    save.oreColor = o.id; save.orePick = 1; S.orePickedHere = 1; persist(); FINPAT = null;
    craftPal(); rebuildParts();
    if (C[1].on && !C[1].step) {
      C[1].reach = 0.9;
      C[1].faceT = Math.atan2(C[0].pos[0] - C[1].pos[0], C[0].pos[2] - C[1].pos[2]);
      after(0.48, function () { if (!C[0].step) C[0].nod = 0.7; });
    }
    AU.pick(ORES.indexOf(o)); HAP('fill'); burst(it.at, 26, o.c, 1.6, 1.1, -0.4); S.pulses.push({ p: it.at.slice(), t: -0.05, dur: 1.2, col: o.c });
    gdNote('收了一块「' + o.name + '」作色样' + (first ? '——这一程的釉地，就从这个颜色起' : ''), 2.8);
    HWE('pick', { kind: 'ore', id: o.id, name: o.name, col: o.c });
  }

  // —— 二 · 制胎：天窗斜光里的器影（铜柱 +x 立面） ——
  var SHADOW_FACE = { ax: 'x', at: 6.5, sgn: 1 }, SHADOW_C = [6.0, 0.0], SHADOW_H = 2.7;
  function buildShadow() { // 第十五版：天窗先在铜柱上投一片光（看得见铜的锤纹），器物再遮去一块——影随高度由实到松
    var sdf = S.def && S.def.shadow; SHADOW_FACE = sdf ? sdf.face : { ax: 'x', at: 6.5, sgn: 1 }; SHADOW_C = sdf ? sdf.c : [6.0, 0.0]; SHADOW_H = sdf && sdf.h || 2.7; // 第十七版：投影墙由关卡指定（制胎换回第九版布局，投在后墙上）
    var f = { kind: 'shadow', meshes: [], v: -1, sil: [], t0: 0, kx: 0, kv: 0 }, sk = 0.22, cu0 = SHADOW_C[0], cv0 = SHADOW_C[1], ww = 2.1, wh = 3.3;
    var hn = function (u, v) { // 锤纹：一格格浅浅的凹面（值噪声 + 圆斑）
      var a = Math.sin(u * 9.1 + Math.sin(v * 3.3) * 1.7) * Math.sin(v * 8.7 + Math.sin(u * 2.9) * 2.1), b = Math.sin((u + 0.7 * v) * 14.3 + Math.sin(v * 5.1)) * Math.sin((u - 0.6 * v) * 12.9);
      return 0.5 + 0.26 * a + 0.14 * b;
    };
    var winD = function (u, v) { // 到窗形边界的有向距离（里负外正）
      var r = ww / 2, y0 = cv0 - wh / 2, y1 = cv0 + wh / 2 - r, du = u - (cu0 + sk * (v - cv0));
      var side = Math.abs(du) - r, bot = y0 - v; if (v > y1) return Math.max(Math.hypot(du, v - y1) - r, bot);
      return Math.max(side, bot);
    };
    // 第十七版·二：光斑改成竖椭圆——靠上的边缘实、其余几边虚，中心略亮（参考团队给的效果图）
    var EA = ww * 0.55, EB = wh * 0.52, EC = cv0 - 0.08;
    var lit = function (u, v) {
      var du = u - (cu0 + sk * (v - EC)), dv = v - EC, d = Math.hypot(du / EA, dv / EB), sn = d > 1e-4 ? (dv / EB) / d : 0;
      var w = 0.05 + 0.4 * Math.pow((1 - sn) / 2, 1.3), edge = 1 - smooth(1 - w * 0.6, 1 + w, d);
      return edge * (0.72 + 0.28 * (1 - Math.min(1, d * d)) + 0.08 * clamp(dv / EB, -1, 1));
    };
    void winD;
    function smooth(a, b, x) { var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
    (function () { // 窗光：一张细网格，加色叠在铜壁上（铜壁自己的锤纹与铜绿照样透出来）
      var g = new G.Geo(), st = 0.05, U0 = cu0 - 2.1, U1 = cu0 + 2.1, V0 = cv0 - wh / 2 - 0.75, V1 = cv0 + wh / 2 + 0.25;
      g.m = 6;
      for (var u = U0; u < U1; u += st) for (var v = V0; v < V1; v += st) {
        var l0 = lit(u, v), l1 = lit(u + st, v), l2 = lit(u + st, v + st), l3 = lit(u, v + st); if (l0 + l1 + l2 + l3 < 0.01) continue;
        var col = function (uu, vv, l) { var h = hn(uu, vv), k = l * (0.93 + 0.12 * h), top = clamp((vv - cv0 + wh / 2) / wh, 0, 1); return [k * (1.0 - 0.06 * top), k * (0.7 + 0.04 * top), k * (0.42 + 0.06 * top)]; };
        var n = wallN(SHADOW_FACE), A = wallPt(SHADOW_FACE, u, v, 0.012), B = wallPt(SHADOW_FACE, u + st, v, 0.012), Cc = wallPt(SHADOW_FACE, u + st, v + st, 0.012), D = wallPt(SHADOW_FACE, u, v + st, 0.012);
        var c0 = col(u, v, l0), c1 = col(u + st, v, l1), c2 = col(u + st, v + st, l2), c3 = col(u, v + st, l3);
        g.v(A, n, c0); g.v(B, n, c1); g.v(Cc, n, c2); g.v(A, n, c0); g.v(Cc, n, c2); g.v(D, n, c3);
      }
      f.light = R.mesh(g); f.meshes.push(f.light);
    })();
    f.rebuild = function () { // 器影：五层由小到大的剪影叠起来，层与层的差距随高度变大 → 器足处实、器口处松
      f.sil.forEach(function (m) { R.free(m); f.meshes.splice(f.meshes.indexOf(m), 1); }); f.sil = [];
      var P = VP, h = SHADOW_H * 0.8 * Math.min(1, VFIT * 1.1), v0 = cv0 - 1.38, N = 64;
      f.base = [cu0 + sk * (v0 - cv0), v0];
      for (var j = 0; j < 7; j++) {
        var g = new G.Geo(), row = [], sp = (j - 3) / 3; g.m = 6; g.e = 1;
        for (var i = 0; i <= N; i++) { var y = i / N, pen = 0.008 + 0.1 * y, r = Math.max(0, profAt(P, y) * h * 0.5 + pen * sp), v = v0 + y * h + (i === N ? pen * sp * 0.8 : 0); row.push([r, v]); }
        var X = function (r, v) { return cu0 + r + sk * (v - cv0); };
        for (i = 0; i < N; i++) { var a = row[i], b = row[i + 1]; if (a[0] <= 0 && b[0] <= 0) continue; wallPoly(g, SHADOW_FACE, [[X(-a[0], a[1]), a[1]], [X(a[0], a[1]), a[1]], [X(b[0], b[1]), b[1]], [X(-b[0], b[1]), b[1]]], [0.035, 0.022, 0.014], 0.02 + j * 0.0015); }
        var m = R.mesh(g); f.sil.push(m); f.meshes.push(m);
      }
      f.v = VPV;
    };
    f.rebuild();
    f.knock = function () { f.kv += 7.5; };
    f.idle = 0; f.tick = function (dt) {
      f.kv += (-f.kx * 160 - f.kv * 9) * dt; f.kx += f.kv * dt; // 敲一下：撑开 → 收腰 → 回稳
      if (S.mode !== 'play') return; f.idle += dt; if (f.idle > 6 && !S.did.shadowTip && !S.drag) { S.did.shadowTip = 1; gdNote('天窗的光把铜胎的影子投在铜柱上——你怎么走、怎么敲，它就怎么长', 4.5); }
    };
    f.draw = function (list, t) {
      if (f.v !== VPV && S.t - f.t0 > 0.1) { f.t0 = S.t; f.rebuild(); }
      list.push({ m: f.light, model: M.id(), o: { alpha: 0.78, add: true, noShadow: true } });
      var bw = wallPt(SHADOW_FACE, f.base[0], f.base[1], 0), sx = 1 + 0.5 * f.kx, sy = 1 - 0.22 * f.kx;
      var mdl = M.chain(M.tr(bw[0], bw[1], bw[2]), SHADOW_FACE.ax === 'x' ? M.sc(1, sy, sx) : M.sc(sx, sy, 1), M.tr(-bw[0], -bw[1], -bw[2]));
      f.sil.forEach(function (m) { list.push({ m: m, model: mdl, o: { alpha: 0.115, noShadow: true } }); });
      void t;
    };
    return f;
  }
  // ═════════ 第九版·制胎「手敲校形」（第十七版移回）═════════
  // 点到翘起的铜片：师傅在旁边就落一锤（不在旁边先走过去），锤够数铜片敲平、成了路。每一锤都记进器缘、器影随锤声撑一下。
  function warpAt(x, y) {
    var hit = null, bd = 1e9; if (!S.world) return null;
    S.world.parts.forEach(function (p) { if (!p.warp || p.flat) return; p.nodes.forEach(function (n) { var q = proj(L.tPoint(p, p.val, [n.c[0], n.c[1] + 0.45, n.c[2]])), d = Math.hypot(x - q[0], y - q[1]); if (d < Math.max(30, S.cam.ppu * 0.62) && d < bd) { bd = d; hit = p; } }); });
    return hit;
  }
  function hammerTap(p, x, y) {
    var ld = leader();
    if (!L.canHammer(S.world, p)) { // 师傅不在旁边：先走过去
      p.hitT = 0.2; AU.deny(); var best = null, bl = 1e9, from = ld.step ? ld.step.to : ld.node;
      S.world.nodes.forEach(function (n) { if (!n.active || n.stair) return; var ok = p.nodes.some(function (m) { return m.cell[1] === n.cell[1] && Math.abs(m.cell[0] - n.cell[0]) + Math.abs(m.cell[2] - n.cell[2]) === 1; }); if (!ok) return; var pp = L.path(from, n, blockedFor(ld.i)); if (pp && pp.length < bl) { bl = pp.length; best = n; } });
      if (best) { ld.path = L.path(from, best, blockedFor(ld.i)) || []; S.pendHammer = p; }
      else gdBad('让师傅先走到铜片旁边', 2.4);
      return;
    }
    p.taps = (p.taps || 0) + 1; p.hitT = 0.32; ld.nod = 0.7; ld.faceT = Math.atan2(p.nodes[0].cell[0] - ld.pos[0], p.nodes[0].cell[2] - ld.pos[2]);
    if (C[0].on && !C[0].step) C[0].nod = 0.7; // 阿蓝跟着师傅举起小锤
    AU.hammerTap(p.taps); HAP('copper'); var cc = partCenter(p); burst([cc[0], cc[1] + 0.1, cc[2]], 10, '#ffb060', 1.4, 1.0, 0.6);
    var qk = qg(); qk.kts.push(qgNow()); if (qk.kts.length > 160) qk.kts.shift();
    S.knock = (S.knock || 0) + 1; S.vdHit = 1; qiCount('knocks', 'w' + p.id + p.taps + ',' + Math.round((x || 0) / 16) + ',' + Math.round((y || 0) / 16)); HWE('knock', { n: S.knock, part: p.id });
    S.fac.forEach(function (f) { if (f.knock) f.knock(); });
    S.warpAnim = S.warpAnim || []; S.warpAnim.push({ p: p, from: p.warpK === undefined ? 1 : p.warpK, to: 1 - p.taps / p.warp, t: 0 });
    if (p.taps >= p.warp) {
      after(0.3, function () { p.flat = true; p.warpK = 0; L.settle(S.world); AU.flatten(); HAP('snap'); S.pulses.push({ p: partCenter(p), t: 0, dur: 1, col: '#ffd59a' }); burst(partCenter(p), 18, '#ffe3a0', 1.6, 1.2, 0.2);
        var ws = S.world.parts.filter(function (q) { return q.warp; }); hintEvent(ws.indexOf(p) === 0 ? 'hammer' : 'hammer2'); checkFollows(); });
    }
  }
  // 制胎：敲在有效路面上——落点短促一沉一弹，同一拍响铜声，柱上器影随之撑开、收腰
  function knockAt(n, x, y) {
    var qk = qg(); qk.kts.push(qgNow()); if (qk.kts.length > 160) qk.kts.shift();
    S.knock = (S.knock || 0) + 1; AU.knock(S.knock); HAP('copper'); S.vdHit = 1; qiCount('knocks', Math.round(x / 16) + ',' + Math.round(y / 16)); HWE('knock', { n: S.knock, cell: n.cell });
    S.knockFx = { n: n, t: 0 }; burst([n.stand[0], n.stand[1] + 0.05, n.stand[2]], 6, '#ffcf8a', 1.4, 0.45, 2.4);
    S.fac.forEach(function (f) { if (f.knock) f.knock(); });
    if (C[0].on && !C[0].step && (S.knock % 2 === 1 || !C[0].nod)) C[0].nod = 0.7; // 阿蓝随锤声轻轻点头
  }
  function knockList(list) {
    var k = S.knockFx; if (!k) return; var u = k.t / 0.42; if (u >= 1) { S.knockFx = null; return; }
    var d = Math.sin(u * Math.PI) * (1 - u), s = 1 + 0.07 * d, q = k.n.stand, sp = L.tPoint(k.n.part, k.n.part.val, [k.n.c[0], k.n.c[1] + 0.5, k.n.c[2]]);
    if (!CM.knockTile) { var g = new G.Geo(); tileTop(g, [0, -0.5, 0], mixc(S.pc.cuL, S.pc.cu, 0.3), 1); CM.knockTile = R.mesh(g); }
    list.push({ m: CM.knockTile, model: M.chain(M.tr(sp[0], sp[1] - 0.035 * d + 0.004, sp[2]), M.sc(s, 1, s)), o: { noShadow: true } });
    void q;
  }

  // —— 四 · 点蓝：铜壁上的三块花地色样（z = 6.5 立面） ——
  var PANEL_FACE = { ax: 'z', at: 6.5, sgn: 1 }, PANEL_U = [5.0, 6.2, 7.4], PANEL_V = -0.82, PANEL_W = 0.98, PANEL_H = 1.04;
  function lotus(g, f, cu, cv, s, petal, heart, off) { // 正面莲：七瓣朝上扇开 + 花心（墙面坐标）
    for (var k = 0; k < 7; k++) {
      var a = Math.PI / 2 + (k - 3) * 0.42, ca = Math.cos(a), sa = Math.sin(a), L2 = s * (1 - Math.abs(k - 3) * 0.07), pts = [[cu, cv]];
      for (var j = 1; j <= 10; j++) { var u = j / 10, w = Math.sin(Math.PI * Math.min(1, u * 1.05)) * s * 0.19; pts.push([cu + ca * u * L2 - sa * w, cv + sa * u * L2 + ca * w]); }
      for (j = 9; j >= 1; j--) { var u2 = j / 10, w2 = Math.sin(Math.PI * Math.min(1, u2 * 1.05)) * s * 0.19; pts.push([cu + ca * u2 * L2 + sa * w2, cv + sa * u2 * L2 - ca * w2]); }
      wallPoly(g, f, pts, petal, off);
    }
    wallPoly(g, f, ellipsePts(cu, cv, s * 0.24, s * 0.2, 16), heart, off + 0.002);
  }
  function buildPanels() {
    var f = { kind: 'glaze', meshes: [], items: [] };
    f.rebuild = function () {
      f.meshes.forEach(function (m) { R.free(m); }); f.meshes = []; f.items = [];
      GLZS.forEach(function (gz, i) {
        var k = craft(null, gz.id), g = new G.Geo(), cu = PANEL_U[i], cv = PANEL_V, hw2 = PANEL_W / 2, hh = PANEL_H / 2;
        g.m = 2; g.e = 0; var au = S.pc.au, t1 = 0.035;
        [[cu - hw2, cv - hh, cu + hw2, cv - hh + t1], [cu - hw2, cv + hh - t1, cu + hw2, cv + hh], [cu - hw2, cv - hh, cu - hw2 + t1, cv + hh], [cu + hw2 - t1, cv - hh, cu + hw2, cv + hh]].forEach(function (b) { wallQuad(g, PANEL_FACE, b[0], b[1], b[2], b[3], au, 0.03); });
        g.m = 3; g.e = 0.18; wallQuad(g, PANEL_FACE, cu - hw2 + t1, cv - hh + t1, cu + hw2 - t1, cv + hh - t1, hex(k.ground), 0.018);
        // 两朵莲 + 一道卷枝（花色 / 花心）；金丝勾边用略大一圈的金色垫底
        var fl = [[cu - 0.16, cv + 0.14, 0.24], [cu + 0.18, cv - 0.16, 0.2]];
        g.m = 2; g.e = 0; fl.forEach(function (q) { lotus(g, PANEL_FACE, q[0], q[1], q[2] * 1.12, au, au, 0.022); });
        g.m = 3; g.e = 0.25; fl.forEach(function (q, j) { lotus(g, PANEL_FACE, q[0], q[1], q[2], hex(j && gz.id === 'multi' ? k.flower2 : k.flower), hex(gz.id === 'multi' ? '#f6efe0' : k.flower2), 0.026); });
        g.m = 2; var st = []; for (var s2 = 0; s2 <= 20; s2++) { var u3 = s2 / 20; st.push([cu - 0.36 + u3 * 0.72, cv + 0.02 + 0.1 * Math.sin(u3 * 6.2832 + 0.6)]); } wallLine(g, PANEL_FACE, st, 0.022, au, 0.024);
        var m = R.mesh(g); f.meshes.push(m);
        f.items.push({ gz: gz, m: m, at: wallPt(PANEL_FACE, cu, cv, 0.1), pick: [wallPt(PANEL_FACE, cu - hw2, cv - hh), wallPt(PANEL_FACE, cu + hw2, cv - hh), wallPt(PANEL_FACE, cu + hw2, cv + hh), wallPt(PANEL_FACE, cu - hw2, cv + hh)] });
      });
    };
    f.rebuild();
    f.draw = function (list, t) {
      var sel = save.glazePick ? save.glazeStyle : null;
      f.items.forEach(function (it, i) { var on = !sel || sel === it.gz.id; list.push({ m: it.m, model: M.id(), o: { emis: sel === it.gz.id ? 0.18 + 0.1 * Math.sin(t * 2.4) : !sel ? 0.06 + 0.05 * Math.sin(t * 1.6 + i * 2) : 0, alpha: on ? 1 : 0.55, noShadow: true } }); });
    };
    f.idle = 0; f.tick = function (dt) { if (S.mode !== 'play' || save.glazePick && S.glzPickedHere) return; f.idle += dt; if (f.idle > 7 && !S.did.glazeTip && !S.drag) { S.did.glazeTip = 1; gdNote('铜壁上嵌着三块花地色样——轻点一块，丝格就照它点（不点也能过）', 4.5); } };
    f.tap = function (x, y) { for (var i = 0; i < f.items.length; i++) if (scrPick(f.items[i].pick, x, y, 0.04 * S.cam.ppu)) { chooseGlaze(f.items[i].gz.id, f.items[i]); return true; } return false; };
    return f;
  }
  function chooseGlaze(id, it) {
    var gz = glzOf(id), first = !save.glazePick;
    save.glazeStyle = gz.id; save.glazePick = 1; S.glzPickedHere = 1; persist(); FINPAT = null;
    craftPal(); rebuildParts();
    AU.pick(3 + GLZS.indexOf(gz)); HAP('fill'); burst(it.at, 22, craft().flower, 1.4, 1.0, -0.3);
    gdNote('选了「' + glzName(gz) + '」' + (first ? '——丝格就照这个点' : ''), 2.8);
    HWE('pick', { kind: 'glaze', id: gz.id, name: glzName(gz), col: craft().main });
  }

  // —— 六 · 磨光：井壁透亮 ——（左壁 +x 立面 x=0.5；后壁 +z 立面 z=-0.5）
  var WELL_FACES = [{ f: { ax: 'x', at: 0.5, sgn: 1 }, u0: -0.5, u1: 6.5 }, { f: { ax: 'z', at: -0.5, sgn: 1 }, u0: 0.5, u1: 7.5 }];
  var WELL_V0 = -0.5, WELL_V1 = 6.5, WELL_SPLIT = 2.9;
  function scrollColumn(lines, u0, w, v0, v1, seed) { // 一列缠枝莲：波状主茎、卷须、叶、莲（墙面坐标折线）
    var rn = rnd(seed), uc = u0 + w / 2, A = w * 0.28, st = [], v;
    for (v = v0; v <= v1 + 0.001; v += 0.06) st.push([uc + A * Math.sin((v - v0) * 1.9 + seed), v]); lines.push(st);
    for (v = v0 + 0.35; v < v1 - 0.2; v += 0.62) {
      var x0 = uc + A * Math.sin((v - v0) * 1.9 + seed), side = Math.cos((v - v0) * 1.9 + seed) > 0 ? -1 : 1, sp = [], r0 = w * 0.2;
      for (var k = 0; k <= 22; k++) { var a = k / 22 * 5.4, rr = r0 * (1 - k / 30); sp.push([x0 + side * (r0 - Math.cos(a) * rr) * 0.9, v + Math.sin(a) * rr * 0.8]); } lines.push(sp);
      var lf = []; for (k = 0; k <= 10; k++) { var q = k / 10, wd = Math.sin(Math.PI * q) * w * 0.07; lf.push([x0 - side * q * w * 0.26, v - 0.12 + q * 0.18 + wd]); } for (k = 10; k >= 0; k--) { var q2 = k / 10, wd2 = Math.sin(Math.PI * q2) * w * 0.07; lf.push([x0 - side * q2 * w * 0.26, v - 0.12 + q2 * 0.18 - wd2]); } lines.push(lf);
    }
    for (v = v0 + 1.0 + rn() * 0.4; v < v1 - 0.6; v += 1.9) { // 莲：七瓣
      var cx = uc + A * Math.sin((v - v0) * 1.9 + seed) * -0.2, s = w * 0.24;
      for (var p = 0; p < 7; p++) { var an = Math.PI / 2 + (p - 3) * 0.4, pl = []; for (var j = 0; j <= 12; j++) { var uu = j / 12, ww = Math.sin(Math.PI * uu) * s * 0.18; pl.push([cx + Math.cos(an) * uu * s - Math.sin(an) * ww, v + Math.sin(an) * uu * s + Math.cos(an) * ww]); } for (j = 12; j >= 0; j--) { var u5 = j / 12, w5 = Math.sin(Math.PI * u5) * s * 0.18; pl.push([cx + Math.cos(an) * u5 * s + Math.sin(an) * w5, v + Math.sin(an) * u5 * s - Math.cos(an) * w5]); } lines.push(pl); }
      lines.push(ellipsePts(cx, v, s * 0.2, s * 0.2, 14).concat([[cx + s * 0.2, v]]));
    }
  }
  function buildWell() {
    var f = { kind: 'well', meshes: [], glow: [], vine: [], beams: [] }, k = craft(), NB = 6;
    WELL_FACES.forEach(function (W2, fi) {
      // 釉光：自下而上三层
      [[WELL_V0, 1.5, 0], [1.5, WELL_SPLIT, 0], [WELL_SPLIT, 4.7, 1], [4.7, WELL_V1, 1]].forEach(function (b, j) {
        var g = new G.Geo(); g.m = 6; g.e = 1; wallQuad(g, W2.f, W2.u0, b[0], W2.u1, b[1], mixc(hex(k.deep), hex(k.main), 0.25 + j * 0.15), 0.01); var m = R.mesh(g); f.meshes.push(m); f.glow.push({ m: m, seg: b[2], j: j });
      });
      // 缠枝莲金丝：按高度分 NB 层，磨得越亮，点亮到越高
      var lines = [], w = (W2.u1 - W2.u0) / 4; for (var c2 = 0; c2 < 4; c2++) scrollColumn(lines, W2.u0 + c2 * w, w, 0.1, WELL_V1 - 0.25, fi * 5 + c2 * 1.7 + 0.3);
      var gs = []; for (var bi = 0; bi < NB; bi++) { gs.push(new G.Geo()); gs[bi].m = 6; gs[bi].e = 1; }
      var gold = [1, 0.86, 0.55];
      lines.forEach(function (ln) { var vm = ln.reduce(function (s2, q) { return s2 + q[1]; }, 0) / ln.length, bi2 = clamp(Math.floor((vm - WELL_V0) / (WELL_V1 - WELL_V0) * NB), 0, NB - 1); wallLine(gs[bi2], W2.f, ln, 0.03, gold, 0.016); });
      gs.forEach(function (g, bi3) { var m = R.mesh(g); f.meshes.push(m); f.vine.push({ m: m, b: bi3 }); });
      // 斜向暖光：几道平行的光带，从左到右一道道扫过
      for (var s = 0; s < 7; s++) {
        var g2 = new G.Geo(); g2.m = 6; g2.e = 1; var c0 = W2.u0 - 3 + s * 1.6, wd = 0.42, poly = [];
        // 光带：u - 0.75 v 在 [c0, c0+wd] 之间，裁到墙面矩形里
        var clip = function (pts, keep) { var out = []; for (var i = 0; i < pts.length; i++) { var a = pts[i], b2 = pts[(i + 1) % pts.length], ia = keep(a), ib = keep(b2); if (ia) out.push(a); if (ia !== ib) { var fa = keep.d(a), fb = keep.d(b2), tt = fa / (fa - fb); out.push([a[0] + (b2[0] - a[0]) * tt, a[1] + (b2[1] - a[1]) * tt]); } } return out; };
        var rect = [[W2.u0, WELL_V0], [W2.u1, WELL_V0], [W2.u1, WELL_V1], [W2.u0, WELL_V1]];
        var k1 = function (q) { return k1.d(q) >= 0; }; k1.d = function (q) { return q[0] - 0.75 * q[1] - c0; };
        var k2 = function (q) { return k2.d(q) >= 0; }; k2.d = function (q) { return c0 + wd - (q[0] - 0.75 * q[1]); };
        poly = clip(clip(rect, k1), k2); if (poly.length < 3) continue;
        wallPoly(g2, W2.f, poly, [1, 0.9, 0.7], 0.022); var mb = R.mesh(g2); f.meshes.push(mb); f.beams.push({ m: mb, s: s, fi: fi });
      }
    });
    f.prog = function () { var r1 = S.world.byId.r1, r2 = S.world.byId.r2, P = function (p) { return p ? (p.polished ? 1 : clamp(p.polish || 0, 0, 1)) : 0; }; return [P(r1), P(r2)]; };
    f.k = [0, 0];
    f.tick = function (dt) { var pr = f.prog(), q = Math.min(1, dt * 2.2); f.k[0] += (pr[0] - f.k[0]) * q; f.k[1] += (pr[1] - f.k[1]) * q; if (pr[0] >= 1 && pr[1] < 1 && !S.did.wellTip && S.mode === 'play') { S.did.wellTip = 1; after(1.2, function () { if (S.mode === 'play') { gdNote('磨亮一段，井壁就透亮一截', 3); } }); } };
    f.draw = function (list, t) {
      var a = f.k[0], b = f.k[1], all = clamp((a + b) / 2, 0, 1);
      f.glow.forEach(function (gl) { var s = gl.seg ? b : a, al = (gl.seg ? 0.42 : 0.5) * ease(s) * (gl.j === 0 ? 1.05 : 1); if (al > 0.003) list.push({ m: gl.m, model: M.id(), o: { alpha: al * (0.92 + 0.08 * Math.sin(t * 1.2 + gl.j)), noShadow: true } }); });
      f.vine.forEach(function (v) { var lo = v.b < NB / 2, lv = clamp((lo ? a : b) * (NB / 2) * 1.15 - (lo ? v.b : v.b - NB / 2), 0, 1); if (lv > 0.003) list.push({ m: v.m, model: M.id(), o: { alpha: 0.85 * ease(lv), emis: 0.2 * b, noShadow: true } }); });
      if (b > 0.02) f.beams.forEach(function (bm) { var ph = fract(t * 0.16 - bm.s / 7 + bm.fi * 0.08), al = b * 0.22 * Math.pow(Math.sin(Math.PI * ph), 3); if (al > 0.004) list.push({ m: bm.m, model: M.id(), o: { alpha: al, noShadow: true } }); });
    };
    return f;
  }
  function buildFacades(i) {
    freeFacades(); S.oreSeen = 0; S.orePickedHere = 0; S.glzPickedHere = 0;
    if (i === 0) S.fac.push(buildVeins());
    if (i === 1) S.fac.push(buildShadow());
    if (i === 3) S.fac.push(buildPanels());
    if (i === 5) S.fac.push(buildWell());
  }
  function facadeTap(x, y) { for (var i = 0; i < S.fac.length; i++) if (S.fac[i].tap && S.fac[i].tap(x, y)) return true; return false; }
  function facadeTick(dt) { S.fac.forEach(function (f) { if (f.tick) f.tick(dt); }); }
  function facadeDraw(list, t) { S.fac.forEach(function (f) { if (f.draw) f.draw(list, t); }); }

  function render() {
    if (!S.world) return;
    if (S.mode === 'open' || S.mode === 'fin' || S.mode === 'final' || (S.mode === 'trans' && !S.snapReq)) { R.gl.clearColor(0, 0, 0, 0); R.gl.clear(R.gl.COLOR_BUFFER_BIT | R.gl.DEPTH_BUFFER_BIT); return; }
    var cam = S.cam, pal = S.pal, list = [], t = S.t;
    S.parts.forEach(function (m) {
      var p = m.part, model = partModel(p);
      var om = {};
      if (p.temper && S.seamV !== null) { var wk = clamp((S.seamV - L.uOf(p)) * 1.6 + 0.5, 0, 1); om = { emis: wk * (0.12 + 0.05 * Math.sin(t * 1.1 + p.pivot[0])), tint: [1 + 0.22 * wk, 1 - 0.18 * wk, 1 - 0.34 * wk, 1] }; /* 第十五版：炉膛暖光缓缓起伏，不做警报式的闪 */ }
      list.push({ m: m.main, model: model, o: om });
      if (p.glaze) {
        if (p.fillK > 0) { var f = S.fills.filter(function (q) { return q.part === p; })[0] || S.drains.filter(function (q) { return q.part === p; })[0]; list.push({ m: m.en, model: model, o: f ? { dis: { p: f.o, k: f.glz ? clamp(p.fillK * 1.3, 0, 1) * (2 - clamp(p.fillK * 1.3, 0, 1)) * 0.85 + (p.fillK > 0.7 ? (p.fillK - 0.7) : 0) : easeOut(p.fillK) } } : {} }); if (m.fl) { var fk = f && f.glz ? clamp((p.fillK - 0.55) / 0.45, 0, 1) : f ? 0 : 1; if (fk > 0) list.push({ m: m.fl, model: model, o: fk < 1 ? { alpha: ease(fk), noShadow: true } : {} }); } }
        if (!p.filled || p.fillK < 1) list.push({ m: m.wire, model: model, o: { emis: L.canFill(S.world, p) && !S.def.wireOnly ? 0.08 : 0 } });
      } else if (p.warp && p.warpCells) { // 第九版·制胎：翘起的铜片，锤一下平一分
        var wk = p.flat ? 0 : (p.warpK === undefined ? 1 : p.warpK), hit = p.hitT > 0 ? Math.sin(p.hitT * 40) * p.hitT * 0.06 : 0;
        p.warpCells.forEach(function (wc) { var sg = wc.k % 2 ? -1 : 1, cc = wc.c;
          list.push({ m: wc.m, model: M.chain(model, M.tr(cc[0], cc[1] + 0.16 * wk + hit, cc[2]), M.rot('x', sg * 0.3 * wk), M.rot('z', -sg * 0.22 * wk), M.tr(-cc[0] + 0.12 * wk * sg, -cc[1], -cc[2])), o: { emis: p.flat ? 0 : (L.canHammer(S.world, p) ? 0.12 + 0.08 * Math.sin(t * 4) : 0) } }); });
      } else if (p.rough) {
        list.push({ m: m.en, model: model, o: {} });
        if (!p.polished) { list.push({ m: m.rough, model: model, o: {} }); slagList(list, p, model); }
      }
    });
    S.halos.forEach(function (h) {
      var model = partModel(h.n.part);
      if (h.v < 0.99) list.push({ m: h.ghost, model: model, o: { alpha: (1 - h.v) * (0.45 + 0.25 * Math.sin(t * 2.4 + h.n.c[0])), noShadow: true, late: true } });
      if (h.v > 0.01) list.push({ m: h.solid, model: M.chain(model, M.tr(h.n.c[0], h.n.c[1] + 0.5, h.n.c[2]), M.sc(1, Math.max(0.02, h.v), 1), M.tr(-h.n.c[0], -h.n.c[1] - 0.5, -h.n.c[2])), o: { alpha: Math.min(1, h.v * 1.4) } });
    });
    var vdm = vdecoMesh(); if (vdm) { var vd = S.vdeco, hk = S.vdHit || 0; list.push({ m: vdm, model: M.chain(partModel(vd.part), M.tr(vd.pos[0], vd.pos[1], vd.pos[2]), M.sc(1 + 0.08 * hk, 1 - 0.07 * hk, 1 + 0.08 * hk)), o: {} }); }
    if (S.idx === 1 && CM.tokenV !== VPV && !S.tokenTaken && S.t - (CM.tokenT || 0) > 0.15) { CM.tokenT = S.t; buildToken(1); }
    if (CM.rail) list.push({ m: CM.rail, model: M.id(), o: { noShadow: true } });
    if (CM.door) list.push({ m: CM.door, model: M.id(), o: { alpha: 0.42 + 0.06 * Math.sin(t * 1.7) + (S.won ? 0.3 : 0), noShadow: true, late: true, noDepth: true } });
    if (!S.tokenTaken) { var gn = S.world.nodes.filter(function (n) { return n.goal; })[0]; if (gn) { var gp = standNow(gn); list.push({ m: CM.token, model: M.chain(M.tr(gp[0], gp[1] + 0.95 + 0.06 * Math.sin(t * 1.8), gp[2]), M.rot('y', t * 0.9)), o: { noShadow: true } }); } }
    facadeDraw(list, t); knockList(list);
    placeHeroes(); charList(list, C[0]); charList(list, C[1]);
    if (window.RITE) RITE.list(list, t); // 第十六版：供器、礼生、典仪……
    var key = pal.key, keyC = hex(pal.keyC), amb = pal.amb || 0.32;
    R.frame({ cam: [RX, UY, VZ], center: cam.c, sx: 2 * cam.ppu / W, sy: 2 * cam.ppu / H, offY: -2 * (cam.base + cam.intro) / H,
      key: key, keyC: mulc(keyC, 1.05), sky: mulc(hex(pal.mist), amb * 1.6), gnd: mixc(mulc(hex(pal.sky[1]), amb * 1.4), [0.25, 0.17, 0.12], 0.3), fogC: hex(pal.fog),
      fog: S.def.fogY || [-4.6, -0.4, -6.4, -3.0], lights: lights(), time: t, ga: S.ga, ext: S.ext, seam: S.def.seam ? S.seamV : null }, list);
  }
  function afterRender() { if (S.snapReq) { var cb = S.snapReq; S.snapReq = null; cb(snapshot()); } }
  var last = 0;
  function frame(ts) {
    var dt = Math.min(0.05, (ts - last) / 1000 || 0); last = ts;
    // 目录完全不透明后暂停其下的场景和剧情，淡入淡出时仍逐帧绘制。
    // 时间戳一直推进，关闭时无需补跑整段后台时间。
    if (!LVS.covered || !$('levels').classList.contains('on') || S.snapReq) {
      update(dt); render(); drawFX(dt); afterRender(); stageDraw();
    }
    requestAnimationFrame(frame);
  }
  function resize() {
    inkStamp = null; stageEmpty = false; LVS.lay = null;
    DPR = CAP ? 1 : Math.min(window.devicePixelRatio || 1, 2); W = Math.max(1, window.innerWidth); H = Math.max(1, window.innerHeight);
    // 第十一版：界面字号系数——按屏幕短边：手机（≤430）1，iPad 约 1.3，电脑约 1.4–1.55；字重在大屏上再提一级
    UIK = clamp(1 + (Math.min(W, H) - 430) * 0.0009, 1, 1.55); document.documentElement.style.setProperty('--k', UIK.toFixed(3)); document.documentElement.classList.toggle('roomy', UIK > 1.15);
    [bgc, vzc, glc, fxc, trc].forEach(function (c) { c.width = (W * DPR) | 0; c.height = (H * DPR) | 0; });
    bg.setTransform(DPR, 0, 0, DPR, 0, 0); fx.setTransform(DPR, 0, 0, DPR, 0, 0); vzx.setTransform(DPR, 0, 0, DPR, 0, 0);
    if (S.world) { fitCamera(); } if (S.pal) drawBG();
  }

  // ───────────── 界面 ─────────────
  // ── 18.1：关卡目录「瓶形九章」（参考团队给的效果图）──
  //   一只缠枝珐琅瓶立在墨青烟云里：瓶身自下而上分九段，每段是那一章的缩略（js/lvthumbs.js）；
  //   每段正中一颗金菱（已成 = 亮金、下一章 = 呼吸的光、未解锁 = 空心暗金），章名在瓶两侧交替排开，引线指到金菱。
  var LVS = { raf: 0, t: 0, last: 0, img: [], hov: -1, lay: null, bands: [], covered: false, checkAt: 0 };
  var LV_TB = [0.03, 0.14, 0.25, 0.36, 0.47, 0.58, 0.68, 0.77, 0.86, 0.965];
  var LV_PROF = [[0, 0.44], [0.03, 0.46], [0.07, 0.4], [0.13, 0.54], [0.24, 0.8], [0.36, 0.97], [0.46, 1.0], [0.57, 0.9], [0.67, 0.66], [0.75, 0.42], [0.82, 0.3], [0.88, 0.3], [0.93, 0.38], [0.975, 0.54], [1.0, 0.6]];
  function lvR(t) { // 瓶在高度 t（0 底 1 口）处的半宽（相对最宽处），Catmull-Rom 插值
    var P = LV_PROF, i = 0; t = clamp(t, 0, 1); while (i < P.length - 2 && P[i + 1][0] < t) i++;
    var p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)], u = (t - p1[0]) / Math.max(1e-4, p2[0] - p1[0]), u2 = u * u, u3 = u2 * u;
    return 0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * u + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * u2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * u3);
  }
  function lvLayout() {
    var land = W > H * 1.05, vh = land ? H * 0.7 : Math.min(H * 0.66, W * 1.9), y1 = land ? H * 0.86 : H * 0.84, y0 = y1 - vh;
    var rm = Math.min(land ? H * 0.2 : W * 0.21, vh * 0.24), cx = W / 2;
    return { land: land, cx: cx, y0: y0, y1: y1, vh: vh, rm: rm, Y: function (t) { return y1 - t * vh; }, X: function (t) { return lvR(t) * rm; }, ty: land ? H * 0.07 : Math.max(42, y0 - H * 0.075), bty: H - 42 };
  }
  function lvVasePath(c, L2) { // 整只瓶的外轮廓
    var n = 80, i, t; c.beginPath();
    for (i = 0; i <= n; i++) { t = i / n; c[i ? 'lineTo' : 'moveTo'](L2.cx - L2.X(t), L2.Y(t)); }
    for (i = n; i >= 0; i--) { t = i / n; c.lineTo(L2.cx + L2.X(t), L2.Y(t)); }
    c.closePath();
  }
  function lvArc(c, L2, t, move, rev) { // 一道纹带分界：瓶身一圈的前半，略向下弯（像从上往下看一点）
    var y = L2.Y(t), r = L2.X(t), b = r * 0.14;
    if (!rev) { c[move ? 'moveTo' : 'lineTo'](L2.cx - r, y); c.quadraticCurveTo(L2.cx, y + b * 2, L2.cx + r, y); }
    else { c[move ? 'moveTo' : 'lineTo'](L2.cx + r, y); c.quadraticCurveTo(L2.cx, y + b * 2, L2.cx - r, y); }
  }
  function lvBandPath(c, L2, k) { // 第 k 段：上下两道弧之间
    var ta = LV_TB[k], tb = LV_TB[k + 1], n = 12, i, t; lvArc(c, L2, tb, 1, 0);
    for (i = 1; i <= n; i++) { t = tb + (ta - tb) * i / n; c.lineTo(L2.cx + L2.X(t), L2.Y(t)); }
    lvArc(c, L2, ta, 0, 1);
    for (i = 1; i <= n; i++) { t = ta + (tb - ta) * i / n; c.lineTo(L2.cx - L2.X(t), L2.Y(t)); }
    c.closePath();
  }
  function lvMark(L2, k) { var tm = (LV_TB[k] + LV_TB[k + 1]) / 2, r = L2.X(tm); return [L2.cx + (k % 2 ? 0.16 : -0.16) * r, L2.Y(tm) + r * 0.11, tm]; }
  function lvDraw() {
    var cv = $('lvcv'), c = cv.getContext('2d'), w = Math.round(W * DPR), h = Math.round(H * DPR); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    c.setTransform(DPR, 0, 0, DPR, 0, 0); var L2 = LVS.lay, t = LVS.t, k, i;
    // 评委反馈 2：底子改成与关卡同一套画法——靛青水彩天、远山哑金脊线、底雾、宣纸颗粒（每次排版时画一张，逐帧只贴图）
    stage(c, 0);
    var gl = c.createRadialGradient(W / 2, L2.Y(0.5), 0, W / 2, L2.Y(0.5), L2.rm * 2.4); gl.addColorStop(0, 'rgba(255,226,170,0.10)'); gl.addColorStop(1, 'rgba(255,226,170,0)'); c.fillStyle = gl; c.fillRect(0, 0, W, H);
    // 九段缩略
    for (k = 0; k < 9; k++) {
      var open = k <= save.done || CAP, im = LVS.img[k], ta = LV_TB[k], tb = LV_TB[k + 1], yA = L2.Y(tb), yB = L2.Y(ta), rr = Math.max(L2.X(ta), L2.X(tb), L2.X((ta + tb) / 2));
      c.save(); c.clip(LVS.bands[k]);
      c.fillStyle = '#262a40'; c.fillRect(L2.cx - rr - 2, yA - 4, rr * 2 + 4, yB - yA + rr * 0.4 + 8);
      if (im && im.complete && im.naturalWidth) { var bw = rr * 2, bh = yB - yA + rr * 0.3, sc = Math.max(bw / im.naturalWidth, bh / im.naturalHeight) * 1.08, dw = im.naturalWidth * sc, dh = im.naturalHeight * sc, drift = Math.sin(t * 0.15 + k) * Math.max(0, dw - bw) * 0.3;
        c.globalAlpha = open ? 1 : 0.75; c.drawImage(im, L2.cx - dw / 2 + drift, (yA + yB) / 2 - dh / 2, dw, dh); c.globalAlpha = 1;
        if (!open) { c.globalCompositeOperation = 'saturation'; c.fillStyle = '#808080'; c.fillRect(L2.cx - rr, yA - 4, rr * 2, yB - yA + rr * 0.4 + 8); c.globalCompositeOperation = 'source-over'; c.fillStyle = 'rgba(14,14,26,0.36)'; c.fillRect(L2.cx - rr, yA - 4, rr * 2, yB - yA + rr * 0.4 + 8); } }
      if (LVS.hov === k && open) { c.fillStyle = 'rgba(255,240,210,0.12)'; c.fillRect(L2.cx - rr, yA - 4, rr * 2, yB - yA + rr * 0.4 + 8); }
      c.restore();
    }
    // 瓶的体积：左侧一道柔光、右侧压暗、口沿下一层釉亮
    c.save(); lvVasePath(c, L2); c.clip();
    var sh = c.createLinearGradient(L2.cx - L2.rm, 0, L2.cx + L2.rm, 0); sh.addColorStop(0, 'rgba(10,8,20,0.34)'); sh.addColorStop(0.24, 'rgba(255,248,230,0.05)'); sh.addColorStop(0.5, 'rgba(0,0,0,0)'); sh.addColorStop(0.78, 'rgba(10,8,20,0.1)'); sh.addColorStop(1, 'rgba(10,8,20,0.42)'); c.fillStyle = sh; c.fillRect(L2.cx - L2.rm, L2.y0, L2.rm * 2, L2.vh);
    c.restore();
    // 金：分段的金丝、瓶身外轮廓、口沿与足沿
    c.save(); c.strokeStyle = 'rgba(217,180,90,0.92)'; c.shadowColor = 'rgba(0,0,0,0.35)'; c.shadowBlur = 2;
    c.lineWidth = 1.5; for (k = 0; k < LV_TB.length; k++) { c.beginPath(); lvArc(c, L2, LV_TB[k], 1, 0); c.stroke(); }
    c.lineWidth = 1.3; lvVasePath(c, L2); c.stroke();
    c.lineWidth = 1.4; c.beginPath(); c.ellipse(L2.cx, L2.Y(1), L2.X(1), L2.X(1) * 0.16, 0, 0, 6.2832); c.stroke();
    c.fillStyle = 'rgba(20,20,34,0.9)'; c.beginPath(); c.ellipse(L2.cx, L2.Y(1), L2.X(1) * 0.86, L2.X(1) * 0.12, 0, 0, 6.2832); c.fill();
    c.restore();
    // 足下的影
    var fg = c.createRadialGradient(L2.cx, L2.y1, 0, L2.cx, L2.y1, L2.rm * 1.3); fg.addColorStop(0, 'rgba(0,0,0,0.55)'); fg.addColorStop(1, 'rgba(0,0,0,0)'); c.save(); c.translate(L2.cx, L2.y1); c.scale(1, 0.14); c.translate(-L2.cx, -L2.y1); c.fillStyle = fg; c.fillRect(L2.cx - L2.rm * 1.4, L2.y1 - L2.rm * 1.4, L2.rm * 2.8, L2.rm * 2.8); c.restore();
    // 金菱 + 引线（章名是 HTML 按钮，见 lvPlace）
    for (k = 0; k < 9; k++) {
      var mk = lvMark(L2, k), open2 = k <= save.done || CAP, done = k < save.done, cur = k === save.done && !CAP, ds = 7 + (LVS.hov === k ? 2 : 0), lb = LVS.lab && LVS.lab[k];
      if (lb) { c.save(); c.strokeStyle = open2 ? 'rgba(217,180,90,0.6)' : 'rgba(217,180,90,0.22)'; c.lineWidth = 1; c.beginPath(); c.moveTo(lb[0], lb[1]); c.lineTo(mk[0] + (lb[0] < mk[0] ? -ds - 3 : ds + 3), mk[1]); c.stroke(); c.fillStyle = c.strokeStyle; c.beginPath(); c.arc(lb[0], lb[1], 1.8, 0, 6.2832); c.fill(); c.restore(); }
      c.save(); c.translate(mk[0], mk[1]);
      var ds2 = ds * 0.85; c.beginPath(); c.moveTo(0, -ds2); c.lineTo(ds2 * 0.72, 0); c.lineTo(0, ds2); c.lineTo(-ds2 * 0.72, 0); c.closePath();
      c.fillStyle = 'rgba(16,13,22,0.55)'; c.fill();
      if (done || CAP) { c.fillStyle = '#d9b45a'; c.fill(); c.strokeStyle = 'rgba(255,240,200,0.9)'; c.lineWidth = 0.8; c.stroke(); }
      else if (cur) { c.strokeStyle = '#e8c46a'; c.lineWidth = 1.3; c.stroke(); var pu = 0.5 + 0.5 * Math.sin(t * 2.4), rg = ds2 * (1.5 + 0.5 * pu); c.globalAlpha = 0.55 * (1 - pu * 0.6); c.beginPath(); c.moveTo(0, -rg); c.lineTo(rg * 0.72, 0); c.lineTo(0, rg); c.lineTo(-rg * 0.72, 0); c.closePath(); c.stroke(); c.globalAlpha = 1; }
      else { c.strokeStyle = 'rgba(217,180,90,0.42)'; c.lineWidth = 1; c.stroke(); }
      c.restore();
    }
    // 细雪：和第一章一样慢慢落的白点
    for (i = 0; i < 40; i++) { var px = fract(hash(i * 1.7) + Math.sin(t * 0.2 + i) * 0.01) * W, py = fract(hash(i + 9.1) + t * 0.012 * (0.5 + hash(i + 4))) * H, rs = 0.8 + 1.6 * hash(i + 2); c.fillStyle = 'rgba(244,238,226,' + (0.18 + 0.3 * hash(i + 5)) + ')'; c.beginPath(); c.arc(px, py, rs, 0, 6.2832); c.fill(); }
    // 题头（评委反馈 2：「成器九章」换成「器之来路」——自下而上，从一块矿走到一场礼）
    var fs = Math.round(clamp(Math.min(W * 0.075, H * 0.046), 22, 38)), ty = L2.ty, ttl = '器之来路', sp0 = Math.round(fs * 0.42);
    c.save(); c.textAlign = 'left'; c.textBaseline = 'middle'; c.font = '400 ' + fs + 'px ' + FONT; c.shadowColor = 'rgba(0,0,0,0.5)'; c.shadowBlur = 10; c.fillStyle = '#efe8da';
    var cw = ttl.split('').map(function (ch) { return c.measureText(ch).width; }), tw2 = cw.reduce(function (a2, b2) { return a2 + b2; }, 0) + sp0 * (ttl.length - 1), xx = W / 2 - tw2 / 2;
    ttl.split('').forEach(function (ch, i2) { c.fillText(ch, xx, ty); xx += cw[i2] + sp0; }); c.shadowBlur = 0;
    c.strokeStyle = 'rgba(217,180,90,0.7)'; c.lineWidth = 1; [-1, 1].forEach(function (sg) { var x0 = W / 2 + sg * (tw2 / 2 + fs * 0.6), x1 = x0 + sg * Math.min(64, W * 0.1); c.beginPath(); c.moveTo(x0, ty); c.lineTo(x1, ty); c.stroke(); c.save(); c.translate(x1 + sg * 6, ty); c.rotate(Math.PI / 4); c.strokeRect(-3.2, -3.2, 6.4, 6.4); c.restore(); });
    spaced(c, '从一块矿，到一场礼', W / 2, ty + fs * 1.15, Math.round(fs * 0.4), Math.round(fs * 0.16), 'rgba(217,180,90,0.85)');
    c.restore();
    // 返回：金框签条（两端尖角，内外两道金线，与章节题签同一语言）
    var bx = W / 2, by = L2.bty, bw2 = 132, bh2 = 40, hk = LVS.hovClose;
    c.save(); c.translate(bx, by);
    var tag = function (m) { var kk = Math.max(2, 6 - m * 0.6), l = -bw2 / 2 + m, r = bw2 / 2 - m, tt = -bh2 / 2 + m, bb = bh2 / 2 - m; c.beginPath(); c.moveTo(l + kk, tt); c.lineTo(r - kk, tt); c.lineTo(r, tt + kk); c.lineTo(r, bb - kk); c.lineTo(r - kk, bb); c.lineTo(l + kk, bb); c.lineTo(l, bb - kk); c.lineTo(l, tt + kk); c.closePath(); };
    c.save(); c.shadowColor = 'rgba(0,0,0,0.35)'; c.shadowBlur = 10; c.shadowOffsetY = 3; tag(0); c.fillStyle = hk ? 'rgba(34,30,46,0.88)' : 'rgba(16,13,22,0.8)'; c.fill(); c.restore();
    tag(0); c.strokeStyle = 'rgba(232,196,106,0.9)'; c.lineWidth = 1.4; c.stroke();
    tag(4); c.strokeStyle = 'rgba(232,196,106,0.45)'; c.lineWidth = 0.8; c.stroke();
    spaced(c, '返回', 0, 1, 15, 10, hk ? '#fff6e2' : '#efe8da'); c.restore();
  }
  // 18.4 · 画面统一：首屏、起名、过场、知识卡、成器实物、目录，统一用同一张「展台底」——
  //   关卡同一套画法（第一章的靛青夜色、水彩晕、远山哑金脊线、底雾、宣纸颗粒），只在上面加暗、加光。
  var STB = null;
  function stage(c, dim) {
    var w = Math.round(W * DPR), h = Math.round(H * DPR);
    if (!STB || STB.width !== w || STB.height !== h) STB = lvBack(w, h);
    c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(STB, 0, 0); c.restore();
    if (dim) { c.fillStyle = 'rgba(11,15,31,' + dim + ')'; c.fillRect(0, 0, W, H); }
  }
  function stageLight(c, x, y, r, k) { // 一束暖白顶光落在器上（与目录瓶后的光同色）
    var g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, 'rgba(255,232,190,' + 0.2 * k + ')'); g.addColorStop(0.5, 'rgba(255,226,170,' + 0.06 * k + ')'); g.addColorStop(1, 'rgba(255,226,170,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function stageLedge(c, y, cx, hw, k) { // 展台台面：半透的夜雾色 + 一道与远山脊线同款的哑金细线（替换原来的棕色木案）
    var g = c.createLinearGradient(0, y, 0, y + Math.max(80, H * 0.5)); g.addColorStop(0, 'rgba(52,60,100,' + 0.5 * k + ')'); g.addColorStop(0.18, 'rgba(24,29,54,' + 0.62 * k + ')'); g.addColorStop(1, 'rgba(12,15,30,' + 0.8 * k + ')');
    c.fillStyle = g; c.fillRect(-W, y, W * 3, H * 3);
    var l = c.createLinearGradient(cx - hw, 0, cx + hw, 0); l.addColorStop(0, 'rgba(217,180,90,0)'); l.addColorStop(0.18, 'rgba(217,180,90,' + 0.62 * k + ')'); l.addColorStop(0.82, 'rgba(217,180,90,' + 0.62 * k + ')'); l.addColorStop(1, 'rgba(217,180,90,0)');
    c.fillStyle = l; c.fillRect(cx - hw, y - 0.6, hw * 2, 1.2);
  }
  function stageSnow(c, t, k, n) { // 细雪：与第一章、目录同样的慢落白点
    for (var i = 0; i < (n || 36); i++) { var px = fract(hash(i * 1.7) + Math.sin(t * 0.2 + i) * 0.01) * W, py = fract(hash(i + 9.1) + t * 0.012 * (0.5 + hash(i + 4))) * H, rs = 0.8 + 1.5 * hash(i + 2); c.fillStyle = 'rgba(244,238,226,' + (0.16 + 0.28 * hash(i + 5)) * k + ')'; c.beginPath(); c.arc(px, py, rs, 0, 6.2832); c.fill(); }
  }
  function lvBack(w, h) { // 用关卡的天空画法画一张目录底：第一章的靛青夜色（与标题页同一色调）
    var cv = document.createElement('canvas'); cv.width = w; cv.height = h; var cx = cv.getContext('2d'); cx.setTransform(DPR, 0, 0, DPR, 0, 0);
    var sv = bg, sp = S.pal, si = S.idx; bg = cx; S.pal = LEVELS[0].pal; S.idx = 0; drawBG.inner = 1;
    try { drawBG(); } finally { drawBG.inner = 0; bg = sv; S.pal = sp; S.idx = si; }
    return cv;
  }
  function lvPlace() { // 章名按钮挨着瓶身两侧放好，记下引线起点
    var L2 = LVS.lay = lvLayout(), box = $('lvlist'), btns = box.children; LVS.lab = []; LVS.bands = [];
    // 每次重建目录或调整窗口时排版一次。裁剪和选章共享弧形边界。
    for (var j = 0; j < 9; j++) {
      var path = new Path2D(); lvBandPath(path, L2, j); LVS.bands.push(path);
    }
    for (var k = 0; k < btns.length; k++) {
      var mk = lvMark(L2, k), left = k % 2 === 0, gap = L2.land ? 36 : 14, xr = L2.cx + (left ? -1 : 1) * (L2.rm * 1.02 + gap), b = btns[k];
      b.style.left = xr + 'px'; b.style.top = mk[1] + 'px'; b.className = b.className.replace(/ ?\b[lr]\b/g, '') + (left ? ' l' : ' r');
      LVS.lab.push([xr + (left ? 4 : -4), mk[1]]);
    }
    var cl = $('lvclose'); cl.style.bottom = 'auto'; cl.style.top = (L2.bty - 22) + 'px';
  }
  function lvResume() {
    // 在关闭目录的手势内恢复，保证移动端也能唤醒音频时钟。
    LVS.checkAt = Infinity;
    if (LVS.covered) { LVS.covered = false; AU.pause(document.hidden); }
  }
  function lvClose() {
    $('levels').classList.remove('on');
    lvResume();
  }
  function lvLoop(ts) {
    if (!$('levels').classList.contains('on')) { LVS.raf = 0; lvResume(); return; }
    if (!LVS.covered && ts >= LVS.checkAt) {
      LVS.covered = getComputedStyle($('levels')).opacity === '1';
      if (LVS.covered) AU.pause(true);
      LVS.checkAt = ts + 100;
    }
    var dt = LVS.last ? Math.min(0.05, (ts - LVS.last) / 1000) : 0.016; LVS.last = ts; LVS.t += dt;
    if (!LVS.lay) lvPlace();
    lvDraw(); LVS.raf = requestAnimationFrame(lvLoop);
  }
  function buildLevelList() {
    var box = $('lvlist'); box.innerHTML = '';
    if (!LVS.img.length && window.LVTHUMBS) LVS.img = LVTHUMBS.map(function (src) { var im = new Image(); im.src = src; return im; });
    LEVELS.forEach(function (lv, i) {
      var b = document.createElement('button'), open = i <= save.done || CAP;
      b.className = 'lv2' + (open ? '' : ' locked') + (i < save.done ? ' done' : ''); b.disabled = !open;
      b.innerHTML = '<b>' + lv.no + '</b>' + lv.name;
      b.setAttribute('aria-label', (lv.no === '终' ? '终章' : '第' + lv.no + '章') + ' ' + lv.name + (open ? '' : '（未解锁）'));
      b.addEventListener('click', function () { AU.init(); AU.ui(); start(i, true); });
      b.addEventListener('pointerenter', function () { LVS.hov = i; }); b.addEventListener('pointerleave', function () { if (LVS.hov === i) LVS.hov = -1; });
      box.appendChild(b);
    });
    LVS.lay = null; LVS.covered = false; LVS.checkAt = performance.now() + 800;
    LVS.last = 0; if (!LVS.raf) LVS.raf = requestAnimationFrame(lvLoop);
  }
  (function () { // 点瓶身某一段也能进那一章
    var cv = $('lvcv'); if (!cv) return;
    var bandAt = function (e) {
      if (!LVS.lay) return -1;
      var c = cv.getContext('2d');
      for (var k = 8; k >= 0; k--) if (c.isPointInPath(LVS.bands[k], e.clientX * DPR, e.clientY * DPR)) return k;
      return -1;
    };
    cv.addEventListener('pointermove', function (e) { var k = bandAt(e); LVS.hov = k; var L2 = LVS.lay; LVS.hovClose = L2 && Math.abs(e.clientX - W / 2) < 70 && Math.abs(e.clientY - L2.bty) < 22; cv.style.cursor = k >= 0 && (k <= save.done || CAP) ? 'pointer' : 'default'; });
    cv.addEventListener('click', function (e) { var k = bandAt(e); if (k >= 0 && (k <= save.done || CAP)) { AU.init(); AU.ui(); start(k, true); } });
  })();
  function setMuteUI() { $('bmu').classList.toggle('off', save.mute); $('bmu').setAttribute('aria-pressed', save.mute ? 'true' : 'false'); }
  $('blv').addEventListener('click', function () { AU.ui(); buildLevelList(); $('levels').classList.add('on'); });
  $('lvclose').addEventListener('click', function () { lvClose(); AU.ui(); });
  $('bre').addEventListener('click', function () { if (S.mode === 'play' || S.mode === 'end') { AU.ui(); start(S.idx, false); } });
  $('bhint').addEventListener('click', function () { gdAsk(); });
  $('bmu').addEventListener('click', function () { save.mute = !save.mute; AU.setMute(save.mute); persist(); setMuteUI(); AU.ui(); });
  $('w0').addEventListener('click', function () { if (S.mode === 'play' && canSel()) select(0); });
  $('w1').addEventListener('click', function () { if (S.mode === 'play' && canSel()) select(1); });
  $('savev').addEventListener('click', function () { AU.ui(); HAP('tap'); saveVase(); });
  $('shshare').addEventListener('click', function () { AU.ui(); nativeShare(); });
  $('shdl').addEventListener('click', function () { AU.ui(); downloadShare(); });
  $('shclose').addEventListener('click', function () { AU.ui(); $('share').classList.remove('on'); });
  $('nmrand').addEventListener('click', function () { var i = $('nmin'); i.value = randName(cleanName(i.value)); AU.ui(); HAP('snap'); $('nmerr').textContent = ''; });
  $('nmok').addEventListener('click', confirmName);
  $('nmin').addEventListener('input', function () { var raw = $('nmin').value.replace(/\s+/g, ' ').trim(); if (/[\u2e80-\uffff]/.test(raw)) raw = raw.replace(/ /g, ''); $('nmerr').textContent = raw && cleanName(raw) !== raw ? '最多四个字（或八个字母）' : ''; });
  applyName();
  $('again').addEventListener('click', function () { AU.ui(); S.fin = null; $('finale').classList.remove('on'); openScene(); });
  $('pick').addEventListener('click', function () { AU.ui(); buildLevelList(); $('levels').classList.add('on'); });
  window.addEventListener('keydown', function (e) {
    if (e.target && e.target.tagName === 'INPUT') { if (e.key === 'Enter') { e.preventDefault(); $('nmok').click(); } return; } // 起名时打字不触发快捷键
    if (e.key === 'r' || e.key === 'R') $('bre').click(); else if (e.key === 'm' || e.key === 'M') $('bmu').click();
    else if (e.key === 'Tab' && canSel() && S.mode === 'play') { e.preventDefault(); select(1 - S.sel); }
    else if (e.key === 'Escape') lvClose();
  });
  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', function () { AU.pause(document.hidden || LVS.covered); last = performance.now(); });
  // 切回前台：pageshow / focus 也尝试唤醒；iOS 只认用户手势里的 resume，所以任何一次触摸都再补一次
  window.addEventListener('pageshow', function () { if (!document.hidden && !LVS.covered) AU.pause(false); });
  window.addEventListener('focus', function () { if (!document.hidden && !LVS.covered) AU.pause(false); });
  ['pointerdown', 'touchend', 'keydown'].forEach(function (ev) { document.addEventListener(ev, function () { if (!document.hidden) AU.wake && AU.wake(); }, true); });

  // 调试 / 自动化 / 录制入口（不影响游玩）
  function findNode(x, y, z) { return S.world.nodes.filter(function (n) { return n.active && n.cell[0] === x && n.cell[1] === y && n.cell[2] === z; })[0]; }

  // ───────────── 第十二版：给硬件层（js/hw.js）的接口 ─────────────
  // 读：游戏此刻的状态（章、模式、器形、名字……）；做：硬件输入能触发的动作（都只在“此刻本来就能做”时才生效）
  function hwNearGoal() {
    if (!S.world || S.mode !== 'play') return 99; var c = leader(); if (!c || !c.node) return 99; var d = 99;
    S.world.nodes.forEach(function (n) { if (n.goal || n.goal2) { var a = c.node.stand, b = n.stand; d = Math.min(d, Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])); } });
    return d;
  }
  window.CQ = {
    S: S, C: C, save: save, LEVELS: LEVELS, CRAFT: CRAFT(), FORMS: FORMS, EMB: EMB, VP0: VP0,
    form: function () { return FORM; }, vp: function () { return VP; }, vfit: function () { return VFIT; }, vpv: function () { return VPV; },
    vasePath: vasePath, photo: function () { return { img: V8.img, det: V8.det, ok: V8.ok, id: V8.id, w: PH() && PH().w, h: PH() && PH().h }; },
    shareCard: function () { return makeShareCard(); }, emblem: function (k) { return emblem(EMB[k]); }, chLabel: chLabel,
    qige: qige, craftLine: function () { return craftLine(); }, name: NAME, qiNo: qiNo, qiWhy: qiWhy, qiLine: qiLine, cnDate: cnDate, // 第十三版：热敏成器签要用的「行迹」（没亲自走过的章按路网补一条）
    trails: function () { return CRAFT().map(function (lv, i) { var t = TRAIL[i] && TRAIL[i].walk.length > 1 ? TRAIL[i] : fallbackTrail(i); return { walk: t.walk.map(function (w) { return w.slice(0, 3); }), fill: t.fill || [], polish: t.polish || [], crack: t.crack || 0, tree: t.tree || null }; }); }, nearGoal: hwNearGoal, glyph: clText, DONE: phaseAt(99, 0, 1, 1, 2, 2, 3, 3, 4, 4, 5), FONT: FONT,
    act: {
      tap: function () { // 器座上放铜胎、按一下触摸片……都可以当作「轻触继续」
        var m = S.mode;
        if (m === 'open') { var ph = S.op && S.op.ph; if (ph === 'photo') { opTap(); return true; } return false; }
        if (m === 'card') { cardTap(); return true; } if (m === 'trans') { transTap(); return true; } if (m === 'inter') { interTap(); return true; }
        if (m === 'end' && S.canContinue) { nextLevel(); return true; } return false;
      },
      pull: function () { if (S.mode === 'open' && S.op.ph === 'photo') { opGo('enter'); return true; } return false; }, // 第十七版·二：从器座上拿起铜胎 = 镜头入器（开篇不再擦色）
      wipe: function () { if (S.mode === 'open' && S.op.ph === 'photo') { opTap(); return true; } return false; }, // 摩挲触摸带 = 轻触继续
      knock: function (tag) { // 实体铜胎上敲一下 = 制胎落一锤（节奏也记进器缘手迹）
        if (S.mode !== 'play' || !S.def || S.def.feel !== 'hammer') return false;
        S.knock = (S.knock || 0) + 1; AU.knock(S.knock); HAP('copper'); S.vdHit = 1; qiCount('knocks', 'hw' + (tag || '') + S.knock); HWE('knock', { n: S.knock, hw: 1 }); S.fac.forEach(function (f) { if (f.knock) f.knock(); }); if (C[0].on && !C[0].step) C[0].nod = 0.7;
        if (S.vdeco) { var q = S.vdeco.pos; burst([q[0], q[1] + 0.35, q[2]], 10, '#ffcf8a', 2.2, 0.6, 2); } return true;
      },
      orbit: function (dy, dp) { // 转动实体铜胎 = 转视角（弧度，相对拿起时）
        if (S.mode !== 'play' || S.ptr || S.camAnim || anyPartAnim()) return false;
        if (!S.orbit) { S.orbit = { y0: CAMA.yaw, p0: CAMA.pitch, hw: 1 }; S.orbAnim = null; S.world.view = 'free'; C.forEach(function (c) { c.path = []; }); }
        if (!S.orbit.hw) return false; var o = S.orbit; setCam(o.y0 + dy, clamp(o.p0 + dp, 0.08, TOPP)); fitCamera();
        var top = CAMA.pitch > 1.25; if (hasRing() && top !== !!o.near) { o.near = top; if (top) { AU.orbit(0); HAP('tap'); } } return true;
      },
      orbitEnd: function () { if (S.orbit && S.orbit.hw) { endOrbit(); return true; } return false; },
      seam: function (dir) { // 左右倾铜胎 = 拨金丝裂隙一档
        if (S.mode !== 'play' || !S.def.seam || S.seamDrag || S.seamAnim) return false;
        var st = S.def.seam.stops, i = st.indexOf(S.world.seam), j = clamp(i + dir, 0, st.length - 1); if (j === i || i < 0) return false;
        S.seamV = st[j]; endSeam(true); return true;
      },
      polish: function (k) { // 用布擦实体铜胎 = 磨离领路人最近的那块残阶
        if (S.mode !== 'play') return false; var c = leader(), best = null, bd = 1e9;
        S.world.parts.forEach(function (p) { if (!p.rough || p.polished) return; p.nodes.forEach(function (n) { var d = c && c.node ? Math.hypot(n.c[0] - c.node.c[0], n.c[2] - c.node.c[2]) + Math.abs(n.c[1] - c.node.c[1]) : 0; if (d < bd) { bd = d; best = p; } }); });
        if (!best) return false; S.scrub = { part: best, x: 0, y: 0, e: 0, virtual: 1 }; var d = (k || 0.05) * S.cam.ppu * 9 * Math.max(1, best.nodes.length * 0.6); scrubMove(d, 0); S.scrub = null; return true;
      },
      select: function (i) { if (S.mode === 'play' && canSel()) { select(i); return true; } return false; },
      home: function () { if (S.mode === 'play' && !atHome() && !S.camAnim) { goHome(); return true; } return false; }, // 铜胎放回原姿态：从俯看回到原来的视角
      name: function (n) { var v = cleanName(n); if (!v) return false; if ($('namecard').classList.contains('on')) { $('nmin').value = v; $('nmerr').textContent = '名帖上的名字'; } else { save.name = v; persist(); applyName(); } return true; },
      confirmName: function () { if ($('namecard').classList.contains('on')) { confirmName(); return true; } return false; },
      seed: function (str) { // 名帖的卡号做「器种」：你的器跟着卡走（只在这一程还没定形时）
        if (FORM) return false; var h = 2166136261; String(str).split('').forEach(function (ch) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0; }); save.seed = h || 1; persist(); return true;
      }
    }
  };
  // 第十六版：陈设、释奠两章写在 js/rite.js，这里把它要用的内部件交给它
  if (window.RITE) RITE.init({ S: S, C: C, R: R, G: G, M: M, L: L, AU: AU, save: save, persist: persist, proj: proj, hex: hex, mixc: mixc, mulc: mulc, rgba: rgba, clamp: clamp, ease: ease, GOLD: GOLD,
    fx: function () { return fx; }, W: function () { return W; }, H: function () { return H; }, UIK: function () { return UIK; }, ppu: function () { return S.cam.ppu; }, CAP: CAP,
    say: say, setHint: setHint, gdBad: gdBad, gdNote: gdNote, gdOk: gdOk, hintEvent: hintEvent, HWE: HWE, HAP: HAP, after: after, win: win, burst: burst, glowDot: glowDot, spaced: spaced, FONT: FONT, NAME: NAME, NM: NM,
    form: function () { return FORM; }, vp: function () { return FORM ? FORM.vp : VP; }, profAt: profAt, craft: craft, select: select, leader: leader, $: $,
    setCam: setCam, fitCamera: fitCamera, basis: function () { return [RX, UY, VZ]; }, FORMS: FORMS, extras3D: formExtras3D, decoOf: decoOf, WG: WG }); // 第十七版：终章的正面纵深镜头、五供供器

  // 先让终章拿到场景接口，再响应从地址栏直接进入的关卡。
  setMuteUI();
  S.pal = LEVELS[0].pal; S.def = LEVELS[0]; resize();
  var qs = /[?&]lv=(\d)/.exec(location.search);
  if (qs) enterChapter(clamp(+qs[1], 0, LEVELS.length - 1), false); else openScene();
  if (CAP) document.body.classList.add('cap');
  if (!CAP) requestAnimationFrame(frame);

  window.__sy = { focus: function (p, z) { var b = S.cam0, d = [p[0] - b.c[0], p[1] - b.c[1], p[2] - b.c[2]]; S.cine = { z: z, x: d[0] * RX[0] + d[1] * RX[1] + d[2] * RX[2], y: d[0] * UY[0] + d[1] * UY[1] + d[2] * UY[2] }; applyCine(); return S.cine; }, S: S, C: C, L: L, start: start, load: function (i) { ['title', 'levels', 'finale', 'card'].forEach(function (id) { $(id).classList.remove('on'); }); document.body.classList.remove('opening'); $('hud').classList.add('on'); $('chapter').classList.add('on'); loadLevel(i); S.mode = 'play'; S.ga = 1; S.cam.intro = 0; return 'ok'; }, proj: proj,
    tick: function (sec, step, noRender) { step = step || 1 / 60; var n = Math.max(1, Math.round(sec / step)); for (var i = 0; i < n; i++) { update(step); if (!noRender) drawFX(step); } if (!noRender) { render(); afterRender(); stageDraw(); } return S.mode; },
    draw: function () { render(); },
    walk: function (i, x, y, z) { var c = C[i], n = findNode(x, y, z); if (!n) return 'no node'; var p = L.path(c.step ? c.step.to : c.node, n, blockedFor(i)); if (!p) return 'no path'; c.path = p; return p.length; },
    set: function (id, st, dur) { var p = S.world.byId[id]; if (L.locked(S.world, p)) return 'locked'; animPart(p, st, dur || 0.6, ease); AU.snap(p.def.wire ? 'wire' : 'stone'); return 'ok'; },
    fill: function (id) { var p = S.world.byId[id], n = p.nodes[0]; tryFill(p, L.tPoint(p, p.val, [n.c[0], n.c[1] + 0.5, n.c[2]])); return p.fillK > 0 || S.fills.length ? 'ok' : 'spill'; },
    polish: function (id, k) { var p = S.world.byId[id]; S.scrub = { part: p, x: 0, y: 0, e: 0, virtual: 1 }; var d = (k || 0.2) * S.cam.ppu * 9 * Math.max(1, p.nodes.length * 0.6); scrubMove(d, 0); var r = p.polish; S.scrub = null; return r; },
    sel: function (i) { select(i); return S.sel; },
    view: function (v) { if (v === 'top') camTo(ISO_YAW, TOPP, 0.5, true); else if (v === 'side') camTo(SIDE_YAW, SIDE_P, 0.5, 'side'); else camTo(S.home.yaw, S.home.pitch, 0.5, false); return 'ok'; },
    seam: function (k) { if (!L.canSeam(S.world, k)) return 'locked'; S.seamV = S.seamV === null ? k : S.seamV; var v0 = S.seamV; S.seamDrag = { v0: v0 }; S.seamV = k; endSeam(true); return 'ok'; },
    orbit: function (dx, dy) { S.orbit = { y0: CAMA.yaw, p0: CAMA.pitch }; S.world.view = 'free'; orbitMove(dx, dy); return [CAMA.yaw, CAMA.pitch]; }, endOrbit: function () { endOrbit(); return 'ok'; },
    hap: HAP, trail: TRAIL, proj: proj, handleScr: function (id) { var p = S.world.byId[id]; return proj(handlePos(p, p.handles[0])); }, cellScr: function (id) { return proj(partCenter(S.world.byId[id])); }, seamScr: function () { return [seamX(S.seamV), seamBeadY()]; }, cam: function () { return [CAMA.yaw, CAMA.pitch, S.world.view]; }, savePNG: function () { var f = S.fin; void f; return 'ok'; },
    cont: function () { if (S.canContinue) nextLevel(); return S.mode; }, knock: function () { if (S.mode !== 'play' || !S.def || S.def.feel !== 'hammer') return 'no'; S.knock = (S.knock || 0) + 1; AU.knock(S.knock); S.vdHit = 1; S.fac.forEach(function (f) { if (f.knock) f.knock(); }); C[0].nod = 0.7; qiCount('knocks', S.knock * 7); return QI_LIVE; }, formInfo: function () { var F2 = FORM || FORMS[0]; return { id: F2.id, name: F2.name, full: F2.full, meta: F2.meta, src: F2.src, who: NAME(), why: qiWhy() }; }, vdeco: function () { return S.vdeco && S.vdeco.pos; }, name: function (n) { save.name = cleanName(n) || null; persist(); applyName(); return NAME(); }, say: function (l) { say(l); return 'ok'; }, journey: function () { newJourney(); return save.jn; },
    state: function () { return { mode: S.mode, idx: S.idx, won: S.won, chars: C.map(function (c) { return c.on && c.node && c.node.cell ? c.node.cell.join(',') : null; }), parts: S.world.parts.map(function (p) { return p.id + ':' + p.state + (p.filled ? 'F' : '') + (p.polished ? 'P' : ''); }) }; },
    title: function () { S.mode = 'title'; }, resize: resize, drawVase: drawVase, AU: AU,
    open: function () { openScene(); return 'ok'; }, opTap: function () { opTap(); return S.op.ph; }, opTo: function (ph) { for (var i = 0; i < 600 && S.mode === 'open' && S.op.ph !== ph; i++) { if (S.op.ph === 'photo' && S.op.ok) opTap(); for (var k = 0; k < 3; k++) update(1 / 30); } return S.mode === 'open' ? S.op.ph : S.mode; }, opLay: function () { return opLay(); }, tapScr: function (x, y) { tap(x, y); return S.mode; }, rub: function (id, x0, y0, x1, y1) { var p = S.world.byId[id]; S.scrub = { part: p, x: x0, y: y0, e: 0.5 }; scrubMove(x1, y1); S.scrub = null; return p.polish; }, qige: function () { return qige(); }, ask: function () { gdAsk(); return $('hint').textContent; }, gd: function () { return { st: GD.st, idle: GD.idle, wrong: GD.wrong, txt: GD.txt, note: GD.note, step: (gdStep() || {}).key || null }; }, enter: function (i, card) { enterChapter(i, !!card); return S.mode; }, tap: function () { if (S.mode === 'card') cardTap(); else if (S.mode === 'trans') transTap(); else if (S.mode === 'inter') interTap(); else if (S.mode === 'open') opTap(); return S.mode; }, inter: function () { startInter(); return S.mode; }, ci: function (ci) { return S.duo === 'ctrl' ? ci : S.lead; },
    craft: function () { var k = craft(), w = S.fac.filter(function (f) { return f.kind === 'well'; })[0], sh = S.fac.filter(function (f) { return f.kind === 'shadow'; })[0]; return { ore: save.oreColor, orePick: save.orePick || 0, glaze: save.glazeStyle, glazePick: save.glazePick || 0, glazeName: glzName(), seen: S.oreSeen || 0, en: hx(S.pc.en), en2: hx(S.pc.en2), main: k.main, line: craftLine(), well: w ? w.k.slice() : null, shadowV: sh ? sh.v : null }; },
    oreScr: function () { var f = S.fac.filter(function (q) { return q.kind === 'ore'; })[0]; return f ? f.items.map(function (it) { return proj([it.at[0], 0.62, it.at[2]]); }) : []; },
    panelScr: function () { var f = S.fac.filter(function (q) { return q.kind === 'glaze'; })[0]; return f ? f.items.map(function (it) { return proj(it.at); }) : []; },
    ore: function (id) { var f = S.fac.filter(function (q) { return q.kind === 'ore'; })[0], it = f && f.items.filter(function (q) { return q.ore.id === id; })[0]; if (it) chooseOre(id, it); else { save.oreColor = id; save.orePick = 1; persist(); } return save.oreColor; },
    glaze: function (id) { var f = S.fac.filter(function (q) { return q.kind === 'glaze'; })[0], it = f && f.items.filter(function (q) { return q.gz.id === id; })[0]; if (it) chooseGlaze(id, it); else { save.glazeStyle = id; save.glazePick = 1; persist(); } return save.glazeStyle; },
    trans: function (i) { startTrans(i); return 'ok'; }, setForm: function (id) { var i = formIdx(id); if (i < 0) return 'no'; lockForm(i, true); FINPAT = null; return FORM.id; }, finale: function () { startFinale(); return 'ok'; }, shareCard: function () { return makeShareCard(); }, form: function (id, now) { var i = formIdx(id); if (i < 0) return 'no form'; lockForm(i, now !== false); if (S.def && S.idx === 6) loadLevel(6); return FORM.id; }, unform: function () { FORM = null; save.form = null; persist(); morphTo(VP0, true); return 'ok'; }, qi: function (q) { if (q) { save.qi = q; shapeLive(); } return { form: FORM && FORM.id, live: QI_LIVE, qi: save.qi, feat: qiFeat(), pick: FORMS[qiPick(save.qi)].id, seed: save.seed, no: qiNo(), why: qiWhy(), vpv: VPV, fit: VFIT }; }, seed: function (n) { save.seed = n >>> 0; return n; }, realVase: function () { return !!(V8.ok & 1); }, win: function () { win(); return 'ok'; }, stageDraw: stageDraw, afterRender: afterRender, cine: function (o) { S.cine = o; applyCine(); return 'ok'; }, snap: snapshot, vasePath: vasePath, CARDC: CARDC, say: say, clText: clText, phaseAt: phaseAt, spaced: spaced, assemble: function () { S.edges = levelEdges(); S.ga = 0; S.cam.intro = 0; beginAssembly(); return S.mode; }, setVase: function (n) { S.vase.st = n; return n; }, LEVELS: LEVELS, mode: function () { return S.mode; },
    tapXY: function (x, y) { tap(x, y); return S.mode; }, hammer: function (id) { var p = S.world.byId[id]; if (!L.canHammer(S.world, p)) return 'far'; for (var k = 0; k < p.warp; k++) hammerTap(p); return 'ok'; }, warpScr: function (id) { var p = S.world.byId[id]; return p ? proj(L.tPoint(p, p.val, [partCenter(p)[0], p.nodes[0].c[1] + 0.45, partCenter(p)[2]])) : null; },
    busy: function () { return !!S.autoW || !!S.camAnim || !!S.orbAnim || !!S.seamAnim || (S.world && S.world.parts.some(function (p) { return p.warp && p.taps >= p.warp && !p.flat; })) || C.some(function (c) { return c.on && (c.step || c.path.length || c.fade); }) || S.world.parts.some(function (p) { return p.anim; }) || S.fills.length > 0 || S.beat > 0; } };
})();
