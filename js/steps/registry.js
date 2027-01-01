// 단계(작업장) 등록부. 새 요리가 새 작업 방식을 쓸 때만 여기에 한 줄을 더한다.
// rects: 이 단계가 쓰는 layout() 의 화면 이름.
const TYPES = {
  tapPrep: { load: () => import('./tapPrep.js'), rects: 'prep' },
  pick: { load: () => import('./pick.js'), rects: 'pick' },
  wash: { load: () => import('./wash.js'), rects: 'sauce' },
  knead: { load: () => import('./knead.js'), rects: 'sauce' },
  mix: { load: () => import('./mix.js'), rects: 'sauce' },
  blend: { load: () => import('./blend.js'), rects: 'sauce' },
  pour: { load: () => import('./pour.js'), rects: 'topping' },
  candle: { load: () => import('./candle.js'), rects: 'sauce' },
  spread: { load: () => import('./spread.js'), rects: 'sauce' },
  place: { load: () => import('./place.js'), rects: 'topping' },
  cook: { load: () => import('./cook.js'), rects: 'bake' },
  serve: { load: () => import('./serve.js'), rects: 'share' },
};
export const stepTypes = Object.keys(TYPES);
export const stepRects = (type) => TYPES[type]?.rects ?? type;

export async function loadStep(type) {
  const t = TYPES[type];
  if (!t) throw new Error('없는 단계 종류: ' + type);
  return t.load();
}
