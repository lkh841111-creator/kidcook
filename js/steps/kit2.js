// 2차 단계(pick wash knead mix blend pour candle)가 함께 쓰는 연출 도구와 자리 계산.
import { centerOf } from './dishView.js';

export const NAMES = { tomato: '토마토', mushroom: '버섯', paprika: '파프리카', corn: '옥수수', broccoli: '브로콜리', strawberry: '딸기', banana: '바나나', orange: '오렌지', kiwi: '키위', blueberry: '블루베리', egg: '달걀', milk: '우유', flour: '밀가루' };
const DOTS = {
  tomato: ['#F58A6B', '#E8412E'], mushroom: ['#FFF0D6', '#DDB08A'], paprika: ['#A9DB79', '#5BA552'], corn: ['#FFD54A', '#FFE9A6'], broccoli: ['#8CC66B', '#4F9A4A'],
  strawberry: ['#F0566B', '#FFB0BC'], banana: ['#FFDF70', '#FFF3BE'], orange: ['#FF9F2E', '#FFD08A'], kiwi: ['#A9D65A', '#E6F5B8'], blueberry: ['#6B62C9', '#B5AEF0'],
  egg: ['#FFFDF8', '#FFCB3D'], milk: ['#FFFDF8', '#DCEBF5'], flour: ['#FFFDF8', '#F1E3CC'],
};
export const dotsOf = (id) => DOTS[id] ?? ['#FFD54A', '#FFFDF8'];
export const NOTES = [1, 1.125, 1.25, 1.5, 1.667, 2];   // 도레미솔라도
export const note = (n) => NOTES[Math.max(0, Math.min(NOTES.length - 1, n))];
export const GOLD = ['#FFD54A', '#FFFDF8', '#F4B52E'];
const PAPER = ['#EA5A3F', '#FFD54A', '#5BA552', '#6B9AD0', '#F3AFA8', '#8386B0'];

// ---------- 계산(화면 없음) ----------
/** 포물선. 끝점이 0,0 이고 (dx,dy) 에서 출발해 h 만큼 솟는다. k0→k1 크기, spin 도 */
export function arcPoints(dx, dy, h, { n = 10, k0 = 1, k1 = 1, spin = 0 } = {}) {
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n, u = 1 - t;
    return { t, x: dx * u, y: dy * u - 4 * h * t * u, k: k0 + (k1 - k0) * t, r: -spin * u };
  });
}
export const arcFrames = (...a) => arcPoints(...a).map((p) => ({ transform: `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) rotate(${p.r.toFixed(0)}deg) scale(${p.k.toFixed(3)})`, offset: p.t }));
/** 가운데 큰 물건(d) 옆에 남는 자리. 세로는 아래, 가로는 오른쪽. 너무 좁으면 null */
export function spareRect(W, H, d) {
  if (H > W) { const y = d.y + d.h + 12, h = H - 14 - y; return h >= 48 ? { x: 16, y, w: W - 32, h } : null; }
  const x = d.x + d.w + 12, w = W - 16 - x;
  return w >= 64 ? { x, y: 16, w, h: H - 32 } : null;
}
/** 자리를 긴 쪽으로 n 칸 나눈 정사각 칸 */
export function slots(r, n, cap = 170) {
  const wide = r.w >= r.h, s = Math.min(cap, wide ? r.h : r.w, (wide ? r.w : r.h) / n), gap = Math.min(s * 1.25, (wide ? r.w : r.h) / n);
  return Array.from({ length: n }, (_, i) => {
    const o = (i - (n - 1) / 2) * gap;
    return { x: r.x + (r.w - s) / 2 + (wide ? o : 0), y: r.y + (r.h - s) / 2 + (wide ? 0 : o), w: s, h: s };
  });
}
/** 두 색 사이 */
export function lerpColor(a, b, t) {
  const v = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), p = v(a), q = v(b);
  return '#' + p.map((x, i) => Math.round(x + (q[i] - x) * t).toString(16).padStart(2, '0')).join('').toUpperCase();
}
/** 가까운 것부터의 번호 */
export const byDistance = (list, p) => list.map((c, i) => [Math.hypot(c.x - p.x, c.y - p.y), i]).sort((a, b) => a[0] - b[0]).map((v) => v[1]);

