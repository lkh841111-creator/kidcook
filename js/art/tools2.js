// 씻기·반죽·섞기·갈기·따르기에 쓰는 도구
import {INK,CREAM,WHITE,C,P,El,R,G,A,limb,wob,uid,n1} from './base.js';
import {dough,topping,whole} from './food.js';
const clamp=v=>Math.max(0,Math.min(1,+v||0));
/** 두 색 섞기 */
export const mix2=(a,b,t)=>'#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-t)+parseInt(b.slice(i,i+2),16)*t).toString(16).padStart(2,'0')).join('');
const light=(c,t=.35)=>mix2(c,'#FFFFFF',t),dark=(c,t=.16)=>mix2(c,'#3A2540',t);

/** 물이 담긴 개수대(위에서 봄). t 0 흙탕물 → 1 맑은 물 */
export function sink(t=1){
  t=clamp(t); const w=mix2('#C2B193','#8CD4EC',t),l=light(w,.45),d=dark(w,.13),id=uid('sk');
  let o=R(-198,-186,396,388,84,'#8FB0BF',INK,9)+R(-198,-198,396,388,84,'#E6F1F4',INK,9)+P('M-176,-118 Q-172,-176 -112,-178 L40,-178','none',WHITE,11)+R(-162,-150,324,306,60,'#A9C4D0',INK,7);
  o+=`<clipPath id="${id}"><path d="M-102,-146H102A56,56 0 0 1 158,-90V92A56,56 0 0 1 102,152H-102A56,56 0 0 1 -158,92V-90A56,56 0 0 1 -102,-146Z"/></clipPath><g clip-path="url(#${id})">`+R(-162,-130,324,300,54,d)+R(-154,-118,308,268,56,w)+El(0,24,120,92,light(w,.16),null);
  o+=A('a-ripple',P('M-120,-40 q20,-16 40,0 t40,0 M30,-74 q18,-14 36,0 t36,0 M-96,104 q20,-16 40,0 t40,0 M40,82 q18,-14 36,0 t36,0','none',l,9))+(t<.75?[[-70,40,26,12],[60,-20,30,13],[10,100,22,9]].map(([x,y,a,b])=>El(x,y,a,b,'#A08A66',null,0,`fill-opacity="${n1((.75-t)*.6)}"`)).join(''):P('M-110,-84 l0,18 m-9,-9 l18,0 M104,36 l0,16 m-8,-8 l16,0','none',WHITE,6))+'</g>';
  // 수도꼭지: 위쪽 테두리 가운데에서 물 위로
  o+=El(-86,-172,22,17,C.coral,INK,6)+El(-86,-175,8,5,'#FFA58C',null)+El(86,-172,22,17,C.well,INK,6)+El(86,-175,8,5,'#B6D0EE',null);
  return o+P('M0,-188 L0,-122','none',INK,50)+P('M0,-188 L0,-124','none','#C9DCE5',36)+P('M-9,-186 L-9,-128','none',WHITE,8)+El(0,-108,24,15,'#A9C4D0',INK,7)+El(0,-106,13,7,light(w,.3),null);
}
/** 통째 재료 위에 겹치는 흙. 3 많음 → 0 없음 */
export function dirt(n=3){
  const D=[[-26,-16,1.1,-12],[24,20,1.05,20],[18,-30,.7,40],[-22,26,.75,-30],[2,0,.6,0]],k=[0,1,3,5][Math.max(0,Math.min(3,n|0))];
  return k?A('a-dirt',D.slice(0,k).map(([x,y,s,r])=>G(P('M-17,2 C-20,-9 -8,-13 0,-11 C8,-16 19,-8 17,1 C18,10 8,13 1,10 C-6,15 -15,11 -17,2 Z','#7A4E33','#5A3724',3.5)+El(-5,-3,5,3.2,'#A8764F',null)+El(21,9,3,2.6,'#85583A',null),x,y,s,r)).join('')):'';
}
/** 비눗방울(중심 0,0) */
export const bubble=(r=30)=>A('a-bubble',El(0,0,n1(r),n1(r),'#EAF8FC','#7FB6CC',Math.max(2,n1(r*.1)),'fill-opacity=".72"')+P(`M${n1(-r*.6)},${n1(-r*.14)} Q${n1(-r*.56)},${n1(-r*.5)} ${n1(-r*.2)},${n1(-r*.62)}`,'none',WHITE,n1(r*.17))+El(n1(r*.38),n1(r*.42),n1(r*.14),n1(r*.1),'#F9C9D5',null));
/** 고무 오리 */
export const duck=()=>A('a-duck',El(0,40,48,9,'#5FAFC9',null,0,'fill-opacity=".35"')+P('M-40,6 C-52,0 -56,-8 -56,-14 C-46,-14 -34,-10 -26,-2 C-16,2 -4,2 2,-2 C-12,-14 -10,-50 20,-50 C48,-50 52,-18 36,-4 C50,6 48,42 4,42 C-30,42 -44,26 -40,6 Z','#FFD54A',INK,6)+P('M-34,24 C-20,40 28,42 40,16 C40,32 26,38 4,38 C-16,38 -30,32 -34,24 Z','#F0AE2A',null)+P('M44,-28 C54,-32 62,-26 58,-20 C54,-14 46,-14 40,-16 Z',C.coral,INK,5)+A('a-eyes a-blink',El(26,-30,4.6,6,INK,null)+El(27.8,-32.5,1.8,2.1,'#fff',null))+El(19,-18,6,4,C.cheek,null)+P('M-20,12 C-14,26 8,28 14,12','none','#D08E1C',5)+P('M4,-34 Q8,-42 16,-43','none','#FFF0B4',5));

