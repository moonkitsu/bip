(() => {
  const CHARACTER_IDS = new Set([
    'bip', 'fara', 'papa', 'puppy', 'ryzhik', 'kovshik', 'mayak', 'hrum',
    'toycar', 'bus', 'truck', 'semyon', 'iskorka', 'snowman', 'santa',
  ]);

  const copyState = state => ({
    keys: Array.isArray(state?.keys) ? [...state.keys] : [],
    counts: { ...(state?.counts || {}) },
    totals: { ...(state?.totals || {}) },
  });

  function plan(text) {
    const source = String(text || '').toLocaleLowerCase('ru-RU');
    const items = [];
    const add = (id, options = {}) => {
      const old = items.find(item => item.id === id);
      if (old) Object.assign(old, options);
      else items.push({ id, ...options });
    };

    // «На всех» означает всех видимых героев, а не невидимый список из сценария.
    if (/на всех/u.test(source)) add('$characters', { all: true });
    if (/подар/u.test(source)) add('gift', { all: true });
    if (/шарик/u.test(source)) add('balloon', { all: true });
    const lightsOn = /включи|зажги/u.test(source);
    if (/фонар/u.test(source)) add('lamp', { all: true, lightsOn });
    if (/зажги (?:все )?окна|на окна|на окошки/u.test(source)) add('house', { all: true, lightsOn });
    if (/на пирожки|собери пирожки/u.test(source)) add('bun', { all: true });

    if (/домики вдали|там деревня/u.test(source)) add('city');
    if (/огонёк вдалеке/u.test(source)) add('fallen');
    else if (/огонёк в сугробе/u.test(source)) add('iskorka');

    const rules = [
      [/пап/u, 'papa'], [/мам/u, 'fara'], [/на бип|вместе с бип|покатай бипа|фарами бипа/u, 'bip'], [/сиян/u, 'iskorka'],
      [/светик|светофор/u, 'semyon'], [/пыхтик/u, 'kovshik'], [/динь.?дон/u, 'mayak'],
      [/хрум/u, 'hrum'], [/пончик/u, 'puppy'], [/тыковк|почтовый фургон/u, 'ryzhik'],
      [/автобус/u, 'bus'], [/грузовик/u, 'truck'], [/малышк/u, 'toycar'],
      [/снеговик/u, 'snowman'], [/сов/u, 'owl'], [/ворон/u, 'bird'],
      [/мышк/u, 'mouse'], [/небо/u, 'sky'], [/снежинк/u, 'flake'],
      [/торт|свечк/u, 'cake'], [/карусел/u, 'carousel'], [/гирлянд/u, 'garland'],
      [/на [её]лку/u, 'tree'], [/ламп/u, 'walllamp'], [/дед[ау]? мороз|сани в небе/u, 'santa'],
    ];
    rules.forEach(([pattern, id]) => { if (pattern.test(source)) add(id); });

    // В этой игре повторное «нажимай» — отдельное маленькое задание на три нажатия.
    if (/нажимай на сиян/u.test(source)) add('iskorka', { taps: 3 });
    return { text: String(text || ''), items };
  }

  function resolve(task, inventory = {}) {
    const availableCharacters = Object.keys(inventory)
      .filter(id => CHARACTER_IDS.has(id) && inventory[id] > 0)
      .map(id => ({ id }));
    const items = [];
    for (const item of task?.items || []) {
      if (item.id === '$characters') items.push(...availableCharacters);
      else if (!item.all || (inventory[item.id] || 0) > 0) items.push({ ...item });
    }
    return { text: task?.text || '', items };
  }

  function status(task, state, inventory = {}, lit = {}) {
    const saved = copyState(state);
    let completed = 0;
    let total = 0;
    for (const item of task?.items || []) {
      const required = item.taps || (item.all ? (inventory[item.id] || saved.totals[item.id] || 1) : 1);
      const achieved = item.lightsOn
        ? (saved.counts['lit:' + item.id] || lit[item.id] || 0)
        : item.all
          ? saved.keys.filter(key => key.startsWith(item.id + ':')).length
          : (saved.counts[item.id] || 0);
      total += required;
      completed += Math.min(required, achieved);
    }
    return { done: total > 0 && completed >= total, completed, total };
  }

  function tap(task, state, id, meta = {}) {
    const item = task?.items?.find(candidate => candidate.id === id);
    const next = copyState(state);
    if (!item) return { changed: false, state: next };
    if (item.lightsOn) {
      if (meta.total > 0 && meta.lit === meta.total) next.counts['lit:' + id] = meta.total;
      return { changed: true, state: next };
    }
    next.counts[id] = (next.counts[id] || 0) + 1;
    if (meta.total) next.totals[id] = Math.max(next.totals[id] || 0, meta.total);
    const key = meta.key || `${id}:0`;
    if (!next.keys.includes(key)) next.keys.push(key);
    return { changed: true, state: next };
  }

  window.BipTasks = { plan, resolve, status, tap };
})();
