/* 星槎 · 主循环、渲染、输入、剧本 API、界面流程 */
'use strict';
(function () {
  const { lerp, clamp, K, css, mixc, shade, Cam, proj, World, Char, drawCube, matOf, poly, Draw, fogMix, TAU } = ENG;
  const canvas = document.getElementById('cv');
  const ctx = canvas.getContext('2d');
  ENG.setCtx(ctx); ART.setCtx(ctx);
  let VW = 0, VH = 0, DPR = 1;
  const PV = /pv=1/.test(location.search);
  const TOUCH = (window.matchMedia && matchMedia('(pointer: coarse)').matches) || 'ontouchstart' in window;

  const G = window.G = {
    world: null, level: null, li: -1, t: 0, lock: 0, chars: {}, player: null, ripple: null, demo: false,
    camT: null, cam: { x: 0, y: 0, z: 0, zoom: 12 }, camFrom: null, fade: 0, fadeTo: 0, flags: {}, done: false,
    speedMul: 1, touch: TOUCH, lowQ: TOUCH && !PV, dprCap: PV ? 1 : 2,
    view: { dx: 0, dy: 0, k: 1 },
  };
  try { G.fast = /roadshow=1/.test(location.search) || localStorage.getItem('xc_fast') === '1'; } catch (e) { G.fast = false; }

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, G.dprCap);
    VW = window.innerWidth; VH = window.innerHeight;
    canvas.width = Math.round(VW * DPR); canvas.height = Math.round(VH * DPR); canvas.style.width = VW + 'px'; canvas.style.height = VH + 'px';
    bgKey = ''; finKey = '';
    document.body.classList.toggle('portrait', VW < VH);
    if (G.onResize) G.onResize();
  }
  let bgKey = '', finKey = '', bgT = 0;
  const bgC = document.createElement('canvas'), bgX = bgC.getContext('2d');
  const finC = document.createElement('canvas'), finX = finC.getContext('2d');
  window.addEventListener('resize', resize); resize();

  /* ---------- 相机 ---------- */
  function applyCam() {
    const c = G.cam, v = G.view; const zoom = c.zoom / v.k;
    Cam.s = Math.min(VW, VH * 1.6) / zoom * DPR; Cam.cx = VW * DPR / 2 + v.dx * DPR; Cam.cy = VH * DPR * (VW < VH ? .5 : (c.sy || .52)) + v.dy * DPR;
    Cam.dpr = DPR; Cam.ox = (c.x - c.z) * ENG.C30; Cam.oy = (c.x + c.z) * .5 - c.y;
  }
  G.defaultK = () => VW < VH ? 1.25 : 1;
  G.camTo = (target, dur) => new Promise(res => {
    if (!dur) { Object.assign(G.cam, target); res(); return; }
    G.camT = { from: Object.assign({}, G.cam), to: Object.assign({}, G.cam, target), t: 0, dur, res };
  });

  /* ---------- 载入关卡 ---------- */
  G.load = function (i) {
    G.li = i; const L = G.level = LEVELS[i];
    const W = G.world = new World({ mats: L.mats, fog: L.fog });
    G.flags = {}; G.chars = {}; G.done = false; G.fx = []; G.noXray = false; G.lock = 0; G.ripple = null; G.handles = [];
    G._waits = []; G._untils = []; G.camT = null; G.fadeAnim = null; G.viewAnim = 0; G.view = { dx: 0, dy: 0, k: G.defaultK() }; bgKey = ''; finKey = ''; if (sayRes) { sayRes = null; sayEl.classList.remove('on'); }
    L.build(W, G);
    W.rebuild();
    for (const c of (L.chars || [])) G.addChar(c.id, c.kind, c.at, c);
    G.player = G.chars.p;
    Object.assign(G.cam, { sy: .52 }, L.cam);
    W.onRebuild = () => { for (const id in G.chars) { const c = G.chars[id]; const re = n => n ? (W.nodeOfBlock(n.b) || n) : n; c.node = re(c.node); c.from = c.from ? re(c.from) : null; c.path = c.path.map(re); } };
    W.onGroupStart = g => { if (g.sfx !== false) (g.type === 'rot' ? AUD.SFX.rotate : AUD.SFX.slide)(); };
    G.triggered = {};
    AUD.startMusic(L.music);
    AUD.ambient(L.amb === undefined ? .25 : L.amb, L.ambCut);
    document.getElementById('chapterTag').textContent = `卷${L.no} · ${L.title}`;
  };
  G.addChar = function (id, kind, at, o = {}) {
    const W = G.world; const c = new Char(W, id, Object.assign({ kind }, o));
    if (at) c.place(at);
    c.onStep = id === 'p' ? ((a, b) => { G._steps = (G._steps || 0) + 1; AUD.SFX.step(G._steps); if (G.level.lotus) (G.fx = G.fx || []).push({ w: W.nodeWorld(a.b), t: G.t, dur: 3.2 }); }) : null;
    c.arrived = (n) => { if (id === 'p') G.onPlayerArrive(n); };
    if (o.isBlocked === undefined) c.isBlocked = (n) => !c._free && Object.values(G.chars).some(o2 => o2 !== c && o2.node === n && o2.blocker && o2.visible);
    G.chars[id] = c; return c;
  };

  /* ---------- 剧本 API ---------- */
  const sayEl = document.getElementById('say'), sayName = document.getElementById('sayName'), sayText = document.getElementById('sayText');
  let sayRes = null, sayTimer = null;
  G.say = (who, text, o = {}) => new Promise(res => {
    sayEl.classList.add('on'); sayName.textContent = who || ''; sayName.style.display = who ? '' : 'none';
    sayText.textContent = ''; sayEl.classList.toggle('narr', !who);
    let i = 0; const chars = [...text];
    clearInterval(sayTimer);
    if (G.fast) { i = chars.length; sayText.textContent = text; }
    else sayTimer = setInterval(() => { i++; sayText.textContent = chars.slice(0, i).join(''); if (i >= chars.length) clearInterval(sayTimer); }, PV ? 1 : 45);
    const auto = o.auto || (G.demo ? Math.max(1.6, chars.length * .11) : 0);
    sayRes = () => { clearInterval(sayTimer); sayEl.classList.remove('on'); sayRes = null; res(); };
    sayEl._full = () => { if (i < chars.length) { i = chars.length; sayText.textContent = text; clearInterval(sayTimer); return true; } return false; };
    if (auto) G.wait(auto).then(() => sayRes && sayRes());
  });
  G.wait = s => new Promise(res => { const t0 = G.t; G._waits.push({ until: t0 + s, res }); });
  G._waits = [];
  G.until = fn => new Promise(res => G._untils.push({ fn, res }));
  G._untils = [];
  G.walk = (id, key, o = {}) => new Promise(res => {
    const c = G.chars[id]; const W = G.world; if (W.dirty) W.rebuild();
    const to = W.nodes.get(key); const block = o.avoid ? new Set(Object.values(G.chars).filter(x => x !== c && x.blocker && x.visible).map(x => x.node)) : null;
    const p = W.path(c.node, to, Object.assign({ block }, o)); if (!o.avoid) c._free = true;
    if (!p) { res(false); return; }
    if (p.length === 1) { res(true); return; }
    c.go(p); c.onArrive = () => res(true);
  });
  G.lockIn = async fn => { G.lock++; try { await fn(); } finally { G.lock--; } };
  G.setGroup = (id, st, dur) => G.world.setGroup(id, st, dur);
  G.fadeOut = (d = .8) => new Promise(res => { G.fadeAnim = { from: G.fade, to: 1, t: 0, d, res }; });
  G.fadeIn = (d = .8) => new Promise(res => { G.fadeAnim = { from: G.fade, to: 0, t: 0, d, res }; });
  G.at = (id) => G.chars[id] && G.chars[id].node ? G.chars[id].node.key : null;
  G.shake = (a) => { Cam.shake = a; };

  /* ---------- 触发 ---------- */
  G.onPlayerArrive = function (n) {
    const L = G.level; if (!L.triggers) return;
    for (const tr of L.triggers) {
      if (G.triggered[tr.id || tr.at] && tr.once !== false) continue;
      const hit = Array.isArray(tr.at) ? tr.at.includes(n.key) : tr.at === n.key;
      if (hit && (!tr.when || tr.when(G))) { G.triggered[tr.id || tr.at] = 1; G.lockIn(() => tr.run(G)); break; }
    }
  };

  /* ---------- 机关使用 ---------- */
  G.useHandle = function (h, dir) {
    const W = G.world;
    if (G.lock || W.anyBusy()) return false;
    if (h.active && !h.active()) { AUD.SFX.nope(); if (h.hint) G.toast(h.hint); return false; }
    const p = G.player;
    const near = typeof h.near === 'function' ? h.near(G) : h.near;
    if (near && !near.includes(p.node.key)) {
      // 先走过去
      let best = null; const block = new Set(Object.values(G.chars).filter(x => x !== p && x.blocker).map(x => x.node));
      for (const k of near) { const path = W.path(p.node, W.nodes.get(k), { block }); if (path && (!best || path.length < best.length)) best = path; }
      if (!best) { AUD.SFX.nope(); G.toast(h.far || '走不到机关旁——先想办法接出一条路'); G.fx = (G.fx || []).concat(near.map(k => W.nodes.get(k)).filter(Boolean).map(n => ({ w: W.nodeWorld(n.b), t: G.t, dur: 2.2, kind: 'hint' }))); return false; }
      p.go(best); p.onArrive = () => G.useHandle(h, dir); return true;
    }
    if (p.moving) return false;
    AUD.SFX.tap();
    Promise.resolve(h.use(G, dir)).then(() => { G.checkWin && G.checkWin(); });
    return true;
  };
  let toastT = null;
  G.toast = (s) => { const e = document.getElementById('toast'); e.textContent = s; e.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => e.classList.remove('on'), 2200); };

  /* ---------- 输入 ---------- */
  function pick(mx, my) {
    const W = G.world; mx *= DPR; my *= DPR;
    // 机关
    for (const p of W.props) if (p.type === 'handle' && p._sp && (!p.active || p.active() || p.hint)) {
      const d = Math.hypot(mx - p._sp[0], my - (p._sp[1] - (p.flat ? 0 : Cam.s * .3))); if (d < Math.max(Cam.s * .75, (TOUCH ? 34 : 0) * DPR)) return { handle: p };
    }
    // 节点
    let best = null, bd = -1e9;
    for (const n of W.nodes.values()) {
      const b = n.b; const g = b.group ? W.groups[b.group] : null; const T = g ? (q => g.T(q)) : (q => q);
      const y = b.stair ? b.hy + .5 : b.hy + 1; const o = [b.hx, b.hz];
      const pts = [[o[0], y, o[1]], [o[0] + 1, y, o[1]], [o[0] + 1, y, o[1] + 1], [o[0], y, o[1] + 1]].map(q => { const w = T(q); return proj(w[0], w[1], w[2]); });
      if (inPoly(mx, my, pts)) { const c = T([o[0] + .5, y, o[1] + .5]); const d = c[0] + c[1] + c[2]; if (d > bd) { bd = d; best = n; } }
    }
    if (!best && TOUCH) { // 触屏容差：就近吸附到最近的可走格
      let bd2 = Math.max(Cam.s * .7, 26 * DPR);
      for (const n of W.nodes.values()) { const b = n.b; const g = b.group ? W.groups[b.group] : null; const y = b.stair ? b.hy + .5 : b.hy + 1; const c = g ? g.T([b.hx + .5, y, b.hz + .5]) : [b.hx + .5, y, b.hz + .5]; const q = proj(c[0], c[1], c[2]); const d = Math.hypot(mx - q[0], my - q[1]); if (d < bd2) { bd2 = d; best = n; } }
    }
    return best ? { node: best } : null;
  }
  function inPoly(x, y, pts) { let c = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { if (((pts[i][1] > y) !== (pts[j][1] > y)) && (x < (pts[j][0] - pts[i][0]) * (y - pts[i][1]) / (pts[j][1] - pts[i][1]) + pts[i][0])) c = !c; } return c; }
  G.clickAt = function (mx, my) {
    if (sayRes) { if (!sayEl._full()) sayRes(); return; }
    if (G.lock || !G.world || G.done || G.paused) return;
    const r = pick(mx, my); const W = G.world; const p = G.player;
    if (!r) return;
    if (r.handle) { G.useHandle(r.handle); return; }
    if (W.anyBusy()) return;
    const block = new Set(Object.values(G.chars).filter(x => x !== p && x.blocker && x.visible).map(x => x.node));
    const start = p.moving ? p.node : p.node;
    const path = W.path(start, r.node, { block });
    G.ripple = { x: mx * DPR, y: my * DPR, t: G.t, ok: !!path };
    if (!path) { AUD.SFX.nope(); return; }
    if (p.moving) { p.path = path.slice(1); } else p.go(path);
    p.onArrive = null;
  };
  // 手势：轻点＝行走/操作；整关都在视口内时不允许拖动地形（防误触），放大后才可单指平移；双指捏合 / 滚轮缩放；松手回弹
  const pts = new Map(); let gest = null;
  const kMin = () => G.defaultK() * .9, canPan = () => G.view.k > G.defaultK() * 1.06;
  const clampView = () => { const v = G.view, k0 = G.defaultK(); v.k = clamp(v.k, kMin(), 2.8); const ex = Math.max(0, v.k / k0 - 1); const lx = VW * (.5 * ex + .06), ly = VH * (.5 * ex + .06); v.dx = clamp(v.dx, -lx, lx); v.dy = clamp(v.dy, -ly, ly); };
  G.resetView = () => { G.viewAnim = 1; };
  const two = () => { const a = [...pts.values()]; return { d: Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) || 1, mx: (a[0].x + a[1].x) / 2, my: (a[0].y + a[1].y) / 2 }; };
  canvas.addEventListener('pointerdown', e => {
    AUD.init(); try { canvas.setPointerCapture(e.pointerId); } catch (_) { }
    pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); G.viewAnim = 0;
    if (pts.size === 1) gest = { mode: 'tap', x0: e.clientX, y0: e.clientY, dx0: G.view.dx, dy0: G.view.dy };
    else if (pts.size === 2) { const t = two(); gest = { mode: 'pinch', d0: t.d, k0: G.view.k, mx0: t.mx, my0: t.my, dx0: G.view.dx, dy0: G.view.dy }; }
  });
  canvas.addEventListener('pointermove', e => {
    const p = pts.get(e.pointerId); if (!p || !gest) return; p.x = e.clientX; p.y = e.clientY;
    if (gest.mode === 'tap') { const d = Math.hypot(p.x - gest.x0, p.y - gest.y0); if (d > 12) { if (canPan()) Object.assign(gest, { mode: 'pan', x0: p.x, y0: p.y, dx0: G.view.dx, dy0: G.view.dy }); else if (d > 30) gest.mode = 'none'; } }
    if (gest.mode === 'pan' && pts.size === 1) { G.view.dx = gest.dx0 + p.x - gest.x0; G.view.dy = gest.dy0 + p.y - gest.y0; clampView(); }
    else if (gest.mode === 'pinch' && pts.size === 2) {
      const t = two(); const k = clamp(gest.k0 * t.d / gest.d0, kMin(), 2.8); const r = k / gest.k0;
      const cx = VW / 2, cy = VH * (VW < VH ? .5 : (G.cam.sy || .52));
      G.view.k = k; G.view.dx = (gest.dx0 + cx - gest.mx0) * r - (cx - t.mx); G.view.dy = (gest.dy0 + cy - gest.my0) * r - (cy - t.my); clampView();
    }
  });
  const up = e => {
    if (!pts.has(e.pointerId)) return; pts.delete(e.pointerId);
    if (gest && gest.mode === 'tap' && pts.size === 0 && e.type === 'pointerup') G.clickAt(e.clientX, e.clientY);
    if (pts.size === 0) gest = null; else if (gest && gest.mode === 'pinch') gest = { mode: 'done' };
  };
  canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', e => { e.preventDefault(); G.viewAnim = 0; const k0 = G.view.k; const k = clamp(k0 * Math.exp(-e.deltaY * .0015), kMin(), 2.8), r = k / k0; const cx = VW / 2, cy = VH * (G.cam.sy || .52); G.view.k = k; G.view.dx = (G.view.dx + cx - e.clientX) * r - (cx - e.clientX); G.view.dy = (G.view.dy + cy - e.clientY) * r - (cy - e.clientY); clampView(); G._wheelT = performance.now(); }, { passive: false });
  // 视角回弹：缩小到默认以下会弹回；在默认大小附近时偏移归零；点「复位」平滑回正
  function viewSpring(dt) {
    const v = G.view, k0 = G.defaultK(), e = Math.min(1, dt * 6); if (pts.size || (G._wheelT && performance.now() - G._wheelT < 250)) return;
    if (G.viewAnim) { v.dx += (0 - v.dx) * e; v.dy += (0 - v.dy) * e; v.k += (k0 - v.k) * e; if (Math.abs(v.dx) + Math.abs(v.dy) < .5 && Math.abs(v.k - k0) < .002) { v.dx = v.dy = 0; v.k = k0; G.viewAnim = 0; } return; }
    if (v.k < k0) v.k += (k0 - v.k) * e;
    if (v.k <= k0 * 1.06) { v.dx += (0 - v.dx) * e; v.dy += (0 - v.dy) * e; }
  }
  let viewBtnOn = false;
  function viewBtn() { const v = G.view, k0 = G.defaultK(); const on = !!G.world && !G.titleOn && (Math.abs(v.dx) > 8 || Math.abs(v.dy) > 8 || Math.abs(v.k - k0) > k0 * .05); if (on !== viewBtnOn) { viewBtnOn = on; document.getElementById('hudView').classList.toggle('show', on); } }
  canvas.addEventListener('dblclick', () => G.resetView());
  ['click', 'touchend'].forEach(ev => document.addEventListener(ev, () => AUD.init(), { passive: true }));
  sayEl.addEventListener('pointerdown', e => { e.stopPropagation(); if (sayRes && !sayEl._full()) sayRes(); });
  // 调试 / PV：按节点键直接点击
  G.clickNode = key => { const n = G.world.nodes.get(key); if (!n) return false; const p = G.player; const block = new Set(Object.values(G.chars).filter(x => x !== p && x.blocker && x.visible).map(x => x.node)); const path = G.world.path(p.node, n, { block }); if (!path) return false; G.ripple = null; if (G.showTaps) G.tap = { w: G.world.nodeWorld(n.b), t: G.t }; p.go(path); return true; };
  G.clickHandle = id => { const h = G.world.props.find(p => p.hid === id); if (h && G.showTaps) { const g = h.group ? G.world.groups[h.group] : null; G.tap = { w: g ? g.T(h.at) : h.at, t: G.t }; } return h ? G.useHandle(h) : false; };

  // 机关状态：0 不可用 · 1 可用（需走过去）· 2 就在手边
  function handleState(h) {
    if (h.active && !h.active()) return 0;
    if (G.lock || !G.player || !G.player.node) return 1;
    const near = typeof h.near === 'function' ? h.near(G) : h.near;
    return (!near || near.includes(G.player.node.key)) ? 2 : 1;
  }
  G.handleState = handleState;
  let objText = null;
  function updateObjective() {
    const L = G.level, el = document.getElementById('goal'); if (!el) return;
    const ui = id => document.getElementById(id).classList.contains('on'); const t = (L && L.objective && G.world && !G.done && ui('hud') && !ui('card') && !ui('note') && !ui('menu') && !G.paused) ? (L.objective(G) || '') : '';
    if (t === objText) return; objText = t;
    el.classList.remove('on', 'flash'); if (!t) return;
    const [m, st] = t.split('｜'); el.querySelector('span').textContent = m; el.querySelector('em').textContent = st || ''; void el.offsetWidth; el.classList.add('on', 'flash');
  }

  /* ---------- 渲染 ---------- */
  function drawWater(W, w) {
    const items = [];
    const L = w.level;
    for (let x = w.x0; x <= w.x1; x++) for (let z = w.z0; z <= w.z1; z++) {
      items.push({
        d: x + .5 + (L - .5) + z + .5 - .02 + (w.bias || 0), f: () => {
          const c = w.c || '#7fb1b4';
          const top = [[x, L, z], [x + 1, L, z], [x + 1, L, z + 1], [x, L, z + 1]].map(q => proj(q[0], q[1], q[2]));
          poly(top, css(fogMix(c, L, W), w.a || .55));
          // 波光
          const s = Math.sin(W.t * 1.5 + x * 1.3 + z * .7);
          if (s > .3) { const a = proj(x + .25, L, z + .5), b = proj(x + .6, L, z + .5); ctx.strokeStyle = css('#ffffff', .25 * s); ctx.lineWidth = Math.max(1, Cam.s * .02); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
          const y0 = w.y0 === undefined ? 0 : w.y0;
          if (L - y0 > .02) {
            if (x === w.x1) poly([[x + 1, L, z], [x + 1, L, z + 1], [x + 1, y0, z + 1], [x + 1, y0, z]].map(q => proj(q[0], q[1], q[2])), css(shade(c, .8), (w.a || .55) * .9));
            if (z === w.z1) poly([[x, L, z + 1], [x + 1, L, z + 1], [x + 1, y0, z + 1], [x, y0, z + 1]].map(q => proj(q[0], q[1], q[2])), css(shade(c, .7), (w.a || .55) * .9));
          }
        }
      });
    }
    return items;
  }
  function render() {
    const W = G.world, L = G.level; const w = VW * DPR, h = VH * DPR;
    applyCam();
    if (Cam.shake > 0) { Cam.cx += (Math.random() - .5) * Cam.shake * DPR; Cam.cy += (Math.random() - .5) * Cam.shake * DPR; Cam.shake *= .9; if (Cam.shake < .2) Cam.shake = 0; }
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (!W) { ctx.fillStyle = '#efe8d8'; ctx.fillRect(0, 0, w, h); return; }
    if (G.lowQ && !G.rec) { // 手机：背景按 ~12fps 缓存重绘
      const key = w + 'x' + h + ':' + G.li; const now = performance.now();
      if (key !== bgKey || now - bgT > 80) { if (bgC.width !== w || bgC.height !== h) { bgC.width = w; bgC.height = h; } ART.setCtx(bgX); bgX.setTransform(1, 0, 0, 1, 0, 0); L.bg(bgX, w, h, G.t, G); ART.setCtx(ctx); bgKey = key; bgT = now; }
      ctx.drawImage(bgC, 0, 0);
    } else L.bg(ctx, w, h, G.t, G);
    const items = [], top = [];
    // 玩家身体在屏幕上的矩形：挡在玩家前面的方块会变半透明（解决视觉盲区）
    const pl = G.player, pr = (pl && pl.visible && pl.node && !G.noXray && !G.titleOn) ? (() => { const q = pl.worldPos(), f = proj(q[0], q[1], q[2]), k = Cam.s * ART.charK; return { x0: f[0] - k * .3, x1: f[0] + k * .3, y0: f[1] - k * 1.45, y1: f[1] - k * .12, d: pl.depth() + .2 }; })() : null;
    const fk = Math.min(1, (G._rdt || .016) * 8);
    for (const b of W.blocks) {
      if (b.hidden || b.invisible) continue;
      const g = b.group ? W.groups[b.group] : null;
      const T = g ? (q => g.T(q)) : (q => q), N = g ? (n => g.N(n)) : (n => n);
      const c = T([b.hx + .5, b.hy + .5, b.hz + .5]); const d = c[0] + c[1] + c[2];
      let ft = 1;
      if (pr && d > pr.d && !b.noFade) { const q = proj(c[0], c[1], c[2]); if (q[0] + Cam.s * .8 > pr.x0 && q[0] - Cam.s * .8 < pr.x1 && q[1] + Cam.s * .95 > pr.y0 && q[1] - Cam.s * .95 < pr.y1) ft = .3; }
      b._fa = b._fa === undefined ? ft : b._fa + (ft - b._fa) * fk;
      const fa = b._fa;
      items.push({ d: d + b.layer * 100, f: fa > .985 ? () => drawCube(W, b, T, N, matOf(W, b)) : () => { ctx.save(); ctx.globalAlpha = fa; drawCube(W, b, T, N, matOf(W, b)); ctx.restore(); } });
    }
    for (const wt of W.waters) items.push(...drawWater(W, wt));
    for (const p of W.props) {
      if (p.hidden && (typeof p.hidden !== 'function' || p.hidden())) continue;
      const g = p.group ? W.groups[p.group] : null;
      const T = g ? (q => g.T(q)) : (q => q), N = g ? (n => g.N(n)) : (n => n);
      const a = p.at || p.anchor || (p.rect ? [(p.rect[0] + p.rect[2]) / 2, p.y, (p.rect[1] + p.rect[3]) / 2] : p.a);
      const c = T(a); const fn = ART.P[p.type === 'handle' ? 'handle' : p.kind];
      if (p.kind === 'hall' && p.type !== 'handle') { for (const part of ART.hallParts(p)) items.push({ d: part.d + (p.layer || 0) * 100, f: () => ART.P.hall(p, T, N, W, G.t, part) }); continue; }
      if (p.type === 'handle') top.push({ p, T, N });
      items.push({ d: c[0] + c[1] + c[2] + (p.depthBias || 0) + (p.layer || 0) * 100, f: () => { const al = p.alpha === undefined ? 1 : (typeof p.alpha === 'function' ? p.alpha() : p.alpha); if (al <= 0.01) return; if (al < 1) { ART.ctx().save(); ART.ctx().globalAlpha *= al; } fn(p, T, N, W, G.t); if (al < 1) ART.ctx().restore(); } });
    }
    for (const id in G.chars) {
      const c = G.chars[id]; if (!c.visible || !c.node) continue;
      items.push({ d: c.depth() + (c.layer || 0) * 100, f: () => { const p = c.worldPos(); const s = proj(p[0], p[1], p[2]); ART.drawChar(c.kind, s[0], s[1], c.face, c.bob, c.alpha, c.scale, G.t, c.extra); } });
    }
    // 目标光环（金色莲纹，呼吸）
    const goals = (L.goal && !G.lock && !G.done && !G.titleOn) ? (L.goal(G) || []) : [];
    for (const key of goals) { const n = W.nodes.get(key); if (!n) continue; const q = W.nodeWorld(n.b); items.push({ d: q[0] + q[1] + q[2] + .02, f: () => ART.goalRing(q, G.t) }); }
    // 步步生莲等地面特效
    if (G.fx) { G.fx = G.fx.filter(e => G.t - e.t < e.dur); for (const e of G.fx) items.push({ d: e.w[0] + e.w[1] + e.w[2] + .03, f: () => ART.lotus(e.w, (G.t - e.t) / e.dur, e.kind) }); }
    items.sort((a, b) => a.d - b.d);
    for (const it of items) it.f();
    // ---- 顶层：被遮挡的人与机关以淡影透出；机关统一标签 ----
    const ui = !G.lock && !G.done && !G.titleOn;
    if (pr) { const q = pl.worldPos(), s = proj(q[0], q[1], q[2]); ctx.save(); ctx.globalAlpha = .42; ART.drawChar(pl.kind, s[0], s[1], pl.face, pl.bob, pl.alpha, pl.scale, G.t, pl.extra, true); ctx.restore(); }
    for (const key of goals) { const n = W.nodes.get(key); if (n) ART.goalBeam(W.nodeWorld(n.b), G.t); }
    for (const h of top) { if (h.p.hidden && (typeof h.p.hidden !== 'function' || h.p.hidden())) continue; ctx.save(); ctx.globalAlpha = .55; ART.P.handle(h.p, h.T, h.N, W, G.t, true); ctx.restore(); }
    if (ui) for (const h of top) { if (h.p.hidden && (typeof h.p.hidden !== 'function' || h.p.hidden())) continue; ART.badge(h.p, G.t, handleState(h.p)); }
    // 点击涟漪
    if (G.tap) { const k = (G.t - G.tap.t) / 2.8; if (k < 1) { const q = proj(G.tap.w[0], G.tap.w[1], G.tap.w[2]); const R = Cam.s; ctx.save();
      for (const d of [0, .22]) { const kk = Math.max(0, Math.min(1, (k - d) / .7)); if (kk <= 0 || kk >= 1) continue; const a = 1 - kk, rx = R * (.18 + .6 * kk), ry = rx * .5;
        ctx.lineWidth = Math.max(3, R * .07); ctx.strokeStyle = `rgba(184,69,47,${a * .9})`; ctx.beginPath(); ctx.ellipse(q[0], q[1], rx, ry, 0, 0, TAU); ctx.stroke();
        ctx.lineWidth = Math.max(1.5, R * .025); ctx.strokeStyle = `rgba(255,250,236,${a})`; ctx.beginPath(); ctx.ellipse(q[0], q[1], rx, ry, 0, 0, TAU); ctx.stroke(); }
      if (k < .5) { const a = 1 - k / .5; ctx.fillStyle = `rgba(184,69,47,${.9 * a})`; ctx.strokeStyle = `rgba(255,250,236,${a})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(q[0], q[1], R * .13, R * .065, 0, 0, TAU); ctx.fill(); ctx.stroke(); }
      ctx.restore(); } }
    if (G.ripple) { const r = G.ripple, k = (G.t - r.t) / .6; if (k < 1) { ctx.strokeStyle = r.ok ? `rgba(255,248,225,${1 - k})` : `rgba(184,69,47,${1 - k})`; ctx.lineWidth = 2 * DPR; ctx.beginPath(); ctx.ellipse(r.x, r.y, (8 + 30 * k) * DPR, (4 + 15 * k) * DPR, 0, 0, TAU); ctx.stroke(); } }
    if (L.fg) L.fg(ctx, w, h, G.t, G);
    if (G.lowQ && !G.rec) { // 手机：纸纹 + 暗角合成一张，每帧只贴一次
      const key = w + 'x' + h + ':' + G.li;
      if (key !== finKey) { finC.width = w; finC.height = h; ART.setCtx(finX); finX.clearRect(0, 0, w, h); ART.vignette(w, h, L.vig || '#2a2018', L.vigA); ART.grain(w, h, L.paper); ART.setCtx(ctx); finKey = key; }
      ctx.drawImage(finC, 0, 0);
    } else { ART.drawPaper(w, h, L.paper); ART.vignette(w, h, L.vig || '#2a2018', L.vigA); }
    if (G.fade > 0) { ctx.fillStyle = css(L.fadeC || '#f1ead9', G.fade); ctx.fillRect(0, 0, w, h); }
  }

  /* ---------- 主循环 ---------- */
  function step(dt) {
    dt *= G.speedMul;
    G.t += dt;
    if (!G.world) return;
    const W = G.world;
    W.update(dt);
    for (const id in G.chars) G.chars[id].update(dt);
    if (!W.dirty && !W.anyBusy()) for (const id in G.chars) {
      const c = G.chars[id]; if (c.moving || !c.node) continue;
      if (c.goal && c.node.key !== c.goal) {
        const to = W.nodes.get(c.goal); const p = to && W.path(c.node, to, { noStairs: c.noStairs });
        if (p && p.length > 1) { c._free = true; c.go(p); }
      } else if (c.goal && c.node.key === c.goal && c.onGoal) { const f = c.onGoal; c.onGoal = null; f(c); }
      if (c.follow) {
        const t = G.chars[c.follow]; if (!t.node || t.moving) continue;
        const p = W.path(c.node, t.node, { noStairs: c.noStairs });
        if (p && p.length > 2) { c._free = true; c.go(p.slice(0, -1)); }
      }
    }
    if (G.level.update) G.level.update(G, dt);
    updateObjective(); viewSpring(dt); viewBtn();
    if (G.camT) { const v = G.view, e = Math.min(1, dt * 3), k0 = G.defaultK(); v.dx += (0 - v.dx) * e; v.dy += (0 - v.dy) * e; v.k += (k0 - v.k) * e; }
    if (G.camT) { const c = G.camT; c.t += dt / c.dur; const k = ENG.ease(Math.min(1, c.t)); for (const key of ['x', 'y', 'z', 'zoom', 'sy']) if (c.to[key] !== undefined) G.cam[key] = lerp(c.from[key] === undefined ? c.to[key] : c.from[key], c.to[key], k); if (c.t >= 1) { G.camT = null; c.res(); } }
    if (G.fadeAnim) { const f = G.fadeAnim; f.t += dt / f.d; G.fade = lerp(f.from, f.to, Math.min(1, f.t)); if (f.t >= 1) { G.fadeAnim = null; f.res(); } }
    G._waits = G._waits.filter(w => { if (G.t >= w.until) { w.res(); return false; } return true; });
    G._untils = G._untils.filter(u => { if (u.fn(G)) { u.res(); return false; } return true; });
  }
  G.step = step; G.render = render;
  let last = performance.now(); const perf = { n: 0, t: 0, last: performance.now() };
  function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    G._rdt = dt;
    if (!G.manual) { step(dt); render(); }
    if (G.lowQ && !G.manual) { perf.n++; perf.t += now - perf.last; perf.last = now; if (perf.t > 2500) { const fps = perf.n / perf.t * 1000; if (fps < 40 && G.dprCap > 1.25 && devicePixelRatio > 1.25) { G.dprCap = Math.max(1.25, Math.min(G.dprCap, devicePixelRatio) - .25); resize(); } perf.n = 0; perf.t = 0; } } else perf.last = now;
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);

  /* ---------- 界面流程 ---------- */
  const $ = id => document.getElementById(id);
  const imgOf = i => `img/l${i}.jpg`;
  const preload = src => { const im = new Image(); im.src = src; return im; };
  G.showCard = (L, i) => new Promise(res => {
    const c = $('card');
    $('cardImg').style.backgroundImage = `url(${imgOf(i === undefined ? G.li : i)})`;
    $('cardNo').textContent = '卷' + L.no; $('cardTitle').textContent = L.title; $('cardSub').textContent = L.sub;
    $('cardRel').textContent = L.relation ? '人伦 · ' + L.relation : '';
    $('cardLead').textContent = L.lead || '';
    $('cardQuote').textContent = L.quote ? '「' + L.quote.text + '」' : ''; $('cardSrc').textContent = L.quote ? '—— ' + L.quote.src : '';
    c.classList.add('on'); AUD.SFX.page();
    const done = () => { c.classList.remove('on'); c.onclick = null; setTimeout(res, 700); };
    c.onclick = () => { AUD.init(); done(); };
    if ((G.demo || PV) && !G.rec) setTimeout(done, PV ? 3200 : 4200);
    if (LEVELS[(i || 0) + 1]) preload(imgOf((i || 0) + 1));
  });
  // 关间过场：一张岩彩衔接图 + 一句白话
  G.interlude = (img, text, dur) => new Promise(res => {
    const e = $('inter'); $('interImg').style.backgroundImage = `url(img/${img}.jpg)`; $('interText').textContent = text;
    e.classList.add('on'); AUD.SFX.page();
    let fin = false; const done = () => { if (fin) return; fin = true; e.classList.remove('on'); e.onclick = null; setTimeout(res, 800); };
    setTimeout(() => { e.onclick = () => { AUD.init(); done(); }; }, 400);
    setTimeout(done, (G.demo || PV) && !G.rec ? 2600 : (dur || 5200));
  });
  // 卷三：战斗特写卡（展开 → 平移 → 收起）
  G.battle = (text) => new Promise(res => {
    const e = $('battle'); $('battleText').textContent = text || ''; void e.offsetWidth; e.classList.add('on'); AUD.SFX.clash(); setTimeout(() => AUD.SFX.drum(), 500); setTimeout(() => AUD.SFX.clash(), 1300);
    let fin = false; const done = () => { if (fin) return; fin = true; e.classList.remove('on'); e.onclick = null; setTimeout(res, 550); };
    setTimeout(() => { e.onclick = done; }, 900);
    setTimeout(done, G.demo && !G.rec ? 900 : 3400);
  });
  G.showNote = (L) => new Promise(res => {
    const n = $('note'); const nt = L.notes || {};
    $('noteTitle').textContent = `卷${L.no} · ${L.title} · 卷末注`;
    $('noteReal').innerHTML = (nt.real || []).map(s => `<li>${s}</li>`).join('');
    $('noteFic').innerHTML = (nt.fiction || []).map(s => `<li>${s}</li>`).join('');
    n.classList.add('on'); AUD.SFX.page();
    const done = () => { n.classList.remove('on'); n.onclick = null; setTimeout(res, 600); };
    n.onclick = done; if ((G.demo || PV) && !G.rec) setTimeout(done, 3500);
  });
  G.play = async function (i, o = {}) {
    G.paused = false; G.titleOn = false;
    $('title').classList.remove('on'); $('menu').classList.remove('on'); $('hud').classList.add('on');
    const L = LEVELS[i];
    G.fade = 1; G.load(i);
    if (o.seq && L.inter) await G.interlude(L.inter.img, L.inter.text);
    await G.showCard(L, i);
    G.fadeIn(1.2);
    if (L.start) await G.lockIn(() => L.start(G));
    if (TOUCH && !G._gHint) { G._gHint = 1; setTimeout(() => G.toast('轻点行走 · 双指放大后可拖动查看'), 2600); }
  };
  G.complete = async function () {
    if (G.done) return; G.done = true;
    const L = G.level;
    try { const s = JSON.parse(localStorage.getItem('xingcha') || '{}'); s[L.id] = 1; localStorage.setItem('xingcha', JSON.stringify(s)); } catch (e) { }
    AUD.SFX.solve();
    await G.fadeOut(1.4);
    await G.showNote(L);
    if (G.onComplete) { G.onComplete(G.li); return; }
    if (G.li + 1 < LEVELS.length) G.play(G.li + 1, { seq: true }); else G.ending();
  };
  G.ending = async function () {
    $('hud').classList.remove('on');
    const e = $('ending'); e.classList.add('on');
  };
  G.menu = function () {
    const m = $('menu'); const list = $('menuList'); list.innerHTML = '';
    let s = {}; try { s = JSON.parse(localStorage.getItem('xingcha') || '{}'); } catch (e) { }
    LEVELS.forEach((L, i) => {
      const d = document.createElement('div'); d.className = 'mi' + (s[L.id] ? ' done' : '');
      d.innerHTML = `<b>卷${L.no}</b><span>${L.title}</span><i>${L.sub}</i><em>${L.relation || ''}</em>`;
      d.onclick = () => { AUD.init(); G.goLandscape(); m.classList.remove('on'); G.play(i); }; list.appendChild(d);
    });
    m.classList.add('on'); G.paused = true;
  };
  if (TOUCH) document.body.classList.add('touch');
  try { if (sessionStorage.getItem('rotateOk')) document.body.classList.add('rotate-ok'); } catch (e) { }
  $('rotateOk').onclick = () => { document.body.classList.add('rotate-ok'); try { sessionStorage.setItem('rotateOk', 1); } catch (e) { } AUD.init(); };
  G.goLandscape = () => { // Android：全屏并锁定横屏；iOS 不支持则静默忽略
    if (!TOUCH) return; const d = document.documentElement;
    try { const r = d.requestFullscreen ? d.requestFullscreen({ navigationUI: 'hide' }) : null; Promise.resolve(r).then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape')).catch(() => { }); } catch (e) { }
  };
  $('btnStart').onclick = async () => { AUD.init(); G.goLandscape(); $('title').classList.remove('on'); await prologue(); G.play(0); };
  $('btnMenu').onclick = () => { AUD.init(); G.menu(); };
  $('hudMenu').onclick = () => G.menu();
  $('hudSound').onclick = () => { const on = AUD.toggle(); $('hudSound').classList.toggle('off', !on); };
  $('hudRetry').onclick = () => { if (G.li >= 0) { $('menu').classList.remove('on'); G.play(G.li); } };
  const fastLbl = () => { $('fastBtn').textContent = '路演模式 · ' + (G.fast ? '开' : '关'); $('fastBtn').classList.toggle('on', !!G.fast); };
  fastLbl(); $('fastBtn').onclick = () => { G.fast = !G.fast; try { localStorage.setItem('xc_fast', G.fast ? '1' : '0'); } catch (e) { } fastLbl(); G.toast(G.fast ? '路演模式：对白即时显示' : '路演模式已关闭'); };
  $('hudView').onclick = () => G.resetView();
  // 键盘：空格 / 回车 / → 推进对白与卡片
  document.addEventListener('keydown', e => {
    if (![' ', 'Enter', 'ArrowRight'].includes(e.key)) return;
    if (sayRes) { e.preventDefault(); if (!sayEl._full()) sayRes(); return; }
    for (const id of ['inter', 'card', 'note', 'prologue', 'battle']) { const el = $(id); if (el.classList.contains('on') && el.onclick) { e.preventDefault(); el.onclick(); return; } }
  });
  $('menuClose').onclick = () => { $('menu').classList.remove('on'); G.paused = false; if (!G.world) $('title').classList.add('on'); };
  $('endAgain').onclick = () => { $('ending').classList.remove('on'); G.titleBg(); $('title').classList.add('on'); };
  async function prologue() { // 动态 2D 平移绘卷：衔接图 + 金尘 + 三句白话，6–8 秒，随时可跳过
    const p = $('prologue'); const kv = p.querySelector('.kv'), du = p.querySelector('.dust');
    [kv, du].forEach(el => { el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''; });
    const lines = [...p.querySelectorAll('p')]; lines.forEach(l => l.classList.remove('on'));
    p.classList.add('on');
    await new Promise(r => {
      let fin = false; const f = () => { if (fin) return; fin = true; p.onclick = null; r(); };
      setTimeout(() => { p.onclick = f; }, 300);
      const gap = PV ? 1100 : 1900; lines.forEach((l, i) => setTimeout(() => l.classList.add('on'), 500 + i * gap));
      setTimeout(f, 500 + lines.length * gap + (PV ? 1200 : 1800));
    });
    p.classList.remove('on'); await new Promise(r => setTimeout(r, 800));
  }
  G.prologue = prologue;
  G.quick = function (i) { G.titleOn = false; ['title', 'menu', 'card', 'note', 'prologue', 'inter', 'battle'].forEach(id => $(id).classList.remove('on')); $('hud').classList.add('on'); G.load(i); G.fade = 0; if (G.level.start) G.lockIn(() => G.level.start(G)); };
  G.test = async function (i) { G.demo = true; G.onComplete = () => { window.__done = i; }; window.__done = null; G.quick(i); const log = await G.autoplay(null, { cont: true }); await G.until(() => G.done || window.__done !== null).catch(() => {}); return log; };

  /* ---------- 自动演示 / 自测 ---------- */
  G.idle = () => !G.lock && !G.world.anyBusy() && !G.world.dirty && !G.player.moving && !Object.values(G.chars).some(c => c.moving) && !sayRes && !G.camT;
  G.autoplay = async function (steps, o = {}) {
    G.demo = true; const log = [];
    for (const st of (steps || G.level.solution)) {
      await G.until(G.idle); await G.wait(o.gap || .5); await G.until(G.idle);
      let ok = true;
      if (st[0] === 'h') ok = G.clickHandle(st[1]);
      else if (st[0] === 'n') ok = G.clickNode(st[1]);
      else if (st[0] === 'wait') await G.wait(st[1] || 1);
      else if (st[0] === 'until') await G.until(st[1]);
      log.push(st.join(':') + (ok ? '' : ' ✗'));
      if (!ok) { console.warn('autoplay step failed', st); if (!o.cont) return log; }
    }
    await G.until(G.idle);
    return log;
  };

  // 标题背景：用终章的宝塔夜景做底
  G.titleBg = function () { G.world = null; G.level = null; G.li = -1; G.chars = {}; G.player = null; G.titleOn = true; $('chapterTag').textContent = ''; $('hud').classList.remove('on'); G.fade = 0; AUD.startMusic(LEVELS[LEVELS.length - 1].music); };
  window.addEventListener('load', () => {
    if (/lv=(\d+)/.test(location.search)) { const i = +RegExp.$1; G.play(i); return; }
    G.titleBg(); $('title').classList.add('on');
  });
})();
