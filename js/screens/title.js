// 2 시작. 큰 피자를 톡 하면 시작한다. 곰을 누르면 인사한다. 8초 동안 시작하지 않으면 손이 한 번 보여 준다.
const put = (el, r) => Object.assign(el.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' });
const DEMO_AT = 8000, TAP_MS = 1100, WAVE_MS = 2400;
const CALM_MS = 1200, QUIET_MS = 600, CALM_MAX = 3000; // 앞 화면을 두드리던 손이 새 판을 시작하지 않게
const TOSS = ['strawberry', 'cheese', 'banana', 'mushroom', 'star', 'paprika', 'kiwi'];

export function create(ctx, config = {}) {
  const { art, clock, audio } = ctx;
  let root, bear, start, wave, dishes = [], hand = null, demoOff = [], stopWave = null, taps = 0, flying = 0, left = false, born = 0, lastTry = -Infinity;

  // 한 번짜리 움직임을 처음부터 다시
  const again = (el, cls) => { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); };

  function backdrop() {
    ctx.setBackground((w, h, safe) => {
      const b = ctx.rects.bear, x = b.x + safe.l + b.w / 2, y = b.y + safe.t;
      const counterY = Math.min(h - 20, Math.round(y + b.h * (ctx.W < ctx.H ? 0.84 : 0.6)));
      const shade = dishRects().map((d) => `<ellipse cx="${d.x + safe.l + d.w / 2}" cy="${d.y + safe.t + d.h * 0.95}" rx="${d.w * 0.44}" ry="${d.w * 0.07}" fill="${art.C.counter2}"/>`).join('');
      return art.room(w, h, { scene: 'title', counterY, weather: art.WEATHERS[(ctx.round || 0) % 4] })
        + art.topGarland(w, h, safe.t) + shade
        + `<ellipse cx="${x}" cy="${y + b.h * 0.965}" rx="${b.w * 0.33}" ry="${b.w * 0.045}" fill="${art.C.counter2}"/>`;
    });
  }
  // 곰 양옆 빈자리에 주스와 케이크를 놓는다. 세 가지 요리를 만들 수 있다는 그림 안내
  function dishRects() {
    const b = ctx.rects.bear, s = ctx.rects.start, tall = ctx.H > ctx.W, mid = b.x + b.w / 2, half = b.w * 0.215, floor = b.y + b.h * 0.985;
    const cap = b.w * (tall ? 0.42 : 0.4), lw = Math.min(cap, mid - half - 6), rw = Math.min(cap, (tall ? ctx.W : s.x + s.w * 0.04) - mid - half - 6);
    const L = { x: mid - half - lw, y: floor - lw, w: lw, h: lw }, R = { x: mid + half, y: floor - rw, w: rw, h: rw };
    return tall ? [L, R] : [R, L]; // [주스, 케이크]
  }
  function lay() {
    dishRects().forEach((r, i) => put(dishes[i], r));
    put(bear, ctx.rects.bear);
    put(start, ctx.rects.start);
    if (hand) put(hand, handRect());
    backdrop();
  }

  function waving(ms = WAVE_MS) {
    stopWave?.();
    wave.classList.add('an-wave');
    stopWave = clock.after(ms, () => wave.classList.remove('an-wave'));
  }
  function hello() {
    // 첫 톡은 손을 뗄 때 소리가 열린다. 그 전이면 조금 뒤에 말한다.
    const say = () => { audio.sfx('greet'); clock.after(500, () => audio.voice('v01')); };
    if (audio.state().unlocked) say(); else clock.after(350, say);
  }
  // 모자에서 토핑이 톡 튀어나온다
  function toss() {
    if (ctx.reducedMotion || flying >= 5) return;
    const b = ctx.rects.bear, s = b.w * 0.2, n = taps - 1, el = document.createElement('span');
    el.className = 'tt-toss';
    el.innerHTML = art.wrap(art.topping(TOSS[n % TOSS.length]), art.VB.topping);
    put(el, { x: b.x + b.w / 2 - s / 2, y: b.y + b.h * 0.12, w: s, h: s });
    el.style.setProperty('--dx', ((n % 2 ? 1 : -1) * (0.28 + 0.1 * (n % 3)) * b.w).toFixed(0) + 'px');
    el.style.setProperty('--up', (-0.22 * b.h).toFixed(0) + 'px');
    el.style.setProperty('--down', (0.62 * b.h).toFixed(0) + 'px');
    root.insertBefore(el, bear);
    flying++;
    clock.after(950, () => { flying--; el.remove(); });
  }
  function onBear() {
    taps++;
    stopDemo();
    again(bear.firstElementChild, 'an-squash');
    waving();
    toss();
    if (audio.state().speaking || taps % 3 === 0) audio.sfx('boing', { pitch: 0.9 + (taps % 4) * 0.12 }); else hello();
  }

  // ---------- 8초 시범 ----------
  function handRect() {
    const s = ctx.rects.start, h = s.h * 0.62, w = h * 160 / 285;
    // 손가락 끝(그림의 0,0)이 재생 표시의 오른쪽 아래에 닿게
    return { x: s.x + s.w * 0.53 - w * 65 / 160, y: s.y + s.h * 0.55 - h * 60 / 285, w, h };
  }
  function demo() {
    if (left || hand) return;
    hand = document.createElement('span');
    hand.className = 'tt-hand an-tap';
    hand.setAttribute('aria-hidden', 'true');
    hand.innerHTML = art.wrap(art.tapRings() + art.hand(), art.VB.handTap);
    put(hand, handRect());
    root.append(hand);
    for (const at of [0.42, 1.42]) demoOff.push(clock.after(at * TAP_MS, () => again(start.firstElementChild, 'an-squash')));
    demoOff.push(clock.after(2.1 * TAP_MS, stopDemo));
  }
  function stopDemo() {
    for (const off of demoOff) off();
    demoOff = [];
    hand?.remove();
    hand = null;
  }

  // 마무리에서 막 넘어왔으면 잠깐, 그리고 두드림이 멎을 때까지 시작하지 않는다
  function settling() {
    if (!config.calm) return false;
    const now = clock.now(), age = now - born, gap = now - lastTry;
    lastTry = now;
    return age < CALM_MS || (age < CALM_MAX && gap < QUIET_MS);
  }

  return {
    mount(el) {
      born = clock.now();
      root = el;
      root.dataset.screen = 'title';
      root.innerHTML = `<div class="tt-any"></div>
        ${['juice', 'cake'].map((d, i) => `<span class="tt-dish" aria-hidden="true" style="--i:${i}"><span class="tt-fill">${art.wrap(art.dishThumb(d), art.VB.thumb)}</span></span>`).join('')}
        <button type="button" class="hit tt-bear" data-hit="title-bear" aria-label="요리사 곰. 누르면 인사해요"><span><span class="an-breathe tt-fill"><span class="tt-fill tt-wave">${art.wrap(art.bear('happy', 'wave'), art.VB.bear)}</span></span></span></button>
        <button type="button" class="hit tt-start" data-hit="title-start" aria-label="요리 시작"><span><span class="tt-fill tt-pulse">${art.wrap(art.startPizza(), '-206 -206 412 412')}</span></span></button>`;
      bear = root.querySelector('.tt-bear');
      start = root.querySelector('.tt-start');
      wave = root.querySelector('.tt-wave');
      dishes = [...root.querySelectorAll('.tt-dish')];
      // 빈 곳이나 장식을 눌러도 대답한다
      ctx.input.tapTarget(root.querySelector('.tt-any'), { onTap(p) {
        const near = dishes.map((d) => d.getBoundingClientRect()).map((r, i) => { const o = root.getBoundingClientRect(); return [Math.hypot(r.x - o.x + r.width / 2 - p.x, r.y - o.y + r.height / 2 - p.y), i]; }).sort((a, b) => a[0] - b[0])[0];
        again(dishes[near[1]].firstElementChild, 'an-bounce');
        audio.sfx('pop', { gain: 0.6, pitch: near[1] ? 0.9 : 1.15 });
      } });
      ctx.input.tapTarget(bear, { onTap: onBear });
      ctx.input.tapTarget(start, {
        when: 'up',
        onTap() {
          if (left) return;
          if (settling()) {
            again(start.firstElementChild, 'an-squash');
            audio.sfx('soft', { gain: 0.6 });
            return;
          }
          left = true;
          stopDemo();
          audio.unlock({ type: 'pointerup' });
          audio.sfx('tada', { gain: 0.8 });
          again(start.firstElementChild, 'an-bounce');
          ctx.done();
        },
      });
      start.addEventListener('pointerdown', stopDemo);
      lay();
      waving(3200);
      clock.after(500, () => audio.voice('v01'));
      clock.after(DEMO_AT, demo);
    },
    resize: lay,
    demo,
    pause() {}, // 움직임과 시계는 핵심이 함께 세운다. 회전해도 시범이 이어진다
    unmount() { stopDemo(); },
  };
}
