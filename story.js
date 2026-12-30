// Ilustracje do odpraw: własne, proste sceny w SVG (bez marek i prawdziwych postaci).
(() => {
  const A = 'var(--accent)', T = 'var(--text)', M = 'var(--muted)', L = 'var(--line)', P = 'var(--panel)';
  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const txt = (x, y, s, size = 11, fill = M, extra = '') => `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" font-weight="700" ${extra}>${s}</text>`;
  const mid = 'text-anchor="middle"';
  // Sylwetka rajdówki, przód w prawo. (x, y) to lewy dolny róg, s to skala.
  const car = (x, y, s = 1, body = A) => `<g transform="translate(${x} ${y}) scale(${s})">
    <path d="M4-14 L8-30 L30-34 L48-52 L94-52 L116-34 L140-29 L146-14 L138-10 L12-10 Z" fill="${body}"/>
    <path d="M38-35 L52-47 L70-47 L70-35 Z M76-47 L91-47 L106-35 L76-35 Z" fill="#111417"/>
    <path d="M44-56 H64 V-52 H44 Z M2-34 H16 V-30 H4 Z" fill="${body}"/>
    <circle cx="36" cy="-11" r="13" fill="#111417"/><circle cx="36" cy="-11" r="5" fill="${M}"/>
    <circle cx="114" cy="-11" r="13" fill="#111417"/><circle cx="114" cy="-11" r="5" fill="${M}"/>
    <path d="M138-27 L147-24 L145-19 L136-21 Z" fill="#ffe7b0"/></g>`;
  const road = (y) => `<path d="M0 ${y} H320" stroke="${L}" stroke-width="2"/><path class="dash" d="M0 ${y + 9} H320" stroke="${M}" stroke-width="2" stroke-dasharray="22 18"/>`;
  const checker = (x, y, cols, rows, a) => Array.from({ length: cols * rows }, (_, i) => ((i % cols) + Math.floor(i / cols)) % 2 ? '' : `<rect x="${x + (i % cols) * a}" y="${y + Math.floor(i / cols) * a}" width="${a}" height="${a}" fill="${T}" opacity=".85"/>`).join('');
  const cone = (x, y) => `<path d="M${x} ${y} l6-18 l6 18 Z" fill="${A}"/><path d="M${x - 3} ${y} h18" stroke="${A}" stroke-width="3"/>`;
  const person = (x, y, c) => `<circle cx="${x}" cy="${y}" r="17" fill="${c}"/><path d="M${x - 9} ${y - 3} h22 v8 h-22 Z" fill="#111417"/><path d="M${x - 28} ${y + 58} q4-36 28-36 q24 0 28 36 Z" fill="${c}"/>`;

  const ART = {
    garage: () => `<path d="M46 132 V44 L160 14 L274 44 V132" fill="none" stroke="${L}" stroke-width="4"/>
      <path d="M62 56 H258 M62 68 H258" stroke="${L}" stroke-width="3"/><circle cx="160" cy="34" r="6" fill="#ffe7b0"/><path class="glow" d="M160 40 L100 132 H220 Z" fill="#ffe7b0" opacity=".08"/>
      ${car(86, 132)}${road(133)}`,
    stage: () => `<path d="M0 60 L60 30 L120 58 L190 22 L260 54 L320 36 V132 H0 Z" fill="${P}"/>
      <path d="M150 62 C230 74 80 96 210 132 L110 132 C40 100 180 82 140 62 Z" fill="#111417"/>
      ${cone(96, 122)}${cone(214, 112)}${cone(178, 78)}<g class="drive">${car(112, 130, 0.55)}</g>`,
    signup: () => `<rect x="80" y="16" width="160" height="128" rx="8" fill="${P}" stroke="${L}"/>${txt(160, 40, 'ZGŁOSZENIE', 13, T, mid)}
      ${[0, 1, 2].map((i) => `<rect x="98" y="${54 + i * 22}" width="12" height="12" fill="none" stroke="${M}"/><path d="M118 ${60 + i * 22} H220" stroke="${L}" stroke-width="4"/>`).join('')}
      <path d="M99 59 l4 5 l8-11" fill="none" stroke="${A}" stroke-width="3"/><rect class="pulse" x="112" y="120" width="96" height="18" rx="4" fill="${A}"/>${txt(160, 133, 'ZAPISZ', 11, 'var(--on-accent)', mid)}`,
    money: (o) => `${[0, 1, 2].map((i) => `<g transform="rotate(${-8 + i * 8} 110 90)"><rect x="56" y="${56 + i * 12}" width="108" height="54" rx="6" fill="${P}" stroke="${A}" stroke-width="2"/><circle cx="110" cy="${83 + i * 12}" r="13" fill="none" stroke="${A}" stroke-width="2"/></g>`).join('')}
      ${txt(244, 78, esc(o.sum || ''), 20, A, mid)}${txt(244, 98, esc(o.label || ''), 10, M, mid)}`,
    dial: () => `<path d="M70 126 A90 90 0 0 1 250 126" fill="none" stroke="${L}" stroke-width="16"/>
      <path d="M214 57 A90 90 0 0 1 250 126" fill="none" stroke="#e0533d" stroke-width="16"/>
      <path class="needle" d="M160 126 L160 50" stroke="${A}" stroke-width="5" stroke-linecap="round"/><circle cx="160" cy="126" r="10" fill="${A}"/>
      ${txt(70, 148, 'ZACHOWAWCZO', 10, M, mid)}${txt(250, 148, 'FLAT OUT', 10, M, mid)}`,
    tyres: () => [[96, '#ffb000', 'LETNIE'], [224, '#8ec5ff', 'ZIMOWE']].map(([x, c, l]) => `<circle cx="${x}" cy="74" r="50" fill="#111417"/><circle cx="${x}" cy="74" r="44" fill="none" stroke="${M}" stroke-width="7" stroke-dasharray="${l === 'LETNIE' ? '18 6' : '5 5'}"/><circle cx="${x}" cy="74" r="24" fill="${P}" stroke="${c}" stroke-width="3"/>${txt(x, 146, l, 11, c, mid)}`).join(''),
    telemetry: () => `<rect x="30" y="14" width="260" height="126" fill="${P}" stroke="${L}"/>${[44, 74, 104].map((y) => `<path d="M30 ${y} H290" stroke="${L}"/>`).join('')}
      <polyline class="trace" points="40,118 72,104 100,110 132,80 165,88 196,58 228,66 280,30" fill="none" stroke="${A}" stroke-width="3"/>
      <polyline points="40,70 72,78 100,62 132,66 165,52 196,72 228,96 280,108" fill="none" stroke="${M}" stroke-width="2" stroke-dasharray="4 4"/>${txt(40, 30, 'TELEMETRIA', 10)}`,
    flag: (o) => `<path d="M78 12 V150" stroke="${M}" stroke-width="5"/>${checker(82, 16, 8, 5, 15)}
      ${txt(262, 82, esc(o.place || 'META'), 30, A, mid)}${txt(262, 104, esc(o.label || ''), 10, M, mid)}`,
    licence: (o) => `<g transform="rotate(-4 160 80)"><rect x="54" y="22" width="212" height="118" rx="10" fill="${P}" stroke="${A}" stroke-width="3"/>
      <rect x="54" y="22" width="212" height="26" rx="10" fill="${A}"/>${txt(68, 40, 'LICENCJA SPORTOWA', 12, 'var(--on-accent)')}
      <rect x="68" y="60" width="46" height="58" fill="${L}"/><circle cx="91" cy="80" r="11" fill="${M}"/><path d="M73 118 q4-24 18-24 q14 0 18 24 Z" fill="${M}"/>
      ${txt(126, 74, esc(o.name || ''), 12, T)}${txt(126, 90, 'KIEROWCA', 9)}${txt(126, 126, esc(o.cls || 'A'), o.cls && o.cls.length > 1 ? 16 : 30, A)}
      <g class="stamp"><circle cx="234" cy="112" r="20" fill="none" stroke="#e0533d" stroke-width="3"/>${txt(234, 116, 'WYDANO', 8, '#e0533d', mid)}</g></g>`,
    shop: () => `${car(16, 120, 0.8, M)}${car(178, 120, 0.8)}${road(121)}
      ${[[74, '?'], [236, 'NA SPRZEDAŻ']].map(([x, l]) => `<rect x="${x - 46}" y="22" width="92" height="24" rx="4" fill="${P}" stroke="${L}"/>${txt(x, 38, l, 10, T, mid)}`).join('')}`,
    pilot: () => `<g transform="rotate(5 160 80)"><rect x="90" y="12" width="140" height="136" rx="6" fill="#e9e2cf"/>${[36, 52, 68, 84, 100, 116, 132].map((y) => `<path d="M102 ${y} H218" stroke="#c9bfa3"/>`).join('')}
      ${['L3 dł ! 80', 'P5 → L2 zac', '150 szczyt', 'P2 !! nie tnij'].map((t, i) => txt(106, 50 + i * 28, t, 14, '#2b3138', 'font-family="monospace"')).join('')}</g>`,
    team: () => `${person(118, 62, A)}${person(204, 62, M)}${txt(161, 148, 'ZESPÓŁ', 11, M, mid)}`,
    world: () => `<circle cx="160" cy="80" r="62" fill="${P}" stroke="${A}" stroke-width="2"/><path d="M98 80 H222 M160 18 V142 M112 42 Q160 66 208 42 M112 118 Q160 94 208 118" fill="none" stroke="${L}" stroke-width="2"/>
      <ellipse cx="160" cy="80" rx="30" ry="62" fill="none" stroke="${L}" stroke-width="2"/>${[[132, 60], [178, 72], [150, 108], [196, 104]].map(([x, y]) => `<circle class="pulse" cx="${x}" cy="${y}" r="5" fill="${A}"/>`).join('')}`
  };

  window.STORY_ART = (name, opts = {}) => `<svg viewBox="0 0 320 160" role="img" aria-hidden="true" font-family="Barlow,system-ui,sans-serif">${ART[name](opts)}</svg>`;
})();
