(() => {
  const YEAR = 2026;
  const $ = id => document.getElementById(id);
  const testMode = new URLSearchParams(location.search).has('test');
  // Имя и возраст ребёнка живут только на этом устройстве: в коде и в сети их нет.
  const PROFILE = 'bip-advent-profile';
  function profile() { try { return JSON.parse(localStorage.getItem(PROFILE)) || null; } catch { return null; } }
  const prof = profile();
  // возраст: из дня рождения, если он есть, иначе — как выбрали
  function ageOn(p, d) {
    if (!p || !p.bday) return (p && p.age) || 4;
    const [y, m, dd] = p.bday.split('-').map(Number);
    let age = d.getFullYear() - y;
    if (d.getMonth() + 1 < m || (d.getMonth() + 1 === m && d.getDate() < dd)) age--;
    return Math.max(1, Math.min(9, age));
  }
  window.BIP_NUM = ageOn(prof, new Date());
  const childName = () => ((profile() || {}).name || '').trim();
  const KEY = 'bip-advent-' + YEAR + (testMode ? '-test' : '');
  const PALETTE = [
    ['#ffe4b0', '#edac89', '#c97175', '#ffba92'],
    ['#d0ebf5', '#9fc6e1', '#668fbf', '#b4daec'],
    ['#ffedb4', '#f5c388', '#d38e74', '#ffd29a'],
    ['#d6f0dd', '#a5d7c2', '#5b979a', '#a9e3d7'],
    ['#f4ddeb', '#d4b8da', '#9489bf', '#e2caeb'],
    ['#fff3c3', '#ffd583', '#e8a475', '#ffe29f'],
  ];
  const STAR_SVG = '<svg class="star" viewBox="-12 -12 24 24"><path d="M0,-11 L3,-3.5 L11,-3.4 L4.8,1.6 L7,9.6 L0,5 L-7,9.6 L-4.8,1.6 L-11,-3.4 L-3,-3.5 Z" fill="#ffe58a" stroke="#ffe58a" stroke-width="2" stroke-linejoin="round"/></svg>';

  // ---------- хранение ----------
  const mem = new Map();
  function get(k, d) { if (mem.has(k)) return mem.get(k); try { const v = localStorage.getItem(KEY + ':' + k); return v === null ? d : JSON.parse(v); } catch { return d; } }
  function set(k, v) { mem.set(k, v); try { v === undefined ? localStorage.removeItem(KEY + ':' + k) : localStorage.setItem(KEY + ':' + k, JSON.stringify(v)); mem.delete(k); } catch { /* останется в памяти */ } }

  // ---------- дата ----------
  function realDay(d) {
    if (d.getFullYear() > YEAR) return 25;
    if (d.getFullYear() < YEAR || d.getMonth() < 11) return 0;
    return Math.min(d.getDate(), 25);
  }
  function today() {
    if ((profile() || {}).allOpen) return 25;   // режим проверки: все сказки открыты
    const p = testMode ? get('date', null) : null; return p ?? realDay(new Date());
  }
  function nightsUntil(n) {
    const now = new Date();
    const a = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
    return Math.round((Date.UTC(YEAR, 11, n) - a) / 86400000);
  }
  function nights(k) {
    const m10 = k % 10, m100 = k % 100;
    const w = m10 === 1 && m100 !== 11 ? 'ночку' : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? 'ночки' : 'ночек';
    return k + ' ' + w;
  }

  // ---------- звёздочки ----------
  // номера разбросаны, чтобы искать следующий самому
  const ORDER = [7, 19, 2, 13, 22, 5, 16, 10, 1, 24, 11, 20, 4, 14, 8, 23, 17, 3, 12, 21, 6, 15, 9, 18];
  function starD(R, r) {
    let d = '';
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rad = i % 2 ? r : R; d += (i ? 'L' : 'M') + (Math.cos(a) * rad).toFixed(1) + ',' + (Math.sin(a) * rad).toFixed(1); }
    return d + 'Z';
  }
  function render() {
    const t = today();
    const grid = $('grid');
    const W = grid.clientWidth || 900, H = grid.clientHeight || 500;
    const cols = W > H * 1.1 ? 6 : 4, rows = 24 / cols;
    const cw = W / cols, ch = H / rows;
    let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    grid.innerHTML = '<svg width="0" height="0" style="position:absolute"><defs>' + PALETTE.map((p, i) => `<linearGradient id="sg${i}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${p[0]}"/><stop offset=".55" stop-color="${p[1]}"/><stop offset="1" stop-color="${p[2]}"/></linearGradient><radialGradient id="sgl${i}"><stop offset="0" stop-color="${p[3]}" stop-opacity=".9"/><stop offset="1" stop-color="${p[3]}" stop-opacity="0"/></radialGradient>`).join('') + '</defs></svg>';
    ORDER.forEach((n, i) => {
      const c = i % cols, r = Math.floor(i / cols);
      const size = Math.min(cw, ch) * (.78 + rnd() * .34);
      const x = (c + .5 + (rnd() - .5) * .34) * cw, y = (r + .5 + (rnd() - .5) * .3) * ch;
      const pi = (n * 5) % PALETTE.length;
      const b = document.createElement('button');
      b.className = 'stardoor';
      b.style.cssText = `left:${x}px;top:${y}px;width:${size}px;height:${size}px`;
      b.innerHTML = `<svg viewBox="-60 -60 120 120"><circle class="glowc" r="58" fill="url(#sgl${pi})"/><path class="sd" style="${n <= t ? `fill:url(#sg${pi})` : ''}" d="${starD(50, 24)}" stroke-linejoin="round"/></svg><span class="n" style="font-size:${size * .3}px">${n}</span>`;
      b.setAttribute('aria-label', 'Сказка ' + n);
      b.style.transform = `translate(-50%,-50%) rotate(${((rnd() - .5) * 24).toFixed(1)}deg)`;
      if (n <= t) b.classList.add('open');
      if (n === t) { b.classList.add('today'); b.style.transform = ''; }
      if (get('read:' + n, false)) b.classList.add('read');
      b.addEventListener('click', () => tap(n, b));
      grid.appendChild(b);
    });
    // 25 — Рождественское утро, большая золотая звезда
    const x = $('xmas');
    x.innerHTML = '';
    const b25 = document.createElement('button');
    b25.className = 'stardoor big' + (t >= 25 ? ' open' : '') + (t === 25 ? ' today' : '') + (get('read:25', false) ? ' read' : '');
    b25.style.cssText = 'width:150px;height:150px';
    b25.innerHTML = `<svg viewBox="-60 -60 120 120"><defs><linearGradient id="sgx" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3b8"/><stop offset=".5" stop-color="#ffd27a"/><stop offset="1" stop-color="#ff9a8a"/></linearGradient></defs><circle class="glowc" r="58" fill="url(#sgl5)"/><path class="sd" style="${t >= 25 ? 'fill:url(#sgx)' : ''}" d="${starD(52, 25)}" stroke-linejoin="round"/></svg><span class="n" style="font-size:44px">25</span><span class="cap">Рождество</span>`;
    b25.setAttribute('aria-label', 'Рождественское утро');
    b25.addEventListener('click', () => tap(25, b25));
    x.appendChild(b25);
    const nb = nextBday();
    if (nb) {
      const allOpen = (profile() || {}).allOpen, isOpen = allOpen || nb.days === 0;
      const bb = document.createElement('button');
      bb.className = 'stardoor big' + (isOpen ? ' open' : '') + (nb.days === 0 ? ' today' : '');
      bb.style.cssText = 'width:150px;height:150px';
      const dd = String(nb.occ.getDate()).padStart(2, '0') + '.' + String(nb.occ.getMonth() + 1).padStart(2, '0');
      bb.innerHTML = `<svg viewBox="-60 -60 120 120"><defs><linearGradient id="sgb" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe1f0"/><stop offset=".5" stop-color="#ff9fc4"/><stop offset="1" stop-color="#b48cff"/></linearGradient></defs><circle class="glowc" r="58" fill="url(#sgl3)"/><path class="sd" style="${isOpen ? 'fill:url(#sgb)' : ''}" d="${starD(52, 25)}" stroke-linejoin="round"/>
        <g transform="translate(0,6)"><rect x="-20" y="-6" width="40" height="18" rx="5" fill="#fffdf8"/><rect x="-20" y="-6" width="40" height="6" rx="3" fill="#ff8fa8"/><rect x="-2" y="-20" width="4" height="14" fill="#8fd0ff"/><ellipse cx="0" cy="-23" rx="3" ry="5" fill="#ffd27a"/></g></svg><span class="cap">${dd} · день рождения</span>`;
      bb.setAttribute('aria-label', 'День рождения');
      bb.addEventListener('click', () => {
        if (isOpen) { openChapter('bday'); return; }
        bb.classList.remove('nope'); void bb.offsetWidth; bb.classList.add('nope');
        gnome(nb.days === 1 ? 'Ещё 1 день! Завтра!' : `Ещё ${days(nb.days)}!`);
      });
      x.appendChild(bb);
    }
    $('bdaybtn').hidden = true;
    $('status').textContent = statusText(t);
    if (testMode) {
      $('test').hidden = false;
      $('day').value = t;
      $('dayLabel').textContent = t === 0 ? 'до 1 декабря' : t === 25 ? 'после 24 декабря' : t + ' декабря';
    }
  }
  function days(k) {
    const m10 = k % 10, m100 = k % 100;
    return k + ' ' + (m10 === 1 && m100 !== 11 ? 'день' : m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14) ? 'дня' : 'дней');
  }
  function statusText(t) {
    if (t === 0) { const k = testMode ? 1 : nightsUntil(1); return k === 1 ? 'Первая сказка — завтра!' : `До первой сказки — ещё ${days(k)}.`; }
    if ((profile() || {}).allOpen) return 'Все сказки открыты — режим проверки. Выключить можно в настройках ⚙︎.';
    if (t === 25) return 'Все 24 сказки открыты. С Рождеством!';
    const n = childName();
    if (get('read:' + t, false)) return n ? `${n}, сказка ${t} прочитана. Завтра — новая.` : `Сказка ${t} прочитана. Завтра — новая.`;
    return n ? `${n}, найди звёздочку ${t} — сегодня её сказка!` : `Найди звёздочку ${t} — сегодня её сказка.`;
  }
  let toastTimer;
  function toast(msg) {
    const el = $('toast'); el.textContent = msg; el.classList.add('show');
    clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 2400);
  }
  let gnomeTimer;
  function gnome(text) {
    $('gtext').textContent = text;
    $('gnome').classList.add('show');
    Scene.sound.tone(660, 0, .12, 'sine', .1); Scene.sound.tone(880, .14, .16, 'sine', .1);
    clearTimeout(gnomeTimer); gnomeTimer = setTimeout(() => $('gnome').classList.remove('show'), 2800);
  }
  $('gnome').addEventListener('click', () => $('gnome').classList.remove('show'));
  function tap(n, el) {
    const t = today();
    if (n > t) {
      el.classList.remove('nope'); void el.offsetWidth; el.classList.add('nope');
      const k = t === 0 && !testMode ? nightsUntil(n) : n - t;
      gnome(k === 1 ? 'Ещё 1 день! Завтра!' : `Ещё ${days(k)}!`);
      return;
    }
    openChapter(n);
  }

  // ---------- день рождения ----------
  function simDate() {
    const t = testMode ? get('date', null) : null;
    return t ? new Date(YEAR, 11, t) : new Date();
  }
  function isBirthday() {
    const p = profile();
    if (!p || !p.bday) return false;
    const [, m, d] = p.bday.split('-').map(Number), now = simDate();
    return now.getMonth() + 1 === m && now.getDate() === d;
  }
  function maybeBirthday() {
    if (!isBirthday()) return;
    const key = 'bdayShown:' + simDate().toDateString();
    if (get(key, false)) return;
    set(key, true);
    openChapter('bday');
  }
  function nextBday() {
    const p = profile();
    if (!p || !p.bday) return null;
    const [y, m, d] = p.bday.split('-').map(Number), now = simDate();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    let occ = new Date(now.getFullYear(), m - 1, d);
    if (occ < today) occ = new Date(now.getFullYear() + 1, m - 1, d);
    return { occ, age: Math.max(1, Math.min(9, occ.getFullYear() - y)), days: Math.round((occ - today) / 86400000) };
  }
  function birthdayStory() {
    const n = childName(), num = (nextBday() || {}).age || window.BIP_NUM;
    const deco = { set: 'party', sky: 'party', roadKind: 'parking', stars: false, garland: 330 };
    const balloons = [[90, 360, '#ff8fa8'], [150, 330, '#8fd0ff'], [1050, 340, '#ffd27a'], [1110, 370, '#b9a8ff'], [1160, 320, '#a8f0c8']];
    return {
      title: 'День рождения', party: 'bday',
      pages: [
        { text: `Сегодня особенный день. ${n ? n + ', сегодня' : 'Сегодня'} твой день рождения! Бип проснулся, посмотрел на свою дверь и ахнул: там была новая цифра — ${num}!`,
          tip: 'Нажми на шарики — они улетят',
          scene: { ...deco, seed: 40, balloons, cast: { fara: { x: 250, face: 'happy', scale: 1 }, bip: { x: 600, face: 'surprised', num }, papa: { x: 960, face: 'happy', flip: true, scale: .9 }, puppy: { x: 780, y: 650, scale: .9 } } } },
        { text: 'Мама Капелька испекла торт со свечками, папа Буран надул шарики, а Пончик попробовал поймать один зубами. Бах! Ничего, шариков много.',
          tip: 'Подуй на свечки — нажми на торт',
          scene: { ...deco, seed: 41, balloons, cake: [600, 640, num], cast: { bip: { x: 260, face: 'happy', num }, fara: { x: 950, face: 'happy', flip: true }, puppy: { x: 790, y: 660, scale: .85 } } } },
        { text: 'Приехали все друзья: Тыковка, Пыхтик, Динь-Дон и даже снегоуборщик Хрум. Все встали рядышком и загудели: — С днём рождения! Би-би! Пых-пых! Динь-дон! Гав!',
          tip: 'Открой подарки и нажми на всех',
          scene: { ...deco, seed: 42, balloons, gifts: [[540, 668], [600, 676], [660, 668]], cast: { ryzhik: { x: 160, y: 560, face: 'happy', scale: .7 }, kovshik: { x: 420, y: 556, face: 'happy', scale: .65 }, mayak: { x: 760, y: 560, face: 'happy', scale: .62 }, hrum: { x: 1060, y: 562, face: 'happy', flip: true, scale: .6 }, fara: { x: 220, face: 'happy', scale: .95 }, bip: { x: 600, y: 640, face: 'happy', num }, papa: { x: 990, face: 'happy', flip: true, scale: .85 }, puppy: { x: 760, y: 690, scale: .8 } } } },
      ],
    };
  }

  // ---------- город и переходы ----------
  let city = null;
  function show(view) {
    for (const v of ['city', 'calendar']) $(v).classList.toggle('hidden', v !== view);
    if (view === 'city') { city && city.start(); } else { city && city.stop(); }
    if (view === 'calendar') render();
  }
  city = City.mount($('citybox'), { onTree: () => show('calendar') });

  // ---------- для кого сказка ----------
  function openProfile(first) {
    const p = profile() || {};
    $('pname').value = p.name || '';
    $('pbday').value = p.bday || '';
    $('pall').checked = !!p.allOpen;
    $('pkicker').textContent = first ? 'Перед первой сказкой' : 'Настройки';
    $('pskip').textContent = first ? 'Пропустить' : 'Отмена';
    document.querySelectorAll('#pages button').forEach(b => b.classList.toggle('on', +b.dataset.age === (p.age || 4)));
    $('profile').classList.add('show');
  }
  document.querySelectorAll('#pages button').forEach(b => b.addEventListener('click', () => {
    document.querySelectorAll('#pages button').forEach(x => x.classList.toggle('on', x === b));
  }));
  $('psave').addEventListener('click', () => {
    const name = $('pname').value.trim().slice(0, 30);
    const bday = /^\d{4}-\d{2}-\d{2}$/.test($('pbday').value) ? $('pbday').value : '';
    let age = +(document.querySelector('#pages button.on') || {}).dataset?.age || 4;
    if (bday) age = ageOn({ bday }, new Date());
    const allOpen = $('pall').checked;
    try { localStorage.setItem(PROFILE, JSON.stringify({ name, age, bday, allOpen })); } catch { /* приватный режим */ }
    $('profile').classList.remove('show');
    if (age !== window.BIP_NUM) location.reload(); else { render(); maybeBirthday(); }
  });
  $('pskip').addEventListener('click', () => {
    if (!profile()) try { localStorage.setItem(PROFILE, JSON.stringify({ name: '', age: 4 })); } catch { /* */ }
    $('profile').classList.remove('show');
  });
  $('settings').addEventListener('click', () => openProfile(false));
  $('bdaybtn').addEventListener('click', () => openChapter('bday'));
  $('pbday').addEventListener('change', () => {
    if (!$('pbday').value) return;
    const a = ageOn({ bday: $('pbday').value }, new Date());
    document.querySelectorAll('#pages button').forEach(x => x.classList.toggle('on', +x.dataset.age === a));
  });
  if (!prof) openProfile(true);
  else setTimeout(maybeBirthday, 600);
  $('home').addEventListener('click', () => show('city'));
  addEventListener('resize', () => { if (!$('calendar').classList.contains('hidden')) render(); });

  // ---------- книга ----------
  let ch = null, chNum = 0, page = 0, scene = null, currentPage = null;
  let bedtimeTimer = null;
  let readerOrigin = null;
  let extraFound = false;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const reader = $('reader'), stage = $('stage');
  stage.innerHTML = '<div class="scenebox" style="position:absolute;inset:0"></div><div class="chips" id="chips"></div>';
  const box = stage.querySelector('.scenebox');
  const chipsEl = $('chips');
  chipsEl.setAttribute('aria-live', 'polite');

  function openChapter(n) {
    if (scene) closeChapter();
    readerOrigin = document.activeElement?.getAttribute('aria-label');
    chNum = n;
    extraFound = false;
    ch = n === 'bday' ? birthdayStory() : window.STORY[n] || {
      title: 'Глава пишется',
      feelQuestion: 'Что чувствует Бип, когда ждёт?',
      pages: [{ text: 'Эта глава ещё пишется. Бип ждёт её вместе с тобой.', scene: { set: 'garage', sky: 'night', moon: [880, 235], snow: 'light', windows: true, cast: { bip: { x: 560, face: 'sleepy' } } } }],
    };
    page = 0;
    $('chap').textContent = n === 'bday' ? ch.title : n === 25 ? `25 · ${ch.title}` : `Сказка ${n} · ${ch.title}`;
    reader.classList.add('show');
    document.getElementById('calendar').inert = true;
    $('gnome').classList.remove('show');
    showPage();
    $('close').focus({ preventScroll: true });
  }
  function closeChapter() {
    if (!scene) return;
    clearTimeout(bedtimeTimer);
    bedtimeTimer = null;
    stage.querySelector('.nightfall')?.remove();
    $('panel').classList.remove('fadeout');
    reader.classList.remove('show');
    $('calendar').inert = false;
    scene.destroy();
    scene = null;
    currentPage = null;
    render();
    const target = [...$('calendar').querySelectorAll('button')].find(b => b.getAttribute('aria-label') === readerOrigin);
    if (target) target.focus({ preventScroll: true });
  }
  const total = () => ch.pages.length + 1; // последняя — «спокойной ночи»

  function chapterScene(pg, index, bedtime) {
    const props = pg.scene;
    const cast = Object.fromEntries(Object.entries(props.cast).map(([id, actor]) => [
      id, bedtime ? { ...actor, face: 'sleepy', beams: false } : { ...actor },
    ]));
    const cfg = { ...props, cast };
    if (bedtime) Object.assign(cfg, { sky: 'night', snow: 'light', falling: false, moon: props.moon || [1010, 110] });
    if (chNum === 24) {
      if (props.ladder) cfg.ladder = [875, 542, 625, 184];
      if (index === 2) {
        Object.assign(cast.bip, { x: 690, y: 289, flip: true, tilt: 52 });
        cfg.tapAction = { ...cfg.tapAction, bip: 'blink' };
      }
    }
    if ((chNum === 24 && index >= 2) || chNum === 25) {
      Object.assign(cast.iskorka, { x: 600, y: 171, atTop: true, ...(bedtime ? { face: 'calm' } : {}) });
    }
    return cfg;
  }

  function showPage() {
    const last = page === ch.pages.length;
    const index = Math.min(page, ch.pages.length - 1);
    const pg = ch.pages[index];
    const cfg = chapterScene(pg, index, last && !ch.party);
    if (!last) cfg.search = window.StoryArt.search(chNum, cfg);
    const find = last ? null : (pg.find || cfg.search);
    currentPage = find ? { find } : null;
    if (scene) scene.setScene(cfg, { step: page, night: last && !ch.party });
    else scene = Scene.mount(box, cfg, { chapter: chNum, onTap: id => onTap(id, currentPage) });

    // подсказки над картинкой
    chipsEl.innerHTML = '';
    if (!last) {
      if (pg.tip) chipsEl.insertAdjacentHTML('beforeend', `<div class="chip tip pulse">${pg.tip}</div>`);
      if (find) chipsEl.insertAdjacentHTML('beforeend', `<div class="chip find${find.id === 'wimmel' && extraFound ? ' found' : ''}" id="findChip">${esc(find.text)}</div>`);
    }
    stage.querySelector('.breathe-ring')?.remove();
    if (!last && pg.breathe) stage.insertAdjacentHTML('beforeend', '<div class="breathe-ring"></div>');

    // текст
    const text = $('text');
    if (!last) {
      text.innerHTML = `<p>${esc(fill(pg.text))}</p>${pg.ask ? `<div class="ask">${esc(fill(pg.ask))}</div>` : ''}`;
    } else if (ch.party) {
      const n = childName();
      const title = ch.party === 'xmas' ? `С Рождеством${n ? ', ' + n : ''}!` : `С днём рождения${n ? ', ' + n : ''}!`;
      text.innerHTML = `<div class="party"><p class="partytitle">${esc(title)}</p><button class="goodnight" id="hooray">🎉 Ура!</button></div>`;
      $('hooray').addEventListener('click', () => {
        const active = scene;
        Scene.sound.sparkle();
        for (let i = 0; i < (reducedMotion.matches ? 3 : 7); i++) {
          setTimeout(() => {
            if (scene === active && page === ch.pages.length) {
              active.sparkleAt(150 + Math.random() * 900, 120 + Math.random() * 380, 14, ['#ffe0a8', '#ffb3c6', '#a6e3ff', '#c9b8ff'][i % 4]);
            }
          }, i * 160);
        }
        if (typeof chNum === 'number') set('read:' + chNum, true);
      });
    } else {
      const feels = [['happy', 'радость'], ['sad', 'грусть'], ['scared', 'страх'], ['angry', 'злость'], ['surprised', 'удивление']];
      text.innerHTML = `<div class="endgrid"><div><p>${esc(ch.feelQuestion)}</p>
        <div class="feel">${feels.map(([e, l]) => `<button data-e="${e}"><svg viewBox="-40 -40 80 80"><circle r="36" fill="url(#mini)"/>${Scene.face(e, 0, -6, 0, 14, 1.05)}</svg>${l}</button>`).join('')}</div>
        <div class="feelline" id="feelline"></div></div>
        <div><div class="ritual">Фары гаснут. Мотор тише. Колёса спят.<br>Спокойной ночи, Бип. Спокойной ночи, ${esc(childName() || 'малыш')}.</div>
        <button class="goodnight" id="goodnight">⭐ Спокойной ночи</button></div></div>
        <svg width="0" height="0" style="position:absolute"><defs><linearGradient id="mini" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8ec5ff"/><stop offset="1" stop-color="#3a5fd6"/></linearGradient></defs></svg>`;
      text.querySelectorAll('.feel button').forEach(b => b.addEventListener('click', () => {
        text.querySelectorAll('.feel button').forEach(x => x.classList.toggle('on', x === b));
        const e = b.dataset.e;
        if (scene) scene.setFace('bip', e);
        Scene.sound.ping();
        $('feelline').textContent = {
          happy: 'Би-би-би! Весело!',
          sad: 'Ой… Совсем как капелька.',
          scared: 'Колёсики дрожат!',
          angry: 'Р-р-р! Мотор рычит!',
          surprised: 'Ого! Глаза как фары!',
        }[e];
      }));
      $('goodnight').addEventListener('click', () => {
        if (bedtimeTimer !== null) return;
        set('read:' + chNum, true);
        const nf = document.createElement('div');
        nf.className = 'nightfall';
        nf.innerHTML = '<div class="nf-dark"></div><div class="nf-moon"></div>' + Array.from({ length: 36 }, (_, i) => `<i style="left:${(i * 37) % 100}%;top:${(i * 23) % 60}%;animation-delay:${1.2 + (i % 9) * .12}s"></i>`).join('');
        stage.appendChild(nf);
        $('panel').classList.add('fadeout');
        Scene.sound.tone(523, .2, .6, 'sine', .08); Scene.sound.tone(392, .8, .8, 'sine', .07); Scene.sound.tone(330, 1.5, 1.2, 'sine', .06);
        bedtimeTimer = setTimeout(closeChapter, reducedMotion.matches ? 850 : 3600);
      });
    }
    text.scrollTop = 0;
    $('prev').disabled = page === 0;
    const next = $('next');
    next.disabled = last;
    next.style.visibility = last ? 'hidden' : 'visible';
    if (last) (text.querySelector('button') || $('prev')).focus({ preventScroll: true });
    else if (document.activeElement === $('prev') && !page) next.focus({ preventScroll: true });
    $('chapter-progress').textContent = last ? 'Конец главы' : `Продолжение ${page + 1} из ${ch.pages.length}`;
    $('dots').innerHTML = Array.from({ length: total() }, (_, i) => `<i class="${i === page ? 'on' : ''}"></i>`).join('');
  }
  function onTap(id, pg) {
    if (pg && pg.find && pg.find.id === id) {
      const chip = $('findChip');
      if (chip && !chip.classList.contains('found')) {
        if (id === 'wimmel') extraFound = true;
        chip.classList.add('found');
        Scene.sound.sparkle();
      }
    }
  }
  function fill(s) { return String(s).replace(/\{N\}/g, window.BIP_NUM).replace(/\{NAME\}/g, childName() || 'малыш'); }
  function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
  function go(d) {
    if (!scene || bedtimeTimer !== null) return;
    const np = page + d;
    if (np < 0 || np >= total()) return;
    page = np; showPage();
  }
  $('next').addEventListener('click', () => go(1));
  $('prev').addEventListener('click', () => go(-1));
  $('close').addEventListener('click', closeChapter);
  // свайп по тексту
  let swipeStart = null;
  $('panel').addEventListener('touchstart', e => {
    const touch = e.touches[0];
    swipeStart = e.touches.length === 1 ? [touch.clientX, touch.clientY] : null;
  }, { passive: true });
  $('panel').addEventListener('touchend', e => {
    if (!swipeStart) return;
    const touch = e.changedTouches[0], dx = touch.clientX - swipeStart[0], dy = touch.clientY - swipeStart[1];
    if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.6) go(dx < 0 ? 1 : -1);
    swipeStart = null;
  }, { passive: true });
  $('panel').addEventListener('touchcancel', () => { swipeStart = null; }, { passive: true });
  addEventListener('keydown', e => {
    if (!reader.classList.contains('show')) return;
    if (e.key === 'ArrowRight') go(1);
    if (e.key === 'ArrowLeft') go(-1);
    if (e.key === 'Escape') closeChapter();
  });
  function setMute(m) { Scene.sound.muted = m; $('mute').textContent = m ? '🔇' : '🔊'; set('muted', m); }
  $('mute').addEventListener('click', () => setMute(!Scene.sound.muted));
  setMute(!!get('muted', false));

  // ---------- тестовый режим ----------
  if (testMode) {
    $('day').addEventListener('input', e => { set('date', +e.target.value); render(); });
    $('real').addEventListener('click', () => { set('date', undefined); render(); });
    $('reset').addEventListener('click', () => { for (let n = 1; n <= 24; n++) set('read:' + n, undefined); render(); });
  }

  // ---------- снежинки на календаре ----------
  function flakes() {
    const c = $('flakes'), dpr = Math.min(devicePixelRatio || 1, 2);
    const x = c.getContext('2d');
    let w, h, list;
    function size() {
      w = innerWidth; h = innerHeight; c.width = w * dpr; c.height = h * dpr; x.setTransform(dpr, 0, 0, dpr, 0, 0);
      list = Array.from({ length: Math.round(w * h / 9000) }, () => ({ x: Math.random() * w, y: Math.random() * h, r: .8 + Math.random() * 2.6, v: .3 + Math.random() * .9, s: Math.random() * 6 }));
    }
    size(); addEventListener('resize', size);
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    function frame(tm) {
      x.clearRect(0, 0, w, h);
      for (const p of list) {
        if (!reduce && !reader.classList.contains('show')) { p.y += p.v; p.x += Math.sin(tm / 1600 + p.s) * .3; if (p.y > h + 5) { p.y = -5; p.x = Math.random() * w; } }
        x.globalAlpha = .35 + p.r / 5; x.fillStyle = '#fff'; x.beginPath(); x.arc(p.x, p.y, p.r, 0, 7); x.fill();
      }
      requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  }
  flakes();

  let midnight;
  function refresh() {
    if (!$('calendar').classList.contains('hidden')) render();
    const now = new Date();
    clearTimeout(midnight);
    midnight = setTimeout(refresh, new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1) - now + 1000);
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refresh(); });
  refresh();
  show(testMode && new URLSearchParams(location.search).has('stars') ? 'calendar' : 'city');

  if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
})();
