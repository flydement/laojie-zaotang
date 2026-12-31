/* 老街澡堂 - 模拟核心(无 DOM,浏览器与 node 通用) */
var Sim = (function () {
  'use strict';
  var PH_NAME = ['早市', '午后', '晚市'];
  var PH_START = [300, 780, 1080]; // 分钟
  var PH_TICKS = [27, 24, 24];     // 每 tick 10 分钟
  var WD = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
  var SEASON = { 10: 1.05, 11: 1.15, 12: 1.25, 1: 1.25, 2: 0.98, 3: 0.62, 4: 0.6, 5: 0.6, 6: 0.47, 7: 0.45, 8: 0.5, 9: 0.66 };
  var REP_LV = [0, 80, 260, 650, 1300];
  var REP_F = [0.8, 0.85, 0.9, 0.95, 1.0];
  var LV_NAME = ['', '井亭街老澡堂', '街坊浴室', '老城洗浴中心', '城市老字号浴场'];
  var TEAS = ['茉莉花茶', '大碗茶', '浓茶加姜片', '白开水', '红糖姜茶', '汽水', '自带茶叶'];
  var GROUPS = {
    elder:  { name: '退休老人', pref: 41, rub: 0.25, foot: 0.05, hair: 0.2, tea: 0.6, towel: 0.3 },
    office: { name: '上班族',   pref: 40, rub: 0.5,  foot: 0.12, hair: 0.03, tea: 0.3, towel: 0.4 },
    labor:  { name: '体力劳动者', pref: 43, rub: 0.6, foot: 0.08, hair: 0.05, tea: 0.4, towel: 0.3 },
    family: { name: '家庭',     pref: 39, rub: 0.2,  foot: 0.05, hair: 0.05, tea: 0.7, towel: 0.5 },
    young:  { name: '探店年轻人', pref: 40, rub: 0.4, foot: 0.1, hair: 0.0, tea: 0.5, towel: 0.5 }
  };
  var GW = [
    { elder: 70, office: 5, labor: 10, family: 5, young: 10 },
    { elder: 25, office: 10, labor: 35, family: 10, young: 20 },
    { elder: 5, office: 55, labor: 20, family: 5, young: 15 }
  ];
  var REG_DEF = [
    { id: 'gu', name: '老顾头', who: '退休搬运工', ph: 0, temp: 42, force: '重', tea: '茉莉花茶', iron: 30, start: 1, bring: ['elder'], story: '在这澡堂泡了四十年,能讲出每任老板的故事。' },
    { id: 'chen', name: '陈伯', who: '退休教师', ph: 0, temp: 40, force: '轻', tea: '自带茶叶', iron: 25, start: 1, bring: [], story: '儿子在国外,每周来寄一张明信片。' },
    { id: 'lin', name: '林师傅', who: '出租车司机', ph: 2, temp: 41, force: '中', tea: '白开水', iron: 20, start: 1, bring: [], story: '总在交班后来,熟门熟路,不聊天。' },
    { id: 'qiang', name: '阿强', who: '水产市场摊主', ph: 1, temp: 43, force: '重', tea: '浓茶加姜片', iron: 20, bring: [], story: '凌晨进货,泡完澡回去补觉。' },
    { id: 'zhou', name: '小周', who: '年轻上班族', ph: 2, temp: 39, force: '中', tea: '大碗茶', iron: 20, bring: ['young', 'young'], story: '爱拍老瓷砖和蒸汽,带朋友来探店。' },
    { id: 'liu', name: '大刘', who: '工地班组长', ph: 2, temp: 43, force: '重', tea: '大碗茶', iron: 20, bring: ['labor', 'labor', 'labor', 'labor'], story: '会带一整班组来,吵闹但消费高。' },
    { id: 'dou', name: '小豆丁', who: '小学生(跟爷爷来)', ph: 1, wk: 1, temp: 38, force: '不搓', tea: '汽水', iron: 20, bring: ['elder'], story: '怕烫,爱喝汽水,爷爷是熟客。' },
    { id: 'zhang', name: '张姨', who: '退休裁缝', ph: 1, wk: 1, temp: 40, force: '轻', tea: '红糖姜茶', iron: 20, female: 1, bring: ['elder'], story: '女宾区开放后成为核心熟客。' }
  ];
  var STAFF_DEF = [
    { id: 'zheng', name: '老郑', skill: 'rub', art: 5, clients: 8, temper: '倔', base: 1200, rate: 0.45, hired: true, force: '重' },
    { id: 'chen', name: '大陈', skill: 'rub', art: 4, clients: 3, temper: '普通', base: 800, rate: 0.40, hired: true, force: '中' },
    { id: 'ji', name: '小纪', skill: 'foot', art: 5, clients: 5, temper: '温和', base: 900, rate: 0.45, hired: false, fee: 500 },
    { id: 'song', name: '老宋', skill: 'hair', art: 4, clients: 4, temper: '随和', base: 700, rate: 0.35, hired: false, fee: 500, only: 1 },
    { id: 'liuj', name: '刘姐', skill: 'rub', art: 4, clients: 0, temper: '温和', base: 800, rate: 0.40, hired: false, fee: 500, female: 1, force: '中' }
  ];
  var PRICE = { ticket: 22, rub: 28, foot: 38, hair: 22, tea: 6, towel: 5, elder: 15, card: 198, family: 68 };
  var TIER = { '实惠': { m: 0.85, f: 1.15, s: 4 }, '常规': { m: 1, f: 1, s: 0 }, '精品': { m: 1.2, f: 0.9, s: -6 } };

  var UPG = [
    { id: 'gas', name: '新燃气炉', cost: 22000, lv: 1, desc: '故障率 1.5%、水温波动小,日耗能更高', ok: function (S) { return S.boiler.type === 'coal'; } },
    { id: 'bed', name: '搓澡床 +2', cost: 6000, lv: 1, desc: '搓澡床 2→4', ok: function (S) { return S.fac.beds < 4; } },
    { id: 'shower', name: '淋浴位 +4', cost: 5000, lv: 1, desc: '淋浴 4→8,分流高峰', ok: function (S) { return S.fac.showers < 8; } },
    { id: 'locker', name: '更衣柜扩容', cost: 3000, lv: 1, desc: '30→60 柜,同时容纳上限提高', ok: function (S) { return S.fac.lockers < 60; } },
    { id: 'chair', name: '休息厅扩容', cost: 4000, lv: 2, desc: '躺椅 6→15,留客、茶水更多', ok: function (S) { return S.fac.chairs < 15; } },
    { id: 'foot', name: '修脚椅 +1', cost: 3500, lv: 1, desc: '修脚椅 1→2', ok: function (S) { return S.fac.foot < 2; } },
    { id: 'hair', name: '剃头椅', cost: 2500, lv: 2, desc: '解锁剃头与老宋(午后)', ok: function (S) { return S.fac.hair < 1; } },
    { id: 'female', name: '女宾区', cost: 18000, lv: 2, desc: '解锁女宾客群、刘姐、张姨', ok: function (S) { return !S.fac.female; } },
    { id: 'steam', name: '汗蒸房', cost: 25000, lv: 2, desc: '每位客人多付 ¥12 的概率大,冬季更旺,日耗能 +¥100', ok: function (S) { return !S.fac.steam; } },
    { id: 'jacuzzi', name: '按摩池', cost: 12000, lv: 3, desc: '池区容量 +10,满意度 +3', ok: function (S) { return !S.fac.jacuzzi; } },
    { id: 'canteen', name: '小食堂', cost: 15000, lv: 3, desc: '茶点收入翻倍', ok: function (S) { return !S.fac.canteen; } },
    { id: 'brand', name: '文旅联名', cost: 30000, lv: 4, desc: '探店客大增,口碑 +100', ok: function (S) { return !S.fac.brand; } }
  ];

  // ---------- 工具 ----------
  function rnd(S) { // mulberry32
    S.seed = (S.seed + 0x6D2B79F5) | 0;
    var t = S.seed;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  function rint(S, a, b) { return a + Math.floor(rnd(S) * (b - a + 1)); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function poisson(S, m) {
    if (m <= 0) return 0;
    if (m > 30) { var u = rnd(S) + rnd(S) + rnd(S) + rnd(S) - 2; return Math.max(0, Math.round(m + u * Math.sqrt(m) * 1.73)); }
    var L = Math.exp(-m), k = 0, p = 1;
    do { k++; p *= rnd(S); } while (p > L);
    return k - 1;
  }
  function pick(S, arr) { return arr[Math.floor(rnd(S) * arr.length)]; }
  function weighted(S, w) {
    var tot = 0, k; for (k in w) tot += w[k];
    var r = rnd(S) * tot;
    for (k in w) { r -= w[k]; if (r <= 0) return k; }
    return k;
  }
  function log(S, msg, cls) { S.log.push({ d: S.day, m: msg, c: cls || '' }); if (S.log.length > 60) S.log.shift(); }
  function cal(S) {
    var day = S.day, m = ((9 + Math.floor(day / 30)) % 12) + 1;
    return { month: m, dom: (day % 30) + 1, wd: day % 7, year: 1 + Math.floor((day + 9 * 30) / 360) - 0 };
  }
  function repLevel(S) { var l = 0; for (var i = 0; i < REP_LV.length; i++) if (S.rep >= REP_LV[i]) l = i; return l; }
  function money(S, v) { S.money += v; }
  function spend(S, v, key) { S.money -= v; S.led[key] += v; S.led.pre += v; }
  function regs(S) { return S.regs.filter(function (r) { return r.unlocked && !r.gone; }); }
  function staffOn(S, ph, skill, female) {
    return S.staff.filter(function (s) {
      if (!s.hired || s.gone || s.off) return false;
      if (!s.onDuty[ph]) return false;
      if (s.only !== undefined && s.only !== ph) return false;
      if (skill && s.skill !== skill) return false;
      if (skill === 'rub') { if (!!s.female !== !!female) return false; }
      return true;
    });
  }
  function ironSum(S) { return regs(S).reduce(function (a, r) { return a + r.iron; }, 0); }

  // ---------- 新游戏 ----------
  function newGame(seed) {
    var S = {
      v: 2, appr: null, apprN: 0, tut: 0, seed: (seed === undefined ? Date.now() : seed) | 0,
      day: 0, phase: 0, tick: 0, mode: 'plan', // plan | run | close | summary | end
      money: 50000, rep: 0, served: 0, level: 1, upgrades: 0,
      temp: 38, target: 41, turb: 10, noDisinfect: false,
      boiler: { type: 'coal', maintUntil: -1, faulty: false, limp: false },
      fac: { pool: 25, beds: 2, showers: 4, lockers: 30, chairs: 6, foot: 1, hair: 0, female: false, steam: false, jacuzzi: false, canteen: false, brand: false, mat: false },
      filters: 6, filterDiscount: false, cardUses: 0, cardCash: 0, loan: false, debtJobs: 0, debtDays: 0,
      price: { tier: '常规', elder: true, family: true }, auto: false,
      ap: 4, matLaid: false, patrolled: false, closed: false, closedUntil: -1,
      weather: '晴', dayMult: 1, fuelMult: 1, fuelNote: '', rival: { open: false, promoUntil: -1, factor: 1 }, rivalBoost: 0,
      sweet: -1, influencer: false, energyBase: 220,
      staff: STAFF_DEF.map(function (d) { var s = JSON.parse(JSON.stringify(d)); s.stamina = 100; s.mood = 70; s.onDuty = [true, true, true]; s.phServed = 0; s.acc = 0; s.off = false; s.gone = false; return s; }),
      boilerman: { name: '老孙', mood: 70, off: false },
      regs: REG_DEF.map(function (d) { var r = JSON.parse(JSON.stringify(d)); r.unlocked = !!d.start; r.gone = false; r.met = false; r.miss = 0; r.sel = d.tea === '自带茶叶' ? '大碗茶' : '大碗茶'; r.visits = 0; r.last = 0; return r; }),
      cust: [], regSched: [], arr: [], q: { rub: [], rubF: [], foot: [], hair: [] },
      led: null, summary: null, hist: [], log: [], eventQueue: [], pending: null, flags: {}, infoToday: 0,
      hygiene: 'B', lastInspect: '', stats: { totalRev: 0, accidents: 0, quits: 0 }, ended: null, hint: ''
    };
    S.regs.forEach(function (r) { if (r.id === 'gu') r.sel = '大碗茶'; });
    newLedger(S);
    log(S, '10 月 1 日,井亭街老澡堂重新开张。街坊还不晓得。', 'good');
    prepDay(S);
    return S;
  }
  function newLedger(S) {
    S.led = { ticket: 0, svc: 0, tea: 0, card: 0, energy: 0, comm: 0, supply: 0, other: 0, guests: 0, satSum: 0, pre: 0, lost: 0, away: 0, turbSum: 0, turbN: 0, repGain: 0 };
  }

  // ---------- 客流预测 ----------
  function meanFor(S, ph) {
    if (S.closed || S.day < S.closedUntil) return 0;
    var c = cal(S), wd = c.wd, base = [22, 10, 16][ph];
    var m = base * SEASON[c.month] * (S.weather === '雨' ? 0.9 : S.weather === '寒潮' ? 1.25 : S.weather === '高温' ? 1.05 : 1);
    m *= REP_F[repLevel(S)];
    if (wd === 2) { if (ph === 0) m *= 0.85; if (ph === 2) m *= 1.1; }
    if (wd === 4 || wd === 5) { if (ph === 2) m *= 1.3; }
    if (wd >= 5 && ph === 1) m *= 1.3;
    if (wd === 6) m *= 1.1;
    var T = TIER[S.price.tier]; m *= T.f;
    if (ph === 0 && S.price.elder) m *= 1.08;
    m *= S.rival.factor * S.dayMult * (1 + ironSum(S) / 2500);
    if (S.fac.steam && (c.month >= 11 || c.month <= 2)) m *= 1.1;
    if (S.fac.brand) m *= 1.15;
    if (S.sweet >= S.day) m *= 1.05;
    m += staffOn(S, ph).reduce(function (a, s) { return a + s.clients * 0.07 * (s.share ? 1.5 : 1); }, 0);
    return m;
  }
  function weights(ph) {
    var n = PH_TICKS[ph], w = [], i;
    for (i = 0; i < n; i++) {
      var x = i / (n - 1);
      var v = ph === 0 ? (i < 9 ? 0.3 : 1) * (1.3 - x) : ph === 1 ? 0.6 + Math.sin(x * Math.PI) : (i < 12 ? 1.6 : 0.6) * (1.2 - x * 0.5);
      w.push(v);
    }
    return w;
  }

  // ---------- 每日 ----------
  function prepDay(S) {
    var c = cal(S), r = rnd(S), w = '晴';
    if (c.month >= 11 || c.month <= 2) { if (r < 0.1) w = '寒潮'; else if (r < 0.25) w = '雨'; }
    else if (c.month >= 6 && c.month <= 8) { if (r < 0.2) w = '高温'; else if (r < 0.4) w = '雨'; }
    else if (r < 0.2) w = '雨';
    S.boiler.limp = false; S.weather = w; S.dayMult = 1; S.influencer = false; S.infoToday = 0;
    S.matLaid = false; S.closed = false;
    S.energyBase = S.boiler.type === 'coal' ? rint(S, 180, 260) : rint(S, 320, 420);
    S.boilerman.off = rnd(S) < 0.04;
    S.staff.forEach(function (s) { s.off = false; if (s.hired && !s.gone && s.stamina <= 0) { s.off = true; s.stamina = 40; log(S, s.name + ' 累垮了,今天请假。', 'bad'); } });
    S.phase = 0; S.tick = 0; S.mode = 'plan'; resetAp(S);
    S.hint = hintFor(S);
    S.regs.forEach(function (rg) { rg.here = false; });
  }
  function hintFor(S) {
    var h = [
      '第 1 天:点火,把水温调到 41℃,迎接老顾头。看"熟客"页里他的偏好:42℃、重手、茉莉花茶。',
      '第 2 天:留意浊度。客人多了池水会浑,用"过滤""换水""巡池"处理(每时段 4 点行动点)。也可开"自动维护"。',
      '第 3 天:晚市是高峰。上班族等位超过 15 分钟会不满,看师傅排班与排队。',
      '第 4 天:地面湿滑会有人摔倒。买一块防滑垫(改造页),每天早上铺一次。卫生评级看日结。',
      '第 5 天:师傅有脾气。心情低时会提要求,谈不拢会被对面挖走。',
      '第 6 天:月卡是预收款,不是纯利润,账本里的"预收负债"要看。',
      '第 7 天:周结算。看看改造页:女宾区、汗蒸房、锅炉。'
    ];
    return S.day < 7 ? h[S.day] : '';
  }

  function resetAp(S) { S.ap = 4 - (S.boilerman.off ? 1 : 0); }
  // ---------- 阶段 ----------
  function startPhase(S) {
    if (S.mode !== 'plan' || S.pending) return;
    var ph = S.phase, B = S.boiler, i;
    S.patrolled = false;
    S.staff.forEach(function (s) { s.phServed = 0; s.acc = 0; });
    if (ph === 0) {
      // 晨检:预热 + 故障
      var rate = B.type === 'coal' ? 0.6 : 0.9;
      S.temp = Math.min(S.target, 36 + rate * 6);
      var fp = (B.type === 'coal' ? 0.05 : 0.015) * (S.day <= B.maintUntil ? 0.4 : 1);
      if (S.flags.faultDay !== S.day && S.day > 1 && rnd(S) < fp) { S.flags.faultDay = S.day; S.pending = { id: 'boilerFault', d: {} }; return; }
    }
    if (S.fac.mat && !S.matLaid && ph === 0) { S.matLaid = true; }
    if (S.day === 0 && ph === 0 && !S.flags.firstReg) {
      S.flags.firstReg = 1;
    }
    // 熟客到店安排
    S.regSched = [];
    var wk = cal(S).wd >= 5;
    regs(S).forEach(function (r) {
      if (r.ph !== ph) return;
      if (r.wk && !wk) return;
      if (r.female && !S.fac.female) return;
      if (S.day === 0 && r.id === 'gu') { S.regSched.push({ t: 10, id: r.id }); return; }
      if (rnd(S) < 0.55 + r.iron / 250) S.regSched.push({ t: rint(S, 8, Math.min(16, PH_TICKS[ph] - 8)), id: r.id });
    });
    // 到店计划
    var mean = meanFor(S, ph), w = weights(ph), sum = w.reduce(function (a, b) { return a + b; }, 0);
    S.arr = w.map(function (x) { return mean * x / sum; });
    S.mode = S.arr.every(function (x) { return x === 0; }) && S.regSched.length === 0 ? 'run' : 'run';
    if (S.day < S.closedUntil) log(S, '停业整改中,本时段不营业。', 'bad');
    else if (S.closed) log(S, '本时段暂停营业。', 'bad');
  }

  function spawn(S, g, reg) {
    var G = GROUPS[g], ph = S.phase, c = cal(S), T = TIER[S.price.tier];
    var cap = S.fac.lockers;
    if (S.cust.length >= cap) { S.led.away++; S.rep = Math.max(0, S.rep - 0.3); return null; }
    var cu = {
      g: g, name: reg ? reg.name : G.name, reg: reg ? reg.id : null, pref: reg ? reg.temp : G.pref + (rnd(S) - 0.5) * 2,
      stay: rint(S, 6, 9), age: 0, pen: 0, n: 0, bonus: 0, waitPen: 0, want: {}, done: {}, wait: 0, priceMod: T.s
    };
    cu.pref = Math.round(cu.pref * 2) / 2;
    // 票价
    var tk = PRICE.ticket * T.m, paidCard = false;
    if (g === 'elder' && ph === 0 && S.cardUses > 0 && rnd(S) < 0.6) { S.cardUses--; S.led.card += 9.9; paidCard = true; tk = 0; }
    else if (g === 'elder' && ph === 0 && S.price.elder) { tk = PRICE.elder * T.m; cu.priceMod += 3; }
    else if (g === 'family' && S.price.family && c.wd >= 5) { tk = PRICE.family / 3; cu.priceMod += 3; }
    S.led.ticket += tk;
    // 服务意愿
    var female = reg && reg.female;
    var rubP = G.rub, footP = G.foot, hairP = (ph === 1 ? G.hair : 0);
    if (reg) { rubP = reg.force === '不搓' ? 0 : 0.85; footP = 0.05; hairP = 0.05; }
    if (rnd(S) < rubP) cu.want.rub = 1;
    if (S.fac.foot && staffOn(S, ph, 'foot').length && rnd(S) < footP) cu.want.foot = 1;
    if (S.fac.hair && staffOn(S, ph, 'hair').length && rnd(S) < hairP) cu.want.hair = 1;
    if (cu.want.rub) (female ? S.q.rubF : S.q.rub).push(cu);
    if (cu.want.foot) S.q.foot.push(cu);
    if (cu.want.hair) S.q.hair.push(cu);
    // 茶水毛巾
    var tp = G.tea * (S.fac.canteen ? 1.2 : 1);
    if (S.fac.chairs >= 12) tp *= 1.15;
    if (reg) {
      if (reg.sel !== '自带茶叶') { S.led.tea += PRICE.tea * T.m * (S.fac.canteen ? 2 : 1); S.led.supply += 1.5; }
      // 匹配
      var m = 0;
      if (Math.abs(S.temp - reg.temp) <= 1) m++;
      if (reg.sel === reg.tea) m++;
      var fo = reg.force === '不搓' || staffOn(S, ph, 'rub', female).some(function (s) { return s.force === reg.force; });
      if (fo) m++;
      cu.bonus += m * 5; cu.match = m; reg.met = true; reg.visits++; reg.here = true;
      if (m >= 3) { reg.iron = Math.min(100, reg.iron + 2); reg.miss = 0; log(S, reg.name + ' 全部对上了偏好,铁杆 +2。', 'good'); }
      else if (m === 2) { reg.miss = 0; reg.iron = Math.min(100, reg.iron + 1); }
      else {
        reg.miss++;
        var bad = [];
        if (Math.abs(S.temp - reg.temp) > 1) bad.push('水温不对(要' + reg.temp + '℃)');
        if (reg.sel !== reg.tea) bad.push('茶不对(要' + reg.tea + ')');
        if (!fo) bad.push('没有' + reg.force + '手的师傅');
        log(S, reg.name + ' 不太满意:' + bad.join('、') + '。', 'bad');
        if (reg.miss >= 2) { reg.iron -= 4; log(S, reg.name + ' 连续两次失落,铁杆 -4。', 'bad'); }
      }
      // 带客
      if (reg.iron >= 40) reg.bring.forEach(function (bg) { if (S.cust.length < cap) spawn(S, bg, null); });
    } else {
      if (rnd(S) < tp) { S.led.tea += PRICE.tea * T.m * (S.fac.canteen ? 2 : 1); S.led.supply += 1.5; cu.bonus += 5; }
      if (rnd(S) < G.towel) { S.led.tea += PRICE.towel * T.m; S.led.supply += 1; cu.bonus += 3; }
      if (S.fac.steam && rnd(S) < 0.35 + (cal(S).month >= 11 || cal(S).month <= 2 ? 0.2 : 0)) { S.led.svc += 12 * T.m; cu.bonus += 4; S.led.supply += 2; }
    }
    S.led.supply += 4; // 耗材水电
    S.led.guests++;
    S.cust.push(cu);
    S.served++;
    // 浊度
    S.turb = Math.min(100, S.turb + 1.5 + rnd(S));
    return cu;
  }

  function serveQueues(S) {
    var ph = S.phase, wk = cal(S).wd, heavy = (wk === 4 || wk === 5) ? 2 : 1;
    [['rub', 'rub', false, S.fac.beds, 0.67, 'rub'], ['rubF', 'rub', true, S.fac.beds, 0.67, 'rub'], ['foot', 'foot', false, S.fac.foot, 0.5, 'foot'], ['hair', 'hair', false, S.fac.hair, 0.5, 'hair']].forEach(function (d) {
      var q = S.q[d[0]], servers = staffOn(S, ph, d[1], d[2]).slice(0, d[3]);
      servers.forEach(function (s) {
        var cap = 8 + s.art * 2;
        s.acc += d[4] * (s.stamina < 20 ? 0.5 : 1) * (0.7 + s.art * 0.06);
        while (s.acc >= 1 && q.length && s.phServed < cap) {
          var cu = q.shift();
          if (cu.left) continue;
          s.acc -= 1; s.phServed++;
          var price = PRICE[d[5]] * TIER[S.price.tier].m;
          S.led.svc += price; S.led.comm += price * s.rate; S.led.supply += d[5] === 'foot' ? 5 : 0;
          cu.bonus += ({ rub: 10, foot: 12, hair: 8 })[d[5]] * (0.75 + s.art * 0.05);
          cu.done[d[5]] = 1;
          s.stamina = Math.max(0, s.stamina - 1.8 * heavy);
          if (s.phServed >= cap && s.stamina < 40) s.mood = Math.max(0, s.mood - 2);
        }
        if (s.acc > 1.5) s.acc = 1.5;
      });
      // 无人服务或太久:放弃
      q.forEach(function (cu) { cu.wait++; });
    });
  }

  function endPhase(S) {
    var ph = S.phase;
    // 离店结算:未完成服务的直接走
    S.cust.slice().forEach(function (cu) { leave(S, cu, true); });
    S.cust = []; S.q = { rub: [], rubF: [], foot: [], hair: [] };
    // 体力恢复 / 疲劳
    S.staff.forEach(function (s) { if (s.hired && !s.gone) { s.stamina = Math.min(100, s.stamina + (s.onDuty[ph] ? 6 : 14)); if (s.stamina < 30) s.mood = Math.max(0, s.mood - 3); } });
    // 带病运行事故
    if (S.boiler.limp && rnd(S) < 0.4) {
      S.stats.accidents++; var pay = rint(S, 800, 1200); spend(S, pay, 'other'); S.rep = Math.max(0, S.rep - 15);
      log(S, '带病运行的锅炉出了事故,赔付 ¥' + pay + ',口碑 -15。', 'bad');
    }
    if (ph < 2) { S.phase++; S.tick = 0; S.mode = 'plan'; S.closed = false; resetAp(S); autosaveHook(S); }
    else { S.mode = 'close'; }
  }

  var autosaveHook = function () {};

  function leave(S, cu, force) {
    if (cu.left) return;
    cu.left = true;
    var lostSvc = 0;
    ['rub', 'foot', 'hair'].forEach(function (k) { if (cu.want[k] && !cu.done[k]) lostSvc++; });
    var avgPen = cu.n ? cu.pen / cu.n : 0;
    var tol = cu.reg ? 1 - Math.min(1, (S.regs.filter(function (r) { return r.id === cu.reg; })[0].iron * 2) / 100) : 1;
    var sat = 78 - avgPen + cu.bonus - cu.waitPen - lostSvc * 10 + (cu.priceMod < 0 ? cu.priceMod * tol : cu.priceMod);
    if (S.fac.jacuzzi) sat += 3;
    if (S.sweet >= S.day) sat += 4;
    sat = clamp(Math.round(sat), 0, 100);
    S.led.satSum += sat;
    if (lostSvc) S.led.lost += lostSvc;
    var gain = (sat - 70) / 30 * (cu.reg ? 2 : 1) * 0.2;
    S.rep = Math.max(0, S.rep + gain); S.led.repGain += gain;
    if (cu.reg) {
      var r = S.regs.filter(function (x) { return x.id === cu.reg; })[0];
      r.last = sat; r.here = false;
      if (sat >= 85) r.iron = Math.min(100, r.iron + 1);
      else if (sat < 50) { r.iron -= 3; log(S, r.name + ' 走的时候脸色不好(满意 ' + sat + ')。', 'bad'); }
      if (r.iron < 0 && !r.gone) {
        r.gone = true; S.stats.quits++;
        log(S, r.name + ' 不再来了……', 'bad');
        var other = regs(S).filter(function (x) { return x.id !== r.id; });
        if (other.length) { var o = pick(S, other); o.iron -= 15; log(S, o.name + ' 的老伙计走了,铁杆 -15。', 'bad'); }
        else S.rep = Math.max(0, S.rep - 10);
      }
    }
  }

  function step(S) {
    if (S.mode !== 'run' || S.pending) return;
    var ph = S.phase, t = S.tick, B = S.boiler, i;
    // 自动维护
    if (S.auto) autoMaint(S);
    // 到店
    var n = poisson(S, S.arr[t] || 0);
    for (i = 0; i < n; i++) spawn(S, weighted(S, GW[ph] ? adjustGW(S, ph) : GW[0]), null);
    S.regSched.forEach(function (rs) { if (rs.t === t) { var r = S.regs.filter(function (x) { return x.id === rs.id; })[0]; if (r && !r.gone && !S.closed && S.day >= S.closedUntil) { var cu = spawn(S, r.id === 'zhou' ? 'young' : r.id === 'liu' ? 'labor' : r.id === 'dou' ? 'family' : 'elder', r); if (cu) log(S, r.name + ' 来了。', ''); } } });
    // 服务
    serveQueues(S);
    // 水温
    var rate = B.type === 'coal' ? 0.6 : 0.9, stab = B.type === 'coal' ? 2 : 0.8;
    var tg = B.limp ? Math.min(S.target, 38) : S.target;
    if (B.faulty && !B.limp) tg = 30;
    S.temp += clamp(tg - S.temp, -0.5, rate);
    S.wob = ((S.wob || 0) * 0.5) + (rnd(S) - 0.5) * stab * 0.5;
    var shown = S.temp + S.wob;
    S.shown = shown;
    // 能耗
    var season = (function () { var m = cal(S).month; return (m >= 11 || m <= 2) ? 1.3 : (m >= 6 && m <= 8) ? 0.8 : 1; })();
    var en = (S.energyBase * season * S.fuelMult * (0.7 + 0.3 * (S.target - 35) / 10) + (S.fac.steam ? 100 : 0)) / 75;
    S.led.energy += (S.closed || S.day < S.closedUntil) ? en * 0.35 : en;
    // 浊度
    S.turb = Math.max(0, S.turb - 0.15);
    S.led.turbSum += S.turb; S.led.turbN++;
    // 顾客
    var cap = S.fac.pool * (1 + 0.04 * (S.fac.showers - 4)) + (S.fac.chairs - 6) * 0.7 + (S.fac.jacuzzi ? 10 : 0);
    var crowd = S.cust.length / cap; S.crowd = crowd;
    S.cust.slice().forEach(function (cu) {
      cu.age++; cu.n++;
      var p = Math.min(30, Math.abs(shown - cu.pref) * 4);
      if (shown < 38) p += 6; if (shown > 44) p += 10;
      if (S.turb > 60) p += (S.turb - 60) * 0.6; if (S.turb > 80) p += 8;
      if (crowd > 1) p += Math.min(25, 20 * (crowd - 1));
      cu.pen += p;
      var inq = (cu.want.rub && !cu.done.rub) || (cu.want.foot && !cu.done.foot) || (cu.want.hair && !cu.done.hair);
      if (inq && cu.wait > 1.5) cu.waitPen = Math.min(20, (cu.wait - 1.5) * 4);
      if (cu.age >= cu.stay || (inq && cu.wait > 5)) { leave(S, cu); }
    });
    S.cust = S.cust.filter(function (c) { return !c.left; });
    ['rub', 'rubF', 'foot', 'hair'].forEach(function (k) { S.q[k] = S.q[k].filter(function (c) { return !c.left; }); });
    // 投诉
    if (S.turb > 80) { S.rep = Math.max(0, S.rep - 0.4); if (rnd(S) < 0.1) log(S, '有客人投诉池水太浑。', 'bad'); }
    // 滑倒
    var slipP = 0.003 * (S.cust.length / 8) * (S.matLaid ? 0.3 : 1) * (S.patrolled ? 0.6 : 1);
    if (S.cust.length && rnd(S) < slipP) { S.pending = { id: 'slip', d: {} }; }
    // 推进
    S.tick++;
    if (S.tick >= PH_TICKS[ph]) endPhase(S);
  }
  function adjustGW(S, ph) {
    var w = JSON.parse(JSON.stringify(GW[ph])), c = cal(S);
    if (c.wd >= 5 && ph === 1) w.family += 30;
    if (c.wd >= 5 && ph === 0) w.family += 10;
    if (c.wd < 5 && ph === 1) w.family = 2;
    if (S.fac.brand) w.young += 20;
    if (S.influencer) w.young += 40;
    return w;
  }
  function autoMaint(S) {
    if (S.ap > 0 && S.turb > 55 && S.filters > 0) act(S, 'filter');
    else if (S.ap >= 2 && S.turb > 75) act(S, 'water');
    var inh = S.cust.filter(function (c) { return c.reg; });
    if (inh.length) S.target = inh[0].pref;
  }

  // ---------- 行动 ----------
  function act(S, name, arg) {
    var r = function (ok, msg) { return { ok: ok, msg: msg }; };
    if (name === 'apprentice' || name === 'share') { if (S.mode !== 'plan') return r(false, '准备时段才能安排'); }
    var apCost = { filter: 1, water: 2, patrol: 1, mat: 1, cards: 1 }[name] || 0;
    if (apCost && S.ap < apCost) return r(false, '行动点不够');
    if (['filter', 'water', 'patrol', 'mat', 'cards'].indexOf(name) >= 0 && S.mode !== 'run' && S.mode !== 'plan') return r(false, '现在不能做');
    switch (name) {
      case 'filter':
        if (S.filters <= 0) return r(false, '没有滤芯了,去买');
        S.filters--; S.ap--; S.turb = Math.max(0, S.turb - 15); return r(true, '过滤循环,浊度 -15');
      case 'water':
        if (S.money < 60) return r(false, '钱不够');
        spend(S, 60, 'supply'); S.ap -= 2; S.turb = 10; S.temp = Math.max(30, S.temp - 3); return r(true, '换水完成,水温暂时降了');
      case 'patrol':
        S.ap--; S.patrolled = true; S.turb = Math.max(0, S.turb - 4);
        var msg = '巡池一圈,浊度 -4,防滑风险下降';
        if (S.infoToday < 2 && rnd(S) < 0.5) { S.infoToday++; msg += '。' + rumor(S); }
        return r(true, msg);
      case 'mat':
        if (!S.fac.mat) return r(false, '先去改造页买防滑垫');
        if (S.matLaid) return r(false, '今天已铺');
        S.ap--; S.matLaid = true; return r(true, '防滑垫铺好了');
      case 'buyFilters':
        var cost = S.filterDiscount ? 150 : 300;
        if (S.money < cost) return r(false, '钱不够');
        spend(S, cost, 'supply'); S.filters += 10; S.filterDiscount = false; return r(true, '买了 10 个滤芯 ¥' + cost);
      case 'cards':
        var k = clamp(Math.round(rnd(S) * 2 + 1 + repLevel(S)), 1, 6);
        S.ap--; money(S, PRICE.card * k); S.cardUses += 20 * k; S.cardCash += PRICE.card * k;
        return r(true, '卖出月卡 ' + k + ' 张,收 ¥' + PRICE.card * k + '(这是预收款,要提供 ' + 20 * k + ' 次服务)');
      case 'maint':
        if (cal(S).wd !== 0) return r(false, '周一才安排检修');
        if (S.boiler.maintUntil >= S.day) return r(false, '本周已检修');
        if (S.money < 300) return r(false, '钱不够');
        spend(S, 300, 'other'); S.boiler.maintUntil = S.day + 6; return r(true, '锅炉检修完毕,本周故障率 ×0.4');
      case 'community':
        if (S.mode !== 'plan' || S.phase !== 1) return r(false, '只能在午后时段安排');
        if (S.debtJobs > 0) { S.debtJobs--; S.rep += 8; S.closed = true; log(S, '免费承接社区活动,人情还了一次。', 'good'); return r(true, '午后让出场地,口碑 +8,剩 ' + S.debtJobs + ' 次'); }
        money(S, 150); S.led.other -= 150; S.led.pre -= 150; S.closed = true; return r(true, '午后短租给社区,收 ¥150(本时段不营业)');
      case 'loan':
        if (S.money >= 3000) return r(false, '资金还够,暂不能周转');
        if (S.loan) return r(false, '已经周转过了');
        S.loan = true; money(S, 10000); S.debtJobs = 2; return r(true, '老顾头和街道互助会周转了 ¥10,000,需免费承接 2 次社区活动');
      case 'hire':
        var s = S.staff.filter(function (x) { return x.id === arg; })[0];
        if (!s || s.hired || s.gone) return r(false, '不能招');
        if (s.id === 'song' && !S.fac.hair) return r(false, '先添剃头椅');
        if (s.female && !S.fac.female) return r(false, '先开女宾区');
        if (S.money < s.fee) return r(false, '钱不够');
        money(S, -s.fee); s.hired = true; s.mood = 70; return r(true, s.name + ' 入职,签约费 ¥' + s.fee);
      case 'upgrade':
        var u = UPG.filter(function (x) { return x.id === arg; })[0];
        if (!u || !u.ok(S)) return r(false, '不能升级');
        if (S.level < u.lv) return r(false, '澡堂等级不够');
        if (S.money < u.cost) return r(false, '钱不够');
        money(S, -u.cost); S.upgrades++;
        applyUpg(S, u.id); log(S, '完成改造:' + u.name, 'good'); return r(true, '完成:' + u.name);
      case 'mat+':
        if (S.fac.mat) return r(false, '已有');
        if (S.money < 400) return r(false, '钱不够');
        money(S, -400); S.fac.mat = true; return r(true, '买了防滑垫(¥400),每天早上铺一次');
      case 'apprentice':
        var mt = staffById(S, arg);
        if (S.appr) return r(false, '已经有一位学徒在带了');
        if (!mt || !mt.hired || mt.gone || mt.appr || mt.art < 4) return r(false, '师傅手艺要 4 星以上才能收徒');
        if (S.apprN >= 3) return r(false, '已经带出 3 个徒弟了');
        if (S.money < 300) return r(false, '钱不够');
        money(S, -300);
        var AN = ['小马', '小贺', '阿杰'], ap = { id: 'ap' + S.apprN, name: AN[S.apprN], skill: mt.skill, art: 1, clients: 0, temper: '普通', base: 400, rate: 0.2, hired: true, appr: true, mentor: mt.id, born: S.day, stamina: 100, mood: 70, onDuty: [true, true, true], phServed: 0, acc: 0, off: false, gone: false };
        if (mt.female) ap.female = 1; if (mt.only !== undefined) ap.only = mt.only; if (mt.force) ap.force = mt.force;
        S.staff.push(ap); S.appr = ap.id; mt.mood = Math.min(100, mt.mood + 8);
        log(S, mt.name + ' 收了徒弟 ' + ap.name + ',90 天后出师。', 'good'); return r(true, mt.name + ' 收 ' + ap.name + ' 为徒,签约费 ¥300,工资保底 ¥400');
      case 'share':
        var sh = staffById(S, arg);
        if (!sh || !sh.hired || sh.gone || sh.appr || sh.share) return r(false, '不能入股');
        if (sh.art < 4 || S.day < 60) return r(false, '手艺 4 星以上、开业满 60 天的老师傅才能入股');
        if (S.staff.filter(function (x) { return x.share; }).length >= 2) return r(false, '最多两位师傅入股');
        if (S.money < 5000) return r(false, '入股要先给师傅 ¥5,000 的股金');
        money(S, -5000); sh.share = true; sh.mood = Math.max(sh.mood, 85); sh.base = Math.max(400, sh.base - 300);
        log(S, sh.name + ' 入股了,以后拿 5% 日净利分红,不再被对门挖走。', 'good'); return r(true, sh.name + ' 入股:股金 ¥5,000,保底 -¥300,每日分红 5% 净利');
      case 'repair': // 抢修/事件之外无
        return r(false, '');
    }
    return r(false, '未知操作');
  }
  function applyUpg(S, id) {
    var F = S.fac;
    if (id === 'gas') { S.boiler.type = 'gas'; }
    else if (id === 'bed') F.beds = 4;
    else if (id === 'shower') F.showers = 8;
    else if (id === 'locker') F.lockers = 60;
    else if (id === 'chair') F.chairs = 15;
    else if (id === 'foot') F.foot = 2;
    else if (id === 'hair') F.hair = 1;
    else if (id === 'female') F.female = true;
    else if (id === 'steam') F.steam = true;
    else if (id === 'jacuzzi') F.jacuzzi = true;
    else if (id === 'canteen') F.canteen = true;
    else if (id === 'brand') { F.brand = true; S.rep += 100; }
    if (id === 'female') { S.regs.forEach(function (r) { if (r.id === 'zhang') r.unlocked = true; }); }
  }
  function rumor(S) {
    var c = cal(S), L = [
      '老顾头在池边说:"听说王主任下个月要来查卫生。"',
      '陈伯压低声音:"对门的吴老板最近在挖人。"',
      '有人说菜市场那边的片区可能要改造。',
      '阿强说:"供应商老周那边滤芯在搞折扣,今天买半价。"',
      '小周发了张你家老瓷砖的照片,点赞不少。'
    ];
    var i = Math.floor(rnd(S) * L.length);
    if (i === 3) S.filterDiscount = true;
    return L[i];
  }

  // ---------- 打烊与日结 ----------
  function closeDay(S, disinfect) {
    if (S.mode !== 'close') return;
    var L = S.led, c = cal(S);
    if (disinfect) { spend(S, 50, 'supply'); S.turb = 10; S.noDisinfect = false; }
    else { S.noDisinfect = true; S.turb = Math.min(100, S.turb + 15); log(S, '没有消毒,明天浊度起点更高。', 'bad'); }
    // 卫生评级
    var avg = L.turbN ? L.turbSum / L.turbN : 0;
    var sc = 100 - avg * 0.7 - (S.noDisinfect ? 20 : 0);
    S.hygiene = sc >= 70 ? 'A' : sc >= 45 ? 'B' : 'C';
    var extra = [];
    // 检查
    if ((c.month === 3 || c.month === 9) && c.dom === 12) {
      if (S.hygiene === 'C' || (S.noDisinfect && S.hygiene !== 'A')) { spend(S, 500, 'other'); S.rep = Math.max(0, S.rep - 8); extra.push('卫生抽检不合格:罚款 ¥500,口碑 -8'); }
      else { S.rep += S.hygiene === 'A' ? 12 : 4; extra.push('卫生抽检通过(' + S.hygiene + '级)'); }
      S.lastInspect = S.hygiene;
    } else if (S.hygiene === 'C') { spend(S, 500, 'other'); extra.push('卫生评级 C:罚款 ¥500,需整改'); S.rep = Math.max(0, S.rep - 4); }
    if (c.month === 4 && c.dom === 8) { spend(S, 300, 'other'); extra.push('锅炉年检 ¥300'); }
    if (S.influencer) { if (avg > 50) { S.rep = Math.max(0, S.rep - 25); extra.push('网红探店吐槽环境脏乱,口碑 -25'); } else { S.rep += 20; extra.push('网红探店好评,口碑 +20'); } }
    // 费用
    var nsh = S.staff.filter(function (x) { return x.share && x.hired && !x.gone; }).length;
    if (nsh) {
      var prof = L.ticket + L.svc + L.tea - L.energy - L.comm - L.supply - L.other - 150;
      if (prof > 0) { var dv = prof * 0.05 * nsh; spend(S, dv, 'other'); extra.push('股东分红 ¥' + Math.round(dv)); }
    }
    var rev = L.ticket + L.svc + L.tea + L.card;
    var fixed = 60 + 40; // 老孙日薪 + 维修折旧
    var cost = L.energy + L.comm + L.supply + L.other + fixed + 50;
    money(S, L.ticket + L.svc + L.tea - (cost - L.pre));
    // 月卡确认收入(现金已在售卡时入账) -> 这里仅记账,不重复加钱
    var net = rev - cost;
    var sum = {
      day: S.day, rev: rev, cost: cost, net: net, guests: L.guests, sat: L.guests ? Math.round(L.satSum / L.guests) : 0,
      hygiene: S.hygiene, away: L.away, lost: L.lost, ticket: L.ticket, svc: L.svc, tea: L.tea, card: L.card,
      energy: L.energy, comm: L.comm, supply: L.supply, other: L.other, fixed: fixed + 50, extra: extra, monthly: null, weather: S.weather
    };
    // 月结
    if (S.day % 30 === 29) sum.monthly = monthEnd(S);
    S.hist.push({ d: S.day, rev: Math.round(rev), g: L.guests, net: Math.round(net) });
    if (S.hist.length > 90) S.hist.shift();
    S.stats.totalRev += rev;
    S.summary = sum;
    // 体力恢复
    S.staff.forEach(function (s) { if (s.hired && !s.gone) { s.stamina = Math.min(100, s.stamina + 20); s.mood = clamp(s.mood + (s.mood < 60 ? 1 : 0), 0, 100); } });
    // 熟客带客(每周)
    if (S.day % 7 === 6) {
      var cand = REG_DEF.map(function (d) { return S.regs.filter(function (r) { return r.id === d.id; })[0]; }).filter(function (r) { return !r.unlocked && !r.female; });
      if (cand.length) {
        var best = regs(S).filter(function (r) { return r.iron >= 40; });
        var ok = best.some(function (r) { return rnd(S) < 0.1 + r.iron / 400; });
        if (ok) { cand[0].unlocked = true; log(S, '熟客带来了新朋友:' + cand[0].name + '(' + cand[0].who + ')。', 'good'); }
      }
    }
    // 熟客自然流失:很久没被好好招待 (miss 已处理)
    // 状态
    if (S.money < 0) { S.debtDays++; } else S.debtDays = 0;
    S.mode = 'summary';
    checkEnd(S);
    autosaveHook(S);
  }
  function monthEnd(S) {
    var rent = 3000, wages = 1500, rows = [];
    S.staff.forEach(function (s) { if (s.hired && !s.gone) wages += s.base; });
    money(S, -(rent + wages));
    var liab = S.cardUses * 9.9;
    S.fuelMult = 1;
    // 员工评估
    S.staff.forEach(function (s) { if (s.hired && !s.gone && !s.share && !s.appr && s.mood < 55) S.eventQueue.push({ id: 'staffAsk', d: { sid: s.id } }); });
    S.eventQueue.push({ id: 'fuel', d: {} });
    return { rent: rent, wages: wages, liab: Math.round(liab) };
  }
  function checkEnd(S) {
    if (S.ended) return;
    var aliveRub = S.staff.filter(function (s) { return s.skill === 'rub' && s.hired && !s.gone; }).length;
    if (S.debtDays > 30) { S.ended = '闭店休整'; S.mode = 'end'; return; }
    if (S.day > 30 && aliveRub === 0 && repLevel(S) < 2) { S.ended = '师傅留不住'; S.mode = 'end'; return; }
    if (S.day >= 359 && !S.flags.yearDone && !S.flags.cont) {
      S.flags.yearDone = 1;
      var keep = regs(S).length;
      if (S.level >= 3 || S.money > 150000) S.ended = '老城洗浴中心';
      else if (keep >= 6 && repLevel(S) >= 2) S.ended = '街坊离不开的老澡堂';
      else S.ended = '平稳的一年';
      S.mode = 'end';
    }
  }
  function migrate(S) {
    if (!S.v || S.v < 2) { S.v = 2; S.appr = null; S.apprN = 0; if (S.tut === undefined) S.tut = 'done'; }
    if (S.tut === undefined) S.tut = 'done';
    return S;
  }
  function keepPlaying(S) { if (S.mode === 'end' && S.flags.yearDone && S.ended !== '闭店休整' && S.ended !== '师傅留不住') { S.mode = 'summary'; S.flags.cont = 1; } }
  function nextDay(S) {
    if (S.mode !== 'summary') return;
    S.mode = 'plan';
    S.day++;
    newLedger(S);
    // 等级
    var rl = repLevel(S);
    if (S.level < 2 && rl >= 2 && S.upgrades >= 1) { S.level = 2; log(S, '澡堂升级为"街坊浴室"!解锁女宾区、汗蒸房、剃头椅。', 'good'); }
    if (S.level < 3 && S.level >= 2 && rl >= 3 && S.served >= 2000) { S.level = 3; log(S, '澡堂升级为"老城洗浴中心"!', 'good'); }
    if (S.level < 4 && S.level >= 3 && rl >= 4 && S.lastInspect === 'A') { S.level = 4; log(S, '澡堂成为"城市老字号浴场"!', 'good'); }
    // 师徒:手艺逐日成长,满 90 天出师
    S.staff.forEach(function (s) {
      if (s.share) s.mood = Math.max(s.mood, 75);
      if (!s.appr || s.gone) return;
      var age = S.day - s.born;
      s.art = Math.min(3.5, 1 + age / 36);
      if (age >= 90) {
        var mt = staffById(S, s.mentor);
        s.appr = false; s.art = Math.max(3, mt ? Math.min(4, mt.art - 1) : 3); s.base = 700; s.rate = 0.38; s.clients = 1; s.fee = 0;
        S.appr = null; S.apprN++; if (mt) mt.mood = Math.min(100, mt.mood + 10);
        log(S, s.name + ' 出师了!手艺 ' + s.art + ' 星,正式补位。', 'good');
      }
    });
    S.staff.forEach(function (s) { if (s.hired && !s.gone) s.mood = clamp(s.mood + (s.mood < 70 ? 1 : 0), 0, 100); });
    prepDay(S);
    if (S.rival.open && !S.rival.after && S.day >= S.rival.promoUntil) { S.rival.after = true; S.rival.factor = 0.96; log(S, '对面的促销结束了,但街上多了一家竞争对手。', ''); }
    var ev = rollEvent(S);
    if (ev) S.pending = ev;
    autosaveHook(S);
  }

  // ---------- 事件 ----------
  function staffById(S, id) { return S.staff.filter(function (s) { return s.id === id; })[0]; }
  function ironAll(S, d) { regs(S).forEach(function (r) { r.iron = clamp(r.iron + d, -5, 100); }); }
  var EV = {
    boilerFault: {
      title: '锅炉故障', text: function () { return '清早锅炉打不着火了,水是凉的。'; },
      choices: function (S) { return [
        { label: '停业抢修 ¥1,200', fn: function (S) { spend(S, 1200, 'other'); S.closed = true; S.boiler.faulty = false; S.temp = 36; return '修好了,但早市开不了门。'; } },
        { label: '带病运行', fn: function (S) { S.boiler.limp = true; S.boiler.faulty = false; return '水温最高只能到 38℃,时段结束后有 40% 概率出事故。'; } }
      ]; }
    },
    slip: {
      title: '有人滑倒了', text: function (S) { return S.matLaid ? '虽然铺了防滑垫,还是有位客人滑了一下。' : '地面太湿,一位老人滑倒了。'; },
      choices: function () { return [
        { label: '送医并赔付 ¥1,200', fn: function (S) { spend(S, 1200, 'other'); S.rep = Math.max(0, S.rep - 8); S.stats.accidents++; return '赔了 ¥1,200,口碑 -8。'; } },
        { label: '协商赔 ¥500', fn: function (S) { S.stats.accidents++; if (rnd(S) < 0.6) { spend(S, 500, 'other'); S.rep = Math.max(0, S.rep - 15); return '对方接受,赔 ¥500,口碑 -15(传出去不好听)。'; } spend(S, 1500, 'other'); S.rep = Math.max(0, S.rep - 20); return '谈崩了,最后赔 ¥1,500,口碑 -20。'; } }
      ]; }
    },
    staffAsk: {
      title: function (S, d) { return staffById(S, d.sid).name + ' 想跟你谈谈'; },
      text: function (S, d) { var s = staffById(S, d.sid); return s.name + '(' + s.temper + ')觉得收入跟付出不成比例,心情 ' + s.mood + '。' + (S.rival.open ? '听说对门新海泉在打听他。' : ''); },
      choices: function (S, d) { var s = staffById(S, d.sid); return [
        { label: '提成 +5%', fn: function (S) { s.rate += 0.05; s.mood = Math.min(100, s.mood + 25); return s.name + ' 提成提到 ' + Math.round(s.rate * 100) + '%,心情好多了。'; } },
        { label: '保底 +¥300', fn: function (S) { s.base += 300; s.mood = Math.min(100, s.mood + 20); return s.name + ' 保底涨到 ¥' + s.base + '。'; } },
        { label: '拒绝', fn: function (S) { s.mood = Math.max(0, s.mood - 20); if (S.rival.open && s.mood < 40 && rnd(S) < 0.5) return quitStaff(S, s); return s.name + ' 憋着气走了,心情 -20。'; } }
      ]; }
    },
    poach: {
      title: '师傅被挖角', text: function (S, d) { var s = staffById(S, d.sid); return '对门吴老板给 ' + s.name + ' 开出了更高的价。'; },
      choices: function (S, d) { var s = staffById(S, d.sid); return [
        { label: '加薪留人(保底 +¥500)', fn: function (S) { s.base += 500; s.mood = Math.min(100, s.mood + 30); return '留住了 ' + s.name + '。'; } },
        { label: '放人', fn: function (S) { return quitStaff(S, s); } }
      ]; }
    },
    cold: {
      title: '寒潮爆满', text: function () { return '寒潮来了,街坊都想泡个热水澡,门口已经在排队。'; },
      choices: function () { return [
        { label: '全力接待(客流 ×1.6)', fn: function (S) { S.dayMult = 1.6; S.staff.forEach(function (s) { s.stamina = Math.max(0, s.stamina - 10); }); return '今天会很忙,师傅体力 -10。'; } },
        { label: '限流(客流 ×1.2)', fn: function (S) { S.dayMult = 1.2; return '限流入场,口碑不受影响。'; } }
      ]; }
    },
    rival: {
      title: '对面新店开业', text: function () { return '对门"新海泉洗浴"开业,第一周半价促销。'; },
      choices: function () { return [
        { label: '跟价(本周实惠价)', fn: function (S) { S.price.tier = '实惠'; S.rival.open = true; S.rival.promoUntil = S.day + 7; S.rival.factor = 0.93; return '价格降到实惠档,客流只掉一点。'; } },
        { label: '做点心差异 ¥500', fn: function (S) { spend(S, 500, 'other'); S.sweet = S.day + 7; S.rival.open = true; S.rival.promoUntil = S.day + 7; S.rival.factor = 0.88; return '免费送点心一周,满意度 +4。'; } },
        { label: '请熟客站台', fn: function (S) { S.rival.open = true; S.rival.promoUntil = S.day + 7; S.rival.factor = 0.9 + Math.min(0.08, ironSum(S) / 1500); S.rep += 10; return '老顾头他们在街口帮你说话,口碑 +10。'; } }
      ]; }
    },
    rumor: {
      title: '拆迁传闻', text: function () { return '熟客们都在议论这片要改造。房东问你要不要提前续租。'; },
      choices: function () { return [
        { label: '低价续租 ¥6,000', fn: function (S) { spend(S, 6000, 'other'); ironAll(S, 5); S.rep += 8; return '续租三年,熟客们放了心。'; } },
        { label: '观望', fn: function (S) { if (rnd(S) < 0.4) { ironAll(S, -5); return '风声越传越玄,熟客有点不安,铁杆 -5。'; } return '虚惊一场。'; } }
      ]; }
    },
    storyGu: {
      title: '老顾头讲故事', text: function () { return '老顾头靠着池沿,讲起四十年前头一任老板,怎么在雪夜里开门给拉车的人烧热水。'; },
      choices: function () { return [{ label: '听完,给他续杯茶', fn: function (S) { S.rep += 25; ironAll(S, 2); return '一池子人都听住了。口碑 +25,熟客铁杆 +2。'; } }];  }
    },
    storyChen: {
      title: '陈伯的明信片', text: function () { return '陈伯把儿子寄来的明信片贴在休息厅墙上,说:"这里就是我另一个家。"'; },
      choices: function () { return [{ label: '帮他装个相框', fn: function (S) { S.rep += 15; var r = S.regs.filter(function (x) { return x.id === 'chen'; })[0]; r.iron = Math.min(100, r.iron + 15); return '陈伯铁杆 +15,口碑 +15。'; } }]; }
    },
    fuel: {
      title: '水价煤价调整', text: function (S) { var m = 1 + (rnd(S) * 0.3 - 0.15); S.fuelMult = Math.round(m * 100) / 100; return '本月能源价格系数 ×' + S.fuelMult + '。'; },
      choices: function () { return [
        { label: '知道了', fn: function () { return '照常经营。'; } },
        { label: '囤一批 ¥1,500(能源 -8%)', fn: function (S) { spend(S, 1500, 'other'); S.fuelMult = Math.round(S.fuelMult * 92) / 100; return '囤了一批,本月能源系数 ×' + S.fuelMult; } }
      ]; }
    },
    influencer: {
      title: '网红来探店', text: function () { return '有个博主要来拍老澡堂,客流会暴增,但环境脏了会被吐槽。'; },
      choices: function () { return [{ label: '欢迎,好好准备', fn: function (S) { S.influencer = true; S.dayMult = 1.4; return '今天客流 ×1.4,保持池水清爽!'; } }, { label: '婉拒', fn: function () { return '安安静静做生意。'; } }]; }
    },
    contest: {
      title: '搓澡比武', text: function () { return '行业协会办搓澡比武,老郑想去试试。'; },
      choices: function () { return [
        { label: '让老郑参赛 ¥200', fn: function (S) { var s = staffById(S, 'zheng'); spend(S, 200, 'other'); if (rnd(S) < 0.65) { S.rep += 30; return '老郑拿了名次!口碑 +30。'; } s.mood = Math.max(0, s.mood - 20); return '老郑没拿到名次,心情 -20。'; } },
        { label: '不去', fn: function () { return '算了。'; } }
      ]; }
    },
    fire: {
      title: '消防整改', text: function () { return '消防上门,说通道堆物、锅炉间有隐患,限期整改。'; },
      choices: function () { return [
        { label: '整改 ¥800', fn: function (S) { spend(S, 800, 'other'); S.flags.fire = 1; return '整改合格。'; } },
        { label: '拖着不管', fn: function (S) { if (rnd(S) < 0.5) { S.closedUntil = S.day + 7; S.rep = Math.max(0, S.rep - 20); return '被勒令停业 1 周,口碑 -20。'; } return '这次没被抓到。'; } }
      ]; }
    }
  };
  function quitStaff(S, s) {
    s.hired = false; s.gone = true; S.stats.quits++;
    var rs = regs(S); var n = 0;
    rs.forEach(function (r) { if (n < 2 && r.iron < 60 && rnd(S) < 0.3) { r.iron -= 10; n++; } });
    S.rep = Math.max(0, S.rep - 15);
    log(S, s.name + ' 去了对门,带走了一些熟客。口碑 -15。', 'bad');
    return s.name + ' 走了。';
  }
  function rollEvent(S) {
    var c = cal(S), Q = S.eventQueue;
    if (S.day === 4) { var z = staffById(S, 'zheng'); if (z.hired) { z.mood = 40; return { id: 'staffAsk', d: { sid: 'zheng' } }; } }
    if (Q.length) return Q.shift();
    var gu = S.regs[0], chen = S.regs[1];
    if (gu.iron >= 60 && !gu.gone && !S.flags.sGu) { S.flags.sGu = 1; return { id: 'storyGu', d: {} }; }
    if (chen.iron >= 50 && !chen.gone && !S.flags.sChen) { S.flags.sChen = 1; return { id: 'storyChen', d: {} }; }
    if (S.day >= 31 && !S.rival.open && !S.flags.rival) { S.flags.rival = 1; return { id: 'rival', d: {} }; }
    if (S.rival.open) {
      var low = S.staff.filter(function (s) { return s.hired && !s.gone && !s.share && !s.appr && s.mood < 40; });
      low = low.filter(function (s) { return !(s.cd > S.day); });
      if (low.length && rnd(S) < 0.25) { low[0].cd = S.day + 30; return { id: 'poach', d: { sid: low[0].id } }; }
    }
    if (S.day >= 90 && !S.flags.rumor) { S.flags.rumor = 1; return { id: 'rumor', d: {} }; }
    if (S.day > 1 && S.weather === '寒潮' && rnd(S) < 0.6) return { id: 'cold', d: {} };
    if (repLevel(S) >= 3 && rnd(S) < 0.03) return { id: 'influencer', d: {} };
    if (S.day >= 60 && staffById(S, 'zheng').hired && rnd(S) < 0.02) return { id: 'contest', d: {} };
    if (S.day > 20 && !S.flags.fire && rnd(S) < 0.012) return { id: 'fire', d: {} };
    return null;
  }
  function eventView(S) {
    if (!S.pending) return null;
    var e = EV[S.pending.id], d = S.pending.d;
    var text = e.text(S, d);
    var title = typeof e.title === 'function' ? e.title(S, d) : e.title;
    return { title: title, text: text, choices: e.choices(S, d).map(function (c) { return c.label; }) };
  }
  function resolve(S, idx) {
    if (!S.pending) return '';
    var e = EV[S.pending.id], d = S.pending.d, ch = e.choices(S, d)[idx];
    if (!ch) return '';
    var msg = ch.fn(S, d) || '';
    S.pending = null; log(S, msg, '');
    return msg;
  }

  function set(S, k, v) {
    if (k === 'target') S.target = clamp(Math.round(v * 2) / 2, 35, 45);
    else if (k === 'tier') { if (v === '精品' && S.hygiene === 'C') return false; S.price.tier = v; }
    else if (k === 'elder') S.price.elder = !!v;
    else if (k === 'family') S.price.family = !!v;
    else if (k === 'auto') S.auto = !!v;
    else return false;
    return true;
  }
  function setStaff(S, id, k, v) { var s = staffById(S, id); if (!s) return; if (k === 'duty') s.onDuty[v[0]] = !!v[1]; else if (k === 'force') s.force = v; }
  function setRegTea(S, id, tea) { S.regs.forEach(function (r) { if (r.id === id) r.sel = tea; }); }

  function ap(S) { return S.ap; }
  function clock(S) { var m = PH_START[S.phase] + S.tick * 10; return ('0' + Math.floor(m / 60)).slice(-2) + ':' + ('0' + (m % 60)).slice(-2); }
  function liabilityTotal(S) { return Math.round(S.cardUses * 9.9); }

  return {
    PH_NAME: PH_NAME, WD: WD, TEAS: TEAS, UPG: UPG, LV_NAME: LV_NAME, REP_LV: REP_LV, PRICE: PRICE, TIER: TIER, GROUPS: GROUPS,
    newGame: newGame, migrate: migrate, startPhase: startPhase, step: step, closeDay: closeDay, nextDay: nextDay, act: act, set: set, setStaff: setStaff, setRegTea: setRegTea,
    eventView: eventView, keepPlaying: keepPlaying, resolve: resolve, cal: cal, repLevel: repLevel, regs: regs, meanFor: meanFor, clock: clock, liability: liabilityTotal,
    onSave: function (f) { autosaveHook = f; }
  };
})();
if (typeof module !== 'undefined') module.exports = Sim;
