(function () {
  const E = window.Engine;
  const KEY = 'rmc-kjs-v1';
  const FIRST = 15 * 60e3, GAP = 30 * 60e3; // 1. próba 15 min po starcie, potem co 30 min
  const DAY = 24 * 3600e3;
  const LICENCE_KM = 60;
  const RALLY_KM = E.STAGES.reduce((a, s) => a + s.km, 0);
  const ITEMS = [['wpisowe', 300], ['wynajem auta', 400], ['paliwo', 100], ['opony', 100], ['dojazd', 100]];
  const TABS = ['PULPIT', 'ZESPÓŁ', 'RAJDY', 'LICENCJE', 'SAMOCHODY', 'GIEŁDA', 'KASA', 'TABLICA WYNIKÓW', 'RYWALE'];
  const app = document.getElementById('app');

  let S = load();
  let tab = 'PULPIT', mine = true, view = '', stageSel = null, resultSel = null, rallySel = null, carSel = null;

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

  const seedFor = (i) => (S.seed + i * 7919 + 1) >>> 0;
  const gap = (sec) => '+' + (sec < 59.95 ? num(sec) : fmt(sec));
  // Lider z pełnym czasem, reszta ze stratą.
  const classTable = (rows) => table(['M', 'Kierowca', 'Czas / strata'], []).replace('</table>', rows.map((x, i) => `<tr class="${x.me ? 'me' : ''}"><td>${i + 1}</td><td>${esc(x.name)}</td><td>${i ? gap(x.total - rows[0].total) : fmt(x.total)}</td></tr>`).join('') + '</table>');
  const stageRows = (me, bots, i) => bots.map((b) => ({ name: b.name, total: b.times[i], me: false })).concat(me ? [{ name: S.name, total: me[i].time, me: true }] : []).sort((a, b) => a.total - b.total);
  const general = (me, bots, n) => me ? E.standings(S.name, me, bots, n) : bots.map((b) => ({ name: b.name, total: b.times.slice(0, n).reduce((a, t) => a + t, 0) })).sort((a, b) => a.total - b.total);

  function chart(title, values, label, max) {
    const W = 320, H = 130, step = W / 6;
    const bars = values.map((v, i) => {
      const h = Math.max(2, v / (max || 1) * 90);
      return `<rect x="${i * step + 10}" y="${110 - h}" width="${step - 20}" height="${h}" fill="${stageSel === i ? '#ffb000' : '#5fd38d'}"/><text x="${i * step + step / 2}" y="${104 - h}">${label(v)}</text>`;
    }).join('');
    const grid = [20, 50, 80, 110].map((y) => `<line x1="0" x2="${W}" y1="${y}" y2="${y}"/>`).join('');
    const axis = [0, 1, 2, 3, 4, 5].map((i) => `<text x="${i * step + step / 2}" y="125">P${i + 1}</text>`).join('');
    return `<figure><figcaption>${title}</figcaption><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${title}">${grid}${bars}${axis}</svg></figure>`;
  }

  function telemetry(me, bots, n, i) {
    const st = E.STAGES[i], p = me[i], rows = stageRows(me, bots, i);
    const place = rows.findIndex((x) => x.me) + 1;
    const general = E.standings(S.name, me, bots, i + 1).find((x) => x.me).place;
    const cell = (k, v) => `<div><small>${k}</small><b>${v}</b></div>`;
    const gaps = [], places = [];
    for (let k = 0; k < n; k++) {
      gaps.push(me[k].time - stageRows(me, bots, k)[0].total);
      places.push(E.standings(S.name, me, bots, k + 1).find((x) => x.me).place);
    }
    return `<div class="tele"><div class="tele-head"><span>TELEMETRIA · PRÓBA ${i + 1}</span><span>${esc(S.name)}</span></div>
      <div class="cells">${cell('CZAS', fmt(p.time))}${cell('MSC OS', place + '/30')}${cell('STRATA', place === 1 ? '0,0' : gap(p.time - rows[0].total))}${cell('ŚR. PRĘDKOŚĆ', num(st.km / p.time * 3600) + ' km/h')}${cell('KARA', p.err ? '+' + p.err.sec + ' s' : '0 s')}${p.tyreState != null ? cell('OPONY', num(p.tyreState) + '%') : ''}${cell('MSC GEN', general + '/30')}</div>
      <div class="charts">${chart('STRATA DO LIDERA PRÓBY [s]', gaps, (v) => num(v), Math.max(1, ...gaps))}${chart('MIEJSCE W GENERALCE', places.map((x) => 31 - x), (v) => 31 - v, 30)}</div>
      <p class="radio">RADIO: „${comment(p)}”</p></div>`;
  }

  // n = liczba próbek z czasem; timeOf(i) podaje godzinę próby, której jeszcze nie ma.
  function stagesView(me, bots, n, timeOf) {
    const i = stageSel != null ? stageSel : Math.max(0, n - 1);
    const tabs = `<div class="btns">${E.STAGES.map((_, k) => btn('stage', k, `Próba ${k + 1}`, k === i)).join('')}</div>`;
    if (i >= n) return tabs + none(`Próba ${i + 1}: czasy o ${hhmm(timeOf(i))}.`);
    return tabs + (me ? telemetry(me, bots, n, i) : '') + `<div class="classes"><div><h3>Klasyfikacja odcinka</h3>${classTable(stageRows(me, bots, i))}</div>
      <div><h3>Generalna po próbie ${i + 1}</h3>${classTable(general(me, bots, i + 1))}</div></div>`;
  }

  function race() {
    if (!S.entry) return '';
    const n = revealed(), r = results(), finished = n === 6;
    let head;
    if (finished) {
      const all = E.standings(S.name, r.me, r.bots, 6), me = all.find((x) => x.me);
      head = `<div class="big">Meta. Cały. ${me.place}/30</div><p>Twój czas ${fmt(me.total)} · zwycięzca ${esc(all[0].name)} ${fmt(all[0].total)}</p><button class="main" data-act="close">ZAMKNIJ MELDUNEK</button>`;
    } else {
      head = `<p><strong>${n ? 'Po próbie ' + n : 'Start ' + when(planned())}.</strong> Następny czas o ${hhmm(stageAt(n))}. Możesz zamknąć stronę.</p><button data-act="skip">PRZEWIŃ (test)</button>`;
    }
    return panel(`KJS #${S.done + 1} na żywo`, head + stagesView(r.me, r.bots, n, stageAt), true);
  }

  function history() {
    if (!S.log.length) return '';
    const i = resultSel != null && S.log[resultSel] ? resultSel : S.log.length - 1;
    const l = S.log[i];
    const pick = `<div class="btns">${S.log.map((_, k) => btn('result', k, `KJS #${k + 1}`, k === i)).join('')}</div>`;
    return panel('Klasyfikacje', pick + (l.stages ? stagesView(l.stages, E.runBots(seedFor(i), S.seed), 6) : none('Ze starszego zapisu nie ma czasów prób.')), true);
  }

  // ---- strony
  const resultRows = (list) => list.map((l) => [`KJS #${S.log.indexOf(l) + 1}`, l.place + '/30', fmt(l.total)]);
  const lastResults = (n) => S.log.length ? table(['Rajd', 'M', 'Czas'], resultRows([...S.log].reverse().slice(0, n))) : none('Jeszcze nic nie przejechałeś.');
  const rallyLink = (id, label) => `<button class="link" data-act="rally" data-val="${id}">${label} ›</button>`;
  // Lista KJS co godzinę. Sam zapis wystarcza: załoga jedzie z ustawieniami domyślnymi.
  const upcoming = (n, onlyMine) => {
    const rows = [];
    const entryRow = () => [revealed() === 6 ? 'META' : started() ? 'na trasie' : timer(S.entry.start), rallyLink(planned(), `KJS #${S.done + 1} · ${when(planned())}`), zl(cost()), '<strong>Ty</strong>'];
    if (S.entry) rows.push(entryRow());
    if (!onlyMine) {
      for (let t = nextHour(); rows.length < n; t += 3600e3) {
        if (S.entry && t === planned()) continue;
        rows.push([timer(t), rallyLink(t, `KJS · ${when(t)}`), zl(cost()), canEnter() ? btn('enter', t, 'Zapisz') : '—']);
      }
    }
    if (!rows.length) return none(licensed() ? 'Prototyp kończy się na licencji A.' : 'Nie jesteś zapisany. Wybierz „Wszystkie” i zapisz się.');
    return table(['Start za', 'Rajd', 'Koszt', 'Załoga'], rows);
  };
  const upcomingPanel = () => panel('Nadchodzące rajdy', `<div class="btns">${btn('mine', 1, 'Twoje', mine)}${btn('mine', 0, 'Wszystkie', !mine)}</div>` + upcoming(5, mine), true, 'RAJDY');

  const card = (who, big, lines, buttons) => `<div class="drv"><strong>${who}</strong><div class="clk">${big}</div>${lines.map((l) => `<small>${l}</small>`).join('')}<div class="btns">${buttons}</div></div>`;
  // Wiadomości wynikają z przebiegu gry, najnowsze na górze.
  function notes() {
    const m = [];
    const add = (tag, from, text) => m.push({ tag, from, text });
    const last = S.log[S.log.length - 1];
    if (S.entry) {
      const n = revealed();
      if (n === 6) add('SYSTEM', 'Sędzia mety', 'Karta czasów zamknięta. Odbierz meldunek.');
      else if (n) add('SYSTEM', 'PKC', `Próba ${n} za Tobą. Następny czas o ${hhmm(stageAt(n))}.`);
      else {
        add('SYSTEM', 'Organizator', `Przygotuj się do rajdu. KJS #${S.done + 1}, ${when(planned())}.`);
        add('SMS', 'Kolega', S.done ? 'Sprawdź ciśnienie, zanim ruszysz. I oddaj auto w jednym kawałku.' : 'Auto stoi pod garażem. Klucze w skrzynce. Nie rozbij.');
      }
    } else if (!licensed()) {
      add('SMS', 'Kolega', S.done ? 'Jedziesz dalej? Następny KJS o pełnej.' : 'To co, jedziesz? Najbliższy KJS o pełnej.');
    }
    if (last) add('SMS', 'Mama', last.place <= 10 ? 'Tata widział wyniki. Udaje, że go to nie rusza.' : 'Cały jesteś? To dobrze. Zjedz coś.');
    if (S.done >= 3 && !licensed()) add('SYSTEM', 'Skrzynka z narzędziami', 'Kolega nauczył się opisu trasy.');
    else if (S.done === 2) add('SYSTEM', 'Skrzynka z narzędziami', 'Prawy fotel wolny dla kolegi. Agresja do 15.');
    else if (S.done === 1) add('SYSTEM', 'Skrzynka z narzędziami', 'Od teraz ustawiasz ciśnienie w oponach.');
    if (licensed()) add('FABUŁA', 'Garaż', 'Masz pierwszą licencję. Rajdy wciągnęły Cię na dobre.');
    add('FABUŁA', 'Dzień 1', '10 000 zł oszczędności, pożyczone auto i jedno marzenie: być rajdowcem.');
    return m.map((x) => `<div class="note"><small>${x.tag} · ${x.from}</small><p>${esc(x.text)}</p></div>`).join('');
  }

  function prepList() {
    const u = E.unlocks(S.done), s = S.entry ? S.entry.setup : S.setup;
    const item = (ok, text, to) => `<button class="line" data-act="tab" data-val="${to}">${ok ? '✓' : '○'} ${text} ›</button>`;
    if (licensed() && !S.entry) return item(true, 'Licencja A zdobyta', 'LICENCJE');
    if (S.entry && revealed() === 6) return `<button class="line" data-act="rally" data-val="${planned()}">○ Meldunek z mety czeka ›</button>`;
    return [
      item(!!S.entry, S.entry ? `Zapis: KJS #${S.done + 1}` : 'Zapisz się na rajd', 'RAJDY'),
      S.entry || S.money >= cost() ? item(true, S.entry ? 'Wpisowe opłacone' : `Kasa na start: ${zl(cost())}`, 'KASA') : item(false, 'Za mało w kasie na start', 'KASA'),
      item(true, `Opony ${s.tyre === 'summer' ? 'letnie' : 'zimowe'} ${num(S.tyres[s.tyre])}%`, 'ZESPÓŁ'),
      u.pressure ? item(true, `Ciśnienie ${num(s.pressure)} bar`, 'ZESPÓŁ') : '',
      item(true, `Agresja ${s.aggr}`, 'ZESPÓŁ')
    ].join('');
  }

  function drivers() {
    let big = '--:--:--', info = licensed() ? 'Licencja A zdobyta' : 'Brak zapisu', act = licensed() ? '' : btn('tab', 'RAJDY', 'Wybierz rajd');
    if (S.entry) {
      const n = revealed();
      big = n === 6 ? 'META' : timer(started() ? stageAt(n) : S.entry.start);
      info = n === 6 ? 'Zamknij meldunek' : started() ? `Do czasu z próby ${n + 1}` : `Do startu KJS #${S.done + 1}`;
      act = btn('rally', planned(), 'Wejdź w rajd') + (n === 6 ? '' : btn('skip', 1, 'Przewiń (test)'));
    }
    const me = card('TY', big, [info, `Auto od kolegi · ${pilotName() ? 'pilot: ' + (S.setup.pilot === 'none' ? 'brak' : 'kolega') : 'sam'}`], act + btn('tab', 'ZESPÓŁ', 'Ustawienia domyślne'));
    const box = (title, inner) => `<section><h2>${title}</h2><div class="body scroll">${inner}</div></section>`;
    return `<div class="drivers">${me}${box('Powiadomienia', notes())}${box('Przygotowanie do startu', prepList())}</div>`;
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

  function licences() {
    const pct = Math.min(100, S.km / LICENCE_KM * 100);
    const km = S.log.map((l, i) => [`KJS #${i + 1}`, num(RALLY_KM) + ' km', num(Math.min(LICENCE_KM, (i + 1) * RALLY_KM)) + ' km']);
    return row(panel('Licencja A', `<div class="big">${num(S.km)} / ${LICENCE_KM} km</div><span class="bar"><span style="width:${pct}%"></span></span>` +
        kv([['Status', licensed() ? 'zdobyta' : 'w trakcie'], ['Brakuje', num(Math.max(0, LICENCE_KM - S.km)) + ' km'], ['Startów do końca', licensed() ? 0 : Math.ceil((LICENCE_KM - S.km) / RALLY_KM)], ['Co liczy się do licencji', '100% przejechanych km']])),
      panel('Gdzie można startować', table(['Licencja', 'Rajdy'], [['brak', 'KJS'], ['A', 'KJS, SKJS, oficjalny cykl A']]) + locked(2)),
      panel('Nagroda za licencję A', licensed() ? none('Garaż, kredyt i giełda: w przygotowaniu.') : locked(2))) +
      panel('Twoje kilometry', km.length ? table(['Start', 'Dystans', 'Razem'], km) : none('Pierwsze kilometry przed Tobą.'), true);
  }

  // Archiwum: ostatnie KJS co godzinę oraz Twoje starty. Stawka z godziny bez Ciebie wynika z jej terminu.
  const hourBots = (t) => E.runBots((S.seed ^ Math.floor(t / 3600e3)) >>> 0, S.seed);
  function archive() {
    const own = S.log.map((l, i) => ({ at: l.at || 0, id: 'p' + i, label: l.at ? `KJS · ${when(l.at)}` : `KJS #${i + 1}`, l }));
    const d = new Date(); d.setMinutes(0, 0, 0);
    const past = [];
    for (let k = 0; k < 48; k++) {
      const t = d.getTime() - k * 3600e3;
      if (t > Date.now() || (S.entry && planned() === t) || own.some((o) => o.at === t)) continue;
      past.push({ at: t, id: 'a' + t, label: `KJS · ${when(t)}` });
    }
    const rows = own.concat(past).sort((a, b) => b.at - a.at).map((r) => {
      const win = general(null, r.l ? E.runBots(seedFor(Number(r.id.slice(1))), S.seed) : hourBots(r.at), 6)[0];
      const mineBest = r.l && r.l.total < win.total;
      return [rallyLink(r.id, r.label), esc(mineBest ? S.name : win.name), fmt(mineBest ? r.l.total : win.total), r.l ? `<strong>${r.l.place}/30</strong>` : '—'];
    });
    return panel('Rajdy archiwalne', table(['Rajd', 'Zwycięzca', 'Czas', 'Twoje miejsce'], rows), true);
  }

  // Lewa kolumna zostaje, prawa pokazuje listę albo szczegóły klikniętego rajdu.
  function rallyMenu() {
    const item = (id, label) => `<button class="line" data-act="rally" data-val="${id}" aria-pressed="${rallySel === String(id)}">${label} ›</button>`;
    const own = (S.entry ? item(planned(), `KJS #${S.done + 1} · ${hhmm(planned())} · zgłoszony`) : '') +
      S.log.map((l, i) => item('p' + i, `KJS #${i + 1} · ${l.place}/30`)).reverse().join('');
    return `<div class="col">${panel('Rajdy', `<button class="line" data-act="rally" data-val="" aria-pressed="${rallySel == null}">Wszystkie dostępne ›</button><button class="line" data-act="rally" data-val="arch" aria-pressed="${rallySel === 'arch'}">Archiwum ›</button>${own || none('Nie masz jeszcze swoich rajdów.')}`)}
      ${panel('Kierowca', `<div class="btns">${btn('driver', 0, esc(S.name), true)}</div>${locked(2)}`)}</div>`;
  }

  function rallyDetails() {
    const back = `<button data-act="rally" data-val="">‹ Wszystkie rajdy</button>`;
    const route = panel('Itinerer', table(['PR', 'km', 'Typ'], E.STAGES.map((s, i) => [i + 1, num(s.km), s.typ])), true);
    if (rallySel[0] === 'p') {
      const i = Number(rallySel.slice(1)), l = S.log[i];
      if (!l) return back;
      return back + panel(`KJS #${i + 1}: wyniki`, `<div class="big">${l.place}/30</div><p>Twój czas ${fmt(l.total)}</p>` +
        (l.stages ? stagesView(l.stages, E.runBots(seedFor(i), S.seed), 6) : none('Ze starszego zapisu nie ma czasów prób.')), true) + route;
    }
    if (rallySel[0] === 'a') {
      const t = Number(rallySel.slice(1));
      return '<button data-act="rally" data-val="arch">‹ Archiwum</button>' + panel(`KJS · ${when(t)}: wyniki`, stagesView(null, hourBots(t), 6), true) + route;
    }
    const t = Number(rallySel);
    if (S.entry && t === planned()) return back + race() + (started() ? '' : prep('Strategia na start (możesz nic nie zmieniać)')) + route;
    let action = '<button class="main" data-act="enter" data-val="' + t + '">ZAPISZ: ' + esc(S.name) + '</button>';
    if (t < Date.now()) action = none('Zapisy zamknięte.');
    else if (S.entry) action = none('Masz już zgłoszenie. Jeden start naraz.');
    else if (!canEnter()) action = none(licensed() ? 'Prototyp kończy się na licencji A.' : 'Za mało w kasie na start.');
    return back + panel(`KJS · ${when(t)}`, `<div class="big clk">${timer(t)}</div>` +
      kv([['Próby', `${E.STAGES.length} × ${num(E.STAGES[0].km)} km, ta sama trasa`], ['Razem', num(RALLY_KM) + ' km'], ['Załóg', 30], ['Koszt', zl(cost())], ['Nagrody pieniężne', 'brak'], ['Do licencji A', '+' + num(RALLY_KM) + ' km']]) +
      `<div class="btns">${action}</div>`, true) + panel('Koszt startu', table(['Pozycja', 'Kwota'], ITEMS.map(([a, b]) => [a, zl(b)])), true) + route;
  }

  const rallyPage = () => `<div class="split">${rallyMenu()}<div class="col">${rallySel == null ? panel('Wszystkie dostępne rajdy', upcoming(24, false), true) : rallySel === 'arch' ? archive() : rallyDetails()}</div></div>`;

  function sheet() {
    const cols = ['Imię i nazwisko', 'Licencja', 'Reputacja', 'Starty', 'Km', 'Najlepsze', 'SKILL'];
    let n = 1; // wiersz 1 to nagłówek
    const line = (cells) => `<tr><th>${++n}</th>${cells.map((c) => `<td>${c}</td>`).join('')}</tr>`;
    const closed = (k) => Array.from({ length: k }, () => `<tr class="off"><th>${++n}</th><td colspan="${cols.length}">ZABLOKOWANE</td></tr>`).join('');
    const group = (name) => `<tr class="group"><th>${++n}</th><td colspan="${cols.length}">${name}</td></tr>`;
    const body = group('Kierowcy') + line([esc(S.name), licensed() ? 'A' : '—', 0, S.done, num(S.km), best(), 'ZABLOKOWANE']) + closed(2) +
      group('Piloci') + (pilotName() ? line(['Kolega', '—', 0, S.done - 2, num((S.done - 2) * RALLY_KM), '—', 'ZABLOKOWANE']) + closed(2) : closed(3)) +
      group('Mechanicy') + closed(3) + group('Inżynierowie') + closed(2);
    const letters = cols.map((_, i) => `<th>${String.fromCharCode(65 + i)}</th>`).join('');
    return panel('Zespół: ' + esc(S.team), `<table class="sheet"><tr class="letters"><th></th>${letters}</tr><tr class="head"><th>1</th>${cols.map((c) => `<td>${c}</td>`).join('')}</tr>${body}</table>`, true);
  }

  // Klasa i rok to na razie dane przykładowe.
  function cars() {
    const car = { name: 'Auto od kolegi', klasa: 'KJS (drogowe)', rok: 2003, odo: Math.round(182430 + S.km).toLocaleString('pl-PL') + ' km' };
    if (carSel == null) {
      const cols = ['Auto', 'Klasa', 'Rok', 'Przebieg', 'Własność'];
      const letters = cols.map((_, i) => `<th>${String.fromCharCode(65 + i)}</th>`).join('');
      const closed = [3, 4, 5].map((n) => `<tr class="off"><th>${n}</th><td colspan="${cols.length}">ZABLOKOWANE</td></tr>`).join('');
      return panel('Samochody', `<table class="sheet"><tr class="letters"><th></th>${letters}</tr><tr class="head"><th>1</th>${cols.map((c) => `<td>${c}</td>`).join('')}</tr>
        <tr><th>2</th><td><button class="link" data-act="car" data-val="0">${car.name} ›</button></td><td>${car.klasa}</td><td>${car.rok}</td><td>${car.odo}</td><td>wynajęte od kolegi</td></tr>${closed}</table>`, true);
    }
    const starts = S.log.map((l, i) => [`KJS #${i + 1}`, l.place + '/30', fmt(l.total)]).reverse();
    return '<div class="col"><button data-act="car" data-val="">‹ Wszystkie samochody</button></div>' + row(
      panel(car.name, kv([['Klasa', car.klasa], ['Rok', car.rok], ['Przebieg', car.odo], ['Własność', 'wynajęte od kolegi'], ['Wynajem na start', zl(ITEMS[1][1])], ['Koszt startu razem', zl(cost())], ['Uszkodzenia dotąd', S.damages]])),
      panel('Opony drogowe', table(['Komplet', 'Stan'], [['Letnie', num(S.tyres.summer) + '%'], ['Zimowe', num(S.tyres.winter) + '%']])),
      panel('Silnik, zawieszenie, hamulce', locked(3)),
      panel('Starty tym autem', starts.length ? table(['Rajd', 'Miejsce', 'Czas'], starts) : none('Jeszcze nic nie przejechane.')));
  }

  const PAGES = {
    PULPIT: () => drivers() + (S.entry && !started() ? prep('Strategia na start (możesz nic nie zmieniać)') : '') + upcomingPanel() + `<div class="grid">${
      panel('Stan zespołu', stateInfo(), false, 'ZESPÓŁ')}${panel('Ostatni wynik', lastResult(), false, 'TABLICA WYNIKÓW')}</div>`,
    RAJDY: () => rallyPage(),
    'ZESPÓŁ': () => sheet() + (licensed() ? '' : prep('Ustawienia domyślne')),
    SAMOCHODY: () => cars(),
    'GIEŁDA': () => row(panel('Auta', locked(3)), panel('Piloci i mechanicy', locked(3))),
    KASA: () => row(panel('Finanse', moneyInfo()), panel('Księga', table(['Za co', 'Kwota', 'Saldo'], S.ledger.reduce((a, l) => { const saldo = (a.length ? a[a.length - 1].saldo : 0) + l.sum; a.push({ saldo, r: [esc(l.what), zl(l.sum), zl(saldo)] }); return a; }, []).map((x) => x.r))), panel('Koszt startu', table(['Pozycja', 'Kwota'], ITEMS.map(([a, b]) => [a, zl(b)]).concat(S.damages ? [['po uszkodzeniach', zl(S.damages * E.DEFAULTS.damageExtra)]] : [], [['razem', zl(cost())]]))), panel('Kredyt i sponsorzy', locked(3))),
    LICENCJE: () => licences(),
    'TABLICA WYNIKÓW': () => history() + panel('Twoje starty', S.log.length ? table(['Rajd', 'Miejsce', 'Czas', 'Kary', 'Agresja', 'Bar'], [...S.log].reverse().map((l) => [`KJS #${S.log.indexOf(l) + 1}`, l.place + '/30', fmt(l.total), l.stages ? l.stages.reduce((a, p) => a + (p.err ? p.err.sec : 0), 0) + ' s' : '—', l.aggr, num(l.pressure)])) : none('Jeszcze nic nie przejechałeś.'), true) + panel('Inne ligi', locked(2), true),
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
      <div class="page"><header>${stat('KASA', zl(S.money))}${stat('REPUTACJA', '0')}
      ${stat(licensed() ? 'LICENCJA A' : 'DO LICENCJI A', `${num(S.km)} / ${LICENCE_KM} km`, `<span class="bar"><span style="width:${pct}%"></span></span>`)}
      <div class="now"><small>${dayName(Date.now())}</small><strong class="clk" id="clock">${clockNow()}</strong></div></header>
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
    S.log.push({ at: S.entry.at || S.entry.start, place: me.place, total: me.total, aggr: set.aggr, pressure: set.pressure, stages: r.me.map((p) => ({ time: p.time, err: p.err, tyreState: p.tyreState })) });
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
    if (act === 'rally') { rallySel = val || null; stageSel = null; tab = 'RAJDY'; window.scrollTo(0, 0); }
    if (act === 'tab') { rallySel = null; carSel = null; }
    if (act === 'car') { carSel = val === '' ? null : Number(val); window.scrollTo(0, 0); }
    if (act === 'stage') stageSel = Number(val);
    if (act === 'result') { resultSel = Number(val); stageSel = null; }
    if (act === 'skip' || act === 'close' || act === 'enter' || act === 'tab') stageSel = null;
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
    if (act === 'close' && S.entry && revealed() === 6) { finishRally(); rallySel = 'p' + (S.log.length - 1); tab = 'RAJDY'; }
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
