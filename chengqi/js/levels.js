/* 成器 · levels.js — 七幕关卡（序 + 六道工序），第四版：掐丝、点蓝合为一章。
 * 第四版新增字段：
 *   glaze.need 可含 ['view','top']：顶视闭圈，只有正顶视图里才灌得进；ring:[四根金丝的高度差]
 *   seam:{at,stops}  冷暖金丝裂隙（u=x-z）；temper:1 铜丝桥：在火里才拧得动，回到霜夜才成桥
 *   steady:{m,a}     师傅的颤杆：师傅在 m、阿蓝站在 a 之一扶住时才稳；lever:{from,to} 杆的导轨
 *   duo:'stay' + master:{pos,face,ghost}  师傅守在原地替阿蓝转机关（ghost：只在“那年的火”里看得见）
 *   follow+spread  拉杆后宝石蓝自杆边晕开成路；meet  重逢时那一句；feel  本章的手感
 *
 *
 * boxes : [x0,y0,z0, x1,y1,z1, 材质键]   实心块（含端点）
 *         材质键：rk 石 · cu 古铜（带铜绿）· cuL 新铜 · wd 旧木 · au 金 · en / en2 釉 · rg 氧化渣 · kl 窑砖
 * walk  : [x,y,z] 或区间；'m' 幻砖（视错觉连通）· {goal:1} 阿蓝的门 · {goal2:1} 师傅的门
 *         {plate:{part,to}} 一次性踏板 · {hold:'partId'} 托举踏板（有人站着，对应的路才在）
 * stairs: [x,y,z,'-z']
 * 机关  : kind 'rot' | 'slide'；handles 可拖拽金珠；follow 联动；hold 托举
 *         glaze:{need:[[丝id,状态],...]}  丝格：金丝合拢才能灌釉；金丝一走，釉就散回空框
 *         rough:1 氧化渣，磨光后可走 · onlyA:1 只有阿蓝能走 · collapse:{on:[部件...],to} 两人都到了，身后的路就塌
 *         wire:{len,dir} 转动的金丝 · rail:{len,dir} 沿轨滑动的金丝
 * deco  : 摆件一律放在不可走的格子上（求解器会检查）
 * 布局守则：越高的结构越靠 -x/-z；视错觉边只发生在“近处更高”的两块幻砖之间。
 * 情绪弧线：克制微光（序—三）→ 暗场与围困（四—六）→ 窑火重燃（七）。
 */
