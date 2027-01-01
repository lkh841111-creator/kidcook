// 9 쉬는 시간. 톡 하면 점점 작아지는 코골이만 난다. 1분 뒤 어둡고 조용해진다.
// 보호자 확인을 통과하면(unlocked) 두 버튼이 보인다. 1분 동안 고르지 않으면 다시 숨긴다.
const put = (el, r) => Object.assign(el.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' });
export const QUIET_AT = 60000;
/** n 번째 톡의 코골이 크기. 여덟 번째부터는 나지 않는다. */
export const snoreGain = (n) => Math.max(0, Math.round((1 - 0.14 * (n - 1)) * 100) / 100);

export function create(ctx, { unlocked = false, again = false } = {}) {
  const { art, clock, audio } = ctx;
  const quietStart = again && !unlocked; // "오늘은 끝" 뒤
  let root, bedEl, buttons = [], dim, open = unlocked, taps = 0, quiet = false;
  let voiced = unlocked || again; // v13 은 한 번만

  function draw() {
    const { art: small, artFull, buttons: rb } = ctx.rects, r = open ? small : artFull;
    ctx.setBackground((w, h) => art.room(w, h, { night: true }), { night: true });
    put(bedEl, r);
    bedEl.innerHTML = art.wrap(art.bed(r.w, r.h, { wide: ctx.W >= ctx.H }), `0 0 ${r.w} ${r.h}`, { cls: 'an-sleep' });
    buttons.forEach((b, i) => { put(b, rb[i]); b.style.setProperty('--k', Math.min(1.5, rb[i].h / 128, rb[i].w / 144).toFixed(2)); });
  }
  function say() {
    if (voiced || quiet) return;
    audio.voice('v13').then((ok) => { if (ok) voiced = true; });
  }
  function hush() {
    quiet = true;
    if (open) { open = false; for (const b of buttons) b.remove(); buttons = []; draw(); }
    dim.classList.add('is-on');
    root.classList.add('is-quiet');
  }
  function onTap() {
    if (quiet) return;
    if (!voiced) {
      // 앱을 켜자마자 쉬는 시간이면 소리가 아직 닫혀 있다. 첫 톡 뒤에 한 번 말한다.
      voiced = true;
      clock.after(350, () => audio.voice('v13'));
      return;
    }
    if (audio.state().speaking) return;
    const gain = snoreGain(++taps);
    if (gain > 0) audio.sfx('snore', { gain, pitch: 0.96 });
  }

  return {
    mount(el) {
      root = el;
      root.dataset.screen = 'rest';
      root.innerHTML = `<button type="button" class="rs-all" data-hit="rest-bed" aria-label="잠든 친구들. 지금은 쉬는 시간이에요"></button>
        <span class="rs-bed" aria-hidden="true"></span>
        ${unlocked ? `<button type="button" class="hit rs-btn rs-more" data-hit="rest-more"><i>${art.wrap(art.samplePizza({ n: 8, baked: true, size: 0.84 }), art.VB.pizza)}</i><span class="jua">한 판 더</span></button>
        <button type="button" class="hit rs-btn rs-end" data-hit="rest-end"><i>${art.wrap(art.moonIcon(), '-34 -34 68 68')}</i><span class="jua">오늘은 끝</span></button>` : ''}`;
      bedEl = root.querySelector('.rs-bed');
      buttons = [...root.querySelectorAll('.rs-btn')];
      // 어두워지는 막은 노치 바깥까지 덮는다
      dim = document.createElement('div');
      dim.className = 'rs-dim';
      root.parentElement.append(dim);
      ctx.input.tapTarget(root.querySelector('.rs-all'), { onTap });
      if (buttons.length) {
        ctx.input.tapTarget(buttons[0], { when: 'up', onTap() { audio.sfx('greet', { gain: 0.7 }); ctx.done('more'); } });
        ctx.input.tapTarget(buttons[1], { when: 'up', onTap() { audio.sfx('tap', { gain: 0.7 }); ctx.done('end'); } });
      }
      draw();
      clock.after(900, say);
      clock.after(quietStart ? 3000 : QUIET_AT, hush);
    },
    resize: draw,
    pause() {},
    unmount() {},
  };
}
