(function () {
  const E = window.Engine, F = window.Field;
  const KEY = 'rmc-kjs-v1';
  const LICENCE_KM = 60, LOAN = 15000, PARENTS = 2000, RENT = 400, MIN = 60e3, HOUR = 3600e3;
  const TABS = ['PULPIT', 'ZESPÓŁ', 'RAJDY', 'LICENCJE', 'SAMOCHODY', 'GIEŁDA', 'KASA', 'TABLICA WYNIKÓW', 'RYWALE'];
  const app = document.getElementById('app');

  // Kategorie rajdów. Kwoty i nagrody to wartości robocze.
  const stages = (n, km, typ) => Array.from({ length: n }, () => ({ km, typ }));
  const TYPES = {
    KJS: { label: 'KJS', stages: E.STAGES, interval: 30, gap: 30, every: 1, offset: 0, mult: 1, lic: false, items: [['wpisowe', 300], ['paliwo', 100], ['opony', 100], ['dojazd', 100]], prizes: [] },
    SKJS: { label: 'SKJS', stages: stages(8, 2.5, 'asfalt'), interval: 30, gap: 20, every: 1, offset: 30, mult: 0.99, lic: true, items: [['wpisowe', 500], ['paliwo', 200], ['opony', 300], ['dojazd', 200]], prizes: [] },
    A: { label: 'Cykl A', stages: stages(6, 10, 'asfalt'), interval: 60, gap: 30, every: 4, offset: 15, mult: 0.975, lic: true, items: [['wpisowe', 1200], ['paliwo', 400], ['opony', 600], ['dojazd', 300]], prizes: [5000, 3000, 2000, 800, 800, 800, 800, 800, 800, 800] },
    B: { label: 'Cykl B', every: 6, offset: 45, locked: true }
  };
  const NAMES = {
    KJS: {
      'Kraków': ['Jazda sportowa wokół komina', 'Solny Zakręt w Wieliczce', 'Bocheńska Pętla', 'Plac w Nowej Hucie', 'Myślenicka Zatoczka', 'Agrafka pod Tyńcem', 'Ronda Skawińskie', 'Żwirownia Krzeszowice'],
      'Warszawa': ['Jazda sportowa wokół komina', 'Żerańska Pętla', 'Plac na Bemowie', 'Agrafka w Piasecznie', 'Pruszkowskie Ronda', 'Legionowski Parking', 'Zakręty Konstancina', 'Żwirownia Wołomin'],
      'Wrocław': ['Jazda sportowa wokół komina', 'Oławska Pętla', 'Plac na Psim Polu', 'Agrafka w Sobótce', 'Trzebnickie Ronda', 'Średzki Parking', 'Zakręty Kątów', 'Żwirownia Siechnice']
    },
    SKJS: ['Super KJS Doliny Raby', 'Super KJS Jury', 'Super KJS Pogórza', 'Super KJS Puszczy', 'Super KJS Czterech Gmin', 'Super KJS Starej Cegielni'],
    A: ['Rajd Beskidu Wyspowego', 'Rajd Pogórza Wiśnickiego', 'Rajd Doliny Dunajca', 'Rajd Gór Sowich', 'Rajd Ziemi Kłodzkiej', 'Rajd Mazowieckich Szutrów'],
    B: ['Rajd Podhala', 'Rajd Bieszczad', 'Rajd Karkonoszy', 'Rajd Kaszub']
  };
  const MARKET = [
    { key: 'h14', name: 'Hatchback 1.4', klasa: 'A5', rok: 2004, odo: 164000, price: 9500, factor: 0 },
    { key: 'h16', name: 'Hatchback 1.6 Sport', klasa: 'N2', rok: 2007, odo: 121000, price: 12000, factor: -0.01 },
    { key: 'c20', name: 'Coupé 2.0', klasa: 'N3', rok: 2009, odo: 87000, price: 18000, factor: -0.025 }
  ];
  // Kolega: amator, nigdy nie jechał w rajdzie.
  const FRIEND = { first: 'Tomek', last: 'Nowicki' }, FRIEND_NAME = `${FRIEND.first} ${FRIEND.last}`;
  const PILOTS = ['Anna Wilczek', 'Marek Sowiński', 'Kuba Lis'];

  let S;
  let tab = 'PULPIT', mine = false, view = '', stageSel = null, rallySel = null, carSel = null, personSel = null, who = 0, filter = 'ALL', chartOs = 'gap', chartGen = 'place';

  // ---- czas, formaty
  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // Czasy jak na stoperze: mm:ss.setne.
  const two = (n) => String(n).padStart(2, '0');
  const cs = (sec) => Math.round(sec * 100);
  const fmt = (sec) => { const t = cs(sec); return `${two(Math.floor(t / 6000))}:${two(Math.floor(t / 100) % 60)}.${two(t % 100)}`; };
  const clock = (ms) => new Date(ms).toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const running = (ms) => `<span class="clk" data-since="${ms}">${fmt(Math.max(0, (Date.now() - ms) / 1000))}</span>`;
  const num = (v) => v.toFixed(1).replace('.', ',');
  const zl = (v) => v.toLocaleString('pl-PL') + ' zł';
  const hhmm = (ms) => new Date(ms).toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit' });
  const when = (ms) => new Date(ms).toLocaleDateString('pl-PL', { weekday: 'short', day: 'numeric', month: 'numeric' }) + ' ' + hhmm(ms);
  const left = (ms) => { const x = Math.max(0, Math.ceil((ms - Date.now()) / 1000)), p = (n) => String(n).padStart(2, '0'); return p(Math.floor(x / 3600)) + ':' + p(Math.floor(x / 60) % 60) + ':' + p(x % 60); };
  const timer = (ms) => `<span data-until="${ms}">${left(ms)}</span>`;

  // ---- rajdy z terminarza
  const hash = (type, t) => (Math.imul(Math.floor(t / MIN), 2654435761) ^ (type.length * 7919 + type.charCodeAt(0))) >>> 0;
  function rallyName(type, t) {
    const list = type === 'KJS' ? NAMES.KJS[S && S.city] || NAMES.KJS['Kraków'] : NAMES[type];
    return list[Math.floor(t / (HOUR * TYPES[type].every)) % list.length];
  }
  const rally = (type, at) => ({ type, at, id: type + '@' + at, name: rallyName(type, at), seed: (hash(type, at) ^ S.seed) >>> 0 });
  function schedule(from, to) {
    const out = [];
    for (const type of Object.keys(TYPES)) {
      const c = TYPES[type], d = new Date(from);
      d.setHours(d.getHours() - c.every, c.offset, 0, 0);
      for (; d.getTime() <= to; d.setTime(d.getTime() + HOUR)) {
        if (d.getHours() % c.every === 0 && d.getTime() > from) out.push(rally(type, d.getTime()));
      }
    }
    return out.sort((a, b) => a.at - b.at);
  }

  // ---- zapis gry
  function load() {
    try { return migrate(JSON.parse(localStorage.getItem(KEY))); } catch (e) { return null; }
  }
  const newDriver = (name, age, city) => ({ name, age, city, km: 0, done: 0, setup: { tyre: 'summer', pressure: 2.2, aggr: 5, pilot: 'none' } });
  const rented = (odo, tyres) => ({ id: 'rent', name: 'Auto od kolegi', klasa: 'KJS (drogowe)', rok: 2003, odo, factor: 0, tyres, own: false, damages: 0 });
  function migrate(s) {
    if (!s || s.v === 2) return s;
    const team = s.team || 'Garaż nr 4';
    const d = Object.assign(newDriver(s.name, s.age, s.city), { km: s.km, done: s.done, setup: s.setup });
    const car = rented(Math.round(182430 + s.km), s.tyres);
    car.damages = s.damages || 0;
    const names = NAMES.KJS[s.city] || NAMES.KJS['Kraków'];
    const oldName = (at, i) => names[(at ? Math.floor(at / HOUR) : i) % names.length];
    const oldSeed = (i) => (s.seed + i * 7919 + 1) >>> 0;
    const log = (s.log || []).map((l, i) => Object.assign({ driver: 0, type: 'KJS', car: 'rent', name: oldName(l.at, i), seed: oldSeed(i) }, l));
    const entries = s.entry ? [{ driver: 0, type: 'KJS', car: 'rent', at: s.entry.at || s.entry.start, start: s.entry.start, setup: s.entry.setup, name: oldName(s.entry.at || s.entry.start, 0), seed: oldSeed(s.done) }] : [];
    const ledger = s.ledger || [{ what: 'oszczędności życia', sum: 10000 }].concat(s.money !== 10000 ? [{ what: 'wcześniejsze starty', sum: s.money - 10000 }] : []);
    return { v: 2, city: s.city, team, seed: s.seed, money: s.money, drivers: [d], cars: [car], entries, log, ledger, loan: false, pilot: null };
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* zapis niedostępny */ }
  }
  S = load();
  const pay = (what, sum) => { S.money += sum; S.ledger.push({ what, sum }); };

  // ---- stan zespołu
  const drv = (i) => S.drivers[i];
  const licensed = (i) => drv(i).km >= LICENCE_KM;
  const kierowca = (i) => 'Kierowca ' + esc(drv(i).name);
  const carById = (id) => S.cars.find((c) => c.id === id);
  const entryOf = (i) => S.entries.find((e) => e.driver === i);
  const stageStart = (type, start, i) => start + i * TYPES[type].gap * MIN;
  const crewStart = (ctx, slot, i) => stageStart(ctx.type, ctx.start, i) + slot * TYPES[ctx.type].interval * 1000;
  const duration = (type) => {
    const c = TYPES[type];
    return (c.stages.length - 1) * c.gap * MIN + 29 * c.interval * 1000 + c.stages[0].km * 90e3;
  };
  const started = (e) => Date.now() >= e.start;
  const myStart = (e, i) => crewStart(e, F.slots(e.seed)[29], i);
  const myFinish = (e, me, i) => myStart(e, i) + me[i].time * 1000;
  // Ile naszych prób jest już na mecie.
  const revealed = (e) => { const me = run(e); return me.filter((_, i) => Date.now() >= myFinish(e, me, i)).length; };
  // Moment, w którym ostatnia załoga kończy ostatnią próbę.
  function endOf(e) {
    const last = TYPES[e.type].stages.length - 1, slots = F.slots(e.seed), me = run(e);
    return Math.max(myFinish(e, me, last), ...fieldOf(e).map((b, idx) => crewStart(e, slots[idx], last) + b.times[last] * 1000));
  }
  const finished = (e) => Date.now() >= endOf(e);
  // Auto nie może być w dwóch miejscach naraz.
  const carFree = (car, type, at) => !S.entries.some((e) => e.car === car.id && !finished(e) && at < endOf(e) && at + duration(type) > e.start);
  const freeCar = (type, at) => S.cars.filter((c) => c.own || type === 'KJS').sort((a, b) => a.factor - b.factor).find((c) => carFree(c, type, at));
  function costItems(i, type, car) {
    const items = TYPES[type].items.slice();
    if (car && !car.own) items.splice(1, 0, ['wynajem auta', RENT]);
    if (car && car.damages) items.push(['po uszkodzeniach', car.damages * E.DEFAULTS.damageExtra]);
    return items;
  }
  const costOf = (i, type, car) => costItems(i, type, car).reduce((a, x) => a + x[1], 0);
  function blocker(i, r) {
    const c = TYPES[r.type];
    if (c.locked) return 'ZABLOKOWANE';
    if (r.at < Date.now()) return 'Zapisy zamknięte';
    if (c.lic && !licensed(i)) return 'Wymaga licencji A';
    if (entryOf(i)) return 'Kierowca ma już zgłoszenie';
    if (c.lic && !S.cars.some((x) => x.own)) return 'Najpierw kup auto na giełdzie';
    if (!S.cars.some((x) => x.own || r.type === 'KJS')) return 'Brak auta';
    const car = freeCar(r.type, r.at);
    if (!car) return 'Auto zajęte w tym czasie';
    if (S.money < costOf(i, r.type, car)) return 'Za mało w kasie';
    return '';
  }

  // ---- przejazdy
  const fieldOf = (r) => E.runBots(r.seed, S.seed, TYPES[r.type].stages, TYPES[r.type].mult);
  const run = (e) => E.runPlayer((e.seed + e.driver * 101) >>> 0, e.setup, TYPES[e.type].stages, carById(e.car) ? carById(e.car).factor : 0);
  const stageRows = (me, bots, i, name) => bots.map((b, idx) => ({ name: b.name, total: b.times[i], me: false, idx, err: b.errs[i] })).concat(me ? [{ name, total: me[i].time, me: true, idx: 29, err: me[i].err, state: me[i].tyreState, aggr: me[i].aggr }] : []).sort((a, b) => a.total - b.total);
  const general = (me, bots, n, name) => bots.map((b, idx) => ({ idx, name: b.name, total: b.times.slice(0, n).reduce((a, t) => a + t, 0), me: false }))
    .concat(me ? [{ idx: 29, name, total: me.slice(0, n).reduce((a, p) => a + p.time, 0), me: true }] : []).sort((a, b) => a.total - b.total);
  const placeIn = (rows) => rows.findIndex((x) => x.me) + 1;

  // ---- klocki
  const table = (head, rows) => `<table>${head ? '<tr>' + head.map((h) => `<th>${h}</th>`).join('') + '</tr>' : ''}${rows.map((r) => '<tr>' + r.map((c) => `<td>${c}</td>`).join('') + '</tr>').join('')}</table>`;
  const kv = (rows) => `<table>${rows.map(([a, b]) => `<tr><th>${a}</th><td>${b}</td></tr>`).join('')}</table>`;
  const panel = (title, inner, wide, more) => `<section class="${wide ? 'wide' : ''}"><h2>${title}${more ? `<button data-act="tab" data-val="${more}">więcej ›</button>` : ''}</h2><div class="body">${inner}</div></section>`;
  const row = (...p) => `<div class="row">${p.join('')}</div>`;
  const locked = (n = 1) => '<div class="locked">ZABLOKOWANE</div>'.repeat(n);
  const btn = (act, val, label, on, off) => `<button data-act="${act}" data-val="${val}" aria-pressed="${!!on}" ${off ? 'disabled' : ''}>${label}</button>`;
  const line = (act, val, label, on) => `<button class="line" data-act="${act}" data-val="${val}" ${on ? 'aria-pressed="true"' : ''}>${label} ›</button>`;
  const link = (act, val, label) => `<button class="link" data-act="${act}" data-val="${val}">${label} ›</button>`;
  const none = (text) => `<p>${text}</p>`;
  const bar = (pct) => `<span class="bar"><span style="width:${Math.min(100, pct)}%"></span></span>`;
  const driverPick = () => `<div class="btns">${S.drivers.map((d, i) => btn('who', i, esc(d.name), who === i)).join('')}</div>`;

  // ---- klasyfikacje i telemetria
  const gap = (sec) => '+' + fmt(sec);
  const behind = (x, lead) => gap((cs(x) - cs(lead)) / 100);
  const classTable = (rows) => `<table class="times"><tr><th>M</th><th>Kierowca</th><th>Czas</th><th>Strata</th></tr>${rows.map((x, i) => `<tr class="${x.me ? 'me' : ''}"><td>${i + 1}</td><td>${esc(x.name)}</td><td class="t">${fmt(x.total)}</td><td class="t">${i ? behind(x.total, rows[0].total) : ''}</td></tr>`).join('')}</table>`;
  // Dane załogi: bot ze stawki albo nasz kierowca.
  function crewOf(ctx) {
    const bots = F.field(ctx.type, ctx.seed);
    return (idx) => {
      if (idx < 29) return bots[idx];
      const car = carById(ctx.car) || { name: 'Auto od kolegi' };
      return { car: car.name, klasa: F.classOf(ctx.car, ctx.type), tyre: ctx.tyre === 'winter' ? 'zimowe' : 'letnie', state: ctx.state, compound: ctx.type === 'A' || ctx.type === 'B' ? 'średnia' : 'drogowa' };
    };
  }
  // Wiersze próby z komentarzami; nasz kierowca dostaje ten sam komentarz w radiu i w tabeli.
  function commented(ctx, me, bots, i, name) {
    const crew = crewOf(ctx);
    const rows = stageRows(me, bots, i, name).map((x) => Object.assign({ tyre: crew(x.idx).tyre, state: crew(x.idx).state }, x, { crew: crew(x.idx) }));
    const said = F.comments(ctx.seed, i, rows);
    return rows.map((x, k) => Object.assign(x, { said: said[k] }));
  }
  function stageTable(rows, numbers, metaAt) {
    return `<div class="wide-table">${table(['M', 'Nr', 'Kierowca', 'Klasa', 'Auto', 'Opony', 'Mieszanka', 'Na mecie', 'Czas', 'Strata', 'Komentarz'], rows.map((x, i) => {
      const c = x.crew, who = x.me ? `<strong class="us">${esc(x.name)}</strong>` : esc(x.name);
      return [i + 1, numbers[x.idx] + 1, who, c.klasa, esc(c.car), `${c.tyre} ${Math.round(x.me && x.state != null ? x.state : c.state)}%`, c.compound, metaAt ? clock(metaAt(x)) : '—', `<span class="t">${fmt(x.total)}</span>`, `<span class="t">${i ? behind(x.total, rows[0].total) : ''}</span>`, x.said];
    }))}</div>`;
  }

  function chart(title, values, label, max, sel, act, mode) {
    const n = values.length || 1, slots = Math.max(6, n), step = 320 / slots;
    const bars = values.map((v, i) => { const h = Math.max(2, v / (max || 1) * 90); return `<rect x="${i * step + 6}" y="${110 - h}" width="${step - 12}" height="${h}" fill="${sel === i ? '#ffb000' : '#5fd38d'}"/><text x="${i * step + step / 2}" y="${104 - h}">${label(v)}</text><text x="${i * step + step / 2}" y="125">P${i + 1}</text>`; }).join('');
    return `<figure><figcaption><span>${title}</span><span>${btn(act, 'place', 'Miejsce', mode === 'place')}${btn(act, 'gap', 'Strata [s]', mode === 'gap')}</span></figcaption><svg viewBox="0 0 320 130" role="img" aria-label="${title}">${[20, 50, 80, 110].map((y) => `<line x1="0" x2="320" y1="${y}" y2="${y}"/>`).join('')}${bars}</svg></figure>`;
  }
  function telemetry(type, me, bots, n, i, name, said, arrived) {
    // Tylko załogi, które już są na mecie.
    const stageAt = (k) => stageRows(me, bots, k, name).filter((x) => arrived(x.idx, k));
    const genAt = (k) => general(me, bots, k + 1, name).filter((x) => arrived(x.idx, k));
    const st = TYPES[type].stages[i], p = me[i], rows = stageAt(i), place = placeIn(rows);
    const cell = (k, v) => `<div><small>${k}</small><b>${v}</b></div>`;
    // Na wykresie miejsc wyższy słupek to lepsze miejsce.
    const graph = (title, lists, mode, act) => {
      const places = lists.map(placeIn), gaps = lists.map((l) => l.find((x) => x.me).total - l[0].total);
      return mode === 'place' ? chart(title, places.map((x) => 31 - x), (v) => 31 - v, 30, i, act, mode) : chart(title, gaps, num, Math.max(1, ...gaps), i, act, mode);
    };
    const done = Array.from({ length: n }, (_, k) => k);
    return `<div class="tele"><div class="tele-head"><span>TELEMETRIA · PRÓBA ${i + 1} · ${num(st.km)} km</span><span>${esc(name)}</span></div>
      <div class="cells">${cell('CZAS', fmt(p.time))}${cell('MSC OS', place + '/' + rows.length)}${cell('STRATA', behind(p.time, rows[0].total))}${cell('ŚR. PRĘDKOŚĆ', num(st.km / p.time * 3600) + ' km/h')}${cell('KARA', p.err ? '+' + p.err.sec + ' s' : '0 s')}${p.aggr ? cell('NASTAWIENIE', p.aggr) : ''}${p.tyreState != null ? cell('OPONY', num(p.tyreState) + '%') : ''}${cell('MSC GEN', placeIn(genAt(i)) + '/' + genAt(i).length)}</div>
      <div class="charts">${graph('PRÓBY', done.map(stageAt), chartOs, 'chartOs')}${graph('GENERALKA', done.map(genAt), chartGen, 'chartGen')}</div>
      <p class="radio">RADIO: „${said}”</p></div>`;
  }
  // ctx.start: godzina startu rajdu. Wyniki pojawiają się, gdy załoga dojeżdża do mety próby.
  function stagesView(ctx, me, bots, name, side = '') {
    const type = ctx.type, total = TYPES[type].stages.length, slots = F.slots(ctx.seed), now = Date.now();
    const timeOf = (idx, k) => idx === 29 ? me[k].time : bots[idx].times[k];
    const finishOf = (idx, k) => crewStart(ctx, slots[idx], k) + timeOf(idx, k) * 1000;
    const arrived = (idx, k) => !ctx.start || now >= finishOf(idx, k);
    const n = me ? me.filter((_, k) => arrived(29, k)).length : 0;
    const begun = TYPES[type].stages.filter((_, k) => !ctx.start || now >= stageStart(type, ctx.start, k)).length;
    const i = Math.min(stageSel != null ? stageSel : Math.max(0, begun - 1), total - 1);
    const tabs = `<div class="btns">${TYPES[type].stages.map((_, k) => btn('stage', k, `Próba ${k + 1}`, k === i)).join('')}</div>`;
    const beside = (main) => side ? `<div class="beside"><div>${main}</div>${side}</div>` : main;
    if (i >= begun) return tabs + beside(none(`Próba ${i + 1}: pierwsza załoga rusza o ${clock(stageStart(type, ctx.start, i))}.`));
    const all = commented(ctx, me, bots, i, name), rows = all.filter((x) => arrived(x.idx, i)), ours = all.find((x) => x.me);
    const crews = all.length, waiting = ctx.start ? all.filter((x) => now < crewStart(ctx, slots[x.idx], i)).length : 0;
    let mine = '';
    if (me && arrived(29, i)) mine = telemetry(type, me, bots, n, i, name, ours.said, arrived);
    else if (me) {
      const go = crewStart(ctx, slots[29], i);
      mine = `<div class="tele"><div class="tele-head"><span>PRÓBA ${i + 1} · NR ${slots[29] + 1}</span><span>${esc(name)}</span></div>
        <p class="big">${now < go ? 'Start załogi o ' + clock(go) : 'Na trasie ' + running(go)}</p></div>`;
    }
    const state = rows.length < crews ? `<p>Na mecie ${rows.length}/${crews} · na trasie ${crews - rows.length - waiting} · czeka na start ${waiting}</p>` : '';
    const gen = general(me, bots, i + 1, name).filter((x) => arrived(x.idx, i));
    return tabs + beside(mine) + `<h3 class="sub">Klasyfikacja odcinka · próba ${i + 1}</h3>${state}${rows.length ? stageTable(rows, slots, ctx.start ? (x) => finishOf(x.idx, i) : null) : none('Nikt jeszcze nie dojechał.')}
      ${gen.length ? `<h3 class="sub">Generalna po próbie ${i + 1}</h3>${classTable(gen)}` : ''}`;
  }

  // ---- strategia: przed startem i domyślna
  function strategy(title, i, entry) {
    const d = drv(i), u = E.unlocks(licensed(i) ? 9 : d.done), s = entry ? entry.setup : d.setup;
    const car = entry ? carById(entry.car) : S.cars[S.cars.length - 1];
    const frozen = entry ? started(entry) : false;
    const b = (k, v, label, on) => btn('set', `${i}|${k}|${v}`, label, on, frozen);
    const tyres = car ? ['summer', 'winter'].map((t) => b('tyre', t, `${t === 'summer' ? 'Letnie' : 'Zimowe'} ${num(car.tyres[t])}%`, s.tyre === t)).join('') : '';
    const press = u.pressure ? `<div class="btns">${b('press', -1, '−')}<span class="value">${num(s.pressure)} bar</span>${b('press', 1, '+')}</div>` : locked();
    let pilot = locked();
    if (i === 0 && licensed(0)) pilot = none(S.pilot ? `${esc(S.pilot)}, pełny opis trasy` : 'Wybierz pilota na Pulpicie.');
    else if (i === 0 && u.friend) pilot = `<div class="btns">${b('pilot', 'none', 'Bez pilota', s.pilot === 'none')}${u.notes ? b('pilot', 'notes', `${FRIEND_NAME} z opisem`, s.pilot === 'notes') : b('pilot', 'friend', FRIEND_NAME, s.pilot === 'friend')}</div>`;
    const aggr = Array.from({ length: u.maxAggr }, (_, k) => b('aggr', k + 1, k + 1, s.aggr === k + 1)).join('');
    return panel(title, `<strong>Opony</strong><div class="btns">${tyres}</div><strong>Ciśnienie</strong>${press}<strong>Pilot</strong>${pilot}
      <strong>Nastawienie</strong><div class="btns">${aggr}</div><p>Opony −${num(E.wearPer10(s.aggr))}% na 10 km. Ryzyko ${risk(s.aggr)}.</p>`, true);
  }

  // ---- nastawienie między próbami
  const risk = (a) => a <= 3 ? 'niskie' : a <= 6 ? 'umiarkowane' : a <= 8 ? 'duże' : 'bardzo duże';
  function attitude(e, me) {
    // Zmiana dotyczy prób, na które załoga jeszcze nie ruszyła.
    const n = me.findIndex((_, k) => Date.now() < myStart(e, k));
    if (n < 0) return '';
    const max = E.unlocks(licensed(e.driver) ? 9 : drv(e.driver).done).maxAggr, now = me[n].aggr;
    const buttons = Array.from({ length: max }, (_, k) => btn('attitude', `${e.driver}|${k + 1}`, k + 1, now === k + 1)).join('');
    return `<aside class="strategy"><h3>Strategia · od próby ${n + 1}</h3><small>NASTAWIENIE</small><div class="btns">${buttons}</div>
      <p>Opony −${num(E.wearPer10(now))}% na 10 km. Ryzyko ${risk(now)}.</p>
      ${table(['Próba', 'Nastawienie'], me.map((p, k) => [k + 1, k < n ? p.aggr : `<strong>${p.aggr}</strong> (plan)`]))}</aside>`;
  }

  // ---- rajd na żywo
  function race(e) {
    const c = TYPES[e.type], n = revealed(e), total = c.stages.length, me = run(e), bots = fieldOf(e), name = drv(e.driver).name;
    const skip = `<button data-act="skip" data-val="${e.driver}">PRZEWIŃ (test)</button>`;
    let head;
    if (finished(e)) {
      const all = general(me, bots, total, name), p = placeIn(all);
      head = `<div class="big">Meta. ${p}/30</div><p>${kierowca(e.driver)}: ${fmt(all[p - 1].total)} · zwycięzca ${esc(all[0].name)} ${fmt(all[0].total)}</p><button class="main" data-act="close" data-val="${e.driver}">ZAMKNIJ MELDUNEK</button>`;
    } else if (n === total) {
      head = `<p><strong>${kierowca(e.driver)} na mecie rajdu.</strong> Czekamy, aż dojedzie reszta stawki.</p>${skip}`;
    } else {
      const go = myStart(e, n);
      head = `<p><strong>${kierowca(e.driver)} · nr ${F.slots(e.seed)[29] + 1}.</strong> ${Date.now() < go ? `Start na próbę ${n + 1} o ${clock(go)}.` : `Na trasie próby ${n + 1}.`}</p>${skip}`;
    }
    const ctx = { type: e.type, seed: e.seed, start: e.start, car: e.car, tyre: e.setup.tyre, state: e.setup.tyreState };
    return panel(`${c.label} · ${esc(e.name)}`, head + (!started(e) ? '' : stagesView(ctx, me, bots, name, attitude(e, me))), true);
  }

  // ---- lista rajdów
  const ownEntry = (r) => S.entries.find((e) => e.type === r.type && e.at === r.at);
  const rallyTable = (rows) => table(['Start za', 'Typ', 'Nazwa', 'Kiedy', 'Koszt', 'Załoga'], rows);
  function entryRow(e) {
    return [finished(e) ? 'META' : started(e) ? 'trwa' : timer(e.start), TYPES[e.type].label, link('rally', e.type + '@' + e.at, esc(e.name)), when(e.at), '—', `<strong>${esc(drv(e.driver).name)}</strong>`];
  }
  function rallyRow(r) {
    const c = TYPES[r.type], e = ownEntry(r);
    if (e) return entryRow(e);
    if (c.locked) return [timer(r.at), c.label, link('rally', r.id, r.name), when(r.at), 'ZABLOKOWANE', 'ZABLOKOWANE'];
    const why = blocker(who, r), cost = costOf(who, r.type, freeCar(r.type, r.at) || S.cars[0]);
    return [timer(r.at), c.label, link('rally', r.id, r.name), when(r.at), zl(cost), why ? `<small>${why}</small>` : btn('enter', r.id, 'Zapisz')];
  }
  function upcoming(n, type) {
    const list = schedule(Date.now(), Date.now() + 24 * HOUR).filter((r) => type === 'ALL' || r.type === type);
    return rallyTable(list.slice(0, n).map(rallyRow));
  }
  const upcomingPanel = () => panel('Nadchodzące rajdy', `<div class="btns">${btn('mine', 0, 'Wszystkie', !mine)}${btn('mine', 1, 'Zgłoszenia zespołu', mine)}</div>` +
    (!mine ? `<div class="btns">${S.drivers.map((d, i) => btn('who', i, 'Zapisuję: ' + esc(d.name), who === i)).join('')}</div>` + upcoming(10, 'ALL') : S.entries.length ? rallyTable(S.entries.map(entryRow)) : none('Żaden kierowca nie jest zapisany.')), true, 'RAJDY');

  function archive() {
    const own = S.log.map((l, i) => ({ at: l.at || 0, type: l.type, name: l.name, id: 'p' + i, l }));
    const past = schedule(Date.now() - 24 * HOUR, Date.now()).filter((r) => !TYPES[r.type].locked && !ownEntry(r) && !own.some((o) => o.at === r.at && o.type === r.type));
    const rows = own.concat(past).filter((r) => filter === 'ALL' || r.type === filter).sort((a, b) => b.at - a.at).map((r) => {
      const l = r.l, total = TYPES[r.type].stages.length;
      const bots = fieldOf(l ? { type: r.type, seed: l.seed } : r);
      const best = general(null, bots, total)[0];
      // Rajd, który jeszcze trwa, nie ma zwycięzcy.
      const live = !l && Date.now() < r.at + duration(r.type);
      const won = l && l.place === 1;
      return [TYPES[r.type].label, link('rally', l ? r.id : 'a' + r.type + '@' + r.at, esc(r.name)), r.at ? when(r.at) : '—', live ? 'w trakcie' : esc(won ? drv(l.driver).name : best.name), live ? '—' : fmt(won ? l.total : best.total), l ? `${esc(drv(l.driver).name)}: <strong>${l.place}/30</strong>` : '—'];
    });
    return panel('Rajdy archiwalne', rows.length ? table(['Typ', 'Nazwa', 'Kiedy', 'Zwycięzca', 'Czas', 'Nasz wynik'], rows) : none('Brak rajdów w tym typie.'), true);
  }

  // Lista startowa: boty dopisują się w miarę zbliżania się startu (kiedyś gracze online).
  function startList(r) {
    const crew = F.field(r.type, r.seed), bots = fieldOf(r);
    const ours = S.entries.filter((e) => e.type === r.type && e.at === r.at);
    const closed = Date.now() >= r.at || ours.some(started), slots = F.slots(r.seed);
    const from = ours.length ? ours[0].start : r.at;
    const list = crew.map((c, i) => ({ name: bots[i].name, c, at: r.at - c.lead, slot: slots[i] }))
      .filter((x) => closed || x.at <= Date.now())
      .concat(ours.map((e) => ({ name: drv(e.driver).name, me: true, slot: slots[29], c: crewOf({ type: e.type, seed: e.seed, car: e.car, tyre: e.setup.tyre, state: e.setup.tyreState })(29) })))
      .sort((a, b) => a.slot - b.slot);
    const rows = list.map((x) => [x.slot + 1, clock(crewStart({ type: r.type, start: from }, x.slot, 0)), x.me ? `<strong class="us">${esc(x.name)}</strong>` : esc(x.name), x.c.klasa, esc(x.c.car), `${x.c.tyre} ${Math.round(x.c.state)}%`, x.c.compound, x.me ? 'nasz zespół' : when(x.at)]);
    return panel(`Lista startowa · ${list.length}/30`, rows.length ? `<div class="wide-table">${table(['Nr', 'Start PR1', 'Kierowca', 'Klasa', 'Auto', 'Opony', 'Mieszanka', 'Zgłoszenie'], rows)}</div>` : none('Jeszcze nikt się nie zgłosił.'), true);
  }

  function rallyDetails() {
    const back = (val, label) => `<button data-act="rally" data-val="${val}">‹ ${label}</button>`;
    const route = (type) => panel('Itinerer', table(['PR', 'km', 'Nawierzchnia'], TYPES[type].stages.map((s, i) => [i + 1, num(s.km), s.typ])), true);
    if (rallySel[0] === 'p') {
      const l = S.log[Number(rallySel.slice(1))];
      if (!l) return back('arch', 'Archiwum');
      return back('arch', 'Archiwum') + panel(`${TYPES[l.type].label} · ${esc(l.name)}: wyniki`, `<div class="big">${l.place}/30</div><p>${kierowca(l.driver)}: ${fmt(l.total)}</p>` +
        (l.stages ? stagesView({ type: l.type, seed: l.seed, start: l.start, car: l.car, tyre: l.tyre }, l.stages, fieldOf(l), drv(l.driver).name) : none('Ze starszego zapisu nie ma czasów prób.')), true) + route(l.type);
    }
    const archived = rallySel[0] === 'a';
    const [type, at] = (archived ? rallySel.slice(1) : rallySel).split('@');
    const r = rally(type, Number(at)), c = TYPES[type];
    if (archived) return back('arch', 'Archiwum') + panel(`${c.label} · ${r.name}: wyniki`, stagesView({ type, seed: r.seed, start: r.at }, null, fieldOf(r)), true) + route(type);
    const e = ownEntry(r);
    if (e) return back('', 'Wszystkie rajdy') + race(e) + (started(e) ? '' : strategy('Strategia na start (możesz nic nie zmieniać)', e.driver, e) + startList(r)) + route(type);
    if (c.locked) return back('', 'Wszystkie rajdy') + panel(`${c.label} · ${r.name}`, `<div class="big clk">${timer(r.at)}</div>` + locked(3), true);
    const why = blocker(who, r), car = freeCar(type, r.at) || S.cars[0], items = costItems(who, type, car);
    const km = c.stages.reduce((a, s) => a + s.km, 0);
    return back('', 'Wszystkie rajdy') + panel(`${c.label} · ${r.name}`, `<div class="big clk">${timer(r.at)}</div>` +
      kv([['Start', when(r.at)], ['Próby', `${c.stages.length} × ${num(c.stages[0].km)} km`], ['Razem', num(km) + ' km'], ['Załóg', 30], ['Auto', car ? esc(car.name) : '—'], ['Koszt zespołu', zl(costOf(who, type, car))], ['Nagrody', c.prizes.length ? `1. ${zl(c.prizes[0])}, 2. ${zl(c.prizes[1])}, 3. ${zl(c.prizes[2])}, 4–10. ${zl(c.prizes[3])}` : 'brak']]) +
      `<div class="btns">${why ? `<span class="locked">${why}</span>` : `<button class="main" data-act="enter" data-val="${r.id}">ZAPISZ: ${kierowca(who)}</button>`}</div>`, true) +
      (items.length ? panel('Koszt startu', table(['Pozycja', 'Kwota'], items.map(([a, b]) => [a, zl(b)])), true) : '') + startList(r) + route(type);
  }

  function rallyPage() {
    const item = (val, label) => line('rally', val, label, (rallySel || '') === val);
    const own = S.entries.map((e) => item(e.type + '@' + e.at, `${esc(e.name)} · ${esc(drv(e.driver).name)}`)).join('');
    const types = [['ALL', 'Wszystkie'], ['KJS', 'KJS'], ['SKJS', 'SKJS'], ['A', 'Cykl A'], ['B', 'Cykl B']];
    const filters = `<div class="btns">${types.map(([k, v]) => btn('filter', k, v, filter === k)).join('')}</div>`;
    const right = rallySel == null ? panel('Wszystkie dostępne rajdy', filters + upcoming(30, filter), true) : rallySel === 'arch' ? filters + archive() : rallyDetails();
    return `<div class="split"><div class="col">${panel('Rajdy', item('', 'Dostępne') + item('arch', 'Archiwum') + own)}${panel('Kierowca', driverPick() + (S.drivers.length < 2 ? locked(2) : locked(1)))}</div><div class="col">${right}</div></div>`;
  }

  // ---- pulpit
  function notes() {
    const m = [], add = (tag, from, text) => m.push({ tag, from, text });
    S.entries.forEach((e) => {
      const n = revealed(e), name = drv(e.driver).name;
      if (finished(e)) add('SYSTEM', 'Sędzia mety', `Kierowca ${name}: karta czasów zamknięta, ${e.name}. Czeka meldunek.`);
      else if (n) add('SYSTEM', 'PKC', `Kierowca ${name}: próba ${n} za nami.`);
      else add('SYSTEM', 'Organizator', `Kierowca ${name}, przygotuj się do rajdu: ${e.name}, ${when(e.at)}.`);
    });
    if (licensed(0) && !S.loan) add('SYSTEM', 'Bank', `Kierowca ${drv(0).name}: wniosek o kredyt ${zl(LOAN)} czeka. Auta stoją na giełdzie.`);
    if (licensed(0) && S.drivers.length < 2) add('SMS', FRIEND_NAME, `${drv(0).name}, złapałem bakcyla. Wpisz mnie do zespołu.`);
    const last = S.log[S.log.length - 1];
    if (last) add('SMS', 'Mama', last.place <= 10 ? `Kierowca ${drv(last.driver).name}, tata widział wyniki. Udaje, że go to nie rusza.` : `Kierowca ${drv(last.driver).name}, cały jesteś? To dobrze. Zjedz coś.`);
    if (!licensed(0)) add('SMS', FRIEND_NAME, S.log.length ? `Kierowca ${drv(0).name}, jedziesz dalej? Następny KJS o pełnej.` : `Auto stoi pod garażem, klucze w skrzynce. Kierowca ${drv(0).name}, nie rozbij.`);
    else add('FABUŁA', 'Garaż', `Kierowca ${drv(0).name} ma licencję A. Rajdy wciągnęły na dobre.`);
    add('FABUŁA', 'Dzień 1', `10 000 zł oszczędności, pożyczone auto i jedno marzenie. Kierowca ${drv(0).name} zaczyna.`);
    return m.map((x) => `<div class="note"><small>${x.tag} · ${x.from}</small><p>${esc(x.text)}</p></div>`).join('');
  }
  function prepList() {
    return S.drivers.map((d, i) => {
      const e = entryOf(i);
      let inner;
      if (!e) inner = line('tab', 'RAJDY', '○ Zapisz na rajd');
      else if (finished(e)) inner = line('rally', e.type + '@' + e.at, '○ Meldunek z mety czeka');
      else {
        const car = carById(e.car), s = e.setup;
        inner = line('rally', e.type + '@' + e.at, `✓ ${esc(e.name)}`) + line('rally', e.type + '@' + e.at, `✓ Opony ${s.tyre === 'summer' ? 'letnie' : 'zimowe'} ${car ? num(car.tyres[s.tyre]) + '%' : ''} · nastawienie ${s.aggr}`);
      }
      return `<small class="who">${kierowca(i)}</small>${inner}`;
    }).join('');
  }
  function driverCards() {
    return S.drivers.map((d, i) => {
      const e = entryOf(i);
      let big = '--:--:--', info = 'Brak zapisu', act = btn('pick', i, 'Wybierz rajd');
      if (e) {
        const n = revealed(e);
        // Przed startem próby odliczamy, na trasie biegnie stoper.
        const done = n === TYPES[e.type].stages.length, go = done ? 0 : myStart(e, n);
        big = finished(e) || done ? 'META' : Date.now() < go ? timer(go) : running(go);
        info = finished(e) ? 'Zamknij meldunek' : done ? 'Czekamy na resztę stawki' : Date.now() < go ? `Do startu próby ${n + 1} · ${esc(e.name)}` : `Na trasie próby ${n + 1} · ${esc(e.name)}`;
        act = btn('rally', e.type + '@' + e.at, 'Wejdź w rajd') + (finished(e) ? '' : btn('skip', i, 'Przewiń (test)'));
      }
      return `<div class="drv"><strong>Kierowca ${esc(d.name)}</strong><div class="clk">${big}</div><small>${info}</small><small>Licencja: ${licensed(i) ? 'A' : `brak, ${num(d.km)}/${LICENCE_KM} km`}</small><div class="btns">${act}${btn('defaults', i, 'Ustawienia')}</div></div>`;
    }).join('');
  }
  const box = (title, inner) => `<section><h2>${title}</h2><div class="body scroll">${inner}</div></section>`;
  // Po licencji: drugi kierowca i pilot.
  function milestones() {
    if (!licensed(0)) return '';
    let out = '';
    if (S.drivers.length < 2) out += panel('Nowy kierowca w zespole', `<p>${FRIEND_NAME} łapie bakcyla i chce startować za kierownicą. Wypełnij kartę.</p><form id="driver2">
      <label>Imię<input name="first" required maxlength="20" value="${FRIEND.first}"></label><label>Nazwisko<input name="last" required maxlength="30" value="${FRIEND.last}"></label>
      <label>Miasto<select name="city"><option>Kraków</option><option>Warszawa</option><option>Wrocław</option></select></label>
      <label>Wiek<input name="age" type="number" min="18" max="70" value="24" required></label><button class="main">DODAJ KIEROWCĘ</button></form>`, true);
    if (!S.pilot) out += panel('Nagroda za licencję: pilot', `<p>Wybierz pilota dla: ${kierowca(0)}.</p><div class="btns">${PILOTS.map((p) => btn('hire', p, p)).join('')}</div>`, true);
    return out;
  }
  const lastResult = () => {
    const l = S.log[S.log.length - 1];
    return l ? `<div class="big">${l.place}/30</div><p>${kierowca(l.driver)}<br>${esc(l.name)} · ${fmt(l.total)}</p>` : none('Jeszcze nic nie przejechane.');
  };
  const stateInfo = () => kv([['Zespół', esc(S.team)], ['Kierowcy', S.drivers.length], ['Samochody', S.cars.length], ['Starty', S.log.length], ['Pilot', S.pilot ? esc(S.pilot) : '—']]);

  // ---- zespół
  // Umiejętności do przyszłego algorytmu (propozycja). Wartości jeszcze nie ma.
  const SKILLS = [
    ['Nawierzchnie', ['Asfalt suchy', 'Asfalt mokry', 'Szuter', 'Śnieg', 'Lód', 'Noc', 'Mgła']],
    ['Technika', ['Hamowanie', 'Wejście w zakręt', 'Wyjście z zakrętu', 'Nawroty', 'Hamulec ręczny', 'Skoki', 'Cięcia']],
    ['Charakter trasy', ['Szybkie partie', 'Kręte partie', 'Ciasne place']],
    ['Głowa i ciało', ['Koncentracja', 'Odporność na stres', 'Regularność', 'Ocena ryzyka', 'Kondycja', 'Regeneracja']],
    ['Warsztat', ['Wyczucie opon', 'Oszczędzanie auta', 'Praca z pilotem', 'Diagnoza usterek']]
  ];
  const reputation = 0;
  const overall = (i) => licensed(i) ? '—' : '🔒';
  const nextRally = (i) => {
    const e = entryOf(i);
    return e ? `${link('rally', e.type + '@' + e.at, esc(e.name))} <small>${when(e.at)}</small>` : '—';
  };
  function teamPage() {
    if (personSel != null && S.drivers[personSel]) return driverPage(personSel);
    const head = (title) => `<tr class="group"><th colspan="6">${title}</th></tr>`;
    const tr = (cells) => `<tr>${cells.map((c) => `<td>${c}</td>`).join('')}</tr>`;
    const lockedRows = (n) => `<tr class="off"><td colspan="6">ZABLOKOWANE</td></tr>`.repeat(n);
    const drivers = S.drivers.map((d, i) => tr([link('person', i, esc(d.name)), reputation, overall(i), num(d.km), licensed(i) ? 'A' : '—', nextRally(i)])).join('');
    const amateur = !licensed(0) && E.unlocks(drv(0).done).friend;
    const pilot = S.pilot || (amateur ? FRIEND_NAME : '');
    const pilotKm = S.log.filter((l) => l.driver === 0 && l.crewPilot === (S.pilot ? 'pro' : 'friend')).reduce((a, l) => a + TYPES[l.type].stages.reduce((x, s) => x + s.km, 0), 0);
    const pilots = pilot ? tr([`<strong>${esc(pilot)}</strong>`, reputation, '—', num(pilotKm), S.pilot ? '—' : 'amator', nextRally(0)]) : '';
    return panel('Dziennik zespołu', `<div class="wide-table"><table class="journal"><tr><th>Imię i nazwisko</th><th>Reputacja</th><th>Overall</th><th>Km</th><th>Licencja</th><th>Następny rajd</th></tr>
      ${head('Kierowcy')}${drivers}${lockedRows(3 - S.drivers.length)}
      ${head('Piloci')}${pilots}${lockedRows(pilot ? 2 : 3)}
      ${head('Mechanicy')}${lockedRows(3)}
      ${head('Inżynierowie')}${lockedRows(2)}</table></div>`, true);
  }
  function driverPage(i) {
    const d = drv(i), own = S.log.map((l, k) => Object.assign({ k }, l)).filter((l) => l.driver === i);
    const places = own.map((l) => l.place), runs = own.flatMap((l) => l.stages || []);
    const errors = (type) => runs.filter((p) => p.err && p.err.type === type).length;
    const stats = [
      ['Starty', d.done], ['Km', num(d.km)], ['Najlepsze miejsce', places.length ? Math.min(...places) + '/30' : '—'],
      ['Średnie miejsce', places.length ? num(places.reduce((a, p) => a + p, 0) / places.length) : '—'],
      ['Miejsca w top 10', places.filter((p) => p <= 10).length], ['Przejechane próby', runs.length], ['Czyste próby', runs.filter((p) => !p.err).length],
      ['Pachołki', errors('pacholek')], ['Obroty', errors('obrot')], ['Uszkodzenia', errors('uszkodzenie')]
    ];
    const history = own.slice().reverse().map((l) => [l.at ? when(l.at) : '—', TYPES[l.type].label, link('rally', 'p' + l.k, esc(l.name)), esc((carById(l.car) || { name: 'Auto od kolegi' }).name), l.aggr, l.place + '/30', `<span class="t">${fmt(l.total)}</span>`]);
    const skills = SKILLS.map(([group, names]) => `<div>${table([group, ''], names.map((s) => [s, '—']))}</div>`).join('');
    return '<div class="col"><button data-act="person" data-val="">‹ Dziennik zespołu</button></div>' + row(
      panel(kierowca(i), kv([['Wiek', esc(d.age)], ['Miasto', esc(d.city)], ['Licencja', licensed(i) ? 'A' : `brak, ${num(d.km)}/${LICENCE_KM} km`], ['Reputacja', reputation], ['Overall skill', overall(i)], ['Następny rajd', nextRally(i)]])),
      panel('Statystyki ze startów', kv(stats)),
      panel('Umiejętności', `<p>Wartości pojawią się, gdy powstanie algorytm umiejętności.</p><div class="skills">${skills}</div>`, true),
      panel('Historia startów', history.length ? `<div class="wide-table">${table(['Kiedy', 'Typ', 'Rajd', 'Auto', 'Nastawienie', 'Miejsce', 'Czas'], history)}</div>` : none('Jeszcze nic nie przejechane.'), true)
    ) + strategy(`Ustawienia domyślne: ${kierowca(i)}`, i, null);
  }

  // ---- licencje, auta, giełda
  function licences() {
    const info = [['Bez licencji', 'Starty w KJS.', 'Wpisać kierowcę do zespołu i zapisać na KJS.'],
      ['Licencja A', 'KJS, SKJS i oficjalny cykl A. Do tego kredyt, giełda aut, pilot i drugi kierowca.', `Przejechać ${LICENCE_KM} km. Liczą się wszystkie kilometry.`],
      ['Licencja B', 'Cykl B i wszystko poniżej.', 'Warunki jeszcze nieustalone.'],
      ['Wyższe', 'ZABLOKOWANE', 'ZABLOKOWANE']];
    const explain = panel('Licencje: co dają i jak je zdobyć', table(['Licencja', 'Co daje', 'Co trzeba zrobić'], info.map(([a, b, c]) => [`<strong>${a}</strong>`, b, c])), true);
    return explain + row(...S.drivers.map((d, i) => panel(kierowca(i), `<div class="big">${num(d.km)} / ${LICENCE_KM} km</div>${bar(d.km / LICENCE_KM * 100)}` +
      kv([['Licencja', licensed(i) ? 'A' : 'brak'], ['Brakuje', num(Math.max(0, LICENCE_KM - d.km)) + ' km'], ['KJS-ów do końca', licensed(i) ? 0 : Math.ceil((LICENCE_KM - d.km) / 10.2)]]))));
  }
  function cars() {
    const c = S.cars.find((x) => x.id === carSel);
    const owner = (x) => x.own ? 'zespół' : 'wynajęte od kolegi';
    const km = (x) => x.odo.toLocaleString('pl-PL') + ' km';
    if (!c) return panel('Samochody', table(['Auto', 'Klasa', 'Rok', 'Przebieg', 'Własność', 'Stan'], S.cars.map((x) => [link('car', x.id, x.name), x.klasa, x.rok, km(x), owner(x), x.damages ? 'po naprawach: ' + x.damages : 'całe'])), true);
    const starts = S.log.filter((l) => l.car === c.id).reverse().map((l) => [esc(l.name), esc(drv(l.driver).name), l.place + '/30', fmt(l.total)]);
    return '<div class="col"><button data-act="car" data-val="">‹ Wszystkie samochody</button></div>' + row(
      panel(c.name, kv([['Klasa', c.klasa], ['Rok', c.rok], ['Przebieg', km(c)], ['Własność', owner(c)], ['Uszkodzenia dotąd', c.damages]])),
      panel('Opony', table(['Komplet', 'Stan'], [['Letnie', num(c.tyres.summer) + '%'], ['Zimowe', num(c.tyres.winter) + '%']])),
      panel('Silnik, zawieszenie, hamulce', locked(3)),
      panel('Starty tym autem', starts.length ? table(['Rajd', 'Kierowca', 'Miejsce', 'Czas'], starts) : none('Jeszcze nic nie przejechane.'), true));
  }
  function market() {
    if (!licensed(0)) return row(panel('Auta', locked(3)), panel('Piloci i mechanicy', locked(3)));
    const loan = S.loan ? '' : panel('Kredyt na auto', `<p>${zl(LOAN)} na rok, rata ok. 1 400 zł. Rodzice dokładają ${zl(PARENTS)}.</p><button class="main" data-act="loan">BIORĘ KREDYT</button>`, true);
    const offers = MARKET.map((m) => [m.name, m.klasa, m.rok, m.odo.toLocaleString('pl-PL') + ' km', zl(m.price), carById(m.key) ? 'kupione' : btn('buy', m.key, 'Kup', false, S.money < m.price)]);
    return loan + panel('Giełda aut', table(['Auto', 'Klasa', 'Rok', 'Przebieg', 'Cena', ''], offers), true) + panel('Piloci i mechanicy', locked(3), true);
  }
  function rivals() {
    const last = S.log[S.log.length - 1];
    const bots = fieldOf(last || rally('KJS', Math.floor(Date.now() / HOUR) * HOUR));
    if (!last) return panel('Rywale', table(['Kierowca'], bots.map((b) => [esc(b.name)])), true);
    return panel(`Rywale: czasy z rajdu ${esc(last.name)}`, classTable(general(null, bots, TYPES[last.type].stages.length)), true);
  }
  const money = () => row(panel('Kasa', kv([['Stan', `<strong>${zl(S.money)}</strong>`], ['Kredyt', S.loan ? `${zl(LOAN)}, rata ok. 1 400 zł (spłata jeszcze nienaliczana)` : 'brak']])),
    panel('Księga', table(['Za co', 'Kwota', 'Saldo'], S.ledger.reduce((a, l) => { const saldo = (a.length ? a[a.length - 1].saldo : 0) + l.sum; a.push({ saldo, r: [esc(l.what), zl(l.sum), zl(saldo)] }); return a; }, []).reverse().map((x) => x.r))));

  const PAGES = {
    PULPIT: () => milestones() + `<div class="drivers">${driverCards()}${box('Powiadomienia', notes())}${box('Przygotowanie do startu', prepList())}</div>` + upcomingPanel() +
      `<div class="grid">${panel('Stan zespołu', stateInfo(), false, 'ZESPÓŁ')}${panel('Ostatni wynik', lastResult(), false, 'TABLICA WYNIKÓW')}</div>`,
    'ZESPÓŁ': teamPage,
    RAJDY: rallyPage,
    LICENCJE: licences,
    SAMOCHODY: cars,
    'GIEŁDA': market,
    KASA: money,
    'TABLICA WYNIKÓW': () => panel('Starty zespołu', S.log.length ? table(['Rajd', 'Typ', 'Kierowca', 'Miejsce', 'Czas'], S.log.map((l, i) => [link('rally', 'p' + i, esc(l.name)), TYPES[l.type].label, esc(drv(l.driver).name), l.place + '/30', fmt(l.total)]).reverse()) : none('Jeszcze nic nie przejechane.'), true) + panel('Inne ligi', locked(2), true),
    RYWALE: rivals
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
  const person = (d) => [(d.get('first') + ' ' + d.get('last')).trim(), d.get('age'), d.get('city')];
  function newGame(form) {
    const d = new FormData(form);
    S = { v: 2, city: d.get('city'), team: d.get('team').trim() || 'Garaż nr 4', seed: Math.floor(Math.random() * 1e9), money: 10000,
      drivers: [newDriver(...person(d))], cars: [rented(182430, { summer: 50, winter: 90 })], entries: [], log: [], ledger: [{ what: 'oszczędności życia', sum: 10000 }], loan: false, pilot: null };
    tab = 'PULPIT';
  }

    // Przerysowujemy, gdy ktoś rusza na próbę albo dojeżdża do mety.
  function passed(ctx, times, slot) {
    let k = 0;
    times.forEach((t, i) => { const go = crewStart(ctx, slot, i); if (Date.now() >= go) k++; if (Date.now() >= go + t * 1000) k++; });
    return k;
  }
  function viewKey() {
    const live = S.entries.map((e) => {
      const slots = F.slots(e.seed);
      return `${started(e)}:${fieldOf(e).reduce((a, b, i) => a + passed(e, b.times, slots[i]), passed(e, run(e).map((p) => p.time), slots[29]))}`;
    });
    // Oglądany rajd, w którym nie jedziemy.
    if (tab === 'RAJDY' && rallySel && rallySel[0] === 'a' && rallySel !== 'arch') {
      const [type, at] = rallySel.slice(1).split('@'), r = rally(type, Number(at)), ctx = { type, start: r.at }, slots = F.slots(r.seed);
      live.push(fieldOf(r).reduce((a, b, i) => a + passed(ctx, b.times, slots[i]), 0));
    }
    return live.join() + '|' + Math.floor(Date.now() / (15 * MIN));
  }
  function nextStarts() {
    const items = S.entries.slice().sort((a, b) => a.start - b.start).map((e) => {
      const state = finished(e) ? 'META' : started(e) ? `trwa, po próbie ${revealed(e)}` : timer(e.start);
      return `<button class="link" data-act="rally" data-val="${e.type}@${e.at}">${esc(drv(e.driver).name)} · ${esc(e.name)} · <strong>${state}</strong></button>`;
    }).join('');
    return `<div class="stat next"><small>Następne starty</small>${items || '<strong>brak zgłoszeń</strong>'}</div>`;
  }
  function render() {
    if (!S) { app.innerHTML = creation(); view = 'new'; return; }
    view = viewKey();
    const scrolled = () => Array.from(app.querySelectorAll('.wide-table, .scroll'));
    const keep = scrolled().map((el) => [el.scrollLeft, el.scrollTop]), y = window.scrollY;
    const stat = (label, val, extra = '') => `<div class="stat"><small>${label}</small><strong>${val}</strong>${extra}</div>`;
    const next = S.drivers.findIndex((_, i) => !licensed(i));
    const lic = next < 0 ? stat('LICENCJA A', 'zdobyta') : stat(`DO LICENCJI A · ${esc(drv(next).name)}`, `${num(drv(next).km)} / ${LICENCE_KM} km`, bar(drv(next).km / LICENCE_KM * 100));
    app.innerHTML = `<div class="layout"><nav aria-label="Zakładki"><div class="brand">RMC<small>${esc(S.team)}</small></div>
      ${TABS.map((t) => `<button data-act="tab" data-val="${t}" aria-pressed="${t === tab}">${t}</button>`).join('')}
      <button data-act="reset">Od nowa</button></nav>
      <div class="page"><header class="top">${stat('KASA', zl(S.money))}${stat('REPUTACJA', '0')}${lic}${nextStarts()}</header>
      <main>${PAGES[tab]()}</main></div></div>`;
    scrolled().forEach((el, k) => { if (keep[k]) [el.scrollLeft, el.scrollTop] = keep[k]; });
    window.scrollTo(0, y);
  }

  function enter(id) {
    const [type, at] = id.split('@');
    const r = rally(type, Number(at));
    if (blocker(who, r)) return;
    const car = freeCar(type, r.at), d = drv(who);
    const setup = Object.assign({}, d.setup, { tyreState: car.tyres[d.setup.tyre] });
    if (who === 0 && licensed(0)) setup.pilot = S.pilot ? 'notes' : 'none';
    else if (setup.pilot === 'friend' && E.unlocks(d.done).notes) setup.pilot = 'notes';
    pay(`${d.name}: start, ${r.name}`, -costOf(who, type, car));
    S.entries.push({ driver: who, type, car: car.id, at: r.at, start: r.at, name: r.name, seed: r.seed, setup });
  }

  function finishRally(i) {
    const e = entryOf(i);
    if (!e || !finished(e)) return;
    const me = run(e), total = TYPES[e.type].stages.length, d = drv(i), car = carById(e.car);
    const all = general(me, fieldOf(e), total, d.name), place = placeIn(all);
    const km = TYPES[e.type].stages.reduce((a, s) => a + s.km, 0);
    S.log.push({ driver: i, type: e.type, start: e.start, car: e.car, tyre: e.setup.tyre, crewPilot: e.setup.pilot === 'none' ? 'none' : i === 0 && !S.pilot ? 'friend' : 'pro', name: e.name, seed: (e.seed) >>> 0, at: e.at, place, total: all[place - 1].total, aggr: e.setup.aggr, pressure: e.setup.pressure, stages: me.map((p) => ({ time: p.time, err: p.err, tyreState: p.tyreState, aggr: p.aggr })) });
    if (car) {
      car.tyres[e.setup.tyre] = me[total - 1].tyreState;
      car.damages += me.filter((p) => p.err && p.err.type === 'uszkodzenie').length;
      car.odo += Math.round(km);
    }
    const prize = TYPES[e.type].prizes[place - 1];
    if (prize) pay(`${d.name}: nagroda, ${e.name}`, prize);
    d.km = Math.round((d.km + km) * 10) / 10;
    d.done += 1;
    S.entries = S.entries.filter((x) => x !== e);
    rallySel = 'p' + (S.log.length - 1);
    tab = 'RAJDY';
  }

  app.addEventListener('submit', (ev) => {
    ev.preventDefault();
    if (ev.target.id === 'create') newGame(ev.target);
    if (ev.target.id === 'driver2' && S.drivers.length < 2) S.drivers.push(newDriver(...person(new FormData(ev.target))));
    save();
    render();
  });
  app.addEventListener('click', (ev) => {
    const b = ev.target.closest('button[data-act]');
    if (!b || !S) return;
    const { act, val } = b.dataset;
    if (act === 'tab') { tab = val; personSel = null; rallySel = null; carSel = null; stageSel = null; window.scrollTo(0, 0); }
    if (act === 'mine') mine = val === '1';
    if (act === 'chartOs') chartOs = val;
    if (act === 'chartGen') chartGen = val;
    if (act === 'attitude') {
      const [i, v] = val.split('|'), e = entryOf(Number(i));
      // Nowe nastawienie obowiązuje od pierwszej nieprzejechanej próby.
      if (e && !finished(e)) {
        const n = TYPES[e.type].stages.filter((_, k) => Date.now() >= myStart(e, k)).length;
        e.setup.plan = TYPES[e.type].stages.map((_, k) => k < n ? (e.setup.plan && e.setup.plan[k]) || e.setup.aggr : Number(v));
      }
    }
    if (act === 'filter') filter = val;
    if (act === 'who') who = Number(val);
    if (act === 'pick') { who = Number(val); tab = 'RAJDY'; rallySel = null; }
    if (act === 'defaults') { who = Number(val); personSel = who; tab = 'ZESPÓŁ'; }
    if (act === 'person') { personSel = val === '' ? null : Number(val); if (personSel != null) who = personSel; window.scrollTo(0, 0); }
    if (act === 'rally') { rallySel = val || null; stageSel = null; tab = 'RAJDY'; window.scrollTo(0, 0); }
    if (act === 'car') { carSel = val || null; window.scrollTo(0, 0); }
    if (act === 'stage') stageSel = Number(val);
    if (act === 'enter') enter(val);
    if (act === 'set') {
      const [i, key, v] = val.split('|'), d = drv(Number(i));
      // W szczegółach rajdu zmieniamy zgłoszenie, w Zespole ustawienia domyślne.
      const e = tab === 'ZESPÓŁ' ? null : entryOf(Number(i));
      if (!e || !started(e)) {
        const set = e ? e.setup : d.setup;
        if (key === 'press') set.pressure = Math.min(2.8, Math.max(1.6, Math.round(set.pressure * 10 + Number(v)) / 10));
        else set[key] = key === 'aggr' ? Number(v) : v;
        if (key === 'aggr') delete set.plan;
        const car = e && carById(e.car);
        if (car) set.tyreState = car.tyres[set.tyre];
      }
    }
    if (act === 'skip') {
      const e = entryOf(Number(val));
      // Skok do naszej następnej mety, a po ostatniej do końca rajdu.
      if (e && !finished(e)) {
        const n = revealed(e);
        e.start -= (n < TYPES[e.type].stages.length ? myFinish(e, run(e), n) : endOf(e)) - Date.now() + 5;
      }
      stageSel = null;
    }
    if (act === 'close') { stageSel = null; finishRally(Number(val)); }
    if (act === 'hire' && licensed(0) && !S.pilot) S.pilot = val;
    if (act === 'loan' && licensed(0) && !S.loan) { S.loan = true; pay('kredyt na auto', LOAN); pay('pomoc rodziców', PARENTS); }
    if (act === 'buy') {
      const m = MARKET.find((x) => x.key === val);
      if (m && licensed(0) && !carById(m.key) && S.money >= m.price) {
        pay('auto: ' + m.name, -m.price);
        // Pierwsze własne auto zastępuje to od kolegi.
        S.cars = S.cars.filter((c) => c.own || S.entries.some((e) => e.car === c.id));
        S.cars.push({ id: m.key, name: m.name, klasa: m.klasa, rok: m.rok, odo: m.odo, factor: m.factor, tyres: { summer: 80, winter: 80 }, own: true, damages: 0 });
      }
    }
    if (act === 'reset') {
      if (!confirm('Skasować grę i zacząć od nowa?')) return;
      try { localStorage.removeItem(KEY); } catch (err) { /* brak zapisu */ }
      S = null; who = 0; tab = 'PULPIT';
    }
    if (S) save();
    render();
  });

  setInterval(() => {
    // Nie przerysowujemy, gdy ktoś wypełnia kartę kierowcy.
    const typing = document.activeElement && /INPUT|SELECT/.test(document.activeElement.tagName);
    if (!S) return;
    if (viewKey() !== view && !typing) return render();
    app.querySelectorAll('[data-until]').forEach((el) => { el.textContent = left(Number(el.dataset.until)); });
  }, 1000);
  // Stopery na trasie biegną płynnie.
  setInterval(() => app.querySelectorAll('[data-since]').forEach((el) => { el.textContent = fmt(Math.max(0, (Date.now() - Number(el.dataset.since)) / 1000)); }), 100);
  render();
})();
