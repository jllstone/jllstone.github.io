/* 成器 · rite.js — 终章「释奠」（第十七版：三屏长卷 · 观礼）
 * 「陈设」不再单独成章，压成开头的「献器」：礼生走下长阶，从阿蓝手里接过她做的那件器，捧着一路上殿，放进五供的空位。
 * 镜头改成正面纵深（yaw 0）：中轴自屏幕下方伸向上方——屏一 阶下微光 · 屏二 乐舞中庭 · 屏三 殿堂穹顶。
 * 师徒始终留在阶下；必须操作只有两下（献器、举灯目送），其余是看，以及可点可不点的知识说明。
 * 七个仪节：迎神 · 奠帛 · 初献 · 亚献 · 终献 · 送神 · 望燎；乐章是合成的中和韶乐风格（audio.js 第 9–13 首），柷起敔止。
 * game.js 的钩子：RITE.deco（摆件）· RITE.load · RITE.tick · RITE.list · RITE.lights · RITE.fx · RITE.down/move/up · RITE.ask。
 */
(function (root) {
  'use strict';
  var A = null, MS = null, RS = { idx: -1 };
  var RITE = root.RITE = {};
  RITE.init = function (api) { A = api; };
  var PI = Math.PI;
  function cl(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function ez(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function lerp3(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }
  function xf(m, p) { return [m[0] * p[0] + m[4] * p[1] + m[8] * p[2] + m[12], m[1] * p[0] + m[5] * p[1] + m[9] * p[2] + m[13], m[2] * p[0] + m[6] * p[1] + m[10] * p[2] + m[14]]; }
  function H(h) { return A.hex(h); }
  function isRite() { return !!(A && A.S.def && A.S.def.rite); }

  // ═════════ 场地尺度（世界坐标；镜头从 +z 往 -z 看，屏幕上方 = -z 与 +y）═════════
  var G0 = 0.5, G1 = 2.5, G2 = 4.5;               // 阶下地面 · 月台 · 殿内地面
  var STAIR1 = { z0: 6.6, z1: 3.5, y0: G0, y1: G1, hw: 1.5 }, STAIR2 = { z0: -3.5, z1: -5.5, y0: G1, y1: G2, hw: 1.3 };
  var ALTAR = { x: 0, z: -9, len: 4.2, top: G2 + 0.62 };
  var SLOT_X = [-1.6, -0.8, 0, 0.8, 1.6], SLOT_K = ['gu', 'zhutai', 'lu', 'zhutai', 'gu'];
  var VH = { lu: 0.78, zhutai: 0.96, gu: 0.6 };   // 供器高（世界单位），按馆方标注 50.2 / 62.2 / 38.4 cm 同比例
  var LIAO = [4.4, G1, -4.4], SHRINE = [0, G2, -11.6];
  // 第十七版·二：开场的曲折长阶——山脚广场（y -5.5）→ 一折 → 二折 → 三折，上到阶下（G0）。三段梯各自探出在下一层台面的前沿
  var T_TOP = [-1.5, -3.5, -5.5], T_EDGE = [13.5, 17.5, 21.5];
  var FLIGHTS = [{ x: -4, z0: 16.0, z1: 13.5, y0: -1.5, y1: G0, hw: 0.95 }, { x: 4, z0: 20.5, z1: 17.5, y0: -3.5, y1: -1.5, hw: 0.95 }, { x: -5, z0: 24.5, z1: 21.5, y0: -5.5, y1: -3.5, hw: 0.95 }];
  var CLIMB = [[-5, -5.5, 27.4], [-5, -5.5, 24.5], [-5, -3.5, 21.5], [-5, -3.5, 21.0], [4, -3.5, 21.0], [4, -3.5, 20.5], [4, -1.5, 17.5], [4, -1.5, 17.0], [-4, -1.5, 17.0], [-4, -1.5, 16.0], [-4, G0, 13.5], [-3.1, G0, 12.6], [-2, G0, 12]];
  var COLS = [[-2.7, 9.4, 0.62, G0], [2.7, 9.4, 0.62, G0], [-6.2, 12.8, 0.7, G0], [6.2, 12.8, 0.7, G0], [-2.9, -6.8, 0.52, G2], [2.9, -6.8, 0.52, G2], [-2.9, -11.2, 0.52, G2], [2.9, -11.2, 0.52, G2], [-6.4, -9, 0.52, G2], [6.4, -9, 0.52, G2]];

  // ═════════ 一、静态摆件 ═════════
  var TOP = 0.62, BEAM_Y = G2 + 6.0;
  RITE.deco = function (g, p, x, c) {
    var t = x[0], au = A.GOLD, zh = H('#b4372a'), zhD = H('#7a2018'), yel = H('#c9a23a'), sb = H('#d6cebd'), sbD = H('#a9a08e'), ink = H('#1c1a1e'), i, k;
    if (t !== 'ritehall') return false;
    // 长阶（汉白玉）：屏一的阶 → 月台；月台 → 殿；第十七版·二：再加开场的三折长阶
    var flight = function (S2, X) {
      var n = Math.round((S2.y1 - S2.y0) / 0.25), dz = (S2.z1 - S2.z0) / n;
      for (k = 0; k < n; k++) { var y = S2.y0 + (k + 1) * 0.25, z = S2.z0 + (k + 0.5) * dz; g.m = 0; g.box(X, (y + S2.y0 - 1) / 2, z, S2.hw, (y - S2.y0 + 1) / 2, Math.abs(dz) / 2 + 0.002, k % 2 ? sb : sbD); }
      g.m = 0; [-1, 1].forEach(function (sg) { for (k = 0; k <= n; k++) { var u = k / n; g.box(X + sg * (S2.hw + 0.12), lerp(S2.y0, S2.y1, u) + 0.12, lerp(S2.z0, S2.z1, u), 0.1, 0.16, Math.abs(dz) / 2 + 0.01, sb); } }); // 两侧栏板
      g.m = 2; [-1, 1].forEach(function (sg) { g.rod([X + sg * (S2.hw + 0.12), S2.y0 + 0.3, S2.z0], [X + sg * (S2.hw + 0.12), S2.y1 + 0.3, S2.z1], 0.022, au, 5); }); // 栏板上一道金
    };
    [STAIR1, STAIR2].forEach(function (S2) { flight(S2, 0); });
    FLIGHTS.forEach(function (F) { flight(F, F.x); });
    // 三层台面的前沿：汉白玉栏杆（留出梯口）+ 台壁上一道雕花带
    T_EDGE.forEach(function (ze, ti) {
      var ty0 = ti === 0 ? G0 : T_TOP[ti - 1], gap = FLIGHTS[ti].x;
      g.m = 0; for (i = -11; i <= 11; i++) { if (Math.abs(i - gap) <= 1.4) continue; g.box(i, ty0 + 0.28, ze - 0.08, 0.5, 0.05, 0.05, sb); g.box(i - 0.5, ty0 + 0.22, ze - 0.08, 0.05, 0.22, 0.05, sbD); g.m = 2; g.box(i - 0.5, ty0 + 0.46, ze - 0.08, 0.06, 0.02, 0.06, au); g.m = 0; }
      g.m = 0; g.box(0, ty0 - 0.35, ze + 0.005, 12, 0.12, 0.01, sbD); g.m = 2; g.box(0, ty0 - 0.2, ze + 0.012, 12, 0.012, 0.006, au); g.box(0, ty0 - 0.5, ze + 0.012, 12, 0.012, 0.006, au);
      for (i = -11; i <= 11; i += 2) { if (Math.abs(i - gap) < 1.6) continue; g.m = 0; g.box(i, ty0 - 1.1, ze + 0.008, 0.72, 0.42, 0.006, zh); g.m = 2; g.box(i, ty0 - 1.1, ze + 0.011, 0.6, 0.31, 0.004, au); g.m = 0; g.box(i, ty0 - 1.1, ze + 0.014, 0.56, 0.27, 0.004, zh); g.m = 3; g.e = 0.1; g.cyl(i, ty0 - 1.1, ze + 0.018, 0.14, 0.14, 0.004, i % 4 ? H('#2f8f8a') : H('#2a4f9a'), 12, 'z'); g.e = 0; } // 台壁：朱地金框的团花板
      // 梯口一座牌楼：两根朱柱、青绿彩画额枋、金色琉璃顶——一层层穿门而上
      if (ti === 0) return; // 最上一层梯口就是阶下，师徒停在这里——不再立牌楼挡着他们
      var gx = gap, gz = ze - 0.7, gh = 3.0, tq0 = H('#2f8f8a'), bl0 = H('#2a4f9a'), tile0 = H('#cf9d36');
      [-1, 1].forEach(function (sg) { g.m = 0; g.cyl(gx + sg * 1.5, ty0, gz, 0.2, 0.2, 0.25, sb, 12); g.cyl(gx + sg * 1.5, ty0 + 0.25, gz, 0.14, 0.14, gh - 0.25, zh, 12); g.m = 2; g.cyl(gx + sg * 1.5, ty0 + 0.25, gz, 0.15, 0.15, 0.05, au, 12); });
      g.m = 0; g.box(gx, ty0 + gh - 0.1, gz, 1.85, 0.16, 0.14, bl0); g.box(gx, ty0 + gh - 0.1, gz + 0.142, 1.6, 0.1, 0.004, tq0); g.m = 2; g.box(gx, ty0 + gh + 0.07, gz, 1.9, 0.015, 0.15, au); g.box(gx, ty0 + gh - 0.27, gz, 1.9, 0.015, 0.15, au);
      g.m = 0; g.box(gx, ty0 + gh + 0.32, gz, 0.5, 0.2, 0.03, zh); g.m = 2; g.box(gx, ty0 + gh + 0.32, gz + 0.03, 0.42, 0.14, 0.004, au);
      g.m = 0; g.box(gx, ty0 + gh + 0.62, gz, 2.1, 0.08, 0.34, tile0); g.box(gx, ty0 + gh + 0.74, gz, 1.7, 0.06, 0.2, tile0); g.m = 2; g.rod([gx - 2.1, ty0 + gh + 0.6, gz + 0.3], [gx - 2.25, ty0 + gh + 0.85, gz + 0.38], 0.05, au, 5); g.rod([gx + 2.1, ty0 + gh + 0.6, gz + 0.3], [gx + 2.25, ty0 + gh + 0.85, gz + 0.38], 0.05, au, 5);
    });
    // 山脚广场两侧的石狮座与灯（小尺度，衬出台阶之高）
    g.m = 0; [-1, 1].forEach(function (sg) { var X0 = -5 + sg * 1.6, Z0 = 26.2; g.box(X0, -5.5 + 0.25, Z0, 0.28, 0.25, 0.28, sb); g.box(X0, -5.5 + 0.62, Z0, 0.2, 0.12, 0.2, sbD); g.m = 2; g.sphere(X0, -5.5 + 0.86, Z0, 0.14, 0.12, 0.14, au, 8); g.m = 0; });
    // 月台前沿的汉白玉栏杆（留出中轴的阶口）
    g.m = 0; for (i = -10; i <= 10; i++) { if (Math.abs(i) <= 1) continue; g.box(i, G1 + 0.28, 3.42, 0.5, 0.05, 0.05, sb); g.box(i - 0.5, G1 + 0.22, 3.42, 0.05, 0.22, 0.05, sbD); }
    for (i = -10; i <= 10; i++) { if (Math.abs(i) <= 1) continue; g.box(i, G2 + 0.28, -5.58, 0.5, 0.05, 0.05, sb); g.box(i - 0.5, G2 + 0.22, -5.58, 0.05, 0.22, 0.05, sbD); }
    // 巨柱：朱漆，越往上越沉进暗里（逐段压暗，像没入夜空）；柱础汉白玉、金箍
    var dark = H('#0a0d1c');
    COLS.forEach(function (q) {
      var X = q[0], Z = q[1], r = q[2], y0 = q[3], segs = 14, hh = 1.9;
      g.m = 0; g.cyl(X, y0, Z, r * 1.45, r * 1.35, 0.3, sb, 16); g.m = 2; g.cyl(X, y0 + 0.3, Z, r * 1.06, r * 1.06, 0.08, au, 16);
      if (y0 >= G2) { segs = 3; hh = (BEAM_Y - y0 - 0.38) / 3; } // 殿内的柱子顶到彩画梁枋
      for (k = 0; k < segs; k++) { g.m = 0; g.cyl(X, y0 + 0.38 + k * hh, Z, r, r, hh + 0.01, zh, 18); if (k % 2 === 1 || y0 >= G2) { g.m = 2; g.cyl(X, y0 + 0.38 + (k + 1) * hh - 0.04, Z, r * 1.035, r * 1.035, 0.08, au, 18); } } // 第十七版·二：朱漆通体明亮，隔段一道金箍
      g.m = 2; g.cyl(X, y0 + 3.4, Z, r * 1.03, r * 1.03, 0.05, au, 18); void dark;
    });
    // 殿内：后墙暗红、神龛与「至圣先师」神位、拜垫
    g.m = 0; g.box(0, G2 + 3.2, -13.4, 12.4, 3.2, 0.1, H('#a8382c')); g.m = 2; g.box(0, G2 + 6.1, -13.32, 12.4, 0.08, 0.03, au); g.box(0, G2 + 0.3, -13.32, 12.4, 0.05, 0.03, au); // 殿后朱墙
    // 第十七版·二「天宫」：彩画梁枋、斗拱、金色琉璃重檐——越往上越华丽
    var tq = H('#2f8f8a'), bl = H('#2a4f9a'), lv = H('#3f7d4c'), tile = H('#d29f3c'), tileD = H('#8f6420');
    [-6.8, -11.2].forEach(function (zb, bi) {
      g.m = 0; g.box(0, BEAM_Y + 0.25, zb, 7.4, 0.25, 0.2, bl); g.box(0, BEAM_Y + 0.25, zb + 0.205, 7.2, 0.16, 0.004, tq);
      g.m = 2; g.box(0, BEAM_Y + 0.5, zb + 0.21, 7.4, 0.02, 0.006, au); g.box(0, BEAM_Y, zb + 0.21, 7.4, 0.02, 0.006, au);
      for (i = -6; i <= 6; i++) { g.m = 3; g.e = 0.1; g.cyl(i * 1.1, BEAM_Y + 0.25, zb + 0.21, 0.13, 0.13, 0.006, i % 2 ? H('#e7a79c') : H('#e9c34e'), 12, 'z'); g.e = 0; g.m = 2; g.cyl(i * 1.1, BEAM_Y + 0.25, zb + 0.216, 0.05, 0.05, 0.004, au, 10, 'z'); } // 旋子彩画
      if (bi === 0) for (i = -7; i <= 7; i++) { g.m = 2; g.box(i * 0.98, BEAM_Y + 0.62, zb, 0.12, 0.1, 0.16, au); g.m = 0; g.box(i * 0.98, BEAM_Y + 0.8, zb, 0.2, 0.06, 0.2, i % 2 ? tq : lv); g.box(i * 0.98 + 0.49, BEAM_Y + 0.66, zb + 0.1, 0.24, 0.12, 0.004, bl); } // 斗拱
    });
    var roofQ = function (a, b, c2, d, col) { var u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(n[0], n[1], n[2]) || 1; n = [n[0] / l, n[1] / l, n[2] / l]; if (n[1] < 0) n = [-n[0], -n[1], -n[2]]; g.v(a, n, col); g.v(b, n, col); g.v(c2, n, col); g.v(a, n, col); g.v(c2, n, col); g.v(d, n, col); };
    [[BEAM_Y + 1.0, 9.4, 5.6, BEAM_Y + 3.2, -5.2, -10.2, 6.2], [BEAM_Y + 3.6, 6.6, 4.2, BEAM_Y + 5.4, -7.4, -10.6, 4.6]].forEach(function (rf) { // 下檐、上檐
      var y0r = rf[0], w0 = rf[1], w1 = rf[2], y1r = rf[3], z0r = rf[4], z1r = rf[5];
      g.m = 0; roofQ([-w0, y0r, z0r], [w0, y0r, z0r], [w1, y1r, z1r], [-w1, y1r, z1r], tile);
      roofQ([w0, y0r, z0r], [w1, y1r, z1r], [w1, y1r, z1r - 2], [w0, y0r, z1r - 4], tileD); roofQ([-w0, y0r, z0r], [-w1, y1r, z1r], [-w1, y1r, z1r - 2], [-w0, y0r, z1r - 4], tileD);
      g.m = 0; for (i = 0; i <= 36; i++) { var u2 = i / 36, xa = lerp(-w0, w0, u2), xb = lerp(-w1, w1, u2); g.rod([xa, y0r + 0.06, z0r], [xb, y1r + 0.06, z1r], 0.07, i % 2 ? tileD : H('#b9852c'), 6); } g.m = 2; // 筒瓦
      g.rod([-w0 - 0.2, y0r - 0.02, z0r + 0.05], [w0 + 0.2, y0r - 0.02, z0r + 0.05], 0.09, au, 6); // 檐口金边
      g.rod([-w0 - 0.2, y0r - 0.02, z0r + 0.05], [-w0 - 0.5, y0r + 0.35, z0r + 0.2], 0.08, au, 6); g.rod([w0 + 0.2, y0r - 0.02, z0r + 0.05], [w0 + 0.5, y0r + 0.35, z0r + 0.2], 0.08, au, 6); // 起翘
      g.m = 0; g.box(0, y0r - 0.25, (z0r + z1r) / 2, w0 - 0.3, 0.02, (z1r - z0r) / -2, H('#1f4a52')); // 檐下青绿
      if (rf[6] < 5) { g.m = 2; g.box(0, y1r + 0.12, z1r, w1 + 0.2, 0.14, 0.14, tileD); g.rod([-w1 - 0.1, y1r + 0.1, z1r], [-w1 - 0.25, y1r + 0.75, z1r + 0.1], 0.1, au, 6); g.rod([w1 + 0.1, y1r + 0.1, z1r], [w1 + 0.25, y1r + 0.75, z1r + 0.1], 0.1, au, 6); } // 正脊与两端鸱吻
    });
    g.m = 0; g.box(0, BEAM_Y + 3.4, -6.9, 6.4, 0.3, 0.04, H('#a8382c')); g.m = 2; g.box(0, BEAM_Y + 3.4, -6.86, 0.9, 0.22, 0.01, H('#1f3a7a')); g.box(0, BEAM_Y + 3.4, -6.85, 0.96, 0.26, 0.004, au); // 重檐之间的朱墙与匾额
    var X = SHRINE[0], zf = SHRINE[2], h0 = G2 + 0.15;
    g.box(X, h0 + 1.25, zf, 0.9, 1.25, 0.14, zh); g.box(X, h0 + 1.15, zf + 0.15, 0.66, 1.05, 0.02, H('#2a1210'));
    g.m = 2; g.box(X, h0 + 2.55, zf + 0.06, 1.02, 0.08, 0.22, au); g.box(X - 0.84, h0 + 1.25, zf + 0.16, 0.035, 1.25, 0.035, au); g.box(X + 0.84, h0 + 1.25, zf + 0.16, 0.035, 1.25, 0.035, au);
    g.m = 0; g.box(X, h0 + 0.8, zf + 0.26, 0.18, 0.6, 0.035, zh); g.m = 2; g.box(X, h0 + 0.8, zf + 0.3, 0.195, 0.62, 0.006, au); g.m = 0; g.box(X, h0 + 0.8, zf + 0.306, 0.155, 0.57, 0.004, zh);
    g.m = 2; for (i = 0; i < 6; i++) g.box(X, h0 + 1.22 - i * 0.17, zf + 0.312, 0.045, 0.035, 0.002, au);
    g.m = 5; g.box(0, G2 + 0.02, -7.9, 0.42, 0.02, 0.32, H('#9a2a24')); g.m = 2; g.box(0, G2 + 0.042, -7.9, 0.36, 0.002, 0.27, yel);
    // 供案：朱漆案面 + 明黄桌围
    var hw = ALTAR.len / 2, hd = 0.42, ty = ALTAR.top, by = G2, Z2 = ALTAR.z;
    g.m = 0; g.box(0, ty - 0.035, Z2, hw, 0.035, hd, zh); g.m = 2; g.box(0, ty - 0.004, Z2 + hd, hw, 0.006, 0.006, au);
    g.m = 0; [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (s) { g.box(s[0] * (hw - 0.07), by + (TOP - 0.07) / 2, Z2 + s[1] * (hd - 0.07), 0.05, (TOP - 0.07) / 2, 0.05, zhD); });
    g.m = 5; g.box(0, by + TOP * 0.5, Z2 + hd + 0.01, hw - 0.02, TOP * 0.42, 0.008, yel);
    g.m = 2; g.box(0, by + TOP * 0.9, Z2 + hd + 0.02, hw - 0.02, 0.012, 0.004, au); g.box(0, by + TOP * 0.12, Z2 + hd + 0.02, hw - 0.02, 0.01, 0.004, au);
    for (i = 0; i < 5; i++) { g.cyl(SLOT_X[i], by + TOP * 0.42, Z2 + hd + 0.019, 0.1, 0.1, 0.004, au, 14, 'z'); }
    // 篚与爵的小案（奠帛、献爵从这里取）
    var stx = -1.9, stz = -7.6, st = G2 + 0.48; g.m = 0; g.box(stx, st - 0.02, stz, 0.32, 0.02, 0.22, zh); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (s) { g.box(stx + s[0] * 0.27, G2 + 0.23, stz + s[1] * 0.17, 0.025, 0.23, 0.025, zhD); });
    g.m = 0; g.box(stx - 0.13, st + 0.04, stz, 0.12, 0.04, 0.09, H('#7a5a32')); g.m = 5; g.box(stx - 0.13, st + 0.085, stz, 0.1, 0.01, 0.075, H('#f0ead8'));
    // 钟架与磬架：退在月台两侧（x = ±5.1），像大剧院的侧幕
    RS.racks = [];
    [[-5.1, -2.2, 'zhong'], [-5.1, 1.0, 'qing'], [5.1, -2.2, 'zhong'], [5.1, 1.0, 'qing']].forEach(function (q) {
      var RX = q[0], RZ = q[1], wdk = H('#3e2a24'), bz = H('#a8784a'), qs = H('#5d6a6a'), sd = RX < 0 ? 1 : -1;
      g.m = 0; [-0.62, 0.62].forEach(function (dz) { g.box(RX, G1 + 0.75, RZ + dz, 0.04, 0.75, 0.04, wdk); g.box(RX, G1 + 0.08, RZ + dz, 0.16, 0.08, 0.1, wdk); });
      g.box(RX, G1 + 1.48, RZ, 0.05, 0.04, 0.72, wdk); g.box(RX, G1 + 1.0, RZ, 0.035, 0.03, 0.66, wdk); g.m = 2; g.box(RX, G1 + 1.53, RZ, 0.055, 0.012, 0.74, au);
      for (k = 0; k < 4; k++) { var bzz = RZ - 0.45 + k * 0.3;
        if (q[2] === 'zhong') { g.m = 1; g.lathe(RX, G1 + 1.12 - k * 0.02, bzz, [[0.1 - k * 0.008, 0], [0.11 - k * 0.008, 0.05], [0.1 - k * 0.008, 0.2], [0.06, 0.25], [0, 0.26]], bz, 6); g.m = 0; g.rod([RX, G1 + 1.38, bzz], [RX, G1 + 1.46, bzz], 0.008, ink, 4); }
        else { g.m = 0; g.box(RX, G1 + 1.28 - (k % 2) * 0.04, bzz, 0.02, 0.07, 0.11, qs); g.rod([RX, G1 + 1.36, bzz], [RX, G1 + 1.46, bzz], 0.006, ink, 4); }
      }
      RS.racks.push({ p: [RX, G1, RZ], sd: sd, kind: q[2] });
    });
    // 石燎炉：月台右后角（屏三右下角）
    var gr = H('#4a5a5c'), lx = LIAO[0], lz = LIAO[2], lb = LIAO[1];
    g.m = 0; g.box(lx, lb + 0.42, lz, 0.42, 0.42, 0.42, gr); g.box(lx, lb + 0.9, lz, 0.5, 0.06, 0.5, H('#3a4648')); g.cyl(lx, lb + 0.96, lz, 0.22, 0.04, 0.34, gr, 8);
    g.box(lx, lb + 0.4, lz + 0.425, 0.18, 0.18, 0.004, ink);
    g.m = 0; return true;
  };

  // ═════════ 二、动态网格：供器、人物、手中物 ═════════
  // 供器从 game.js 的器形剖面（FORMS[].vp）车出来；纹带位置用 decoOf()（与 2D 器影同一套）。
  // mine：玩家这一程做的那件，釉色按她在矿壁、铜壁上挑的；另外四件按五供本色（松石地彩莲）。
  function buildVessel(id, mine) {
    var Gm = A.G, g = new Gm.Geo(), F = A.FORMS.filter(function (f) { return f.id === id; })[0], P = F.vp, hh = VH[id], au = A.GOLD, WG = A.WG, i, k;
    var kc = mine ? A.craft() : { ground: WG.tq, heads: [WG.co, WG.ye, WG.wh, WG.pk], leaf: WG.bl }, gnd = H(kc.ground), heads = (kc.heads || [kc.flower]).map(H);
    var r = function (y) { return Math.max(0.004, A.profAt(P, y) * hh * 0.5); }, prof = [], N = 60;
    for (i = 0; i <= N; i++) prof.push([r(i / N), i / N * hh]);
    g.m = 3; g.e = 0.06; g.lathe(0, 0, 0, prof, gnd, 22); g.e = 0;
    A.decoOf(F).forEach(function (b) {
      var y0 = b[0], y1 = b[1], ty = b[2], ym = (y0 + y1) / 2;
      if (ty === 'gilt' || ty === 'meander') { var band = []; for (k = 0; k <= 6; k++) { var yy = y0 + (y1 - y0) * k / 6; band.push([r(yy) + 0.003, yy * hh]); } g.m = ty === 'gilt' ? 2 : 3; g.lathe(0, 0, 0, band, ty === 'gilt' ? au : H(WG.bl), 22); if (ty === 'meander') { g.m = 2; g.cyl(0, y0 * hh, 0, r(y0) + 0.005, r(y0) + 0.005, 0.006, au, 22); g.cyl(0, y1 * hh - 0.006, 0, r(y1) + 0.005, r(y1) + 0.005, 0.006, au, 22); } }
      if (ty === 'leaf') { var band2 = []; for (k = 0; k <= 6; k++) { var y2 = y0 + (y1 - y0) * k / 6; band2.push([r(y2) + 0.002, y2 * hh]); } g.m = 3; g.lathe(0, 0, 0, band2, H(WG.pk), 22); g.m = 3; for (k = 0; k < 8; k++) { var a = k / 8 * 6.2832; g.rod([Math.cos(a) * (r(y0) + 0.006), y0 * hh, Math.sin(a) * (r(y0) + 0.006)], [Math.cos(a) * (r(y1 - 0.03) + 0.006), (y1 - 0.03) * hh, Math.sin(a) * (r(y1 - 0.03) + 0.006)], 0.011, H(k % 2 ? WG.bl : WG.gr), 4); } }
      if (ty === 'lotus' && (y1 - y0) > 0.08) { g.m = 3; g.e = 0.12; var n = Math.max(5, Math.round(r(ym) * 60)); for (k = 0; k < n; k++) { var a2 = k / n * 6.2832 + ym * 7, rr = r(ym) + 0.004, sz = Math.min(0.035, (y1 - y0) * hh * 0.22); g.sphere(Math.cos(a2) * rr, ym * hh, Math.sin(a2) * rr, sz, sz, sz, heads[k % heads.length], 6); } g.e = 0; }
    });
    if (F.ext === 'lu') A.extras3D(g, 0, 0, 0, hh, F, gnd, au);
    if (id === 'gu') { g.m = 0; g.cyl(0, hh * 0.999, 0, r(1) * 0.86, r(1) * 0.86, 0.002, [0.08, 0.05, 0.04], 22); }
    if (id === 'zhutai') { g.m = 2; g.cyl(0, hh * 0.89, 0, 0.004, 0.002, hh * 0.11, au, 6); }
    return A.R.mesh(g);
  }
  function buildCandle() { var g = new A.G.Geo(); g.m = 0; g.cyl(0, 0, 0, 0.034, 0.032, 0.2, H('#b8281e'), 12); g.m = 6; g.e = 1; g.sphere(0, 0.23, 0, 0.018, 0.034, 0.018, [1, 0.78, 0.4], 8); g.e = 0; return A.R.mesh(g); }
  function buildFlowers() { var g = new A.G.Geo(), k; for (k = 0; k < 3; k++) { var a = k * 2.1, dx = Math.cos(a) * 0.04, dz = Math.sin(a) * 0.04; g.m = 0; g.rod([0, 0, 0], [dx * 2, 0.24 + k * 0.04, dz * 2], 0.005, H('#3f6a3c'), 4); g.m = 3; g.e = 0.15; g.sphere(dx * 2, 0.26 + k * 0.04, dz * 2, 0.04, 0.03, 0.04, H(k === 1 ? '#f4ecdb' : '#e7a79c'), 8); g.e = 0; g.m = 0; g.sphere(dx * 2 + 0.05, 0.16, dz * 2, 0.045, 0.012, 0.03, H('#3f7d4c'), 6); } return A.R.mesh(g); }
  function buildCone() { var g = new A.G.Geo(); g.m = 6; g.e = 1; g.cyl(0, 0, 0, 1.15, 0.12, 1, [1, 0.9, 0.7], 24); g.e = 0; return A.R.mesh(g); }
  function buildPool() { var g = new A.G.Geo(); g.m = 6; g.e = 1; for (var k = 0; k < 4; k++) g.cyl(0, k * 0.002, 0, 1.2 - k * 0.26, 1.2 - k * 0.26, 0.002, [1, 0.9, 0.7], 28); g.e = 0; return A.R.mesh(g); }
  function buildDrape() { // 高空垂落的深红纱幔（下缘一道金）
    var g = new A.G.Geo(); g.m = 5; for (var k = 0; k < 10; k++) { var f = k / 9; g.box(0, -k * 1.6 - 0.8, 0, 0.7 - 0.05 * Math.sin(k), 0.81, 0.025, A.mixc(H('#c8402e'), H('#e9b44a'), cl(1 - f * 1.2, 0, 1) * 0.5)); }
    g.m = 2; g.box(0, -16.05, 0.01, 0.66, 0.04, 0.03, A.GOLD); return A.R.mesh(g);
  }
  // ── 人物（第十六版按《成器》人物立绘图集重做）──
  function buildFig(o) {
    var Gm = A.G, R = A.R, robe = H(o.robe), robe2 = H(o.robe2 || o.robe), skin = H('#f2c4a2'), skinD = H('#e2a982'), hair = H('#1c1a1e'), blk = H('#16141a'), red = H('#a8302a'), st = o.stout || 1, g, k;
    g = new Gm.Geo(); g.m = 5; g.lathe(0, 0, 0, [[0.19 * st, 0], [0.196 * st, 0.02], [0.176 * st, 0.17], [0.158 * st, 0.3]], robe, 8);
    g.m = 0; g.box(-0.06, 0.016, 0.06, 0.045, 0.016, 0.07, blk); g.box(0.06, 0.016, 0.06, 0.045, 0.016, 0.07, blk);
    var lower = R.mesh(g);
    g = new Gm.Geo(); g.m = 5; g.lathe(0, 0, 0, [[0.158 * st, 0], [0.16 * st, 0.12], [0.15 * st, 0.24], [0.12 * st, 0.3], [0.07, 0.34], [0, 0.345]], robe, 8);
    if (o.belt) { g.m = 5; g.cyl(0, 0.02, 0, 0.163 * st, 0.163 * st, 0.04, H(o.belt), 8); }
    if (o.buzi === 'frame') { g.m = 0; g.box(0, 0.17, 0.152 * st, 0.07, 0.07, 0.008, H(o.buziC || '#3a4a6a')); g.m = 2; g.box(0, 0.17, 0.157 * st, 0.075, 0.075, 0.003, A.GOLD); g.m = 0; g.box(0, 0.17, 0.159 * st, 0.06, 0.06, 0.003, H(o.buziC || '#3a4a6a')); }
    if (o.buzi === 'outline') { g.m = 0; var yq = 0.17, zq = 0.152 * st; g.box(0, yq + 0.06, zq, 0.06, 0.006, 0.004, H('#f0b84a')); g.box(0, yq - 0.06, zq, 0.06, 0.006, 0.004, H('#f0b84a')); g.box(-0.06, yq, zq, 0.006, 0.06, 0.004, H('#f0b84a')); g.box(0.06, yq, zq, 0.006, 0.06, 0.004, H('#f0b84a')); }
    if (o.buttons) { g.m = 2; for (k = 0; k < 4; k++) g.box(0.03, 0.27 - k * 0.07, 0.156 * st, 0.008, 0.008, 0.004, A.GOLD); }
    g.m = 5; g.cyl(0, 0.3, 0, 0.07, 0.065, 0.04, robe2, 8);
    var hy = 0.47;
    if (o.head === 'round') { g.m = 0; g.sphere(0, hy, 0, 0.13, 0.125, 0.12, skin, 9); } else { g.m = 0; g.box(0, hy, 0, 0.11, 0.115, 0.105, skin); }
    g.box(-0.125, hy - 0.01, 0, 0.014, 0.03, 0.022, skinD); g.box(0.125, hy - 0.01, 0, 0.014, 0.03, 0.022, skinD);
    g.box(-0.045, hy + 0.01, 0.112, 0.012, 0.014, 0.004, blk); g.box(0.045, hy + 0.01, 0.112, 0.012, 0.014, 0.004, blk);
    // 第十七版·二：后脑不再是一整块黑——剃过的后脑是肤色，正中一道较宽的竖向黑线（辫根），顺下来接成辫子
    var bz = o.head === 'round' ? -0.118 : -0.106; g.box(0, hy + 0.02, bz - 0.006, 0.032, 0.085, 0.008, hair); g.rod([0, hy - 0.06, bz - 0.012], [0, hy - 0.2, bz - 0.04], 0.024, hair, 6); g.rod([0, hy - 0.2, bz - 0.04], [0, hy - 0.3, bz - 0.05], 0.016, hair, 6);
    if (o.beard) { g.m = 0; g.cyl(0, hy - 0.24, 0.1, 0.006, 0.04, 0.13, H('#2a2622'), 6); }
    var ht = hy + 0.11;
    if (o.hat === 'nuan') { g.m = 0; g.cyl(0, ht - 0.02, 0, 0.165, 0.15, 0.07, blk, 10); g.m = 5; g.cyl(0, ht + 0.05, 0, 0.11, 0.02, 0.07, red, 8); g.m = 2; g.sphere(0, ht + 0.13, 0, 0.026, H(o.knob || '#c8c8c0'), 6); }
    if (o.hat === 'dian') { g.m = 0; g.box(0, ht + 0.02, 0, 0.14, 0.05, 0.13, blk); g.box(0, ht + 0.075, 0, 0.17, 0.008, 0.16, blk); g.m = 5; g.box(-0.15, ht - 0.07, 0.03, 0.012, 0.09, 0.012, red); g.box(0.15, ht - 0.07, 0.03, 0.012, 0.09, 0.012, red); }
    if (o.hat === 'cap') { g.m = 0; g.sphere(0, ht + 0.0, 0, 0.13, 0.09, 0.12, blk, 8); g.sphere(0, ht + 0.07, -0.03, 0.06, 0.05, 0.06, blk, 6); }
    if (o.feather) { g.m = 0; g.bar([0, ht + 0.1, -0.07], [-0.03, ht - 0.05, -0.25], 0.008, blk); }
    var upper = R.mesh(g);
    g = new Gm.Geo(); var cw = 0.06 * (o.wide || 1); g.m = 5; g.lathe(0, -0.24, 0, [[cw, 0], [cw * 0.9, 0.06], [0.045, 0.18], [0.04, 0.24]], robe, 7);
    if (o.cuff) { g.m = 5; g.cyl(0, -0.25, 0, cw * 1.02, cw * 1.02, 0.03, H(o.cuff), 7); }
    g.m = 0; g.sphere(0, -0.27, 0, 0.032, skin, 6);
    return { lower: lower, upper: upper, arm: R.mesh(g), s: o.s || 1 };
  }
  function buildProps() {
    var Gm = A.G, R = A.R, au = A.GOLD, g, o = {};
    g = new Gm.Geo(); g.m = 0; g.box(0, 0.01, 0, 0.11, 0.01, 0.08, H('#7a5a32')); g.m = 5; g.box(0, 0.03, 0, 0.095, 0.015, 0.065, H('#f0ead8')); o.bo = R.mesh(g); // 帛
    g = new Gm.Geo(); g.m = 2; for (var k = 0; k < 3; k++) { var a = k / 3 * 6.2832; g.rod([Math.cos(a) * 0.022, 0, Math.sin(a) * 0.022], [Math.cos(a) * 0.016, 0.05, Math.sin(a) * 0.016], 0.004, au, 4); } g.cyl(0, 0.05, 0, 0.026, 0.036, 0.05, au, 12); o.jue = R.mesh(g); // 爵
    g = new Gm.Geo(); g.m = 0; g.box(0, 0.004, 0, 0.1, 0.004, 0.07, H('#d8d0bc')); g.box(0, 0.012, 0, 0.08, 0.004, 0.05, H('#e8c75a')); o.zhu = R.mesh(g); // 祝版与帛
    g = new Gm.Geo(); g.m = 0; g.box(0, 0.008, 0, 0.11, 0.01, 0.08, H('#e0582e')); g.box(0, 0.02, 0, 0.1, 0.004, 0.07, H('#c84a26')); for (k = 0; k < 4; k++) g.sphere(0.04 - k * 0.004, -0.012 - k * 0.012, 0.08, 0.006, H('#f4efe4'), 5); o.tray = R.mesh(g); // 红漆托盘
    g = new Gm.Geo(); g.m = 0; g.box(0, 0.05, 0, 0.012, 0.075, 0.005, H('#b4533a')); o.hu = R.mesh(g); // 笏
    g = new Gm.Geo(); g.m = 0; g.rod([0, 0, 0], [0, 0.1, 0.03], 0.006, H('#8a6a42'), 5); g.cyl(0, 0.1, 0.03, 0.022, 0.022, 0.07, H('#b48a5a'), 8, 'x'); o.mallet = R.mesh(g); // 钟槌
    return o;
  }
  // 文舞生：六佾 36 人，分列中轴两侧（各 3 列 × 6 行），面朝大殿（-z）。A 翟高举、籥平伸；B 籥翟交于胸前
  function buildDancers(pose) {
    var Gm = A.G, g = new Gm.Geo(), i, j, F = -1;
    var red = H('#d65a3f'), red2 = H('#b84a33'), green = H('#3f5f3a'), yel = H('#f0b84a'), skin = H('#f2c4a2'), boot = H('#2a2220'), hat = H('#d4553a'), hat2 = H('#b8452e'), au = H('#c9a24a'), flute = H('#c8a060'), fea = H('#a8683e'), fea2 = H('#c9a26a');
    function limb(a, b, s) { g.m = 5; g.rod(a, b, 0.034 * s, red, 6); var c = lerp3(a, b, 0.62); g.rod(c, b, 0.056 * s, red2, 6); g.m = 0; g.sphere(b[0], b[1], b[2], 0.024 * s, skin, 6); }
    var XS = [-3.3, -2.55, -1.8, 1.8, 2.55, 3.3];
    for (i = 0; i < 6; i++) for (j = 0; j < 6; j++) {
      var s = 1.05, X = XS[i], Z = -2.4 + j * 0.85, Y = 0;
      g.m = 5; g.lathe(X, Y, Z, [[0.17 * s, 0], [0.175 * s, 0.02 * s], [0.15 * s, 0.2 * s], [0.135 * s, 0.3 * s]], red, 8);
      g.m = 0; g.box(X - 0.05 * s, Y + 0.014, Z + F * 0.15 * s, 0.035 * s, 0.014, 0.04 * s, boot); g.box(X + 0.05 * s, Y + 0.014, Z + F * 0.15 * s, 0.035 * s, 0.014, 0.04 * s, boot);
      g.m = 5; g.lathe(X, Y + 0.3 * s, Z, [[0.14 * s, 0], [0.13 * s, 0.1 * s], [0.11 * s, 0.18 * s], [0.06 * s, 0.23 * s], [0, 0.24 * s]], red, 8);
      g.m = 5; g.cyl(X, Y + 0.28 * s, Z, 0.145 * s, 0.142 * s, 0.035 * s, green, 8);
      g.m = 0; var pz = Z - F * 0.128 * s, py = Y + 0.43 * s, q = 0.045 * s; g.box(X, py + q, pz, q, 0.005, 0.003, yel); g.box(X, py - q, pz, q, 0.005, 0.003, yel); g.box(X - q, py, pz, 0.005, q, 0.003, yel); g.box(X + q, py, pz, 0.005, q, 0.003, yel); // 背后的黄缘补（从镜头这边看得见）
      g.m = 0; g.sphere(X, Y + 0.65 * s, Z, 0.112 * s, 0.11 * s, 0.106 * s, skin, 8); g.box(X, Y + 0.65 * s, Z - F * 0.104 * s, 0.03 * s, 0.07 * s, 0.01, H('#1c1a1e')); g.rod([X, Y + 0.58 * s, Z - F * 0.1 * s], [X, Y + 0.42 * s, Z - F * 0.13 * s], 0.02 * s, H('#1c1a1e'), 5); // 后脑：正中一道竖黑线接辫子
      g.m = 5; g.sphere(X, Y + 0.72 * s, Z, 0.104 * s, 0.075 * s, 0.1 * s, hat, 8); g.cyl(X, Y + 0.7 * s, Z, 0.16 * s, 0.15 * s, 0.012 * s, hat2, 10); g.m = 2; g.sphere(X, Y + 0.8 * s, Z, 0.02 * s, au, 6);
      var shR = [X - 0.12 * s, Y + 0.5 * s, Z], shL = [X + 0.12 * s, Y + 0.5 * s, Z], hR, hL;
      if (pose === 0) { hR = [X - 0.22 * s, Y + 0.84 * s, Z + F * 0.05 * s]; hL = [X + 0.26 * s, Y + 0.42 * s, Z + F * 0.08 * s]; }
      else { hR = [X - 0.04 * s, Y + 0.52 * s, Z + F * 0.18 * s]; hL = [X + 0.05 * s, Y + 0.5 * s, Z + F * 0.18 * s]; }
      limb(shR, hR, s); limb(shL, hL, s);
      g.m = 0; g.rod(hR, [hR[0], hR[1] + 0.07 * s, hR[2]], 0.007 * s, H('#6a4a2a'), 4); g.sphere(hR[0] - 0.01 * s, hR[1] + 0.17 * s, hR[2], 0.026 * s, 0.11 * s, 0.03 * s, fea, 6); g.sphere(hR[0] - 0.014 * s, hR[1] + 0.2 * s, hR[2], 0.012 * s, 0.06 * s, 0.014 * s, fea2, 5); // 翟
      var fd = pose === 0 ? [0.14, 0.08, F * 0.02] : [-0.1, 0.14, F * 0.02]; g.m = 0; g.rod(hL, [hL[0] + fd[0] * s, hL[1] + fd[1] * s, hL[2] + fd[2] * s], 0.012 * s, flute, 5); // 籥
    }
    return A.R.mesh(g);
  }
  function ensureMeshes() {
    if (!MS) MS = {
      lisheng: buildFig({ robe: '#2c2830', robe2: '#3a3a4c', hat: 'nuan', knob: '#c8c8c0', head: 'box', stout: 0.92 }),
      cheng: buildFig({ robe: '#1e2338', robe2: '#2c3450', hat: 'nuan', knob: '#2a2a3a', feather: 1, buzi: 'frame', buziC: '#33476a', buttons: 1, wide: 1.7, beard: 1, head: 'box', cuff: '#2c3450' }),
      dian: buildFig({ robe: '#1f2236', robe2: '#2a3050', hat: 'dian', head: 'box', cuff: '#3a4f80', stout: 0.92 }),
      yue: buildFig({ robe: '#d2563c', robe2: '#b8452e', hat: 'cap', belt: '#3f6a3c', head: 'round', cuff: '#d2563c' }),
      props: buildProps(), candle: buildCandle(), flowers: buildFlowers(), cone: buildCone(), pool: buildPool(), drape: buildDrape()
    };
    if (!MS.danA) { MS.danA = buildDancers(0); MS.danB = buildDancers(1); }
    var key = JSON.stringify(A.craft()) + '|' + (A.form() ? A.form().id : '-');
    if (MS.vkey !== key) {
      ['v_lu', 'v_zhutai', 'v_gu', 'mine'].forEach(function (k) { if (MS[k]) A.R.free(MS[k]); });
      MS.v_lu = buildVessel('lu'); MS.v_zhutai = buildVessel('zhutai'); MS.v_gu = buildVessel('gu'); MS.mine = buildVessel(mineId(), true); MS.vkey = key;
    }
  }
  function mineId() { var f = A.form(); return f ? f.id : 'gu'; }
  function mineSlot() { var id = mineId(); return id === 'lu' ? 2 : id === 'zhutai' ? 3 : 4; }

  // 人物姿态
  var ARM = { side: [0, 0.12], hold: [-1.15, -0.32], low: [-0.8, -0.32], fold: [-0.62, -0.55], strike: [-0.95, -0.12] };
  function fig(kind, p, f) { return { kind: kind, p: p.slice(), p0: p.slice(), f: f, ft: f, kn: 0, knT: 0, bw: 0, bwT: 0, arm: 'side', arx: 0, arz: 0.12, item: null, itemL: null, itemR: null, rxR: 0, mv: null, nod: 0, q: [] }; }
  function figTick(F, dt) {
    var k = 1 - Math.exp(-dt * 7);
    F.kn += (F.knT - F.kn) * k; F.bw += (F.bwT - F.bw) * (1 - Math.exp(-dt * 9));
    var dF = F.ft - F.f; while (dF > PI) dF -= 2 * PI; while (dF < -PI) dF += 2 * PI; F.f += dF * k;
    var ap = ARM[F.arm] || ARM.side; F.arx += (ap[0] - F.arx) * k; F.arz += (ap[1] - F.arz) * k;
    if (F.mv) { F.mv.t += dt / F.mv.d; var u = F.mv.lin ? cl(F.mv.t, 0, 1) : ez(cl(F.mv.t, 0, 1)); F.p = lerp3(F.mv.a, F.mv.b, u); F.p[1] += Math.abs(Math.sin(F.mv.t * PI * F.mv.steps)) * 0.025 * (1 - F.kn); if (F.mv.t >= 1) { F.p = F.mv.b.slice(); var cb = F.mv.cb; F.mv = null; if (F.q.length) { var nx = F.q.shift(); walkTo(F, nx[0], nx[1], nx[2], true); } if (cb) cb(); } }
    if (F.nod > 0) F.nod = Math.max(0, F.nod - dt);
  }
  function walkTo(F, b, d, cb, lin) { var dx = b[0] - F.p[0], dz = b[2] - F.p[2], L = Math.hypot(dx, dz); if (L > 0.05) F.ft = Math.atan2(dx, dz); F.mv = { a: F.p.slice(), b: b.slice(), t: 0, d: d || Math.max(0.5, L * 0.75), steps: Math.max(1, Math.round(L * 2.4)), cb: cb, lin: lin }; }
  function walkPath(F, pts, speed, cb) { // 沿折线走，匀速（每秒 speed 格）
    F.q = []; var prev = F.p; pts.forEach(function (p, i) { var L = Math.hypot(p[0] - prev[0], p[2] - prev[2], (p[1] - prev[1]) * 0.6); F.q.push([p, Math.max(0.3, L / speed), i === pts.length - 1 ? cb : null]); prev = p; });
    var f0 = F.q.shift(); walkTo(F, f0[0], f0[1], f0[2], true);
  }
  function figList(list, F, mesh) {
    var M = A.M, s = 1.32 * (mesh.s || 1), kn = F.kn, bw = F.bw + (F.nod > 0 ? 0.25 * Math.sin((1 - F.nod / 0.7) * PI) : 0);
    var base = M.chain(M.tr(F.p[0], F.p[1], F.p[2]), M.sc(s, s, s), M.rot('y', F.f));
    var hip = 0.3 - 0.18 * kn;
    list.push({ m: mesh.lower, model: M.chain(base, M.sc(1 + 0.16 * kn, hip / 0.3, 1 + 0.28 * kn)), o: {} });
    var up = M.chain(base, M.tr(0, hip, 0.03 * kn), M.rot('x', bw * 1.05 + 0.06 * kn));
    list.push({ m: mesh.upper, model: up, o: {} });
    var rx = F.arx, rz = F.arz;
    var la = M.chain(up, M.tr(-0.13, 0.19, 0), M.rot('z', -rz), M.rot('x', rx)), ra = M.chain(up, M.tr(0.13, 0.19, 0), M.rot('z', rz), M.rot('x', rx + (F.rxR || 0)));
    list.push({ m: mesh.arm, model: la, o: {} }); list.push({ m: mesh.arm, model: ra, o: {} });
    var hl = xf(la, [0, -0.26, 0]), hr = xf(ra, [0, -0.26, 0]); F.hand = [(hl[0] + hr[0]) / 2, (hl[1] + hr[1]) / 2, (hl[2] + hr[2]) / 2];
    F.head = xf(up, [0, 0.62, 0]);
    var P = MS.props;
    if (F.item && P[F.item]) list.push({ m: P[F.item], model: M.chain(M.tr(F.hand[0], F.hand[1] - 0.01, F.hand[2]), M.rot('y', F.f), M.sc(1.3, 1.3, 1.3)), o: {} });
    if (F.itemR && P[F.itemR]) list.push({ m: P[F.itemR], model: M.chain(M.tr(hr[0], hr[1], hr[2]), M.rot('y', F.f), M.rot('x', F.itemR === 'mallet' ? rx + (F.rxR || 0) + 1.2 : 0.25), M.sc(1.25, 1.25, 1.25)), o: {} });
  }

  // —— 长阶：按弧长取折线上的点 ——
  function plen(P) { var L = 0; for (var i = 1; i < P.length; i++) L += Math.hypot(P[i][0] - P[i - 1][0], P[i][2] - P[i - 1][2], (P[i][1] - P[i - 1][1]) * 0.5); return L; }
  function pat(P, d) { // → { p, f（朝向） }
    d = Math.max(0, d); for (var i = 1; i < P.length; i++) { var a = P[i - 1], b = P[i], l = Math.hypot(b[0] - a[0], b[2] - a[2], (b[1] - a[1]) * 0.5); if (d <= l || i === P.length - 1) { var u = l > 0 ? cl(d / l, 0, 1) : 1, dx = b[0] - a[0], dz = b[2] - a[2]; return { p: lerp3(a, b, u), f: Math.hypot(dx, dz) > 0.01 ? Math.atan2(dx, dz) : PI }; } d -= l; }
    return { p: P[P.length - 1].slice(), f: PI };
  }
  function mixHex(a, b, k) { var A1 = H(a), B1 = H(b); return '#' + [0, 1, 2].map(function (j) { var v = Math.round(255 * cl(A1[j] + (B1[j] - A1[j]) * k, 0, 1)); return (v < 16 ? '0' : '') + v.toString(16); }).join(''); }
  function applyLight(k) { // 天光：由暖金到薄暮青灰（整段很慢）
    var P = A.S.pal, D = A.S.def.pal, U = D.dusk; if (!U) return;
    P.keyC = mixHex(D.keyC, U.keyC, k); P.amb = lerp(D.amb, U.amb, k); P.mist = mixHex(D.mist, U.mist, k); P.fog = mixHex(D.fog, U.fog, k);
    P.sky = [mixHex(D.sky[0], U.sky[0], k), mixHex(D.sky[1], U.sky[1], k), mixHex(D.sky[2], U.sky[2], k)]; A.S.riteK = k;
  }
  // —— 镜头：yaw 0 的正面纵深；S.cine = { z 缩放, x/y 屏幕平移 }，以 fitCamera 的结果为基准 ——
  var PITCH = 0.62;
  function land() { return A.W() > A.H() * 1.05; }
  function camOf(P, z) { z = (A.W() / z) / (A.S.cam0 ? A.S.cam0.ppu : 40); var B = A.basis(), c0 = A.S.cam0 ? A.S.cam0.c : [0, 0, 0], d = [P[0] - c0[0], P[1] - c0[1], P[2] - c0[2]]; return { z: z, x: d[0] * B[0][0] + d[1] * B[0][1] + d[2] * B[0][2], y: d[0] * B[1][0] + d[1] * B[1][1] + d[2] * B[1][2] }; }
  function zoomFor(k) { return land() ? k.zl : k.zp; } // 这里给的是「画面横向能看见几格」：横屏看全一些，竖屏推近、沿中轴跟
  function camAim(P, zk, dur) { RS.cam = { from: RS.camNow || camOf(P, zoomFor(zk)), to: camOf(P, zoomFor(zk)), t: 0, d: dur || 2.4 }; RS.follow = null; }
  function camFollow(F, off, zk, lag) { RS.follow = { F: F, off: off, zk: zk, lag: lag || 1.6 }; RS.cam = null; }
  function camTick(dt) {
    var c = RS.cam;
    if (RS.follow) { var fw = RS.follow, P = [fw.F.p[0] + fw.off[0], fw.F.p[1] + fw.off[1], fw.F.p[2] + fw.off[2]], to = camOf(P, zoomFor(fw.zk)), cur = RS.camNow || to, k = 1 - Math.exp(-dt * fw.lag);
      RS.camNow = { z: lerp(cur.z, to.z, k), x: lerp(cur.x, to.x, k), y: lerp(cur.y, to.y, k) }; A.S.cine = RS.camNow; return; }
    if (!c) return; c.t += dt / c.d; var u = ez(cl(c.t, 0, 1));
    RS.camNow = { z: lerp(c.from.z, c.to.z, u), x: lerp(c.from.x, c.to.x, u), y: lerp(c.from.y, c.to.y, u) }; A.S.cine = RS.camNow; if (c.t >= 1) RS.cam = null;
  }
  // 三屏的镜头位置（世界坐标里的注视点）与缩放（zl 横屏 · zp 竖屏）
  var SHOT = { // 画面横向能看见的格数：zl 横屏 · zp 竖屏
    s1: { p: [-1.1, 2.6, 10.8], zl: 17, zp: 6.6 },            // 屏一：阶下、巨柱、师徒
    s1b: { p: [-1.6, 1.9, 11.4], zl: 13, zp: 5.4 },           // 屏一近：阿蓝与那盏灯
    s2: { p: [0, 3.9, -0.3], zl: 17, zp: 7.2 },               // 屏二：乐舞中庭
    s3: { p: [0, 6.0, -8.4], zl: 16, zp: 6.6 },               // 屏三：殿堂
    s3c: { p: [0, 5.5, -8.9], zl: 8.5, zp: 4.4 },             // 屏三近：五供
    s3w: { p: [1.2, 5.0, -6.6], zl: 17, zp: 9.6 },            // 屏三宽：带上右下角的燎炉
    all: { p: [0, 3.4, 4.0], zl: 34, zp: 15 },
    base: { p: [-4.6, -4.4, 26.2], zl: 13, zp: 6.0 },        // 第十七版·二：山脚
    climb: { zl: 15, zp: 7.2 },                                 // 爬长阶时跟拍
    send: { zl: 13, zp: 6.4 }                                   // 目送：跟着那道灯光上殿
  };
  function shot(k, dur) { camAim(SHOT[k].p, SHOT[k], dur); }

  // ═════════ 三、载入 ═════════
  RITE.load = function (i, def) {
    RS = { idx: i, racks: RS.racks, smoke: [], fire: 0, t: 0, dim: 0, pose: 0 };
    if (!def.rite) return;
    ensureMeshes();
    A.setCam(0, PITCH); A.S.home = { yaw: 0, pitch: PITCH }; A.fitCamera();
    RS.npc = {
      li: fig('lisheng', [0, G1, 2.9], 0),
      cheng: fig('cheng', [0, G2, -7.55], PI),
      zan: fig('dian', [-1.25, G2, -7.25], PI - 0.3),
      dian: fig('dian', [1.4, G2, -6.6], -PI / 2 - 0.3)
    };
    var n = RS.npc; n.cheng.arm = 'hold'; n.cheng.item = 'hu'; n.zan.arm = n.dian.arm = 'fold'; n.li.arm = 'hold'; n.li.item = 'tray';
    RS.yue = (RS.racks || []).map(function (b) { var Fm = fig('yue', [b.p[0] + b.sd * 0.55, G1, b.p[2] + 0.25], b.sd > 0 ? -PI / 2 : PI / 2); Fm.arm = 'strike'; Fm.itemR = 'mallet'; Fm.kind2 = b.kind; return Fm; });
    RS.slots = SLOT_K.map(function (k, j) { return { k: k, has: j !== mineSlot(), mine: false }; });
    RS.carry = null; RS.eff = { candle: 0, smoke: 0, flower: 0, twin: 0 }; RS.jue = 0; RS.bo = 0; RS.lamp = 0; RS.spot = { on: 0, p: [0, G1, 0], a: 0 }; RS.tips = {};
    A.C.forEach(function (c) { c.face = c.faceT = PI; });
    RS.st = { step: -1, t: 0, wait: null, done: false, card: null };
    // 第十七版·二：师徒从山脚的广场起步，三折而上；师傅落后半步
    var CM = CLIMB.slice(0, -1).concat([[-3, G0, 12]]);
    RS.climb = { s: 0, go: 0, done: 0, fast: 0, A: CLIMB, M: CM, la: plen(CLIMB), lm: plen(CM), lag: 1.05, liGo: 0 };
    RS.walker = { p: CLIMB[0].slice() }; RS.lk = 0; RS.tr = 0; applyLight(0);
    A.C[0].ovr = { p: CLIMB[0].slice(), f: PI, hop: 0 }; A.C[1].ovr = { p: [CLIMB[0][0] - 0.1, CLIMB[0][1], CLIMB[0][2] + 1.05], f: PI, hop: 0 };
    RS.camNow = camOf(SHOT.s3.p, zoomFor(SHOT.s3)); A.S.cine = RS.camNow;
    A.after(0.2, function () { if (RS.idx === i) start(); });
  };

  // ═════════ 四、仪程 ═════════
  // 每一节：name 仪名 · mus 乐章（null 无）· ch 乐曲 · know 一行知识 · dur 时长（秒）· go() 这一节开始时要做的事
  var STEPS = [
    { name: '献器', mus: null, ch: 8, know: '礼生下阶来接器——匠人的手，送到这里为止', dur: 0, go: function () { stepGive(); } },
    { name: '迎神', mus: '咸平之章', ch: 9, know: '柷声一起，中和韶乐奏响，迎请先师', dur: 13, go: function () { stepYing(); } },
    { name: '奠帛', mus: '宁平之章', ch: 10, know: '承祭官向至圣先师神位献上一端白帛', dur: 11, go: function () { stepBo(); } },
    { name: '初献', mus: '宁平之章', ch: 10, know: '一炉居中、烛台两侧、花觚在最外——一炉二烛二觚，是为五供', dur: 14, go: function () { stepChu(); } },
    { name: '亚献', mus: '安平之章', ch: 11, know: '三献礼：初献、亚献、终献，承祭官三次献爵', dur: 10, go: function () { stepYa(); } },
    { name: '终献', mus: '景平之章', ch: 12, know: '文舞生左手执籥、右手秉翟，一字一舞姿', dur: 10, go: function () { stepZhong(); } },
    { name: '送神', mus: '咸平之章', ch: 13, know: '敔声三刮，乐止。众人行礼，恭送先师', dur: 9, go: function () { stepSong(); } },
    { name: '望燎', mus: null, ch: -1, know: '祝文与帛送进燎炉焚化，青烟直上，礼成', dur: 0, go: function () { stepLiao(); } }
  ];
  RITE.STEPS = STEPS;
  function start() { next(); }
  function next() {
    var st = RS.st; st.step++; st.t = 0; st.wait = null;
    if (st.step >= STEPS.length) return;
    var S2 = STEPS[st.step]; st.card = { t: 0, st: S2 };
    if (S2.ch >= 0 && S2.ch !== RS.ch) { RS.ch = S2.ch; A.AU.music(S2.ch); }
    A.HWE('rite', { step: st.step, name: S2.name }); A.hintEvent && A.hintEvent('rite');
    S2.go();
  }
  function after(sec, fn) { var i = RS.idx, s = RS.st.step; A.after(sec, function () { if (RS.idx === i && RS.st && RS.st.step === s && isRite()) fn(); }); }
  function waitTap(kind, hint) { RS.st.wait = { kind: kind, t: 0 }; A.setHint(hint); }

  // 献器：开场先是一段长阶——镜头从金顶的殿堂一路落到山脚，师徒慢慢走上来；礼生下阶，在阶前接器
  function stepGive() {
    RS.cap = { t: 0, lines: ['曲阜 · 孔庙', '仲秋上丁 · 释奠先师'] };
    after(1.8, function () { shot('base', 4.6); });
    after(5.2, function () { RS.climb.go = 1; camFollow(RS.walker, [0, 1.0, -1.4], SHOT.climb, 0.8); });
  }
  function climbTick(dt) {
    var cb = RS.climb; if (!cb || !cb.go || cb.done) return;
    var sp = cb.fast ? 3.6 : 1.05; cb.s += dt * sp;
    var a = pat(cb.A, cb.s), m, bob = function (d) { return Math.abs(Math.sin(d * PI * 2.2)) * 0.035; };
    var sm = Math.min(cb.lm, Math.max(0, cb.s - cb.lag) + (cb.s >= cb.la ? (cb.s - cb.la) : 0)); m = pat(cb.M, sm);
    A.C[0].ovr = { p: a.p, f: a.f, hop: cb.s < cb.la ? bob(cb.s) : 0 }; A.C[1].ovr = { p: m.p, f: m.f, hop: sm < cb.lm ? bob(sm + 0.3) * 0.8 : 0 };
    RS.walker.p = lerp3(a.p, m.p, 0.4);
    if (!cb.liGo && cb.la - cb.s < 9.5) { cb.liGo = 1; var li = RS.npc.li; walkPath(li, [[0, G1, 3.5], [0, G0, STAIR1.z0], [-1.05, G0, 11.4]], 1.25 * (cb.fast ? 2 : 1), function () { li.ft = -PI / 2 + 0.35; RS.liReady = 1; giveReady(); }); }
    if (cb.s >= cb.la && sm >= cb.lm) { cb.done = 1; A.C[0].ovr.f = A.C[1].ovr.f = PI - 0.5; shot('s1b', 3.2); giveReady(); }
  }
  function giveReady() {
    if (!RS.climb.done || !RS.liReady || RS.giveAsked) return; RS.giveAsked = 1; A.C[0].ovr.f = 2.1; A.C[1].ovr.f = 1.9; // 转向礼生
    after(0.4, function () { A.say(['师傅', '就送到这儿。上头，是礼的事。']); });
    after(1.6, function () { waitTap('give', '轻点，把你做的那件器交给礼生'); });
  }
  function doGive() {
    var li = RS.npc.li; RS.st.wait = null; A.setHint(''); A.say(null); RS.giveT = RS.t;
    A.C[0].cheer = 0.6; A.AU.plate && A.AU.plate(); A.HAP('fill');
    RS.carry = { on: 'li', t: 0 }; li.nod = 0.7;
    A.gdNote('一' + (mineId() === 'lu' ? '只香炉' : mineId() === 'zhutai' ? '座烛台' : '只花觚') + '，交到了礼生手里', 2.6);
    after(1.6, next);
  }
  function stepYing() {
    var li = RS.npc.li; A.AU.chu && A.AU.chu(); RS.dancing = 1;
    walkPath(li, [[0, G0, 8.4], [0, G0, STAIR1.z0], [0, G1, STAIR1.z1], [0, G1, 1.4]], 0.95, null);
    camFollow(li, [0, 1.6, -0.8], SHOT.s2, 1.1);
    RS.spot.on = 1;
  }
  function stepBo() {
    var li = RS.npc.li, ch = RS.npc.cheng; walkTo(li, [0, G1, -3.0], 3.4);
    after(0.6, function () { shot('s2', 2.6); });
    after(2.6, function () { if (!RS.tips.dance) { RS.tips.dance = 1; A.gdNote('点一点舞生、编钟和编磬，看看它们是什么', 3.6); } });
    after(4.0, function () { ch.knT = 1; ch.bwT = 0.4; A.AU.kneel && A.AU.kneel(1); });
    after(6.0, function () { RS.bo = 1; ch.bwT = 0; ch.knT = 0; });
  }
  function stepChu() {
    var li = RS.npc.li, sl = SLOT_X[mineSlot()];
    walkPath(li, [[0, G1, STAIR2.z0], [0, G2, STAIR2.z1 - 0.2], [sl * 0.6, G2, ALTAR.z + 0.95]], 1.0, function () {
      li.ft = PI; RS.carry = { on: 'arc', t: 0, from: li.hand ? li.hand.slice() : [sl, ALTAR.top + 0.3, ALTAR.z + 0.6], to: [sl, ALTAR.top, ALTAR.z - 0.05] };
      A.AU.seat && A.AU.seat(); A.HAP('copper');
    });
    camFollow(li, [0, 1.4, -1.4], SHOT.s3, 1.0);
    after(6.4, function () { shot('s3', 2.2); });
    after(8.5, function () { RS.jue = 1; RS.npc.cheng.nod = 0.7; });
  }
  function stepYa() {
    shot('s3c', 2.6); var id = mineId(), li = RS.npc.li;
    walkTo(li, [-1.0, G2, -7.0], 2.0, function () { li.ft = PI; li.item = null; li.arm = 'fold'; });
    after(1.4, function () { RS.jue = 2; RS.npc.cheng.nod = 0.7; A.AU.zhong && A.AU.zhong(2); });
    after(2.2, function () { // 你做的那件，在礼里被用起来
      if (id === 'lu') { RS.eff.smoke = 1; A.gdNote('你做的香炉里，起了第一缕香烟', 3.4); }
      else if (id === 'zhutai') { RS.eff.candle = 1; A.gdNote('你做的烛台上，点亮了烛火', 3.4); after(2.2, function () { RS.eff.twin = 1; }); }
      else { RS.eff.flower = 1; A.gdNote('你做的花觚里，插上了花', 3.4); after(2.2, function () { RS.eff.twin = 1; }); }
    });
  }
  function stepZhong() {
    shot('s3', 3); after(1.2, function () { RS.jue = 3; RS.npc.cheng.nod = 0.7; A.AU.zhong && A.AU.zhong(4); });
    after(5, function () { shot('s2', 4); });
  }
  function stepSong() {
    var n = RS.npc; shot('s3w', 3); A.AU.yu && A.AU.yu();
    after(1.0, function () { RS.dancing = 0; ['cheng', 'zan', 'dian', 'li'].forEach(function (k) { n[k].knT = 1; }); A.AU.kneel && A.AU.kneel(2); });
    after(2.2, function () { ['cheng', 'zan', 'dian', 'li'].forEach(function (k) { n[k].bwT = 0.9; }); });
    after(3.4, function () { ['cheng', 'zan', 'dian', 'li'].forEach(function (k) { n[k].bwT = 0; }); });
    after(4.4, function () { ['cheng', 'zan', 'dian', 'li'].forEach(function (k) { n[k].knT = 0; }); RS.dimT = 1; });
    after(5.2, function () { A.AU.hush && A.AU.hush(3); RS.ch = -1; });
  }
  function stepLiao() {
    var li = RS.npc.li; li.arm = 'hold'; li.item = 'zhu';
    walkPath(li, [[0, G2, -6.2], [0, G2, STAIR2.z1 - 0.1], [0, G1, STAIR2.z0], [3.3, G1, LIAO[2] + 0.9]], 1.1, function () {
      li.ft = PI / 2 + 0.6; li.item = null; RS.fire = 9; A.AU.xiang && A.AU.xiang(); A.HAP('copper');
      after(1.6, function () { camAim([-1.3, 2.3, 10.6], SHOT.s1, 7.5); });
      after(8.6, function () { waitTap('lamp', '轻点，举灯目送'); });
    });
    shot('s3w', 2.4);
  }
  // 第十七版·二 目送：灯一举起，一点灯光从阿蓝手里升起，沿中轴上阶、上殿，落进供案上她做的那件器里；镜头一路跟着，
  //   到了器前停一停，再慢慢拉远成全景——殿堂金顶在上，阶下一盏小灯在下
  function doLamp() {
    RS.st.wait = null; A.setHint(''); RS.lamp = 1; A.C[0].cheer = 2.4; A.HAP('open'); A.AU.licheng && A.AU.licheng(); A.HWE('licheng', {});
    shot('s1b', 1.2);
    after(1.1, function () {
      var c0 = A.C[0].pos, sx = SLOT_X[mineSlot()], vt = [sx, ALTAR.top + VH[mineId()] * 0.55, ALTAR.z - 0.05];
      var P = [[c0[0] + 0.25, c0[1] + 1.25, c0[2] + 0.1], [-1.2, G0 + 1.4, 9.2], [0, G0 + 1.3, 7.2], [0, G1 + 1.2, 3.4], [0, G1 + 1.3, -2.4], [0, G2 + 1.2, -5.6], [sx * 0.6, ALTAR.top + 0.9, ALTAR.z + 0.9], vt];
      RS.send = { t: 0, d: 5.6, P: P, L: plen(P), F: { p: P[0].slice() }, trail: [] };
      camFollow(RS.send.F, [0, 0.3, -0.6], SHOT.send, 1.5);
    });
    after(6.9, function () { // 落进器里
      var sx = SLOT_X[mineSlot()]; RS.vglow = { t: 0 }; A.burst([sx, ALTAR.top + VH[mineId()] * 0.6, ALTAR.z], 30, '#ffe3a0', 1.4, 1.0, -0.2); A.HAP('steady'); A.AU.seat && A.AU.seat();
      camAim([sx * 0.5, ALTAR.top + 0.35, ALTAR.z + 0.2], SHOT.s3c, 1.6);
      A.gdNote('你做的那' + (mineId() === 'lu' ? '只香炉' : mineId() === 'zhutai' ? '座烛台' : '只花觚') + '，留在了殿上', 3.6);
    });
    after(10.6, function () { RS.send = null; shot('all', 6.5); });
    after(11.8, function () { A.say(['师傅', '器已经上去了。上头的事归礼，咱们的事，是把下一件做好。']); });
    after(18.6, function () { A.say(null); RS.st.done = true; A.win(); });
  }

  // ═════════ 五、输入 ═════════
  // 必须的两下：任意处轻点都算（引导圈在阿蓝身上）；其余时候点人、点器 → 一句说明
  var TIPS = [
    { k: 'dancers', at: function () { return [-2.55, G1 + 0.8, -0.3]; }, r: 1.3, text: '文舞生：六佾三十六人，左手执籥、右手秉翟，随乐一字一舞姿' },
    { k: 'dancers2', at: function () { return [2.55, G1 + 0.8, -0.3]; }, r: 1.3, text: '文舞生：六佾三十六人，左手执籥、右手秉翟，随乐一字一舞姿' },
    { k: 'zhong', at: function () { return [-5.1, G1 + 1.2, -2.2]; }, r: 0.8, text: '编钟：乐生执槌击钟，一字一音，领起中和韶乐' },
    { k: 'zhong2', at: function () { return [5.1, G1 + 1.2, -2.2]; }, r: 0.8, text: '编钟：乐生执槌击钟，一字一音，领起中和韶乐' },
    { k: 'qing', at: function () { return [-5.1, G1 + 1.2, 1.0]; }, r: 0.8, text: '编磬：石磬十六枚一架，金声玉振——钟起其声、磬收其韵' },
    { k: 'qing2', at: function () { return [5.1, G1 + 1.2, 1.0]; }, r: 0.8, text: '编磬：石磬十六枚一架，金声玉振——钟起其声、磬收其韵' },
    { k: 'wugong', at: function () { return [0, ALTAR.top + 0.3, ALTAR.z]; }, r: 1.1, text: '五供：一炉、二烛台、二花觚，明清供案上的定式陈设' },
    { k: 'cheng', at: function () { return RS.npc.cheng.head || RS.npc.cheng.p; }, r: 0.5, text: '承祭官：主持献礼的人，奠帛、三献都由他来' },
    { k: 'li', at: function () { return RS.npc.li.head || RS.npc.li.p; }, r: 0.5, text: '礼生：执事的人，捧器、引导，祭祀里的每一步都经他的手' },
    { k: 'liao', at: function () { return [LIAO[0], LIAO[1] + 0.6, LIAO[2]]; }, r: 0.7, text: '燎炉：礼成之时，把祝文和帛送进炉中焚化，名为「望燎」' },
    { k: 'shrine', at: function () { return [SHRINE[0], SHRINE[1] + 1.2, SHRINE[2]]; }, r: 0.8, text: '至圣先师孔子神位：释奠，就是在这里设奠而祭' }
  ];
  RITE.down = function (x, y, id) {
    var st = RS.st; if (!st || st.done) return;
    if (RS.climb && RS.climb.go && !RS.climb.done) { if (!RS.climb.fast) { RS.climb.fast = 1; A.AU.ui && A.AU.ui(); } return; } // 长阶上点一下：走快些
    if (st.wait && st.wait.t > 0.25) { if (st.wait.kind === 'give') doGive(); else if (st.wait.kind === 'lamp') doLamp(); return; }
    var ppu = A.ppu(), best = null, bd = 1e9;
    TIPS.forEach(function (tp) { var s = A.proj(tp.at()), d = Math.hypot(s[0] - x, s[1] - y); if (d < tp.r * ppu && d < bd) { bd = d; best = tp; } });
    if (best) { A.gdNote(best.text, 4.2); A.AU.ui && A.AU.ui(); RS.tipPing = { at: best.at(), t: 0 }; RS.tips[best.k.replace(/2$/, '')] = 1; }
  };
  RITE.move = function () { };
  RITE.up = function () { };
  RITE.ask = function () { var st = RS.st; if (!st) return; if (st.wait) A.setHint(st.wait.kind === 'give' ? '轻点，把你做的那件器交给礼生' : '轻点，举灯目送'); else A.gdNote('这一节是「' + (STEPS[st.step] || {}).name + '」——看就好；点一点人和器，会有说明', 3.2); };
  RITE.tap = function () { return false; };

  // ═════════ 六、钩子：tick / list / lights / fx ═════════
  RITE.tick = function (dt) {
    if (!A || RS.idx !== A.S.idx || !isRite() || !RS.st) return;
    RS.t += dt; climbTick(dt); camTick(dt);
    if (RS.cap) { RS.cap.t += dt; if (RS.cap.t > 9) RS.cap = null; }
    // 天光：长阶上走完约三成，之后随仪程慢慢冷下去（到目送时是薄暮）
    var cbk = RS.climb ? cl(RS.climb.s / RS.climb.la, 0, 1) : 1; if (RS.giveT !== undefined) RS.tr += dt;
    var lt = 0.3 * cbk + 0.7 * cl(RS.tr / 92, 0, 1); RS.lk += (lt - RS.lk) * (1 - Math.exp(-dt * 0.8)); applyLight(RS.lk);
    if (RS.send) { var sd = RS.send; sd.t += dt / sd.d; var su = ez(cl(sd.t, 0, 1)), sp2 = pat(sd.P, su * sd.L).p; sd.F.p = sp2; sd.trail.unshift(sp2); if (sd.trail.length > 22) sd.trail.pop(); }
    if (RS.vglow) RS.vglow.t += dt;
    var st = RS.st; st.t += dt; if (st.card) st.card.t += dt; if (st.wait) st.wait.t += dt;
    var S2 = STEPS[st.step]; if (S2 && S2.dur && st.t >= S2.dur && !st.wait) next();
    var per = 2.0, u = (RS.t % per) / per; RS.pose = RS.dancing ? Math.floor(RS.t / per) % 2 : 0;
    (RS.yue || []).forEach(function (F) { figTick(F, dt); F.rxR = RS.dancing ? (u > 0.82 ? -0.65 * (u - 0.82) / 0.18 : u < 0.05 ? -0.65 * (1 - u / 0.05) : 0) : 0; });
    Object.keys(RS.npc).forEach(function (k) { figTick(RS.npc[k], dt); });
    if (RS.carry && RS.carry.on === 'arc') { RS.carry.t += dt / 1.3; if (RS.carry.t >= 1) { RS.carry = null; RS.slots[mineSlot()].has = true; RS.slots[mineSlot()].mine = true; RS.npc.li.item = null; RS.npc.li.arm = 'fold'; A.burst([SLOT_X[mineSlot()], ALTAR.top + 0.4, ALTAR.z], 26, '#ffe3a0', 1.2, 0.9, -0.3); } }
    var li = RS.npc.li; RS.spot.p = lerp3(RS.spot.p, RS.vglow ? [SLOT_X[mineSlot()], ALTAR.top - 0.62, ALTAR.z] : st.step >= 3 && !RS.carry && RS.slots[mineSlot()].mine && st.step < 7 ? [0, ALTAR.top - 0.62, ALTAR.z] : li.p, 1 - Math.exp(-dt * 3));
    RS.spot.a += ((RS.vglow ? 1.2 : RS.spot.on && st.step < 7 ? 1 - RS.dim * 0.6 : 0) - RS.spot.a) * (1 - Math.exp(-dt * 1.5));
    if (RS.dimT) RS.dim = Math.min(1, RS.dim + dt * 0.5);
    for (var i = RS.smoke.length - 1; i >= 0; i--) { var s = RS.smoke[i]; s.t += dt; if (s.t > s.life) RS.smoke.splice(i, 1); }
    var al = ALTAR; if (RS.eff.smoke && Math.random() < dt * 5) RS.smoke.push({ p: [SLOT_X[2] + (Math.random() - 0.5) * 0.02, al.top + VH.lu * 0.98, al.z - 0.05], t: 0, life: 6, up: 0.9 });
    if (RS.fire > 0) { RS.fire = Math.max(0, RS.fire - dt * 0.5); if (Math.random() < dt * 7) RS.smoke.push({ p: [LIAO[0] + (Math.random() - 0.5) * 0.1, LIAO[1] + 1.25, LIAO[2]], t: 0, life: 7, up: 1.2 }); }
    if (RS.tipPing) { RS.tipPing.t += dt; if (RS.tipPing.t > 1.2) RS.tipPing = null; }
  };
  RITE.list = function (list) {
    if (!A || !MS || RS.idx !== A.S.idx || !isRite() || !RS.st) return;
    var M = A.M, n = RS.npc, t = RS.t, al = ALTAR;
    // 供器
    RS.slots.forEach(function (sl, j) { if (!sl.has) return; list.push({ m: sl.mine ? MS.mine : MS['v_' + sl.k], model: M.tr(SLOT_X[j], al.top, al.z - 0.05), o: {} }); });
    ['cheng', 'zan', 'dian', 'li'].forEach(function (k) { figList(list, n[k], MS[n[k].kind]); }); // 先画人（算出这一帧手的位置），再画手里捧的器
    if (RS.carry && RS.carry.on === 'li' && n.li.hand) list.push({ m: MS.mine, model: M.chain(M.tr(n.li.hand[0], n.li.hand[1] + 0.02, n.li.hand[2]), M.sc(0.62, 0.62, 0.62)), o: {} });
    if (RS.carry && RS.carry.on === 'arc') { var c = RS.carry, u = ez(cl(c.t, 0, 1)), p = lerp3(c.from, c.to, u); p[1] += Math.sin(u * PI) * 0.35; var sc = lerp(0.62, 1, u); list.push({ m: MS.mine, model: M.chain(M.tr(p[0], p[1], p[2]), M.sc(sc, sc, sc)), o: {} }); }
    // 烛火：你的烛台先亮，另一只随后；花觚插花
    var mid = mineId();
    [1, 3].forEach(function (j) { var lit = (RS.eff.candle && ((mid === 'zhutai' && j === 3) || RS.eff.twin)) || (mid !== 'zhutai' && RS.st.step >= 4); if (lit && RS.slots[j].has) list.push({ m: MS.candle, model: M.tr(SLOT_X[j], al.top + VH.zhutai * 0.885, al.z - 0.05), o: {} }); });
    [0, 4].forEach(function (j) { var on = (RS.eff.flower && ((mid === 'gu' && j === 4) || RS.eff.twin)) || (mid !== 'gu' && RS.st.step >= 4); if (on && RS.slots[j].has) list.push({ m: MS.flowers, model: M.tr(SLOT_X[j], al.top + VH.gu * 0.9, al.z - 0.05), o: {} }); });
    if (RS.bo) list.push({ m: MS.props.bo, model: M.chain(M.tr(-0.45, al.top, al.z + 0.26), M.sc(1.3, 1.3, 1.3)), o: {} });
    for (var j = 0; j < RS.jue; j++) list.push({ m: MS.props.jue, model: M.chain(M.tr(0.32 + j * 0.13, al.top, al.z + 0.28), M.sc(1.5, 1.5, 1.5)), o: {} });
    // 文舞生、乐生、礼官
    list.push({ m: RS.pose ? MS.danB : MS.danA, model: M.tr(0, G1, 0), o: {} });
    (RS.yue || []).forEach(function (F) { figList(list, F, MS.yue); });
    // 垂幔（轻轻摆）
    [[-4.4, -6.5], [4.4, -6.5], [-1.85, -6.5], [1.85, -6.5]].forEach(function (q, k) { list.push({ m: MS.drape, model: M.chain(M.tr(q[0], BEAM_Y - 0.05, q[1]), M.sc(k < 2 ? 1 : 0.55, k < 2 ? 0.2 : 0.11, 1), M.rot('z', 0.012 * Math.sin(t * 0.6 + k * 1.7)), M.rot('x', 0.01 * Math.sin(t * 0.45 + k))), o: { noShadow: true } }); });
    // 剧场顶光：一束光锥 + 地上一圈光
    var sp = RS.spot; if (sp.a > 0.01) {
      var top = 14, gy = sp.p[1] + 0.02;
      list.push({ m: MS.cone, model: M.chain(M.tr(sp.p[0], gy, sp.p[2]), M.sc(0.95, top, 0.95)), o: { add: 1, alpha: 0.055 * sp.a, noDepth: true, late: true, noShadow: true, emis: 1 } });
      list.push({ m: MS.pool, model: M.chain(M.tr(sp.p[0], gy, sp.p[2]), M.sc(0.9, 1, 0.9)), o: { add: 1, alpha: 0.09 * sp.a, noDepth: true, late: true, noShadow: true, emis: 1 } });
    }
  };
  RITE.lights = function (ls, t) {
    if (!A || RS.idx !== A.S.idx || !isRite() || !RS.st) return;
    var fl = 0.88 + 0.12 * Math.sin(t * 9.1) * Math.sin(t * 5.3), al = ALTAR, C0 = A.C[0];
    if (ls.length < 6 && C0 && C0.pos) { var lk = 0.75 + 0.6 * RS.lamp; ls.push({ p: [C0.pos[0] + 0.25, C0.pos[1] + 0.9 + 0.5 * RS.lamp, C0.pos[2] + 0.1], c: [1.0 * lk * fl, 0.62 * lk * fl, 0.3 * lk * fl], r: 3.2 + 1.5 * RS.lamp }); } // 阿蓝手里的灯
    if (ls.length < 6 && RS.spot.a > 0.02) ls.push({ p: [RS.spot.p[0], RS.spot.p[1] + 2.6, RS.spot.p[2]], c: [1.1 * RS.spot.a, 0.98 * RS.spot.a, 0.8 * RS.spot.a], r: 4.2 });
    if (ls.length < 6) { var cand = RS.eff.candle || RS.st.step >= 4 ? 1 : 0.35; ls.push({ p: [0, al.top + 0.9, al.z + 0.4], c: [0.9 * fl * cand, 0.55 * fl * cand, 0.25 * fl * cand], r: 3.6 }); }
    if (ls.length < 6 && RS.fire > 0) { var f = Math.min(1, RS.fire) * (0.8 + 0.2 * Math.random()); ls.push({ p: [LIAO[0], LIAO[1] + 1.2, LIAO[2] + 0.4], c: [1.2 * f, 0.55 * f, 0.15 * f], r: 3.8 }); }
    if (ls.length < 6) { var dw = 0.35 * (1 - RS.dim * 0.5); ls.push({ p: [0, G2 + 6, -11], c: [0.35 * dw, 0.42 * dw, 0.7 * dw], r: 8 }); } // 天顶透下的一点破晓天光
  };
  RITE.fx = function (c, dt, t) {
    if (!A || RS.idx !== A.S.idx || !isRite() || !RS.st) return;
    var ppu = A.ppu(), W = A.W(), Hh = A.H(), k = A.UIK(), S = A.S, al = ALTAR, gold = '232,196,106';
    // 破晓：殿顶上方一抹极淡的天光
    var dq = A.proj([0, G2 + 14, -12]); var g = c.createRadialGradient(dq[0], dq[1], 0, dq[0], dq[1], Math.max(W, Hh) * 0.7); g.addColorStop(0, 'rgba(120,140,200,' + 0.12 * (1 - RS.dim * 0.5) + ')'); g.addColorStop(1, 'rgba(120,140,200,0)'); c.fillStyle = g; c.fillRect(0, 0, W, Hh);
    // 烛火光晕
    c.globalCompositeOperation = 'lighter';
    var mid = mineId();
    [1, 3].forEach(function (j) { var lit = (RS.eff.candle && ((mid === 'zhutai' && j === 3) || RS.eff.twin)) || (mid !== 'zhutai' && RS.st.step >= 4); if (!lit || !RS.slots[j].has) return; var s = A.proj([SLOT_X[j], al.top + VH.zhutai * 0.885 + 0.23, al.z - 0.05]); A.glowDot(s[0], s[1], ppu * 0.32, '#ffcf8a', 0.55 + 0.1 * Math.sin(t * 8 + j)); });
    var C0 = A.C[0]; if (C0 && C0.pos) { var lp = A.proj([C0.pos[0] + 0.22, C0.pos[1] + 0.45 + 0.4 * RS.lamp, C0.pos[2] + 0.1]); A.glowDot(lp[0], lp[1], ppu * (0.45 + 0.4 * RS.lamp), '#ffc070', 0.5 + 0.3 * RS.lamp); }
    if (RS.fire > 0) { var fq = A.proj([LIAO[0], LIAO[1] + 1.1, LIAO[2] + 0.3]); A.glowDot(fq[0], fq[1], ppu * 0.8, '#ff8a3c', 0.6 * Math.min(1, RS.fire)); A.glowDot(fq[0], fq[1] - ppu * 0.25, ppu * 0.36, '#ffd28a', 0.65 * Math.min(1, RS.fire)); }
    c.globalCompositeOperation = 'source-over';
    // 青烟：一缕笔直纤细，直入高空
    RS.smoke.forEach(function (s) { var u = s.t / s.life, p = [s.p[0] + Math.sin(s.t * 1.1 + s.p[0] * 9) * 0.05 * u, s.p[1] + s.t * s.up, s.p[2]], q = A.proj(p); c.fillStyle = 'rgba(214,222,236,' + (0.2 * (1 - u) * Math.min(1, s.t * 3)) + ')'; c.beginPath(); c.arc(q[0], q[1], ppu * (0.025 + 0.06 * u), 0, 6.2832); c.fill(); });
    if (RS.send) { // 一点灯光沿中轴上殿，后面拖一道金色的光痕
      c.globalCompositeOperation = 'lighter'; var tr = RS.send.trail;
      for (var ti = tr.length - 1; ti >= 0; ti--) { var tq2 = A.proj(tr[ti]), ta = (1 - ti / tr.length); A.glowDot(tq2[0], tq2[1], ppu * (0.08 + 0.16 * ta), '#ffd58a', 0.5 * ta); }
      var hq = A.proj(RS.send.F.p); A.glowDot(hq[0], hq[1], ppu * 0.55, '#ffcf80', 0.75); A.glowDot(hq[0], hq[1], ppu * 0.18, '#fff6e0', 0.95);
      c.globalCompositeOperation = 'source-over';
    }
    if (RS.vglow) { var vq = A.proj([SLOT_X[mineSlot()], al.top + VH[mineId()] * 0.55, al.z]), vk = cl(RS.vglow.t / 0.6, 0, 1) * (0.75 + 0.25 * Math.sin(RS.vglow.t * 2.4)); c.globalCompositeOperation = 'lighter'; A.glowDot(vq[0], vq[1], ppu * VH[mineId()] * 1.1, '#ffe2a0', 0.45 * vk); c.globalCompositeOperation = 'source-over'; }
    if (RS.cap) { // 开场两行字：地点、时令
      var cpa = cl(RS.cap.t / 1.2, 0, 1) * (1 - cl((RS.cap.t - 7.4) / 1.4, 0, 1)), cfs = Math.round(Math.min(26 * k, W / 14)), cy0 = Hh * 0.2;
      if (cpa > 0) { var cg = c.createLinearGradient(0, cy0 - cfs * 2.4, 0, cy0 + cfs * 3.4); cg.addColorStop(0, 'rgba(10,12,24,0)'); cg.addColorStop(0.5, 'rgba(10,12,24,' + 0.42 * cpa + ')'); cg.addColorStop(1, 'rgba(10,12,24,0)'); c.fillStyle = cg; c.fillRect(0, cy0 - cfs * 2.4, W, cfs * 5.8);
        A.spaced(c, RS.cap.lines[0], W / 2, cy0, cfs, Math.round(cfs * 0.5), 'rgba(' + gold + ',' + cpa + ')');
        var cpb = cl((RS.cap.t - 1.0) / 1.2, 0, 1) * (1 - cl((RS.cap.t - 7.4) / 1.4, 0, 1)); A.spaced(c, RS.cap.lines[1], W / 2, cy0 + cfs * 1.6, Math.round(cfs * 0.62), Math.round(cfs * 0.3), 'rgba(246,238,222,' + 0.9 * cpb + ')'); }
    }
    if (S.mode !== 'play' && S.mode !== 'end') return;
    var st = RS.st;
    // 仪程卡：仪名 + 乐章 + 一行知识 + 七个点
    if (st.card && st.step >= 1) {
      var cd = st.card, a = cl(cd.t / 0.6, 0, 1) * (1 - cl((cd.t - 5.2) / 0.9, 0, 1)) * 0.95 + 0.3 * cl((cd.t - 5.2) / 0.9, 0, 1);
      var y0 = Math.max(118 * k, Hh * 0.13), fs = Math.round(Math.min(30 * k, W / 13));
      var sg = c.createLinearGradient(0, 0, 0, y0 + fs * 3.6); sg.addColorStop(0, 'rgba(4,6,14,' + 0.72 * Math.max(0.35, a) + ')'); sg.addColorStop(0.7, 'rgba(4,6,14,' + 0.5 * Math.max(0.35, a) + ')'); sg.addColorStop(1, 'rgba(4,6,14,0)'); c.fillStyle = sg; c.fillRect(0, 0, W, y0 + fs * 3.6); // 字底一层暗幕，压住殿里的金色
      A.spaced(c, cd.st.name, W / 2, y0, fs, Math.round(fs * 0.5), 'rgba(' + gold + ',' + a + ')');
      if (cd.st.mus) A.spaced(c, '乐奏《' + cd.st.mus + '》', W / 2, y0 + fs * 1.3, Math.round(fs * 0.5), Math.round(fs * 0.25), 'rgba(239,232,218,' + 0.8 * a + ')');
      var ka = cl((cd.t - 0.8) / 0.8, 0, 1) * (1 - cl((cd.t - 7.5) / 1.0, 0, 1)), kf = Math.round(Math.min(15 * k, W / 26));
      if (ka > 0) wrapText(c, cd.st.know, W / 2, y0 + fs * (cd.st.mus ? 2.25 : 1.4), kf, Math.min(W * 0.86, 560 * k), 'rgba(239,232,218,' + 0.78 * ka + ')');
      var dots = STEPS.length - 1, dw = 14 * k, dy = y0 - fs * 1.05; for (var i = 1; i < STEPS.length; i++) { c.fillStyle = 'rgba(' + gold + ',' + (i < st.step ? 0.8 : i === st.step ? 0.95 : 0.22) * Math.max(0.45, a) + ')'; c.beginPath(); c.arc(W / 2 + (i - 1 - (dots - 1) / 2) * dw, dy, i === st.step ? 3.4 * k : 2.4 * k, 0, 6.2832); c.fill(); }
    }
    // 两次必须的点按：在阿蓝身上一圈呼吸的金环
    if (st.wait && C0 && C0.pos) { var hs = A.proj([C0.pos[0], C0.pos[1] + 0.7, C0.pos[2]]), uu = (t * 0.8) % 1; c.lineWidth = 2 * k; ring(c, hs[0], hs[1], ppu * (0.45 + 0.35 * uu), 0.75 * (1 - uu)); ring(c, hs[0], hs[1], ppu * 0.42, 0.5 + 0.25 * Math.sin(t * 3)); }
    // 供案上的空位（献器之后、落位之前）
    if (st.step >= 0 && !RS.slots[mineSlot()].has) { var ep = A.proj([SLOT_X[mineSlot()], al.top + VH[mineId()] * 0.5, al.z]); c.setLineDash([4 * k, 5 * k]); c.lineWidth = 1.4 * k; ring(c, ep[0], ep[1], ppu * VH[mineId()] * 0.42, 0.35 + 0.2 * Math.sin(t * 2.2)); c.setLineDash([]); }
    if (RS.tipPing) { var tq = A.proj(RS.tipPing.at), tu = RS.tipPing.t / 1.2; c.lineWidth = 1.6 * k; ring(c, tq[0], tq[1], ppu * (0.3 + 0.4 * tu), 0.8 * (1 - tu)); }
  };
  function ring(c, x, y, r, a, col) { c.strokeStyle = 'rgba(' + (col || '232,196,106') + ',' + a + ')'; c.beginPath(); c.arc(x, y, r, 0, 6.2832); c.stroke(); }
  function wrapText(c, s, x, y, fs, maxW, col) { // 一行放不下就折成两行（按字）
    c.font = fs + 'px ' + A.FONT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = col;
    if (c.measureText(s).width <= maxW) { c.fillText(s, x, y); return; }
    var cut = s.indexOf('——') > 0 ? s.indexOf('——') : s.indexOf('，') > 0 ? s.indexOf('，') + 1 : Math.ceil(s.length / 2);
    c.fillText(s.slice(0, cut), x, y); c.fillText(s.slice(cut), x, y + fs * 1.5);
  }

  // 测试与录制用
  RITE.state = function () { var st = RS.st; return { idx: RS.idx, step: st ? st.step : -1, name: st && STEPS[st.step] ? STEPS[st.step].name : null, wait: st && st.wait ? st.wait.kind : null, done: st ? st.done : false, climb: RS.climb ? +(RS.climb.s / RS.climb.la).toFixed(2) : 1, light: +(RS.lk || 0).toFixed(2), slots: RS.slots ? RS.slots.map(function (s) { return s.has ? (s.mine ? 'mine' : s.k) : '-'; }) : null, eff: RS.eff, mine: mineId() }; };
  RITE.target = function (k) { if (k === 'alan') { var c0 = A.C[0]; return A.proj([c0.pos[0], c0.pos[1] + 0.7, c0.pos[2]]); } var tp = TIPS.filter(function (q) { return q.k === k; })[0]; return tp ? A.proj(tp.at()) : null; };
  RITE.autoAct = function () { var st = RS.st; if (!st || !st.wait) return 'no'; st.wait.t = 1; RITE.down(0, 0, 1); return 'ok'; };
  RITE.skip = function () { if (RS.climb && !RS.climb.done) { RS.climb.go = 1; RS.climb.fast = 1; RS.climb.s = Math.max(RS.climb.s, RS.climb.la - 0.05); } var st = RS.st; if (st && !st.wait && STEPS[st.step] && STEPS[st.step].dur) st.t = STEPS[st.step].dur; return st && st.step; };
  RITE.SHOT = SHOT;
})(typeof window !== 'undefined' ? window : this);
