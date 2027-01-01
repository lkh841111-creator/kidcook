// ④ 굽기: 곰이 넣고, 굽고, 띵 하면 곰을 톡 해서 꺼낸다. 오븐은 그림일 뿐 누르지 않는다.
import { createKit, dishItems, dishPic, heldAt, HOLD } from './dishView.js';
import { dotsOf, GOLD, note } from './kit2.js';
import { cameFrom } from './place.js';

// 받아 들기, 오븐까지 나르기, 넣고 꺼내기, 문 닫기. 음성 "뜨거워! 곰이 넣을게" 와 나란히 간다
const GET_MS = 560, CARRY_MS = 1300, PUT_MS = 650, SHUT_MS = 300;
const DEAF_MS = 700;    // "띵" 직후 받지 않는 시간
const LEAVE_MS = 2000;  // 꺼낸 뒤 김이 사라지기까지

/** 치즈가 보글거리는 자리(-1~1). 치즈가 없으면 소스에 작은 거품 몇 개 */
export function bubbleSpots(items) {
  const cheese = items.filter((t) => t.id === 'cheese').slice(0, 9);
  if (cheese.length) return cheese.flatMap((t, i) => [{ x: t.x - 0.08, y: t.y + 0.02, i, kind: 'cheese' }, { x: t.x + 0.1, y: t.y - 0.06, i: i + 0.5, kind: 'cheese' }]);
  return [[-0.35, -0.3], [0.3, -0.1], [-0.1, 0.4], [0.42, 0.35]].map(([x, y], i) => ({ x, y, i, kind: 'sauce' }));
}

/** 케이크 반죽에 올라오는 작은 공기 방울 */
export const batterSpots = () => [[-0.42, -0.2], [0.05, -0.42], [0.4, -0.12], [-0.12, 0.08], [0.24, 0.36], [-0.36, 0.38]].map(([x, y], i) => ({ x, y, i: i * 0.8, kind: 'batter' }));
/** 기다리는 동안 곰을 톡할 때마다 차례로 */
export const PLAYS = ['hop', 'spin', 'clap', 'wave'];

