// 따르기: 컵을 톡 하면 주전자가 날아와 쪼르르, 한 번 더 톡 하면 빨대와 과일이 톡.
import { createKit } from './dishView.js';
import { endStep, extend, GOLD, NAMES, note, roomFor } from './kit2.js';

const GO_MS = 260, FILL_MS = 900, HOME_MS = 320, DROP_MS = 260, CHEERS_MS = 430;
const DOREMI = [1, 1.125, 1.25, 1.333];
const SPOUT = { x: -92, y: -104 }, TILT = -48, LOW = -27, BOX = { w: 200, h: 240 };   // 주둥이(VB.jug 좌표)와 기울기
const MOUTH = 0.2;                                                         // 컵 그림에서 입구 높이
export const PLAIN = '#FF9F2E';                                            // 갈아 둔 주스가 없을 때

/** 주전자를 k 배로 줄이고 deg 기울여 주둥이가 to 에 오게 하는 이동량. box: 주전자 자리 */
export function pourPose(box, to, k, deg, spout = SPOUT) {
  const s = (box.w / BOX.w) * k, a = (deg * Math.PI) / 180;
  const vx = (spout.x * Math.cos(a) - spout.y * Math.sin(a)) * s, vy = (spout.x * Math.sin(a) + spout.y * Math.cos(a)) * s;
  return { x: to.x - vx - (box.x + box.w / 2), y: to.y - vy - (box.y + box.h / 2) };
}
/** 컵 i 위에 놓을 기울기와 주둥이 자리. 위가 좁으면 덜 기울이고 입구 바로 위까지 내린다 */
export function aimAt(cup, jugW, k) {
  const s = (jugW / BOX.w) * k, rim = cup.y + cup.h * 0.23, y = cup.y - cup.h * 0.02;
  if (y - 150 * s >= 4) return { deg: TILT, x: cup.x + cup.w / 2, y };       // 150: 기울인 손잡이가 주둥이보다 솟는 높이
  return { deg: LOW, x: cup.x + cup.w * 0.34, y: rim - 3 };
}
/** 오른쪽 줄의 컵은 좌우를 뒤집어 안쪽(왼쪽)에서 따른다. flip 이면 그림을 scaleX(-1) 로 그린다 */
export function jugPose(cup, box, k, flip) {
  const a = aimAt(cup, box.w, k), to = { x: flip ? 2 * cup.x + cup.w - a.x : a.x, y: a.y }, deg = flip ? -a.deg : a.deg;
  return { to, deg, ...pourPose(box, to, k, deg, flip ? { x: -SPOUT.x, y: SPOUT.y } : SPOUT) };
}
/** 컵 넷의 상태(화면 없음): empty → filling → full → done */
export function createCups(n) {
  const s = Array(n).fill('empty');
  return {
    s,
    tap(i) { if (s[i] === 'empty') { s[i] = 'filling'; return 'fill'; } if (s[i] === 'full') { s[i] = 'done'; return 'top'; } return null; },
    filled(i) { if (s[i] === 'filling') s[i] = 'full'; },
    get steps() { return s.reduce((a, v) => a + (v === 'empty' ? 0 : v === 'done' ? 2 : 1), 0); },
    get poured() { return s.filter((v) => v !== 'empty').length; },
    get over() { return s.every((v) => v === 'done'); },
    next: () => { const i = s.indexOf('empty'); return i >= 0 ? i : s.indexOf('full'); },
  };
}

