// Декорации для глав. Координаты рисунка — 960 × 560.
(() => {
const grad = (id, a, b, x2 = '0', y2 = '1') => `<linearGradient id="${id}" x2="${x2}" y2="${y2}"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
const bands = (id, colors, x2 = '.7', y2 = '1') => `<linearGradient id="${id}" x2="${x2}" y2="${y2}">${colors.map(([offset, color, opacity = 1]) =>
  `<stop offset="${offset}" stop-color="${color}" stop-opacity="${opacity}"/>`).join('')}</linearGradient>`;
const radial = (id, color) => `<radialGradient id="${id}"><stop stop-color="${color}" stop-opacity=".8"/><stop offset=".5" stop-color="${color}" stop-opacity=".22"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`;
const g = (x, y, s, body, angle = 0) => `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${s})">${body}</g>`;
const el = (x,y,rx,ry,fill) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}"/>`;
const c = (x,y,r,fill) => el(x,y,r,r,fill);
const r = (x,y,w,h,fill,rx = 0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}"/>`;
const p = (d, fill, stroke, width = 1, extra = '') => `<path d="${d}" fill="${fill}" ${stroke && fill === 'none' ? `stroke="${stroke}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"` : ''} ${extra}/>`;
const line = (d, stroke, width = 2, extra) => p(d, 'none', stroke, width, extra);

const glow = (x,y,rx,ry) => el(x,y,rx,ry,'url(#amber)');
const bulbs = (x,y,n,dx,dy,colors = ['#ffcf7b','#a2e4d9','#fa939f','#b9b8f7']) => Array.from({length:n},(_,i)=>{
  const py=y+Math.sin(i*Math.PI/(n-1))*dy;
  return glow(x+i*dx,py,17,14)+c(x+i*dx,py,2.8,colors[i%colors.length]);
}).join('');
function fir(x, y, scale, mode = 'blue', lean = 0) {
  const color = mode === 'dark' ? 'forestNight' : mode === 'warm' ? 'forestMint' : 'forestBlue';
  const branch = (tip, base, reach, i) => {
    const r = reach, dip = 11 + i * 3;
    return p(`M${lean} ${tip}C${lean - 7} ${tip + 24} ${-r * .53} ${base - 18} ${-r} ${base + 3}
      Q${-r * .73} ${base + dip} ${-r * .44} ${base + 7}Q${-r * .18} ${base + dip + 7} ${r * .12} ${base + 8}
      Q${r * .61} ${base + dip} ${r} ${base}Q${r * .48} ${base - 14} ${lean} ${tip}Z`, `url(#${color})`)
      + p(`M${lean} ${tip + 2}Q${-r * .2} ${base - 15} ${-r * .83} ${base}
      Q${-r * .63} ${base + 6} ${-r * .38} ${base + 2}Q${-r * .08} ${base + 12} ${r * .19} ${base + 4}
      Q${r * .52} ${base + 8} ${r * .75} ${base + 1}Q${r * .46} ${base - 8} ${r * .11} ${base - 10}
      Q${-r * .25} ${base - 5} ${lean} ${tip + 2}Z`, 'url(#firSnow)')
      + line(`M${-r * .74} ${base + 4}q${r * .29} 4 ${r * .43} 1m${r * .24} 4q${r * .18} 3 ${r * .34} -1`,
        '#edfaff', 1.3, 'opacity=".62"');
  };
  return g(x,y,scale,el(0,1,69,14,'url(#shade)')+
    p('M-6 -62H5L9 4Q0 8 -9 4Z','url(#woodBark)')+
    [[-85,-17,63],[-106,-46,50],[-123,-73,36],[-142,-99,24]].map((tier,i)=>branch(...tier,i)).join(''));
}

const tracks = (d,color='#91abc955',w=3) => line(d,color,w,'stroke-dasharray="4 6"');
const bird = (x,y,s) => g(x,y,s,line('M-2 7L-3 11M3 7L5 11','#413852')+p('M-7 1L-16 -2L-12 6L-5 6Z','#4b4573')+el(0,2,8,6,'#fa8275')+c(5,-2,5,'#3a466c')+c(7,-3,1,'#fff5da')+p('M9 -2L14 0L9 1Z','#fbd28e'));
const snowman = (x,y,s)=>g(x,y,s,el(0,1,23,5,'#8292b46c')+c(0,-14,16,'#e9e5f2')+c(1,-35,11,'#f4eff2')+
  p('M-10 -29Q5 -26 13 -32L11 -25Q4 -21 -9 -25Z','#c16e87')+p('M-8 -28L-16 -22L-9 -18L-4 -27Z','#d190a0')+
  c(-3,-38,1.4,'#4c456e')+c(5,-38,1.4,'#4c456e')+p('M1 -35L13 -33L3 -32Z','#e7905e')+
  c(0,-19,1.6,'#70688a')+c(0,-13,1.6,'#70688a')+line('M-13 -19l-14 -10m6 5l-2 -7m36 13l15 -10m-8 5l3 -8','#706075',2));
const postbox = (x,y,s)=>g(x,y,s,el(0,1,12,4,'#7a82a95a')+line('M0 -2v-18','#665275',4)+p('M-11 -17v-16q11 -8 22 0v16Z','#ac5f81')+p('M-8 -33q10 -4 17 0v5H-8Z','#da8798')+line('M-6 -26H7','#684760',1.5)+p('M-12 -33q11 -8 23 0q-9 1 -17 0Z','#e2e2f1'));
const mitten = (x,y,s,angle=0)=>g(x,y,s,p('M-8 4q-4 -7 1 -11q3 -3 6 0l1 5l4 -4q4 -2 5 3l-4 9q-7 2 -13 -2Z','#d387a0','#936381',.9)+line('M-7 6L4 7','#f5d0b2',2),angle);

const windowPanes = (x,y,w,h,lit=true) => `<g class="art-windowframe">
  <g class="art-window-splash">${glow(x+w*.45,y+h*.47,w*1.6,h*1.28)}</g>
  <rect class="art-window win ${lit?'on':''}" x="${x}" y="${y}" width="${w}" height="${h}" rx="1"/>
  ${r(x+w*.48,y,w*.105,h,'#815f5c',.4)+r(x,y+h*.49,w,h*.085,'#815f5c',.4)+r(x-2,y+h,w+4,2.15,'#697984',.5)}
</g>`;
const house = (x,y,s,wall,roof,kind=0,lit=true) => {
  const tall=kind===2;
  const facade=tall?'M-36 -71L37 -69V0L-36 0Z':'M-40 -65L39 -65V0L-40 0Z';
  const side=tall?'M37 -69L60 -83V-16L37 0Z':'M39 -65L63 -78V-15L39 0Z';
  const roofSilhouettes = [
    ['M-47 -61L-5 -113L47 -63Z','M-5 -113L19 -126L72 -78L47 -63Z','M-48 -60L-6 -114L19 -127Q30 -116 37 -107L72 -78L64 -76L47 -83L18 -118L-5 -104L-24 -80L-42 -61Z'],
    ['M-47 -66L-35 -98L34 -98L47 -66Z','M34 -98L57 -113L70 -80L47 -66Z','M-38 -100L55 -115L60 -107L32 -94Q2 -90 -40 -92Z'],
    ['M-45 -70Q-10 -87 0 -126Q10 -87 44 -70Z','M0 -126L19 -131Q31 -95 66 -84L44 -70Q10 -87 0 -126Z','M0 -126L19 -132Q25 -114 33 -105L20 -109L12 -121L7 -117L-5 -105Q-4 -119 0 -126Z'],
  ];
  const [frontRoof,sideRoof,snowRoof]=roofSilhouettes[kind];
  return g(x,y,s,el(8,-2,75,18,'url(#shade)')+
    (lit?glow(-21,-4,29,11)+glow(31,-4,32,10):'')+
    p(side,'#514e85')+p(facade,wall)+p(facade,'url(#wallShade)')+
    line('M-34 -56L-34 -7M-33 -4L-15 -4','#fff3ea',1.4,'opacity=".54"')+
    line('M21 -62l14 -1m-18 58h17','#5d4a80',1.3,'opacity=".22"')+
    p('M24 -92L35 -98L44 -96L44 -77L27 -74Z','#665d68')+p('M24 -92L35 -98L44 -96L35 -91Z','#d9e5ef')+
    p(sideRoof,roof)+p(sideRoof,'url(#roofShade)')+p(frontRoof,roof)+p(snowRoof,'url(#snowRoof)')+
    (kind===0?windowPanes(-10,-79,13,14,lit):tall?c(0,-53,8.7,'#667c83')+c(0,-53,5.7,lit?'#e5c491':'#3e596a')+p('M-1 -57L0 -53L4 -51L1 -52Z','#66524e'):'')+
    windowPanes(-29,-48,13,17,lit)+windowPanes(16,-47,13,17,lit)+
    p('M44 -53L55 -59V-44L44 -38Z',lit?'#dca66f':'#365267')+p('M44 -47L55 -53V-51L44 -45Z',lit?'#ad6964':'#244457')+
    p('M-11 0V-20Q-1 -27 10 -19V0Z','#424476')+r(2,-12,1.5,1.8,lit?'#dcb88b':'#8393a1')+
    (kind===1?p('M-36 -28H36L43 -17H-43Z','#9d6670')+p('M-27 -28H-19L-21 -17H-32ZM-8 -28H0V-17H-10ZM11 -28H20L24 -17H14ZM30 -28H36L43 -17H34Z','#d8af99'):windowPanes(-28,-24,11,11,lit))+
    p('M-45 -1Q-31 -6 -19 -3L-5 0H-42ZM14 0Q30 -7 41 -2L62 -15L61 -11L46 1Q30 5 14 0Z','#d6e6f1'));
};