/** 반죽 덩어리. 0 동그란 공 → 5 납작한 도우 */
export function doughBall(n=0){
  n=Math.max(0,Math.min(5,n)); if(n>=5) return dough();
  const r=[112,130,147,164,180][n|0],k=(5-n)/5;
  let o=P(wob(r,1+n,.008+.004*(n%2)),C.crust,INK,9)+`<g transform="translate(${n1(-6*k)} ${n1(-12*k)})">${P(wob(r*(.84+.03*n),2+n,.012),C.dough,null)}</g>`;
  if(k>.3) o+=P(`M${n1(-r*.62)},${n1(-r*.2)} Q${n1(-r*.56)},${n1(-r*.62)} ${n1(-r*.12)},${n1(-r*.7)}`,'none','#FFF6DC',n1(16*k));
  // 눌린 손자국
  o+=[[-.3,.1],[.28,-.24],[.3,.34],[-.24,-.36],[0,.52]].slice(0,n).map(([x,y])=>El(n1(x*r),n1(y*r),20,14,'#F2D295',null)+El(n1(x*r),n1(y*r+3),14,9,'#F8DFAC',null)).join('');
  if(!n) o+=P('M34,46 C64,36 72,8 58,-10','none','#EBC988',8);
  return A('a-dough',o);
}
/** 밀대 */
export const pin=()=>A('a-pin',R(-166,-13,60,26,13,C.coral,INK,7)+R(106,-13,60,26,13,C.coral,INK,7)+P('M-152,-5 L-126,-5 M128,-5 L150,-5','none','#FFA58C',5)+R(-112,-32,224,64,24,C.wood,INK,8)+P('M-88,18 L92,18','none',C.woodD,11)+P('M-88,-15 L60,-15','none','#F6CF9A',9));

