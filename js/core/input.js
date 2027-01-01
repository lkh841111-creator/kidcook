// 터치. 모든 누르기·끌기·문지르기는 여기를 거친다. 규칙은 부록 7.2.
// 손가락 이벤트는 창 전체에서 듣는다: 누른 물건이 화면에서 사라져도 뗀 것을 놓치지 않는다.
const HOLD_MS = 8000;   // 움직임 없이 잡고 있으면 놓아 준다
const UP_SLOP = 48;     // 뗄 때 이만큼 벗어나도 누른 것으로 본다
const SAME_MS = 40;     // 손바닥이 한꺼번에 여러 점으로 닿은 것은 한 번으로

export function createInput({ win = window, now = () => performance.now(), setT = (f, ms) => setTimeout(f, ms), clearT = (id) => clearTimeout(id) } = {}) {
  const fingers = new Map();  // pointerId → 진행 중인 손가락
  let drag = null;            // 끌고 있는 손가락은 하나뿐
  let blockedUntil = 0, off = 0, lastPointer = -1e9;
  const touchSubs = new Set();

  const blocked = () => off > 0 || now() < blockedUntil;
  const safe = (fn, ...a) => { try { return fn?.(...a); } catch (e) { console.error(e); } };
  const stageOf = (el) => el.closest('.stage') ?? el;
  const at = (f, x, y) => { const r = f.stage.getBoundingClientRect(); return { x: x - r.left, y: y - r.top }; };
  const point = (f) => ({ ...at(f, f.x, f.y), startX: f.sx, startY: f.sy, id: f.id });
  const press = (el, on) => el.classList?.toggle('is-pressed', on);

  function arm(f) { clearT(f.timer); f.timer = setT(() => letGo(f), HOLD_MS); }
  function forget(f) {
    clearT(f.timer);
    if (fingers.get(f.id) === f) fingers.delete(f.id);
    if (drag === f) drag = null;
    if (![...fingers.values()].some((o) => o.el === f.el)) press(f.el, false);
  }
  // 정상으로 뗌
  function finish(f) {
    const dragging = drag === f, p = point(f);
    forget(f);
    if (dragging) safe(f.on.onEnd, p);
    else if (f.kind === 'rub') safe(f.on.onUp, { ...p, extra: f.extra });
    else if (f.kind === 'drag') safe(f.on.onTap, p);
    else if (f.kind === 'tap' && f.on.when === 'up') {
      const r = f.el.getBoundingClientRect();
      if (f.x >= r.left - UP_SLOP && f.x <= r.right + UP_SLOP && f.y >= r.top - UP_SLOP && f.y <= r.bottom + UP_SLOP) safe(f.on.onTap, p);
    } else if (f.kind === 'hold') safe(f.on.onShort, p);
  }
  // 취소: 끌던 물건은 제자리, 눌린 것은 없던 일
  function abort(f) {
    const dragging = drag === f, p = point(f);
    forget(f);
    if (dragging) safe(f.on.onCancel, p);
    else if (f.kind === 'rub') safe(f.on.onUp, { ...p, extra: f.extra, cancelled: true });
  }
  // 너무 오래 잡고 있음: 끌던 것은 그 자리에 놓고, 누르기만 하던 손바닥은 버린다
  function letGo(f) { if (drag === f || f.kind === 'rub') finish(f); else abort(f); }

  function down(e, el, kind, on) {
    if (e.button > 0 || fingers.has(e.pointerId)) return;
    if (blocked()) return;
    const t = now();
    const mine = [...fingers.values()].filter((o) => o.el === el);
    if (mine.some((o) => t - o.t < SAME_MS)) return;
    const f = { id: e.pointerId, el, kind, on, stage: stageOf(el), x: e.clientX, y: e.clientY, t, extra: mine.length > 0 };
    const s = at(f, f.x, f.y);
    f.sx = s.x; f.sy = s.y;
    try { e.target.releasePointerCapture?.(e.pointerId); } catch { /* 잡은 적 없음 */ }
    fingers.set(f.id, f);
    press(el, true);
    if (kind === 'hold') { f.timer = setT(() => { forget(f); safe(on.onHold, point(f)); }, on.ms ?? 2000); return; }
    arm(f);
    if (kind === 'tap' && on.when !== 'up') { safe(on.onTap, point(f)); return; }
    if (kind === 'rub') {
      if (f.extra && on.onTap) { f.kind = 'none'; safe(on.onTap, point(f)); } else safe(on.onDown, { ...point(f), extra: f.extra });
    }
  }
  function move(e) {
    const f = fingers.get(e.pointerId);
    if (!f) return;
    if (e.pointerType === 'mouse' && e.buttons === 0) { finish(f); return; } // 창 밖에서 뗀 마우스
    const d = Math.hypot(e.clientX - (f.ax ?? f.x), e.clientY - (f.ay ?? f.y));
    f.x = e.clientX; f.y = e.clientY;
    if (d > 3 || f.ax === undefined) { f.ax = f.x; f.ay = f.y; if (f.kind !== 'hold') arm(f); }
    if (f.kind === 'rub') { if (!f.extra) safe(f.on.onMove, point(f)); return; }
    if (f.kind !== 'drag') return;
    if (drag === f) { safe(f.on.onMove, point(f)); return; }
    if (drag || f.extra) return; // 동시에 하나, 물건마다 처음 잡은 손가락만. 나머지는 뗄 때 톡이 된다
    const p = point(f);
    if (Math.hypot(p.x - f.sx, p.y - f.sy) >= (f.on.threshold ?? 12)) { drag = f; safe(f.on.onStart, p); if (drag === f) safe(f.on.onMove, p); }
  }

  const seen = () => { lastPointer = now(); };
  const listen = (type, fn) => win.addEventListener(type, fn, { capture: true, passive: true });
  listen('pointerdown', (e) => { seen(); for (const fn of touchSubs) safe(fn, e); });
  listen('pointermove', move);
  listen('pointerup', (e) => {
    seen();
    const f = fingers.get(e.pointerId);
    if (f) { f.x = e.clientX; f.y = e.clientY; finish(f); }
  });
  listen('pointercancel', (e) => { seen(); const f = fingers.get(e.pointerId); if (f) abort(f); });
  win.addEventListener('blur', () => { for (const f of [...fingers.values()]) abort(f); });

  // 키보드(Enter, Space)와 보조기술은 click 만 보낸다. 손가락이 만든 click 은 이미 처리했으므로 버린다.
  function onClick(el, fn) {
    let last = -1e9;
    const h = (e) => {
      const t = now();
      if (e.detail > 0 && t - lastPointer < 1000) return;
      if (t - last < 150 || blocked()) return;
      last = t;
      const r = el.getBoundingClientRect(), s = stageOf(el).getBoundingClientRect();
      const p = { x: r.left + r.width / 2 - s.left, y: r.top + r.height / 2 - s.top, id: -1, keyboard: true };
      safe(fn, { ...p, startX: p.x, startY: p.y });
    };
    el.addEventListener('click', h);
    return () => el.removeEventListener('click', h);
  }
  function attach(el, kind, on, click) {
    const h = (e) => down(e, el, kind, on);
    el.addEventListener('pointerdown', h);
    const un = onClick(el, click);
    return () => {
      el.removeEventListener('pointerdown', h); un();
      for (const f of [...fingers.values()]) if (f.el === el && f.on === on) abort(f);
    };
  }

  const api = {
    // when 'down'(기본): 닿는 순간 / 'up': 뗄 때. 손바닥이 닿아 있어도 다른 손가락의 톡을 받는다.
    tapTarget: (el, on) => attach(el, 'tap', on, on.onTap),
    dragTarget: (el, on) => attach(el, 'drag', on, on.onTap),
    // onTap 을 주면 두 번째 손가락부터는 onTap 으로만 온다. 없으면 onDown/onUp 에 extra:true 로 온다.
    rubTarget: (el, on) => attach(el, 'rub', on, (p) => { if (on.onTap) on.onTap(p); else { on.onDown?.(p); on.onUp?.(p); } }),
    // 보호자용 길게 누르기. 키보드·보조기술의 누르기는 길게 누른 것으로 본다.
    holdTarget: (el, on) => attach(el, 'hold', on, on.onHold),
    // 눌린 손가락을 모두 버린다. 이미 닿아 있던 손가락은 떼었다 다시 대야 한다.
    reset({ keepHold = false } = {}) { for (const f of [...fingers.values()]) if (!keepHold || f.kind !== 'hold') abort(f); },
    // 끌던 물건을 지금 자리에 놓는다(종을 누른 순간 등)
    releaseDrag() { if (drag) finish(drag); },
    get dragging() { return !!drag; },
    block(ms) { blockedUntil = Math.max(blockedUntil, now() + ms); },
    hold(on) { off = Math.max(0, off + (on ? 1 : -1)); }, // 화면을 바꾸는 동안
    get blocked() { return blocked(); },
    onTouch(fn) { touchSubs.add(fn); return () => touchSubs.delete(fn); },
    // 화면 하나가 쓰는 묶음. clear() 하면 모두 풀린다.
    scope() {
      const offs = new Set();
      const wrap = (name) => (el, on) => {
        const un = api[name](el, on);
        const f = () => { offs.delete(f); un(); };
        offs.add(f);
        return f;
      };
      return {
        tapTarget: wrap('tapTarget'), dragTarget: wrap('dragTarget'), rubTarget: wrap('rubTarget'), holdTarget: wrap('holdTarget'),
        reset: api.reset, releaseDrag: api.releaseDrag, block: api.block,
        get dragging() { return !!drag; },
        clear() { for (const f of [...offs]) f(); },
      };
    },
  };
  return api;
}

// 확대, 길게 누르기 메뉴, 화면 끌림을 막는다. 부모 메뉴처럼 스크롤할 곳은 .scroll 을 붙인다.
export function guardGestures(doc = document) {
  const stop = (e) => { if (e.cancelable) e.preventDefault(); };
  const opt = { passive: false, capture: true };
  for (const t of ['gesturestart', 'gesturechange', 'gestureend', 'dblclick', 'contextmenu', 'dragstart', 'selectstart']) doc.addEventListener(t, stop, opt);
  doc.addEventListener('touchmove', (e) => { if (e.touches.length > 1 || !e.target.closest?.('.scroll')) stop(e); }, opt);
  // 톡 한 뒤 바로 누르고 있을 때의 돋보기와 화면 가장자리 뒤로 가기를 막는다. 톡은 포인터 이벤트로 받으므로 잃지 않는다
  doc.addEventListener('touchstart', (e) => { const t = e.target; if (t.closest?.('#app') && !t.closest('.scroll')) stop(e); }, opt);
  // 데스크톱 확인용: 트랙패드 확대
  doc.addEventListener('wheel', (e) => { if (e.ctrlKey) stop(e); }, opt);
}
