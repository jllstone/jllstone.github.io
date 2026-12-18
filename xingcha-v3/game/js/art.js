/* 星槎 · 美术：背景、道具、人物（全部程序化矢量绘制） */
'use strict';
(function () {
  const { lerp, clamp, rgb, mixc, css, shade, Cam, proj, poly, Draw, fogMix, TAU } = ENG;
  let ctx; const setCtx = c => ctx = c;

  /* ---------- 随机 ---------- */
  function rng(seed) { let s = seed >>> 0 || 1; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; }

  /* ---------- 纸纹 ---------- */
  let paper = null;
  function makePaper(w, h) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d');
    const id = g.createImageData(w, h); const r = rng(7);
    for (let i = 0; i < id.data.length; i += 4) { const v = 128 + (r() - .5) * 38; id.data[i] = id.data[i + 1] = id.data[i + 2] = v; id.data[i + 3] = 255; }
    g.putImageData(id, 0, 0);
    g.globalAlpha = .08; g.strokeStyle = '#000';
    for (let i = 0; i < w * h / 9000; i++) { g.lineWidth = r() * 1.2; g.beginPath(); const x = r() * w, y = r() * h, a = r() * TAU, l = 6 + r() * 30; g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * .5 + r() * 6, y + Math.sin(a) * l * .5 + r() * 6, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); }
    return c;
  }
  function drawPaper(W, H, alpha) {
    if (!paper) paper = makePaper(512, 512);
    ctx.save(); ctx.globalAlpha = alpha === undefined ? .18 : alpha; ctx.globalCompositeOperation = 'overlay';
    const p = ctx.createPattern(paper, 'repeat'); ctx.fillStyle = p; ctx.fillRect(0, 0, W, H); ctx.restore();
  }
  // 手机版纸纹：把 overlay 纸纹换成预合成的明暗颗粒（source-over），视觉接近、成本低
  let grainC = null;
  function grain(W, H, alpha) {
    if (!grainC) { grainC = document.createElement('canvas'); grainC.width = grainC.height = 256; const g = grainC.getContext('2d'); const id = g.createImageData(256, 256); const r = rng(7);
      for (let i = 0; i < id.data.length; i += 4) { const v = r() - .5; const c = v > 0 ? 255 : 40; id.data[i] = id.data[i + 1] = id.data[i + 2] = c; id.data[i + 3] = Math.abs(v) * 2 * 46; }
      g.putImageData(id, 0, 0); }
    ctx.save(); ctx.globalAlpha = Math.min(1, (alpha === undefined ? .18 : alpha) * 3.2); ctx.fillStyle = ctx.createPattern(grainC, 'repeat'); ctx.fillRect(0, 0, W, H); ctx.restore();
  }
  function vignette(W, H, col, k) {
    const g = ctx.createRadialGradient(W / 2, H * .45, Math.min(W, H) * .35, W / 2, H / 2, Math.max(W, H) * .78);
    g.addColorStop(0, css(col, 0)); g.addColorStop(1, css(col, k === undefined ? .45 : k)); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }

  /* ---------- 背景元素 ---------- */
  function sky(W, H, stops) {
    const g = ctx.createLinearGradient(0, 0, 0, H); stops.forEach(s => g.addColorStop(s[0], s[1])); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  function disc(x, y, r, col, glow) {
    if (glow) { const g = ctx.createRadialGradient(x, y, r * .5, x, y, r * glow); g.addColorStop(0, css(col, .35)); g.addColorStop(1, css(col, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * glow, 0, TAU); ctx.fill(); }
    ctx.fillStyle = css(col); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  }
  // 青绿山水层：峰顶石青，山脚石绿，底部化入云雾
  function mountains(W, H, o) {
    const r = rng(o.seed || 3); const base = o.base * H, amp = o.amp * H;
    const pts = []; const n = o.n || 7; let x = -W * .1;
    while (x < W * 1.1) {
      const w = (o.w || .18) * W * (.6 + r() * .8); const h = amp * (.4 + r() * .6);
      pts.push([x, base]); // 谷
      const px = x + w * (.35 + r() * .3);
      // 峰（带侧峰）
      pts.push([x + w * .15, base - h * .35 * r()]);
      pts.push([px - w * .08, base - h * .85]);
      pts.push([px, base - h]);
      pts.push([px + w * .06, base - h * .9]);
      pts.push([x + w * .8, base - h * .3 * r()]);
      x += w;
    }
    pts.push([W * 1.1, base]);
    ctx.beginPath(); ctx.moveTo(-W * .1, H);
    for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[i + 1] || p; ctx.quadraticCurveTo(p[0], p[1], (p[0] + q[0]) / 2, (p[1] + q[1]) / 2); }
    ctx.lineTo(W * 1.1, H); ctx.closePath();
    const g = ctx.createLinearGradient(0, base - amp, 0, base + (o.fade || .12) * H);
    g.addColorStop(0, css(o.top)); g.addColorStop(.55, css(o.mid || o.top)); g.addColorStop(1, css(o.bottom, o.bottomA === undefined ? 0 : o.bottomA));
    ctx.fillStyle = g; ctx.fill();
    if (o.ink) { ctx.strokeStyle = css(o.ink, .25); ctx.lineWidth = 1.2; ctx.stroke(); }
    // 皴点
    if (o.dots) { ctx.fillStyle = css(o.dots, .25); for (let i = 0; i < 160; i++) { const p = pts[(r() * pts.length) | 0]; ctx.beginPath(); ctx.arc(p[0] + (r() - .5) * 40, p[1] + r() * 50, 1 + r() * 2, 0, TAU); ctx.fill(); } }
  }
  function mist(W, H, y, h, col, a) {
    const g = ctx.createLinearGradient(0, y - h, 0, y + h); g.addColorStop(0, css(col, 0)); g.addColorStop(.5, css(col, a)); g.addColorStop(1, css(col, 0)); ctx.fillStyle = g; ctx.fillRect(0, y - h, W, h * 2);
  }
  // 海水江崖纹式波浪
  function sea(W, H, y0, c1, c2, line, t, o = {}) {
    const g = ctx.createLinearGradient(0, y0, 0, H); g.addColorStop(0, css(c1)); g.addColorStop(1, css(c2)); ctx.fillStyle = g; ctx.fillRect(0, y0, W, H - y0);
    ctx.save(); ctx.strokeStyle = css(line, o.la || .35);
    const rows = o.rows || 14;
    for (let i = 0; i < rows; i++) {
      const k = i / rows, y = y0 + (H - y0) * (k * k * .95 + .02), sc = .4 + k * 1.8;
      const r = 14 * sc, off = ((t * (8 + k * 14)) + i * 37) % (r * 4);
      ctx.lineWidth = .6 + k * 1.3; ctx.beginPath();
      for (let x = -r * 4 + off; x < W + r * 4; x += r * 4) { ctx.moveTo(x - r, y); ctx.arc(x, y, r, Math.PI, 0); }
      ctx.stroke();
      if (k > .4 && o.curl !== false) { ctx.lineWidth *= .6; ctx.beginPath(); for (let x = -r * 2 + off; x < W + r * 4; x += r * 4) { ctx.moveTo(x - r * .55, y); ctx.arc(x, y, r * .55, Math.PI, 0); } ctx.stroke(); }
    }
    ctx.restore();
  }
  // 祥云
  function cloud(x, y, s, col, a) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.fillStyle = css(col, a); ctx.strokeStyle = css(shade(col, .8), a * .8); ctx.lineWidth = 1.5 / s;
    ctx.beginPath();
    ctx.moveTo(-60, 10); ctx.bezierCurveTo(-70, -10, -40, -22, -28, -8); ctx.bezierCurveTo(-26, -34, 8, -40, 14, -14); ctx.bezierCurveTo(26, -30, 58, -22, 52, 0); ctx.bezierCurveTo(70, 0, 72, 14, 58, 14); ctx.lineTo(-60, 14); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(-6, -10, 9, Math.PI * .9, Math.PI * 2.4); ctx.stroke(); ctx.beginPath(); ctx.arc(30, -6, 7, Math.PI * .9, Math.PI * 2.4); ctx.stroke();
    ctx.restore();
  }
  function stars(W, H, n, seed, t, col, ymax) {
    const r = rng(seed); ctx.fillStyle = css(col || '#f4e6b8');
    for (let i = 0; i < n; i++) { const x = r() * W, y = r() * H * (ymax || .6), s = (r() * r() * 2.6 + .5) * Math.max(1, W / 1100), tw = .5 + .5 * Math.sin(t * (1 + r() * 2) + i); ctx.globalAlpha = .3 + .6 * tw; ctx.beginPath(); ctx.arc(x, y, s, 0, TAU); ctx.fill(); }
    ctx.globalAlpha = 1;
  }
  function birds(W, H, t, n, col, seed) {
    const r = rng(seed || 11); ctx.strokeStyle = css(col, .7); ctx.lineWidth = 1.4;
    for (let i = 0; i < n; i++) { const x = ((r() * W + t * (14 + r() * 10)) % (W + 200)) - 100, y = H * (.12 + r() * .2) + Math.sin(t + i) * 6, s = 5 + r() * 5, f = Math.sin(t * 6 + i * 2) * .5; ctx.beginPath(); ctx.moveTo(x - s, y - s * f); ctx.quadraticCurveTo(x - s * .4, y - s * .4, x, y); ctx.quadraticCurveTo(x + s * .4, y - s * .4, x + s, y - s * f); ctx.stroke(); }
  }
  function rain(W, H, t, a) {
    ctx.save(); ctx.strokeStyle = `rgba(220,230,240,${a})`; ctx.lineWidth = 1; const r = rng(5);
    for (let i = 0; i < 220; i++) { const x = (r() * W * 1.3 + t * 300) % (W * 1.3) - W * .15, y = (r() * H + t * 900 * (0.7 + r() * .3)) % H; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 8, y + 24); ctx.stroke(); }
    ctx.restore();
  }
  function motes(W, H, t, col, n, seed, up) {
    const r = rng(seed || 9);
    for (let i = 0; i < n; i++) { const sp = 6 + r() * 12; const x = (r() * W + Math.sin(t * .3 + i) * 30), y = ((r() * H - t * sp * (up ? 1 : -1)) % H + H) % H; const a = .25 + .35 * Math.sin(t * 1.5 + i * 3); ctx.fillStyle = css(col, Math.max(0, a)); ctx.beginPath(); ctx.arc(x, y, 1 + r() * 2, 0, TAU); ctx.fill(); }
  }

  function bgShip(x, y, k, col, sail, a) {
    ctx.save(); ctx.globalAlpha = a === undefined ? 1 : a; ctx.fillStyle = col;
    ctx.beginPath(); ctx.moveTo(x - k * .9, y - k * .25); ctx.quadraticCurveTo(x, y + k * .12, x + k * 1.1, y - k * .35); ctx.lineTo(x + k * .8, y - k * .05); ctx.lineTo(x - k * .6, y - k * .02); ctx.closePath(); ctx.fill();
    for (let i = 0; i < 3; i++) { const mx = x - k * .4 + i * k * .45, hh = k * (1 - Math.abs(i - 1) * .2); ctx.fillStyle = col; ctx.fillRect(mx - k * .02, y - k * .25 - hh, k * .04, hh); ctx.fillStyle = sail; ctx.beginPath(); ctx.moveTo(mx - k * .25, y - k * .3 - hh * .9); ctx.lineTo(mx + k * .2, y - k * .3 - hh * .95); ctx.lineTo(mx + k * .22, y - k * .35); ctx.lineTo(mx - k * .23, y - k * .35); ctx.fill(); }
    ctx.restore();
  }

  /* ---------- 建筑道具 ---------- */
  const P = {};
  const box = (p, T, N, W, x0, y0, z0, x1, y1, z1, m, al) => Draw.box(T, N, x0, y0, z0, x1, y1, z1, m, W, al);
  const M = c => ({ t: shade(c, 1.08), r: shade(c, .9), l: shade(c, .74) });
  P.pillar = (p, T, N, W) => { const [x, y, z] = p.at, w = p.w || .14, h = p.h || 1; box(p, T, N, W, x - w / 2, y, z - w / 2, x + w / 2, y + h, z + w / 2, M(p.c || '#b23a2a')); };
  P.box = (p, T, N, W) => { box(p, T, N, W, p.a[0], p.a[1], p.a[2], p.b[0], p.b[1], p.b[2], p.m || M(p.c || '#888'), p.alpha); };
  // 庑殿 / 歇山顶（起翘）
  P.roof = (p, T, N, W) => {
    const [x0, z0, x1, z1] = p.rect, y = p.y, h = p.h || .6, ov = p.ov === undefined ? .18 : p.ov;
    const c = rgb(p.c || '#2f3b3a'), up = p.up === undefined ? .12 : p.up;
    const X0 = x0 - ov, X1 = x1 + ov, Z0 = z0 - ov, Z1 = z1 + ov;
    const long = (X1 - X0) >= (Z1 - Z0);
    const r0 = long ? [lerp(X0, X1, .28), y + h, (Z0 + Z1) / 2] : [(X0 + X1) / 2, y + h, lerp(Z0, Z1, .28)];
    const r1 = long ? [lerp(X0, X1, .72), y + h, (Z0 + Z1) / 2] : [(X0 + X1) / 2, y + h, lerp(Z0, Z1, .72)];
    const A = [X0, y + up, Z0], B = [X1, y + up, Z0], C = [X1, y + up, Z1], D = [X0, y + up, Z1];
    const mid = (a, b) => [(a[0] + b[0]) / 2, y - .02, (a[2] + b[2]) / 2];
    const faces = long ? [[A, B, r1, r0, [0, .6, -1]], [D, C, r1, r0, [0, .6, 1]], [A, D, r0, null, [-1, .6, 0]], [B, C, r1, null, [1, .6, 0]]]
      : [[A, D, r1, r0, [-1, .6, 0]], [B, C, r1, r0, [1, .6, 0]], [A, B, r0, null, [0, .6, -1]], [D, C, r1, null, [0, .6, 1]]];
    const fl = faces.map(f => { const pts = f[3] ? [f[0], mid(f[0], f[1]), f[1], f[2], f[3]] : [f[0], mid(f[0], f[1]), f[1], f[2]]; const n = N(f[4]); return { pts, n, d: pts.reduce((s, q) => { const w = T(q); return s + w[0] + w[1] + w[2]; }, 0) / pts.length }; });
    fl.sort((a, b) => a.d - b.d);
    for (const f of fl) {
      if (f.n[0] + f.n[1] + f.n[2] < -0.3) continue;
      const lit = clamp(.62 + .38 * (f.n[1] * .5 + f.n[0] * .35 + f.n[2] * .15), .4, 1.15);
      const col = css(fogMix(shade(c, lit), y + h, W));
      const sp = Draw.quad(T, f.pts, col, css(shade(c, .55)), Math.max(.8, Cam.s * .02));
      // 瓦垄
      ctx.save(); ctx.globalAlpha = .25; ctx.strokeStyle = css(shade(c, .5)); ctx.lineWidth = Math.max(.5, Cam.s * .01);
      for (let i = 1; i < 7; i++) { const t = i / 7; const a = Draw.pt(T, [lerp(f.pts[0][0], f.pts[2][0], t), lerp(f.pts[0][1], f.pts[2][1], t), lerp(f.pts[0][2], f.pts[2][2], t)]); const b = Draw.pt(T, [lerp(f.pts[0][0], f.pts[2][0], t) * .4 + (f.pts[3][0] * .6), lerp(f.pts[0][1], f.pts[2][1], t) * .4 + f.pts[3][1] * .6, lerp(f.pts[0][2], f.pts[2][2], t) * .4 + f.pts[3][2] * .6]); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
      ctx.restore();
    }
    // 正脊 + 鸱吻
    const a = Draw.pt(T, r0), b = Draw.pt(T, r1);
    ctx.strokeStyle = css(p.ridge || shade(c, .45)); ctx.lineWidth = Math.max(1.5, Cam.s * .06); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    ctx.fillStyle = css(p.ridge || shade(c, .45));
    for (const q of [a, b]) { ctx.beginPath(); ctx.ellipse(q[0], q[1] - Cam.s * .08, Cam.s * .05, Cam.s * .09, 0, 0, TAU); ctx.fill(); }
    // 檐角起翘
    ctx.strokeStyle = css(shade(c, .5)); ctx.lineWidth = Math.max(1, Cam.s * .03);
    for (const q of [A, B, C, D]) { const s = Draw.pt(T, q); ctx.beginPath(); ctx.moveTo(s[0], s[1]); ctx.quadraticCurveTo(s[0], s[1] - Cam.s * .05, s[0] + (s[0] > (a[0] + b[0]) / 2 ? 1 : -1) * Cam.s * .1, s[1] - Cam.s * .14); ctx.stroke(); }
    ctx.lineCap = 'butt';
  };
  // 亭/殿：柱 + 额枋 + 屋顶
  // 殿/亭拆成「墙 · 各柱 · 檐顶」分别排序，亭内的碑与人不再前后错乱
  const hallCols = p => { const [x0, z0, x1, z1] = p.rect; return p.cols || [[x0 + .12, z0 + .12], [x1 - .12, z0 + .12], [x1 - .12, z1 - .12], [x0 + .12, z1 - .12]]; };
  function hallParts(p) {
    const [x0, z0, x1, z1] = p.rect, y = p.y, h = p.h || 1.1, b = p.depthBias || 0, out = [];
    if (p.wall) out.push({ k: 'wall', d: (x0 + x1) / 2 + (z0 + z1) / 2 + y + h / 2 + b });
    hallCols(p).forEach((c, i) => out.push({ k: 'col', i, d: c[0] + c[1] + y + h / 2 + (p.wall ? b + .3 : 0) }));
    out.push({ k: 'roof', d: (x0 + x1) / 2 + (z0 + z1) / 2 + y + h + 1.2 + (p.wall ? b : 0) });
    return out;
  }
  P.hall = (p, T, N, W, t, part) => {
    const [x0, z0, x1, z1] = p.rect, y = p.y, h = p.h || 1.1;
    const k = part ? part.k : 'all';
    if (p.wall && (k === 'wall' || k === 'all')) box(p, T, N, W, x0 + .14, y, z0 + .14, x1 - .14, y + h * .92, z1 - .14, M(p.wall));
    if (k === 'col' || k === 'all') hallCols(p).forEach((c, i) => { if (k === 'all' || i === part.i) P.pillar({ at: [c[0], y, c[1]], h, c: p.pc || '#b23a2a', w: .12 }, T, N, W); });
    if (k === 'roof' || k === 'all') {
      box(p, T, N, W, x0, y + h - .14, z0, x1, y + h, z1, M(p.beam || '#2c5b55'));
      P.roof({ rect: [x0, z0, x1, z1], y: y + h, h: p.rh || .7, c: p.rc, ov: p.ov, ridge: p.ridge }, T, N, W);
      if (p.roof2) P.roof({ rect: [x0 + .25, z0 + .25, x1 - .25, z1 - .25], y: y + h + (p.rh || .7) * .75, h: (p.rh || .7) * .8, c: p.rc, ov: .1, ridge: p.ridge }, T, N, W);
    }
  };
  // 楼阁宝塔：逐层收分
  P.pagoda = (p, T, N, W) => {
    const [x, y, z] = p.at; let w = p.w || .9; const n = p.n || 5, lh = p.lh || .55;
    let yy = y;
    for (let i = 0; i < n; i++) {
      box(p, T, N, W, x - w / 2, yy, z - w / 2, x + w / 2, yy + lh, z + w / 2, M(p.body || '#efe6d2'));
      if (p.door) { const on = !p.lit || i < p.lit(); // 两个可见立面各开一窗（拱形），点亮时透出暖光
        for (const f of [[w / 2 + .001, 0], [0, w / 2 + .001]]) {
          const c0 = [x + f[0], yy + lh * .42, z + f[1]], ax = f[0] ? [0, 0, 1] : [1, 0, 0], ww = w * .17, hh = lh * .3;
          const q = [[-ww, -hh], [ww, -hh], [ww, hh * .35], [ww * .55, hh * .85], [0, hh], [-ww * .55, hh * .85], [-ww, hh * .35]].map(([u, v]) => Draw.pt(T, [c0[0] + ax[0] * u, c0[1] + v, c0[2] + ax[2] * u]));
          const m = Draw.pt(T, c0); if (p.lit && on) glow(m[0], m[1], Cam.s * .8, '#ffcf6e', .5);
          poly(q, css(p.lit ? (on ? '#fff0b8' : '#55625d') : p.door), css('#7a6a4a', .5), Math.max(.6, Cam.s * .012));
        } }
      P.roof({ rect: [x - w / 2, z - w / 2, x + w / 2, z + w / 2], y: yy + lh, h: .22, ov: .16, up: .06, c: p.rc || '#3a6b5e' }, T, N, W);
      yy += lh + .12; w *= p.taper || .86;
    }
    // 塔刹
    const a = Draw.pt(T, [x, yy, z]), b = Draw.pt(T, [x, yy + .6, z]);
    ctx.strokeStyle = css(p.spire || '#c9a24a'); ctx.lineWidth = Math.max(1.5, Cam.s * .05); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    for (let i = 0; i < 4; i++) { ctx.beginPath(); ctx.ellipse(a[0], lerp(a[1], b[1], .2 + i * .17), Cam.s * (.09 - i * .015), Cam.s * .03, 0, 0, TAU); ctx.fillStyle = css(p.spire || '#c9a24a'); ctx.fill(); }
    if (p.lamps) { for (let i = 0; i < n; i++) { if (p.lit && i >= p.lit()) continue; const yy2 = y + i * (lh + .12) + lh * .5; for (const s of [-1, 1]) { const q = Draw.pt(T, [x + (s > 0 ? (p.w || .9) * Math.pow(p.taper || .86, i) / 2 + .2 : 0), yy2 + lh * .5, z + (s < 0 ? (p.w || .9) * Math.pow(p.taper || .86, i) / 2 + .2 : 0)]); glow(q[0], q[1], Cam.s * .55, '#ffd27a', .8); } } if (p.lit && p.lit() >= n) glow(Draw.pt(T, [x, y + n * (lh + .12) * .5, z])[0], Draw.pt(T, [x, y + n * (lh + .12) * .5, z])[1], Cam.s * n * .55, '#ffd27a', .22); }
  };
  function glow(x, y, r, col, a) { const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, css(col, a)); g.addColorStop(.3, css(col, a * .4)); g.addColorStop(1, css(col, 0)); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
  // 桅杆 + 中式硬帆（竹篾撑条）
  P.sail = (p, T, N, W, t) => {
    const [x, y, z] = p.at, h = p.h || 3, sw = p.sw || 1.6, ang = (p.ang ? p.ang() : 0);
    const top = [x, y + h, z];
    const a = Draw.pt(T, [x, y, z]), b = Draw.pt(T, top);
    ctx.strokeStyle = css('#4a3424'); ctx.lineWidth = Math.max(2, Cam.s * .07); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
    const furl = p.furl ? p.furl() : 0; const sh = (h - .5) * (1 - furl * .8);
    const ca = Math.cos(ang), sa = Math.sin(ang), bulge = p.wind ? p.wind() : 0;
    // 中式硬帆：前缘贴桅、后缘外弧如扇，顶桁上扬，竹篾撑条分格
    const P2 = (u, v) => { const off = (u - .22) * sw; const bl = Math.sin(v * Math.PI) * bulge * .25 * Math.sin(u * Math.PI); return [x + off * ca - bl * sa, y + h - .15 - v * sh + u * (1 - v) * .38, z + off * sa + bl * ca]; };
    const edge = v => 1 + .16 * Math.sin(v * Math.PI) - .08 * (1 - v); // 后缘外凸
    const col = rgb(p.c || '#c8553d'), lit = .86 + .14 * Math.abs(ca), n = 24;
    const out = []; for (let i = 0; i <= n; i++) out.push(P2(0, i / n)); for (let i = n; i >= 0; i--) out.push(P2(edge(i / n), i / n));
    const sp = out.map(q => Draw.pt(T, q));
    const gt = Draw.pt(T, P2(.5, 0)), gb = Draw.pt(T, P2(.5, 1)); const gr = ctx.createLinearGradient(gt[0], gt[1], gb[0], gb[1]);
    gr.addColorStop(0, css(shade(col, lit * 1.06))); gr.addColorStop(1, css(shade(col, lit * .82)));
    poly(sp, gr, css(shade(col, .55), .8), Math.max(.8, Cam.s * .02));
    ctx.strokeStyle = css('#3b2a1e', .55); ctx.lineWidth = Math.max(.8, Cam.s * .022);
    for (let i = 1; i < 7; i++) { const v = i / 7; const a2 = Draw.pt(T, P2(0, v)), b2 = Draw.pt(T, P2(edge(v), v)); ctx.beginPath(); ctx.moveTo(a2[0], a2[1]); ctx.lineTo(b2[0], b2[1]); ctx.stroke(); }

    if (p.lamp && p.lamp()) { glow(b[0], b[1], Cam.s * 1.4, '#ffe6a0', .9); disc(b[0], b[1], Cam.s * .09, '#fff6d8'); }
    if (p.flag) { ctx.fillStyle = css('#b8452f'); const w = Math.sin(t * 3) * Cam.s * .06; ctx.beginPath(); ctx.moveTo(b[0], b[1]); ctx.quadraticCurveTo(b[0] + Cam.s * .25, b[1] + w, b[0] + Cam.s * .5, b[1] + Cam.s * .05 + w); ctx.lineTo(b[0], b[1] + Cam.s * .18); ctx.fill(); }
  };
  P.lantern = (p, T, N, W, t) => {
    const s = Draw.pt(T, p.at); const on = p.on ? p.on() : true;
    if (on) glow(s[0], s[1], Cam.s * (p.r || .9), p.gc || '#ffcf6e', .7 + .1 * Math.sin(t * 3));
    ctx.fillStyle = css(on ? (p.c || '#d2482e') : '#6d4a3d'); ctx.beginPath(); ctx.ellipse(s[0], s[1], Cam.s * .1, Cam.s * .13, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = css('#2b2b2b'); ctx.fillRect(s[0] - Cam.s * .05, s[1] - Cam.s * .16, Cam.s * .1, Cam.s * .03); ctx.fillRect(s[0] - Cam.s * .05, s[1] + Cam.s * .13, Cam.s * .1, Cam.s * .03);
  };
  P.stele = (p, T, N, W) => {
    const [x, y, z] = p.at, w = p.w || .5, d = p.d || .18, h = p.h || 1.1;
    box(p, T, N, W, x - w / 2 - .08, y, z - d / 2 - .12, x + w / 2 + .08, y + .2, z + d / 2 + .12, M(p.base || '#7d7568'));
    box(p, T, N, W, x - w / 2, y + .2, z - d / 2, x + w / 2, y + .2 + h, z + d / 2, M(p.c || '#5e6a68'));
    // 碑额 半圆
    const cTop = Draw.pt(T, [x, y + .2 + h, z + d / 2]); ctx.fillStyle = css(shade(p.c || '#5e6a68', .9)); ctx.beginPath(); ctx.ellipse(cTop[0], cTop[1], Cam.s * w * .48, Cam.s * .18, 0, Math.PI, 0); ctx.fill();
    // 字行（+z 面）
    if (p.text !== false) {
      ctx.strokeStyle = css(p.ink || '#e8dcc0', .7); ctx.lineWidth = Math.max(.7, Cam.s * .02);
      const lines = p.lines || 4;
      for (let i = 0; i < lines; i++) { const u = x - w / 2 + w * (i + .5) / lines; const a = Draw.pt(T, [u, y + .2 + h * .85, z + d / 2 + .002]), b = Draw.pt(T, [u, y + .35, z + d / 2 + .002]); ctx.setLineDash([Cam.s * .05, Cam.s * .03]); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
      ctx.setLineDash([]);
    }
  };
  P.tree = (p, T, N, W, t) => {
    const s = Draw.pt(T, p.at); const k = Cam.s * (p.s || 1);
    const sw = Math.sin(t * 1.2 + s[0] * .01) * k * .03;
    if (p.style === 'palm') {
      ctx.strokeStyle = css('#6b5136'); ctx.lineWidth = k * .07; ctx.beginPath(); ctx.moveTo(s[0], s[1]); ctx.quadraticCurveTo(s[0] + k * .2, s[1] - k * .8, s[0] + k * .1 + sw, s[1] - k * 1.5); ctx.stroke();
      const hx = s[0] + k * .1 + sw, hy = s[1] - k * 1.5; ctx.fillStyle = css(p.c || '#3f7d5c');
      for (let i = 0; i < 7; i++) { const a = -Math.PI / 2 + (i - 3) * .55 + sw * .02; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.quadraticCurveTo(hx + Math.cos(a) * k * .5, hy + Math.sin(a) * k * .5 - k * .15, hx + Math.cos(a) * k * .75, hy + Math.sin(a) * k * .75 + k * .2); ctx.quadraticCurveTo(hx + Math.cos(a) * k * .4, hy + Math.sin(a) * k * .3, hx, hy); ctx.fill(); }
    } else if (p.style === 'willow') {
      ctx.strokeStyle = css('#5b4a3a'); ctx.lineWidth = k * .06; ctx.beginPath(); ctx.moveTo(s[0], s[1]); ctx.lineTo(s[0], s[1] - k * .8); ctx.stroke();
      ctx.strokeStyle = css(p.c || '#8bb174', .8); ctx.lineWidth = k * .02;
      for (let i = 0; i < 14; i++) { const ox = (i - 7) * k * .05; ctx.beginPath(); ctx.moveTo(s[0] + ox * .3, s[1] - k * .85); ctx.quadraticCurveTo(s[0] + ox, s[1] - k * .8, s[0] + ox * 1.4 + sw * 2, s[1] - k * (.2 + (i % 3) * .1)); ctx.stroke(); }
    } else { // 松：层叠墨团
      ctx.strokeStyle = css('#4e3b2c'); ctx.lineWidth = k * .06; ctx.beginPath(); ctx.moveTo(s[0], s[1]); ctx.quadraticCurveTo(s[0] - k * .15, s[1] - k * .4, s[0] + k * .05, s[1] - k * .9); ctx.stroke();
      const c = rgb(p.c || '#2f5d50');
      [[-.25, -.55, .3], [.22, -.7, .26], [-.05, -.92, .28], [.05, -1.12, .2]].forEach((q, i) => { ctx.fillStyle = css(shade(c, 1 - i * .05)); ctx.beginPath(); ctx.ellipse(s[0] + q[0] * k + sw, s[1] + q[1] * k, q[2] * k, q[2] * k * .38, 0, 0, TAU); ctx.fill(); });
    }
  };
  // 可交互机关
  P.handle = (p, T, N, W, t, xray) => {
    const s = Draw.pt(T, p.at); p._sp = s; const k = Cam.s;
    const st = window.G && G.handleState ? G.handleState(p) : 1;
    if (st === 2 && !xray) glow(s[0], s[1] - k * .3, k * (.85 + .08 * Math.sin(t * 4)), '#ffd98a', .55); // 就在手边：机关本身点亮
    const kind = p.kind;
    if (kind === 'wheel') { // 绞盘/舵轮
      const a = (p.spin ? p.spin() : 0);
      ctx.save(); ctx.translate(s[0], s[1] - k * .3);
      ctx.strokeStyle = css('#5b3a22'); ctx.lineWidth = k * .06; ctx.beginPath(); ctx.ellipse(0, 0, k * .26, k * .26, 0, 0, TAU); ctx.stroke();
      ctx.lineWidth = k * .045; for (let i = 0; i < 8; i++) { const an = a + i * Math.PI / 4; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(an) * k * .36, Math.sin(an) * k * .36); ctx.stroke(); }
      ctx.fillStyle = css('#c9a24a'); ctx.beginPath(); ctx.arc(0, 0, k * .06, 0, TAU); ctx.fill(); ctx.restore();
      ctx.fillStyle = css('#4a3424'); ctx.fillRect(s[0] - k * .03, s[1] - k * .3, k * .06, k * .3);
    } else if (kind === 'dial') { // 平铺在转台中心的轮盘（贴地）
      const a = (p.spin ? p.spin() : 0); const R = k * (p.r || .36) * 1.22;
      ctx.save(); ctx.translate(s[0], s[1]); ctx.scale(1, .5774);
      ctx.fillStyle = 'rgba(30,22,14,.35)'; ctx.beginPath(); ctx.arc(0, k * .07, R * 1.04, 0, TAU); ctx.fill();
      const g = ctx.createRadialGradient(-R * .3, -R * .3, R * .1, 0, 0, R); g.addColorStop(0, '#f1d993'); g.addColorStop(1, '#a8792e');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.fill();
      ctx.fillStyle = css(p.face || '#2f6b5e'); ctx.beginPath(); ctx.arc(0, 0, R * .78, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(255,240,200,.75)'; ctx.lineWidth = Math.max(1, k * .02);
      for (let i = 0; i < 12; i++) { const an = a + i * Math.PI / 6; ctx.beginPath(); ctx.moveTo(Math.cos(an) * R * .62, Math.sin(an) * R * .62); ctx.lineTo(Math.cos(an) * R * (i % 3 ? .7 : .76), Math.sin(an) * R * (i % 3 ? .7 : .76)); ctx.stroke(); }
      // 指针 + 旋转方向箭头
      ctx.rotate(a); ctx.fillStyle = '#b8452f'; ctx.beginPath(); ctx.moveTo(0, -R * .6); ctx.lineTo(R * .12, 0); ctx.lineTo(0, R * .2); ctx.lineTo(-R * .12, 0); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#f3e3b0'; ctx.beginPath(); ctx.arc(0, 0, R * .1, 0, TAU); ctx.fill(); ctx.rotate(-a);
      ctx.strokeStyle = css('#ffe9b0', .9); ctx.lineWidth = Math.max(1.5, k * .035); ctx.beginPath(); ctx.arc(0, 0, R * 1.18, -.9 + t * .6, .5 + t * .6); ctx.stroke();
      const ea = .5 + t * .6, ex = Math.cos(ea) * R * 1.18, ey = Math.sin(ea) * R * 1.18; ctx.fillStyle = css('#ffe9b0', .9); ctx.beginPath(); ctx.moveTo(ex + Math.cos(ea + 1.57) * R * .16, ey + Math.sin(ea + 1.57) * R * .16); ctx.lineTo(ex + Math.cos(ea) * R * .12, ey + Math.sin(ea) * R * .12); ctx.lineTo(ex - Math.cos(ea) * R * .12, ey - Math.sin(ea) * R * .12); ctx.fill();
      ctx.restore();
    } else if (kind === 'winch') { // 绞盘：木架 + 绳鼓 + 摇柄
      const a = (p.spin ? p.spin() : 0); const cy = s[1] - k * .32, w = k * .34, r = k * .16;
      ctx.strokeStyle = css('#4a3424'); ctx.lineWidth = Math.max(1.5, k * .05); ctx.lineCap = 'round';
      for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(s[0] + sx * w - k * .1, s[1]); ctx.lineTo(s[0] + sx * w, cy); ctx.lineTo(s[0] + sx * w + k * .1, s[1]); ctx.stroke(); }
      ctx.fillStyle = css('#7a5236'); ctx.fillRect(s[0] - w, cy - r, w * 2, r * 2);
      ctx.fillStyle = css('#a07a50'); ctx.fillRect(s[0] - w, cy - r, w * 2, r * .5);
      ctx.strokeStyle = css('#d9c49a', .9); ctx.lineWidth = Math.max(1, k * .022);
      for (let i = 0; i < 7; i++) { const x = s[0] - w * .85 + i * w * .28 + ((a * k * .08) % (w * .28)); ctx.beginPath(); ctx.moveTo(x, cy - r); ctx.lineTo(x - k * .05, cy + r); ctx.stroke(); }
      ctx.fillStyle = css('#4a3424'); for (const sx of [-1, 1]) { ctx.beginPath(); ctx.ellipse(s[0] + sx * w, cy, r * .35, r, 0, 0, TAU); ctx.fill(); }
      const hx = s[0] + w + k * .04, hy = cy; ctx.strokeStyle = css('#5b3a22'); ctx.lineWidth = Math.max(1.5, k * .04); ctx.beginPath(); ctx.moveTo(hx, hy); const ex = hx + Math.cos(a * 2) * k * .2, ey = hy + Math.sin(a * 2) * k * .2; ctx.lineTo(ex, ey); ctx.stroke();
      ctx.fillStyle = css('#c9a24a'); ctx.beginPath(); ctx.arc(ex, ey, k * .045, 0, TAU); ctx.fill(); ctx.lineCap = 'butt';
    } else if (kind === 'lever') { // 闸杆
      const a = p.val ? p.val() : 0;
      ctx.fillStyle = css('#5b3a22'); ctx.fillRect(s[0] - k * .14, s[1] - k * .1, k * .28, k * .1);
      ctx.save(); ctx.translate(s[0], s[1] - k * .08); ctx.rotate(-0.8 + a * 1.6); ctx.strokeStyle = css('#7a4b2a'); ctx.lineWidth = k * .06; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -k * .5); ctx.stroke(); ctx.fillStyle = css('#b8452f'); ctx.beginPath(); ctx.arc(0, -k * .52, k * .08, 0, TAU); ctx.fill(); ctx.restore();
    } else if (kind === 'drum') {
      ctx.fillStyle = css('#6b3b26'); ctx.fillRect(s[0] - k * .04, s[1] - k * .2, k * .08, k * .2);
      ctx.fillStyle = css('#a8362a'); ctx.beginPath(); ctx.ellipse(s[0], s[1] - k * .45, k * .3, k * .26, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = css('#e9d7b0'); ctx.beginPath(); ctx.ellipse(s[0] - k * .06, s[1] - k * .45, k * .17, k * .22, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = css('#c9a24a'); for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.arc(s[0] + k * .1, s[1] - k * .63 + i * k * .07, k * .015, 0, TAU); ctx.fill(); }
      if (p.hit && t - p.hit < .3) { glow(s[0], s[1] - k * .45, k * .9, '#ffdc8a', .7 * (1 - (t - p.hit) / .3)); }
    } else if (kind === 'gong') {
      ctx.strokeStyle = css('#5b3a22'); ctx.lineWidth = k * .05; ctx.beginPath(); ctx.moveTo(s[0] - k * .3, s[1]); ctx.lineTo(s[0] - k * .3, s[1] - k * .75); ctx.lineTo(s[0] + k * .3, s[1] - k * .75); ctx.lineTo(s[0] + k * .3, s[1]); ctx.stroke();
      const g = ctx.createRadialGradient(s[0] - k * .06, s[1] - k * .45, 0, s[0], s[1] - k * .4, k * .25); g.addColorStop(0, '#f3d98a'); g.addColorStop(1, '#a8792e'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(s[0], s[1] - k * .4, k * .22, 0, TAU); ctx.fill();
      if (p.hit && t - p.hit < .4) { ctx.strokeStyle = css('#ffe6a0', 1 - (t - p.hit) / .4); ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(s[0], s[1] - k * .4, k * (.3 + (t - p.hit)), 0, TAU); ctx.stroke(); }
    } else if (kind === 'clock') { // 漏刻（铜壶滴漏）
      const lv = p.val ? p.val() : 0;
      for (let i = 0; i < 3; i++) { const x = s[0] - k * .18 + i * k * .18, y = s[1] - k * (.6 - i * .2); ctx.fillStyle = css('#8a6a3a'); ctx.fillRect(x - k * .09, y - k * .14, k * .18, k * .16); ctx.fillStyle = css('#b08a4a'); ctx.fillRect(x - k * .1, y - k * .16, k * .2, k * .03); }
      ctx.fillStyle = css('#6bb3c2', .9); ctx.fillRect(s[0] + k * .1, s[1] - k * .02 - k * .14 * lv, k * .16, k * .14 * lv);
      ctx.strokeStyle = css('#c9a24a'); ctx.lineWidth = k * .02; ctx.beginPath(); ctx.moveTo(s[0] + k * .18, s[1] - k * .3); ctx.lineTo(s[0] + k * .18, s[1] - k * .05 - k * .14 * lv); ctx.stroke();
    } else if (kind === 'compass') { // 水罗盘
      const a = p.val ? p.val() : 0;
      ctx.save(); ctx.translate(s[0], s[1] - k * .2); ctx.scale(1, .55);
      ctx.fillStyle = css('#7a5530'); ctx.beginPath(); ctx.arc(0, 0, k * .42, 0, TAU); ctx.fill();
      ctx.fillStyle = css('#e9dcc0'); ctx.beginPath(); ctx.arc(0, 0, k * .34, 0, TAU); ctx.fill();
      ctx.fillStyle = css('#2f5d6b'); ctx.beginPath(); ctx.arc(0, 0, k * .2, 0, TAU); ctx.fill();
      ctx.rotate(a); ctx.fillStyle = css('#b8452f'); ctx.beginPath(); ctx.moveTo(0, -k * .19); ctx.lineTo(k * .04, 0); ctx.lineTo(0, k * .19); ctx.lineTo(-k * .04, 0); ctx.fill(); ctx.restore();
    } else if (kind === 'plate') {
      // 踏板：画在顶面上
    } else if (kind === 'incense') {
      ctx.fillStyle = css('#8a6a3a'); ctx.beginPath(); ctx.ellipse(s[0], s[1] - k * .1, k * .2, k * .08, 0, 0, TAU); ctx.fill();
      ctx.fillRect(s[0] - k * .18, s[1] - k * .2, k * .36, k * .1);
      const on = p.on ? p.on() : false;
      ctx.strokeStyle = css('#6b4a2a'); ctx.lineWidth = k * .015; for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(s[0] + i * k * .05, s[1] - k * .2); ctx.lineTo(s[0] + i * k * .05, s[1] - k * .45); ctx.stroke(); }
      if (on) { ctx.strokeStyle = css('#ddd6c8', .5); ctx.lineWidth = k * .02; for (let i = -1; i <= 1; i++) { ctx.beginPath(); ctx.moveTo(s[0] + i * k * .05, s[1] - k * .45); for (let j = 1; j < 10; j++) ctx.lineTo(s[0] + i * k * .05 + Math.sin(t * 2 + j * .7 + i) * k * .06, s[1] - k * .45 - j * k * .08); ctx.stroke(); } }
    }
  };
  // 统一的机关标识：朱砂金环（可用时呼吸）+ 下方标签牌「名 · 状态」
  function badge(p, t, st) {
    if (!p._sp) return; const s = p._sp, k = Cam.s, cy = s[1] - (p.flat ? 0 : k * .3), sy = p.flat ? .5774 : 1;
    if (st > 0) {
      const hl = .5 + .5 * Math.sin(t * 3.2), r = k * (p.flat ? .62 : .5) * (1 + .1 * hl);
      ctx.save(); ctx.translate(s[0], cy); ctx.scale(1, sy); ctx.lineWidth = Math.max(2, k * .05); ctx.strokeStyle = css('#b8452f', .45 + .35 * hl); ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke();
      ctx.lineWidth = Math.max(1, k * .02); ctx.strokeStyle = css('#ffe9b0', .55 + .4 * hl); ctx.beginPath(); ctx.arc(0, 0, r + k * .07, 0, TAU); ctx.stroke(); ctx.restore();
    }
    const txt = (p.label || '') + (p.state ? ' · ' + p.state() : ''); if (!txt) return;
    const fs = Math.max(11 * (Cam.dpr || 1), Math.round(k * .2)); ctx.save(); ctx.font = `${fs}px "STKaiti","Kaiti SC","KaiTi",serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    const tw = ctx.measureText(txt).width + fs * 1.1, th = fs * 1.6, bx = s[0] - tw / 2, by = s[1] + k * (p.flat ? .42 : .32) + (p.badgeDy || 0) * k;
    ctx.globalAlpha = st > 0 ? 1 : .55; ctx.fillStyle = 'rgba(32,26,22,.78)'; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(bx, by, tw, th, th / 2); else ctx.rect(bx, by, tw, th); ctx.fill();
    if (st > 0) { ctx.strokeStyle = css('#e1b84a', .9); ctx.lineWidth = Math.max(1, fs * .08); ctx.stroke(); }
    ctx.fillStyle = st > 0 ? '#f6ead0' : '#bdb3a2'; ctx.fillText(txt, s[0], by + th / 2 + fs * .04); ctx.restore();
  }
  // 目标格：金色莲纹光环 + 一束淡光（被挡住也看得见）
  function goalRing(q, t) {
    const c = proj(q[0], q[1], q[2]), k = Cam.s, hl = .5 + .5 * Math.sin(t * 2.6);
    ctx.save(); ctx.translate(c[0], c[1]); ctx.scale(1, .5);
    glow(0, 0, k * .75, '#ffd98a', .35 + .2 * hl);
    ctx.fillStyle = css('#f3d27a', .55 + .25 * hl);
    for (let i = 0; i < 8; i++) { ctx.save(); ctx.rotate(i * Math.PI / 4 + t * .2); ctx.beginPath(); ctx.ellipse(0, -k * .3, k * .07, k * .16, 0, 0, TAU); ctx.fill(); ctx.restore(); }
    ctx.strokeStyle = css('#b8452f', .7); ctx.lineWidth = Math.max(1.5, k * .035); ctx.beginPath(); ctx.arc(0, 0, k * (.42 + .04 * hl), 0, TAU); ctx.stroke();
    ctx.restore();
  }
  function goalBeam(q, t) {
    const a = proj(q[0], q[1], q[2]), b = proj(q[0], q[1] + 3.2, q[2]), k = Cam.s, hl = .5 + .5 * Math.sin(t * 2.6);
    const g = ctx.createLinearGradient(a[0], a[1], b[0], b[1]); g.addColorStop(0, css('#ffe2a0', .32 + .12 * hl)); g.addColorStop(1, css('#ffe2a0', 0));
    ctx.fillStyle = g; ctx.fillRect(a[0] - k * .16, b[1], k * .32, a[1] - b[1]);
  }
  // 步步生莲 / 站位提示
  function lotus(q, f, kind) {
    const c = proj(q[0], q[1], q[2]), k = Cam.s; const a = f < .15 ? f / .15 : 1 - (f - .15) / .85;
    ctx.save(); ctx.translate(c[0], c[1]); ctx.scale(1, .5); ctx.globalAlpha = Math.max(0, a);
    if (kind === 'hint') { ctx.strokeStyle = '#b8452f'; ctx.lineWidth = Math.max(2, k * .05); ctx.beginPath(); ctx.arc(0, 0, k * (.25 + .2 * f), 0, TAU); ctx.stroke(); ctx.restore(); return; }
    const r = k * (.18 + .2 * Math.min(1, f * 3));
    glow(0, 0, r * 2, '#ffd98a', .5);
    for (let i = 0; i < 8; i++) { ctx.save(); ctx.rotate(i * Math.PI / 4); ctx.fillStyle = i % 2 ? '#f6d9a0' : '#f2c0b8'; ctx.beginPath(); ctx.ellipse(0, -r * .6, r * .22, r * .55, 0, 0, TAU); ctx.fill(); ctx.restore(); }
    ctx.fillStyle = '#e1b84a'; ctx.beginPath(); ctx.arc(0, 0, r * .25, 0, TAU); ctx.fill(); ctx.restore();
  }
  P.star = (p, T, N, W, t) => {
    const s = Draw.pt(T, p.at); const k = Cam.s; const a = p.on ? (p.on() ? 1 : .35) : 1;
    glow(s[0], s[1], k * (p.r || 1.2) * (1 + .08 * Math.sin(t * 2)), p.c || '#ffe8a8', .8 * a);
    ctx.save(); ctx.translate(s[0], s[1]); ctx.rotate(t * .2); ctx.fillStyle = css('#fff8e0', a);
    ctx.beginPath(); for (let i = 0; i < 8; i++) { const r = i % 2 ? k * .06 : k * .2; const an = i * Math.PI / 4; ctx.lineTo(Math.cos(an) * r, Math.sin(an) * r); } ctx.fill(); ctx.restore();
    if (p.label) { ctx.font = `${Math.round(k * .26)}px "STKaiti","Kaiti SC",serif`; ctx.fillStyle = css('#f4e3b0', .85 * a); ctx.textAlign = 'center'; ctx.fillText(p.label, s[0], s[1] - k * .38); }
  };
  P.flag = (p, T, N, W, t) => {
    const s = Draw.pt(T, p.at), k = Cam.s; const h = p.h || 1.1; const dir = p.dir ? p.dir() : 1;
    ctx.strokeStyle = css('#4a3424'); ctx.lineWidth = k * .04; ctx.beginPath(); ctx.moveTo(s[0], s[1]); ctx.lineTo(s[0], s[1] - k * h); ctx.stroke();
    const w = Math.sin(t * 4) * k * .05;
    ctx.fillStyle = css(p.c || '#b8452f'); ctx.beginPath(); ctx.moveTo(s[0], s[1] - k * h); ctx.quadraticCurveTo(s[0] + dir * k * .3, s[1] - k * h + w, s[0] + dir * k * .6, s[1] - k * (h - .08) + w); ctx.lineTo(s[0] + dir * k * .55, s[1] - k * (h - .3) + w); ctx.quadraticCurveTo(s[0] + dir * k * .3, s[1] - k * (h - .26) - w, s[0], s[1] - k * (h - .3)); ctx.fill();
    if (p.text) { ctx.save(); ctx.fillStyle = css('#f3e6c4'); ctx.font = `${Math.round(k * .17)}px "STKaiti","Kaiti SC",serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; const tx = s[0] + dir * k * .29, ty = s[1] - k * (h - .15) + w * .55; ctx.translate(tx, ty); ctx.rotate(w / k * .6); ctx.fillText(p.text, 0, 0); ctx.restore(); }
  };
  P.stupa = (p, T, N, W) => { // 锡兰白塔
    const [x, y, z] = p.at, r = p.r || .7;
    box(p, T, N, W, x - r, y, z - r, x + r, y + .2, z + r, M('#e8e2d2'));
    const c = Draw.pt(T, [x, y + .2, z]), k = Cam.s;
    const g = ctx.createLinearGradient(c[0] - r * k, 0, c[0] + r * k, 0); g.addColorStop(0, '#d6cfbd'); g.addColorStop(.6, '#faf7ee'); g.addColorStop(1, '#cfc6b0');
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(c[0], c[1], r * k * .95, r * k * .5, 0, 0, Math.PI); ctx.lineTo(c[0] - r * k * .95, c[1]); ctx.bezierCurveTo(c[0] - r * k * .95, c[1] - r * k * 1.3, c[0] + r * k * .95, c[1] - r * k * 1.3, c[0] + r * k * .95, c[1]); ctx.fill();
    ctx.fillStyle = '#e8e0cc'; ctx.fillRect(c[0] - k * .14, c[1] - r * k * 1.15, k * .28, k * .18);
    ctx.fillStyle = '#c9a24a'; ctx.beginPath(); ctx.moveTo(c[0] - k * .08, c[1] - r * k * 1.15); ctx.lineTo(c[0], c[1] - r * k * 1.15 - k * .55); ctx.lineTo(c[0] + k * .08, c[1] - r * k * 1.15); ctx.fill();
  };
  P.dome = (p, T, N, W) => {
    const [x, y, z] = p.at, r = p.r || .5; const c = Draw.pt(T, [x, y, z]), k = Cam.s;
    ctx.fillStyle = css(p.c || '#e7e0cc'); ctx.beginPath(); ctx.ellipse(c[0], c[1], r * k, r * k * .5, 0, 0, Math.PI); ctx.bezierCurveTo(c[0] - r * k, c[1] - r * k * 1.4, c[0] + r * k, c[1] - r * k * 1.4, c[0] + r * k, c[1]); ctx.fill();
    ctx.strokeStyle = css('#c9a24a'); ctx.lineWidth = k * .03; ctx.beginPath(); ctx.moveTo(c[0], c[1] - r * k * 1.05); ctx.lineTo(c[0], c[1] - r * k * 1.4); ctx.stroke();
  };
  P.gopuram = (p, T, N, W) => { // 南印度阶梯形门塔（远景简化）
    const [x, y, z] = p.at; let w = p.w || 1, d = p.d || .6, yy = y;
    for (let i = 0; i < (p.n || 5); i++) { box(p, T, N, W, x - w / 2, yy, z - d / 2, x + w / 2, yy + .28, z + d / 2, M(i % 2 ? '#d9a76a' : '#c98f55')); yy += .28; w *= .84; d *= .86; }
    const a = Draw.pt(T, [x, yy, z]); ctx.fillStyle = css('#c9a24a'); ctx.beginPath(); ctx.ellipse(a[0], a[1] - Cam.s * .1, Cam.s * w * .5, Cam.s * .12, 0, 0, TAU); ctx.fill();
  };
  P.rail = (p, T, N, W) => {
    const [x0, y, z0] = p.a, [x1, , z1] = p.b, h = p.h || .32, n = p.n || Math.max(2, Math.round(Math.hypot(x1 - x0, z1 - z0) * 3));
    ctx.strokeStyle = css(p.c || '#8b2e22'); ctx.lineWidth = Math.max(1, Cam.s * .03);
    const A = Draw.pt(T, [x0, y + h, z0]), B = Draw.pt(T, [x1, y + h, z1]); ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.stroke();
    for (let i = 0; i <= n; i++) { const t = i / n; const a = Draw.pt(T, [lerp(x0, x1, t), y, lerp(z0, z1, t)]), b = Draw.pt(T, [lerp(x0, x1, t), y + h, lerp(z0, z1, t)]); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
  };
  P.text = (p, T, N, W, t) => {
    const s = Draw.pt(T, p.at); ctx.font = `${Math.round(Cam.s * (p.size || .3))}px "STKaiti","Kaiti SC","KaiTi",serif`; ctx.fillStyle = css(p.c || '#3b2f25', p.a === undefined ? .85 : (typeof p.a === 'function' ? p.a() : p.a)); ctx.textAlign = 'center';
    if (p.vertical) { [...p.s].forEach((ch, i) => ctx.fillText(ch, s[0], s[1] + i * Cam.s * (p.size || .3) * 1.1)); } else ctx.fillText(p.s, s[0], s[1]);
  };
  P.custom = (p, T, N, W, t) => p.draw(T, N, W, t);
  P.ship = (p, T, N, W, t) => { // 远景船（剪影）
    const s = Draw.pt(T, p.at); const k = Cam.s * (p.s || 1); const c = p.c || '#3a3029';
    ctx.fillStyle = css(c, p.alpha || 1);
    ctx.beginPath(); ctx.moveTo(s[0] - k * .9, s[1] - k * .25); ctx.quadraticCurveTo(s[0], s[1] + k * .12, s[0] + k * 1.1, s[1] - k * .35); ctx.lineTo(s[0] + k * .8, s[1] - k * .05); ctx.lineTo(s[0] - k * .6, s[1] - k * .02); ctx.closePath(); ctx.fill();
    for (let i = 0; i < 3; i++) { const mx = s[0] - k * .4 + i * k * .45, h = k * (1 - Math.abs(i - 1) * .2); ctx.fillRect(mx - k * .02, s[1] - k * .25 - h, k * .04, h); ctx.fillStyle = css(p.sc || '#b8452f', (p.alpha || 1) * .9); ctx.beginPath(); ctx.moveTo(mx - k * .25, s[1] - k * .3 - h * .9); ctx.lineTo(mx + k * .2, s[1] - k * .3 - h * .95); ctx.lineTo(mx + k * .22, s[1] - k * .35); ctx.lineTo(mx - k * .23, s[1] - k * .35); ctx.fill(); ctx.fillStyle = css(c, p.alpha || 1); }
  };

  /* ---------- 船体结构壳（渲染层，不改格子碰撞） ----------
   * cols: [[x, z0, z1], ...] 每列甲板的 z 范围；yb 船底、yd 甲板面；dir 船首朝向（+1 → +x）
   * 外轮廓：上翘尖船艏 + 船眼 + 龙首卷饰 + 船锚 + 船首悬灯；舷侧：弧形木帮 + 朱红护栏 + 腰板线；
   * 水线：半透明水下船腹剪影 + 动态白色浪花；船尾：舵叶 */
  function shipShell(W, o) {
    const dir = o.dir || 1, g = o.group || null;
    const cols = o.cols || (() => { const a = []; for (let x = o.x0; x <= o.x1; x++) a.push([x, o.z0, o.z1]); return a; })();
    const yb = o.yb, yd = o.yd, H = yd - yb;
    const hc = rgb(o.hc || '#5e3d2a'), dk = rgb(o.dk || '#b48a58'), rc = o.rc || '#a8362a';
    const xA = Math.min(...cols.map(c => c[0])), xB = Math.max(...cols.map(c => c[0])) + 1, L = xB - xA;
    const end = cols.reduce((a, c) => (c[0] - a[0]) * dir > 0 ? c : a);
    const xe = dir > 0 ? end[0] + 1 : end[0], bz0 = end[1], bz1 = end[2] + 1, zc = (bz0 + bz1) / 2, xst = dir > 0 ? xA : xB;
    const wl = () => o.water ? o.water() : yb;
    const sheer = x => { const u = (x - xA) / L * 2 - 1; return .12 * u * u * u * u + .1 * Math.pow(Math.max(0, dir * u), 3); };
    const lw = f => Math.max(.7, Cam.s * f);
    const add = (at, bias, draw) => W.prop({ kind: 'custom', group: g, at, depthBias: bias, draw });
    const TIP = [xe + dir * (o.tip || 1.3), yd + .6, zc], KEEL = [xe + dir * .5, yb - .15, zc];
    const line = (T, a, b) => { const p = Draw.pt(T, a), q = Draw.pt(T, b); ctx.beginPath(); ctx.moveTo(p[0], p[1]); ctx.lineTo(q[0], q[1]); ctx.stroke(); };
    const nrm = P => { const a = P[0], b = P[1], c = P[2]; const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; return [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; };
    // 水下船腹（最先画，水面与船身会盖在上面）
    if (o.belly !== false) add([(xA + xB) / 2, yb - 4, zc], -3, T => {
      const w = wl(), zf = Math.max(...cols.map(c => c[2] + 1));
      const pts = [[xst - dir * .15, w, zf], [xst + dir * .45, yb - .72, zf], [xe - dir * .5, yb - .8, zf], [xe + dir * .45, yb - .2, zf], [xe + dir * .85, w, zf]];
      poly(pts.map(q => Draw.pt(T, q)), css(o.bellyC || '#1f3438', .26));
      ctx.strokeStyle = 'rgba(255,255,255,.12)'; ctx.lineWidth = lw(.02); ctx.setLineDash([Cam.s * .12, Cam.s * .1]); line(T, [xst + dir * .5, yb - .5, zf], [xe - dir * .4, yb - .55, zf]); ctx.setLineDash([]);
    });
    // 远舷木帮（在甲板上的人背后）
    for (const [x, za] of cols) add([x + .5, yd, za], .06, T => {
      const h0 = .2 + sheer(x), h1 = .2 + sheer(x + 1);
      poly([[x, yd, za], [x + 1, yd, za], [x + 1, yd + h1, za], [x, yd + h0, za]].map(q => Draw.pt(T, q)), css(shade(dk, .82)), css(shade(hc, .7), .6), lw(.012));
      ctx.strokeStyle = css(rc); ctx.lineWidth = lw(.04); line(T, [x, yd + h0, za], [x + 1, yd + h1, za]);
    });
    // 船尾横栏 + 舵叶
    if (o.stern !== false) {
      const sc = cols.reduce((a, c) => (c[0] - a[0]) * dir < 0 ? c : a); const sz0 = sc[1], sz1 = sc[2] + 1;
      add([xst, yd, (sz0 + sz1) / 2], .05, T => { const h = .2 + sheer(xst); poly([[xst, yd, sz0], [xst, yd, sz1], [xst, yd + h, sz1], [xst, yd + h, sz0]].map(q => Draw.pt(T, q)), css(shade(dk, .78)), css(shade(hc, .7), .6), lw(.012)); ctx.strokeStyle = css(rc); ctx.lineWidth = lw(.04); line(T, [xst, yd + h, sz0], [xst, yd + h, sz1]); });
      if (o.rudder !== false) add([xst - dir * .35, yb, (sz0 + sz1) / 2], -.6, T => { const zr = (sz0 + sz1) / 2; poly([[xst - dir * .02, yd - .2, zr], [xst - dir * .45, yd - .35, zr], [xst - dir * .62, yb - .55, zr], [xst - dir * .08, yb - .35, zr]].map(q => Draw.pt(T, q)), css(shade(hc, .7)), css('#2a1a12', .7), lw(.015)); });
    }
    // 近舷：腰板线、弧形木帮、朱红护栏、系缆桩、浪花
    for (const [x, za, zb] of cols) {
      const zf = zb + 1, gap = (o.gaps || []).includes(x);
      add([x + .5, yd, zf], .2, (T, N, W2, t) => {
        ctx.strokeStyle = css(shade(hc, .5), .85); ctx.lineWidth = lw(.03);
        for (const fy of [.34, .66]) line(T, [x, yb + H * fy + sheer(x) * .7, zf + .003], [x + 1, yb + H * fy + sheer(x + 1) * .7, zf + .003]);
        ctx.strokeStyle = css('#e1b84a', .5); ctx.lineWidth = lw(.015); line(T, [x, yb + H * .66 + sheer(x) * .7 + .06, zf + .003], [x + 1, yb + H * .66 + sheer(x + 1) * .7 + .06, zf + .003]);
        if (!gap) {
          const h0 = .2 + sheer(x), h1 = .2 + sheer(x + 1);
          poly([[x, yd - .04, zf], [x + 1, yd - .04, zf], [x + 1, yd + h1, zf], [x, yd + h0, zf]].map(q => Draw.pt(T, q)), css(shade(hc, 1.15)), css(shade(hc, .6), .7), lw(.012));
          ctx.strokeStyle = css(rc); ctx.lineWidth = lw(.05); line(T, [x, yd + h0, zf], [x + 1, yd + h1, zf]);
          ctx.strokeStyle = css(shade(rgb(rc), .7)); ctx.lineWidth = lw(.025); for (const u of [.25, .75]) line(T, [x + u, yd, zf + .01], [x + u, yd + .2 + sheer(x + u), zf + .01]);
          if (x === end[0] || x === (dir > 0 ? xA : xB - 1)) { const bx = x + (dir > 0 ? (x === end[0] ? .8 : .2) : (x === end[0] ? .2 : .8)); const a = Draw.pt(T, [bx, yd, zb + .8]), b = Draw.pt(T, [bx, yd + .22, zb + .8]); ctx.strokeStyle = '#3a2a1e'; ctx.lineWidth = lw(.08); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); ctx.lineCap = 'butt'; }
        }
        const w = wl(); if (o.foam !== false && w >= yb - .05 && w <= yd - .05) {
          for (let i = 0; i < 3; i++) { const u = x + (i + .5) / 3 + Math.sin(t * .9 + x * 2.1 + i) * .08; const q = Draw.pt(T, [u, w, zf + .08]); const a = .35 + .3 * Math.sin(t * 2.2 + x * 1.7 + i * 2.1); const r = Cam.s * (.12 + .05 * Math.sin(t * 1.7 + i + x));
            ctx.strokeStyle = `rgba(255,255,255,${Math.max(.08, a)})`; ctx.lineWidth = lw(.03); ctx.beginPath(); ctx.ellipse(q[0], q[1], r, r * .35, 0, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke(); }
        }
      });
    }
    // 船艏：弧线上翘的尖艏 + 朱红舷带 + 船眼 + 龙首卷饰 + 锚 + 悬灯 + 艏浪
    add([xe + dir * .6, yd, zc], .7, (T, N, W2, t) => {
      const tu = o.tip || 1.3, th = o.tipH || .8, g0 = .2 + sheer(xe);
      const top = (s, zs) => [xe + dir * tu * s, yd + g0 + (th - g0) * Math.pow(s, 1.7), zs + (zc - zs) * Math.pow(s, 1.25)];
      const stem = u => { const a = [xe + dir * tu, yd + th, zc], c = [xe + dir * tu * .92, (o.keel === undefined ? yb : o.keel) + .35, zc], b = [xe + dir * .38, (o.keel === undefined ? yb : o.keel) - .15, zc], w = 1 - u; return [w * w * a[0] + 2 * w * u * c[0] + u * u * b[0], w * w * a[1] + 2 * w * u * c[1] + u * u * b[1], zc]; };
      const S = 10, P = q => Draw.pt(T, q), k = Cam.s;
      const kb = o.keel === undefined ? yb : o.keel; const side = [[xe, kb, bz1]]; for (let i = 0; i <= S; i++) side.push(top(i / S, bz1)); for (let i = 1; i <= S; i++) side.push(stem(i / S));
      poly(side.map(P), css(shade(hc, 1.02)), css(shade(hc, .5), .7), lw(.015));
      const band = []; for (let i = 0; i <= S; i++) band.push(top(i / S, bz1)); for (let i = S; i >= 0; i--) { const q = top(i / S, bz1); band.push([q[0], q[1] - .28 * (1 - i / S * .6), q[2]]); }
      poly(band.map(P), css(rc, .92));
      const deck = []; for (let i = 0; i <= S; i++) deck.push(top(i / S, bz1)); for (let i = S; i >= 0; i--) deck.push(top(i / S, bz0));
      poly(deck.map(P), css(shade(dk, 1.04)), css(shade(hc, .5), .6), lw(.012));
      ctx.strokeStyle = css(shade(dk, .8), .6); ctx.lineWidth = lw(.012); for (let i = 1; i < 4; i++) { const zz = bz0 + (bz1 - bz0) * i / 4; ctx.beginPath(); for (let j = 0; j <= 6; j++) { const q = P(top(j / 6 * .8, zz)); j ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); } ctx.stroke(); }
      ctx.strokeStyle = css(rc); ctx.lineWidth = lw(.05); ctx.lineCap = 'round'; for (const zs of [bz0, bz1]) { ctx.beginPath(); for (let i = 0; i <= S; i++) { const q = P(top(i / S, zs)); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); } ctx.stroke(); }
      // 龙首卷饰
      const tp = P([xe + dir * tu, yd + th, zc]); ctx.strokeStyle = '#c9a24a'; ctx.lineWidth = lw(.05); ctx.beginPath(); ctx.moveTo(tp[0], tp[1]); ctx.quadraticCurveTo(tp[0] + dir * k * .22, tp[1] - k * .3, tp[0] + dir * k * .04, tp[1] - k * .42); ctx.stroke(); ctx.beginPath(); ctx.arc(tp[0] + dir * k * .1, tp[1] - k * .38, k * .065, 0, TAU); ctx.stroke(); ctx.lineCap = 'butt';
      // 船眼
      const e = top(.62, bz1); const q = P([e[0], e[1] - .52, e[2]]);
      ctx.fillStyle = '#f3e6c4'; ctx.beginPath(); ctx.ellipse(q[0], q[1], k * .13, k * .095, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#2a1f1a'; ctx.beginPath(); ctx.arc(q[0] + dir * k * .025, q[1], k * .055, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#e1b84a'; ctx.lineWidth = lw(.02); ctx.beginPath(); ctx.ellipse(q[0], q[1], k * .16, k * .12, 0, 0, TAU); ctx.stroke();
      // 船锚
      const ar = P([xe - dir * .12, yd - .1, bz1 + .02]), ak = k * .5; ctx.strokeStyle = '#2b2622'; ctx.lineWidth = lw(.04); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(ar[0], ar[1]); ctx.lineTo(ar[0], ar[1] + ak * .8); ctx.moveTo(ar[0] - ak * .2, ar[1] + ak * .2); ctx.lineTo(ar[0] + ak * .2, ar[1] + ak * .2); ctx.moveTo(ar[0] - ak * .32, ar[1] + ak * .55); ctx.quadraticCurveTo(ar[0] - ak * .3, ar[1] + ak * .85, ar[0], ar[1] + ak * .8); ctx.quadraticCurveTo(ar[0] + ak * .3, ar[1] + ak * .85, ar[0] + ak * .32, ar[1] + ak * .55); ctx.stroke(); ctx.lineCap = 'butt';
      const TIP = [xe + dir * tu, yd + th, zc];
      // 艏浪
      const w = wl(); if (o.foam !== false && w >= yb - .05 && w <= yd - .05) { const q = Draw.pt(T, [xe + dir * .55, w, zc + .4]), k = Cam.s; for (let i = 0; i < 3; i++) { const f = ((t * .8 + i / 3) % 1); ctx.strokeStyle = `rgba(255,255,255,${.6 * (1 - f)})`; ctx.lineWidth = lw(.03); ctx.beginPath(); ctx.ellipse(q[0] + dir * k * f * .3, q[1], k * (.25 + f * .5), k * (.08 + f * .15), 0, Math.PI, Math.PI * 2); ctx.stroke(); } }
      // 船首悬灯
      if (o.lamp !== false) { const a = Draw.pt(T, [TIP[0] - dir * .15, TIP[1] + .05, TIP[2]]), b = Draw.pt(T, [TIP[0] - dir * .2, TIP[1] + .75, TIP[2]]); ctx.strokeStyle = '#3a2a1e'; ctx.lineWidth = lw(.03); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(b[0] + dir * Cam.s * .2, b[1]); ctx.stroke();
        const lp = [b[0] + dir * Cam.s * .2, b[1] + Cam.s * .16]; const on = o.lampOn ? o.lampOn() : true; if (on) glow(lp[0], lp[1], Cam.s * .7, '#ffcf6e', .55 + .1 * Math.sin(t * 3)); ctx.fillStyle = on ? '#d2482e' : '#6d4a3d'; ctx.beginPath(); ctx.ellipse(lp[0], lp[1], Cam.s * .08, Cam.s * .1, 0, 0, TAU); ctx.fill(); }
    });
  }
  // 手掌量星：伸出 n 根手指（横放），示意「几指」
  function hand(x, y, s, n, a) {
    ctx.save(); ctx.globalAlpha *= a === undefined ? 1 : a; ctx.translate(x, y); ctx.fillStyle = '#f3d9a8'; ctx.strokeStyle = '#7a5a2a'; ctx.lineWidth = Math.max(1, s * .05);
    const fh = s * .2; for (let i = 0; i < 4; i++) { const ext = i < n; ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(0, -i * fh * 1.05 - fh, ext ? s * .85 : s * .35, fh, fh / 2); else ctx.rect(0, -i * fh * 1.05 - fh, ext ? s * .85 : s * .35, fh); ctx.fill(); ctx.stroke(); }
    ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(-s * .42, -fh * 4.3, s * .5, fh * 4.5, s * .12); else ctx.rect(-s * .42, -fh * 4.3, s * .5, fh * 4.5); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(-s * .2, fh * .4, s * .13, s * .26, -.6, 0, TAU); ctx.fill(); ctx.stroke(); ctx.restore();
  }
  // 灯塔光束：塔顶旋转的金色光柱，扫过江面
  function beacon(x, y, t, len, k, a) {
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const off of [0, Math.PI]) { const ph = t * 1.1 + off, cx = Math.cos(ph), sy = Math.sin(ph); const L = len * (.35 + .65 * Math.abs(cx)); const ex = x + cx * L, ey = y + L * .2 + sy * L * .06; const wd = k * (.6 + 2.4 * Math.abs(cx));
      const g = ctx.createLinearGradient(x, y, ex, ey); g.addColorStop(0, `rgba(255,232,170,${.55 * a})`); g.addColorStop(.6, `rgba(255,214,120,${.18 * a})`); g.addColorStop(1, 'rgba(255,214,120,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x, y - k * .06); ctx.lineTo(ex, ey - wd); ctx.lineTo(ex, ey + wd); ctx.lineTo(x, y + k * .06); ctx.closePath(); ctx.fill(); }
    const gl = ctx.createRadialGradient(x, y, 0, x, y, k * 2.4); gl.addColorStop(0, `rgba(255,246,210,${.9 * a})`); gl.addColorStop(.25, `rgba(255,214,120,${.35 * a})`); gl.addColorStop(1, 'rgba(255,214,120,0)'); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(x, y, k * 2.4, 0, TAU); ctx.fill();
    ctx.restore();
  }

  /* ---------- 人物 ---------- */
  const CH = {
    awang: { robe: '#e9e1cf', trim: '#3a6b8a', pants: '#2f4f62', hat: 'li', hatc: '#d8b56a', cord: '#b8452f', h: 1, pack: true },
    linbo: { robe: '#8a6b4c', trim: '#4a3a2c', pants: '#4a3a2c', hat: 'li', hatc: '#6d5a3e', h: .95, beard: true, staff: true },
    zhenghe: { robe: '#b0362a', trim: '#d7b25a', pants: '#2a1f1a', hat: 'sanshan', h: 1.25, belt: '#e3cf8a', long: true },
    emperor: { robe: '#d9a92f', trim: '#a8362a', pants: '#5a3a1a', hat: 'yishan', h: 1.3, belt: '#e3cf8a', long: true },
    soldier: { robe: '#a8362a', trim: '#5a1f18', pants: '#3a2a20', hat: 'helm', h: 1, spear: true },
    sailor: { robe: '#5d7d86', trim: '#36505a', pants: '#3a3a36', hat: 'wrap', hatc: '#e8e0cc', h: .95 },
    mahuan: { robe: '#3d6a7a', trim: '#e8e0cc', pants: '#2a3a40', hat: 'cap', hatc: '#f2ece0', h: 1.05, long: true, book: true },
    monk: { robe: '#d9822b', trim: '#b8652a', pants: '#d9822b', hat: 'bald', h: 1, long: true },
    tamil: { robe: '#f0ebe0', trim: '#c9a24a', pants: '#f0ebe0', hat: 'bald', h: 1, long: true, mark: true },
    persian: { robe: '#2f6b6b', trim: '#e8e0cc', pants: '#2a3a40', hat: 'turban', hatc: '#f2ece0', h: 1.05, long: true },
    pirate: { robe: '#2b2b30', trim: '#8a2a22', pants: '#1f1f22', hat: 'band', hatc: '#8a2a22', h: 1.05 },
    shi: { robe: '#4a6b5a', trim: '#2a3a30', pants: '#2a3a30', hat: 'futou', h: 1.05, long: true },
    father: { robe: '#e8e4da', trim: '#c9c2b0', pants: '#cfc8b8', hat: 'turban', hatc: '#ffffff', h: 1.15, long: true, ghost: true },
    villager: { robe: '#b98a5a', trim: '#7a5a3a', pants: '#5a4a3a', hat: 'wrap', hatc: '#d8c8a8', h: .95 },
    child: { robe: '#d9604a', trim: '#8a3a2a', pants: '#3a3a3a', hat: 'tuft', h: .7 },
  };
  const CHAR_K = .9; // 人物相对方块的比例（V1 .62 → V2 .8 → V3 .9，试玩反馈「人物比例不协调」）
  function drawChar(kind, x, y, face, bob, alpha, scale, t, extra, xray) {
    const c = CH[kind] || CH.awang; const k = Cam.s * CHAR_K * (c.h || 1) * (scale || 1);
    const by = Math.abs(Math.sin(bob)) * k * .06; y -= by;
    ctx.save(); ctx.globalAlpha *= alpha === undefined ? 1 : alpha; ctx.translate(x, y); ctx.scale(face < 0 ? -1 : 1, 1);
    // 影子
    if (!xray) { ctx.fillStyle = 'rgba(30,25,20,.18)'; ctx.beginPath(); ctx.ellipse(0, by, k * .32, k * .1, 0, 0, TAU); ctx.fill(); }
    if (c.ghost) { ctx.shadowColor = '#fff6dc'; ctx.shadowBlur = k * .6; }
    const leg = Math.sin(bob) * k * .06;
    // 腿
    ctx.fillStyle = css(c.pants);
    if (!c.long) { ctx.fillRect(-k * .12 + leg, -k * .32, k * .1, k * .32); ctx.fillRect(k * .03 - leg, -k * .32, k * .1, k * .32); }
    // 身（上窄下宽的袍）
    const len = c.long ? 0 : .28;
    ctx.fillStyle = css(c.robe);
    ctx.beginPath(); ctx.moveTo(-k * .17, -k * .98); ctx.lineTo(k * .17, -k * .98); ctx.quadraticCurveTo(k * .22, -k * .7, k * (.29 + (c.long ? .04 : 0)), -k * len); ctx.lineTo(-k * (.29 + (c.long ? .04 : 0)), -k * len); ctx.quadraticCurveTo(-k * .22, -k * .7, -k * .17, -k * .98); ctx.closePath(); ctx.fill();
    // 衣缘 / 云肩
    ctx.fillStyle = css(c.trim);
    ctx.fillRect(-k * (.27 + (c.long ? .04 : 0)), -k * (len + .06), k * (.54 + (c.long ? .08 : 0)), k * .06);
    if (kind === 'zhenghe' || kind === 'emperor') { ctx.beginPath(); ctx.moveTo(-k * .16, -k * .98); ctx.quadraticCurveTo(0, -k * .7, k * .16, -k * .98); ctx.fill(); ctx.fillRect(-k * .3, -k * .45, k * .6, k * .06); }
    if (c.belt) { ctx.fillStyle = css(c.belt); ctx.fillRect(-k * .2, -k * .62, k * .4, k * .05); }
    ctx.strokeStyle = css(shade(c.robe, .7), .6); ctx.lineWidth = k * .02; ctx.beginPath(); ctx.moveTo(-k * .02, -k * .96); ctx.lineTo(k * .1, -k * .62); ctx.stroke();
    // 臂
    ctx.fillStyle = css(shade(c.robe, .9)); ctx.beginPath(); ctx.ellipse(k * .17, -k * .66, k * .07, k * .2, -.25, 0, TAU); ctx.fill();
    if (c.pack) { ctx.fillStyle = css('#5a3a22'); ctx.fillRect(-k * .3, -k * .9, k * .14, k * .42); ctx.fillStyle = css('#c9a24a'); ctx.fillRect(-k * .29, -k * .8, k * .12, k * .02); }
    if (c.spear) { ctx.strokeStyle = css('#5a3a22'); ctx.lineWidth = k * .03; ctx.beginPath(); ctx.moveTo(k * .22, -k * .1); ctx.lineTo(k * .22, -k * 1.6); ctx.stroke(); ctx.fillStyle = css('#cfd4d6'); ctx.beginPath(); ctx.moveTo(k * .19, -k * 1.6); ctx.lineTo(k * .22, -k * 1.78); ctx.lineTo(k * .25, -k * 1.6); ctx.fill(); ctx.fillStyle = css('#b8452f'); ctx.fillRect(k * .19, -k * 1.6, k * .06, k * .06); }
    if (c.staff) { ctx.strokeStyle = css('#6b5136'); ctx.lineWidth = k * .03; ctx.beginPath(); ctx.moveTo(k * .26, 0); ctx.lineTo(k * .2, -k * 1.15); ctx.stroke(); }
    if (c.book) { ctx.fillStyle = css('#e8dcc0'); ctx.fillRect(k * .12, -k * .72, k * .14, k * .18); ctx.fillStyle = css('#3a6b8a'); ctx.fillRect(k * .12, -k * .72, k * .03, k * .18); }
    if (extra && extra.scroll) { ctx.fillStyle = '#eadfc4'; ctx.fillRect(k * .06, -k * .74, k * .26, k * .1); ctx.fillStyle = '#7a4a2a'; ctx.fillRect(k * .04, -k * .76, k * .04, k * .14); ctx.fillRect(k * .3, -k * .76, k * .04, k * .14); ctx.fillStyle = '#b8452f'; ctx.fillRect(k * .17, -k * .75, k * .03, k * .12); }
    if (extra && extra.lamp) { const lx = k * .34, ly = -k * .5; ctx.strokeStyle = '#4a3424'; ctx.lineWidth = k * .02; ctx.beginPath(); ctx.moveTo(k * .2, -k * .62); ctx.lineTo(lx, -k * .66); ctx.lineTo(lx, ly - k * .1); ctx.stroke(); ctx.save(); ctx.scale(face < 0 ? -1 : 1, 1); glow((face < 0 ? -lx : lx), ly, k * .9, '#ffcf6e', .6 + .1 * Math.sin(t * 5)); ctx.restore(); ctx.fillStyle = '#e8a849'; ctx.beginPath(); ctx.ellipse(lx, ly, k * .08, k * .1, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#fff2c4'; ctx.beginPath(); ctx.ellipse(lx, ly, k * .04, k * .06, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#3a2a1e'; ctx.fillRect(lx - k * .05, ly - k * .12, k * .1, k * .025); }
    if (extra && extra.carry) { ctx.fillStyle = css(extra.carry); ctx.fillRect(k * .1, -k * .78, k * .2, k * .14); ctx.fillStyle = css('#c9a24a'); ctx.fillRect(k * .1, -k * .73, k * .2, k * .03); }
    // 头
    const skin = c.ghost ? '#f6f1e6' : '#efd6b8';
    ctx.fillStyle = css(skin); ctx.beginPath(); ctx.arc(0, -k * 1.1, k * .15, 0, TAU); ctx.fill();
    if (c.beard) { ctx.fillStyle = '#efefe8'; ctx.beginPath(); ctx.moveTo(-k * .05, -k * 1.04); ctx.quadraticCurveTo(k * .06, -k * .82, k * .1, -k * 1.04); ctx.fill(); }
    if (c.mark) { ctx.fillStyle = '#c9a24a'; ctx.fillRect(-k * .05, -k * 1.2, k * .1, k * .015); }
    // 冠帽
    ctx.fillStyle = css(c.hatc || '#1e1e1e');
    switch (c.hat) {
      case 'li': ctx.beginPath(); ctx.moveTo(-k * .38, -k * 1.12); ctx.quadraticCurveTo(0, -k * 1.5, k * .38, -k * 1.12); ctx.quadraticCurveTo(0, -k * 1.2, -k * .38, -k * 1.12); ctx.fill(); if (c.cord) { ctx.strokeStyle = css(c.cord); ctx.lineWidth = k * .025; ctx.beginPath(); ctx.moveTo(-k * .1, -k * 1.13); ctx.lineTo(-k * .02, -k * .98); ctx.lineTo(k * .1, -k * 1.13); ctx.stroke(); } ctx.fillStyle = css(shade(c.hatc, .8)); ctx.beginPath(); ctx.arc(0, -k * 1.36, k * .03, 0, TAU); ctx.fill(); break;
      case 'sanshan': ctx.fillStyle = '#1c1c1c'; ctx.beginPath(); ctx.ellipse(0, -k * 1.22, k * .16, k * .1, 0, Math.PI, 0); ctx.fill(); ctx.fillRect(-k * .17, -k * 1.24, k * .34, k * .06); ctx.beginPath(); ctx.ellipse(-k * .12, -k * 1.33, k * .06, k * .09, -.4, 0, TAU); ctx.ellipse(k * .12, -k * 1.33, k * .06, k * .09, .4, 0, TAU); ctx.fill(); break;
      case 'yishan': ctx.fillStyle = '#1c1c1c'; ctx.beginPath(); ctx.ellipse(0, -k * 1.2, k * .16, k * .12, 0, Math.PI, 0); ctx.fill(); ctx.beginPath(); ctx.ellipse(-k * .1, -k * 1.38, k * .05, k * .1, -.6, 0, TAU); ctx.ellipse(k * .1, -k * 1.38, k * .05, k * .1, .6, 0, TAU); ctx.fill(); break;
      case 'helm': ctx.fillStyle = '#2a2a2a'; ctx.beginPath(); ctx.ellipse(0, -k * 1.17, k * .17, k * .13, 0, Math.PI, 0); ctx.fill(); ctx.fillStyle = '#b8452f'; ctx.beginPath(); ctx.arc(0, -k * 1.32, k * .035, 0, TAU); ctx.fill(); ctx.fillStyle = '#2a2a2a'; ctx.fillRect(-k * .2, -k * 1.18, k * .4, k * .03); break;
      case 'wrap': ctx.beginPath(); ctx.ellipse(0, -k * 1.18, k * .16, k * .09, 0, Math.PI, 0); ctx.fill(); break;
      case 'cap': ctx.beginPath(); ctx.ellipse(0, -k * 1.18, k * .145, k * .1, 0, Math.PI, 0); ctx.fill(); break;
      case 'turban': ctx.beginPath(); ctx.ellipse(0, -k * 1.2, k * .18, k * .13, 0, Math.PI, 0); ctx.fill(); ctx.fillRect(-k * .18, -k * 1.21, k * .36, k * .05); break;
      case 'band': ctx.fillRect(-k * .15, -k * 1.2, k * .3, k * .05); ctx.fillStyle = '#1c1c1c'; ctx.beginPath(); ctx.ellipse(0, -k * 1.2, k * .14, k * .07, 0, Math.PI, 0); ctx.fill(); break;
      case 'futou': ctx.fillStyle = '#1c1c1c'; ctx.beginPath(); ctx.ellipse(0, -k * 1.2, k * .15, k * .12, 0, Math.PI, 0); ctx.fill(); ctx.fillRect(-k * .32, -k * 1.22, k * .64, k * .025); break;
      case 'tuft': ctx.fillStyle = '#1c1c1c'; ctx.beginPath(); ctx.arc(0, -k * 1.25, k * .05, 0, TAU); ctx.fill(); break;
      case 'bald': break;
    }
    ctx.restore();
  }

  window.ART = { shipShell, hand, beacon, charK: CHAR_K, hallParts, badge, goalRing, goalBeam, lotus, grain, ctx: () => ctx, bgShip, setCtx, rng, drawPaper, vignette, sky, disc, mountains, mist, sea, cloud, stars, birds, rain, motes, glow, P, CH, drawChar, M };
})();
