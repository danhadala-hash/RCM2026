(function () {
  const E = window.Engine;
  const KEY = 'rmc-kjs-v1';
  const FIRST = 15 * 60e3, GAP = 30 * 60e3; // 1. próba 15 min po starcie, potem co 30 min
  const LICENCE_KM = 60;
  const RALLY_KM = E.STAGES.reduce((a, s) => a + s.km, 0);
  const app = document.getElementById('app');
  const status = document.getElementById('status');

  let S = load();
  let view = '';

  function load() {
    try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch (e) { return null; }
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
  const stageAt = (i) => S.entry.start + FIRST + i * GAP;
  const revealed = () => S.entry ? E.STAGES.filter((_, i) => Date.now() >= stageAt(i)).length : 0;
  const cost = () => E.DEFAULTS.baseCost + S.damages * E.DEFAULTS.damageExtra;
  const playerSeed = () => (S.seed + S.done * 7919 + 1) >>> 0;
  const results = () => ({
    me: E.runPlayer(playerSeed(), S.entry.setup),
    bots: E.runBots(playerSeed(), S.seed)
  });
  const phase = () => !S.entry ? 'garage' : revealed() === 6 ? 'finish' : Date.now() >= S.entry.start ? 'live' : 'entered';
  const locked = (n = 1) => '<div class="locked">ZABLOKOWANE</div>'.repeat(n);
  const btn = (act, val, label, on) => `<button data-act="${act}" data-val="${val}" aria-pressed="${!!on}">${label}</button>`;

  function newGame(form) {
    const d = new FormData(form);
    S = {
      name: (d.get('first') + ' ' + d.get('last')).trim(), city: d.get('city'), age: d.get('age'),
      seed: Math.floor(Math.random() * 1e9), money: 10000, km: 0, done: 0, damages: 0,
      tyres: { summer: 50, winter: 90 },
      setup: { tyre: 'summer', pressure: 2.2, aggr: 5, pilot: 'none' },
      entry: null, log: []
    };
    save();
  }

  function creation() {
    return `<section><h2>Karta kierowcy</h2><form id="create">
      <label>Imię<input name="first" required maxlength="20"></label>
      <label>Nazwisko<input name="last" required maxlength="30"></label>
      <label>Kraj<select name="country"><option>Polska</option></select></label>
      <label>Baza<select name="city"><option>Kraków</option><option>Warszawa</option><option>Wrocław</option></select></label>
      <label>Wiek<input name="age" type="number" min="18" max="70" value="26" required></label>
      <button class="main">PODPISUJĘ</button></form></section>`;
  }

  function setupPanel(frozen) {
    const u = E.unlocks(S.done);
    const s = frozen ? S.entry.setup : S.setup;
    const dis = (html) => frozen ? html.replace(/<button /g, '<button disabled ') : html;
    const tyres = ['summer', 'winter'].map((t) => btn('tyre', t, `${t === 'summer' ? 'Letnie' : 'Zimowe'} ${num(S.tyres[t])}%`, s.tyre === t)).join('');
    const aggr = Array.from({ length: u.maxAggr }, (_, i) => btn('aggr', i + 1, i + 1, s.aggr === i + 1)).join('');
    const press = u.pressure
      ? `<p>${btn('press', -1, '−')} <strong>${num(s.pressure)} bar</strong> ${btn('press', 1, '+')}</p>` : locked();
    let pilot = locked();
    if (u.friend) pilot = btn('pilot', 'none', 'Sam', s.pilot === 'none') +
      (u.notes ? btn('pilot', 'notes', 'Kolega z opisem', s.pilot === 'notes') : btn('pilot', 'friend', 'Kolega', s.pilot === 'friend'));
    return dis(`<section><h2>Opony drogowe</h2>${tyres}<h2>Ciśnienie</h2>${press}<h2>Pilot</h2>${pilot}${locked(2)}</section>
      <section><h2>Strategia: agresja</h2>${aggr}
      <p>Opony: −${num(E.wearPer10(s.aggr))}% na 10 km<br>Ryzyko: ${s.aggr <= 3 ? 'niskie' : s.aggr <= 6 ? 'umiarkowane' : s.aggr <= 8 ? 'duże' : 'bardzo duże'}</p>${locked(2)}</section>`);
  }

  function garage() {
    if (S.km >= LICENCE_KM) return `<section class="wide"><h2>Licencja A</h2><p>${esc(S.name)}, ${num(S.km)} km w papierach. Tu kończy się prototyp.</p><p class="dim">Dalej: garaż, kredyt, giełda, SKJS.</p></section>`;
    const next = new Date(); next.setHours(next.getHours() + 1, 0, 0, 0);
    const lesson = S.done === 0 ? 'Meta najpierw. Czas później.' : 'Slow is smooth. Smooth is fast.';
    const fresh = ['', 'Ciśnienie w oponach.', 'Kolega na prawym fotelu. Agresja do 15.', 'Kolega nauczył się opisu.'][S.done];
    return (fresh ? `<section class="wide"><h2>Nowe w skrzynce</h2><p>${fresh}</p></section>` : '') +
      `<section class="wide"><h2>KJS #${S.done + 1} · start ${hhmm(next.getTime())}</h2>
      <p>6 prób, ${num(RALLY_KM)} km, 30 załóg. Koszt: <strong>${zl(cost())}</strong>. ${lesson}</p>
      <button class="main" data-act="enter" ${S.money < cost() ? 'disabled' : ''}>ZGŁOŚ ZAŁOGĘ</button>
      ${S.money < cost() ? '<p>Kasa pusta. Koniec jazdy.</p>' : ''}</section>` + setupPanel(false) + history();
  }

  const comment = (p) => !p.err ? 'Czysto.' : p.err.type === 'pacholek' ? 'Pachołek. Mój.' : p.err.type === 'obrot' ? 'Obróciło mnie. Czekaj.' : 'Przywaliłem. Coś stuka.';

  function raceView(finished) {
    const n = revealed();
    const r = results();
    const rows = E.STAGES.map((st, i) => {
      const p = r.me[i];
      return i < n
        ? `<tr><td>${i + 1}</td><td>${num(st.km)}</td><td>${fmt(p.time)}</td><td>${p.err ? '+' + p.err.sec + ' s' : ''}</td><td>„${comment(p)}”</td></tr>`
        : `<tr class="dim"><td>${i + 1}</td><td>${num(st.km)}</td><td colspan="3">o ${hhmm(stageAt(i))}</td></tr>`;
    }).join('');
    let head;
    if (finished) {
      const me = E.standings(S.name, r.me, r.bots, 6).find((x) => x.me);
      head = `<section class="wide"><h2>Meta. Cały.</h2><p>Miejsce <strong>${me.place}/30</strong>, czas <strong>${fmt(me.total)}</strong></p>
        <button class="main" data-act="close">DO GARAŻU</button></section>`;
    } else {
      head = `<section class="wide"><h2>KJS #${S.done + 1} · ${n ? 'po próbie ' + n : 'start ' + hhmm(S.entry.start)}</h2>
        <p>Następny czas o ${hhmm(stageAt(n))}. Możesz zamknąć stronę.</p>
        <button data-act="skip">PRZEWIŃ (test)</button></section>`;
    }
    const table = n ? `<section><h2>Stawka po próbie ${n}</h2><table><tr><th>M</th><th>Kierowca</th><th>Czas</th></tr>${
      E.standings(S.name, r.me, r.bots, n).map((x) => `<tr class="${x.me ? 'me' : ''}"><td>${x.place}</td><td>${esc(x.name)}</td><td>${fmt(x.total)}</td></tr>`).join('')
    }</table></section>` : '';
    const setup = !finished && Date.now() < S.entry.start ? setupPanel(false) : '';
    return head + `<section class="wide"><h2>Próby</h2><table><tr><th>PR</th><th>km</th><th>Czas</th><th>Kara</th><th>Stop</th></tr>${rows}</table></section>` + setup + table;
  }

  function history() {
    if (!S.log.length) return '';
    return `<section class="wide"><h2>Dziennik</h2><table><tr><th>KJS</th><th>Miejsce</th><th>Czas</th><th>Agresja</th><th>Bar</th></tr>${
      S.log.map((l, i) => `<tr><td>${i + 1}</td><td>${l.place}/30</td><td>${fmt(l.total)}</td><td>${l.aggr}</td><td>${num(l.pressure)}</td></tr>`).join('')
    }</table></section>`;
  }

  function finishRally() {
    const r = results();
    const me = E.standings(S.name, r.me, r.bots, 6).find((x) => x.me);
    const set = S.entry.setup;
    S.log.push({ place: me.place, total: me.total, aggr: set.aggr, pressure: set.pressure });
    S.tyres[set.tyre] = r.me[5].tyreState;
    S.damages += r.me.filter((p) => p.err && p.err.type === 'uszkodzenie').length;
    S.km += RALLY_KM;
    S.done += 1;
    S.entry = null;
  }

  function render() {
    if (!S) { status.textContent = 'nowa gra'; app.innerHTML = creation(); view = 'new'; return; }
    status.textContent = `${S.name} · ${zl(S.money)} · ${num(S.km)}/${LICENCE_KM} km`;
    const p = phase();
    view = p + revealed();
    app.innerHTML = (p === 'garage' ? garage() : raceView(p === 'finish')) +
      '<section class="wide"><button data-act="reset">Od nowa</button></section>';
  }

  app.addEventListener('submit', (e) => { e.preventDefault(); newGame(e.target); render(); });
  app.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b || !S) return;
    const { act, val } = b.dataset;
    const set = S.entry ? S.entry.setup : S.setup;
    const started = S.entry && Date.now() >= S.entry.start;
    if (['tyre', 'aggr', 'press', 'pilot'].includes(act)) {
      if (started) return render();
      if (act === 'tyre') set.tyre = val;
      if (act === 'aggr') set.aggr = Number(val);
      if (act === 'pilot') set.pilot = val;
      if (act === 'press') set.pressure = Math.min(2.8, Math.max(1.6, Math.round(set.pressure * 10 + Number(val)) / 10));
      set.tyreState = S.tyres[set.tyre];
      if (S.entry) S.setup = Object.assign({}, set);
    }
    if (act === 'enter' && !S.entry && S.money >= cost()) {
      const next = new Date(); next.setHours(next.getHours() + 1, 0, 0, 0);
      const setup = Object.assign({}, S.setup, { tyreState: S.tyres[S.setup.tyre] });
      if (setup.pilot === 'friend' && E.unlocks(S.done).notes) setup.pilot = 'notes';
      S.money -= cost();
      S.entry = { start: next.getTime(), setup };
    }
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

  setInterval(() => { if (S && phase() + revealed() !== view) render(); }, 1000);
  render();
})();
