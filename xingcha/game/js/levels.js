/* 星槎 · 七卷关卡 */
'use strict';
const LEVELS = [];
(function () {
  const { K, css, shade, mixc, lerp, clamp } = ENG;
  const A = ART;
  const mat = (t, r, l, o) => Object.assign({ t, r, l }, o || {});
  const hid = (W, o) => W.prop(Object.assign({ type: 'handle' }, o));

  /* ========== 通用背景 ========== */
  function bgDawn(ctx, w, h, t) {
    A.sky(w, h, [[0, '#e9e2cf'], [.45, '#f3e3c3'], [.62, '#f6d9b0'], [1, '#e8e0cc']]);
    A.disc(w * .78, h * .3, h * .07, '#f2b48a', 3);
    A.mountains(w, h, { seed: 4, base: .5, amp: .2, top: '#6f9aa6', mid: '#8fb3a2', bottom: '#efe3c8', w: .22, dots: '#2f4f4a' });
    A.mist(w, h, h * .5, h * .06, '#f4ead6', .8);
    A.mountains(w, h, { seed: 9, base: .62, amp: .12, top: '#4f7f86', mid: '#7aa08c', bottom: '#efe3c8', w: .3 });
    A.sea(w, h, h * .62, '#d9d6c2', '#c7cfc0', '#8aa6a0', t, { rows: 10, la: .25 });
    A.mist(w, h, h * .66, h * .08, '#f4ead6', .9);
    [[.12, .6, .9], [.2, .615, .7], [.3, .607, .55], [.88, .63, 1], [.95, .62, .7]].forEach(([x, y, s]) => A.bgShip(w * x, h * y, h * .035 * s, '#4a4038', '#b8452f', .45));
    A.birds(w, h, t, 5, '#3b3430', 3);
  }

  /* ================================================================
   * 序 · 受命 — 永乐三年 · 南京龙江宝船厂作塘
   * 机关：一闸、二闸控制作塘水位 lv（0..2）；木排、宝船随水升降
   * ================================================================ */
  LEVELS.push({
    id: 'xu', no: '序', title: '受命', sub: '永乐三年 · 南京龙江宝船厂', relation: '君臣',
    quote: { text: '自宝船厂开船，从龙江关出水，直抵外国诸番。', src: '《郑和航海图》原题（茅元仪《武备志》卷二百四十）' },
    notes: {
      real: ['南京龙江宝船厂真实存在，船在长条形「作塘」中建造，完工后引水入塘、船浮出坞，经夹江入长江。遗址公园今存作塘。', '永乐三年（1405）六月，明成祖命郑和、王景弘等率舟师首下西洋。', '人物：郑和（正使太监，红衣三山帽）；器物：宝船、作塘闸口。'],
      fiction: ['少年阿望与老火长林伯为虚构人物（「火长」身份真实）。', '永乐帝亲至龙江关授敕的场面为艺术化处理；史载为下诏遣使。'],
    },
    mats: {
      bank: mat('#e8dfc8', '#cdbf9f', '#aa9b7e', { line: 'brick' }),
      floor: mat('#9c9a86', '#7d7c6c', '#6a695c'),
      pier: mat('#efe8d8', '#d6cbb3', '#b5a68a', { line: 'brick' }),
      wall: mat('#d9cfba', '#bfb39b', '#9e917a', { line: 'brick' }),
      raft: mat('#caa06a', '#a8804e', '#8a643a', { top: 'plank' }),
      hull: mat('#c69a62', '#5e3d2a', '#4a2f21', { top: 'plank', line: 'plank' }),
      band: mat('#c69a62', '#a8362a', '#86281f', { top: 'plank' }),
      guan: mat('#ebe2cd', '#cdbfa3', '#a99a7e', { line: 'brick' }),
      step: mat('#efe8d8', '#d6cbb3', '#b5a68a'),
      gold: mat('#e9d9a6', '#c9a24a', '#a8842e', { top: 'mark', mark: '#b8452f' }),
    },
    fog: { c: '#efe6d2', top: 1.5, range: 3.2, max: .9 },
    cam: { x: 5.2, y: 1.6, z: 0.6, zoom: 18 },
    music: { tempo: 1.7, density: .5 },
    build(W, G) {
      G.lv = 0;
      W.group('raft', { type: 'slide', dir: [0, 1, 0], min: 0, max: 2 });
      W.group('ship', { type: 'slide', dir: [0, 1, 0], min: 0, max: 2 });
      // 岸
      W.box(0, 1, -1, 1, 0, 4, { mat: 'bank' });
      W.box(-1, -1, -1, 1, 0, 4, { mat: 'bank' });
      // 塘底（不可行走）
      W.box(2, 8, -1, -1, 0, 4, { mat: 'floor', walk: false });
      // 塘墙（后墙高、前墙低）
      W.box(2, 5, -1, 2, -1, -1, { mat: 'wall', walk: false });
      W.box(2, 8, -1, -1, 5, 5, { mat: 'wall', walk: false });
      W.box(0, 1, -1, -1, 5, 5, { mat: 'bank', walk: false });
      // 中墩（闸墩）
      W.box(4, 5, -1, 1, 1, 4, { mat: 'pier' });
      W.box(4, 5, -1, 3, 0, 0, { mat: 'pier' });
      W.add(5, 2, 2, { mat: 'pier' }); W.add(5, 2, 1, { mat: 'pier', walk: false });
      W.stairs(5, 2, 3, [0, -1], { mat: 'step' });
      W.stairs(5, 3, 1, [0, -1], { mat: 'step' });
      // 木排
      W.box(2, 3, 0, 0, 2, 3, { mat: 'raft', group: 'raft' });
      // 宝船：船底 + 甲板
      W.box(6, 8, 0, 0, 0, 3, { mat: 'hull', group: 'ship', walk: false });
      W.box(6, 8, 1, 1, 0, 3, { mat: 'band', group: 'ship' });
      W.add(9, 1, 1, { mat: 'band', group: 'ship' }); W.add(9, 0, 1, { mat: 'hull', group: 'ship', walk: false });
      W.add(9, 1, 2, { mat: 'band', group: 'ship' }); W.add(9, 0, 2, { mat: 'hull', group: 'ship', walk: false });
      // 龙江关（城台 + 城楼），在作塘之后
      W.box(6, 8, -1, 3, -3, -1, { mat: 'guan' });
      W.box(5, 5, -1, 2, -3, -2, { mat: 'guan', walk: false });
      W.add(7, 3, -2, { mat: 'gold' });
      // 水
      G.waterA = W.water({ x0: 2, x1: 3, z0: 0, z1: 4, level: 0.7, target: 0.7, y0: 0, c: '#88b4b2', a: .6 });
      G.waterB = W.water({ x0: 6, x1: 9, z0: 0, z1: 4, level: 0.7, target: 0.7, y0: 0, c: '#88b4b2', a: .6 });
      // 道具
      W.prop({ kind: 'hall', rect: [6.1, -3, 8.9, -2.05], y: 4, h: 1.3, rc: '#33403d', beam: '#2c5b55', rh: .8, roof2: true, depthBias: -.8, wall: '#b8452f' });
      W.prop({ kind: 'flag', at: [8.8, 4, -1.2], h: 1.5, text: '龍江', c: '#b8452f' });
      for (const [x, z] of [[6.5, 1.5], [7.5, 2.0], [8.4, 1.2]]) W.prop({ kind: 'sail', group: 'ship', at: [x, 2, z], h: x === 7.5 ? 3.4 : 2.6, sw: 1.3, ang: () => -.78, furl: () => .7, c: '#c8553d', flag: x === 7.5 });
      W.prop({ kind: 'lantern', group: 'ship', at: [9.9, 2.7, 1.5], on: () => true });
      W.prop({ kind: 'rail', group: 'ship', a: [6, 2, 3.95], b: [9, 2, 3.95], c: '#7a2a20' }); W.prop({ kind: 'rail', group: 'ship', a: [9.95, 2, 1], b: [9.95, 2, 3], c: '#7a2a20' });
      W.prop({ kind: 'tree', at: [-0.5, 2, 0.4], s: 1.1 });
      W.prop({ kind: 'tree', at: [0.3, 2, 4.6], s: .9, style: 'willow' });
      // 闸
      const one = hid(W, { hid: 'gate1', kind: 'lever', at: [1.5, 2, 0.5], solid: [[1, 2, 0]], near: ['1,1,1', '0,1,0'], label: '一闸', state: () => G.lv >= 1 ? '已开' : '引江水', val: () => G.lv >= 1 ? 1 : 0,
        active: () => G.lv <= 1, hint: '下游已满，一闸无用',
        use: (G) => setLv(G, G.lv === 0 ? 1 : 0) });
      const two = hid(W, { hid: 'gate2', kind: 'lever', at: [4.5, 4, 0.5], solid: [[4, 4, 0]], near: ['5,3,0'], label: '二闸', state: () => G.lv >= 2 ? '已开' : (G.lv >= 1 ? '可开' : '先开一闸'), val: () => G.lv >= 2 ? 1 : 0,
        active: () => G.lv >= 1, hint: '一闸未开，二闸引不进水', use: (G) => setLv(G, G.lv === 2 ? 1 : 2) });
      function setLv(G, v) {
        G.lv = v; AUD.SFX.water();
        G.waterA.target = Math.min(v, 1) + .7; G.waterB.target = v + .7;
        return Promise.all([W.setGroup('raft', Math.min(v, 1), 1.6), W.setGroup('ship', v, 1.6)]);
      }
    },
    chars: [
      { id: 'p', kind: 'awang', at: '0,1,2' },
      { id: 'lin', kind: 'linbo', at: '0,1,3', face: 1 },
      { id: 'zh', kind: 'zhenghe', at: '7,1,2', face: -1 },
      { id: 'em', kind: 'emperor', at: '7,3,-2', face: -1 },
      { id: 'v1', kind: 'villager', at: '-1,1,0', face: 1, blocker: false },
    ],
    bg: bgDawn,
    fg(ctx, w, h, t) { A.motes(w, h, t, '#f4c87a', 16, 3, true); },
    async start(G) {
      await G.wait(.6);
      await G.say('', '永乐三年夏，南京龙江宝船厂。作塘里的宝船已经造好，只等引水出坞。');
      await G.say('林伯', '阿望，去把一闸拉开。水来了，船才浮得起来。');
      G.toast('轻触地面行走 · 轻触带光环的机关');
    },
    triggers: [
      { id: 'pier', at: ['4,1,2', '4,1,3'], run: async G => { await G.say('林伯', '再往上走，二闸在墩顶。'); } },
    ],
    update(G) {
      if (G.lv === 2 && !G.flags.met && !G.world.anyBusy() && !G.world.dirty && !G.lock) {
        G.flags.met = true;
        G.lockIn(async () => {
          await G.camTo({ x: 7.2, y: 3.4, z: -0.6, zoom: 10 }, 1.6);
          await G.say('', '水满作塘。宝船浮起，船台与龙江关楼齐平。');
          await G.walk('zh', '7,3,-1');
          await G.say('永乐帝', '西洋诸国，隔着万里大海。朕命你统领船队，带着诏书和礼物去，把大明的善意说给他们听。');
          G.chars.zh.face = 1;
          await G.say('郑和', '臣，领命。');
          await G.say('', '君把国事托付给臣，臣把一生交给这片海。');
          await G.walk('zh', '7,3,2');
          await G.camTo({ x: 5.2, y: 1.6, z: 0.6, zoom: 18 }, 1.2);
          await G.say('郑和', '阿望，上船。先去长乐，等风。');
          G.flags.board = true;
        });
      }
    },
    triggersAfter: true,
    objective: G => G.flags.board ? '登上宝船船头，启航' : G.lv === 0 ? '拉开一闸，引江水入作塘' : G.lv === 1 ? '登上闸墩，拉开二闸' : '',
    goal: G => G.flags.board ? ['9,3,1', '9,3,2'] : G.lv === 1 && !G.flags.met ? ['5,3,0'] : [],
    solution: [['h', 'gate1'], ['n', '4,1,2'], ['n', '5,3,0'], ['h', 'gate2'], ['until', G => G.flags.board], ['n', '9,3,1']],
  });
  // 序章结束：登上船头
  LEVELS[0].triggers.push({ id: 'bow', at: ['9,3,1', '9,3,2'], when: G => G.flags.board, once: true, run: async G => { await G.say('', '宝船出龙江关，顺江而下。'); G.complete(); } });
})();