const gifts=(x,y,s,a='#d28f7b',b='#ebc996')=>g(x,y,s,
  el(7,-1,42,12,'url(#shade)')+
  p('M-24 -31L12 -24V1L-24 -7Z',a)+p('M12 -24L31 -34V-9L12 1Z',a)+p('M12 -24L31 -34V-9L12 1Z','#533c5055')+
  p('M-24 -31L-4 -41L31 -34L12 -24Z',a)+p('M-24 -31L-4 -41L31 -34L12 -24Z','#f6d7a95c')+
  p('M-9 -28L-3 -27V-3L-9 -4ZM22 -29L27 -32V-7L22 -4ZM-9 -28L10 -38L16 -37L-3 -27ZM-14 -36L22 -29L27 -32L-9 -38Z',b)+
  p('M5 -32C-10 -36 -9 -50 -1 -45Q8 -43 7 -32C12 -44 25 -46 23 -39Q22 -32 7 -31Q18 -27 18 -22Q11 -30 6 -30L-1 -23L0 -29Z','#ba7465')+
  p('M6 -34Q-2 -47 -4 -42Q-3 -35 6 -34ZM9 -34Q20 -40 19 -42Q14 -43 9 -34Z','#e9a385')
);

const teal = '#31cbb3';
const lilac = '#a68df7';
const pink = '#fa848e';
const amber = '#ffbd59';
const darkRoof = '#5a53a3';
const ceil = (x,y,rx,ry) => el(x,y,rx,ry,'url(#artShade)');
const sprite = (id, body, className = '') => `<g class="tap ${className}" data-id="${id}">${body}</g>`;
const houseTap = (x,y,s,wall,roof,kind,lit) => sprite('house', house(x,y,s,wall,roof,kind,lit));
const backdrop = body => `<g transform="scale(1.25)">${body}</g>`;
const windows = (cfg)=> cfg.windows !== false;
const houses = (list,lit=true)=>list.map(args=>houseTap(...args,lit)).join('');
const trees = (list)=>list.map(args=>fir(...args)).join('');

function defs() {
  return `
    ${grad('gold','#fff4b7','#f28869','1','.94')}${grad('window','#fff0ad','#f4a15f','1','1')}
    ${grad('snowRoof','#fff8fb','#a8c5fc','1','1')}${grad('wallShade','#f7c9ee12','#513b914d','1','1')}
    ${grad('roofShade','#bd7acb33','#3d347aaa','1','1')}
    ${bands('chapterSnow', [[0,'#a6b8ea'],[.32,'#d8e8fa'],[.65,'#fdf5f3'],[1,'#bbcff4']], '.48','1')}
    ${grad('farBank','#acaee7','#d5dbf2','.65','1')}
    ${bands('snowShadow', [[0,'#797fca',.45],[.5,'#a6a9e1',.21],[1,'#a7c4f2',0]],'1','.6')}
    ${bands('trackLight', [[0,'#958ecb',.4],[.52,'#c5c8ec',.5],[1,'#f8fbff',.8]],'1','1')}
    ${grad('woodBark','#b17970','#43335e','1','.8')}
    ${bands('firCrown', [[0,'#9fe7be'],[.31,'#36ab96'],[.68,'#1c708e'],[1,'#322857']], '1','.7')}
    ${bands('firFrost', [[0,'#fff6df',.92],[.35,'#bbf9e4',.97],[1,'#73a9db',.48]],'1','.9')}
    ${radial('dawnPool','#ffb7b3')}${radial('coldPool','#aee5ff')}${radial('violetPool','#da9bee')}
    ${bands('highCloud', [[0,'#e4dcff',.08],[.38,'#fff5e1',.75],[1,'#ffd1ca',0]],'1','.65')}
    ${grad('woodFloor','#db8d8c','#87557e','1','1')}
    <linearGradient id="roomWall" gradientUnits="userSpaceOnUse" x1="0" y1="-640" x2="960" y2="420"><stop stop-color="#282056"/><stop offset=".64" stop-color="#655293"/><stop offset="1" stop-color="#c37d92"/></linearGradient>
    ${grad('tunnel','#27224f','#526bbd','1','0')}
    ${grad('summerGrass','#b7f6b0','#4bc8ad')}${grad('roomWindow','#4764aa','#8added','0','1')}
    <filter id="artSoft" x="-10%" y="-45%" width="120%" height="190%" color-interpolation-filters="sRGB"><feGaussianBlur stdDeviation="16"/></filter>
    ${bands('winterLight', [[0,'#c98ffe',.05],[.24,'#b98cfa',.66],[.5,'#6ce5ed',.76],[.71,'#ffe499',.85],[1,'#ff9aad',.04]],'1','.47')}
    ${bands('ribbonLight', [[0,'#94b5ff',0],[.25,'#76ecdc',.55],[.58,'#fff5bc',.72],[.85,'#ffb0d6',.57],[1,'#a08afd',0]],'1','.2')}
    ${bands('snowTint', [[0,'#fcb7e2',.6],[.37,'#b8b1ff',.4],[.73,'#81cef3',.32],[1,'#e2faff',0]],'1','.34')}
    ${bands('timberLight', [[0,'#ffd6a5',.56],[.34,'#fa8b9a',.24],[1,'#ada1ff',0]],'1','.62')}
    ${bands('lakeLight', [[0,'#6482f1'],[.42,'#82dbff'],[.72,'#b3f5ea'],[1,'#dfc7ff']], '1','.29')}
    ${grad('firSnow','#fbf4ff','#90d8fc','1','.85')}
    ${grad('mountainColor','#aa91f3','#526bb7','1','.6')}
    ${grad('mountainSnow','#fff5ec','#b0b5f6','1','.7')}
    ${grad('forestBlue','#56bad0','#4657a5','1','1')}
    ${grad('forestNight','#4284aa','#414180','1','1')}
    ${grad('forestMint','#53ddbb','#227a96','1','1')}
    ${grad('propFur','#ffe290','#e46259','1','.85')}
    ${grad('propCoral','#ffacd0','#c74678','1','.85')}
    ${grad('propAqua','#b3ffe1','#3c8eb3','1','.9')}
    ${grad('propPaper','#fff5c6','#f4b684','1','1')}
    ${grad('propIce','#fff7ec','#add9f1','1','1')}
    ${grad('propViolet','#e3b1ff','#7e59bd','1','1')}
    ${grad('propWood','#ffc16e','#ac636d','1','1')}
    ${radial('amber','#ffcc75')}
    <radialGradient id="shade"><stop stop-color="#1b3048" stop-opacity=".43"/><stop offset="1" stop-color="#20374e" stop-opacity="0"/></radialGradient>
    <radialGradient id="artShade"><stop stop-color="#253954" stop-opacity=".39"/><stop offset="1" stop-color="#253954" stop-opacity="0"/></radialGradient>
    <pattern id="storybookTexture" x="0" y="0" width="133" height="109" patternUnits="userSpaceOnUse">
      ${Array.from({length:390},(_,i)=>c((i*51.388)%133,(i*31.79313 + i*i*.021)%109,.28+(i%4)*.12,i%3?'#fff1d1':'#274265')).join('')}
    </pattern>`;
}
function snowField({ridge=337, hue='#a0a4eb', path=false, near=416, focus=535, direction=1} = {}) {
  const land = `M-48 ${near+20}C128 ${near-31} ${focus-200} ${near+17} ${focus} ${near-10}S803 ${near-83} 1010 ${near-23}`;
  const hills = p(`M-60 ${ridge+37}Q87 ${ridge-36} 194 ${ridge+5}T${focus} ${ridge+2}Q761 ${ridge-89} 1010 ${ridge-24}V575H-60Z`,hue);
  const farBank = p(`M-60 ${ridge+71}Q164 ${ridge+19} 312 ${ridge+32}Q517 ${ridge+49} 667 ${ridge+19}Q830 ${ridge-5} 1010 ${ridge+25}V581H-60Z`,'url(#farBank)');
  const field = p(land+'V591H-48Z','url(#chapterSnow)')+p(land+`V${near+70}Q814 ${near+7} ${focus} ${near+57}Q146 ${near+4} -48 ${near+83}Z`,'url(#snowTint)');
  const bankShadows = p('M-46 490Q161 458 294 521Q161 496 -46 528ZM663 539Q831 467 1019 480L1019 540Q863 510 663 539Z', 'url(#snowShadow)');
  const end = 490 + direction * 390;
  const track = path ? p(`M${focus} ${near-8}C${focus-65*direction} ${near+22} ${end-172*direction} 508 ${end-97*direction} 580
    L${end+155*direction} 580C${end+29*direction} 505 ${focus-16*direction} ${near+28} ${focus+17*direction} ${near-8}Z`,'url(#trackLight)')
    + line(`M${focus+14*direction} ${near-4}Q${focus-42*direction} ${near+56} ${end+70*direction} 574`,'#8e9bc3',1.7,'opacity=".55"')
    : '';
  return hills+farBank+field+track+bankShadows;
}

