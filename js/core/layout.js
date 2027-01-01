// 화면 배치 계산. 부록 8.1 의 규칙이며 /tmp/chk/layout.py 와 같은 값을 낸다.
// W, H 는 안전 영역을 뺀 창 크기. 좌표는 그 왼쪽 위가 0,0.
const { floor, min, max } = Math;
export const LOCK = { x: 16, y: 16, w: 44, h: 44, kind: 'adult' };

const R = (x, y, w, h, kind) => ({ x, y, w, h, kind });
const half = (n) => floor(n / 2);
const even = (n) => 2 * half(n);
// 파이썬 round 와 같은 반올림(정확히 .5 는 짝수로)
const round = (v) => {
  const f = floor(v), d = v - f;
  return d > 0.5 || (d === 0.5 && f % 2 !== 0) ? f + 1 : f;
};
const grid = (x, y, c, kind, g = 8) =>
  [[0, 0], [1, 0], [0, 1], [1, 1]].map(([i, j]) => R(x + i * (c + g), y + j * (c + g), c, c, kind));

export function supported(W, H) {
  return H > W ? W >= 320 && H >= 451 : W >= 568 && H >= 265;
}

// 화면 부족(12b)에서 그림을 얼마나 넣을지: 1 좌우 2열, 2 위아래, 3 글만
export function smallMode(W, H) {
  if (W >= 560 && H >= 240) return 1;
  if (W >= 300 && H >= 400) return 2;
  return 3;
}

