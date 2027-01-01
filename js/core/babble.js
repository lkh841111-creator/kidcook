// 옹알이: 한글 문장을 음절로 풀어 우리만의 말소리로 바꾼다. 녹음도 기기 음성도 쓰지 않는다.
// 말의 리듬과 억양은 남기고 모음을 서로 바꿔 놓아 뜻은 들리지 않는다. 뜻은 자막이 맡는다.
// Web Audio 를 쓰지 않는 순수 함수라 브라우저 없이 시험할 수 있다.
import { curve, rng, vocal } from './sfx.js';

export const BABBLE_SR = 22050;

// ---------- 글자 풀기 ----------
// 초성 19개를 소리 나는 방식으로 묶는다: t 종류, at 잡음 높이(Hz), loc 둘째 공명이 출발하는 곳
const ONSET = [
  ['stop', 1300, 1500], ['tense', 1300, 1500], ['nasal', 0, 1450], ['stop', 1900, 1700], ['tense', 1900, 1700], ['flap', 0, 1400], ['nasal', 0, 950],
  ['stop', 750, 850], ['tense', 750, 850], ['hiss', 2700, 1700], ['hiss', 2900, 1700], ['none', 0, 0], ['chop', 2300, 1800], ['chop', 2400, 1800], ['puff', 2400, 1800],
  ['puff', 1300, 1500], ['puff', 1900, 1700], ['puff', 800, 850], ['breath', 1300, 0],
];
// 모음 21개 → 우리말과 다른 모음으로 바꾼다. 같은 글자는 늘 같은 소리라서 진짜 말처럼 들린다.
const V = { a: [760, 1300, 2650], o: [460, 850, 2500], e: [520, 1850, 2650], i: [330, 2150, 2900], u: [360, 950, 2400], eo: [600, 1080, 2550] };
//           ㅏ ㅐ ㅑ ㅒ ㅓ ㅔ ㅕ ㅖ ㅗ ㅘ ㅙ ㅚ ㅛ ㅜ ㅝ ㅞ ㅟ ㅠ ㅡ ㅢ ㅣ
const VOWEL = 'o eo i-o i-eo e a i-e i-a a u-e u-i u-a i-a i u-o u-eo e-u e-i u a-i eo'.split(' ').map((s) => s.split('-').map((k) => V[k]));
const CODA = (n) => (!n ? '' : [4, 5, 6, 16, 21].includes(n) ? 'nasal' : n >= 8 && n <= 15 ? 'flow' : 'cut');

/** 문장 → [{ words: [[음절…]], end: '!'|'?'|'.'|',' }]. 음절: { ch, onset, vowel, coda, long } */
export function parse(text) {
  const out = [];
  let words = [], word = [];
  const flushWord = () => { if (word.length) words.push(word); word = []; };
  const flush = (end) => { flushWord(); if (words.length) out.push({ words, end }); words = []; };
  for (const ch of text) {
    const c = ch.charCodeAt(0) - 0xac00;
    if (c >= 0 && c < 11172) word.push({ ch, onset: Math.floor(c / 588), vowel: Math.floor((c % 588) / 28), coda: c % 28, long: 0 });
    else if (ch === '~') { const s = word.at(-1); if (s) s.long++; }
    else if ('!?.,'.includes(ch)) { if (words.length || word.length) flush(ch); } else flushWord();
  }
  flush('.');
  return out;
}

// ---------- 친구별 목소리 ----------
// f0 기본 높이, k 입 크기(작을수록 높은 공명), rate 음절 길이 배수, span 억양 폭, air 숨소리
export const VOICES = {
  bear: { f0: 238, k: 1.04, rate: 1.1, span: 0.9, air: 0.07, close: 0.17, lilt: 1 },
  rabbit: { f0: 425, k: 1.3, rate: 0.84, span: 1.2, air: 0.09, close: 0.15, lilt: 2 },
  cat: { f0: 365, k: 1.2, rate: 1, span: 1.25, air: 0.06, close: 0.12, lilt: 3, nose: 0.35 },
  dog: { f0: 292, k: 1.1, rate: 0.9, span: 1.1, air: 0.08, close: 0.11, lilt: 4, punch: 0.25 },
  pig: { f0: 262, k: 1.14, rate: 1, span: 1, air: 0.1, close: 0.12, lilt: 5, nose: 0.5 },
  panda: { f0: 310, k: 1.1, rate: 1.12, span: 0.8, air: 0.12, close: 0.19, lilt: 6 },
};
export const CHORUS = ['bear', 'rabbit', 'cat']; // who 'all'
export const voiceOf = (who) => (who === 'all' || VOICES[who] ? who : 'bear');

const SYL = 0.092; // 기준 음절 길이(초)
const hash = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.codePointAt(0), 16777619); return h >>> 0; };
const st = (n) => 2 ** (n / 12);
const HUM = [280, 1050, 2300];