function forest(seed, {base=373, scale=1, n=14, left=36, right=925, dark=false}={}) {
  const span = right-left;
  const treesAtDepth = (count, distance) => Array.from({length:count},(_,i)=>{
    const noise = ((i*17+seed*7)%23)/23;
    const x = left+span*i/Math.max(1,count-1)+Math.sin(seed+i*1.63)*18;
    const cluster = .8+Math.sin(i*1.7+seed)*.23;
    return fir(x,base-24*distance+Math.sin(i*.79+seed)*19,
      (.28+noise*.44)*cluster*scale*(distance ? .75 : 1),
      dark ? 'dark' : noise>.84 ? 'warm' : 'blue', (noise-.5)*14);
  }).join('');
  return `<g opacity=".42">${treesAtDepth(Math.ceil(n*.62),1)}</g>`+
    `<g opacity=".93">${treesAtDepth(n,0)}</g>`;
}

function hillLine(seed, depth) {
  return Array.from({length:7},(_,i)=>{
    const x=i*145+35,y=314+Math.sin(i+seed)*25;
    return p(`M${x-152} 385Q${x-80} ${y-39} ${x} ${y}Q${x+60} ${y+26} ${x+157} 363L${x+155} 417H${x-152}Z`,depth);
  }).join('');
}
function door(x,y,s,lit=true,garage=true) {
  if (!garage) return g(x,y,s,houseTap(0,0,1.55,'#8aabc0','#526c8d',0,lit));
  return g(x,y,s,houseTap(0,0,1.55,'#8aabc0','#526c8d',0,lit)
    + (lit?glow(-3,-26,69,45):'')
    + sprite('house',p('M-45 0V-55Q-43 -62 -35 -62H30Q40 -62 42 -54V0Z','#385873')
    + p('M-36 0V-52Q-35 -54 -31 -54H28Q33 -54 33 -50V0Z',lit?'url(#window)':'#51718d')
    + (lit?p('M-35 1H33L76 22Q0 47 -84 26Z','#ffe3a668'):'')
    + r(-43,-63,85,7,'#cbdce9',2)));
}
function cup(x,y,s,fill=amber) {
  return g(x,y,s,ceil(0,0,20,5)+r(-12,-17,22,19,fill,5)+el(-1,-17,11,4,'#f7e3b9')+
    el(-1,-17,8,2.8,'#765552')+p('M9 -14C25 -17 24 0 8 -3V-7C17 -5 18 -14 9 -11Z',fill));
}
function bootTracks(d) { return tracks(d,'#829ab488',2.5); }
function lantern(x,y,s,lit) {
  return g(x,y,s,sprite('lamp',
    el(3,1,12,3,'#49698b59')+r(-2,-52,4,54,'#4d6082',2)
    + `<circle class="lampglow" cx="0" cy="-57" r="35" fill="url(#amber)"/>`
    + p('M-10 -63H10L7 -50H-7Z','#d0b38d')+p('M-7 -61H7L5 -52H-5Z','#ffe0a7')
    + p('M-12 -63L0 -73L12 -63Z','#435978'),`lamp ${lit?'on':''}`));
}
function sign(x,y,text,fill='#547e92',w=83) {
  return g(x,y,1,r(-2,-7,4,55,'#6a5a63',2)+r(-w/2,-24,w,23,fill,5)
    + `<text y="-8" text-anchor="middle" font-family="system-ui, sans-serif" font-size="12" font-weight="700" fill="#fff4de">${text}</text>`);
}
function fence(x,y,n,s=1) {
  return g(x,y,s,r(0,-20,(n-1)*18,4,'#768da8',2)+r(0,-10,(n-1)*18,3,'#768da8',1)+
    Array.from({length:n},(_,i)=>p(`M${i*18-2} 0V-27L${i*18+2} -31L${i*18+5} -27V0Z`,'#a7b9ce')).join(''));
}
function mountains(day) {
  return p('M-80 379L47 310L94 278L171 309L233 251L302 303L373 254L440 289L530 223L639 287L708 250L816 284L905 242L1027 316V439H-80Z','url(#farBank)')
    + p('M-70 380L106 223L167 263L244 171L364 271L502 157L669 294L750 188L873 286L987 221V500H-70Z','url(#mountainColor)')
    + p('M106 223L115 321L164 283L167 263ZM244 171L270 284L315 300L364 271ZM502 157L528 291L600 303L669 294ZM750 188L784 286L814 300L873 286Z','#4e5ca24e')
    + p('M77 246L106 223L134 250L116 245L106 238L96 252ZM180 229L244 171L312 226L269 218L250 206L228 221L216 214ZM439 209L502 157L575 220L536 211L513 193L480 214L468 206ZM702 237L750 188L817 247L779 235L759 219L732 234Z','url(#mountainSnow)')
    + (day?p('M229 341Q417 263 583 332Q739 357 1003 306V454H229Z','url(#snowTint)'):'');
}
function doorway(x,y,w,h) {
  return r(x-10,y-11,w+24,h+20,'#353447',3)+r(x,y,w,h,'url(#roomWindow)',2)+
    p(`M${x} ${y}l${w*.35} 12v${h-25}l${-w*.35} 13Z`,'#826459')+
    r(x+w*.27,y+h*.52,5,4,'#dbc089',2);
}
function lighting(x,y) {
  return sprite('walllamp', `<g class="lampglow">${glow(x,y+30,114,118)}</g>`
    + r(x-1,0,2,y-7,'#5a4853')+p(`M${x-23} ${y}Q${x} ${y-29} ${x+23} ${y}Z`,'#816352')+el(x,y,22,3,'#ffe5a7'),'walllamp');
}
function interior(kind,conf) {
  const barn=kind==='barn';
  const doorX=barn?655:742;
  let out = r(-50,-2500,1060,3120,'url(#roomWall)')
    + p('M-50 381L1010 348V574H-50Z','url(#woodFloor)')
    + p('M215 140H249L470 470Q370 517 94 511Z','url(#timberLight)')
    + p(`M${doorX} 307H${doorX+145}L${doorX+217} 530Q${doorX+130} 544 ${doorX-162} 535Z`,'url(#snowTint)')
    + Array.from({length:8},(_,i)=>p(`M-50 ${405+i*25}L1010 ${370+i*24}v2L-50 ${408+i*25}Z`,'#5c4b5659')).join('')
    + Array.from({length:11},(_,i)=>p(`M${i*92} -2500L${i*92+5} -2500L${i*88+20} 380L${i*88+17} 380Z`,'#2d275b3d')).join('')
    + doorway(doorX,barn?103:141,barn?207:148,barn?277:161)
    + (barn?p('M722 301Q784 277 852 304V377H722Z','#dbe9f1')+p('M729 242L792 191L850 241Z','#df8d93')+p('M735 242L792 195L802 243Z','#ffe1ae')+
      line('M791 242V316','#f8d8b6',3)+bulbs(733,242,9,14,10):windowPanes(doorX+61,169,64,71,true))
    + lighting(235,139)+r(294,276,144,8,'url(#woodBark)',3)
    + p('M-50 -427L615 -86L1010 -346V-295L615 -50L-50 -373Z','#2d245063')
    + line('M-48 -382L614 -60L1010 -303','#f7b795',2,'opacity=".23"');
  if (kind==='garage') out += cup(361,273,.78,teal)+cup(395,276,.56,amber)+r(302,237,25,39,'#8cb9b5',7)+r(307,232,15,8,'#cbd3cb',3)+fence(80,429,5,1);
  if (kind==='bak') out += cup(315,275,.72,pink)+cup(354,275,.81,teal)+cup(402,275,.8,amber)+r(469,323,69,84,'#aa7e68',15)+p('M471 343H537V351H471ZM470 380H537V388H470Z','#cfac82');
  if (kind==='strange') {
    const giraffe = p('M409 371V324Q408 275 429 246L441 219L454 211L469 219L470 226L454 234L447 250Q432 290 438 326L469 330L466 371H458L456 343H429L424 371Z','#3b3b5d80');
    const hanger = r(443,236,3,127,'#42435b',2)+p('M422 260Q445 233 468 259L463 264Q443 244 426 264Z','#42435b');
    out += conf.giraffe===false ? hanger : giraffe+p('M447 216L445 205L447 200L450 213ZM456 213L457 202L460 200L460 214Z','#3b3b5d80');
  }
  if (barn) {
    out += p('M-50 492Q88 413 201 446Q280 409 388 511Q279 558 -50 550Z','#c9955e');
    out += Array.from({length:47},(_,i)=>line(`M${(i*31)%356-22} ${464+(i*29)%72}l15 -8`,['#edc17d','#a7744f','#e5ac6b'][i%3],1.4)).join('');
  }
  return out;
}
function tree(x,y,scale,lit) {
  const layers = [[-216,-34,165,18],[-262,-103,129,5],[-299,-164,103,-9],
    [-332,-226,77,8],[-359,-289,53,-5],[-384,-330,31,0]];
  const crown = layers.map(([top, base, width, tilt], tier) => {
    const h = base-top;
    const reach = width, left = -reach, right = reach+tilt;
    const snow = `M${tilt} ${top+9}Q${left*.32} ${top+h*.63} ${left*.87} ${base-2}
      Q${left*.57} ${base+8} ${left*.3} ${base+5}T${reach*.22} ${base+9}
      Q${reach*.51} ${base+7} ${right*.9} ${base-2}
      Q${right*.68} ${base-10} ${right*.27} ${base-13}Q${right*.16} ${top+h*.34} ${tilt} ${top+9}Z`;
    const bough = p(`M${tilt} ${top}Q${left*.28} ${top+h*.59} ${left} ${base+3}
      Q${left*.65} ${base+21} ${left*.32} ${base+17}T${right*.33} ${base+22}
      Q${right*.74} ${base+22} ${right} ${base+3}Q${right*.33} ${top+h*.49} ${tilt} ${top}Z`,'url(#firCrown)')
      + p(snow,'url(#firFrost)')
      + line(`M${left*.68} ${base+10}q${reach*.2} 4 ${reach*.42} 3m${reach*.52} 1q${reach*.19} 1 ${reach*.33} -3`,'#e8ffef',2.2,'opacity=".56"');
    if (!lit || tier === layers.length-1) return bough;
    const count = 7-tier;
    const garland = line(`M${left*.71} ${base+3}Q${tilt} ${base+36} ${right*.71} ${base+3}`,'#ffd8a5',1.35,'opacity=".62"');
    const lights = Array.from({length:count},(_,i)=>{
      const t=i/(count-1), lx=left*.68*(1-t)+right*.68*t, ly=base+5+69*t*(1-t);
      const color=['#ffcf7b','#91f1d4','#ff92ba','#ceadff'][(tier+i)%4];
      return glow(lx,ly,14,12)+`<circle cx="${lx}" cy="${ly}" class="tl" r="${tier<2?4.2:3.3}" fill="${color}"/>`;
    }).join('');
    return bough+garland+lights;
  }).join('');
  return g(x,y,scale,el(12,8,169,27,'url(#shade)')+r(-12,-62,24,70,'url(#woodBark)',5)+crown);
}

