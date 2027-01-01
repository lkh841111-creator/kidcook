// 화면 등록부. 화면 모듈은 모두 create(ctx, config) 를 내보낸다.
// config 약속 (flow.js 가 넘겨줌):
//  guide  {}                     확인 → ctx.done()
//  title  {}                     시작 톡(뗄 때) → ctx.done()
//  select { recipes }            요리 카드 톡(뗄 때) → ctx.done(요리 id)
//  finish {}                     5초 뒤 flow 가 넘긴다 (화면이 done 을 부르지 않아도 됨)
//  rest   { unlocked:boolean }   보호자 확인 뒤 같은 화면을 { unlocked:true } 로 다시 연다.
//                                두 버튼 → ctx.done('more') / ctx.done('end')
//  parent { mode:'menu'|'rest' } 겹쳐 뜨는 창. 숫자 확인을 먼저 그리고, menu 면 이어서 부모 메뉴를 그린다.
//                                통과(mode rest) → ctx.done('unlocked'), 닫기 → ctx.done('close'), 처음으로 → ctx.go('title')
//  error  {}                     다시 하기 → ctx.done()
//  small  {}                     화면 부족. 창이 넉넉해지면 flow 가 치운다.
const LOADERS = {
  guide: () => import('./guide.js'),
  select: () => import('./select.js'),
  title: () => import('./title.js'),
  finish: () => import('./finish.js'),
  rest: () => import('./rest.js'),
  parent: () => import('./parent.js'),
  error: () => import('./notice.js'),
  small: () => import('./notice.js'),
};
export const screenNames = Object.keys(LOADERS);

export async function loadScreen(name) {
  const load = LOADERS[name];
  if (!load) throw new Error('없는 화면: ' + name);
  const mod = await load();
  // notice.js 는 error/small 두 화면을 함께 가진다. config.kind 로 구분한다.
  return { create: (ctx, config = {}) => mod.create(ctx, { ...config, kind: name }) };
}
