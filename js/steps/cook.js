// ④ 굽기: 곰이 넣고, 굽고, 띵 하면 곰을 톡 해서 꺼낸다. 오븐은 그림일 뿐 누르지 않는다.
import { createKit, dishImage, dishInner, dishItems } from './dishView.js';

const CARRY_MS = 750, FLY_MS = 480, SHUT_MS = 260;  // 들고 보여 주기, 옮기기, 문 닫기
const DEAF_MS = 700;    // "띵" 직후 받지 않는 시간
const LEAVE_MS = 2000;  // 꺼낸 뒤 김이 사라지기까지
const HOLD = 0.62, HOLD_Y = 0.36;

/** 치즈가 보글거리는 자리(-1~1). 치즈가 없으면 소스에 작은 거품 몇 개 */
export function bubbleSpots(items) {
  const cheese = items.filter((t) => t.id === 'cheese').slice(0, 9);
  if (cheese.length) return cheese.flatMap((t, i) => [{ x: t.x - 0.08, y: t.y + 0.02, i, kind: 'cheese' }, { x: t.x + 0.1, y: t.y - 0.06, i: i + 0.5, kind: 'cheese' }]);
  return [[-0.35, -0.3], [0.3, -0.1], [-0.1, 0.4], [0.42, 0.35]].map(([x, y], i) => ({ x, y, i, kind: 'sauce' }));
}

