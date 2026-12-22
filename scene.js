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
    electricCar: 'sounds/electric-car.wav',
    star: 'sounds/star.mp3', sparkle: 'sounds/sparkle.mp3', crunch: 'sounds/crunch.mp3',
    dog: 'sounds/dog.mp3', bird: 'sounds/bird-melodic.mp3', mouse: 'sounds/mouse.mp3',
    sneeze: 'sounds/animal-sneeze.wav', owl: 'sounds/animal-owl.wav', hop: 'sounds/animal-hop.wav',
    rustle: 'sounds/animal-rustle.wav', splash: 'sounds/animal-splash.wav', pageForward: 'sounds/page-forward.mp3', pageBack: 'sounds/page-back.mp3',
    siren: 'sounds/siren.wav', click: 'sounds/click.mp3', whoosh: 'sounds/whoosh.mp3', paper: 'sounds/paper.mp3',
    birthday: 'sounds/birthday.m4a',
  };
  const sampleBuffers = new Map(), sampleFetches = new Map(), sampleDecodes = new Map();
  let objectMedia, objectSource;
  const activeSources = new Set();
  let audioPageHidden = false, needsAudioGesture = true, audioIdleTimer = 0, audioIdleUntil = 0;
  let audioAttemptAt = 0, checkedAudioTime = 0, checkedWallTime = -1;
  const audioVisible = () => !document.hidden && !audioPageHidden;
  const audioBlocked = () => muted || !audioVisible() || needsAudioGesture;

  function audioSession(type) {
    try { if (navigator.audioSession) navigator.audioSession.type = type; } catch { }
  }
  function releaseAudio(requireGesture = true) {
    clearTimeout(audioIdleTimer); audioIdleTimer = 0; audioIdleUntil = 0;
    stopObjectSound();
    for (const source of activeSources) { try { source.stop(); source.disconnect(); } catch { } }
    activeSources.clear();
    if (objectMedia) {
      objectMedia.removeAttribute('src'); objectMedia.load(); objectMedia = null;
    }
    const previous = ac;
    ac = volume = noiseBuffer = null; unlocked = false;
    sampleDecodes.clear(); lastSound.clear();
    lastTappedObject = null; lastTappedAt = -Infinity; checkedWallTime = -1;
    if (requireGesture) needsAudioGesture = true;
    audioSession('auto');
    if (previous && previous.state !== 'closed') previous.close().catch(() => {});
  }
  function audioIdle(seconds = 0) {
    audioIdleUntil = Math.max(audioIdleUntil,performance.now()+Math.max(4000,(seconds+.5)*1000));
    clearTimeout(audioIdleTimer);
    audioIdleTimer = setTimeout(()=>releaseAudio(),Math.max(0,audioIdleUntil-performance.now()));
  }

  function stopObjectSound() {
    objectMedia?.pause();
    try { objectSource?.stop(); } catch { }
    objectSource = null;
  }

  function requestSample(name) {
    if (location.protocol === 'file:' || !sampleFiles[name]) return Promise.resolve(null);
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
      const context = ac;
      const job = requestSample(name).then(data => data ? context.decodeAudioData(data.slice(0)) : null)
        .catch(() => null)
        .then(buffer => {
          if (buffer) sampleBuffers.set(name, buffer);
          else if (sampleDecodes.get(name) === job) sampleDecodes.delete(name);
          return buffer;
        });
      sampleDecodes.set(name, job);
    }
    return sampleDecodes.get(name);
  }
  function playSample(name, { level = .28, rate = 1, delay = 0, object = false } = {}) {
    if (audioBlocked() || !ac || !volume) return false;
    const buffer = sampleBuffers.get(name);
    if (!buffer) { decodeSample(name); return false; }
    const source = ac.createBufferSource(), gain = ac.createGain();
    const start = ac.currentTime + delay;
    source.buffer = buffer;
    source.playbackRate.setValueAtTime(rate, start);
    gain.gain.setValueAtTime(level, start);
    source.connect(gain).connect(volume);
    source.onended = () => {
      activeSources.delete(source);
      if (objectSource === source) objectSource = null;
      source.disconnect();
      gain.disconnect();
    };
    source.start(start);
    activeSources.add(source);
    audioIdle(delay+buffer.duration/rate);
    if (object) objectSource = source;
    return true;
  }
  Object.keys(sampleFiles).forEach(requestSample);
  // Keep the playback category only while playing a short effect. A hidden or
  // idle story must release the audio device instead of behaving like a music player.
  function unlockAudio() {
    if (audioBlocked()) return;
    try {
      if (ac?.state === 'closed') releaseAudio(false);
      if (!ac) {
        audioSession('playback');
        ac = new (window.AudioContext || window.webkitAudioContext)();
        audioAttemptAt = performance.now();
        checkedAudioTime = ac.currentTime; checkedWallTime = audioAttemptAt;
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
      src.onended = () => src.disconnect();
      Object.keys(sampleFiles).forEach(decodeSample);
      unlocked = true;
      audioIdle();
    } catch { }
  }
  function prepareAudioGesture(event) {
    if (!event.isTrusted || !audioVisible()) return;
    needsAudioGesture = false;
    const now = performance.now();
    if (ac) {
      const frozen = ac.state === 'running' && checkedWallTime >= 0 && now-checkedWallTime > 500 && ac.currentTime-checkedAudioTime < .01;
      if (ac.state === 'closed' || ac.state === 'interrupted' || frozen || (ac.state === 'suspended' && now-audioAttemptAt > 1000)) releaseAudio(false);
    }
    if (ac) { checkedAudioTime = ac.currentTime; checkedWallTime = now; }
  }
  ['touchend', 'click', 'keydown'].forEach(e => document.addEventListener(e, prepareAudioGesture, true));
  document.addEventListener('visibilitychange',()=>{ if (document.hidden) releaseAudio(); });
  addEventListener('pagehide',()=>{ audioPageHidden=true; releaseAudio(); });
  addEventListener('pageshow',()=>{ audioPageHidden=false; });

  function ready(name, gap = .12) {
    if (audioBlocked()) return false;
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
    source.onended = () => { activeSources.delete(source); source.disconnect(); envelope.disconnect(); filter?.disconnect(); };
    source.start(start);
    source.stop(start + duration + .02);
    activeSources.add(source);
    audioIdle(start-ac.currentTime+duration);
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

  const tapCues = new Map();
  // The map, reader, and search scenes all use these recordings. A cue is [sample, volume, rate].
  const cueGroups = [
    [['bip'], ['hornSmall', .30, 1.04]],
    [['tesla'], ['electricCar', .28]],
    [['fara'], ['hornClassic', .27, .97]],
    [['papa'], ['hornTruck', .26, .88]],
    [['ryzhik'], ['hornSmall', .27, 1.14]],
    [['toycar'], ['hornSmall', .22, 1.28]],
    [['bus'], ['hornClassic', .30, .84]],
    [['truck'], ['hornTruck', .29, .94]],
    [['hrum'], ['hornDouble', .27, .86]],
    [['kovshik'], ['hornDouble', .26, .98]],
    [['mayak'], ['siren', .24]],
    [['puppy'], ['dog', .26]],
    [['sneeze'], ['sneeze', .31]],
    [['bird', 'cardinal'], ['bird', .19]],
    [['mouse'], ['mouse', .18]],
    [['owl'], ['owl', .28]],
    [['bunny'], ['hop', .23]],
    [['squirrel', 'fox', 'ermine', 'snowman'], ['rustle', .18]],
    [['fish'], ['splash', .21]],
    [['semyon', 'light', 'lamp', 'walllamp', 'flashlight'], ['click', .19, 1.05]],
    [['house', 'city', 'garage', 'kita', 'firestation', 'station', 'shop', 'ginger', 'tower'], ['sparkle', .13, 1.28]],
    [['sky', 'tree', 'bigfir', 'garland', 'carousel', 'minif', 'bauble', 'bell'], ['sparkle', .16, 1.06]],
    [['iskorka', 'fallen', 'moon', 'sun'], ['star', .22]],
    [['flake', 'cake'], ['whoosh', .17, 1.10]],
    [['balloon'], ['whoosh', .13, 1.42]],
    [['bun', 'cookie', 'candy-cane'], ['crunch', .22, .98]],
    [['gift', 'green-present', 'santa', 'envelope', 'scarf', 'cap', 'basket', 'mitten', 'spool', 'bow'], ['paper', .16, 1.18]],
    [['thermos', 'mug', 'cone', 'compass', 'skate', 'key', 'broom', 'sled'], ['click', .14]],
  ];
  for (const [ids, cue] of cueGroups) for (const id of ids) tapCues.set(id, cue);
  let lastTappedObject, lastTappedAt = -Infinity;
  const starTunes = [[523, 659, 784], [587, 740, 880], [494, 622, 740]];
  const feelTunes = { happy: [523, 659, 784], sad: [523, 440], scared: [494, 415, 466], angry: [294, 247], surprised: [440, 740, 880] };

  const sound = {
    get muted() { return muted; },
    set muted(value) {
      muted = value;
      if (volume && ac?.state !== 'closed') volume.gain.setTargetAtTime(muted ? 0 : .78, ac.currentTime, .008);
      if (muted) releaseAudio();
    },
    tone(freq, t0, dur, type = 'sine', vol = .18, slideTo = null) {
      if (audioBlocked()) return;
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
    found() {
      if (!ready('found', .22)) return;
      if (playSample('star', { level: .22, rate: 1.05 })) playSample('sparkle', { level: .10, rate: 1.12, delay: .18 });
      else this.chime([523, 784, 1047], .10, .105);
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
    object(id) {
      const cue = tapCues.get(id);
      if (!cue) return false;
      const now = performance.now();
      if (audioBlocked() || (lastTappedObject === id && now - lastTappedAt < 180)) return true;
      lastTappedObject = id;
      lastTappedAt = now;
      const [file, level, rate = 1] = cue;
      stopObjectSound();
      unlockAudio();
      if (ac?.state === 'running' && playSample(file, { level, rate, object: true })) return true;

      // On the first tap and in file previews, use the same recording while Web Audio is unavailable.
      if (!objectMedia) {
        objectMedia = new Audio();
        objectMedia.preservesPitch = false;
      }
      if (objectMedia.dataset.clip !== file) {
        objectMedia.src = sampleFiles[file];
        objectMedia.dataset.clip = file;
      }
      objectMedia.volume = level * .78;
      objectMedia.playbackRate = rate;
      objectMedia.currentTime = 0;
      objectMedia.play().catch(() => {});
      audioIdle(4);
      return true;
    },
    whoosh() {
      if (!ready('whoosh', .23)) return;
      if (playSample('whoosh', { level: .17, rate: 1.10 })) return;
      breath(850, 0, .36, .28, .08);
      this.tone(220, 0, .26, 'sine', .045, 480);
    },
    gift() {
      if (!ready('gift', .28)) return;
      if (playSample('paper', { level: .12, rate: 1.18 })) playSample('star', { level: .17, rate: 1.08, delay: .16 });
      else this.chime([392, 523, 659, 784], .095, .10);
    },
    // Песенка у торта в городе: звучит поверх гудков и касаний, а не вместо них.
    birthday() {
      if (!ready('birthday', 1)) return;
      const options = { level: .42, delay: .3 };
      if (!playSample('birthday', options)) decodeSample('birthday').then(buffer => { if (buffer) playSample('birthday', options); });
    },
    goodnight() {
      if (!ready('goodnight', .5)) return;
      if (!playSample('star', { level: .14, rate: .72 })) {
        this.tone(523, .2, .6, 'sine', .08); this.tone(392, .8, .8, 'sine', .07); this.tone(330, 1.5, 1.2, 'sine', .06);
      }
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
      <linearGradient id="gSnow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6f9ff"/><stop offset="1" stop-color="#bbc8fc"/></linearGradient>
      <linearGradient id="gSnowFar" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#dee7ff"/><stop offset="1" stop-color="#938ddb"/></linearGradient>
      <linearGradient id="gMount" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b0a3f1"/><stop offset="1" stop-color="#6554ac"/></linearGradient>
      <linearGradient id="gRoad" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#acbaed"/><stop offset="1" stop-color="#7483c6"/></linearGradient>
      <linearGradient id="gFir" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#5ad9b0"/><stop offset="1" stop-color="#34789e"/></linearGradient>
      <linearGradient id="gFirFar" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8fd9e8"/><stop offset="1" stop-color="#6b79c0"/></linearGradient>
      <linearGradient id="gGlaze" x2=".83" y2="1"><stop stop-color="#fff7e9" stop-opacity=".65"/><stop offset=".4" stop-color="#edfaff" stop-opacity=".075"/><stop offset=".62" stop-color="#aa8fe1" stop-opacity=".13"/><stop offset="1" stop-color="#3d376e" stop-opacity=".48"/></linearGradient>
      <linearGradient id="gTire" x2=".35" y2="1"><stop stop-color="#53658f"/><stop offset=".45" stop-color="#333552"/><stop offset="1" stop-color="#181a32"/></linearGradient>
      <radialGradient id="gHub" cx=".37" cy=".26" r=".72"><stop stop-color="#f9ffff"/><stop offset=".58" stop-color="#e0e6ef"/><stop offset="1" stop-color="#9f9dc5"/></radialGradient>
      <linearGradient id="gFur" x2=".7" y2="1"><stop stop-color="#ffd79d"/><stop offset=".53" stop-color="#cb8b57"/><stop offset="1" stop-color="#854656"/></linearGradient>
      <linearGradient id="gFrost" x2=".7" y2="1"><stop stop-color="#fff8f1"/><stop offset=".48" stop-color="#f0f7ff"/><stop offset="1" stop-color="#abafd9"/></linearGradient>
      <linearGradient id="gFeather" x2=".68" y2="1"><stop stop-color="#c5b6e7"/><stop offset=".45" stop-color="#866fa9"/><stop offset="1" stop-color="#474074"/></linearGradient>
      <linearGradient id="gBaked" x2=".6" y2="1"><stop stop-color="#ffe098"/><stop offset=".6" stop-color="#eba454"/><stop offset="1" stop-color="#a75e4a"/></linearGradient>
      <linearGradient id="gSleigh" x2=".65" y2="1"><stop stop-color="#ffb489"/><stop offset=".32" stop-color="#f27587"/><stop offset="1" stop-color="#953b71"/></linearGradient>
      <linearGradient id="gBrass" x2=".4" y2="1"><stop stop-color="#fff4b1"/><stop offset=".54" stop-color="#ffc766"/><stop offset="1" stop-color="#bd7558"/></linearGradient>
      <linearGradient id="gStarHeart" x2=".86" y2="1"><stop stop-color="#fff9b1"/><stop offset=".46" stop-color="#ffdb67"/><stop offset="1" stop-color="#ff9b78"/></linearGradient>
      <radialGradient id="gAir" cx=".32" cy=".26" r=".78"><stop stop-color="#fff8ee" stop-opacity=".65"/><stop offset=".47" stop-color="#fff" stop-opacity=".08"/><stop offset="1" stop-color="#45427d" stop-opacity=".37"/></radialGradient>
      <linearGradient id="gShopShade" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".18"/><stop offset=".7" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#2a2f5c" stop-opacity=".18"/></linearGradient>
      <linearGradient id="gWin" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e6f5ff"/><stop offset=".35" stop-color="#f5fffa"/><stop offset=".61" stop-color="#bcecf6"/><stop offset="1" stop-color="#9dabe8"/></linearGradient>
      <linearGradient id="gBip" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#87e3fc"/><stop offset=".55" stop-color="#548df1"/><stop offset="1" stop-color="#5143ad"/></linearGradient>
      <linearGradient id="gFara" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b4ffe0"/><stop offset=".55" stop-color="#37d3ba"/><stop offset="1" stop-color="#3596b5"/></linearGradient>
      <linearGradient id="gRyzhik" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe1a1"/><stop offset=".55" stop-color="#ff9d64"/><stop offset="1" stop-color="#ef6773"/></linearGradient>
      <linearGradient id="gKovsh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff7a8"/><stop offset=".6" stop-color="#ffc45f"/><stop offset="1" stop-color="#ee8f4f"/></linearGradient>
      <linearGradient id="gPapa" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e2c9fc"/><stop offset=".55" stop-color="#a48fe6"/><stop offset="1" stop-color="#6652a2"/></linearGradient>
      <linearGradient id="gMayak" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd5ad"/><stop offset=".55" stop-color="#f58094"/><stop offset="1" stop-color="#b44b86"/></linearGradient>
      <linearGradient id="gSemyon" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#787adc"/><stop offset="1" stop-color="#454487"/></linearGradient>
      <radialGradient id="gWarm"><stop offset="0" stop-color="#fff3c4" stop-opacity=".95"/><stop offset=".35" stop-color="#ffc56b" stop-opacity=".55"/><stop offset="1" stop-color="#ff9d64" stop-opacity="0"/></radialGradient>
      <radialGradient id="gHorizon"><stop offset="0" stop-color="#ffd6b8" stop-opacity=".55"/><stop offset=".6" stop-color="#f7b8cc" stop-opacity=".18"/><stop offset="1" stop-color="#f7b8cc" stop-opacity="0"/></radialGradient>
      <radialGradient id="gStarGlow"><stop offset="0" stop-color="#fffbe0"/><stop offset=".3" stop-color="#ffe9a0" stop-opacity=".7"/><stop offset="1" stop-color="#ffd37a" stop-opacity="0"/></radialGradient>
      <radialGradient id="gMoon"><stop offset="0" stop-color="#fffaf0"/><stop offset=".7" stop-color="#ffeccc"/><stop offset="1" stop-color="#ffd9b0"/></radialGradient>
      <radialGradient id="gMoonGlow"><stop offset="0" stop-color="#fff2d8" stop-opacity=".55"/><stop offset="1" stop-color="#fff2d8" stop-opacity="0"/></radialGradient>
      <linearGradient id="gPark" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#c6b3fa"/><stop offset="1" stop-color="#9690da"/></linearGradient>
      <linearGradient id="gWall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff1cf"/><stop offset="1" stop-color="#f9acbd"/></linearGradient>
      <linearGradient id="gWood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#dfab86"/><stop offset="1" stop-color="#a55d6b"/></linearGradient>
      <linearGradient id="gIce" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8cace5"/><stop offset=".34" stop-color="#a4eef2"/><stop offset=".57" stop-color="#edfff5"/><stop offset="1" stop-color="#a6b4e8"/></linearGradient>
      <linearGradient id="gWater" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a9e2e8"/><stop offset=".37" stop-color="#759cd3"/><stop offset="1" stop-color="#4d5799"/></linearGradient>
      <linearGradient id="gHrum" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff0a5"/><stop offset=".55" stop-color="#ffae61"/><stop offset="1" stop-color="#ea7b54"/></linearGradient>
      <linearGradient id="gToy" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd5ad"/><stop offset=".55" stop-color="#ff6c99"/><stop offset="1" stop-color="#c74b8e"/></linearGradient>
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
    blue:   ['#5759b2', '#6998e0', '#9cdcf0', '#cceffd', '#ffd7df'],
    sunset: ['#522984', '#8058c1', '#ba79d7', '#ffb1bd', '#ffdb9a'],
    night:  ['#21174f', '#403382', '#5d63b6', '#8589d1', '#e6bfea'],
    party:  ['#5799dd', '#79cddd', '#bef1db', '#ffddb3', '#fff0c7'],
    dawn:   ['#5368bb', '#8591e0', '#d4a2eb', '#ffb5c4', '#ffe1b2'],
    snowy:  ['#5d67b1', '#80a9dc', '#a3c7ed', '#d2dcfa', '#ffe3ee'],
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
        <path d="M-40,${ROAD + 38} Q258,${ROAD + 7} 559,${ROAD + 35}T1235,${ROAD + 18} L1235,${ROAD+38} Q838,${ROAD+52} 553,${ROAD+57}T-40,${ROAD+49}Z" fill="url(#gGlaze)" opacity=".47"/>
        <path d="M80,${ROAD + 30} q120,-12 240,0 M520,${ROAD + 70} q160,-14 320,0 M900,${ROAD + 20} q100,-10 200,0" stroke="#fff" stroke-width="3" opacity=".69" fill="none" stroke-linecap="round"/>
        <path d="M170,${ROAD+72}l87,-7m49 28 92,-9m265 -48 91,7m187 46 93,-4" stroke="#725e9b" stroke-width="1.6" opacity=".25" fill="none"/>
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
      <path d="M0,${ROAD} C300,${ROAD - 8} 900,${ROAD - 8} 1200,${ROAD}" fill="none" stroke="#f6f9ff" stroke-width="10" stroke-linecap="round" opacity=".9"/>
      ${(zebra ? [[0, zebra - 40], [zebra + 184, W]] : [[0, W]]).map(([a, b]) => `<line x1="${a}" y1="${ROAD + 50}" x2="${b}" y2="${ROAD + 50}" stroke="#eef1ff" stroke-width="5" stroke-dasharray="46 34" stroke-dashoffset="${a % 80}" opacity=".55"/>`).join('')}
      <path d="M0,${ROAD + 96} L1200,${ROAD + 96} L1200,700 L0,700 Z" fill="url(#gSnow)"/>`;
    if (zebra) {
      // переход поперёк дороги: полосы вдоль движения, уходят вглубь и сужаются к дальнему краю
      const cx = zebra + 72, y0 = ROAD + 5, y1 = ROAD + 91, n = 5, k = .62;
      const at = t => {
        const y = y0 + (y1 - y0) * t ** 1.25, near = (y - y0) / (y1 - y0);
        const half = 66 + 26 * near, c = 600 + (cx - 600) * (.9 + .1 * near);
        return [y, c - half, c + half];
      };
      for (let i = 0; i < n; i++) {
        const [ya, la, ra] = at(i / n), [yb, lb, rb] = at((i + k) / n);
        s += `<path d="M${f(la)},${f(ya)} L${f(ra)},${f(ya)} L${f(rb)},${f(yb)} L${f(lb)},${f(yb)} Z" fill="#f6f9ff" stroke="#f6f9ff" stroke-width="3" stroke-linejoin="round" opacity=".85"/>`;
      }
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
      <path d="M${x - 22},380 Q${x},366 ${x + 22},380 Z" fill="#f6f9ff"/>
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
      ${withStar ? `<g transform="translate(${x},${base - 196 * s})" filter="url(#fGlow)">${starPath(22 * s, 9 * s, '#ffe9a0', .3)}</g>` : ''}
    </g>`;
  }
  // round > 0 — скруглённые кончики (её просьба 2026-11-30: «звёздочке Сияне скруглённые кончики»)
  function starPath(R, r, fill, round = 0) {
    const pts = [];
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5, rad = i % 2 ? r : R;
      pts.push([Math.cos(a) * rad, Math.sin(a) * rad]);
    }
    if (!round) return `<path d="${pts.map((p, i) => (i ? 'L' : 'M') + f(p[0]) + ',' + f(p[1])).join('')}Z" fill="${fill}"/>`;
    let d = '';
    pts.forEach((p, i) => {
      const pr = pts[(i + 9) % 10], nx = pts[(i + 1) % 10], t = i % 2 ? round * .45 : round;
      const a = [p[0] + (pr[0] - p[0]) * t, p[1] + (pr[1] - p[1]) * t], b = [p[0] + (nx[0] - p[0]) * t, p[1] + (nx[1] - p[1]) * t];
      d += `${i ? 'L' : 'M'}${f(a[0])},${f(a[1])}Q${f(p[0])},${f(p[1])} ${f(b[0])},${f(b[1])}`;
    });
    return `<path d="${d}Z" fill="${fill}" stroke="${fill}" stroke-width="${f(R * .06)}" stroke-linejoin="round"/>`;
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
  function shadow(w) {
    return `<g pointer-events="none"><ellipse cx="9" cy="7" rx="${w+10}" ry="13" fill="#564d8a" opacity=".31" filter="url(#fShadow)"/>
      <ellipse cx="0" cy="3" rx="${w*.82}" ry="5" fill="#34295a" opacity=".21"/></g>`;
  }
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
      ${num !== undefined ? `<circle cx="-48" cy="-52" r="18" fill="#fffdf8"/><text class="num" x="-48" y="-43" text-anchor="middle" font-size="26" font-weight="800" fill="#5143ad">${num}</text>` : ''}
      ${wheel(-50, -18, 22)}${wheel(58, -18, 22)}`;
  }

  // ---------- мультяшные машинки (силуэты по её референсу 2026-11-29: «жучки», высокая кабина, большие окна) ----------
  function tWheel(x, y, r) {
    const rim = f(r*.61);
    return `<g transform="translate(${x},${y})">
      <circle r="${r}" fill="url(#gTire)"/>
      <circle r="${f(r*.89)}" stroke="#e7e1ff" stroke-opacity=".23" stroke-width="1.4" fill="none"/>
      <g class="spin">
        <circle r="${rim}" fill="url(#gHub)"/>
        <path d="M0 ${-rim*.77}V${rim*.77}M${-rim*.77} 0H${rim*.77}" stroke="#827ab2" stroke-width="${f(r*.16)}" stroke-linecap="round" opacity=".7"/>
        <circle r="${f(r*.22)}" fill="#fcf6e5"/><circle r="${f(r*.08)}" fill="#827ab2"/>
      </g></g>`;
  }
  const shine = (cx, cy, rx, ry, rot = -8) => `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" transform="rotate(${rot} ${cx} ${cy})" fill="#fff" opacity=".38"/>`;
  function toonBip(o) {
    const num = o.hideNumber ? undefined : (o.num ?? (window.BIP_NUM || 4));
    return `${shadow(104)}${beam(104, -56)}${puffs()}
      <path d="M-100,-24 C-106,-58 -90,-78 -64,-82 C-54,-130 -24,-152 8,-152 C44,-152 66,-128 76,-90 C98,-86 108,-68 106,-44 L104,-28 C103,-20 98,-16 90,-16 L-92,-16 C-98,-16 -100,-19 -100,-24 Z" fill="url(#gBip)"/>
      <path d="M-101,-46 Q0,-36 106,-46 L104,-28 C103,-20 98,-16 90,-16 L-92,-16 C-98,-16 -101,-19 -101,-24 Z" fill="#163a68" opacity=".2"/>
      <path d="M-48,-90 C-42,-122 -22,-138 -2,-140 L-2,-90 Z" fill="url(#gWin)"/>
      <path d="M8,-140 C34,-138 54,-118 63,-90 L8,-90 Z" fill="url(#gWin)"/>
      <path d="M-44,-112Q-29,-130 -12,-134L-19,-122Q-34,-118 -44,-112ZM13,-134Q32,-133 48,-117L33,-121Q22,-128 13,-130Z" fill="#fffaf4" opacity=".72"/>
      <path d="M-90,-37C-55,-29 57,-29 96,-38" fill="none" stroke="#c2f4ff" stroke-width="2.5" stroke-linecap="round" opacity=".46"/>
      ${shine(-14, -140, 30, 5)}${shine(-70, -74, 16, 3, -20)}
      <path d="M3,-88 V-28" stroke="#163a68" stroke-width="2.5" opacity=".25"/>
      ${face(o.face || 'happy', 35, -114, 84, -58, .78)}
      <ellipse class="lamp-front" cx="101" cy="-58" rx="6" ry="9" fill="#fff2b0"/><ellipse cx="-98" cy="-54" rx="4" ry="8" fill="#ff7a8a"/>
      ${num !== undefined ? `<circle cx="-44" cy="-54" r="18" fill="#fffdf8"/><text class="num" x="-44" y="-45" text-anchor="middle" font-size="26" font-weight="800" fill="#5143ad">${num}</text>` : ''}
      ${tWheel(-58, -18, 22)}${tWheel(62, -18, 22)}`;
  }
  function toonFara(o) {
    const petals = [0, 72, 144, 216, 288].map(a => `<ellipse cx="0" cy="-8" rx="5" ry="8" transform="rotate(${a})" fill="#fffdf8"/>`).join('');
    return `${shadow(116)}${beam(116, -62)}${puffs()}
      <path d="M-112,-26 C-118,-66 -100,-86 -74,-90 C-62,-142 -28,-166 8,-166 C50,-166 74,-140 84,-98 C108,-94 120,-74 118,-48 L116,-30 C115,-21 110,-17 101,-17 L-103,-17 C-110,-17 -112,-21 -112,-26 Z" fill="url(#gFara)"/>
      <path d="M-113,-50 Q0,-40 118,-50 L116,-30 C115,-21 110,-17 101,-17 L-103,-17 C-110,-17 -113,-21 -113,-26 Z" fill="#1f5a5a" opacity=".2"/>
      <path d="M-56,-98 C-48,-134 -26,-152 -4,-154 L-4,-98 Z" fill="url(#gWin)"/>
      <path d="M8,-154 C38,-152 60,-130 70,-98 L8,-98 Z" fill="url(#gWin)"/>
      <path d="M-49,-120Q-35,-139 -15,-147L-21,-135Q-37,-129 -49,-120ZM13,-147Q33,-145 51,-129L36,-132Q25,-140 13,-141Z" fill="#fffaf4" opacity=".72"/>
      <path d="M-102,-37C-67,-29 60,-29 106,-38" fill="none" stroke="#cfffee" stroke-width="2.5" stroke-linecap="round" opacity=".46"/>
      ${shine(-12, -154, 34, 6)}${shine(-80, -82, 18, 3, -22)}
      <g transform="translate(-52,-58)">${petals}<circle r="5" fill="#ffd27a"/></g>
      ${face(o.face || 'happy', 39, -126, 94, -62, .8)}<path d="M18,-138 l-6,-6 M24,-140 l-3,-8 M54,-138 l6,-6 M48,-140 l3,-8" stroke="#22305f" stroke-width="2.5" stroke-linecap="round"/>
      <ellipse class="lamp-front" cx="113" cy="-62" rx="6" ry="9" fill="#fff2b0"/><ellipse cx="-110" cy="-58" rx="4" ry="8" fill="#ff7a8a"/>
      ${tWheel(-66, -18, 23)}${tWheel(70, -18, 23)}`;
  }
  function toonPapa(o) {
    return `${shadow(166)}${beam(158, -72)}<g transform="translate(-50,-8)">${puffs()}</g>
      <g class="sled"><path d="M-112,-238 L40,-238 Q58,-238 60,-252" fill="none" stroke="#ff6b7d" stroke-width="6" stroke-linecap="round"/><rect x="-106" y="-258" width="142" height="13" rx="5" fill="#ffae61"/><rect x="-96" y="-238" width="6" height="16" fill="#ff6b7d"/><rect x="20" y="-238" width="6" height="16" fill="#ff6b7d"/></g>
      <rect x="-134" y="-224" width="200" height="9" rx="4" fill="#4b3fa6"/>
      <path d="M-132,-128 L-124,-200 Q-122,-214 -106,-214 L58,-214 Q76,-214 84,-198 L106,-128 Z" fill="url(#gPapa)"/>
      <path d="M-150,-30 L-150,-114 Q-150,-130 -134,-130 L94,-130 Q112,-130 120,-114 L130,-94 Q158,-90 162,-62 L162,-34 Q162,-20 148,-20 L-138,-20 Q-150,-20 -150,-30 Z" fill="url(#gPapa)"/>
      <path d="M-151,-62 Q0,-52 162,-62 L162,-34 Q162,-20 148,-20 L-138,-20 Q-151,-20 -151,-30 Z" fill="#2f2c5e" opacity=".22"/>
      <path d="M-112,-138 L-106,-198 L-30,-198 L-30,-138 Z" fill="url(#gWin)"/>
      <path d="M-18,-198 L50,-198 Q62,-198 68,-188 L88,-138 L-18,-138 Z" fill="url(#gWin)"/>
      ${shine(-40, -208, 60, 5, -2)}${shine(-100, -118, 26, 4, -6)}
      <path d="M-24,-136 V-34" stroke="#2f2c5e" stroke-width="3" opacity=".25"/>
      <circle cx="-156" cy="-84" r="27" fill="#2b2f45"/><circle cx="-156" cy="-84" r="15" fill="#a48fe6"/>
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
  // олени и Дед Мороз перерисованы 2026-11-30 по её просьбе «по форме симпатичней»: круглые, большие головы и глаза
  function reindeer(x, y, front) {
    return `<g transform="translate(${x} ${y}) scale(1.15)">
      ${shadow(40)}
      <rect x="-28" y="-34" width="9" height="32" rx="4.5" fill="#8f5c47"/><rect x="14" y="-34" width="9" height="32" rx="4.5" fill="#8f5c47"/>
      <ellipse cx="34" cy="-50" rx="7" ry="6" fill="#fde7c2"/>
      <ellipse cx="0" cy="-42" rx="34" ry="21" fill="url(#gFur)"/>
      <ellipse cx="-4" cy="-31" rx="21" ry="7" fill="#fde7c2" opacity=".7"/>
      <rect x="-20" y="-32" width="10" height="32" rx="5" fill="#b9805a"/><rect x="6" y="-32" width="10" height="32" rx="5" fill="#b9805a"/>
      <ellipse cx="-15" cy="-1" rx="6.5" ry="3.2" fill="#4a3346"/><ellipse cx="11" cy="-1" rx="6.5" ry="3.2" fill="#4a3346"/>
      <path d="M-30,-55 Q0,-44 28,-57" fill="none" stroke="#e2546d" stroke-width="6" stroke-linecap="round"/>
      <circle cx="-14" cy="-48" r="4" fill="url(#gBrass)"/><circle cx="2" cy="-47" r="4" fill="url(#gBrass)"/><circle cx="17" cy="-50" r="4" fill="url(#gBrass)"/>
      <ellipse cx="-26" cy="-62" rx="12" ry="17" fill="url(#gFur)" transform="rotate(28 -26 -62)"/>
      <path d="M-40,-92 Q-47,-104 -42,-116 M-43,-103 Q-53,-105 -57,-112 M-27,-92 Q-22,-105 -27,-117 M-24,-104 Q-14,-106 -11,-113" fill="none" stroke="#a7745e" stroke-width="5" stroke-linecap="round"/>
      <ellipse cx="-16" cy="-84" rx="9" ry="4.5" fill="#c98a5a" transform="rotate(-25 -16 -84)"/><ellipse cx="-16" cy="-84" rx="5" ry="2.2" fill="#f2a7a0" transform="rotate(-25 -16 -84)"/>
      <circle cx="-36" cy="-76" r="20" fill="url(#gFur)"/>
      <ellipse cx="-42" cy="-86" rx="7" ry="3" fill="#fff" opacity=".32" transform="rotate(-20 -42 -86)"/>
      <ellipse cx="-48" cy="-66" rx="12" ry="9" fill="#fde7c2"/>
      <circle cx="-58" cy="-69" r="5.5" fill="${front ? '#ff5c6c' : '#5a3a4a'}"/><circle cx="-59.5" cy="-71" r="1.7" fill="#fff" opacity=".8"/>
      <circle cx="-44" cy="-80" r="3.3" fill="#2e2238"/><circle cx="-31" cy="-81" r="3.1" fill="#2e2238"/>
      <circle cx="-42.8" cy="-81.3" r="1.2" fill="#fff"/><circle cx="-29.9" cy="-82.2" r="1.1" fill="#fff"/>
      <ellipse cx="-26" cy="-70" rx="3" ry="1.8" fill="#f5878d" opacity=".55"/>
      <path d="M-53,-60 Q-48,-56 -43,-60" fill="none" stroke="#5b3440" stroke-width="1.6" stroke-linecap="round"/>
    </g>`;
  }

  const CHARS = {
    bip: o => wrap('bip', o, toonBip(o)),
    fara: o => wrap('fara', o, toonFara(o)),
    papa: o => wrap('papa', o, toonPapa(o)),
    ryzhik: o => wrap('ryzhik', o, toonVan(o)),
    kovshik: o => wrap('kovshik', o, `${shadow(120)}
      <g class="arm"><path d="M40,-96 L118,-170 L170,-80" fill="none" stroke="url(#gKovsh)" stroke-width="18" stroke-linecap="round" stroke-linejoin="round"/>
      <path class="bucket" d="M150,-90 L196,-90 L188,-52 Q176,-40 158,-48 Z" fill="#e9a23c"/></g>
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
          <path d="M-40,-448 Q-40,-474 -10,-474 L10,-474 Q40,-474 40,-448 Q0,-464 -40,-448 Z" fill="#f6f9ff"/>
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
          ${starPath(36, 17, 'url(#gStarHeart)', .3)}
          <path d="M1,-27 L5,-6 L25,-9 L12,6 L15,21 L0,16 Z" fill="#f28175" opacity=".18" stroke="#f28175" stroke-opacity=".18" stroke-width="3" stroke-linejoin="round"/>
          <path d="M-22,-10 Q-10,-9 -6,-18 L-1.5,-27" fill="none" stroke="#fffbed" stroke-width="2.6" stroke-linecap="round" opacity=".9"/>
          <g fill="#f5878d" opacity=".65"><ellipse cx="-13" cy="6" rx="4.5" ry="2.3"/><ellipse cx="13" cy="6" rx="4.5" ry="2.3"/></g>
          ${face(o.face || 'happy', 0, -2, 0, 10, .5)}
        </g></g>
      </g>`;
    },
    puppy: o => {
      // Пончик перерисован 2026-11-30 («собачку по форме симпатичней»): большая голова, висячие уши, четыре лапы
      const puppy = `<g class="pup" transform="scale(1.2)">
        <ellipse cx="0" cy="3" rx="25" ry="5" fill="#23274433"/>
        <path class="tail" d="M-17,-15 Q-27,-19 -26,-31" fill="none" stroke="#c98a5a" stroke-width="6.5" stroke-linecap="round"/>
        <rect x="-15" y="-13" width="7" height="15" rx="3.5" fill="#9c6248"/><rect x="7" y="-13" width="7" height="15" rx="3.5" fill="#9c6248"/>
        <ellipse cx="-2" cy="-14" rx="18" ry="12" fill="url(#gFur)"/>
        <ellipse cx="-8" cy="-20" rx="7" ry="4.5" fill="#9c6248" opacity=".55"/>
        <rect x="-11" y="-11" width="8" height="14" rx="4" fill="#c4875c"/><rect x="2" y="-11" width="8" height="14" rx="4" fill="#c4875c"/>
        <ellipse cx="-7" cy="2" rx="5" ry="2.4" fill="#fde7c2"/><ellipse cx="6" cy="2" rx="5" ry="2.4" fill="#fde7c2"/>
        <circle cx="15" cy="-28" r="14.5" fill="url(#gFur)"/>
        <ellipse cx="10" cy="-35" rx="6" ry="3" fill="#fff" opacity=".35" transform="rotate(-20 10 -35)"/>
        <ellipse cx="2" cy="-25" rx="5.5" ry="10.5" fill="#8a5262" transform="rotate(20 2 -25)"/>
        <ellipse cx="28" cy="-25" rx="5.5" ry="10.5" fill="#8a5262" transform="rotate(-20 28 -25)"/>
        <ellipse cx="15" cy="-21" rx="8" ry="5.8" fill="#fde7c2"/>
        <g fill="#f5878d" opacity=".55"><ellipse cx="6.5" cy="-22.5" rx="2.8" ry="1.7"/><ellipse cx="23.5" cy="-22.5" rx="2.8" ry="1.7"/></g>
        <circle cx="10" cy="-29.5" r="3.3" fill="#2e2238"/><circle cx="20" cy="-29.5" r="3.3" fill="#2e2238"/>
        <circle cx="11.2" cy="-30.8" r="1.2" fill="#fff"/><circle cx="21.2" cy="-30.8" r="1.2" fill="#fff"/>
        <ellipse cx="15" cy="-24.2" rx="3.2" ry="2.3" fill="#3a2a3a"/><ellipse cx="14.2" cy="-25" rx="1.1" ry=".6" fill="#fff" opacity=".7"/>
        <path d="M11.5,-20.5 Q15,-17.5 15,-21.5 Q15,-17.5 18.5,-20.5" fill="none" stroke="#5b3440" stroke-width="1.3" stroke-linecap="round"/>
        <ellipse cx="15" cy="-17.8" rx="2" ry="2.3" fill="#ff8a9a"/>
        <path d="M5,-15.5 Q14,-11 24,-15" fill="none" stroke="#ff6b7d" stroke-width="3.2" stroke-linecap="round"/>
        <circle cx="14.5" cy="-12.6" r="2.3" fill="url(#gBrass)"/>
      </g>`;
      const drift = o.peek ? '<path d="M-58,8 Q-48,-26 -14,-22 Q26,-34 62,8 Z" fill="#e9f1fb"/><path d="M-40,-10 Q-14,-22 20,-20" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" opacity=".8"/>' : '';
      return `<g class="tap char puppy" data-id="puppy" transform="translate(${o.x},${o.y ?? 600}) scale(${o.scale ?? 1})"><g class="mover">${puppy}</g>${drift}</g>`;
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
      ${[-150, -95, -40, 15, 70].map((x, i) => `<rect x="${x}" y="-150" width="46" height="50" rx="8" fill="url(#gWin)"/><circle cx="${x + 23}" cy="-118" r="11" fill="#ffd6c2"/><path d="M${x + 10},-122 Q${x + 23},-142 ${x + 36},-122 Z" fill="${['#ff6b7d', '#8fd0ff', '#b9a8ff', '#ffae61', '#a8f0c8'][i]}"/><circle cx="${x + 19}" cy="-116" r="1.6" fill="#22305f"/><circle cx="${x + 27}" cy="-116" r="1.6" fill="#22305f"/>`).join('')}
      <g transform="translate(3,-111)"><path d="M-8,-3 L-8,-13 L-2,-9 L3,-9 L8,-13 L8,-3 Q8,6 0,6 Q-8,6 -8,-3 Z" fill="#715e7d"/><circle cx="-3" cy="-3" r="1" fill="#fff2b0"/><circle cx="3" cy="-3" r="1" fill="#fff2b0"/></g>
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
      ${shadow(150)}
      ${reindeer(-318, 5, true)}${reindeer(-202, 0, false)}
      <path d="M-312,-56 Q-250,-36 -170,-58 M-198,-60 Q-150,-44 -110,-70" stroke="#e2546d" stroke-width="3" fill="none" stroke-linecap="round"/>
      <path d="M-140,-10 H118 Q148,-10 154,-36 M-112,-10 V-30 M92,-10 V-30" stroke="url(#gBrass)" stroke-width="8" fill="none" stroke-linecap="round"/>
      <ellipse cx="-72" cy="-112" rx="46" ry="38" fill="#8f6aa8"/><path d="M-100,-140 Q-84,-158 -64,-150" stroke="#b394cc" stroke-width="5" fill="none" stroke-linecap="round"/>
      <g transform="translate(-92,-150) rotate(-10)"><rect x="-14" y="-14" width="28" height="28" rx="5" fill="#83dcd0"/><path d="M0,-14V14M-14,0H14" stroke="#fce49b" stroke-width="5"/></g>
      <g transform="translate(-52,-146) rotate(8)"><rect x="-12" y="-12" width="24" height="24" rx="5" fill="#ffae61"/><path d="M0,-12V12M-12,0H12" stroke="#fff0d4" stroke-width="4"/></g>
      <ellipse cx="22" cy="-112" rx="40" ry="38" fill="url(#gSleigh)"/>
      <rect x="16" y="-148" width="12" height="60" rx="6" fill="#fff6ea"/>
      <path d="M40,-130 Q58,-118 54,-98" stroke="#e8667c" stroke-width="15" fill="none" stroke-linecap="round"/><circle cx="54" cy="-96" r="8.5" fill="#4fb08f"/>
      <g class="santa-wave">
        <path d="M6,-132 Q-12,-140 -20,-168" fill="none" stroke="#e8667c" stroke-width="15" stroke-linecap="round"/>
        <path d="M-25,-160 L-14,-164" stroke="#fff6ea" stroke-width="7" stroke-linecap="round"/>
        <circle cx="-21" cy="-174" r="9" fill="#4fb08f"/><ellipse cx="-14" cy="-171" rx="4" ry="5.5" fill="#4fb08f"/>
      </g>
      <circle cx="22" cy="-170" r="23" fill="#ffd2b6"/>
      <path d="M-2,-168 Q-6,-140 8,-128 Q22,-116 36,-128 Q50,-140 46,-168 Q38,-152 22,-154 Q6,-152 -2,-168Z" fill="url(#gFrost)"/>
      <ellipse cx="14" cy="-157" rx="9" ry="5" fill="#fff"/><ellipse cx="30" cy="-157" rx="9" ry="5" fill="#fff"/>
      <ellipse cx="22" cy="-162" rx="5" ry="4" fill="#f2907f"/><ellipse cx="20.5" cy="-163.5" rx="1.6" ry="1" fill="#fff" opacity=".7"/>
      <g fill="#f5878d" opacity=".5"><ellipse cx="6" cy="-164" rx="4" ry="2.4"/><ellipse cx="38" cy="-164" rx="4" ry="2.4"/></g>
      <circle cx="14" cy="-172" r="3" fill="#2e2238"/><circle cx="30" cy="-172" r="3" fill="#2e2238"/>
      <circle cx="15.1" cy="-173.2" r="1.1" fill="#fff"/><circle cx="31.1" cy="-173.2" r="1.1" fill="#fff"/>
      <path d="M9,-179 Q14,-182 19,-179 M25,-179 Q30,-182 35,-179" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/>
      <path d="M0,-184 Q2,-214 28,-214 Q54,-212 64,-188 Q58,-186 54,-192 Q46,-200 42,-186 Z" fill="url(#gSleigh)"/>
      <rect x="-3" y="-190" width="50" height="13" rx="6.5" fill="#fff6ea"/>
      <circle cx="64" cy="-186" r="8" fill="#fff6ea"/>
      <path d="M-132,-34 Q-142,-92 -116,-96 L44,-96 Q58,-96 62,-108 Q76,-134 110,-130 Q150,-124 148,-84 Q144,-34 104,-28 L-112,-28 Q-128,-28 -132,-34Z" fill="url(#gSleigh)"/>
      <path d="M-126,-90 Q-120,-94 -110,-94 L44,-94 Q58,-94 64,-108 Q76,-128 108,-126" fill="none" stroke="url(#gBrass)" stroke-width="5" stroke-linecap="round"/>
      <path d="M-118,-62 Q-60,-50 -10,-64 Q40,-78 100,-58" fill="none" stroke="#fff" stroke-width="3" opacity=".35" stroke-linecap="round"/>
      <path d="M-90,-48 c10,-12 24,-12 28,-2 c3,8 -6,12 -10,6 M10,-50 c10,-12 24,-12 28,-2 c3,8 -6,12 -10,6" stroke="#ffda88" stroke-width="2.5" fill="none" stroke-linecap="round" opacity=".8"/>
      <circle cx="124" cy="-100" r="9" fill="none" stroke="url(#gBrass)" stroke-width="4"/>
    </g></g>`,
    snowman: o => `<g class="tap char snowman" data-id="snowman" transform="translate(${o.x},${o.y ?? 520})">
      <circle r="110" cy="-60" fill="url(#gWarm)" opacity=".4"/>
      ${shadow(46)}
      <path d="M-25 -36L-52 -56M-44 -50L-52 -63M24 -34L47 -57m-6 7 13-4" stroke="#815e76" stroke-width="4.6" stroke-linecap="round" fill="none"/>
      <circle cy="-30" r="34" fill="url(#gFrost)"/><circle cy="-82" r="25" fill="url(#gFrost)"/>
      <path d="M-23 -59Q-1 -68 22 -60L18 -49Q-3 -53 -24 -49Z" fill="url(#gSleigh)"/>
      <path d="M14 -55Q15 -40 27 -40L30 -49L22 -56Z" fill="url(#gSleigh)"/>
      <circle cy="-34" r="3.4" fill="#5e517f"/><circle cy="-20" r="3.4" fill="#5e517f"/>
      ${face(o.face || 'happy', 0, -88, 0, -76, .5)}
      ${o.nose ? '<path d="M0,-80 L22,-77 L0,-74 Z" fill="#ff9d64"/>' : ''}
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
      <g class="tap walllamp" data-id="walllamp"><circle class="lampglow" cx="300" cy="230" r="170" fill="url(#gWarm)"/><rect x="292" y="150" width="16" height="50" fill="#a55d6b"/><path d="M262,200 L338,200 L324,236 L276,236 Z" fill="#ffd27a"/></g>
      <rect x="440" y="300" width="220" height="14" rx="5" fill="#dfab86"/>${[470, 520, 575, 620].map((x, i) => `<rect x="${x - 12}" y="${270 - (i % 2) * 10}" width="24" height="${30 + (i % 2) * 10}" rx="5" fill="${['#8fd0ff', '#ff8fa8', '#ffd27a', '#a8f0c8'][i]}"/>`).join('')}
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
      <ellipse cx="0" cy="0" rx="15" ry="13" fill="url(#gFeather)"/><ellipse cx="3" cy="4" rx="11" ry="9" fill="#ff8a80"/>
      <path d="M-3,5Q1,10 10,7" stroke="#ffb47f" stroke-width="1.6" fill="none" stroke-linecap="round"/>
      <circle cx="10" cy="-8" r="9" fill="#2f3561"/><circle cx="13" cy="-9" r="2" fill="#fff"/><path d="M18,-7 l7,2 l-7,2 Z" fill="#2f3561"/>
      <path class="wing" d="M-8,-4 Q-20,-14 -26,-2 Q-16,2 -8,2 Z" fill="#6b76a6"/><path d="M-13,2 l-10,6 l2,-8 Z" fill="#2f3561"/></g></g>`;
  }
  function bunny(x, y) {
    return `<g class="tap bunny" data-id="bunny" transform="translate(${x},${y})"><g class="hopper">
      <ellipse cx="0" cy="-16" rx="18" ry="15" fill="url(#gFrost)"/><circle cx="14" cy="-30" r="11" fill="url(#gFrost)"/>
      <ellipse cx="10" cy="-50" rx="4.5" ry="13" fill="url(#gFrost)"/><ellipse cx="19" cy="-50" rx="4.5" ry="13" fill="url(#gFrost)"/>
      <ellipse cx="10" cy="-50" rx="2" ry="8" fill="#ffc4d2"/><ellipse cx="19" cy="-50" rx="2" ry="8" fill="#ffc4d2"/>
      <circle cx="18" cy="-31" r="2" fill="#22305f"/><circle cx="24" cy="-28" r="2" fill="#ff9fb4"/><circle cx="-18" cy="-14" r="6" fill="#fff"/></g></g>`;
  }
  function gift(x, y, c, ribbon, s = 1, i = 0) {
    const toys = [`<circle r="9" fill="#ff8fa8"/><path d="M-9,0 h18" stroke="#fff" stroke-width="3"/>`, `<g transform="scale(.5)">${starPath(18, 8, '#ffe58a')}</g>`, `<circle r="8" fill="#c98b65"/><circle cx="-6" cy="-7" r="3.5" fill="#c98b65"/><circle cx="6" cy="-7" r="3.5" fill="#c98b65"/><circle cx="-3" cy="-1" r="1.5" fill="#22305f"/><circle cx="3" cy="-1" r="1.5" fill="#22305f"/>`, `<rect x="-10" y="-5" width="20" height="8" rx="4" fill="#548df1"/><circle cx="-6" cy="4" r="3" fill="#223346"/><circle cx="6" cy="4" r="3" fill="#223346"/>`];
    return `<g class="tap gift" data-id="gift" transform="translate(${x},${y}) scale(${s})">
      <g class="toy" opacity="0" transform="translate(0,-30)">${toys[i % toys.length]}</g>
      <ellipse cx="3" cy="2" rx="24" ry="5" fill="#54416c" opacity=".24"/>
      <rect x="-20" y="-36" width="40" height="36" rx="4" fill="${c}"/><rect x="-20" y="-36" width="40" height="36" rx="4" fill="url(#gGlaze)"/>
      <rect x="-4" y="-36" width="8" height="36" fill="${ribbon}"/>
      <g class="lid"><rect x="-24" y="-44" width="48" height="12" rx="4" fill="${c}"/><rect x="-24" y="-44" width="48" height="12" rx="4" fill="url(#gGlaze)"/><rect x="-4" y="-44" width="8" height="12" fill="${ribbon}"/><path d="M0,-44 C-14,-60 -22,-46 0,-44 C22,-46 14,-60 0,-44" fill="none" stroke="${ribbon}" stroke-width="4"/></g></g>`;
  }
  function traffic() {
    const cols = ['#ff9fb4', '#ffd27a', '#8fd0ff', '#b9a8ff'];
    let s = `<rect x="-50" y="530" width="${W + 100}" height="16" rx="8" fill="#c9d0f2" opacity=".8"/>`;
    cols.forEach((c, i) => {
      s += `<g class="bgcar" style="animation-delay:${-i * 6}s;animation-duration:${18 + i * 3}s"><g transform="translate(0,544) scale(.24)">
        <path d="M-92,-22 C-96,-60 -80,-72 -50,-74 L-34,-112 C-28,-124 -18,-128 0,-128 L34,-128 C52,-128 62,-120 70,-104 L82,-76 C100,-72 104,-58 102,-36 L100,-24 C99,-20 96,-18 92,-18 L-86,-18 C-90,-18 -92,-20 -92,-22 Z" fill="${c}"/>
        <path d="M-24,-78 L-12,-110 C-8,-118 -2,-120 8,-120 L32,-120 C44,-120 52,-114 58,-102 L70,-78 Z" fill="#edfcff"/>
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
      <path d="M0,-43C26,-43 41,-23 34,3C29,21 13,41 0,43C-13,41 -30,22 -35,4C-42,-22 -26,-43 0,-43Z" fill="${col}"/>
      <path d="M0,-43C26,-43 41,-23 34,3C29,21 13,41 0,43C-13,41 -30,22 -35,4C-42,-22 -26,-43 0,-43Z" fill="url(#gAir)"/>
      <path d="M-6,40 l6,10 l6,-10 Z" fill="${col}"/>
      <path d="M-24,-14Q-23,-28 -11,-33" stroke="#fff" stroke-opacity=".73" stroke-width="3.5" stroke-linecap="round" fill="none"/></g></g>`;
  }
  function bigFlake(x, y) {
    const arm = a => `<g transform="rotate(${a})"><line x1="0" y1="0" x2="0" y2="-46" stroke="#fff" stroke-width="6" stroke-linecap="round"/><path d="M-12,-30 L0,-20 L12,-30 M-9,-42 L0,-35 L9,-42" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/></g>`;
    return `<g class="tap" data-id="flake" transform="translate(${x},${y})"><circle r="70" fill="#000" opacity="0"/><g class="bigflake" filter="url(#fGlow)">${[0, 60, 120, 180, 240, 300].map(arm).join('')}<circle r="8" fill="#fff"/></g></g>`;
  }
  function owl(x, y) {
    return `<g class="tap owl" data-id="owl" transform="translate(${x},${y})"><ellipse cx="0" cy="0" rx="22" ry="28" fill="url(#gFeather)"/><ellipse cx="0" cy="8" rx="14" ry="16" fill="url(#gFrost)"/>
      <path d="M-10 9q3 5 6 0m1 5q3 5 6 0m0 -5q3 5 6 0" stroke="#9d86b4" stroke-width="1.5" stroke-linecap="round" fill="none"/>
      <path d="M-20,-22 L-14,-38 L-6,-24 Z M20,-22 L14,-38 L6,-24 Z" fill="#8a7a9f"/>
      <g class="owleyes"><circle cx="-9" cy="-10" r="9" fill="#fffbe0"/><circle cx="9" cy="-10" r="9" fill="#fffbe0"/><circle class="pupil" cx="-9" cy="-10" r="4.5" fill="#22305f"/><circle class="pupil" cx="9" cy="-10" r="4.5" fill="#22305f"/></g>
      <path d="M-4,-2 L0,4 L4,-2 Z" fill="#ffae61"/><rect x="-26" y="26" width="52" height="7" rx="3" fill="#6a5584"/></g>`;
  }
  function bun(x, y, i) {
    const tr = `translate(${x}px,${y}px)`;
    return `<g class="tap" data-id="bun" data-t="${tr}" style="transform:${tr}"><ellipse cx="0" cy="0" rx="16" ry="11" fill="url(#gBaked)"/><path d="M-10 -3Q-4 -11 7 -5" fill="none" stroke="#fff0c7" stroke-width="2.3" stroke-linecap="round" opacity=".68"/><path d="M-8,2 q8,4 16,0" stroke="#b97a40" stroke-width="2" fill="none"/></g>`;
  }
  function mouse(x, y) {
    return `<g class="tap mouse" data-id="mouse" transform="translate(${x},${y})"><g class="mouseb"><ellipse cx="0" cy="-10" rx="16" ry="11" fill="url(#gFeather)"/><circle cx="14" cy="-16" r="8" fill="url(#gFeather)"/><circle cx="12" cy="-25" r="6" fill="#d9d2ea"/><circle cx="18" cy="-17" r="1.8" fill="#22305f"/><circle cx="22" cy="-14" r="2" fill="#ff9fb4"/><path d="M-16,-8 q-18,4 -22,-8" stroke="#b9b2cf" stroke-width="3" fill="none"/></g></g>`;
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
  function cookieSvg(r = 9) { return `<circle r="${r}" fill="url(#gBaked)"/><circle r="${f(r * .75)}" fill="#f4c87a" opacity=".33"/><circle cx="${f(-r * .35)}" cy="${f(-r * .2)}" r="${f(r * .16)}" fill="#8a5a43"/><circle cx="${f(r * .3)}" cy="${f(r * .25)}" r="${f(r * .16)}" fill="#8a5a43"/><circle cx="${f(r * .1)}" cy="${f(-r * .45)}" r="${f(r * .13)}" fill="#8a5a43"/>`; }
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
    if (cfg.fallen) s += `<g class="tap fallen${cfg.falling ? ' late' : ''}" data-id="fallen" transform="translate(${cfg.fallen[0]},${cfg.fallen[1]}) scale(${cfg.fallen[2] || 1})" pointer-events="all"><circle r="62" fill="#ffd76a" opacity=".3"/><circle r="32" fill="#ffe9a0" opacity=".55"/><g transform="translate(2,-12) rotate(18)"><g transform="scale(1.25)">${starPath(17, 7, '#e9a640', .3)}</g>${starPath(17, 7, '#ffe27a')}<circle cx="-5" cy="-2" r="1.8" fill="#7a5a3a"/><circle cx="4" cy="-2" r="1.8" fill="#7a5a3a"/></g><path d="M-50,14 Q-34,-8 -8,-5 Q20,-14 52,14 Z" fill="#d9e4f4"/><path d="M-46,12 Q-30,-4 -8,-1 Q20,-10 48,12 Z" fill="#f1f6fc"/><path d="M-30,0 Q-10,-8 14,-6" stroke="#fff" stroke-width="3" fill="none" stroke-linecap="round"/></g>`;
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
  // near — копии ёлок и подарков, которые стоят ближе машинки: их рисуем поверх неё (её просьба 2026-11-30)
  const stages = ['sky', 'scenery', 'street', 'details', 'objects', 'cast', 'near', 'weather'];
  // Примерный силуэт героя: [левый край, правый край, высота] от точки, где он стоит.
  const BODY = { bip: [-106, 106, 155], fara: [-118, 120, 168], papa: [-160, 166, 260], ryzhik: [-118, 126, 170],
    kovshik: [-104, 196, 170], mayak: [-150, 160, 172], hrum: [-130, 180, 180], bus: [-170, 176, 170], truck: [-160, 160, 200],
    santa: [-385, 160, 215], toycar: [-106, 106, 130], puppy: [-36, 48, 48], snowman: [-50, 50, 110], semyon: [-35, 35, 390] };
  const GROUND = { puppy: 600, semyon: ROAD - 2, snowman: 520, iskorka: 560 };
  const svgNS = 'http://www.w3.org/2000/svg';
  const localRefs = markup => markup.replace(/(id="|url\(#)([gf][A-Z]\w*)/g, '$1reader-$2');

  function layers(cfg, chapter) {
    const cast = cfg.cast || {};
    const setting = (SETS[cfg.set || 'town'] || SETS.town);
    const background = window.StoryArt?.backdrop(chapter, cfg);
    const seed = Number(chapter) || cfg.seed || 3;
    const sky = `
      <rect class="tap sky" data-id="sky" x="-50" y="-2400" width="${W + 100}" height="${H + 2400}" fill="url(#gSky)"/>
      ${cfg.stars !== false ? starsLayer(seed, 54) : ''}
      ${horizonGlow(cfg.sky === 'night')}
      ${cfg.aurora && !background ? `<g class="aurora2" filter="url(#fBokeh)"><path d="M-100,120 C200,40 420,200 700,110 C980,30 1200,160 1400,80" stroke="url(#gAur1)" stroke-width="70" fill="none" opacity=".75"/><path d="M-100,200 C260,120 520,260 820,170 C1100,90 1300,210 1400,150" stroke="url(#gAur1)" stroke-width="44" fill="none" opacity=".55"/></g>` : ''}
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
      ${cfg.bigdrift ? `<path d="M${cfg.bigdrift - 190},670 Q${cfg.bigdrift - 150},520 ${cfg.bigdrift - 40},540 Q${cfg.bigdrift + 40},500 ${cfg.bigdrift + 120},560 Q${cfg.bigdrift + 180},600 ${cfg.bigdrift + 200},670 Z" fill="url(#gFrost)" pointer-events="none"/>` : ''}
      ${cfg.drift ? `<path d="M${cfg.drift[0] - 80},${cfg.drift[1]} Q${cfg.drift[0] - 50},${cfg.drift[1] - 34} ${cfg.drift[0]},${cfg.drift[1] - 30} Q${cfg.drift[0] + 50},${cfg.drift[1] - 36} ${cfg.drift[0] + 84},${cfg.drift[1]} Z" fill="url(#gFrost)" pointer-events="none"/>` : ''}
      ${snowLayer(cfg.snow, seed + 40)}`;
    return { sky, scenery, street, details: cfg.search?.svg || '', objects: props(cfg), weather };
  }

  const tapMotion = {
    suspension: { duration: 390, poses: [[.17, 1.016, .978, -1.2], [.42, .991, 1.015, 1.7], [.7, 1.004, .995, -.45]] },
    sway: { duration: 480, poses: [[.16, 1, 1, -1.2], [.39, 1, 1, 2.6], [.68, 1, 1, -.7]] },
    light: { duration: 450, centered: true, drift: .06, poses: [[.15, 1.035, .965, -2], [.4, 1.075, 1.1, 5], [.7, .993, .99, -1.2]] },
    hop: { duration: 420, poses: [[.17, 1.05, .91, -1], [.44, .96, 1.07, 3, -.17], [.71, 1.025, .967, -.6]] },
    weight: { duration: 320, poses: [[.18, 1.006, .983, 0], [.48, .996, 1.009, 0]] },
    pop: { duration: 370, poses: [[.18, 1.035, .947, -1.5], [.42, .975, 1.055, 2.8], [.7, 1.011, .992, -.7]] },
  };
  const suspensions = new Set(['bip', 'fara', 'papa', 'ryzhik', 'mayak', 'hrum', 'toycar', 'bus', 'truck', 'kovshik']);
  const lights = new Set(['moon', 'sun', 'iskorka', 'fallen']);
  const standing = new Set(['lamp', 'light', 'semyon', 'tree', 'bigfir', 'snowman', 'walllamp']);
  const elastic = new Set(['gift', 'cookie']);
  const authoredTapMotion = new Set(['minif', 'bun', 'bird', 'bunny', 'balloon', 'flake', 'owl', 'mouse', 'carousel']);
  const tapFeedback = new WeakMap();
  const reduceTapMotion = matchMedia('(prefers-reduced-motion: reduce)');

  function tapVisual(node) {
    const first = node.firstElementChild;
    return first?.classList.contains('tap-motion') ? first : null;
  }

  function prepareTapTarget(node) {
    const id = node.dataset.id;
    if (!id || id === 'sky' || authoredTapMotion.has(id) || tapVisual(node)) return;
    // Mount a separate SVG layer before the first tap. Its animation can never replace the placement
    // transform on the hit target (including live position and facing on the city map).
    const visual = document.createElementNS(svgNS, 'g');
    visual.setAttribute('class', 'tap-motion');
    visual.append(...node.childNodes);
    node.append(visual);
  }

  function prepareTapMotion(root) {
    if (root.matches('.tap[data-id]')) prepareTapTarget(root);
    root.querySelectorAll('.tap[data-id]').forEach(prepareTapTarget);
  }

  function reactToTap(node, event) {
    const visual = tapVisual(node);
    if (!visual?.animate) return;
    const id = node.dataset.id;
    tapFeedback.get(visual)?.cancel();
    if (reduceTapMotion.matches) {
      tapFeedback.set(visual, visual.animate(
        [{ filter: 'brightness(1.15)' }, { filter: 'brightness(1)' }],
        { duration: 180, easing: 'ease-out' }
      ));
      return;
    }

    const style = suspensions.has(id) ? tapMotion.suspension
      : lights.has(id) ? tapMotion.light
      : standing.has(id) ? tapMotion.sway
      : id === 'puppy' ? tapMotion.hop
      : elastic.has(id) ? tapMotion.pop
      : tapMotion.weight;
    const { x, y, width, height } = visual.getBBox();
    if (!width || !height) return;
    const pivotX = x + width / 2;
    const pivotY = y + (style.centered ? height / 2 : height);
    const matrix = node.getScreenCTM();
    const touch = matrix ? new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse()) : null;
    const direction = touch && touch.x < pivotX ? -1 : 1;
    const drift = direction * Math.min(width * (style.drift || 0), 12);
    const easing = 'cubic-bezier(.22,.7,.32,1)';
    const pose = (sx, sy, angle, lift) =>
      `translate(${pivotX + drift * angle / 5}px,${pivotY + height * lift}px) rotate(${angle * direction}deg) scale(${sx},${sy}) translate(${-pivotX}px,${-pivotY}px)`;
    const rest = pose(1, 1, 0, 0);
    const frames = style.poses.map(([offset, sx, sy, angle, lift = 0]) => ({
      offset, easing, transform: pose(sx, sy, angle, lift),
    }));
    tapFeedback.set(visual, visual.animate([
      { offset: 0, easing, transform: rest }, ...frames, { offset: 1, transform: rest },
    ], { duration: style.duration }));
  }

  function mount(el, initial, hooks = {}) {
    let cfg = initial;
    let revision = 0;
    let destroyed = false;
    const pending = new Set();
    const driveAnimations = new WeakMap();
    const flightAnimations = new WeakMap();
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const reduce = reduced.matches;
    const played = new Set();
    el.innerHTML = `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" xmlns="${svgNS}" class="scene">
      ${localRefs(defs(SKIES[initial.sky] || SKIES.blue))}
      <defs><clipPath id="reader-frame"><rect y="-2400" width="${W}" height="${H + 2400}"/></clipPath>${window.StoryArt?.defs() || ''}</defs>
      <rect class="stage-fill" x="0" y="-2400" width="${W}" height="${H + 2400}" pointer-events="none"/>
      <g clip-path="url(#reader-frame)">
        ${stages.map(name => `<g data-layer="${name}" class="${name}"></g>`).join('')}
        <g class="chapter-night" pointer-events="none"></g>
        <g class="fx" pointer-events="none"></g>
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
      const tallPicture = cfg.ladder || cfg.cast?.iskorka?.atTop || cfg.aurora;
      const visibleHeight = tallPicture ? Math.max(725, naturalHeight) : naturalHeight;
      const top = H - visibleHeight;
      camera = { top, height: visibleHeight };
      svg.setAttribute('viewBox', `0 ${top} ${W} ${visibleHeight}`);
      svg.setAttribute('preserveAspectRatio', 'none');
      skyGradient.setAttribute('y1', Math.min(-120, top));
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
      tmp.innerHTML = localRefs(CHARS[id](o));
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
        prepareTapMotion(nextNode);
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
        const mover = tapVisual(node)?.firstElementChild || node.firstElementChild;
        if (animate && !reduce && mover?.animate) {
          const scale = o.scale ?? (id === 'toycar' ? .42 : 1);
          const dx = (old.o.x - o.x) / scale * (o.flip ? -1 : 1);
          const dy = ((old.o.y ?? BASE) - (o.y ?? BASE)) / scale;
          if (dx || dy) mover.animate(
            [{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'translate(0,0)' }],
            { duration: id === 'iskorka' ? 620 : 410, easing: 'cubic-bezier(.22,.8,.3,1)' });
        }
        renderedCast.set(id, { key, node, o });
      }
      // Кто стоит ниже на картинке, тот ближе: рисуем его позже. Сияна и Пончик ездят на крышах и в санках — всегда сверху.
      const riders = { puppy: 1e6, iskorka: 2e6 };
      const depth = n => riders[n.dataset.id] ?? renderedCast.get(n.dataset.id)?.o.y ?? GROUND[n.dataset.id] ?? BASE;
      const kids = [...container.cast.children];
      const sorted = [...kids].sort((a, b) => depth(a) - depth(b) || castOrder.indexOf(a.dataset.id) - castOrder.indexOf(b.dataset.id));
      if (sorted.some((n, i) => n !== kids[i])) container.cast.append(...sorted);
    }
    let nearId = 0;
    // Ёлка или подарок, у которых низ ниже колёс машинки и которые её задевают, — ближе к зрителю.
    // Фон не трогаем: рисуем копию такого предмета поверх героев (без касаний, касания идут к героям).
    function depthFix() {
      const near = container.near;
      near.setAttribute('pointer-events', 'none');
      near.replaceChildren();
      const bodies = [];
      for (const [id, { o }] of renderedCast) {
        if (id === 'iskorka' || id === 'puppy' || !BODY[id]) continue;
        const sc = o.scale ?? (id === 'toycar' ? .42 : 1), [l, r, h] = BODY[id], gy = o.y ?? GROUND[id] ?? BASE;
        const xs = o.flip ? [o.x - r * sc, o.x - l * sc] : [o.x + l * sc, o.x + r * sc];
        bodies.push({ x0: xs[0], x1: xs[1], y0: gy - h * sc, gy });
      }
      if (!bodies.length) return;
      const star = renderedCast.get('iskorka')?.o;
      const toNear = near.getCTM()?.inverse();
      if (!toNear) return;
      const box = (el, part = el) => {
        const b = part.getBBox(), m = toNear.multiply(part.getCTM());
        const pts = [[b.x, b.y], [b.x + b.width, b.y], [b.x, b.y + b.height], [b.x + b.width, b.y + b.height]].map(([x, y]) => new DOMPoint(x, y).matrixTransform(m));
        return { x0: Math.min(...pts.map(p => p.x)), x1: Math.max(...pts.map(p => p.x)), y0: Math.min(...pts.map(p => p.y)), y1: Math.max(...pts.map(p => p.y)) };
      };
      const items = [];
      for (const g of svg.querySelectorAll('.scenery g, .street g')) {
        const bark = [...g.children].find(ch => ch.tagName === 'path' && /woodBark/.test(ch.getAttribute('fill') || ''));
        const trunk = bark || (g.classList.contains('fir') ? g.querySelector('rect') : null);
        if (trunk) items.push([g, trunk]);
      }
      for (const g of container.objects.querySelectorAll(':scope > [data-id="gift"], :scope > [data-id="bun"], :scope > .bunny')) items.push([g, g]);
      for (const [g, foot] of items) {
        let b, gy;
        try { b = box(g); gy = box(g, foot).y1; } catch { continue; }
        if (b.x1 - b.x0 > 700) continue;
        // Сияну не закрываем никогда: её всегда нужно видеть и нажимать.
        if (star && Math.min(b.x1, star.x + 45) - Math.max(b.x0, star.x - 45) > 0 && Math.min(b.y1, (star.y ?? 560) + 45) - Math.max(b.y0, (star.y ?? 560) - 45) > 0) continue;
        const hit = bodies.some(c => Math.min(b.x1, c.x1) - Math.max(b.x0, c.x0) > 10 && Math.min(b.y1, c.gy) - Math.max(b.y0, c.y0) > 10 && gy > c.gy + 4);
        if (!hit) continue;
        if (!g.id) g.id = `near-src-${++nearId}`;
        const m = toNear.multiply(g.parentNode.getCTM());
        const wrap = document.createElementNS(svgNS, 'g');
        wrap.setAttribute('transform', `matrix(${m.a},${m.b},${m.c},${m.d},${m.e},${m.f})`);
        const use = document.createElementNS(svgNS, 'use');
        use.setAttribute('href', '#' + g.id);
        wrap.appendChild(use);
        near.appendChild(wrap);
      }
    }
    function setScene(next, { animate = true, night = false, step = null } = {}) {
      revision++;
      clearTimers();
      const oldSetting = cfg.set;
      cfg = next;
      const stops = SKIES[cfg.sky] || SKIES.blue;
      const indoor = cfg.set === 'room' || cfg.set === 'barn';
      stageFill.setAttribute('fill', indoor ? 'url(#roomWall)' : 'url(#reader-gSky)');
      fit();
      for (let i = 0; i < stops.length; i++) skyGradient.children[i].setAttribute('stop-color', stops[i]);
      for (const [name, content] of Object.entries(layers(cfg, hooks.chapter))) {
        if (prior.get(name) === content) continue;
        container[name].innerHTML = localRefs(content);
        prepareTapMotion(container[name]);
        prior.set(name, content);
        if (animate && name === 'scenery') fade(container[name], oldSetting === next.set ? .78 : .43, 340);
      }
      fx.replaceChildren();
      updateCast(cfg.cast || {}, animate);
      depthFix();
      nightLayer.innerHTML = night ? localRefs(`<rect width="${W}" height="${H}" fill="#142743" opacity=".28"/>${cfg.moon ? '' : moon(1020,110)}`) : '';
      if (night && animate) fade(nightLayer, 0, 650);
      if (cfg.falling) later(() => shootingStar(...(cfg.fallTo || [])), 650);
      if (hooks.chapter === 24 && animate && step === 2 && !played.has('tree')) {
        played.add('tree');
        const tree = svg.querySelector('.bigtree');
        if (tree && !reduce) {
          tree.classList.add('tree-lighting');
          [...tree.querySelectorAll('.tl')].sort((a,b)=> +a.getAttribute('cy')- +b.getAttribute('cy'))
            .forEach((bulb,i)=>bulb.style.setProperty('--light-delay', `${Math.floor(i/3)*37}ms`));
        }
      }
    }
    setScene(initial, { animate: false });

    function flyAndReturn(node, poses, duration, end = 'none') {
      if (reduced.matches || !node?.animate) return;
      const current = getComputedStyle(node).transform;
      flightAnimations.get(node)?.cancel();
      flightAnimations.set(node, node.animate([
        { offset: 0, transform: current }, ...poses, { offset: 1, transform: end },
      ], { duration, easing: 'ease-in-out' }));
    }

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
    function shootingStar(toX = 380, toY = 470, audible = true) {
      if (audible) sound.whoosh();
      const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      g.innerHTML = localRefs(`<rect x="-160" y="-3" width="160" height="6" rx="3" fill="url(#gTrail)"/><g filter="url(#fGlow)">${starPath(12, 5, '#fff3b0')}</g>`);
      fx.appendChild(g);
      const ang = Math.atan2(toY - 60, toX - 1000) * 180 / Math.PI;
      g.animate([{ transform: `translate(1000px,60px) rotate(${ang}deg)`, opacity: 0 },
        { transform: `translate(${(1000 + toX) / 2}px,${(60 + toY) / 2}px) rotate(${ang}deg)`, opacity: 1, offset: .3 },
        { transform: `translate(${toX}px,${toY}px) rotate(${ang}deg)`, opacity: 1 }], { duration: 1800, easing: 'ease-in' });
      setTimeout(() => { g.remove(); sparkle(toX, toY, 12); if (audible) sound.ping(); }, 1800);
    }
    function semyonLight() { return svg.querySelector('.semyon')?.dataset.light; }
    function setFace(id, expr) {
      const node = svg.querySelector('.char.' + id + ' .face');
      if (!node) return;
      const next = nodeFor(id, { ...(cfg.cast[id] || {}), face: expr }).querySelector('.face');
      if (next) node.replaceWith(next);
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
      return [...svg.querySelectorAll('[data-id]')].filter(node => node.dataset.id === id);
    }
    function tapMeta(node, id) {
      const peers = interactiveNodes(id);
      return { key: `${id}:${Math.max(0, peers.indexOf(node))}`, total: peers.length };
    }
    function litTargets() {
      return {
        lamp: svg.querySelectorAll('.lamp.on[data-id="lamp"]').length,
        house: svg.querySelectorAll('[data-id="house"]:has(.win.on)').length,
      };
    }
    function targetInventory() {
      const inventory = {};
      svg.querySelectorAll('[data-id]').forEach(node => {
        const id = node.dataset.id;
        if (id) inventory[id] = (inventory[id] || 0) + 1;
      });
      return inventory;
    }
    function targetCounts(ids) {
      const inventory = targetInventory();
      return Object.fromEntries((ids || []).map(id => [id, inventory[id] || 0]));
    }

    svg.addEventListener('click', evt => {
      const t = evt.target.closest('.tap');
      if (!t) return;
      const id = t.dataset.id;
      if (id === 'minif' && t.classList.contains('got')) return;
      const cue = id === 'wimmel' ? cfg.search?.key
        : id === 'puppy' && cfg.tapAction?.puppy === 'sneeze' ? 'sneeze' : id;
      const objectSound = sound.object(cue);
      const p = toSvg(evt);
      // These objects already have an authored motion with its own timing.
      reactToTap(t, evt);
      if (id === 'house' || id === 'lamp') {
        if (id === 'house') {
          t.querySelectorAll('.win').forEach(w => w.classList.toggle('on'));
          t.classList.remove('puff');
          void t.getBBox();
          t.classList.add('puff');
        } else t.classList.toggle('on');
        hooks.onTap?.(id, { ...tapMeta(t, id), objectSound, lit: litTargets()[id] });
        return;
      }
      hooks.onTap?.(id, { ...tapMeta(t, id), objectSound });
      if (id === 'sky') { sparkle(p.x, p.y, 7, '#ffffff'); return; }
      if (id === 'moon') { shootingStar(cfg.fallTo?.[0], cfg.fallTo?.[1], false); return; }
      if (id === 'garland' || id === 'tree') { t.classList.toggle('fast'); sparkle(p.x, p.y, 8, '#ffe0a8'); return; }
      if (id === 'city') { sparkle(p.x, p.y, 10); bubble(p.x, p.y - 40, 'Огоньково'); return; }
      if (id === 'semyon') {
        const order = ['red', 'yellow', 'green'];
        const next = order[(order.indexOf(t.dataset.light) + 1) % 3];
        t.dataset.light = next;
        t.querySelectorAll('.light').forEach(l => l.classList.toggle('on', l.classList.contains(next)));
        bubble(cfg.cast.semyon.x, ROAD - 350, { red: 'Стоп!', yellow: 'Подумай…', green: 'Можно ехать!' }[next]);
        return;
      }
      if (id === 'minif') {
        t.classList.add('got'); sparkle(p.x, p.y, 8, '#ffffff');
        const all = svg.querySelectorAll('.minif').length, got = svg.querySelectorAll('.minif.got').length;
        hooks.onProgress?.(got, all);
        if (got === all) hooks.onTap?.('minifAll', { objectSound });
        return;
      }
      if (id === 'cookie') { sparkle(p.x, p.y, 10, '#ffe0a8'); bubble(p.x, p.y - 30, 'Хрум-хрум!'); return; }
      if (id === 'fallen') { sparkle(p.x, p.y, 10, '#fff3b0'); bubble(p.x, p.y - 40, 'Дзынь!'); return; }
      if (id === 'wimmel') {
        sparkle(p.x, p.y, 10, '#ffe1a6');
        return;
      }
      if (id === 'bird') {
        const direction = p.x > W / 2 ? -1 : 1;
        flyAndReturn(t.querySelector('.flyer'), [
          { transform: `translate(${direction * 76}px,-61px) rotate(${direction * -8}deg)`, offset: .28 },
          { transform: `translate(${direction * 117}px,-113px) rotate(${direction * 5}deg)`, offset: .53 },
          { transform: `translate(${direction * 49}px,-43px)`, offset: .79 },
        ], 1550);
        return;
      }
      if (id === 'bunny') { t.querySelector('.hopper').animate([{ transform: 'translate(0,0)' }, { transform: 'translate(40px,-60px)' }, { transform: 'translate(80px,0)' }, { transform: 'translate(40px,-40px)' }, { transform: 'translate(0,0)' }], { duration: 1400, easing: 'ease-in-out' }); return; }
      if (id === 'cake') {
        const out = !t.classList.contains('out');
        t.classList.toggle('out', out);
        if (out) later(() => sparkle(cfg.cake[0], cfg.cake[1] - 140, 14, '#ffe0a8'), 350);
        return;
      }
      if (id === 'balloon') {
        const anchorY = t.transform.baseVal.getItem(0).matrix.f;
        const rise = Math.min(150, Math.max(22, anchorY - visBox().y0 - 50));
        flyAndReturn(t.querySelector('.floaty'), [
          { transform: `translate(11px,${-rise * .61}px) rotate(5deg)`, offset: .26 },
          { transform: `translate(-12px,${-rise}px) rotate(-5deg)`, offset: .5 },
          { transform: `translate(-20px,${-rise * .45}px) rotate(-3deg)`, offset: .73 },
        ], 1900);
        return;
      }
      if (id === 'gift') {
        const open = !t.classList.contains('open');
        t.classList.toggle('open', open);
        if (open) sparkle(p.x, p.y - 30, 12, '#ffe0a8');
        return;
      }
      if (id === 'santa') {
        const hand = t.querySelector('.santa-wave');
        if (!reduced.matches && hand?.animate) {
          for (const animation of hand.getAnimations()) animation.cancel();
          hand.animate([0, 14, -10, 7, 0].map(angle => ({
            transform: `rotate(${angle}deg)`, transformBox: 'fill-box', transformOrigin: 'right bottom',
          })), { duration: 560, easing: 'ease-in-out' });
        }
        bubble(cfg.cast.santa.x, (cfg.cast.santa.y ?? BASE) - 250, 'Хо-хо-хо!');
        sparkle(p.x, p.y, 10);
        return;
      }
      if (id === 'carousel') { t.classList.toggle('fast'); return; }
      if (['bip', 'fara', 'papa', 'ryzhik', 'mayak', 'hrum', 'toycar', 'bus', 'truck'].includes(id)) {
        const o = cfg.cast[id];
        const action = (cfg.tapAction && cfg.tapAction[id]) || 'drive';
        const rider = cfg.cast.iskorka && Math.abs(cfg.cast.iskorka.x - o.x) < 90 && (cfg.cast.iskorka.y ?? 560) < (o.y ?? BASE) - 100;
        const by = (o.y ?? BASE) - 150 * (o.scale || 1) - (rider ? 80 : 0);
        if (action === 'eight') {
          const mover = t.querySelector('.mover'), cur = driveAnimations.get(t);
          if (cur?.playState === 'running') { cur.pause(); t.classList.remove('driving'); bubble(o.x, by, 'Стоп!'); return; }
          bubble(o.x, by, 'Вжух!');
          if (cur?.playState === 'paused') { cur.play(); t.classList.add('driving'); return; }
          const A = 135 / (o.scale || 1), B = 22 / (o.scale || 1), N = 24, frames = [];
          let facing = 1;
          for (let i = 0; i <= N; i++) {
            const offset = i / N, a = offset * Math.PI * 2;
            const x = A * Math.sin(a), y = B * Math.sin(2 * a);
            const dir = Math.cos(a) >= 0 ? 1 : -1;
            const position = `translate(${f(x)}px,${f(y)}px)`;
            if (dir !== facing) {
              // Flip at one position instead of interpolating through scaleX(0).
              frames.push({ offset: offset - .0001, transform: `${position} scale(${facing},1)`, easing: 'step-end' });
              facing = dir;
            }
            frames.push({ offset, transform: `${position} scale(${facing},1)` });
          }
          t.classList.add('driving');
          const anim = mover.animate(frames, { duration: reduce ? 10 : 4200, iterations: reduce ? 1 : Infinity, easing: 'linear' });
          driveAnimations.set(t, anim);
          return;
        }
        if (action === 'blink') {
          t.classList.remove('blink'); void t.getBBox(); t.classList.add('blink');
          bubble(o.x + 30, by, 'Миг-миг!');
          later(() => t.classList.remove('blink'), 1300);
          return;
        }
        if (semyonLight() === 'red' && action === 'drive') {
          bubble(o.x, by, 'Красный — стоим!'); return;
        }
        if (id === 'mayak' || id === 'hrum') { t.classList.add('wail'); later(() => t.classList.remove('wail'), 1600); }
        if (id === 'hrum') { const o = cfg.cast.hrum, dir = o.flip ? -1 : 1; snowBurst(o.x + dir * 160 * (o.scale || 1), (o.y ?? BASE) - 70, 26, dir); }
        bubble(o.x, by, lineFor(id));
        if (action === 'drive' && !cfg.jam) drive(t);
        return;
      }
      if (id === 'kovshik') {
        const o = cfg.cast.kovshik, dir = o.flip ? -1 : 1;
        t.querySelector('.arm').animate([{ transform: 'rotate(0)' }, { transform: 'rotate(-18deg)' }, { transform: 'rotate(6deg)' }, { transform: 'rotate(0)' }], { duration: 1000, easing: 'ease-in-out' });
        later(() => snowBurst(o.x + dir * 170 * (o.scale || 1), (o.y ?? BASE) - 60, 18, dir), 350);
        bubble(o.x, (o.y ?? BASE) - 200, lineFor(id)); return;
      }
      if (id === 'flake') {
        const direction = p.x > W / 2 ? -1 : 1;
        flyAndReturn(t.querySelector('.bigflake'), [
          { transform: `translate(${direction * 78}px,-68px) rotate(${direction * 115}deg)`, offset: .29 },
          { transform: `translate(${direction * 126}px,-105px) rotate(${direction * 240}deg)`, offset: .53 },
          { transform: `translate(${direction * 52}px,-29px) rotate(${direction * 312}deg)`, offset: .8 },
        ], 1600, `rotate(${direction * 360}deg)`);
        bubble(cfg.snowflake[0], cfg.snowflake[1] - 60, 'Фу-у-у!'); return;
      }
      if (id === 'owl') {
        t.classList.remove('hoot'); void t.getBBox(); t.classList.add('hoot');
        bubble(cfg.owl[0], cfg.owl[1] - 50, 'У-ху!'); return;
      }
      if (id === 'bun') { t.animate([{ transform: t.getAttribute('data-t') }, { transform: t.getAttribute('data-t') + ' translateY(-30px) scale(0)', opacity: 0 }], { duration: 500, fill: 'forwards' }); bubble(p.x, p.y - 20, 'Хрум!'); return; }
      if (id === 'mouse') { t.classList.remove('peek'); void t.getBBox(); t.classList.add('peek'); bubble(cfg.mouse[0], cfg.mouse[1] - 40, 'Пи!'); return; }
      if (id === 'walllamp') { t.classList.toggle('off'); return; }
      if (id === 'iskorka') {
        const o = cfg.cast.iskorka, gl = t.querySelector('.sglow');
        const g2 = Math.min(1, (+t.dataset.glow || (o.glow ?? .8)) + .25); t.dataset.glow = g2;
        gl.setAttribute('r', f(60 + g2 * 90)); gl.setAttribute('opacity', f(.35 + g2 * .65));
        if (!o.atTop && !reduce) t.querySelector('.fly').animate([{ transform: 'translate(0,0) rotate(0)' }, { transform: 'translate(-60px,-120px) rotate(-120deg)' }, { transform: 'translate(60px,-160px) rotate(-240deg)' }, { transform: 'translate(0,0) rotate(-360deg)' }], { duration: 1600, easing: 'ease-in-out' });
        for (let i = 0; i < 4; i++) later(() => sparkle(o.x + (Math.random() - .5) * 160, (o.y ?? 560) - 120 + Math.random() * 80, 8, '#fff3b0'), i * 220);
        bubble(o.x, (o.y ?? 560) - 70, lineFor(id)); return;
      }
      if (id === 'puppy') {
        bubble(cfg.cast.puppy.x, (cfg.cast.puppy.y ?? 600) - 80, lineFor(id));
        t.classList.add('found'); return;
      }
      if (id === 'snowman') {
        const o = cfg.cast.snowman;
        snowBurst(o.x, (o.y ?? 520) - 80, 22);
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

    return { setScene, destroy, setFace, targetCounts, targetInventory, litTargets,
      sparkleAt: (x, y, n, c) => sparkle(x, y, n || 12, c), svg };
  }

  window.Scene = { mount, face, sound, defs, CHARS, gift, cake, balloon, starPath, SKIES, prepareTapMotion, reactToTap };
})();
