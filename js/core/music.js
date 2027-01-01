// 배경음악. 선율, 화음, 악기 모두 이 놀이를 위해 지었고 코드가 연주한다(파일 없음).
// 위쪽은 브라우저 없이 시험하는 순수 계산, 아래 createMusic 만 Web Audio 를 쓴다.
import { rng } from './sfx.js';

export const MUSIC_SR = 22050;
const TAU = Math.PI * 2;

// ---------- 악보 ----------
// 마디는 | 로 나누고, 토막은 음이름:길이(8분음표 단위, 없으면 1). - 는 쉼표.
// A(8마디) → A2(같은 화음, 다른 가락) → B → A2 로 32마디가 한 바퀴. 바퀴마다 편성이 달라진다.
export const SONGS = {
  // 밝고 통통
  title: {
    bpm: 104, beats: 4, swing: 0.1, gain: 1, strum: [[0, 0.9], [2, 0.6], [3, 0.5], [5, 0.55], [6, 0.7]], bass: [[0, 0, 3], [4, 7, 3]],
    A: ['C | Am | F | G | C | Am | F G | C',
      'G5:2 E5 G5 A5:2 G5:2 | E5:2 C5 E5 A5:2 E5:2 | A4 C5 F5:2 E5 D5 C5:2 | D5:3 B4 D5:4 | G5:2 E5 G5 C6:2 G5:2 | A5:2 E5 A5 G5:2 E5:2 | F5 E5 D5:2 B4:2 D5:2 | C5:4 -:4'],
    A2: ['C | Am | F | G | C | Am | F G | C',
      'G5 A5 G5 E5 C6:2 G5:2 | C6:2 A5 E5 A5:2 E5:2 | F5:2 A5 F5 C5:2 F5:2 | G5 F5 D5 B4 G4:2 -:2 | E5:2 G5 E5 C5:2 E5:2 | A5 G5 E5 C5 A4:2 C5:2 | F5 A5 F5:2 D5:2 B4:2 | C5:2 E5 G5 C6:2 -:2'],
    B: ['F | C | G | C | F | Am | Dm | G',
      'A5:3 G5 F5:2 C5:2 | G5:3 F5 E5:2 C5:2 | D5 E5 F5 G5 B5:2 G5:2 | E5:6 -:2 | A5:2 C6:2 A5 G5 F5:2 | E5:2 A5:2 G5 E5 C5:2 | D5 F5 A5:2 F5:2 D5:2 | G5:2 F5 D5 B4:2 -:2'],
  },
  // 가볍게 걷는다. 쉼표가 많아 효과음과 말이 들어올 자리가 있다
  cook: {
    bpm: 96, beats: 4, swing: 0.16, gain: 1, strum: [[2, 0.75], [3, 0.35], [6, 0.75]], bass: [[0, 0, 2], [2, 7, 2], [4, 12, 2], [6, 7, 2]],
    A: ['F | Bb | F | C7 | F | Dm | Gm C7 | F',
      'C5 - A4 C5 F5:2 C5:2 | D5 - Bb4 D5 F5:2 D5:2 | C5 - A4 C5 F4:2 A4:2 | G4:3 A4 Bb4:2 -:2 | C5 - F5 G5 A5:2 F5:2 | D5 - F5 D5 A4:2 D5:2 | Bb4 A4 G4:2 E4:2 G4:2 | F4:4 -:4'],
    A2: ['F | Bb | F | C7 | Dm | Bb | Gm C7 | F',
      'A4 C5 - C5 F5 C5 A4:2 | Bb4 D5 - D5 F5 D5 Bb4:2 | A4 C5 F5 G5 A5 F5 C5:2 | E5 D5 C5:2 G4:2 -:2 | F5 - D5 F5 A5:2 F5:2 | D5 - Bb4 D5 F5 G5 F5:2 | D5 Bb4 G4:2 C5:2 E5:2 | F5:2 C5 A4 F4:2 -:2'],
    B: ['Bb | F | C7 | F | Bb | Am | Gm | C7',
      'D5:2 F5:2 Bb5:3 G5 | A5:2 F5 C5 A4:2 -:2 | G4 A4 Bb4 C5 E5:2 G5:2 | F5:3 C5 A4:2 -:2 | D5:2 F5:2 G5 F5 D5:2 | C5:2 E5:2 A5:3 E5 | D5 Bb4 G4:2 Bb4:2 D5:2 | E5:2 D5 C5 G4:2 -:2'],
  },
  // 기다리는 왈츠
  bake: {
    bpm: 92, beats: 3, swing: 0, gain: 0.95, strum: [[2, 0.65], [4, 0.55]], bass: [[0, 0, 5]],
    A: ['C | F | G | C | Am | Dm | G | C',
      'E5:4 G5:2 | F5:2 A4:2 C5:2 | D5:4 B4:2 | C5:2 E5:2 G4:2 | C5:4 E5:2 | F5:2 D5:2 A4:2 | B4:2 D5 E5 F5 D5 | E5:4 -:2'],
    A2: ['C | F | G | C | Am | F | G | C',
      'E5:2 G5:2 E5:2 | A5:4 F5:2 | G5 F5 D5:2 B4:2 | E5:2 C5:2 G4:2 | A5:4 E5:2 | F5:2 A5:2 F5:2 | D5:2 B4:2 D5:2 | C5:4 -:2'],
    B: ['F | C | Dm | Am | F | C | G | G',
      'A5:4 F5:2 | G5:4 E5:2 | F5:2 A5:2 D5:2 | E5:2 C5:2 A4:2 | A4:2 C5:2 F5:2 | E5:2 G5:2 C5:2 | D5:4 G5:2 | B4:4 -:2'],
  },
  // 신나는 잔치
  party: {
    bpm: 124, beats: 4, swing: 0.06, gain: 1, clap: true, strum: [[0, 0.9], [2, 0.6], [3, 0.5], [4, 0.75], [6, 0.65], [7, 0.45]], bass: [[0, 0, 2], [3, 0, 1], [4, 7, 2], [6, 12, 1]],
    A: ['G | C | G | D | Em | C | D | G',
      'D5 D5 G5:2 B5 A5 G5:2 | E5 E5 G5:2 C6 B5 G5:2 | B5:2 G5 D5 B4:2 D5:2 | A4 D5 F#5 A5 A5:2 -:2 | B5 B5 G5:2 E5 F#5 G5:2 | C6 B5 G5:2 E5 G5 C5:2 | D5 E5 F#5 G5 A5:2 F#5:2 | G5:2 D5 B4 G4:2 -:2'],
    A2: ['G | C | G | D | Em | C | D | G',
      'G5 B5 D6:2 B5 G5 D5:2 | G5 G5 C6:2 G5 E5 C5:2 | D5 G5 B5 G5 D5:2 B4:2 | A4:2 D5 F#5 A5:2 -:2 | G5 E5 B4:2 E5 G5 B5:2 | C6:2 G5 E5 G5:2 E5:2 | F#5 G5 A5 F#5 D5:2 F#5:2 | G5 G5 - D5 G5:2 -:2'],
    B: ['C | G | Am | D | C | G | Am D | D',
      'C5 E5 G5:2 E5 G5 C6:2 | B5:2 D5:2 G5 D5 B4:2 | C5 E5 A5:2 E5 A5 C6:2 | A5:2 F#5:2 D5:2 -:2 | E5:2 G5 E5 C5:2 E5:2 | D5:2 G5 D5 B4:2 D5:2 | C5 D5 E5:2 F#5:2 A5:2 | D5 D5 - D5 D5:2 -:2'],
  },
  // 자장가. 몇 분 뒤 스스로 잦아든다
  night: {
    bpm: 66, beats: 3, swing: 0, gain: 0.8, arp: true, strum: [], bass: [[0, 0, 6]], fadeAt: 210, fadeFor: 40,
    A: ['F | C | Dm | Bb | F | Bb | C7 | F',
      'C5:3 A4 F4:2 | G4:4 E4:2 | F4:2 A4:2 D5:2 | D5:4 Bb4:2 | C5:3 A4 C5:2 | Bb4:2 D5:2 F4:2 | E4:2 G4:2 Bb4:2 | A4:4 -:2'],
    A2: ['F | C | Dm | Bb | F | Bb | C7 | F',
      'A4:3 C5 F4:2 | E4:2 G4:2 C5:2 | D5:4 A4:2 | F4:2 Bb4:2 D5:2 | A4:2 C5:2 F5:2 | D5:4 Bb4:2 | G4:2 Bb4 G4 E4:2 | F4:4 -:2'],
    B: ['Bb | F | Gm | Dm | Bb | F | C | C7',
      'D5:4 F5:2 | C5:4 A4:2 | Bb4:2 G4:2 D5:2 | A4:4 F4:2 | F4:2 Bb4:2 D5:2 | C5:2 A4:2 F4:2 | G4:4 C5:2 | E4:4 -:2'],
  },
};
export const SONG_NAMES = Object.keys(SONGS);
export const PASSES = 4; // 편성이 다른 네 바퀴가 지나야 처음과 똑같아진다