export function create(ctx, config) {
  const { art, audio, clock, input } = ctx;
  const cups = createCups(4), level = [0, 0, 0, 0], color = ctx.dish.juice ?? PLAIN;
  const garnish = (i) => config.garnish[i % config.garnish.length];
  let kit, fx, root, els = [], jug, jugArt, stream, bear, turn = 0, at = -1, over = false;

  const jugBox = () => { // 피자 칸 안에서 곰과 나란히
    const r = ctx.rects.pizza, h = r.h * 0.68, w = (h * BOX.w) / BOX.h;
    return { x: r.x + r.w * 0.98 - w, y: r.y + r.h - h - r.h * 0.02, w, h };
  };
  const bearBox = () => { const r = ctx.rects.pizza, j = jugBox(), s = r.h * 0.84; return { x: Math.max(-s * 0.12, j.x - s * 0.77), y: r.y + r.h - s, w: s, h: s }; };
  const drawCup = (i) => { els[i].querySelector('.st2-skin').innerHTML = art.wrap(art.cup({ level: level[i], color, garnish: cups.s[i] === 'done' && !els[i].dataset.wait ? garnish(i) : null, straw: cups.s[i] === 'done' && !els[i].dataset.wait }), art.VB.cup); };
  const drawJug = () => { jugArt.innerHTML = art.wrap(art.jug({ level: 1 - cups.poured * 0.2, color }), art.VB.jug); };

  function home() { at = -1; stream.classList.remove('is-on'); jug.style.transform = ''; jug.classList.remove('is-out'); }
  function aim(i) {
    const c = ctx.rects.tray[i], b = jugBox(), k = Math.min(1, (c.w * 0.62) / b.w), flip = i % 2 === 1, p = jugPose(c, b, k, flip), { to } = p;
    jug.classList.add('is-out');
    jug.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) rotate(${p.deg}deg) scale(${(flip ? -k : k).toFixed(3)},${k.toFixed(3)})`;
    const w = Math.max(9, c.w * 0.075);
    kit.box(stream, { x: to.x - w / 2, y: to.y, w, h: c.y + c.h * 0.86 - to.y });
    stream.style.background = color;
  }
  function pour(i) {
    const my = ++turn;
    at = i;
    aim(i); drawJug();
    audio.sfx('whoosh', { gain: 0.5 });
    clock.after(GO_MS, () => {
      if (my === turn) stream.classList.add('is-on');
      const steps = 12;
      for (let k = 1; k <= steps; k++) clock.after((FILL_MS * k) / steps, () => {
        level[i] = k / steps;
        drawCup(i);
        if (k % 3 === 1) audio.sfx(config.sfx ?? 'pour', { pitch: 0.8 + level[i] * 0.75, gain: 0.75 }); // 찰수록 높은 소리
        if (k < steps) return;
        cups.filled(i);
        els[i].setAttribute('aria-label', `컵 ${i + 1} 꾸미기`);
        const c = ctx.rects.tray[i];
        kit.squash(els[i].firstElementChild);
        audio.sfx('pop', { pitch: note(i) });
        kit.burst(c.x + c.w / 2, c.y + c.h * 0.24, [color, '#FFFDF8'], { n: 8, r: c.w * 0.34, size: 10 });
        if (my === turn) home();
      });
    });
  }
  function top(i) { // 빨대와 과일이 위에서 톡
    const c = ctx.rects.tray[i], to = { x: c.x + c.w * 0.5, y: c.y + c.h * 0.2 };
    els[i].dataset.wait = 1;
    audio.sfx('pop', { pitch: 1.3 });
    fx.toss(art.wrap(art.whole(garnish(i)), art.VB.whole), { x: to.x, y: to.y - c.h * 0.7 }, to, { ms: DROP_MS, size: c.w * 0.44, h: 0, k0: 1.1, k1: 0.7, spin: 90, land() {
      delete els[i].dataset.wait;
      drawCup(i);
      audio.sfx('clink', { pitch: note(i) });
      kit.anim(els[i].firstElementChild, [{ transform: 'none' }, { transform: 'scale(1.1,.86)', offset: 0.25 }, { transform: 'translateY(-7%) rotate(-5deg)', offset: 0.5 }, { transform: 'rotate(4deg)', offset: 0.75 }, { transform: 'none' }], { duration: 480 });
      kit.burst(to.x, to.y, GOLD, { n: 8, r: c.w * 0.4, size: 10 });
      fx.twinkle(c.x + c.w * 0.8, c.y + c.h * 0.24, c.w * 0.26);
    } });
    if (cups.over) finish();
  }
  function tap(i, p, by = 'child') {
    const what = cups.tap(i);
    kit.ring(p.x, p.y, 90);
    if (!what) { // 차오르는 중이거나 다 된 컵: 쨍 하고 흔들
      const done = cups.s[i] === 'done';
      audio.sfx(done ? 'clink' : 'soft', { pitch: note(i), gain: 0.7 });
      if (!kit.calm) kit.anim(els[i].firstElementChild, [0, -5, 5, -3, 0].map((r) => ({ transform: `rotate(${r}deg)` })), { duration: 320 });
      return;
    }
    root.dataset.count = cups.steps;
    kit.squash(els[i].firstElementChild);
    if (by === 'child') ctx.hint.progress();
    if (bear) kit.hop(bear.firstElementChild, 0.4);
    if (what === 'fill') pour(i); else top(i);
  }
  function finish() {
    over = true;
    root.dataset.state = 'done';
    ctx.hint.pause(true); kit.stopHand();
    ctx.dish.juice ??= color;
    ctx.dish.cups = cups.s.map((_, i) => ({ level: 1, color, garnish: garnish(i) }));
    // 차례로 건배: 도 레 미 파
    for (let i = 0; i < 4; i++) clock.after(DROP_MS + 520 + i * CHEERS_MS, () => {
      const c = ctx.rects.tray[i];
      audio.sfx('clink', { pitch: DOREMI[i] }); audio.sfx('pop', { pitch: DOREMI[i], gain: 0.4 });
      kit.anim(els[i].firstElementChild, [{ transform: 'none' }, { transform: 'scale(1.06,.9)', offset: 0.18 }, { transform: 'translateY(-15%) rotate(-8deg) scale(1.04)', offset: 0.5 }, { transform: 'scale(1.05,.94)', offset: 0.82 }, { transform: 'none' }], { duration: 420 });
      kit.burst(c.x + c.w / 2, c.y + c.h * 0.2, [color, '#FFFDF8', '#FFD54A'], { n: 9, r: c.w * 0.45, size: 12, up: 26 });
      kit.hop(bear.firstElementChild, 0.35);
    });
    clock.after(DROP_MS + 620 + 4 * CHEERS_MS, () => { // 네 컵이 가운데로 모여 짠!
      const t = ctx.rects.tray, mx = (t[0].x + t[1].x + t[1].w) / 2, my = (t[0].y + t[2].y + t[2].h) / 2;
      els.forEach((el, i) => {
        const c = t[i], dx = (mx - c.x - c.w / 2) * 0.3, dy = (my - c.y - c.h / 2) * 0.14;
        kit.anim(el.firstElementChild, [{ transform: 'none' }, { transform: `translate(${-dx * 0.3}px,${-dy}px)`, offset: 0.25 }, { transform: `translate(${dx}px,${dy}px) rotate(${i % 2 ? -7 : 7}deg)`, offset: 0.48 }, { transform: `translate(${dx * 0.4}px,-8px)`, offset: 0.7 }, { transform: 'none' }], { duration: 760 });
      });
      clock.after(360, () => {
        audio.sfx('clink'); audio.sfx('tada', { gain: 0.7 });
        kit.burst(mx, my, [...GOLD, color], { n: 16, r: t[0].w * 0.9, size: 14, up: 30 });
        fx.twinkles({ x: t[0].x, y: t[0].y, w: mx * 2 - t[0].x * 2, h: my * 2 - t[0].y * 2 }, 6);
        if (bear) { drawBear('cheer', 'an-dance'); }
        endStep(ctx, config, 1700);
      });
    });
  }
  const drawBear = (pose, cls = 'an-breathe') => { bear.firstElementChild.innerHTML = art.wrap(art.bear('happy', pose), art.VB.bear, { cls }); };

  return {
    mount(r) {
      root = r;
      root.classList.add('st', 'st-pour');
      Object.assign(root.dataset, { screen: config.id, state: 'open' });
      kit = createKit(ctx, root); fx = extend(ctx, kit, root);
      bear = kit.el('st-art st2-pal', root, '<div class="st-fill"></div>');
      drawBear('idle');
      els = [0, 1, 2, 3].map((i) => {
        const b = kit.button('cup-' + i, `컵 ${i + 1}에 주스 따르기`);
        kit.el('st-fill st2-skin', kit.el('st-fill', b));
        input.tapTarget(b, { onTap: (p) => tap(i, p) });
        return b;
      });
      stream = kit.el('st-art st2-stream');
      jug = kit.el('st2-jug', root, '<div class="st-fill"></div>');
      jugArt = jug.firstElementChild;
      input.tapTarget(jug, { onTap(p) { // 살랑살랑
        kit.ring(p.x, p.y, 90);
        audio.sfx('bubble', { pitch: 0.9 + Math.random() * 0.3, gain: 0.7 });
        kit.anim(jugArt, [0, -9, 8, -5, 3, 0].map((r) => ({ transform: `rotate(${r}deg)` })), { duration: 620 });
      } });
      this.resize();
      els.forEach((b, i) => kit.anim(b.firstElementChild, [{ transform: 'translateY(30%) scale(.6)' }, { transform: 'scale(1.05)', offset: 0.6 }, { transform: 'none' }], { duration: 380, delay: i * 90, fill: 'backwards', fade: true }));
    },
    resize() {
      els.forEach((b, i) => { kit.box(b, ctx.rects.tray[i]); drawCup(i); });
      kit.box(jug, jugBox()); kit.box(bear, bearBox()); drawJug();
      if (at >= 0) aim(at);
      roomFor(ctx, 'topping', () => Math.min(ctx.rects.pizza.y + ctx.rects.pizza.h * 0.8, ctx.rects.tray[0].y + ctx.rects.tray[0].h * 0.55));
      kit.stopHand(); kit.hidePaw();
    },
    demo() { const i = cups.next(); if (over || i < 0) return; const c = ctx.rects.tray[i]; kit.hand(c.x + c.w * 0.5, c.y + c.h * 0.5); },
    stopDemo() { kit.stopHand(); },
    assist() {
      const i = cups.next();
      if (over || i < 0) return;
      const c = ctx.rects.tray[i], p = { x: c.x + c.w / 2, y: c.y + c.h * 0.5 };
      kit.stopHand();
      kit.paw(p.x, p.y, () => tap(i, p, 'bear'));
    },
    progress: () => cups.steps,
    pause(on) { kit.pause(on); },
    unmount() { kit.clear(); },
  };
}
