// 곰·토끼·고양이·강아지·돼지·판다. 머리 중심이 0,0.
import {INK,CREAM,WHITE,C,P,El,R,G,A,limb,uid} from './base.js';
import {heldSlice,cheeseString,plate} from './food.js';

const HEAD='M0,-82 C44,-82 72,-58 82,-22 C87,-4 103,14 103,40 C103,74 56,89 0,89 C-56,89 -103,74 -103,40 C-103,14 -87,-4 -82,-22 C-72,-58 -44,-82 0,-82 Z';
const HEADE='M0,-82 C44,-82 72,-58 84,-24 C90,-6 112,10 112,42 C112,76 58,90 0,90 C-58,90 -112,76 -112,42 C-112,10 -90,-6 -84,-24 C-72,-58 -44,-82 0,-82 Z'; // 볼이 부푼 먹는 얼굴
export const FUR={bear:C.bear,rabbit:C.rabbit,cat:C.cat,dog:C.dog,pig:'#F7AEBB',panda:'#54465F'};
const PIG='#F7AEBB',PIGD='#E77F95',PAN='#FFFBF6',PAND='#54465F';
const both=f=>f(-1)+f(1);

function eyes(kind,ex){
  const Y=2, blink=ex==='base'||ex==='happy'||ex==='wow',big=ex==='happy'||ex==='wow',arc=ex==='eat'||ex==='yum';
  let o=both(s=>{const x=s*47;
    if(ex==='base') return El(x,Y,9,11.5,INK,null)+El(x+3,Y-4,3.2,3.8,'#fff',null);
    if(ex==='happy') return El(x,Y-2,14,17,INK,null)+El(x+4.5,Y-8,5.4,6,'#fff',null)+El(x-5,Y+6,2.8,3,'#fff',null);
    // 눈 반짝: 눈동자 안에 별빛
    if(ex==='wow') return El(x,Y-3,17,20,INK,null)+G(P('M0,-12 C1.6,-3.5 3.5,-1.6 12,0 C3.5,1.6 1.6,3.5 0,12 C-1.6,3.5 -3.5,1.6 -12,0 C-3.5,-1.6 -1.6,-3.5 0,-12 Z','#FFF6C9','#FFF6C9',1.5),x+2,Y-6)+El(x-7,Y+8,3.4,3.6,'#fff',null);
    if(arc) return P(`M${x-14},${Y+5} Q${x},${Y-15} ${x+14},${Y+5}`,'none',INK,7.5);
    return P(`M${x-14},${Y-2} Q${x},${Y+13} ${x+14},${Y-2}`,'none',INK,7.5);
  });
  // 강아지 얼룩 위 감은 눈은 밝은 선으로
  if(kind==='dog'&&!blink) o+=P(arc?'M33,7 Q47,-13 61,7':'M33,0 Q47,15 61,0','none',C.muz,6.5);
  if(kind==='panda'){ // 눈 둘레 얼룩 위라 밝은 테를 두른다
    if(!blink) return A('a-eyes',both(s=>P(arc?`M${s*47-14},7 Q${s*47},-13 ${s*47+14},7`:`M${s*47-14},0 Q${s*47},15 ${s*47+14},0`,'none',PAN,7)));
    return both(s=>El(s*47,0,ex==='wow'?19.5:big?16.5:11.8,ex==='wow'?22.5:big?19.3:14.2,PAN,null))+A('a-eyes a-blink',o);
  }
  const rim=kind==='dog'&&blink?El(47,0,ex==='wow'?21:big?18:14,ex==='wow'?24:big?21:17,C.muz,null):'';
  return rim+A(blink?'a-eyes a-blink':'a-eyes',o);
}
const MY={bear:33,rabbit:30,cat:28,dog:36,pig:44,panda:34};
function mouthIn(kind,ex){
  const y=MY[kind]; let o;
  if(ex==='base'){
    o=P(`M-15,${y} Q-8,${y+13} 0,${y+1} Q8,${y+13} 15,${y}`,'none',INK,6);
    if(kind==='dog') o=P(`M-8,${y+9} L-8,${y+20} Q0,${y+32} 8,${y+20} L8,${y+9} Z`,C.cheek,INK,5)+o;
    if(kind==='rabbit') o=R(-8,y+4,8,13,2.5,'#fff',INK,4)+R(0,y+4,8,13,2.5,'#fff',INK,4)+o;
    return o;
  }
  if(ex==='happy'){
    o=P(`M-21,${y+1} Q0,${y+8} 21,${y+1} C21,${y+26} 11,${y+36} 0,${y+36} C-11,${y+36} -21,${y+26} -21,${y+1} Z`,'#8C2B33',INK,6)+P(`M-12,${y+29} Q0,${y+17} 12,${y+29} Q0,${y+37} -12,${y+29} Z`,C.cheek,null);
    if(kind==='rabbit') o+=R(-8,y+4,16,10,2.5,'#fff',INK,3);
    return o;
  }
  if(ex==='eat') return P(`M-17,${y+5} Q0,${y+27} 17,${y+5}`)+El(31,y+14,5,4,C.sauce,null)+El(-31,y+17,4,3.4,C.cheeseD,null);
  if(ex==='yum'){ // 웃는 입에 혀를 살짝
    o=P(`M4,${y+16} C2,${y+30} 9,${y+38} 16,${y+35} C23,${y+32} 22,${y+21} 18,${y+12} Z`,C.cheek,INK,5)+P(`M12,${y+21} L14,${y+28}`,'none','#D9604E',3.5)+P(`M-22,${y+4} Q0,${y+27} 22,${y+4}`,'none',INK,7);
    return o;
  }
  if(ex==='wow') return P(`M0,${y+3} C13,${y+3} 17,${y+14} 15,${y+22} C13,${y+33} -13,${y+33} -15,${y+22} C-17,${y+14} -13,${y+3} 0,${y+3} Z`,'#8C2B33',INK,6)+P(`M-10,${y+26} Q0,${y+16} 10,${y+26} Q0,${y+32} -10,${y+26} Z`,C.cheek,null)+(kind==='rabbit'?R(-7,y+5,14,8,2.5,'#fff',INK,3):'');
  if(ex==='yawn') return El(0,y+15,13,16,'#8C2B33',INK,6)+El(0,y+24,7,5,C.cheek,null);
  return P(`M-9,${y+7} Q0,${y+15} 9,${y+7}`,'none',INK,6);
}
/** 입만 따로(손에 든 조각 위에 다시 그릴 때) */
export const mouth=(kind,ex)=>A('a-mouth',mouthIn(kind,ex));
const cheeks=ex=>A('a-cheeks',both(s=>ex==='eat'||ex==='yum'?El(s*74,34,20,17,C.cheek,null):El(s*77,33,15,11,C.cheek,null)));
/** 한쪽으로 기운 요리사 모자 */
export function hat(){
  return P('M-42,-92 C-62,-104 -64,-134 -38,-142 C-34,-170 6,-180 24,-160 C46,-176 82,-160 78,-134 C98,-120 86,-88 58,-90 C52,-84 46,-82 42,-80 Z',WHITE)+P('M-12,-108 Q-18,-122 -14,-134 M22,-104 Q26,-120 38,-130 M56,-104 Q66,-108 70,-118','none','#C9D3E4',6)+P('M-47,-94 Q0,-108 47,-90 L46,-64 Q0,-80 -45,-68 Z',C.teal);
}
const ear=(s,inner)=>A(`a-ear a-ear${s<0?'L':'R'}`,inner);

