// ② 소스(피자)와 크림(케이크): 톡톡 찍거나 쓱쓱 문지른다.
// 덮인 정도는 40×40 격자로 세고, 그림은 canvas 두 장(진한 테두리, 소스)에 찍어 나간다.
import { createKit, easeOut, heldAt, setLayer } from './dishView.js';
import { lerpColor } from './kit2.js';

const R_SAUCE = 163;          // 소스 반지름(도우 반지름 200)
const VIEW = 172;             // canvas 가 맡는 반쪽 폭
const RUB_R = 36;             // 문지르는 굵기의 반
const RUB_GAIN = 0.07;        // 1초를 문질러도 이만큼 못 덮으면 빈 곳으로 흐른다
const FLOW_R = 50;            // 빈 곳으로 흘러가는 자국
const EDGE = 5;               // 진한 테두리 두께
const REST_MS = 1500, PLAY_MAX = 5000;

/** 회오리 결: 가운데에서 바깥으로 도는 점들(-1~1 반지름 비율) */
export const spiral = (turn = 0, n = 44, laps = 2.3) => Array.from({ length: n + 1 }, (_, i) => { const t = i / n, a = turn + t * laps * Math.PI * 2; return { x: Math.cos(a) * t, y: Math.sin(a) * t }; });

/** 덮임 격자(화면 없음). 좌표는 도우 중심 0,0, 반지름 200. */
export function createCoverage({ n = 40, radius = R_SAUCE } = {}) {
  const cell = (2 * radius) / n, cells = [];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    const x = -radius + (i + 0.5) * cell, y = -radius + (j + 0.5) * cell;
    if (Math.hypot(x, y) <= radius) cells.push({ x, y, on: false });
  }
  let count = 0;
  const clamp = (x, y, r) => { const d = Math.hypot(x, y); return d > r ? { x: (x / d) * r, y: (y / d) * r } : { x, y }; };
  const cov = {
    total: cells.length,
    get ratio() { return count / cells.length; },
    /** 동그란 자국. 새로 덮은 비율을 돌려준다. */
    mark(x, y, r) {
      const before = count, rr = r * r;
      for (const c of cells) if (!c.on && (c.x - x) ** 2 + (c.y - y) ** 2 <= rr) { c.on = true; count++; }
      return (count - before) / cells.length;
    },
    line(a, b, r) {
      const d = Math.hypot(b.x - a.x, b.y - a.y), k = Math.max(1, Math.ceil(d / (r * 0.5)));
      let g = 0;
      for (let i = 1; i <= k; i++) g += cov.mark(a.x + ((b.x - a.x) * i) / k, a.y + ((b.y - a.y) * i) / k, r);
      return g;
    },
    nearestEmpty(x, y) {
      let best = null, bd = Infinity;
      for (const c of cells) if (!c.on) { const d = (c.x - x) ** 2 + (c.y - y) ** 2; if (d < bd) { bd = d; best = c; } }
      return best;
    },
    /** 이미 바른 곳이어도 want 만큼은 새로 덮이게 빈 곳으로 흘려보낸다. 흘러간 자국 목록을 돌려준다. */
    flow(x, y, want, r = FLOW_R) {
      const out = [];
      let got = 0;
      for (let i = 0; i < 40 && got < want - 1e-9 && count < cells.length; i++) {
        const e = cov.nearestEmpty(x, y), d = Math.hypot(e.x - x, e.y - y) || 1;
        // 빈 곳의 가장자리가 아니라 조금 더 안쪽을 덮는다
        const p = clamp(e.x + ((e.x - x) / d) * r * 0.55, e.y + ((e.y - y) / d) * r * 0.55, radius - r * 0.35);
        let g = cov.mark(p.x, p.y, r);
        if (!g) { p.x = e.x; p.y = e.y; g = cov.mark(p.x, p.y, r); }
        got += g;
        out.push({ x: p.x, y: p.y, r });
      }
      return { gain: got, stamps: out };
    },
    /** 톡 한 번: 큰 자국 하나 + 모자라면 흘러감 */
    tap(x, y, r, minGain) {
      const p = clamp(x, y, radius - r * 0.3);
      const gain = cov.mark(p.x, p.y, r), more = gain < minGain ? cov.flow(p.x, p.y, minGain - gain) : { gain: 0, stamps: [] };
      return { gain: gain + more.gain, at: p, flows: more.stamps };
    },
    fill() { for (const c of cells) c.on = true; count = cells.length; },
  };
  return cov;
}