// ---------- 연출 ----------
const star = '<path d="M0,-46 C5,-14 14,-5 46,0 C14,5 5,14 0,46 C-5,14 -14,5 -46,0 C-14,-5 -5,-14 0,-46 Z" fill="#FFFDF8" stroke="#F4B52E" stroke-width="7"/>';
/** createKit 위에 얹는 도구들 */
export function extend(ctx, kit, root) {
  const { art, clock } = ctx;
  // 곰이 팔을 뻗어 돕는 동안 서 있던 곰은 비켜 준다(곰이 둘로 보이지 않게)
  const { paw, hidePaw } = kit;
  let back = null;
  kit.paw = (...a) => { paw(...a); back?.(); root.classList.add('is-helping'); back = clock.after(1120, () => root.classList.remove('is-helping')); };
  kit.hidePaw = () => { hidePaw(); back?.(); back = null; root.classList.remove('is-helping'); };
  const fx = {
    /** html 을 from 에서 to 로(가운데 좌표) 던진다. 도착하면 land. 도는 중에도 진행은 시계가 센다 */
    toss(html, from, to, { ms = 480, size = 100, k0 = 1, k1 = 1, h = 90, spin = 0, land, cls = '', delay = 0 } = {}) {
      const el = kit.el('st2-toss ' + cls, root, html);
      kit.box(el, { x: to.x - size / 2, y: to.y - size / 2, w: size, h: size });
      kit.anim(el, arcFrames(from.x - to.x, from.y - to.y, h, { k0, k1, spin }), { duration: ms, delay, easing: 'linear', fill: 'both', fade: true });
      clock.after(ms + delay, () => { el.remove(); land?.(); });
      return el;
    },
    /** 반짝 별 */
    twinkle(x, y, size = 44, delay = 0) {
      const el = kit.el('st2-star', root, art.wrap(star, '-52 -52 104 104'));
      kit.box(el, { x: x - size / 2, y: y - size / 2, w: size, h: size });
      kit.anim(el, [{ transform: 'scale(0) rotate(-40deg)' }, { transform: 'scale(1.1)', offset: 0.4 }, { transform: 'scale(.9) rotate(8deg)', offset: 0.7 }, { transform: 'scale(0) rotate(30deg)' }], { duration: 720, delay, fill: 'both', fade: true });
      clock.after(740 + delay, () => el.remove());
    },
    twinkles(r, n = 6) { // 상자 둘레에 고르게
      for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + 0.5; fx.twinkle(r.x + r.w / 2 + Math.cos(a) * r.w * 0.42, r.y + r.h / 2 + Math.sin(a) * r.h * 0.42, Math.max(34, r.w * 0.12), i * 90); }
    },
    /** 색종이가 천천히 흔들리며 내려온다 */
    confetti(n = 18, x0 = 0, x1 = ctx.W) {
      if (kit.calm) return;
      for (let i = 0; i < n && root.querySelectorAll('.st2-paper').length < 44; i++) {
        const el = kit.el('st2-paper'), s = 9 + Math.random() * 7, ms = 2600 + Math.random() * 1500, sway = 18 + Math.random() * 26, d = Math.random() * 700;
        Object.assign(el.style, { left: x0 + Math.random() * (x1 - x0) + 'px', top: '-20px', width: s + 'px', height: s * (i % 3 ? 1.5 : 1) + 'px', background: PAPER[i % PAPER.length], borderRadius: i % 3 ? '3px' : '50%' });
        const H = ctx.H + 50, r = Math.random() * 180;
        kit.anim(el, [0, 0.25, 0.5, 0.75, 1].map((t, j) => ({ transform: `translate(${j % 2 ? sway : -sway * (j ? 1 : 0)}px,${(H * t).toFixed(0)}px) rotate(${(r + t * 320).toFixed(0)}deg)` })), { duration: ms, delay: d, easing: 'ease-in-out', fill: 'both' });
        clock.after(ms + d + 20, () => el.remove());
      }
    },
    /** 물결처럼 떠오르는 작은 그림(거품, 연기) */
    rise(html, x, y, size, { ms = 1500, up = 90, sway = 10, k = 1.15, cls = '' } = {}) {
      const el = kit.el('st2-rise ' + cls, root, html);
      kit.box(el, { x: x - size / 2, y: y - size / 2, w: size, h: size });
      kit.anim(el, [{ transform: 'scale(.3)', opacity: 0 }, { transform: `translate(${sway}px,${-up * 0.35}px) scale(1)`, opacity: 1, offset: 0.3 }, { transform: `translate(${-sway}px,${-up * 0.7}px) scale(${k})`, opacity: 0.8, offset: 0.7 }, { transform: `translate(0,${-up}px) scale(${k * 1.1})`, opacity: 0 }], { duration: ms, fill: 'both' });
      clock.after(kit.calm ? 300 : ms, () => el.remove());
    },
    /** 손 하나로 문지르기: 지나간 길이가 step 을 넘고 ms 가 지나면 hit */
    scrub(hit, { step = 46, ms = 240, move } = {}) {
      let at = null, path = 0, last = 0;
      return {
        onDown: (p) => { at = p; path = 0; last = clock.now(); hit(p); },
        onMove: (p) => {
          if (!at) return;
          const d = Math.hypot(p.x - at.x, p.y - at.y);
          move?.(p, at, d); path += d; at = p;
          if (path >= step && clock.now() - last >= ms) { path = 0; last = clock.now(); hit(p, 'child', true); }
        },
        onUp: () => { at = null; },
        onTap: (p) => hit(p),
      };
    },
  };
  return fx;
}

