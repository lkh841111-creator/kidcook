// 케이크, 조각, 컵을 든 그림, 선택 카드 그림
import {INK,CREAM,WHITE,C,P,El,R,G,A,wob,uid,n1,smooth} from './base.js';
import {topping,samplePizza,slice,whole} from './food.js';
import {mix2,cup} from './tools2.js';
const SP='#F6CF86',SPD='#E3A955';
const light=(c,t=.45)=>mix2(c,'#FFFFFF',t),dark=(c,t=.16)=>mix2(c,'#8A5638',t);
/** 위에서 본 케이크 바탕(반지름 200). 굽기 전은 틀에 담긴 반죽 */
export function cakeBase({baked=false,color='#FFE3A0'}={}){
  if(!baked) return P(wob(197,1,.001),'#A9BCC9',INK,9)+El(0,0,183,183,'#DCE8EE',null)+P('M-160,-84 Q-120,-158 -40,-176','none',WHITE,11)+El(0,0,170,170,'#8FA9BA',INK,6)+P(wob(165,3,.006),color,null)+P('M-96,-60 Q-60,-112 2,-112 M-40,20 C-30,-26 50,-26 52,16 C52,48 2,54 -2,26 M70,92 Q106,66 114,24','none',light(color,.55),10);
  return P(wob(196,1,.006),'#D99A4A',INK,9)+P(wob(181,2,.01),'#EDB662',null)+P(wob(168,4,.012),SP,null)+P('M-112,-62 Q-74,-124 -6,-128','none','#FFE7B5',13)+[[-90,40,9],[60,-70,8],[20,30,10],[-20,110,8],[100,40,9],[-50,-30,7],[70,110,8],[-120,-10,6],[10,-96,6],[124,-20,6]].map(([x,y,r])=>El(x,y,r,n1(r*.7),SPD,null)).join('')+P('M-166,70 Q-130,142 -60,170 M168,58 Q150,112 112,142','none','#C4812F',9);
}
const SCAL=(()=>{const n=18,p=[];for(let i=0;i<n*2;i++){const a=Math.PI*i/n,r=i%2?157:170;p.push([r*Math.cos(a),r*Math.sin(a)]);}return smooth(p);})();
/** 가득 바른 크림. 첫 path=모양, 둘째=윤기 줄 */
export const creamFull=({color='#FFF6EA',shine=light(color,.6)}={})=>P(SCAL,color,null)+P('M-108,-50 Q-72,-118 2,-120 M-56,0 Q-22,-54 40,-42 M-92,76 Q-34,128 52,104 M114,-26 Q124,20 100,62','none',shine,12);

