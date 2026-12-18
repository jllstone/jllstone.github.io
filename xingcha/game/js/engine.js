/* 星槎 · 引擎核心
 * 等轴测（真等角）投影：视线方向 (1,1,1)，y 向上。
 * 方块 + 机关组（旋转 / 平移）+ 行走图（含错视连接）+ 角色 + 剧本。
 */
'use strict';
const TAU = Math.PI * 2, C30 = 0.8660254;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const easeOut = t => 1 - Math.pow(1 - t, 3);
const K = (x, y, z) => x + ',' + y + ',' + z;

/* ---------- 颜色 ---------- */
const _rgbCache = {};
function rgb(c) {
  if (typeof c !== 'string') return c;
  if (_rgbCache[c]) return _rgbCache[c];
  let h = c.replace('#', '');
  if (h.length === 3) h = h.split('').map(s => s + s).join('');
  const n = parseInt(h, 16);
  return (_rgbCache[c] = [(n >> 16) & 255, (n >> 8) & 255, n & 255]);
}
function mixc(a, b, t) {
  a = rgb(a); b = rgb(b);
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}
function css(c, al) {
  c = rgb(c);
  return al === undefined ? `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})` : `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${al})`;
}
function shade(c, f) { c = rgb(c); return [c[0] * f, c[1] * f, c[2] * f]; }

/* ---------- 投影 ---------- */
const Cam = { s: 60, cx: 0, cy: 0, ox: 0, oy: 0, shake: 0 };
function proj(x, y, z) {
  return [Cam.cx + ((x - z) * C30 - Cam.ox) * Cam.s, Cam.cy + ((x + z) * 0.5 - y - Cam.oy) * Cam.s];
}

/* ---------- 机关组变换 ---------- */
function rotP(p, axis, a, pv) {
  const c = Math.cos(a), s = Math.sin(a);
  let x = p[0] - pv[0], y = p[1] - pv[1], z = p[2] - pv[2];
  if (axis === 'y') { const nx = x * c - z * s, nz = x * s + z * c; x = nx; z = nz; }
  else if (axis === 'x') { const ny = y * c - z * s, nz = y * s + z * c; y = ny; z = nz; }
  else { const nx = x * c - y * s, ny = x * s + y * c; x = nx; y = ny; }
  return [x + pv[0], y + pv[1], z + pv[2]];
}
function rotV(v, axis, a) { return rotP(v, axis, a, [0, 0, 0]); }

class Group {
  constructor(o) {
    Object.assign(this, { type: 'rot', axis: 'y', pivot: [0, 0, 0], dir: [0, 1, 0], state: 0, min: 0, max: 3, wrap: true, dur: 0.75, anim: null, blocks: [], props: [] }, o);
    this.pos = this.state; // 连续值（动画中）
  }
  T(p) { // 本地(初始) → 世界
    if (this.type === 'rot') return rotP(p, this.axis, this.pos * Math.PI / 2, this.pivot);
    const d = this.dir, k = this.pos; return [p[0] + d[0] * k, p[1] + d[1] * k, p[2] + d[2] * k];
  }
  N(n) { return this.type === 'rot' ? rotV(n, this.axis, this.pos * Math.PI / 2) : n; }
  get busy() { return !!this.anim; }
}

/* ---------- 方块 ---------- */
const FACES = [ // 角点索引 & 本地法线
  { n: [0, 1, 0], v: [[0, 1, 0], [1, 1, 0], [1, 1, 1], [0, 1, 1]] },
  { n: [1, 0, 0], v: [[1, 1, 0], [1, 1, 1], [1, 0, 1], [1, 0, 0]] },
  { n: [0, 0, 1], v: [[0, 1, 1], [1, 1, 1], [1, 0, 1], [0, 0, 1]] },
  { n: [0, -1, 0], v: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] },
  { n: [-1, 0, 0], v: [[0, 1, 0], [0, 1, 1], [0, 0, 1], [0, 0, 0]] },
  { n: [0, 0, -1], v: [[0, 1, 0], [1, 1, 0], [1, 0, 0], [0, 0, 0]] },
];

