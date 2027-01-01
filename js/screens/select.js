// 2-1 요리 고르기. 그림 카드 1~3장. 글자가 없고, 손을 뗄 때 고른다. 8초 동안 고르지 않으면 손이 한 번 보여 준다.
const put = (el, r) => Object.assign(el.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' });
const DEAF_MS = 500, DEMO_AT = 8000, TAP_MS = 1100, GO_MS = 430;
const LOOK = {
  pizza: { name: '피자', bg: '#FFD9A8', dot: '#FFE7C6', edge: '#E2A565' },
  juice: { name: '과일 주스', bg: '#C6E8C4', dot: '#DAF2D8', edge: '#86BE86' },
  cake: { name: '케이크', bg: '#FFCBD6', dot: '#FFDFE6', edge: '#E596AA' },
};
const PLAIN = { name: '요리', bg: '#CFE3F7', dot: '#E3EFFA', edge: '#8DB0D6' };

/** 카드가 셋보다 적으면 가운데로 모은다. 순수 계산 */
export function cardRects(cards, n) {
  const k = Math.max(1, Math.min(cards.length, n)), used = cards.slice(0, k), last = cards[cards.length - 1], end = used[k - 1];
  const dx = (last.x - end.x) / 2, dy = (last.y - end.y) / 2;
  return used.map((r) => ({ ...r, x: Math.round(r.x + dx), y: Math.round(r.y + dy) }));
}

export function create(ctx, config = {}) {
  const { art, clock, audio } = ctx, { INK, WHITE } = art;
  const list = (config.recipes ?? []).slice(0, 3);
  let root, els = [], bear, paw, said = 0, shown = 0, hand = null, offs = [], left = false, born = 0, pats = 0;
  const again = (el, cls) => { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };
  const EDGE = 16, GAP = 8, LOW = 12;
  // 카드 위에 곰이 올라앉을 만큼 비면 그대로 쓴다. 아니면 위에 자막, 옆에 곰이 설 자리를 비우고 다시 놓는다
  function plan() {
    const n = list.length, base = cardRects(ctx.rects.cards, n), { W, H } = ctx, tall = H > W;
    if (base[0].y >= 110) return { mode: 'top', rs: base, side: 0 };
    const TOP = W < 380 ? 84 : 64, room = H - TOP - LOW, one = base[0]; // 아주 좁으면 자막이 두 줄이 된다
    if (tall) {
      const side = Math.round(W * 0.3), h = Math.min(one.h, Math.floor((room - GAP * (n - 1)) / n)), w = W - EDGE - side;
      if (h >= 128) { const y = TOP + Math.floor((room - n * h - GAP * (n - 1)) / 2); return { mode: 'right', side, rs: base.map((r, i) => ({ ...r, x: EDGE, y: y + i * (h + GAP), w, h })) }; }
      const cw = Math.floor((W - 2 * EDGE - GAP) / 2), ch = Math.floor((room - GAP) / 2); // 낮은 창: 위에 둘, 아래에 하나와 곰
      return { mode: 'right', low: true, side: W - EDGE - cw, rs: base.map((r, i) => ({ ...r, x: EDGE + (i % 2) * (cw + GAP), y: TOP + (i >> 1) * (ch + GAP), w: cw, h: ch })) };
    }
    const side = Math.round(W * 0.157), w = Math.min(one.w, Math.floor((W - side - EDGE - GAP * (n - 1)) / n)), h = Math.min(one.h, room);
    return { mode: 'left', side, rs: base.map((r, i) => ({ ...r, x: side + i * (w + GAP), y: TOP, w, h })) };
  }
  const rects = () => plan().rs;

  // 두께 있는 종이 카드. 가로로 넓으면 재료 그림을 양옆에 둔다
  function card(r, w, h) {
    const c = LOOK[r.id] ?? PLAIN, id = art.uid('cd'), R = (x, y, a, b, q, f, s = '') => `<rect x="${x}" y="${y}" width="${a}" height="${b}" rx="${q}" fill="${f}" ${s}/>`;
    const H = h - 9, m = 13, pw = w - 2 * m, ph = H - 2 * m, wide = pw / ph > 1.7, high = ph / pw > 1.12;
    const size = Math.min(ph * (high ? 0.68 : 0.93), pw * (wide ? 0.5 : 0.92)) / 200, cx = w / 2, cy = high ? m + ph * 0.385 : H / 2;
    let dots = '';
    for (let y = m + 16, j = 0; y < H - m; y += 30, j++) for (let x = m + (j % 2 ? 30 : 14); x < w - m; x += 32) dots += `<circle cx="${x}" cy="${y}" r="5"/>`;
    const ring = size * 102;
    const steps = r.steps ?? [], picks = (steps.find((s) => s.type === 'pick')?.items ?? []).map((i) => i.id ?? i).slice(0, 3);
    const side = high ? picks.map((p, i) => art.G(art.whole(p), cx + (i - 1) * pw * 0.3, m + ph * 0.87, Math.min(pw * 0.27, ph * 0.22) / 140, (i - 1) * 8)).join('') : wide ? picks.slice(0, 2).map((p, i) => art.G(art.whole(p), cx + (i ? 1 : -1) * (ring + (pw / 2 - ring) * 0.5), cy, Math.min(1.25, ph / 190, (pw / 2 - ring) * 0.84 / 130), i ? 10 : -10)).join('') : '';
    return `<clipPath id="${id}"><rect x="${m}" y="${m}" width="${pw}" height="${ph}" rx="20"/></clipPath>`
      + R(3, 11, w - 6, H - 5, 32, c.edge, `stroke="${INK}" stroke-width="6"`) + R(3, 3, w - 6, H - 6, 32, WHITE, `stroke="${INK}" stroke-width="6"`)
      + R(m, m, pw, ph, 20, c.bg) + `<g clip-path="url(#${id})"><g fill="${c.dot}">${dots}</g><ellipse cx="${cx}" cy="${cy}" rx="${ring}" ry="${ring}" fill="${WHITE}" fill-opacity=".62"/>`
      + `<path d="M${m + 7},${m + 44} Q${m + 7},${m + 8} ${m + 44},${m + 7}" fill="none" stroke="${WHITE}" stroke-width="6" opacity=".8"/></g>`
      + side + art.G(art.dishThumb(r.id), cx, cy + 1, size);
  }

  /** 곰 자리. 위가 넉넉하면 카드 위로 얼굴을 내밀고, 아니면 카드 옆에 서서 두 눈이 다 보이게 내다본다 */
  function bearPlan({ mode, rs, side, low }) {
    const mid = rs[rs.length >> 1];
    if (mode === 'top') {
      const h = Math.min((mid.y - 58) / 0.9, 250), w = h * 250 / 300;
      return { x: mid.x + mid.w / 2 - w / 2, y: mid.y - h * 0.9, w, h };
    }
    // 그림 좌표로 얼굴 중심에서 68 만큼 안쪽이 카드 모서리에 온다(눈은 61 까지)
    const last = rs[rs.length - 1], floor = mode === 'left' ? ctx.H - 10 : last.y + last.h - 6;
    const s = Math.min((side - 6) / 174, (mode === 'left' ? ctx.H - 74 : last.h * (low ? 1 : 2)) / 404, 1.5), w = 260 * s, h = 404 * s;
    return { x: mode === 'left' ? rs[0].x - (130 + 68) * s : last.x + last.w - (130 - 68) * s, y: floor - h, w, h };
  }
  function lay() {
    const pl = plan(), { rs, mode } = pl;
    els.forEach((b, i) => {
      put(b, rs[i]);
      b.querySelector('.sl-art').innerHTML = art.wrap(card(list[i], rs[i].w, rs[i].h), `0 0 ${rs[i].w} ${rs[i].h}`);
    });
    const p = bearPlan(pl);
    put(bear, p);
    put(paw, p);
    bear.dataset.mode = mode;
    paw.innerHTML = mode === 'top' ? '' : art.wrap(art.G(art.paw('bear', 1.25), mode === 'left' ? 74 : -74, 118), art.VB.bearSlim);
    bear.firstElementChild.innerHTML = mode === 'top' ? art.wrap(art.bear('happy', 'peek'), art.VB.peek) : art.wrap(art.bear('happy', 'idle'), art.VB.bearSlim);
    if (hand) put(hand, handRect());
    ctx.setBackground((w, h, safe) => art.room(w, h, { scene: 'select', weather: art.WEATHERS[(ctx.round || 0) % 4] }) + art.topGarland(w, h, safe.t));
  }

  // ---------- 8초 시범 ----------
  const demoCard = () => els.length >> 1;
  function handRect() {
    const r = rects()[demoCard()], h = Math.min(190, r.h * 0.72), w = h * 160 / 285;
    return { x: r.x + r.w * 0.56 - w * 65 / 160, y: r.y + r.h * 0.5 - h * 60 / 285, w, h };
  }
  function demo() {
    if (left || hand || !els.length) return;
    hand = document.createElement('span');
    hand.className = 'tt-hand sl-hand an-tap';
    hand.setAttribute('aria-hidden', 'true');
    hand.innerHTML = art.wrap(art.tapRings() + art.hand(), art.VB.handTap);
    put(hand, handRect());
    root.append(hand);
    const face = els[demoCard()].querySelector('.sl-art');
    for (const at of [0.42, 1.42]) offs.push(clock.after(at * TAP_MS, () => again(face, 'an-squash')));
    offs.push(clock.after(2.1 * TAP_MS, () => { stopDemo(); wait(); }));
  }
  function stopDemo() {
    for (const off of offs) off();
    offs = [];
    hand?.remove();
    hand = null;
  }
  // 말도 손 시범도 한 화면에서 두 번까지만
  const say = () => { if (said++ < 2) audio.voice('v14'); };
  const wait = () => { if (shown < 2) offs.push(clock.after(DEMO_AT, () => { shown++; say(); demo(); })); };

  function choose(i) {
    if (left) return;
    const face = els[i].querySelector('.sl-art');
    if (clock.now() - born < DEAF_MS) { again(face, 'an-squash'); audio.sfx('soft', { gain: 0.6 }); return; }
    left = true;
    stopDemo();
    root.dataset.state = 'chosen';
    els.forEach((b, k) => b.classList.add(k === i ? 'is-chosen' : 'is-away'));
    again(face, 'an-bounce');
    audio.sfx('page');
    audio.sfx('pop', { pitch: 0.95 + i * 0.12 });
    clock.after(ctx.reducedMotion ? 120 : GO_MS, () => ctx.done(list[i].id));
  }
  function patBear() {
    stopDemo(); wait();
    again(bear.firstElementChild, 'an-wiggle');
    audio.sfx('boing', { gain: 0.6, pitch: 0.95 + (pats++ % 3) * 0.1 });
  }

  return {
    mount(el) {
      born = clock.now();
      root = el;
      root.dataset.screen = 'select';
      root.dataset.state = 'wait';
      root.innerHTML = '<div class="sl-any"></div><span class="sl-bear" aria-hidden="true"><span class="sl-fill"></span></span><span class="sl-paw" aria-hidden="true"></span>'
        + list.map((r, i) => `<button type="button" class="hit sl-card" data-hit="card-${r.id}" aria-label="${(LOOK[r.id] ?? PLAIN).name} 만들기" style="--i:${i}"><span class="sl-fill sl-in"><span class="sl-fill sl-idle"><span class="sl-fill sl-art"></span></span></span></button>`).join('');
      bear = root.querySelector('.sl-bear');
      paw = root.querySelector('.sl-paw');
      els = [...root.querySelectorAll('.sl-card')];
      els.forEach((b, i) => {
        ctx.input.tapTarget(b, { when: 'up', onTap: () => choose(i) });
        b.addEventListener('pointerdown', () => { if (!left) { stopDemo(); wait(); audio.sfx('tap', { gain: 0.5 }); } });
      });
      ctx.input.tapTarget(root.querySelector('.sl-any'), { onTap: patBear });
      lay();
      els.forEach((b, i) => clock.after(140 + i * 150, () => audio.sfx('pop', { gain: 0.35, pitch: 0.9 + i * 0.15 })));
      clock.after(650, say);
      wait();
    },
    resize: lay,
    demo,
    pause() {},
    unmount() { stopDemo(); },
  };
}
