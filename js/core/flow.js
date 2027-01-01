// 진행: 상태 전이(부록 9.4), 멈춤, 화면 바꾸기, 도움 시계 연결. 단계의 내용은 모른다.
import { layout, supported } from './layout.js';
import { createClock } from './clock.js';
import { createHint } from './hint.js';
import { mixColor, newDish, resolveRecipe } from './recipe.js';
import { stepRects } from '../steps/registry.js';

export const FINISH_MS = 5000, IDLE_MS = 60000, ROTATE_MS = 300;

// 상태 전이표. info: { guideSeen, resting, recipes, step, steps }
export function nextState(state, event, info = {}) {
  switch (state + ':' + event) {
    case 'BOOT:ready': return !info.guideSeen ? 'GUIDE' : info.resting ? 'REST' : 'TITLE';
    case 'BOOT:fail': return 'ERROR';
    case 'ERROR:retry': return 'BOOT';
    case 'GUIDE:done': return 'TITLE';
    case 'TITLE:done': return info.resting ? 'REST' : info.recipes > 1 ? 'SELECT' : 'STEP';
    case 'SELECT:done': return 'STEP';
    case 'STEP:done': return info.step + 1 < info.steps ? 'STEP' : 'FINISH';
    case 'FINISH:done': return info.resting ? 'REST' : 'TITLE';
    case 'REST:expired': case 'REST:more': return 'TITLE';
    case 'REST:unlocked': case 'REST:end': return 'REST';
  }
  if (event === 'home' && state !== 'BOOT' && state !== 'ERROR') return info.resting ? 'REST' : 'TITLE';
  if (event === 'fail') return 'ERROR';
  return null; // 모르는 사건은 무시
}

// 멈춤 이유 묶음: menu, hidden, rotate, small + idle(60초 무접촉). 모두 사라져야 재개한다.
export function createPauses(onChange) {
  const why = new Set();
  return {
    add(r) { const was = why.size; why.add(r); if (!was) onChange(true); },
    remove(r) { if (why.delete(r) && !why.size) onChange(false); },
    has: (r) => why.has(r),
    get on() { return why.size > 0; },
    list: () => [...why],
  };
}