class World {
  constructor(def) {
    this.def = def;
    this.blocks = []; this.groups = {}; this.props = []; this.chars = {}; this.waters = [];
    this.links = []; this.mats = def.mats || {};
    this.fog = def.fog || { c: '#e9e4d6', top: 1, range: 4 };
    this.t = 0; this.flags = {};
    this.dirty = true;
  }
  group(id, o) { const g = new Group(Object.assign({ id }, o)); this.groups[id] = g; return g; }
  add(x, y, z, o = {}) {
    const b = Object.assign({ id: this.blocks.length, hx: x, hy: y, hz: z, mat: 'stone', walk: true, ill: false, layer: 0, group: null, stair: null, hidden: false }, o);
    if (b.stair) b.hstair = b.stair.slice();
    this.blocks.push(b);
    if (b.group) this.groups[b.group].blocks.push(b);
    this.dirty = true;
    return b;
  }
  box(x0, x1, y0, y1, z0, z1, o = {}) {
    const out = [];
    for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++)
      for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++)
        for (let z = Math.min(z0, z1); z <= Math.max(z0, z1); z++) out.push(this.add(x, y, z, Object.assign({}, o)));
    return out;
  }
  stairs(x, y, z, dir, o = {}) { return this.add(x, y, z, Object.assign({ stair: dir, mat: o.mat || 'stair' }, o)); }
  prop(p) { p.depthBias = p.depthBias || 0; this.props.push(p); if (p.group) this.groups[p.group].props.push(p); return p; }
  water(o) { o.level = o.level || 0; this.waters.push(o); return o; }

  /* 当前（吸附后）坐标 */
  bpos(b) {
    if (!b.group) return [b.hx, b.hy, b.hz];
    const g = this.groups[b.group];
    const c = g.T([b.hx + .5, b.hy + .5, b.hz + .5]);
    return [Math.round(c[0] - .5), Math.round(c[1] - .5), Math.round(c[2] - .5)];
  }
  bstair(b) {
    if (!b.stair) return null;
    if (!b.group) return b.stair;
    const g = this.groups[b.group]; const v = g.N([b.hstair[0], 0, b.hstair[1]]);
    return [Math.round(v[0]), Math.round(v[2])];
  }
  rebuild() {
    this.occ = new Map();
    for (const b of this.blocks) { if (b.ghost) continue; const p = this.bpos(b); b.x = p[0]; b.y = p[1]; b.z = p[2]; b.sd = this.bstair(b); this.occ.set(K(b.x, b.y, b.z), b); }
    for (const p of this.props) if (p.solid) { for (const c of p.solid) this.occ.set(K(c[0], c[1], c[2]), { prop: p }); }
    this.buildGraph();
    this.dirty = false;
    if (this.onRebuild) this.onRebuild();
  }
  at(x, y, z) { return this.occ.get(K(x, y, z)); }
  occluded(x, y, z) { // 顶面中心沿视线是否被挡
    for (let t = 1; t < 9; t++) { if (this.at(x + t, y + t, z + t)) return true; }
    for (let t = 0; t < 9; t++) { if (this.at(x + t, y + 1 + t, z + t)) return true; }
    return false;
  }
  buildGraph() {
    const nodes = new Map();
    for (const b of this.blocks) {
      if (b.ghost || !b.walk || b.hidden) continue;
      if (b.sd) { nodes.set('s' + K(b.x, b.y, b.z), { key: 's' + K(b.x, b.y, b.z), b, stair: true, adj: [] }); continue; }
      const above = this.at(b.x, b.y + 1, b.z);
      if (above && !(above.walk === false && above.passable)) continue;
      nodes.set(K(b.x, b.y, b.z), { key: K(b.x, b.y, b.z), b, adj: [] });
    }
    const link = (a, c, kind) => { if (a && c && a !== c && !a.adj.some(e => e.n === c)) { a.adj.push({ n: c, kind }); c.adj.push({ n: a, kind }); } };
    const D4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (const n of nodes.values()) {
      const b = n.b;
      if (n.stair) {
        const [dx, dz] = b.sd;
        link(n, nodes.get(K(b.x - dx, b.y - 1, b.z - dz)) || nodes.get('s' + K(b.x - dx, b.y - 1, b.z - dz)), 'stair');
        link(n, nodes.get(K(b.x + dx, b.y, b.z + dz)) || nodes.get('s' + K(b.x + dx, b.y + 1, b.z + dz)), 'stair');
        continue;
      }
      for (const [dx, dz] of D4) link(n, nodes.get(K(b.x + dx, b.y, b.z + dz)), 'flat');
    }
    // 错视连接：投影网格相邻 + 高度不同 + 都标记 ill
    const lat = new Map();
    for (const n of nodes.values()) if (!n.stair && n.b.ill) {
      const h = n.b.y + 1, k = (n.b.x - h) + ':' + (n.b.z - h);
      n.vis = !this.occluded(n.b.x, n.b.y, n.b.z);
      if (!lat.has(k)) lat.set(k, []); lat.get(k).push(n);
    }
    for (const n of nodes.values()) if (!n.stair && n.b.ill && n.vis) {
      const h = n.b.y + 1, a = n.b.x - h, c = n.b.z - h;
      for (const [da, dc] of D4) {
        const l = lat.get((a + da) + ':' + (c + dc)); if (!l) continue;
        for (const m of l) if (m.vis && m.b.y !== n.b.y) link(n, m, 'ill');
      }
    }
    for (const L of this.links) { if (!L.when || L.when(this)) link(nodes.get(L.a), nodes.get(L.b), 'link'); }
    this.nodes = nodes;
  }
  nodeOfBlock(b) { return this.nodes.get(b.sd ? 's' + K(b.x, b.y, b.z) : K(b.x, b.y, b.z)); }
  /* 节点世界坐标（含动画） */
  nodeWorld(b) {
    const g = b.group ? this.groups[b.group] : null;
    const top = b.stair ? [b.hx + .5, b.hy + .5, b.hz + .5] : [b.hx + .5, b.hy + 1, b.hz + .5];
    return g ? g.T(top) : top;
  }
  path(from, to, opt = {}) {
    if (!from || !to) return null;
    const prev = new Map([[from, null]]); const q = [from];
    while (q.length) {
      const n = q.shift(); if (n === to) break;
      for (const e of n.adj) {
        const m = e.n; if (prev.has(m)) continue;
        if (opt.noStairs && (m.stair || e.kind === 'stair')) continue;
        if (opt.block && opt.block.has(m) && m !== to) continue;
        prev.set(m, n); q.push(m);
      }
    }
    if (!prev.has(to)) return null;
    const out = []; for (let n = to; n; n = prev.get(n)) out.unshift(n);
    return out;
  }
  anyBusy() { for (const id in this.groups) if (this.groups[id].anim) return true; return false; }
  setGroup(id, st, dur) {
    const g = this.groups[id]; if (!g || g.anim) return Promise.resolve();
    if (g.wrap) { /* 旋转可无限 */ } else st = clamp(st, g.min, g.max);
    if (st === g.state) return Promise.resolve();
    return new Promise(res => { g.anim = { from: g.pos, to: st, t: 0, dur: dur || g.dur * Math.max(1, Math.abs(st - g.state) * .7), res }; g.state = st; this.onGroupStart && this.onGroupStart(g); });
  }
  update(dt) {
    this.t += dt;
    for (const id in this.groups) {
      const g = this.groups[id];
      if (g.anim) {
        const a = g.anim; a.t += dt / a.dur;
        if (a.t >= 1) { g.pos = a.to; if (g.type === 'rot' && g.wrap) { g.pos = ((a.to % 4) + 4) % 4; g.state = g.pos; } g.anim = null; this.dirty = true; a.res(); this.onGroupEnd && this.onGroupEnd(g); }
        else g.pos = lerp(a.from, a.to, ease(a.t));
      }
    }
    for (const w of this.waters) { if (w.target !== undefined) { w.level = lerp(w.level, w.target, 1 - Math.pow(.02, dt)); } }
    if (this.dirty && !this.anyBusy()) this.rebuild();
  }
}

