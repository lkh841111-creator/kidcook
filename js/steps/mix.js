// 섞기: 재료 셋을 퐁당, 그다음 톡톡 또는 빙글빙글. 거품기가 돌며 고른 반죽이 된다.
import { createKit } from './dishView.js';
import { createBear, createPals, dotsOf, endStep, extend, note, NAMES, roomFor, slots, spareRect } from './kit2.js';

const SPLASH = { egg: 'crack', milk: 'pour', flour: 'poof' };
const FACE = '<path d="M-64,-22 Q-46,-48 -28,-22 M28,-22 Q46,-48 64,-22" fill="none" stroke="#3A2540" stroke-width="11"/><path d="M-36,22 Q0,32 36,22 Q30,66 0,66 Q-30,66 -36,22 Z" fill="#8C2B33" stroke="#3A2540" stroke-width="9"/><path d="M-18,56 Q0,40 18,56 Q0,68 -18,56 Z" fill="#F2836A"/><ellipse cx="-78" cy="14" rx="19" ry="13" fill="#F2836A" fill-opacity=".75"/><ellipse cx="78" cy="14" rx="19" ry="13" fill="#F2836A" fill-opacity=".75"/>';
const IN_MS = 360, ORBIT = 74;

/** 넣기 셋 + 젓기 taps 번(화면 없음) */
export function createMix(count, taps) {
  let n = 0;
  return {
    max: count + taps,
    get total() { return n; },
    get added() { return Math.min(n, count); },
    get t() { return Math.max(0, n - count) / taps; },
    get over() { return n >= count + taps; },
    /** 'add' | 'stir' | null */
    tap() { if (n >= count + taps) return null; return ++n <= count ? 'add' : 'stir'; },
  };
}
/** 각도 차이(-π~π) */
export const turnBy = (a, b) => { const d = b - a; return Math.atan2(Math.sin(d), Math.cos(d)); };

