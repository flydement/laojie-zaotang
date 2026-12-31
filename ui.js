(function () {
  'use strict';
  var KEY = 'laojie-zaotang-save-v1';
  var $ = function (id) { return document.getElementById(id); };
  var S = null, speed = 1, paused = true, tab = 'ops', dirty = true, acc = 0, last = 0, lastSlow = 0, shownEv = false, shownSum = false, shownClose = false, shownEnd = false;
  var pos = new WeakMap(), steam = [];
  var fmt = function (n) { return Math.round(n).toLocaleString('en-US'); };
  var esc = function (s) { return String(s).replace(/[&<>]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]; }); };

  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); return true; } catch (e) { return false; } }
  function load() { try { var r = localStorage.getItem(KEY); return r ? JSON.parse(r) : null; } catch (e) { return null; } }
  Sim.onSave(function () { save(); });

  // ---------- 弹窗 ----------
  function modal(html, onbind) {
    $('mbox').innerHTML = html; $('modal').classList.remove('hide');
    if (onbind) onbind($('mbox'));
  }
  function closeModal() { $('modal').classList.add('hide'); $('mbox').innerHTML = ''; }
  function isModal() { return !$('modal').classList.contains('hide'); }

  function showStart() {
    var sv = load();
    modal('<h3>🛁 老街澡堂</h3><p>接手井亭街一座老澡堂。守好一池水的温度,记住每位熟客的习惯,带好一帮师傅。</p>' +
      '<p class="muted">10 月 1 日开张,资金 ¥50,000。1 年 360 天,早市、午后、晚市三个时段。</p><div class="choices">' +
      (sv ? '<button class="primary" data-s="cont">继续存档(第 ' + (sv.day + 1) + ' 天)</button>' : '') +
      '<button ' + (sv ? '' : 'class="primary"') + ' data-s="new">开始新游戏</button></div>', function (b) {
        b.onclick = function (e) {
          var k = e.target.getAttribute('data-s'); if (!k) return;
          S = k === 'cont' ? sv : Sim.newGame(); if (k === 'new') save();
          closeModal(); resetShown(); dirty = true; paused = true; refresh(true);
        };
      });
  }
  function resetShown() { shownEv = shownSum = shownClose = shownEnd = false; }

  function showEvent() {
    var v = Sim.eventView(S); if (!v) return;
    modal('<h3>' + esc(v.title) + '</h3><p>' + esc(v.text) + '</p><div class="choices">' +
      v.choices.map(function (c, i) { return '<button data-c="' + i + '">' + esc(c) + '</button>'; }).join('') + '</div>', function (b) {
        b.onclick = function (e) {
          var i = e.target.getAttribute('data-c'); if (i === null) return;
          Sim.resolve(S, +i); if (S.mode === 'run') paused = false; closeModal(); shownEv = false; dirty = true; refresh(true);
          if (S.mode === 'plan' && S.tick === 0 && S.pending === null) { /* 等待玩家开始 */ }
        };
      });
  }

  function showClose() {
    modal('<h3>打烊</h3><p>清池消毒要 ¥50。不消毒的话,明天浊度起点 +15,检查不合格的风险翻倍。</p>' +
      '<p class="muted">当前浊度 ' + Math.round(S.turb) + ',今日客人 ' + S.led.guests + ' 位。</p><div class="choices">' +
      '<button class="primary" data-d="1">清池消毒并封火(¥50)</button><button data-d="0">省点钱,不消毒</button></div>', function (b) {
        b.onclick = function (e) {
          var d = e.target.getAttribute('data-d'); if (d === null) return;
          Sim.closeDay(S, d === '1'); closeModal(); shownClose = false; dirty = true; refresh(true);
        };
      });
  }

  function showSummary() {
    var s = S.summary, c = Sim.cal(S);
    var rows = [['门票', s.ticket], ['搓澡/修脚/剃头/汗蒸', s.svc], ['茶水毛巾', s.tea], ['月卡确认收入', s.card]];
    var costs = [['能源', s.energy], ['师傅提成', s.comm], ['耗材水电', s.supply], ['维修/赔付/罚款/其他', s.other], ['固定日支出', s.fixed]];
    var h = '<h3>第 ' + (s.day + 1) + ' 天日结(' + Sim.WD[s.day % 7] + ' · ' + s.weather + ')</h3>' +
      '<table>' + rows.map(function (r) { return '<tr><td>' + r[0] + '</td><td>+¥' + fmt(r[1]) + '</td></tr>'; }).join('') +
      costs.map(function (r) { return '<tr><td>' + r[0] + '</td><td>-¥' + fmt(r[1]) + '</td></tr>'; }).join('') +
      '<tr><th>当日净利</th><th class="' + (s.net >= 0 ? 'ok' : 'bad') + '">' + (s.net >= 0 ? '+' : '-') + '¥' + fmt(Math.abs(s.net)) + '</th></tr></table>' +
      '<p>客人 ' + s.guests + ' 位 · 平均满意 ' + s.sat + ' · 卫生评级 <b>' + s.hygiene + '</b>' + (s.away ? ' · 满员劝返 ' + s.away : '') + (s.lost ? ' · 没做成的服务 ' + s.lost : '') + '</p>';
    if (s.extra.length) h += '<p>' + s.extra.map(esc).join('<br>') + '</p>';
    if (s.monthly) h += '<p><b>月结:</b>房租 ¥' + fmt(s.monthly.rent) + ',工资保底 ¥' + fmt(s.monthly.wages) + '。月卡预收负债 ¥' + fmt(s.monthly.liab) + '(是还要提供的服务,不是利润)。</p>';
    h += '<div class="choices"><button class="primary" data-n="1">进入第 ' + (s.day + 2) + ' 天</button></div>';
    modal(h, function (b) { b.onclick = function (e) { if (e.target.getAttribute('data-n')) { Sim.nextDay(S); closeModal(); shownSum = false; resetShown(); dirty = true; refresh(true); } }; });
  }

  function showEnd() {
    var yr = S.flags.yearDone && S.ended !== '闭店休整' && S.ended !== '师傅留不住';
    var txt = {
      '街坊离不开的老澡堂': '一年下来,熟客们把这儿当成了自己家。几十年没变的那池热水,成了街坊的念想。',
      '老城洗浴中心': '澡堂做成了老城里有名的洗浴中心,规模与利润都上了台阶。',
      '平稳的一年': '一年平平稳稳地过去了。池水还热着,日子还长。',
      '闭店休整': '资金断了超过 30 天,只好暂时关门休整。',
      '师傅留不住': '老师傅们都走了,口碑也垮了。'
    }[S.ended] || '';
    modal('<h3>结局:' + esc(S.ended) + '</h3><p>' + txt + '</p><p class="muted">资金 ¥' + fmt(S.money) + ' · 口碑 ' + Math.round(S.rep) + ' · 熟客 ' + Sim.regs(S).length + ' 位 · 累计接待 ' + S.served + ' 人次 · 澡堂等级 ' + S.level + ' ' + Sim.LV_NAME[S.level] + '</p><div class="choices">' +
      (yr ? '<button class="primary" data-e="keep">继续经营第二年</button>' : '') + '<button data-e="new">重新开始</button></div>', function (b) {
        b.onclick = function (e) {
          var k = e.target.getAttribute('data-e'); if (!k) return;
          if (k === 'keep') { Sim.keepPlaying(S); closeModal(); shownEnd = false; shownSum = false; } else { try { localStorage.removeItem(KEY); } catch (x) {} S = Sim.newGame(); save(); closeModal(); resetShown(); }
          dirty = true; refresh(true);
        };
      });
  }

  // ---------- HUD 与经营页 ----------
  function cls(el, c) { el.className = c || ''; }
  function hud() {
    var c = Sim.cal(S), shown = S.shown !== undefined && S.mode === 'run' ? S.shown : S.temp;
    $('h-date').textContent = '第' + (S.day + 1) + '天 ' + c.month + '月' + c.dom + '日 ' + Sim.WD[c.wd] + ' ' + S.weather;
    $('h-clock').textContent = Sim.PH_NAME[S.phase] + ' ' + (S.mode === 'run' ? Sim.clock(S) : S.mode === 'plan' ? '(准备)' : '(打烊)');
    $('h-money').textContent = '¥' + fmt(S.money); cls($('h-money'), S.money < 0 ? 'bad' : S.money < 3000 ? 'warn' : '');
    var lv = Sim.repLevel(S);
    $('h-rep').textContent = lv + '级(' + Math.round(S.rep) + ') · ' + Sim.LV_NAME[S.level];
    $('h-temp').textContent = shown.toFixed(1) + '℃ → ' + S.target + '℃';
    cls($('h-temp'), shown < 38 ? 'bad' : shown > 44 ? 'bad' : (shown >= 40 && shown <= 42 ? 'ok' : 'warn'));
    $('h-turb').style.width = S.turb + '%'; $('h-turb').style.background = S.turb > 80 ? '#e0634b' : S.turb > 60 ? '#e0a73a' : '#9CC5C0';
    $('h-turbn').textContent = Math.round(S.turb); cls($('h-turbn'), S.turb > 80 ? 'bad' : S.turb > 60 ? 'warn' : '');
    var cr = S.crowd || 0; $('h-crowd').textContent = S.cust.length + '人 ' + Math.round(cr * 100) + '%'; cls($('h-crowd'), cr > 1 ? 'bad' : cr > 0.8 ? 'warn' : '');
    $('h-hyg').textContent = S.hygiene; cls($('h-hyg'), S.hygiene === 'C' ? 'bad' : S.hygiene === 'A' ? 'ok' : '');
    $('h-ap').textContent = S.ap + (S.boilerman.off ? '(老孙请假)' : '');
    $('hint').textContent = S.hint ? '💡 ' + S.hint : (S.boiler.faulty || S.boiler.limp ? '⚠ 锅炉带病运行,水温最高 38℃' : '看水温、浊度、熟客偏好,一池水就是招牌。');
    // 控制
    var go = $('b-go'), run = S.mode === 'run';
    go.style.display = (S.mode === 'plan' || S.mode === 'close') ? '' : 'none';
    go.textContent = S.mode === 'plan' ? '开始' + Sim.PH_NAME[S.phase] + ' ▶' : '打烊结算';
    $('speedbox').style.display = run ? '' : 'none';
    [].forEach.call($('speedbox').children, function (b) { b.className = (+b.getAttribute('data-spd') === (paused ? 0 : speed)) ? 'on' : ''; });
    $('h-info').textContent = S.mode === 'run' ? '排队:搓澡 ' + (S.q.rub.length + S.q.rubF.length) + ' / 修脚 ' + S.q.foot.length + ' / 剃头 ' + S.q.hair.length : '';
    // 经营页
    $('o-target').textContent = S.target;
    if (document.activeElement !== $('o-slider')) $('o-slider').value = S.target;
    $('o-filters').textContent = '库存 ' + S.filters + (S.filterDiscount ? ' · 今日半价' : ' · ¥300');
    var act = function (n, ok) { var b = document.querySelector('[data-act=' + n + ']'); if (b) b.disabled = !ok; };
    var live = S.mode === 'run' || S.mode === 'plan';
    act('filter', live && S.ap >= 1 && S.filters > 0); act('water', live && S.ap >= 2); act('patrol', live && S.ap >= 1);
    act('mat', live && S.fac.mat && !S.matLaid && S.ap >= 1); act('buyFilters', live); act('cards', live && S.ap >= 1);
    act('maint', S.mode === 'plan' && c.wd === 0 && S.boiler.maintUntil < S.day); act('community', S.mode === 'plan' && S.phase === 1 && !S.closed);
    act('loan', S.money < 3000 && !S.loan);
    $('o-tier').value = S.price.tier; $('o-elder').checked = S.price.elder; $('o-family').checked = S.price.family; $('o-auto').checked = S.auto;
    var nx = S.mode === 'plan' ? Sim.meanFor(S, S.phase) : 0;
    $('o-fore').innerHTML = S.mode === 'plan' ? '预计本时段客流约 <b>' + Math.round(nx) + '</b> 人(含熟客与带客另算)。' + (S.closed ? ' <span class="bad">本时段暂停营业</span>' : '') : '';
    $('o-note').textContent = '月卡剩余 ' + S.cardUses + ' 次(预收负债约 ¥' + Sim.liability(S) + ')· 滤芯 ' + S.filters + (S.loan && S.debtJobs ? ' · 欠社区活动 ' + S.debtJobs + ' 次' : '') + (S.money < 0 ? ' · 艰难维持:' + S.debtDays + '/30 天' : '');
    var lg = $('log'), html = S.log.slice(-25).reverse().map(function (l) { return '<div class="' + l.c + '">[' + (l.d + 1) + '] ' + esc(l.m) + '</div>'; }).join('');
    if (lg.getAttribute('data-h') !== html) { lg.innerHTML = html; lg.setAttribute('data-h', html); }
  }

  // ---------- 熟客/师傅/账本/改造 ----------
  function stars(n) { return '★★★★★'.slice(0, n) + '☆☆☆☆☆'.slice(0, 5 - n); }
  function bar(v, max) { return '<span class="mini"><i style="width:' + Math.max(0, Math.min(100, v / (max || 100) * 100)) + '%"></i></span>'; }
  function renderRegs() {
    var h = '<p class="muted">给熟客选对茶、水温调对、排上对力度的师傅,满意度 +15、铁杆值上涨;连续两次对不上会失落,铁杆跌破 0 就不来了。</p>';
    S.regs.forEach(function (r) {
      if (r.gone) { h += '<div class="card"><h4>' + r.name + ' <span class="pill r">不再来了</span></h4></div>'; return; }
      if (!r.unlocked) { h += '<div class="card"><h4>??? <span class="pill">未结识</span></h4><div class="muted">' + (r.female ? '开放女宾区后才会来。' : '熟客带朋友来,才会认识。') + '</div></div>'; return; }
      var known = r.met || r.start;
      h += '<div class="card"><h4>' + r.name + ' <small class="muted">' + r.who + '</small>' + (r.here ? ' <span class="pill g">在店里</span>' : '') + '</h4>' +
        '<div>' + ['早市', '午后', '晚市'][r.ph] + (r.wk ? '(周末)' : '') + ' · 铁杆 ' + Math.round(r.iron) + bar(r.iron) + '</div>';
      if (known) h += '<div>偏好:<span class="pill">' + r.temp + '℃</span><span class="pill">' + r.force + '手</span><span class="pill">' + r.tea + '</span></div><div class="muted">' + esc(r.story) + '</div>';
      else h += '<div class="muted">偏好未知,先来一次就记进档案。</div>';
      h += '<div>今日备茶:<select data-reg="' + r.id + '">' + Sim.TEAS.map(function (t) { return '<option' + (t === r.sel ? ' selected' : '') + '>' + t + '</option>'; }).join('') + '</select>' + (r.miss ? ' <span class="pill r">失落 ' + r.miss + '</span>' : '') + '</div></div>';
    });
    $('tab-regs').innerHTML = h;
  }
  function renderStaff() {
    var h = '<p class="muted">每位师傅每时段最多服务 8+手艺×2 人。体力低会慢、请假;心情低会提要求或被对门挖走。</p>';
    S.staff.forEach(function (s) {
      if (s.gone) { h += '<div class="card"><h4>' + s.name + ' <span class="pill r">已离开</span></h4></div>'; return; }
      var sk = { rub: '搓澡', foot: '修脚', hair: '剃头' }[s.skill] + (s.female ? '(女宾)' : '');
      if (!s.hired) {
        h += '<div class="card"><h4>' + s.name + ' <small class="muted">' + sk + ' ' + stars(s.art) + '</small></h4><div class="muted">保底 ¥' + s.base + ' + 提成 ' + Math.round(s.rate * 100) + '% · 自带熟客 ' + s.clients + '</div>' +
          '<button data-hire="' + s.id + '"' + ((s.id === 'song' && !S.fac.hair) || (s.female && !S.fac.female) ? ' disabled' : '') + '>招募(签约费 ¥' + s.fee + ')</button>' +
          (s.id === 'song' ? ' <span class="muted">需剃头椅,只做午后</span>' : s.female ? ' <span class="muted">需女宾区</span>' : '') + '</div>'; return;
      }
      h += '<div class="card"><h4>' + s.name + ' <small class="muted">' + sk + ' ' + stars(s.art) + ' · ' + s.temper + (s.off ? ' · 请假中' : '') + '</small></h4>' +
        '<div>体力 ' + Math.round(s.stamina) + bar(s.stamina) + ' 心情 ' + Math.round(s.mood) + bar(s.mood) + '</div>' +
        '<div class="muted">保底 ¥' + s.base + ' + 提成 ' + Math.round(s.rate * 100) + '% · 自带熟客 ' + s.clients + '</div><div>排班:' +
        [0, 1, 2].map(function (p) {
          var dis = s.only !== undefined && s.only !== p;
          return '<label><input type="checkbox" data-duty="' + s.id + ':' + p + '"' + (s.onDuty[p] && !dis ? ' checked' : '') + (dis ? ' disabled' : '') + '> ' + Sim.PH_NAME[p] + '</label> ';
        }).join('') + '</div>' +
        (s.skill === 'rub' ? '<div>力道:<select data-force="' + s.id + '">' + ['轻', '中', '重'].map(function (f) { return '<option' + (f === s.force ? ' selected' : '') + '>' + f + '</option>'; }).join('') + '</select></div>' : '') + '</div>';
    });
    h += '<div class="card"><h4>老孙 <small class="muted">锅炉兼保洁</small></h4><div class="muted">日薪 ¥60。偶尔请假,那天每个时段少 1 点行动点。</div></div>';
    $('tab-staff').innerHTML = h;
  }
  function renderLedger() {
    var L = S.led, g = S.hist.slice(-30), mx = Math.max.apply(null, g.map(function (x) { return x.rev; }).concat([1000]));
    var svg = '<svg viewBox="0 0 300 70" width="100%" height="70">' + g.map(function (x, i) { var hh = x.rev / mx * 60; return '<rect x="' + (i * 10) + '" y="' + (65 - hh) + '" width="8" height="' + hh + '" fill="#4A8B9B"><title>第' + (x.d + 1) + '天 流水¥' + Math.round(x.rev) + ' 客' + x.g + '</title></rect>'; }).join('') + '</svg>';
    var lv = S.level, next = { 1: '街坊浴室:口碑≥2级 + 完成 1 次设备升级', 2: '老城洗浴中心:口碑≥3级 + 累计服务 2000 人次(' + S.served + ')', 3: '老字号浴场:口碑≥4级 + 年度卫生检查 A 级(上次 ' + (S.lastInspect || '无') + ')', 4: '已是最高等级' }[lv];
    $('tab-ledger').innerHTML = '<div class="card"><h4>今日(截至目前)</h4><table>' +
      '<tr><td>收入(票+服务+茶水)</td><td>¥' + fmt(L.ticket + L.svc + L.tea) + '</td></tr><tr><td>月卡确认收入</td><td>¥' + fmt(L.card) + '</td></tr>' +
      '<tr><td>能源</td><td>-¥' + fmt(L.energy) + '</td></tr><tr><td>师傅提成</td><td>-¥' + fmt(L.comm) + '</td></tr><tr><td>耗材水电</td><td>-¥' + fmt(L.supply) + '</td></tr><tr><td>客人</td><td>' + L.guests + ' 位</td></tr></table></div>' +
      '<div class="card"><h4>近 30 天流水</h4>' + svg + '<div class="muted">冬季是旺季,夏季淡季,可对比体感。</div></div>' +
      '<div class="card"><h4>月卡预收负债</h4>¥' + Sim.liability(S) + '(剩 ' + S.cardUses + ' 次服务要兑现)。售卡已入账的现金 ¥' + fmt(S.cardCash) + ',不是纯利润。</div>' +
      '<div class="card"><h4>澡堂等级 ' + lv + ':' + Sim.LV_NAME[lv] + '</h4><div class="muted">下一级 — ' + next + '</div><div class="muted">熟客 ' + Sim.regs(S).length + '/8 · 累计服务 ' + S.served + ' · 事故 ' + S.stats.accidents + '</div></div>';
  }
  function renderUpg() {
    var h = '<div class="card"><h4>防滑垫 <small class="muted">¥400</small></h4><div class="muted">降低 70% 滑倒概率,每天要铺(1 点行动点)。</div><button data-upg="mat+"' + (S.fac.mat || S.money < 400 ? ' disabled' : '') + '>' + (S.fac.mat ? '已购买' : '购买') + '</button></div>';
    Sim.UPG.forEach(function (u) {
      var ok = u.ok(S), lock = S.level < u.lv;
      h += '<div class="card"><h4>' + u.name + ' <small class="muted">¥' + fmt(u.cost) + (u.lv > 1 ? ' · 需等级 ' + u.lv : '') + '</small></h4><div class="muted">' + u.desc + '</div>' +
        '<button data-upg="' + u.id + '"' + (!ok || lock || S.money < u.cost ? ' disabled' : '') + '>' + (!ok ? '已完成' : lock ? '等级不够' : '改造') + '</button></div>';
    });
    $('tab-upg').innerHTML = h;
  }
  function renderTab() {
    if (tab === 'regs') renderRegs(); else if (tab === 'staff') renderStaff(); else if (tab === 'ledger') renderLedger(); else if (tab === 'upg') renderUpg();
  }

  // ---------- 场景 ----------
  var cv, ctx;
  function mix(a, b, t) { return [0, 1, 2].map(function (i) { return Math.round(a[i] + (b[i] - a[i]) * t); }); }
  function draw(dt) {
    var W = 640, H = 300, c = ctx;
    c.fillStyle = '#F3EFE6'; c.fillRect(0, 0, W, 175);
    c.strokeStyle = '#e1dacb'; c.lineWidth = 1;
    for (var x = 0; x < W; x += 30) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 175); c.stroke(); }
    for (var y = 0; y < 175; y += 30) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
    c.fillStyle = '#5b8a67'; c.fillRect(0, 105, W, 70); // 绿墙裙
    c.fillStyle = '#c9bfa9'; c.fillRect(0, 175, W, 125);
    c.strokeStyle = '#b8ad98'; for (x = 0; x < W; x += 40) { c.beginPath(); c.moveTo(x, 175); c.lineTo(x - 30, 300); c.stroke(); }
    c.fillStyle = '#fff7'; c.font = '12px sans-serif';
    // 更衣/手牌
    c.fillStyle = '#8a6b4a'; c.fillRect(8, 40, 100, 62); c.fillStyle = '#f3efe6'; c.font = '12px sans-serif'; c.fillText('手牌墙 ' + S.cust.length + '/' + S.fac.lockers, 14, 58);
    for (var i = 0; i < S.cust.length && i < 60; i++) { c.fillStyle = S.cust[i].reg ? '#e8b64a' : '#d9d2c0'; c.fillRect(14 + (i % 15) * 6, 66 + Math.floor(i / 15) * 8, 5, 6); }
    // 淋浴
    for (i = 0; i < S.fac.showers; i++) { c.fillStyle = '#9aa7a8'; c.fillRect(120 + i * 22, 30, 14, 5); c.fillStyle = '#9CC5C0'; c.fillRect(126 + i * 22, 36, 2, 36); }
    c.fillStyle = '#fff'; c.fillText('淋浴', 120, 90);
    // 池
    var t = Math.min(1, S.turb / 100), wc = mix([74, 139, 155], [150, 130, 90], t);
    c.fillStyle = '#efe9da'; c.fillRect(190, 118, 260, 128);
    c.fillStyle = 'rgb(' + wc + ')'; c.fillRect(198, 126, 244, 112);
    c.strokeStyle = '#fff5'; c.lineWidth = 1.5;
    var ph = (Date.now() / 600) % 6.28;
    for (i = 0; i < 4; i++) { c.beginPath(); for (x = 198; x <= 442; x += 8) { var yy = 140 + i * 25 + Math.sin(x / 18 + ph + i) * 2; if (x === 198) c.moveTo(x, yy); else c.lineTo(x, yy); } c.stroke(); }
    c.fillStyle = '#fff'; c.font = 'bold 13px sans-serif'; c.fillText(((S.shown !== undefined && S.mode === 'run') ? S.shown : S.temp).toFixed(1) + '℃', 204, 142);
    // 搓澡区
    c.fillStyle = '#fff'; c.font = '12px sans-serif'; c.fillText('搓澡床 ' + S.fac.beds, 470, 118);
    for (i = 0; i < S.fac.beds; i++) { c.fillStyle = '#e8dcc2'; c.fillRect(470 + i * 38, 125, 32, 14); c.fillStyle = '#b65a45'; c.fillRect(470 + i * 38, 139, 4, 10); c.fillRect(498 + i * 38, 139, 4, 10); }
    var qn = S.q.rub.length + S.q.rubF.length;
    for (i = 0; i < qn && i < 12; i++) { c.fillStyle = '#f5d9a8'; c.beginPath(); c.arc(474 + i * 11, 168, 4, 0, 6.3); c.fill(); }
    if (qn) { c.fillStyle = '#fff'; c.fillText('排队 ' + qn, 470, 190); }
    // 休息厅
    c.fillStyle = '#fff'; c.fillText('休息厅 躺椅 ' + S.fac.chairs, 470, 212);
    for (i = 0; i < S.fac.chairs; i++) { c.fillStyle = '#9b7a52'; c.fillRect(470 + (i % 8) * 20, 220 + Math.floor(i / 8) * 14, 16, 8); }
    // 师傅
    S.staff.forEach(function (s, k) { if (s.hired && !s.gone && !s.off && s.onDuty[S.phase]) { c.fillStyle = '#b65a45'; c.beginPath(); c.arc(460 + k * 0, 0, 0, 0, 1); } });
    var sx = 20, on = S.staff.filter(function (s) { return s.hired && !s.gone && !s.off && s.onDuty[S.phase] && (s.only === undefined || s.only === S.phase); });
    on.forEach(function (s) { c.fillStyle = '#b65a45'; c.fillRect(sx, 255, 16, 22); c.beginPath(); c.arc(sx + 8, 250, 7, 0, 6.3); c.fillStyle = '#e8c9a0'; c.fill(); c.fillStyle = '#fff'; c.font = '11px sans-serif'; c.fillText(s.name, sx - 2, 292); sx += 48; });
    // 顾客
    S.cust.forEach(function (cu) {
      var p = pos.get(cu);
      if (!p) { p = { x: 210 + Math.random() * 215, y: 148 + Math.random() * 80, ph: Math.random() * 6 }; pos.set(cu, p); }
      var by = Math.sin(Date.now() / 500 + p.ph) * 1.5;
      var col = cu.reg ? '#e8b64a' : { elder: '#f1e4c3', office: '#c8d8e8', labor: '#e8b9a0', family: '#f2c3d0', young: '#c9e8c8' }[cu.g];
      c.fillStyle = col; c.beginPath(); c.arc(p.x, p.y + by, 6, 0, 6.3); c.fill(); c.strokeStyle = '#0003'; c.lineWidth = 1; c.stroke();
      if (cu.reg) { c.fillStyle = '#5a3d10'; c.font = '10px sans-serif'; c.fillText(cu.name.charAt(0), p.x - 4, p.y + by + 3.5); }
    });
    // 蒸汽
    if (Math.random() < Math.min(1, 0.25 + (S.temp - 36) * 0.05)) steam.push({ x: 200 + Math.random() * 240, y: 130, vy: 0.3 + Math.random() * 0.5, a: 0.5, r: 6 + Math.random() * 8 });
    steam = steam.filter(function (p) { p.y -= p.vy * dt * 0.06; p.r += dt * 0.004; p.a -= dt * 0.0003; return p.a > 0 && p.y > -10; });
    steam.forEach(function (p) { c.fillStyle = 'rgba(200,225,222,' + (p.a * 0.5).toFixed(2) + ')'; c.beginPath(); c.arc(p.x, p.y, p.r, 0, 6.3); c.fill(); });
    // 夜色
    if (S.phase === 2) { c.fillStyle = 'rgba(40,30,10,0.18)'; c.fillRect(0, 0, W, H); }
    if (S.closed || S.day < S.closedUntil) { c.fillStyle = 'rgba(0,0,0,.45)'; c.fillRect(0, 0, W, H); c.fillStyle = '#fff'; c.font = 'bold 26px sans-serif'; c.fillText('暂停营业', 260, 150); }
  }

  // ---------- 主循环 ----------
  function refresh(force) { if (!S) return; hud(); if (dirty || force) { renderTab(); dirty = false; } }
  function frame(ts) {
    var dt = Math.min(100, ts - (last || ts)); last = ts;
    if (S) {
      if (!isModal() || S.mode === 'run') { /* modal blocks below */ }
      if (S.mode === 'run' && !S.pending && !isModal() && !paused) {
        acc += dt;
        var ms = 200 / speed, n = 0;
        while (acc >= ms && n < 8 && S.mode === 'run' && !S.pending) { Sim.step(S); acc -= ms; n++; }
        if (S.mode !== 'run') { acc = 0; paused = true; dirty = true; }
        if (S.pending) { paused = true; acc = 0; }
      }
      // 弹窗调度
      if (!isModal()) {
        if (S.pending) showEvent();
        else if (S.mode === 'end') showEnd();
        else if (S.mode === 'close') { /* 点击按钮后弹出 */ }
        else if (S.mode === 'summary') showSummary();
      }
      hud();
      if (ts - lastSlow > 700) { lastSlow = ts; if (tab === 'ledger' || dirty) { renderTab(); dirty = false; } }
      draw(dt);
    }
    requestAnimationFrame(frame);
  }

  // ---------- 事件绑定 ----------
  document.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('button') : null; if (!t || !S || isModal()) return;
    var a = t.getAttribute('data-act');
    if (t.id === 'b-go') {
      if (S.mode === 'plan') { Sim.startPhase(S); if (S.mode === 'run') { paused = false; speed = speed || 1; if (speed === 0) speed = 1; } dirty = true; }
      else if (S.mode === 'close') showClose();
      return;
    }
    if (t.hasAttribute('data-spd')) { var v = +t.getAttribute('data-spd'); if (v === 0) paused = true; else { paused = false; speed = v; } return; }
    if (t.getAttribute('data-tab')) { tab = t.getAttribute('data-tab'); [].forEach.call(document.querySelectorAll('#tabs button'), function (b) { b.className = b === t ? 'on' : ''; }); [].forEach.call(document.querySelectorAll('.tab'), function (d) { d.classList.add('hide'); }); $('tab-' + tab).classList.remove('hide'); dirty = true; refresh(true); return; }
    if (a) { var r = Sim.act(S, a); if (r.msg) { S.log.push({ d: S.day, m: r.msg, c: r.ok ? 'good' : 'bad' }); } dirty = true; return; }
    var hid = t.getAttribute('data-hire'); if (hid) { var r2 = Sim.act(S, 'hire', hid); S.log.push({ d: S.day, m: r2.msg, c: r2.ok ? 'good' : 'bad' }); dirty = true; return; }
    var up = t.getAttribute('data-upg'); if (up) { var r3 = Sim.act(S, up === 'mat+' ? 'mat+' : 'upgrade', up); S.log.push({ d: S.day, m: r3.msg, c: r3.ok ? 'good' : 'bad' }); dirty = true; return; }
    var sy = t.getAttribute('data-sys');
    if (sy === 'save') { S.log.push({ d: S.day, m: save() ? '已存档' : '存档失败', c: 'good' }); }
    else if (sy === 'load') { var L = load(); if (L) { S = L; resetShown(); paused = true; dirty = true; S.log.push({ d: S.day, m: '已读取存档', c: 'good' }); } }
    else if (sy === 'export') { var tx = JSON.stringify(S); modal('<h3>存档文本</h3><textarea style="width:100%;height:160px" readonly>' + esc(tx) + '</textarea><div class="choices"><button data-x="1">关闭</button></div>', function (b) { b.onclick = function (ev) { if (ev.target.getAttribute('data-x')) closeModal(); }; }); }
    else if (sy === 'new') { modal('<h3>重新开始?</h3><p>当前进度会被覆盖。</p><div class="choices"><button class="primary" data-y="1">确定重新开始</button><button data-y="0">取消</button></div>', function (b) { b.onclick = function (ev) { var y = ev.target.getAttribute('data-y'); if (y === null) return; if (y === '1') { S = Sim.newGame(); save(); resetShown(); paused = true; dirty = true; } closeModal(); }; }); }
  });
  document.addEventListener('change', function (e) {
    var t = e.target; if (!S) return;
    if (t.id === 'o-tier') { if (!Sim.set(S, 'tier', t.value)) { S.log.push({ d: S.day, m: '卫生评级 C,不能定精品价', c: 'bad' }); } }
    else if (t.id === 'o-elder') Sim.set(S, 'elder', t.checked);
    else if (t.id === 'o-family') Sim.set(S, 'family', t.checked);
    else if (t.id === 'o-auto') Sim.set(S, 'auto', t.checked);
    else if (t.getAttribute('data-reg')) Sim.setRegTea(S, t.getAttribute('data-reg'), t.value);
    else if (t.getAttribute('data-force')) Sim.setStaff(S, t.getAttribute('data-force'), 'force', t.value);
    else if (t.getAttribute('data-duty')) { var p = t.getAttribute('data-duty').split(':'); Sim.setStaff(S, p[0], 'duty', [+p[1], t.checked]); }
  });
  document.addEventListener('input', function (e) { if (e.target.id === 'o-slider' && S) Sim.set(S, 'target', +e.target.value); });
  document.addEventListener('keydown', function (e) {
    if (!S || isModal()) return;
    if (e.code === 'Space') { e.preventDefault(); if (S.mode === 'run') paused = !paused; else $('b-go').click(); }
  });
  window.addEventListener('error', function (e) { var d = document.createElement('div'); d.style.cssText = 'position:fixed;bottom:0;left:0;right:0;background:#b0412e;color:#fff;padding:4px;z-index:99;font-size:12px'; d.textContent = '出错:' + e.message; document.body.appendChild(d); });

  cv = $('scene'); ctx = cv.getContext('2d');
  window.__game = { get S() { return S; }, Sim: Sim };
  showStart();
  requestAnimationFrame(frame);
})();
