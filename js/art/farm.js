// 밭·농장의 심은 것, 야외 배경, 바구니
import {INK,CREAM,WHITE,C,P,El,R,G,A,limb,uid,n1} from './base.js';
import {whole} from './food.js';
import {big} from './produce.js';
import {rainbow,snowfall} from './scene.js';
const GR='#6DB45F',GRD='#3F8A45',GRL='#93CF7A',SOIL='#A8744A',SOILD='#8A5A38';
/** 달린 것 하나. s 는 whole 기준 배율 */
const fruit=(id,x,y,s=.46,r=0)=>A('a-fruit',G(whole(id).replaceAll('stroke-width="13.5"','stroke-width="18"').replaceAll('stroke-width="12.5"','stroke-width="17"').replaceAll('stroke-width="6.4"','stroke-width="8.6"'),x,y,s,r));
const some=(left,list)=>list.slice(0,Math.max(0,Math.min(2,left))).join('');
const soil=(w=84)=>El(100,184,w+6,15,'#7DB866',null)+P(`M${100-w},184 C${100-w*.8},164 ${100-w*.3},160 100,160 C${100+w*.3},160 ${100+w*.8},164 ${100+w},184 Q100,200 ${100-w},184 Z`,SOIL,INK,5)+P(`M${100-w*.5},176 q8,-6 16,0 M${100+w*.1},170 q8,-6 16,0 M${100+w*.35},181 q7,-5 14,0 M${100-w*.15},186 q8,-5 15,0`,'none',SOILD,4);
const tuft=(x,y,s=1)=>G(P('M0,0 Q-4,-14 -12,-18 M0,0 Q0,-16 2,-24 M0,0 Q6,-12 14,-15','none',GRD,5),x,y,s);
const grass=()=>El(100,183,90,15,'#7DB866',null)+El(100,180,82,10,'#8CC574',null);
const lf=(x,y,s=1,q=0,f=GR)=>G(P('M0,0 C10,-26 40,-34 62,-22 C52,2 24,14 0,0 Z',f,INK,5/s)+P('M8,-4 Q30,-14 46,-18','none',f===GR?GRL:GR,3.5/s),x,y,s,q);
const bush=(f=GR)=>P('M34,162 C6,154 4,116 28,106 C18,74 50,48 76,60 C88,32 134,32 140,62 C172,56 190,88 174,112 C196,130 186,160 160,164 C130,174 66,174 34,162 Z',f,INK,6)+P('M30,140 C40,164 90,164 110,156 C140,166 176,156 180,134 C188,154 172,161 158,161 C130,170 66,170 38,159 C32,156 28,148 30,140 Z',GRD,null)+P('M44,92 q10,-16 26,-14 M96,56 q12,-10 24,-4 M146,84 q12,-4 18,8 M76,104 q10,-10 22,-6','none',GRL,6);
const bunch=(x,y,s)=>A('a-fruit',`<g transform="translate(${x} ${y}) scale(${s} 1)">${[28,-4,-36].map(q=>`<g transform="rotate(${q})">${G(big('banana',18),-29,27,.3)}</g>`).join('')}${P('M8,-14 L-3,2','none',INK,17)}${P('M8,-14 L-3,2','none','#8A6A35',8)}</g>`);
const flower=(x,y,s=1)=>G([0,72,144,216,288].map(a=>El(0,-8,5.5,7,WHITE,INK,2.6,`transform="rotate(${a})"`)).join('')+El(0,0,5,5,C.sun,INK,2),x,y,s);
const sway=(s,d=0)=>A('a-sway',s,d?`animation-delay:${d}s`:'');

