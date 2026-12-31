// node test.js [days] [seed] [smart]  —— 自动驾驶跑完整循环,检查无报错/无 NaN
const Sim = require('./sim.js');
const days = +process.argv[2] || 360, seed = +process.argv[3] || 7, smart = process.argv[4] !== 'dumb';
const S = Sim.newGame(seed);
if (smart) Sim.set(S, 'auto', true);
let guard = 0, evs = {}, rows = [];
function chk() {
  for (const k of ['money', 'rep', 'temp', 'turb']) if (!Number.isFinite(S[k])) throw new Error('NaN ' + k + ' day ' + S.day);
}
while (S.day < days && guard++ < 200000) {
  if (S.pending) { const v = Sim.eventView(S); evs[v.title] = (evs[v.title] || 0) + 1; Sim.resolve(S, S.pending.id === 'staffAsk' || S.pending.id === 'rival' ? 0 : 0); continue; }
  if (S.mode === 'plan') {
    if (smart) {
      if (S.filters < 4) Sim.act(S, 'buyFilters');
      if (S.money > 4000 && !S.fac.mat) Sim.act(S, 'mat+');
      if (S.money > 30000) for (const u of Sim.UPG) if (S.level >= u.lv && u.ok(S) && S.money > u.cost + 15000 && u.id !== 'brand') Sim.act(S, 'upgrade', u.id);
      for (const id of ['ji']) if (S.money > 5000) Sim.act(S, 'hire', id);
      Sim.act(S, 'hire', 'liuj'); Sim.act(S, 'hire', 'song');
      if (S.day > 5) Sim.act(S, 'apprentice', 'zheng'); if (S.day >= 60 && S.money > 20000) Sim.act(S, 'share', 'zheng');
      if (S.phase === 0) Sim.act(S, 'mat');
      if (Sim.cal(S).wd === 0) Sim.act(S, 'maint');
      if (S.money < 3000) Sim.act(S, 'loan');
    }
    Sim.startPhase(S); chk(); continue;
  }
  if (S.mode === 'run') { Sim.step(S); chk(); continue; }
  if (S.mode === 'close') { Sim.closeDay(S, smart); continue; }
  if (S.mode === 'summary') {
    const s = S.summary;
    if (s.day % 30 === 29) rows.push(`第${Math.floor(s.day / 30) + 1}月 钱${Math.round(S.money)} 口碑${Math.round(S.rep)}(L${Sim.repLevel(S)}) 等级${S.level} 熟客${Sim.regs(S).length} 末日客${s.guests} 满意${s.sat} 日净${Math.round(s.net)} 卫生${s.hygiene}`);
    Sim.nextDay(S); continue;
  }
  if (S.mode === 'end') { console.log('结局:', S.ended); Sim.keepPlaying(S); if (S.mode === 'end') break; }
}
console.log(rows.join('\n'));
console.log('事件:', JSON.stringify(evs));
console.log('day', S.day, 'money', Math.round(S.money), 'rep', Math.round(S.rep), 'served', S.served, 'ended', S.ended);
const raw = JSON.stringify(S); const S2 = JSON.parse(raw); if (S2.day !== S.day) throw new Error('save');
console.log('OK, save size', raw.length);
