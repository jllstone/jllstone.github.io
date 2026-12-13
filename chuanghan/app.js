'use strict';
const UI = (() => {
  const $ = (id) => document.getElementById(id),
    canvas = $('lake'),
    ctx = canvas.getContext('2d'),
    dialog = $('paper');
  const paths = {
    left: 'M15 5l-7 7 7 7',
    right: 'M9 5l7 7-7 7',
    back: 'M15 4l-8 8 8 8',
    undo: 'M8 4l-5 5 5 5M3 9h11a6 6 0 110 12h-3',
    reset: 'M4 10a8 8 0 118 10c-4 0-7-2-8-5M4 4v6h6',
    hint: 'M9 18c0-4-4-4-4-9a7 7 0 0114 0c0 5-4 5-4 9zM10 21h4M12 17v-6l2-2M12 11l-2-2',
    sound: 'M3 9h4l5-5v16l-5-5H3zM15 9q3 3 0 6M18 6q6 6 0 12',
    mute: 'M3 9h4l5-5v16l-5-5H3zM16 9l5 6m0-6l-5 6',
    info: 'M8 8a4 4 0 118 0c0 3-4 3-4 6v1m0 4v1',
    bird: 'M2 17l6-3L4 4q7 3 9 8L19 2l-1 10 5-1-7 5-5 1-9 0Z',
    win: 'M5 2h14v20H5zM5 6h14M5 18h14M9 2v4m6-4v4M9 18v4m6-4v4',
    boat: 'M2 13q9 2 20-1l-4 6H6zM11 12V3l6 6h-6M3 21q3-2 6 0t6 0 6 0',
  };
  const icon = (k) =>
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' +
    paths[k] +
    '"/></svg>';
  document.querySelectorAll('[data-icon]').forEach((el) => {
    el.innerHTML = icon(el.dataset.icon);
    el.title = el.title || el.getAttribute('aria-label');
  });
  const cn = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二'];
  let save = { music: true, fx: true, last: 0, best: {}, help: true };
  const storeKey = 'wo-you.chuanghan.1';
  try {
    const raw = JSON.parse(localStorage.getItem(storeKey));
    if (raw?.best && Rules.levels[raw.last]) save = { ...save, ...raw };
  } catch {}
  function store() {
    try {
      localStorage.setItem(storeKey, JSON.stringify(save));
    } catch {}
  }
  let w,
    h,
    V,
    mode = 'cover',
    T = 0,
    L,
    S,
    history = [],
    count = 0,
    par = 0,
    flightAt = null,
    doorAt = null,
    dialogKind = '',
    mover = null,
    selected = -1,
    solution = null,
    hover = null,
    drag = null,
    t = 0,
    timeout,
    helpText = '',
    started = 0,
    face = 1;
  const clamp = (a, l, h) => Math.max(l, Math.min(h, a)),
    ease = (u) => u * u * (3 - 2 * u);
  Sound.set(save.music, save.fx);
  function fx(name, num = 0) {
    Sound.play(name, num);
  }
  function soundIcon() {
    $('sound').innerHTML = icon(save.music || save.fx ? 'sound' : 'mute');
  }
  soundIcon();
  window.addEventListener('pointerdown', () => Sound.unlock(), { capture: true });
  function resize() {
    w = innerWidth;
    h = innerHeight;
    let d = Math.min(devicePixelRatio || 1, 2, 2550 / Math.max(w, h));
    canvas.width = w * d;
    canvas.height = h * d;
    ctx.setTransform(d, 0, 0, d, 0, 0);
    drag = null;
    arrange();
  }
  const title = Rules.levels[3];
  let sun, coverV;
  function arrange() {
    let wide = w / h >= 1.2;
    if (mode === 'cover') {
      const r = Math.min(w * 0.196, h * 0.152),
        a = wide ? w * 0.76 : w * 0.662,
        b = h * (wide ? 0.329 : 0.218);
      sun = [a, b, r, true];
      Object.assign(document.querySelector('.signature').style, {
        left: a + 'px',
        top: b + 'px',
        fontSize: r * 0.768 + 'px',
      });
      coverV = World.layout(
        title,
        w * (wide ? 0.343 : 0.485),
        h * (wide ? 0.533 : 0.553),
        Math.min((w * (wide ? 0.57 : 0.88)) / 9, (h * (wide ? 0.73 : 0.43)) / 7.8),
      );
    } else if (mode === 'play') {
      let top = w <= 580 ? 112 : 80,
        bottom = w <= 580 ? 172 : 154;
      if (h <= 560 && w > h) {
        top = 26;
        bottom = 62;
      }
      const u = Math.min(
        (w * 0.935) / (L.W + L.H + 0.35),
        (h - top - bottom) / ((L.W + L.H) * 0.5 + 3.65),
      );
      V = World.layout(L, w * 0.5, (h + top - bottom) * 0.5 + 0.19 * u, Math.max(u, 11));
      sun = [
        w * (h <= 560 ? 0.79 : [0.802, 0.17, 0.764, 0.27][T]),
        h * (w <= 580 ? 0.28 : 0.21),
        Math.min(w, h) * [0.072, 0.079, 0.09, 0.135][T],
      ];
    } else sun = [w * 0.76, h * 0.22, h * 0.12];
  }
  function clearAction() {
    drag = mover = solution = hover = flightAt = doorAt = null;
    face = 1;
    selected = -1;
    helpText = '';
    $('errors').hidden = true;
  }
  function setMode(m) {
    if (dialog.open) dialog.close();
    dialogKind = '';
    mode = m;
    clearAction();
    for (let id of ['cover', 'atlas', 'play']) $(id).hidden = id !== m;
    for (let id of ['info', 'undo', 'reset', 'hint']) $(id).hidden = m !== 'play';
    $('back').hidden = m === 'cover';
    $('backTitle').hidden = m !== 'cover';
    $('sound').hidden = false;
    canvas.style.cursor = 'default';
    if (m !== 'play') T = m === 'cover' ? 0 : 3;
    if (m === 'cover') $('start').textContent = Object.keys(save.best).length ? '续游' : '入画';
    if (m === 'atlas') drawScrolls();
    Sound.theme(T);
    arrange();
    started = performance.now();
  }
  function begin(i) {
    L = Rules.levels[i];
    S = L.init();
    history = [];
    count = 0;
    par = Rules.par(L);
    T = Math.floor(i / 3);
    save.last = i;
    store();
    setMode('play');
    refresh();
  }
  function advice() {
    if (solution) return solution.text;
    if (helpText) return helpText;
    if (!save.help) return '';
    if (L.i === 0) {
      if (L.paths(S).has(L.pos('G')))
        return S.bird ? '冰路已通，轻点红门回家。' : '冰路已通。可先点白鹭，再点红门回家。';
      return '横拖木窗，罩住两格浅水。点白鹭收集，点红门回家。';
    }
    if (selected >= 0)
      return L.icy(S.b[selected], S.k)
        ? '这只船冻住了，先把窗移开。'
        : '拖动小舟或点金色泊位。点下方船名可切回移窗。';
    return L.tip;
  }
  function refresh() {
    $('lv').textContent = '第' + cn[L.i] + '景　' + L.name;
    $('count').innerHTML = icon('bird') + (S.bird ? '已拾' : '未拾') + '　·　机关 ' + count + ' 次';
    $('undo').disabled = !history.length;
    $('picker').innerHTML =
      selected < 0 ? icon('win') + '移窗' : icon('boat') + '行舟' + (S.b.length > 1 ? cn[selected] : '');
    $('picker').disabled = !S.b.length;
    $('picker').style.opacity = 1;
    $('clue').textContent = advice();
    // 刻度直接跳转，拖动与点按共享合法性和计分判定。
    const rail = $('rail'),
      win = selected === -1;
    const points = win
      ? Array.from({ length: L.max - L.min + 1 }, (_, j) => j + L.min)
      : [...L.tracks[selected]].sort((a, b) => L.diag(a) - L.diag(b));
    rail.replaceChildren();
    points.forEach((p, i) => {
      const current = p === (win ? S.k : S.b[selected]),
        ok = win ? L.shift(S, p) : L.sail(S, selected, p);
      const b = document.createElement('button');
      b.dataset.tick = p;
      b.setAttribute('aria-label', (win ? '窗' : '船') + '第' + (i + 1) + '档');
      b.title = b.getAttribute('aria-label');
      b.disabled = !ok;
      b.className = current
        ? 'here'
        : solution && (win ? solution.aimK === p : solution.target === p && !solution.path.length)
          ? 'suggest'
          : '';
      rail.append(b);
    });
    for (let [i, dir] of [
      ['left', -1],
      ['right', 1],
    ]) {
      const b = document.querySelector('[data-action=' + i + ']');
      b.disabled =
        selected < 0
          ? S.k + dir < L.min || S.k + dir > L.max
          : !L.tracks[selected].includes(
              L.tracks[selected][
                L.tracks[selected].indexOf(S.b[selected]) +
                  dir * (L.tiles[S.b[selected]] === '=' ? 1 : -1)
              ],
            );
    }
  }
  function notify(msg) {
    clearTimeout(timeout);
    $('errors').textContent = msg;
    $('errors').hidden = false;
    timeout = setTimeout(() => ($('errors').hidden = true), 2250);
  }
  function stamp() {
    history.push({ S, count });
    if (history.length > 200) history.shift();
    solution = hover = null;
    helpText = '';
    $('errors').hidden = true;
  }
  function move(type, dur, data = {}) {
    mover = { type, start: performance.now(), dur, ...data };
  }
  function walk(p) {
    const route = L.paths(S).get(p);
    if (!route) {
      fx('error');
      notify(
        L.tiles[p] === 'O'
          ? '积雪挡路，先挪开木窗。'
          : L.tiles[p] === 'D'
            ? '找到朱色花印，踩下它让桥升起。'
            : '路还没连上。试试移窗或乘船。',
      );
      return;
    }
    if (!route.length) return;
    stamp();
    selected = -1;
    move('walk', route.length * 207, { route: [S.p, ...route], index: 0 });
    refresh();
  }
  function windowTo(k, from = S.k) {
    let next = L.shift(S, k);
    if (!next) {
      if (k !== S.k) {
        notify(L.tiles[S.p] === 'O' ? '先离开雪石，再推窗。' : '脚下的冰会化，先走到岸边。');
        fx('error');
      }
      if (from !== S.k) move('win', 165, { from });
      return;
    }
    stamp();
    selected = -1;
    S = next;
    count++;
    move('win', Math.min(320, 110 + 65 * Math.abs(from - k)), { from });
    fx('snap');
    refresh();
  }
  function sail(j, p, from = V.loc(S.b[j])) {
    let next = L.sail(S, j, p);
    if (!next) {
      if (p !== S.b[j]) {
        notify('窗里的船会冻住，先挪开木窗。');
        fx('error');
      }
      move('boat', 140, { from, j });
      return;
    }
    stamp();
    selected = j;
    S = next;
    count++;
    move('boat', Math.min(470, 120 + 82 * Math.abs(V.loc(p)[0] - from[0])), { from, j });
    fx('boat');
    refresh();
  }
  function rotate() {
    let next = L.turn(S);
    if (!next) {
      notify('花轮被冻住了。移开木窗，再点红花。');
      fx('error');
      return;
    }
    stamp();
    let old = S;
    S = next;
    count++;
    move('turn', 460, { old });
    selected = -1;
    fx('window');
    refresh();
  }
  function nudge(d) {
    if (selected === -1) return windowTo(S.k + d);
    const tr = L.tracks[selected],
      p = tr[tr.indexOf(S.b[selected]) + d * (L.tiles[S.b[selected]] === '=' ? 1 : -1)];
    if (p != null) sail(selected, p);
  }
  function hint() {
    const need = !S.bird && !save.best[L.i]?.bird;
    let route = L.solve(S, need) || L.solve(S, false),
      a = route?.[0];
    if (!a) return notify('先悔一步，或者重走本景。');
    let text = '',
      pulse = null,
      aimK,
      target,
      path = [];
    if (a.type === 'walk') {
      selected = -1;
      for (let b of route) {
        if (b.type !== 'walk') break;
        path.push(b.p);
        if ((!S.bird && b.p === L.pos('E')) || (!S.on && b.p === L.pos('P'))) break;
      }
      target = path.at(-1);
      text = '走到金圈标记处' + (target === L.pos('G') ? '，推门归家。' : '。');
      if (L.tiles[target] === 'R') text = '走上桥心。';
      pulse = V.loc(target);
    } else if (a.type === 'win') {
      let d = a.k - S.k;
      text = '将木窗向' + (d > 0 ? '右' : '左') + '拖 ' + Math.abs(d) + ' 格，到金色虚线处。';
      aimK = a.k;
      selected = -1;
    } else if (a.type === 'boat') {
      target = a.p;
      selected = a.j;
      text = '把亮起的小舟拖到金圈处。';
      pulse = V.loc(a.p);
    } else {
      pulse = V.loc(L.pivot);
      text = '轻点桥心的花轮，转动长桥。';
    }
    solution = { text: (need ? '寻鹭 · ' : '归家 · ') + text, pulse, aimK, target, path };
    fx('tap');
    refresh();
  }
  function complete() {
    const old = save.best[L.i],
      best = Math.min(old?.count ?? Infinity, count);
    save.best[L.i] = { count: best, bird: S.bird || !!old?.bird, perfect: best === par };
    save.last = L.i === 11 ? (Rules.levels.find((l) => !save.best[l.i])?.i ?? 0) : L.i + 1;
    store();
    fx('win');
    doorAt = performance.now();
    $('clue').textContent = '第' + cn[L.i] + '道门，开了。';
  }
  function update(now) {
    if (doorAt && now - doorAt > 1050 && !dialog.open) {
      result();
      return;
    }
    if (!mover) return;
    const m = mover,
      v = clamp((now - m.start) / m.dur, 0, 1);
    m.v = ease(v);
    if (m.type === 'walk') {
      const u = v * (m.route.length - 1);
      while (Math.floor(u) > m.index) {
        const last = S;
        S = L.visit(S, m.route[++m.index]);
        if (S.bird && !last.bird) {
          flightAt = now;
          fx('collect');
        } else if (!last.on && S.on) {
          fx('snap');
          notify('花印已亮，木桥升起。');
        } else fx('~=|'.includes(L.tiles[S.p]) && !S.b.includes(S.p) ? 'ice' : 'step', m.index);
        if (S.b.includes(S.p)) selected = S.b.indexOf(S.p);
        else selected = -1;
        refresh();
      }
      m.v = u - m.index;
    }
    if (v === 1) {
      mover = null;
      if (m.type === 'walk' && S.p === L.pos('G')) complete();
      if (m.type === 'win') fx('ice', 1);
    }
  }
  const lerp = (a, b, u) => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u];
  function display(now) {
    let o = { door: !!doorAt, select: selected, face };
    if (solution) {
      Object.assign(o, solution);
      if (o.pulse) o.pulse = [...o.pulse, '#fff184'];
    }
    if (hover && !solution && !drag) {
      o.target = hover.p;
      o.path = hover.path;
    }
    if (selected >= 0) o.markers = L.tracks[selected].filter((p) => L.sail(S, selected, p));
    if (flightAt && now - flightAt < 2050) o.fly = (now - flightAt) / 2050;
    const m = mover;
    if (m?.type === 'walk') {
      let a = V.loc(S.p),
        b = V.loc(m.route[m.index + 1]);
      o.p = lerp(a, b, m.v);
      o.walk = 1;
      face = o.face = b[0] > a[0] ? 1 : -1;
    }
    if (m?.type === 'turn') {
      const a = (m.v * Math.PI) / 2;
      o.angle = (m.old.r * Math.PI) / 2 + a;
      if (S.p !== m.old.p) {
        const [x, y] = V.loc(L.pivot),
          [u, v] = V.loc(m.old.p);
        o.p = [
          x + (u - x) * Math.cos(a) - 2 * (v - y) * Math.sin(a),
          y + (v - y) * Math.cos(a) + 0.5 * (u - x) * Math.sin(a),
        ];
      }
    }
    if (m?.type === 'win') o.k = m.from + (S.k - m.from) * m.v;
    if (drag?.active && drag.type === 'win') {
      o.k = drag.k;
      o.active = true;
    }
    if (drag?.active && drag.warn)
      o.pulse = [...V.loc(drag.type === 'win' ? S.p : S.b[drag.j]), '#ffb888'];
    if (doorAt) o.enter = clamp((now - doorAt) / 350, 0, 1);
    if (m?.type === 'boat' || (drag?.active && drag.type === 'boat')) {
      let j = m ? m.j : drag.j;
      o.boats = [];
      o.boats[j] = m ? lerp(m.from, V.loc(S.b[j]), m.v) : drag.xy;
      if (S.p === S.b[j]) o.p = o.boats[j];
      o.select = j;
    }
    World.board(ctx, L, S, V, t, o);
  }
  function render(now) {
    t = now / 1000;
    if (mode === 'play' && !dialog.open) update(now);
    World.lake(ctx, w, h, T, t, sun, mode === 'atlas');
    if (mode === 'cover') {
      const s = title.init();
      s.k = -2;
      s.b[0] = 12;
      s.p = title.pos('S');
      World.board(ctx, title, s, coverV, t, { theme: 0 });
    } else if (mode === 'play') display(now);
    let fade = 1 - (now - started) / 400;
    if (fade > 0) {
      ctx.fillStyle = 'rgba(9,30,41,' + 0.42 * fade + ')';
      ctx.fillRect(0, 0, w, h);
    }
    requestAnimationFrame(render);
  }
  function blocked() {
    return mode !== 'play' || !!mover || !!doorAt || dialog.open;
  }
  function hit(X, Y) {
    const [x, y] = V.toWorld(X, Y),
      f = V.frame(S.k),
      dy = y - 0.5 * (x - f.x);
    let frame = Math.abs(x - f.x) <= 1.15 && dy > f.top - 0.19 && dy < f.bottom + 0.19;
    const near = (p, hw = 0.55, hh = 0.5, z = 0) => {
      let [a, b] = V.loc(p);
      return Math.abs(x - a) < hw && Math.abs(y - b + z) < hh;
    };
    const rail = frame && (dy < f.top + 0.43 || dy > f.bottom - 0.58 || Math.abs(x - f.x) > 0.87);
    let u = Math.round(y + 0.07 + x * 0.5),
      v = Math.round(y + 0.07 - x * 0.5),
      p = L.id(u, v);
    const boat = S.b.findIndex((b) => b === p || near(b, 0.51, 0.32, 0.13));
    if (boat >= 0) p = S.b[boat];
    else if (
      near(L.pos('G'), 0.74, 0.81, 0.65) &&
      (!L.open(S, p) || p === L.pos('G') || y < V.loc(L.pos('G'))[1] - 0.25)
    )
      p = L.pos('G');
    else if (!S.bird && near(L.pos('E'), 0.35, 0.55, 0.51) && (!L.open(S, p) || p === L.pos('E')))
      p = L.pos('E');
    const type = boat >= 0 && !rail ? 'boat' : frame ? 'win' : 'tile';
    return { x, y, p, frame, rail, type, j: boat };
  }
  canvas.onpointerdown = (e) => {
    if (blocked() || drag || e.button !== 0) return;
    canvas.setPointerCapture(e.pointerId);
    let a = hit(e.clientX, e.clientY);
    drag = { ...a, id: e.pointerId, X: e.clientX, Y: e.clientY, k: S.k, active: false };
    if (a.type === 'boat') drag.xy = V.loc(S.b[a.j]);
    hover = null;
  };
  canvas.onpointermove = (e) => {
    if (blocked()) return;
    let a = hit(e.clientX, e.clientY);
    if (!drag) {
      let path = L.paths(S).get(a.p);
      hover = path?.length ? { p: a.p, path } : null;
      canvas.style.cursor = a.type !== 'tile' ? 'grab' : hover ? 'pointer' : 'default';
      return;
    }
    if (drag.id !== e.pointerId || drag.type === 'tile') return;
    const dx = e.clientX - drag.X,
      dy = e.clientY - drag.Y;
    if (!drag.active && Math.hypot(dx, dy) < Math.max(4, V.u * 0.095)) return;
    if (!drag.active) {
      fx(drag.type === 'boat' ? 'boat' : 'window');
      drag.active = true;
      canvas.style.cursor = 'grabbing';
    }
    if (drag.type === 'win') {
      let q = clamp(S.k + dx / V.u, L.min, L.max);
      let k = Math.round(q);
      drag.warn = false;
      if (k !== S.k && !L.shift(S, k)) {
        drag.warn = true;
        while (k !== S.k && !L.shift(S, k)) k += Math.sign(S.k - k);
        q = k + 0.16 * Math.sign(q - k);
      }
      if (Math.round(q) !== Math.round(drag.k)) fx('ice', Math.round(q) - L.min);
      drag.k = q;
    } else {
      let j = drag.j,
        tr = L.tracks[j],
        dir = L.tiles[tr[0]] === '=' ? 1 : -1;
      let delta = (dx * dir + dy * 0.5) / (V.u * 1.25),
        q = clamp(tr.indexOf(S.b[j]) + delta, 0, tr.length - 1);
      let nearest = Math.round(q),
        init = tr.indexOf(S.b[j]);
      drag.warn = false;
      if (nearest !== init && !L.sail(S, j, tr[nearest])) {
        drag.warn = true;
        while (nearest !== init && !L.sail(S, j, tr[nearest])) nearest += Math.sign(init - nearest);
        q = nearest + 0.12 * Math.sign(q - nearest);
      }
      let low = Math.floor(q);
      drag.xy = lerp(V.loc(tr[low]), V.loc(tr[Math.ceil(q)]), q - low);
      drag.to = tr[Math.round(q)];
    }
  };
  canvas.onpointerup = (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    let a = drag;
    drag = null;
    canvas.style.cursor = 'default';
    if (blocked()) return;
    if (a.active) {
      if (a.warn)
        notify(
          a.type === 'boat' ? '船会停在冰边，挪开木窗再行舟。' : '要留住脚下的路，先到岸上换个位置。',
        );
      if (a.type === 'win') return windowTo(Math.round(a.k), a.k);
      if (a.type === 'boat') return sail(a.j, a.to, a.xy);
    }
    let { p, j } = a;
    if (j >= 0) {
      if (S.p !== p && L.paths(S).has(p)) return walk(p);
      selected = j;
      solution = null;
      refresh();
      fx('tap');
      return;
    }
    if (a.rail && (!L.open(S, p) || p < 0)) {
      selected = -1;
      solution = null;
      refresh();
      notify('横向拖窗，也可以用下方左右键微调。');
      return;
    }
    if (solution?.target === p && solution.path.length) return walk(p);
    if (selected >= 0 && L.sail(S, selected, p)) return sail(selected, p);
    if (p >= 0 && p === L.pivot) {
      if (S.p !== p && solution?.target === p) return walk(p);
      return rotate();
    }
    if (p >= 0 && L.tiles[p] !== '#') return walk(p);
    if (a.frame) {
      selected = -1;
      refresh();
      notify('按住窗，左右移动。');
    }
  };
  canvas.onpointercancel = () => {
    drag = null;
  };
  canvas.onpointerleave = () => {
    hover = null;
  };
  function show(kind, html) {
    dialogKind = kind;
    $('content').innerHTML = html;
    if (!dialog.open) dialog.showModal();
  }
  function btn(a, label, b = false) {
    return '<button data-action="' + a + '" class="' + (b ? 'primary' : '') + '">' + label + '</button>';
  }
  function sound() {
    let options = [
      ['music', '山水配乐'],
      ['fx', '操作音效'],
      ['help', '画面下方的提示'],
    ];
    show(
      'prefs',
      '<h2>听山</h2>' +
        options
          .map(
            ([k, name]) =>
              '<button class="dial" data-action="' +
              k +
              '" aria-pressed="' +
              save[k] +
              '"><span>' +
              name +
              '</span><em>' +
              (save[k] ? '开' : '关') +
              '</em></button>',
          )
          .join('') +
        '<div class="btns">' +
        btn('close', '返回', true) +
        '</div>',
    );
  }
  function help() {
    show(
      'help',
      '<h2>画中行</h2><div class="help"><p><b>归家</b>点石地行走，点红门过关。路上可去白鹭脚下，送它飞上青天。</p><p><b>推窗</b>左右拖窗，窗内的水会结冰，白石会积雪。也能点按下方刻度，一次到位。可以站在冰上调窗，脚下不能化开。</p><p><b>行舟</b>点船登舟，沿虚线拖船。船进窗会冻住。想微调时，点下方的「移窗」切换到船，再用左右键。</p><p><b>机巧</b>桥心花轮解冻后，轻点可以连人转桥。踩下岸边花印能升起木桥。</p></div><small>移动一次窗、船或转桥各计一次，步行免费。<br>键盘 ← → 微调，Z 悔步，H 提示，R 重走。</small><div class="btns">' +
        btn('close', '知道了', true) +
        '</div>',
    );
  }
  function result() {
    let n = Object.keys(save.best).length,
      all = n === 12,
      stars = Object.values(save.best).filter((a) => a.bird).length;
    show(
      'result',
      '<div class="kicker">第' +
        cn[L.i] +
        '景　·　' +
        L.name +
        '</div><h2>' +
        (count === par ? '完美过关' : '推门归家') +
        '</h2><div class="results"><div><b>' +
        (S.bird ? '已拾' : '未拾') +
        '</b>白鹭</div><div><b>' +
        count +
        ' 次</b>机关操作</div><div><b>' +
        par +
        ' 次</b>最少操作</div></div><small>完美只看机关次数，白鹭可另一次回来拾取。</small><p>' +
        (all ? '十二扇窗都亮了，已有 ' + stars + ' 只白鹭飞上青天。' : Rules.poems[T] + '。') +
        '</p><div class="btns">' +
        btn('reset', '重游') +
        btn('map', '十二景') +
        btn(all ? 'end' : 'next', all ? '落款' : '下一景', true) +
        '</div>',
    );
  }
  function finale() {
    let a = Object.values(save.best);
    show(
      'end',
      '<div class="kicker">卧游　·　窗含</div><h2>绝句</h2><p>两个黄鹂鸣翠柳，一行白鹭上青天。<br>窗含西岭千秋雪，门泊东吴万里船。</p><p>唐　杜甫</p><small>十二景已遍游　白鹭 ' +
        a.filter((v) => v.bird).length +
        ' / 12　完美 ' +
        a.filter((v) => v.perfect).length +
        ' / 12</small><div class="btns">' +
        btn('home', '返回卷首') +
        btn('map', '回看十二景', true) +
        '</div>',
    );
  }
  function drawScrolls() {
    const box = $('scrolls');
    box.replaceChildren();
    for (let j = 0; j < 4; j++) {
      const el = document.createElement('div');
      el.className = 'scroll';
      el.style.setProperty('--color', World.palettes[j][1]);
      el.innerHTML =
        '<div class="poem">' +
        Rules.poems[j] +
        ' <b>' +
        '鸣上含泊'[j] +
        '</b></div><canvas width="400" height="900"></canvas>';
      for (let k = 0; k < 3; k++) {
        let i = 3 * j + k,
          best = save.best[i];
        el.innerHTML +=
          '<button class="' +
          (i === save.last ? 'now' : '') +
          '" data-level="' +
          i +
          '">' +
          (best ? '' : '<i></i>') +
          '<b>' +
          (best?.bird ? icon('bird') : '') +
          (best?.perfect ? '印' : '') +
          '</b><span>' +
          cn[i] +
          ' ' +
          Rules.levels[i].name +
          '</span></button>';
      }
      box.append(el);
      const a = el.querySelector('canvas').getContext('2d');
      World.use(a);
      World.paintLake(
        400,
        900,
        j,
        [
          [118, 123, 61],
          [280, 120, 49],
          [190, 300, 135],
          [240, 164, 116],
        ][j],
        553,
      );
      if (j === 0) {
        World.willow(82, 876, 334, 0.3);
      }
      if (j === 1) for (let z = 0; z < 7; z++) World.flight(325 - z * 39, 224 + z * 76, 28, z * 0.48);
      if (j === 2) {
        a.fillStyle = '#c4ddf062';
        a.fillRect(121, 68, 164, 775);
        for (let x of [116, 283]) {
          a.fillStyle = '#2a2225';
          a.fillRect(x, 53, 12, 809);
        }
        for (let y of [55, 136, 787, 851]) a.fillRect(116, y, 180, 12);
        for (let i = 0; i < 6; i++) a.fillRect(124 + 28 * i, 56, 5, 83);
        a.fillStyle = '#fffde2';
        for (let i = 0; i < 120; i++) {
          a.beginPath();
          a.arc(138 + ((i * 79.2) % 138), 151 + ((i * 179.4) % 623), 1 + (i % 3), 0, 7);
          a.fill();
        }
      }
      if (j === 3) {
        a.save();
        a.translate(200, 640);
        a.scale(1.1, 1.1);
        a.fillStyle = '#0a1525';
        a.beginPath();
        a.moveTo(-147, -18);
        a.quadraticCurveTo(0, 9, 147, -34);
        a.lineTo(105, 12);
        a.lineTo(-90, 19);
        a.fill();
        a.fillRect(8, -252, 5, 250);
        a.fillStyle = '#ffe2a7';
        a.beginPath();
        a.moveTo(0, -239);
        a.lineTo(-97, -49);
        a.lineTo(2, -48);
        a.fill();
        a.restore();
      }
    }
    const a = Object.values(save.best);
    $('progressText').textContent =
      '归家 ' +
      a.length +
      ' / 12　　白鹭 ' +
      a.filter((v) => v.bird).length +
      ' / 12　　完美 ' +
      a.filter((v) => v.perfect).length +
      ' / 12';
  }
  function action(a) {
    if (drag) return;
    if (dialog.open && a === 'close') {
      dialog.close();
      fx('tap');
      return;
    }
    if (doorAt && !dialog.open) return;
    switch (a) {
      case 'start':
        fx('start');
        begin(save.last);
        break;
      case 'back':
        if (mode === 'play') setMode('atlas');
        else setMode('cover');
        fx('page');
        break;
      case 'map':
        setMode('atlas');
        fx('page');
        break;
      case 'home':
        setMode('cover');
        fx('page');
        break;
      case 'next':
        begin(L.i === 11 ? save.last : L.i + 1);
        fx('page');
        break;
      case 'end':
        finale();
        break;
      case 'reset':
        if (mode === 'play') {
          begin(L.i);
          fx('undo');
        }
        break;
      case 'sound':
        sound();
        break;
      case 'music':
      case 'fx':
      case 'helpToggle': {
        const k = a === 'helpToggle' ? 'help' : a;
        save[k] = !save[k];
        store();
        Sound.set(save.music, save.fx);
        soundIcon();
        sound();
        fx('tap');
        if (mode === 'play') refresh();
        break;
      }
      case 'help':
        if (dialogKind === 'prefs' && dialog.open) action('helpToggle');
        else help();
        break;
      case 'undo':
        if (history.length) {
          let prev = history.pop();
          S = prev.S;
          count = prev.count;
          clearAction();
          refresh();
          fx('undo');
        }
        break;
      default:
        if (blocked()) return;
        if (a === 'hint') hint();
        if (a === 'pick' && S.b.length) {
          selected = selected + 1 >= S.b.length ? -1 : selected + 1;
          solution = null;
          refresh();
          fx('tap');
        }
        if (a === 'left' || a === 'right') nudge(a === 'left' ? -1 : 1);
    }
  }
  $('start').onclick = () => action('start');
  document.addEventListener('click', (e) => {
    let el = e.target.closest('[data-action],[data-level],[data-tick]');
    if (!el) return;
    if (el.dataset.tick != null) {
      if (blocked() || drag) return;
      let p = +el.dataset.tick;
      return selected < 0 ? windowTo(p) : sail(selected, p);
    }
    if (el.dataset.level != null) {
      begin(+el.dataset.level);
      fx('page');
    } else action(el.dataset.action);
  });
  dialog.oncancel = (e) => {
    if (['end', 'result'].includes(dialogKind)) {
      e.preventDefault();
      setMode('atlas');
    }
  };
  dialog.addEventListener('click', (e) => {
    if (e.target !== dialog) return;
    let b = dialog.getBoundingClientRect();
    if (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom) {
      if (dialogKind === 'result' || dialogKind === 'end') setMode('atlas');
      else dialog.close();
    }
  });
  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey || e.altKey || e.metaKey || dialog.open || e.repeat) return;
    Sound.unlock();
    if (e.key === 'Escape' && mode !== 'cover') return action('back');
    if (mode === 'cover' && e.key === 'Enter' && e.target === document.body) return action('start');
    if (mode !== 'play') return;
    let cmd = { arrowleft: 'left', arrowright: 'right', z: 'undo', h: 'hint', r: 'reset' }[
      e.key.toLowerCase()
    ];
    if (cmd) {
      e.preventDefault();
      action(cmd);
    }
  });
  window.addEventListener('resize', resize);
  resize();
  setMode('cover');
  requestAnimationFrame(render);
  return {
    get snapshot() {
      return { mode, L, S, count, par, V, mover, selected, solution, doorAt };
    },
    begin,
    action,
    walk,
    windowTo,
    sail,
    rotate,
  };
})();