export function head(kind,ex='base',{hat:hatOn=kind==='bear',tuft=true}={}){
  const HD=ex==='eat'||ex==='yum'?HEADE:HEAD; let o='';
  if(kind==='bear'){
    o+=both(s=>ear(s,El(s*70,-58,29,29,C.bear)+El(s*70,-56,14,14,C.cheek,null)));
    o+=P(HD,C.bear);
    if(!hatOn&&tuft) o+=P('M-12,-80 Q-4,-98 2,-82 Q10,-96 16,-79',C.bear,INK,6);
    {const by=ex==='wow'?-37:-27;o+=both(s=>El(s*46,by,11,6.5,C.muz,null,7,`transform="rotate(${s*14} ${s*46} ${by})"`));}
    o+=El(0,39,47,38,C.muz,null)+cheeks(ex)+eyes(kind,ex)+mouth(kind,ex);
    o+=P('M-17,14 Q0,5 17,14 Q16,29 0,31 Q-16,29 -17,14 Z',INK,null)+El(-6,15,5,2.6,'#8f7a96',null);
    if(hatOn) o+=A('a-hat',hat());
  }else if(kind==='rabbit'){
    o+=ear(-1,P('M-52,-60 C-78,-120 -66,-168 -44,-168 C-20,-168 -14,-110 -16,-70 Z',C.rabbit)+P('M-46,-78 C-58,-118 -54,-148 -44,-148 C-32,-148 -28,-110 -30,-78 Z',C.rabbitIn,null));
    o+=ear(1,P('M16,-70 C20,-116 34,-146 62,-146 C90,-146 108,-112 104,-76 C102,-60 86,-58 80,-72 C76,-86 66,-92 56,-60 Z',C.rabbit)+P('M80,-74 C84,-96 74,-112 60,-120 C84,-124 100,-100 95,-76 C92,-68 84,-66 80,-74 Z',C.rabbitIn,null));
    o+=P(HD,C.rabbit)+P('M-14,-82 Q-8,-98 0,-84 Q8,-100 16,-81',C.rabbit,INK,6);
    o+=cheeks(ex)+eyes(kind,ex)+mouth(kind,ex)+P('M-10,17 Q0,12 10,17 Q8,28 0,29 Q-8,28 -10,17 Z',C.coral,null);
  }else if(kind==='cat'){
    o+=both(s=>ear(s,P(`M${s*22},-74 Q${s*52},-122 ${s*76},-124 Q${s*92},-90 ${s*86},-20 Z`,C.cat)+P(`M${s*48},-76 Q${s*62},-100 ${s*71},-104 Q${s*78},-84 ${s*77},-52 Z`,C.rabbitIn,null)));
    o+=P(HD,C.cat)+P('M0,-78 L0,-48 M-22,-75 L-17,-54 M22,-75 L17,-54','none',C.catD,10);
    o+=P('M0,14 C30,8 48,26 44,48 C40,70 16,76 0,76 C-16,76 -40,70 -44,48 C-48,26 -30,8 0,14 Z',C.catM,null);
    o+=cheeks(ex)+G(P('M84,25 L108,20 M85,41 L108,44 M-84,25 L-108,20 M-85,41 L-108,44','none',INK,5),0,0,ex==='eat'||ex==='yum'?1.08:1);
    o+=eyes(kind,ex)+mouth(kind,ex)+P('M-11,15 L11,15 Q10,25 0,28 Q-10,25 -11,15 Z',C.coral,null);
  }else if(kind==='pig'){
    o+=P(HD,PIG);
    if(ex!=='eat'&&ex!=='yum') o+=P('M-10,-81 Q-6,-95 2,-83 Q10,-93 14,-79',PIG,INK,6);
    o+=both(s=>ear(s,P(`M${s*30},-76 C${s*40},-104 ${s*76},-116 ${s*96},-100 C${s*104},-84 ${s*100},-52 ${s*84},-34 C${s*78},-56 ${s*58},-70 ${s*30},-76 Z`,PIG)+P(`M${s*56},-80 C${s*68},-94 ${s*84},-96 ${s*90},-90 C${s*94},-78 ${s*92},-62 ${s*86},-52 C${s*80},-66 ${s*70},-74 ${s*56},-80 Z`,PIGD,null)));
    o+=cheeks(ex)+eyes(kind,ex)+mouth(kind,ex)+A('a-snout',El(0,25,32,21,'#FFC9D2',INK,6.5)+El(-11,25,5,7.5,'#B85C72',null)+El(11,25,5,7.5,'#B85C72',null)+P('M-18,13 Q-10,8 0,8','none',WHITE,5));
  }else if(kind==='panda'){
    o+=both(s=>ear(s,El(s*70,-60,28,28,PAND)+El(s*70,-57,12,12,'#8A7A99',null)))+P(HD,PAN);
    o+=both(s=>El(s*50,4,27,32,PAND,null,7,`transform="rotate(${s*26} ${s*50} 4)"`));
    o+=cheeks(ex)+eyes(kind,ex)+mouth(kind,ex)+P('M-14,16 Q0,8 14,16 Q13,28 0,30 Q-13,28 -14,16 Z',INK,null)+El(-5,17,4,2.2,'#8f7a96',null);
  }else{
    o+=P(HD,C.dog)+P('M20,-20 C22,-44 58,-52 72,-30 C84,-8 76,26 52,28 C28,28 18,4 20,-20 Z',C.dogD,null,7,'opacity=".92"');
    o+=El(0,42,44,36,C.muz,null)+cheeks(ex)+eyes(kind,ex)+mouth(kind,ex)+El(0,20,20,14,INK,null)+El(-6,14,6,3,'#8f7a96',null);
    o+=both(s=>ear(s,P(`M${s*46},-76 C${s*78},-94 ${s*108},-66 ${s*114},-22 C${s*120},18 ${s*108},44 ${s*92},42 C${s*74},38 ${s*80},4 ${s*72},-22 C${s*68},-44 ${s*58},-58 ${s*46},-76 Z`,C.dogD)));
  }
  return A(`a-head k-${kind}`,o);
}
function shirt(kind){
  const d='M-50,70 C-74,86 -84,120 -86,176 L86,176 C84,120 74,86 50,70 Z';
  if(kind==='bear') return P(d,C.bear)+P('M-34,84 L34,84 C40,104 58,116 62,176 L-62,176 C-58,116 -40,104 -34,84 Z',C.teal);
  if(kind==='rabbit') return P(d,C.mustard)+[[-52,118],[-20,104],[18,110],[50,122],[-34,142],[0,136],[34,146]].map(([x,y])=>El(x,y,6,6,WHITE,null)).join('')+P('M-30,86 Q0,112 30,86',WHITE,INK,6);
  if(kind==='cat') return P(d,C.coral)+P('M-74,122 Q0,134 74,122 M-80,148 Q0,160 80,148','none',CREAM,9)+P('M-36,82 Q0,100 36,82 L38,96 Q0,114 -38,96 Z',C.coral,INK,6);
  if(kind==='pig') return P(d,C.well)+P('M-46,74 C-40,98 -14,106 0,108 C14,106 40,98 46,74 L58,90 C46,122 16,128 0,128 C-16,128 -46,122 -58,90 Z',WHITE,INK,6)+P('M-14,112 L14,112 L9,140 L0,132 L-9,140 Z',C.coral,INK,5.5);
  if(kind==='panda') return P(d,'#F29B5B')+P('M-32,84 Q0,114 32,84',PAN,INK,6)+G(P('M0,20 L0,-16','none',INK,5)+P('M0,-4 C-20,-2 -24,-18 -22,-26 C-8,-24 0,-16 0,-4 C0,-16 8,-24 22,-26 C24,-18 20,-2 0,-4 Z',C.green,INK,5),0,142);
  return P(d,C.green)+P('M-40,84 L-44,176 M40,84 L44,176','none',C.greenD,11)+P('M-24,86 L0,112 L24,86',WHITE,INK,6);
}
/** 앞발 하나(중심 0,0) */
export const paw=(kind,r=1)=>G(El(0,0,22,17,FUR[kind])+P('M-7,2 L-7,12 M7,2 L7,12','none',kind==='panda'?'#8A7A99':INK,5),0,0,r);
/** 상반신. paws: 식탁·도우에 걸친 두 손 */
export function bust(kind,ex='base',{paws=false,hat:h}={}){
  return A('a-body',shirt(kind))+head(kind,ex,h===undefined?{}:{hat:h})+(paws?A('a-paws',both(s=>G(paw(kind,1.33),s*93,107))):'');
}
const BODY='M-56,66 C-82,104 -88,176 -58,194 Q0,206 58,194 C88,176 82,104 56,66 Z';
const mittIn=()=>P('M-24,28 L-27,-14 C-27,-54 25,-54 26,-16 C32,-34 56,-32 53,-10 C50,8 36,18 25,28 Z',C.coral)+P('M25,-14 L24,2','none',INK,6)+P('M-12,-26 Q-5,-37 6,-35','none','#FFA58C',6)+R(-30,22,60,18,8,CREAM,INK,6);
/** 오븐 장갑 하나 */
export const mitt=()=>A('a-mitt',mittIn());
/** 곰 전신. pose: idle|wave|mitts|yawn|peek|bow|carry|cheer, hold: carry 때 두 손 사이에 놓을 그림 */
export function bear(ex='base',pose='idle',{hold='',hat:h=true}={}){
  const f=C.bear, L=d=>limb(d,36,f), H=head('bear',ex,{hat:h});
  if(pose==='peek') return H+A('a-paws',both(s=>G(paw('bear',1.2),s*62,88)));
  const mt=(x,y,m,r)=>`<g transform="translate(${x} ${y}) scale(${m} 1) rotate(${r})">${mittIn()}</g>`;
  const pw=s=>El(s*124,44,24,23,f)+El(s*124,46,11,9,C.cheek,null);
  // a-up: 어깨가 아래쪽 안, a-dn: 어깨가 위쪽 안 (art.css 의 회전축)
  const dn=s=>A(`a-arm${s<0?'L':'R'} a-dn`,L(`M${s*58},108 Q${s*92},130 ${s*84},158`));
  const up=(s,q)=>A(`a-arm${s<0?'L':'R'} a-up`,q);
  let back='',mid='',front='';
  if(pose==='wave') back=up(1,L('M56,108 Q104,100 122,52')+pw(1))+dn(-1);
  else if(pose==='cheer') back=both(s=>up(s,L(`M${s*56},108 Q${s*104},100 ${s*122},52`)+pw(s)));
  else if(pose==='mitts') back=both(s=>up(s,L(`M${s*56},112 Q${s*112},114 ${s*138},64`)+mt(s*147,32,-s,s*-10*s)));
  else if(pose==='yawn'){back=A('a-armL a-dn',L('M-58,108 Q-92,134 -80,160'));front=A('a-armR a-hand',limb('M64,126 C122,128 112,80 32,78',36,f)+P('M24,70 L17,71 M25,81 L18,83','none',INK,5));}
  else if(pose==='bow') mid=both(s=>A(`a-arm${s<0?'L':'R'} a-dn`,limb(`M${s*64},106 Q${s*82},136 ${s*26},134`,34,f)));
  else if(pose==='carry') mid=(hold?G(hold,0,146):'')+both(s=>A(`a-arm${s<0?'L':'R'} a-dn`,L(`M${s*62},108 Q${s*126},110 ${s*128},158`)+mt(s*100,160,s,-65)));
  else back=both(dn);
  let b=both(s=>El(s*38,198,33,19,f))+P(BODY,f);
  b+=P('M-36,80 L36,80 C42,106 70,118 76,148 C80,172 70,184 56,187 Q0,197 -56,187 C-70,184 -80,172 -76,148 C-70,118 -42,106 -36,80 Z',C.teal);
  b+=limb('M10,150 L18,118',10,C.wood)+El(20,110,11,13,C.wood,INK,5)+P('M-27,142 L27,142 L24,164 Q0,174 -24,164 Z',C.tealD,INK,5);
  b+=both(s=>El(s*38,204,33,17,f)+El(s*38,205,14,8,C.cheek,null));
  // carry 는 접시를 든 손이 몸 앞, 얼굴 아래
  return back+A('a-body',b)+mid+H+front;
}
/** 먹이기 자리 한 칸(0 0 300 300). 식탁 윗선에서 몸을 자른다. ex 'eat' 이면 조각을 든 모습. held: heldSlice 의 inner. food: 피자 대신 들 것(heldCake/heldCup 그림) */
export function friend(kind,ex='happy',{held='',crumbs=false,plate:pl=true,food=null}={}){
  const id=uid('fr'), eat=ex==='eat';
  let o=`<clipPath id="${id}"><path d="M-60,-60H360V261H-60Z"/></clipPath><g clip-path="url(#${id})">${G(bust(kind,ex),150,168,.92)}</g>`;
  if(pl) o+=G(plate({crumbs:crumbs||eat}),150,276);
  if(eat) o+=G(A('a-held',G(food??heldSlice(held),0,70)+(food?'':cheeseString())+both(s=>El(s*66,126,20,18,FUR[kind])+P(`M${s*66-6},122v9M${s*66+5},122v9`,'none',INK,4.5))),150,168,.92);
  return o;
}
