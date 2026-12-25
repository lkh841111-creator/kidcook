// 효과음 15종. 파일 없이 숫자 계산으로 만든다(나무 건반·마림바 계열).
// 브라우저 없이도 시험할 수 있게 Web Audio 를 쓰지 않는 순수 함수다.
export const SR = 44100;
const TAU = Math.PI * 2;

function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) | 0; let x = Math.imul(s ^ (s >>> 15), 1 | s); x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x; return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
}
const buf = (sec) => new Float32Array(Math.round(sec * SR));

// 울림 하나: 부드러운 시작 + 지수 감쇠. t60 은 60dB 줄어드는 시간(초)
function tone(out, at, freq, gain, t60, { attack = 0.003, glideTo = freq, glide = 0.05, vib = 0, vibHz = 0 } = {}) {
  let i = Math.round(at * SR), ph = 0;
  const a = attack * SR, k = Math.exp(-6.9 / (t60 * SR));
  let e = gain;
  for (let n = 0; i < out.length && e > 1e-5; n++, i++) {
    const t = n / SR;
    let f = glideTo + (freq - glideTo) * Math.exp(-t / glide);
    if (vib) f *= 1 + vib * Math.sin(TAU * vibHz * t) * Math.exp(-t * 7);
    ph += (TAU * f) / SR;
    out[i] += Math.sin(ph) * e * (n < a ? 0.5 - 0.5 * Math.cos((Math.PI * n) / a) : 1);
    e *= k;
  }
}
// 마림바 건반: 4배음 자리에 두 번째 울림, 짧은 채 소리
function marimba(out, at, f, g, len = 0.7) {
  tone(out, at, f, g, len);
  tone(out, at, f * 3.98, g * 0.2, len * 0.28, { attack: 0.002 });
  tone(out, at, f * 9.6, g * 0.045, len * 0.09, { attack: 0.001 });
}
function wood(out, at, f, g) {
  tone(out, at, f, g, 0.11, { attack: 0.0015 });
  tone(out, at, f * 2.42, g * 0.28, 0.05, { attack: 0.001 });
}
// 띠를 정한 잡음. freq(t), env(t) 는 0~1 진행도의 함수
function noise(out, at, len, g, freq, q, env, rnd) {
  const start = Math.round(at * SR), N = Math.round(len * SR);
  let lo = 0, band = 0;
  for (let n = 0; n < N && start + n < out.length; n++) {
    const p = n / N;
    const f = 2 * Math.sin((Math.PI * Math.min(freq(p), SR / 7)) / SR);
    const x = rnd() * 2 - 1;
    lo += f * band;
    const hi = x - lo - band / q;
    band += f * hi;
    out[start + n] += (band / Math.sqrt(q)) * g * env(p);
  }
}
const hump = (p) => Math.sin(Math.PI * p) ** 2;
const fall = (k) => (p) => Math.min(1, p * 25) * Math.exp(-k * p) * Math.min(1, (1 - p) * 12);

function lowpass(x, hz) {
  const a = 1 - Math.exp((-TAU * hz) / SR);
  let y = 0;
  for (let i = 0; i < x.length; i++) { y += a * (x[i] - y); x[i] = y; }
  return x;
}
function finish(x, peak, { loop = false, lp = 7000 } = {}) {
  lowpass(x, lp);
  let dc = 0;
  for (const v of x) dc += v;
  dc /= x.length;
  let m = 1e-9;
  for (let i = 0; i < x.length; i++) { x[i] -= dc; m = Math.max(m, Math.abs(x[i])); }
  const fout = Math.min(Math.round(0.02 * SR), x.length >> 2);
  for (let i = 0; i < x.length; i++) {
    x[i] *= peak / m;
    if (loop) continue;
    if (i < 40) x[i] *= i / 40;
    const r = x.length - 1 - i;
    if (r < fout) x[i] *= r / fout;
  }
  return x;
}

