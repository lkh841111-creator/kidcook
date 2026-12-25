// 소리. 효과음과 녹음 음성은 모두 Web Audio 한 곳으로만 낸다.
// 소리가 어떤 이유로 안 나도 게임은 멈추지 않는다: 여기 함수는 예외를 밖으로 던지지 않는다.
import { LINES } from './lines.js';
import { SFX_NAMES, SR, renderSfx } from './sfx.js';

const MAX_VOICES = 12;
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
const quiet = (p) => { try { p?.catch?.(() => {}); } catch { /* 무시 */ } return p; };

export function createAudio({ win = globalThis, base = './assets/audio/' } = {}) {
  const AC = win.AudioContext || win.webkitAudioContext;
  const speech = win.speechSynthesis;
  let ctx = null, master = null, sfxBus = null, voiceBus = null;
  let enabled = true, ignoreMute = false, hidden = false, held = false;
  let unlocked = false, rebuild = false, stuckAt = 0, recovering = null;
  const buffers = new Map();          // 효과음 AudioBuffer (컨텍스트를 새로 만들어도 다시 씀)
  const voices = new Map();           // id → { data, buffer }
  let voiceFiles = {};
  let live = [];                      // 울리는 중인 효과음
  const lastAt = new Map();
  const loops = new Set();
  let speaking = null;                // { id, end, promise }

  // ---------- 컨텍스트 ----------
  function sessionType() {
    try { if (win.navigator?.audioSession) win.navigator.audioSession.type = ignoreMute ? 'playback' : 'ambient'; } catch { /* iOS 17 미만 */ }
  }
  function build() {
    if (!AC) return false;
    const old = ctx;
    if (old) { old.onstatechange = null; live = []; quiet(old.close?.()); }
    ctx = null;
    try {
      sessionType();
      const c = new AC({ latencyHint: 'interactive' });
      master = c.createGain();
      master.gain.value = enabled ? 0.8 : 0;
      const limit = c.createDynamicsCompressor(); // 소리 하나는 그대로, 여러 개가 겹칠 때만 누른다
      limit.threshold.value = -5; limit.knee.value = 4; limit.ratio.value = 14;
      limit.attack.value = 0.003; limit.release.value = 0.18;
      sfxBus = c.createGain(); voiceBus = c.createGain();
      sfxBus.connect(limit); voiceBus.connect(limit); limit.connect(master); master.connect(c.destination);
      c.onstatechange = () => { if (c === ctx && !hidden && unlocked && c.state !== 'running' && c.state !== 'closed') recover(); };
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
  let checking = false, warmed = false, lastUnlock = 0;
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
    // 기기 음성도 첫 동작 안에서 한 번 불러 두어야 이후에 말한다
    if (!warmed && e?.type !== 'pointerup') {
      warmed = true;
      if (speech && !speaking && !Object.keys(voiceFiles).length) {
        try { const u = new win.SpeechSynthesisUtterance(' '); u.volume = 0; speech.speak(u); } catch { /* 무시 */ }
      }
    }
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
      } catch { /* 이 문장만 기기 음성으로 */ }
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
  function duck(on) {
    try { sfxBus?.gain.setTargetAtTime(on ? 0.55 : 1, ctx.currentTime, 0.08); } catch { /* 무시 */ }
  }
  function koVoice() {
    let list = [];
    try { list = speech.getVoices() || []; } catch { /* 무시 */ }
    if (!list.length) return undefined;      // 아직 목록을 모름: lang 만 지정
    const ko = list.filter((v) => /^ko/i.test(v.lang));
    if (!ko.length) return null;             // 한국어 음성이 없음: 조용히 통과
    return ko.find((v) => /yuna|유나/i.test(v.name)) || ko.find((v) => v.localService) || ko[0];
  }

  // 문장 하나. 다 끝나거나, 끊기거나, 낼 수 없으면 resolve 된다(값: 실제로 냈는지).
  function voice(id, { force = false } = {}) {
    const text = LINES[id];
    if (!text) { console.warn('없는 음성', id); return Promise.resolve(false); }
    if (speaking?.id === id) return speaking.promise; // 같은 문장을 겹쳐 부르면 하나로
    stopVoice();
    if (!enabled || hidden || (held && !force) || !unlocked) return Promise.resolve(false);

    let finish;
    const me = { id };
    me.promise = new Promise((ok) => { finish = ok; });
    let timer = null, stopSound = () => {};
    me.end = (played) => {
      if (me.over) return;
      me.over = true;
      clearTimeout(timer);
      stopSound();
      if (speaking === me) { speaking = null; duck(false); }
      finish(played);
    };
    speaking = me;
    const limit = (ms) => { clearTimeout(timer); timer = setTimeout(() => me.end(true), ms); };

    const say = () => {
      if (me.over) return;
      if (!speech || !win.SpeechSynthesisUtterance) return me.end(false);
      const v = koVoice();
      if (v === null) return me.end(false);
      try {
        const u = new win.SpeechSynthesisUtterance(text);
        u.lang = 'ko-KR'; u.rate = 0.9; u.pitch = 1.25; u.volume = 0.9;
        if (v) u.voice = v;
        me.u = u; // 참조를 놓치면 끝 알림이 오지 않는 브라우저가 있다
        u.onend = () => me.end(true);
        u.onerror = () => me.end(false);
        stopSound = () => { u.onend = u.onerror = null; try { speech.cancel(); } catch { /* 무시 */ } };
        // iOS 는 끝 알림을 빠뜨리는 일이 있다. 글자 수로 어림한 시간이 지나면 끝난 것으로 본다.
        limit(1400 + text.length * 190);
        speech.resume?.();
        speech.speak(u);
        duck(true);
      } catch { me.end(false); }
    };

    if (voices.has(id) && ctx) {
      limit(1500); // 풀기가 끝나지 않는 경우
      decode(id).then(async (b) => {
        while (!me.over && ctx?.state !== 'running' && fresh()) await wait(50);
        if (me.over) return;
        if (!b) return say();
        if (ctx?.state !== 'running') return me.end(false);
        try {
          const s = ctx.createBufferSource();
          s.buffer = b; s.connect(voiceBus);
          s.onended = () => me.end(true);
          stopSound = () => { s.onended = null; try { s.stop(); } catch { /* 무시 */ } };
          limit(b.duration * 1000 + 500);
          s.start();
          duck(true);
        } catch { me.end(false); }
      });
    } else if (cancelled && Date.now() - cancelled < 80) {
      limit(1500); setTimeout(say, 80); // cancel 직후의 speak 는 버려지는 일이 있다
    } else say();
    return me.promise;
  }
  let cancelled = 0;
  function stopVoice() {
    if (!speaking) return;
    if (speaking.u) cancelled = Date.now();
    speaking.end(false);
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
      if (ok) { prepare(); sfx('greet', { pitch: 1 }); } else stuck();
      return ok;
    },
    setEnabled(b) {
      enabled = !!b;
      if (!enabled) stopVoice();
      try { master?.gain.setTargetAtTime(enabled ? 0.8 : 0, ctx.currentTime, 0.03); } catch { /* 무시 */ }
    },
    setIgnoreMute(b) { ignoreMute = !!b; sessionType(); },
    // 놀이가 멈춘 동안: 반복 소리와 음성만 끈다(부모 메뉴의 효과음 시험은 가능)
    setHeld(b) { held = !!b; if (held) stopVoice(); for (const l of loops) l.level(); },
    // 앱이 가려짐 / 돌아옴
    setHidden(b) {
      if (b) { hidden = true; stopVoice(); quiet(ctx?.suspend?.()); } else { hidden = false; if (ctx) recover(); }
    },
    // 놀이 시작 전에 효과음을 조금씩 계산해 둔다
    async warm() { for (const n of SFX_NAMES) { try { renderSfx(n); } catch (e) { console.warn(e); } await wait(0); } },
    state: () => ({
      supported: !!AC, unlocked, enabled, ignoreMute, needTap: rebuild,
      context: ctx?.state ?? 'none', time: ctx?.currentTime ?? 0,
      voice: Object.keys(voiceFiles).length ? 'files' : speech ? 'speech' : 'none', speaking: speaking?.id ?? null,
    }),
  };
  return api;
}
