// 화면 틀: 층(배경 + 안전 영역 안쪽 stage) 만들기, 크기 재기, 자물쇠. DOM 을 만지는 핵심 코드는 여기뿐이다.
const FADE = 320;

export function createView(app, { reducedMotion = () => false } = {}) {
  const doc = app.ownerDocument, win = doc.defaultView;
  const el = (cls, parent, tag = 'div') => { const n = doc.createElement(tag); n.className = cls; parent?.append(n); return n; };
  const probe = el('safe-probe', app);
  const layers = el('layers', app), top = el('overlays', app);
  const lockStage = el('stage lock-stage', layers);
  lockStage.innerHTML = `<button type="button" class="hit lock" data-hit="lock" aria-label="보호자 메뉴. 2초 동안 길게 누르세요">
    <span class="lock-art"></span><svg class="lock-ring" viewBox="0 0 44 44" aria-hidden="true"><circle cx="22" cy="22" r="20"/></svg></button>
    <p class="lock-hint" role="status" aria-live="polite"></p>`;
  const lockBtn = lockStage.querySelector('.lock'), lockArt = lockStage.querySelector('.lock-art'), hintEl = lockStage.querySelector('.lock-hint');
  lockBtn.hidden = true;
  const capEl = el('caption', lockStage, 'p');
  capEl.setAttribute('aria-live', 'polite');
  let drawLock = null, size = null;

  function measure() {
    const r = app.getBoundingClientRect(), s = win.getComputedStyle(probe);
    const px = (k) => Math.ceil(parseFloat(s[k]) || 0);
    const safe = { t: px('paddingTop'), r: px('paddingRight'), b: px('paddingBottom'), l: px('paddingLeft') };
    const fullW = Math.round(r.width), fullH = Math.round(r.height);
    return { fullW, fullH, safe, W: fullW - safe.l - safe.r, H: fullH - safe.t - safe.b };
  }
  function place(stage) {
    const { safe, W, H } = size;
    Object.assign(stage.style, { left: safe.l + 'px', top: safe.t + 'px', width: W + 'px', height: H + 'px' });
  }

  const alive = new Set();
  function addLayer(name, { overlay = false } = {}) {
    const root = el('layer' + (overlay ? ' layer-overlay' : ''), null);
    root.dataset.layer = name;
    const bg = el('bg', root), stage = el('stage', root);
    if (overlay) top.append(root); else layers.insertBefore(root, lockStage);
    place(stage);
    let draw = null;
    const paint = () => {
      const v = typeof draw === 'function' ? draw(size.fullW, size.fullH, size.safe) : draw;
      if (v == null) return;
      const svg = String(v).trim();
      if (!svg.startsWith('<')) { bg.innerHTML = ''; bg.style.background = svg; return; }
      bg.innerHTML = svg.startsWith('<svg') ? svg
        : `<svg viewBox="0 0 ${size.fullW} ${size.fullH}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${svg}</svg>`;
    };
    const layer = {
      root, bg, stage, night: false,
      background(v, { night = false } = {}) { draw = v; layer.night = night; root.classList.toggle('is-night', night); paint(); },
      place() { place(stage); },
      repaint() { if (typeof draw === 'function') paint(); },
      remove() { alive.delete(layer); root.remove(); },
      fadeIn() {
        root.classList.add('is-entering');
        void root.offsetWidth;
        root.classList.remove('is-entering');
        return new Promise((ok) => win.setTimeout(ok, FADE));
      },
    };
    alive.add(layer);
    return layer;
  }

  // 크기 변화: 회전이면 rotated=true
  const subs = new Set();
  function changed(force) {
    const n = measure(), o = size;
    if (n.fullW < 1 || n.fullH < 1) return;
    if (!force && o && n.W === o.W && n.H === o.H && n.fullW === o.fullW && n.fullH === o.fullH && n.safe.l === o.safe.l && n.safe.t === o.safe.t) return;
    size = n;
    for (const l of alive) l.place();
    place(lockStage);
    // 폭과 높이가 뒤바뀐 경우만 회전으로 본다(Safari 막대가 접히는 것과 구별)
    const rotated = !!o && (o.fullW > o.fullH) !== (n.fullW > n.fullH);
    for (const f of subs) f(size, rotated);
    // 배경은 새 자리(rects)가 정해진 뒤에 그려야 조리대 높이가 맞는다
    for (const l of alive) l.repaint();
  }
  size = measure();
  place(lockStage);
  new win.ResizeObserver(() => changed()).observe(app);
  // iOS 는 회전 뒤 안전 영역 값이 늦게 바뀐다
  const later = () => { changed(); for (const ms of [120, 350, 700]) win.setTimeout(() => changed(), ms); };
  win.addEventListener('resize', later);
  win.addEventListener('orientationchange', later);
  win.addEventListener('pageshow', later);

  let hintTimer = null;
  return {
    addLayer,
    get size() { return size; },
    onResize(fn) { subs.add(fn); return () => subs.delete(fn); },
    lockButton: lockBtn,
    setLockArt(fn) { drawLock = fn; },
    lock(show, night = false) {
      lockBtn.hidden = !show;
      if (!show) hintEl.classList.remove('is-on');
      lockStage.classList.toggle('is-night', night);
      const art = drawLock?.({ night });
      if (art) lockArt.innerHTML = art.trim().startsWith('<svg') ? art : `<svg viewBox="0 0 44 44" aria-hidden="true">${art}</svg>`;
    },
    lockHint() {
      hintEl.textContent = '보호자: 길게 누르세요';
      hintEl.classList.add('is-on');
      win.clearTimeout(hintTimer);
      hintTimer = win.setTimeout(() => { hintEl.classList.remove('is-on'); hintEl.textContent = ''; }, 2000);
    },
    /** 자막. line: { text, who } 또는 null(말이 끝남) */
    caption(line) {
      capEl.classList.toggle('is-on', !!line);
      if (line) { capEl.textContent = line.text; capEl.dataset.who = line.who ?? 'bear'; }
    },
    paused(on) { app.classList.toggle('is-paused', on); },
    // 뒤에 깔린 화면은 키보드와 보조기술이 닿지 않게
    cover(on) { layers.inert = on; },
    ready() { doc.getElementById('splash')?.remove(); win.__kidcookBooted = true; },
    // 오류 화면조차 그릴 수 없을 때: index.html 에 들어 있는 다시 하기
    fatal() { doc.getElementById('boot-fail')?.removeAttribute('hidden'); },
    reducedMotion,
  };
}
