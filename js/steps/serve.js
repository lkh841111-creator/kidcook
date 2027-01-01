// 먹이기: 피자·케이크 네 조각이나 주스 네 컵을 톡 하거나 끌어서 친구들에게 나눠 준다.
import { centerOf, createKit, dishItems, dishInner, dist, heldAt } from './dishView.js';

const FLY_MS = 420, SHARE_MS = 450, LIFT = 40;
const EAT_MS = 1700, BITES = [330, 800, 1270];  // 한 조각 먹는 시간과 베어 무는 때
const BITE_Y = [0, 30, 54, 76];                 // 한 입마다 조각이 사라진 높이(손에 든 조각 좌표)
const LEAVE_MS = 1200;                          // 다 먹은 뒤의 여운
const QUEUE_MS = 350;                           // 빠르게 톡 한 조각들이 날아가는 간격
const CARRY_K = 1.06, NEAR_K = 0.55;            // 끄는 조각의 크기: 손에 들었을 때, 친구 앞에서
const NAMES = { rabbit: '토끼', cat: '고양이', dog: '강아지', bear: '곰', pig: '돼지', panda: '판다' };

/** 이 조각(0 좌상 1 우상 2 좌하 3 우하)에 놓인 토핑. 종류가 다른 것을 앞에 둔다 */
export function toppingsIn(items, q) {
  const mid = { x: q % 2 ? 0.35 : -0.35, y: q < 2 ? -0.35 : 0.35 };
  const mine = items.filter((t) => (t.x >= 0 ? 1 : 0) === q % 2 && (t.y >= 0 ? 1 : 0) === (q >> 1)).sort((a, b) => dist(a, mid) - dist(b, mid)).map((t) => t.id);
  const kinds = [...new Set(mine)];
  for (const k of kinds) mine.splice(mine.indexOf(k), 1);
  return [...kinds, ...mine];
}
const nearest = (list, p, rects) => list.reduce((b, i) => (b < 0 || dist(centerOf(rects[i]), p) < dist(centerOf(rects[b]), p) ? i : b), -1);
/** 톡: 아직 못 먹은 친구 가운데 가장 가까운 쪽, 모두 먹었으면 그냥 가장 가까운 친구 */
export function pickFriend(fed, p, rects) {
  const all = rects.map((_, i) => i), hungry = all.filter((i) => !fed[i]);
  return nearest(hungry.length ? hungry : all, p, rects);
}
/** 빈 접시를 톡: 가장 가까운 남은 조각. 없으면 -1 */
export const pickSlice = (left, p, rects) => nearest(rects.map((_, i) => i).filter((i) => left[i]), p, rects);

