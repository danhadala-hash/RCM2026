// Stawka rajdu: auta i opony botów, lista startowa w czasie i komentarze na mecie próby.
// Bez DOM, deterministyczne: to samo ziarno rajdu daje to samo. Dane robocze.
(function (root) {
  const E = typeof module !== 'undefined' ? require('./engine.js') : root.Engine;
  const DAY = 24 * 3600e3, LAST = 2 * 60e3;

  // [auto, klasa w KJS i SKJS, klasa w cyklach]
  const CARS = [
    ['Fiat Seicento', 'K1', 'A5'], ['Peugeot 106', 'K1', 'A5'], ['Citroën Saxo', 'K1', 'A5'], ['Suzuki Swift', 'K1', 'A5'],
    ['Peugeot 206', 'K2', 'N2'], ['Opel Corsa', 'K2', 'N2'], ['Ford Fiesta', 'K2', 'N2'], ['Honda Civic', 'K2', 'N2'], ['Citroën C2', 'K2', 'N2'],
    ['Renault Clio', 'K3', 'N3'], ['BMW E36', 'K3', 'N3'], ['Volkswagen Golf', 'K3', 'N3'], ['Mazda MX-5', 'K3', 'N3']
  ];
  const COMPOUNDS = ['miękka', 'średnia', 'twarda'];
  // Auta zespołu: id -> [klasa w KJS, klasa w cyklach]
  const OWN = { rent: ['K2', 'N2'], rentk1: ['K1', 'A5'], rentcivic: ['K2', 'N2'], h14: ['K1', 'A5'], h16: ['K2', 'N2'], c20: ['K3', 'N3'] };

  const official = (type) => type !== 'KJS' && type !== 'SKJS';
  // Giełda: trzy auta cywilne i rajdówki z różnych epok. Ceny robocze, celowo zaporowe.
  const CIVIL = ['KJS', 'SKJS', 'A', 'B'];
  const CATALOG = [
    ['h14', 'Peugeot 106', '1.4 · 75 KM', 'A5', 2004, 164000, 9500, 0, CIVIL],
    ['h16', 'Citroën C2', '1.6 · 125 KM', 'N2', 2007, 121000, 12000, -0.01, CIVIL],
    ['c20', 'Renault Clio', '2.0 · 172 KM', 'N3', 2009, 87000, 18000, -0.025, CIVIL],
    ['r2fiesta', 'Ford Fiesta R2', '1.6 · 180 KM', 'R2', 2013, 38000, 95000, -0.034, ['A', 'B']],
    ['r5clio', 'Renault Clio Rally5', '1.3 turbo · 180 KM', 'Rally5', 2021, 16000, 220000, -0.036, ['A', 'B', 'C']],
    ['evo9', 'Mitsubishi Lancer Evo IX', '2.0 turbo · 280 KM', 'N4', 2006, 74000, 230000, -0.048, ['A', 'B']],
    ['c2s16', 'Citroën C2 S1600', '1.6 · 215 KM', 'S1600', 2004, 31000, 260000, -0.045, ['A', 'B']],
    ['r4208', 'Peugeot 208 Rally4', '1.2 turbo · 210 KM', 'Rally4', 2021, 12000, 380000, -0.044, ['A', 'B', 'C']],
    ['s2000', 'Peugeot 207 S2000', '2.0 · 280 KM', 'S2000', 2009, 27000, 520000, -0.062, ['B', 'C']],
    ['maxi', 'Peugeot 306 Maxi', '2.0 · 285 KM', 'Kit Car', 1998, 22000, 680000, -0.056, ['B']],
    ['rs1800', 'Ford Escort RS1800', '2.0 · 250 KM', 'Grupa 4', 1979, 41000, 750000, -0.04, ['B']],
    ['delta', 'Lancia Delta Integrale', '2.0 turbo · 300 KM', 'Grupa A', 1992, 36000, 900000, -0.06, ['B']],
    ['fabia', 'Škoda Fabia Rally2', '1.6 turbo · 290 KM', 'Rally2', 2022, 9000, 1350000, -0.075, ['B', 'C', 'W']],
    ['wrc01', 'Subaru Impreza WRC', '2.0 turbo · 300 KM', 'WRC 2.0T', 2001, 18000, 2200000, -0.074, ['B']],
    ['polo', 'Volkswagen Polo R WRC', '1.6 turbo · 315 KM', 'WRC 1.6T', 2015, 11000, 3800000, -0.085, ['B']],
    ['t16', 'Peugeot 205 T16', '1.8 turbo · 450 KM', 'Grupa B', 1985, 14000, 5500000, -0.076, ['B']],
    ['yaris', 'Toyota GR Yaris Rally1', '1.6 turbo · 380 KM', 'Rally1', 2024, 6000, 6000000, -0.1, ['W']],
    ['quattro', 'Audi Sport Quattro S1', '2.1 turbo · 475 KM', 'Grupa B', 1985, 9000, 9500000, -0.08, ['B']]
  ].map(([key, name, engine, klasa, rok, odo, price, factor, events]) => ({ key, name, engine, klasa, rok, odo, price, factor, events }));
  CATALOG.forEach((m) => { if (!OWN[m.key]) OWN[m.key] = [m.klasa, m.klasa]; });
  const classOf = (carId, type) => (OWN[carId] || OWN.rent)[official(type) ? 1 : 0];

  // ---- wyższe poziomy: osobni kierowcy, zespoły i rajdówki (wszystko zmyślone poza modelami aut)
  // Numer bota w całej grze: 0–28 amatorzy, 100+ krajowi, 200+ kontynentalni, 300+ światowi.
  const PRO = {
    B: {
      base: 100, overall: 45, rep: 80, km: 3000,
      first: 'Adrian Borys Czesław Damian Ernest Franciszek Gustaw Henryk Ignacy Julian Konrad Leon Marcel Norbert Olgierd Patryk Remigiusz Seweryn Tadeusz Wiktor Zenon Aleksander Bruno Cyprian Dominik Edyta Fabian Gracjan Halina'.split(' '),
      last: 'Arendt Bielski Czerwiński Dobosz Ferenc Grabowski Hajduk Iwański Jarosz Kalinowski Lenart Maciejak Niemiec Olszak Pawlicki Rogala Sadowski Tokarz Urbaniak Walczyk Zawada Bednarz Cichy Drozd Gołąb Kruszyna Ostrowski Piasecki Wolski'.split(' '),
      teams: [['Orlik Rally Team', 'Rzeszów'], ['Stalowa Pętla', 'Gliwice'], ['Mazovia Speed', 'Warszawa'], ['Sudety Rally', 'Kłodzko'], ['Bałtyk Motorsport', 'Gdynia'], ['Wrocław Rally Lab', 'Wrocław'], ['Beskid Racing', 'Bielsko-Biała'], ['Lubelska Szutrówka', 'Lublin'], ['Kielce Gravel', 'Kielce'], ['Poznań Performance', 'Poznań']],
      who: 'Zespół krajowy z pełnym etatem i własną serwisówką.',
      cars: [['Citroën C2', 'N2'], ['Peugeot 206', 'N2'], ['Honda Civic', 'N3'], ['Renault Clio', 'N3'], ['Suzuki Swift', 'A5'], ['Citroën Saxo', 'A5'], ['Mitsubishi Lancer Evo', 'N4'], ['Subaru Impreza', 'N4']]
    },
    C: {
      base: 200, overall: 60, rep: 300, km: 14000,
      first: 'Alessio Bastien Carlos Dario Emil Florian Gaël Hannes Iker Jonas Kasper Lorenzo Matthias Nils Oriol Pascal Quentin Rui Stefan Tiago Ulrik Vincent Wim Xavier Yannick Zoran Anders Bruna Clara'.split(' '),
      last: 'Albrecht Bianchi Costa Delorme Eriksen Fontana Garrido Holm Ibarra Jansen Keller Lombardi Moreau Novak Oliveira Peeters Ricci Santoro Thaler Urquijo Vidal Weiss Ziegler Brandt Carvalho Dubois Ferrand Grimaldi Haas'.split(' '),
      teams: [['Adriatic Rally', 'Rijeka'], ['Iberia Motorsport', 'Girona'], ['Alpenwerk', 'Innsbruck'], ['Scuderia Ponte', 'Werona'], ['Nordsee Rallye', 'Hamburg'], ['Lusitana Sport', 'Porto'], ['Atelier Vosges', 'Épinal'], ['Flanders Stage', 'Ypres'], ['Tatra Line', 'Poprad'], ['Balkan Gravel', 'Nisz']],
      who: 'Zawodowy zespół objeżdżający cały kontynent.',
      cars: [['Renault Clio Rally5', 'Rally5'], ['Ford Fiesta Rally5', 'Rally5'], ['Peugeot 208 Rally4', 'Rally4'], ['Opel Corsa Rally4', 'Rally4'], ['Ford Fiesta Rally3', 'Rally3'], ['Renault Clio Rally3', 'Rally3'], ['Škoda Fabia Rally2', 'Rally2'], ['Citroën C3 Rally2', 'Rally2']]
    },
    W: {
      base: 300, overall: 75, rep: 600, km: 32000,
      first: 'Aaro Benat Callum Daichi Eetu Facundo Gethin Hamish Ilmari Joaquín Kenji Lasse Mikko Nicolás Otto Pekka Ronan Sami Taavi Urho Veikko Wyatt Yuto Arvid Birk Cian Diego Elina Freya'.split(' '),
      last: 'Aaltonen Benavides Crawford Endo Forsberg Gallagher Heikkilä Iturbe Juvonen Kallas Lindqvist Macrae Nakagawa Ortega Pihlaja Quiroga Rautio Sutherland Tamm Ueda Virtanen Whitlock Yamane Ahonen Brevik Cordero Dahl Eskola Furuta'.split(' '),
      teams: [['Aurora Works', 'Jyväskylä'], ['Kiso Racing', 'Nagoja'], ['Highland Motorsport', 'Inverness'], ['Pampa Factory', 'Córdoba'], ['Baltic Apex', 'Tartu'], ['Fjell Rallysport', 'Lillehammer'], ['Savanna Stage', 'Nairobi'], ['Outback Works', 'Perth'], ['Sierra Uno', 'Guadalajara'], ['Monte Corsa', 'Gap']],
      who: 'Zespół fabryczny albo tuż obok fabryki.',
      cars: [['Toyota GR Yaris Rally1', 'Rally1'], ['Hyundai i20 Rally1', 'Rally1'], ['Ford Puma Rally1', 'Rally1'], ['Škoda Fabia Rally2', 'Rally2'], ['Toyota GR Yaris Rally2', 'Rally2'], ['Ford Fiesta Rally3', 'Rally3']]
    }
  };
  const levelOf = (g) => g >= 300 ? 'W' : g >= 200 ? 'C' : g >= 100 ? 'B' : null;
  const baseOf = (type) => PRO[type] ? PRO[type].base : 0;
  const proName = (type, i) => `${PRO[type].first[i]} ${PRO[type].last[(i * 7) % 29]}`;
  const botName = (g) => levelOf(g) ? proName(levelOf(g), g - PRO[levelOf(g)].base) : E.NAMES[g];
  const ALL = Array.from({ length: 29 }, (_, i) => i).concat(...Object.keys(PRO).map((t) => Array.from({ length: 29 }, (_, i) => PRO[t].base + i)));
  const botIndex = (name) => { const g = ALL.find((k) => botName(k) === name); return g === undefined ? -1 : g; };
  function proCar(type, i) {
    const garage = E.rng(2026 + PRO[type].base), cars = PRO[type].cars;
    let car;
    for (let k = 0; k <= i; k++) car = cars[Math.floor(garage() * cars.length)];
    return car;
  }

  function field(type, seed) {
    const r = E.rng((seed ^ 0x2b7e1516) >>> 0), garage = E.rng(2026);
    return Array.from({ length: 29 }, (_, i) => {
      // Każdy bot ma swoje auto na stałe; opony i termin zgłoszenia zmieniają się co rajd.
      let car = CARS[Math.floor(garage() * CARS.length)];
      if (PRO[type]) { const c = proCar(type, i); car = [c[0], c[1], c[1]]; }
      const winter = r() < 0.18;
      const state = Math.round((winter ? 65 : 40) + r() * (winter ? 30 : 55));
      const comp = COMPOUNDS[Math.floor(r() * 3)];
      // Im bliżej startu, tym więcej zgłoszeń.
      const lead = LAST + Math.pow(r(), 2) * (DAY - LAST);
      return { car: car[0], klasa: car[official(type) ? 2 : 1], tyre: winter ? 'zimowe' : 'letnie', state, compound: official(type) ? comp : 'drogowa', lead };
    });
  }

  // ---- pojazdy botów: model jak w stawce, do tego rocznik, przebieg i silnik (dane robocze)
  const ENGINES = {
    'Fiat Seicento': '1.1 · 54 KM', 'Peugeot 106': '1.4 · 75 KM', 'Citroën Saxo': '1.4 · 75 KM', 'Suzuki Swift': '1.3 · 85 KM',
    'Peugeot 206': '1.4 · 75 KM', 'Opel Corsa': '1.4 · 90 KM', 'Ford Fiesta': '1.4 · 80 KM', 'Honda Civic': '1.6 · 125 KM', 'Citroën C2': '1.4 · 75 KM',
    'Mitsubishi Lancer Evo': '2.0 turbo · 280 KM', 'Subaru Impreza': '2.0 turbo · 265 KM', 'Renault Clio Rally5': '1.3 turbo · 180 KM', 'Ford Fiesta Rally5': '1.0 turbo · 180 KM',
    'Peugeot 208 Rally4': '1.2 turbo · 210 KM', 'Opel Corsa Rally4': '1.2 turbo · 210 KM', 'Ford Fiesta Rally3': '1.5 turbo · 215 KM', 'Renault Clio Rally3': '1.3 turbo · 260 KM',
    'Škoda Fabia Rally2': '1.6 turbo · 290 KM', 'Citroën C3 Rally2': '1.6 turbo · 285 KM', 'Toyota GR Yaris Rally2': '1.6 turbo · 290 KM',
    'Toyota GR Yaris Rally1': '1.6 turbo · 380 KM', 'Hyundai i20 Rally1': '1.6 turbo · 380 KM', 'Ford Puma Rally1': '1.6 turbo · 380 KM',
    'Renault Clio': '2.0 · 172 KM', 'BMW E36': '1.8 · 115 KM', 'Volkswagen Golf': '2.0 · 115 KM', 'Mazda MX-5': '1.8 · 140 KM'
  };
  function botVehicle(idx) {
    const r = E.rng(5000 + idx), level = levelOf(idx);
    if (level) {
      const [name, cls] = proCar(level, idx - PRO[level].base);
      return { name, kjs: '—', cyc: cls, level, rok: (level === 'B' ? 2003 : 2020) + Math.floor(r() * (level === 'B' ? 14 : 7)), odo: 3000 + Math.floor(r() * 45000), engine: ENGINES[name] };
    }
    const garage = E.rng(2026);
    let car;
    for (let k = 0; k <= idx; k++) car = CARS[Math.floor(garage() * CARS.length)];
    return { name: car[0], kjs: car[1], cyc: car[2], rok: 1997 + Math.floor(r() * 12), odo: 60000 + Math.round(r() * 200) * 1000 + Math.floor(r() * 999), engine: ENGINES[car[0]] };
  }

  // ---- świat botów: zespoły i karty zawodników (dane robocze, zmyślone)
  // [nazwa, miasto, kim są, skąd, dlaczego rajdy, ilu zawodników]
  const TEAMS = [
    ['Garaż Pod Lipą', 'Kraków', 'Trzech sąsiadów i jeden kanał w garażu.', 'Nowa Huta', 'Bo sobota na placu jest tańsza niż terapia.', 3],
    ['Solny Team', 'Wieliczka', 'Ekipa z warsztatu blacharskiego.', 'Wieliczka', 'Chcą sprawdzić w boju to, co sami klepią.', 3],
    ['Tarnina Rally', 'Tarnów', 'Rodzinny zespół: rodzeństwo i kuzyni.', 'okolice Tarnowa', 'Dziadek jeździł, więc teraz kolej na nich.', 3],
    ['Bieg Wsteczny', 'Bochnia', 'Koledzy z technikum samochodowego.', 'Bochnia', 'Żeby w końcu przestać jeździć w grach.', 3],
    ['Klub Pachołka', 'Skawina', 'Amatorzy, którzy nie biorą się zbyt poważnie.', 'Skawina', 'Dla zabawy i kiełbasy po rajdzie.', 2],
    ['Podgórze Motorsport', 'Kraków', 'Mały zespół z dużymi planami.', 'Podgórze', 'Celują w oficjalne cykle.', 3],
    ['Myśliborki Sport', 'Myślenice', 'Górale od ciasnych nawrotów.', 'Myślenice', 'Kręte drogi mają pod domem.', 3],
    ['Nocna Zmiana', 'Niepołomice', 'Ludzie z trzech zmian w jednej fabryce.', 'Niepołomice', 'Po nocce nic tak nie budzi jak ręczny.', 3],
    ['Żwirownia Crew', 'Krzeszowice', 'Fani szutru i błota.', 'Krzeszowice', 'Im bardziej sypie spod kół, tym lepiej.', 3],
    ['Agrafka Racing', 'Tyniec', 'Analitycy z arkuszami i stoperem.', 'Tyniec', 'Chcą udowodnić, że liczby wygrywają z brawurą.', 3]
  ];
  const AGES = [19, 22, 24, 27, 29, 31, 34, 38, 43, 51];
  function hashText(t) { return Array.from(t).reduce((a, c) => (Math.imul(a, 31) + c.charCodeAt(0)) >>> 0, 7); }
  const teams = () => TEAMS.map(([name, city, who, from, why]) => ({ name, city, who, from, why }))
    .concat(...Object.values(PRO).map((p) => p.teams.map(([name, city]) => ({ name, city, who: p.who, from: city, why: 'Rajdy to ich praca.' }))));
  // Zawodnik idx (0–28): zespół, wiek, miasto i przejechane dotąd km.
  function profile(idx, name) {
    const level = levelOf(idx), p = level && PRO[level];
    let k = level ? idx - p.base : idx, t = 0;
    while (k >= TEAMS[t][5]) { k -= TEAMS[t][5]; t++; }
    const r = E.rng(hashText(name));
    const age = AGES[Math.floor(r() * AGES.length)], x = r();
    if (level) return { team: p.teams[t][0], city: p.teams[t][1], age, km: Math.round(p.km * (1 + x)), overall: p.overall + Math.floor(r() * 16), rep: p.rep + Math.floor(r() * p.rep) };
    return { team: TEAMS[t][0], city: TEAMS[t][1], age, km: Math.round(Math.pow(x, 2) * 600) };
  }

  // ---- komentarze (bez form męskich i żeńskich)
  const C = {
    win: ['Weszło idealnie. Nie ruszam niczego.', 'Każdy nawrót jak po sznurku.', 'To był ten przejazd. Proszę o powtórkę.', 'Ręczny, gaz, meta. Tak to ma wyglądać.', 'Czuć było każdy centymetr asfaltu.', 'Nie pytajcie jak. Nie mam pojęcia.', 'Dziś auto jedzie samo.', 'Czysto i szybko. Rzadki zestaw.'],
    top: ['Dobre tempo, jest jeszcze zapas.', 'Jedna szykana za szeroko, reszta gra.', 'Blisko czuba. Trzeba to utrzymać.', 'Hamowania w punkt.', 'Fajnie się dziś klei.', 'Jeszcze pół sekundy leży na drugim nawrocie.', 'Silnik ciągnie, głowa chłodna.', 'Jest rytm. Nie psuć.', 'Na wyjściach mogło być odważniej.', 'Kto jedzie szybciej, ten chyba skraca.', 'Podium pachnie.', 'Równo z planem.'],
    mid: ['Bez przygód, ale i bez błysku.', 'Za grzecznie na hamowaniu.', 'Środek stawki. Wiem, gdzie tracę.', 'Nawrót na ręcznym wyszedł połowicznie.', 'Dwójka za długo, trójka za krótko.', 'Trasa w głowie, teraz trzeba dołożyć.', 'Auto podsterowne na ciasnych.', 'Przejazd do zapamiętania i zapomnienia.', 'Mogło być gorzej. Mogło być dużo lepiej.', 'Szykana mnie przyhamowała.', 'Czysto. Czasem to wystarczy.', 'Jeszcze się rozgrzewam.', 'Za dużo kierownicy, za mało gazu.', 'Wyjście z beczki do poprawki.', 'Spokojnie, meta jest daleko.', 'Gdzieś uciekła sekunda i nie wiem gdzie.', 'Linia była, odwagi zabrakło.', 'Ręce robią, auto nie zawsze słucha.', 'Jedzie się dobrze, zegar mówi co innego.', 'Sprzęgło śmierdzi, ale działa.', 'Po zapoznaniu wyglądało na szybsze.', 'Kibice machali. Nie wiem czemu.'],
    back: ['Jedzie się jak taczką.', 'Za ostrożnie. O wiele za ostrożnie.', 'Pomyliły mi się bramki na moment.', 'Tu trzeba treningu, nie wymówek.', 'Najważniejsze, że w jednym kawałku.', 'Inni mają chyba krótszą trasę.', 'Gubię się na nawrotach.', 'Auto ma tyle lat, że należy mu się szacunek.', 'Zgasło przed startem w głowie i tak zostało.', 'Następna próba będzie moja. Chyba.', 'Uczę się. Drogo, ale uczę.', 'Meta jest, godność w drodze.'],
    pacholek: ['Pachołek. Mój. Pięć sekund w plecy.', 'Zahaczony słupek na szykanie.', 'Gumowy przeciwnik wygrał tę rundę.', 'Za ciasno wejście i pachołek leci.', 'Lusterko przytuliło pachołek.', 'Sędzia widział. Niestety.', 'Ten pachołek stał w złym miejscu. Serio.', 'Centymetry. Drogie centymetry.'],
    przestrzelenie: ['Za późny hamulec. Prosto zamiast w lewo.', 'Zakręt był. Mnie w nim nie było.', 'Przestrzelone hamowanie, wsteczny i od nowa.', 'Wyjazd poza trasę, powrót przez trawę.', 'Chciało się urwać sekundę, poszło dziesięć.', 'Nawrót minięty o długość auta.'],
    obrot: ['Obróciło mnie na wyjściu. Wstyd.', 'Ręczny za mocno, stoimy tyłem do kierunku jazdy.', 'Piękny piruet, szkoda że na czas.', 'Tył uciekł i nie wrócił.', 'Wsteczny, jedynka, przeprosiny.', 'Za dużo gazu na zimnym asfalcie.', 'Kółko gratis. Piętnaście sekund.'],
    uszkodzenie: ['Coś chrupnęło w zawieszeniu.', 'Krawężnik był twardszy od planu.', 'Stuka z przodu. Nie chcę wiedzieć co.', 'Koło dostało. Dojechane na słowo honoru.', 'Zderzak został na trasie.', 'Mechanik będzie miał wieczór.'],
    worn: ['Opony skończone, jadę na drutach.', 'Na tych gumach to taniec, nie jazda.', 'Przód płynie przy każdym skręcie.', 'Bieżnik istnieje już tylko w papierach.'],
    winter: ['Na zimówkach każde hamowanie to loteria.', 'Zimówki grzeją się i zaczynają płynąć.', 'Następnym razem letnie, bez dyskusji.', 'Zimówki na tym asfalcie się ślizgają.', 'Guma za miękka, auto pływa.', 'Zimowe opony to był kompromis. Zły.'],
    hot: ['Pełny ogień. Aż ręce się trzęsą.', 'Na granicy w każdym zakręcie.', 'Bez hamulców w głowie. Działa, na razie.'],
    calm: ['Na razie z rezerwą. Dojechać i liczyć.', 'Spacerowo, ale bez strat na błędach.']
  };
  const pick = (seed, i, stage, n) => Math.floor(E.rng((seed + i * 977 + stage * 7919 + 13) >>> 0)() * n);

  // rows: klasyfikacja próby od najszybszego; każdy wiersz ma idx (0..28 bot, 29+ zespół),
  // err, state i aggr, jeśli są znane. Zwraca komentarze w tej samej kolejności, w miarę bez powtórek.
  function comments(seed, stage, rows) {
    const used = new Set();
    return rows.map((x, place) => {
      let pool;
      if (x.err) pool = C[x.err.type];
      else if (place === 0) pool = C.win;
      else {
        pool = place < 8 ? C.top : place < 22 ? C.mid : C.back;
        const extra = x.state != null && x.state < 35 ? C.worn : x.tyre === 'zimowe' ? C.winter : x.aggr >= 9 ? C.hot : x.aggr && x.aggr <= 3 ? C.calm : null;
        if (extra && pick(seed, x.idx, stage + 100, 2) === 0) pool = extra;
      }
      const from = pick(seed, x.idx, stage, pool.length);
      // Gdy mała pula się wyczerpie, bierzemy komentarz z puli wg miejsca.
      const order = pool.map((_, k) => pool[(from + k) % pool.length]).concat(x.err ? [] : place < 8 ? C.top : place < 22 ? C.mid : C.back);
      const text = order.find((t) => !used.has(t)) || order[0];
      used.add(text);
      return text;
    });
  }

  // Numery startowe 1..30 losowane osobno dla każdego rajdu; indeks 29 to nasz kierowca.
  // Załogi ruszają na próbę w kolejności numerów, co `interval` sekund.
  function slots(seed) {
    const r = E.rng((seed ^ 0x6c8e9cf5) >>> 0), s = Array.from({ length: 30 }, (_, i) => i);
    for (let i = 29; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [s[i], s[j]] = [s[j], s[i]]; }
    return s;
  }

  const api = { CATALOG, CARS, field, slots, classOf, comments, COMMENTS: C, teams, profile, botVehicle, ENGINES, official, PRO, baseOf, botName, botIndex, proName };
  if (typeof module !== 'undefined') module.exports = api; else root.Field = api;
})(this);
