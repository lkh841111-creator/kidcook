// 씻기: 물에 둥둥 뜬 재료를 톡톡, 쓱쓱. 흙이 벗겨지고 거품이 뽀글뽀글.
import { createKit } from './dishView.js';
import { byDistance, createBear, extend, note, roomFor, slots, spareRect } from './kit2.js';

const AT = [[-76, -48], [78, -38], [-14, 74]];   // 재료 자리(개수대 좌표)
const SIZE = 142, DUCK = { x: 112, y: 92 }, DUCK_W = 92, MAX_BUBBLES = 14;
const RINSE_MS = 1000, OUT_MS = 2300;
const WAVE = '<path d="M0,0 H300 V300 q-25,44 -50,0 t-50,0 t-50,0 t-50,0 t-50,0 t-50,0 Z" fill="#A9E1F5" fill-opacity=".9"/><path d="M40,30 V210 M110,0 V250 M180,40 V220 M250,10 V240" fill="none" stroke="#FFFDF8" stroke-width="12" stroke-opacity=".85"/>';

/** 흙 벗기기 세기(화면 없음). 흙은 재료마다 3겹. taps 번이면 모두 깨끗하다.
 *  order: 가까운 재료부터의 번호. 벗겨진 재료 목록을 돌려준다. */
export function createWash(count, taps) {
  const dirt = Array(count).fill(3), all = count * 3;
  let n = 0;
  return {
    dirt,
    get total() { return n; },
    get over() { return n >= taps; },
    get clean() { return n / taps; },
    tap(order) {
      if (n >= taps) return [];
      const before = Math.round((all * n) / taps);
      n++;
      let want = Math.round((all * n) / taps) - before;
      const hit = new Set();
      while (want > 0) {
        const i = order.find((k) => dirt[k] > 0);
        if (i === undefined) break;
        dirt[i]--; want--; hit.add(i);
      }
      return [...hit];
    },
  };
}