function plaza(cfg, variant) {
  const lit = windows(cfg);
  const morning = variant === 'morning';
  const reveal = variant === 'lighting' && !cfg.treeDark;
  const opening = variant === 'threshold';
  const dusk = variant === 'eve';
  const setting = morning ? '#b9b5eb' : reveal ? '#a9a2eb' : '#8f95cc';
  const positions = [
    [13,399,1.13,pink,darkRoof,1],[131,387,.98,'#7f9fbd','#51638a',0],
    [260,385,1.02,lilac,'#475b81',2],[362,370,.66,'#cbaa9c','#6580a0',0],
    [711,382,.84,teal,'#4e6686',2],[798,395,1.10,'#df8fa7','#52678e',0],[906,411,1.22,'#a786ad','#4c638b',1],
  ];
  const square = opening
    ? p('M-40 479Q199 394 419 437Q650 476 1000 426V604H-40Z','url(#chapterSnow)')
      + line('M-13 516Q221 465 345 449','#979ecf',2.5,'opacity=".54"')
    : p('M-40 488C190 462 313 407 481 418C632 427 796 474 1000 423V604H-40Z','url(#chapterSnow)')
      + p('M-40 523C181 472 366 474 499 488C656 504 846 462 1000 447V480Q873 512 768 526Q634 545 481 513Q293 497 -40 542Z','url(#snowTint)');
  const reflectedWindows = lit ? glow(211,435,124,22)+glow(806,432,137,26) : '';
  const clearing = reveal ? glow(483,409,198,141)+glow(500,497,204,45)
    : morning ? el(532,424,271,96,'url(#dawnPool)')
    : dusk ? el(494,441,163,83,'url(#violetPool)') : '';
  const frame = opening
    ? p('M-20 415V331Q43 217 129 330V386L109 380V336Q43 255 1 345V415Z','url(#forestNight)')
    : '';
  return mountains(morning)+snowField({hue:setting,near:417,focus:opening?312:497})+houses(positions,lit)+square
    + `<g pointer-events="none">${reflectedWindows}${clearing}</g>`
    + trees([[25,421,.79,'dark'],[300,414,.51,'dark'],[826,414,.63,'dark'],[933,453,.97,'dark']])
    + postbox(292,407,.82)+sign(266,363,'Почта','#655e80',47)+frame
    + bootTracks(opening ? 'M31 500q53 -38 147 -64' : 'M80 478q39 -24 82 -31m604-4q61 17 149 12');
}
function winterStreet(lit) {
  return snowField({path:true})+forest(5,{base:352,n:12})+
    houses([[75,361,1.25,'#ca9ca2','#566d92',0],[221,374,1.03,'#acc2d4','#536c91',1],
      [784,366,1.04,pink,darkRoof,1],[907,388,1.19,'#b0a6c5','#556796',2]],lit)
    + postbox(287,382,.91)+trees([[340,401,.5,'blue'],[690,394,.59,'blue'],[22,450,.89,'dark']])
    + fence(806,418,6,.92);
}
function tunnel(cfg) {
  const lit=cfg.tunnelLit;
  return p('M-20 491V309Q126 112 353 205Q508 99 725 185Q865 119 980 220V526H-20Z','#928cd5')
    + p('M-20 314Q126 112 353 205Q486 106 716 184Q646 185 592 211Q483 151 344 229Q201 185 -20 345Z','#d4d9fc')
    + p('M397 469V340C397 210 688 198 702 338V473Z','url(#mountainSnow)')
    + line('M404 475V341C407 218 689 216 694 341V470','#fdf4e9',5,'opacity=".72"')
    + line('M425 333C437 235 665 228 680 328','#5b517e',4,'opacity=".54"')
    + p('M421 473V343C424 242 667 225 675 345V476Z','url(#tunnel)')
    + (lit?dustLights(467,309)+dustLights(552,293)+dustLights(610,363):'')
    + p('M-20 471Q211 423 394 464L421 475Q523 461 678 475Q808 441 985 472V590H-20Z','url(#chapterSnow)')
    + trees([[51,487,1.45,'dark'],[162,458,.89,'blue'],[915,467,1.34,'dark']])
    + lantern(383,453,.75,lit)+sign(737,448,'Туннель','#52728e',73);
}
function dustLights(x,y) {
  return `<g class="spot">${el(x,y,23,12,'#dba5e370')}${el(x+12,y+8,16,8,'#b7e8ff70')}${el(x-14,y-13,18,9,'#ffe1a484')}</g>`;
}
function station(cfg) {
  return snowField({path:true})+forest(8,{base:369})
    + trees([[49,420,1.12,'dark'],[921,431,1.13,'dark']])
    + g(678,420,2.1,houseTap(0,0,1,'#91bab7','#4d7892',1,windows(cfg)))
    + sign(682,298,'Тёплый бак','#4f7286',114)
    + r(164,336,199,12,'#d18082',6)+r(176,348,5,67,'#6e889e',2)+r(343,348,5,67,'#6e889e',2)
    + [209,279].map(x=>r(x,366,31,53,'#bb7882',5)+r(x+5,372,21,12,'#ebecd9',2)+line(`M${x+25} 389q23 0 18 25`,'#6d7289',2)).join('')
    + lantern(506,420,.83,true);
}
function carousel() {
  const x=515;
  return sprite('carousel',`<g class="spinner">${el(x,411,148,32,'#868cc7')}${el(x,403,145,25,'#ed98be')}
    ${r(x-5,275,10,126,'#e9cba0',3)}
    ${[-97,-53,53,97].map((dx,i)=>r(x+dx-1,279,3,102,'#f4d4a4',1)+el(x+dx,387+(i%2)*12,26,12,[teal,pink,lilac,amber][i])+c(x+dx+16,378+(i%2)*12,9,[teal,pink,lilac,amber][i])).join('')}
    ${p('M362 287Q481 249 514 202Q553 254 672 287Q514 321 362 287Z','#f26f9b')}
    ${p('M365 287Q466 255 514 202Q494 251 457 293ZM514 202Q538 252 589 294H550Q527 255 514 202Z','#ffd186')}
    ${bulbs(374,290,14,21,13)}${c(x,204,6,'#fff1be')}</g>`,'carousel');
}
function fair() {
  return winterStreet(true) + carousel() +
    g(283,418,.73,houseTap(0,0,1,'#c99a83','#607993',1,true))+g(746,426,.73,houseTap(0,0,1,'#90aba0','#607993',1,true))+
    sign(252,365,'Пряники','#9b6d73',68)+sign(738,376,'Какао','#63878a',55)+
    [0,1,2].map(i=>cup(718+i*17,415,.39,i%2?pink:amber)).join('')+lantern(802,445,.72,true);
}
function party() {
  return p('M-50 318Q88 299 228 322Q345 249 466 312Q631 340 791 275Q882 277 1010 302V555H-50Z','url(#summerGrass)')
    + p('M-20 410Q234 392 496 413Q723 403 989 389V570H-20Z','#f2d6a8')
    + p('M-24 423L989 403V574H-24Z','#8ea7d8')
    + [65,219,389,588,777,918].map((x,i)=>line(`M${x} 430l${(i-2)*14} 140`,'#eddfc7',3)).join('')
    + line('M-30 124Q466 284 989 78','#62718f',2)
    + Array.from({length:20},(_,i)=>{const x=12+i*51,t=x/975,y=124*(1-t)**2+2*284*(1-t)*t+78*t*t;
      return g(x,y,.98,p('M0 0H20L11 24Z',['#ef9da7','#ffd18a','#8ad4c4','#bbace4'][i%4]),(8-i)*2);
    }).join('')
    + [110,197,782,877,933].map((x,i)=>g(x,377-(i%3)*12,.95,ceil(0,0,35,8)+r(-3,-57,7,62,'#8b6b62',3)+c(-11,-58,21,'#57c88d')+c(12,-60,25,'#87d8a2')+c(1,-82,27,'#aff4b1'))).join('')
    + gifts(867,462,.53,pink)+gifts(80,486,.55,teal);
}
const route = [
  null,
  cfg => cfg.set==='room' ? interior('garage',cfg) : winterStreet(windows(cfg))+door(194,435,1.25,windows(cfg),false)+bootTracks('M148 498q50 -19 157 -16'),
  cfg => snowField({ridge:338,near:453,path:cfg.set==='forest',focus:591,direction:-1})+forest(2,{dark:true,base:389,scale:1.23})+
    trees([[110,540,2.25,'dark'],[933,501,1.82,'dark']])+bootTracks('M755 487q-23 -31 -6 -58'),
  cfg => cfg.set==='mountains'?mountains(true)+snowField({path:true,near:454,focus:653,direction:-1})+
    houses([[632,352,.45,pink,darkRoof,0],[681,355,.54,lilac,darkRoof,2],[730,358,.44,teal,darkRoof,1]])+
    trees([[878,444,1.04,'dark'],[89,488,.96,'blue']]):winterStreet(windows(cfg))+sign(177,345,'Пекарня','#a47180',74),
  cfg => winterStreet(windows(cfg))+door(190,427,1.10,windows(cfg))+fence(704,398,6)+
    cup(135,439,.8,teal)+postbox(366,418,.8),
  cfg => snowField({ridge:336,near:410,path:true,focus:447,direction:1})+forest(5,{base:370,n:17})+
    houses([[840,391,.97,pink,darkRoof,1],[942,405,.76,lilac,darkRoof,2]],true)+
    snowman(750,438,.75)+mitten(662,438,.6,-16)+trees([[76,505,1.30,'dark'],[922,520,1.40,'dark']]),
  cfg => cfg.set==='forest'?snowField({path:true,near:442,focus:554,direction:-1})+forest(6,{base:403,dark:true})+trees([[98,488,1.67,'dark'],[876,484,1.57,'blue']]):tunnel(cfg),
  () => mountains(false)+snowField({ridge:365,near:407,path:true,focus:844,direction:-1})+forest(7,{base:372,scale:1.22})+
    trees([[75,514,1.55,'dark'],[918,523,1.29,'dark']])+sign(863,405,'Перевал','#617697',72)+
    p('M-20 485Q120 419 241 485Q146 503 -20 516Z','#fff4fa'),
  cfg => cfg.set==='room'?interior('bak',cfg):station(cfg),
  () => snowField({ridge:354,near:407,focus:387})+forest(9,{base:380,n:16})+
    trees([[16,528,2.05,'dark'],[947,526,1.76,'blue']])+bootTracks('M87 482q98 -17 205 23'),
  () => snowField({ridge:352,near:407,focus:321})+forest(10,{dark:false,base:372,n:16})+
    trees([[159,449,1.2,'warm'],[871,446,1.28,'blue']])+mitten(256,452,.8,13)+bootTracks('M611 488q139 -10 221 -77'),
  () => mountains(false)+snowField({ridge:359,near:417,focus:700})+forest(11,{base:392,n:11})+
    trees([[37,477,.94,'dark'],[924,482,1.37,'dark']])+p('M-22 451Q113 418 373 441L423 448L12 465Z','url(#lakeLight)'),
  () => snowField({ridge:344,near:413,path:true,focus:772,direction:-1})+forest(12,{base:383})+
    trees([[185,474,1.35,'dark'],[855,470,1.18,'blue']])+lantern(736,427,.88,true)+
    houseTap(867,389,.86,'#94a4c2','#4f6284',0,true),
  cfg => winterStreet(windows(cfg))+sign(756,345,'Пекарня','#986776',69)+bootTracks('M210 470q42 -17 133 -15'),
  cfg => snowField({ridge:355,near:404,hue:'#b0b9ef',focus:728})+forest(14,{base:382,dark:true})+
    (cfg.snow==='heavy'?'':sprite('city',[[716,369,.43,pink,darkRoof,1],[759,370,.48,teal,darkRoof,0],[800,379,.50,lilac,darkRoof,2]]
      .map(args => house(...args,true)).join('')))+
    trees([[20,491,1.5,'blue'],[956,488,1.39,'blue']]),
  cfg => cfg.set==='barn'?interior('barn',cfg):fair(),
  cfg => interior('strange',cfg),
  () => snowField({ridge:397,near:468,hue:'#8588c7',focus:555})+forest(17,{dark:true,base:435,scale:.72,n:9})+
    trees([[86,503,1.22,'dark'],[958,508,1.48,'dark']]),
  () => mountains(false)+snowField({ridge:349,near:434,path:true,focus:786,direction:-1})+forest(18,{base:402,dark:true})+
    trees([[45,492,1.42,'dark'],[935,509,1.64,'dark']])+gifts(905,459,.47,pink),
  () => snowField({ridge:365,near:431,path:true,focus:702,direction:1})+forest(19,{base:409,n:15})+
    trees([[70,494,1.62,'dark'],[931,515,1.69,'dark']])+bootTracks('M26 502Q139 505 255 454T410 438'),
  () => mountains(true)+snowField({ridge:342,near:419,focus:376})+forest(20,{base:399,n:13})+
    trees([[35,488,1.29,'dark'],[942,503,1.42,'blue']])+sign(226,431,'Каток','#6885a6',57),
  cfg => plaza(cfg,'threshold'),
  cfg => plaza(cfg,'headlights'),
  cfg => plaza(cfg,'eve'),
  cfg => plaza(cfg,'lighting'),
  cfg => plaza(cfg,'morning'),
];

