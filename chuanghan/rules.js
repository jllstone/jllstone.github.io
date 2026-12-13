/* 每一行沿右下方延伸，每一列沿左下方延伸。
   # 空，. 石，~ 浅水，S 起点，G 门，E 白鹭，O 雪石，P 机关，D 桥。
   = 横向航道，| 纵向航道。航道的第一格坐标由 boats 指定。 */
const Rules = (() => {
  const poems = ['两个黄鹂鸣翠柳', '一行白鹭上青天', '窗含西岭千秋雪', '门泊东吴万里船'];
  const raw = [
    [
      '两个',
      -3,
      ['G..##', '#.~#E', '##~..', '###S.'],
      [],
      '横拖木窗，让窗下的两格浅水结冰。点红门回家。',
    ],
    [
      '黄鹂',
      2,
      ['G.#E#', '#~#~#', '#~~~#', '###.S'],
      [],
      '走到冰面中央，再向左移窗一格。留住脚下的冰。',
    ],
    [
      '翠柳',
      2,
      ['G~~.#', '###~#', '#.~~#', '#~###', '#..S~', '####E'],
      [],
      '石台可歇脚。站上石岸，再把窗移到下一处浅滩。',
    ],
    [
      '一行',
      2,
      ['###G.', '#E#.O', '=====', 'S.###'],
      [[0, 2]],
      '点小舟上船，再顺金线拖船。舟进窗会冻住，挪窗可解冻。',
    ],
    [
      '白鹭',
      -3,
      ['G##E##', '.##.##', '======', '#####.', '#####S'],
      [[1, 2]],
      '空船也能走。先把船拖来接你，再沿水道靠岸。',
    ],
    [
      '青天',
      -2,
      ['G~~.|#', '####|#', '####|~', '####|E', '####|#', '####|S'],
      [[4, 1]],
      '借小舟渡长河，踏薄冰过浅滩。',
    ],
    [
      '窗含',
      1,
      ['G.~##', '##~#E', '##.O~', '##O##', '##~~S'],
      [],
      '白石遇雪会封路。站在冰上，挪一格窗把雪化开。',
    ],
    [
      '西岭',
      2,
      ['##~G#', '##+##', '.+R+.', '~#+#~', 'E###~', '####S'],
      [],
      '花轮在窗外才转得动。走上桥，再轻点桥心红花。',
    ],
    [
      '千秋',
      -1,
      ['G~O##E', '##+##~', '#+R+O.', '##+###', '##~~.~', '#####S'],
      [],
      '在桥头转身，人也随桥走。小心别让窗里的雪封住去路。',
    ],
    [
      '门泊',
      1,
      ['##~G##', 'E#+###', '~+R+~.', '##+##O', 'S####.', '======'],
      [[3, 5]],
      '先渡长河。待雪化后登岸，再借一扇窗接通两段冰路。',
    ],
    [
      '东吴',
      0,
      ['G#####', 'D#E##P', '~#~##~', '======', '#O####', '#~S###'],
      [[4, 3]],
      '踩下朱色花印，远处的木桥便会升起。',
    ],
    [
      '万里',
      3,
      ['G####|P', 'D#E~~|#', '~####|#', 'O####|#', '=====|#', '#####|~', '######S'],
      [
        [1, 4],
        [5, 2],
      ],
      '两条水道在转角相遇。去过花印，再换船归家。',
    ],
  ];
  function make([name, win, grid, boats, tip], i) {
    const W = grid[0].length,
      H = grid.length,
      tiles = grid.join('').split('');
    if (grid.some((r) => r.length !== W)) throw Error('关卡的行宽不一致 ' + name);
    const id = (x, y) => (x < 0 || x >= W || y < 0 || y >= H ? -1 : y * W + x);
    const x = (p) => p % W,
      y = (p) => Math.floor(p / W),
      diag = (p) => x(p) - y(p);
    const tracks = boats.map(([u, v]) => {
      const p = id(u, v),
        ch = tiles[p];
      return tiles.flatMap((t, b) => (t === ch && (ch === '=' ? y(b) === v : x(b) === u) ? [b] : []));
    });
    const pos = (c) => tiles.indexOf(c);
    const pivot = pos('R');
    const init = () => ({
      r: 0,
      p: pos('S'),
      k: win,
      b: boats.map((v) => id(...v)),
      bird: false,
      on: false,
    });
    const adj = tiles.map((_, p) =>
      [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]
        .map(([u, v]) => id(x(p) + u, y(p) + v))
        .filter((n) => n >= 0),
    );
    const min = 1 - H,
      max = W - 2;
    const icy = (p, k) => diag(p) === k || diag(p) === k + 1;
    function open(s, p) {
      switch (tiles[p]) {
        case '~':
          return icy(p, s.k);
        case 'O':
          return !icy(p, s.k);
        case 'D':
          return s.on;
        case '+':
          return s.r % 2 === 0 ? y(p) === y(pivot) : x(p) === x(pivot);
        case '=':
        case '|':
          return s.b.includes(p) || icy(p, s.k);
        case '#':
        case undefined:
          return false;
        default:
          return true;
      }
    }
    function visit(s, p) {
      return { ...s, p, bird: s.bird || p === pos('E'), on: s.on || p === pos('P') };
    }
    function shift(s, k) {
      if (!Number.isInteger(k) || k < min || k > max || k === s.k) return null;
      for (let r = s.k; r !== k; ) {
        r += Math.sign(k - r);
        if (!open({ ...s, k: r }, s.p)) return null;
      }
      return { ...s, k };
    }
    function turn(s) {
      if (pivot < 0 || icy(pivot, s.k)) return null;
      let p = s.p;
      if (tiles[p] === '+') p = id(x(pivot) - (y(p) - y(pivot)), y(pivot) + x(p) - x(pivot));
      return { ...s, p, r: (s.r + 1) % 4 };
    }
    function sail(s, j, p) {
      if (!tracks[j]?.includes(p) || s.b[j] === p) return null;
      const from = tracks[j].indexOf(s.b[j]),
        to = tracks[j].indexOf(p);
      for (let k = from; k !== to; k += Math.sign(to - from)) if (icy(tracks[j][k], s.k)) return null;
      const b = s.b.slice();
      b[j] = p;
      return { ...s, b, p: s.p === s.b[j] ? p : s.p };
    }
    function paths(s) {
      const queue = [s.p],
        path = new Map([[s.p, []]]);
      for (let p of queue) {
        if (p === pos('G')) continue;
        for (let n of adj[p])
          if (open(s, n) && !path.has(n)) {
            path.set(n, [...path.get(p), n]);
            queue.push(n);
          }
      }
      return path;
    }
    // 0-1 BFS。边权为一次走路 0，一次机关操作 1。
    function solve(start = init(), wantBird = true) {
      const key = (s) => [s.p, s.k, s.r % 2, +s.bird, +s.on, ...s.b].join(',');
      const seen = new Set();
      let layer = [{ s: start, prev: null }];
      while (layer.length) {
        const next = [];
        for (let node of layer) {
          const { s } = node,
            h = key(s);
          if (seen.has(h)) continue;
          seen.add(h);
          if (s.p === pos('G')) {
            if (!s.bird && wantBird) continue;
            const route = [];
            for (let q = node; q.prev; q = q.prev) route.unshift(q.action);
            return route;
          }
          for (const p of adj[s.p])
            if (open(s, p)) {
              const ns = visit(s, p);
              if (!seen.has(key(ns))) layer.push({ s: ns, action: { type: 'walk', p }, prev: node });
            }
          const push = (ns, action) => {
            if (ns && !seen.has(key(ns))) next.push({ s: ns, prev: node, action });
          };
          if (pivot >= 0) push(turn(s), { type: 'turn' });
          for (let k = min; k <= max; k++) push(shift(s, k), { type: 'win', k });
          for (let j = 0; j < tracks.length; j++)
            for (let p of tracks[j]) push(sail(s, j, p), { type: 'boat', j, p });
        }
        layer = next;
      }
      return null;
    }
    const level = {
      i,
      name,
      tip,
      grid,
      W,
      H,
      tiles,
      x,
      y,
      id,
      diag,
      pos,
      init,
      tracks,
      min,
      max,
      icy,
      open,
      visit,
      shift,
      turn,
      pivot,
      sail,
      paths,
      solve,
    };
    return level;
  }
  const levels = raw.map(make);
  return {
    levels,
    poems,
    par: (l, collect = false) => l.solve(l.init(), collect)?.filter((a) => a.type !== 'walk').length,
  };
})();
if (typeof module !== 'undefined') module.exports = Rules;
