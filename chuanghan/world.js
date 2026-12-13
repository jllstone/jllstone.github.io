/* 窗含 · 绘制层。以菱格半宽为世界单位，先画常景，再以窗框为蒙版重画雪景。 */
const World = (() => {
  const palettes = [
    [
      '#082e35',
      '#237968',
      '#cfe8bc',
      '#73b597',
      '#32786d',
      '#114f50',
      '#91cdb0',
      '#196355',
      '#082e32',
      '#32826b',
      '#206257',
      '#449078',
      '#7bdac1',
      '#fff1ce',
      '#ffda78',
    ],
    [
      '#0d214b',
      '#265b9b',
      '#b9dcdf',
      '#689fc4',
      '#386aaa',
      '#1e487f',
      '#9dcddd',
      '#20538a',
      '#071d43',
      '#30518a',
      '#213b6a',
      '#5377ae',
      '#6fc5df',
      '#fff2d1',
      '#ffe292',
    ],
    [
      '#37202b',
      '#ab5642',
      '#ffdbab',
      '#d58a66',
      '#a55645',
      '#763936',
      '#ebb080',
      '#994d39',
      '#291621',
      '#994837',
      '#70312d',
      '#b26146',
      '#7baab0',
      '#ffe5ba',
      '#ffda86',
    ],
    [
      '#060e27',
      '#242e60',
      '#919bc2',
      '#515b91',
      '#273467',
      '#141d46',
      '#6c77a3',
      '#222c59',
      '#050b22',
      '#303e79',
      '#1d264e',
      '#40538c',
      '#506eaf',
      '#d5dafa',
      '#fff0c0',
    ],
  ];
  const TAU = Math.PI * 2,
    sin = Math.sin,
    cos = Math.cos,
    clamp = (v, a, b) => Math.max(a, Math.min(b, v)),
    mix = (a, b, t) => a + (b - a) * t;
  function rng(seed) {
    let x = seed | 0;
    return () => {
      x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
      return x / 4294967296;
    };
  }
  let c,
    cache = null,
    K = '',
    noise;
  function use(ctx) {
    c = ctx;
    c.lineJoin = 'round';
    c.lineCap = 'round';
  }
  function shape(fill, stroke, w = 0.018) {
    if (fill) {
      c.fillStyle = fill;
      c.fill();
    }
    if (stroke) {
      c.strokeStyle = stroke;
      c.lineWidth = w;
      c.stroke();
    }
  }
  function poly(arr, f, s, w, closed = true) {
    c.beginPath();
    for (let i = 0; i < arr.length; i += 2) c.lineTo(arr[i], arr[i + 1]);
    if (closed) c.closePath();
    shape(f, s, w);
  }
  const line = (a, s, w) => poly(a, null, s, w, false);
  function oval(x, y, a, b, f, s, w, r = 0) {
    c.beginPath();
    c.ellipse(x, y, a, b, r, 0, TAU);
    shape(f, s, w);
  }
  function grad(x, y, X, Y, ...colors) {
    let g = c.createLinearGradient(x, y, X, Y);
    colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
    return g;
  }
  function glow(x, y, r, col) {
    let g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, col);
    g.addColorStop(1, col.slice(0, 7) + '00');
    oval(x, y, r, r, g);
  }
  function rect(x, y, w, h, col) {
    c.fillStyle = col;
    c.fillRect(x, y, w, h);
  }
  function grain() {
    if (!noise) {
      noise = document.createElement('canvas');
      noise.width = noise.height = 200;
      let a = noise.getContext('2d'),
        b = a.createImageData(200, 200),
        r = rng(391);
      for (let i = 0; i < b.data.length; i += 4) {
        b.data[i] = b.data[i + 1] = b.data[i + 2] = r() > 0.5 ? 255 : 0;
        b.data[i + 3] = r() * 10;
      }
      a.putImageData(b, 0, 0);
    }
    return c.createPattern(noise, 'repeat');
  }
  function paintLake(w, h, T, sun, seed = 0) {
    let p = palettes[T],
      r = rng(T * 367 + 243 + seed),
      [sx, sy, sr, emblem] = sun,
      hy = h * 0.465;
    rect(0, 0, w, hy + 1, grad(0, 0, 0, hy, p[0], p[1], p[2]));
    if (T === 3)
      for (let j = 0; j < 210; j++) {
        c.globalAlpha = 0.08 + r() * 0.72;
        oval(w * r(), hy * r(), 0.3 + r() * 0.9, 0.7, '#ffffe1');
      }
    c.globalAlpha = 1;
    function disk() {
      glow(sx, sy, sr * 2.6, p[14] + '4d');
      glow(sx, sy, sr * 1.2, p[14] + '33');
      oval(
        sx,
        sy,
        sr,
        sr,
        grad(
          sx - sr,
          sy - sr,
          sx + sr,
          sy + sr,
          T === 3 ? '#fffde5' : '#ffebad',
          p[14],
          T === 3 ? '#f1d8a6' : '#e7a944',
        ),
        '#ffefbaad',
        1.2,
      );
      c.save();
      c.clip();
      for (let i = 0; i < 310; i++)
        oval(
          sx + (r() - 0.5) * sr * 2,
          sy + (r() - 0.5) * sr * 2,
          sr * (0.01 + r() * 0.18),
          sr * r() * 0.1,
          r() > 0.6 ? '#fffcde08' : '#c8864108',
        );
      c.restore();
    }
    if (!emblem) disk();
    // 多重有色远山，细金线随山脊走，谷底留雾。
    for (let j = 0; j < 5; j++) {
      let pts = [],
        step = 2,
        R = rng(seed + 81 + 90 * T + j * 107),
        off = R() * 42,
        a = [0.17, 0.123, 0.087, 0.055, 0.032][j],
        q = [0.32, 0.39, 0.42, 0.448, 0.457][j];
      const peaks = Array.from({ length: 18 }, (_, i) => [
        (i - 2) / 13 + (R() - 0.5) * 0.075,
        R() * 0.94 + 0.12,
        0.043 + R() * 0.14,
      ]);
      for (let x = -4; x <= w + 4; x += step) {
        let v = x / w,
          z = 0.0;
        for (let [m, b, u] of peaks)
          z = Math.max(z, b * Math.pow(Math.max(0, 1 - Math.abs(m - v) / u), 1.3));
        let t = (x / h) * (1 + j * 0.3) + off;
        let y =
          h *
          (q -
            a *
              Math.min(1, 0.45 + (0.61 * w) / h) *
              (z +
                sin(t * 9) * 0.13 +
                sin(t * 19) * 0.074 +
                sin(t * 50) * 0.05 +
                sin(t * 103) * 0.02 +
                sin(t * 354) * 0.011 +
                R() * 0.012));
        pts.push(x, y);
      }
      const col = [p[3], p[4], p[5], p[4], p[5]][j];
      poly([...pts, w + 4, hy + 1, -4, hy + 1], grad(0, h * (q - a), 0, hy, col, col, p[6]));
      line(pts, j % 2 ? '#ffdd9080' : '#f6eec636', 0.8);
      if (j === 1 || j === 3) {
        c.save();
        c.translate(0, 4 + j);
        line(pts, '#f3e9b531', 0.65);
        c.restore();
      }
    }
    rect(0, hy, w, h - hy, grad(0, hy, 0, h, p[6], p[7], p[8]));
    rect(0, hy, w, h * 0.12, grad(0, hy, 0, hy + h * 0.12, p[6], p[7] + '00'));
    for (let i = 0; i < 65; i++) {
      let x = w * r(),
        y = hy + (r() - 0.5) * 0.065 * h;
      oval(x, y, w * (0.01 + r() * 0.13), h * (0.003 + r() * 0.008), p[2] + '0a');
    }
    for (let j = 0; j < 180; j++) {
      let z = r() ** 1.65;
      const x = sx + (0.3 + z) * sr * (r() - r()) * 2.5,
        y = hy + z * h * 0.5;
      line([x, y, x + (1 + r() * sr * 0.53), y], p[14] + (T === 3 ? '43' : '34'), 0.25 + r() * 1.1);
    }
    if (emblem) disk();
    rect(0, 0, w, h, grain());
  }
  function flight(x, y, size, t, alpha = 1, flip = false) {
    c.save();
    c.translate(x, y);
    c.scale(flip ? -size : size, size);
    c.globalAlpha *= alpha;
    let v = sin(t) * 0.78;
    line([-1.38, 0.05, -0.5, 0.02, -1.42, 0.14], '#1e313b', 0.038);
    poly([-0.62, 0.018, -0.21, -0.25, -0.85, v - 0.54, 0.15, v * 0.64 - 0.2, 0.35, 0.01], '#c8dfeb');
    c.beginPath();
    c.moveTo(-0.8, 0);
    c.quadraticCurveTo(0.32, 0.32, 0.52, -0.05);
    c.quadraticCurveTo(0.77, -0.15, 0.79, -0.04);
    c.lineTo(1, -0.085);
    c.bezierCurveTo(0.8, -0.23, 0.59, -0.25, 0.37, -0.14);
    c.quadraticCurveTo(-0.03, -0.28, -0.8, 0);
    shape('#fffdf5');
    poly([0.94, -0.1, 1.35, -0.058, 0.94, -0.042], '#ffbe53');
    c.beginPath();
    c.moveTo(0.26, 0.0);
    c.quadraticCurveTo(-0.16, 0.02 + v, -0.8, v + 0.45);
    c.lineTo(-0.52, v * 0.59 + 0.13);
    c.lineTo(-0.61, v * 0.52 + 0.13);
    c.lineTo(-0.29, 0.02);
    shape('#fffef6');
    c.restore();
  }
  function lake(ctx, w, h, T, t, sun, quiet = false) {
    use(ctx);
    let d = ctx.getTransform().a,
      key = [w, h, T, d, ...sun].join();
    if (key !== K) {
      K = key;
      cache = document.createElement('canvas');
      cache.width = Math.ceil(w * d);
      cache.height = Math.ceil(h * d);
      use(cache.getContext('2d'));
      c.scale(d, d);
      paintLake(w, h, T, sun);
      use(ctx);
    }
    c.drawImage(cache, 0, 0, w, h);
    for (let i = 0, r = rng(202); i < 138; i++) {
      let v = r(),
        x = w * r() + sin(t * 0.54 + i) * 7,
        y = h * (0.48 + v * 0.51) + sin(t + i) * 1.3,
        l = w * (0.009 + r() * 0.053) * (0.56 + v);
      c.globalAlpha = 0.07 + (0.6 + 0.4 * sin(i + t * 0.95)) * 0.32;
      c.beginPath();
      c.moveTo(x - l * 0.5, y);
      c.bezierCurveTo(
        x - l * 0.21,
        y + sin(t * 0.94 + i) * 5,
        x + l * 0.18,
        y - cos(i + t) * 4,
        x + l * 0.5,
        y,
      );
      shape(null, i % 5 ? '#c4e3db' : '#ffe092', 0.6 + r() * 0.5);
    }
    c.globalAlpha = 1;
    for (let j = 0; j < 30; j++) {
      let x = ((j * 73.79 + t * (3 + (j % 7))) % (w + 40)) - 20,
        y = h * (0.29 + 0.65 * ((j * 0.3727) % 1)) + 10 * sin(t * 0.68 + j);
      oval(x, y, 1.2 + 0.55 * sin(t + j), 0.9, '#fff1b98a');
    }
    if (!quiet) {
      let x = ((t * 0.021 + 0.05) % 1) * w * 1.6 - 0.22 * w;
      const count = T === 1 ? 7 : 3;
      for (let j = 0; j < count; j++)
        flight(
          x - j * 33,
          h * 0.3 + j * 9 + sin(t + j) * 5,
          10 + Math.min(w, h) * 0.006,
          t * 3 - j * 0.86,
          0.89,
        );
    }
  }
  function willow(x, y, S, t, winter = false) {
    c.save();
    c.translate(x, y);
    c.scale(S, S);
    oval(0, 0.06, 0.47, 0.16, '#1826374a');
    const ink = winter ? '#30364c' : '#283639';
    let r = rng(82);
    poly(
      [-0.09, 0.03, 0.02, -0.64, -0.15, -1.19, -0.06, -1.61, -0.02, -1.18, 0.19, -0.7, 0.06, 0.055],
      ink,
    );
    for (const [ax, ay, bx, by, cx, cy] of [
      [0, -1.23, -0.69, -1.67, -1.18, -1.48],
      [0.1, -0.89, 0.63, -1.46, 1.13, -1.31],
      [-0.05, -1.41, 0.25, -1.98, 0.67, -2.07],
      [-0.14, -1.21, -0.52, -1.92, -0.82, -2.08],
    ]) {
      line([ax, ay, bx, by, cx, cy], ink, 0.046);
      for (let j = 0; j < 9; j++) {
        let X = mix(bx, cx, j / 8),
          Y = mix(by, cy, j / 8),
          h = 0.2 + r() * 0.92,
          sw = sin(t + j * 0.3 + X) * 0.14;
        c.beginPath();
        c.moveTo(X, Y);
        c.quadraticCurveTo(X + sw, Y + h * 0.6, X + sw * 0.8 - 0.07, Y + h);
        shape(null, winter ? '#dee9f4b0' : '#95b96c', 0.012);
        for (let m = 0.08; m < h; m += 0.1) {
          let u = m / h;
          oval(
            X + sw * (2 * u - 1.2 * u * u) - 0.07 * u * u,
            Y + m,
            0.014,
            0.075,
            winter ? '#f3f8eb' : r() > 0.5 ? '#accb69' : '#609969',
            null,
            0,
            0.28 + sw,
          );
        }
      }
    }
    if (!winter)
      for (let [a, b] of [
        [0.45, -1.37],
        [-0.49, -1.87],
      ]) {
        poly([a, b, a - 0.23, b - 0.04, a, b - 0.11], '#402f25');
        oval(a, b - 0.08, 0.129, 0.075, '#ecaa27', null, 0, -0.36);
        oval(a + 0.09, b - 0.15, 0.066, 0.069, '#ffcd41');
        oval(a + 0.117, b - 0.17, 0.014, 0.015, ink);
        poly([a + 0.144, b - 0.155, a + 0.214, b - 0.125, a + 0.14, b - 0.127], ink);
      }
    c.restore();
  }
  function cottage(x, y, t, ice, door) {
    c.save();
    c.translate(x, y);
    c.scale(0.97, 0.97);
    poly([-0.95, 0.12, 0, -0.4, 1, 0.16, 0.05, 0.66], '#061e3240');
    poly([-0.83, 0, 0, 0.42, 0, -0.63, -0.83, -1.03], ice ? '#8292b0' : '#9f9977', '#32303a', 0.036);
    poly(
      [0, 0.42, 0.84, 0, 0.84, -1, 0.42, -1.35, 0, -0.62],
      ice ? '#edf3f5' : '#fff4d3',
      '#363442',
      0.035,
    );
    poly([0.1, 0.358, 0.77, 0.016, 0.77, -0.91, 0.1, -0.57], '#452d22');
    poly([0.16, 0.3, 0.71, 0.025, 0.71, -0.82, 0.16, -0.54], door ? '#ffdc79' : '#913e2c');
    for (let k = 0; k < 6; k++) {
      let x = 0.19 + k * 0.092;
      line([x, 0.35 - 0.5 * x, x, -0.415 - 0.51 * x], door ? '#fff4a7' : '#be5b35', 0.017);
    }
    line([0.43, 0.18, 0.43, -0.69], '#452d22', 0.034);
    for (const v of [-1, 1]) oval(0.43 + v * 0.058, -0.26, 0.026, 0.033, '#ffd579');
    poly([-0.65, -0.68, -0.17, -0.44, -0.17, 0.02, -0.65, -0.22], '#2a2727');
    for (let k = 0; k < 4; k++) {
      let u = -0.608 + k * 0.118;
      line([u, -0.31 + 0.51 * u, u, 0.04 + 0.51 * u], '#ffc765', 0.063);
    }
    poly(
      [-1.0, -1.0, -0.42, -1.73, 0.49, -1.27, -0.04, -0.48],
      grad(-0.2, -1.6, -0.7, -0.63, ...(ice ? ['#ecf6ff', '#a5b2c6'] : ['#f7d591', '#9e6837'])),
      '#5c422c',
      0.03,
    );
    poly(
      [0.42, -1.3, 0.96, -0.99, 0.91, -0.86, 0.4, -1.13, -0.04, -0.48, -0.13, -0.55],
      ice ? '#fff' : '#ffe4ab',
      '#6b4b31',
      0.03,
    );
    for (let j = 0; j < 15; j++) {
      let a = j / 15;
      line(
        [-0.42 + a * 0.88, -1.69 + 0.445 * a, -0.94 + a * 0.87, -0.98 + 0.45 * a],
        '#55382438',
        0.012,
      );
    }
    line([-0.47, -1.73, 0.48, -1.257], ice ? '#fff' : '#623b23', 0.071);
    line([-0.47, -1.76, 0.48, -1.29], ice ? '#fff' : '#f6d182', 0.026);
    line([0.86, -0.83, 0.86, -0.56], '#563126', 0.016);
    glow(0.86, -0.55, 0.38, '#ffb33c83');
    oval(0.86, -0.55, 0.086, 0.116, '#dc4c26');
    line([0.86, -0.445, 0.86, -0.36], '#ffb53a', 0.025);
    if (door) glow(0.4, -0.2, 1.7, '#ffcf60dc');
    c.restore();
  }
  function traveler(x, y, t, walk = 0, face = 1, shine = false) {
    c.save();
    c.translate(x, y);
    c.scale(face, 1);
    oval(0, 0.04, 0.33, 0.147, '#13343754');
    if (shine) {
      glow(0, -0.3, 0.72, '#ffed9070');
      oval(0, 0.02, 0.34, 0.17, null, '#fce191', 0.026);
    }
    const a = walk * sin(t * 19);
    for (let j of [-1, 1]) oval(j * (0.066 + a * 0.106), -0.04 + j * a * 0.045, 0.077, 0.047, '#331f22');
    c.translate(0, -0.042 * Math.abs(a) + 0.009 * sin(t * 3));
    poly([-0.32, -0.57, -0.14, -0.64, -0.13, -0.47, -0.59, -0.41 + 0.055 * sin(4 * t)], '#b82a19');
    oval(0, -0.27, 0.244, 0.227, '#9d3020');
    poly(
      [-0.177, -0.64, 0.152, -0.64, 0.275, -0.169, 0.045, -0.077, -0.259, -0.13],
      grad(-0.19, -0.4, 0.25, -0.34, '#852421', '#c4351a', '#e85a2c'),
    );
    line([-0.247, -0.165, 0.029, -0.115, 0.261, -0.191], '#ffbb56', 0.021);
    oval(0.046, -0.778, 0.203, 0.197, '#3d2220');
    oval(0.17, -0.744, 0.109, 0.127, '#ffd0a2');
    oval(0.216, -0.76, 0.019, 0.024, '#261921');
    poly([-0.14, -0.63, -0.245, -0.24, -0.035, -0.51, 0.139, -0.57, 0.202, -0.66], '#492728');
    oval(0, -0.895, 0.458, 0.189, '#935827');
    c.beginPath();
    c.moveTo(-0.463, -0.92);
    c.quadraticCurveTo(0, -1.42, 0.463, -0.92);
    c.quadraticCurveTo(0.02, -0.62, -0.463, -0.92);
    shape(grad(-0.23, -1.16, 0.18, -0.8, '#fff0a9', '#edc06b', '#c68a45'), '#f8da87', 0.015);
    for (let j = -5; j <= 5; j++)
      line([0, -1.155, 0.082 * j, -0.794 - j * j * 0.0039], '#98562547', 0.009);
    oval(0, -1.154, 0.043, 0.039, '#502e1c');
    c.restore();
  }
  function egret(x, y, t) {
    c.save();
    c.translate(x, y);
    glow(0, -0.55, 0.85, '#ffec8882');
    oval(0.0, 0, 0.36, 0.173, null, '#ffefa986', 0.016);
    for (let v of [-1, 1]) line([v * 0.045, 0, v * 0.032, -0.42], '#38313a', 0.031);
    oval(0, -0.51, 0.228, 0.147, '#e7e6db', null, 0, -0.24);
    poly([-0.058, -0.555, -0.36, -0.35, -0.14, -0.38, 0.133, -0.51], '#fffef3');
    let b = sin(t * 2.8) * 0.046;
    c.beginPath();
    c.moveTo(0.12, -0.51);
    c.bezierCurveTo(0.31, -0.68, -0.02, -0.89, 0.155, -1.013 + b);
    shape(null, '#fffdf5', 0.078);
    oval(0.18, -1.016 + b, 0.088, 0.068, 'white');
    poly([0.24, -1.034 + b, 0.493, -0.99 + b, 0.236, -0.99 + b], '#eca530');
    oval(0.205, -1.023 + b, 0.015, 0.016, '#202626');
    c.restore();
  }
  function boat(x, y, t, reverse, snow, active) {
    c.save();
    c.translate(x, y);
    if (reverse) c.scale(-1, 1);
    oval(0, 0.02, 0.75, 0.33, '#04313e50', null, 0, 0.45);
    if (active) oval(0, 0.04, 0.97, 0.415, null, '#ffcf61', 0.056, 0.464);
    c.translate(0, sin(t * 2) * 0.025 - 0.064);
    const arr = [-0.93, -0.46, -0.3, -0.44, 0.72, 0.049, 0.93, 0.46, 0.33, 0.446, -0.705, -0.07];
    poly(
      arr.map((q, i) => q + (i % 2 ? 0.126 : 0)),
      '#482b20',
    );
    poly(arr, snow ? '#ceddec' : '#a1683b', '#663a23', 0.061);
    poly(
      [-0.812, -0.401, -0.29, -0.368, 0.65, 0.094, 0.789, 0.38, 0.34, 0.366, -0.629, -0.107],
      snow ? '#f5fcff' : '#efbb75',
      '#784025',
      0.02,
    );
    for (let v of [-0.32, 0, 0.32])
      line([v - 0.226, v * 0.5 + 0.1, v + 0.233, v * 0.5 - 0.098], snow ? '#adbbcb' : '#815238', 0.079);
    line([-0.93, -0.46, -0.71, -0.06, 0.32, 0.45, 0.93, 0.46], '#f4cb83', 0.031);
    c.restore();
  }
  function flower(x, y, on, ice, angle) {
    c.save();
    c.translate(x, y);
    c.scale(1, 0.62);
    c.rotate(angle);
    glow(0, 0, 0.72, '#ffdfa884');
    oval(0, 0, 0.39, 0.39, ice ? '#7294a4' : on ? '#468877' : '#ab3620', '#ffde87', 0.035);
    for (let i = 0; i < 6; i++) {
      c.rotate(TAU / 6);
      oval(0.193, 0, 0.106, 0.063, '#fff2c1');
    }
    oval(0, 0, 0.079, 0.079, '#ffd479');
    c.restore();
  }
  function diam(x, y, r = 1) {
    return [x - r, y, x, y - r * 0.5, x + r, y, x, y + r * 0.5];
  }
  function prism(a, dy, col1, col2, f, linecol) {
    for (let j = 0; j < 4; j++) {
      let q = (j + 1) % 4,
        x = a[2 * j],
        y = a[2 * j + 1],
        X = a[2 * q],
        Y = a[2 * q + 1];
      if (X >= x) continue;
      poly([x, y, X, Y, X, Y + dy, x, y + dy], Y > y ? col2 : col1);
    }
    poly(a, f, linecol, 0.012);
  }
  function layout(l, cx, cy, u) {
    const { W, H } = l;
    const ox = cx - (W - H) * u * 0.5,
      oy = cy - (W + H - 2) * u * 0.25;
    function loc(p) {
      return [l.x(p) - l.y(p), 0.5 * (l.x(p) + l.y(p))];
    }
    function point(p) {
      let [x, y] = loc(p);
      return [ox + x * u, oy + y * u];
    }
    function frame(k) {
      let x = k + 0.5,
        top = Math.max(-1.94, x * 0.5 - 1.98),
        bottom = Math.min((W + H) * 0.5 + 0.72, x * 0.5 + H + 0.58);
      return { x, top, bottom };
    }
    return { cx, cy, u, ox, oy, loc, point, frame, toWorld: (X, Y) => [(X - ox) / u, (Y - oy) / u] };
  }
  function board(ctx, l, s, V, t, o = {}) {
    use(ctx);
    c.save();
    c.translate(V.ox, V.oy);
    c.scale(V.u, V.u);
    const { W, H, tiles, diag, icy, pivot } = l,
      { loc } = V,
      T = o.theme ?? Math.floor(l.i / 3),
      P = palettes[T];
    const k = o.k ?? s.k,
      frame = V.frame(k),
      path = o.path || [],
      angle = o.angle ?? (s.r * Math.PI) / 2;
    const tileOrder = tiles.map((_, i) => i).sort((a, b) => loc(a)[1] - loc(b)[1]);
    const base = [-H, 0.5 * H + 0.09, 0, 0.09, W, W * 0.5 + 0.09, W - H, (W + H) * 0.5 + 0.09];
    const seaY = (W + H) * 0.5 + 1;
    // 基座的水下倒影
    for (let j = 0; j < 15; j++) {
      let y = 0.86 + j * 0.079;
      c.globalAlpha = 0.25 * (1 - j / 15) ** 2;
      c.save();
      c.translate(sin(t * 2 + j * 3) * 0.04, y);
      poly(base, P[8]);
      c.restore();
    }
    c.globalAlpha = 1;
    prism(
      base,
      0.87,
      grad(0, 0, 0, seaY, P[11], P[10], P[8]),
      grad(0, 0, 0, seaY, P[11], P[9], P[10]),
      grad(-H, 1, W, 2, P[10], P[9], P[11]),
      '#ffd57f',
    );
    const front = [base[0], base[1], base[6], base[7], base[4], base[5]];
    line(front, '#fcd47a', 0.027);
    line(
      front.map((a, i) => a + (i % 2 ? 0.84 : 0)),
      '#baf4df77',
      0.016,
    );
    line(
      front.map((a, i) => a + (i % 2 ? 0.12 : 0)),
      '#a1ead033',
      0.012,
    );
    for (let j = 0; j < 17; j++) {
      let z = (j * 0.7178) % 1,
        Y = H * 0.5 + 1 + W * 0.5 * z + sin(j) * 0.17,
        X = -H + W * z + sin(t + j) * 0.37;
      line([X, Y, X + 0.15 + sin(t * 0.9 + j) * 0.17, Y - 0.021], '#ffedb873', 0.013);
    }
    function scene(snow) {
      // 菱格平台和落差
      for (let b of tileOrder) {
        const a = tiles[b];
        if (a === '#' || a === '+' || a === 'R' || (a === 'D' && !s.on)) continue;
        const [x, y] = loc(b),
          water = '~=|'.includes(a),
          track = '=|'.includes(a);
        if (water) {
          let fill = snow ? '#e5f6ff' : P[12];
          prism(diam(x, y), 0.596, snow ? '#abb8c6' : P[10], snow ? '#869daa' : P[11], fill, fill);
          if (snow) {
            poly(
              diam(x, y),
              grad(x - 1, y - 0.12, x + 0.72, y + 0.28, '#c1dcf0', '#f5feff', '#b9d5e4'),
              '#8aabb7',
              0.015,
            );
            line(
              [x - 0.7, y - 0.13, x - 0.31, y - 0.068, x + 0.18, y + 0.237, x + 0.28, y + 0.33],
              '#81adbb99',
              0.016,
            );
            line([x - 0.31, y - 0.068, x + 0.21, y - 0.392], '#89b2c488', 0.013);
            line([x + 0.47, y + 0.13, x + 0.32, y + 0.18], 'white', 0.026);
          } else {
            c.save();
            poly(diam(x, y));
            c.clip();
            if (track) rect(x - 1, y - 0.51, 2, 1.02, '#18536a40');
            for (let j = 0; j < 7; j++) {
              let Y = y + j * 0.149 - 0.41,
                X = x + 0.42 * sin(t * 1.2 + j * 5 + b * 0.6);
              line(
                [X - 0.39, Y, X - 0.1, Y - 0.04, X + 0.25, Y],
                j % 2 ? '#ebfff84c' : '#e8f7df5e',
                0.025,
              );
            }
            c.restore();
          }
        } else {
          let top = snow ? '#f3f6fa' : P[13];
          prism(diam(x, y - 0.05), 0.64, snow ? '#909caf' : P[10], snow ? '#b1c0cb' : P[11], top, top);
          prism(
            diam(x, y - 0.075),
            0.095,
            snow ? '#cad3dd' : '#d3ae73',
            snow ? '#bdc8d4' : '#efce93',
            grad(x - 0.5, y - 0.44, x + 0.43, y + 0.51, '#ffffff', top, top),
            snow ? '#c8dce7' : '#e5d3ab',
          );
          if (a === 'D')
            for (let j = -2; j <= 2; j++)
              line(
                [x - 0.5 + j * 0.18, y - 0.325 - j * 0.09, x + 0.5 + j * 0.18, y + 0.175 - j * 0.09],
                '#916138',
                0.029,
              );
        }
      }
      for (const tr of l.tracks) {
        c.setLineDash([0.085, 0.11]);
        line([...loc(tr[0]), ...loc(tr.at(-1))], snow ? '#799cb9' : '#ffe2a6', 0.037);
        c.setLineDash([]);
        for (let b of tr) {
          let [x, y] = loc(b);
          oval(x, y, 0.074, 0.046, snow ? '#7691a1' : '#fff1bc', '#95774c', 0.012);
        }
      }
      if (l.pos('D') >= 0 && !s.on) {
        const [x, y] = loc(l.pos('D'));
        c.setLineDash([0.071, 0.083]);
        poly(diam(x, y + 0.15, 0.91), '#462c2080', '#ffbd72', 0.032);
        c.setLineDash([]);
        flower(x, y + 0.12, false, true, 0);
      }
      if (pivot >= 0) {
        let [x, y] = loc(pivot);
        const project = (a, b) => {
          let u = cos(angle) * a - sin(angle) * b,
            v = sin(angle) * a + cos(angle) * b;
          return [x + u - v, y + 0.5 * (u + v) - 0.08];
        };
        let face = [
          ...project(-1.49, 0.46),
          ...project(-1.49, -0.46),
          ...project(1.49, -0.46),
          ...project(1.49, 0.46),
        ];
        prism(face, 0.39, '#624233', '#a06a3e', snow ? '#eef8ff' : '#f4d69e', '#ffde78');
        for (let z = -1.25; z < 1.38; z += 0.25)
          line([...project(z, -0.45), ...project(z, 0.45)], '#a9815644', 0.014);
        flower(x, y - 0.139, false, snow, angle);
      }
      // 树、屋、小舟、角色按脚下纵坐标排序
      let objects = [];
      const trees = tileOrder.filter(
        (b) => tiles[b] === '#' && l.y(b) < H - 1 && l.x(b) < W - 1 && b !== l.pos('G') + 1,
      );
      const tree =
        trees.find((b) => l.x(b) + l.y(b) < 3 && Math.abs(diag(b) - diag(l.pos('G'))) > 1.5) ?? trees[0];
      if (tree != null) {
        let [x, y] = loc(tree);
        objects.push([y + 0.28, () => willow(x, y + 0.45, 0.87, t, snow)]);
      }
      for (let b of tileOrder) {
        let [x, y] = loc(b);
        const a = tiles[b];
        if (a === 'O') {
          if (snow) {
            for (const j of [-1, 1, 0]) {
              let r = j ? 0.23 : 0.36;
              oval(x + 0.29 * j, y - 0.08, 0.28, 0.105, '#465a7c4c');
              oval(
                x + 0.29 * j,
                y - r,
                r,
                r,
                grad(x, y - 2 * r, x + 0.08, y, '#fff', '#f6f7ef', '#a9b7ce'),
                '#ffffff',
                0.016,
              );
            }
          } else
            for (let j = 0; j < 3; j++)
              oval(
                x - 0.16 + j * 0.16,
                y - 0.11 + sin(j) * 0.051,
                0.13,
                0.099,
                '#fffef6',
                '#cebea3',
                0.019,
              );
        }
        if (a === 'P') flower(x, y - 0.093, s.on, false, t * 0.21);
        if (a === 'G') objects.push([y, () => cottage(x, y - 0.067, t, snow, o.door)]);
        if (a === 'E' && !s.bird) objects.push([y, () => egret(x, y - 0.07, t)]);
      }
      s.b.forEach((b, j) => {
        let [x, y] = o.boats?.[j] || loc(b);
        objects.push([y - 0.16, () => boat(x, y, t, tiles[b] === '|', snow, o.select === j)]);
      });
      if (!snow) {
        for (let p of o.reach || []) {
          let [x, y] = loc(p);
          if (!'SGEP'.includes(tiles[p]) && !s.b.includes(p))
            oval(x, y - 0.065, 0.056, 0.035, '#9271368f');
        }
      }
      if (path.length > 0)
        for (let p of path) {
          let [x, y] = loc(p);
          oval(x, y - 0.065, 0.086, 0.055, '#b65a28', '#fffbe3', 0.014);
        }
      if (o.target != null) {
        let [x, y] = loc(o.target);
        poly(diam(x, y - 0.1, 0.87), '#fff7a555', '#f7a340', 0.05);
      }
      if (o.markers)
        for (let b of o.markers) {
          const [x, y] = loc(b);
          oval(x, y, 0.22, 0.128, '#f7be4e9c', '#fff5d2', 0.034);
        }
      let [X, Y] = o.p || loc(s.p);
      objects.push([
        Y + 0.01,
        () => {
          c.save();
          c.globalAlpha *= 1 - (o.enter || 0);
          traveler(X, Y - 0.14, t, o.walk, o.face, s.b.includes(s.p));
          c.restore();
        },
      ]);
      for (let [, f] of objects.sort((a, b) => a[0] - b[0])) f();
    }
    scene(false);
    let { x, top: A, bottom: B } = frame;
    const pane = (w, u, d) => [
      x - w,
      A + u - w * 0.5,
      x + w,
      A + u + w * 0.5,
      x + w,
      B - d + w * 0.5,
      x - w,
      B - d - w * 0.5,
    ];
    c.save();
    poly(pane(0.99, 0.22, 0.22));
    c.clip();
    rect(x - 1, A - 0.5, 2, B - A + 1, '#a9c4dd52');
    scene(true);
    rect(x - 1, A - 0.5, 2, B - A + 1, grad(x - 1, A, x + 1, A, '#9bb7d248', '#cfecff10', '#9bb7d241'));
    for (let i = 0; i < 54; i++) {
      let X = x + 0.95 * sin(i * 122.61 + t * 0.43),
        Y = A + ((i * 7.17 + t * (0.38 + 0.03 * (i % 13))) % (B - A));
      oval(X, Y, 0.009 + 0.014 * (i % 3), 0.022, '#fffef6df');
    }
    c.restore();
    // 窗格与描金纹样
    const wood = '#302427',
      brass = o.active ? '#ffeb9a' : '#edbb6b';
    c.save();
    if (o.active) {
      c.shadowBlur = 12;
      c.shadowColor = '#ffde81';
    }
    poly(pane(1, 0.0, 0.0), null, wood, 0.13);
    poly(pane(0.939, 0.054, 0.051), null, brass, 0.018);
    c.translate(x, A);
    c.transform(1, 0.5, 0, 1, 0, 0);
    rect(-1, -0.13, 2, 0.53, wood);
    rect(-0.939, -0.061, 1.878, 0.369, '#fff0c9');
    for (let n = -4; n <= 4; n++) {
      rect(0.211 * n - 0.021, -0.063, 0.038, 0.41, wood);
    }
    line([-1, -0.14, 1, -0.14], brass, 0.026);
    line([-0.919, 0.39, 0.918, 0.39], brass, 0.022);
    c.translate(0, B - A);
    rect(-1, -0.53, 2, 0.54, wood);
    rect(-0.92, -0.451, 1.84, 0.373, '#49403a');
    poly([-0.907, -0.446, 0.907, -0.446, 0.907, -0.082, -0.907, -0.082], null, brass, 0.019);
    for (let a of [-1, 1]) line([a * 0.44, -0.36, a * 0.58, -0.27, a * 0.44, -0.18], brass, 0.041);
    poly([-0.13, -0.27, 0, -0.393, 0.13, -0.27, 0, -0.147], brass);
    c.restore();
    if (o.aimK != null) {
      let { x: a, top: b, bottom: d } = V.frame(o.aimK);
      c.setLineDash([0.111, 0.08]);
      poly(
        [a - 1, b - 0.5, a + 1, b + 0.5, a + 1, d + 0.5, a - 1, d - 0.5],
        '#ffe99317',
        '#fff1af',
        0.047,
      );
      c.setLineDash([]);
    }
    if (o.pulse) {
      const [x, y, col] = o.pulse;
      glow(x, y, 1.24, col + '5f');
      oval(x, y, 0.72 + 0.13 * sin(5 * t), 0.39 + 0.065 * sin(5 * t), null, col, 0.052);
    }
    if (o.fly != null) {
      const [a, b] = loc(l.pos('E')),
        v = o.fly;
      flight(
        a + v * 8,
        b - 0.68 - 6 * v - 1.5 * sin(Math.PI * v),
        0.66,
        t * 12,
        Math.min(1, (1 - v) * 3),
      );
    }
    if (o.door) {
      let [a, b] = loc(l.pos('G'));
      glow(a + 0.35, b - 0.21, 1.55, '#ffdfa7ad');
    }
    c.restore();
  }
  return { layout, board, lake, palettes, paintLake, flight, use, willow };
})();
