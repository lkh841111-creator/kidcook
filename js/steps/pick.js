// 수확: 밭이나 농장의 셋을 톡톡 하면 재료가 통통 튀어 바구니로 들어간다.
import { createKit, centerOf } from './dishView.js';
import { dotsOf, extend, NAMES, note } from './kit2.js';

const DROP_MS = 230, FLY_MS = 470, GIFT_MS = 2600, MARCH_MS = 2700;
const BUG_FIRST = 2600, BUG_EVERY = 7000;
const CRY = { egg: ['cluck', 1], milk: ['moo', 1] };          // 농장 친구의 대답. 나머지는 config.sfx
const PLACE = { egg: '닭', milk: '젖소', flour: '밀밭' };

/** 따기 세기(화면 없음) */
export function createPicks(items, taps) {
  const n = items.map(() => 0);
  return {
    max: items.length * taps,
    get total() { return n.reduce((a, b) => a + b, 0); },
    get over() { return this.total >= this.max; },
    left: (i) => Math.ceil((2 * (taps - n[i])) / taps),
    empty: (i) => n[i] >= taps,
    next: () => n.findIndex((v) => v < taps),
    tap(i) { if (n[i] >= taps) return false; n[i]++; return true; },
  };
}
/** 곰이 설 자리. 네 칸을 피해 가장 넉넉한 곳 */
export function bearSpot(W, H, spots, basket) {
  const all = [...spots, basket], x0 = Math.min(...all.map((r) => r.x)), y0 = Math.min(...all.map((r) => r.y));
  const x1 = Math.max(...all.map((r) => r.x + r.w)), row = all.every((r) => r.y === all[0].y);
  if (row) { const b = basketAt(W, H, spots, basket), s = Math.min(b.y - 4, basket.w * 1.3); return { x: basket.x + basket.w / 2 - s / 2, y: b.y - 2 - s, w: s, h: s }; } // 바구니 바로 뒤쪽 풀밭
  const foot = y0 + basket.h * 0.27, side = W - 12 - x1;
  if (H > W) { const s = Math.min(foot - 8, 380); return { x: W / 2 - s / 2, y: foot - s, w: s, h: s }; }            // 울타리 앞, 심은 것 뒤
  const s = Math.min((side + 12) / 0.74, 380); // 0.74: 만세한 두 팔의 폭
  return { x: W - 6 - s * 0.87, y: basket.y + basket.h * 0.94 - s, w: s, h: s };
}
/** 한 줄일 때는 바구니를 줄여 앞(아래)에 놓아 뒤에 선 곰을 가리지 않는다 */
export function basketAt(W, H, spots, b) {
  if (b.y !== spots[0].y) return { ...b };
  const s = Math.min(b.w * 0.94, H * 0.44);
  return { ...b, x: b.x + (b.w - s) / 2, y: Math.min(H - 8 - s, b.y + b.h * 1.1 - s * 0.4), w: s, h: s };
}
/** 심은 것 그림 자리(칸 안). 가로 창 윗줄은 자막(위 62px)을 피해 줄여서 칸 바닥에 붙이고, 낮은 창은 모두 조금 작게 */
export function plantAt(W, H, c, top = 62) {
  const s = W > H ? Math.min(c.w * (H < 450 ? 0.9 : 1), c.y + c.h - top) : c.w;
  return { x: c.x + (c.w - s) / 2, y: c.y + c.h - s, w: s, h: s };
}
/** 통통 행진: 왼쪽 화면 밖까지 n 번 뛴다. 처음 네 번째까지 아래 길(dy)로 내려선다 */
export function marchPoints(dx, dy, n, up) {
  return Array.from({ length: n * 2 + 1 }, (_, i) => {
    const t = i / (n * 2);
    return { t, x: dx * t, y: dy * Math.min(1, t * 4) - (i % 2 ? up : 0), r: i % 2 ? 0 : i % 4 ? 5 : -5 };
  });
}

