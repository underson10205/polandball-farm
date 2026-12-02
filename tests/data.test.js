// データ整合性テスト: node tests/data.test.js
const assert = require('assert');
const { CHARACTERS, BY_ID, RANKS, STAT_KEYS } = require('../js/data/characters.js');
const { RECIPES, findResult, usedIn, calcBaseGNeeds } = require('../js/data/recipes.js');
const { SKILLS, UNIQUE_SKILLS, STARTER_UNIQUE } = require('../js/data/skills.js');

// 48体 / ID重複なし / ランク内訳
assert.strictEqual(CHARACTERS.length, 150, '全150体');
assert.strictEqual(new Set(CHARACTERS.map((c) => c.id)).size, 150, 'ID重複なし');
const counts = { G: 24, F: 25, E: 28, D: 25, C: 19, B: 13, A: 10, S: 6 };
RANKS.forEach((r) => assert.strictEqual(CHARACTERS.filter((c) => c.rank === r).length, counts[r], `${r}ランク数`));
CHARACTERS.forEach((c) => STAT_KEYS.forEach((k) => assert.ok(c.base[k] > 0 && c.base[k] <= 3000, `${c.id}.${k}`)));

// レシピ: 36件 / 参照存在 / 結果ランクが素材より上 / 結果の重複なし / ペア重複なし
assert.strictEqual(RECIPES.length, 126, 'G以外の126体ぶんのレシピ');
const results = new Set();
const pairs = new Set();
RECIPES.forEach((r) => {
  [r.a, r.b, r.result].forEach((id) => assert.ok(BY_ID[id], `未定義ID: ${id}`));
  assert.ok(BY_ID[r.result].rankIndex > BY_ID[r.a].rankIndex, `${r.result} > ${r.a}`);
  assert.ok(BY_ID[r.result].rankIndex > BY_ID[r.b].rankIndex, `${r.result} > ${r.b}`);
  assert.ok(!results.has(r.result), `結果重複: ${r.result}`);
  results.add(r.result);
  const p = [r.a, r.b].sort().join('+');
  assert.ok(!pairs.has(p), `ペア重複: ${p}`);
  pairs.add(p);
  assert.strictEqual(findResult(r.b, r.a), r.result, '順不同');
});
// G以外は全員いずれかのレシピで作れる
CHARACTERS.filter((c) => c.rank !== 'G').forEach((c) => assert.ok(results.has(c.id), `${c.id}のレシピなし`));

// Gランク12体から全キャラへ到達可能 (到達可能性の閉包)
const have = new Set(CHARACTERS.filter((c) => c.rank === 'G').map((c) => c.id));
let changed = true;
while (changed) {
  changed = false;
  RECIPES.forEach((r) => { if (have.has(r.a) && have.has(r.b) && !have.has(r.result)) { have.add(r.result); changed = true; } });
}
assert.strictEqual(have.size, 150, `到達不可: ${CHARACTERS.filter((c) => !have.has(c.id)).map((c) => c.id)}`);

// 技
assert.strictEqual(new Set(SKILLS.map((s) => s.id)).size, SKILLS.length);
SKILLS.forEach((s) => assert.ok(['pow', 'int'].includes(s.type) && ['close', 'near', 'mid', 'far'].includes(s.range)));
assert.strictEqual(UNIQUE_SKILLS.length, 900, '全150体x6固有技');
CHARACTERS.forEach((c) => assert.ok(STARTER_UNIQUE[c.id], `初期固有技あり: ${c.id}`));
CHARACTERS.forEach((c) => {
  const pref = c.base.pow > c.base.int ? 'pow' : c.base.int > c.base.pow ? 'int' : 'bal';
  if (pref !== 'bal') {
    UNIQUE_SKILLS.filter((s) => s.owner === c.id).forEach((s) => assert.strictEqual(s.type, pref, `固有技タイプ一致: ${c.id} ${s.name}`));
  }
});
CHARACTERS.filter((c) => c.rank !== 'S').forEach((c) => assert.ok(usedIn(c.id).length > 0, `進化先なし: ${c.rank} ${c.id}`));
const spNeeds = calcBaseGNeeds('space_poland'); assert.ok(Object.keys(spNeeds).every((id) => BY_ID[id].rank === 'G') && Object.values(spNeeds).reduce((a, b) => a + b, 0) >= 8, '宇宙ポーランドのGランク必要体数が算出できる');
console.log('OK: 150体 / 126レシピ / 全キャラ到達可能 / 技', SKILLS.length);