/** 소리를 만들기 전의 설계도: 음절마다 시작, 길이, 음높이(반음). 시험은 이것을 본다. */
export function plan(text, who = 'bear') {
  const v = VOICES[who] ?? VOICES.bear, r = rng(hash(text) + v.lilt * 977), list = [];
  let t = 0.012;
  for (const s of parse(text)) {
    const all = s.words.flat(), n = all.length;
    let i = 0, prev = 0;
    s.words.forEach((w, wi) => {
      if (wi) t += 0.04 * v.rate;
      w.forEach((syl, k) => {
        const left = n - 1 - i, p = n > 1 ? i / (n - 1) : 1;
        // 말의 가락: 낱말 첫머리가 솟고 문장을 따라 천천히 내려간다. 앞 음절과 같은 높이는 피한다.
        let pitch = (k === 0 ? 1.8 : k % 2 ? -0.6 : 0.8) + (r() - 0.5) * 2.4 - 2 * p;
        if (Math.abs(pitch - prev) < 0.7) pitch += pitch >= prev ? 0.9 : -0.9;
        let glide = -0.7, d = SYL * v.rate * (0.92 + r() * 0.14);
        if (s.end === '!') {
          if (left < 3) pitch = [5.5, 1.5, 3][left]; // 통, 통, 통! 올라가며 끝
          if (!left) { glide = 1.2; d *= 1.3; }
        } else if (s.end === '?') {
          if (left === 1) pitch = -1;
          if (!left) { pitch = 2; glide = 6; d *= 1.5; }
        } else if (s.end === ',') { if (!left) { pitch = 1.5; glide = 1; d *= 1.15; } } else if (!left) { pitch = -3; glide = -2; d *= 1.35; }
        if (syl.long) { d += SYL * 2.6 * syl.long; glide = -2.5; }
        pitch *= v.span;
        list.push({ ...syl, t, d, pitch, glide: glide * v.span, head: k === 0, tail: k === w.length - 1, left, end: left ? '' : s.end });
        prev = pitch;
        t += d;
        i++;
      });
    });
    t += s.end === ',' ? 0.11 : 0.19;
  }
  const last = list.at(-1);
  return { syllables: list, sec: last ? last.t + last.d + 0.07 : 0.05 };
}

// 짧은 자음 잡음. 두 번 거른 부드러운 띠라 따갑지 않다.
function puff(out, at, len, g, hz, rnd) {
  const sr = BABBLE_SR, from = Math.round(at * sr), N = Math.round(len * sr), f = 2 * Math.sin((Math.PI * hz) / sr);
  let lo = 0, band = 0, lp = 0;
  for (let n = 0; n < N && from + n < out.length; n++) {
    lo += f * band; band += f * (rnd() * 2 - 1 - lo - band / 0.9);
    lp += 0.55 * (band - lp);
    if (from + n >= 0) out[from + n] += lp * g * Math.sin((Math.PI * (n + 0.5)) / N) ** 2;
  }
}