const PL={
  tomato:l=>soil()+R(96,16,9,150,4,'#C98546',INK,4.5)+sway(limb('M100,166 C92,130 110,100 98,50',9,GRD).replaceAll(`stroke-width="16"`,`stroke-width="15"`)+lf(100,128,1.05,-8)+lf(98,120,1.05,195)+lf(102,62,1,-16)+lf(98,58,1,206)+lf(100,52,.8,-70)+P('M100,92 Q64,82 54,96 M100,98 Q140,90 148,108','none',INK,8)+P('M100,92 Q64,82 54,96 M100,98 Q140,90 148,108','none',GRD,3.6)+some(l,[fruit('tomato',52,118,.5),fruit('tomato',148,130,.5)])),
  mushroom:l=>grass()+P('M40,178 C30,150 34,128 30,118 L96,112 C98,140 104,160 120,178 Q80,190 40,178 Z','#A8744A',INK,6)+El(63,115,35,13,'#E2C08D',INK,6)+El(63,115,18,6,'none','#B98A56',3.5)+P('M54,140 L52,166 M78,138 L84,164','none',SOILD,5)+some(l,[fruit('mushroom',62,76,.58,-6),fruit('mushroom',142,136,.66,6)])+tuft(112,184,1.1)+tuft(26,184,.9)+tuft(178,182,1),
  paprika:l=>soil()+sway(bush(GRL).replaceAll(`stroke="${GRL}"`,'stroke="#C9EAB2"').replace(`fill="${GRD}"`,`fill="${GR}"`)+lf(56,64,.8,-60)+lf(128,52,.8,-30,GRL)+some(l,[fruit('paprika',66,118,.56,-6),fruit('paprika',138,120,.56,8)])),
  corn:l=>soil(70)+sway(P('M100,170 L100,14','none',INK,19)+P('M100,170 L100,16','none',GR,9)+P('M100,24 L100,4 M100,26 L84,8 M100,26 L116,8 M100,34 L78,24 M100,34 L122,24','none',INK,9)+P('M100,24 L100,5 M100,26 L85,9 M100,26 L115,9 M100,34 L80,25 M100,34 L120,25','none','#F4B52E',4)
    +P('M100,150 C60,140 30,110 12,66 C48,74 84,96 100,130 Z',GR,INK,5)+P('M100,142 C140,134 172,104 188,58 C152,68 116,92 100,122 Z',GR,INK,5)+P('M30,84 Q66,104 90,132 M170,78 Q134,98 112,124','none',GRL,4.5)+some(l,[fruit('corn',66,92,.62,-30),fruit('corn',134,100,.62,8)])+P('M100,170 C74,168 52,156 40,134 C66,136 90,146 100,162 Z M100,170 C126,168 148,156 160,134 C134,136 110,146 100,162 Z',GRL,INK,5)),
  broccoli:l=>soil(90)+[[54,148],[146,148]].map(([x,y])=>lf(x,y+18,.95,200)+lf(x,y+18,.95,-20)).join('')+some(l,[fruit('broccoli',54,112,.68,-4),fruit('broccoli',146,112,.68,4)])+[[54,166],[146,166]].map(([x,y])=>P(`M${x},${y+8} C${x-44},${y+6} ${x-52},${y-26} ${x-40},${y-34} C${x-16},${y-28} ${x-4},${y-10} ${x},${y+8} C${x+4},${y-10} ${x+16},${y-28} ${x+40},${y-34} C${x+52},${y-26} ${x+44},${y+6} ${x},${y+8} Z`,GR,INK,5)+P(`M${x-32},${y-20} Q${x-14},${y-12} ${x-6},${y} M${x+32},${y-20} Q${x+14},${y-12} ${x+6},${y}`,'none',GRL,4)).join(''),
  strawberry:l=>soil(86)+sway(lf(96,140,1.35,-162,GRL)+lf(104,140,1.35,-18,GRL)+lf(100,132,1.3,-120)+lf(100,132,1.3,-40)+lf(100,138,1.2,-78,GRL)+P('M100,136 C80,92 52,82 50,104 M100,136 C122,92 150,84 152,106','none',INK,8.5)+P('M100,136 C80,92 52,82 50,104 M100,136 C122,92 150,84 152,106','none',GR,3.6)+flower(100,60,1.25)+flower(128,80,1)+some(l,[fruit('strawberry',49,130,.58,8),fruit('strawberry',152,132,.58,-8)])),
  banana:l=>grass()+P('M88,180 C94,140 92,100 96,62 L114,62 C112,104 116,140 126,180 Q106,188 88,180 Z','#B98A56',INK,6)+P('M92,150 Q106,158 118,150 M93,122 Q104,130 114,122 M95,94 Q104,101 113,94','none',SOILD,5)
    +sway([[-172,1.25],[-8,1.25],[-140,1.1],[-40,1.1],[-90,.95]].map(([q,s],i)=>G(P('M0,0 C16,-30 56,-34 78,-4 C62,-4 54,0 48,6 C42,0 36,2 32,10 C24,2 12,6 0,0 Z',i%2?GRL:GR,INK,4.6)+P('M10,-6 Q40,-20 62,-8','none',i%2?GR:GRL,3.5),105,58,s,q)).join('')+some(l,[bunch(76,76,1),bunch(134,76,-1)])),
  orange:l=>grass()+P('M84,182 C92,160 90,140 86,120 L116,120 C112,140 112,160 120,182 Q102,190 84,182 Z','#A8744A',INK,6)+P('M98,140 L97,166','none',SOILD,5)+sway(`<g transform="translate(-4 -30) scale(1.04 .98)">${bush()}</g>`+some(l,[fruit('orange',60,84,.52),fruit('orange',138,92,.52)])),
  kiwi:l=>grass()+R(24,40,11,144,5,C.woodD,INK,4.5)+R(166,40,11,144,5,C.woodD,INK,4.5)+R(10,34,180,13,6,C.wood,INK,5)+sway(P('M16,40 C40,12 66,56 100,30 C130,8 160,52 186,30','none',INK,11)+P('M16,40 C40,12 66,56 100,30 C130,8 160,52 186,30','none',GRD,5)+[[34,34,-160],[62,40,-40],[96,30,-130],[128,26,-30],[160,38,-60],[40,48,100],[100,46,60],[160,48,120]].map(([x,y,q],i)=>lf(x,y,.72,q,i%2?GRL:GR)).join('')+P('M66,50 L66,84 M134,50 L134,90','none',INK,8)+P('M66,50 L66,84 M134,50 L134,90','none',GRD,3.6)+some(l,[fruit('kiwi',62,108,.64),fruit('kiwi',140,116,.64)])),
  blueberry:l=>soil()+sway(bush(GRL).replace(`fill="${GRD}"`,`fill="${GR}"`).replaceAll(`stroke="${GRL}"`,'stroke="#BDE5A4"')+some(l,[fruit('blueberry',62,112,.62,-6),fruit('blueberry',138,114,.62,6)])),
  egg:l=>grass()+hen()+nest(some(l,[fruit('egg',70,150,.48,-10),fruit('egg',112,152,.48,8)])),
  milk:l=>grass()+cow()+some(l,[fruit('milk',40,146,.56),fruit('milk',160,146,.56)]),
  flour:l=>grass()+mill()+some(l,[fruit('flour',50,142,.66,-4),fruit('flour',150,144,.66,4)]),
};
function hen(){
  return A('a-hen',P('M150,104 C158,84 176,74 190,78 C186,90 190,96 192,104 C186,108 188,118 184,124 C176,136 160,138 148,134 Z','#FFF6EA',INK,6)
    +P('M36,62 C36,34 62,22 80,34 C98,46 92,70 108,84 C128,96 148,92 160,100 C176,118 162,160 110,162 C60,162 34,136 40,100 C42,86 36,78 36,62 Z','#FFF6EA',INK,6)
    +P('M52,140 C74,162 140,158 160,128 C154,150 136,158 110,158 C84,158 64,152 52,140 Z','#F0D9BC',null)
    +P('M88,104 C106,96 138,102 146,114 C140,118 142,122 138,128 C130,128 128,134 120,136 C100,138 84,122 88,104 Z','#F0D9BC',INK,5)
    +P('M42,40 C32,28 42,14 52,20 C54,6 70,6 70,20 C82,14 90,28 80,38 C68,30 54,32 42,40 Z',C.coral,INK,5)
    +P('M34,62 L12,72 L34,80 Z',C.mustard,INK,5)+P('M32,80 C24,90 28,102 36,102 C46,102 48,90 42,80 Z',C.coral,INK,5)
    +A('a-eyes a-blink',El(56,58,6.5,8.5,INK,null)+El(58.5,55,2.4,2.8,'#fff',null))+El(66,74,8,5.5,C.cheek,null));
}
const nest=(eggs)=>P('M30,150 Q96,132 168,150 L168,160 L30,160 Z',SOILD,INK,5)+eggs+P('M24,150 C40,166 70,162 96,164 C126,162 152,166 176,150 C178,178 158,190 100,190 C42,190 22,178 24,150 Z','#E0B25E',INK,6)+P('M36,166 L60,178 M52,182 L84,168 M78,182 L108,170 M104,184 L136,168 M132,180 L160,164 M30,158 L44,160','none','#B98530',4.5)+P('M44,170 L70,170 M112,178 L146,178','none','#F4D08A',4);
function cow(){
  return A('a-cow',
    P('M160,96 C178,98 184,118 178,140','none',INK,10)+P('M160,96 C178,98 184,118 178,140','none',WHITE,3)+El(178,144,7,10,'#4A3B58',INK,4)
    +[[66,0],[90,1],[120,1],[142,0]].map(([x,f])=>R(x-9,140,20,42,6,f?'#FFFDF8':'#E7E0E4',INK,5.5)+R(x-9,170,20,13,4,'#8A6A58',INK,5)).join('')
    +P('M54,92 C54,78 72,74 104,74 C146,74 166,82 166,112 C166,142 152,154 108,154 C70,154 54,142 54,92 Z',WHITE,INK,6)
    +P('M108,77 C132,74 152,80 158,92 C152,112 120,112 110,98 C104,90 102,82 108,77 Z',"#4A3B58",null)+P('M134,151 C130,132 150,122 162,130 C160,146 150,151 134,151 Z','#4A3B58',null)+P('M84,151 C80,138 96,130 108,140 C112,146 110,151 104,151 Z','#4A3B58',null)
    +El(112,153,16,9,'#F6A9B4',INK,5)
    // 얼굴
    +P('M40,30 C30,24 28,12 34,8 C40,14 46,18 54,22 Z M96,30 C106,24 108,12 102,8 C96,14 90,18 82,22 Z','#F0D9BC',INK,5)
    +P('M32,42 C16,32 4,38 4,46 C10,58 24,58 34,54 Z',"#4A3B58",INK,5)+P('M104,42 C120,32 132,38 132,46 C126,58 112,58 102,54 Z',WHITE,INK,5)
    +P('M68,18 C96,18 108,34 106,58 C106,70 112,76 110,92 C106,114 30,114 26,92 C24,76 30,70 30,58 C28,34 40,18 68,18 Z',WHITE,INK,6)
    +P('M33,58 C30,36 42,22 62,21 C66,38 62,66 46,70 C38,70 34,66 33,58 Z',"#4A3B58",null)
    +El(68,90,39,20,'#F6A9B4',INK,5.5)+El(54,86,4.5,6,'#B85C72',null)+El(82,86,4.5,6,'#B85C72',null)+P('M58,99 Q68,106 78,99','none','#B85C72',5)
    +El(50,54,9,10.5,'#FFFDF8',null)+A('a-eyes a-blink',El(50,54,6.2,8,INK,null)+El(52.5,51,2.4,2.8,'#fff',null)+El(87,54,6.2,8,INK,null)+El(89.5,51,2.4,2.8,'#fff',null))
    +P('M44,110 L92,110','none',INK,13)+P('M44,110 L92,110','none',C.coral,6)+El(68,119,10,10,C.mustard,INK,4.5)+El(68,122,2.6,2.6,INK,null));
}
function mill(){
  return P('M62,176 L72,70 L128,70 L138,176 Q100,186 62,176 Z','#FBE3C0',INK,6)+P('M110,73 L125,73 L135,174 L112,178 Z','#F0CFA0',null)+P('M60,72 C66,40 82,28 100,28 C118,28 134,40 140,72 Q100,80 60,72 Z',C.coral,INK,6)+P('M76,52 Q84,40 94,38','none','#FFA58C',6)
    +P('M86,178 L86,150 Q86,134 100,134 Q114,134 114,150 L114,178 Z','#A8744A',INK,5)+El(100,104,10,10,'#BAD6DE',INK,5)
    +A('a-mill',[0,90,180,270].map(a=>`<g transform="translate(100 62) rotate(${a+20})">${P('M0,0 L0,-62','none',INK,9)+P('M0,0 L0,-61','none',C.wood,3.4)+R(2,-62,19,42,4,WHITE,INK,4.5)+P('M11,-60 L11,-22 M4,-41 L19,-41','none','#D8C7B2',3)}</g>`).join(''))+El(100,62,8,8,C.mustard,INK,4.5);
}
/** 심은 것. left: 남은 개수 2|1|0 */
export const plant=(id,left=2)=>A(`a-plant p-${id}`,(PL[id]||PL.tomato)(left));

