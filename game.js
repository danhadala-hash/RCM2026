(function () {
  const E = window.Engine;
  const KEY = 'rmc-kjs-v1';
  const FIRST = 15 * 60e3, GAP = 30 * 60e3; // 1. próba 15 min po starcie, potem co 30 min
  const DAY = 24 * 3600e3;
  const LICENCE_KM = 60;
  const RALLY_KM = E.STAGES.reduce((a, s) => a + s.km, 0);
  const ITEMS = [['wpisowe', 300], ['wynajem auta', 400], ['paliwo', 100], ['opony', 100], ['dojazd', 100]];
  const TABS = ['PULPIT', 'RAJDY', 'ZAŁOGI', 'SERWIS', 'GIEŁDA', 'KASA', 'TABLICA WYNIKÓW', 'RYWALE'];
  const app = document.getElementById('app');

  let S = load();
  let tab = 'PULPIT', mine = true, view = '';

  function load() {
    try { return migrate(JSON.parse(localStorage.getItem(KEY))); } catch (e) { return null; }
  }
  // Starsze zapisy (sprzed bazy) dostają brakujące pola.
  function migrate(s) {
    if (!s) return null;
    s.team = s.team || 'Garaż nr 4';
    if (!s.ledger) {
      s.ledger = [{ what: 'oszczędności życia', sum: 10000 }];
      if (s.money !== 10000) s.ledger.push({ what: 'wcześniejsze starty', sum: s.money - 10000 });
    }
    return s;
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* zapis niedostępny */ }
  }

  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (sec) => {
    const t = Math.round(sec * 10);
    return Math.floor(t / 600) + ':' + ((t % 600) / 10).toFixed(1).padStart(4, '0').replace('.', ',');
  };
  const num = (v) => v.toFixed(1).replace('.', ',');
  const zl = (v) => v.toLocaleString('pl-PL') + ' zł';
  const hhmm = (ms) => new Date(ms).toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' });
  const dayName = (ms) => new Date(ms).toLocaleDateString('pl-PL', { weekday: 'short', day: 'numeric', month: 'numeric' });
  const when = (ms) => dayName(ms) + ' ' + hhmm(ms);
  const nextHour = () => { const d = new Date(); d.setHours(d.getHours() + 1, 0, 0, 0); return d.getTime(); };
  const left = (ms) => {
    const x = Math.max(0, Math.ceil((ms - Date.now()) / 1000)), p = (n) => String(n).padStart(2, '0');
    return p(Math.floor(x / 3600)) + ':' + p(Math.floor(x / 60) % 60) + ':' + p(x % 60);
  };
  const timer = (ms) => `<span data-until="${ms}">${left(ms)}</span>`;
  const clockNow = () => new Date().toLocaleTimeString('pl-PL');

  const stageAt = (i) => S.entry.start + FIRST + i * GAP;
  const planned = () => S.entry.at || S.entry.start;
  const revealed = () => S.entry ? E.STAGES.filter((_, i) => Date.now() >= stageAt(i)).length : 0;
  const started = () => !!S.entry && Date.now() >= S.entry.start;
  const cost = () => E.DEFAULTS.baseCost + S.damages * E.DEFAULTS.damageExtra;
  const licensed = () => S.km >= LICENCE_KM;
  const playerSeed = () => (S.seed + S.done * 7919 + 1) >>> 0;
  const results = () => ({ me: E.runPlayer(playerSeed(), S.entry.setup), bots: E.runBots(playerSeed(), S.seed) });
  const canEnter = () => !S.entry && !licensed() && S.money >= cost();

  const table = (head, rows) => `<table>${head ? '<tr>' + head.map((h) => `<th>${h}</th>`).join('') + '</tr>' : ''}${rows.map((r) => '<tr>' + r.map((c) => `<td>${c}</td>`).join('') + '</tr>').join('')}</table>`;
  const kv = (rows) => `<table>${rows.map(([a, b]) => `<tr><th>${a}</th><td>${b}</td></tr>`).join('')}</table>`;
  const panel = (title, inner, wide, more) => `<section class="${wide ? 'wide' : ''}"><h2>${title}${more ? `<button data-act="tab" data-val="${more}">więcej ›</button>` : ''}</h2><div class="body">${inner}</div></section>`;
  const row = (...p) => `<div class="row">${p.join('')}</div>`;
  const locked = (n = 1) => '<div class="locked">ZABLOKOWANE</div>'.repeat(n);
  const btn = (act, val, label, on, off) => `<button data-act="${act}" data-val="${val}" aria-pressed="${!!on}" ${off ? 'disabled' : ''}>${label}</button>`;
  const none = (text) => `<p>${text}</p>`;

  // ---- dane wyliczane z zapisu
  const best = () => S.log.length ? Math.min(...S.log.map((l) => l.place)) + '/30' : '—';
  const perKm = (l) => num(l.total / RALLY_KM) + ' s/km';
  const pilotName = () => E.unlocks(S.done).friend ? 'Kolega' : null;
  const comment = (p) => !p.err ? 'Czysto.' : p.err.type === 'pacholek' ? 'Pachołek. Mój.' : p.err.type === 'obrot' ? 'Obróciło mnie. Czekaj.' : 'Przywaliłem. Coś stuka.';

  // ---- przygotowanie i rajd na żywo
  function prep(title) {
    const u = E.unlocks(S.done);
    const frozen = started();
    const s = S.entry ? S.entry.setup : S.setup;
    const tyres = ['summer', 'winter'].map((t) => btn('tyre', t, `${t === 'summer' ? 'Letnie' : 'Zimowe'} ${num(S.tyres[t])}%`, s.tyre === t, frozen)).join('');
    const press = u.pressure ? `<div class="btns">${btn('press', -1, '−', false, frozen)}<span class="big" style="font-size:24px">${num(s.pressure)} bar</span>${btn('press', 1, '+', false, frozen)}</div>` : locked();
    let pilot = locked();
    if (u.friend) pilot = `<div class="btns">${btn('pilot', 'none', 'Sam', s.pilot === 'none', frozen)}${u.notes ? btn('pilot', 'notes', 'Kolega z opisem', s.pilot === 'notes', frozen) : btn('pilot', 'friend', 'Kolega', s.pilot === 'friend', frozen)}</div>`;
    const aggr = Array.from({ length: u.maxAggr }, (_, i) => btn('aggr', i + 1, i + 1, s.aggr === i + 1, frozen)).join('');
    const risk = s.aggr <= 3 ? 'niskie' : s.aggr <= 6 ? 'umiarkowane' : s.aggr <= 8 ? 'duże' : 'bardzo duże';
    return panel(title, `<strong>Opony drogowe</strong><div class="btns">${tyres}</div><strong>Ciśnienie</strong>${press}<strong>Pilot</strong>${pilot}
      <strong>Agresja</strong><div class="btns">${aggr}</div><p>Opony −${num(E.wearPer10(s.aggr))}% na 10 km. Ryzyko ${risk}.</p>${locked(2)}`, true);
  }

  function race() {
    if (!S.entry) return '';
    const n = revealed(), r = results(), finished = n === 6;
    const rows = E.STAGES.map((st, i) => i < n
      ? [i + 1, num(st.km), fmt(r.me[i].time), r.me[i].err ? '+' + r.me[i].err.sec + ' s' : '', `„${comment(r.me[i])}”`]
      : [i + 1, num(st.km), 'o ' + hhmm(stageAt(i)), '', '']);
    let head;
    if (finished) {
      const me = E.standings(S.name, r.me, r.bots, 6).find((x) => x.me);
      head = `<div class="big">Meta. Cały. ${me.place}/30</div><p>Czas ${fmt(me.total)}</p><button class="main" data-act="close">ZAMKNIJ MELDUNEK</button>`;
    } else {
      head = `<p><strong>${n ? 'Po próbie ' + n : 'Start ' + when(planned())}.</strong> Następny czas o ${hhmm(stageAt(n))}. Możesz zamknąć stronę.</p><button data-act="skip">PRZEWIŃ (test)</button>`;
    }
    let stand = '';
    if (n) {
      const all = E.standings(S.name, r.me, r.bots, n);
      stand = `<details><summary>Stawka po próbie ${n}: jesteś ${all.find((x) => x.me).place}/30</summary><table>${all.map((x) => `<tr class="${x.me ? 'me' : ''}"><td>${x.place}</td><td>${esc(x.name)}</td><td>${fmt(x.total)}</td></tr>`).join('')}</table></details>`;
    }
    return panel(`KJS #${S.done + 1} na żywo`, head + table(['PR', 'km', 'Czas', 'Kara', 'Stop'], rows) + stand, true);
  }

  // ---- strony
  const resultRows = (list) => list.map((l) => [`KJS #${S.log.indexOf(l) + 1}`, l.place + '/30', fmt(l.total)]);
  const lastResults = (n) => S.log.length ? table(['Rajd', 'M', 'Czas'], resultRows([...S.log].reverse().slice(0, n))) : none('Jeszcze nic nie przejechałeś.');
  // Lista KJS co godzinę. Sam zapis wystarcza: załoga jedzie z ustawieniami domyślnymi.
  const upcoming = (n, onlyMine) => {
    const rows = [];
    const entryRow = () => [revealed() === 6 ? 'META' : started() ? 'na trasie' : timer(S.entry.start), `KJS #${S.done + 1} · ${when(planned())}`, zl(cost()), '<strong>Ty</strong>'];
    if (S.entry) rows.push(entryRow());
    if (!onlyMine) {
      for (let t = nextHour(); rows.length < n; t += 3600e3) {
        if (S.entry && t === planned()) continue;
        rows.push([timer(t), `KJS · ${when(t)}`, zl(cost()), canEnter() ? btn('enter', t, 'Zapisz') : '—']);
      }
    }
    if (!rows.length) return none(licensed() ? 'Prototyp kończy się na licencji A.' : 'Nie jesteś zapisany. Wybierz „Wszystkie” i zapisz się.');
    return table(['Start za', 'Rajd', 'Koszt', 'Załoga'], rows);
  };
  const upcomingPanel = () => panel('Nadchodzące rajdy', `<div class="btns">${btn('mine', 1, 'Twoje', mine)}${btn('mine', 0, 'Wszystkie', !mine)}</div>` + upcoming(5, mine), true, 'RAJDY');

  const card = (who, big, lines, buttons) => `<div class="drv"><strong>${who}</strong><div class="clk">${big}</div>${lines.map((l) => `<small>${l}</small>`).join('')}<div class="btns">${buttons}</div></div>`;
  function drivers() {
    const defaults = btn('tab', 'ZAŁOGI', 'Ustawienia domyślne');
    let big = '--:--:--', info = licensed() ? 'Licencja A zdobyta' : 'Brak zapisu', act = licensed() ? '' : btn('tab', 'RAJDY', 'Wybierz rajd');
    if (S.entry) {
      const n = revealed();
      big = n === 6 ? 'META' : timer(started() ? stageAt(n) : S.entry.start);
      info = n === 6 ? 'Zamknij meldunek' : started() ? `Do czasu z próby ${n + 1}` : `Do startu KJS #${S.done + 1}`;
      act = n === 6 ? '' : btn('skip', 1, 'Przewiń (test)');
    }
    return `<div class="drivers">${card('TY', big, [info, `Auto od kolegi · ${pilotName() ? 'pilot: ' + (S.setup.pilot === 'none' ? 'brak' : 'kolega') : 'sam'}`], act + defaults)}<div class="drv off">ZABLOKOWANE</div><div class="drv off">ZABLOKOWANE</div></div>`;
  }

  function todo() {
    const t = [];
    if (S.entry && revealed() === 6) t.push(['PULPIT', 'Meldunek z mety czeka']);
    if (!S.entry && canEnter()) t.push(['RAJDY', 'Nie jesteś zapisany na żaden rajd']);
    if (!licensed() && !S.entry && S.money < cost()) t.push(['KASA', 'Za mało w kasie na start']);
    if (S.done && !licensed()) t.push(['ZAŁOGI', 'Sprawdź ustawienia domyślne']);
    return t.length ? t.map(([k, v]) => `<button class="line" data-act="tab" data-val="${k}">${v} ›</button>`).join('') : none(S.entry ? 'Zapisany. Sam zapis wystarczy.' : 'Nic pilnego.');
  }
  const lastResult = () => {
    const l = S.log[S.log.length - 1];
    if (!l) return none('Jeszcze nic nie przejechałeś.');
    const end = l.stages && l.stages[l.stages.length - 1];
    return `<div class="big">${l.place}/30</div><p>KJS #${S.log.length} · ${fmt(l.total)}</p>${end ? `<p><em>„${comment(end)}”</em></p>` : ''}`;
  };
  const stateInfo = () => kv([['Zespół', esc(S.team)], ['Kierowca', esc(S.name)], ['Letnie', num(S.tyres.summer) + '%'], ['Zimowe', num(S.tyres.winter) + '%'], ['Najlepsze miejsce', best()]]);

  // Rywale: te same boty, które jechały w Twoim ostatnim KJS.
  function rivals() {
    if (!S.done) {
      const names = E.runBots(playerSeed(), S.seed).map((b) => [esc(b.name)]);
      return panel('Rywale', table(['Kierowca'], names), true);
    }
    const bots = E.runBots((S.seed + (S.done - 1) * 7919 + 1) >>> 0, S.seed)
      .map((b) => ({ name: b.name, total: b.times.reduce((a, t) => a + t, 0) })).sort((a, b) => a.total - b.total);
    return panel(`Rywale: czasy z KJS #${S.done}`, table(['Kierowca', 'Czas'], bots.map((b) => [esc(b.name), fmt(b.total)])), true);
  }

  const teamInfo = () => kv([['Nazwa', esc(S.team)], ['Baza', esc(S.city)], ['Ludzie', pilotName() ? 'Ty i kolega' : 'Ty'], ['Kilometry', num(S.km)], ['Licencja', licensed() ? 'A' : `${num(S.km)}/${LICENCE_KM} km`]]);
  const driverInfo = () => kv([['Kto', esc(S.name)], ['Wiek', esc(S.age)], ['Starty / mety', `${S.done} / ${S.done}`], ['Najlepsze miejsce', best()], ['Tempo', S.log.length ? perKm(S.log[S.log.length - 1]) : '—']]);
  const pilotInfo = () => pilotName() ? kv([['Kto', 'Kolega'], ['Opis trasy', E.unlocks(S.done).notes ? 'podstawowy' : 'brak'], ['W aucie', S.setup.pilot === 'none' ? 'nie' : 'tak']]) : locked(2);
  const carInfo = () => kv([['Auto', 'od kolegi'], ['Przebieg', Math.round(182430 + S.km).toLocaleString('pl-PL') + ' km'], ['Letnie', num(S.tyres.summer) + '%'], ['Zimowe', num(S.tyres.winter) + '%'], ['Koszt startu', zl(cost())]]);
  const moneyInfo = () => kv([['Kasa', `<strong>${zl(S.money)}</strong>`], ['Koszt startu', zl(cost())], ['Starty w kasie', Math.floor(S.money / cost())], ['Starty do licencji', licensed() ? 0 : Math.ceil((LICENCE_KM - S.km) / RALLY_KM)]]);

  const PAGES = {
    PULPIT: () => drivers() + race() + (S.entry && !started() ? prep('Przed startem (możesz nic nie zmieniać)') : '') + upcomingPanel() + `<div class="grid">${
      panel('Do zrobienia', todo())}${panel('Stan zespołu', stateInfo(), false, 'ZAŁOGI')}${panel('Ostatni wynik', lastResult(), false, 'TABLICA WYNIKÓW')}</div>`,
    RAJDY: () => race() + row(panel('Wszystkie rajdy', upcoming(24, false)), panel('Itinerer KJS', table(['PR', 'km', 'Typ'], E.STAGES.map((s, i) => [i + 1, num(s.km), s.typ])))),
    'ZAŁOGI': () => row(panel('Kierowca', driverInfo()), panel('Pilot', pilotInfo()), panel('Cechy, SKILL, energia', locked(3))) + (licensed() ? '' : prep('Ustawienia domyślne')),
    SERWIS: () => row(panel('Auto', carInfo()), panel('Opony drogowe', table(['Komplet', 'Stan'], [['Letnie', num(S.tyres.summer) + '%'], ['Zimowe', num(S.tyres.winter) + '%']])), panel('Naprawy i podzespoły', locked(3))),
    'GIEŁDA': () => row(panel('Auta', locked(3)), panel('Piloci i mechanicy', locked(3))),
    KASA: () => row(panel('Finanse', moneyInfo()), panel('Księga', table(['Za co', 'Kwota', 'Saldo'], S.ledger.reduce((a, l) => { const saldo = (a.length ? a[a.length - 1].saldo : 0) + l.sum; a.push({ saldo, r: [esc(l.what), zl(l.sum), zl(saldo)] }); return a; }, []).map((x) => x.r))), panel('Koszt startu', table(['Pozycja', 'Kwota'], ITEMS.map(([a, b]) => [a, zl(b)]).concat(S.damages ? [['po uszkodzeniach', zl(S.damages * E.DEFAULTS.damageExtra)]] : [], [['razem', zl(cost())]]))), panel('Kredyt i sponsorzy', locked(3))),
    'TABLICA WYNIKÓW': () => panel('Twoje starty', S.log.length ? table(['Rajd', 'Miejsce', 'Czas', 'Kary', 'Agresja', 'Bar'], [...S.log].reverse().map((l) => [`KJS #${S.log.indexOf(l) + 1}`, l.place + '/30', fmt(l.total), l.stages ? l.stages.reduce((a, p) => a + (p.err ? p.err.sec : 0), 0) + ' s' : '—', l.aggr, num(l.pressure)])) : none('Jeszcze nic nie przejechałeś.'), true) + panel('Inne ligi', locked(2), true),
    RYWALE: () => rivals()
  };

  function creation() {
    return `<main style="max-width:480px;margin:0 auto">${panel('Karta kierowcy', `<form id="create">
      <label>Imię<input name="first" required maxlength="20"></label>
      <label>Nazwisko<input name="last" required maxlength="30"></label>
      <label>Baza<select name="city"><option>Kraków</option><option>Warszawa</option><option>Wrocław</option></select></label>
      <label>Wiek<input name="age" type="number" min="18" max="70" value="26" required></label>
      <label>Nazwa zespołu<input name="team" maxlength="24" placeholder="Garaż nr 4"></label>
      <button class="main">PODPISUJĘ</button></form>`, true)}</main>`;
  }
  function newGame(form) {
    const d = new FormData(form);
    S = migrate({
      name: (d.get('first') + ' ' + d.get('last')).trim(), city: d.get('city'), age: d.get('age'), team: d.get('team').trim(),
      seed: Math.floor(Math.random() * 1e9), money: 10000, km: 0, done: 0, damages: 0,
      tyres: { summer: 50, winter: 90 },
      setup: { tyre: 'summer', pressure: 2.2, aggr: 5, pilot: 'none' },
      entry: null, log: [], ledger: [{ what: 'oszczędności życia', sum: 10000 }]
    });
    tab = 'PULPIT';
    save();
  }

  function render() {
    if (!S) { app.innerHTML = creation(); view = 'new'; return; }
    view = `${started()}${revealed()}|${nextHour()}`;
    const stat = (label, val, extra = '') => `<div class="stat"><small>${label}</small><strong>${val}</strong>${extra}</div>`;
    const pct = Math.min(100, S.km / LICENCE_KM * 100);
    app.innerHTML = `<div class="layout"><nav aria-label="Zakładki"><div class="brand">RMC<small>${esc(S.team)}</small></div>
      ${TABS.map((t) => `<button data-act="tab" data-val="${t}" aria-pressed="${t === tab}">${t}</button>`).join('')}
      <button data-act="reset">Od nowa</button></nav>
      <div class="page"><header>${stat('KASA', zl(S.money))}${stat('REPUTACJA', licensed() ? '0' : 'ZABLOKOWANE')}${stat('KM OGÓŁEM', num(S.km))}
      ${stat(licensed() ? 'LICENCJA A' : 'DO LICENCJI', `${num(S.km)} / ${LICENCE_KM} km`, `<span class="bar"><span style="width:${pct}%"></span></span>`)}
      <div class="watch"><div class="clk" id="clock">${clockNow()}</div><small>${dayName(Date.now())}</small></div></header>
      <main>${PAGES[tab]()}</main></div></div>`;
  }

  function enter(start) {
    if (!canEnter() || !(start >= Date.now())) return;
    const setup = Object.assign({}, S.setup, { tyreState: S.tyres[S.setup.tyre] });
    if (setup.pilot === 'friend' && E.unlocks(S.done).notes) setup.pilot = 'notes';
    S.money -= cost();
    S.ledger.push({ what: `KJS #${S.done + 1}: start`, sum: -cost() });
    S.entry = { start, at: start, setup };
    mine = true;
  }

  function finishRally() {
    const r = results(), set = S.entry.setup;
    const me = E.standings(S.name, r.me, r.bots, 6).find((x) => x.me);
    S.log.push({ at: S.entry.at || S.entry.start, place: me.place, total: me.total, aggr: set.aggr, pressure: set.pressure, stages: r.me.map((p) => ({ time: p.time, err: p.err })) });
    S.tyres[set.tyre] = r.me[5].tyreState;
    S.damages += r.me.filter((p) => p.err && p.err.type === 'uszkodzenie').length;
    S.km += RALLY_KM;
    S.done += 1;
    S.entry = null;
  }

  app.addEventListener('submit', (e) => { e.preventDefault(); newGame(e.target); render(); });
  app.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b || !S) return;
    const { act, val } = b.dataset;
    if (act === 'tab') { tab = val; window.scrollTo(0, 0); }
    if (act === 'mine') mine = val === '1';
    if (['tyre', 'aggr', 'press', 'pilot'].includes(act) && !started()) {
      const set = S.entry ? S.entry.setup : S.setup;
      if (act === 'tyre') set.tyre = val;
      if (act === 'aggr') set.aggr = Number(val);
      if (act === 'pilot') set.pilot = val;
      if (act === 'press') set.pressure = Math.min(2.8, Math.max(1.6, Math.round(set.pressure * 10 + Number(val)) / 10));
      set.tyreState = S.tyres[set.tyre];
      if (S.entry) S.setup = Object.assign({}, set);
    }
    if (act === 'enter') enter(Number(val));
    if (act === 'skip' && S.entry) {
      const n = revealed();
      if (n < 6) S.entry.start -= stageAt(n) - Date.now();
    }
    if (act === 'close' && S.entry && revealed() === 6) finishRally();
    if (act === 'reset') {
      if (!confirm('Skasować grę i zacząć od nowa?')) return;
      try { localStorage.removeItem(KEY); } catch (err) { /* brak zapisu */ }
      S = null;
    }
    if (S) save();
    render();
  });

  setInterval(() => {
    if (!S) return;
    if (`${started()}${revealed()}|${nextHour()}` !== view) return render();
    // Sekundy zmieniamy w miejscu, bez przerysowania całej strony.
    app.querySelectorAll('[data-until]').forEach((el) => { el.textContent = left(Number(el.dataset.until)); });
    const c = document.getElementById('clock');
    if (c) c.textContent = clockNow();
  }, 1000);
  render();
})();
