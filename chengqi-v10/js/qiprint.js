/* 成器 · qiprint.js — 第十三版：通关热敏「成器签」
 * 把玩家这一程成的器排成一张 1-bit 热敏签（58 mm = 384 点 / 80 mm = 576 点，203 dpi），并编成 ESC/POS 光栅指令。
 * 不依赖游戏本体：hw.js 在终章把数据交给它；tools/print/print.html 用它出预览、直连打印机测试。
 *
 *   QIPRINT.render(D, { width: 384 }) → 1-bit 画布（白底黑点，像素只有 0/255）
 *   QIPRINT.escpos(canvas, opt)        → Uint8Array（ESC @ … GS v 0 分带 … 走纸、切纸）
 *   QIPRINT.mock(canvas, opt)          → 「印在纸上」的效果图（预览用，不送打印机）
 *
 * D = { form: {id, name, full, med, meta, card}, img: 抠图（Image/Canvas，带透明底）, name: 落款,
 *       no: 器谱编号, date: '二〇二六年十二月十一日', why: '你一回回转动铜胎，器身绕成了两重。',
 *       stats: {steps, knocks, turns, mins}, trails: [{walk:[[x,y,z],…], fill:[…], polish:[…], crack}] ×8, chapters: ['寻矿',…] }
 */
