// ① 준비: 도마를 톡톡 하면 재료가 스스로 갈라져 그릇에 담긴다. 칼은 나오지 않는다.
import { bowlPiles } from '../art/scene.js';
import { createKit, centerOf } from './dishView.js';
import { dotsOf, NAMES, note } from './kit2.js';

const RUB_MS = 300;    // 문지르기는 0.3초마다 톡 1회
const LOOK_MS = 240;   // 다 갈라진 모습을 보여 주는 시간
const FLY_MS = 340;    // 그릇까지 날아가는 시간
const GAP_MS = 180;    // 앞 재료가 떠난 뒤 다음 재료가 떨어지기까지
const READY_MS = 170;  // 새 재료가 자리를 잡아 톡을 받기까지
const DONE_MS = 1000;  // 마지막 톡 뒤 넘어가기까지
const JUICE = { tomato: ['#F58A6B', '#E8412E', '#FFE08A'], mushroom: ['#FFF0D6', '#DDB08A'], paprika: ['#A9DB79', '#5BA552', '#F3C04B'], corn: ['#FFD54A', '#F4B52E', '#FFF3BE'], broccoli: ['#8CC66B', '#4F9A4A', '#D5EBB8'], strawberry: ['#F0566B', '#FFB0BC', '#FFE9A6'], orange: ['#FF9F2E', '#FFD08A', '#FFF3DE'], kiwi: ['#A9D65A', '#5C8A2E', '#F3FAD8'], banana: ['#FFE680', '#FFF6D0', '#F2C23C'], blueberry: ['#6B62C9', '#B5AEF0', '#F0EEFF'] };
const juiceOf = (id) => JUICE[id] ?? dotsOf(id);

/** 톡 세기(화면 없음). tap() 은 이번 톡의 결과를 돌려준다. */
export function createCuts(items) {
  let index = 0, n = 0, total = 0;
  const max = items.reduce((s, i) => s + i.taps, 0);
  return {
    max,
    get total() { return total; },
    get index() { return index; },
    get item() { return items[index] ?? null; },
    get over() { return index >= items.length; },
    get state() { return this.over ? 3 : Math.ceil((3 * n) / items[index].taps); },
    tap() {
      if (this.over) return null;
      const item = items[index];
      n++; total++;
      const cut = Math.ceil((3 * n) / item.taps), last = n >= item.taps;
      if (last) { index++; n = 0; }
      return { item, cut, nth: last ? item.taps : n, last, over: index >= items.length };
    },
  };
}
/** 그릇 안 재료 자리. k: 재료 그림 크기, rot: 기울기 */
export function bowlSlot(r, i) {
  const { pos, k } = bowlPiles(r.w, r.h), [x, y, rot] = pos[i] ?? pos[1];
  return { x: r.x + x, y: r.y + y, k, rot };
}