function aurora() {
  const sweep = 'M-80 145C101 217 189 12 337 19C504 27 502 206 667 195C790 186 827 29 1050 -31';
  return `<g pointer-events="none">
    ${line(sweep,'url(#winterLight)',62,'filter="url(#artSoft)" opacity=".8"')}
    ${p('M-80 137C101 209 187 7 337 19C505 28 501 207 667 194C792 184 823 26 1050 -32L1050 22C859 61 830 226 679 230C497 239 480 87 334 74C204 61 109 254 -80 176Z','url(#winterLight)')}
    ${line(sweep,'url(#ribbonLight)',7,'opacity=".79"')}
    ${p('M-65 270C142 316 256 147 399 167C548 188 595 279 733 265C851 253 903 182 1020 168L1020 197C882 225 842 291 742 295C565 301 533 218 406 203C248 182 174 341 -65 300Z','url(#ribbonLight)','',0,'opacity=".53"')}
  </g>`;
}

function skyArt(variant, focus = 550, hasAurora = false) {
  if (hasAurora) return aurora();
  const night = variant === 'night';
  const snowing = variant === 'snowy';
  const warm = variant === 'dawn' || variant === 'sunset' || variant === 'party';
  const pool = night ? 'violetPool' : warm ? 'dawnPool' : 'coldPool';
  const glow = el(focus,93,night?455:530,snowing?240:365,`url(#${pool})`);
  const clouds = `M-40 223C93 289 118 156 237 177C312 191 332 118 437 140C540 162 594 83 707 96C811 109 873 186 1017 147
    L1017 186C872 232 809 139 705 133C600 123 556 209 441 185C346 167 319 228 236 221C115 211 96 330 -40 262Z`;
  const haze = p('M-60 301Q103 269 261 291Q423 315 572 261Q774 194 1030 261V370H-60Z','url(#snowTint)','',0,'opacity=".44"');
  return `<g pointer-events="none">${glow}${night ? haze : p(clouds,'url(#highCloud)','',0,`opacity="${snowing ? '.38' : '.72'}"`)+haze}</g>`;
}

