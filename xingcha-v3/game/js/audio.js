/* 星槎 · 程序化声音：古筝拨弦（Karplus-Strong）、箫、鼓、锣、钟、海浪 */
'use strict';
(function () {
  let ac = null, master = null, musicBus = null, sfxBus = null, ambBus = null, on = true;
  const cache = {};
  function init() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return; }
    try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    master = ac.createGain(); master.gain.value = .8; master.connect(ac.destination);
    const rev = ac.createConvolver(); rev.buffer = impulse(3.2, 2.6); const revG = ac.createGain(); revG.gain.value = .45; rev.connect(revG); revG.connect(master);
    musicBus = ac.createGain(); musicBus.gain.value = .55; musicBus.connect(master); musicBus.connect(rev);
    sfxBus = ac.createGain(); sfxBus.gain.value = .7; sfxBus.connect(master); sfxBus.connect(rev);
    ambBus = ac.createGain(); ambBus.gain.value = .0; ambBus.connect(master);
    startAmbient();
  }
  function impulse(sec, decay) {
    const n = ac.sampleRate * sec, b = ac.createBuffer(2, n, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, decay); }
    return b;
  }
  function ks(freq, dur, bright) {
    const key = freq.toFixed(1) + ':' + dur + ':' + bright; if (cache[key]) return cache[key];
    const sr = ac.sampleRate, n = Math.floor(sr * dur), b = ac.createBuffer(1, n, sr), d = b.getChannelData(0);
    const p = Math.max(2, Math.round(sr / freq)); const buf = new Float32Array(p);
    for (let i = 0; i < p; i++) buf[i] = (Math.random() * 2 - 1) * (i < p * .5 ? 1 : .6);
    let idx = 0, damp = .996 - (1 - (bright || .5)) * .004;
    for (let i = 0; i < n; i++) { const a = buf[idx], c = buf[(idx + 1) % p]; const v = (a + c) * .5 * damp; buf[idx] = v; d[i] = a; idx = (idx + 1) % p; }
    // 轻微起音
    for (let i = 0; i < 80 && i < n; i++) d[i] *= i / 80;
    return (cache[key] = b);
  }
  function out(bus, node, pan) { if (pan && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = pan; node.connect(p); p.connect(bus); } else node.connect(bus); }
  function pluck(freq, vol, when, pan, dur, bus) {
    if (!ac || !on) return; const s = ac.createBufferSource(); s.buffer = ks(freq, dur || 2.6, .6); const g = ac.createGain(); g.gain.value = vol || .3;
    s.connect(g); out(bus || sfxBus, g, pan); s.start(ac.currentTime + (when || 0));
    // 揉弦：轻微滑音
    s.playbackRate.setValueAtTime(1, ac.currentTime + (when || 0) + .25); s.playbackRate.linearRampToValueAtTime(1.012, ac.currentTime + (when || 0) + .6); s.playbackRate.linearRampToValueAtTime(1, ac.currentTime + (when || 0) + 1.0);
  }
  function tone(freq, dur, vol, type, when, bus, attack) {
    if (!ac || !on) return; const t0 = ac.currentTime + (when || 0);
    const o = ac.createOscillator(); o.type = type || 'sine'; o.frequency.value = freq;
    const lfo = ac.createOscillator(); lfo.frequency.value = 5; const lg = ac.createGain(); lg.gain.value = freq * .006; lfo.connect(lg); lg.connect(o.frequency); lfo.start(t0); lfo.stop(t0 + dur + .1);
    const g = ac.createGain(); g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(vol, t0 + (attack || .25)); g.gain.setValueAtTime(vol, t0 + dur * .7); g.gain.linearRampToValueAtTime(0, t0 + dur);
    const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq * 3;
    o.connect(f); f.connect(g); g.connect(bus || musicBus); o.start(t0); o.stop(t0 + dur + .05);
  }
  function noise(dur, vol, fType, fFreq, when, q, bus) {
    if (!ac || !on) return; const t0 = ac.currentTime + (when || 0); const n = ac.sampleRate * dur, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    const s = ac.createBufferSource(); s.buffer = b; const f = ac.createBiquadFilter(); f.type = fType || 'lowpass'; f.frequency.value = fFreq || 800; f.Q.value = q || 1;
    const g = ac.createGain(); g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(.0008, t0 + dur);
    s.connect(f); f.connect(g); g.connect(bus || sfxBus); s.start(t0);
  }
  // 五声音阶（D 宫）
  const BASE = 293.66, PENTA = [0, 2, 4, 7, 9];
  const note = (deg, oct) => BASE * Math.pow(2, (PENTA[((deg % 5) + 5) % 5] + 12 * (Math.floor(deg / 5) + (oct || 0))) / 12);
  const SFX = {
    step(i) { pluck(note(i % 5, 1), .05, 0, (Math.random() - .5) * .4, 1.2); },
    tap() { pluck(note(4, 1), .14, 0, 0, 1.5); },
    nope() { pluck(note(0, -1), .12); pluck(note(1, -1) * 1.06, .08, .05); },
    rotate() { noise(.9, .25, 'bandpass', 220, 0, 3); pluck(note(0, -1), .18, .1); pluck(note(3, -1), .14, .35); },
    slide() { noise(.7, .18, 'lowpass', 400); pluck(note(2, -1), .15, .2); },
    water() { noise(1.6, .25, 'lowpass', 600, 0, 1); noise(1.2, .1, 'bandpass', 1600, .3, 2); },
    drum() { if (!ac) return; const t0 = ac.currentTime; const o = ac.createOscillator(); o.frequency.setValueAtTime(120, t0); o.frequency.exponentialRampToValueAtTime(48, t0 + .35); const g = ac.createGain(); g.gain.setValueAtTime(.9, t0); g.gain.exponentialRampToValueAtTime(.001, t0 + .6); o.connect(g); g.connect(sfxBus); o.start(t0); o.stop(t0 + .7); noise(.15, .3, 'lowpass', 900); },
    gong() { if (!ac) return; [180, 271, 397, 523, 611].forEach((f, i) => tone(f, 3.2, .08 / (i + 1) * 2, 'sine', 0, sfxBus, .01)); noise(.5, .1, 'bandpass', 2500, 0, 2); },
    bell() { [1, 2.76, 5.4].forEach((m, i) => tone(note(0, 1) * m, 2.5, .05 / (i + 1), 'sine', 0, sfxBus, .005)); },
    chime() { [0, 2, 4].forEach((d, i) => pluck(note(d + 2, 1), .12, i * .09, 0, 2)); },
    solve() { [0, 1, 2, 4, 5, 7].forEach((d, i) => pluck(note(d, 0), .2, i * .12, (i - 3) * .12, 3)); tone(note(0, -1), 3, .05, 'sine', .2); },
    page() { noise(.4, .2, 'highpass', 2500); },
    light() { pluck(note(4, 1), .12); pluck(note(2, 2), .08, .12); },
    horn() { tone(note(0, -2), 2.6, .09, 'sawtooth', 0, sfxBus, .5); tone(note(4, -2), 2.2, .05, 'sawtooth', .15, sfxBus, .6); tone(note(0, -1), 2.0, .035, 'triangle', .3, sfxBus, .6); },
    clash() { noise(.25, .35, 'bandpass', 3200, 0, 3); noise(.4, .25, 'bandpass', 1800, .18, 4); noise(.8, .2, 'lowpass', 500, .05); },
    fire() { noise(2.2, .22, 'lowpass', 900, 0, 1); noise(1.6, .12, 'bandpass', 2400, .2, 1.5); },
  };
  /* 生成式配乐：古筝 + 箫，按卷换调式情绪 */
  let musicTimer = null, mood = { tempo: 1.6, density: .55, oct: 0, xiao: true, low: true };
  function startMusic(m) {
    mood = Object.assign({ tempo: 1.6, density: .55, oct: 0, xiao: true, low: true }, m || {});
    if (musicTimer) clearInterval(musicTimer);
    let deg = 2, bar = 0;
    const step = () => {
      if (!ac || !on) return;
      bar++;
      if (mood.low && bar % 4 === 1) { pluck(note(0, -2 + mood.oct), .22, 0, -.2, 4); pluck(note(3, -2 + mood.oct), .12, .05, -.2, 4); }
      const n = Math.random() < mood.density ? (Math.random() < .5 ? 2 : 1) : 0;
      for (let i = 0; i < n; i++) { deg += [-2, -1, -1, 1, 1, 2, 0][(Math.random() * 7) | 0]; deg = Math.max(-2, Math.min(9, deg)); pluck(note(deg, mood.oct), .13 + Math.random() * .06, i * mood.tempo * .5 + Math.random() * .05, (Math.random() - .5) * .6, 3, musicBus); }
      if (mood.xiao && bar % 8 === 5) { const d = deg + [0, 2, -1][(Math.random() * 3) | 0]; tone(note(d, mood.oct + 1), mood.tempo * 2.6, .035, 'sine', 0, musicBus, .5); noise(mood.tempo * 2, .012, 'bandpass', note(d, 2), 0, 6, musicBus); }
    };
    musicTimer = setInterval(step, mood.tempo * 1000);
  }
  let ambNode = null;
  function startAmbient() {
    const n = ac.sampleRate * 4, b = ac.createBuffer(2, n, ac.sampleRate);
    for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); let last = 0; for (let i = 0; i < n; i++) { last = last * .985 + (Math.random() * 2 - 1) * .015; d[i] = last * 4; } }
    const s = ac.createBufferSource(); s.buffer = b; s.loop = true;
    const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500;
    const g = ac.createGain(); g.gain.value = .5; const lfo = ac.createOscillator(); lfo.frequency.value = .09; const lg = ac.createGain(); lg.gain.value = .35; lfo.connect(lg); lg.connect(g.gain); lfo.start();
    s.connect(f); f.connect(g); g.connect(ambBus); s.start(); ambNode = { f, g };
  }
  function ambient(level, cutoff) { if (!ac) return; ambBus.gain.setTargetAtTime(level, ac.currentTime, 1.2); if (cutoff && ambNode) ambNode.f.frequency.setTargetAtTime(cutoff, ac.currentTime, 1); }
  function toggle() { on = !on; if (master) master.gain.setTargetAtTime(on ? .8 : 0, ac.currentTime, .2); return on; }
  window.AUD = { init, SFX, startMusic, ambient, toggle, get on() { return on; }, note, pluck };
})();