export function create(ctx, config) {
  const { art, audio, clock, input } = ctx;
  const cuts = createCuts(config.items), filled = [];
  let kit, root, boardEl, boardArt, bowlEl, food = null, openAt = 0, lastRub = 0, rubFrom = null, finished = false, early = null;

  const spot = () => { // 재료 자리: 도마 손잡이를 피해 조금 아래
    const b = ctx.rects.board, s = Math.min(b.w - 8, b.h - 34, 640);
    return { x: b.x + (b.w - s) / 2, y: b.y + (b.h - s) / 2 + Math.min(14, (b.h - s) / 2 - 8), w: s, h: s };
  };
  const draw = (id, state) => art.wrap(art.prep(id, state), art.VB.prep);
  const drawBoard = () => { const { w, h } = ctx.rects.board; boardArt.innerHTML = art.wrap(art.board(w, h), `0 0 ${w} ${h}`); };
  const drawBowl = () => { const { w, h } = ctx.rects.bowl; bowlEl.innerHTML = art.wrap(art.bowl(w, h, filled, { items: config.items }), `0 0 ${w} ${h}`); };
  const background = () => ctx.setBackground((w, h) => art.room(w, h, { weather: ctx.weather, scene: 'prep' }));

  function bring() { // 다음 재료가 위에서 통 떨어진다
    const id = cuts.item.id;
    food = kit.el('st-food', root, `<div>${draw(id, 0)}</div>`);
    food.dataset.food = id;
    boardEl.setAttribute('aria-label', `${NAMES[id] ?? '재료'} 톡톡 누르기`);
    kit.box(food, spot());
    kit.anim(food, [{ transform: 'translateY(-46%) scale(.7)', opacity: 0 }, { transform: 'translateY(0) scale(1.05,.93)', opacity: 1, offset: 0.55 }, { transform: 'translateY(-4%) scale(.98,1.03)', offset: 0.78 }, { transform: 'none', opacity: 1 }], { duration: 380, fade: true });
    openAt = clock.now() + READY_MS;
    root.dataset.state = id;
    // 재료가 없던 사이의 톡은 새 재료가 받는다
    clock.after(READY_MS, () => { const e = early; early = null; openAt = 0; if (e) hit(...e); });
  }

  function hit(p, by = 'child') {
    if (finished) { nudge(p); return; }
    if (clock.now() < openAt) { if (early === null && !(food && openAt === Infinity)) early = [p, by]; nudge(p); return; }
    const r = cuts.tap();
    if (!r) return;
    const { id, sfx } = r.item, me = food;
    audio.sfx(sfx, { pitch: 0.92 * note(r.nth - 1) * (1 + (cuts.total % 3) * 0.02) }); // 톡마다 한 음씩 올라간다
    if (r.last) audio.sfx('pop', { gain: 0.5, pitch: 1.3 });
    const skin = me.firstElementChild;
    skin.innerHTML = draw(id, r.cut);
    kit.once(skin, 'an-split');
    kit.squash(me);
    const s = spot(), c = p ?? centerOf(s);
    kit.ring(c.x, c.y, 100);
    bits(c, id, s.w, r.last ? 8 : 4 + r.nth);
    kit.burst(c.x, c.y, juiceOf(id), { r: Math.max(56, s.w * 0.2), size: Math.max(12, s.w * 0.036) });
    if (by === 'child') ctx.hint.progress();
    if (!r.last) return;
    openAt = Infinity;
    if (r.over) finish();
    clock.after(LOOK_MS, () => { toBowl(me, id, r.over); food = null; if (!r.over) clock.after(GAP_MS, bring); });
  }
  // 작은 조각이 포물선으로 튀어 도마에 통 떨어진다(장식)
  function bits(c, id, w, n) {
    if (kit.calm) return;
    const colors = juiceOf(id);
    for (let i = 0; i < n && root.querySelectorAll('.st-bit').length < 24; i++) {
      const el = kit.el('st-bit'), z = Math.max(16, w * 0.058) * (0.7 + Math.random() * 0.7), side = i % 2 ? 1 : -1;
      const dx = side * w * (0.16 + Math.random() * 0.34), dy = w * (0.02 + Math.random() * 0.24), up = w * (0.16 + Math.random() * 0.2), turn = side * (160 + Math.random() * 260);
      Object.assign(el.style, { left: c.x - z / 2 + 'px', top: c.y - z / 2 + 'px', width: z + 'px', height: z * 0.8 + 'px', background: colors[i % colors.length] });
      const at = (t, hop = 0) => `translate(${(dx * t).toFixed(1)}px,${(dy * t - 4 * up * t * (1 - t) - hop).toFixed(1)}px) rotate(${(turn * t).toFixed(0)}deg)`;
      kit.anim(el, [
        ...[0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => ({ transform: at(t), opacity: 1, offset: t * 0.62 })),
        { transform: at(1, z * 0.7), opacity: 1, offset: 0.72 }, { transform: at(1), opacity: 1, offset: 0.82 }, { transform: at(1) + ' scale(.4)', opacity: 0 },
      ], { duration: 760 + Math.random() * 160, easing: 'linear', onEnd: () => el.remove() });
    }
  }
  // 세지 않는 톡에도 바로 대답한다
  function nudge(p) {
    audio.sfx('tap', { gain: 0.5 });
    if (p) kit.ring(p.x, p.y, 80);
    kit.squash(finished ? bowlEl : food ?? boardArt);
  }

  function toBowl(el, id, last) {
    const s = spot(), at = bowlSlot(ctx.rects.bowl, filled.length), c = centerOf(s);
    const dx = at.x - c.x, dy = at.y - c.y, k = (at.k * 340) / s.w;
    audio.sfx('whoosh', { gain: 0.6 });
    el.classList.add('is-flying');
    kit.anim(el, [
      { transform: 'none' },
      { transform: `translate(${dx * 0.3}px,${dy * 0.3 - 50}px) scale(.7) rotate(6deg)`, offset: 0.4 },
      { transform: `translate(${dx}px,${dy}px) scale(${k}) rotate(${at.rot}deg)` },
    ], { duration: FLY_MS, easing: 'cubic-bezier(.5,.1,.7,1)', keep: true });
    clock.after(FLY_MS, () => {
      el.remove();
      filled.push(id);
      drawBowl();
      kit.squash(bowlEl);
      audio.sfx('pop', { pitch: 0.9 + filled.length * 0.12 });
      const t = bowlSlot(ctx.rects.bowl, filled.length - 1);
      kit.burst(t.x, t.y, ['#FFD54A', '#FFFDF8', '#F4B52E'], { n: last ? 12 : 7, r: last ? 110 : 60 });
      if (last) { kit.hop(bowlEl, 1.4); audio.sfx('greet', { gain: 0.7 }); }
    });
  }
  function finish() {
    finished = true;
    root.dataset.state = 'done';
    ctx.hint.pause(true);
    kit.stopHand();
    audio.voice(config.voice?.done);
    clock.after(DONE_MS, () => ctx.done());
  }

  return {
    mount(r) {
      root = r;
      root.classList.add('st', 'st-prep');
      root.dataset.screen = config.id;
      kit = createKit(ctx, root);
      background();
      boardEl = kit.button('board', '재료 톡톡 누르기');
      boardArt = kit.el('st-fill', boardEl);
      bowlEl = kit.el('st-art');
      input.rubTarget(boardEl, {
        onDown: (p) => { rubFrom = p; lastRub = clock.now(); hit(p); },
        onMove: (p) => {
          const t = clock.now();
          if (!rubFrom || Math.hypot(p.x - rubFrom.x, p.y - rubFrom.y) < 14 || t - lastRub < RUB_MS) return;
          rubFrom = p; lastRub = t; hit(p);
        },
        onUp: () => { rubFrom = null; },
        onTap: (p) => hit(p),
      });
      this.resize();
      bring();
    },
    resize() {
      kit.box(boardEl, ctx.rects.board);
      kit.box(bowlEl, ctx.rects.bowl);
      drawBoard(); drawBowl(); background();
      for (const f of root.querySelectorAll('.st-food')) kit.box(f, spot());
      kit.stopHand(); kit.hidePaw();
    },
    demo() { if (finished) return; const s = spot(); kit.hand(s.x + s.w * 0.56, s.y + s.h * 0.56); },
    stopDemo() { kit.stopHand(); },
    assist() {
      if (finished) return;
      // 세로는 오른쪽, 가로는 왼쪽 빈자리에서 재료의 가까운 쪽을 톡
      const s = spot(), tall = ctx.H > ctx.W, p = { x: s.x + s.w * (tall ? 0.76 : 0.22), y: s.y + s.h * 0.56 };
      kit.stopHand();
      kit.paw(p.x, p.y, () => hit(p, 'bear'), { from: tall ? 'right' : 'left' });
    },
    progress: () => cuts.total,
    pause(on) { kit.pause(on); },
    unmount() { kit.clear(); },
  };
}