/** 가운데 둥근 물건 뒤에서 내다보는(세로) / 왼쪽에 서 있는(가로) 곰 */
/** cut: 세로에서 이 높이(px) 아래의 몸은 조리대 뒤로 감춘다 / stand: 세로에서 이 높이에 발을 두고 온몸으로 선다 */
export function createBear(ctx, kit, root, { pose = 'idle', paws = true, cut, stand } = {}) {
  const { art, clock } = ctx;
  let el = null, kind = '', ex = 'happy', swayOff = null, last = -1e9;
  const draw = () => {
    if (!el) return;
    el.firstElementChild.innerHTML = art.wrap(kind === 'bust' ? art.bust('bear', ex) : art.bear(ex, pose), kind === 'bust' ? art.VB.bust : art.VB.bearSlim, { cls: swayOff ? 'an-dance' : 'an-breathe' });
  };
  const me = {
    get el() { return el; },
    get kind() { return kind; },
    place() {
      const d = ctx.rects.dough, f = ctx.rects.bearface, k = f ? 'face' : ctx.H > ctx.W ? (stand ? 'stand' : 'bust') : '';
      if (k !== kind) {
        el?.remove(); root.querySelector('.st-paws')?.remove(); el = null; kind = k;
        if (k) { el = kit.el('st-art st-bear', root, '<div></div>'); root.prepend(el); draw(); }
        if (k === 'bust' && paws) kit.el('st-art st-paws', root, art.wrap([-1, 1].map((s) => art.G(art.paw('bear', 1.33), s * 93, 107)).join(''), art.VB.bust));
      }
      if (kind === 'face') {
        const w = Math.min(f.w, ((ctx.H - 32) * 260) / 404), h = (w * 404) / 260;
        kit.box(el, { x: f.x + (f.w - w) / 2, y: Math.max(16, f.y + f.h / 2 - h * 0.48), w, h });
      } else if (kind === 'stand') {
        const y = stand(), h = Math.min((y - 8) * 0.95, ctx.W), w = (h * 260) / 404;
        kit.box(el, { x: d.x + d.w / 2 - w / 2, y: y - h, w, h });
        el.style.clipPath = cut ? `inset(-200px -200px ${Math.max(0, y - cut())}px -200px)` : '';
      } else if (kind === 'bust') {
        const s = Math.min((d.y + d.h * 0.03 - 2) / 335, (d.w * 0.95) / 330), r = { x: d.x + d.w / 2 - 130 * s, y: d.y + d.h * 0.03 - 286 * s, w: 260 * s, h: 365 * s };
        kit.box(el, r);
        const p = root.querySelector('.st-paws');
        if (p) kit.box(p, r);
      }
    },
    look(v, ms) { if (v !== ex) { ex = v; draw(); } if (ms) clock.after(ms, () => { if (ex === v) me.look('happy'); }); },
    hop(k = 0.5) { const t = clock.now(); if (!el || t - last < 380) return; last = t; kit.hop(el.firstElementChild, k); },
    /** ms 동안 흔들흔들. 다시 부르면 이어진다 */
    sway(ms) { const on = !!swayOff; swayOff?.(); swayOff = clock.after(ms, () => { swayOff = null; draw(); }); if (!on) draw(); },
    pose(v) { pose = v; draw(); },
  };
  return me;
}