const moments = {
  1: 199, 2: 612, 3: 727, 4: 291, 5: 496, 6: 537, 7: 813, 8: 673, 9: 422,
  10: 380, 11: 684, 12: 235, 13: 739, 14: 772, 15: 510, 16: 742, 17: 526, 18: 780,
  19: 679, 20: 330, 21: 500, 22: 611, 23: 500, 24: 500, 25: 488, bday: 490,
};

function crossingLight(chapter, cfg) {
  if (cfg.set === 'room' || cfg.set === 'barn') return '';
  const night = cfg.sky === 'night';
  const x = moments[chapter] ?? 500;
  const color = [1,3,4,8,13,15,21,22,23,24,25,'bday'].includes(chapter) && cfg.windows !== false
    ? 'amber' : night ? 'violetPool' : 'coldPool';
  const ground = el(x,464,238,51,`url(#${color})`);
  return `<g pointer-events="none" opacity="${night ? '.47' : '.36'}">${ground}</g>`;
}

function nearSnow(chapter, cfg) {
  if (cfg.set === 'room' || cfg.set === 'barn' || cfg.set === 'lake' || cfg.roadKind === 'bridge' || chapter === 'bday') return '';
  const left = (Number(chapter) % 3 !== 0);
  const profile = left
    ? 'M-40 563V512Q-3 509 26 523Q59 521 94 554Q135 552 176 577Z'
    : 'M1000 565V503Q946 508 913 532Q886 528 856 548Q826 544 787 579Z';
  const loose = left
    ? 'M8 532q19-8 38 0m11 9q18-4 26 1M97 555l14 1'
    : 'M947 522q-18-7 -32 2m-17 16q-15-5 -24 2m-20 10-9 2';
  return `<g pointer-events="none">${p(profile,'url(#chapterSnow)')}${line(loose,'#fffdf5',2.6,'opacity=".77"')}</g>`;
}

