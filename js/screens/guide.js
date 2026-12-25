// 1 보호자 안내. 처음 한 번만 나온다.
const put = (el, r) => Object.assign(el.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' });

export const LIMITS = [[1, '1판'], [3, '3판'], [0, '제한 없음']];
/** 고른 판 수를 풀어 쓴 문장(안내 화면) */
export const limitText = (n) => (n ? `<b>${n}판</b>을 하면 30분 쉬어요. 자물쇠를 누르면 더 할 수 있어요.` : '쉬는 시간 없이 계속할 수 있어요.');

/** 쉬는 시간까지 판 수 고르기. 부모 메뉴도 같은 것을 쓴다. */
export function limitPicker(ctx, onChange) {
  const el = document.createElement('div');
  el.className = 'sc-seg';
  el.setAttribute('role', 'group');
  el.setAttribute('aria-label', '쉬는 시간까지 판 수');
  el.innerHTML = LIMITS.map(([n, t]) => `<button type="button" data-hit="limit-${n}">${t}</button>`).join('');
  const show = () => [...el.children].forEach((b, i) => b.setAttribute('aria-pressed', String(LIMITS[i][0] === ctx.settings.get('limit'))));
  [...el.children].forEach((b, i) => ctx.input.tapTarget(b, {
    when: 'up',
    onTap() { ctx.settings.set('limit', LIMITS[i][0]); ctx.audio.sfx('tap'); show(); onChange?.(LIMITS[i][0]); },
  }));
  show();
  return el;
}

export function create(ctx) {
  const { art } = ctx;
  let root, content, ok;

  const card = (cls, icon, text, extra = '') =>
    `<section class="sc-card ${cls}"><span class="gd-icon">${icon}</span><p>${text}</p>${extra}</section>`;
  const lockArt = () => art.wrap(art.lock().replaceAll('#F4FAFB', '#DCEBF0').replaceAll('#4E5F7C', '#33425E'), art.VB.lock);

  function lay() {
    const { content: c, ok: o } = ctx.rects;
    put(content, c);
    put(ok, o);
    // 넓은 창 2×2, 낮은 세로 창은 고양이 그림을 뺀 좁은 배치
    root.dataset.form = ctx.W >= ctx.H ? 'land' : c.h < 540 ? 'short' : 'tall';
    root.classList.toggle('is-large', Math.min(ctx.W, ctx.H) >= 600);
    root.classList.toggle('is-narrow', ctx.W >= ctx.H && ctx.W < 640);
    more();
  }
  // 확대 화면에서만 내용이 넘친다. 아래에 더 있으면 끝을 흐리게 해서 알린다.
  const more = () => content.classList.toggle('has-more', content.scrollTop + content.clientHeight < content.scrollHeight - 6);

  return {
    mount(el) {
      root = el;
      root.dataset.screen = 'guide';
      root.classList.add('sc-adult');
      ctx.setBackground('#E3EEF2');
      root.innerHTML = `<div class="gd scroll" tabindex="-1">
        <h1 class="jua sc-title">처음 한 번만 읽어 주세요</h1>
        ${card('gd-sound', art.wrap(art.speakerIcon(), art.VB.speakerIcon), '안 들리면 무음 모드를 끄고 볼륨을 올려 주세요.',
    '<button type="button" class="jua sc-fill" data-hit="guide-sound" aria-label="소리 들어 보기"><span class="gd-wide">소리&nbsp;</span>들어 보기</button>')}
        ${card('gd-lock', lockArt(), '왼쪽 위 자물쇠를 <b>2초</b> 누르면 부모 메뉴가 열려요.')}
        ${card('gd-limit', `<i class="gd-moon">${art.wrap(art.head('cat', 'sleep'), '-125 -130 250 250')}</i>`, '')}
        ${card('gd-bear', art.wrap(art.head('bear', 'base'), art.VB.head), '첫 판은 함께 해 주세요. 진짜 오븐과 칼은 어른이 다뤄요.')}
      </div>
      <button type="button" class="hit jua sc-fill gd-ok" data-hit="guide-ok">확인</button>`;
      content = root.querySelector('.gd');
      ok = root.querySelector('.gd-ok');

      const limit = root.querySelector('.gd-limit'), text = limit.querySelector('p');
      const say = (n) => { text.innerHTML = limitText(n); };
      text.setAttribute('aria-live', 'polite');
      say(ctx.settings.get('limit'));
      limit.append(limitPicker(ctx, say));

      const icon = root.querySelector('.gd-sound .gd-icon');
      ctx.input.tapTarget(root.querySelector('[data-hit="guide-sound"]'), {
        when: 'up',
        onTap() {
          ctx.audio.unlock({ type: 'pointerup' }); // 첫 동작이라 여기서 소리를 연다
          ctx.audio.sfx('greet');
          icon.classList.add('is-playing');
          const stop = () => icon.classList.remove('is-playing');
          ctx.clock.after(5000, stop);
          ctx.clock.after(700, () => ctx.audio.voice('v01').then(() => ctx.clock.after(300, stop)));
        },
      });
      ctx.input.tapTarget(ok, {
        when: 'up',
        onTap() { ctx.audio.unlock({ type: 'pointerup' }); ctx.audio.sfx('tap'); ctx.done(); },
      });
      content.addEventListener('scroll', more, { passive: true });
      lay();
    },
    resize: lay,
    pause() {},
    unmount() {},
  };
}
