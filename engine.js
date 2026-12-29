// Silnik KJS wg dokumentu „10. Serce gry”. Bez DOM, deterministyczny: seed + ustawienia = wynik.
(function (root) {
  const STAGES = [
    { km: 1.6, typ: 'ciasna, plac' }, { km: 1.9, typ: 'mieszana, łaty' }, { km: 1.5, typ: 'ciasna, kostka' },
    { km: 2.0, typ: 'nawroty' }, { km: 1.4, typ: 'szybka' }, { km: 1.8, typ: 'mieszana, piach' }
  ];
  const DEFAULTS = { pace: 60, baseCost: 1000, damageExtra: 100 };
  const IDEAL = { summer: 2.0, winter: 2.3 };
  const ERR = [2, 3, 4, 6, 8, 12, 16, 22, 32, 45, 55, 65, 74, 82, 90]; // %, agresja 1..15
  const NAMES = ['M. Baran','P. Zięba','K. Wrona','T. Gajda','R. Sowa','A. Kulesza','J. Mazur','D. Lis','W. Ptak','G. Kurek','S. Bielak','Ł. Dudek','H. Sroka','B. Kania','N. Wilk','C. Ryba','E. Jastrząb','F. Borsuk','I. Kos','L. Czapla','O. Kruk','U. Szpak','Z. Gil','M. Sikora','P. Żuk','K. Bąk','T. Łoś','R. Wróbel','A. Cietrzew'];

  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const wearPer10 = (aggr) => 0.2 * aggr;

  function error(r, chance) {
    if (r() * 100 >= chance) return null;
    const k = r();
    if (k < 0.70) return { type: 'pacholek', sec: 5 };
    if (k < 0.95) return { type: 'obrot', sec: 15 };
    return { type: 'uszkodzenie', sec: 40 };
  }

  // settings: { tyre: 'summer'|'winter', tyreState, pressure, aggr, pilot: 'none'|'friend'|'notes' }
  function runPlayer(seed, s) {
    const r = rng(seed);
    let state = s.tyreState;
    return STAGES.map((st) => {
      let mod = (s.tyre === 'winter' ? 0.08 : 0) + (100 - state) * 0.0003;
      mod += (5 - s.aggr) * 0.01;
      mod += Math.round(Math.abs(s.pressure - IDEAL[s.tyre]) * 10) * 0.002;
      mod += s.pilot === 'friend' ? 0.01 : s.pilot === 'notes' ? -0.03 : 0;
      const luck = r() * 2 - 1;
      const err = error(r, ERR[s.aggr - 1]);
      const time = st.km * DEFAULTS.pace * (1 + mod) + luck + (err ? err.sec : 0);
      state = Math.max(0, state - wearPer10(s.aggr) * st.km / 10);
      return { time, err, tyreState: state };
    });
  }

  function runBots(seed, fieldSeed) {
    const f = rng(fieldSeed);
    const bots = NAMES.map((name) => ({ name, pace: 56.2 + f() * 4.4 + f() * 1.0, chance: 4 + f() * 10 }));
    const r = rng(seed ^ 0x5f3759df);
    return bots.map((b) => ({
      name: b.name,
      times: STAGES.map((st) => {
        const luck = r() * 2 - 1;
        const err = error(r, b.chance);
        return st.km * b.pace + luck + (err ? err.sec : 0);
      })
    }));
  }

  function standings(playerName, player, bots, upTo) {
    const sum = (a) => a.slice(0, upTo).reduce((x, y) => x + y, 0);
    return bots.map((b) => ({ name: b.name, total: sum(b.times), me: false }))
      .concat({ name: playerName, total: sum(player.map((p) => p.time)), me: true })
      .sort((a, b) => a.total - b.total)
      .map((row, i) => Object.assign(row, { place: i + 1 }));
  }

  // Co widać po którym KJS (dokument 9). done = liczba ukończonych KJS.
  function unlocks(done) {
    return { pressure: done >= 1, friend: done >= 2, maxAggr: done >= 2 ? 15 : 10, notes: done >= 3 };
  }

  const api = { STAGES, DEFAULTS, ERR, rng, wearPer10, runPlayer, runBots, standings, unlocks };
  if (typeof module !== 'undefined') module.exports = api; else root.Engine = api;
})(this);
