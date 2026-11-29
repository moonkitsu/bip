// Иллюстрации из согласованной галереи. Все формы остаются в SVG.
(() => {
const grad = (id, a, b, x2 = '0', y2 = '1') => `<linearGradient id="${id}" x2="${x2}" y2="${y2}"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
const radial = (id, color) => `<radialGradient id="${id}"><stop stop-color="${color}" stop-opacity=".8"/><stop offset=".5" stop-color="${color}" stop-opacity=".22"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`;
const g = (x, y, s, body, angle = 0) => `<g transform="translate(${x} ${y}) rotate(${angle}) scale(${s})">${body}</g>`;
const el = (x,y,rx,ry,fill) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}"/>`;
const c = (x,y,r,fill) => el(x,y,r,r,fill);
const r = (x,y,w,h,fill,rx = 0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}"/>`;
const p = (d, fill, stroke, width = 1, extra = '') => `<path d="${d}" fill="${fill}" ${stroke && fill === 'none' ? `stroke="${stroke}" stroke-width="${width}" stroke-linejoin="round" stroke-linecap="round"` : ''} ${extra}/>`;
const line = (d, stroke, width = 2, extra) => p(d, 'none', stroke, width, extra);
const points = Array.from({length:780}, (_,i) => [(i*193.73)%960,(i*173.37)%560,(i%5)/5]);
let randomState = 0x28bda571;
const random = () => {
  randomState = (Math.imul(randomState, 1664525) + 1013904223) >>> 0;
  return randomState / 4294967296;
};
const grain = Array.from({length:1880},(_,i)=>c(
  (random()*173).toFixed(2),(random()*149).toFixed(2),(.19+random()*.59).toFixed(2),
  i%5<3?'#f2dec8':'#253d62'
)).join('');
const snowflakes = (n = 160, top = 0, bottom = 560) => points.slice(9,9+n).map(([x,y,t])=>c(x.toFixed(1), (top+y*(bottom-top)/560).toFixed(1), .6+t*1.7, t>.6?'#fff3dc':'#c5cef2')).join('');
const glow = (x,y,rx,ry) => el(x,y,rx,ry,'url(#amber)').replace('<ellipse','<ellipse pointer-events="none"');
const starD = Array.from({length:10},(_,i)=> {
  const a = Math.PI*i/5 - Math.PI/2, radius = i%2 ? 9.1 : 19;
  return `${(Math.cos(a)*radius).toFixed(1)} ${(Math.sin(a)*radius).toFixed(1)}`;
}).join('L');
const glint = (x,y,s,fill='#fff0af') => g(x,y,s,p('M0 -11Q2 -1 9 0Q1 2 0 11Q-2 1 -9 0Q-2 -2 0 -11Z',fill));
const paintStar = (x,y,s,face=true) => g(x,y,s,glow(0,0,54,50)+p(`M${starD}Z`,'url(#gold)')+
  p('M0 -18L5 -6L18 -6L8 3L12 15L0 9L1 1Z','#91664e39')+
  p('M0 -17L1 -1L-17 -6L-5 -6ZM1 0L-10 14L-8 3Z','#fff3c783')+
  (face?el(-4,1,1.05,1.23,'#71544f')+el(4,1,1.05,1.23,'#71544f')+p('M-2 4Q0 7 2 4Q0 5 -2 4Z','#71544f'):''));
const moon = (x,y,s) => g(x,y,s,glow(0,0,70,66)+p('M22 7C18 20 6 28 -7 25C-29 20 -35 -8 -15 -23C-24 -9 -17 13 -2 16C6 18 17 13 22 7Z','url(#gold)')+
  p('M-15 -23C-33 -5 -23 17 -7 23C6 27 18 18 22 7C18 20 6 28 -7 25C-29 20 -35 -8 -15 -23Z','#c08e5a66'));
const dust = (x,y,s,count,seed=11) => g(x,y,s,Array.from({length:count},(_,i)=>{
  const theta=(i+seed)*2.399963, distance=Math.sqrt((i+1)/count);
  const px=Math.cos(theta)*52*distance, py=Math.sin(theta)*29*distance;
  const opacity=(.63-distance*.46).toFixed(2);
  const fill=i%3===0?'#efc78f':'#f4e3b3';
  return `<g opacity="${opacity}">${i%13===0?glow(px,py,9,9):''}${c(px.toFixed(2),py.toFixed(2),(.29+i%4*.26),fill)}</g>`;
}).join(''));
const bulbs = (x,y,n,dx,dy,colors = ['#ffcf7b','#a2e4d9','#fa939f','#b9b8f7']) => Array.from({length:n},(_,i)=>{
  const py=y+Math.sin(i*Math.PI/(n-1))*dy;
  return glow(x+i*dx,py,17,14)+c(x+i*dx,py,2.8,colors[i%colors.length]);
}).join('');
const fir = (x,y,s,mode='blue') => {
  const soft=mode==='dark'?'#537398':mode==='warm'?'#b4d6cb':'#c1d8e8';
  const deep=mode==='dark'?'#163a59':mode==='warm'?'#205950':'#265879';
  const mid=mode==='dark'?'#325d83':mode==='warm'?'#488775':'#5b8ea8';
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
const mouse = (x,y,s) => g(x,y,s,line('M-8 4C-18 12 -24 8 -21 4','#ad6877',1.5)+el(0,1,10,6,'#887693')+c(7,-1,5,'#9b84a0')+c(4,-7,3.8,'#b295ac')+c(9,-2,1.1,'#27233d')+c(12,0,1.6,'#e8a3a1'));
const paintPup = (x,y,s,angle=0) => g(x,y,s,
  el(0,2,26,6,'#23274433')+line('M-12 -7Q-27 -18 -22 -27','#8a513b',7)+el(-3,-10,21,13,'#b8764e')+
  r(-14,-10,7,13,'#7a493d',3)+r(5,-9,7,12,'#7a493d',3)+c(11,-21,13,'#db9964')+el(4,-26,5,11,'#8c513b')+
  el(17,-16,8,5,'#f6c78e')+c(21,-18,3,'#463046')+c(14,-23,1.7,'#463046')+line('M2 -11Q9 -9 14 -12','#c05365',2.8)+c(10,-9,2.4,'#ffd78e'), angle);
const windowPanes=(x,y,w,h,lit=true)=>(
  (lit?glow(x+w*.45,y+h*.47,w*1.6,h*1.28):'')+
  r(x-1.4,y-1.5,w+2.8,h+2.7,'#182f4100',2)+
  r(x,y,w,h,lit?'url(#window)':'#314f63',1)+
  r(x+w*.48,y,w*.105,h,lit?'#a47960':'#244457',0.4)+r(x,y+h*.49,w,h*.085,lit?'#a47960':'#244457',0.4)+
  r(x-2,y+h,w+4,2.15,lit?'#697984':'#4e6474',.5)
);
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
    p(side,'#294657')+p(facade,wall)+p(facade,'url(#wallShade)')+
    p('M24 -92L35 -98L44 -96L44 -77L27 -74Z','#665d68')+p('M24 -92L35 -98L44 -96L35 -91Z','#d9e5ef')+
    p(sideRoof,roof)+p(sideRoof,'url(#roofShade)')+p(frontRoof,roof)+p(snowRoof,'url(#snowRoof)')+
    (kind===0?windowPanes(-10,-79,13,14,lit):tall?c(0,-53,8.7,'#667c83')+c(0,-53,5.7,lit?'#e5c491':'#3e596a')+p('M-1 -57L0 -53L4 -51L1 -52Z','#66524e'):'')+
    windowPanes(-29,-48,13,17,lit)+windowPanes(16,-47,13,17,lit)+
    p('M44 -53L55 -59V-44L44 -38Z',lit?'#dca66f':'#365267')+p('M44 -47L55 -53V-51L44 -45Z',lit?'#9e785f':'#244457')+
    p('M-11 0V-20Q-1 -27 10 -19V0Z','#304d60')+r(2,-12,1.5,1.8,lit?'#dcb88b':'#8393a1')+
    (kind===1?p('M-36 -28H36L43 -17H-43Z','#9d6670')+p('M-27 -28H-19L-21 -17H-32ZM-8 -28H0V-17H-10ZM11 -28H20L24 -17H14ZM30 -28H36L43 -17H34Z','#d8af99'):windowPanes(-28,-24,11,11,lit))+
    p('M-45 -1Q-31 -6 -19 -3L-5 0H-42ZM14 0Q30 -7 41 -2L62 -15L61 -11L46 1Q30 5 14 0Z','#d6e6f1'));
};
const lamp=(x,y,s,lit=true)=>g(x,y,s,(lit?glow(0,-51,34,37):'')+line('M0 0V-47Q0 -64 11 -60','#435963',3)+p('M4 -54L17 -54L14 -45H7Z',lit?'#ffe5a0':'#667594','#435b65',1.3)+p('M3 -55Q10 -62 18 -55Z','#625079')+el(0,0,8,2,'#7785a4'));
const finishes = {
  bip:['#367bbd','#7cc0ed','#295289','#d4e7f8'],
  mom:['#42988e','#91d2bc','#2c726c','#d4f0df'],
  dad:['#62678f','#a9a8c6','#494b6c','#dacee8'],
  van:['#bf7e47','#f7b871','#975338','#ffe0a7'],
  truck:['#506b78','#92a3a7','#374b60','#d8e7f1'],
  bus:['#bc757d','#edadae','#974f68','#ffd1ba'],
  fire:['#ba655c','#f6a28c','#a34c56','#ffd3b3'],
  gold:['#b9904a','#f8ca78','#826243','#ffe7a2'],
};
const paintCar = (x,y,s,type='bip',options={})=>{
  const {angle=0,flip=false,beam=false,face='happy',number='',lights=true}=options;
  const [body,top,side,highlight]=finishes[type];
  const isBus=type==='bus', wide=['bus','fire','truck'].includes(type), w=wide?59:45;
  const shadow = el(2,1,w+29,16,'url(#shade)');
  const rounded = `M${-w} -10Q${-w} -27 -28 -31L-18 -44Q-12 -53 8 -52Q28 -51 35 -41L44 -30Q56 -26 56 -13Q56 -2 44 1H${-w+11}Q${-w} 0 ${-w} -10Z`;
  const square = `M-59 -11V-46Q-59 -54 -49 -56H21Q32 -56 43 -35L57 -29Q62 -26 62 -13Q62 -4 53 -2L-47 0Q-59 0 -59 -11Z`;
  const windows=isBus?[[-51,16],[-31,16],[-11,16],[9,19]]:type==='truck'?[[13,18]]:[[-21,16],[-2,35]];
  const winY=isBus?-50:-43;
  const cat = g(-21,-40,.48,p('M-7 -3L-7 -10L-1 -6L5 -10L7 -3Q9 6 0 7Q-9 7 -7 -3Z','#5b4d57')+c(-3,-1,.9,'#ece5be')+c(3,-1,.9,'#ece5be'));
  const heads=isBus?g(-43,-40,1,c(0,0,4.1,'#ecc5a4')+p('M-6 -2Q-3 -12 3 -6L6 -1Z','#aa524e')+c(-2,-9,1.5,'#d9a69c'))+cat+c(-1,-40,4,'#c8927b')+c(-1,-43,2,'#e5d6ba')+c(18,-40,3,'#a97c7f'):'';
  const awake = el(11,-33,1.7,2.08,'#294659')+el(25,-32.6,1.7,2.12,'#294659');
  const eyes = `<g class="face">${face==='sleepy'
    ? p('M7 -33Q11 -29 15 -33Q11 -31 7 -33ZM21 -33Q24 -29 29 -33Q24 -31 21 -33Z','#375269')
    : awake+(face==='angry'?p('M7 -38L16 -35V-36L7 -40ZM20 -35L30 -40V-38L20 -34Z','#34516a')
      : face==='sad'?c(28,-27,1.45,'#e4f2ff'):face==='surprised'?el(19,-24,1.9,2.2,'#3d5b6d'):'')}</g>`;
  const ladder=type==='fire'?r(-50,-63,94,2.2,'#c9ac9d',1)+r(-50,-57,94,2.2,'#e2c2ad',1)+Array.from({length:8},(_,i)=>r(-47+i*12,-63,1.9,7,'#c9ac9d')).join('')+r(27,-68,14,6,'#eeaa75',2):'';
  const cargo=type==='truck'?g(-19,-55,.83,
    p('M-66 -13L-45 -17L-43 -13L-65 -9Z','#956c59')+
    p('M57 -29Q28 -25 -1 -38L8 -30Q-17 -31 -35 -43L-29 -33Q-49 -34 -65 -42L-57 -26Q-64 -15 -51 -9L-34 -11L-42 -15Q-25 -13 -12 -12L-16 -19Q6 -14 23 -19L15 -23Q42 -20 57 -29Z','#356b5e')+
    p('M59 -30Q26 -24 9 -28Q-15 -28 -34 -38Q-42 -37 -60 -40L-54 -33Q-48 -27 -28 -28Q-21 -24 3 -24Q20 -23 32 -26Z','#a2cbb8')+
    p('M47 -14Q16 -15 -8 -20L-2 -14L-33 -23L-30 -14L-58 -20L-52 -9L-61 -6L-54 0L-32 -2L-34 -7L-13 -4L-14 -8L12 -8L9 -11Z','#629d82')+
    p('M-21 -32L-16 -33Q-7 -20 -9 0H-12Q-11 -17 -21 -32ZM15 -29L20 -31Q27 -19 25 -4H22Q24 -17 15 -29Z','#d5ae82')):'';
  const sled=type==='dad'?p('M-30 -58H16Q24 -58 25 -63H28Q28 -56 16 -55H-30ZM-26 -60L-25 -66H-22L-22 -60ZM12 -60L13 -66H16L16 -60ZM-27 -66H26V-64H-27Z','#b8887a'):'';
  const wheel = (wx, wy)=>el(wx,wy,9.4,11,'#23333f')+el(wx,wy,5.8,7.0,'#51666f')+el(wx+1,wy-1,2.7,3.1,'#90a1a3');
  return g(x,y,s,`<g transform="scale(${flip?-1:1} 1)">`+
    shadow+
    (beam?p('M47 -18L135 -32L162 17L47 -11Z','url(#headlight)',null,1,'pointer-events="none"')+glow(55,-15,39,26):'')+
    p(wide?square:rounded,body)+
    p(wide?`M-55 -46Q-51 -53 -41 -53H23Q35 -49 42 -33Q46 -31 57 -25Q38 -30 26 -27H-53Z`:`M-28 -30L-18 -44Q-11 -53 8 -52Q27 -51 35 -41L44 -30Q54 -28 57 -22Q44 -28 31 -25L-39 -23Q-36 -28 -28 -30Z`,top)+
    p(`M${-w} -15Q-30 -11 23 -13Q46 -14 60 -22V-11Q58 -3 48 0L${-w+10} 1Q${-w} -1 ${-w} -15Z`,side)+
    p(`M${-w+5} -23Q-24 -17 28 -20Q32 -20 37 -21Q33 -19 27 -19Q-24 -17 ${-w+5} -23Z`,highlight+'79')+
    p('M38 -29Q50 -28 56 -21Q54 -15 37 -13Q41 -19 38 -29Z',`url(#finish-${type})`)+
    windows.map(([wx,ww])=>p(`M${wx+2} ${winY}H${wx+ww-3}Q${wx+ww-1} ${winY} ${wx+ww} ${winY+3}L${wx+ww+2} ${winY+12}Q${wx+ww+2} ${winY+15} ${wx+ww-1} ${winY+15}H${wx+1}Q${wx-2} ${winY+15} ${wx-1} ${winY+12}Z`,'url(#glass)')).join('')+
    (isBus?heads:eyes)+cargo+sled+ladder+
    wheel(-w+17,-1)+wheel(w-14,-2)+
    (lights?glow(w+3,-19,21,15):'')+el(w+1,-19,4.5,2.67,lights?'#fff0b9':'#9ca8a0').replace('<ellipse','<ellipse class="lamp-front"')+r(-w+3,-22,4,3.8,'#db9c89',1.7)+
    p(`M${w+3} -14q4 -1 8 -4q-2 6 -8 4Z`,'#394d5a')+
    (number?`<text y="-10" text-anchor="middle" transform="scale(${flip?-1:1} 1)" font-family="Arial,sans-serif" font-size="15" font-weight="bold" fill="#f1e6ce">${number}</text>`:'')+
    '</g>',angle);
};
const vehicles = { bip:'bip', mom:'fara', dad:'papa', van:'ryzhik', truck:'truck', bus:'bus', fire:'mayak', gold:'toycar' };
const models = Object.fromEntries(Object.entries(vehicles).map(([model,id]) => [id,model]));
function touch(action, body, x, y, target = 0) {
  return `<g data-gallery="${action}" data-x="${x}" data-y="${y}">${target ? c(x,y,target,'transparent') : ''}<g class="gallery-motion">${body}</g></g>`;
}
function car(x,y,s,type,options = {}) {
  return touch(vehicles[type],paintCar(x,y,s,type,options),x,y);
}
function pup(x,y,s,angle) { return touch('puppy',paintPup(x,y,s,angle),x,y-16*s,14); }
function star(x,y,s,face = true) {
  const body = paintStar(x,y,s,face);
  return face ? touch('iskorka',body,x,y,17) : body;
}
function ageNumber(value) { return Math.max(1, Math.min(9, Math.round(Number(value) || 4))); }
const hills = (soft='#a6b8dc', hard='#cfdaed') =>
  p('M0 267Q78 228 141 246T283 243Q358 202 432 235T591 230Q700 180 788 210T960 201V560H0Z',soft)+
  p('M0 340Q113 278 248 312T507 300Q624 264 769 291T960 268V560H0Z',hard);
const tex = `<g pointer-events="none"><rect width="960" height="560" fill="url(#vignette)" aria-hidden="true"/><rect width="960" height="560" fill="url(#grain)" opacity=".13" aria-hidden="true"/></g>`;
const sparkleField = `<g opacity=".78" pointer-events="none">${snowflakes(115, 0, 520)}</g>`;
const gifts=(x,y,s,a='#d28f7b',b='#ebc996')=>g(x,y,s,
  el(7,-1,42,12,'url(#shade)')+
  p('M-24 -31L12 -24V1L-24 -7Z',a)+p('M12 -24L31 -34V-9L12 1Z',a)+p('M12 -24L31 -34V-9L12 1Z','#533c5055')+
  p('M-24 -31L-4 -41L31 -34L12 -24Z',a)+p('M-24 -31L-4 -41L31 -34L12 -24Z','#f6d7a95c')+
  p('M-9 -28L-3 -27V-3L-9 -4ZM22 -29L27 -32V-7L22 -4ZM-9 -28L10 -38L16 -37L-3 -27ZM-14 -36L22 -29L27 -32L-9 -38Z',b)+
  p('M5 -32C-10 -36 -9 -50 -1 -45Q8 -43 7 -32C12 -44 25 -46 23 -39Q22 -32 7 -31Q18 -27 18 -22Q11 -30 6 -30L-1 -23L0 -29Z','#ba7465')+
  p('M6 -34Q-2 -47 -4 -42Q-3 -35 6 -34ZM9 -34Q20 -40 19 -42Q14 -43 9 -34Z','#e9a385')
);
const balloon = (x,y,s,fill) => touch('balloon',g(x,y,s,line('M0 25Q13 46 1 63T6 91','#695381',1.1)+p('M-4 24L0 18L5 24Z',fill)+el(0,0,18,23,fill)+el(-6,-7,4,9,'#fff4df80')),x,y,16);
const houseRow = (list, lit=true) => list.map(args=>touch('house',house(...args,lit),args[0],args[1]-30)).join('');
const birds = list => list.map(([x,y,s])=>touch('bird',bird(x,y,s),x,y)).join('');
const plates = new Map();
const skyColors = new Map();
function save(name, title, palette, recipe) {
  plates.set(name, { title, recipe });
  skyColors.set(name, palette);
}
function defs() {
  return `<svg class="gallery-defs" xmlns="http://www.w3.org/2000/svg" width="0" height="0" aria-hidden="true"><defs>
     ${[...skyColors].map(([name, colors]) => grad('sky-'+name,...colors)).join('')}
  ${grad('gold','#fff1af','#dfa359','1','.94')}${grad('glass','#89b4cf','#e4eef1','1','1')}${grad('window','#ffe4a3','#e0a265','1','1')}${grad('headlight','#f9dda48c','#ffdda700','1','0')}
  ${radial('amber','#ffd17d')}${radial('pink','#dd8394')}${radial('turquoise','#a8e4d4')}
  ${grad('wood','#293748','#86564d','1','1')}${grad('asphalt','#8c9bb0','#687f9b')}${grad('road','#687fa0','#9eb3cb')}${grad('snow','#c2d7e9','#f0f4f7')}${grad('tree','#19584d','#5a9c83')}${grad('cake','#fff0d3','#ecaaa1')}
  ${grad('snowRoof','#edf1f4','#a5c1df','1','1')}${grad('wallShade','#6b5e6500','#243a4655','1','1')}${grad('roofShade','#263e4355','#183241bb','1','1')}
  ${Object.entries(finishes).map(([type,colors])=>grad(`finish-${type}`,colors[1],colors[0],'.8','1')).join('')}
  <pattern id="grain" width="173" height="149" patternUnits="userSpaceOnUse">${grain}</pattern>
  <radialGradient id="shade"><stop stop-color="#182c3a" stop-opacity=".52"/><stop offset=".52" stop-color="#1b3443" stop-opacity=".24"/><stop offset="1" stop-color="#173247" stop-opacity="0"/></radialGradient>
  <radialGradient id="vignette" r="69%"><stop offset=".35" stop-color="#103449" stop-opacity="0"/><stop offset="1" stop-color="#122735" stop-opacity=".20"/></radialGradient>
  </defs></svg>`;
}

const cityRoutes = [
  'M-30 368C123 340 178 374 300 361S526 255 670 270Q825 262 990 308',
  'M319 594Q366 491 527 422T687 273Q712 240 789 193',
  'M-20 441Q163 477 390 445T980 407',
];
save('01-city','Снежный город с гирляндами, разными улицами и звёздочками календаря',['#183b5e','#779dbc'], state =>
  touch('sun',moon(135,71,1)+c(135,71,17,'transparent'),135,71)+dust(153,92,.95,86)+glow(453,229,278,163)+hills('#6083a8','#a2b9d4')+
  p('M0 260Q106 209 243 249Q347 278 451 239Q584 192 694 232Q825 276 960 209V560H0Z','url(#snow)')+
  Array.from({length:21},(_,i)=>fir(4+i*47,244+Math.sin(i*.7)*22,.22+(i%4)*.08,'blue')).join('')+
  line(cityRoutes[0],'#b9cbe0',72)+line(cityRoutes[0],'#7e98b7',44)+
  line(cityRoutes[1],'#a9bfd7',65)+line(cityRoutes[1],'#819cbb',39)+
  line(cityRoutes[2],'#d0deec',49)+line(cityRoutes[2],'#9bb1cb',30)+
  houseRow([[55,328,.65,'#bd899d','#76587d',1],[130,325,.67,'#e9ab97','#88617b',0],[211,338,.77,'#b483a2','#665b8b',2],[324,312,.59,'#a3a3bd','#665b86',0],[402,276,.55,'#bd8da5','#765381',1],[516,244,.51,'#cb9c9b','#7c6087',0],[607,230,.47,'#c89eab','#5d5885',2],[785,265,.60,'#ab8eaa','#775779',1],[878,254,.75,'#d698a4','#6c557c',0],[921,382,.83,'#9a9db3','#675883',2],[779,380,.82,'#c798a7','#82577d',0],[701,465,.86,'#bd8da3','#785e8a',1],[824,498,1.03,'#d89d9d','#6c5176',0],[125,525,1.10,'#c390ac','#795983',1],[230,531,.98,'#dca494','#76577f',2],[53,424,.85,'#a99bc1','#675b86',0]])+
  [[31,483,.65],[286,486,.72],[900,522,.80],[645,464,.55],[619,377,.42],[349,359,.49],[725,325,.55],[918,284,.50],[265,276,.38],[346,531,.87]].map(args=>fir(...args)).join('')+
  touch('tree',el(466,391,100,27,'#b0c7df')+fir(466,382,1.27,'warm')+bulbs(430,345,9,9,8)+bulbs(440,315,7,8,9)+bulbs(452,283,4,8,7)+star(466,210,.65,false),466,321)+
  [[156,377,.48,'van'],[295,357,.51,'bip'],[580,325,.45,'bus'],[689,273,.29,'mom'],[742,426,.58,'dad'],[548,441,.58,'fire'],[89,462,.44,'truck'],[924,435,.4,'bip']].map(a=>car(...a,{beam:true})).join('')+
  [[200,397,.66],[379,383,.63],[621,351,.57],[686,398,.66],[856,423,.67],[314,457,.66]].map(a=>lamp(...a)).join('')+
  tracks('M60 407Q109 415 140 397M668 470q40 49 93 38M267 546q32 -23 63 -18','#797fa77a',3)+pup(673,470,.65)+
  postbox(179,370,.83)+snowman(279,329,.62)+snowman(900,418,.66)+mitten(597,391,.8,-28)+
  car(794,487,.37,'van',{flip:true})+gifts(773,490,.29,'#a987ac')+gifts(763,493,.21,'#e69a96')+
  tracks('M175 365q-12 30 -12 57M765 493q-32 -8 -42 -25M283 331l9 22','#727a9a8a',2)+birds([[102,295,.67],[300,460,.68],[920,342,.65]])+
  [ [86,272,8],[236,269,19],[362,251,2],[572,186,11],[742,207,5],[873,173,16],[95,405,23],[370,512,14],[611,489,1],[908,466,24] ].map(([x,y,n],i)=>touch('tree',star(x,y,.70+(i%3)*.10,false)+`<text x="${x}" y="${y+4}" text-anchor="middle" font-family="Arial,sans-serif" font-size="11" font-weight="bold" fill="#734559">${n}</text>`,x,y,17)).join('')+
  sparkleField+cityRoutes.map((d,i)=>p(d,'none',null,1,`data-route="${i}" pointer-events="none"`)).join('')
);

save('05-traffic','Пробка на снежной дороге, автобус с бабушками и грузовик с ёлками',['#2b5177','#9db8d0'], state =>
  moon(721,88,1.17)+dust(733,106,.97,72)+glow(617,224,259,131)+hills('#789abd','#aac2d9')+
  Array.from({length:24},(_,i)=>fir(-9+i*44,275+Math.sin(i*.73)*20,.42+(i%4)*.12,i<6?'dark':'blue')).join('')+
  p('M0 298Q111 257 254 278Q390 300 511 265Q657 217 782 242Q870 251 960 222V560H0Z','url(#snow)')+
  line('M-42 462C125 407 181 443 330 433S520 345 671 329S864 342 990 279','#b9cde0',103)+
  line('M-42 462C125 407 181 443 330 433S520 345 671 329S864 342 990 279','url(#road)',77)+
  line('M-42 462C125 407 181 443 330 433S520 345 671 329S864 342 990 279','#f0e3c9',2,'stroke-dasharray="16 16" opacity=".55"')+
  houseRow([[783,294,.85,'#bc8195','#76516f',1],[897,296,.62,'#d49d9c','#685782',0],[700,280,.62,'#ac91a8','#6c628b',2]])+
  fir(710,286,.50)+fir(842,303,.64)+fir(922,283,.49)+fir(600,322,.61)+lamp(635,331,.95)+lamp(575,413,1.1)+lamp(347,393,.77)+
  tracks('M15 506q66 -3 115 -40q81 -52 173 -48','#f1e4ea90',3)+tracks('M420 499q21 -29 72 -39q34 -6 55 -23','#69769e69',3)+tracks('M680 396q23 34 104 55','#64749869',3)+
  car(814,319,.50,'van',{angle:-8})+car(715,341,.77,'mom',{angle:-6})+car(state.part===3?654:608,state.part===3?338:343,.91,'truck',{angle:-10,beam:true})+
  car(489,369,.82,'dad',{angle:-14})+car(370+state.part*6,state.part===1?410:420,1.14,'bip',{angle:state.part===1?-17:-11,beam:true,number:state.age,face:state.face || (state.part===1?'angry':'happy')})+star(357+state.part*6,state.part===1?348:359,1)+
  car(203,441,1.23,'bus',{angle:2})+car(50,437,.92,'van',{angle:9})+
  p('M160 369q4 -7 7 -3l-1 8l4 -4q4 0 2 3l-5 7q-10 -2 -9 -5Z','#f1c18e','#9a6279',1)+
  fir(13,566,1.74,'dark')+fir(97,583,1.25,'blue')+fir(891,568,1.65,'dark')+fir(953,554,1.87,'blue')+
  p('M0 520Q150 489 226 529Q317 574 451 545T619 531Q744 531 960 509V560H0Z','#dceaf4')+
  fir(49,550,.83,'blue')+fir(892,565,1.22,'dark')+pup(565,480,.83)+
  snowman(748,438,.85)+snowman(773,455,.52)+car(793,461,.37,'gold',{flip:true})+
  postbox(807,327,.56)+touch('wimmel',mitten(467,495,.86,37),467,491,16)+
  (state.part===2?touch('flake',glint(513,364,1,'#fff5e5')+glint(513,364,.76,'#d9eff7'),513,364,23):'')+
  tracks('M566 484q70 32 135 -13t49 -30M805 465l25 10','#8394b78c',2.2)+
  g(729,491,.68,el(-3,-8,4,11,'#a897b3')+el(4,-10,4,13,'#ba9ab2')+el(0,3,10,7,'#caba7f')+c(-8,4,3,'#f5e2c2'))+
  birds([[827,230,.9],[133,535,.81],[142,524,.68]])+sparkleField
);

save('02-first-blink','Бип и Сияна впервые мигают друг другу под большой елью',['#102b4b','#3c6387'], state =>
  moon(800,111,.86)+dust(818,131,.67,48)+hills('#335781','#7395b8')+
  Array.from({length:15},(_,i)=>fir(i*70,359+Math.sin(i*1.8)*35,.44+(i%5)*.16,'dark')).join('')+
  p('M0 395Q169 360 299 393T626 378Q838 351 960 424V560H0Z','url(#snow)')+
  fir(23,509,3.24,'dark')+fir(923,499,2.58,'dark')+
  p('M960 117Q758 219 644 218Q754 209 815 230Q741 239 696 261Q787 258 836 280Q898 274 960 262Z','#244559')+
  p('M960 119Q832 184 774 196Q803 204 824 202Q746 232 702 234Q748 245 786 229Q807 239 834 229Q892 210 960 195Z','#92aab7')+
  p('M771 217q2 27 4 34q4 -7 9 -35ZM814 223l5 25l7 -22Z','#a7c0c3')+
  glow(536,452,211,91)+glow(662,392,153,150)+glow(494,412,96,74)+dust(735,372,.86,67)+
  p('M526 445Q564 409 606 415Q647 432 697 415Q760 403 811 448Q737 490 609 474Z','#b8cbe5')+
  p('M548 446Q601 415 626 433Q640 445 686 439Q739 429 786 448Q648 469 548 446Z','#edf3f9')+
  car(365,474,2.02,'bip',{beam:!state.lowLight&&state.face!=='sleepy',number:state.age,angle:-5,face:state.face})+`<g opacity="${state.lowLight?.66:1}">${star(655,403,2.1)+dust(658,411,1.13,76)}</g>`+
  p('M600 445Q631 451 659 447L687 449Q703 447 719 453Q651 471 600 455Z','#e5eff9')+
  [ [524,411,.36],[566,431,.18],[619,397,.39],[696,382,.48],[712,420,.30],[674,342,.3] ].map(a=>glint(...a)).join('')+
  tracks('M401 522q-126 7 -184 -15','#8499bfaf',3)+tracks('M633 474q21 15 23 41','#8499bfaf',3)+
  p('M800 438q9 2 15 9l-21 5q0 -6 6 -14Z','#b1a6c9')+
  touch('wimmel',g(822,421,.72,el(-3,-8,5,15,'#957c99')+el(5,-10,5,15,'#957c99')+el(5,-10,2,10,'#dcacc1')+el(0,3,11,7,'#c1afc7')),822,415,17)+
  birds([[793,209,.68]])+sparkleField
);

save('15-barn','Тихий сарай у ярмарки, Бип и Капелька замечают мышку в сене',['#263b53','#7a5048'], state =>
  r(0,0,960,560,'url(#wood)')+
  p('M0 333L960 300V560H0Z','#835e50')+
  p('M0 391L960 338V560H0Z','#9c7463')+
  [56,153,251,348,444,542,640,739,853].map((x,i)=>line(`M${x} 0L${x+30-i*4} 387`,i%3===0?'#3d2e44':'#593c50',i%3===0?4:2)).join('')+
  [419,449,482,521].map((y,i)=>line(`M-20 ${y}Q410 ${y+3-i*4} 980 ${y-48+i*5}`,'#604453',3)).join('')+
  r(620,85,243,309,'#273744')+r(643,104,196,276,'#568092')+glow(749,289,110,122)+
  p('M642 327Q748 280 838 318V379H642Z','#afbdbb')+
  p('M654 225Q696 186 735 167Q774 203 818 226Q743 243 654 225Z','#b66c63')+
  p('M662 225Q704 210 735 168Q747 204 787 228Z','#e6bb82')+
  line('M675 231Q735 256 809 229','#55405e',2)+bulbs(676,231,11,13,15)+line('M735 170V323M685 238V322M783 238V322','#f5cdad',2)+el(735,326,85,13,'#916581')+
  car(716,316,.40,'van')+car(774,320,.35,'mom',{flip:true})+
  p('M647 108L719 127V361L647 391Z','#846457')+line('M665 115V381M694 121V369M648 291L716 264','#654258',3)+c(706,264,4,'#f1bd91')+
  p('M621 90L641 104V390L611 415Z','#392d44')+p('M836 102L861 85V397L836 384Z','#453347')+
  p('M0 0H960V31Q729 51 511 34Q350 20 0 49Z','#453144')+
  line('M234 18V109','#50364b',5)+glow(235,142,169,169)+p('M216 112Q235 91 254 112L269 132H201Z','#684456')+el(235,132,34,6,'#ffe2a1')+
  el(440,468,309,67,'#c3857527')+
  p('M0 507Q51 442 158 453Q184 416 269 450Q333 467 390 515Q349 558 0 560Z','#ac7656')+
  p('M0 509Q56 454 159 463Q186 431 271 457Q336 484 373 528Q248 555 0 540Z','#d8a367')+
  Array.from({length:62},(_,i)=>{const x=(i*59)%366,y=465+(i*27)%75;return line(`M${x-18} ${y+7}q10 -12 24 -13`,['#ffd38d','#96694c','#e3ae73'][i%3],1.6)}).join('')+
  touch('mouse',mouse(247,479,1.15),247,479,23)+p('M256 480l4 -4l2 4l-3 3Z','#f7d29c')+car(435,460,1.55,'bip',{number:state.age,flip:true,face:state.face})+car(591,445,1.39,'mom',{flip:true})+pup(550,501,1.04,-3)+
  r(66,235,89,7,'#58394d',2)+r(94,209,23,26,'#b47d66',5)+line('M115 216q14 -6 13 5q0 9 -13 8','#b47d66',3)+r(74,223,14,13,'#be8a76',1)+
  p('M0 530Q68 551 134 545Q246 536 330 560H0Z','#694a59')+
  Array.from({length:34},(_,i)=>c(654+(i*37)%181,130+(i*41)%243,i%3===0?1.3:.7,'#f7e7dd')).join('')
);

const tree = (x,y,s)=>g(x,y,s,
  el(0,5,155,21,'#3139524d')+r(-11,-45,22,55,'#685173',3)+
  p('M0 -384Q13 -332 68 -296L45 -294Q61 -266 99 -244L75 -241Q101 -195 124 -187L95 -183Q109 -144 141 -131L113 -125Q130 -89 159 -76L132 -69Q149 -39 175 -20Q84 11 0 -5Q-89 8 -164 -22Q-138 -42 -122 -77L-143 -85Q-119 -107 -108 -137L-127 -145Q-91 -169 -83 -201L-105 -204Q-73 -224 -64 -253L-84 -257Q-47 -283 -38 -308L-60 -309Q-15 -344 0 -384Z','url(#tree)')+
  p('M0 -383Q-3 -334 -26 -314L-9 -314Q-23 -285 -45 -269L-20 -269Q-37 -242 -59 -226L-32 -226Q-48 -199 -77 -181L-54 -179Q-72 -151 -95 -134L-68 -134Q-81 -111 -108 -94L-81 -88Q-91 -60 -124 -49L-89 -42L-116 -17L-56 -11L-24 -22Q-31 -42 -7 -56Q-24 -56 -29 -62Q-15 -88 -3 -96Q-15 -104 -13 -115Q6 -141 3 -154Q-13 -159 -3 -172Q13 -205 7 -215Q4 -229 15 -260Q6 -291 11 -318Z','#58a184')+
  p('M-5 -362Q7 -344 26 -327Q-2 -335 -41 -314Q-16 -338 -5 -362ZM-31 -293Q10 -293 40 -292L55 -281Q18 -276 1 -282Q-18 -273 -67 -263ZM-63 -233Q-15 -224 10 -235Q35 -238 75 -229L89 -216Q41 -214 9 -220Q-15 -207 -44 -215L-90 -206ZM-78 -175Q-38 -172 -7 -183Q33 -176 94 -171L112 -154Q78 -151 62 -158Q11 -149 -9 -158Q-44 -149 -65 -156L-109 -146ZM-109 -110Q-77 -103 -55 -113Q-20 -118 1 -107Q44 -111 65 -119Q94 -114 116 -102L143 -83Q110 -86 91 -91Q56 -78 33 -89Q9 -82 -15 -92Q-68 -92 -79 -85L-135 -85ZM-123 -61Q-99 -58 -76 -66Q-41 -62 -14 -58Q18 -68 55 -60Q100 -62 128 -59L154 -36Q127 -44 105 -41Q69 -30 41 -40Q11 -35 -10 -45Q-55 -38 -75 -47Q-107 -35 -146 -38Z','#badbd6')+
  [[-38,-308,8,12,13],[-61,-247,9,15,16],[-86,-186,12,16,17],[-108,-126,14,17,19],[-139,-66,18,16,22]].map(a=>bulbs(...a)).join('')+
  [[-26,-285],[41,-271],[-48,-205],[60,-218],[-38,-143],[72,-161],[-83,-115],[87,-96],[-108,-41],[48,-53],[109,-34],[-52,-39],[2,-88],[36,-324]].map(([x,y],i)=>line(`M${x} ${y-9}v7`,'#f1bf92',1.1)+c(x,y,4+i%3,['#e09eb4','#acdace','#fce2a2'][i%3])+glint(x-1,y-1,.16)).join('')
);
save('24-treetop','Сияна на макушке Большой ёлки, Бип на лестнице над Огоньковом',['#142e52','#6586aa'], state =>
  moon(165,96,1.05)+dust(181,113,.9,65)+glow(586,383,414,223)+el(482,243,314,113,'url(#pink)')+
  p('M0 325L55 251L120 288L219 185L284 280L329 254L385 333L462 257L551 345L672 269L740 302L852 197L960 295V560H0Z','#375b85')+
  p('M151 256L219 185L278 264L241 249L225 229L204 254L189 248ZM804 250L852 197L906 249L875 243L853 222L834 247Z','#7d9fc4')+
  p('M0 394Q116 344 243 365T523 359Q706 318 960 380V560H0Z','#9ab8d4')+
  p('M0 444Q148 393 286 429T571 429Q746 355 960 416V560H0Z','url(#snow)')+
  houseRow([[45,404,.83,'#906888','#64486d',1],[120,401,.90,'#c28a9f','#774f79',0],[208,411,.91,'#a882a1','#65557f',2],[291,405,.81,'#d298a4','#704f7d',0],[747,405,.58,'#ac879a','#614877',1],[799,414,.90,'#c28599','#754a72',0],[877,405,1.02,'#b489a3','#76547a',2],[945,446,1.03,'#99a0bf','#675a88',0]])+
  p('M0 481Q210 415 388 470T714 489Q852 468 960 469V560H0Z','#d1e1ef')+
  line('M-20 528Q189 444 340 502T687 520Q817 515 979 491','#a7c0d6',28)+
  [[52,466,.85],[239,458,.88],[329,455,.71],[706,480,.72],[759,447,.73],[913,492,.98]].map(a=>lamp(...a)).join('')+
  [[86,426,.39],[256,417,.28],[335,432,.43],[816,451,.50],[931,460,.70]].map(a=>fir(...a,'dark')).join('')+
  glow(561,414,248,115)+touch('tree',tree(562,471,.99),562,330)+
  [[443,469,.8],[488,482,1.1],[536,476,.5],[625,482,.8],[680,470,.62]].map(([x,y,s],i)=>
    el(x,y,21*s,3.2*s,['#f4ce9b73','#a7dcc7a6','#f0bd97a8','#eaa6a27a','#bdd5f48d'][i])
  ).join('')+
  (state.part===2 ? line('M341 456L516 130M360 464L535 137','#77655b',6)+
  Array.from({length:19},(_,i)=>line(`M${344+i*9.1} ${451-i*17}l18 8`,i%4===0?'#f0ca8e':'#bf9e86',4)).join('')+
  car(466,249,.73,'bip',{angle:-57,beam:state.face!=='sleepy',number:state.age,face:state.face}) : car(410+state.part*18,510,1.05,'bip',{beam:state.face!=='sleepy',number:state.age,face:state.face}))+
  star(562,88,1.91)+dust(580,87,1.6,120)+
  [[562,75,81],[513,41,28],[621,67,24],[568,143,17],[430,167,9],[646,120,12],[486,119,14],[704,225,16],[384,99,12],[273,152,16]].map(([x,y,s])=>glow(x,y,s,s)+glint(x,y,.23+s/80)).join('')+
  [[303,499,.96,'fire'],[449,525,.77,'mom'],[533,532,.63,'dad'],[629,530,.71,'van'],[731,494,.65,'truck'],[787,521,.73,'bus'],[170,509,.69,'gold'],[100,523,.56,'van'],[877,531,.64,'mom']].map(a=>car(...a,{beam:true})).join('')+
  pup(663,526,.49)+gifts(606,489,.61)+gifts(575,498,.50,'#a996c3')+gifts(533,484,.52,'#c4936f')+touch('wimmel',gifts(616,502,.41,'#8dada1'),616,491,15)+birds([[129,310,.65]])+sparkleField
);

save('birthday-cake','Солнечная парковка, праздничный торт и Пончик крадётся к шарику',['#8dbbd2','#f7d7a0'], state =>
  glow(817,112,171,171)+c(817,111,34,'#fff0ba')+
  p('M0 293Q151 205 276 239T530 250Q764 207 960 262V560H0Z','#a7caa3')+
  p('M0 329Q194 252 374 295T653 298Q805 237 960 284V560H0Z','#7db79d')+
  p('M0 332L960 322V560H0Z','url(#asphalt)')+
  p('M0 330L960 320V339L0 352Z','#e6cfb5')+
  line('M38 351Q258 334 580 340T946 336','#6c648c',3)+
  ['M77 364L43 550','M203 364L183 548','M347 364L338 542','M527 357L558 546','M675 354L739 544','M817 350L920 544'].map(d=>line(d,'#e9d6c6',3)).join('')+
  g(117,279,1.02,line('M0 31L4 -52','#966b65',10)+c(-24,-55,30,'#679c8a')+c(14,-54,36,'#82af91')+c(-9,-88,34,'#8cbba2')+c(11,-95,13,'#acd2ac'))+
  g(890,282,.76,line('M0 36L4 -58','#966b65',10)+c(-24,-55,35,'#679c8a')+c(14,-53,38,'#7aa98e')+c(0,-86,34,'#91ba9c'))+
  line('M-12 117Q466 278 979 75','#664d6d',2)+
  Array.from({length:19},(_,i)=>{const x=12+i*53,t=x/975;const y=117*(1-t)**2+2*278*(1-t)*t+75*t*t;return g(x,y,.95,p('M0 0H22L12 24Z',['#f4949f','#ffdb88','#8cd0be','#b9a1d6','#efaf85'][i%5]),(8-i)*2)}).join('')+
  [[114,208,.87,'#e89bad'],[86,252,.69,'#ffd28b'],[780,202,.88,'#c2a4e6'],[804,247,.84,'#f4a79f'],[847,201,1.04,'#ffca7e'],[882,222,.73,'#8bdbc5']].map(a=>balloon(...a)).join('')+
  car(185,419,1.31,'mom')+car(260,479,1.62,'bip',{number:state.age})+car(746,402,1.37,'dad',{flip:true})+car(878,384,.73,'van',{flip:true})+
  (state.part===1 ? touch('cake', el(516,514,163,22,'#473f643d')+
  p('M449 466Q488 435 588 460L616 485L591 512H447L425 486Z','#a36879')+
  p('M458 479L584 478L572 511H464Z','#bd8292')+
  el(520,466,100,23,'#f2dbcf')+line('M431 472Q506 497 607 473','#b1758b',2)+
  p('M457 405Q456 377 520 377Q580 377 583 405V454Q564 472 522 472Q472 472 457 453Z','url(#cake)')+
  el(520,405,63,21,'#ffeacb')+p('M458 411Q475 435 486 413Q508 431 521 413Q537 435 554 411Q566 428 582 412V402Q557 417 521 417Q477 417 457 402Z','#fff0de')+
  line('M462 442Q515 460 579 441','#d88b90',3)+line('M462 451Q519 470 579 451','#f5dcbf',3)+
  Array.from({length:state.age},(_,i)=>{const step=Math.min(19,90/Math.max(1,state.age-1)), middle=(state.age-1)/2;const x=520+(i-middle)*step-3,y=381+Math.abs(i-middle)*3;return r(x,y-22,7,22,['#ec929b','#8cc2ac','#ae99ca','#e8ad7b','#8cc2ac'][i%5],2)+line(`M${x+1} ${y-16}l5 -3m-5 11l5 -3`,'#fff0d5',1.25)+`<g class="gallery-flame">${glow(x+3,y-29,14,18)}${p(`M${x+3} ${y-23}q-7 -4 0 -14q8 9 0 14Z`,'#ffc370')}</g>`}).join(''),520,431,45) : '')+
  pup(676,486,1.1)+balloon(709,442,.91,'#f0b7ca')+
  touch('gift',gifts(352,526,.61,'#e19a9c'),352,510,19)+touch('gift',gifts(395,521,.44,'#9cbdad'),395,506,15)+touch('gift',gifts(804,493,.52,'#b6a1cd'),804,481,16)+
  (state.part>=2?car(482,428,.72,'fire')+car(628,412,.65,'gold',{flip:true}):'')+
  Array.from({length:55},(_,i)=>g(25+(i*57)%912,307+(i*41)%235,.68,p('M0 0l5 2l-1 4l-5 -2Z',['#f6cb85','#f4b6af','#b7dabf','#d9bfec'][i%4]),i*47)).join('')+
  birds([[116,307,.77],[817,322,.78]])
);

const svgNS = 'http://www.w3.org/2000/svg';
const namespaced = value => value.replace(/(\sid="|url\(#)([A-Za-z][-\w]*)/g, '$1gallery-$2');

function shot(name, state = {}) {
  const plate = plates.get(name);
  const picture = r(0,0,960,560,'url(#sky-'+name+')') + plate.recipe({part:0,age:4,...state}) + tex;
  return `<g class="gallery-picture" data-plate="${name}"><title>${plate.title}</title>${namespaced(picture)}</g>`;
}

function page(chapter, part, cfg) {
  let name, find;
  if (chapter === 2 && (part === 1 || part === 2)) {
    name = '02-first-blink';
    find = part === 2 ? { id:'wimmel', text:'Найди заячьи уши за сугробом' } : null;
  } else if (chapter === 5) {
    name = '05-traffic';
    find = { id:'wimmel', text:'Найди варежку в снегу' };
  } else if (chapter === 15 && cfg.set === 'barn') {
    name = '15-barn';
  } else if (chapter === 24 && part >= 2) {
    name = '24-treetop';
    find = { id:'wimmel', text:'Найди подарок с зелёной лентой' };
  } else if (chapter === 'bday') {
    name = 'birthday-cake';
  }
  if (!name) return null;
  return { name, find, part, age:ageNumber(cfg.cast?.bip?.num ?? window.BIP_NUM), lowLight:chapter===2 && part===1 };
}

function reader(plate) {
  return `<g transform="scale(1.25)">${shot(plate.name,plate)}</g>`;
}

function actor(id, o) {
  if (id === 'puppy') return namespaced(paintPup(0,0,1.2) +
    (o.peek?p('M-37 4Q-30-14-12-13Q20-21 42 5Z','url(#snow)'):''));
  const model = models[id];
  if (!model) return null;
  const scale = {papa:2.32,fara:2.14,bip:2.03,ryzhik:2.05,mayak:2.22,bus:2.03,truck:2.12,toycar:1.03}[id];
  const body = paintCar(0,-15,scale,model,{beam:o.beams,face:o.face || 'happy',number:id==='bip'?ageNumber(o.num ?? window.BIP_NUM):''});
  return namespaced(body);
}

function animateItem(target, frames, duration, reduced, fill = 'none') {
  if (reduced) return;
  const item = target.querySelector('.gallery-motion');
  if (!item?.animate) return;
  item.getAnimations?.().forEach(animation => animation.cancel());
  item.animate(frames,{duration,easing:'ease-out',fill});
}

function interact(target, {sound, sparkle, bubble, x, y, reduced, plate}) {
  const id = target.dataset.gallery;
  if (id === 'cake') {
    const out = target.classList.toggle('candles-out');
    out ? sound.whoosh() : sound.ping();
    sparkle(x,y-35,8);
  } else if (id === 'flake' || id === 'balloon') {
    sound.whoosh();
    animateItem(target,[{transform:'translateY(0)'},{transform:'translate(10px,-95px)',opacity:0}],
      660,reduced);
    sparkle(x,y,4);
  } else if (id === 'tree') {
    target.classList.toggle('gallery-twinkle');
    sparkle(x,y,9);
    sound.sparkle();
  } else if (id === 'iskorka') {
    sound.ping();
    sparkle(x,y,10);
    if (plate.name !== '24-treetop') animateItem(target,[{transform:'translateY(0)'},{transform:'translateY(-22px)'},{transform:'translateY(0)'}],760,reduced);
  } else if (id === 'truck' && plate.part === 3) {
    const moving = target.classList.toggle('rolling');
    animateItem(target,[{transform:moving?'translate(0,0)':'translate(44px,-10px)'},{transform:moving?'translate(44px,-10px)':'translate(0,0)'}],650,reduced,'both');
    sound.bigHonk();
  } else if (id === 'bip' && (plate.name === '02-first-blink' || plate.name === '05-traffic')) {
    animateItem(target,[{filter:'brightness(1)'},{filter:'brightness(1.4)'},{filter:'brightness(1)'},{filter:'brightness(1.4)'},{filter:'brightness(1)'}],680,reduced);
    (plate.name === '05-traffic' && plate.part === 1) ? sound.bigHonk() : sound.ping();
    sparkle(x,y,6);
  } else if (id === 'mouse' || id === 'puppy' || id === 'bird') {
    id==='puppy' ? sound.bark() : sound.tone(1568,0,.12,'sine',.08);
    animateItem(target,[{transform:'translateY(0)'},{transform:'translateY(-10px)'},{transform:'translateY(0)'}],410,reduced);
    if (id === 'mouse') bubble(x,y,'Пи!');
  } else if (id === 'gift' || id === 'wimmel') {
    sound.sparkle();
    sparkle(x,y,12);
    if (id==='gift') {
      const opening = target.classList.toggle('gift-open');
      target.querySelector('.gallery-surprise')?.remove();
      if (opening) {
        const surprise = document.createElementNS(svgNS,'g');
        surprise.setAttribute('class','gallery-surprise');
        const x2=+target.dataset.x, y2=+target.dataset.y;
        surprise.innerHTML=namespaced(paintStar(x2,y2-32,.45,false));
        target.append(surprise);
      }
    }
  } else if (id in models) {
    id==='mayak' ? sound.siren() : id==='papa' ? sound.bigHonk() : sound.honk();
    animateItem(target,[{transform:'translateY(0)'},{transform:'translateY(-6px)'},{transform:'translateY(0)'}],330,reduced);
  } else if (id === 'house') {
    target.classList.toggle('windows-out');
    sound.click();
  }
}

const buildingNames = {
  55:'Игрушки',130:'Гараж Бипа',211:'Почта',324:'Цветы',402:'Пекарня',516:'Кафе',607:'Тёплый бак',785:'Мастерская',
  878:'Школа',921:'Часы',779:'Пожарная часть',701:'Почта',824:'Гараж',125:'Пекарня',230:'Башня',53:'Магазин',
};
const roadSignal = (x,y,track) => `<g class="gallery-signal" data-gallery="light" data-x="${x}" data-y="${y}" data-track="${track}" data-light="green">
  ${c(x,y-20,13,'transparent')}${r(x-1,y-26,2,26,'#3d536a',1)}${r(x-4,y-30,8,15,'#34465f',3)}
  ${['#f39a95','#ffcd7e','#91d7aa'].map((color,i)=>el(x,y-27+i*4,1.38,1.38,color)).join('')}
</g>`;

function mountCity(el, hooks, sound) {
  el.innerHTML = `<svg class="city gallery-city" xmlns="${svgNS}" viewBox="0 0 960 560" preserveAspectRatio="xMidYMid meet" aria-label="Снежный город Бипа">
    <defs><clipPath id="city-cover-frame"><rect width="960" height="560"/></clipPath></defs>
    <g clip-path="url(#city-cover-frame)">${shot('01-city')}${roadSignal(385,354,0)}${roadSignal(637,432,2)}
      <g class="city-fx" pointer-events="none"></g></g>
  </svg>`;
  const svg=el.querySelector('svg'), fx=svg.querySelector('.city-fx');
  const routes = [...svg.querySelectorAll('[data-route]')].map(path => ({
    path, length:path.getTotalLength(),
  }));
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let night=false, raf=0, clock=0, visible=false;
  const cars = new Map();
  const keys = [...svg.querySelectorAll('[data-gallery]')].filter(node => node.dataset.gallery in models);
  function nearest(x,y, track = null) {
    let distance=Infinity, choice;
    routes.forEach((route,index)=>{
      if (track !== null && index !== track) return;
      for (let i=0;i<=100;i++) {
        const along=route.length*i/100, p=route.path.getPointAtLength(along);
        const d=(p.x-x)**2+(p.y-y)**2;
        if (d<distance) { distance=d; choice={index,along,offsetX:x-p.x,offsetY:y-p.y,x,y}; }
      }
    });
    return choice;
  }
  for (const node of keys) {
    cars.set(node,{...nearest(+node.dataset.x,+node.dataset.y),go:false,node:node.querySelector('.gallery-motion'),direction:1});
  }
  const signals = [...svg.querySelectorAll('[data-track]')].map(node => {
    const track = +node.dataset.track;
    return { node, track, along:nearest(+node.dataset.x,+node.dataset.y,track).along };
  });
  function crossed(p, next, mark) {
    return (p <= mark && next >= mark) || (p >= mark && next <= mark);
  }
  function frame(time) {
    raf=0;
    if (!visible) return;
    const dt=clock ? Math.min((time-clock)/1000,.05) : 0;
    clock=time;
    let moving=false;
    for (const car of cars.values()) {
      if (!car.go) continue;
      moving=true;
      const route=routes[car.index];
      const next=car.along+car.direction*38*dt;
      let blocked=false;
      for (const signal of signals) {
        if (signal.track !== car.index || signal.node.dataset.light==='green') continue;
        if (crossed(car.along,next,signal.along)) { blocked=true; break; }
      }
      if (blocked) continue;
      if (next<0 || next>route.length) car.direction *= -1;
      car.along=Math.max(0,Math.min(route.length,next));
      const p=route.path.getPointAtLength(car.along);
      const q=route.path.getPointAtLength(Math.min(route.length,car.along+2));
      const angle=Math.atan2(q.y-p.y,q.x-p.x)*180/Math.PI;
      car.node.setAttribute('transform',`translate(${p.x+car.offsetX} ${p.y+car.offsetY}) rotate(${angle}) scale(${car.direction} 1) translate(${-car.x} ${-car.y})`);
    }
    if (moving) raf=requestAnimationFrame(frame);
    else clock=0;
  }
  function start() { visible=true; if (!reduced && !raf && [...cars.values()].some(car=>car.go)) raf=requestAnimationFrame(frame); }
  function stop() { visible=false; cancelAnimationFrame(raf); raf=0; clock=0; }
  function toggleNight() { night=!night; svg.classList.toggle('night',night); hooks.onNight?.(night); }
  function bubble(x,y,text) {
    const w=Math.max(60,text.length*7.5+25), left=Math.max(7,Math.min(953-w,x-w/2)), top=Math.max(14,y-44);
    const label=document.createElementNS(svgNS,'g');
    label.innerHTML=`<rect x="${left}" y="${top}" width="${w}" height="28" rx="13" fill="#fff2d6"/><text x="${left+w/2}" y="${top+19}" text-anchor="middle" font-size="14" font-weight="700" fill="#203c56">${text}</text>`;
    fx.replaceChildren(label);
    setTimeout(()=>label.remove(),1600);
  }
  const shortNames={bip:'Би-би! Я Бип!',fara:'Капелька',papa:'Буран',ryzhik:'Тыковка',mayak:'Динь-Дон',bus:'Автобус',truck:'Грузовик'};
  svg.addEventListener('click',evt=>{
    const node=evt.target.closest('[data-gallery]');
    if (!node) return;
    const {gallery:id}=node.dataset;
    const x=+node.dataset.x, y=+node.dataset.y;
    if (id==='sun') { toggleNight(); sound.sparkle(); return; }
    if (id==='tree') { sound.sparkle(); hooks.onTree?.(); return; }
    if (id==='house') {
      node.classList.toggle('windows-out');
      bubble(x,y,buildingNames[x] || 'Дом с огоньками');
      sound.click();
      return;
    }
    if (id==='light') {
      const order=['green','yellow','red'];
      const next=order[(order.indexOf(node.dataset.light)+1)%order.length];
      node.dataset.light=next;
      sound.click();
      bubble(x,y-29,{green:'Можно ехать',yellow:'Подожди',red:'Стоп'}[next]);
      return;
    }
    const car=cars.get(node);
    if (car) {
      car.go=!car.go;
      bubble(x,y,car.go?shortNames[id] || 'Поехали!':'Стоп!');
      (id==='papa'||id==='truck') ? sound.bigHonk() : sound.honk();
      start();
    } else if (id==='puppy') {
      bubble(x,y,'Пончик!');
      sound.bark();
      animateItem(node,[{transform:'translateY(0)'},{transform:'translateY(-9px)'},{transform:'translateY(0)'}],400,reduced);
    } else {
      sound.tone(1568,0,.12,'sine',.08);
      animateItem(node,[{transform:'translateY(0)'},{transform:'translateY(-14px)'},{transform:'translateY(0)'}],600,reduced);
    }
  });
  return { start, stop, toggleNight };
}

function mountDefs(container) {
  container.insertAdjacentHTML('afterbegin',namespaced(defs()));
}
window.BipGallery = { mountDefs, mountCity, page, reader, actor, interact };
})();