(function (root) {
  'use strict';
  var SANS = '"PingFang SC","Hiragino Sans GB","Microsoft YaHei","Noto Sans CJK SC","Source Han Sans SC",sans-serif';
  var SERIF = '"Songti SC","STSong","SimSun","Noto Serif CJK SC","Source Han Serif SC","Noto Serif SC",serif';
  var CH = ['寻矿', '制胎', '掐丝', '点蓝', '烧蓝', '磨光', '镀金', '复磨'];

  function cv(w, h) { var c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rnd(seed) { var s = seed >>> 0 || 1; return function () { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
  function hash(str) { var h = 2166136261; for (var i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }

  // ───────── 毛笔字（马善政楷书轮廓；没收进来的字退回宋体） ─────────
  var PCACHE = {};
  function glyphs() { return root.QI_PGLYPHS || root.SY_GLYPHS || null; }
  function hasGlyphs(text) { var G = glyphs(); return !!G && Array.from(text).every(function (q) { return G.g[q] || /\s/.test(q); }); }
  function brush(c, text, cx, cy, size, o) { // 横排居中；o.vertical 竖排；o.gap 字距（字号倍数）
    o = o || {}; var G = glyphs(), chars = Array.from(text), gap = size * (o.gap == null ? 0.02 : o.gap), n = chars.length, tot = n * size + (n - 1) * gap;
    if (!hasGlyphs(text)) { c.save(); c.font = '700 ' + Math.round(size * 0.86) + 'px ' + SERIF; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = '#000';
      if (o.vertical) chars.forEach(function (q, i) { c.fillText(q, cx, cy - tot / 2 + i * (size + gap) + size / 2); }); else c.fillText(text, cx, cy); c.restore(); return tot; }
    c.save(); c.fillStyle = '#000';
    chars.forEach(function (q, i) {
      var g = G.g[q]; if (!g) return; var P = PCACHE[q] || (PCACHE[q] = new Path2D(g.d)), b = g.b, gw = b[2] - b[0], gh = b[3] - b[1], sc = Math.min(1, 940 / Math.max(gw, gh)), k = size / 1000 * sc;
      var ox = o.vertical ? cx - size / 2 : cx - tot / 2 + i * (size + gap), oy = o.vertical ? cy - tot / 2 + i * (size + gap) : cy - size / 2;
      c.save(); c.translate(ox + (size - gw * k) / 2 - b[0] * k, oy + (size - gh * k) / 2 + b[3] * k); c.scale(k, -k); c.fill(P); c.restore();
    });
    c.restore(); return tot;
  }

  // ───────── 文字小工具 ─────────
  function txt(c, s, x, y, font, align, base) { c.font = font; c.textAlign = align || 'center'; c.textBaseline = base || 'middle'; c.fillStyle = '#000'; c.fillText(s, x, y); thicken(c, s, x, y, font, '#000'); }
  function thicken(c, s, x, y, font, col, mw) { // 宋体的横画只有一两个点粗，阈值成黑白会断（「天」会变成「大」）：描一圈同色细边把笔画加厚
    if (!/Serif|Song|SimSun/.test(font)) return; var px = parseFloat((font.match(/(\d+(?:\.\d+)?)px/) || [])[1] || 16);
    c.save(); c.lineWidth = Math.max(0.9, px * 0.05); c.lineJoin = 'round'; c.strokeStyle = col; if (mw) c.strokeText(s, x, y, mw); else c.strokeText(s, x, y); c.restore(); }
  function spaced(c, s, x, y, font, sp) { c.font = font; var ch = Array.from(s), ws = ch.map(function (q) { return c.measureText(q).width; }), tot = ws.reduce(function (a, b) { return a + b; }, 0) + sp * (ch.length - 1), xx = x - tot / 2;
    c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillStyle = '#000'; ch.forEach(function (q, i) { c.fillText(q, xx, y); xx += ws[i] + sp; }); return tot; }
  var NOSTART = '，。、；：！？）」』》〉】,.;:!?)';
  function wrap(c, s, maxW) { // 按字断行；标点不落行首
    var out = [], line = ''; Array.from(s).forEach(function (q) { var t = line + q; if (c.measureText(t).width > maxW && line) { if (NOSTART.indexOf(q) >= 0) { out.push(t); line = ''; return; } out.push(line); line = q; } else line = t; });
    if (line) out.push(line); return out;
  }
  function rule(c, x0, x1, y, lw) { c.fillStyle = '#000'; c.fillRect(Math.round(x0), Math.round(y), Math.round(x1 - x0), lw || 1); }

  // 回纹带：一格一个「回」字，首尾相接（签头签尾的框）
  function meander(c, x0, x1, y, u) {
    var n = Math.floor((x1 - x0) / (u * 4)), w = n * u * 4, x = x0 + (x1 - x0 - w) / 2, lw = Math.max(1, Math.round(u * 0.5));
    c.save(); c.strokeStyle = '#000'; c.lineWidth = lw; c.lineCap = 'square'; c.lineJoin = 'miter'; c.beginPath();
    for (var i = 0; i < n; i++) { var a = x + i * u * 4, o = lw / 2;
      c.moveTo(a + o, y + u * 3 - o); c.lineTo(a + o, y + o); c.lineTo(a + u * 3 - o, y + o); c.lineTo(a + u * 3 - o, y + u * 2 - o); c.lineTo(a + u + o, y + u * 2 - o); c.lineTo(a + u + o, y + u + o); c.lineTo(a + u * 2 - o, y + u + o);
      c.moveTo(a + u * 3 - o, y + u * 3 - o); c.lineTo(a + u * 4 + o, y + u * 3 - o); }
    c.moveTo(x + o, y + u * 3 - o); c.lineTo(x + o, y + u * 3 - o); c.stroke(); c.restore();
    rule(c, x, x + w, y - lw * 2 - 1, lw); rule(c, x, x + w, y + u * 3 + lw + 1, lw);
    return u * 3 + lw * 3 + 2;
  }

  // ───────── 主图：考古线图式的「半剖」——左半是铜胎剖面，右半是掐丝珐琅的外观 ─────────
  // 外观不用照片去网点（掐丝纹样太细，203 dpi 一网就糊成灰），而是按器身剖面「重新掐一遍丝」：
  // 每件器按实物分出口沿、颈、肩、腹、足几道纹带，纹样画在器表的展开坐标里，再按圆柱投影卷回器身（越靠边越扁），
  // 金丝 = 黑线，釉地 = 疏点，镀金口足 = 横排线；白地瓶就真的留白地。
  var BAYER = (function () { var m = [0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21]; return m.map(function (v) { return (v + 0.5) / 64; }); })();
  function bay(x, y) { return BAYER[(y & 7) * 8 + (x & 7)]; }
  // 纹带：[上沿, 下沿（占器高的比例，自上而下）, 纹样, 参数]。gilt 镀金带；ring 弦纹；meander 回纹；leaf 蕉叶；ruyi 如意云头；
  // scroll 缠枝（flower: lotus 莲 / plum 小花 / ball 绣球 / none 只卷草）；petal 莲瓣；dots 釉地上的团花
  var DECO = {
    meiping: { g: 0.22, b: [[0, 0.025, 'gilt'], [0.025, 0.07, 'meander'], [0.07, 0.23, 'ruyi'], [0.23, 0.84, 'scroll', { flower: 'lotus', rows: 2 }], [0.84, 0.965, 'petal', { arch: 1 }], [0.965, 1, 'gilt']] },
    hulu: { g: 0.22, b: [[0, 0.03, 'gilt'], [0.03, 0.2, 'leaf'], [0.2, 0.43, 'scroll', { flower: 'plum' }], [0.43, 0.5, 'meander'], [0.5, 0.965, 'scroll', { flower: 'lotus', rows: 2 }], [0.965, 1, 'gilt']] },
    gu: { g: 0.22, vp: 1, b: [[0, 0.02, 'gilt'], [0.02, 0.33, 'leaf', { tall: 1 }], [0.33, 0.37, 'meander'], [0.37, 0.41, 'gilt'], [0.41, 0.69, 'scroll', { flower: 'plum' }], [0.69, 0.72, 'gilt'], [0.72, 0.95, 'petal'], [0.95, 1, 'gilt']] },
    gufu: { g: 0.24, vp: 1, b: [[0, 0.02, 'gilt'], [0.02, 0.3, 'scroll', { flower: 'plum' }], [0.3, 0.36, 'ring'], [0.36, 0.8, 'scroll', { flower: 'lotus', rows: 2 }], [0.8, 0.84, 'ring'], [0.84, 0.985, 'scroll', { flower: 'none' }], [0.985, 1, 'gilt']] },
    guangkou: { g: 0.22, b: [[0, 0.04, 'gilt'], [0.04, 0.44, 'scroll', { flower: 'lotus' }], [0.44, 0.5, 'meander'], [0.5, 0.86, 'scroll', { flower: 'lotus' }], [0.86, 0.97, 'scroll', { flower: 'none' }], [0.97, 1, 'gilt']] },
    baidi: { g: 0, b: [[0, 0.035, 'meander', { inv: 1 }], [0.035, 0.37, 'scroll', { flower: 'lotus' }], [0.37, 0.43, 'dots', { g: 0.5 }], [0.43, 0.86, 'scroll', { flower: 'lotus', rows: 2 }], [0.86, 0.89, 'ring'], [0.89, 0.975, 'petal', { g: 0.3 }], [0.975, 1, 'gilt']] },
    shiwen: { g: 0.22, vp: 1, b: [[0, 0.02, 'gilt'], [0.02, 0.3, 'leaf', { tall: 1 }], [0.3, 0.34, 'gilt'], [0.34, 0.46, 'ruyi'], [0.46, 0.92, 'scroll', { flower: 'ball', rows: 2 }], [0.92, 1, 'gilt']] }
  };
  function sampleAlpha(img, w, h) {
    var c = cv(w, h), g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, w, h);
    var d = g.getImageData(0, 0, w, h).data, A = new Uint8Array(w * h); for (var i = 0; i < w * h; i++) A[i] = d[i * 4 + 3] >= 128 ? 1 : 0; return { A: A, w: w, h: h };
  }
  function vpHalf(vp, top, bot) { // vp：[[t 自下而上 0..1, r = 半宽/(高×0.5)], …] → 每行半宽（像素），保形三次插值
    if (!vp || vp.length < 2) return null; var n = vp.length, d = [], m = [], i, H = bot - top, out = {};
    for (i = 0; i < n - 1; i++) d.push((vp[i + 1][1] - vp[i][1]) / Math.max(1e-6, vp[i + 1][0] - vp[i][0]));
    m[0] = d[0]; m[n - 1] = d[n - 2]; for (i = 1; i < n - 1; i++) { if (d[i - 1] * d[i] <= 0) { m[i] = 0; continue; } var h0 = vp[i][0] - vp[i - 1][0], h1 = vp[i + 1][0] - vp[i][0], w1 = 2 * h1 + h0, w2 = h1 + 2 * h0; m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]); }
    for (var y = top; y <= bot; y++) { var t = 1 - (y - top) / Math.max(1, H), j = 0; while (j < n - 2 && t > vp[j + 1][0]) j++; var x0 = vp[j][0], x1 = vp[j + 1][0], h = x1 - x0, u = clamp((t - x0) / h, 0, 1), u2 = u * u, u3 = u2 * u;
      var r = (2 * u3 - 3 * u2 + 1) * vp[j][1] + (u3 - 2 * u2 + u) * h * m[j] + (-2 * u3 + 3 * u2) * vp[j + 1][1] + (u3 - u2) * h * m[j + 1]; out[y] = r * H / 2; }
    return out;
  }
  function hero(c, D, x0, y0, maxW, maxH, k) {
    var img = D.img, iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height, F = D.form || {};
    // 先量一遍外形，定比例：器高不超过 maxH，连耳带柄不超过 maxW
    var s0 = sampleAlpha(img, Math.round(iw * 300 / ih), 300), ext = 0, t0 = -1, b0 = -1, y, x;
    for (y = 0; y < 300; y++) { var l = -1, r = -1; for (x = 0; x < s0.w; x++) if (s0.A[y * s0.w + x]) { if (l < 0) l = x; r = x; } if (l >= 0) { ext = Math.max(ext, r - l + 1); if (t0 < 0) t0 = y; b0 = y; } }
    var objH = (b0 - t0 + 1) / 300, scale = Math.min(maxH / objH, maxW / (ext / 300));
    var dh = Math.round(scale), dw = Math.round(iw * dh / ih), S = sampleAlpha(img, dw, dh), A = S.A;
    var top = -1, bot = -1, mids = [], Lx = [], Rx = [];
    for (y = 0; y < dh; y++) { var l2 = -1, r2 = -1; for (x = 0; x < dw; x++) if (A[y * dw + x]) { if (l2 < 0) l2 = x; r2 = x; } Lx[y] = l2; Rx[y] = r2; if (l2 >= 0 && r2 - l2 > 2) { if (top < 0) top = y; bot = y; mids.push((l2 + r2 + 1) / 2); } }
    mids.sort(function (a, b) { return a - b; }); var ax = mids[Math.floor(mids.length / 2)], axi = Math.round(ax);
    // 器身：从中轴往两边走到第一处透明（离开器身的耳、柄不算），两边取平均 → 对称的半宽 hw(y)
    var hw = new Float32Array(dh);
    for (y = top; y <= bot; y++) { var rr = axi, ll = axi; while (rr + 1 < dw && (A[y * dw + rr + 1] || (rr + 2 < dw && A[y * dw + rr + 2]))) rr++; while (ll - 1 >= 0 && (A[y * dw + ll - 1] || (ll - 2 >= 0 && A[y * dw + ll - 2]))) ll--; hw[y] = Math.max(0, ((rr + 1 - ax) + (ax - ll)) / 2); }
    // 有 vp（游戏里铜胎用的剖面）就拿它兜底：照片里比剖面宽出一截的行，是贴着器身的耳、柄，按剖面算
    // 耳、柄贴着器身的器（鼓腹瓶的铺首耳、狮纹瓶的双龙耳）：器身半宽改用 vp（游戏里铜胎用的剖面），按照片的比例缩放
    var vpw = (DECO[F.id] || {}).vp ? vpHalf(F.vp, top, bot) : null;
    if (vpw) { var rat = []; for (y = top; y <= bot; y++) rat.push(hw[y] / Math.max(1, vpw[y])); rat.sort(function (a, b) { return a - b; }); var kmed = rat[Math.floor(rat.length * 0.3)]; for (y = top; y <= bot; y++) hw[y] = vpw[y] * kmed; }
    var sm = new Float32Array(dh); for (y = top; y <= bot; y++) { var s = 0, nn = 0; for (var j = -4; j <= 4; j++) { var yy = y + j; if (yy >= top && yy <= bot) { s += hw[yy]; nn++; } } sm[y] = s / nn; }
    var ox = Math.round(x0 + maxW / 2 - ax), oy = Math.round(y0 + 8 * k - top), AX = ox + ax, H = bot - top;
    var HW = function (yy) { var yl = clamp(yy - oy, top, bot), i0 = Math.floor(yl), f = yl - i0; return sm[i0] * (1 - f) + sm[Math.min(bot, i0 + 1)] * f; };
    var lw = Math.max(2, Math.round(1.6 * k));
    // —— 右半：外观 ——
    var R = cv(dw, dh), g = R.getContext('2d'); g.translate(ox, oy); g.translate(-ox, -oy); // R 用和 c 一样的坐标（再整体平移贴回）
    var rg = R.getContext('2d'), RX0 = ox, RY0 = oy; rg.setTransform(1, 0, 0, 1, -RX0, -RY0);
    var deco = DECO[F.id] || { g: 0.22, b: [[0, 0.03, 'gilt'], [0.03, 0.25, 'leaf'], [0.25, 0.85, 'scroll', { flower: 'lotus', rows: 2 }], [0.85, 0.97, 'petal'], [0.97, 1, 'gilt']] };
    var Y = function (v) { return oy + top + v * H; };
    var region = function (g2, ya, yb) { g2.beginPath(); g2.moveTo(AX, ya); for (var q = ya; q <= yb; q += 1) g2.lineTo(AX + HW(q), q); g2.lineTo(AX + HW(yb), yb); g2.lineTo(AX, yb); g2.closePath(); };
    // ① 釉地：Bayer 疏点；越近轮廓越密（圆柱的暗部）
    var im = rg.getImageData(0, 0, dw, dh), dd = im.data;
    deco.b.forEach(function (b) {
      var gd = (b[3] && b[3].g != null) ? b[3].g : deco.g; if (b[2] === 'gilt' || b[2] === 'ring') gd = 0;
      for (var py = Math.round(Y(b[0])); py < Math.round(Y(b[1])); py++) { var h2 = HW(py); for (var px = Math.ceil(AX); px < AX + h2; px++) { var st = (px - AX) / Math.max(1, h2), dens = gd + (gd > 0 ? 0.18 : 0.1) * Math.pow(st, 6); if (b[2] === 'meander' && b[3] && b[3].inv) dens = 0.62;
        if (bay(px, py) < dens) { var ii = ((py - RY0) * dw + (px - RX0)) * 4; dd[ii + 3] = 255; } } }
    });
    rg.putImageData(im, 0, 0);
    // ② 纹样：每条纹带各自裁在自己的范围里画
    deco.b.forEach(function (b) { var ya = Y(b[0]), yb = Y(b[1]); rg.save(); region(rg, ya, yb); rg.clip(); band(rg, b[2], b[3] || {}, ya, yb, AX, HW, k, deco); rg.restore(); });
    // ③ 纹带分界：双弦线
    rg.save(); rg.strokeStyle = '#000'; rg.lineWidth = Math.max(1, Math.round(k));
    deco.b.forEach(function (b, i) { if (!i) return; var yy = Math.round(Y(b[0])) + 0.5; rg.beginPath(); rg.moveTo(AX, yy - 1.5 * k); rg.lineTo(AX + HW(yy), yy - 1.5 * k); rg.moveTo(AX, yy + 1.5 * k); rg.lineTo(AX + HW(yy), yy + 1.5 * k); rg.stroke(); });
    rg.restore();
    c.drawImage(R, RX0, RY0);
    // 耳、柄：器身以外、右半边的那些像素——描边加疏点
    var ex = c.getImageData(ox, oy, dw, dh), ed = ex.data;
    for (y = top; y <= bot; y++) for (x = Math.ceil(ax + sm[y] + 2); x < dw; x++) { var i3 = y * dw + x; if (!A[i3]) continue; var edge = !A[i3 - 1] || !A[i3 + 1] || !A[i3 - dw] || !A[i3 + dw]; if (edge || bay(x, y) < 0.3) { ed[i3 * 4] = ed[i3 * 4 + 1] = ed[i3 * 4 + 2] = 0; } }
    c.putImageData(ex, ox, oy);
    // ④ 外轮廓 + 口沿椭圆（右半）
    c.save(); c.strokeStyle = '#000'; c.lineJoin = 'round'; c.lineCap = 'round'; c.lineWidth = lw;
    var yT = oy + top, yB = oy + bot, rT = HW(yT), e = Math.max(2, rT * 0.1);
    c.beginPath(); c.moveTo(AX + rT, yT); for (y = yT; y <= yB; y++) c.lineTo(AX + HW(y), y); c.lineTo(AX, yB); c.stroke();
    c.lineWidth = Math.max(1.5, 1.2 * k); c.beginPath(); c.ellipse(AX, yT, rT, e, 0, -Math.PI / 2, 0); c.stroke(); c.beginPath(); c.ellipse(AX, yT, rT, e, 0, 0, Math.PI / 2); c.stroke();
    // —— 左半：剖面——外轮廓（镜像）＋ 实心铜胎壁（沿法线向里收 t）＋ 平底 ——
    var t = Math.max(5, Math.round(5.5 * k)), outer = [], inner = [];
    for (y = yT; y <= yB; y++) outer.push([AX - HW(y), y]);
    for (var q = 0; q < outer.length; q++) { var a = outer[Math.max(0, q - 3)], bq = outer[Math.min(outer.length - 1, q + 3)], tx = bq[0] - a[0], ty = bq[1] - a[1], ln = Math.hypot(tx, ty) || 1, nx = ty / ln, ny = -tx / ln; if (nx < 0) { nx = -nx; ny = -ny; } inner.push([outer[q][0] + nx * t, outer[q][1] + ny * t]); }
    var bt = Math.max(t + 1, Math.round(6.5 * k)), cut = inner.length - 1; while (cut > 0 && inner[cut][1] > yB - bt) cut--;
    c.beginPath(); c.moveTo(outer[0][0], outer[0][1]); outer.forEach(function (p) { c.lineTo(p[0], p[1]); }); c.lineTo(AX, yB); c.lineTo(AX, yB - bt); c.lineTo(Math.min(inner[cut][0], AX), yB - bt);
    for (q = cut; q >= 0; q--) c.lineTo(Math.min(inner[q][0], AX - 1), inner[q][1]); c.closePath(); c.fillStyle = '#000'; c.fill();
    // 剖面内壁一道细线、口沿一笔
    c.lineWidth = 1; c.beginPath(); c.moveTo(outer[0][0], outer[0][1]); c.lineTo(AX, yT); c.stroke();
    // 中轴：点划线，上下各出头
    c.setLineDash([10 * k, 3 * k, 2 * k, 3 * k]); c.beginPath(); c.moveTo(Math.round(AX) + 0.5, yT - e - 10 * k); c.lineTo(Math.round(AX) + 0.5, yB + 8 * k); c.stroke(); c.setLineDash([]);
    c.restore();
    var maxHW = 0; for (y = top; y <= bot; y++) maxHW = Math.max(maxHW, sm[y]);
    return { ax: AX, top: yT, bot: yB, h: H, maxHW: maxHW, left: AX - maxHW };
  }

  // 纹带里的纹样。坐标：器表展开（u：在参考半径 Rb 上的弧长，像素；y：屏幕纵坐标）→ 卷回器身：x = 轴 + hw(y)·sin(u/Rb)
  function band(g, type, o, ya, yb, AX, HW, k, deco) {
    var bh = yb - ya, Rb = 0; for (var yy = ya; yy <= yb; yy++) Rb = Math.max(Rb, HW(yy)); Rb = Math.max(Rb, 4);
    var P = function (u, y) { var th = clamp(u / Rb, -1.7, 1.7); return [AX + HW(y) * Math.sin(th), y]; };
    var umax = Rb * Math.PI / 2 + 4;
    var poly = function (pts, close) { g.beginPath(); pts.forEach(function (p, i) { var q = P(p[0], p[1]); if (i) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); }); if (close) g.closePath(); };
    var shape = function (pts, lwid, fill) { poly(pts, true); g.fillStyle = fill || '#fff'; g.fill(); g.lineWidth = lwid || Math.max(1.2, 1.1 * k); g.strokeStyle = '#000'; g.stroke(); };
    var line = function (pts, lwid) { poly(pts, false); g.lineWidth = lwid || Math.max(1.2, 1.1 * k); g.strokeStyle = '#000'; g.stroke(); };
    var rep = function (w0) { var n = Math.max(4, Math.round(2 * Math.PI * Rb / w0)); return 2 * Math.PI * Rb / n; }; // 一圈整数个
    var each = function (w, fn) { for (var u = 0; u <= umax + w; u += w) fn(u); };
    var circ = function (cu, cy, r, n) { var pts = []; for (var i = 0; i <= (n || 24); i++) { var a = i / (n || 24) * 6.2832; pts.push([cu + Math.cos(a) * r, cy + Math.sin(a) * r]); } return pts; };
    g.lineJoin = 'round'; g.lineCap = 'round';
    if (type === 'gilt') { // 镀金：细横排线
      g.fillStyle = '#000'; for (var y = Math.ceil(ya); y < yb; y += 2) { var r0 = HW(y); g.fillRect(Math.round(AX), y, Math.ceil(r0) + 1, 1); }
      return;
    }
    if (type === 'ring') { g.strokeStyle = '#000'; g.lineWidth = 1; for (var q = 1; q <= 2; q++) { var y2 = Math.round(ya + bh * q / 3) + 0.5; g.beginPath(); g.moveTo(AX, y2); g.lineTo(AX + HW(y2), y2); g.stroke(); } return; }
    if (type === 'meander') { // 回纹：一格一个回字，沿器身绕一圈
      var hh = bh * 0.7, y0 = ya + bh * 0.15, w = rep(hh * 1.25), lw2 = Math.max(1.2, 1.2 * k), inv = o.inv;
      each(w, function (u) { var a = u - w / 2, s = w / 4, m = hh / 3; line([[a, y0 + hh], [a, y0], [a + 3 * s, y0], [a + 3 * s, y0 + 2 * m], [a + s, y0 + 2 * m], [a + s, y0 + m], [a + 2 * s, y0 + m]], lw2); line([[a + 3 * s, y0 + hh], [a + 4 * s, y0 + hh]], lw2); });
      if (inv) { g.globalCompositeOperation = 'destination-out'; g.globalCompositeOperation = 'source-over'; }
      return;
    }
    if (type === 'petal') { // 莲瓣（朝上）；arch：梅瓶足部那种拱门里一束火焰
      var w2 = rep(Math.min(bh * 0.95, 30 * k)), h2 = bh * 0.86;
      each(w2, function (u) {
        var pts = [], pts2 = [], i, s; for (i = 0; i <= 24; i++) { s = -1 + i / 12; var hgt = o.arch ? h2 * Math.pow(1 - Math.pow(Math.abs(s), 2.4), 0.5) : h2 * Math.pow(1 - Math.abs(s), 0.6); pts.push([u + s * w2 * 0.46, yb - 1 - hgt]); pts2.push([u + s * w2 * 0.27, yb - 1 - hgt * 0.62]); }
        pts.push([u + w2 * 0.46, yb]); pts.push([u - w2 * 0.46, yb]); shape(pts); pts2.push([u + w2 * 0.27, yb]); pts2.push([u - w2 * 0.27, yb]); line(pts2);
        if (o.arch) line([[u, yb - 2], [u - w2 * 0.08, yb - h2 * 0.25], [u + w2 * 0.05, yb - h2 * 0.38], [u, yb - h2 * 0.5]]); else shape(circ(u, yb - h2 * 0.28, Math.max(1.6, w2 * 0.07), 12));
      });
      return;
    }
    if (type === 'leaf') { // 蕉叶（朝上）：叶脉斜出
      var w3 = rep(Math.min(o.tall ? 26 * k : 22 * k, bh * 0.6)), h3 = bh * 0.92;
      each(w3, function (u) {
        var pts = [], i, s; for (i = 0; i <= 24; i++) { s = -1 + i / 12; pts.push([u + s * w3 * 0.48, yb - h3 * Math.pow(1 - Math.abs(s), 0.85)]); } pts.push([u + w3 * 0.48, yb]); pts.push([u - w3 * 0.48, yb]); shape(pts);
        line([[u, yb], [u, yb - h3 * 0.9]], Math.max(1.2, 1.2 * k)); var nv = Math.max(3, Math.round(h3 / (7 * k)));
        for (i = 1; i < nv; i++) { var vy = yb - h3 * i / nv * 0.88, half = w3 * 0.46 * Math.pow(1 - i / nv * 0.88, 0.85) * 0.8; line([[u, vy], [u - half, vy + half * 0.55]], 1); line([[u, vy], [u + half, vy + half * 0.55]], 1); }
      });
      return;
    }
    if (type === 'ruyi') { // 如意云头：从上沿垂下的云肩，三瓣云头 + 内圈双线
      var w4 = rep(Math.min(bh * 1.3, 46 * k)), lwr = Math.max(1.4, 1.3 * k);
      var parts = function (u, sc) { var cy = ya + bh * 0.08, W4 = w4 * 0.5, H4 = bh * 0.88; return [
        [[u - W4 * 0.98, ya - 2], [u + W4 * 0.98, ya - 2], [u + W4 * 0.5 * sc, cy + H4 * 0.42 * sc], [u - W4 * 0.5 * sc, cy + H4 * 0.42 * sc]],
        circ(u - W4 * 0.42 * sc, cy + H4 * 0.5 * sc, W4 * 0.36 * sc, 20), circ(u + W4 * 0.42 * sc, cy + H4 * 0.5 * sc, W4 * 0.36 * sc, 20), circ(u, cy + H4 * 0.74 * sc, W4 * 0.32 * sc, 20)]; };
      var all = []; each(w4, function (u) { all.push(parts(u, 1)); });
      g.strokeStyle = '#000'; g.lineWidth = lwr * 2; all.forEach(function (ps) { ps.forEach(function (p) { poly(p, true); g.stroke(); }); });
      g.fillStyle = '#fff'; all.forEach(function (ps) { ps.forEach(function (p) { poly(p, true); g.fill(); }); });
      each(w4, function (u) { var cy = ya + bh * 0.08, W4 = w4 * 0.5, H4 = bh * 0.88, sc = 0.52; // 内圈：同样的三瓣，只描线
        var q = []; for (var i = 0; i <= 40; i++) { var a = Math.PI * (0.05 + 0.9 * i / 40), r = 1 + 0.22 * Math.cos(3 * (a - Math.PI / 2)); q.push([u - Math.cos(a) * W4 * 0.62 * r, cy + H4 * 0.2 + Math.sin(a) * H4 * 0.5 * r]); } line(q, Math.max(1.1, k));
        shape(circ(u, cy + H4 * 0.5, Math.max(1.8, w4 * 0.06), 12), 1, '#000'); });
      return;
    }
    if (type === 'dots') { // 深色釉地上一排团花
      var w5 = rep(bh * 1.1), r5 = bh * 0.34;
      each(w5, function (u) { shape(circ(u, (ya + yb) / 2, r5, 20)); for (var i = 0; i < 4; i++) { var a = i * Math.PI / 2 + Math.PI / 4; shape(circ(u + Math.cos(a) * r5 * 0.45, (ya + yb) / 2 + Math.sin(a) * r5 * 0.45, r5 * 0.28, 10), 1); } });
      return;
    }
    if (type === 'scroll') { // 缠枝：波状主茎 + 花 + 叶 + 卷须；高的纹带分两行，错开半个波
      var rows = o.rows && bh > 90 * k ? o.rows : 1, rh = bh / rows;
      for (var ri = 0; ri < rows; ri++) {
        var yc = ya + rh * (ri + 0.5), A = rh * (o.flower === 'none' ? 0.24 : 0.27), lam = rep(Math.max(A * 4.6, 24 * k)), ph = ri % 2 ? lam / 2 : 0, fr = A * (o.flower === 'plum' ? 0.72 : 0.98);
        var stem = []; for (var u = -lam; u <= umax + lam; u += 2) stem.push([u, yc - A * Math.cos(2 * Math.PI * (u - ph) / lam)]);
        poly(stem, false); g.strokeStyle = '#000'; g.lineWidth = Math.max(3.6, 3.4 * k); g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = Math.max(1.4, 1.2 * k); g.stroke(); // 双线主茎
        for (var kk = -1; kk * lam / 2 <= umax + lam; kk++) {
          var uc = ph + kk * lam / 2, up = (kk % 2 === 0), sgn = up ? 1 : -1, sy = yc - sgn * A; // 波峰（up）或波谷
          // 卷须：从波峰处往空处卷一圈
          var sp = [], rs = A * 0.55; for (var i = 0; i <= 26; i++) { var a = i / 26 * 5.2, r6 = rs * (1 - i / 34); sp.push([uc + lam * 0.16 + Math.sin(a) * r6 * 0.9, sy + sgn * (rs - Math.cos(a) * r6) * 0.8]); }
          line(sp, Math.max(1.2, 1.1 * k));
          // 叶：茎穿过中线处，一片朝外的叶
          var ul = uc + lam / 4, ly = yc, lp = [], s2 = sgn; for (i = 0; i <= 16; i++) { var tt = i / 16, wdt = Math.sin(tt * Math.PI) * A * 0.32; lp.push([ul + tt * A * 0.9 - s2 * wdt * 0.4, ly - s2 * (tt * A * 0.55) + wdt * 0.5]); } for (i = 16; i >= 0; i--) { tt = i / 16; wdt = Math.sin(tt * Math.PI) * A * 0.32; lp.push([ul + tt * A * 0.9 + s2 * wdt * 0.4, ly - s2 * (tt * A * 0.55) - wdt * 0.5]); }
          if (o.flower !== 'none' || kk % 2 === 0) shape(lp, Math.max(1.1, k));
          if (o.flower === 'none') continue;
          // 花：坐在波峰/波谷对面的空当里
          var fc = [uc, yc + sgn * A * 0.18];
          if (o.flower === 'lotus') { // 正面莲：八瓣 + 花心 + 内圈
            for (i = 0; i < 8; i++) { var a2 = i * Math.PI / 4 + Math.PI / 8, pe = []; for (var jj = 0; jj <= 12; jj++) { var s3 = -1 + jj / 6, rad = fr * (0.42 + 0.58 * (1 - Math.abs(s3))), ang = a2 + s3 * 0.36; pe.push([fc[0] + Math.cos(ang) * rad, fc[1] + Math.sin(ang) * rad]); } pe.push([fc[0], fc[1]]); shape(pe); }
            shape(circ(fc[0], fc[1], fr * 0.42, 18), Math.max(1.2, 1.1 * k)); var dots = circ(fc[0], fc[1], fr * 0.24, 6); dots.slice(0, 6).forEach(function (p) { shape(circ(p[0], p[1], Math.max(1, fr * 0.06), 6), 1, '#000'); });
          } else if (o.flower === 'plum') { // 小花：五瓣圆
            for (i = 0; i < 5; i++) { var a3 = i * 1.2566 - 1.57; shape(circ(fc[0] + Math.cos(a3) * fr * 0.5, fc[1] + Math.sin(a3) * fr * 0.5, fr * 0.42, 14), Math.max(1.1, k)); }
            shape(circ(fc[0], fc[1], fr * 0.26, 10), 1, '#000');
          } else if (o.flower === 'ball') { // 绣球：圆里织锦格 + 两条飘带
            line([[fc[0] - fr * 0.8, fc[1]], [fc[0] - fr * 1.4, fc[1] + sgn * fr * 0.5], [fc[0] - fr * 1.1, fc[1] + sgn * fr * 0.9]], Math.max(1.3, 1.2 * k));
            line([[fc[0] + fr * 0.8, fc[1]], [fc[0] + fr * 1.4, fc[1] - sgn * fr * 0.4], [fc[0] + fr * 1.15, fc[1] - sgn * fr * 0.85]], Math.max(1.3, 1.2 * k));
            shape(circ(fc[0], fc[1], fr, 24), Math.max(1.4, 1.3 * k));
            g.save(); poly(circ(fc[0], fc[1], fr, 24), true); g.clip(); for (i = -3; i <= 3; i++) { line([[fc[0] + i * fr * 0.32 - fr, fc[1] - fr], [fc[0] + i * fr * 0.32 + fr, fc[1] + fr]], 1); line([[fc[0] + i * fr * 0.32 + fr, fc[1] - fr], [fc[0] + i * fr * 0.32 - fr, fc[1] + fr]], 1); } g.restore();
            shape(circ(fc[0], fc[1], fr * 0.3, 12), 1);
          }
        }
      }
    }
  }

  // 比例尺：考古线图的黑白相间标尺
  function scaleBar(c, x, y, pxPerCm, k) {
    var steps = [5, 10, 20], L = 10; steps.forEach(function (s) { if (Math.abs(s * pxPerCm - 96 * k) < Math.abs(L * pxPerCm - 96 * k)) L = s; });
    var n = L >= 10 ? 5 : L, seg = L * pxPerCm / n, hgt = Math.max(4, Math.round(4 * k));
    c.save(); c.strokeStyle = '#000'; c.lineWidth = 1; c.fillStyle = '#000';
    for (var i = 0; i < n; i++) { var xx = Math.round(x + i * seg); if (i % 2 === 0) c.fillRect(xx, y, Math.round(seg), hgt); }
    c.strokeRect(Math.round(x) + 0.5, y + 0.5, Math.round(seg * n), hgt);
    txt(c, '0', x, y + hgt + 9 * k, '600 ' + Math.round(13 * k) + 'px ' + SANS); txt(c, L + ' cm', x + seg * n, y + hgt + 9 * k, '600 ' + Math.round(13 * k) + 'px ' + SANS);
    c.restore(); return seg * n;
  }

  // ───────── 行迹：每章走过的格子，等距画成一枚小图（和终章「走过的路印成瓶纹」同一套数据） ─────────
  function iso(p) { return [(p[0] - p[2]) * 0.7071, (p[0] + p[2]) * 0.4082 - (p[1] + 0.5) * 0.8165]; }
  function trailMotif(c, tr, cx, cy, bw, bh, k, seed) {
    if (!tr || !tr.walk || tr.walk.length < 1) return;
    var cells = {}, segs = [], i, W = tr.walk;
    W.forEach(function (p) { cells[p[0] + ',' + p[1] + ',' + p[2]] = p; });
    (tr.fill || []).concat(tr.polish || []).forEach(function (p) { cells[p[0] + ',' + p[1] + ',' + p[2]] = p; });
    if (tr.tree) tr.tree.forEach(function (sg) { segs.push([sg[0], sg[1]]); cells[sg[0].join()] = sg[0]; cells[sg[1].join()] = sg[1]; }); // 补出来的路网
    else for (i = 1; i < W.length; i++) { var a = W[i - 1], b = W[i]; if (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) <= 3 && (a[0] !== b[0] || a[1] !== b[1] || a[2] !== b[2])) segs.push([a, b]); }
    var pts = []; Object.keys(cells).forEach(function (kk) { var p = cells[kk]; [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]].forEach(function (d) { pts.push(iso([p[0] + d[0], p[1], p[2] + d[1]])); }); });
    var mn = [1e9, 1e9], mx = [-1e9, -1e9]; pts.forEach(function (q) { mn[0] = Math.min(mn[0], q[0]); mn[1] = Math.min(mn[1], q[1]); mx[0] = Math.max(mx[0], q[0]); mx[1] = Math.max(mx[1], q[1]); });
    var sc = Math.min(bw / (mx[0] - mn[0]), bh / (mx[1] - mn[1]), 16 * k), mxc = (mn[0] + mx[0]) / 2, myc = (mn[1] + mx[1]) / 2;
    var M = function (p) { var q = iso(p); return [cx + (q[0] - mxc) * sc, cy + (q[1] - myc) * sc]; };
    var quad = function (p) { return [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]].map(function (d) { return M([p[0] + d[0], p[1], p[2] + d[1]]); }); };
    var keys = Object.keys(cells).sort(function (A, B) { var a = cells[A], b = cells[B]; return (a[0] + a[2] - a[1]) - (b[0] + b[2] - b[1]); });
    var fillK = {}, polK = {}; (tr.fill || []).forEach(function (p) { fillK[p[0] + ',' + p[1] + ',' + p[2]] = 1; }); (tr.polish || []).forEach(function (p) { polK[p[0] + ',' + p[1] + ',' + p[2]] = 1; });
    var pat = c.createPattern((function () { var p = cv(2, 2), g = p.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 1, 1); g.fillRect(1, 1, 1, 1); return p; })(), 'repeat');
    c.save(); c.lineJoin = 'round'; c.lineCap = 'round';
    keys.forEach(function (kk) { // 格子：白底细框；点过蓝的格子铺 50% 网点；磨出来的蓝格实心
      var Q = quad(cells[kk]); c.beginPath(); c.moveTo(Q[0][0], Q[0][1]); for (var j = 1; j < 4; j++) c.lineTo(Q[j][0], Q[j][1]); c.closePath();
      c.fillStyle = polK[kk] ? '#000' : fillK[kk] ? pat : '#fff'; c.fill(); c.strokeStyle = '#000'; c.lineWidth = 1; c.stroke();
      if (polK[kk]) { var m = M(cells[kk]); c.fillStyle = '#fff'; c.fillRect(Math.round(m[0]) - 1, Math.round(m[1]) - 1, 2, 2); }
    });
    // 走过的路：一笔粗线，白色描边把它从格子里托出来
    var path = function () { c.beginPath(); segs.forEach(function (s, j) { var a = M(s[0]), b = M(s[1]); if (j === 0 || segs[j - 1][1] !== s[0]) c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); }); };
    c.strokeStyle = '#fff'; c.lineWidth = Math.max(4, 4.5 * k); path(); c.stroke(); c.strokeStyle = '#000'; c.lineWidth = Math.max(2, 2.2 * k); path(); c.stroke();
    // 起点空心圆，终点实心菱
    var s0 = M(W[0]), s1 = M(W[W.length - 1]), r = Math.max(2.5, 3 * k);
    c.fillStyle = '#fff'; c.beginPath(); c.arc(s0[0], s0[1], r + 1, 0, 6.2832); c.fill(); c.strokeStyle = '#000'; c.lineWidth = Math.max(1.5, 1.4 * k); c.beginPath(); c.arc(s0[0], s0[1], r, 0, 6.2832); c.stroke();
    c.fillStyle = '#000'; c.beginPath(); c.moveTo(s1[0], s1[1] - r * 1.5); c.lineTo(s1[0] + r * 1.1, s1[1]); c.lineTo(s1[0], s1[1] + r * 1.5); c.lineTo(s1[0] - r * 1.1, s1[1]); c.closePath(); c.fill();
    // 终章的裂纹（一路走来的崩塌）：几道细折线
    if (tr.crack) { var R = rnd(seed); c.strokeStyle = '#000'; c.lineWidth = 1; for (var q = 0; q < Math.min(4, tr.crack + 1); q++) { var x = cx + (R() - 0.5) * bw, y = cy + (R() - 0.5) * bh * 0.8; c.beginPath(); c.moveTo(x, y); for (var z = 0; z < 4; z++) { x += (R() - 0.3) * 7 * k; y += (R() - 0.5) * 6 * k; c.lineTo(x, y); } c.stroke(); } }
    c.restore();
  }

  // ───────── 白文印：黑底留白字（热敏最拿手的就是实心块） ─────────
  function seal(c, cx, cy, name, k, seed, right) {
    var ch = Array.from(name), cjk = ch.every(function (q) { return /[㐀-鿿豈-﫿]/.test(q); }), w, h, cells = [];
    if (cjk && ch.length === 1) { w = h = 70 * k; cells = [[ch[0], 0, 0, 50 * k]]; }
    else if (cjk && ch.length <= 3) { w = 52 * k; h = (12 + ch.length * 32) * k; ch.forEach(function (q, i) { cells.push([q, 0, (i - (ch.length - 1) / 2) * 32 * k, 30 * k]); }); }
    else if (cjk && ch.length === 4) { w = h = 72 * k; [[1, 0], [1, 1], [0, 0], [0, 1]].forEach(function (g, i) { cells.push([ch[i], (g[0] ? 16 : -16) * k, (g[1] ? 16 : -16) * k, 29 * k]); }); }
    else { c.font = '700 ' + Math.round(22 * k) + 'px ' + SERIF; var tw = Math.min(150 * k, c.measureText(name).width); w = tw + 26 * k; h = 44 * k; cells = [[name, 0, 0, 22 * k, tw]]; }
    if (right) cx -= w / 2; var x = Math.round(cx - w / 2), y = Math.round(cy - h / 2); w = Math.round(w); h = Math.round(h);
    c.save(); c.fillStyle = '#000'; c.fillRect(x, y, w, h);
    c.strokeStyle = '#fff'; c.lineWidth = Math.max(1, Math.round(1.2 * k)); var ins = Math.round(4 * k) + 0.5; c.strokeRect(x + ins, y + ins, w - ins * 2, h - ins * 2);
    c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
    cells.forEach(function (q) { var f = '900 ' + Math.round(q[3]) + 'px ' + SERIF; c.font = f; if (q[4]) { c.fillText(q[0], cx, cy + q[2] + 1, q[4]); thicken(c, q[0], cx, cy + q[2] + 1, f, '#fff', q[4]); } else { c.fillText(q[0], cx + q[1], cy + q[2] + 1); thicken(c, q[0], cx + q[1], cy + q[2] + 1, f, '#fff'); } });
    // 石章的残：边上崩几个口、面上几粒白点（按名字定，同名同印）
    var R = rnd(seed); for (var i = 0; i < 7; i++) { var e = R(), px, py; if (e < 0.25) { px = x + R() * w; py = y; } else if (e < 0.5) { px = x + R() * w; py = y + h - 1; } else if (e < 0.75) { px = x; py = y + R() * h; } else { px = x + w - 1; py = y + R() * h; } c.fillStyle = '#fff'; c.fillRect(Math.round(px - 1), Math.round(py - 1), 2 + Math.round(R() * 2), 2 + Math.round(R() * 2)); }
    for (i = 0; i < 6; i++) { c.fillStyle = '#fff'; c.fillRect(Math.round(x + 6 * k + R() * (w - 12 * k)), Math.round(y + 6 * k + R() * (h - 12 * k)), 1, 1); }
    c.restore(); return { w: w, h: h };
  }

  // ───────── 排版 ─────────
  function render(D, opt) {
    opt = opt || {}; var W = opt.width || 384, k = W / 384, M = Math.round(14 * k), CW = W - M * 2;
    var c = cv(W, 2600 * k), g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    var F = D.form || {}, y = Math.round(10 * k), seed = hash((D.name || '') + '|' + (D.no || '') + '|' + (F.id || ''));
    // 签头：回纹 + 「成器」+ 小字
    y += 4 * k; y += meander(g, M, W - M, y, Math.round(4 * k)) + 16 * k;
    brush(g, '成器', W / 2, y + 26 * k, 52 * k, { gap: 0.12 }); y += 58 * k;
    spaced(g, '七道工序 · 一只器', W / 2, y + 6 * k, '600 ' + Math.round(14 * k) + 'px ' + SANS, 3 * k); y += 30 * k;
    // 主图：半剖线图
    var maxH = Math.round(450 * k), hb = hero(g, D, M + 30 * k, y, CW - 60 * k, maxH, k), yb = hb.bot;
    // 主图下：左「铜胎 · 剖面」右「掐丝珐琅 · 外观」
    var lab = '600 ' + Math.round(13 * k) + 'px ' + SANS, off = Math.max(52 * k, Math.min(hb.maxHW * 0.6, 84 * k));
    txt(g, '铜胎 · 剖面', hb.ax - off, yb + 18 * k, lab); txt(g, '掐丝珐琅 · 外观', hb.ax + off, yb + 18 * k, lab);
    // 左侧：器高尺寸线（实物高度）
    var hcm = parseFloat(((F.meta || '').match(/高\s*([\d.]+)\s*cm/) || [])[1] || 0);
    if (hcm > 0) { var dx = Math.round(Math.min(M + 12 * k, hb.left - 22 * k)) + 0.5; g.save(); g.strokeStyle = '#000'; g.lineWidth = 1; g.beginPath(); g.moveTo(dx, hb.top); g.lineTo(dx, yb); g.moveTo(dx - 5 * k, hb.top + 0.5); g.lineTo(dx + 8 * k, hb.top + 0.5); g.moveTo(dx - 5 * k, yb - 0.5); g.lineTo(dx + 8 * k, yb - 0.5); g.stroke();
      [[hb.top, 1], [yb, -1]].forEach(function (q) { g.beginPath(); g.moveTo(dx, q[0]); g.lineTo(dx - 3 * k, q[0] + q[1] * 8 * k); g.lineTo(dx + 3 * k, q[0] + q[1] * 8 * k); g.closePath(); g.fillStyle = '#000'; g.fill(); });
      var mid = (hb.top + yb) / 2, lbl = '高 ' + hcm + ' cm'; g.font = '700 ' + Math.round(13 * k) + 'px ' + SANS; var tw2 = g.measureText(lbl).width; g.fillStyle = '#fff'; g.fillRect(dx - 9 * k, mid - tw2 / 2 - 4 * k, 18 * k, tw2 + 8 * k);
      g.translate(dx, mid); g.rotate(-Math.PI / 2); txt(g, lbl, 0, 0, '700 ' + Math.round(13 * k) + 'px ' + SANS); g.restore(); }
    y = yb + 34 * k;
    // 器名（毛笔）+ 年代尺寸
    y += 10 * k; var nm = F.full || F.name || '', ns = Math.min(46 * k, (CW - 10 * k) / Math.max(1, Array.from(nm).length * 1.02));
    brush(g, nm, W / 2, y + ns / 2, ns, { gap: 0.02 }); y += ns + 12 * k;
    var meta = (F.meta || '').replace(/\s*·\s*/g, ' · '); txt(g, meta, W / 2, y + 6 * k, '500 ' + Math.round(14 * k) + 'px ' + SANS); y += 26 * k;
    // 这一程的样子：一句话
    if (D.why) { // 毛笔两行：逗号前是「你这一程的样子」，逗号后是「铜胎长成了什么」
      var wt = D.why.replace(/[。．.]$/, ''), ci = wt.indexOf('，'), wl = ci > 0 ? [wt.slice(0, ci), wt.slice(ci + 1)] : [wt];
      var wsz = Math.min(25 * k, (CW - 16 * k) / Math.max.apply(null, wl.map(function (l) { return Array.from(l).length; })));
      wl.forEach(function (l, i) { brush(g, l, W / 2, y + wsz / 2 + 4 * k + i * (wsz + 8 * k), wsz, { gap: 0.04 }); }); y += 8 * k + wl.length * (wsz + 8 * k);
    }
    // 行迹
    y += 14 * k; var tl = spaced(g, '行 迹', W / 2, y, '700 ' + Math.round(15 * k) + 'px ' + SANS, 2 * k); rule(g, M, W / 2 - tl / 2 - 10 * k, y, 1); rule(g, W / 2 + tl / 2 + 10 * k, W - M, y, 1);
    txt(g, '你在八章里走过的路', W / 2, y + 18 * k, '500 ' + Math.round(12 * k) + 'px ' + SANS); y += 32 * k;
    var cols = 4, cw = CW / cols, chh = Math.round(72 * k), names = D.chapters || CH;
    for (var i = 0; i < 8; i++) {
      var col = i % cols, row = Math.floor(i / cols), cx = M + cw * (col + 0.5), cy = y + row * (chh + 34 * k) + chh / 2;
      trailMotif(g, D.trails && D.trails[i], cx, cy, cw - 14 * k, chh - 6 * k, k, seed + i);
      brush(g, names[i] || '', cx, cy + chh / 2 + 15 * k, 21 * k, { gap: 0.05 });
    }
    y += 2 * (chh + 34 * k) + 4 * k;
    // 四个数
    var st = D.stats || {}, vals = [[st.steps | 0, '步', '走了'], [st.knocks | 0, '锤', '敲了'], [st.turns | 0, '回', '转了'], [Math.max(1, st.mins | 0), '分钟', '停了']];
    rule(g, M, W - M, y, 1); y += 10 * k;
    vals.forEach(function (v, j) {
      var cx = M + cw * (j + 0.5); txt(g, v[2], cx, y + 9 * k, '500 ' + Math.round(12 * k) + 'px ' + SANS);
      g.font = '800 ' + Math.round(28 * k) + 'px ' + SANS; var nw = g.measureText(String(v[0])).width; g.font = '700 ' + Math.round(14 * k) + 'px ' + SANS; var uw = g.measureText(v[1]).width, tot = nw + 3 * k + uw;
      txt(g, String(v[0]), cx - tot / 2, y + 48 * k, '800 ' + Math.round(28 * k) + 'px ' + SANS, 'left', 'alphabetic'); txt(g, v[1], cx - tot / 2 + nw + 3 * k, y + 48 * k, '700 ' + Math.round(14 * k) + 'px ' + SANS, 'left', 'alphabetic');
      if (j) g.fillRect(Math.round(M + cw * j), Math.round(y + 4 * k), 1, Math.round(46 * k));
    });
    y += 14 * k;
    y += 46 * k; rule(g, M, W - M, y, 1); y += 18 * k;
    // 落款：左边名字、日期、编号，右边白文印
    var sl = seal(g, W - M - 4 * k, y + 40 * k, D.name || '阿蓝', k, seed, true);
    var lx = M + 4 * k; txt(g, (D.name || '阿蓝') + '　制', lx, y + 14 * k, '700 ' + Math.round(22 * k) + 'px ' + SERIF, 'left');
    txt(g, D.date || '', lx, y + 44 * k, '500 ' + Math.round(14 * k) + 'px ' + SANS, 'left');
    txt(g, '器谱第 ' + (D.no || '----') + ' 号', lx, y + 66 * k, '700 ' + Math.round(14 * k) + 'px ' + SANS, 'left');
    y += Math.max(84 * k, sl.h + 8 * k) + 10 * k;
    // 实物出处（小字）
    if (F.card) { g.font = '500 ' + Math.round(11 * k) + 'px ' + SANS; wrap(g, '实物：' + F.card, CW).forEach(function (l) { txt(g, l, W / 2, y + 6 * k, '500 ' + Math.round(11 * k) + 'px ' + SANS); y += 16 * k; }); }
    txt(g, '一款关于景泰蓝七道工序的游戏 · 每个人成的器各不相同', W / 2, y + 8 * k, '500 ' + Math.round(11 * k) + 'px ' + SANS); y += 18 * k;
    txt(g, '热敏纸怕光、怕热、怕塑料袋——夹进书里，能留得久一些', W / 2, y + 8 * k, '500 ' + Math.round(11 * k) + 'px ' + SANS); y += 24 * k;
    y += meander(g, M, W - M, y + 6 * k, Math.round(4 * k)) + 16 * k;
    y += Math.round(opt.tail == null ? 24 * k : opt.tail); // 切刀到打印头的距离留白
    return binarize(c, W, Math.ceil(y));
  }
  function binarize(src, W, H) { // 收尾：整张阈值成纯黑白（字的抗锯齿边阈在 0.6，细笔画不至于断）
    var c = cv(W, H), g = c.getContext('2d'); g.drawImage(src, 0, 0);
    var im = g.getImageData(0, 0, W, H), d = im.data;
    for (var i = 0; i < W * H; i++) { var l = (d[i * 4] * 0.299 + d[i * 4 + 1] * 0.587 + d[i * 4 + 2] * 0.114), v = l < 153 ? 0 : 255; d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; d[i * 4 + 3] = 255; }
    g.putImageData(im, 0, 0); return c;
  }

  // ───────── ESC/POS ─────────
  function raster(c) { // 每行 W/8 字节，MSB 在左，1 = 出点（黑）
    var W = c.width, H = c.height, bw = Math.ceil(W / 8), d = c.getContext('2d').getImageData(0, 0, W, H).data, out = new Uint8Array(bw * H);
    for (var y = 0; y < H; y++) for (var x = 0; x < W; x++) if (d[(y * W + x) * 4] < 128) out[y * bw + (x >> 3)] |= 0x80 >> (x & 7);
    return { bytes: out, bw: bw, h: H };
  }
  function escpos(c, o) {
    o = o || {}; var R = raster(c), band = o.band || 128, parts = [], push = function (a) { parts.push(a instanceof Uint8Array ? a : new Uint8Array(a)); };
    push([0x1b, 0x40]);                                                    // ESC @ 初始化
    if (o.heat) push([0x1b, 0x37, o.heat[0], o.heat[1], o.heat[2]]);       // ESC 7 加热点数/加热时间/间隔（CSN-A2、EM5820 一类机芯；不认就别开）
    if (o.density != null) push([0x12, 0x23, o.density & 0xff]);           // DC2 # 打印浓度（同上，可选）
    push([0x1b, 0x61, 0x00]);                                              // 左对齐
    for (var y = 0; y < R.h; y += band) {                                  // GS v 0 分带发：小票机缓冲有限，一带 128 行
      var hh = Math.min(band, R.h - y);
      push([0x1d, 0x76, 0x30, 0x00, R.bw & 0xff, R.bw >> 8, hh & 0xff, hh >> 8]); push(R.bytes.subarray(y * R.bw, (y + hh) * R.bw));
    }
    push([0x1b, 0x64, o.feed == null ? 4 : o.feed]);                       // ESC d n 走纸 n 行，把签送出切刀口
    if (o.cut !== false) push([0x1d, 0x56, 0x42, 0x00]);                   // GS V 66 0 半切（没有切刀的机器会忽略）
    var n = parts.reduce(function (s, a) { return s + a.length; }, 0), out = new Uint8Array(n), p = 0; parts.forEach(function (a) { out.set(a, p); p += a.length; });
    return out;
  }

  // ───────── 预览：模拟热敏纸上的样子（纸色、点扩散、头尾锯齿撕口、阴影） ─────────
  function mock(c, o) {
    o = o || {}; var s = o.scale || 2, W = c.width * s, H = c.height * s, pad = Math.round(28 * s), out = cv(W + pad * 2, H + pad * 2), g = out.getContext('2d');
    if (o.bg !== false) { g.fillStyle = o.bg || '#2b2830'; g.fillRect(0, 0, out.width, out.height); }
    var R = rnd(o.seed || 7), tooth = 5 * s, edge = function (yy, dir) { var pts = []; for (var x = 0; x <= W; x += tooth) pts.push([pad + x, yy + dir * (R() * 2.2 * s + ((x / tooth) & 1 ? tooth * 0.5 : 0))]); return pts; };
    var topE = edge(pad, 1), botE = edge(pad + H, -1);
    g.save(); g.beginPath(); topE.forEach(function (p, i) { if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); }); botE.slice().reverse().forEach(function (p) { g.lineTo(p[0], p[1]); }); g.closePath();
    g.shadowColor = 'rgba(0,0,0,0.45)'; g.shadowBlur = 18 * s; g.shadowOffsetY = 6 * s; g.fillStyle = '#f4f1e9'; g.fill(); g.restore();
    g.save(); g.clip ? null : null; g.beginPath(); topE.forEach(function (p, i) { if (i) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); }); botE.slice().reverse().forEach(function (p) { g.lineTo(p[0], p[1]); }); g.closePath(); g.clip();
    var pg = g.createLinearGradient(pad, 0, pad + W, 0); pg.addColorStop(0, 'rgba(0,0,0,0.05)'); pg.addColorStop(0.15, 'rgba(0,0,0,0)'); pg.addColorStop(0.85, 'rgba(0,0,0,0)'); pg.addColorStop(1, 'rgba(0,0,0,0.06)'); g.fillStyle = pg; g.fillRect(pad, pad - 10 * s, W, H + 20 * s);
    // 墨点：放大后略微扩散，颜色是热敏纸常见的偏暖黑
    var ink = cv(W, H), ig = ink.getContext('2d'); ig.imageSmoothingEnabled = false; ig.drawImage(c, 0, 0, W, H);
    var im = ig.getImageData(0, 0, W, H), d = im.data; for (var i = 0; i < W * H; i++) { var on = d[i * 4] < 128; d[i * 4] = 32; d[i * 4 + 1] = 29; d[i * 4 + 2] = 34; d[i * 4 + 3] = on ? 238 : 0; } ig.putImageData(im, 0, 0);
    g.filter = 'blur(' + (0.45 * s) + 'px)'; g.drawImage(ink, pad, pad); g.filter = 'none';
    // 热敏头的细横纹（极淡）
    for (var yy = 0; yy < H; yy += 3 * s) { g.fillStyle = 'rgba(255,255,255,' + (R() * 0.05) + ')'; g.fillRect(pad, pad + yy, W, s); }
    g.restore(); return out;
  }

  root.QIPRINT = { render: render, escpos: escpos, raster: raster, mock: mock, brush: brush, CH: CH, SANS: SANS, SERIF: SERIF };
})(typeof window !== 'undefined' ? window : this);
