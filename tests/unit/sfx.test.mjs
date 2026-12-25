import test from 'node:test';
import assert from 'node:assert/strict';
import { SFX_NAMES, SR, renderSfx } from '../../js/core/sfx.js';
test('효과음 15종: 길이, 최대값, 깨짐 없음', () => {
  assert.deepEqual([...SFX_NAMES].sort(), 'squish soft crunch swish pop bell sizzle ding munch snore greet tap tada whoosh boing'.split(' ').sort());
  for (const n of SFX_NAMES) {
    const x = renderSfx(n), sec = x.length / SR;
    let peak = 0, jump = 0;
    for (let i = 0; i < x.length; i++) { assert.ok(Number.isFinite(x[i]), n); peak = Math.max(peak, Math.abs(x[i])); if (i) jump = Math.max(jump, Math.abs(x[i] - x[i - 1])); }
    assert.ok(peak > 0.15 && peak <= 0.501, `${n} 최대 ${peak}`);
    assert.ok(sec > 0.1 && sec < 2.6, `${n} 길이 ${sec}`);
    assert.ok(jump < 0.3, `${n} 튐 ${jump}`);
    if (n !== 'sizzle') assert.ok(Math.abs(x[0]) < 0.01 && Math.abs(x.at(-1)) < 0.01, `${n} 끝이 0 이 아님`);
    else assert.ok(Math.abs(x[0] - x.at(-1)) < 0.12, '이음매');
  }
});
