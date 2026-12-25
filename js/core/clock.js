// 활동 시계. 멈춤 동안 흐르지 않는 시간과 타이머를 준다.
// createClock 은 하나만 만들고, 화면마다 scope() 를 받아 쓴다(화면이 사라지면 clear()).
const MAX_WAIT = 1000;  // 최소 1초마다 깨어나 시간을 맞춘다
const MAX_JUMP = 3000;  // 기기가 잠들어 한꺼번에 흐른 시간은 놀이 시간으로 세지 않는다

export function createClock({
  real = () => performance.now(),
  setT = (f, ms) => setTimeout(f, ms),
  clearT = (id) => clearTimeout(id),
} = {}) {
  let t = 0, last = real(), paused = false, speed = 1, timer = null, running = false;
  const tasks = new Set();

  function sync() {
    const r = real();
    let d = r - last;
    last = r;
    if (paused || d <= 0) return;
    if (d > MAX_JUMP) d = MAX_WAIT;
    t += d * speed;
  }
  function plan() {
    if (timer !== null) { clearT(timer); timer = null; }
    if (paused || running || !tasks.size) return;
    let next = Infinity;
    for (const k of tasks) next = Math.min(next, k.at);
    const wait = Math.min(MAX_WAIT, Math.max(0, (next - t) / speed));
    timer = setT(tick, wait);
  }
  function tick() {
    timer = null;
    sync();
    running = true;
    const due = [...tasks].filter((k) => k.at <= t + 0.5).sort((a, b) => a.at - b.at || a.n - b.n);
    for (const k of due) {
      if (paused) break;            // 앞 콜백이 멈췄으면 나머지는 재개 뒤에
      if (!tasks.has(k)) continue;  // 앞 콜백이 취소함
      if (k.every) k.at = Math.max(k.at + k.every, t); else tasks.delete(k);
      try { k.fn(); } catch (e) { console.error(e); }
    }
    running = false;
    plan();
  }
  let n = 0;
  function add(ms, fn, every) {
    sync();
    const k = { at: t + Math.max(0, ms), fn, every: every ? Math.max(10, ms) : 0, n: n++ };
    tasks.add(k);
    plan();
    return k;
  }
  const drop = (k) => { if (tasks.delete(k)) plan(); };
  const now = () => { sync(); return t; };

  function scope() {
    const mine = new Set();
    let dead = false;
    const reg = (ms, fn, every) => {
      if (dead) return () => {};
      const k = add(ms, () => { if (!every) mine.delete(k); fn(); }, every);
      mine.add(k);
      return () => { mine.delete(k); drop(k); };
    };
    return {
      after: (ms, fn) => reg(ms, fn, false),   // 취소 함수를 돌려준다
      every: (ms, fn) => reg(ms, fn, true),
      wait: (ms) => new Promise((ok) => reg(ms, ok, false)),
      now,
      get paused() { return paused; },
      clear() { dead = true; for (const k of mine) drop(k); mine.clear(); },
    };
  }

  return {
    now, scope,
    pause(on) { on = !!on; if (on === paused) return; sync(); paused = on; last = real(); plan(); },
    get paused() { return paused; },
    get speed() { return speed; },
    set speed(v) { sync(); speed = Math.max(0.1, Math.min(200, +v || 1)); plan(); },
  };
}
