// Сцены: мягкая живопись синего часа, тёплые огни, снег, без контуров.
// Каждая страница описывает сцену объектом; здесь она превращается в SVG и оживает от касаний.
(() => {
  const W = 1200, H = 700, ROAD = 560, BASE = 632;
  const INK = '#22305f';

  // ---------- звук (короткие живые эффекты Mixkit + мягкий WebAudio fallback) ----------
  let ac, volume, noiseBuffer, muted = false, unlocked = false;
  const lastSound = new Map();
  const sampleFiles = {
    hornSmall: 'sounds/horn-small.mp3', hornClassic: 'sounds/horn-classic.mp3',
    hornDouble: 'sounds/horn-double.mp3', hornTruck: 'sounds/horn-truck.mp3',
    star: 'sounds/star.mp3', sparkle: 'sounds/sparkle.mp3', crunch: 'sounds/crunch.mp3',
    dog: 'sounds/dog.mp3', birdMelodic: 'sounds/bird-melodic.mp3', birdDouble: 'sounds/bird-double.mp3',
    mouse: 'sounds/mouse.mp3', pageForward: 'sounds/page-forward.mp3', pageBack: 'sounds/page-back.mp3',
    click: 'sounds/click.mp3', whoosh: 'sounds/whoosh.mp3', paper: 'sounds/paper.mp3',
  };
  const sampleBuffers = new Map(), sampleFetches = new Map(), sampleDecodes = new Map();
  let birdTurn = 0;

  function requestSample(name) {
    if (!sampleFiles[name]) return Promise.resolve(null);
    if (!sampleFetches.has(name)) {
      const job = fetch(sampleFiles[name])
        .then(response => response.ok ? response.arrayBuffer() : Promise.reject(new Error(`sound ${response.status}`)))
        .catch(() => { sampleFetches.delete(name); return null; });
      sampleFetches.set(name, job);
    }
    return sampleFetches.get(name);
  }
  function decodeSample(name) {
    if (!ac || sampleBuffers.has(name)) return Promise.resolve(sampleBuffers.get(name));
    if (!sampleDecodes.has(name)) {
      const job = requestSample(name).then(data => data ? ac.decodeAudioData(data.slice(0)) : null)
        .then(buffer => { if (buffer) sampleBuffers.set(name, buffer); return buffer; })
        .catch(() => { sampleDecodes.delete(name); return null; });
      sampleDecodes.set(name, job);
    }
    return sampleDecodes.get(name);
  }
  function playSample(name, { level = .28, rate = 1, delay = 0 } = {}) {
    if (muted || !ac || !volume) return false;
    const buffer = sampleBuffers.get(name);
    if (!buffer) { decodeSample(name); return false; }
    const source = ac.createBufferSource(), gain = ac.createGain();
    const start = ac.currentTime + delay;
    source.buffer = buffer;
    source.playbackRate.setValueAtTime(rate, start);
    gain.gain.setValueAtTime(level, start);
    source.connect(gain).connect(volume);
    source.onended = () => { source.disconnect(); gain.disconnect(); };
    source.start(start);
    return true;
  }
  Object.keys(sampleFiles).forEach(requestSample);
  // iPad/iPhone: без этого WebAudio молчит в беззвучном режиме и до первого «настоящего» касания.
  try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch { }
  function unlockAudio() {
    try {
      if (!ac) {
        ac = new (window.AudioContext || window.webkitAudioContext)();
        volume = ac.createGain();
        volume.gain.value = muted ? 0 : .78;
        const limiter = ac.createDynamicsCompressor();
        limiter.threshold.value = -15;
        limiter.ratio.value = 5;
        limiter.attack.value = .006;
        limiter.release.value = .14;
        volume.connect(limiter).connect(ac.destination);
      }
      if (unlocked && ac.state === 'running') return;
      if (ac.state !== 'running') ac.resume().catch(() => {});
      const b = ac.createBuffer(1, 1, 22050), src = ac.createBufferSource();
      src.buffer = b; src.connect(volume); src.start(0);
      Object.keys(sampleFiles).forEach(decodeSample);
      unlocked = true;
    } catch { }
  }
  ['touchend', 'click', 'keydown'].forEach(e => document.addEventListener(e, unlockAudio, true));

  function ready(name, gap = .12) {
    if (muted) return false;
    if (!ac || ac.state !== 'running') unlockAudio();
    if (!ac || !volume) return false;
    const now = ac.currentTime;
    if (now - (lastSound.get(name) ?? -Infinity) < gap) return false;
    lastSound.set(name, now);
    return true;
  }

  function playVoice(source, start, duration, level, attack, filter) {
    const envelope = ac.createGain();
    envelope.gain.setValueAtTime(.0001, start);
    envelope.gain.linearRampToValueAtTime(level, start + attack);
    envelope.gain.exponentialRampToValueAtTime(.0001, start + duration);
    if (filter) source.connect(filter).connect(envelope);
    else source.connect(envelope);
    envelope.connect(volume);
    source.onended = () => { source.disconnect(); envelope.disconnect(); filter?.disconnect(); };
    source.start(start);
    source.stop(start + duration + .02);
  }

  function breath(center, delay, duration, level, attack = .045) {
    if (!noiseBuffer) {
      noiseBuffer = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      const samples = noiseBuffer.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    }
    const source = ac.createBufferSource(), filter = ac.createBiquadFilter();
    source.buffer = noiseBuffer;
    filter.type = 'bandpass';
    filter.frequency.value = center;
    filter.Q.value = .8;
    playVoice(source, ac.currentTime + delay, duration, level, attack, filter);
  }

  const horns = {
    bip: [440, 523, .25], fara: [392, 330, .28], papa: [196, 175, .34],
    ryzhik: [494, 587, .26], toycar: [554, 659, .24], bus: [262, 220, .34],
    truck: [220, 165, .35], hrum: [233, 175, .33], kovshik: [294, 196, .30],
  };
  const hornSamples = {
    bip: ['hornSmall', 1.04, .30], fara: ['hornClassic', .97, .27], papa: ['hornTruck', .88, .26],
    ryzhik: ['hornSmall', 1.14, .27], toycar: ['hornSmall', 1.28, .22], bus: ['hornClassic', .84, .30],
    truck: ['hornTruck', .94, .29], hrum: ['hornDouble', .86, .27], kovshik: ['hornDouble', .98, .26],
  };
  const starTunes = [[523, 659, 784], [587, 740, 880], [494, 622, 740]];
  const flakeNotes = [440, 494, 523, 587, 659, 698, 784];
  const feelTunes = { happy: [523, 659, 784], sad: [523, 440], scared: [494, 415, 466], angry: [294, 247], surprised: [440, 740, 880] };

  const sound = {
    get muted() { return muted; },
    set muted(value) {
      muted = value;
      if (volume) volume.gain.setTargetAtTime(muted ? 0 : .78, ac.currentTime, .008);
    },
    tone(freq, t0, dur, type = 'sine', vol = .18, slideTo = null) {
      if (muted) return;
      try {
        if (!ac) unlockAudio();
        if (!volume) return;
        const o = ac.createOscillator();
        const s = ac.currentTime + t0;
        o.type = type; o.frequency.setValueAtTime(freq, s);
        if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, s + dur);
        playVoice(o, s, dur, vol, Math.min(.025, dur / 4));
      } catch { /* без звука тоже можно */ }
    },
    chime(notes, spacing = .08, level = .10) {
      notes.forEach((pitch, i) => {
        const delay = i * spacing;
        this.tone(pitch, delay, .34, 'sine', level * .86 ** i);
        this.tone(pitch * 2, delay, .12, 'sine', .022);
      });
    },
    chapter(day = 0) {
      if (!ready('chapter', .22)) return;
      if (!playSample('star', { level: .20, rate: [.96, 1, 1.05][day % 3] })) this.chime(starTunes[day % starTunes.length]);
    },
    locked() {
      if (!ready('chapter', .22)) return;
      if (!playSample('pageBack', { level: .15, rate: .88 })) this.chime([440, 349], .095, .075);
    },
    sparkle() {
      if (!ready('sparkle')) return;
      if (!playSample('sparkle', { level: .16, rate: 1.06 })) this.chime([659, 784, 988, 1319], .06, .075);
    },
    found() {
      if (!ready('found', .22)) return;
      if (playSample('star', { level: .22, rate: 1.05 })) playSample('sparkle', { level: .10, rate: 1.12, delay: .18 });
      else this.chime([523, 784, 1047], .10, .105);
    },
    dayNight(night) {
      if (!ready('dayNight', .22)) return;
      if (!playSample('star', { level: .14, rate: night ? .80 : 1.12 })) this.chime(night ? [587, 440, 349] : [392, 523, 659], .095, .085);
    },
    feel(emotion) {
      if (!ready('feel', .22)) return;
      const rate = { happy: 1.12, sad: .78, scared: .91, angry: .70, surprised: 1.22 }[emotion] || 1;
      if (!playSample(emotion === 'happy' || emotion === 'surprised' ? 'sparkle' : 'star', { level: .13, rate })) this.chime(feelTunes[emotion], .085, .085);
    },
    ping() {
      if (!ready('ping')) return;
      if (!playSample('sparkle', { level: .095, rate: 1.28 })) this.chime([698, 932], .065, .085);
    },
    page(back) {
      if (!ready('page')) return;
      if (!playSample(back ? 'pageBack' : 'pageForward', { level: .13, rate: 1.08 })) this.tone(back ? 415 : 523, 0, .11, 'sine', .07, back ? 330 : 622);
    },
    click() {
      if (!ready('click')) return;
      if (!playSample('click', { level: .12, rate: 1.05 })) this.tone(392, 0, .085, 'triangle', .075, 311);
    },
    light(state) {
      if (!ready('light')) return;
      if (!playSample('click', { level: .11, rate: { red: .88, yellow: 1.03, green: 1.18 }[state] })) this.chime([{ red: 330, yellow: 466, green: 587 }[state]], .08, .08);
    },
    vehicle(id = 'bip') {
      if (id === 'mayak') { this.siren(); return; }
      if (!ready('vehicle', .16)) return;
      const sampled = hornSamples[id] || hornSamples.bip;
      if (playSample(sampled[0], { rate: sampled[1], level: sampled[2] })) return;
      const [pitch, answer, duration] = horns[id] ?? horns.bip;
      this.tone(pitch, 0, duration * .48, 'triangle', .13, pitch * .94);
      this.tone(answer, duration * .49, duration * .56, 'triangle', .12, answer * .92);
      if (id === 'hrum' || id === 'kovshik') breath(470, 0, .25, .20);
    },
    siren() {
      if (!ready('siren', .45)) return;
      this.tone(520, 0, .22, 'sine', .11, 760);
      this.tone(740, .21, .30, 'sine', .095, 455);
    },
    bark() {
      if (!ready('bark', .22)) return;
      if (playSample('dog', { level: .24, rate: 1.06 })) return;
      this.tone(244, 0, .12, 'triangle', .16, 140);
      this.tone(296, .135, .13, 'triangle', .13, 165);
      breath(800, 0, .10, .31, .012);
      breath(950, .135, .11, .26, .012);
    },
    bird() {
      if (!ready('bird', .21)) return;
      const name = birdTurn++ % 2 ? 'birdDouble' : 'birdMelodic';
      if (playSample(name, { level: name === 'birdDouble' ? .20 : .17, rate: 1.04 })) return;
      this.tone(932, 0, .10, 'sine', .10, 1397);
      this.tone(1319, .085, .16, 'sine', .09, 988);
    },
    mouse() {
      if (!ready('mouse')) return;
      if (playSample('mouse', { level: .18, rate: 1.06 })) return;
      this.tone(1020, 0, .075, 'sine', .09, 1400);
      this.tone(1110, .083, .055, 'sine', .066, 1540);
    },
    hop() {
      if (!ready('hop')) return;
      if (!playSample('click', { level: .10, rate: 1.42 })) this.tone(330, 0, .22, 'triangle', .10, 659);
    },
    owl() { if (ready('owl', .35)) this.chime([349, 294], .20, .13); },
    whoosh() {
      if (!ready('whoosh', .23)) return;
      if (playSample('whoosh', { level: .17, rate: 1.10 })) return;
      breath(850, 0, .36, .28, .08);
      this.tone(220, 0, .26, 'sine', .045, 480);
    },
    balloon() {
      if (!ready('balloon', .2)) return;
      if (!playSample('whoosh', { level: .11, rate: 1.42 })) this.tone(440, 0, .33, 'sine', .105, 988);
    },
    gift() {
      if (!ready('gift', .28)) return;
      if (playSample('paper', { level: .12, rate: 1.18 })) playSample('star', { level: .17, rate: 1.08, delay: .16 });
      else this.chime([392, 523, 659, 784], .095, .10);
    },
    crunch() {
      if (!ready('crunch', .25)) return;
      if (!playSample('crunch', { level: .22, rate: .98 })) { breath(1350, 0, .16, .24, .01); breath(920, .14, .18, .20, .01); }
    },
    goodnight() {
      if (!ready('goodnight', .5)) return;
      if (!playSample('star', { level: .14, rate: .72 })) {
        this.tone(523, .2, .6, 'sine', .08); this.tone(392, .8, .8, 'sine', .07); this.tone(330, 1.5, 1.2, 'sine', .06);
      }
    },
    snow() { if (ready('snow', .2)) breath(690, 0, .25, .28, .025); },
    snowflake(count) {
      if (!ready('snowflake', .1)) return;
      if (!playSample('sparkle', { level: .075, rate: .94 + (count % 7) * .055 })) this.chime([flakeNotes[(count - 1) % flakeNotes.length]], .08, .09);
    },
  };

  // ---------- маленькие помощники ----------
  const f = n => Math.round(n * 10) / 10;
  function rng(seed) { return () => (seed = (seed * 16807) % 2147483647) / 2147483647; }

  // ---------- лица ----------
  // expr: happy, sad, scared, angry, surprised, calm, sleepy, brave
  function face(expr, x, y, mx, my, s = 1, lashes = false) {
    let out = '';
    const dx = 15 * s;
    for (const side of [-1, 1]) {
      const cx = x + side * dx;
      if (expr === 'sleepy') {
        out += `<path d="M${f(cx - 8 * s)},${f(y)} q${f(8 * s)},${f(7 * s)} ${f(16 * s)},0" fill="none" stroke="${INK}" stroke-width="${f(3 * s)}" stroke-linecap="round"/>`;
        continue;
      }
      const big = expr === 'scared' || expr === 'surprised';
      const rx = (big ? 10 : 8.5) * s, ry = (big ? 12.5 : 10.5) * s;
      const pr = (expr === 'scared' ? 3.2 : expr === 'surprised' ? 4 : 5.2) * s;
      const py = expr === 'sad' ? y + 3 * s : y + 1 * s;
      out += `<ellipse cx="${f(cx)}" cy="${f(y)}" rx="${f(rx)}" ry="${f(ry)}" fill="#fffdf8"/>`;
      out += `<circle cx="${f(cx + 2 * s)}" cy="${f(py)}" r="${f(pr)}" fill="${INK}"/>`;
      out += `<circle cx="${f(cx + 3.6 * s)}" cy="${f(py - 2.2 * s)}" r="${f(1.7 * s)}" fill="#fff"/>`;
      const ox = cx + side * 10 * s, ix = cx - side * 6 * s;
      let oy = null, iy = null;
      if (expr === 'angry') { oy = y - 17 * s; iy = y - 10 * s; }
      if (expr === 'sad' || expr === 'scared') { oy = y - 11 * s; iy = y - 18 * s; }
      if (expr === 'brave') { oy = y - 18 * s; iy = y - 15 * s; }
      if (oy !== null) out += `<path d="M${f(ox)},${f(oy)} L${f(ix)},${f(iy)}" stroke="${INK}" stroke-width="${f(3 * s)}" stroke-linecap="round"/>`;
      if (lashes && !big) out += `<path d="M${f(cx + side * 7 * s)},${f(y - 8 * s)} l${f(side * 5 * s)},${f(-5 * s)}" stroke="${INK}" stroke-width="${f(2.4 * s)}" stroke-linecap="round"/>`;
    }
    const L = `fill="none" stroke="${INK}" stroke-width="${f(3.2 * s)}" stroke-linecap="round"`;
    if (expr === 'happy' || expr === 'brave') out += `<path d="M${f(mx - 10 * s)},${f(my)} Q${f(mx)},${f(my + 12 * s)} ${f(mx + 10 * s)},${f(my)}" ${L}/>`;
    else if (expr === 'calm' || expr === 'sleepy') out += `<path d="M${f(mx - 7 * s)},${f(my)} Q${f(mx)},${f(my + 6 * s)} ${f(mx + 7 * s)},${f(my)}" ${L}/>`;
    else if (expr === 'sad') out += `<path d="M${f(mx - 9 * s)},${f(my + 6 * s)} Q${f(mx)},${f(my - 3 * s)} ${f(mx + 9 * s)},${f(my + 6 * s)}" ${L}/>`;
    else if (expr === 'scared') out += `<path d="M${f(mx - 11 * s)},${f(my + 3 * s)} q${f(3 * s)},${f(-5 * s)} ${f(5.5 * s)},0 t${f(5.5 * s)},0 t${f(5.5 * s)},0 t${f(5.5 * s)},0" ${L}/>`;
    else if (expr === 'angry') out += `<path d="M${f(mx - 9 * s)},${f(my + 4 * s)} L${f(mx + 9 * s)},${f(my + 4 * s)}" ${L}/>`;
    else if (expr === 'surprised') out += `<ellipse cx="${f(mx)}" cy="${f(my + 3 * s)}" rx="${f(5 * s)}" ry="${f(6.5 * s)}" fill="${INK}"/>`;
    if (expr === 'sad') out += `<path d="M${f(x + dx + 5 * s)},${f(y + 12 * s)} q${f(-4 * s)},${f(7 * s)} 0,${f(10 * s)} q${f(4 * s)},${f(-3 * s)} 0,${f(-10 * s)}" fill="#a9dcff"/>`;
    if (['happy', 'brave', 'calm', 'sleepy'].includes(expr)) {
      out += `<ellipse cx="${f(x - dx - 7 * s)}" cy="${f(my - 3 * s)}" rx="${f(6 * s)}" ry="${f(3.5 * s)}" fill="#ff8fa8" opacity=".55"/>`;
      out += `<ellipse cx="${f(x + dx + 7 * s)}" cy="${f(my - 3 * s)}" rx="${f(6 * s)}" ry="${f(3.5 * s)}" fill="#ff8fa8" opacity=".55"/>`;
    }
    return `<g class="face">${out}</g>`;
  }

  // ---------- общие определения ----------
  function defs(sky) {
    const st = sky.map((c, i) => `<stop offset="${[0, .38, .66, .86, 1][i]}" stop-color="${c}"/>`).join('');
    return `<defs>
      <linearGradient id="gSky" gradientUnits="userSpaceOnUse" x1="0" y1="-120" x2="0" y2="540">${st}</linearGradient>
      <linearGradient id="gSnow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#eff5f9"/><stop offset="1" stop-color="#b8cee5"/></linearGradient>
      <linearGradient id="gSnowFar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cedeee"/><stop offset="1" stop-color="#8aaac8"/></linearGradient>
      <linearGradient id="gMount" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9fb0e6"/><stop offset="1" stop-color="#5d72bd"/></linearGradient>
      <linearGradient id="gRoad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9fb5cf"/><stop offset="1" stop-color="#748daf"/></linearGradient>
      <linearGradient id="gFir" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#559995"/><stop offset="1" stop-color="#265978"/></linearGradient>
      <linearGradient id="gFirFar" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8ab5cf"/><stop offset="1" stop-color="#567d9f"/></linearGradient>
      <linearGradient id="gShopShade" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".18"/><stop offset=".7" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#2a2f5c" stop-opacity=".18"/></linearGradient>
      <linearGradient id="gWin" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e8f4ff"/><stop offset="1" stop-color="#a9c8f2"/></linearGradient>
      <linearGradient id="gBip" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7cc0ed"/><stop offset=".55" stop-color="#498cd0"/><stop offset="1" stop-color="#2e5d92"/></linearGradient>
      <linearGradient id="gFara" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a3dbc5"/><stop offset=".55" stop-color="#65b3a5"/><stop offset="1" stop-color="#3a8d86"/></linearGradient>
      <linearGradient id="gRyzhik" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd2a0"/><stop offset=".55" stop-color="#ff9a5c"/><stop offset="1" stop-color="#ec6f4c"/></linearGradient>
      <linearGradient id="gKovsh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff1a8"/><stop offset=".6" stop-color="#ffd05a"/><stop offset="1" stop-color="#f0a83c"/></linearGradient>
      <linearGradient id="gPapa" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c5bdd7"/><stop offset=".55" stop-color="#8d8db2"/><stop offset="1" stop-color="#646792"/></linearGradient>
      <linearGradient id="gMayak" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6b5a5"/><stop offset=".55" stop-color="#e17f77"/><stop offset="1" stop-color="#ab5664"/></linearGradient>
      <linearGradient id="gSemyon" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#5a68a8"/><stop offset="1" stop-color="#34407c"/></linearGradient>
      <radialGradient id="gWarm"><stop offset="0" stop-color="#fff3c4" stop-opacity=".95"/><stop offset=".35" stop-color="#ffc56b" stop-opacity=".55"/><stop offset="1" stop-color="#ff9a5c" stop-opacity="0"/></radialGradient>
      <radialGradient id="gHorizon"><stop offset="0" stop-color="#ffd6b8" stop-opacity=".55"/><stop offset=".6" stop-color="#f7b8cc" stop-opacity=".18"/><stop offset="1" stop-color="#f7b8cc" stop-opacity="0"/></radialGradient>
      <radialGradient id="gStarGlow"><stop offset="0" stop-color="#fffbe0"/><stop offset=".3" stop-color="#ffe9a0" stop-opacity=".7"/><stop offset="1" stop-color="#ffd37a" stop-opacity="0"/></radialGradient>
      <radialGradient id="gMoon"><stop offset="0" stop-color="#fffaf0"/><stop offset=".7" stop-color="#ffeccc"/><stop offset="1" stop-color="#ffd9b0"/></radialGradient>
      <radialGradient id="gMoonGlow"><stop offset="0" stop-color="#fff2d8" stop-opacity=".55"/><stop offset="1" stop-color="#fff2d8" stop-opacity="0"/></radialGradient>
      <linearGradient id="gPark" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b9b7e6"/><stop offset="1" stop-color="#9794d0"/></linearGradient>
      <linearGradient id="gWall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe9d6"/><stop offset="1" stop-color="#f6cdb8"/></linearGradient>
      <linearGradient id="gWood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c99a78"/><stop offset="1" stop-color="#9c6f55"/></linearGradient>
      <linearGradient id="gIce" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e4f3ff"/><stop offset="1" stop-color="#a9cdf2"/></linearGradient>
      <linearGradient id="gWater" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6f9ee0"/><stop offset="1" stop-color="#3f62b8"/></linearGradient>
      <linearGradient id="gHrum" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe7a0"/><stop offset=".55" stop-color="#ffb35c"/><stop offset="1" stop-color="#e98a45"/></linearGradient>
      <linearGradient id="gToy" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6b5a5"/><stop offset=".55" stop-color="#ff5f7a"/><stop offset="1" stop-color="#d93a5e"/></linearGradient>
      <linearGradient id="gAur1" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8ff0c8" stop-opacity="0"/><stop offset=".3" stop-color="#8ff0c8"/><stop offset=".7" stop-color="#d9a8ff"/><stop offset="1" stop-color="#ff9fd0" stop-opacity="0"/></linearGradient>
      <linearGradient id="gBeam" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff6c8" stop-opacity=".75"/><stop offset="1" stop-color="#fff6c8" stop-opacity="0"/></linearGradient>
      <linearGradient id="gTrail" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff6c8"/></linearGradient>
      <filter id="fGlow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
      <filter id="fSoft"><feGaussianBlur stdDeviation="1.6"/></filter>
      <filter id="fBokeh" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3.5"/></filter>
      <filter id="fShadow" x="-20%" y="-20%" width="140%" height="160%"><feGaussianBlur stdDeviation="5"/></filter>
    </defs>`;
  }

  const SKIES = {
    blue:   ['#234264', '#456f97', '#769cc3', '#b7c9dd', '#d9c8d1'],
    sunset: ['#253e63', '#5573a0', '#8b9ebe', '#d8adb7', '#f1c79b'],
    night:  ['#152e51', '#26486d', '#446a94', '#7293b7', '#a3b7d0'],
    party:  ['#8ab7d2', '#afd2dc', '#d4e1db', '#f1d9b7', '#f8e4b9'],
    dawn:   ['#6789b4', '#a2b6d2', '#d9b6c8', '#edc3b1', '#f5dfc7'],
    snowy:  ['#50739a', '#6690ac', '#93acc5', '#c7d5e2', '#e8e1e7'],
  };

  // ---------- задник ----------
  function starsLayer(seed, n = 46) {
    const r = rng(seed); let s = '';
    for (let i = 0; i < n; i++) {
      const x = r() * W, y = -500 + r() ** 1.3 * 830, rad = .8 + r() * 1.8;
      s += `<circle class="twinkle" cx="${f(x)}" cy="${f(y)}" r="${f(rad)}" fill="#fff" style="animation-delay:${f(-r() * 4)}s;animation-duration:${f(2.5 + r() * 3)}s"/>`;
    }
    return `<g class="stars">${s}</g>`;
  }
  function moon(x, y) {
    return `<g class="tap moon" data-id="moon" transform="translate(${x},${y})">
      <circle r="130" fill="url(#gMoonGlow)"/>
      <circle r="44" fill="url(#gMoon)"/>
      <circle cx="-14" cy="-10" r="7" fill="#f4dcc0" opacity=".6"/><circle cx="12" cy="14" r="9" fill="#f4dcc0" opacity=".5"/>
      <path d="M-14,2 q6,5 12,0 M6,2 q6,5 12,0" fill="none" stroke="#d6a98e" stroke-width="2.6" stroke-linecap="round"/>
      <path d="M-4,16 q4,4 8,0" fill="none" stroke="#d6a98e" stroke-width="2.4" stroke-linecap="round"/>
    </g>`;
  }
  function hillsFar() {
    return `<path d="M0,430 C150,370 260,400 380,385 C520,365 600,410 760,380 C900,355 1020,395 1200,370 L1200,520 L0,520 Z" fill="url(#gSnowFar)" opacity=".9"/>`;
  }
  function mountains(withCity) {
    let s = `<path d="M0,450 L140,300 L230,380 L380,210 L520,360 L640,270 L780,400 L900,250 L1040,370 L1200,290 L1200,520 L0,520 Z" fill="url(#gMount)" opacity=".85"/>
      <path d="M380,210 L420,262 L398,258 L380,280 L360,256 L344,262 Z M900,250 L936,296 L914,292 L900,310 L884,292 L866,298 Z M140,300 L170,334 L140,330 L118,328 Z" fill="#eef1ff" opacity=".9"/>`;
    if (withCity) {
      // далёкий город Огоньково: крошечные огни и Большая ёлка
      s += `<g class="tap" data-id="city" transform="translate(905,252)">
        <circle r="70" fill="url(#gWarm)" opacity=".7"/>
        <path d="M0,-46 L16,-14 L8,-14 L22,8 L-22,8 L-8,-14 L-16,-14 Z" fill="#2f5a8a"/>
        ${[[-6, -20], [5, -10], [-10, 0], [9, 2], [0, -32]].map(([a, b]) => `<circle cx="${a}" cy="${b}" r="2.2" fill="#ffd27a"/>`).join('')}
        <circle cy="-50" r="5" fill="none" stroke="#ffe9a8" stroke-width="1.5" stroke-dasharray="2 3" class="emptystar"/>
      </g>`;
    }
    return s;
  }
  function ground() {
    return `<path d="M0,500 C200,472 420,512 620,490 C820,468 1000,505 1200,482 L1200,700 L0,700 Z" fill="url(#gSnow)"/>`;
  }
  function road(zebra, kind) {
    if (kind === 'none') return '';
    if (kind === 'field') return `<path d="M-50,${ROAD - 30} Q600,${ROAD - 50} 1250,${ROAD - 30} L1250,720 L-50,720 Z" fill="url(#gSnow)"/>`;
    if (kind === 'path') return `<path d="M-50,${ROAD - 30} Q600,${ROAD - 50} 1250,${ROAD - 30} L1250,720 L-50,720 Z" fill="url(#gSnow)"/>
      <path d="M-50,${ROAD + 70} C250,${ROAD + 20} 400,${ROAD + 110} 650,${ROAD + 70} S1000,${ROAD + 30} 1250,${ROAD + 80} L1250,${ROAD + 150} C1000,${ROAD + 100} 900,${ROAD + 150} 650,${ROAD + 130} S250,${ROAD + 100} -50,${ROAD + 140} Z" fill="#dfe6fb"/>`;
    if (kind === 'parking') {
      let lines = '';
      for (let x = 60; x < W; x += 180) lines += `<line x1="${x}" y1="${ROAD + 10}" x2="${x - 30}" y2="${ROAD + 140}" stroke="#ffffff" stroke-width="6" opacity=".8"/>`;
      return `<rect x="-50" y="${ROAD - 10}" width="${W + 100}" height="200" fill="url(#gPark)"/>${lines}
        ${[[200, 610, '#ff8fa8'], [420, 660, '#ffd27a'], [700, 620, '#8fd0ff'], [980, 670, '#b9a8ff'], [300, 690, '#a8f0c8'], [860, 600, '#ff8fa8'], [560, 690, '#ffd27a'], [1100, 630, '#8fd0ff']].map(([x, y, c], i) => `<rect x="${x}" y="${y}" width="10" height="6" rx="2" fill="${c}" transform="rotate(${i * 37} ${x} ${y})"/>`).join('')}`;
    }
    if (kind === 'ice') {
      return `<rect x="-50" y="${ROAD - 20}" width="${W + 100}" height="200" fill="url(#gIce)"/>
        <path d="M80,${ROAD + 30} q120,-12 240,0 M520,${ROAD + 70} q160,-14 320,0 M900,${ROAD + 20} q100,-10 200,0" stroke="#fff" stroke-width="4" opacity=".6" fill="none" stroke-linecap="round"/>
        <path d="M-50,${ROAD - 18} Q300,${ROAD - 40} 600,${ROAD - 22} T1250,${ROAD - 26} L1250,${ROAD - 6} L-50,${ROAD - 4} Z" fill="url(#gSnow)"/>`;
    }
    if (kind === 'bridge') {
      let posts = '';
      for (let x = 20; x < W; x += 60) posts += `<rect x="${x}" y="${ROAD - 34}" width="8" height="36" rx="3" fill="#8fa8e0"/>`;
      return `<rect x="-50" y="${ROAD - 90}" width="${W + 100}" height="100" fill="url(#gWater)"/>
        <path d="M-50,${ROAD - 92} Q300,${ROAD - 104} 600,${ROAD - 90} T1250,${ROAD - 94} L1250,${ROAD - 80} L-50,${ROAD - 80} Z" fill="url(#gSnow)"/>
        ${[[120, -50], [430, -40], [760, -60], [1050, -45]].map(([x, dy]) => `<ellipse cx="${x}" cy="${ROAD + dy}" rx="40" ry="8" fill="#e9f4ff" opacity=".85"/>`).join('')}
        <rect x="-50" y="${ROAD + 70}" width="${W + 100}" height="200" fill="url(#gWater)"/>
        <path class="ripple" d="M60,${ROAD + 110} q30,-8 60,0 M400,${ROAD + 125} q30,-8 60,0 M820,${ROAD + 108} q30,-8 60,0" stroke="#fff" stroke-width="3" opacity=".5" fill="none"/>
        <rect x="-50" y="${ROAD}" width="${W + 100}" height="80" fill="url(#gIce)"/>
        <rect x="-50" y="${ROAD + 72}" width="${W + 100}" height="14" fill="#a9c8f0"/>
        ${[160, 600, 1040].map(x => `<path d="M${x - 120},${ROAD + 86} Q${x},${ROAD + 40} ${x + 120},${ROAD + 86}" fill="#cfe4ff" opacity=".8"/>`).join('')}
        ${posts}<rect x="-50" y="${ROAD - 38}" width="${W + 100}" height="9" rx="4" fill="#7f96d6"/><rect x="-50" y="${ROAD - 42}" width="${W + 100}" height="5" rx="2" fill="#f4f8ff"/><rect x="-50" y="${ROAD - 16}" width="${W + 100}" height="5" rx="2" fill="#7f96d6" opacity=".8"/>`;
    }
    let s = `<rect x="0" y="${ROAD}" width="${W}" height="96" fill="url(#gRoad)"/>
      <path d="M0,${ROAD} C300,${ROAD - 8} 900,${ROAD - 8} 1200,${ROAD}" fill="none" stroke="#eff5f9" stroke-width="10" stroke-linecap="round" opacity=".9"/>
      <line x1="0" y1="${ROAD + 50}" x2="${W}" y2="${ROAD + 50}" stroke="#eef1ff" stroke-width="5" stroke-dasharray="46 34" opacity=".55"/>
      <path d="M0,${ROAD + 96} L1200,${ROAD + 96} L1200,700 L0,700 Z" fill="url(#gSnow)"/>`;
    if (zebra) {
      for (let i = 0; i < 6; i++) s += `<rect x="${zebra + i * 26}" y="${ROAD + 6}" width="15" height="84" rx="4" fill="#eff5f9" opacity=".8"/>`;
    }
    return s;
  }
  function house(x, w, h, body, roof, lit, seed) {
    const r = rng(seed), b = 515, top = b - h;
    let wins = '';
    const cols = Math.max(2, Math.round(w / 60)), rows = Math.max(1, Math.round(h / 75));
    for (let c = 0; c < cols; c++) for (let rr = 0; rr < rows; rr++) {
      const wx = x - w / 2 + 18 + c * ((w - 36) / cols) + 4, wy = top + 22 + rr * 62;
      const on = lit === true || (lit !== false && r() > .35);
      wins += `<rect class="win${on ? ' on' : ''}" x="${f(wx)}" y="${f(wy)}" width="${f((w - 36) / cols - 10)}" height="34" rx="6"/>`;
    }
    const cx = x + w * .22, cy = top - w * .2;
    let icic = '';
    for (let i = 0; i < Math.floor(w / 18); i++) icic += `<path d="M${f(x - w / 2 + 6 + i * 18)},${top + 7} l4,${f(8 + r() * 10)} l4,${f(-8 - r() * 10)} Z" fill="#e9f4ff" opacity=".9"/>`;
    return `<g class="tap house" data-id="house">
      <ellipse cx="${x}" cy="${b + 4}" rx="${w * .62}" ry="12" fill="#7f8fcf" opacity=".35" filter="url(#fShadow)"/>
      <g class="smoke">${[0, 1, 2].map(i => `<circle cx="${f(cx + 9)}" cy="${f(cy - 20)}" r="${10 + i * 3}" fill="#f2f4ff" style="animation-delay:${i * 1.3}s"/>`).join('')}</g>
      <rect x="${f(cx)}" y="${f(cy - 18)}" width="18" height="40" rx="3" fill="${roof}"/><rect x="${f(cx - 3)}" y="${f(cy - 22)}" width="24" height="8" rx="4" fill="#f6f8ff"/>
      <rect x="${x - w / 2}" y="${top}" width="${w}" height="${h}" rx="8" fill="${body}"/>
      <path d="M${x - w / 2 - 16},${top + 6} L${x},${top - w * .42} L${x + w / 2 + 16},${top + 6} Z" fill="${roof}"/>
      <path d="M${x - w / 2 - 18},${top + 6} L${x},${top - w * .42 - 6} L${x + w / 2 + 18},${top + 6} Q${x + w / 4},${top - 4} ${x},${top + 4} Q${x - w / 4},${top - 6} ${x - w / 2 - 18},${top + 6} Z" fill="#f6f8ff"/>
      ${wins}
      <rect x="${x - 15}" y="${b - 50}" width="30" height="50" rx="14" fill="#5b5aa0" opacity=".75"/>
      <circle cx="${x}" cy="${b - 34}" r="9" fill="none" stroke="#3f9f86" stroke-width="5"/><path d="M${x - 5},${b - 26} l5,4 l5,-4" fill="none" stroke="#ff6b7d" stroke-width="3" stroke-linecap="round"/>
      ${icic}
    </g>`;
  }
  function birch(x, base, s, far) {
    const twig = (a, l, y) => `<path d="M${x},${base - y * s} l${f(Math.cos(a) * l * s)},${f(-Math.sin(a) * l * s)}" stroke="#7a6e94" stroke-width="${f(3 * s)}" stroke-linecap="round"/>`;
    return `<g${far ? ' filter="url(#fSoft)"' : ''}><rect x="${f(x - 6 * s)}" y="${f(base - 200 * s)}" width="${f(12 * s)}" height="${f(200 * s)}" rx="${f(5 * s)}" fill="#f4f2ea"/>
      ${[40, 80, 120, 160].map(y => `<rect x="${f(x - 6 * s)}" y="${f(base - y * s)}" width="${f(7 * s)}" height="${f(4 * s)}" fill="#4a4560"/>`).join('')}
      ${twig(.6, 50, 150)}${twig(2.5, 46, 130)}${twig(.9, 40, 100)}${twig(2.2, 36, 90)}${twig(1.2, 30, 185)}${twig(1.9, 30, 175)}
      <ellipse cx="${f(x + 18 * s)}" cy="${f(base - 172 * s)}" rx="${f(14 * s)}" ry="${f(4 * s)}" fill="#fff"/><ellipse cx="${f(x - 20 * s)}" cy="${f(base - 140 * s)}" rx="${f(12 * s)}" ry="${f(4 * s)}" fill="#fff"/></g>`;
  }
  function roundT(x, base, s, far) {
    const c = (dx, dy, r, fill) => `<circle cx="${f(x + dx * s)}" cy="${f(base + dy * s)}" r="${f(r * s)}" fill="${fill}"/>`;
    return `<g${far ? ' filter="url(#fSoft)"' : ''}><rect x="${f(x - 6 * s)}" y="${f(base - 70 * s)}" width="${f(12 * s)}" height="${f(70 * s)}" fill="#8a6a8f"/>${c(-30, -100, 40, '#c9d3f5')}${c(30, -96, 38, '#c9d3f5')}${c(-22, -116, 38, '#eef2ff')}${c(26, -112, 36, '#eef2ff')}${c(0, -146, 40, '#f7f9ff')}</g>`;
  }
  function fir(x, base, s, far) {
    const g = far ? 'url(#gFirFar)' : 'url(#gFir)';
    const layer = (y, w, h) => `<path d="M${x},${y - h} L${x + w},${y} Q${x},${y + 10} ${x - w},${y} Z" fill="${g}"/><path d="M${x},${y - h} L${x + w * .55},${y - h * .45} Q${x},${y - h * .3} ${x - w * .55},${y - h * .45} Z" fill="#f3f6ff" opacity=".92"/>`;
    return `<g class="fir"${far ? ' filter="url(#fSoft)"' : ''}>
      <rect x="${x - 7 * s}" y="${base - 26 * s}" width="${14 * s}" height="${26 * s}" fill="#5d4a7a"/>
      ${layer(base - 22 * s, 62 * s, 70 * s)}${layer(base - 66 * s, 48 * s, 62 * s)}${layer(base - 106 * s, 34 * s, 54 * s)}
    </g>`;
  }
  function lamp(x, on) {
    return `<g class="tap lamp${on ? ' on' : ''}" data-id="lamp">
      <circle class="halo" cx="${x}" cy="398" r="90" fill="url(#gWarm)"/>
      <rect x="${x - 4}" y="400" width="8" height="${ROAD - 400}" rx="4" fill="#3d4a86"/>
      <path d="M${x - 18},402 L${x + 18},402 L${x + 11},380 L${x - 11},380 Z" fill="#3d4a86"/>
      <rect class="bulb" x="${x - 12}" y="382" width="24" height="18" rx="6"/>
      <path d="M${x - 22},380 Q${x},366 ${x + 22},380 Z" fill="#eff5f9"/>
      <rect x="${x - 16}" y="${ROAD - 6}" width="32" height="8" rx="4" fill="#3d4a86"/>
    </g>`;
  }
  // Гирлянда-боке, как огоньки на открытках
  function garland(y0, sag, seed) {
    const r = rng(seed); let s = '';
    const cols = ['#ffd27a', '#ff9f8a', '#9fd8ff', '#c9a8ff', '#a8f0c8', '#ffb3d1'];
    s += `<path d="M-20,${y0} Q600,${y0 + sag} 1220,${y0}" fill="none" stroke="#2c3a78" stroke-width="2" opacity=".5"/>`;
    for (let i = 0; i < 22; i++) {
      const t = (i + .5) / 22, x = -20 + t * 1240, y = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * (y0 + sag) + t * t * y0;
      const c = cols[i % cols.length];
      s += `<g class="bulbs" style="animation-delay:${f(-r() * 3)}s"><circle cx="${f(x)}" cy="${f(y + 8)}" r="16" fill="${c}" opacity=".45" filter="url(#fBokeh)"/><circle cx="${f(x)}" cy="${f(y + 8)}" r="5" fill="${c}"/></g>`;
    }
    return `<g class="tap garland" data-id="garland">${s}</g>`;
  }
  function bigTree(x, base, s, withStar) {
    const r = rng(9); let lights = '';
    const cols = ['#ffd27a', '#ff8f8f', '#8fd0ff', '#c9a8ff', '#9ff0c0'];
    for (let i = 0; i < 26; i++) {
      const t = r(), yy = base - 30 * s - t * 200 * s, half = (1 - t) * 78 * s;
      const xx = x + (r() * 2 - 1) * half * .85;
      lights += `<circle class="tl" cx="${f(xx)}" cy="${f(yy)}" r="${f(5 * s)}" fill="${cols[i % 5]}" style="animation-delay:${f(-r() * 2)}s"/>`;
    }
    return `<g class="tap bigtree" data-id="tree">
      <circle cx="${x}" cy="${base - 120 * s}" r="${190 * s}" fill="url(#gWarm)" opacity=".55"/>
      ${fir(x, base, s * 1.15, false)}
      ${lights}
      ${withStar ? `<g transform="translate(${x},${base - 196 * s})" filter="url(#fGlow)">${starPath(22 * s, 9 * s, '#ffe9a0')}</g>` : ''}
    </g>`;
  }
  function starPath(R, r, fill) {
    let d = '';
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5, rad = i % 2 ? r : R;
      d += (i ? 'L' : 'M') + f(Math.cos(a) * rad) + ',' + f(Math.sin(a) * rad);
    }
    return `<path d="${d}Z" fill="${fill}"/>`;
  }
  function snowLayer(amount, seed) {
    if (!amount) return '';
    const r = rng(seed), n = amount === 'heavy' ? 110 : 55;
    let s = '';
    for (let i = 0; i < n; i++) {
      const x = r() * (W + 200) - 100, rad = 1.6 + r() * (amount === 'heavy' ? 4.6 : 3.4);
      const blur = rad > 4.3 ? ' filter="url(#fSoft)"' : '';
      s += `<circle class="flake" cx="${f(x)}" cy="0" r="${f(rad)}" fill="#fff" opacity="${f(.55 + r() * .45)}"${blur} style="animation-duration:${f(6 + r() * 8)}s;animation-delay:${f(-r() * 14)}s"/>`;
    }
    return `<g class="snow" pointer-events="none">${s}</g>`;
  }

  // ---------- герои ----------
  function wheel(x, y, r) {
    return `<g transform="translate(${x},${y})"><circle r="${r}" fill="#223346"/><circle r="${r * .5}" fill="#aebfcf"/>
      <g class="spin"><rect x="-2" y="${-r * .45}" width="4" height="${r * .9}" rx="2" fill="#70869d"/><rect x="${-r * .45}" y="-2" width="${r * .9}" height="4" rx="2" fill="#70869d"/></g></g>`;
  }
  function shadow(w) { return `<ellipse cx="0" cy="6" rx="${w}" ry="11" fill="#334b6d" opacity=".35" filter="url(#fShadow)"/>`; }
  function beam(x, y, len = 330) {
    return `<path class="beam" d="M${x},${y - 6} L${x + len},${y - 70} L${x + len},${y + 60} L${x},${y + 6} Z" fill="url(#gBeam)"/>`;
  }
  function puffs() {
    return `<g class="puffs"><circle cx="-104" cy="-30" r="9" fill="#eef2ff"/><circle cx="-122" cy="-38" r="12" fill="#eef2ff"/><circle cx="-146" cy="-46" r="15" fill="#eef2ff"/></g>`;
  }
  function wrap(id, o, inner, extraClass = '') {
    const flip = o.flip ? ' scale(-1,1)' : '';
    const tilt = o.tilt ? ` rotate(${o.tilt})` : '';
    const sc = o.scale ? ` scale(${o.scale})` : '';
    return `<g class="tap char ${id} ${extraClass}${o.beams ? ' beams' : ''}" data-id="${id}" transform="translate(${o.x},${o.y ?? BASE})${tilt}${sc}${flip}"><g class="mover"><g class="body">${inner}</g></g></g>`;
  }
  function roundCar(o, grad, num, lashes) {
    const e = o.face || 'happy';
    return `${shadow(98)}${beam(98, -50)}${puffs()}
      <path d="M-92,-22 C-96,-60 -80,-72 -50,-74 L-34,-112 C-28,-124 -18,-128 0,-128 L34,-128 C52,-128 62,-120 70,-104 L82,-76 C100,-72 104,-58 102,-36 L100,-24 C99,-20 96,-18 92,-18 L-86,-18 C-90,-18 -92,-20 -92,-22 Z" fill="${grad}"/>
      <path d="M-84,-41 Q-18,-27 99,-43L98,-25Q97,-21 88,-20H-84Z" fill="#1f4c6c" opacity=".20"/>
      <path d="M-71,-64 C-28,-73 38,-72 82,-68Q49,-66 15,-65Q-38,-65 -71,-64Z" fill="#fff0d7" opacity=".22"/>
      <path d="M-24,-78 L-12,-110 C-8,-118 -2,-120 8,-120 L32,-120 C44,-120 52,-114 58,-102 L70,-78 Z" fill="url(#gWin)"/>
      ${face(e, 22, -98, 26, -58, .95, lashes)}
      <ellipse class="lamp-front" cx="96" cy="-50" rx="7" ry="10" fill="#fff2b0"/>
      <ellipse cx="-90" cy="-46" rx="4" ry="8" fill="#ff7a8a"/>
      ${num !== undefined ? `<circle cx="-48" cy="-52" r="18" fill="#fffdf8"/><text class="num" x="-48" y="-43" text-anchor="middle" font-size="26" font-weight="800" fill="#2e5d92">${num}</text>` : ''}
      ${wheel(-50, -18, 22)}${wheel(58, -18, 22)}`;
  }

  // ---------- мультяшные машинки (силуэты по её референсу 2026-11-29: «жучки», высокая кабина, большие окна) ----------
  function tWheel(x, y, r) {
    return `<g transform="translate(${x},${y})"><circle r="${r}" fill="#2b2f45"/><circle r="${f(r * .58)}" fill="#f6eee2"/><circle r="${f(r * .24)}" fill="#cdbca8"/>
      <g class="spin"><rect x="-2.5" y="${f(-r * .5)}" width="5" height="${f(r)}" rx="2.5" fill="#dccdb9"/><rect x="${f(-r * .5)}" y="-2.5" width="${f(r)}" height="5" rx="2.5" fill="#dccdb9"/></g></g>`;
  }
  const shine = (cx, cy, rx, ry, rot = -8) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" transform="rotate(${rot} ${cx} ${cy})" fill="#fff" opacity=".38"/>`;
  function toonBip(o) {
    const num = o.hideNumber ? undefined : (o.num ?? (window.BIP_NUM || 4));
    return `${shadow(104)}${beam(104, -56)}${puffs()}
      <path d="M-100,-24 C-106,-58 -90,-78 -64,-82 C-54,-130 -24,-152 8,-152 C44,-152 66,-128 76,-90 C98,-86 108,-68 106,-44 L104,-28 C103,-20 98,-16 90,-16 L-92,-16 C-98,-16 -100,-19 -100,-24 Z" fill="url(#gBip)"/>
      <path d="M-101,-46 Q0,-36 106,-46 L104,-28 C103,-20 98,-16 90,-16 L-92,-16 C-98,-16 -101,-19 -101,-24 Z" fill="#163a68" opacity=".2"/>
      <path d="M-48,-90 C-42,-122 -22,-138 -2,-140 L-2,-90 Z" fill="url(#gWin)"/>
      <path d="M8,-140 C34,-138 54,-118 63,-90 L8,-90 Z" fill="url(#gWin)"/>
      ${shine(-14, -140, 30, 6)}${shine(-70, -74, 16, 4, -20)}
      <path d="M3,-88 V-28" stroke="#163a68" stroke-width="2.5" opacity=".25"/>
      ${face(o.face || 'happy', 35, -114, 84, -58, .78)}
      <ellipse class="lamp-front" cx="101" cy="-58" rx="6" ry="9" fill="#fff2b0"/><ellipse cx="-98" cy="-54" rx="4" ry="8" fill="#ff7a8a"/>
      ${num !== undefined ? `<circle cx="-44" cy="-54" r="18" fill="#fffdf8"/><text class="num" x="-44" y="-45" text-anchor="middle" font-size="26" font-weight="800" fill="#2e5d92">${num}</text>` : ''}
      ${tWheel(-58, -18, 22)}${tWheel(62, -18, 22)}`;
  }
  function toonFara(o) {
    const petals = [0, 72, 144, 216, 288].map(a => `<ellipse cx="0" cy="-8" rx="5" ry="8" transform="rotate(${a})" fill="#fffdf8"/>`).join('');
    return `${shadow(116)}${beam(116, -62)}${puffs()}
      <path d="M-112,-26 C-118,-66 -100,-86 -74,-90 C-62,-142 -28,-166 8,-166 C50,-166 74,-140 84,-98 C108,-94 120,-74 118,-48 L116,-30 C115,-21 110,-17 101,-17 L-103,-17 C-110,-17 -112,-21 -112,-26 Z" fill="url(#gFara)"/>
      <path d="M-113,-50 Q0,-40 118,-50 L116,-30 C115,-21 110,-17 101,-17 L-103,-17 C-110,-17 -113,-21 -113,-26 Z" fill="#1f5a5a" opacity=".2"/>
      <path d="M-56,-98 C-48,-134 -26,-152 -4,-154 L-4,-98 Z" fill="url(#gWin)"/>
      <path d="M8,-154 C38,-152 60,-130 70,-98 L8,-98 Z" fill="url(#gWin)"/>
      ${shine(-12, -154, 34, 7)}${shine(-80, -82, 18, 4, -22)}
      <g transform="translate(-52,-58)">${petals}<circle r="5" fill="#ffd27a"/></g>
      ${face(o.face || 'happy', 39, -126, 94, -62, .8)}<path d="M18,-138 l-6,-6 M24,-140 l-3,-8 M54,-138 l6,-6 M48,-140 l3,-8" stroke="#22305f" stroke-width="2.5" stroke-linecap="round"/>
      <ellipse class="lamp-front" cx="113" cy="-62" rx="6" ry="9" fill="#fff2b0"/><ellipse cx="-110" cy="-58" rx="4" ry="8" fill="#ff7a8a"/>
      ${tWheel(-66, -18, 23)}${tWheel(70, -18, 23)}`;
  }
  function toonPapa(o) {
    return `${shadow(166)}${beam(158, -72)}<g transform="translate(-50,-8)">${puffs()}</g>
      <g class="sled"><path d="M-112,-238 L40,-238 Q58,-238 60,-252" fill="none" stroke="#ff6b7d" stroke-width="6" stroke-linecap="round"/><rect x="-106" y="-258" width="142" height="13" rx="5" fill="#ffb35c"/><rect x="-96" y="-238" width="6" height="16" fill="#ff6b7d"/><rect x="20" y="-238" width="6" height="16" fill="#ff6b7d"/></g>
      <rect x="-134" y="-224" width="200" height="9" rx="4" fill="#4b3fa6"/>
      <path d="M-132,-128 L-124,-200 Q-122,-214 -106,-214 L58,-214 Q76,-214 84,-198 L106,-128 Z" fill="url(#gPapa)"/>
      <path d="M-150,-30 L-150,-114 Q-150,-130 -134,-130 L94,-130 Q112,-130 120,-114 L130,-94 Q158,-90 162,-62 L162,-34 Q162,-20 148,-20 L-138,-20 Q-150,-20 -150,-30 Z" fill="url(#gPapa)"/>
      <path d="M-151,-62 Q0,-52 162,-62 L162,-34 Q162,-20 148,-20 L-138,-20 Q-151,-20 -151,-30 Z" fill="#2f2c5e" opacity=".22"/>
      <path d="M-112,-138 L-106,-198 L-30,-198 L-30,-138 Z" fill="url(#gWin)"/>
      <path d="M-18,-198 L50,-198 Q62,-198 68,-188 L88,-138 L-18,-138 Z" fill="url(#gWin)"/>
      ${shine(-40, -208, 60, 5, -2)}${shine(-100, -118, 26, 4, -6)}
      <path d="M-24,-136 V-34" stroke="#2f2c5e" stroke-width="3" opacity=".25"/>
      <circle cx="-156" cy="-84" r="27" fill="#2b2f45"/><circle cx="-156" cy="-84" r="15" fill="#8d8db2"/>
      ${face(o.face || 'happy', 36, -168, 140, -84, 1)}
      <rect x="150" y="-58" width="18" height="12" rx="4" fill="#d7d2ea"/>
      <ellipse class="lamp-front" cx="157" cy="-76" rx="8" ry="12" fill="#fff2b0"/>
      ${tWheel(-90, -24, 34)}${tWheel(96, -24, 34)}`;
  }
  function toonVan(o) {
    return `${shadow(122)}${beam(120, -58)}${puffs()}
      <path d="M-116,-24 L-116,-148 Q-116,-168 -96,-168 L40,-168 Q62,-168 72,-148 L96,-100 Q122,-96 124,-66 L124,-32 Q124,-18 110,-18 L-104,-18 Q-116,-18 -116,-24 Z" fill="${o.grad || 'url(#gRyzhik)'}"/>
      <path d="M-117,-52 Q0,-44 124,-52 L124,-32 Q124,-18 110,-18 L-104,-18 Q-117,-18 -117,-24 Z" fill="#9a3f2c" opacity=".2"/>
      <rect x="-100" y="-152" width="54" height="44" rx="11" fill="url(#gWin)"/><rect x="-38" y="-152" width="54" height="44" rx="11" fill="url(#gWin)"/>
      <path d="M28,-152 L46,-152 Q58,-152 63,-140 L84,-102 L28,-102 Z" fill="url(#gWin)"/>
      ${shine(-30, -162, 64, 5, -1)}
      ${face(o.face || 'happy', 50, -128, 108, -62, .74)}
      <ellipse class="lamp-front" cx="120" cy="-60" rx="6" ry="9" fill="#fff2b0"/><ellipse cx="-114" cy="-56" rx="4" ry="8" fill="#ff7a8a"/>
      ${tWheel(-70, -18, 24)}${tWheel(78, -18, 24)}`;
  }
  const CHARS = {
    bip: o => wrap('bip', o, toonBip(o)),
    fara: o => wrap('fara', o, toonFara(o)),
    papa: o => wrap('papa', o, toonPapa(o)),
    papaOld: o => wrap('papa', o, `${shadow(124)}${beam(122, -52)}${puffs()}
      <g class="sled"><path d="M-96,-150 L20,-150 Q34,-150 36,-160" fill="none" stroke="#ff6b7d" stroke-width="5" stroke-linecap="round"/><rect x="-92" y="-166" width="110" height="10" rx="4" fill="#ffb35c"/></g>
      <rect x="-108" y="-146" width="140" height="7" rx="3" fill="#4b3fa6"/>
      <path d="M-122,-26 L-122,-122 Q-122,-138 -106,-138 L36,-138 Q56,-138 64,-120 L82,-88 Q120,-84 122,-52 L122,-28 Q122,-18 112,-18 L-114,-18 Q-122,-18 -122,-26 Z" fill="url(#gPapa)"/>
      <rect x="-104" y="-124" width="84" height="38" rx="9" fill="url(#gWin)" opacity=".9"/>
      <path d="M6,-88 L6,-126 L38,-126 Q50,-126 56,-114 L70,-88 Z" fill="url(#gWin)"/>
      ${face(o.face || 'happy', 34, -108, 40, -64, .8)}
      <path d="M26,-72 C18,-80 6,-76 6,-68 C14,-72 20,-70 26,-66 Z M34,-72 C42,-80 54,-76 54,-68 C46,-72 40,-70 34,-66 Z" fill="#4b3fa6"/>
      <rect x="-120" y="-60" width="240" height="6" rx="3" fill="#fff" opacity=".22"/>
      <ellipse class="lamp-front" cx="118" cy="-50" rx="6" ry="10" fill="#fff2b0"/>
      ${wheel(-74, -20, 27)}${wheel(76, -20, 27)}`),
    ryzhik: o => wrap('ryzhik', o, toonVan(o)),
    ryzhikOld: o => wrap('ryzhik', o, `${shadow(112)}${beam(106, -48)}${puffs()}
      <path d="M-110,-24 L-110,-122 Q-110,-136 -96,-136 L36,-136 Q56,-136 64,-118 L90,-80 Q108,-76 108,-52 L108,-28 Q108,-18 98,-18 L-102,-18 Q-110,-18 -110,-24 Z" fill="${o.grad || 'url(#gRyzhik)'}"/>
      <path d="M18,-82 L18,-124 L44,-124 Q54,-124 58,-116 L78,-82 Z" fill="url(#gWin)"/>
      <rect x="-96" y="-120" width="96" height="70" rx="10" fill="#ffe3c4" opacity=".35"/>
      ${face(o.face || 'happy', 44, -100, 58, -60, .78)}
      <ellipse class="lamp-front" cx="104" cy="-50" rx="6" ry="9" fill="#fff2b0"/>
      ${wheel(-66, -18, 22)}${wheel(66, -18, 22)}`),
    kovshik: o => wrap('kovshik', o, `${shadow(120)}
      <g class="arm"><path d="M40,-96 L118,-170 L170,-80" fill="none" stroke="url(#gKovsh)" stroke-width="18" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M150,-90 L196,-90 L188,-52 Q176,-40 158,-48 Z" fill="#e9a23c"/></g>
      <rect x="-104" y="-38" width="190" height="34" rx="17" fill="#3b3f78"/>
      ${[-80, -40, 0, 40, 70].map(x => `<circle cx="${x}" cy="-21" r="9" fill="#8f96d0"/>`).join('')}
      <rect x="-92" y="-88" width="150" height="54" rx="14" fill="url(#gKovsh)"/>
      <path d="M-30,-88 L-30,-150 Q-30,-160 -20,-160 L36,-160 Q48,-160 48,-148 L48,-88 Z" fill="url(#gKovsh)"/>
      <rect x="-18" y="-150" width="56" height="44" rx="10" fill="url(#gWin)"/>
      ${face(o.face || 'happy', 10, -130, 10, -72, .8)}`),
    mayak: o => wrap('mayak', o, `${shadow(150)}${beam(150, -52)}${puffs()}
      <path d="M-150,-24 L-150,-104 Q-150,-114 -140,-114 L60,-114 L60,-24 Z" fill="url(#gMayak)"/>
      <path d="M60,-24 L60,-140 Q60,-152 72,-152 L112,-152 Q128,-152 136,-136 L154,-90 Q160,-74 160,-56 L160,-28 Q160,-18 150,-18 L-142,-18 Q-150,-18 -150,-24 Z" fill="url(#gMayak)"/>
      <g class="ladder"><rect x="-140" y="-132" width="190" height="12" rx="5" fill="#e9edff"/>${[-128, -100, -72, -44, -16, 12, 36].map(x => `<rect x="${x}" y="-136" width="6" height="20" fill="#c9cff5"/>`).join('')}</g>
      <rect x="76" y="-142" width="54" height="50" rx="10" fill="url(#gWin)"/>
      <g class="siren"><rect x="84" y="-170" width="38" height="18" rx="8" fill="#8fd0ff"/><circle class="sirenglow" cx="103" cy="-162" r="30" fill="#8fd0ff" opacity="0" filter="url(#fBokeh)"/></g>
      ${face(o.face || 'calm', 103, -120, 112, -74, .85)}
      <rect x="-130" y="-92" width="160" height="10" rx="5" fill="#fff" opacity=".35"/>
      <ellipse class="lamp-front" cx="156" cy="-50" rx="6" ry="9" fill="#fff2b0"/>
      ${wheel(-104, -18, 24)}${wheel(-44, -18, 24)}${wheel(110, -18, 24)}`),
    semyon: o => {
      const L = o.light || 'green';
      const lt = (c, y, name) => `<g class="light ${name}${L === name ? ' on' : ''}"><circle class="lh" cx="0" cy="${y}" r="44" fill="${c}" opacity="0" filter="url(#fBokeh)"/><circle class="lc" cx="0" cy="${y}" r="21" fill="${c}"/><path d="M-26,${y - 16} Q0,${y - 36} 26,${y - 16}" fill="#2c3570"/></g>`;
      return `<g class="tap char semyon" data-id="semyon" data-light="${L}" transform="translate(${o.x},${o.y ?? ROAD - 2}) scale(${f(.82 * (o.scale || 1))})">
        ${shadow(30)}
        <rect x="-6" y="-236" width="12" height="236" rx="6" fill="#3d4a86"/>
        <g class="mover">
          <rect x="-40" y="-470" width="80" height="234" rx="26" fill="url(#gSemyon)"/>
          <path d="M-40,-448 Q-40,-474 -10,-474 L10,-474 Q40,-474 40,-448 Q0,-464 -40,-448 Z" fill="#eff5f9"/>
          ${face(o.face || 'calm', 0, -432, 0, -410, .62)}
          ${lt('#ff6b7d', -372, 'red')}${lt('#ffd25e', -318, 'yellow')}${lt('#6fe3a0', -264, 'green')}
        </g>
      </g>`;
    },
    iskorka: o => {
      const glow = o.glow ?? .8;
      return `<g class="tap char iskorka${o.atTop ? ' on-treetop' : ''}" data-id="iskorka" transform="translate(${o.x},${o.y ?? 560})">
        <g class="fly"><g class="bob">
          <circle class="sglow" r="${f(60 + glow * 90)}" fill="url(#gStarGlow)" opacity="${f(.35 + glow * .65)}"/>
          ${starPath(36, 17, '#ffe58a')}
          <path d="M-8,-24 L0,-34 L6,-22" fill="none" stroke="#fff8d8" stroke-width="3" stroke-linecap="round" opacity=".8"/>
          ${face(o.face || 'happy', 0, -2, 0, 10, .5)}
        </g></g>
      </g>`;
    },
    puppy: o => {
      const peek = o.peek;
      const C = '#bd7958';
      const pup = `<g class="pup">
        <ellipse cx="2" cy="2" rx="30" ry="7" fill="#5b5aa0" opacity=".25"/>
        <path class="tail" d="M-20,-18 Q-42,-30 -36,-50" fill="none" stroke="#8d5949" stroke-width="8" stroke-linecap="round"/>
        <path class="tail" d="M-20,-18 Q-42,-30 -36,-50" fill="none" stroke="${C}" stroke-width="5" stroke-linecap="round"/>
        <ellipse cx="0" cy="-22" rx="22" ry="22" fill="${C}"/>
        <ellipse cx="-8" cy="-18" rx="8" ry="7" fill="#c98b65"/>
        <ellipse cx="-2" cy="-4" rx="8" ry="5" fill="${C}"/><ellipse cx="14" cy="-4" rx="8" ry="5" fill="${C}"/>
        <circle cx="8" cy="-52" r="18" fill="${C}"/>
        <ellipse cx="-5" cy="-57" rx="7" ry="14" fill="#c98b65" transform="rotate(22 -5 -57)"/>
        <ellipse cx="19" cy="-60" rx="5" ry="5" fill="#c98b65"/>
        <circle cx="12" cy="-54" r="2.8" fill="${INK}"/><circle cx="23" cy="-50" r="3.2" fill="${INK}"/>
        <path d="M15,-44 q4,3 8,0" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round"/>
        <path d="M-6,-36 Q8,-30 22,-38" fill="none" stroke="#ff5f7a" stroke-width="5" stroke-linecap="round"/><circle cx="8" cy="-31" r="3.5" fill="#ffd27a"/>
      </g>`;
      const drift = peek ? `<path d="M-46,4 Q-30,-38 0,-34 Q30,-40 48,4 Z" fill="url(#gSnow)"/>` : '';
      return `<g class="tap char puppy" data-id="puppy" transform="translate(${o.x},${o.y ?? 600}) scale(${o.scale ?? 1})"><g class="mover">${pup}</g>${drift}</g>`;
    },
    hrum: o => wrap('hrum', o, `${shadow(140)}${beam(150, -60)}${puffs()}
      <g class="brush"><circle cx="150" cy="-30" r="30" fill="#9aa3d6"/>${[0, 45, 90, 135].map(a => `<rect x="148" y="-58" width="4" height="56" fill="#c9cff5" transform="rotate(${a} 150 -30)"/>`).join('')}</g>
      <path d="M118,-90 L176,-70 L176,-6 L118,-16 Z" fill="#c9d0f2"/>
      <rect x="-130" y="-70" width="250" height="56" rx="14" fill="url(#gHrum)"/>
      <path d="M-20,-70 L-20,-150 Q-20,-162 -8,-162 L70,-162 Q84,-162 88,-148 L100,-70 Z" fill="url(#gHrum)"/>
      <rect x="-6" y="-150" width="86" height="50" rx="10" fill="url(#gWin)"/>
      <rect x="-12" y="-176" width="30" height="14" rx="5" fill="#ff6b7d"/><circle class="beacon2" cx="3" cy="-176" r="16" fill="#ff8f6b" opacity="0" filter="url(#fBokeh)"/>
      ${face(o.face || 'angry', 37, -128, 40, -86, .82)}
      <path d="M16,-146 q14,-8 28,0 M30,-146 q14,-8 28,0" stroke="#fffaf2" stroke-width="6" fill="none" stroke-linecap="round"/>
      ${[-100, -60, -20, 20, 60].map(x => `<rect x="${x}" y="-60" width="22" height="6" rx="3" fill="#fff" opacity=".35"/>`).join('')}
      ${wheel(-90, -16, 26)}${wheel(70, -16, 26)}`),
    bus: o => wrap('bus', o, `${shadow(170)}${puffs()}
      <path d="M-170,-24 L-170,-150 Q-170,-166 -154,-166 L140,-166 Q170,-166 172,-136 L176,-40 Q176,-18 156,-18 L-160,-18 Q-170,-18 -170,-24 Z" fill="#ffd27a"/>
      <rect x="-160" y="-80" width="330" height="10" fill="#ff8fa8"/>
      ${[-150, -95, -40, 15, 70].map((x, i) => `<rect x="${x}" y="-150" width="46" height="50" rx="8" fill="url(#gWin)"/><circle cx="${x + 23}" cy="-118" r="11" fill="#ffd6c2"/><path d="M${x + 10},-122 Q${x + 23},-142 ${x + 36},-122 Z" fill="${['#ff6b7d', '#8fd0ff', '#b9a8ff', '#ffb35c', '#a8f0c8'][i]}"/><circle cx="${x + 19}" cy="-116" r="1.6" fill="#22305f"/><circle cx="${x + 27}" cy="-116" r="1.6" fill="#22305f"/>`).join('')}
      <rect x="125" y="-150" width="40" height="62" rx="8" fill="url(#gWin)"/>
      ${face(o.face || 'calm', 145, -124, 150, -60, .6)}
      ${wheel(-110, -18, 24)}${wheel(110, -18, 24)}`),
    truck: o => wrap('truck', o, `${shadow(160)}
      <rect x="-160" y="-60" width="210" height="40" rx="8" fill="#6f83cf"/>
      ${[-140, -95, -50, -5].map((x, i) => `<g transform="translate(${x + 20},-60)"><path d="M0,-70 L22,-10 L-22,-10 Z" fill="#3f8a9f"/><path d="M0,-50 L16,-4 L-16,-4 Z" fill="#4f9fb0"/><rect x="-3" y="-10" width="6" height="10" fill="#6a5584"/><path d="M0,-70 L10,-44 L-10,-44 Z" fill="#f4f7ff"/></g>`).join('')}
      <path d="M50,-20 L50,-120 Q50,-132 62,-132 L110,-132 Q130,-132 138,-112 L150,-70 Q160,-64 160,-44 L160,-28 Q160,-18 150,-18 L50,-18 Z" fill="#8fa0e8"/>
      <path d="M66,-80 L66,-120 L104,-120 Q114,-120 118,-110 L130,-80 Z" fill="url(#gWin)"/>
      ${face(o.face || 'calm', 98, -100, 110, -52, .65)}
      ${wheel(-110, -18, 22)}${wheel(-20, -18, 22)}${wheel(110, -18, 22)}`),
    toycar: o => wrap('toycar', { scale: .42, ...o }, roundCar(o, 'url(#gToy)', undefined, false).replace('#ff7a8a', '#ffd27a')),
    santa: o => `<g class="tap char santa" data-id="santa" transform="translate(${o.x},${o.y ?? BASE})"><g class="mover">
      ${[[-200, 0], [-320, 6]].map(([dx, dy]) => `<g transform="translate(${dx},${dy})"><ellipse cx="0" cy="-70" rx="52" ry="28" fill="#c9956b"/><rect x="-40" y="-52" width="8" height="52" fill="#a97a55"/><rect x="28" y="-52" width="8" height="52" fill="#a97a55"/><rect x="-24" y="-50" width="8" height="50" fill="#a97a55"/><rect x="12" y="-50" width="8" height="50" fill="#a97a55"/>
        <path d="M40,-82 L60,-122 L84,-118 L70,-82 Z" fill="#c9956b"/><circle cx="74" cy="-118" r="16" fill="#c9956b"/><circle cx="86" cy="-114" r="6" fill="#ff6b7d"/><circle cx="72" cy="-124" r="3" fill="#22305f"/>
        <path d="M66,-132 l-8,-26 m4,12 l-12,-6 M78,-132 l6,-26 m-3,12 l12,-6" stroke="#8a6a4a" stroke-width="4" stroke-linecap="round"/><path d="M40,-80 l-24,10" stroke="#ff6b7d" stroke-width="4"/></g>`).join('')}
      <path d="M-150,-24 Q-160,-110 -60,-110 L60,-110 Q120,-110 120,-60 L120,-24 Z" fill="#e2566f"/>
      <path d="M-170,-6 L130,-6 Q160,-6 160,-36" stroke="#ffd27a" stroke-width="8" fill="none" stroke-linecap="round"/>
      <rect x="-120" y="-150" width="70" height="56" rx="12" fill="#a97a55"/><circle cx="-100" cy="-150" r="10" fill="#8fd0ff"/><circle cx="-70" cy="-152" r="12" fill="#ffd27a"/>
      <circle cx="30" cy="-150" r="30" fill="#e2566f"/><circle cx="30" cy="-176" r="22" fill="#ffd6c2"/>
      <path d="M8,-176 Q30,-120 52,-176 Q30,-160 8,-176 Z" fill="#fff"/><path d="M8,-186 Q30,-232 56,-196 Z" fill="#e2566f"/><circle cx="58" cy="-196" r="7" fill="#fff"/><rect x="6" y="-192" width="48" height="10" rx="5" fill="#fff"/>
      <circle cx="22" cy="-180" r="2.6" fill="#22305f"/><circle cx="38" cy="-180" r="2.6" fill="#22305f"/><circle cx="30" cy="-172" r="4" fill="#ff9e8e"/>
    </g></g>`,
    snowman: o => `<g class="tap char snowman" data-id="snowman" transform="translate(${o.x},${o.y ?? 520})">
      <circle r="110" cy="-60" fill="url(#gWarm)" opacity=".4"/>
      <circle cy="-30" r="34" fill="#f6f8ff"/><circle cy="-82" r="25" fill="#f6f8ff"/>
      ${face(o.face || 'happy', 0, -88, 0, -76, .5)}
      ${o.nose ? '<path d="M0,-80 L22,-77 L0,-74 Z" fill="#ff9a5c"/>' : ''}
    </g>`,
  };

  // ---------- наборы декораций ----------
  const SETS = {
    town: c => `${hillsFar()}
      ${fir(560, 505, .9, true)}${fir(640, 500, .7, true)}
      ${house(140, 170, 160, '#f3c7c9', '#c7748d', c.windows, 11)}
      ${house(360, 140, 120, '#cfd8fb', '#6f83cf', c.windows, 12)}
      ${house(820, 160, 190, '#ffe0bd', '#d9876c', c.windows, 13)}
      ${house(1050, 190, 140, '#e3cdf5', '#8d72c4', c.windows, 14)}
      ${ground()}`,
    garage: c => `${hillsFar()}
      ${fir(980, 500, .9, true)}${fir(1080, 505, 1.1, true)}
      ${house(560, 170, 150, '#cfd8fb', '#6f83cf', c.windows, 21)}
      ${house(830, 150, 120, '#f3c7c9', '#c7748d', c.windows, 22)}
      <g class="garagebox"><rect x="90" y="360" width="240" height="160" rx="16" fill="#ffd9c4"/>
      <path d="M70,370 L210,300 L350,370 Z" fill="#7d86d0"/><path d="M66,372 L210,294 L354,372 Q280,356 210,366 Q140,354 66,372 Z" fill="#f6f8ff"/>
      <rect x="128" y="404" width="164" height="116" rx="10" fill="#ffe9a8"/><rect x="128" y="404" width="164" height="116" rx="10" fill="url(#gWarm)" opacity=".7"/></g>
      ${ground()}`,
    forest: c => {
      const r = rng((c.seed || 1) * 7 + 3); let far = '', near = '';
      for (let i = 0; i < 9; i++) { const x = 40 + i * 140 + r() * 60; far += r() > .3 ? fir(x, 470 + r() * 20, .7 + r() * .4, true) : birch(x, 480, .7 + r() * .3, true); }
      const kinds = [fir, birch, roundT];
      const nx = [[120, 1080], [60, 1140], [200, 980], [90, 1110]][(c.seed || 0) % 4];
      nx.forEach((x, i) => { near += kinds[Math.floor(r() * 3)](x, 560 + r() * 10, 1.1 + r() * .4, false); });
      return `${hillsFar()}${far}${ground()}${near}`;
    },
    room: c => `<rect x="-50" y="-1200" width="${W + 100}" height="${H + 1300}" fill="url(#gWall)"/>
      ${Array.from({ length: 14 }, (_, i) => `<rect x="${i * 90}" y="0" width="3" height="${ROAD}" fill="#e8c0aa" opacity=".5"/>`).join('')}
      <g><rect x="780" y="170" width="250" height="210" rx="14" fill="#2b3c86"/>${[0, 1].map(i => `<rect x="${800 + i * 110}" y="190" width="100" height="170" rx="8" fill="#456f97"/>`).join('')}<circle cx="960" cy="240" r="26" fill="url(#gMoon)"/>${Array.from({ length: 12 }, (_, i) => `<circle cx="${810 + (i * 37) % 200}" cy="${200 + (i * 53) % 150}" r="2" fill="#fff"/>`).join('')}<rect x="770" y="372" width="270" height="14" rx="5" fill="#fff4ea"/></g>
      <g class="tap walllamp" data-id="walllamp"><circle class="lampglow" cx="300" cy="230" r="170" fill="url(#gWarm)"/><rect x="292" y="150" width="16" height="50" fill="#9c6f55"/><path d="M262,200 L338,200 L324,236 L276,236 Z" fill="#ffd27a"/></g>
      <rect x="440" y="300" width="220" height="14" rx="5" fill="#c99a78"/>${[470, 520, 575, 620].map((x, i) => `<rect x="${x - 12}" y="${270 - (i % 2) * 10}" width="24" height="${30 + (i % 2) * 10}" rx="5" fill="${['#8fd0ff', '#ff8fa8', '#ffd27a', '#a8f0c8'][i]}"/>`).join('')}
      ${c.giraffe === true ? `<g class="giraffe" fill="#d6a891" opacity=".9"><path d="M560,520 L560,430 Q560,330 600,250 L612,210 Q630,190 650,205 L660,222 L640,232 L630,262 Q610,330 612,420 L640,420 L640,520 L620,520 L620,460 L585,460 L585,520 Z"/><circle cx="640" cy="200" r="4"/><path d="M630,196 l4,-18 M642,198 l6,-16" stroke="#d6a891" stroke-width="5"/></g>` : c.giraffe === false ? `<g fill="#d6a891" opacity=".9"><rect x="596" y="250" width="10" height="270" rx="4"/><path d="M560,280 Q600,240 642,280" stroke="#d6a891" stroke-width="10" fill="none" stroke-linecap="round"/><circle cx="601" cy="246" r="9"/></g>` : ''}
      <rect x="-50" y="${ROAD - 40}" width="${W + 100}" height="300" fill="url(#gWood)"/>${Array.from({ length: 6 }, (_, i) => `<line x1="-50" y1="${ROAD - 10 + i * 30}" x2="${W + 50}" y2="${ROAD - 10 + i * 30}" stroke="#8a5f48" stroke-width="2" opacity=".5"/>`).join('')}`,
    barn: c => `<rect x="-50" y="-1200" width="${W + 100}" height="${H + 1300}" fill="url(#gWood)"/>
      ${Array.from({ length: 16 }, (_, i) => `<rect x="${i * 80}" y="0" width="4" height="${ROAD}" fill="#7a5040" opacity=".4"/>`).join('')}
      <path d="M-50,120 L600,-40 L1250,120" stroke="#7a5040" stroke-width="24" fill="none"/>
      <rect x="880" y="160" width="160" height="120" rx="10" fill="#2b3c86"/><circle cx="960" cy="210" r="16" fill="url(#gMoon)"/>${Array.from({ length: 30 }, (_, i) => `<circle cx="${890 + (i * 47) % 140}" cy="${170 + (i * 31) % 100}" r="2" fill="#fff" class="flakeb"/>`).join('')}
      <g class="tap walllamp" data-id="walllamp"><circle class="lampglow" cx="220" cy="260" r="150" fill="url(#gWarm)"/><rect x="200" y="230" width="40" height="50" rx="8" fill="#ffd27a"/><rect x="196" y="222" width="48" height="10" rx="4" fill="#4a3a40"/></g>
      ${[[150, 520, 220, 110], [380, 520, 200, 90], [900, 520, 260, 120], [1060, 430, 170, 90]].map(([x, y, w, h]) => `<g><rect x="${x - w / 2}" y="${y - h}" width="${w}" height="${h}" rx="18" fill="#f0cf7a"/>${Array.from({ length: 6 }, (_, i) => `<path d="M${x - w / 2 + 10 + i * w / 6},${y - h + 10} l8,${h - 20}" stroke="#d9b05a" stroke-width="3"/>`).join('')}<rect x="${x - w / 2}" y="${y - h * .55}" width="${w}" height="6" fill="#c98b4a"/></g>`).join('')}
      <rect x="-50" y="${ROAD - 40}" width="${W + 100}" height="300" fill="#e8c77a"/>${Array.from({ length: 40 }, (_, i) => `<path d="M${(i * 61) % 1250},${ROAD - 30 + (i * 37) % 160} l14,-6" stroke="#c9a454" stroke-width="3"/>`).join('')}`,
    party: c => `<rect x="-50" y="-1200" width="${W + 100}" height="${H + 1300}" fill="url(#gSky)"/>
      <rect x="120" y="200" width="960" height="330" rx="40" fill="#fff4ea"/>
      ${[200, 400, 600, 800, 1000].map(x => `<path d="M${x - 50},520 L${x - 50},330 Q${x},270 ${x + 50},330 L${x + 50},520 Z" fill="#ffe0cc"/>`).join('')}
      <rect x="330" y="140" width="540" height="90" rx="45" fill="#ff8fa8"/><text x="600" y="200" text-anchor="middle" font-size="44" font-weight="800" fill="#fffdf8">С днём рождения!</text>
      ${[0, 1].map(k => `<path d="M60,${110 + k * 60} Q600,${200 + k * 60} 1140,${110 + k * 60}" stroke="#7f86c9" stroke-width="2" fill="none"/>${Array.from({ length: 14 }, (_, i) => { const t = (i + .5) / 14, x = 60 + t * 1080, y = (1 - t) * (1 - t) * (110 + k * 60) + 2 * (1 - t) * t * (200 + k * 60) + t * t * (110 + k * 60); return `<path d="M${f(x - 16)},${f(y)} L${f(x + 16)},${f(y)} L${f(x)},${f(y + 30)} Z" fill="${['#ff8fa8', '#ffd27a', '#8fd0ff', '#b9a8ff', '#a8f0c8'][(i + k) % 5]}"/>`; }).join('')}`).join('')}
      ${Array.from({ length: 40 }, (_, i) => `<rect class="confetti" x="${(i * 97) % 1200}" y="${(i * 53) % 400}" width="8" height="14" rx="2" fill="${['#ff8fa8', '#ffd27a', '#8fd0ff', '#b9a8ff', '#a8f0c8'][i % 5]}" style="animation-delay:${-(i * .37) % 6}s;animation-duration:${5 + (i % 4)}s"/>`).join('')}`,
    bigfir: () => `${hillsFar()}
      ${[60, 190, 300, 980, 1110].map((x, i) => fir(x, 476 + (i % 2) * 12, .85 + (i % 2) * .2, true)).join('')}
      ${ground()}
      ${fir(160, 600, 1.2, false)}`,
    crossroad: c => `${hillsFar()}
      ${house(150, 180, 170, '#ffe0bd', '#d9876c', c.windows, 31)}
      ${house(420, 150, 130, '#e3cdf5', '#8d72c4', c.windows, 32)}
      ${fir(620, 505, .8, true)}
      ${house(1060, 170, 150, '#cfd8fb', '#6f83cf', c.windows, 33)}
      ${ground()}`,
    mountains: c => `${mountains(true)}${hillsFar()}${ground()}${fir(90, 560, 1.1, false)}`,
    tunnel: c => `<path d="M-50,520 L-50,300 Q200,120 420,170 Q620,60 820,150 Q1050,90 1250,240 L1250,520 Z" fill="url(#gMount)"/>
      <path d="M420,170 L470,215 L440,212 L420,235 L396,210 L370,214 Z M820,150 L870,196 L840,192 L820,214 L796,192 L770,196 Z" fill="#f4f7ff" opacity=".9"/>
      <path d="M560,${ROAD + 2} L560,420 Q560,330 680,330 Q800,330 800,420 L800,${ROAD + 2} Z" fill="#e8ecff"/>
      <path class="tunnelmouth" d="M585,${ROAD + 2} L585,425 Q585,355 680,355 Q775,355 775,425 L775,${ROAD + 2} Z" fill="#1b2160"/>
      ${c.tunnelLit ? [0, 1, 2, 3, 4, 5].map(i => `<circle class="spot" cx="${620 + i * 24}" cy="${400 + (i % 3) * 30}" r="${10 + (i % 2) * 6}" fill="${['#ff8fa8', '#8fd0ff', '#ffd27a'][i % 3]}" opacity=".7" filter="url(#fBokeh)" style="animation-delay:${-i * .3}s"/>`).join('') : ''}
      ${ground().replace('M0,500', 'M0,520')}${fir(150, 560, 1.2, false)}${fir(1080, 560, 1.3, false)}`,
    river: () => `${hillsFar()}${[80, 230, 960, 1120].map((x, i) => fir(x, 480 + (i % 2) * 10, .9, true)).join('')}${ground()}`,
    fair: c => `${hillsFar()}
      ${house(130, 160, 140, '#ffe0bd', '#d9876c', true, 51)}${house(1080, 170, 150, '#e3cdf5', '#8d72c4', true, 52)}
      <g class="tap carousel" data-id="carousel"><g class="spinner">
        <rect x="586" y="330" width="28" height="190" fill="#ffe9b8"/>
        <path d="M440,330 Q600,210 760,330 Z" fill="#ff8fa8"/>${[0, 1, 2, 3, 4, 5].map(i => `<path d="M${440 + i * 53},330 Q${466 + i * 53},${300 - (i === 0 || i === 5 ? -10 : 10)} ${493 + i * 53},330 Z" fill="${i % 2 ? '#fffaf2' : '#ffb3c6'}"/>`).join('')}
        <circle cx="600" cy="236" r="12" fill="#ffd27a"/>
        ${[470, 535, 665, 730].map((x, i) => `<line x1="${x}" y1="332" x2="${x}" y2="${410 + (i % 2) * 20}" stroke="#ffe9b8" stroke-width="4"/><ellipse class="pony" cx="${x}" cy="${430 + (i % 2) * 20}" rx="26" ry="16" fill="${['#8fd0ff', '#ffd27a', '#b9a8ff', '#a8f0c8'][i]}"/><circle cx="${x + 20}" cy="${418 + (i % 2) * 20}" r="9" fill="${['#8fd0ff', '#ffd27a', '#b9a8ff', '#a8f0c8'][i]}"/>`).join('')}
        ${Array.from({ length: 9 }, (_, i) => `<circle class="tl" cx="${448 + i * 38}" cy="334" r="5" fill="#fff3b0" style="animation-delay:${-i * .2}s"/>`).join('')}
      </g></g>
      ${[[300, '#ff6b7d'], [880, '#3f8a9f']].map(([x, c2]) => `<g><rect x="${x - 60}" y="430" width="120" height="80" rx="6" fill="#fff4e6"/>${[0, 1, 2, 3, 4].map(i => `<path d="M${x - 70 + i * 28},430 L${x - 42 + i * 28},430 L${x - 56 + i * 28},404 Z" fill="${i % 2 ? '#fffaf2' : c2}"/>`).join('')}<circle cx="${x - 26}" cy="470" r="12" fill="#d9876c"/><circle cx="${x + 10}" cy="472" r="10" fill="#ffd27a"/><rect x="${x + 26}" y="460" width="18" height="22" rx="3" fill="#ff8fa8"/></g>`).join('')}
      ${ground()}`,
    lake: () => `${hillsFar()}${[60, 190, 320, 900, 1040, 1160].map((x, i) => fir(x, 480 + (i % 2) * 12, .9 + (i % 3) * .15, true)).join('')}${ground()}`,
    station: () => `${hillsFar()}${fir(80, 500, 1, true)}${fir(1150, 505, 1.1, true)}
      <g class="tap house" data-id="house"><rect x="640" y="380" width="380" height="140" rx="10" fill="#e3f1ff"/>
        <path d="M620,388 L1040,388 L1030,360 L630,360 Z" fill="#3f8a9f"/><path d="M618,390 L1042,390 Q900,374 830,384 Q760,374 618,390 Z" fill="#f6f8ff"/>
        ${[680, 770, 860].map(x => `<rect class="win on" x="${x}" y="410" width="64" height="50" rx="6"/>`).join('')}
        <rect x="950" y="440" width="44" height="80" rx="8" fill="#7a5fb0"/>
        <rect x="690" y="330" width="250" height="34" rx="17" fill="#fffdf8"/><text x="815" y="354" text-anchor="middle" font-size="22" font-weight="800" fill="#3f8a9f">Тёплый бак</text>
        <g class="smoke"><circle cx="980" cy="330" r="10" fill="#f2f4ff"/><circle cx="980" cy="330" r="12" fill="#f2f4ff" style="animation-delay:1.3s"/></g></g>
      <rect x="200" y="360" width="340" height="16" rx="6" fill="#ff8fa8"/>${[230, 510].map(x => `<rect x="${x}" y="376" width="10" height="140" fill="#c9d0f2"/>`).join('')}
      ${[300, 430].map(x => `<g><rect x="${x - 22}" y="430" width="44" height="86" rx="10" fill="#ff8fa8"/><rect x="${x - 14}" y="442" width="28" height="18" rx="3" fill="#e9f2ff"/><path d="M${x + 22},460 q20,10 14,40" stroke="#4a5793" stroke-width="5" fill="none"/></g>`).join('')}
      ${ground()}`,
    square: c => `${hillsFar()}
      ${house(110, 160, 170, '#ffe0bd', '#d9876c', c.windows, 61)}${house(330, 140, 130, '#cfd8fb', '#6f83cf', c.windows, 62)}
      ${house(880, 150, 150, '#f3c7c9', '#c7748d', c.windows, 63)}${house(1090, 170, 180, '#e3cdf5', '#8d72c4', c.windows, 64)}
      ${ground()}`,
  };

  function bokeh(seed, night) {
    const r = rng(seed + 100); let s = '';
    const cols = ['#ffd9a0', '#ffb3c6', '#a8d8ff', '#d8c2ff', '#fff2c8'];
    for (let i = 0; i < 16; i++) {
      const x = r() * W, y = 60 + r() * 380, rad = 10 + r() * 34;
      s += `<circle class="orb" cx="${f(x)}" cy="${f(y)}" r="${f(rad)}" fill="${cols[i % 5]}" opacity="${f((night ? .1 : .14) + r() * .14)}" filter="url(#fBokeh)" style="animation-delay:${f(-r() * 8)}s"/>`;
    }
    return `<g pointer-events="none">${s}</g>`;
  }
  function horizonGlow(night) {
    return `<ellipse cx="600" cy="500" rx="760" ry="${night ? 150 : 210}" fill="url(#gHorizon)" pointer-events="none"/>`;
  }

  // ---------- мелочи на картинке ----------
  function bird(x, y, i) {
    return `<g class="tap bird" data-id="bird" transform="translate(${x},${y})"><g class="flyer">
      <ellipse cx="0" cy="0" rx="15" ry="13" fill="#4a557f"/><ellipse cx="3" cy="4" rx="11" ry="9" fill="#ff7a6b"/>
      <circle cx="10" cy="-8" r="9" fill="#2f3561"/><circle cx="13" cy="-9" r="2" fill="#fff"/><path d="M18,-7 l7,2 l-7,2 Z" fill="#2f3561"/>
      <path class="wing" d="M-8,-4 Q-20,-14 -26,-2 Q-16,2 -8,2 Z" fill="#6b76a6"/><path d="M-13,2 l-10,6 l2,-8 Z" fill="#2f3561"/></g></g>`;
  }
  function bunny(x, y) {
    return `<g class="tap bunny" data-id="bunny" transform="translate(${x},${y})"><g class="hopper">
      <ellipse cx="0" cy="-16" rx="18" ry="15" fill="#fbfcff"/><circle cx="14" cy="-30" r="11" fill="#fbfcff"/>
      <ellipse cx="10" cy="-50" rx="4.5" ry="13" fill="#fbfcff"/><ellipse cx="19" cy="-50" rx="4.5" ry="13" fill="#fbfcff"/>
      <ellipse cx="10" cy="-50" rx="2" ry="8" fill="#ffc4d2"/><ellipse cx="19" cy="-50" rx="2" ry="8" fill="#ffc4d2"/>
      <circle cx="18" cy="-31" r="2" fill="#22305f"/><circle cx="24" cy="-28" r="2" fill="#ff9fb4"/><circle cx="-18" cy="-14" r="6" fill="#fff"/></g></g>`;
  }
  function gift(x, y, c, ribbon, s = 1, i = 0) {
    const toys = [`<circle r="9" fill="#ff8fa8"/><path d="M-9,0 h18" stroke="#fff" stroke-width="3"/>`, `<g transform="scale(.5)">${starPath(18, 8, '#ffe58a')}</g>`, `<circle r="8" fill="#c98b65"/><circle cx="-6" cy="-7" r="3.5" fill="#c98b65"/><circle cx="6" cy="-7" r="3.5" fill="#c98b65"/><circle cx="-3" cy="-1" r="1.5" fill="#22305f"/><circle cx="3" cy="-1" r="1.5" fill="#22305f"/>`, `<rect x="-10" y="-5" width="20" height="8" rx="4" fill="#498cd0"/><circle cx="-6" cy="4" r="3" fill="#223346"/><circle cx="6" cy="4" r="3" fill="#223346"/>`];
    return `<g class="tap gift" data-id="gift" transform="translate(${x},${y}) scale(${s})">
      <g class="toy" opacity="0" transform="translate(0,-30)">${toys[i % toys.length]}</g>
      <rect x="-20" y="-36" width="40" height="36" rx="4" fill="${c}"/><rect x="-4" y="-36" width="8" height="36" fill="${ribbon}"/>
      <g class="lid"><rect x="-24" y="-44" width="48" height="12" rx="4" fill="${c}"/><rect x="-4" y="-44" width="8" height="12" fill="${ribbon}"/><path d="M0,-44 C-14,-60 -22,-46 0,-44 C22,-46 14,-60 0,-44" fill="none" stroke="${ribbon}" stroke-width="4"/></g></g>`;
  }
  function traffic() {
    const cols = ['#ff9fb4', '#ffd27a', '#8fd0ff', '#b9a8ff'];
    let s = `<rect x="-50" y="530" width="${W + 100}" height="16" rx="8" fill="#c9d0f2" opacity=".8"/>`;
    cols.forEach((c, i) => {
      s += `<g class="bgcar" style="animation-delay:${-i * 6}s;animation-duration:${18 + i * 3}s"><g transform="translate(0,544) scale(.24)">
        <path d="M-92,-22 C-96,-60 -80,-72 -50,-74 L-34,-112 C-28,-124 -18,-128 0,-128 L34,-128 C52,-128 62,-120 70,-104 L82,-76 C100,-72 104,-58 102,-36 L100,-24 C99,-20 96,-18 92,-18 L-86,-18 C-90,-18 -92,-20 -92,-22 Z" fill="${c}"/>
        <path d="M-24,-78 L-12,-110 C-8,-118 -2,-120 8,-120 L32,-120 C44,-120 52,-114 58,-102 L70,-78 Z" fill="#e8f4ff"/>
        <circle cx="-50" cy="-18" r="22" fill="#223346"/><circle cx="58" cy="-18" r="22" fill="#223346"/><circle class="hl" cx="98" cy="-48" r="9" fill="#fff2b0"/></g></g>`;
    });
    return `<g pointer-events="none" class="traffic">${s}</g>`;
  }
  function cake(x, y, n) {
    n = Math.max(1, Math.min(9, n | 0));
    let c = '';
    for (let i = 0; i < n; i++) {
      const cx = x - (n - 1) * 11 + i * 22;
      c += `<rect x="${cx - 3.5}" y="${y - 118}" width="7" height="26" rx="3" fill="${['#8fd0ff', '#ff8fa8', '#ffd27a', '#b9a8ff'][i % 4]}"/>
        <g class="flame"><ellipse cx="${cx}" cy="${y - 126}" rx="5" ry="9" fill="#ffd27a"/><ellipse cx="${cx}" cy="${y - 124}" rx="2.4" ry="5" fill="#fffbe0"/><circle cx="${cx}" cy="${y - 126}" r="16" fill="url(#gWarm)"/></g>
        <path class="wisp" d="M${cx},${y - 120} q-6,-10 0,-20 q6,-10 0,-22" fill="none" stroke="#e6ebff" stroke-width="3" stroke-linecap="round"/>`;
    }
    return `<g class="tap cake" data-id="cake">
      <ellipse cx="${x}" cy="${y + 4}" rx="120" ry="16" fill="#fffdf8"/>
      <rect x="${x - 96}" y="${y - 52}" width="192" height="54" rx="14" fill="#ffb3c6"/>
      <rect x="${x - 70}" y="${y - 94}" width="140" height="46" rx="12" fill="#f8e4b9"/>
      <path d="M${x - 96},${y - 44} q12,14 24,0 q12,14 24,0 q12,14 24,0 q12,14 24,0 q12,14 24,0 q12,14 24,0 q12,14 24,0 q12,14 24,0 L${x + 96},${y - 52} L${x - 96},${y - 52} Z" fill="#fffdf8"/>
      <path d="M${x - 70},${y - 86} q10,12 20,0 q10,12 20,0 q10,12 20,0 q10,12 20,0 q10,12 20,0 q10,12 20,0 q10,12 20,0 L${x + 70},${y - 94} L${x - 70},${y - 94} Z" fill="#ff8fa8"/>
      ${[[-60, -24, '#8fd0ff'], [-20, -18, '#ffd27a'], [30, -26, '#b9a8ff'], [70, -18, '#a8f0c8'], [-40, -66, '#8fd0ff'], [20, -62, '#ffd27a']].map(([dx, dy, col]) => `<circle cx="${x + dx}" cy="${y + dy}" r="5" fill="${col}"/>`).join('')}
      ${c}</g>`;
  }
  function balloon(x, y, col, i) {
    return `<g class="tap balloon" data-id="balloon" transform="translate(${x},${y})"><g class="floaty" style="animation-delay:${-i * .7}s">
      <path d="M0,58 q-8,30 4,60 q10,30 -2,60" fill="none" stroke="#e9edff" stroke-width="2"/>
      <ellipse cx="0" cy="0" rx="34" ry="42" fill="${col}"/><path d="M-6,40 l6,10 l6,-10 Z" fill="${col}"/>
      <ellipse cx="-12" cy="-14" rx="8" ry="13" fill="#fff" opacity=".45"/></g></g>`;
  }
  function bigFlake(x, y) {
    const arm = a => `<g transform="rotate(${a})"><line x1="0" y1="0" x2="0" y2="-46" stroke="#fff" stroke-width="6" stroke-linecap="round"/><path d="M-12,-30 L0,-20 L12,-30 M-9,-42 L0,-35 L9,-42" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/></g>`;
    return `<g class="tap" data-id="flake" transform="translate(${x},${y})"><circle r="70" fill="#000" opacity="0"/><g class="bigflake" filter="url(#fGlow)">${[0, 60, 120, 180, 240, 300].map(arm).join('')}<circle r="8" fill="#fff"/></g></g>`;
  }
  function owl(x, y) {
    return `<g class="tap owl" data-id="owl" transform="translate(${x},${y})"><ellipse cx="0" cy="0" rx="22" ry="28" fill="#8a7a9f"/><ellipse cx="0" cy="8" rx="14" ry="16" fill="#d9cfe6"/>
      <path d="M-20,-22 L-14,-38 L-6,-24 Z M20,-22 L14,-38 L6,-24 Z" fill="#8a7a9f"/>
      <g class="owleyes"><circle cx="-9" cy="-10" r="9" fill="#fffbe0"/><circle cx="9" cy="-10" r="9" fill="#fffbe0"/><circle class="pupil" cx="-9" cy="-10" r="4.5" fill="#22305f"/><circle class="pupil" cx="9" cy="-10" r="4.5" fill="#22305f"/></g>
      <path d="M-4,-2 L0,4 L4,-2 Z" fill="#ffb35c"/><rect x="-26" y="26" width="52" height="7" rx="3" fill="#6a5584"/></g>`;
  }
  function bun(x, y, i) {
    const tr = `translate(${x}px,${y}px)`;
    return `<g class="tap" data-id="bun" data-t="${tr}" style="transform:${tr}"><ellipse cx="0" cy="0" rx="16" ry="11" fill="#e0a060"/><ellipse cx="-3" cy="-4" rx="8" ry="4" fill="#f4c486"/><path d="M-8,2 q8,4 16,0" stroke="#b97a40" stroke-width="2" fill="none"/></g>`;
  }
  function mouse(x, y) {
    return `<g class="tap mouse" data-id="mouse" transform="translate(${x},${y})"><g class="mouseb"><ellipse cx="0" cy="-10" rx="16" ry="11" fill="#b9b2cf"/><circle cx="14" cy="-16" r="8" fill="#b9b2cf"/><circle cx="12" cy="-25" r="6" fill="#d9d2ea"/><circle cx="18" cy="-17" r="1.8" fill="#22305f"/><circle cx="22" cy="-14" r="2" fill="#ff9fb4"/><path d="M-16,-8 q-18,4 -22,-8" stroke="#b9b2cf" stroke-width="3" fill="none"/></g></g>`;
  }
  function tracks(kind, at) {
    const L = (d, w = 8) => `<path d="${d}" fill="none" stroke="#c9d3f5" stroke-width="${w}" stroke-linecap="round"/>`;
    if (kind === 'eight') return `<g class="eighttracks" transform="translate(${(at || [760, 610]).join(',')})">${L('M0,0 C80,-50 160,-50 160,0 C160,50 80,50 0,0 C-80,-50 -160,-50 -160,0 C-160,50 -80,50 0,0 Z')}${L('M0,14 C80,-36 146,-36 146,14 C146,64 80,64 0,14 C-80,-36 -146,-36 -146,14 C-146,64 -80,64 0,14 Z', 6)}</g>`;
    if (kind === 'loops') return `<g>${L('M80,640 q120,-60 240,0 t240,0 t240,0 t240,0')}${L('M80,656 q120,-60 240,0 t240,0 t240,0 t240,0', 6)}</g>`;
    if (kind === 'sled') return `<g>${L('M1250,600 C900,610 700,640 300,620', 5)}${L('M1250,630 C900,640 700,670 300,650', 5)}${[0, 1, 2, 3, 4, 5, 6].map(i => `<ellipse cx="${1180 - i * 120}" cy="${618 + (i % 2) * 14}" rx="9" ry="5" fill="#c9d3f5"/>`).join('')}</g>`;
    return '';
  }
  function ladder(x1, y1, x2, y2) {
    const n = 12, dx = (x2 - x1) / n, dy = (y2 - y1) / n, nx = -(y2 - y1), ny = x2 - x1, l = Math.hypot(nx, ny), ox = nx / l * 14, oy = ny / l * 14;
    let s = `<line x1="${x1 - ox}" y1="${y1 - oy}" x2="${x2 - ox}" y2="${y2 - oy}" stroke="#e9edff" stroke-width="7" stroke-linecap="round"/><line x1="${x1 + ox}" y1="${y1 + oy}" x2="${x2 + ox}" y2="${y2 + oy}" stroke="#e9edff" stroke-width="7" stroke-linecap="round"/>`;
    for (let i = 1; i < n; i++) s += `<line x1="${f(x1 + dx * i - ox)}" y1="${f(y1 + dy * i - oy)}" x2="${f(x1 + dx * i + ox)}" y2="${f(y1 + dy * i + oy)}" stroke="#c9cff5" stroke-width="5"/>`;
    return `<g>${s}</g>`;
  }

  // ---------- улица главы 1: боковая улица, витрины, дерево для снегирей, мелкие снежинки ----------
  function sideStreet([cx, top, bottom]) {
    const wb = 150, wt = 26;
    return `<g pointer-events="none">
      <path d="M${cx - wb - 26},${bottom} L${cx - wt - 8},${top} L${cx + wt + 8},${top} L${cx + wb + 26},${bottom} Z" fill="#eef3fb"/>
      <path d="M${cx - wb},${bottom} L${cx - wt},${top} L${cx + wt},${top} L${cx + wb},${bottom} Z" fill="#8fa1c6"/>
      <path d="M${cx - wb},${bottom} L${cx - wt},${top} M${cx + wb},${bottom} L${cx + wt},${top}" stroke="#dfe7f6" stroke-width="5"/>
      <path d="M${cx},${bottom - 4} L${cx},${top + 4}" stroke="#f4ead4" stroke-width="4" stroke-dasharray="18 16" opacity=".8"/>
      <path d="M${cx - 260},${top + 2} Q${cx},${top - 12} ${cx + 260},${top + 2} L${cx + 260},${top + 12} Q${cx},${top - 2} ${cx - 260},${top + 12} Z" fill="#8fa1c6" opacity=".9"/>
    </g>`;
  }
  function cookieSvg(r = 9) { return `<circle r="${r}" fill="#d49c68"/><circle r="${f(r * .75)}" fill="#e8b97f"/><circle cx="${f(-r * .35)}" cy="${f(-r * .2)}" r="${f(r * .16)}" fill="#8a5a43"/><circle cx="${f(r * .3)}" cy="${f(r * .25)}" r="${f(r * .16)}" fill="#8a5a43"/><circle cx="${f(r * .1)}" cy="${f(-r * .45)}" r="${f(r * .13)}" fill="#8a5a43"/>`; }
  function shopFront([x, base, label, kind, s = 1]) {
    const w = 170, h = 150, wall = kind === 'bakery' ? '#e7b3a6' : '#a9b6e6', roof = kind === 'bakery' ? '#7a5577' : '#4f5f9c';
    const stripes = Array.from({ length: 8 }, (_, i) => `<path d="M${-w / 2 + 6 + i * 20},-104 h20 v18 q-10,8 -20,0 Z" fill="${i % 2 ? '#fffdf8' : (kind === 'bakery' ? '#ff8fa8' : '#8fd0ff')}"/>`).join('');
    const goods = kind === 'bakery'
      ? `<rect x="-52" y="-52" width="104" height="4" rx="2" fill="#b98a6a"/>
         ${[-38, -14, 32].map(cx => `<g transform="translate(${cx},-60)">${cookieSvg(9)}</g>`).join('')}
         <g class="tap cookie" data-id="cookie" transform="translate(10,-60)"><circle r="16" fill="#000" opacity="0"/>${cookieSvg(9)}</g>
         <path d="M-44,-30 q12,-16 24,0 Z M-6,-30 q14,-20 28,0 Z M30,-30 q10,-14 20,0 Z" fill="#f0c48a"/>`
      : `<g transform="translate(-30,-40) scale(.22)">${roundCar({ face: 'happy' }, 'url(#gRyzhik)', undefined, false)}</g>
         <circle cx="20" cy="-58" r="11" fill="#c08b5e"/><circle cx="12" cy="-67" r="5" fill="#c08b5e"/><circle cx="28" cy="-67" r="5" fill="#c08b5e"/><circle cx="17" cy="-60" r="1.6" fill="#2e2a3a"/><circle cx="23" cy="-60" r="1.6" fill="#2e2a3a"/>
         <circle cx="40" cy="-34" r="9" fill="#ff8fa8"/><path d="M31,-34 h18" stroke="#fffdf8" stroke-width="3"/>`;
    return `<g transform="translate(${x},${base}) scale(${s})">
      <path d="M${-w / 2 - 26},-2 L${w / 2 + 26},-2 L${w / 2 + 40},22 L${-w / 2 - 40},22 Z" fill="#c9d4ea"/>
      <path d="M${-w / 2 - 40},22 L${w / 2 + 40},22" stroke="#9fb0cf" stroke-width="4"/>
      <rect x="${-w / 2}" y="${-h}" width="${w}" height="${h}" fill="${wall}"/>
      <rect x="${-w / 2}" y="${-h}" width="${w}" height="${h}" fill="url(#gShopShade)"/>
      <path d="M${-w / 2 - 12},${-h} L0,${-h - 46} L${w / 2 + 12},${-h} Z" fill="${roof}"/>
      <path d="M${-w / 2 - 12},${-h} L0,${-h - 46} L${w / 2 + 12},${-h} L${w / 2 + 2},${-h + 4} L0,${-h - 34} L${-w / 2 - 2},${-h + 4} Z" fill="#f4f8ff"/>
      <rect x="-48" y="${-h + 6}" width="96" height="24" rx="8" fill="#fffdf8"/>
      <text x="0" y="${-h + 24}" text-anchor="middle" font-size="17" font-weight="800" fill="#5a4a7a">${label}</text>
      <rect x="-64" y="-96" width="128" height="78" rx="8" fill="#ffe3a6"/>
      <rect x="-64" y="-96" width="128" height="78" rx="8" fill="url(#gWarm)" opacity=".55"/>
      ${goods}
      ${stripes}
      <rect x="-64" y="-20" width="128" height="6" rx="3" fill="#fffdf8" opacity=".7"/>
      <path d="M${-w / 2 - 6},0 Q${-w / 2 + 20},-14 ${-w / 2 + 44},0 Z M${w / 2 - 44},0 Q${w / 2 - 20},-12 ${w / 2 + 6},0 Z" fill="#f1f6fc"/>
    </g>`;
  }
  function branchTree([x, base, s = 1]) {
    return `<g transform="translate(${x},${base}) scale(${s})" pointer-events="none">
      <ellipse cx="0" cy="4" rx="46" ry="8" fill="#334b6d" opacity=".2"/>
      <path d="M-9,0 C-6,-60 -10,-120 -4,-190 L6,-190 C10,-120 8,-60 11,0 Z" fill="#6d5476"/>
      <path d="M-4,-112 C-24,-128 -44,-150 -62,-186" stroke="#6d5476" stroke-width="9" fill="none" stroke-linecap="round"/>
      <path d="M4,-138 C20,-160 30,-184 40,-212" stroke="#6d5476" stroke-width="8" fill="none" stroke-linecap="round"/>
      <path d="M-30,-140 C-38,-142 -46,-138 -52,-132" stroke="#6d5476" stroke-width="5" fill="none" stroke-linecap="round"/>
      <path d="M22,-176 C30,-178 38,-176 46,-170" stroke="#6d5476" stroke-width="5" fill="none" stroke-linecap="round"/>
      <path d="M-70,-188 q10,-8 18,2 M32,-214 q10,-8 16,4 M-58,-134 q8,-6 12,2 M40,-172 q8,-6 12,4 M-10,-190 q8,-10 22,0" stroke="#f6f9ff" stroke-width="6" fill="none" stroke-linecap="round"/>
    </g>`;
  }
  function miniFlake([x, y], i) {
    const arm = a => `<g transform="rotate(${a})"><line x1="0" y1="0" x2="0" y2="-15" stroke="#fff" stroke-width="3" stroke-linecap="round"/><path d="M-4,-9 L0,-6 L4,-9" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round"/></g>`;
    return `<g class="tap minif" data-id="minif" transform="translate(${x},${y})"><circle r="30" fill="#000" opacity="0"/><g class="minib" style="animation-delay:${-i * .7}s">${[0, 60, 120, 180, 240, 300].map(arm).join('')}<circle r="3.5" fill="#fff"/></g></g>`;
  }
  // Сарайчик с сеном у ярмарки (глава 15): та же картинка, тихий угол сбоку.
  function shed([x, b]) {
    const planks = [-60, -20, 20, 60].map(dx => `<rect x="${dx - 2}" y="-116" width="4" height="116" fill="#6e4636" opacity=".45"/>`).join('');
    const hay = Array.from({ length: 14 }, (_, i) => `<path d="M${-34 + i * 5},${-6 - (i % 4) * 7} l${8 - (i % 3) * 5},-12" stroke="${['#ffd38d', '#c08a4e', '#f2c46f'][i % 3]}" stroke-width="2.4" stroke-linecap="round"/>`).join('');
    return `<g class="shed" transform="translate(${x},${b})">
      <ellipse cx="0" cy="4" rx="118" ry="14" fill="#334b6d" opacity=".25"/>
      <path d="M-95,0 L-95,-118 L0,-172 L95,-118 L95,0 Z" fill="#a06f58"/>${planks}
      <path d="M-112,-114 L0,-184 L112,-114 L100,-104 L0,-166 L-100,-104 Z" fill="#f6f8ff"/>
      <rect x="-46" y="-96" width="92" height="96" rx="8" fill="#3b2a35"/>
      <path d="M-44,0 Q-34,-52 0,-58 Q34,-52 44,0 Z" fill="#e3ae66"/>${hay}
      <rect x="-56" y="-100" width="10" height="100" fill="#7d5443"/><rect x="46" y="-100" width="10" height="100" fill="#7d5443"/>
      <circle cx="0" cy="-138" r="15" fill="#ffe9a8" opacity=".9"/></g>`;
  }
  function props(cfg) {
    let s = '';
    if (cfg.shed) s += shed(cfg.shed);
    if (cfg.sideStreet) s += sideStreet(cfg.sideStreet);
    (cfg.shops || []).forEach(sh => { s += shopFront(sh); });
    if (cfg.branchTree) s += branchTree(cfg.branchTree);
    (cfg.miniFlakes || []).forEach((fl, i) => { s += miniFlake(fl, i); });
    if (cfg.tracks) s += tracks(cfg.tracks, cfg.tracksAt);
    // упавший огонёк: появляется после падения звезды и остаётся светиться вдалеке
    if (cfg.fallen) s += `<g class="tap fallen${cfg.falling ? ' late' : ''}" data-id="fallen" transform="translate(${cfg.fallen[0]},${cfg.fallen[1]}) scale(${cfg.fallen[2] || 1})" pointer-events="all"><circle r="62" fill="#ffd76a" opacity=".3"/><circle r="32" fill="#ffe9a0" opacity=".55"/><g transform="translate(2,-12) rotate(18)"><g transform="scale(1.25)">${starPath(17, 7, '#e9a640')}</g>${starPath(17, 7, '#ffe27a')}<circle cx="-5" cy="-2" r="1.8" fill="#7a5a3a"/><circle cx="4" cy="-2" r="1.8" fill="#7a5a3a"/></g><path d="M-50,14 Q-34,-8 -8,-5 Q20,-14 52,14 Z" fill="#d9e4f4"/><path d="M-46,12 Q-30,-4 -8,-1 Q20,-10 48,12 Z" fill="#f1f6fc"/><path d="M-30,0 Q-10,-8 14,-6" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/></g>`;
    if (cfg.ladder) s += ladder(...cfg.ladder);
    if (cfg.rope) { const [a, b, c2, d] = cfg.rope; s += `<path d="M${a},${b} Q${(a + c2) / 2},${(b + d) / 2 + 30} ${c2},${d}" stroke="#8a6a4a" stroke-width="5" fill="none"/>`; }
    if (cfg.snowflake) s += bigFlake(...cfg.snowflake);
    if (cfg.owl) s += owl(...cfg.owl);
    if (cfg.mouse) s += mouse(...cfg.mouse);
    (cfg.buns || []).forEach(([x, y], i) => { s += bun(x, y, i); });
    (cfg.balloons || []).forEach(([x, y, c], i) => { s += balloon(x, y, c, i); });
    if (cfg.cake) s += cake(cfg.cake[0], cfg.cake[1], cfg.cake[2]);
    (cfg.gifts || []).forEach(([x, y], i) => { s += gift(x, y, ['#ff8fa8', '#8fd0ff', '#ffd27a', '#b9a8ff'][i % 4], ['#ffe58a', '#ff6b7d', '#6f83cf', '#fff'][i % 4], .9 + (i % 2) * .2, i); });
    if (cfg.bunny) s += bunny(cfg.bunny[0], cfg.bunny[1]);
    (cfg.birds || []).forEach(([x, y], i) => { s += bird(x, y, i); });
    return s;
  }

  // ---------- сборка ----------
  const castOrder = ['santa', 'semyon', 'bus', 'truck', 'hrum', 'kovshik', 'mayak', 'papa', 'fara', 'ryzhik', 'snowman', 'toycar', 'bip', 'iskorka', 'puppy'];
  const stages = ['sky', 'scenery', 'street', 'objects', 'cast', 'weather', 'search'];
  const svgNS = 'http://www.w3.org/2000/svg';
  const localRefs = markup => markup.replace(/(id="|url\(#)([gf][A-Z]\w*)/g, '$1reader-$2');

  function layers(cfg, chapter) {
    if (cfg.plate) return { sky:'', scenery:BipGallery.reader(cfg.plate), street:'', objects:'', weather:'', search:'' };
    const cast = cfg.cast || {};
    const setting = (SETS[cfg.set || 'town'] || SETS.town);
    const background = window.StoryArt?.backdrop(chapter, cfg);
    const seed = Number(chapter) || cfg.seed || 3;
    const sky = `
      <rect class="tap sky" data-id="sky" x="-50" y="-1200" width="${W + 100}" height="${H + 1200}" fill="url(#gSky)"/>
      ${cfg.stars !== false ? starsLayer(seed, 54) : ''}
      ${horizonGlow(cfg.sky === 'night')}
      ${cfg.aurora ? `<g class="aurora2" filter="url(#fBokeh)"><path d="M-100,120 C200,40 420,200 700,110 C980,30 1200,160 1400,80" stroke="url(#gAur1)" stroke-width="70" fill="none" opacity=".75"/><path d="M-100,200 C260,120 520,260 820,170 C1100,90 1300,210 1400,150" stroke="url(#gAur1)" stroke-width="44" fill="none" opacity=".55"/></g>` : ''}
      ${cfg.moon ? moon(...cfg.moon) : ''}`;
    const scenery = background ?? setting(cfg);
    const street = `
      ${cfg.traffic ? traffic() : ''}
      ${cfg.garland ? garland(cfg.garland, 70, 5) : ''}
      ${background && ['field','path','none','parking'].includes(cfg.roadKind || 'field') && !cfg.zebra ? '' : road(cfg.zebra, cfg.roadKind)}
      ${cfg.tree ? (chapter >= 21 && chapter <= 25
        ? window.StoryArt.mainTree(!cfg.treeDark)
        : `<g class="${cfg.treeDark ? 'treedark' : ''}">${bigTree(cfg.tree[0], cfg.tree[1], cfg.tree[2] || 1, cfg.tree[3])}</g>`) : ''}
      ${(cfg.lamps || []).map(x => lamp(x, cfg.lampsOn)).join('')}
      ${cfg.set === 'bigfir' ? window.StoryArt.forestTree(cast.iskorka?.glow ?? 0) : ''}`;
    const weather = `
      ${cfg.bigdrift ? `<path d="M${cfg.bigdrift - 190},670 Q${cfg.bigdrift - 150},520 ${cfg.bigdrift - 40},540 Q${cfg.bigdrift + 40},500 ${cfg.bigdrift + 120},560 Q${cfg.bigdrift + 180},600 ${cfg.bigdrift + 200},670 Z" fill="url(#gSnow)" pointer-events="none"/>` : ''}
      ${cfg.drift ? `<path d="M${cfg.drift[0] - 80},${cfg.drift[1]} Q${cfg.drift[0] - 50},${cfg.drift[1] - 34} ${cfg.drift[0]},${cfg.drift[1] - 30} Q${cfg.drift[0] + 50},${cfg.drift[1] - 36} ${cfg.drift[0] + 84},${cfg.drift[1]} Z" fill="url(#gSnow)" pointer-events="none"/>` : ''}
      ${snowLayer(cfg.snow, seed + 40)}`;
    return { sky, scenery, street, objects: props(cfg), weather, search: cfg.search?.svg || '' };
  }

  function mount(el, initial, hooks = {}) {
    let cfg = initial;
    let revision = 0;
    let destroyed = false;
    const pending = new Set();
    const driveAnimations = new WeakMap();
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const reduce = reduced.matches;
    const played = new Set();
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" xmlns="${svgNS}" class="scene">
      ${localRefs(defs(SKIES[initial.sky] || SKIES.blue))}
      <defs><clipPath id="reader-frame"><rect width="${W}" height="${H}"/></clipPath>${window.StoryArt?.defs() || ''}</defs>
      <rect class="stage-fill" x="0" y="-2400" width="${W}" height="2400" pointer-events="none"/>
      <g clip-path="url(#reader-frame)">
        ${stages.map(name => `<g data-layer="${name}" class="${name}"></g>`).join('')}
        <g class="chapter-night" pointer-events="none"></g>
        <g class="fx"></g>
      </g>
    </svg>`;
    const svg = el.querySelector('svg');
    const container = Object.fromEntries(stages.map(name => [name, svg.querySelector(`[data-layer="${name}"]`)]));
    const skyGradient = svg.querySelector('#reader-gSky');
    const nightLayer = svg.querySelector('.chapter-night');
    const fx = svg.querySelector('.fx');
    const stageFill = svg.querySelector('.stage-fill');
    let camera = { top: 0, height: H };
    function fit() {
      const { width, height } = el.getBoundingClientRect();
      if (!width || !height) return;
      const naturalHeight = W * height / width;
      // Keep the illustration edge to edge. Reserve its high and low focal points
      // together when the tall Christmas tree or the aurora fills the composition.
      const tallPicture = cfg.plate?.name === '24-treetop' || cfg.cast?.iskorka?.atTop || cfg.aurora;
      const visibleHeight = tallPicture ? Math.max(725, naturalHeight) : naturalHeight;
      const top = H - visibleHeight;
      camera = { top, height: visibleHeight };
      svg.setAttribute('viewBox', `0 ${top} ${W} ${visibleHeight}`);
      svg.setAttribute('preserveAspectRatio', 'none');
    }
    const resize = typeof ResizeObserver === 'function' ? new ResizeObserver(fit) : null;
    if (resize) resize.observe(el);
    else window.addEventListener('resize', fit);

    const prior = new Map();
    const renderedCast = new Map();

    function later(callback, delay) {
      const current = revision;
      const timer = setTimeout(() => {
        pending.delete(timer);
        if (!destroyed && revision === current) callback();
      }, delay);
      pending.add(timer);
      return timer;
    }
    function clearTimers() {
      for (const id of pending) clearTimeout(id);
      pending.clear();
    }
    function fade(node, from = .65, duration = 250) {
      if (reduce || !node.animate) return;
      for (const animation of node.getAnimations?.() || []) animation.cancel();
      node.animate([{ opacity: from }, { opacity: 1 }], { duration, easing: 'ease-out' });
    }
    function nodeFor(id, o) {
      const tmp = document.createElementNS(svgNS, 'g');
      if (id === 'puppy' && o.peek) {
        const dog = wrap(id, o, BipGallery.actor(id, { ...o, peek: false }) ?? '');
        const mound = `<path d="M-58,8 Q-48,-26 -14,-22 Q26,-34 62,8 Z" fill="#e9f1fb"/><path d="M-40,-10 Q-14,-22 20,-20" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" opacity=".8"/>`;
        tmp.innerHTML = localRefs(dog.slice(0, -4) + mound + '</g>');
        return tmp.firstElementChild;
      }
      // Все автомобильные герои используют один конструктор моделей из gallery.js.
      // Уникальные персонажи без автомобильной модели остаются в CHARS.
      const illustration = BipGallery.actor(id, o);
      const sprite = illustration === null ? CHARS[id](o) :
        wrap(id, id === 'fara' ? { scale:1.28, ...o } : o, illustration);
      tmp.innerHTML = localRefs(sprite);
      return tmp.firstElementChild;
    }
    function updateCast(next, animate) {
      for (const id of castOrder) {
        const o = next[id];
        const old = renderedCast.get(id);
        if (!o) {
          old?.node.remove();
          renderedCast.delete(id);
          continue;
        }
        const key = JSON.stringify(o);
        if (old?.key === key) continue;
        const nextNode = nodeFor(id, o);
        if (!old) {
          const following = Array.from(container.cast.children).find(n => castOrder.indexOf(n.dataset.id) > castOrder.indexOf(id));
          container.cast.insertBefore(nextNode, following || null);
          if (animate) fade(nextNode, .2, 300);
          renderedCast.set(id, { key, node: nextNode, o });
          continue;
        }
        const node = old.node;
        driveAnimations.get(node)?.cancel();
        node.setAttribute('transform', nextNode.getAttribute('transform'));
        node.setAttribute('class', nextNode.getAttribute('class'));
        for (const attr of [...node.attributes]) if (attr.name.startsWith('data-') && !nextNode.hasAttribute(attr.name)) node.removeAttribute(attr.name);
        for (const attr of nextNode.attributes) if (attr.name.startsWith('data-')) node.setAttribute(attr.name, attr.value);
        node.replaceChildren(...nextNode.childNodes);
        if (animate && !reduce && node.firstElementChild?.animate) {
          const scale = (o.scale ?? (id === 'fara' ? 1.28 : 1));
          const dx = (old.o.x - o.x) / scale * (o.flip ? -1 : 1);
          const dy = ((old.o.y ?? BASE) - (o.y ?? BASE)) / scale;
          if (dx || dy) node.firstElementChild.animate(
            [{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'translate(0,0)' }],
            { duration: id === 'iskorka' ? 620 : 410, easing: 'cubic-bezier(.22,.8,.3,1)' });
        }
        renderedCast.set(id, { key, node, o });
      }
    }
    function setScene(next, { animate = true, night = false, step = null } = {}) {
      revision++;
      clearTimers();
      const oldSetting = cfg.set;
      cfg = next;
      const stops = SKIES[cfg.sky] || SKIES.blue;
      const indoor = cfg.set === 'room' || cfg.set === 'barn';
      stageFill.setAttribute('fill', cfg.plate?.skyColor || (indoor ? '#3a425c' : stops[0]));
      fit();
      for (let i = 0; i < stops.length; i++) skyGradient.children[i].setAttribute('stop-color', stops[i]);
      for (const [name, content] of Object.entries(layers(cfg, hooks.chapter))) {
        if (prior.get(name) === content) continue;
        container[name].innerHTML = localRefs(content);
        prior.set(name, content);
        if (animate && name === 'scenery') fade(container[name], oldSetting === next.set ? .78 : .43, 340);
      }
      fx.replaceChildren();
      updateCast(cfg.plate ? {} : cfg.cast || {}, animate);
      nightLayer.innerHTML = night ? localRefs(`<rect width="${W}" height="${H}" fill="#142743" opacity=".28"/>${cfg.moon ? '' : moon(1020,110)}`) : '';
      if (night && animate) fade(nightLayer, 0, 650);
      if (cfg.falling) later(() => shootingStar(...(cfg.fallTo || [])), 650);
      if (hooks.chapter === 24 && animate && step === 2 && !played.has('tree')) {
        played.add('tree');
        const tree = svg.querySelector('.bigtree, [data-gallery="tree"]');
        if (cfg.plate && tree && !reduce) {
          tree.animate([{filter:'brightness(.68)'},{filter:'brightness(1.16)',offset:.62},{filter:'brightness(1)'}],{duration:860,easing:'ease-out'});
        }
        if (tree && !reduce) {
          tree.classList.add('tree-lighting');
          [...tree.querySelectorAll('.tl')].sort((a,b)=> +a.getAttribute('cy')- +b.getAttribute('cy'))
            .forEach((bulb,i)=>bulb.style.setProperty('--light-delay', `${Math.floor(i/3)*37}ms`));
        }
      }
    }
    setScene(initial, { animate: false });

    function toSvg(evt) {
      const p = svg.createSVGPoint(); p.x = evt.clientX; p.y = evt.clientY;
      return p.matrixTransform(svg.getScreenCTM().inverse());
    }
    function visBox() { return { x0: 0, y0: Math.max(42, camera.top + 42), x1: W, y1: Math.min(H, camera.top + camera.height) }; }
    function bubble(x, y, text) {
      const w = Math.max(90, text.length * 17 + 40);
      const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      g.setAttribute('class', 'bubble');
      const vb = visBox();
      y = Math.min(Math.max(y, vb.y0 + 70), vb.y1 - 10);
      x = Math.min(Math.max(x, vb.x0 + 20), vb.x1 - 20);
      const bx = Math.min(Math.max(x - w / 2, vb.x0 + 10), vb.x1 - w - 10);
      g.innerHTML = `<rect x="${f(bx)}" y="${f(y - 62)}" width="${f(w)}" height="54" rx="27" fill="#fffdf8" opacity=".95"/>
        <path d="M${f(x - 10)},${f(y - 10)} L${f(x)},${f(y + 6)} L${f(x + 10)},${f(y - 10)} Z" fill="#fffdf8" opacity=".95"/>
        <text x="${f(bx + w / 2)}" y="${f(y - 26)}" text-anchor="middle" font-size="28" font-weight="700" fill="${INK}">${text}</text>`;
      fx.appendChild(g);
      setTimeout(() => g.remove(), 1900);
    }
    function sparkle(x, y, n = 9, color = '#fff6c8') {
      for (let i = 0; i < n; i++) {
        const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
        const a = i / n * Math.PI * 2, d = 50 + Math.random() * 40;
        g.innerHTML = starPath(7 + Math.random() * 5, 3, color);
        g.setAttribute('transform', `translate(${f(x)},${f(y)})`);
        fx.appendChild(g);
        g.animate([{ transform: `translate(${f(x)}px,${f(y)}px) scale(.3)`, opacity: 1 },
          { transform: `translate(${f(x + Math.cos(a) * d)}px,${f(y + Math.sin(a) * d)}px) scale(1)`, opacity: 0 }],
          { duration: 900, easing: 'cubic-bezier(.2,.8,.3,1)' });
        setTimeout(() => g.remove(), 950);
      }
    }
    function snowBurst(x, y, n = 18, dir = 0) {
      for (let i = 0; i < n; i++) {
        const c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
        const r = 3 + Math.random() * 6; c.setAttribute('r', f(r)); c.setAttribute('fill', '#ffffff');
        fx.appendChild(c);
        const a = dir ? (dir > 0 ? -.9 + Math.random() * .9 : Math.PI - .9 * Math.random()) - Math.random() * .5 : Math.random() * Math.PI * 2;
        const d = 60 + Math.random() * 120;
        c.animate([{ transform: `translate(${f(x)}px,${f(y)}px)`, opacity: 1 }, { transform: `translate(${f(x + Math.cos(a) * d)}px,${f(y + Math.sin(a) * d - 30)}px)`, opacity: .9, offset: .6 }, { transform: `translate(${f(x + Math.cos(a) * d * 1.2)}px,${f(y + Math.sin(a) * d + 60)}px)`, opacity: 0 }], { duration: 1100, easing: 'ease-out' });
        setTimeout(() => c.remove(), 1150);
      }
    }
    function shootingStar(toX = 380, toY = 470) {
      sound.whoosh();
      const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      g.innerHTML = localRefs(`<rect x="-160" y="-3" width="160" height="6" rx="3" fill="url(#gTrail)"/><g filter="url(#fGlow)">${starPath(12, 5, '#fff3b0')}</g>`);
      fx.appendChild(g);
      const ang = Math.atan2(toY - 60, toX - 1000) * 180 / Math.PI;
      g.animate([{ transform: `translate(1000px,60px) rotate(${ang}deg)`, opacity: 0 },
        { transform: `translate(${(1000 + toX) / 2}px,${(60 + toY) / 2}px) rotate(${ang}deg)`, opacity: 1, offset: .3 },
        { transform: `translate(${toX}px,${toY}px) rotate(${ang}deg)`, opacity: 1 }], { duration: 1800, easing: 'ease-in' });
      setTimeout(() => { g.remove(); sparkle(toX, toY, 12); sound.ping(); }, 1800);
    }
    function semyonLight() { return svg.querySelector('.semyon')?.dataset.light; }
    function setFace(id, expr) {
      if (cfg.plate && id === 'bip') {
        cfg.plate.face = expr;
        const markup = BipGallery.reader(cfg.plate);
        container.scenery.innerHTML = markup;
        prior.set('scenery', markup);
        return;
      }
      const node = svg.querySelector('.char.' + id + ' .face');
      if (!node) return;
      const next = nodeFor(id, { ...(cfg.cast[id] || {}), face: expr }).querySelector('.face');
      if (next) node.replaceWith(next);
    }
    function wiggle(node) {
      node.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(-4deg)' }, { transform: 'rotate(4deg)' }, { transform: 'rotate(0)' }],
        { duration: 420, easing: 'ease-in-out' });
    }
    function drive(ch) {
      const mover = ch.querySelector('.mover');
      const current = driveAnimations.get(ch);
      if (current?.playState === 'running') {
        current.pause();
        ch.classList.remove('driving');
        return;
      }
      if (current?.playState === 'paused') {
        current.play();
        ch.classList.add('driving');
        return;
      }
      const x = (cfg.cast[ch.dataset.id] || {}).x || 0;
      const out = W + 240 - x, back = -(x + 260);
      ch.classList.add('driving');
      const anim = mover.animate([
        { transform: 'translateX(0)' },
        { transform: `translateX(${out}px)`, offset: .48 },
        { transform: `translateX(${back}px)`, offset: .481 },
        { transform: 'translateX(0)' }],
      { duration: reduce ? 10 : 3200, easing: 'ease-in-out' });
      driveAnimations.set(ch, anim);
      anim.onfinish = () => ch.classList.remove('driving');
    }
    function lineFor(id) {
      return (cfg.lines && cfg.lines[id]) || { bip: 'Би-би!', fara: 'Я рядом, сынок.', papa: 'Бу-у! Я папа!', hrum: 'Хр-рум!', toycar: 'би-би!', bus: 'Бип-бип, бабушки едут!', truck: 'Везу ёлки!', ryzhik: 'Привет! Я Тыковка!', kovshik: 'Пых-пых! Копаем!', mayak: 'Динь-дон!', iskorka: 'Миг-миг!', puppy: 'Гав!', snowman: 'Брр!' }[id];
    }

    function interactiveNodes(id) {
      return [...svg.querySelectorAll('[data-id], [data-gallery]')]
        .filter(node => node.dataset.id === id || node.dataset.gallery === id);
    }
    function tapMeta(node, id) {
      const peers = interactiveNodes(id);
      return { key: `${id}:${Math.max(0, peers.indexOf(node))}`, total: peers.length };
    }
    function targetInventory() {
      const inventory = {};
      svg.querySelectorAll('[data-id], [data-gallery]').forEach(node => {
        const id = node.dataset.id || node.dataset.gallery;
        if (id) inventory[id] = (inventory[id] || 0) + 1;
      });
      return inventory;
    }
    function targetCounts(ids) {
      const inventory = targetInventory();
      return Object.fromEntries((ids || []).map(id => [id, inventory[id] || 0]));
    }

    svg.addEventListener('click', evt => {
      const painted = evt.target.closest('[data-gallery]');
      if (cfg.plate && painted) {
        const point = toSvg(evt);
        hooks.onTap?.(painted.dataset.gallery, tapMeta(painted, painted.dataset.gallery));
        BipGallery.interact(painted, {sound, sparkle, bubble, x:point.x, y:point.y, reduced:reduce, plate:cfg.plate});
        return;
      }
      const t = evt.target.closest('.tap');
      if (!t) return;
      const id = t.dataset.id;
      const p = toSvg(evt);
      hooks.onTap && hooks.onTap(id, tapMeta(t, id));
      if (id === 'sky') { sparkle(p.x, p.y, 7, '#ffffff'); sound.sparkle(); return; }
      if (id === 'moon') { shootingStar(cfg.fallTo?.[0], cfg.fallTo?.[1]); return; }
      if (id === 'house') { t.querySelectorAll('.win').forEach(w => w.classList.toggle('on')); t.classList.remove('puff'); void t.getBBox(); t.classList.add('puff'); sound.ping(); return; }
      if (id === 'lamp') { t.classList.toggle('on'); sound.click(); return; }
      if (id === 'garland' || id === 'tree') { t.classList.toggle('fast'); sound.sparkle(); sparkle(p.x, p.y, 8, '#ffe0a8'); return; }
      if (id === 'city') { sparkle(p.x, p.y, 10); sound.ping(); bubble(p.x, p.y - 40, 'Огоньково'); return; }
      if (id === 'semyon') {
        const order = ['red', 'yellow', 'green'];
        const next = order[(order.indexOf(t.dataset.light) + 1) % 3];
        t.dataset.light = next;
        t.querySelectorAll('.light').forEach(l => l.classList.toggle('on', l.classList.contains(next)));
        sound.light(next);
        bubble(cfg.cast.semyon.x, ROAD - 350, { red: 'Стоп!', yellow: 'Подумай…', green: 'Можно ехать!' }[next]);
        return;
      }
      if (id === 'minif') {
        if (t.classList.contains('got')) return;
        t.classList.add('got'); sparkle(p.x, p.y, 8, '#ffffff');
        const all = svg.querySelectorAll('.minif').length, got = svg.querySelectorAll('.minif.got').length;
        hooks.onProgress?.(got, all);
        if (got === all) hooks.onTap?.('minifAll');
        else sound.snowflake(got);
        return;
      }
      if (id === 'cookie') { sparkle(p.x, p.y, 10, '#ffe0a8'); sound.crunch(); bubble(p.x, p.y - 30, 'Хрум-хрум!'); return; }
      if (id === 'fallen') { sparkle(p.x, p.y, 10, '#fff3b0'); sound.chapter(1); bubble(p.x, p.y - 40, 'Дзынь!'); return; }
      if (id === 'wimmel') { sparkle(p.x, p.y, 10, '#ffe1a6'); sound.ping(); return; }
      if (id === 'bird') {
        sound.bird();
        const fl = t.querySelector('.flyer');
        fl.animate([{ transform: 'translate(0,0)' }, { transform: 'translate(160px,-260px) scale(.6)', opacity: 0, offset: .45 }, { transform: 'translate(-60px,-200px) scale(.6)', opacity: 0, offset: .55 }, { transform: 'translate(0,0)', opacity: 1 }], { duration: 4200, easing: 'ease-in-out' });
        return;
      }
      if (id === 'bunny') { sound.hop(); t.querySelector('.hopper').animate([{ transform: 'translate(0,0)' }, { transform: 'translate(40px,-60px)' }, { transform: 'translate(80px,0)' }, { transform: 'translate(40px,-40px)' }, { transform: 'translate(0,0)' }], { duration: 1400, easing: 'ease-in-out' }); return; }
      if (id === 'cake') {
        const out = !t.classList.contains('out');
        t.classList.toggle('out', out);
        if (out) { sound.whoosh(); later(() => { sparkle(cfg.cake[0], cfg.cake[1] - 140, 14, '#ffe0a8'); sound.sparkle(); }, 350); }
        else sound.ping();
        return;
      }
      if (id === 'balloon') {
        sound.balloon();
        t.querySelector('.floaty').animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-420px)', opacity: 1, offset: .5 }, { transform: 'translateY(-420px)', opacity: 0, offset: .51 }, { transform: 'translateY(60px)', opacity: 0, offset: .52 }, { transform: 'translateY(0)', opacity: 1 }], { duration: 3600, easing: 'ease-in-out' });
        return;
      }
      if (id === 'gift') {
        const open = !t.classList.contains('open');
        t.classList.toggle('open', open);
        if (open) { sparkle(p.x, p.y - 30, 12, '#ffe0a8'); sound.gift(); }
        else sound.click();
        return;
      }
      if (id === 'santa') { sound.gift(); bubble(cfg.cast.santa.x, (cfg.cast.santa.y ?? BASE) - 250, 'Хо-хо-хо!'); sparkle(p.x, p.y, 10); return; }
      if (id === 'carousel') { t.classList.toggle('fast'); sound.sparkle(); return; }
      if (['bip', 'fara', 'papa', 'ryzhik', 'mayak', 'hrum', 'toycar', 'bus', 'truck'].includes(id)) {
        const o = cfg.cast[id];
        const action = (cfg.tapAction && cfg.tapAction[id]) || 'drive';
        const rider = cfg.cast.iskorka && Math.abs(cfg.cast.iskorka.x - o.x) < 90 && (cfg.cast.iskorka.y ?? 560) < (o.y ?? BASE) - 100;
        const by = (o.y ?? BASE) - 150 * (o.scale || 1) - (rider ? 80 : 0);
        if (action === 'eight') {
          const mover = t.querySelector('.mover'), cur = driveAnimations.get(t);
          if (cur?.playState === 'running') { cur.pause(); t.classList.remove('driving'); sound.click(); bubble(o.x, by, 'Стоп!'); return; }
          sound.vehicle(id); bubble(o.x, by, 'Вжух!');
          if (cur?.playState === 'paused') { cur.play(); t.classList.add('driving'); return; }
          const A = 135 / (o.scale || 1), B = 22 / (o.scale || 1), N = 24, frames = [];
          for (let i = 0; i <= N; i++) {
            const a = i / N * Math.PI * 2, x = A * Math.sin(a), y = B * Math.sin(2 * a);
            const dir = Math.cos(a) >= 0 ? 1 : -1;
            frames.push({ transform: `translate(${f(x)}px,${f(y)}px) scale(${dir},1)` });
          }
          t.classList.add('driving');
          const anim = mover.animate(frames, { duration: reduce ? 10 : 4200, iterations: reduce ? 1 : Infinity, easing: 'linear' });
          driveAnimations.set(t, anim);
          return;
        }
        if (action === 'blink') {
          t.classList.remove('blink'); void t.getBBox(); t.classList.add('blink');
          sound.ping(); bubble(o.x + 30, by, 'Миг-миг!');
          later(() => t.classList.remove('blink'), 1300);
          return;
        }
        if (semyonLight() === 'red' && action === 'drive') {
          wiggle(t.querySelector('.body')); bubble(o.x, by, 'Красный — стоим!'); sound.light('red'); return;
        }
        sound.vehicle(id);
        if (id === 'mayak' || id === 'hrum') { t.classList.add('wail'); later(() => t.classList.remove('wail'), 1600); }
        if (id === 'hrum') { const o = cfg.cast.hrum, dir = o.flip ? -1 : 1; snowBurst(o.x + dir * 160 * (o.scale || 1), (o.y ?? BASE) - 70, 26, dir); }
        bubble(o.x, by, lineFor(id));
        if (action === 'drive' && !cfg.jam) drive(t);
        else if (cfg.jam) wiggle(t.querySelector('.body'));
        else wiggle(t.querySelector('.body'));
        return;
      }
      if (id === 'kovshik') {
        const o = cfg.cast.kovshik, dir = o.flip ? -1 : 1;
        t.querySelector('.arm').animate([{ transform: 'rotate(0)' }, { transform: 'rotate(-18deg)' }, { transform: 'rotate(6deg)' }, { transform: 'rotate(0)' }], { duration: 1000, easing: 'ease-in-out' });
        later(() => snowBurst(o.x + dir * 170 * (o.scale || 1), (o.y ?? BASE) - 60, 18, dir), 350);
        sound.vehicle(id); bubble(o.x, (o.y ?? BASE) - 200, lineFor(id)); return;
      }
      if (id === 'flake') {
        const fl = t.querySelector('.bigflake');
        fl.animate([{ transform: 'translate(0,0) rotate(0)', opacity: 1 }, { transform: 'translate(420px,-260px) rotate(540deg)', opacity: 0, offset: .6 }, { transform: 'translate(0,40px)', opacity: 0, offset: .61 }, { transform: 'translate(0,0)', opacity: 1 }], { duration: 3000, easing: 'ease-out' });
        sound.whoosh(); bubble(cfg.snowflake[0], cfg.snowflake[1] - 60, 'Фу-у-у!'); return;
      }
      if (id === 'owl') {
        sound.owl();
        t.classList.remove('hoot'); void t.getBBox(); t.classList.add('hoot');
        bubble(cfg.owl[0], cfg.owl[1] - 50, 'У-ху!'); return;
      }
      if (id === 'bun') { sound.crunch(); t.animate([{ transform: t.getAttribute('data-t') }, { transform: t.getAttribute('data-t') + ' translateY(-30px) scale(0)', opacity: 0 }], { duration: 500, fill: 'forwards' }); bubble(p.x, p.y - 20, 'Хрум!'); return; }
      if (id === 'mouse') { sound.mouse(); t.classList.remove('peek'); void t.getBBox(); t.classList.add('peek'); bubble(cfg.mouse[0], cfg.mouse[1] - 40, 'Пи!'); return; }
      if (id === 'walllamp') { t.classList.toggle('off'); sound.click(); return; }
      if (id === 'santa' && (cfg.cast.santa.y ?? BASE) < 500) {
        sound.gift();
        t.querySelector('.mover').animate([{ transform: 'translate(0,0)' }, { transform: 'translate(-900px,-120px)', opacity: 1, offset: .5 }, { transform: 'translate(900px,-60px)', opacity: 0, offset: .51 }, { transform: 'translate(0,0)', opacity: 1 }], { duration: 4000, easing: 'ease-in-out' });
        return;
      }
      if (id === 'iskorka') {
        const o = cfg.cast.iskorka, gl = t.querySelector('.sglow');
        const g2 = Math.min(1, (+t.dataset.glow || (o.glow ?? .8)) + .25); t.dataset.glow = g2;
        gl.setAttribute('r', f(60 + g2 * 90)); gl.setAttribute('opacity', f(.35 + g2 * .65));
        if (!o.atTop && !reduce) t.querySelector('.fly').animate([{ transform: 'translate(0,0) rotate(0)' }, { transform: 'translate(-60px,-120px) rotate(-120deg)' }, { transform: 'translate(60px,-160px) rotate(-240deg)' }, { transform: 'translate(0,0) rotate(-360deg)' }], { duration: 1600, easing: 'ease-in-out' });
        for (let i = 0; i < 4; i++) later(() => sparkle(o.x + (Math.random() - .5) * 160, (o.y ?? 560) - 120 + Math.random() * 80, 8, '#fff3b0'), i * 220);
        sound.chapter(2);
        bubble(o.x, (o.y ?? 560) - 70, lineFor(id)); return;
      }
      if (id === 'puppy') {
        sound.bark(); bubble(cfg.cast.puppy.x, (cfg.cast.puppy.y ?? 600) - 80, lineFor(id));
        t.querySelector('.mover').animate([{ transform: 'translateY(0)' }, { transform: 'translateY(-34px)' }, { transform: 'translateY(0)' }], { duration: 500, easing: 'ease-out' });
        t.classList.add('found'); return;
      }
      if (id === 'snowman') {
        const o = cfg.cast.snowman;
        t.animate([{ transform: `translate(${o.x}px,${o.y ?? 520}px) rotate(0)` }, { transform: `translate(${o.x}px,${o.y ?? 520}px) rotate(-8deg)` }, { transform: `translate(${o.x}px,${o.y ?? 520}px) rotate(8deg)` }, { transform: `translate(${o.x}px,${o.y ?? 520}px) rotate(0)` }], { duration: 500 });
        snowBurst(o.x, (o.y ?? 520) - 80, 22); sound.snow();
        bubble(o.x, (o.y ?? 520) - 130, (cfg.lines && cfg.lines.snowman) || (o.nose ? 'А-а-апчхи!' : 'Брр! Где мой нос?')); return;
      }
    });

    function destroy() {
      destroyed = true;
      clearTimers();
      for (const record of renderedCast.values()) driveAnimations.get(record.node)?.cancel();
      if (resize) resize.disconnect();
      else window.removeEventListener('resize', fit);
      svg.remove();
    }

    return { setScene, destroy, setFace, targetCounts, targetInventory,
      sparkleAt: (x, y, n, c) => sparkle(x, y, n || 12, c), svg };
  }

  window.Scene = { mount, face, sound, defs, CHARS, starPath, SKIES };
})();