export function create(ctx, config) {
  const { art, audio, clock, input } = ctx, ids = config.items;
  const mix = createMix(ids.length, config.taps);
  let kit, fx, root, bowl, skin, face, whisk, bear, pals, wait = [], inside = [], over = false;
  let ang = -0.7, goal = -0.7, shown = 0, drawn = -1, raf = 0, held = false, finger = null, lastT = 0;

  const center = () => { const d = ctx.rects.dough; return { x: d.x + d.w / 2, y: d.y + d.h / 2 }; };
  const draw = () => { drawn = shown; skin.innerHTML = art.wrap(art.mixBowl({ t: shown, color: config.color, items: inside }), art.VB.pizza); spin(); };
  function spin() {
    const s = skin.querySelector('.a-swirl');
    if (s) { s.style.transform = `rotate(${((ang * 180) / Math.PI).toFixed(1)}deg)`; }
  }
  function placeWhisk() {
    const d = ctx.rects.dough, k = d.w / 412, c = center(), ready = mix.added >= ids.length;
    whisk.classList.toggle('is-on', ready);
    whisk.style.transform = `translate3d(${c.x + Math.cos(ang) * ORBIT * k}px,${c.y + Math.sin(ang) * ORBIT * 0.9 * k}px,0) rotate(${(Math.cos(ang) * 9).toFixed(1)}deg) scale(${(k * 0.95).toFixed(3)})`;
  }
  // 젓는 동안만 도는 고리. 거품기가 목표 각도를 따라간다(진행과는 상관없는 장식)
  function frame(now) {
    raf = 0;
    const dt = Math.min(50, now - lastT); lastT = now;
    if (held) return;
    const k = kit.calm ? 1 : 1 - Math.exp(-dt / 130);
    ang += (goal - ang) * k;
    shown += (mix.t - shown) * k;
    if (Math.abs(shown - drawn) > 0.03 || (Math.abs(mix.t - shown) < 0.004 && drawn !== mix.t)) { if (Math.abs(mix.t - shown) < 0.02) shown = mix.t; draw(); } else spin();
    placeWhisk();
    if (Math.abs(goal - ang) > 0.01 || Math.abs(mix.t - shown) > 0.004) run();
  }
  function run() { if (!raf && !held) { if (performance.now() - lastT > 80) lastT = performance.now(); raf = requestAnimationFrame(frame); } }

  function hit(p, by = 'child', rubbing = false) {
    const d = ctx.rects.dough, body = bowl.firstElementChild;
    if (rubbing && mix.added < ids.length) return;   // 넣기는 톡으로만. 문지르다 한꺼번에 쏟아지지 않게
    if (!rubbing) kit.ring(p.x, p.y, 110);
    const what = mix.tap();
    if (!what) { audio.sfx('soft', { gain: 0.5 }); kit.squash(body); return; }
    if (by === 'child') ctx.hint.progress();
    if (what === 'add') { add(mix.added - 1); return; }
    if (!rubbing || !finger) goal += 4.4 + (rubbing ? 1 : 0);
    run();
    audio.sfx(config.sfx ?? 'stir', { pitch: 0.85 + mix.t * 0.5 });
    if (!rubbing) kit.anim(body, [{ transform: 'none' }, { transform: 'rotate(-5deg) scale(.985)', offset: 0.25 }, { transform: 'rotate(4deg) scale(1.02)', offset: 0.6 }, { transform: 'none' }], { duration: 440 });
    const c = center();
    kit.burst(c.x + Math.cos(goal) * d.w * 0.2, c.y + Math.sin(goal) * d.w * 0.2, [config.color, '#FFFDF8'], { n: 5, r: d.w * 0.17, size: 12 });
    bear.sway(900);
    if (mix.total === ids.length + Math.ceil(config.taps / 2) && !mix.over) smile(1400); // 섞다 보면 반죽이 히히
    if (mix.over) finish();
  }
  function add(i) { // 기다리던 재료가 그릇으로 퐁당
    const id = ids[i], d = ctx.rects.dough, c = center(), el = wait[i], r = el.hidden ? { x: c.x - 40, y: -80, w: 80, h: 80 } : slotOf(i);
    el.style.visibility = 'hidden';
    audio.sfx('whoosh', { gain: 0.5, pitch: 1 + i * 0.12 });
    const to = { x: c.x + [-0.14, 0.14, 0][i] * d.w, y: c.y + [-0.08, -0.06, 0.12][i] * d.w }, size = d.w * 0.34;
    fx.toss(art.wrap(art.whole(id), art.VB.whole), { x: r.x + r.w / 2, y: r.y + r.h / 2 }, to, { ms: IN_MS, size, k0: r.w / size, k1: 0.85, h: d.h * 0.42, spin: id === 'milk' ? 100 : 30, land() {
      inside.push(id);
      draw();
      audio.sfx(SPLASH[id] ?? 'splash', { gain: 0.9 }); if (id !== 'flour') audio.sfx('splash', { gain: 0.4, pitch: 1.1 });
      kit.burst(to.x, to.y, dotsOf(id), { n: 13, r: d.w * 0.25, size: 15, up: 26 });
      kit.squash(bowl.firstElementChild);
      bear.hop(0.5);
      if (inside.length === ids.length) { placeWhisk(); kit.anim(whisk.firstElementChild, [{ transform: 'translateY(-110%)' }, { transform: 'translateY(6%)', offset: 0.7 }, { transform: 'none' }], { duration: 380, fade: true }); pals.show(); }
    } });
  }
  function smile(ms) {
    face.classList.add('is-on');
    audio.sfx('giggle', { pitch: ms ? 1.15 : 1, gain: 0.8 });
    kit.anim(face, [{ transform: 'scale(.3)' }, { transform: 'scale(1.12)', offset: 0.6 }, { transform: 'none' }], { duration: 360 });
    if (ms) clock.after(ms, () => { if (!over) face.classList.remove('is-on'); });
  }
  function finish() {
    over = true;
    root.dataset.state = 'done';
    ctx.hint.pause(true); kit.stopHand();
    clock.after(620, () => {
      audio.sfx('sparkle'); audio.sfx('greet', { gain: 0.6, pitch: note(2) });
      kit.hop(bowl.firstElementChild, 0.5);
      fx.twinkles(ctx.rects.dough, 7);
      kit.anim(whisk, [{ opacity: 1 }, { opacity: 0 }], { duration: 300, fill: 'forwards' });
      whisk.classList.remove('is-on');
      clock.after(350, () => smile());
      clock.after(1100, () => { kit.anim(face, [0, -12, 12, -8, 0].map((r) => ({ transform: `rotate(${r}deg)` })), { duration: 800 }); bear.hop(0.6); pals.hop(); audio.sfx('pop', { pitch: 1.3, gain: 0.6 }); });
      bear.hop(0.9); pals.hop();
      endStep(ctx, config, 2500);
    });
  }
  const slotOf = (i) => { const s = spareRect(ctx.W, ctx.H, ctx.rects.dough); return s ? slots(s, ids.length, 150)[i] : null; };

  return {
    mount(r) {
      root = r;
      root.classList.add('st', 'st-mix');
      Object.assign(root.dataset, { screen: config.id, state: 'open' });
      kit = createKit(ctx, root); fx = extend(ctx, kit, root);
      bear = createBear(ctx, kit, root); pals = createPals(ctx, kit, root);
      bowl = kit.button('bowl', `${ids.map((id) => NAMES[id] ?? id).join(', ')} 넣고 섞기`);
      skin = kit.el('st-fill', kit.el('st-fill', bowl));
      face = kit.el('st-fill st2-face', skin.parentElement, art.wrap(FACE, art.VB.pizza));
      wait = ids.map((id) => {
        const el = kit.el('st2-wait', root, `<div class="st-fill">${art.wrap(art.whole(id), art.VB.whole, { cls: 'an-float' })}</div>`);
        input.tapTarget(el, { onTap: (p) => { if (mix.added < ids.length) hit(p); else { kit.ring(p.x, p.y, 70); audio.sfx('tap', { gain: 0.4 }); } } });
        return el;
      });
      whisk = kit.el('st-spoon st2-whisk', root, `<div class="st-fill">${art.wrap(art.whisk(), art.VB.spoon)}</div>`);
      const rub = fx.scrub(hit, { step: 150, ms: 260, move(p, at) { // 거품기가 손가락을 따라 돈다
        if (over || mix.added < ids.length) return;
        const c = center(), a = Math.atan2(at.y - c.y, at.x - c.x), b = Math.atan2(p.y - c.y, p.x - c.x);
        finger = true; goal += turnBy(a, b); run();
      } });
      input.rubTarget(bowl, { ...rub, onUp() { finger = null; rub.onUp(); } });
      this.resize();
      kit.anim(bowl.firstElementChild, [{ transform: 'scale(.8)' }, { transform: 'scale(1.04)', offset: 0.6 }, { transform: 'none' }], { duration: 420 });
    },
    resize() {
      kit.box(bowl, ctx.rects.dough);
      wait.forEach((el, i) => { const s = slotOf(i); el.hidden = !s; if (s) kit.box(el, s); });
      bear.place(); pals.place(); draw(); placeWhisk();
      roomFor(ctx, 'sauce', ctx.H > ctx.W ? () => ctx.rects.dough.y + 1 : undefined);
      kit.stopHand(); kit.hidePaw();
    },
    demo() { if (over) return; const c = center(), d = ctx.rects.dough; kit.hand(c.x + d.w * 0.05, c.y + d.h * 0.06); },
    stopDemo() { kit.stopHand(); },
    assist() {
      if (over) return;
      const c = center();
      kit.stopHand();
      kit.paw(c.x + ctx.rects.dough.w * 0.12, c.y, () => { if (!mix.over) hit(c, 'bear'); }, { from: 'right' });
    },
    progress: () => mix.total,
    pause(on) { held = on; kit.pause(on); if (on) { cancelAnimationFrame(raf); raf = 0; } else run(); },
    unmount() { held = true; cancelAnimationFrame(raf); kit.clear(); },
  };
}
