(() => {
  const YEAR = 2026;
  const $ = id => document.getElementById(id);
  const uiIcon = (name, className = '') => `<svg class="ui-icon ${className}" viewBox="0 0 24 24" aria-hidden="true"><use href="#ui-${name}"/></svg>`;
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
    ['#fff0c0', '#efba94', '#d9908b', '#ffc99d'],
    ['#f4e2fc', '#d6b7ec', '#b49bdb', '#dfc6f4'],
    ['#ffebbd', '#edbe78', '#d99974', '#ffd39b'],
    ['#ffe2e7', '#f1aec3', '#d88cae', '#ffc2cd'],
    ['#eedff7', '#ceb3e2', '#a893ce', '#ddc4ed'],
    ['#fff3c3', '#ffd583', '#e8a475', '#ffe29f'],
  ];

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
  const starOutline = 'M-5 -48.4Q0 -56 5 -48.4L17.5 -29.6Q19.4 -26.7 22.8 -25.8' +
    'L44.5 -19.7Q53.3 -17.3 47.6 -10.2L33.6 7.4Q31.4 10.2 31.5 13.7' +
    'L32.5 36.2Q32.9 45.3 24.4 42.1L3.3 34.2Q0 33 -3.3 34.2' +
    'L-24.4 42.1Q-32.9 45.3 -32.5 36.2L-31.5 13.7Q-31.4 10.2 -33.6 7.4' +
    'L-47.6 -10.2Q-53.3 -17.3 -44.5 -19.7L-22.8 -25.8Q-19.4 -26.7 -17.5 -29.6Z';
  const dormantStar = ['#89646f', '#73608d', '#8a6b49', '#895d7b', '#78668d', '#947047'];
  const cakeMark = '<use class="star-cake" href="#ui-cake" x="-17" y="-17" width="34" height="34"/>';
  function starButton({day, label, open, today: current, read, mark, special = false, id}, index) {
    const hue = day === 25 ? 5 : day ? (day * 5) % PALETTE.length : 4;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'stardoor' + (open ? ' open' : '') + (current ? ' today' : '') + (read ? ' read' : '');
    button.setAttribute('aria-label', label);
    if (current) button.setAttribute('aria-current', 'date');
    if (id) button.id = id;
    button.style.setProperty('--scale', special ? '1' : .89 + (index * 13 % 16) / 100);
    button.innerHTML = `<span class="star-icon">
      <svg aria-hidden="true" viewBox="-60 -60 120 120"><g class="star-design">
        <circle class="glowc" r="58" fill="url(#sgl${hue})"/>
        <path class="star-shape" fill="${open ? `url(#sg${hue})` : dormantStar[hue]}" d="${starOutline}"/>
        ${day ? `<text class="n" x="0" y="-4.25" text-anchor="middle" dominant-baseline="central">${day}</text>` : mark || ''}
      </g></svg>
      </span>`;
    return button;
  }

  function render() {
    const t = today();
    const grid = $('grid');
    const defs = '<svg width="0" height="0" aria-hidden="true" class="star-defs"><defs>' +
      PALETTE.map((p, i) => `<linearGradient id="sg${i}" x2=".35" y2="1"><stop stop-color="${p[0]}"/><stop offset=".6" stop-color="${p[1]}"/><stop offset="1" stop-color="${p[2]}"/></linearGradient>
        <radialGradient id="sgl${i}"><stop stop-color="${p[3]}" stop-opacity=".85"/><stop offset="1" stop-color="${p[3]}" stop-opacity="0"/></radialGradient>`).join('') + '</defs></svg>';
    grid.innerHTML = defs;
    const buttons = ORDER.map((n, i) => {
      const button = starButton({day:n, label:'Сказка ' + n, open:n <= t, today:n === t, read:get('read:' + n, false)}, i);
      button.addEventListener('click', () => tap(n, button));
      return button;
    });
    const christmas = starButton({day:25, label:'Рождественское утро', id:'christmas-star', special:true, open:t >= 25,
      today:t === 25 && !(profile() || {}).allOpen, read:get('read:25', false)});
    christmas.addEventListener('click', () => tap(25, christmas));
    const next = nextBday();
    const birthday = starButton({label:'День рождения', id:'birthday-star', special:true, open:!!next && ((profile() || {}).allOpen || next.days === 0),
      today:next?.days === 0, mark:cakeMark});
    birthday.addEventListener('click', () => {
      if (!next) { Scene.sound.click(); openProfile(false); return; }
      if (birthday.classList.contains('open')) { Scene.sound.gift(); openChapter('bday'); return; }
      birthday.classList.remove('nope'); void birthday.offsetWidth; birthday.classList.add('nope');
      gnome(next.days === 1 ? 'Ещё 1 день! Завтра!' : `Ещё ${days(next.days)}!`);
    });
    grid.append(...buttons, christmas, birthday);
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
    if ((profile() || {}).allOpen) return 'Все сказки открыты — режим проверки. Выключить можно в настройках.';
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
    Scene.sound.locked();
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
    Scene.sound.chapter(n);
    openChapter(n);
  }

  // ---------- день рождения ----------
  function simDate() {
    const t = testMode ? get('date', null) : null;
    return t ? new Date(YEAR, 11, t, 12) : new Date();
  }
  function isBirthday() {
    const p = profile();
    if (!p || !p.bday) return false;
    const [, m, d] = p.bday.split('-').map(Number), now = simDate();
    return now.getMonth() + 1 === m && now.getDate() === d;
  }
  // Город празднует с утра и до полуночи; ночью перед праздником он ещё обычный.
  const PARTY_FROM = 5;
  const partyPreview = testMode && new URLSearchParams(location.search).has('party');
  // сколько свечей на торте в городе; 0 — праздника сейчас нет
  function cityBirthday() {
    if (partyPreview) return (nextBday() || {}).age || window.BIP_NUM;
    const now = simDate();
    return isBirthday() && now.getHours() >= PARTY_FROM ? ageOn(profile(), now) : 0;
  }
  function syncBirthday() { city?.setBirthday(cityBirthday()); }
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
          scene: { ...deco, seed: 41, balloons, cake: [600, 640, num], cast: { bip: { x: 260, face: 'happy', num }, fara: { x: 397, y: 541, face: 'happy', scale: .75 }, papa: { x: 955, y: 601, face: 'happy', flip: true, scale: .8 }, puppy: { x: 790, y: 660, scale: .85 } } } },
        { text: 'Приехали все друзья: Тыковка, Пыхтик, Динь-Дон и даже снегоуборщик Хрум. Все встали рядышком и загудели: — С днём рождения! Би-би! Пых-пых! Динь-дон! Гав!',
          tip: ['Открой подарки', 'Нажми на всех по очереди'],
          scene: { ...deco, seed: 42, balloons, gifts: [[540, 668], [600, 676], [660, 668]], cast: { ryzhik: { x: 160, y: 560, face: 'happy', scale: .7 }, kovshik: { x: 420, y: 556, face: 'happy', scale: .65 }, mayak: { x: 760, y: 560, face: 'happy', scale: .62 }, hrum: { x: 1060, y: 562, face: 'happy', flip: true, scale: .6 }, fara: { x: 220, face: 'happy', scale: .95 }, bip: { x: 600, y: 640, face: 'happy', num }, papa: { x: 990, face: 'happy', flip: true, scale: .85 }, puppy: { x: 760, y: 690, scale: .8 } } } },
      ],
    };
  }

  // ---------- город и переходы ----------
  let city = null;
  let currentView = 'city';
  function show(view) {
    currentView = view;
    for (const v of ['city', 'calendar']) {
      $(v).classList.toggle('hidden', v !== view);
      $(v).inert = v !== view;
    }
    if (view === 'calendar') render();
    syncActivity();
  }
  city = City.mount($('citybox'), {
    birthday: cityBirthday(),
    onTree: () => show('calendar'),
    onNight: night => {
      $('city-light').textContent = night ? 'Включить день' : 'Включить ночь';
    },
  });
  $('calendarArt').innerHTML = StoryArt.calendarBackdrop();
  $('city-light').addEventListener('click', () => city.toggleNight());
  $('city-stars').addEventListener('click', () => { Scene.sound.object('tree'); show('calendar'); });

  // ---------- для кого сказка ----------
  const ageField = $('p-age');
  function openProfile(first) {
    const p = profile() || {};
    $('pname').value = p.name || '';
    $('pbday').value = p.bday || '';
    $('pall').checked = !!p.allOpen;
    $('pkicker').textContent = first ? 'Перед первой сказкой' : 'Настройки';
    $('pskip').textContent = first ? 'Пропустить' : 'Отмена';
    ageField.value = ageOn(p, new Date());
    $('profile').classList.add('show');
  }
  $('psave').addEventListener('click', () => {
    const name = $('pname').value.trim().slice(0, 30);
    const bday = /^\d{4}-\d{2}-\d{2}$/.test($('pbday').value) ? $('pbday').value : '';
    if (!bday && !ageField.reportValidity()) return;
    const age = bday ? ageOn({ bday }, new Date()) : Number(ageField.value) || 4;
    const allOpen = $('pall').checked;
    try { localStorage.setItem(PROFILE, JSON.stringify({ name, age, bday, allOpen })); } catch { /* приватный режим */ }
    $('profile').classList.remove('show');
    if (age !== window.BIP_NUM) location.reload(); else { render(); syncBirthday(); }
  });
  $('pskip').addEventListener('click', () => {
    if (!profile()) try { localStorage.setItem(PROFILE, JSON.stringify({ name: '', age: 4 })); } catch { /* */ }
    $('profile').classList.remove('show');
  });
  $('settings').addEventListener('click', () => openProfile(false));
  $('pbday').addEventListener('change', () => {
    if (!$('pbday').value) return;
    ageField.value = ageOn({ bday: $('pbday').value }, new Date());
  });
  if (!prof) openProfile(true);
  $('home').addEventListener('click', () => show('city'));

  // ---------- книга ----------
  let ch = null, chNum = 0, page = 0, scene = null, currentPage = null;
  let finishBedtime = null;
  let readerOrigin = null;
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const reader = $('reader'), stage = $('stage');
  stage.innerHTML = '<div class="scenebox" style="position:absolute;inset:0"></div><div class="chips" id="chips"></div>';
  const box = stage.querySelector('.scenebox');
  const chipsEl = $('chips');
  chipsEl.setAttribute('aria-live', 'polite');
  chipsEl.style.cssText = 'top:calc(env(safe-area-inset-top) + 84px);bottom:auto';

  function openChapter(n) {
    if (scene) closeChapter();
    readerOrigin = document.activeElement?.getAttribute('aria-label');
    chNum = n;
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
    syncActivity();
    $('close').focus({ preventScroll: true });
  }
  // Режим проверки: открыть главу и страницу из консоли (только с ?test).
  if (testMode) window.__bip = { open: n => openChapter(n), page: i => { page = i; showPage(); } };
  function dismissReader() {
    reader.classList.remove('show', 'bedtime');
    scene.destroy();
    scene = null;
    currentPage = null;
    syncActivity();
  }

  function focusCalendar() {
    const calendar = $('calendar');
    calendar.inert = false;
    const target = [...calendar.querySelectorAll('button')].find(b => b.getAttribute('aria-label') === readerOrigin);
    (target || $('home')).focus({ preventScroll: true });
  }

  function closeChapter() {
    if (finishBedtime) { finishBedtime(); return; }
    if (!scene) return;
    dismissReader();
    render();
    focusCalendar();
  }

  function playBedtime() {
    if (finishBedtime) return;
    set('read:' + chNum, true);
    Scene.sound.goodnight();

    const calendar = $('calendar');
    show('calendar');
    calendar.inert = true;
    calendar.classList.add('bedtime');
    reader.classList.add('bedtime');
    const moving = !reducedMotion.matches;
    const duration = moving ? 10000 : 850;
    const calendarDay = today();
    const handoff = moving ? 7000 : 350;
    const sky = document.createElement('div');
    sky.className = 'nightfall';
    sky.setAttribute('aria-hidden', 'true');
    sky.innerHTML = '<div class="nf-dark"></div>' +
      (moving ? '<div class="nf-moon"><span></span></div><div class="nf-cloud"></div>' : '');
    document.body.append(sky);
    const dark = sky.firstElementChild;
    const moon = sky.querySelector('.nf-moon');
    const cloud = sky.querySelector('.nf-cloud');

    const stars = moving ? [...$('grid').querySelectorAll('.stardoor:not(#birthday-star)')].map((button, i) => {
      const target = button.querySelector('.star-icon');
      const flight = document.createElement('div');
      flight.className = button.className + ' nf-star';
      flight.style.setProperty('--scale', button.style.getPropertyValue('--scale'));
      flight.append(target.cloneNode(true));
      const shape = flight.querySelector('.star-shape');
      const light = shape.cloneNode(false);
      light.setAttribute('class', 'nf-light');
      shape.after(light);
      sky.append(flight);
      return { target, flight, angle: i * 2.39996, radius: .29 + (i * 17 % 25) / 25 * .73 };
    }) : [];

    const mix = (a, b, t) => a + (b - a) * t;
    const ease = (time, from, to) => {
      const t = Math.max(0, Math.min(1, (time - from) / (to - from)));
      return t * t * (3 - 2 * t);
    };
    let frame, centerX, centerY, radiusX, radiusY, measure = true;
    const resize = () => { measure = true; };
    const onHidden = () => { if (document.hidden) finishBedtime?.(); };
    const finish = () => {
      cancelAnimationFrame(frame);
      removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', onHidden);
      if (scene) dismissReader();
      sky.remove();
      calendar.classList.remove('bedtime');
      finishBedtime = null;
      if (today() !== calendarDay) render();
      focusCalendar();
    };
    finishBedtime = finish;
    addEventListener('resize', resize);
    document.addEventListener('visibilitychange', onHidden);

    const start = performance.now();
    function draw(now) {
      const time = now - start;
      if (time >= duration) { finish(); return; }
      if (time >= handoff && scene) dismissReader();
      dark.style.opacity = ease(time, 0, moving ? 2600 : 350) *
        (1 - ease(time, moving ? 7500 : 400, duration));
      if (moving) {
        const rise = ease(time, 1650, 4300);
        const dawn = 1 - ease(time, 7600, 9600);
        moon.style.opacity = rise * dawn;
        moon.style.transform = `translateY(${(1 - rise) * 52}px)`;
        cloud.style.opacity = .56 * rise * dawn;
        cloud.style.transform = `translateX(${time / 160}px)`;
        const turn = ease(time, 5100, 8550) * Math.PI * 1.66;
        if (measure) {
          centerX = sky.clientWidth / 2;
          centerY = sky.clientHeight * .46;
          radiusX = centerX * .89;
          radiusY = sky.clientHeight * .39;
          stars.forEach(star => { star.rect = star.target.getBoundingClientRect(); });
          stars.forEach(star => {
            star.flight.style.width = star.rect.width + 'px';
            star.flight.style.height = star.rect.height + 'px';
          });
          measure = false;
        }
        sky.style.setProperty('--night-light', 1 - ease(time, 7700, 9550));
        sky.style.setProperty('--night-label', ease(time, 8300, 9810));
        for (let i = 0; i < stars.length; i++) {
          const { angle, radius, flight, rect } = stars[i];
          const a = angle + turn;
          const arrival = ease(time, 7150 + (i % 6) * 85, duration - 70);
          const x = mix(centerX + Math.cos(a) * radiusX * radius, rect.left + rect.width / 2, arrival);
          const y = mix(centerY + Math.sin(a) * radiusY * radius, rect.top + rect.height / 2, arrival);
          const appear = ease(time, 1050 + (i * 137 % 2100), 1800 + (i * 137 % 2100));
          const twinkle = .83 + .17 * Math.sin(time / (390 + i % 7 * 27) + angle);
          const size = mix((10 + i * 11 % 22) / (rect.width || 1), 1, arrival);
          flight.style.opacity = appear * mix(twinkle, 1, arrival);
          flight.style.transform = `translate3d(${x - rect.width / 2}px, ${y - rect.height / 2}px, 0) rotate(${Math.sin(a) * 18 * (1 - arrival)}deg) scale(${size})`;
        }
      }
      frame = requestAnimationFrame(draw);
    }
    frame = requestAnimationFrame(draw);
  }

  const total = () => ch.pages.length + 1; // последняя — «спокойной ночи»

  function progressText(task, result) {
    if (!task || !result || result.done || result.total <= 1) return task?.text || '';
    return `${task.text}: ${result.completed} из ${result.total}`;
  }
  function tipStatus(tip, pg) {
    return BipTasks.status(tip, pg.tipState, pg.inventory, pg.lit);
  }

  function updateTipChip(tip, pg) {
    const result = tipStatus(tip, pg);
    tip.chip.classList.toggle('found', result.done);
    tip.chip.classList.toggle('pulse', !result.done);
    tip.chip.querySelector('.tip-label').textContent = progressText(tip, result);
  }

  function chapterScene(pg, index, bedtime) {
    const props = pg.scene;
    const cast = Object.fromEntries(Object.entries(props.cast).map(([id, actor]) => [
      id, bedtime ? { ...actor, face: 'sleepy', beams: false } : { ...actor },
    ]));
    const cfg = { ...props, cast };
    if (bedtime) Object.assign(cfg, { sky: 'night', snow: 'light', falling: false, moon: props.moon || [1010, 110] });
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
    const searchPage = ch.pages.findIndex(candidate => !candidate.find);
    if (!last && index === searchPage) cfg.search = window.StoryArt.search(chNum);
    const find = last ? null : (pg.find || cfg.search);
    const findKey = find ? `find:${chNum}:${page}:${find.key || find.id}` : null;
    const tipKey = !last && pg.tip ? `task:${chNum}:${page}` : null;
    const tips = tipKey ? [pg.tip].flat().map(BipTasks.plan) : [];
    currentPage = {
      find, findKey, findDone: findKey ? get(findKey, false) : false,
      tips, tipKey,
      tipState: tipKey ? get(tipKey, { keys: [], counts: {}, totals: {} }) : null,
      inventory: {}, lit: {},
    };
    if (scene) scene.setScene(cfg, { step: page, night: last && !ch.party });
    else scene = Scene.mount(box, cfg, { chapter: chNum, onTap: (id, meta) => onTap(id, meta, currentPage),
      onProgress: (got, all) => {
        const label = $('findChip')?.querySelector('.find-label');
        if (label && currentPage?.find?.id === 'minifAll') label.textContent = `${currentPage.find.text}: ${got} из ${all}`;
      },
    });
    currentPage.inventory = scene.targetInventory();
    currentPage.lit = scene.litTargets();
    currentPage.tips = currentPage.tips
      .map(tip => BipTasks.resolve(tip, currentPage.inventory)).filter(tip => tip.items.length);

    // подсказки над картинкой
    chipsEl.innerHTML = '';
    if (!last) {
      currentPage.tips.forEach((tip, i) => {
        const result = tipStatus(tip, currentPage);
        chipsEl.insertAdjacentHTML('beforeend', `<div class="chip tip${result.done ? ' found' : ' pulse'}" id="tipChip${i || ''}">${uiIcon('tap')} <span class="tip-label">${esc(progressText(tip, result))}</span> ${uiIcon('check', 'find-check')}</div>`);
        tip.chip = chipsEl.lastElementChild;
      });
      if (find) chipsEl.insertAdjacentHTML('beforeend', `<div class="chip find${currentPage.findDone ? ' found' : ''}" id="findChip">${uiIcon('search')} <span class="find-label">${esc(find.text)}</span> ${uiIcon('check', 'find-check')}</div>`);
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
      text.innerHTML = `<div class="party"><p class="partytitle">${esc(title)}</p><button class="goodnight" id="hooray">${uiIcon('sparkle')} Ура!</button></div>`;
      $('hooray').addEventListener('click', () => {
        const active = scene;
        Scene.sound.gift();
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
        <button class="goodnight" id="goodnight">${uiIcon('star')} Спокойной ночи</button></div></div>
        <svg width="0" height="0" style="position:absolute"><defs><linearGradient id="mini" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ead6fa"/><stop offset="1" stop-color="#8969b5"/></linearGradient></defs></svg>`;
      text.querySelectorAll('.feel button').forEach(b => b.addEventListener('click', () => {
        text.querySelectorAll('.feel button').forEach(x => x.classList.toggle('on', x === b));
        const e = b.dataset.e;
        if (scene) scene.setFace('bip', e);
        Scene.sound.feel(e);
        $('feelline').textContent = {
          happy: 'Би-би-би! Весело!',
          sad: 'Ой… Совсем как капелька.',
          scared: 'Колёсики дрожат!',
          angry: 'Р-р-р! Мотор рычит!',
          surprised: 'Ого! Глаза как фары!',
        }[e];
      }));
      $('goodnight').addEventListener('click', playBedtime);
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
  function onTap(id, meta, pg) {
    let completedNow = false;
    if (pg) {
      const matching = pg.tips.filter(tip => tip.items.some(item => item.id === id) && !tipStatus(tip, pg).done);
      if (matching.length) {
        if (meta?.lit !== undefined) pg.lit[id] = meta.lit;
        for (const tip of matching) {
          const result = BipTasks.tap(tip, pg.tipState, id, meta);
          pg.tipState = result.state;
          completedNow = tipStatus(tip, pg).done || completedNow;
          updateTipChip(tip, pg);
        }
        set(pg.tipKey, pg.tipState);
      }
    }
    if (pg?.find && pg.find.id === id && !pg.findDone) {
      const chip = $('findChip');
      if (chip) {
        pg.findDone = true;
        set(pg.findKey, true);
        chip.classList.add('found');
        completedNow = true;
      }
    }
    if (completedNow && !meta?.objectSound) Scene.sound.found();
  }
  function fill(s) { return String(s).replace(/\{N\}/g, window.BIP_NUM).replace(/\{NAME\}/g, childName() || 'малыш'); }
  function esc(s) { return String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
  function go(d) {
    if (!scene || finishBedtime) return;
    const np = page + d;
    if (np < 0 || np >= total()) return;
    Scene.sound.page(d < 0);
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
    if (finishBedtime && e.key === 'Escape') { finishBedtime(); return; }
    if (!reader.classList.contains('show')) return;
    if (e.key === 'ArrowRight') go(1);
    if (e.key === 'ArrowLeft') go(-1);
    if (e.key === 'Escape') closeChapter();
  });
  const soundButtons = document.querySelectorAll('[data-sound-toggle]');
  function setMute(muted) {
    Scene.sound.muted = muted;
    soundButtons.forEach(button => {
      button.setAttribute('aria-pressed', String(!muted));
      button.title = muted ? 'Звук выключен. Включить звук' : 'Звук включён. Выключить звук';
    });
    set('muted', muted);
  }
  soundButtons.forEach(button => button.addEventListener('click', () => {
    setMute(!Scene.sound.muted);
    if (!Scene.sound.muted) Scene.sound.click();
  }));
  setMute(!!get('muted', false));

  // ---------- тестовый режим ----------
  if (testMode) {
    $('day').addEventListener('input', e => { set('date', +e.target.value); render(); syncBirthday(); });
    $('real').addEventListener('click', () => { set('date', undefined); render(); syncBirthday(); });
    $('reset').addEventListener('click', () => { for (let n = 1; n <= 24; n++) set('read:' + n, undefined); render(); });
  }

  // ---------- снежинки на календаре ----------
  function flakes() {
    const c = $('flakes'), dpr = Math.min(devicePixelRatio || 1, 2);
    const x = c.getContext('2d');
    let w, h, list;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let frameId = 0, running = false;
    function size() {
      w = innerWidth; h = innerHeight; c.width = w * dpr; c.height = h * dpr; x.setTransform(dpr, 0, 0, dpr, 0, 0);
      list = Array.from({ length: Math.round(w * h / 9000) }, () => ({ x: Math.random() * w, y: Math.random() * h, r: .8 + Math.random() * 2.6, v: .3 + Math.random() * .9, s: Math.random() * 6 }));
      if (running && !frameId) frameId = requestAnimationFrame(frame);
    }
    size(); addEventListener('resize', size);
    function frame(tm) {
      frameId = 0;
      if (!running || document.hidden) { running = false; return; }
      x.clearRect(0, 0, w, h);
      for (const p of list) {
        if (!reduce && !reader.classList.contains('show')) { p.y += p.v; p.x += Math.sin(tm / 1600 + p.s) * .3; if (p.y > h + 5) { p.y = -5; p.x = Math.random() * w; } }
        x.globalAlpha = .35 + p.r / 5; x.fillStyle = '#fff'; x.beginPath(); x.arc(p.x, p.y, p.r, 0, 7); x.fill();
      }
      if (!reduce) frameId = requestAnimationFrame(frame);
    }
    return {
      start() { if (running) return; running = true; frameId = requestAnimationFrame(frame); },
      stop() { running = false; cancelAnimationFrame(frameId); frameId = 0; },
    };
  }
  const snowAnimation = flakes();

  let midnight = 0, pageHidden = false;
  const pausedAnimations = new Set();
  function syncActivity() {
    const active = !document.hidden && !pageHidden;
    const reading = reader.classList.contains('show');
    document.documentElement.classList.toggle('app-asleep', !active);
    document.documentElement.classList.toggle('reader-open', reading);
    if (active && currentView === 'city' && !reading) city?.start(); else city?.stop();
    if (active && currentView === 'calendar' && !reading) snowAnimation.start(); else snowAnimation.stop();
    const canPlay = animation => {
      const target = animation.effect?.target;
      return active && target?.isConnected && !target.closest('.view.hidden') &&
        !target.closest('#reader:not(.show)') && !(reading && target.closest('#city, #calendar'));
    };
    for (const animation of pausedAnimations) {
      if (!animation.effect?.target?.isConnected || animation.playState === 'finished' || animation.playState === 'idle') pausedAnimations.delete(animation);
      else if (canPlay(animation)) { animation.play(); pausedAnimations.delete(animation); }
    }
    for (const animation of document.getAnimations()) {
      // CSS timelines are paused by the root classes. Preserve only script-driven
      // animations that were actually running, so user-paused cars stay paused.
      if ('animationName' in animation || 'transitionProperty' in animation) continue;
      if (!canPlay(animation) && animation.playState === 'running') { animation.pause(); pausedAnimations.add(animation); }
    }
    if (!active) { clearTimeout(midnight); midnight = 0; }
    else if (!midnight) refresh();
  }
  function refresh() {
    clearTimeout(midnight); midnight = 0;
    if (document.hidden || pageHidden) return;
    if (!finishBedtime && !$('calendar').classList.contains('hidden')) render();
    const now = new Date();
    window.BIP_NUM = ageOn(profile(), now);
    syncBirthday();
    // Проснуться в полночь и ещё раз утром, когда может начаться праздник.
    const next = now.getHours() < PARTY_FROM
      ? new Date(now.getFullYear(), now.getMonth(), now.getDate(), PARTY_FROM)
      : new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    midnight = setTimeout(refresh, next - now + 1000);
  }
  document.addEventListener('visibilitychange', syncActivity);
  addEventListener('pagehide', () => { pageHidden = true; finishBedtime?.(); syncActivity(); });
  addEventListener('pageshow', () => { pageHidden = false; refresh(); syncActivity(); });
  refresh();
  show(testMode && new URLSearchParams(location.search).has('stars') ? 'calendar' : 'city');

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    const reloadKey = 'bip-sw-v59';
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (sessionStorage.getItem(reloadKey)) return;
      sessionStorage.setItem(reloadKey, '1');
      location.reload();
    });
    navigator.serviceWorker.register('sw.js?v=72', { updateViaCache: 'none' })
      .then(registration => registration.update())
      .catch(() => {});
  }
})();
