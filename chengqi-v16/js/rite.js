/* 成器 · rite.js — 第十六版：第九章「陈设」与终章「释奠」
 *
 * 史实依据（来源清单见 README 与决赛改版方案）：
 *   · 雍正二年阙里孔庙遭雷火；雍正七年十一月传旨「照寿皇殿供的法瑯供器，着养心殿造办处造一分文庙诚供」；雍正十年颁赐珐琅五供。
 *     那一套实物是画珐琅（香鼎一、花瓶二、烛台二）。游戏里阿蓝和师傅做的掐丝珐琅花觚是虚构的，片尾和出处页都写明。
 *   · 五供陈设：香炉居中，两侧花瓶（觚）、烛台各成一对。内外次序各家说法不一，游戏只判「居中」「对称」两条。
 *   · 释奠仪程（清代仪注）：迎神 → 奠帛、初献（读祝）→ 亚献 → 终献 → 彻馔 → 送神 → 望燎；迎神、送神行三跪九叩；
 *     上香为柱香一、瓣香三。《钦定国子监志》：雍正十年以前释奠仪注无上香礼。
 *   · 乐章：顺治十三年颁定——迎神《咸平》、奠帛初献《宁平》、亚献《安平》、终献《景平》、彻馔送神《咸平》。
 *     （乾隆六年才改为昭平、宣平、秩平、叙平、懿平、德平，雍正年间不能用。）
 *
 * game.js 在 loadLevel / render / update / drawFX / 指针 / tap / lights / deco 里各留了一个钩子，这里实现它们。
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
  function isArr() { return !!(A && A.S.def && A.S.def.arrange); }
  function isRite() { return !!(A && A.S.def && A.S.def.rite); }

  // ═════════ 一、静态摆件：烘进部件网格（game.js 的 deco() 调过来）═════════
  // 供案高 0.62；供器放在案面上。陈设一章的供案长 5 格，一格一件；释奠一章的供案长 3 格，五件挨着摆。
  var TOP = 0.62;
  RITE.deco = function (g, p, x, c) {
    var t = x[0], X = x[1], Y = x[2], Z = x[3], by = Y + 0.5, i, j, au = A.GOLD, zh = H('#8e2c22'), zhD = H('#5e1c16'), yel = H('#c9a23a'), sb = H('#d6cfbf'), ink = H('#1c1a1e');
    if (t === 'altar') { // 供案：朱漆案面 + 四足 + 明黄桌围（金线）
      var len = x[4] || 3, hw = len / 2 - 0.08, hd = 0.36, ty = by + TOP;
      g.m = 0; g.box(X, ty - 0.035, Z, hw, 0.035, hd, zh); g.m = 2; g.box(X, ty - 0.004, Z + hd, hw, 0.006, 0.006, au); g.box(X, ty - 0.004, Z - hd, hw, 0.006, 0.006, au);
      g.m = 0; [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (s) { g.box(X + s[0] * (hw - 0.06), by + (TOP - 0.07) / 2, Z + s[1] * (hd - 0.06), 0.045, (TOP - 0.07) / 2, 0.045, zhD); });
      g.m = 5; g.box(X, by + TOP * 0.5, Z + hd + 0.01, hw - 0.02, TOP * 0.42, 0.008, yel);
      g.m = 2; g.box(X, by + TOP * 0.9, Z + hd + 0.02, hw - 0.02, 0.012, 0.004, au); g.box(X, by + TOP * 0.12, Z + hd + 0.02, hw - 0.02, 0.01, 0.004, au);
      for (i = 0; i < len; i++) { var cx = X - (len - 1) / 2 + i; g.cyl(cx, by + TOP * 0.42, Z + hd + 0.019, 0.09, 0.09, 0.004, au, 14, 'z'); g.m = 5; g.cyl(cx, by + TOP * 0.42, Z + hd + 0.022, 0.07, 0.07, 0.004, H('#b8862a'), 14, 'z'); g.m = 2; }
      g.m = 0; RS.altar = { x: X, len: len, z: Z, top: ty }; return true;
    }
    if (t === 'shrine') { // 神龛与「至圣先师」神位：龛在后墙前，神位是朱底金框的木主
      var zf = Z + 0.5, h0 = by + 0.15;
      g.m = 0; g.box(X, h0 + 1.15, zf + 0.12, 0.7, 1.15, 0.12, zh); g.box(X, h0 + 1.05, zf + 0.25, 0.52, 0.95, 0.02, H('#2a1210'));
      g.m = 2; g.box(X, h0 + 2.32, zf + 0.2, 0.82, 0.07, 0.2, au); g.box(X, h0 + 2.42, zf + 0.12, 0.74, 0.03, 0.14, au);
      g.box(X - 0.66, h0 + 1.15, zf + 0.25, 0.03, 1.15, 0.03, au); g.box(X + 0.66, h0 + 1.15, zf + 0.25, 0.03, 1.15, 0.03, au);
      g.m = 0; g.box(X, h0 + 0.08, zf + 0.38, 0.34, 0.08, 0.12, zhD);
      g.m = 0; g.box(X, h0 + 0.72, zf + 0.38, 0.16, 0.55, 0.035, zh); g.m = 2; g.box(X, h0 + 0.72, zf + 0.42, 0.175, 0.57, 0.006, au); g.m = 0; g.box(X, h0 + 0.72, zf + 0.426, 0.14, 0.52, 0.004, zh);
      g.m = 2; for (i = 0; i < 6; i++) g.box(X, h0 + 1.12 - i * 0.16, zf + 0.432, 0.04, 0.035, 0.002, au); // 神位上的金字（只示意）
      g.m = 0; RS.shrine = [X, h0 + 0.72, zf + 0.4]; return true;
    }
    if (t === 'pillar') { g.m = 0; g.cyl(X, by, Z, 0.24, 0.24, 0.06, sb, 18); g.cyl(X, by + 0.06, Z, 0.15, 0.15, 3.3, zh, 18); g.m = 2; g.cyl(X, by + 3.0, Z, 0.16, 0.16, 0.06, au, 18); g.m = 0; return true; }
    if (t === 'mat') { g.m = 5; g.box(X, by + 0.02, Z, 0.34, 0.02, 0.3, H('#9a2a24')); g.m = 2; g.box(X, by + 0.042, Z, 0.3, 0.002, 0.26, H('#c9a23a')); g.m = 0; return true; }
    if (t === 'sidetable') { // 篚与爵：奠帛、献爵从这里取
      var st = by + 0.48; g.m = 0; g.box(X, st - 0.02, Z, 0.32, 0.02, 0.22, zh); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (s) { g.box(X + s[0] * 0.27, by + 0.23, Z + s[1] * 0.17, 0.025, 0.23, 0.025, zhD); });
      g.m = 0; g.box(X - 0.13, st + 0.04, Z, 0.12, 0.04, 0.09, H('#7a5a32')); g.m = 5; g.box(X - 0.13, st + 0.085, Z, 0.1, 0.01, 0.075, H('#e8c75a')); // 篚 + 帛
      g.m = 2; for (i = 0; i < 3; i++) { var jx = X + 0.06 + i * 0.09; g.cyl(jx, st, Z + 0.05, 0.004, 0.004, 0.05, au, 6); g.cyl(jx, st + 0.05, Z + 0.05, 0.028, 0.034, 0.05, au, 10); }
      g.m = 0; RS.side = [X - 0.13, st + 0.1, Z]; return true;
    }
    if (t === 'dancers') { RS.dancers = [X, by, Z]; return true; } // 月台上的文舞生：画成两种舞姿交替的网格（RITE.list）
    if (t === 'bellframe') { // 乐生的钟架：深色木架、横梁下悬一口镈钟；x[4] = 乐生站在哪一侧（-1 在 -x 侧，面朝 +x）
      var wdk = H('#3e2a24'), bz = H('#a8784a'), sd = x[4] || -1;
      g.m = 0; [-0.17, 0.17].forEach(function (dz) { g.box(X, by + 0.36, Z + dz, 0.022, 0.36, 0.022, wdk); });
      g.box(X, by + 0.7, Z, 0.03, 0.025, 0.22, wdk); g.box(X, by + 0.12, Z, 0.025, 0.02, 0.2, wdk);
      g.m = 0; g.rod([X, by + 0.68, Z], [X, by + 0.6, Z], 0.008, H('#2a2a2a'), 4);
      g.m = 1; g.lathe(X, by + 0.38, Z, [[0.085, 0], [0.095, 0.04], [0.088, 0.17], [0.05, 0.215], [0, 0.22]], bz, 4);
      RS.bellMap = RS.bellMap || {}; RS.bellMap[X + ',' + Z] = { p: [X, by, Z], sd: sd }; g.m = 0; return true;
    }
    if (t === 'liaolu') { // 燎炉：望燎时焚祝帛
      var gr = H('#3f6f52'); g.m = 0; g.box(X, by + 0.3, Z, 0.3, 0.3, 0.3, gr); g.m = 0; g.box(X, by + 0.64, Z, 0.36, 0.04, 0.36, H('#2e5a40')); g.cyl(X, by + 0.68, Z, 0.16, 0.02, 0.22, gr, 8);
      g.m = 0; g.box(X, by + 0.3, Z + 0.302, 0.13, 0.13, 0.004, ink); g.m = 0; RS.liao = [X, by + 0.32, Z + 0.32]; return true;
    }
    if (t === 'gate') { // 大成门：门框（阿蓝、师傅在门外观礼）
      g.m = 0; g.box(X - 1.05, by + 1.1, Z, 0.09, 1.1, 0.09, zh); g.box(X + 1.05, by + 1.1, Z, 0.09, 1.1, 0.09, zh);
      g.box(X, by + 2.25, Z, 1.25, 0.08, 0.14, zh); g.m = 2; g.box(X, by + 2.36, Z, 1.3, 0.03, 0.16, au); g.m = 0; g.box(X, by + 2.45, Z, 1.15, 0.06, 0.2, H('#c99a3a')); return true;
    }
    if (t === 'official') { RS.npcAt = [X, by, Z]; return true; } // 百户官：画成活动的人（RITE.list）
    return false;
  };

  // ═════════ 二、动态网格：供器、人物、手中物 ═════════
  function vesselCols() { var k = A.craft(); return { g: H(k.ground), g2: H(k.ground2), f: H(k.flower), f2: H(k.flower2) }; }
  function buildHuagu(col) { // 花觚：器形就是你那只（A.vp()，即大都会 29.110.22 的剖面），高 1（按需缩放）
    var G = A.G, g = new G.Geo(), P = A.vp(), au = A.GOLD, i, k, mx = 0;
    P.forEach(function (q) { mx = Math.max(mx, q[1]); });
    var w = 0.36 / Math.max(0.3, mx), prof = [], N = 40;
    for (i = 0; i <= N; i++) prof.push([Math.max(0.004, A.profAt(P, i / N) * w), i / N]);
    g.m = 3; g.e = 0.05; g.lathe(0, 0, 0, prof, col.g, 24); g.e = 0;
    var r = function (y) { return A.profAt(P, y) * w; };
    g.m = 2; [0.02, 0.3, 0.47, 0.985].forEach(function (y) { g.cyl(0, y - 0.008, 0, r(y) + 0.006, r(y) + 0.006, 0.016, au, 24); });
    g.m = 3; g.e = 0.12;
    [[0.15, 8, 0.03], [0.39, 6, 0.028], [0.72, 8, 0.026]].forEach(function (b) { for (k = 0; k < b[1]; k++) { var a = k / b[1] * 6.2832 + b[0] * 3, rr = r(b[0]) + 0.004; g.sphere(Math.cos(a) * rr, b[0], Math.sin(a) * rr, b[2], b[2] * 1.1, b[2], col.f, 8); } });
    g.m = 2; g.e = 0; for (k = 0; k < 8; k++) { var a2 = k / 8 * 6.2832; g.rod([Math.cos(a2) * (r(0.5) + 0.004), 0.5, Math.sin(a2) * (r(0.5) + 0.004)], [Math.cos(a2) * (r(0.95) + 0.004), 0.95, Math.sin(a2) * (r(0.95) + 0.004)], 0.004, au, 4); }
    g.m = 0; g.cyl(0, 1.0005, 0, r(1) * 0.9, r(1) * 0.9, 0.002, [0.08, 0.05, 0.04], 24); g.m = 2; g.cyl(0, 1.0, 0, r(1) + 0.008, r(1) + 0.008, 0.006, au, 24); // 敞口：里面是暗的，口沿一圈金
    return A.R.mesh(g);
  }
  function buildDing(col) { // 三足香鼎：圆腹、三足、立耳、盖与钮
    var G = A.G, g = new G.Geo(), au = A.GOLD, k;
    g.m = 2; for (k = 0; k < 3; k++) { var a = k / 3 * 6.2832 + 0.5; g.frustum(Math.cos(a) * 0.12, 0, Math.sin(a) * 0.12, 0.025, 0.035, 0.13, au); }
    g.m = 3; g.e = 0.05; g.lathe(0, 0.1, 0, [[0.06, 0], [0.15, 0.04], [0.19, 0.12], [0.18, 0.2], [0.165, 0.24]], col.g, 22); g.e = 0;
    g.m = 2; g.cyl(0, 0.33, 0, 0.17, 0.17, 0.02, au, 22); g.cyl(0, 0.22, 0, 0.192, 0.192, 0.014, au, 22);
    g.m = 3; g.e = 0.12; for (k = 0; k < 6; k++) { var b = k / 6 * 6.2832; g.sphere(Math.cos(b) * 0.19, 0.18, Math.sin(b) * 0.19, 0.028, col.f, 8); } g.e = 0;
    g.m = 2; [-1, 1].forEach(function (s) { g.box(s * 0.13, 0.4, 0, 0.012, 0.06, 0.035, au); g.box(s * 0.13, 0.46, 0, 0.012, 0.012, 0.05, au); });
    g.m = 3; g.lathe(0, 0.35, 0, [[0.165, 0], [0.15, 0.04], [0.09, 0.09], [0.03, 0.11], [0, 0.112]], col.g2, 20);
    g.m = 2; g.sphere(0, 0.49, 0, 0.035, au, 10); g.cyl(0, 0.455, 0, 0.03, 0.02, 0.03, au, 10);
    return A.R.mesh(g);
  }
  function buildZhutai(col) { // 烛台：承盘、竹节柱、蜡扦与红烛
    var G = A.G, g = new G.Geo(), au = A.GOLD;
    g.m = 3; g.e = 0.05; g.lathe(0, 0, 0, [[0.15, 0], [0.155, 0.02], [0.1, 0.06], [0.05, 0.08]], col.g, 20); g.e = 0;
    g.m = 2; g.cyl(0, 0.08, 0, 0.03, 0.03, 0.22, au, 12); g.sphere(0, 0.16, 0, 0.05, 0.035, 0.05, au, 12); g.sphere(0, 0.24, 0, 0.042, 0.03, 0.042, au, 12);
    g.m = 3; g.e = 0.05; g.lathe(0, 0.3, 0, [[0.03, 0], [0.12, 0.02], [0.13, 0.04]], col.g, 20); g.e = 0; g.m = 2; g.cyl(0, 0.335, 0, 0.132, 0.132, 0.01, au, 20);
    g.m = 0; g.cyl(0, 0.34, 0, 0.032, 0.03, 0.17, H('#b8281e'), 12); g.m = 6; g.e = 1; g.sphere(0, 0.535, 0, 0.016, 0.03, 0.016, [1, 0.78, 0.4], 8); g.e = 0;
    return A.R.mesh(g);
  }
  // ── 人物（第十六版按《成器》人物立绘图集重做）──
  // 低多边形切面、大头身。帽子四种：暖帽（黑色翻檐、红缨、顶珠，可插翎）、典仪帽（方顶、两侧垂红绦）、乐生软巾、舞生红帽。
  // o: robe 袍色 · robe2 深一档 · cuff 袖口 · wide 宽袖 · hat · knob 顶珠色 · feather 翎 · buzi 补子（'frame' 方框 / 'outline' 黄框）· belt 腰带色 · beard · head 'box' / 'round' · stout 胖瘦
  function buildFig(o) {
    var G = A.G, R = A.R, robe = H(o.robe), robe2 = H(o.robe2 || o.robe), skin = H('#f2c4a2'), skinD = H('#e2a982'), hair = H('#1c1a1e'), blk = H('#16141a'), red = H('#a8302a'), st = o.stout || 1, g, k;
    g = new G.Geo(); g.m = 5; g.lathe(0, 0, 0, [[0.19 * st, 0], [0.196 * st, 0.02], [0.176 * st, 0.17], [0.158 * st, 0.3]], robe, 8);
    g.m = 0; [-0.062, 0.062].forEach(function (x) { g.box(x, 0.016, 0.17 * st, 0.042, 0.016, 0.045, blk); });         // 靴尖
    var lower = R.mesh(g);
    g = new G.Geo(); g.m = 5; g.lathe(0, 0, 0, [[0.158 * st, 0], [0.152 * st, 0.1], [0.13 * st, 0.18], [0.1 * st, 0.23], [0.05, 0.255], [0, 0.26]], robe, 8);
    g.m = 5; g.box(0, 0.12, 0.148 * st, 0.004, 0.11, 0.006, robe2);                                                     // 前襟
    if (o.belt) { g.m = 5; g.cyl(0, -0.012, 0, 0.162 * st, 0.16 * st, 0.034, H(o.belt), 8); if (o.belt === '#16141a') { g.m = 2; g.box(0, 0.005, 0.161 * st, 0.022, 0.014, 0.004, H('#8a7a5a')); } }
    if (o.buzi === 'frame') { g.m = 0; g.box(0, 0.12, 0.146 * st, 0.07, 0.07, 0.006, H('#7a5a32')); g.m = 5; g.box(0, 0.12, 0.151 * st, 0.056, 0.056, 0.004, H(o.buziC || '#33476a')); }
    if (o.buzi === 'outline') { g.m = 0; var yc = H('#f0b84a'), zz = 0.15 * st; g.box(0, 0.17, zz, 0.055, 0.007, 0.004, yc); g.box(0, 0.07, zz, 0.055, 0.007, 0.004, yc); g.box(-0.05, 0.12, zz, 0.007, 0.05, 0.004, yc); g.box(0.05, 0.12, zz, 0.007, 0.05, 0.004, yc); }
    if (o.buttons) { g.m = 0; [0.2, 0.12, 0.04].forEach(function (y) { g.sphere(0, y, 0.15 * st + 0.004, 0.008, H('#6a5a6a'), 5); }); }
    g.m = 5; g.cyl(0, 0.235, 0, 0.066, 0.06, 0.04, robe2, 8);                                                           // 立领
    var hy = 0.37;
    if (o.head === 'round') { g.m = 0; g.sphere(0, hy, 0.004, 0.122, 0.12, 0.116, skin, 9); }
    else { g.m = 0; g.box(0, hy, 0.004, 0.1, 0.108, 0.096, skin); }
    var ex = o.head === 'round' ? 0.118 : 0.102;
    g.m = 0; g.box(-ex, hy - 0.006, -0.002, 0.012, 0.026, 0.02, skinD); g.box(ex, hy - 0.006, -0.002, 0.012, 0.026, 0.02, skinD); // 耳
    var ez = o.head === 'round' ? 0.114 : 0.101;
    g.box(-0.04, hy + 0.012, ez, 0.009, 0.011, 0.003, H('#1a1618')); g.box(0.04, hy + 0.012, ez, 0.009, 0.011, 0.003, H('#1a1618')); // 眼
    for (k = 0; k < 7; k++) g.sphere(Math.sin(k * 1.9) * 0.005, hy - 0.04 - k * 0.042, -0.1 - k * 0.006, 0.016 - k * 0.0012, hair, 6);  // 辫
    g.box(0, hy + 0.01, -0.09, 0.09, 0.06, 0.012, hair);                                                                // 后脑剃发留辫处的头发
    if (o.beard) { var gy = H('#9a958e'); g.bar([-0.004, hy - 0.05, ez + 0.002], [-0.045, hy - 0.07, ez - 0.004], 0.006, gy); g.bar([0.004, hy - 0.05, ez + 0.002], [0.045, hy - 0.07, ez - 0.004], 0.006, gy); g.cyl(0, hy - 0.14, ez - 0.004, 0.002, 0.014, 0.07, gy, 6); }
    var ht = hy + 0.075;
    if (o.hat === 'nuan') {
      g.m = 5; g.cyl(0, ht, 0, 0.125, 0.15, 0.062, blk, 10); g.m = 0; g.cyl(0, ht + 0.056, 0, 0.118, 0.018, 0.07, red, 10);
      g.m = 3; g.cyl(0, ht + 0.12, 0, 0.012, 0.012, 0.018, H('#3a2424'), 6); g.sphere(0, ht + 0.148, 0, 0.022, H(o.knob || '#c8c8c0'), 8);
      if (o.feather) { g.m = 0; g.bar([0, ht + 0.1, -0.07], [-0.03, ht - 0.05, -0.25], 0.008, blk); g.bar([-0.03, ht - 0.05, -0.25], [-0.04, ht - 0.1, -0.28], 0.006, blk); }
    } else if (o.hat === 'dian') {
      g.m = 5; g.box(0, ht + 0.018, 0, 0.112, 0.03, 0.112, blk); g.box(0, ht + 0.065, 0, 0.132, 0.022, 0.132, blk);
      g.m = 0; g.sphere(0, ht + 0.1, 0, 0.022, H('#7a1a28'), 8);
      [-1, 1].forEach(function (q) { g.bar([q * 0.12, ht + 0.05, 0.03], [q * 0.18, ht - 0.07, 0.05], 0.012, H('#6a1a26')); });
    } else if (o.hat === 'cap') {
      g.m = 5; g.sphere(0, ht - 0.02, -0.012, 0.13, 0.085, 0.125, H('#26282a'), 9); g.sphere(0, ht + 0.04, -0.06, 0.07, 0.06, 0.065, H('#2c2e30'), 8);
    } else if (o.hat === 'wu') {
      g.m = 5; g.sphere(0, ht + 0.005, 0, 0.112, 0.08, 0.108, H('#d4553a'), 9); g.cyl(0, ht - 0.018, 0, 0.17, 0.16, 0.012, H('#b8452e'), 12);
      g.m = 2; g.sphere(0, ht + 0.09, 0, 0.022, H('#c9a24a'), 8);
    }
    var upper = R.mesh(g);
    var w = o.wide || 1, cuff = H(o.cuff || o.robe2 || o.robe);
    g = new G.Geo(); g.m = 5; g.frustum(0, -0.21, 0, 0.044 * w, 0.034, 0.21, robe); g.m = 5; g.cyl(0, -0.238, 0, 0.058 * w, 0.056 * w, 0.042, cuff, 8); g.m = 0; g.sphere(0, -0.258, 0, 0.026, skin, 7);
    return { lower: lower, upper: upper, arm: R.mesh(g), s: o.s || 1 };
  }
  function buildProps() {
    var G = A.G, R = A.R, au = A.GOLD, g, o = {};
    g = new G.Geo(); g.m = 0; g.box(0, 0.01, 0, 0.11, 0.01, 0.08, H('#7a5a32')); g.m = 5; g.box(0, 0.03, 0, 0.095, 0.015, 0.065, H('#e8c75a')); g.m = 2; g.box(0, 0.046, 0, 0.096, 0.002, 0.01, au); o.bo = R.mesh(g); // 帛（在篚中）
    g = new G.Geo(); g.m = 2; for (var k = 0; k < 3; k++) { var a = k / 3 * 6.2832; g.rod([Math.cos(a) * 0.022, 0, Math.sin(a) * 0.022], [Math.cos(a) * 0.016, 0.05, Math.sin(a) * 0.016], 0.004, au, 4); } g.cyl(0, 0.05, 0, 0.026, 0.036, 0.05, au, 12); g.box(0.04, 0.095, 0, 0.022, 0.004, 0.008, au); o.jue = R.mesh(g); // 爵
    g = new G.Geo(); g.m = 0; g.cyl(0, 0, 0, 0.12, 0.13, 0.02, H('#e8e0d0'), 16); g.m = 0; g.sphere(-0.04, 0.04, 0, 0.035, H('#c9883a'), 8); g.sphere(0.03, 0.04, 0.02, 0.03, H('#8a3a2a'), 8); g.sphere(0.02, 0.045, -0.04, 0.03, H('#d9b45a'), 8); o.zhuan = R.mesh(g); // 馔盘
    g = new G.Geo(); g.m = 0; g.rod([0, 0, 0], [0, 0.16, 0], 0.005, H('#8a5a3a'), 4); g.m = 6; g.e = 0.9; g.sphere(0, 0.165, 0, 0.008, [1, 0.5, 0.2], 6); g.e = 0; o.xiang = R.mesh(g); // 柱香
    g = new G.Geo(); g.m = 0; g.box(0, 0.004, 0, 0.1, 0.004, 0.07, H('#d8d0bc')); g.m = 0; g.box(0, 0.012, 0, 0.08, 0.004, 0.05, H('#e8c75a')); o.zhu = R.mesh(g); // 祝版与帛（望燎时捧去）
    g = new G.Geo(); g.m = 0; g.box(0, 0.008, 0, 0.075, 0.01, 0.052, H('#e0582e')); g.box(0, 0.02, 0, 0.065, 0.004, 0.042, H('#c84a26')); g.m = 0; for (k = 0; k < 4; k++) g.sphere(0.03 - k * 0.004, -0.012 - k * 0.012, 0.055, 0.006, H('#f4efe4'), 5); o.tray = R.mesh(g); // 礼生的红漆托盘（垂白穗）
    g = new G.Geo(); g.m = 0; g.box(-0.032, 0.006, 0, 0.034, 0.004, 0.05, H('#e8e4d2')); g.box(0.032, 0.012, 0, 0.034, 0.004, 0.05, H('#dcd6c0')); g.box(0, 0.008, 0, 0.003, 0.006, 0.05, H('#8a7a5a')); o.book = R.mesh(g); // 清册（翻开）
    g = new G.Geo(); g.m = 0; g.rod([0, -0.02, 0], [0, 0.11, 0], 0.006, H('#3a2a22'), 5); g.cyl(0, -0.045, 0, 0.002, 0.008, 0.025, H('#1a1618'), 6); g.m = 2; g.cyl(0, 0.1, 0, 0.007, 0.007, 0.012, au, 6); o.brush = R.mesh(g); // 毛笔
    g = new G.Geo(); g.m = 0; g.box(0, 0.05, 0, 0.012, 0.075, 0.005, H('#b4533a')); g.box(0, 0.128, 0, 0.01, 0.004, 0.004, H('#e0b07a')); o.hu = R.mesh(g); // 承祭官手持的赭红长板
    g = new G.Geo(); g.m = 0; g.rod([0, 0, 0], [0, 0.1, 0.03], 0.006, H('#8a6a42'), 5); g.cyl(0, 0.1, 0.03, 0.022, 0.022, 0.07, H('#b48a5a'), 8, 'x'); o.mallet = R.mesh(g); // 乐生的钟槌
    return o;
  }
  // 文舞生：六佾 36 人合成一个网格（左执籥、右秉翟）。两种舞姿：A 翟高举、籥平伸；B 籥翟交于胸前——随乐「一字一舞姿」交替
  function buildDancers(pose) {
    var G = A.G, g = new G.Geo(), i, j, F = -1; // F：面朝 -z（朝大殿）
    var red = H('#d65a3f'), red2 = H('#b84a33'), green = H('#3f5f3a'), yel = H('#f0b84a'), skin = H('#f2c4a2'), boot = H('#2a2220'), hat = H('#d4553a'), hat2 = H('#b8452e'), au = H('#c9a24a'), flute = H('#c8a060'), fea = H('#a8683e'), fea2 = H('#c9a26a');
    function limb(a, b, s) { g.m = 5; g.rod(a, b, 0.034 * s, red, 6); var c = [a[0] + (b[0] - a[0]) * 0.62, a[1] + (b[1] - a[1]) * 0.62, a[2] + (b[2] - a[2]) * 0.62]; g.rod(c, b, 0.056 * s, red2, 6); g.m = 0; g.sphere(b[0], b[1], b[2], 0.024 * s, skin, 6); }
    for (i = 0; i < 6; i++) for (j = 0; j < 6; j++) {
      var s = 0.78, X = (i - 2.5) * 0.62, Z = (j - 2.5) * 0.46, Y = 0;
      g.m = 5; g.lathe(X, Y, Z, [[0.17 * s, 0], [0.175 * s, 0.02 * s], [0.15 * s, 0.2 * s], [0.135 * s, 0.3 * s]], red, 8);
      g.m = 0; g.box(X - 0.05 * s, Y + 0.014, Z + F * 0.15 * s, 0.035 * s, 0.014, 0.04 * s, boot); g.box(X + 0.05 * s, Y + 0.014, Z + F * 0.15 * s, 0.035 * s, 0.014, 0.04 * s, boot);
      g.m = 5; g.lathe(X, Y + 0.3 * s, Z, [[0.14 * s, 0], [0.13 * s, 0.1 * s], [0.11 * s, 0.18 * s], [0.06 * s, 0.23 * s], [0, 0.24 * s]], red, 8);
      g.m = 5; g.cyl(X, Y + 0.28 * s, Z, 0.145 * s, 0.142 * s, 0.035 * s, green, 8);
      g.m = 0; var pz = Z + F * 0.128 * s, py = Y + 0.43 * s, q = 0.045 * s; g.box(X, py + q, pz, q, 0.005, 0.003, yel); g.box(X, py - q, pz, q, 0.005, 0.003, yel); g.box(X - q, py, pz, 0.005, q, 0.003, yel); g.box(X + q, py, pz, 0.005, q, 0.003, yel);
      g.m = 0; g.sphere(X, Y + 0.65 * s, Z, 0.112 * s, 0.11 * s, 0.106 * s, skin, 8); g.box(X - 0.036 * s, Y + 0.66 * s, Z + F * 0.104 * s, 0.008 * s, 0.01 * s, 0.003, H('#1a1618')); g.box(X + 0.036 * s, Y + 0.66 * s, Z + F * 0.104 * s, 0.008 * s, 0.01 * s, 0.003, H('#1a1618'));
      g.m = 5; g.sphere(X, Y + 0.72 * s, Z, 0.104 * s, 0.075 * s, 0.1 * s, hat, 8); g.cyl(X, Y + 0.7 * s, Z, 0.16 * s, 0.15 * s, 0.012 * s, hat2, 10); g.m = 2; g.sphere(X, Y + 0.8 * s, Z, 0.02 * s, au, 6);
      var shR = [X - 0.12 * s, Y + 0.5 * s, Z], shL = [X + 0.12 * s, Y + 0.5 * s, Z], hR, hL;
      if (pose === 0) { hR = [X - 0.22 * s, Y + 0.84 * s, Z + F * 0.05 * s]; hL = [X + 0.26 * s, Y + 0.42 * s, Z + F * 0.08 * s]; }
      else { hR = [X - 0.04 * s, Y + 0.52 * s, Z + F * 0.18 * s]; hL = [X + 0.05 * s, Y + 0.5 * s, Z + F * 0.18 * s]; }
      limb(shR, hR, s); limb(shL, hL, s);
      g.m = 0; g.rod(hR, [hR[0], hR[1] + 0.07 * s, hR[2]], 0.007 * s, H('#6a4a2a'), 4); g.sphere(hR[0] - 0.01 * s, hR[1] + 0.17 * s, hR[2], 0.026 * s, 0.11 * s, 0.03 * s, fea, 6); g.sphere(hR[0] - 0.014 * s, hR[1] + 0.2 * s, hR[2], 0.012 * s, 0.06 * s, 0.014 * s, fea2, 5); // 翟
      var fd = pose === 0 ? [0.14, 0.08, F * 0.02] : [-0.1, 0.14, F * 0.02]; g.m = 0; g.rod(hL, [hL[0] + fd[0] * s, hL[1] + fd[1] * s, hL[2] + fd[2] * s], 0.012 * s, flute, 5); g.sphere(hL[0] + fd[0] * s, hL[1] + fd[1] * s, hL[2] + fd[2] * s, 0.016 * s, H('#8a5a32'), 5); // 籥
    }
    return A.R.mesh(g);
  }
  function ensureMeshes() {
    if (!MS) MS = {
      lisheng: buildFig({ robe: '#2c2830', robe2: '#3a3a4c', hat: 'nuan', knob: '#c8c8c0', head: 'box', stout: 0.92 }),                       // 礼生：黑袍、暖帽银顶，捧红漆托盘
      cheng: buildFig({ robe: '#1e2338', robe2: '#2c3450', hat: 'nuan', knob: '#2a2a3a', feather: 1, buzi: 'frame', buziC: '#33476a', buttons: 1, wide: 1.7, beard: 1, head: 'box', cuff: '#2c3450' }), // 承祭官：深青宽袖袍、补子、翎、长须
      dian: buildFig({ robe: '#1f2236', robe2: '#2a3050', hat: 'dian', head: 'box', cuff: '#3a4f80', stout: 0.92 }),                            // 典仪官：方顶帽垂红绦、马蹄袖，双手拢在身前
      baihu: buildFig({ robe: '#2f4f52', robe2: '#24393c', hat: 'nuan', knob: '#b8bcb4', feather: 1, buzi: 'frame', buziC: '#4a6a6c', belt: '#16141a', head: 'round', stout: 1.12 }), // 孔府百户官：石青袍、补子、黑腰带，执笔与清册
      yue: buildFig({ robe: '#d2563c', robe2: '#b8452e', hat: 'cap', belt: '#3f6a3c', head: 'round', cuff: '#d2563c' }),                       // 乐生：红袍绿带、黑软巾，执槌击钟
      props: buildProps()
    };
    if (!MS.danA) { MS.danA = buildDancers(0); MS.danB = buildDancers(1); }
    var key = JSON.stringify(A.craft()) + '|' + (A.form() ? A.form().id : '-');
    if (MS.vkey !== key) { // 供器随这一程的釉色（地色、花色）
      ['hg', 'hgM', 'ding', 'zt'].forEach(function (k) { if (MS[k]) A.R.free(MS[k]); });
      var c = vesselCols(), m = { g: H('#2f63d6'), g2: H('#6a8ee6'), f: H('#f0e6cf'), f2: H('#f6d98a') };
      MS.hg = buildHuagu(c); MS.hgM = buildHuagu(m); MS.ding = buildDing(c); MS.zt = buildZhutai(c); MS.vkey = key;
    }
  }

  // 人物的姿态：kn 跪（0 立、1 跪），bw 叩（0..1），arm 双臂（'side' 垂手、'hold' 捧于胸前、'low' 跪拜时前伸、'fold' 拢在身前）
  // itemL / itemR：左右手各拿的东西；item：双手合捧的东西；rxR：右臂额外抬落（乐生击钟）
  var ARM = { side: [0, 0.12], hold: [-1.15, -0.32], low: [-0.8, -0.32], fold: [-0.62, -0.55], strike: [-0.95, -0.12] };
  function fig(kind, p, f) { return { kind: kind, p: p.slice(), p0: p.slice(), f: f, ft: f, kn: 0, knT: 0, bw: 0, bwT: 0, arm: 'side', arx: 0, arz: 0.12, item: null, itemL: null, itemR: null, rxR: 0, mv: null, nod: 0 }; }
  function figTick(F, dt) {
    var k = 1 - Math.exp(-dt * 7);
    F.kn += (F.knT - F.kn) * k; F.bw += (F.bwT - F.bw) * (1 - Math.exp(-dt * 9));
    var dF = F.ft - F.f; while (dF > PI) dF -= 2 * PI; while (dF < -PI) dF += 2 * PI; F.f += dF * k;
    var ap = ARM[F.arm] || ARM.side; F.arx += (ap[0] - F.arx) * k; F.arz += (ap[1] - F.arz) * k;
    if (F.mv) { F.mv.t += dt / F.mv.d; var u = ez(cl(F.mv.t, 0, 1)); F.p = lerp3(F.mv.a, F.mv.b, u); F.p[1] += Math.abs(Math.sin(F.mv.t * PI * F.mv.steps)) * 0.025 * (1 - F.kn); if (F.mv.t >= 1) { F.p = F.mv.b.slice(); var cb = F.mv.cb; F.mv = null; if (cb) cb(); } }
    if (F.nod > 0) F.nod = Math.max(0, F.nod - dt);
  }
  function walkTo(F, b, d, cb) { var dx = b[0] - F.p[0], dz = b[2] - F.p[2], L = Math.hypot(dx, dz); if (L > 0.05) F.ft = Math.atan2(dx, dz); F.mv = { a: F.p.slice(), b: b.slice(), t: 0, d: d || Math.max(0.5, L * 0.9), steps: Math.max(1, Math.round(L * 2.4)), cb: cb }; }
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
    if (F.item && P[F.item]) list.push({ m: P[F.item], model: M.chain(M.tr(F.hand[0], F.hand[1] - 0.01, F.hand[2]), M.rot('y', F.f), M.sc(1.2, 1.2, 1.2)), o: {} });
    if (F.itemL && P[F.itemL]) list.push({ m: P[F.itemL], model: M.chain(M.tr(hl[0], hl[1] - 0.005, hl[2]), M.rot('y', F.f), M.rot('x', -0.5), M.sc(1.25, 1.25, 1.25)), o: {} });
    if (F.itemR && P[F.itemR]) list.push({ m: P[F.itemR], model: M.chain(M.tr(hr[0], hr[1], hr[2]), M.rot('y', F.f), M.rot('x', F.itemR === 'mallet' ? rx + (F.rxR || 0) + 1.2 : 0.25), M.sc(1.25, 1.25, 1.25)), o: {} });
  }

  // —— 镜头：在 fitCamera 的基础上推近、对准某处（S.cine 由 game.js 的 applyCine 应用）——
  var RXi = [0.70710678, 0, -0.70710678], UYi = [-0.40824829, 0.81649658, -0.40824829];
  function camAim(P, z, dur) { RS.cam = { from: RS.camNow || { z: 1, x: 0, y: 0 }, to: P ? camOf(P, z) : { z: 1, x: 0, y: 0 }, t: 0, d: dur || 2.2 }; }
  function camOf(P, z) { if (A.W() < A.H()) z = 1 + (z - 1) * 0.4; var c0 = A.S.cam0 ? A.S.cam0.c : [0, 0, 0], d = [P[0] - c0[0], P[1] - c0[1], P[2] - c0[2]]; return { z: z, x: d[0] * RXi[0] + d[1] * RXi[1] + d[2] * RXi[2], y: d[0] * UYi[0] + d[1] * UYi[1] + d[2] * UYi[2] }; }
  function camTick(dt) {
    var c = RS.cam; if (!c) return; c.t += dt / c.d; var u = ez(cl(c.t, 0, 1));
    RS.camNow = { z: lerp(c.from.z, c.to.z, u), x: lerp(c.from.x, c.to.x, u), y: lerp(c.from.y, c.to.y, u) }; A.S.cine = RS.camNow; if (c.t >= 1) RS.cam = null;
  }

  // ═════════ 三、载入 ═════════
  RITE.load = function (i, def) {
    var hadCam = !!RS.camNow;
    RS = { idx: i, altar: RS.altar, shrine: RS.shrine, side: RS.side, liao: RS.liao, npcAt: RS.npcAt, dancers: RS.dancers, bellMap: RS.bellMap, smoke: [], fire: 0, t: 0 };
    if (hadCam) A.S.cine = null;
    if (!def.arrange && !def.rite) return;
    ensureMeshes();
    if (def.arrange) {
      var ar = def.arrange, who = 0;
      RS.ar = { x0: ar.x0, z: ar.z, front: ar.front, order: ar.init.map(function (k) { return { k: k, who: k === 'hg' ? who++ : -1, y: 0, sh: 0 }; }), anim: null, ok: false, paired: false, pairT: -1, said: {}, stood: false, swaps: 0 };
      def.guide[2][2] = [ar.x0 + 1, 0, ar.front]; // 「落座」的引导点：摆对之后改到花觚跟前
      RS.npc = { baihu: fig('baihu', RS.npcAt || [0, 0.5, 2.2], PI / 2) };
      RS.npc.baihu.arm = 'hold'; RS.npc.baihu.itemL = 'book'; RS.npc.baihu.itemR = 'brush'; // 立绘：一手清册、一手毛笔
      RS.camNow = camOf(A.W() < A.H() ? [2.6, 0.6, 1.9] : [2.7, 0.9, 1.6], 1.22); A.S.cine = RS.camNow; // 推近一点：供器看得清
    }
    if (def.rite) {
      var al = RS.altar || { x: 3, top: 2.12, z: 0 }, fy = al.top - TOP; // 殿内地面
      RS.rt = { step: -1, act: -1, phase: 'wait', t: 0, items: { bo: 0, jue: 0, zhuan: 1, xiang: 0 }, kp: null, pr: null, intro: 0, hold: null, done: false };
      RS.npc = {
        cheng: fig('cheng', [al.x, fy, al.z + 2.0], PI),
        zan: fig('dian', [al.x + 0.95, fy, al.z + 2.15], PI - 0.35),
        dian: fig('dian', [al.x + 2.05, fy, al.z + 2.6], -PI / 2),
        li: fig('lisheng', [al.x - 0.95, fy, al.z + 1.3], PI)
      };
      var n = RS.npc; n.cheng.arm = 'hold'; n.cheng.item = 'hu'; n.zan.arm = n.dian.arm = 'fold'; n.li.arm = 'hold'; n.li.item = 'tray'; // 立绘里的手势与手中物
      RS.yue = []; Object.keys(RS.bellMap || {}).forEach(function (k) { var b = RS.bellMap[k], Fm = fig('yue', [b.p[0] + b.sd * 0.42, b.p[1], b.p[2]], b.sd < 0 ? PI / 2 : -PI / 2); Fm.arm = 'strike'; Fm.itemR = 'mallet'; RS.yue.push(Fm); }); // 乐生站在钟架旁
      RS.fy = fy;
      RS.camNow = { z: 1, x: 0, y: 0 }; A.S.cine = RS.camNow;
      var save = A.save; RS.order = (save.riteOrder && save.riteOrder.length === 5 ? save.riteOrder : ['zt', 'hg', 'ding', 'hg', 'zt']).slice();
    }
  };

  // ═════════ 四、第九章 · 陈设 ═════════
  function slotPos(i) { var al = RS.altar || { top: 1.12 }; return [RS.ar.x0 + i, al.top, RS.ar.z]; }
  function vScale(k) { return k === 'hg' ? 0.78 : k === 'ding' ? 1.05 : 1.12; }
  function charSlot(c) { // 站在供案前第几个位子（不在前排则 -1）
    if (!c.on || !c.node || !c.node.cell || c.step || c.path.length) return -1;
    var q = c.node.cell; if (q[2] !== RS.ar.front) return -1; var s = q[0] - RS.ar.x0; return s >= 0 && s < 5 ? s : -1;
  }
  function ruleOK(o) { return o[2].k === 'ding' && o[0].k === o[4].k && o[1].k === o[3].k; }
  function pickSlot(x, y) {
    var best = -1, bd = 1e9, ppu = A.ppu();
    for (var i = 0; i < 5; i++) { var p = slotPos(i), s = A.proj([p[0], p[1] + 0.26, p[2]]), d = Math.hypot(s[0] - x, s[1] - y); if (d < ppu * 0.42 && d < bd) { bd = d; best = i; } }
    return best;
  }
  RITE.tap = function (x, y) {
    if (!RS.ar || RS.ar.paired) return false;
    var i = pickSlot(x, y); if (i < 0) return false;
    var ar = RS.ar, C = A.C, S = A.S;
    if (ar.anim) return true;
    if (ar.ok) { ar.order[i].sh = 0.4; A.gdBad('两人各站到一只花觚前，一对花觚同时落座', 2.6); return true; }
    var a = charSlot(C[0]), b = charSlot(C[1]), mine = a === i ? 0 : b === i ? 1 : -1;
    if (mine < 0) { ar.order[i].sh = 0.4; A.AU.deny(); A.gdBad('先让人站到这件供器跟前', 2.6); return true; }
    var j = mine === 0 ? b : a;
    if (j < 0) { ar.order[i].sh = 0.4; A.AU.deny(); A.gdBad('器重：另一个人也要站到一件供器前', 2.8); if (!ar.said.heavy) { ar.said.heavy = 1; A.say([1, '一个人挪不稳。我站到那一件跟前去。']); } return true; }
    ar.anim = { a: i, b: j, t: 0 }; A.AU.swap(); A.HAP('copper'); A.hintEvent('swap'); ar.swaps++;
    C[0].faceT = C[1].faceT = PI; C[0].nod = C[1].nod = 0.7;
    return true;
  };
  function arrTick(dt) {
    var ar = RS.ar, C = A.C, S = A.S; if (!ar) return;
    ar.order.forEach(function (v) { if (v.sh > 0) v.sh = Math.max(0, v.sh - dt); });
    if (S.mode !== 'play') return;
    var a = charSlot(C[0]), b = charSlot(C[1]);
    if (!ar.stood && a >= 0 && b >= 0 && a !== b) { ar.stood = true; A.hintEvent('stand'); }
    if (ar.anim) {
      ar.anim.t += dt / 0.95;
      if (ar.anim.t >= 1) {
        var t0 = ar.order[ar.anim.a]; ar.order[ar.anim.a] = ar.order[ar.anim.b]; ar.order[ar.anim.b] = t0; ar.anim = null; A.AU.settle('stone');
        var ok = ruleOK(ar.order); A.HWE('arrange', { order: ar.order.map(function (v) { return v.k; }), ok: ok });
        if (ok) {
          ar.ok = true; A.hintEvent('rule'); A.AU.closed();
          var hs = []; ar.order.forEach(function (v, k) { if (v.k === 'hg') hs.push(k); }); ar.hgs = hs; S.def.guide[2][2] = [ar.x0 + hs[0], 0, ar.front];
          A.say(['百户官', '香鼎居中，两边成对——就是这个样子。']);
          A.after(2.8, function () { if (!ar.paired) A.say([1, '一对花觚，要一起落座。你站一只，我站一只。']); });
        } else {
          var o = ar.order, why = o[2].k !== 'ding' ? (ar.said.ding ? '' : 'ding') : (ar.said.pair ? '' : 'pair');
          if (why === 'ding') { ar.said.ding = 1; A.say(['百户官', '香鼎得居中。']); }
          else if (why === 'pair') { ar.said.pair = 1; A.say(['百户官', '左右两边，要成对。']); }
        }
      }
    }
    if (ar.ok && !ar.paired && ar.hgs) {
      var s0 = charSlot(C[0]), s1 = charSlot(C[1]);
      if (s0 >= 0 && s1 >= 0 && s0 !== s1 && ar.hgs.indexOf(s0) >= 0 && ar.hgs.indexOf(s1) >= 0) { ar.paired = true; ar.pairT = 0; seatPair(); }
    }
    if (ar.pairT >= 0) ar.pairT += dt;
  }
  function seatPair() {
    var ar = RS.ar, C = A.C, S = A.S, npc = RS.npc.baihu;
    A.AU.seat(); A.HAP('copper'); A.HWE('pair', {}); A.hintEvent('pair');
    ar.hgs.forEach(function (k) { var p = slotPos(k); A.burst([p[0], p[1] + 0.4, p[2]], 22, '#ffd98a', 1.4, 1.2, -0.3); });
    C[0].faceT = C[1].faceT = PI; C[0].nod = C[1].nod = 0.7;
    A.save.riteOrder = ar.order.map(function (v) { return v.k; }); A.persist();
    var L = [[0.6, function () { A.say(['百户官', '一对花觚，落座。']); }],
      [3.0, function () { npc.ft = PI * 0.75; npc.arm = 'hold'; npc.nod = 0.7; A.say(['百户官', '（凑近端详）两只并排看，细处不一样。']); }],
      [6.2, function () { A.say([1, '一只是我做的，一只是你做的。摆在一起，就是一对。']); }],
      [9.4, function () { A.say([0, '我那只的金口，比师傅的薄一点。']); }],
      [12.4, function () { npc.ft = PI / 2; npc.arm = 'hold'; A.say(['百户官', '（落笔）大成殿，五供，长设。']); }],
      [15.6, function () { A.say(null); A.win(); }]];
    L.forEach(function (q) { A.after(q[0], q[1]); });
  }
  function arrList(list) {
    var ar = RS.ar, M = A.M, t = A.S.t;
    ar.order.forEach(function (v, i) {
      var p = slotPos(i), lift = 0, sc = vScale(v.k), j;
      if (ar.anim && (i === ar.anim.a || i === ar.anim.b)) { j = i === ar.anim.a ? ar.anim.b : ar.anim.a; var u = ez(cl(ar.anim.t, 0, 1)); p = lerp3(p, slotPos(j), u); lift = Math.sin(u * PI) * 0.35; }
      if (v.k === 'hg' && ar.ok && !ar.paired) lift += 0.06 + 0.02 * Math.sin(t * 2.4 + i);
      if (v.k === 'hg' && ar.paired) lift += Math.max(0, 0.08 - ar.pairT * 0.2);
      var shx = v.sh > 0 ? Math.sin(v.sh * 50) * 0.03 * v.sh / 0.4 : 0;
      var mesh = v.k === 'hg' ? (v.who === 1 ? MS.hgM : MS.hg) : MS[v.k];
      list.push({ m: mesh, model: M.chain(M.tr(p[0] + shx, p[1] + lift, p[2]), M.sc(sc, sc, sc)), o: {} });
    });
    figList(list, RS.npc.baihu, MS.baihu);
  }

  // ═════════ 五、终章 · 释奠 ═════════
  // 六仪：每一仪由典仪唱起（钟一声），乐章随之；玩家（执事礼生）在每一仪里做一件事。
  var STEPS = [
    { id: 'ying', name: '迎神', mus: '咸平之曲', acts: ['incense', 'kowtow'] },
    { id: 'chu', name: '奠帛 · 初献', mus: '宁平之曲', acts: ['silk', 'jue', 'read'] },
    { id: 'ya', name: '亚献', mus: '安平之曲', acts: ['jue'] },
    { id: 'zhong', name: '终献', mus: '景平之曲', acts: ['jue'] },
    { id: 'che', name: '彻馔', mus: '咸平之曲', acts: ['clear'] },
    { id: 'song', name: '送神', mus: '咸平之曲', acts: ['kowtow'] },
    { id: 'liao', name: '望燎', mus: '', acts: ['burn'] }
  ];
  var ACT_HINT = { incense: '按住香鼎，进香', kowtow: '随唱赞轻点：跪、叩、兴', silk: '按住帛，慢慢捧到神位前', jue: '轻点案前，献爵', read: '读祝——静候', clear: '按住馔盘，向下拉，彻下', burn: '望燎' };
  RITE.ask = function () { var rt = RS.rt; if (!rt || rt.act < 0) return; var st = STEPS[rt.step], a = st && st.acts[rt.act]; if (a) A.setHint(ACT_HINT[a]); };
  RITE.STEPS = STEPS;
  function riteStart() {
    var rt = RS.rt, C = A.C; rt.phase = 'intro'; rt.t = 0;
    var tg = RS.altar || { x: 3, z: 0 };
    [0, 1].forEach(function (k) { var c = C[k]; if (c.on) c.faceT = Math.atan2(tg.x - c.pos[0], tg.z - c.pos[2]); });
    A.after(0.5, function () { A.say(['典仪', '执事者，各司其事。']); A.AU.zhong(0); });
    A.after(3.4, function () { A.say([0, '师傅，那个捧香盒的礼生……']); });
    A.after(6.0, function () { A.say([1, '今天你看着就好。器在殿里，礼在他们手里。']); });
    A.after(4.6, function () { var al = RS.altar || { x: 3, z: 0, top: 2.12 }; camAim([al.x - 0.55, al.top + 0.25, al.z + 0.35], 1.7, 3.2); });
    A.after(9.0, function () { A.say(null); rt.intro = 1; nextStep(); });
  }
  function nextStep() {
    var rt = RS.rt; rt.step++; rt.act = -1;
    if (rt.step >= STEPS.length) { finishRite(); return; }
    var st = STEPS[rt.step]; rt.phase = 'call'; rt.t = 0; rt.card = { t: 0, st: st };
    A.AU.zhong(rt.step % 5); A.HWE('rite', { step: st.name, music: st.mus, i: rt.step });
    A.say(['典仪', st.name.replace(' · ', '，') + '——']);
    A.after(2.4, function () { A.say(null); nextAct(); });
  }
  function nextAct() {
    var rt = RS.rt, st = STEPS[rt.step]; rt.act++; A.setHint('');
    if (rt.act >= st.acts.length) { A.after(0.8, nextStep); rt.phase = 'gap'; return; }
    var a = st.acts[rt.act], li = RS.npc.li, al = RS.altar || { x: 3, z: 0, top: 2.12 }, fy = RS.fy;
    rt.phase = 'act'; rt.kind = a; rt.t = 0; rt.pr = null; rt.hold = null; rt.miss = 0;
    if (a === 'incense') { rt.n = 0; li.item = 'xiang'; li.arm = 'hold'; walkTo(li, [al.x - 0.35, fy, al.z + 0.82], 1.1, function () { li.ft = PI; li.knT = 1; }); }
    if (a === 'kowtow') { rt.seq = []; for (var g = 0; g < 3; g++) { rt.seq.push('跪', '叩', '叩', '叩', '兴'); } rt.k = 0; rt.beat = { t: -0.6 }; li.item = null; li.arm = 'side'; if (!li.mv) walkTo(li, [al.x - 0.95, fy, al.z + 1.3], 0.9, function () { li.ft = PI; }); }
    if (a === 'silk') { li.item = null; li.arm = 'side'; li.knT = 0; var sd = RS.side || [al.x - 1.4, al.top - 0.1, al.z + 1.2]; walkTo(li, [sd[0], fy, sd[2] + 0.48], 1.0, function () { li.ft = PI; li.item = 'bo'; li.arm = 'hold'; rt.pr = { k: 0, from: [sd[0], fy, sd[2] + 0.48], to: [al.x - 0.05, fy, al.z + 0.78], frz: 0 }; }); }
    if (a === 'jue') { li.knT = 0; li.item = 'jue'; li.arm = 'hold'; walkTo(li, [al.x + 0.3, fy, al.z + 0.8], 0.9, function () { li.ft = PI; rt.ready = 1; }); rt.ready = 0; }
    if (a === 'read') { rt.n = 0; li.item = null; li.arm = 'side'; walkTo(li, [al.x - 0.95, fy, al.z + 1.3], 0.8, function () { li.ft = PI; }); A.after(0.6, function () { kneelAll(1); A.say(['读祝', '维雍正十一年，岁次癸丑……敢昭告于至圣先师孔子。']); }); A.after(6.2, function () { A.say(null); kneelAll(0); A.AU.kneel(0); nextAct(); }); }
    if (a === 'clear') { li.item = null; li.arm = 'hold'; walkTo(li, [al.x + 0.05, fy, al.z + 0.8], 0.9, function () { li.ft = PI; rt.ready = 1; }); rt.ready = 0; }
    if (a === 'burn') { camAim([4.2, 1.0, 3.0], 1.3, 2.6); li.item = 'zhu'; li.arm = 'hold'; var lq = RS.liao || [6, 0.82, 4.32]; walkTo(li, [al.x + 1.0, fy, al.z + 3.4], 1.6, function () { walkTo(li, [lq[0] - 0.55, lq[1] - 0.32, lq[2] + 0.4], 1.8, function () { li.ft = PI * 0.75; li.item = null; RS.fire = 4.2; A.AU.xiang(); A.after(3.6, nextAct); }); }); }
    A.after(a === 'read' || a === 'burn' ? 99 : 6.5, function () { if (RS.rt === rt && rt.phase === 'act' && rt.kind === a && rt.act >= 0 && STEPS[rt.step] === st) A.setHint(ACT_HINT[a]); });
  }
  function kneelAll(v) { var n = RS.npc; ['cheng', 'zan', 'li'].forEach(function (k) { n[k].knT = v; if (!v) n[k].bwT = 0; }); n.dian.knT = v * 0; }
  function finishRite() {
    var rt = RS.rt; rt.phase = 'done'; rt.done = true; A.setHint('');
    A.say(['典仪', '礼成。']); A.AU.licheng(); A.HWE('licheng', {}); RS.licheng = 0;
    var C = A.C; camAim(null, 1, 2.8); A.after(3.0, function () { var c0 = C[0].pos, c1 = C[1].pos; camAim([(c0[0] + c1[0]) / 2, c0[1] + 0.6, (c0[2] + c1[2]) / 2 - 0.6], 1.55, 3.0); });
    A.after(3.2, function () { A.say([1, '器进了殿，就不归咱们了。']); });
    A.after(6.2, function () { A.say([0, '它在它该在的地方。']); C[0].nod = 0.7; });
    A.after(9.2, function () { A.say(null); A.win(); });
  }
  // —— 输入 ——
  RITE.down = function (x, y, id) {
    var rt = RS.rt; if (!rt || rt.phase !== 'act') { if (rt && rt.kind === 'read' && rt.phase === 'act') A.setHint('读祝时静候'); return; }
    var a = rt.kind, al = RS.altar || { x: 3, z: 0, top: 2.12 };
    rt.ptr = { id: id, x: x, y: y, x0: x, y0: y, t: A.S.t };
    if (a === 'incense' && rt.n < 4 && RS.npc.li.kn > 0.8) { var dp = A.proj([al.x, al.top + 0.2, al.z]); if (Math.hypot(x - dp[0], y - dp[1]) < A.ppu() * 0.7) rt.hold = { t: 0 }; else A.setHint('按住香鼎'); }
    if (a === 'kowtow') kowTap();
    if (a === 'read') A.setHint('读祝时静候');
    if (a === 'silk' && rt.pr) { var hs = A.proj(RS.npc.li.hand || rt.pr.from); if (Math.hypot(x - hs[0], y - hs[1]) < A.ppu() * 0.8) rt.drag = { lx: x, ly: y, lt: A.S.t }; else A.setHint('按住帛'); }
    if (a === 'jue' && rt.ready) { var jp = A.proj([al.x + 0.3, al.top + 0.05, al.z + 0.22]); if (Math.hypot(x - jp[0], y - jp[1]) < A.ppu() * 0.8) { rt.ready = 0; offerJue(); } else A.setHint('轻点案前那一处'); }
    if (a === 'clear' && rt.ready) { var zp = A.proj([al.x, al.top + 0.04, al.z + 0.2]); if (Math.hypot(x - zp[0], y - zp[1]) < A.ppu() * 0.8) rt.pull = { y0: y }; else A.setHint('按住馔盘'); }
  };
  RITE.move = function (x, y, id) {
    var rt = RS.rt; if (!rt || !rt.ptr || rt.ptr.id !== id) return; rt.ptr.x = x; rt.ptr.y = y;
    if (rt.kind === 'silk' && rt.drag && rt.pr) {
      var pr = rt.pr, a = A.proj([pr.from[0], pr.from[1] + 0.6, pr.from[2]]), b = A.proj([pr.to[0], pr.to[1] + 0.6, pr.to[2]]), vx = b[0] - a[0], vy = b[1] - a[1], l2 = vx * vx + vy * vy || 1;
      var k = cl(((x - a[0]) * vx + (y - a[1]) * vy) / l2, 0, 1), now = A.S.t, dtm = Math.max(1 / 120, now - rt.drag.lt), sp = Math.hypot(x - rt.drag.lx, y - rt.drag.ly) / dtm;
      rt.drag.lx = x; rt.drag.ly = y; rt.drag.lt = now;
      if (sp > 700 * A.UIK()) { pr.frz = 0.6; RS.npc.li.trem = 0.6; A.setHint('慢些，托稳'); return; }
      if (pr.frz > 0) return;
      if (k > pr.k) pr.k = Math.min(k, pr.k + 0.08);
    }
    if (rt.kind === 'clear' && rt.pull) { if (y - rt.pull.y0 > 60 * A.UIK()) { rt.pull = null; clearZhuan(); } }
  };
  RITE.up = function (x, y, id) { var rt = RS.rt; if (!rt) return; if (rt.ptr && rt.ptr.id === id) rt.ptr = null; if (rt.hold && rt.hold.t < 0.9) { A.setHint('按住不放'); } rt.hold = null; rt.drag = null; rt.pull = null; };
  function kowTap() {
    var rt = RS.rt, b = rt.beat; if (!b || b.t < 0) return;
    if (b.t < 0.45) { return; } // 还没唱到
    beatDone();
  }
  function beatDone() {
    var rt = RS.rt, w = rt.seq[rt.k], n = RS.npc;
    if (w === '跪') { kneelAll(1); A.AU.kneel(0); }
    if (w === '叩') { ['cheng', 'zan', 'li'].forEach(function (k) { n[k].bwT = 1; }); A.after(0.32, function () { ['cheng', 'zan', 'li'].forEach(function (k) { n[k].bwT = 0; }); }); A.AU.kneel(rt.k); A.HAP('tap'); }
    if (w === '兴') { kneelAll(0); A.AU.kneel(0); }
    rt.k++; rt.beat = { t: -0.25 }; A.setHint('');
    if (rt.k >= rt.seq.length) { rt.beat = null; A.after(0.9, nextAct); }
  }
  function offerJue() { var rt = RS.rt, li = RS.npc.li; li.item = null; li.nod = 0.7; rt.items.jue = Math.min(3, rt.items.jue + 1); A.AU.plate(); A.HAP('copper'); RS.npc.cheng.nod = 0.7; A.after(1.1, nextAct); }
  function clearZhuan() { var rt = RS.rt, li = RS.npc.li; rt.items.zhuan = 0; li.item = 'zhuan'; A.AU.swap(); A.HAP('copper'); A.after(0.6, function () { walkTo(li, [li.p[0] - 0.7, li.p[1], li.p[2] + 0.5], 0.9, function () { li.item = null; li.arm = 'side'; A.after(0.4, nextAct); }); }); }
  function riteTick(dt) {
    var rt = RS.rt, S = A.S; if (!rt) return;
    Object.keys(RS.npc).forEach(function (k) { figTick(RS.npc[k], dt); var F = RS.npc[k]; if (F.trem > 0) F.trem = Math.max(0, F.trem - dt); });
    if (S.mode !== 'play') return;
    rt.t += dt; if (rt.card) rt.card.t += dt;
    if (rt.phase === 'wait') riteStart();
    if (rt.phase !== 'act') return;
    var a = rt.kind, li = RS.npc.li, al = RS.altar || { x: 3, z: 0, top: 2.12 };
    if (a === 'incense' && rt.hold) {
      rt.hold.t += dt;
      if (rt.hold.t >= 0.9) {
        rt.hold = null; rt.n++; rt.items.xiang = rt.n; A.AU.xiang(); A.HWE('xiang', { n: rt.n }); A.HAP('tap'); RS.npc.cheng.nod = 0.7;
        for (var k = 0; k < 6; k++) RS.smoke.push({ p: [al.x + (Math.random() - 0.5) * 0.08, al.top + 0.42, al.z - 0.08], t: -k * 0.12, life: 3 + Math.random() });
        if (rt.n >= 4) { li.knT = 0; li.item = null; li.arm = 'side'; A.after(0.9, nextAct); }
      }
    }
    if (a === 'kowtow' && rt.beat) {
      rt.beat.t += dt;
      if (rt.beat.t >= 0 && !rt.beat.called) { rt.beat.called = 1; A.AU.zhong(rt.seq[rt.k] === '跪' ? 2 : rt.seq[rt.k] === '兴' ? 4 : 3); }
      if (rt.beat.t > 1.9) { rt.beat = { t: -0.1 }; rt.miss++; if (rt.miss >= 1) A.setHint('随唱赞轻点：跪、叩、兴'); }
      if (A.CAP && window.__riteAuto) { if (rt.beat.t > 0.6) beatDone(); }
    }
    if (a === 'silk' && rt.pr) {
      var pr = rt.pr; if (pr.frz > 0) pr.frz = Math.max(0, pr.frz - dt);
      if (!li.mv) li.p = lerp3(pr.from, pr.to, ez(pr.k));
      if (pr.k >= 0.98 && !pr.done) { pr.done = 1; li.item = null; li.arm = 'side'; rt.items.bo = 1; A.AU.plate(); A.HAP('copper'); RS.npc.cheng.nod = 0.7; A.after(0.9, nextAct); }
    }
  }
  function riteList(list) {
    var n = RS.npc, M = A.M, al = RS.altar || { x: 3, z: 0, top: 2.12 }, rt = RS.rt, sp = 0.6;
    RS.order.forEach(function (k, i) { var sc = vScale(k) * 0.72, x = al.x + (i - 2) * sp; list.push({ m: k === 'hg' ? (i < 2 ? MS.hg : MS.hgM) : MS[k], model: M.chain(M.tr(x, al.top, al.z - 0.08), M.sc(sc, sc, sc)), o: {} }); });
    if (rt.items.zhuan) list.push({ m: MS.props.zhuan, model: M.chain(M.tr(al.x, al.top, al.z + 0.22), M.sc(0.9, 0.9, 0.9)), o: {} });
    if (rt.items.bo) list.push({ m: MS.props.bo, model: M.chain(M.tr(al.x - 0.28, al.top, al.z + 0.24), M.sc(1.1, 1.1, 1.1)), o: {} });
    for (var j = 0; j < rt.items.jue; j++) list.push({ m: MS.props.jue, model: M.chain(M.tr(al.x + 0.22 + j * 0.1, al.top, al.z + 0.24), M.sc(1.3, 1.3, 1.3)), o: {} });
    for (j = 0; j < rt.items.xiang; j++) list.push({ m: MS.props.xiang, model: M.chain(M.tr(al.x - 0.03 + j * 0.02, al.top + 0.36 * vScale('ding') * 0.72, al.z - 0.08), M.rot('z', (j - 1.5) * 0.12)), o: {} });
    if (RS.dancers && MS.danA) { var dp = RS.dancers; list.push({ m: RS.pose ? MS.danB : MS.danA, model: M.tr(dp[0], dp[1], dp[2]), o: {} }); } // 文舞生（一字一舞姿）
    (RS.yue || []).forEach(function (F) { figList(list, F, MS.yue); });
    ['cheng', 'zan', 'dian', 'li'].forEach(function (k) { var F = n[k]; if (F.trem > 0) { var sv = F.p.slice(); F.p = [sv[0] + Math.sin(A.S.t * 60) * 0.01, sv[1], sv[2]]; figList(list, F, MS[F.kind]); F.p = sv; } else figList(list, F, MS[F.kind]); });
  }

  // ═════════ 六、钩子：tick / list / lights / fx ═════════
  RITE.tick = function (dt) {
    if (!A || RS.idx !== A.S.idx) return;
    RS.t += dt; camTick(dt);
    if (isArr()) { arrTick(dt); if (RS.npc) figTick(RS.npc.baihu, dt); }
    if (isRite()) {
      riteTick(dt);
      var per = 60 / 34 * 2, u = (RS.t % per) / per; RS.pose = Math.floor(RS.t / per) % 2; // 乐：一字一音（每两拍一记钟），舞：一字一舞姿
      (RS.yue || []).forEach(function (F) { figTick(F, dt); F.rxR = u > 0.82 ? -0.65 * (u - 0.82) / 0.18 : u < 0.05 ? -0.65 * (1 - u / 0.05) : 0; });
    }
    for (var i = RS.smoke.length - 1; i >= 0; i--) { var s = RS.smoke[i]; s.t += dt; if (s.t > s.life) RS.smoke.splice(i, 1); }
    if (isRite() && RS.rt && RS.rt.items.xiang > 0 && Math.random() < dt * 3) { var al = RS.altar; RS.smoke.push({ p: [al.x + (Math.random() - 0.5) * 0.05, al.top + 0.45, al.z - 0.08], t: 0, life: 3.5 }); }
    if (RS.fire > 0) RS.fire = Math.max(0, RS.fire - dt);
  };
  RITE.list = function (list) {
    if (!A || !MS || RS.idx !== A.S.idx) return;
    if (isArr() && RS.ar) arrList(list);
    if (isRite() && RS.rt) riteList(list);
  };
  RITE.lights = function (ls, t) { // 烛光
    if (!A || RS.idx !== A.S.idx || !(isArr() || isRite()) || !RS.altar) return;
    var al = RS.altar, ord = isArr() && RS.ar ? RS.ar.order.map(function (v) { return v.k; }) : RS.order || [], fl = 0.88 + 0.12 * Math.sin(t * 9.1) * Math.sin(t * 5.3);
    ord.forEach(function (k, i) { if (k !== 'zt' || ls.length >= 5) return; var x = isArr() ? RS.ar.x0 + i : al.x + (i - 2) * 0.6; ls.push({ p: [x, al.top + 0.6 * vScale('zt') * (isArr() ? 1 : 0.72), al.z + 0.1], c: [0.9 * fl, 0.55 * fl, 0.25 * fl], r: 2.4 }); });
    if (RS.fire > 0 && RS.liao && ls.length < 6) { var f = Math.min(1, RS.fire) * (0.8 + 0.2 * Math.random()); ls.push({ p: RS.liao, c: [1.1 * f, 0.5 * f, 0.15 * f], r: 3.4 }); }
  };
  RITE.fx = function (c, dt, t) {
    if (!A || RS.idx !== A.S.idx || !(isArr() || isRite())) return;
    var ppu = A.ppu(), W = A.W(), Hh = A.H(), k = A.UIK(), S = A.S, al = RS.altar;
    // 烛火光晕
    if (al) { var ord = isArr() && RS.ar ? RS.ar.order.map(function (v) { return v.k; }) : RS.order || []; c.globalCompositeOperation = 'lighter'; ord.forEach(function (q, i) { if (q !== 'zt') return; var x = isArr() ? RS.ar.x0 + i : al.x + (i - 2) * 0.6, sc = vScale('zt') * (isArr() ? 1 : 0.72), s = A.proj([x, al.top + 0.535 * sc, al.z - (isArr() ? 0 : 0.08)]); A.glowDot(s[0], s[1], ppu * 0.28, '#ffcf8a', 0.5 + 0.1 * Math.sin(t * 8 + i)); }); c.globalCompositeOperation = 'source-over'; }
    // 香烟
    RS.smoke.forEach(function (s) { if (s.t < 0) return; var u = s.t / s.life, p = [s.p[0] + Math.sin(s.t * 1.7 + s.p[0] * 9) * 0.06 * u, s.p[1] + s.t * 0.35, s.p[2]], q = A.proj(p); c.fillStyle = 'rgba(235,228,214,' + (0.22 * (1 - u)) + ')'; c.beginPath(); c.arc(q[0], q[1], ppu * (0.03 + 0.09 * u), 0, 6.2832); c.fill(); });
    if (RS.fire > 0 && RS.liao) { var fq = A.proj([RS.liao[0], RS.liao[1] + 0.1, RS.liao[2]]); c.globalCompositeOperation = 'lighter'; A.glowDot(fq[0], fq[1], ppu * 0.6, '#ff8a3c', 0.55 * Math.min(1, RS.fire)); A.glowDot(fq[0], fq[1] - ppu * 0.2, ppu * 0.3, '#ffd28a', 0.6 * Math.min(1, RS.fire)); c.globalCompositeOperation = 'source-over'; }
    if (isArr() && RS.ar && S.mode === 'play') arrFX(c, t, ppu, k);
    if (isRite() && RS.rt && (S.mode === 'play' || S.mode === 'end')) riteFX(c, t, ppu, W, Hh, k);
  };
  function ring(c, x, y, r, a, col) { c.strokeStyle = 'rgba(' + (col || '232,196,106') + ',' + a + ')'; c.beginPath(); c.arc(x, y, r, 0, 6.2832); c.stroke(); }
  function arrFX(c, t, ppu, k) {
    var ar = RS.ar; c.lineWidth = 1.6 * k;
    if (ar.ok && !ar.paired && ar.hgs) ar.hgs.forEach(function (i) { var p = slotPos(i), s = A.proj([p[0], p[1] + 0.3, p[2]]), u = (t * 0.7) % 1; ring(c, s[0], s[1], ppu * (0.25 + 0.25 * u), 0.7 * (1 - u)); var f = A.proj([p[0], 0.52, ar.front]); ring(c, f[0], f[1], ppu * 0.3, 0.35 + 0.2 * Math.sin(t * 3)); });
    if (!ar.ok && !ar.anim) { var a = charSlot(A.C[0]), b = charSlot(A.C[1]); [a, b].forEach(function (i) { if (i < 0) return; var p = slotPos(i), s = A.proj([p[0], p[1] + 0.05, p[2] + 0.38]); c.fillStyle = 'rgba(255,214,140,' + (0.25 + 0.15 * Math.sin(t * 3)) + ')'; c.beginPath(); c.ellipse(s[0], s[1], ppu * 0.3, ppu * 0.1, 0, 0, 6.2832); c.fill(); }); }
  }
  function riteFX(c, t, ppu, W, Hh, k) {
    var rt = RS.rt, al = RS.altar || { x: 3, z: 0, top: 2.12 }, li = RS.npc.li, gold = '232,196,106';
    // 仪程卡：仪名 + 乐章
    if (rt.card && rt.step >= 0 && rt.step < STEPS.length) {
      var cd = rt.card, a = cl(cd.t / 0.6, 0, 1) * (1 - cl((cd.t - 4.2) / 0.8, 0, 1)) * 0.95 + 0.25 * cl((cd.t - 4.2) / 0.8, 0, 1);
      var y0 = Math.max(132 * k, Hh * 0.17), fs = Math.round(Math.min(30 * k, W / 14)); // 让开顶上的对白
      A.spaced(c, cd.st.name, W / 2, y0, fs, Math.round(fs * 0.5), 'rgba(' + gold + ',' + a + ')');
      if (cd.st.mus) A.spaced(c, '乐奏《' + cd.st.mus + '》', W / 2, y0 + fs * 1.3, Math.round(fs * 0.5), Math.round(fs * 0.25), 'rgba(239,232,218,' + 0.8 * a + ')');
      var dots = STEPS.length, dw = 14 * k; for (var i = 0; i < dots; i++) { c.fillStyle = 'rgba(' + gold + ',' + (i < rt.step ? 0.8 : i === rt.step ? 0.95 : 0.22) * Math.max(0.4, a) + ')'; c.beginPath(); c.arc(W / 2 + (i - (dots - 1) / 2) * dw, y0 + fs * 2.1, i === rt.step ? 3.4 * k : 2.4 * k, 0, 6.2832); c.fill(); }
    }
    // 礼生身份标记（开场几秒）
    if (rt.intro && rt.step === 0 && rt.card && rt.card.t < 6 && li.head) { var hq = A.proj(li.head); A.spaced(c, '执事礼生 · 你', hq[0], hq[1] - 18 * k, Math.round(12 * k), Math.round(3 * k), 'rgba(' + gold + ',' + 0.9 * cl(1.2 - rt.card.t / 5, 0, 1) + ')'); }
    if (rt.phase !== 'act') return;
    c.lineWidth = 2 * k;
    var A2 = rt.kind;
    if (A2 === 'incense' && li.kn > 0.8 && rt.n < 4) {
      var dp = A.proj([al.x, al.top + 0.2, al.z]), hk = rt.hold ? cl(rt.hold.t / 0.9, 0, 1) : 0;
      ring(c, dp[0], dp[1], ppu * 0.45, 0.35 + 0.2 * Math.sin(t * 3));
      if (hk > 0) { c.strokeStyle = 'rgba(255,226,160,0.95)'; c.lineWidth = 4 * k; c.beginPath(); c.arc(dp[0], dp[1], ppu * 0.45, -PI / 2, -PI / 2 + hk * 2 * PI); c.stroke(); }
      A.spaced(c, (rt.n === 0 ? '柱香' : '瓣香 · ' + '一二三'.charAt(rt.n - 1)), dp[0], dp[1] + ppu * 0.75, Math.round(13 * k), Math.round(4 * k), 'rgba(239,232,218,0.9)');
    }
    if (A2 === 'kowtow' && rt.beat && rt.k < rt.seq.length) {
      var w = rt.seq[rt.k], bx = W / 2, byy = Hh - Math.max(110, Hh * 0.2), bt = rt.beat.t, rr = 46 * k;
      if (bt >= 0) {
        var shrink = cl(1 - bt / 0.6, 0, 1), on = bt >= 0.45 ? 1 : 0;
        c.fillStyle = 'rgba(14,11,18,0.5)'; c.beginPath(); c.arc(bx, byy, rr * 1.25, 0, 6.2832); c.fill();
        ring(c, bx, byy, rr, 0.5 + 0.4 * on); ring(c, bx, byy, rr * (1 + shrink * 1.2), 0.6 * shrink);
        c.font = '600 ' + Math.round(34 * k) + 'px ' + A.FONT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = 'rgba(246,236,214,' + (0.6 + 0.4 * on) + ')'; c.fillText(w, bx, byy + 1);
      }
      var g = Math.floor(rt.k / 5), inG = rt.k % 5; for (var q = 0; q < 3; q++) { c.fillStyle = 'rgba(' + gold + ',' + (q < g ? 0.85 : q === g ? 0.55 : 0.18) + ')'; c.beginPath(); c.arc(bx + (q - 1) * 18 * k, byy + rr * 1.6, 3.2 * k, 0, 6.2832); c.fill(); }
      A.spaced(c, '三跪九叩 · 第' + '一二三'.charAt(Math.min(2, g)) + '跪', bx, byy + rr * 1.6 + 18 * k, Math.round(11 * k), Math.round(3 * k), 'rgba(239,232,218,0.7)'); void inG;
    }
    if (A2 === 'silk' && rt.pr && !rt.pr.done) {
      var pr = rt.pr, pa = A.proj([pr.from[0], pr.from[1] + 0.6, pr.from[2]]), pb = A.proj([pr.to[0], pr.to[1] + 0.6, pr.to[2]]);
      c.setLineDash([6 * k, 7 * k]); c.strokeStyle = 'rgba(' + gold + ',0.55)'; c.lineWidth = 1.6 * k; c.beginPath(); c.moveTo(pa[0], pa[1]); c.lineTo(pb[0], pb[1]); c.stroke(); c.setLineDash([]);
      ring(c, pb[0], pb[1], ppu * 0.3, 0.5 + 0.3 * Math.sin(t * 3)); if (li.hand) { var hs = A.proj(li.hand); ring(c, hs[0], hs[1], ppu * 0.28, rt.drag ? 0.95 : 0.5 + 0.3 * Math.sin(t * 4), pr.frz > 0 ? '255,140,100' : gold); }
    }
    if (A2 === 'jue' && rt.ready) { var jp = A.proj([al.x + 0.3, al.top + 0.05, al.z + 0.22]); ring(c, jp[0], jp[1], ppu * (0.28 + 0.06 * Math.sin(t * 3.4)), 0.8); }
    if (A2 === 'clear' && rt.ready) { var zp = A.proj([al.x, al.top + 0.04, al.z + 0.2]); ring(c, zp[0], zp[1], ppu * 0.3, 0.8); c.strokeStyle = 'rgba(' + gold + ',0.7)'; c.beginPath(); var ay = zp[1] + ppu * 0.45 + (t * 30 % 18) * k; c.moveTo(zp[0], zp[1] + ppu * 0.4); c.lineTo(zp[0], ay); c.moveTo(zp[0] - 6 * k, ay - 7 * k); c.lineTo(zp[0], ay); c.lineTo(zp[0] + 6 * k, ay - 7 * k); c.stroke(); }
  }

  // 测试与录制用：直接走完一仪 / 读状态
  RITE.state = function () { return { idx: RS.idx, ar: RS.ar ? { order: RS.ar.order.map(function (v) { return v.k; }), ok: RS.ar.ok, paired: RS.ar.paired, swaps: RS.ar.swaps } : null, rt: RS.rt ? { step: RS.rt.step, act: RS.rt.act, kind: RS.rt.kind, phase: RS.rt.phase, k: RS.rt.k, n: RS.rt.n, items: RS.rt.items, done: RS.rt.done, ready: RS.rt.ready, pr: RS.rt.pr && { k: RS.rt.pr.k, done: RS.rt.pr.done } } : null }; };
  RITE.slotScr = function (i) { var p = slotPos(i); return A.proj([p[0], p[1] + 0.26, p[2]]); };
  RITE.target = function (k) { // 测试用：几个可点处的屏幕坐标
    var al = RS.altar || { x: 3, z: 0, top: 2.12 }, rt = RS.rt;
    if (k === 'ding') return A.proj([al.x, al.top + 0.2, al.z]);
    if (k === 'jue') return A.proj([al.x + 0.3, al.top + 0.05, al.z + 0.22]);
    if (k === 'zhuan') return A.proj([al.x, al.top + 0.04, al.z + 0.2]);
    if (k === 'hand') return A.proj(RS.npc.li.hand || [0, 0, 0]);
    if (k === 'silkTo' && rt && rt.pr) return A.proj([rt.pr.to[0], rt.pr.to[1] + 0.6, rt.pr.to[2]]);
    if (k === 'silkFrom' && rt && rt.pr) return A.proj([rt.pr.from[0], rt.pr.from[1] + 0.6, rt.pr.from[2]]);
    return null;
  };
  RITE.autoAct = function () { // 自动完成当前这一个动作（测试 / 宣传片录制）
    var rt = RS.rt; if (!rt || rt.phase !== 'act') return 'no';
    var a = rt.kind, al = RS.altar;
    if (a === 'incense') { if (RS.npc.li.kn < 0.8) return 'wait'; rt.hold = { t: 0.95 }; return 'incense'; }
    if (a === 'kowtow') { if (rt.beat && rt.beat.t >= 0.45) { beatDone(); return 'beat'; } return 'wait'; }
    if (a === 'silk') { if (!rt.pr) return 'wait'; rt.pr.k = 1; return 'silk'; }
    if (a === 'jue') { if (!rt.ready) return 'wait'; rt.ready = 0; offerJue(); return 'jue'; }
    if (a === 'clear') { if (!rt.ready) return 'wait'; rt.ready = 0; clearZhuan(); return 'clear'; }
    return 'wait';
  };
})(typeof window !== 'undefined' ? window : this);
