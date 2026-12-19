/* 成器 · qiprint.js — 热敏「成器签」：排版、1-bit、ESC/POS。
 * 第十五版：render = renderS（完整器形 · 器格星图 · 姓名与印章；「这一程」回到四栏数字版）；58 mm（384 点）与 80 mm（576 点）两套版式。
 * render13 / renderQ / renderV 为前几轮的版式，留作对照。 */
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
    lu: { g: 0.22, vp: 1, b: [[0, 0.2, 'gilt'], [0.2, 0.32, 'gilt'], [0.32, 0.37, 'meander'], [0.37, 0.47, 'scroll', { flower: 'none' }], [0.47, 0.75, 'scroll', { flower: 'lotus', rows: 2 }], [0.75, 0.8, 'gilt'], [0.8, 1, 'gilt']] }, // 第十七版·五供：炉（自上而下）
    zhutai: { g: 0.22, vp: 1, b: [[0, 0.11, 'gilt'], [0.11, 0.15, 'meander'], [0.15, 0.24, 'gilt'], [0.24, 0.425, 'scroll', { flower: 'lotus' }], [0.425, 0.455, 'meander'], [0.455, 0.55, 'scroll', { flower: 'lotus' }], [0.55, 0.6, 'meander'], [0.6, 0.73, 'scroll', { flower: 'plum' }], [0.73, 0.76, 'gilt'], [0.76, 0.965, 'scroll', { flower: 'lotus' }], [0.965, 1, 'meander']] }, // 烛台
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
  function hero(c, D, x0, y0, maxW, maxH, k, o) { // o.mode: section 半剖 / whole 整器 / half 只画右半（中轴贴 x0）；o.dust 剖面里撒星点
    o = o || {}; var mode = o.mode || 'section', full = mode === 'whole';
    var img = D.img, iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height, F = D.form || {};
    // 先量一遍外形，定比例：器高不超过 maxH，连耳带柄不超过 maxW
    var s0 = sampleAlpha(img, Math.round(iw * 300 / ih), 300), ext = 0, t0 = -1, b0 = -1, y, x;
    for (y = 0; y < 300; y++) { var l = -1, r = -1; for (x = 0; x < s0.w; x++) if (s0.A[y * s0.w + x]) { if (l < 0) l = x; r = x; } if (l >= 0) { ext = Math.max(ext, r - l + 1); if (t0 < 0) t0 = y; b0 = y; } }
    var objH = (b0 - t0 + 1) / 300, scale = Math.min(maxH / objH, maxW / (ext / 300 / (mode === 'half' ? 2 : 1)));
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
    var ox = Math.round(mode === 'half' ? x0 - ax : x0 + maxW / 2 - ax), oy = Math.round(y0 + 8 * k - top), AX = ox + ax, H = bot - top;
    var HW = function (yy) { var yl = clamp(yy - oy, top, bot), i0 = Math.floor(yl), f = yl - i0; return sm[i0] * (1 - f) + sm[Math.min(bot, i0 + 1)] * f; };
    var lw = Math.max(2, Math.round(1.6 * k));
    // —— 右半：外观 ——
    var R = cv(dw, dh), g = R.getContext('2d'); g.translate(ox, oy); g.translate(-ox, -oy); // R 用和 c 一样的坐标（再整体平移贴回）
    var rg = R.getContext('2d'), RX0 = ox, RY0 = oy; rg.setTransform(1, 0, 0, 1, -RX0, -RY0);
    var deco = DECO[F.id] || { g: 0.22, b: [[0, 0.03, 'gilt'], [0.03, 0.25, 'leaf'], [0.25, 0.85, 'scroll', { flower: 'lotus', rows: 2 }], [0.85, 0.97, 'petal'], [0.97, 1, 'gilt']] };
    var Y = function (v) { return oy + top + v * H; };
    var region = function (g2, ya, yb) { g2.beginPath(); g2.moveTo(AX, ya); for (var q = ya; q <= yb; q += 1) g2.lineTo(AX + HW(q), q); g2.lineTo(AX + HW(yb), yb); if (full) { for (q = yb; q >= ya; q -= 1) g2.lineTo(AX - HW(q), q); } else g2.lineTo(AX, yb); g2.closePath(); };
    // ① 釉地：Bayer 疏点；越近轮廓越密（圆柱的暗部）
    var im = rg.getImageData(0, 0, dw, dh), dd = im.data;
    deco.b.forEach(function (b) {
      var gd = (b[3] && b[3].g != null) ? b[3].g : deco.g; if (b[2] === 'gilt' || b[2] === 'ring') gd = 0;
      for (var py = Math.round(Y(b[0])); py < Math.round(Y(b[1])); py++) { var h2 = HW(py); for (var px = Math.ceil(full ? AX - h2 : AX); px < AX + h2; px++) { var st = Math.abs(px - AX) / Math.max(1, h2), dens = gd + (gd > 0 ? 0.18 : 0.1) * Math.pow(st, 6); if (b[2] === 'meander' && b[3] && b[3].inv) dens = 0.62;
        if (bay(px, py) < dens) { var ii = ((py - RY0) * dw + (px - RX0)) * 4; dd[ii + 3] = 255; } } }
    });
    rg.putImageData(im, 0, 0);
    // ② 纹样：每条纹带各自裁在自己的范围里画
    deco.b.forEach(function (b) { var ya = Y(b[0]), yb = Y(b[1]); rg.save(); region(rg, ya, yb); rg.clip(); band(rg, b[2], b[3] || {}, ya, yb, AX, HW, k, deco, full); rg.restore(); });
    // ③ 纹带分界：双弦线
    rg.save(); rg.strokeStyle = '#000'; rg.lineWidth = Math.max(1, Math.round(k));
    deco.b.forEach(function (b, i) { if (!i) return; var yy = Math.round(Y(b[0])) + 0.5; var xl = full ? AX - HW(yy) : AX; rg.beginPath(); rg.moveTo(xl, yy - 1.5 * k); rg.lineTo(AX + HW(yy), yy - 1.5 * k); rg.moveTo(xl, yy + 1.5 * k); rg.lineTo(AX + HW(yy), yy + 1.5 * k); rg.stroke(); });
    rg.restore();
    c.drawImage(R, RX0, RY0);
    // 耳、柄：器身以外、右半边的那些像素——描边加疏点
    var ex = c.getImageData(ox, oy, dw, dh), ed = ex.data;
    for (y = top; y <= bot; y++) for (x = 1; x < dw - 1; x++) { if (x < ax + sm[y] + 2 && !(full && x < ax - sm[y] - 2)) continue; var i3 = y * dw + x; if (!A[i3]) continue; var edge = !A[i3 - 1] || !A[i3 + 1] || !A[i3 - dw] || !A[i3 + dw]; if (edge || bay(x, y) < 0.3) { ed[i3 * 4] = ed[i3 * 4 + 1] = ed[i3 * 4 + 2] = 0; } }
    c.putImageData(ex, ox, oy);
    // ④ 外轮廓 + 口沿椭圆（右半）
    c.save(); c.strokeStyle = '#000'; c.lineJoin = 'round'; c.lineCap = 'round'; c.lineWidth = lw;
    var yT = oy + top, yB = oy + bot, rT = HW(yT), e = Math.max(2, rT * 0.1);
    c.beginPath(); c.moveTo(AX + rT, yT); for (y = yT; y <= yB; y++) c.lineTo(AX + HW(y), y); if (full) { for (y = yB; y >= yT; y--) c.lineTo(AX - HW(y), y); c.closePath(); } else c.lineTo(AX, yB); c.stroke();
    c.lineWidth = Math.max(1.5, 1.2 * k); if (full) { c.beginPath(); c.ellipse(AX, yT, rT, e, 0, 0, Math.PI * 2); c.stroke(); } else { c.beginPath(); c.ellipse(AX, yT, rT, e, 0, -Math.PI / 2, 0); c.stroke(); c.beginPath(); c.ellipse(AX, yT, rT, e, 0, 0, Math.PI / 2); c.stroke(); }
    var maxHW0 = 0; for (y = top; y <= bot; y++) maxHW0 = Math.max(maxHW0, sm[y]);
    if (mode !== 'section') { c.restore(); return { ax: AX, top: yT, bot: yB, h: H, maxHW: maxHW0, left: AX - maxHW0 }; }
    // —— 左半：剖面——外轮廓（镜像）＋ 实心铜胎壁（沿法线向里收 t）＋ 平底 ——
    var t = Math.max(5, Math.round(5.5 * k)), outer = [], inner = [];
    for (y = yT; y <= yB; y++) outer.push([AX - HW(y), y]);
    for (var q = 0; q < outer.length; q++) { var a = outer[Math.max(0, q - 3)], bq = outer[Math.min(outer.length - 1, q + 3)], tx = bq[0] - a[0], ty = bq[1] - a[1], ln = Math.hypot(tx, ty) || 1, nx = ty / ln, ny = -tx / ln; if (nx < 0) { nx = -nx; ny = -ny; } inner.push([outer[q][0] + nx * t, outer[q][1] + ny * t]); }
    var bt = Math.max(t + 1, Math.round(6.5 * k)), cut = inner.length - 1; while (cut > 0 && inner[cut][1] > yB - bt) cut--;
    c.beginPath(); c.moveTo(outer[0][0], outer[0][1]); outer.forEach(function (p) { c.lineTo(p[0], p[1]); }); c.lineTo(AX, yB); c.lineTo(AX, yB - bt); c.lineTo(Math.min(inner[cut][0], AX), yB - bt);
    for (q = cut; q >= 0; q--) c.lineTo(Math.min(inner[q][0], AX - 1), inner[q][1]); c.closePath(); c.fillStyle = '#000'; c.fill();
    if (o.dust) { // 剖面里的星星点点：铜胎里装着这一程（按玩家定的种子撒，同一个人同一把星）
      var Rr = rnd(o.seed || 1), area = 0; for (y = yT; y <= yB; y++) area += Math.max(0, HW(y) - t - 3);
      var n = Math.round(area * 0.016);
      for (var si = 0; si < n; si++) {
        var yy2 = yT + 6 + Rr() * (yB - bt - yT - 10), hwv = HW(yy2) - t - 4; if (hwv < 3) continue;
        var dens = 0.45 + 0.9 * (yy2 - yT) / H; if (Rr() > dens) continue;
        var xx2 = AX - 3 - Rr() * hwv, kind = Rr(); c.fillStyle = '#000';
        if (kind < 0.72) c.fillRect(Math.round(xx2), Math.round(yy2), 1, 1);
        else if (kind < 0.92) c.fillRect(Math.round(xx2), Math.round(yy2), 2, 2);
        else if (kind < 0.985) { var r3 = Math.round(2 + Rr() * 1.5 * k); c.fillRect(Math.round(xx2) - r3, Math.round(yy2), r3 * 2 + 1, 1); c.fillRect(Math.round(xx2), Math.round(yy2) - r3, 1, r3 * 2 + 1); }
        else { var r4 = Math.round(4 * k + Rr() * 3 * k); c.beginPath(); c.moveTo(xx2, yy2 - r4); c.quadraticCurveTo(xx2, yy2, xx2 + r4 * 0.6, yy2); c.quadraticCurveTo(xx2, yy2, xx2, yy2 + r4); c.quadraticCurveTo(xx2, yy2, xx2 - r4 * 0.6, yy2); c.quadraticCurveTo(xx2, yy2, xx2, yy2 - r4); c.fill(); }
      }
    }
    // 剖面内壁一道细线、口沿一笔
    c.lineWidth = 1; c.beginPath(); c.moveTo(outer[0][0], outer[0][1]); c.lineTo(AX, yT); c.stroke();
    // 中轴：点划线，上下各出头
    c.setLineDash([10 * k, 3 * k, 2 * k, 3 * k]); c.beginPath(); c.moveTo(Math.round(AX) + 0.5, yT - e - 10 * k); c.lineTo(Math.round(AX) + 0.5, yB + 8 * k); c.stroke(); c.setLineDash([]);
    c.restore();
    var maxHW = 0; for (y = top; y <= bot; y++) maxHW = Math.max(maxHW, sm[y]);
    return { ax: AX, top: yT, bot: yB, h: H, maxHW: maxHW, left: AX - maxHW };
  }

  // 纹带里的纹样。坐标：器表展开（u：在参考半径 Rb 上的弧长，像素；y：屏幕纵坐标）→ 卷回器身：x = 轴 + hw(y)·sin(u/Rb)
  function band(g, type, o, ya, yb, AX, HW, k, deco, full) {
    var bh = yb - ya, Rb = 0; for (var yy = ya; yy <= yb; yy++) Rb = Math.max(Rb, HW(yy)); Rb = Math.max(Rb, 4);
    var P = function (u, y) { var th = clamp(u / Rb, -1.7, 1.7); return [AX + HW(y) * Math.sin(th), y]; };
    var umax = Rb * Math.PI / 2 + 4;
    var poly = function (pts, close) { g.beginPath(); pts.forEach(function (p, i) { var q = P(p[0], p[1]); if (i) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); }); if (close) g.closePath(); };
    var shape = function (pts, lwid, fill) { poly(pts, true); g.fillStyle = fill || '#fff'; g.fill(); g.lineWidth = lwid || Math.max(1.2, 1.1 * k); g.strokeStyle = '#000'; g.stroke(); };
    var line = function (pts, lwid) { poly(pts, false); g.lineWidth = lwid || Math.max(1.2, 1.1 * k); g.strokeStyle = '#000'; g.stroke(); };
    var rep = function (w0) { var n = Math.max(4, Math.round(2 * Math.PI * Rb / w0)); return 2 * Math.PI * Rb / n; }; // 一圈整数个
    var each = function (w, fn) { for (var u = full ? -Math.ceil((umax + w) / w) * w : 0; u <= umax + w; u += w) fn(u); };
    var circ = function (cu, cy, r, n) { var pts = []; for (var i = 0; i <= (n || 24); i++) { var a = i / (n || 24) * 6.2832; pts.push([cu + Math.cos(a) * r, cy + Math.sin(a) * r]); } return pts; };
    g.lineJoin = 'round'; g.lineCap = 'round';
    if (type === 'gilt') { // 镀金：细横排线
      g.fillStyle = '#000'; for (var y = Math.ceil(ya); y < yb; y += 2) { var r0 = HW(y); g.fillRect(Math.round(full ? AX - r0 : AX), y, Math.ceil(full ? 2 * r0 : r0) + 1, 1); }
      return;
    }
    if (type === 'ring') { g.strokeStyle = '#000'; g.lineWidth = 1; for (var q = 1; q <= 2; q++) { var y2 = Math.round(ya + bh * q / 3) + 0.5; g.beginPath(); g.moveTo(full ? AX - HW(y2) : AX, y2); g.lineTo(AX + HW(y2), y2); g.stroke(); } return; }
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
        var stem = []; for (var u = full ? -umax - lam : -lam; u <= umax + lam; u += 2) stem.push([u, yc - A * Math.cos(2 * Math.PI * (u - ph) / lam)]);
        poly(stem, false); g.strokeStyle = '#000'; g.lineWidth = Math.max(3.6, 3.4 * k); g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = Math.max(1.4, 1.2 * k); g.stroke(); // 双线主茎
        for (var kk = full ? -Math.ceil((umax + lam) / (lam / 2)) : -1; kk * lam / 2 <= umax + lam; kk++) {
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
    else { // 外文名：按空格拆成两行，印面接近方形
      var parts = name.split(/\s+/).filter(Boolean); if (parts.length > 2) parts = [parts.slice(0, Math.ceil(parts.length / 2)).join(' '), parts.slice(Math.ceil(parts.length / 2)).join(' ')]; if (parts.length === 1 && parts[0].length > 6) parts = [parts[0].slice(0, Math.ceil(parts[0].length / 2)), parts[0].slice(Math.ceil(parts[0].length / 2))];
      var fs = 22 * k; c.font = '900 ' + Math.round(fs) + 'px ' + SERIF; var mw = Math.max.apply(null, parts.map(function (q) { return c.measureText(q).width; })); fs = Math.min(fs, fs * 56 * k / mw); var tw = Math.min(56 * k, mw * fs / (22 * k));
      w = Math.max(tw + 22 * k, parts.length > 1 ? 66 * k : 0); h = parts.length > 1 ? 72 * k : 44 * k; parts.forEach(function (q, i) { cells.push([q, 0, (i - (parts.length - 1) / 2) * fs * 1.15, fs, tw]); }); }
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
  // ═════════ 第十四轮样签：A 半剖 + 星点 / B 整器 / C 半器放大 + 侧栏 ═════════
  // 字号只留四档：毛笔大字（成器、器名）、毛笔中字（那一句、章名）、正文 15、小字 12（出处之类再小一档 11）
  function TS(k) { return { title: 40 * k, name: 38 * k, why: 23 * k, chap: 18 * k, num: 24 * k, M: '700 ' + Math.round(15 * k) + 'px ' + SANS, S: '600 ' + Math.round(12 * k) + 'px ' + SANS, XS: '500 ' + Math.round(11 * k) + 'px ' + SANS, NAME: '700 ' + Math.round(20 * k) + 'px ' + SERIF }; }

  // —— 星图：每章走过的格子是一颗颗星，走过的路连成星官；点过蓝的是实心星，磨出来的是四芒亮星；起点双圈、终点大星 ——
  function constellation(c, tr, cx, cy, bw, bh, k, seed, o) {
    o = o || {}; if (!tr || !tr.walk || !tr.walk.length) return null;
    var cells = {}, segs = [], W = tr.walk, i;
    W.forEach(function (p) { cells[p[0] + ',' + p[1] + ',' + p[2]] = p; });
    var fillK = {}, polK = {}; (tr.fill || []).forEach(function (p) { var kk = p[0] + ',' + p[1] + ',' + p[2]; fillK[kk] = 1; cells[kk] = p; }); (tr.polish || []).forEach(function (p) { var kk = p[0] + ',' + p[1] + ',' + p[2]; polK[kk] = 1; cells[kk] = p; });
    if (tr.tree) tr.tree.forEach(function (sg) { segs.push([sg[0], sg[1]]); cells[sg[0].join()] = sg[0]; cells[sg[1].join()] = sg[1]; });
    else for (i = 1; i < W.length; i++) { var a = W[i - 1], b = W[i]; if (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) <= 3 && (a[0] !== b[0] || a[1] !== b[1] || a[2] !== b[2])) segs.push([a, b]); }
    // 星官太密不好看：同一条直线上的中间格子只画小点，拐角、端点画星
    var deg = {}; segs.forEach(function (s) { [s[0], s[1]].forEach(function (p) { var kk = p.join(); deg[kk] = (deg[kk] || 0) + 1; }); });
    var pts = Object.keys(cells).map(function (kk) { return iso(cells[kk]); });
    var mn = [1e9, 1e9], mx = [-1e9, -1e9]; pts.forEach(function (q) { mn[0] = Math.min(mn[0], q[0]); mn[1] = Math.min(mn[1], q[1]); mx[0] = Math.max(mx[0], q[0]); mx[1] = Math.max(mx[1], q[1]); });
    var sc = Math.min(bw / Math.max(0.5, mx[0] - mn[0]), bh / Math.max(0.5, mx[1] - mn[1]), 14 * k), mxc = (mn[0] + mx[0]) / 2, myc = (mn[1] + mx[1]) / 2;
    if (o.rot) { var ca = Math.cos(o.rot), sa = Math.sin(o.rot); }
    var M = function (p) { var q = iso(p), x = (q[0] - mxc) * sc, y = (q[1] - myc) * sc; if (o.rot) { var x2 = x * ca - y * sa; y = x * sa + y * ca; x = x2; } return [cx + x, cy + y]; };
    c.save(); c.strokeStyle = '#000'; c.lineWidth = 1; c.lineCap = 'round';
    c.beginPath(); segs.forEach(function (s) { var a = M(s[0]), b = M(s[1]); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); }); c.stroke();
    var R = rnd(seed);
    Object.keys(cells).forEach(function (kk) {
      var p = M(cells[kk]), x = p[0], y = p[1], d = deg[kk] || 0;
      if (polK[kk]) { var r = 4.2 * k; c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, r * 0.8, 0, 6.2832); c.fill(); c.fillStyle = '#000'; c.beginPath(); c.moveTo(x, y - r); c.quadraticCurveTo(x, y, x + r, y); c.quadraticCurveTo(x, y, x, y + r); c.quadraticCurveTo(x, y, x - r, y); c.quadraticCurveTo(x, y, x, y - r); c.fill(); return; }
      if (fillK[kk]) { c.fillStyle = '#000'; c.beginPath(); c.arc(x, y, 2.2 * k, 0, 6.2832); c.fill(); return; }
      if (d === 2 && R() < 0.55) { c.fillStyle = '#000'; c.fillRect(Math.round(x) - 1, Math.round(y) - 1, 2, 2); return; }
      c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, 2.4 * k, 0, 6.2832); c.fill(); c.beginPath(); c.arc(x, y, 2.1 * k, 0, 6.2832); c.lineWidth = 1; c.stroke();
    });
    var s0 = M(W[0]), s1 = M(W[W.length - 1]);
    c.fillStyle = '#fff'; c.beginPath(); c.arc(s0[0], s0[1], 4.4 * k, 0, 6.2832); c.fill(); c.lineWidth = 1; c.beginPath(); c.arc(s0[0], s0[1], 4 * k, 0, 6.2832); c.stroke(); c.fillStyle = '#000'; c.beginPath(); c.arc(s0[0], s0[1], 1.6 * k, 0, 6.2832); c.fill();
    c.fillStyle = '#000'; c.beginPath(); c.arc(s1[0], s1[1], 3.4 * k, 0, 6.2832); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(s1[0], s1[1], 1.2 * k, 0, 6.2832); c.fill();
    c.restore(); return { start: s0, end: s1 };
  }
  function faintStars(c, inside, x0, y0, w, h, n, seed, k) { var R = rnd(seed); c.fillStyle = '#000'; for (var i = 0; i < n; i++) { var x = x0 + R() * w, y = y0 + R() * h; if (!inside(x, y)) continue; var e = R(); if (e < 0.8) c.fillRect(Math.round(x), Math.round(y), 1, 1); else if (e < 0.96) c.fillRect(Math.round(x), Math.round(y), 2, 2); else { c.fillRect(Math.round(x) - 2, Math.round(y), 5, 1); c.fillRect(Math.round(x), Math.round(y) - 2, 1, 5); } } }
  // 圆形星图：八章是八个宿区，章名写在外圈，中间「行迹」，一道点线黄道穿过各宿
  function starChart(c, cx, cy, R, D, k, seed) {
    var T = TS(k), r0 = R * 0.27, r1 = R * 0.8, names = D.chapters || CH;
    c.save(); c.strokeStyle = '#000';
    c.lineWidth = Math.max(2, 2 * k); c.beginPath(); c.arc(cx, cy, R, 0, 6.2832); c.stroke();
    c.lineWidth = 1; c.beginPath(); c.arc(cx, cy, R - 4 * k, 0, 6.2832); c.stroke();
    c.beginPath(); c.arc(cx, cy, r1, 0, 6.2832); c.stroke(); c.beginPath(); c.arc(cx, cy, r0, 0, 6.2832); c.stroke();
    // 外圈刻度：每宿之间一道长刻，宿内细刻
    for (var t = 0; t < 96; t++) { var a = -Math.PI / 2 + t / 96 * 6.2832 - Math.PI / 8, L = t % 12 === 0 ? 0 : t % 3 === 0 ? 5 * k : 3 * k; if (!L) continue; c.beginPath(); c.moveTo(cx + Math.cos(a) * (R - 4 * k), cy + Math.sin(a) * (R - 4 * k)); c.lineTo(cx + Math.cos(a) * (R - 4 * k - L), cy + Math.sin(a) * (R - 4 * k - L)); c.stroke(); }
    c.setLineDash([2, 3]);
    for (var i = 0; i < 8; i++) { var b = -Math.PI / 2 + (i + 0.5) * Math.PI / 4; c.beginPath(); c.moveTo(cx + Math.cos(b) * r0, cy + Math.sin(b) * r0); c.lineTo(cx + Math.cos(b) * R, cy + Math.sin(b) * R); c.stroke(); }
    c.beginPath(); c.arc(cx, cy, (r0 + r1) / 2, 0, 6.2832); c.stroke(); // 黄道
    c.setLineDash([]); c.restore();
    faintStars(c, function (x, y) { var d = Math.hypot(x - cx, y - cy); return d > r0 + 3 && d < r1 - 3; }, cx - r1, cy - r1, r1 * 2, r1 * 2, Math.round(260 * k * k), seed + 99, k);
    var rc = (r0 + r1) / 2, box = Math.min((r1 - r0) * 0.86, 2 * rc * Math.sin(Math.PI / 8) * 0.92);
    for (i = 0; i < 8; i++) {
      var am = -Math.PI / 2 + i * Math.PI / 4, px = cx + Math.cos(am) * rc, py = cy + Math.sin(am) * rc;
      c.save(); c.fillStyle = '#fff'; c.beginPath(); c.arc(px, py, box * 0.5, 0, 6.2832); c.restore();
      constellation(c, D.trails && D.trails[i], px, py, box * 0.92, box * 0.8, k, seed + i);
      var lr = (r1 + R - 4 * k) / 2; brush(c, names[i] || '', cx + Math.cos(am) * lr, cy + Math.sin(am) * lr, T.chap * 0.86, { gap: 0.02 });
    }
    // 中间：行迹
    brush(c, '行迹', cx, cy, r0 * 0.62, { gap: 0.04 });
    return R * 2;
  }
  // 竖排星图（C 版侧栏）：八宿左右交错往下走，前一宿的终点用点线连到后一宿的起点——一程走下来
  function starColumn(c, x0, y0, w, h, D, k, seed) {
    var T = TS(k), names = D.chapters || CH, rh = h / 8, prev = null;
    faintStars(c, function () { return true; }, x0, y0, w, h, Math.round(180 * k * k), seed + 77, k);
    for (var i = 0; i < 8; i++) {
      var left = i % 2 === 0, cyy = y0 + rh * (i + 0.5), bw = w * 0.6, cxx = left ? x0 + bw / 2 + 2 * k : x0 + w - bw / 2 - 2 * k;
      var r = constellation(c, D.trails && D.trails[i], cxx, cyy, bw * 0.9, rh * 0.72, k, seed + i);
      brush(c, names[i] || '', left ? x0 + w - (w - bw) / 2 + 2 * k : x0 + (w - bw) / 2 - 2 * k, cyy, T.chap, { vertical: true, gap: 0.02 });
      if (r && prev) { c.save(); c.setLineDash([1, 3]); c.strokeStyle = '#000'; c.lineWidth = 1; c.beginPath(); c.moveTo(prev[0], prev[1]); c.bezierCurveTo(prev[0], (prev[1] + r.start[1]) / 2, r.start[0], (prev[1] + r.start[1]) / 2, r.start[0], r.start[1]); c.stroke(); c.restore(); }
      if (r) prev = r.end;
    }
  }

  // —— 2.5D：四根等距方柱立在一块台子上，高低按这一程的数（和游戏里的方块是一个画法） ——
  function isoBox(c, x, y, s, h, o) { // (x, y) = 底面前角；s 边长（像素）；h 高
    o = o || {}; var cx = s * 0.866, cy = s * 0.5;
    var top = [[x, y - h], [x + cx, y - h - cy], [x, y - h - 2 * cy], [x - cx, y - h - cy]];
    var L = [[x - cx, y - cy], [x, y], [x, y - h], [x - cx, y - h - cy]], Rt = [[x, y], [x + cx, y - cy], [x + cx, y - h - cy], [x, y - h]];
    var poly = function (P) { c.beginPath(); P.forEach(function (p, i) { if (i) c.lineTo(p[0], p[1]); else c.moveTo(p[0], p[1]); }); c.closePath(); };
    c.save(); c.fillStyle = '#fff'; poly([[x - cx, y - cy], [x, y], [x + cx, y - cy], [x + cx, y - h - cy], [x, y - h - 2 * cy], [x - cx, y - h - cy]]); c.fill();
    poly(L); c.clip(); c.fillStyle = '#000'; var bx = Math.floor(x - cx), by = Math.floor(y - h - cy * 2);
    for (var yy = by; yy < y + 1; yy++) for (var xx = bx; xx < x + 1; xx++) if (bay(xx, yy) < (o.dl || 0.26)) c.fillRect(xx, yy, 1, 1);
    c.restore(); c.save(); poly(Rt); c.clip(); c.fillStyle = '#000'; for (yy = by; yy < y + 1; yy += 2) c.fillRect(Math.floor(x), yy, Math.ceil(cx) + 1, 1); c.restore();
    c.save(); c.strokeStyle = '#000'; c.lineWidth = Math.max(1.2, o.lw || 1.3); c.lineJoin = 'round'; poly(top); c.stroke(); poly(L); c.stroke(); poly(Rt); c.stroke(); c.restore();
    return top;
  }
  function stats25d(c, x0, y, w, D, k) { // 四块等距地砖，各立一根方柱；柱高按这一程的数（参照：320 步 / 100 锤 / 80 回 / 45 分钟）
    var T = TS(k), st = D.stats || {}, vals = [[st.steps | 0, '步', '走了', 320], [st.knocks | 0, '锤', '敲了', 100], [st.turns | 0, '回', '转了', 80], [Math.max(1, st.mins | 0), '分钟', '停了', 45]];
    var gap = w / 4, s = Math.min(26 * k, gap * 0.36), base = y + 136 * k, maxH = 48 * k;
    vals.forEach(function (v, j) {
      var bx = x0 + gap * (j + 0.5), h = 8 * k + maxH * clamp(v[0] / v[3], 0.06, 1);
      isoBox(c, bx, base, s * 1.55, 5 * k, { lw: 1.1 * k, dl: 0.14 });                  // 地砖
      var tp = isoBox(c, bx, base - 5 * k - s * 0.28, s, h, { lw: 1.3 * k });             // 方柱
      var ty = tp[2][1] - 8 * k;
      c.font = '800 ' + Math.round(T.num) + 'px ' + SANS; var nw = c.measureText(String(v[0])).width; c.font = T.S; var uw = c.measureText(v[1]).width, tot = nw + 2 * k + uw;
      txt(c, String(v[0]), bx - tot / 2, ty, '800 ' + Math.round(T.num) + 'px ' + SANS, 'left', 'alphabetic'); txt(c, v[1], bx - tot / 2 + nw + 2 * k, ty, T.S, 'left', 'alphabetic');
      txt(c, v[2], bx, base + 16 * k, T.S);
    });
    return 162 * k;
  }

  // —— 二维码位 ——（内容待定：先放一个示例链接，尺寸按扫码要求留足：每模块 3–4 点，四周留 4 模块白边）
  function qrBlock(c, x, y, size, text, k, cap) {
    var Q = root.qrcode ? root.qrcode(0, 'M') : null;
    if (Q) { Q.addData(text); Q.make(); var n = Q.getModuleCount(), m = Math.floor(size / (n + 2)), off = Math.round((size - m * n) / 2); c.fillStyle = '#000'; for (var r = 0; r < n; r++) for (var q = 0; q < n; q++) if (Q.isDark(r, q)) c.fillRect(x + off + q * m, y + off + r * m, m, m); }
    else { c.strokeStyle = '#000'; c.setLineDash([4, 3]); c.strokeRect(x + 0.5, y + 0.5, size, size); c.setLineDash([]); txt(c, '二维码', x + size / 2, y + size / 2, TS(k).M); }
    if (cap) txt(c, cap, x + size / 2, y + size + 8 * k, TS(k).XS);
  }
  // —— 落款（名字 制 / 日期 / 器谱号）+ 白文印 + 右边二维码 ——
  function signBlock(c, x0, y, w, D, k, seed, qr) { // 左：名字 制 / 日期 / 器谱号；中：白文印；右：二维码
    var T = TS(k), qs = qr ? Math.round(124 * k) : 0, tx = x0;
    txt(c, (D.name || '阿蓝') + '　制', tx, y + 14 * k, T.NAME, 'left');
    txt(c, D.date || '', tx, y + 44 * k, T.S, 'left'); txt(c, '器谱第 ' + (D.no || '----') + ' 号', tx, y + 62 * k, T.S, 'left');
    var sealR = x0 + w - qs - (qr ? 16 * k : 0), sl = seal(c, sealR, y + 46 * k, D.name || '阿蓝', k, seed, true);
    if (qr) qrBlock(c, x0 + w - qs, y, qs, 'https://example.com/chengqi/q/' + (D.no || 0), k, '扫码看这只器（示意）');
    return Math.max(qs + 22 * k, 92 * k, 46 * k + sl.h / 2 + 8 * k);
  }
  function footnotes(c, W, y, D, k, CW) {
    var T = TS(k), F = D.form || {}, y0 = y;
    if (F.card) { c.font = T.XS; wrap(c, '实物：' + F.card, CW).forEach(function (l) { txt(c, l, W / 2, y + 6 * k, T.XS); y += 15 * k; }); }
    txt(c, '一款关于景泰蓝七道工序的游戏 · 每个人成的器各不相同', W / 2, y + 6 * k, T.XS); y += 15 * k;
    txt(c, '热敏纸怕光、怕热、怕塑料袋——夹进书里，能留得久一些', W / 2, y + 6 * k, T.XS); y += 18 * k;
    return y - y0;
  }
  function heightDim(c, x, top, bot, hcm, k) {
    var dx = Math.round(x) + 0.5; c.save(); c.strokeStyle = '#000'; c.lineWidth = 1; c.beginPath(); c.moveTo(dx, top); c.lineTo(dx, bot); c.moveTo(dx - 5 * k, top + 0.5); c.lineTo(dx + 8 * k, top + 0.5); c.moveTo(dx - 5 * k, bot - 0.5); c.lineTo(dx + 8 * k, bot - 0.5); c.stroke();
    [[top, 1], [bot, -1]].forEach(function (q) { c.beginPath(); c.moveTo(dx, q[0]); c.lineTo(dx - 3 * k, q[0] + q[1] * 8 * k); c.lineTo(dx + 3 * k, q[0] + q[1] * 8 * k); c.closePath(); c.fillStyle = '#000'; c.fill(); });
    var mid = (top + bot) / 2, lbl = '高 ' + hcm + ' cm', f = TS(k).S; c.font = f; var tw2 = c.measureText(lbl).width; c.fillStyle = '#fff'; c.fillRect(dx - 9 * k, mid - tw2 / 2 - 4 * k, 18 * k, tw2 + 8 * k);
    c.translate(dx, mid); c.rotate(-Math.PI / 2); txt(c, lbl, 0, 0, f); c.restore();
  }
  function sectionTitle(c, W, M, y, label, k) { var T = TS(k), tl = spaced(c, label, W / 2, y, T.M, 3 * k); rule(c, M, W / 2 - tl / 2 - 10 * k, y, 1); rule(c, W / 2 + tl / 2 + 10 * k, W - M, y, 1); }
  function whyLines(c, W, y, D, k, CW) {
    if (!D.why) return 0; var T = TS(k), wt = D.why.replace(/[。．.]$/, ''), ci = wt.indexOf('，'), wl = ci > 0 ? [wt.slice(0, ci), wt.slice(ci + 1)] : [wt];
    var wsz = Math.min(T.why, (CW - 16 * k) / Math.max.apply(null, wl.map(function (l) { return Array.from(l).length; })));
    wl.forEach(function (l, i) { brush(c, l, W / 2, y + wsz / 2 + i * (wsz + 8 * k), wsz, { gap: 0.04 }); }); return wl.length * (wsz + 8 * k);
  }

  function renderV(D, opt) {
    opt = opt || {}; var W = opt.width || 384, k = W / 384, M = Math.round(14 * k), CW = W - M * 2, T = TS(k), L = opt.layout || 'A';
    var c = cv(W, 3200 * k), g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    var F = D.form || {}, y = Math.round(10 * k), seed = hash((D.name || '') + '|' + (D.no || '') + '|' + (F.id || ''));
    var hcm = parseFloat(((F.meta || '').match(/高\s*([\d.]+)\s*cm/) || [])[1] || 0), meta = (F.meta || '').replace(/\s*·\s*/g, ' · ');
    y += 4 * k; y += meander(g, M, W - M, y, Math.round(4 * k)) + 14 * k;
    if (L === 'C') {
      // 左：器的右半边放大，中轴贴着纸边；右：标题 + 竖排星图
      var vy = y, hb = hero(g, D, 0, vy - 8 * k, W * 0.56 - 14 * k, 620 * k, k, { mode: 'half' });
      var colX = Math.round(clamp(hb.maxHW + 18 * k, W * 0.46, W * 0.6)), colW = W - colX - M;
      brush(g, '成器', colX + colW / 2, y + T.title / 2, T.title, { gap: 0.1 }); y += T.title + 8 * k;
      spaced(g, '七道工序 · 一只器', colX + colW / 2, y, T.S, 2 * k); y += 18 * k;
      var colTop = y + 8 * k, colH = Math.max(hb.bot - colTop - 30 * k, 470 * k);
      starColumn(g, colX, colTop, colW, colH, D, k, seed);
      y = colTop + colH + 10 * k; spaced(g, '行 迹 · 星 图', colX + colW / 2, y, T.S, 2 * k);
      if (hcm > 0) txt(g, '高 ' + hcm + ' cm', 6 * k, hb.bot + 14 * k, T.S, 'left');
      y = Math.max(y + 14 * k, hb.bot + 30 * k);
      rule(g, M, W - M, y, 1); y += 16 * k;
    } else {
      brush(g, '成器', W / 2, y + T.title / 2, T.title, { gap: 0.12 }); y += T.title + 10 * k;
      spaced(g, '七道工序 · 一只器', W / 2, y, T.S, 3 * k); y += 22 * k;
      var hb2 = hero(g, D, M + 30 * k, y, CW - 60 * k, 430 * k, k, { mode: L === 'B' ? 'whole' : 'section', dust: true, seed: seed });
      if (L === 'A') { var off = Math.max(52 * k, Math.min(hb2.maxHW * 0.6, 84 * k)); txt(g, '铜胎 · 剖面', hb2.ax - off, hb2.bot + 18 * k, T.S); txt(g, '掐丝珐琅 · 外观', hb2.ax + off, hb2.bot + 18 * k, T.S); }
      if (hcm > 0) heightDim(g, Math.min(M + 12 * k, hb2.left - 22 * k), hb2.top, hb2.bot, hcm, k);
      y = hb2.bot + (L === 'A' ? 36 * k : 20 * k);
    }
    // 器名、年代尺寸、那一句
    var nm = F.full || F.name || '', ns = Math.min(T.name, (CW - 10 * k) / Math.max(1, Array.from(nm).length * 1.02));
    brush(g, nm, W / 2, y + ns / 2, ns, { gap: 0.02 }); y += ns + 12 * k;
    txt(g, meta, W / 2, y + 4 * k, T.S); y += 26 * k;
    y += whyLines(g, W, y, D, k, CW) + 12 * k;
    if (L !== 'C') { sectionTitle(g, W, M, y, '行迹 · 星图', k); y += 14 * k; var R0 = Math.min(CW / 2 - 6 * k, 158 * k); starChart(g, W / 2, y + R0 + 4 * k, R0, D, k, seed); y += R0 * 2 + 18 * k; }
    sectionTitle(g, W, M, y, '这 一 程', k); y += 6 * k;
    y += stats25d(g, M, y, CW, D, k);
    rule(g, M, W - M, y, 1); y += 14 * k;
    y += signBlock(g, M + 2 * k, y, CW - 2 * k, D, k, seed, true) + 8 * k;
    y += footnotes(g, W, y, D, k, CW);
    y += meander(g, M, W - M, y + 6 * k, Math.round(4 * k)) + 16 * k;
    y += Math.round(opt.tail == null ? 24 * k : opt.tail);
    return binarize(c, W, Math.ceil(y));
  }

  // ═════════ 第十五轮：80 mm「成器签 · 器格星盘」（B 版整器 + 八维器格）═════════
  // 版心 576 点（80 mm 纸、72 mm 可印宽，203 dpi）。字只留四档：毛笔大字 / 毛笔中字 / 正文 20 / 小字 15（出处 13）
  var CURT = null; // 第十五版：renderS 期间按纸宽给定一套固定字号（58 mm 的小字也不低于 13 点）
  function TQ(k) { if (CURT) return CURT; var S2 = function (w, px) { return w + ' ' + Math.round(px * k) + 'px ' + SANS; }; return { big: 58 * k, name: 46 * k, ge: 44 * k, mid: 26 * k, body: S2(700, 20), bodyN: S2(500, 20), small: S2(600, 15), xs: S2(500, 13), num: S2(800, 34), NAME: '700 ' + Math.round(26 * k) + 'px ' + SERIF }; }
  var CNUM = '零一二三四五六七八九';
  function chengText(p) { var v = Math.round(clamp(p, 0.5, 0.99) * 100), a = Math.floor(v / 10), b = v % 10; return CNUM[a] + '成' + (b ? CNUM[b] : ''); } // 0.91 → 九成一
  // 统一的器形图版：固定高度的框，器底落在同一条基线上；矮器居中留白。左边一把按实物尺寸刻度的尺
  function vesselPlate(g, D, x0, y, w, h, k) {
    var T = TQ(k), F = D.form || {}, hcm = parseFloat(((F.meta || '').match(/高\s*([\d.]+)\s*cm/) || [])[1] || 0);
    var rulerW = 56 * k, inner = { x: x0 + rulerW, w: w - rulerW - 18 * k }, base = y + h - 34 * k, topLim = y + 30 * k;
    // 先画到一张草稿上量尺寸，再按基线贴回来
    var tmp = cv(g.canvas.width, h + 60 * k), tg = tmp.getContext('2d'); tg.fillStyle = '#fff'; tg.fillRect(0, 0, tmp.width, tmp.height);
    var sizeK = hcm > 0 ? clamp(Math.sqrt(hcm / 57.2), 0.5, 1) : 1; // 七件器按实物高矮有个大小差（开方压缩：最矮的广口瓶约是最高的葫芦瓶的一半），矮器上方留白
    var hb = hero(tg, D, inner.x, 0, inner.w, (base - topLim) * sizeK, k, { mode: 'whole' });
    var dy = Math.round(base - hb.bot), cx0 = inner.x + inner.w / 2;
    g.save(); g.globalCompositeOperation = 'multiply'; g.drawImage(tmp, 0, dy); g.restore();
    var vTop = hb.top + dy, vBot = base;
    // 地面：一条基线 + 器足下的排线影
    g.save(); g.fillStyle = '#000'; g.fillRect(Math.round(x0 + rulerW - 6 * k), Math.round(base), Math.round(w - rulerW), Math.max(1, Math.round(1.2 * k)));
    var sw = Math.min(hb.maxHW * 1.25, inner.w * 0.45); for (var yy = 0; yy < 9 * k; yy += 2) { var ww = sw * Math.sqrt(1 - Math.pow(yy / (9 * k), 2)); g.fillRect(Math.round(hb.ax - ww), Math.round(base + 3 * k + yy), Math.round(ww * 2), 1); }
    g.restore();
    // 四角框角
    var cb = 22 * k, lw = Math.max(2, Math.round(1.6 * k)); g.save(); g.fillStyle = '#000';
    [[x0, y, 1, 1], [x0 + w, y, -1, 1], [x0, y + h, 1, -1], [x0 + w, y + h, -1, -1]].forEach(function (q) { g.fillRect(Math.round(q[2] > 0 ? q[0] : q[0] - cb), Math.round(q[3] > 0 ? q[1] : q[1] - lw), Math.round(cb), lw); g.fillRect(Math.round(q[2] > 0 ? q[0] : q[0] - lw), Math.round(q[3] > 0 ? q[1] : q[1] - cb), lw, Math.round(cb)); });
    g.restore();
    // 尺：按实物高度刻 1 / 5 / 10 cm
    if (hcm > 0) {
      var ppc = (vBot - vTop) / hcm, rx = Math.round(x0 + 30 * k) + 0.5; g.save(); g.strokeStyle = '#000'; g.lineWidth = 1;
      g.beginPath(); g.moveTo(rx, vBot); g.lineTo(rx, vTop); g.stroke();
      for (var cm = 0; cm <= hcm + 0.001; cm += 1) { var ty = Math.round(vBot - cm * ppc) + 0.5, L = cm % 10 === 0 ? 14 * k : cm % 5 === 0 ? 9 * k : (ppc >= 4 ? 5 * k : 0); if (!L) continue; g.beginPath(); g.moveTo(rx - L, ty); g.lineTo(rx, ty); g.stroke(); if (cm % 10 === 0 && cm > 0 && vBot - cm * ppc > vTop + 18 * k) txt(g, String(cm), rx - L - 4 * k, ty, T.xs, 'right'); }
      g.beginPath(); g.moveTo(rx - 14 * k, Math.round(vTop) + 0.5); g.lineTo(rx + 6 * k, Math.round(vTop) + 0.5); g.stroke();
      txt(g, '0', rx - 18 * k, vBot, T.xs, 'right'); g.restore();
      g.save(); g.translate(rx + 12 * k, (vTop + vBot) / 2); g.rotate(-Math.PI / 2); var lab = '高 ' + hcm + ' cm'; g.font = T.small; var tw = g.measureText(lab).width; g.fillStyle = '#fff'; g.fillRect(-tw / 2 - 4 * k, -9 * k, tw + 8 * k, 18 * k); txt(g, lab, 0, 0, T.small); g.restore();
    }
    return { top: vTop, bot: vBot };
  }
  // 白底黑字 → 黑底白字的「胶囊」：认证里最想让人看见的那几个字
  function pill(g, s, cx, cy, font, k) { g.font = font; var tw = g.measureText(s).width, ph = parseFloat(font.match(/(\d+)px/)[1]) * 1.5, pw = tw + ph * 0.9; g.fillStyle = '#000'; rr(g, cx - pw / 2, cy - ph / 2, pw, ph, ph / 2); g.fill(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, cx, cy + 1); return pw; }
  function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
  function bracket(g, x, cy, h, dir, k) { // 【 】：两头尖、中间粗的实心括号
    var w = h * 0.2; g.save(); g.fillStyle = '#000'; g.beginPath(); g.moveTo(x, cy - h / 2); g.lineTo(x + dir * w, cy - h / 2); g.quadraticCurveTo(x + dir * w * 0.35, cy, x + dir * w, cy + h / 2); g.lineTo(x, cy + h / 2); g.quadraticCurveTo(x + dir * w * 0.12, cy, x, cy - h / 2); g.closePath(); g.fill(); g.restore();
  }
  // 器格：若置身景泰旧窑，你原是——【掐丝 · 高维破局手】／破局力 冠绝九成一 · 骨里藏锋／一句代入
  function geBlock(g, W, y, D, k) {
    var T = TQ(k), Q = root.QIGE[D.ge.top], p = D.ge.v[D.ge.top], y0 = y;
    spaced(g, '若置身景泰旧窑，你原是——', W / 2, y + 10 * k, T.small, 3 * k); y += 34 * k;
    var t1 = Q.trade, t2 = Q.title, sz = T.ge, n = Array.from(t1).length + Array.from(t2).length, gapDot = sz * 0.7, tot = n * sz * 1.02 + gapDot;
    var x = W / 2 - tot / 2, cy = y + sz / 2;
    bracket(g, x - 16 * k, cy, sz * 1.15, 1, k); bracket(g, x + tot + 16 * k, cy, sz * 1.15, -1, k);
    var w1 = Array.from(t1).length * sz * 1.02; brush(g, t1, x + w1 / 2, cy, sz, { gap: 0.02 });
    g.fillStyle = '#000'; g.beginPath(); g.arc(x + w1 + gapDot / 2, cy, sz * 0.07, 0, 6.2832); g.fill();
    brush(g, t2, x + w1 + gapDot + (tot - w1 - gapDot) / 2, cy, sz, { gap: 0.02 }); y += sz + 22 * k;
    // 认证行：维度 + 「冠绝九成一」反白 + 判词
    var a = Q.dim + ' ', c2 = ' · ' + Q.verdict, mid = '冠绝' + chengText(p); g.font = T.body; var wa = g.measureText(a).width, wc = g.measureText(c2).width; g.font = T.body; var wm = g.measureText(mid).width + 20 * 1.5 * k * 0.9;
    var xs = W / 2 - (wa + wm + wc) / 2; txt(g, a, xs, y + 2 * k, T.body, 'left'); pill(g, mid, xs + wa + wm / 2, y + 2 * k, T.body, k); txt(g, c2, xs + wa + wm, y + 2 * k, T.body, 'left'); y += 36 * k;
    brush(g, Q.line, W / 2, y + T.mid / 2, Math.min(T.mid, (W - 60 * k) / Array.from(Q.line).length), { gap: 0.03 }); y += T.mid + 8 * k;
    return y - y0;
  }
  // 器格星盘：八章 = 八维，顺时针从寻矿起；星芒的尖按这一程的分数伸长，最长的那一道整根涂黑
  function geStar(g, cx, cy, R, D, k, seed) {
    var T = TQ(k), V = D.ge.v, top = D.ge.top, n = 8, i;
    var ang = function (j) { return -Math.PI / 2 + j * Math.PI * 2 / n; }, P = function (j, r) { return [cx + Math.cos(ang(j)) * r, cy + Math.sin(ang(j)) * r]; };
    g.save(); g.strokeStyle = '#000';
    // 外圈：双线 + 刻度（像星图的赤道环）
    g.lineWidth = Math.max(2, 2 * k); g.beginPath(); g.arc(cx, cy, R + 14 * k, 0, 6.2832); g.stroke(); g.lineWidth = 1; g.beginPath(); g.arc(cx, cy, R + 8 * k, 0, 6.2832); g.stroke();
    for (i = 0; i < 128; i++) { var a = i / 128 * 6.2832, L = i % 16 === 0 ? 0 : i % 4 === 0 ? 5 * k : 3 * k; if (!L) continue; g.beginPath(); g.moveTo(cx + Math.cos(a) * (R + 8 * k), cy + Math.sin(a) * (R + 8 * k)); g.lineTo(cx + Math.cos(a) * (R + 8 * k - L), cy + Math.sin(a) * (R + 8 * k - L)); g.stroke(); }
    // 五道点线同心圈（二成、四成 … 十成）+ 八根辐条
    g.setLineDash([2, 4]); for (i = 1; i <= 4; i++) { g.beginPath(); g.arc(cx, cy, R * i / 5, 0, 6.2832); g.stroke(); }
    for (i = 0; i < n; i++) { var e = P(i, R); g.beginPath(); g.moveTo(cx, cy); g.lineTo(e[0], e[1]); g.stroke(); } g.setLineDash([]);
    g.beginPath(); g.arc(cx, cy, R, 0, 6.2832); g.stroke();
    g.restore();
    faintStars(g, function (x, y) { var d = Math.hypot(x - cx, y - cy); return d < R - 4 && d > 26 * k; }, cx - R, cy - R, R * 2, R * 2, Math.round(240 * k), seed + 31, k);
    // 星芒：八个尖（分数）与八个谷（相邻两维的小比例）交替
    var rad = function (j) { return R * (0.16 + 0.84 * clamp(V[j], 0, 1)); }, pts = [];
    for (i = 0; i < n; i++) { pts.push(P(i, rad(i))); var a2 = ang(i) + Math.PI / n, rv = Math.min(rad(i), rad((i + 1) % n)) * 0.34 + R * 0.05; pts.push([cx + Math.cos(a2) * rv, cy + Math.sin(a2) * rv]); }
    var poly = function (P2) { g.beginPath(); P2.forEach(function (q, j) { if (j) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); }); g.closePath(); };
    g.save(); poly(pts); g.clip(); g.fillStyle = '#fff'; g.fillRect(cx - R, cy - R, R * 2, R * 2); g.fillStyle = '#000';
    for (var yy = Math.floor(cy - R); yy < cy + R; yy++) for (var xx = Math.floor(cx - R); xx < cx + R; xx++) if (bay(xx, yy) < 0.3) g.fillRect(xx, yy, 1, 1);
    g.restore();
    // 最长的一道：整根涂黑
    var tp = [pts[(top * 2 - 1 + 2 * n) % (2 * n)], pts[top * 2], pts[top * 2 + 1], [cx, cy]]; g.save(); g.fillStyle = '#000'; poly(tp); g.fill(); g.restore();
    g.save(); g.strokeStyle = '#000'; g.lineWidth = Math.max(2, 1.8 * k); g.lineJoin = 'miter'; poly(pts); g.stroke(); g.restore();
    // 尖上的星：四芒；最高那颗大、带一圈
    for (i = 0; i < n; i++) { var q = P(i, rad(i)), big = i === top, r4 = (big ? 11 : 6) * k; g.save(); g.fillStyle = '#000'; if (big) { g.strokeStyle = '#000'; g.lineWidth = 1.2 * k; g.beginPath(); g.arc(q[0], q[1], r4 * 1.5, 0, 6.2832); g.stroke(); }
      g.fillStyle = '#fff'; g.beginPath(); g.arc(q[0], q[1], r4 * 0.55, 0, 6.2832); g.fill(); g.fillStyle = '#000'; g.beginPath(); g.moveTo(q[0], q[1] - r4); g.quadraticCurveTo(q[0], q[1], q[0] + r4, q[1]); g.quadraticCurveTo(q[0], q[1], q[0], q[1] + r4); g.quadraticCurveTo(q[0], q[1], q[0] - r4, q[1]); g.quadraticCurveTo(q[0], q[1], q[0], q[1] - r4); g.fill(); g.restore(); }
    // 中心：一枚小圆章「器格」
    g.save(); g.fillStyle = '#fff'; g.beginPath(); g.arc(cx, cy, 24 * k, 0, 6.2832); g.fill(); g.strokeStyle = '#000'; g.lineWidth = 1.5 * k; g.stroke(); g.restore(); brush(g, '器格', cx, cy, 16 * k, { vertical: false, gap: 0 });
    // 八维标签：维度名 + 章名 + 几成；最高那维反白
    for (i = 0; i < n; i++) {
      var Q = root.QIGE[i], lp = P(i, R + 36 * k), ca = Math.cos(ang(i)), al = Math.abs(ca) < 0.3 ? 'center' : ca > 0 ? 'left' : 'right', lx = lp[0] + (al === 'left' ? -14 * k : al === 'right' ? 14 * k : 0), ly = lp[1];
      if (i === top) { g.font = T.body; var tw = g.measureText(Q.dim).width + 18 * k; pill(g, Q.dim, al === 'left' ? lx + tw / 2 : al === 'right' ? lx - tw / 2 : lx, ly - 8 * k, T.body, k); }
      else txt(g, Q.dim, lx, ly - 8 * k, T.body, al);
      txt(g, Q.ch + ' · ' + chengText(V[i]), lx + (i === top ? (al === 'left' ? 8 * k : al === 'right' ? -8 * k : 0) : 0), ly + 15 * k, T.xs, al);
    }
    return (R + 84 * k) * 2;
  }
  function stats25dQ(g, x0, y, w, D, k) {
    var T = TQ(k), st = D.stats || {}, vals = [[st.steps | 0, '步', '走了', 320], [st.knocks | 0, '锤', '敲了', 100], [st.turns | 0, '回', '转了', 80], [Math.max(1, st.mins | 0), '分钟', '停了', 45]];
    var gap = w / 4, s = 30 * k, base = y + 162 * k, maxH = 50 * k;
    vals.forEach(function (v, j) {
      var bx = x0 + gap * (j + 0.5), h = 8 * k + maxH * clamp(v[0] / v[3], 0.06, 1);
      isoBox(g, bx, base, s * 1.55, 5 * k, { lw: 1.1 * k, dl: 0.14 }); var tp = isoBox(g, bx, base - 5 * k - s * 0.28, s, h, { lw: 1.3 * k });
      var ty = tp[2][1] - 8 * k; g.font = T.num; var nw = g.measureText(String(v[0])).width; g.font = T.small; var uw = g.measureText(v[1]).width, tot = nw + 3 * k + uw;
      txt(g, String(v[0]), bx - tot / 2, ty, T.num, 'left', 'alphabetic'); txt(g, v[1], bx - tot / 2 + nw + 3 * k, ty, T.small, 'left', 'alphabetic');
      txt(g, v[2], bx, base + 18 * k, T.small);
    });
    return 190 * k;
  }
  function sectionQ(g, W, M, y, label, k) { var T = TQ(k), tl = spaced(g, label, W / 2, y, T.body, 6 * k); rule(g, M, W / 2 - tl / 2 - 14 * k, y, 1); rule(g, W / 2 + tl / 2 + 14 * k, W - M, y, 1); }
  function renderQ(D, opt) {
    opt = opt || {}; var W = opt.width || 576, k = W / 576, M = Math.round(20 * k), CW = W - M * 2, T = TQ(k);
    var c = cv(W, 3600 * k), g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
    var F = D.form || {}, y = Math.round(12 * k), seed = hash((D.name || '') + '|' + (D.no || '') + '|' + (F.id || ''));
    y += meander(g, M, W - M, y + 4 * k, Math.round(5 * k)) + 18 * k;
    brush(g, '成器', W / 2, y + T.big / 2, T.big, { gap: 0.14 }); y += T.big + 12 * k;
    spaced(g, '七道工序 · 一只器', W / 2, y, T.small, 5 * k); y += 22 * k;
    var pl = vesselPlate(g, D, M, y, CW, Math.round(470 * k), k); y += Math.round(470 * k) + 14 * k;
    var nm = F.full || F.name || '', ns = Math.min(T.name, (CW - 20 * k) / Math.max(1, Array.from(nm).length * 1.03));
    brush(g, nm, W / 2, y + ns / 2, ns, { gap: 0.03 }); y += ns + 14 * k;
    txt(g, (F.meta || '').replace(/\s*·\s*/g, ' · '), W / 2, y + 4 * k, T.small); y += 24 * k;
    if (D.craft) { txt(g, D.craft, W / 2, y + 4 * k, T.small); y += 24 * k; }
    // 器格
    y += 10 * k; g.save(); g.setLineDash([6 * k, 5 * k]); g.strokeStyle = '#000'; g.lineWidth = 1; g.beginPath(); g.moveTo(M, Math.round(y) + 0.5); g.lineTo(W - M, Math.round(y) + 0.5); g.stroke(); g.restore(); y += 24 * k;
    y += geBlock(g, W, y, D, k) + 10 * k;
    y += 22 * k; sectionQ(g, W, M, y, '器格 · 星盘', k); y += 14 * k;
    var R = Math.round(150 * k); y += geStar(g, W / 2, y + R + 84 * k, R, D, k, seed) + 8 * k;
    sectionQ(g, W, M, y, '这 一 程', k); y += 6 * k;
    y += stats25dQ(g, M, y, CW, D, k);
    rule(g, M, W - M, y, Math.max(1, Math.round(k))); y += 18 * k;
    // 落款：名字 制 / 日期 / 器谱号 —— 白文印 —— 二维码
    var qs = Math.round(150 * k); txt(g, (D.name || '阿蓝') + '　制', M + 2 * k, y + 18 * k, T.NAME, 'left');
    txt(g, D.date || '', M + 2 * k, y + 56 * k, T.small, 'left'); txt(g, '器谱第 ' + (D.no || '----') + ' 号', M + 2 * k, y + 80 * k, T.small, 'left');
    seal(g, W - M - qs - 22 * k, y + 64 * k, D.name || '阿蓝', k, seed, true);
    qrBlock(g, W - M - qs, y, qs, 'https://example.com/chengqi/q/' + (D.no || 0), k, '扫码看这只器（链接待定）'); y += qs + 28 * k;
    // 留白印章区 + 出处与保存
    var sb = Math.round(96 * k); g.save(); g.setLineDash([4 * k, 4 * k]); g.strokeStyle = '#000'; g.lineWidth = 1; g.strokeRect(M + 0.5, Math.round(y) + 0.5, sb, sb); g.restore(); txt(g, '盖 印 处', M + sb / 2, y + sb / 2, T.xs);
    var fx = M + sb + 16 * k, fw = W - M - fx, fy = y + 10 * k; g.font = T.xs;
    var notes = []; if (F.card) notes = notes.concat(wrap(g, '实物：' + F.card, fw)); notes.push('一款关于景泰蓝七道工序的游戏 · 每个人成的器、器格都不一样'); notes.push('热敏纸怕光、怕热、怕塑料袋——夹进书里，能留得久一些');
    notes.forEach(function (l, i) { txt(g, l, fx, fy + i * 20 * k, T.xs, 'left'); }); y += Math.max(sb, notes.length * 20 * k) + 18 * k;
    y += meander(g, M, W - M, y + 4 * k, Math.round(5 * k)) + 22 * k;
    // 书签：沿虚线撕下
    g.save(); g.setLineDash([8 * k, 6 * k]); g.strokeStyle = '#000'; g.lineWidth = Math.max(1, Math.round(k)); g.beginPath(); g.moveTo(0, Math.round(y) + 0.5); g.lineTo(W, Math.round(y) + 0.5); g.stroke(); g.restore();
    g.font = T.xs; var cut = '沿虚线撕下 · 夹进书里'; var cw2 = g.measureText(cut).width + 24 * k; g.fillStyle = '#fff'; g.fillRect(W / 2 - cw2 / 2, y - 10 * k, cw2, 20 * k); txt(g, cut, W / 2, y + 1, T.xs);
    y += 30 * k;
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

  // ═════════ 第十五版·成器签：完整器形 · 器格星图 · 姓名与印章（58 mm 384 点 / 80 mm 576 点） ═════════
  // 星图用东方的画法（内规、赤道、黄道、二十八宿的宿度线、四象、天河），讲的是年轻人熟悉的西方星盘：
  //   日（本命）= 这一程最见长的一维；月（心性）= 第二长的一维；升（初见）= 按开始这一程的时辰，东方正升起的那一宿所在的一维；
  //   相位 = 日与月在盘上隔了几格（45° 一格）：相邻 / 相刑 / 相拱 / 相冲。
  var XIU = '角亢氐房心尾箕斗牛女虚危室壁奎娄胃昴毕觜参井鬼柳星张翼轸'.split('');
  var SIXIANG = [['东方', '青龙'], ['北方', '玄武'], ['西方', '白虎'], ['南方', '朱雀']];
  var SHICHEN = '子丑寅卯辰巳午未申酉戌亥'.split('');
  var ASPECT = { 1: ['相邻', '两样本事挨着长，互相借力'], 2: ['相刑', '两股劲儿彼此较劲，也彼此磨利'], 3: ['相拱', '隔着一段遥遥成全，最见气度'], 4: ['相冲', '一明一暗隔盘相望，最难也最亮'] };
  function FT(W) {
    var S = function (w, px) { return w + ' ' + px + 'px ' + SANS; };
    return W >= 500
      ? { big: 58, name: 44, ge: 40, mid: 24, body: S(700, 19), bodyN: S(500, 18), small: S(600, 15), xs: S(600, 13), num: S(800, 46), unit: S(700, 17), label: S(600, 17), NAME: '700 26px ' + SERIF, sym: 15 }
      : { big: 44, name: 32, ge: 30, mid: 19, body: S(700, 16), bodyN: S(500, 15), small: S(600, 14), xs: S(600, 13), num: S(800, 32), unit: S(700, 14), label: S(600, 14), NAME: '700 21px ' + SERIF, sym: 13 };
  }
  function cnPct(p) { return '冠绝' + chengText(p); }
  // 星图本体
  function skyChart(g, cx, cy, R, D, T, k, seed, small) {
    var V = D.ge.v, n = 8, ang = function (j) { return -Math.PI / 2 + j * Math.PI / 4; }, P = function (a, r) { return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; }, i;
    var band = small ? 14 : 30, ri = R * 0.2;
    g.save(); g.strokeStyle = '#000'; g.fillStyle = '#000';
    // 外规：粗细两道圈；宿度带
    g.lineWidth = Math.max(2, 2.2 * k); g.beginPath(); g.arc(cx, cy, R + band, 0, 6.2832); g.stroke();
    g.lineWidth = 1; g.beginPath(); g.arc(cx, cy, R + band - 4 * k, 0, 6.2832); g.stroke(); g.beginPath(); g.arc(cx, cy, R, 0, 6.2832); g.stroke();
    // 二十八宿的宿度线：从内规拉到外规（虚线），带里写宿名
    for (i = 0; i < 28; i++) {
      var a = -Math.PI / 2 + i * Math.PI * 2 / 28, p0 = P(a, ri), p1 = P(a, R), p2 = P(a, R + band - 4 * k);
      g.setLineDash([1.5, 4]); g.beginPath(); g.moveTo(p0[0], p0[1]); g.lineTo(p1[0], p1[1]); g.stroke(); g.setLineDash([]);
      g.beginPath(); g.moveTo(p1[0], p1[1]); g.lineTo(p2[0], p2[1]); g.stroke();
      if (!small) { var am = a + Math.PI / 28, pm = P(am, R + band / 2 - 2 * k); txt(g, XIU[i], pm[0], pm[1] + 1, T.xs); }
      else { var am2 = a + Math.PI / 28, q0 = P(am2, R + 3), q1 = P(am2, R + band - 6); g.beginPath(); g.moveTo(q0[0], q0[1]); g.lineTo(q1[0], q1[1]); g.lineWidth = 0.6; g.stroke(); g.lineWidth = 1; }
    }
    // 内规、赤道（虚）、黄道（偏心的点线）
    g.beginPath(); g.arc(cx, cy, ri, 0, 6.2832); g.stroke();
    g.setLineDash([6 * k, 4 * k]); g.beginPath(); g.arc(cx, cy, R * 0.64, 0, 6.2832); g.stroke();
    g.setLineDash([1.5, 3]); g.lineWidth = 1.3; g.beginPath(); g.arc(cx + R * 0.1, cy - R * 0.08, R * 0.6, 0, 6.2832); g.stroke(); g.setLineDash([]); g.lineWidth = 1;
    g.restore();
    // 天河：一道斜穿盘面的星带（有序网点），两岸细线
    var Rr = rnd(seed + 7), riv = function (u, s) { return [cx - R * 1.05 + u * R * 2.1, cy + R * 0.55 - u * R * 1.1 + Math.sin(u * 5.2 + seed % 7) * R * 0.08 + s * R * (0.09 + 0.04 * Math.sin(u * 7.1))]; };
    g.save(); g.beginPath(); g.arc(cx, cy, R - 1, 0, 6.2832); g.clip();
    g.beginPath(); for (i = 0; i <= 40; i++) { var e1 = riv(i / 40, -1); if (i) g.lineTo(e1[0], e1[1]); else g.moveTo(e1[0], e1[1]); } for (i = 40; i >= 0; i--) { var e2 = riv(i / 40, 1); g.lineTo(e2[0], e2[1]); } g.closePath(); g.save(); g.clip();
    g.fillStyle = '#000'; for (var yy = Math.floor(cy - R); yy < cy + R; yy++) for (var xx = Math.floor(cx - R); xx < cx + R; xx++) if (bay(xx, yy) < 0.1) g.fillRect(xx, yy, 1, 1);
    g.restore(); g.restore();
    faintStars(g, function (x, y) { var d = Math.hypot(x - cx, y - cy); return d < R - 4 && d > ri + 4; }, cx - R, cy - R, R * 2, R * 2, Math.round((small ? 120 : 220) * k + 40), seed + 31, k);
    // 八颗命星：方位 = 八道工序（顺时针，正上方起寻矿）；离圆心越远越见长
    var rad = function (j) { return ri + (R - ri) * (0.18 + 0.74 * clamp(V[j], 0, 1)); }, S = [];
    for (i = 0; i < n; i++) S.push(P(ang(i), rad(i)));
    var top = D.ge.top, sec = D.ge.sec, rise = D.ge.rise;
    // 器格宿：八颗星按工序连成一个星官
    g.save(); g.strokeStyle = '#fff'; g.lineWidth = Math.max(4, 4.5 * k); g.beginPath(); S.forEach(function (q, j) { if (j) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); }); g.closePath(); g.stroke();
    g.strokeStyle = '#000'; g.lineWidth = Math.max(1.4, 1.5 * k); g.stroke(); g.restore();
    // 相位：日—月一道粗虚线
    var A = S[top], B = S[sec], st = Math.min((top - sec + 8) % 8, (sec - top + 8) % 8), asp = ASPECT[st] || ASPECT[1];
    g.save(); g.strokeStyle = '#000'; g.lineWidth = Math.max(2, 2.2 * k); g.setLineDash([7 * k, 4 * k]); g.beginPath(); g.moveTo(A[0], A[1]); g.lineTo(B[0], B[1]); g.stroke(); g.restore();
    var mid = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2]; if (Math.hypot(mid[0] - cx, mid[1] - cy) < ri + 12) mid = [cx + (mid[0] - cx) * 0.2 + (B[1] - A[1]) * 0.12, cy + (mid[1] - cy) * 0.2 - (B[0] - A[0]) * 0.12];
    // 中心：器格小印
    g.save(); g.fillStyle = '#fff'; g.beginPath(); g.arc(cx, cy, ri - 3, 0, 6.2832); g.fill(); g.restore(); brush(g, '器格', cx, cy, Math.round((small ? 14 : 18) * k + (small ? 4 : 0)), { gap: 0 });
    for (i = 0; i < n; i++) {
      var q = S[i], rs = (2.5 + 4 * clamp(V[i], 0, 1)) * (small ? 0.85 : 1) * Math.max(0.8, k);
      g.save(); g.fillStyle = '#fff'; g.beginPath(); g.arc(q[0], q[1], rs + 2.5, 0, 6.2832); g.fill(); g.fillStyle = '#000'; g.beginPath(); g.arc(q[0], q[1], rs, 0, 6.2832); g.fill(); g.restore();
    }
    // 日 ☉：一圈套一点；月 ☽：一弯；升：外规上一枚朝外的三角
    var sym = T.sym * (small ? 1 : 1.1);
    (function () { var q = A, r = sym * 0.95; g.save(); g.fillStyle = '#fff'; g.beginPath(); g.arc(q[0], q[1], r + 4, 0, 6.2832); g.fill(); g.strokeStyle = '#000'; g.lineWidth = Math.max(2, 2 * k); g.beginPath(); g.arc(q[0], q[1], r, 0, 6.2832); g.stroke(); g.fillStyle = '#000'; g.beginPath(); g.arc(q[0], q[1], r * 0.36, 0, 6.2832); g.fill(); g.restore(); })();
    (function () { var q = B, r = sym * 0.85; g.save(); g.fillStyle = '#fff'; g.beginPath(); g.arc(q[0], q[1], r + 4, 0, 6.2832); g.fill(); g.fillStyle = '#000'; g.beginPath(); g.arc(q[0], q[1], r, 0, 6.2832); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(q[0] + r * 0.45, q[1] - r * 0.2, r * 0.85, 0, 6.2832); g.fill(); g.restore(); })();
    var ra = -Math.PI / 2 + (D.ge.xiu + 0.5) * Math.PI * 2 / 28, t0 = P(ra, R + band + 3), t1 = P(ra + 0.05, R + band + 3 + sym), t2 = P(ra - 0.05, R + band + 3 + sym);
    g.save(); g.fillStyle = '#000'; g.beginPath(); g.moveTo(t0[0], t0[1]); g.lineTo(t1[0], t1[1]); g.lineTo(t2[0], t2[1]); g.closePath(); g.fill(); g.restore();
    // 标签：维度名贴在星旁（朝圆心一侧；日、月两颗让出符号的位置）
    var LB = [];
    for (i = 0; i < n; i++) {
      var Q = root.QIGE[i], a2 = ang(i), big = i === top || i === sec, lab = small ? Q.dim : Q.dim + ' ' + chengText(V[i]);
      g.font = T.small; var tw = g.measureText(lab).width, hz = Math.abs(Math.cos(a2)) * tw / 2 + Math.abs(Math.sin(a2)) * 9;
      var lr = rad(i) - (big ? sym * 1.15 + 6 : 8) - hz - (small ? 2 : 4), lp = P(a2, Math.max(ri + hz + 4, lr));
      if (lr < ri + hz + 4) { var sq0 = P(a2, rad(i)), up = Math.sin(a2) > 0.3 ? 1 : -1; lp = [sq0[0] - Math.cos(a2) * Math.min(tw / 2 - 4, Math.max(0, tw / 2 - (R - rad(i)) + 6)), sq0[1] + up * ((big ? sym : 6) + 12)]; } // 放不下就贴在星的上 / 下方
      g.save(); g.fillStyle = '#fff'; g.fillRect(lp[0] - tw / 2 - 3, lp[1] - 9, tw + 6, 18); g.restore(); txt(g, lab, lp[0], lp[1], T.small); LB.push([lp[0], lp[1], tw / 2 + 6]);
    }
    var rp = P(ra, R + band + 6 + sym * 1.9), half0 = g.canvas.width / 2; rp[0] = clamp(rp[0], 24, half0 * 2 - 24); pill(g, '升', rp[0], rp[1], T.xs, k);
    // 相位小签：沿日—月连线找一处离各个标签与星都最远的位置
    var bt = 0.5, bd = -1; for (var tt = 0.2; tt <= 0.801; tt += 0.05) { var px = A[0] + (B[0] - A[0]) * tt, py = A[1] + (B[1] - A[1]) * tt, dmin = Math.hypot(px - cx, py - cy) - ri - 10; LB.forEach(function (lb) { dmin = Math.min(dmin, Math.max(Math.abs(px - lb[0]) - lb[2] - 14, Math.abs(py - lb[1]) - 18)); }); S.forEach(function (sq) { dmin = Math.min(dmin, Math.hypot(px - sq[0], py - sq[1]) - 14); }); if (dmin > bd) { bd = dmin; bt = tt; } }
    mid = [A[0] + (B[0] - A[0]) * bt, A[1] + (B[1] - A[1]) * bt];
    g.font = T.xs; var aw = g.measureText(asp[0]).width + 10; g.save(); g.fillStyle = '#fff'; g.fillRect(mid[0] - aw / 2, mid[1] - 9, aw, 18); g.strokeStyle = '#000'; g.lineWidth = 1; g.strokeRect(Math.round(mid[0] - aw / 2) + 0.5, Math.round(mid[1] - 9) + 0.5, Math.round(aw), 18); g.restore(); txt(g, asp[0], mid[0], mid[1] + 1, T.xs);
    // 四象：写在星盘四角
    var half = R + band + (small ? 26 : 34);
    [[1, -1], [1, 1], [-1, 1], [-1, -1]].forEach(function (d, j) { var x = cx + d[0] * half * 0.86, y = cy + d[1] * half * 0.86, s = SIXIANG[j]; txt(g, s[0], x, y - 9, T.xs); txt(g, s[1], x, y + 9, T.small); });
    return asp;
  }
  function skyLegend(g, x0, W, y, D, T, k, small, asp) { // 读法：日 / 月 / 升 / 相位，各一行
    var CW = W - x0 * 2, Q = root.QIGE, top = D.ge.top, sec = D.ge.sec, rise = D.ge.rise, y0 = y, lh = small ? 22 : 27, ind = small ? 30 : 38;
    var row = function (tag, head, body) {
      pill(g, tag, x0 + 12, y + 9, T.xs, k); txt(g, head, x0 + ind, y + 9, T.body, 'left');
      g.font = T.body; var hw = g.measureText(head).width; g.font = T.bodyN; var L2 = wrap(g, body, CW - ind - hw - 10);
      if (L2.length === 1) { txt(g, body, x0 + ind + hw + 10, y + 9, T.bodyN, 'left'); y += lh; }
      else { y += lh; g.font = T.bodyN; wrap(g, body, CW - ind).forEach(function (l) { txt(g, l, x0 + ind, y + 8, T.bodyN, 'left'); y += lh - 3; }); }
    };
    var q1 = Q[top], q2 = Q[sec], q3 = Q[rise];
    row('日', '本命 · ' + q1.dim, cnPct(D.ge.v[top]) + '　' + q1.verdict);
    g.font = T.mid + 'px ' + SANS; brush(g, '「' + q1.line + '」', W / 2, y + T.mid * 0.6 + 2, Math.min(T.mid, (CW - 10) / (Array.from(q1.line).length + 2)), { gap: 0.02 }); y += T.mid + 14;
    row('月', '心性 · ' + q2.dim, q2.moon);
    row('升', '初见 · ' + q3.dim, q3.rise + '（' + D.ge.sc + '时开局，' + XIU[D.ge.xiu] + '宿正东升）');
    row('相', '日月' + asp[0], asp[1]);
    y += 4; g.font = T.xs;
    var note = '西方星盘看日、月、上升与相位；这里借二十八宿、四象与天河的画法：八颗命星就是这一程的八道工序，离圆心越远越见长。是游戏里的一面镜子，不是占卜。';
    wrap(g, note, CW).forEach(function (l) { txt(g, l, x0, y + 8, T.xs, 'left'); y += 17; });
    return y - y0;
  }
  // 这一程：回到数字版——四栏「走了 / 敲了 / 转了 / 停了」+ 大数字 + 单位，栏间竖线
  function statsRow(g, x0, y, w, D, T, k, small) {
    var st = D.stats || {}, vals = [['走了', st.steps | 0, '步'], ['敲了', st.knocks | 0, '锤'], ['转了', st.turns | 0, '回'], ['停了', Math.max(1, st.mins | 0), '分钟']];
    var h = small ? 84 : 108, cw = w / 4;
    rule(g, x0, x0 + w, y, Math.max(1, Math.round(1.5 * k)));
    vals.forEach(function (v, j) {
      var cx = x0 + cw * (j + 0.5); txt(g, v[0], cx, y + (small ? 22 : 28), T.label);
      g.font = T.num; var nw = g.measureText(String(v[1])).width; g.font = T.unit; var uw = g.measureText(v[2]).width, gap = small ? 3 : 5, tot = nw + gap + uw, by = y + h - (small ? 14 : 18);
      txt(g, String(v[1]), cx - tot / 2, by, T.num, 'left', 'alphabetic'); txt(g, v[2], cx - tot / 2 + nw + gap, by, T.unit, 'left', 'alphabetic');
      if (j) g.fillRect(Math.round(x0 + cw * j), Math.round(y + 12 * k), Math.max(2, Math.round(2 * k)), Math.round(h - 24 * k));
    });
    rule(g, x0, x0 + w, y + h, Math.max(1, Math.round(1.5 * k)));
    return h;
  }
  function renderS(D, opt) {
    opt = opt || {}; if (!D.ge) D.ge = { v: [0.6, 0.6, 0.6, 0.66, 0.6, 0.6, 0.6, 0.6], top: 3, sec: 2, rise: 0, xiu: 0, sc: '子' }; // 没有器格数据时的保底
    var W = opt.width || 576, small = W < 500, k = W / 576, M = small ? 14 : 20, CW = W - M * 2, T = FT(W);
    CURT = { big: T.big, name: T.name, ge: T.ge, mid: T.mid, body: T.body, bodyN: T.bodyN, small: T.small, xs: T.xs, num: T.num, NAME: T.NAME };
    try {
      var c = cv(W, 3400), g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
      var F = D.form || {}, y = 10, seed = hash((D.name || '') + '|' + (D.no || '') + '|' + (F.id || ''));
      y += meander(g, M, W - M, y + 4, small ? 4 : 5) + (small ? 12 : 16);
      brush(g, '成器', W / 2, y + T.big / 2, T.big, { gap: 0.14 }); y += T.big + 10;
      spaced(g, '七道工序 · 一只器', W / 2, y, T.small, small ? 3 : 5); y += small ? 18 : 22;
      // 一、完整器形
      var ph = small ? 330 : 470; vesselPlate(g, D, M, y, CW, ph, small ? 0.72 : 1); y += ph + 12;
      var nm = F.full || F.name || '', ns = Math.min(T.name, (CW - 16) / Math.max(1, Array.from(nm).length * 1.03));
      brush(g, nm, W / 2, y + ns / 2, ns, { gap: 0.03 }); y += ns + 10;
      txt(g, (F.meta || '').replace(/\s*·\s*/g, ' · '), W / 2, y + 4, T.small); y += 22;
      if (D.craft) { g.font = T.xs; wrap(g, D.craft, CW).forEach(function (l) { txt(g, l, W / 2, y + 4, T.xs); y += 18; }); }
      // 二、器格 · 星图
      y += 10; sectionQ(g, W, M, y, '器 格 · 星 图', small ? 0.8 : 1); y += 12;
      var R = small ? 128 : 196, band = small ? 14 : 30, box = R + band + (small ? 44 : 56);
      var asp = skyChart(g, W / 2, y + box, R, D, T, small ? 0.8 : 1, seed, small); y += box * 2 + 4;
      y += skyLegend(g, M, W, y, D, T, small ? 0.8 : 1, small, asp) + 12;
      // 三、这一程
      y += statsRow(g, M, y, CW, D, T, small ? 0.8 : 1, small) + (small ? 14 : 18);
      // 四、姓名与印章
      var qs = small ? 104 : 140, sk = small ? 0.78 : 1;
      txt(g, (D.name || '阿蓝') + '　制', M + 2, y + 18, T.NAME, 'left');
      txt(g, D.date || '', M + 2, y + (small ? 48 : 56), T.small, 'left'); txt(g, '器谱第 ' + (D.no || '----') + ' 号', M + 2, y + (small ? 68 : 80), T.small, 'left');
      seal(g, W - M - qs - (small ? 14 : 22), y + (small ? 50 : 64), D.name || '阿蓝', sk, seed, true);
      qrBlock(g, W - M - qs, y, qs, D.url || ('https://example.com/chengqi/q/' + (D.no || 0)), sk, '扫码看这只器（链接待定）'); y += qs + (small ? 24 : 28);
      var sb = small ? 70 : 92; g.save(); g.setLineDash([4, 4]); g.strokeStyle = '#000'; g.lineWidth = 1; g.strokeRect(M + 0.5, Math.round(y) + 0.5, sb, sb); g.restore(); txt(g, '盖 印 处', M + sb / 2, y + sb / 2, T.xs);
      var fx = M + sb + 12, fw = W - M - fx; g.font = T.xs; var notes = []; if (F.card) notes = notes.concat(wrap(g, '实物：' + F.card, fw)); notes = notes.concat(wrap(g, '一款关于景泰蓝七道工序的游戏 · 每个人成的器、器格、星图都不一样', fw)); notes = notes.concat(wrap(g, '热敏纸怕光、怕热、怕塑料袋——夹进书里，能留得久一些', fw));
      notes.forEach(function (l, i) { txt(g, l, fx, y + 10 + i * 18, T.xs, 'left'); }); y += Math.max(sb, notes.length * 18 + 4) + 14;
      y += meander(g, M, W - M, y + 4, small ? 4 : 5) + 18;
      g.save(); g.setLineDash([8, 6]); g.strokeStyle = '#000'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, Math.round(y) + 0.5); g.lineTo(W, Math.round(y) + 0.5); g.stroke(); g.restore();
      g.font = T.xs; var cut = '沿虚线撕下 · 夹进书里', cw2 = g.measureText(cut).width + 20; g.fillStyle = '#fff'; g.fillRect(W / 2 - cw2 / 2, y - 10, cw2, 20); txt(g, cut, W / 2, y + 1, T.xs);
      y += 26;
      return binarize(c, W, Math.ceil(y));
    } finally { CURT = null; }
  }
  root.QIPRINT = { render: renderS, renderS: renderS, render13: render, renderV: renderV, renderQ: renderQ, escpos: escpos, raster: raster, mock: mock, brush: brush, CH: CH, SANS: SANS, SERIF: SERIF };
})(typeof window !== 'undefined' ? window : this);
