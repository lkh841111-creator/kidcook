// 피자·토핑·썰기 재료·접시. 피자 좌표계: 중심 0,0, 반지름 200, 소스 165.
import {INK,CREAM,WHITE,C,P,El,R,G,A,limb,smooth,wob,uid} from './base.js';
import {TOP2,BIG_IDS,top2,prep2,sil2,whole2} from './produce.js';

function pep(k=1,n=32,L=[57,47,52,44],V=39){
  return smooth(Array.from({length:n},(_,i)=>{const t=2*Math.PI*i/n,q=Math.floor(t/(Math.PI/2)+1e-9)%4,f=Math.sin(2*t)**2,r=(V+(L[q]-V)*f**.7)*k;return[r*Math.cos(t)*1.06,r*Math.sin(t)*.97]}));
}
const PAPO=pep(1,16),PAPI=pep(.52,16,[56,48,53,46],32),PAP=PAPO+PAPI,PAPM=pep(.78,16);
const PEP='M0,-26 C8,-38 26,-36 34,-30 C50,-30 56,-12 50,8 C46,26 42,38 34,48 C28,56 18,55 13,48 C8,56 -8,56 -13,48 C-18,55 -28,56 -34,48 C-42,38 -46,26 -50,8 C-56,-12 -50,-30 -34,-30 C-26,-36 -8,-38 0,-26 Z';
const PEPL='M-15,-20 C-24,2 -22,24 -14,40 M15,-20 C24,2 22,24 14,40';
const STEM='M-18,-30 C-10,-36 -8,-44 -8,-52 C-8,-60 0,-64 12,-62 C16,-61 16,-54 12,-53 C6,-52 7,-44 8,-40 C10,-35 14,-32 20,-30 C10,-22 -8,-22 -18,-30 Z';
const MELT='M-61,20 C-66,2 -44,-8 -26,-24 C-8,-44 36,-62 54,-42 C67,-26 58,0 63,18 C66,33 58,41 47,42 C41,43 39,48 38,58 C37,71 20,71 19,58 C18,49 11,45 2,45 C-8,45 -12,51 -24,52 C-38,53 -42,43 -50,39 C-58,35 -60,28 -61,20 Z';
const MUSH='M-49,0 C-52,-34 -26,-50 0,-50 C26,-50 52,-34 49,0 C48,13 32,15 19,9 C17,20 20,30 23,39 C12,51 -12,51 -23,39 C-20,30 -17,20 -19,9 C-32,15 -48,13 -49,0 Z';
const MUSHCAP='M-47,0 C-50,-32 -26,-47 0,-47 C26,-47 50,-32 47,0 C46,5 40,6 37,2 C36,-22 20,-33 0,-33 C-20,-33 -36,-22 -37,2 C-40,6 -46,5 -47,0 Z';
const CHZ='M-50,20 L26,-42 Q40,-50 45,-34 L52,24 Q53,38 38,38 L-42,38 Q-62,36 -50,20 Z';
const seed=(x,y,q=0,f='#FFE08A',a=5,b=3.6)=>El(x,y,a,b,f,null,7,q?`transform="rotate(${q} ${x} ${y})"`:'');

