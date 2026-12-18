/*
 * 成器 · 第十二版 硬件层（hw.js）
 * ─────────────────────────────────────────────────────────────
 * 游戏本体（game.js）不认识任何硬件：它只通过 HW.ev(事件) 告诉这里“发生了什么”，
 * 并通过 window.CQ.act 提供“此刻本来就能做的动作”。这里负责：
 *   1. 连接：BroadcastChannel（同一浏览器里的模拟器 / 展柜屏）、WebSocket（ESP32 或 bridge.py）、WebSerial（USB 串口）
 *   2. 输入：器座/窑门霍尔、师徒触摸片、手持铜胎六轴、名帖 NFC、来者 OpenMV —— 翻译成游戏动作
 *   3. 输出：氛围灯、6 路舵机、5 块小屏（浏览器里画好、编码成 JPEG / 1-bit / 2-bit 位图再发过去）、展柜屏状态
 *   4. 两处“实物仪式”闸门：烧蓝章末合上窑门；复磨章末把铜胎放回器座、师徒两只手一起按住
 * 协议、接线与验收见 docs/硬件接入说明.md。任何设备没接，游戏照常能玩；闸门都有“跳过”兜底。
 */
(function () {
  'use strict';
  var VERSION = 16, CH = 'chengqi-hw';
  var clamp = function (v, a, b) { return v < a ? a : v > b ? b : v; };
  var now = function () { return window.HW && HW.clock ? HW.clock() : performance.now() / 1000; }; // 录演示视频时换成游戏时钟
  var timers = [];
  function later(sec, fn) { timers.push({ at: now() + sec, fn: fn }); } // 所有延时都走这里（跟着 now() 走，录制时不会被真实时间带跑）
  var $ = function (id) { return document.getElementById(id); };

  // ───────────── 设备表（设备上线时发 hello，可覆盖分辨率、格式等）─────────────
  var DEFS = {
    io: { name: '主控板：器座/窑门霍尔·师徒触摸·6 路舵机·氛围灯' },
    vessel: { name: '手持铜胎：六轴传感器' },
    nfc: { name: '名帖：NFC 读写' },
    cam: { name: '来者：OpenMV 摄像头' },
    amoled: { name: '器口镜：1.96″ 圆形 AMOLED', w: 466, h: 466, round: 1, fmt: 'jpeg', fps: 8, q: 0.8 },
    ips: { name: '纹章：1.28″ 圆形 IPS', w: 240, h: 240, round: 1, fmt: 'jpeg', fps: 4, q: 0.8 },
    tft: { name: '提示屏：2.4″ TFT', w: 320, h: 240, fmt: 'jpeg', fps: 4, q: 0.85 },
    ink2: { name: '题签：2.7″ 墨水屏', w: 264, h: 176, fmt: '1bit', fps: 0.2 },
    ink7: { name: '器谱：7″ 墨水屏', w: 800, h: 480, fmt: '1bit', fps: 0.1 },
    showcase: { name: '展柜屏：10″（浏览器第二窗口）' },
    printer: { name: '成器签：热敏打印机（80 mm 576 点 / 58 mm 384 点）', w: 576, band: 128, chunk: 3072 }
  };
  var CHAP_RGB = [[70, 110, 220], [235, 120, 50], [245, 190, 80], [40, 195, 180], [255, 96, 24], [205, 214, 235], [255, 200, 90], [255, 168, 92], [220, 70, 50], [255, 190, 110]]; // 第十六版：陈设（朱红）、释奠（烛光暖金）
  var FLAP_CH = { 2: 1, 3: 2, 4: 3, 5: 4, 6: 5 }; // 掐丝..镀金 → 舵机 1..5（舵机 0 是器座转台）
  var FLAP_OPEN = 110, FLAP_SHUT = 20;

  var cfg = (function () { try { return JSON.parse(localStorage.getItem('chengqi.hw') || '{}') || {}; } catch (e) { return {}; } })();
  var qs = new URLSearchParams(location.search);
  if (qs.get('hw')) cfg.ws = qs.get('hw').split(',').filter(function (u) { return /^wss?:/.test(u); });
  var LOG = qs.has('hwlog') || !!cfg.log;
  function saveCfg() { try { localStorage.setItem('chengqi.hw', JSON.stringify(cfg)); } catch (e) { } }

  var HW = window.HW = { v: VERSION, devs: {}, conns: [], log: [], cfg: cfg, inp: { stand: null, kiln: null, tu: false, shi: false, person: false } };
  function log(dir, m) { var s = dir + ' ' + (typeof m === 'string' ? m : JSON.stringify(m).slice(0, 160)); HW.log.push(s); if (HW.log.length > 200) HW.log.shift(); if (LOG && window.console) console.log('[hw]', s); if (panel) panelLog(); }
  function cap(dev, c) { var d = HW.devs[dev]; return has(dev) && (!d.caps || d.caps.indexOf(c) >= 0); } // 主控板 hello 里可用 caps 声明装了哪些（缺省 = 全装）
  HW.cap = cap;
  function has(dev) { var d = HW.devs[dev]; return !!(d && d.on && cfg['off_' + dev] !== true); }
  HW.has = has;

  // ───────────── 连接 ─────────────
  function addConn(c) { c.devs = {}; HW.conns.push(c); renderPanel(); return c; }
  function dropConn(c) { HW.conns = HW.conns.filter(function (x) { return x !== c; }); Object.keys(c.devs).forEach(function (d) { if (HW.devs[d] && HW.devs[d].conn === c) { HW.devs[d].on = false; onDevChange(d); } }); renderPanel(); }
  function sendRaw(c, m) { try { c.send(m); } catch (e) { } }
  function send(to, m) { // 按 hello 里报过的设备路由；还不知道在哪的，就广播给所有连接
    m.to = to; var hit = false;
    HW.conns.forEach(function (c) { if (c.devs[to]) { sendRaw(c, m); hit = true; } });
    if (!hit && to === '*') HW.conns.forEach(function (c) { sendRaw(c, m); });
    if (LOG && m.t !== 'img' && m.t !== 'rgb' && m.t !== 'state') log('→', m);
  }
  HW.send = send;
  // BroadcastChannel：同一浏览器里的模拟器（hwsim.html）和展柜屏（showcase.html）
  try {
    var bc = new BroadcastChannel(CH);
    var bcc = addConn({ kind: 'bc', label: '本机广播（模拟器/展柜屏）', up: true, send: function (m) { m.from = 'game'; bc.postMessage(m); } });
    bc.onmessage = function (e) { var m = e.data; if (m && m.from !== 'game') handle(m, bcc); };
    bc.postMessage({ from: 'game', t: 'who' }); // 让已经开着的模拟器/展柜屏重新报到
  } catch (e) { }
  // WebSocket：ESP32 直连，或 tools/bridge.py 做中转（串口设备、另一台电脑上的展柜屏）
  function openWS(url) {
    var c = addConn({ kind: 'ws', label: url, up: false, url: url, send: function (m) { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); } }), ws = null, retry = 1;
    (function connect() {
      if (HW.conns.indexOf(c) < 0) return;
      try { ws = new WebSocket(url); } catch (e) { setTimeout(connect, 3000); return; }
      ws.onopen = function () { c.up = true; retry = 1; log('ws', '已连接 ' + url); ws.send(JSON.stringify({ t: 'who', from: 'game' })); renderPanel(); };
      ws.onmessage = function (e) { String(e.data).split('\n').forEach(function (ln) { ln = ln.trim(); if (!ln) return; try { handle(JSON.parse(ln), c); } catch (er) { log('ws', '坏数据 ' + ln.slice(0, 60)); } }); };
      ws.onclose = function () { if (c.up) log('ws', '断开 ' + url); c.up = false; Object.keys(c.devs).forEach(function (d) { if (HW.devs[d]) { HW.devs[d].on = false; onDevChange(d); } }); c.devs = {}; renderPanel(); setTimeout(connect, Math.min(10000, 1000 * (retry *= 1.6))); };
      ws.onerror = function () { };
    })();
    c.close = function () { HW.conns = HW.conns.filter(function (x) { return x !== c; }); try { ws.close(); } catch (e) { } };
    return c;
  }
  (cfg.ws || []).forEach(openWS);
  // WebSerial：USB 串口（Chrome / Edge，需在 localhost 或 https 下，且由点击触发）
  HW.serial = function (baud) {
    if (!navigator.serial) { alert('这个浏览器不支持 Web Serial，请用 Chrome / Edge，并通过 localhost 或 https 打开。'); return; }
    navigator.serial.requestPort().then(function (port) { return port.open({ baudRate: baud || cfg.baud || 921600 }).then(function () { return port; }); }).then(function (port) {
      var enc = new TextEncoder(), writer = port.writable.getWriter(), q = Promise.resolve();
      var c = addConn({ kind: 'serial', label: '串口 ' + (baud || cfg.baud || 921600), up: true, send: function (m) { var s = JSON.stringify(m) + '\n'; q = q.then(function () { return writer.write(enc.encode(s)); }).catch(function () { }); } });
      var dec = new TextDecoder(), buf = '', reader = port.readable.getReader();
      (function pump() { reader.read().then(function (r) { if (r.done) { dropConn(c); return; } buf += dec.decode(r.value, { stream: true }); var k; while ((k = buf.indexOf('\n')) >= 0) { var ln = buf.slice(0, k).trim(); buf = buf.slice(k + 1); if (ln) { try { handle(JSON.parse(ln), c); } catch (e) { log('serial', ln.slice(0, 80)); } } } pump(); }).catch(function () { dropConn(c); }); })();
      c.send({ t: 'who', from: 'game' }); log('serial', '已连接');
    }).catch(function (e) { log('serial', '未连接：' + e.message); });
  };

  // ───────────── 收：设备 → 游戏 ─────────────
  function handle(m, c) {
    if (!m || typeof m !== 'object') return;
    var dev = m.dev || m.from;
    if (m.t === 'hello') {
      (Array.isArray(m.devs) ? m.devs : [dev]).forEach(function (d) {
        if (!d) return; c.devs[d] = 1; var o = HW.devs[d] = Object.assign({}, DEFS[d] || { name: d }, HW.devs[d] || {}, typeof m.spec === 'object' && m.spec[d] ? m.spec[d] : (m.devs ? {} : m), { on: true, conn: c, seen: now() });
        delete o.t; log('←', 'hello ' + d + (o.w ? ' ' + o.w + '×' + o.h + ' ' + o.fmt : '')); onDevChange(d);
      });
      return;
    }
    if (m.t === 'bye') { (Array.isArray(m.devs) ? m.devs : [dev]).forEach(function (d) { if (HW.devs[d]) { HW.devs[d].on = false; delete c.devs[d]; onDevChange(d); } }); return; }
    if (dev && HW.devs[dev]) HW.devs[dev].seen = now();
    if (m.t !== 'imu' && m.t !== 'pong') log('←', m);
    var CQ = window.CQ; if (!CQ) return;
    switch (m.t) {
      case 'hall': onHall(m.id, !!m.on); break;
      case 'touch': onTouch(m.id, !!m.on); break;
      case 'imu': onImu(m); break;
      case 'knock': onKnock(m.p || 2); break;
      case 'nfc': onNfc(m); break;
      case 'nfc_ok': toast('已收进名帖'); pulse([255, 220, 140], 0.6, 0.8); break;
      case 'nfc_err': toast('名帖没写进去：' + (m.msg || '再贴一下试试')); break;
      case 'cam': onCam(m); break;
      case 'need': if (dev) dirty[dev] = 1; break; // 屏幕重启后请求重发整屏
      case 'print_ack': case 'print_done': case 'print_err': onPrintMsg(m); break;
      case 'who': break;
    }
  }
  function onHall(id, on) {
    var CQ = window.CQ, S = CQ.S, prev = HW.inp[id]; HW.inp[id] = on; if (prev === on) return;
    if (id === 'stand') {
      if (S.mode === 'open') { if (on) CQ.act.tap(); else CQ.act.pull(); } // 第十五版：放上器座 = 轻触继续（介绍 → 擦拭）；擦过之后拿起来 = 镜头入器
      else if (on && (S.mode === 'card' || S.mode === 'trans' || S.mode === 'inter')) CQ.act.tap();
      pulse([255, 214, 150], 0.45, 0.5); servoAll();
    } else if (id === 'kiln') {
      if (on) { fire = now(); pulse([255, 110, 30], 0.7, 0.9); }
    }
    checkGate();
  }
  function onTouch(id, on) {
    var CQ = window.CQ, S = CQ.S; HW.inp[id] = on; checkGate(); if (!on) return;
    pulse(id === 'tu' ? [120, 170, 255] : [255, 190, 120], 0.35, 0.35);
    if (S.mode === 'play') CQ.act.select(id === 'tu' ? 0 : 1); // 徒 = 0（你），师 = 1
    else if (!gate && !$('namecard').classList.contains('on')) CQ.act.tap();
  }
  // 手持铜胎（六轴）：转它 = 转视角；朝上翻 = 俯看（掐丝的顶视闭圈）；左右倾 = 拨金丝裂隙（镀金）；敲 = 落锤（制胎）；擦 = 磨光
  var imu = HW._imu = { yaw: 0, pitch: 0, roll: 0, ref: null, lastT: 0, still: 0, orbit: false, armSeam: true, seamCD: 0, knockCD: 0, rub: [], last: 0 };
  function onImu(m) {
    var CQ = window.CQ, S = CQ.S, t = now(), dt = imu.lastT ? clamp(t - imu.lastT, 0.005, 0.2) : 0.033; imu.lastT = t;
    var a = m.a || [0, 0, 1], g = m.g || [0, 0, 0], D = Math.PI / 180;
    if (m.e) { imu.yaw = m.e[0]; imu.pitch = m.e[1]; imu.roll = m.e[2]; }
    else { // 互补滤波：俯仰/横滚取加速度，偏航积分陀螺
      var ap = Math.atan2(-a[0], Math.hypot(a[1], a[2])) / D, ar = Math.atan2(a[1], a[2]) / D;
      imu.pitch = 0.95 * (imu.pitch + g[1] * dt) + 0.05 * ap; imu.roll = 0.95 * (imu.roll + g[0] * dt) + 0.05 * ar; imu.yaw = wrap(imu.yaw + g[2] * dt);
    }
    var am = Math.hypot(a[0], a[1], a[2]), gm = Math.hypot(g[0], g[1], g[2]);
    if (m.e && imu.pe) gm = Math.max(gm, Math.max(Math.abs(wrap(m.e[0] - imu.pe[0])), Math.abs(m.e[1] - imu.pe[1]), Math.abs(m.e[2] - imu.pe[2])) / dt); // 只给姿态角的模块：用角度变化率当“在动”
    imu.pe = m.e ? m.e.slice() : null;
    // 敲：加速度尖峰
    if (am > (cfg.knockG || 1.9) && t > imu.knockCD) { imu.knockCD = t + 0.18; onKnock(am); }
    // 擦：陀螺来回抖（0.5 秒里换向 ≥ 3 次且够快）
    imu.rub.push([t, g[2] || g[0]]); while (imu.rub.length && imu.rub[0][0] < t - 0.5) imu.rub.shift();
    var flips = 0, en = 0; for (var i = 1; i < imu.rub.length; i++) { if (imu.rub[i][1] * imu.rub[i - 1][1] < 0) flips++; en += Math.abs(imu.rub[i][1]); }
    var rubbing = flips >= 3 && en / Math.max(1, imu.rub.length) > 70;
    if (rubbing && S.mode === 'play' && CQ.act.polish(0.03)) pulse([235, 240, 255], 0.12, 0.2);
    if (rubbing && S.mode === 'open' && (!imu.wipeCD || t > imu.wipeCD) && CQ.act.wipe(0.12)) { imu.wipeCD = t + 0.25; pulse([120, 170, 255], 0.15, 0.25); } // 第十五版·开场：手里来回擦实体铜胎 = 擦去屏上那件器的釉色
    // 静止 1 秒：记下“放平”的姿态；转视角结束
    var moving = gm > 22 || Math.abs(am - 1) > 0.12;
    if (moving) imu.still = 0; else imu.still += dt;
    if (!imu.ref || (imu.still > 1.0 && !imu.orbit && !imu.lock)) imu.ref = { yaw: imu.yaw, pitch: imu.pitch, roll: imu.roll };
    if (imu.orbit && imu.still > 1.0) { imu.orbit = false; CQ.act.orbitEnd(); imu.ref = { yaw: imu.yaw, pitch: imu.pitch, roll: imu.roll }; }
    if (S.mode !== 'play' || rubbing) return;
    var dy = wrap(imu.yaw - imu.ref.yaw), dp = imu.pitch - imu.ref.pitch, dr = imu.roll - imu.ref.roll;
    // 镀金：左右倾 > 28° 拨一档，回到 12° 内再拨下一档
    if (S.def && S.def.seam) {
      if (Math.abs(dr) < 12) imu.armSeam = true;
      if (imu.armSeam && Math.abs(dr) > 28 && t > imu.seamCD) { imu.armSeam = false; imu.seamCD = t + 0.9; CQ.act.seam(dr > 0 ? 1 : -1); }
      return;
    }
    if (imu.lock) { if (Math.abs(dp) < 15 && Math.abs(dy) < 20 && imu.still > 0.5) { imu.lock = false; imu.ref = { yaw: imu.yaw, pitch: imu.pitch, roll: imu.roll }; CQ.act.home(); } return; } // 翻上去看完，要把铜胎放回原来的姿态才重新跟手
    if (!imu.orbit && (Math.abs(dy) > 8 || Math.abs(dp) > 8)) imu.orbit = true;
    if (imu.orbit) CQ.act.orbit(-dy * D * 1.1, dp * D * 1.2);
    // 朝上翻过 50° 并停住 0.6 秒：松手式结束——掐丝那章会吸附到正顶视图并停在那儿，直到铜胎再被转动
    if (imu.orbit && dp > 50) { imu.upT = (imu.upT || 0) + dt; if (imu.upT > 0.6) { imu.upT = 0; imu.orbit = false; imu.lock = true; CQ.act.orbitEnd(); } } else imu.upT = 0;
  }
  function wrap(d) { while (d > 180) d -= 360; while (d < -180) d += 360; return d; }
  function onKnock(p) {
    var CQ = window.CQ, S = CQ.S;
    if (S.mode === 'play') { if (CQ.act.knock('k' + Math.round(p * 10))) pulse([255, 170, 90], clamp(0.3 + (p - 1.5) * 0.2, 0.3, 0.8), 0.25); }
    else if (!gate) CQ.act.tap(); // 卡片、过场：敲一下铜胎也能继续
  }
  // 名帖：开场读名字、拿卡号做器种；终章把这只器写回卡里
  HW.card = null;
  function onNfc(m) {
    var CQ = window.CQ, S = CQ.S, uid = String(m.uid || ''), text = String(m.text || ''), nm = '';
    if (/^成器\|/.test(text)) nm = text.split('|')[1] || ''; else { try { var j = JSON.parse(text); nm = j.name || ''; } catch (e) { } }
    HW.card = { uid: uid, name: nm, t: now() }; pulse([255, 230, 170], 0.6, 0.6);
    if (S.mode === 'open' || $('namecard').classList.contains('on')) {
      if (uid) CQ.act.seed('nfc:' + uid);
      if (nm) { CQ.act.name(nm); later(1.4, function () { CQ.act.confirmName(); }); toast('名帖：' + nm); } else toast('名帖已贴上——起好名字，器成之后会写进这张卡');
    } else if (S.mode === 'fin' && finRevealed) writeCard();
    else toast('名帖已认出');
  }
  function writeCard() {
    var CQ = window.CQ, F = CQ.form(); if (!F || !HW.card) return;
    var d = new Date(), ds = d.getFullYear() + '.' + (d.getMonth() + 1) + '.' + d.getDate(), q = CQ.save.qi || {};
    send('nfc', { t: 'nfc_write', uid: HW.card.uid,
      text: '成器|' + CQ.name() + '|' + F.id + '|' + F.full + '|' + CQ.qiNo() + '|' + ds + '|' + [q.steps | 0, q.knocks | 0, q.turns | 0, Math.round((q.secs || 0) / 60)].join(','),
      label: CQ.name() + '的器：' + F.full + ' · 器谱第 ' + CQ.qiNo() + ' 号 · ' + ds });
  }
  HW.writeCard = writeCard;
  function onCam(m) {
    var CQ = window.CQ, S = CQ.S, was = HW.inp.person; HW.inp.person = !!m.person;
    if (HW.inp.person && !was) { pulse([255, 200, 140], 0.25, 1.2); stateDirty = 1; }
    if (m.wave) {
      if (S.mode === 'play') { if (CQ.act.orbit(m.wave * 0.6, 0)) later(1.6, function () { CQ.act.orbitEnd(); }); }
      else if (!gate) CQ.act.tap();
    }
  }

  // ───────────── 发：游戏 → 设备 ─────────────
  var dirty = {}, lastSend = {}, finRevealed = false, fire = 0, stateDirty = 1, pulses = [], servoPos = [];
  function pulse(col, amp, dur) { pulses.push({ c: col, a: amp, t0: now(), d: dur }); }
  HW.ev = function (type, d) {
    var CQ = window.CQ; if (!CQ) return; var S = CQ.S;
    switch (type) {
      case 'level': dirty.ink2 = dirty.ips = dirty.tft = dirty.amoled = 1; stateDirty = 1; finRevealed = false; later(0.05, servoAll); break;
      case 'hint': case 'say': dirty.tft = 1; break;
      case 'select': dirty.tft = 1; pulse([200, 220, 255], 0.2, 0.25); break;
      case 'turn': pulse([255, 226, 160], 0.4, 0.35); var p = S.world && S.world.byId[d.id]; if (p && p.kind === 'rot') servo(0, [20, 65, 110, 155][((d.val % 4) + 4) % 4], 500); break;
      case 'knock': if (!d.hw) pulse([255, 170, 90], 0.35, 0.25); break;
      case 'fill': pulse([60, 220, 210], 0.55, 0.6); dirty.ips = 1; break;
      case 'pick': if (d.col) { var pc2 = [1, 3, 5].map(function (i) { return parseInt(d.col.substr(i, 2), 16); }); pulse(pc2, 0.9, 1.4); } dirty.tft = 1; break; // 第十四版：在矿壁 / 铜壁上选色——氛围灯亮一下那种颜色
      case 'polish': if (Math.random() < 0.2) pulse([235, 240, 255], 0.1, 0.2); break;
      // 第十五版：开场擦拭、掐丝月色、烧蓝闷响、磨光整段、镀金细边、引导阶梯
      case 'wipe': if (Math.random() < 0.3) pulse([110, 160, 255], 0.12, 0.2); break;
      case 'moon': pulse(d.on ? [200, 215, 255] : [60, 70, 110], d.on ? 0.45 : 0.15, d.on ? 0.9 : 0.5); break;
      case 'thud': pulse([150, 140, 130], 0.5, 0.4); break;
      case 'polished': pulse([170, 205, 255], 0.5, 1.2); break;
      case 'gilt': pulse([255, 214, 120], 0.45, 0.9); break;
      case 'guide': dirty.tft = 1; break;
      // 第十六版：陈设、释奠
      case 'arrange': pulse(d.ok ? [255, 200, 120] : [255, 120, 70], d.ok ? 0.45 : 0.25, d.ok ? 0.7 : 0.4); dirty.tft = 1; break;   // 一件供器换了位置（ok：这一换后摆对了）
      case 'pair': pulse([255, 214, 140], 0.9, 1.6); break;                                                                        // 一对花觚同时落座
      case 'rite': dirty.tft = 1; stateDirty = 1; pulse([255, 170, 90], 0.35, 2.4); break;                                            // 释奠的每一仪开始（d.step 仪程名，d.music 乐章名）
      case 'xiang': pulse([255, 230, 190], 0.5, 1.4); break;                                                                       // 进香一次
      case 'licheng': pulse([255, 226, 170], 1, 3); stateDirty = 1; dirty.tft = 1; if (has('printer') || HW.rawPrinter) later(2.5, function () { HW.print('auto'); }); break; // 礼成：出成器签
      case 'seam': pulse(d.warmer ? [255, 140, 60] : [140, 180, 255], 0.5, 0.6); break;
      case 'win': pulse([255, 214, 120], 0.9, 1.6); break;
      case 'landed': if (FLAP_CH[d.i] != null) servo(FLAP_CH[d.i], FLAP_OPEN, 900); dirty.ink7 = dirty.ink2 = 1; stateDirty = 1; break;
      case 'form': dirty.amoled = dirty.ink7 = dirty.ips = 1; stateDirty = 1; break;
      case 'name': dirty.ink7 = dirty.tft = dirty.ink2 = 1; stateDirty = 1; break;
      case 'journey': servoAll(); dirty.ink7 = dirty.ink2 = dirty.amoled = 1; stateDirty = 1; break;
      case 'open': stateDirty = 1; dirty.tft = 1; if (d.ph === 'name' && has('nfc')) addNfcLine(); if (d.ph === 'copper') pulse([210, 140, 80], 0.6, 1.2); if (d.ph === 'enter') pulse([255, 214, 140], 0.4, 1.6); break; // 第十五版：釉色擦尽见铜胎、入器时灯也跟着
      case 'inter': stateDirty = 1; break;
      case 'finale': stateDirty = 1; finRevealed = false; break;
      case 'reveal': finRevealed = true; stateDirty = 1; dirty.amoled = dirty.ink7 = dirty.ink2 = dirty.tft = 1; finaleServos(); if (has('nfc')) later(3.5, function () { toast('轻触名帖，收下这只器', 8); }); if (has('printer') || HW.rawPrinter) later(6, function () { HW.print('auto'); }); break;
    }
  };
  function servo(ch, deg, ms) { if (!has('io')) { servoPos[ch] = deg; return; } if (servoPos[ch] === deg) return; servoPos[ch] = deg; send('io', { t: 'servo', ch: ch, deg: Math.round(deg), ms: ms || 400 }); }
  function servoAll() { // 按进度摆好：完成过的工序窗打开，没完成的合上
    var CQ = window.CQ; if (!CQ) return; var done = CQ.form() ? Math.max(CQ.save.done, CQ.S.idx + (CQ.S.won ? 1 : 0)) : CQ.S.idx + (CQ.S.won ? 1 : 0);
    if (CQ.S.mode === 'open' && !CQ.form()) done = 0;
    Object.keys(FLAP_CH).forEach(function (k) { servo(FLAP_CH[k], +k < done ? FLAP_OPEN : FLAP_SHUT, 700); });
  }
  function finaleServos() { [1, 2, 3, 4, 5].forEach(function (c, i) { later(i * 0.18, function () { servo(c, FLAP_OPEN + 25, 300); later(0.35, function () { servo(c, FLAP_OPEN, 500); }); }); }); servo(0, 160, 6000); turntable = now(); }
  var turntable = 0;
  HW.selfTest = function () { // 验收用：灯走一圈七种颜色，舵机逐个摆动，屏幕各出测试图
    CHAP_RGB.forEach(function (c, i) { later(i * 0.4, function () { testRGB = c; }); }); later(3.4, function () { testRGB = null; });
    for (var c = 0; c < 6; c++) (function (c) { later(c * 0.7, function () { servo(c, 160, 300); later(0.5, function () { servo(c, 20, 300); }); later(1.0, function () { servo(c, 90, 300); }); }); })(c);
    testCard = now(); Object.keys(DEFS).forEach(function (k) { dirty[k] = 1; });
  };
  var testRGB = null, testCard = 0;

  // 氛围灯：章色 × 进度亮度 + 交互闪 + 近终点呼吸 + 窑火 + 终章
  var lastRGB = [-9, -9, -9], lastRGBt = 0;
  function lightTick(t) {
    if (!has('io')) return; var CQ = window.CQ, S = CQ.S, c, b;
    var done = CQ.save.done || 0, prog = clamp((Math.min(done, 8) + (S.mode === 'end' ? 1 : 0)) / 8, 0, 1);
    if (S.mode === 'open') { c = [255, 120, 40]; b = (HW.inp.person ? 0.22 : 0.1) + 0.06 * Math.sin(t * 1.4); }
    else if (S.mode === 'fin') { c = [40, 170, 205]; b = 0.55 + 0.12 * Math.sin(t * 0.9); if (finRevealed) { c = mix(c, [255, 214, 140], 0.25 + 0.25 * Math.sin(t * 0.6)); b = 0.75; } }
    else {
      c = (CHAP_RGB[S.idx] || CHAP_RGB[0]).slice(); b = 0.22 + 0.55 * prog;
      if (S.def && S.def.seam && S.world) { var st = S.def.seam.stops, k = (S.world.seam - st[0]) / Math.max(1, st[st.length - 1] - st[0]); c = mix([120, 160, 255], [255, 170, 80], k); }
      if (S.mode === 'play') { var nd = CQ.nearGoal(); if (nd < 1.8) b += 0.25 * (0.5 + 0.5 * Math.sin(t * 2 * Math.PI * 1.3)) * (1.8 - nd) / 1.8 * 1.6; }
      if (S.mode === 'end' || S.mode === 'inter') { c = mix(c, [255, 214, 130], 0.5); b = Math.max(b, 0.7); }
      if (S.idx === 4 && (HW.inp.kiln || t - fire < 6)) { c = [255, 80 + 50 * Math.random(), 20]; b = Math.max(b, 0.55 + 0.25 * Math.random()); }
    }
    if (gate && gate.kind === 'kiln' && gate.fire) { c = [255, 80 + 60 * Math.random(), 20]; b = 0.6 + 0.35 * Math.random(); }
    pulses = pulses.filter(function (p) { return t - p.t0 < p.d; });
    pulses.forEach(function (p) { var k = 1 - (t - p.t0) / p.d; k = k * k; c = mix(c, p.c, Math.min(1, p.a * k * 1.5)); b += p.a * k; });
    if (testRGB) { c = testRGB; b = 0.9; }
    b = clamp(b, 0, 1) * (cfg.lightMax || 1);
    var rgb = c.map(function (v) { return Math.round(clamp(v * b, 0, 255)); });
    var diff = Math.abs(rgb[0] - lastRGB[0]) + Math.abs(rgb[1] - lastRGB[1]) + Math.abs(rgb[2] - lastRGB[2]);
    if (diff >= 3 || t - lastRGBt > 2) { lastRGB = rgb; lastRGBt = t; send('io', { t: 'rgb', c: rgb }); }
  }
  function mix(a, b, k) { return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; }

  // ───────────── 屏幕：浏览器里画，编码后发过去 ─────────────
  var cvs = {};
  function canvasFor(dev, w, h) { var c = cvs[dev]; if (!c || c.width !== w || c.height !== h) { c = cvs[dev] = document.createElement('canvas'); c.width = w; c.height = h; } return c; }
  function encode(c, d) {
    var fmt = d.fmt || 'jpeg';
    if (fmt === 'jpeg') return c.toDataURL('image/jpeg', d.q || 0.8).split(',')[1];
    var x = c.getContext('2d'), im = x.getImageData(0, 0, c.width, c.height), px = im.data, w = c.width, h = c.height, g = new Float32Array(w * h), i, j;
    for (i = 0; i < w * h; i++) g[i] = px[i * 4] * 0.299 + px[i * 4 + 1] * 0.587 + px[i * 4 + 2] * 0.114;
    if (fmt === 'rgb565') { var u = new Uint8Array(w * h * 2); for (i = 0; i < w * h; i++) { var v = ((px[i * 4] >> 3) << 11) | ((px[i * 4 + 1] >> 2) << 5) | (px[i * 4 + 2] >> 3); u[i * 2] = v & 255; u[i * 2 + 1] = v >> 8; } return b64(u); }
    var lv = fmt === 'gray2' ? 3 : 1; // Floyd–Steinberg 抖动到 2 级或 4 级灰
    for (j = 0; j < h; j++) for (i = 0; i < w; i++) {
      var k = j * w + i, o = g[k], q = Math.round(clamp(o, 0, 255) / 255 * lv) * 255 / lv, e = o - q; g[k] = q;
      if (i + 1 < w) g[k + 1] += e * 7 / 16; if (j + 1 < h) { if (i > 0) g[k + w - 1] += e * 3 / 16; g[k + w] += e * 5 / 16; if (i + 1 < w) g[k + w + 1] += e / 16; }
    }
    if (fmt === 'gray2') { var rb = Math.ceil(w / 4), out2 = new Uint8Array(rb * h); for (j = 0; j < h; j++) for (i = 0; i < w; i++) { var v2 = Math.round(g[j * w + i] / 85); out2[j * rb + (i >> 2)] |= v2 << (6 - 2 * (i & 3)); } return b64(out2); }
    var rbt = Math.ceil(w / 8), out = new Uint8Array(rbt * h); // 1bit：每行按字节对齐，高位在左，1 = 黑
    for (j = 0; j < h; j++) for (i = 0; i < w; i++) if (g[j * w + i] < 128) out[j * rbt + (i >> 3)] |= 0x80 >> (i & 7);
    return b64(out);
  }
  function b64(u) { var s = ''; for (var i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); }
  var seq = 0;
  function push(dev, draw) {
    var d = HW.devs[dev]; if (!d || !has(dev)) return; var t = now();
    if (lastSend[dev] && t - lastSend[dev] < 1 / (d.fps || 2)) { dirty[dev] = 1; return; }
    var w = d.w | 0, h = d.h | 0; if (!w || !h) return; var c = canvasFor(dev, w, h), x = c.getContext('2d');
    x.save(); draw(x, w, h, d); x.restore();
    if (testCard && t - testCard < 6) testPattern(x, w, h, dev);
    if (d.round) { x.globalCompositeOperation = 'destination-in'; x.beginPath(); x.arc(w / 2, h / 2, Math.min(w, h) / 2, 0, 6.2832); x.fill(); x.globalCompositeOperation = 'destination-over'; x.fillStyle = '#000'; x.fillRect(0, 0, w, h); x.globalCompositeOperation = 'source-over'; }
    lastSend[dev] = t; dirty[dev] = 0;
    send(dev, { t: 'img', fmt: d.fmt || 'jpeg', w: w, h: h, seq: ++seq, data: encode(c, d) });
  }
  function testPattern(x, w, h, dev) {
    x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.fillStyle = '#000'; x.fillRect(0, 0, w / 2, h / 2); x.fillRect(w / 2, h / 2, w / 2, h / 2);
    x.fillStyle = '#c00'; x.font = '700 ' + Math.round(Math.min(w, h) * 0.12) + 'px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(dev + ' ' + w + '×' + h, w / 2, h / 2);
  }
  function F() { return window.CQ.FONT; }
  function fit(x, text, maxW, size, weight) { var s = size; do { x.font = (weight || 600) + ' ' + s + 'px ' + F(); if (x.measureText(text).width <= maxW) break; s -= 1; } while (s > 8); return s; }
  var NOHEAD = '，。、；：？！」』）》…—·,.;:?!)';
  function wrapLines(x, text, maxW) { // 断行：标点不放行首（挤回上一行）
    var out = [], line = '';
    for (var i = 0; i < text.length; i++) { var ch = text[i], tl = line + ch; if (x.measureText(tl).width > maxW && line && NOHEAD.indexOf(ch) < 0) { out.push(line); line = ch; } else line = tl; }
    if (line) out.push(line); return out;
  }
  // 器口镜：此刻的器形——还没定形是铜色的坯，制胎里随锤声变；定形后是那件实物
  var amoV = -1;
  function drawAmoled(x, w, h) {
    var CQ = window.CQ, S = CQ.S, Fm = CQ.form(), ph = CQ.photo(), g = x.createRadialGradient(w / 2, h * 0.42, 0, w / 2, h / 2, w * 0.6);
    g.addColorStop(0, '#2a2030'); g.addColorStop(1, '#07060a'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    if (Fm && (ph.ok & 1) && (S.mode === 'fin' || !(S.mode === 'play' && S.idx === 1))) {
      var hh = h * 0.78, ww = hh * ph.w / ph.h; if (ww > w * 0.72) { ww = w * 0.72; hh = ww * ph.h / ph.w; } x.drawImage(ph.img, (w - ww) / 2, (h - hh) / 2 + h * 0.02, ww, hh);
    } else {
      var vh = h * 0.7 * CQ.vfit(), cx = w / 2, cy = h * 0.52; CQ.vasePath(x, cx, cy, vh);
      var gg = x.createLinearGradient(cx - vh * 0.35, 0, cx + vh * 0.35, 0); gg.addColorStop(0, '#5a2e14'); gg.addColorStop(0.35, '#e0965a'); gg.addColorStop(0.55, '#ffd2a0'); gg.addColorStop(1, '#4a2410');
      x.fillStyle = gg; x.fill(); x.strokeStyle = 'rgba(255,220,160,0.8)'; x.lineWidth = Math.max(1.5, w / 160); x.stroke();
    }
    if (S.mode === 'play' && S.idx === 1 && !Fm) { x.fillStyle = 'rgba(255,214,150,0.85)'; x.font = '600 ' + Math.round(h * 0.06) + 'px ' + F(); x.textAlign = 'center'; x.fillText((S.knock || 0) + ' 锤', w / 2, h * 0.93); }
  }
  // 纹章：本章的金丝纹样；点蓝时是釉碗——灌满了几格
  function drawIps(x, w, h) {
    var CQ = window.CQ, S = CQ.S, c = CHAP_RGB[S.idx] || CHAP_RGB[0];
    x.fillStyle = 'rgb(' + Math.round(c[0] * 0.18) + ',' + Math.round(c[1] * 0.18) + ',' + Math.round(c[2] * 0.22) + ')'; x.fillRect(0, 0, w, h);
    if (S.idx === 3 && S.world) {
      var ps = S.world.parts.filter(function (p) { return p.glaze; }), n = ps.length, f = ps.filter(function (p) { return p.filled; }).length;
      x.lineWidth = w * 0.07; for (var i = 0; i < n; i++) { var a0 = -Math.PI / 2 + i / n * 6.2832 + 0.05, a1 = a0 + 6.2832 / n - 0.1; x.strokeStyle = i < f ? '#3fd0c0' : 'rgba(255,255,255,0.15)'; x.beginPath(); x.arc(w / 2, h / 2, w * 0.38, a0, a1); x.stroke(); }
      x.fillStyle = '#e8fffb'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '700 ' + Math.round(h * 0.2) + 'px ' + F(); x.fillText(f + '/' + n, w / 2, h / 2);
      x.font = '600 ' + Math.round(h * 0.08) + 'px ' + F(); x.fillText('釉 碗', w / 2, h * 0.68); return;
    }
    var P = CQ.emblem(S.idx), sc = w * 0.36; x.save(); x.translate(w / 2, h / 2); x.strokeStyle = '#f2cf7a'; x.lineWidth = Math.max(2, w / 90); x.lineCap = 'round'; x.shadowColor = 'rgba(255,210,120,0.8)'; x.shadowBlur = 6;
    P.forEach(function (pl) { x.beginPath(); pl.forEach(function (q, j) { if (j) x.lineTo(q[0] * sc, q[1] * sc); else x.moveTo(q[0] * sc, q[1] * sc); }); x.stroke(); }); x.restore();
  }
  // 提示屏：章名 + 此刻的提示或对白，大字
  function drawTft(x, w, h) {
    var CQ = window.CQ, S = CQ.S, d = S.def || CQ.LEVELS[0], c = CHAP_RGB[S.idx] || CHAP_RGB[0];
    x.fillStyle = '#15121b'; x.fillRect(0, 0, w, h); x.fillStyle = 'rgb(' + c.join(',') + ')'; x.fillRect(0, 0, w, h * 0.16);
    x.fillStyle = '#15121b'; x.textBaseline = 'middle'; x.textAlign = 'left'; x.font = '700 ' + Math.round(h * 0.085) + 'px ' + F();
    x.fillText(S.mode === 'open' ? '作坊' : S.mode === 'fin' ? '成器' : CQ.chLabel(d) + ' · ' + d.name, w * 0.04, h * 0.08);
    x.textAlign = 'right'; x.fillText(CQ.name(), w * 0.96, h * 0.08);
    var hint = $('hint').classList.contains('on') ? $('hint').textContent : '', sy = $('say').classList.contains('on') ? $('saywho').textContent + '：' + $('saytext').textContent : '';
    var t = HW.printing ? '成器签正在出纸，请稍候' : sy || hint || (S.mode === 'open' ? ({ photo: '雍正七年冬，为孔庙备一份珐琅供器', wipe: HW.has('vessel') ? '拿起铜胎来回擦，擦去釉色' : '在屏上来回擦，擦去釉色', copper: HW.has('io') ? '拿起铜胎，入器' : '轻触，入器', enter: '入器……', name: '给自己起个名字', dive: '入器……' })[S.op && S.op.ph] || '' : S.mode === 'fin' ? CQ.qiWhy() : S.mode === 'end' && gate ? gate.text : '');
    x.fillStyle = '#f3ead6'; x.textAlign = 'center'; var fs = Math.round(h * 0.13); x.font = '600 ' + fs + 'px ' + F();
    var L = wrapLines(x, t, w * 0.9); while (L.length > 4 && fs > 12) { fs -= 2; x.font = '600 ' + fs + 'px ' + F(); L = wrapLines(x, t, w * 0.9); }
    L.forEach(function (ln, i) { x.fillText(ln, w / 2, h * 0.58 + (i - (L.length - 1) / 2) * fs * 1.35); });
  }
  // 题签（墨水屏，黑白）：章序与章名竖排；终章是名字、器名与器谱号
  function drawInk2(x, w, h) {
    var CQ = window.CQ, S = CQ.S, d = S.def || CQ.LEVELS[0], Fm = CQ.form();
    x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.strokeStyle = '#000'; x.lineWidth = 2; x.strokeRect(5, 5, w - 10, h - 10); x.lineWidth = 1; x.strokeRect(10, 10, w - 20, h - 20);
    x.fillStyle = '#000'; x.textAlign = 'center'; x.textBaseline = 'middle';
    var big = S.mode === 'fin' || (S.mode === 'open' && Fm) ? (Fm ? Fm.name : '成器') : d.name, sub = S.mode === 'fin' ? CQ.name() + ' · 器谱第 ' + CQ.qiNo() + ' 号' : S.mode === 'open' ? '掐丝珐琅 · 花觚' : CQ.chLabel(d); if (S.mode === 'open' && !Fm) big = '成器';
    var chs = Array.from(big), fs = Math.min(h * 0.62 / chs.length, w * 0.3); x.font = '700 ' + Math.round(fs) + 'px ' + F();
    chs.forEach(function (q, i) { x.fillText(q, w * 0.3, h / 2 + (i - (chs.length - 1) / 2) * fs * 1.05); });
    fit(x, sub, w * 0.5, Math.round(h * 0.09), 600); x.fillText(sub, w * 0.68, h * 0.3);
    var tx = S.mode === 'fin' ? (Fm ? Fm.full : '') : d.poem || d.gift || '';
    x.font = '400 ' + Math.round(h * 0.075) + 'px ' + F(); wrapLines(x, tx, w * 0.5).slice(0, 4).forEach(function (ln, i) { x.fillText(ln, w * 0.68, h * 0.52 + i * h * 0.1); });
  }
  // 器谱（墨水屏，黑白）：这一程的记录；终章换成分享卡
  function drawInk7(x, w, h) {
    var CQ = window.CQ, S = CQ.S, Fm = CQ.form(), port = h > w; x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.fillStyle = '#000'; x.strokeStyle = '#000';
    if (S.mode === 'fin' && finRevealed && Fm) { // 墨水屏专用的「成器页」：白底黑字，实物照片抖动成网点（深色分享卡在黑白屏上会糊）
      var ph = CQ.photo(), side = port ? w : w * 0.42, ih = port ? h * 0.55 : h * 0.9, iw = ih * (ph.w || 1) / (ph.h || 1); if (iw > side * 0.9) { iw = side * 0.9; ih = iw * ph.h / ph.w; }
      if (ph.ok & 1) { x.save(); x.filter = 'grayscale(1) contrast(1.15) brightness(1.45)'; x.drawImage(ph.img, (side - iw) / 2, port ? h * 0.04 : (h - ih) / 2, iw, ih); x.restore(); }
      var cx2 = port ? w / 2 : side + (w - side) / 2, y0 = port ? h * 0.64 : h * 0.16, cw2 = port ? w * 0.9 : (w - side) * 0.9; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#000';
      x.font = '700 ' + Math.round(h * (port ? 0.045 : 0.085)) + 'px ' + F(); x.fillText('器，成了。', cx2, y0);
      fit(x, Fm.full, cw2, Math.round(h * (port ? 0.032 : 0.058)), 700); x.fillText(Fm.full, cx2, y0 + h * (port ? 0.06 : 0.12));
      fit(x, Fm.meta, cw2, Math.round(h * (port ? 0.02 : 0.034)), 400); x.fillText(Fm.meta, cx2, y0 + h * (port ? 0.095 : 0.19));
      x.font = '400 ' + Math.round(h * (port ? 0.022 : 0.038)) + 'px ' + F(); wrapLines(x, CQ.qiWhy(), cw2).slice(0, 2).forEach(function (ln, i) { x.fillText(ln, cx2, y0 + h * (port ? 0.14 : 0.29) + i * h * (port ? 0.032 : 0.058)); });
      fit(x, CQ.qiLine(), cw2, Math.round(h * (port ? 0.018 : 0.03)), 400); x.fillText(CQ.qiLine(), cx2, y0 + h * (port ? 0.21 : 0.44));
      var sn = CQ.name(), ss = Math.round(h * (port ? 0.03 : 0.05)); x.font = '700 ' + ss + 'px ' + F(); var sw = x.measureText(sn).width + ss, sy2 = y0 + h * (port ? 0.26 : 0.56);
      x.fillRect(cx2 - sw / 2, sy2 - ss * 0.8, sw, ss * 1.6); x.fillStyle = '#fff'; x.fillText(sn, cx2, sy2); x.fillStyle = '#000';
      var d0 = new Date(); x.font = '400 ' + Math.round(h * (port ? 0.018 : 0.03)) + 'px ' + F(); x.fillText('器谱第 ' + CQ.qiNo() + ' 号 · ' + d0.getFullYear() + '.' + (d0.getMonth() + 1) + '.' + d0.getDate(), cx2, sy2 + h * (port ? 0.045 : 0.08));
      fit(x, '实物图：' + Fm.src, cw2, Math.round(h * (port ? 0.014 : 0.024)), 400); x.fillText('实物图：' + Fm.src, cx2, h * 0.96); return;
    }
    x.textAlign = 'left'; x.textBaseline = 'middle'; x.font = '700 ' + Math.round(h * 0.075) + 'px ' + F(); x.fillText('器 谱', w * 0.05, h * 0.1);
    x.font = '600 ' + Math.round(h * 0.045) + 'px ' + F(); x.fillText(CQ.name() + ' · 第 ' + (CQ.save.jn || 1) + ' 程', w * 0.05, h * 0.19);
    var done = Math.max(CQ.save.done || 0, S.idx + (S.won ? 1 : 0)); if (S.mode === 'open' && !Fm) done = 0;
    CQ.LEVELS.forEach(function (d, i) { var y = h * 0.27 + i * h * 0.064, ok = i < done; x.strokeRect(w * 0.05, y - h * 0.022, h * 0.044, h * 0.044); if (ok) { x.beginPath(); x.moveTo(w * 0.05 + 3, y); x.lineTo(w * 0.05 + h * 0.018, y + h * 0.016); x.lineTo(w * 0.05 + h * 0.04, y - h * 0.018); x.lineWidth = 3; x.stroke(); x.lineWidth = 1; } x.font = (i === S.idx && S.mode === 'play' ? '700 ' : '400 ') + Math.round(h * 0.036) + 'px ' + F(); x.fillText(CQ.chLabel(d) + ' · ' + d.name, w * 0.05 + h * 0.07, y); });
    var vx = w * 0.72, vh = h * 0.6 * CQ.vfit(); CQ.vasePath(x, vx, h * 0.5, vh); x.lineWidth = 3; x.stroke(); x.lineWidth = 1;
    x.textAlign = 'center'; x.font = '700 ' + Math.round(h * 0.05) + 'px ' + F(); x.fillText(Fm ? Fm.name : '器形未定', vx, h * 0.88);
    x.font = '400 ' + Math.round(h * 0.034) + 'px ' + F(); x.fillText(CQ.qiLine(), w / 2, h * 0.96);
  }
  var DRAW = { amoled: drawAmoled, ips: drawIps, tft: drawTft, ink2: drawInk2, ink7: drawInk7 };
  function displaysTick() {
    var CQ = window.CQ; if (CQ.vpv() !== amoV) { amoV = CQ.vpv(); dirty.amoled = 1; }
    var ph = CQ.photo(); if (ph.ok !== HW._phOk) { HW._phOk = ph.ok; dirty.amoled = dirty.ink7 = 1; }
    Object.keys(DRAW).forEach(function (k) { if (dirty[k] && has(k)) push(k, DRAW[k]); });
  }

  // 展柜屏：只发状态，它自己画（showcase.html）
  var lastState = '';
  function stateTick() {
    var CQ = window.CQ, S = CQ.S, Fm = CQ.form(), d = S.def || CQ.LEVELS[0];
    var st = { t: 'state', v: VERSION, mode: S.mode, ph: S.op && S.op.ph, idx: S.idx, ch: CQ.chLabel(d) + ' · ' + d.name, name: CQ.name(), person: HW.inp.person, reveal: finRevealed,
      form: Fm ? { id: Fm.id, name: Fm.name, full: Fm.full, meta: Fm.meta, src: Fm.src } : null, no: CQ.qiNo(), why: Fm ? CQ.qiWhy() : '', line: CQ.qiLine(),
      vp: Fm ? null : CQ.vp().filter(function (q, i, a) { return a.length < 30 || i % 2 === 0 || i === a.length - 1; }).map(function (q) { return [+q[0].toFixed(3), +q[1].toFixed(3)]; }) };
    var js = JSON.stringify(st); if (js !== lastState || stateDirty) { lastState = js; stateDirty = 0; send('showcase', st); }
  }

  // ───────────── 闸门：两处“实物仪式”（只在对应设备在线时出现，都有跳过兜底）─────────────
  var gate = null;
  HW.gate = function (kind, idx, go) {
    var CQ = window.CQ;
    if (kind !== 'end') return false;
    if (idx === 4 && cap('io', 'kiln') && cfg.gateKiln !== false) { // 烧蓝：合上窑门，窑火才起
      gate = { kind: 'kiln', go: go, t0: now(), text: '合上窑门，窑火才起', skip: 10 };
      if (HW.inp.kiln) gate.text = '窑门已合上——窑火起了';
    } else if (idx === 7 && cap('io', 'tu') && cap('io', 'shi') && cfg.gateHands !== false) { // 复磨：放回器座，两只手一起按住
      gate = { kind: 'hands', go: go, t0: now(), text: !cap('io', 'stand') ? '「师」「徒」两只手，一起按住' : '铜胎放回器座，「师」「徒」一起按住', skip: 12 };
    } else return false;
    showGate(); checkGate(); return true;
  };
  function checkGate() {
    if (!gate) return; var t = now();
    if (gate.kind === 'kiln') { if (HW.inp.kiln && !gate.fire) { gate.fire = t; gate.text = '窑火起了'; showGate(); later(2.6, passGate); } }
    if (gate.kind === 'hands') {
      var ok = HW.inp.tu && HW.inp.shi && (!cap('io', 'stand') || HW.inp.stand);
      if (ok && !gate.both) gate.both = t; if (!ok) gate.both = 0;
      if (gate.both && t - gate.both > 1.0 && !gate.done) { gate.done = 1; gate.text = '「再磨一遍吧。」'; showGate(); pulse([255, 220, 150], 1, 2); later(1.4, passGate); }
    }
  }
  function passGate() { if (!gate) return; var g = gate; gate = null; hideGate(); g.go(); }
  HW.passGate = passGate;
  var gel = null;
  function showGate() {
    if (!gel) { gel = document.createElement('div'); gel.id = 'hwgate'; gel.innerHTML = '<p></p><button>跳过</button>'; document.getElementById('app').appendChild(gel); gel.querySelector('button').onclick = function (e) { e.stopPropagation(); passGate(); }; }
    gel.querySelector('p').textContent = gate.text; gel.classList.add('on'); document.documentElement.classList.add('hw-gate'); gel.classList.remove('skip'); dirty.tft = 1;
    var g = gate; later(gate.skip, function () { if (gate === g) gel.classList.add('skip'); });
  }
  function hideGate() { if (gel) gel.classList.remove('on'); document.documentElement.classList.remove('hw-gate'); dirty.tft = 1; }
  var tel = null;
  function toast(text, sec) { if (!tel) { tel = document.createElement('div'); tel.id = 'hwtoast'; document.getElementById('app').appendChild(tel); } tel.textContent = text; tel.classList.add('on'); var tk = tel._k = (tel._k || 0) + 1; later(sec || 3, function () { if (tel._k === tk) tel.classList.remove('on'); }); }
  HW.toast = toast;
  function addNfcLine() { var nc = $('namecard'); if (!nc || nc.querySelector('.n-nfc')) return; var p = document.createElement('p'); p.className = 'n-tip n-nfc'; p.textContent = '有名帖的话，轻触一下就好'; nc.insertBefore(p, $('nmok')); }

  function onDevChange(d) {
    renderPanel(); stateDirty = 1;
    if (HW.devs[d] && HW.devs[d].on) { dirty[d] = 1; lastSend[d] = 0; if (d === 'io') { servoPos = []; servoAll(); lastRGB = [-9, -9, -9]; } }
    var any = Object.keys(HW.devs).some(function (k) { return HW.devs[k].on && k !== 'showcase'; }); document.documentElement.classList.toggle('hw-on', any);
  }


  // ───────────── 第十三版：热敏「成器签」─────────────
  // 终章器成后约 6 秒自动出一张签（每一程只自动出一次；面板里可以补打）。排版、1-bit、ESC/POS 都在 js/qiprint.js。
  // 发给打印机的协议（分块 + 应答，串口和 WebSocket 都不会被 60 KB 的一整条消息噎住）：
  //   → {t:'print_begin', id, bytes, w, h, mm}    → {t:'print_chunk', id, seq, data:<base64，ESC/POS 原始字节>} ×n    → {t:'print_end', id}
  //   ← {t:'print_ack', id, seq}（每块写进打印机后回一次）  ← {t:'print_done', id}  ← {t:'print_err', id, msg}（缺纸、过热……）
  var job = null, printedJn = -1;
  HW.rawPrinter = null; // Web Serial 直连的打印机（不经过 ESP32 / bridge）：HW.printerSerial()
  function slipData(cb) {
    var CQ = window.CQ, F = CQ.form(), ph = CQ.photo(), q = CQ.save.qi || {}, tries = 0;
    if (!F) return cb(null);
    (function wait() { // 器的照片在定形后才解码；还没好就等一下（只用它的剪影和耳柄）
      if (!(ph.img && (ph.img.naturalWidth || ph.img.width)) && tries++ < 30) { ph = CQ.photo(); return later(0.1, wait); }
      cb({ form: F, img: ph.img, name: CQ.name(), no: CQ.qiNo(), date: CQ.cnDate(new Date()), why: CQ.qiWhy(),
        stats: { steps: q.steps | 0, knocks: q.knocks | 0, turns: q.turns | 0, mins: Math.max(1, Math.round((q.secs || 0) / 60)) },
        trails: CQ.trails(), chapters: (CQ.CRAFT || CQ.LEVELS).map(function (d) { return d.name; }), ge: CQ.qige ? CQ.qige() : null, craft: CQ.craftLine ? CQ.craftLine() : '' }); // 第十五版：器格星图要的八维
    })();
  }
  HW.slip = function (cb, width) { slipData(function (D) { cb(D && window.QIPRINT ? QIPRINT.render(D, { width: width || (HW.devs.printer && HW.devs.printer.w) || 576 }) : null, D); }); };
  HW.print = function (why) {
    var CQ = window.CQ; if (!window.QIPRINT || job) return false;
    if (why === 'auto' && printedJn === CQ.save.jn) return false; // 同一程不自动出第二张
    if (!has('printer') && !HW.rawPrinter) { toast('没有接打印机'); return false; }
    var dv = Object.assign({}, DEFS.printer, HW.devs.printer || {});
    slipData(function (D) {
      if (!D) return; var c = QIPRINT.render(D, { width: dv.w }), bytes = QIPRINT.escpos(c, { band: dv.band, cut: dv.cut !== false, feed: dv.feed, heat: dv.heat, density: dv.density });
      printedJn = CQ.save.jn; HW.lastSlip = c; HW.printing = true; dirty.tft = 1; toast('成器签正在出纸……', 6); pulse([255, 214, 140], 0.5, 1.2);
      if (HW.rawPrinter) { HW.rawPrinter.write(bytes).then(function () { printDone(); }, function (e) { printErr(String(e)); }); return; }
      job = { id: 'p' + Date.now().toString(36), bytes: bytes, seq: 0, n: Math.ceil(bytes.length / dv.chunk), chunk: dv.chunk, t: now(), retry: 0 };
      send('printer', { t: 'print_begin', id: job.id, bytes: bytes.length, w: c.width, h: c.height, mm: Math.round(c.height / 8), n: job.n });
      sendChunk();
    });
    return true;
  };
  function sendChunk() {
    if (!job) return; var j = job;
    if (j.seq >= j.n) { send('printer', { t: 'print_end', id: j.id }); j.ended = now(); return; }
    var a = j.seq * j.chunk; send('printer', { t: 'print_chunk', id: j.id, seq: j.seq, data: b64(j.bytes.subarray(a, Math.min(j.bytes.length, a + j.chunk))) }); j.sent = now();
  }
  function onPrintMsg(m) {
    if (!job || (m.id && m.id !== job.id)) return;
    if (m.t === 'print_ack' && m.seq === job.seq) { job.seq++; job.retry = 0; sendChunk(); }
    else if (m.t === 'print_done') printDone();
    else if (m.t === 'print_err') printErr(m.msg);
  }
  function printDone() { HW.lastPrint = { ok: true, t: now() }; job = null; HW.printing = false; dirty.tft = 1; toast('签打好了——从匣子的出纸口取走它', 6); pulse([255, 230, 170], 0.8, 1.0); }
  function printErr(msg) { HW.lastPrint = { ok: false, msg: msg || '', t: now() }; job = null; HW.printing = false; dirty.tft = 1; toast('成器签没打出来：' + (msg || '看看纸和电源') + '（面板里可以补打）', 8); }
  function printTick(t) { // 一块 3 秒没回应：重发一次；还不行就放弃。全部发完 60 秒没回 done，当作打完了
    if (!job) return;
    if (job.ended) { if (t - job.ended > 60) printDone(); return; }
    if (t - job.sent > 3) { if (job.retry++ < 1) sendChunk(); else printErr('打印机没有应答'); }
  }
  HW.printerSerial = async function (baud) { // 打印机本身是 USB 虚拟串口（CDC）时，可以不要中转、直接从浏览器写
    if (!navigator.serial) { toast('这个浏览器不支持 Web Serial（用 Chrome / Edge）'); return; }
    var port = await navigator.serial.requestPort(); await port.open({ baudRate: baud || 115200 }); var w = port.writable.getWriter();
    HW.rawPrinter = { write: async function (u) { for (var i = 0; i < u.length; i += 1024) await w.write(u.subarray(i, i + 1024)); }, port: port };
    toast('打印机已直连'); renderPanel();
  };

  // ───────────── 主循环（20 Hz）─────────────
  function step() {
    if (!window.CQ) return; var t = now();
    var due = timers.filter(function (q) { return q.at <= t; }); timers = timers.filter(function (q) { return q.at > t; }); due.forEach(function (q) { try { q.fn(); } catch (e) { } });
    try { lightTick(t); displaysTick(); printTick(t); if (Math.floor(t * 2) !== HW._st) { HW._st = Math.floor(t * 2); stateTick(); } checkGate(); } catch (e) { if (window.console) console.warn('[hw]', e); }
    if (turntable && t - turntable > 6.5) { turntable = t; servo(0, servoPos[0] > 90 ? 20 : 160, 6000); } // 终章：器座转台慢慢转
    if (window.CQ.S.mode !== 'fin') turntable = 0;
  }
  HW.step = step; setInterval(function () { if (!HW.manual) step(); }, 50); // HW.manual：录制时由驱动逐帧调用 HW.step()
  // 虚拟连接：演示视频 / 自动化测试用，把消息直接喂进来、把发出的消息直接拿走
  HW.virtual = function (label, onSend) { var c = addConn({ kind: 'virt', label: label || '虚拟', up: true, send: onSend }); return { feed: function (m) { handle(m, c); }, conn: c }; };

  // ───────────── 设备面板（Shift+H，或地址后加 ?hwpanel）─────────────
  var panel = null;
  function renderPanel() {
    if (!panel) return; var h = '<h3>硬件 · 第十六版</h3><div class="hp-c">';
    HW.conns.forEach(function (c) { h += '<div><i class="' + (c.up ? 'on' : '') + '"></i>' + c.label + '</div>'; }); h += '</div><div class="hp-d">';
    Object.keys(DEFS).forEach(function (k) { var d = HW.devs[k], on = d && d.on; h += '<label><i class="' + (on ? 'on' : '') + '"></i><input type="checkbox" data-dev="' + k + '"' + (cfg['off_' + k] ? '' : ' checked') + '> ' + (DEFS[k].name) + (on && d.fmt ? ' <small>' + d.w + '×' + d.h + ' ' + d.fmt + '</small>' : '') + '</label>'; });
    h += '</div><div class="hp-b"><input id="hpws" placeholder="ws://192.168.4.1:81" value="' + ((cfg.ws || [])[0] || '') + '"><button id="hpwsb">连接</button></div>';
    h += '<div class="hp-b"><button id="hpser">连接 USB 串口</button><button id="hptest">自检</button><button id="hpprint">补打成器签</button><button id="hpprs">打印机串口直连</button><a href="hwsim.html" target="_blank">打开模拟器</a><a href="showcase.html" target="_blank">打开展柜屏</a></div><pre id="hplog"></pre><button id="hpx">关闭</button>';
    panel.innerHTML = h; panelLog();
    panel.querySelectorAll('input[data-dev]').forEach(function (cb) { cb.onchange = function () { cfg['off_' + cb.dataset.dev] = !cb.checked; saveCfg(); }; });
    $('hpwsb').onclick = function () { var u = $('hpws').value.trim(); if (!/^wss?:\/\//.test(u)) return; cfg.ws = [u]; saveCfg(); HW.conns.filter(function (c) { return c.kind === 'ws'; }).forEach(function (c) { c.close(); }); openWS(u); };
    $('hpser').onclick = function () { HW.serial(); }; $('hptest').onclick = function () { HW.selfTest(); }; $('hpprint').onclick = function () { if (!window.CQ.form()) toast('还没成器'); else HW.print('manual'); }; $('hpprs').onclick = function () { HW.printerSerial(+(prompt('打印机波特率', '115200') || 115200)); }; $('hpx').onclick = function () { panel.remove(); panel = null; };
  }
  function panelLog() { var e = panel && panel.querySelector('#hplog'); if (e) e.textContent = HW.log.slice(-14).join('\n'); }
  HW.panel = function () { if (panel) { panel.remove(); panel = null; return; } panel = document.createElement('div'); panel.id = 'hwpanel'; document.body.appendChild(panel); renderPanel(); };
  window.addEventListener('keydown', function (e) { if (e.key === 'H' && e.shiftKey && !(e.target && e.target.tagName === 'INPUT')) HW.panel(); });
  if (qs.has('hwpanel')) setTimeout(HW.panel, 300);

  var css = document.createElement('style');
  css.textContent = '#hwgate{position:absolute;left:50%;bottom:max(150px,22vh);transform:translateX(-50%);z-index:8;text-align:center;color:#f3ead6;opacity:0;pointer-events:none;transition:opacity .6s}' +
    '#hwgate.on{opacity:1}.hw-gate #endgo{visibility:hidden}#hwgate p{white-space:nowrap;max-width:calc(100vw - 32px);overflow:hidden;font-size:min(calc(18px*var(--k,1)),4.6vw);letter-spacing:.3em;padding:12px 22px;background:rgba(14,11,18,.72);border:1px solid rgba(232,196,106,.6);text-shadow:0 1px 8px rgba(0,0,0,.5)}' +
    '#hwgate button{margin-top:12px;font-size:calc(12px*var(--k,1));letter-spacing:.4em;padding:6px 14px;border:1px solid rgba(232,196,106,.45);color:#efe8da;opacity:0;pointer-events:none;transition:opacity .6s}#hwgate.on.skip button{opacity:.75;pointer-events:auto}' +
    '#hwtoast{position:absolute;left:50%;top:max(70px,10vh);transform:translateX(-50%);z-index:9;font-size:calc(13px*var(--k,1));letter-spacing:.2em;color:#f3ead6;padding:8px 16px;background:rgba(14,11,18,.8);border:1px solid rgba(232,196,106,.5);opacity:0;pointer-events:none;transition:opacity .5s}#hwtoast.on{opacity:1}' +
    '#hwpanel{position:fixed;right:12px;top:12px;z-index:50;width:min(420px,calc(100% - 24px));max-height:calc(100% - 24px);overflow:auto;background:rgba(12,10,16,.95);color:#efe8da;border:1px solid #8a7440;padding:12px 14px;font:12px/1.6 system-ui,sans-serif;-webkit-user-select:text;user-select:text}' +
    '#hwpanel h3{font-size:13px;color:#d9b45a;margin-bottom:6px}#hwpanel i{display:inline-block;width:8px;height:8px;border-radius:50%;background:#555;margin-right:6px}#hwpanel i.on{background:#4c4}#hwpanel label{display:block}#hwpanel small{opacity:.6}' +
    '#hwpanel .hp-b{display:flex;gap:6px;flex-wrap:wrap;margin:8px 0}#hwpanel input#hpws{flex:1;min-width:0;background:#222;color:#eee;border:1px solid #555;padding:3px 6px}#hwpanel button,#hwpanel a{border:1px solid #8a7440;padding:3px 8px;color:#efe8da;text-decoration:none;font-size:12px}#hwpanel pre{background:#000;color:#9c9;padding:6px;font-size:11px;max-height:180px;overflow:auto;white-space:pre-wrap}';
  document.head.appendChild(css);
})();
