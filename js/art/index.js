// 그림 모듈 입구. 모든 함수는 바깥 <svg> 없는 문자열을 돌려준다(wrap 만 완성 <svg>).
export {INK,CREAM,WHITE,C,uid,wrap,G} from './base.js';
export {head,bust,bear,friend,mouth,paw,hat,mitt,FUR} from './characters.js';
export {topping,prep,silhouette,whole,dough,sauceFull,samplePizza,slice,wedge,heldSlice,cheeseString,plate,crumbs,spoon} from './food.js';
export {bell,tray,glow,hand,tapRings,steam,lock,playBadge,startPizza,oven,phonesPic,padPic,retryIcon,closeIcon,speakerIcon,moonIcon} from './props.js';
export {room,board,bowl,bed,table,WEATHERS,windowPic,shelf,pans,counterDeco} from './scene.js';
export {plant,garden,basket,cloud,butterfly} from './farm.js';
export {sink,dirt,bubble,duck,doughBall,pin,mixBowl,whisk,blender,jug,cup} from './tools2.js';
export {cakeBase,creamFull,cakeSide,candleAt,smoke,heldCake,heldCup,dishThumb} from './cake.js';
export {garland,topGarland,heart,star,sparkle} from './party.js';
/** 권장 viewBox */
export const VB={
  head:'-125 -180 250 280',bust:'-130 -185 260 365',bear:'-202 -180 404 404',bearSlim:'-130 -180 260 404',peek:'-125 -180 250 300',friend:'0 0 300 300',mitt:'-40 -60 105 110',hat:'-75 -180 170 125',
  topping:'-70 -70 140 140',prep:'-170 -170 340 340',silhouette:'-65 -70 130 130',pizza:'-206 -206 412 412',startPizza:'-206 -206 412 424',spoon:'-60 -220 260 285',
  plate:'-84 -24 168 54',crumbs:'0 0 100 100',heldSlice:'-90 -5 180 120',
  slice:['-224 -224 242 242','-18 -224 242 242','-224 -18 242 242','-18 -18 242 242'],
  bell:'-87.5 -87.5 175 175',tray:'-87.5 -87.5 175 175',glow:'-92 -92 184 184',hand:'-65 -10 160 235',handTap:'-65 -60 160 285',tapRings:'-56 -56 112 80',steam:'-20 -98 40 110',
  lock:'0 0 44 44',playBadge:'-72 -72 144 144',oven:'0 0 320 330',phonesPic:'0 0 200 70',padPic:'0 0 130 80',retryIcon:'0 0 200 200',closeIcon:'0 0 44 44',speakerIcon:'0 0 68 68',moonIcon:'-34 -34 68 68',
  whole:'-70 -70 140 140',plant:'0 0 200 200',basket:'0 0 200 200',duck:'-60 -60 120 120',pin:'-170 -40 340 80',whisk:'-60 -220 260 285',jug:'-100 -120 200 240',cup:'0 0 200 200',
  heldCake:'-90 -5 180 120',heldCup:'-90 -5 180 120',thumb:'-100 -100 200 200',heart:'-50 -50 100 100',star:'-50 -50 100 100',
};
