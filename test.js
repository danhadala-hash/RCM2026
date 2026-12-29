const assert = require('assert');
const E = require('./engine.js');
const base = { tyre: 'summer', tyreState: 50, pressure: 2.2, aggr: 5, pilot: 'none' };

assert.deepStrictEqual(E.runPlayer(1, base), E.runPlayer(1, base));
assert.strictEqual(E.wearPer10(5), 1);
assert.strictEqual(E.wearPer10(10), 2);
assert.strictEqual(E.unlocks(0).pressure, false);
assert.strictEqual(E.unlocks(2).maxAggr, 15);

function avgPlace(s, n = 2000) {
  let sum = 0;
  for (let i = 1; i <= n; i++) {
    const t = E.standings('TY', E.runPlayer(i, s), E.runBots(i, 7), 6);
    sum += t.find((x) => x.me).place;
  }
  return (sum / n).toFixed(1);
}
console.log('debiut, nastawienie 5      ', avgPlace(base));
console.log('debiut, zimowe         ', avgPlace({ ...base, tyre: 'winter', tyreState: 90, pressure: 2.2 }));
console.log('debiut, nastawienie 10     ', avgPlace({ ...base, aggr: 10 }));
console.log('ciśnienie dobre        ', avgPlace({ ...base, pressure: 2.0 }));
console.log('kolega, nastawienie 5      ', avgPlace({ ...base, pressure: 2.0, pilot: 'friend' }));
console.log('pilot z opisem, nast. 5  ', avgPlace({ ...base, pressure: 2.0, pilot: 'notes' }));
console.log('pilot z opisem, nast. 7  ', avgPlace({ ...base, pressure: 2.0, pilot: 'notes', aggr: 7 }));
console.log('pilot z opisem, nast. 15 ', avgPlace({ ...base, pressure: 2.0, pilot: 'notes', aggr: 15 }));

// Zmiana nastawienia od próby 4 nie rusza czasów prób 1–3.
for (let i = 1; i <= 200; i++) {
  const a = E.runPlayer(i, base), b = E.runPlayer(i, { ...base, plan: [5, 5, 5, 12, 12, 12] });
  assert.deepStrictEqual(a.slice(0, 3), b.slice(0, 3));
  assert.strictEqual(b[3].aggr, 12);
}
console.log('OK');

// Stawka i komentarze.
const F = require('./field.js');
assert.deepStrictEqual(F.field('KJS', 5), F.field('KJS', 5));
const bots = E.runBots(3, 9);
assert.strictEqual(bots[0].errs.length, 6);
const rows = bots.map((b, idx) => ({ idx, err: b.errs[0], t: b.times[0] })).sort((a, b) => a.t - b.t);
const said = F.comments(3, 0, rows);
assert.strictEqual(said.length, 29);
assert(new Set(said).size >= 26, 'za dużo powtórek');
console.log('OK stawka');
assert.deepStrictEqual(F.field('KJS', 1).map((x) => x.car), F.field('KJS', 2).map((x) => x.car));
console.log('OK auta');

// Jazda na całość: najlepszy czysty czas, ale średnio przegrywa z rozsądnym atakiem.
function stats(aggr) {
  let sum = 0, clean = Infinity;
  for (let i = 1; i <= 20000; i++) {
    const p = E.runPlayer(i, { ...base, aggr, model: 2 }, [{ km: 1.7 }])[0];
    sum += p.time; if (!p.err) clean = Math.min(clean, p.time);
  }
  return { avg: sum / 20000, clean };
}
const table = [5, 7, 8, 9, 10, 12, 15].map((a) => [a, stats(a)]);
console.log(table.map(([a, s]) => `${a}: średnio ${s.avg.toFixed(1)} s, czysto ${s.clean.toFixed(1)} s`).join('\n'));
const at = Object.fromEntries(table);
assert(at[8].avg < at[5].avg && at[8].avg < at[12].avg && at[15].avg > at[5].avg && at[15].clean < at[8].clean - 8);
for (let i = 1; i < 200; i++) {
  const v = E.skills(i, 27);
  assert.strictEqual(v.reduce((a, b) => a + b, 0), 135);
  assert(Math.min(...v) >= 1 && Math.max(...v) <= 9);
}
console.log('OK ryzyko i umiejętności');
