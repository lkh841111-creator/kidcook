// 8 마무리. 매 판 똑같이: "잘 먹었습니다!" 인사하고 하품한다. 누를 것은 없고 5초 뒤 flow 가 넘긴다.
import { renderDish } from '../steps/dishView.js';
const YAWN_AT = 2300, DROWSY_AT = 3300;
// 시안 좌표(폭 390 기준). 세로는 곰이 식탁 앞, 가로는 식탁 오른쪽에 선다.
const SEATS = [74, 195, 317];
/** 곰을 뺀 손님 셋. 모자라면 다른 친구로 채운다 */
export function finishGuests(recipe) {
  const g = recipe?.steps?.find((s) => s.type === 'serve')?.guests ?? [];
  return [...new Set([...g, 'rabbit', 'cat', 'dog'])].filter((k) => k !== 'bear').slice(0, 3);
}
// 떠오르는 하트와 별: [가로 %, 크기, 늦게 나오는 정도(초), 그림, 색]
const RISE = [[10, 30, 0.1, 'heart', '#F2836A'], [84, 34, 0.35, 'star', '#FFD54A'], [30, 24, 0.8, 'star', '#FFD54A'], [66, 28, 1, 'heart', '#F3A5B5'], [48, 32, 1.4, 'heart', '#F2836A'], [92, 24, 1.7, 'heart', '#F3A5B5'], [19, 28, 1.9, 'star', '#FFE58A'], [75, 22, 2.2, 'star', '#FFD54A']];
const box = (x, y, w, h, U, V) => `left:${(x / U * 100).toFixed(3)}%;top:${(y / V * 100).toFixed(3)}%;width:${(w / U * 100).toFixed(3)}%;height:${(h / V * 100).toFixed(3)}%`;

/** 그림 묶음의 배율과 자리. 순수 계산 */
export function finishPlan(r, W, H) {
  // 세로는 위에, 낮은 가로는 왼쪽에 아이가 만든 요리 액자 자리를 남긴다
  const tall = H > W, U = tall ? 390 : 570, V = tall ? 478 : 326, room = tall ? Math.max(96, r.h * 0.2) : 0;
  const k = Math.min((tall ? W : r.w) / U, (r.h - room) / V, 2.4);
  const x = tall ? (W - U * k) / 2 : r.x + (r.w - U * k) * (H <= 500 ? 1 : 0.5), y = r.y + (r.h - V * k) * (tall || H > 500 ? 0.96 : 0.6);
  const bear = tall ? { x: 81, y: 249, s: 228 } : { x: 335, y: 38, s: 286 };
  return { tall, U, V, k, x, y, bear, floor: y + (tall ? 300 : 262) * k };
}

