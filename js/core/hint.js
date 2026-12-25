// 도움 시계 (부록 7.1). 진전이 있을 때만 0 으로 돌아간다.
//  시작: intro(), 첫 판이면 demo()  /  8초: hintVoice()+demo()  /  20초, 이후 15초마다: assist(n)
//  n 은 마지막 진전 뒤 곰이 대신 한 횟수(1,2,…). ③ 은 n=1 에 종을 가리키고 n=2 에 종을 친다.
// now 는 멈춤 동안 흐르지 않는 시계여야 하고, tick() 을 자주(0.1~0.25초) 불러 준다.
export function createHint({
  demo, assist, intro, hintVoice, onTouch, busy = () => false,
  firstRound = false, demoAt = 8, assistAt = 20, repeat = 15, now,
}) {
  let started = false, stopped = false, base = 0, held = 0, holdFrom = 0;
  let demoed = false, streak = 0, inAssist = false;
  let early = 0; // 시작 전에: 1 만졌다, 2 진전이 있었다. 이미 하고 있는 아이에게 시범으로 끼어들지 않는다
  const api = {
    assists: 0,
    start() {
      if (started || stopped) return;
      started = true;
      if (held) holdFrom = now();
      reset();
      if (early < 2) intro?.();
      if (firstRound && !early) demo?.();
    },
    progress() {
      if (inAssist) return; // 곰이 한 동작은 진전이 아니다
      if (!started) { early = 2; return; }
      reset();
    },
    touch() { if (stopped) return; if (started) onTouch?.(); else early ||= 1; },
    // 단계가 스스로 시계를 잠시 세울 때(연출 중). 겹쳐 부를 수 있다.
    pause(on) {
      if (on) { if (held++ === 0) holdFrom = now(); }
      else if (held > 0 && --held === 0 && started) base += now() - holdFrom;
    },
    stop() { stopped = true; },
    get idle() { return !started ? 0 : (held ? holdFrom : now()) - base; },
    get running() { return started && !stopped; },
    tick() {
      if (!started || stopped || held) return;
      const s = (now() - base) / 1000;
      if (!demoed && s >= demoAt && s < assistAt && !busy()) { demoed = true; hintVoice?.(); demo?.(); }
      const due = s < assistAt ? 0 : 1 + Math.floor((s - assistAt) / repeat);
      if (due > streak) {
        streak = due; demoed = true;
        api.assists++;
        inAssist = true;
        try { assist?.(streak); } finally { inAssist = false; }
      }
    },
  };
  function reset() { base = now(); if (held) holdFrom = base; demoed = false; streak = 0; }
  return api;
}