/** 아래 가장자리에서 고개를 내밀고 구경하는 손님들(장식). 남는 자리가 넉넉하면 둘 */
export function createPals(ctx, kit, root) {
  const { art, audio, input } = ctx, guests = ctx.recipe?.steps?.find((s) => s.type === 'serve')?.guests ?? ['rabbit', 'cat'];
  const kinds = guests.filter((g) => g !== 'bear').slice(0, 2);
  const els = kinds.map((k, i) => {
    const el = kit.el('st2-pals', root, `<div class="st-fill"><div class="st-fill">${art.wrap(art.bust(k, 'happy'), art.VB.bust, { cls: 'an-breathe' })}</div></div>`);
    input.tapTarget(el, { onTap(p) { audio.sfx('giggle', { pitch: 0.9 + i * 0.25, gain: 0.7 }); kit.ring(p.x, p.y, 70); kit.hop(el.firstElementChild, 0.5); } });
    return el;
  });
  let up = false;
  return {
    place() {
      const r = spareRect(ctx.W, ctx.H, ctx.rects.dough), tall = ctx.H > ctx.W;
      const n = tall ? 2 : 1, s = r ? Math.min(tall ? r.h / 262 : 1.1, r.w / n / 250) : 0;
      els.forEach((el, i) => {
        el.hidden = !r || i >= n;
        if (r) kit.box(el, { x: r.x + (r.w * (i + 0.5)) / n - 130 * s, y: ctx.H - 278 * s, w: 260 * s, h: 365 * s });
      });
    },
    show() {
      if (up) return;
      up = true;
      els.forEach((el, i) => { el.classList.add('is-up'); kit.anim(el.firstElementChild, [{ transform: 'translateY(75%)' }, { transform: 'translateY(-5%)', offset: 0.7 }, { transform: 'none' }], { duration: 480, delay: i * 140, fill: 'backwards', fade: true }); });
    },
    hop(k = 0.5) { if (up) for (const el of els) kit.hop(el.firstElementChild.firstElementChild, k); },
  };
}

/** 끝: 더 세지 않고, 마무리 말을 한 뒤 넘어간다 */
export function endStep(ctx, config, ms = 1300) {
  if (config.voice?.done) ctx.audio.voice(config.voice.done);
  ctx.clock.after(ms, () => ctx.done());
}
export const roomFor = (ctx, scene, at) => ctx.setBackground((w, h, safe) => ctx.art.room(w, h, { weather: ctx.weather, scene, counterY: at === undefined ? undefined : Math.min(h - 20, Math.round((safe?.t ?? 0) + at())) }));
export const mid = centerOf;
