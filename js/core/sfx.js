// 효과음. 파일 없이 숫자 계산으로 만든다(나무 건반·마림바 계열).
// 브라우저 없이도 시험할 수 있게 Web Audio 를 쓰지 않는 순수 함수다.
export const SR = 44100;
const TAU = Math.PI * 2;

export function rng(seed) {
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

// 목소리 하나: 성대 펄스(고르지 않은 떨림 + 숨소리)를 공명 셋에 차례로 통과시킨다.
// 동물 소리, 환호, 웃음과 옹알이(babble.js)가 함께 쓴다. f0/formants/amp/breath 는 초(t)의 함수.
export function vocal(out, at, len, { f0, formants, amp, breath = () => 0.05, open = 0.62, close = 0.13, rnd, sr = SR, width = 1, bright = 1.1 }) {
  const start = Math.round(at * sr), N = Math.min(Math.round(len * sr), out.length - start), STEP = 24;
  const A = [0, 0, 0], B = [0, 0, 0], C = [0, 0, 0], y1 = [0, 0, 0], y2 = [0, 0, 0], BW = [90 * width, 120 * width, 220 * width];
  const lk = 1 - Math.exp((-TAU * 1500) / sr);
  let ph = 0, was = 0, hz = 200, a = 0, br = 0, da = 0, low = 0, jit = 1, shim = 1, slow = 0;
  for (let n = 0; n < N; n++) {
    if (n % STEP === 0) {
      const t = n / sr;
      slow += (rnd() * 2 - 1 - slow) * 0.05;       // 천천히 흔들리는 음높이
      hz = f0(t) * (1 + slow * 0.02);
      const F = formants(t);
      br = breath(t);
      const next = amp(t + STEP / sr);
      if (!n) a = amp(0);
      da = (next - a) / STEP;
      for (let i = 0; i < 3; i++) {
        const f = Math.max(F[i], i ? 0 : hz * 0.95), r = Math.exp((-Math.PI * BW[i] * (1 + f / 4000)) / sr); // 첫 공명이 기본음 밑으로 가면 소리가 빈다
        C[i] = -r * r; B[i] = 2 * r * Math.cos((TAU * f) / sr); A[i] = 1 - B[i] - C[i];
      }
    }
    ph += (hz * jit) / sr;
    if (ph >= 1) { ph -= 1; jit = 1 + (rnd() - 0.5) * 0.012; shim = 1 + (rnd() - 0.5) * 0.08; }
    // 천천히 열리고 빨리 닫히는 펄스. 닫힘이 짧을수록 밝다
    const up = open - close, g = ph < up ? 0.5 - 0.5 * Math.cos((Math.PI * ph) / up) : ph < open ? 0.5 + 0.5 * Math.cos((Math.PI * (ph - up)) / close) : 0;
    let x = (g - was) * (sr / hz) * 0.12 * shim + (rnd() * 2 - 1) * br * (0.35 + 0.65 * g);
    was = g;
    for (let i = 0; i < 3; i++) { const y = A[i] * x + B[i] * y1[i] + C[i] * y2[i]; y2[i] = y1[i]; y1[i] = y; x = y; }
    a += da;
    low += lk * (x - low);
    out[start + n] += (x + (x - low) * bright) * a; // 높은 공명을 조금 세워 모음이 또렷하게
  }
}
// 구간 잇기: pts [[t,v],...] 를 부드럽게 지나는 함수(v 는 수 또는 배열)
export function curve(pts) {
  return (t) => {
    let i = 1;
    while (i < pts.length - 1 && t > pts[i][0]) i++;
    const [t0, a] = pts[i - 1], [t1, b] = pts[i];
    const p = Math.max(0, Math.min(1, (t - t0) / (t1 - t0 || 1))), e = p * p * (3 - 2 * p);
    return Array.isArray(a) ? a.map((v, k) => v + (b[k] - v) * e) : a + (b - a) * e;
  };
}

function lowpass(x, hz, loop) {
  const a = 1 - Math.exp((-TAU * hz) / SR);
  let y = 0;
  if (loop) for (let i = x.length - 400; i < x.length; i++) y += a * (x[i] - y); // 끝의 값으로 데워 두어야 이음매가 없다
  for (let i = 0; i < x.length; i++) { y += a * (x[i] - y); x[i] = y; }
  return x;
}
function finish(x, peak, { loop = false, lp = 7000 } = {}) {
  lowpass(x, lp, loop);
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
  // ---------- 2차: 밭과 농장 ----------
  // 열매 똑: 줄기가 튕기고 잎이 살짝
  pluck() {
    const o = buf(0.3), r = rng(31);
    tone(o, 0, 420, 0.7, 0.16, { glideTo: 660, glide: 0.02, attack: 0.002 });
    wood(o, 0.004, 990, 0.3);
    noise(o, 0.03, 0.2, 0.28, (p) => 2100 - 700 * p, 1, fall(4), r);
    return finish(o, 0.46, { lp: 5200 });
  },
  // 바구니에 툭
  thud() {
    const o = buf(0.3), r = rng(32);
    tone(o, 0, 230, 0.9, 0.2, { glideTo: 135, glide: 0.03, attack: 0.004 });
    wood(o, 0.002, 340, 0.45);
    noise(o, 0, 0.09, 0.3, () => 900, 0.9, fall(5), r);
    return finish(o, 0.48, { lp: 3000 });
  },
  // 물에 퐁당
  splash() {
    const o = buf(0.62), r = rng(33);
    tone(o, 0, 420, 0.5, 0.14, { glideTo: 210, glide: 0.03, attack: 0.004 });
    noise(o, 0.01, 0.42, 0.75, (p) => 1700 - 900 * p, 0.8, fall(5), r);
    for (let i = 0; i < 7; i++) { const f = 520 + r() * 620; tone(o, 0.1 + i * 0.055 + r() * 0.03, f, 0.24 * (1 - i * 0.1), 0.08, { glideTo: f * 1.6, glide: 0.02, attack: 0.004 }); }
    return finish(o, 0.44, { lp: 4200 });
  },
  // 물방울 뽀글
  bubble() {
    const o = buf(0.34);
    [[0, 360], [0.075, 480], [0.15, 430], [0.2, 620]].forEach(([t, f], i) => tone(o, t, f, 0.6 - i * 0.08, 0.09, { glideTo: f * 1.75, glide: 0.025, attack: 0.005 }));
    return finish(o, 0.42, { lp: 4200 });
  },
  // 고무 오리: 눌러서 뺙, 놓으며 작게 꾹
  squeak() {
    const o = buf(0.42), r = rng(34);
    vocal(o, 0, 0.2, { rnd: r, f0: curve([[0, 560], [0.05, 860], [0.13, 900], [0.2, 700]]), formants: () => [880, 1750, 2700], amp: curve([[0, 0], [0.018, 1], [0.13, 0.85], [0.2, 0]]), breath: () => 0.12, open: 0.5 });
    vocal(o, 0.235, 0.13, { rnd: r, f0: curve([[0, 820], [0.13, 560]]), formants: () => [760, 1500, 2600], amp: curve([[0, 0], [0.02, 0.5], [0.13, 0]]), breath: () => 0.2, open: 0.5 });
    return finish(o, 0.4, { lp: 4200 });
  },
  // 닭: 꼬 꼬 꼬꼬댁
  cluck() {
    const o = buf(0.95), r = rng(35);
    const say = (t, d, a, b, g, f) => vocal(o, t, d, { rnd: r, f0: curve([[0, a * 0.85], [d * 0.25, a], [d * 0.6, b], [d, b * 0.8]]), formants: curve([[0, [420, 1000, 2500]], [d * 0.4, f], [d, [480, 1150, 2500]]]), amp: curve([[0, 0], [0.01, g], [d * 0.6, g * 0.75], [d, 0]]), breath: () => 0.1, open: 0.5 });
    say(0, 0.085, 430, 360, 0.7, [680, 1200, 2600]);
    say(0.15, 0.085, 450, 380, 0.75, [680, 1200, 2600]);
    say(0.3, 0.08, 460, 420, 0.8, [680, 1200, 2600]);
    say(0.42, 0.42, 520, 720, 1, [860, 1550, 2700]);
    return finish(o, 0.44, { lp: 4200 });
  },
  // 송아지: 음메~
  moo() {
    const o = buf(1.25), r = rng(36);
    vocal(o, 0, 1.2, {
      rnd: r, open: 0.56, breath: () => 0.05,
      f0: (t) => curve([[0, 165], [0.3, 196], [0.75, 220], [1.2, 158]])(t) * (1 + 0.012 * Math.sin(TAU * 5.2 * t)),
      formants: curve([[0, [290, 950, 2200]], [0.2, [300, 950, 2200]], [0.42, [480, 1250, 2300]], [0.85, [440, 900, 2200]], [1.2, [330, 760, 2200]]]),
      amp: curve([[0, 0], [0.08, 0.55], [0.22, 0.6], [0.42, 1], [0.85, 0.9], [1.2, 0]]),
    });
    return finish(o, 0.46, { lp: 3600 });
  },

  // ---------- 반죽, 섞기, 주스 ----------
  // 반죽 꾹: 폭신하게 눌리고 살짝 되돌아온다
  knead() {
    const o = buf(0.4), r = rng(37);
    tone(o, 0, 250, 0.8, 0.26, { glideTo: 150, glide: 0.06, attack: 0.012 });
    tone(o, 0.15, 210, 0.3, 0.16, { glideTo: 330, glide: 0.06, attack: 0.015 });
    noise(o, 0, 0.28, 0.55, (p) => 520 + 260 * Math.sin(p * 9), 1.6, hump, r);
    return finish(o, 0.46, { lp: 2800 });
  },
  // 믹서(반복용): 모든 배음과 흔들림이 길이에 딱 맞아 이음매가 없다
  whirl() {
    const L = 2, X = 0.3, n = Math.round(L * SR), o = new Float32Array(n), raw = buf(L + X), r = rng(38);
    const H = [[130, 0.5], [131.5, 0.3], [260, 0.42], [262, 0.2], [390, 0.3], [520, 0.2], [523, 0.12], [780, 0.08], [1040, 0.05]];
    for (let i = 0; i < n; i++) {
      const t = i / SR, wob = 0.82 + 0.18 * Math.sin(TAU * 7 * t), bend = 0.9 * Math.sin(TAU * 0.5 * t);
      let v = 0;
      for (const [f, g] of H) v += g * Math.sin(TAU * f * t + (bend * f) / 130);
      o[i] = v * wob;
    }
    noise(raw, 0, L + X, 0.5, (p) => 1000 + 140 * Math.sin(p * 30), 0.9, () => 1, r);
    for (let t = 0.03; t < L + X - 0.1; t += 0.09 + r() * 0.13) { const f = 380 + r() * 420; tone(raw, t, f, 0.34, 0.07, { glideTo: f * 1.5, glide: 0.02, attack: 0.004 }); }
    for (let i = 0; i < n; i++) { const a = Math.min(1, i / (X * SR)); o[i] += raw[i] * Math.sqrt(a) + (a < 1 ? raw[n + i] * Math.sqrt(1 - a) : 0); }
    return finish(o, 0.26, { loop: true, lp: 3200 });
  },
  // 쪼르르: 차오를수록 음이 높아진다
  pour() {
    const o = buf(0.95), r = rng(39);
    noise(o, 0, 0.9, 0.3, (p) => 800 + 700 * p, 1.4, (p) => Math.min(1, p * 9) * Math.min(1, (1 - p) * 5), r);
    for (let t = 0.02; t < 0.84; t += 0.032 + r() * 0.03) { const f = 380 + 480 * (t / 0.85) + r() * 120; tone(o, t, f, 0.26 + r() * 0.2, 0.07, { glideTo: f * 1.35, glide: 0.018, attack: 0.004 }); }
    return finish(o, 0.38, { lp: 3800 });
  },
  // 컵 짠
  clink() {
    const o = buf(0.8);
    for (const [at, g] of [[0, 0.5], [0.05, 0.2]]) { tone(o, at, 1318.5, g, 0.6, { attack: 0.002 }); tone(o, at, 1975.5, g * 0.5, 0.4, { attack: 0.002 }); tone(o, at, 3350, g * 0.14, 0.16, { attack: 0.001 }); }
    wood(o, 0, 659.3, 0.25);
    return finish(o, 0.4, { lp: 5000 });
  },
  // 휘휘 젓기: 그릇을 한 바퀴 돌고 나무 그릇에 톡
  stir() {
    const o = buf(0.42), r = rng(40);
    noise(o, 0, 0.36, 0.9, (p) => 560 + 620 * hump(p), 1.7, hump, r);
    tone(o, 0.02, 190, 0.35, 0.2, { glideTo: 260, glide: 0.08, attack: 0.02 });
    wood(o, 0.26, 520, 0.4);
    return finish(o, 0.4, { lp: 3400 });
  },

  // ---------- 잔치와 반응 ----------
  // 후~
  blow() {
    const o = buf(0.6), r = rng(41);
    noise(o, 0, 0.56, 1, (p) => 900 - 320 * p, 1.1, (p) => Math.min(1, p * 7) * (1 - p) ** 1.3, r);
    noise(o, 0, 0.5, 0.3, (p) => 1900 - 500 * p, 1, (p) => Math.min(1, p * 7) * (1 - p) ** 1.6, r);
    return finish(o, 0.34, { lp: 3000 });
  },
  // 반짝: 높은 건반 넷
  sparkle() {
    const o = buf(0.95);
    [1046.5, 1318.5, 1568, 2093].forEach((f, i) => { tone(o, i * 0.065, f, 0.42 - i * 0.05, 0.5, { attack: 0.003 }); tone(o, i * 0.065, f * 2, 0.07, 0.2, { attack: 0.002 }); });
    return finish(o, 0.36, { lp: 5200 });
  },
  // 와아! 여섯이 저마다 조금 다르게 + 작은 손뼉
  cheer() {
    const o = buf(1.15), r = rng(42);
    [[0, 330, 1], [0.04, 440, 0.9], [0.02, 262, 0.8], [0.09, 494, 0.7], [0.06, 392, 0.8], [0.12, 587, 0.5]].forEach(([at, f, g], i) => {
      const d = 0.72 + r() * 0.2, k = 0.92 + 0.05 * i, v = 4.6 + r() * 1.6;
      vocal(o, at, d, {
        rnd: r, breath: () => 0.14,
        f0: (t) => curve([[0, f * 0.84], [0.16, f * 1.06], [d * 0.55, f * 1.1], [d, f * 0.86]])(t) * (1 + 0.014 * Math.sin(TAU * v * t + i)),
        formants: curve([[0, [340 * k, 760 * k, 2300 * k]], [0.13, [820 * k, 1350 * k, 2650 * k]], [d, [700 * k, 1250 * k, 2600 * k]]]),
        amp: curve([[0, 0], [0.07, g * 0.7], [0.18, g], [d * 0.6, g * 0.7], [d, 0]]),
      });
    });
    for (const t of [0.14, 0.27, 0.41, 0.53, 0.66, 0.8]) noise(o, t, 0.05, 1.1 * (1 - t * 0.5), () => 1250, 1.2, fall(6), r);
    return finish(o, 0.42, { lp: 3800 });
  },
  // 히히히
  giggle() {
    const o = buf(0.72), r = rng(43);
    [470, 520, 480, 440, 400].forEach((f, i) => {
      const t = i * 0.125, g = 1 - i * 0.13;
      noise(o, t, 0.04, 0.1 * g, () => 1700, 1, hump, r);
      vocal(o, t + 0.022, 0.085, { rnd: r, f0: curve([[0, f * 0.96], [0.03, f * 1.1], [0.085, f * 0.94]]), formants: () => [480, 1900, 2800], amp: curve([[0, 0], [0.018, g], [0.045, g * 0.8], [0.085, 0]]), breath: () => 0.16 });
    });
    return finish(o, 0.38, { lp: 3600 });
  },
  // 빨대로 후루룩, 끝에 뽁
  slurp() {
    const o = buf(0.66), r = rng(44);
    noise(o, 0, 0.5, 0.9, (p) => 620 + 900 * p, 2.2, (p) => hump(Math.sqrt(p)) * (0.62 + 0.38 * Math.sin(p * 0.5 * TAU * 26)), r);
    for (let t = 0.03; t < 0.46; t += 0.055) tone(o, t, 420 + 700 * t, 0.26, 0.05, { glideTo: 640 + 900 * t, glide: 0.02, attack: 0.004 });
    tone(o, 0.53, 420, 0.5, 0.09, { glideTo: 840, glide: 0.02, attack: 0.004 });
    return finish(o, 0.38, { lp: 3400 });
  },
  // 가루 포옥
  poof() {
    const o = buf(0.42), r = rng(45);
    noise(o, 0, 0.4, 1, (p) => 950 - 600 * p, 0.8, (p) => Math.min(1, p * 14) * (1 - p) ** 2.4, r);
    tone(o, 0, 300, 0.4, 0.18, { glideTo: 170, glide: 0.05, attack: 0.012 });
    return finish(o, 0.42, { lp: 2600 });
  },
  // 달걀 톡, 바삭, 쏙
  crack() {
    const o = buf(0.42), r = rng(46);
    wood(o, 0, 980, 0.5);
    [0.0, 0.07, 0.088, 0.112, 0.13].forEach((t, i) => noise(o, t, 0.022, i ? 0.7 - i * 0.08 : 0.5, () => 2200 - i * 180, 1.6, fall(6), r));
    tone(o, 0.2, 480, 0.55, 0.13, { glideTo: 230, glide: 0.03, attack: 0.006 });
    return finish(o, 0.44, { lp: 4600 });
  },
  // 카드 넘김
  page() {
    const o = buf(0.24), r = rng(47);
    noise(o, 0, 0.15, 0.8, (p) => 1100 + 1300 * p, 1.1, hump, r);
    wood(o, 0.125, 700, 0.42);
    return finish(o, 0.36, { lp: 3800 });
  },
};
export const SFX_NAMES = Object.keys(MAKE);
export const LOOPABLE = new Set(['sizzle', 'whirl']);

const cache = new Map();
export function renderSfx(name) {
  if (!cache.has(name)) {
    const make = MAKE[name];
    if (!make) throw new Error('없는 효과음: ' + name);
    cache.set(name, make());
  }
  return cache.get(name);
}