// ---------------------------------------------------------------- 야외
export const cloud=(x,y,s=1,f='#FFFFFF')=>G(P('M-46,18 C-66,18 -66,-8 -44,-8 C-42,-30 -10,-34 -2,-18 C10,-32 38,-24 36,-6 C60,-8 62,18 42,18 Z',f,null),x,y,s);
const fence=(w,y,s=1)=>{let o=R(-5,y-26*s,w+10,8*s,3,'#FFF6E2','#C9A36E',2.5)+R(-5,y-10*s,w+10,8*s,3,'#FFF6E2','#C9A36E',2.5);for(let x=10;x<w;x+=42*s)o+=P(`M${n1(x)},${n1(y+4*s)} V${n1(y-34*s)} L${n1(x+7*s)},${n1(y-42*s)} L${n1(x+14*s)},${n1(y-34*s)} V${n1(y+4*s)} Z`,'#FFF6E2','#C9A36E',2.5);return o;};
const tree=(x,y,s,f='#7FBF79')=>G(R(-6,-34,12,36,5,'#B98A56')+P('M-36,-36 C-58,-40 -54,-72 -36,-74 C-32,-104 26,-106 32,-76 C56,-74 58,-40 36,-36 C18,-28 -18,-28 -36,-36 Z',f,null)+P('M-28,-66 q8,-14 20,-12 M6,-58 q10,-8 18,-2','none','#A5D79A',5),x,y,s);
const barn=(x,y,s)=>G(P('M-58,0 L-58,-58 L-36,-92 L0,-108 L36,-92 L58,-58 L58,0 Z','#E98573','#C0604F',4)+P('M-66,-54 L-40,-94 L0,-112 L40,-94 L66,-54','none','#FFF6E2',9)+R(-24,-46,48,46,3,'#FFF6E2','#C0604F',4)+P('M-22,-44 L22,-2 M22,-44 L-22,-2','none','#E98573',5)+El(0,-74,11,11,'#FFF6E2','#C0604F',4),x,y,s);
export const butterfly=(f='#F2A3B3',g='#FFD9DF')=>A('a-wingL',P('M0,0 C-10,-22 -30,-20 -28,-4 C-28,6 -14,8 0,0 C-16,4 -22,18 -12,20 C-4,20 0,8 0,0 Z',f,INK,3)+El(-17,-6,5,5,g,null))+A('a-wingR',P('M0,0 C10,-22 30,-20 28,-4 C28,6 14,8 0,0 C16,4 22,18 12,20 C4,20 0,8 0,0 Z',f,INK,3)+El(17,-6,5,5,g,null))+P('M0,-8 L0,12','none',INK,5)+P('M0,-9 Q-4,-16 -8,-17 M0,-9 Q4,-16 8,-17','none',INK,2);
/** 야외 배경 전체. place: garden(텃밭) | farm(농장). counterY 는 땅이 시작하는 높이 */
export function garden(w,h,{place='garden',counterY,weather='sunny'}={}){
  const l=w>=h,k=Math.max(1,Math.min(1.7,Math.min(w,h)/390)),c=Math.round(Math.max(60,Math.min(h-40,counterY??h*(l?.3:.24)))),id=uid('gd'),sk=uid('sk'),gr=uid('gg'),farm=place==='farm';
  let o=`<defs><linearGradient id="${sk}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${farm?'#BFE6F2':'#BDE6F3'}"/><stop offset="1" stop-color="${farm?'#FFF0CF':'#EAF8EE'}"/></linearGradient><linearGradient id="${gr}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${farm?'#CFE39A':'#B9E0A0'}"/><stop offset="1" stop-color="${farm?'#A9CF7E':'#93CB85'}"/></linearGradient></defs>`;
  o+=R(0,0,w,c+30,0,`url(#${sk})`)+El(w*.84,c*.34,30*k,30*k,'#FFF3C4',null)+El(w*.84,c*.34,21*k,21*k,'#FFDF76',null);
  if(weather==='rainbow') o+=G(rainbow(Math.min(w*.3,c*.72)),w*.46,c-14*k);
  if(weather==='cloudy') o+=cloud(w*.82,c*.4,1.1*k,'#F1F6F8')+cloud(w*.08,c*.5,.8*k,'#E9F1F4');
  o+=A('a-cloud',cloud(w*.3,c*.36,.95*k,'#FFFFFF'))+A('a-cloud a-slow',cloud(w*.62,c*.62,.62*k,'#F7FCFD'));
  o+=P(`M0,${n1(c-16*k)} Q${n1(w*.2)},${n1(c-66*k)} ${n1(w*.46)},${n1(c-18*k)} Q${n1(w*.72)},${n1(c-70*k)} ${w},${n1(c-22*k)} V${c+30} H0 Z`,weather==='snow'?'#F3F8FA':farm?'#DCE8A8':'#CBE8BC',null);
  o+=farm?barn(w*(l?.2:.74),c+2,.8*k)+tree(w*.08,c+4,.6*k,'#9CCB86')+tree(w*.5,c+2,.5*k,'#A9D492'):tree(w*.1,c+4,.66*k,'#9AD08E')+tree(w*.9,c+4,.8*k,'#8CC683')+tree(w*.52,c+3,.5*k,'#A9D99B');
  o+=(weather==='snow'?snowfall(w,c,3.2*k):'')+fence(w,c+4,.8*k)+R(0,c,w,h-c,0,`url(#${gr})`)+P(`M0,${c+3} H${w}`,'none',farm?'#E0EDB0':'#D3EFC0',6);
  // 이랑과 풀, 작은 꽃
  const n=Math.max(2,Math.round((h-c)/(120*k)));
  for(let i=0;i<n;i++){const y=c+(h-c)*(i+.62)/n; o+=P(`M0,${n1(y)} Q${n1(w*.25)},${n1(y-14*k)} ${n1(w*.5)},${n1(y)} T${w},${n1(y)} V${n1(y+20*k)} Q${n1(w*.75)},${n1(y+32*k)} ${n1(w*.5)},${n1(y+20*k)} T0,${n1(y+20*k)} Z`,farm?'#BCD98A':'#A6D593',null);}
  const pts=[[.06,.16],[.93,.28],[.5,.47],[.04,.62],[.96,.74],[.47,.92],[.12,.95],[.88,.96]];
  o+=pts.map(([x,y],i)=>i%2?G(P('M0,0 Q-4,-12 -10,-15 M0,0 Q0,-14 2,-20 M0,0 Q5,-10 12,-12','none',farm?'#86B35E':'#6FB367',4),w*x,c+(h-c)*y,k):G([0,72,144,216,288].map(a=>El(0,-6,4,5,i%4?'#FFFDF8':'#FFC9D4',null,0,`transform="rotate(${a})"`)).join('')+El(0,0,3.6,3.6,'#FFD54A',null),w*x,c+(h-c)*y,k)).join('');
  o+=G(A('a-flit',G(butterfly(),0,0,.9*k)),w*.2,c+(h-c)*.1);
  return `<clipPath id="${id}"><path d="M0,0H${w}V${h}H0Z"/></clipPath><g clip-path="url(#${id})">${o}</g>`;
}
/** 바구니. ids: 담긴 재료(최대 6) */
export function basket(ids=[]){
  const it=ids.slice(0,6).map(i=>i.id??i),n=it.length,back=it.slice(3),front=it.slice(0,3),row=(a,y,s,w)=>a.map((id,i)=>G(whole(id),100+(a.length===1?0:(i-(a.length-1)/2)*w),y+(i%2?-5:0),s,(i-(a.length-1)/2)*10)).join('');
  let o=El(100,184,80,11,'#3A2540',null,0,'fill-opacity=".14"')+P('M26,96 C26,-8 174,-8 174,96','none',INK,21)+P('M26,96 C26,-8 174,-8 174,96','none',C.woodD,9)+P('M38,58 C50,26 74,16 92,15','none','#E9B676',3.5);
  o+=El(100,100,82,20,'#9A6230',INK,6)+(n?row(back,68,.5,42)+row(front,88,n===1?.66:.6,n===3||n>3?46:52):'');
  o+=P('M18,100 C30,124 170,124 182,100 C180,136 172,166 162,178 Q156,186 142,187 L58,187 Q44,186 38,178 C28,166 20,136 18,100 Z',C.wood,INK,6);
  for(let j=0;j<3;j++) for(let i=0;i<7;i++){const y=133+j*17,wd=(146-j*10)/7,x=100-(146-j*10)/2+i*wd; if((i+j)%2===0)o+=R(x+2,y-5+Math.sin((i+.5)/7*Math.PI)*5,wd-4,10,5,'#F0C183','#B97A3C',2.6);}
  o+=P('M16,100 C30,126 170,126 184,100','none',INK,19)+P('M16,100 C30,126 170,126 184,100','none',C.woodD,9)+P('M28,108 Q60,121 96,121','none','#F0C183',3.5);
  return o+G(P('M0,0 C-20,-16 -30,2 -22,12 C-14,20 -4,10 0,0 C4,10 14,20 22,12 C30,2 20,-16 0,0 Z',C.coral,INK,5)+El(0,2,6,6,'#FFA58C',INK,4),100,124,.95);
}