const MAKE = {
  // 토마토: 촉촉하게 눌리는 소리
  squish() {
    const o = buf(0.3), r = rng(11);
    noise(o, 0, 0.2, 0.9, (p) => 1100 - 700 * p + 180 * Math.sin(p * 38), 3, fall(3.2), r);
    tone(o, 0, 250, 0.55, 0.22, { glideTo: 105, glide: 0.045, attack: 0.006 });
    tone(o, 0.1, 320, 0.22, 0.12, { glideTo: 620, glide: 0.05, attack: 0.008 });
    return finish(o, 0.5, { lp: 4500 });
  },
  // 버섯: 폭신
  soft() {
    const o = buf(0.26), r = rng(12);
    tone(o, 0, 235, 0.9, 0.2, { glideTo: 150, glide: 0.04, attack: 0.008 });
    tone(o, 0.004, 470, 0.16, 0.1, { attack: 0.008 });
    noise(o, 0, 0.13, 0.35, () => 620, 0.9, fall(4), r);
    return finish(o, 0.5, { lp: 2600 });
  },
  // 파프리카: 아삭
  crunch() {
    const o = buf(0.3), r = rng(13);
    let t = 0;
    for (let i = 0; i < 9; i++) {
      noise(o, t, 0.03 + r() * 0.02, 0.9 * (1 - i * 0.085), () => 1500, 1.2, fall(5), r);
      noise(o, t, 0.018, 0.55 * (1 - i * 0.09), () => 3100, 1.6, fall(5), r);
      t += 0.012 + r() * 0.022;
    }
    wood(o, 0, 760, 0.22);
    return finish(o, 0.45, { lp: 5200 });
  },
  // 소스: 쓱
  swish() {
    const o = buf(0.34), r = rng(14);
    noise(o, 0, 0.33, 1, (p) => 520 + 900 * hump(p * 0.8), 1.3, hump, r);
    return finish(o, 0.3, { lp: 3200 });
  },
  pop() {
    const o = buf(0.2);
    tone(o, 0, 330, 0.8, 0.13, { glideTo: 780, glide: 0.028, attack: 0.004 });
    wood(o, 0.012, 880, 0.25);
    return finish(o, 0.48);
  },
  // 곰 종: 따뜻한 두 음
  bell() {
    const o = buf(1.1);
    for (const [at, f] of [[0, 783.99], [0.13, 1046.5]]) {
      marimba(o, at, f, 0.55, 0.9);
      tone(o, at, f * 2, 0.16, 0.7, { attack: 0.004 });
    }
    return finish(o, 0.5);
  },
  // 굽는 소리(반복용): 약한 지글거림 + 작은 거품
  sizzle() {
    const L = 2.4, X = 0.3, raw = buf(L + X), r = rng(16);
    noise(raw, 0, L + X, 0.32, (p) => 2300 + 350 * Math.sin(p * 40), 0.8, () => 1, r);
    for (let t = 0.02; t < L + X - 0.06; t += 0.03 + r() * 0.11) {
      const f = 420 + r() * 520;
      tone(raw, t, f, 0.12 + r() * 0.2, 0.05, { glideTo: f * 1.5, glide: 0.02, attack: 0.004 });
    }
    // 끝을 처음에 겹쳐 이음매를 없앤다
    const n = Math.round(L * SR), x = raw.length - n, o = raw.slice(0, n);
    for (let i = 0; i < x; i++) { const a = i / x; o[i] = raw[i] * Math.sqrt(a) + raw[n + i] * Math.sqrt(1 - a); }
    return finish(o, 0.22, { loop: true, lp: 4200 });
  },
  // 다 구워짐: 띵
  ding() {
    const o = buf(1.5);
    marimba(o, 0, 1046.5, 0.5, 1.3);
    tone(o, 0, 2093, 0.2, 1.1, { attack: 0.004 });
    tone(o, 0, 523.25, 0.25, 0.8, { attack: 0.005 });
    return finish(o, 0.5);
  },
  // 냠냠 세 번
  munch() {
    const o = buf(0.8), r = rng(19);
    [0, 0.24, 0.48].forEach((t, i) => {
      noise(o, t, 0.1, 0.8, (p) => 950 - 450 * p, 1.4, fall(3), r);
      noise(o, t + 0.012, 0.04, 0.35, () => 2300, 1.4, fall(5), r);
      tone(o, t, 230 - i * 12, 0.5, 0.16, { glideTo: 150, glide: 0.04, attack: 0.008 });
    });
    return finish(o, 0.45, { lp: 3600 });
  },
  // 코골이: 들숨은 낮게 드르렁, 날숨은 작은 휘파람
  snore() {
    const o = buf(2), r = rng(20);
    noise(o, 0, 0.9, 1, (p) => 260 + 130 * p, 2, (p) => hump(p) * (0.55 + 0.45 * Math.sin(p * 0.9 * TAU * 21)), r);
    noise(o, 0, 0.9, 0.2, () => 700, 2, (p) => hump(p) * (0.5 + 0.5 * Math.sin(p * 0.9 * TAU * 21)), r);
    const from = Math.round(1.02 * SR), N = Math.round(0.85 * SR);
    let ph = 0;
    for (let n = 0; n < N; n++) {
      const p = n / N;
      ph += (TAU * (620 - 190 * p + 12 * Math.sin(p * 30))) / SR;
      o[from + n] += Math.sin(ph) * hump(p) * 0.07;
    }
    noise(o, 1.02, 0.85, 0.1, () => 900, 1, hump, r);
    return finish(o, 0.36, { lp: 2200 });
  },
  greet() {
    const o = buf(1.1);
    marimba(o, 0, 523.25, 0.5); marimba(o, 0.13, 659.26, 0.5); marimba(o, 0.26, 783.99, 0.6, 0.85);
    return finish(o, 0.48);
  },
  tap() {
    const o = buf(0.15);
    wood(o, 0, 620, 0.7);
    tone(o, 0, 310, 0.3, 0.1, { attack: 0.002 });
    return finish(o, 0.4);
  },
  tada() {
    const o = buf(1.7);
    marimba(o, 0, 392, 0.45); marimba(o, 0.12, 523.25, 0.45); marimba(o, 0.24, 659.26, 0.45);
    for (const [f, g] of [[523.25, 0.4], [783.99, 0.4], [1046.5, 0.35]]) marimba(o, 0.4, f, g, 1.2);
    return finish(o, 0.5);
  },
  whoosh() {
    const o = buf(0.42), r = rng(24);
    noise(o, 0, 0.4, 1, (p) => 380 + 1500 * hump(p * 0.75), 1.5, (p) => hump(Math.sqrt(p)), r);
    return finish(o, 0.28, { lp: 3000 });
  },
  boing() {
    const o = buf(0.55);
    tone(o, 0, 175, 0.8, 0.5, { glideTo: 330, glide: 0.09, vib: 0.16, vibHz: 13, attack: 0.005 });
    tone(o, 0, 350, 0.2, 0.3, { glideTo: 660, glide: 0.09, vib: 0.16, vibHz: 13, attack: 0.005 });
    wood(o, 0, 520, 0.22);
    return finish(o, 0.45);
  },
};
export const SFX_NAMES = Object.keys(MAKE);
export const LOOPABLE = new Set(['sizzle']);

const cache = new Map();
export function renderSfx(name) {
  if (!cache.has(name)) {
    const make = MAKE[name];
    if (!make) throw new Error('없는 효과음: ' + name);
    cache.set(name, make());
  }
  return cache.get(name);
}
