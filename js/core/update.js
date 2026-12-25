// 오프라인 저장과 업데이트(부록 10장). 새 버전은 시작 화면에 막 들어와 아직 만지기 전에만 적용한다.
export function createUpdate({ win = window, canApply = () => false, version = '', minGap = 60000 } = {}) {
  const sw = win.navigator?.serviceWorker;
  let reg = null, applying = false, swapped = false, lastCheck = 0;
  let info = { supported: !!sw && win.isSecureContext, offlineReady: false, waiting: false, version };
  const subs = new Set();
  const set = (o) => { info = { ...info, ...o }; for (const f of subs) f(info); };

  // 저장분이 모두 있는지 직접 묻는다
  function ask() {
    const w = reg?.active;
    if (!w) return Promise.resolve(false);
    return new Promise((ok) => {
      const ch = new win.MessageChannel(), t = win.setTimeout(() => ok(false), 3000);
      ch.port1.onmessage = (e) => { win.clearTimeout(t); ok(!!e.data?.ready); };
      w.postMessage({ type: 'STATUS' }, [ch.port2]);
    });
  }
  async function refresh() {
    const ready = await ask().catch(() => false);
    set({ offlineReady: ready, waiting: !!reg?.waiting });
    return info;
  }
  function watch(w) {
    if (!w) return;
    const on = () => {
      if (w.state === 'installed' && reg.active) { set({ waiting: true }); tryApply(); }
      if (w.state === 'activated') refresh();
    };
    w.addEventListener('statechange', on);
    on();
  }
  function tryApply() {
    if (!canApply()) return false;
    if (swapped) { win.location.reload(); return true; }
    const w = reg?.waiting;
    // 첫 설치에는 이전 버전이 없으므로 새로고침할 일이 없다
    if (!w || !reg.active || applying) return false;
    applying = true;
    w.addEventListener('statechange', () => {
      if (w.state === 'redundant') applying = false;
      if (w.state !== 'activated') return;
      // 교체를 기다리는 사이 아이가 시작했으면 다음 시작 화면에서 새로 연다
      applying = false; swapped = true;
      tryApply();
    });
    w.postMessage({ type: 'SKIP_WAITING' });
    return true;
  }
  async function register() {
    if (!info.supported) return;
    try {
      reg = await sw.register('./sw.js', { scope: './', updateViaCache: 'none' });
      lastCheck = Date.now();
      reg.addEventListener('updatefound', () => watch(reg.installing));
      if (reg.installing) watch(reg.installing);
      await refresh();
      tryApply();
    } catch (e) { console.warn('오프라인 준비 실패', e); }
  }
  return {
    start: register,
    // 앱이 다시 보일 때와 시작 화면에 들어올 때
    check({ force = false } = {}) {
      if (!info.supported) return;
      if (tryApply()) return;
      if (!force && Date.now() - lastCheck < minGap) return;
      lastCheck = Date.now();
      // 첫 설치가 실패했으면 처음부터 다시
      if (!reg || !(reg.installing || reg.waiting || reg.active)) { register(); return; }
      reg.update().catch(() => {}); // 인터넷이 없으면 다음에
    },
    // 부모 메뉴용: { supported, offlineReady, waiting, version }
    status: () => info,
    refresh,
    subscribe(fn) { subs.add(fn); return () => subs.delete(fn); },
  };
}
