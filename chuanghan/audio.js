/*
 * 窗含 · 溪山四景
 * 原创五声曲与交互拟音。所有声源、共鸣及早期反射均由 Web Audio 本地生成。
 * 曲谱的时间单位是拍，音高为 MIDI 音号。D 宫、B 羽共用一组音，换景时容许余音交叠。
 */
(() => {
  'use strict';

  // 每行八拍。弦的第三列是力度，箫的第三列是时值，第四列为起音滑奏的音分。
  const score = [
    {
      // 翠柳。疏落的散音与鸟鸣相答。
      beat: 0.89,
      stream: 0.066,
      wind: 0.031,
      bars: [
        [
          [
            [0, 50, 0.8],
            [0.74, 57, 0.58],
            [1.05, 62],
            [2.48, 64, 0.74],
            [3, 66],
            [4.52, 64, 0.74],
            [5, 62],
            [6.51, 57, 0.6],
          ],
        ],
        [
          [
            [0, 47, 0.8],
            [0.52, 54, 0.5],
            [1.46, 59],
            [3.15, 66, 0.54],
            [4.5, 62],
            [5.25, 64, 0.75],
            [6, 66],
          ],
          [
            [0.86, 69, 1.8, -125],
            [2.95, 66, 1.25],
            [4.42, 64, 1.4],
          ],
        ],
        [
          [
            [0, 45, 0.9],
            [1, 52, 0.7],
            [1.5, 57],
            [2.31, 59, 0.55],
            [2.62, 62, 0.85],
            [4, 54, 0.72],
            [4.5, 62, 0.72],
            [5.05, 66],
            [6, 69, 0.67],
          ],
        ],
        [
          [
            [0, 50],
            [1.05, 57, 0.65],
            [2.6, 62, 0.5],
            [4, 47, 0.7],
            [4.72, 54, 0.51],
            [5.99, 59, 0.8],
          ],
          [
            [0.1, 74, 1.85, -195],
            [2, 71, 0.62],
            [2.7, 69, 1.27],
            [4.5, 66, 2.1, -34],
          ],
        ],
        [
          [
            [0, 52, 0.75],
            [0.76, 59, 0.73],
            [1.5, 64],
            [2.26, 66, 0.72],
            [2.5, 69],
            [3.86, 66, 0.66],
            [4.5, 64, 0.85],
            [5, 62],
            [6.45, 59, 0.51],
          ],
        ],
        [
          [
            [0, 45],
            [0.97, 52, 0.64],
            [1.48, 57, 0.7],
            [3.5, 59, 0.73],
            [4, 64, 0.8],
            [5.52, 62],
            [6, 57, 0.67],
          ],
          [
            [1, 64, 1.27, -48],
            [2.4, 66, 1.15],
            [3.62, 69, 1.46],
          ],
        ],
        [
          [
            [0, 47, 0.8],
            [0.6, 54, 0.61],
            [1, 59],
            [1.85, 62, 0.49],
            [2.09, 64, 0.74],
            [3, 66],
            [4.56, 69, 0.65],
            [5.12, 71, 0.76],
            [6, 69, 0.78],
          ],
          [[5.88, 66, 1.37]],
        ],
        [
          [
            [0, 50],
            [0.48, 57, 0.67],
            [1.47, 62, 0.76],
            [3.56, 57, 0.71],
            [4.09, 62],
            [5.04, 74, 0.38],
          ],
          [
            [0.06, 64, 1.23, -65],
            [1.6, 62, 2.62],
          ],
        ],
      ],
    },
    {
      // 青天。上行的小倚音与轻快的水声。
      beat: 0.79,
      stream: 0.083,
      wind: 0.023,
      bars: [
        [
          [
            [0, 50],
            [0.46, 57, 0.7],
            [1.04, 66],
            [1.77, 69, 0.73],
            [2.05, 71],
            [3, 69],
            [4, 52, 0.81],
            [4.5, 59, 0.58],
            [5.53, 64],
            [6.52, 66, 0.57],
          ],
        ],
        [
          [
            [0, 54, 0.66],
            [0.51, 62, 0.7],
            [2.94, 57, 0.73],
            [4.05, 45, 0.8],
            [5.6, 57, 0.86],
            [6.02, 64, 0.64],
          ],
          [
            [0.03, 69, 1.23, -105],
            [1.36, 71, 0.55],
            [2.04, 74, 1.9],
            [4.34, 69, 1.79],
          ],
        ],
        [
          [
            [0, 47],
            [0.99, 54, 0.79],
            [1.55, 59, 0.75],
            [2.02, 62],
            [2.74, 64, 0.48],
            [3, 66],
            [4.53, 64],
            [5.05, 62],
            [5.75, 59, 0.64],
            [6.03, 57, 0.85],
          ],
        ],
        [
          [
            [0, 50],
            [1.5, 57, 0.62],
            [2, 62, 0.69],
            [4.01, 47, 0.76],
            [4.5, 54, 0.72],
            [5.54, 59, 0.8],
          ],
          [
            [0.73, 66, 1.31],
            [2.21, 69, 1.52],
            [4.05, 66, 0.76],
            [4.96, 64, 1],
            [6.17, 62, 0.85],
          ],
        ],
        [
          [
            [0, 52, 0.8],
            [0.51, 59, 0.8],
            [1, 64],
            [2.03, 69, 0.74],
            [3.07, 71, 0.76],
            [4.15, 74, 0.64],
            [4.87, 71, 0.67],
            [5.15, 69, 0.83],
            [6.62, 64, 0.66],
          ],
        ],
        [
          [
            [0, 45],
            [0.47, 52, 0.67],
            [1.01, 57],
            [3, 64, 0.69],
            [4, 62, 0.76],
            [4.78, 59, 0.52],
            [5.03, 57, 0.89],
          ],
          [
            [1.01, 64, 1, -158],
            [2.14, 66, 1.49],
            [3.95, 69, 2.22],
          ],
        ],
        [
          [
            [0, 47, 0.82],
            [0.51, 54, 0.74],
            [1.05, 59, 0.7],
            [1.55, 62, 0.74],
            [2.04, 66, 0.9],
            [3.53, 69, 0.72],
            [4.03, 66],
            [4.74, 64, 0.65],
            [5.01, 62],
            [6.49, 59, 0.73],
          ],
        ],
        [
          [
            [0, 50],
            [0.76, 57, 0.62],
            [1.02, 62, 0.88],
            [3.48, 57, 0.62],
            [4, 62],
            [4.74, 66, 0.59],
            [5.01, 74, 0.52],
          ],
          [
            [0, 64, 1.8, -95],
            [2.17, 62, 2.55],
          ],
        ],
      ],
    },
    {
      // 西岭。低弦先行，短句之间留出箫声。
      beat: 0.98,
      stream: 0.047,
      wind: 0.056,
      bars: [
        [
          [
            [0, 47],
            [0.98, 54, 0.76],
            [1.65, 59, 0.78],
            [2.52, 62],
            [3.05, 64, 0.7],
            [4.01, 62],
            [5.52, 59, 0.77],
          ],
          [[4.97, 66, 1.83, -181]],
        ],
        [
          [
            [0, 50],
            [1.46, 57, 0.65],
            [2.02, 62, 0.7],
            [4, 54, 0.74],
            [5.48, 59, 0.69],
          ],
          [
            [0.06, 64, 1.74],
            [2.01, 62, 1.43],
            [3.72, 59, 1.72, -61],
          ],
        ],
        [
          [
            [0, 52],
            [1, 59, 0.83],
            [1.76, 62, 0.41],
            [2, 64, 0.91],
            [3.51, 66],
            [4.52, 64, 0.8],
            [5, 59, 0.69],
            [6.6, 54, 0.58],
          ],
        ],
        [
          [
            [0, 47],
            [0.98, 54, 0.67],
            [2.5, 59, 0.62],
            [4.04, 45, 0.8],
            [5.09, 52, 0.69],
            [5.57, 57, 0.71],
          ],
          [
            [0.91, 66, 1.72, -73],
            [2.98, 69, 1.08],
            [4.4, 64, 2.12],
          ],
        ],
        [
          [
            [0, 50],
            [0.55, 57, 0.63],
            [1.02, 62, 0.88],
            [2.53, 66],
            [3.32, 69, 0.55],
            [3.56, 71, 0.73],
            [4.99, 69],
            [6.04, 66, 0.74],
          ],
        ],
        [
          [
            [0, 52, 0.84],
            [0.52, 59, 0.77],
            [2.08, 64, 0.68],
            [3.73, 59, 0.68],
            [4.02, 62, 0.7],
            [5.51, 57, 0.74],
          ],
          [
            [0.5, 64, 1.44, -148],
            [2.25, 62, 0.74],
            [3.22, 59, 1.97],
          ],
        ],
        [
          [
            [0, 45],
            [1, 52, 0.72],
            [1.76, 57, 0.58],
            [2.03, 59],
            [3, 62, 0.83],
            [4, 64],
            [4.77, 62, 0.6],
            [5.04, 59, 0.76],
            [6, 57, 0.63],
          ],
        ],
        [
          [
            [0, 47],
            [0.69, 54, 0.7],
            [1.12, 59],
            [3.02, 54, 0.61],
            [4, 59, 0.84],
            [5.76, 71, 0.4],
          ],
          [
            [0.13, 62, 1.78, -65],
            [2.18, 59, 2.61],
          ],
        ],
      ],
    },
    {
      // 万里。缓拍，远音，旋律下行归于低音。
      beat: 1.04,
      stream: 0.056,
      wind: 0.041,
      bars: [
        [
          [
            [0, 50, 0.84],
            [0.78, 57, 0.6],
            [1.14, 62, 0.88],
            [2.5, 69, 0.58],
            [4.02, 66, 0.81],
            [4.8, 64, 0.64],
            [5.05, 62, 0.77],
          ],
          [[1.3, 69, 1.76, -195]],
        ],
        [
          [
            [0, 45, 0.8],
            [1, 52, 0.62],
            [2.5, 57, 0.78],
            [4, 52, 0.67],
            [5.46, 59, 0.61],
          ],
          [
            [0.44, 64, 1.6],
            [2.16, 62, 1.1],
            [3.71, 59, 1.6, -47],
          ],
        ],
        [
          [
            [0, 47],
            [0.51, 54, 0.69],
            [1.04, 59],
            [2.52, 66, 0.73],
            [3.24, 64, 0.62],
            [3.53, 62, 0.82],
            [4.99, 59],
            [6.12, 54, 0.48],
          ],
        ],
        [
          [
            [0, 50],
            [1.51, 57, 0.68],
            [3, 62, 0.66],
            [4.51, 54, 0.72],
            [5, 59, 0.65],
          ],
          [
            [0.51, 62, 1.26],
            [2.02, 64, 0.88],
            [3.19, 66, 2.48, -70],
          ],
        ],
        [
          [
            [0, 52, 0.79],
            [0.73, 59, 0.66],
            [1.06, 64, 0.84],
            [2.52, 69, 0.83],
            [3.54, 66, 0.79],
            [4.32, 64, 0.72],
            [4.58, 62, 0.65],
            [5.53, 59, 0.66],
          ],
        ],
        [
          [
            [0, 47, 0.8],
            [1.01, 54, 0.61],
            [2.49, 59, 0.74],
            [4.03, 45, 0.64],
            [5.52, 57, 0.73],
          ],
          [
            [0.02, 66, 1.72, -75],
            [2.13, 64, 1.37],
            [4.17, 62, 1.99],
          ],
        ],
        [
          [
            [0, 50],
            [0.56, 57, 0.63],
            [1, 62, 0.75],
            [2.46, 64, 0.79],
            [3.02, 66, 0.83],
            [4.07, 69, 0.71],
            [5.51, 66, 0.62],
            [6, 64, 0.67],
          ],
        ],
        [
          [
            [0, 50],
            [1.58, 57, 0.62],
            [2.12, 62, 0.85],
            [4.62, 50, 0.58],
            [5.02, 74, 0.35],
          ],
          [[0.2, 62, 3.1, -58]],
        ],
      ],
    },
  ];

  const hz = (key) => 440 * Math.pow(2, (key - 69) / 12);
  const rand = (a, b) => a + Math.random() * (b - a);
  const smooth = (param, to, t, tau = 0.035) => param.setTargetAtTime(to, t, tau);
  let ctx, main, music, fx, bed, melody, stream, wind, noise, wave, ticker;
  const tones = new Map();
  let view = 0,
    bar = 0,
    next = 0,
    queue = [],
    foot = 0;
  let musicOn = true,
    effectsOn = true,
    sleepTimer;
  const recent = Object.create(null);

  function gain(dest, amount = 1) {
    const n = ctx.createGain();
    n.gain.value = amount;
    n.connect(dest);
    return n;
  }
  function filter(dest, type, freq, q) {
    const n = ctx.createBiquadFilter();
    n.type = type;
    n.frequency.value = freq;
    n.Q.value = q;
    n.connect(dest);
    return n;
  }
  function pan(dest, x) {
    if (!ctx.createStereoPanner || !x) return dest;
    const n = ctx.createStereoPanner();
    n.pan.value = x;
    n.connect(dest);
    return n;
  }
  function buffer(seconds, scale = 1) {
    const b = ctx.createBuffer(2, Math.ceil(ctx.sampleRate * seconds), ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const samples = b.getChannelData(c);
      for (let i = 0; i < samples.length; i++) samples[i] = scale * (2 * Math.random() - 1);
    }
    return b;
  }
  // 空谷的短回声。左右两侧的反射距离略有不同，高频在尾音中衰减得更快。
  function valley() {
    const b = buffer(2.45);
    for (let c = 0; c < 2; c++) {
      const s = b.getChannelData(c);
      let a = 0,
        d = 0;
      for (let j = 0; j < s.length; j++) {
        const t = j / b.sampleRate - 0.024;
        a += (s[j] - a) * 0.34;
        d += (a - d) * 0.12;
        s[j] = t < 0 ? 0 : (a * 0.44 + d * 0.56) * Math.min(1, t * 15) * Math.exp(-2.8 * t);
      }
      [0.038, 0.062, 0.097, 0.156].forEach((t, j) => {
        s[Math.floor(b.sampleRate * (t + 0.007 * c))] += [2, -1.5, 1, 0.75][j];
      });
    }
    const n = ctx.createConvolver();
    n.buffer = b;
    return n;
  }
  function vibrate(param, t, rate, depth, duration, fade = 0.35) {
    const lfo = ctx.createOscillator();
    lfo.frequency.value = rate;
    const amount = gain(param, 0);
    amount.gain.setValueAtTime(0, t);
    amount.gain.linearRampToValueAtTime(depth, t + fade);
    lfo.connect(amount);
    lfo.start(t);
    if (duration) lfo.stop(t + duration);
  }
  function wash(type, freq, q, rate) {
    const level = gain(bed, 0);
    const swell = gain(level, 0.82);
    vibrate(swell.gain, ctx.currentTime, rate, 0.18);
    const n = ctx.createBufferSource();
    n.buffer = noise;
    n.loop = true;
    n.playbackRate.value = rand(0.79, 1.12);
    n.connect(filter(swell, type, freq, q));
    n.start(ctx.currentTime, rand(0, 1));
    return level;
  }
  function build() {
    const limit = ctx.createDynamicsCompressor();
    limit.threshold.value = -12;
    limit.ratio.value = 5;
    limit.knee.value = 7;
    limit.attack.value = 0.006;
    limit.release.value = 0.23;
    limit.connect(ctx.destination);
    main = gain(filter(limit, 'highpass', 70, 0.64), 0);
    const room = valley();
    room.connect(gain(main, 0.33));
    const sum = gain(main);
    sum.connect(room);
    music = gain(sum, musicOn ? 1 : 0);
    fx = gain(sum, effectsOn ? 1 : 0);
    bed = gain(music, 0.69);

    // 箫的气流与音高分开处理。
    function shape(harmonics) {
      return ctx.createPeriodicWave(
        new Float32Array(harmonics.length + 1),
        new Float32Array([0, ...harmonics]),
      );
    }
    wave = {
      flute: shape([1, 0.19, 0.083, 0.034, 0.044, 0.016, 0.012, 0.005]),
    };
    noise = buffer(2.75);
    stream = wash('bandpass', 980, 0.57, 0.17);
    wind = wash('bandpass', 311, 0.91, 0.096);
    restart();
  }

  // 音量包络共用一个短起音及指数衰减，避免浏览器直接截断波形。
  function transient(dest, t, vol, attack, length) {
    const a = gain(dest, 0);
    a.gain.setValueAtTime(0, t);
    a.gain.linearRampToValueAtTime(vol, t + attack);
    a.gain.exponentialRampToValueAtTime(0.000025, t + length);
    return a;
  }
  function tone(dest, t, f, v, attack, length, shape, end, glide = 0.04) {
    const o = ctx.createOscillator();
    if (shape) o.setPeriodicWave(shape);
    o.frequency.setValueAtTime(f, t);
    if (end) smooth(o.frequency, end, t, glide);
    o.connect(transient(dest, t, v, attack, length));
    o.start(t);
    o.stop(t + length + 0.006);
  }
  function air(dest, t, f, q, v, attack, length, end) {
    const band = filter(transient(dest, t, v, attack, length), 'bandpass', f, q);
    if (end) smooth(band.frequency, end, t + attack, length * 0.19);
    const n = ctx.createBufferSource();
    n.buffer = noise;
    n.loop = true;
    n.connect(band);
    n.start(t, rand(0, 1.8));
    n.stop(t + length + 0.008);
  }

  // 拨弦合成。高次分音稍偏高且消散更快，拨弦位置和琴体共振决定每个音的色彩。
  // 只合成一次，同音复用。差分方程递推每个阻尼分音，不占用播放时的主线程。
  function stringBody(key) {
    if (tones.has(key)) return tones.get(key);
    const f = hz(key),
      sr = ctx.sampleRate;
    const len = Math.max(2.15, 3.98 - (key - 50) * 0.073);
    const b = ctx.createBuffer(1, Math.ceil(sr * len), sr);
    const s = b.getChannelData(0);
    const point = 0.087 + 0.022 * Math.sin(key * 0.57);
    const response = (x, center, w) => 1 / (1 + ((x - center) / w) ** 2);
    function ring(freq, amp, duration, phase) {
      const theta = (2 * Math.PI * freq) / sr;
      const r = Math.exp(-7.65 / (duration * sr)),
        a = 2 * r * Math.cos(theta),
        c = r * r;
      let prev = Math.sin(phase) * amp,
        older = (Math.sin(phase - theta) * amp) / r;
      const n = Math.min(s.length, Math.ceil(duration * sr));
      for (let i = 0; i < n; i++) {
        const v = a * prev - c * older;
        s[i] += v;
        older = prev;
        prev = v;
      }
    }
    for (let k = 1; k <= 26 && k * f < 6200; k++) {
      const fk = f * k * Math.sqrt(1 + 0.000071 * (k * k - 1));
      const body =
        0.72 +
        0.36 * response(fk, 184, 48) +
        0.39 * response(fk, 383, 86) +
        0.22 * response(fk, 820, 260);
      const pickup = Math.sin(Math.PI * k * point) / Math.sin(Math.PI * point);
      const excitation = (((0.83 * pickup) / k ** 1.08) * body) / (1 + (fk / 4490) ** 2);
      const life = len / (1 + 0.48 * (k - 1) ** 1.17);
      ring(fk, excitation, life, 0.42 * Math.sin(k * 0.82));
      // 第二个偏振方向稍滞后，留下极细的拍频。
      if (k <= 5) ring(fk * 1.0021, excitation * 0.22, life * 1.5, -0.5);
    }
    let peak = 0.001;
    for (let i = 0; i < s.length; i++) {
      s[i] *= Math.min(1, i / (sr * 0.0028), (s.length - i) / (sr * 0.056));
      peak = Math.max(peak, Math.abs(s[i]));
    }
    for (let i = 0; i < s.length; i++) s[i] /= peak;
    tones.set(key, b);
    return b;
  }
  function string(dest, t, key, volume, x = 0) {
    const out = pan(dest, x),
      s = ctx.createBufferSource();
    s.buffer = stringBody(key);
    s.playbackRate.setValueAtTime(1.024, t);
    smooth(s.playbackRate, 1, t, 0.024);
    if (key === 64 || key === 71) {
      smooth(s.playbackRate, 1.053, t + 0.16, 0.076);
      smooth(s.playbackRate, 1, t + 0.34, 0.053);
    }
    if (key > 57 && key < 72) {
      vibrate(s.playbackRate, t + 0.24, rand(4.4, 5.3), 0.0068, s.buffer.duration, 0.58);
    }
    s.connect(gain(out, 0.349 * volume));
    s.start(t);
    air(out, t, 2250, 1.42, 0.105 * volume, 0.001, 0.072, 480);
    tone(out, t, 151, 0.041 * volume, 0.002, 0.17, null, 124, 0.029);
  }
  function flute(t, key, len, bend = -29) {
    const dest = pan(melody, 0.24),
      f = hz(key);
    const env = gain(dest, 0);
    const vol = key > 68 ? 0.07 : 0.077;
    const attack = Math.min(len * 0.32, 0.21);
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(vol, t + attack);
    env.gain.linearRampToValueAtTime(vol * 0.77, t + len * 0.8);
    smooth(env.gain, 0, t + len * 0.86, 0.091);
    const o = ctx.createOscillator();
    o.setPeriodicWave(wave.flute);
    o.frequency.value = f;
    o.detune.setValueAtTime(bend, t);
    smooth(o.detune, 0, t, 0.081);
    smooth(o.detune, -23, t + len * 0.89, 0.13);
    vibrate(o.detune, t, rand(4.6, 5.1), 9, len + 0.78, 0.49);
    o.connect(env);
    o.start(t);
    o.stop(t + len + 0.78);
    // 竹管内的气流先于基音抵达。
    air(dest, t, 1550, 1.7, 0.047, attack * 0.55, len + 0.34, 2280);
    air(env, t, 2250, 0.7, 0.43, attack, len * 2.3);
  }
  function ripple(dest, t, amp, x) {
    const f = rand(540, 860);
    tone(pan(dest, x), t, f, amp, 0.004, 0.135, null, f * 1.41, 0.037);
  }
  function bird(t, x) {
    const dest = pan(melody, x);
    tone(dest, t, 1410, 0.011, 0.08, 0.32, null, 2020, 0.054);
    tone(dest, t + 0.17, 1830, 0.008, 0.055, 0.22, null, 1540, 0.069);
    tone(dest, t + 0.36, 1360, 0.009, 0.066, 0.29, null, 1870, 0.045);
  }

  // 仅预排半秒。离开页面不积攒事件，主线程短暂繁忙也不会补奏整排迟到的音符。
  function restart() {
    const v = score[view],
      t = ctx.currentTime;
    // 换景只淡出旧曲，不切断流水，也不会丢失点击音。
    if (melody) smooth(melody.gain, 0, t, 0.127);
    melody = gain(bed);
    bar = 0;
    next = t + 0.12;
    queue = [];
    smooth(stream.gain, v.stream * 0.34, t, 0.55);
    smooth(wind.gain, v.wind * 0.46, t, 0.79);
  }
  function schedule() {
    if (!ctx || ctx.state !== 'running' || !musicOn || document.hidden) return;
    const t = ctx.currentTime;
    const v = score[view],
      b = v.beat;
    if (next < t - 8 * b) restart();
    if (next < t + 0.58) {
      const [strings, flutes = []] = v.bars[bar % 8];
      const pos = next;
      function add(offset, fn) {
        queue.push([pos + offset * b, fn]);
      }
      for (const [at, key, weight = 1] of strings) {
        const delay = at ? rand(-0.013, 0.013) : 0;
        add(at + delay, (time) =>
          string(melody, time, key, weight * rand(0.84, 0.98), key < 58 ? -0.28 : -0.12),
        );
      }
      for (const [at, key, len, bend] of flutes) add(at, (time) => flute(time, key, len * b, bend));
      if (view < 2 && bar % 4 === 0) add(6.61, (time) => bird(time, bar % 8 ? 0.64 : -0.65));
      if (bar % 3 !== 1) {
        const x = rand(-0.75, 0.75);
        add(7.24, (time) => ripple(melody, time, 0.014, x));
        add(7.42, (time) => ripple(melody, time, 0.01, x - 0.16));
      }
      bar++;
      next += 8 * b;
      queue.sort((a, c) => a[0] - c[0]);
    }
    while (queue.length && queue[0][0] < t + 0.52) {
      const [time, fn] = queue.shift();
      if (time > t - 0.07) fn(Math.max(t + 0.003, time));
    }
  }

  // 拟音使用短噪声、木板共振和不等距分音，避免用同一种电子提示音表示所有动作。
  function wood(dest, t, f, v) {
    tone(dest, t, f * 1.13, v, 0.0019, 0.205, null, f, 0.011);
    tone(dest, t, f * 2.37, v * 0.47, 0.001, 0.103);
    air(dest, t, 930, 0.8, v * 1.54, 0.0016, 0.081, 560);
  }
  function crystal(dest, t, key, v) {
    const f = hz(key);
    tone(dest, t, f, v, 0.005, 1.41);
    tone(dest, t, f * 2.013, v * 0.37, 0.002, 0.67);
    tone(dest, t, f * 3.28, v * 0.13, 0.003, 0.35);
  }
  const gap = {
    tap: 0.048,
    step: 0.073,
    ice: 0.083,
    boat: 0.21,
    window: 0.175,
    snap: 0.071,
    win: 0.72,
    collect: 0.19,
    undo: 0.095,
    error: 0.24,
    start: 0.59,
    page: 0.14,
  };
  function play(name, variant = 0) {
    if (
      !ctx ||
      ctx.state === 'closed' ||
      document.hidden ||
      !effectsOn ||
      !Object.prototype.hasOwnProperty.call(gap, name)
    )
      return;
    const t = ctx.currentTime + 0.004;
    if (t - (recent[name] ?? -1) < gap[name]) return;
    recent[name] = t;
    const k = Number.isFinite(variant) ? Math.abs(Math.floor(variant)) : 0;
    const x = foot++ % 2 ? 0.093 : -0.093;
    const hand = pan(fx, x);
    switch (name) {
      case 'tap':
        wood(hand, t, 372 + 22 * (k % 3), 0.079);
        tone(hand, t, 745, 0.029, 0.003, 0.155);
        break;
      case 'step':
        air(hand, t, 430, 1, 0.18, 0.007, 0.171, 205);
        wood(hand, t + 0.011, rand(132, 163) + 6 * (k % 3), 0.073);
        air(hand, t + 0.036, 1880, 0.93, 0.041, 0.013, 0.124, 895);
        break;
      case 'ice':
        air(hand, t, 2960, 1.3, 0.078, 0.009, 0.19, 1170);
        wood(hand, t + 0.012, rand(235, 273), 0.051);
        crystal(hand, t + 0.014, [74, 76, 78, 81][k % 4], 0.036);
        tone(hand, t + 0.058, 1620, 0.014, 0.004, 0.143, null, 1070, 0.027);
        break;
      case 'boat':
        wood(hand, t, 143, 0.084);
        air(hand, t, 570, 0.73, 0.208, 0.091, 0.97, 270);
        air(hand, t + 0.055, 1690, 0.79, 0.081, 0.136, 0.94, 770);
        for (let j = 0; j < 5; j++)
          ripple(fx, t + 0.077 * j + rand(0.016, 0.059), 0.028 - j * 0.0033, -0.34 + 0.15 * j);
        break;
      case 'window':
        wood(hand, t, 219, 0.052);
        air(hand, t, 729, 1.53, 0.235, 0.034, 0.55, 344);
        air(hand, t + 0.066, 2890, 1.8, 0.077, 0.101, 0.58, 1240);
        tone(hand, t + 0.054, 312, 0.024, 0.056, 0.35, null, 207, 0.16);
        break;
      case 'snap':
        wood(hand, t, 246, 0.116);
        crystal(hand, t + 0.019, [69, 71, 74][k % 3], 0.058);
        air(hand, t + 0.023, 1430, 1.4, 0.077, 0.006, 0.22);
        break;
      case 'win':
        smooth(bed.gain, 0.32, t, 0.084);
        smooth(bed.gain, 0.69, t + 1.4, 0.56);
        [50, 57, 62, 66, 69, 74].forEach((key, j) => {
          const at = t + [0, 0.146, 0.282, 0.504, 0.716, 1.08][j];
          string(fx, at, key, 0.71 - 0.036 * j, -0.29 + 0.108 * j);
        });
        crystal(fx, t + 1.11, 78, 0.049);
        air(fx, t + 0.36, 1140, 0.94, 0.082, 0.64, 2.49, 1860);
        break;
      case 'collect':
        crystal(fx, t, 74, 0.106);
        crystal(fx, t + 0.139, 81, 0.073);
        ripple(fx, t + 0.263, 0.037, 0.17);
        break;
      case 'undo':
        air(hand, t, 1490, 0.87, 0.097, 0.029, 0.27, 493);
        crystal(hand, t, 69, 0.068);
        wood(hand, t + 0.117, 294, 0.095);
        break;
      case 'error':
        wood(hand, t, 208, 0.084);
        wood(hand, t + 0.11, 164, 0.068);
        break;
      case 'start':
        [57, 62, 69].forEach((key, j) => crystal(fx, t + [0, 0.174, 0.417][j], key, 0.073));
        air(fx, t, 612, 0.77, 0.131, 0.17, 0.83, 1220);
        break;
      case 'page':
        air(hand, t, 741, 0.8, 0.127, 0.039, 0.39, 1500);
        air(hand, t + 0.047, 2500, 1.3, 0.079, 0.079, 0.37, 570);
        wood(hand, t + 0.163, 198, 0.034);
        break;
    }
  }

  function sleep() {
    if (!ctx) return;
    clearInterval(ticker);
    clearTimeout(sleepTimer);
    smooth(main.gain, 0, ctx.currentTime, 0.008);
    sleepTimer = setTimeout(() => {
      if (ctx.state === 'running') ctx.suspend().catch(() => {});
    }, 65);
  }
  function wake() {
    if (!ctx || document.hidden || ctx.state === 'closed') return;
    clearTimeout(sleepTimer);
    sleepTimer = 0;
    if (ctx.state !== 'running') ctx.resume().catch(() => {});
    smooth(main.gain, 1, ctx.currentTime, 0.029);
    clearInterval(ticker);
    ticker = setInterval(schedule, 116);
    schedule();
  }
  function unlock() {
    try {
      if (!ctx) {
        const Audio = window.AudioContext || window.webkitAudioContext;
        if (!Audio) return;
        ctx = new Audio({ latencyHint: 'interactive' });
        build();
        // 在首次手势内触发一次极短静音，兼容需要直接 start() 的移动浏览器。
        const seed = ctx.createBufferSource();
        seed.buffer = ctx.createBuffer(1, 32, ctx.sampleRate);
        seed.connect(main);
        seed.start();
        wake();
      } else if (ctx.state !== 'running' || sleepTimer) wake();
    } catch (_) {
      // 禁用 Web Audio 的环境下，交互和谜题逻辑继续运行。
      if (ctx && ctx.state !== 'closed') ctx.close().catch(() => {});
      clearInterval(ticker);
      ctx = null;
      melody = null;
    }
  }
  function set(musicBool, fxBool) {
    const wasMusic = musicOn;
    musicOn = !!musicBool;
    effectsOn = !!fxBool;
    if (!ctx) return;
    const t = ctx.currentTime;
    smooth(music.gain, musicOn ? 1 : 0, t, 0.029);
    smooth(fx.gain, effectsOn ? 1 : 0, t, 0.012);
    if (!wasMusic && musicOn) {
      restart();
      schedule();
    }
  }
  function theme(index) {
    const i = Math.max(0, Math.min(3, index | 0));
    if (view === i) return;
    view = i;
    if (ctx) {
      restart();
      schedule();
    }
  }
  document.addEventListener('visibilitychange', () => (document.hidden ? sleep() : wake()));
  window.addEventListener('pagehide', sleep);
  window.addEventListener('pageshow', wake);
  window.Sound = { unlock, set, theme, play };
})();