/* ---------- 绘制 ---------- */
let ctx = null;
function poly(pts, fill, stroke, lw) {
  ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw || 1; ctx.stroke(); }
}
function fogMix(c, y, W) {
  const f = W.fog; const k = clamp((f.top - y) / f.range, 0, 1) * (f.max === undefined ? .85 : f.max);
  return mixc(c, f.c, k);
}
const DEFAULT_MATS = {
  stone: { t: '#efe8d8', r: '#d8cdb6', l: '#b9ab91' },
  stair: { t: '#efe8d8', r: '#d8cdb6', l: '#b9ab91' },
};
function matOf(W, b) { return (typeof b.mat === 'object') ? b.mat : (W.mats[b.mat] || DEFAULT_MATS[b.mat] || DEFAULT_MATS.stone); }

function faceColor(m, n) {
  const wt = Math.max(0, n[1]) ** 2, wr = Math.max(0, n[0]) ** 2, wl = Math.max(0, n[2]) ** 2, s = wt + wr + wl || 1;
  const t = rgb(m.t), r = rgb(m.r), l = rgb(m.l);
  return [(t[0] * wt + r[0] * wr + l[0] * wl) / s, (t[1] * wt + r[1] * wr + l[1] * wl) / s, (t[2] * wt + r[2] * wr + l[2] * wl) / s];
}

