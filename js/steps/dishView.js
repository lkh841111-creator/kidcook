// 요리 그림(③④⑤ 공용)과 단계들이 함께 쓰는 작은 연출 도구.
// 좌표계: 요리 중심 0,0, 반지름 200. 층 자료의 위치는 -1~1 비율(부록 9.2).
import * as art from '../art/index.js';

export const TOP_SIZE = 0.72;   // 피자 위 토핑 크기(그림 원본 기준)
const { G } = art;

/** 요리 그림 문자열. baked 를 안 주면 dish.stage 를 따른다. upTo: 이 단계 id 의 층까지만 */
export function renderDish(dish, { baked = dish.stage === 'baked', upTo } = {}) {
  const cake = dish.base === 'cake';
  let out = cake ? art.cakeBase({ baked }) : art.dough({ baked });
  for (const layer of dish.layers) {
    if (layer.kind === 'fill') {
      if (layer.coverage >= 1) out += cake ? art.creamFull({ color: layer.color, shine: layer.shine }) + piping(layer.color, layer.shine) : art.sauceFull({ baked, color: baked ? layer.bakedColor : layer.color });
    } else if (layer.kind === 'items') {
      for (const t of sortItems(layer.items, baked && !cake)) out += itemSvg(t, baked && !cake);
    }
    if (upTo && layer.step === upTo) break;
  }
  return out;
}
// 케이크 둘레에 짜 올린 크림. 피자 테두리와 한눈에 구별된다
const piping = (color, shine = '#FFFFFF') => Array.from({ length: 18 }, (_, i) => {
  const a = (i / 18) * Math.PI * 2, x = (Math.cos(a) * 172).toFixed(1), y = (Math.sin(a) * 172).toFixed(1);
  return `<circle cx="${x}" cy="${y}" r="29" fill="${color}" stroke="${art.INK}" stroke-width="6"/><path d="M${x - 11},${y - 5} q9,-13 21,-5" fill="none" stroke="${shine}" stroke-width="6" stroke-linecap="round"/>`;
}).join('');
// 녹은 치즈는 퍼지므로 버섯·파프리카 아래에 깐다
export const sortItems = (items, baked) => baked
  ? [...items.filter((t) => t.id === 'cheese'), ...items.filter((t) => t.id !== 'cheese')] : items;
const itemSvg = (t, baked) => G(art.topping(t.id, { baked }), t.x * 200, t.y * 200, TOP_SIZE, t.rot ?? 0);

/** 층 넣기. 같은 단계의 층이 이미 있으면 바꾼다. */
export function setLayer(dish, layer) {
  const i = dish.layers.findIndex((l) => l.step === layer.step);
  if (i >= 0) dish.layers[i] = layer; else dish.layers.push(layer);
  return layer;
}
/** 요리에 올라간 물건 전부 */
export const dishItems = (dish) => dish.layers.flatMap((l) => (l.kind === 'items' ? l.items : []));

// ---------- 이미지 한 장으로 굳히기 ----------
// 마지막 요리 하나만 기억한다. 실패하면 null 이고, 부르는 쪽은 SVG 를 그대로 쓴다.
let shots = { dish: null, map: new Map() };
export function dishImage(dish, { baked = false, px = 800 } = {}) {
  if (shots.dish !== dish) {
    for (const s of shots.map.values()) { s.dead = true; if (s.url) URL.revokeObjectURL(s.url); }
    shots = { dish, map: new Map() };
  }
  const key = `${baked}|${JSON.stringify(dish.layers)}`;
  let s = shots.map.get(key);
  if (!s) {
    s = { url: null };
    shots.map.set(key, s);
    s.job = shoot(renderDish(dish, { baked }), px).then(async (url) => {
      if (!url) return null;
      if (s.dead) { URL.revokeObjectURL(url); return null; }
      const img = new Image();
      img.src = url;
      try { await img.decode(); } catch { return null; }
      if (s.dead) return null;
      s.img = img; s.url = url;
      return url;
    }).catch(() => null);
  }
  return s;
}
async function shoot(inner, px) {
  const svg = art.wrap(inner, art.VB.pizza).replace('width="100%" height="100%"', `width="${px}" height="${px}"`);
  const img = new Image();
  img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  await img.decode();
  const c = document.createElement('canvas');
  c.width = c.height = px;
  c.getContext('2d').drawImage(img, 0, 0, px, px);
  const blob = await new Promise((ok) => c.toBlob(ok));
  c.width = c.height = 0;
  return blob ? URL.createObjectURL(blob) : null;
}
/** 준비된 이미지가 있으면 <image>, 없으면 SVG 그대로 */
export function dishInner(dish, { baked } = {}) {
  const { url } = dishImage(dish, { baked });
  return url ? `<image href="${url}" x="-206" y="-206" width="412" height="412"/>` : renderDish(dish, { baked });
}