// ---------------------------------------------------------------- 반죽 그릇
const spiral=(r0,r1,turn,a0)=>{let d='';for(let i=0;i<=26;i++){const k=i/26,a=a0+k*turn*2*Math.PI,r=r0+(r1-r0)*k;d+=(i?'L':'M')+n1(r*Math.cos(a))+','+n1(r*Math.sin(a));}return d;};
/** 위에서 본 반죽 그릇. items: 지금까지 넣은 재료 */
export function mixBowl({t=0,color='#FFE3A0',items=[]}={}){
  t=clamp(t); const ids=items.map(i=>i.id??i),has=i=>ids.includes(i),id=uid('mb');
  let o=El(0,10,200,194,'#3E6FA8',INK,9)+El(0,0,200,194,'#8DB8E6',INK,9)+P('M-176,-50 Q-150,-140 -62,-168','none','#CFE3F7',13)+El(0,4,166,160,'#DCE9F2',INK,7)+El(0,12,152,144,'#EEF5F8',null);
  if(!ids.length&&!t) return o;
  const base=mix2('#FFF9EC',color,Math.min(1,t*1.15)),oth=ids.filter(i=>!['egg','milk','flour'].includes(i));
  let inn='';
  // 반죽이 밑에서 번져 나오고 재료는 또렷한 채로 작아지며 가운데로 감겨 들어간다
  if(t>0) inn+=P(wob(92+66*Math.min(1,t*1.5),4,.014),base,t<.66?mix2('#E9C98A',base,t):null,6);
  if(t>0) inn+=A('a-swirl',(t<.95?P(spiral(20,60+84*Math.min(1,t*1.4),1.5,.4),'none',mix2('#FFFFFF',base,Math.max(0,t-.45)*1.2),n1(20-9*t))+P(spiral(28,54+80*Math.min(1,t*1.4),1.4,3.5),'none',mix2('#FFB81F',base,Math.max(0,t-.3)*1.15),n1(17-8*t)):P(spiral(14,122,1.7,.4),'none',light(color,.5),9))+El(0,0,154,154,'none',null));
  const k=Math.max(0,1-t/.72),mv=.5+.5*k,ang=Math.round(t*150);
  if(k>.1){
    let a='';const S=v=>v*(.35+.65*k);
    if(has('milk')&&t<.45) a+=G(P('M-70,30 C-96,-10 -60,-74 -6,-66 C52,-80 98,-34 84,14 C96,62 20,92 -18,74 C-44,84 -66,62 -70,30 Z','#FFFFFF','#9DBDD4',6)+P('M-44,2 Q-40,-34 -8,-40','none','#E3EEF6',9),-18*mv,42*mv,S(1.12),-ang);
    if(has('flour')) a+=G(P('M-74,26 C-86,0 -62,-14 -54,-32 C-40,-62 8,-66 24,-40 C54,-42 66,-10 82,6 C92,34 52,48 0,46 C-40,48 -68,44 -74,26 Z','#FFF3DA','#D9B87C',6)+P('M-40,-8 Q-24,-34 2,-38 M20,4 Q34,-6 46,0','none','#FFFFFF',10)+P('M-56,28 Q0,42 62,24','none','#F2DDB2',9),-36*mv,-62*mv,S(1.02),-ang);
    if(has('egg')) a+=[[58,-34,1],[66,58,.94]].map(([x,y,s])=>G((t<.4?P('M-46,6 C-54,-24 -24,-46 4,-42 C38,-48 56,-14 46,12 C40,42 -36,46 -46,6 Z','#FFFDF4','#D9D0B4',5):'')+El(2,0,25,24,'#FFC02E','#DE8F16',5)+El(-6,-8,7,5.5,'#FFF0B4',null),x*mv,y*mv,S(s),-ang)).join('');
    a+=oth.map((i,j)=>G(whole(i),[-50,54,0][j%3]*mv,[40,30,-50][j%3]*mv,S(.9),-ang)).join('');
    inn+=`<g transform="rotate(${ang})">${a}</g>`;
  }
  return o+`<clipPath id="${id}"><ellipse cx="0" cy="4" rx="162" ry="156"/></clipPath><g clip-path="url(#${id})">${inn}</g>`+(t>=.95?P('M-112,-62 Q-82,-106 -36,-116','none',light(color,.7),10):'')+El(0,4,166,160,'none',INK,7);
}
/** 거품기. 끝이 0,0, 손잡이는 오른쪽 위 */
export const whisk=()=>A('a-whisk',G(P('M0,-96 C-58,-66 -52,8 0,10 C52,8 58,-66 0,-96','none',INK,13)+P('M0,-96 C-24,-60 -22,4 0,10 C22,4 24,-60 0,-96','none',INK,13)+P('M0,-96 C-58,-66 -52,8 0,10 C52,8 58,-66 0,-96','none','#D5E3EA',6)+P('M0,-96 C-24,-60 -22,4 0,10 C22,4 24,-60 0,-96','none','#D5E3EA',6)+R(-16,-118,32,30,9,'#A9C4D0',INK,7)+R(-17,-246,34,134,17,C.teal,INK,8)+P('M-5,-232 L-5,-150','none','#5FB6B6',7),0,0,1,40));