function drawCube(W, b, T, N, m) {
  if (b.stair) return drawStair(W, b, T, N, m);
  const o = [b.hx, b.hy, b.hz];
  for (let fi = 0; fi < 6; fi++) {
    const F = FACES[fi];
    const n = N(F.n); if (n[0] + n[1] + n[2] < 0.02) continue;
    if (!b.group && !b.noCull) { const nb = W.at(b.hx + F.n[0], b.hy + F.n[1], b.hz + F.n[2]); if (nb && !nb.prop && !nb.group && !nb.stair && !nb.glass && !nb.hidden) continue; }
    const wp = F.v.map(v => T([o[0] + v[0], o[1] + v[1], o[2] + v[2]]));
    const sp = wp.map(p => proj(p[0], p[1], p[2]));
    let col = faceColor(m, n);
    if (b.tint) col = mixc(col, b.tint[0], b.tint[1]);
    const ys = wp.map(p => p[1]); const ymax = Math.max(...ys), ymin = Math.min(...ys);
    let fill;
    if (ymax - ymin > .3) {
      const top = sp[ys.indexOf(ymax)], bot = sp[ys.indexOf(ymin)];
      const g = ctx.createLinearGradient(0, Math.min(top[1], bot[1]) - 1, 0, Math.max(top[1], bot[1]) + 1);
      g.addColorStop(0, css(fogMix(col, ymax, W), b.alpha)); g.addColorStop(1, css(fogMix(col, ymin, W), b.alpha));
      fill = g;
    } else fill = css(fogMix(col, ymax, W), b.alpha);
    poly(sp, fill, b.alpha ? null : fill, 0.8);
    // 纹理线
    if (m.line && n[1] < 0.5 && m.line !== 'none') faceLines(W, m, wp, sp, n, ymax);
    if (m.top && n[1] > .5) topDeco(W, m, wp, sp);
    // 琉璃边光：顶面朝向观者的两条外露棱，描一道暖白高光
    if (n[1] > .5 && !b.alpha && m.rim !== false) {
      const ex = b.group || !W.at(b.hx + 1, b.hy, b.hz), ez = b.group || !W.at(b.hx, b.hy, b.hz + 1);
      if (ex || ez) { ctx.strokeStyle = css(m.rim || '#fffaf0', .55); ctx.lineWidth = Math.max(1, Cam.s * .028); ctx.lineCap = 'round'; ctx.beginPath();
        if (ex) { ctx.moveTo(sp[1][0], sp[1][1]); ctx.lineTo(sp[2][0], sp[2][1]); } else ctx.moveTo(sp[2][0], sp[2][1]);
        if (ez) ctx.lineTo(sp[3][0], sp[3][1]); ctx.stroke(); ctx.lineCap = 'butt'; }
    }
    if (m.edge && n[1] > .5) { ctx.strokeStyle = css(m.edge, .9); ctx.lineWidth = Math.max(1, Cam.s * .025); ctx.beginPath(); ctx.moveTo(sp[0][0], sp[0][1]); for (let i = 1; i < 4; i++) ctx.lineTo(sp[i][0], sp[i][1]); ctx.closePath(); ctx.stroke(); }
  }
}
function faceLines(W, m, wp, sp, n, ymax) {
  // 侧面横线（砖缝 / 船板）
  const c = css(fogMix(shade(faceColor(m, n), .86), ymax, W), .55);
  ctx.strokeStyle = c; ctx.lineWidth = Math.max(.6, Cam.s * .012);
  const k = m.line === 'brick' ? 4 : m.line === 'plank' ? 3 : m.line === 'wall' ? 1 : 2;
  // wp: [TL, TR, BR, BL] in our ordering for side faces (top two first)
  for (let i = 1; i < k; i++) {
    const t = i / k;
    const a = [lerp(sp[0][0], sp[3][0], t), lerp(sp[0][1], sp[3][1], t)], b2 = [lerp(sp[1][0], sp[2][0], t), lerp(sp[1][1], sp[2][1], t)];
    ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b2[0], b2[1]); ctx.stroke();
  }
  if (m.line === 'brick') {
    for (let i = 0; i < k; i++) {
      const t0 = i / k, t1 = (i + 1) / k, u = i % 2 ? .25 : .75;
      const p = (t) => [lerp(lerp(sp[0][0], sp[1][0], u), lerp(sp[3][0], sp[2][0], u), t), lerp(lerp(sp[0][1], sp[1][1], u), lerp(sp[3][1], sp[2][1], u), t)];
      const a = p(t0), b2 = p(t1); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b2[0], b2[1]); ctx.stroke();
    }
  }
}
function topDeco(W, m, wp, sp) {
  if (m.top === 'plank') {
    ctx.strokeStyle = css(shade(m.t, .82), .6); ctx.lineWidth = Math.max(.6, Cam.s * .012);
    for (let i = 1; i < 4; i++) { const t = i / 4; const a = [lerp(sp[0][0], sp[3][0], t), lerp(sp[0][1], sp[3][1], t)], c = [lerp(sp[1][0], sp[2][0], t), lerp(sp[1][1], sp[2][1], t)]; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(c[0], c[1]); ctx.stroke(); }
  } else if (m.top === 'tile') {
    const cx = (sp[0][0] + sp[2][0]) / 2, cy = (sp[0][1] + sp[2][1]) / 2;
    poly(sp.map(p => [lerp(cx, p[0], .7), lerp(cy, p[1], .7)]), null, css(shade(m.t, .85), .7), Math.max(.6, Cam.s * .015));
  } else if (m.top === 'mark') {
    const cx = (sp[0][0] + sp[2][0]) / 2, cy = (sp[0][1] + sp[2][1]) / 2;
    poly(sp.map(p => [lerp(cx, p[0], .55), lerp(cy, p[1], .55)]), css(m.mark || '#b8452f', .9));
    poly(sp.map(p => [lerp(cx, p[0], .3), lerp(cy, p[1], .3)]), css(m.t));
  }
}
function drawStair(W, b, T, N, m) {
  // 局部：台阶沿 hstair 方向升高；用 4 级踏步
  const [dx, dz] = b.hstair; const steps = 4; const o = [b.hx, b.hy, b.hz];
  // 构造：在本地 (u: 沿方向 0..1, v: 横向 0..1, h) 坐标中绘制
  const toLocal = (u, v, h) => {
    // u 沿 dir；v 垂直方向
    let x, z;
    if (dx === 1) { x = u; z = v; } else if (dx === -1) { x = 1 - u; z = v; } else if (dz === 1) { z = u; x = v; } else { z = 1 - u; x = v; }
    return T([o[0] + x, o[1] + h, o[2] + z]);
  };
  const quads = [];
  for (let i = 0; i < steps; i++) {
    const u0 = i / steps, u1 = (i + 1) / steps, h = (i + 1) / steps;
    quads.push({ p: [toLocal(u0, 0, h), toLocal(u1, 0, h), toLocal(u1, 1, h), toLocal(u0, 1, h)], ln: [0, 1, 0] }); // 踏面
    quads.push({ p: [toLocal(u0, 0, h - 1 / steps), toLocal(u0, 0, h), toLocal(u0, 1, h), toLocal(u0, 1, h - 1 / steps)], ln: dirN(dx, dz, -1) }); // 踢面
    // 侧面（两侧梯形，各一块）
    quads.push({ p: [toLocal(u0, 0, 0), toLocal(u1, 0, 0), toLocal(u1, 0, h), toLocal(u0, 0, h)], ln: sideN(dx, dz, 0) });
    quads.push({ p: [toLocal(u0, 1, 0), toLocal(u1, 1, 0), toLocal(u1, 1, h), toLocal(u0, 1, h)], ln: sideN(dx, dz, 1) });
  }
  quads.push({ p: [toLocal(1, 0, 0), toLocal(1, 1, 0), toLocal(1, 1, 1), toLocal(1, 0, 1)], ln: dirN(dx, dz, 1) });
  // 排序：按世界深度
  const items = quads.map(q => { const n = N(q.ln); return { q, n, d: q.p.reduce((s, p) => s + p[0] + p[1] + p[2], 0) / 4 }; }).filter(i => i.n[0] + i.n[1] + i.n[2] > 0.02);
  items.sort((a, b2) => a.d - b2.d);
  for (const it of items) {
    const sp = it.q.p.map(p => proj(p[0], p[1], p[2]));
    const y = Math.max(...it.q.p.map(p => p[1]));
    const c = css(fogMix(faceColor(m, it.n), y, W));
    poly(sp, c, c, .8);
  }
}
function dirN(dx, dz, s) { return [dx * s, 0, dz * s]; }
function sideN(dx, dz, side) { // side 0 → v=0 面法线
  if (dx !== 0) return [0, 0, side ? 1 : -1];
  return [side ? 1 : -1, 0, 0];
}

