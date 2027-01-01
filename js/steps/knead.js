// 반죽: 톡마다 철퍼덕 넓어지고 밀대가 지나간다. 다 되면 곰이 빙글 던졌다 받는다.
import { createKit } from './dishView.js';
import { createBear, endStep, extend, roomFor, slots, spareRect } from './kit2.js';

const FLOUR = ['#FFFDF8', '#F6E7CC', '#FBE6B8'];
const UP_MS = 1250, WAIT_MS = 1700, MORE = 2;   // 한 번 던지는 시간, 더 던질지 기다리는 시간, 더 던질 수 있는 횟수

/** n 번째 톡 뒤의 모습(0~5)과 살짝 더한 크기. 톡마다 반드시 달라진다 */
export function kneadLook(n, taps) {
  const t = Math.min(1, n / taps), level = Math.min(5, Math.ceil(5 * t));
  return { level, scale: 1 + 0.05 * (5 * t - level) };
}
/** 던지기 길: t 0~1 에서 솟은 높이(0~1)와 돈 각도. 손에서 떠나 손으로 돌아온다 */
export function tossAt(t) { return { up: 4 * t * (1 - t), turn: 360 * t }; }

export function create(ctx, config) {
  const { art, audio, clock, input } = ctx;
  let kit, fx, root, dough, skin, pin, bear, sack, chef, n = 0, over = false, side = 1, pinAt = 1, air = '', throws = 0, drop = null;

  const drawDough = (final) => {
    const { level, scale } = kneadLook(n, config.taps);
    skin.innerHTML = art.wrap(final ? art.dough() : art.doughBall(level), art.VB.pizza);
    skin.style.transform = final ? '' : `scale(${scale.toFixed(3)})`;
  };
  function placePin() {
    const d = ctx.rects.dough, w = d.w * 0.86, y = d.y + d.h * (pinAt > 0 ? 0.9 : 0.16);
    kit.box(pin, { x: d.x + (d.w - w) / 2, y: 0, w, h: (w * 80) / 340 });
    pin.style.transform = `translate(0,${y - (w * 40) / 340}px) rotate(${pinAt > 0 ? -5 : 4}deg)`;
  }
  function hit(p, by = 'child', rubbing = false) {
    const d = ctx.rects.dough, skinBox = body();
    if (!rubbing) kit.ring(p.x, p.y, 110);
    if (over) { if (air === 'hold') throwUp(); else audio.sfx('soft', { gain: 0.5 }); return; }
    n++; side = -side;
    // 누른 쪽이 푹 꺼졌다가 출렁인다. 커질수록 소리가 낮고 납작해진다
    skinBox.style.transformOrigin = `${(((p.x - d.x) / d.w) * 100).toFixed(0)}% ${(((p.y - d.y) / d.h) * 100).toFixed(0)}%`;
    kit.anim(skinBox, [{ transform: 'none' }, { transform: `scale(1.13,.78) rotate(${side * 3}deg)`, offset: 0.2 }, { transform: 'scale(.93,1.08)', offset: 0.48 }, { transform: 'scale(1.04,.96)', offset: 0.74 }, { transform: 'none' }], { duration: 560 });
    audio.sfx(config.sfx ?? 'knead', { pitch: 1.25 - (n / config.taps) * 0.4 });
    audio.sfx('thud', { gain: 0.4, pitch: 0.9 });
    drawDough();
    pinAt = -pinAt; placePin();
    kit.anim(pin.firstElementChild, [{ transform: 'none' }, { transform: 'scale(1,.86)', offset: 0.4 }, { transform: 'none' }], { duration: 320 });
    kit.burst(p.x, p.y, FLOUR, { n: 9, r: d.w * 0.2, size: 15 });
    bear.hop(0.35);
    if (by === 'child') ctx.hint.progress();
    if (n >= config.taps) { over = true; root.dataset.state = 'done'; ctx.hint.pause(true); kit.stopHand(); clock.after(520, toss); }
  }

  // ---------- 곰의 묘기 ----------
  function placeChef() {
    const d = ctx.rects.dough, s = d.w * 0.7;
    kit.box(chef, { x: d.x + (d.w - s) / 2, y: d.y + d.h * 1.02 - s, w: s, h: s });
  }
  const body = () => dough.firstElementChild;
  /** 납작하게 누운 반죽. q 높이 0~1, k 이번 던지기의 세기 */
  function pose(t, k) {
    const d = ctx.rects.dough, q = tossAt(t), hand = -d.h * 0.08, top = Math.max(8 - d.y - d.h * 0.35, -d.h * 0.62);
    return `translateY(${(hand + (top - hand) * q.up * k).toFixed(1)}px) scale(${(0.5 + 0.06 * q.up).toFixed(3)},${(0.2 + 0.1 * q.up).toFixed(3)}) rotate(${q.turn.toFixed(0)}deg)`;
  }
  function toss() {
    root.classList.add('is-toss');
    pin.style.opacity = 0;
    chef.innerHTML = art.wrap(art.bear('happy', 'cheer'), art.VB.bear);
    placeChef();
    kit.anim(chef, [{ opacity: 0, transform: 'translateY(12%) scale(.9)' }, { opacity: 1, transform: 'none' }], { duration: 260, fade: true });
    chef.style.opacity = 1;
    body().style.transformOrigin = '50% 50%';
    drawDough(true);
    air = 'lift';
    body().style.transform = pose(0, 1);
    kit.anim(body(), [{ transform: 'none' }, { transform: pose(0, 1) }], { duration: 320 });
    clock.after(340, throwUp);
  }
  // 휙! 빙글 돌아 다시 손 위로. 톡 하면 두 번까지 더 높이 던지고, 가만있으면 내려놓는다
  function throwUp() {
    drop?.(); drop = null;
    air = 'fly';
    const k = 0.7 + throws * 0.15, N = 16;
    kit.stopHand();
    kit.anim(body(), Array.from({ length: N + 1 }, (_, i) => ({ transform: pose(i / N, k), offset: i / N })), { duration: UP_MS, easing: 'linear' });
    kit.squash(chef.firstElementChild);
    audio.sfx('whoosh', { pitch: 1 + throws * 0.2 }); audio.sfx('boing', { pitch: 1 + throws * 0.25, gain: 0.5 });
    clock.after(UP_MS, () => {
      const d = ctx.rects.dough, last = throws++ >= MORE;
      kit.squash(chef.firstElementChild);
      audio.sfx('thud', { pitch: 1.1 + throws * 0.12, gain: 0.7 });
      kit.burst(d.x + d.w / 2, d.y + d.h * 0.42, FLOUR, { n: 8, r: d.w * 0.3, size: 12 });
      if (last) { clock.after(160, land); return; }
      air = 'hold';
      if (throws === 1) kit.hand(d.x + d.w * 0.56, d.y + d.h * 0.44, { ms: WAIT_MS - 200 });
      drop = clock.after(WAIT_MS, land);
    });
  }
  function land() {
    drop = null; air = 'land';
    const OUT = 420;
    kit.stopHand();
    kit.anim(body(), [{ transform: pose(0, 1) }, { transform: 'none' }], { duration: OUT, easing: 'ease-in' });
    body().style.transform = '';
    clock.after(OUT - 60, () => {
      audio.sfx('thud'); audio.sfx('tada', { gain: 0.8 });
      const d = ctx.rects.dough;
      kit.burst(d.x + d.w / 2, d.y + d.h / 2, FLOUR, { n: 16, r: d.w * 0.52, size: 18 });
      chef.style.opacity = 0;
      root.classList.remove('is-toss');
      clock.after(80, () => kit.squash(body()));
      fx.twinkles(d, 6);
      bear.hop(0.8);
      endStep(ctx, config, 1400);
    });
  }

  const sackRect = () => { const s = spareRect(ctx.W, ctx.H, ctx.rects.dough); return s && slots(s, 1, 230)[0]; };
  return {
    mount(r) {
      root = r;
      root.classList.add('st', 'st-knead');
      Object.assign(root.dataset, { screen: config.id, state: 'open' });
      kit = createKit(ctx, root); fx = extend(ctx, kit, root);
      bear = createBear(ctx, kit, root, { stand: () => ctx.rects.dough.y * 1.33, cut: () => ctx.rects.dough.y + 2 });
      sack = kit.el('st2-basket', root, `<div class="st-fill">${art.wrap(art.whole('flour'), art.VB.whole)}</div>`);
      input.tapTarget(sack, { onTap(p) { audio.sfx('poof'); kit.hop(sack.firstElementChild, 0.6); kit.burst(p.x, p.y - 20, FLOUR, { n: 14, r: 80, size: 18, up: 30 }); } });
      dough = kit.button('dough', '반죽 톡톡 누르기');
      skin = kit.el('st-fill st2-grow', kit.el('st-fill', dough));
      chef = kit.el('st-art st2-chef', root);
      pin = kit.el('st-art st2-pin', root, `<div class="st-fill">${art.wrap(art.pin(), art.VB.pin)}</div>`);
      input.rubTarget(dough, fx.scrub(hit, { step: 90, ms: 380 }));
      this.resize();
      drawDough();
      kit.anim(body(), [{ transform: 'translateY(-90%) scale(.8,1.1)' }, { transform: 'scale(1.16,.76)', offset: 0.55 }, { transform: 'scale(.95,1.06)', offset: 0.78 }, { transform: 'none' }], { duration: 560, fade: true });
      clock.after(300, () => audio.sfx('thud'));
    },
    resize() {
      kit.box(dough, ctx.rects.dough);
      const s = sackRect();
      sack.hidden = !s;
      if (s) kit.box(sack, s);
      bear.place(); placePin(); placeChef();
      if (air === 'hold') body().style.transform = pose(0, 1);
      roomFor(ctx, 'sauce', ctx.H > ctx.W ? () => ctx.rects.dough.y + 1 : undefined);
      kit.stopHand(); kit.hidePaw();
    },
    demo() { if (over) return; const d = ctx.rects.dough; kit.hand(d.x + d.w * 0.54, d.y + d.h * 0.5); },
    stopDemo() { kit.stopHand(); },
    assist() {
      if (over) return;
      const d = ctx.rects.dough, p = { x: d.x + d.w * 0.6, y: d.y + d.h * 0.5 };
      kit.stopHand();
      kit.paw(p.x, p.y, () => { if (!over) hit(p, 'bear'); }, { from: 'right' });
    },
    progress: () => n,
    pause(on) { kit.pause(on); },
    unmount() { kit.clear(); },
  };
}
