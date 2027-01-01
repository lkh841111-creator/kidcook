// 소리. 효과음, 말(녹음 또는 옹알이), 배경음악을 모두 Web Audio 한 곳으로만 낸다.
// 소리가 어떤 이유로 안 나도 게임은 멈추지 않는다: 여기 함수는 예외를 밖으로 던지지 않는다.
import { BABBLE_SR, babble } from './babble.js';
import { LINES, WHO } from './lines.js';
import { MUSIC_LEVEL, createMusic } from './music.js';
import { SFX_NAMES, SR, renderSfx } from './sfx.js';

const MAX_VOICES = 12;       // 효과음만 센다. 배경음악은 따로
const CAPTION_MS = 1800;     // 말이 끝난 뒤 자막이 남는 시간
const LINE_IDS = Object.keys(LINES);
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
const quiet = (p) => { try { p?.catch?.(() => {}); } catch { /* 무시 */ } return p; };

export function createAudio({ win = globalThis, base = './assets/audio/', onLine = () => {} } = {}) {
  const AC = win.AudioContext || win.webkitAudioContext;
  let ctx = null, master = null, sfxBus = null, voiceBus = null, musicBus = null;
  let enabled = true, musicOn = true, ignoreMute = false, hidden = false, held = false;
  let unlocked = false, rebuild = false, stuckAt = 0, recovering = null;
  const buffers = new Map();          // 효과음 AudioBuffer (컨텍스트를 새로 만들어도 다시 씀)
  const voices = new Map();           // id → { data, buffer }
  let voiceFiles = {};
  let live = [];                      // 울리는 중인 효과음
  const lastAt = new Map();
  const loops = new Set();
  const talk = new Map();             // id → 옹알이 AudioBuffer
  let speaking = null;                // { id, end, promise }
  const music = createMusic({
    getCtx: () => ctx, getOut: () => musicBus,
    allowed: () => enabled && musicOn && !hidden && !held && unlocked && ctx?.state === 'running',
  });

  // ---------- 컨텍스트 ----------
  function sessionType() {
    try { if (win.navigator?.audioSession) win.navigator.audioSession.type = ignoreMute ? 'playback' : 'ambient'; } catch { /* iOS 17 미만 */ }
  }
  function build() {
    if (!AC) return false;
    const old = ctx;
    if (old) { old.onstatechange = null; live = []; speaking?.end(false); music.update(true); quiet(old.close?.()); }
    ctx = null;
    try {
      sessionType();
      const c = new AC({ latencyHint: 'interactive' });
      master = c.createGain();
      master.gain.value = enabled ? 0.8 : 0;
      const limit = c.createDynamicsCompressor(); // 소리 하나는 그대로, 여러 개가 겹칠 때만 누른다
      limit.threshold.value = -5; limit.knee.value = 4; limit.ratio.value = 14;
      limit.attack.value = 0.003; limit.release.value = 0.18;
      sfxBus = c.createGain(); voiceBus = c.createGain(); musicBus = c.createGain();
      musicBus.gain.value = MUSIC_LEVEL;
      sfxBus.connect(limit); voiceBus.connect(limit); musicBus.connect(limit); limit.connect(master); master.connect(c.destination);
      c.onstatechange = () => { if (c === ctx) music.update(); if (c === ctx && !hidden && unlocked && c.state !== 'running' && c.state !== 'closed') recover(); };
      ctx = c;
      rebuild = false;
      for (const l of loops) l.start();
      return true;
    } catch (e) { console.warn('소리 준비 실패', e); return false; }
  }
  // 동작 안에서 아주 짧은 무음을 내야 iOS 가 잠금을 푼다
  function nudge() {
    try {
      const s = ctx.createBufferSource();
      s.buffer = ctx.createBuffer(1, 1, 22050);
      s.connect(ctx.destination); s.start(0);
    } catch { /* 무시 */ }
  }
  const stuck = () => { stuckAt = ctx?.currentTime ?? 0; rebuild = true; };
  // 상태가 running 이고 시간이 실제로 흐르는지
  async function healthy(ms = 250) {
    if (!ctx) return false;
    const c = ctx, a = c.currentTime;
    await wait(ms);
    return c === ctx && c.state === 'running' && c.currentTime > a;
  }
  // 복귀 3단계: ① resume ② 멈췄다 다시 켜기 ③ 다음 톡에서 새로 만들기
  function recover() {
    if (!ctx || hidden || recovering) return recovering;
    recovering = (async () => {
      quiet(ctx.resume());
      if (await healthy()) return true;
      if (hidden || !ctx) return false;
      await Promise.race([quiet(ctx.suspend()), wait(200)]).catch(() => {});
      if (hidden || !ctx) return false;
      quiet(ctx.resume());
      if (await healthy()) return true;
      if (!hidden) stuck();
      return false;
    })().catch(() => false).finally(() => { recovering = null; });
    return recovering;
  }
  // 사용자 동작(touchend, click)마다 부른다. 실패해도 그냥 지나간다.
  let checking = false, lastUnlock = 0;
  const fresh = () => Date.now() - lastUnlock < 600; // 방금 잠금을 풀어 곧 소리가 날 때
  function unlock(e) {
    if (win.document?.hidden) return;
    hidden = false;
    lastUnlock = Date.now();
    // 늦게 살아났으면 새로 만들지 않는다(느린 기기에서 끝없이 다시 만드는 일을 막음)
    if (rebuild && ctx?.state === 'running' && ctx.currentTime > stuckAt) rebuild = false;
    if (!ctx || rebuild) { if (!build()) return; }
    const first = !unlocked;
    if (ctx.state !== 'running' || first) {
      quiet(ctx.resume());
      nudge();
      if (!checking) {
        checking = true;
        const c = ctx;
        healthy(600).then((ok) => {
          checking = false;
          if (ok) { unlocked = true; prepare(); } else if (c === ctx && !hidden) { unlocked = true; stuck(); }
        });
      }
    }
    unlocked = true;
    music.update();
  }
  function prepare() {
    for (const id of voices.keys()) decode(id);
  }

  // ---------- 효과음 ----------
  function bufferOf(name) {
    if (!buffers.has(name)) {
      const x = renderSfx(name);
      const b = ctx.createBuffer(1, x.length, SR);
      b.getChannelData(0).set(x);
      buffers.set(name, b);
    }
    return buffers.get(name);
  }
  const canPlay = () => enabled && !hidden && ctx && unlocked && (ctx.state === 'running' || fresh());

  function sfx(name, { pitch, gain = 1 } = {}) {
    try {
      if (!SFX_NAMES.includes(name)) { console.warn('없는 효과음', name); return; }
      if (!canPlay()) return;
      const t = ctx.currentTime;
      if (t - (lastAt.get(name) ?? -1) < 0.035) return; // 손바닥처럼 한꺼번에 닿은 경우
      lastAt.set(name, t);
      live = live.filter((s) => !s.done);
      if (live.length >= MAX_VOICES) { const o = live.shift(); try { o.stop(t + 0.02); } catch { /* 무시 */ } }
      const s = ctx.createBufferSource(), g = ctx.createGain();
      s.buffer = bufferOf(name);
      s.playbackRate.value = pitch ?? 1 + (Math.random() - 0.5) * 0.05; // 연타가 기계처럼 들리지 않게
      g.gain.value = Math.max(0, Math.min(1, gain));
      s.connect(g); g.connect(sfxBus);
      s.onended = () => { s.done = true; };
      s.start(t);
      live.push(s);
    } catch (e) { console.warn('효과음 실패', name, e); }
  }

  // 반복 소리. 돌려받은 함수를 부르면 멈춘다. 아직 소리가 안 열렸으면 열릴 때 시작한다.
  function loop(name, { gain = 1, pitch = 1 } = {}) {
    let src = null, g = null;
    const l = {
      start() {
        try {
          src = ctx.createBufferSource(); g = ctx.createGain();
          src.buffer = bufferOf(name); src.loop = true; src.playbackRate.value = pitch;
          g.gain.value = 0;
          src.connect(g); g.connect(sfxBus); src.start();
          l.level();
        } catch (e) { console.warn('반복 소리 실패', name, e); }
      },
      level() { if (g) g.gain.setTargetAtTime(held ? 0 : gain, ctx.currentTime, 0.06); },
    };
    loops.add(l);
    if (ctx) l.start();
    return () => {
      if (!loops.delete(l) || !g) return;
      try { g.gain.setTargetAtTime(0, ctx.currentTime, 0.05); src.stop(ctx.currentTime + 0.3); } catch { /* 무시 */ }
    };
  }

  // ---------- 음성 ----------
  const notify = (line) => { try { onLine(line); } catch (e) { console.warn('자막 실패', e); } };
  let capTimer = null;
  function caption(id) { clearTimeout(capTimer); notify({ id, text: LINES[id], who: WHO[id] ?? 'bear' }); }
  // ms 뒤에 자막을 내린다. 그 사이 다음 문장이 오면 그대로 이어진다.
  function uncaption(ms = CAPTION_MS) { clearTimeout(capTimer); capTimer = null; if (ms) { capTimer = setTimeout(() => { capTimer = null; notify(null); }, ms); } else notify(null); }

  async function load() {
    try {
      const res = await win.fetch(base + 'voice.json');
      const json = res.ok ? await res.json() : {};
      voiceFiles = json.files ?? {};
    } catch { voiceFiles = {}; }
    await Promise.all(Object.entries(voiceFiles).map(async ([id, file]) => {
      try {
        const res = await win.fetch(base + file);
        if (res.ok) voices.set(id, { data: await res.arrayBuffer(), buffer: null });
      } catch { /* 이 문장만 옹알이로 */ }
    }));
    if (ctx && unlocked) prepare();
  }
  function decode(id) {
    const v = voices.get(id);
    if (!v || !ctx) return Promise.resolve(null);
    if (v.buffer) return Promise.resolve(v.buffer);
    return (v.job ??= new Promise((ok) => {
      const done = (b) => { v.buffer = b; v.job = null; if (b) v.data = null; ok(b); };
      try {
        const p = ctx.decodeAudioData(v.data.slice(0), done, () => done(null));
        p?.catch?.(() => done(null));
      } catch { done(null); }
    }));
  }
  // 말하는 동안 효과음은 조금, 음악은 많이 줄인다
  function duck(on) {
    try {
      const t = ctx.currentTime;
      sfxBus.gain.setTargetAtTime(on ? 0.6 : 1, t, 0.08);
      musicBus.gain.setTargetAtTime(on ? MUSIC_LEVEL * 0.45 : MUSIC_LEVEL, t, on ? 0.08 : 0.35);
    } catch { /* 무시 */ }
  }
  const pcm = new Map(); // 소리가 열리기 전에 미리 계산한 옹알이
  const talkPcm = (id) => { if (!pcm.has(id)) pcm.set(id, babble(LINES[id], WHO[id])); return pcm.get(id); };
  function talkOf(id) {
    if (!talk.has(id)) {
      const x = talkPcm(id), b = ctx.createBuffer(1, x.length, BABBLE_SR);
      b.getChannelData(0).set(x);
      talk.set(id, b);
      pcm.delete(id);
    }
    return talk.get(id);
  }

  // 문장 하나. 다 끝나거나, 끊기거나, 낼 수 없으면 resolve 된다(값: 실제로 냈는지).
  // 소리를 낼 수 없어도 자막은 띄운다. 자막은 말보다 조금 더 남지만 promise 는 기다리지 않는다.
  function voice(id, { force = false } = {}) {
    if (!LINES[id]) { console.warn('없는 음성', id); return Promise.resolve(false); }
    if (speaking?.id === id) return speaking.promise; // 같은 문장을 겹쳐 부르면 하나로
    speaking?.end(false);
    if (hidden || (held && !force)) return Promise.resolve(false);
    caption(id);
    if (!enabled || !unlocked || !ctx) { uncaption(CAPTION_MS + LINES[id].length * 70); return Promise.resolve(false); }

    let finish;
    const me = { id };
    me.promise = new Promise((ok) => { finish = ok; });
    let timer = null, stopSound = () => {};
    me.end = (played) => {
      if (me.over) return;
      me.over = true;
      clearTimeout(timer);
      stopSound();
      if (speaking === me) { speaking = null; duck(false); uncaption(); }
      finish(played);
    };
    speaking = me;
    const limit = (ms) => { clearTimeout(timer); timer = setTimeout(() => me.end(true), ms); };
    limit(1500); // 파일 풀기가 끝나지 않는 경우
    (async () => {
      const b = (voices.has(id) && await decode(id)) || (me.over ? null : talkOf(id));
      while (!me.over && ctx?.state !== 'running' && fresh()) await wait(50);
      if (me.over) return;
      if (ctx?.state !== 'running') return me.end(false);
      const s = ctx.createBufferSource(), g = ctx.createGain(), c = ctx;
      s.buffer = b; s.connect(g); g.connect(voiceBus);
      s.onended = () => me.end(true);
      stopSound = () => { s.onended = null; try { g.gain.setTargetAtTime(0, c.currentTime, 0.012); s.stop(c.currentTime + 0.06); } catch { /* 무시 */ } };
      limit(b.duration * 1000 + 500); // 끝 알림이 빠지는 경우
      s.start();
      duck(true);
    })().catch((e) => { console.warn('음성 실패', id, e); me.end(false); });
    return me.promise;
  }
  function stopVoice() {
    speaking?.end(false);
    if (capTimer) uncaption(0);
  }

  const api = {
    load, unlock, sfx, loop, voice, stopVoice,
    // 지금 말하는 문장이 끝날 때까지(없으면 바로)
    voiceIdle: () => speaking?.promise ?? Promise.resolve(true),
    // 부모 메뉴 "소리 다시 켜기": 버튼을 누른 동작 안에서 부른다. 살아났으면 true.
    async restart() {
      hidden = false; unlocked = true;
      stopVoice();
      if (!build()) return false;
      quiet(ctx.resume());
      nudge();
      const ok = await healthy(300);
      if (ok) { prepare(); music.update(); sfx('greet', { pitch: 1 }); } else stuck();
      return ok;
    },
    setEnabled(b) {
      enabled = !!b;
      if (!enabled) speaking?.end(false); // 자막은 읽을 만큼 남는다
      music.update();
      try { master?.gain.setTargetAtTime(enabled ? 0.8 : 0, ctx.currentTime, 0.03); } catch { /* 무시 */ }
    },
    /** 배경음악: title cook bake party night, null 은 끔. 같은 이름이면 이어서 */
    music: (name) => music.play(name),
    setMusicEnabled(b) { musicOn = !!b; music.update(); },
    setIgnoreMute(b) { ignoreMute = !!b; sessionType(); },
    // 놀이가 멈춘 동안: 반복 소리, 말, 자막, 음악을 끈다(부모 메뉴의 효과음 시험은 가능)
    setHeld(b) { held = !!b; if (held) stopVoice(); for (const l of loops) l.level(); music.update(); },
    // 앱이 가려짐 / 돌아옴
    setHidden(b) {
      if (b) { hidden = true; stopVoice(); music.update(true); quiet(ctx?.suspend?.()); } else { hidden = false; if (ctx) recover(); music.update(); }
    },
    // 소리를 조금씩 미리 계산해 둔다. 한 번에 하나씩, 사이사이 화면이 그려지게 쉰다.
    async warm() {
      const rest = () => wait(4);
      const jobs = [...['greet', 'tada', 'tap', 'soft'].map((n) => () => renderSfx(n)), () => talkPcm('v01'), () => talkPcm('v14'),
        ...SFX_NAMES.map((n) => () => renderSfx(n)),
        ...LINE_IDS.filter((id) => !voiceFiles[id]).map((id) => () => { if (!talk.has(id)) talkPcm(id); })];
      for (const job of jobs) { try { job(); } catch (e) { console.warn(e); } await rest(); }
      try { await music.warm(rest); } catch (e) { console.warn(e); }
    },
    state: () => ({
      supported: !!AC, unlocked, enabled, ignoreMute, needTap: rebuild,
      context: ctx?.state ?? 'none', time: ctx?.currentTime ?? 0,
      voice: LINE_IDS.every((id) => voiceFiles[id]) ? 'files' : Object.keys(voiceFiles).length ? 'mixed' : 'babble', speaking: speaking?.id ?? null,
      music: music.state(), musicEnabled: musicOn,
    }),
  };
  return api;
}
