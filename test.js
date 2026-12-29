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
console.log('debiut, agresja 5      ', avgPlace(base));
console.log('debiut, zimowe         ', avgPlace({ ...base, tyre: 'winter', tyreState: 90, pressure: 2.2 }));
console.log('debiut, agresja 10     ', avgPlace({ ...base, aggr: 10 }));
console.log('ciśnienie dobre        ', avgPlace({ ...base, pressure: 2.0 }));
console.log('kolega, agresja 5      ', avgPlace({ ...base, pressure: 2.0, pilot: 'friend' }));
console.log('pilot z opisem, agr 5  ', avgPlace({ ...base, pressure: 2.0, pilot: 'notes' }));
console.log('pilot z opisem, agr 7  ', avgPlace({ ...base, pressure: 2.0, pilot: 'notes', aggr: 7 }));
console.log('pilot z opisem, agr 15 ', avgPlace({ ...base, pressure: 2.0, pilot: 'notes', aggr: 15 }));