const STEP = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export const midi = (n) => { const m = /^([A-G])([#b]?)(\d)$/.exec(n); if (!m) throw new Error('음이름: ' + n); return 12 * (+m[3] + 1) + STEP[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0); };
const hz = (m) => 440 * 2 ** ((m - 69) / 12);
export function chordOf(name) {
  const m = /^([A-G])([#b]?)(m?)(7?)$/.exec(name);
  const root = (STEP[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? 11 : 0)) % 12;
  return { root, tones: [0, m[3] ? 3 : 4, 7, ...(m[4] ? [10] : [])].map((i) => (root + i) % 12) };
}
// 우쿨렐레처럼 좁은 자리(G3~F4)에 세 음. 선율과 겹치지 않게 낮게 둔다
const voicing = (c) => { const t = c.tones.length > 3 ? [c.tones[0], c.tones[1], c.tones[3]] : c.tones; return t.map((p) => 55 + ((p - 55 + 120) % 12)).sort((a, b) => a - b); };
const bassOf = (c) => 41 + ((c.root - 41 + 120) % 12); // F2~E3
const below = (m, c) => { for (let k = m - 3; k > m - 10; k--) if (c.tones.includes(((k % 12) + 12) % 12)) return k; return m - 12; };

function readBars([chords, tune], beats) {
  const cs = chords.split('|').map((b) => b.trim().split(/\s+/).map(chordOf)), ts = tune.split('|').map((b) => b.trim().split(/\s+/));
  if (cs.length !== ts.length) throw new Error('마디 수가 다름');
  return ts.map((bar, i) => {
    let at = 0;
    const notes = [];
    for (const k of bar) { const [n, l = '1'] = k.split(':'); if (n !== '-') notes.push({ at, len: +l, m: midi(n) }); at += +l; }
    if (at !== beats * 2) throw new Error(`마디 길이 ${i + 1}: ${at}`);
    return { chords: cs[i], notes };
  });
}

/** 한 바퀴의 음표. [{ t(초), inst, m, v, strong, bar }] 시간순, sec 는 한 바퀴 길이 */
export function arrange(name, pass = 0) {
  const s = SONGS[name], E = 60 / s.bpm / 2, per = s.beats * 2, r = rng(name.length * 7919 + pass * 104729 + 3), ev = [];
  const sw = (e) => (e % 2 === 1 ? s.swing * 2 * E * 0.5 : 0);
  const add = (bar, e, inst, m, v, { lag = 0, strong = false, len = 2 } = {}) => ev.push({ t: (bar * per + e) * E + sw(e) + lag + 0.008 * r(), inst, m, v: v * (0.92 + 0.16 * r()), strong, bar, len: len * E });
  const parts = [s.A, s.A2, s.B, s.A2], night = !!s.arp;
  const calm = pass % PASSES === 2; // 한 숨 쉬는 바퀴
  let bar = 0;
  parts.forEach((part, pi) => {
    readBars(part, s.beats).forEach(({ chords, notes }, k) => {
      const at = (e) => chords[chords.length > 1 && e >= per / 2 ? 1 : 0];
      // 선율: 바퀴와 부분에 따라 마림바, 우쿨렐레, 칼림바가 번갈아 맡는다
      const lead = night ? 'kal' : calm && pi < 2 ? 'kal' : pass % PASSES === 1 && pi % 2 === 0 ? 'uke' : pass % PASSES === 3 && pi === 2 ? 'uke' : 'mar';
      for (const n of notes) {
        const strong = n.at === 0 || (s.beats === 4 && n.at === 4);
        add(bar, n.at, lead, n.m, (strong ? 0.95 : n.at % 2 ? 0.66 : 0.8) * (lead === 'uke' ? 1.25 : 1), { strong, len: n.len });
        // 아래 화음: 마지막 부분이나 셋째 바퀴에서 긴 음에만
        if (!night && !calm && n.len >= 2 && (pi === 3 || pass % PASSES === 3)) add(bar, n.at, 'mar', below(n.m, at(n.at)), 0.36, { strong, lag: 0.012, len: n.len });
      }
      // 쉬는 끝자리를 메우는 작은 대답
      const last = notes.at(-1), from = last ? last.at + Math.max(last.len, 1) : 0;
      if (!night && !calm && k % 4 === 3 && per - from >= 2 && pass % 2 === 1) voicing(at(from)).forEach((m, i) => { if (from + i < per) add(bar, from + i, 'kal', m + 24, 0.34); });
      // 우쿨렐레
      if (night) for (let e = 0; e < per; e++) { const v = voicing(at(e)), m = [v[0], v[1], v[2], v[1] + 12, v[2], v[1]][e]; if (e || pass % 2 === 0) add(bar, e, 'uke', m, e ? 0.34 : 0.42, { strong: e === 0 }); }
      else if (!(calm && pi === 0)) for (const [e, v] of s.strum) {
        const str = voicing(at(e)), up = e % 2 === 1;
        (up ? [...str].reverse() : str).forEach((m, i) => add(bar, e, 'uke', m, v * (calm ? 0.4 : 0.5) * (up && i ? 0.7 : 1), { lag: i * 0.013, strong: e === 0 || e === 4 }));
      }
      // 베이스
      for (const [e, up, len] of s.bass) {
        if (calm && e !== 0) continue;
        if (up === 12 && (k + pass) % 2) { add(bar, e, 'bass', bassOf(at(e)) + 7, 0.7, { len }); continue; }
        add(bar, e, 'bass', bassOf(at(e)) + up, e ? 0.72 : 0.9, { strong: e === 0 || (s.beats === 4 && e === 4), len });
      }
      // 셰이커와 나무 손뼉
      if (!night && !calm && (pi > 0 || pass > 0)) for (let e = 0; e < per; e++) if (s.beats === 4 || e % 2 === 0) add(bar, e, 'shk', 0, e % 4 === 2 ? 0.8 : e % 2 ? 0.34 : 0.5);
      if (s.clap && !calm) for (const e of [2, 6]) add(bar, e, 'clp', 0, 0.55);
      bar++;
    });
  });
  ev.sort((a, b) => a.t - b.t);
  return { events: ev, sec: bar * per * E, barSec: per * E, bars: bar };
}

// ---------- 악기 ----------
const mk = (sec) => new Float32Array(Math.round(sec * MUSIC_SR));
function part(o, f, g, t60, attack = 0.003, at = 0) {
  if (f > MUSIC_SR * 0.42) return;
  const w = (TAU * f) / MUSIC_SR, k = Math.exp(-6.9 / (t60 * MUSIC_SR)), a = attack * MUSIC_SR, from = Math.round(at * MUSIC_SR);
  let e = g;
  for (let n = 0; from + n < o.length && e > 1e-5; n++) { o[from + n] += Math.sin(w * n) * e * (n < a ? 0.5 - 0.5 * Math.cos((Math.PI * n) / a) : 1); e *= k; }
}
function hit(o, len, g, f, q, seed) { // 짧은 잡음 띠
  const r = rng(seed), c = 2 * Math.sin((Math.PI * f) / MUSIC_SR), N = Math.round(len * MUSIC_SR);
  let lo = 0, b = 0;
  for (let n = 0; n < N && n < o.length; n++) { lo += c * b; b += c * (r() * 2 - 1 - lo - b / q); o[n] += b * g * Math.min(1, n / (0.006 * MUSIC_SR)) * (1 - n / N) ** 2; }
}
const INST = {
  mar(f) { const o = mk(0.9), d = Math.min(0.9, 0.85 * (440 / f) ** 0.4); part(o, f, 0.5, d, 0.005); part(o, f * 3.98, 0.07, d * 0.3); part(o, f * 9.6, 0.012, 0.06, 0.002); return o; },
  kal(f) { const o = mk(1.3); part(o, f, 0.4, 1.25, 0.006); part(o, f * 2, 0.05, 0.7, 0.005); part(o, f * 5.4, 0.02, 0.15); return o; },
  // 나일론 줄: 줄의 1/4 자리를 부드러운 손끝으로 뜯은 모양. 높은 배음일수록 빨리 사라진다
  uke(f) {
    const o = mk(0.95);
    for (let n = 1; n <= 10; n++) part(o, f * n * (1 + 0.00012 * n * n), (0.62 * Math.abs(Math.sin(n * Math.PI * 0.27))) / n ** 1.7, 0.95 / (1 + 0.42 * (n - 1)), 0.0035);
    hit(o, 0.018, 0.05, 1400, 1, Math.round(f));
    return o;
  },
  // 작은 스피커에서도 음이 들리게 배음을 조금 얹은 둥근 베이스
  bass(f) { const o = mk(0.85); part(o, f, 0.62, 0.8, 0.012); part(o, f * 2, 0.26, 0.55, 0.01); part(o, f * 3, 0.1, 0.35, 0.008); return o; },
  shk() { const o = mk(0.07); hit(o, 0.065, 0.2, 3000, 1, 77); return o; },
  clp() { const o = mk(0.12); part(o, 620, 0.2, 0.08, 0.002); part(o, 940, 0.1, 0.05, 0.002); hit(o, 0.05, 0.18, 1500, 1.2, 78); return o; },
};
const notes = new Map();
export function renderNote(inst, m) {
  const key = inst + m;
  if (!notes.has(key)) {
    const o = INST[inst](hz(m)), fade = Math.min(400, o.length >> 2);
    for (let i = 0; i < fade; i++) o[o.length - 1 - i] *= i / fade;
    notes.set(key, o);
  }
  return notes.get(key);
}
export const songGain = (name) => SONGS[name].gain * 0.3;
// 놀이에서 쓰는 음악 크기. 말보다 13dB 남짓 작게 들리도록 잰 값
export const MUSIC_LEVEL = 0.6;

/** 처음부터 sec 초를 순수 계산으로 섞는다(시험, 들어 보기용). 놀이와 같은 음표, 같은 크기. */
export function renderSong(name, sec, { startPass = 0 } = {}) {
  const out = mk(sec), g = songGain(name);
  for (let t0 = 0, p = startPass; t0 < sec; p++) {
    const a = arrange(name, p);
    for (const e of a.events) {
      const i0 = Math.round((t0 + e.t) * MUSIC_SR), x = renderNote(e.inst, e.m);
      for (let i = 0; i < x.length && i0 + i < out.length; i++) out[i0 + i] += x[i] * e.v * g;
    }
    t0 += a.sec;
  }
  return out;
}

// ---------- 연주 ----------
const AHEAD = 0.25, TICK = 70, MAX_NOTES = 40;
/**
 * getCtx() 지금의 AudioContext, getOut() 이어 붙일 곳, allowed() 지금 울려도 되는지.
 * 상태가 바뀔 때마다 update() 를 부르면 알아서 멈추거나 이어서 연주한다.
 */
export function createMusic({ getCtx, getOut, allowed, setTimer = (f, ms) => setInterval(f, ms), clearTimer = (t) => clearInterval(t) }) {
  const place = new Map();  // 곡마다 멈춘 자리 { pass, i, played }
  const scores = new Map(), buffers = new Map();
  let want = null, run = null, timer = null;

  const score = (name, pass) => { const p = pass % PASSES, k = name + p; if (!scores.has(k)) scores.set(k, arrange(name, p)); return scores.get(k); };
  function bufferOf(ctx, e) {
    const k = e.inst + e.m;
    if (!buffers.has(k)) { const x = renderNote(e.inst, e.m), b = ctx.createBuffer(1, x.length, MUSIC_SR); b.getChannelData(0).set(x); buffers.set(k, b); notes.delete(k); }
    return buffers.get(k);
  }
  function begin(delay, fade) {
    const ctx = getCtx(), at = place.get(want) ?? { pass: 0, i: 0, played: 0 }, sc = score(want, at.pass);
    // 쉬었다 오면 그 마디 첫 박부터
    const bar = sc.events[at.i]?.bar ?? 0, i = Math.max(0, sc.events.findIndex((e) => e.bar === bar));
    const g = ctx.createGain(), t = ctx.currentTime + delay;
    g.gain.setValueAtTime(0, ctx.currentTime);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(1, t + fade);
    g.connect(getOut());
    run = { name: want, ctx, g, pass: at.pass, i, sc, base: t + 0.05 - bar * sc.barSec, played: at.played, last: t, live: [] };
  }
  // 지금 연주를 거둔다. fade 0 이면 바로 끊는다(화면이 가려져 시간이 멈추는 경우)
  function end(fade) {
    const r = run;
    if (!r) return;
    run = null;
    place.set(r.name, { pass: r.pass, i: r.i, played: r.played });
    try {
      const now = r.ctx.currentTime;
      if (!fade || r.ctx.state !== 'running' || r.ctx !== getCtx()) { r.g.disconnect(); for (const s of r.live) { try { s.stop(); } catch { /* 이미 끝남 */ } } return; }
      const v = r.g.gain.value;
      r.g.gain.cancelScheduledValues(now);
      r.g.gain.setValueAtTime(v, now);
      r.g.gain.setTargetAtTime(0, now, fade / 4);
      for (const s of r.live) { try { s.stop(now + fade + 0.1); } catch { /* 이미 끝남 */ } }
      setTimeout(() => { try { r.g.disconnect(); } catch { /* 무시 */ } }, fade * 1000 + 400)?.unref?.();
    } catch { /* 닫힌 컨텍스트 */ }
  }
  function tick() {
    const r = run;
    if (!r) return;
    const { ctx } = r, song = SONGS[r.name], now = ctx.currentTime;
    if (now > r.last) r.played += now - r.last;
    r.last = Math.max(r.last, now);
    if (song.fadeAt && r.played > song.fadeAt + song.fadeFor) { end(0.5); place.set(r.name, { pass: 0, i: 0, played: r.played, done: true }); update(); return; }
    const sleepy = song.fadeAt ? Math.max(0, Math.min(1, 1 - (r.played - song.fadeAt) / song.fadeFor)) ** 1.5 : 1;
    for (let guard = 0; guard < 64; guard++) {
      if (r.i >= r.sc.events.length) { r.base += r.sc.sec; r.pass = (r.pass + 1) % PASSES; r.sc = score(r.name, r.pass); r.i = 0; }
      const e = r.sc.events[r.i];
      let at = r.base + e.t;
      // 타이머가 밀렸으면 지난 음을 몰아 내지 않고 곡 전체를 뒤로 민다
      if (at < now) { const late = now + 0.06 - at; r.base += late; at += late; }
      if (at > now + AHEAD) break;
      r.i++;
      if (r.live.length >= MAX_NOTES) continue;
      const s = ctx.createBufferSource(), g = ctx.createGain();
      s.buffer = bufferOf(ctx, e);
      g.gain.value = e.v * songGain(r.name) * sleepy;
      s.connect(g); g.connect(r.g);
      s.onended = () => { const k = r.live.indexOf(s); if (k >= 0) r.live.splice(k, 1); try { g.disconnect(); } catch { /* 무시 */ } };
      s.start(at);
      r.live.push(s);
    }
  }
  const safeTick = () => { try { update(); tick(); } catch (e) { console.warn('배경음악 실패', e); end(0); want = null; update(); } };
  /** hard: 화면이 가려지는 순간처럼 바로 끊어야 할 때 */
  function update(hard = false) {
    const ok = want && allowed() && !place.get(want)?.done;
    if (run && (run.ctx !== getCtx() || !ok || run.name !== want)) {
      const change = ok && run.name !== want && run.ctx === getCtx();
      end(hard ? 0 : change ? 0.7 : 0.3);
      if (change) begin(0.45, 0.5);
    }
    if (ok && !run) begin(0.05, 0.6);
    if (want && !timer) { timer = setTimer(safeTick, TICK); timer?.unref?.(); }
    if (!want && timer) { clearTimer(timer); timer = null; }
  }
  return {
    play(name) {
      if (name && !SONGS[name]) { console.warn('없는 음악', name); return; }
      if (name === want) { try { update(); } catch { /* 무시 */ } return; }
      want = name || null;
      // 다른 화면을 거쳐 다시 오면 처음부터(놀이 안에서 단계만 바뀐 cook 은 이어서)
      if (want && want !== 'cook') place.delete(want);
      try { update(); } catch (e) { console.warn('배경음악 실패', e); }
    },
    update(hard) { try { update(hard); } catch (e) { console.warn('배경음악 실패', e); } },
    /** 음표를 조금씩 미리 계산한다 */
    async warm(rest) {
      for (const n of SONG_NAMES) for (let p = 0; p < PASSES; p++) {
        let k = 0;
        for (const e of score(n, p).events) if (!buffers.has(e.inst + e.m) && !notes.has(e.inst + e.m)) { renderNote(e.inst, e.m); if (++k % 3 === 0) await rest(); }
        await rest();
      }
    },
    state: () => ({ want, playing: run?.name ?? null, pass: run?.pass ?? 0, live: run?.live.length ?? 0, bar: run?.sc.events[run.i]?.bar ?? null }),
  };
}
