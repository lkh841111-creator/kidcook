// 요리 데이터 읽기와 검사. validateRecipe 는 tools/check.mjs 도 쓴다.
import { stepTypes } from '../steps/registry.js';
import { LINES } from './lines.js';
import { SFX_NAMES } from './sfx.js';

const inRange = (v, a, b) => typeof v === 'number' && v >= a && v <= b;

export function validateRecipe(r, { types = stepTypes } = {}) {
  const bad = [];
  const need = (ok, msg) => { if (!ok) bad.push(msg); };
  if (!r || typeof r !== 'object') return ['요리 데이터가 비어 있음'];
  need(r.schema === 1, 'schema 는 1 이어야 함');
  need(typeof r.id === 'string' && r.id, 'id 없음');
  need(typeof r.shape === 'string', 'shape 없음');
  need(Array.isArray(r.steps) && r.steps.length > 0, 'steps 없음');
  const ids = new Set();
  for (const s of Array.isArray(r.steps) ? r.steps : []) {
    const at = `steps.${s.id ?? '?'}`;
    need(s.id && !ids.has(s.id), `${at}: id 가 없거나 겹침`);
    ids.add(s.id);
    need(types.includes(s.type), `${at}: 모르는 type ${s.type}`);
    for (const [k, v] of Object.entries(s.voice ?? {})) need(v in LINES, `${at}: 없는 음성 ${k}=${v}`);
    need(s.voice?.intro, `${at}: voice.intro 없음`);
    need(s.voice?.hint, `${at}: voice.hint 없음`);
    if (s.sfx) need(SFX_NAMES.includes(s.sfx), `${at}: 없는 효과음 ${s.sfx}`);
    if (s.type === 'tapPrep') {
      need(s.items?.length, `${at}: items 없음`);
      for (const i of s.items ?? []) {
        need(i.id && Number.isInteger(i.taps) && i.taps > 0, `${at}: 재료 ${i.id} 의 taps 오류`);
        need(SFX_NAMES.includes(i.sfx), `${at}: 없는 효과음 ${i.sfx}`);
      }
    }
    if (s.type === 'spread') {
      need(/^#[0-9a-f]{6}$/i.test(s.color), `${at}: color 오류`);
      need(inRange(s.completeAt, 0.1, 1) && inRange(s.tapBrush, 0.1, 1) && inRange(s.minGain, 0.01, 1), `${at}: 수치 오류`);
      need(s.minGain * 8 >= s.completeAt, `${at}: 8번 톡으로 끝나지 않음`);
    }
    if (s.type === 'place') {
      need(s.items?.length >= 1 && s.items.length <= 3, `${at}: items 는 1~3개`);
      need(s.next && s.next.enableAt <= s.next.glowAt && s.next.glowAt <= s.max, `${at}: next/max 오류`);
    }
    if (s.type === 'cook') need(s.seconds > 0 && s.outStage, `${at}: seconds/outStage 오류`);
    if (s.type === 'serve') need(s.portions >= 1 && s.portions <= 4 && s.guests?.length === s.portions, `${at}: portions/guests 오류`);
  }
  return bad;
}

export async function loadRecipe(id, { fetcher = (...a) => fetch(...a) } = {}) {
  const res = await fetcher(`./data/${id}.json`);
  if (!res.ok) throw new Error(`요리 데이터 실패 ${id}: ${res.status}`);
  const r = await res.json();
  const bad = validateRecipe(r);
  if (bad.length) throw new Error('요리 데이터 오류: ' + bad.join(', '));
  return r;
}

export function newDish(recipe) {
  const serve = recipe.steps.find((s) => s.type === 'serve');
  return { recipeId: recipe.id, shape: recipe.shape, stage: 'raw', layers: [], portionsLeft: serve?.portions ?? 0 };
}
