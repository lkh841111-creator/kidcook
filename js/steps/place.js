// ③ 토핑(피자)과 꾸미기(케이크): 쟁반을 톡 하면 빈자리로 날아가고, 끌면 놓은 자리에 올라간다. 곰 종을 톡 하면 끝.
import { TOP_SIZE, centerOf, createKit, dist, renderDish, setLayer } from './dishView.js';
import { dotsOf, extend, NAMES as FOODS } from './kit2.js';
import { stepRects } from './registry.js';

const BELL_WAIT = 1500;  // 마지막 토핑 뒤 종을 받지 않는 시간
const FLY_MS = 360, LIFT = 40, R_MAX = 0.67;
const BOX = (TOP_SIZE * 140) / 412;            // 토핑 상자의 피자 상자 대비 크기
const NAMES = { ...FOODS, cheese: '치즈', star: '별 쿠키' };
const COLORS = { cheese: ['#FFCB3D', '#FFE58A'], mushroom: ['#FFF0D6', '#C08A60'], star: ['#FFD54A', '#FFF3BE'] };
const colorsOf = (id) => COLORS[id] ?? dotsOf(id);
const TUNE = [1, 1.125, 1.25, 1.5, 1.667];     // 올릴 때마다 한 음씩(도레미솔라)

export const bellState = (n, next) => (n < next.enableAt ? 'dim' : n < next.glowAt ? 'on' : 'glow');
/** 바로 앞 단계에서 요리가 놓여 있던 자리(둥근 것이 없던 단계면 undefined) */
export function cameFrom(ctx, config) {
  const { steps = [] } = ctx.recipe ?? {}, prev = steps[steps.findIndex((s) => s.id === config.id) - 1], r = prev && ctx.layout?.[stepRects(prev.type)];
  return r?.dough ?? r?.pizza;
}
/** 다섯 개마다 작은 기쁨: 친구가 내다보기와 반짝임이 번갈아 */
export const treatAt = (n) => (n && n % 5 === 0 ? (n % 10 ? 'peek' : 'shine') : null);
/** 피자 밖이면 가장 가까운 안쪽 자리로 */
export function clampSpot(x, y, max = R_MAX) {
  const d = Math.hypot(x, y);
  return d > max ? { x: (x / d) * max, y: (y / d) * max } : { x, y };
}
// 고르게 퍼진 열두 자리. 이 자리부터 채우면 톡만 해도 피자가 예쁘게 찬다
const SLOTS = [[-114, -44], [-50, -120], [56, -120], [124, -60], [-118, 46], [-52, 118], [62, 122], [118, 50], [-40, -46], [46, -38], [-42, 42], [42, 48]].map(([x, y]) => ({ x: x / 200, y: y / 200 }));
/** 비어 있는 자리. 다른 토핑에서 먼 곳을 고르되 조금씩 다르게 */
export function freeSpot(items, rnd = Math.random) {
  let best = null, score = 0.29;
  for (const s of SLOTS) {
    let near = 1.2; // 이보다 멀면 다 같이 넉넉한 자리
    for (const t of items) near = Math.min(near, dist(s, t));
    if (near < 0.29) continue;
    near *= 0.8 + rnd() * 0.4;
    if (near > score || !best) { score = near; best = s; }
  }
  if (best) return clampSpot(best.x + (rnd() - 0.5) * 0.05, best.y + (rnd() - 0.5) * 0.05, 0.7);
  score = -1;
  for (let i = 0; i < 90; i++) {
    const a = i * 2.39996 + rnd() * 0.3, r = R_MAX * Math.sqrt((i + 0.5) / 90), p = { x: Math.cos(a) * r, y: Math.sin(a) * r };
    let near = Infinity;
    for (const t of items) near = Math.min(near, dist(p, t));
    near *= 0.94 + rnd() * 0.12;
    if (near > score) { score = near; best = p; }
  }
  return best;
}