export function create(ctx) {
  const { art, clock, audio } = ctx;
  const guests = finishGuests(ctx.recipe), dishId = ctx.recipe?.id ?? 'pizza';
  let root, group, dusk, pats = 0, act = 0; // 0 인사, 1 하품, 2 졸림

  const EX = [['happy', 'happy', 'sleep'], ['happy', 'yawn', 'yawn'], ['happy', 'happy', 'sleep']];
  const face = (i) => art.wrap(art.bust(guests[i], EX[i][act]), art.VB.bust);
  const bearArt = () => art.wrap(act ? art.bear('yawn', 'yawn') : art.bear('happy', 'bow'), art.VB.bear);

  // 아이가 방금 만든 요리. 피자·케이크는 올린 그대로, 주스는 따른 컵 넷
  function mine() {
    const d = ctx.dish;
    if (d?.base === 'cup' && d.cups?.length) return d.cups.slice(0, 4).map((c, i) => art.G(art.cup({ level: 1, color: c.color, garnish: c.garnish, straw: true }), (i % 2 ? 23 : -25) - 28, (i > 1 ? 22 : -26) - 29, 0.28)).join('');
    if (d && d.base !== 'cup' && d.layers?.length) return `<ellipse cx="0" cy="4" rx="48" ry="47" fill="#E3C9A0"/>` + art.G(renderDish(d, { baked: true }), 0, -1, 0.245);
    return art.G(art.dishThumb(dishId), 0, -2, 0.47); // 기록이 없을 때만 견본
  }
  // 벽에 건 커다란 액자
  function photo(w, h, safe, p) {
    const low = !p.tall && h <= 500, s = p.tall ? Math.min(260, Math.max(84, p.y - 50)) : low ? Math.min(150, p.x - 24) : Math.min(260, h * 0.23);
    const x = safe.l + (p.tall ? p.x + 282 * p.k : low ? p.x / 2 + 2 : p.x + 400 * p.k), y = safe.t + (p.tall ? 62 : low ? 72 : 66) + s * 0.5;
    const { INK, WHITE } = art;
    return art.G(`<path d="M-34,-60 L0,-88 L34,-60" fill="none" stroke="#B98A56" stroke-width="4"/><rect x="-66" y="-62" width="132" height="130" rx="18" fill="#C98A1E"/><rect x="-66" y="-66" width="132" height="130" rx="18" fill="${art.C.mustard}" stroke="${INK}" stroke-width="5"/><path d="M-56,-30 V-46 Q-56,-56 -46,-56 H-20" fill="none" stroke="#FFE58A" stroke-width="5"/><rect x="-54" y="-54" width="108" height="106" rx="12" fill="${WHITE}" stroke="${INK}" stroke-width="4"/>`
      + mine() + art.G(art.star(), 58, -58, 0.56, 12) + art.G(art.heart(), -58, 58, 0.4, -12), x, y, s / 132, -2);
  }
  function draw() {
    const p = finishPlan(ctx.rects.art, ctx.W, ctx.H), { U, V, bear: b } = p;
    ctx.setBackground((w, h, safe) => {
      const cx = safe.l + p.x + (b.x + b.s / 2) * p.k, cy = safe.t + p.y + (b.y + b.s * 0.965) * p.k;
      return art.room(w, h, { scene: 'finish', counterY: Math.min(h - 20, Math.round(safe.t + p.floor)), weather: art.WEATHERS[(ctx.round || 0) % 4] })
        + art.topGarland(w, h, safe.t) + photo(w, h, safe, p)
        + `<ellipse cx="${cx}" cy="${cy}" rx="${b.s * 0.33 * p.k}" ry="${b.s * 0.042 * p.k}" fill="${art.C.counter2}"/>`;
    });
    Object.assign(group.style, { left: p.x + 'px', top: p.y + 'px', width: U * p.k + 'px', height: V * p.k + 'px' });
    // 주스는 빈 컵, 나머지는 부스러기 남은 접시
    const plates = [66, 195, 324].map((x) => dishId === 'juice' ? art.G(art.cup({ level: 0.09, color: ctx.dish?.juice ?? '#FF9F2E', straw: true }), x - 30, -22, 0.3)
      : art.G(art.plate({ crumbs: true }), x, 32, 0.6)).join('');
    const table = art.wrap(`<g transform="translate(10 10)">${art.table(370, 150, { top: 60 })}</g>${plates}`, '0 0 390 160');
    group.innerHTML = SEATS.map((x, i) =>
      `<span class="fn-friend" data-i="${i}" ${i === 1 ? 'data-yawn' : ''} style="${box(x - 71.5, 0, 143, 200.8, U, V)};--i:${i}">${face(i)}</span>`).join('')
      + `<span style="${box(0, 162, 390, 160, U, V)}">${table}</span>`
      + `<span class="fn-bear" style="${box(b.x, b.y, b.s, b.s, U, V)}">${bearArt()}</span>`;
    show();
  }
  function show() { group.dataset.act = act; }
  function next(n) {
    act = n;
    dusk.classList.add('is-on');
    for (const el of group.querySelectorAll('.fn-friend')) el.innerHTML = face(+el.dataset.i);
    group.querySelector('.fn-bear').innerHTML = bearArt();
    show();
  }

  // 만지면 가까운 친구가 폭신하게 눌린다. 진행 시간은 바뀌지 않는다.
  function pat(p) {
    let best = null, near = Infinity;
    const o = root.getBoundingClientRect();
    for (const el of group.querySelectorAll('.fn-friend, .fn-bear')) {
      const b = el.getBoundingClientRect(), d = Math.hypot(b.x - o.x + b.width / 2 - p.x, b.y - o.y + b.height / 2 - p.y);
      if (d < near) { near = d; best = el; }
    }
    const art = best?.firstElementChild;
    if (!art) return;
    art.classList.remove('an-squash'); void art.getBoundingClientRect(); art.classList.add('an-squash');
    audio.sfx('soft', { gain: 0.5, pitch: 0.9 + (pats++ % 4) * 0.1 });
  }

  return {
    mount(el) {
      root = el;
      root.dataset.screen = 'finish';
      const big = Math.min(1.8, Math.max(1, Math.min(ctx.W, ctx.H) / 400));
      root.innerHTML = '<div class="fn-group" role="img" aria-label="잘 먹었습니다 인사하고 하품하는 곰과 친구들"></div>';
      group = root.firstElementChild;
      if (!ctx.reducedMotion) root.insertAdjacentHTML('afterbegin', RISE.map(([x, s, d, k, c], i) => `<span class="fn-rise" aria-hidden="true" style="left:${x}%;width:${s * big}px;height:${s * big}px;margin-left:${-s * big / 2}px;--d:${d}s;--w:${i % 2 ? 16 : -16}px;--up:${Math.round(-ctx.H * 0.72)}px">${art.wrap(art[k](c), art.VB[k])}</span>`).join(''));
      // 해 질 녘: 배경만 천천히 가라앉아 잠드는 화면으로 이어진다
      dusk = document.createElement('div');
      dusk.className = 'fn-dusk';
      root.parentElement.insertBefore(dusk, root);
      ctx.input.tapTarget(root, { onTap: pat });
      draw();
      audio.sfx('tada', { gain: 0.7 });
      clock.after(650, () => audio.voice('v12'));
      clock.after(YAWN_AT, () => next(1));
      clock.after(DROWSY_AT, () => next(2));
    },
    resize: draw,
    pause() {},
    unmount() {},
  };
}
