(function () {
  const E = window.Engine, F = window.Field;
  const KEY = 'rmc-kjs-v1';
  const LICENCE_KM = 60, LOAN = 15000, PARENTS = 2000, MIN = 60e3, HOUR = 3600e3;
  const TABS = ['PULPIT', 'ZESPÓŁ', 'RAJDY', 'LICENCJE', 'SAMOCHODY', 'GIEŁDA', 'BUDŻET', 'BAZA WIEDZY'];
  const app = document.getElementById('app');

  // Kategorie rajdów. Kwoty i nagrody to wartości robocze.
  const stages = (n, km, typ) => Array.from({ length: n }, () => ({ km, typ }));
  const TYPES = {
    KJS: { label: 'KJS', stages: E.STAGES, interval: 30, gap: 30, every: 1, offset: 0, mult: 1, lic: false, items: [['wpisowe', 300], ['paliwo', 100], ['opony', 100], ['dojazd', 100]], prizes: [] },
    SKJS: { label: 'SKJS', stages: stages(8, 2.5, 'asfalt'), interval: 30, gap: 20, every: 1, offset: 30, mult: 0.99, lic: true, items: [['wpisowe', 500], ['paliwo', 200], ['opony', 300], ['dojazd', 200]], prizes: [] },
    A: { label: 'Okręgowy', stages: stages(6, 10, 'asfalt'), interval: 60, gap: 30, every: 4, offset: 15, mult: 0.975, lic: true, items: [['wpisowe', 1200], ['paliwo', 400], ['opony', 600], ['dojazd', 300]], prizes: [5000, 3000, 2000, 800, 800, 800, 800, 800, 800, 800] },
    B: { label: 'Krajowy', stages: stages(8, 12, 'mieszana'), interval: 60, gap: 30, every: 6, offset: 45, mult: 0.82, lic: true, need: 'B', items: [['wpisowe', 4000], ['paliwo', 1500], ['opony', 3000], ['dojazd', 1500]], prizes: [20000, 12000, 8000, 3000] },
    C: { label: 'Kontynentalny', stages: stages(10, 16, 'mieszana'), interval: 90, gap: 25, every: 8, offset: 10, mult: 0.72, lic: true, need: 'kontynentalnej', items: [['wpisowe', 25000], ['paliwo', 8000], ['opony', 20000], ['transport zespołu', 15000]], prizes: [80000, 50000, 30000, 12000] },
    W: { label: 'Światowy', stages: stages(12, 22, 'mieszana'), interval: 120, gap: 20, every: 12, offset: 40, mult: 0.62, lic: true, need: 'światowej', items: [['wpisowe', 120000], ['paliwo', 30000], ['opony', 80000], ['transport zespołu', 90000]], prizes: [500000, 300000, 200000, 80000] }
  };
  const NAMES = {
    KJS: {
      'Kraków': ['Jazda sportowa wokół komina', 'Solny Zakręt w Wieliczce', 'Bocheńska Pętla', 'Plac w Nowej Hucie', 'Myślenicka Zatoczka', 'Agrafka pod Tyńcem', 'Ronda Skawińskie', 'Żwirownia Krzeszowice'],
      'Warszawa': ['Jazda sportowa wokół komina', 'Żerańska Pętla', 'Plac na Bemowie', 'Agrafka w Piasecznie', 'Pruszkowskie Ronda', 'Legionowski Parking', 'Zakręty Konstancina', 'Żwirownia Wołomin'],
      'Wrocław': ['Jazda sportowa wokół komina', 'Oławska Pętla', 'Plac na Psim Polu', 'Agrafka w Sobótce', 'Trzebnickie Ronda', 'Średzki Parking', 'Zakręty Kątów', 'Żwirownia Siechnice']
    },
    SKJS: ['SKJS Doliny Raby', 'SKJS Jury', 'SKJS Pogórza', 'SKJS Puszczy', 'SKJS Czterech Gmin', 'SKJS Starej Cegielni'],
    A: ['Rajd Beskidu Wyspowego', 'Rajd Pogórza Wiśnickiego', 'Rajd Doliny Dunajca', 'Rajd Gór Sowich', 'Rajd Ziemi Kłodzkiej', 'Rajd Mazowieckich Szutrów'],
    B: ['Rajd Podhala', 'Rajd Bieszczad', 'Rajd Karkonoszy', 'Rajd Kaszub'],
    C: ['Rajd Adriatyku', 'Rajd Karpat', 'Rajd Bałtyku', 'Rajd Pirenejów'],
    W: ['Rajd Północnych Lasów', 'Rajd Śródziemnomorski', 'Rajd Andów', 'Rajd Sawanny']
  };
  const MARKET = F.CATALOG;
  // Kolega: amator, nigdy nie jechał w rajdzie.
  const FRIEND = { first: 'Tomek', last: 'Nowicki' }, FRIEND_NAME = `${FRIEND.first} ${FRIEND.last}`;
  const PILOTS = ['Anna Wilczek', 'Marek Sowiński', 'Kuba Lis'];

  let S;
  let tab = 'PULPIT', mine = false, view = '', stageSel = null, rallySel = null, personSel = null, who = 0, filter = 'ALL', chartOs = 'place', chartGen = 'place', rtab = null, etab = 'driver', cards = [], dbTab = 'drivers', dbQuery = '', mtab = 'cars', champ = 'KJS', champCls = 'gen', carsTab = 'own', budTab = 'sum', carPick = null;
  const dbSort = {};

  // ---- czas, formaty
  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  // Czasy jak na stoperze: mm:ss.setne.
  const two = (n) => String(n).padStart(2, '0');
  const cs = (sec) => Math.round(sec * 100);
  const fmt = (sec) => { const t = cs(sec); return `${two(Math.floor(t / 6000))}:${two(Math.floor(t / 100) % 60)}.${two(t % 100)}`; };
  const clock = (ms) => new Date(ms).toLocaleTimeString('pl-PL', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const running = (ms) => `<span class="clk" data-since="${ms}">${fmt(Math.max(0, (Date.now() - ms) / 1000))}</span>`;
  const num = (v) => v.toFixed(1).replace('.', ',');
  // Kwoty jak „10 000PLN”.
  const zl = (v) => v.toLocaleString('pl-PL', { useGrouping: 'always' }) + 'PLN';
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
    try { return migrate(JSON.parse((localStorage.getItem(KEY) || 'null').replace(/Super KJS/g, 'SKJS'))); } catch (e) { return null; }
  }
  const newDriver = (name, age, city) => ({ name, age, city, km: 0, done: 0, lic: 0, setup: { tyre: 'summer', pressure: 2.2, aggr: 7, pilot: 'none' } });
  // Trzy auta na start: każde od innego kolegi. 'rent' to także auto ze starych zapisów.
  const RENTALS = [
    { id: 'rentk1', name: 'Fiat Seicento', klasa: 'K1', rok: 2003, odo: 138200, factor: 0.01, rent: 300, tyres: { summer: 80, winter: 90 }, lender: 'Michał Dudek', pitch: 'Tani i prosty. Najsłabszy silnik z trójki, ale opony prawie nowe.' },
    { id: 'rent', name: 'Peugeot 206', klasa: 'K2', rok: 2004, odo: 182430, factor: 0, rent: 400, tyres: { summer: 50, winter: 90 }, lender: FRIEND_NAME, pitch: 'Środek stawki. Dobre zimówki, letnie w połowie.' },
    { id: 'rentcivic', name: 'Honda Civic', klasa: 'K2', rok: 1999, odo: 241800, factor: -0.012, rent: 550, tyres: { summer: 30, winter: 60 }, lender: 'Paweł Wróbel', pitch: 'Najmocniejszy silnik, ale drogi wynajem, duży przebieg i zjechane opony.' }
  ];
  const rentalOf = (id) => RENTALS.find((r) => r.id === id) || RENTALS[1];
  const rented = (id, odo, tyres) => {
    const r = rentalOf(id);
    return { id: r.id, name: r.name, klasa: r.klasa, rok: r.rok, odo: odo || r.odo, factor: r.factor, rent: r.rent, lender: r.lender, tyres: tyres || Object.assign({}, r.tyres), own: false, damages: 0 };
  };
  const carName = (id) => (carById(id) || MARKET.find((m) => m.key === id) || rentalOf(id)).name;
  function migrate(s) {
    if (s && s.v === 2) {
      // Bezimienne „auto od kolegi” dostaje model i rocznik.
      s.cars = s.cars.map((c) => c.own ? Object.assign(c, { name: (MARKET.find((m) => m.key === c.id) || c).name }) : c.lender ? c : Object.assign(rented('rent', c.odo, c.tyres), { damages: c.damages, setup: c.setup }));
    }
    if (!s || s.v === 2) return s;
    const team = s.team || 'Garaż nr 4';
    const d = Object.assign(newDriver(s.name, s.age, s.city), { km: s.km, done: s.done, setup: s.setup, lic: null });
    const car = rented('rent', Math.round(182430 + s.km), s.tyres);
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
  if (S) S.drivers.forEach((d) => { if (d.lic == null) d.lic = d.km >= LICENCE_KM ? 1 : 0; });
  const pay = (what, sum, items) => { S.money += sum; S.ledger.push(items ? { what, sum, items } : { what, sum }); };

  // ---- stan zespołu
  const drv = (i) => S.drivers[i];
  const licensed = (i) => licenceLevel(i) >= 1;
  // Licencje: 1 = A, 2 = B, 3 = kontynentalna, 4 = światowa. Kwoty i progi robocze.
  // Na każdą trzeba: wyników na trasie, ważnych badań i opłaty; na pierwszą także egzaminu.
  const LIC_NAMES = ['brak', 'A', 'B', 'Kontynentalna', 'Światowa'];
  const LIC_NEED = { B: 2, kontynentalnej: 3, 'światowej': 4 };
  const LICENCES = [
    { km: LICENCE_KM, papers: [['med', 'Badania lekarskie', 300], ['exam', 'Kurs i egzamin', 700]] },
    { km: 500, type: 'A', starts: 5, top: 10, clean: 3, what: 'met w okręgowych', best: 'miejsce w top 10 w okręgowym', papers: [['med', 'Badania lekarskie', 500], ['fee', 'Opłata licencyjna', 3000]] },
    { km: 2500, type: 'B', starts: 8, top: 3, clean: 4, what: 'met w krajowych', best: 'podium w krajowym', papers: [['med', 'Badania rozszerzone', 1000], ['fee', 'Opłata licencyjna', 25000]] },
    { km: 8000, type: 'C', starts: 10, top: 1, clean: 5, what: 'met w kontynentalnych', best: 'wygrana w kontynentalnym', papers: [['med', 'Badania rozszerzone', 2000], ['fee', 'Opłata licencyjna', 150000]] }
  ];
  const licenceLevel = (i) => drv(i).lic || 0;
  const paid = (i, level, key) => !!(drv(i).papers || {})[level + key];
  // Lista warunków licencji o numerze `level`: [nazwa, dopisek, spełnione].
  function driving(i, level) {
    const u = LICENCES[level - 1];
    const out = [[`${u.km} km`, `masz ${num(drv(i).km)}`, drv(i).km >= u.km]];
    if (!u.type) return out;
    const runs = S.log.filter((l) => l.driver === i && l.type === u.type);
    const clean = runs.filter((l) => l.stages && !l.stages.some((p) => p.err)).length;
    return out.concat([[`${u.starts} ${u.what}`, `masz ${runs.length}`, runs.length >= u.starts], [`w tym ${u.clean} bez błędów`, `masz ${clean}`, clean >= u.clean], [u.best, '', runs.some((l) => l.place <= u.top)]]);
  }
  const progress = (i, level) => driving(i, level).concat(LICENCES[level - 1].papers.map(([key, name]) => [name.toLowerCase(), '', paid(i, level, key)]));
  const canCollect = (i) => licenceLevel(i) < 4 && progress(i, licenceLevel(i) + 1).every((x) => x[2]);

  // Egzamin na pierwszą licencję: odpowiedzi są w Bazie wiedzy. Pierwsza odpowiedź w liście jest dobra.
  const QUESTIONS = [
    ['Co to jest PKC?', ['Punkt kontroli czasu', 'Punkt kontroli ciśnienia', 'Parking dla kibiców']],
    ['Kiedy wjeżdża się na PKC?', ['O wyznaczonej minucie', 'Jak najszybciej', 'Kiedy załoga jest gotowa']],
    ['Co to jest parc fermé?', ['Parking, na którym nie wolno dotykać auta', 'Strefa dla mechaników', 'Meta lotna odcinka']],
    ['Co grozi za strącony pachołek w KJS?', ['Kara czasowa', 'Dyskwalifikacja', 'Nic']],
    ['Co to jest taryfa?', ['Czas przyznany z karą', 'Cennik wpisowego', 'Kolejność startu']],
    ['Co pokazuje harmonogram rajdu?', ['Plan prób i odcinków z godzinami', 'Listę cen opon', 'Ranking kierowców']],
    ['Co to jest OS?', ['Odcinek specjalny na czas', 'Obóz serwisowy', 'Ocena sędziego']]
  ];
  // Pięć pytań i kolejność odpowiedzi zależą od podejścia, więc poprawka to nowy zestaw.
  function examSet(i) {
    const r = E.rng((S.seed + i * 131 + (drv(i).tries || 0) * 977) >>> 0);
    const mix = (list) => list.map((x) => [r(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
    return mix(QUESTIONS).slice(0, 5).map(([q, answers]) => ({ q, good: answers[0], answers: mix(answers) }));
  }
  function examPanel(i) {
    const x = S.exam;
    if (!x || x.driver !== i) return '';
    const set = examSet(i);
    return panel(`Egzamin · ${kierowca(i)}`, set.map((q, n) => `<h3 class="sub">${n + 1}. ${q.q}</h3><div class="btns">${q.answers.map((a, k) => btn('answer', `${n}|${k}`, a, x.picks[n] === k)).join('')}</div>`).join('') +
      `<p><small>Zdane od 4 poprawnych na 5.</small></p><div class="btns"><button class="main" data-act="handin" data-val="${i}"${Object.keys(x.picks).length < 5 ? ' disabled' : ''}>ODDAJĘ TEST</button></div>`, true);
  }
  // Droga do następnej licencji: trasa, formalności, odbiór.
  function road(i) {
    const n = licenceLevel(i);
    const head = `<p>Licencja: <strong>${LIC_NAMES[n]}</strong></p>`;
    if (n === 4) return head;
    const level = n + 1, u = LICENCES[n];
    const rows = driving(i, level).map(([a, b, ok]) => [a, b, ok ? '<span class="yes">zaliczone</span>' : 'w drodze'])
      .concat(u.papers.map(([key, name, price]) => [name, zl(price), paid(i, level, key) ? '<span class="yes">zaliczone</span>'
        : btn('paper', `${i}|${key}`, key === 'exam' ? (drv(i).tries ? 'Poprawka' : 'Zdaję') : 'Opłać', false, n > 0 && S.money < price)]));
    const last = S.examResult && S.examResult.driver === i ? `<p>Ostatni test: ${S.examResult.score}/5. Trzeba 4.</p>` : '';
    return head + `<h3 class="sub">Droga do licencji ${LIC_NAMES[level]}</h3>${table(['Warunek', '', 'Stan'], rows)}${last}` +
      (canCollect(i) ? `<div class="btns"><button class="main" data-act="collect" data-val="${i}">ODBIERZ LICENCJĘ ${LIC_NAMES[level].toUpperCase()}</button></div>` : '');
  }
  // Homologacja: w jakich rajdach auto może wystartować. Wynajęte tylko w KJS.
  const eventsOf = (car) => !car.own ? ['KJS'] : (MARKET.find((m) => m.key === car.id) || { events: ['KJS', 'SKJS', 'A'] }).events;
  const eligible = (type) => S.cars.filter((c) => eventsOf(c).includes(type));
  const repairCost = (car) => { const m = car.own && MARKET.find((x) => x.key === car.id); return Math.max(E.DEFAULTS.damageExtra, m ? Math.round(m.price * 0.005) : 0); };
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
  const freeCar = (type, at, pick) => { const list = eligible(type).filter((c) => carFree(c, type, at)).sort((a, b) => a.factor - b.factor); return list.find((c) => c.id === pick) || list[0]; };
  function costItems(i, type, car) {
    const items = TYPES[type].items.slice();
    if (car && !car.own) items.splice(1, 0, ['wynajem auta', car.rent]);
    if (car && car.damages) items.push(['po uszkodzeniach', car.damages * repairCost(car)]);
    return items;
  }
  const costOf = (i, type, car) => costItems(i, type, car).reduce((a, x) => a + x[1], 0);
  // Rozwinięcia pamiętają, czy były otwarte, bo strona rysuje się od nowa.
  const opened = new Set();
  const costBox = (key, items, label = '') => `<details class="cost" data-k="${esc(key)}"${opened.has(key) ? ' open' : ''}><summary>${label}<b>${zl(items.reduce((a, x) => a + x[1], 0))}</b></summary><table>${items.map(([a, b]) => `<tr><th>${a}</th><td>${zl(b)}</td></tr>`).join('')}</table></details>`;
  function blocker(i, r) {
    const c = TYPES[r.type];
    if (c.locked) return 'ZABLOKOWANE';
    if (r.at < Date.now()) return 'Zapisy zamknięte';
    if (introNeeded()) return 'Najpierw odprawa na Pulpicie';
    if (c.need && licenceLevel(i) < LIC_NEED[c.need]) return `Wymaga licencji ${c.need}`;
    if (c.lic && !licensed(i)) return 'Wymaga licencji A';
    if (entryOf(i)) return 'Kierowca ma już zgłoszenie';
    if (c.lic && !S.cars.some((x) => x.own)) return 'Najpierw kup auto na giełdzie';
    if (!eligible(r.type).length) return 'Brak auta z homologacją';
    const car = freeCar(r.type, r.at);
    if (!car) return 'Auto zajęte w tym czasie';
    if (S.money < costOf(i, r.type, car)) return 'Za mało w kasie';
    return '';
  }

  // ---- przejazdy
  const CLASS_PACE = { N4: 0.95, N2: 1.02, A5: 1.03, Rally1: 0.94, Rally2: 0.97, Rally4: 1.04, Rally5: 1.07 };
  const fieldOf = (r) => {
    const bots = E.runBots(r.seed, S.seed, TYPES[r.type].stages, TYPES[r.type].mult);
    if (!F.PRO[r.type]) return bots;
    return bots.map((b, i) => {
      const pace = CLASS_PACE[F.botVehicle(F.baseOf(r.type) + i).cyc] || 1;
      return Object.assign(b, { name: F.proName(r.type, i), times: b.times.map((t, k) => { const lost = b.errs[k] ? b.errs[k].sec : 0; return (t - lost) * pace + lost; }) });
    });
  };
  // Zakończone i trwające rundy: doba wstecz, a rzadsze poziomy po sześć ostatnich.
  const recent = () => schedule(Date.now() - 80 * HOUR, Date.now()).filter((r) => Date.now() - r.at <= Math.max(24, TYPES[r.type].every * 6) * HOUR);
  // Próby są w KJS i SKJS; od rajdów okręgowych jedzie się odcinki specjalne (OS).
  const isPr = (type) => type === 'KJS' || type === 'SKJS';
  const unit = (type) => isPr(type) ? 'Próba' : 'OS';
  const unitShort = (type) => isPr(type) ? 'PR' : 'OS';
  const unitGen = (type) => isPr(type) ? 'próby' : 'OS';
  const unitAfter = (type) => isPr(type) ? 'próbie' : 'OS';
  const incident = (err) => err ? `+${err.sec} s · ${ERR_NAMES[err.type]}` : '—';
  const run = (e) => E.runPlayer((e.seed + e.driver * 101) >>> 0, e.setup, TYPES[e.type].stages, (carById(e.car) ? carById(e.car).factor : 0) + (e.setup.bonus || 0));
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

  // ---- zawodnicy i zespoły
  const ownDriver = (name) => S.drivers.findIndex((d) => d.name === name);
  const botIndex = (name) => F.botIndex(name);
  function riderInfo(name) {
    const i = ownDriver(name);
    if (i >= 0) return { name, me: i, team: S.team, age: drv(i).age, city: drv(i).city, km: drv(i).km, overall: overallOf(i), rep: reputation };
    const idx = botIndex(name), p = F.profile(idx, name);
    return { name, me: null, team: p.team, age: p.age, city: p.city, km: p.km, overall: p.overall || START_OVERALL, rep: p.rep || reputation };
  }
  // Reputacja zespołu to suma reputacji jego kierowców.
  const teamRep = (team) => !team || team === S.team ? reputation
    : botIds().reduce((a, i) => { const p = F.profile(i, F.botName(i)); return a + (p.team === team ? p.rep || 0 : 0); }, 0);
  const riderLink = (name) => `<button class="link" data-act="rider" data-val="${esc(name)}">${ownDriver(name) >= 0 ? `<strong class="us">${esc(name)}</strong>` : esc(name)}</button>`;
  const teamLink = (name) => `<button class="link" data-act="team" data-val="${esc(name)}">${name === S.team ? `<strong class="us">${esc(name)}</strong>` : esc(name)}</button>`;
  function logo(team, size) {
    if (team === S.team && S.logo) return `<img class="logo" src="${esc(S.logo)}" width="${size}" height="${size}" alt="Logo zespołu ${esc(team)}">`;
    const hue = Array.from(team).reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 360, 17);
    const initials = team.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
    return `<svg class="logo" width="${size}" height="${size}" viewBox="0 0 64 64" role="img" aria-label="Logo zespołu ${esc(team)}"><path d="M32 2 60 14v24L32 62 4 38V14Z" fill="hsl(${hue} 35% 32%)" stroke="hsl(${hue} 45% 60%)" stroke-width="3"/><text x="32" y="40" text-anchor="middle" font-size="22" font-weight="700" fill="#fff">${esc(initials)}</text></svg>`;
  }
  const km0 = (v) => Math.round(v).toLocaleString('pl-PL') + ' km';

  const historyTable = (rows, withWho) => rows.length ? `<div class="wide-table">${table(['Kiedy'].concat(withWho ? ['Kto'] : [], ['Czym', 'Gdzie', 'Typ', 'Miejsce', 'Czas']),
    rows.slice(0, 80).map((x) => [x.r.at ? when(x.r.at) : '—'].concat(withWho ? [riderLink(x.who)] : [], [vehLink(x.key), link('rally', x.r.id, esc(x.r.name)), TYPES[x.r.type].label, x.place + '/' + x.r.rows.length, `<span class="t">${fmt(x.total)}</span>`])))}</div>` +
    (rows.length > 80 ? none(`Pokazuję 80 najnowszych z ${rows.length}.`) : '') : none('Jeszcze bez startów.');
  const historyOf = (p) => p ? p.results.map((x) => ({ r: x.r, place: x.place, total: x.total, who: p.name, key: p.me != null && x.r.l ? 'own:' + x.r.l.car : p.key })) : [];
  const backBar = () => '<div class="col"><button data-act="cardback">‹ Wróć</button></div>';

  function riderCard(name) {
    const info = riderInfo(name), p = knowledge().people.find((x) => x.name === name);
    const head = `<div class="who-head">${logo(info.team, 56)}<div><div class="big">${esc(name)}</div>${teamLink(info.team)}</div></div>`;
    return backBar() + row(
      panel('Karta zawodnika', head + kv([['Wiek', esc(info.age)], ['Miasto', esc(info.city)], ['Overall', info.overall], ['Reputacja', info.rep], ['Reputacja zespołu', teamRep(info.team)], ['Doświadczenie', km0(info.km)], ['Auto', p ? vehLink(p.key) : '—'], ['Umiejętności', info.me != null ? link('person', info.me, 'Pełna karta') : 'ukryte']])),
      panel('Wyniki', p ? kv([['Starty w bazie', p.results.length], ['Wygrane', wins(p)], ['Podia', podiums(p)], ['Najlepsze miejsce', best(p) || '—']]) : none('—')),
      panel('Historia startów', historyTable(historyOf(p), false), true));
  }

  const aboutOf = () => Object.assign({ who: '', from: drv(0).city, why: '' }, S.about);
  function teamCard(name) {
    const own = name === S.team, info = own ? null : F.teams().find((t) => t.name === name);
    if (!own && !info) return backBar();
    const { people } = knowledge();
    const members = people.filter((p) => riderInfo(p.name).team === name);
    let about;
    if (own) {
      const a = aboutOf(), area = (k, label, hint) => `<label>${label}<textarea data-about="${k}" rows="2" maxlength="300" placeholder="${hint}">${esc(a[k])}</textarea></label>`;
      about = area('who', 'Kim jesteśmy', 'Np. dwóch kolegów i jedno auto.') + area('from', 'Skąd pochodzimy', 'Miasto, dzielnica, garaż.') + area('why', 'Dlaczego rajdy', 'Co Cię pcha na odcinki?') +
        `<label>Logo zespołu (obrazek z dysku lub telefonu)<input id="logo" type="file" accept="image/*"></label>${S.logo ? '<div class="btns"><button data-act="nologo" data-val="">Usuń logo</button></div>' : ''}`;
    } else about = kv([['Kim są', esc(info.who)], ['Skąd', esc(info.from)], ['Dlaczego rajdy', esc(info.why)]]);
    const staff = members.map((p) => { const r = riderInfo(p.name); return [riderLink(p.name), 'kierowca', r.overall, r.rep, km0(r.km)]; });
    const amateur = !licensed(0) && E.unlocks(drv(0).done).friend, pilot = S.pilot || (amateur ? FRIEND_NAME : '');
    if (own && pilot) staff.push([link('pilot', esc(pilot), esc(pilot)), 'pilot', START_OVERALL, reputation, '—']);
    const history = members.flatMap(historyOf).sort((a, b) => b.r.at - a.r.at || a.place - b.place);
    const head = `<div class="who-head">${logo(name, 96)}<div><div class="big">${esc(name)}</div><p>${esc(own ? drv(0).city : info.city)} · reputacja zespołu ${teamRep(name)}</p></div></div>`;
    return backBar() + row(
      panel('Karta zespołu', head + about),
      panel('Ludzie', `<div class="wide-table">${table(['Imię i nazwisko', 'Rola', 'Overall', 'Reputacja', 'Doświadczenie'], staff)}</div>` + (own ? locked(1) : ''), true),
      panel('Historia startów', historyTable(history, true), true));
  }
  const cardPage = () => { const [type, name] = cards[cards.length - 1]; return type === 'team' ? teamCard(name) : type === 'vehicle' ? vehicleCard(name) : type === 'pro' ? proCard(name) : riderCard(name); };

  // ---- użyta strategia i dane do analizy (tylko własny zespół)
  const crewLabel = (c) => c === 'none' ? 'bez pilota' : c === 'friend' ? 'pilot bez opisu' : c ? 'pilot z opisem' : '—';
  const tyreLabel = (t) => t === 'winter' ? 'zimowe' : 'letnie';
  const usedStrategy = (ctx, p) => [`nastawienie: ${attName(p.aggr).toLowerCase()}`, `opony ${tyreLabel(ctx.tyre)}${p.tyreState != null ? ' ' + num(p.tyreState) + '% po ' + unitAfter(ctx.type) : ''}`,
    ctx.pressure ? `ciśnienie ${num(ctx.pressure)} bar` : 'ciśnienie —', crewLabel(ctx.crew), `auto ${vehLink('own:' + ctx.car)}`].join(' · ');

  // Jeden wiersz na każdą przejechaną próbę: wszystko, co da się później porównać.
  function stageData(match) {
    return S.log.map((l, k) => Object.assign({ k }, l)).filter(match).reverse().flatMap((l) => {
      const bots = fieldOf(l), at = l.at || l.start, t = traits({ type: l.type, seed: l.seed, at: at || 0, name: l.name });
      return (l.stages || []).map((p, n) => {
        const times = bots.map((b) => b.times[n]), km = TYPES[l.type].stages[n].km;
        return { l, at, t, n, p, km, place: 1 + times.filter((x) => x < p.time).length, lost: p.time - Math.min(p.time, ...times), aggr: p.aggr || l.aggr };
      });
    });
  }
  function summary(label, rows, key, show = (g) => g) {
    const groups = new Map();
    rows.forEach((x) => { const g = key(x); if (!groups.has(g)) groups.set(g, []); groups.get(g).push(x); });
    const avg = (list, f) => list.reduce((a, x) => a + f(x), 0) / list.length;
    return `<div class="wide-table">${table([label, 'Przejazdy', 'Śr. miejsce', 'Strata s/km', 'Błędy', 'Kary łącznie'], Array.from(groups).sort((a, b) => String(a[0]).localeCompare(String(b[0]), 'pl', { numeric: true }))
      .map(([g, list]) => [show(g), list.length, num(avg(list, (x) => x.place)), num(avg(list, (x) => x.lost / x.km)), Math.round(avg(list, (x) => x.p.err ? 100 : 0)) + '%', list.reduce((a, x) => a + (x.p.err ? x.p.err.sec : 0), 0) + ' s']))}</div>`;
  }
  const ERR_NAMES = { pacholek: 'pachołek', przestrzelenie: 'przestrzelenie', obrot: 'obrót', uszkodzenie: 'uszkodzenie' };
  function analysis(match) {
    const rows = stageData(match);
    if (!rows.length) return panel('Analiza przejazdów · widzisz ją tylko Ty', none('Dane pojawią się po pierwszym zamkniętym meldunku.'), true);
    // Rajd to jeden wiersz; próby albo odcinki specjalne dopiero po rozwinięciu.
    const rallies = new Map();
    rows.forEach((x) => { if (!rallies.has(x.l.k)) rallies.set(x.l.k, []); rallies.get(x.l.k).push(x); });
    const cells = (list) => list.map((c) => `<span>${c}</span>`).join('');
    const stageList = (list) => `<div class="wide-table">${table([unit(list[0].l.type) === 'OS' ? 'OS' : 'Próba', 'Trasa', 'Nawierzchnia', 'Pogoda', 'Nast.', 'Opony', 'Czas', 'Strata', 'Msc', 'Błąd'],
      list.slice().sort((a, b) => a.n - b.n).map((x) => [x.n + 1, x.t.route, x.t.surface, x.t.weather, attName(x.aggr), `${tyreLabel(x.l.tyre)} ${num(x.p.tyreState)}%`,
        `<span class="t">${fmt(x.p.time)}</span>`, `<span class="t">${x.lost ? gap(x.lost) : '—'}</span>`, x.place + '/30', x.p.err ? `${ERR_NAMES[x.p.err.type]} +${x.p.err.sec} s` : '—']))}</div>`;
    const all = `<div class="runs"><div class="run-head">${cells(['Kiedy', 'Rajd', 'Kierowca', 'Auto', 'Miejsce', 'Czas', 'Błędy'])}</div>${Array.from(rallies.values()).slice(0, 100).map((list) => {
      const l = list[0].l, key = 'run-' + l.k, errors = list.filter((x) => x.p.err).length;
      return `<details class="run" data-k="${key}"${opened.has(key) ? ' open' : ''}><summary>${cells([list[0].at ? when(list[0].at) : '—', `<strong>${esc(l.name)}</strong> <small>${TYPES[l.type].label}</small>`, esc(drv(l.driver).name), esc(carName(l.car)), l.place + '/30', `<span class="t">${fmt(l.total)}</span>`, errors || '—'])}</summary>
        <p>${link('rally', 'p' + l.k, 'Wyniki rajdu')} · ciśnienie ${l.pressure ? num(l.pressure) + ' bar' : '—'} · ${crewLabel(l.crewPilot)}</p>${stageList(list)}</details>`;
    }).join('')}</div>`;
    return panel('Analiza przejazdów · widzisz ją tylko Ty', `<h3 class="sub">Według nastawienia</h3>${summary('Nastawienie', rows, (x) => x.aggr, attName)}
      <h3 class="sub">Według nawierzchni</h3>${summary('Nawierzchnia', rows, (x) => x.t.surface)}
      <h3 class="sub">Według opon</h3>${summary('Opony', rows, (x) => tyreLabel(x.l.tyre))}
      <h3 class="sub">Rajdy${rallies.size > 100 ? ' (100 najnowszych)' : ''}</h3>${all}`, true);
  }

  // ---- odprawy
  const INTRO = [
    ['Co to jest KJS', 'Konkursowa jazda samochodem: 6 prób po 1,7 km. Startuje 30 załóg, co 30 sekund. Kolejne próby ruszają co 30 minut. KJS odbywa się co godzinę.'],
    ['Jak się zapisać', 'Na Pulpicie w „Nadchodzące rajdy” kliknij Zapisz. Samo zgłoszenie wystarcza: kierowca pojedzie, nawet gdy nic więcej nie ustawisz.'],
    ['Koszty', 'Wpisowe 300PLN, paliwo, opony i dojazd po 100PLN, do tego wynajem auta (cena w szczegółach auta). KJS nie daje nagród pieniężnych.'],
    ['Nastawienie', 'Pięć stopni, od wolno do flat out: Zachowawczo, Spokojnie, Równo, Atak, Flat out. Od licencji B skala ma 10 stopni. Im bliżej flat out, tym większa stawka i większe ryzyko. Ile dokładnie, sprawdzisz tylko na trasie. Ustawisz je przed rajdem na każdą próbę i możesz zmieniać przed każdą nieprzejechaną.'],
    ['Opony i warunki', 'Wybierasz letnie albo zimowe; zużywają się z każdym kilometrem. Które i kiedy się opłaca, pokażą Twoje dane.'],
    ['W trakcie rajdu', 'Wyniki załóg pojawiają się, gdy dojeżdżają do mety. Na stronie rajdu masz telemetrię, klasyfikacje i listę startową. Przycisk „Przewiń (test)” skraca czekanie.'],
    ['Cel', `Przejedź ${LICENCE_KM} km, czyli 6 KJS-ów, zalicz badania i egzamin, a dostaniesz licencję A. Debiutant zwykle kończy blisko końca stawki: slow is smooth, smooth is fast.`]
  ];
  // sceny fabularne, które wskakują nad Pulpit
  const slide = (art, head, text, opts) => ({ art, head, text, opts });
  const holder = (n) => S.drivers.find((d, i) => licenceLevel(i) >= n);
  const card = (n, text) => slide('licence', `Licencja ${LIC_NAMES[n]} w kieszeni`, text(holder(n)), { name: holder(n).name, cls: n > 2 ? LIC_NAMES[n].slice(0, 5) + '.' : LIC_NAMES[n] });
  const rallyFacts = (type) => { const t = TYPES[type]; return `${t.stages.length} odcinków po ${t.stages[0].km} km, start co ${t.every} godz. Zwycięzca bierze ${zl(t.prizes[0])}, koszt startu od ${zl(t.items.reduce((a, x) => a + x[1], 0))}.`; };
  const SCENES = [
    { id: 'intro', when: () => introNeeded(), chapter: 'Rozdział 1 · Dzień pierwszy', cta: 'ROZUMIEM, ZAPISUJĘ SIĘ', slides: () => [
      slide('garage', 'Chcę być rajdowcem', `${drv(0).name}, ${S.city} śpi, a w garażu pali się jedna lampa. Masz 10 000PLN oszczędności, auto pożyczone od kolegi i żadnego doświadczenia. Od tej nocy to się zmienia.`),
      slide('stage', 'Co to jest KJS', 'Konkursowa jazda samochodem: 6 prób po 1,7 km między pachołkami. Startuje 30 załóg, co 30 sekund. Kolejne próby ruszają co 30 minut, a KJS odbywa się co godzinę.'),
      slide('signup', 'Jak się zapisać', 'Na Pulpicie w „Nadchodzące rajdy” kliknij Zapisz. Samo zgłoszenie wystarcza: kierowca pojedzie, nawet gdy nic więcej nie ustawisz.'),
      slide('money', 'Każdy start kosztuje', 'Wpisowe 300PLN, paliwo, opony i dojazd po 100PLN, do tego wynajem auta (cena w szczegółach auta). KJS nie daje nagród pieniężnych.', { sum: '10 000', label: 'PLN NA START' }),
      slide('dial', 'Nastawienie', 'Pięć stopni: Zachowawczo, Spokojnie, Równo, Atak, Flat out. Od licencji B skala ma 10 stopni. Im bliżej flat out, tym większa stawka i większe ryzyko. Ile dokładnie, sprawdzisz tylko na trasie. Możesz je zmieniać przed każdą nieprzejechaną próbą.'),
      slide('tyres', 'Opony i warunki', 'Letnie albo zimowe. Zużywają się z każdym kilometrem. Które i kiedy się opłaca, pokażą Twoje dane.'),
      slide('telemetry', 'W trakcie rajdu', 'Wyniki załóg pojawiają się, gdy dojeżdżają do mety. Na stronie rajdu masz telemetrię, klasyfikacje i listę startową. Przycisk „Przewiń (test)” skraca czekanie.'),
      slide('flag', 'Twój cel: licencja A', `Przejedź ${LICENCE_KM} km, czyli 6 KJS-ów, zalicz badania i egzamin. Debiutant zwykle kończy blisko końca stawki: slow is smooth, smooth is fast.`, { place: `${LICENCE_KM} km`, label: 'DO LICENCJI A' })
    ] },
    { id: 'finish1', when: () => S.log.length > 0 && !licensed(0), chapter: 'Rozdział 1 · Pierwsza meta', cta: 'JADĘ DALEJ', slides: () => {
      const l = S.log[0];
      return [
        slide('flag', 'Dojechałeś do mety!', `${l.name}: miejsce ${l.place} na 30. Wielu się to za pierwszym razem nie udaje.`, { place: `${l.place}.`, label: 'MIEJSCE' }),
        slide('telemetry', 'Teraz analiza', 'W podsumowaniu rajdu czekają punkty rozwoju. W telemetrii i na karcie kierowcy zobaczysz, gdzie uciekał czas.')
      ];
    } },
    { id: 'licA', when: () => licensed(0), chapter: 'Rozdział 2 · Garaż', cta: 'ROZUMIEM, CO DALEJ?', slides: () => [
      card(1, (d) => `Brawo! ${d.name} ma za sobą ${num(d.km)} km i pierwszą licencję. Rajdy wciągnęły na dobre.`),
      slide('stage', 'Nowe imprezy', `SKJS: 8 prób po 2,5 km. Rajdy okręgowe: ${rallyFacts('A')} Do obu potrzebne jest własne auto.`),
      slide('money', 'Kredyt od banku i rodziców', `Kredyt ${zl(LOAN)} i ${zl(PARENTS)} od rodziców. Czas przestać jeździć pożyczonym.`, { sum: `+${(LOAN + PARENTS).toLocaleString('pl-PL', { useGrouping: 'always' })}`, label: 'PLN DO WZIĘCIA' }),
      slide('shop', 'Giełda aut', 'Własna rajdówka czeka na giełdzie, jeśli Cię stać. Auto nie może być w dwóch miejscach naraz.'),
      slide('pilot', 'Prawy fotel', 'Wybierasz jednego z trzech pilotów. Ktoś, kto czyta trasę, zanim ją zobaczysz.'),
      slide('team', 'To już zespół', 'Do zespołu może dołączyć drugi kierowca. Będziesz prowadzić dwóch naraz, a pieniądze są jedne: nagrody bierze tylko pierwsza dziesiątka rajdu okręgowego.')
    ] },
    { id: 'licB', when: () => !!holder(2), chapter: 'Rozdział 3 · Kraj', cta: 'JEDZIEMY', slides: () => [
      card(2, (d) => `${d.name} przestaje być chłopakiem z okręgówki. Od dziś patrzy na was cały kraj.`),
      slide('stage', 'Rajdy krajowe', rallyFacts('B')),
      slide('dial', 'Dziesięć stopni nastawienia', 'Między Równo a Atak pojawiają się półtony. Kto lepiej czyta własne dane, ten znajdzie swój stopień.')
    ] },
    { id: 'licK', when: () => !!holder(3), chapter: 'Rozdział 4 · Kontynent', cta: 'JEDZIEMY', slides: () => [
      card(3, (d) => `${d.name} rusza za granicę. Inne drogi, inni rywale, inne rachunki.`),
      slide('stage', 'Rajdy kontynentalne', rallyFacts('C'))
    ] },
    { id: 'licW', when: () => !!holder(4), chapter: 'Rozdział 5 · Świat', cta: 'PO TYTUŁ', slides: () => [
      card(4, (d) => `Od pożyczonego auta w mieście ${S.city} do najwyższej licencji. ${d.name} dotarł na szczyt drabiny.`),
      slide('world', 'Rajdy światowe', rallyFacts('W'))
    ] }
  ];
  let scStep = 0, scId = null, scShown = '';
  const introNeeded = () => !S.seen.intro && !S.log.length && !S.entries.length;
  const scene = () => SCENES.find((x) => !S.seen[x.id] && x.when());
  function story() {
    const sc = scene();
    if (!sc) return '';
    if (scId !== sc.id) { scId = sc.id; scStep = 0; }
    const all = sc.slides(), x = all[scStep], last = scStep === all.length - 1, key = `${sc.id}:${scStep}`, fresh = key !== scShown;
    scShown = key;
    return `<div class="story${fresh ? ' enter' : ''}" role="dialog" aria-modal="true" aria-label="Odprawa: ${esc(x.head)}"><article>
      <header><span>${sc.chapter}</span><button class="link" data-act="ack" data-val="${sc.id}">Pomiń</button></header>
      <figure>${STORY_ART(x.art, x.opts)}</figure>
      <div class="say"><h2>${esc(x.head)}</h2><p>${esc(x.text)}</p></div>
      <footer>${scStep ? btn('scene', scStep - 1, '‹ Wstecz') : '<span></span>'}
        <ol aria-label="Krok ${scStep + 1} z ${all.length}">${all.map((_, i) => `<li class="${i === scStep ? 'on' : i < scStep ? 'done' : ''}"></li>`).join('')}</ol>
        ${last ? `<button class="main" data-act="ack" data-val="${sc.id}">${sc.cta}</button>` : `<button class="main" data-act="scene" data-val="${scStep + 1}">Dalej ›</button>`}</footer>
    </article></div>`;
  }
  // Stare zapisy: nie odtwarzamy odpraw, które gracz ma już za sobą.
  function seenFromSave() {
    const top = Math.max(0, ...S.drivers.map((d, i) => licenceLevel(i)));
    return { intro: !!S.seenIntro || S.log.length > 0, finish1: S.log.length > 0,
      licA: !!S.seenLicence || (licensed(0) && (S.drivers.length > 1 || !!S.pilot)), licB: top >= 2, licK: top >= 3, licW: top >= 4 };
  }

  if (S && !S.seen) S.seen = seenFromSave();

  // ---- pojazdy: klucz 'own:<id>' to auto naszego zespołu, 'bot:<nr>' to auto rywala
  const km1 = (v) => v.toLocaleString('pl-PL') + ' km';
  function vehicle(key) {
    const [kind, id] = key.split(':');
    if (kind === 'bot') {
      const v = F.botVehicle(Number(id)), name = F.botName(Number(id));
      return Object.assign(v, { key, team: F.profile(Number(id), name).team, idx: Number(id), cage: true });
    }
    const c = carById(id) || MARKET.find((m) => m.key === id) || rentalOf(id), market = MARKET.find((m) => m.key === id);
    return { key, id, name: c.name, rok: c.rok, odo: c.odo, engine: market ? market.engine : F.ENGINES[c.name], kjs: F.classOf(id, 'KJS'), cyc: F.classOf(id, 'A'), team: S.team, car: carById(id), cage: !!market };
  }
  const vehLink = (key) => !key ? '—' : `<button class="link" data-act="vehicle" data-val="${key}">${esc(vehicle(key).name)}</button>`;
  const specLine = (v) => `${v.rok} · ${v.engine} · ${km1(v.odo)}`;
  // Nazwiska ze starych zapisów mogą nie mieć już auta w stawce.
  const carKeyOf = (name) => ownDriver(name) >= 0 ? 'own:' + S.cars[S.cars.length - 1].id : botIndex(name) >= 0 ? 'bot:' + botIndex(name) : null;
  const botIds = () => ['KJS', 'B', 'C', 'W'].flatMap((t) => Array.from({ length: 29 }, (_, i) => F.baseOf(t) + i));
  const allVehicles = () => S.cars.map((c) => 'own:' + c.id).concat(botIds().map((i) => 'bot:' + i));

  function vehicleCard(key) {
    const v = vehicle(key), own = v.car, [brand, ...model] = v.name.split(' ');
    const { people } = knowledge();
    const history = v.idx != null ? historyOf(people.find((p) => p.key === key))
      : people.filter((p) => p.me != null).flatMap(historyOf).filter((x) => x.key === key);
    history.sort((a, b) => b.r.at - a.r.at);
    const events = own ? eventsOf(own) : MARKET.some((m) => m.key === v.id) ? MARKET.find((m) => m.key === v.id).events : (CLASS_INFO.find((c) => c[0] === v.cyc) || [])[8] || [];
    const civil = v.level ? false : !v.id || events.includes('KJS');
    const allowed = v.idx != null && !v.level ? ['KJS', 'SKJS', 'A'] : events;
    const homolog = EVENT_COLS.map(([t]) => [TYPES[t].label, allowed.includes(t) ? 'dopuszczony' : '<span class="fixed">brak homologacji</span>']);
    const safety = [['Klatka bezpieczeństwa', v.cage ? 'homologowana' : 'brak'], ['Fotele', v.cage ? 'kubełkowe' : 'seryjne'], ['Pasy', v.cage ? 'czteropunktowe' : 'seryjne'], ['Gaśnica', v.cage ? 'w kabinie' : 'samochodowa']];
    const parts = CAR_PARTS.map(([group, list]) => `<div>${table([group, 'Sprzęt'], list.map(([a, b]) => [a, !civil ? (a === 'Ilość paliwa' || a === 'Koło zapasowe' ? 'wg strategii zespołu' : 'rajdowe') : b]))}</div>`).join('');
    let mine = '';
    if (own) {
      mine = row(panel('Stan · widzisz go tylko Ty', kv([['Opony letnie', num(own.tyres.summer) + '%'], ['Opony zimowe', num(own.tyres.winter) + '%'], ['Uszkodzenia dotąd', own.damages]]
        .concat(own.own ? [['Forma', 'własność zespołu']] : [['Forma', 'opcja: wynajem'], ['Koszt wynajmu', zl(own.rent) + ' za start'], ['Wynajmujący', esc(own.lender)]]))), carDefaults(own));
    }
    return backBar() + row(
      panel('Karta pojazdu', `<div class="big">${esc(v.name)}</div><p>${teamLink(v.team)}</p>` + kv([['Marka', esc(brand)], ['Model', esc(model.join(' '))], ['Rocznik', v.rok], ['Przebieg', km1(v.odo)], ['Silnik', v.engine], v.level || v.kjs === v.cyc ? ['Klasa', v.cyc] : ['Klasa (KJS i SKJS / okręgowe)', `${v.kjs} / ${v.cyc}`]])),
      panel('Klatka i bezpieczeństwo', kv(safety) + '<h3 class="sub">Homologacja</h3>' + table(['Rajdy', 'Status'], homolog))) +
      mine + row(panel('Sprzęt', `<div class="skills">${parts}</div>`, true), panel('Historia startów', historyTable(history, true), true)) +
      (own ? analysis((l) => l.car === v.id) : '');
  }

  // ---- klasyfikacje i telemetria
  const gap = (sec) => '+' + fmt(sec);
  const behind = (x, lead) => gap((cs(x) - cs(lead)) / 100);
  const classTable = (rows) => `<table class="times"><tr><th>M</th><th>Kierowca</th><th>Czas</th><th>Strata</th></tr>${rows.map((x, i) => `<tr class="${x.me ? 'me' : ''}"><td>${i + 1}</td><td>${riderLink(x.name)}</td><td class="t">${fmt(x.total)}</td><td class="t">${i ? behind(x.total, rows[0].total) : ''}</td></tr>`).join('')}</table>`;
  // Dane załogi: bot ze stawki albo nasz kierowca.
  function crewOf(ctx) {
    const bots = F.field(ctx.type, ctx.seed);
    return (idx) => {
      if (idx < 29) return Object.assign({ key: 'bot:' + (F.baseOf(ctx.type) + idx) }, bots[idx]);
      const car = carById(ctx.car) || { name: carName(ctx.car) };
      return { key: 'own:' + ctx.car, car: car.name, klasa: F.classOf(ctx.car, ctx.type), tyre: ctx.tyre === 'winter' ? 'zimowe' : 'letnie', state: ctx.state, compound: F.official(ctx.type) ? 'średnia' : 'drogowa' };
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
    return `<div class="wide-table comments">${table(['M', 'Nr', 'Kierowca', 'Klasa', 'Auto', 'Opony', 'Mieszanka', 'Na mecie', 'Czas', 'Strata', 'Komentarz', 'Strata na zdarzeniu'], rows.map((x, i) => {
      const c = x.crew, who = riderLink(x.name);
      return [i + 1, numbers[x.idx] + 1, who, c.klasa, vehLink(c.key), `${c.tyre} ${Math.round(x.me && x.state != null ? x.state : c.state)}%`, c.compound, metaAt ? clock(metaAt(x)) : '—', `<span class="t">${fmt(x.total)}</span>`, `<span class="t">${i ? behind(x.total, rows[0].total) : ''}</span>`, x.said, x.err ? `<span class="t lost">${incident(x.err)}</span>` : '—'];
    }))}</div>`;
  }

  let curType = 'KJS';
  function chart(title, values, label, max, sel, act, mode) {
    const n = values.length || 1, slots = Math.max(6, n), step = 320 / slots;
    const bars = values.map((v, i) => { const h = Math.max(2, v / (max || 1) * 90); return `<rect x="${i * step + 6}" y="${110 - h}" width="${step - 12}" height="${h}" fill="${sel === i ? '#ffb000' : '#5fd38d'}"/><text x="${i * step + step / 2}" y="${104 - h}">${label(v)}</text><text x="${i * step + step / 2}" y="125">${unitShort(curType)}${i + 1}</text>`; }).join('');
    return `<figure><figcaption><span>${title}</span><span>${btn(act, 'place', 'Miejsce', mode === 'place')}${btn(act, 'gap', 'Strata [s]', mode === 'gap')}</span></figcaption><svg viewBox="0 0 320 130" role="img" aria-label="${title}">${[20, 50, 80, 110].map((y) => `<line x1="0" x2="320" y1="${y}" y2="${y}"/>`).join('')}${bars}</svg></figure>`;
  }
  function telemetry(type, me, bots, n, i, name, said, arrived, side, ctx) {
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
    curType = type;
    const done = Array.from({ length: n }, (_, k) => k);
    return `<div class="tele"><div class="tele-head"><span>TELEMETRIA · ${unit(type).toUpperCase()} ${i + 1} · ${num(st.km)} km</span><span>${esc(name)}</span></div>
      <div class="cells">${cell('CZAS', fmt(p.time))}${cell('MSC ' + unitShort(type), place + '/' + rows.length)}${cell('STRATA', behind(p.time, rows[0].total))}${cell('ŚR. PRĘDKOŚĆ', num(st.km / p.time * 3600) + ' km/h')}${cell('KARA', p.err ? '+' + p.err.sec + ' s' : '0 s')}${p.aggr ? cell('NASTAWIENIE', attName(p.aggr)) : ''}${p.tyreState != null ? cell('OPONY', num(p.tyreState) + '%') : ''}${cell('MSC GEN', placeIn(genAt(i)) + '/' + genAt(i).length)}</div>
      <div class="used"><small>UŻYTA STRATEGIA · ${unit(type).toUpperCase()} ${i + 1}</small><b>${usedStrategy(ctx, p)}</b></div>
      <div class="charts">${graph(isPr(type) ? 'PRÓBY' : 'ODCINKI', done.map(stageAt), chartOs, 'chartOs')}${graph('GENERALKA', done.map(genAt), chartGen, 'chartGen')}</div>
      <p class="radio">KOMENTARZ NA MECIE: „${said}”${p.err ? ` <span class="lost">${incident(p.err)}</span>` : ''}</p>${side}</div>`;
  }
  const tabbar = (items, current, act) => `<div class="tabs">${items.map(([k, v]) => btn(act, k, v, k === current)).join('')}</div>`;
  // Jedna zakładka rajdu: telemetria, klasyfikacja odcinka albo generalna.
  // ctx.start to godzina startu: wyniki pojawiają się, gdy załoga dojeżdża do mety próby.
  function stagesView(view, ctx, me, bots, name, side = '') {
    const type = ctx.type, total = TYPES[type].stages.length, slots = F.slots(ctx.seed), now = Date.now();
    const timeOf = (idx, k) => idx === 29 ? me[k].time : bots[idx].times[k];
    const finishOf = (idx, k) => crewStart(ctx, slots[idx], k) + timeOf(idx, k) * 1000;
    const arrived = (idx, k) => !ctx.start || now >= finishOf(idx, k);
    const n = me ? me.filter((_, k) => arrived(29, k)).length : 0;
    const begun = TYPES[type].stages.filter((_, k) => !ctx.start || now >= stageStart(type, ctx.start, k)).length;
    const i = Math.min(stageSel != null ? stageSel : Math.max(0, begun - 1), total - 1);
    const picker = `<div class="btns">${TYPES[type].stages.map((_, k) => btn('stage', k, `${unit(type)} ${k + 1}`, k === i)).join('')}</div>`;
    const box = (title, text) => `<div class="tele"><div class="tele-head"><span>${title}</span><span>${name ? esc(name) : ''}</span></div><p class="big">${text}</p>${side}</div>`;
    if (i >= begun) {
      const text = `Pierwsza załoga rusza o ${clock(stageStart(type, ctx.start, i))}.`;
      return picker + (view === 'tele' ? box(`${unit(type).toUpperCase()} ${i + 1}`, text) : none(text));
    }
    const all = commented(ctx, me, bots, i, name), rows = all.filter((x) => arrived(x.idx, i)), ours = all.find((x) => x.me);
    if (view === 'tele') {
      if (arrived(29, i)) return picker + telemetry(type, me, bots, n, i, name, ours.said, arrived, side, ctx);
      const go = crewStart(ctx, slots[29], i);
      return picker + box(`${unit(type).toUpperCase()} ${i + 1} · NR ${slots[29] + 1}`, now < go ? 'Start załogi o ' + clock(go) : 'Na trasie ' + running(go));
    }
    const crews = all.length, waiting = ctx.start ? all.filter((x) => now < crewStart(ctx, slots[x.idx], i)).length : 0;
    const state = rows.length < crews ? `<p>Na mecie ${rows.length}/${crews} · na trasie ${crews - rows.length - waiting} · czeka na start ${waiting}</p>` : '';
    const list = view === 'gen' ? general(me, bots, i + 1, name).filter((x) => arrived(x.idx, i)) : rows;
    const content = !list.length ? none('Nikt jeszcze nie dojechał.') : view === 'gen' ? classTable(list) : stageTable(list, slots, ctx.start ? (x) => finishOf(x.idx, i) : null);
    return picker + `<h3 class="sub">${view === 'gen' ? 'Generalna po ' + unitAfter(type) : 'Klasyfikacja odcinka · ' + unit(type)} ${i + 1}</h3>${state}${content}`;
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
    const aggr = levels(i).map((a) => b('aggr', a, attName(a), snap(i, s.aggr) === a)).join('');
    // Opony i ciśnienie należą do auta i konkretnego startu, nie do kierowcy.
    const wheels = entry ? `<strong>Opony na ten start</strong><div class="btns">${tyres}</div><strong>Ciśnienie</strong>${press}` : '';
    return panel(title, `${wheels}<strong>Pilot</strong>${pilot}
      <strong>Nastawienie</strong><div class="btns att">${aggr}</div><p>${experienceAt(i, s.aggr)} ${nextLevel(i)}</p>`, true);
  }

  // ---- ustawienia auta
  const carSetup = (car) => car.setup || { tyre: drv(0).setup.tyre || 'summer', pressure: drv(0).setup.pressure || 2.2 };
  function carDefaults(c) {
    const u = E.unlocks(licensed(0) ? 9 : drv(0).done), s = carSetup(c);
    const b = (k, v, label, on) => btn('carset', `${c.id}|${k}|${v}`, label, on);
    const press = u.pressure ? `<div class="btns">${b('press', -1, '−')}<span class="value">${num(s.pressure)} bar</span>${b('press', 1, '+')}</div>` : locked();
    return panel('Ustawienia samochodu', `<strong>Opony</strong><div class="btns">${['summer', 'winter'].map((t) => b('tyre', t, `${t === 'summer' ? 'Letnie' : 'Zimowe'} ${num(c.tyres[t])}%`, s.tyre === t)).join('')}</div>
      <strong>Ciśnienie</strong>${press}<p>Przed każdym startem możesz je zmienić w rajdzie.</p>`);
  }

  // ---- doświadczenie: km przejechane na konkretnym nastawieniu
  function experience(i) {
    const km = {};
    S.log.filter((l) => l.driver === i).forEach((l) => (l.stages || []).forEach((p, k) => {
      const a = p.aggr || l.aggr;
      km[a] = (km[a] || 0) + TYPES[l.type].stages[k].km;
    }));
    return km;
  }
  // Kilometry przypisane do stopni, które kierowca ma dziś na skali.
  function experienceBy(i) {
    const out = {};
    Object.entries(experience(i)).forEach(([v, km]) => { const a = snap(i, Number(v)); out[a] = (out[a] || 0) + km; });
    return out;
  }
  const experienceAt = (i, a) => `Doświadczenie na „${attName(snap(i, a))}”: ${num(experienceBy(i)[snap(i, a)] || 0)} km.`;
  function experienceMain(i) {
    const top = Object.entries(experienceBy(i)).sort((a, b) => b[1] - a[1])[0];
    return top ? `${num(top[1])} km · ${attName(Number(top[0]))}` : '—';
  }
  function experiencePanel(i) {
    const km = experienceBy(i);
    return panel('Doświadczenie · km na nastawieniu', table(['Nastawienie', 'Przejechane'], levels(i).map((a) => [attName(a), num(km[a] || 0) + ' km'])) + none(nextLevel(i)));
  }

  // Skala nastawienia: od wolno do flat out. W zapisie zostaje wartość dla silnika, gracz widzi nazwę.
  const ATT_NAMES = ['Spacerowo', 'Zachowawczo', 'Ostrożnie', 'Spokojnie', 'Płynnie', 'Równo', 'Żwawo', 'Atak', 'Na limicie', 'Flat out'];
  const ATT_VALUES = [2, 3, 4, 5, 6, 7, 8, 9, 10, 12];
  const nearest = (list, v) => list.reduce((best, x) => Math.abs(x - v) < Math.abs(best - v) ? x : best, list[0]);
  const attName = (v) => v ? ATT_NAMES[ATT_VALUES.indexOf(nearest(ATT_VALUES, v))] : '—';
  // Pięć stopni (co drugi z dziesięciu), a od licencji B pełna dziesiątka.
  const levels = (i) => licenceLevel(i) >= 2 ? ATT_VALUES : ATT_VALUES.filter((_, k) => k % 2 === 1);
  const snap = (i, v) => nearest(levels(i), v);
  const nextLevel = (i) => licenceLevel(i) >= 2 ? '' : 'Od licencji B skala ma 10 stopni.';

  // ---- plan na próby: można go ustawić przed rajdem i zmieniać dla każdej nieprzejechanej próby
  function planEditor(e) {
    const now = Date.now(), i = e.driver;
    const rows = TYPES[e.type].stages.map((st, k) => {
      const value = (e.setup.plan && e.setup.plan[k]) || e.setup.aggr, done = now >= myStart(e, k);
      const select = done ? `<strong>${attName(value)}</strong>` : `<select data-plan="${i}|${k}" aria-label="Nastawienie: ${unit(e.type)} ${k + 1}">${levels(i).map((a) => `<option value="${a}" ${a === snap(i, value) ? 'selected' : ''}>${attName(a)}</option>`).join('')}</select>`;
      return [`${unit(e.type)} ${k + 1}`, num(st.km) + ' km', select, done ? 'wykonana' : 'przed startem'];
    });
    return `<div class="wide-table plan-table">${table(['Odcinek', 'Długość', 'Nastawienie', 'Status'], rows)}</div>`;
  }

  // ---- warunki rajdu: trasa, nawierzchnia, pogoda
  function traits(r) {
    const rnd = E.rng((r.seed ^ 0x5eed) >>> 0), pick = (list) => list[Math.floor(rnd() * list.length)];
    rnd(); rnd();
    const d = new Date(r.at), month = d.getMonth(), winter = month === 11 || month < 2, autumn = month === 9 || month === 10 || month === 2;
    let weather = pick(winter ? ['Mróz, sucho', 'Opady śniegu', 'Deszcz', 'Mgła', 'Pochmurno', 'Odwilż'] : autumn ? ['Pochmurno', 'Deszcz', 'Mgła', 'Słonecznie', 'Silny wiatr', 'Przymrozek'] : ['Słonecznie', 'Upał', 'Pochmurno', 'Przelotny deszcz', 'Ulewa']);
    const gravel = /Żwirownia|Szutr/.test(r.name) || (r.type !== 'KJS' && rnd() < 0.35);
    const wet = /deszcz|Ulewa|Odwilż/i.test(weather);
    let surface;
    if (weather === 'Opady śniegu') surface = pick(['Śnieg świeży', 'Śnieg ubity', 'Błoto pośniegowe']);
    else if (weather === 'Mróz, sucho' || weather === 'Przymrozek') surface = pick(gravel ? ['Szuter zmarznięty', 'Śnieg ubity', 'Lód'] : ['Asfalt suchy', 'Gołoledź', 'Lód']);
    else if (gravel) surface = pick(wet ? ['Szuter mokry', 'Błoto'] : ['Szuter suchy', 'Szuter luźny', 'Szuter twardy']);
    else surface = pick(wet ? ['Asfalt mokry', 'Asfalt brudny', 'Kostka mokra'] : ['Asfalt równy', 'Asfalt dziurawy', 'Asfalt brudny', 'Płyty betonowe', 'Kostka brukowa']);
    const route = /Plac|Parking/.test(r.name) ? 'Ciasny plac' : pick(r.type === 'KJS' ? ['Ciasny plac', 'Techniczna', 'Kręta'] : ['Szybka', 'Kręta', 'Wąska i techniczna', 'Leśna', 'Górska z podjazdami', 'Zjazdy', 'Z hopami', 'Odcinek miejski', 'Tor', 'Super OS']);
    const hour = d.getHours();
    if (hour < 7 || hour >= (winter ? 16 : 20)) weather += ', noc';
    return { route, surface, weather };
  }
  const conditions = (r) => { const t = traits(r); return `<span class="chips"><span>${t.route}</span><span>${t.surface}</span><span>${t.weather}</span></span>`; };
  const conditionCells = (r) => { const t = traits(r); return `<div class="cells three">${[['TRASA', t.route], ['NAWIERZCHNIA', t.surface], ['POGODA', t.weather]].map(([a, b]) => `<div><small>${a}</small><b>${b}</b></div>`).join('')}</div>`; };

  // ---- karta zgłoszenia: kierowca, pilot, samochód, zespół
  // [grupa, [element, ustawienie seryjne]]
  const CAR_PARTS = [
    ['Zawieszenie', [['Twardość przód', 'seryjna'], ['Twardość tył', 'seryjna'], ['Prześwit', 'seryjny'], ['Stabilizatory', 'seryjne']]],
    ['Geometria', [['Zbieżność', 'fabryczna'], ['Pochylenie kół', 'fabryczne']]],
    ['Napęd', [['Przełożenia skrzyni', 'seryjne'], ['Przełożenie główne', 'seryjne'], ['Dyferencjał', 'otwarty']]],
    ['Hamulce', [['Balans przód/tył', 'fabryczny'], ['Klocki', 'seryjne'], ['Hamulec ręczny', 'linkowy']]],
    ['Silnik', [['Mapa zapłonu', 'seryjna'], ['Ogranicznik obrotów', 'seryjny'], ['Chłodzenie', 'seryjne']]],
    ['Kierownica i nadwozie', [['Przełożenie kierownicze', 'seryjne'], ['Ilość paliwa', 'pełny bak'], ['Koło zapasowe', 'w bagażniku'], ['Osłona silnika', 'brak'], ['Dodatkowe światła', 'brak']]]
  ];
  function carTab(e) {
    const car = carById(e.car), s = e.setup, u = E.unlocks(licensed(0) ? 9 : drv(0).done);
    const b = (k, v, label, on) => btn('set', `${e.driver}|${k}|${v}`, label, on, started(e));
    const press = u.pressure ? `<div class="btns">${b('press', -1, '−')}<span class="value">${num(s.pressure)} bar</span>${b('press', 1, '+')}</div>` : locked();
    const fixed = CAR_PARTS.map(([group, list]) => `<div>${table([group, 'Ustawienie'], list.map(([a, v]) => [a, `<span class="fixed">${v}</span>`]))}</div>`).join('');
    return `<p>${vehLink('own:' + car.id)} · ${specLine(vehicle('own:' + car.id))} · ${eventsOf(car).includes('KJS') ? 'auto cywilne' : 'rajdówka'}</p>
      <h3 class="sub">Do zmiany</h3><strong>Opony</strong><div class="btns">${['summer', 'winter'].map((t) => b('tyre', t, `${t === 'summer' ? 'Letnie' : 'Zimowe'} ${num(car.tyres[t])}%`, s.tyre === t)).join('')}</div>
      <strong>Ciśnienie</strong>${press}
      <h3 class="sub">Zablokowane w aucie cywilnym</h3><div class="skills">${fixed}</div>`;
  }
  function driverTab(e) {
    const i = e.driver, d = drv(i), s = e.setup;
    const all = levels(i).map((a) => btn('set', `${i}|aggr|${a}`, attName(a), snap(i, s.aggr) === a && !s.plan, started(e))).join('');
    return `<p>${riderLink(d.name)} · overall ${overallOf(i)} · ${experienceMain(i)}</p>
      <h3 class="sub">Strategia: cały rajd</h3><div class="btns att">${all}</div><p>${experienceAt(i, s.aggr)}</p>
      <h3 class="sub">Strategia na każdy odcinek</h3>${planEditor(e)}<p><small>${nextLevel(i)} Domyślne nastawienie kierowcy zmienisz na jego karcie.</small></p>`;
  }
  function pilotTab(e) {
    const i = e.driver, u = E.unlocks(licensed(i) ? 9 : drv(i).done), s = e.setup;
    const b = (v, label) => btn('set', `${i}|pilot|${v}`, label, s.pilot === v, started(e));
    let pilot = locked();
    if (i === 0 && licensed(0)) pilot = none(S.pilot ? `${esc(S.pilot)}, pełny opis trasy` : 'Wybierz pilota na Pulpicie.');
    else if (i === 0 && u.friend) pilot = `<div class="btns">${b('none', 'Bez pilota')}${u.notes ? b('notes', `${FRIEND_NAME} z opisem`) : b('friend', FRIEND_NAME)}</div>`;
    return `<h3 class="sub">Kto siedzi obok</h3>${pilot}<h3 class="sub">Zadania pilota</h3>${locked(3)}`;
  }
  function teamTab(e) {
    const car = carById(e.car), cost = costItems(e.driver, e.type, car), prizes = TYPES[e.type].prizes;
    return `<p>${teamLink(S.team)} · w kasie ${zl(S.money)}</p>
      ${kv([['Załoga', riderLink(drv(e.driver).name) + (e.setup.pilot === 'none' ? '' : ' + pilot')], ['Auto', vehLink('own:' + car.id)], ['Nagrody', prizes.length ? `1. ${zl(prizes[0])}, 2. ${zl(prizes[1])}, 3. ${zl(prizes[2])}, 4–10. ${zl(prizes[3])}` : 'brak']])}
      <h3 class="sub">Koszt startu (opłacony)</h3>${table(['Pozycja', 'Kwota'], cost.map(([a, x]) => [a, zl(x)]).concat([['<strong>razem</strong>', `<strong>${zl(cost.reduce((a, x) => a + x[1], 0))}</strong>`]]))}
      <h3 class="sub">Serwis i mechanicy</h3>${locked(2)}`;
  }
  function entryCard(e) {
    const tabs = [['driver', 'Kierowca'], ['pilot', 'Pilot'], ['car', 'Samochód'], ['team', 'Zespół']];
    const body = { driver: driverTab, pilot: pilotTab, car: carTab, team: teamTab }[etab](e);
    return `<p><small>Możesz nic nie zmieniać: samo zgłoszenie wystarcza.</small></p>${tabbar(tabs, etab, 'etab')}${body}`;
  }

  // ---- nastawienie między próbami
  function attitude(e, me) {
    // Zmiana dotyczy prób, na które załoga jeszcze nie ruszyła.
    const n = me.findIndex((_, k) => Date.now() < myStart(e, k));
    if (n < 0) return '';
    const now = snap(e.driver, me[n].aggr);
    const buttons = levels(e.driver).map((a) => btn('attitude', `${e.driver}|${a}`, attName(a), now === a)).join('');
    return `<div class="strategy"><div class="tele-head"><span>STRATEGIA · NASTAWIENIE OD ${unitGen(e.type).toUpperCase()} ${n + 1}</span></div>
      <p class="odds">${experienceAt(e.driver, now)}</p>
      <p><small>Jedno kliknięcie ustawia całą resztę rajdu; niżej zmienisz każdy odcinek osobno.</small></p><div class="btns att">${buttons}</div>${planEditor(e)}<p><small>${nextLevel(e.driver)}</small></p></div>`;
  }

  // ---- rajd na żywo
  function raceHead(e) {
    const total = TYPES[e.type].stages.length, n = revealed(e), me = run(e), name = drv(e.driver).name;
    const skip = `<button data-act="skip" data-val="${e.driver}">PRZEWIŃ (test)</button>`;
    if (finished(e)) {
      const all = general(me, fieldOf(e), total, name), p = placeIn(all);
      return `<div class="big">Meta. ${p}/30</div><p>${kierowca(e.driver)}: ${fmt(all[p - 1].total)} · zwycięzca ${esc(all[0].name)} ${fmt(all[0].total)}</p><button class="main" data-act="close" data-val="${e.driver}">PODSUMOWANIE RAJDU</button>`;
    }
    if (n === total) return `<p><strong>${kierowca(e.driver)} na mecie rajdu.</strong> Czekamy, aż dojedzie reszta stawki.</p>${skip}`;
    const go = myStart(e, n), when_ = !started(e) ? `Start rajdu ${when(e.at)}.` : '';
    return `<p><strong>${kierowca(e.driver)} · nr ${F.slots(e.seed)[29] + 1}.</strong> ${when_} ${Date.now() < go ? `${unit(e.type)} ${n + 1}: start o ${clock(go)}.` : `Na trasie ${unitGen(e.type)} ${n + 1}.`}</p>${skip}`;
  }

  // ---- lista rajdów
  const ownEntry = (r) => S.entries.find((e) => e.type === r.type && e.at === r.at);
  const rallyTable = (rows) => `<div class="rallies">${table(['Start', 'Rajd', 'Warunki', 'Koszt', 'Załoga'], rows)}</div>`;
  const startCell = (main, at) => `<b class="clk">${main}</b><small>${when(at)}</small>`;
  const nameCell = (type, val, name) => `<span class="badge b-${type}">${TYPES[type].label}</span>${link('rally', val, name)}`;
  function entryRow(e) {
    return [startCell(finished(e) ? 'META' : started(e) ? 'trwa' : timer(e.start), e.at), nameCell(e.type, e.type + '@' + e.at, esc(e.name)), conditions(e), e.cost ? costBox('list-' + e.type + '@' + e.at, e.cost) : '—', `<strong>${esc(drv(e.driver).name)}</strong>`];
  }
  function rallyRow(r) {
    const c = TYPES[r.type], e = ownEntry(r);
    if (e) return entryRow(e);
    const why = blocker(who, r), items = costItems(who, r.type, freeCar(r.type, r.at) || (c.lic ? null : S.cars[0]));
    return [startCell(timer(r.at), r.at), nameCell(r.type, r.id, r.name), conditions(r), costBox('list-' + r.id, items), why ? `<small>${why}</small>` : btn('enter', r.id, 'Zapisz')];
  }
  function upcoming(n, type) {
    const list = schedule(Date.now(), Date.now() + 24 * HOUR).filter((r) => type === 'ALL' || r.type === type);
    return rallyTable(list.slice(0, n).map(rallyRow));
  }
  const upcomingPanel = () => panel('Nadchodzące rajdy', `<div class="btns">${btn('mine', 0, 'Wszystkie', !mine)}${btn('mine', 1, 'Zgłoszenia zespołu', mine)}</div>` +
    (!mine ? `<div class="btns">${S.drivers.map((d, i) => btn('who', i, 'Zapisuję: ' + esc(d.name), who === i)).join('')}</div>` + upcoming(10, 'ALL') : S.entries.length ? rallyTable(S.entries.map(entryRow)) : none('Żaden kierowca nie jest zapisany.')), true, 'RAJDY');

  function archive() {
    const own = S.log.map((l, i) => ({ at: l.at || 0, type: l.type, name: l.name, id: 'p' + i, l }));
    const past = recent().filter((r) => !ownEntry(r) && !own.some((o) => o.at === r.at && o.type === r.type));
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
  function startList(r, ours = S.entries.filter((e) => e.type === r.type && e.at === r.at)) {
    const crew = F.field(r.type, r.seed), bots = fieldOf(r);
    const closed = Date.now() >= r.at || ours.some(started), slots = F.slots(r.seed);
    const from = ours.length ? ours[0].start : r.at;
    const list = crew.map((c, i) => ({ name: bots[i].name, c: Object.assign({ key: 'bot:' + (F.baseOf(r.type) + i) }, c), at: r.at - c.lead, slot: slots[i] }))
      .filter((x) => closed || x.at <= Date.now())
      .concat(ours.map((e) => ({ name: drv(e.driver).name, me: true, slot: slots[29], c: crewOf({ type: e.type, seed: e.seed, car: e.car, tyre: e.setup.tyre, state: e.setup.tyreState })(29) })))
      .sort((a, b) => a.slot - b.slot);
    const rows = list.map((x) => { const p = riderInfo(x.name); return [x.slot + 1, clock(crewStart({ type: r.type, start: from }, x.slot, 0)), riderLink(x.name), teamLink(p.team), p.overall, p.rep, teamRep(p.team), km0(p.km), x.c.klasa, `${vehLink(x.c.key)}<small class="spec">${specLine(vehicle(x.c.key))}</small>`, `${x.c.tyre} ${Math.round(x.c.state)}%`, x.c.compound, x.me ? 'nasz zespół' : when(x.at)]; });
    return panel(`Lista startowa · ${list.length}/30`, rows.length ? `<div class="wide-table">${table(['Nr', 'Start PR1', 'Zawodnik', 'Zespół', 'Overall', 'Rep.', 'Rep. zespołu', 'Doświadczenie', 'Klasa', 'Auto', 'Opony', 'Mieszanka', 'Zgłoszenie'], rows)}</div>` : none('Jeszcze nikt się nie zgłosił.'), true);
  }

  function rallyDetails() {
    const back = (val, label) => `<div><button data-act="rally" data-val="${val}">‹ ${label}</button></div>`;
    const route = (type, r) => { const t = traits(r); return table([unitShort(type), 'km', 'Trasa', 'Nawierzchnia', 'Pogoda'], TYPES[type].stages.map((s, i) => [i + 1, num(s.km), t.route, t.surface, t.weather])); };
    // Jedno okno rajdu: nagłówek i zakładki obok siebie.
    const view = (title, head, items, render) => {
      const current = items.some(([k]) => k === rtab) ? rtab : items[0][0];
      return panel(title, head + tabbar(items, current, 'rtab') + render(current), true);
    };
    const LIST = ['list', 'Lista startowa'], ROUTE = ['route', 'Harmonogram'], ODC = ['odc', 'Klasyfikacja odcinka'], GEN = ['gen', 'Generalna'], TELE = ['tele', 'Telemetria i strategia'];

    if (rallySel[0] === 'p') {
      const l = S.log[Number(rallySel.slice(1))];
      if (!l) return back('arch', 'Archiwum');
      const r = { type: l.type, seed: l.seed, at: l.at || l.start || Date.now(), name: l.name };
      const ours = [{ driver: l.driver, type: l.type, seed: l.seed, car: l.car, start: l.start || r.at, setup: { tyre: l.tyre, tyreState: l.stages ? l.stages[0].tyreState : 0 } }];
      const ctx = { type: l.type, seed: l.seed, start: l.start, car: l.car, tyre: l.tyre, pressure: l.pressure, crew: l.crewPilot };
      const items = (l.stages ? [['sum', 'Podsumowanie'], GEN, ODC, TELE] : []).concat([['list', 'Lista startowa'], ROUTE]);
      return back('', 'Wszystkie rajdy') + view(`${TYPES[l.type].label} · ${esc(l.name)}: wyniki`, `<p><strong>${l.place}/30</strong> · ${kierowca(l.driver)}: ${fmt(l.total)}</p>${conditionCells(r)}`, items,
        (t) => t === 'sum' ? raceSummary(l) : t === 'list' ? startList(r, ours) : t === 'route' ? route(l.type, r) : stagesView(t, ctx, l.stages, fieldOf(l), drv(l.driver).name));
    }
    const archived = rallySel[0] === 'a';
    const [type, at] = (archived ? rallySel.slice(1) : rallySel).split('@');
    const r = rally(type, Number(at)), c = TYPES[type], title = `${c.label} · ${r.name}`;
    const all = back('', 'Wszystkie rajdy');
    if (archived) return all + view(`${title}: wyniki`, conditionCells(r), [ODC, GEN, LIST, ROUTE],
      (t) => t === 'list' ? startList(r, []) : t === 'route' ? route(type, r) : stagesView(t, { type, seed: r.seed, start: r.at }, null, fieldOf(r)));
    const e = ownEntry(r);
    if (e) {
      const me = run(e), ctx = { type, seed: e.seed, start: e.start, car: e.car, tyre: e.setup.tyre, state: e.setup.tyreState, pressure: e.setup.pressure, crew: e.setup.pilot };
      const items = started(e) ? [TELE, ODC, GEN, LIST, ROUTE] : [['prep', 'Karta zgłoszenia'], LIST, ROUTE];
      return all + view(title, raceHead(e) + conditionCells(r), items, (t) =>
        t === 'prep' ? (e.cost ? costBox('start-' + r.id, e.cost, 'Koszt startu (zapłacone): ') : '') + entryCard(e) : t === 'list' ? startList(r) : t === 'route' ? route(type, r)
          : stagesView(t, ctx, me, fieldOf(e), drv(e.driver).name, t === 'tele' ? attitude(e, me) : ''));
    }
    if (c.locked) return all + panel(title, `<div class="big clk">${timer(r.at)}</div>` + locked(3), true);
    const why = blocker(who, r), car = freeCar(type, r.at, carPick) || (c.lic ? null : S.cars[0]), items = costItems(who, type, car);
    const choice = eligible(type).filter((x) => carFree(x, type, r.at));
    const km = c.stages.reduce((a, s) => a + s.km, 0);
    const entry = () => (S.drivers.length > 1 ? driverPick() : '') +
      (choice.length > 1 ? `<div class="btns">${choice.map((x) => btn('carpick', x.id, 'Auto: ' + esc(x.name), car && car.id === x.id)).join('')}</div>` : '') +
      kv([['Start', when(r.at)], [isPr(type) ? 'Próby' : 'Odcinki', `${c.stages.length} × ${num(c.stages[0].km)} km`], ['Razem', num(km) + ' km'], ['Załóg', 30], ['Auto', car ? esc(car.name) : '—'], ['Nagrody', c.prizes.length ? `1. ${zl(c.prizes[0])}, 2. ${zl(c.prizes[1])}, 3. ${zl(c.prizes[2])}, 4–10. ${zl(c.prizes[3])}` : 'brak']]) +
      `<div class="btns">${why ? `<span class="locked">${why}</span>` : `<button class="main" data-act="enter" data-val="${r.id}">ZAPISZ: ${kierowca(who)}</button>`}</div>` +
      (items.length ? costBox('start-' + r.id, items, 'Koszt startu: ') : '');
    return all + view(title, `<div class="big clk">${timer(r.at)}</div>${conditionCells(r)}`, [['info', 'Zgłoszenie'], LIST, ROUTE],
      (t) => t === 'list' ? startList(r) : t === 'route' ? route(type, r) : entry());
  }

  function rallyPage() {
    // Konkretny rajd zajmuje cały ekran i pokazuje tylko siebie.
    if (rallySel && rallySel !== 'arch' && rallySel !== 'champ') return rallyDetails();
    const current = rallySel || '';
    const tabs = tabbar([['', 'Dostępne'], ['arch', 'Archiwum'], ['champ', 'Mistrzostwa']], current, 'rally');
    const types = [['ALL', 'Wszystkie'], ['KJS', 'KJS'], ['SKJS', 'SKJS'], ['A', 'Okręgowe'], ['B', 'Krajowe'], ['C', 'Kontynentalne'], ['W', 'Światowe']];
    const filters = `<div class="btns">${types.map(([k, v]) => btn('filter', k, v, filter === k)).join('')}</div>`;
    const pick = `<div class="btns">${S.drivers.map((d, i) => btn('who', i, 'Zapisuję: ' + esc(d.name), who === i)).join('')}</div>`;
    const body = current === 'champ' ? championships() : current === 'arch' ? filters + archive()
      : panel('Dostępne rajdy', `<div class="toolbar">${filters}${pick}</div>` + upcoming(30, filter), true);
    return `<div class="col">${tabs}${body}</div>`;
  }

  // ---- baza wiedzy: wszystko, co się dzieje w grze
  const plain = (t) => String(t).toLowerCase().replace(/ł/g, 'l').normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  // Zakończone rajdy: z ostatnich 24 godzin i nasze starty.
  function completed() {
    const own = S.log.map((l, i) => ({ id: 'p' + i, type: l.type, name: l.name, at: l.at || 0, seed: l.seed, l }));
    const past = recent()
      .filter((r) => Date.now() >= r.at + duration(r.type) && !ownEntry(r) && !own.some((o) => o.at === r.at && o.type === r.type))
      .map((r) => Object.assign({}, r, { id: 'a' + r.id }));
    return own.concat(past).sort((a, b) => b.at - a.at).map((r) => {
      const bots = fieldOf(r), total = TYPES[r.type].stages.length;
      const rows = general(null, bots, total);
      if (r.l) { rows.push({ name: drv(r.l.driver).name, total: r.l.total, me: true }); rows.sort((a, b) => a.total - b.total); }
      return Object.assign(r, { rows });
    });
  }
  // Kierowcy i auta z wynikami policzonymi z zakończonych rajdów.
  function knowledge() {
    const done = completed(), people = new Map();
    const person = (name, me) => {
      if (!people.has(name)) { const key = carKeyOf(name); people.set(name, { name, key, car: key ? vehicle(key).name : '—', me, results: [] }); }
      return people.get(name);
    };
    S.drivers.forEach((d, i) => person(d.name, i));
    botIds().forEach((i) => person(F.botName(i), null));
    done.forEach((r) => r.rows.forEach((x, k) => person(x.name, null).results.push({ r, place: k + 1, total: x.total })));
    return { done, people: Array.from(people.values()) };
  }
  const best = (p) => p.results.length ? Math.min(...p.results.map((x) => x.place)) : null;
  const wins = (p) => p.results.filter((x) => x.place === 1).length;
  const podiums = (p) => p.results.filter((x) => x.place <= 3).length;

  // Po nazwisku, choć najpierw stoi imię.
  const surname = (name) => { const parts = String(name).split(' '); return parts[parts.length - 1] + ' ' + name; };
  const riderLicence = (name) => { const i = ownDriver(name); if (i >= 0) return LIC_NAMES[licenceLevel(i)]; const n = botIndex(name); return n >= 300 ? 'Światowa' : n >= 200 ? 'Kontynentalna' : n >= 100 ? 'B' : 'A'; };
  const mainChamps = (p) => ['W', 'C', 'B', 'A', 'SKJS', 'KJS'].filter((t) => p.results.some((x) => x.r.type === t)).slice(0, 2).map((t) => CHAMPS.find((c) => c[0] === t)[1].replace('Mistrzostwa ', '')).join(', ');
  // Każdy wiersz: komórki, klucze do sortowania i ewentualne przejście po kliknięciu.
  function sortable(head, rows, first) {
    if (!rows.length) return none('Nic nie pasuje do wyszukiwania.');
    const [col, dir] = dbSort[dbTab] || first;
    const sorted = rows.slice().sort((a, b) => { const x = a.k[col], y = b.k[col]; return dir * (typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'pl')); });
    const th = head.map((h, i) => `<th aria-sort="${i !== col ? 'none' : dir > 0 ? 'ascending' : 'descending'}"><button class="sort" data-act="sort" data-val="${i}:${i === col ? -dir : 1}">${h}${i === col ? (dir > 0 ? ' ▲' : ' ▼') : ''}</button></th>`).join('');
    return `<div class="wide-table"><table class="journal"><tr>${th}</tr>${sorted.slice(0, 200).map((r) => `<tr${r.act ? ` data-act="${r.act}" data-val="${r.val}"` : ''}>${r.c.map((v) => `<td>${v}</td>`).join('')}</tr>`).join('')}</table></div>` + (rows.length > 200 ? none(`Pokazuję 200 z ${rows.length}. Zawęź wyszukiwaniem.`) : '');
  }
  function dbResults() {
    const q = plain(dbQuery.trim()), { done, people } = knowledge();
    const match = (...texts) => !q || plain(texts.join(' ')).includes(q);
    if (dbTab === 'drivers') {
      return sortable(['Zawodnik', 'Zespół', 'Overall', 'Licencja', 'Główne mistrzostwa', 'Auto'], people.filter((p) => match(p.name, p.car, riderInfo(p.name).team)).map((p) => {
        const r = riderInfo(p.name), lic = riderLicence(p.name), champs = mainChamps(p) || '—';
        return { act: 'rider', val: esc(p.name), c: [riderLink(p.name), teamLink(r.team), r.overall, lic, champs, vehLink(p.key)], k: [surname(p.name), r.team, r.overall, LIC_NAMES.indexOf(lic), champs, p.car] };
      }), [0, 1]);
    }
    if (dbTab === 'cars') {
      return sortable(['Auto', 'Rocznik', 'Przebieg', 'Silnik', 'Klasa', 'Zespół'], allVehicles().map(vehicle).filter((v) => match(v.name, v.engine, v.team, v.rok)).map((v) => {
        const klasa = v.level || v.kjs === v.cyc ? v.cyc : `${v.kjs} / ${v.cyc}`;
        return { act: 'vehicle', val: v.key, c: [vehLink(v.key), v.rok, km1(v.odo), v.engine, klasa, teamLink(v.team)], k: [v.name, v.rok, v.odo, v.engine, klasa, v.team] };
      }), [0, 1]);
    }
    if (dbTab === 'rallies') {
      const soon = schedule(Date.now(), Date.now() + 24 * HOUR);
      const rows = soon.map((r) => ({ r, id: r.id, winner: 'przed startem' })).concat(done.map((r) => ({ r, id: r.id, winner: r.rows[0].name }))).filter((x) => match(x.r.name, TYPES[x.r.type].label, x.winner));
      return sortable(['Typ', 'Nazwa', 'Kiedy', 'Zwycięzca'], rows.map((x) => ({ act: 'rally', val: x.id, c: [TYPES[x.r.type].label, link('rally', x.id, esc(x.r.name)), x.r.at ? when(x.r.at) : '—', esc(x.winner)], k: [Object.keys(TYPES).indexOf(x.r.type), x.r.name, x.r.at || 0, surname(x.winner)] })), [2, -1]);
    }
    const all = [{ name: S.team, city: drv(0).city }].concat(F.teams());
    return sortable(['Zespół', 'Miasto', 'Zawodnicy', 'Reputacja', 'Wygrane'], all.map((t) => ({ t, members: people.filter((p) => riderInfo(p.name).team === t.name) }))
      .filter((x) => match(x.t.name, x.t.city, ...x.members.map((p) => p.name)))
      .map(({ t, members }) => { const w = members.reduce((a, p) => a + wins(p), 0); return { act: 'team', val: esc(t.name), c: [`<span class="with-logo">${logo(t.name, 24)}${teamLink(t.name)}</span>`, esc(t.city), members.map((p) => riderLink(p.name)).join(' · '), teamRep(t.name), w], k: [t.name, t.city, members.length, teamRep(t.name), w] }; }), [0, 1]) +
      '<p>Zespoły prawdziwych graczy pojawią się razem z grą online.</p>';
  }
  function database() {
    const tabs = tabbar([['drivers', 'Kierowcy'], ['cars', 'Auta'], ['rallies', 'Rajdy'], ['teams', 'Gracze i zespoły'], ['rules', 'Zasady imprez'], ['pts', 'Punktacja i kary'], ['dict', 'Słownik']], dbTab, 'dbtab');
    if (['rules', 'pts', 'dict'].includes(dbTab)) return `<div class="col">${tabs}${info(dbTab)}</div>`;
    return panel('Baza wiedzy', `<input id="dbq" type="search" placeholder="Szukaj: kierowca, auto, rajd, zespół" value="${esc(dbQuery)}" aria-label="Szukaj w bazie">${tabs}
      <p><small>Wyniki z rajdów zakończonych w ostatnich 24 godzinach i z naszych startów.</small></p><div id="db-results">${dbResults()}</div>`, true);
  }

  // ---- pulpit
  function notes() {
    const m = [], add = (tag, from, text) => m.push({ tag, from, text });
    S.entries.forEach((e) => {
      const n = revealed(e), name = drv(e.driver).name;
      if (finished(e)) add('SYSTEM', 'Sędzia mety', `Kierowca ${name}: karta czasów zamknięta, ${e.name}. Czeka meldunek.`);
      else if (n) add('SYSTEM', 'PKC', `Kierowca ${name}: ${unit(e.type).toLowerCase() === 'os' ? 'OS' : 'próba'} ${n} za nami.`);
      else add('SYSTEM', 'Organizator', `Kierowca ${name}, przygotuj się do rajdu: ${e.name}, ${when(e.at)}.`);
    });
    if (licensed(0) && !S.loan) add('SYSTEM', 'Bank', `Kierowca ${drv(0).name}: wniosek o kredyt ${zl(LOAN)} czeka. Auta stoją na giełdzie.`);
    if (licensed(0) && S.seen.licA && S.drivers.length < 2) add('SMS', FRIEND_NAME, `${drv(0).name}, złapałem bakcyla. Wpisz mnie do zespołu.`);
    const last = S.log[S.log.length - 1];
    if (last) add('SMS', 'Mama', last.place <= 10 ? `Kierowca ${drv(last.driver).name}, tata widział wyniki. Udaje, że go to nie rusza.` : `Kierowca ${drv(last.driver).name}, cały jesteś? To dobrze. Zjedz coś.`);
    if (!licensed(0)) add('SMS', (S.cars.find((c) => !c.own) || {}).lender || FRIEND_NAME, S.log.length ? `Kierowca ${drv(0).name}, jedziesz dalej? Następny KJS o pełnej.` : `Auto stoi pod garażem, klucze w skrzynce. Kierowca ${drv(0).name}, nie rozbij.`);
    else add('FABUŁA', 'Garaż', `Kierowca ${drv(0).name} ma licencję A. Rajdy wciągnęły na dobre.`);
    add('FABUŁA', 'Dzień 1', `10 000PLN oszczędności, pożyczone auto i jedno marzenie. Kierowca ${drv(0).name} zaczyna.`);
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
        inner = line('rally', e.type + '@' + e.at, `✓ ${esc(e.name)}`) + line('rally', e.type + '@' + e.at, `✓ Opony ${s.tyre === 'summer' ? 'letnie' : 'zimowe'} ${car ? num(car.tyres[s.tyre]) + '%' : ''} · ${attName(s.aggr).toLowerCase()}`);
      }
      return `<small class="who">${kierowca(i)}</small>${inner}`;
    }).join('');
  }
  // Cel kierowcy i to, czego do niego brakuje.
  function goal(i) {
    const n = licenceLevel(i);
    if (n === 4) return '<div class="goal"><b>Cel: tytuł mistrza świata</b></div>';
    const list = progress(i, n + 1);
    return `<div class="goal"><b>Cel: ${n ? '' : 'zdobycie '}licencj${n ? 'a' : 'i'} ${LIC_NAMES[n + 1]}</b><small>Wymagania: ${list.map(([a, b, ok]) => `${ok ? '✓ ' : ''}${a}${b && !ok ? ` (${b})` : ''}`).join(' · ')}</small>${bar(list.filter((x) => x[2]).length / list.length * 100)}</div>`;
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
        info = finished(e) ? 'Odbierz podsumowanie rajdu' : done ? 'Czekamy na resztę stawki' : Date.now() < go ? `Do startu ${unitGen(e.type)} ${n + 1} · ${esc(e.name)}` : `Na trasie ${unitGen(e.type)} ${n + 1} · ${esc(e.name)}`;
        act = btn('rally', e.type + '@' + e.at, 'Wejdź w rajd') + (finished(e) ? '' : btn('skip', i, 'Przewiń (test)'));
      }
      return `<div class="drv"><strong>Kierowca ${esc(d.name)}</strong><div class="clk">${big}</div><small>${info}</small>${goal(i)}<div class="btns">${act}${canCollect(i) || (licenceLevel(i) < 4 && driving(i, licenceLevel(i) + 1).every((x) => x[2])) ? btn('tab', 'LICENCJE', 'Formalności i egzamin') : ''}${d.points ? btn('person', i, `Punkty rozwoju: ${d.points}`) : ''}</div></div>`;
    }).join('');
  }
  const box = (title, inner) => `<section><h2>${title}</h2><div class="body scroll">${inner}</div></section>`;
  // Po licencji: drugi kierowca i pilot.
  function milestones() {
    // Najpierw informacja o licencji, dopiero potem kolega i pilot.
    if (!licensed(0) || !S.seen.licA) return '';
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
    ['Nawierzchnia', ['Asfalt równy', 'Asfalt mokry', 'Asfalt dziurawy', 'Asfalt brudny', 'Kostka brukowa', 'Kostka mokra', 'Płyty betonowe', 'Szuter suchy', 'Szuter mokry', 'Szuter luźny', 'Szuter twardy', 'Szuter zmarznięty', 'Błoto', 'Śnieg świeży', 'Śnieg ubity', 'Błoto pośniegowe', 'Lód', 'Gołoledź']],
    ['Pogoda', ['Słońce', 'Upał', 'Pochmurno', 'Przelotny deszcz', 'Ulewa', 'Mgła', 'Silny wiatr', 'Mróz', 'Opady śniegu', 'Odwilż', 'Noc']],
    ['Trasa', ['Ciasny plac', 'Techniczna', 'Kręta', 'Szybka', 'Wąska', 'Leśna', 'Górskie podjazdy', 'Zjazdy', 'Hopy', 'Odcinek miejski', 'Tor', 'Super OS']],
    ['Technika', ['Hamowanie', 'Wejście w zakręt', 'Wyjście z zakrętu', 'Nawroty', 'Hamulec ręczny', 'Skoki', 'Cięcia']],
    ['Głowa i ciało', ['Koncentracja', 'Odporność na stres', 'Regularność', 'Ocena ryzyka', 'Kondycja', 'Regeneracja']],
    ['Warsztat', ['Wyczucie opon', 'Oszczędzanie auta', 'Praca z pilotem', 'Diagnoza usterek']]
  ];
  const PILOT_SKILLS = [
    ['Opis trasy', ['Notowanie na zapoznaniu', 'Dokładność opisu', 'Rytm dyktowania', 'Wyczucie momentu', 'Korekty w locie']],
    ['Organizacja', ['Nawigacja', 'Punkty kontroli czasu', 'Regulamin', 'Plan dnia']],
    ['Głowa i ciało', ['Koncentracja', 'Odporność na stres', 'Zgranie z kierowcą', 'Kondycja']],
    ['Warsztat', ['Naprawy na trasie', 'Zmiana koła', 'Diagnoza usterek']]
  ];
  // Na start wszyscy się dopiero uczą: overall 5 dla każdego, u naszych rozkład umiejętności losowy.
  const START_OVERALL = 5;
  const skillMax = (group) => group === 'Głowa i ciało' || group === 'Warsztat' ? 20 : 100;
  const reputation = 0;
  const textSeed = (t) => Array.from(t).reduce((a, c) => (Math.imul(a, 31) + c.charCodeAt(0)) >>> 0, S.seed >>> 0);
  // Umiejętność = to, z czym kierowca zaczynał, plus rozdane punkty.
  function skillValues(name, groups, i) {
    const names = groups.reduce((a, g) => a.concat(g[1]), []), v = E.skills(textSeed(name), names.length);
    const dev = (i != null && drv(i).dev) || {};
    return names.map((s, k) => [s, v[k] + (dev[s] || 0)]);
  }
  const maxOf = (skill) => skillMax((SKILLS.find((g) => g[1].includes(skill)) || [''])[0]);
  const plusButton = (i, s, x) => i != null && drv(i).points > 0 && x < maxOf(s) ? `<button class="plus" data-act="dev" data-val="${i}|${s}" aria-label="Dodaj punkt: ${s}">+</button>` : '';
  const skillCell = (i, s, x) => `<span class="skill ${x >= 7 ? 'good' : x <= 3 ? 'bad' : ''}"><b>${x}</b></span>${plusButton(i, s, x)}`;
  // Które umiejętności kierowcy pasują do warunków rajdu.
  const ALIAS = { 'Asfalt suchy': 'Asfalt równy', 'Wąska i techniczna': 'Wąska', 'Górska z podjazdami': 'Górskie podjazdy', 'Z hopami': 'Hopy', 'Słonecznie': 'Słońce', 'Mróz, sucho': 'Mróz', 'Przymrozek': 'Mróz' };
  function relevantSkills(r) {
    const t = traits(r), weather = t.weather.replace(/, noc$/, '');
    const list = [t.surface, t.route, weather].concat(weather !== t.weather ? ['Noc'] : []).map((x) => ALIAS[x] || x);
    return list.filter((x) => SKILLS.some((g) => g[1].includes(x)));
  }
  // Poprawka tempa z umiejętności, zapisywana w zgłoszeniu (po starcie już się nie zmienia).
  function skillBonus(i, r) {
    const values = new Map(skillValues(drv(i).name, SKILLS, i));
    return relevantSkills(r).reduce((a, s) => a - (values.get(s) - 5) * 0.0007, 0);
  }
  const overallOf = (i) => START_OVERALL + Math.floor(Object.values(drv(i).dev || {}).reduce((a, x) => a + x, 0) / 5);
  function devPoints(place, stages, km) {
    const out = [['Meta', 1]];
    if (!stages.some((p) => p.err)) out.push(['Czysty rajd', 2]);
    if (place <= 10) out.push(['Pierwsza dziesiątka', 1]);
    if (place <= 3) out.push(['Podium', 1]);
    if (place === 1) out.push(['Wygrana', 1]);
    if (km >= 30) out.push(['Długi dystans', Math.floor(km / 30)]);
    return out;
  }
  function raceSummary(l) {
    const i = l.driver, d = drv(i), stages = l.stages || [], n = TYPES[l.type].stages.length;
    const winner = general(stages, fieldOf(l), n, d.name)[0];
    const km = TYPES[l.type].stages.reduce((a, x) => a + x.km, 0), errors = stages.filter((p) => p.err);
    const exp = {};
    stages.forEach((p, k) => { const a = attName(p.aggr || l.aggr); exp[a] = (exp[a] || 0) + TYPES[l.type].stages[k].km; });
    const values = new Map(skillValues(d.name, SKILLS, i));
    const result = kv([['Miejsce', `${l.place}/30`], ['Czas', fmt(l.total)], ['Strata do zwycięzcy', l.place === 1 ? '—' : behind(l.total, winner.total)], ['Przejechane', num(km) + ' km'],
      ['Czyste przejazdy', `${n - errors.length} z ${n}`], ['Stracone na zdarzeniach', errors.length ? errors.reduce((a, p) => a + p.err.sec, 0) + ' s' : '0 s'],
      ['Doświadczenie', Object.entries(exp).map(([a, x]) => `${a} +${num(x)} km`).join(', ') || '—'], ['Wpływy za metę', l.money ? zl(l.money) : 'brak']]);
    const earned = l.dev ? table(['Za co', 'Punkty'], l.dev.map(([a, x]) => [a, '+' + x]).concat([['<strong>razem</strong>', `<strong>+${l.dev.reduce((a, x) => a + x[1], 0)}</strong>`]])) : none('Ten rajd był przed wprowadzeniem punktów.');
    const spend = `<p>Do rozdania: <strong>${d.points || 0}</strong></p><h3 class="sub">Liczyło się w tym rajdzie</h3><div class="dev-list">${table(['Umiejętność', 'Poziom'], relevantSkills({ type: l.type, seed: l.seed, at: l.at || l.start || 0, name: l.name }).map((s) => [s, skillCell(i, s, values.get(s))]))}</div>
      <div class="btns">${btn('person', i, 'Wszystkie umiejętności')}</div>`;
    return row(panel('Wynik', result), panel('Punkty rozwoju', earned), panel('Rozwój kierowcy', spend));
  }
  function skillSet(name, groups, i) {
    const all = skillValues(name, groups, i), names = all.map((x) => x[0]), v = all.map((x) => x[1]);
    let k = 0;
    // Sama liczba; skalę podaje nagłówek kategorii.
    const blocks = groups.map(([group, list]) => [group, table([`${group} · do ${skillMax(group)}`, ''], list.map((s) => { const x = v[k++]; return [s, skillCell(i, s, x)]; }))]);
    // Warsztat stoi w jednej kolumnie pod „Głowa i ciało”, żeby nie ginął na końcu.
    const html = blocks.map(([group, t], n) => `${group === 'Warsztat' ? '' : '<div>'}${t}${(blocks[n + 1] || [])[0] === 'Warsztat' ? '' : '</div>'}`).join('');
    const best = names.map((s, i) => [s, v[i]]).sort((a, b) => b[1] - a[1]);
    return `<p>Mocne strony: <strong>${best.slice(0, 3).map(([s, x]) => `${s} ${x}`).join(', ')}</strong>. Do nauki: ${best.slice(-3).map(([s, x]) => `${s} ${x}`).join(', ')}.</p><div class="skills">${html}</div>`;
  }
  const nextRally = (i) => {
    const e = entryOf(i);
    return e ? `${link('rally', e.type + '@' + e.at, esc(e.name))} <small>${when(e.at)}</small>` : '—';
  };
  function teamPage() {
    if (typeof personSel === 'string') return pilotPage(personSel);
    if (personSel != null && S.drivers[personSel]) return driverPage(personSel);
    const head = (title) => `<tr class="group"><th colspan="7">${title}</th></tr>`;
    const tr = (cells, act, val) => `<tr data-act="${act}" data-val="${val}">${cells.map((c) => `<td>${c}</td>`).join('')}</tr>`;
    const lockedRows = (n) => `<tr class="off"><td colspan="7">ZABLOKOWANE</td></tr>`.repeat(n);
    const drivers = S.drivers.map((d, i) => tr([link('person', i, esc(d.name)), reputation, overallOf(i), experienceMain(i), num(d.km), licenceLevel(i) ? LIC_NAMES[licenceLevel(i)] : '—', nextRally(i)], 'person', i)).join('');
    const amateur = !licensed(0) && E.unlocks(drv(0).done).friend;
    const pilot = S.pilot || (amateur ? FRIEND_NAME : '');
    const pilotKm = S.log.filter((l) => l.driver === 0 && l.crewPilot === (S.pilot ? 'pro' : 'friend')).reduce((a, l) => a + TYPES[l.type].stages.reduce((x, s) => x + s.km, 0), 0);
    const pilots = pilot ? tr([link('pilot', esc(pilot), esc(pilot)), reputation, START_OVERALL, '—', num(pilotKm), S.pilot ? '—' : 'amator', nextRally(0)], 'pilot', esc(pilot)) : '';
    return panel('Dziennik zespołu', `<div class="wide-table"><table class="journal"><tr><th>Imię i nazwisko</th><th>Reputacja</th><th>Overall</th><th>Doświadczenie</th><th>Km</th><th>Licencja</th><th>Następny rajd</th></tr>
      ${head('Kierowcy')}${drivers}${lockedRows(3 - S.drivers.length)}
      ${head('Piloci')}${pilots}${lockedRows(pilot ? 2 : 3)}
      ${head('Mechanicy')}${lockedRows(3)}
      ${head('Inżynierowie')}${lockedRows(2)}</table></div>`, true);
  }
  function pilotPage(name) {
    return '<div class="col"><button data-act="person" data-val="">‹ Dziennik zespołu</button></div>' + row(
      panel('Pilot ' + esc(name), kv([['Reputacja', reputation], ['Overall skill', START_OVERALL], ['Jedzie z', esc(drv(0).name)]])),
      panel('Umiejętności · widzisz je tylko Ty', skillSet(name, PILOT_SKILLS), true));
  }
  function driverPage(i) {
    const d = drv(i), own = S.log.map((l, k) => Object.assign({ k }, l)).filter((l) => l.driver === i);
    const places = own.map((l) => l.place), runs = own.flatMap((l) => l.stages || []);
    const errors = (type) => runs.filter((p) => p.err && p.err.type === type).length;
    const stats = [
      ['Starty', d.done], ['Km', num(d.km)], ['Najlepsze miejsce', places.length ? Math.min(...places) + '/30' : '—'],
      ['Miejsca w top 10', places.filter((p) => p <= 10).length], ['Przejechane odcinki', runs.length], ['Czyste przejazdy', runs.filter((p) => !p.err).length],
      ['Pachołki', errors('pacholek')], ['Przestrzelone zakręty', errors('przestrzelenie')], ['Obroty', errors('obrot')], ['Uszkodzenia', errors('uszkodzenie')]
    ];
    const history = own.slice().reverse().map((l) => [l.at ? when(l.at) : '—', TYPES[l.type].label, link('rally', 'p' + l.k, esc(l.name)), vehLink('own:' + l.car), attName(l.aggr), l.place + '/30', `<span class="t">${fmt(l.total)}</span>`]);
    return '<div class="col"><button data-act="person" data-val="">‹ Dziennik zespołu</button></div>' + row(
      panel('Karta zawodnika · ' + esc(d.name), kv([['Zespół', teamLink(S.team)], ['Wiek', esc(d.age)], ['Miasto', esc(d.city)], ['Licencja', licensed(i) ? LIC_NAMES[licenceLevel(i)] : `brak, ${num(d.km)}/${LICENCE_KM} km`], ['Reputacja', reputation], ['Overall skill', overallOf(i)], ['Doświadczenie', experienceMain(i)], ['Następny rajd', nextRally(i)]])),
      panel('Statystyki ze startów', kv(stats)),
      experiencePanel(i),
      panel('Umiejętności · widzisz je tylko Ty' + (d.points ? ` · do rozdania: ${d.points}` : ''), skillSet(d.name, SKILLS, i), true),
      panel('Historia startów', history.length ? `<div class="wide-table">${table(['Kiedy', 'Typ', 'Rajd', 'Auto', 'Nastawienie', 'Miejsce', 'Czas'], history)}</div>` : none('Jeszcze nic nie przejechane.'), true)
    ) + analysis((l) => l.driver === i) + strategy(`Strategia domyślna: ${kierowca(i)}`, i, null);
  }

  // ---- licencje
  const more = (key, title, inner) => `<details class="more" data-k="${key}"${opened.has(key) ? ' open' : ''}><summary>${title}</summary><div>${inner}</div></details>`;
  const EVENTS = [
    ['KJS', 'KJS i mistrzostwa KJS', 'Amatorska konkursowa jazda samochodem: krótkie próby sprawnościowe na placach i zamkniętych fragmentach dróg.', 'Samo prawo jazdy'],
    ['SKJS', 'SKJS i mistrzostwa SKJS', 'Mocniejsza odmiana KJS: więcej prób, dłuższe i szybsze.', 'Licencja A'],
    ['A', 'Rajdy i mistrzostwa okręgowe', 'Pierwsze oficjalne rajdy: odcinki specjalne, harmonogram, punkty kontroli czasu.', 'Licencja A'],
    ['B', 'Rajdy i mistrzostwa krajowe', 'Dłuższe odcinki, mieszane nawierzchnie, zawodowe zespoły. Tu startują też auta historyczne.', 'Licencja B'],
    ['C', 'Rajdy i mistrzostwa kontynentalne', 'Kilka dni, kilkanaście godzin walki, cały zespół w drodze.', 'Licencja kontynentalna'],
    ['W', 'Rajdy i mistrzostwa świata', 'Najwyższy poziom: najdłuższe rajdy i fabryczne programy.', 'Licencja światowa']
  ];
  function eventGuide([type, title, what, lic]) {
    const c = TYPES[type], champ_ = CHAMPS.find((x) => x[0] === type);
    const rows = [['Na czym polega', what], ['Format', `${c.stages.length} × ${num(c.stages[0].km)} km, 30 załóg, co ${c.interval} s na trasę`], ['Jak często', c.every === 1 ? 'co godzinę' : `co ${c.every} godz.`],
      ['Licencja', lic], ['Klasy aut', CLASS_INFO.filter((k) => k[8].includes(type)).map((k) => k[0]).join(', ')], ['Koszt startu', zl(c.items.reduce((a, x) => a + x[1], 0)) + (type === 'KJS' ? ' plus wynajem auta' : '')],
      ['Nagrody', c.prizes.length ? `1. ${zl(c.prizes[0])}, 2. ${zl(c.prizes[1])}, 3. ${zl(c.prizes[2])}, 4–10. ${zl(c.prizes[3])}` : 'brak'], [champ_[1], 'Punktuje każdy start w rundzie, w generalce i w klasie. Tabela jest w Rajdy › Mistrzostwa.']];
    return more('ev-' + type, title, kv(rows) + (type === 'KJS' ? '<h3 class="sub">Krok po kroku</h3>' + kv(INTRO) : ''));
  }
  function licences() {
    const req = (u) => (u.type ? [`${u.km} km`, `${u.starts} ${u.what}`, `w tym ${u.clean} bez błędów`, u.best] : [`${u.km} km w dowolnych startach`])
      .concat(u.papers.map(([, name, price]) => `${name.toLowerCase()} ${zl(price)}`)).join(', ');
    const gives = ['SKJS i rajdy okręgowe, kredyt, rajdówki z giełdy, pilot i drugi kierowca', 'Rajdy i mistrzostwa krajowe, także w autach historycznych, 10 stopni nastawienia', 'Rajdy i mistrzostwa kontynentalne', 'Rajdy i mistrzostwa świata'];
    const rows = [['<strong>Bez licencji</strong>', 'Wpisać kierowcę do zespołu', 'Starty w KJS']]
      .concat(LICENCES.map((u, k) => [`<strong>${LIC_NAMES[k + 1]}</strong>`, (k ? `Licencja ${k > 2 ? LIC_NAMES[k].toLowerCase() : LIC_NAMES[k]}, ` : '') + req(u), gives[k]]));
    const exam = S.exam ? examPanel(S.exam.driver) : '';
    return `<div class="col">${exam}${row(...S.drivers.map((d, i) => panel(kierowca(i), road(i))))}${panel('Licencje', table(['Licencja', 'Co jest wymagane', 'Co daje'], rows), true)}</div>`;
  }
  // Informacje o grze: zakładki w Bazie wiedzy.
  function info(which) {
    const views = {
      rules: () => panel('Rajdy i mistrzostwa', '<p><small>Rozwiń kategorię, żeby przeczytać, jak działa.</small></p>' + EVENTS.map(eventGuide).join(''), true),
      pts: () => panel('Punktacja mistrzostw', table(['Miejsce', 'Generalna', 'W klasie'], POINTS.gen.map((p, i) => [i + 1, p, POINTS.cls[i] || '—'])), true) +
        panel('Kary i ryzyko', '<p>Im ostrzejsze nastawienie, tym łatwiej o błąd: strącony pachołek, przestrzelony zakręt, obrót albo uszkodzenie. Uszkodzone auto kosztuje przy każdym kolejnym starcie. Ile wynosi ryzyko, sprawdzisz tylko na trasie.</p>', true),
      dict: () => panel('Słownik', kv([['PR', 'Próba sportowa w KJS i SKJS.'], ['OS', 'Odcinek specjalny: zamknięta droga, na której liczy się czas.'], ['PKC', 'Punkt kontroli czasu. Na niego wjeżdża się o wyznaczonej minucie.'], ['Harmonogram', 'Plan rajdu: kolejność prób i odcinków, ich długość i godziny.'], ['Zapoznanie', 'Przejazd trasy przed rajdem, na którym załoga robi notatki.'], ['Parc fermé', 'Zamknięty parking, w którym nie wolno dotykać auta.'], ['Taryfa', 'Czas przyznany z karą, np. za pomyloną trasę albo nieukończony odcinek.'], ['Zwężka', 'Ogranicznik w dolocie turbo, który limituje moc.'], ['Homologacja', 'Dopuszczenie modelu auta i jego wyposażenia do danej klasy.']]), true)
    };
    return views[which]();
  }
  // Klasy aut z około pół wieku rajdów. Dane przybliżone; ostatnie pole: w jakich rajdach startują w grze.
  const CLASS_INFO = [
    ['K1', 'gra', 'przód', 'do 1400 cm³', '—', '55–90', '750–900', 'Seicento, Peugeot 106, Saxo', ['KJS', 'SKJS']],
    ['K2', 'gra', 'przód', '1401–1600 cm³', '—', '75–125', '850–1100', 'Peugeot 206, Civic, C2', ['KJS', 'SKJS']],
    ['K3', 'gra', 'przód / tył', 'ponad 1600 cm³', '—', '115–175', '950–1200', 'Clio 2.0, BMW E36, MX-5', ['KJS', 'SKJS']],
    ['A5', 'od 1982', 'przód', 'do 1400 cm³', '—', '110–150', '800–900', 'Peugeot 106, Saxo', ['A', 'B']],
    ['N2', 'od 1982', 'przód', '1401–1600 cm³', '—', '125–150', '950–1050', 'Citroën C2, Peugeot 206', ['A', 'B']],
    ['N3', 'od 1982', 'przód', '1601–2000 cm³', '—', '170–200', '1050–1150', 'Renault Clio Sport', ['A', 'B']],
    ['Grupa 4', '1966–1981', 'tył', 'do 2000 cm³ i więcej', 'brak', '230–280', '950–1100', 'Escort RS1800, Lancia Stratos, Fiat 131 Abarth', ['B']],
    ['Grupa B', '1982–1986', '4x4 / tył', 'turbo 1.8–2.1', 'brak', '350–550', '890–1100', 'Quattro S1, 205 T16, Delta S4', ['B']],
    ['Grupa A', '1987–1996', '4x4', '2.0 turbo', '34–40 mm', '295–320', '1200', 'Delta Integrale, Celica GT-Four, Escort Cosworth', ['B']],
    ['N4', '1987–2018', '4x4', '2.0 turbo', '32–36 mm', '270–300', '1300–1400', 'Lancer Evo, Impreza STI', ['A', 'B']],
    ['Kit Car', '1995–2000', 'przód', '1.6–2.0 wolnossący', '—', '220–285', '920–1000', '306 Maxi, Xsara Kit Car, Maxi Mégane', ['B']],
    ['WRC 2.0T', '1997–2010', '4x4', '2.0 turbo', '34 mm', '300', '1230', 'Impreza WRC, Focus WRC, 206 WRC', ['B']],
    ['S1600', '2001–2010', 'przód', '1.6 wolnossący', '—', '215–230', '980', 'C2 S1600, 206 S1600, Swift S1600', ['A', 'B']],
    ['S2000', '2006–2013', '4x4', '2.0 wolnossący', '—', '270–280', '1200', '207 S2000, Fabia S2000', ['B', 'C']],
    ['R2', '2008–2019', 'przód', '1.6 lub 1.0 turbo', '—', '170–200', '1030', 'Fiesta R2, 208 R2', ['A', 'B']],
    ['WRC 1.6T', '2011–2016', '4x4', '1.6 turbo', '33 mm', '300–320', '1200', 'Polo R WRC, DS3 WRC', ['B']],
    ['WRC+', '2017–2021', '4x4', '1.6 turbo', '36 mm', '380', '1190', 'Yaris WRC, i20 Coupe WRC', ['B']],
    ['Rally5', 'od 2019', 'przód', '1.0–1.6', 'wg modelu', '180', '1030–1080', 'Clio Rally5, Fiesta Rally5', ['A', 'B', 'C']],
    ['Rally4', 'od 2019', 'przód', 'do 1.33 turbo', '30 mm', '210', '1080', '208 Rally4, Corsa Rally4', ['A', 'B', 'C']],
    ['Rally3', 'od 2021', '4x4', '1.3–1.5 turbo', 'wg modelu', '215–260', '1180–1210', 'Fiesta Rally3, Clio Rally3', ['C', 'W']],
    ['Rally2', 'od 2013 (R5)', '4x4', '1.6 turbo', '32 mm', '290', '1230', 'Fabia Rally2, C3 Rally2', ['B', 'C', 'W']],
    ['Rally1', 'od 2022', '4x4', '1.6 turbo (2022–24 z hybrydą)', '35–36 mm', '380', '1180–1260', 'Yaris Rally1, i20 Rally1, Puma Rally1', ['W']]
  ];
  const EVENT_COLS = [['KJS', 'KJS'], ['SKJS', 'SKJS'], ['A', 'Okręgowe'], ['B', 'Krajowe'], ['C', 'Kontynent.'], ['W', 'Świat']];
  const wideTable = (head, rows) => `<div class="wide-table">${table(head, rows)}</div>`;

  const CHAMPS = [
    ['KJS', 'Mistrzostwa KJS', ['K1', 'K2', 'K3'], 'Bez licencji'],
    ['SKJS', 'Mistrzostwa SKJS', ['K1', 'K2', 'K3'], 'Licencja A'],
    ['A', 'Mistrzostwa okręgowe', ['A5', 'N2', 'N3'], 'Licencja A'],
    ['B', 'Mistrzostwa krajowe', ['A5', 'N2', 'N3', 'N4'], 'Licencja B'],
    ['C', 'Mistrzostwa kontynentalne', ['Rally5', 'Rally4', 'Rally3', 'Rally2'], 'Licencja kontynentalna'],
    ['W', 'Mistrzostwa świata', ['Rally3', 'Rally2', 'Rally1'], 'Licencja światowa']
  ];
  const POINTS = { gen: [25, 18, 15, 12, 10, 8, 6, 4, 2, 1], cls: [10, 7, 5, 3, 2, 1] };
  function championships() {
    const [type, name, base, need] = CHAMPS.find((c) => c[0] === champ) || CHAMPS[0];
    const classes = Array.from(new Set(base.concat(eligible(type).map((c) => F.classOf(c.id, type)))));
    const tabs = tabbar(CHAMPS.map((c) => [c[0], c[1].replace('Mistrzostwa ', '')]), type, 'champ');
    const facts = kv([['Wymagana licencja', need], ['Klasy', classes.join(', ')]]);
    const cls = classes.includes(champCls) ? champCls : 'gen';
    const rounds = completed().filter((r) => r.type === type), table_ = new Map(), field = F.official(type) ? 'cyc' : 'kjs';
    const classOfRow = (round, x) => x.me ? F.classOf(round.l.car, type) : botIndex(x.name) >= 0 ? vehicle('bot:' + botIndex(x.name))[field] : '';
    rounds.forEach((round) => round.rows.filter((x) => cls === 'gen' || classOfRow(round, x) === cls).forEach((x, i) => {
      const p = table_.get(x.name) || { name: x.name, klasa: classOfRow(round, x), points: 0, starts: 0, wins: 0 };
      p.starts++; p.points += POINTS[cls === 'gen' ? 'gen' : 'cls'][i] || 0; if (i === 0) p.wins++;
      table_.set(x.name, p);
    }));
    const rows = Array.from(table_.values()).sort((a, b) => b.points - a.points || b.wins - a.wins);
    const filter_ = `<div class="btns">${[['gen', 'Generalna']].concat(classes.map((c) => [c, 'Klasa ' + c])).map(([k, v]) => btn('champcls', k, v, cls === k)).join('')}</div>`;
    return panel(name, tabs + facts + `<p>Punktuje każdy start w rundzie. Sezon roboczy: ${rounds.length} rund (ostatnia doba albo sześć ostatnich) i Twoje starty.</p>` + filter_ +
      (rows.length ? `<div class="wide-table scroll">${table(['M', 'Kierowca', 'Zespół', 'Klasa', 'Starty', 'Wygrane', 'Punkty'], rows.map((p, i) => [i + 1, riderLink(p.name), teamLink(riderInfo(p.name).team), p.klasa || '—', p.starts, p.wins, `<strong>${p.points}</strong>`]))}</div>` : none('Żadna runda się jeszcze nie skończyła.')), true);
  }

  function cars() {
    const views = {
      own: () => panel('Nasze auta', `<div class="wide-table"><table class="journal"><tr>${['Auto', 'Rocznik', 'Przebieg', 'Silnik', 'Klasa', 'Homologacja', 'Stan'].map((h) => `<th>${h}</th>`).join('')}</tr>${S.cars.map((x) => `<tr data-act="vehicle" data-val="own:${x.id}">${[vehLink('own:' + x.id), x.rok, km1(x.odo), vehicle('own:' + x.id).engine, x.klasa, eventsOf(x).map((t) => TYPES[t].label).join(', ') + (x.own ? '' : ' (wynajem)'), x.damages ? 'po naprawach: ' + x.damages : 'całe'].map((v) => `<td>${v}</td>`).join('')}</tr>`).join('')}</table></div>`, true),
      classes: () => panel('Klasy aut', wideTable(['Klasa', 'Lata', 'Napęd', 'Silnik', 'Zwężka', 'Moc ok. (KM)', 'Masa ok. (kg)', 'Przykłady'], CLASS_INFO.map(([a, ...r]) => [`<strong>${a}</strong>`, ...r.slice(0, 7)])) + '<p><small>Wartości przybliżone, różnią się między sezonami i modelami. K1–K3 to podział gry dla aut cywilnych.</small></p>', true),
      homolog: () => panel('Homologacje: co gdzie może startować', wideTable(['Klasa'].concat(EVENT_COLS.map((x) => x[1])), CLASS_INFO.map((k) => [`<strong>${k[0]}</strong>`].concat(EVENT_COLS.map(([t]) => k[8].includes(t) ? '<span class="yes">tak</span>' : '<span class="fixed">—</span>')))) + '<p><small>Tak działa to w grze. Klasy sprzed lat startują w rajdach krajowych jako historyczne.</small></p>', true) +
        panel('Wyposażenie', table(['Rajdy', 'Auto', 'Bezpieczeństwo'], [['KJS', 'seryjne, zarejestrowane', 'kask i fabryczne pasy'], ['SKJS', 'seryjne z przeróbkami', 'klatka, pasy min. czteropunktowe'], ['Okręgowe i wyżej', 'z książką samochodu sportowego', 'klatka, fotele i pasy z homologacją FIA, system gaśniczy, kask i kombinezon FIA, ochrona szyi (HANS)']]), true)
    };
    return `<div class="col">${tabbar([['own', 'Nasze auta'], ['classes', 'Klasy'], ['homolog', 'Homologacje']], carsTab, 'carstab')}${views[carsTab]()}</div>`;
  }
  // Zawodowcy: kwota za podpis, pensja i warunki dotyczące sprzętu. Postacie zmyślone, kwoty robocze.
  const PROS = {
    drivers: [
      { id: 'd1', name: 'Krzysztof Walczak', age: 34, city: 'Rzeszów', level: 'okręgowy', overall: 38, rep: 45, km: 8200, fee: 80000, pay: 9000, cls: ['A5', 'N2', 'N3'], lic: 'A', teamRep: 10, note: 'Dwa razy na podium w okręgu. Nie wsiądzie do auta bez klatki.' },
      { id: 'd2', name: 'Marta Rutkowska', age: 29, city: 'Kielce', level: 'krajowy', overall: 52, rep: 140, km: 15400, fee: 260000, pay: 22000, cls: ['N4', 'Rally3'], lic: 'B', teamRep: 40, note: 'Specjalistka od szutru. Chce napędu na cztery koła.' },
      { id: 'd3', name: 'Luca Benedetti', age: 31, city: 'Turyn', level: 'kontynentalny', overall: 67, rep: 420, km: 31000, fee: 900000, pay: 75000, cls: ['Rally2'], lic: 'kontynentalna', teamRep: 150, note: 'Jeździ tylko dla zespołów z programem na cały sezon.' },
      { id: 'd4', name: 'Aki Vesterinen', age: 27, city: 'Jyväskylä', level: 'światowy', overall: 84, rep: 960, km: 46000, fee: 6500000, pay: 420000, cls: ['Rally1'], lic: 'światowa', teamRep: 600, note: 'Czołówka świata. Rozmawia wyłącznie o walce o tytuł.' }
    ],
    pilots: [
      { id: 'p1', name: 'Ewa Domańska', age: 41, city: 'Kraków', level: 'okręgowy', overall: 41, rep: 60, km: 12800, fee: 30000, pay: 6000, cls: ['A5', 'N2', 'N3'], lic: 'A', teamRep: 5, note: 'Dokładny opis trasy. Wymaga dwóch przejazdów zapoznawczych.' },
      { id: 'p2', name: 'Rafał Kubiak', age: 36, city: 'Wrocław', level: 'krajowy', overall: 55, rep: 180, km: 22500, fee: 110000, pay: 16000, cls: ['N4', 'Rally3', 'Rally2'], lic: 'B', teamRep: 30, note: 'Pilnuje czasu i głowy kierowcy.' },
      { id: 'p3', name: 'Siân Morgan', age: 38, city: 'Cardiff', level: 'światowy', overall: 81, rep: 870, km: 52000, fee: 1800000, pay: 160000, cls: ['Rally2', 'Rally1'], lic: 'światowa', teamRep: 500, note: 'Nie pracuje z debiutantami.' }
    ],
    mechanics: [
      { id: 'm1', name: 'Józef Kania', age: 52, city: 'Nowy Sącz', level: 'okręgowy', overall: 44, rep: 30, km: 0, fee: 20000, pay: 7500, cls: ['A5', 'N2', 'N3'], teamRep: 5, note: 'Zna stare auta na słuch. Chce własnego kanału w garażu.' },
      { id: 'm2', name: 'Dariusz Lis', age: 39, city: 'Gliwice', level: 'krajowy', overall: 58, rep: 110, km: 0, fee: 90000, pay: 18000, cls: ['N4', 'Rally3', 'Rally2'], teamRep: 25, note: 'Od napędów 4x4. Do prostszych aut nie przyjdzie.' },
      { id: 'm3', name: 'Jürgen Falk', age: 47, city: 'Stuttgart', level: 'światowy', overall: 79, rep: 640, km: 0, fee: 1200000, pay: 130000, cls: ['Rally2', 'Rally1'], teamRep: 400, note: 'Przychodzi z własnym stylem pracy i żąda pełnego warsztatu.' }
    ]
  };
  const ROLES = { drivers: 'Kierowca', pilots: 'Pilot', mechanics: 'Mechanik' };
  const proRole = (id) => Object.keys(PROS).find((k) => PROS[k].some((p) => p.id === id));
  const proLink = (p) => `<button class="link" data-act="pro" data-val="${p.id}">${esc(p.name)}</button>`;
  function demands(p) {
    const own = S.cars.filter((c) => c.own).flatMap((c) => [F.classOf(c.id, 'KJS'), F.classOf(c.id, 'A')]);
    const list = [[`Twoje auto klasy ${p.cls.join(' lub ')}`, own.some((c) => p.cls.includes(c))]];
    if (p.lic) list.push([`Licencja ${p.lic} w zespole`, S.drivers.some((_, i) => licenceLevel(i) >= { A: 1, B: 2, kontynentalna: 3, 'światowa': 4 }[p.lic])]);
    list.push([`Reputacja zespołu min. ${p.teamRep}`, teamRep() >= p.teamRep]);
    list.push([`${zl(p.fee)} za podpis`, S.money >= p.fee]);
    return list;
  }
  const met = (p) => { const d = demands(p); return `${d.filter((x) => x[1]).length} z ${d.length}`; };
  function proCard(id) {
    const role = proRole(id), p = PROS[role].find((x) => x.id === id);
    return backBar() + row(
      panel(`${ROLES[role]} · rynek`, `<div class="big">${esc(p.name)}</div><p>${esc(p.note)}</p>` + kv([['Wiek', p.age], ['Miasto', esc(p.city)], ['Poziom', p.level], ['Overall', p.overall], ['Reputacja', p.rep]].concat(p.km ? [['Przejechane km', p.km.toLocaleString('pl-PL')]] : []))),
      panel('Kontrakt', kv([['Za podpis', zl(p.fee)], ['Pensja', zl(p.pay) + ' / mies.'], ['Rocznie razem z podpisem', zl(p.fee + 12 * p.pay)]]) +
        '<h3 class="sub">Wymagania</h3>' + table(['Warunek', 'Spełniony'], demands(p).map(([a, ok]) => [a, ok ? '<strong>tak</strong>' : '<span class="fixed">nie</span>'])) +
        `<div class="btns"><span class="locked">NIE CHCE JESZCZE ROZMAWIAĆ</span></div>`),
      panel('Umiejętności', '<p>Konkretne umiejętności widzi tylko zespół, który ma tę osobę u siebie.</p>' + locked(2), true));
  }
  function proTable(role) {
    return panel(`Rynek: ${role === 'drivers' ? 'kierowcy' : role === 'pilots' ? 'piloci' : 'mechanicy'}`, `<div class="wide-table">${table(['Imię i nazwisko', 'Poziom', 'Overall', 'Rep.', 'Za podpis', 'Pensja / mies.', 'Wymaga auta', 'Warunki'],
      PROS[role].map((p) => [proLink(p), p.level, p.overall, p.rep, zl(p.fee), zl(p.pay), p.cls.join(', '), met(p)]))}</div>`, true);
  }
  function market() {
    const tabs = tabbar([['cars', 'Auta'], ['drivers', 'Kierowcy'], ['pilots', 'Piloci'], ['mechanics', 'Mechanicy']], mtab, 'mtab');
    return `<div class="col">${tabs}${mtab === 'cars' ? carMarket() : proTable(mtab)}</div>`;
  }
  function carMarket() {
    const loan = !licensed(0) || S.loan ? '' : panel('Kredyt na auto', `<p>${zl(LOAN)} na rok, rata ok. 1 400PLN. Rodzice dokładają ${zl(PARENTS)}.</p><button class="main" data-act="loan">BIORĘ KREDYT</button>`, true);
    const offers = MARKET.map((m) => {
      const need = !m.events.includes('KJS') && !licensed(0);
      const buy = carById(m.key) ? '<strong>w garażu</strong>' : btn('buy', m.key, 'Kup', false, need || S.money < m.price) + (need ? '<small class="spec">od licencji A</small>' : S.money < m.price ? `<small class="spec">brakuje ${zl(m.price - S.money)}</small>` : '');
      return [`<strong>${m.name}</strong><small class="spec">${m.engine}</small>`, m.klasa, m.rok, m.odo.toLocaleString('pl-PL') + ' km', m.events.map((t) => TYPES[t].label).join(', '), `<span class="price">${zl(m.price)}</span>`, buy];
    });
    return loan + panel('Giełda aut', wideTable(['Auto', 'Klasa', 'Rocznik', 'Przebieg', 'Homologacja', 'Cena', ''], offers) + '<p><small>Im droższe auto, tym droższa naprawa po uszkodzeniu.</small></p>', true);
  }
  // Sponsor płaci za każdą metę. Jeden naraz. Nazwy zmyślone, kwoty robocze.
  const SPONSORS = [
    { id: 'guma', name: 'Wulkanizacja U Zdzicha', pay: 150, need: '3 ukończone rajdy', ok: () => S.log.length >= 3 },
    { id: 'orzel', name: 'Stacja paliw Orzeł', pay: 500, need: 'licencja A i 10 ukończonych rajdów', ok: () => licensed(0) && S.log.length >= 10 },
    { id: 'tlok', name: 'Hurtownia części Tłok', pay: 3000, need: 'licencja B', ok: () => S.drivers.some((_, i) => licenceLevel(i) >= 2) },
    { id: 'volt', name: 'Napoje Volt', pay: 20000, need: 'reputacja 150', ok: () => teamRep() >= 150 },
    { id: 'bank', name: 'Bank Regionalny', pay: 150000, need: 'reputacja 600', ok: () => teamRep() >= 600 }
  ];
  const INVEST = [
    ['Zapasowy komplet opon', 2400, 'Świeża guma na każdą nawierzchnię'], ['Klatka bezpieczeństwa i fotele', 9000, 'Droga z KJS do SKJS'], ['Zawieszenie rajdowe', 14000, 'Więcej możliwości ustawień'],
    ['Laweta', 18000, 'Dalsze wyjazdy'], ['Warsztat z kanałem', 45000, 'Tańsze naprawy i miejsce dla mechanika'], ['Serwisówka', 160000, 'Strefa serwisowa na rajdach krajowych']
  ];
  function money() {
    const inc = S.ledger.filter((l) => l.sum > 0).reduce((a, l) => a + l.sum, 0), out = S.ledger.filter((l) => l.sum < 0).reduce((a, l) => a - l.sum, 0);
    const next = costOf(0, 'KJS', freeCar('KJS', Date.now() + 24 * HOUR) || S.cars[0]);
    const spent = new Map(), add = (k, v) => spent.set(k, (spent.get(k) || 0) + v);
    S.ledger.filter((l) => l.sum < 0).forEach((l) => l.items ? l.items.forEach(([a, b]) => add(a, b)) : add(l.what.startsWith('auto:') ? 'zakup aut' : 'inne', -l.sum));
    const sponsor = SPONSORS.find((x) => x.id === S.sponsor);
    let saldo = 0;
    const history = S.ledger.map((l, n) => { saldo += l.sum; return [l.items ? esc(l.what) + costBox('led-' + n, l.items, 'wpisowe: ') : esc(l.what), zl(l.sum), zl(saldo)]; }).reverse();
    const views = {
      sum: () => row(panel('Stan', `<div class="big">${zl(S.money)}</div>` + kv([['Wpływy razem', zl(inc)], ['Wydatki razem', zl(out)], ['Bilans', zl(inc - out)], ['Sponsor', sponsor ? esc(sponsor.name) : 'brak'], ['Kredyt', S.loan ? `${zl(LOAN)}, rata ok. 1 400PLN (spłata jeszcze nienaliczana)` : 'brak']])),
        panel('Na co starczy', kv([['Koszt następnego KJS', zl(next)], ['Tyle startów KJS opłacisz', Math.max(0, Math.floor(S.money / next))], ['Najtańsze auto z giełdy', zl(Math.min(...MARKET.map((m) => m.price)))], ['Pensje zespołu', 'brak']]))),
      sponsors: () => panel('Sponsorzy', wideTable(['Firma', 'Za każdą metę', 'Wymaga', ''], SPONSORS.map((x) => [`<strong>${x.name}</strong>`, zl(x.pay), x.need, S.sponsor === x.id ? '<strong>umowa podpisana</strong>' : x.ok() ? btn('sponsor', x.id, 'Podpisz') : '<span class="fixed">nie rozmawiają</span>'])) + '<p><small>Jeden sponsor naraz. Nowa umowa zastępuje starą.</small></p>', true),
      costs: () => row(panel('Wydane dotąd', spent.size ? table(['Pozycja', 'Kwota'], Array.from(spent).sort((a, b) => b[1] - a[1]).map(([a, b]) => [a, zl(b)])) : none('Jeszcze nic.')),
        panel('Cennik startów', table(['Rajdy', 'Koszt'], Object.values(TYPES).map((t) => [t.label, costBox('price-' + t.label, t.items)])))),
      invest: () => panel('Inwestycje', wideTable(['Inwestycja', 'Cena', 'Co da', ''], INVEST.map(([a, b, d]) => [`<strong>${a}</strong>`, zl(b), d, '<span class="fixed">wkrótce</span>'])), true),
      log: () => panel('Księga', wideTable(['Za co', 'Kwota', 'Saldo'], history), true)
    };
    return `<div class="col">${tabbar([['sum', 'Przegląd'], ['sponsors', 'Sponsorzy'], ['costs', 'Koszty'], ['invest', 'Inwestycje'], ['log', 'Historia']], budTab, 'budtab')}${views[budTab]()}</div>`;
  }

  const PAGES = {
    PULPIT: () => milestones() + `<div class="drivers">${driverCards()}${box('Powiadomienia', notes())}${box('Przygotowanie do startu', prepList())}</div>` + upcomingPanel() +
      `<div class="grid">${panel('Zespół', stateInfo(), false, 'ZESPÓŁ')}${panel('Ostatni wynik', lastResult(), false, 'BAZA WIEDZY')}</div>` + story(),
    'ZESPÓŁ': teamPage,
    RAJDY: rallyPage,
    LICENCJE: licences,
    SAMOCHODY: cars,
    'GIEŁDA': market,
    'BUDŻET': money,
    'BAZA WIEDZY': database
  };

  function creation() {
    return `<main style="max-width:480px;margin:0 auto">${panel('Karta kierowcy', `<form id="create">
      <label>Imię<input name="first" required maxlength="20"></label>
      <label>Nazwisko<input name="last" required maxlength="30"></label>
      <label>Baza<select name="city"><option>Kraków</option><option>Warszawa</option><option>Wrocław</option></select></label>
      <label>Wiek<input name="age" type="number" min="18" max="70" value="26" required></label>
      <label>Nazwa zespołu<input name="team" maxlength="24" placeholder="Garaż nr 4"></label>
      <fieldset class="offers"><legend>Trzech kolegów, trzy auta. Którym zaczynasz?</legend>${RENTALS.map((r) => `<label class="offer"><input type="radio" name="car" value="${r.id}" ${r.id === 'rent' ? 'checked' : ''}>
        <span><strong>${r.name} · ${r.rok}</strong><small>${r.klasa} · ${r.odo.toLocaleString('pl-PL')} km · opony letnie ${r.tyres.summer}%, zimowe ${r.tyres.winter}%</small><small>${r.pitch}</small><small>Od: ${r.lender} · wynajem ${zl(r.rent)} za start</small></span></label>`).join('')}</fieldset>
      <button class="main">PODPISUJĘ</button></form>`, true)}</main>`;
  }
  const person = (d) => [(d.get('first') + ' ' + d.get('last')).trim(), d.get('age'), d.get('city')];
  function newGame(form) {
    const d = new FormData(form);
    S = { v: 2, city: d.get('city'), team: d.get('team').trim() || 'Garaż nr 4', seed: Math.floor(Math.random() * 1e9), money: 10000,
      drivers: [newDriver(...person(d))], cars: [rented(d.get('car'))], entries: [], log: [], ledger: [{ what: 'oszczędności życia', sum: 10000 }], loan: false, pilot: null, seen: {} };
    scId = null;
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
      const state = finished(e) ? 'META' : started(e) ? `trwa, po ${unitAfter(e.type)} ${revealed(e)}` : timer(e.start);
      return `<button class="link" data-act="rally" data-val="${e.type}@${e.at}">${esc(drv(e.driver).name)} · ${esc(e.name)} · <strong>${state}</strong></button>`;
    }).join('');
    return `<div class="stat next"><small>Następne starty</small>${items || '<strong>brak zgłoszeń</strong>'}</div>`;
  }
  function render() {
    if (!S) { app.innerHTML = creation(); view = 'new'; return; }
    view = viewKey();
    const scrolled = () => Array.from(app.querySelectorAll('.wide-table, .scroll, .story'));
    const keep = scrolled().map((el) => [el.scrollLeft, el.scrollTop]), y = window.scrollY;
    const stat = (label, val, extra = '') => `<div class="stat"><small>${label}</small><strong>${val}</strong>${extra}</div>`;
    const next = S.drivers.findIndex((_, i) => !licensed(i));
    const lic = next < 0 ? stat('LICENCJA A', 'zdobyta') : drv(next).km >= LICENCE_KM ? stat(`LICENCJA A · ${esc(drv(next).name)}`, 'km są, czas na formalności') : stat(`DO LICENCJI A · ${esc(drv(next).name)}`, `${num(drv(next).km)} / ${LICENCE_KM} km`, bar(drv(next).km / LICENCE_KM * 100));
    app.innerHTML = `<div class="layout"><nav aria-label="Zakładki"><div class="brand">RMC
        <div class="team"><button class="team-logo" data-act="team" data-val="${esc(S.team)}" aria-label="Karta zespołu i logo">${logo(S.team, 36)}</button><strong>${esc(S.team)}</strong></div>
        <dl><dt>Reputacja</dt><dd>${teamRep()}</dd><dt>Budżet</dt><dd>${zl(S.money)}</dd></dl></div>
      ${TABS.map((t) => `<button data-act="tab" data-val="${t}" aria-pressed="${t === tab}">${t}</button>`).join('')}
      <button data-act="reset">Od nowa</button></nav>
      <div class="page"><header class="top">${lic}${nextStarts()}</header>
      <main>${cards.length ? cardPage() : PAGES[tab]()}</main></div></div>`;
    scrolled().forEach((el, k) => { if (keep[k]) [el.scrollLeft, el.scrollTop] = keep[k]; });
    window.scrollTo(0, y);
    const open = app.querySelector('.story');
    document.body.classList.toggle('in-story', !!open);
    if (open) {
      app.querySelectorAll('nav, header.top, main > :not(.story)').forEach((el) => { el.inert = true; });
      if (open.classList.contains('enter')) { open.scrollTop = 0; const next = open.querySelector('footer .main'); if (next) next.focus({ preventScroll: true }); }
    }
  }

  function enter(id) {
    const [type, at] = id.split('@');
    const r = rally(type, Number(at));
    if (blocker(who, r)) return;
    const car = freeCar(type, r.at, carPick), d = drv(who);
    const wheels = carSetup(car);
    const setup = Object.assign({}, d.setup, wheels, { aggr: snap(who, d.setup.aggr), tyreState: car.tyres[wheels.tyre], model: 2 });
    setup.bonus = skillBonus(who, r);
    delete setup.plan;
    if (who === 0 && licensed(0)) setup.pilot = S.pilot ? 'notes' : 'none';
    else if (setup.pilot === 'friend' && E.unlocks(d.done).notes) setup.pilot = 'notes';
    const items = costItems(who, type, car);
    pay(`${d.name}: start, ${r.name}`, -costOf(who, type, car), items);
    S.entries.push({ driver: who, type, car: car.id, at: r.at, start: r.at, name: r.name, seed: r.seed, setup, cost: items });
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
    const sponsor = SPONSORS.find((x) => x.id === S.sponsor);
    if (sponsor) pay(`sponsor ${sponsor.name}: meta, ${e.name}`, sponsor.pay);
    const prize = TYPES[e.type].prizes[place - 1];
    if (prize) pay(`${d.name}: nagroda, ${e.name}`, prize);
    d.km = Math.round((d.km + km) * 10) / 10;
    d.done += 1;
    const entry = S.log[S.log.length - 1];
    entry.money = (sponsor ? sponsor.pay : 0) + (prize || 0);
    entry.dev = devPoints(place, me, km);
    d.points = (d.points || 0) + entry.dev.reduce((a, x) => a + x[1], 0);
    S.entries = S.entries.filter((x) => x !== e);
    rallySel = 'p' + (S.log.length - 1);
    rtab = null;
    tab = 'RAJDY';
  }

  // Wyszukiwarka przerysowuje tylko wyniki, żeby nie gubić kursora.
  app.addEventListener('input', (ev) => {
    const about = ev.target.dataset && ev.target.dataset.about;
    if (about) { S.about = Object.assign(aboutOf(), { [about]: ev.target.value }); save(); return; }
    if (ev.target.id !== 'dbq') return;
    dbQuery = ev.target.value;
    document.getElementById('db-results').innerHTML = dbResults();
  });
  // Logo zmniejszamy w przeglądarce do 128 px, żeby zmieściło się w zapisie.
  app.addEventListener('change', (ev) => {
    const plan = ev.target.dataset && ev.target.dataset.plan;
    if (plan) {
      const [i, k] = plan.split('|').map(Number), e = entryOf(i);
      // Próby, które już ruszyły, zostają bez zmian.
      if (e && Date.now() < myStart(e, k)) {
        e.setup.plan = TYPES[e.type].stages.map((_, n) => (e.setup.plan && e.setup.plan[n]) || e.setup.aggr);
        e.setup.plan[k] = Number(ev.target.value);
        save();
      }
      ev.target.blur(); render(); return;
    }
    const file = ev.target.id === 'logo' && ev.target.files[0];
    if (!file) return;
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => {
      const size = 128, canvas = document.createElement('canvas'), k = size / Math.max(img.width || size, img.height || size);
      const w = (img.width || size) * k, h = (img.height || size) * k;
      canvas.width = canvas.height = size;
      canvas.getContext('2d').drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
      S.logo = canvas.toDataURL('image/png');
      URL.revokeObjectURL(url);
      save(); render();
    };
    img.onerror = () => { URL.revokeObjectURL(url); alert('Nie udało się wczytać tego obrazka.'); };
    img.src = url;
  });
  app.addEventListener('submit', (ev) => {
    ev.preventDefault();
    if (ev.target.id === 'create') newGame(ev.target);
    if (ev.target.id === 'driver2' && S.drivers.length < 2) S.drivers.push(newDriver(...person(new FormData(ev.target))));
    save();
    render();
  });
  app.addEventListener('click', (ev) => {
    const b = ev.target.closest('button[data-act], tr[data-act]');
    if (!b || ev.target.closest('a, input, select, summary, label')) return;
    if (!b || !S) return;
    const { act, val } = b.dataset;
    // Karty zawodników i zespołów leżą nad bieżącą stroną; przejście gdzie indziej je zamyka.
    if (['tab', 'rally', 'person', 'pilot', 'defaults', 'pick'].includes(act)) cards = [];
    if (act === 'rider' || act === 'team' || act === 'vehicle' || act === 'pro') { cards.push([act, val]); window.scrollTo(0, 0); }
    if (act === 'cardback') { cards.pop(); window.scrollTo(0, 0); }
    if (act === 'nologo') delete S.logo;
    if (act === 'pilot') tab = 'ZESPÓŁ';
    if (act === 'rally' && tab !== 'RAJDY') { tab = 'RAJDY'; rtab = null; }
    if (act === 'tab') { tab = val; personSel = null; rtab = null; rallySel = null; stageSel = null; window.scrollTo(0, 0); }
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
    if (act === 'person') { tab = 'ZESPÓŁ'; personSel = val === '' ? null : Number(val); if (personSel != null) who = personSel; window.scrollTo(0, 0); }
    if (act === 'pilot') { personSel = val; window.scrollTo(0, 0); }
    if (act === 'rtab') rtab = val;
    if (act === 'dbtab') dbTab = val;
    if (act === 'rally') { rallySel = val || null; stageSel = null; rtab = null; tab = 'RAJDY'; window.scrollTo(0, 0); }
    if (act === 'stage') stageSel = Number(val);
    if (act === 'enter') enter(val);
    if (act === 'paper') {
      const [i, key] = val.split('|'), who_ = Number(i), d = drv(who_), level = licenceLevel(who_) + 1;
      const item = LICENCES[level - 1] && LICENCES[level - 1].papers.find((x) => x[0] === key);
      // Na pierwszą licencję można wejść pod kreskę: inaczej gracz bez pieniędzy utknąłby na zawsze.
      if (item && !paid(who_, level, key) && (level === 1 || S.money >= item[2]) && !(key === 'exam' && S.exam)) {
        pay(`${d.name}: ${item[1].toLowerCase()}`, -item[2]);
        if (key === 'exam') { S.exam = { driver: who_, picks: {} }; S.examResult = null; window.scrollTo(0, 0); }
        else d.papers = Object.assign({}, d.papers, { [level + key]: true });
      }
    }
    if (act === 'answer' && S.exam) { const [q, a] = val.split('|').map(Number); S.exam.picks[q] = a; }
    if (act === 'handin' && S.exam && Object.keys(S.exam.picks).length === 5) {
      const who_ = S.exam.driver, d = drv(who_), set = examSet(who_);
      const score = set.filter((q, n) => q.answers[S.exam.picks[n]] === q.good).length;
      if (score >= 4) d.papers = Object.assign({}, d.papers, { '1exam': true });
      else d.tries = (d.tries || 0) + 1;
      S.examResult = score >= 4 ? null : { driver: who_, score };
      S.exam = null;
    }
    if (act === 'collect') {
      const who_ = Number(val);
      if (canCollect(who_)) {
        drv(who_).lic = licenceLevel(who_) + 1;
        tab = 'PULPIT'; cards = []; window.scrollTo(0, 0);
      }
    }
    if (act === 'dev') {
      const [i, skill] = val.split('|'), who_ = Number(i), d = drv(who_);
      const now = d && new Map(skillValues(d.name, SKILLS, who_)).get(skill);
      if (d && d.points > 0 && now < maxOf(skill)) {
        d.dev = d.dev || {};
        d.dev[skill] = (d.dev[skill] || 0) + 1;
        d.points -= 1;
        S.entries.filter((e) => e.driver === who_ && !started(e)).forEach((e) => { e.setup.bonus = skillBonus(who_, e); });
      }
    }
    if (act === 'carset') {
      const [id, key, v] = val.split('|'), car = carById(id);
      if (car) {
        const set = car.setup = Object.assign({}, carSetup(car));
        if (key === 'press') set.pressure = Math.min(2.8, Math.max(1.6, Math.round(set.pressure * 10 + Number(v)) / 10));
        else set.tyre = v;
      }
    }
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
    if (act === 'etab') etab = val;
    if (act === 'carstab') carsTab = val;
    if (act === 'budtab') budTab = val;
    if (act === 'carpick') carPick = val;
    if (act === 'sort') dbSort[dbTab] = val.split(':').map(Number);
    if (act === 'sponsor') { const x = SPONSORS.find((s) => s.id === val); if (x && x.ok()) S.sponsor = val; }
    if (act === 'mtab') mtab = val;
    if (act === 'champ') { champ = val; champCls = 'gen'; }
    if (act === 'champcls') champCls = val;
    if (act === 'ack') { S.seen[val] = true; scId = null; window.scrollTo(0, 0); }
    if (act === 'scene') scStep = Number(val);
    if (act === 'close') { stageSel = null; finishRally(Number(val)); }
    if (act === 'hire' && licensed(0) && !S.pilot) S.pilot = val;
    if (act === 'loan' && licensed(0) && !S.loan) { S.loan = true; pay('kredyt na auto', LOAN); pay('pomoc rodziców', PARENTS); }
    if (act === 'buy') {
      const m = MARKET.find((x) => x.key === val);
      if (m && (licensed(0) || m.events.includes('KJS')) && !carById(m.key) && S.money >= m.price) {
        pay('auto: ' + m.name, -m.price);
        // Pierwsze własne auto zastępuje wynajmowane.
        if (m.events.includes('KJS')) S.cars = S.cars.filter((c) => c.own || S.entries.some((e) => e.car === c.id));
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

  app.addEventListener('toggle', (ev) => {
    const k = ev.target.dataset && ev.target.dataset.k;
    if (k) ev.target.open ? opened.add(k) : opened.delete(k);
  }, true);

  setInterval(() => {
    // Nie przerysowujemy, gdy ktoś wypełnia kartę kierowcy.
    const typing = document.activeElement && /INPUT|SELECT|TEXTAREA/.test(document.activeElement.tagName);
    if (!S) return;
    if (viewKey() !== view && !typing) return render();
    app.querySelectorAll('[data-until]').forEach((el) => { el.textContent = left(Number(el.dataset.until)); });
  }, 1000);
  // Stopery na trasie biegną płynnie.
  setInterval(() => app.querySelectorAll('[data-since]').forEach((el) => { el.textContent = fmt(Math.max(0, (Date.now() - Number(el.dataset.since)) / 1000)); }), 100);
  render();
})();
