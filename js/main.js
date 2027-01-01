// 시작점: 부품을 만들어 잇는다.
import { createAudio } from './core/audio.js';
import { createClock } from './core/clock.js';
import { createFlow } from './core/flow.js';
import { createInput, guardGestures } from './core/input.js';
import { loadRecipe } from './core/recipe.js';
import { createRounds } from './core/rounds.js';
import { createSession } from './core/session.js';
import { basePath, createSettings } from './core/settings.js';
import { createUpdate } from './core/update.js';
import { VERSION } from './core/version.js';
import { createView } from './core/view.js';
import { loadScreen, screenNames } from './screens/registry.js';
import { loadStep } from './steps/registry.js';

const params = new URLSearchParams(location.search);
const test = params.get('test') === '1';

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const setCalm = () => document.documentElement.classList.toggle('reduce-motion', calm.matches);
setCalm();
calm.addEventListener?.('change', setCalm);
guardGestures(document);

let storage = null;
try { storage = window.localStorage; } catch { /* 저장이 막힘: 메모리로만 */ }
const settings = createSettings({ storage, path: basePath(location.pathname) });
let wallShift = 0; // 시험용
const rounds = createRounds(settings, () => Date.now() + wallShift);
const session = createSession();
const clock = createClock(), uiClock = createClock();
const input = createInput();
const view = createView(document.getElementById('app'), { reducedMotion: () => calm.matches });
const audio = createAudio({ onLine: (line) => view.caption(line) }); // 말하는 동안 자막을 띄운다
audio.setEnabled(settings.get('sound'));
audio.setMusicEnabled?.(settings.get('music'));
audio.setIgnoreMute(settings.get('ignoreMute'));

let flow = null;
const update = createUpdate({ version: VERSION, canApply: () => !!flow?.canUpdate });
flow = createFlow({
  view, audio, input, settings, session, rounds, clock, uiClock,
  loadScreen, loadStep, screenNames, loadRecipe,
  loadArt: () => import('./art/index.js'),
  onTitle: () => update.check(),
  updateInfo: update, version: VERSION,
  reload: () => location.reload(),
});

// 소리는 손가락 동작 안에서만 열린다. 뗄 때와 click 양쪽에서 시도하고, 안 되면 다음 톡에서 다시 한다.
for (const t of ['pointerup', 'touchend', 'click', 'keydown']) window.addEventListener(t, (e) => audio.unlock(e), { capture: true, passive: true });
window.addEventListener('keydown', () => flow.touch(), true);

const seen = () => {
  const hide = document.visibilityState === 'hidden';
  flow.setHidden(hide);
  if (!hide) update.check();
};
document.addEventListener('visibilitychange', seen);
window.addEventListener('pagehide', () => flow.setHidden(true));
window.addEventListener('pageshow', (e) => { if (e.persisted) seen(); });

if (test) {
  const speed = +params.get('speed');
  if (speed) clock.speed = speed;
  // 시험용 창구. ?test=1 일 때만 있다.
  window.__kidcook = {
    get state() { return flow.state; },
    get dish() { return flow.dish; },
    clock: {
      get speed() { return clock.speed; }, set speed(v) { clock.speed = v; },
      now: () => clock.now(),
      wall: () => Date.now() + wallShift,
      shiftWall(ms) { wallShift += ms; flow.second(); }, // 쉬는 시간 시험: 기기 시각을 옮긴 것처럼
    },
    settings, session, audio, input, update, rounds,
    goto: (name, opt) => flow.goto(name, opt),
    hidden: (on) => flow.setHidden(on),
  };
}

flow.start().then(() => {
  if (test && params.get('goto')) flow.goto(params.get('goto'), { recipe: params.get('recipe') ?? undefined, variant: +(params.get('variant') ?? 0) });
  audio.load();
  audio.warm();
  update.start();
});
