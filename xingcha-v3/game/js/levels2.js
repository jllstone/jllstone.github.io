/* 星槎 · 卷一至卷终 */
'use strict';
(function () {
  const { K, css, shade, mixc, lerp, clamp, Cam, proj, Draw, poly } = ENG;
  const A = ART;
  const mat = (t, r, l, o) => Object.assign({ t, r, l }, o || {});
  const hid = (W, o) => W.prop(Object.assign({ type: 'handle' }, o));
  const NUM = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
  const groupNodes = (W, gid) => W.groups[gid].blocks.map(b => W.nodeOfBlock(b)).filter(Boolean).map(n => n.key);
  const ctxOf = () => ENG.getCtx();

  /* ================================================================
   * 卷一 · 候风 — 长乐太平港 · 天妃宫
   * 机关：天妃宫焚香 / 船头鸣锣 → 节气轮转一格（夏→秋→冬→春）
   * 船员只有在有路时才会自己走上船；船长等人齐、等东北风
   * ================================================================ */
  const SEASON = ['春', '夏', '秋', '冬'], WIND = ['风信不定', '西南风', '风信不定', '东北风'];
  LEVELS.push({
    id: 'houfeng', no: '一', title: '候风', sub: '永乐三年冬 · 福建长乐太平港', relation: '船长与船员',
    lead: '船队在长乐等风。把船员叫回船上，等冬天的东北风。',
    quote: { text: '自福建福州府长乐县五虎门开船，往西南行，好风十日可到。', src: '马欢《瀛涯胜览·占城国》' },
    notes: {
      real: ['长乐太平港是船队驻泊、候风之地；长乐冬季（十月至次年三月）盛行东北风，帆船借东北季风南下，自五虎门出洋。', '宣德六年（1431）郑和在长乐南山立《天妃灵应之记》碑，记历次下西洋，碑今存长乐郑和史迹陈列馆。', '人物：郑和与船员；建筑：天妃宫；器物：硬帆、号锣。'],
      fiction: ['「焚一炷香，转一个节气」是把漫长的候风压缩成可操作的规则，属艺术化处理。', '具体船员与对白为虚构。'],
    },
    mats: {
      ter: mat('#ece3cd', '#cdbf9f', '#a99a7c', { line: 'brick' }),
      rock: mat('#a7b9a6', '#7f9886', '#62796b', { line: 'none' }),
      wheel: mat('#e7d9b8', '#b8452f', '#8f3324', { top: 'tile' }),
      hub: mat('#e7d9b8', '#c9a24a', '#a8842e', { top: 'mark', mark: '#2f5d6b' }),
      pier: mat('#d3cfc0', '#a9a593', '#8c8877', { line: 'brick', top: 'tile' }),
      hull: mat('#c69a62', '#5e3d2a', '#4a2f21', { top: 'plank', line: 'plank' }),
      deck: mat('#c69a62', '#a8362a', '#86281f', { top: 'plank' }),
      step: mat('#ece3cd', '#cdbf9f', '#a99a7c'),
    },
    fog: { c: '#dfe6dc', top: 2.2, range: 3.5, max: .92 },
    cam: { x: 7.8, y: 2.3, z: 2, zoom: 20.5 },
    music: { tempo: 1.5, density: .55 },
    build(W, G) {
      W.group('wheel', { type: 'rot', axis: 'y', pivot: [4.5, 3.5, 2.5], state: 1 });
      W.group('ship', { type: 'slide', dir: [1, 0, 0], min: 0, max: 8, wrap: false });
      // 天妃宫台
      W.box(0, 2, 0, 3, 0, 0, { mat: 'ter', walk: false });
      W.box(0, 2, 0, 3, 1, 3, { mat: 'ter' });
      W.box(-1, -1, 0, 2, 0, 3, { mat: 'ter', walk: false });
      // 节气轮
      W.box(4, 4, 0, 2, 2, 2, { mat: 'rock', walk: false });
      W.add(4, 3, 2, { mat: 'hub', group: 'wheel' });
      W.add(3, 3, 2, { mat: 'wheel', group: 'wheel' });
      W.add(5, 3, 2, { mat: 'wheel', group: 'wheel' });
      W.add(4, 3, 3, { mat: 'wheel', group: 'wheel' });
      // 望海台（+z）、崖径（-z）
      W.box(4, 4, 0, 3, 4, 5, { mat: 'rock' }); W.box(3, 3, 0, 2, 5, 5, { mat: 'rock', walk: false });
      W.box(4, 4, 0, 3, -1, 0, { mat: 'rock' }); W.box(5, 5, 0, 3, -1, -1, { mat: 'rock' });
      // 东侧石阶下码头
      W.box(6, 6, 0, 3, 2, 2, { mat: 'ter' }); W.box(6, 6, 0, 2, 1, 1, { mat: 'ter', walk: false });
      W.box(7, 7, 0, 2, 2, 2, { mat: 'ter', walk: false }); W.box(8, 8, 0, 1, 2, 2, { mat: 'ter', walk: false });
      W.stairs(7, 3, 2, [-1, 0], { mat: 'step' }); W.stairs(8, 2, 2, [-1, 0], { mat: 'step' });
      W.box(9, 10, 0, 1, 1, 3, { mat: 'pier' });
      // 宝船
      W.box(11, 15, 0, 0, 1, 3, { mat: 'hull', group: 'ship', walk: false });
      W.box(11, 15, 1, 1, 1, 3, { mat: 'deck', group: 'ship' });

      G.sailAng = -.2; G.wind = 0;
      for (const [x, z, h] of [[12.3, 2.2, 2.8], [13.6, 2.0, 3.4], [14.7, 2.3, 2.6]]) W.prop({ kind: 'sail', group: 'ship', at: [x, 2, z], h, sw: 1.5, ang: () => G.sailAng, furl: () => G.flags.sail ? 0 : .55, wind: () => G.wind, c: '#c8553d', flag: h > 3 });
      A.shipShell(W, { group: 'ship', x0: 11, x1: 15, z0: 1, z1: 3, yb: 0, yd: 2, dir: 1, stern: false, lampOn: () => true });
      // 跳板：石码头与船舷之间的一道木跳板，岸船分明
      W.prop({ kind: 'custom', group: 'ship', at: [11, 2, 2], depthBias: .2, draw: (T) => { const c = ctxOf(); if (W.groups.ship.pos > .3) return; const q = [[10.75, 2.02, 1.65], [11.35, 2.02, 1.65], [11.35, 2.02, 2.35], [10.75, 2.02, 2.35]].map(p => Draw.pt(T, p)); poly(q, css('#8a6a44'), css('#4a3424', .8), Math.max(1, Cam.s * .02)); c.strokeStyle = css('#4a3424', .6); c.lineWidth = Math.max(.6, Cam.s * .012); for (let i = 1; i < 4; i++) { const a = Draw.pt(T, [10.75 + i * .15, 2.02, 1.65]), b = Draw.pt(T, [10.75 + i * .15, 2.02, 2.35]); c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); } } });
      // 船尾楼（船艏、木帮、浪花由 shipShell 统一绘制）
      W.prop({ kind: 'box', group: 'ship', a: [11.08, 2, 1.08], b: [11.92, 2.85, 1.92], m: A.M('#a8362a'), solid: [[11, 2, 1]] });
      W.prop({ kind: 'roof', group: 'ship', rect: [11.05, 1.05, 11.95, 1.95], y: 2.85, h: .35, c: '#3a3a3a', ov: .1, up: .05, depthBias: .6 });
      // 天妃宫
      W.prop({ kind: 'hall', rect: [0, 0, 3, 0.95], y: 4, h: 1.3, wall: '#b8452f', rc: '#3a3a3a', beam: '#2c5b55', rh: .8, roof2: true, depthBias: -1 });
      W.prop({ kind: 'text', at: [1.5, 5.15, 1], s: '天妃宫', size: .32, c: '#f3e3c3', depthBias: 2 });
      W.prop({ kind: 'pagoda', at: [-2.2, 0, 5.2], n: 7, w: 1, lh: .7, body: '#e9e0cc', rc: '#4b6b62', depthBias: -6 });
      W.prop({ kind: 'tree', at: [-0.5, 4, 3.6], s: 1.1 });
      W.prop({ kind: 'tree', at: [4.5, 4, 5.6], s: .9 });
      // 节气标
      W.prop({ kind: 'custom', at: [4.5, 4.2, 2.5], depthBias: 3, draw: (T, N, W2, t) => { const s = Draw.pt(q => q, [4.5, 5.6, 2.5]); const c = ctxOf(); const k = Cam.s; const st = W.groups.wheel.state; c.font = `${Math.round(k * .5)}px "STKaiti","Kaiti SC",serif`; c.textAlign = 'center'; c.fillStyle = css('#b8452f', .9); c.fillText(SEASON[Math.round(W.groups.wheel.pos) % 4], s[0], s[1]); c.font = `${Math.round(k * .22)}px "STKaiti","Kaiti SC",serif`; c.fillStyle = css('#3b2f25', .8); c.fillText(WIND[st], s[0], s[1] + k * .35); } });
      W.prop({ kind: 'flag', at: [2.8, 4, 1.2], h: 1.4, c: '#b8452f', dir: () => W.groups.wheel.state === 3 ? -1 : 1 });
      // 机关
      const nextS = () => SEASON[(W.groups.wheel.state + 1) % 4];
      hid(W, { hid: 'incense', kind: 'incense', at: [1.5, 4, 1.5], solid: [[1, 4, 1]], near: ['1,3,2', '2,3,1', '0,3,2'], on: () => true, label: '焚香', state: () => '转到' + nextS(), use: G => turn(G, '天妃宫里焚一炷香，节气轮转过一格——一个季节过去了。', [1.5, 4.6, 1.5]) });
      hid(W, { hid: 'gong', kind: 'gong', group: 'ship', at: [12.5, 2, 1.5], solid: [[12, 2, 1]], near: ['12,1,2', '13,1,1', '11,1,2'], label: '鸣锣', state: () => '转到' + nextS(), active: () => !G.flags.sail, use: G => { const h = W.props.find(p => p.hid === 'gong'); h.hit = G.t; AUD.SFX.gong(); return turn(G, '锣声传到天妃宫，庙祝焚香，又过了一个节气。', W.groups.ship.T([12.5, 2.6, 1.5])); } });
      // 香烟化作一缕青烟，飘向节气轮——看得见「焚香 → 转节气」
      G.smoke = null;
      W.prop({ kind: 'custom', at: [4.5, 6, 2.5], depthBias: 40, draw: (T, N, W2, t) => { const sm = G.smoke; if (!sm || t - sm.t > 2.2) return; const c = ctxOf(), k = Cam.s, f = (t - sm.t) / 2.2;
        const a = sm.from, b = [4.5, 4.3, 2.5], m = [(a[0] + b[0]) / 2, Math.max(a[1], b[1]) + 1.6, (a[2] + b[2]) / 2];
        const at = u => { const v = 1 - u; return [v * v * a[0] + 2 * v * u * m[0] + u * u * b[0], v * v * a[1] + 2 * v * u * m[1] + u * u * b[1], v * v * a[2] + 2 * v * u * m[2] + u * u * b[2]]; };
        for (let i = 0; i < 26; i++) { const u = i / 25; if (u > f * 1.4) break; const p = Draw.pt(x => x, at(u)); const al = (1 - Math.max(0, f - .6) / .4) * (.25 + .5 * Math.sin(u * Math.PI)); c.fillStyle = css(i % 3 ? '#e9e6dc' : '#bfe3d6', al); c.beginPath(); c.arc(p[0] + Math.sin(t * 3 + i) * k * .05, p[1], k * (.05 + .06 * Math.sin(u * Math.PI)), 0, Math.PI * 2); c.fill(); }
        if (f > .55) { const p = Draw.pt(x => x, b); A.glow(p[0], p[1], k * 1.4, '#ffe6a0', .5 * (1 - (f - .55) / .45)); } } });
      async function turn(G, msg, from) {
        G.smoke = { t: G.t, from }; await G.wait(.9);
        const st = W.groups.wheel.state;
        await W.setGroup('wheel', st + 1, 1.1);
        if (!G.flags.firstTurn) { G.flags.firstTurn = 1; await G.say('', msg); }
        G.toast(`${SEASON[W.groups.wheel.state]} · ${WIND[W.groups.wheel.state]}`);
      }
    },
    chars: [
      { id: 'p', kind: 'awang', at: '1,3,2' },
      { id: 'zh', kind: 'zhenghe', at: '0,3,1', face: 1 },
      { id: 'a', kind: 'sailor', at: '0,3,3', face: 1 },
      { id: 'b', kind: 'sailor', at: '4,3,5', face: -1 },
      { id: 'c', kind: 'sailor', at: '5,3,-1', face: -1 },
      { id: 'miao', kind: 'villager', at: '2,3,3', face: -1, blocker: false },
    ],
    bg(ctx, w, h, t, G) {
      const winter = G.world && G.world.groups.wheel.state === 3;
      A.sky(w, h, winter ? [[0, '#d9e2e4'], [.6, '#eef0ea'], [1, '#e3e6df']] : [[0, '#e3ead9'], [.55, '#f1ecd8'], [1, '#e4e6d8']]);
      A.disc(w * .22, h * .22, h * .05, '#f4e1b8', 3);
      A.mountains(w, h, { seed: 21, base: .46, amp: .26, top: '#5f8f9a', mid: '#88ae97', bottom: '#eef0e4', w: .2, dots: '#2f4f4a' });
      A.mist(w, h, h * .46, h * .07, '#f1f0e6', .85);
      A.mountains(w, h, { seed: 5, base: .6, amp: .14, top: '#3f6f78', mid: '#6d9b83', bottom: '#eef0e4', w: .26 });
      A.sea(w, h, h * .6, '#cfdcd2', '#b8cfc8', '#6f9a96', t * (winter ? 1.6 : .8), { rows: 12, la: .3 });
      [[.08, .62, .8], [.16, .64, 1], [.9, .63, .7]].forEach(([x, y, s]) => A.bgShip(w * x + Math.sin(t * .3 + x * 9) * 4, h * y, h * .04 * s, '#4a4038', '#b8452f', .5));
      A.birds(w, h, t, 6, '#3b3430', 7);
      for (let i = 0; i < 3; i++) A.cloud(((t * 8 + i * 520) % (w + 400)) - 200, h * (.12 + i * .07), (h / 900) * (.8 + i * .2), '#f6f2e6', .8);
    },
    fg(ctx, w, h, t, G) { A.motes(w, h, t, G.world.groups.wheel.state === 3 ? '#f6f1e0' : '#9fe0c4', 14, 12, true); if (G.wind > 0) { ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1.5; for (let i = 0; i < 14; i++) { const y = (i * 97 % h), x = ((t * 420 + i * 263) % (w + 300)) - 150; ctx.beginPath(); ctx.moveTo(w - x, y); ctx.quadraticCurveTo(w - x - 60, y + 10, w - x - 140, y + 4); ctx.stroke(); } } },
    async start(G) {
      await G.wait(.5);
      await G.say('', '长乐太平港。两万余人，百余艘宝船，泊在港里等风。');
      await G.say('郑和', '夏天刮西南风，船出不去。要等到冬天，东北风起。');
      await G.say('郑和', '船员散在山上各处。人不齐，我不开船。阿望，去把他们叫回来。');
      G.toast('望海台、崖径上各有一名船员');
    },
    objective: G => { if (G.flags.sail) return ''; const n = (G.flags.b ? 1 : 0) + (G.flags.c ? 1 : 0); const W = G.world; const on = id => G.chars[id].node && G.chars[id].node.b.group === 'ship';
      const crew = ['zh', 'a', 'b', 'c', 'p'].filter(on).length, st = W.groups.wheel.state; const tag = `｜船员 ${crew}/5 · 风信：${st === 3 ? '东北风 ✓' : '待冬 · 东北风'}`;
      if (n < 2) return `把山上的船员叫回来（${n}/2）` + tag; if (st !== 3) return `焚香或鸣锣，把节气从「${SEASON[st]}」转到「冬」` + tag; return (on('p') ? '人到齐了，就等扬帆' : '东北风起了——登上宝船') + tag; },
    goal: G => { const out = []; if (!G.flags.b) out.push('4,3,4'); if (!G.flags.c) out.push('4,3,0'); if (!out.length && G.world.groups.wheel.state === 3 && !(G.chars.p.node && G.chars.p.node.b.group === 'ship')) out.push('12,1,2'); return out; },
    triggers: [
      { id: 'callB', at: ['4,3,4'], run: async G => { G.chars.b.face = -1; await G.say('船员', '船长唤我们回船？这就去！'); G.chars.b.goal = '13,1,3'; G.flags.b = 1; } },
      { id: 'callC', at: ['4,3,0', '4,3,-1'], run: async G => { await G.say('船员', '我在崖上看潮。走，回船！'); G.chars.c.goal = '14,1,1'; G.flags.c = 1; } },
    ],
    update(G) {
      const W = G.world; const st = W.groups.wheel.state;
      if (!G.flags.zgo) { G.flags.zgo = 1; G.chars.zh.goal = '14,1,2'; G.chars.a.goal = '13,1,1'; G.chars.zh.noStairs = false; }
      const onShip = id => { const n = G.chars[id].node; return n && n.b.group === 'ship'; };
      if (!G.flags.sail && st === 3 && ['zh', 'a', 'b', 'c', 'p'].every(onShip) && !W.anyBusy() && !G.lock && !Object.values(G.chars).some(c => c.moving)) {
        G.flags.sail = 1;
        G.lockIn(async () => {
          AUD.SFX.horn(); G.toast('人齐 · 风正 —— 扬帆！');
          for (const k of ['14,1,2', '13,1,2', '15,1,2']) { const n = W.nodes.get(k); if (n) G.fx.push({ w: W.nodeWorld(n.b), t: G.t, dur: 2.4 }); }
          await G.wait(1.2);
          await G.say('郑和', '人齐了。东北风也来了。');
          const t0 = G.t; await G.until(G => { const k = Math.min(1, (G.t - t0) / 1.6); G.sailAng = lerp(-.2, -.95, ENG.ease(k)); G.wind = k; return k >= 1; });
          await G.say('', '冬，东北风起。宝船自太平港，出五虎门。');
          G.camTo({ x: 13, y: 2.4, z: 2, zoom: 17 }, 4);
          await G.setGroup('ship', 6, 5);
          G.complete();
        });
      }
    },
    solution: [['n', '4,3,4'], ['n', '1,3,2'], ['n', '4,3,0'], ['n', '1,3,3'], ['h', 'incense'], ['n', '13,1,2'], ['h', 'gong'], ['until', G => G.flags.sail]],
  });

  /* ================================================================
   * 卷二 · 牵星 — 大洋夜航
   * 机关：罗盘（转舵盘对「午」）、牵星板（升降几「指」）
   * 错视：牵星板升到四指，板顶与北辰星桥「看起来」相接，就能走过去
   * ================================================================ */
  LEVELS.push({
    id: 'qianxing', no: '二', title: '牵星', sub: '永乐年间 · 大洋夜航', relation: '师徒',
    lead: '夜里看不见山，只能看星。罗盘定方向，牵星板量星高。',
    inter: { img: 't1', text: '出了五虎门，船队驶入大洋——白天看山，夜里看星。' },
    quote: { text: '惟观日月升坠，以辨西东；星斗高低，度量远近。皆斫木为盘，书刻干支之字，浮针于水，指向行舟。', src: '巩珍《西洋番国志·自序》' },
    notes: {
      real: ['过洋牵星术：以十二块乌木牵星板（一指至十二指）量星高于海平线几「指」，推知船位南北；《郑和航海图》附四幅《过洋牵星图》。', '越往南行，北辰（北极星）越低，所以船队在南洋改量华盖、灯笼骨等星。', '水罗盘「斫木为盘，书刻干支之字，浮针于水」，针路记作「用某针」，「单午针」即正南。', '宣德六年《天妃灵应之记》碑载：险阻之时「即有神灯烛于帆樯」。'],
      fiction: ['林伯伤眼、阿望接手牵星为虚构情节。', '「星桥」是把牵星「对准」画成可以走的路，属游戏化的视觉隐喻；本卷读数为示意，非某一具体航段的实测值。'],
    },
    mats: {
      hull: mat('#8a6a48', '#3f2a1e', '#2f2018', { top: 'plank', line: 'plank' }),
      deck: mat('#a98557', '#6e2a20', '#55201a', { top: 'plank' }),
      castle: mat('#b58f60', '#7a2f24', '#5f251d', { line: 'plank' }),
      helm: mat('#c9a878', '#5e3d2a', '#4a2f21', { top: 'tile' }),
      helmc: mat('#d8c08a', '#c9a24a', '#a8842e', { top: 'mark', mark: '#b8452f' }),
      board: mat('#3b2c22', '#2a1f18', '#1f1712', { top: 'tile', edge: '#c9a24a' }),
      sky: mat('#2e4a6e', '#22385a', '#1a2c48', { edge: '#e8c86a', top: 'tile' }),
      sky2: mat('#3b5a6a', '#2a4656', '#1f3644', { edge: '#9fd4e0', top: 'tile' }),
    },
    fog: { c: '#16233a', top: 1.2, range: 3.4, max: .9 },
    cam: { x: 6.2, y: 3.6, z: 3, zoom: 22, sy: .5 },
    music: { tempo: 1.9, density: .45, oct: -1 },
    amb: .35, vig: '#05070c', vigA: .6, paper: .12, fadeC: '#0e1420',
    build(W, G) {
      W.group('helm', { type: 'rot', axis: 'y', pivot: [5.5, 1.5, 2.5], state: 2 });
      W.group('board', { type: 'slide', dir: [0, 1, 0], min: 1, max: 6, wrap: false, state: 1 });
      // 船尾甲板 + 舵楼
      W.box(0, 3, -1, 0, 0, 3, { mat: 'hull', walk: false });
      W.box(0, 3, 1, 1, 0, 3, { mat: 'deck' });
      W.box(0, 1, 2, 3, 0, 1, { mat: 'castle' });
      W.box(-1, -1, 0, 3, 0, 3, { mat: 'castle', walk: false });
      // 船首甲板
      W.box(7, 10, -1, 0, 0, 3, { mat: 'hull', walk: false });
      W.box(7, 10, 1, 1, 0, 3, { mat: 'deck' });
      W.box(11, 11, 0, 1, 1, 2, { mat: 'hull', walk: false });
      // 舵盘（L 形，转到「午」才同时接住船尾与牵星板）
      W.box(4, 6, -1, 0, 1, 3, { mat: 'hull', walk: false });
      W.add(5, 1, 2, { mat: 'helmc', group: 'helm' });
      W.add(4, 1, 2, { mat: 'helm', group: 'helm' });
      W.add(5, 1, 3, { mat: 'helm', group: 'helm' });
      // 牵星板（升降台）
      W.add(5, 0, 4, { mat: 'board', group: 'board', ill: true });
      W.add(5, -1, 4, { mat: 'board', group: 'board', walk: false });
      W.add(5, -2, 4, { mat: 'board', group: 'board', walk: false });
      // 北辰星桥（四指）
      for (const z of [7, 6, 5, 4]) W.add(9, 8, z, { mat: 'sky', ill: true });
      // 灯笼骨星桥（一指，风暴后出现）
      G.b2 = [9, 10, 11].map(x => W.add(9 + (x - 9), 4, 7, { mat: 'sky2', ill: true, hidden: true }));
      // 桅帆
      G.lamp = false;
      W.prop({ kind: 'sail', at: [8.6, 2, 1.6], h: 4.6, sw: 2, ang: () => -.85, furl: () => 0, wind: () => G.flags.storm ? .8 : .4, c: '#9c3b2c', lamp: () => G.lamp });
      W.prop({ kind: 'sail', at: [2.6, 2, 2.6], h: 3.2, sw: 1.6, ang: () => -.85, furl: () => 0, wind: () => .4, c: '#9c3b2c' });
      W.prop({ kind: 'lantern', at: [0.5, 4.6, 0.2], gc: '#ffcf6e' });
      W.prop({ kind: 'lantern', at: [10.6, 2.7, 0.2], gc: '#ffcf6e' });
      A.shipShell(W, { cols: [[0, 0, 3], [1, 0, 3], [2, 0, 3], [3, 0, 3], [4, 1, 3], [5, 1, 3], [6, 1, 3], [7, 0, 3], [8, 0, 3], [9, 0, 3], [10, 0, 3]], gaps: [4, 5, 6], yb: -1, yd: 2, dir: 1, stern: false, hc: '#4a3022', dk: '#a98557', rc: '#8a2e22', bellyC: '#0b1a2a', lampOn: () => true });
      // 牵星板刻度
      W.prop({ kind: 'custom', at: [6.2, 1, 4.2], depthBias: -2, draw: (T, N, W2, t) => {
        const c = ctxOf(), k = Cam.s; const a = Draw.pt(q => q, [6.1, 1, 4.6]), b = Draw.pt(q => q, [6.1, 7.4, 4.6]);
        c.strokeStyle = css('#c9a24a', .55); c.lineWidth = Math.max(1, k * .03); c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke();
        c.font = `${Math.round(k * .24)}px "STKaiti","Kaiti SC",serif`; c.textAlign = 'left';
        const want = G.flags.storm ? 1 : 4;
        for (let i = 1; i <= 6; i++) { const p = Draw.pt(q => q, [6.1, i + 1, 4.6]); const on = W.groups.board.state === i; c.fillStyle = css(on ? '#ffe7a6' : '#c9a24a', on ? 1 : .55); c.fillRect(p[0] - k * .08, p[1] - k * .01, k * .16, k * .03); c.fillText(NUM[i] + '指', p[0] + k * .14, p[1] + k * .08);
 }
      } });
      // 星
      W.prop({ kind: 'star', at: [9.5, 10, 4.5], label: '北辰', r: 1.6, depthBias: 4 });
      W.prop({ kind: 'star', at: [11.5, 5.8, 7.5], label: '灯笼骨', r: 1.3, c: '#bfe9f2', hidden: () => !G.flags.storm, depthBias: 4 });
      W.prop({ kind: 'custom', at: [6.5, 1, 4.5], depthBias: 30, draw: () => { // 舵盘针位
        const c = ctxOf(), k = Cam.s; const p = Draw.pt(q => q, [5.5, 2.15, 2.5]); const st = W.groups.helm.state;
        c.font = `${Math.round(k * .36)}px "STKaiti","Kaiti SC",serif`; c.textAlign = 'center'; c.fillStyle = css(st === 0 ? '#ffe7a6' : '#f0e6d0', .95); c.fillText(['午', '酉', '子', '卯'][Math.round(W.groups.helm.pos) % 4], p[0], p[1] - k * .55);
      } });
      hid(W, { hid: 'compass', kind: 'compass', at: [2.5, 2, 0.5], solid: [[2, 2, 0]], near: ['3,1,0', '2,1,1', '1,1,0'], label: '罗盘', state: () => ['午 · 正南', '酉 · 正西', '子 · 正北', '卯 · 正东'][W.groups.helm.state] , val: () => W.groups.helm.pos * Math.PI / 2, use: G => W.setGroup('helm', W.groups.helm.state + 1, .9) });
      hid(W, { hid: 'board', kind: 'wheel', group: 'board', at: [4.9, .62, 5.1], near: G => [K(5, W.groups.board.state, 4)], label: '牵星板', state: () => NUM[W.groups.board.state] + '指', spin: () => W.groups.board.pos * 1.4, noGlow: false,
        use: G => { const s = W.groups.board.state; return W.setGroup('board', s >= 6 ? 1 : s + 1, .8).then(() => G.toast(NUM[W.groups.board.state] + '指')); } });
    },
    chars: [
      { id: 'p', kind: 'awang', at: '2,1,2' },
      { id: 'lin', kind: 'linbo', at: '1,3,1', face: 1 },
      { id: 's1', kind: 'sailor', at: '9,1,2', face: -1, blocker: false },
    ],
    bg(ctx, w, h, t, G) {
      const st = G.flags.storm && !G.flags.calm;
      A.sky(w, h, st ? [[0, '#0b0f18'], [.6, '#1a2433'], [1, '#121a26']] : [[0, '#0d1626'], [.55, '#1c2c48'], [1, '#2a3a52']]);
      if (!st) { A.stars(w, h, 260, 3, t, '#f4e6b8', .75); }
      // 银河
      if (!st) { ctx.save(); ctx.globalAlpha = .17; const g = ctx.createLinearGradient(w * .2, 0, w * .8, h * .6); g.addColorStop(0, 'rgba(232,168,73,0)'); g.addColorStop(.5, 'rgba(240,196,110,1)'); g.addColorStop(1, 'rgba(232,168,73,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(w * .1, 0); ctx.lineTo(w * .35, 0); ctx.lineTo(w * .95, h * .7); ctx.lineTo(w * .7, h * .7); ctx.fill(); ctx.restore(); }
      A.sea(w, h, h * .66, st ? '#111b28' : '#16243a', '#0b121e', st ? '#5a7a8a' : '#c9a24a', t * (st ? 2.5 : .6), { rows: 14, la: st ? .3 : .28 });
      if (st && Math.sin(t * 1.7) > .985) { ctx.fillStyle = 'rgba(230,240,255,.35)'; ctx.fillRect(0, 0, w, h); }
    },
    fg(ctx, w, h, t, G) { if (G.flags.storm && !G.flags.calm) A.rain(w, h, t, .35); A.motes(w, h, t, '#f4e3b0', 12, 4, true);
      const want = G.flags.storm ? 1 : 4; // 「伸N指量星」提示画在最前层，不被牵星板与星桥遮挡
      if (G.flags.helmOk && !G.lock && G.world.groups.board.state !== want && !(G.flags.storm ? G.flags.calm : G.flags.aligned)) {
        const k = Cam.s, p = proj(6.1, want + 1, 4.6), hl = .75 + .25 * Math.sin(t * 3), x = p[0] + k * .5, y = p[1];
        ctx.font = `${Math.round(k * .26)}px "STKaiti","Kaiti SC",serif`; const txt = '← 伸' + NUM[want] + '指量星'; const tw = ctx.measureText(txt).width;
        ctx.fillStyle = 'rgba(10,16,30,.72)'; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x - k * .1, y - k * .32, k * .78 + tw, k * .58, k * .12) : ctx.rect(x - k * .1, y - k * .32, k * .78 + tw, k * .58); ctx.fill();
        ctx.strokeStyle = css('#c9a24a', .7 * hl); ctx.lineWidth = Math.max(1, k * .02); ctx.stroke();
        A.hand(x + k * .22, y - k * .02, k * .38, want, hl); ctx.fillStyle = css('#ffe7a6', .95 * hl); ctx.textAlign = 'left'; ctx.fillText(txt, x + k * .55, y + k * .08); } },
    async start(G) {
      await G.wait(.4);
      await G.say('', '入夜，船在大洋上。四望无山，只有星。');
      await G.say('林伯', '阿望，先对针。把罗盘转到「午」，船头才朝正南——针经上管这叫「单午针」。');
      G.toast('轻触罗盘，转动舵盘');
    },
    objective: G => { const W = G.world, bs = W.groups.board.state; if (G.triggered.denglong) return '';
      if (!G.flags.helmOk) return `转罗盘对准「午」｜现在：${['午 · 正南', '酉 · 正西', '子 · 正北', '卯 · 正东'][W.groups.helm.state]}`;
      if (!G.flags.storm) return (bs !== 4 ? '升牵星板至四指' : '走上星桥，去北辰') + `｜现在：${NUM[bs]}指`;
      return (bs !== 1 ? '降牵星板至一指' : '走向灯笼骨星') + `｜现在：${NUM[bs]}指（转轮：五 → 六 → 一）`; },
    goal: G => { const W = G.world, bs = W.groups.board.state, on = G.chars.p.node && G.chars.p.node.b.group === 'board';
      if (!G.flags.helmOk) return [];
      if (!G.flags.storm) return bs === 4 ? ['9,8,4'] : on ? [] : [K(5, bs, 4)];
      return bs === 1 ? ['11,4,7'] : on ? [] : [K(5, bs, 4)]; },
    update(G) {
      const W = G.world;
      if (!G.flags.helmOk && W.groups.helm.state === 0 && !W.anyBusy() && !G.lock) { G.flags.helmOk = 1; G.lockIn(async () => { await G.say('林伯', '船头朝南了。再去量星：伸直胳膊，用手指比星星有多高——四根手指高，就叫「四指」。'); await G.say('林伯', '把牵星板升到「四指」，星路就接上了。'); G.toast('登上牵星板，升到「四指」'); }); }
      if (!G.flags.aligned && W.groups.board.state === 4 && !W.anyBusy() && !G.lock && G.flags.helmOk) { G.flags.aligned = 1; G.lockIn(async () => { await G.say('', '板的下缘对着海平线，上缘正好托住北辰——四指，对上了。'); }); }
    },
    triggers: [
      { id: 'beichen', at: ['9,8,4'], run: async G => {
        await G.say('林伯', '北辰四指——船在正路上！');
        await G.wait(.4);
        G.flags.storm = 1; G.shake(14); AUD.ambient(.7, 900);
        await G.say('', '夜半，飓风骤起。');
        G.shake(10);
        await G.say('林伯', '啊——！浪打进眼里……我，看不清星了。');
        await G.say('林伯', '阿望，你来量。船往南走了这么久，北辰低下去了，现在只有一根手指高——「一指」。');
        await G.say('林伯', '把牵星板降到一指，再往南看——那几颗星，叫灯笼骨。');
        for (const b of G.b2) b.hidden = false; G.world.dirty = true;
        G.toast('回到牵星板，降到「一指」');
      } },
      { id: 'denglong', at: ['11,4,7'], run: async G => {
        await G.say('', '北辰一指，南边看见灯笼骨星——船到了哪里，量出来了。');
        G.lamp = true; AUD.SFX.bell();
        await G.say('', '桅杆顶上，亮起一盏灯。');
        G.flags.calm = 1; AUD.ambient(.3, 500);
        await G.say('林伯', '碑上写的「神灯烛于帆樯」，就是这盏灯……好孩子。往后，这块牵星板就是你的了。');
        await G.wait(.8); G.complete();
      } },
    ],
    solution: [['h', 'compass'], ['h', 'compass'], ['n', '5,1,4'], ['h', 'board'], ['h', 'board'], ['h', 'board'], ['n', '9,8,4'], ['until', G => G.flags.storm && !G.lock], ['n', '5,4,4'], ['h', 'board'], ['h', 'board'], ['h', 'board'], ['n', '11,4,7']],
  });

  /* ================================================================
   * 卷三 · 旧港 — 永乐五年 · 擒陈祖义
   * 机关：漏刻（潮：落/平/涨）、战鼓（闻鼓则进）、铜金（闻金则退）
   * 史：「民庶皆在木筏上盖屋居之，用桩缆拴系在岸，水长则筏浮」
   * ================================================================ */
  const TIDE = ['落潮', '平潮', '涨潮'];
  LEVELS.push({
    id: 'jiugang', no: '三', title: '旧港', sub: '永乐五年 · 旧港（今印尼巨港）', relation: '将军与士兵',
    lead: '海盗陈祖义诈降。看准潮水，击鼓进兵，鸣金退兵。',
    quote: { text: '其处水多地少……其余民庶皆在木筏上盖屋居之，用桩缆拴系在岸，水长则筏浮，不能淹没。', src: '马欢《瀛涯胜览·旧港国》' },
    notes: {
      real: ['旧港「水多地少」，百姓住在拴在桩上的木筏屋里，「水长则筏浮」——马欢亲见。', '永乐五年（1407）船队回程经旧港，海盗陈祖义诈降欲劫，施进卿报信，郑和设伏擒之，押解回京。', '「闻鼓则进，闻金则退」是中国古代军阵的基本号令。人物：陈祖义、施进卿；器物：战鼓、铜金、漏刻。'],
      fiction: ['阿望击鼓鸣金指挥军士的情节为虚构。', '登船遇伏、退回木筏、落潮脱离的战斗过程为游戏化编排。'],
    },
    mats: {
      shore: mat('#d9c7a0', '#b39a6e', '#8f7a52', { line: 'brick' }),
      hut: mat('#c7a77a', '#8a6844', '#6e5234', { line: 'plank', rim: false }),
      brick: mat('#c9876a', '#a8604a', '#874a38', { line: 'brick' }),
      raft: mat('#b8915e', '#8f6c42', '#73552f', { top: 'plank' }),
      pile: mat('#8f6c42', '#6b4f30', '#553e25', { line: 'plank' }),
      pirate: mat('#8a6a52', '#5a3a2e', '#46302a', { top: 'plank', line: 'plank' }),
    },
    fog: { c: '#e2c29a', top: -0.6, range: 2.6, max: .85 },
    cam: { x: 4.6, y: 1.4, z: 2, zoom: 19, sy: .5 },
    music: { tempo: 1.3, density: .6, oct: -1 },
    vig: '#2a1408',
    build(W, G) {
      G.tide = 0;
      W.group('tide', { type: 'slide', dir: [0, 1, 0], min: 0, max: 2, wrap: false });
      W.box(-1, 2, -1, 1, 0, 4, { mat: 'shore' });
      W.box(3, 5, 0, 0, 1, 3, { mat: 'raft', group: 'tide' });
      W.add(3, 1, 1, { mat: 'hut', group: 'tide', walk: false }); W.add(5, 1, 3, { mat: 'hut', group: 'tide', walk: false });
      W.box(6, 6, -1, 2, 2, 2, { mat: 'pile' });
      W.box(7, 9, -1, 1, 1, 3, { mat: 'pirate', walk: false }); W.box(7, 9, 2, 2, 1, 3, { mat: 'pirate' });
      A.shipShell(W, { x0: 7, x1: 9, z0: 1, z1: 3, yb: -1, yd: 3, dir: 1, stern: false, belly: false, hc: '#3a2a24', dk: '#8a6a52', rc: '#5a1f18', water: () => G.water.level, lampOn: () => !G.flags.fleet, tip: 1.1, tipH: .7, keel: .4 });
      G.water = W.water({ x0: 3, x1: 9, z0: 0, z1: 5, level: .5, target: .5, y0: -1, c: '#7f8f78', a: .6 });
      // 木筏屋（茅草顶）
      W.prop({ kind: 'roof', group: 'tide', rect: [3, 1, 4, 2], y: 2, h: .7, c: '#9a7a4a', ov: .12, depthBias: 1.2 });
      W.prop({ kind: 'roof', group: 'tide', rect: [5, 3, 6, 4], y: 2, h: .7, c: '#9a7a4a', ov: .12, depthBias: 1.2 });
      // 筏屋门窗
      for (const [x, z] of [[3, 1], [5, 3]]) W.prop({ kind: 'custom', group: 'tide', at: [x + 1, 1.5, z + .5], depthBias: 1, draw: (T) => { const q = [[x + 1.002, 1.05, z + .35], [x + 1.002, 1.05, z + .65], [x + 1.002, 1.6, z + .65], [x + 1.002, 1.6, z + .35]].map(p => Draw.pt(T, p)); poly(q, css('#3a2a1e', .85)); const w = [[x + .3, 1.35, z + 1.002], [x + .65, 1.35, z + 1.002], [x + .65, 1.65, z + 1.002], [x + .3, 1.65, z + 1.002]].map(p => Draw.pt(T, p)); poly(w, css('#f3d27a', .75)); } });
      for (const [x, z] of [[3, 0.9], [6, 0.9], [3, 4.1], [6, 4.1]]) W.prop({ kind: 'pillar', at: [x, -1, z], h: 4.2, w: .12, c: '#5a4128' });
      // 砖塔
      W.prop({ kind: 'pagoda', at: [-0.4, 2, 0.1], n: 4, w: .8, lh: .6, body: '#c9876a', rc: '#7a4a38', taper: .82, depthBias: -1 });
      W.prop({ kind: 'pagoda', at: [-3, 0, 4], n: 5, w: .9, lh: .7, body: '#c27a5e', rc: '#6a3e30', taper: .82, depthBias: -8 });
      W.prop({ kind: 'tree', at: [-0.6, 2, 4.4], s: 1.1, style: 'palm' });
      W.prop({ kind: 'tree', at: [1.6, 2, -0.6], s: .9, style: 'palm' });
      W.prop({ kind: 'sail', at: [8.5, 3, 2], h: 3, sw: 1.4, ang: () => -.9, furl: () => G.flags.fleet ? .95 : .3, c: '#3a3434', flag: true });
      // 火船：伏兵发动时从远处顺流逼近；落潮后贴着沉下去的木筏外侧漂走、扑空
      G.fire = 0; G.fireK = 0; G.driftK = 0; G.fleetK = 0;
      const FS = [{ a: [13.5, 0, 7.5], n: [10.5, 0, 4.6], d: [3.2, 0, 7.4] }, { a: [11, 0, -3.2], n: [8.2, 0, -0.6], d: [1.6, 0, -2.4] }];
      const fpos = f => { const e = ENG.ease(clamp(G.fireK, 0, 1)), e2 = ENG.ease(clamp(G.driftK, 0, 1)); const p = [0, 1, 2].map(i => lerp(lerp(f.a[i], f.n[i], e), f.d[i], e2)); p[1] = G.water.level; return p; };
      W.prop({ kind: 'custom', at: [9, 1, 5], depthBias: 3, draw: (T, N, W2, t) => { if (!G.fire) return; const c = ctxOf(), k = Cam.s; for (const f of FS) { const q = fpos(f); const p = Draw.pt(x => x, q); const al = G.fire * (1 - G.driftK * .7);
        c.fillStyle = css('#2a1d16', .9); c.beginPath(); c.moveTo(p[0] - k * .6, p[1] - k * .12); c.quadraticCurveTo(p[0], p[1] + k * .18, p[0] + k * .65, p[1] - k * .16); c.lineTo(p[0] + k * .5, p[1] + k * .02); c.lineTo(p[0] - k * .45, p[1] + k * .03); c.closePath(); c.fill();
        A.glow(p[0], p[1] - k * .4, k * 1.6 * al, '#ff7a2a', .75); for (let i = 0; i < 6; i++) { const ph = t * 6 + i; c.fillStyle = css(i % 2 ? '#ffb347' : '#ff5a1f', .8 * al); c.beginPath(); c.ellipse(p[0] + Math.sin(ph) * k * .2, p[1] - k * (.2 + (ph % 1.5) * .4), k * .12, k * .25, 0, 0, Math.PI * 2); c.fill(); }
        if (G.driftK > 0) { c.strokeStyle = css('#ffffff', .35 * (1 - G.driftK)); c.lineWidth = Math.max(1, k * .03); c.beginPath(); c.ellipse(p[0] + k * .5, p[1], k * .5, k * .12, 0, Math.PI, Math.PI * 2); c.stroke(); } } } });
      // 大明宝船合围（落潮后从远处驶入）
      W.prop({ kind: 'custom', at: [12, 1, 2], depthBias: 6, draw: (T, N, W2, t) => { if (!G.fleetK) return; const k = Cam.s, e = ENG.ease(clamp(G.fleetK, 0, 1));
        for (const [a, b, s2] of [[[17, 0, 8], [12.6, 0, 5.6], 1.25], [[15, 0, -5], [11.6, 0, -1.8], 1.1], [[19, 0, 2.5], [13.4, 0, 2.2], 1.4]]) { const q = [lerp(a[0], b[0], e), G.water.level, lerp(a[2], b[2], e)]; const p = Draw.pt(x => x, q); A.bgShip(p[0], p[1] + Math.sin(t * 1.4 + s2) * k * .03, k * s2, '#3a2a22', '#c8553d', Math.min(1, G.fleetK * 1.6)); A.glow(p[0] + k * s2 * .9, p[1] - k * s2 * .35, k * .6, '#ffcf6e', .5 * e); } } });
      // 火船逼近警示：伏兵发动后，贼船一侧的水面标出红色警戒
      W.prop({ kind: 'custom', at: [8, 1, 2], depthBias: -1.5, draw: (T, N, W2, t) => { if (!G.flags.ambush || G.flags.win) return; const a = .25 + .2 * Math.sin(t * 6); for (let x = 6; x <= 9; x++) for (let z = 0; z <= 4; z++) { if (x >= 7 && z >= 1 && z <= 3) continue; const L = G.water.level + .01; poly([[x, L, z], [x + 1, L, z], [x + 1, L, z + 1], [x, L, z + 1]].map(q => proj(q[0], q[1], q[2])), css('#d23a1f', a)); } } });
      hid(W, { hid: 'clock', kind: 'clock', at: [2.5, 2, 4.5], solid: [[2, 2, 4]], near: ['2,1,3', '1,1,4'], label: '漏刻', state: () => TIDE[G.tide], val: () => W.groups.tide.pos / 2,
        active: () => !(G.flags.ambush && !G.flags.back), hint: '将士还在贼船上！',
        use: G => { G.tide = (G.tide + 1) % 3; AUD.SFX.water(); G.water.target = .5 + G.tide; return W.setGroup('tide', G.tide, G.tide === 0 ? 1.8 : 1.6).then(() => G.toast(TIDE[G.tide])); } });
      hid(W, { hid: 'drum', kind: 'drum', at: [2.5, 2, 0.5], solid: [[2, 2, 0]], near: ['2,1,1', '1,1,0'], label: '击鼓', state: () => '进两步', use: G => { W.props.find(p => p.hid === 'drum').hit = G.t; AUD.SFX.drum(); return march(G, 1); } });
      hid(W, { hid: 'gong', kind: 'gong', at: [-0.5, 2, 0.5], solid: [[-1, 2, 0]], near: ['-1,1,1', '0,1,0'], label: '鸣金', state: () => '全军退', use: G => { W.props.find(p => p.hid === 'gong').hit = G.t; AUD.SFX.gong(); return march(G, -1); } });
      async function march(G, dir) { // 鼓：一通鼓进两步；金：一直退到不能再退
        const ids = ['s1', 's2', 's3'];
        for (let round = 0; round < (dir > 0 ? 2 : 12); round++) {
          let moved = false;
          const order = ids.slice().sort((a, b) => (G.chars[b].node.b.x - G.chars[a].node.b.x) * dir);
          const occ = new Set(Object.values(G.chars).map(o => o.node)); // 成列推进：前面的人走了，后面的人跟上
          for (const id of order) {
            const c = G.chars[id]; const n = c.node; const next = n.adj.find(e => e.n.b.z === n.b.z && e.n.b.x === n.b.x + dir);
            if (!next || occ.has(next.n)) continue;
            occ.delete(n); occ.add(next.n); c.face = dir; c._free = true; c.go([n, next.n]); moved = true;
          }
          if (!moved) { if (round === 0 && dir > 0) G.toast(G.tide === 0 ? '落潮了，木筏太低，过不去' : '前面高低不平——调一调潮位'); break; }
          if (round === 1 && dir > 0) AUD.SFX.drum();
          await G.until(G => !['s1', 's2', 's3'].some(i => G.chars[i].moving));
        }
        for (const id of ids) G.chars[id].face = 1;
      }
    },
    chars: [
      { id: 'p', kind: 'awang', at: '0,1,1' },
      { id: 's1', kind: 'soldier', at: '2,1,2' }, { id: 's2', kind: 'soldier', at: '1,1,2' }, { id: 's3', kind: 'soldier', at: '0,1,2' },
      { id: 'shi', kind: 'shi', at: '-1,1,4', face: 1 },
      { id: 'chen', kind: 'pirate', at: '9,2,2', face: -1 },
      { id: 'pr1', kind: 'pirate', at: '8,2,1', face: -1 },
      { id: 'pr2', kind: 'pirate', at: '8,2,3', face: -1 },
    ],
    bg(ctx, w, h, t, G) {
      A.sky(w, h, [[0, '#c9a6a0'], [.4, '#ecc49a'], [.62, '#f3d6a8'], [1, '#e8cfa8']]);
      A.disc(w * .7, h * .5, h * .09, '#f08a4b', 2.4);
      A.mountains(w, h, { seed: 31, base: .56, amp: .08, top: '#9b7a7a', mid: '#b99484', bottom: '#f0d6b0', w: .35 });
      A.sea(w, h, h * .58, '#d8b98e', '#b89a72', '#7a5a3a', t * .5, { rows: 12, la: .25 });
      [[.12, .6, .9], [.85, .61, .8], [.93, .62, 1]].forEach(([x, y, s]) => A.bgShip(w * x, h * y, h * .04 * s, '#3a2e2a', G.flags.fleet ? '#b8452f' : '#5a4a44', .55));
      A.birds(w, h, t, 4, '#3b2a20', 13);
    },
    fg(ctx, w, h, t, G) { A.motes(w, h, t, '#ffb070', G.fire ? 40 : 12, 15, true); if (G.fire) { ctx.fillStyle = `rgba(255,120,40,${.08 * G.fire})`; ctx.fillRect(0, 0, w, h); } },
    async start(G) {
      await G.wait(.4);
      await G.say('', '永乐五年，船队回程，泊旧港。海寇陈祖义遣人来降。');
      await G.say('施进卿', '小兄弟，陈祖义是诈降！他的船上藏着伏兵，今夜要劫营。');
      await G.say('郑和', '那便将计就计。阿望，你掌鼓金：闻鼓则进，闻金则退。');
      await G.say('施进卿', '木筏是拴在桩上的，潮来筏浮，潮落筏沉——看准了潮再进兵。');
      G.toast('漏刻改潮 · 击鼓进兵 · 鸣金退兵');
    },
    objective: G => { if (G.flags.win) return ''; if (G.flags.back) return '转漏刻到「落潮」，让木筏沉下去避开火船'; if (G.flags.ambush) return '有埋伏！鸣金，把将士撤回木筏';
      const xs = ['s1', 's2', 's3'].map(i => G.chars[i].node.b.x); const onRaft = xs.filter(x => x >= 3).length;
      return onRaft ? `潮涨筏高，才能接上贼船——击鼓继续进兵（${xs.filter(x => x >= 6).length}/3 已登船）` : '漏刻转到「平潮」，木筏与岸齐平，再击鼓进兵'; },
    update(G) {
      const W = G.world; const ids = ['s1', 's2', 's3'];
      const xs = ids.map(i => G.chars[i].node.b.x);
      if (!G.flags.ambush && xs.filter(x => x >= 6).length >= 3 && !G.lock && !ids.some(i => G.chars[i].moving)) {
        G.flags.ambush = 1;
        G.lockIn(async () => {
          await G.say('陈祖义', '哈哈哈，官军中计了！放火船！');
          AUD.SFX.fire(); const t0 = G.t; await G.until(G => { G.fire = Math.min(1, (G.t - t0) / 1.2); G.fireK = Math.min(1, (G.t - t0) / 2.2); return G.fireK >= 1; });
          G.shake(8);
          await G.battle('贼船伏兵尽出，火船顺流扑来！');
          await G.say('郑和', '鸣金！先把人撤回筏上！');
        });
      }
      if (G.flags.ambush && !G.flags.back && xs.every(x => x >= 3 && x <= 5) && !ids.some(i => G.chars[i].moving) && !G.lock) {
        G.flags.back = 1; G.lockIn(async () => { await G.say('施进卿', '人都回到筏上了！快——落潮，筏子沉下去，火就烧不过来！'); });
      }
      if (G.flags.back && !G.flags.win && G.tide === 0 && !W.anyBusy() && !G.lock) {
        G.flags.win = 1;
        G.lockIn(async () => {
          // 一拍：水落筏沉，火船从筏外漂过、扑空
          AUD.SFX.water(); const t0 = G.t; G.until(G => { G.driftK = Math.min(1, (G.t - t0) / 2.6); return G.driftK >= 1; });
          await G.camTo({ x: 6, y: 1.2, z: 2.6, zoom: 17 }, 1.4);
          await G.say('', '潮水一落，木筏跟着沉下去。火船从筏子外头漂过，扑了个空。');
          await G.until(G => G.driftK >= 1);
          // 二拍：大明宝船合围，贼船火灭降旗
          G.flags.fleet = 1; AUD.SFX.horn(); const t1 = G.t;
          await G.until(G => { G.fleetK = Math.min(1, (G.t - t1) / 2.4); G.fire = Math.max(0, 1 - (G.t - t1) / 2); return G.fleetK >= 1; });
          G.chars.chen.alpha = .6; G.chars.pr1.alpha = .6; G.chars.pr2.alpha = .6;
          await G.say('', '埋伏在外的大明宝船围了上来。贼船灭了火，降下了旗。');
          // 三拍：人物收束
          await G.say('施进卿', '火船扑空，贼首陈祖义已经就擒！旧港的木筏屋，一间也没烧着。');
          await G.say('郑和', '弟兄们，一个不少。');
          await G.wait(1); G.complete();
        });
      }
    },
    solution: [['h', 'clock'], ['h', 'drum'], ['h', 'drum'], ['h', 'clock'], ['h', 'drum'], ['h', 'drum'], ['until', G => G.flags.ambush && !G.lock], ['h', 'gong'], ['until', G => G.flags.back && !G.lock], ['h', 'clock'], ['until', G => G.flags.win]],
  });

  /* ================================================================
   * 卷四 · 锡兰山 — 永乐七年 · 布施锡兰山佛寺碑
   * 机关：三语碑转盘（立于转盘中央，人站上去会随之旋转）
   * ================================================================ */
  LEVELS.push({
    id: 'xilan', no: '四', title: '锡兰山', sub: '永乐七年 · 锡兰山（今斯里兰卡）', relation: '使者与异乡人',
    lead: '锡兰山的人信奉不同的神。把布施送到三处圣所。',
    inter: { img: 't2', text: '旧港风波过去，船队向西，驶向锡兰山。' },
    quote: { text: '左有佛寺，内有释迦佛混身侧卧……又有佛牙并活舍利子等物在堂。', src: '马欢《瀛涯胜览·锡兰国》' },
    notes: {
      real: ['「布施锡兰山佛寺碑」刻于永乐七年二月（1409），汉文、泰米尔文、波斯文三种文字，分别向佛陀、印度教神祇、伊斯兰圣贤致意布施；1911 年在加勒发现，今藏科伦坡国家博物馆。', '马欢《瀛涯胜览》记锡兰佛寺、佛牙、佛足迹与山顶「人脚迹」（今亚当峰）。', '人物：通事马欢（回族，「善通译番语」）；器物：三语碑、布施物。'],
      fiction: ['阿望把布施送到三处圣所的过程为虚构；三处建筑为示意，不对应某一座现存寺庙。', '为尊重宗教，圣所只作场景，不作可拆动的机关。'],
    },
    mats: {
      land: mat('#e6dcc0', '#c4b48e', '#a39270', { line: 'brick' }),
      grass: mat('#9fbf8e', '#7f9a6b', '#64805a', { line: 'none' }),
      hub: mat('#efe6d0', '#c9a24a', '#a8842e', { top: 'tile' }),
      core: mat('#e9dfc6', '#bfa676', '#9c875c'),
      path: mat('#ede4cc', '#cfbf9a', '#ad9c78'),
    },
    fog: { c: '#d4e4d6', top: 0.8, range: 3, max: .9 },
    cam: { x: 5.6, y: 1.8, z: 5, zoom: 21 },
    music: { tempo: 1.6, density: .5 },
    build(W, G) {
      W.group('hub', { type: 'rot', axis: 'y', pivot: [5.5, 1.5, 5.5], state: 0 });
      // 码头（西）
      W.box(0, 2, -1, 1, 4, 6, { mat: 'land' }); W.box(3, 3, -1, 1, 5, 5, { mat: 'land' });
      // 转盘：八格环少两角之外的两中格（只保留西、南两中格）
      for (const [x, z] of [[4, 4], [6, 4], [6, 6], [4, 6], [4, 5], [5, 6]]) W.add(x, 1, z, { mat: 'hub', group: 'hub' });
      W.add(5, 1, 5, { mat: 'core', group: 'hub', walk: false });
      W.box(4, 6, -1, 0, 4, 6, { mat: 'land', walk: false });
      // 北：佛寺
      W.box(5, 5, -1, 1, 2, 3, { mat: 'path' }); W.box(4, 7, -1, 1, -1, 1, { mat: 'grass' });
      // 东：清真小寺
      W.box(7, 8, -1, 1, 5, 5, { mat: 'path' }); W.box(9, 11, -1, 1, 4, 7, { mat: 'grass' });
      // 南：神庙
      W.box(5, 5, -1, 1, 7, 8, { mat: 'path' }); W.box(4, 7, -1, 1, 9, 11, { mat: 'grass' });
      W.prop({ kind: 'stupa', at: [5.5, 2, -0.3], r: 1.1, depthBias: -2 });
      W.prop({ kind: 'dome', at: [10.6, 2, 5.5], r: .7, c: '#efe9da' });
      W.prop({ kind: 'box', a: [10.1, 2, 5], b: [11.1, 2.7, 6], c: '#e3dccb' });
      W.prop({ kind: 'gopuram', at: [5.5, 2, 10.8], w: 1.6, d: .8, n: 5 });
      for (const [x, z, s] of [[3.5, 0, 1.2], [8, 0.2, 1], [11.5, 3.6, 1.1], [3.4, 10.5, 1], [8.2, 10.8, 1.2], [0.5, 3.6, .9]]) W.prop({ kind: 'tree', at: [x, 2, z], s, style: 'palm' });
      // 三语碑（随转盘旋转）
      W.prop({ kind: 'custom', group: 'hub', at: [5.5, 2, 5.5], depthBias: .6, draw: (T, N, W2, t) => {
        const c = ctxOf(); const w = .42, d = .16, y0 = 2, h = 1.5;
        Draw.box(T, N, 5.5 - w, y0, 5.5 - d, 5.5 + w, y0 + h, 5.5 + d, A.M('#5d6b68'), W);
        const lit = G.lit || {};
        const faces = [ // 面：法线、文字、颜色
          { n: [0, 0, 1], k: 'han', col: '#f3d27a' }, { n: [1, 0, 0], k: 'tamil', col: '#f3d27a' }, { n: [0, 0, -1], k: 'persian', col: '#f3d27a' }, { n: [-1, 0, 0], k: 'blank' }];
        for (const f of faces) {
          const wn = N(f.n); if (wn[0] + wn[1] + wn[2] < .05 || f.k === 'blank') continue;
          const on = lit[f.k]; c.strokeStyle = css(on ? f.col : '#e8dcc0', on ? .95 : .55); c.lineWidth = Math.max(1, Cam.s * .025);
          const P = (u, v) => { // u 横 -1..1, v 0..1
            const off = f.n[2] !== 0 ? [u * w * .8 * f.n[2], 0, d * f.n[2] + .002 * f.n[2]] : [d * f.n[0] + .002 * f.n[0], 0, -u * w * .8 * f.n[0]];
            return Draw.pt(T, [5.5 + off[0], y0 + .15 + v * (h - .3), 5.5 + off[2]]);
          };
          if (f.k === 'han') { for (let i = 0; i < 5; i++) { const u = -.8 + i * .4; c.setLineDash([Cam.s * .05, Cam.s * .03]); const a = P(u, .95), b = P(u, .05); c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); } c.setLineDash([]); }
          else if (f.k === 'tamil') { for (let i = 0; i < 6; i++) { const v = .9 - i * .15; c.beginPath(); for (let j = 0; j <= 10; j++) { const u = -.8 + j * .16; const p = P(u, v + Math.sin(j * 2.1) * .03); j ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); } c.stroke(); } }
          else { for (let i = 0; i < 5; i++) { const v = .85 - i * .17; c.beginPath(); for (let j = 0; j <= 10; j++) { const u = .8 - j * .16; const p = P(u, v - Math.abs(Math.sin(j * 1.3)) * .05); j ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]); } c.stroke(); } }
          if (on) { const p = P(0, .5); A.glow(p[0], p[1], Cam.s * .9, '#ffd98a', .35); }
        }
        // 点亮时浮现一句释义
        const tip = G.steleTip; if (tip && t - tip.t < 4) { const f = (t - tip.t) / 4, p = Draw.pt(T, [5.5, y0 + h + .5 + f * .4, 5.5]); c.save(); c.globalAlpha = f < .15 ? f / .15 : f > .75 ? (1 - f) / .25 : 1; c.font = `${Math.round(Cam.s * .3)}px "STKaiti","Kaiti SC",serif`; c.textAlign = 'center'; c.lineWidth = Math.max(2, Cam.s * .06); c.strokeStyle = 'rgba(40,32,24,.75)'; c.strokeText(tip.s, p[0], p[1]); c.fillStyle = '#ffe9b0'; c.fillText(tip.s, p[0], p[1]); c.restore(); }
      } });
      hid(W, { hid: 'stele', kind: 'dial', flat: true, r: .3, group: 'hub', at: [5.5, 2.01, 6.5], near: G => groupNodes(W, 'hub'), far: '须站上碑台转动', label: '转碑', state: () => '带人转向', spin: () => W.groups.hub.pos * 1.6, use: G => W.setGroup('hub', W.groups.hub.state + 1, 1.1) });
    },
    chars: [
      { id: 'p', kind: 'awang', at: '2,1,5', extra: { carry: '#b8452f' } },
      { id: 'ma', kind: 'mahuan', at: '1,1,4', face: 1 },
      { id: 'monk', kind: 'monk', at: '5,1,0', face: 1 },
      { id: 'priest', kind: 'persian', at: '10,1,5', face: -1 },
      { id: 'tamil', kind: 'tamil', at: '5,1,10', face: -1 },
    ],
    bg(ctx, w, h, t) {
      A.sky(w, h, [[0, '#cfe3dc'], [.5, '#eaf0dc'], [1, '#dfe8d4']]);
      // 亚当峰
      ctx.fillStyle = css('#7fa6a0'); ctx.beginPath(); ctx.moveTo(w * .55, h * .58); ctx.quadraticCurveTo(w * .72, h * .2, w * .76, h * .16); ctx.quadraticCurveTo(w * .8, h * .2, w * .98, h * .58); ctx.fill();
      A.mountains(w, h, { seed: 44, base: .58, amp: .14, top: '#6f9a8c', mid: '#8fb59a', bottom: '#eef2e2', w: .24, dots: '#2f5a4a' });
      A.mist(w, h, h * .56, h * .06, '#eef4e8', .85);
      A.sea(w, h, h * .6, '#bfdcd4', '#9fc6c0', '#5f9a94', t * .6, { rows: 12, la: .3 });
      A.bgShip(w * .1, h * .63, h * .045, '#4a4038', '#b8452f', .55);
      A.birds(w, h, t, 5, '#2f3a30', 17);
    },
    fg(ctx, w, h, t) { A.motes(w, h, t * .6, '#f2b6c6', 16, 18, false); A.motes(w, h, t, '#fffbe8', 8, 19, true); },
    async start(G) {
      G.lit = {};
      await G.wait(.4);
      await G.say('', '永乐七年，船队到锡兰山。奉旨布施：金银、纻丝、宝幡、香炉、灯烛。');
      await G.say('马欢', '锡兰山的人，敬佛的、敬天神的、奉真主的都有。碑上刻三种字，汉文、泰米尔文、波斯文。');
      await G.say('马欢', '同一份敬意，要用三种话说。阿望，把布施送到三处去。');
      G.toast('站上碑台，轻触转碑');
    },
    objective: G => { const n = Object.keys(G.lit || {}).length; if (n >= 3) return ''; return `把布施送到三处圣所（${n}/3）——站上碑台可转向`; },
    goal: G => { const L2 = G.lit || {}, o = []; if (!L2.han) o.push('5,1,1'); if (!L2.persian) o.push('9,1,5'); if (!L2.tamil) o.push('5,1,9'); return o; },
    triggers: [
      { id: 'monk', at: ['5,1,1', '5,1,0'], run: async G => { G.lit.han = 1; G.steleTip = { s: '汉文 · 礼敬佛陀', t: G.t }; AUD.SFX.chime(); await G.say('僧人', '远客渡海而来，以香花供佛。善哉。'); await G.say('', '碑上，汉文那一面亮了。'); await check(G); } },
      { id: 'priest', at: ['9,1,5'], run: async G => { G.lit.persian = 1; G.steleTip = { s: '波斯文 · 颂赞真主', t: G.t }; AUD.SFX.chime(); await G.say('波斯商人', '赞美归于真主。中国的船，带来了和平的礼物。'); await G.say('', '碑上，波斯文那一面亮了。'); await check(G); } },
      { id: 'tamil', at: ['5,1,9', '5,1,10'], run: async G => { G.lit.tamil = 1; G.steleTip = { s: '泰米尔文 · 敬奉天神', t: G.t }; AUD.SFX.chime(); await G.say('婆罗门', '愿神护佑远航的人。'); await G.say('', '碑上，泰米尔文那一面亮了。'); await check(G); } },
    ],
    solution: [['n', '4,1,5'], ['n', '5,1,9'], ['n', '4,1,5'], ['h', 'stele'], ['n', '5,1,1'], ['n', '5,1,4'], ['h', 'stele'], ['n', '9,1,5'], ['until', G => G.done]],
  });
  async function check(G) {
    if (Object.keys(G.lit).length < 3) return;
    G.chars.p.extra = null;
    await G.camTo({ x: 5.5, y: 2.2, z: 5.5, zoom: 12 }, 1.4);
    AUD.SFX.solve();
    await G.say('马欢', '三种字，三种人。说的是一件事：远方来的朋友，带着敬意。');
    await G.say('', '这块碑，在锡兰山立了五百年。一九一一年，人们在加勒港重新找到了它。');
    await G.wait(.5); G.complete();
  }

  /* ================================================================
   * 卷五 · 古里 — 宣德八年 · 碑亭
   * 机关：升降台（郑和走不了台阶）、吊桥（绕 z 轴放下）
   * 郑和跟随阿望；阿望能走台阶，郑和不能
   * ================================================================ */
  LEVELS.push({
    id: 'guli', no: '五', title: '古里', sub: '宣德八年 · 古里（今印度卡利卡特）', relation: '亲子',
    lead: '郑和老了，走不动台阶。陪他去看二十六年前立的碑。',
    quote: { text: '其国去中国十万余里，民物咸若，熙皞同风，刻石于兹，永示万世。', src: '永乐五年古里碑文，见马欢《瀛涯胜览·古里国》' },
    notes: {
      real: ['永乐五年（1407）郑和在古里「起建碑庭，立石」，碑文即本卷卷首所引。', '郑和之父马哈只曾朝觐天方，郑和于永乐三年请李至刚撰《故马公墓志铭》，碑存云南晋宁。', '宣德年间第七次下西洋，太监洪保在古里选派通事等七人随当地船往天方，「往回一年……并画天堂图真本回京」（《瀛涯胜览·天方国》）。', '郑和于第七次下西洋返航途中去世，通说卒于古里一带（另有卒于南京说）。'],
      fiction: ['郑和在碑亭忆父、马哈只的身影出现，为虚构的抒情段落。', '派遣七人的是洪保，本卷让郑和亲送，属艺术化合并。'],
    },
    mats: {
      sand: mat('#efdcb4', '#d4bc8c', '#b49c6c', { line: 'none' }),
      hill: mat('#d9b98a', '#b08a5a', '#8d6a42', { line: 'brick' }),
      lift: mat('#c9a878', '#7a4a2a', '#5e3820', { top: 'plank', edge: '#c9a24a' }),
      bridge: mat('#d6c29a', '#9c7a4e', '#7d5f3a', { top: 'plank' }),
      step: mat('#e6cfa2', '#c4a878', '#a38a5c'),
      pav: mat('#efe4cc', '#c9b48a', '#a8946a', { top: 'tile' }),
      hull: mat('#c69a62', '#5e3d2a', '#4a2f21', { top: 'plank', line: 'plank' }),
      deck: mat('#c69a62', '#a8362a', '#86281f', { top: 'plank' }),
    },
    fog: { c: '#f2c79a', top: 1, range: 3.4, max: .92 },
    cam: { x: 5.4, y: 2.2, z: 1.8, zoom: 21 },
    music: { tempo: 2.0, density: .4, oct: 0 },
    vig: '#3a1a0a',
    build(W, G) {
      W.group('lift', { type: 'slide', dir: [0, 1, 0], min: 0, max: 3, wrap: false, state: 3 });
      W.group('draw', { type: 'rot', axis: 'z', pivot: [8.5, 3.5, 1.5], state: 0 });
      // 海滩 + 船
      W.box(0, 3, -1, 0, 0, 4, { mat: 'sand' });
      W.box(-3, -1, -1, -1, 1, 3, { mat: 'hull', walk: false }); W.box(-3, -1, 0, 0, 1, 3, { mat: 'deck' });
      // 台阶（只有阿望能走）
      W.stairs(4, 1, 3, [1, 0], { mat: 'step' }); W.stairs(5, 2, 3, [1, 0], { mat: 'step' }); W.stairs(6, 3, 3, [1, 0], { mat: 'step' });
      W.box(4, 4, 0, 0, 3, 3, { mat: 'hill', walk: false }); W.box(5, 5, 0, 1, 3, 3, { mat: 'hill', walk: false }); W.box(6, 6, 0, 2, 3, 3, { mat: 'hill', walk: false });
      // 山台
      W.box(6, 7, -1, 3, 0, 2, { mat: 'hill' }); W.box(7, 7, -1, 3, 3, 3, { mat: 'hill' });
      W.box(4, 5, -1, -1, 0, 2, { mat: 'sand', walk: false });
      // 台阶前的沙道 + 升降台（挪到台阶前方，人站上去不再被台阶挡住）
      W.box(4, 6, -1, 0, 4, 4, { mat: 'sand' });
      W.add(7, 0, 4, { mat: 'lift', group: 'lift' });
      W.box(7, 7, -1, -1, 4, 4, { mat: 'sand', walk: false });
      // 升降架：两根立柱 + 顶梁滑轮；一根绳从台阶下的绞盘拉到滑轮
      for (const z of [4.08, 4.92]) W.prop({ kind: 'pillar', at: [7.94, 0, z], h: 4.7, w: .1, c: '#6b4a2e', depthBias: .6 });
      W.prop({ kind: 'custom', at: [7.94, 4.7, 4.5], depthBias: .65, draw: () => { const c = ctxOf(), a = Draw.pt(x => x, [7.94, 4.72, 4.0]), b = Draw.pt(x => x, [7.94, 4.72, 5.0]); c.strokeStyle = '#5a3a22'; c.lineWidth = Math.max(2, Cam.s * .09); c.lineCap = 'round'; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); c.lineCap = 'butt'; } });
      W.prop({ kind: 'custom', at: [7.5, 4.7, 4.5], depthBias: .7, draw: (T, N, W2, t) => { const c = ctxOf(), k = Cam.s; const pu = Draw.pt(x => x, [7.94, 4.72, 4.5]), dr = Draw.pt(x => x, [2.5, 1.32, 4.5]), lf = Draw.pt(x => x, [7.5, W.groups.lift.pos + 1.02, 4.5]);
        c.strokeStyle = '#3a2a1e'; c.lineWidth = Math.max(1, k * .025); c.beginPath(); c.moveTo(dr[0], dr[1]); c.lineTo(pu[0], pu[1]); c.lineTo(lf[0], lf[1]); c.stroke();
        c.fillStyle = '#c9a24a'; c.beginPath(); c.arc(pu[0], pu[1], k * .09, 0, Math.PI * 2); c.fill(); c.fillStyle = '#3a2a1e'; c.beginPath(); c.arc(pu[0], pu[1], k * .035, 0, Math.PI * 2); c.fill(); } });
      // 吊桥（立起 → 放下）
      W.add(8, 3, 1, { mat: 'bridge', group: 'draw' }); W.add(8, 4, 1, { mat: 'bridge', group: 'draw' }); W.add(8, 5, 1, { mat: 'bridge', group: 'draw' });
      W.box(8, 8, -1, 2, 1, 1, { mat: 'hill', walk: false });
      // 碑亭台
      W.box(11, 13, -1, 3, 0, 2, { mat: 'hill' });
      W.prop({ kind: 'hall', rect: [11.95, -0.05, 13.95, 1.95], y: 4, h: 1.6, rc: '#7a3a2a', beam: '#2c5b55', rh: .8, depthBias: -1 });
      // 碑立在亭内后侧，郑和站在碑前正中
      W.prop({ kind: 'stele', at: [12.95, 4, .55], w: .7, h: 1.3, c: '#6b6458', lines: 5, depthBias: -.5 });
      W.prop({ kind: 'gopuram', at: [10.5, 0, -2.5], w: 1.8, d: 1, n: 6, depthBias: -6 });
      for (const [x, y, z, s] of [[0.2, 1, 4.6, 1.2], [2.6, 1, -0.4, 1], [7.4, 4, -0.4, 1.1], [11.1, 4, -0.7, 1.1], [-0.4, 1, 1.2, .9]]) W.prop({ kind: 'tree', at: [x, y, z], s, style: 'palm' });
      W.prop({ kind: 'sail', at: [-2, 1, 2], h: 3, sw: 1.4, ang: () => -.85, furl: () => .5, c: '#c8553d', flag: true });
      A.shipShell(W, { x0: -3, x1: -1, z0: 1, z1: 3, yb: -1, yd: 1, dir: -1, stern: false, tip: 1.2 });
      hid(W, { hid: 'liftw', kind: 'winch', at: [2.5, 1, 4.5], solid: [[2, 1, 4]], near: ['2,0,3', '1,0,4', '3,0,4'], label: '绞盘', state: () => W.groups.lift.state === 3 ? '降下升降台' : '升起升降台', spin: () => W.groups.lift.pos * 2, use: G => W.setGroup('lift', W.groups.lift.state === 3 ? 0 : 3, 2) });
      hid(W, { hid: 'drawh', kind: 'winch', at: [6.5, 4, 0.5], solid: [[6, 4, 0]], near: ['6,3,1', '7,3,0', '7,3,1'], label: '吊桥', state: () => '放下', spin: () => -W.groups.draw.pos, active: () => W.groups.draw.state === 0, use: G => W.setGroup('draw', -1, 1.8) });
      G.ghost = 0;
      W.prop({ kind: 'custom', at: [13.6, 4, -0.3], depthBias: 8, draw: () => { if (G.ghost <= 0) return; const p = Draw.pt(x => x, [13.6, 4, -0.3]); A.drawChar('father', p[0], p[1], -1, 0, G.ghost * .85, 1, 0); } });
    },
    chars: [
      { id: 'p', kind: 'awang', at: '2,0,3' },
      { id: 'zh', kind: 'zhenghe', at: '1,0,3', noStairs: true, blocker: false },
      { id: 'ma', kind: 'mahuan', at: '0,0,1', face: 1, blocker: false },
    ],
    bg(ctx, w, h, t, G) {
      A.sky(w, h, [[0, '#b98a8a'], [.35, '#e8a77a'], [.58, '#f6cc8e'], [1, '#efc9a0']]);
      A.disc(w * .28, h * .5, h * .1, '#f7b26a', 2.6);
      A.mountains(w, h, { seed: 55, base: .55, amp: .1, top: '#9a6a6a', mid: '#c08a78', bottom: '#f6d2a8', w: .3 });
      A.sea(w, h, h * .57, '#e8b98a', '#c99a72', '#8a5a3a', t * .5, { rows: 12, la: .25 });
      if (G.flags.depart) { const k = clamp((G.t - G.flags.depart) / 10, 0, 1); A.bgShip(w * (.4 - k * .3), h * (.58 - k * .01), h * .04 * (1 - k * .5), '#3a2a22', '#b8452f', .7 * (1 - k * .6)); }
      A.birds(w, h, t, 4, '#3a2020', 21);
    },
    fg(ctx, w, h, t, G) { A.motes(w, h, t, '#ffe09e', 14 + (G.ghost > 0 ? 30 : 0), 22, true); },
    async start(G) {
      G.chars.zh.follow = 'p';
      await G.wait(.4);
      await G.say('', '宣德八年，第七次下西洋，船回到古里。');
      await G.say('郑和', '阿望，扶我上去，看看那块碑。二十六年前立的。');
      await G.say('郑和', '……老了，台阶走不动了。');
      G.toast('郑和走不了台阶——找另一条路');
    },
    objective: G => { const W = G.world;
      if (G.flags.leave) return G.triggered.ship ? '' : '独自回到船上'; if (G.triggered.stele) return '';
      if (G.flags.upTop) return W.groups.draw.state === 0 ? '登上台阶，转动吊桥绞盘，放下吊桥' : '陪郑和走进碑亭';
      if (G.flags.onLift) return '再转台阶下的绞盘，把郑和升上山台';
      return '郑和走不了台阶——转动台阶下的绞盘，把升降台降下来接他'; },
    goal: G => G.flags.leave ? ['-1,0,2'] : (G.flags.upTop && G.world.groups.draw.state !== 0 && !G.triggered.stele) ? ['11,3,1'] : [],
    update(G) {
      const W = G.world; const zh = G.chars.zh;
      // 升降台降到底、郑和在滩上 → 他自己走上来
      if (!G.lock && W.groups.lift.state === 0 && !W.anyBusy() && zh.node && zh.node.b.y === 0 && zh.node.b.group !== 'lift' && !G.flags.onLift) {
        G.flags.onLift = 1; zh.follow = null; G.lockIn(async () => { await G.say('郑和', '好，我站上去。你再转一下绞盘，把我升上去。'); await G.walk('zh', '7,0,4'); });
      }
      if (G.flags.onLift && !G.flags.upTop && W.groups.lift.state === 3 && !W.anyBusy() && zh.node.b.group === 'lift') { G.flags.upTop = 1; zh.follow = 'p'; }
      if (G.flags.onLift && !G.flags.upTop && W.groups.lift.state === 0 && zh.node.b.group === 'lift' && !G.flags.hint2 && !G.lock) { G.flags.hint2 = 1; G.toast('再转绞盘，把郑和升上山台'); }
    },
    triggers: [
      { id: 'stele', at: ['11,3,0', '11,3,1', '11,3,2'], when: G => G.flags.upTop, run: async G => {
        const zh = G.chars.zh; zh.follow = null;
        await G.walk('p', '11,3,2'); await G.walk('zh', '12,3,1');
        zh.face = 1; G.chars.p.face = 1;
        await G.camTo({ x: 12.6, y: 4.4, z: 1, zoom: 10.5 }, 1.8);
        await G.say('郑和', '碑上刻着：这里离中国十万多里，可人情风俗是相通的。刻在石头上，让后人永远记得。');
        await G.say('郑和', '我父亲叫马哈只。「哈只」，就是走到过天方的人。');
        const t0 = G.t; G.until(G => { G.ghost = Math.min(1, (G.t - t0) / 2); return G.ghost >= 1; });
        await G.say('郑和', '小时候在滇池边，他说：天方在西洋的西边，比海还远。');
        await G.say('马哈只', '和儿，路远，慢慢走。');
        await G.say('郑和', '父亲……儿子走到古里了。再往西，走不动了。');
        await G.say('马欢', '大人，古里有船去天方。洪公选了通事七人，我也在里面。');
        await G.say('郑和', '好。替我去看看父亲走过的路。把天方画下来，带回来。');
        G.flags.depart = G.t;
        const t1 = G.t; await G.until(G => { G.ghost = Math.max(0, 1 - (G.t - t1) / 2.5); return G.ghost <= 0; });
        await G.say('', '马欢等七人附古里船西去，往回一年，「画天堂图真本回京」。');
        await G.say('郑和', '阿望，你回船上去。我在这里，再坐一会儿。');
        await G.camTo({ x: 6, y: 2.4, z: 1.6, zoom: 18.5 }, 1.6);
        G.flags.leave = 1; G.toast('独自回到船上');
      } },
      { id: 'ship', at: ['-1,0,1', '-1,0,2', '-1,0,3', '-2,0,2'], when: G => G.flags.leave, run: async G => {
        G.chars.p.face = 1;
        await G.say('', '那是阿望最后一次见到郑和。');
        await G.say('', '宣德八年，郑和卒于古里。船队载着他的遗命，回航。');
        await G.wait(.6); G.complete();
      } },
    ],
    solution: [['h', 'liftw'], ['until', G => G.flags.onLift && !G.lock && !G.chars.zh.moving], ['h', 'liftw'], ['until', G => G.flags.upTop], ['h', 'drawh'], ['n', '11,3,1'], ['until', G => G.flags.leave && !G.lock], ['n', '-1,0,2']],
  });

  /* ================================================================
   * 卷终 · 归帆 — 宣德八年 · 南京大报恩寺琉璃塔
   * 机关：三座 L 形转台（站上去转），接成一条通往塔下的路；一路点灯
   * ================================================================ */
  LEVELS.push({
    id: 'guifan', no: '终', title: '归帆', sub: '宣德八年 · 南京大报恩寺', relation: '传承',
    lead: '船队回到南京。林伯提着灯，在琉璃塔下等你。',
    inter: { img: 't3', text: '古里一别，船队载着郑和的遗命，回航南京。' },
    quote: { text: '选取驾船民梢中有经惯下海者，称为火长，用作舟师。乃以针经图式付与领执。', src: '巩珍《西洋番国志·自序》' },
    notes: {
      real: ['大报恩寺琉璃塔永乐十年（1412）始建，宣德三年（1428）竣工，九层八面，外贴白瓷、饰五色琉璃，郑和后期任南京守备时参与营建。', '宣德八年（1433）七月，第七次下西洋船队回到南京，此后再无宝船远航。', '巩珍记：船队「选取……经惯下海者，称为火长……乃以针经图式付与领执」——这正是阿望从林伯手里接过的东西。'],
      fiction: ['阿望、林伯为虚构人物；塔下交接《针经图式》的场景为虚构。', '琉璃塔「夜燃塔灯」之说见于后世方志转述，本卷取其意象。'],
    },
    mats: {
      pier: mat('#e9e2d2', '#c9bea6', '#a89c82', { line: 'brick' }),
      tile: mat('#f2eee2', '#6aa38f', '#4f8a78', { top: 'tile' }),
      tileC: mat('#f2eee2', '#e1b84a', '#c09a32', { top: 'mark', mark: '#3f7f6f' }),
      base: mat('#f3efe4', '#d9d2c0', '#b8ae96', { line: 'brick' }),
    },
    fog: { c: '#1d2638', top: 1, range: 3, max: .88 },
    cam: { x: 7.2, y: 2.6, z: 1.6, zoom: 21.5 },
    titleCam: { x: 11, y: 5.4, z: 1, zoom: 15.5, sy: .55 },
    music: { tempo: 1.7, density: .55 },
    vig: '#05070c', vigA: .55, paper: .14, fadeC: '#0e1420', amb: .2,
    build(W, G) {
      G.lamps = 0; G.towerA = undefined;
      const rot = (id, c, arms, st, cm) => { W.group(id, { type: 'rot', axis: 'y', pivot: [c[0] + .5, 1.5, c[1] + .5], state: st }); W.add(c[0], 1, c[1], { mat: 'tileC', group: id }); for (const a of arms) W.add(c[0] + a[0], 1, c[1] + a[1], { mat: 'tile', group: id }); };
      // 码头（西）
      W.box(0, 1, -1, 1, 3, 5, { mat: 'pier' });
      // R1：中心(3,4)，L 臂 {-x,+z}=s0 → 需 {-x,-z}=s1
      rot('r1', [3, 4], [[-1, 0], [0, 1]], 0);
      W.box(3, 3, -1, 0, 4, 4, { mat: 'pier', walk: false });
      W.box(3, 3, -1, 1, 2, 2, { mat: 'pier' });
      // R2：中心(3,0)，需 {+z,+x}=s3（L 臂初始 {-x,+z}）
      rot('r2', [3, 0], [[-1, 0], [0, 1]], 0);
      W.box(3, 3, -1, 0, 0, 0, { mat: 'pier', walk: false });
      W.box(5, 6, -1, 1, 0, 0, { mat: 'pier' });
      // R3：中心(8,0)，需 {-x,+z}=s0
      rot('r3', [8, 0], [[-1, 0], [0, 1]], 1);
      W.box(8, 8, -1, 0, 0, 0, { mat: 'pier', walk: false });
      W.box(8, 8, -1, 1, 2, 3, { mat: 'pier' });
      // 塔下平台；琉璃塔立在右后方自己的台基上，不再挡住人和路
      W.box(7, 11, -1, 1, 4, 7, { mat: 'base' });
      W.box(11, 13, -1, 0, -3, -1, { mat: 'base', walk: false });
      // 塔排在台基之后绘制（台基顶面不再压住第一层）
      W.prop({ kind: 'pagoda', at: [12.5, 1, -1.5], n: 9, w: 2, lh: .66, body: '#f4f1e8', rc: '#3f7f6f', taper: .9, door: '#e1b84a', lamps: true, lit: () => G.lamps, depthBias: 2.6 });
      // 传灯：灯火从阿望手中的提灯飞向塔基，再沿塔心一层层往上走
      G.flow = null; G.beam = 0;
      W.prop({ kind: 'custom', at: [12.5, 1, -1.5], depthBias: 2.7, draw: (T, N, W2, t) => { const f = G.flow; if (!f) return; const c = ctxOf(), k = Cam.s; const u = clamp((t - f.t) / 1.6, 0, 1);
        const a = f.from, b = [12.5, 1.25, -0.35], m = [(a[0] + b[0]) / 2, Math.max(a[1], b[1]) + 1.8, (a[2] + b[2]) / 2];
        const at = v => { const w = 1 - v; return [w * w * a[0] + 2 * w * v * m[0] + v * v * b[0], w * w * a[1] + 2 * w * v * m[1] + v * v * b[1], w * w * a[2] + 2 * w * v * m[2] + v * v * b[2]]; };
        if (u < 1) for (let i = 0; i < 18; i++) { const v = u - i * .03; if (v < 0) break; const p = Draw.pt(x => x, at(v)); A.glow(p[0], p[1], k * (.5 - i * .02), '#ffd98a', .7 * (1 - i / 18)); }
        if (u >= 1) { const top = 1 + Math.min(G.lamps, 9) * .78; const p0 = Draw.pt(x => x, [12.5, 1.1, -1.5]), p1 = Draw.pt(x => x, [12.5, top, -1.5]); const g = c.createLinearGradient(p0[0], p0[1], p1[0], p1[1]); g.addColorStop(0, 'rgba(255,217,138,.55)'); g.addColorStop(1, 'rgba(255,217,138,.05)'); c.fillStyle = g; c.fillRect(p0[0] - k * .12, p1[1], k * .24, p0[1] - p1[1]); A.glow(p1[0], p1[1], k * 1.2, '#fff0b8', .6); } } });
      // 转台走过即「点亮」：中心琉璃砖自己发光（不再挂灯笼）
      G.lit = {};
      for (const [gid, i, x, z] of [['r1', 1, 3, 4], ['r2', 2, 3, 0], ['r3', 3, 8, 0]]) W.prop({ kind: 'custom', group: gid, at: [x + .5, 2, z + .5], depthBias: .2, draw: (T, N, W2, t) => { if (!G.lit[i]) return; const c = Draw.pt(T, [x + .5, 2.01, z + .5]); const k = Cam.s; A.glow(c[0], c[1], k * 1.1, '#ffd98a', .55 + .1 * Math.sin(t * 2 + i)); const q = [[x + .2, 2.01, z + .2], [x + .8, 2.01, z + .2], [x + .8, 2.01, z + .8], [x + .2, 2.01, z + .8]].map(p => Draw.pt(T, p)); poly(q, null, css('#fff0b8', .9), Math.max(1.5, k * .04)); } });
      W.prop({ kind: 'tree', at: [7.2, 2, 7.6], s: 1.2 }); W.prop({ kind: 'tree', at: [11.6, 2, 4.4], s: 1 });
      for (const id of ['r1', 'r2', 'r3']) hid(W, { hid: id, kind: 'dial', flat: true, r: .3, group: id, at: [({ r1: 3, r2: 3, r3: 8 })[id] + .5, 2.01, ({ r1: 4, r2: 0, r3: 0 })[id] + .5], near: G => groupNodes(W, id), far: '须站上转台', label: '转台', state: () => '转一格', spin: () => W.groups[id].pos * Math.PI / 2, noGlow: true, use: G => W.setGroup(id, W.groups[id].state + 1, .9) });
    },
    chars: [
      { id: 'p', kind: 'awang', at: '1,1,4' },
      { id: 'lin', kind: 'linbo', at: '9,1,5', face: -1, extra: { scroll: true, lamp: true } },
    ],
    lotus: true,
    objective: G => G.triggered.end ? '' : `站上转台、轻触地上的轮盘，接出通往塔下的路｜已点亮 ${Object.keys(G.lit || {}).length}/3`,
    goal: G => ['8,1,5'],
    bg(ctx, w, h, t, G) {
      A.sky(w, h, [[0, '#0f1626'], [.55, '#23304a'], [1, '#2e3a50']]);
      A.stars(w, h, 160, 8, t, '#f4e6b8', .55);
      A.disc(w * .84, h * .16, h * .035, '#f6ecd0', 3);
      A.mountains(w, h, { seed: 61, base: .56, amp: .12, top: '#2a3a4e', mid: '#33465a', bottom: '#1c2638', bottomA: 1, w: .3 });
      A.sea(w, h, h * .6, '#1d2a40', '#111a2a', '#c9a24a', t * .4, { rows: 12, la: .22 });
      [[.1, .62, .9], [.2, .63, 1.1], [.33, .62, .8]].forEach(([x, y, s]) => A.bgShip(w * x, h * y, h * .04 * s, '#0c0f16', '#6a2a22', .8));
      if (G.lamps > 0) { const g = ctx.createRadialGradient(w * .6, h * .35, 0, w * .6, h * .35, h * .8); g.addColorStop(0, `rgba(255,210,122,${.06 * G.lamps / 9})`); g.addColorStop(1, 'rgba(255,210,122,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, w, h); }
      if (G.beam) { // 塔光照亮江面上的航道与远处船影
        const k = clamp((G.t - G.beam) / 2.5, 0, 1), y0 = h * .6; ctx.save(); ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createLinearGradient(0, y0, 0, h); g.addColorStop(0, `rgba(255,214,120,${.22 * k})`); g.addColorStop(1, 'rgba(255,214,120,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(w * .72, y0); ctx.lineTo(w * .02, y0 + h * .03); ctx.lineTo(w * .0, h); ctx.lineTo(w * .55, h); ctx.closePath(); ctx.fill();
        for (let i = 0; i < 40; i++) { const x = (i * 97.3 % 1) * w * .7, y = y0 + ((i * 37.1) % 1) * h * .35; const a = (.3 + .3 * Math.sin(t * 3 + i)) * k; ctx.fillStyle = `rgba(255,236,180,${a})`; ctx.fillRect(x, y, w * .012, 1.5); }
        ctx.restore();
        [[.1, .62, .9], [.2, .63, 1.1], [.33, .62, .8], [.45, .615, .6]].forEach(([x, y, s2]) => { A.glow(w * x + h * .04 * s2 * .9, h * y - h * .04 * s2 * .4, h * .03, '#ffcf6e', .7 * k); });
      }
    },
    fg(ctx, w, h, t, G) { A.motes(w, h, t, '#ffd27a', 18 + G.lamps * 3, 6, true); if (G.beam) { const q = proj(12.5, 8.35, -1.5); A.beacon(q[0], q[1], (t - G.beam) * 1.2, w * .75, Cam.s, clamp((t - G.beam) / 1.2, 0, 1)); } },
    async start(G) {
      await G.wait(.4);
      await G.say('', '宣德八年七月，船队回到南京。琉璃塔已经落成，还没有点灯。');
      await G.say('', '塔下有人提着灯等着。是林伯。');
      G.toast('阿望走过的地方，会开出莲花');
    },
    update(G, dt) {
      const W = G.world; const pn = G.chars.p.node;
      if (pn && pn.b.group && /^r\d$/.test(pn.b.group)) { const i = +pn.b.group[1]; if (!G.lit[i]) { G.lit[i] = 1; AUD.SFX.light(); } }
    },
    triggers: [
      { id: 'end', at: ['8,1,4', '8,1,5', '9,1,4', '8,1,6', '7,1,4', '7,1,5'], run: async G => {
        await G.walk('p', '8,1,5'); G.chars.p.face = 1;
        await G.camTo({ x: 9.2, y: 3.4, z: 5.2, zoom: 10 }, 1.8);
        await G.say('林伯', '回来了。');
        await G.say('林伯', '郑公不在了。往后，不知还有没有宝船下西洋。');
        await G.say('林伯', '这卷《针经图式》，我拿了一辈子。还有这盏火长的提灯。现在都交给你——你是火长了。');
        G.chars.lin.extra = null; G.chars.p.extra = { scroll: true, lamp: true }; AUD.SFX.page();
        await G.say('阿望', '星斗高低，度量远近……林伯，我都记得。');
        await G.say('林伯', '去吧，把塔灯点上。江上夜里行船的人，就认得回家的路。');
        await G.walk('p', '11,1,4'); G.chars.p.face = 1;
        await G.camTo({ x: 11, y: 3.6, z: 1.6, zoom: 14, sy: .58 }, 1.6);
        // 灯火飞向塔基，再沿塔心逐层点亮
        const lp = G.chars.p.worldPos(); G.flow = { t: G.t, from: [lp[0] + .3, lp[1] + .7, lp[2]] }; AUD.SFX.chime();
        await G.wait(1.6); G.fx.push({ w: [12.5, 1, -0.4], t: G.t, dur: 3 }); AUD.SFX.light();
        G.camTo({ x: 11.6, y: 5.2, z: 1, zoom: 17, sy: .6 }, 3.6);
        for (let i = 1; i <= 9; i++) { G.lamps = i; AUD.SFX.light(); await G.wait(.42); }
        // 第九层亮起：镜头拉远，塔顶光束扫过江面，照亮远处航道与船影
        G.beam = G.t; AUD.SFX.bell();
        await G.camTo({ x: 9, y: 4.2, z: 1.2, zoom: 24, sy: .55 }, 2.6);
        await G.say('', '九层琉璃塔亮了。塔光扫过江面，照见远处的航道，和往来的船。');
        await G.say('', '从此针经不绝，九层琉璃化作灯塔，为后来者照亮海路。');
        await G.wait(1.2); G.complete();
      } },
    ],
    solution: [['n', '2,1,4'], ['h', 'r1'], ['n', '3,1,2'], ['n', '3,1,1'], ['h', 'r2'], ['h', 'r2'], ['n', '6,1,0'], ['n', '7,1,0'], ['h', 'r3'], ['h', 'r3'], ['n', '8,1,4']],
  });
})();