/** 토핑 한 개(중심 0,0, 반지름 약 60). halo: 둘레의 크림색 띠 */
export function topping(id,{baked=false,halo=true}={}){
  if(TOP2.includes(id)) return A(`a-topping t-${id}`,top2(id,{baked,halo}));
  const h=d=>halo?P(d,'none',CREAM,17):''; let o;
  if(id==='cheese'&&baked) o=P(MELT,'none','#E98A34',17)+P(MELT,'#FFD257')+P('M-46,32 C-20,37 20,33 50,30','none','#F6B63C',7)+P('M-42,10 C-28,-2 -10,-14 4,-27','none','#FFF0B4',8)+P('M22,-34 C38,-42 50,-32 45,-19 C40,-8 24,-10 18,-18 C14,-24 16,-31 22,-34 Z M-16,14 C-8,8 4,12 2,20 C0,27 -14,26 -18,21 C-19,18 -18,16 -16,14 Z','#F2A03A',null);
  else if(id==='cheese') o=h(CHZ)+P(CHZ,C.cheese)+P('M-52,24 L50,24 L52,33 Q50,37 38,37 L-42,37 Q-56,36 -52,24 Z',C.cheeseD,null)+P(CHZ)+P('M-36,14 L28,-34','none',C.cheeseL,7)+El(24,-6,10,10,C.cheeseD,null)+El(-8,10,8,7,C.cheeseD,null);
  else if(id==='mushroom') o=h(MUSH)+P(MUSH,C.mushF)+P(MUSHCAP,C.mush,null)+P('M-24,-4 Q0,-18 24,-4','none',C.mush,6)+P('M-5,14 L-5,32 M6,18 L6,30','none','#E3C49D',5);
  else o=h(PAPO)+P(PAP,C.green,null,7,'fill-rule="evenodd"')+P(PAPM,'none','#A9DB79',7)+P(PAPI,'none','#EAF6D2',9)+P('M-20,-3 Q-10,3 0,0 Q6,-8 3,-19 M0,0 Q10,6 20,3','none','#FFFBEA',5)+El(0,0,9,8,'#FFFBEA',null)+[[-12,-7,30],[6,-13,-60],[14,2,10],[4,13,60],[-10,10,-40]].map(([x,y,q])=>seed(x,y,q,'#F3C04B',4.4,3)).join('')+P(PAPO);
  return A(`a-topping t-${id}`,o);
}
// ---------------------------------------------------------------- 썰기 재료 (viewBox -170 -170 340 340)
// 갈라진 조각마다 a-part 와 원래 붙어 있던 쪽(--px,--py)을 적어 an-split 이 벌어지게 한다.
const part=(inner,x,y,s=1,r=0,k=.55)=>A('a-part',G(inner,x,y,s,r),`--px:${Math.round(-x*k)}px;--py:${Math.round(-y*k)}px`);
const flip=(i,x=0)=>`<g transform="translate(${x} 0) scale(-1 1)">${i}</g>`;
const shade=(rx,y=112)=>El(0,y,rx,15,'#C68243',null);
const drops=(p,f='#F58A6B')=>A('a-drops',p.map(([x,y,s,r])=>G(P('M0,-14 C9,-2 11,4 8,10 C4,17 -4,17 -8,10 C-11,4 -9,-2 0,-14 Z',f,null),x,y,s,r)).join(''));
const leaf=()=>P('M0,-4 C-18,-20 -46,-20 -60,0 C-42,4 -32,10 -28,28 C-15,19 -6,22 0,38 C6,22 15,19 28,28 C32,10 42,4 60,0 C46,-20 18,-20 0,-4 Z',C.green,INK,7)+limb('M0,0 Q2,-18 13,-30',11,C.green);
const calyx=()=>P('M0,0 C-14,-6 -34,-4 -44,8 C-28,12 -20,14 -12,12 C-14,24 -10,36 0,42 C8,32 10,22 10,12 C22,14 34,8 42,-4 C28,-10 14,-8 0,0 Z',C.green,INK,6)+limb('M0,4 Q2,-12 12,-20',8,C.green);
function tomatoHalf(){ // 자른 면이 위로 보이는 반쪽
  let o=P('M-84,0 C-88,64 -44,96 0,96 C44,96 88,64 84,0 Z',C.tomato,INK,8)+P('M-62,48 Q-48,72 -22,80','none','#F8836C',9)+El(0,0,84,50,C.flesh,INK,8)+El(0,0,70,38,C.tomato,null)+El(0,0,62,32,'#F2654A',null);
  for(const a of[15,75,135]) o+=P('M-60,0 L60,0','none',C.flesh,9,`transform="scale(1 .54) rotate(${a})"`);
  o+=El(0,0,14,9,'#FFB291',null);
  for(let i=0;i<6;i++) for(const k of[-.16,.16]){const t=(i*60+45)*Math.PI/180+k; o+=seed(+(43*Math.cos(t)).toFixed(1),+(23*Math.sin(t)).toFixed(1),0,'#FFE08A',5.4,3.6);}
  return o;
}
function tomatoSlice(){ // 동그란 얇은 조각
  let o=El(3,15,57,52,'#C68243',null)+El(0,0,56,54,C.tomato)+El(0,0,45,43,C.flesh,null);
  for(let i=0;i<5;i++) o+=`<g transform="rotate(${i*72}) translate(0 -19)">`+P('M-13,-14 Q0,-22 13,-14 Q11,2 0,5 Q-11,2 -13,-14 Z','#F2543A',null)+seed(-4,-11,20,'#FFE08A',3.2,4.6)+seed(5,-9,-20,'#FFE08A',3.2,4.6)+'</g>';
  return o+El(0,0,7,7,'#FFC2A6',null)+P('M-47,-20 Q-40,-38 -24,-46','none','#FF9C84',6);
}
const TB='M0,-70 C34,-96 112,-84 118,-6 C122,66 62,108 0,108 C-62,108 -122,66 -118,-6 C-112,-84 -34,-96 0,-70 Z';
function tomato(n){
  if(n===0) return shade(100)+A('a-part',P(TB,C.tomato,INK,8)+P('M-96,48 C-66,102 66,102 96,48 C70,82 -70,82 -96,48 Z','#CB3423',null)+P('M-92,-20 C-90,-44 -76,-58 -58,-62','none','#FF9C84',13)+El(-95,6,6,8,'#FF9C84',null)+G(leaf(),0,-66,1.15));
  if(n===1){
    const half=P('M0,-70 C-34,-96 -112,-84 -118,-6 C-122,66 -62,108 0,108 Z',C.tomato,INK,8)+P('M-92,-20 C-90,-44 -76,-58 -58,-62','none','#FF9C84',12)+P('M-94,50 C-74,82 -40,96 -14,98','none','#CB3423',9)
      +El(0,19,31,89,C.flesh,INK,8)+El(1,19,17,70,'#F2543A',null)+P('M-16,19 L18,19','none',C.flesh,8)+seed(-3,-22,80)+seed(8,-4,80)+seed(-3,42,80)+seed(8,62,80);
    return shade(128,116)+part(half+G(leaf(),-18,-70,.86,-16),-34,0,1,-9,1)+part(flip(half),34,0,1,9,1)+drops([[0,-104,.95,0],[-14,138,.75,190],[22,134,.9,170]]);
  }
  if(n===2) return El(-82,86,76,16,'#C68243',null)+El(80,74,78,16,'#C68243',null)+part(tomatoHalf(),-80,14,.88,-14)+part(tomatoHalf(),82,-4,.88,13)+part(calyx(),-70,-122,1.1,-20,.2)+drops([[18,-62,.85,18],[-118,112,.8,215],[8,104,.75,190],[132,96,.6,150]])+seed(40,-84,30)+seed(-140,92,-30)+seed(-14,116,10);
  return part(tomatoSlice(),-94,-64,.98,-10)+part(tomatoSlice(),88,-74,.98,20)+part(tomatoSlice(),-92,78,.98,40)+part(tomatoSlice(),96,68,.98,-30)+part(tomatoSlice(),0,2,1.08,8)+drops([[0,-104,.8,10],[4,118,.7,190]])+seed(24,-118,40)+seed(-22,108,-30);
}
const CAP='C-56,-104 -124,-62 -114,20 C-112,42 -66,50 -32,50';
function mushroom(n){
  if(n===0) return shade(70,114)+A('a-part',P('M-34,30 C-28,56 -36,82 -44,98 C-24,116 24,116 44,98 C36,82 28,56 34,30 Z',C.mushF,INK,8)+P('M-16,66 L-18,92 M8,72 L8,96','none','#E3C49D',8)+P('M-36,50 Q0,66 36,50 L35,62 Q0,76 -35,62 Z','#E3C49D',null)
    +P('M0,-104 '+CAP+' Q0,54 32,50 C66,50 112,42 114,20 C124,-62 56,-104 0,-104 Z',C.mush,INK,8)+P('M-108,22 C-84,42 84,42 108,22 C104,38 66,45 0,46 C-66,45 -104,38 -108,22 Z','#A06D47',null)
    +P('M-86,-22 C-80,-50 -60,-68 -36,-76','none','#DDB08A',13)+El(8,-62,19,13,'#DDB08A',null)+El(62,-34,15,14,'#DDB08A',null)+El(-26,-14,14,11,'#DDB08A',null)+El(36,6,10,8,'#DDB08A',null));
  if(n===1){
    const half=P('M0,-104 '+CAP+' C-28,72 -36,86 -44,98 Q-24,111 0,111 Z',C.mushF,INK,8)+P('M0,-104 '+CAP+' L0,50 Z',C.mush,INK,8)+P('M-86,-22 C-80,-50 -60,-68 -36,-76','none','#DDB08A',12)+El(-48,-12,14,11,'#DDB08A',null)
      +P('M0,-104 C36,-88 42,34 20,52 C14,64 18,86 20,96 Q12,111 0,111 C-16,104 -16,70 -12,54 C-28,30 -28,-88 0,-104 Z',C.mushF,INK,8)+P('M0,-91 C25,-76 31,20 15,39 C24,0 18,-56 0,-73 C-13,-56 -18,0 -8,34 C-20,10 -18,-76 0,-91 Z',C.mush,null)+P('M3,62 L4,92','none','#E3C49D',7);
    return shade(104,120)+part(half,-38,0,.98,-10,1)+part(flip(half),38,0,.98,10,1);
  }
  const thick=(d)=>G(P(MUSH,'#A06D47',INK,5),0,d)+P(MUSH,C.mushF,INK,5)+P(MUSHCAP,C.mush,null)+P('M-24,-4 Q0,-18 24,-4','none',C.mush,5)+P('M-5,14 L-5,32 M6,18 L6,30','none','#E3C49D',4);
  if(n===2) return El(-78,86,62,14,'#C68243',null)+El(80,76,62,14,'#C68243',null)+part(thick(11),-80,6,1.52,-13)+part(thick(11),80,-6,1.52,12);
  const sl=El(3,36,36,11,'#C68243',null)+topping('mushroom',{halo:false});
  return part(sl,-96,-66,1.02,-18)+part(sl,96,-66,1.02,16)+part(sl,-98,68,1.02,12)+part(sl,98,70,1.02,-14)+part(sl,0,2,1.12,-3);
}
const PH='M0,-26 C-8,-38 -26,-36 -34,-30 C-50,-30 -56,-12 -50,8 C-46,26 -42,38 -34,48 C-28,56 -18,55 -13,48 C-10,52 -6,54 0,54';
function paprika(n){
  if(n===0) return shade(78,120)+A('a-part',G(P(PEP,C.green,INK,3.8)+P(PEPL,'none',C.greenD,3.4)+P('M-41,-4 C-42,-14 -38,-20 -31,-21','none','#A9DB79',6)+P('M-36,14 L-34,20','none','#A9DB79',6)+P('M33,-20 C41,-18 43,-8 41,0','none','#79BF66',4)+P(STEM,'#79BF66',INK,3.8),0,10,2.12));
  if(n===1){
    const half=P(PH+' Z',C.green,INK,3.8)+P('M-20,-22 C-29,2 -27,24 -19,42','none',C.greenD,3.4)+P('M-42,-4 C-43,-14 -39,-20 -32,-21','none','#A9DB79',6)
      +P('M0,-26 C15,-20 18,44 0,54 C-15,44 -14,-18 0,-26 Z','#A9DB79',INK,3.8)+P('M0,-17 C8,-10 10,38 0,45 C-8,36 -8,-10 0,-17 Z','#EAF6D2',null)+[[0,-6],[3,2],[-2,8],[3,14]].map(([x,y],i)=>seed(x,y,60+i*20,'#F3C04B',2.6,1.9)).join('');
    return shade(112,120)+part(G(half,0,0,2.05)+G(P(STEM,'#79BF66',INK,3.8),-4,-2,2.05,-6),-40,8,1,-10,1)+part(flip(G(half,0,0,2.05)),40,8,1,10,1);
  }
  if(n===2){ // 속이 보이는 반쪽 둘
    const h=G(P(PEP,C.greenD,INK,4.4),0,9)+P(PEP,C.green,INK,4.4)+G(P(PEP,'#A9DB79',null),0,3,.83)+G(P(PEP,'#D8EDB0',null),0,5,.68)+P('M0,-20 C-14,-12 -12,8 0,14 C12,8 14,-12 0,-20 Z','#FFFBEA',null)+P('M-1,12 L-14,38 M1,12 L14,38','none','#FFFBEA',4)+[[-7,-6,30],[1,-10,80],[8,-4,-30],[-4,3,60],[5,5,0],[0,11,80]].map(a=>seed(...a,'#F3C04B',3.3,2.4)).join('');
    return El(-80,92,60,14,'#C68243',null)+El(82,82,60,14,'#C68243',null)+part(h,-80,8,1.5,-14)+part(h,82,-4,1.5,13)+part(P(STEM,'#79BF66',INK,6),-26,-94,1.05,-58,.2)+seed(6,96,20,'#F3C04B')+seed(24,-92,-40,'#F3C04B')+seed(-6,118,70,'#F3C04B');
  }
  const r=El(3,14,54,46,'#C68243',null)+P(PAPI,'#DCEDB4',null)+topping('paprika',{halo:false});
  return part(r,-94,-68,1.02,-12)+part(r,94,-72,1.02,24)+part(r,-94,72,1.02,50)+part(r,96,68,1.02,-22)+part(r,0,2,1.1,8)+seed(-8,-112,20,'#F3C04B')+seed(16,112,-40,'#F3C04B')+seed(-18,122,50,'#F3C04B');
}
/** 썰기 재료. state 0 통째, 1 갈라짐, 2 반쪽 둘, 3 조각 다섯 */
const PREP1={tomato,mushroom,paprika};
export const prep=(id,state=0)=>{const n=Math.max(0,Math.min(3,state|0));return PREP1[id]?PREP1[id](n):BIG_IDS.includes(id)&&!FARM.includes(id)?prep2(id,n):topping(id);};
const FARM=['egg','milk','flour'];
/** 통째 재료 하나(중심 0,0, 반지름 약 62) */
export function whole(id){
  if(PREP1[id]) return A(`a-whole w-${id}`,G(PREP1[id](0).replace(/<ellipse[^>]*#C68243[^>]*>/,'').replaceAll('stroke-width="8"','stroke-width="13.5"').replaceAll('stroke-width="3.8"','stroke-width="6.4"'),0,2,.53));
  return A(`a-whole w-${id}`,BIG_IDS.includes(id)?whole2(id):topping(id,{halo:false}));
}
/** 그릇 안 자리표. filled 면 색이 찬 재료(중심 0,0, 반지름 약 60) */
export function silhouette(id,filled=false){
  if(BIG_IDS.includes(id)) return sil2(id,filled);
  if(filled) return A(`a-fill t-${id}`,id==='mushroom'?topping(id,{halo:false}):id==='paprika'?P(PEP,C.green)+P(PEPL,'none',C.greenD,5)+P('M-39,-4 C-40,-14 -36,-19 -30,-20','none','#A9DB79',6)+P(STEM,'#79BF66',INK,6):id==='tomato'?G(P(TB,C.tomato,INK,15)+P('M-88,-14 C-86,-40 -74,-52 -56,-56','none','#FF9C84',18)+G(P('M0,-4 C-18,-20 -46,-20 -60,0 C-42,4 -32,10 -28,28 C-15,19 -6,22 0,38 C6,22 15,19 28,28 C32,10 42,4 60,0 C46,-20 18,-20 0,-4 Z',C.green,INK,11)+P('M0,-6 L6,-26','none',INK,18),0,-62,1.15),0,6,.45):topping(id,{halo:false}));
  const M='#A3BBCA';
  if(id==='tomato') return El(0,8,50,42,M,null)+P('M0,-26 L-26,-38 M0,-26 L26,-38 M0,-26 L0,-50','none',M,11);
  if(id==='paprika') return P(PEP,M,null)+P(STEM,M,null)+P(PEPL,'none','#E3ECF1',6);
  return P(id==='cheese'?CHZ:MUSH,M,null);
}
/** 이불 무늬용 흰 윤곽 */
export const motif=id=>`<g fill="#fff" fill-opacity=".45"><path d="${id==='paprika'?PEP:id==='cheese'?CHZ:MUSH}"/>${id==='paprika'?`<path d="${STEM}"/>`:''}</g>`;
// ---------------------------------------------------------------- 피자
const SHINE='M-112,-52 Q-70,-128 18,-122 M-60,-6 Q-20,-58 48,-44 M-96,74 Q-30,130 62,100 M118,-20 Q126,20 104,56';
const CR=wob(196,1,.005),DOUGH=wob(172,2);
/** 소스 없는 도우 */
export function dough({baked=false}={}){
  if(!baked) return P(CR,C.crust,INK,9)+P(DOUGH,C.dough,null)+[[-90,-60,9],[60,-110,7],[110,30,10],[-30,80,8],[30,-20,7],[-120,40,7],[70,110,8]].map(([x,y,r])=>El(x,y,r,+(r*.7).toFixed(1),'#F4D596',null)).join('');
  return P(CR,C.crustB,INK,9)+P('M-176,-60 Q-160,-110 -120,-146 M178,-40 Q184,10 170,56 M-60,176 Q0,190 50,178','none','#F2BE6E',9)+[[-30,-179,16,6,-8],[127,-127,14,6,45],[-180,24,6,15,0],[124,136,15,6,-45],[-130,130,14,6,45],[176,-66,5,10,-20]].map(([x,y,a,b,r])=>El(x,y,a,b,C.crustD,null,7,`transform="rotate(${r} ${x} ${y})"`)).join('');
}
/** 가득 찬 소스 */
export const sauceFull=({baked=false,color}={})=>P(wob(baked?166:163,3,baked?.018:.02),color||(baked?C.sauceB:C.sauce),null)+P(SHINE,'none',baked?C.sauceBL:C.sauceL,10);
const SETQ=[['cheese',-114,-44,-6],['mushroom',-50,-120,-18],['paprika',56,-120,20],['cheese',124,-60,16],['mushroom',-118,46,-20],['paprika',-52,118,0],['cheese',62,124,6],['mushroom',118,50,18],['paprika',-40,-46,10],['mushroom',46,-38,12],['cheese',-42,42,-14],['paprika',42,48,24]];
const MELTP=wob(150,4,.03,18),basil=()=>P('M0,26 C-20,12 -18,-14 0,-28 C18,-14 20,12 0,26 Z',C.green,INK,6)+P('M0,16 L0,-14','none','#A9DB79',4);
/** 견본 피자(시작 화면, 그림표용). 아이가 만든 피자는 dishView 가 그린다. */
export function samplePizza({n=12,baked=false,size=.72,herb=baked}={}){
  let L=SETQ.slice(0,n); if(baked) L=[...L.filter(t=>t[0]==='cheese'),...L.filter(t=>t[0]!=='cheese')];
  // 구운 견본: 노릇하게 녹은 치즈가 깔리고 토마토와 바질이 올라간다
  const melt=baked?P(MELTP,'#F2A03A',null)+P(MELTP,'#FFD257','#F6B63C',5,'transform="scale(.975)"')+P('M-104,-46 Q-66,-112 8,-112 M108,18 Q104,70 60,98 M-98,62 Q-70,104 -30,118','none','#FFF0B4',9)+[[-8,-82,13,9],[92,14,11,8],[-84,8,12,9],[10,92,12,8],[78,-88,9,7],[-76,-92,8,6]].map(([x,y,a,b])=>El(x,y,a,b,'#F0A63C',null)).join(''):'';
  return dough({baked})+sauceFull({baked})+melt+L.map(([k,x,y,r])=>G(baked&&k==='cheese'?El(0,0,57,55,CREAM,CREAM,15)+tomatoSlice().replace(/<ellipse[^>]*#C68243[^>]*>/,''):topping(k,{baked}),x,y,size,r)).join('')+(herb?[[-8,-88,-30],[96,0,70],[-4,84,150],[-92,6,-100]].map(([x,y,r])=>G(basil(),x,y,.9,r)).join(''):'');
}
const SGN=q=>[q%2?1:-1,q<2?-1:1];
/** 4등분 부채꼴 path. 모서리가 피자 중심(0,0) */
export function wedge(q,r=200){const[x,y]=SGN(q);return `M0,0 L${x*r},0 A${r},${r} 0 0 ${x*y>0?1:0} 0,${y*r} Z`;}
/** 피자 한 조각. inner: 피자 전체 그림(반지름 200). q: 0 좌상 1 우상 2 좌하 3 우하 */
export function slice(q,inner){const id=uid('sl'),d=wedge(q);return `<clipPath id="${id}"><path d="${d}"/></clipPath><g clip-path="url(#${id})">${inner}</g>`+P(d,'none',INK,10);}
/** 손에 든 조각. 뾰족한 끝이 0,0 위쪽. inner: 토핑 id 배열(앞의 3개) 또는 SVG, 비우면 소스만 */
export function heldSlice(inner=''){
  const pos=[[-27,55,.42,-4],[27,56,.4,8],[3,30,.3,0]];
  const t=Array.isArray(inner)?inner.slice(0,3).map((k,i)=>G(topping(k,{baked:true}),...pos[i])).join(''):inner;
  return P('M-19,6 Q-15,15 -6,11 Q2,20 9,11 Q16,14 19,5 L66,66 Q0,104 -66,66 Z',C.sauceB)+t+P('M-70,62 Q0,100 70,62 Q82,74 70,84 Q0,122 -70,84 Q-82,74 -70,62 Z',C.crustB,INK,6)+P('M-50,84 Q0,106 46,86','none','#F2BE6E',5);
}
/** 입(y1)과 조각(y2)을 잇는 치즈 띠. 머리 좌표계 */
export function cheeseString(y1=47,y2=84,a=11,m=6.5,b=5){
  const k=(y1+y2)/2,l=`M${-a},${y1} C${2-a},${y1+7} ${b-m},${k-8} ${b-m},${k} C${b-m},${k+8} ${3-a},${y2-6} ${-a-3},${y2}`,r=`${a+3},${y2} C${a},${y2-6} ${b+m},${k+8} ${b+m},${k} C${b+m},${k-8} ${a+1},${y1+7} ${a},${y1}`;
  return A('a-string',P(`${l} Q0,${y2+13} ${r} Z`,'#FFD766',null)+P(l)+P('M'+r)+P(`M-2,${y1+8} C1,${k-6} ${b},${k-4} ${b-1},${k+8}`,'none','#FFF0B4',3.5));
}
export function plate({crumbs=false,rx=78,ry=19}={}){
  return El(0,6,rx,ry,C.prop,null)+El(0,0,rx,ry,WHITE,INK,6)+El(0,-1,+(rx*.68).toFixed(1),+(ry*.55).toFixed(1),'#DDE8F0',null)+(crumbs?El(-18,-3,5,3,C.crustB,null)+El(8,2,4,2.5,C.crustB,null)+El(24,-4,3.5,2.4,C.sauce,null):'');
}
/** 조각이 떠난 자리의 부스러기(0 0 100 100) */
export const crumbs=()=>[[46,60,3.6,'#D9B98C'],[62,50,2.6,'#D9B98C'],[58,70,2.2,'#D99A86']].map(([x,y,a,f])=>El(x,y,a,+(a*.65).toFixed(1),f,null)).join('');
/** 나무 숟가락. 볼이 0,0, 자루는 오른쪽 위 */
/** color 를 주면 그 색(크림 등)이 담긴다 */
export function spoon({sauce=true,color=null}={}){
  return limb('M30,-34 L170,-196',30,C.woodD)+El(0,0,46,54,C.wood,INK,8,'transform="rotate(40)"')+El(-3,3,32,40,sauce?color||C.sauce:C.woodD,null,7,'transform="rotate(40 -3 3)"')+(sauce?P('M-22,-6 Q-18,-24 -2,-28','none',color?WHITE:C.sauceL,8,color?'opacity=".6"':''):'');
}