const spread=(n,w)=>Array.from({length:n},(_,i)=>n===1?0:-w/2+w*i/(n-1));
const CY=-30,CH=78;
const candlePos=n=>spread(n,[0,0,110,150,186,204,214][n]??214).map((x,i)=>({x:n1(x),y:CY-12+(i%2?14:-2)}));
/** 불꽃 가운데 좌표(VB.pizza) */
export const candleAt=n=>candlePos(n).map(({x,y})=>({x,y:y-CH-25}));
const CCOL=['#F2836A','#6B9AD0','#F4B52E','#5BA552','#8F7CC8','#EE6F92'];
const flame=()=>A('a-flame',El(0,-16,24,27,'#FFE9A8',null,0,'fill-opacity=".55"')+P('M0,-38 C14,-22 15,-4 0,0 C-15,-4 -14,-22 0,-38 Z','#FFB02E',INK,4.5)+P('M0,-20 C6,-12 6,-5 0,-3 C-6,-5 -6,-12 0,-20 Z','#FFF0B4',null));
const candle=(x,y,i,on)=>`<g class="a-candle" data-i="${i}">`+R(x-9,y-CH,18,CH,7,CCOL[i%6],INK,5.5)+P(`M${n1(x-6)},${y-CH+24} L${n1(x+6)},${y-CH+14} M${n1(x-6)},${y-CH+44} L${n1(x+6)},${y-CH+34} M${n1(x-6)},${y-CH+64} L${n1(x+6)},${y-CH+54}`,'none',WHITE,5)+P(`M${x},${y-CH} L${x},${y-CH-9}`,'none',INK,5)+(on?G(flame(),x,y-CH-6):'')+'</g>';
const drip=(x0,x1,y,f)=>{let d=`M${x0},${y-14} L${x0},${y+14}`;const n=7,w=(x1-x0)/n,L=[34,20,40,24,44,20,32];for(let i=0;i<n;i++){const a=x0+i*w,b=a+w;d+=` C${n1(a+1)},${y+L[i]+14} ${n1(b-1)},${y+L[i]+14} ${n1(b)},${y+16}`;}return P(d+` L${x1},${y-14} Z`,f,INK,6.5);};
/** 정면에서 본 케이크. lit[i] 가 참인 초에 불꽃 */
export function cakeSide({color='#FFF6EA',items=[],candles=0,lit=[]}={}){
  const ids=items.map(i=>i.id??i),L=light(color,.5),W=152,top=CY,bot=142,it=k=>ids[k%ids.length],id=uid('cs'),body=`M${-W},${top} L${-W},${bot-10} C${-W+6},${bot+22} ${W-6},${bot+22} ${W},${bot-10} L${W},${top} Z`,band=k=>`M${-W-10},${top+k} C${-W+40},${top+k+24} ${W-40},${top+k+24} ${W+10},${top+k}`;
  let o=El(0,186,150,12,'#3A2540',null,0,'fill-opacity=".14"')+P('M-46,166 L46,166 L58,190 Q0,200 -58,190 Z','#DDE8F0',INK,7)+El(0,154,198,28,C.prop,INK,7)+El(0,147,198,28,WHITE,INK,7)+P('M-168,140 Q-120,126 -60,124','none','#DDE8F0',6);
  // 시트
  o+=P(body,SP,null)+P(`M${W-34},${top+20} L${W-4},${top+10} L${W-4},${bot-8} Q${W-16},${bot+4} ${W-40},${bot+6} Z`,SPD,null,0,'fill-opacity=".55"')
    +`<clipPath id="${id}"><path d="${body}"/></clipPath><g clip-path="url(#${id})">${P(band(95),'none',dark(color,.3),30)+P(band(93),'none',color,25)+P(band(87),'none',L,5)}</g>`+P(body,'none',INK,7)
    +[[-118,138],[-60,150],[0,142],[64,151],[116,136],[-90,70],[92,72]].map(([x,y])=>El(x,y-4,5,3.6,SPD,null)).join('');
  if(ids.length) o+=[-104,-36,34,102].map((x,i)=>G(topping(it(i)),x,top+104+(i===1||i===2?6:0),.42,[-8,6,-4,10][i])).join('');
  // 크림과 윗면
  o+=drip(-W,W,top+12,color)+El(0,top,W,44,color,INK,7)+El(0,top-3,W-22,31,L,null,0,'fill-opacity=".7"')+P(`M${-W+18},${top-10} Q${-W+44},${top-30} -62,${top-35}`,'none',WHITE,7)+P(`M${-W+16},${top+30} L${-W+16},${top+44}`,'none',L,8);
  // 뒤쪽 짤주머니 크림, 초, 앞쪽 토핑
  const puff=(x,y,s=1)=>G(P('M-19,10 C-28,-4 -14,-12 -10,-14 C-8,-24 -2,-28 2,-32 C4,-24 12,-22 11,-14 C22,-10 27,2 19,10 Q0,19 -19,10 Z',L,INK,5)+P('M-10,-2 Q0,4 12,-3','none',color==='#FFF6EA'?'#F0D9BC':color,4.5),x,y,s);
  const cs=candlePos(candles).map((c,i)=>({...c,i})).sort((a,b)=>a.y-b.y);
  if(!candles) o+=[-96,-34,34,96].map((x,i)=>puff(x,top-20+(i%3?-8:0))).join('')+(ids.length?G(topping(it(0)),-66,top-34,.66,-10)+G(topping(it(1)),0,top-44,.72)+G(topping(it(2)),66,top-34,.66,10):'');
  o+=cs.map(c=>candle(c.x,c.y,c.i,!!lit[c.i])).join('');
  o+=[-122,-62,0,62,122].map((x,i)=>ids.length&&i%2?G(topping(it(i>>1)),x,top+22,.6,x/9):puff(x,top+18+(Math.abs(x)>100?-12:8),.92)).join('');
  return A('a-cake',o);
}
/** 촛불을 끈 뒤 연기 한 줄기(VB.steam) */
export const smoke=()=>A('a-steam a-smoke',P('M0,0 C-12,-14 12,-26 2,-44 C-10,-60 10,-70 2,-90','none','#9FB0BC',8)+P('M0,0 C-12,-14 12,-26 2,-44 C-10,-60 10,-70 2,-90','none','#E6EEF2',4));

