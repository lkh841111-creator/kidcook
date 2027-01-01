// 갈기: 과일을 퐁당 넣고 단추를 톡. 윙 돌 때마다 색이 섞여 주스가 된다.
import { mixColor } from '../core/recipe.js';
import { createKit } from './dishView.js';
import { createBear, createPals, dotsOf, endStep, extend, lerpColor, NAMES, roomFor, slots, spareRect } from './kit2.js';
import { createMix } from './mix.js';

const IN_MS = 380, WHIRL_MS = 1000, LAST_MS = 1700;

/** 섞인 정도 t(0~1)의 모습: 색은 첫 과일에서 모두 섞인 색으로, 덩어리는 하나씩 사라진다 */
export function blendLook(items, t) {
  const colors = items.map((i) => i.color), end = mixColor(colors);
  const color = t >= 1 ? end : t < 0.5 ? lerpColor(colors[0], mixColor(colors.slice(0, 2)), t * 2) : lerpColor(mixColor(colors.slice(0, 2)), end, t * 2 - 1);
  return { color, level: +(0.42 + 0.46 * t).toFixed(3), chunks: items.slice(Math.ceil(items.length * t * 1.01)).map((i) => i.id) };
}
/** 아직 덜 섞인 색 띠. 처음엔 층층이 넓고, 갈수록 가늘게 휘감기다 사라진다. y0: 주스 윗면 */
export function ribbons(items, t, y0, bot = 64) {
  if (t >= 1) return [];
  const H = bot - y0, w = t ? [0.3, 0.2, 0.11, 0.05][Math.min(3, Math.round(t * 5) - 1)] ?? 0.05 : 0.34, amp = t ? 8 + 26 * t : 3;
  return items.slice(1).flatMap((i, k) => (t ? [0, 0.42] : [0]).map((o) => {
    const y = y0 + H * (t ? 0.24 + k * 0.24 + o * 0.9 : 0.17 + k * 0.33), a = (k + Math.round(t * 5)) % 2 ? -amp : amp;
    return { color: i.color, w: +(H * w).toFixed(1), d: `M-120,${y.toFixed(1)} q30,${a.toFixed(1)} 60,0 t60,0 t60,0 t60,0` };
  }));
}

