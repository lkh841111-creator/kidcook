// 12a 오류(파일을 받지 못함), 12b 화면 부족
import { smallMode } from '../core/layout.js';
const put = (el, r) => Object.assign(el.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' });

function error(ctx) {
  const { art } = ctx;
  let root, text, bear, retry;
  function lay() {
    const { bear: b, retry: r } = ctx.rects;
    put(bear, b);
    put(retry, r);
    // 글은 곰 위의 빈자리. 아주 낮은 가로 창에서는 한 줄로
    put(text, { x: 16, y: Math.max(4, b.y - 102), w: ctx.W - 32, h: Math.min(b.y - 8, 98) });
    root.classList.toggle('is-low', b.y < 56);
  }
  return {
    mount(el) {
      root = el;
      root.dataset.screen = 'error';
      root.classList.add('sc-adult');
      ctx.setBackground('#E3EEF2');
      root.innerHTML = `<div class="er-text" role="alert"><h1 class="jua">파일을 받지 못했어요</h1><p>인터넷 연결을 확인한 뒤 눌러 주세요.</p></div>
        <span class="er-bear an-wave">${art.wrap(art.bear('base', 'wave'), art.VB.bear, { label: '손을 흔드는 곰' })}</span>
        <button type="button" class="hit er-retry" data-hit="retry" aria-label="다시 하기">${art.wrap(art.retryIcon(), art.VB.retryIcon)}<span class="jua">다시 하기</span></button>`;
      [text, bear, retry] = root.children;
      ctx.input.tapTarget(retry, {
        when: 'up',
        onTap() { retry.classList.add('is-busy'); ctx.audio.sfx('tap'); ctx.done(); },
      });
      lay();
    },
    resize: lay, pause() {}, unmount() {},
  };
}

function small(ctx) {
  const { art } = ctx;
  let root;
  const lay = () => { root.dataset.mode = smallMode(ctx.W, ctx.H); };
  return {
    mount(el) {
      root = el;
      root.dataset.screen = 'small';
      root.classList.add('sc-adult');
      ctx.setBackground('#E3EEF2');
      root.innerHTML = `<div class="sm" role="alert"><h1 class="jua">화면이 조금 작아요</h1><div class="sm-cols">
        <div><i style="width:200px;height:70px">${art.wrap(art.phonesPic(), art.VB.phonesPic)}</i><p>휴대전화는 돌리거나<br>홈 화면 아이콘으로 열어 주세요.</p></div>
        <div><i style="width:130px;height:80px">${art.wrap(art.padPic(), art.VB.padPic)}</i><p>아이패드는 창을 넓혀 주세요.</p></div></div></div>`;
      lay();
    },
    resize: lay, pause() {}, unmount() {},
  };
}

export const create = (ctx, config = {}) => (config.kind === 'small' ? small(ctx) : error(ctx));
