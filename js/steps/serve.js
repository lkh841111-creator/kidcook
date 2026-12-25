// ⑤ 먹이기: 피자 네 조각을 톡 하거나 끌어서 친구들에게 나눠 준다.
import { centerOf, createKit, dishItems, dishInner, dist } from './dishView.js';

const FLY_MS = 420, EAT_MS = 1000, LEAVE_MS = 1500, SHARE_MS = 450, LIFT = 40;
const NAMES = { rabbit: '토끼', cat: '고양이', dog: '강아지', bear: '곰' };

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
  const meals = Array.from({ length: N }, (_, q) => toppingsIn(things, q));
  let kit, root, tables, friends = [], slices = [], sent = 0, eaten = 0, firstSaid = false, over = false, aimed = -1;

  // 조각 그림의 무게중심(칸 대비). 모서리가 칸의 안쪽을 향한다
  const mass = (q, r) => ({ x: r.x + r.w * (q % 2 ? 0.42 : 0.58), y: r.y + r.h * (q < 2 ? 0.58 : 0.42) });
  const mouth = (i) => { const r = ctx.rects.friends[i]; return { x: r.x + r.w * 0.5, y: r.y + r.h * 0.78 }; };

  function drawFriend(i, mode, meal = []) {
    const f = friends[i], kind = guests[i];
    f.dataset.mood = mode;
    f.firstElementChild.className = 'st-fill ' + (mode === 'eat' ? 'an-chew' + (meal.includes('cheese') ? ' is-cheesy' : '') + (meal.includes('mushroom') ? ' is-puffy' : '') + (meal.includes('paprika') ? ' is-crispy' : '') : 'an-breathe');
    f.firstElementChild.innerHTML = art.wrap(mode === 'eat' ? art.friend(kind, 'eat', { held: meal }) : art.friend(kind, 'happy', { crumbs: got[i] > 0 }), art.VB.friend);
  }

  /** 조각 q 를 친구 i 에게. from: 끌던 자리(조각 무게중심의 어긋남) */
  function send(q, i, { by = 'child', off = { x: 0, y: 0 } } = {}) {
    if (!left[q] || over) return;
    left[q] = false;
    sent++;
    ctx.dish.portionsLeft = N - sent;
    got[i]++; // 날아가는 동안에도 받은 것으로 센다
    root.dataset.left = N - sent;
    const b = slices[q], piece = b.lastElementChild, r = ctx.rects.slices[q], a = mass(q, r), m = mouth(i), k = (ctx.rects.friends[i].w * 0.42) / r.w;
    b.classList.add('is-gone');
    b.setAttribute('aria-hidden', 'true'); b.tabIndex = -1;
    piece.style.transform = '';
    const o = `${((a.x - r.x) / r.w) * 100}% ${((a.y - r.y) / r.h) * 100}%`, dx = m.x - a.x, dy = m.y - a.y;
    piece.style.transformOrigin = o;
    kit.anim(piece, [
      { transform: `translate(${off.x}px,${off.y}px) scale(1.06)` },
      { transform: `translate(${off.x + (dx - off.x) * 0.55}px,${off.y + (dy - off.y) * 0.55 - 30}px) scale(${(1 + k) / 2}) rotate(${q % 2 ? -14 : 14}deg)`, offset: 0.55 },
      { transform: `translate(${dx}px,${dy}px) scale(${k}) rotate(0deg)` },
    ], { duration: FLY_MS, easing: 'ease-in-out', keep: true });
    audio.sfx('whoosh');
    if (by === 'child') ctx.hint.progress();
    if (sent >= N) { ctx.hint.pause(true); kit.stopHand(); }
    clock.after(FLY_MS, () => { b.classList.add('is-empty'); eat(i, meals[q]); });
  }

  function eat(i, meal, then = served) {
    const mark = ++eating[i];
    friends.forEach((f, j) => f.classList.toggle('is-big', j === i)); // 마지막에 받은 친구만 커진다
    drawFriend(i, 'eat', meal);
    audio.sfx(config.sfx, { pitch: 0.9 + i * 0.09 });
    if (meal.includes('paprika')) { audio.sfx('crunch', { gain: 0.8 }); clock.after(320, () => audio.sfx('crunch', { gain: 0.6 })); }
    if (meal.includes('mushroom')) clock.after(160, () => audio.sfx('soft', { gain: 0.8 }));
    if (meal.includes('cheese')) clock.after(520, () => audio.sfx('boing', { gain: 0.4, pitch: 1.3 }));
    const m = mouth(i), s = ctx.rects.friends[i].w;
    kit.burst(m.x, m.y - s * 0.12, ['#DD9641', '#D9482B', '#FFD766'], { n: 8, r: s * 0.38, size: Math.max(7, s * 0.05) });
    if (!firstSaid) { firstSaid = true; clock.after(250, () => audio.voice(config.voice?.first)); }
    clock.after(EAT_MS, () => {
      if (mark === eating[i]) { friends[i].classList.remove('is-big'); drawFriend(i, 'full'); }
      then();
    });
  }
  function served() {
    if (++eaten < N) return;
    // 못 받은 친구에게는 가장 가까운, 먹은 친구가 나눠 준다
    const hungry = guests.map((_, i) => i).filter((i) => !got[i]);
    if (!hungry.length) { finish(LEAVE_MS - EAT_MS + 200); return; }
    let wait = hungry.length;
    const givers = guests.map((_, i) => i).filter((i) => got[i]);
    root.dataset.state = 'sharing';
    hungry.forEach((i, n) => clock.after(n * 650, () => {
      const from = nearest(givers, centerOf(ctx.rects.friends[i]), ctx.rects.friends), a = mouth(from), b = mouth(i), s = ctx.rects.friends[i].w * 0.5;
      const meal = meals[(from + i) % N];
      const gift = kit.el('st-gift', root, art.wrap(art.heldSlice(meal), art.VB.heldSlice));
      kit.box(gift, { x: b.x - s / 2, y: b.y - s / 3, w: s, h: (s * 2) / 3 });
      kit.anim(gift, [{ transform: `translate(${a.x - b.x}px,${a.y - b.y}px) scale(.8)` }, { transform: `translate(${(a.x - b.x) / 2}px,${(a.y - b.y) / 2 - 24}px) scale(1.1)`, offset: 0.5 }, { transform: 'none' }], { duration: SHARE_MS, easing: 'ease-in-out', fade: true });
      kit.hop(friends[from], 0.7);
      audio.sfx('whoosh');
      clock.after(SHARE_MS, () => { gift.remove(); got[i]++; eat(i, meal, () => { if (--wait === 0) finish(LEAVE_MS - EAT_MS + 200); }); });
    }));
  }
  function finish(ms) {
    if (over) return;
    over = true;
    root.dataset.state = 'done';
    audio.sfx('tada', { gain: 0.8 });
    friends.forEach((f, i) => clock.after(i * 70, () => kit.hop(f, 0.9))); // 모두 함께 폴짝
    clock.after(ms, () => ctx.done());
  }

  function tapFriend(i) {
    if (over) return;
    if (!got[i]) { const q = pickSlice(left, centerOf(ctx.rects.friends[i]), ctx.rects.slices); if (q >= 0) { kit.squash(friends[i]); send(q, i); return; } }
    kit.hop(friends[i], 0.5);
    audio.sfx('soft', { pitch: 1 + i * 0.12 });
  }
  const aim = (i) => { if (i === aimed) return; friends[aimed]?.classList.remove('is-near'); aimed = i; friends[i]?.classList.add('is-near'); };
  function dragSlice(q) {
    const piece = () => slices[q].lastElementChild;
    // 조각 가운데가 손가락 위 40px 에 온다
    const offset = (p) => { const a = mass(q, ctx.rects.slices[q]); return { x: p.x - a.x, y: p.y - LIFT - a.y }; };
    const where = (p) => ({ x: p.x, y: p.y - LIFT });
    const all = guests.map((_, i) => i);
    const drop = () => { slices[q].classList.remove('is-held'); aim(-1); };
    return {
      onTap() { if (left[q]) { const a = mass(q, ctx.rects.slices[q]); send(q, pickFriend(got, a, ctx.rects.friends)); } else { kit.hop(slices[q].firstElementChild, 0.6); audio.sfx('soft', { gain: 0.4 }); } },
      onStart() { if (left[q] && !over) { for (const a of piece().getAnimations()) a.cancel(); /* 들어오는 연출 중에도 손에 붙는다 */ slices[q].classList.add('is-held'); audio.sfx('whoosh', { gain: 0.45, pitch: 1.3 }); } },
      onMove(p) {
        if (!left[q]) return;
        const o = offset(p);
        piece().style.transform = `translate3d(${o.x}px,${o.y}px,0) scale(1.06)`;
        aim(nearest(all, where(p), ctx.rects.friends));
      },
      onEnd(p) { drop(); if (left[q]) send(q, nearest(all, where(p), ctx.rects.friends), { off: offset(p) }); },
      onCancel(p) {
        drop();
        if (!left[q]) return;
        const o = offset(p);
        piece().style.transform = '';
        kit.anim(piece(), [{ transform: `translate(${o.x}px,${o.y}px) scale(1.06)` }, { transform: 'none' }], { duration: 260 });
      },
    };
  }

  function drawTables() { // 친구 두 줄 앞의 식탁
    const f = ctx.rects.friends, s = f[0].w / 300, x = f[0].x - 6, w = f[1].x + f[1].w - f[0].x + 12, top = 40 * s;
    const y = [f[0].y + 258 * s, f[2].y + 258 * s], end = Math.min(ctx.H, y[1] + (ctx.H > ctx.W ? 72 * s : top + 54 * s));
    tables.innerHTML = art.wrap(art.G(art.table(w, y[1] - y[0] + 20 * s, { top }), x, y[0]) + art.G(art.table(w, end - y[1], { top, color: '#AFCBD7' }), x, y[1]), `0 0 ${ctx.W} ${ctx.H}`);
  }
  const background = () => {
    const f = ctx.rects.friends[2], tall = ctx.H > ctx.W;
    ctx.setBackground((w, h, safe) => art.room(w, h, { scene: 'share', counterY: tall ? Math.min(h - 20, Math.round((safe?.t ?? 0) + f.y + f.h * 0.865)) : undefined }));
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
        kit.el('st-fill', b);
        input.tapTarget(b, { onTap: () => tapFriend(i) });
        return b;
      });
      const pic = dishInner(ctx.dish, { baked: true });
      slices = Array.from({ length: N }, (_, q) => {
        const b = kit.button('slice-' + q, '피자 한 조각 나눠 주기');
        b.classList.add('st-slice');
        kit.el('st-fill st-crumbs', b, art.wrap(art.crumbs(), art.VB.crumbs));
        kit.el('st-fill st-piece', b, art.wrap(`<path d="${art.wedge(q)}" fill="${art.C.counter2}" transform="translate(0 8)"/>` + art.slice(q, pic), art.VB.slice[q]));
        input.dragTarget(b, dragSlice(q));
        // 한 판이 넷으로 나뉘며 자리로 벌어진다
        kit.anim(b.lastElementChild, [{ transform: `translate(${q % 2 ? -7 : 7}%,${q < 2 ? 7 : -7}%)` }, { transform: `translate(${q % 2 ? 2 : -2}%,${q < 2 ? -2 : 2}%)`, offset: 0.7 }, { transform: 'none' }], { duration: 420, delay: 260, fill: 'backwards' });
        return b;
      });
      guests.forEach((_, i) => drawFriend(i, 'wait'));
      this.resize();
    },
    resize() {
      friends.forEach((b, i) => kit.box(b, ctx.rects.friends[i]));
      slices.forEach((b, q) => { kit.box(b, ctx.rects.slices[q]); if (!left[q]) b.classList.add('is-empty'); });
      drawTables(); background();
      kit.stopHand();
    },
    demo() {
      const q = left.indexOf(true);
      if (q < 0 || over) return;
      const m = mass(q, ctx.rects.slices[q]);
      kit.hand(m.x, m.y);
    },
    stopDemo() { kit.stopHand(); },
    assist() {
      const q = left.indexOf(true);
      if (q < 0 || over) return;
      kit.stopHand();
      const m = mass(q, ctx.rects.slices[q]);
      kit.paw(m.x, m.y, () => { if (left[q]) send(q, pickFriend(got, m, ctx.rects.friends), { by: 'bear' }); });
    },
    progress: () => sent,
    pause(on) { kit.pause(on); },
    unmount() { kit.clear(); },
  };
}