// 재료를 물고 오는 작은 새(왼쪽을 본다)
const bird = '<path d="M34,2 C58,-10 66,-4 70,-14 C72,6 58,22 36,18 Z" fill="#456FA6" stroke="#3A2540" stroke-width="6"/><path d="M-44,-8 C-44,-42 -4,-50 14,-26 C30,-22 44,-4 38,12 C28,38 -28,40 -40,14 C-44,6 -45,0 -44,-8 Z" fill="#6B9AD0" stroke="#3A2540" stroke-width="7"/><path d="M-34,12 C-20,34 12,32 22,10 C8,2 -18,0 -34,12 Z" fill="#FFF6E2"/><path d="M-43,-14 L-64,-6 L-42,2 Z" fill="#F4B52E" stroke="#3A2540" stroke-width="6"/><circle cx="-24" cy="-18" r="6.5" fill="#3A2540"/><circle cx="-26" cy="-21" r="2.2" fill="#fff"/><ellipse cx="-16" cy="-4" rx="7" ry="5" fill="#F2836A"/><g class="st2-wing"><path d="M-2,-8 C14,-50 44,-50 40,-22 C38,-6 16,6 -2,-8 Z" fill="#8DB8E6" stroke="#3A2540" stroke-width="6"/></g>';
const bee = '<g class="st2-wings"><path d="M-4,-18 C-26,-56 -48,-34 -16,-14 Z M6,-18 C10,-62 44,-48 16,-14 Z" fill="#E6F2F4" stroke="#3A2540" stroke-width="6"/></g><ellipse cx="0" cy="4" rx="36" ry="24" fill="#FFD54A" stroke="#3A2540" stroke-width="7"/><path d="M-6,-18 V26 M12,-16 V24" stroke="#3A2540" stroke-width="8"/><circle cx="-22" cy="0" r="4.5" fill="#3A2540"/><path d="M-26,10 Q-20,16 -14,11" fill="none" stroke="#3A2540" stroke-width="4"/>';
// 빈 덤불을 누르면 쏙 나왔다 들어가는 애벌레
const worm = '<path d="M-22,60 V-6 C-22,-44 22,-44 22,-6 V60 Z" fill="#A9DB79" stroke="#3A2540" stroke-width="7"/><path d="M-20,26 H20 M-20,46 H20" stroke="#5BA552" stroke-width="6"/><circle cx="-9" cy="-10" r="4.5" fill="#3A2540"/><circle cx="9" cy="-10" r="4.5" fill="#3A2540"/><path d="M-7,2 Q0,12 7,2" fill="none" stroke="#3A2540" stroke-width="5"/><path d="M-10,-34 Q-16,-48 -22,-50 M10,-34 Q16,-48 22,-50" fill="none" stroke="#3A2540" stroke-width="6"/>';