function art(chapter,cfg) {
  const inside = ['room','barn'].includes(cfg.set);
  const render = chapter==='bday' ? party : route[chapter];
  if (!render) return null;
  const texture = r(0,0,960,560,'url(#storybookTexture)');
  const atmosphere = inside ? '' : skyArt(cfg.sky, moments[chapter], cfg.aurora);
  return backdrop(atmosphere+render(cfg)+crossingLight(chapter,cfg)+nearSnow(chapter,cfg)+
    `<g opacity="${inside?.12:.077}" pointer-events="none">${texture}</g>`);
}
const envelope = () => r(-15,-12,30,23,'url(#propPaper)',3)+p('M-15 -10L0 2L15 -10L13 -11L0 -1L-13 -11Z','#c79687')+c(1,2,4,'#bd787c');
const pocketLamp = () => r(-7,-12,14,24,'url(#propAqua)',4)+r(-9,-15,18,6,'#7392a7',2)+r(-7,-11,14,4,'#ffe6b3',2);
const squirrel = () => p('M-6 5Q-22 1 -21 -12Q-20 -22 -12 -17Q-7 -13 -12 -8Q-14 -5 -7 -4Z','url(#propWood)')+
  el(0,2,9,8,'url(#propFur)')+c(6,-7,7,'url(#propFur)')+p('M2 -11L2 -19L7 -14L10 -18L12 -11Z','#bd6747')+
  el(5,4,5,5,'#ffe0b3')+c(9,-8,1.4,'#322f43');
const fox = () => el(-2,4,16,7,'url(#propFur)')+
  p('M-9 2Q-26 -7 -24 6Q-21 13 -7 11L-1 8Z','url(#propFur)')+
  p('M-24 6Q-22 11 -13 11L-16 6L-20 8Z','#f7ebdb')+
  p('M0 -5L1 -18L8 -10L15 -16L17 -3L21 2L9 6Z','url(#propFur)')+
  p('M5 0L10 6L21 2L14 -1Z','#fbefd9')+c(14,-5,1.4,'#442e43')+c(20,1,1.9,'#543052')+line('M2 -10l2 -5m8 4l3 -3','#ffdda4',1.1);
const ermine = () => p('M-9 8Q-19 8 -21 0Q-22 -5 -19 -6Q-16 -5 -16 -1Q-14 2 -8 2Z','url(#propIce)')+
  p('M-20 -5Q-23 -5 -21 0L-17 0Z','#4b455b')+
  el(0,2,14,6,'url(#propIce)')+el(10,-4,7,6,'#f8ecd9')+c(7,-9,2.8,'#ddc8b9')+c(13,-5,1.3,'#473846')+
  el(-1,8,11,2,'#50628054');
const cardinal = () => el(-3,3,14,9,'url(#propCoral)')+p('M-13 2L-23 -3L-17 8L-9 9Z','#773952')+
  c(7,-4,8,'#f47179')+p('M0 -8L4 -17L11 -10Z','#f47179')+
  el(9,-4,4,3.5,'#44334a')+c(9,-5,1.2,'#fff3dd')+p('M13 -5L20 -2L13 0Z','#f3ac5d');
const thermos = () => r(-8,-14,16,24,'url(#propAqua)',4)+r(-8,-18,16,7,'#467687',2)+r(-8,-5,16,6,'#f9e9a8',1)+line('M-4 -11v17','#f5fff3',1.4,'opacity=".63"');
const iceSkate = () => p('M-8 -15H3V-5Q5 -3 14 -2V5H-11Z','url(#propViolet)')+
  line('M-7 5V10M8 5V10M-13 10H12Q16 10 17 7','#5d7493',2)+line('M-5 -9H1M-6 -5H2','#fff3dc',2);
const spool = () => r(-9,-8,18,16,'url(#propCoral)',3)+line('M-10 -10H10M-10 10H10M8 5Q22 8 16 15','#eab59c',3)+
  line('M-6 -3L6 -5M-6 2L6 0M-6 7L6 5','#d294a7',2);
const compass = () => `<g transform="translate(0 6) scale(1 .72)">`+c(0,0,13,'#8b606e')+c(0,0,10,'#f0dcb4')+p('M-6 6L-2 -2L7 -7L3 3Z','#a53e59')+
  c(0,0,2,'#fff2dc')+'</g>';
const pinecone = () => el(0,1,9,13,'url(#propWood)')+
  line('M-4 -5L0 -2L4 -5M-6 0L0 3L6 0M-4 6L0 9L4 6','#c49774',2);
const broom = () => line('M12 -18L-2 5','#a87556',4)+p('M-4 0L5 6L1 16L-15 7Z','url(#propPaper)')+
  line('M-8 3L2 9','#ab5e67',2);
const fish = () => el(-1,0,13,7,'url(#propAqua)')+p('M10 0L19 -7L18 7Z','#4f7e96')+
  p('M-4 -5L2 -12L6 -4Z','#81b7c1')+c(-8,-2,1.5,'#263c54')+line('M-4 -3q4 -2 9 0','#e9fdfa',1.4);
const scarf = () => p('M-17 -5Q0 -11 16 -5L15 2L6 1L8 12L1 13L-3 2L-16 4Z','url(#propCoral)')+
  line('M-3 -6L-3 2M11 -6L11 1M4 10L8 9','#f8b2ad',2);
const cap = () => p('M-14 4Q-14 -11 0 -12Q13 -12 14 4Z','url(#propCoral)')+
  r(-15,3,30,7,'#e6b7ac',3)+c(0,-13,4,'#f2c6bd');
const key = () => c(-8,-4,7,'#a16d61')+c(-8,-4,3,'#efd3a5')+
  line('M-3 -1L15 9M9 6L12 1M14 8L17 3','#cc995d',3);
const bow = () => p('M-3 0Q-21 -13 -19 -3Q-19 9 -3 2L-9 13L0 9L4 15L6 2Q21 10 19 -1Q19 -12 3 0Z','url(#propCoral)')+
  r(-4,-3,8,7,'#e59098',2);
const bell = () => p('M-10 5Q-4 1 -5 -7Q0 -13 5 -7Q4 1 10 5Z','url(#propPaper)')+
  el(0,6,11,2.5,'#d59e66')+c(0,8,2.5,'#cb9b69');
const bauble = () => c(0,2,11,'url(#propViolet)')+r(-3,-12,6,5,'#f0c58c',1)+line('M-10 2Q0 -2 10 2','#eeb3b3',2)+c(-4,-3,2,'#fff0cc');
const sled = () => r(-12,-5,26,7,'url(#propCoral)',2)+line('M-14 7H13Q17 7 18 2M-8 2V7M8 2V7','#896079',2);
const sugarCane = () => line('M-8 11L7 -6Q14 -14 7 -15Q3 -16 -1 -11','#fff4dc',6)+
  line('M-8 10L-5 7M-2 3L1 0M4 -4L7 -7M5 -14L8 -15','#c25c73',3);
