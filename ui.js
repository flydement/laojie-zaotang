(function () {
  'use strict';
  var KEY = 'laojie-zaotang-save-v1';
  var $ = function (id) { return document.getElementById(id); };
  var S = null, speed = 1, paused = true, tab = 'ops', dirty = true, acc = 0, last = 0, lastSlow = 0, shownEv = false, shownSum = false, shownClose = false, shownEnd = false;
  var pos = new WeakMap(), steam = [];
  var fmt = function (n) { return Math.round(n).toLocaleString('en-US'); };
  var esc = function (s) { return String(s).replace(/[&<>]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]; }); };

  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); return true; } catch (e) { return false; } }
  function load() { try { var r = localStorage.getItem(KEY); return r ? Sim.migrate(JSON.parse(r)) : null; } catch (e) { return null; } }
  Sim.onSave(function () { save(); });

  // ---------- 提示 / 引导 ----------
  var toastT = 0, lastLogRef = null, lastToast = 0, tutFlag = {};
  function toast(m, ok) {
    var t = $('toast'); t.textContent = m; t.className = 'show ' + (ok ? 'good' : 'bad');
    clearTimeout(toastT); toastT = setTimeout(function () { t.className = ''; }, 2600);
  }
  function note(m, ok) { if (!m) return; S.log.push({ d: S.day, m: m, c: ok ? 'good' : 'bad' }); toast(m, ok); Snd.play(ok ? 'good' : 'bad'); floatText(ok ? '✔' : '✘', 300 + Math.random() * 60, 190, ok ? '#bfe8c0' : '#ff9a8a'); }
  var TUT = [
    { t: '欢迎!老顾头今天要来,他喜欢 42℃。把「经营」页的水温滑块拖到 42℃。', el: '#o-slider', ok: function () { return S.target === 42; } },
    { t: '好。点「熟客」页,看看老顾头还爱什么。', el: '[data-tab=regs]', ok: function () { return tab === 'regs'; } },
    { t: '给老顾头备茶:下拉框选「茉莉花茶」。', el: '[data-reg=gu]', ok: function () { var g = S.regs[0]; return g.sel === g.tea; } },
    { t: '回到「经营」页。', el: '[data-tab=ops]', ok: function () { return tab === 'ops'; } },
    { t: '点「开始早市」。', el: '#b-go', ok: function () { return S.mode === 'run' || S.phase > 0 || S.day > 0; } },
    { t: '客人会让池水变浑。浊度高了,点「过滤循环」(每时段 4 点行动点)。', el: '[data-act=filter]', ok: function () { return tutFlag.filter || S.phase > 0 || S.day > 0; } },
    { t: '三个时段都跑完后,点「打烊结算」,看日结账。之后每天顶部 💡 有提示。', el: '#b-go', ok: function () { return S.mode === 'close' || S.mode === 'summary' || S.day > 0; } }
  ];
  function coach() {
    var el = $('coach'), old = document.querySelector('.tutglow');
    if (!S || typeof S.tut !== 'number' || S.tut >= TUT.length) {
      if (S && typeof S.tut === 'number') { S.tut = 'done'; toast('新手引导完成,祝经营顺利!', true); }
      el.classList.add('hide'); if (old) old.classList.remove('tutglow'); return;
    }
    while (S.tut < TUT.length && TUT[S.tut].ok()) { S.tut++; Snd.play('good'); }
    if (S.tut >= TUT.length) return coach();
    var st = TUT[S.tut], tg = document.querySelector(st.el);
    el.classList.remove('hide');
    var h = '🧭 引导 ' + (S.tut + 1) + '/' + TUT.length + ':' + st.t + ' <button data-tut="skip">跳过</button>';
    if (el.getAttribute('data-h') !== h) { el.innerHTML = h; el.setAttribute('data-h', h); }
    if (old && old !== tg) old.classList.remove('tutglow');
    if (tg) tg.classList.add('tutglow');
  }
  function watchLog() {
    var L = S.log, i = L.indexOf(lastLogRef), fresh = i < 0 ? [] : L.slice(i + 1);
    lastLogRef = L[L.length - 1];
    var b = fresh.filter(function (l) { return l.c === 'bad'; }), g = fresh.filter(function (l) { return l.c === 'good'; });
    if ((b.length || g.length) && Date.now() - lastToast > 1500) { var m = (b[b.length - 1] || g[g.length - 1]); lastToast = Date.now(); toast(m.m, m.c === 'good'); if (m.c === 'bad' && /滑倒|事故/.test(m.m)) Snd.play('slip'); else Snd.play(m.c === 'good' ? 'coin' : 'bad'); }
  }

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
          Snd.unlock(); S = k === 'cont' ? sv : Sim.newGame(); if (k === 'new') save();
          closeModal(); resetShown(); dirty = true; paused = true; refresh(true);
        };
      });
  }
  function resetShown() { shownEv = shownSum = shownClose = shownEnd = false; }

  function showEvent() {
    var v = Sim.eventView(S); if (!v) return;
    Snd.play('alert');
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
    Snd.play('chime');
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
  function stars(n) { n = Math.floor(n); return '★★★★★'.slice(0, n) + '☆☆☆☆☆'.slice(0, 5 - n); }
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
    var h = '<p class="muted">每位师傅每时段最多服务 8+手艺×2 人。体力低会慢、请假;心情低会提要求或被对门挖走。手艺 4 星以上的老师傅可以收徒(学徒 90 天出师补位),或让他入股(分红 5% 净利,不再被挖,自带熟客更旺)。</p>';
    S.staff.forEach(function (s) {
      if (s.gone) { h += '<div class="card"><h4>' + s.name + ' <span class="pill r">已离开</span></h4></div>'; return; }
      var sk = { rub: '搓澡', foot: '修脚', hair: '剃头' }[s.skill] + (s.female ? '(女宾)' : '');
      if (!s.hired) {
        h += '<div class="card"><h4>' + s.name + ' <small class="muted">' + sk + ' ' + stars(s.art) + '</small></h4><div class="muted">保底 ¥' + s.base + ' + 提成 ' + Math.round(s.rate * 100) + '% · 自带熟客 ' + s.clients + '</div>' +
          '<button data-hire="' + s.id + '"' + ((s.id === 'song' && !S.fac.hair) || (s.female && !S.fac.female) ? ' disabled' : '') + '>招募(签约费 ¥' + s.fee + ')</button>' +
          (s.id === 'song' ? ' <span class="muted">需剃头椅,只做午后</span>' : s.female ? ' <span class="muted">需女宾区</span>' : '') + '</div>'; return;
      }
      h += '<div class="card"><h4>' + s.name + ' <small class="muted">' + sk + ' ' + stars(s.art) + ' · ' + s.temper + (s.off ? ' · 请假中' : '') + '</small>' + (s.appr ? ' <span class="pill">学徒 ' + Math.min(90, S.day - s.born) + '/90 天</span>' : '') + (s.share ? ' <span class="pill g">股东</span>' : '') + '</h4>' +
        '<div>体力 ' + Math.round(s.stamina) + bar(s.stamina) + ' 心情 ' + Math.round(s.mood) + bar(s.mood) + '</div>' +
        '<div class="muted">保底 ¥' + s.base + ' + 提成 ' + Math.round(s.rate * 100) + '% · 自带熟客 ' + s.clients + '</div><div>排班:' +
        [0, 1, 2].map(function (p) {
          var dis = s.only !== undefined && s.only !== p;
          return '<label><input type="checkbox" data-duty="' + s.id + ':' + p + '"' + (s.onDuty[p] && !dis ? ' checked' : '') + (dis ? ' disabled' : '') + '> ' + Sim.PH_NAME[p] + '</label> ';
        }).join('') + '</div>' +
        (!s.appr && s.art >= 4 ? '<div>' + (S.appr || S.apprN >= 3 ? '' : '<button data-appr="' + s.id + '"' + (S.money < 300 || S.mode !== 'plan' ? ' disabled' : '') + '>收徒 <small>¥300 · 90 天出师</small></button> ') + (s.share ? '' : '<button data-share="' + s.id + '"' + (S.money < 5000 || S.day < 60 || S.mode !== 'plan' ? ' disabled' : '') + '>入股 <small>¥5,000 · 分红 5% 净利</small></button>') + '</div>' : '') +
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
  var cv, ctx, bgc = null, bgKey = '', floaters = [], lastInc = 0;
  function mix(a, b, t) { return [0, 1, 2].map(function (i) { return Math.round(a[i] + (b[i] - a[i]) * t); }); }
  function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function floatText(txt, x, y, col) { if (floaters.length < 14) floaters.push({ t: txt, x: x, y: y, a: 1, col: col || '#ffe08a' }); }
  var SKY = [[255, 236, 190], [190, 225, 245], [40, 52, 96]];
  function drawBg() {
    var key = [S.phase, S.fac.showers, S.fac.beds, S.fac.chairs, S.fac.steam, S.fac.jacuzzi, S.fac.canteen, S.fac.female, S.fac.mat, S.boiler.type].join();
    if (bgc && key === bgKey) return; bgKey = key;
    bgc = bgc || document.createElement('canvas'); bgc.width = 640; bgc.height = 300;
    var c = bgc.getContext('2d'), W = 640, x, y, i;
    var g = c.createLinearGradient(0, 0, 0, 175); g.addColorStop(0, '#f8f3e6'); g.addColorStop(1, '#ebe3d0'); c.fillStyle = g; c.fillRect(0, 0, W, 175);
    c.strokeStyle = '#ddd5c2'; c.lineWidth = 1;
    for (x = 0; x < W; x += 24) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, 105); c.stroke(); }
    for (y = 0; y < 105; y += 24) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
    c.fillStyle = '#5b3a24'; c.fillRect(0, 0, W, 12); c.fillStyle = '#7a5334'; for (x = 40; x < W; x += 120) c.fillRect(x, 0, 10, 12);
    // 绿墙裙(瓷砖)
    c.fillStyle = '#4f7a5c'; c.fillRect(0, 105, W, 70);
    c.strokeStyle = '#3f664c'; for (x = 0; x < W; x += 20) { c.beginPath(); c.moveTo(x, 105); c.lineTo(x, 175); c.stroke(); } for (y = 105; y < 175; y += 17) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
    c.fillStyle = '#e8dfc8'; c.fillRect(0, 102, W, 4);
    // 窗(随时段变色)
    for (i = 0; i < 2; i++) {
      var wx = 335 + i * 62; c.fillStyle = '#c9b48a'; rr(c, wx - 3, 17, 52, 70, 22); c.fill();
      var sky = SKY[S.phase], gg = c.createLinearGradient(0, 20, 0, 85); gg.addColorStop(0, 'rgb(' + sky + ')'); gg.addColorStop(1, 'rgb(' + mix(sky, [255, 255, 255], 0.5) + ')');
      c.fillStyle = gg; rr(c, wx, 20, 46, 64, 20); c.fill();
      c.strokeStyle = '#c9b48a'; c.lineWidth = 2; c.beginPath(); c.moveTo(wx + 23, 20); c.lineTo(wx + 23, 84); c.moveTo(wx, 52); c.lineTo(wx + 46, 52); c.stroke();
      if (S.phase === 2) { c.fillStyle = '#fff6c8'; c.beginPath(); c.arc(wx + 14, 38, 5, 0, 6.3); c.fill(); }
    }
    // 招牌
    c.fillStyle = '#7a2e22'; rr(c, 492, 16, 124, 36, 6); c.fill(); c.strokeStyle = '#e8b64a'; c.lineWidth = 2; rr(c, 495, 19, 118, 30, 4); c.stroke();
    c.fillStyle = '#ffe9a8'; c.font = 'bold 20px "Songti SC","STSong",serif'; c.fillText('老街澡堂', 512, 42);
    c.fillStyle = '#6b5030'; c.fillRect(520, 0, 2, 16); c.fillRect(586, 0, 2, 16);
    // 锅炉间
    c.fillStyle = '#5e5a55'; rr(c, 560, 62, 68, 38, 4); c.fill(); c.fillStyle = '#3d3a37'; c.fillRect(566, 68, 22, 26);
    c.fillStyle = '#d8d0c0'; c.font = '10px sans-serif'; c.fillText(S.boiler.type === 'coal' ? '煤炉' : '燃气炉', 594, 84);
    // 地面
    c.fillStyle = '#cdc3ad'; c.fillRect(0, 175, W, 125);
    for (y = 175; y < 300; y += 25) for (x = ((y / 25) % 2) * 25 - 25; x < W; x += 50) { c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(x, y, 25, 25); }
    c.strokeStyle = '#b8ad98'; c.lineWidth = 1; for (y = 175; y < 300; y += 25) { c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
    // 淋浴
    for (i = 0; i < S.fac.showers; i++) { c.fillStyle = '#a9b4b5'; c.fillRect(120 + i * 22, 30, 14, 5); c.fillRect(126 + i * 22, 34, 2, 4); c.fillStyle = '#9CC5C0'; c.fillRect(126 + i * 22, 38, 2, 34); }
    c.fillStyle = '#4a4538'; c.font = '12px sans-serif'; c.fillText('淋浴 ' + S.fac.showers, 120, 92);
    // 手牌墙框
    c.fillStyle = '#8a6b4a'; rr(c, 8, 38, 104, 66, 4); c.fill();
    // 搓澡床
    c.fillStyle = '#4a4538'; c.fillText('搓澡床 ' + S.fac.beds, 470, 118);
    for (i = 0; i < S.fac.beds; i++) { c.fillStyle = '#e8dcc2'; rr(c, 470 + i * 38, 125, 32, 14, 3); c.fill(); c.fillStyle = '#8a5a3a'; c.fillRect(472 + i * 38, 139, 4, 10); c.fillRect(498 + i * 38, 139, 4, 10); }
    // 休息厅
    c.fillStyle = '#4a4538'; c.fillText('休息厅 躺椅 ' + S.fac.chairs, 470, 212);
    for (i = 0; i < S.fac.chairs; i++) { c.fillStyle = '#9b7a52'; rr(c, 470 + (i % 8) * 20, 220 + Math.floor(i / 8) * 14, 16, 8, 2); c.fill(); }
    // 设施图标
    if (S.fac.steam) { c.fillStyle = '#b08a5c'; rr(c, 600, 150, 34, 50, 3); c.fill(); c.fillStyle = '#fff'; c.font = '11px sans-serif'; c.fillText('汗蒸', 604, 180); }
    if (S.fac.jacuzzi) { c.fillStyle = '#efe9da'; c.beginPath(); c.ellipse(300, 276, 40, 15, 0, 0, 6.3); c.fill(); c.fillStyle = '#6fb0c0'; c.beginPath(); c.ellipse(300, 276, 34, 11, 0, 0, 6.3); c.fill(); }
    if (S.fac.canteen) { c.fillStyle = '#8a5a3a'; rr(c, 362, 262, 88, 26, 3); c.fill(); c.fillStyle = '#f3efe6'; c.font = '11px sans-serif'; c.fillText('小食堂', 390, 280); }
    if (S.fac.female) { c.fillStyle = '#c96a7a'; c.fillRect(120, 108, 60, 5); c.fillStyle = '#f3efe6'; c.font = '11px sans-serif'; c.fillText('女宾', 138, 126); }
    if (S.fac.mat) { c.fillStyle = '#3f5a4a'; c.fillRect(130, 180, 50, 8); }
  }
  function person(c, x, y, col, scale, hair, under) {
    var s = scale || 1;
    if (!under) { c.fillStyle = col; rr(c, x - 5 * s, y + 3 * s, 10 * s, 12 * s, 3 * s); c.fill(); }
    c.fillStyle = '#efcfa6'; c.beginPath(); c.arc(x, y, 5 * s, 0, 6.3); c.fill();
    c.fillStyle = hair || '#3a3028'; c.beginPath(); c.arc(x, y - 1.5 * s, 5 * s, Math.PI, 0); c.fill();
  }
  function draw(dt) {
    var W = 640, H = 300, c = ctx, i, x, now = Date.now();
    drawBg(); c.drawImage(bgc, 0, 0);
    // 手牌
    c.fillStyle = '#f3efe6'; c.font = '12px sans-serif'; c.fillText('手牌墙 ' + S.cust.length + '/' + S.fac.lockers, 14, 54);
    for (i = 0; i < S.fac.lockers && i < 60; i++) { c.fillStyle = i < S.cust.length ? (S.cust[i].reg ? '#e8b64a' : '#c9c1ad') : '#6a5238'; c.fillRect(14 + (i % 15) * 6, 62 + Math.floor(i / 15) * 9, 5, 7); }
    // 锅炉火
    var fy = S.boiler.faulty ? 0 : (S.mode === 'run' ? 1 : 0.4), fl = 0.6 + Math.sin(now / 90) * 0.2 + Math.random() * 0.2;
    c.fillStyle = 'rgba(255,' + Math.round(120 + 80 * fl) + ',40,' + (0.85 * fy).toFixed(2) + ')'; c.fillRect(569, 80 + (1 - fl) * 8, 16, 12 * fl + 2);
    // 池
    var t = Math.min(1, S.turb / 100), wc = mix([74, 150, 170], [150, 130, 90], t), wc2 = mix([60, 120, 140], [120, 105, 70], t);
    c.fillStyle = '#efe9da'; rr(c, 188, 116, 264, 132, 12); c.fill(); c.strokeStyle = '#cfc6b0'; c.lineWidth = 2; rr(c, 188, 116, 264, 132, 12); c.stroke();
    var wg = c.createLinearGradient(0, 126, 0, 238); wg.addColorStop(0, 'rgb(' + wc + ')'); wg.addColorStop(1, 'rgb(' + wc2 + ')');
    c.fillStyle = wg; rr(c, 197, 125, 246, 114, 8); c.fill();
    c.save(); rr(c, 197, 125, 246, 114, 8); c.clip();
    var ph = (now / 700) % 6.28; c.strokeStyle = 'rgba(255,255,255,.28)'; c.lineWidth = 1.5;
    for (i = 0; i < 5; i++) { c.beginPath(); for (x = 197; x <= 443; x += 8) { var yy = 138 + i * 22 + Math.sin(x / 18 + ph + i) * 2.5; if (x === 197) c.moveTo(x, yy); else c.lineTo(x, yy); } c.stroke(); }
    // 池中顾客(只露头肩)
    S.cust.forEach(function (cu) {
      var p = pos.get(cu);
      if (!p) { p = { x: 215 + Math.random() * 210, y: 145 + Math.random() * 80, ph: Math.random() * 6, tx: 0, ty: 0 }; p.tx = p.x; p.ty = p.y; pos.set(cu, p); }
      if (Math.random() < 0.01) { p.tx = 215 + Math.random() * 210; p.ty = 145 + Math.random() * 80; }
      p.x += (p.tx - p.x) * 0.01; p.y += (p.ty - p.y) * 0.01;
      var by = Math.sin(now / 500 + p.ph) * 1.5, col = cu.reg ? '#e8b64a' : { elder: '#f1e4c3', office: '#c8d8e8', labor: '#e8b9a0', family: '#f2c3d0', young: '#c9e8c8' }[cu.g];
      var hot = Math.abs((S.shown || S.temp) - cu.pref) > 3;
      person(c, p.x, p.y + by, col, 1.25, cu.g === 'elder' ? '#d8d4cc' : cu.reg ? '#2a2018' : '#3a3028', true);
      if (hot) { c.fillStyle = 'rgba(224,99,75,.5)'; c.beginPath(); c.arc(p.x - 3, p.y + by + 1, 2.5, 0, 6.3); c.fill(); }
      c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(p.x - 8, p.y + by + 5, 16, 2);
      var inq = (cu.want.rub && !cu.done.rub) || (cu.want.foot && !cu.done.foot) || (cu.want.hair && !cu.done.hair);
      if (cu.reg) { c.fillStyle = '#fff'; c.font = 'bold 10px sans-serif'; c.fillText(cu.name.charAt(0), p.x - 4, p.y + by - 9); }
      if (inq && cu.wait > 1) { c.fillStyle = 'rgba(255,255,255,.9)'; c.beginPath(); c.arc(p.x + 9, p.y + by - 9, 5, 0, 6.3); c.fill(); c.fillStyle = '#b0412e'; c.font = '9px sans-serif'; c.fillText('…', p.x + 5, p.y + by - 7); }
    });
    c.restore();
    c.fillStyle = '#fff'; c.font = 'bold 13px sans-serif'; c.shadowColor = 'rgba(0,0,0,.4)'; c.shadowBlur = 3; c.fillText(((S.shown !== undefined && S.mode === 'run') ? S.shown : S.temp).toFixed(1) + '℃', 204, 142); c.shadowBlur = 0;
    // 师傅:搓澡师傅站在床边,其余在底部一排
    var on = S.staff.filter(function (s) { return s.hired && !s.gone && !s.off && s.onDuty[S.phase] && (s.only === undefined || s.only === S.phase); }), sx = 20, bi = 0;
    var busy = S.mode === 'run';
    on.forEach(function (s) {
      var bob = busy ? Math.sin(now / 160 + s.name.length) * 1.5 : 0;
      if (s.skill === 'rub' && bi < S.fac.beds) { person(c, 487 + bi * 38, 108 + bob, s.appr ? '#d98a3a' : '#b65a45', 1.2); bi++; }
      else { person(c, sx + 8, 254 + bob, s.appr ? '#d98a3a' : '#b65a45', 1.4); c.fillStyle = '#4a4538'; c.font = '11px sans-serif'; c.fillText(s.name, sx - 4, 290); sx += 48; }
    });
    // 排队
    var qn = S.q.rub.length + S.q.rubF.length;
    for (i = 0; i < qn && i < 10; i++) person(c, 474 + i * 12, 168 + Math.sin(now / 400 + i) * 1, '#f5d9a8', 1, null, false);
    if (qn) { c.fillStyle = '#b0412e'; c.font = 'bold 12px sans-serif'; c.fillText('排队 ' + qn, 470, 192); }
    // 蒸汽
    if (Math.random() < Math.min(1, 0.25 + (S.temp - 36) * 0.05)) steam.push({ x: 200 + Math.random() * 240, y: 130, vy: 0.3 + Math.random() * 0.5, a: 0.5, r: 6 + Math.random() * 8 });
    steam = steam.filter(function (p) { p.y -= p.vy * dt * 0.06; p.r += dt * 0.004; p.a -= dt * 0.0003; return p.a > 0 && p.y > -10; });
    steam.forEach(function (p) { c.fillStyle = 'rgba(235,245,243,' + (p.a * 0.55).toFixed(2) + ')'; c.beginPath(); c.arc(p.x, p.y, p.r, 0, 6.3); c.fill(); });
    // 灯光与时段
    var lamps = [150, 320, 520];
    if (S.phase === 2) { c.fillStyle = 'rgba(30,24,60,0.28)'; c.fillRect(0, 0, W, H); }
    else if (S.phase === 0) { c.fillStyle = 'rgba(255,230,180,0.06)'; c.fillRect(0, 0, W, H); }
    lamps.forEach(function (lx) {
      c.fillStyle = '#3a3028'; c.fillRect(lx - 1, 12, 2, 8); c.fillStyle = '#ffd98a'; c.beginPath(); c.arc(lx, 24, 5, 0, 6.3); c.fill();
      var rg = c.createRadialGradient(lx, 24, 2, lx, 24, S.phase === 2 ? 110 : 60); rg.addColorStop(0, 'rgba(255,220,140,' + (S.phase === 2 ? 0.5 : 0.18) + ')'); rg.addColorStop(1, 'rgba(255,220,140,0)');
      c.fillStyle = rg; c.fillRect(lx - 120, 0, 240, 180);
    });
    // 浮动提示
    floaters = floaters.filter(function (f) { f.y -= dt * 0.03; f.a -= dt * 0.0009; return f.a > 0; });
    floaters.forEach(function (f) { c.globalAlpha = Math.max(0, f.a); c.fillStyle = f.col; c.font = 'bold 14px sans-serif'; c.shadowColor = 'rgba(0,0,0,.6)'; c.shadowBlur = 3; c.fillText(f.t, f.x, f.y); c.shadowBlur = 0; c.globalAlpha = 1; });
    // 阶段名
    c.fillStyle = 'rgba(0,0,0,.35)'; rr(c, 8, 8, 96, 22, 6); c.fill(); c.fillStyle = '#fff'; c.font = 'bold 12px sans-serif'; c.fillText(['🌅 早市', '☀️ 午后', '🌙 晚市'][S.phase], 16, 24);
    if (S.closed || S.day < S.closedUntil) { c.fillStyle = 'rgba(0,0,0,.5)'; c.fillRect(0, 0, W, H); c.fillStyle = '#fff'; c.font = 'bold 26px sans-serif'; c.fillText('暂停营业', 260, 150); }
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
      var inc = S.led.ticket + S.led.svc + S.led.tea;
      if (inc < lastInc) lastInc = inc;
      if (S.mode === 'run' && inc - lastInc >= 40) { floatText('+¥' + Math.round(inc - lastInc), 215 + Math.random() * 200, 170, '#ffe08a'); if (Math.random() < 0.5) Snd.play('coin'); }
      lastInc = inc;
      Snd.ambient(S.mode === 'run' && !paused);
      watchLog(); coach();
      hud();
      if (ts - lastSlow > 700) { lastSlow = ts; if (tab === 'ledger' || dirty) { renderTab(); dirty = false; } }
      draw(dt);
    }
    requestAnimationFrame(frame);
  }

  // ---------- 事件绑定 ----------
  document.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('button') : null; if (!t || !S || isModal()) return;
    Snd.unlock(); if (t.id !== 'b-snd') Snd.play('click');
    if (t.getAttribute('data-tut') === 'skip') { S.tut = 'done'; coach(); return; }
    if (t.id === 'b-snd') { t.textContent = Snd.toggle() ? '🔊' : '🔇'; return; }
    var a = t.getAttribute('data-act');
    if (t.id === 'b-go') {
      if (S.mode === 'plan') { Sim.startPhase(S); if (S.mode === 'run') { Snd.play('bell'); paused = false; speed = speed || 1; if (speed === 0) speed = 1; } dirty = true; }
      else if (S.mode === 'close') showClose();
      return;
    }
    if (t.hasAttribute('data-spd')) { var v = +t.getAttribute('data-spd'); if (v === 0) paused = true; else { paused = false; speed = v; } return; }
    if (t.getAttribute('data-tab')) { tab = t.getAttribute('data-tab'); [].forEach.call(document.querySelectorAll('#tabs button'), function (b) { b.className = b === t ? 'on' : ''; }); [].forEach.call(document.querySelectorAll('.tab'), function (d) { d.classList.add('hide'); }); $('tab-' + tab).classList.remove('hide'); dirty = true; refresh(true); return; }
    if (a) { var r = Sim.act(S, a); if (a === 'filter' && r.ok) tutFlag.filter = true; if (r.ok && (a === 'filter' || a === 'water')) Snd.play('splash'); if (r.msg) note(r.msg, r.ok); dirty = true; return; }
    var hid = t.getAttribute('data-hire'); if (hid) { var r2 = Sim.act(S, 'hire', hid); note(r2.msg, r2.ok); dirty = true; return; }
    var ap = t.getAttribute('data-appr'); if (ap) { var r4 = Sim.act(S, 'apprentice', ap); note(r4.msg, r4.ok); dirty = true; return; }
    var shr = t.getAttribute('data-share'); if (shr) { var r5 = Sim.act(S, 'share', shr); note(r5.msg, r5.ok); dirty = true; return; }
    var up = t.getAttribute('data-upg'); if (up) { var r3 = Sim.act(S, up === 'mat+' ? 'mat+' : 'upgrade', up); note(r3.msg, r3.ok); dirty = true; return; }
    var sy = t.getAttribute('data-sys');
    if (sy === 'save') { note(save() ? '已存档' : '存档失败', true); }
    else if (sy === 'tut') { S.tut = 0; tutFlag = {}; toast('引导已重置', true); }
    else if (sy === 'load') { var L = load(); if (L) { S = L; resetShown(); paused = true; dirty = true; lastLogRef = null; note('已读取存档', true); } }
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
