// Silnik KJS wg dokumentu „10. Serce gry”. Bez DOM, deterministyczny: seed + ustawienia = wynik.
(function (root) {
  // W KJS wszystkie próby jadą po tej samej trasie.
  const STAGES = Array.from({ length: 6 }, () => ({ km: 1.7, typ: 'plac' }));
  const DEFAULTS = { pace: 60, baseCost: 1000, damageExtra: 100 };
  const IDEAL = { summer: 2.0, winter: 2.3 };
  const ERR = [2, 3, 4, 6, 8, 12, 16, 22, 32, 45, 55, 65, 74, 82, 90]; // %, nastawienie 1..15
  const NAMES = ['Marcin Baran','Piotr Zięba','Karolina Wrona','Tomasz Gajda','Rafał Sowa','Adam Kulesza','Jakub Mazur','Dawid Lis','Wojciech Ptak','Grzegorz Kurek','Szymon Bielak','Łukasz Dudek','Hubert Sroka','Bartosz Kania','Natalia Wilk','Cezary Ryba','Ewa Jastrząb','Filip Borsuk','Igor Kos','Lena Czapla','Oskar Kruk','Urszula Szpak','Zbigniew Gil','Mateusz Sikora','Paweł Żuk','Kamil Bąk','Tymon Łoś','Robert Wróbel','Anna Cietrzew'];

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

  // Model 2: atak daje więcej, ale błąd kosztuje tym więcej, im wyższe nastawienie.
  // Błąd: pachołek zawsze 5 s; reszta rośnie o 20% za każdy punkt powyżej 8.
  const gainPerPoint = (aggr) => aggr > 5 ? 0.015 : 0.01;
  const severity = (aggr) => 1 + Math.max(0, aggr - 8) * 0.2;
  function attackError(r, aggr) {
    if (r() * 100 >= ERR[aggr - 1]) return null;
    const k = r(), m = severity(aggr);
    if (k < 0.45) return { type: 'pacholek', sec: 5 };
    if (k < 0.75) return { type: 'przestrzelenie', sec: Math.round(12 * m) };
    if (k < 0.93) return { type: 'obrot', sec: Math.round(18 * m) };
    return { type: 'uszkodzenie', sec: Math.round(45 * m) };
  }

  // Umiejętności na start: losowe od 1 do 9, średnio dokładnie 5.
  function skills(seed, count) {
    const r = rng(seed), v = Array(count).fill(5);
    for (let k = 0; k < count * 12; k++) {
      const a = Math.floor(r() * count), b = Math.floor(r() * count);
      if (a !== b && v[a] < 9 && v[b] > 1) { v[a]++; v[b]--; }
    }
    return v;
  }

  // settings: { tyre: 'summer'|'winter', tyreState, pressure, aggr, plan, pilot: 'none'|'friend'|'notes' }
  // aggr to nastawienie; plan (opcjonalny) to nastawienie osobno na każdą próbę.
  function runPlayer(seed, s, stages = STAGES, factor = 0) {
    const r = rng(seed);
    let state = s.tyreState;
    return stages.map((st, i) => {
      const aggr = (s.plan && s.plan[i]) || s.aggr;
      let mod = factor + (s.tyre === 'winter' ? 0.08 : 0) + (100 - state) * 0.0003;
      mod += (5 - aggr) * (s.model === 2 ? gainPerPoint(aggr) : 0.01);
      mod += Math.round(Math.abs(s.pressure - IDEAL[s.tyre]) * 10) * 0.002;
      mod += s.pilot === 'friend' ? 0.01 : s.pilot === 'notes' ? -0.03 : 0;
      const luck = r() * 2 - 1;
      // Zgłoszenia sprzed zmiany dojeżdżają według starych zasad.
      const err = s.model === 2 ? attackError(r, aggr) : error(r, ERR[aggr - 1]);
      const time = st.km * DEFAULTS.pace * (1 + mod) + luck + (err ? err.sec : 0);
      state = Math.max(0, state - wearPer10(aggr) * st.km / 10);
      return { time, err, tyreState: state, aggr };
    });
  }

  function runBots(seed, fieldSeed, stages = STAGES, mult = 1) {
    const f = rng(fieldSeed);
    const bots = NAMES.map((name) => ({ name, pace: 56.2 + f() * 4.4 + f() * 1.0, chance: 4 + f() * 10 }));
    const r = rng(seed ^ 0x5f3759df);
    return bots.map((b) => {
      const errs = [];
      const times = stages.map((st) => {
        const luck = r() * 2 - 1;
        const err = error(r, b.chance);
        errs.push(err);
        return st.km * b.pace * mult + luck + (err ? err.sec : 0);
      });
      return { name: b.name, times, errs };
    });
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

  const api = { NAMES, STAGES, DEFAULTS, ERR, rng, wearPer10, runPlayer, runBots, standings, unlocks, gainPerPoint, skills };
  if (typeof module !== 'undefined') module.exports = api; else root.Engine = api;
})(this);
