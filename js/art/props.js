// 종, 빛, 손, 오븐, 아이콘
import {INK,WHITE,C,P,El,R,G,A,n1} from './base.js';
import {head} from './characters.js';
import {topping,samplePizza} from './food.js';

const ray=(r1,r2,a)=>`M${n1(r1*Math.cos(a))},${n1(r1*Math.sin(a))}L${n1(r2*Math.cos(a))},${n1(r2*Math.sin(a))}`;
/** 눌러도 되는 빛(중심 0,0, 반지름 r). 종과 굽기 곰이 같은 모양 */
export function glow(r=92){
  let d=''; for(let i=0;i<16;i++) d+=ray(77*r/92,89*r/92,2*Math.PI*i/16+.2);
  return A('a-glow',El(0,0,n1(r*.978),n1(r*.978),'#FFEFB3',null)+A('a-rays',P(d,'none',C.mustard,n1(7*r/92))));
}
/** 곰 종(중심 0,0, 칸 175 기준). state: dim|on|glow */
export function bell(state='on'){
  const f=67.4,dim=state==='dim';
  const b=El(0,-86,11,11,C.mustard,INK,6)+A('a-clapper',El(0,112,20,18,C.coral,INK,6))+G(head('bear',state==='glow'?'happy':'base',{hat:false,tuft:false}),0,0,.92)
    +P('M-84,54 Q0,92 84,54 C88,74 108,82 110,98 Q110,110 96,110 L-96,110 Q-110,110 -110,98 C-108,82 -88,74 -84,54 Z',C.mustard)+P('M-84,92 Q-20,102 40,94','none','#FFE58A',7);
  return (state==='glow'?glow(87.5):'')+El(0,3,f,f,dim?'#7F94A3':INK,null)+El(0,0,f,f,dim?'#DCE7EE':C.sun,dim?'#7F94A3':INK,5)+G(A('a-bell',b),0,-1.75,87.5/150,0,dim?'opacity=".55"':'');
}
/** 토핑 쟁반 한 칸(중심 0,0, 칸 175 기준). id 없으면 빈 칸 */
export const tray=id=>G(R(4,10,167,163,35,C.wellD,INK,5)+R(4,4,167,157,35,C.well,INK,5)+R(17,16,141,131,25,'#5C8AC2')+R(17,20,141,127,25,'#7BA9DD')+El(87.5,86,54,48,'#8DB8E6',null)+P('M24,54 Q24,24 52,23','none','#CFE3F7',6)+P('M150,118 Q150,140 126,141','none','#93BCEA',5),-87.5,-87.5)+(id==='paprika'?El(0,-3,36,34,C.cream,null):'')+(id?G(A('a-item',topping(id)),0,-3,1.14):'');
/** 시범 손. 손가락 끝이 0,0 */
export const hand=()=>A('a-hand',P('M-20,160 L74,160 L82,214 L-26,214 Z',C.teal)+R(-30,152,114,26,11,WHITE,INK,7)
  +P('M-15,16 C-15,-6 15,-6 15,16 L15,64 C22,54 40,56 43,68 C50,60 66,64 67,78 C76,74 88,82 87,96 L85,126 C82,152 64,166 40,166 L12,166 C-8,166 -20,156 -30,140 L-55,102 C-62,88 -46,78 -34,88 L-15,106 Z','#FFE3CB',INK,8)+P('M15,64 L15,92 M43,70 L43,94 M67,80 L66,100','none',INK,6)+P('M-6,10 Q0,4 6,10','none','#F2A98F',5));