export function create(ctx, config) {
  const { art, audio, clock, input } = ctx;
  let kit, root, shade, ovenEl, bubbles, bear, glow, bearArt, flyer = null, state = '', readyAt = 0, stopSizzle = null, shown = {};

  const set = (s) => { state = s; root.dataset.state = s; };
  const inner = (baked) => dishInner(ctx.dish, { baked });
  const held = (baked) => `<g transform="scale(${HOLD} ${HOLD_Y})">${inner(baked)}</g>`;

  function drawOven(o = {}) {
    shown = { ...shown, ...o };
    const { pizza, ...rest } = shown;
    // 굽는 동안은 날것 위에 구운 그림이 서서히 나타난다
    const pic = !pizza ? '' : pizza === 'baked' ? inner(true) : pizza === 'raw' ? inner(false) : `${inner(false)}<g class="st-browning">${inner(true)}</g>`;
    ovenEl.innerHTML = art.wrap(art.oven({ ...rest, inner: pic }), '0 0 320 320');
  }
  function drawBear(ex, pose, { hold = '', cls = 'an-breathe' } = {}) {
    bearArt.className = 'st-fill ' + cls;
    bearArt.innerHTML = art.wrap(art.bear(ex, pose, { hold }), art.VB.bear);
  }
  // 두 자리 사이로 피자 나르기
  const places = () => {
    const o = ctx.rects.oven, b = ctx.rects.bear, k = o.w / 320, m = b.w / 404;
    return { oven: { x: o.x + 160 * k, y: o.y + 222 * k, sx: 0.56 * k, sy: 0.27 * k }, bear: { x: b.x + 202 * m, y: b.y + 326 * m, sx: HOLD * m, sy: HOLD_Y * m } };
  };
  function fly(from, to, baked) {
    flyer?.remove();
    flyer = kit.el('st-fly', root, art.wrap(inner(baked), art.VB.pizza));
    const p = places(), at = (q, up = 0, g = 1) => `translate(${q.x}px,${q.y - up}px) scale(${q.sx * g},${q.sy * g})`, a = p[from], b = p[to];
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, sx: (a.sx + b.sx) / 2, sy: (a.sy + b.sy) / 2 + 0.06 };
    flyer.style.transform = at(b);
    kit.anim(flyer, [{ transform: at(a) }, { transform: at(mid, 30, 1.06), offset: 0.5 }, { transform: at(b) }], { duration: FLY_MS, easing: 'ease-in-out', fade: true });
    audio.sfx('whoosh');
    const me = flyer;
    clock.after(FLY_MS, () => { me.remove(); if (flyer === me) flyer = null; });
  }

  function putIn() {
    set('putting');
    drawOven({ door: 'open', lit: false, pizza: null });
    drawBear('happy', 'carry', { hold: held(false) });
    clock.after(CARRY_MS, () => {
      drawBear('happy', 'mitts');
      fly('bear', 'oven', false);
      clock.after(FLY_MS, () => {
        drawOven({ pizza: 'raw', lit: true });
        audio.sfx('soft');
        clock.after(SHUT_MS, bake);
      });
    });
  }
  function bake() {
    set('baking');
    drawOven({ door: 'closed', lit: true, pizza: 'both' });
    kit.squash(ovenEl);
    audio.sfx('tap', { pitch: 0.7 });
    drawBear('happy', 'mitts', { cls: 'an-dance' });
    stopSizzle = audio.loop('sizzle');
    root.classList.add('is-hot');
    clock.after(config.seconds * 1000, ding);
  }
  function ding() {
    set('ready');
    readyAt = clock.now() + DEAF_MS;
    stopSizzle?.(); stopSizzle = null;
    root.classList.remove('is-hot');
    root.classList.add('is-ready');
    drawOven({ lit: true, pizza: 'baked', ding: true });
    kit.once(ovenEl, 'an-ding');
    audio.sfx(config.sfx ?? 'ding');
    drawBear('happy', 'mitts', { cls: 'an-breathe' });
    glow.innerHTML = art.wrap(art.glow(), art.VB.glow, { cls: 'an-shine an-glow' });
    kit.anim(glow, [{ transform: 'scale(.3)', opacity: 0 }, { transform: 'scale(1.08)', opacity: 1, offset: 0.6 }, { transform: 'none', opacity: 1 }], { duration: 420, fade: true });
    kit.hop(bearArt, 0.7);
    bear.setAttribute('aria-label', '곰 불러서 피자 꺼내기');
    audio.voice(config.voice?.ready);
    ctx.hint.start();
  }
  function takeOut(by) {
    if (state !== 'ready') return;
    set('out');
    if (by === 'child') ctx.hint.progress();
    ctx.hint.pause(true);
    kit.stopHand();
    audio.sfx('greet', { gain: 0.6 });
    audio.voice(config.voice?.done);
    glow.innerHTML = '';
    kit.hop(bearArt, 1);
    drawOven({ door: 'open', lit: true, ding: false, pizza: 'baked' });
    clock.after(320, () => {
      drawOven({ pizza: null, lit: false });
      fly('oven', 'bear', true);
      clock.after(FLY_MS, () => {
        drawBear('happy', 'carry', { hold: held(true) });
        kit.squash(bearArt);
        audio.sfx('tada', { gain: 0.8 });
        const p = places().bear;
        kit.burst(p.x, p.y, ['#FFD54A', '#FFFDF8', '#F4B52E'], { n: 12, r: ctx.rects.bear.w * 0.45, size: 14 });
        root.classList.add('is-served');
        clock.after(LEAVE_MS, () => ctx.done());
      });
    });
  }
  function onBear() {
    if (state === 'ready') { if (clock.now() >= readyAt) takeOut('child'); return; }
    if (state === 'out') { kit.squash(bear); audio.sfx('soft', { gain: 0.5 }); return; }
    kit.hop(bear, 0.9); // 기다리는 동안에도 곰은 폴짝
    audio.sfx('boing', { gain: 0.7, pitch: 0.95 + Math.random() * 0.3 });
  }

  function layoutAll() {
    const { oven: o, bear: b } = ctx.rects, k = o.w / 320;
    kit.box(ovenEl, o); kit.box(bear, b);
    kit.box(shade, { x: o.x - o.w * 0.03, y: o.y + o.h * 0.955, w: o.w * 1.06, h: o.w * 0.08 });
    kit.box(bubbles, { x: o.x + (160 - 112) * k, y: o.y + (222 - 54) * k, w: 224 * k, h: 108 * k });
    const m = b.w / 404;
    for (const s of root.querySelectorAll('.st-steam')) {
      const at = s.dataset.at === 'bear' ? { x: b.x + (202 + +s.dataset.x) * m, y: b.y + 312 * m, u: m * 0.9 } : { x: o.x + +s.dataset.x * k, y: o.y + 26 * k, u: k * 0.75 };
      kit.box(s, { x: at.x - 20 * at.u, y: at.y - 98 * at.u, w: 40 * at.u, h: 110 * at.u });
    }
  }
  const background = () => {
    const o = ctx.rects.oven, tall = ctx.H > ctx.W;
    ctx.setBackground((w, h, safe) => art.room(w, h, { scene: 'bake', counterY: Math.min(h - 20, Math.round((safe?.t ?? 0) + o.y + o.h * (tall ? 0.83 : 0.72))) }));
  };

  return {
    mount(r) {
      root = r;
      root.classList.add('st', 'st-bake');
      root.dataset.screen = config.id;
      kit = createKit(ctx, root);
      kit.quiet = (p) => { const o = ctx.rects.oven; return p.x > o.x && p.x < o.x + o.w && p.y > o.y && p.y < o.y + o.h; };
      // 피자를 이미지로 굳혀 둔다. 준비되기 전에는 SVG 가 대신한다
      dishImage(ctx.dish, { baked: false }); dishImage(ctx.dish, { baked: true });
      shade = kit.el('st-shade');
      ovenEl = kit.el('st-art');
      bubbles = kit.el('st-bubbles', root, bubbleSpots(dishItems(ctx.dish)).map((b) => `<i class="is-${b.kind}" style="left:${(50 + b.x * 48.5).toFixed(1)}%;top:${(50 + b.y * 48.5).toFixed(1)}%;--d:${(-b.i * 0.37).toFixed(2)}s"></i>`).join(''));
      for (const x of [78, 242]) kit.el('st-steam', root, art.wrap(art.steam(), art.VB.steam)).dataset.x = x;
      bear = kit.button('bear', '곰');
      glow = kit.el('st-fill', bear);
      bearArt = kit.el('st-fill', kit.el('st-fill st-press', bear));
      for (const x of [-58, 0, 58]) Object.assign(kit.el('st-steam', root, art.wrap(art.steam(), art.VB.steam)).dataset, { x, at: 'bear' });
      input.tapTarget(bear, { onTap: onBear });
      this.resize();
      putIn();
    },
    resize() {
      layoutAll(); background();
      kit.stopHand();
      // 나르던 중에 돌리면 피자는 새 자리에 바로 놓인다(순서는 시계가 이어 간다)
      if (flyer) { flyer.remove(); flyer = null; }
    },
    demo() { if (state === 'ready') { const b = ctx.rects.bear; kit.hand(b.x + b.w * 0.52, b.y + b.h * 0.66); } },
    stopDemo() { kit.stopHand(); },
    assist() { kit.stopHand(); takeOut('bear'); },
    progress: () => (state === 'out' ? 1 : 0),
    pause(on) { kit.pause(on); },
    unmount() { stopSizzle?.(); stopSizzle = null; kit.clear(); },
  };
}