export function create(ctx, config) {
  const { art, audio, clock, input } = ctx, { items } = config;
  const wash = createWash(items.length, config.taps);
  let kit, fx, root, sink, water, food = [], duck, basket, bear, duckAt = { ...DUCK }, over = false, bubbles = [], swim = 0;

  const unit = (p) => { const d = ctx.rects.dough; return { x: ((p.x - d.x) / d.w) * 412 - 206, y: ((p.y - d.y) / d.h) * 412 - 206 }; };
  const stage = (u) => { const d = ctx.rects.dough; return { x: d.x + ((u.x + 206) / 412) * d.w, y: d.y + ((u.y + 206) / 412) * d.h }; };
  const put = (el, x, y, w) => Object.assign(el.style, { left: ((x + 206 - w / 2) / 412) * 100 + '%', top: ((y + 206 - w / 2) / 412) * 100 + '%', width: (w / 412) * 100 + '%', height: (w / 412) * 100 + '%' });
  const drawFood = (i) => { food[i].querySelector('.st2-skin').innerHTML = art.wrap(art.whole(items[i]) + art.dirt(wash.dirt[i]), art.VB.whole); };
  const drawWater = () => { water.innerHTML = art.wrap(art.sink(wash.clean), art.VB.pizza); };
  const spots = AT.map(([x, y]) => ({ x, y }));

  function bubble(x, y) {
    if (bubbles.length >= MAX_BUBBLES) pop(bubbles[0], false);
    const r = 15 + Math.random() * 17, a = Math.random() * 6.283, l = 26 + Math.random() * 70;
    let bx = x + Math.cos(a) * l, by = y + Math.sin(a) * l;
    const d = Math.hypot(bx, by); if (d > 150) { bx *= 150 / d; by *= 150 / d; }
    const el = kit.el('st2-bubble', sink, `<div>${art.wrap(art.bubble(30), '-36 -36 72 72')}</div>`), b = { el, x: bx, y: by, r };
    put(el, bx, by, r * 2.3);
    kit.anim(el, [{ transform: `translate(${(x - bx) * 0.5}px,${(y - by) * 0.5}px) scale(0)` }, { transform: 'scale(1.15)', offset: 0.7 }, { transform: 'none' }], { duration: 360, fill: 'backwards', fade: true });
    bubbles.push(b);
    clock.after(3200 + Math.random() * 2600, () => pop(b, false));
  }
  function pop(b, loud) {
    const i = bubbles.indexOf(b);
    if (i < 0) return;
    bubbles.splice(i, 1);
    kit.anim(b.el, [{ transform: 'none', opacity: 1 }, { transform: 'scale(1.5)', opacity: 0 }], { duration: 150, fill: 'forwards' });
    clock.after(150, () => b.el.remove());
    if (!loud) return;
    audio.sfx('pop', { pitch: 1.9 - b.r / 32, gain: 0.5 });
    const p = stage(b); kit.burst(p.x, p.y, ['#FFFDF8', '#BEE6F2'], { n: 5, r: b.r * 1.4, size: 7, up: 4 });
  }

  function hit(p, by = 'child', rubbing = false) {
    const u = unit(p);
    for (const b of bubbles.filter((b) => Math.hypot(b.x - u.x, b.y - u.y) < b.r + 20)) pop(b, true);
    const nearDuck = !rubbing && Math.hypot(u.x - duckAt.x, u.y - duckAt.y) < 62;
    if (nearDuck) { // 오리가 삑! 물장구를 쳐서 옆 재료도 씻긴다
      audio.sfx('squeak', { pitch: 0.95 + Math.random() * 0.25 });
      kit.anim(duck.firstElementChild, [{ transform: 'none' }, { transform: 'scale(1.18,.72)', offset: 0.2 }, { transform: 'translateY(-26%) rotate(-12deg) scale(.95,1.1)', offset: 0.5 }, { transform: 'rotate(8deg)', offset: 0.75 }, { transform: 'none' }], { duration: 520 });
    }
    if (!rubbing) kit.ring(p.x, p.y, 110);
    if (over) { audio.sfx('splash', { gain: 0.5, pitch: 1.3 }); wobble(byDistance(spots, u)[0]); return; }
    const done = wash.tap(byDistance(spots, u));
    audio.sfx(config.sfx ?? 'bubble', { pitch: 0.85 + wash.clean * 0.6 });
    if (!rubbing) audio.sfx('splash', { gain: 0.45 });
    drawWater();
    for (const i of done) {
      drawFood(i); wobble(i);
      const c = stage(spots[i]);
      kit.burst(c.x, c.y, ['#A97B52', '#C9A27A', '#BEE6F2'], { n: 7, r: ctx.rects.dough.w * 0.16, size: 10 });
      if (!wash.dirt[i]) { fx.twinkle(c.x + 22, c.y - 26, ctx.rects.dough.w * 0.13); audio.sfx('sparkle', { gain: 0.5, pitch: 0.9 + i * 0.15 }); }
    }
    for (let k = 0; k < (rubbing ? 2 : 4); k++) bubble(u.x, u.y);
    drift(u);
    bear.hop(0.35);
    if (by === 'child') ctx.hint.progress();
    if (wash.over) finish();
  }
  function wobble(i) {
    kit.anim(food[i].firstElementChild, [{ transform: 'none' }, { transform: 'scale(.86) rotate(-14deg)', offset: 0.25 }, { transform: 'scale(1.08) rotate(10deg)', offset: 0.6 }, { transform: 'none' }], { duration: 460 });
  }
  function drift(u) { // 물결에 오리가 살짝 밀려난다
    const a = Math.atan2(duckAt.y - u.y, duckAt.x - u.x), cands = [[112, 92], [128, 74], [88, 118], [-118, 88], [-100, 106]].map(([x, y]) => ({ x, y }));
    swim++;
    const near = cands.slice(0, 3), t = { x: duckAt.x + Math.cos(a) * 40, y: duckAt.y + Math.sin(a) * 40 };
    duckAt = near[byDistance(near, t)[0]] ?? DUCK;
    put(duck, duckAt.x, duckAt.y, DUCK_W);
  }
  function finish() {
    over = true;
    root.dataset.state = 'done';
    ctx.hint.pause(true); kit.stopHand();
    bear.hop(0.8);
    clock.after(420, () => { // 물을 촥! 거품과 흙이 한꺼번에 씻겨 나간다
      const c = stage({ x: 0, y: 30 }), w = ctx.rects.dough.w;
      audio.sfx('splash', { pitch: 0.75 }); audio.sfx('whoosh', { gain: 0.6 });
      const box = kit.el('st2-rinse', sink, `<div>${art.wrap(WAVE, '0 0 300 360')}</div>`);
      kit.anim(box.firstElementChild, [{ transform: 'translateY(-120%)' }, { transform: 'translateY(0)', offset: 0.45 }, { transform: 'translateY(110%)' }], { duration: RINSE_MS, easing: 'ease-in-out', fill: 'both', fade: true });
      clock.after(kit.calm ? 200 : RINSE_MS, () => box.remove());
      clock.after(300, () => {
        for (const b of [...bubbles]) pop(b, false);
        food.forEach((_, i) => wobble(i));
        for (const dx of [-0.34, 0, 0.34]) kit.burst(c.x + dx * w, c.y, ['#BEE6F2', '#FFFDF8', '#8CD4EC'], { n: 10, r: w * 0.26, size: 16, up: 40 });
        audio.sfx('splash', { pitch: 1.1, gain: 0.7 });
      });
    });
    clock.after(420 + RINSE_MS, () => {
      audio.sfx('sparkle');
      bear.hop(0.8);
      fx.twinkles(ctx.rects.dough, 9);
      if (config.voice?.done) audio.voice(config.voice.done);
    });
    // 깨끗한 재료가 하나씩 바구니로 폴짝
    items.forEach((id, i) => clock.after(OUT_MS + i * 300, () => {
      const r = basketRect(), from = stage(spots[i]), size = (ctx.rects.dough.w * SIZE) / 412;
      food[i].style.visibility = 'hidden';
      audio.sfx('splash', { gain: 0.5, pitch: 1 + i * 0.15 });
      kit.burst(from.x, from.y, ['#BEE6F2', '#FFFDF8'], { n: 8, r: 60 });
      const to = r ? { x: r.x + r.w / 2, y: r.y + r.h * 0.4 } : { x: ctx.W / 2, y: ctx.H + 80 };
      fx.toss(art.wrap(art.whole(id), art.VB.whole), from, to, { ms: 420, size, h: 110, k1: r ? (r.w * 0.34) / size : 0.6, spin: 160, land() {
        filled.push(id); drawBasket();
        kit.squash(basket.firstElementChild);
        audio.sfx('thud', { pitch: 0.9 + note(i) * 0.25, gain: 0.7 });
      } });
    }));
    clock.after(OUT_MS + items.length * 300 + 420 + 800, () => ctx.done());
  }
  let filled = [...items];
  const basketRect = () => { const s = spareRect(ctx.W, ctx.H, ctx.rects.dough); return s && slots(s, 1, 250)[0]; };
  const drawBasket = () => { basket.firstElementChild.innerHTML = art.wrap(art.basket(filled), art.VB.basket); };
  const layoutAll = () => {
    kit.box(sink, ctx.rects.dough);
    const r = basketRect();
    basket.hidden = !r;
    if (r) kit.box(basket, r);
    bear.place();
  };

  return {
    mount(r) {
      root = r;
      root.classList.add('st', 'st-wash');
      Object.assign(root.dataset, { screen: config.id, state: 'open' });
      kit = createKit(ctx, root); fx = extend(ctx, kit, root);
      bear = createBear(ctx, kit, root);
      basket = kit.el('st2-basket', root, '<div class="st-fill"></div>');
      sink = kit.button('sink', '재료 톡톡 씻기');
      water = kit.el('st-fill', sink);
      food = items.map((id, i) => {
        const el = kit.el('st2-float', sink, '<div class="st-fill"><div class="st-fill st2-skin st2-bob"></div></div>');
        el.dataset.food = id;
        el.style.setProperty('--d', -i * 0.9 + 's');
        put(el, AT[i][0], AT[i][1], SIZE);
        return el;
      });
      duck = kit.el('st2-float st2-duck', sink, `<div class="st-fill"><div class="st-fill st2-bob">${art.wrap(art.duck(), art.VB.duck)}</div></div>`);
      put(duck, duckAt.x, duckAt.y, DUCK_W);
      const rub = fx.scrub(hit, { step: 60, ms: 300 });
      input.rubTarget(sink, rub);
      input.tapTarget(basket, { onTap(p) { audio.sfx('soft'); kit.ring(p.x, p.y, 80); kit.hop(basket.firstElementChild, 0.6); } });
      this.resize();
      // 바구니에서 물로 퐁당퐁당
      const b = basketRect(), from = b ? { x: b.x + b.w / 2, y: b.y + b.h * 0.4 } : { x: ctx.W / 2, y: -80 };
      food.forEach((el, i) => {
        const to = stage(spots[i]);
        kit.anim(el, [{ transform: `translate(${from.x - to.x}px,${from.y - to.y}px) scale(.5)` }, { transform: `translate(${(from.x - to.x) * 0.45}px,${(from.y - to.y) * 0.45 - 110}px) scale(1.05)`, offset: 0.5 }, { transform: 'scale(.9)', offset: 0.85 }, { transform: 'none' }], { duration: 480, delay: i * 190, fill: 'backwards', fade: true });
        clock.after(430 + i * 190, () => { const c = stage(spots[i]); audio.sfx('splash', { gain: 0.6, pitch: 0.9 + i * 0.12 }); kit.burst(c.x, c.y, ['#BEE6F2', '#FFFDF8'], { n: 7, r: 64 }); if (i === 2 && !over) { filled = []; drawBasket(); } });
      });
    },
    resize() {
      layoutAll(); drawWater(); food.forEach((_, i) => drawFood(i)); drawBasket();
      roomFor(ctx, 'sauce', ctx.H > ctx.W ? () => ctx.rects.dough.y + 1 : undefined);
      kit.stopHand(); kit.hidePaw();
    },
    demo() { if (over) return; const i = Math.max(0, wash.dirt.findIndex((v) => v > 0)), c = stage(spots[i]); kit.hand(c.x, c.y); },
    stopDemo() { kit.stopHand(); },
    assist() {
      if (over) return;
      const i = Math.max(0, wash.dirt.findIndex((v) => v > 0)), c = stage(spots[i]);
      kit.stopHand();
      kit.paw(c.x, c.y, () => { if (!over) hit(stage(spots[i]), 'bear'); }, { from: 'right' });
    },
    progress: () => wash.total,
    pause(on) { kit.pause(on); },
    unmount() { kit.clear(); bubbles = []; },
  };
}
