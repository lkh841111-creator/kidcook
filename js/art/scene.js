// 배경과 가구. 상자 기준(왼쪽 위 0,0)
import {INK,WHITE,C,P,El,R,G,A,uid} from './base.js';
import {head,hat,paw} from './characters.js';
import {silhouette,motif,prep} from './food.js';
const T=C.tint,LT=C.light,f0=v=>Math.round(v);

export function windowPic(x,y,s=1,{sky='#EAF6F6',night=false}={}){
  const f=night?C.nightL:T; let o=R(0,0,150,130,18,f)+R(11,11,128,108,10,night&&sky==='#EAF6F6'?'#2F3963':sky);
  if(night) o+=P('M92,26 A30,30 0 1 0 116,66 A24,24 0 0 1 92,26 Z','#FFE9A8',null)+A('a-stars',[[34,36],[52,70],[28,90],[110,96]].map(([a,b])=>El(a,b,3,3,'#FFE9A8',null)).join(''));
  else o+=P('M11,100 Q50,62 84,92 Q110,72 139,96 L139,109 Q139,119 129,119 L21,119 Q11,119 11,109 Z','#CFE6DC',null)+El(108,40,13,13,'#FFF3C9',null);
  return G(o+R(70,8,10,114,3,f)+R(-10,122,170,14,7,f),x,y,s);
}
export function shelf(x,y,w,s=1){
  let o=R(0,0,w,12,6,T);
  for(let i=14,k=0;i<w-50;i+=56,k++){
    if(k%3===0) o+=R(i,-46,36,46,8,T)+R(i+4,-56,28,12,5,LT)+R(i+7,-32,22,18,4,LT);
    else if(k%3===1) o+=P(`M${i},-24 L${i+44},-24 Q${i+40},0 ${i+28},0 L${i+16},0 Q${i+4},0 ${i},-24 Z`,T,null)+El(i+22,-26,22,5,LT,null);
    else o+=R(i+4,-34,28,34,6,T)+[[-10,2,-30],[0,-6,0],[10,2,30]].map(([a,b,r])=>El(i+18+a,b-46,9,14,T,null,7,`transform="rotate(${r} ${i+18+a} ${b-46})"`)).join('');
  }
  return G(o,x,y,s);
}
export function pans(x,y,s=1,n=3){
  let o=R(0,0,30+n*52,9,4.5,T);
  for(let i=0;i<n;i++){const c=38+i*52; o+=R(c-4,6,8,36,4,T)+(i%2===0?El(c,60,21,21,T,null)+El(c,60,13,13,LT,null):P(`M${c-18},44 L${c+18},44 Q${c+18},74 ${c},74 Q${c-18},74 ${c-18},44 Z`,T,null));}
  return G(o,x,y,s);
}
/** 조리대 위 옅은 밀대와 그릇 */
export function counterDeco(x,y,g=250){
  return G(R(-76,-20,152,40,20,C.counter2)+R(-104,-8,34,16,8,C.counter2)+R(70,-8,34,16,8,C.counter2),x,y,1,-6)+G(P('M-46,-30 L46,-30 Q50,36 28,40 L-28,40 Q-50,36 -46,-30 Z',C.counter2,null)+El(0,-30,46,13,'#C6DEE6',null),x+g,y-6);
}
function tiles(w,h,step=64){
  let d='',j=0;
  for(let y=step;y<h;y+=step) d+=`M0,${y}H${f0(w)}`;
  for(let y=0;y<h;y+=step,j++) for(let x=j%2?step/2:step;x<=w;x+=step) d+=`M${x},${y}V${f0(Math.min(y+step,h))}`;
  return P(d,'none',C.tile,2.5);
}
// 화면별 조리대 높이(세로, 가로)와 장식. k: 큰 화면에서 장식 크기
const SC={
  title:[.425,.36,(w,h,c,k,l)=>windowPic(l?w*.04:-60*k,l?(h>500?c*.1:-64):86*k,.95*k)+pans(w-98*k,(l?16:70)*k,.8*k,2)+shelf(w-94*k,c-(l?14:56)*k,120,.9*k)],
  prep:[.452,.55,(w,h,c,k)=>windowPic(w-110*k,-40*k,.9*k)+shelf(84*k,50*k,180,.9*k)],
  sauce:[.265,.32,(w,h,c,k,l)=>windowPic(w-114*k,(l&&h<500?-46:20)*k,.85*k)+shelf(-10,140*k,96,.8*k)],
  topping:[.264,.4,(w,h,c,k,l)=>l?(h>500?windowPic(24,96)+pans(w*.605,24,1.1,3)+shelf(w-184,84,170,1.05):shelf(-20,112,100,.8)+windowPic(w/2-4,-60,.7)):shelf(-20,140*k,90,.8*k)+windowPic(w-60*k,30*k,.7*k)],
  bake:[.497,.5,(w,h,c,k,l)=>windowPic((l?-40:-70)*k,(l?(h>500?50:-30):110)*k,.9*k)+pans(w-60*k,84*k,.8*k,2)],
  share:[.452,.36,(w,h,c,k,l)=>l?(h>500?windowPic(w*.645,-70,1.2)+shelf(w-174,96,160,1.05):windowPic(w*.7,-90,1.1)):shelf(-24,262*k,80,.8*k)],
  finish:[.708,.72,(w,h,c,k)=>windowPic(w/2-75*k,(w>h?14:72)*k,k,{sky:'#FFE3C2'})+shelf(-24,190*k,110,.85*k)+pans(w-90*k,84*k,.85*k,2)],
};
const clipBox=(w,h,o)=>{const id=uid('rm');return `<clipPath id="${id}"><path d="M0,0H${w}V${h}H0Z"/></clipPath><g clip-path="url(#${id})">${o}</g>`;};
/** 화면 전체 배경. scene: title|prep|sauce|topping|bake|share|finish. counterY 를 주면 그 높이에 조리대 */
export function room(w,h,{night=false,counterY,scene='topping',deco=true}={}){
  const l=w>=h,k=Math.max(1,Math.min(1.6,Math.min(w,h)/390));
  if(night){
    const st=[[.17,.08,2.5],[.255,.044,2],[.354,.094,2.5],[.45,.05,2],[.894,.0875,2.5],[.08,.2,2],[.93,.24,2]];
    return clipBox(w,h,R(0,0,w,h,0,C.night)+(l?windowPic(w-262*k,-58*k,.8*k,{night}):windowPic(w-176*k,-26*k,.9*k,{night}))+A('a-stars',st.map(([x,y,r])=>El(f0(x*w),f0(y*h),r*k,r*k,'#7C89B8',null)).join(''))+R(0,h-(l?46*k:64*k),w,(l?46:64)*k,0,C.nightD));
  }
  const S=SC[scene]||SC.topping,c=Math.max(0,Math.min(h,counterY??f0(h*S[l?1:0])));
  let o=R(0,0,w,h,0,C.wall)+tiles(w,c)+(deco?S[2](w,h,c,k,l):'')+R(0,c,w,h-c,0,C.counter)+R(0,c,w,12,0,'#C6DEE6');
  if(deco&&w>700&&h-c>260&&scene!=='finish') o+=counterDeco(l?w*.68:116,l?h-70:h-74,l?220:w-228);
  return clipBox(w,h,o);
}
export function board(w,h){
  const y=k=>f0(h*k),m=k=>f0(w*k);
  return R(4,12,w-8,h-14,40,'#A9682F')+R(4,4,w-8,h-18,40,C.wood,INK,5)+P(`M30,${y(.24)} Q${m(.4)},${y(.2)} ${w-30},${y(.26)} M30,${y(.5)} Q${m(.5)},${y(.55)} ${w-30},${y(.49)} M30,${y(.76)} Q${m(.6)},${y(.72)} ${w-30},${y(.78)}`,'none','#D69351',5)+R(w/2-38,20,76,20,10,'#A9682F',INK,5);
}
/** 그릇 안 세 자리: pos [x,y,기울기], s 빈 자리표 크기, k 썬 조각 모음(prep 3) 크기 */
export function bowlPiles(w,h){
  const tri=h>w*.7,gap=Math.min(w*.246,150),s=tri?.5*Math.min(w,h)/160:Math.min(.72*h/128,gap/118);
  const pos=tri?[[w/2,h*.29,-4],[w*.31,h*.6,-8],[w*.69,h*.6,8]]:[[w/2-gap,h/2-7,-9],[w/2,h/2-2,3],[w/2+gap,h/2-7,8]];
  return {pos,s,k:s*.42};
}
/** 재료 그릇. filled: 담긴 재료 id 배열(또는 [참,거짓,거짓]). 담긴 것은 아이가 썬 조각 모음으로 보인다 */
export function bowl(w,h,filled=[]){
  const ids=['tomato','mushroom','paprika'],on=(k,i)=>filled.includes(k)||filled[i]===true,{pos,s,k:ks}=bowlPiles(w,h);
  const cut=k=>prep(k,3).replaceAll('#C68243','#C3D2DB'); // 도마 위 그림자를 그릇 위 그림자로
  return R(4,16,w-8,h-20,(h-20)/2,C.prop,null,5,'fill-opacity=".55"')+R(4,6,w-8,h-22,(h-22)/2,WHITE,'#8FAFBF',3)+R(17,17,w-34,h-46,(h-46)/2,'#E3ECF1')+ids.map((k,i)=>G(on(k,i)?cut(k):silhouette(k),pos[i][0],pos[i][1],on(k,i)?ks:s,pos[i][2])).join('');
}
/** 식탁. top: 상판 두께 */
export function table(w,h,{top=Math.min(40,h),color='#BCD5DF'}={}){
  return (h>top?R(14,top*.5,w-28,h-top*.5,Math.min(14,h/4),color):'')+R(0,top*.15,w,top,Math.min(24,top/2),C.counter2)+R(0,0,w,top,Math.min(24,top/2),'#EEF5F6',C.prop,3);
}
const WD='#A98A8E',WL='#C4A5A3',PIL='#F3F1FA';
const sleeper=(k,i,x,y,s,t)=>G(A('a-sleeper',head(k,'sleep',{hat:false}),`--i:${i}`),x,y,s,t);
const paws2=(k,x,y,s)=>[-30,30].map(dx=>G(paw(k,.88),x+dx*s*1.5,y,s)).join('');
const PALS=[['#F2B7A0','#8FB7C9','#F3D48B','#A9B7DE'],['#8FC3B4','#E9A3A0','#B7B3E0','#F1C98C']],MO=['mushroom','cheese','paprika'];
function quilt(w,h,pal,sd){
  const cw=w/4,n=Math.max(1,Math.round(h/cw)),ch=h/n; let o='';
  for(let r=0;r<n;r++)for(let c=0;c<4;c++){o+=R(c*cw,r*ch,cw+1,ch+1,0,pal[(c+r*2+sd)%4]); if((c+r+sd)%2===0)o+=G(motif(MO[(c+r)%3]),(c+.5)*cw,(r+.5)*ch,.42*cw/84);}
  return o;
}
function bunk(w,h){ // 2층 침대. 위: 토끼·고양이, 아래: 강아지·곰
  const ph=h/2,s=Math.min(.72,ph/330),r1=w-14;
  let o=R(2,0,20,h,10,WL,INK,5)+R(w-22,0,20,h,10,WL,INK,5);
  [['rabbit','cat'],['dog','bear']].forEach(([a,b],r)=>{
    const y=r*ph,hy=y+ph*.5-8,q=y+ph*.5+58*s,qh=y+ph-16-q,id=uid('bq'),X=[[a,w*.29,-7],[b,w*.71,7]];
    if(r) o+=P(`M${f0(w*.49)},${f0(ph-18)}V${f0(ph*1.05)}`,'none',WL,5)+G(A('a-hat',hat()),w*.48,ph*1.28,.42*ph/290);
    o+=R(20,y+ph*.4,w-40,ph*.44,20,'#D9DFF0');
    o+=X.map(([,x,t])=>G(R(-122,-46,244,126,48,PIL,INK,7),x,hy,s,t)).join('')+X.map(([k,x,t],i)=>sleeper(k,r*2+i,x,hy,s,t)).join('');
    const hem=`M14,${f0(q+16)} Q${f0(w/4)},${f0(q-8)} ${f0(w/2)},${f0(q+10)} Q${f0(w*.75)},${f0(q+24)} ${r1},${f0(q+4)}`,e=y+ph;
    const qp=`${hem} L${r1},${f0(e-22)} Q${r1},${f0(e-12)} ${w-26},${f0(e-12)} L26,${f0(e-12)} Q14,${f0(e-12)} 14,${f0(e-22)} Z`;
    o+=`<clipPath id="${id}"><path d="${qp}"/></clipPath><g clip-path="url(#${id})">${G(quilt(w-28,qh+14,PALS[r],r),14,q-8)}</g>`+P(qp,'none',INK,5)+P(hem,'none',INK,21)+P(hem,'none',PIL,12)+R(12,e-30,w-24,22,9,WD,INK,5)+X.map(([k,x])=>paws2(k,x,q+8,s)).join('');
  });
  return o;
}
function widebed(w,h){ // 넷이 나란히 눕는 침대. 583×288 기준
  const u=w/583,s=.6*u,by=h-26*u,hy=h*.5,q=hy+58*s,e=16*u,r=f0,id=uid('wq');
  let o=R(26*u,by-6*u,24*u,30*u,8*u,WD,INK,5)+R(w-50*u,by-6*u,24*u,30*u,8*u,WD,INK,5)+P(`M${r(e)},${r(by-16*u)} L${r(e)},${r(h*.42)} Q${r(e)},${r(h*.2)} ${r(w*.16)},${r(h*.2)} Q${r(w*.5)},${r(h*.07)} ${r(w*.84)},${r(h*.2)} Q${r(w-e)},${r(h*.2)} ${r(w-e)},${r(h*.42)} L${r(w-e)},${r(by-16*u)} Z`,WL,INK,5)+R(e+14*u,hy,w-2*e-28*u,by-hy,14*u,'#D9DFF0');
  const X=[['rabbit',.143,-5],['cat',.381,4],['dog',.619,-4],['bear',.857,5]];
  o+=X.map(([,f,t])=>G(R(-114,-40,228,122,46,PIL,INK,7),w*f,hy,s,t)).join('')+X.map(([k,f,t],i)=>sleeper(k,i,w*f,hy,s,t)).join('');
  const hem=`M14,${r(q+14*u)} Q${r(w*.25)},${r(q-6*u)} ${r(w*.5)},${r(q+8*u)} Q${r(w*.75)},${r(q+20*u)} ${r(w-14)},${r(q+4*u)}`,qp=`${hem} L${r(w-14)},${r(by-12*u)} Q${r(w-14)},${r(by)} ${r(w-26)},${r(by)} L26,${r(by)} Q14,${r(by)} 14,${r(by-12*u)} Z`,cw=(w-16)/8;
  let qq=''; [...PALS[0],...PALS[1]].forEach((p,i)=>{qq+=R(8+i*cw,q-10*u,cw+1,by-q+12*u,0,p); if(i%2===0)qq+=G(motif(MO[(i/2)%3]),8+(i+.5)*cw,(q+by)/2+10*u,.44*u);});
  return o+`<clipPath id="${id}"><path d="${qp}"/></clipPath><g clip-path="url(#${id})">${qq}</g>`+P(qp,'none',INK,5)+P(hem,'none',INK,21*u)+P(hem,'none',PIL,12*u)+X.map(([k,f])=>paws2(k,w*f,q+8*u,s)).join('')+G(A('a-hat',hat()),w-52*u,h*.3+16*u,.36*u,14);
}
/** 잠자는 넷이 든 침대. 상자(w×h) 안에 비율을 지켜 맞춘다. wide 를 안 주면 가로로 길 때 넓은 침대 */
export function bed(w,h,{wide=w>=h}={}){
  if(wide){const k=Math.min(w/583,h/288),H=Math.max(288,Math.min(327,h/k));return G(widebed(583,H),(w-583*k)/2,(h-H*k)*.7,k);}
  const k=Math.min(w/358,h/400),W=Math.min(470,w/k),H=Math.min(620,h/k);
  return G(bunk(W,H),(w-W*k)/2,(h-H*k)*.6,k);
}