/** 요리 그림을 요소 안에 넣어 둔다. SVG 로 먼저 보이고, 굳힌 이미지가 다 풀리면 <img> 로 바꾼다.
 *  넣은 뒤에는 요소를 옮기거나 보이기만 하므로 다시 풀리며 깜빡일 일이 없다. */
export function dishPic(el, dish, { baked = false } = {}) {
  el.innerHTML = art.wrap(renderDish(dish, { baked }), art.VB.pizza).replace('<svg ', '<svg preserveAspectRatio="none" ');
  dishImage(dish, { baked }).job?.then(async (url) => {
    if (!url) return;
    const img = new Image();
    img.decoding = 'sync'; img.alt = ''; img.draggable = false;
    img.src = url;
    await img.decode();
    el.replaceChildren(img);
  }).catch(() => { /* SVG 를 그대로 쓴다 */ });
  return el;
}
/** ④ 에서 곰이 든 피자의 자리(가운데와 반지름, px). 세로 창은 머리 위, 가로 창은 배 앞 */
export const HOLD = { up: -168, front: 146, rx: 124, ry: 72 };
export function heldAt(bear, up) {
  const m = bear.w / 404;
  return { x: bear.x + 202 * m, y: bear.y + (180 + (up ? HOLD.up : HOLD.front)) * m, rx: HOLD.rx * m, ry: HOLD.ry * m };
}

