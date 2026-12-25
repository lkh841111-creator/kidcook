// 8 마무리. 매 판 똑같이: "잘 먹었습니다!" 인사하고 하품한다. 누를 것은 없고 5초 뒤 flow 가 넘긴다.
const YAWN_AT = 2300, DROWSY_AT = 3300;
// 시안 좌표(폭 390 기준). 세로는 곰이 식탁 앞, 가로는 식탁 오른쪽에 선다.
const FRIENDS = [['rabbit', 74], ['cat', 195], ['dog', 317]];
const box = (x, y, w, h, U, V) => `left:${(x / U * 100).toFixed(3)}%;top:${(y / V * 100).toFixed(3)}%;width:${(w / U * 100).toFixed(3)}%;height:${(h / V * 100).toFixed(3)}%`;

/** 그림 묶음의 배율과 자리. 순수 계산 */
export function finishPlan(r, W, H) {
  const tall = H > W, U = tall ? 390 : 570, V = tall ? 478 : 326;
  const k = Math.min((tall ? W : r.w) / U, r.h / V, 2.4);
  const x = tall ? (W - U * k) / 2 : r.x + (r.w - U * k) / 2, y = r.y + (r.h - V * k) * (tall ? 0.62 : 0.6);
  const bear = tall ? { x: 81, y: 249, s: 228 } : { x: 335, y: 38, s: 286 };
  return { tall, U, V, k, x, y, bear, floor: y + (tall ? 300 : 262) * k };
}

export function create(ctx) {
  const { art, clock, audio } = ctx;
  let root, group, pats = 0, act = 0; // 0 인사, 1 하품, 2 졸림

  const EX = { rabbit: ['happy', 'happy', 'sleep'], cat: ['happy', 'yawn', 'yawn'], dog: ['happy', 'happy', 'sleep'] };
  const face = (kind) => art.wrap(art.bust(kind, EX[kind][act]), art.VB.bust);
  const bearArt = () => art.wrap(act ? art.bear('yawn', 'yawn') : art.bear('happy', 'bow'), art.VB.bear);

  function draw() {
    const p = finishPlan(ctx.rects.art, ctx.W, ctx.H), { U, V, bear: b } = p;
    ctx.setBackground((w, h, safe) => {
      const cx = safe.l + p.x + (b.x + b.s / 2) * p.k, cy = safe.t + p.y + (b.y + b.s * 0.965) * p.k;
      return art.room(w, h, { scene: 'finish', counterY: Math.min(h - 20, Math.round(safe.t + p.floor)) })
        + `<ellipse cx="${cx}" cy="${cy}" rx="${b.s * 0.33 * p.k}" ry="${b.s * 0.042 * p.k}" fill="${art.C.counter2}"/>`;
    });
    Object.assign(group.style, { left: p.x + 'px', top: p.y + 'px', width: U * p.k + 'px', height: V * p.k + 'px' });
    const plates = [66, 195, 324].map((x) => art.G(art.plate({ crumbs: true }), x, 32, 0.6)).join('');
    const table = art.wrap(`<g transform="translate(10 10)">${art.table(370, 150, { top: 60 })}</g>${plates}`, '0 0 390 160');
    group.innerHTML = FRIENDS.map(([kind, x], i) =>
      `<span class="fn-friend" data-kind="${kind}" style="${box(x - 71.5, 0, 143, 200.8, U, V)};--i:${i}">${face(kind)}</span>`).join('')
      + `<span style="${box(0, 162, 390, 160, U, V)}">${table}</span>`
      + `<span class="fn-bear" style="${box(b.x, b.y, b.s, b.s, U, V)}">${bearArt()}</span>`;
    show();
  }
  function show() { group.dataset.act = act; }
  function next(n) {
    act = n;
    for (const el of group.querySelectorAll('.fn-friend')) el.innerHTML = face(el.dataset.kind);
    group.querySelector('.fn-bear').innerHTML = bearArt();
    show();
  }

  // 만지면 가까운 친구가 폭신하게 눌린다. 진행 시간은 바뀌지 않는다.
  function pat(p) {
    let best = null, near = Infinity;
    const o = root.getBoundingClientRect();
    for (const el of group.querySelectorAll('.fn-friend, .fn-bear')) {
      const b = el.getBoundingClientRect(), d = Math.hypot(b.x - o.x + b.width / 2 - p.x, b.y - o.y + b.height / 2 - p.y);
      if (d < near) { near = d; best = el; }
    }
    const art = best?.firstElementChild;
    if (!art) return;
    art.classList.remove('an-squash'); void art.getBoundingClientRect(); art.classList.add('an-squash');
    audio.sfx('soft', { gain: 0.5, pitch: 0.9 + (pats++ % 4) * 0.1 });
  }

  return {
    mount(el) {
      root = el;
      root.dataset.screen = 'finish';
      root.innerHTML = '<div class="fn-group" role="img" aria-label="잘 먹었습니다 인사하고 하품하는 곰과 친구들"></div>';
      group = root.firstElementChild;
      ctx.input.tapTarget(root, { onTap: pat });
      draw();
      audio.sfx('tada', { gain: 0.7 });
      clock.after(650, () => audio.voice('v12'));
      clock.after(YAWN_AT, () => next(1));
      clock.after(DROWSY_AT, () => next(2));
    },
    resize: draw,
    pause() {},
    unmount() {},
  };
}