export function createFlow({
  view, audio, input, settings, session, rounds,
  clock = createClock(), uiClock = createClock(),
  loadScreen, loadStep, screenNames = [], loadRecipe, recipeIds = ['pizza', 'juice', 'cake'], loadArt = async () => ({}),
  onTitle = () => {}, updateInfo = {}, version = '', reload = () => {},
  setT = (f, ms) => setTimeout(f, ms),
}) {
  let state = 'BOOT', step = -1, token = 0, cur = null, overlay = null, small = null;
  let recipes = [], recipe = null, dish = null, art = {}, bootFails = 0;
  const played = new Set(); // 이번에 한 번이라도 끝낸 요리(첫 판에만 손 시범)
  let touchedTitle = false, lastTouch = 0, queued = null, changing = false, rotateJob = 0, goodSize = null;
  const modules = { screen: new Map(), step: new Map() };

  const pauses = createPauses((on) => {
    clock.pause(on);
    audio.setHeld(on);
    view.paused(on);
    call(cur, 'pause', on);
    if (!on && queued) { const q = queued; queued = null; q(); }
  });

  function call(scr, name, ...a) {
    if (!scr?.inst || typeof scr.inst[name] !== 'function') return undefined;
    try { return scr.inst[name](...a); } catch (e) { console.error(`${scr.name}.${name}`, e); return undefined; }
  }

  // ---------- 크기 ----------
  // 화면 부족일 때는 마지막으로 넉넉했던 크기로 뒤 화면을 둔다(가려져 보이지 않음)
  function usable() {
    const s = view.size;
    if (supported(s.W, s.H)) goodSize = s;
    return goodSize ?? { ...s, ...(s.H > s.W ? { W: 375, H: 550 } : { W: 667, H: 320 }) };
  }
  function rectsFor(key, s) {
    const L = layout(s.W, s.H);
    const rects = key === 'parent' ? { ...L.gate, gate: L.gate, menu: L.menu } : L[key] ?? {};
    return [L, rects];
  }
  function sizeCtx(scr, s) {
    const [L, rects] = rectsFor(scr.key, s);
    Object.assign(scr.ctx, { W: s.W, H: s.H, fullW: s.fullW, fullH: s.fullH, safe: s.safe, rects, layout: L });
  }
  function resized(size, rotated) {
    if (rotated) {
      pauses.add('rotate');
      input.block(ROTATE_MS);
      input.reset();
      const job = ++rotateJob;
      setT(() => { if (job === rotateJob) pauses.remove('rotate'); }, ROTATE_MS);
    }
    const ok = supported(size.W, size.H);
    const s = usable();
    for (const scr of [cur, overlay]) if (scr && ok) { sizeCtx(scr, s); call(scr, 'resize', scr.ctx.rects); }
    if (small) { sizeCtx(small, size); call(small, 'resize', small.ctx.rects); }
    if (!ok) openSmall(); else closeSmall();
  }

  // ---------- 화면 만들기 ----------
  function makeScreen({ name, key, create, config = {}, isOverlay = false, onDone, stepCfg = null }) {
    const myClock = (isOverlay ? uiClock : clock).scope(), myInput = input.scope();
    const layer = view.addLayer(name, { overlay: isOverlay });
    const scr = { name, key, layer, clock: myClock, input: myInput, alive: true, finished: false, hint: null, inst: null };
    const ctx = scr.ctx = {
      dish, recipe, art, session, settings, version,
      update: updateInfo,
      audio: isOverlay ? { ...audio, voice: (id) => audio.voice(id, { force: true }) } : audio,
      input: myInput, clock: myClock, hint: null,
      reducedMotion: view.reducedMotion(),
      firstRound: !played.has(recipe?.id), round: session.rounds, weather: art.WEATHERS?.[session.rounds % art.WEATHERS.length],
      setBackground(v, o = {}) { layer.background(v, o); if (scr === cur && lockVisible()) view.lock(true, layer.night); },
      done(result) {
        if (!scr.alive || scr.finished) return;
        scr.finished = true;
        const go = () => { if (scr.alive) onDone(result); };
        if (!isOverlay && pauses.on) queued = go; else go();
      },
      go(to, payload) { if (scr.alive) go(to, payload); },
      openGate: () => { if (scr.alive) openGate(); },
    };
    sizeCtx(scr, name === 'small' ? view.size : usable());
    if (stepCfg) {
      const say = () => {
        // 다음으로 넘어갈 수 있는 상태면 "다음" 문장을 쓴다(③ v06)
        const ready = stepCfg.next && call(scr, 'progress') >= stepCfg.next.enableAt;
        audio.voice((ready && stepCfg.voice?.next) || stepCfg.voice?.hint);
      };
      scr.hint = ctx.hint = createHint({
        now: myClock.now, firstRound: ctx.firstRound,
        intro: stepCfg.hintManual ? null : () => audio.voice(stepCfg.voice?.intro),
        demo: () => call(scr, 'demo'),
        hintVoice: say,
        assist: (n) => { session.assist(); if (n === 1) say(); call(scr, 'assist', n); },
        onTouch: () => call(scr, 'stopDemo'),
        busy: () => input.dragging,
      });
    }
    try {
      scr.inst = create(ctx, config);
      scr.inst.mount(layer.stage);
    } catch (e) { kill(scr); layer.remove(); throw e; }
    return scr;
  }
  // 시계, 터치를 끊는다. 그림은 사라지는 동안 남겨 둔다.
  function kill(scr) {
    if (!scr) return;
    scr.alive = false;
    scr.hint?.stop();
    scr.clock.clear();
    scr.input.clear();
  }
  function bury(scr) { if (!scr) return; call(scr, 'unmount'); scr.layer.remove(); }

  const lockVisible = () => ['TITLE', 'SELECT', 'STEP', 'FINISH', 'REST'].includes(state);

  async function show(opts) {
    const my = ++token, old = cur;
    input.releaseDrag();
    kill(old);
    input.reset({ keepHold: true }); // 보호자가 자물쇠를 누르고 있는 중이면 이어진다
    queued = null;
    changing = true;
    input.hold(true);
    try {
      const mod = opts.load ? await opts.load() : opts;
      if (my !== token) return; // 더 새로운 화면 바꾸기가 old 를 맡는다
      cur = makeScreen({ ...opts, create: mod.create });
    } catch (e) {
      console.error('화면을 열지 못함', opts.name, e);
      if (my === token) { bury(old); cur = null; changing = false; if (opts.name === 'error') view.fatal(); else enter('ERROR'); }
      return;
    } finally { if (my !== token || !cur) input.hold(false); }
    const scr = cur;
    view.lock(lockVisible(), scr.layer.night);
    view.ready();
    if (pauses.on) call(scr, 'pause', true);
    await scr.layer.fadeIn();
    bury(old);
    input.hold(false);
    if (cur !== scr || !scr.alive) return;
    changing = false;
    opts.shown?.(scr);
  }

  const getModule = async (kind, name) => {
    const map = modules[kind];
    if (!map.has(name)) map.set(name, await (kind === 'step' ? loadStep : loadScreen)(name));
    return map.get(name);
  };
  const screen = (name) => () => getModule('screen', name);

  // ---------- 상태 ----------
  function send(event, payload) {
    const to = nextState(state, event, {
      guideSeen: settings.get('guideSeen'), resting: rounds.resting(),
      recipes: recipes.length, step, steps: recipe?.steps.length ?? 0,
    });
    if (to) enter(to, payload, event);
  }

  function enter(to, payload = {}, event = '') {
    const from = state;
    if (from === 'STEP') { if (event === 'done') session.end(clock.now()); else session.cancel(); }
    state = to;
    lastTouch = clock.now();
    pauses.remove('idle');
    const tune = { GUIDE: null, ERROR: null, TITLE: 'title', SELECT: 'title', FINISH: 'party', REST: 'night' }[to];
    if (tune !== undefined) audio.music?.(tune);
    switch (to) {
      case 'BOOT': return boot();
      case 'ERROR':
        audio.stopVoice();
        return show({ name: 'error', key: 'error', load: screen('error'), onDone: retry });
      case 'GUIDE':
        return show({ name: 'guide', key: 'guide', load: screen('guide'), onDone: () => { settings.set('guideSeen', true); send('done'); } });
      case 'TITLE':
        step = -1; dish = null; touchedTitle = false;
        rounds.refresh();
        return show({
          name: 'title', key: 'title', load: screen('title'), config: { calm: from === 'FINISH' || event === 'more' },
          onDone: () => { rounds.refresh(); recipe = recipes[0]; send('done'); },
          shown: () => { if (state === 'TITLE') onTitle(); },
        });
      case 'SELECT':
        return show({
          name: 'select', key: 'select', load: screen('select'), config: { recipes },
          onDone: (id) => { recipe = recipes.find((r) => r.id === id) ?? recipes[0]; send('done'); },
        });
      case 'STEP':
        if (from !== 'STEP') { step = 0; pickVariant(payload.variant); dish = newDish(recipe); } else step++;
        return showStep();
      case 'FINISH':
        if (event === 'done') { rounds.complete(); played.add(recipe.id); }
        return show({
          name: 'finish', key: 'finish', load: screen('finish'), onDone: () => send('done'),
          shown: (scr) => { scr.clock.after(FINISH_MS, () => scr.ctx.done()); if (event === 'done') session.round(); },
        });
      case 'REST':
        return show({
          name: 'rest', key: 'rest', load: screen('rest'), config: { unlocked: event === 'unlocked', again: from === 'REST' },
          onDone: (r) => {
            const what = typeof r === 'string' ? r : r?.type ?? r?.action;
            if (what === 'more') { rounds.more(); send('more'); } else if (what === 'end') { rounds.endToday(); send('end'); }
          },
        });
    }
  }

  // 같은 요리도 판마다 재료와 손님이 바뀐다
  function pickVariant(n) {
    const base = recipes.find((r) => r.id === recipe.id) ?? recipe, plays = settings.get('plays') ?? {};
    recipe = resolveRecipe(base, n ?? plays[base.id] ?? 0);
    if (n === undefined) settings.patch({ plays: { ...plays, [base.id]: (plays[base.id] ?? 0) + 1 } });
  }

  function showStep() {
    const cfg = recipe.steps[step];
    audio.music?.(cfg.music ?? 'cook');
    return show({
      name: cfg.id, key: stepRects(cfg.type), stepCfg: cfg, config: cfg, load: () => getModule('step', cfg.type),
      onDone: () => {
        if (cfg.outStage) dish.stage = cfg.outStage;
        send('done');
      },
      shown: (scr) => {
        session.start(cfg.id, clock.now());
        lastTouch = clock.now();
        scr.clock.every(200, scr.hint.tick);
        // 앞 단계의 "네가 다 했네!" 가 아직 나오는 중이면 조금 기다린다
        Promise.race([audio.voiceIdle(), scr.clock.wait(1500)]).then(() => {
          if (!scr.alive) return;
          if (cfg.hintManual) audio.voice(cfg.voice?.intro); else scr.hint.start();
        });
      },
    });
  }

  async function boot() {
    try {
      const [a, list] = await Promise.all([
        loadArt(), Promise.all(recipeIds.map((id) => loadRecipe(id))),
        ...screenNames.map((n) => getModule('screen', n)),
      ]);
      art = a; recipes = list; recipe = list[0];
      await Promise.all([...new Set(list.flatMap((r) => r.steps.map((s) => s.type)))].map((t) => getModule('step', t)));
      view.setLockArt(art.lock);
    } catch (e) {
      console.error('시작하지 못함', e);
      bootFails++;
      try { art = await loadArt(); } catch { /* 그림도 없음 */ }
      send('fail');
      return;
    }
    bootFails = 0;
    send('ready');
  }
  function retry() {
    // 두 번째부터는 페이지를 새로 연다(브라우저가 실패한 파일을 기억하는 경우)
    if (bootFails >= 2 || bootFails === 0) reload(); else send('retry');
  }

  // ---------- 겹쳐 뜨는 창 ----------
  async function openGate() {
    if (overlay || !lockVisible()) return;
    const mode = state === 'REST' ? 'rest' : 'menu';
    overlay = { name: 'opening' };
    touchedTitle = true;
    input.releaseDrag(); input.reset();
    pauses.add('menu');
    try {
      const mod = await getModule('screen', 'parent');
      overlay = makeScreen({
        name: 'parent', key: 'parent', isOverlay: true, create: mod.create, config: { mode },
        onDone: (r) => {
          const what = typeof r === 'string' ? r : r?.type ?? r?.action;
          closeGate();
          if (mode === 'rest' && what === 'unlocked' && state === 'REST') send('unlocked');
          if (what === 'title' || what === 'home') send('home');
        },
      });
      view.cover(true);
      overlay.layer.fadeIn();
    } catch (e) {
      console.error('부모 메뉴를 열지 못함', e);
      overlay = null; pauses.remove('menu'); view.cover(false);
    }
  }
  function closeGate() {
    if (!overlay?.inst) return;
    const o = overlay;
    overlay = null;
    kill(o); bury(o);
    input.reset();
    view.cover(!!small);
    lastTouch = clock.now();
    pauses.remove('menu');
    if (!view.lockButton.hidden) view.lockButton.focus?.({ preventScroll: true });
  }
  async function openSmall() {
    if (small) return;
    small = { ctx: {}, name: 'opening' };
    input.reset();
    pauses.add('small');
    const mark = small;
    try {
      if (!art.wrap) art = await loadArt(); // 시작 준비가 끝나기 전일 수 있다
      const mod = await getModule('screen', 'small');
      if (small !== mark) return;
      small = makeScreen({ name: 'small', key: 'small', isOverlay: true, create: mod.create, onDone() {} });
      view.cover(true);
      view.ready();
    } catch (e) { console.error('화면 부족 안내를 그리지 못함', e); }
  }
  function closeSmall() {
    if (!small) return;
    const s = small;
    small = null;
    if (s.inst) { kill(s); bury(s); }
    view.cover(!!overlay);
    pauses.remove('small');
  }

  function go(to, payload = {}) {
    if (overlay) closeGate();
    if (to === 'title' || to === 'home') send('home');
    else if (to === 'gate' || to === 'parent') openGate();
    else if (to === 'rest') { if (state === 'REST' && payload.unlocked) send('unlocked'); }
    else console.warn('갈 수 없는 화면', to);
  }

  // ---------- 바깥 사건 ----------
  function touch() {
    lastTouch = clock.now();
    if (state === 'TITLE') touchedTitle = true;
    if (pauses.has('idle')) pauses.remove('idle');
    cur?.hint?.touch();
  }
  input.onTouch(touch);
  view.onResize(resized);
  input.holdTarget(view.lockButton, { ms: 2000, onHold: openGate, onShort: () => view.lockHint() });
  settings.subscribe((k, v) => {
    if (k === 'sound') audio.setEnabled(v);
    if (k === 'music') audio.setMusicEnabled?.(v);
    if (k === 'ignoreMute') audio.setIgnoreMute(v);
  });

  // 1초마다: 60초 무접촉, 쉬는 시간 끝
  function second() {
    if (input.dragging) lastTouch = clock.now(); // 오래 끌고 있는 것은 자리 비움이 아니다
    if (state === 'STEP' && !pauses.on && !changing && clock.now() - lastTouch >= IDLE_MS) pauses.add('idle');
    if (state === 'REST' && !overlay && !small && !changing && !rounds.resting()) send('expired');
  }

  return {
    start() {
      uiClock.scope().every(1000, second);
      if (!supported(view.size.W, view.size.H)) openSmall();
      return boot();
    },
    touch, second,
    setHidden(on) {
      audio.setHidden(on);
      if (on) { input.reset(); pauses.add('hidden'); } else { pauses.remove('hidden'); second(); }
    },
    openGate, closeGate,
    // 업데이트를 적용해도 되는 순간: 시작 화면에 막 들어와 아직 만지기 전
    get canUpdate() { return state === 'TITLE' && !touchedTitle && !overlay && !small && !pauses.on && !changing; },
    get state() { return { name: state, step, stepId: state === 'STEP' ? recipe?.steps[step]?.id : null, screen: cur?.name ?? null, overlay: overlay?.name ?? null, small: !!small, pauses: pauses.list(), changing, recipe: recipe?.id ?? null, variant: recipe?.variant ?? 0, firstRound: !played.has(recipe?.id), progress: state === 'STEP' ? call(cur, 'progress') : undefined, assists: cur?.hint?.assists ?? 0 }; },
    get dish() { return dish; },
    // 시험용(?test=1): 화면이나 단계로 바로 간다. 앞 단계의 결과는 채워 넣는다.
    goto(name, opt = {}) {
      if (overlay) closeGate();
      if (opt.recipe || opt.variant !== undefined) { recipe = recipes.find((r) => r.id === opt.recipe) ?? recipe; pickVariant(opt.variant ?? 0); }
      const i = typeof name === 'number' ? name : recipe.steps.findIndex((s) => s.id === name || s.type === name);
      if (i >= 0) {
        session.cancel();
        step = i - 1;
        dish = opt.dish ?? sampleDish(recipe, i);
        if (i === 0) { state = 'TITLE'; return enter('STEP', { variant: recipe.variant ?? 0 }); }
        state = 'STEP';
        return enter('STEP');
      }
      state = state === 'BOOT' ? 'TITLE' : state;
      return enter(String(name).toUpperCase(), {}, opt.event ?? '');
    },
  };
}

// 앞 단계를 마친 것처럼 채운 요리(시험용)
export function sampleDish(recipe, upTo) {
  const dish = newDish(recipe);
  for (const s of recipe.steps.slice(0, upTo)) {
    if (s.type === 'spread') dish.layers.push({ step: s.id, kind: 'fill', coverage: 1, color: s.color, bakedColor: s.bakedColor });
    if (s.type === 'place') {
      const items = [];
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4, r = 0.2 + 0.45 * Math.sqrt(i / 9);
        items.push({ id: s.items[i % s.items.length], x: +(Math.cos(a) * r).toFixed(3), y: +(Math.sin(a) * r).toFixed(3), rot: (i * 47) % 360 });
      }
      dish.layers.push({ step: s.id, kind: 'items', items });
    }
    if (s.type === 'blend') dish.juice = mixColor(s.items.map((i) => i.color));
    if (s.type === 'pour') dish.cups = Array.from({ length: s.cups }, (_, i) => ({ level: 1, color: dish.juice, garnish: s.garnish[i % s.garnish.length] }));
    if (s.outStage) dish.stage = s.outStage;
  }
  return dish;
}
