// 촛불 끄기: 곰이 켠 촛불을 톡 하면 후~ 꺼지고 연기가 오른다. 다 끄면 색종이 잔치.
import { createKit, dishItems } from './dishView.js';
import { createBear, createPals, extend, note, roomFor } from './kit2.js';

const LIGHT_MS = 170, PARTY_MS = 6400, BALLOONS = 4;
const TINTS = ['#EA5A3F', '#FFD54A', '#5BA552', '#6B9AD0'];
const balloon = (c) => `<path d="M0,46 C-14,62 14,74 -2,96" fill="none" stroke="#3A2540" stroke-width="5"/><path d="M0,-56 C34,-56 46,-30 44,-8 C42,18 18,40 0,42 C-18,40 -42,18 -44,-8 C-46,-30 -34,-56 0,-56 Z" fill="${c}" stroke="#3A2540" stroke-width="7"/><path d="M-9,50 L0,39 L9,50 Z" fill="${c}" stroke="#3A2540" stroke-width="6"/><path d="M-26,-14 Q-26,-36 -8,-41" fill="none" stroke="#FFFDF8" stroke-width="9" stroke-opacity=".85"/>`;

/** 옆모습에 보이는 네 자리에 올릴 토핑. 많이 올린 것이 많이, 먼저 올린 것이 앞에. 한 번이라도 올린 것은 (넷까지) 꼭 보인다 */
export function sideItems(ids, size = 4) {
  const count = new Map();
  for (const id of ids) count.set(id, (count.get(id) ?? 0) + 1);
  const kinds = [...count.keys()], used = new Map(kinds.map((k) => [k, 0])), out = [];
  for (let n = 1; kinds.length && n <= size; n++) {
    const want = (k) => (count.get(k) * n) / ids.length - used.get(k), id = kinds.reduce((a, b) => (want(b) > want(a) + 1e-9 ? b : a));
    used.set(id, used.get(id) + 1); out.push(id);
  }
  for (const k of kinds.slice(0, size)) if (!used.get(k)) {
    const most = kinds.reduce((a, b) => (used.get(b) > used.get(a) ? b : a));
    out[out.lastIndexOf(most)] = k; used.set(most, used.get(most) - 1); used.set(k, 1);
  }
  return out;
}
/** 케이크를 그릴 재료: 바른 크림 색과 올린 토핑 */
export function cakeOf(dish) {
  const fill = dish.layers.filter((l) => l.kind === 'fill').at(-1);
  return { color: fill?.color ?? '#FFF6EA', items: sideItems(dishItems(dish).map((t) => t.id)) };
}
/** 불꽃이 자막 줄(위 62px)에 닿지 않게 케이크 칸을 줄인다. 접시 바닥은 그대로. tip: 불꽃 끝의 그림 좌표 */
export function cakeRect(d, tip, top = 62) {
  const f = (tip + 206) / 412, s = Math.min(d.h, (d.y + d.h - top) / (1 - f));
  return { x: d.x + (d.w - s) / 2, y: d.y + d.h - s, w: s, h: s };
}
/** 켜진 것 중 가장 가까운 초. 없으면 -1 */
export function nearestLit(spots, lit, p) {
  let best = -1, bd = Infinity;
  spots.forEach((s, i) => { const d = Math.hypot(s.x - p.x, s.y - p.y); if (lit[i] && d < bd) { bd = d; best = i; } });
  return best;
}

