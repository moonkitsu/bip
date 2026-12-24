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
  const NIGHT = '#3d3773';
  const mapBuildings = [];
  function recordBuilding(u0,v0,u1,v1,h,roof, ridge=0,direction='flat') {
    const south = [[u0,v1,0],[u1,v1,0],[u1,v1,h],[u0,v1,h]];
    const west = [[u0,v0,0],[u0,v1,0],[u0,v1,h],[u0,v0,h]];
    const vm = (v0+v1)/2, um = (u0+u1)/2;
    const roofFaces = direction === 'front'
      ? [[[u0,v0,h],[u0,v1,h],[um,v1,h+ridge],[um,v0,h+ridge]],[[um,v0,h+ridge],[um,v1,h+ridge],[u1,v1,h],[u1,v0,h]]]
      : direction === 'side'
        ? [[[u0,v0,h],[u1,v0,h],[u1,vm,h+ridge],[u0,vm,h+ridge]],[[u0,vm,h+ridge],[u1,vm,h+ridge],[u1,v1,h],[u0,v1,h]]]
        : [[[u0,v0,h],[u1,v0,h],[u1,v1,h],[u0,v1,h]]];
    if (direction === 'front') south.splice(3,0,[um,v1,h+ridge]);
    if (direction === 'side') west.splice(3,0,[u0,vm,h+ridge]);
    mapBuildings.push({u0,v0,u1,v1,color:roof,faces:[south,west,...roofFaces]});
  }
  function clipFace(face,depth) {
    const clipped = [];
    for (let i=0; i<face.length; i++) {
      const a=face[i], b=face[(i+1)%face.length];
      const inside=a[1]>=depth, next=b[1]>=depth;
      if (inside) clipped.push(a);
      if (inside !== next) {
        const t=(depth-a[1])/(b[1]-a[1]);
        clipped.push([lerp(a[0],b[0],t),depth,lerp(a[2],b[2],t)]);
      }
    }
    const points=clipped.map(p=>P(...p));
    if (points.length<3) return '';
    const area=points.reduce((sum,[x,y],i)=>{
      const [u,v]=points[(i+1)%points.length];
      return sum+x*v-y*u;
    },0);
    if (Math.abs(area)<.1) return '';
    if (area<0) points.reverse();
    return `M${pts(points)}Z`;
  }
  // Обратная проекция земли для контура обзора на плоской мини-карте.
  function groundPoint(x, y) {
    const dy = y - HZ, v = (3500 * dy - 65000) / (dy + 1456);
    const u = (x - CXP) / PF(v) - OX - K * v + CXP;
    return [u, v];
  }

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
  const HSTREETS = [300, 620, 940, 1260, 1580];
  const VSTREETS = [-1200, -760, -320, 120, 560, 1000, 1600, 2040, 2480, 2920];
  const LANE = 32, ROAD_HALF = 64, SIDEWALK = 14;
  const BLOCK_EDGE = ROAD_HALF + SIDEWALK, WALK_LINE = ROAD_HALF + SIDEWALK / 2;
  const PARKING_BAYS = [
    {street:300, side:-1, u0:640, u1:732, depth:58},
    {street:940, side:1, u0:-242, u1:42, depth:60},
    {street:940, side:1, u0:200, u1:482, depth:60, slots:[333]},
    {street:940, side:1, u0:642, u1:920, depth:60, slots:[780]},
    {street:300, side:-1, u0:-240, u1:-84, depth:58},
    {street:1580, side:-1, u0:2184, u1:2328, depth:52},
  ];
  const MARKET_PARK = {u:-682,v:490,count:3,depth:52};
  const TOW_PARK = {u:-1620,v:490,count:3,depth:52,width:344};
  const WORLD = { x: -2210, y: -220, w: 7360, h: 2760 };
  const HOSPITAL = [1820, 470], MARKET = [-550, 470], OLDTOWN = [-760, 205];
  const OLDTOWN_BLOCKS = [-1200+BLOCK_EDGE,-760+BLOCK_EDGE];
  const OLDTOWN_HOUSE_WIDTH = 71, OLDTOWN_FRONT = 160;
  const oldTownDoor = house => [
    OLDTOWN_BLOCKS[Math.floor((house-1)/4)]+((house-1)%4+.5)*OLDTOWN_HOUSE_WIDTH,
    OLDTOWN_FRONT,
  ];
  const POST = { door:[-162,164], stop:[-162,300] };
  const POST_STOPS = [
    { house:7, toy:'Медвежонок!', kind:'bear' },
    { house:6, toy:'Паровозик!', kind:'train' },
    { house:4, toy:'Уточка!', kind:'duck' },
  ].map(stop=>{
    const [u,v] = oldTownDoor(stop.house);
    return {...stop,door:[u,v+23]};
  });
  const RACE = {center:[-1485,1505], overview:[-1535,1550], bounds:[-1701,1175,-1279,1839], laps:2, grid:-65, samples:144};
  const RACE_CARS = [
    {name:'Алый',color:'#db6982',lane:-36},
    {name:'Синий',color:'#7287d4',lane:0},
    {name:'Мятный',color:'#52ac96',lane:36},
  ];
  const FIRE_STATION = [815, 760], POLICE_STATION = [-985, 760], ARENA = [3320, 795];
  const SCHOOL = { point:[2256,1500], stop:[2256,1580], door:[2256,1446] };
  const SCHOOL_STOPS = [
    { point:[2244,940], name:'Снежный парк', wait:[[2221,940+WALK_LINE],[2237,940+WALK_LINE]], home:[[2196,1030],[2222,1038]] },
    { point:[2680,940], name:'Восточные дома', wait:[[2657,940+WALK_LINE],[2673,940+WALK_LINE]], home:[[2632,1034],[2660,1040]] },
  ];
  const SCHOOL_KIDS = [
    {coat:'#dc718c',accent:'#ffcf73',skin:'#e0a37d',hat:'beanie'},
    {coat:'#678dc6',accent:'#8dd3c0',skin:'#ad765f',hat:'cap'},
    {coat:'#8a76bd',accent:'#ffa68b',skin:'#f3c294',hat:'earmuffs'},
    {coat:'#5b9d91',accent:'#f2cf66',skin:'#bb8269',hat:'hood'},
  ].map(kid=>({...kid,kind:'schoolkid'}));
  const POLICE_ROOF = { left:-1122, back:698, right:-838, front:804, height:104 };
  const GARAGES = {
    fire:{ back:698, front:804, street:940, width:78, bays:[[710,'fireA'],[795,'fireB'],[880,'mayak']] },
    police:{ back:POLICE_ROOF.back, front:POLICE_ROOF.front, street:940, width:82, bays:[[-1078,'policeA'],[-988,'policeB','minibus'],[-898,'policeC']] },
    ambulance:{ back:365, front:492, street:620, width:82, bays:[[1770,'ambulanceA'],[1860,'ambulanceB']] },
  };
  const CRANE = {
    tower:1090, v:435, target:1264, height:179, ground:6,
    blocks:[
      { u:1121, h:17, color:'#e8b47d' },
      { u:1168, h:28, color:'#f1bcc6', door:true },
      { u:1215, h:23, color:'#83b8b6', roof:true },
    ],
  };
  const HELIPAD = [-911,(POLICE_ROOF.back+POLICE_ROOF.front)/2,POLICE_ROOF.height];
  const HELIPAD_RADIUS = (POLICE_ROOF.front-POLICE_ROOF.back)/2-5;
  const ACCIDENT = { point:[1430,427], policeBay:[1330,510], ambulanceBay:[1510,510] };
  const AIRPORT = {
    center: [3336,125], runway: [2998,150,3680,222], apron: [2998,26,3643,145],
    west: 3038, east: 3634, strip: 186, taxi: 132, stand: 70,
  };
  const PLANES = [
    { u: 3090, color: '#78a3d8', name: 'Голубой самолёт' },
    { u: 3260, color: '#e3989d', name: 'Розовый самолёт' },
    { u: 3430, color: '#77baa8', name: 'Мятный самолёт' },
  ];
  const PEDESTRIANS = [
    {kind:'shopper',from:[-672,620-WALK_LINE],to:-476,pace:31,offset:1.4,coat:'#d68b6f',accent:'#78a69b',skin:'#e0a37d',hat:'beanie',label:'Покупательница',line:'Несём покупки домой!'},
    {kind:'courier',from:[1150,620-WALK_LINE],to:1260,pace:35,offset:.3,coat:'#6c9eac',accent:'#f2c373',skin:'#f3c294',hat:'cap',label:'Курьер с посылкой',line:'Кому посылку?'},
    {kind:'dog-walker',from:[1710,940-WALK_LINE],to:1925,pace:34,offset:3.4,coat:'#8e83bd',accent:'#d998a8',skin:'#bd816e',hat:'earmuffs',label:'Пешеход с собакой',line:'Пойдём гулять, Тоша!'},
    {kind:'reader',from:[2170,862],coat:'#809bbd',accent:'#e5af78',skin:'#e9b38e',hat:'hood',label:'Читательница на скамейке',line:'Что дальше в сказке?'},
    {kind:'photographer',from:[3140,300-WALK_LINE],to:3280,pace:30,offset:4.7,coat:'#b17d95',accent:'#ead0a1',skin:'#b8785a',hat:'hair',label:'Фотограф у аэропорта',line:'Снимаю самолёты!'},
    {kind:'sweeper',from:[28,940+WALK_LINE],coat:'#729679',accent:'#edac87',skin:'#efd0a3',hat:'beanie',label:'Дворник с метлой',line:'Подметаю тротуар!'},
  ];
  const WORKSHOP = [-1430,470], TOW_SCALE = .36, RECOVERY_SCALE = .28;
  const TOW_RAMP = [-224,0], TOW_BED = [-88,-70];
  const TOW_PICKUP = [0,1047], TOW_DROPOFF = [-1368,516];
  const rampFoot = ([u,v]) => [u + TOW_RAMP[0]*TOW_SCALE,v];
  const BROKEN_CAR = rampFoot(TOW_PICKUP), REPAIR_BAY = rampFoot(TOW_DROPOFF);
  const ARENA_RAMP = { start:3290, crest:3370, height:35, north:832, south:862, run:842 };
  const NOZZLE = { side:[27,-150], end:[0,-171] };
  const FIRE_CALLS = [
    { id: 'bakery-fire', kind: 'fire', point: [2204,1260-BLOCK_EDGE+4], stop: [2260,1260-LANE],
      via: [[982,922],[982,638],[2462,638],[2462,1260-LANE],[2435,1260-LANE]],
      returnVia: [[2040,1260-LANE],[2040,620],[1000,620],[1000,940]], label: 'Потушим огонь у дома!' },
    { id: 'tree-cat', kind: 'cat', point: [-628,810], stop: [-633,850],
      via: [[578,922],[138,922],[-302,922],[-543,922],[-575,850]],
      returnVia: [[-691,850],[-760,890],[-760,1260],[-320,1260],[-320,940]], label: 'Снимем котика с дерева!' },
    { id: 'workshop-fire', kind: 'fire', point: [3036,534], stop: [3090,620-LANE],
      via: [[982,922],[982,638],[1618,638],[2498,638],[2975,638],[3023,620-LANE]], label: 'Поможем соседям потушить огонь!' },
  ];
  const BREAD_STOPS = {
    bakery:[762,528], fire:[705,842], kindergarten:[-216,828],
  };
  const PLAZA = [560, 620];
  const CROSSING = { u: 375, v: 940, north: 940-WALK_LINE, south: 940+WALK_LINE };
  const SNOWBANK = [1006, 530], PUMP = [1090, 820];
  const westRoadEnd = v => v >= 1260 ? -1252 : -1700;
  function streets() {
    let s = '';
    const ROAD = '#aab9e8', ROADN = '#635f9f', SIDE = '#e5edff';
    const eastEnd = v => v === 620 || v === 940 ? 3720 : 3300;
    for (const v of HSTREETS) s += quad(westRoadEnd(v), v - BLOCK_EDGE, eastEnd(v), v + BLOCK_EDGE, SIDE, '#8686c0');
    for (const u of VSTREETS) s += quad(u - BLOCK_EDGE, -60, u + BLOCK_EDGE, 2300, SIDE, '#8686c0');
    for (const v of HSTREETS) s += quad(westRoadEnd(v), v - ROAD_HALF, eastEnd(v), v + ROAD_HALF, ROAD, ROADN, 'data-road-axis="horizontal"');
    for (const u of VSTREETS) s += quad(u - ROAD_HALF, -60, u + ROAD_HALF, 2300, ROAD, ROADN, 'data-road-axis="vertical"');
    for (const v of HSTREETS) s += `<polyline points="${pts([P(westRoadEnd(v), v), P(eastEnd(v), v)])}" fill="none" stroke="#f4f6ff" stroke-width="3" stroke-dasharray="26 22" opacity=".6"/>`;
    for (const u of VSTREETS) s += `<polyline points="${pts([P(u, -60), P(u, 2300)])}" fill="none" stroke="#f4f6ff" stroke-width="3" stroke-dasharray="20 22" opacity=".6"/>`;
    // зебры у перекрёстков
    for (const u of VSTREETS) for (const v of HSTREETS) {
      if (u === PLAZA[0] && v === PLAZA[1]) continue;
      for (let x = u - ROAD_HALF + 6; x < u + ROAD_HALF - 8; x += 16) {
        s += quad(x, v - ROAD_HALF - 21, x + 8, v - ROAD_HALF - 3, '#f4f6ff', '#8f98cc');
      }
    }
    const { u, v } = CROSSING;
    s += quad(u - 23, v - ROAD_HALF, u + 23, v + ROAD_HALF, ROAD, ROADN);
    for (let dv = -ROAD_HALF + 4; dv < ROAD_HALF - 4; dv += 15) s += quad(u - 23, v + dv, u + 23, v + dv + 8, '#fffaf2', '#d2d7fa');
    return s;
  }
  function plaza() {
    let s = circle(PLAZA[0], PLAZA[1], 152, '#e5edff', '#8686c0') + circle(PLAZA[0], PLAZA[1], 140, '#aab9e8', '#635f9f');
    s += `<polygon fill="none" stroke="#f4f6ff" stroke-width="3" stroke-dasharray="18 16" opacity=".6" points="${pts(Array.from({ length: 48 }, (_, i) => { const t = i / 48 * Math.PI * 2; return P(PLAZA[0] + Math.cos(t) * 112, PLAZA[1] + Math.sin(t) * 112); }))}"/>`;
    s += circle(PLAZA[0], PLAZA[1], 86, '#cbd0fb', '#6e6cae') + circle(PLAZA[0], PLAZA[1], 84, '#f1eefc', '#a09bd3', 5);
    return s;
  }

  function sunlitWall(color, corners) {
    const points = pts(corners);
    return `<polygon ${paint(color)} points="${points}"/><polygon class="wall-light" fill="url(#cityArt-snowTint)" pointer-events="none" points="${points}"/>`;
  }

  // ---------- дома ----------
  function box(u0, v0, u1, v1, h, wall, roof, o = {}) {
    const vm = (v0 + v1) / 2, rh = o.flat ? 0 : (o.rh ?? 34);
    recordBuilding(u0,v0,u1,v1,h,roof,rh,rh?'side':'flat');
    const west = dark(wall, .25);
    const firestation = o.id === 'firestation';
    let s = `<g class="tap house" data-id="${o.id || 'house'}">`;
    s += `<polygon ${paint(mix(wall, '#92a9be', .28), dark(west, .6))} points="${pts([P(u0, v0), P(u0, v1), P(u0, v1, h), P(u0, v0, h)])}"/>`;
    s += sunlitWall(wall, [P(u0, v1), P(u1, v1), P(u1, v1, h), P(u0, v1, h)]);
    // окна на фасаде
    const [fx0, fy] = P(u0, v1);
    const w = u1 - u0, cols = Math.max(1, Math.floor((w - 20) / 42)), rows = Math.max(1, Math.floor((h - 18) / 40));
    const r = rng(Math.round(u0 * 7 + v0 * 3));
    const step = (w - 20) / cols;
    for (let c = 0; c < cols; c++) for (let rr = 0; rr < rows; rr++) {
      if (o.door && rr === rows - 1 && c === Math.floor(cols / 2)) continue;
      const lit = r() > .25;
      s += `<rect class="win p" style="--d:#d6e4ff;--n:${lit ? '#ffd98a' : '#456387'}" x="${f(fx0 + 10 + c * step + step / 2 - 9)}" y="${f(fy - h + 12 + rr * 40)}" width="18" height="22" rx="4"/>`;
    }
    if (firestation) s += `<g class="map-control" data-id="fire-gate" role="button" tabindex="0" aria-label="Вызвать Динь-Дона"><rect x="${f(fx0 + w / 2 - 34)}" y="${f(fy - 52)}" width="68" height="52" rx="6" fill="#4a3d70"/><g class="fire-gate">`;
    if (o.door) s += `<rect ${paint(o.doorColor || '#6c7fa2')} x="${f(fx0 + w / 2 - (o.door === 'wide' ? 34 : 11))}" y="${f(fy - (o.door === 'wide' ? 52 : 34))}" width="${o.door === 'wide' ? 68 : 22}" height="${o.door === 'wide' ? 52 : 34}" rx="${o.door === 'wide' ? 6 : 10}"/>`;
    if (o.door === 'wide') for (let i = 1; i < 5; i++) s += `<line x1="${f(fx0 + w / 2 - 32)}" x2="${f(fx0 + w / 2 + 32)}" y1="${f(fy - 52 + i * 10)}" y2="${f(fy - 52 + i * 10)}" stroke="#fff" stroke-opacity=".25" stroke-width="2"/>`;
    if (firestation) s += '</g></g>';
    // крыша
    if (rh) {
      s += `<polygon ${paint('#fff4fa', '#8a93c8')} points="${pts([P(u0, v0, h), P(u1, v0, h), P(u1, vm, h + rh), P(u0, vm, h + rh)])}"/>`;
      s += `<polygon ${paint(mix(roof, '#ffffff', .1))} points="${pts([P(u0, vm, h + rh), P(u1, vm, h + rh), P(u1, v1, h), P(u0, v1, h)])}"/>`;
      s += `<polygon ${paint(dark(roof, .2))} points="${pts([P(u0, v0, h), P(u0, v1, h), P(u0, vm, h + rh)])}"/>`;
      s += `<polyline points="${pts([P(u0, v1, h), P(u1, v1, h)])}" stroke="#fff4fa" stroke-width="5" stroke-linecap="round" fill="none" class="snowline"/>`;
      if (o.chimney) s += quad2(u1 - 40, vm - 10, u1 - 24, vm + 6, h + rh - 4, h + rh + 26, '#ac8da2');
    } else {
      s += `<polygon ${paint('#f2f5ff', '#7f89c4')} points="${pts([P(u0, v0, h), P(u1, v0, h), P(u1, v1, h), P(u0, v1, h)])}"/>`;
    }
    return s + '</g>';
  }
  function quad2(u0, v0, u1, v1, z0, z1, c) { // маленький столбик-труба
    return `<polygon ${paint(c)} points="${pts([P(u0, v1, z0), P(u1, v1, z0), P(u1, v1, z1), P(u0, v1, z1)])}"/><polygon ${paint('#fff4fa', '#8a93c8')} points="${pts([P(u0, v0, z1), P(u1, v0, z1), P(u1, v1, z1), P(u0, v1, z1)])}"/>`;
  }

  // ---------- спрайты ----------
  function fir(u, v, s = 1) {
    const [x, y] = P(u, v);
    return StoryArt.mapFir(f(x), f(y), .55 * s);
  }
  function lamp(u, v) {
    const [x, y] = P(u, v);
    return `<g class="maplamp"><circle class="glow" cx="${f(x)}" cy="${f(y - 58)}" r="44" fill="url(#gWarm)"/><rect x="${f(x - 2.5)}" y="${f(y - 58)}" width="5" height="58" rx="2.5" ${paint('#4e6685', '#283066')}/><circle cx="${f(x)}" cy="${f(y - 60)}" r="7" class="p" style="--d:#d5dcf5;--n:#ffdfa2"/><ellipse cx="${f(x)}" cy="${f(y - 66)}" rx="9" ry="4" fill="#f4f6ff"/></g>`;
  }
  // ---------- рождественские огоньки ----------
  const FAIRY_COLORS = ['#ff8a9b','#ffd76f','#86dcb4','#8fccff','#cdb0ff'];
  // Лампочки одного цвета — один контур из точек: сотни огоньков не утяжеляют карту.
  function fairyLights(points, size) {
    const dots = list => list.map(([x,y])=>`M${f(x)},${f(y)}h.01`).join('');
    const group = phase => `<g class="fairy fairy-${phase}">${FAIRY_COLORS.map((color,c)=>{
      const mine = points.filter((_,i)=>i%2===phase && i%FAIRY_COLORS.length===c);
      return mine.length ? `<path class="fairy-glow" d="${dots(mine)}" stroke="${color}" stroke-width="${f(size*2.7)}"/><path d="${dots(mine)}" stroke="${color}" stroke-width="${f(size)}"/>` : '';
    }).join('')}</g>`;
    return `<g fill="none" stroke-linecap="round" pointer-events="none">${group(0)}${group(1)}</g>`;
  }
  // Гирлянда висит между двумя соседними фонарями на одном тротуаре.
  function lampGarland(u0, u1, v) {
    const [ax,ay] = P(u0,v,0), [bx,by] = P(u1,v,0), top = 55, sag = 17;
    const at = t => [lerp(ax,bx,t), lerp(ay,by,t)-top+sag*4*t*(1-t)];
    const wire = Array.from({length:13},(_,i)=>at(i/12).map(f).join(',')).join('L');
    const count = Math.round((bx-ax)/17);
    return `<g class="lamp-garland" pointer-events="none"><path d="M${wire}" fill="none" class="wire" stroke-width="1.6"/>${
      fairyLights(Array.from({length:count-1},(_,i)=>{ const [x,y]=at((i+1)/count); return [x,y+4]; }),8.5)}</g>`;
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
    const inner = Scene.CHARS[id]({ x: 0, y: 0, hideNumber: true, ...o });
    return `<g class="sprite" data-sid="${id}" transform="translate(${f(x)},${f(y)}) scale(${flip ? -sc : sc},${sc})">${inner}</g>`;
  }
  function semyonSprite(u, v) {
    const [x, y] = P(u, v);
    const sc = .3 * PF(v);
    return `<g class="sprite" transform="translate(${f(x)},${f(y - 558 * sc)}) scale(${sc})">${Scene.CHARS.semyon({ x: 0, light: 'green', face: 'calm' })}</g>`;
  }
  function bigTree() {
    const [x, y] = P(PLAZA[0], PLAZA[1]);
    return StoryArt.mapTree(f(x), f(y), .68);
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
  function constructionSite() {
    const { tower,v,target,height,ground,blocks } = CRANE;
    const [x,y] = P(tower,v,ground), [tx,ty] = P(tower,v,height), [end] = P(target+23,v,height);
    const stripe = Array.from({length:6},(_,i)=>`M${f(x-6)},${f(y-19-i*22)}l12,-17`).join(' ');
    const material = ({ u,h,color,door,roof }, i) => {
      const [x,y] = P(u,v,ground), k = PF(v), front = dark(color,.18);
      const shape = roof
        ? `<path d="M-21,0 0,-${h} 21,0Z" fill="${color}"/><path d="M0,-${h} 8,-${h+7} 29,-7 21,0Z" fill="${mix(color,'#ecfbff',.46)}"/>
           <circle cy="-7" r="3.1" fill="#faf2d9"/>`
        : `<path d="M-19,-${h} -11,-${h+7} 27,-${h+7} 19,-${h}Z" fill="${mix(color,'#fff2d6',.4)}"/>
           <path d="M19,-${h} 27,-${h+7} 27,-7 19,0Z" fill="${front}"/><path d="M-19,-${h}H19V0H-19Z" fill="${color}"/>
           ${door ? '<path d="M-4,0v-12q4,-6 8,0V0Z" fill="#8b7098"/><path d="M-14,-19h7v8h-7zM7,-19h7v8H7z" fill="#fff1cd"/>' : '<path d="M-14,-7H13" stroke="#fff1cf" stroke-width="2" opacity=".8"/>'}`;
      return `<g class="crane-material" data-block="${i}" transform="translate(${f(x)},${f(y)}) scale(${k.toFixed(3)})">${shape}</g>`;
    };
    const workyard = quad(1000+BLOCK_EDGE,300+BLOCK_EDGE,1290,473,'#dcd6d8','#7d7793')
      + quad(1241,392,1286,442,'#bfc9df','#8581a4')
      + blocks.map(({u})=>quad(u-20,412,u+26,441,'#e5e2e8','#8e8aa9')).join('');
    return `<g class="tap map-control" data-id="construction-crane" data-state="ready" data-built="0" role="button" tabindex="0" aria-label="Строительный кран — построить домик">
      ${workyard}
      <path d="M${f(x-8)},${f(y)}V${f(ty)}h16V${f(y)}Z" fill="#f3c265" stroke="#936f65" stroke-width="1.5"/>
      <path d="${stripe}" stroke="#b37f5d" stroke-width="2" fill="none"/>
      <path d="M${f(tx-23)},${f(ty)}H${f(end)}" stroke="#9e7662" stroke-width="8" stroke-linecap="round"/>
      <path d="M${f(tx-23)},${f(ty-1)}H${f(end)}" stroke="#ffdb8d" stroke-width="5" stroke-linecap="round"/>
      <rect x="${f(tx-15)}" y="${f(ty-17)}" width="24" height="15" rx="4" fill="#ebaa70" stroke="#986c69"/>
      <rect x="${f(tx-11)}" y="${f(ty-14)}" width="11" height="8" rx="2" fill="#e1eff0"/>
      <circle class="beacon" cx="${f(tx+5)}" cy="${f(ty-21)}" r="3.5" fill="#ef8d99"/>
      ${blocks.map(material).join('')}
      <line class="crane-cable" stroke="#59617d" stroke-width="1.7"/>
      <g class="crane-hook"><path d="M0,-3v5q0,6 5,4 3,-1 2,-4" fill="none" stroke="#626986" stroke-width="2.4" stroke-linecap="round"/>
        <path class="crane-sling" d="M0,2l-13,8M0,2l13,8" fill="none" stroke="#626986" stroke-width="1.4" visibility="hidden"/></g>
      ${placeSign(1196,478,'Стройка','#9b6c66',10)}
    </g>`;
  }
  function mountCrane(svg,sayAt,sparkle,reduce) {
    const { tower,v,target,height,ground,blocks } = CRANE;
    const yard = svg.querySelector('[data-id="construction-crane"]');
    const materials = [...yard.querySelectorAll('.crane-material')];
    const cable = yard.querySelector('.crane-cable'), hook = yard.querySelector('.crane-hook'), sling = yard.querySelector('.crane-sling');
    const k = PF(v).toFixed(3), travelZ = height-22;
    let sequence = null, index = 0, elapsed = 0, built = 0;
    function moveMaterial(i,u,z) {
      const [x,y] = P(u,v,z);
      materials[i].setAttribute('transform',`translate(${f(x)},${f(y)}) scale(${k})`);
    }
    function moveHook(u,z,load) {
      const [x,y] = P(u,v,z), [,top] = P(u,v,height);
      cable.setAttribute('x1',f(x)); cable.setAttribute('x2',f(x));
      cable.setAttribute('y1',f(top)); cable.setAttribute('y2',f(y));
      hook.setAttribute('transform',`translate(${f(x)},${f(y)})`);
      sling.setAttribute('visibility',load ? 'visible' : 'hidden');
    }
    moveHook(tower+20,travelZ,false);
    function start() {
      if (sequence) return;
      built = 0;
      yard.dataset.state = 'building';
      yard.dataset.built = '0';
      sequence = [];
      let prev = [tower+20,travelZ], stack = ground;
      const leg = (u,z,seconds,load=null,release=false) => {
        const next = [u,z];
        sequence.push({ prev, next, seconds, load, release });
        prev = next;
      };
      blocks.forEach(({u,h,roof},i)=>{
        moveMaterial(i,u,ground);
        const rig = h + (roof ? 13 : 20);
        leg(u,travelZ,.52);
        leg(u,ground+rig,.78);
        leg(u,travelZ,.88,{i,rig});
        leg(target,travelZ,.87,{i,rig});
        leg(target,stack+rig,.78,{i,rig},true);
        leg(target,travelZ,.5);
        stack += h;
      });
      leg(tower+20,travelZ,.62);
      index = elapsed = 0;
      Scene.sound.click();
    }
    function tick(dt) {
      if (!sequence) return;
      const { prev,next,seconds,load,release } = sequence[index];
      elapsed += dt;
      const progress = Math.min(1,elapsed/(reduce ? .11 : seconds));
      if (!reduce || progress === 1) {
        const t = progress*progress*(3-2*progress);
        const u = lerp(prev[0],next[0],t), z = lerp(prev[1],next[1],t);
        moveHook(u,z,!!load);
        if (load) moveMaterial(load.i,u,z-load.rig);
      }
      if (progress < 1) return;
      if (release) yard.dataset.built = String(++built);
      elapsed = 0;
      if (++index === sequence.length) {
        sequence = null;
        yard.dataset.state = 'built';
        const roof = ground + blocks.reduce((sum,block)=>sum+block.h,0);
        sparkle(...P(target,v,roof),8,'#ffe8ae',36);
        Scene.sound.found();
        sayAt([target,v,roof],'Домик готов!');
      }
    }
    return { start,tick };
  }
  function crossingButton() {
    const [x, y] = P(CROSSING.u + 37, CROSSING.north);
    return `<g class="crossing-button map-control" data-id="crossing" role="button" tabindex="0" aria-label="Попросить зелёный для Пончика" data-state="idle" transform="translate(${f(x)},${f(y)})">
      <rect x="-20" y="-75" width="40" height="75" fill="transparent"/>
      <rect x="-3" y="-47" width="6" height="47" rx="3" fill="#586192"/>
      <rect x="-15" y="-73" width="30" height="34" rx="8" fill="#454578"/>
      <circle class="crossing-lamp" cy="-56" r="10" fill="#ffd46f"/>
      <g fill="#4c3b64" pointer-events="none"><ellipse cy="-54" rx="4" ry="3"/><circle cx="-4.4" cy="-58" r="1.5"/><circle cy="-61" r="1.6"/><circle cx="4.4" cy="-58" r="1.5"/></g>
    </g>`;
  }
  function roadSnow() {
    const [u, v] = SNOWBANK;
    const [x, y] = P(u + 37, v);
    return `<g class="road-snow map-control" data-id="road-snow" data-cleared="false" tabindex="0" role="button" aria-label="Сугроб на дороге">
      <g class="snow-chunk">${mound(u - 21, v + 4, 33)}</g>
      <g class="snow-chunk">${mound(u + 1, v - 4, 42)}</g>
      <g class="snow-chunk">${mound(u + 22, v + 8, 27)}</g>
      <g transform="translate(${f(x)},${f(y)})">
        <rect x="-17" y="-34" width="34" height="40" fill="transparent"/>
        <path d="M-13 0 L-4 -28 Q0 -34 4 -28 L13 0 Z" fill="#ff9a5c"/><path d="M-8 -14 H8 L10 -8 H-10 Z" fill="#fff3e1"/><rect x="-17" y="-3" width="34" height="6" rx="3" fill="#a86778"/>
      </g>
    </g>`;
  }
  function pump(u, v, interactive = false) {
    const [x, y] = P(u, v);
    if (interactive) return `<g class="fuel-pump map-control" data-id="pump" data-state="idle" tabindex="0" role="button" aria-label="Заправить ближайшую машинку" transform="translate(${f(x)},${f(y)})">
      <rect x="-24" y="-62" width="52" height="66" fill="transparent"/>
      <path class="fuel-hose-rest" d="M15 -8 C32 -9 30 -32 19 -31" fill="none" stroke="#4e4b7f" stroke-width="5" stroke-linecap="round"/>
      <rect x="-16" y="-56" width="32" height="56" rx="8" fill="#dc8397"/>
      <rect x="-11" y="-49" width="22" height="16" rx="4" fill="#4f497e"/>
      ${[-6, 0, 6].map(dx => `<circle class="fuel-light" cx="${dx}" cy="-41" r="2.4" fill="#d2ffe3"/>`).join('')}
      <path d="M0 -27 Q-13 -13 0 -12 Q13 -13 0 -27Z" fill="#fff3dd"/>
    </g>`;
    return `<g><rect x="${f(x - 12)}" y="${f(y - 44)}" width="24" height="44" rx="6" ${paint('#ed9fa2')}/><rect x="${f(x - 7)}" y="${f(y - 38)}" width="14" height="10" rx="2" class="p" style="--d:#e9f2ff;--n:#bfffe0"/></g>`;
  }
  function bench(u, v) {
    const [x, y] = P(u, v);
    return `<g><rect x="${f(x - 18)}" y="${f(y - 14)}" width="36" height="6" rx="3" ${paint('#b98a7a')}/><rect x="${f(x - 18)}" y="${f(y - 24)}" width="36" height="5" rx="2.5" ${paint('#b98a7a')}/><rect x="${f(x - 16)}" y="${f(y - 10)}" width="3" height="10" fill="#5d5a8a"/><rect x="${f(x + 13)}" y="${f(y - 10)}" width="3" height="10" fill="#5d5a8a"/></g>`;
  }
  function snowman(u, v) {
    const [x, y] = P(u, v);
    return `<g class="tap" data-id="snowman"><circle cx="${f(x)}" cy="${f(y - 14)}" r="15" ${paint('#fff4fa', '#a9b2e0')}/><circle cx="${f(x)}" cy="${f(y - 38)}" r="11" ${paint('#fff4fa', '#a9b2e0')}/><path d="M${f(x)},${f(y - 38)} l12,2 l-12,2 Z" fill="#ff9a5c"/><circle cx="${f(x - 4)}" cy="${f(y - 42)}" r="1.8" fill="#22305f"/><circle cx="${f(x + 4)}" cy="${f(y - 42)}" r="1.8" fill="#22305f"/>
      <g transform="translate(${f(x)},${f(y - 49)})"><g class="snowman-bucket"><path d="M-8 -12 H8 L6 0 H-6Z" fill="#687bd1"/><path d="M-9 -12 H9 M-7 -8 Q0 -1 7 -8" fill="none" stroke="#a9c5ff" stroke-width="2" stroke-linecap="round"/></g></g>
    </g>`;
  }

  // ---------- разные дома ----------
  const VISK = t => Math.sin(t) - K * Math.cos(t);   // >0 — эту сторону цилиндра видно
  const lerp = (a, b, t) => a + (b - a) * t;
  function winSvg(x, y, w, h, style, lit, frame = '#fffaf2') {
    const n = lit ? '#ffd98a' : '#456387';
    const cls = `class="win p" style="--d:#cfe0ff;--n:${n}" stroke="${frame}" stroke-width="1"`;
    let s;
    if (style === 'arch') s = `<path ${cls} d="M${f(x)},${f(y + h)} L${f(x)},${f(y + w / 2)} A${f(w / 2)},${f(w / 2)} 0 0 1 ${f(x + w)},${f(y + w / 2)} L${f(x + w)},${f(y + h)} Z"/>`;
    else if (style === 'round') s = `<circle ${cls} cx="${f(x + w / 2)}" cy="${f(y + h / 2)}" r="${f(Math.min(w, h) / 2)}"/>`;
    else s = `<rect ${cls} x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" rx="3"/>`;
    s += `<line x1="${f(x + w / 2)}" y1="${f(y + 2)}" x2="${f(x + w / 2)}" y2="${f(y + h - 1)}" stroke="${frame}" stroke-width="1.8" opacity=".85"/>`;
    if (style !== 'round') s += `<line x1="${f(x + 1)}" y1="${f(y + h * .55)}" x2="${f(x + w - 1)}" y2="${f(y + h * .55)}" stroke="${frame}" stroke-width="1.8" opacity=".85"/>`;
    s += `<rect x="${f(x - 3)}" y="${f(y + h - 1)}" width="${f(w + 6)}" height="4" rx="2" fill="#fff4fa"/>`;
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
      s += `<path ${paint(o.doorColor || '#7480a7')} d="M${f(dx - d)},${f(yb)} L${f(dx - d)},${f(yb - 26 * k)} A${f(d)},${f(d)} 0 0 1 ${f(dx + d)},${f(yb - 26 * k)} L${f(dx + d)},${f(yb)} Z"/>`;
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
    recordBuilding(u0,v0,u1,v1,h,roof,rh,'front');
    const um = (u0 + u1) / 2;
    let s = `<g class="tap house" data-id="${o.id || 'house'}">`;
    s += `<polygon ${paint(mix(wall, '#92a9be', .3), dark(wall, .72))} points="${pts([P(u0, v0), P(u0, v1), P(u0, v1, h), P(u0, v0, h)])}"/>`;
    s += sunlitWall(wall, [P(u0, v1), P(u1, v1), P(u1, v1, h), P(um, v1, h + rh), P(u0, v1, h)]);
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
    s += `<polygon ${paint('#f1eefc', '#a3abdc')} points="${pts([sp(.38, v0, -1), sp(.38, v1, -1), sp(1, v1, -1), sp(1, v0, -1)])}"/>`;
    s += `<polygon ${paint('#e7ecff', '#8890c8')} points="${pts([sp(.45, v0, 1), sp(.45, v1, 1), sp(1, v1, 1), sp(1, v0, 1)])}"/>`;
    // белая окантовка фронтона
    s += `<polyline points="${pts([P(u0 - 4, v1, h - 2), P(um, v1, h + rh + 3), P(u1 + 4, v1, h - 2)])}" fill="none" stroke="${o.trim || '#fff4fa'}" stroke-width="${o.icing ? 7 : 4}" stroke-linejoin="round" ${o.icing ? 'stroke-dasharray="1 9" stroke-linecap="round"' : ''}/>`;
    if (o.icing) s += `<polyline points="${pts([P(u0 - 4, v1, h - 2), P(um, v1, h + rh + 3), P(u1 + 4, v1, h - 2)])}" fill="none" stroke="#fff" stroke-width="3"/>`;
    if (o.candy) { const r = rng(u0 | 0); for (let i = 0; i < 9; i++) { const [cx, cy] = P(lerp(u0 + 8, u1 - 8, r()), v1, lerp(6, h - 6, r())); s += `<circle cx="${f(cx)}" cy="${f(cy)}" r="3.4" fill="${['#ed9fa2', '#8fd0ff', '#ffe58a', '#b9a8ff'][i % 4]}"/>`; } }
    if (o.chimney !== false) { const [cx, cy] = P(lerp(um, u1, .5), lerp(v0, v1, .35), h + rh * .5); s += smokeAt(cx + 6, cy - 30) + `<rect x="${f(cx)}" y="${f(cy - 30)}" width="13" height="30" ${paint(dark(roof, .1))}/><rect x="${f(cx - 2)}" y="${f(cy - 33)}" width="17" height="6" rx="3" fill="#fff4fa"/>`; }
    return s + '</g>';
  }
  // высокий узкий дом
  function town(u0, v0, u1, v1, h, wall, roof, o = {}) { return gableV(u0, v0, u1, v1, h, 64, wall, roof, { style: 'arch', rows: 3, ...o }); }
  // магазин с полосатым навесом
  function shop(u0, v0, u1, v1, h, wall, awning, label, o = {}) {
    recordBuilding(u0,v0,u1,v1,h,awning);
    let s = `<g class="tap house" data-id="${o.id || 'shop'}">`;
    s += `<polygon ${paint(mix(wall, '#92a9be', .3), dark(wall, .72))} points="${pts([P(u0, v0), P(u0, v1), P(u0, v1, h), P(u0, v0, h)])}"/>`;
    s += sunlitWall(wall, [P(u0, v1), P(u1, v1), P(u1, v1, h), P(u0, v1, h)]);
    s += `<polygon ${paint('#f2f5ff', '#7f89c4')} points="${pts([P(u0, v0, h), P(u1, v0, h), P(u1, v1, h), P(u0, v1, h)])}"/>`;
    s += `<polygon fill="#e5edff" points="${pts([P(u0 + 6, v0 + 6, h + 4), P(u1 - 6, v0 + 6, h + 4), P(u1 - 6, v1 - 6, h + 4), P(u0 + 6, v1 - 6, h + 4)])}" opacity=".7"/>`;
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
        <circle cx="${f(at(.48))}" cy="${f(cy - 10 * u)}" r="${f(10 * u)}" fill="#ed9fa2"/><path d="M${f(at(.48) - 10 * u)},${f(cy - 10 * u)} h${f(20 * u)}" stroke="#fff" stroke-width="${f(3 * u)}"/>
        <rect x="${f(at(.75) - 14 * u)}" y="${f(cy - 14 * u)}" width="${f(28 * u)}" height="${f(9 * u)}" rx="${f(4 * u)}" fill="#4f86f7"/><circle cx="${f(at(.75) - 8 * u)}" cy="${f(cy - 4 * u)}" r="${f(3.5 * u)}" fill="#2b2f63"/><circle cx="${f(at(.75) + 8 * u)}" cy="${f(cy - 4 * u)}" r="${f(3.5 * u)}" fill="#2b2f63"/>`,
      'Цветы': () => [.2, .45, .7].map((t, i) => `<path d="M${f(at(t) - 8 * u)},${f(cy - 12 * u)} h${f(16 * u)} l${f(-3 * u)},${f(12 * u)} h${f(-10 * u)} Z" fill="#ee9b76"/><line x1="${f(at(t))}" y1="${f(cy - 12 * u)}" x2="${f(at(t))}" y2="${f(cy - 24 * u)}" stroke="#4fb08f" stroke-width="2"/>${[0, 72, 144, 216, 288].map(a => `<circle cx="${f(at(t) + Math.cos(a / 57.3) * 5 * u)}" cy="${f(cy - 27 * u + Math.sin(a / 57.3) * 5 * u)}" r="${f(3.5 * u)}" fill="${['#ff6b7d', '#ffd27a', '#b9a8ff'][i]}"/>`).join('')}<circle cx="${f(at(t))}" cy="${f(cy - 27 * u)}" r="${f(2.5 * u)}" fill="#fffbe0"/>`).join(''),
      'Почта': () => `<rect x="${f(at(.15))}" y="${f(cy - 16 * u)}" width="${f(24 * u)}" height="${f(16 * u)}" fill="#fffaf2" stroke="#8fa0e0"/><path d="M${f(at(.15))},${f(cy - 16 * u)} l${f(12 * u)},${f(9 * u)} l${f(12 * u)},${f(-9 * u)}" fill="none" stroke="#8fa0e0"/>
        <rect x="${f(at(.45))}" y="${f(cy - 22 * u)}" width="${f(26 * u)}" height="${f(22 * u)}" fill="#d9b48a"/><path d="M${f(at(.45) + 13 * u)},${f(cy - 22 * u)} v${f(22 * u)}" stroke="#a97a55" stroke-width="2"/>
        <rect x="${f(at(.75) - 5 * u)}" y="${f(cy - 26 * u)}" width="${f(14 * u)}" height="${f(26 * u)}" rx="${f(5 * u)}" fill="#4f86f7"/><rect x="${f(at(.75) - 2 * u)}" y="${f(cy - 20 * u)}" width="${f(8 * u)}" height="${f(2 * u)}" fill="#fff"/>`,
      'Кафе': () => [.2, .45].map(t => `<path d="M${f(at(t) - 8 * u)},${f(cy - 14 * u)} h${f(16 * u)} l${f(-2 * u)},${f(12 * u)} h${f(-12 * u)} Z" fill="#fffaf2"/><path d="M${f(at(t) + 8 * u)},${f(cy - 11 * u)} q${f(6 * u)},${f(2 * u)} 0,${f(7 * u)}" stroke="#fffaf2" stroke-width="2" fill="none"/><path d="M${f(at(t) - 3 * u)},${f(cy - 18 * u)} q${f(3 * u)},${f(-5 * u)} 0,${f(-9 * u)}" stroke="#fff" stroke-width="2" fill="none" opacity=".8"/>`).join('') + `<path d="M${f(at(.75) - 12 * u)},${f(cy - 2 * u)} L${f(at(.75))},${f(cy - 22 * u)} L${f(at(.75) + 12 * u)},${f(cy - 2 * u)} Z" fill="#ffd6a0"/><circle cx="${f(at(.75))}" cy="${f(cy - 22 * u)}" r="${f(3 * u)}" fill="#ff6b7d"/>`,
      'Тёплый бак': () => `<rect x="${f(at(.2) - 8 * u)}" y="${f(cy - 20 * u)}" width="${f(16 * u)}" height="${f(20 * u)}" rx="${f(4 * u)}" fill="#ed9fa2"/><rect x="${f(at(.5) - 9 * u)}" y="${f(cy - 14 * u)}" width="${f(18 * u)}" height="${f(14 * u)}" rx="2" fill="#419fae"/><path d="M${f(at(.5) - 5 * u)},${f(cy - 18 * u)} q${f(3 * u)},${f(-5 * u)} 0,${f(-9 * u)}" stroke="#fff" stroke-width="2" fill="none"/>`,
    };
    s += (show[label] || show['Кафе'])();
    s += `<rect ${paint('#7480a7')} x="${f(x0 + w - 34 * k)}" y="${f(yb - 40 * k)}" width="${f(22 * k)}" height="${f(40 * k)}" rx="${f(5 * k)}"/>`;
    // навес
    const n = Math.max(4, Math.round((u1 - u0) / 22)), zA = h - 8, zB = h - 20, dv = 16;
    for (let i = 0; i < n; i++) {
      const a = lerp(u0 - 4, u1 + 4, i / n), b = lerp(u0 - 4, u1 + 4, (i + 1) / n);
      s += `<polygon ${paint(i % 2 ? '#fffaf2' : awning)} points="${pts([P(a, v1, zA), P(b, v1, zA), P(b, v1 + dv, zB), P(a, v1 + dv, zB)])}"/>`;
      const [sx, sy] = P((a + b) / 2, v1 + dv, zB);
      s += `<circle cx="${f(sx)}" cy="${f(sy)}" r="${f((b - a) / 2 + 1)}" ${paint(i % 2 ? '#fffaf2' : awning)}/>`;
    }
    // вывеска
    const [lx, ly] = P((u0 + u1) / 2, v1, h + 2), signWidth = Math.max(92, label.length * 9 + 20);
    s += `<rect x="${f(lx - signWidth / 2)}" y="${f(ly - 22)}" width="${signWidth}" height="24" rx="12" fill="#fffdf8"/><text x="${f(lx)}" y="${f(ly - 5)}" text-anchor="middle" font-size="15" font-weight="800" fill="${dark(awning, .25)}">${label}</text>`;
    return s + '</g>';
  }
  // сказочная башенка: цилиндр и конус
  function tower(cu, cv, r, h, wall, roof, o = {}) {
    const N = 28, H = o.cone ?? r * 1.7;
    const ringPoint = (i,z,radius=r) => {
      const a = i/N*2*Math.PI;
      return [cu+Math.cos(a)*radius,cv+Math.sin(a)*radius,z];
    };
    const faces = Array.from({length:N},(_,i)=>[
      [ringPoint(i,0),ringPoint(i+1,0),ringPoint(i+1,h),ringPoint(i,h)],
      [[cu,cv,h+H],ringPoint(i,h,r*1.18),ringPoint(i+1,h,r*1.18)],
    ]).flat();
    mapBuildings.push({u0:cu-r,v0:cv-r,u1:cu+r,v1:cv+r,color:roof,faces});
    let s = `<g class="tap house" data-id="${o.id || 'tower'}">`;
    const ring = z => Array.from({ length: N }, (_, i) => { const t = i / N * Math.PI * 2; return [t, P(cu + Math.cos(t) * r, cv + Math.sin(t) * r, z)]; });
    const bot = ring(0), top = ring(h);
    for (let i = 0; i < N; i++) {
      const t = (i + .5) / N * Math.PI * 2, vis = VISK(t);
      if (vis <= 0) continue;
      const j = (i + 1) % N;
      s += `<polygon ${paint(mix(wall, '#6d8dae', Math.max(0, .45 - vis * .4)))} points="${pts([bot[i][1], bot[j][1], top[j][1], top[i][1]])}" stroke-width=".6" stroke="${mix(wall, '#6d8dae', .2)}"/>`;
    }
    // окна и дверь — на самой видной стороне
    const tf = Math.PI / 2 + Math.atan(K);
    for (const [z, st] of [[h * .72, 'arch'], [h * .4, 'round']]) { const [wx, wy] = P(cu + Math.cos(tf) * r, cv + Math.sin(tf) * r, z); s += winSvg(wx - 9, wy - 12, 18, 24, st, true, o.frame); }
    const [dx, dy] = P(cu + Math.cos(tf) * r, cv + Math.sin(tf) * r, 0);
    s += `<path ${paint('#7480a7')} d="M${f(dx - 10)},${f(dy)} L${f(dx - 10)},${f(dy - 22)} A10,10 0 0 1 ${f(dx + 10)},${f(dy - 22)} L${f(dx + 10)},${f(dy)} Z"/>`;
    // крыша-конус
    const eave = Array.from({ length: N }, (_, i) => { const t = i / N * Math.PI * 2; return [t, P(cu + Math.cos(t) * r * 1.18, cv + Math.sin(t) * r * 1.18, h)]; });
    const apex = P(cu, cv, h + H);
    const tris = eave.map((e, i) => ({ vis: VISK((i + .5) / N * Math.PI * 2), a: e[1], b: eave[(i + 1) % N][1] })).sort((x, y) => x.vis - y.vis);
    for (const tr of tris) s += `<polygon ${paint(mix(roof, tr.vis > 0 ? '#ffffff' : '#526486', Math.abs(tr.vis) * .25))} points="${pts([apex, tr.a, tr.b])}"/>`;
    s += `<polygon fill="#f1eefc" opacity=".9" points="${pts([apex, ...Array.from({ length: 9 }, (_, k) => { const t = tf - 1.2 + k * .3; return P(cu + Math.cos(t) * r * .55, cv + Math.sin(t) * r * .55, h + H * .5); })])}"/>`;
    s += `<line x1="${f(apex[0])}" y1="${f(apex[1])}" x2="${f(apex[0])}" y2="${f(apex[1] - 22)}" stroke="#4e6685" stroke-width="2.5"/><path class="flag" d="M${f(apex[0])},${f(apex[1] - 22)} l18,5 l-18,6 Z" fill="${o.flag || '#ff6b7d'}"/>`;
    return s + '</g>';
  }
  // газоны-кварталы чуть приподняты
  function lawns() {
    const edges = [-1700, ...VSTREETS, 3300];
    const U = edges.slice(0, -1).map((u, i) => [u + (i ? BLOCK_EDGE : 0), edges[i + 1] - (i < edges.length - 2 ? BLOCK_EDGE : 0)]);
    const rows = [-60,...HSTREETS,1900,2300];
    const V = rows.slice(0,-1).map((v,i)=>[v+(i?BLOCK_EDGE:0),rows[i+1]-(i<rows.length-2?BLOCK_EDGE:0)]);
    let s = '';
    for (const [v0, v1] of V) for (const [u0, u1] of U) {
      s += `<polygon ${paint('#cbd0fb', '#6e6cae')} points="${pts([P(u0, v1), P(u1, v1), P(u1, v1, 6), P(u0, v1, 6)])}"/>`;
      s += `<polygon ${paint('#cedfec', '#8686c0')} points="${pts([P(u0, v0), P(u0, v1), P(u0, v1, 6), P(u0, v0, 6)])}"/>`;
      s += `<polygon ${paint('#f1eefc', '#a09bd3')} points="${pts([P(u0, v0, 6), P(u1, v0, 6), P(u1, v1, 6), P(u0, v1, 6)])}"/>`;
    }
    return s;
  }
  function roundTree(u, v, s = 1) {
    const [x, y] = P(u, v);
    const c = (dx, dy, r) => `<circle cx="${f(x + dx * s)}" cy="${f(y + dy * s)}" r="${f(r * s)}" ${paint('#eef2ff', '#8e98d2')}/>`;
    const sh = (dx, dy, r) => `<circle cx="${f(x + dx * s)}" cy="${f(y + dy * s)}" r="${f(r * s)}" ${paint('#c9d3f5', '#6d78b8')}/>`;
    let lights = '';
    const r = rng(Math.round(u * 3 + v));
    for (let i = 0; i < 7; i++) lights += `<circle class="nightdot" cx="${f(x + (r() * 2 - 1) * 20 * s)}" cy="${f(y - (34 + r() * 30) * s)}" r="2.6" fill="${['#ffd27a', '#ff8db9', '#9fd8ff'][i % 3]}"/>`;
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
    return `<g><path d="M${f(x)},${f(y)} L${f(x + 10)},${f(y - 46)} L${f(x + 16)},${f(y - 46)} L${f(x + 6)},${f(y)} Z" fill="#8fa0e0"/><path d="M${f(x + 13)},${f(y - 44)} Q${f(x + 40)},${f(y - 30)} ${f(x + 60)},${f(y - 4)}" stroke="#ed9fa2" stroke-width="7" fill="none" stroke-linecap="round"/></g>`;
  }
  function placeSign(u, v, label, color = '#56649a', z = 0) {
    const [x,y] = P(u,v,z), k = PF(v), w = Math.max(100, label.length * 10) * k;
    return `<g pointer-events="none"><rect x="${f(x-w/2)}" y="${f(y-29*k)}" width="${f(w)}" height="${f(26*k)}" rx="${f(9*k)}" fill="#fff7e6"/><text x="${f(x)}" y="${f(y-11*k)}" text-anchor="middle" font-size="${f(16*k)}" font-weight="800" fill="${color}">${label}</text></g>`;
  }
  function parking(u0, v0, count, medical = false, depth=66, width=count*90+16) {
    let s = quad(u0, v0, u0+width, v0+depth, '#becce3', '#5b659b', 'data-parking="lot"');
    const space = (width-16)/count;
    for (let i=0;i<=count;i++) s += `<polyline points="${pts([P(u0+8+i*space,v0+4),P(u0+8+i*space,v0+depth-4)])}" stroke="#fff8e9" stroke-width="3" fill="none"/>`;
    const [x,y]=P(u0+25,v0+20);
    s += `<text x="${f(x)}" y="${f(y)}" font-size="18" font-weight="800" fill="#4c5c8f">P</text>`;
    if (!medical) for (let i=0;i<count-1;i++) {
      const v = v0+depth/2, [x,y]=P(u0+8+(i+.5)*space,v), k=PF(v);
      s += `<g transform="translate(${f(x)},${f(y)}) scale(${f(k*.22)})" pointer-events="none">${Scene.CHARS[['fara','papa','ryzhik'][i%3]]({x:0,y:0,hideNumber:true})}</g>`;
    }
    return s;
  }
  function parkingBay(bay) {
    const {street,side,u0,u1,depth,slots=[]} = bay;
    const curb = street+side*BLOCK_EDGE, end = curb+side*depth;
    const near = Math.min(curb,end), far = Math.max(curb,end);
    const edge = street+side*ROAD_HALF;
    let s = quad(u0,Math.min(edge,curb),u1,Math.max(edge,curb),'#d0d8e8','#747da4');
    s += quad(u0,near,u1,far,'#becce3','#5b659b','data-parking="bay"');
    for (const u of [u0+4,...slots,u1-4]) {
      s += `<polyline points="${pts([P(u,near+4),P(u,far-4)])}" stroke="#fff8e9" stroke-width="2.5" fill="none"/>`;
    }
    return s;
  }
  function hospital() {
    const garage = GARAGES.ambulance;
    let s = box(1680,garage.back,1960,garage.front,108,'#fff5e3','#72b7c8',{flat:true,id:'hospital'});
    s = s.replace('class="tap house" data-id="hospital"', 'class="tap house map-control" data-id="hospital" tabindex="0" role="button" aria-label="Больница — вызвать скорую"');
    const [x,y]=P(1820,garage.front,132);
    s += `<g pointer-events="none" transform="translate(${f(x)},${f(y)})"><rect x="-28" y="-29" width="56" height="52" rx="10" fill="#e6f4f1"/><path d="M-7,-20 H7 V-7 H20 V7 H7 V20 H-7 V7 H-20 V-7 H-7Z" fill="#389c9e"/></g>`;
    return garageApron(garage)+s+garageDoors(garage,'Скорая','#67a9b5')+placeSign(1820,garage.front,'Больница','#367b89',82);
  }
  function supermarket() {
    return shop(-690,365,-390,490,93,'#fff0c2','#60ad97','Супермаркет',{id:'supermarket'});
  }
  function towWorkshop() {
    let s = box(-1588,365,-1272,492,100,'#b8d9d4','#669ca4',{flat:true,id:'tow-building'});
    s = s.replaceAll('class="tap house"','class="house"').replace(' data-id="tow-building"','');
    const [x,y]=P(-1588,492),k=PF(492);
    s += `<g pointer-events="none" transform="translate(${f(x)},${f(y)}) scale(${k.toFixed(3)})">
      <rect x="22" y="-63" width="162" height="63" rx="8" fill="#4c526c"/>
      <g class="service-door"><rect x="25" y="-61" width="156" height="61" rx="6" fill="#79aeb0"/>
      ${[1,2,3,4].map(n=>`<path d="M29,${-61+n*12}h148" stroke="#e9f4e7" stroke-width="2" opacity=".65"/>`).join('')}</g>
      <rect x="210" y="-58" width="71" height="48" rx="7" fill="url(#gWin)"/>
      <path d="M-10,-9L-17,-16L-22,-12L-17,-4L-8,0L17,25L25,17L0,-8Z" transform="translate(160,-120)" fill="#f2d59b" stroke="#66818e" stroke-width="3" stroke-linejoin="round"/>
      ${[0,1,2,3].map(i=>`<rect class="repair-light" x="${212+i*17}" y="-78" width="12" height="9" rx="3" fill="#658195"/>`).join('')}</g>`;
    s += placeSign(-1430,492,'Автомастерская','#517985',82);
    return `<g class="tap map-control tow-workshop" data-id="tow-workshop" data-state="waiting" role="button" tabindex="0" aria-label="Автомастерская — вызвать эвакуатор">${s}</g>`;
  }
  function recoveryCar(repaired = false) {
    const point=repaired?REPAIR_BAY:BROKEN_CAR,[x,y]=P(...point),k=RECOVERY_SCALE*PF(point[1]);
    const cue = repaired ? '' : `<g class="breakdown-cue">
      <path d="M59,-91L93,-124L101,-106" stroke="#9caebb" stroke-width="8" fill="none" stroke-linecap="round"/>
      <path d="M-192,5L-160,-47L-128,5Z" fill="#fff0c2" stroke="#dd8974" stroke-width="7" stroke-linejoin="round"/><path d="M-160,-29V-13" stroke="#8a6272" stroke-width="5" stroke-linecap="round"/><circle cx="-160" cy="-3" r="3" fill="#8a6272"/>
      <g class="breakdown-smoke" fill="#d4d9e7" opacity=".7"><circle cx="93" cy="-141" r="10"/><circle cx="108" cy="-163" r="13"/><circle cx="93" cy="-187" r="16"/></g></g>`;
    return `<g class="tap map-control ${repaired?'fixed-car':'broken-car'}" data-id="${repaired?'fixed-car':'broken-car'}" data-state="${repaired?'waiting':'broken'}" role="button" tabindex="0" aria-label="${repaired?'Починенная машинка — новый вызов':'Сломанная машинка — вызвать эвакуатор'}" ${repaired?'hidden':''} transform="translate(${f(x)},${f(y)}) scale(${k.toFixed(3)})">
      <rect x="-190" y="-200" width="350" height="225" fill="transparent"/>
      <g class="recovery-body">${Scene.CHARS.fara({x:0,y:0,face:repaired?'happy':'sad',hideNumber:true}).replaceAll('data-id="fara"','')}</g>${cue}</g>`;
  }
  function serviceStation(kind) {
    const fire = kind === 'fire';
    const garage = GARAGES[kind];
    const {left:u0,back,right:u1,front,height} = fire
      ? { left:664, back:garage.back, right:924, front:garage.front, height:104 } : POLICE_ROOF;
    const id = fire ? 'firestation' : 'police-station';
    const label = fire ? 'Пожарная часть' : 'Полиция';
    const color = fire ? '#b95162' : '#446caa';
    let s = box(u0, back, u1, front, height, fire ? '#f5b2b4' : '#bcd6ed', fire ? '#cf6b7b' : '#587db3', { flat: true, id: kind+'-building' });
    if (!fire) s += policeHelipad();
    // Doors and signs use the same projected facade as the building.
    const [x,y] = P(u0,front), k = PF(front);
    const badge = fire
      ? '<path d="M0,-18C-15,-5 -18,7 -9,14C0,22 17,13 13,1C10,6 7,7 6,4C5,-5 1,-9 0,-18Z" fill="#e07a59"/><path d="M0,1C-7,8 -5,14 1,14C7,14 8,8 0,1Z" fill="#ffe6a1"/>'
      : '<path d="M0,-17L16,-10V3Q15,14 0,21Q-15,14 -16,3V-10Z" fill="#557cb1"/><path d="M0,-7L3,0 10,1 5,6 6,13 0,10 -6,13 -5,6 -10,1 -3,0Z" fill="#ffe2a0"/>';
    s += `<g pointer-events="none" transform="translate(${f(x)},${f(y)}) scale(${k.toFixed(3)})">
      <g transform="translate(${(u1-u0)/2},-123)"><rect x="-24" y="-23" width="48" height="48" rx="12" fill="#fff3d9"/>${badge}</g></g>`;
    s += placeSign((u0+u1)/2,front,label,color,88);
    s = `<g class="tap map-control service-station" data-id="${id}" role="button" tabindex="0" aria-label="${label} — отправить машину">${s.replaceAll('class="tap house"', 'class="house"').replaceAll(` data-id="${kind}-building"`, '')}</g>`;
    return garageApron(garage)+s+garageDoors(garage,fire?'Пожарная':'Полиция',fire?'#e7828b':'#6d91bc');
  }
  function garageApron({ front,street,width,bays }) {
    return bays.map(([u])=>quad(u-width/2,front,u+width/2,street-ROAD_HALF,'#c8d4e9','#8390b7')).join('');
  }
  function garageDoors({ front,width,bays },label,color) {
    return bays.map(([u,id,kind],i)=>{
      const [x,y] = P(u,front), w = width*PF(front), h = 79*PF(front);
      const name = kind === 'minibus' ? 'Полицейский микроавтобус' : label;
      return `<g class="tap map-control garage-bay" data-garage-bay="${id}" data-id="${id}" role="button" tabindex="0" aria-label="${name}, ворота номер ${i+1} — отправить машину">
        <defs><clipPath id="garage-view-${id}"><rect x="${f(x-w/2)}" y="${f(y-h)}" width="${f(w)}" height="${f(h)}" rx="5"/></clipPath></defs>
        <rect x="${f(x-w/2)}" y="${f(y-h)}" width="${f(w)}" height="${f(h)}" rx="5" fill="#4a4b70"/>
        <g clip-path="url(#garage-view-${id})" pointer-events="none"><g class="garage-view" visibility="hidden"></g></g>
        <g transform="translate(${f(x)},${f(y)})">
          <g class="service-door">
            <rect x="${f(-w/2)}" y="${f(-h)}" width="${f(w)}" height="${f(h)}" rx="5" fill="${color}" stroke="#626b93" stroke-width="1.5"/>
            ${[1,2,3,4].map(n=>`<path d="M${f(-w/2+5)},${f(-h+n*h/5)}h${f(w-10)}" stroke="#fff2dd" stroke-width="1.8" opacity=".55"/>`).join('')}
            <rect x="-5" y="-10" width="10" height="2.5" rx="1" fill="#fff4dd"/>
          </g>
          <circle cy="${f(-h-11)}" r="7" fill="#fff1cd"/>
          <text y="${f(-h-8)}" text-anchor="middle" font-size="10" font-weight="800" fill="#55557f">${i+1}</text>
        </g>
      </g>`;
    }).join('');
  }
  function policeHelipad() {
    const [u,v,z] = HELIPAD;
    const marking = path => pts(path.map(([du,dv])=>P(u+du,v+dv,z+1)));
    return `<g class="police-helipad" pointer-events="none">
      ${circle(u,v,HELIPAD_RADIUS,'#54688e','#f9e3ad',z+1)}
      <path d="M${marking([[-14,-24],[-14,24]])} M${marking([[14,-24],[14,24]])} M${marking([[-14,0],[14,0]])}"
        fill="none" stroke="#fff1cd" stroke-width="3.2" stroke-linecap="round"/>
      ${[-39,39].flatMap(du=>[-20,20].map(dv=>circle(u+du,v+dv,3,'#ffdea2','#a78966',z+2))).join('')}
    </g>`;
  }
  function mountPoliceHelicopter(svg, sayAt, reduce) {
    const layer = svg.querySelector('.police-air');
    const [homeU,homeV,roofZ] = HELIPAD;
    const [x,y] = P(...HELIPAD), k = PF(homeV);
    layer.innerHTML = `<ellipse class="helicopter-shadow" cx="${f(x)}" cy="${f(y)}" rx="${f(34*k)}" ry="${f(6*k)}" fill="#333858" opacity=".24" pointer-events="none"/>
      <g class="tap map-control" data-id="police-helicopter" data-state="parked" role="button" tabindex="0" aria-label="Полицейский вертолёт — взлететь">
        <rect x="-78" y="-62" width="147" height="70" rx="14" fill="transparent"/>
        <g stroke="#4c5378" stroke-linejoin="round" stroke-linecap="round">
          <path d="M-25,-17l-4,14m33,-14 5,14M-39,-8q0,7 6,7h49" fill="none" stroke="#93a2c2" stroke-width="3.5"/>
          <path d="M-30,-35l-32,-9-5,-13-8,1 3,21 39,12" fill="#7295c8" stroke-width="2"/>
          <path d="M-8,-43v-9" stroke-width="3"/>
          <path d="M-32,-39q7,-12 27,-12 20,0 30,16 7,7 4,14-6,9-32,9h-18q-15,-2-15,-14v-5q0,-5 4,-8Z" fill="#6c94cf" stroke-width="2"/>
          <path d="M0,-45q16,1 22,16H0ZM-19,-43q5,-3 14,-2v16h-19v-8Z" fill="#dbeafa" stroke-width="1.5"/>
          <path d="M-30,-24h55" stroke="#f4e3bf" stroke-width="2.4"/>
          <path d="M18,-25h5" stroke="#fff0b0" stroke-width="3"/>
          <g class="helicopter-rotor" transform="translate(-8,-53)">
            <path d="M-56,0H56M-20,-6L20,6" stroke-width="2.7"/>
            <circle r="3.5" fill="#f3d9a8" stroke-width="1.5"/>
          </g>
          <g class="helicopter-tail-rotor" transform="translate(-70,-43)">
            <path d="M-6,-6L6,6M-6,6L6,-6" stroke-width="1.8"/>
            <circle r="2" fill="#ffdfa7"/>
          </g>
        </g>
      </g>`;
    const craft = layer.querySelector('[data-id="police-helicopter"]');
    const rotor = craft.querySelector('.helicopter-rotor'), tailRotor = craft.querySelector('.helicopter-tail-rotor');
    const shadow = layer.querySelector('.helicopter-shadow');
    let flight = null;
    function place(u,v,lift) {
      const [x,y] = P(u,v,roofZ+lift);
      craft.setAttribute('transform',`translate(${f(x)},${f(y)}) scale(${PF(v).toFixed(3)})`);
    }
    place(homeU,homeV,0);
    function launch() {
      if (flight !== null) return;
      Scene.sound.click();
      craft.dataset.state = 'airborne';
      flight = 0;
      sayAt(HELIPAD,'Вертолёт взлетает!');
    }
    function tick(dt) {
      if (flight === null) return;
      flight += dt;
      if (flight >= (reduce ? .8 : 7)) {
        flight = null;
        craft.dataset.state = 'parked';
        place(homeU,homeV,0);
        shadow.setAttribute('opacity','.24');
        rotor.setAttribute('transform','translate(-8,-53)');
        tailRotor.setAttribute('transform','translate(-70,-43)');
        sayAt(HELIPAD,'Вертолёт на площадке!');
        return;
      }
      if (reduce) return;
      const lift = 171*Math.sin(Math.PI * flight/7)**2;
      const orbit = Math.max(0,Math.min(1,(flight-1.6)/3.8))*2*Math.PI;
      place(homeU+135*Math.sin(orbit),homeV-52*(1-Math.cos(orbit)),lift);
      const turn = flight*920;
      rotor.setAttribute('transform',`translate(-8,-53) scale(${f(Math.cos(turn*Math.PI/180))},1)`);
      tailRotor.setAttribute('transform',`translate(-70,-43) rotate(${f(turn)})`);
      shadow.setAttribute('opacity',f(Math.max(0,.24-lift/320)));
    }
    return { launch, tick };
  }
  function accidentSite() {
    const apron = quad(1298,421,1540,620-ROAD_HALF,'#c7cfe5','#858aae')
      + [ACCIDENT.policeBay,ACCIDENT.ambulanceBay].map(([u])=>quad(u-29,551,u+29,620-ROAD_HALF,'#c7cfe5','#858aae')).join('');
    const car = (id,u,v,flip) => {
      const [x,y] = P(u,v), k = .24*PF(v);
      const art = Scene.CHARS[id]({x:0,y:0,face:'sad',hideNumber:true}).replaceAll(`data-id="${id}"`,'');
      return `<g transform="translate(${f(x)},${f(y)}) scale(${flip?-k:k},${k})">${art}</g>`;
    };
    const cones = [[1382,520],[1469,523],[1425,544]].map(([u,v])=>{
      const [x,y] = P(u,v);
      return `<g transform="translate(${f(x)},${f(y)})"><ellipse rx="9" ry="3" fill="#736782" opacity=".4"/>
        <path d="M-6,0l4,-14h4l4,14Z" fill="#e99463" stroke="#966e70" stroke-width="1.2"/><path d="M-4,-6h8" stroke="#fff1d3" stroke-width="2.6"/></g>`;
    }).join('');
    const [x,y] = P(...ACCIDENT.point);
    add(420,apron);
    add(ACCIDENT.point[1],`<g class="tap map-control accident-site" data-id="accident" data-state="ready" role="button" tabindex="0" aria-label="Авария — вызвать полицию и скорую">
      <g class="accident-wrecks">${car('fara',1457,485,true)}${car('bip',1391,492,false)}${cones}</g>
      <g class="accident-sign" transform="translate(${f(x)},${f(y)})">
        <path d="M0,0V-18" stroke="#786489" stroke-width="3"/>
        <rect x="-60" y="-45" width="120" height="35" rx="12" fill="#fff3db" stroke="#ad807d" stroke-width="1.5"/>
        <path class="accident-alert" d="M-43,-37l11,18h-22Z" fill="#f3bf80" stroke="#a8757e" stroke-width="1.2" stroke-linejoin="round"/>
        <path class="accident-alert" d="M-43,-31v4m0,3v.2" stroke="#845969" stroke-width="2" stroke-linecap="round"/>
        <path class="accident-check" d="M-53,-28l5,5 9,-10" fill="none" stroke="#5d947f" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>
        <text x="11" y="-23" text-anchor="middle" font-size="12" font-weight="800" fill="#744f6e">Авария</text>
      </g></g>`);
  }
  function rescueSite(call) {
    const [u,v] = call.point, [x,y] = P(u,v), k = PF(v);
    const cat = `<g class="rescue-cat"><path d="M12,-2Q29,-16 24,-25" fill="none" stroke="#c88763" stroke-width="6" stroke-linecap="round"/>
      <ellipse cy="-7" rx="13" ry="10" fill="#e8b186"/><path d="M-12,-19V-37L-3,-31L8,-34L14,-39L15,-19Z" fill="#e8b186"/>
      <ellipse cy="-22" rx="16" ry="12" fill="#e8b186"/><path d="M-8,-24h2m12,0h2" stroke="#413852" stroke-width="3" stroke-linecap="round"/>
      <path d="M-2,-18L1,-15L4,-18Z" fill="#b16d7c"/></g>`;
    const art = call.kind === 'cat'
      ? `<path d="M-3,0V-95M0,-64L-24,-85M0,-46L27,-70" stroke="#947674" stroke-width="10" fill="none" stroke-linecap="round"/>
          <circle cx="-18" cy="-92" r="27" ${paint('#b5d8ca')}/><circle cx="20" cy="-85" r="30" ${paint('#c5e1d5')}/><circle cy="-114" r="26" ${paint('#d8e9dc')}/>
          <g class="rescue-ladder"><path d="M22,0L-1,-89M34,0L11,-89M19,-13H31M15,-28H27M11,-43H23M7,-58H19M3,-73H15" stroke="#e9c476" stroke-width="4" fill="none"/></g>
          <g class="cat-position" transform="translate(5,-88)">${cat}</g>`
      : `<g class="mission-flames">
          <ellipse cy="2" rx="33" ry="7" fill="#746177" opacity=".27"/>
          <path d="M-28,2L24,-5M-22,-7L24,2" stroke="#93655c" stroke-width="8" stroke-linecap="round"/>
          <path d="M-26,-2Q-34,-20 -16,-35Q-18,-16 -7,-19Q-3,-43 7,-53Q5,-29 19,-20Q31,-9 25,-3Z" fill="#ed9266"/>
          <path d="M-14,-3Q-22,-13 -8,-23Q-6,-12 2,-16Q5,-23 10,-27Q11,-14 18,-4Z" fill="#ffe1a0"/>
          <circle class="mission-smoke" cx="4" cy="-65" r="12" fill="#b3a5bf" opacity=".65"/></g>
          <g class="mission-done" transform="translate(0,-25)"><circle r="19" fill="#e1efdc"/><path d="M-9,0L-2,7L11,-8" stroke="#5d947f" stroke-width="5" fill="none" stroke-linecap="round"/></g>`;
    return `<g class="rescue-site" data-incident="${call.id}" data-kind="${call.kind}" data-state="idle" pointer-events="none" transform="translate(${f(x)},${f(y)}) scale(${k.toFixed(3)})">${art}</g>`;
  }
  function monsterArena() {
    let s = quad(2998,620+BLOCK_EDGE,3635,940-BLOCK_EDGE,'#d7c1a8','#84769a');
    s += quad(3010,700,3610,862,'#a7abc8','#66628c');
    s += `<polyline points="${pts([[3060,795],[3536,795],[3580,813],[3536,852],[3060,852],[3020,825],[3060,795]].map(p=>P(...p)))}" fill="none" stroke="#fff1cc" stroke-width="3" stroke-dasharray="14 10"/>`;
    s += quad(3160,788,3425,818,'#c6af96','#8b718e');
    // The wedge has a rising deck and a visible landing strip beyond it.
    const { start, crest, north, south, height } = ARENA_RAMP;
    const deck = pts([P(start,north),P(crest,north,height),P(crest,south,height),P(start,south)]);
    s += `<polygon points="${deck}" fill="#e9b468"/>
      <polygon points="${pts([P(crest,north),P(crest,north,height),P(crest,south,height),P(crest,south)])}" fill="#a77a6a"/>
      <polyline points="${deck}" stroke="#fff1c8" stroke-width="3" fill="none"/>`;
    s += parking(3024,620+BLOCK_EDGE,3,true,68);
    for (const v of [701,858]) for(let u=3000;u<3620;u+=28) {
      const [x,y]=P(u,v,10);
      s += `<ellipse cx="${f(x)}" cy="${f(y)}" rx="${f(11*PF(v))}" ry="${f(5*PF(v))}" fill="${(u-3000)/28%2?'#9c8db6':'#f3d9ac'}"/>`;
    }
    for (let i=0;i<3;i++) s += quad(3380,700+i*13,3610,712+i*13,'#c6a9c5','#7f6d9c',`data-seat-row="${i}"`);
    s += placeSign(3310,700,'Монстр-арена','#8b5a69',42);
    return `<g class="tap map-control monster-arena" data-id="monster-arena" role="button" tabindex="0" aria-label="Монстр-арена — запустить трюки">${s}</g>`;
  }
  function airportBuildings() {
    const { runway, apron, strip, taxi, stand } = AIRPORT;
    let ground = quad(2998,-58,3694,300-BLOCK_EDGE,'#e1e9fa','#7774a8');
    ground += quad(...apron,'#c9d6e7','#656c99');
    ground += quad(...runway,'#9998b8','#56547e');
    ground += quad(2998,taxi-13,3048,strip+10,'#a8adc8','#5f638d');
    ground += quad(3608,taxi-13,3645,strip+10,'#a8adc8','#5f638d');

    const line = (points, color, width, dash='') => `<polyline points="${pts(points.map(p=>P(...p)))}" fill="none"
      stroke="${color}" stroke-width="${width}" ${dash ? `stroke-dasharray="${dash}"` : ''}/>`;
    ground += line([[3041,strip],[3632,strip]],'#fff9ee',2.4,'18 15');
    ground += line([[3030,taxi],[3631,taxi]],'#fbe5ac',1.8);
    for (const {u} of PLANES) {
      ground += line([[u,stand-13],[u,taxi]],'#fff2cc',1.6);
      ground += line([[u-50,stand+25],[u-50,stand-22],[u+50,stand-22],[u+50,stand+25]],'#fff3dc',1.2);
    }
    for (const end of [3018,3650]) for (let v=strip-23; v<strip+28; v+=10) {
      ground += quad(end,v,end+14,v+4,'#fff9ee','#d6d3eb');
    }
    for (const v of [runway[1]+4,runway[3]-3]) for (let u=3006; u<=3666; u+=55) {
      const [x,y] = P(u,v);
      ground += `<g transform="translate(${f(x)},${f(y)})" pointer-events="none">
        <circle class="airport-light-glow" cy="-1" r="6" fill="url(#gWarm)"/>
        <circle class="airport-light" cy="-1" r="1.8" fill="#eef5ff" stroke="#647391" stroke-width=".7"/>
      </g>`;
    }
    add(-60,`<g class="airport-ground" data-id="airport">${ground}</g><g class="airport-shadows"></g>`);

    const terminal = box(3008,-43,3373,24,51,'#f1d0b9','#8b8db6',{flat:true,door:'wide',id:'airport-terminal'})
      .replace('class="tap house" data-id="airport-terminal"','class="house"');
    const [x,y] = P(3008,24);
    const windows = Array.from({length:6},(_,i)=>
      `<rect class="win p" style="--d:#b7d9e8;--n:#ffe3a2" x="${f(x+14+42*i)}" y="${f(y-36)}" width="36" height="13" rx="4"/>`
    ).join('');
    add(-40,`<g class="tap map-control airport-terminal" data-id="airport" role="button" tabindex="0" aria-label="Аэропорт — отправить самолёт">
      ${terminal}${windows}${placeSign(3186,24,'Аэропорт','#52698b',52)}
      </g>`);

    const tower = box(3455,-34,3525,21,76,'#b9d1da','#7c9fb4',{flat:true,id:'airport-tower'});
    const [tx,ty] = P(3490,20,76);
    add(-34,`${tower}<g transform="translate(${f(tx)},${f(ty)})" pointer-events="none">
      <path d="M-36,4 L-32,-23 H32 L36,4Z" ${paint('#6e98b5','#586a91')}/>
      <rect x="-37" y="-26" width="74" height="6" rx="3" fill="#f3e7d8"/>
      <path d="M-13,-19L-15,0M13,-19L15,0" stroke="#d7e5ee" stroke-width="2"/>
      <path d="M0,-26V-43" stroke="#6b728d" stroke-width="2"/><circle cx="0" cy="-44" r="3" fill="#ee9ca4"/>
    </g>`);
    const [wx,wy] = P(3583,73);
    add(73,`<g transform="translate(${f(wx)},${f(wy)})" pointer-events="none">
      <path d="M0,0V-39" stroke="#717594" stroke-width="2.5"/><path d="M1,-38L23,-34 31,-30 1,-30Z" fill="#dc8d85"/>
      <path d="M11,-36L17,-35 19,-30 13,-30Z" fill="#fff3dc"/>
    </g>`);
  }

  function airplaneArt(color) {
    const gear = `<g class="plane-gear"><path d="M-37,-10V-2M31,-10V-2" stroke="#4d4e65" stroke-width="4"/>
      <circle cx="-37" cy="-1" r="6" fill="#494c6a"/><circle cx="31" cy="-1" r="6" fill="#494c6a"/>
      <circle cx="-37" cy="-1" r="2" fill="#c6cfe0"/><circle cx="31" cy="-1" r="2" fill="#c6cfe0"/></g>`;
    const endView = rear => `<g class="plane-view plane-${rear?'back':'front'}">
      ${gear}
      <path d="M-6,-30L-2,-63H6L10,-30" fill="${color}"/>
      <path d="M-15,-22L-87,-29 -92,-19 -17,-10H17L92,-19 87,-29 15,-22Z" fill="${color}" stroke="#f6eee7" stroke-width="2"/>
      <ellipse cx="0" cy="-24" rx="25" ry="16" fill="#fff4e6"/>
      ${rear ? '<path d="M0,-38V-16" stroke="#a9aec9" stroke-width="3"/>' : '<path d="M-18,-27Q0,-44 18,-27L15,-24H-15Z" fill="#6688a1"/><path d="M-6,-18Q0,-13 6,-18" stroke="#575778" stroke-width="2" fill="none" stroke-linecap="round"/>'}
      <circle cx="-88" cy="-23" r="3" fill="#ffb5a0"/><circle cx="88" cy="-23" r="3" fill="#b9eed3"/>
    </g>`;
    return `<rect x="-103" y="-69" width="206" height="75" rx="15" fill="transparent"/>
      <g class="plane-view plane-side">
        ${gear}
        <path d="M-70,-29L-95,-59H-72L-45,-29M-55,-22L-80,-35H-49L-28,-17" fill="${color}"/>
        <path d="M1,-34L-38,-63H-15L37,-32" fill="${color}" stroke="#fcf0e2" stroke-width="2"/>
        <path d="M-90,-28Q-62,-40 -10,-39H39Q58,-39 72,-28L91,-20Q94,-10 75,-8H-65Q-84,-8 -90,-19Z" fill="#fff4e6"/>
        <path d="M-87,-20H89Q88,-9 74,-8H-65Q-81,-8 -87,-20Z" fill="${color}"/>
        <path d="M44,-34Q62,-33 74,-25H47Z" fill="#688ba4"/>
        <path d="M76,-16Q81,-13 84,-16" stroke="#575778" stroke-width="2" fill="none" stroke-linecap="round"/>
        ${[-49,-32,-15,2,19].map(x=>`<rect x="${x}" y="-32" width="7" height="8" rx="3" fill="#8caec3"/>`).join('')}
        <path d="M-12,-19H31L-10,-4H-45Z" fill="${color}" stroke="#f6eee7" stroke-width="2"/>
        <circle cx="-42" cy="-6" r="3" fill="#ffbda8"/>
      </g>${endView(false)}${endView(true)}`;
  }

  function mountAirport(svg, placeInDepth, announce, reduced) {
    const { west,east,strip,taxi,stand,center } = AIRPORT;
    const shadows = svg.querySelector('.airport-shadows');
    const queue = [];
    let active = null;
    const planes = PLANES.map(({u,color,name},i) => {
      const node = document.createElementNS(svg.namespaceURI,'g');
      const shadow = document.createElementNS(svg.namespaceURI,'ellipse');
      const layerNode = document.createElementNS(svg.namespaceURI,'g');
      const id = 'airport-plane-'+(i+1);
      shadow.setAttribute('fill','#383d66');
      shadow.setAttribute('pointer-events','none');
      node.setAttribute('class','tap map-control airport-plane');
      node.setAttribute('role','button');
      node.setAttribute('tabindex','0');
      node.setAttribute('aria-label',name+' — отправить в полёт');
      node.dataset.id = id;
      node.dataset.state = 'parked';
      node.innerHTML = airplaneArt(color);
      shadows.appendChild(shadow);
      layerNode.appendChild(node);
      const plane = {u,id,node,shadow,layerNode};
      paintPlane(plane,{u,v:stand,du:0,dv:1},0,0);
      return plane;
    });
    function paintPlane(plane,p,height,pitch) {
      const {u,v,du,dv} = p;
      const [x,y] = P(u,v,height);
      const [sx,sy] = P(u,v);
      const scale = PF(v)*.6, side = Math.abs(du)>=Math.abs(dv);
      const flipped = side && du+K*dv<0;
      const view = side?'side':dv>0?'front':'back';
      plane.node.dataset.view = view;
      plane.node.classList.toggle('plane-airborne',height>4);
      plane.node.setAttribute('transform',`translate(${f(x)},${f(y)}) scale(${flipped?-scale:scale},${scale}) rotate(${side?f(pitch):0})`);
      placeInDepth(plane,x,y,v);
      plane.shadow.setAttribute('cx',f(sx));
      plane.shadow.setAttribute('cy',f(sy+2));
      plane.shadow.setAttribute('rx',f((side?73:61)*scale));
      plane.shadow.setAttribute('ry',f(7*scale));
      plane.shadow.setAttribute('opacity',lerp(.24,.065,Math.min(1,height/150)));
    }
    function leg(state,points,speed,altitude=()=>0) {
      return {state,path:makePath(points),speed,altitude};
    }
    function setLeg(plane,index) {
      plane.index = index;
      plane.distance = 0;
      plane.node.dataset.state = plane.legs[index].state;
    }
    function launch(plane) {
      const u = plane.u;
      active = plane;
      plane.legs = [
        leg('taxi',[[u,stand],[u,taxi],[west,taxi],[west,strip]],134),
        leg('takeoff',[[west,strip],[east,strip]],220,p=>118*Math.pow(Math.max(0,(p-.43)/.57),1.35)),
        leg('flight',[[east,strip],[3690,148],[3640,35],[3450,-77],[3200,-86],[3004,3],[2974,134],[west,strip]],250,
          p=>lerp(118,82,p)+39*Math.sin(Math.PI*p)),
        leg('landing',[[west,strip],[east,strip]],213,p=>82*Math.pow(Math.max(0,1-p/.64),1.5)),
        leg('taxi',[[east,strip],[east,taxi],[u,taxi],[u,stand]],133),
      ];
      setLeg(plane,0);
      Scene.sound.ping();
      announce(center,'Самолёт выруливает на полосу!');
    }
    function dispatch(id) {
      const plane = id==='airport'
        ? planes.find(p=>p!==active && !queue.includes(p))
        : planes.find(p=>p.node.dataset.id===id);
      if (!plane || plane===active || queue.includes(plane)) {
        announce(center,plane===active?'Этот самолёт уже в пути':'Самолёты ждут своей очереди');
      } else if (active) {
        queue.push(plane);
        plane.node.dataset.state = 'queued';
        announce(center,'Следующий самолёт ждёт свободную полосу');
      } else launch(plane);
    }
    function tick(dt) {
      if (!active || dt<=0) return;
      const plane = active, stage = plane.legs[plane.index];
      const speed = reduced ? stage.path.length/.42 : stage.speed;
      plane.distance = Math.min(stage.path.length,plane.distance+dt*speed);
      const progress = plane.distance/stage.path.length;
      const position = posAt(stage.path,plane.distance);
      if (!reduced || progress===1) {
        const height = stage.altitude(progress);
        const incline = (stage.altitude(Math.min(1,progress+.025))-stage.altitude(Math.max(0,progress-.025)))/(stage.path.length*.05);
        paintPlane(plane,position,height,-Math.atan(incline)*180/Math.PI);
      }
      if (progress<1) return;
      if (plane.index+1<plane.legs.length) {
        setLeg(plane,plane.index+1);
        if (plane.node.dataset.state==='flight') announce(center,'Самолёт в небе!');
        if (plane.node.dataset.state==='landing') announce(center,'Самолёт заходит на посадку');
        return;
      }
      paintPlane(plane,{u:plane.u,v:stand,du:0,dv:1},0,0);
      plane.node.dataset.state = 'parked';
      active = null;
      announce(center,'Самолёт вернулся на стоянку');
      Scene.sound.ping();
      if (queue.length) launch(queue.shift());
    }
    return {dispatch,tick};
  }

  function pedestrianArt({ kind,coat,accent,skin,hat }) {
    const seated = kind === 'reader';
    const headwear = {
      beanie:`<path d="M-13,-53Q-12,-70 1,-70Q12,-68 13,-54Z" fill="${accent}"/><path d="M-13,-54Q0,-60 13,-54" stroke="${accent}" stroke-width="4" fill="none"/><circle cx="0" cy="-69" r="4.3" fill="#fff0d6"/>`,
      cap:`<path d="M-13,-53Q-13,-67 0,-67Q11,-67 13,-55L21,-53Q15,-48 3,-53Z" fill="${accent}"/>`,
      earmuffs:`<path d="M-12,-51Q-13,-65 0,-65Q11,-65 13,-51" fill="none" stroke="${accent}" stroke-width="3"/><circle cx="-11" cy="-50" r="5" fill="${accent}"/>`,
      hood:`<path d="M-13,-43Q-23,-63 -10,-68Q10,-74 16,-56L11,-51Q5,-67 -7,-59Q-13,-54 -9,-46Z" fill="${coat}"/>`,
      hair:'<path d="M-12,-43Q-17,-43 -15,-59Q-13,-66 -6,-66Q9,-70 13,-57Q4,-54 -2,-59Q-4,-55 -10,-53Z" fill="#5a414d"/><path d="M-11,-52Q-24,-49 -19,-38" fill="none" stroke="#5a414d" stroke-width="5" stroke-linecap="round"/>',
    }[hat];
    const prop = {
      shopper:`<g class="pedestrian-bag"><path d="M-19,-29Q-24,-41 -29,-29" fill="none" stroke="#89657b" stroke-width="2"/><path d="M-32,-30H-16L-17,-12H-31Z" fill="#e2bb81" stroke="#a57e73" stroke-width="1.2"/><path d="M-29,-27v11" stroke="#f8dfa7" stroke-width="1.4"/></g>`,
      courier:'<g class="pedestrian-parcel"><rect x="7" y="-35" width="21" height="16" rx="3" fill="#e9b97f" stroke="#9e766b" stroke-width="1.1"/><path d="M16,-35v16M20,-29h5" stroke="#fff2cb" stroke-width="2"/></g>',
      'dog-walker':`<path d="M15,-29Q26,-14 39,-13" fill="none" stroke="#63516b" stroke-width="1.5"/>
        <g transform="translate(39,0)">
          <ellipse cx="9" cy="1" rx="19" ry="3" fill="#595273" opacity=".23"/>
          <path class="pedestrian-dog-tail" d="M-5,-13Q-13,-13 -11,-22" fill="none" stroke="#ad785e" stroke-width="3.5" stroke-linecap="round"/>
          <path d="M-1,-9v7m5,-7v7m11,-7v7m6,-7v7" stroke="#8a625b" stroke-width="3" stroke-linecap="round"/>
          <ellipse cx="8" cy="-11" rx="13" ry="7" fill="#e1ae79"/>
          <g class="pedestrian-dog-head"><path d="M14,-15v-10l7,5 4,-4v9" fill="#ad785e"/><ellipse cx="22" cy="-14" rx="8" ry="6" fill="#ebbb89"/><circle cx="27" cy="-14" r="2" fill="#594556"/><circle cx="22" cy="-17" r="1.2" fill="#594556"/></g>
        </g>`,
      reader:`<path d="M-11,-27Q-3,-31 6,-25Q13,-31 24,-28L23,-18Q15,-19 6,-15Q0,-20 -11,-19Z" fill="#ffefcd" stroke="#9d776f" stroke-width="1.3"/><path class="pedestrian-page" d="M6,-25Q11,-33 20,-31L21,-21Q12,-22 6,-15Z" fill="#fff9eb" stroke="#ceb3a5" stroke-width="1"/>`,
      photographer:`<g class="pedestrian-camera"><rect x="12" y="-40" width="18" height="12" rx="3" fill="#5c5a79"/><rect x="14" y="-43" width="7" height="5" rx="1.5" fill="#68668a"/><circle cx="24" cy="-34" r="4.5" fill="#aed4e2" stroke="#424966" stroke-width="1.5"/><path class="pedestrian-flash" d="M29,-43l4,-6 1,6 6,1-5,3 2,6-6,-4-4,2 1,-5-4,-3Z" fill="#fff4ad"/></g>`,
      schoolkid:`<path class="pedestrian-bag" d="M-12,-36Q-25,-40 -25,-27V-18Q-25,-14 -18,-14H-12Z" fill="${accent}" stroke="#735d79" stroke-width="1.5"/><path d="M-23,-23h8" stroke="#fff4e3" stroke-width="1.5"/>`,
      sweeper:`<g class="pedestrian-broom"><path d="M12,-39L34,-9" stroke="#936d5d" stroke-width="3" stroke-linecap="round"/><path d="M31,-12l8,1 9,10-16,1Z" fill="#d5aa6c" stroke="#a38468" stroke-width="1.2"/><path d="M37,-9l6,8m-9,-6 4,6" stroke="#fff1ba" stroke-width="1"/></g>`,
    }[kind];
    const legs = seated
      ? '<path d="M-4,-16l14,4v11m-4,-16 15,3v13" stroke="#655d83" stroke-width="6" fill="none" stroke-linecap="round"/><path d="M8,-1h7m5,0h7" stroke="#4d465f" stroke-width="3.8" stroke-linecap="round"/>'
      : [-6,7].map((x,i)=>`<g class="pedestrian-step pedestrian-step-${i}"><path d="M${x},-15V-2" stroke="#655d83" stroke-width="6" stroke-linecap="round"/><path d="M${x-1},-1h6" stroke="#4d465f" stroke-width="3.8" stroke-linecap="round"/></g>`).join('');
    return `<ellipse cy="1" rx="16" ry="3.4" fill="#595273" opacity=".23"/>
      ${legs}
      <g transform="translate(0,${seated?5:0})">
        <path d="M-13,-37Q-4,-45 7,-39Q14,-38 16,-17Q4,-11 -15,-16Z" fill="${coat}" stroke="#735d79" stroke-width="1.2"/>
        <path d="M-9,-35Q-18,-31 -19,-27M8,-35Q11,-29 16,-29" fill="none" stroke="${coat}" stroke-width="6" stroke-linecap="round"/>
        <circle cx="-19" cy="-27" r="3" fill="${skin}"/><circle cx="16" cy="-29" r="3" fill="${skin}"/>
        <path d="M-3,-36L-6,-25" stroke="${accent}" stroke-width="4" stroke-linecap="round"/>
        <path d="M-10,-39Q0,-35 12,-41" fill="none" stroke="${accent}" stroke-width="5" stroke-linecap="round"/>
        <circle cy="-51" r="11.5" fill="${skin}"/>
        <circle cx="10.5" cy="-49" r="2.7" fill="${skin}"/>
        ${headwear}
        <path d="M2,-51h.5m5,0h.5M4,-46q2,2 4,0" fill="none" stroke="#5f4558" stroke-width="1.35" stroke-linecap="round"/>
        ${prop}
      </g>`;
  }
  function mountPedestrians(svg,placeInDepth,sayAt,reduce) {
    const residents = new Map(PEDESTRIANS.map(config=>{
      const {kind,from,to,pace,offset,label} = config;
      const id = 'pedestrian-'+kind;
      const layerNode = document.createElementNS(svg.namespaceURI,'g');
      const node = document.createElementNS(svg.namespaceURI,'g');
      layerNode.appendChild(node);
      node.setAttribute('class','tap map-control city-pedestrian');
      node.dataset.id = id;
      node.setAttribute('aria-label',label);
      node.setAttribute('role','button');
      node.setAttribute('tabindex','0');
      const reach = kind==='dog-walker' ? 77 : kind==='sweeper' ? 50 : 34;
      node.innerHTML = `<rect x="-32" y="-72" width="${reach+32}" height="77" rx="12" fill="transparent"/>${pedestrianArt(config)}`;
      const resident = { ...config,id,layerNode,node,u:from[0],time:offset||0,
        walkTime:to===undefined?0:Math.abs(to-from[0])/pace,pause:0 };
      pose(resident,0);
      return [id,resident];
    }));
    function pose(resident,dt) {
      const {node,from,to,walkTime} = resident, [start,v] = from;
      let u = start, facing = 1, activity = 'busy';
      if (walkTime && !reduce) {
        const period = walkTime+2.35;
        const time = resident.time%(2*period);
        const reverse = time>=period, elapsed = time%period;
        const portion = Math.min(1,elapsed/walkTime);
        facing = reverse?-1:1;
        u = lerp(start,to,reverse?1-portion:portion);
        if (elapsed < walkTime && !resident.pause) activity = 'walking';
        if (resident.pause) resident.pause = Math.max(0,resident.pause-dt);
        else resident.time += dt;
      }
      if (node.dataset.activity!==activity) node.dataset.activity = activity;
      if (resident.u===u && resident.facing===facing) return;
      const [x,y] = P(u,v), k = PF(v)*.92;
      node.setAttribute('transform',`translate(${f(x)},${f(y)}) scale(${(k*facing).toFixed(3)},${k.toFixed(3)})`);
      resident.u = u;
      resident.facing = facing;
      placeInDepth(resident,x,y,v);
    }
    return {
      tick(dt) { for (const resident of residents.values()) pose(resident,dt); },
      greet(id) {
        const resident = residents.get(id);
        resident.pause = 1.8;
        Scene.sound.click();
        sayAt([resident.u,resident.from[1],18],resident.line);
      },
    };
  }

  function racePoint(turn, lane=0) {
    const a = .59+turn*2*Math.PI;
    const u = RACE.center[0]+153*Math.cos(a)+7*Math.sin(2*a);
    const v = RACE.center[1]+264*Math.sin(a);
    const du = -153*Math.sin(a)+14*Math.cos(2*a), dv = 264*Math.cos(a);
    const length = Math.hypot(du,dv);
    return [u-dv*lane/length,v+du*lane/length];
  }
  function raceTrack() {
    const edge = offset=>Array.from({length:RACE.samples},(_,i)=>P(...racePoint(i/RACE.samples,offset)));
    const outline = offset=>`M${pts(edge(offset))}Z`;
    const sampleMark = (a,b,near,far,color)=>`<polygon fill="${color}" points="${pts([
      racePoint(a,near),racePoint(b,near),racePoint(b,far),racePoint(a,far)
    ].map(p=>P(...p)))}"/>`;
    let ground = quad(...RACE.bounds,'#e1e9fa','#7774a8');
    ground += `<path ${paint('#a4a5c2','#57567a')} fill-rule="evenodd" d="${outline(-57)}${outline(57)}"
      stroke="#e9e9fa" stroke-width="2.5"/>`;
    ground += `<path ${paint('#dce6e1','#656b91')} d="${outline(60)}"/>`;
    for (const lane of [-17,17]) {
      ground += `<path d="${outline(lane)}" fill="none" stroke="#f7f1ed" stroke-opacity=".67" stroke-width="1.7" stroke-dasharray="11 11"/>`;
    }
    for (let i=0;i<80;i++) {
      const color = i%2 ? '#f5e8e4' : '#dc838a';
      ground += sampleMark(i/80,(i+1)/80,-57,-51,color);
      ground += sampleMark(i/80,(i+1)/80,51,57,color);
    }

    // Клетки лежат на дорожном полотне по обе стороны линии финиша.
    for (let i=0;i<10;i++) for (let row=0;row<2;row++) {
      const near = -50+i*10;
      ground += sampleMark(-.006+row*.007,.001+row*.007,near,near+10,
        (i+row)%2?'#55536f':'#fff7ef');
    }

    // Трибуна внутри кольца.
    ground += quad(-1535,1397,-1396,1517,'#c7c6de','#73739c');
    for (const v of [1404,1441,1478]) {
      ground += quad(-1531,v,-1400,v+9,'#f3e4da','#af95b4');
      const colors = ['#da829a','#6998bf','#e3b571','#84b8a4'];
      for (let i=0;i<7;i++) {
        const [x,y] = P(-1519+i*18,v+13,7);
        ground += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(4.4*PF(v))}" fill="${colors[(i+v)%colors.length]}"/>`;
      }
    }
    ground += placeSign(-1463,1400,'Гоночная трасса','#69567f',9);
    const [x,y] = P(...racePoint(0,82));
    ground += `<g transform="translate(${f(x)},${f(y)})" pointer-events="none">
      <path d="M-21,0V-29M21,0V-29" stroke="#777b9c" stroke-width="3" stroke-linecap="round"/>
      <rect x="-24" y="-38" width="48" height="19" rx="6" fill="#4a476a"/>
      ${[-14,0,14].map(dx=>`<circle class="race-light" cx="${dx}" cy="-28.5" r="4.3" fill="#817c9c"/>`).join('')}
    </g>`;
    return `<g class="tap map-control race-track" data-id="race-track" role="button" tabindex="0"
      aria-label="Гоночная трасса — запустить гонку">${ground}</g>`;
  }

  function raceCarArt(color) {
    return `<ellipse cx="1" cy="3" rx="44" ry="20" fill="#4c426d" opacity=".27"/>
      <path d="M-28,-17V17M27,-17V17" stroke="#69687e" stroke-width="5"/>
      ${[-30,27].flatMap(x=>[-16,16].map(y=>`<g transform="translate(${x},${y})">
        <rect x="-7" y="-4.8" width="14" height="9.6" rx="2.5" fill="#383747"/>
        <path d="M-5,-2H5M-5,1.2H5" stroke="#646077" stroke-width="1.2"/>
      </g>`)).join('')}
      <path d="M-33,-10H-15L1,-15L19,-6L36,-3V3L19,6L1,15L-15,10H-33Z"
        fill="${color}" stroke="#fff0e8" stroke-width="1.8"/>
      <path d="M-14,-9Q-1,-12 8,-7L11,0L8,7Q-1,12 -14,9Z" fill="#4e4e6a"/>
      <ellipse cx="-2" cy="0" rx="5.9" ry="5.1" fill="#ffe4a8"/>
      <path d="M2,-3Q6,0 2,3" stroke="#89a1bc" stroke-width="2.6" fill="none" stroke-linecap="round"/>
      <path d="M10,0H35" stroke="#fff5ec" stroke-width="2.4" stroke-linecap="round"/>
      <rect x="-37" y="-15" width="8" height="30" rx="2" fill="${color}" stroke="#faeae4" stroke-width="1.5"/>
      <rect x="34" y="-15" width="7" height="30" rx="2" fill="${color}" stroke="#faeae4" stroke-width="1.5"/>
      <path class="race-winner-mark" d="M-48,0Q-48,-27 0,-25Q48,-25 48,0Q48,25 0,25Q-48,25 -48,0Z"
        stroke="#f8d889" stroke-width="3" fill="none"/>`;
  }

  function mountRace(svg, announce, reduce) {
    const track = svg.querySelector('.race-track');
    const lights = [...track.querySelectorAll('.race-light')], layer = svg.querySelector('.race-traffic');
    const limit = RACE_PATH.length*RACE.laps;
    let phase = 'ready', elapsed = 0, reducedFrame = 0, signal = '', places = 0;
    const racers = RACE_CARS.map(({name,color,lane})=>{
      const node = document.createElementNS(svg.namespaceURI,'g');
      node.setAttribute('class','race-car');
      node.setAttribute('role','img');
      node.setAttribute('aria-label',name+' болид');
      node.dataset.id = 'race-track';
      node.innerHTML = raceCarArt(color);
      layer.appendChild(node);
      const car = {node,name,lane,d:RACE.grid,rank:0};
      placeRacer(car);
      return car;
    });
    function placeRacer(car) {
      const {u,v,du,dv} = posAt(RACE_PATH,car.d);
      const laneU = u-dv*car.lane, laneV = v+du*car.lane;
      const [x,y] = P(laneU,laneV), [px,py] = P(laneU+du*12,laneV+dv*12);
      const [sx,sy] = P(laneU-dv*12,laneV+du*12);
      const heading = Math.atan2(py-y,px-x);
      const along = Math.hypot(px-x,py-y)/12;
      const across = Math.abs((sy-y)*Math.cos(heading)-(sx-x)*Math.sin(heading))/12;
      car.node.setAttribute('transform',`translate(${f(x)},${f(y)}) rotate(${f(heading*180/Math.PI)}) scale(${f(along*.74)},${f(across*.61)})`);
    }
    function setPhase(next) {
      phase = next;
      elapsed = 0;
      track.dataset.state = next;
    }
    function setLights(red,green=false) {
      const next = green?'green':String(red);
      if (next===signal) return;
      signal = next;
      lights.forEach((light,i)=>light.setAttribute('fill',green?'#9ae6b2':i<red?'#ff8b95':'#817c9c'));
    }
    function start() {
      if (phase==='countdown' || phase==='racing') return;
      places = 0;
      reducedFrame = 0;
      const pace = [[1.19,.87],[1,1.09],[.89,1.22]];
      for (const car of racers) {
        const [early,late] = pace.splice(Math.floor(Math.random()*pace.length),1)[0];
        Object.assign(car,{d:RACE.grid,rank:0,early,late,beat:Math.random()*2*Math.PI});
        delete car.node.dataset.rank;
        car.node.setAttribute('aria-label',car.name+' болид');
        placeRacer(car);
      }
      setPhase('countdown');
      setLights(1);
      Scene.sound.click();
      announce(RACE.center,'На старт!');
    }
    function tick(dt) {
      if (dt<=0 || phase==='ready' || phase==='finished') return;
      elapsed += dt;
      if (phase==='countdown') {
        setLights(Math.min(3,1+Math.floor(elapsed/.63)));
        if (elapsed>=2.1) {
          setPhase('racing');
          setLights(3,true);
          Scene.sound.ping();
          announce(RACE.center,'Старт!');
        }
        return;
      }

      if (elapsed>=1.5) setLights(0);
      const finish = [];
      let atRest = true;
      reducedFrame += dt;
      const render = !reduce || reducedFrame>=1.05;
      if (render) reducedFrame = 0;
      for (const car of racers) {
        if (car.rank) {
          const left = limit+81-car.d;
          if (left>.001) {
            car.d = Math.min(limit+81, car.d+dt*Math.max(33,left*1.6));
            atRest = false;
          }
        } else {
          const before = car.d, progress = Math.max(0,before/limit);
          const pace = lerp(car.early,car.late,progress)+.025*Math.sin(elapsed*.92+car.beat);
          const ramp = Math.min(1,.3+elapsed/1.2);
          car.d += 169*pace*ramp*dt;
          if (car.d>=limit) finish.push({car,fraction:(limit-before)/(car.d-before)});
          atRest = false;
        }
        if (render) placeRacer(car);
      }
      finish.sort((a,b)=>a.fraction-b.fraction);
      for (const {car} of finish) {
        car.rank = ++places;
        car.node.dataset.rank = String(car.rank);
        car.node.setAttribute('aria-label',car.name+' болид — место '+car.rank);
        if (car.rank===1) {
          Scene.sound.found();
          announce(RACE.center,'Победил '+car.name.toLowerCase()+' болид!');
        }
      }
      if (atRest) {
        racers.forEach(placeRacer);
        setPhase('finished');
      }
    }
    setPhase('ready');
    return {start,tick};
  }

  // Пустые места у дорожек. Второе число у каждой площадки задаёт,
  // с какой стороны от подарка поместится Дед Мороз.
  const HOLIDAY_SPOTS = [
    { point:[334,538], santa:-68 },
    { point:[340,712], santa:-62 },
    { point:[780,538], santa:69 },
    { point:[-531,748], santa:-66 },
    { point:[3510,417], santa:67 },
    { point:[3140,1040], santa:66 },
  ];
  function holidayGnome(coat,hat) {
    return `<ellipse cy="1" rx="22" ry="5" fill="#554571" opacity=".22"/>
      <path d="M-19,-7L-10,-11V0H-23Q-25,-4 -19,-7ZM8,-11L20,-7Q26,-3 22,0H8Z" fill="#634353"/>
      <path d="M-22,-11Q-21,-34 0,-38Q22,-34 22,-11Q0,-4 -22,-11Z" fill="${coat}"/>
      <path d="M-15,-31Q-23,-27 -26,-20M15,-31Q23,-28 27,-21" stroke="${coat}" stroke-width="8" fill="none" stroke-linecap="round"/>
      <circle cx="-26" cy="-19" r="4.3" fill="#ffcbb2"/><circle cx="27" cy="-20" r="4.3" fill="#ffcbb2"/>
      <path d="M-15,-46Q-21,-27 0,-24Q21,-27 15,-46Z" fill="#fff5ec"/>
      <circle cy="-46" r="14" fill="#ffd6bb"/>
      <path d="M-9,-47q3,-3 5,0m8,0q2,-3 5,0M-4,-35q4,4 8,0" fill="none" stroke="#644458" stroke-width="1.8" stroke-linecap="round"/>
      <circle cy="-40" r="5" fill="#f3a185"/>
      <path d="M-18,-53Q-17,-82 14,-82Q4,-69 18,-53Z" fill="${hat}"/>
      <path d="M-18,-54Q0,-59 18,-54" fill="none" stroke="#fff0d9" stroke-width="7" stroke-linecap="round"/>
      <circle cx="15" cy="-81" r="4.5" fill="#fff6dd"/>`;
  }

  function holidaySanta() {
    return `<ellipse cy="1" rx="45" ry="8" fill="#51456b" opacity=".24"/>
      <path d="M-28,-17h20V0h-26q-7,0 -6,-6q2,-6 12,-7ZM9,-17h20v7q14,-2 13,6q0,4 -8,4H9Z" fill="#49394b"/>
      <path d="M-30,-26Q-49,-41 -47,-60Q-44,-70 -39,-67L-23,-44" fill="none" stroke="#cc5470" stroke-width="16" stroke-linecap="round"/>
      <path d="M-41,-82Q-30,-100 0,-100Q34,-99 42,-75L46,-24Q0,-11 -46,-24Z" fill="url(#gSleigh)" stroke="#a95372" stroke-width="2.5"/>
      <path d="M-40,-32Q0,-21 41,-32M0,-75V-32" fill="none" stroke="#fff6eb" stroke-width="9" stroke-linecap="round"/>
      <path d="M-42,-43Q0,-34 42,-43" fill="none" stroke="#65435e" stroke-width="8"/>
      <rect x="-7" y="-47" width="14" height="12" rx="2.5" fill="#eed089"/><rect x="-3.5" y="-44" width="7" height="6" rx="1" fill="#6b4c66"/>
      <g transform="translate(36,-76)">
        <g class="holiday-wave"><path d="M0,5Q19,2 26,-20L31,-33" fill="none" stroke="#dc6079" stroke-width="14" stroke-linecap="round"/>
        <path d="M25,-27l12,5" stroke="#fff6eb" stroke-width="8" stroke-linecap="round"/>
        <path d="M25,-35q-7,-3 -5,-8q2,-3 6,1l2,3q4,-14 10,-10q7,3 2,14q-4,9 -15,0Z" fill="#94c2b3" stroke="#568f82" stroke-width="2"/></g>
      </g>
      <circle cy="-97" r="24" fill="#ffd3b8"/>
      <path d="M-22,-92Q-30,-74 -15,-63Q0,-48 15,-63Q30,-74 22,-92Q14,-80 0,-85Q-14,-80 -22,-92Z" fill="url(#gFrost)"/>
      ${Scene.face('happy',0,-99,0,-75,.65)}
      <path d="M0,-85Q-6,-90 -15,-84Q-8,-79 0,-84Q8,-79 15,-84Q6,-90 0,-85Z" fill="#fffaf4"/>
      <circle cy="-90" r="4.6" fill="#f1a08f"/>
      <path d="M-27,-109Q-24,-143 1,-145Q21,-145 32,-131Q21,-135 23,-109Z" fill="url(#gSleigh)" stroke="#af6584" stroke-width="1.6"/>
      <rect x="-27" y="-117" width="52" height="13" rx="6" fill="#fff6eb"/>
      <circle cx="33" cy="-133" r="7" fill="#fff6eb"/>`;
  }

  // Сани Деда Мороза из сказки пролетают там, куда сейчас смотрит карта. Нажмёшь — сыплются подарки.
  function mountSleigh(svg, camera, sparkle, bubble, reduce) {
    const layer = svg.querySelector('.christmas-air');
    const trail = [[212,-50,22],[262,-104,14],[304,-36,25],[366,-88,17],[420,-40,19],[482,-78,12]].map(([x,y,r],i)=>
      `<g transform="translate(${x},${y})"><g class="twinkle" style="animation-duration:${(1.1+i*.23).toFixed(2)}s">${Scene.starPath(r,r*.48,'#ffd05e')}</g></g>`).join('');
    layer.innerHTML = `<g class="city-sleigh" hidden><g pointer-events="none">${trail}</g>
      ${Scene.CHARS.santa({x:0,y:0}).replace(/<g pointer-events="none"><ellipse[\s\S]*?<\/g>/g,'').replace('<g class="mover">','<g class="mover"><rect x="-430" y="-240" width="610" height="260" fill="transparent"/>')}</g>`;
    const sleigh = layer.firstElementChild, santa = sleigh.querySelector('[data-id="santa"]');
    santa.classList.add('map-control');
    santa.setAttribute('role','button');
    santa.setAttribute('aria-label','Сани Деда Мороза — попросить подарки');
    const FLIGHT = 15, PAUSE = 32;
    let wait = 5, flight = null, route = null, treat = 0;
    function place() {
      const t = flight/FLIGHT, {left,width,height,size} = route;
      const x = reduce ? left+width/2 : left+width+330*size-(width+860*size)*t;
      const y = height+(reduce ? 0 : 20*size*Math.sin(flight*1.7));
      const tilt = reduce ? 0 : 2.5*Math.cos(flight*1.7);
      sleigh.setAttribute('transform',`translate(${f(x)},${f(y)}) rotate(${f(tilt)}) scale(${size.toFixed(3)})`);
      Object.assign(route,{x,y});
    }
    function tick(dt) {
      treat = Math.max(0,treat-dt);
      if (flight === null) {
        wait -= dt;
        if (wait>0) return;
        const size = .5*Math.max(.6,Math.min(1.5,camera.w/1500));
        route = {left:camera.x-camera.w/2,width:camera.w,height:camera.y-camera.h*.17,size};
        flight = 0;
        place();
        sleigh.removeAttribute('hidden');
        santa.setAttribute('tabindex','0');
        return;
      }
      flight += dt;
      if (flight>=FLIGHT) {
        flight = null; wait = PAUSE;
        sleigh.setAttribute('hidden','');
        santa.removeAttribute('tabindex');
        return;
      }
      place();
    }
    function greet() {
      if (flight===null || treat>0) return;
      treat = 1.2;
      const {x,y,size} = route;
      Scene.sound.gift();
      bubble(x,y-215*size,'Хо-хо-хо! С Рождеством!');
      [['#e8738f','#ffe5a0'],['#6fc3b4','#fff0d4'],['#9b87d8','#ffd27a']].forEach(([color,ribbon],i)=>{
        const drop = document.createElementNS(svg.namespaceURI,'g');
        drop.setAttribute('pointer-events','none');
        drop.innerHTML = Scene.gift(0,0,color,ribbon,1,i).replace('class="tap gift" data-id="gift"','');
        layer.appendChild(drop);
        const fromX = x+(20+i*40)*size, fromY = y-40*size, toX = fromX+(i-1)*90*size, toY = fromY+(330+i*45)*size;
        const pose = (px,py,turn) => `translate(${f(px)}px,${f(py)}px) rotate(${turn}deg) scale(${(size*1.25).toFixed(3)})`;
        const land = () => { if (!drop.isConnected) return; drop.remove(); sparkle(toX,toY,12,['#ffe9a8','#ffc4d8','#c9f0e2'][i],62*size*1.6); Scene.sound.ping(); };
        drop.style.transform = pose(reduce?toX:fromX,reduce?toY:fromY,0);
        if (!reduce && drop.animate) drop.animate(
          [{transform:pose(fromX,fromY,0)},{transform:pose((fromX+toX)/2,lerp(fromY,toY,.42),i%2?-24:24),offset:.5},{transform:pose(toX,toY,0)}],
          {duration:1250+i*230,delay:i*140,easing:'ease-in',fill:'both'});
        setTimeout(land,reduce ? 900 : 1250+i*370);
      });
    }
    return {tick,greet};
  }

  function mountHoliday(svg, layers, sparkle, reduce) {
    const group = document.createElementNS(svg.namespaceURI,'g');
    group.setAttribute('class','city-holiday');
    group.innerHTML = `<g class="holiday-gnome" aria-hidden="true" hidden>${holidayGnome('#77ab99','#d46880')}</g>
      <g class="holiday-gnome" aria-hidden="true" hidden>${holidayGnome('#977caf','#67a493')}</g>
      <g class="holiday-gift map-control" data-id="holiday-gift" role="button" aria-label="Открыть рождественский подарок" aria-disabled="true" hidden>
        <rect x="-33" y="-52" width="66" height="59" rx="12" fill="transparent"/>
        ${Scene.gift(0,0,'#e8738f','#ffe5a0',.83).replace('class="tap gift" data-id="gift"','class="holiday-gift-art"')}
      </g>
      <g class="holiday-santa" role="img" aria-label="Дед Мороз машет рукой" hidden>${holidaySanta()}</g>`;
    const [carrier, friend] = group.querySelectorAll('.holiday-gnome');
    const gift = group.querySelector('.holiday-gift'), santa = group.querySelector('.holiday-santa');
    const hand = santa.querySelector('.holiday-wave');
    const clamp = value => Math.max(0,Math.min(1,value));
    const smooth = value => value*value*(3-2*value);
    let elapsed = 0, phase = 'waiting', available = false, cue = false;
    let site = Math.floor(Math.random()*3);
    group.dataset.phase = phase;
    selectSite();

    function selectSite() {
      const {point} = HOLIDAY_SPOTS[site], [x,y] = P(...point), k = PF(point[1]);
      group.setAttribute('transform',`translate(${f(x)},${f(y)}) scale(${k.toFixed(3)})`);
      layers.get(bucketOf(point[1])).appendChild(group);
    }
    function nextPhase(next) {
      phase = next;
      elapsed = 0;
      group.dataset.phase = next;
    }
    function enableGift(enable) {
      if (available===enable) return;
      available = enable;
      if (enable) gift.setAttribute('tabindex','0');
      else gift.removeAttribute('tabindex');
      gift.setAttribute('aria-disabled',String(!enable));
    }
    function hideGnomes() {
      carrier.setAttribute('hidden','');
      friend.setAttribute('hidden','');
    }
    function gnomeAt(node,x,y,opacity,flipped) {
      node.removeAttribute('hidden');
      node.setAttribute('opacity',f(opacity));
      node.setAttribute('transform',`translate(${f(x)},${f(y)}) scale(${flipped?-1:1},1)`);
    }
    function stars(x,y,count,color,radius) {
      const {point} = HOLIDAY_SPOTS[site], [gx,gy] = P(...point), k = PF(point[1]);
      sparkle(gx+x*k,gy+y*k,count,color,radius*k);
    }
    function showSanta(time) {
      const {santa:offset} = HOLIDAY_SPOTS[site];
      const appear = clamp(time/.38), vanish = 1-clamp((time-2.4)/.48);
      const visibility = Math.min(appear,vanish);
      const size = reduce ? 1 : .83+.17*smooth(appear)*vanish;
      const waving = smooth(clamp((time-.18)/.21))*smooth(clamp((2.26-time)/.28));
      santa.setAttribute('transform',`translate(${offset},2) scale(${size})`);
      santa.setAttribute('opacity',reduce ? (time<2.8?'1':'0') : f(visibility));
      hand.setAttribute('transform',`rotate(${reduce?12:f(waving*17*Math.sin(time*10))})`);
    }
    function collect() {
      if (!available) return;
      enableGift(false);
      if (document.activeElement===gift) svg.focus({preventScroll:true});
      gift.setAttribute('hidden','');
      hideGnomes();
      Scene.sound.gift();
      stars(0,-23,14,'#ffe9a8',55);
      santa.removeAttribute('hidden');
      cue = false;
      showSanta(.09);
      nextPhase('celebrating');
    }
    function tick(dt) {
      if (phase==='done' || dt<=0) return;
      elapsed += dt;
      if (phase==='waiting') {
        if (elapsed>=2.6) nextPhase('placing');
        return;
      }
      if (phase==='ready') {
        if (elapsed>=40 && document.activeElement!==gift) nextPhase('retrieving');
        return;
      }
      if (phase==='celebrating') {
        showSanta(elapsed);
        if (!cue && elapsed>=2.4) {
          cue = true;
          const {santa:offset} = HOLIDAY_SPOTS[site];
          stars(offset,-75,18,'#fff0af',83);
          stars(offset,-45,8,'#f8badf',54);
        }
        if (elapsed>=2.9) {
          santa.setAttribute('hidden','');
          nextPhase('done');
        }
        return;
      }

      const placing = phase==='placing', end = placing ? 2.3 : 1.65;
      if (!placing && available && document.activeElement===gift) {
        hideGnomes();
        nextPhase('ready');
        return;
      }
      const approach = smooth(clamp(elapsed/.76)), leave = smooth(clamp((elapsed-(placing?1.38:.96))/(end-(placing?1.38:.96))));
      const position = reduce ? 1 : approach*(1-leave);
      const left = -101+70*position, right = 95-51*position;
      const opacity = reduce ? 1 : Math.min(clamp(elapsed/.3),clamp((end-elapsed)/.35));
      const step = reduce ? 0 : (1-position)*3*Math.abs(Math.sin(elapsed*18));
      gnomeAt(carrier,left,-step,opacity,false);
      gnomeAt(friend,right,-step*.7,opacity,true);
      if (placing && elapsed>=.29) {
        const drop = smooth(clamp((elapsed-.82)/.32));
        const sight = reduce && drop<1 ? 0 : 1;
        gift.removeAttribute('hidden');
        gift.setAttribute('opacity',sight);
        gift.setAttribute('transform',`translate(${f(lerp(left+26,0,drop))},${f(lerp(-17,0,drop))})`);
        if (drop===1) enableGift(true);
      }
      if (!placing && elapsed>=.75) {
        enableGift(false);
        const lift = smooth(clamp((elapsed-.75)/.22));
        gift.setAttribute('transform',`translate(${f(lerp(0,left+26,lift))},${f(-17*lift)})`);
        gift.setAttribute('opacity',reduce ? 0 : opacity);
      }
      if (elapsed<end) return;
      hideGnomes();
      if (placing) nextPhase('ready');
      else {
        gift.setAttribute('hidden','');
        site = (site+1+Math.floor(Math.random()*(HOLIDAY_SPOTS.length-1)))%HOLIDAY_SPOTS.length;
        selectSite();
        nextPhase('waiting');
      }
    }
    return {tick,collect};
  }

  // ---------- день рождения ----------
  // Гирлянды — точки [u, v, высота]; рисуются в слое переднего края, поэтому машины проезжают перед ними.
  const BIRTHDAY = {
    cake: [PLAZA[0]-8, PLAZA[1]+50],
    poles: [[PLAZA[0]-74, PLAZA[1]+14], [PLAZA[0]+74, PLAZA[1]+14]],
    garlands: [
      [[PLAZA[0]-74, PLAZA[1]+14, 112], [PLAZA[0], PLAZA[1]+14, 150], [PLAZA[0]+74, PLAZA[1]+14, 112]],
      ...OLDTOWN_BLOCKS.map(u0=>Array.from({length:5},(_,i)=>[u0+i*OLDTOWN_HOUSE_WIDTH, OLDTOWN_FRONT+2, 62])),
      [[POST.door[0]-84, POST.door[1]+17, 61], [POST.door[0], POST.door[1]+17, 61], [POST.door[0]+90, POST.door[1]+17, 61]],
      [[2128, SCHOOL.door[1]+2, 97], [2210, SCHOOL.door[1]+2, 97]],
      [[2302, SCHOOL.door[1]+2, 97], [2384, SCHOOL.door[1]+2, 97]],
      [[664, 806, 128], [748, 806, 128]], [[840, 806, 128], [924, 806, 128]],
    ],
    balloons: [
      [PLAZA[0]-74, PLAZA[1]+15, 62], [PLAZA[0]+74, PLAZA[1]+15, 62],
      [-850, 215, 6], [-392, 221, 30], [-50, 182, 6], [2402, 1470, 6], [621, 808, 6],
    ],
    cars: [['bip','#ff8fa8',-268],['papa','#ffd27a',-322],['fara','#8fd0ff',-268],['ryzhik','#a8f0c8',-268]],
  };
  const PARTY_COLORS = ['#ff8fa8','#ffd27a','#8fd0ff','#b9a8ff','#a8f0c8'];
  function bunting(anchors) {
    let line = '', flags = '', bulbs = '', n = 0;
    for (let i=1; i<anchors.length; i++) {
      const [a,b] = [anchors[i-1],anchors[i]], k = PF(a[1]);
      const [ax,ay] = P(...a), [bx,by] = P(...b), sag = Math.hypot(bx-ax,by-ay)*.1;
      const at = t => [lerp(ax,bx,t), lerp(ay,by,t)+sag*4*t*(1-t)];
      const count = Math.max(3,Math.round(Math.hypot(bx-ax,by-ay)/(15*k)));
      line += 'M'+Array.from({length:9},(_,j)=>at(j/8).map(f).join(',')).join('L');
      for (let j=0; j<count; j++) {
        const p = at((j+.12)/count), q = at((j+.88)/count), color = PARTY_COLORS[n++%PARTY_COLORS.length];
        flags += `<polygon ${paint(color,mix(color,NIGHT,.2))} points="${pts([p,q,[(p[0]+q[0])/2,(p[1]+q[1])/2+13*k]])}"/>`;
        const [x,y] = at(j/count);
        bulbs += `<circle cx="${f(x)}" cy="${f(y)}" r="${f(8*k)}" fill="#ffdf94" opacity=".3"/><circle cx="${f(x)}" cy="${f(y)}" r="${f(2.7*k)}" fill="#fff0b8"/>`;
      }
    }
    return `<path d="${line}" fill="none" stroke="#fffaf2" stroke-width="2"/>${flags}<g class="party-bulbs">${bulbs}</g>`;
  }
  // Верёвочка не ловит касания, а у самого шара область чуть больше рисунка — для маленького пальца.
  const partyBalloon = (x,y,color,i) => Scene.balloon(x,y,color,i)
    .replace('<path ','<path pointer-events="none" ')
    .replace(/(<g class="floaty"[^>]*>)/,'$1<circle r="47" fill="transparent"/>');
  function mountBirthday(svg, layers, cars, sparkle, say, watch, reduce) {
    let nodes = [], cake = null, age = 0;
    const timers = new Set(), flying = new WeakSet();
    const later = (action,ms) => {
      const timer = setTimeout(()=>{timers.delete(timer);action();},ms);
      timers.add(timer);
    };
    function put(parent, className, html, transform) {
      const g = document.createElementNS(svg.namespaceURI,'g');
      g.setAttribute('class',className);
      if (transform) g.setAttribute('transform',transform);
      g.innerHTML = html;
      parent.insertBefore(g,parent.firstChild);   // под машинами своей полосы
      nodes.push(g);
      return g;
    }
    const grounded = (u,v,z,scale) => {
      const [x,y] = P(u,v,z), k = PF(v)*scale;
      return `translate(${f(x)},${f(y)}) scale(${k.toFixed(3)})`;
    };
    // 0 — обычный день, иначе число свечей.
    function set(next) {
      if (next === age) return;
      for (const timer of timers) clearTimeout(timer);
      timers.clear();
      for (const node of nodes) node.remove();
      nodes = []; cake = null; age = next;
      svg.classList.toggle('birthday',!!age);
      if (!age) return;
      BIRTHDAY.balloons.forEach(([u,v,z],n) => {
        // три верёвочки сходятся в одном узле
        const art = [[0,1.24],[-13,.98],[13,1.04]].map(([turn,size],i) =>
          `<g transform="rotate(${turn}) scale(${size})">${partyBalloon(0,-178,PARTY_COLORS[(n*2+i)%PARTY_COLORS.length],n+i)}</g>`).join('');
        const bunch = put(layers.get(bucketOf(v)),'city-birthday',art,grounded(u,v,z,.46));
        bunch.querySelectorAll('.balloon').forEach(balloon => {
          balloon.classList.add('map-control');
          balloon.setAttribute('role','button');
          balloon.setAttribute('tabindex','0');
          balloon.setAttribute('aria-label','Воздушный шарик');
        });
        watch(bunch);
      });
      for (const anchors of BIRTHDAY.garlands) put(layers.get(bucketOf(anchors[0][1])),'city-birthday party-garland',bunting(anchors));
      for (const [u,v] of BIRTHDAY.poles) put(layers.get(bucketOf(v)),'city-birthday party-garland',
        `<rect x="-2.5" y="-114" width="5" height="114" rx="2.5" ${paint('#fffaf2','#9a93cf')}/><circle cy="-116" r="5" fill="#ffd27a"/>`,grounded(u,v,0,1));
      const [u,v] = BIRTHDAY.cake;
      const table = put(layers.get(bucketOf(v)),'city-birthday',
        `<circle class="party-glow" cy="-110" r="165" fill="url(#gWarm)" pointer-events="none"/>${Scene.cake(0,0,age)}`,grounded(u,v,5,.52));
      cake = table.querySelector('.cake');
      cake.classList.add('map-control');
      cake.setAttribute('role','button');
      cake.setAttribute('tabindex','0');
      cake.setAttribute('aria-label','Праздничный торт — задуть свечи');
      watch(table);
      for (const [id,color,height] of BIRTHDAY.cars) {
        const car = cars.find(c=>c.id===id);
        if (car) put(car.g,'city-birthday car-balloon',partyBalloon(0,height,color,nodes.length));
      }
    }
    function blow() {
      if (!cake || cake.classList.contains('out')) return;
      const lit = cake, [u,v] = BIRTHDAY.cake, [x,y] = P(u,v,72);
      lit.classList.add('out');
      Scene.sound.object('cake');
      Scene.sound.birthday();
      say([u,v,40],'С днём рождения!');
      later(()=>sparkle(x,y,16,'#ffe0a8',95),250);
      // песенка длится около пяти секунд; на последней ноте ещё искры, потом гудят машины
      later(()=>sparkle(x,y,16,'#ffc4d8',120),4350);
      ['bip','fara','papa'].forEach((id,i)=>later(()=>Scene.sound.object(id),5300+i*480));
      later(()=>lit.classList.remove('out'),6800);
    }
    function release(balloon) {
      const node = balloon.querySelector('.floaty');
      if (!node || flying.has(node)) return;
      flying.add(node);
      Scene.sound.object('balloon');
      const pose = (x,y,turn,size) => `translate(${x}px,${y}px) rotate(${turn}deg) scale(${size})`;
      const frames = reduce
        ? [{opacity:1},{opacity:0,offset:.1},{opacity:0,offset:.9},{opacity:1}]
        : [{transform:pose(0,0,0,1),opacity:1},{transform:pose(34,-210,7,1),opacity:1,offset:.2},
          {transform:pose(-16,-520,-6,1),opacity:0,offset:.42},{transform:pose(0,0,0,0),opacity:0,offset:.43},
          {transform:pose(0,0,0,0),opacity:1,offset:.8},{transform:pose(0,0,0,1),opacity:1}];
      const flight = node.animate(frames,{duration:reduce?2200:4600,easing:'ease-in-out'});
      flight.onfinish = flight.oncancel = () => flying.delete(node);
    }
    return {set,blow,release};
  }

  // Altstadt: тесный ряд оштукатуренных домов, разные готические и барочные фронтоны.
  // Деревянная резьба принадлежит ставням, дверям и балконам.
  function oldTownHouse(u0, width, v1, h, rh, wall, kind, n) {
    const u1=u0+width, um=(u0+u1)/2, v0=v1-112, k=PF(v1), [x,y]=P(u0,v1);
    recordBuilding(u0,v0,u1,v1,h,wall,rh-10,'front');
    const roof='#a8736c', wood=['#866251','#537f79','#875f62','#69769a'][n%4], cream='#fff1d9';
    let body=`<polygon ${paint(mix(wall,'#8e9da8',.3))} points="${pts([P(u0,v0),P(u0,v1),P(u0,v1,h),P(u0,v0,h)])}"/>`;
    body+=`<polygon ${paint(dark(roof,.2))} points="${pts([P(um,v0,h+rh-10),P(um,v1,h+rh-10),P(u1,v1,h),P(u1,v0,h)])}"/>
      <polygon ${paint(roof)} points="${pts([P(u0,v0,h),P(u0,v1,h),P(um,v1,h+rh-10),P(um,v0,h+rh-10)])}"/>
      <polygon ${paint('#f5ece6','#b0a7ca')} points="${pts([P(um,v0,h+rh-10),P(um,v1,h+rh-10),P(um-13,v1,h+rh-28),P(um-13,v0,h+rh-28)])}"/>`;
    const w=width, mid=w/2;
    let top;
    if(kind==='stepped') {
      top=`M0,${-h}`;
      for(let i=0;i<4;i++) top+=` H${i*w/10} V${-h-(i+1)*rh/4} H${(i+1)*w/10}`;
      top+=` H${w*.6}`;
      for(let i=3;i>=0;i--) top+=` H${w-i*w/10} V${-h-i*rh/4}`;
      top+=` H${w}`;
    } else if(kind==='curved') {
      top=`M0,${-h} C${w*.3},${-h-2} ${w*.04},${-h-rh*.48} ${w*.29},${-h-rh*.5} C${w*.42},${-h-rh*.5} ${w*.26},${-h-rh} ${mid},${-h-rh} C${w*.74},${-h-rh} ${w*.58},${-h-rh*.5} ${w*.71},${-h-rh*.5} C${w*.96},${-h-rh*.48} ${w*.7},${-h-2} ${w},${-h}`;
    } else if(kind==='pinnacle') {
      top=`M0,${-h} L0,${-h-22} L8,${-h-12} L${w*.2},${-h-rh*.35} L${w*.2},${-h-rh*.55} L${w*.27},${-h-rh*.42} L${mid-6},${-h-rh+6} L${mid},${-h-rh-8} L${mid+6},${-h-rh+6} L${w*.73},${-h-rh*.42} L${w*.8},${-h-rh*.55} L${w*.8},${-h-rh*.35} L${w-8},${-h-12} L${w},${-h-22} L${w},${-h}`;
    } else top=`M0,${-h} L${mid-8},${-h-rh+8} V${-h-rh-6} H${mid+8} V${-h-rh+8} L${w},${-h}`;
    let front=`<path d="${top} V0 H0Z" ${paint(wall)} stroke="${cream}" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="${top}" stroke="${cream}" stroke-width="4" stroke-linejoin="round" fill="none"/>
      <path d="M3,-49 H${w-3} M3,${-h+5} H${w-3}" stroke="${cream}" stroke-width="3" opacity=".8"/>
      <rect x="3" y="-46" width="${w-6}" height="46" ${paint(mix(wall,'#9b8c81',.13))}/>`;
    // Три этажа с тонкими белыми наличниками, резные ставни у части окон.
    for(let row=0;row<3;row++)for(let col=0;col<3;col++) {
      const cx=16+col*(w-32)/2, wy=-h+18+row*(h-62)/3, ww=13,wh=23;
      front+=winSvg(cx-ww/2,wy,ww,wh,'rect',(row+col+n)%4!==0,cream);
      if((n+row+col)%3===0)for(const side of [-1,1]) {
        const sx=cx+side*12-3;
        front+=`<rect x="${sx}" y="${wy}" width="6" height="24" rx="1" fill="${wood}"/><path d="M${sx+3},${wy+7} l2,3 -2,3 -2,-3Z" fill="${cream}"/><path d="M${sx+1},${wy+17} h4 M${sx+1},${wy+20} h4" stroke="${cream}" stroke-width=".7" opacity=".6"/>`;
      }
      if(kind==='curved')front+=`<path d="M${cx-9},${wy-3} Q${cx-6},${wy-10} ${cx},${wy-7} Q${cx+6},${wy-10} ${cx+9},${wy-3}" stroke="${cream}" stroke-width="2" fill="none"/>`;
    }
    front+=winSvg(mid-8,-h-rh*.5,16,19,kind==='curved'?'arch':'rect',true,cream);
    // Арочные порталы и резная филёнчатая дверь.
    front+=`<path d="M${mid-12},0 V-25 A12,12 0 0 1 ${mid+12},-25 V0Z" fill="${wood}" stroke="${cream}" stroke-width="3"/>
      <path d="M${mid},-35 V-3 M${mid-8},-24 l6,6 -6,6 -3,-6Z M${mid+8},-24 l-6,6 6,6 3,-6Z" stroke="${cream}" stroke-width="1" fill="none" opacity=".8"/>
      <circle cx="${mid+4}" cy="-13" r="1.7" fill="#e9bb71"/>`;
    for(const cx of [16,w-16])front+=`<path class="win p" style="--d:#b7d4e5;--n:#ffd98a" d="M${cx-8},-4 V-26 A8,8 0 0 1 ${cx+8},-26 V-4Z" stroke="${cream}" stroke-width="2"/>`;
    if(n===1||n===5) {
      const by=-57;
      front+=`<path d="M9,${by} H${w-9} V${by+12} H9Z" fill="${wood}"/><path d="M8,${by-3} H${w-8}" stroke="${cream}" stroke-width="3"/>`;
      for(let i=0;i<9;i++){const bx=14+i*(w-28)/8;front+=`<path d="M${bx},${by+2} l2,3 -2,3 -2,-3Z" fill="${cream}"/>`;}
      front+=`<path d="M15,${by+12} q-3,10 9,13 M${w-15},${by+12} q3,10 -9,13" stroke="${wood}" stroke-width="4" fill="none"/>`;
    }
    // Пара резных завитков под карнизом, снежные шапки и тёплый фонарик.
    front+=`<path d="M10,${-h+8} q7,0 5,7 q-2,4 -5,0 M${w-10},${-h+8} q-7,0 -5,7 q2,4 5,0" stroke="${wood}" stroke-width="2" fill="none"/>
      <circle class="nightdot" cx="${mid+18}" cy="-28" r="7" fill="#ffdf94"/><rect x="${mid+15}" y="-33" width="6" height="10" rx="2" fill="#e9be73"/>`;
    body+=`<g transform="translate(${f(x)},${f(y)}) scale(${k.toFixed(3)})">${front}</g>`;
    return `<g class="tap house oldtown-house map-control" data-id="old-house" role="button" tabindex="0" aria-label="Старый город: дом ${n+1}">${body}</g>`;
  }
  function oldTown() {
    const palette=['#d9aa8b','#e2c76f','#9fbca5','#c68786','#b8cbd7','#e8c29a','#b8c88d','#dbadbd'];
    const kinds=['gothic','stepped','pinnacle','curved','curved','gothic','stepped','pinnacle'];
    const heights=[146,165,155,148,158,142,170,152];
    let n=0;
    for(const u0 of OLDTOWN_BLOCKS) {
      const end = u0+4*OLDTOWN_HOUSE_WIDTH;
      let ground=quad(u0,OLDTOWN_FRONT+4,end,300-BLOCK_EDGE,'#ddd3cd','#8581a4');
      // Камни мостовой в проекции, со сдвигом рядов.
      for(let v=172;v+10<=300-BLOCK_EDGE;v+=13)for(let u=u0+((v-172)/13%2)*14;u+24<=end;u+=28)
        ground+=`<polygon points="${pts([P(u,v),P(u+24,v),P(u+24,v+10),P(u,v+10)])}" ${paint((u-u0)%3?'#ece2d7':'#d7c9bd','#8c88aa')} stroke="#b6a8ad" stroke-width=".4"/>`;
      add(25,ground);
      for(let i=0;i<4;i++,n++) add(46,oldTownHouse(u0+i*OLDTOWN_HOUSE_WIDTH,OLDTOWN_HOUSE_WIDTH,OLDTOWN_FRONT,heights[n],55+(n%3)*10,palette[n],kinds[n],n));
    }
    const [x,y]=P(-540,210),k=PF(210);
    add(205,`<g class="tap map-control" data-id="old-fountain" role="button" tabindex="0" aria-label="Фонтан старого города" transform="translate(${f(x)},${f(y)}) scale(${k.toFixed(3)})">
      <ellipse cy="4" rx="32" ry="13" fill="#797b9c" opacity=".35"/>
      <ellipse rx="31" ry="13" fill="#b2afc1"/><ellipse cy="-4" rx="28" ry="10" fill="#dceaf5"/>
      <path d="M-7,-3 V-28 H7 V-3Z" fill="#ae9fa6"/><ellipse cy="-28" rx="18" ry="7" fill="#ccc1bd"/><ellipse cy="-31" rx="16" ry="5" fill="#e8f1f8"/>
      <circle cy="-47" r="8" fill="#cbb8a4"/><path class="fountain-water" d="M0,-45 Q-22,-48 -22,-10 M0,-45 Q22,-48 22,-10" fill="none" stroke="#b6e0f0" stroke-width="3"/>
      <path d="M-28,-5 Q0,-18 28,-5" fill="none" stroke="#fff5f0" stroke-width="3"/>
    </g>`);
    add(220,bench(-1020,220));add(220,bench(-420,220));add(220,lamp(-1125,220));add(220,lamp(-392,220));
    add(220,placeSign(-970,220,'Старый город','#79566b'));
  }

  function postOffice() {
    const [u,v] = POST.door;
    const building = shop(u-80,80,u+86,v,80,'#f1d8ba','#8c76bd','Почта',{id:'post-office'});
    add(126,building.replace('class="tap house"', 'class="tap house map-control" role="button" tabindex="0" aria-label="Почта — отправить фургон"'));
  }

  function schoolHouse() {
    const [u,v] = SCHOOL.door;
    const [x,y] = P(u,v), k = PF(v);
    add(1338,quad(2040+BLOCK_EDGE,1260+BLOCK_EDGE,2480-BLOCK_EDGE,1580-BLOCK_EDGE,'#e1ecef','#6778a1'));
    add(1440,quad(u-37,v,u+37,1580-BLOCK_EDGE,'#d7cbd1','#72729b')+
      parkingBay(PARKING_BAYS.find(bay=>bay.street===SCHOOL.stop[1])));
    const wings = box(2128,1350,2384,v,96,'#efbf9f','#659ba3',{id:'school',rh:28});
    const building = wings.replace('class="tap house"', 'class="tap house school-house map-control" role="button" tabindex="0" aria-label="Школа — отправить школьный автобус"');
    const entrance = `<g pointer-events="none" transform="translate(${f(x)},${f(y)}) scale(${k.toFixed(3)})">
      <path d="M-45,-100H45V-10H-45Z" ${paint('#f3d09f')}/>
      <path d="M-51,-99L0,-142 51,-99Z" ${paint('#568b98')}/>
      <path d="M-51,-99L0,-142 51,-99" fill="none" stroke="#fff5ed" stroke-width="5" stroke-linejoin="round"/>
      <circle cy="-115" r="13" fill="#fff5d9" stroke="#61818a" stroke-width="2"/>
      <path d="M0,-123v8l5,3" fill="none" stroke="#526981" stroke-width="2" stroke-linecap="round"/>
      <rect x="-40" y="-89" width="80" height="22" rx="6" fill="#fff3d4"/>
      <text x="0" y="-73" text-anchor="middle" font-size="16" font-weight="800" fill="#385a69">ШКОЛА</text>
      <rect x="-24" y="-58" width="48" height="55" rx="7" ${paint('#5d838c')}/>
      <path d="M0,-55V-4" stroke="#3d6270" stroke-width="3"/><path d="M-7,-26h3m8,0h3" stroke="#ffe0a6" stroke-width="2"/>
      <path d="M-29,-3h58m-63,5h68" stroke="#a49ba8" stroke-width="4" stroke-linecap="round"/>
    </g>`;
    add(1350,building.replace(/<\/g>$/,entrance+'</g>'));
    add(1487,fir(2134,1487,.76));
    add(1492,bench(2350,1492));
    add(1498,fence(2120,2180,1498,'#a5c9ca')+fence(2334,2398,1498,'#a5c9ca'));
  }
  function schoolStop(u,v,label) {
    const [x,y] = P(u,v), k = PF(v);
    return `<g class="school-stop" role="img" aria-label="${label}" transform="translate(${f(x)},${f(y)}) scale(${k.toFixed(3)})">
      <title>${label}</title><path d="M0,0V-45" stroke="#587684" stroke-width="4"/>
      <rect x="-13" y="-57" width="26" height="25" rx="6" fill="#fff7db" stroke="#718a8b" stroke-width="2"/>
      <rect x="-8" y="-51" width="16" height="12" rx="3" fill="#e6a544"/>
      <path d="M-5,-48H5v4H-5Z" fill="#fff3ce"/><path d="M-5,-39v2m10,-2v2" stroke="#555570" stroke-width="2"/>
    </g>`;
  }

  function extraDistricts() {
    const blocks=[[-1200,-760],[-760,-320],[1600,2040],[2040,2480],[2480,2920]]
      .map(([left,right])=>[left+BLOCK_EDGE,right-BLOCK_EDGE]);
    const colors=[['#ffccaf','#bc84b4'],['#bde7dd','#579ba9'],['#d5c8f6','#8c8ed1'],['#f5c2d4','#ab759c'],['#f9dfa6','#6c9ebd']];
    for (let row=0;row<5;row++) for (let col=0;col<blocks.length;col++) {
      const [u0,u1]=blocks[col], street=300+row*320, v0=street+BLOCK_EDGE, v1=street+320-BLOCK_EDGE;
      if (row===0 && (col===1 || col===2)) continue;
      if (row===3 && col===3) continue; // school
      if (row===1 && col===0) continue; // police station and its own parking court
      const park=(row===1 && (col===1 || col===3)) || (row===2 && col===2);
      if (park) {
        add(v0,quad(u0+8,v0+8,u1-8,v1-8,'#d7e9de','#637da1'));
        add(v0+15,pond((u0+u1)/2,v0+110,74,40));
        for (let i=0;i<5;i++) {
          const [u,v] = row===1 && col===1 && i===1 ? [-402,836] : [lerp(u0+30,u1-30,i/4),v0+30+(i%2)*(v1-v0-60)];
          add(v,i%2 ? fir(u,v,.85) : roundTree(u,v,.9));
        }
        add(v1-25,bench(u0+80,v1-25)); add(v1-20,lamp(u1-38,v1-20));
        add(v1-12,placeSign((u0+u1)/2,v1-12,row===2?'Тихий парк':'Снежный парк','#4d7b79'));
        continue;
      }
      for (let i=0;i<2;i++) {
        const w=112, u=i===0?u0+12:u1-12-w,[wall,roof]=colors[(row+col+i)%colors.length], h=76+((col+row+i)%3)*23;
        if (row===2 && col>=3 && i===0) {
          // Keep the sidewalk and the curb visible in front of both bus stops.
          add(1116,box(u,1116,u+w,1260-BLOCK_EDGE,54,wall,roof,{door:true,rh:18}));
        } else if ((row+col+i)%4===0) add(v0+35,town(u,v0+35,u+w,v1-32,h+25,wall,roof));
        else if ((row+col+i)%4===1) add(v0+45,gableV(u,v0+45,u+w,v1-36,h,44,wall,roof,{style:'round'}));
        else if ((row+col+i)%4===2) add(v0+50,box(u,v0+50,u+w,v1-32,h,wall,roof,{door:true}));
        else add(v0+50,shop(u,v0+50,u+w,v1-32,72,wall,roof,['Цветы','Игрушки','Кафе'][row%3]));
      }
      add(v1-15,roundTree(u1-16,v1-15,.65));
    }
    schoolHouse();
    add(1580-WALK_LINE,schoolStop(2289,1580-WALK_LINE,'Школьная остановка'));
    for (const stop of SCHOOL_STOPS) {
      const [u,v] = stop.point;
      add(v+BLOCK_EDGE,quad(u-70,v+BLOCK_EDGE,u+68,v+126,'#e1e9ed','#67799d'));
      add(v+WALK_LINE,schoolStop(u+52,v+WALK_LINE,'Школьная остановка: '+stop.name));
    }
    // Два общественных квартала: стоянки выходят на улицу 620.
    add(360,hospital());
    add(360,supermarket()); add(MARKET_PARK.v,parking(MARKET_PARK.u,MARKET_PARK.v,MARKET_PARK.count,false,MARKET_PARK.depth));
    add(542,quad(-670,542,-410,620-ROAD_HALF,'#becce3','#5b659b'));
    add(445,box(2995,445,3127,526,56,'#eac6a9','#9b86be',{door:true}));
    add(360,towWorkshop()); add(TOW_PARK.v,parking(TOW_PARK.u,TOW_PARK.v,TOW_PARK.count,true,TOW_PARK.depth,TOW_PARK.width));
    add(542,quad(TOW_PARK.u,542,TOW_PARK.u+TOW_PARK.width,620-ROAD_HALF,'#becce3','#5b659b'));
    add(BROKEN_CAR[1],recoveryCar()); add(REPAIR_BAY[1],recoveryCar(true));
    accidentSite();
    add(680,serviceStation('police'));
    add(678,monsterArena());
    airportBuildings();
    add(RACE.bounds[1],raceTrack());
    for (const call of FIRE_CALLS) add(call.point[1],rescueSite(call));
    for (const u of [-1200,-760,-320,1600,2040,2480,2920]) for (const v of [300,940,1260,1580]) add(v-WALK_LINE,tlight(u+WALK_LINE,v-WALK_LINE,u+','+v));
  }
  // спрайты постоянного размера масштабируются по глубине вокруг точки опоры
  const sk = fn => (u, v, ...rest) => { const [x, y] = P(u, v), k = PF(v); return `<g transform="translate(${f(x)},${f(y)}) scale(${k.toFixed(3)}) translate(${f(-x)},${f(-y)})">${fn(u, v, ...rest)}</g>`; };
  fir = sk(fir); lamp = sk(lamp); tlight = sk(tlight); bench = sk(bench); pump = sk(pump); snowman = sk(snowman); slide = sk(slide); mound = sk(mound); roundTree = sk(roundTree); fence = fence;

  // ---------- город ----------
  function buildCity() {
    layers.L = {};
    mapBuildings.length = 0;
    const r = rng(5);
    // север: лес и сказочные домики
    for (let i = 0; i < 30; i++) {
      const u = -560 + i * 80 + r() * 40, v = 30 + r() * 120;
      if ((u > -1210 && u < -340) || (u > 200 && u < 360) || (u > 700 && u < 960) || (u > 1080 && u < 1320) || VSTREETS.some(x => Math.abs(x - u) < 70)) continue;
      add(v, r() > .3 ? fir(u, v, .9 + r() * .5) : roundTree(u, v, .9));
    }
    add(136, gableV(220, 136, 340, 210, 66, 52, '#c98b65', '#fff3f6', { icing: true, candy: true, frame: '#ff8db9', doorColor: '#ff6b7d', trim: '#ffffff', id: 'ginger' }));
    add(220, fence(210, 350, 220, '#ffb3c6'));
    add(140, tower(785, 174, 42, 104, '#d9c8ff', '#7d6fd8', { flag: '#ffd27a' }));
    add(145, gableV(850, 145, 920, 220, 84, 48, '#cfe4ff', '#e97896', { style: 'arch' }));
    add(145, town(1100, 145, 1190, 220, 150, '#ffcc9e', '#6f83cf', { timber: '#c98b65' }));
    add(145, town(1210, 145, 1300, 220, 128, '#a4efde', '#ee9b76'));

    // ряд 1
    add(400, box(-210, 400, 20, 536, 74, '#eec9b2', '#7d86d0', { door: 'wide', id: 'garage', doorColor: '#ffe9a8' }));
    add(540, fence(-210, 20, 540, '#fffaf2'));
    add(440, town(200, 440, 290, 520, 160, '#ffb0bc', '#5b6ac0'));
    add(430, gableV(314, 435, 440, 520, 90, 56, '#d9b9ff', '#419fae', { style: 'rect' }));
    add(400, shop(680, 410, 840, 500, 84, '#fff0c2', '#ff6b7d', 'Пекарня'));
    add(500,quad(684,500,836,620-ROAD_HALF,'#d0d8e8','#747da4'));
    add(430, tower(884, 470, 38, 120, '#ffe0bd', '#419fae', { flag: '#8fd0ff' }));
    add(378, fence(1078, 1285, 378, '#ffb35c'));
    add(415, constructionSite());

    // ряд 2
    add(700, box(-188, 700, 40, 850, 80, '#a4efde', '#ff8db9', { door: true, id: 'kita', chimney: false }));
    add(780,quad(-242,780,-190,940-ROAD_HALF,'#d0d8e8','#747da4'));
    add(856, slide(-150, 856)); add(858, fence(-185, 40, 858, '#ffd27a'));
    add(640, pond(330, 780, 110, 62));
    add(710, fir(220, 710, 1.1)); add(706, roundTree(300, 706, .9)); add(856, roundTree(470, 856, .9)); add(856, fir(220, 856, .9)); add(760, roundTree(200, 780, .8));
    add(856, bench(380, 856)); add(850, snowman(270, 850));
    add(680, serviceStation('fire'));
    add(720, box(1080, 720, 1300, 800, 20, '#e9edff', '#e9edff', { flat: true, id: 'station' }));
    add(800,quad(1000+ROAD_HALF,802,1285,940-ROAD_HALF,'#d0d8e8','#747da4'));
    add(PUMP[1], pump(...PUMP, true)); add(846, pump(1220, 846));
    add(700, shop(1310, 720, 1440, 860, 70, '#e3f1ff', '#419fae', 'Тёплый бак', { id: 'station' }));

    // южные кварталы — разные дома
    const kinds = ['gable', 'town', 'shop', 'ginger', 'tower', 'box', 'town2'];
    const walls = [['#ffe0bd', '#ee9b76'], ['#babffb', '#e97896'], ['#ffb0bc', '#5b6ac0'], ['#d9b9ff', '#419fae'], ['#a4efde', '#df719c'], ['#fff0c2', '#6f83cf']];
    const labels = ['Игрушки', 'Цветы', 'Почта', 'Кафе'];
    const U = [[-268, 68], [172, 508], [612, 948], [1052, 1548]];
    let k = 0;
    for (const [v0, v1] of [[992, 1208], [1312, 1528], [1632, 1848]]) {
      for (const [ua, ub] of U) {
        let u = ua + 14;
        while (u < ub - 90) {
          const kind = kinds[k % kinds.length], [wall, roof] = walls[(k * 5) % walls.length];
          const w = kind === 'town' || kind === 'town2' ? 96 : kind === 'tower' ? 90 : 130 + (k % 3) * 14;
          if (u + w > ub - 10) break;
          const bv1 = v1 - 46, bv0 = Math.max(v0===992?1080:v0+30,bv1 - 84 - (k % 3) * 8);
          const inset = BLOCK_EDGE-52;
          const fit = x => ua+inset+(x-ua)*(ub-ua-2*inset)/(ub-ua);
          const left = fit(u), right = fit(u+w);
          // Открытая площадка у подъезда к эвакуатору.
          if (v0===992 && ua===-268 && kind==='town') {
            add(bv0,quad(left,bv0,right,bv1,'#e6e9f4','#9295bf'));
          } else if (kind === 'gable') add(bv0, gableV(left, bv0, right, bv1, 78 + (k % 2) * 16, 50, wall, roof));
          else if (kind === 'town') add(bv0, town(left, bv0, right, bv1, 150, wall, roof, { timber: k % 2 ? '#c98b65' : null }));
          else if (kind === 'town2') add(bv0, town(left, bv0, right, bv1, 124, wall, roof, { style: 'rect' }));
          else if (kind === 'shop') add(bv0, shop(left, bv0 + 10, right, bv1, 80, wall, roof, labels[k % labels.length]));
          else if (kind === 'ginger') add(bv0, gableV(left, bv0 + 10, right, bv1, 64, 50, '#c98b65', '#fff3f6', { icing: true, candy: true, frame: '#ff8db9', doorColor: '#ff6b7d', id: 'ginger' }));
          else if (kind === 'tower') add(bv0, tower((left+right)/2, (bv0 + bv1) / 2, 34, 112, wall, roof));
          else add(bv0, box(left, bv0 + 10, right, bv1, 74, wall, roof, { door: true, chimney: true }));
          if (k % 3 === 1) add(bv1 + 12, roundTree(Math.min(right+12,ub-inset-8), bv1 + 12, .8));
          if (k % 4 === 0) add(bv1 + 16, fence(left, right, bv1 + 16));
          u += w + 34 + (k % 2) * 16; k++;
        }
      }
    }
    extraDistricts();
    oldTown();
    postOffice();
    // фонари вдоль улиц
    const strung = new Set();
    for (const v of HSTREETS) for (let u = v>=1260?-1080:-1300; u < 3100; u += 220) {
      const coversGarage = Object.values(GARAGES).some(({street,width,bays})=>
        v===street && bays.some(([bay])=>Math.abs(u-bay)<width/2+8));
      const coversDriveway = v === 620 && ((u > -720 && u < -380)
        || [ACCIDENT.policeBay,ACCIDENT.ambulanceBay].some(([bay])=>Math.abs(u-bay)<38));
      const coversParking = PARKING_BAYS.some(bay=>bay.street===v && bay.side<0 && u>=bay.u0 && u<=bay.u1);
      if (!coversGarage && !coversDriveway && !coversParking && !VSTREETS.some(x => Math.abs(x - u) < BLOCK_EDGE+12) && Math.hypot(u - PLAZA[0], v - PLAZA[1]) > 170) {
        add(v - WALK_LINE, lamp(u, v - WALK_LINE));
        strung.add(u+','+v);
        if (strung.has((u-220)+','+v) && !VSTREETS.some(x => x > u-220 && x < u)) add(v - WALK_LINE, lampGarland(u-220, u, v - WALK_LINE));
      }
    }
    // светофоры
    const lights = [[120, 300], [1000, 300], [120, 940], [560, 940], [1000, 940], [120, 620], [1000, 620]];
    for (const [u, v] of lights) add(v - WALK_LINE, tlight(u + WALK_LINE, v - WALK_LINE, u + ',' + v));
    add(300-WALK_LINE, semyonSprite(560+WALK_LINE,300-WALK_LINE));
    // стоящие герои
    add(SNOWBANK[1], roadSnow());
    add(530, sprite('kovshik', 1100, 530, .43, { face: 'happy' }, true));
    add(CROSSING.north, crossingButton());
    add(CROSSING.north, sprite('puppy', CROSSING.u, CROSSING.north, .64));
  }

  // ---------- маршруты ----------
  function ring(cu, cv, r, n = 32) { const a = []; for (let i = 0; i < n; i++) { const t = -i / n * Math.PI * 2; a.push([cu + Math.cos(t) * r, cv + Math.sin(t) * r]); } return a; }
  const MAIN = [[138, 318], [982, 318], [982, 922], [138, 922]];
  const CIRCLE = ring(...PLAZA, 112);
  const DISTRICT_ROUTES = {
    center: [[1000,300],[120,300],[120,940],[1000,940]],
    oldtown: [[-1182,318],[-338,318],[-338,922],[-1182,922]],
    post: [[120,300],[-1200,300],[-1200,620],[120,620]],
    westPark: [[-742,638],[102,638],[102,1242],[-742,1242]],
    south: [[578,1278],[1582,1278],[1582,1562],[578,1562]],
    hospital: [[1618,318],[2902,318],[2902,922],[1618,922]],
    eastPark: [[2058,638],[2462,638],[2462,1242],[2058,1242]],
    school: [[2040,940],[2920,940],[2920,1580],[2040,1580]],
    eastHomes: [[2498,958],[2902,958],[2902,1562],[2498,1562]],
    // Против движения южного круга: здесь никто не едет впереди, и такси есть где разогнаться.
    raceTaxi: [[1618,1242],[102,1242],[102,1598],[1618,1598]],
  };
  const DISTRICT_CARS = [
    {id:'limousine',kind:'limousine',label:'Лимузин — остановить или поехать',route:'center',speed:76,scale:.38,at:205,sound:'fara'},
    {id:'teslaPink',kind:'tesla',label:'Розовая Tesla',route:'center',speed:82,scale:.38,at:430,color:'#e369a5'},
    {id:'teslaPurple',kind:'tesla',label:'Фиолетовая Tesla',route:'westPark',speed:80,scale:.38,at:1010,color:'#9560d2'},
    {id:'teslaBlue',kind:'tesla',label:'Синяя Tesla',route:'center',speed:74,scale:.38,at:1900,color:'#4b80d9'},
    {id:'camper',kind:'camper',label:'Машина-дом — остановить или поехать',route:'center',speed:70,scale:.38,at:2060,sound:'ryzhik'},
    {id:'oldBus',kind:'bus',label:'Автобус старого города',route:'oldtown',speed:58,scale:.29,at:80},
    {id:'westMint',kind:'fara',label:'Мятная машинка у парка',route:'westPark',speed:64,scale:.34,at:350,color:'#75bfa9'},
    {id:'westTaxi',kind:'bip',label:'Жёлтое такси',route:'westPark',speed:82,scale:.32,at:1750,color:'#e6bc62',taxi:true},
    {id:'southRose',kind:'fara',label:'Розовая машинка южных улиц',route:'south',speed:69,scale:.34,at:200,color:'#e2a2b9'},
    {id:'southBlue',kind:'bip',label:'Голубая машинка южных улиц',route:'south',speed:77,scale:.32,at:1400,color:'#88aee0'},
    {id:'eastBus',kind:'bus',label:'Автобус восточных кварталов',route:'hospital',speed:62,scale:.29,at:200},
    {id:'eastVan',kind:'ryzhik',label:'Фургончик доставки',route:'hospital',speed:74,scale:.32,at:1800,color:'#dfa480'},
    {id:'parkCar',kind:'fara',label:'Сиреневая машинка у парка',route:'eastPark',speed:60,scale:.33,at:650,color:'#b3a5d6'},
    {id:'treeTruck',kind:'truck',label:'Грузовик с ёлками',route:'eastHomes',speed:49,scale:.29,at:600},
  ];
  // Каждое нажатие — следующая передача, после последней машина останавливается.
  const TAXI_GEARS = [
    {speed:92,say:'Поехали!',sound:'hrum'},
    {speed:215,say:'Быстрее!',sound:'flake'},
    {speed:46,say:'Медленнее…',sound:'bip'},
  ];
  const CARS = [
    ...DISTRICT_CARS.map(c=>({...c,face:'happy',traffic:true,go:true})),
    {id:'postVan',kind:'ryzhik',label:'Почтовый фургон — развезти посылки',route:'post',
      speed:116,scale:.39,start:POST.stop,color:'#9b87c8',face:'happy',traffic:true,go:false},
    {id:'raceTaxi',kind:'racetaxi',label:'Гоночное такси — поехать, быстрее, медленнее, стоп',route:'raceTaxi',
      speed:TAXI_GEARS[0].speed,gears:TAXI_GEARS,gear:0,scale:.38,start:[700,1242],face:'happy',traffic:true,go:false},
    {id:'schoolBus',kind:'bus',label:'Школьный автобус — начать рейс',route:'school',
      speed:117,scale:.32,start:SCHOOL.stop,face:'happy',traffic:true,go:false},
    ...GARAGES.ambulance.bays.map(([u,id],i)=>({id,label:'Скорая номер '+(i+1),garage:'ambulance',
      home:[u,GARAGES.ambulance.front-63],exitY:620,speed:140,scale:.34,at:0,face:'happy'})),
    { id: 'towTruck', label: 'Эвакуатор', service: 'tow', home: [-1540,516], exitY:620, speed:110, scale:TOW_SCALE, at:0, face:'happy' },
    ...GARAGES.police.bays.map(([u,id,kind],i)=>({
      id,kind,label:kind==='minibus'?'Полицейский микроавтобус':'Полицейская машина '+(i+1),
      service:'police',garage:'police',home:[u,GARAGES.police.front-63],exitY:922,speed:138,scale:.34,at:0,face:'happy',
    })),
    ...GARAGES.fire.bays.map(([u,id],i)=>({id,label:i===2?'Пожарная Динь-Дон':'Пожарная машина '+(i+1),
      service:'fire',garage:'fire',home:[u,GARAGES.fire.front-63],exitY:922,speed:145,scale:.34,at:0,face:'happy'})),
    ...[[3076,'monsterA','#e6a155','Рыжий Гром'],[3166,'monsterB','#75bca8','Мятный Прыгун'],[3256,'monsterC','#a58bcd','Фиолетовый Вихрь']].map(([u,id,color,name])=>({id,label:'Монстр-трак «'+name+'»',service:'monster',home:[u,737],exitY:762,speed:155,scale:.32,at:0,face:'happy',color})),
    { id: 'bip', speed: 84, scale: .42, at: 548, face: 'happy' },
    { id: 'ryzhik', speed: 55, scale: .36, at: 0, face: 'happy', ring: true },
    { id: 'papa', speed: 66, scale: .36, at: 1725, face: 'happy' },
    { id: 'fara', speed: 74, scale: .36, at: 2160, face: 'calm' },
    { id: 'quarryDump', speed: 46, scale: .40, at: 1585, face: 'happy', label: 'Карьерный самосвал' },
    { id: 'quarryTractor', speed: 34, scale: .38, at: 2030, face: 'happy', label: 'Карьерный трактор' },
  ];

  function laneOffset(segment) {
    if (segment.dv === 0) {
      const v = HSTREETS.find(v=>Math.abs(segment.v-v)<=22);
      if (v !== undefined) return [0,v+segment.du*LANE-segment.v];
    }
    if (segment.du === 0) {
      const u = VSTREETS.find(u=>Math.abs(segment.u-u)<=22);
      if (u !== undefined) return [u-segment.dv*LANE-segment.u,0];
    }
    return [0,0];
  }
  function makePath(points, loop = false, streets = false) {
    let length = 0;
    const ends = loop ? [...points.slice(1), points[0]] : points.slice(1);
    const segments = ends.flatMap(([u, v], i) => {
      const [x, y] = points[i], size = Math.hypot(u - x, v - y);
      if (!size) return [];
      const segment = { u: x, v: y, du: (u - x) / size, dv: (v - y) / size, from: length, size };
      length += size;
      return [segment];
    });
    const offsets = segments.map(s=>streets?laneOffset(s):[0,0]);
    const neighbors = (i,step) => offsets[loop ? (i+step+offsets.length)%offsets.length : i+step];
    const join = (current,other) => other ? current.map((a,i)=>{
      const b = other[i];
      if (!a || !b) return a+b;
      return (a+b)/2;
    }) : [0,0];
    segments.forEach((s,i)=>{
      s.lane = offsets[i];
      s.entry = join(s.lane,neighbors(i,-1));
      s.exit = join(s.lane,neighbors(i,1));
    });
    return { segments, length, loop };
  }
  const road = makePath(MAIN,true,true), circleRoad = makePath(CIRCLE,true);
  const RACE_PATH = makePath(Array.from({length:RACE.samples},(_,i)=>racePoint(i/RACE.samples)),true);
  const districtRoads = Object.fromEntries(Object.entries(DISTRICT_ROUTES).map(([id,points])=>[id,makePath(points,true,true)]));
  const wrapDistance = (d, length) => ((d % length) + length) % length;
  function posAt(path, distance) {
    const d = path.loop ? wrapDistance(distance, path.length) : Math.min(distance, path.length);
    const s = path.segments.find(seg => d < seg.from + seg.size) || path.segments.at(-1);
    const local = d-s.from, transition = Math.min(68,s.size/2);
    const from = Math.max(0,1-local/transition), to = Math.max(0,1-(s.size-local)/transition);
    const laneU = s.lane[0]+(s.entry[0]-s.lane[0])*from+(s.exit[0]-s.lane[0])*to;
    const laneV = s.lane[1]+(s.entry[1]-s.lane[1])*from+(s.exit[1]-s.lane[1])*to;
    return { u:s.u+local*s.du, v:s.v+local*s.dv, du:s.du, dv:s.dv, laneU,laneV,path,d };
  }
  function distanceAt(path, [u, v]) {
    let distance = 0, best = Infinity;
    for (const s of path.segments) {
      const offset = Math.max(0, Math.min(s.size, (u - s.u) * s.du + (v - s.v) * s.dv));
      const error = Math.hypot(u - s.u - offset * s.du, v - s.v - offset * s.dv);
      if (error < best) { best = error; distance = s.from + offset; }
    }
    return distance;
  }

  function schoolBusArt(view) {
    if (view!=='side') return trafficLargeFB('bus',view).replaceAll('#ef94ab','#53647c');
    const windows = SCHOOL_KIDS.map((kid,i)=>{
      const x = -148+i*49;
      return `<rect x="${x}" y="-145" width="42" height="48" rx="7" fill="url(#gWin)"/>
        <g class="school-passenger" visibility="hidden">
          <circle cx="${x+21}" cy="-117" r="11" fill="${kid.skin}"/>
          <path d="M${x+9},-121q12,-18 24,0Z" fill="${kid.accent}"/>
          <path d="M${x+17},-116h1m6,0h1" stroke="#433957" stroke-width="2" stroke-linecap="round"/>
        </g>`;
    }).join('');
    return `<g class="char bus" data-id="schoolBus"><g class="mover">
      <ellipse cy="2" rx="168" ry="12" fill="#4c5aa6" opacity=".27"/>
      <path d="M-167,-42V-144Q-167,-164 -145,-164H140Q165,-164 171,-133L176,-42Q177,-19 153,-19H-147Q-167,-19 -167,-42Z" fill="#ffca59"/>
      <path d="M-163,-81H174m-337,16H174" stroke="#53647c" stroke-width="7"/>
      ${windows}
      <rect x="121" y="-145" width="42" height="51" rx="8" fill="url(#gWin)"/>
      ${Scene.face('happy',142,-123,146,-60,.53)}
      <g class="school-bus-door">
        <rect x="55" y="-145" width="56" height="117" rx="8" fill="#d8943e"/>
        <g class="school-door-closed"><rect x="59" y="-141" width="48" height="108" rx="6" fill="#ffd675"/>
          <rect x="63" y="-136" width="18" height="49" rx="4" fill="url(#gWin)"/><rect x="85" y="-136" width="18" height="49" rx="4" fill="url(#gWin)"/>
          <path d="M83,-138V-34" stroke="#ba7d43" stroke-width="2"/></g>
        <g class="school-door-open"><rect x="59" y="-141" width="48" height="108" rx="5" fill="#594e67"/>
          <path d="M61,-56h44m-44,10h44m-44,10h44" stroke="#efc071" stroke-width="3"/></g>
      </g>
      <rect x="-163" y="-54" width="15" height="11" rx="4" fill="#f57b7b"/>
      <rect x="160" y="-54" width="14" height="11" rx="4" fill="#fff4c2"/>
      ${[-106,122].map(x=>`<g class="wheel" transform="translate(${x},-18)"><circle r="23" fill="#393652"/><circle r="10" fill="#a0a9c5"/><circle r="4" fill="#e5e8ee"/></g>`).join('')}
    </g></g>`;
  }

  function limousineArt(view) {
    const body = '#884365', roof = '#613451', trim = '#f4cc94';
    const front = view === 'front';
    if (view !== 'side') {
      return `<g class="fb ${view}">
        <ellipse cy="4" rx="83" ry="12" fill="#4c5aa6" opacity=".28"/>
        <path d="M-66,-36v31m132,-31v31" stroke="#382d47" stroke-width="20" stroke-linecap="round"/>
        <path d="M-74,-23Q-81,-54 -57,-69L-40,-102Q-34,-115 -19,-115H19Q34,-115 40,-102L57,-69Q81,-54 74,-23Q72,-15 62,-15H-62Q-72,-15 -74,-23Z" fill="${body}"/>
        <path d="M-50,-71L-35,-101Q-30,-108 -18,-108H18Q30,-108 35,-101L50,-71Z" fill="${roof}"/>
        <path d="M-43,-75L-30,-99Q-26,-103 -18,-103H18Q26,-103 30,-99L43,-75Z" fill="url(#gWin)"/>
        ${front ? Scene.face('happy',0,-87,0,-61,.62) : ''}
        <path d="M-66,-61H66" stroke="${trim}" stroke-width="3" stroke-linecap="round"/>
        <path d="M-61,-43h21m80,0h21" stroke="${front ? '#fff1be' : '#ff8597'}" stroke-width="9" stroke-linecap="round"/>
        ${front ? `<rect x="-21" y="-49" width="42" height="24" rx="6" fill="${roof}"/>
          <path d="M-13,-44v14m9,-14v14m8,-14v14m9,-14v14" stroke="${trim}" stroke-width="2.5"/>
          <circle class="hlg" cx="-51" cy="-43" r="32" fill="url(#gWarm)"/><circle class="hlg" cx="51" cy="-43" r="32" fill="url(#gWarm)"/>`
        : `<rect x="-16" y="-42" width="32" height="12" rx="3" fill="#fff1d2"/>`}
        <path d="M-66,-21H66" stroke="${trim}" stroke-width="4" stroke-linecap="round"/>
      </g>`;
    }
    return `<g class="char limousine"><g class="mover"><g class="body">
      <ellipse cy="4" rx="184" ry="11" fill="#4c5aa6" opacity=".28"/>
      <path d="M-180,-29V-57Q-180,-68 -167,-69L-149,-71L-134,-99Q-126,-115 -106,-115H62Q79,-115 90,-101L113,-72L157,-67Q180,-64 182,-48V-29Q182,-19 170,-19H-168Q-180,-19 -180,-29Z" fill="${body}"/>
      <path d="M-149,-71L-134,-99Q-126,-115 -106,-115H62Q79,-115 90,-101L113,-72Z" fill="${roof}"/>
      <path d="M-137,-77L-125,-98Q-120,-106 -108,-106H-86V-77Z
        M-78,-106H-25V-77H-78Z M-17,-106H40V-77H-17Z
        M48,-106H61Q72,-106 81,-95L96,-77H48Z" fill="url(#gWin)"/>
      <path d="M-172,-68H111Q147,-68 169,-61" fill="none" stroke="${trim}" stroke-width="3.5" stroke-linecap="round"/>
      <path d="M-166,-32H170" stroke="${roof}" stroke-width="7" stroke-linecap="round" opacity=".55"/>
      <path d="M-80,-54h11m48,0h11m56,0h11M-177,-53h10" stroke="${trim}" stroke-width="4" stroke-linecap="round"/>
      <path d="M-177,-48h12" stroke="#ff8597" stroke-width="7" stroke-linecap="round"/>
      <path d="M165,-53h13" stroke="#fff1be" stroke-width="8" stroke-linecap="round"/>
      <circle class="hlg" cx="172" cy="-51" r="31" fill="url(#gWarm)"/>
      ${[-116,119].map(x=>`<g transform="translate(${x},-18)">
        <circle r="22" fill="#342b46"/><circle r="13" fill="#efd5ad"/>
        <path class="spin" d="M-9,0H9M0,-9V9" stroke="#9c7d80" stroke-width="3" stroke-linecap="round"/>
        <circle r="3.5" fill="#fff0ca"/>
      </g>`).join('')}
    </g></g></g>`;
  }

  function teslaArt(color, view) {
    const glass = '#434463', reflection = '#c9e6f4', tire = '#2c2d48';
    const shade = mix(color,'#30284e',.38), highlight = mix(color,'#fff2eb',.48);
    if (view === 'side') {
      return `<g class="char tesla"><g class="mover"><g class="body">
        <ellipse cy="4" rx="113" ry="10" fill="#4c5aa6" opacity=".28"/>
        <path d="M-112,-27V-52Q-112,-62 -98,-64L-81,-67Q-53,-101 -20,-109Q4,-115 29,-107Q48,-100 71,-72L98,-65Q115,-59 116,-45V-29Q115,-19 105,-18H-100Q-112,-18 -112,-27Z" fill="${color}"/>
        <path d="M-76,-68Q-46,-103 -12,-106Q12,-110 31,-101Q48,-91 64,-73L-74,-68Z" fill="${glass}"/>
        <path d="M-64,-73Q-37,-99 -9,-101L-15,-74Z M-2,-101Q17,-102 30,-96Q44,-87 54,-77L-8,-74Z" fill="${reflection}" opacity=".72"/>
        <path d="M-104,-42Q-40,-31 25,-36L111,-44V-30Q110,-23 102,-23H-100Q-105,-23 -104,-29Z" fill="${shade}"/>
        <path d="M-84,-62Q-18,-58 66,-66L95,-61" fill="none" stroke="${highlight}" stroke-width="4" stroke-linecap="round"/>
        <path d="M-49,-56h12m37,-2h12" stroke="${shade}" stroke-width="3.5" stroke-linecap="round"/>
        <path d="M-109,-55h15l8,5-21,2Z" fill="#ffb3bf"/>
        <path d="M91,-59l20,6 3,8-16,-4Z" fill="#fff9dc"/>
        <circle class="hlg" cx="105" cy="-51" r="31" fill="url(#gWarm)"/>
        ${[-67,68].map(x=>`<g transform="translate(${x},-18)">
          <circle r="22" fill="${tire}"/><circle r="14" fill="#adbbd1"/>
          <path class="spin" d="M-10,0H10M0,-10V10M-7,-7L7,7M7,-7L-7,7" stroke="#525878" stroke-width="2.7" stroke-linecap="round"/>
          <circle r="4" fill="#e1e9f4"/>
        </g>`).join('')}
      </g></g></g>`;
    }

    const front = view === 'front';
    return `<g class="fb ${view}">
      <ellipse cy="4" rx="77" ry="11" fill="#4c5aa6" opacity=".28"/>
      <path d="M-60,-27V-7M60,-27V-7" stroke="${tire}" stroke-width="20" stroke-linecap="round"/>
      <path d="M-73,-28Q-76,-50 -54,-69L-40,-96Q-36,-108 -18,-111H18Q36,-108 40,-96L54,-69Q76,-50 73,-28Q72,-17 60,-17H-60Q-72,-17 -73,-28Z" fill="${color}"/>
      <path d="M-49,-72L-34,-99Q-29,-107 -16,-107H16Q29,-107 34,-99L49,-72Z" fill="${glass}"/>
      <path d="M-40,-77L-29,-97Q-25,-102 -15,-102H15Q25,-102 29,-97L40,-77Z" fill="${reflection}" opacity=".72"/>
      <path d="M-59,-65Q0,-54 59,-65" fill="none" stroke="${highlight}" stroke-width="4" stroke-linecap="round"/>
      ${front ? `${Scene.face('happy',0,-88,0,-58,.65)}
        <path d="M-66,-55q15,2 28,12l-23,-3Z M66,-55q-15,2 -28,12l23,-3Z" fill="#fff9dc"/>
        <path d="M-7,-46q7,-4 14,0M0,-47v9" fill="none" stroke="#eef3fc" stroke-width="2.5" stroke-linecap="round"/>
        <path d="M-35,-28h70l-8,6h-54Z" fill="${shade}"/>
        <circle class="hlg" cx="-53" cy="-49" r="29" fill="url(#gWarm)"/><circle class="hlg" cx="53" cy="-49" r="29" fill="url(#gWarm)"/>`
      : `<path d="M-65,-57l23,4 9,7-29,-3Z M65,-57l-23,4-9,7 29,-3Z" fill="#ff98ad"/>
        <rect x="-16" y="-42" width="32" height="11" rx="3" fill="#f3eff8"/>
        <path d="M-56,-24H56" stroke="${shade}" stroke-width="4" stroke-linecap="round"/>`}
    </g>`;
  }

  // Гоночное такси: низкий клин, шашечки по борту и антикрыло сзади.
  function raceTaxiArt(view) {
    const body = '#ffc62e', shade = '#e2932f', light = '#ffe894', dark = '#3b3550', glass = '#4a4a6c', shine = '#c9e6f4';
    const checks = (x,y,n,size) => `<rect x="${x}" y="${y}" width="${n*size}" height="${size*2}" fill="#fff8df"/><path d="${
      Array.from({length:n},(_,i)=>`M${x+i*size},${y+(i%2)*size}h${size}v${size}h${-size}Z`).join('')}" fill="${dark}"/>`;
    if (view === 'side') {
      return `<g class="char racetaxi"><g class="mover">
        <rect x="-150" y="-145" width="300" height="170" fill="transparent"/>
        <g class="speed-lines" stroke="#fffdf2" stroke-width="6" stroke-linecap="round"><path d="M-138,-84h-58"/><path d="M-130,-56h-92"/><path d="M-136,-28h-50"/></g>
        <g class="body">
        <ellipse cy="4" rx="122" ry="10" fill="#4c5aa6" opacity=".28"/>
        <path d="M-92,-60L-98,-98M-70,-62L-78,-98" stroke="${dark}" stroke-width="7" stroke-linecap="round"/>
        <path d="M-124,-108L-56,-101Q-51,-100 -52,-95L-53,-92L-124,-96Q-128,-97 -128,-102T-124,-108Z" fill="${body}" stroke="${shade}" stroke-width="2"/>
        <rect x="-131" y="-117" width="13" height="32" rx="4" fill="${dark}"/>
        <path d="M-116,-24V-52Q-116,-62 -104,-63L-62,-67Q-36,-93 -8,-95Q18,-95 44,-68L92,-52Q116,-43 120,-28Q121,-17 110,-17H-108Q-116,-17 -116,-24Z" fill="${body}"/>
        <path d="M-52,-68Q-30,-88 -6,-89Q14,-89 33,-69Z" fill="${glass}"/>
        <path d="M-42,-70Q-25,-83 -9,-84L-11,-70ZM-3,-84Q11,-84 23,-71L-4,-70Z" fill="${shine}" opacity=".75"/>
        <path d="M-114,-27H119Q119,-17 110,-17H-108Q-114,-17 -114,-27Z" fill="${dark}"/>
        <path d="M48,-63L90,-49" stroke="${light}" stroke-width="5" stroke-linecap="round"/>
        ${checks(-36,-55,9,8)}
        <path d="M-116,-50h11" stroke="#ff7d8c" stroke-width="8" stroke-linecap="round"/>
        <path d="M94,-45l17,8 2,6-20,-4Z" fill="#fff9dc"/>
        <circle class="hlg" cx="108" cy="-38" r="31" fill="url(#gWarm)"/>
        <rect x="-26" y="-111" width="40" height="17" rx="5" fill="#fff0c1" stroke="${shade}" stroke-width="1.5"/>
        <path d="M-20,-108h7v6h-7Zm14,0h7v6h-7Zm-7,6h7v6h-7Zm14,0h7v6h-7Z" fill="${dark}"/>
        ${[[-72,25],[74,23]].map(([x,r])=>`<g transform="translate(${x},${3-r})">
          <circle r="${r}" fill="#2c2d48"/><circle r="${r-9}" fill="#f4dd9b"/>
          <path class="spin" d="M-11,0H11M0,-11V11M-8,-8L8,8M8,-8L-8,8" stroke="#7c5b45" stroke-width="3" stroke-linecap="round"/>
          <circle r="4.5" fill="#ef6f6a"/>
        </g>`).join('')}
      </g></g></g>`;
    }

    const front = view === 'front';
    const wing = `<path d="M-42,-60V-104M42,-60V-104" stroke="${dark}" stroke-width="8" stroke-linecap="round"/>
      <rect x="-80" y="-114" width="160" height="14" rx="5" fill="${body}" stroke="${shade}" stroke-width="2"/>
      <rect x="-86" y="-121" width="10" height="33" rx="4" fill="${dark}"/><rect x="76" y="-121" width="10" height="33" rx="4" fill="${dark}"/>`;
    const sign = `<rect x="-22" y="-111" width="44" height="17" rx="5" fill="#fff0c1" stroke="${shade}" stroke-width="1.5"/>
      <path d="M-14,-108h7v6h-7Zm14,0h7v6h-7Zm-7,6h7v6h-7Zm14,0h7v6h-7Z" fill="${dark}"/>`;
    return `<g class="fb ${view}">
      <rect x="-105" y="-145" width="210" height="170" fill="transparent"/>
      <ellipse cy="4" rx="86" ry="11" fill="#4c5aa6" opacity=".28"/>
      ${front ? wing : ''}
      <path d="M-68,-26V-8M68,-26V-8" stroke="#2c2d48" stroke-width="25" stroke-linecap="round"/>
      <path d="M-82,-26Q-84,-50 -58,-59L-38,-85Q-33,-94 -18,-95H18Q33,-94 38,-85L58,-59Q84,-50 82,-26Q81,-16 68,-16H-68Q-81,-16 -82,-26Z" fill="${body}"/>
      <path d="M-46,-62L-32,-83Q-28,-89 -16,-89H16Q28,-89 32,-83L46,-62Z" fill="${glass}"/>
      ${sign}
      ${front ? `${Scene.face('happy',0,-74,0,-46,.6)}
        <path d="M-72,-46q17,1 27,11l-24,-2ZM72,-46q-17,1 -27,11l24,-2Z" fill="#fff9dc"/>
        <path d="M-70,-27H70L62,-17H-62Z" fill="${dark}"/>
        <circle class="hlg" cx="-59" cy="-41" r="29" fill="url(#gWarm)"/><circle class="hlg" cx="59" cy="-41" r="29" fill="url(#gWarm)"/>`
      : `<path d="M-38,-65L-28,-80Q-25,-84 -15,-84H15Q25,-84 28,-80L38,-65Z" fill="${shine}" opacity=".7"/>
        ${checks(-32,-51,8,8)}
        <path d="M-70,-46h20m100,0h20" stroke="#ff7d8c" stroke-width="9" stroke-linecap="round"/>
        <path d="M-70,-27H70L62,-17H-62Z" fill="${dark}"/>
        <circle cx="-22" cy="-22" r="5.5" fill="#c3c5d8"/><circle cx="22" cy="-22" r="5.5" fill="#c3c5d8"/>
        ${wing}`}
    </g>`;
  }

  // Машина-дом: занавески, веночек на двери и ёлка на крыше. На стоянке над дверью раскрывается навес.
  function camperArt(view) {
    const wall = '#fff3dd', edge = '#e6c9b8', mint = '#6cc2b2', deep = '#479788', coral = '#ee7e87', tire = '#342f4b', wood = '#c98d62';
    const wreath = (x,y,r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="#4d9c74" stroke-width="${r*.6}"/><path d="M${x-r},${y}h.01M${x+r},${y}h.01M${x},${y-r}h.01" stroke="#ffd76f" stroke-width="3" stroke-linecap="round"/><path d="M${x},${y+r}l-6,-4v8ZM${x},${y+r}l6,-4v8Z" fill="${coral}"/>`;
    const window = (x,y,w,h) => `<rect x="${x-3}" y="${y-3}" width="${w+6}" height="${h+6}" rx="8" fill="${edge}"/><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="5" fill="url(#gWin)"/>
      <path d="M${x},${y}h${w*.36}q-2,${h*.6} ${-w*.36},${h*.8}ZM${x+w},${y}h${-w*.36}q2,${h*.6} ${w*.36},${h*.8}Z" fill="${coral}" opacity=".85"/>`;
    if (view === 'side') {
      const roofline = Array.from({length:13},(_,i)=>[-112+i*17,-127+(i%2?5:0)]);
      return `<g class="char camper"><g class="mover">
        <rect x="-140" y="-175" width="280" height="200" fill="transparent"/>
        <g class="body">
        <ellipse cy="4" rx="130" ry="11" fill="#4c5aa6" opacity=".28"/>
        <g class="camper-tree"><path d="M-104,-142h16" stroke="#8a5f55" stroke-width="7" stroke-linecap="round"/>
          <path d="M-90,-158Q-70,-150 -62,-156L-60,-154Q-42,-147 -34,-152L-32,-150Q-14,-144 4,-141Q-14,-137 -32,-134H-90Z" fill="#4a9c86"/>
          <path d="M-84,-152Q-70,-146 -58,-149M-52,-148Q-40,-144 -28,-146" stroke="#e9f7f4" stroke-width="4" fill="none" stroke-linecap="round"/>
          <path d="M-70,-157V-133M-28,-151V-133" stroke="${coral}" stroke-width="4"/></g>
        <path d="M-124,-28V-118Q-124,-134 -108,-134H88Q107,-134 106,-116L102,-91H64V-24H-120Q-124,-24 -124,-28Z" fill="${wall}"/>
        <path d="M60,-91H86Q96,-91 102,-80L112,-59Q127,-55 127,-40V-28Q127,-18 116,-18H60Z" fill="${mint}"/>
        <path d="M72,-85H85Q92,-85 96,-77L104,-60H72Z" fill="url(#gWin)"/>
        <path d="M-124,-62H60v10H-124Z" fill="${coral}"/><path d="M-124,-50H60v5H-124Z" fill="${mint}"/>
        <path d="M-124,-30H60V-18H-114Q-124,-18 -124,-28Z" fill="${deep}"/>
        ${window(-110,-110,44,34)}${window(12,-110,38,34)}${window(72,-122,22,17)}
        <rect x="-49" y="-114" width="42" height="92" rx="7" fill="${wood}"/><rect x="-45" y="-110" width="34" height="84" rx="5" fill="#dfa777"/>
        ${wreath(-28,-86,10)}<circle cx="-16" cy="-62" r="3" fill="#fff0c1"/>
        <rect x="-50" y="-20" width="44" height="7" rx="3" fill="#b9bdd6"/>
        <g class="camper-awning"><path d="M-62,-118H6L16,-96H-72Z" fill="#fff8ec"/><path d="M-62,-118h14l-6,22h-18ZM-34,-118h13l0,22h-17ZM-7,-118h13l10,22h-17Z" fill="${coral}"/>
          <path d="M-72,-96q5,9 11,0q6,9 11,0q6,9 11,0q6,9 11,0q6,9 11,0q6,9 11,0q6,9 11,0q6,9 11,0" fill="#fff8ec"/></g>
        ${fairyLights(roofline,7)}
        <path d="M118,-50h7" stroke="#fff1be" stroke-width="9" stroke-linecap="round"/><path d="M-121,-40v7" stroke="#ff7d8c" stroke-width="7" stroke-linecap="round"/>
        <circle class="hlg" cx="122" cy="-49" r="31" fill="url(#gWarm)"/>
        ${[-78,88].map(x=>`<g transform="translate(${x},-18)">
          <circle r="22" fill="${tire}"/><circle r="12" fill="#f3e3c8"/>
          <path class="spin" d="M-9,0H9M0,-9V9" stroke="#a4867d" stroke-width="3" stroke-linecap="round"/><circle r="4" fill="${coral}"/>
        </g>`).join('')}
      </g></g></g>`;
    }
    const front = view === 'front';
    const roofline = Array.from({length:8},(_,i)=>[-56+i*16,-131+(i%2?5:0)]);
    return `<g class="fb ${view}">
      <rect x="-95" y="-175" width="190" height="200" fill="transparent"/>
      <ellipse cy="4" rx="82" ry="12" fill="#4c5aa6" opacity=".28"/>
      <path d="M-56,-26V-7M56,-26V-7" stroke="${tire}" stroke-width="21" stroke-linecap="round"/>
      <path d="M-26,-138Q-30,-160 0,-163Q30,-160 26,-138Z" fill="#4a9c86"/><path d="M-17,-151Q0,-158 17,-151" stroke="#e9f7f4" stroke-width="4" fill="none" stroke-linecap="round"/><path d="M0,-162V-138" stroke="${coral}" stroke-width="4"/>
      <path d="M-70,-28V-122Q-70,-138 -54,-138H54Q70,-138 70,-122V-28Q70,-17 60,-17H-60Q-70,-17 -70,-28Z" fill="${wall}"/>
      ${front ? `${window(-22,-122,44,20)}
        <path d="M-66,-30V-62L-50,-93H50L66,-62V-30Q66,-17 56,-17H-56Q-66,-17 -66,-30Z" fill="${mint}"/>
        <path d="M-52,-63L-41,-87H41L52,-63Z" fill="url(#gWin)"/>
        ${Scene.face('happy',0,-75,0,-47,.62)}
        <path d="M-50,-45h12m76,0h12" stroke="#fff1be" stroke-width="12" stroke-linecap="round"/>
        <path d="M-58,-25H58" stroke="${deep}" stroke-width="7" stroke-linecap="round"/>
        <circle class="hlg" cx="-45" cy="-45" r="31" fill="url(#gWarm)"/><circle class="hlg" cx="45" cy="-45" r="31" fill="url(#gWarm)"/>`
      : `${window(-34,-116,68,32)}
        <path d="M-70,-68H70v10H-70Z" fill="${coral}"/><path d="M-70,-56H70v5H-70Z" fill="${mint}"/>
        ${wreath(0,-52,13)}
        <path d="M-56,-38h10m92,0h10" stroke="#ff7d8c" stroke-width="10" stroke-linecap="round"/>
        <path d="M-66,-24H66" stroke="${deep}" stroke-width="9" stroke-linecap="round"/>
        <rect x="-15" y="-31" width="30" height="11" rx="3" fill="#fffaf0"/>`}
      ${fairyLights(roofline,7)}
    </g>`;
  }

  function districtArt(car, view='side') {
    if (car.id==='schoolBus') return schoolBusArt(view);
    if (car.kind==='limousine') return limousineArt(view);
    if (car.kind==='tesla') return teslaArt(car.color,view);
    if (car.kind==='racetaxi') return raceTaxiArt(view);
    if (car.kind==='camper') return camperArt(view);
    let art=view==='side'
      ? Scene.CHARS[car.kind]({x:0,y:0,face:'happy',hideNumber:true})
      : car.kind==='bus'||car.kind==='truck' ? trafficLargeFB(car.kind,view) : carFB(car.kind,view,'happy');
    const grad={bip:'gBip',fara:'gFara',ryzhik:'gRyzhik'}[car.kind];
    if(car.color&&grad)art=art.replaceAll(`url(#${grad})`,car.color);
    art=art.replaceAll(`data-id="${car.kind}"`,`data-id="${car.id}"`);
    if (car.id==='postVan') {
      const badge = view==='side' ? envelopeMark(-49,-80,2.7) : envelopeMark(0,-93,2.35);
      art = view==='side' ? art.slice(0,-12)+badge+'</g></g></g>' : art.slice(0,-4)+badge+'</g>';
    }
    if(car.taxi) {
      const sign=view==='side'?'<rect x="-28" y="-167" width="48" height="18" rx="5" fill="#fff0c1"/><path d="M-20-163h8v8h-8m16-8h8v8h-8" fill="#6c5463"/>'
        : '<rect x="-23" y="-142" width="46" height="16" rx="5" fill="#fff0c1"/>';
      art=view==='side'?art.replace('<g class="body">','<g class="body">'+sign):art.slice(0,-4)+sign+'</g>';
    }
    return art;
  }

  function envelopeMark(x,y,scale=1) {
    return `<g transform="translate(${x},${y}) scale(${scale})">
      <rect x="-9" y="-6" width="18" height="12" rx="2" fill="#fff7db" stroke="#67558b" stroke-width="1.25"/>
      <path d="M-8,-4 0,1 8,-4" fill="none" stroke="#8c76bd" stroke-width="1.3" stroke-linejoin="round"/>
    </g>`;
  }

  const POST_TOYS = {
    bear:`<g fill="#ce915e" stroke="#865846" stroke-width="1.5">
      <ellipse cy="-11" rx="13" ry="12"/><ellipse cx="-10" cy="-4" rx="6" ry="4"/><ellipse cx="10" cy="-4" rx="6" ry="4"/>
      <circle cx="-10" cy="-32" r="6"/><circle cx="10" cy="-32" r="6"/><circle cy="-24" r="13"/>
      </g><ellipse cy="-20" rx="6" ry="4.5" fill="#fbe0ad"/><path d="M-5,-26h.2m9.8,0h.2m-5,4h.2" stroke="#513e54" stroke-width="2.8" stroke-linecap="round"/>
      <path d="M0,-12 -7,-16v8ZM0,-12 7,-16v8Z" fill="#dc6a83"/>`,
    train:`<path d="M-20,-9v-20h15v10h19q5 0 5 5v5Z" fill="#71c5b5" stroke="#4d7296" stroke-width="1.8"/>
      <rect x="-22" y="-31" width="19" height="5" rx="2" fill="#e97389"/><rect x="-16" y="-23" width="8" height="8" rx="2" fill="#fff1ce"/>
      <path d="M10,-19v-8h6v9" fill="#e97389" stroke="#4d7296" stroke-width="1.4"/>
      <path d="M-22,-9h42" stroke="#4d7296" stroke-width="3" stroke-linecap="round"/>
      <circle cx="-13" cy="-6" r="6" fill="#66618e"/><circle cx="8" cy="-5" r="5" fill="#66618e"/>
      <circle cx="-13" cy="-6" r="2" fill="#fff1ce"/><circle cx="8" cy="-5" r="2" fill="#fff1ce"/>`,
    duck:`<path d="M-9,-14c-6 0-9-5-12-7 0 13 7 19 20 19 12 0 18-7 17-17l-15-5Z" fill="#ffd675" stroke="#ab784f" stroke-width="1.7"/>
      <circle cx="7" cy="-24" r="10" fill="#ffe38d" stroke="#ab784f" stroke-width="1.5"/>
      <path d="M15,-24q12 2 3 6l-4-1" fill="#ee9563" stroke="#ab784f" stroke-width="1.3"/>
      <circle cx="10" cy="-27" r="1.7" fill="#513e54"/><path d="M-11,-13q8 6 14 0" fill="none" stroke="#d39a50" stroke-width="2" stroke-linecap="round"/>`,
  };
  function parcelArt(kind) {
    return `<rect x="-36" y="-42" width="72" height="53" rx="8" fill="transparent"/>
      <ellipse cy="2" rx="21" ry="5" fill="#5b4b79" opacity=".27"/>
      <rect x="-18" y="-23" width="36" height="23" rx="4" fill="#edb879" stroke="#8d6054" stroke-width="1.7"/>
      <rect x="-4" y="-23" width="8" height="22" fill="#fff0bd"/>
      <rect x="7" y="-16" width="8" height="6" rx="1" fill="#fff7dc"/>
      <g class="parcel-toy" opacity="0" pointer-events="none">${POST_TOYS[kind]}</g>
      <g class="parcel-lid" pointer-events="none">
        <rect x="-21" y="-29" width="42" height="10" rx="3" fill="#ffd49a" stroke="#8d6054" stroke-width="1.7"/>
        <path d="M0,-28v8" stroke="#fff1c4" stroke-width="8"/>
      </g>`;
  }
  function trafficLargeFB(kind,view) {
    const front = view === 'front', w = 86, top = -166;
    if (kind === 'truck') {
      const trees = [-48,0,48].map(x => `<g transform="translate(${x},-54)">
        <path d="M0,-77L24,-12H-24Z" fill="#3f8a9f"/><path d="M0,-57L18,-6H-18Z" fill="#4f9fb0"/>
        <path d="M0,-77L10,-50H-10Z" fill="#f4f7ff"/><path d="M0,-10V0" stroke="#6a5584" stroke-width="6"/>
      </g>`).join('');
      return `<g class="fb ${view}"><ellipse cy="5" rx="91" ry="13" fill="#4c5aa6" opacity=".3"/>
        <rect x="-78" y="-35" width="22" height="37" rx="8" fill="#30334d"/><rect x="56" y="-35" width="22" height="37" rx="8" fill="#30334d"/>
        ${front ? `${trees}<rect x="-68" y="-116" width="136" height="99" rx="16" fill="#8fa0e8"/>
          <rect x="-51" y="-105" width="102" height="41" rx="8" fill="url(#gWin)"/>
          ${Scene.face('happy',0,-84,0,-45,.7)}` : `${trees}<path d="M-82,-56H82V-22H-82Z" fill="#6f83cf"/>
          <path d="M-78,-50H78" stroke="#b8c2f0" stroke-width="6"/>`}
        <path d="M-61,-31h13m96,0h13" stroke="${front?'#fff0ad':'#ff8295'}" stroke-width="8" stroke-linecap="round"/>
      </g>`;
    }
    return `<g class="fb ${view}"><ellipse cy="5" rx="${w+10}" ry="13" fill="#4c5aa6" opacity=".3"/>
      <rect x="${-w}" y="-35" width="24" height="37" rx="8" fill="#30334d"/><rect x="${w-24}" y="-35" width="24" height="37" rx="8" fill="#30334d"/>
      <rect x="${-w}" y="${top}" width="${w*2}" height="${-top-14}" rx="17" fill="#ffd27a"/>
      <rect x="${-w+12}" y="${top+14}" width="${w*2-24}" height="53" rx="9" fill="url(#gWin)"/>
      ${front?Scene.face('happy',0,top+40,0,-66,.9):`<path d="M0,${top+15}V-22" stroke="#fff0c1" stroke-width="3" opacity=".6"/>`}
      <path d="M${-w},-64 H${w}" stroke="#ef94ab" stroke-width="11"/>
      <rect x="${-w+12}" y="-44" width="18" height="14" rx="4" fill="${front?'#fff0ad':'#ff8295'}"/><rect x="${w-30}" y="-44" width="18" height="14" rx="4" fill="${front?'#fff0ad':'#ff8295'}"/>
    </g>`;
  }

  const trafficJunctions=VSTREETS.flatMap(u=>HSTREETS.map(v=>({key:u+','+v,point:[u,v]})));
  const isEmergency = car => car.job?.type === 'fire' || car.job?.type === 'ambulance'
    || (car.job?.type === 'accident' && car.g.dataset.state === 'outbound');
  function reserveJunctions(cars,owners,lights) {
    const driving=car=>!car.backing && !car.yieldTime && (car.go||car.yieldTo||car.job?.steps[0]?.path);
    const queuedBehind = (car,u,v) => {
      const {pos:p} = car, ahead = (u-p.u)*p.du+(v-p.v)*p.dv;
      if (ahead < 30) return false;
      return cars.some(other=>{
        if (other===car || (other.inGarage && !other.job)) return false;
        const q = other.pos;
        if (p.du*q.du+p.dv*q.dv<.72) return false;
        const dx = q.u+q.laneU-p.u-p.laneU, dy = q.v+q.laneV-p.v-p.laneV;
        const gap = dx*p.du+dy*p.dv;
        return gap>0 && gap<Math.min(153,ahead+28) && Math.abs(dx*p.dv-dy*p.du)<29;
      });
    };
    for(const {key,point:[u,v]} of trafficJunctions) {
      const owner=cars.find(c=>c.id===owners.get(key));
      if(owner && driving(owner) && Math.abs(owner.pos.u-u)<120 && Math.abs(owner.pos.v-v)<120
        && !queuedBehind(owner,u,v))continue;
      owners.delete(key);
      const candidates=cars.filter(c=>{
        if(!driving(c)||c.ring||c.service==='monster')return false;
        const p=c.pos,du=u-p.u,dv=v-p.v,ahead=du*p.du+dv*p.dv,across=Math.abs(du*p.dv-dv*p.du);
        const inside=Math.abs(du)<55&&Math.abs(dv)<55;
        const emergency=isEmergency(c);
        return (inside||(ahead>0&&ahead<185&&across<43&&!queuedBehind(c,u,v)))
          && (inside||emergency||!lights[key]||lights[key]==='green');
      });
      candidates.sort((a,b)=>{
        const distance=c=>Math.hypot(c.pos.u-u,c.pos.v-v);
        const rank=c=>distance(c)<65?-1:isEmergency(c)?0:1;
        return rank(a)-rank(b)||distance(a)-distance(b);
      });
      if(candidates[0])owners.set(key,candidates[0].id);
    }
  }

  // Карьерные машины используют ту же дорогу, светофоры и касания, что и Бип.
  const isQuarry = id => id === 'quarryDump' || id === 'quarryTractor';
  function quarryWheel(x, r = 34) {
    return `<g class="wheel" transform="translate(${x},-24)"><circle r="${r}" fill="#30334d"/><circle r="${r - 7}" fill="#4d526b"/><circle r="${r - 14}" fill="#f2bd61"/><circle r="6" fill="#626b89"/>${[0, 60, 120].map(a => `<path d="M-${r - 3},0 H${r - 3}" stroke="#242942" stroke-width="4" transform="rotate(${a})"/>`).join('')}</g>`;
  }
  function quarrySide(id) {
    const dump = id === 'quarryDump';
    const body = dump ? '#efb94f' : '#e5a060', trim = dump ? '#c7873e' : '#b56d4a';
    const work = dump
      ? `<g class="quarry-bed"><path d="M-163,-162 L32,-162 L16,-68 L-137,-68Z" fill="${body}"/><path d="M-163,-162 L-144,-178 L45,-178 L32,-162Z" fill="#ffe0a0"/><path d="M-137,-68 L16,-68 L32,-162 L18,-152 L1,-81 L-123,-81Z" fill="${trim}"/>
        <path d="M-145,-179 L-130,-204 L-99,-210 L-78,-191 L-53,-211 L-24,-203 L-5,-181Z" fill="#a2a3bd" stroke="#737b9c" stroke-width="4"/>
        <path d="M-116,-145 L-105,-88 M-68,-145 L-61,-88 M-20,-145 L-17,-88" stroke="#ffe0a0" stroke-width="8" stroke-linecap="round"/></g>`
      : `<path d="M50,-65 L151,-48" stroke="#946044" stroke-width="15"/><path d="M77,-85 L150,-61" stroke="#d7dceb" stroke-width="8"/>
        <path d="M139,-109 L191,-94 L191,-12 L139,-23Z" fill="#c0c9df" stroke="#7c88aa" stroke-width="5"/><path d="M144,-23 L195,-11" stroke="#edf1fb" stroke-width="8"/>
        <rect x="-149" y="-56" width="272" height="65" rx="32" fill="#30334d"/><rect x="-138" y="-47" width="250" height="47" rx="23" fill="#69728d"/>
        ${[-112,-67,-22,23,68].map(x => `<circle cx="${x}" cy="-23" r="17" fill="#d9a25f"/><circle cx="${x}" cy="-23" r="7" fill="#77738b"/>`).join('')}
        ${Array.from({length: 13},(_,i) => `<path d="M${-122+i*17},-52 v9 M${-122+i*17},-1 v7" stroke="#202840" stroke-width="5"/>`).join('')}`;
    return `<g class="tap char ${id}" data-id="${id}"><g class="mover">
      <ellipse cx="0" cy="9" rx="190" ry="15" fill="#4c5aa6" opacity=".3"/>
      ${dump ? work : ''}<rect x="-139" y="-74" width="273" height="42" rx="10" fill="${trim}"/>
      <path d="M${dump ? 32 : -90},-73 V-175 Q${dump ? 32 : -90},-191 ${dump ? 48 : -74},-191 H${dump ? 94 : -8} Q${dump ? 110 : 8},-191 ${dump ? 116 : 14},-173 L${dump ? 136 : 34},-109 H${dump ? 156 : 104} V-46 H${dump ? 32 : -90}Z" fill="${body}"/>
      <path d="M${dump ? 46 : -76},-119 V-173 H${dump ? 91 : -14} L${dump ? 111 : 7},-119Z" fill="url(#gWin)"/>
      <rect x="${dump ? 26 : -96}" y="-202" width="${dump ? 92 : 113}" height="13" rx="6" fill="#ffe3a3"/>
      <rect x="${dump ? 52 : -65}" y="-215" width="21" height="13" rx="5" fill="#ffb568"/>
      <path d="M${dump ? 139 : 76},-110 v-46 h11" stroke="#5d5877" stroke-width="9" fill="none" stroke-linecap="round"/>
      ${Scene.face('happy', dump ? 78 : -39, -146, dump ? 132 : 76, -82, .72)}
      <rect x="${dump ? 141 : 89}" y="-82" width="17" height="15" rx="5" fill="#fff1b1"/>
      ${dump ? quarryWheel(-102,39)+quarryWheel(-11,39)+quarryWheel(112,39) : work}
      <path class="beam" d="M132,-77 L390,-162 L390,6Z" fill="url(#gBeam)"/>
    </g></g>`;
  }
  function quarryFB(id, view) {
    const dump = id === 'quarryDump', front = view === 'front';
    const body = dump ? '#efb94f' : '#e5a060';
    return `<g class="fb ${view}"><ellipse cy="8" rx="115" ry="14" fill="#4c5aa6" opacity=".3"/>
      <rect x="-105" y="-67" width="36" height="72" rx="14" fill="#30334d"/><rect x="69" y="-67" width="36" height="72" rx="14" fill="#30334d"/>
      ${dump ? '<path d="M-111,-165 H111 L91,-61 H-91Z" fill="#c7873e" stroke="#ffe0a0" stroke-width="9"/>' : ''}
      <rect x="-68" y="-186" width="136" height="145" rx="15" fill="${body}"/>
      <rect x="-74" y="-199" width="148" height="14" rx="6" fill="#ffe3a3"/>
      <rect x="-53" y="-174" width="106" height="54" rx="10" fill="url(#gWin)"/>
      ${front ? Scene.face('happy',0,-147,0,-89,.9) : '<rect x="-43" y="-100" width="86" height="30" rx="5" fill="#b78050"/>'}
      ${!dump && front ? '<path d="M-118,-62 Q0,-80 118,-62 V-4 Q0,9 -118,-4Z" fill="#bdc8df" stroke="#7c88aa" stroke-width="6"/><path d="M-116,-5 Q0,9 116,-5" fill="none" stroke="#edf1fb" stroke-width="7"/>' : ''}
      <rect x="-62" y="-62" width="19" height="14" rx="4" fill="${front ? '#fff1b1' : '#ff7a8a'}"/><rect x="43" y="-62" width="19" height="14" rx="4" fill="${front ? '#fff1b1' : '#ff7a8a'}"/>
    </g>`;
  }

  const isAmbulance = id => id === 'ambulanceA' || id === 'ambulanceB';
  function ambulanceArt(id, view = 'side') {
    const side = view === 'side', front = view === 'front';
    const cross = (x,y) => `<path d="M${x-6},${y-18} h12 v12 h12 v12 h-12 v12 h-12 v-12 h-12 v-12 h12Z" fill="#389c9e"/>`;
    const beacon = `<rect x="-30" y="-184" width="60" height="16" rx="6" fill="#8fcff7"/><circle class="sirenglow" cy="-177" r="37" fill="#78c7ff" opacity="0" filter="url(#fBokeh)"/><rect class="ambulance-flash" x="-24" y="-182" width="20" height="12" rx="4" fill="#e4faff"/>`;
    const art = side ? `<ellipse cy="8" rx="145" ry="13" fill="#4c5aa6" opacity=".3"/>
      <path d="M-135,-30 V-144 Q-135,-164 -115,-164 H47 Q67,-164 77,-143 L104,-96 Q133,-91 136,-66 V-30 Q136,-17 120,-17 H-119 Q-135,-17 -135,-30Z" fill="#fff5e3"/>
      <path d="M-134,-75 H133 V-52 H-134Z" fill="#ef8d99"/><rect x="-119" y="-148" width="67" height="49" rx="9" fill="url(#gWin)"/>
      <path d="M-8,-148 H42 Q54,-148 62,-134 L82,-99 H-8Z" fill="url(#gWin)"/>
      ${cross(-85,-124)}${Scene.face('happy',37,-124,107,-66,.72)}${beacon}
      <rect x="124" y="-73" width="14" height="14" rx="4" fill="#fff0ad"/>
      ${quarryWheel(-84,27)}${quarryWheel(83,27)}<path class="beam" d="M132,-67 L350,-145 L350,8Z" fill="url(#gBeam)"/>`
      : `<ellipse cy="7" rx="90" ry="12" fill="#4c5aa6" opacity=".3"/><rect x="-80" y="-42" width="23" height="44" rx="9" fill="#30334d"/><rect x="57" y="-42" width="23" height="44" rx="9" fill="#30334d"/>
      <rect x="-78" y="-166" width="156" height="149" rx="22" fill="#fff5e3"/><rect x="-65" y="-151" width="130" height="54" rx="11" fill="url(#gWin)"/>
      <rect x="-78" y="-70" width="156" height="22" fill="#ef8d99"/>${front ? Scene.face('happy',0,-126,0,-80,.8) : cross(0,-124)}${beacon}
      <rect x="-62" y="-44" width="19" height="15" rx="5" fill="${front?'#fff0ad':'#ff8295'}"/><rect x="43" y="-44" width="19" height="15" rx="5" fill="${front?'#fff0ad':'#ff8295'}"/>`;
    return side ? `<g class="char ${id}" data-id="${id}"><g class="mover">${art}</g></g>` : `<g class="fb ${view}">${art}</g>`;
  }

  const POLICE_BADGE = `<path d="M-12,-12H12V2Q10,14 0,18Q-10,14 -12,2Z" fill="#ffdfa0"/><path d="M0,-6L3,0 9,1 5,6 6,12 0,9 -6,12 -5,6 -9,1 -3,0Z" fill="#6a77a3"/>`;
  function policeLightbar(width, top, x = 0) {
    const half = width/2;
    return `<g class="police-lightbar" transform="translate(${x},${top})">
      <path d="M-15,13h30v8h-30Z" fill="#526688"/>
      <rect x="${-half}" width="${width}" height="16" rx="6" fill="#fff4df" stroke="#54678b" stroke-width="1.5"/>
      <rect class="service-beacon" x="${-half+3}" y="2" width="${half-5}" height="12" rx="4" fill="#79bdeb"/>
      <rect x="2" y="2" width="${half-5}" height="12" rx="4" fill="#ea8995"/>
    </g>`;
  }
  function policeMinibusArt(car, view) {
    const blue = '#6385bd', cream = '#fff4df';
    const side = view==='side', front = view==='front';
    const beacon = policeLightbar(64,-194);

    if (side) return `<g class="char police-minibus" data-id="${car.id}"><g class="mover">
      <ellipse cx="0" cy="7" rx="151" ry="12" fill="#4c5aa6" opacity=".29"/>
      <path d="M139,-58L342,-133V10Z" class="beam" fill="url(#gBeam)"/>
      <path d="M-145,-34V-151Q-145,-177 -121,-177H58Q78,-177 88,-158L115,-103Q145,-95 146,-65V-34Q146,-19 130,-19H-130Q-145,-19 -145,-34Z"
        fill="${blue}"/>
      <path d="M-136,-159Q-134,-170 -120,-170H62Q74,-170 81,-157" stroke="#a9c7e4" stroke-width="5" fill="none" stroke-linecap="round"/>
      ${[-128,-71,-14].map(x=>`<rect x="${x}" y="-153" width="46" height="46" rx="8" fill="url(#gWin)"/>`).join('')}
      <path d="M44,-153H61Q72,-153 78,-142L99,-106H44Z" fill="url(#gWin)"/>
      <path d="M-143,-72H144V-53H-143Z" fill="${cream}"/>
      <path d="M-75,-160V-42M39,-159V-38M-74,-41H38" fill="none" stroke="#45638f" stroke-width="2.4" opacity=".62"/>
      <path d="M15,-91h13" stroke="#d8e6f4" stroke-width="4" stroke-linecap="round"/>
      <g transform="translate(-29,-62) scale(.8)">${POLICE_BADGE}</g>
      ${Scene.face(car.face,68,-132,123,-82,.71)}${beacon}
      <rect x="131" y="-67" width="14" height="12" rx="4" fill="#fff0ad"/>
      <rect x="-145" y="-65" width="10" height="14" rx="4" fill="#ed8399"/>
      ${quarryWheel(-88,26)}${quarryWheel(91,26)}
    </g></g>`;

    return `<g class="fb ${view} police-minibus">
      <ellipse cy="5" rx="93" ry="12" fill="#4c5aa6" opacity=".29"/>
      <rect x="-83" y="-34" width="23" height="36" rx="8" fill="#30334d"/><rect x="60" y="-34" width="23" height="36" rx="8" fill="#30334d"/>
      <rect x="-81" y="-178" width="162" height="157" rx="21" fill="${blue}"/>
      <path d="M-66,-162Q-62,-171 -51,-171H51Q62,-171 66,-162" stroke="#a9c7e4" stroke-width="4" fill="none" stroke-linecap="round"/>
      ${front ? `<path d="M-60,-101L-55,-149Q-54,-154 -46,-154H46Q54,-154 55,-149L60,-101Z" fill="url(#gWin)"/>
        ${Scene.face(car.face,0,-128,0,-80,.8)}
        <path d="M-26,-40H26" stroke="#465b83" stroke-width="6" stroke-linecap="round"/>
        <circle class="hlg" cx="-59" cy="-41" r="32" fill="url(#gWarm)"/>
        <circle class="hlg" cx="59" cy="-41" r="32" fill="url(#gWarm)"/>` :
        '<rect x="-62" y="-153" width="56" height="53" rx="8" fill="url(#gWin)"/><rect x="6" y="-153" width="56" height="53" rx="8" fill="url(#gWin)"/><path d="M0,-165V-26m-16-64h9m14 0h9" fill="none" stroke="#45638f" stroke-width="3" stroke-linecap="round"/>'}
      <path d="M-81,-67H81V-50H-81Z" fill="${cream}"/>
      ${front? `<g transform="translate(0,-59) scale(.66)">${POLICE_BADGE}</g>` : ''}
      <rect x="-69" y="-46" width="19" height="12" rx="4" fill="${front?'#fff0ad':'#ed8399'}"/>
      <rect x="50" y="-46" width="19" height="12" rx="4" fill="${front?'#fff0ad':'#ed8399'}"/>
      ${beacon}
    </g>`;
  }

  function serviceArt(car, view = 'side') {
    if (car.kind==='minibus') return policeMinibusArt(car,view);
    const side = view === 'side', fire = car.service === 'fire';
    const base = fire ? 'mayak' : 'bip';
    let art = side ? Scene.CHARS[base]({x:0,y:0,face:'happy',hideNumber:true}) : carFB(base,view,'happy',true);
    art = art.replaceAll(`data-id="${base}"`,`data-id="${car.id}"`);
    if (fire) {
      const nozzle = `<path d="M${side?'8,-119':'0,-147'}L${(side?NOZZLE.side:NOZZLE.end).join(',')}" stroke="#596084" stroke-width="8" stroke-linecap="round"/>`;
      return side ? art.slice(0,-12)+nozzle+'</g></g></g>' : art.slice(0,-4)+nozzle+'</g>';
    }
    art = art.replaceAll('url(#gBip)','#6385bd');
    const equipment = side
      ? `<path d="M-112,-67H115" stroke="#fff4df" stroke-width="18"/><g transform="translate(-18,-64)">${POLICE_BADGE}</g>
          ${policeLightbar(56,-168,8)}`
      : `<path d="M-63,-53H63" stroke="#fff4df" stroke-width="17"/><g transform="translate(0,-46) scale(.7)">${POLICE_BADGE}</g>
          ${policeLightbar(54,-140)}`;
    return side ? art.replace('<g class="body">','<g class="body">'+equipment) : art.slice(0,-4)+equipment+'</g>';
  }
  function towArt(car, view = 'side') {
    const side=view==='side',front=view==='front';
    const carried = side ? Scene.CHARS.fara({x:0,y:0,face:'sad',hideNumber:true}).replaceAll('data-id="fara"',`data-id="${car.id}"`) : carFB('fara',view,'sad',true);
    const cargo=`<g class="tow-cargo" transform="${side?`translate(${TOW_BED.join(',')}) scale(.5)`:front?'translate(0,-110) scale(.65)':'translate(0,-70) scale(.9)'}">${carried}</g>`;
    const beacon='<rect x="35" y="-174" width="55" height="16" rx="6" fill="#ffe5a0"/><rect class="tow-beacon" x="39" y="-171" width="47" height="11" rx="5" fill="#e9ad59"/>';
    const art = side ? `<ellipse cy="8" rx="174" ry="14" fill="#4c5aa6" opacity=".28"/>
      <path d="M-172,-68H29V-42H-172Z" fill="#7895a9"/><path d="M-169,-71H25" stroke="#d5e5e7" stroke-width="8" stroke-linecap="round"/>
      <path class="tow-ramp" d="M-172,-66L${TOW_RAMP.join(',')}" stroke="#9db5c0" stroke-width="11" stroke-linecap="round"/>
      <path d="M-155,-49l20,-12 20,12 20,-12 20,12 20,-12 20,12" stroke="#f1d78f" stroke-width="7" fill="none"/>
      ${cargo}<path d="M26,-43V-143Q26,-160 45,-160H91Q105,-160 113,-144L137,-103H151V-43Z" fill="#e1ad60"/>
      <path d="M42,-111V-146H84Q94,-146 101,-134L114,-111Z" fill="url(#gWin)"/>
      ${Scene.face('happy',76,-128,130,-77,.69)}${beacon}
      <path d="M143,-97V-55H24" stroke="#ffe0a2" stroke-width="7" fill="none"/>
      <rect x="143" y="-86" width="15" height="14" rx="4" fill="#fff1b1"/>
      ${quarryWheel(-121,29)}${quarryWheel(-44,29)}${quarryWheel(105,29)}
      <path class="beam" d="M151,-78L360,-145L360,8Z" fill="url(#gBeam)"/>`
      : `<ellipse cy="8" rx="98" ry="13" fill="#4c5aa6" opacity=".28"/>
        <rect x="-89" y="-40" width="27" height="44" rx="9" fill="#30334d"/><rect x="62" y="-40" width="27" height="44" rx="9" fill="#30334d"/>
        ${front?cargo:''}<rect x="-79" y="-148" width="158" height="127" rx="19" fill="#e1ad60"/>
        <rect x="-64" y="-135" width="128" height="49" rx="9" fill="url(#gWin)"/>
        ${front?Scene.face('happy',0,-111,0,-61,.82):''}
        <rect x="-81" y="-60" width="162" height="15" fill="#f4d893"/>
        <rect x="-28" y="-165" width="56" height="16" rx="6" fill="#ffe5a0"/><rect class="tow-beacon" x="-24" y="-162" width="48" height="11" rx="5" fill="#e9ad59"/>
        ${front?'':cargo}<rect x="-64" y="-40" width="18" height="13" rx="4" fill="${front?'#fff0ad':'#e98b8e'}"/><rect x="46" y="-40" width="18" height="13" rx="4" fill="${front?'#fff0ad':'#e98b8e'}"/>`;
    return side?`<g class="char tow-truck" data-id="${car.id}"><g class="mover">${art}</g></g>`:`<g class="fb ${view}">${art}</g>`;
  }
  function monsterArt(car, view = 'side') {
    const side = view === 'side', front = view === 'front', color = car.color;
    const wheels = side ? quarryWheel(-103,50)+quarryWheel(105,50)
      : '<rect x="-120" y="-74" width="49" height="103" rx="20" fill="#30334d"/><rect x="71" y="-74" width="49" height="103" rx="20" fill="#30334d"/><path d="M-117,-58l42,12m-42,9l42,12m-42,9l42,12M75,-58l42,12m-42,9l42,12m-42,9l42,12" stroke="#4d526b" stroke-width="8"/>';
    const shell = side
      ? `<path d="M-137,-91V-118H-75L-53,-178Q-49,-190 -32,-190H50Q65,-190 74,-175L105,-127H142V-84Z" fill="${color}"/>
        <path d="M-57,-133L-40,-175H-5V-133ZM7,-175H45Q51,-175 57,-165L76,-133H7Z" fill="url(#gWin)"/>
        <path d="M-123,-106L-80,-114 -52,-91 -11,-113 28,-93 71,-113 113,-95" stroke="#fff0c1" stroke-width="9" fill="none"/>
        ${Scene.face('happy',18,-155,113,-110,.76)}<rect x="133" y="-118" width="15" height="15" rx="5" fill="#fff0ad"/>`
      : `<path d="M-86,-83V-130L-61,-185H61L86,-130V-83Z" fill="${color}"/><path d="M-57,-134L-43,-174H43L57,-134Z" fill="url(#gWin)"/>
        <path d="M-81,-108H81" stroke="#fff0c1" stroke-width="17"/>${front?Scene.face('happy',0,-154,0,-103,.82):'<path d="M0,-173V-91" stroke="#fff0c1" stroke-width="4"/>'}`;
    const art = `<path d="M-111,-77H112M-82,-70l16,42m-9,-42l16,42M60,-70l16,42m-9,-42l16,42" stroke="#dab18c" stroke-width="9"/>
      ${shell}${wheels}`;
    return side ? `<g class="char monster-truck" data-id="${car.id}"><g class="mover" transform="translate(0,-26)">${art}</g></g>`
      : `<g class="fb ${view}"><g transform="translate(0,-26)">${art}</g></g>`;
  }

  // вид спереди и сзади — когда машинка едет к нам или от нас
  function carFB(kind, view, face, baseOnly = false) {
    const service = !baseOnly && CARS.find(c=>c.id===kind && c.service);
    if (service) return service.service === 'monster' ? monsterArt(service,view) : service.service === 'tow' ? towArt(service,view) : serviceArt(service,view);
    if (isAmbulance(kind)) return ambulanceArt(kind, view);
    if (isQuarry(kind)) return quarryFB(kind, view);
    const grad = { bip: 'url(#gBip)', papa: 'url(#gPapa)', ryzhik: 'url(#gRyzhik)', fara: 'url(#gFara)', mayak: 'url(#gMayak)' }[kind];
    const fireTruck = kind === 'mayak';
    const boxy = kind === 'papa' || kind === 'ryzhik' || fireTruck;
    const W = fireTruck ? 86 : kind === 'papa' ? 80 : boxy ? 72 : 66;
    const top = fireTruck ? -152 : kind === 'papa' ? -136 : boxy ? -132 : -124;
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
    if (fireTruck) s += `<rect x="-19" y="${top - 18}" width="38" height="18" rx="8" fill="#8fd0ff"/><circle class="sirenglow" cy="${top - 10}" r="30" fill="#8fd0ff" opacity="0" filter="url(#fBokeh)"/>`;
    s += `<path d="${body}" fill="${grad}"/>${win}`;
    if (view === 'front') {
      s += Scene.face(face || 'happy', 0, wy, 0, -40, .85);
      s += `<circle class="hl" cx="${-W + 18}" cy="-44" r="10" fill="#fff2b0"/><circle class="hl" cx="${W - 18}" cy="-44" r="10" fill="#fff2b0"/>`;
      s += `<circle class="hlg" cx="${-W + 18}" cy="-44" r="34" fill="url(#gWarm)"/><circle class="hlg" cx="${W - 18}" cy="-44" r="34" fill="url(#gWarm)"/>`;
    } else {
      s += `<rect x="${-W + 8}" y="-52" width="16" height="12" rx="4" fill="#ff6b7d"/><rect x="${W - 24}" y="-52" width="16" height="12" rx="4" fill="#ff6b7d"/>`;
      s += `<g class="puffs"><circle cx="${-W + 30}" cy="-8" r="8" fill="#eef2ff"/><circle cx="${-W + 22}" cy="-18" r="11" fill="#eef2ff"/></g>`;
    }
    s += `<rect x="-17" y="-28" width="34" height="14" rx="4" fill="#fffdf8" opacity=".9"/>`;
    s += `<rect x="${-W + 6}" y="-66" width="${2 * W - 12}" height="5" rx="2.5" fill="#fff" opacity=".22"/>`;
    return `<g class="fb ${view}">${s}</g>`;
  }

  function mount(el, hooks = {}) {
    mapBuildings.length = 0;
    layers.L = {};
    buildCity();
    const sky = `<defs class="city-defs">
      <linearGradient id="cityDay" x1="0" x2="0" gradientUnits="userSpaceOnUse" y1="-600" y2="200"><stop offset="0" stop-color="#6b6ac4"/><stop offset=".6" stop-color="#8fc7ef"/><stop offset=".85" stop-color="#d9f5fa"/><stop offset="1" stop-color="#ffd8b6"/></linearGradient>
      <linearGradient id="cityNight" x1="0" x2="0" gradientUnits="userSpaceOnUse" y1="-600" y2="200"><stop offset="0" stop-color="#251b58"/><stop offset=".6" stop-color="#393180"/><stop offset=".9" stop-color="#6569ba"/><stop offset="1" stop-color="#a297cf"/></linearGradient>
      <linearGradient id="cityGround" x1="0" x2="0" gradientUnits="userSpaceOnUse" y1="170" y2="900"><stop offset="0" stop-color="#d9e8ff"/><stop offset="1" stop-color="#fff4fa"/></linearGradient>
    </defs>`;
    const rs = rng(77); let stars = '';
    for (let i = 0; i < 90; i++) stars += `<circle class="twinkle" cx="${f(rs() * VW)}" cy="${f(-800 + rs() * 950)}" r="${f(.8 + rs() * 1.6)}" fill="#fff" style="animation-delay:${f(-rs() * 4)}s"/>`;
    let flakes = '';
    for (let i = 0; i < 70; i++) flakes += `<circle class="flake" cx="${f(rs() * (VW + 200) - 100)}" cy="${f(rs() * 300 - 200)}" r="${f(1.5 + rs() * 3)}" fill="#fff" opacity="${f(.5 + rs() * .5)}" style="animation-duration:${f(7 + rs() * 8)}s;animation-delay:${f(-rs() * 14)}s"/>`;

    el.innerHTML = `<svg class="city" viewBox="0 0 ${VW} ${VH}" xmlns="http://www.w3.org/2000/svg">
      ${Scene.defs(Scene.SKIES.blue)}${sky}<defs>${StoryArt.cityDefs()}</defs>
      <rect x="-2210" y="-1400" width="7510" height="1600" fill="url(#cityDay)"/>
      <rect class="nightsky" x="-2210" y="-1400" width="7510" height="1600" fill="url(#cityNight)"/>
      <g class="city-day-art" transform="translate(0 -254) scale(1.57 1.45)">${StoryArt.citySky('blue')}</g>
      <g class="city-night-art" transform="translate(0 -254) scale(1.57 1.45)">${StoryArt.citySky('night')}</g>
      <g class="stars">${stars}</g>
      <g class="aurora" filter="url(#fBokeh)"><path d="M-100,40 C200,-40 420,90 700,10 C980,-60 1200,60 1600,-10" stroke="#8ff0c8" stroke-width="46" fill="none" opacity=".35"/><path d="M-100,80 C260,10 520,120 820,50 C1100,-10 1300,90 1600,40" stroke="#d9a8ff" stroke-width="30" fill="none" opacity=".3"/></g>
      <g class="clouds">${[[520, 60, 1], [980, 40, .8], [1260, 90, .7], [120, 120, .6]].map(([x, y, k], i) => `<g transform="translate(${x},${y}) scale(${k})"><rect x="-94" y="-55" width="310" height="100" fill="transparent" pointer-events="none"/><g class="cloud" style="animation-delay:${-i * 9}s"><ellipse cx="0" cy="0" rx="70" ry="22" fill="#fff" opacity=".85"/><circle cx="-24" cy="-14" r="26" fill="#fff" opacity=".85"/><circle cx="18" cy="-20" r="30" fill="#fff" opacity=".85"/></g></g>`).join('')}</g>
      <path ${paint('#c3caed', '#55588e')} d="M-200,189Q30,112 190,141Q390,67 575,123Q815,96 985,133Q1331,67 1700,152V206H-200Z"/>
      <path ${paint('#9fb8d5', '#34587b')} d="M-200,182 L40,120 L180,160 L330,96 L520,150 L700,110 L880,160 L1050,92 L1240,150 L1400,104 L1700,170 L1700,200 L-200,200 Z"/>
      <path d="M330,96 L360,122 L345,120 L330,132 L316,120 L300,124 Z M1050,92 L1082,120 L1066,118 L1050,130 L1036,118 L1018,122 Z" fill="#f4f7ff" opacity=".9"/>
      <path d="M-200 164Q38 143 254 158Q461 133 712 151Q1108 132 1700 151L1700 181H-200Z"
        fill="url(#cityArt-highCloud)" opacity=".64" pointer-events="none"/>
      <g class="tap sun" data-id="sun" transform="translate(415,108)">
        <circle r="52" fill="transparent"/>
        <g class="sunbody"><circle r="110" fill="url(#gWarm)" pointer-events="none"/><circle r="31" fill="#ffe8ad"/>
          <path d="M-25 14A31 31 0 0 0 25 14Q0 23-25 14Z" fill="#e9b97c" opacity=".48"/>
          ${Array.from({ length: 8 }, (_, i) => `<rect x="-2" y="-50" width="4" height="11" rx="2" fill="#ffe8ad" transform="rotate(${i * 45})"/>`).join('')}</g>
        <g class="moonbody"><circle r="88" fill="url(#gMoonGlow)" pointer-events="none"/>
          <path d="M29 11C18 31-11 39-29 22C-48 3-31-25-12-33C-27-14-16 11 3 16C13 19 22 14 29 11Z" fill="#ffe1a2"/>
          <path d="M-28 20Q-15 33 4 28Q18 23 29 11C13 39-19 40-28 20Z" fill="#d9a66a" opacity=".48"/>
        </g>
      </g>
      <rect x="-2210" y="140" width="7510" height="3200" fill="url(#cityGround)" class="groundrect"/>
      <rect x="-2210" y="140" width="7510" height="3200" fill="${NIGHT}" class="groundnight"/>
      ${streets()}
      ${lawns()}
      ${PARKING_BAYS.filter(bay=>bay.street!==SCHOOL.stop[1]).map(parkingBay).join('')}
      ${plaza()}
      ${(() => { let o = ''; for (let b = BMIN; b <= BMAX; b++) { o += `<g>${layers.L[b] || ''}${b === bucketOf(PLAZA[1]) ? (() => { const [x, y] = P(PLAZA[0], PLAZA[1]), k = PF(PLAZA[1]); return `<g transform="translate(${f(x)},${f(y)}) scale(${k.toFixed(3)}) translate(${f(-x)},${f(-y)})">${bigTree()}</g>`; })() : ''}</g><g class="C" data-b="${b}"></g>`; } return o; })()}
      <g pointer-events="none"><rect x="-2210" y="-1000" width="7510" height="2500" fill="url(#cityArt-storybookTexture)" opacity=".14"/></g>
      <g class="city-snow" pointer-events="none"><rect x="-100" y="-760" width="1760" height="1700" fill="transparent"/>${flakes}</g>
      <g class="race-traffic"></g><g class="police-air"></g><g class="christmas-air"></g>
      <g class="fx" pointer-events="none"></g>
    </svg>`;
    const svg = el.querySelector('svg');
    const fx = svg.querySelector('.fx'), defs = svg.querySelector('.city-defs');
    const buildingColumns = new Map(), columnWidth = 160;
    const columnFor = x => Math.floor(x/columnWidth);
    for (const building of mapBuildings) {
      const points = building.faces.flat().map(p=>P(...p));
      const xs = points.map(p=>p[0]), ys = points.map(p=>p[1]), depths = building.faces.flat().map(p=>p[1]);
      const bounds = { minX:Math.min(...xs), maxX:Math.max(...xs), minY:Math.min(...ys), maxY:Math.max(...ys) };
      const entry = { ...building,...bounds, back:Math.min(...depths), front:Math.max(...depths), slices:new Map() };
      for (let col=columnFor(entry.minX-140); col<=columnFor(entry.maxX+140); col++) {
        if (!buildingColumns.has(col)) buildingColumns.set(col,[]);
        buildingColumns.get(col).push(entry);
      }
    }

    // Камера меняет только viewBox: все касания и слои продолжают жить в координатах города.
    const nav = document.createElement('aside');
    nav.className = 'city-mapnav'; nav.setAttribute('aria-label','Обзор города');
    // Здесь u/v — обычная карта сверху: улицы параллельны, крыши видны в плане.
    const MAP = { u0: -1750, v0: -40, u1: 3700, v1: 1880, scale: 322/5450, pad: 9, w: 340, h: 153 };
    const mapPoint = ([u,v]) => [MAP.pad+(u-MAP.u0)*MAP.scale, MAP.pad+(v-MAP.v0)*MAP.scale];
    const mapRect = (u0,v0,u1,v1,color,extra='') => {
      const [x,y]=mapPoint([u0,v0]);
      return `<rect x="${f(x)}" y="${f(y)}" width="${f((u1-u0)*MAP.scale)}" height="${f((v1-v0)*MAP.scale)}" fill="${color}" ${extra}/>`;
    };
    const miniRoads = HSTREETS.map(v => `M${pts([mapPoint([westRoadEnd(v),v])])}H${mapPoint([MAP.u1,v])[0]}`).join(' ')
      + ' ' + VSTREETS.map(u => `M${pts([mapPoint([u,MAP.v0])])}V${mapPoint([u,MAP.v1])[1]}`).join(' ');
    const parks = [[190,680,480,888],[-708,680,-372,888],[2092,680,2428,888],[1652,1000,1988,1208]];
    const parkArt = parks.map(([u0,v0,u1,v1])=>mapRect(u0,v0,u1,v1,'#b4d6b1','rx="3"')
      + [0,1,2].map(i=>{const [x,y]=mapPoint([u0+50+i*80,v0+50+(i%2)*80]);return `<circle cx="${f(x)}" cy="${f(y)}" r="3" fill="#6ea880"/><circle cx="${f(x-1)}" cy="${f(y-1)}" r="1.7" fill="#8bbf91"/>`;}).join('')).join('');
    const roofs = mapBuildings.map(b=>{
      const [x,y]=mapPoint([b.u0,b.v0]),w=(b.u1-b.u0)*MAP.scale,h=(b.v1-b.v0)*MAP.scale;
      return `<g>${mapRect(b.u0,b.v0,b.u1,b.v1,mix(b.color,'#f3d9b8',.22),'rx=".8" stroke="#fff6e8" stroke-width=".6"')}
        <path d="M${f(x+w/2)},${f(y+1)}V${f(y+h-1)}" fill="none" stroke="#77647c" stroke-opacity=".3" stroke-width=".5"/></g>`;
    }).join('');
    const miniPlaces = [
      { id:'race', point:RACE.overview, fitWidth:1130, name:'Гоночная трасса', color:'#825871',
        art:'<path d="M-7 11V-10" stroke="#78516d" stroke-width="2" stroke-linecap="round"/><path d="M-6-10H9V2H-6Z" fill="#fffaf0" stroke="#78516d" stroke-width="1.3"/><path d="M-6-10h5v4h-5m5 0h5v4h-5M4-10h5v4H4m0 4h5v4H4M-6-2h5v4h-5" fill="#78516d"/>' },
      { id:'airport', point:AIRPORT.center, fitWidth:875, name:'Аэропорт', color:'#52698b', art:'<path d="M0-10c2 0 2 2 2 4v3l8 5v3L2 3v4l3 2v2l-5-1-5 1V9l3-2V3l-8 2V2l8-5v-3c0-2 0-4 2-4Z" fill="#708eb1"/>' },
      { id:'tree', point:PLAZA, name:'Ёлка', color:'#467f68', art:'<path d="M0-9 7 0H4L9 6H2V10H-2V6H-9L-4 0H-7Z" fill="#5b9c72"/><circle cy="-9" r="2" fill="#efbe62"/>' },
      { id:'hospital', point:HOSPITAL, name:'Больница', color:'#34838b', art:'<rect x="-8" y="-7" width="16" height="15" rx="2" fill="#e6eeed"/><path d="M-2-5H2V-1H6V3H2V7H-2V3H-6V-1H-2Z" fill="#34838b"/>' },
      { id:'accident', point:ACCIDENT.point, fitWidth:690, name:'Авария', color:'#a86d72', art:'<path d="M0-9 10 8H-10Z" fill="#f3bf80" stroke="#a86d72" stroke-width="1.5" stroke-linejoin="round"/><path d="M0-4v5m0,3v.2" stroke="#845969" stroke-width="2" stroke-linecap="round"/>' },
      { id:'police', point:POLICE_STATION, name:'Полиция', color:'#557cb1', art:'<path d="M0-9 8-5V2Q7 8 0 11Q-7 8-8 2V-5Z" fill="#557cb1"/><path d="m0-4 2 4 4 1-3 3 1 4-4-2-4 2 1-4-3-3 4-1Z" fill="#ffe2a0"/>' },
      { id:'workshop', point:WORKSHOP, name:'Автомастерская', color:'#517985', art:'<path d="M-7-8-10-4-5 1-1 0 7 9 10 6 1-3 2-7-2-10-3-5-6-4Z" fill="#d5ad68" stroke="#517985" stroke-width="1.3" stroke-linejoin="round"/>' },
      { id:'breakdown', point:BROKEN_CAR, drawAt:[-65,1130], name:'Сломанная машинка', color:'#b9786a', art:'<path d="M-9 5V-2H-5L-3-7H4L7-2H10V5Z" fill="#d49bb4"/><circle cx="-5" cy="6" r="2.5" fill="#69627c"/><circle cx="6" cy="6" r="2.5" fill="#69627c"/><path d="M9-10 6-6 10-4 7 0" stroke="#c1855f" fill="none" stroke-width="1.6"/>' },
      { id:'fire', point:FIRE_STATION, drawAt:[1040,850], name:'Пожарная часть', color:'#b95162', art:'<path d="M0-10C-10-2-12 5-6 9C0 14 10 8 8 0C5 4 3 4 3 1C3-4 1-6 0-10Z" fill="#d5775f"/>' },
      { id:'school', point:SCHOOL.point, fitWidth:740, name:'Школа', color:'#518492', art:'<path d="M-10-2 0-10 10-2H8V8H-8V-2Z" fill="#518492"/><circle cy="-3" r="2" fill="#fff1cd"/><path d="M-2 8V2H2V8" fill="#fff1cd"/>' },
      { id:'arena', point:ARENA, name:'Монстр-арена', color:'#8b5a69', art:'<rect x="-8" y="-6" width="16" height="10" rx="3" fill="#d6a168"/><circle cx="-7" cy="6" r="4" fill="#5b526e"/><circle cx="7" cy="6" r="4" fill="#5b526e"/>' },
      { id:'market', point:MARKET, name:'Супермаркет', color:'#8a674b', art:'<path d="M-9-6H-6L-3 5H6L9-3H-5M-1 0H7" fill="none" stroke="#8a674b" stroke-width="2" stroke-linejoin="round"/><circle cx="-2" cy="8" r="1.7" fill="#8a674b"/><circle cx="6" cy="8" r="1.7" fill="#8a674b"/>' },
      { id:'oldtown', point:OLDTOWN, drawAt:[OLDTOWN[0],95], name:'Старый город', color:'#9f6370', art:'<path d="M-9 8V-2L-5-8-1-2V8M-1 8V-5L3-10 7-5V8Z" fill="#e6b29a" stroke="#9f6370" stroke-width="1.4"/><path d="M-6 0H-4M2-2H4M2 3H4" stroke="#fff8e9" stroke-width="2"/>' },
      { id:'post', point:POST.door, drawAt:[POST.door[0],98], overview:[-588,201], name:'Почта', color:'#8c76bd', art:envelopeMark(0,0) },
    ];
    const placeArt = miniPlaces.map(place=>{
      const [x,y]=mapPoint(place.drawAt||place.point);
      const connector = place.drawAt ? `<path d="M${pts([mapPoint(place.point),[x,y]])}" stroke="${place.color}" stroke-width="1.1" fill="none" pointer-events="none"/>` : '';
      return `${connector}<g class="mini-place" data-map-place="${place.id}" role="button" tabindex="0" aria-label="На мини-карте: ${place.name}" transform="translate(${f(x)},${f(y)})"><title>${place.name}</title><rect x="-12" y="-12" width="24" height="24" rx="6" fill="#fffaf0" stroke="${place.color}" stroke-width="1.3"/>${place.art}</g>`;
    }).join('');
    nav.innerHTML = `<svg class="city-minimap" viewBox="0 0 ${MAP.w} ${MAP.h}" role="group" aria-label="Мини-карта города сверху. Нажми на район, чтобы перейти к нему">
      <rect width="${MAP.w}" height="${MAP.h}" rx="9" fill="#eee9df"/>
      ${parkArt}
      <path d="${miniRoads}" fill="none" stroke="#fff9ed" stroke-width="${f(2*BLOCK_EDGE*MAP.scale)}"/>
      <path d="${miniRoads}" fill="none" stroke="#c2bed0" stroke-width="${f(2*ROAD_HALF*MAP.scale)}"/>
      ${Object.values(GARAGES).map(({front,street,width,bays})=>bays.map(([u])=>mapRect(u-width/2,front,u+width/2,street-ROAD_HALF,'#c7ccd6','rx="1"')).join('')).join('')}
      ${[MARKET_PARK,TOW_PARK].map(p=>mapRect(p.u,p.v,p.u+(p.width??p.count*90+16),p.v+p.depth,'#c7ccd6','rx="2"')).join('')}
      ${PARKING_BAYS.map(({street,side,u0,u1,depth})=>{
        const curb=street+side*BLOCK_EDGE,end=curb+side*depth;
        return mapRect(u0,Math.min(curb,end),u1,Math.max(curb,end),'#c7ccd6','rx="1"');
      }).join('')}
      ${mapRect(2998,620+BLOCK_EDGE,3635,940-BLOCK_EDGE,'#cdbb9e','rx="3"')}
      ${mapRect(...AIRPORT.apron,'#ccd7e0','rx="1"')}${mapRect(...AIRPORT.runway,'#928fac','rx="1"')}
      <polygon points="${pts(Array.from({length:36},(_,i)=>mapPoint(racePoint(i/36))))}" fill="#dbe6db"
        stroke="#8c7c9a" stroke-width="3" pointer-events="none"/>
      ${roofs}
      <polygon class="city-miniview" fill="#674e8230" stroke="#5d3b7c" stroke-width="2" stroke-linejoin="round" pointer-events="none"/>
      ${placeArt}
    </svg>`;
    el.appendChild(nav);
    const mini = nav.querySelector('.city-minimap'), miniView=nav.querySelector('.city-miniview');
    const camera = { x: 750, y: 520, zoom: 1, base: 1500, ratio: 1, w: 1500, h: 900 };
    const caption = document.createElement('div');
    caption.className = 'city-caption';
    caption.setAttribute('role','status');
    caption.hidden = true;
    el.appendChild(caption);
    let captionPoint, captionTimeout;
    let drag = null, suppressMapClick = 0, followSchoolBus = false;
    const minimumZoom = () => Math.max(.35, camera.base / Math.min(WORLD.w, WORLD.h * camera.ratio));
    function updateCamera() {
      camera.zoom = Math.max(minimumZoom(), Math.min(2, camera.zoom));
      camera.w = Math.min(camera.base / camera.zoom, WORLD.w, WORLD.h * camera.ratio);
      camera.h = camera.w / camera.ratio;
      camera.x = Math.max(WORLD.x+camera.w/2,Math.min(WORLD.x+WORLD.w-camera.w/2,camera.x));
      camera.y = Math.max(WORLD.y+camera.h/2,Math.min(WORLD.y+WORLD.h-camera.h/2,camera.y));
      const x=camera.x-camera.w/2,y=camera.y-camera.h/2;
      svg.setAttribute('viewBox',`${f(x)} ${f(y)} ${f(camera.w)} ${f(camera.h)}`);
      svg.setAttribute('preserveAspectRatio','xMidYMid meet');
      // Видимая земля образует трапецию в плане; небо в рамку не входит.
      let footprint=[[x,y],[x+camera.w,y],[x+camera.w,y+camera.h],[x,y+camera.h]].map(([px,py])=>groundPoint(px,py));
      for(const [axis,bound,sign] of [[0,MAP.u0,1],[0,MAP.u1,-1],[1,MAP.v0,1],[1,MAP.v1,-1]]) {
        const clipped=[];
        for(let i=0;i<footprint.length;i++) {
          const a=footprint[i],b=footprint[(i+1)%footprint.length],insideA=(a[axis]-bound)*sign>=0,insideB=(b[axis]-bound)*sign>=0;
          if(insideA)clipped.push(a);
          if(insideA!==insideB){const t=(bound-a[axis])/(b[axis]-a[axis]);clipped.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);}
        }
        footprint=clipped;
      }
      miniView.setAttribute('points',pts(footprint.map(mapPoint)));
      placeCaption();
    }
    function fit() {
      const r=el.getBoundingClientRect(); if (!r.width || !r.height) return;
      camera.ratio=r.width/r.height; camera.base=r.width<600?760:camera.ratio>1.2?1500:1120; updateCamera();
    }
    function zoomBy(factor, clientX, clientY) {
      followSchoolBus = false;
      const r=svg.getBoundingClientRect(),nx=clientX == null ? .5 : (clientX-r.left)/r.width,ny=clientY == null ? .5 : (clientY-r.top)/r.height;
      const oldW=camera.w,oldH=camera.h;
      camera.zoom=Math.max(.35,Math.min(2,camera.zoom*factor)); updateCamera();
      camera.x+=(nx-.5)*(oldW-camera.w);camera.y+=(ny-.5)*(oldH-camera.h);updateCamera();
    }
    svg.setAttribute('tabindex','0'); svg.setAttribute('aria-label','Карта города Бипа. Стрелки перемещают карту, плюс и минус меняют масштаб.');
    svg.addEventListener('keydown',evt=>{
      if(evt.target!==svg)return;
      const moves={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]};
      if(moves[evt.key]){evt.preventDefault();followSchoolBus=false;camera.x+=moves[evt.key][0]*camera.w*.2;camera.y+=moves[evt.key][1]*camera.h*.2;updateCamera();}
      if(evt.key==='+'||evt.key==='='){evt.preventDefault();zoomBy(1.25);}
      if(evt.key==='-'){evt.preventDefault();zoomBy(.8);}
    });
    svg.addEventListener('wheel',evt=>{evt.preventDefault();zoomBy(Math.exp(-evt.deltaY*.0015),evt.clientX,evt.clientY);},{passive:false});
    const fingers=new Map();
    const pinchData=()=>{const p=[...fingers.values()];return {d:Math.hypot(p[1].x-p[0].x,p[1].y-p[0].y),x:(p[0].x+p[1].x)/2,y:(p[0].y+p[1].y)/2};};
    let pinch=null;
    svg.addEventListener('pointerdown',evt=>{
      if(evt.button!==0)return;
      fingers.set(evt.pointerId,{x:evt.clientX,y:evt.clientY});
      if(fingers.size===1)drag={id:evt.pointerId,x:evt.clientX,y:evt.clientY,cx:camera.x,cy:camera.y,moved:false};
      else if(fingers.size===2){pinch=pinchData();drag=null;suppressMapClick=Infinity;}
    });
    svg.addEventListener('pointermove',evt=>{
      if(!fingers.has(evt.pointerId))return;
      fingers.set(evt.pointerId,{x:evt.clientX,y:evt.clientY});
      if(fingers.size===2 && pinch){const next=pinchData();if(pinch.d>4)zoomBy(next.d/pinch.d,next.x,next.y);pinch=next;return;}
      if(!drag||drag.id!==evt.pointerId)return;
      const dx=evt.clientX-drag.x,dy=evt.clientY-drag.y;
      if(!drag.moved && Math.hypot(dx,dy)<7)return;
      followSchoolBus = false;
      drag.moved=true;svg.setPointerCapture(evt.pointerId);svg.classList.add('panning');
      const r=svg.getBoundingClientRect();camera.x=drag.cx-dx*camera.w/r.width;camera.y=drag.cy-dy*camera.h/r.height;updateCamera();
    });
    function endPointer(evt){
      if(drag?.moved||pinch)suppressMapClick=performance.now()+400;
      fingers.delete(evt.pointerId);if(svg.hasPointerCapture(evt.pointerId))svg.releasePointerCapture(evt.pointerId);
      drag=null;pinch=null;svg.classList.remove('panning');
    }
    svg.addEventListener('pointerup',endPointer);svg.addEventListener('pointercancel',endPointer);
    svg.addEventListener('pointerleave',evt=>{if(!svg.hasPointerCapture(evt.pointerId))endPointer(evt);});
    svg.addEventListener('click',evt=>{if(performance.now()<suppressMapClick){evt.preventDefault();evt.stopImmediatePropagation();}},{capture:true});
    let miniDragging=false;
    function goMini(point,fitWidth) {
      followSchoolBus = false;
      [camera.x,camera.y] = P(...point);
      if (fitWidth) camera.zoom = Math.min(camera.zoom,camera.base/fitWidth);
      updateCamera();
    }
    function pointMini(evt) {
      const p=mini.createSVGPoint();p.x=evt.clientX;p.y=evt.clientY;
      const at=p.matrixTransform(mini.getScreenCTM().inverse());
      const u=Math.max(MAP.u0,Math.min(MAP.u1,(at.x-MAP.pad)/MAP.scale+MAP.u0));
      const v=Math.max(MAP.v0,Math.min(MAP.v1,(at.y-MAP.pad)/MAP.scale+MAP.v0));
      goMini([u,v]);
    }
    mini.addEventListener('pointerdown',evt=>{miniDragging=true;mini.setPointerCapture(evt.pointerId);const place=miniPlaces.find(p=>p.id===evt.target.closest('[data-map-place]')?.dataset.mapPlace);if(place)goMini(place.overview||place.point,place.fitWidth);else pointMini(evt);});
    mini.addEventListener('pointermove',evt=>{if(miniDragging)pointMini(evt);});
    mini.addEventListener('keydown',evt=>{const place=miniPlaces.find(p=>p.id===evt.target.closest('[data-map-place]')?.dataset.mapPlace);if(place&&(evt.key==='Enter'||evt.key===' ')){evt.preventDefault();goMini(place.overview||place.point,place.fitWidth);}});
    mini.addEventListener('pointerup',()=>{miniDragging=false;});mini.addEventListener('pointercancel',()=>{miniDragging=false;});
    fit();
    if(window.ResizeObserver)new ResizeObserver(fit).observe(el);

    // ---------- машинки ----------
    const lightState = {};
    svg.querySelectorAll('.tlight').forEach(t => { lightState[t.dataset.k] = 'green'; });
    lightState['560,300'] = 'green';
    const lightPts = Object.keys(lightState).map(key => ({ key, point: key.split(',').map(Number) }));
    function setTrafficSignal(node,color) {
      node.dataset.light = color;
      const semyon = node.dataset.id === 'semyon';
      lightState[semyon?'560,300':node.dataset.k] = color;
      node.querySelectorAll(semyon?'.light':'.tl').forEach(lamp=>lamp.classList.toggle('on',lamp.classList.contains(color)));
    }
    const roadLayers = new Map([...svg.querySelectorAll('.C')].map(g => [Number(g.dataset.b), g]));
    const cars = CARS.map(c => {
      const g = document.createElementNS('http://www.w3.org/2000/svg', 'g');
      const layerNode = document.createElementNS(svg.namespaceURI,'g');
      layerNode.appendChild(g);
      g.setAttribute('class', 'mapcar tap');
      g.dataset.id = c.id;
      if(c.traffic){g.classList.add('district-car');g.dataset.route=c.route;}
      if (c.home) g.dataset.state = 'parked';
      if (c.label) { g.setAttribute('role', 'button'); g.setAttribute('tabindex', '0'); g.setAttribute('aria-label', c.label); g.classList.add('map-control'); }
      const side = c.service === 'monster' ? monsterArt(c) : c.service === 'tow' ? towArt(c) : c.service ? serviceArt(c) : c.traffic ? districtArt(c) : isAmbulance(c.id) ? ambulanceArt(c.id) : isQuarry(c.id) ? quarrySide(c.id) : Scene.CHARS[c.id]({ x: 0, y: 0, face: c.face, hideNumber: true });
      g.innerHTML = `${c.service === 'monster' ? '<rect x="-135" y="-225" width="270" height="254" fill="transparent"/><ellipse class="monster-shadow" cy="6" rx="149" ry="14" fill="#4c5aa6" opacity=".26"/>' : ''}<g class="vehicle-art"><g class="sideview">${side}</g>${c.traffic?districtArt(c,'front'):carFB(c.id, 'front', c.face)}${c.traffic?districtArt(c,'back'):carFB(c.id, 'back', c.face)}
        ${c.id === 'ryzhik' ? '<g class="bread-load" pointer-events="none"><path d="M-25 -166 Q-26 -197 4 -203 Q27 -209 25 -189 Q21 -171 -25 -166Z" fill="#ffdb9a" stroke="#ae705d" stroke-width="4"/><path d="M-14 -187 l9 11 M-2 -193 l9 11 M11 -198 l7 10" stroke="#ae705d" stroke-width="3" stroke-linecap="round"/></g>' : ''}</g>`;
      if (c.service) g.dataset.service = c.service;
      const loop = c.route ? districtRoads[c.route] : c.home
        ? makePath([c.home,c.service==='tow'?[c.home[0]+90,c.home[1]]:[c.home[0],c.exitY ?? 620]], true)
        : c.ring ? circleRoad : road;
      const d = c.start ? distanceAt(loop,c.start) : c.at;
      const pos = posAt(loop,d);
      const bay = c.garage ? svg.querySelector(`[data-garage-bay="${c.id}"]`) : null;
      const portal = bay?.querySelector('.garage-view');
      if (portal) portal.innerHTML = carFB(c.id,'front',c.face)+carFB(c.id,'back',c.face);
      return { ...c,g,layerNode,bay,portal,body:g.querySelector('.sideview .char'),art:g.querySelector('.vehicle-art'),
        loop,pos,d,band:-1,velocity:0,curb:parkingOffset(c,pos),queueDelay:0,
        blocked:0,backing:0,yieldTime:0 };
    });
    const schoolBus = cars.find(c=>c.id==='schoolBus');
    const deliveryVan = cars.find(c => c.id === 'ryzhik');
    const accidentNode = svg.querySelector('[data-id="accident"]');
    const accidentLabel = accidentNode.querySelector('.accident-sign text');
    let accident = null;
    const towWorkshopNode = svg.querySelector('[data-id="tow-workshop"]');
    const brokenCarNode = svg.querySelector('[data-id="broken-car"]');
    const fixedCarNode = svg.querySelector('[data-id="fixed-car"]');
    const breakdownPin = nav.querySelector('[data-map-place="breakdown"]');
    const repairLights = [...towWorkshopNode.querySelectorAll('.repair-light')];
    const incidents = new Map([...svg.querySelectorAll('[data-incident]')].map(node=>[node.dataset.incident,node]));
    const activeCalls = new Set(), waterJets = new Map();
    let fuelHose;
    const snowmanNode = svg.querySelector('[data-id="snowman"]');
    const pumpNode = svg.querySelector('.fuel-pump');
    const fuelLights = [...pumpNode.querySelectorAll('.fuel-light')];
    const junctionOwners=new Map();
    const snowNode = svg.querySelector('.road-snow');
    const chunks = [...snowNode.querySelectorAll('.snow-chunk')];
    const excavator = svg.querySelector('.kovshik');
    const crossingButton = svg.querySelector('.crossing-button');
    const puppy = svg.querySelector('[data-sid="puppy"]');
    let walking = 0, puppySide = 0, crossing = 'idle', crossingWait = 0;
    let cutSnow = 0, diggingTime = 0;
    let deliveryRequested = false;
    let night = false;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const airport = mountAirport(svg,placeInDepth,sayAt,reduce);
    const pedestrians = mountPedestrians(svg,placeInDepth,sayAt,reduce);
    const schoolRoute = mountSchoolRoute(schoolBus);
    const postRoute = mountPostRoute(cars.find(c=>c.id==='postVan'));
    const helicopter = mountPoliceHelicopter(svg,sayAt,reduce);
    const crane = mountCrane(svg,sayAt,sparkle,reduce);
    const race = mountRace(svg,sayAt,reduce);
    const holiday = mountHoliday(svg,roadLayers,sparkle,reduce);
    const sleigh = mountSleigh(svg,camera,sparkle,bubble,reduce);

    function parkingOffset(car,p) {
      if (car.ring || car.home || !p.du || p.dv) return 0;
      if (car.traffic && !['postVan','schoolBus'].includes(car.id)) return 0;
      if (car.id==='postVan' && Math.abs(p.u-POST.stop[0])>1) return 0;
      if (car.id==='schoolBus' && Math.abs(p.u-SCHOOL.stop[0])>1) return 0;
      const length = isQuarry(car.id) ? 70 : car.id==='papa' ? 63 : vehicleLength(car);
      const bay = PARKING_BAYS.find(bay=>Math.abs(p.v-bay.street)<=22
        && p.u-length >= bay.u0 && p.u+length <= bay.u1);
      if (!bay) return 0;
      const target = bay.street+bay.side*(BLOCK_EDGE+bay.depth/2);
      return (target-p.v-p.laneV)/p.du;
    }
    function groundPose(car,p=car.pos,curb=car.curb) {
      return { ...p,u:p.u+p.laneU-p.dv*curb,v:p.v+p.laneV+p.du*curb };
    }
    function aheadOf(p, [u, v]) { return (u - p.u) * p.du + (v - p.v) * p.dv; }
    function acrossFrom(p, [u, v]) { return Math.abs((u - p.u) * p.dv - (v - p.v) * p.du); }
    function approaching(p, point, near = 36, far = 96) {
      const ahead = aheadOf(p, point);
      return ahead > near && ahead < far && acrossFrom(p, point) < 43;
    }
    const zebra = [CROSSING.u, CROSSING.v];
    const zebraClearance = car => 23+vehicleLength(car);
    function onZebra(car,p) {
      return Math.abs(p.u - CROSSING.u) <= zebraClearance(car) && Math.abs(p.v - CROSSING.v) < ROAD_HALF;
    }
    function roadSpeed(car, p, priorityJunction, speed) {
      if (p.path === circleRoad) return speed;
      const brakeFor = (point, clearAt, stopAt) => {
        if (approaching(p, point, clearAt, stopAt + 55)) {
          const gap = aheadOf(p, point) - stopAt;
          speed = Math.min(speed, gap > 1 ? gap * 3 : 0);
        }
      };
      for(const {key,point} of trafficJunctions) { const owner=junctionOwners.get(key); if(owner&&owner!==car.id)brakeFor(point,72,138); }
      if (crossing !== 'idle') brakeFor(zebra,zebraClearance(car),zebraClearance(car)+14);
      if (cutSnow < chunks.length && p.dv > .7) brakeFor(SNOWBANK, 20, 76);
      if (!isEmergency(car)) {
        for (const { point, key } of lightPts) {
          // A vehicle that already owns the junction must clear it before yielding.
          // Stopping that owner for the siren would also block the emergency vehicle.
          const yielding = point === priorityJunction && junctionOwners.get(key) !== car.id;
          if (lightState[key] !== 'green' || yielding) {
            const clearance = ROAD_HALF+vehicleLength(car);
            brakeFor(point,clearance,clearance+8);
          }
        }
      }
      return speed;
    }
    function followingSpeed(car,traffic,speed) {
      const p = groundPose(car);
      for (const {other,pose} of traffic) {
        if (other===car || (other.inGarage && !other.job)) continue;
        const ahead = aheadOf(p,[pose.u,pose.v]);
        if (ahead<=0 || ahead>=150 || acrossFrom(p,[pose.u,pose.v])>=27) continue;
        if (p.du*pose.du+p.dv*pose.dv<.72) continue;
        const gap = ahead - (vehicleLength(car)+vehicleLength(other)+10);
        speed = Math.min(speed,Math.max(0,gap*2.7));
      }
      return speed < 2 ? 0 : speed;
    }
    function clearServiceLanes(traffic) {
      for (const {other} of traffic) {
        if (other.yieldTo && (other.go || !other.yieldTo.job)) other.yieldTo = null;
      }
      const needsRoom = traffic.filter(({other})=>other.yieldTo || (other.garage && other.job?.steps[0]?.path));
      for (const {other:driver,pose:service} of needsRoom) {
        for (const {other,pose} of traffic) {
          if (!other.traffic || other === schoolBus || other.go || other.yieldTo) continue;
          if (approaching(service,[pose.u,pose.v],-25,193) || Math.hypot(pose.u-service.u,pose.v-service.v)<128) {
            other.yieldTo = driver.yieldTo || driver;
            needsRoom.push({other,pose});
          }
        }
      }
    }
    function vehicleLength(car) {
      if (car.kind==='limousine') return 69;
      if (car.kind==='camper') return 50;
      if (car.service==='tow') return 57;
      if (car.kind==='minibus') return 50;
      if (car.service==='monster' || isQuarry(car.id) || car.kind==='bus' || car.kind==='truck') return 49;
      return 43;
    }
    function vehicleWidth(car) {
      return car.kind==='minibus'?28:car.service==='monster'?27:23;
    }
    function overlapScore(car,p,other,q) {
      const du = q.u-p.u, dv = q.v-p.v;
      if (Math.abs(du)>125 || Math.abs(dv)>125) return 0;
      const pLength=vehicleLength(car), qLength=vehicleLength(other);
      const pWidth=vehicleWidth(car), qWidth=vehicleWidth(other);
      const dot=Math.abs(p.du*q.du+p.dv*q.dv), cross=Math.abs(p.du*q.dv-p.dv*q.du);
      return Math.max(0,Math.min(
        pLength+qLength*dot+qWidth*cross-Math.abs(du*p.du+dv*p.dv),
        pWidth+qLength*cross+qWidth*dot-Math.abs(dv*p.du-du*p.dv),
        qLength+pLength*dot+pWidth*cross-Math.abs(du*q.du+dv*q.dv),
        qWidth+pLength*cross+pWidth*dot-Math.abs(dv*q.du-du*q.dv)));
    }
    function hasClearance(car,next,nextCurb,traffic) {
      const p = groundPose(car), q = groundPose(car,next,nextCurb);
      return traffic.every(({other,pose})=>{
        if (car===other) return true;
        const after = overlapScore(car,q,other,pose);
        return after<.25 || after<overlapScore(car,p,other,pose);
      });
    }
    function backUp(car,step,dt,traffic) {
      const path = step?.path || car.loop;
      const d = step?.d ?? car.d;
      const distance = Math.min(car.backing,dt*48,path.loop?Infinity:d);
      if (distance>0) {
        const previous = posAt(path,d-distance);
        if (hasClearance(car,previous,car.curb,traffic)) {
          if (step) step.d = d-distance;
          else car.d = wrapDistance(d-distance,path.length);
          car.pos = previous;
          car.backing -= distance;
          if (car.backing>0) return true;
        }
      }
      car.backing = 0;
      car.yieldTime = 1.15;
      return false;
    }
    function canGiveWay(car,step,traffic) {
      const p = groundPose(car), path = step?.path || car.loop;
      const d = step?.d ?? car.d;
      if (!path.loop && d<22) return false;
      const nearbyYield = traffic.some(({other,pose})=>other!==car
        && (other.backing||other.yieldTime)
        && Math.hypot(pose.u-p.u,pose.v-p.v)<230);
      return !nearbyYield && hasClearance(car,posAt(path,d-2),car.curb,traffic);
    }
    function vehicleSocket(car, sideX, sideY, faceX=sideX, faceY=sideY) {
      const {u,v,du,dv} = groundPose(car);
      const [x,y] = P(u,v,car.jump||0);
      const k = car.scale*PF(v), side = Math.abs(du)>=Math.abs(dv);
      const facing = du+K*dv>=0 ? 1 : -1;
      return side ? [x+sideX*k*facing,y+sideY*k] : [x+faceX*k,y+faceY*k];
    }
    function effectPath(className,d) {
      const path = document.createElementNS(svg.namespaceURI,'path');
      path.setAttribute('class',className);
      path.setAttribute('d',d);
      fx.appendChild(path);
      return path;
    }
    function connectWater(car,call) {
      const [x,y] = vehicleSocket(car,...NOZZLE.side,...NOZZLE.end);
      const [tx,ty] = P(...call.point,4);
      const arc = Math.max(27,Math.hypot(tx-x,ty-y)*.34);
      const d = `M${f(x)},${f(y)} Q${f((x+tx)/2)},${f(Math.min(y,ty)-arc)} ${f(tx)},${f(ty)}`;
      const stream = effectPath('rescue-water',d);
      const ripples = effectPath('rescue-water rescue-water-flow',d);
      waterJets.set(call.id,[stream,ripples]);
    }
    function connectFuel(car) {
      const [x,y] = P(...PUMP), k = PF(PUMP[1]);
      const [tx,ty] = vehicleSocket(car,-90,-51,-47,-55);
      fuelHose?.remove();
      fuelHose = effectPath('fuel-hose-connected',
        `M${f(x+14*k)},${f(y-12*k)} C${f(x+34*k)},${f(y+13*k)} ${f(tx-11*k)},${f(ty+39*k)} ${f(tx)},${f(ty)}`);
    }
    // Учитываем реальную глубину крыши и фасада, даже когда объект
    // и передний край здания находятся в одной полосе отрисовки.
    function maskBehindBuildings(actor,x,y,v) {
      const depth = Math.round(v/4)*4;
      let path = '';
      for (const building of buildingColumns.get(columnFor(x)) || []) {
        if (depth>=building.front || y+20<building.minY || y-150>building.maxY) continue;
        if (x+140<building.minX || x-140>building.maxX) continue;
        const slice = Math.max(depth,building.back);
        if (!building.slices.has(slice)) building.slices.set(slice,building.faces.map(face=>clipFace(face,slice)).join(''));
        path += building.slices.get(slice);
      }
      if (!path) {
        if (actor.masked) actor.layerNode.removeAttribute('mask');
        actor.masked = false;
        return;
      }
      if (!actor.occlusionMask) {
        const mask = document.createElementNS(svg.namespaceURI,'mask');
        mask.id = 'city-depth-mask-'+actor.id;
        mask.setAttribute('maskUnits','userSpaceOnUse');
        mask.setAttribute('width','560');
        mask.setAttribute('height','370');
        mask.innerHTML = '<rect x="-2500" y="-1800" width="10000" height="6000" fill="#fff"/><path fill="#000"/>';
        defs.appendChild(mask);
        actor.occlusionMask = mask;
        actor.occlusionShape = mask.lastElementChild;
      }
      if (path !== actor.occlusionPath) {
        actor.occlusionPath = path;
        actor.occlusionShape.setAttribute('d',path);
      }
      actor.occlusionMask.setAttribute('x',f(x-280));
      actor.occlusionMask.setAttribute('y',f(y-280));
      if (!actor.masked) actor.layerNode.setAttribute('mask',`url(#${actor.occlusionMask.id})`);
      actor.masked = true;
    }
    function placeInDepth(actor,x,y,v) {
      const band = bucketOf(v);
      if (band !== actor.band) {
        roadLayers.get(band).appendChild(actor.layerNode);
        actor.band = band;
      }
      maskBehindBuildings(actor,x,y,v);
    }
    function place(c) {
      if (c.beams !== night) { c.body.classList.toggle('beams',night); c.beams=night; }
      if (c.garage) {
        const { back,front,width } = GARAGES[c.garage];
        const {u,v} = groundPose(c);
        const withinBay = Math.abs(u-c.home[0])<width/2 && v>=back;
        const inGarage = withinBay && v<front;
        const open = !!c.job && withinBay && v<front+90;
        if (open !== c.gateOpen) {
          c.gateOpen = open;
          c.bay.classList.toggle('gate-open',open);
        }
        if (inGarage !== c.inGarage || open !== c.portalOpen) {
          c.inGarage = inGarage;
          c.portalOpen = open;
          c.g.dataset.inGarage = String(inGarage);
          c.layerNode.setAttribute('visibility',inGarage?'hidden':'visible');
          c.portal.setAttribute('visibility',inGarage&&open?'visible':'hidden');
        }
      }
      if (c.drawnPos === c.pos && c.drawnCurb === c.curb && c.drawnJump === (c.jump || 0) && c.drawnAngle === (c.stuntAngle || 0)) return;
      c.drawnPos=c.pos; c.drawnCurb=c.curb; c.drawnJump=c.jump||0; c.drawnAngle=c.stuntAngle||0;
      const p = groundPose(c), {u,v} = p;
      const [x,y] = P(u,v,c.jump||0);
      const right = p.du + K * p.dv >= 0;
      const view = Math.abs(p.du) >= Math.abs(p.dv) ? 'side' : p.dv > 0 ? 'front' : 'back';
      if (view !== c.view) { c.g.dataset.view = view; c.view = view; }
      const scl = c.scale * PF(v);
      // Wide quarry vehicles and the tow truck use a slightly foreshortened
      // end view so their visible tires fit the same marked lane.
      const endWidth = isQuarry(c.id) ? 118 : c.service==='tow' ? 89 : 0;
      const endScale = endWidth ? Math.min(1,(ROAD_HALF-LANE-3)/(endWidth*c.scale)) : 1;
      const sx = view === 'side' ? (right?scl:-scl) : scl*endScale;
      const transform=`translate(${f(x)},${f(y)}) scale(${f(sx * 1000) / 1000},${f(scl * 1000) / 1000})`;
      if (c.drawnTransform !== transform) { c.g.setAttribute('transform',transform); c.drawnTransform=transform; }
      if (c.inGarage) {
        c.portal.dataset.view = view;
        c.portal.setAttribute('transform',transform);
      }
      if (c.service === 'monster') {
        c.g.querySelector('.monster-shadow').setAttribute('transform', `translate(0,${f((c.jump || 0)/c.scale)})`);
        const rotation=`rotate(${f(c.stuntAngle || 0)} 0 -45)`;
        if (c.drawnRotation !== rotation) { c.art.setAttribute('transform',rotation); c.drawnRotation=rotation; }
      }
      placeInDepth(c,x,y,v);
    }
    cars.forEach(place);
    Scene.prepareTapMotion(svg);
    let watchVisual = () => {};

    // Observe stable visual groups rather than every bulb. No geometry reads are
    // needed in the driving loop; all routes keep running outside the camera.
    // Snow uses its entire travel envelope, so pausing an offscreen flake cannot
    // prevent it from ever falling into view.
    if (window.IntersectionObserver) {
      const visuals=new Set([...svg.querySelectorAll('.mapcar, .rescue-site, .fuel-pump, .city-pedestrian')]);
      for (const animation of svg.getAnimations?.({subtree:true}) || []) {
        const target=animation.effect?.target;
        if (!target || !('animationName' in animation)) continue;
        const anchor=target.closest('.mapcar, [data-sid], .map-fir, .map-tree, .maplamp, .tap, .clouds > g, .stars, .city-snow') || target.parentElement;
        if (anchor && anchor !== svg) visuals.add(anchor);
      }
      const observer=new IntersectionObserver(entries=>{
        for (const entry of entries) entry.target.classList.toggle('outside-camera',!entry.isIntersecting);
      },{root:el,rootMargin:'96px',threshold:0});
      for (const visual of visuals) observer.observe(visual);
      watchVisual = node => observer.observe(node);
    }

    let raf = 0, last = 0, running = false;
    function frame(t) {
      if (!running || document.hidden) { stop(); return; }
      const dt = last ? Math.min((t - last) / 1000, .05) : 0; last = t;
      airport.tick(dt);
      pedestrians.tick(dt);
      helicopter.tick(dt);
      crane.tick(dt);
      race.tick(dt);
      holiday.tick(dt);
      sleigh.tick(dt);
      postRoute.tick(dt);
      updateAccident(dt);
      updateCrossing(dt);
      updateSnow(dt);
      if (deliveryRequested && !deliveryVan.job) startDelivery();
      const respondingCar = cars.find(c=>isEmergency(c) && lightPts.some(({point})=>approaching(c.pos,point,-27,145)));
      const priorityJunction = respondingCar && lightPts.find(({point})=>approaching(respondingCar.pos,point,-27,145))?.point;
      const traffic = cars.map(other=>({other,pose:groundPose(other)}));
      clearServiceLanes(traffic);
      reserveJunctions(cars,junctionOwners,lightState);
      for (const entry of traffic) {
        const c = entry.other;
        const step = c.job?.steps[0], p = c.pos;
        if (step && !step.path) {
          step.elapsed += dt;
          step.tick?.(Math.min(1, step.elapsed / step.seconds));
          if (step.elapsed >= step.seconds && (!step.until || step.until())) finishStep(c);
          entry.pose = groundPose(c);
          place(c);
          continue;
        }
        if (c.backing || c.yieldTime) {
          const movingBack = c.backing ? backUp(c,step,dt,traffic) : false;
          if (!c.backing && !movingBack) c.yieldTime = Math.max(0,c.yieldTime-dt);
          entry.pose = groundPose(c);
          showDriving(c,movingBack);
          continue;
        }
        const clearing = crossing === 'waiting' && onZebra(c,entry.pose);
        const active = step || c.go || c.yieldTo || clearing;
        const targetCurb = active ? 0 : parkingOffset(c,p);
        const curb = reduce || Math.abs(c.curb-targetCurb)<.01 ? targetCurb
          : lerp(c.curb,targetCurb,Math.min(1,dt*5));
        if (curb!==c.curb && (reduce || hasClearance(c,p,curb,traffic))) c.curb=curb;
        const streetLimit = active ? c.service === 'monster' ? step?.speed ?? c.speed : roadSpeed(c, p, priorityJunction, step?.speed ?? c.speed) : 0;
        let limit = followingSpeed(c,traffic,streetLimit);
        if (active && Math.abs(c.curb)>1) limit = 0;
        if (streetLimit > 0 && !limit) c.queueDelay = .24;
        if (limit > 0 && c.queueDelay > 0) {
          c.queueDelay = Math.max(0, c.queueDelay - dt);
          limit = 0;
        }
        c.velocity = Math.min(limit, c.velocity + dt * 270);
        let moving = c.velocity > 0 && !reduce;
        if (step && reduce) {
          step.elapsed += dt;
          if (step.elapsed > .3) {
            c.pos = posAt(step.path, step.end);
            finishStep(c);
          }
        } else if (moving) {
          const path = step?.path || c.loop, delta = c.velocity*dt;
          const d = step ? Math.min(step.end,step.d+delta) : wrapDistance(c.d+delta,c.loop.length);
          const next = posAt(path,d);
          if (!hasClearance(c,next,c.curb,traffic)) {
            moving = false;
            c.velocity = 0;
            c.blocked += dt;
            // A car already entering a turn can back out to let cross traffic
            // pass when both lanes have reached the same corner.
            if (c.service!=='monster' && c.blocked>2.6 && canGiveWay(c,step,traffic)) {
              c.backing = 92;
              c.blocked = 0;
            }
          } else {
            c.blocked = 0;
            c.pos = next;
            if (step) {
              step.d = d;
              step.tick?.(Math.min(1,step.d/step.end));
              if (step.d>=step.end) finishStep(c);
            } else c.d = d;
          }
        }
        entry.pose = groundPose(c);
        showDriving(c, moving);
      }
      if (followSchoolBus && schoolBus.job && !drag && !pinch) {
        const {u,v} = groundPose(schoolBus);
        const [x,y] = P(u,v,48);
        if (Math.hypot(x-camera.x,y-camera.y)>1) {
          const easing = 1-Math.exp(-dt*5);
          camera.x = lerp(camera.x,x,easing);
          camera.y = lerp(camera.y,y,easing);
          updateCamera();
        }
      }
      raf = requestAnimationFrame(frame);
    }
    function showDriving(c, moving) {
      if (c.moving !== moving) {
        c.body.classList.toggle('driving', moving);
        c.g.classList.toggle('moving', moving);
        c.moving=moving;
      }
      place(c);
    }
    function start() { if (running || document.hidden) return; running = true; last = 0; raf = requestAnimationFrame(frame); }
    function stop() { running = false; cancelAnimationFrame(raf); }

    // У каждого выезда есть участки дороги и остановки. Тот же кадр, что ведёт
    // обычные машинки, проводит их через светофоры и возвращает на круг.
    function loopTo(car, point, speed, from=car.d) {
      const path = car.loop, d = wrapDistance(from, path.length);
      return { path, d, end: d + wrapDistance(distanceAt(path, point) - d, path.length), speed, elapsed: 0 };
    }
    function drive(points, speed) {
      const path = makePath(points,false,true);
      return { path, d: 0, end: path.length, speed, elapsed: 0 };
    }
    function dwell(seconds, begin, tick) { return { seconds, begin, tick, elapsed: 0 }; }
    function garageTrip(car,type,steps,done) {
      beginTrip(car,type,[dwell(.45),...steps],car.home,done);
    }
    function beginTrip(car, type, steps, rejoin, done) {
      car.blocked = car.backing = car.yieldTime = 0;
      car.job = { type, steps, rejoin, done };
      car.g.dataset.trip = type;
      beginStep(car);
    }
    function beginStep(car) {
      const step = car.job.steps[0];
      if (step.path) {
        step.begin?.();
        const next = posAt(step.path,step.d);
        const here = groundPose(car), there = groundPose(car,next);
        // Keep the arrival pose through a stop. The first moving frame checks
        // clearance for the new heading as well as the new position.
        if (Math.hypot(here.u-there.u,here.v-there.v)>.01) car.pos = next;
        if (step.d === step.end) finishStep(car);
      } else {
        car.velocity = 0;
        showDriving(car, false);
        step.begin?.();
      }
    }
    function finishStep(car) {
      const job = car.job;
      job.steps.shift();
      if (job.steps.length) {
        beginStep(car);
      } else {
        car.d = distanceAt(car.loop, job.rejoin);
        car.pos = posAt(car.loop, car.d);
        car.job = null;
        delete car.g.dataset.trip;
        car.g.classList.remove('responding', 'carrying-bread');
        if (car.home) {
          car.go = false; car.g.dataset.state = 'parked'; car.jump = car.stuntAngle = 0;
          delete car.g.dataset.stunt;
          showDriving(car, false);
          if (car.garage === 'ambulance') sayAt(car.home, 'Скорая в гараже!');
        }
        job.done?.();
        if (job.type === 'fuel') {
          pumpNode.dataset.state = 'idle';
          fuelLights.forEach(light => light.classList.remove('lit'));
        }
      }
    }

    function mountPostRoute(van) {
      const stops = POST_STOPS.map(stop=>({...stop,id:'post-parcel-'+stop.house}));
      let nextTrip = 1.5;
      van.g.dataset.state = 'loading';

      function deliver(stop) {
        const [u,v] = stop.door;
        const [x,y] = P(u,v), scale = PF(v)*1.13;
        let parcel, origin;
        const land = (x,y) => parcel.setAttribute('transform',`translate(${f(x)},${f(y)}) scale(${scale.toFixed(3)})`);
        return dwell(.85,()=>{
          van.g.dataset.state = 'delivering';
          parcel = document.createElementNS(svg.namespaceURI,'g');
          parcel.dataset.id = stop.id;
          parcel.dataset.state = 'arriving';
          parcel.setAttribute('class','post-parcel map-control');
          parcel.setAttribute('pointer-events','none');
          parcel.innerHTML = parcelArt(stop.kind);
          origin = vehicleSocket(van,-80,-55);
          land(...(reduce ? [x,y] : origin));
          roadLayers.get(bucketOf(v)).appendChild(parcel);
          stop.parcel = parcel;
        },progress=>{
          const t = reduce ? 1 : Math.min(1,progress/.85);
          if (parcel.dataset.state !== 'arriving') return;
          land(lerp(origin[0],x,t),lerp(origin[1],y,t)-Math.sin(t*Math.PI)*29);
          if (t===1) {
            parcel.dataset.state = 'ready';
            parcel.removeAttribute('pointer-events');
            parcel.setAttribute('role','button');
            parcel.setAttribute('tabindex','0');
            parcel.setAttribute('aria-label',`Открыть посылку у дома ${stop.house}`);
          }
        });
      }

      function send() {
        if (van.job) return false;
        const pending = stops.filter(stop=>!stop.parcel);
        if (!pending.length) return false;
        const steps = [];
        let distance = van.d;
        function driveTo(point,state) {
          const step = loopTo(van,point,van.speed,distance);
          distance = step.end;
          steps.push({...step,begin:()=>{ van.g.dataset.state = state; }});
        }
        for (const stop of pending) {
          driveTo([stop.door[0],POST.stop[1]],'outbound');
          steps.push(deliver(stop));
        }
        driveTo(POST.stop,'returning');
        beginTrip(van,'post',steps,POST.stop,()=>{
          van.g.dataset.state = 'loading';
          nextTrip = 2.5;
          showDriving(van,false);
        });
        return true;
      }

      function open(id) {
        const stop = stops.find(stop=>stop.id===id);
        const parcel = stop?.parcel;
        if (parcel?.dataset.state !== 'ready') return;
        parcel.dataset.state = 'opening';
        parcel.removeAttribute('tabindex');
        parcel.setAttribute('aria-disabled','true');
        parcel.setAttribute('pointer-events','none');
        stop.reveal = 0;
        stop.lid = parcel.querySelector('.parcel-lid');
        stop.toyNode = parcel.querySelector('.parcel-toy');
        const [x,y] = P(...stop.door,23);
        Scene.sound.found();
        sparkle(x,y,13,'#ffe7a0',41);
        sayAt([...stop.door,44],stop.toy);
        reveal(stop,0);
      }

      function reveal(stop,dt) {
        stop.reveal += dt;
        const time = stop.reveal;
        if (time>=1.8) {
          stop.parcel.remove();
          stop.parcel = null;
          stop.lid = stop.toyNode = null;
          return;
        }
        const rise = reduce ? 1 : Math.min(1,time/.32);
        const lift = 1-(1-rise)**2;
        const fade = Math.max(0,1-(time-1.23)/.57);
        stop.lid.setAttribute('transform',`translate(${f(-13*lift)},${f(-13*lift)}) rotate(${f(-28*lift)},-15,-22)`);
        stop.lid.setAttribute('opacity',1-lift);
        stop.toyNode.setAttribute('transform',`translate(0,${f(-37*lift)}) scale(${f(.5+.8*lift)})`);
        stop.toyNode.setAttribute('opacity',rise);
        stop.parcel.setAttribute('opacity',Math.min(1,fade));
      }

      return {
        tick(dt) {
          for (const stop of stops) if (stop.parcel?.dataset.state==='opening') reveal(stop,dt);
          if (van.job) return;
          nextTrip = Math.max(0,nextTrip-dt);
          if (nextTrip===0) send();
        },
        start(point) {
          if (send()) {
            Scene.sound.object('ryzhik');
            sayAt(point,'Везу посылки!');
          } else {
            sayAt(point,van.job?'Почтовый фургон в рейсе!':'Посылки у дверей. Открой их!');
          }
        },
        open,
      };
    }

    function mountSchoolRoute(bus) {
      const passengers = [...bus.g.querySelectorAll('.school-passenger')];
      const kids = SCHOOL_KIDS.map((kid,i)=>{
        const id = 'school-child-'+i;
        const layerNode = document.createElementNS(svg.namespaceURI,'g');
        const node = document.createElementNS(svg.namespaceURI,'g');
        layerNode.appendChild(node);
        layerNode.setAttribute('pointer-events','none');
        node.setAttribute('class','city-pedestrian school-child');
        node.innerHTML = pedestrianArt(kid);
        return {id,node,layerNode,seat:passengers[i]};
      });
      const stops = SCHOOL_STOPS.map((stop,i)=>({...stop,kids:kids.slice(i*2,i*2+2)}));
      bus.g.dataset.state = 'parked';

      function pose(kid, [u,v], facing, walking) {
        const [x,y] = P(u,v), k = PF(v)*.72;
        kid.node.dataset.activity = walking && !reduce ? 'walking' : 'waiting';
        kid.node.setAttribute('transform',`translate(${f(x)},${f(y)}) scale(${(k*facing).toFixed(3)},${k.toFixed(3)})`);
        kid.layerNode.setAttribute('visibility','visible');
        placeInDepth(kid,x,y,v);
      }
      function seat(kid,occupied) {
        kid.seat.setAttribute('visibility',occupied?'visible':'hidden');
        kid.layerNode.setAttribute('visibility','hidden');
      }
      function transfer(group,points,boarding,state,line,hideAtEnd=false) {
        const seconds = reduce ? .8 : 2.45;
        return dwell(seconds,()=>{
          bus.g.dataset.state = state;
          bus.g.dataset.doors = 'open';
          Scene.sound.click();
          sayAt([bus.pos.u,bus.pos.v,38],line);
          if (!boarding) group.forEach(kid=>seat(kid,false));
        },progress=>{
          const p = groundPose(bus);
          const door = [p.u+27*p.du,p.v+13*p.du];
          group.forEach((kid,i)=>{
            const delay = reduce ? 0 : i * .12;
            const walk = Math.max(0,Math.min(1,(progress-delay)/.62));
            const t = reduce ? Number(walk>=.5) : walk;
            const point = points[i];
            const from = boarding ? point : door, to = boarding ? door : point;
            if (progress<delay && !boarding) return;
            if (t===1 && (boarding || hideAtEnd)) {
              seat(kid,boarding);
              return;
            }
            const facing = to[0]+K*to[1]>=from[0]+K*from[1] ? 1 : -1;
            pose(kid,[lerp(from[0],to[0],t),lerp(from[1],to[1],t)],facing,t>0&&t<1);
          });
        });
      }
      const gate = kids.map((_,i)=>[SCHOOL.door[0]+(i-1.5)*11,SCHOOL.door[1]+4]);
      stops.forEach(stop=>stop.kids.forEach((kid,i)=>pose(kid,stop.wait[i],1,false)));

      return {
        start() {
          followSchoolBus = !reduce;
          if (bus.job) {
            sayAt([bus.pos.u,bus.pos.v,38],bus.g.dataset.state==='class'?'Сейчас урок!':'Школьный автобус уже в рейсе!');
            return;
          }
          let distance = bus.d;
          const driveTo = (point,state) => {
            const path = bus.loop, d = distance;
            distance += wrapDistance(distanceAt(path,point)-d,path.length);
            return {path,d,end:distance,speed:bus.speed,elapsed:0,begin:()=>{
              bus.g.dataset.state = state;
              bus.g.dataset.doors = 'closed';
            }};
          };
          const steps = [];
          for (const stop of stops) {
            stop.kids.forEach((kid,i)=>pose(kid,stop.wait[i],1,false));
            steps.push(driveTo(stop.point,'collecting'),transfer(stop.kids,stop.wait,true,'boarding','Садитесь! Едем в школу.'));
          }
          steps.push(driveTo(SCHOOL.stop,'to-school'),
            dwell(.85,()=>{bus.g.dataset.state='parking';},progress=>{
              bus.curb=parkingOffset(bus,bus.pos)*(reduce?1:progress);
            }),
            transfer(kids,gate,false,'arriving','Приехали в школу!',true),
            dwell(2,()=>{
              Scene.sound.ping();
              bus.g.dataset.state = 'class';
              bus.g.dataset.doors = 'closed';
              sayAt(SCHOOL.door,'Звенит звонок, начинается урок!');
            }),
            transfer(kids,gate,true,'leaving-school','Уроки закончились. Едем домой!'));
          for (const stop of stops) {
            steps.push(driveTo(stop.point,'to-homes'),transfer(stop.kids,stop.home,false,'dropping-off','До завтра! Мы у дома.',true));
          }
          steps.push(driveTo(SCHOOL.stop,'returning'));
          Scene.sound.object('bus');
          sayAt(SCHOOL.stop,'Поехали за школьниками!');
          beginTrip(bus,'school',steps,SCHOOL.stop,()=>{
            followSchoolBus = false;
            bus.g.dataset.state = 'parked';
            showDriving(bus,false);
          });
        },
      };
    }

    function placePuppy(v, north) {
      const [x, y] = P(CROSSING.u, v), k = .64 * PF(v);
      puppy.setAttribute('transform', `translate(${f(x)},${f(y)}) scale(${north ? -k : k},${k})`);
      const layer = roadLayers.get(bucketOf(v));
      if (puppy.parentNode !== layer) layer.appendChild(puppy);
    }
    function setCrossing(state) {
      crossing = state;
      crossingButton.dataset.state = state;
      puppy.classList.toggle('puppy-walking', state === 'walking');
    }
    function updateCrossing(dt) {
      if (crossing === 'waiting') {
        crossingWait += dt;
        if (crossingWait < .45 || (!reduce && cars.some(c=>onZebra(c,groundPose(c))))) return;
        walking = 0;
        setCrossing('walking');
        sayAt(zebra, 'Пончик, иди!');
      }
      if (crossing !== 'walking') return;
      walking = Math.min(1, walking + dt / (reduce ? .5 : 1.65));
      const { north, south } = CROSSING;
      const from = puppySide ? south : north, to = puppySide ? north : south;
      if (!reduce || walking === 1) placePuppy(lerp(from, to, walking), puppySide);
      if (walking === 1) {
        puppySide = 1 - puppySide;
        setCrossing('idle');
      }
    }

    function updateSnow(dt) {
      if (cutSnow === chunks.length || !excavator.classList.contains('digging')) return;
      diggingTime += dt;
      if (diggingTime < .95 + 2.2 * cutSnow) return;
      chunks[cutSnow++].classList.add('scooped');
      if (cutSnow === chunks.length) {
        snowNode.dataset.cleared = 'true';
        snowNode.setAttribute('aria-label', 'Вернуть сугроб на дорогу');
        sayAt(SNOWBANK, 'Дорога свободна!');
      }
    }
    function resetSnow() {
      if (cutSnow !== chunks.length) return;
      diggingTime = cutSnow = 0;
      excavator.classList.remove('digging');
      chunks.forEach(chunk => chunk.classList.remove('scooped'));
      snowNode.dataset.cleared = 'false';
      snowNode.setAttribute('aria-label', 'Сугроб на дороге');
      sayAt(SNOWBANK, 'Снова снег!');
    }

    function startFuel() {
      if (pumpNode.dataset.state !== 'idle') return;
      const available = cars.filter(car => !car.home && !car.traffic && !car.job);
      const distance = car => Math.hypot(car.pos.u - PUMP[0], car.pos.v - PUMP[1]);
      const car = available.sort((a, b) => distance(a) - distance(b))[0];
      if (!car) return;
      const bay = [1155,848];
      const roundabout = [672, 620], rejoin = car.ring ? roundabout : [958, 922];
      const approach = [982, 806];
      const onSouth = car.pos.v === 922 && car.pos.u >= 685;
      const steps = [];
      if (car.ring) {
        steps.push(loopTo(car, roundabout, 108),
          drive([roundabout, [982, 620], [982, 806], [1020, 851], bay], 142));
      } else if (onSouth) {
        const from = groundPose(car);
        car.curb = 0;
        steps.push(drive([[from.u,from.v],[from.u,940+LANE],[982,940+LANE],[1011,928],bay],125));
      } else {
        steps.push(loopTo(car, approach, 155), drive([approach, [1017, 842], bay], 112));
      }
      steps.push(dwell(2.4, () => {
        pumpNode.dataset.state = 'filling';
        connectFuel(car);
        sayAt(PUMP, 'Заправляемся!');
      }, progress => {
        fuelLights.forEach((light, i) => light.classList.toggle('lit', progress >= (i + 1) / 4));
      }), dwell(.5, () => {
        pumpNode.dataset.state = 'full';
        fuelHose?.remove();
        fuelHose = null;
        sayAt(PUMP, 'Бак полон!');
      }));
      const depart = [bay,[1175,860],[1260,860],[1268,908]];
      const exit = car.ring ? [...depart,[1060,908],[1032,867],[1032,651],[982,620],[947,620],rejoin]
        : [...depart,[rejoin[0],940-LANE]];
      steps.push(drive(exit, 122));
      pumpNode.dataset.state = 'waiting';
      sayAt(PUMP, 'К заправке!');
      beginTrip(car, 'fuel', steps, rejoin);
    }

    function startDelivery() {
      const car = deliveryVan, roundaboutEast = [672, 620], roundaboutSouth = [560, 732];
      const {bakery,fire:firePorch,kindergarten} = BREAD_STOPS;
      deliveryRequested = false;
      beginTrip(car, 'bread', [
        loopTo(car, roundaboutEast, 112),
        drive([roundaboutEast, [715,620], [715,bakery[1]], bakery], 110),
        dwell(.85, () => {
          car.g.classList.add('carrying-bread');
          sayAt(bakery, 'Хлеб готов!');
        }),
        drive([bakery,[812,bakery[1]],[812,620],[982,620],[982,922],[775,922],[760,firePorch[1]],firePorch], 148),
        dwell(.9, () => sayAt(firePorch, 'Хлеб для пожарных!')),
        drive([firePorch,[650,firePorch[1]],[650,922],[kindergarten[0],922],kindergarten], 152),
        dwell(.9, () => {
          car.g.classList.remove('carrying-bread');
          sayAt(kindergarten, 'Хлеб для детского сада!');
        }),
        drive([kindergarten,[kindergarten[0],940+LANE],[525,940+LANE],[557,916],roundaboutSouth], 142),
      ], roundaboutSouth);
    }

    let ambulanceCalls = 0;
    function dispatchAmbulance(car) {
      car ||= cars.find(c => isAmbulance(c.id) && !c.job);
      if (!car || car.job) { sayAt(HOSPITAL, car ? 'Эта скорая уже в пути' : 'Скорые уже в пути'); return; }
      const home = car.home, west = ambulanceCalls++ % 2 === 0;
      const outward = west
        ? [home,[home[0],620],[1600,620],[1000,620],[1000,940],[560,940],[560,1260],[120,1260]]
        : [home,[home[0],620],[2040,620],[2040,940],[2480,940],[2480,1260]];
      const destination = outward.at(-1), back = [...outward].reverse();
      car.g.classList.add('responding'); car.g.dataset.state = 'outbound';
      Scene.sound.object('mayak');
      sayAt(home,'Скорая спешит на помощь!');
      garageTrip(car,'ambulance',[
        drive(outward,165),
        dwell(2.5,()=>{ car.g.classList.remove('responding'); car.g.dataset.state='helping'; sayAt(destination,'Врач помогает'); }),
        dwell(.6,()=>{ car.g.dataset.state='returning'; sayAt(destination,'Возвращаемся в больницу'); }),
        drive(back,125),
      ]);
    }

    function setAccidentState(state, label, caption) {
      accidentNode.dataset.state = state;
      accidentLabel.textContent = label;
      if (caption) sayAt(ACCIDENT.point,caption);
    }

    function callAccident() {
      if (accident) {
        sayAt(ACCIDENT.point, {
          waiting:'Ждём свободные машины', outbound:'Полиция и скорая едут!',
          helping:'Полиция и скорая на месте!', cleared:'Машины возвращаются в гаражи',
        }[accidentNode.dataset.state]);
        return;
      }
      accident = { arrivals:0, returns:0, assistTime:0 };
      setAccidentState('waiting','Ждём помощь');
      updateAccident(0);
      if (accidentNode.dataset.state === 'waiting') sayAt(ACCIDENT.point,'Ждём свободные машины');
    }

    function updateAccident(dt) {
      if (!accident) return;
      const { state } = accidentNode.dataset;
      if (state === 'helping') {
        accident.assistTime += dt;
        if (accident.assistTime >= 3.2) {
          setAccidentState('cleared','Всё хорошо','Все в порядке!');
          Scene.sound.found();
        }
      } else if (state === 'waiting') {
        const police = cars.find(c=>c.service === 'police' && !c.job);
        const ambulance = cars.find(c=>isAmbulance(c.id) && !c.job);
        if (!police || !ambulance) return;
        setAccidentState('outbound','Помощь едет','Полиция и скорая едут!');
        Scene.sound.object('mayak');
        const policeRoute = [police.home,[police.home[0],940],[1000,940],[1000,620],[ACCIDENT.policeBay[0],620],ACCIDENT.policeBay];
        const ambulanceRoute = [ambulance.home,[ambulance.home[0],620],[ACCIDENT.ambulanceBay[0],620],ACCIDENT.ambulanceBay];
        for (const [car,route] of [[police,policeRoute],[ambulance,ambulanceRoute]]) {
          car.g.classList.add('responding');
          car.g.dataset.state = 'outbound';
          garageTrip(car,'accident',[
            drive(route,182),
            { ...dwell(.1,()=>{
              car.g.classList.remove('responding');
              car.g.dataset.state = 'helping';
              if (++accident.arrivals === 2) setAccidentState('helping','Помощь здесь','Полиция и скорая на месте!');
            }), until:()=>accidentNode.dataset.state === 'cleared' },
            dwell(.2,()=>{ car.g.dataset.state = 'returning'; }),
            drive([...route].reverse(),135),
          ],()=>{
            if (++accident.returns === 2) accident = null;
          });
        }
      }
    }

    function dispatchTow() {
      const car = cars.find(c => c.id === 'towTruck');
      if (car.job) { sayAt(WORKSHOP, 'Эвакуатор уже помогает машинке'); return; }
      const home = car.home, stop = TOW_PICKUP;
      const outward = [home,[home[0],620],[-1182,620],[-1182,958],[-302,958],[-302,stop[1]],stop];
      const returnRoute = [stop,[118,stop[1]],[118,958],[560,958],[560,1260],[-1182,1260],[-1182,620],[-1640,620],[-1640,TOW_DROPOFF[1]],TOW_DROPOFF];
      const parkRoute = [TOW_DROPOFF,[-1305,TOW_DROPOFF[1]],[-1305,620],[-1610,620],[-1610,home[1]],home];
      const cargo = car.g.querySelector('.sideview .tow-cargo');
      function slideCargo(progress) {
        const x = lerp(TOW_RAMP[0],TOW_BED[0],progress), rampTop = -172;
        const y = x < rampTop ? lerp(TOW_RAMP[1],-66,(x-TOW_RAMP[0])/(rampTop-TOW_RAMP[0]))
          : lerp(-66,TOW_BED[1],(x-rampTop)/(TOW_BED[0]-rampTop));
        const scale = lerp(RECOVERY_SCALE/TOW_SCALE,.5,progress);
        cargo.setAttribute('transform', `translate(${f(x)},${f(y)}) scale(${scale.toFixed(3)})`);
      }
      brokenCarNode.removeAttribute('hidden'); brokenCarNode.dataset.state = 'broken';
      fixedCarNode.setAttribute('hidden',''); fixedCarNode.dataset.state = 'waiting';
      breakdownPin.removeAttribute('hidden');
      repairLights.forEach(light => light.classList.remove('lit'));
      towWorkshopNode.dataset.state = 'outbound'; towWorkshopNode.classList.add('gate-open');
      car.g.dataset.state = 'outbound'; car.g.classList.add('responding');
      Scene.sound.object('truck'); sayAt(BROKEN_CAR,'Эвакуатор спешит на помощь!');
      beginTrip(car,'tow',[
        dwell(.4), drive(outward,118),
        dwell(2.4, () => {
          car.g.dataset.state = 'loading'; brokenCarNode.dataset.state = 'loading';
          brokenCarNode.setAttribute('hidden',''); breakdownPin.setAttribute('hidden','');
          slideCargo(0);
          sayAt(stop,'Затягиваем машинку на платформу');
        }, p => { if (!reduce || p === 1) slideCargo(p); }),
        dwell(.5, () => {
          brokenCarNode.dataset.state = 'transported'; car.g.classList.add('loaded');
          car.g.dataset.state = 'returning'; sayAt(stop,'Везём машинку в мастерскую!');
        }),
        drive(returnRoute,104),
        dwell(1.7, () => {
          car.g.dataset.state = 'unloading'; car.g.classList.remove('responding');
          sayAt(TOW_DROPOFF,'Осторожно снимаем машинку');
        }, p => { if (!reduce || p === 1) slideCargo(1-p); }),
        dwell(2.8, () => {
          car.g.classList.remove('loaded'); car.g.dataset.state = 'repairing';
          fixedCarNode.removeAttribute('hidden'); fixedCarNode.dataset.state = 'repairing';
          towWorkshopNode.dataset.state = 'repairing'; sayAt(REPAIR_BAY,'Чиним мотор и проверяем колёса');
        },p=>repairLights.forEach((light,i)=>light.classList.toggle('lit',p>=(i+1)/4))),
        dwell(.6, () => {
          fixedCarNode.dataset.state = 'ready'; towWorkshopNode.dataset.state = 'ready';
          brokenCarNode.dataset.state = 'delivered'; Scene.sound.found(); sayAt(REPAIR_BAY,'Машинка снова здорова!');
        }),
        drive(parkRoute,85),
      ], home, () => {
        towWorkshopNode.classList.remove('gate-open');
        sayAt(home,'Эвакуатор вернулся на стоянку');
      });
    }

    let fireCallNumber = 0, patrolNumber = 0;
    function dispatchService(service, chosen) {
      const station = service === 'fire' ? FIRE_STATION : POLICE_STATION;
      const car = chosen || cars.find(c=>c.service===service && !c.job);
      if (!car || car.job) { sayAt(station,car?'Эта машина уже на задании':'Все машины на задании'); return; }
      const home = car.home, exit = [home[0],922];
      if (service === 'fire') {
        const ordered = FIRE_CALLS.map((_,i)=>FIRE_CALLS[(i+fireCallNumber)%FIRE_CALLS.length]);
        const call = ordered.find(call=>!activeCalls.has(call.id));
        if (!call) { sayAt(station,'Спасатели уже помогают'); return; }
        fireCallNumber = (FIRE_CALLS.indexOf(call)+1)%FIRE_CALLS.length;
        activeCalls.add(call.id);
        const incident = incidents.get(call.id), cat = incident.querySelector('.cat-position');
        incident.dataset.state = 'waiting';
        incident.style.setProperty('--fire-left','1');
        if (cat) cat.setAttribute('transform','translate(5,-88)');
        const outward = [home,exit,...call.via,call.stop];
        const back = call.returnVia
          ? [call.stop,...call.returnVia,[home[0],940],home]
          : [...outward].reverse();
        car.g.dataset.state = 'outbound'; car.g.classList.add('responding');
        Scene.sound.object('mayak'); sayAt(home,call.label);
        garageTrip(car,'fire',[
          dwell(.05+(activeCalls.size-1)*2.8), drive(outward,168),
          dwell(3.2,()=>{
            car.g.dataset.state='helping'; incident.dataset.state='working';
            car.g.classList.remove('responding');
            if (!cat) connectWater(car, call);
            sayAt(call.point,call.kind==='cat'?'Котик, спускайся!':'Вода — на огонь!');
          },progress=>{
            if (cat) cat.setAttribute('transform',`translate(${f(lerp(5,28,progress))},${f(lerp(-88,0,progress))})`);
            else incident.style.setProperty('--fire-left',String(1-progress));
          }),
          dwell(1,()=>{
            waterJets.get(call.id)?.forEach(jet=>jet.remove());
            waterJets.delete(call.id);
            incident.dataset.state='done';
            sayAt(call.point,call.kind==='cat'?'Котик в безопасности!':'Огонь потушен!');
          }),
          dwell(.3,()=>{ car.g.dataset.state='returning'; sayAt(call.stop,'Возвращаемся в часть'); }),
          drive(back,135),
        ],()=>{
          activeCalls.delete(call.id); incident.dataset.state='idle';
          sayAt(home,'Пожарная в гараже!');
        });
      } else {
        const patrols = [
          { via:[[-1182,922],[-1182,318],[-338,318],[-338,922],[-401,922],[-450,856]], depart:[[-497,856],[-546,922]], text:'Проверим старый город' },
          { via:[[-742,922],[-742,638],[138,638],[138,318],[1618,318],[1618,638],[1618,922]], text:'Патруль восточных улиц' },
          { via:[[-742,922],[-742,1242],[102,1242],[102,1562],[1582,1562],[1582,1278],[578,1278],[578,922]], text:'Проверим южные кварталы' },
        ];
        const route = patrols[patrolNumber++%patrols.length], stop = route.via.at(-1);
        car.g.dataset.state='outbound'; car.g.classList.add('responding');
        Scene.sound.click(); sayAt(home,route.text);
        garageTrip(car,'police',[
          drive([home,exit,...route.via],138),
          dwell(1.6,()=>{ car.g.dataset.state='patrolling'; sayAt(stop,'Всё спокойно! Патруль окончен'); }),
          dwell(.3,()=>{ car.g.dataset.state='returning'; car.g.classList.remove('responding'); }),
          drive([stop,...(route.depart || []),exit,home],115),
        ],()=>sayAt(home,'Патруль вернулся в гараж!'));
      }
    }

    const monsterQueue = [];
    let arenaActive = null;
    function dispatchMonster(chosen) {
      const car = chosen || cars.find(c=>c.service==='monster' && !c.job && !monsterQueue.includes(c));
      if (!car || car.job || monsterQueue.includes(car)) { sayAt(ARENA,car?'Этот монстр-трак уже выступает или ждёт':'Все монстр-траки на арене'); return; }
      if (arenaActive) {
        monsterQueue.push(car); car.g.dataset.state='queued';
        sayAt(car.home,'Жду своей очереди на трамплин!'); return;
      }
      arenaActive=car;
      const home=car.home;
      function stunt(name,points,speed,tick) {
        const step = drive(points,speed);
        step.tick=progress=>{ if (!reduce) tick(progress); };
        return [dwell(.15,()=>{ car.g.dataset.stunt=name; car.g.dataset.state='performing'; }),step,
          dwell(.15,()=>{ car.jump=car.stuntAngle=0; delete car.g.dataset.stunt; })];
      }
      const { start, crest, height, run } = ARENA_RAMP;
      const arenaLane = 818;
      const climb = drive([[start,run],[crest,run]],110);
      climb.tick = progress => {
        car.jump = height * progress;
        car.stuntAngle = -Math.atan2(height,crest-start)*180/Math.PI*Math.min(1,progress*5);
      };
      car.g.dataset.state='outbound'; Scene.sound.object('truck');
      sayAt(home,'Монстр-трак, на арену!');
      beginTrip(car,'monster',[
        drive([home,[home[0],arenaLane],[3020,arenaLane],[3020,run],[start,run]],148),
        climb,
        ...stunt('jump',[[crest,run],[3510,run]],150,p=>{
          car.jump=height*(1-p)+70*Math.sin(Math.PI*p);
          car.stuntAngle=-Math.atan2(height,crest-start)*180/Math.PI*(1-p)+15*Math.sin(Math.PI*p);
        }),
        dwell(.6,()=>{ sayAt([3510,842],'Прыжок с трамплина!'); Scene.sound.found(); }),
        drive([[3510,842],[3570,824],[3570,arenaLane],[3480,arenaLane]],145),
        ...stunt('wheelie',[[3480,arenaLane],[3260,arenaLane]],115,p=>{ car.stuntAngle=-30*Math.sin(Math.PI*p); }),
        dwell(.4,()=>sayAt([3260,arenaLane],'На задних колёсах!')),
        drive([[3260,arenaLane],[2998,arenaLane],[2998,844],[3100,844]],130),
        dwell(1.7,()=>{ car.g.dataset.stunt='spin'; sayAt([3100,844],'Сальто!'); },p=>{ if(!reduce){car.stuntAngle=360*p;car.jump=90*Math.sin(Math.PI*p);} }),
        dwell(.2,()=>{ car.jump=car.stuntAngle=0; delete car.g.dataset.stunt; car.g.dataset.state='returning'; }),
        drive([[3100,844],[2998,844],[2998,arenaLane],[home[0],arenaLane],home],112),
      ],home,()=>{
        Scene.sound.ping(); sayAt(home,'Трюки закончены! На стоянку');
        arenaActive=null;
        const next=monsterQueue.shift(); if(next)dispatchMonster(next);
      });
    }

    function shiftGear(car) {
      car.gear = (car.gear+1)%(car.gears.length+1);
      const gear = car.gears[car.gear-1];
      car.go = !!gear;
      car.speed = (gear || car.gears[0]).speed;
      car.g.dataset.gear = car.gear;
      Scene.sound.object(gear ? gear.sound : 'light');
      return gear ? gear.say : 'Стоп!';
    }

    // ---------- касания ----------
    function toSvg(evt) { const p = svg.createSVGPoint(); p.x = evt.clientX; p.y = evt.clientY; return p.matrixTransform(svg.getScreenCTM().inverse()); }
    function sayAt(point, text) {
      const [x, y] = P(...point);
      bubble(x, y - 45, text);
    }
    function placeCaption() {
      if (!captionPoint) return;
      const [x,y] = captionPoint;
      const nx = .5+(x-camera.x)/camera.w, ny = .5+(y-camera.y)/camera.h;
      caption.hidden = nx < 0 || nx > 1 || ny < 0 || ny > 1;
      if (caption.hidden) return;
      const { clientWidth: width,clientHeight: height } = el;
      const half = caption.offsetWidth/2+8;
      caption.style.left = `${Math.max(half,Math.min(width-half,nx*width))}px`;
      caption.style.top = `${Math.max(75,Math.min(height-caption.offsetHeight-82,ny*height-caption.offsetHeight))}px`;
    }
    function bubble(x, y, text) {
      captionPoint = [x,y];
      caption.textContent = text;
      placeCaption();
      clearTimeout(captionTimeout);
      captionTimeout = setTimeout(() => {
        captionPoint = null;
        caption.hidden = true;
        caption.textContent = '';
      },1800);
    }
    function sparkle(x, y, n = 8, color = '#fff6c8', radius=70) {
      for (let i = 0; i < n; i++) {
        const g = document.createElementNS(svg.namespaceURI,'g');
        const a = i/n*Math.PI*2, d = radius*(.57+Math.random()*.43);
        const tx = f(x+Math.cos(a)*d), ty = f(y+Math.sin(a)*d);
        g.setAttribute('class','city-spark');
        g.innerHTML = Scene.starPath(6+Math.random()*4,2.5,color);
        fx.appendChild(g);
        if (reduce || !g.animate) g.setAttribute('transform',`translate(${tx},${ty})`);
        else g.animate([
          { transform:`translate(${f(x)}px,${f(y)}px) scale(.3)`, opacity:1 },
          { transform:`translate(${tx}px,${ty}px)`, opacity:0 }
        ],{duration:800,easing:'ease-out'});
        setTimeout(()=>g.remove(),820);
      }
    }
    function setNight(on) {
      if (night && !on && deliveryVan.job?.type !== 'bread') deliveryRequested = true;
      if (on) deliveryRequested = false;
      night = on;
      Scene.sound.object('sun');
      svg.classList.toggle('night', on);
      cars.forEach(c => { if(c.beams!==on){c.body.classList.toggle('beams',on);c.beams=on;} });
      svg.querySelectorAll('.sprite .char').forEach(ch => ch.classList.toggle('beams', on));
      hooks.onNight?.(on);
    }
    const NAMES = { quarryDump: 'Карьерный самосвал', quarryTractor: 'Карьерный трактор', bip: 'Би-би! Я Бип!', papa: 'Бу-у! Папа Буран!', ryzhik: 'Привет, я Тыковка!', fara: 'Мама Капелька', mayak: 'Динь-дон! Пожарный Динь-Дон!', puppy: 'Гав! Я Пончик!', snowman: 'Брр!' };
    svg.addEventListener('click', evt => {
      const t = evt.target.closest('[data-id]');
      if (!t) return;
      const id = t.dataset.id, p = toSvg(evt);
      if (id==='holiday-gift') { holiday.collect(); return; }
      if (id==='santa') { sleigh.greet(); return; }
      if (id==='cake') { birthday.blow(); return; }
      if (id==='balloon') { birthday.release(t); return; }
      if (id.startsWith('pedestrian-')) { pedestrians.greet(id); return; }
      if (id==='airport' || id.startsWith('airport-plane-')) { airport.dispatch(id); return; }
      if (id==='race-track') { race.start(); return; }
      if (id==='accident') { callAccident(); return; }
      if (id==='police-helicopter') { helicopter.launch(); return; }
      if (id==='construction-crane') { crane.start(); return; }
      if (id==='school' || id==='schoolBus') { schoolRoute.start(); return; }
      if (id==='post-office') { postRoute.start(POST.door); return; }
      if (id==='postVan') { const van = cars.find(c=>c.id===id); postRoute.start([van.pos.u,van.pos.v]); return; }
      if (id.startsWith('post-parcel-')) { postRoute.open(id); return; }
      const districtCar=cars.find(c=>c.traffic&&c.id===id);
      if(districtCar?.gears){bubble(p.x,p.y-30,shiftGear(districtCar));return;}
      if(districtCar){Scene.sound.object(districtCar.sound ?? districtCar.kind);districtCar.go=!districtCar.go;districtCar.g.classList.toggle('resting',!districtCar.go);bubble(p.x,p.y-30,districtCar.go?'Поехали!':'Стоп!');return;}
      if (id === 'old-house') { t.querySelectorAll('.win').forEach(w => w.classList.toggle('on')); Scene.sound.object('house'); return; }
      if (id === 'old-fountain') { t.classList.toggle('flowing'); Scene.sound.object('fish'); bubble(p.x,p.y-40,t.classList.contains('flowing')?'Фонтан журчит!':'Тихий фонтан'); return; }
      if (id === 'hospital' || isAmbulance(id)) { dispatchAmbulance(cars.find(c => c.id === id)); return; }
      if (id === 'tow-workshop' || id === 'broken-car' || id === 'fixed-car') { dispatchTow(); return; }
      if (id === 'police-station' || id === 'firestation') { dispatchService(id==='firestation'?'fire':'police'); return; }
      const serviceCar = cars.find(c=>c.service && c.id===id);
      if (serviceCar) { serviceCar.service==='monster' ? dispatchMonster(serviceCar) : serviceCar.service==='tow' ? dispatchTow() : dispatchService(serviceCar.service,serviceCar); return; }
      if (id === 'monster-arena') { dispatchMonster(); return; }
      if (id === 'supermarket') { Scene.sound.object('shop'); t.querySelectorAll('.win').forEach(w => w.classList.toggle('on')); bubble(p.x,p.y-25,'Супермаркет открыт!'); return; }
      if (id !== 'kovshik') Scene.reactToTap(t.closest('.mapcar') || t, evt);
      hooks.onTap && hooks.onTap(id);
      if (id === 'sun') { setNight(!night); return; }
      if (id === 'crossing') {
        if (crossing === 'idle') {
          crossingWait = 0;
          setCrossing('waiting');
          Scene.sound.click();
          sayAt(zebra, 'Машинки, стоп!');
        }
        return;
      }
      if (id === 'road-snow') {
        if (cutSnow === chunks.length) resetSnow();
        else sayAt(SNOWBANK, 'Пыхтик, помоги!');
        return;
      }
      if (id === 'pump') { startFuel(); return; }
      if (id === 'fire-gate') { dispatchService('fire'); return; }
      Scene.sound.object(isQuarry(id) ? 'truck' : id);
      if (id === 'kovshik') {
        const digging = t.classList.toggle('digging');
        bubble(p.x, p.y - 30, digging ? 'Копаем!' : 'Стоп!');
        return;
      }
      if (id === 'tree') { sparkle(p.x, p.y, 12, '#ffe0a8'); setTimeout(() => hooks.onTree && hooks.onTree(), 450); return; }
      if (id === 'light' || id === 'semyon') {
        const order = ['green', 'yellow', 'red'];
        const next = order[(order.indexOf(t.dataset.light) + 1) % 3];
        setTrafficSignal(t,next);
        if (id === 'semyon') bubble(p.x,p.y-30,{red:'Стоп!',yellow:'Подумай…',green:'Можно ехать!'}[next]);
        return;
      }
      if (NAMES[id]) {
        const car = cars.find(c => c.id === id);
        if (car) {
          if (car.job) return;
          if (id === 'mayak') {
            car.g.classList.add('wail');
            clearTimeout(car.wailTimer);
            car.wailTimer = setTimeout(() => car.g.classList.remove('wail'), 1600);
          }
          car.go = !car.go;
          bubble(p.x, p.y - 30, car.go ? (car.label ? car.label + ': поехали!' : 'Поехали!') : 'Стоп!');
          return;
        }
        bubble(p.x, p.y - 30, NAMES[id]); return;
      }
      if (['house', 'garage', 'kita', 'firestation', 'station'].includes(id)) {
        t.querySelectorAll('.win').forEach(w => w.classList.toggle('on'));
        const label = { garage: 'Гараж Бипа', kita: 'Детский сад', firestation: 'Пожарная часть', station: 'Заправка «Тёплый бак»' }[id];
        if (label) bubble(p.x, p.y - 20, label); else sparkle(p.x, p.y, 6, '#ffe0a8');
        return;
      }
    });
    svg.addEventListener('keydown', evt => {
      const button = evt.target.closest('.map-control');
      if (!button || (evt.key !== 'Enter' && evt.key !== ' ')) return;
      evt.preventDefault();
      if (evt.repeat) return;
      const r = button.getBoundingClientRect();
      button.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: r.x + r.width / 2, clientY: r.y + r.height / 2 }));
    });
    const birthday = mountBirthday(svg,roadLayers,cars,sparkle,sayAt,watchVisual,reduce);
    birthday.set(hooks.birthday || 0);
    return { start, stop, toggleNight: () => setNight(!night), setBirthday: birthday.set, svg };
  }

  window.City = { mount };
})();