export function tapRings(){const d=[-160,-125,-90,-55,-20].map(a=>ray(26,46,a*Math.PI/180)).join('');return A('a-rings',P(d,'none',WHITE,16)+P(d,'none',INK,8));}
/** 김 한 줄기. 아래 끝이 0,0, 위로 88 */
export const steam=(f=WHITE)=>A('a-steam',P('M0,0 C-16,-18 14,-30 0,-50 C-12,-66 8,-76 4,-88','none',f,12));
/** 자물쇠 0 0 44 44 */
export function lock({night=false}={}){
  const c=night?'#DCE4F5':'#4E5F7C',b=night?'#5E6B9C':'#F4FAFB';
  return El(22,22,20,20,b,null)+P('M16,20 L16,15 C16,7.5 28,7.5 28,15 L28,20','none',c,3.2)+R(12.5,19,19,14,4,c)+El(22,26,2.4,2.4,b,null);
}
/** 피자 위 재생 표시(중심 0,0, 반지름 64) */
export const playBadge=()=>El(0,4,64,64,INK,null)+El(0,-3,64,64,WHITE,INK,9)+P('M-14,-30 L30,-3 L-14,24 Z',INK,INK,22)+P('M-14,-30 L30,-3 L-14,24 Z',C.coral,C.coral,6);
/** 시작 피자 단추(중심 0,0, 반지름 206) */
export const startPizza=()=>El(0,12,204,200,C.counter2,null)+A('a-pizza',samplePizza({n:8,baked:true,size:.84}))+A('a-badge',playBadge());
/** 오븐 0 0 320 320. lit 켜짐, door 'open'|'closed', inner: 안에 넣을 피자(반지름 200) */
export function oven({lit=false,door='closed',inner='',ding=false}={}){
  const L='#7391A8',open=door==='open'||door===true;
  let o=R(34,296,34,20,6,C.prop)+R(252,296,34,20,6,C.prop)+R(10,42,300,262,30,'#C3D9E4',L,7)+P('M14,104 L306,104','none',L,7);
  o+=[52,94].map((x,i)=>El(x,73,15,15,'#EEF6F8',L,5)+P(`M${x},73 L${x+(i?5:-6)},64`,'none',L,5)).join('');
  o+=El(258,73,20,20,'#EEF6F8',L,6)+A('a-dial',El(258,73,14,14,'#EEF6F8',null)+P('M258,73 L258,61','none',L,5))+R(132,63,88,20,10,lit?'#FFD98A':'#A9C5D3');
  const y=open?120:140,h=open?166:146;
  o+=R(34,y,252,h,26,lit?'#FFC465':open?'#8FA9BA':'#A9C1CF',L,7)+(lit?A('a-heat',R(38,y+4,244,h-8,22,'#FFD98A')):'');
  o+=P('M40,232 L280,232 M40,252 L280,252','none',lit?'#D07B2A':L,5);
  if(inner) o+=`<g transform="translate(160 222) scale(.56 .27)">${A('a-pizza',inner)}</g>`;
  o+=R(34,y,252,h,26,'none',L,7);
  if(open) o+=A('a-door',P('M34,282 L286,282 L312,318 Q312,326 304,326 L16,326 Q8,326 8,318 Z','#D6E6EE',L,7)+P('M66,293 L254,293 L268,309 L52,309 Z',lit?'#FFE3AE':'#EEF6F8',L,4));
  else o+=A('a-door',P('M58,164 L92,158 M58,182 L74,179','none','#FFFFFF',8,`opacity="${lit?.62:.5}"`)+P('M66,122 L254,122','none',L,25)+P('M66,122 L254,122','none','#EEF6F8',12));
  o+=G(A('a-ding',P('M-26,14 C-26,-26 26,-26 26,14 Z','#BAD6DF',L,6)+El(0,-20,5,5,L,null))+R(-32,12,64,10,5,L),160,22,.95);
  if(ding) o+=A('a-dingline',P('M112,0 Q104,10 106,22 M202,0 Q210,10 208,22','none','#F4FAFB',6));
  return o;
}
// ---------------------------------------------------------------- 보호자 화면 그림
const PHN=()=>R(-20,-35,40,70,9,WHITE,INK,4)+R(-14,-25,28,48,3,C.well)+El(0,29,3,3,INK,null);
const LL='#33425E';
/** 0 0 200 70 */
export const phonesPic=()=>G(PHN(),24,35)+G(PHN(),163,45,1,90)+P('M58,32 Q88,-6 118,24 M58,32 L57,15 M58,32 L74,27 M118,24 L101,22 M118,24 L116,7','none',LL,5);
/** 0 0 130 80 */
export const padPic=()=>R(2,2,126,76,11,WHITE,INK,4)+R(10,10,110,60,4,C.wall)+R(10,10,42,60,4,C.sun)+P('M60,40 L108,40 M97,29 L108,40 L97,51','none',LL,5);
/** 다시 하기 0 0 200 200. 글자는 HTML 로 아래 30px 자리에 */
export const retryIcon=()=>El(100,105,92,92,'#0F4D50',null)+El(100,98,92,92,C.tealD,INK,5)+G(A('a-turn',P('M33,-19 A38,38 0 1 0 38,6','none',WHITE,13)+P('M14,-14 L42,-10 L42,-40 Z',WHITE,WHITE,7)),100,84,.98);
/** 0 0 44 44 */
export const closeIcon=()=>El(22,22,21,21,WHITE,'#6F8794',2)+P('M15,15 L29,29 M29,15 L15,29','none',INK,3.5);
/** 0 0 68 68 */
export const speakerIcon=()=>P('M10,26 L22,26 L36,12 L36,56 L22,42 L10,42 Z',C.teal,INK,5)+P('M45,24 Q52,34 45,44 M53,16 Q66,34 53,52','none',INK,5);
/** 중심 0,0, 반지름 약 30 */
export const moonIcon=()=>P('M10,-28 A28,28 0 1 0 30,12 A23,23 0 0 1 10,-28 Z',C.mustard,INK,5);