export function create(ctx, config) {
  const { art, audio, clock, input } = ctx, n = config.count, pic = cakeOf(ctx.dish);
  const spots = art.candleAt(n), lit = Array(n).fill(true), shown = Array(n).fill(false);
  let kit, fx, root, cake, skin, bear, pals, dim, outs = 0, over = false, partyAt = 0, pops = 0, popped = 0, endAt = null, balloons = [];

  const rect = () => cakeRect(ctx.rects.dough, Math.min(...spots.map((q) => q.y)) - 20);
  const unit = (p) => { const d = rect(); return { x: ((p.x - d.x) / d.w) * 412 - 206, y: ((p.y - d.y) / d.h) * 412 - 206 }; };
  const stage = (u) => { const d = rect(); return { x: d.x + ((u.x + 206) / 412) * d.w, y: d.y + ((u.y + 206) / 412) * d.h }; };
  const draw = () => { skin.innerHTML = art.wrap(art.cakeSide({ ...pic, candles: n, lit: shown }), art.VB.pizza); dim.style.opacity = (shown.filter(Boolean).length / n) * 0.9; };
  const light = (i) => { if (shown[i] || !lit[i] || outs) return; shown[i] = true; draw(); const c = stage(spots[i]); audio.sfx('pop', { pitch: note(i), gain: 0.5 }); kit.burst(c.x, c.y, ['#FFD54A', '#FFF3C9'], { n: 5, r: 34, size: 8 }); };

  function hit(p, by = 'child') {
    const d = rect();
    kit.ring(p.x, p.y, 90);
    if (over) { party(p); return; }
    const u = unit(p), i = nearestLit(spots, lit, u);
    if (i < 0) return;
    lit.forEach((v, k) => { shown[k] = v; });  // 아직 켜는 중이었으면 모두 켜진 것으로
    lit[i] = shown[i] = false; outs++;
    root.dataset.count = outs;
    const c = stage(spots[i]), s = d.w / 412;
    audio.sfx(config.sfx ?? 'blow', { pitch: 0.9 + outs * 0.07 });
    draw();
    // 바람이 지나가며 남은 불꽃이 기운다
    root.style.setProperty('--wind', p.x <= c.x ? '24deg' : '-24deg');
    kit.once(skin, 'st2-windy');
    const from = { x: c.x + (p.x <= c.x ? -1 : 1) * 78 * s, y: c.y + 26 * s };
    for (let k = 0; k < 3; k++) wind(from, c, s, k);
    fx.rise(art.wrap(art.smoke(), art.VB.steam), c.x, c.y - 6 * s, 46 * s, { ms: 900, up: 30 * s, sway: 4 * s, k: 1, cls: 'is-back' });
    clock.after(90, () => audio.sfx('pop', { pitch: 0.7 + outs * 0.12, gain: 0.4 }));
    kit.squash(cake.firstElementChild);
    bear.hop(0.6);
    if (by === 'child') ctx.hint.progress();
    if (!lit.some(Boolean)) finish();
  }
  function wind(a, b, s, k) { // 하얀 바람 한 줄
    const w = 54 * s, left = a.x < b.x, el = kit.el('st2-wind', root, art.wrap('<path d="M4,14 H62 C80,14 80,-6 66,-4" fill="none" stroke="#FFFDF8" stroke-width="9"/>', '0 -10 80 34'));
    kit.box(el, { x: a.x - w / 2, y: a.y - 26 * s + k * 17 * s, w, h: w * 0.43 });
    const f = left ? 1 : -1, go = (b.x - a.x) * 1.5;
    kit.anim(el, [{ transform: `scaleX(${f * 0.4})`, opacity: 0 }, { transform: `translateX(${go * 0.5}px) scaleX(${f})`, opacity: 0.95, offset: 0.4 }, { transform: `translateX(${go}px) scaleX(${f})`, opacity: 0 }], { duration: 420, delay: k * 50, fill: 'both' });
    clock.after(kit.calm ? 160 : 600, () => el.remove());
  }
  function finish() {
    over = true;
    root.dataset.state = 'done';
    ctx.hint.pause(true); kit.stopHand();
    clock.after(480, () => {
      partyAt = clock.now();
      audio.sfx('cheer'); audio.sfx('sparkle', { gain: 0.7 });
      bear.pose('cheer'); bear.sway(PARTY_MS + 800); bear.hop(1); pals.hop();
      clock.every(1100, () => pals.hop(0.3));
      kit.hop(cake.firstElementChild, 0.4);
      fx.confetti(18); fx.twinkles(rect(), 7);
      if (config.voice?.done) audio.voice(config.voice.done);
      clock.after(2200, () => fx.confetti(10));
      clock.after(500, () => { for (let k = 0; k < BALLOONS; k++) clock.after(k * 420, () => float(k)); });
      endAt = clock.after(PARTY_MS, () => ctx.done());
    });
  }
  // 풍선이 둥실. 톡 하면 뻥이 아니라 뿅 하고 색종이가 된다. 안 눌러도 저절로 떠간다
  function float(k) {
    const el = kit.button('balloon-' + k, '풍선 톡 터뜨리기'), b = { el, move: null };
    let s = 0;
    el.classList.add('st2-balloon');
    el.innerHTML = `<div class="st-fill">${art.wrap(balloon(TINTS[k]), '-78 -66 156 168')}</div>`;
    b.place = () => { // 화면이 바뀌면 새 크기의 길에서 가던 만큼 이어 간다
    const at = b.move?.currentTime ?? 0;
    b.move?.cancel();
    s = Math.max(128, Math.min(190, Math.min(ctx.W, ctx.H) * 0.3));
    const lane = [0.16, 0.84, 0.4, 0.64][k], x = Math.max(4, Math.min(ctx.W - s - 4, ctx.W * lane - s / 2)), y = ctx.H * (0.28 + (k % 2) * 0.14);
    const up = ctx.H - y + 10, sway = k % 2 ? 14 : -14;
    kit.box(el, { x, y, w: s, h: s * 1.08 });
    b.move = kit.anim(el, [{ transform: `translateY(${up}px)` }, { transform: `translate(${sway}px,${up * 0.45}px) rotate(${sway / 3}deg)`, offset: 0.25 }, { transform: `translate(${-sway}px,0) rotate(${-sway / 3}deg)`, offset: 0.5 }, { transform: `translate(${sway}px,${-(y + s) * 0.45}px) rotate(${sway / 3}deg)`, offset: 0.75 }, { transform: `translateY(${-(y + s * 1.2)}px)` }], { duration: 5600, easing: 'linear', fill: 'both' });
    if (b.move && at) b.move.currentTime = at;
    };
    b.place(); balloons.push(b);
    let gone = false;
    input.tapTarget(el, { onTap(p) {
      if (gone) return;
      gone = true; popped++; balloons = balloons.filter((v) => v !== b);
      const r = el.getBoundingClientRect(), o = root.getBoundingClientRect(), c = { x: r.x - o.x + r.width / 2, y: r.y - o.y + r.height * 0.42 };
      el.remove();
      audio.sfx('pop', { pitch: 0.75 + note(popped) * 0.3 }); audio.sfx(popped % 2 ? 'giggle' : 'sparkle', { gain: 0.6, pitch: 1.1 });
      kit.ring(p.x, p.y, 120);
      kit.burst(c.x, c.y, [TINTS[k], '#FFFDF8', '#FFD54A'], { n: 16, r: s * 0.7, size: 16, up: 24 });
      fx.twinkle(c.x, c.y, s * 0.5);
      bear.hop(0.6); pals.hop(0.4);
      if (popped === BALLOONS) { endAt(); clock.after(1500, () => ctx.done()); } // 다 터뜨렸으면 조금 일찍
    } });
  }
  // 잔치 동안의 톡은 저마다 작은 폭죽
  function party(p) {
    audio.sfx(pops % 3 === 2 ? 'giggle' : 'pop', { pitch: note(pops++ % 6), gain: 0.7 });
    kit.burst(p.x, p.y, ['#EA5A3F', '#FFD54A', '#5BA552', '#6B9AD0', '#F3AFA8'], { n: 11, r: 90, size: 13, up: 26 });
    if (partyAt) kit.squash(cake.firstElementChild);
  }

  return {
    mount(r) {
      root = r;
      root.classList.add('st', 'st-candle');
      Object.assign(root.dataset, { screen: config.id, state: 'open' });
      kit = createKit(ctx, root); fx = extend(ctx, kit, root);
      dim = kit.el('st2-dim');
      bear = createBear(ctx, kit, root, { paws: false, stand: () => { const d = ctx.rects.dough; return d.y + d.h * 0.42; } }); pals = createPals(ctx, kit, root);
      cake = kit.button('cake', '촛불 후 불어 끄기');
      skin = kit.el('st-fill', kit.el('st-fill', cake));
      input.tapTarget(cake, { onTap: (p) => hit(p) });
      kit.quiet = (p) => { if (!over) return false; party(p); return true; };
      this.resize();
      kit.anim(cake.firstElementChild, [{ transform: 'translateY(6%) scale(.9)' }, { transform: 'translateY(-1%) scale(1.03)', offset: 0.6 }, { transform: 'none' }], { duration: 440 });
      spots.forEach((_, i) => clock.after(320 + i * LIGHT_MS, () => light(i)));
      clock.after(700, pals.show);
    },
    resize() {
      const d = rect();
      kit.box(cake, d);
      bear.place(); pals.place(); draw(); for (const b of balloons) b.place();
      roomFor(ctx, 'finish', () => d.y + d.h * 0.82);
      kit.stopHand(); kit.hidePaw();
    },
    demo() { const i = lit.indexOf(true); if (over || i < 0) return; const c = stage(spots[i]); kit.hand(c.x, c.y + 6); },
    stopDemo() { kit.stopHand(); },
    assist() {
      const i = lit.indexOf(true);
      if (over || i < 0) return;
      const c = stage(spots[i]);
      kit.stopHand();
      kit.paw(c.x, c.y, () => { if (!over) hit(stage(spots[i]), 'bear'); });
    },
    progress: () => outs,
    pause(on) { kit.pause(on); },
    unmount() { kit.clear(); },
  };
}