function speak(out, text, who, shift = 0, gain = 1) {
  const v = VOICES[who], rnd = rng(hash(who + text)), { syllables } = plan(text, who);
  const F = (x) => x.map((h) => h * v.k);
  const nose = (x) => (v.nose ? [x[0] * (1 - v.nose * 0.25) + 70 * v.nose, x[1] * (1 + v.nose * 0.12), x[2]] : x);
  for (let i = 0; i < syllables.length;) {
    // 낱말 하나를 끊지 않고 한 번에 낸다: 공명과 높이가 음절 사이를 미끄러져야 사람 입 같다.
    const word = [syllables[i++]];
    while (i < syllables.length && !syllables[i].head) word.push(syllables[i++]);
    const t0 = word[0].t, end = word.at(-1).t + word.at(-1).d, rel = 0.045;
    const pitch = [], form = [], amp = [], air = [];
    word.forEach((s, k) => {
      const [kind, hz, loc] = ONSET[s.onset], a = s.t - t0, z = a + s.d, first = k === 0;
      const vow = VOWEL[s.vowel].map(F).map(nose), v0 = vow[0], v1 = vow.at(-1);
      const stress = gain * (first ? 1 : 0.86) * (s.left === 0 && s.end === '!' ? 1.1 : 1) * (1 + (first ? v.punch ?? 0 : 0));
      // 첫소리
      let on = 0.012;
      const from = loc ? [Math.min(v0[0], 380 * v.k), (loc * v.k + v0[1]) / 2, v0[2]] : v0;
      if (kind === 'none') { amp.push([a, first ? 0 : 0.55 * stress]); form.push([a, v0]); on = first ? 0.022 : 0.016; }
      else if (kind === 'nasal' || kind === 'flap') {
        const hum = F([HUM[0], loc, HUM[2]]), c = kind === 'flap' ? 0.014 : 0.027;
        amp.push([a, first ? 0 : 0.4 * stress], [a + c * 0.5, 0.42 * stress], [a + c, 0.48 * stress]);
        form.push([a, hum], [a + c, hum]);
        on = c + 0.014;
      } else {
        const c = { stop: 0.014, tense: 0.02, chop: 0.024, puff: 0.03, hiss: 0.032, breath: 0.022 }[kind];
        amp.push([a, 0], [a + c, kind === 'breath' ? 0.2 * stress : 0.02]);
        form.push([a, from], [a + c, from]);
        on = c + 0.014;
        const level = { stop: 3, tense: 3.4, chop: 3, puff: 3.2, hiss: 2.4, breath: 1.4 }[kind];
        puff(out, s.t + shift + (kind === 'hiss' || kind === 'breath' ? 0 : c * 0.45), kind === 'stop' || kind === 'tense' ? 0.014 : 0.034, level * gain, hz * (0.9 + 0.1 * v.k), rnd);
      }
      air.push([a, v.air * (kind === 'puff' || kind === 'breath' || kind === 'hiss' ? 3 : 1.4)], [a + on + 0.02, v.air]);
      // 가운뎃소리
      form.push([a + on + 0.006, v0]);
      amp.push([a + on, stress]);
      if (vow.length > 1) form.push([a + on + 0.03, v1]);
      // 끝소리
      const coda = CODA(s.coda), tail = Math.min(0.026, s.d * 0.3);
      const hold = coda ? z - tail - 0.01 : z - 0.012;
      if (hold > a + on + 0.032) form.push([hold, v1]);
      amp.push([Math.max(a + on + 0.008, hold), 0.84 * stress]);
      if (coda === 'nasal') { form.push([z - 0.006, F(HUM)]); amp.push([z - 0.006, 0.42 * stress]); }
      else if (coda === 'flow') { form.push([z - 0.006, F([400, 1250, 2500])]); amp.push([z - 0.006, 0.5 * stress]); }
      else if (coda === 'cut') amp.push([z - 0.008, 0.05 * stress]);
      else if (s.tail) amp.push([z, 0.6 * stress]);
      // 음높이: 음절마다 살짝 솟았다 흐른다
      pitch.push([a + 0.004, s.pitch - 0.8], [a + s.d * 0.4, s.pitch + 0.5], [z - 0.008, s.pitch + s.glide]);
    });
    const len = end - t0 + rel;
    amp.push([len, 0]); // 끝은 스르르
    const P = curve(pitch), A = curve(amp), B = curve(air), vib = 5.2 + rnd();
    vocal(out, t0 + shift, len, {
      rnd, sr: BABBLE_SR, close: v.close, width: 1.1, bright: 2,
      f0: (t) => v.f0 * st(P(t)) * (1 + 0.011 * Math.sin(2 * Math.PI * vib * t) * Math.min(1, t / 0.12)),
      formants: curve(form), amp: A, breath: B,
    });
  }
}

// 너무 낮은 울림과 따가운 높이를 덜고, 어느 문장이든 같은 크기로 맞춘다.
function master(x, rms = 0.16, top = 0.56) {
  const hp = Math.exp((-2 * Math.PI * 130) / BABBLE_SR), lp = 1 - Math.exp((-2 * Math.PI * 4600) / BABBLE_SR);
  let px = 0, y = 0, a = 0, b = 0;
  for (let i = 0; i < x.length; i++) { y = hp * (y + x[i] - px); px = x[i]; a += lp * (y - a); b += lp * (a - b); x[i] = b; }
  // 말하는 동안만 잰 크기
  const W = 441, lv = [];
  for (let i = 0; i + W <= x.length; i += W) { let e = 0; for (let k = 0; k < W; k++) e += x[i + k] ** 2; lv.push(e / W); }
  const max = Math.max(...lv, 1e-12), on = lv.filter((e) => e > max * 0.02);
  const g = rms / Math.sqrt(on.reduce((s, e) => s + e, 0) / (on.length || 1) + 1e-12);
  const N = x.length, fade = Math.min(200, N >> 2);
  // 튀는 봉우리만 둥글게 누르고, 그때 생기는 치우침을 다시 덜어 낸다
  const dk = Math.exp((-2 * Math.PI * 60) / BABBLE_SR);
  let was = 0, z = 0;
  for (let i = 0; i < N; i++) { const q = Math.tanh((x[i] * g) / top) * top; z = dk * (z + q - was); was = q; x[i] = z * Math.min(1, i / 60, (N - 1 - i) / fade); }
  return x;
}

/** 문장 하나의 소리(Float32Array, BABBLE_SR) */
export function babble(text, who = 'bear') {
  const names = voiceOf(who) === 'all' ? CHORUS : [voiceOf(who)];
  const sec = Math.max(...names.map((n) => plan(text, n).sec)) + (names.length - 1) * 0.03;
  const out = new Float32Array(Math.ceil(sec * BABBLE_SR));
  names.forEach((n, i) => speak(out, text, n, i * 0.028, names.length > 1 ? [0.9, 0.7, 0.75][i] : 1));
  return master(out);
}