export function create(ctx, config) {
  const { art, audio, clock, input } = ctx;
  let kit, root, shade, ovenEl, ovenArt, bubbles, bear, glow, mover, bearArt, armBack, bearSkin, armFront, pose = 'mitts', playNo = 0, playing = null, floats = [], popped = 0, dreamNo = 0, bearNow = [false], place = 'home', flyTo = 'hand', state = '', readyAt = 0, stopSizzle = null, shown = {};

  const set = (s) => { state = s; root.dataset.state = s; };
  const tall = () => ctx.H > ctx.W;
  const cake = ctx.dish.base === 'cake', food = cake ? '케이크' : '피자';

  // ---------- 그림 ----------
  // 피자 그림은 손, 오븐, 옮기는 중 세 곳에 미리 넣어 두고 보이는 곳만 바꾼다
  const at = {};          // hand|oven|fly → { el, raw, baked }
  function pizzaIn(name, parent, cls) {
    const el = kit.el('st-pie ' + cls, parent);
    at[name] = { el, raw: dishPic(kit.el('st-fill', el), ctx.dish), baked: dishPic(kit.el('st-fill', el), ctx.dish, { baked: true }) };
  }
  /** look: '' 숨김 | raw | baked | both(날것 위에 구운 그림이 서서히) */
  function pie(name, look) {
    const { el, raw, baked } = at[name];
    el.classList.toggle('is-on', !!look);
    // 오븐 안의 케이크는 틀 위로 부풀어 오르므로 틀(날것 그림)을 그대로 둔다
    raw.style.opacity = look === 'raw' || look === 'both' || (cake && name === 'oven' && look) ? 1 : 0;
    el.classList.toggle('is-rising', cake && name === 'oven' && look !== 'raw');
    baked.classList.toggle('st-browning', look === 'both');
    baked.style.opacity = look === 'baked' ? 1 : look === 'both' ? '' : 0;
    el.dataset.look = look;
  }
  function drawOven(o = {}) {
    shown = { ...shown, ...o };
    ovenArt.innerHTML = art.wrap(art.oven(shown), '0 0 320 320');
  }
  const line = (d, w) => `<path d="${d}" fill="none" stroke="${art.INK}" stroke-width="${w + 7}"/><path d="${d}" fill="none" stroke="${art.FUR.bear}" stroke-width="${w - 7}"/>`;
  const two = (f) => f(-1) + f(1);
  const mitt = (x, y, s, r) => `<g transform="translate(${s * x} ${y}) scale(${s} 1) rotate(${r})">${art.mitt()}</g>`;
  /** hold: 장갑 낀 두 손으로 피자를 드는 자세. 세로는 머리 위로, 가로는 배 앞에 */
  function drawBear(hold, cls = 'an-breathe') {
    bearNow = [hold, cls];
    const up = tall();
    bearArt.className = `st-fill ${cls}${hold ? ' is-holding' : ''}${up ? ' is-up' : ''}`;
    armBack.innerHTML = hold && up ? art.wrap(two((s) => line(`M${s * 54},116 C${s * 128},96 ${s * 142},0 ${s * 124},-112`, 36)), art.VB.bear) : '';
    bearSkin.innerHTML = art.wrap(art.bear('happy', hold ? 'mitts' : pose), art.VB.bear);
    armFront.innerHTML = !hold ? '' : art.wrap(up ? two((s) => mitt(122, -134, s, -8)) : two((s) => line(`M${s * 62},112 Q${s * 126},112 ${s * 128},158`, 36) + mitt(100, 160, s, -65)), art.VB.bear);
  }

  // ---------- 곰의 발걸음 ----------
  // 자리(곰 칸의 %): far 들고 들어오는 곳, near 오븐 바로 앞, home 원래 자리
  const spots = () => (tall()
    ? { far: [-16, 26, 0], near: [0, 0, 0], reach: [0, -5, 0], home: [0, 0, 0] }
    : { far: [6, 0, 3], near: [-40, 0, -3], reach: [-46, 1, -9], home: [0, 0, 0] });
  const step = ([x, y, r], hop = 0) => `translate(${x}%,${y - hop}%) rotate(${r}deg)`;
  /** 뒤뚱뒤뚱 걸어서(steps 걸음) to 로 */
  function walk(to, ms, steps = 0) {
    const a = spots()[place], b = spots()[to], frames = [{ transform: step(a) }];
    for (let i = 1; i <= steps * 2; i++) {
      const t = i / (steps * 2), p = a.map((v, k) => v + (b[k] - v) * t);
      if (i % 2) p[2] += i % 4 === 1 ? -4 : 4;
      frames.push({ transform: step(p, i % 2 ? 3.5 : 0) });
    }
    if (!steps) frames.push({ transform: step(b) });
    place = to;
    mover.style.transform = step(b);
    kit.anim(mover, frames, { duration: ms, easing: steps ? 'linear' : 'ease-in-out' });
  }

  // ---------- 피자 옮기기 ----------
  const boxOf = (el) => { const r = el.getBoundingClientRect(), o = root.getBoundingClientRect(); return { x: r.x - o.x + r.width / 2, y: r.y - o.y + r.height / 2, sx: r.width / 412, sy: r.height / 412 }; };
  const handBox = () => { // 기운 몸은 네모가 커지므로 크기는 칸에서 센다
    const m = ctx.rects.bear.w / 404;
    return { ...boxOf(at.hand.el), sx: (HOLD.rx / 200) * m, sy: (HOLD.ry / 200) * m };
  };
  /** 피자가 a 에서 b 로. 가로 창에서는 옆으로 먼저 움직여 곰 얼굴을 지나지 않는다 */
  function slide(a, b, look, ms, { to = 'hand', swing = 0, delay = 0 } = {}) {
    const f = at.fly.el, put = (q) => `translate(${q.x}px,${q.y}px) scale(${q.sx},${q.sy})`;
    const mix = (t, u) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * u, sx: a.sx + (b.sx - a.sx) * t, sy: a.sy + (b.sy - a.sy) * t });
    pie('fly', look);
    flyTo = to;
    f.style.transform = put(b);
    kit.anim(f, [{ transform: put(a) }, { transform: put(mix(0.5, 0.5 + swing)), offset: 0.5 }, { transform: put(b) }], { duration: ms, delay, easing: 'ease-in-out', fill: 'backwards', fade: true });
  }

  function putIn() {
    set('putting');
    drawOven({ door: 'open', lit: false });
    drawBear(true);
    place = 'far';
    mover.style.transform = step(spots().far);
    // 앞 단계의 요리가 그 자리에서 줄어들며 곰의 손에 얹힌다
    const t = cameFrom(ctx, config), from = t && { x: t.x + t.w / 2, y: t.y + t.h / 2, sx: t.w / 412, sy: t.h / 412 };
    if (from && !kit.calm) slide(from, handBox(), 'raw', GET_MS - 180, { swing: tall() ? 0 : -0.2, delay: 180 }); else pie('hand', 'raw');
    clock.after(GET_MS, () => {
      pie('fly', ''); pie('hand', 'raw');
      walk('near', CARRY_MS, 3);
      clock.after(CARRY_MS, () => {
        const a = handBox();
        pie('hand', '');
        slide(a, boxOf(at.oven.el), 'raw', PUT_MS, { to: 'oven', swing: tall() ? 0 : -0.35 });
        walk('reach', PUT_MS * 0.6);
        audio.sfx('whoosh', { gain: 0.7 });
        clock.after(PUT_MS, () => {
          pie('fly', ''); pie('oven', 'raw');
          drawOven({ lit: true });
          audio.sfx('soft');
          walk('home', 420);
          clock.after(SHUT_MS, bake);
        });
      });
    });
  }
  function bake() {
    set('baking');
    drawOven({ door: 'closed', lit: true });
    pie('oven', 'both');
    kit.squash(ovenEl);
    audio.sfx('tap', { pitch: 0.7 });
    drawBear(false, 'an-dance');
    stopSizzle = audio.loop('sizzle');
    root.classList.add('is-hot');
    clock.after(config.seconds * 1000, ding);
    dream(0); clock.after(500, () => dream(1));
  }

  // ---------- 기다리는 동안의 놀이(진행과 무관) ----------
  // 곧 맛볼 재료가 방울 속에 떠다닌다. 톡 하면 터지고 조금 뒤 다른 자리에 또 뜬다
  const DREAMS = (() => {
    const on = [...new Set(dishItems(ctx.dish).map((t) => t.id))], next = ctx.recipe?.steps?.find((s) => s.type === 'place')?.items;
    return on.length ? on : next ?? ['star'];
  })();
  function dreamRect(at) {
    const { bear: b, oven: o } = ctx.rects, { W, H } = ctx, s = Math.round(Math.max(128, Math.min(190, Math.min(W, H) * 0.2)));
    const [x, y] = (tall() ? [[0.17, b.y + b.h * 0.2], [0.83, b.y + b.h * 0.12], [0.83, b.y + b.h * 0.66], [0.17, b.y + b.h * 0.7]].map(([u, v]) => [u * W, v])
      : [[b.x + b.w * 0.04, H * 0.26], [b.x + b.w * 0.97, H * 0.3], [b.x + b.w * 0.97, H * 0.72], [b.x + b.w * 0.04, H * 0.74]])[at];
    return { x: Math.max(0, Math.min(W - s, x - s / 2)), y: Math.max(0, Math.min(H - s, y - s / 2)), w: s, h: s };
  }
  function dream(i, at = i) {
    if (state !== 'baking') return;
    const id = DREAMS[dreamNo++ % DREAMS.length];
    const el = kit.el('st-dream', root, `<div class="st-fill"><div class="st-fill st-float">${art.wrap(art.bubble(58) + art.G(art.topping(id, { halo: false }), 0, 3, 0.56), '-82 -82 164 164')}</div></div>`);
    floats[i] = { el, at };
    kit.box(el, dreamRect(at));
    input.tapTarget(el, { onTap: () => {
      if (floats[i]?.el !== el) return;
      const r = dreamRect(at), x = r.x + r.w / 2, y = r.y + r.h / 2;
      floats[i] = null; el.remove();
      audio.sfx('pop', { pitch: note(popped % 6) });
      if (++popped % 3 === 0) audio.sfx('sparkle', { gain: 0.5 });
      kit.ring(x, y, r.w * 0.86);
      kit.burst(x, y, [...dotsOf(id), '#FFFDF8'], { n: 10, r: r.w * 0.48, size: r.w * 0.11 });
      kit.hop(bearArt, 0.4);
      clock.after(700, () => dream(i, (at + 2) % 4));
    } });
    kit.anim(el.firstElementChild, [{ transform: 'translateY(30%) scale(.2)' }, { transform: 'scale(1.08)', offset: 0.7 }, { transform: 'none' }], { duration: 480, fade: true });
  }
  function endPlay() {
    playing?.(); playing = null; pose = 'mitts';
    for (const f of floats) { if (!f) continue; kit.anim(f.el, [{ transform: 'none', opacity: 1 }, { transform: 'scale(.3)', opacity: 0 }], { duration: 200, keep: true }); f.el.style.pointerEvents = 'none'; clock.after(200, () => f.el.remove()); }
    floats = [];
  }
  const setPose = (p, cls = 'an-breathe') => { pose = p; drawBear(false, cls); };
  /** 곰의 재주. 다시 톡 하면 하던 것을 접고 바로 다음 것 */
  function play() {
    playing?.();
    const what = PLAYS[playNo++ % PLAYS.length], c = ctx.rects.bear, back = (ms) => { playing = clock.after(ms, () => { playing = null; setPose('mitts', 'an-dance'); }); };
    if (what === 'hop') {
      setPose('mitts', 'an-dance'); playing = null;
      kit.hop(bear, 0.9); audio.sfx('boing', { gain: 0.7, pitch: 1.05 });
    } else if (what === 'spin') {
      setPose('cheer');
      audio.sfx('whoosh', { gain: 0.6, pitch: 1.2 });
      kit.anim(bearSkin, [0, 1, 2, 3, 4].map((i) => ({ transform: `translateY(${[0, -5, -7, -5, 0][i]}%) rotate(${i * 90}deg) scale(${[1, 0.9, 0.86, 0.9, 1][i]})` })), { duration: 640, easing: 'linear' }); // 공중제비
      clock.after(600, () => { if (state === 'baking') { kit.squash(bearArt); audio.sfx('soft', { gain: 0.6 }); } });
      back(900);
    } else if (what === 'clap') { // 두 손을 벌렸다 모으기 세 번
      let n = 0;
      const beat = () => {
        const shut = n % 2 === 1;
        setPose(shut ? 'bow' : 'cheer');
        if (shut) { audio.sfx('tap', { pitch: 1 + n * 0.08 }); kit.burst(c.x + c.w / 2, c.y + c.h * 0.78, GOLD, { n: 4, r: c.w * 0.2, size: 10 }); }
        if (++n < 6) playing = clock.after(150, beat); else back(260);
      };
      beat();
    } else {
      setPose('wave', 'an-wave');
      kit.hop(bearArt, 0.3); audio.sfx('giggle', { gain: 0.7, pitch: 0.9 });
      back(1300);
    }
  }
  function ding() {
    set('ready');
    endPlay();
    readyAt = clock.now() + DEAF_MS;
    stopSizzle?.(); stopSizzle = null;
    root.classList.remove('is-hot');
    root.classList.add('is-ready');
    drawOven({ lit: true, ding: true });
    pie('oven', 'baked');
    kit.once(ovenEl, 'an-ding');
    audio.sfx(config.sfx ?? 'ding');
    drawBear(false);
    glow.innerHTML = art.wrap(art.glow(), art.VB.glow, { cls: 'an-shine an-glow' });
    kit.anim(glow, [{ transform: 'scale(.3)', opacity: 0 }, { transform: 'scale(1.08)', opacity: 1, offset: 0.6 }, { transform: 'none', opacity: 1 }], { duration: 420, fade: true });
    kit.hop(bearArt, 0.7);
    bear.setAttribute('aria-label', `곰 불러서 ${food} 꺼내기`);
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
    drawOven({ door: 'open', lit: true, ding: false });
    // 곰이 오븐 앞으로 가 두 손을 내밀고, 피자가 그 위로 나온다
    walk('near', 380, 1);
    clock.after(380, () => {
      drawBear(true);
      walk('reach', 200);
      clock.after(200, () => {
        pie('oven', '');
        drawOven({ lit: false });
        slide(boxOf(at.oven.el), handBox(), 'baked', PUT_MS, { swing: tall() ? 0 : 0.35 });
        audio.sfx('whoosh', { gain: 0.7 });
        clock.after(PUT_MS, () => {
          pie('fly', ''); pie('hand', 'baked');
          walk('home', 520, tall() ? 0 : 2);
          clock.after(tall() ? 160 : 520, show);
        });
      });
    });
  }
  function show() { // 다 구운 피자를 들어 보인다
    kit.squash(bearArt);
    audio.sfx('tada', { gain: 0.8 });
    const p = heldAt(ctx.rects.bear, tall());
    kit.burst(p.x, p.y, ['#FFD54A', '#FFFDF8', '#F4B52E'], { n: 12, r: ctx.rects.bear.w * 0.45, size: 14 });
    root.classList.add('is-served');
    clock.after(LEAVE_MS, () => ctx.done());
  }
  function onBear() {
    if (state === 'ready') { if (clock.now() >= readyAt) takeOut('child'); return; }
    if (state === 'out') { kit.squash(bear); audio.sfx('soft', { gain: 0.5 }); return; }
    if (state === 'baking') { play(); return; }
    kit.hop(bear, 0.9);
    audio.sfx('boing', { gain: 0.7, pitch: 0.95 + Math.random() * 0.3 });
  }

  function layoutAll() {
    const { oven: o, bear: b } = ctx.rects, k = o.w / 320;
    kit.box(ovenEl, o); kit.box(bear, b);
    kit.box(shade, { x: o.x - o.w * 0.03, y: o.y + o.h * 0.955, w: o.w * 1.06, h: o.w * 0.08 });
    kit.box(bubbles, { x: o.x + (160 - 112) * k, y: o.y + (222 - 54) * k, w: 224 * k, h: 108 * k });
    for (const f of floats) if (f) kit.box(f.el, dreamRect(f.at));
    const m = b.w / 404, held = heldAt(b, tall());
    for (const s of root.querySelectorAll('.st-steam')) {
      const at = s.dataset.at === 'bear' ? { x: b.x + (202 + s.dataset.x * (tall() ? 1 : 2.2)) * m, // 가로 창에서는 얼굴 양옆으로 오른다
         y: held.y - held.ry * 0.5, u: m * 0.9 } : { x: o.x + +s.dataset.x * k, y: o.y + 26 * k, u: k * 0.75 };
      kit.box(s, { x: at.x - 20 * at.u, y: at.y - 98 * at.u, w: 40 * at.u, h: 110 * at.u });
    }
  }
  const background = () => {
    const o = ctx.rects.oven;
    ctx.setBackground((w, h, safe) => art.room(w, h, { weather: ctx.weather, scene: 'bake', counterY: Math.min(h - 20, Math.round((safe?.t ?? 0) + o.y + o.h * (tall() ? 0.83 : 0.72))) }));
  };

  return {
    mount(r) {
      root = r;
      root.classList.add('st', 'st-bake');
      root.dataset.screen = config.id;
      kit = createKit(ctx, root);
      kit.quiet = (p) => { const o = ctx.rects.oven; return p.x > o.x && p.x < o.x + o.w && p.y > o.y && p.y < o.y + o.h; };
      shade = kit.el('st-shade');
      ovenEl = kit.el('st-art');
      ovenArt = kit.el('st-fill', ovenEl);
      pizzaIn('oven', ovenEl, 'in-oven');
      bubbles = kit.el('st-bubbles', root, (cake ? batterSpots() : bubbleSpots(dishItems(ctx.dish))).map((b) => `<i class="is-${b.kind}" style="left:${(50 + b.x * 48.5).toFixed(1)}%;top:${(50 + b.y * 48.5).toFixed(1)}%;--d:${(-b.i * 0.37).toFixed(2)}s"></i>`).join(''));
      for (const x of [78, 242]) kit.el('st-steam', root, art.wrap(art.steam(), art.VB.steam)).dataset.x = x;
      bear = kit.button('bear', '곰');
      glow = kit.el('st-fill', bear);
      mover = kit.el('st-fill', kit.el('st-fill st-press', bear));
      mover.style.transformOrigin = '50% 96%';
      bearArt = kit.el('st-fill', mover);
      armBack = kit.el('st-fill', bearArt); bearSkin = kit.el('st-fill', bearArt);
      pizzaIn('hand', bearArt, 'in-hand');
      armFront = kit.el('st-fill', bearArt);
      pizzaIn('fly', root, 'st-fly');
      for (const x of [-58, 0, 58]) Object.assign(kit.el('st-steam', root, art.wrap(art.steam(), art.VB.steam)).dataset, { x, at: 'bear' });
      input.tapTarget(bear, { onTap: onBear });
      this.resize();
      putIn();
    },
    resize() {
      layoutAll(); background();
      kit.stopHand();
      // 나르던 중에 돌리면 옮기던 피자는 갈 곳에 바로 놓고, 곰은 새 방향의 자세로 바꾼다(순서는 시계가 이어 간다)
      const { look } = at.fly.el.dataset;
      if (look) { pie('fly', ''); pie(flyTo, look); }
      if (state) { drawBear(...bearNow); mover.style.transform = step(spots()[place]); }
    },
    demo() { if (state === 'ready') { const b = ctx.rects.bear; kit.hand(b.x + b.w * 0.52, b.y + b.h * 0.66); } },
    stopDemo() { kit.stopHand(); },
    assist() { kit.stopHand(); takeOut('bear'); },
    progress: () => (state === 'out' ? 1 : 0),
    pause(on) { kit.pause(on); },
    unmount() { stopSizzle?.(); stopSizzle = null; kit.clear(); },
  };
}