export function create(ctx, config) {
  const { art, audio, clock, input } = ctx;
  const cov = createCoverage(), tapR = config.tapBrush * 200;
  const cake = ctx.dish.base === 'cake';
  const ink = { // 색은 데이터에서. 피자는 그림의 소스 색을 쓴다
    edge: config.edge ?? '#B93820', shine: config.shine ?? art.C.sauceL,
    swirl: cake ? lerpColor(config.color, config.edge ?? '#8A5638', 0.55) : art.C.sauceL, // 흰 크림에서도 저은 결이 보이게
  };
  const DROPS = [config.color, ink.shine, cake ? '#FFFDF8' : config.color];
  let kit, root, dough, bear, spoon, dark, light, dctx, lctx, k = 1, shape = null, shine = null;
  let jobs = [], raf = 0, rub = null, full = false, fullAt = 0, lastTouch = 0, over = false, lastBear = 0, lastSwish = 0;
  let spoonAt = { x: 62, y: 20 };

  const toUnit = (p) => { const d = ctx.rects.dough; return { x: ((p.x - d.x) / d.w) * 412 - 206, y: ((p.y - d.y) / d.h) * 412 - 206 }; };

  // ---------- 그림판 ----------
  function sizeCanvas() {
    const css = (ctx.rects.dough.w * VIEW * 2) / 412, px = Math.max(1, Math.round(css * Math.min(2, window.devicePixelRatio || 1)));
    if (light.width === px) return;
    // 지금까지 바른 모습은 크기만 바꿔 옮긴다
    const keep = light.width > 1 ? [dark, light].map((c) => { const o = document.createElement('canvas'); o.width = o.height = c.width; o.getContext('2d').drawImage(c, 0, 0); return o; }) : null;
    k = px / (VIEW * 2);
    const pic = document.createElement('canvas'); // 소스가 가득 찬 그림. 자국은 이 그림을 드러낸다
    pic.width = pic.height = px;
    const g = pic.getContext('2d');
    g.setTransform(k, 0, 0, k, px / 2, px / 2);
    g.fillStyle = config.color; g.fillRect(-VIEW, -VIEW, VIEW * 2, VIEW * 2);
    g.strokeStyle = ink.shine; g.lineWidth = cake ? 12 : 10; g.lineCap = 'round';
    if (shine) g.stroke(shine);
    [dark, light].forEach((c, i) => {
      c.width = c.height = px;
      const x = c.getContext('2d');
      if (keep) x.drawImage(keep[i], 0, 0, px, px);
      x.setTransform(k, 0, 0, k, px / 2, px / 2);
      if (shape) x.clip(shape);
      x.setTransform(1, 0, 0, 1, 0, 0);
      x.lineCap = x.lineJoin = 'round';
      if (i) { lctx = x; x.fillStyle = x.strokeStyle = x.createPattern(pic, 'no-repeat'); } else { dctx = x; x.fillStyle = x.strokeStyle = ink.edge; }
    });
    if (keep) for (const o of keep) o.width = 0;
  }
  const px = (v) => (v + VIEW) * k;
  function blob(c, x, y, r, seed, wob = 1) {
    c.beginPath();
    for (let i = 0; i <= 60; i++) {
      const a = (i / 60) * Math.PI * 2, q = r * (1 + wob * (0.05 * Math.sin(3 * a + seed) + 0.025 * Math.sin(5 * a + seed * 2.3)));
      c[i ? 'lineTo' : 'moveTo'](px(x + q * Math.cos(a)), px(y + q * Math.sin(a)));
    }
    c.fill();
  }
  const stamp = (x, y, r, seed, wob) => { blob(dctx, x, y, r + EDGE, seed, wob); blob(lctx, x, y, r, seed, wob); };
  function stroke(a, b, w) {
    for (const [c, e] of [[dctx, EDGE], [lctx, 0]]) {
      c.lineWidth = (w + e) * 2 * k;
      c.beginPath(); c.moveTo(px(a.x), px(a.y)); c.lineTo(px(b.x) + 0.01, px(b.y)); c.stroke();
    }
  }
  // 자국이 퍼지는 동안만 도는 그리기 고리
  function job(o) { jobs.push({ t0: performance.now() + (o.wait ?? 0), ms: 260, seed: Math.random() * 6, ...o }); if (!raf) raf = requestAnimationFrame(frame); }
  function frame(t) {
    raf = 0;
    jobs = jobs.filter((j) => {
      const q = kit.calm ? 1 : Math.min(1, (t - j.t0) / j.ms);
      if (q <= 0) return true;
      const e = easeOut(q);
      if (j.spiral) { // 바탕을 고르게 지우고 결을 처음부터 이만큼 그린다
        stamp(j.x, j.y, j.r + 12, j.seed, 0.5);
        lctx.save();
        for (const [style, w] of [[ink.edge, 15], [ink.swirl, 10]]) {
          lctx.strokeStyle = style; lctx.lineWidth = w * k;
          lctx.beginPath();
          j.spiral.slice(0, 2 + Math.round((j.spiral.length - 2) * e)).forEach((p, i) => lctx[i ? 'lineTo' : 'moveTo'](px(j.x + p.x * j.r), px(j.y + p.y * j.r)));
          lctx.stroke();
        }
        lctx.restore();
      } else if (j.from) { // 흘러가는 줄기
        const h = Math.min(1, e * 1.5), p = { x: j.from.x + (j.x - j.from.x) * h, y: j.from.y + (j.y - j.from.y) * h };
        stroke(j.from, p, j.r * 0.5);
        if (h >= 1) stamp(j.x, j.y, j.r * Math.max(0.5, e), j.seed);
      } else stamp(j.x, j.y, j.r0 !== undefined ? j.r0 + (j.r - j.r0) * q : j.r * (0.45 + 0.55 * e), j.seed, j.wob);
      return q < 1;
    });
    if (jobs.length) raf = requestAnimationFrame(frame);
  }

  // ---------- 숟가락과 곰 ----------
  function moveSpoon(u, glide) {
    spoonAt = u;
    const d = ctx.rects.dough, s = d.w / 412;
    spoon.classList.toggle('is-gliding', !!glide);
    spoon.style.transform = `translate3d(${d.x + (u.x + 206) * s}px,${d.y + (u.y + 206) * s - 26}px,0) scale(${s})`;
  }
  function cheer(strong) {
    const t = clock.now();
    if (!bear || (!strong && t - lastBear < 420)) return;
    lastBear = t;
    kit.hop(bear.firstElementChild, strong ? 0.6 : 0.4);
  }

  // ---------- 동작 ----------
  const gained = (g, by) => { if (g > 0 && by === 'child' && !full) ctx.hint.progress(); };
  function tapAt(u, by = 'child') {
    if (over) return;
    lastTouch = clock.now();
    audio.sfx(config.sfx, { pitch: 0.9 + cov.ratio * 0.4 + Math.random() * 0.06 }); // 채워질수록 높아진다
    audio.sfx('soft', { gain: 0.5 });
    moveSpoon(u, true);
    kit.squash(dough.firstElementChild);
    cheer();
    if (full) { // 다 바른 뒤의 톡: 그 자리에서 큰 회오리가 빙글 돈다
      const l = Math.hypot(u.x, u.y), f = Math.min(1, 62 / (l || 1)), d = ctx.rects.dough, s = d.w / 412, c = { x: u.x * f, y: u.y * f };
      const line = spiral(Math.random() * 0.6 - 0.4 - 2.3 * Math.PI * 2), end = line.at(-1); // 늘 오른쪽에서 끝나 손잡이(오른쪽 위)가 회오리와 곰을 가리지 않는다
      job({ ...c, r: 96, ms: 520, spiral: line });
      moveSpoon({ x: c.x + end.x * 104, y: c.y + end.y * 104 }, true); // 숟가락은 바깥 끝으로 비켜 회오리를 가리지 않는다
      kit.burst(d.x + (c.x + 206) * s, d.y + (c.y + 206) * s, DROPS, { n: 9, r: 112 * s, size: Math.max(11, d.w * 0.034) });
      audio.sfx('pop', { pitch: 1.1 + Math.random() * 0.3, gain: 0.4 });
      return;
    }
    const r = cov.tap(u.x, u.y, tapR, config.minGain);
    job({ x: r.at.x, y: r.at.y, r: tapR });
    const d = ctx.rects.dough, s = d.w / 412;
    kit.burst(d.x + (r.at.x + 206) * s, d.y + (r.at.y + 206) * s, DROPS, { n: 5, r: tapR * s * 1.15, size: Math.max(10, d.w * 0.03) });
    let from = r.at;
    r.flows.forEach((f, i) => { job({ ...f, from, wait: 90 + i * 70 }); from = i % 2 ? r.at : f; });
    gained(r.gain, by);
    check(r.at);
  }
  function rubTo(u) {
    const a = rub.at, d = Math.hypot(u.x - a.x, u.y - a.y), t = clock.now();
    moveSpoon(u);
    if (d < 2) return;
    rub.at = u; rub.path += d; lastTouch = t;
    if (t - lastSwish > 230 && rub.path > 26) {
      lastSwish = t; rub.path = 0;
      audio.sfx(config.sfx, { pitch: u.x > a.x ? 1.12 : 0.92 });
      cheer();
    }
    if (full) { swirl(a, u, (rub.trail ??= [a])); return; }
    stroke(a, u, RUB_R);
    let g = cov.line(a, u, RUB_R);
    rub.gain += g;
    if (rub.gain >= RUB_GAIN) { rub.gain = 0; rub.since = t; } else if (t - rub.since >= 1000) {
      // 1초를 문질러도 덜 덮였으면 빈 곳으로 흘러간다
      const f = cov.flow(u.x, u.y, RUB_GAIN - rub.gain);
      f.stamps.forEach((s, i) => job({ ...s, from: u, wait: i * 60 }));
      g += f.gain; rub.gain = 0; rub.since = t;
    }
    gained(g, 'child');
    check(u);
  }
  // 다 바른 뒤에도 만지면 소스가 빙글빙글 저어진다
  function swirl(a, b, trail) {
    stroke(a, b, 26);
    // 결은 숟가락보다 조금 늦게 따라온다. 바로 뒤에 그리면 다음 자국이 지워 버린다
    const line = trail ? [] : [a, b];
    if (trail) {
      trail.push(b);
      while (trail.length > 1 && Math.hypot(trail[1].x - b.x, trail[1].y - b.y) > 32) line.push(...(line.length ? [] : [trail[0]]), trail[1]), trail.shift();
    }
    if (line.length < 2) return;
    lctx.save();
    lctx.strokeStyle = ink.swirl; lctx.lineWidth = 9 * k;
    lctx.beginPath();
    line.forEach((q, i) => lctx[i ? 'lineTo' : 'moveTo'](px(q.x), px(q.y)));
    lctx.stroke();
    lctx.restore();
  }
  function check(at) {
    root.dataset.cover = cov.ratio.toFixed(2);
    if (full || cov.ratio < config.completeAt) return;
    full = true; fullAt = lastTouch = clock.now();
    cov.fill();
    root.dataset.state = 'full';
    ctx.hint.pause(true);
    kit.stopHand();
    job({ x: at.x, y: at.y, r0: 60, r: 400, ms: 620, wait: 160, wob: 0.6 });
    setLayer(ctx.dish, { step: config.id, kind: 'fill', coverage: 1, color: config.color, bakedColor: config.bakedColor, ...(config.shine && { shine: config.shine }) });
    clock.after(480, () => {
      audio.sfx('tada', { gain: 0.8 });
      cheer(true);
      const d = ctx.rects.dough;
      kit.burst(d.x + d.w / 2, d.y + d.h / 2, ['#FFD54A', cake ? config.color : '#EE6A47', '#FFFDF8'], { n: 14, r: d.w * 0.46, size: 16 });
    });
    clock.every(100, () => {
      const t = clock.now();
      if (over || (t - fullAt < PLAY_MAX && (rub || t - lastTouch < REST_MS))) return;
      over = true;
      ctx.done();
    });
  }

  function placeBear() {
    const d = ctx.rects.dough, f = ctx.rects.bearface;
    const kind = f ? 'face' : ctx.H > ctx.W ? 'bust' : '';
    if ((bear?.dataset.kind ?? '') !== kind) {
      bear?.remove(); bear = null;
      if (kind) {
        bear = kit.el('st-art st-bear', root, `<div>${art.wrap(kind === 'face' ? art.bear('happy', 'idle') : art.bust('bear', 'happy'), kind === 'face' ? art.VB.bearSlim : art.VB.bust, { cls: 'an-breathe' })}</div>`);
        bear.dataset.kind = kind;
        root.prepend(bear);
      }
      root.querySelector('.st-paws')?.remove();
      if (kind === 'bust') kit.el('st-art st-paws', root, art.wrap([-1, 1].map((s) => art.G(art.paw('bear', 1.33), s * 93, 107)).join(''), art.VB.bust));
    }
    if (kind === 'face') { // 가로: 왼쪽 빈자리에 서서 본다(폭은 정해진 칸 안)
      const w = Math.min(f.w, ((ctx.H - 32) * 260) / 404), h = (w * 404) / 260;
      kit.box(bear, { x: f.x + (f.w - w) / 2, y: Math.max(16, f.y + f.h / 2 - h * 0.48), w, h });
    }
    if (kind === 'bust') { // 도우 뒤에서 내다본다. 발이 도우 윗선에 걸린다
      // 335: 폴짝 뛸 때 모자 끝까지의 높이(화면 위로 잘리지 않게)
      const s = Math.min((d.y + d.h * 0.03 - 2) / 335, (d.w * 0.95) / 330), r = { x: d.x + d.w / 2 - 130 * s, y: d.y + d.h * 0.03 - 101 * s - 185 * s, w: 260 * s, h: 365 * s };
      kit.box(bear, r); kit.box(root.querySelector('.st-paws'), r);
    }
  }
  const spoonArt = () => (cake ? art.spoon().replaceAll(art.C.sauceL, ink.shine).replaceAll(art.C.sauce, config.color) : art.spoon());
  /** 앞 단계에서 이어지는 첫 움직임 */
  function enter() {
    const { steps } = ctx.recipe, prev = steps[steps.findIndex((s) => s.id === config.id) - 1]?.type, el = dough.firstElementChild, b = ctx.layout?.bake?.bear;
    if (prev === 'knead') { kit.squash(el); return; }         // 같은 자리의 도우가 그대로 이어진다
    if (prev === 'cook' && b) {                                // 곰이 들고 있던 케이크가 앞으로 나온다
      const h = heldAt(b, ctx.H > ctx.W), d = ctx.rects.dough, k = 412 / 200 / d.w;
      kit.anim(el, [{ transform: `translate(${h.x - d.x - d.w / 2}px,${h.y - d.y - d.h / 2}px) scale(${h.rx * k},${h.ry * k})` }, { transform: 'scale(1.03)', offset: 0.75 }, { transform: 'none' }], { duration: 560, easing: 'cubic-bezier(.4,0,.2,1)' });
      return;
    }
    kit.anim(el, [{ transform: 'scale(.86)' }, { transform: 'scale(1.03)', offset: 0.6 }, { transform: 'none' }], { duration: 420 });
  }
  const background = () => {
    const d = ctx.rects.dough, tall = ctx.H > ctx.W;
    ctx.setBackground((w, h, safe) => art.room(w, h, { weather: ctx.weather, scene: 'sauce', counterY: tall ? Math.min(h - 20, Math.round((safe?.t ?? 0) + d.y + 1)) : undefined }));
  };

  return {
    mount(r) {
      root = r;
      root.classList.add('st', 'st-sauce');
      Object.assign(root.dataset, { screen: config.id, state: 'open' });
      kit = createKit(ctx, root);
      const paths = [...(cake ? art.creamFull({ color: config.color, shine: ink.shine }) : art.sauceFull({ color: config.color })).matchAll(/ d="([^"]+)"/g)].map((m) => new Path2D(m[1]));
      [shape, shine] = paths;
      dough = kit.button('dough', cake ? '케이크에 크림 바르기' : '도우에 소스 바르기');
      const skin = kit.el('st-fill', dough, `<div class="st-shadow"></div>${art.wrap(cake ? art.cakeBase({ baked: true }) : art.dough(), art.VB.pizza)}`);
      dark = kit.el('st-sauce-pic', skin, '', 'canvas'); light = kit.el('st-sauce-pic', skin, '', 'canvas');
      dark.width = light.width = 1;
      spoon = kit.el('st-spoon', root, art.wrap(spoonArt(), art.VB.spoon));
      input.rubTarget(dough, {
        onDown: (p) => { const u = toUnit(p); rub = { at: u, gain: 0, since: clock.now(), path: 0 }; tapAt(u); },
        onMove: (p) => { if (rub && !over) rubTo(toUnit(p)); },
        onUp: () => { rub = null; lastTouch = clock.now(); },
        onTap: (p) => tapAt(toUnit(p)),
      });
      this.resize();
      enter();
    },
    resize() {
      kit.box(dough, ctx.rects.dough);
      sizeCanvas(); placeBear(); background(); moveSpoon(spoonAt);
      kit.stopHand();
    },
    demo() {
      if (full) return;
      const e = cov.nearestEmpty(-50, 10) ?? { x: 0, y: 0 }, d = ctx.rects.dough, s = d.w / 412;
      kit.hand(d.x + (e.x + 206) * s, d.y + (e.y + 206) * s);
    },
    stopDemo() { kit.stopHand(); },
    assist() { // 곰이 숟가락으로 한 번 톡
      if (full) return;
      kit.stopHand();
      const e = cov.nearestEmpty(spoonAt.x, spoonAt.y) ?? { x: 0, y: 0 }, u = { x: e.x * 0.8, y: e.y * 0.8 };
      cheer(true);
      moveSpoon(u, true);
      clock.after(260, () => { if (!full) tapAt(u, 'bear'); });
    },
    progress: () => cov.ratio,
    pause(on) { kit.pause(on); },
    unmount() { cancelAnimationFrame(raf); jobs = []; kit.clear(); dark.width = light.width = 0; },
  };
}