export function create(ctx, config) {
  const { art, audio, clock, input } = ctx, { items } = config;
  const mix = createMix(items.length, config.taps);
  let kit, fx, root, jar, skin, bear, pals, wait = [], inside = [], over = false, on = false, stopLoop = null, offTimer = null;

  const look = () => {
    if (inside.length < items.length || !mix.t) return { level: +(inside.length * 0.14).toFixed(2), color: items[0].color, items: inside };
    const l = blendLook(items, mix.t);
    return { level: l.level, color: l.color, items: l.chunks };
  };
  const draw = () => {
    const l = look();
    skin.innerHTML = art.wrap(art.blender({ ...l, on }), art.VB.pizza);
    if (inside.length === items.length) skin.querySelector('.a-juice')?.insertAdjacentHTML('beforeend', ribbons(items, mix.t, 72 - 180 * l.level).map((r) => `<path d="${r.d}" fill="none" stroke="${r.color}" stroke-width="${r.w}"/>`).join(''));
  };
  const mouth = () => { const d = ctx.rects.dough; return { x: d.x + d.w / 2, y: d.y + d.h * 0.36 }; };
  const buttonAt = () => {
    const b = skin.querySelector('.a-button')?.getBoundingClientRect(), o = root.getBoundingClientRect(), d = ctx.rects.dough;
    return b?.width ? { x: b.x - o.x + b.width / 2, y: b.y - o.y + b.height / 2 } : { x: d.x + d.w / 2, y: d.y + d.h * 0.85 };
  };
  function push() { root.classList.add('is-push'); clock.after(150, () => root.classList.remove('is-push')); }

  function whirl() {
    shut();
    on = true;
    root.classList.add('is-whirl');
    stopLoop ??= audio.loop('whirl', { pitch: 0.9 });
    offTimer?.();
    offTimer = clock.after(over ? LAST_MS : WHIRL_MS, () => { offTimer = null; rest(); if (over) finish(); });
    bear.sway((over ? LAST_MS : WHIRL_MS) + 300);
    if (over) for (const t of [350, 700, 1050, 1400]) clock.after(t, () => { audio.sfx('bubble', { pitch: 1 + t / 1800, gain: 0.5 }); pals.hop(0.3); });
  }
  function rest() { on = false; stopLoop?.(); stopLoop = null; root.classList.remove('is-whirl'); draw(); kit.squash(jar.firstElementChild); }

  function hit(p, by = 'child') {
    kit.ring(p.x, p.y, 100);
    push();
    const what = mix.tap();
    if (!what) { audio.sfx('tap', { gain: 0.5 }); return; }
    if (by === 'child') ctx.hint.progress();
    if (what === 'add') { add(mix.added - 1); return; }
    audio.sfx('tap', { pitch: 0.8 + mix.t * 0.7 });
    audio.sfx('bubble', { pitch: 0.8 + mix.t * 0.6, gain: 0.5 });
    if (mix.over) { over = true; root.dataset.state = 'done'; ctx.hint.pause(true); kit.stopHand(); }
    whirl();
    if (inside.length === items.length) draw();
    const m = mouth(), d = ctx.rects.dough;
    for (let i = 0; i < 3; i++) fx.rise(art.wrap(art.bubble(30), '-36 -36 72 72'), m.x + (Math.random() - 0.5) * d.w * 0.34, m.y + d.h * 0.16, 16 + Math.random() * 16, { ms: 900, up: d.h * 0.24 });
  }
  function shut() { if (!root.classList.contains('is-open')) return; root.classList.remove('is-open'); audio.sfx('thud', { gain: 0.6, pitch: 1.3 }); pals.show(); }
  function add(i) {
    const { id } = items[i], d = ctx.rects.dough, to = mouth(), inJar = { x: to.x, y: d.y + d.h * 0.52 }, size = d.w * 0.3, el = wait[i], r = slotOf(i) ?? { x: to.x - 40, y: -90, w: 80, h: 80 };
    el.style.visibility = 'hidden';
    audio.sfx('whoosh', { gain: 0.5, pitch: 1 + i * 0.12 });
    fx.toss(art.wrap(art.whole(id), art.VB.whole), { x: r.x + r.w / 2, y: r.y + r.h / 2 }, inJar, { ms: IN_MS, size, k0: r.w / size, k1: 0.55, h: d.h * 0.5, spin: 140, land() {
      inside.push(id);
      draw();
      audio.sfx('splash', { pitch: 0.85 + i * 0.18 }); audio.sfx('thud', { gain: 0.4, pitch: 1 + i * 0.1 });
      kit.burst(to.x, to.y, dotsOf(id), { n: 12, r: d.w * 0.22, size: 14, up: 30 });
      kit.squash(jar.firstElementChild);
      bear.hop(0.5);
      if (inside.length === items.length) clock.after(140, shut);
    } });
  }
  function finish() {
    ctx.dish.juice = mixColor(items.map((i) => i.color));
    audio.sfx('ding', { gain: 0.7 });
    clock.after(200, () => {
      audio.sfx('sparkle', { gain: 0.8 });
      kit.hop(jar.firstElementChild, 0.6);
      fx.twinkles(ctx.rects.dough, 7);
      const m = mouth(); kit.burst(m.x, m.y, [ctx.dish.juice, '#FFFDF8'], { n: 14, r: ctx.rects.dough.w * 0.34, size: 14, up: 30 });
      bear.hop(0.9); pals.hop();
      endStep(ctx, config, 1700);
    });
  }
  const slotOf = (i) => { const s = spareRect(ctx.W, ctx.H, ctx.rects.dough); return s ? slots(s, items.length, 150)[i] : null; };

  return {
    mount(r) {
      root = r;
      root.classList.add('st', 'st-blend', 'is-open'); // 뚜껑은 과일이 다 들어가면 닫힌다
      Object.assign(root.dataset, { screen: config.id, state: 'open' });
      kit = createKit(ctx, root); fx = extend(ctx, kit, root);
      bear = createBear(ctx, kit, root, { paws: false, stand: () => { const d = ctx.rects.dough; return d.y + d.h * 0.32; } }); pals = createPals(ctx, kit, root);
      jar = kit.button('blender', `${items.map((i) => NAMES[i.id] ?? i.id).join(', ')} 넣고 갈기`);
      skin = kit.el('st-fill st2-jar', kit.el('st-fill', jar));
      wait = items.map(({ id }) => {
        const el = kit.el('st2-wait', root, `<div class="st-fill">${art.wrap(art.whole(id), art.VB.whole, { cls: 'an-float' })}</div>`);
        input.tapTarget(el, { onTap: (p) => { if (mix.added < items.length) hit(p); else { kit.ring(p.x, p.y, 70); audio.sfx('tap', { gain: 0.4 }); } } });
        return el;
      });
      input.tapTarget(jar, { onTap: (p) => hit(p) });
      this.resize();
      kit.anim(jar.firstElementChild, [{ transform: 'translateY(8%) scale(.9)' }, { transform: 'translateY(-2%) scale(1.03)', offset: 0.6 }, { transform: 'none' }], { duration: 420 });
    },
    resize() {
      const d = ctx.rects.dough;
      kit.box(jar, d);
      wait.forEach((el, i) => { const s = slotOf(i); el.hidden = !s; if (s) kit.box(el, s); });
      bear.place(); pals.place(); draw();
      roomFor(ctx, 'bake', () => d.y + d.h * 0.8);
      kit.stopHand(); kit.hidePaw();
    },
    demo() { if (over) return; const p = mix.added < items.length ? mouth() : buttonAt(); kit.hand(p.x, p.y); },
    stopDemo() { kit.stopHand(); },
    assist() {
      if (over) return;
      const p = buttonAt();
      kit.stopHand();
      kit.paw(p.x, p.y, () => { if (!mix.over) hit(buttonAt(), 'bear'); }, { from: 'right' });
    },
    progress: () => mix.total,
    pause(v) { kit.pause(v); },
    unmount() { stopLoop?.(); stopLoop = null; kit.clear(); },
  };
}