// ---------------------------------------------------------------- 믹서
/** 정면에서 본 믹서. 단추 가운데는 (0,146), 반지름 34 */
export function blender({level=0,color='#F0566B',items=[],on=false}={}){
  level=clamp(level); const id=uid('bl'),ids=items.map(i=>i.id??i),top=-128,bot=64,y=n1(bot-(bot-top-12)*level),l=light(color,.4),d=dark(color,.12);
  const JAR='M-106,-136 L106,-136 L82,72 L-82,72 Z';
  let o=El(0,192,122,13,'#3A2540',null,0,'fill-opacity=".13"');
  o+=P('M96,-106 C172,-112 168,18 86,18','none',INK,33)+P('M96,-106 C172,-112 168,18 86,18','none','#8DB8E6',19)+P('M112,-96 C142,-94 148,-62 142,-38','none','#CFE3F7',5);
  o+=P(JAR,'#E4F3F8',INK,9)+`<clipPath id="${id}"><path d="M-101,-132 L101,-132 L78,68 L-78,68 Z"/></clipPath><g clip-path="url(#${id})">`;
  const spots=[[-44,34,-14],[40,36,12],[0,26,4],[-34,-22,18],[38,-20,-16],[0,-62,6]];
  const pieces=()=>ids.slice(0,6).map((i,k)=>{const[x,yy,r]=spots[k];return G(whole(i),x,yy-4,level>0?.5:.66,r)}).join('');
  if(level>0){
    o+=A('a-juice',P(`M-130,${y} Q-96,${n1(y-(on?18:9))} -62,${y} T6,${y} T74,${y} T142,${y} V90 H-130 Z`,color,null)+P(`M-130,${y} Q-96,${n1(y-(on?18:9))} -62,${y} T6,${y} T74,${y} T142,${y}`,'none',l,8)+P('M40,20 L62,20 L54,62 L34,62 Z',d,null,0,'fill-opacity=".5"')+(on?P('M-52,38 C-30,12 30,12 50,36 M-38,6 C-20,-12 22,-12 36,4 M-26,-22 C-12,-34 14,-34 26,-24','none',l,8):[[-44,16,7],[-22,38,5],[28,8,6],[10,42,4]].map(([x,yy,r])=>yy>y+12?El(x,yy,r,r,l,null):'').join('')));
  }
  if(ids.length) o+=A('a-pieces',pieces());
  o+=A('a-blade',P('M-30,62 L0,50 L30,62 M0,50 L0,70','none','#7F9BAA',8))+'</g>'+P('M-82,-112 L-70,-10','none',WHITE,11,'opacity=".8"')+P('M62,-92 L84,-92 M66,-58 L80,-58 M62,-24 L77,-24','none','#9CC0CE',6)+P(JAR,'none',INK,9);
  // 뚜껑
  o+=A('a-lid',R(-44,-184,88,34,13,C.coral,INK,8)+R(-116,-162,232,34,14,C.coral,INK,9)+P('M-98,-152 L44,-152','none','#FFA58C',7));
  // 몸통
  o+=P('M-88,70 L88,70 C104,96 118,140 118,178 Q118,194 102,194 L-102,194 Q-118,194 -118,178 C-118,140 -104,96 -88,70 Z',C.teal,INK,9)+P('M-110,168 L110,168 Q114,190 100,190 L-100,190 Q-114,190 -110,168 Z',C.tealD,null)+P('M-90,96 Q-102,124 -104,148','none','#5FB6B6',8)+R(-92,66,184,20,8,'#C9DCE5',INK,7);
  o+=A('a-button',El(0,142,39,39,C.tealD,null)+El(0,142,35,35,on?'#F2A01E':INK,null)+El(0,on?139:136,33,33,C.sun,INK,7)+P('M-20,128 Q-14,116 -2,114','none','#FFF0B4',6)+`<g transform="translate(0 ${on?139:136})">${P('M11,-11 A15,15 0 1 0 14,7','none',INK,6.5)+P('M4,-13 L15,-9 L15,-21 Z',INK,INK,3)}</g>`);
  return A('a-blender',o);
}
// ---------------------------------------------------------------- 주전자와 컵
/** 주스 주전자. 주둥이는 왼쪽 위 */
export function jug({level=1,color='#F0566B'}={}){
  level=clamp(level); const id=uid('jg'),y=n1(96-158*level),l=light(color,.4);
  const J='M-64,-84 C-76,-92 -92,-96 -94,-106 C-76,-112 -50,-106 -40,-102 L60,-102 C52,-62 62,-36 68,0 C76,50 66,104 52,106 L-46,106 C-62,104 -72,50 -64,0 C-60,-30 -54,-60 -64,-84 Z';
  return A('a-jug',P('M58,-76 C112,-84 112,38 66,36','none',INK,28)+P('M58,-76 C112,-84 112,38 66,36','none',C.mustard,14)+P(J,'#E4F3F8',INK,8)+`<clipPath id="${id}"><path d="${J}"/></clipPath><g clip-path="url(#${id})">`
    +(level>0?A('a-juice',P(`M-100,${y} Q-76,${n1(y-8)} -50,${y} T0,${y} T50,${y} T100,${y} V120 H-100 Z`,color,null)+P(`M-100,${y} Q-76,${n1(y-8)} -50,${y} T0,${y} T50,${y} T100,${y}`,'none',l,7)+P('M36,30 Q46,66 34,92','none',dark(color,.1),10)):'')+'</g>'+P('M-46,-52 C-52,-20 -54,10 -50,42','none',WHITE,10,'opacity=".85"')+P(J,'none',INK,8)+P('M-34,-102 L54,-102','none','#FFFFFF',3));
}
const GLASS='M42,46 L158,46 L144,174 Q142,188 128,188 L72,188 Q58,188 56,174 Z';
/** 주스 컵 0 0 200 200 */
export function cup({level=0,color='#F0566B',garnish=null,straw=false}={}){
  level=clamp(level); const id=uid('cp'),y=n1(182-122*level),l=light(color,.42),sw=straw?P('M84,168 L70,18 L44,4','none',INK,19)+P('M84,168 L70,18 L44,4','none',WHITE,9)+P('M83,150 L82,136 M80,118 L79,104 M77,86 L76,72 M74,54 L73,40 M70,20 L70,18','none',C.coral,9):'';
  let o=El(100,189,50,7,'#3A2540',null,0,'fill-opacity=".15"')+P(GLASS,'#EAF6FA',null)+(straw?`<g>${sw}</g>`:'')+`<clipPath id="${id}"><path d="${GLASS}"/></clipPath><g clip-path="url(#${id})">`;
  if(level>0) o+=A('a-juice',P(`M20,${y} Q40,${n1(y-7)} 60,${y} T100,${y} T140,${y} T180,${y} V196 H20 Z`,color,null,0,straw?'fill-opacity=".93"':'')+P(`M20,${y} Q40,${n1(y-7)} 60,${y} T100,${y} T140,${y} T180,${y}`,'none',l,7)+P(`M136,${n1(Math.min(170,y+18))} L130,176`,'none',dark(color,.12),9)+[[74,160,5],[104,172,4],[116,146,5]].map(([a,b,r])=>b>y+12?El(a,b,r,r,l,null):'').join(''));
  o+='</g>'+P('M60,64 L68,140','none',WHITE,10,'opacity=".85"')+P(GLASS,'none',INK,7)+P('M44,46 L156,46','none',INK,11)+P('M46,46 L154,46','none',WHITE,4);
  return A('a-cup',o+(garnish?A('a-garnish',G(topping(garnish),148,44,.56,12)):''));
}