/* 道具绘制工具：所有几何经 T（组变换）再投影 */
const Draw = {
  box(T, N, x0, y0, z0, x1, y1, z1, m, W, al) {
    const o = [x0, y0, z0], s = [x1 - x0, y1 - y0, z1 - z0];
    const fs = [];
    for (const F of FACES) {
      const n = N(F.n); if (n[0] + n[1] + n[2] < 0.02) continue;
      const wp = F.v.map(v => T([o[0] + v[0] * s[0], o[1] + v[1] * s[1], o[2] + v[2] * s[2]]));
      fs.push({ wp, n });
    }
    for (const f of fs) {
      const sp = f.wp.map(p => proj(p[0], p[1], p[2]));
      const y = Math.max(...f.wp.map(p => p[1]));
      const c = css(W ? fogMix(faceColor(m, f.n), y, W) : faceColor(m, f.n), al);
      poly(sp, c, al ? null : c, .7);
    }
  },
  quad(T, pts, fill, stroke, lw) { const sp = pts.map(p => { const q = T(p); return proj(q[0], q[1], q[2]); }); poly(sp, fill, stroke, lw); return sp; },
  pt(T, p) { const q = T(p); return proj(q[0], q[1], q[2]); },
};

/* ---------- 角色 ---------- */
class Char {
  constructor(W, id, o) {
    Object.assign(this, { id, kind: 'awang', speed: 2.4, path: [], node: null, face: 1, bob: 0, visible: true, alpha: 1, blocker: true, scale: 1 }, o);
    this.W = W; this.prog = 0; this.from = null; this.onArrive = null;
  }
  get moving() { return !!this.from || this.path.length > 0; }
  place(key) { this.node = this.W.nodes.get(key); if (!this.node) console.warn('bad node', this.id, key); this.from = null; this.path = []; }
  worldPos() {
    const W = this.W;
    if (!this.node) return this.fixed || [0, 0, 0];
    const b = this.node.b; const p1 = W.nodeWorld(b);
    if (this.from) { const p0 = W.nodeWorld(this.from.b); const t = this.prog; return [lerp(p0[0], p1[0], t), lerp(p0[1], p1[1], t), lerp(p0[2], p1[2], t)]; }
    return p1;
  }
  depth() {
    const W = this.W; const b = this.node ? this.node.b : null;
    if (!b) return 0;
    const c = (bb) => { const p = W.nodeWorld(bb); return p[0] + p[1] + p[2] + (bb.stair ? 0.9 : 0.25); };
    let d = c(b); if (this.from) d = Math.max(d, c(this.from.b)); return d + (this.depthBias || 0);
  }
  go(path) { this.path = path.slice(1); }
  update(dt) {
    const W = this.W;
    if (!this.from && this.path.length) {
      const nx = this.path[0];
      const stillAdj = this.node && this.node.adj.some(e => e.n === nx);
      if (!stillAdj || (nx.b.group && W.groups[nx.b.group].busy) || W.dirty) { if (!W.dirty) this.path = []; return; }
      if (this.isBlocked && this.isBlocked(nx)) { this.path = []; return; }
      this.from = this.node; this.node = nx; this.path.shift(); this.prog = 0;
      const a = W.nodeWorld(this.from.b), c = W.nodeWorld(nx.b);
      const sx = (c[0] - c[2]) - (a[0] - a[2]); if (Math.abs(sx) > .01) this.face = sx > 0 ? 1 : -1;
      this.stepLen = Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]) > 1.6 ? 1.3 : 1;
      this.onStep && this.onStep(this.from, nx);
    }
    if (this.from) {
      this.prog += dt * this.speed / this.stepLen; this.bob += dt * this.speed * Math.PI;
      if (this.prog >= 1) { this.prog = 1; this.from = null; if (!this.path.length) { this.bob = 0; const f = this.onArrive; this.onArrive = null; f && f(this.node); } this.arrived && this.arrived(this.node); }
    }
  }
}

/* ---------- 声明 ---------- */
window.ENG = { TAU, C30, lerp, clamp, ease, easeOut, K, rgb, mixc, css, shade, Cam, proj, rotP, rotV, Group, World, FACES, poly, fogMix, matOf, faceColor, drawCube, Draw, Char, setCtx: c => ctx = c, getCtx: () => ctx };