(function (root) {
  'use strict';
  // 釉色取景泰蓝真实色谱：松石绿、珊瑚红、明黄、青金蓝、宝石蓝、翠绿、粉；金丝勾边
  var BASE = {
    cu: '#9a6744', cuL: '#c48a5c', patina: '#5fa596', au: '#d9b45a', auL: '#ffe9b0', en: '#3fb6a8', en2: '#e0786a',
    rg: '#5e5a56', kl: '#a8503a', rk: '#6f7590', wd: '#8a6e58', glow: '#ffd98a', ink: '#efe8da', fire: '#ff8a3c', dark: 1
  };
  function pal(o) { var p = {}, k; for (k in BASE) p[k] = BASE[k]; for (k in o) p[k] = o[k]; return p; }

  var LEVELS = [
    // ───────────────────────── 序 · 寻矿 ─────────────────────────
    {
      name: '寻矿', gift: '色样', vase: '器，有了颜色。', no: '序', poem: '', end: '',
      start: [6, 0, 6], start2: [6, 0, 5], duo: 'follow', band: 0,
      guide: [['walk', 'node', [4, 0, 5]], ['plate', 'node', [4, 0, 4]], ['part', 'handle', 'lift']],
      hints: [['轻点地面，阿蓝会走过去', 'walk'], ['踩上发光的矿脉', 'plate'], ['拖动金珠，升起铜台', 'part']],
      pal: pal({ sky: ['#232c4a', '#454c70', '#8a7f95'], mist: '#6f7aa0', fog: '#323b5e', key: [0.55, 0.78, 0.3], keyC: '#efe8ff', amb: 0.46, fx: 'mote', stars: 0.3 }),
      music: { ch: 0 },
      parts: [
        { id: 'base',
          boxes: [[4, -6, 4, 6, 0, 6, 'rk'], [7, -6, 4, 7, -1, 5, 'rk'], [-2, -6, 2, -1, 2, 4, 'rk'], [-3, -6, 3, -3, 1, 4, 'rk'], [-2, -6, 1, -2, 3, 1, 'rk']],
          walk: [[5, 0, 4, 6, 0, 6], [4, 0, 5, 4, 0, 6], [4, 0, 4, { plate: { part: 'vein', to: 0 } }],
            [-1, 2, 3, -1, 2, 4], [-2, 2, 3, -2, 2, 4], [-1, 2, 2, { plate: { part: 'rise', to: 0 } }], [-2, 3, 1, { goal: 1 }]],
          deco: [['ore', 4, 0, 4, 'en'], ['ore', -1, 2, 2, 'en2'], ['crystal', 7, -1, 4.6], ['crystal', -3, 1, 3.6], ['door', -2, 3, 1]] },
        { id: 'vein', kind: 'slide', axis: 'y', min: -6, max: 0, state: -6, boxes: [[1, -5, 4, 3, 0, 4, 'rk']], walk: [[1, 0, 4, 3, 0, 4]], deco: [['vein', 1, 0, 4, 3]] },
        { id: 'lift', kind: 'slide', axis: 'y', min: 0, max: 2, state: 0, boxes: [[0, -8, 4, 0, 0, 4, 'cu']], walk: [[0, 0, 4]], handles: [[0, 0.1, 4.62]] },
        { id: 'rise', kind: 'slide', axis: 'y', min: -5, max: 0, state: -5, stairs: [[-2, 3, 2, '-z']] }
      ]
    },
    // ───────────────────────── 一 · 制胎 ─────────────────────────
    {
      name: '制胎', gift: '铜胎', vase: '器，有了骨。', no: '一', poem: '', end: '',
      start: [-1, 0, 0], start2: [-1, 0, 1], duo: 'stay', band: 1, feel: 'hammer',
      master: { pos: [3, 0.5, 2.05], face: 3.14159, part: 'arm' },
      guide: [['part', 'handle', 'arm'], ['time', 'node', [6, 3, 5]]],
      hints: [['拖动金珠，师傅会替你转动铜胎', 'part'], ['看起来相连的地方，就走得过去', 'time']],
      pal: pal({ sky: ['#211d1a', '#3e342c', '#6e5a48'], mist: '#86705a', fog: '#2e2620', key: [-0.35, 0.86, 0.38], keyC: '#e6eeff', amb: 0.42, fx: 'dust', skylight: 1 }),
      music: { ch: 1 },
      parts: [
        { id: 'base',
          boxes: [[-1, -6, -1, 1, 0, 1, 'wd'], [3, -6, 0, 3, -1, 0, 'cu'], [6, -6, 5, 6, 3, 7, 'cu'], [5, -6, 7, 5, 3, 7, 'wd'], [2, -6, 7, 4, 4, 7, 'wd'], [3, -6, 2, 3, 0, 2, 'wd']],
          walk: [[-1, 0, 0, 1, 0, 1], [6, 3, 5, 'm'], [6, 3, 6], [6, 3, 7], [3, 4, 7, 4, 4, 7], [2, 4, 7, { goal: 1 }]],
          stairs: [[5, 4, 7, '-x']],
          deco: [['scrap', -1, 0, -1], ['anvil', 1, 0, -1], ['door', 2, 4, 7], ['vase', 0, 0, -1]] },
        { id: 'arm', kind: 'rot', axis: 'y', pivot: [3, 0, 0], state: 1, thin: 1, master: 1,
          boxes: [[2, 0, 0, 4, 0, 0, 'cuL']], walk: [[2, 0, 0, 'm'], [3, 0, 0], [4, 0, 0, 'm']], handles: [[3, 0.3, 1], [3, 0.3, -1]], deco: [['hub', 3, 0, 0]] }
      ]
    },
    // ───────────────────────── 二 · 掐丝点蓝 ─────────────────────────
    // 第四版：掐丝、点蓝合为一章——先掐丝（转金丝补上丝格缺的那一根），后点蓝（合拢了才灌得进釉）。
    // 每个丝格都画成“缺一根棍儿”的金丝立方框，缺口处有一道虚影；金丝转到缺口，框就补完整了。
    // 一根金丝轮流合拢三格，身后的釉会散；最后一格是“不同高度的四根金丝”，45° 看是断的，转到正顶视图才闭成圈。
    {
      name: '掐丝点蓝', gift: '金丝与釉', vase: '器，有了纹，有了蓝。', no: '二', poem: '', end: '',
      start: [7, 0, 6], start2: [7, 0, 7], duo: 'follow', band: 2,
      guide: [['part', 'handle', 'w'], ['fill', 'cell', 'a'], ['view', 'cell', 'ring']],
      hints: [['拖动金珠转金丝，补上丝格缺的那一根', 'part'], ['框补完整了，轻点它灌釉', 'fill'], ['金丝一走，身后的釉就散了', 'time'], ['按住空白处拖动，转一转视角', 'view']],
      pal: pal({ sky: ['#10232e', '#1f4152', '#4a6e86'], mist: '#4f7f96', fog: '#152a36', key: [0.5, 0.82, 0.25], keyC: '#fff4dc', amb: 0.46, fx: 'mote', moon: 1, en: '#2f6fd0', en2: '#3fb6a8' }),
      music: { ch: 2 }, feel: 'wire',
      parts: [
        { id: 'base',
          boxes: [[6, -6, 5, 8, 0, 7, 'cu'], [2, -6, 6, 2, 0, 6, 'cu'], [1, -6, 1, 3, 0, 2, 'cu'], [-2, -6, 5, -1, 0, 6, 'cu'], [-3, -6, 6, -3, 0, 6, 'cu'],
            [-5, -6, 5, -4, 1, 6, 'cu'], [-5, -6, 3, -5, 1, 3, 'cu'], [-4, -6, 4, -4, 0, 4, 'cu'], [9, -6, 5, 9, 0, 5, 'cu']],
          walk: [[6, 0, 5, 8, 0, 7], [2, 0, 6], [1, 0, 1, 3, 0, 1], [1, 0, 2], [3, 0, 2], [2, 0, 2, { plate: { part: 'rise', to: 0 } }], [-2, 0, 5, -1, 0, 6],
            [-4, 1, 5, -4, 1, 6], [-5, 1, 5, -5, 1, 6], [-5, 1, 3, { goal: 1 }]],
          deco: [['spool', 9, 0, 5], ['door', -5, 1, 3], ['crystal', -4, 0, 4]] },
        { id: 'a', glaze: { need: [['w', 0]] }, boxes: [[3, 0, 6, 5, 0, 6, 'en']], walk: [[3, 0, 6, 5, 0, 6]] },
        { id: 'b', glaze: { need: [['w', 1]] }, boxes: [[2, 0, 3, 2, 0, 5, 'en2']], walk: [[2, 0, 3, 2, 0, 5]] },
        { id: 'c', glaze: { need: [['w', 2]] }, boxes: [[0, 0, 6, 1, 0, 6, 'en']], walk: [[0, 0, 6, 1, 0, 6]] },
        { id: 'ring', glaze: { need: [['view', 'top']] }, ring: [0, 0.95, 1.9, 0.5], boxes: [[-5, 1, 4, -5, 1, 4, 'en']], walk: [[-5, 1, 4]] },
        { id: 'w', kind: 'rot', axis: 'y', pivot: [2.5, 0, 5.5], state: 3, wire: { len: 3, dir: [1, 0, 0] }, handles: [[5.5, 0.3, 5.5]] },
        { id: 'rise', kind: 'slide', axis: 'y', min: -6, max: 0, state: -6, stairs: [[-3, 1, 6, '-x']] }
      ]
    },
    // ───────────────────────── 三 · 烧蓝 ─────────────────────────
    // 阿蓝一乘升降台上去、师傅一下到窑房，来路便塌进火里；镜头转成正面剖面：
    // 下层窑房里师傅守火，上层冷光里阿蓝独行。两层不在同一高度，点按不会混。
    {
      name: '烧蓝', gift: '火', vase: '器，经了火。', no: '三', poem: '', end: '', farewell: 1, feel: 'kiln',
      start: [7, 0, 5], start2: [6, 0, 5], duo: 'ctrl', band: 3,
      side: { part: 'path', at: -14, yaw: 0.34, pitch: 0.3 }, negVase: { part: 'g1', at: 0, l: [-1.5], r: [7.5], y0: -3.6, y1: 7.0 },
      talk: [[1, '你先走。']],
      guide: [['select', 'char', 1], ['walk', 'node', [5, 0, 0]], ['part', 'handle', 'lift'], ['hold', 'node', [3, -1, 0]]],
      pal: pal({ sky: ['#0b0d12', '#14161c', '#1e1a1a'], mist: '#2a2c33', fog: '#0e1015', key: [0.55, 0.75, 0.35], keyC: '#dfe8ff', amb: 0.3, fx: 'ember', beams: 1, rk: '#8a8f9c', en: '#3e8fd6', en2: '#f0c24b', kl: '#9a4532' }),
      music: { ch: 4 },
      parts: [
        { id: 'start', collapse: { a: ['lift', 'upper', 'g1', 'g2'], m: ['kiln'], to: -14 }, kind: 'slide', axis: 'y', min: -14, max: 0, state: 0, boxes: [[6, -6, 4, 7, 0, 5, 'cu']], walk: [[6, 0, 4, 7, 0, 5]] },
        { id: 'path', collapse: { a: ['lift', 'upper', 'g1', 'g2'], m: ['kiln'], to: -14 }, kind: 'slide', axis: 'y', min: -14, max: 0, state: 0, glaze: { need: [], filled: 1 }, boxes: [[6, 0, 1, 6, 0, 3, 'en']], walk: [[6, 0, 1, 6, 0, 3]] },
        { id: 'landing', boxes: [[5, -6, 0, 6, 0, 0, 'kl']], walk: [[5, 0, 0, 6, 0, 0]] },
        { id: 'kiln',
          boxes: [[-1, -6, 0, 4, -1, 0, 'kl'], [-1, -6, -2, 1, -1, -1, 'kl']],
          walk: [[-1, -1, 0], [1, -1, 0, 2, -1, 0], [0, -1, 0, { hold: 'g1' }], [3, -1, 0, { hold: 'g2' }]],
          stairs: [[4, 0, 0, '+x']],
          deco: [['kiln', 0, -1, -1.3]] },
        { id: 'shaft', boxes: [[8, -6, 0, 8, 4, 0, 'rk'], [-2, -6, 0, -2, 4, 0, 'rk']], walk: [], deco: [['rails', 7, 0, 0, 4.6]] },
        { id: 'lift', onlyA: 1, kind: 'slide', axis: 'y', min: 0, max: 4, state: 0, boxes: [[7, -8, 0, 7, 0, 0, 'cu']], walk: [[7, 0, 0]], handles: [[7, 0.1, 0.66]] },
        { id: 'upper', onlyA: 1, thin: 1, boxes: [[5, 4, 0, 6, 4, 0, 'rk'], [2, 4, 0, 2, 4, 0, 'rk'], [-1, 4, 0, -1, 4, 0, 'rk']],
          walk: [[5, 4, 0, 6, 4, 0], [2, 4, 0], [-1, 4, 0, { goal: 1 }]], deco: [['door', -1, 4, 0]] },
        { id: 'g2', onlyA: 1, kind: 'slide', axis: 'y', min: -14, max: 0, state: -14, hold: { on: 0, off: -14 }, glaze: { need: [], filled: 1 }, boxes: [[3, 4, 0, 4, 4, 0, 'en']], walk: [[3, 4, 0, 4, 4, 0]] },
        { id: 'g1', onlyA: 1, kind: 'slide', axis: 'y', min: -14, max: 0, state: -14, hold: { on: 0, off: -14 }, glaze: { need: [], filled: 1 }, boxes: [[0, 4, 0, 1, 4, 0, 'en2']], walk: [[0, 4, 0, 1, 4, 0]] }
      ]
    },
    // ───────────────────────── 四 · 磨光 ─────────────────────────
    // 下沉的深井：四壁冷灰，只有亲手磨亮的台阶透出宝石蓝，一路通向井口那扇暖光的门。
    {
      name: '磨光', gift: '光', vase: '器，有了光。', no: '四', poem: '', end: '', feel: 'scrape',
      start: [4, 0, 4], duo: null, band: 4,
      guide: [['polish', 'rough', 'r1']],
      hints: [['在灰黑的残阶上来回划动，把它磨亮', 'polish']],
      pal: pal({ sky: ['#16191e', '#23272e', '#353a43'], mist: '#4b515c', fog: '#14161a', key: [0.5, 0.8, 0.33], keyC: '#f4f6ff', amb: 0.34, fx: 'grit', rk: '#6c7079', en: '#1f6fe8', en2: '#2b8af2', rg: '#55524f' }),
      music: { ch: 5 },
      parts: [
        { id: 'well',
          boxes: [[2, -6, 2, 5, 0, 5, 'rk'], [-1, -6, -2, 0, 6, 6, 'rk'], [1, -6, -2, 7, 6, -1, 'rk'], [1, -6, 1, 1, 0, 4, 'rk'], [1, 1, 1, 1, 1, 1, 'rk'],
            [1, -6, 0, 3, 1, 0, 'rk'], [4, -6, 0, 4, 2, 0, 'rk'], [5, -6, 0, 6, 3, 0, 'rk'], [6, -6, 2, 6, 1, 6, 'rk'], [2, -6, 6, 5, 1, 6, 'rk']],
          walk: [[3, 0, 3, 5, 0, 5], [5, 3, 0, { goal: 1 }], [6, 3, 0]],
          stairs: [[2, 1, 4, '-x'], [1, 2, 1, '-z'], [4, 3, 0, '+x']],
          deco: [['door', 5, 3, 0], ['stones', 2, 0, 2]] },
        { id: 'r1', rough: 1, boxes: [[1, 1, 2, 1, 1, 4, 'en']], walk: [[1, 1, 2, 1, 1, 4]] },
        { id: 'r2', rough: 1, boxes: [[1, 2, 0, 3, 2, 0, 'en2']], walk: [[1, 2, 0, 3, 2, 0]] }
      ]
    },
    // ───────────────────────── 五 · 镀金 ─────────────────────────
    // 冷暖双时空：一道带金珠的金丝裂隙把画面分成两半——左边是师傅那年的窑火（过去），右边是阿蓝的霜夜（现在）。
    // 铜丝桥只有在火里才掰得动，回到霜夜才冷成桥：拖裂隙去烧软它、转好，再拖回来让它冷下来，才走得过去。
    {
      name: '镀金', gift: '金', vase: '器，镀了金。', no: '五', poem: '', end: '', feel: 'seam',
      start: [7, 0, 0], start2: [7, 0, 1], duo: 'stay', band: 5,
      master: { pos: [-2, 0.5, -2.1], face: 3.6, ghost: 1 },
      seam: { at: 2.5, stops: [-1.5, 2.5, 5.5] },
      guide: [['seam', 'seam', 5.5], ['part', 'handle', 't1']],
      hints: [['拖动金珠，把那年的火拉过来', 'seam'], ['火里的铜丝软了，转动它', 'part'], ['再把裂隙推回去，铜丝冷了，才成桥', 'cool']],
      pal: pal({ sky: ['#070c22', '#141c44', '#2c3366'], mist: '#3a4680', fog: '#0a1030', key: [0.4, 0.85, 0.35], keyC: '#dfe8ff', amb: 0.5, fx: 'frost', stars: 0.8, lamp: 1, en: '#f0c24b', en2: '#f0c24b',
        warm: { sky: ['#1a0604', '#4a1208', '#a8401c'], mist: '#c0502a', fog: '#2a0a06' } }),
      music: { ch: 6 },
      parts: [
        { id: 'base',
          boxes: [[6, -6, -1, 7, 0, 1, 'cu'], [4, -6, 0, 4, -1, 0, 'cu'], [2, -6, 0, 2, 0, 0, 'cu'], [0, -6, 0, 0, -1, 0, 'cu'],
            [-2, -6, 0, -2, 0, 2, 'cu'], [-1, -6, 2, 0, 0, 2, 'cu'], [0, -6, -3, 0, 0, -2, 'cu'], [-4, -6, -3, -2, 0, -2, 'kl']],
          walk: [[6, 0, -1, 7, 0, 1], [2, 0, 0], [-2, 0, 0, -2, 0, 2], [-1, 0, 2, 0, 0, 2], [0, 0, -2], [0, 0, -3, { goal: 1 }]],
          deco: [['door', 0, 0, -3], ['kiln', -3.4, 0, -2.6]] },
        { id: 't1', kind: 'rot', axis: 'y', pivot: [4, 0, 0], state: 1, thin: 1, temper: 1, gilt: 1,
          boxes: [[3, 0, 0, 5, 0, 0, 'au']], walk: [[3, 0, 0, 5, 0, 0]], handles: [[4, 0.3, 1], [4, 0.3, -1]], deco: [['hub', 4, 0, 0]] },
        { id: 't2', kind: 'rot', axis: 'y', pivot: [0, 0, 0], state: 1, thin: 1, temper: 1, gilt: 1,
          boxes: [[-1, 0, 0, 1, 0, 0, 'au']], walk: [[-1, 0, 0, 1, 0, 0]], handles: [[0, 0.3, 1], [0, 0.3, -1]], deco: [['hub', 0, 0, 0]] }
      ]
    },
    // ───────────────────────── 六 · 复磨 ─────────────────────────
    // 重逢：师傅守在自己的拉杆边。一个人拉，杆会抖、会弹回去；阿蓝走到他身边扶住，杆才稳，宝石蓝才晕开成路。
    {
      name: '复磨', gift: '器', vase: '器，成了。', no: '六', poem: '', end: '', reunite: 1, feel: 'steady',
      start: [1, 1, 6], start2: [7, 1, 2], duo: 'ctrl', band: 7,
      meet: [0, '……回来了。'],
      guide: [['part', 'handle', 'w'], ['fill', 'cell', 'g'], ['walk', 'node', [2, 1, 2]], ['polish', 'rough', 'r'], ['part', 'handle', 'lv']],
      hints: [['先让师傅走回他的拉杆边', 'select'], ['杆在抖——让阿蓝到他身边，一起扶住', 'steady']],
      pal: pal({ sky: ['#ffd9a0', '#f7b6a0', '#a9d3d6'], mist: '#f4c7a6', fog: '#f3dcc6', ink: '#4a3426', key: [-0.4, 0.8, -0.45], keyC: '#fff0d8', amb: 0.55, fx: 'ember', dark: 0, en: '#2a5fd0', en2: '#3fb6a8', kl: '#c0644a', cu: '#a8714a', cuL: '#d29466' }),
      music: { ch: 7 },
      parts: [
        { id: 'base',
          boxes: [[1, -6, 1, 4, 1, 2, 'cu'], [1, -6, 5, 2, 1, 6, 'cu'], [6, -6, 1, 7, 1, 2, 'cu'], [1, -6, -2, 4, 1, -1, 'kl']],
          walk: [[1, 1, 1, 4, 1, 2], [2, 1, -1, { goal: 1 }], [3, 1, -1, { goal2: 1 }], [1, 1, 5, 2, 1, 6], [6, 1, 1, 7, 1, 2]],
          deco: [['kiln', 2.5, 1, -2.35], ['book', 1, 1, -1], ['pots', 4, 1, -1]] },
        { id: 'r', rough: 1, onlyA: 1, boxes: [[1, 1, 3, 1, 1, 4, 'en']], walk: [[1, 1, 3, 1, 1, 4]] },
        { id: 'g', glaze: { need: [['w', 0]] }, boxes: [[5, 1, 1, 5, 1, 2, 'en2']], walk: [[5, 1, 1, 5, 1, 2]] },
        { id: 'w', kind: 'rot', axis: 'y', pivot: [4.5, 1, 0.5], state: 1, wire: { len: 1, dir: [1, 0, 0] }, handles: [[5.5, 1.3, 0.5]] },
        { id: 'lv', kind: 'slide', axis: 'x', min: 0, max: 1, state: 0, master: 1, steady: { m: [2, 1, 2], a: [[1, 1, 2], [2, 1, 1], [3, 1, 2]] },
          lever: { from: [1.55, 1.95, 2.78], to: [3.45, 1.95, 2.78] }, handles: [[2, 1.95, 2.78]] },
        { id: 'sb', kind: 'slide', axis: 'y', min: -14, max: 0, state: -14, follow: { src: 'lv', when: 1, on: 0, off: -14 }, spread: 1, glaze: { need: [], filled: 1 }, boxes: [[2, 1, 0, 3, 1, 0, 'en']], walk: [[2, 1, 0, 3, 1, 0]] }
      ]
    }
  ];
  if (typeof module !== 'undefined' && module.exports) module.exports = LEVELS; else root.SY_LEVELS = LEVELS;
})(typeof window !== 'undefined' ? window : this);
