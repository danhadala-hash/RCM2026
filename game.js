(function () {
  const E = window.Engine;
  const KEY = 'rmc-kjs-v1';
  const FIRST = 15 * 60e3, GAP = 30 * 60e3; // 1. próba 15 min po starcie, potem co 30 min
  const DAY = 24 * 3600e3;
  const LICENCE_KM = 60;
  const RALLY_KM = E.STAGES.reduce((a, s) => a + s.km, 0);
  const ITEMS = [['wpisowe', 300], ['wynajem auta', 400], ['paliwo', 100], ['opony', 100], ['dojazd', 100]];
  const TABS = ['BAZA', 'SKRZYNKA', 'KALENDARZ', 'ZESPÓŁ', 'KIEROWCA', 'PILOT', 'AUTO', 'FINANSE', 'RAJDY', 'WYNIKI', 'REPUTACJA'];
  const app = document.getElementById('app');

  let S = load();
  let tab = 'BAZA', day = 0, hour = null, view = '';

  function load() {
    try { return migrate(JSON.parse(localStorage.getItem(KEY))); } catch (e) { return null; }
  }
  // Starsze zapisy (sprzed bazy) dostają brakujące pola.
  function migrate(s) {
    if (!s) return null;
    s.team = s.team || 'Garaż nr 4';
    s.plan = s.plan || {};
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
  const dayStart = (i) => { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + i); return d.getTime(); };
  const dayKey = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; };
  const nextHour = () => { const d = new Date(); d.setHours(d.getHours() + 1, 0, 0, 0); return d.getTime(); };
  const hoursOf = (i) => Array.from({ length: 24 }, (_, h) => { const d = new Date(dayStart(i)); d.setHours(h); return d.getTime(); }).filter((t) => t >= nextHour());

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

  function mails() {
    const m = [];
    if (licensed()) m.push(['Baza', 'Licencja A.', `${num(S.km)} km w papierach. Tu kończy się prototyp.`]);
    else if (!S.entry) m.push(['Baza', `KJS #${S.done + 1} czeka.`, S.done ? 'Slow is smooth. Smooth is fast.' : 'Meta najpierw. Czas później. Zgłoś załogę.']);
    else m.push(['Baza', `Start ${when(planned())}.`, 'Zgłoszeni. Kasa poszła.']);
    const fresh = [null, 'Ciśnienie w oponach.', 'Kolega na prawym fotelu. Agresja do 15.', 'Kolega nauczył się opisu.'];
    for (let i = Math.min(S.done, 3); i > 0; i--) m.push(['Warsztat', 'Nowe w skrzynce', fresh[i]]);
    [...S.log].reverse().forEach((l, i) => m.push(['Sędziowie', `KJS #${S.log.length - i}: ${l.place}/30`, `Czas ${fmt(l.total)}. Agresja ${l.aggr}, ciśnienie ${num(l.pressure)} bar.`]));
    return m;
  }
  let mail = 0;
  function mailbox() {
    const m = mails();
    const sel = m[mail] || m[0];
    return row(`<div style="flex:1 1 200px;display:flex;flex-direction:column;gap:4px">${m.map((x, i) => `<button data-act="mail" data-val="${i}" aria-pressed="${sel === x}" style="text-align:left;padding:6px 8px">${x[0]}: ${esc(x[1])}</button>`).join('')}</div>`,
      `<div style="flex:2 1 240px"><strong>${esc(sel[1])}</strong><br><small>od: ${sel[0]}</small><p>${esc(sel[2])}</p></div>`);
  }

  // ---- kalendarz tygodnia
  function week() {
    const cells = Array.from({ length: 7 }, (_, i) => {
      const key = dayKey(dayStart(i));
      const lines = [];
      const past = S.log.filter((l) => l.at && dayKey(l.at) === key);
      if (past.length > 2) lines.push(`starty: ${past.length}`); else past.forEach((l) => lines.push(`${l.place}/30`));
      const entry = S.entry && dayKey(planned()) === key;
      if (entry) lines.push('KJS ' + hhmm(planned()));
      if (S.plan[key] === 'rest' && !entry) lines.push('ODPOCZYNEK');
      return `<button data-act="day" data-val="${i}" aria-pressed="${day === i}" class="${lines.length ? 'busy' : ''}">${dayName(dayStart(i))}<br>${lines.join('<br>') || 'wolne'}</button>`;
    }).join('');
    const key = dayKey(dayStart(day));
    const hours = hoursOf(day);
    const chosen = hours.includes(hour) ? hour : hours[0];
    let action;
    if (S.entry && dayKey(planned()) === key) action = `<p>Załoga zgłoszona na ${hhmm(planned())}.</p>`;
    else if (!canEnter()) action = `<p>${licensed() ? 'Prototyp ukończony.' : S.entry ? 'Jeden start naraz. Najpierw dojedź.' : 'Kasa pusta.'}</p>`;
    else if (!hours.length) action = '<p>Dziś już nie ma startów.</p>';
    else action = `<div class="btns"><select id="hour" aria-label="Godzina startu" style="width:auto">${hours.map((t) => `<option value="${t}" ${t === chosen ? 'selected' : ''}>${hhmm(t)}</option>`).join('')}</select>
      <button class="main" data-act="enter">ZGŁOŚ NA KJS (${zl(cost())})</button></div>`;
    const plan = btn('plan', 'free', 'Wolne', S.plan[key] !== 'rest') + btn('plan', 'rest', 'Odpoczynek', S.plan[key] === 'rest');
    return panel('Plan tygodnia', `<div class="week">${cells}</div><p><strong>${dayName(dayStart(day))}</strong></p>${action}<div class="btns">${plan}</div>
      <div class="btns"><span class="locked">TESTY: ZABLOKOWANE</span><span class="locked">SERWIS: ZABLOKOWANE</span></div>`, true);
  }

  // ---- przygotowanie i rajd na żywo
  function prep() {
    const u = E.unlocks(S.done);
    const frozen = started();
    const s = S.entry ? S.entry.setup : S.setup;
    const tyres = ['summer', 'winter'].map((t) => btn('tyre', t, `${t === 'summer' ? 'Letnie' : 'Zimowe'} ${num(S.tyres[t])}%`, s.tyre === t, frozen)).join('');
    const press = u.pressure ? `<div class="btns">${btn('press', -1, '−', false, frozen)}<span class="big" style="font-size:24px">${num(s.pressure)} bar</span>${btn('press', 1, '+', false, frozen)}</div>` : locked();
    let pilot = locked();
    if (u.friend) pilot = `<div class="btns">${btn('pilot', 'none', 'Sam', s.pilot === 'none', frozen)}${u.notes ? btn('pilot', 'notes', 'Kolega z opisem', s.pilot === 'notes', frozen) : btn('pilot', 'friend', 'Kolega', s.pilot === 'friend', frozen)}</div>`;
    const aggr = Array.from({ length: u.maxAggr }, (_, i) => btn('aggr', i + 1, i + 1, s.aggr === i + 1, frozen)).join('');
    const risk = s.aggr <= 3 ? 'niskie' : s.aggr <= 6 ? 'umiarkowane' : s.aggr <= 8 ? 'duże' : 'bardzo duże';
    return panel('Przygotowanie do startu', `<strong>Opony drogowe</strong><div class="btns">${tyres}</div><strong>Ciśnienie</strong>${press}<strong>Pilot</strong>${pilot}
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
      head = `<div class="big">Meta. Cały. ${me.place}/30</div><p>Czas ${fmt(me.total)}</p><button class="main" data-act="close">DO BAZY</button>`;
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
  const upcoming = (n) => {
    const list = [];
    if (S.entry) list.push([when(planned()), 'KJS', 'zgłoszony']);
    for (let t = nextHour(); list.length < n; t += 3600e3) if (!S.entry || t !== planned()) list.push([when(t), 'KJS', 'wolny']);
    return table(['Termin', 'Rajd', 'Status'], list);
  };
  const teamInfo = () => kv([['Nazwa', esc(S.team)], ['Baza', esc(S.city)], ['Ludzie', pilotName() ? 'Ty i kolega' : 'Ty'], ['Kilometry', num(S.km)], ['Licencja', licensed() ? 'A' : `${num(S.km)}/${LICENCE_KM} km`]]);
  const driverInfo = () => kv([['Kto', esc(S.name)], ['Wiek', esc(S.age)], ['Starty / mety', `${S.done} / ${S.done}`], ['Najlepsze miejsce', best()], ['Tempo', S.log.length ? perKm(S.log[S.log.length - 1]) : '—']]);
  const pilotInfo = () => pilotName() ? kv([['Kto', 'Kolega'], ['Opis trasy', E.unlocks(S.done).notes ? 'podstawowy' : 'brak'], ['W aucie', S.setup.pilot === 'none' ? 'nie' : 'tak']]) : locked(2);
  const carInfo = () => kv([['Auto', 'od kolegi'], ['Przebieg', Math.round(182430 + S.km).toLocaleString('pl-PL') + ' km'], ['Letnie', num(S.tyres.summer) + '%'], ['Zimowe', num(S.tyres.winter) + '%'], ['Koszt startu', zl(cost())]]);
  const moneyInfo = () => kv([['Kasa', `<strong>${zl(S.money)}</strong>`], ['Koszt startu', zl(cost())], ['Starty w kasie', Math.floor(S.money / cost())], ['Starty do licencji', licensed() ? 0 : Math.ceil((LICENCE_KM - S.km) / RALLY_KM)]]);

  const PAGES = {
    BAZA: () => race() + week() + `<div class="grid">${[
      panel('Zespół', teamInfo(), false, 'ZESPÓŁ'), panel('Kierowca', driverInfo(), false, 'KIEROWCA'),
      panel('Pilot', pilotInfo(), false, 'PILOT'), panel('Auto', carInfo(), false, 'AUTO'),
      panel('Finanse', moneyInfo(), false, 'FINANSE'), panel('Reputacja', locked(2), false, 'REPUTACJA'),
      panel('Poprzednie wyniki', lastResults(5), false, 'WYNIKI'), panel('Nadchodzące starty', upcoming(4), false, 'RAJDY')
    ].join('')}</div>` + row(panel('Skrzynka', mailbox()), licensed() ? '' : prep()),
    SKRZYNKA: () => panel('Skrzynka', mailbox(), true),
    KALENDARZ: () => week() + panel('Starty co godzinę', upcoming(12), true),
    'ZESPÓŁ': () => row(panel('Zespół', teamInfo()), panel('Ludzie', table(['Kto', 'Rola'], [['Ty', 'kierowca, szef']].concat(pilotName() ? [['Kolega', 'pilot']] : []))), panel('Garaż i rozwój', locked(4))),
    KIEROWCA: () => row(panel('Kierowca', driverInfo()), panel('Ostatnie przejazdy', S.log.length ? table(['Rajd', 'Tempo', 'Błędy'], [...S.log].reverse().map((l) => [`KJS #${S.log.indexOf(l) + 1}`, perKm(l), l.stages ? l.stages.filter((p) => p.err).length : '—'])) : none('Brak danych.')), panel('Cechy, SKILL, energia', locked(5))),
    PILOT: () => row(panel('Pilot', pilotInfo()), panel('Umiejętności i rynek pilotów', locked(4))),
    AUTO: () => row(panel('Auto', carInfo()), panel('Opony drogowe', table(['Komplet', 'Stan'], [['Letnie', num(S.tyres.summer) + '%'], ['Zimowe', num(S.tyres.winter) + '%']])), panel('Podzespoły i giełda', locked(5))) + (licensed() ? '' : prep()),
    FINANSE: () => row(panel('Finanse', moneyInfo()), panel('Księga', table(['Za co', 'Kwota', 'Saldo'], S.ledger.reduce((a, l) => { const saldo = (a.length ? a[a.length - 1].saldo : 0) + l.sum; a.push({ saldo, r: [esc(l.what), zl(l.sum), zl(saldo)] }); return a; }, []).map((x) => x.r))), panel('Koszt startu', table(['Pozycja', 'Kwota'], ITEMS.map(([a, b]) => [a, zl(b)]).concat(S.damages ? [['po uszkodzeniach', zl(S.damages * E.DEFAULTS.damageExtra)]] : [], [['razem', zl(cost())]]))), panel('Kredyt i sponsorzy', locked(3))),
    RAJDY: () => race() + week() + row(panel('Nadchodzące starty', upcoming(12)), panel('Itinerer KJS', table(['PR', 'km', 'Typ'], E.STAGES.map((s, i) => [i + 1, num(s.km), s.typ])))) + (licensed() ? '' : prep()),
    WYNIKI: () => panel('Wszystkie starty', S.log.length ? table(['Rajd', 'Miejsce', 'Czas', 'Kary', 'Agresja', 'Bar'], [...S.log].reverse().map((l) => [`KJS #${S.log.indexOf(l) + 1}`, l.place + '/30', fmt(l.total), l.stages ? l.stages.reduce((a, p) => a + (p.err ? p.err.sec : 0), 0) + ' s' : '—', l.aggr, num(l.pressure)])) : none('Jeszcze nic nie przejechałeś.'), true),
    REPUTACJA: () => row(panel('Reputacja i sponsorzy', locked(4)))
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
    tab = 'BAZA';
    save();
  }

  function render() {
    if (!S) { app.innerHTML = creation(); view = 'new'; return; }
    view = `${started()}${revealed()}|${nextHour()}`;
    const next = S.entry ? `Twój start: ${when(planned())}` : licensed() ? 'Licencja A' : 'Brak zgłoszenia';
    app.innerHTML = `<div class="layout"><nav aria-label="Zakładki"><div class="brand">RMC<small>${esc(S.team)}</small></div>
      ${TABS.map((t) => `<button data-act="tab" data-val="${t}" aria-pressed="${t === tab}">${t}</button>`).join('')}${locked(2)}
      <button data-act="reset">Od nowa</button></nav>
      <div class="page"><header><strong>${when(Date.now())}</strong><span>Kasa <strong>${zl(S.money)}</strong></span><span>Km <strong>${num(S.km)}/${LICENCE_KM}</strong></span><span class="next">${next}</span></header>
      <main>${PAGES[tab]()}</main></div></div>`;
  }

  function enter() {
    if (!canEnter()) return;
    const sel = document.getElementById('hour');
    const start = sel ? Number(sel.value) : nextHour();
    if (start < Date.now()) return;
    const setup = Object.assign({}, S.setup, { tyreState: S.tyres[S.setup.tyre] });
    if (setup.pilot === 'friend' && E.unlocks(S.done).notes) setup.pilot = 'notes';
    S.money -= cost();
    S.ledger.push({ what: `KJS #${S.done + 1}: start`, sum: -cost() });
    S.entry = { start, at: start, setup };
    delete S.plan[dayKey(start)];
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
    mail = 0;
  }

  app.addEventListener('submit', (e) => { e.preventDefault(); newGame(e.target); render(); });
  app.addEventListener('change', (e) => { if (e.target.id === 'hour') hour = Number(e.target.value); });
  app.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b || !S) return;
    const { act, val } = b.dataset;
    if (act === 'tab') { tab = val; window.scrollTo(0, 0); }
    if (act === 'day') { day = Number(val); hour = null; }
    if (act === 'mail') mail = Number(val);
    if (act === 'plan') S.plan[dayKey(dayStart(day))] = val;
    if (['tyre', 'aggr', 'press', 'pilot'].includes(act) && !started()) {
      const set = S.entry ? S.entry.setup : S.setup;
      if (act === 'tyre') set.tyre = val;
      if (act === 'aggr') set.aggr = Number(val);
      if (act === 'pilot') set.pilot = val;
      if (act === 'press') set.pressure = Math.min(2.8, Math.max(1.6, Math.round(set.pressure * 10 + Number(val)) / 10));
      set.tyreState = S.tyres[set.tyre];
      if (S.entry) S.setup = Object.assign({}, set);
    }
    if (act === 'enter') enter();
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

  setInterval(() => { if (S && `${started()}${revealed()}|${nextHour()}` !== view) render(); }, 1000);
  render();
})();