export function create(ctx, config) {
  const { art, audio, clock, input } = ctx, { items } = config, farm = config.place === 'farm';
  const picks = createPicks(items, config.taps), got = [];
  let kit, fx, root, spots = [], basket, bear, bug = null, guest = null, bugs = 0, over = false, landed = 0, placeBird = null, walkers = null, startWalk = null;

  const name = (id) => (farm ? PLACE[id] : null) ?? NAMES[id] ?? '재료';
  const draw = (i) => { spots[i].firstElementChild.innerHTML = art.wrap(art.plant(items[i], picks.left(i)), art.VB.plant); };
  const drawBasket = () => { basket.firstElementChild.innerHTML = art.wrap(art.basket(got.slice(-6)), art.VB.basket); };
  const basketRect = () => basketAt(ctx.W, ctx.H, ctx.rects.spots, ctx.rects.basket);
  const plantRect = (i) => plantAt(ctx.W, ctx.H, ctx.rects.spots[i]);
  const fruits = (i) => { const o = root.getBoundingClientRect(); return [...spots[i].querySelectorAll('.a-fruit')].map((e) => { const r = e.getBoundingClientRect(); return { x: r.x - o.x + r.width / 2, y: r.y - o.y + r.height / 2 }; }); };

  function tap(i, p, by = 'child') {
    const c = plantRect(i), id = items[i], el = spots[i].firstElementChild;
    if (over || picks.empty(i)) { silly(i, p); return; }
    const before = fruits(i);
    picks.tap(i);
    draw(i);
    // 사라진 것이 떨어질 것이다
    const after = fruits(i), gone = before.find((b) => !after.some((a) => Math.hypot(a.x - b.x, a.y - b.y) < c.w * 0.06)) ?? { x: c.x + c.w / 2, y: c.y + c.h * 0.45 };
    const n = picks.total, [cry, pitch] = CRY[id] ?? [config.sfx ?? 'pluck', 0.85 + note(n - 1) * 0.2];
    audio.sfx(cry, { pitch: pitch * (0.96 + Math.random() * 0.1) });
    if (CRY[id]) audio.sfx('pop', { gain: 0.5, pitch: 1.2 });
    if (CRY[id]) kit.hop(el, 1.1); else kit.anim(el, [{ transform: 'none' }, { transform: 'rotate(-7deg) scale(1.03,.96)', offset: 0.2 }, { transform: 'rotate(6deg)', offset: 0.5 }, { transform: 'rotate(-3deg)', offset: 0.75 }, { transform: 'none' }], { duration: 520 });
    kit.burst(gone.x, gone.y, farm ? dotsOf(id) : ['#8CC66B', '#5BA552', ...dotsOf(id)], { n: 8, r: c.w * 0.28 });
    if (p) kit.ring(p.x, p.y, 90);
    if (by === 'child') ctx.hint.progress();
    drop(id, c, gone);
    if (picks.over) { over = true; root.dataset.state = 'done'; ctx.hint.pause(true); kit.stopHand(); }
  }
  // 땅에 톡 떨어졌다가 포물선으로 바구니까지
  function drop(id, c, from) {
    const size = c.w * 0.42, html = art.wrap(art.whole(id), art.VB.whole), b = basketRect();
    const ground = { x: from.x + (from.x < c.x + c.w / 2 ? -1 : 1) * c.w * 0.05, y: Math.max(from.y + 4, c.y + c.h * 0.84) }, to = { x: b.x + b.w * (0.4 + Math.random() * 0.2), y: b.y + b.h * 0.42 };
    fx.toss(html, from, ground, { ms: DROP_MS, size, k0: 0.7, h: 0, land() {
      audio.sfx('thud', { gain: 0.5, pitch: 1.25 });
      fx.toss(html, ground, to, { ms: FLY_MS, size, k1: 0.72, h: Math.max(70, c.h * 0.5), spin: 200, land() {
        got.push(id); landed++;
        drawBasket();
        kit.squash(basket.firstElementChild);
        audio.sfx('thud', { pitch: 0.8 + note(landed - 1) * 0.3 });
        kit.burst(to.x, to.y, dotsOf(id), { n: 6, r: b.w * 0.3, size: 10 });
        if (bear) kit.hop(bear.firstElementChild, 0.4);
        if (landed === picks.max) clock.after(200, finish);
      } });
    } });
  }
  // 다 딴 자리: 애벌레가 까꿍, 농장 친구는 또 대답
  function silly(i, p) {
    const c = plantRect(i), id = items[i], el = spots[i].firstElementChild;
    kit.anim(el, [0, -7, 6, -4, 3, 0].map((r) => ({ transform: `rotate(${r}deg)` })), { duration: 420 });
    if (p) kit.ring(p.x, p.y, 70);
    if (CRY[id]) { audio.sfx(CRY[id][0], { pitch: 1.25, gain: 0.8 }); return; }
    audio.sfx('boing', { pitch: 1 + Math.random() * 0.4, gain: 0.7 });
    if (spots[i].querySelector('.st2-worm')) return;
    const box = kit.el('st2-worm', el, art.wrap(worm, '-34 -56 68 112')), w = c.w * 0.2;
    kit.box(box, { x: c.w * 0.5 - w / 2, y: c.h * 0.34, w, h: w * 1.65 });
    kit.anim(box.firstElementChild, [{ transform: 'translateY(100%)' }, { transform: 'translateY(-4%)', offset: 0.25 }, { transform: 'rotate(8deg)', offset: 0.5 }, { transform: 'rotate(-8deg)', offset: 0.72 }, { transform: 'translateY(100%)' }], { duration: 1000, fill: 'both', fade: true });
    clock.after(1000, () => box.remove());
  }
  // 다 땄다. 새가 재료 하나를 물고 놀러 온다: 톡 하면 떨어뜨리고, 그냥 두어도 바구니에 놓고 간다
  function finish() {
    bug?.remove(); bug = null;
    const id = items[bugs % items.length];
    let s, at, size, gone = false;
    const me = guest = kit.button('bird', '재료를 물고 온 새 톡 누르기');
    me.classList.add('st2-bird');
    me.innerHTML = `<div class="st-fill st2-bob">${art.wrap(bird, '-74 -64 148 128')}<div class="st2-load">${art.wrap(art.whole(id), art.VB.whole)}</div></div>`;
    placeBird = () => { // 화면이 바뀌면 새 바구니 곁으로. 이미 떠나는 중이면 그대로 간다
      if (gone) return;
      const r = basketRect();
      s = Math.max(128, Math.min(200, Math.min(ctx.W, ctx.H) * 0.36)); size = s * 0.5;
      at = { x: Math.min(ctx.W - s / 2, r.x - r.w * 0.06), y: Math.max(s * 0.55, r.y - s * 0.2) };
      kit.box(me, { x: at.x - s / 2, y: at.y - s / 2, w: s, h: s });
    };
    placeBird();
    audio.sfx('giggle', { pitch: 1.5, gain: 0.5 });
    kit.anim(me, [{ transform: `translate(${ctx.W - at.x + s}px,-60px)` }, { transform: `translate(${(ctx.W - at.x) * 0.4}px,26px) rotate(-6deg)`, offset: 0.6 }, { transform: 'none' }], { duration: 760, easing: 'ease-out', fade: true });
    const drop = (p) => {
      if (gone) return;
      gone = true; off();
      if (p) { kit.ring(p.x, p.y, 100); audio.sfx('squeak', { pitch: 1.3, gain: 0.7 }); } else audio.sfx('whoosh', { gain: 0.5 });
      kit.burst(at.x, at.y, ['#8DB8E6', '#FFFDF8', '#6B9AD0'], { n: p ? 12 : 6, r: s * 0.5 });
      me.querySelector('.st2-load').remove();
      const b = basketRect(), to = { x: b.x + b.w * 0.5, y: b.y + b.h * 0.42 };
      fx.toss(art.wrap(art.whole(id), art.VB.whole), { x: at.x - s * 0.34, y: at.y + s * 0.2 }, to, { ms: 420, size, h: 60, k1: 0.8, spin: 180, land() {
        got.push(id); drawBasket();
        kit.squash(basket.firstElementChild);
        audio.sfx('thud', { pitch: 1.3 }); audio.sfx('greet', { gain: 0.7 });
        fx.twinkles(b, 5);
      } });
      kit.anim(me, [{ transform: 'none' }, { transform: 'rotate(-360deg) scale(1.15)', offset: p ? 0.45 : 0.01 }, { transform: `translate(${-at.x - s}px,${-at.y * 0.7}px) rotate(-360deg) scale(.8)` }], { duration: 950, easing: 'ease-in', fill: 'forwards' });
      clock.after(950, () => { me.remove(); guest = placeBird = null; });
      clock.after(900, march);
    };
    const off = clock.after(760 + GIFT_MS, () => drop());
    input.tapTarget(me, { onTap: drop });
  }
  // 바구니와 곰이 통통통 부엌으로
  function march() {
    const n = 6;
    root.classList.add('is-march');
    bear.firstElementChild.innerHTML = bearArt('cheer', 'an-dance');
    if (config.voice?.done) audio.voice(config.voice.done);
    startWalk = () => { // 회전하면 새 자리에서 가던 만큼 이어 걷는다
    const b = basketRect(), p = bearSpot(ctx.W, ctx.H, ctx.rects.spots, ctx.rects.basket), line = Math.min(ctx.H - 8, b.y + b.h + 60);
    const was = walkers.map((m) => { const t = m?.currentTime; m?.cancel(); return t; });
    const walk = (el, r, delay, from) => { const m = kit.anim(el, marchPoints(-(r.x + r.w + 30), line - r.y - r.h, n, r.h * 0.16).map((q, i) => ({ transform: `translate(${q.x.toFixed(0)}px,${q.y.toFixed(0)}px) rotate(${q.r}deg)`, offset: q.t, easing: i % 2 ? 'ease-in' : 'ease-out' })), { duration: MARCH_MS, delay, keep: true }); if (m && from) m.currentTime = from; return m; };
    const lead = p.x + p.w / 2 < b.x;                // 왼쪽에 있던 곰은 앞장서고, 아니면 뒤따라간다
    walkers = [walk(basket, b, lead ? 520 : 0, was[0]), walk(bear, p, lead ? 0 : 480, was[1])];
    };
    walkers = []; startWalk();
    for (let i = 1; i <= n; i++) clock.after((MARCH_MS * i) / n, () => audio.sfx(i % 2 ? 'boing' : 'thud', { pitch: 0.9 + note(i % 6) * 0.25, gain: 0.5 }));
    clock.after(MARCH_MS + 250, () => ctx.done());
  }

  // ---------- 지나가는 손님 ----------
  function visit() {
    if (over || bug || guest) return;
    const first = spots.length ? ctx.rects.spots[0] : { y: 200 }, s = Math.max(76, Math.min(130, Math.min(ctx.W, ctx.H) * 0.22)), y = Math.max(s / 2 + 4, Math.min(first.y * 0.55, ctx.H * 0.3)), isBee = bugs++ % 2;
    const me = bug = kit.el('st2-bug', root, `<div>${isBee ? art.wrap(bee, '-64 -64 128 128') : art.wrap(art.butterfly('#FFD54A', '#FFF3C9'), '-34 -34 68 68')}</div>`);
    kit.box(me, { x: ctx.W / 2 - s / 2, y: y - s / 2, w: s, h: s });
    const L = ctx.W / 2 + s, dir = isBee ? 1 : -1, fly = [[-1, 20], [-0.55, -14], [-0.2, 18], [0.15, -12], [0.55, 16], [1, -20]].map(([t, v]) => ({ transform: `translate(${(-dir * t * L).toFixed(0)}px,${v}px) rotate(${v / 2}deg)` }));
    const leave = () => { if (bug === me) bug = null; me.remove(); };
    kit.anim(me, fly, { duration: 5200, easing: 'linear', fill: 'both' });
    const off = clock.after(kit.calm ? 2400 : 5200, leave);
    input.tapTarget(me, { onTap(p) { // 간지럼을 타고 뱅그르르 날아간다
      if (me.dataset.hit2) return;
      me.dataset.hit2 = 1; off();
      audio.sfx('giggle'); kit.burst(p.x, p.y, ['#FFD54A', '#F3AFA8', '#FFFDF8'], { n: 8 });
      kit.anim(me.firstElementChild, [{ transform: 'none' }, { transform: 'rotate(360deg) scale(1.2)', offset: 0.5 }, { transform: 'translateY(-260px) rotate(720deg) scale(.5)' }], { duration: 760, easing: 'ease-in', fill: 'both' });
      clock.after(760, leave);
    } });
  }
  const bearArt = (pose, cls = 'an-breathe') => art.wrap(art.bear('happy', pose), art.VB.bear, { cls });
  const background = () => {
    const y = () => { const s = ctx.rects.spots, b = ctx.rects.basket, row = b.y === s[0].y; return s[0].y + s[0].h * (row ? 0.4 : ctx.H > ctx.W ? 0.16 : 0.36); };
    ctx.setBackground((w, h, safe) => art.garden(w, h, { weather: ctx.weather, place: farm ? 'farm' : 'garden', counterY: Math.round((safe?.t ?? 0) + y()) }));
  };

  return {
    mount(r) {
      root = r;
      root.classList.add('st', 'st-pick');
      Object.assign(root.dataset, { screen: config.id, state: 'open' });
      kit = createKit(ctx, root); fx = extend(ctx, kit, root);
      bear = kit.el('st-art st2-pal', root, `<div class="st-fill">${bearArt('wave', 'an-wave')}</div>`);
      clock.after(2600, () => { if (!over) bear.firstElementChild.innerHTML = bearArt('idle'); });
      spots = items.map((id, i) => {
        const b = kit.button('spot-' + i, `${name(id)} 톡톡 누르기`);
        kit.el('st-fill st2-plant', b);
        input.tapTarget(b, { onTap: (p) => tap(i, p) });
        return b;
      });
      basket = kit.el('st2-basket', root, '<div class="st-fill"></div>');
      input.tapTarget(basket, { onTap(p) { audio.sfx('soft', { pitch: 1.2 }); kit.hop(basket.firstElementChild, 0.7); kit.ring(p.x, p.y, 80); } });
      this.resize();
      spots.forEach((b, i) => kit.anim(b.firstElementChild, [{ transform: 'scale(.3,.1)' }, { transform: 'scale(.95,1.1)', offset: 0.65 }, { transform: 'none' }], { duration: 420, delay: i * 110, fill: 'backwards' }));
      clock.after(BUG_FIRST, visit);
      clock.every(BUG_EVERY, visit);
    },
    resize() {
      const { spots: s, basket: b } = ctx.rects, at = bearSpot(ctx.W, ctx.H, s, b);
      spots.forEach((el, i) => { const q = plantRect(i); kit.box(el, s[i]); kit.box(el.firstElementChild, { ...q, x: q.x - s[i].x, y: q.y - s[i].y }); draw(i); });
      kit.box(basket, basketRect()); drawBasket();
      kit.box(bear, at);
      background();
      kit.stopHand(); kit.hidePaw(); bug?.remove(); bug = null; placeBird?.(); startWalk?.();
    },
    demo() { const i = picks.next(); if (over || i < 0) return; const c = plantRect(i); kit.hand(c.x + c.w * 0.5, c.y + c.h * 0.45); },
    stopDemo() { kit.stopHand(); },
    assist() {
      const i = picks.next();
      if (over || i < 0) return;
      const c = centerOf(plantRect(i));
      kit.stopHand();
      kit.paw(c.x, c.y, () => { if (!picks.empty(i)) tap(i, c, 'bear'); });
    },
    progress: () => picks.total,
    pause(on) { kit.pause(on); },
    unmount() { kit.clear(); },
  };
}
