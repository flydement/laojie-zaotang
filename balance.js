// node balance.js [seeds=20] [policy=smart|lite]  多种子数值模拟:按游戏月平均的利润/客流/口碑
const Sim = require('./sim.js');
const N = +process.argv[2] || 20, policy = process.argv[3] || 'smart';
function run(seed) {
  const S = Sim.newGame(seed); Sim.set(S, 'auto', true);
  const mon = Array.from({ length: 12 }, () => ({ d: 0, net: 0, guests: 0, sat: 0, start: 0, spent: 0 }));
  let guard = 0, upSpent = 0, lastMoney = S.money, curM = -1;
  const upg = (id, cost) => { const r = Sim.act(S, 'upgrade', id); if (r.ok) upSpent += cost; return r.ok; };
  while (S.day < 360 && guard++ < 200000) {
    if (S.pending) { Sim.resolve(S, 0); continue; }
    if (S.mode === 'plan') {
      if (S.filters < 4) Sim.act(S, 'buyFilters');
      if (S.money > 4000 && !S.fac.mat) Sim.act(S, 'mat+');
      const lim = policy === 'smart' ? 15000 : 40000;
      if (S.money > 30000) for (const u of Sim.UPG) if (S.level >= u.lv && u.ok(S) && S.money > u.cost + lim && u.id !== 'brand') upg(u.id, u.cost);
      if (S.money > 5000) Sim.act(S, 'hire', 'ji');
      Sim.act(S, 'hire', 'liuj'); Sim.act(S, 'hire', 'song');
      if (S.day > 5) Sim.act(S, 'apprentice', 'zheng'); if (S.day >= 60 && S.money > 20000) Sim.act(S, 'share', 'zheng');
      if (S.phase === 0) Sim.act(S, 'mat');
      if (Sim.cal(S).wd === 0) Sim.act(S, 'maint');
      if (S.money < 3000) Sim.act(S, 'loan');
      if (Sim.autoPolicy) Sim.autoPolicy(S, upg);
      Sim.startPhase(S); continue;
    }
    if (S.mode === 'run') { Sim.step(S); continue; }
    if (S.mode === 'close') { Sim.closeDay(S, true); continue; }
    if (S.mode === 'summary') {
      const s = S.summary, m = Math.floor(s.day / 30), M = mon[m];
      M.d++; M.net += s.net; M.guests += s.guests; M.sat += s.sat;
      Sim.nextDay(S); continue;
    }
    if (S.mode === 'end') { Sim.keepPlaying(S); if (S.mode === 'end') break; }
  }
  return { mon, money: S.money, rep: S.rep, level: S.level, regs: Sim.regs(S).length, ended: S.ended, upSpent, staff: S.staff.filter(s => s.hired && !s.gone).length };
}
const A = Array.from({ length: 12 }, () => ({ d: 0, net: 0, guests: 0, sat: 0 }));
let money = [], lv = 0, regs = 0, ends = {}, rep = 0, up = 0;
for (let i = 1; i <= N; i++) {
  const r = run(i); money.push(r.money); lv += r.level; regs += r.regs; rep += r.rep; up += r.upSpent; ends[r.ended] = (ends[r.ended] || 0) + 1;
  r.mon.forEach((m, k) => { A[k].d += m.d; A[k].net += m.net; A[k].guests += m.guests; A[k].sat += m.sat; });
}
const names = ['10月', '11月', '12月', '1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月'];
A.forEach((m, k) => console.log(names[k], '日净', Math.round(m.net / m.d), '日客', Math.round(m.guests / m.d), '满意', Math.round(m.sat / m.d)));
money.sort((a, b) => a - b);
console.log('年末资金 min/中位/max', Math.round(money[0]), Math.round(money[N >> 1]), Math.round(money[N - 1]), '平均改造支出', Math.round(up / N), '平均等级', (lv / N).toFixed(2), '熟客', (regs / N).toFixed(1), '口碑', Math.round(rep / N), JSON.stringify(ends));
