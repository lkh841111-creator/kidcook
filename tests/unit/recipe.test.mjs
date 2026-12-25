import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadRecipe, newDish, validateRecipe } from '../../js/core/recipe.js';
import { sampleDish } from '../../js/core/flow.js';
const raw = readFileSync(new URL('../../data/pizza.json', import.meta.url), 'utf8');
const pizza = () => JSON.parse(raw);

test('피자 데이터가 규칙에 맞다', () => {
  assert.deepEqual(validateRecipe(pizza()), []);
  assert.deepEqual(pizza().steps.map((s) => s.type), ['tapPrep', 'spread', 'place', 'cook', 'serve']);
});
test('잘못된 데이터를 잡는다', () => {
  const bad = (f) => { const r = pizza(); f(r); return validateRecipe(r).length > 0; };
  assert.ok(bad((r) => { r.steps[0].type = 'fly'; }));
  assert.ok(bad((r) => { r.steps[0].voice.intro = 'v99'; }));
  assert.ok(bad((r) => { r.steps[0].items[0].sfx = 'boom'; }));
  assert.ok(bad((r) => { r.steps[1].minGain = 0.05; }));
  assert.ok(bad((r) => { r.steps[2].next.glowAt = 99; }));
  assert.ok(bad((r) => { r.steps[4].guests.pop(); }));
  assert.ok(bad((r) => { r.steps[1].id = 'prep'; }));
  assert.ok(validateRecipe(null).length);
});
test('읽기 실패는 예외', async () => {
  await assert.rejects(loadRecipe('pizza', { fetcher: async () => ({ ok: false, status: 404 }) }));
  const r = await loadRecipe('pizza', { fetcher: async (u) => { assert.equal(u, './data/pizza.json'); return { ok: true, json: async () => pizza() }; } });
  assert.deepEqual(newDish(r), { recipeId: 'pizza', shape: 'circle', stage: 'raw', layers: [], portionsLeft: 4 });
});
test('시험용으로 채운 요리', () => {
  const d = sampleDish(pizza(), 4);
  assert.equal(d.stage, 'baked'); assert.equal(d.layers[0].coverage, 1); assert.ok(d.layers[1].items.length >= 8);
  for (const i of d.layers[1].items) assert.ok(Math.hypot(i.x, i.y) < 0.8);
});