export function create(ctx, config) {
  const { art, audio, clock, input } = ctx;
  const N = config.portions, guests = config.guests, things = dishItems(ctx.dish);
  const left = Array(N).fill(true), got = guests.map(() => 0), eating = guests.map(() => 0);
  const meals = Array.from({ length: N }, (_, q) => (config.portion === 'cup' ? ctx.dish.cups?.[q] ?? { color: ctx.dish.juice, garnish: null } : toppingsIn(things, q)));
  const base = ctx.dish.base, isCup = config.portion === 'cup', isCake = base === 'cake';
  const cups = isCup ? (ctx.dish.cups ?? Array.from({ length: N }, () => ({ color: ctx.dish.juice ?? '#FA9C58', garnish: null }))) : [];
  const cream = ctx.dish.layers.find((l) => l.kind === 'fill')?.color;
  const WHAT = isCup ? '주스 한 컵' : isCake ? '케이크 한 조각' : '피자 한 조각';
  const DOTS = isCake ? [cream ?? '#FFF6EA', '#F2C879', '#FFD766'] : ['#DD9641', '#D9482B', '#FFD766'];
  /** 손에 든 것. n: 먹은 입 수 */
  const holding = (meal, n = 0) => (isCup ? art.heldCup({ ...meal, level: 1 - n / 3 }) : isCake ? art.heldCake(meal, { color: cream }) : art.heldSlice(meal));
  const has = (meal, id) => !isCup && meal.includes(id);
  let kit, root, tables, friends = [], slices = [], sent = 0, eaten = 0, firstSaid = false, over = false, aimed = -1, nextFly = 0, carried = null;

  // 조각 그림의 무게중심(칸 대비). 모서리가 칸의 안쪽을 향한다
  const mass = (q, r) => (isCup ? centerOf(r) : { x: r.x + r.w * (q % 2 ? 0.42 : 0.58), y: r.y + r.h * (q < 2 ? 0.58 : 0.42) });
  const mouth = (i) => { const r = ctx.rects.friends[i]; return { x: r.x + r.w * 0.5, y: r.y + r.h * 0.78 }; };

  function drawFriend(i, mode, meal = null) {
    const f = friends[i], kind = guests[i], [face, held] = f.children;
    f.dataset.mood = mode;
    face.className = 'st-fill ' + (mode === 'eat' ? 'an-chew' + (has(meal, 'mushroom') || has(meal, 'broccoli') ? ' is-puffy' : '') + (has(meal, 'paprika') || has(meal, 'corn') ? ' is-crispy' : '') : 'an-breathe');
    face.innerHTML = art.wrap(art.friend(kind, mode === 'eat' ? 'eat' : mode === 'full' ? 'yum' : mode === 'wow' ? 'wow' : 'happy', { crumbs: got[i] > 0 && !isCup }), art.VB.friend);
    held.innerHTML = mode === 'eat' ? art.wrap(bitten(kind, meal, 0), art.VB.friend) : '';
  }
  /** 두 손에 든 조각. n 입 베어 먹은 만큼 뾰족한 쪽부터 사라지고 남은 쪽이 입으로 올라온다 */
  function bitten(kind, meal, n) {
    const cut = BITE_Y[n], hw = cut * 0.8 + 16, up = cut * 0.78, id = art.uid('bt'), w = (hw * 2) / 3;
    const teeth = [0, 1, 2].map((k) => `Q${(-hw + w * (k + 0.5)).toFixed(1)},${cut + 17} ${(-hw + w * (k + 1)).toFixed(1)},${cut}`).join(' ');
    if (isCup) return art.G(art.G(holding(meal, n), 0, 28 - n * 3) + [-1, 1].map((s) => art.G(art.paw(kind, 0.95), s * 50, 102 - n * 3)).join(''), 150, 168, 0.92);
    const slice = !n ? holding(meal) : `<clipPath id="${id}"><path d="M-110,${cut} H${-hw} ${teeth} H110 V140 H-110 Z"/></clipPath><g clip-path="url(#${id})">${holding(meal)}<path d="M${-hw},${cut} ${teeth}" fill="none" stroke="${art.INK}" stroke-width="11"/><path d="M${-hw},${cut + 6} ${teeth.replace(/,(\d+)/g, (_, y) => ',' + (+y + 6))}" fill="none" stroke="${isCake ? '#FFE3A0' : art.C.dough}" stroke-width="6"/></g>`;
    const string = has(meal, 'cheese') && n < 3 ? art.cheeseString(47, 70 - up + cut) : '';
    return art.G(art.G(slice, 0, 56 - up) + string + [-1, 1].map((s) => art.G(art.paw(kind, 0.95), s * 67, 114 - up)).join(''), 150, 168, 0.92);
  }

  /** 조각 q 를 친구 i 에게. off: 끌던 자리(조각 무게중심의 어긋남)와 크기. 톡이 빠르면 차례를 기다렸다 날아간다 */
  function send(q, i, { by = 'child', off = null } = {}) {
    if (!left[q] || over) return;
    left[q] = false;
    sent++;
    ctx.dish.portionsLeft = N - sent;
    got[i]++; // 날아가는 동안에도 받은 것으로 센다
    root.dataset.left = N - sent;
    const b = slices[q];
    b.setAttribute('aria-hidden', 'true'); b.tabIndex = -1;
    if (by === 'child') ctx.hint.progress();
    if (sent >= N) { ctx.hint.pause(true); kit.stopHand(); }
    const t = clock.now(), wait = off ? 0 : Math.max(0, nextFly - t);
    nextFly = Math.max(nextFly, t + wait + QUEUE_MS);
    if (!wait) { launch(q, i, off ?? { x: 0, y: 0, k: 1.06 }); return; }
    kit.squash(b.lastElementChild); // 기다리는 조각도 바로 대답한다
    audio.sfx('tap', { gain: 0.6 });
    clock.after(wait, () => launch(q, i, { x: 0, y: 0, k: 1.06 }));
  }
  function launch(q, i, off) {
    const b = slices[q], piece = b.lastElementChild, r = ctx.rects.slices[q], a = mass(q, r), m = mouth(i), k = (ctx.rects.friends[i].w * 0.42) / r.w;
    for (const x of piece.getAnimations()) x.cancel();
    b.classList.add('is-gone');
    piece.style.transform = '';
    const dx = m.x - a.x, dy = m.y - a.y, far = Math.hypot(dx - off.x, dy - off.y), ms = far < ctx.rects.friends[i].w * 0.6 ? 220 : FLY_MS;
    kit.anim(piece, [
      { transform: `translate(${off.x}px,${off.y}px) scale(${off.k})` },
      { transform: `translate(${off.x + (dx - off.x) * 0.55}px,${off.y + (dy - off.y) * 0.55 - Math.min(30, far * 0.15)}px) scale(${(off.k + k) / 2}) rotate(${far < 80 ? 0 : q % 2 ? -14 : 14}deg)`, offset: 0.55 },
      { transform: `translate(${dx}px,${dy}px) scale(${k}) rotate(0deg)` },
    ], { duration: ms, easing: 'ease-in-out', keep: true });
    audio.sfx('whoosh');
    clock.after(ms, () => { b.classList.add('is-empty'); eat(i, meals[q]); });
  }

  // 세 입에 나눠 먹는다. 같은 친구가 또 받으면 새 조각부터 다시 먹는다
  function eat(i, meal, then = served) {
    const mark = ++eating[i], f = friends[i];
    f.classList.add('is-big');
    drawFriend(i, 'eat', meal);
    audio.sfx('soft', { gain: 0.5 });
    if (!firstSaid) { firstSaid = true; Promise.all([audio.voiceIdle(), clock.wait(250)]).then(() => { if (!over) audio.voice(config.voice?.first); }); }
    BITES.forEach((at, n) => clock.after(at, () => {
      if (mark !== eating[i]) return;
      const held = f.children[1], m = mouth(i), s = ctx.rects.friends[i].w;
      held.innerHTML = art.wrap(bitten(guests[i], meal, n + 1), art.VB.friend);
      kit.anim(held, [{ transform: 'translateY(6%)' }, { transform: 'translateY(-2.5%)', offset: 0.5 }, { transform: 'none' }], { duration: 260 });
      kit.anim(f.children[0], [{ transform: 'none' }, { transform: 'translateY(2.5%) scale(1.03,.97)', offset: 0.4 }, { transform: 'none' }], { duration: 260 });
      audio.sfx(config.sfx, { pitch: 0.9 + i * 0.09 + n * 0.05 });
      if (has(meal, 'paprika') || has(meal, 'corn')) audio.sfx('crunch', { gain: 0.8 - n * 0.15 });
      if (has(meal, 'mushroom') || has(meal, 'broccoli')) clock.after(140, () => audio.sfx('soft', { gain: 0.7 }));
      if (has(meal, 'cheese') && n === 1) clock.after(160, () => audio.sfx('boing', { gain: 0.4, pitch: 1.3 }));
      kit.burst(m.x, m.y - s * 0.12, isCup ? [meal.color ?? '#FA9C58', '#FFFDF8'] : DOTS, { n: 6, r: s * 0.36, size: Math.max(7, s * 0.05) });
    }));
    clock.after(EAT_MS, () => {
      if (mark === eating[i]) { f.classList.remove('is-big'); drawFriend(i, 'full'); kit.hop(f, 0.5); audio.sfx('giggle', { gain: 0.5, pitch: 0.9 + i * 0.1 }); }
      then();
    });
  }
  function served() {
    if (++eaten < N) return;
    // 못 받은 친구에게는 가장 가까운, 먹은 친구가 나눠 준다
    const hungry = guests.map((_, i) => i).filter((i) => !got[i]);
    if (!hungry.length) { finish(); return; }
    let wait = hungry.length;
    const givers = guests.map((_, i) => i).filter((i) => got[i]);
    root.dataset.state = 'sharing';
    hungry.forEach((i, n) => clock.after(n * 650, () => {
      const from = nearest(givers, centerOf(ctx.rects.friends[i]), ctx.rects.friends), a = mouth(from), b = mouth(i), s = ctx.rects.friends[i].w * 0.5;
      const meal = meals[(from + i) % N];
      const gift = kit.el('st-gift', root, art.wrap(holding(meal), isCup || isCake ? '-90 -25 180 155' : art.VB.heldSlice));
      kit.box(gift, { x: b.x - s / 2, y: b.y - s / 3, w: s, h: (s * 2) / 3 });
      kit.anim(gift, [{ transform: `translate(${a.x - b.x}px,${a.y - b.y}px) scale(.8)` }, { transform: `translate(${(a.x - b.x) / 2}px,${(a.y - b.y) / 2 - 24}px) scale(1.1)`, offset: 0.5 }, { transform: 'none' }], { duration: SHARE_MS, easing: 'ease-in-out', fade: true });
      kit.hop(friends[from], 0.7);
      audio.sfx('whoosh');
      clock.after(SHARE_MS, () => { gift.remove(); got[i]++; eat(i, meal, () => { if (--wait === 0) finish(); }); });
    }));
  }
  function finish() { // 다 먹은 얼굴을 보며 잠깐 함께 즐거워한다
    if (over) return;
    over = true;
    root.dataset.state = 'done';
    audio.sfx('tada', { gain: 0.8 });
    clock.after(250, () => audio.sfx('cheer', { gain: 0.6 }));
    friends.forEach((f, i) => clock.after(i * 70, () => kit.hop(f, 0.9))); // 모두 함께 폴짝
    clock.after(LEAVE_MS, () => ctx.done());
  }

  function tapFriend(i) {
    if (over) return;
    if (!got[i]) { const q = pickSlice(left, centerOf(ctx.rects.friends[i]), ctx.rects.slices); if (q >= 0) { kit.squash(friends[i]); send(q, i); return; } }
    kit.hop(friends[i], 0.5);
    audio.sfx(got[i] ? 'giggle' : 'soft', { pitch: 1 + i * 0.12, gain: 0.7 });
  }
  const aim = (i) => { if (i === aimed) return; friends[aimed]?.classList.remove('is-near'); if (friends[aimed]?.dataset.mood === 'wow') drawFriend(aimed, got[aimed] ? 'full' : 'wait'); aimed = i; friends[i]?.classList.add('is-near'); if (friends[i] && friends[i].dataset.mood !== 'eat') drawFriend(i, 'wow'); };
  function dragSlice(q) {
    const piece = () => slices[q].lastElementChild;
    // 조각 가운데는 손가락 위 40px. 친구에 가까울수록 작아지고 얼굴 아래(입 앞)로 끌려가 얼굴을 가리지 않는다
    const offset = (p) => {
      const a = mass(q, ctx.rects.slices[q]), w = where(p), i = nearest(all, w, ctx.rects.friends), f = ctx.rects.friends[i], c = centerOf(f);
      const t = Math.max(0, Math.min(1, (f.w * 1.35 - dist(w, c)) / (f.w * 0.85))), e = t * t * (3 - 2 * t);
      const k = Math.min(NEAR_K, (0.62 * f.w) / ctx.rects.slices[q].w), x = c.x + f.w * (q % 2 ? -0.04 : 0.04), y = f.y + f.h * (q < 2 ? 1.02 : 0.94);
      return { x: w.x + (x - w.x) * e * 0.85 - a.x, y: w.y + (y - w.y) * e * 0.9 - a.y, k: CARRY_K + (k - CARRY_K) * e, i };
    };
    const where = (p) => ({ x: p.x, y: p.y - LIFT });
    const all = guests.map((_, i) => i);
    const drop = () => { slices[q].classList.remove('is-held'); aim(-1); };
    return {
      onTap() { if (left[q]) { const a = mass(q, ctx.rects.slices[q]); send(q, pickFriend(got, a, ctx.rects.friends)); } else { kit.hop(slices[q].firstElementChild, 0.6); audio.sfx('soft', { gain: 0.4 }); } },
      onStart() { if (left[q] && !over) { for (const a of piece().getAnimations()) a.cancel(); /* 들어오는 연출 중에도 손에 붙는다 */ slices[q].classList.add('is-held'); audio.sfx('whoosh', { gain: 0.45, pitch: 1.3 }); } },
      onMove(p) {
        if (!left[q]) return;
        const o = carried = offset(p);
        piece().style.transform = `translate3d(${o.x}px,${o.y}px,0) scale(${o.k})`;
        aim(o.i);
      },
      onEnd(p) { drop(); if (left[q]) { const off = offset(p); send(q, off.i, { off }); } },
      onCancel(p) {
        drop();
        if (!left[q]) return;
        const o = carried;
        piece().style.transform = '';
        if (o) kit.anim(piece(), [{ transform: `translate(${o.x}px,${o.y}px) scale(${o.k})` }, { transform: 'none' }], { duration: 260 });
      },
    };
  }

  // 곰이 들고 있던 피자가 내려앉으며 네 조각으로 벌어진다
  function cutIn(piece, q) {
    if (isCup) { kit.anim(piece, [{ transform: 'translateY(30%) scale(.6)' }, { transform: 'translateY(-6%) scale(1.06)', offset: 0.65 }, { transform: 'none' }], { duration: 420, delay: 120 + q * 90, fill: 'backwards', fade: true }); return; }
    const r = ctx.rects.slices[q], bear = ctx.layout?.bake?.bear, a = mass(q, r), sx = q % 2 ? 1 : -1, sy = q < 2 ? -1 : 1, u = r.w / 242;
    const spread = { transform: `translate(${sx * 3}%,${sy * 3}%)`, offset: 0.8 }, rest = { transform: 'none' };
    if (!bear || isCake) { kit.anim(piece, [{ transform: `translate(${-sx * 7}%,${-sy * 7}%)` }, spread, rest], { duration: 420, delay: 260, fill: 'backwards' }); return; }
    // 조각의 무게중심은 피자 가운데에서 이만큼 떨어져 있다
    const h = heldAt(bear, ctx.H > ctx.W), gx = (q % 2 ? 0.42 * 242 - 18 : 0.58 * 242 - 224), gy = (q < 2 ? 0.58 * 242 - 224 : 0.42 * 242 - 18);
    const from = `translate(${h.x + (gx * h.rx) / 200 - a.x}px,${h.y + (gy * h.ry) / 200 - a.y}px) scale(${h.rx / 200 / u},${h.ry / 200 / u})`;
    kit.anim(piece, [{ transform: from }, spread, rest], { duration: 620, delay: 160, easing: 'cubic-bezier(.4,0,.3,1)', fill: 'backwards' });
  }
  function drawTables() { // 친구 두 줄 앞의 식탁
    const f = ctx.rects.friends, s = f[0].w / 300, x = f[0].x - 6, w = f[1].x + f[1].w - f[0].x + 12, top = 40 * s;
    const y = [f[0].y + 258 * s, f[2].y + 258 * s], end = Math.min(ctx.H, y[1] + (ctx.H > ctx.W ? 72 * s : top + 54 * s));
    tables.innerHTML = art.wrap(art.G(art.table(w, y[1] - y[0] + 20 * s, { top }), x, y[0]) + art.G(art.table(w, end - y[1], { top, color: '#AFCBD7' }), x, y[1]), `0 0 ${ctx.W} ${ctx.H}`);
  }
  const background = () => {
    const f = ctx.rects.friends[2], tall = ctx.H > ctx.W;
    ctx.setBackground((w, h, safe) => art.room(w, h, { weather: ctx.weather, scene: 'share', counterY: tall ? Math.min(h - 20, Math.round((safe?.t ?? 0) + f.y + f.h * 0.865)) : undefined }));
  };

  return {
    mount(r) {
      root = r;
      root.classList.add('st', 'st-share');
      Object.assign(root.dataset, { screen: config.id, state: 'open', left: N });
      kit = createKit(ctx, root);
      tables = kit.el('st-fill');
      friends = guests.map((g, i) => {
        const b = kit.button('friend-' + i, `${NAMES[g] ?? g}에게 주기`);
        b.classList.add('st-friend');
        b.dataset.seat = i;
        kit.el('st-fill', b); kit.el('st-fill st-held', b);
        input.tapTarget(b, { onTap: () => tapFriend(i) });
        return b;
      });
      const pic = isCup ? '' : dishInner(ctx.dish, { baked: true });
      slices = Array.from({ length: N }, (_, q) => {
        const b = kit.button('slice-' + q, `${WHAT} 나눠 주기`);
        b.classList.add('st-slice');
        kit.el('st-fill st-crumbs', b, isCup ? '' : art.wrap(art.crumbs(), art.VB.crumbs));
        kit.el('st-fill st-piece', b, isCup ? art.wrap(art.cup({ level: 1, ...cups[q], straw: true }), art.VB.cup) : art.wrap(`<path d="${art.wedge(q)}" fill="${art.C.counter2}" transform="translate(0 8)"/>` + art.slice(q, pic), art.VB.slice[q]));
        const m = mass(q, { x: 0, y: 0, w: 100, h: 100 });
        b.lastElementChild.style.transformOrigin = `${m.x}% ${m.y}%`;
        input.dragTarget(b, dragSlice(q));
        return b;
      });
      guests.forEach((_, i) => drawFriend(i, 'wait'));
      this.resize();
      slices.forEach((b, q) => cutIn(b.lastElementChild, q));
    },
    resize() {
      friends.forEach((b, i) => kit.box(b, ctx.rects.friends[i]));
      slices.forEach((b, q) => { kit.box(b, ctx.rects.slices[q]); if (!left[q]) b.classList.add('is-empty'); });
      drawTables(); background();
      kit.stopHand(); kit.hidePaw();
    },
    demo() {
      const q = left.lastIndexOf(true); // 아래쪽 조각이라야 손이 다른 조각을 덜 가린다
      if (q < 0 || over) return;
      const m = mass(q, ctx.rects.slices[q]);
      kit.hand(m.x, m.y);
    },
    stopDemo() { kit.stopHand(); },
    assist() {
      // 가로 창은 오른쪽 가장자리에서만 팔이 들어오므로 오른쪽 조각부터
      const q = (ctx.H > ctx.W ? [0, 1, 2, 3] : [1, 3, 0, 2]).find((n) => left[n]) ?? -1;
      if (q < 0 || over) return;
      kit.stopHand();
      const m = mass(q, ctx.rects.slices[q]);
      kit.paw(m.x, m.y, () => { if (left[q]) send(q, pickFriend(got, m, ctx.rects.friends), { by: 'bear' }); }, { from: ctx.H > ctx.W && q % 2 === 0 ? 'left' : 'right' });
    },
    progress: () => sent,
    pause(on) { kit.pause(on); },
    unmount() { kit.clear(); },
  };
}