// ---------- 연출 도구 ----------
export const easeOut = (t) => 1 - (1 - t) ** 3;
export const centerOf = (r) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/** 단계 하나가 쓰는 도구 묶음. 움직임은 장식일 뿐이고, 진행은 언제나 ctx.clock 으로 센다. */
export function createKit(ctx, root) {
  const live = new Set();
  const calm = !!ctx.reducedMotion;
  let paused = false, handOff = null, pawEl = null, dots = 0;

  // 빈 곳을 눌러도 손끝에 작은 고리로 대답한다(진전으로 세지 않는다)
  root.addEventListener('pointerdown', (e) => {
    if (e.target !== root || paused) return;
    const r = root.getBoundingClientRect(), p = { x: e.clientX - r.left, y: e.clientY - r.top };
    if (kit.quiet?.(p)) return;
    kit.ring(p.x, p.y, 64);
    ctx.audio.sfx('tap', { gain: 0.3 });
  }, { passive: true });

  const kit = {
    calm,
    el(cls, parent = root, html = '', tag = 'div') {
      const n = document.createElement(tag);
      n.className = cls;
      if (html) n.innerHTML = html;
      parent.append(n);
      return n;
    },
    button(name, label, parent = root) {
      const b = kit.el('hit', parent, '', 'button');
      b.type = 'button';
      b.dataset.hit = name;
      b.setAttribute('aria-label', label);
      return b;
    },
    box(el, r) { Object.assign(el.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' }); },
    /** 움직임. 멈춤을 따르고, 동작 줄이기에서는 짧은 나타남으로 바뀐다. */
    anim(el, frames, opt = {}) {
      if (calm) {
        if (opt.keep || !opt.fade) return null;
        frames = [{ opacity: 0.2 }, { opacity: 1 }]; opt = { duration: 180 };
      }
      const { keep, fade, onEnd, ...o } = opt;
      const a = el.animate(frames, { duration: 300, easing: 'ease-out', fill: keep ? 'forwards' : 'none', ...o });
      live.add(a);
      const end = () => { live.delete(a); };
      a.onfinish = () => { end(); onEnd?.(); };
      a.oncancel = end;
      if (paused) a.pause();
      return a;
    },
    /** art.css 의 한 번짜리 움직임을 처음부터 다시 */
    once(el, cls) { if (!el) return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); },
    hop(el, k = 1) {
      kit.anim(el, [{ transform: 'none' }, { transform: `translateY(${-9 * k}%) scale(.96,1.05)`, offset: 0.3 }, { transform: 'scale(1.06,.93)', offset: 0.6 }, { transform: 'none' }], { duration: 380 });
    },
    squash(el) {
      kit.anim(el, [{ transform: 'none' }, { transform: 'scale(1.07,.9)', offset: 0.3 }, { transform: 'scale(.97,1.04)', offset: 0.65 }, { transform: 'none' }], { duration: 300 });
    },
    /** 작은 방울이 톡 튄다 */
    burst(x, y, colors, { n = 7, r = 60, size = 12, up = 14 } = {}) {
      if (calm) return;
      const turn = Math.random() * 6.3;
      for (let i = 0; i < n && dots < 50; i++) {
        const d = kit.el('fx-dot');
        const a = turn + (i / n) * 6.283, l = r * (0.65 + Math.random() * 0.5), s = size * (0.6 + Math.random() * 0.7);
        Object.assign(d.style, { left: x - s / 2 + 'px', top: y - s / 2 + 'px', width: s + 'px', height: s + 'px', background: colors[i % colors.length] });
        dots++;
        const dx = Math.cos(a) * l, dy = Math.sin(a) * l;
        const gone = () => { dots--; d.remove(); };
        kit.anim(d, [
          { transform: 'scale(.4)', opacity: 1 },
          { transform: `translate(${dx * 0.8}px,${dy * 0.8 - up}px) scale(1.1)`, opacity: 1, offset: 0.5 },
          { transform: `translate(${dx}px,${dy + up}px) scale(.3)`, opacity: 0 },
        ], { duration: 460 + Math.random() * 160, onEnd: gone });
      }
    },
    /** 손끝에서 퍼지는 고리 */
    ring(x, y, size = 90) {
      const d = kit.el('fx-ring');
      kit.box(d, { x: x - size / 2, y: y - size / 2, w: size, h: size });
      if (calm) { ctx.clock.after(160, () => d.remove()); return; }
      kit.anim(d, [{ transform: 'scale(.3)', opacity: 0.9 }, { transform: 'scale(1)', opacity: 0 }], { duration: 340, onEnd: () => d.remove() });
    },
    /** 손 시범: 손가락 끝이 x,y 를 톡톡. */
    hand(x, y, { ms = 2300 } = {}) {
      kit.stopHand();
      const w = Math.max(72, Math.min(150, Math.min(ctx.W, ctx.H) * 0.24)), h = (w * 285) / 160;
      // 소매가 화면 밖으로 잘리면 그만큼 위로(가리키는 물건을 벗어나지 않게 조금만)
      y -= Math.min(h * 0.3, Math.max(0, y + (h * 222) / 285 - ctx.H));
      x -= Math.min(w * 0.3, Math.max(0, x + (w * 90) / 160 - ctx.W));
      const d = kit.el('fx-hand an-tap', root, art.wrap(art.tapRings() + G(art.hand(), 0, 0, 1, -8), art.VB.handTap));
      kit.box(d, { x: x - (w * 65) / 160, y: y - (h * 60) / 285, w, h });
      const drop = ctx.clock.after(ms, () => kit.stopHand());
      handOff = () => { drop(); d.classList.add('is-off'); ctx.clock.after(180, () => d.remove()); };
    },
    stopHand() { const f = handOff; handOff = null; f?.(); },
    /** 곰이 가장자리에서 얼굴을 내밀고 팔을 뻗어 x,y 를 톡 한 뒤 돌아간다. from: left|right|bottom, onTouch 는 닿는 순간 */
    paw(x, y, onTouch, { from = x < ctx.W / 2 ? 'left' : 'right', hold = 420, bob = false } = {}) {
      kit.hidePaw();
      const { W, H } = ctx, s = Math.max(0.46, Math.min(1.2, (Math.min(W, H) / 400) * 0.56));
      const side = from === 'left' ? -1 : from === 'right' ? 1 : x < W / 2 ? -1 : 1, up = from === 'bottom';
      // 어깨(화면 밖)와 얼굴 자리. 팔은 얼굴 아래(아래에서 올 때는 옆)로 나온다
      const S = up ? { x: x - side * 26 * s, y: H + 40 * s } : { x: side < 0 ? -40 * s : W + 40 * s, y: y + 62 * s };
      const far = side < 0 ? x : W - x, k = up ? s * 0.8 : s; // k: 얼굴 크기. 닿을 곳이 가까우면 앞발이 얼굴을 가리지 않게 얼굴을 올린다
      const F = up ? { x: side < 0 ? Math.max(60 * k, x - 150 * s) : Math.min(W - 60 * k, x + 150 * s), y: H - 44 * k } : { x: side < 0 ? 56 * s : W - 56 * s, y: Math.max(178 * s, y - (far < 190 * s ? 128 : 72) * s) };
      const len = Math.hypot(S.x - x, S.y - y) / s, turn = (Math.atan2(x - S.x, S.y - y) * 180) / Math.PI, cuff = Math.min(92, len * 0.55);
      const line = (d, c, w, cap = 'butt') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="${cap}"/>`;
      const arm = line(`M0,26 V${cuff + 8}`, art.INK, 66) + line(`M0,26 V${cuff + 8}`, art.FUR.bear, 51)
        + line(`M0,${cuff + 8} V${len.toFixed(0)}`, art.INK, 86) + line(`M0,${cuff + 8} V${len.toFixed(0)}`, art.C.teal, 71)
        + line(`M-32,${cuff} H32`, art.INK, 37, 'round') + line(`M-32,${cuff} H32`, art.WHITE, 22, 'round')
        + `<ellipse cx="0" cy="28" rx="42" ry="36" fill="${art.FUR.bear}" stroke="${art.INK}" stroke-width="8"/>` + line('M-14,-3 V14 M14,-3 V14', art.INK, 7, 'round');
      const d = kit.el('fx-paw'), body = kit.el('st-fill', d);
      const face = kit.el('fx-paw-face', body, art.wrap(art.head('bear', 'happy'), art.VB.head)), limb = kit.el('fx-paw-arm', body), hand = kit.el('st-fill', limb, art.wrap(arm, `-60 -12 120 ${len.toFixed(0)}`));
      kit.box(face, { x: F.x - 125 * k, y: F.y - 180 * k, w: 250 * k, h: 280 * k });
      face.style.transform = `rotate(${side * -11}deg)`;
      kit.box(limb, { x: x - 60 * s, y: y - 12 * s, w: 120 * s, h: len * s });
      Object.assign(limb.style, { transformOrigin: `50% ${12 * s}px`, transform: `rotate(${turn.toFixed(1)}deg)` });
      pawEl = d;
      const out = up ? `translateY(${Math.round(H - Math.min(y, F.y - 180 * s) + 20)}px)` : `translateX(${Math.round(side * (Math.max(far, 160 * s) + 60 * s))}px)`, IN = 420;
      kit.anim(body, [{ transform: out }, { transform: 'none' }], { duration: IN - 80, easing: 'cubic-bezier(.2,.8,.4,1)', fade: true });
      kit.anim(hand, [{ transform: 'translateY(0)' }, { transform: `translateY(${34 * s}px)`, offset: 0.75 }, { transform: 'none' }], { duration: IN });
      ctx.clock.after(IN, () => {
        onTouch?.();
        if (bob) kit.anim(hand, [{ transform: 'none' }, { transform: `translateY(${30 * s}px)` }, { transform: 'none' }], { duration: 560, iterations: Math.round(hold / 560), easing: 'ease-in-out' });
        ctx.clock.after(hold, () => {
          kit.anim(body, [{ transform: 'none' }, { transform: out }], { duration: 340, easing: 'ease-in', keep: true });
          ctx.clock.after(330, () => d.remove());
        });
      });
    },
    /** 화면이 바뀌면 옛 자리의 팔은 감춘다(하던 일은 시계가 마저 한다) */
    hidePaw() { pawEl?.remove(); pawEl = null; },
    pause(on) { paused = on; for (const a of live) { try { if (on) a.pause(); else a.play(); } catch { /* 이미 끝남 */ } } },
    clear() { for (const a of [...live]) { a.onfinish = null; a.cancel(); } live.clear(); },
  };
  return kit;
}
