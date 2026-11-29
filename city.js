// Город Бипа: карта «немного сверху и немного сбоку». Улицы, районы, светофоры, машинки едут.
// Солнце переключает день и ночь, ёлка в центре ведёт к окошкам.
(() => {
  const VW = 1500, VH = 900;
  const K = .38, S = .56, OX = -40, OY = 175;   // косая проекция: v уходит вниз и чуть вправо
  // лёгкая перспектива: дальние улицы чуть сходятся к горизонту (прямые остаются прямыми)
  const HZ = 150, CXP = 750, PF = v => 2600 / (3500 - v);
  const P = (u, v, z = 0) => { const k = PF(v); return [CXP + (OX + u + K * v - CXP) * k, HZ + (OY + S * v - z - HZ) * k]; };
  const f = n => Math.round(n * 10) / 10;
  const pts = a => a.map(([x, y]) => f(x) + ',' + f(y)).join(' ');
  const NIGHT = '#1a2463';

  function hex(c) { c = c.replace('#', ''); return [0, 2, 4].map(i => parseInt(c.slice(i, i + 2), 16)); }
  function mix(a, b, t) { const A = hex(a), B = hex(b); return '#' + A.map((x, i) => Math.round(x + (B[i] - x) * t).toString(16).padStart(2, '0')).join(''); }
  const dark = (c, t = .62) => mix(c, NIGHT, t);
  const paint = (d, n) => `class="p" style="--d:${d};--n:${n ?? dark(d)}"`;
  function rng(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }

  // ---------- слои по глубине ----------
  // Всё стоящее сортируется по северному краю (v0): что целиком южнее машинки, рисуется поверх неё.
  const BUCKET = 20, BMIN = -10, BMAX = 130;
  const layers = { L: {} };
  const bucketOf = v => Math.max(BMIN, Math.min(BMAX, Math.floor(v / BUCKET)));
  function add(v0, svg) { const b = bucketOf(v0); layers.L[b] = (layers.L[b] || '') + svg; }

  // ---------- земля, улицы ----------
  function quad(u0, v0, u1, v1, d, n, extra = '') {
    return `<polygon ${paint(d, n)} points="${pts([P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1)])}" ${extra}/>`;
  }
  function circle(cu, cv, r, d, n, z = 0) {
    const a = [];
    for (let i = 0; i < 48; i++) { const t = i / 48 * Math.PI * 2; a.push(P(cu + Math.cos(t) * r, cv + Math.sin(t) * r, z)); }
    return `<polygon ${paint(d, n)} points="${pts(a)}"/>`;
  }
  const HSTREETS = [300, 620, 940, 1260];
  const VSTREETS = [120, 560, 1000];
  const PLAZA = [560, 620];
  function streets() {
    let s = '';
    const ROAD = '#a7b1e4', ROADN = '#3d4889', SIDE = '#e3e8fb';
    for (const v of HSTREETS) s += quad(-1600, v - 52, 3200, v + 52, SIDE, '#56619e');
    for (const u of VSTREETS) s += quad(u - 52, -60, u + 52, 2300, SIDE, '#56619e');
    for (const v of HSTREETS) s += quad(-1600, v - 40, 3200, v + 40, ROAD, ROADN);
    for (const u of VSTREETS) s += quad(u - 40, -60, u + 40, 2300, ROAD, ROADN);
    for (const v of HSTREETS) s += `<polyline points="${pts([P(-1600, v), P(3200, v)])}" fill="none" stroke="#f4f6ff" stroke-width="3" stroke-dasharray="26 22" opacity=".6"/>`;
    for (const u of VSTREETS) s += `<polyline points="${pts([P(u, -60), P(u, 2300)])}" fill="none" stroke="#f4f6ff" stroke-width="3" stroke-dasharray="20 22" opacity=".6"/>`;
    // зебры у перекрёстков
    for (const u of VSTREETS) for (const v of HSTREETS) {
      if (u === PLAZA[0] && v === PLAZA[1]) continue;
      for (let i = 0; i < 5; i++) s += quad(u - 34 + i * 15, v - 64, u - 26 + i * 15, v - 46, '#f4f6ff', '#8f98cc');
    }
    return s;
  }
  function plaza() {
    let s = circle(PLAZA[0], PLAZA[1], 152, '#e3e8fb', '#56619e') + circle(PLAZA[0], PLAZA[1], 140, '#a7b1e4', '#3d4889');
    s += `<polygon fill="none" stroke="#f4f6ff" stroke-width="3" stroke-dasharray="18 16" opacity=".6" points="${pts(Array.from({ length: 48 }, (_, i) => { const t = i / 48 * Math.PI * 2; return P(PLAZA[0] + Math.cos(t) * 112, PLAZA[1] + Math.sin(t) * 112); }))}"/>`;
    s += circle(PLAZA[0], PLAZA[1], 86, '#c3cdf0', '#4a558f') + circle(PLAZA[0], PLAZA[1], 84, '#f7f9ff', '#6a76b4', 5);
    return s;
  }

  // ---------- дома ----------
  function box(u0, v0, u1, v1, h, wall, roof, o = {}) {
    const vm = (v0 + v1) / 2, rh = o.flat ? 0 : (o.rh ?? 34);
    const west = dark(wall, .25);
    let s = `<g class="tap house" data-id="${o.id || 'house'}">`;
    s += `<polygon ${paint(mix(wall, '#7f89c9', .28), dark(west, .6))} points="${pts([P(u0, v0), P(u0, v1), P(u0, v1, h), P(u0, v0, h)])}"/>`;
    s += `<polygon ${paint(wall)} points="${pts([P(u0, v1), P(u1, v1), P(u1, v1, h), P(u0, v1, h)])}"/>`;
    // окна на фасаде
    const [fx0, fy] = P(u0, v1);
    const w = u1 - u0, cols = Math.max(1, Math.floor((w - 20) / 42)), rows = Math.max(1, Math.floor((h - 18) / 40));
    const r = rng(Math.round(u0 * 7 + v0 * 3));
    const step = (w - 20) / cols;
    for (let c = 0; c < cols; c++) for (let rr = 0; rr < rows; rr++) {
      if (o.door && rr === rows - 1 && c === Math.floor(cols / 2)) continue;
      const lit = r() > .25;
      s += `<rect class="win p" style="--d:#d6e4ff;--n:${lit ? '#ffd98a' : '#39448a'}" x="${f(fx0 + 10 + c * step + step / 2 - 9)}" y="${f(fy - h + 12 + rr * 40)}" width="18" height="22" rx="4"/>`;
    }
    if (o.door) s += `<rect ${paint(o.doorColor || '#6b6ab0')} x="${f(fx0 + w / 2 - (o.door === 'wide' ? 34 : 11))}" y="${f(fy - (o.door === 'wide' ? 52 : 34))}" width="${o.door === 'wide' ? 68 : 22}" height="${o.door === 'wide' ? 52 : 34}" rx="${o.door === 'wide' ? 6 : 10}"/>`;
    if (o.door === 'wide') for (let i = 1; i < 5; i++) s += `<line x1="${f(fx0 + w / 2 - 32)}" x2="${f(fx0 + w / 2 + 32)}" y1="${f(fy - 52 + i * 10)}" y2="${f(fy - 52 + i * 10)}" stroke="#fff" stroke-opacity=".25" stroke-width="2"/>`;
    // крыша
    if (rh) {
      s += `<polygon ${paint('#f6f8ff', '#8a93c8')} points="${pts([P(u0, v0, h), P(u1, v0, h), P(u1, vm, h + rh), P(u0, vm, h + rh)])}"/>`;
      s += `<polygon ${paint(mix(roof, '#ffffff', .1))} points="${pts([P(u0, vm, h + rh), P(u1, vm, h + rh), P(u1, v1, h), P(u0, v1, h)])}"/>`;
      s += `<polygon ${paint(dark(roof, .2))} points="${pts([P(u0, v0, h), P(u0, v1, h), P(u0, vm, h + rh)])}"/>`;
      s += `<polyline points="${pts([P(u0, v1, h), P(u1, v1, h)])}" stroke="#f6f8ff" stroke-width="5" stroke-linecap="round" fill="none" class="snowline"/>`;
      if (o.chimney) s += quad2(u1 - 40, vm - 10, u1 - 24, vm + 6, h + rh - 4, h + rh + 26, '#b98aa8');
    } else {
      s += `<polygon ${paint('#f2f5ff', '#7f89c4')} points="${pts([P(u0, v0, h), P(u1, v0, h), P(u1, v1, h), P(u0, v1, h)])}"/>`;
    }
    if (o.badge) { const [bx, by] = P((u0 + u1) / 2, v1, h - 14); s += `<circle cx="${f(bx)}" cy="${f(by)}" r="14" fill="#fffdf8"/><text x="${f(bx)}" y="${f(by + 6)}" text-anchor="middle" font-size="17" font-weight="800" fill="${o.badgeColor || '#c93a5e'}">${o.badge}</text>`; }
    return s + '</g>';
  }
  function quad2(u0, v0, u1, v1, z0, z1, c) { // маленький столбик-труба
    return `<polygon ${paint(c)} points="${pts([P(u0, v1, z0), P(u1, v1, z0), P(u1, v1, z1), P(u0, v1, z1)])}"/><polygon ${paint('#f6f8ff', '#8a93c8')} points="${pts([P(u0, v0, z1), P(u1, v0, z1), P(u1, v1, z1), P(u0, v1, z1)])}"/>`;
  }

  // ---------- спрайты ----------
  function fir(u, v, s = 1) {
    const [x, y] = P(u, v);
    const layer = (yy, w, h) => `<path ${paint('#4b86ad', '#20356c')} d="M${f(x)},${f(yy - h)} L${f(x + w)},${f(yy)} Q${f(x)},${f(yy + 6)} ${f(x - w)},${f(yy)} Z"/><path d="M${f(x)},${f(yy - h)} L${f(x + w * .5)},${f(yy - h * .5)} Q${f(x)},${f(yy - h * .35)} ${f(x - w * .5)},${f(yy - h * .5)} Z" ${paint('#f4f7ff', '#9aa4d8')}/>`;
    return `<g><ellipse cx="${f(x)}" cy="${f(y + 2)}" rx="${f(20 * s)}" ry="${f(6 * s)}" fill="#7f8fcf" opacity=".3"/><rect x="${f(x - 3 * s)}" y="${f(y - 10 * s)}" width="${f(6 * s)}" height="${f(10 * s)}" ${paint('#6a5584')}/>${layer(y - 8 * s, 22 * s, 30 * s)}${layer(y - 26 * s, 17 * s, 26 * s)}${layer(y - 42 * s, 12 * s, 22 * s)}</g>`;
  }
  function lamp(u, v) {
    const [x, y] = P(u, v);
    return `<g class="maplamp"><circle class="glow" cx="${f(x)}" cy="${f(y - 58)}" r="44" fill="url(#gWarm)"/><rect x="${f(x - 2.5)}" y="${f(y - 58)}" width="5" height="58" rx="2.5" ${paint('#4a5793', '#283066')}/><circle cx="${f(x)}" cy="${f(y - 60)}" r="7" class="p" style="--d:#d5dcf5;--n:#fff0b8"/><ellipse cx="${f(x)}" cy="${f(y - 66)}" rx="9" ry="4" fill="#f4f6ff"/></g>`;
  }
  function tlight(u, v, key) {
    const [x, y] = P(u, v);
    return `<g class="tap tlight" data-id="light" data-k="${key}" data-light="green">
      <rect x="${f(x - 2.5)}" y="${f(y - 70)}" width="5" height="70" rx="2.5" ${paint('#3d4a86', '#222a5c')}/>
      <rect x="${f(x - 11)}" y="${f(y - 116)}" width="22" height="52" rx="8" ${paint('#4c5aa0', '#283066')}/>
      <circle class="tl red" cx="${f(x)}" cy="${f(y - 104)}" r="6.5" fill="#ff6b7d"/>
      <circle class="tl yellow" cx="${f(x)}" cy="${f(y - 90)}" r="6.5" fill="#ffd25e"/>
      <circle class="tl green on" cx="${f(x)}" cy="${f(y - 76)}" r="6.5" fill="#6fe3a0"/>
    </g>`;
  }
  function sprite(id, u, v, sc, o = {}, flip = false) {
    const [x, y] = P(u, v); sc *= PF(v);
    const inner = Scene.CHARS[id]({ x: 0, y: 0, ...o });
    return `<g class="sprite" data-sid="${id}" transform="translate(${f(x)},${f(y)}) scale(${flip ? -sc : sc},${sc})">${inner}</g>`;
  }
  function semyonSprite(u, v) {
    const [x, y] = P(u, v);
    const sc = .3 * PF(v);
    return `<g class="sprite" transform="translate(${f(x)},${f(y - 558 * sc)}) scale(${sc})">${Scene.CHARS.semyon({ x: 0, light: 'green', face: 'calm' })}</g>`;
  }
  function bigTree() {
    const [x, y] = P(PLAZA[0], PLAZA[1]);
    const r = rng(17);
    const cols = ['#ffd27a', '#ff8f8f', '#8fd0ff', '#c9a8ff', '#9ff0c0', '#ffb3d1'];
    const layer = (yy, w, h) => `<path ${paint('#3f8a9f', '#1d4a6e')} d="M${f(x)},${f(yy - h)} L${f(x + w)},${f(yy)} Q${f(x)},${f(yy + 12)} ${f(x - w)},${f(yy)} Z"/><path d="M${f(x)},${f(yy - h)} L${f(x + w * .45)},${f(yy - h * .55)} Q${f(x)},${f(yy - h * .42)} ${f(x - w * .45)},${f(yy - h * .55)} Z" ${paint('#f4f7ff', '#b5bde8')}/>`;
    let lights = '';
    for (let i = 0; i < 34; i++) {
      const t = r(), yy = y - 30 - t * 230, half = (1 - t) * 82;
      lights += `<circle class="tbulb" cx="${f(x + (r() * 2 - 1) * half * .85)}" cy="${f(yy)}" r="5.5" fill="${cols[i % cols.length]}" style="animation-delay:${f(-r() * 2)}s"/>`;
    }
    // гирлянда-боке вокруг ёлки
    let orbs = '';
    for (let i = 0; i < 9; i++) orbs += `<circle class="orbit" cx="${f(x + (r() * 2 - 1) * 120)}" cy="${f(y - 60 - r() * 200)}" r="${f(8 + r() * 10)}" fill="${cols[i % cols.length]}" opacity=".35" filter="url(#fBokeh)" pointer-events="none"/>`;
    return `<g class="tap" data-id="tree">
      <circle class="treeglow" cx="${f(x)}" cy="${f(y - 140)}" r="220" fill="url(#gWarm)" pointer-events="none"/>
      <ellipse cx="${f(x)}" cy="${f(y + 4)}" rx="70" ry="18" fill="#7f8fcf" opacity=".35"/>
      <rect x="${f(x - 9)}" y="${f(y - 34)}" width="18" height="34" ${paint('#6a5584')}/>
      ${layer(y - 28, 96, 96)}${layer(y - 96, 76, 88)}${layer(y - 158, 56, 80)}${layer(y - 212, 38, 64)}
      ${orbs}${lights}
      <g transform="translate(${f(x)},${f(y - 286)})" filter="url(#fGlow)" class="treestar" pointer-events="none">${Scene.starPath(24, 10, '#ffe58a')}</g>
    </g>`;
  }
  function pond(cu, cv, ru, rv) {
    const a = [];
    for (let i = 0; i < 40; i++) { const t = i / 40 * Math.PI * 2; a.push(P(cu + Math.cos(t) * ru, cv + Math.sin(t) * rv)); }
    return `<polygon ${paint('#cfe9ff', '#4f6eb4')} points="${pts(a)}"/>`;
  }
  function mound(u, v, r) {
    const [x, y] = P(u, v);
    return `<path ${paint('#f2f5ff', '#7a84c0')} d="M${f(x - r)},${f(y)} Q${f(x - r * .4)},${f(y - r * .7)} ${f(x)},${f(y - r * .6)} Q${f(x + r * .5)},${f(y - r * .75)} ${f(x + r)},${f(y)} Z"/>`;
  }
  function crane(u, v) {
    const [x, y] = P(u, v);
    return `<g><rect x="${f(x - 5)}" y="${f(y - 230)}" width="10" height="230" ${paint('#ffcf5a', '#8a7440')}/>
      <line x1="${f(x - 60)}" y1="${f(y - 226)}" x2="${f(x + 170)}" y2="${f(y - 226)}" stroke="#ffcf5a" stroke-width="8" class="cranejib"/>
      <line x1="${f(x + 140)}" y1="${f(y - 222)}" x2="${f(x + 140)}" y2="${f(y - 150)}" stroke="#4a5793" stroke-width="2"/>
      <rect x="${f(x + 128)}" y="${f(y - 152)}" width="24" height="16" rx="3" ${paint('#ff9a5c')}/>
      <circle class="beacon" cx="${f(x)}" cy="${f(y - 236)}" r="5" fill="#ff6b7d"/></g>`;
  }
  function pump(u, v) {
    const [x, y] = P(u, v);
    return `<g><rect x="${f(x - 12)}" y="${f(y - 44)}" width="24" height="44" rx="6" ${paint('#ff8fa8')}/><rect x="${f(x - 7)}" y="${f(y - 38)}" width="14" height="10" rx="2" class="p" style="--d:#e9f2ff;--n:#bfffe0"/></g>`;
  }
  function bench(u, v) {
    const [x, y] = P(u, v);
    return `<g><rect x="${f(x - 18)}" y="${f(y - 14)}" width="36" height="6" rx="3" ${paint('#b98a7a')}/><rect x="${f(x - 18)}" y="${f(y - 24)}" width="36" height="5" rx="2.5" ${paint('#b98a7a')}/><rect x="${f(x - 16)}" y="${f(y - 10)}" width="3" height="10" fill="#5d5a8a"/><rect x="${f(x + 13)}" y="${f(y - 10)}" width="3" height="10" fill="#5d5a8a"/></g>`;
  }
  function snowman(u, v) {
    const [x, y] = P(u, v);
    return `<g class="tap" data-id="snowman"><circle cx="${f(x)}" cy="${f(y - 14)}" r="15" ${paint('#f6f8ff', '#a9b2e0')}/><circle cx="${f(x)}" cy="${f(y - 38)}" r="11" ${paint('#f6f8ff', '#a9b2e0')}/><path d="M${f(x)},${f(y - 38)} l12,2 l-12,2 Z" fill="#ff9a5c"/><circle cx="${f(x - 4)}" cy="${f(y - 42)}" r="1.8" fill="#22305f"/><circle cx="${f(x + 4)}" cy="${f(y - 42)}" r="1.8" fill="#22305f"/><rect x="${f(x - 9)}" y="${f(y - 56)}" width="18" height="8" rx="2" fill="#5b6ac0"/></g>`;
  }

  // ---------- разные дома ----------
  const VISK = t => Math.sin(t) - K * Math.cos(t);   // >0 — эту сторону цилиндра видно
  const lerp = (a, b, t) => a + (b - a) * t;
  function winSvg(x, y, w, h, style, lit, frame = '#fffaf2') {
    const n = lit ? '#ffd98a' : '#39448a';
    const cls = `class="win p" style="--d:#cfe0ff;--n:${n}" stroke="${frame}" stroke-width="2.6"`;
    let s;
    if (style === 'arch') s = `<path ${cls} d="M${f(x)},${f(y + h)} L${f(x)},${f(y + w / 2)} A${f(w / 2)},${f(w / 2)} 0 0 1 ${f(x + w)},${f(y + w / 2)} L${f(x + w)},${f(y + h)} Z"/>`;
    else if (style === 'round') s = `<circle ${cls} cx="${f(x + w / 2)}" cy="${f(y + h / 2)}" r="${f(Math.min(w, h) / 2)}"/>`;
    else s = `<rect ${cls} x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" rx="3"/>`;
    s += `<line x1="${f(x + w / 2)}" y1="${f(y + 2)}" x2="${f(x + w / 2)}" y2="${f(y + h - 1)}" stroke="${frame}" stroke-width="1.8" opacity=".85"/>`;
    if (style !== 'round') s += `<line x1="${f(x + 1)}" y1="${f(y + h * .55)}" x2="${f(x + w - 1)}" y2="${f(y + h * .55)}" stroke="${frame}" stroke-width="1.8" opacity=".85"/>`;
    s += `<rect x="${f(x - 3)}" y="${f(y + h - 1)}" width="${f(w + 6)}" height="4" rx="2" fill="#f6f8ff"/>`;
    return s;
  }
  function facade(u0, u1, v1, h, o) {
    const k = PF(v1), w = u1 - u0;
    const rows = o.rows ?? Math.max(1, Math.floor((h - 20) / 46)), cols = o.cols ?? Math.max(1, Math.floor((w - 16) / 40));
    const r = rng(Math.round(u0 * 13 + v1 * 7)), ww = (o.ww ?? 18) * k, wh = (o.wh ?? 24) * k, stepU = (w - 16) / cols;
    let s = '';
    for (let c = 0; c < cols; c++) for (let rr = 0; rr < rows; rr++) {
      if (o.door && rr === rows - 1 && c === Math.floor(cols / 2)) continue;
      const [wx, wy] = P(u0 + 8 + c * stepU + stepU / 2, v1, h - 14 - rr * ((h - 20) / rows));
      s += winSvg(wx - ww / 2, wy, ww, wh, o.style || 'rect', r() > .22, o.frame);
    }
    if (o.door) {
      const [dx, yb] = P(u0 + 8 + Math.floor(cols / 2) * stepU + stepU / 2, v1), d = 11 * k;
      s += `<path ${paint(o.doorColor || '#7a5fb0')} d="M${f(dx - d)},${f(yb)} L${f(dx - d)},${f(yb - 26 * k)} A${f(d)},${f(d)} 0 0 1 ${f(dx + d)},${f(yb - 26 * k)} L${f(dx + d)},${f(yb)} Z"/>`;
      s += `<circle cx="${f(dx)}" cy="${f(yb - 26 * k)}" r="${f(7 * k)}" fill="none" stroke="#3f9f86" stroke-width="${f(3.5 * k)}"/><circle cx="${f(dx)}" cy="${f(yb - 20 * k)}" r="${f(2 * k)}" fill="#ff6b7d"/>`;
      s += `<circle class="doorlamp" cx="${f(dx + 16 * k)}" cy="${f(yb - 30 * k)}" r="${f(3 * k)}" fill="#ffe08a"/>`;
    }
    return s;
  }
  function smokeAt(x, y) {
    return `<g class="smoke">${[0, 1, 2].map(i => `<circle cx="${f(x)}" cy="${f(y - 6)}" r="${7 + i * 2}" fill="#f2f4ff" style="animation-delay:${i * 1.3}s"/>`).join('')}</g>`;
  }
  // дом с фронтоном на улицу (конёк уходит вглубь)
  function gableV(u0, v0, u1, v1, h, rh, wall, roof, o = {}) {
    const um = (u0 + u1) / 2;
    let s = `<g class="tap house" data-id="${o.id || 'house'}">`;
    s += `<polygon ${paint(mix(wall, '#7f89c9', .3), dark(wall, .72))} points="${pts([P(u0, v0), P(u0, v1), P(u0, v1, h), P(u0, v0, h)])}"/>`;
    s += `<polygon ${paint(wall)} points="${pts([P(u0, v1), P(u1, v1), P(u1, v1, h), P(um, v1, h + rh), P(u0, v1, h)])}"/>`;
    if (o.timber) s += `<polyline points="${pts([P(u0 + 8, v1, h), P(um, v1, h + rh - 10), P(u1 - 8, v1, h)])}" fill="none" stroke="${o.timber}" stroke-width="4"/><line x1="${f(P(u0, v1, h)[0])}" y1="${f(P(u0, v1, h)[1])}" x2="${f(P(u1, v1, h)[0])}" y2="${f(P(u1, v1, h)[1])}" stroke="${o.timber}" stroke-width="4"/>`;
    const [gx, gy] = P(um, v1, h + rh * .38);
    s += winSvg(gx - 9, gy - 9, 18, 18, 'round', true, o.frame);
    s += facade(u0, u1, v1, h, { door: true, style: o.style, rows: o.rows, frame: o.frame, doorColor: o.doorColor });
    // скаты
    const east = [P(um, v0, h + rh), P(um, v1, h + rh), P(u1, v1, h), P(u1, v0, h)];
    const west = [P(u0, v0, h), P(u0, v1, h), P(um, v1, h + rh), P(um, v0, h + rh)];
    s += `<polygon ${paint(dark(roof, .18), dark(roof, .7))} points="${pts(east)}"/>`;
    s += `<polygon ${paint(roof)} points="${pts(west)}"/>`;
    const sp = (t, v, side) => side < 0 ? P(lerp(u0, um, t), v, h + rh * t) : P(lerp(u1, um, t), v, h + rh * t);
    s += `<polygon ${paint('#f7f9ff', '#a3abdc')} points="${pts([sp(.38, v0, -1), sp(.38, v1, -1), sp(1, v1, -1), sp(1, v0, -1)])}"/>`;
    s += `<polygon ${paint('#e7ecff', '#8890c8')} points="${pts([sp(.45, v0, 1), sp(.45, v1, 1), sp(1, v1, 1), sp(1, v0, 1)])}"/>`;
    // белая окантовка фронтона
    s += `<polyline points="${pts([P(u0 - 4, v1, h - 2), P(um, v1, h + rh + 3), P(u1 + 4, v1, h - 2)])}" fill="none" stroke="${o.trim || '#f6f8ff'}" stroke-width="${o.icing ? 7 : 4}" stroke-linejoin="round" ${o.icing ? 'stroke-dasharray="1 9" stroke-linecap="round"' : ''}/>`;
    if (o.icing) s += `<polyline points="${pts([P(u0 - 4, v1, h - 2), P(um, v1, h + rh + 3), P(u1 + 4, v1, h - 2)])}" fill="none" stroke="#fff" stroke-width="3"/>`;
    if (o.candy) { const r = rng(u0 | 0); for (let i = 0; i < 9; i++) { const [cx, cy] = P(lerp(u0 + 8, u1 - 8, r()), v1, lerp(6, h - 6, r())); s += `<circle cx="${f(cx)}" cy="${f(cy)}" r="3.4" fill="${['#ff8fa8', '#8fd0ff', '#ffe58a', '#b9a8ff'][i % 4]}"/>`; } }
    if (o.chimney !== false) { const [cx, cy] = P(lerp(um, u1, .5), lerp(v0, v1, .35), h + rh * .5); s += smokeAt(cx + 6, cy - 30) + `<rect x="${f(cx)}" y="${f(cy - 30)}" width="13" height="30" ${paint(dark(roof, .1))}/><rect x="${f(cx - 2)}" y="${f(cy - 33)}" width="17" height="6" rx="3" fill="#f6f8ff"/>`; }
    return s + '</g>';
  }
  // высокий узкий дом
  function town(u0, v0, u1, v1, h, wall, roof, o = {}) { return gableV(u0, v0, u1, v1, h, 64, wall, roof, { style: 'arch', rows: 3, ...o }); }
  // магазин с полосатым навесом
  function shop(u0, v0, u1, v1, h, wall, awning, label, o = {}) {
    let s = `<g class="tap house" data-id="${o.id || 'shop'}">`;
    s += `<polygon ${paint(mix(wall, '#7f89c9', .3), dark(wall, .72))} points="${pts([P(u0, v0), P(u0, v1), P(u0, v1, h), P(u0, v0, h)])}"/>`;
    s += `<polygon ${paint(wall)} points="${pts([P(u0, v1), P(u1, v1), P(u1, v1, h), P(u0, v1, h)])}"/>`;
    s += `<polygon ${paint('#f2f5ff', '#7f89c4')} points="${pts([P(u0, v0, h), P(u1, v0, h), P(u1, v1, h), P(u0, v1, h)])}"/>`;
    s += `<polygon fill="#e3e8fb" points="${pts([P(u0 + 6, v0 + 6, h + 4), P(u1 - 6, v0 + 6, h + 4), P(u1 - 6, v1 - 6, h + 4), P(u0 + 6, v1 - 6, h + 4)])}" opacity=".7"/>`;
    // витрина — у каждого магазина своя
    const k = PF(v1), [x0, yb] = P(u0, v1), [x1] = P(u1, v1), w = x1 - x0;
    const vx = x0 + 10 * k, vy = yb - 48 * k, vw = w - 52 * k, vh = 36 * k, cy = vy + vh;
    s += `<rect class="win p" style="--d:#d9e8ff;--n:#ffe09a" x="${f(vx)}" y="${f(vy)}" width="${f(vw)}" height="${f(vh)}" rx="${f(4 * k)}" stroke="#fffaf2" stroke-width="${f(3 * k)}"/>`;
    const at = t => vx + vw * t, u = k;
    const show = {
      'Пекарня': () => `<ellipse cx="${f(at(.22))}" cy="${f(cy - 9 * u)}" rx="${f(14 * u)}" ry="${f(7 * u)}" fill="#e0a060"/><path d="M${f(at(.22) - 10 * u)},${f(cy - 11 * u)} l5,-3 m6,3 l5,-3" stroke="#fff4dc" stroke-width="2"/>
        <circle cx="${f(at(.5))}" cy="${f(cy - 13 * u)}" r="${f(10 * u)}" fill="none" stroke="#d08a50" stroke-width="${f(5 * u)}"/><path d="M${f(at(.5) - 9 * u)},${f(cy - 4 * u)} L${f(at(.5))},${f(cy - 15 * u)} L${f(at(.5) + 9 * u)},${f(cy - 4 * u)}" fill="none" stroke="#d08a50" stroke-width="${f(5 * u)}"/>
        <rect x="${f(at(.75) - 10 * u)}" y="${f(cy - 18 * u)}" width="${f(20 * u)}" height="${f(16 * u)}" rx="3" fill="#ffb3c6"/><rect x="${f(at(.75) - 10 * u)}" y="${f(cy - 22 * u)}" width="${f(20 * u)}" height="${f(6 * u)}" rx="3" fill="#fffaf2"/><circle cx="${f(at(.75))}" cy="${f(cy - 25 * u)}" r="${f(3 * u)}" fill="#ff6b7d"/>`,
      'Игрушки': () => `<circle cx="${f(at(.2))}" cy="${f(cy - 16 * u)}" r="${f(9 * u)}" fill="#c98b65"/><circle cx="${f(at(.2) - 7 * u)}" cy="${f(cy - 24 * u)}" r="${f(4 * u)}" fill="#c98b65"/><circle cx="${f(at(.2) + 7 * u)}" cy="${f(cy - 24 * u)}" r="${f(4 * u)}" fill="#c98b65"/><ellipse cx="${f(at(.2))}" cy="${f(cy - 5 * u)}" rx="${f(10 * u)}" ry="${f(6 * u)}" fill="#c98b65"/>
        <circle cx="${f(at(.48))}" cy="${f(cy - 10 * u)}" r="${f(10 * u)}" fill="#ff8fa8"/><path d="M${f(at(.48) - 10 * u)},${f(cy - 10 * u)} h${f(20 * u)}" stroke="#fff" stroke-width="${f(3 * u)}"/>
        <rect x="${f(at(.75) - 14 * u)}" y="${f(cy - 14 * u)}" width="${f(28 * u)}" height="${f(9 * u)}" rx="${f(4 * u)}" fill="#4f86f7"/><circle cx="${f(at(.75) - 8 * u)}" cy="${f(cy - 4 * u)}" r="${f(3.5 * u)}" fill="#2b2f63"/><circle cx="${f(at(.75) + 8 * u)}" cy="${f(cy - 4 * u)}" r="${f(3.5 * u)}" fill="#2b2f63"/>`,
      'Цветы': () => [.2, .45, .7].map((t, i) => `<path d="M${f(at(t) - 8 * u)},${f(cy - 12 * u)} h${f(16 * u)} l${f(-3 * u)},${f(12 * u)} h${f(-10 * u)} Z" fill="#d9876c"/><line x1="${f(at(t))}" y1="${f(cy - 12 * u)}" x2="${f(at(t))}" y2="${f(cy - 24 * u)}" stroke="#4fb08f" stroke-width="2"/>${[0, 72, 144, 216, 288].map(a => `<circle cx="${f(at(t) + Math.cos(a / 57.3) * 5 * u)}" cy="${f(cy - 27 * u + Math.sin(a / 57.3) * 5 * u)}" r="${f(3.5 * u)}" fill="${['#ff6b7d', '#ffd27a', '#b9a8ff'][i]}"/>`).join('')}<circle cx="${f(at(t))}" cy="${f(cy - 27 * u)}" r="${f(2.5 * u)}" fill="#fffbe0"/>`).join(''),
      'Почта': () => `<rect x="${f(at(.15))}" y="${f(cy - 16 * u)}" width="${f(24 * u)}" height="${f(16 * u)}" fill="#fffaf2" stroke="#8fa0e0"/><path d="M${f(at(.15))},${f(cy - 16 * u)} l${f(12 * u)},${f(9 * u)} l${f(12 * u)},${f(-9 * u)}" fill="none" stroke="#8fa0e0"/>
        <rect x="${f(at(.45))}" y="${f(cy - 22 * u)}" width="${f(26 * u)}" height="${f(22 * u)}" fill="#d9b48a"/><path d="M${f(at(.45) + 13 * u)},${f(cy - 22 * u)} v${f(22 * u)}" stroke="#a97a55" stroke-width="2"/>
        <rect x="${f(at(.75) - 5 * u)}" y="${f(cy - 26 * u)}" width="${f(14 * u)}" height="${f(26 * u)}" rx="${f(5 * u)}" fill="#4f86f7"/><rect x="${f(at(.75) - 2 * u)}" y="${f(cy - 20 * u)}" width="${f(8 * u)}" height="${f(2 * u)}" fill="#fff"/>`,
      'Кафе': () => [.2, .45].map(t => `<path d="M${f(at(t) - 8 * u)},${f(cy - 14 * u)} h${f(16 * u)} l${f(-2 * u)},${f(12 * u)} h${f(-12 * u)} Z" fill="#fffaf2"/><path d="M${f(at(t) + 8 * u)},${f(cy - 11 * u)} q${f(6 * u)},${f(2 * u)} 0,${f(7 * u)}" stroke="#fffaf2" stroke-width="2" fill="none"/><path d="M${f(at(t) - 3 * u)},${f(cy - 18 * u)} q${f(3 * u)},${f(-5 * u)} 0,${f(-9 * u)}" stroke="#fff" stroke-width="2" fill="none" opacity=".8"/>`).join('') + `<path d="M${f(at(.75) - 12 * u)},${f(cy - 2 * u)} L${f(at(.75))},${f(cy - 22 * u)} L${f(at(.75) + 12 * u)},${f(cy - 2 * u)} Z" fill="#ffd6a0"/><circle cx="${f(at(.75))}" cy="${f(cy - 22 * u)}" r="${f(3 * u)}" fill="#ff6b7d"/>`,
      'Тёплый бак': () => `<rect x="${f(at(.2) - 8 * u)}" y="${f(cy - 20 * u)}" width="${f(16 * u)}" height="${f(20 * u)}" rx="${f(4 * u)}" fill="#ff8fa8"/><rect x="${f(at(.5) - 9 * u)}" y="${f(cy - 14 * u)}" width="${f(18 * u)}" height="${f(14 * u)}" rx="2" fill="#3f8a9f"/><path d="M${f(at(.5) - 5 * u)},${f(cy - 18 * u)} q${f(3 * u)},${f(-5 * u)} 0,${f(-9 * u)}" stroke="#fff" stroke-width="2" fill="none"/>`,
    };
    s += (show[label] || show['Кафе'])();
    s += `<rect ${paint('#7a5fb0')} x="${f(x0 + w - 34 * k)}" y="${f(yb - 40 * k)}" width="${f(22 * k)}" height="${f(40 * k)}" rx="${f(5 * k)}"/>`;
    // навес
    const n = Math.max(4, Math.round((u1 - u0) / 22)), zA = h - 8, zB = h - 20, dv = 16;
    for (let i = 0; i < n; i++) {
      const a = lerp(u0 - 4, u1 + 4, i / n), b = lerp(u0 - 4, u1 + 4, (i + 1) / n);
      s += `<polygon ${paint(i % 2 ? '#fffaf2' : awning)} points="${pts([P(a, v1, zA), P(b, v1, zA), P(b, v1 + dv, zB), P(a, v1 + dv, zB)])}"/>`;
      const [sx, sy] = P((a + b) / 2, v1 + dv, zB);
      s += `<circle cx="${f(sx)}" cy="${f(sy)}" r="${f((b - a) / 2 + 1)}" ${paint(i % 2 ? '#fffaf2' : awning)}/>`;
    }
    // вывеска
    const [lx, ly] = P((u0 + u1) / 2, v1, h + 2);
    s += `<rect x="${f(lx - 46)}" y="${f(ly - 22)}" width="92" height="24" rx="12" fill="#fffdf8"/><text x="${f(lx)}" y="${f(ly - 5)}" text-anchor="middle" font-size="15" font-weight="800" fill="${dark(awning, .25)}">${label}</text>`;
    return s + '</g>';
  }
  // сказочная башенка: цилиндр и конус
  function tower(cu, cv, r, h, wall, roof, o = {}) {
    const N = 28, H = o.cone ?? r * 1.7;
    let s = `<g class="tap house" data-id="${o.id || 'tower'}">`;
    const ring = z => Array.from({ length: N }, (_, i) => { const t = i / N * Math.PI * 2; return [t, P(cu + Math.cos(t) * r, cv + Math.sin(t) * r, z)]; });
    const bot = ring(0), top = ring(h);
    for (let i = 0; i < N; i++) {
      const t = (i + .5) / N * Math.PI * 2, vis = VISK(t);
      if (vis <= 0) continue;
      const j = (i + 1) % N;
      s += `<polygon ${paint(mix(wall, '#6f78c4', Math.max(0, .45 - vis * .4)))} points="${pts([bot[i][1], bot[j][1], top[j][1], top[i][1]])}" stroke-width=".6" stroke="${mix(wall, '#6f78c4', .2)}"/>`;
    }
    // окна и дверь — на самой видной стороне
    const tf = Math.PI / 2 + Math.atan(K);
    for (const [z, st] of [[h * .72, 'arch'], [h * .4, 'round']]) { const [wx, wy] = P(cu + Math.cos(tf) * r, cv + Math.sin(tf) * r, z); s += winSvg(wx - 9, wy - 12, 18, 24, st, true, o.frame); }
    const [dx, dy] = P(cu + Math.cos(tf) * r, cv + Math.sin(tf) * r, 0);
    s += `<path ${paint('#7a5fb0')} d="M${f(dx - 10)},${f(dy)} L${f(dx - 10)},${f(dy - 22)} A10,10 0 0 1 ${f(dx + 10)},${f(dy - 22)} L${f(dx + 10)},${f(dy)} Z"/>`;
    // крыша-конус
    const eave = Array.from({ length: N }, (_, i) => { const t = i / N * Math.PI * 2; return [t, P(cu + Math.cos(t) * r * 1.18, cv + Math.sin(t) * r * 1.18, h)]; });
    const apex = P(cu, cv, h + H);
    const tris = eave.map((e, i) => ({ vis: VISK((i + .5) / N * Math.PI * 2), a: e[1], b: eave[(i + 1) % N][1] })).sort((x, y) => x.vis - y.vis);
    for (const tr of tris) s += `<polygon ${paint(mix(roof, tr.vis > 0 ? '#ffffff' : '#4a4f9a', Math.abs(tr.vis) * .25))} points="${pts([apex, tr.a, tr.b])}"/>`;
    s += `<polygon fill="#f7f9ff" opacity=".9" points="${pts([apex, ...Array.from({ length: 9 }, (_, k) => { const t = tf - 1.2 + k * .3; return P(cu + Math.cos(t) * r * .55, cv + Math.sin(t) * r * .55, h + H * .5); })])}"/>`;
    s += `<line x1="${f(apex[0])}" y1="${f(apex[1])}" x2="${f(apex[0])}" y2="${f(apex[1] - 22)}" stroke="#4a5793" stroke-width="2.5"/><path class="flag" d="M${f(apex[0])},${f(apex[1] - 22)} l18,5 l-18,6 Z" fill="${o.flag || '#ff6b7d'}"/>`;
    return s + '</g>';
  }
  // газоны-кварталы чуть приподняты
  function lawns() {
    const U = [[-1600, 68], [172, 508], [612, 948], [1052, 3200]];
    const V = [[-60, 248], [352, 568], [672, 888], [992, 1208], [1312, 1528], [1632, 1848], [1952, 2300]];
    let s = '';
    for (const [v0, v1] of V) for (const [u0, u1] of U) {
      s += `<polygon ${paint('#c3cdf0', '#4a558f')} points="${pts([P(u0, v1), P(u1, v1), P(u1, v1, 6), P(u0, v1, 6)])}"/>`;
      s += `<polygon ${paint('#d2daf5', '#56619e')} points="${pts([P(u0, v0), P(u0, v1), P(u0, v1, 6), P(u0, v0, 6)])}"/>`;
      s += `<polygon ${paint('#f7f9ff', '#6a76b4')} points="${pts([P(u0, v0, 6), P(u1, v0, 6), P(u1, v1, 6), P(u0, v1, 6)])}"/>`;
    }
    return s;
  }
  function roundTree(u, v, s = 1) {
    const [x, y] = P(u, v);
    const c = (dx, dy, r) => `<circle cx="${f(x + dx * s)}" cy="${f(y + dy * s)}" r="${f(r * s)}" ${paint('#eef2ff', '#8e98d2')}/>`;
    const sh = (dx, dy, r) => `<circle cx="${f(x + dx * s)}" cy="${f(y + dy * s)}" r="${f(r * s)}" ${paint('#c9d3f5', '#6d78b8')}/>`;
    let lights = '';
    const r = rng(Math.round(u * 3 + v));
    for (let i = 0; i < 7; i++) lights += `<circle class="nightdot" cx="${f(x + (r() * 2 - 1) * 20 * s)}" cy="${f(y - (34 + r() * 30) * s)}" r="2.6" fill="${['#ffd27a', '#ff9fb4', '#9fd8ff'][i % 3]}"/>`;
    return `<g><ellipse cx="${f(x)}" cy="${f(y + 2)}" rx="${f(22 * s)}" ry="${f(6 * s)}" fill="#7f8fcf" opacity=".3"/><rect x="${f(x - 3 * s)}" y="${f(y - 26 * s)}" width="${f(6 * s)}" height="${f(26 * s)}" ${paint('#8a6a8f')}/>
      ${sh(-14, -38, 16)}${sh(14, -36, 15)}${c(-10, -44, 15)}${c(12, -42, 14)}${c(0, -58, 16)}${lights}</g>`;
  }
  function fence(u0, u1, v, col = '#fffaf2') {
    let s = '';
    for (let u = u0; u <= u1; u += 16) { const [x, y] = P(u, v); s += `<rect x="${f(x - 2)}" y="${f(y - 18)}" width="4" height="18" rx="2" ${paint(col, '#9aa3d6')}/>`; }
    for (const z of [7, 13]) s += `<polyline points="${pts([P(u0, v, z), P(u1, v, z)])}" stroke="${col}" stroke-width="2.5" fill="none" class="p" style="--d:${col};--n:#9aa3d6;fill:none"/>`;
    return `<g>${s}</g>`;
  }
  function slide(u, v) {
    const [x, y] = P(u, v);
    return `<g><path d="M${f(x)},${f(y)} L${f(x + 10)},${f(y - 46)} L${f(x + 16)},${f(y - 46)} L${f(x + 6)},${f(y)} Z" fill="#8fa0e0"/><path d="M${f(x + 13)},${f(y - 44)} Q${f(x + 40)},${f(y - 30)} ${f(x + 60)},${f(y - 4)}" stroke="#ff8fa8" stroke-width="7" fill="none" stroke-linecap="round"/></g>`;
  }
  // спрайты постоянного размера масштабируются по глубине вокруг точки опоры
  const sk = fn => (u, v, ...rest) => { const [x, y] = P(u, v), k = PF(v); return `<g transform="translate(${f(x)},${f(y)}) scale(${k.toFixed(3)}) translate(${f(-x)},${f(-y)})">${fn(u, v, ...rest)}</g>`; };
  fir = sk(fir); lamp = sk(lamp); tlight = sk(tlight); bench = sk(bench); pump = sk(pump); snowman = sk(snowman); slide = sk(slide); mound = sk(mound); crane = sk(crane); roundTree = sk(roundTree); fence = fence;

  // ---------- город ----------
  function buildCity() {
    layers.L = {};
    const r = rng(5);
    // север: лес и сказочные домики
    for (let i = 0; i < 30; i++) {
      const u = -560 + i * 80 + r() * 40, v = 30 + r() * 120;
      if ((u > 200 && u < 360) || (u > 700 && u < 960) || (u > 1080 && u < 1320) || VSTREETS.some(x => Math.abs(x - u) < 70)) continue;
      add(v, r() > .3 ? fir(u, v, .9 + r() * .5) : roundTree(u, v, .9));
    }
    add(150, gableV(220, 150, 340, 236, 66, 52, '#c98b65', '#fff3f6', { icing: true, candy: true, frame: '#ff9fb4', doorColor: '#ff6b7d', trim: '#ffffff', id: 'ginger' }));
    add(244, fence(210, 350, 244, '#ffb3c6'));
    add(150, tower(770, 196, 44, 104, '#d9c8ff', '#7d6fd8', { flag: '#ffd27a' }));
    add(160, gableV(850, 160, 940, 236, 84, 48, '#cfe4ff', '#e2566f', { style: 'arch' }));
    add(160, town(1100, 160, 1190, 236, 150, '#ffd6b8', '#6f83cf', { timber: '#c98b65' }));
    add(160, town(1210, 160, 1300, 236, 128, '#c8f0e4', '#d9876c'));

    // ряд 1
    add(400, box(-210, 400, 20, 536, 74, '#ffd9c4', '#7d86d0', { door: 'wide', id: 'garage', doorColor: '#ffe9a8', badge: String(window.BIP_NUM || 4), badgeColor: '#3a5fd6' }));
    add(560, fence(-210, 20, 560, '#fffaf2'));
    add(420, town(190, 420, 290, 500, 160, '#f3c7c9', '#5b6ac0'));
    add(400, gableV(310, 410, 440, 500, 90, 56, '#e3cdf5', '#3f8a9f', { style: 'rect' }));
    add(400, shop(680, 410, 840, 500, 84, '#fff0c2', '#ff6b7d', 'Пекарня'));
    add(430, tower(900, 470, 38, 120, '#ffe0bd', '#3f8a9f', { flag: '#8fd0ff' }));
    add(450, mound(1100, 450, 40)); add(520, mound(1190, 520, 30));
    add(420, crane(1250, 420));
    add(470, fence(1060, 1300, 470, '#ffb35c'));

    // ряд 2
    add(700, box(-200, 700, 40, 850, 80, '#c8f0e4', '#ff9fb4', { door: true, id: 'kita', chimney: false }));
    add(860, slide(-150, 870)); add(870, fence(-210, 50, 880, '#ffd27a'));
    add(640, pond(330, 780, 110, 62));
    add(700, fir(220, 700, 1.1)); add(680, roundTree(300, 680, .9)); add(880, roundTree(470, 880, .9)); add(880, fir(200, 880, .9)); add(760, roundTree(190, 780, .8));
    add(870, bench(380, 870)); add(860, snowman(270, 860));
    add(700, box(690, 712, 940, 856, 110, '#ffb3bc', '#e2566f', { door: 'wide', id: 'firestation', doorColor: '#ffd0d6', badge: '01' }));
    add(720, box(1080, 720, 1300, 800, 20, '#e9edff', '#e9edff', { flat: true, id: 'station' }));
    add(860, pump(1130, 860) + pump(1220, 860));
    add(700, shop(1310, 720, 1440, 860, 70, '#e3f1ff', '#3f8a9f', 'Тёплый бак', { id: 'station' }));

    // южные кварталы — разные дома
    const kinds = ['gable', 'town', 'shop', 'ginger', 'tower', 'box', 'town2'];
    const walls = [['#ffe0bd', '#d9876c'], ['#cfd8fb', '#e2566f'], ['#f3c7c9', '#5b6ac0'], ['#e3cdf5', '#3f8a9f'], ['#c8f0e4', '#c7748d'], ['#fff0c2', '#6f83cf']];
    const labels = ['Игрушки', 'Цветы', 'Почта', 'Кафе'];
    const U = [[-480, 68], [172, 508], [612, 948], [1052, 1720]];
    let k = 0;
    for (const [v0, v1] of [[992, 1208], [1312, 1528], [1632, 1848]]) {
      for (const [ua, ub] of U) {
        let u = ua + 14;
        while (u < ub - 90) {
          const kind = kinds[k % kinds.length], [wall, roof] = walls[(k * 5) % walls.length];
          const w = kind === 'town' || kind === 'town2' ? 96 : kind === 'tower' ? 90 : 130 + (k % 3) * 14;
          if (u + w > ub - 10) break;
          const bv1 = v1 - 46, bv0 = bv1 - 84 - (k % 3) * 8;
          if (kind === 'gable') add(bv0, gableV(u, bv0, u + w, bv1, 78 + (k % 2) * 16, 50, wall, roof));
          else if (kind === 'town') add(bv0, town(u, bv0, u + w, bv1, 150, wall, roof, { timber: k % 2 ? '#c98b65' : null }));
          else if (kind === 'town2') add(bv0, town(u, bv0, u + w, bv1, 124, wall, roof, { style: 'rect' }));
          else if (kind === 'shop') add(bv0, shop(u, bv0 + 10, u + w, bv1, 80, wall, roof, labels[k % labels.length]));
          else if (kind === 'ginger') add(bv0, gableV(u, bv0 + 10, u + w, bv1, 64, 50, '#c98b65', '#fff3f6', { icing: true, candy: true, frame: '#ff9fb4', doorColor: '#ff6b7d', id: 'ginger' }));
          else if (kind === 'tower') add(bv0, tower(u + 45, (bv0 + bv1) / 2, 38, 112, wall, roof));
          else add(bv0, box(u, bv0 + 10, u + w, bv1, 74, wall, roof, { door: true, chimney: true }));
          if (k % 3 === 1) add(bv1 + 20, roundTree(u + w + 16, bv1 + 20, .8));
          if (k % 4 === 0) add(bv1 + 26, fence(u, u + w, bv1 + 26));
          u += w + 34 + (k % 2) * 16; k++;
        }
      }
    }
    // фонари вдоль улиц
    for (const v of HSTREETS) for (let u = -300; u < 1700; u += 220) if (!VSTREETS.some(x => Math.abs(x - u) < 80) && Math.hypot(u - PLAZA[0], v - PLAZA[1]) > 170) add(v - 56, lamp(u, v - 56));
    // светофоры
    const lights = [[120, 300], [1000, 300], [120, 940], [560, 940], [1000, 940], [120, 620], [1000, 620]];
    for (const [u, v] of lights) add(v - 60, tlight(u + 56, v - 56, u + ',' + v));
    add(244, semyonSprite(616, 244));
    // стоящие герои
    add(885, sprite('mayak', 810, 890, .34, { face: 'happy' }));
    add(560, sprite('kovshik', 1160, 560, .34, { face: 'happy' }, true));
    add(850, sprite('puppy', 420, 850, .5));
    add(575, sprite('fara', -60, 590, .36, { face: 'calm' }));
  }

  // ---------- маршруты ----------
  function rect(u0, v0, u1, v1, cw) { return cw ? [[u0, v0], [u1, v0], [u1, v1], [u0, v1]] : [[u0, v0], [u0, v1], [u1, v1], [u1, v0]]; }
  function ring(cu, cv, r, n = 32) { const a = []; for (let i = 0; i < n; i++) { const t = -i / n * Math.PI * 2; a.push([cu + Math.cos(t) * r, cv + Math.sin(t) * r]); } return a; }
  const CARS = [
    { id: 'bip', route: rect(138, 318, 982, 922, true), speed: 70, scale: .42, at: 0, face: 'happy' },
    { id: 'ryzhik', route: ring(PLAZA[0], PLAZA[1], 112), speed: 55, scale: .36, at: 0, face: 'happy', ring: true },
    { id: 'papa', route: rect(102, 282, 1018, 958, false), speed: 50, scale: .36, at: 900, face: 'happy' },
  ];

  // вид спереди и сзади — когда машинка едет к нам или от нас
  function carFB(kind, view, face) {
    const grad = { bip: 'url(#gBip)', papa: 'url(#gPapa)', ryzhik: 'url(#gRyzhik)', fara: 'url(#gFara)' }[kind];
    const boxy = kind === 'papa' || kind === 'ryzhik';
    const W = kind === 'papa' ? 80 : boxy ? 72 : 66, top = kind === 'papa' ? -136 : boxy ? -132 : -124;
    const body = boxy
      ? `M${-W},-16 L${-W},${top + 30} Q${-W},${top} ${-W + 24},${top} L${W - 24},${top} Q${W},${top} ${W},${top + 30} L${W},-16 Q${W},-6 ${W - 10},-6 L${-W + 10},-6 Q${-W},-6 ${-W},-16 Z`
      : `M${-W},-18 Q${-W - 4},-64 ${-W + 20},-72 L${-W + 32},-110 Q${-W + 38},-124 ${-W + 54},-124 L${W - 54},-124 Q${W - 38},-124 ${W - 32},-110 L${W - 20},-72 Q${W + 4},-64 ${W},-18 Q${W},-6 ${W - 12},-6 L${-W + 12},-6 Q${-W},-6 ${-W},-18 Z`;
    const win = boxy
      ? `<rect x="${-W + 14}" y="${top + 12}" width="${2 * W - 28}" height="46" rx="10" fill="url(#gWin)"/>`
      : `<path d="M-40,-74 L-30,-110 Q-27,-116 -20,-116 L20,-116 Q27,-116 30,-110 L40,-74 Z" fill="url(#gWin)"/>`;
    const wy = boxy ? top + 35 : -94;
    let s = `<ellipse cx="0" cy="4" rx="${W + 10}" ry="12" fill="#4c5aa6" opacity=".35"/>`;
    s += `<rect x="${-W + 4}" y="-26" width="20" height="28" rx="7" fill="#2b2f63"/><rect x="${W - 24}" y="-26" width="20" height="28" rx="7" fill="#2b2f63"/>`;
    if (kind === 'papa') s += `<rect x="-56" y="${top - 16}" width="112" height="10" rx="4" fill="#ffb35c"/><rect x="-60" y="${top - 6}" width="120" height="6" rx="3" fill="#4b3fa6"/>`;
    s += `<path d="${body}" fill="${grad}"/>${win}`;
    if (view === 'front') {
      s += Scene.face(face || 'happy', 0, wy, 0, -40, .85);
      if (kind === 'papa') s += `<path d="M-2,-50 C-10,-58 -24,-54 -24,-46 C-16,-50 -8,-48 -2,-44 Z M2,-50 C10,-58 24,-54 24,-46 C16,-50 8,-48 2,-44 Z" fill="#4b3fa6"/>`;
      s += `<circle class="hl" cx="${-W + 18}" cy="-44" r="10" fill="#fff2b0"/><circle class="hl" cx="${W - 18}" cy="-44" r="10" fill="#fff2b0"/>`;
      s += `<circle class="hlg" cx="${-W + 18}" cy="-44" r="34" fill="url(#gWarm)"/><circle class="hlg" cx="${W - 18}" cy="-44" r="34" fill="url(#gWarm)"/>`;
    } else {
      s += `<rect x="${-W + 8}" y="-52" width="16" height="12" rx="4" fill="#ff6b7d"/><rect x="${W - 24}" y="-52" width="16" height="12" rx="4" fill="#ff6b7d"/>`;
      s += `<g class="puffs"><circle cx="${-W + 30}" cy="-8" r="8" fill="#eef2ff"/><circle cx="${-W + 22}" cy="-18" r="11" fill="#eef2ff"/></g>`;
    }
    if (kind === 'bip') s += `<rect x="-17" y="-28" width="34" height="18" rx="5" fill="#fffdf8"/><text x="0" y="-14" text-anchor="middle" font-size="15" font-weight="800" fill="#3a5fd6">${window.BIP_NUM || 4}</text>`;
    else s += `<rect x="-17" y="-28" width="34" height="14" rx="4" fill="#fffdf8" opacity=".9"/>`;
    s += `<rect x="${-W + 6}" y="-66" width="${2 * W - 12}" height="5" rx="2.5" fill="#fff" opacity=".22"/>`;
    return `<g class="fb ${view}">${s}</g>`;
  }

  function mount(el, hooks = {}) {
    buildCity();
    const sky = `<defs>
      <linearGradient id="cityDay" x1="0" x2="0" gradientUnits="userSpaceOnUse" y1="-600" y2="200"><stop offset="0" stop-color="#3f63c4"/><stop offset=".6" stop-color="#8fb0ee"/><stop offset=".85" stop-color="#d7d2f2"/><stop offset="1" stop-color="#ffd9c8"/></linearGradient>
      <linearGradient id="cityNight" x1="0" x2="0" gradientUnits="userSpaceOnUse" y1="-600" y2="200"><stop offset="0" stop-color="#0b1440"/><stop offset=".6" stop-color="#1d2d74"/><stop offset=".9" stop-color="#3b4c9a"/><stop offset="1" stop-color="#6a6bb0"/></linearGradient>
      <linearGradient id="cityGround" x1="0" x2="0" gradientUnits="userSpaceOnUse" y1="170" y2="900"><stop offset="0" stop-color="#e6ebff"/><stop offset="1" stop-color="#f6f8ff"/></linearGradient>
    </defs>`;
    const rs = rng(77); let stars = '';
    for (let i = 0; i < 90; i++) stars += `<circle class="twinkle" cx="${f(rs() * VW)}" cy="${f(-800 + rs() * 950)}" r="${f(.8 + rs() * 1.6)}" fill="#fff" style="animation-delay:${f(-rs() * 4)}s"/>`;
    let flakes = '';
    for (let i = 0; i < 70; i++) flakes += `<circle class="flake" cx="${f(rs() * (VW + 200) - 100)}" cy="${f(rs() * 300 - 200)}" r="${f(1.5 + rs() * 3)}" fill="#fff" opacity="${f(.5 + rs() * .5)}" style="animation-duration:${f(7 + rs() * 8)}s;animation-delay:${f(-rs() * 14)}s"/>`;

    el.innerHTML = `<svg class="city" viewBox="0 0 ${VW} ${VH}" xmlns="http://www.w3.org/2000/svg">
      ${Scene.defs(Scene.SKIES.blue)}${sky}
      <rect x="-200" y="-1400" width="${VW + 400}" height="1600" fill="url(#cityDay)"/>
      <rect class="nightsky" x="-200" y="-1400" width="${VW + 400}" height="1600" fill="url(#cityNight)"/>
      <g class="stars">${stars}</g>
      <g class="aurora" filter="url(#fBokeh)"><path d="M-100,40 C200,-40 420,90 700,10 C980,-60 1200,60 1600,-10" stroke="#8ff0c8" stroke-width="46" fill="none" opacity=".35"/><path d="M-100,80 C260,10 520,120 820,50 C1100,-10 1300,90 1600,40" stroke="#d9a8ff" stroke-width="30" fill="none" opacity=".3"/></g>
      <g class="clouds">${[[520, 60, 1], [980, 40, .8], [1260, 90, .7], [120, 120, .6]].map(([x, y, k], i) => `<g transform="translate(${x},${y}) scale(${k})"><g class="cloud" style="animation-delay:${-i * 9}s"><ellipse cx="0" cy="0" rx="70" ry="22" fill="#fff" opacity=".85"/><circle cx="-24" cy="-14" r="26" fill="#fff" opacity=".85"/><circle cx="18" cy="-20" r="30" fill="#fff" opacity=".85"/></g></g>`).join('')}</g>
      <path ${paint('#a9b8ea', '#2d3a7c')} d="M-200,182 L40,120 L180,160 L330,96 L520,150 L700,110 L880,160 L1050,92 L1240,150 L1400,104 L1700,170 L1700,200 L-200,200 Z"/>
      <path d="M330,96 L360,122 L345,120 L330,132 L316,120 L300,124 Z M1050,92 L1082,120 L1066,118 L1050,130 L1036,118 L1018,122 Z" fill="#f4f7ff" opacity=".9"/>
      <g class="tap sun" data-id="sun" transform="translate(340,78)">
        <g class="sunbody"><circle r="90" fill="url(#gWarm)"/><circle r="40" fill="#ffe7a0"/>
          ${Array.from({ length: 10 }, (_, i) => `<rect x="-3" y="-66" width="6" height="16" rx="3" fill="#ffe7a0" transform="rotate(${i * 36})"/>`).join('')}
          ${Scene.face('happy', 0, -4, 0, 10, .7)}</g>
        <g class="moonbody"><circle r="110" fill="url(#gMoonGlow)"/><circle r="38" fill="url(#gMoon)"/><circle cx="-12" cy="-9" r="6" fill="#f4dcc0" opacity=".6"/>${Scene.face('sleepy', 0, -2, 0, 12, .7)}</g>
      </g>
      <rect x="-1400" y="140" width="${VW + 2800}" height="3200" fill="url(#cityGround)" class="groundrect"/>
      <rect x="-1400" y="140" width="${VW + 2800}" height="3200" fill="${NIGHT}" class="groundnight"/>
      ${streets()}
      ${lawns()}
      ${plaza()}
      ${(() => { let o = ''; for (let b = BMIN; b <= BMAX; b++) { o += `<g>${layers.L[b] || ''}${b === bucketOf(PLAZA[1]) ? (() => { const [x, y] = P(PLAZA[0], PLAZA[1]), k = PF(PLAZA[1]); return `<g transform="translate(${f(x)},${f(y)}) scale(${k.toFixed(3)}) translate(${f(-x)},${f(-y)})">${bigTree()}</g>`; })() : ''}</g><g class="C" data-b="${b}"></g>`; } return o; })()}
      <g pointer-events="none">${flakes}</g>
      <g class="fx"></g>
    </svg>`;
    const svg = el.querySelector('svg');
    const fx = svg.querySelector('.fx');

    // вписывание: широкий экран — обрезаем края; узкий — добавляем неба сверху и улиц снизу
    function fit() {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const a = r.width / r.height;
      if (a >= VW / VH) { svg.setAttribute('viewBox', `0 0 ${VW} ${VH}`); svg.setAttribute('preserveAspectRatio', 'xMidYMid slice'); }
      else if (a > 1.2) { svg.setAttribute('viewBox', `0 0 ${VW} ${VH}`); svg.setAttribute('preserveAspectRatio', 'xMidYMid slice'); }
      else {
        const vw = 1120, vh = vw / a, x0 = (VW - vw) / 2 + 60, y0 = 520 - vh * .5;
        svg.setAttribute('viewBox', `${f(x0)} ${f(y0)} ${vw} ${f(vh)}`); svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
      }
    }
    fit();
    if (window.ResizeObserver) new ResizeObserver(fit).observe(el);

    // ---------- машинки ----------
    const lightState = {};
    svg.querySelectorAll('.tlight').forEach(t => { lightState[t.dataset.k] = 'green'; });
    lightState['560,300'] = 'green';
    const lightPts = Object.keys(lightState).map(k => k.split(',').map(Number));
    const cars = CARS.filter(c => !c.hidden).map(c => {
      const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      g.setAttribute('class', 'mapcar tap');
      g.dataset.id = c.id;
      const kind = c.char || c.id;
      g.innerHTML = `<g class="sideview">${Scene.CHARS[kind]({ x: 0, y: 0, face: c.face })}</g>${carFB(kind, 'front', c.face)}${carFB(kind, 'back', c.face)}`;
      const lens = []; let total = 0;
      for (let i = 0; i < c.route.length; i++) { const a = c.route[i], b = c.route[(i + 1) % c.route.length]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]); lens.push(l); total += l; }
      return { ...c, g, lens, total, d: c.at, band: -1 };
    });
    function posAt(c, d) {
      d = ((d % c.total) + c.total) % c.total;
      for (let i = 0; i < c.route.length; i++) {
        if (d <= c.lens[i]) { const a = c.route[i], b = c.route[(i + 1) % c.route.length], t = d / c.lens[i]; return { u: a[0] + (b[0] - a[0]) * t, v: a[1] + (b[1] - a[1]) * t, du: (b[0] - a[0]) / c.lens[i], dv: (b[1] - a[1]) / c.lens[i] }; }
        d -= c.lens[i];
      }
      return { u: c.route[0][0], v: c.route[0][1], du: 1, dv: 0 };
    }
    function blocked(c, p) {
      if (c.ring) return false;
      for (const [lu, lv] of lightPts) {
        if (lightState[lu + ',' + lv] === 'green') continue;
        const du = lu - p.u, dv = lv - p.v, dist = Math.hypot(du, dv);
        const ahead = du * p.du + dv * p.dv;
        if (ahead > 30 && ahead < 95 && Math.abs(du * p.dv - dv * p.du) < 40) return true;
      }
      return false;
    }
    let night = false;
    function place(c) {
      const p = posAt(c, c.d);
      const [x, y] = P(p.u, p.v);
      const right = p.du + K * p.dv >= 0;
      const view = Math.abs(p.du) >= Math.abs(p.dv) ? 'side' : p.dv > 0 ? 'front' : 'back';
      if (view !== c.view) { c.g.dataset.view = view; c.view = view; }
      const scl = c.scale * PF(p.v), sx = view === 'side' && !right ? -scl : scl;
      c.g.setAttribute('transform', `translate(${f(x)},${f(y)}) scale(${f(sx * 1000) / 1000},${f(scl * 1000) / 1000})`);
      c.g.querySelector('.sideview .char').classList.toggle('beams', night);
      const band = bucketOf(p.v);
      if (band !== c.band) { svg.querySelector(`.C[data-b="${band}"]`).appendChild(c.g); c.band = band; }
      return p;
    }
    cars.forEach(place);

    let raf = 0, last = 0, running = false;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    function frame(t) {
      if (!running) return;
      const dt = last ? Math.min((t - last) / 1000, .05) : 0; last = t;
      for (const c of cars) {
        const p = posAt(c, c.d);
        const stop = !c.go || blocked(c, p);
        if (!stop && !reduce) c.d += c.speed * dt;
        c.g.querySelector('.sideview .char').classList.toggle('driving', !stop && !reduce);
        c.g.classList.toggle('moving', !stop && !reduce);
        place(c);
      }
      raf = requestAnimationFrame(frame);
    }
    function start() { if (running) return; running = true; last = 0; raf = requestAnimationFrame(frame); }
    function stop() { running = false; cancelAnimationFrame(raf); }

    // ---------- касания ----------
    function toSvg(evt) { const p = svg.createSVGPoint(); p.x = evt.clientX; p.y = evt.clientY; return p.matrixTransform(svg.getScreenCTM().inverse()); }
    function bubble(x, y, text) {
      const w = Math.max(80, text.length * 15 + 36);
      const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      g.setAttribute('class', 'bubble');
      g.innerHTML = `<rect x="${f(x - w / 2)}" y="${f(y - 54)}" width="${f(w)}" height="46" rx="23" fill="#fffdf8" opacity=".95"/><path d="M${f(x - 8)},${f(y - 10)} L${f(x)},${f(y + 4)} L${f(x + 8)},${f(y - 10)} Z" fill="#fffdf8" opacity=".95"/><text x="${f(x)}" y="${f(y - 24)}" text-anchor="middle" font-size="24" font-weight="700" fill="#22305f">${text}</text>`;
      fx.appendChild(g); setTimeout(() => g.remove(), 1800);
    }
    function sparkle(x, y, n = 8, color = '#fff6c8') {
      for (let i = 0; i < n; i++) {
        const g = document.createElementNS('http://www.w3.org/2000/svg', 'g'), a = i / n * Math.PI * 2, d = 40 + Math.random() * 30;
        g.innerHTML = Scene.starPath(6 + Math.random() * 4, 2.5, color); fx.appendChild(g);
        g.animate([{ transform: `translate(${f(x)}px,${f(y)}px) scale(.3)`, opacity: 1 }, { transform: `translate(${f(x + Math.cos(a) * d)}px,${f(y + Math.sin(a) * d)}px)`, opacity: 0 }], { duration: 800, easing: 'ease-out' });
        setTimeout(() => g.remove(), 820);
      }
    }
    function setNight(on) {
      night = on;
      svg.classList.toggle('night', on);
      cars.forEach(c => c.g.querySelector('.sideview .char').classList.toggle('beams', on));
      svg.querySelectorAll('.sprite .char').forEach(ch => ch.classList.toggle('beams', on));
    }
    const NAMES = { bip: 'Би-би! Я Бип!', papa: 'Бу-у! Папа Буран!', ryzhik: 'Привет, я Тыковка!', fara: 'Мама Капелька', mayak: 'Динь-дон! Пожарный Динь-Дон!', kovshik: 'Пых-пых! Я Пыхтик!', puppy: 'Гав! Я Пончик!', snowman: 'Брр!' };
    svg.addEventListener('click', evt => {
      const t = evt.target.closest('[data-id]');
      if (!t) return;
      const id = t.dataset.id, p = toSvg(evt);
      hooks.onTap && hooks.onTap(id);
      if (id === 'sun') { setNight(!night); Scene.sound.sparkle(); return; }
      if (id === 'tree') { Scene.sound.sparkle(); sparkle(p.x, p.y, 12, '#ffe0a8'); setTimeout(() => hooks.onTree && hooks.onTree(), 450); return; }
      if (id === 'light' || id === 'semyon') {
        const order = ['green', 'yellow', 'red'];
        const next = order[(order.indexOf(t.dataset.light) + 1) % 3];
        t.dataset.light = next;
        if (id === 'light') { lightState[t.dataset.k] = next; t.querySelectorAll('.tl').forEach(l => l.classList.toggle('on', l.classList.contains(next))); }
        else { lightState['560,300'] = next; t.querySelectorAll('.light').forEach(l => l.classList.toggle('on', l.classList.contains(next))); bubble(p.x, p.y - 30, { red: 'Стоп!', yellow: 'Подумай…', green: 'Можно ехать!' }[next]); }
        Scene.sound.click(); return;
      }
      if (NAMES[id]) {
        const car = cars.find(c => c.id === id);
        if (car) { car.go = !car.go; bubble(p.x, p.y - 30, car.go ? 'Поехали!' : 'Стоп!'); id === 'papa' ? Scene.sound.bigHonk() : Scene.sound.honk(); return; }
        id === 'mayak' ? Scene.sound.siren() : id === 'puppy' ? Scene.sound.bark() : id === 'fara' ? Scene.sound.bigHonk() : Scene.sound.honk();
        if (id === 'mayak') { t.classList.add('wail'); setTimeout(() => t.classList.remove('wail'), 1600); }
        bubble(p.x, p.y - 30, NAMES[id]); return;
      }
      if (['house', 'garage', 'kita', 'firestation', 'station'].includes(id)) {
        t.querySelectorAll('.win').forEach(w => w.classList.toggle('on')); Scene.sound.click();
        const label = { garage: 'Гараж Бипа', kita: 'Детский сад', firestation: 'Пожарная часть', station: 'Заправка «Тёплый бак»' }[id];
        if (label) bubble(p.x, p.y - 20, label); else sparkle(p.x, p.y, 6, '#ffe0a8');
        return;
      }
    });
    return { start, stop, setNight, svg };
  }

  window.City = { mount };
})();
