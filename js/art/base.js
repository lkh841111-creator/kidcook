// 그림 공용 도구. 모든 그림은 여기의 P/El/R/G 로만 만든다.
export const INK='#3A2540', CREAM='#FFF6E2', WHITE='#FFFDF8';
export const C={ink:INK,cream:CREAM,white:WHITE,
  wall:'#D5E8EC',tile:'#C6DEE4',tint:'#BAD6DE',light:'#E6F2F4',counter:'#B3D0DA',counter2:'#A5C5D1',prop:'#8FAFC0',
  bear:'#B06A3E',bearD:'#8E4F2E',muz:'#FBE3C0',teal:'#1F8689',tealD:'#176669',coral:'#EA5A3F',cheek:'#F2836A',
  rabbit:'#F8F0EE',rabbitIn:'#F3AFA8',mustard:'#F4B52E',cat:'#8386B0',catD:'#5F6290',catM:'#F1EDF6',
  dog:'#F0C78C',dogD:'#8A4F38',green:'#5BA552',greenD:'#34773A',
  dough:'#FBE6B8',crust:'#EDBB6C',crustB:'#DD9641',crustD:'#B96F2B',sauce:'#D9482B',sauceL:'#EE6A47',sauceB:'#C23F25',sauceBL:'#D45A38',
  cheese:'#FFCB3D',cheeseL:'#FFE58A',cheeseD:'#E89F1C',
  mush:'#C08A60',mushF:'#FFF0D6',tomato:'#E8412E',flesh:'#F98A68',wood:'#E2A565',woodD:'#C98546',well:'#6B9AD0',wellD:'#456FA6',sun:'#FFD54A',
  night:'#4B5786',nightD:'#3E4873',nightL:'#5E6B9C',adultBg:'#E3EEF2'};
let _n=0;
/** 매번 다른 SVG id */
export const uid=(p='a')=>`${p}-${(++_n).toString(36)}`;
export const n1=v=>+v.toFixed(1);
const st=(s,w)=>s?` stroke="${s}" stroke-width="${w}"`:'';
const ex=e=>e?' '+e:'';
// 선 끝·모서리 둥글게는 wrap() 의 <svg> 속성과 art.css 에서 물려받는다.
export const P=(d,f='none',s=INK,w=7,e='')=>`<path d="${d}" fill="${f}"${st(s,w)}${ex(e)}/>`;
export const El=(x,y,rx,ry,f,s=INK,w=7,e='')=>`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${f}"${st(s,w)}${ex(e)}/>`;
export const R=(x,y,w,h,r,f,s=null,sw=5,e='')=>`<rect x="${n1(x)}" y="${n1(y)}" width="${n1(w)}" height="${n1(h)}" rx="${n1(r)}" fill="${f}"${st(s,sw)}${ex(e)}/>`;
export const G=(inner,x=0,y=0,s=1,r=0,e='')=>{
  const t=[(x||y)&&`translate(${+x.toFixed(2)} ${+y.toFixed(2)})`,r&&`rotate(${r})`,s!==1&&`scale(${+s.toFixed(4)})`].filter(Boolean).join(' ');
  return `<g${t?` transform="${t}"`:''}${ex(e)}>${inner}</g>`;
};
/** 움직이는 부품: 좌표 변환 없이 class 만. CSS transform 이 속성을 덮어쓰지 않게 G 와 겹치지 않는다. */
export const A=(cls,inner,style='')=>`<g class="${cls}"${style?` style="${style}"`:''}>${inner}</g>`;
export const limb=(d,w,f)=>P(d,'none',INK,w+7)+P(d,'none',f,w-7);
export function smooth(p){
  const n=p.length; let d=`M${n1(p[0][0])},${n1(p[0][1])}`;
  for(let i=0;i<n;i++){
    const a=p[(i+n-1)%n],b=p[i],c=p[(i+1)%n],e=p[(i+2)%n];
    d+=`C${n1(b[0]+(c[0]-a[0])/6)},${n1(b[1]+(c[1]-a[1])/6)} ${n1(c[0]-(e[0]-b[0])/6)},${n1(c[1]-(e[1]-b[1])/6)} ${n1(c[0])},${n1(c[1])}`;
  }
  return d+'Z';
}
export function wob(r,seed=1,amp=.012,n=14){
  return smooth(Array.from({length:n},(_,i)=>{const a=2*Math.PI*i/n,k=1+amp*(Math.sin(3*a+seed)+Math.sin(5*a+2.3*seed));return[r*k*Math.cos(a),r*k*Math.sin(a)]}));
}
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/"/g,'&quot;').replace(/</g,'&lt;');
/** <g> 조각을 완성된 <svg> 로. */
export function wrap(inner,viewBox,{label='',cls=''}={}){
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" width="100%" height="100%"${cls?` class="${esc(cls)}"`:''} ${label?`role="img" aria-label="${esc(label)}"`:'aria-hidden="true"'} stroke-linejoin="round" stroke-linecap="round" style="overflow:visible;display:block">${inner}</svg>`;
}