export function create(ctx, config) {
  const { art, audio, clock, input } = ctx;
  const { next, max } = config;
  const items = [], els = [];
  const food = ctx.dish.base === 'cake' ? '케이크' : '피자';
  let fx, peeks = 0, kit, root, pizza, base, tops, bell, bellArt, trays = [], ghost = null, state = '', lastPut = -1e9, saidNext = false, last = config.items[0], pointed = false, over = false, turn = 0;

  const cell = (i) => ctx.rects.tray[i];
  const bellCell = () => cell(3);
  const toRatio = (p) => { const r = ctx.rects.pizza; return { x: (((p.x - r.x) / r.w) * 412 - 206) / 200, y: (((p.y - r.y) / r.h) * 412 - 206) / 200 }; };
  const toStage = (t) => { const r = ctx.rects.pizza; return { x: r.x + ((t.x * 200 + 206) / 412) * r.w, y: r.y + ((t.y * 200 + 206) / 412) * r.h }; };
  const name = (id) => NAMES[id] ?? id;
  const trayScale = () => (cell(0).w * 1.14 * 412) / (175 * TOP_SIZE * ctx.rects.pizza.w); // 쟁반 그림 크기 ÷ 피자 위 크기

  function sync() {
    const s = bellState(items.length, next);
    root.dataset.count = items.length;
    if (s === state) return;
    const first = !state;
    state = s;
    root.dataset.state = s;
    bellArt.innerHTML = art.wrap(art.bell(s), art.VB.bell, { cls: s === 'glow' ? 'an-shine an-glow' : '' });
    bell.setAttribute('aria-label', s === 'dim' ? '곰이 하나 올려 주기' : '다 됐다고 곰 부르기');
    if (first) return;
    kit.hop(bell, 0.8); // 종이 깨어나는 순간을 알린다
    audio.sfx('bell', { gain: 0.35, pitch: s === 'glow' ? 1.25 : 1 });
  }

  /** 토핑 하나 올리기. from: 날아오는 출발점(stage 좌표), k: 출발 크기 */
  function put(id, at, from, k, { ms = FLY_MS, by = 'child' } = {}) {
    if (items.length >= max || over) return false;
    const t = { id, x: +at.x.toFixed(3), y: +at.y.toFixed(3), rot: Math.round(Math.random() * 60 - 30) };
    items.push(t);
    lastPut = clock.now();
    pointed = false;
    const el = kit.el('st-top', tops, `<div style="transform:rotate(${t.rot}deg)">${art.wrap(art.topping(id), art.VB.topping)}</div>`);
    el.dataset.top = id;
    Object.assign(el.style, { width: BOX * 100 + '%', height: BOX * 100 + '%', left: ((t.x * 200 + 206) / 412 - BOX / 2) * 100 + '%', top: ((t.y * 200 + 206) / 412 - BOX / 2) * 100 + '%' });
    els.push(el);
    const c = toStage(t), dx = from.x - c.x, dy = from.y - c.y, up = Math.min(70, Math.abs(dy) * 0.3 + 14);
    kit.anim(el, [
      { transform: `translate(${dx}px,${dy}px) scale(${k})` },
      { transform: `translate(${dx * 0.42}px,${dy * 0.42 - up}px) scale(${1 + (k - 1) * 0.6 + 0.12}) rotate(-10deg)`, offset: 0.5 },
      { transform: 'none' },
    ], { duration: ms, easing: 'cubic-bezier(.35,.2,.6,1)', fade: true });
    const n = items.length;
    clock.after(ms, () => {
      audio.sfx(config.sfx, { pitch: TUNE[(n - 1) % 5] * (((n - 1) / 5 | 0) % 2 ? 1.5 : 1) * 0.85 });
      kit.squash(el);
      const p = toStage(t);
      kit.burst(p.x, p.y, colorsOf(id), { n: 6, r: ctx.rects.pizza.w * 0.12, size: 9 });
      const t5 = treatAt(n);
      if (t5) clock.after(140, () => { if (!over) treat(t5); });
    });
    sync();
    if (n >= max) use(last);
    if (by === 'child') ctx.hint.progress();
    if (n >= next.glowAt && !saidNext) { saidNext = true; clock.after(ms + 150, () => { if (!over) audio.voice(config.voice?.next); }); }
    return true;
  }
  function treat(kind) {
    const r = ctx.rects.pizza;
    if (kind === 'shine') { // 올린 것들이 물결처럼 들썩이고 둘레가 반짝
      audio.sfx('sparkle', { gain: 0.6 });
      fx.twinkles(r, 6);
      els.forEach((e, i) => clock.after(i * 30, () => kit.hop(e, 1.2)));
      return;
    }
    // 요리 뒤에서 곰과 손님이 차례로 고개를 내밀고 웃는다
    const guests = (ctx.recipe?.steps?.find((s) => s.type === 'serve')?.guests ?? []).filter((g) => g !== 'bear');
    const who = ['bear', ...guests][peeks++ % (1 + guests.length)], tall = ctx.H > ctx.W;
    const w = Math.min(r.w * 0.48, 240), above = !tall && r.y > w * 0.5; // 가로 큰 창은 위가 비어 있다
    const a = ((tall ? -24 : above ? -135 : 172) * Math.PI) / 180, R = r.w * (above ? 0.6 : 0.55), x = Math.cos(a) * R, y = Math.sin(a) * R, tilt = tall ? 20 : -14;
    const el = kit.el('st-peek', root, art.wrap(art.head(who, 'happy'), art.VB.head)), c = centerOf(r);
    root.prepend(el); // 요리보다 뒤
    kit.box(el, { x: c.x + x - w / 2, y: c.y + y - w * 0.72, w, h: w * 1.12 });
    const hide = `translate(${-x * 0.75}px,${-y * 0.75}px) rotate(0deg) scale(.8)`, show = `rotate(${tilt}deg)`;
    el.style.transform = show;
    kit.anim(el, [{ transform: hide }, { transform: show + ' scale(1.05)', offset: 0.18 }, { transform: show, offset: 0.26 }, { transform: `rotate(${tilt * 0.3}deg)`, offset: 0.42 }, { transform: show, offset: 0.58 }, { transform: show, offset: 0.82 }, { transform: hide }], { duration: 1350, fade: true });
    clock.after(1340, () => el.remove());
    audio.sfx('giggle', { gain: 0.6, pitch: who === 'bear' ? 0.9 : 1.15 });
  }
  // 24개가 다 찼을 때: 쟁반이 살랑이고 종이 부른다
  function enough(i) {
    audio.sfx('soft');
    kit.once(trays[i].firstElementChild, 'an-shake');
    kit.hop(bell, 0.8);
  }
  // 빈 곳을 톡 하면 올라갈 토핑. 보조기술이 읽는 이름도 함께 바꾼다
  function use(id) { last = id; pizza.setAttribute('aria-label', items.length >= max ? (food === '피자' ? '토핑이 가득한 피자' : '예쁘게 가득 꾸민 케이크') : `${food}에 ${name(id)} 올리기`); }
  /** 쟁반 i 의 토핑이 at 으로 날아간다 */
  function fromTray(i, at) {
    if (!put(config.items[i], at, centerOf(cell(i)), trayScale())) return false;
    use(config.items[i]);
    kit.anim(trays[i].querySelector('.a-item'), [{ transform: 'scale(0)' }, { transform: 'scale(1.12)', offset: 0.7 }, { transform: 'none' }], { duration: 320, delay: 60, fill: 'backwards' });
    return true;
  }
  function tapTray(i) { if (!over && !fromTray(i, freeSpot(items))) enough(i); }

  // ---------- 끌기 ----------
  function drag(i) {
    const id = config.items[i];
    const move = (p) => { if (ghost) { ghost.at = p; ghost.el.style.transform = `translate3d(${p.x}px,${p.y - LIFT}px,0)`; pizza.classList.toggle('is-near', near(p)); } };
    const near = (p) => dist({ x: p.x, y: p.y - LIFT }, centerOf(ctx.rects.pizza)) < ctx.rects.pizza.w * 0.52;
    const end = () => { const g = ghost; ghost = null; g?.el.remove(); trays[i].classList.remove('is-out'); pizza.classList.remove('is-near'); return g; };
    return {
      onTap: () => tapTray(i),
      onStart(p) {
        if (over) return;
        if (items.length >= max) { enough(i); return; }
        const s = ctx.rects.pizza.w * BOX * 1.3;
        const el = kit.el('st-ghost', root, `<div>${art.wrap(art.topping(id), art.VB.topping)}</div>`);
        el.style.setProperty('--s', s + 'px');
        ghost = { el, id, at: p };
        trays[i].classList.add('is-out');
        kit.anim(el.firstElementChild, [{ transform: 'scale(.7)' }, { transform: 'scale(1.12)', offset: 0.6 }, { transform: 'none' }], { duration: 200 });
        audio.sfx('whoosh', { gain: 0.45, pitch: 1.3 });
        move(p);
      },
      onMove: move,
      onEnd(p) {
        if (!end()) return;
        const from = { x: p.x, y: p.y - LIFT }, q = toRatio(from);
        use(id);
        put(id, clampSpot(q.x, q.y), from, 1.3, { ms: dist(from, toStage(clampSpot(q.x, q.y))) > 30 ? 260 : 130 });
      },
      onCancel(p) { // 제자리로
        const g = end();
        if (!g) return;
        const c = centerOf(cell(i));
        kit.anim(trays[i].querySelector('.a-item'), [{ transform: 'scale(.6)' }, { transform: 'none' }], { duration: 220 });
        if (p) kit.burst(c.x, c.y, colorsOf(id), { n: 5, r: 40, size: 8 });
      },
    };
  }

  // ---------- 종 ----------
  function helpOne(by) { // 곰이 토핑 하나를 올려 준다
    kit.once(bellArt, 'an-ding');
    const c = bellCell();
    put(config.items[turn++ % config.items.length], freeSpot(items), centerOf(c), trayScale() * 0.6, { by });
  }
  function onBell() {
    if (over) return;
    if (bellState(items.length, next) === 'dim') { audio.sfx('tap'); input.releaseDrag(); helpOne('child'); return; }
    const early = clock.now() - lastPut < BELL_WAIT;
    input.releaseDrag(); // 끌던 토핑은 먼저 놓는다
    if (early) { audio.sfx('tap', { gain: 0.6 }); kit.hop(bell, 0.4); return; }
    ring();
  }
  function ring() {
    if (over) return;
    over = true;
    root.dataset.state = 'done';
    ctx.hint.pause(true);
    kit.stopHand();
    audio.stopVoice();
    audio.sfx('bell');
    kit.once(bellArt, 'an-ding');
    kit.hop(bell, 1.2);
    els.forEach((e, i) => clock.after(140 + i * 26, () => kit.hop(e, 1.6))); // 토핑들이 차례로 폴짝
    const c = centerOf(bellCell());
    kit.burst(c.x, c.y, ['#FFD54A', '#F4B52E', '#FFFDF8'], { n: 12, r: bellCell().w * 0.7, size: 14 });
    clock.after(1000, () => ctx.done());
  }
  // 놓인 토핑은 누르면 통통 튀기만 하고, 빈 곳을 누르면 마지막에 쓴 토핑이 그리로 날아온다
  function poke(p) {
    const q = toRatio(p);
    let best = -1, bd = 0.26;
    items.forEach((t, i) => { const d = dist(t, q); if (d <= bd) { bd = d; best = i; } });
    if (best >= 0 && !p.keyboard) { kit.hop(els[best], 2); audio.sfx('boing', { gain: 0.6, pitch: 1.1 + (best % 5) * 0.08 }); return; }
    if (!over && fromTray(config.items.indexOf(last), p.keyboard ? freeSpot(items) : clampSpot(q.x, q.y))) { kit.ring(p.x, p.y, 80); audio.sfx('tap', { gain: 0.6 }); return; }
    kit.squash(base); audio.sfx('soft', { gain: 0.6 });
  }

  const background = () => {
    const r = ctx.rects.pizza, tall = ctx.H > ctx.W, y = r.y + r.h * (tall ? 0.545 : ctx.H > 500 ? 0.31 : 0.36);
    ctx.setBackground((w, h, safe) => art.room(w, h, { weather: ctx.weather, scene: 'topping', counterY: Math.min(h - 20, Math.round((safe?.t ?? 0) + y)) }));
  };

  return {
    mount(r) {
      root = r;
      root.classList.add('st', 'st-topping');
      root.dataset.screen = config.id;
      kit = createKit(ctx, root); fx = extend(ctx, kit, root);
      setLayer(ctx.dish, { step: config.id, kind: 'items', items }); // 올리는 대로 요리에 담긴다
      pizza = kit.button('pizza', food);
      pizza.classList.add('st-pizza');
      use(last);
      base = kit.el('st-fill', pizza, `<div class="st-shadow"></div>${art.wrap(renderDish({ ...ctx.dish, layers: ctx.dish.layers.filter((l) => l.step !== config.id) }), art.VB.pizza)}`);
      tops = kit.el('st-fill', pizza);
      input.tapTarget(pizza, { onTap: poke });
      trays = config.items.map((id, i) => {
        const b = kit.button('tray-' + id, `${name(id)} 올리기`);
        kit.el('st-fill st-press', b, art.wrap(art.tray(id), art.VB.tray));
        b.addEventListener('pointerdown', () => { if (!over) audio.sfx('tap', { gain: 0.6 }); }, { passive: true });
        input.dragTarget(b, drag(i));
        kit.anim(b, [{ transform: 'scale(.7)' }, { transform: 'scale(1.05)', offset: 0.65 }, { transform: 'none' }], { duration: 360, delay: 60 * i, fill: 'backwards' });
        return b;
      });
      bell = kit.button('bell', '곰 종');
      bellArt = kit.el('st-fill st-press', bell);
      input.tapTarget(bell, { when: 'up', onTap: onBell });
      sync();
      this.resize();
      // 앞 화면의 요리가 있던 자리에서 줄어들며 들어온다(다른 요리로 바뀐 느낌이 없게)
      const a = cameFrom(ctx, config), b = ctx.rects.pizza;
      if (a) kit.anim(pizza, [{ transform: `translate(${centerOf(a).x - centerOf(b).x}px,${centerOf(a).y - centerOf(b).y}px) scale(${a.w / b.w})` }, { transform: 'none' }], { duration: 460, delay: 120, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'backwards' });
    },
    resize() {
      kit.box(pizza, ctx.rects.pizza);
      trays.forEach((b, i) => kit.box(b, cell(i)));
      kit.box(bell, bellCell());
      background();
      kit.stopHand(); kit.hidePaw();
      for (const e of root.querySelectorAll('.st-peek')) e.remove();
    },
    demo() {
      if (over) return;
      const r = items.length >= next.enableAt ? bellCell() : cell(config.items.length - 1); // 아래 줄을 가리켜야 손이 다른 쟁반을 덜 가린다
      kit.hand(r.x + r.w * 0.52, r.y + r.h * 0.5);
    },
    stopDemo() { kit.stopHand(); },
    assist() {
      if (over) return;
      kit.stopHand();
      if (items.length < next.enableAt) { helpOne('bear'); return; }
      const c = bellCell(), p = centerOf(c);
      if (!pointed) { // 먼저 종을 가리키고, 그래도 가만히 있으면 곰이 종을 친다
        kit.paw(p.x - c.w * 0.05, p.y + c.h * 0.2, () => { kit.once(bellArt, 'an-ding'); kit.hop(bell, 0.6); }, { from: 'bottom', hold: 2240, bob: true });
        pointed = true;
      } else kit.paw(p.x - c.w * 0.05, p.y + c.h * 0.12, () => { input.releaseDrag(); ring(); }, { from: 'bottom' });
    },
    progress: () => items.length,
    pause(on) { kit.pause(on); },
    unmount() { kit.clear(); },
  };
}
