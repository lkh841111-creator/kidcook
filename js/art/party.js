// 축하 장식: 가랜드, 하트, 별
import {INK,WHITE,C,P,El,R,G,A,n1,smooth} from './base.js';
const FL=['#F2836A','#F4B52E','#7DB9A8','#8DA7DC','#EFA0B4'];
/** 삼각 깃발 줄. 폭 w, 가운데가 sag 만큼 처진다 */
export function garland(w,{sag=34,n=Math.max(5,Math.round(w/52)),size=1,line='#8FAFC0',edge=null}={}){
  const y=k=>4*sag*k*(1-k); let o=P(`M0,0 Q${n1(w/2)},${n1(sag*2)} ${n1(w)},0`,'none',line,3*size);
  for(let i=0;i<n;i++){const k=(i+.5)/n,x=w*k,a=Math.atan2(4*sag*(1-2*k),w)*180/Math.PI,s=Math.min(size,w/n/44);
    o+=`<g transform="translate(${n1(x)} ${n1(y(k))}) rotate(${n1(a)})">${A('a-flag',P(`M${n1(-19*s)},0 L${n1(19*s)},0 L0,${n1(38*s)} Z`,FL[i%5],edge||FL[i%5],edge?4*size:5*size)+(i%2?El(0,n1(12*s),n1(4.5*s),n1(4.5*s),WHITE,null):P(`M${n1(-9*s)},${n1(9*s)} L${n1(9*s)},${n1(9*s)}`,'none',WHITE,n1(4*s))),`--i:${i}`)}</g>`;}
  return o;
}
/** 화면 위쪽에 거는 가랜드. 화면 크기에 맞춰 깃발 크기를 정한다 */
export const topGarland=(w,h,y=0)=>{const s=Math.max(.72,Math.min(1.4,w/520,h/520));return G(garland(w+20,{sag:Math.min(40,h*.05),size:s,n:Math.round(w/(50*s))}),-10,y-2);};
/** 중심 0,0, 반지름 약 42 */
export const heart=(f='#F2836A')=>P('M0,38 C-60,0 -44,-40 -18,-38 C-8,-37 -2,-30 0,-22 C2,-30 8,-37 18,-38 C44,-40 60,0 0,38 Z',f,INK,6)+P('M-28,-10 Q-28,-22 -18,-25','none',WHITE,6,'opacity=".75"');
const STAR=smooth(Array.from({length:10},(_,i)=>{const a=-Math.PI/2+i*Math.PI/5,r=i%2?23:43;return[r*Math.cos(a),r*Math.sin(a)+2]}));
export const star=(f='#FFD54A')=>P(STAR,f,INK,6)+P('M-14,-6 Q-8,-18 -2,-22','none',WHITE,5,'opacity=".8"');
export const sparkle=(f=WHITE)=>P('M0,-40 C5,-10 10,-5 40,0 C10,5 5,10 0,40 C-5,10 -10,5 -40,0 C-10,-5 -5,-10 0,-40 Z',f,null);
