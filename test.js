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
