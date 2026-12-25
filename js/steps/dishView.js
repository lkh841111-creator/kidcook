// 요리 그림(③④⑤ 공용)과 단계들이 함께 쓰는 작은 연출 도구.
// 좌표계: 요리 중심 0,0, 반지름 200. 층 자료의 위치는 -1~1 비율(부록 9.2).
import * as art from '../art/index.js';

export const TOP_SIZE = 0.72;   // 피자 위 토핑 크기(그림 원본 기준)
const { G } = art;

/** 요리 그림 문자열. baked 를 안 주면 dish.stage 를 따른다. upTo: 이 단계 id 의 층까지만 */
export function renderDish(dish, { baked = dish.stage === 'baked', upTo } = {}) {
  let out = art.dough({ baked });
  for (const layer of dish.layers) {
    if (layer.kind === 'fill') {
      if (layer.coverage >= 1) out += art.sauceFull({ baked, color: baked ? layer.bakedColor : layer.color });
    } else if (layer.kind === 'items') {
      for (const t of sortItems(layer.items, baked)) out += itemSvg(t, baked);
    }
    if (upTo && layer.step === upTo) break;
  }
  return out;
}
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

// ---------- 연출 도구 ----------
export const easeOut = (t) => 1 - (1 - t) ** 3;
export const centerOf = (r) => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

/** 단계 하나가 쓰는 도구 묶음. 움직임은 장식일 뿐이고, 진행은 언제나 ctx.clock 으로 센다. */
export function createKit(ctx, root) {
  const live = new Set();
  const calm = !!ctx.reducedMotion;
  let paused = false, handOff = null, dots = 0;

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
      const w = Math.max(84, Math.min(170, Math.min(ctx.W, ctx.H) * 0.3)), h = (w * 285) / 160;
      const d = kit.el('fx-hand an-tap', root, art.wrap(art.tapRings() + G(art.hand(), 0, 0, 1, -8), art.VB.handTap));
      kit.box(d, { x: x - (w * 65) / 160, y: y - (h * 60) / 285, w, h });
      const drop = ctx.clock.after(ms, () => kit.stopHand());
      handOff = () => { drop(); d.classList.add('is-off'); ctx.clock.after(180, () => d.remove()); };
    },
    stopHand() { const f = handOff; handOff = null; f?.(); },
    /** 곰의 앞발이 들어와 x,y 를 톡 하고 나간다. onTouch 는 닿는 순간 */
    paw(x, y, onTouch, { angle = 10, hold = 160, bob = false } = {}) {
      const u = Math.max(0.8, Math.min(1.5, Math.min(ctx.W, ctx.H) / 400));
      const far = Math.hypot(ctx.W, ctx.H), len = far / u;
      const arm = `M0,10 V${len.toFixed(0)}`;
      const d = kit.el('fx-paw', root, `<div>${art.wrap(
        `<path d="${arm}" fill="none" stroke="${art.INK}" stroke-width="50"/><path d="${arm}" fill="none" stroke="${art.FUR.bear}" stroke-width="37"/>` + G(art.paw('bear', 1.55), 0, 0),
        `-40 -30 80 ${len.toFixed(0)}`)}</div>`);
      kit.box(d, { x: x - 40 * u, y: y - 30 * u, w: 80 * u, h: len * u });
      d.style.transformOrigin = `50% ${30 * u}px`;
      d.style.transform = `rotate(${angle}deg)`;
      const inner = d.firstElementChild, away = Math.max(260, Math.min(far, ctx.H - y + 80));
      const IN = 340;
      kit.anim(inner, [{ transform: `translateY(${away}px)` }, { transform: 'translateY(26px)', offset: 0.75 }, { transform: 'none' }], { duration: IN, fade: true });
      ctx.clock.after(IN, () => {
        onTouch?.();
        if (bob) kit.anim(inner, [{ transform: 'none' }, { transform: 'translateY(16px)' }, { transform: 'none' }], { duration: 560, iterations: Math.round(hold / 560), easing: 'ease-in-out' });
        ctx.clock.after(hold, () => {
          kit.anim(inner, [{ transform: 'none' }, { transform: `translateY(${away}px)` }], { duration: 320, easing: 'ease-in', keep: true });
          ctx.clock.after(320, () => d.remove());
        });
      });
    },
    pause(on) { paused = on; for (const a of live) { try { if (on) a.pause(); else a.play(); } catch { /* 이미 끝남 */ } } },
    clear() { for (const a of [...live]) { a.onfinish = null; a.cancel(); } live.clear(); },
  };
  return kit;
}