// ---------------------------------------------------------------- 손에 든 것. heldSlice 와 같은 크기: 뾰족한 끝 0,0, 아래 끝 약 112
export function heldCake(ids=[],{color='#FFF6EA'}={}){
  const it=(ids||[]).map(i=>i.id??i),L=light(color,.55),D=dark(color,.28),pos=[[-28,50,.4,-8],[26,52,.4,10],[2,25,.3,0]];
  const W='M-68,56 L-65,108 Q0,142 65,108 L68,56 Q0,90 -68,56 Z',id=uid('hk');
  let o=P(W,SP,null)+`<clipPath id="${id}"><path d="${W}"/></clipPath><g clip-path="url(#${id})">`+P('M34,60 H80 V130 H30 Z',SPD,null,0,'fill-opacity=".45"')+P('M-72,88 Q0,124 72,88','none',D,15)+P('M-72,87 Q0,123 72,87','none',color,11)+'</g>'+P(W,'none',INK,6.5);
  // 윗면 크림이 도톰하게 흘러내린 가장자리
  o+=P('M-14,8 Q0,-7 14,8 L69,55 C73,64 68,74 58,71 C52,82 36,86 29,77 C20,90 -2,92 -9,81 C-18,92 -38,88 -41,76 C-52,82 -66,76 -69,64 C-71,60 -71,57 -69,55 Z',color,INK,6.5)+P('M-8,15 Q0,7 8,15 L52,54 Q0,74 -52,54 Z',L,null,0,'fill-opacity=".8"');
  return A('a-heldcake',o+it.slice(0,3).map((k,i)=>G(topping(k),...pos[i])).join(''));
}
export function heldCup({color='#F0566B',garnish=null,level=1}={}){
  level=Math.max(0,Math.min(1,level)); const id=uid('hc'),y=n1(108-78*level),l=light(color,.42),GL='M-42,20 L42,20 L34,104 Q33,114 23,114 L-23,114 Q-33,114 -34,104 Z';
  let o=P(GL,'#EAF6FA',null)+P('M-4,100 L0,-18','none',INK,15)+P('M-4,100 L0,-18','none',WHITE,7.5)+P('M-3.5,88 L-3,78 M-2.8,66 L-2.4,56 M-2,44 L-1.6,34 M-1,22 L-.6,12 M-.2,0 L0,-10','none',C.coral,7.5);
  o+=`<clipPath id="${id}"><path d="${GL}"/></clipPath><g clip-path="url(#${id})">`+(level>0?A('a-juice',P(`M-56,${y} Q-42,${n1(y-5)} -28,${y} T0,${y} T28,${y} T56,${y} V120 H-56 Z`,color,null,0,'fill-opacity=".93"')+P(`M-56,${y} Q-42,${n1(y-5)} -28,${y} T0,${y} T28,${y} T56,${y}`,'none',l,5)):'')+'</g>';
  o+=P('M-29,34 L-24,80','none',WHITE,7,'opacity=".85"')+P(GL,'none',INK,6)+P('M-41,20 L41,20','none',INK,9)+P('M-39,20 L39,20','none',WHITE,3);
  return A('a-heldcup',o+(garnish?G(topping(garnish),36,18,.42,12):''));
}
const P34='M0,0 L210,0 L210,-210 L-210,-210 L-210,210 L0,210 Z';
const ICE=(x,y)=>G(R(-13,-13,26,26,6,'#FFFFFF','#FFFFFF',2,'fill-opacity=".38" stroke-opacity=".7"'),x-14,y,1,14)+G(R(-12,-12,24,24,6,'#FFFFFF','#FFFFFF',2,'fill-opacity=".34" stroke-opacity=".7"'),x+20,y+7,1,-16);
/** 요리 선택 카드 그림(-100 -100 200 200) */
export function dishThumb(id='pizza'){
  const sh=(x,y,a,b)=>El(x,y,a,b,'#3A2540',null,0,'fill-opacity=".15"');
  if(id==='juice') return A('a-thumb d-juice',G(cup({level:.88,color:'#FF9F2E',garnish:'orange',straw:true}),-36,-104,.84)+G(cup({level:.86,color:'#F0566B',garnish:'strawberry',straw:true}),-122,-92,.92)+ICE(-50,-20)+sh(6,90,26,6)+sh(66,84,30,6)+G(whole('orange'),66,58,.56)+G(whole('strawberry'),16,66,.5,-12));
  if(id==='cake') return A('a-thumb d-cake',G(cakeSide({color:'#FFD3DC',items:['strawberry','blueberry','star'],candles:3,lit:[1,1,1]}),0,8,.485)+sh(-78,88,22,5)+G(whole('strawberry'),-76,70,.42,-10)+G(whole('blueberry'),76,74,.38,8));
  // 한 조각을 살짝 꺼내 치즈가 죽 늘어난다
  const pz=samplePizza({n:8,baked:true,size:.8,herb:false}),ci=uid('dt'),D=P34,hole='M0,0 L196,0 M0,0 L0,196',web='M30,-10 Q52,16 54,46 L84,46 Q80,17 100,15 Q118,17 116,46 L146,46 Q146,16 178,-10 Z',gum=(f='')=>`<g${f}>${P(web,'#FFD257',null)+P('M34,-6 Q52,16 54,46 M84,46 Q80,17 100,15 Q118,17 116,46 M146,46 Q146,14 176,-6','none',INK,8)+P('M54,2 Q66,16 68,34 M140,4 Q130,18 131,38','none','#FFF0B4',7)}</g>`;
  return A('a-thumb d-pizza',sh(-4,6,94,92)+G(`<clipPath id="${ci}"><path d="${D}"/></clipPath><g clip-path="url(#${ci})">${pz}</g>`+P(hole,'none',INK,9)+gum()+gum(' transform="matrix(0 1 1 0 0 0)"')+G(slice(3,pz),34,38),-10,-10,.455));
}