// Positions are in the illustration's coordinate system. The surface controls contact light and occlusion.
const hiddenObjects = {
  2: ['squirrel', 'Найди белочку', squirrel, 727, 433, 1.20, -8, 'powder'],
  3: ['envelope', 'Найди письмо у пекарни', envelope, 139, 413, 1.13, 14, 'powder'],
  4: ['thermos', 'Найди термос', thermos, 633, 437, 1.16, 7, 'powder'],
  5: ['cap', 'Найди красную шапку в снегу', cap, 654, 470, 1.18, -17, 'powder'],
  6: ['flashlight', 'Найди фонарик у туннеля', pocketLamp, 406, 446, 1.25, 62, 'powder'],
  7: ['fox', 'Найди лисичку', fox, 869, 482, 1.23, -6, 'powder'],
  8: ['mug', 'Найди кружку с какао', () => cup(0,0,.95,'url(#propCoral)'), 810, 428, 1.19, 0, 'ledge'],
  9: ['cone', 'Найди шишку', pinecone, 838, 488, 1.24, -28, 'powder'],
  10: ['scarf', 'Найди полосатый шарф', scarf, 169, 448, 1.29, 16, 'powder'],
  11: ['fish', 'Найди рыбку у берега', fish, 671, 392, 1.22, -9, 'water'],
  12: ['cardinal', 'Найди красную птичку', cardinal, 797, 428, 1.15, -6, 'branch'],
  13: ['basket', 'Найди корзинку', () => p('M-13 0H13L9 11H-9Z','url(#propWood)')+
    line('M-10 0Q0 -20 10 0M-7 4L-5 9M0 4V10M7 4L5 9','#ffdc9b',2), 833, 421, 1.22, -5, 'powder'],
  14: ['ermine', 'Найди белого горностая с чёрным кончиком хвоста', ermine, 816, 489, 1.29, 8, 'powder'],
  15: ['mitten', 'Найди варежку на ярмарке', () => mitten(0,0,1.2), 316, 427, 1.25, 25, 'powder'],
  16: ['spool', 'Найди катушку ниток', spool, 382, 263, 1.13, 0, 'shelf'],
  17: ['compass', 'Найди компас', compass, 827, 473, 1.20, -17, 'powder'],
  18: ['bell', 'Найди колокольчик с саней', bell, 816, 470, 1.28, 30, 'powder'],
  19: ['bow', 'Найди ленточку с бантом', bow, 812, 439, 1.15, -17, 'powder'],
  20: ['skate', 'Найди конёк', iceSkate, 299, 442, 1.21, -14, 'ice'],
  21: ['key', 'Найди ключ в снегу', key, 349, 465, 1.22, -14, 'powder'],
  22: ['broom', 'Найди метёлку', broom, 832, 428, 1.24, -8, 'ledge'],
  23: ['bauble', 'Найди ёлочный шар', bauble, 572, 448, 1.30, 16, 'powder'],
  24: ['green-present', 'Найди подарок с зелёной лентой', () => gifts(0,13,.72,'url(#propViolet)','#7fe5ad'), 447, 503, 1.18, -7, 'powder'],
  25: ['sled', 'Найди маленькие санки', sled, 728, 500, 1.32, -9, 'powder'],
  bday: ['candy-cane', 'Найди полосатую конфетку', sugarCane, 336, 506, 1.24, 35, 'terrace'],
};

function propSurface(surface) {
  if (surface === 'water') {
    return {
      under: line('M-39 10Q-22 13 -11 10M15 -11Q29 -8 43 -10','#a8e6f6',1.5,'opacity=".76"'),
      over: line('M-30 7Q-15 10 -3 7M4 3Q17 6 30 4','#d5f8ff',1.5,'opacity=".76"'),
    };
  }
  if (surface === 'branch') {
    return {
      under: p('M-28 10Q0 9 37 -3L29 5Q3 13 -31 14Z','url(#forestNight)')+
        line('M-30 9Q5 8 35 -3','#c2e3f8',3)+line('M18 3L10 -9M26 1L34 7','#7ba6cf',2.5),
    };
  }
  const shadow = el(3,11,26,6,'url(#shade)');
  if (surface === 'powder') {
    return {
      under: el(5,10,32,7,'url(#shade)')+
        p('M-38 15Q-21 10 -14 12Q1 8 11 11Q23 9 33 14Q14 19 3 17Q-20 23 -38 15Z','url(#snowTint)'),
      over: p('M-38 16Q-21 15 -16 12Q-9 10 -2 13Q7 12 13 10Q24 11 32 12Q21 15 8 17Q-14 17 -26 20Z','url(#firSnow)', '', 0, 'opacity=".82"')+
        line('M-34 17Q-22 17 -15 15M17 14l10-2','#fff6fc',1.2),
    };
  }
  if (surface === 'ledge') {
    return { under: el(4,10,31,8,'url(#shade)')+
      p('M-23 10L-14 4Q0 -1 25 5L26 13L-14 17Z','url(#snowRoof)'),
      over: line('M-18 13Q-6 15 22 11','#f6f6ff',1.8) };
  }
  if (surface === 'ice') return { under: shadow+line('M-29 13Q-14 15 2 11M10 13l12-2','#f3fcff',2) };
  return { under: shadow };
}

function search(chapter) {
  const entry = hiddenObjects[chapter];
  if (!entry) return null;
  const [key, text, draw, x, y, scale, angle, surface] = entry;
  const { under, over = '' } = propSurface(surface);
  const decoration = body => `<g pointer-events="none">${body}</g>`;
  return { id: 'wimmel', key, text, svg: backdrop(g(x,y,scale,
    decoration(under)+sprite('wimmel',c(0,0,25,'transparent')+g(0,0,1,draw(),angle),'wimmel-find')+decoration(over))) };
}
function mainTree(lit) {
  return sprite('tree', (lit?glow(600,359,246,231):'')+tree(600,568,1.03,lit),'bigtree');
}
function forestTree(glimmer) {
  return sprite('bigfir', glow(821,550,102+glimmer*43,122)+fir(879,664,2.2,'dark'));
}
function namespaced(markup, prefix) {
  return markup.replace(/(\sid="|url\(#)([A-Za-z][\w-]*)/g, (_match, opening, id) => opening + prefix + id);
}
function mapTree(x,y,scale) {
  const height = 384 * scale;
  const body = `<g pointer-events="none">${glow(x,y-height*.56,height*.66,height*.73)}</g>` +
    tree(x,y,scale,true).replaceAll('class="tl"','class="tbulb"') +
    g(x,y-height,scale*1.12,glow(0,0,53,46)+p('M0 -22L6 -8L22 -7L10 3L14 20L0 12L-14 20L-10 3L-22 -7L-6 -8Z','url(#gold)'),-8);
  return namespaced(sprite('tree', body, 'map-tree'), 'cityArt-');
}
function mapFir(x,y,scale) {
  return namespaced(`<g class="map-fir">${fir(x,y,scale,'warm')}</g>`, 'cityArt-');
}
function calendarBackdrop() {
  const ridge = p('M-40 430L95 366L152 391L229 337L329 401L428 353L514 411L606 381L738 416L835 355L1002 427V564H-40Z','#385c81');
  const distant = snowField({ridge:463,near:521,hue:'#50769b'});
  const band = houses([[46,521,.79,'#8ea6c0',darkRoof,0],[138,525,.56,pink,darkRoof,1],[212,530,.56,lilac,darkRoof,2],
    [320,534,.42,teal,darkRoof,0],[374,534,.36,pink,darkRoof,1],[591,535,.40,teal,darkRoof,1],
    [655,532,.48,lilac,darkRoof,2],[731,529,.62,pink,darkRoof,0],[816,526,.72,teal,darkRoof,1],[917,528,1.03,'#a09dbc',darkRoof,0]]);
  const snowbank = p('M-20 547Q141 522 268 546Q438 554 566 543Q729 530 983 547V569H-20Z','#b5cde2');
  const snowTrail=bootTracks('M-10 554Q130 541 172 555T402 557m263 4q101-33 219-8');
  const firs=trees([[8,559,1.33,'dark'],[105,554,.66,'dark'],[257,544,.5,'dark'],[437,545,.48,'dark'],
    [543,550,.44,'dark'],[695,554,.52,'dark'],[873,552,.70,'dark'],[968,560,1.31,'dark']]);
  const sparkles=Array.from({length:24},(_,i)=>c((i*167.35+31)%948,(i*87.6+42)%414,i%5===0?1.64:.78,'#e3eefa')).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 560" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
    ${namespaced(`<defs>${defs()}${grad('skywash','#21134e','#5f4fa6')}${grad('edgeShade','#2d2145','#36284e00')}</defs>
    ${r(0,0,960,560,'url(#skywash)')}${skyArt('night',465)}${sparkles}${ridge}${distant}${band}${snowbank}${snowTrail}${firs}
    ${postbox(234,553,.62)}${gifts(836,553,.47,'#cc8896')}${bird(111,528,.61)}
    ${r(0,0,960,480,'url(#edgeShade)')}<g opacity=".14">${r(0,0,960,560,'url(#storybookTexture)')}</g>`, 'calArt-')}
  </svg>`;
}
window.StoryArt = { backdrop: art, defs, mainTree, forestTree, search, calendarBackdrop, mapTree, mapFir,
  cityDefs: () => namespaced(defs(), 'cityArt-'),
  citySky: variant => namespaced(skyArt(variant, 460), 'cityArt-') };
})();
