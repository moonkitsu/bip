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
const fir = (x,y,s,mode='blue') => {
  const soft='url(#firSnow)';
  const deep=`url(#${mode==='dark' ? 'forestNight' : mode==='warm' ? 'forestMint' : 'forestBlue'})`;
  const mid=mode==='dark'?'#6189ae':mode==='warm'?'#74e6cb':'#86d1e8';
  return g(x,y,s,el(1,-1,64,16,'url(#shade)')+
    p('M-4 -43H8L11 1L-8 2Z','#5d5051')+
    p('M1 -132Q11 -102 37 -84Q38 -80 26 -77Q37 -58 52 -48Q54 -44 42 -42Q48 -26 62 -17Q68 -11 52 -8Q4 10 -58 -10Q-64 -12 -56 -21Q-42 -31 -40 -43Q-55 -45 -53 -51Q-35 -65 -29 -79Q-41 -81 -37 -88Q-12 -102 1 -132Z',deep)+
    p('M1 -132Q-1 -104 -12 -82Q-9 -80 -6 -82Q-14 -62 -20 -52Q-13 -51 -12 -53Q-17 -28 -28 -14Q-11 -7 8 -8Q-9 -22 3 -40Q1 -45 3 -48Q11 -72 9 -80Q14 -100 1 -132Z',mid)+
    p('M1 -132Q13 -107 28 -94Q35 -89 36 -85Q18 -78 7 -84Q-4 -84 -12 -83Q-28 -78 -38 -83Q-35 -88 -28 -93Q-9 -111 1 -132Z',soft)+
    p('M-23 -72Q-9 -63 6 -68Q23 -72 37 -66Q46 -58 51 -51Q43 -44 29 -46Q15 -47 4 -42Q-13 -37 -24 -45Q-42 -42 -51 -49Q-37 -58 -23 -72Z',soft)+
    p('M-43 -34Q-23 -27 -15 -29Q-4 -34 11 -33Q31 -36 43 -30Q52 -21 61 -17Q56 -9 40 -13Q27 -12 17 -10Q3 -6 -12 -12Q-25 -8 -36 -12Q-46 -9 -55 -15Q-57 -18 -43 -34Z',soft));
};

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
    ${grad('chapterSnow','#bacdff','#f7fcff')}${grad('woodFloor','#db8d8c','#87557e','1','1')}
    <linearGradient id="roomWall" gradientUnits="userSpaceOnUse" x1="0" y1="-640" x2="960" y2="420"><stop stop-color="#282056"/><stop offset=".64" stop-color="#655293"/><stop offset="1" stop-color="#c37d92"/></linearGradient>
    ${grad('tunnel','#27224f','#526bbd','1','0')}
    ${grad('chapterFir','#136688','#58d3b5')}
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
function snowField({ridge=337, hue='#a0a4eb', path=false, near=416} = {}) {
  const hills = p(`M-45 ${ridge+50}Q59 ${ridge-50} 189 ${ridge+5}T414 ${ridge-5}Q589 ${ridge-57} 730 ${ridge+3}T1006 ${ridge-42}V562H-45Z`,hue);
  const field = p(`M-45 ${near}Q169 ${near-71} 330 ${near-22}T650 ${near-29}Q813 ${near-78} 1002 ${near-32}V590H-45Z`,'url(#chapterSnow)');
  const track = line('M-55 495Q195 410 374 477T698 459Q812 423 1018 459','#aab5e2',26)
    + line('M-55 495Q195 410 374 477T698 459Q812 423 1018 459','#d9e8fc',17);
  const reflection = p(`M-45 ${near}Q169 ${near-71} 330 ${near-22}T650 ${near-29}Q813 ${near-78} 1002 ${near-32}V${near+69}Q781 ${near-2} 620 ${near+51}T281 ${near+22}Q116 ${near-1} -45 ${near+52}Z`, 'url(#snowTint)');
  const banks = p('M-48 507Q132 465 327 513T694 493Q816 470 1005 502V575H-48Z', '#fff7fc', '', 0, 'opacity=".54"')
    + p('M-35 528Q137 491 284 532T645 531Q833 488 1011 535V579H-35Z', 'url(#snowRoof)', '', 0, 'opacity=".34"');
  return hills + field + reflection + (path?track:'') + banks;
}
function forest(seed, {base=373, scale=1, n=14, left=36, right=925, dark=false}={}) {
  const list = Array.from({length:n},(_,i)=>{
    const x=left+(right-left)*i/(n-1);
    const mix=((i*17+seed*7)%21)/21;
    return [x,base+Math.sin(i*.79+seed)*21+mix*16,(.30+mix*.50)*scale,dark?'dark':'blue'];
  });
  return trees(list);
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
  return p('M-70 398Q38 318 143 318Q258 275 337 302Q425 267 499 287Q631 310 694 251Q779 263 871 324L1000 282V442H-70Z', 'url(#snowTint)')
    + p('M-70 380L106 223L167 263L244 171L364 271L502 157L669 294L750 188L873 286L987 221V500H-70Z','url(#mountainColor)')
    + p('M179 228L244 171L312 226L268 217L249 206L227 218ZM438 208L502 157L575 220L532 210L511 193L480 214ZM700 237L750 188L817 247L771 230L750 220L731 231Z','url(#mountainSnow)')
    + (day?p('M235 333Q497 272 691 322T998 326V445H234Z','#a9c5d9'):'');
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
    + lighting(235,139)+r(294,276,144,8,'#563f4e',3);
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
const tree = (x,y,s,lit)=>g(x,y,s,
  el(0,5,155,21,'#3139524d')+r(-11,-45,22,55,'#685173',3)+
  p('M0 -384Q13 -332 68 -296L45 -294Q61 -266 99 -244L75 -241Q101 -195 124 -187L95 -183Q109 -144 141 -131L113 -125Q130 -89 159 -76L132 -69Q149 -39 175 -20Q84 11 0 -5Q-89 8 -164 -22Q-138 -42 -122 -77L-143 -85Q-119 -107 -108 -137L-127 -145Q-91 -169 -83 -201L-105 -204Q-73 -224 -64 -253L-84 -257Q-47 -283 -38 -308L-60 -309Q-15 -344 0 -384Z','url(#chapterFir)')+
  p('M0 -383Q-3 -334 -26 -314L-9 -314Q-23 -285 -45 -269L-20 -269Q-37 -242 -59 -226L-32 -226Q-48 -199 -77 -181L-54 -179Q-72 -151 -95 -134L-68 -134Q-81 -111 -108 -94L-81 -88Q-91 -60 -124 -49L-89 -42L-116 -17L-56 -11L-24 -22Q-31 -42 -7 -56Q-24 -56 -29 -62Q-15 -88 -3 -96Q-15 -104 -13 -115Q6 -141 3 -154Q-13 -159 -3 -172Q13 -205 7 -215Q4 -229 15 -260Q6 -291 11 -318Z','#5bd5ab')+
  p('M-5 -362Q7 -344 26 -327Q-2 -335 -41 -314Q-16 -338 -5 -362ZM-31 -293Q10 -293 40 -292L55 -281Q18 -276 1 -282Q-18 -273 -67 -263ZM-63 -233Q-15 -224 10 -235Q35 -238 75 -229L89 -216Q41 -214 9 -220Q-15 -207 -44 -215L-90 -206ZM-78 -175Q-38 -172 -7 -183Q33 -176 94 -171L112 -154Q78 -151 62 -158Q11 -149 -9 -158Q-44 -149 -65 -156L-109 -146ZM-109 -110Q-77 -103 -55 -113Q-20 -118 1 -107Q44 -111 65 -119Q94 -114 116 -102L143 -83Q110 -86 91 -91Q56 -78 33 -89Q9 -82 -15 -92Q-68 -92 -79 -85L-135 -85ZM-123 -61Q-99 -58 -76 -66Q-41 -62 -14 -58Q18 -68 55 -60Q100 -62 128 -59L154 -36Q127 -44 105 -41Q69 -30 41 -40Q11 -35 -10 -45Q-55 -38 -75 -47Q-107 -35 -146 -38Z','#a1efe3')+
  (lit ? [[-38,-308,8,12,13],[-61,-247,9,15,16],[-86,-186,12,16,17],[-108,-126,14,17,19],[-139,-66,18,16,22]].map(
    ([x0,y0,n,dx,dy],r)=>Array.from({length:n},(_,i)=>{
      const xx=x0+i*dx, yy=y0+Math.sin(i*Math.PI/(n-1))*dy;
      return `<circle cx="${xx}" cy="${yy}" class="tl" r="${3.7-r*.07}" fill="${['#ffcc72','#98dfcf','#f9989b','#b9c3f2'][(r+i)%4]}"/>`;
    }).join('')).join('') : '')
);

function plaza(cfg,variant) {
  const lit=windows(cfg);
  const setting=variant==='xmas'?'#9eb5f7':'#9498df';
  const positions = [[13,399,1.13,pink,darkRoof,1],[131,387,.98,'#7f9fbd','#51638a',0],[260,385,1.02,lilac,'#475b81',2],[362,370,.66,'#cbaa9c','#6580a0',0],[711,382,.84,teal,'#4e6686',2],[798,395,1.10,'#bf8f9f','#52678e',0],[906,411,1.22,'#a786ad','#4c638b',1]];
  return mountains(variant==='xmas')+snowField({hue:setting,near:417})+houses(positions,lit)
    + p('M-30 473Q239 390 424 427Q614 458 987 437V601H-30Z','url(#chapterSnow)')
    + (lit?glow(212,437,121,30)+glow(814,429,185,30):'')
    + trees([[29,421,.75,'dark'],[302,414,.55,'dark'],[827,414,.64,'dark'],[923,451,.93,'dark']])
    + postbox(292,407,.82)+sign(266,363,'Почта','#655e80',47)
    + (variant==='arrival'?p('M-20 415V331Q44 222 126 330V380L100 378V336Q41 270 5 342V412Z','#6c839f'):'')
    + bootTracks('M34 492q42 -33 137 -53m602 12q68 -21 106 -17');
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
    + p('M397 469V340C397 210 688 198 702 338V473Z','#bdbcf7')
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
  cfg => snowField({ridge:338,near:453,path:cfg.set==='forest'})+forest(2,{dark:true,base:389,scale:1.23})+
    trees([[110,540,2.25,'dark'],[933,501,1.82,'dark']])+bootTracks('M755 487q-23 -31 -6 -58'),
  cfg => cfg.set==='mountains'?mountains(true)+snowField({path:true,near:454})+
    houses([[632,352,.45,pink,darkRoof,0],[681,355,.54,lilac,darkRoof,2],[730,358,.44,teal,darkRoof,1]])+
    trees([[878,444,1.04,'dark'],[89,488,.96,'blue']]):winterStreet(windows(cfg))+sign(177,345,'Пекарня','#a47180',74),
  cfg => winterStreet(windows(cfg))+door(190,427,1.10,windows(cfg))+fence(704,398,6)+
    cup(135,439,.8,teal)+postbox(366,418,.8),
  cfg => snowField({ridge:336,near:410,path:true})+forest(5,{base:370,n:17})+
    houses([[840,391,.97,pink,darkRoof,1],[942,405,.76,lilac,darkRoof,2]],true)+
    snowman(750,438,.75)+mitten(662,438,.6,-16)+trees([[76,505,1.30,'dark'],[922,520,1.40,'dark']]),
  cfg => cfg.set==='forest'?snowField({path:true,near:442})+forest(6,{base:403,dark:true})+trees([[98,488,1.67,'dark'],[876,484,1.57,'blue']]):tunnel(cfg),
  () => mountains(false)+snowField({ridge:365,near:407,path:true})+forest(7,{base:372,scale:1.22})+
    trees([[75,514,1.55,'dark'],[918,523,1.29,'dark']])+sign(863,405,'Перевал','#617697',72)+
    p('M-20 485Q120 419 241 485Q146 503 -20 516Z','#fff4fa'),
  cfg => cfg.set==='room'?interior('bak',cfg):station(cfg),
  () => snowField({ridge:354,near:407})+forest(9,{base:380,n:16})+
    trees([[16,528,2.05,'dark'],[947,526,1.76,'blue']])+bootTracks('M87 482q98 -17 205 23'),
  () => snowField({ridge:352,near:407})+forest(10,{dark:false,base:372,n:16})+
    trees([[159,449,1.2,'warm'],[871,446,1.28,'blue']])+mitten(256,452,.8,13)+bootTracks('M611 488q139 -10 221 -77'),
  () => mountains(false)+snowField({ridge:359,near:417})+forest(11,{base:392,n:11})+
    trees([[37,477,.94,'dark'],[924,482,1.37,'dark']])+p('M-22 451Q113 418 373 441L423 448L12 465Z','url(#lakeLight)'),
  () => snowField({ridge:344,near:413,path:true})+forest(12,{base:383})+
    trees([[185,474,1.35,'dark'],[855,470,1.18,'blue']])+lantern(736,427,.88,true)+
    houseTap(867,389,.86,'#94a4c2','#4f6284',0,true),
  cfg => winterStreet(windows(cfg))+sign(756,345,'Пекарня','#986776',69)+bootTracks('M210 470q42 -17 133 -15'),
  cfg => snowField({ridge:355,near:404,hue:'#b0b9ef'})+forest(14,{base:382,dark:true})+
    (cfg.snow==='heavy'?'':sprite('city',[[716,369,.43,pink,darkRoof,1],[759,370,.48,teal,darkRoof,0],[800,379,.50,lilac,darkRoof,2]]
      .map(args => house(...args,true)).join('')))+
    trees([[20,491,1.5,'blue'],[956,488,1.39,'blue']]),
  cfg => cfg.set==='barn'?interior('barn',cfg):fair(),
  cfg => interior('strange',cfg),
  () => snowField({ridge:359,near:461,hue:'#859fe2'})+forest(17,{dark:true,base:435,scale:.72,n:9})+
    trees([[86,503,1.22,'dark'],[958,508,1.48,'dark']]),
  () => mountains(false)+snowField({ridge:349,near:434,path:true})+forest(18,{base:402,dark:true})+
    trees([[45,492,1.42,'dark'],[935,509,1.64,'dark']])+gifts(905,459,.47,pink),
  () => snowField({ridge:365,near:431,path:true})+forest(19,{base:409,n:15})+
    trees([[70,494,1.62,'dark'],[931,515,1.69,'dark']])+bootTracks('M26 502Q139 505 255 454T410 438'),
  () => mountains(true)+snowField({ridge:342,near:419})+forest(20,{base:399,n:13})+
    trees([[35,488,1.29,'dark'],[942,503,1.42,'blue']])+sign(226,431,'Каток','#6885a6',57),
  cfg => plaza(cfg,'arrival'),
  cfg => plaza(cfg,'arrival'),
  cfg => plaza(cfg,'square'),
  cfg => plaza(cfg,'square'),
  cfg => plaza(cfg,'xmas'),
];

// Broad translucent ribbons give the sky reflected colour without painting over the story objects.
function skyRibbons(variant = 'blue') {
  const intensity = variant === 'aurora' ? '.97' : variant === 'night' ? '.64' : variant === 'sunset' ? '.67' : '.4';
  return `<g pointer-events="none" opacity="${intensity}" transform="${variant === 'night' ? 'translate(0 67) scale(1 .74)' : 'translate(0 -10)'}">
    ${variant === 'aurora' ? p('M-80 142C103 202 242 8 394 45C571 69 639 240 804 181C892 150 956 77 1029 73','none','url(#winterLight)',40,'filter="url(#artSoft)"') : ''}
    ${p('M-80 136C103 191 214 21 386 42C562 62 643 238 813 183C881 161 923 114 1032 62L1032 111C917 141 867 231 770 229C572 220 553 100 385 85C226 68 138 240 -80 179Z','url(#winterLight)')}
    ${p('M-60 159C103 211 229 42 384 62C562 82 646 249 812 198C904 170 937 123 1020 101C946 148 895 190 797 213C616 254 534 102 386 77C222 53 111 220 -60 169Z','url(#ribbonLight)')}
    ${p('M-29 242C186 290 242 156 414 175C554 192 612 271 749 263C849 257 904 211 991 185L991 218C882 248 847 288 750 289C585 289 564 222 421 205C249 183 183 307 -29 270Z','url(#snowTint)')}
  </g>`;
}

function art(chapter,cfg) {
  const inside = ['room','barn'].includes(cfg.set);
  const render = chapter==='bday' ? party : route[chapter];
  if (!render) return null;
  const texture = r(0,0,960,560,'url(#storybookTexture)');
  const atmosphere = inside ? '' : skyRibbons(cfg.aurora ? 'aurora' : cfg.sky);
  return backdrop(atmosphere+render(cfg)+`<g opacity="${inside?.16:.12}" pointer-events="none">${texture}</g>`);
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

const searchAnimals = { squirrel: 'squirrel', fox: 'fox', ermine: 'ermine', cardinal: 'bird', fish: 'fish' };
function search(chapter) {
  const entry = hiddenObjects[chapter];
  if (!entry) return null;
  const [key, text, draw, x, y, scale, angle, surface] = entry;
  const { under, over = '' } = propSurface(surface);
  const decoration = body => `<g pointer-events="none">${body}</g>`;
  return { id: 'wimmel', key, text, animal: searchAnimals[key], svg: backdrop(g(x,y,scale,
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
    ${r(0,0,960,560,'url(#skywash)')}${skyRibbons('aurora')}${sparkles}${ridge}${distant}${band}${snowbank}${snowTrail}${firs}
    ${postbox(234,553,.62)}${gifts(836,553,.47,'#cc8896')}${bird(111,528,.61)}
    ${r(0,0,960,480,'url(#edgeShade)')}<g opacity=".14">${r(0,0,960,560,'url(#storybookTexture)')}</g>`, 'calArt-')}
  </svg>`;
}
window.StoryArt = { backdrop: art, defs, mainTree, forestTree, search, calendarBackdrop, mapTree, mapFir,
  cityDefs: () => namespaced(defs(), 'cityArt-'),
  cityRibbons: variant => namespaced(skyRibbons(variant), 'cityArt-') };
})();