export function layout(W, H) {
  const P = H > W;
  // 아이패드처럼 양쪽이 모두 넓은 창에서는 그림을 더 키운다(첫 시험 뒤 기획 8.1 의 상한을 올린 부분)
  const big = min(W, H) >= 700, cap = (a, b) => (big ? b : a);
  const aw = W - 84, ah = H - 84;

  const pair = (capA, capB, first, ka, kb) => {
    if (P) {
      const h = ah - 8;
      let a, b;
      if (first === 'bear') {
        b = min(capB, W - 32, floor(0.55 * h));
        a = min(capA, h - b, round(0.825 * b));
      } else {
        b = min(capB, W - 32, h - round(0.55 * h));
        a = min(capA, W - 32, h - b);
      }
      const y = 68 + half(ah - a - b - 8);
      return [R(half(W - a), y, a, a, ka), R(half(W - b), y + a + 8, b, b, kb)];
    }
    const s = min(capA, half(aw - 8), H - 32);
    const x = 68 + half(aw - 2 * s - 8), y = half(H - s);
    return [R(x, y, s, s, ka), R(x + s + 8, y, s, s, kb)];
  };

  const [bear2, start] = pair(P ? cap(360, 500) : cap(440, 560), cap(440, 600), 'bear', 'child', 'child');
  const [oven, bear6] = pair(P ? cap(480, 640) : cap(320, 540), cap(320, P ? 500 : 540), 'oven', 'art', 'child');

  let prep;
  if (P) prep = { board: R(16, 68, W - 32, H - 220, 'child'), bowl: R(16, H - 144, W - 32, 128, 'art') };
  else {
    const q = min(240, half(H));
    prep = { board: R(68, 16, W - 16 - q - 8 - 68, H - 32, 'child'), bowl: R(W - 16 - q, half(H - q), q, q, 'art') };
  }

  // 수확: 심은 것 셋 + 바구니. 낮은 가로 창은 한 줄, 나머지는 2×2
  let pick;
  {
    const row = min(floor((aw - 24) / 4), H - 32), sq = min(half(P ? W - 40 : aw - 8), half(P ? ah - 8 : H - 40));
    const c = min(cap(240, 440), !P && row > sq ? row : sq);
    const cells = !P && row > sq
      ? [0, 1, 2, 3].map((i) => R(68 + half(aw - 4 * c - 24) + i * (c + 8), half(H - c), c, c, 'child'))
      : grid(P ? half(W - 2 * c - 8) : 68 + half(aw - 2 * c - 8), P ? 68 + half(ah - 2 * c - 8) : half(H - 2 * c - 8), c, 'child');
    pick = { spots: cells.slice(0, 3), basket: { ...cells[3], kind: 'art' } };
  }

  const d = P ? min(cap(560, 720), W - 32, ah) : min(cap(560, 720), aw, H - 32);
  const sauce = {};
  if (P) sauce.dough = R(half(W - d), 68 + half(ah - d), d, d, 'child');
  else {
    const x = 68 + half(aw - d);
    sauce.dough = R(x, half(H - d), d, d, 'child');
    const f = min(cap(200, 300), x - 8 - 68);
    if (f >= 128) sauce.bearface = R(68, half(H - f), f, f, 'art');
  }

  let p, c, tx, ty, px, py;
  if (P) {
    p = even(min(cap(560, 700), W - 136));
    c = min(cap(200, 250), half(W - 40), half(H - 32 - 8 - p - 8));
    if (c < 128) { c = 128; p = even(min(p, H - 40 - 2 * c - 8)); }
    const t = 2 * c + 8;
    ty = H - 16 - t; tx = half(W - t);
    px = half(W - p); py = 16 + half(ty - 8 - 16 - p);
    if (big) { // 피자와 쟁반을 가까이 두고 함께 가운데로
      const g = min(40, ty - py - p), top = max(16, half(H - p - g - t));
      py = top; ty = top + p + g;
    }
  } else {
    c = min(cap(200, 250), half(H - 40), half(W - 92 - 200 - 8));
    const t = 2 * c + 8;
    tx = W - 16 - t; ty = half(H - t);
    const pw = tx - 8 - 68;
    p = even(min(cap(560, 700), pw, H - 32));
    px = 68 + half(pw - p); py = half(H - p);
  }
  const tray = grid(tx, ty, c, 'child');

  let friends, slices, mode = 'std';
  if (P && W <= 480 && H >= W + 220) {
    // 긴 세로 창: 친구를 키우고 조각을 줄인다
    mode = 'tall';
    const fc = 2 * floor((W - 92) / 4), F = 2 * fc + 8;
    const s = min(max(128, floor(W / 2.6)), half(H - 32 - 8 - F - 8));
    const slack = H - 32 - 8 - F - (2 * s + 8);
    friends = grid(68, 16, fc, 'seat');
    slices = grid(half(W - 2 * s - 8), 16 + F + 8 + floor(slack / 3), s, 'child');
  } else {
    friends = grid(px, py, half(p - 8), 'seat');
    slices = tray.map((r) => ({ ...r }));
  }

  const full = P ? R(16, 68, W - 32, H - 84, 'art') : R(68, 16, W - 84, H - 32, 'art');
  let rest;
  if (P) {
    const w = half(W - 40);
    rest = {
      art: R(16, 68, W - 32, H - 144 - 8 - 68, 'art'), artFull: { ...full },
      buttons: [0, 1].map((i) => R(16 + i * (w + 8), H - 144, w, 128, 'child')),
    };
  } else {
    const c9 = min(200, half(H - 40)), y = half(H - 2 * c9 - 8);
    rest = {
      art: R(68, 16, W - 16 - 200 - 8 - 68, H - 32, 'art'), artFull: { ...full },
      buttons: [0, 1].map((i) => R(W - 216, y + i * (c9 + 8), 200, c9, 'child')),
    };
  }

  const [dx, dy] = P ? [half(W - 208), 172] : [W - 276, half(H - 208)];
  const close = R(W - 60, 16, 44, 44, 'adult');
  const title = R(16, 16, min(160, W - 92), 44, 'art');
  const keys = [];
  for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) keys.push(R(dx + i * 72, dy + j * 72, 64, 64, 'adult'));

  let cards;
  if (P) {
    const h = min(cap(240, 380), floor((H - 48) / 3)), y = half(H - 3 * h - 16);
    cards = [0, 1, 2].map((i) => R(68, y + i * (h + 8), W - 136, h, 'child'));
  } else {
    const w = min(cap(280, 400), floor((aw - 16) / 3)), h = min(cap(360, 520), H - 32), x = 68 + half(aw - 3 * w - 16);
    cards = [0, 1, 2].map((i) => R(x + i * (w + 8), half(H - h), w, h, 'child'));
  }

  let error;
  if (P) {
    const s = min(200, half(ah - 8)), y = 68 + half(ah - 2 * s - 8), x = half(W - s);
    error = { bear: R(x, y, s, s, 'art'), retry: R(x, y + s + 8, s, s, 'child') };
  } else {
    const s = min(200, half(aw - 8), H - 32), x = 68 + half(aw - 2 * s - 8), y = half(H - s);
    error = { bear: R(x, y, s, s, 'art'), retry: R(x + s + 8, y, s, s, 'child') };
  }

  return {
    portrait: P, mode,
    guide: { content: R(16, 16, W - 32, H - 96, 'art'), ok: R(16, H - 72, W - 32, 56, 'adult') },
    title: { bear: bear2, start },
    prep, pick, sauce,
    topping: { pizza: R(px, py, p, p, 'art'), tray },
    bake: { oven, bear: bear6 },
    share: { friends, slices },
    finish: { art: { ...full } },
    rest,
    gate: { close, title, q: R(16, 68, P ? W - 32 : W - 300, 96, 'art'), keys },
    menu: { close: { ...close }, title: { ...title }, list: R(16, 68, W - 32, H - 84, 'adult') },
    select: { cards },
    error,
  };
}
