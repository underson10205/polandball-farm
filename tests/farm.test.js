// 育成エンジンのテスト: node tests/farm.test.js
const assert = require('assert');
const F = require('../js/farmEngine.js');
const E = require('../js/exploreEngine.js');
const { BY_ID } = require('../js/data/characters.js');

function seeded(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const always = (v) => () => v;

// 1) 開始・暦
{
  const G = F.newGame(); F.startRanch(G, 'poland', seeded(1));
  assert.ok(G.ranch && G.ranch.skills.length === 3);
  assert.deepStrictEqual(F.calendar(0), { year: 1, month: 1, weekInMonth: 1 });
  assert.deepStrictEqual(F.calendar(49), { year: 2, month: 1, weekInMonth: 2 });
  assert.throws(() => F.startRanch(G, 'japan', seeded(1)));
}
// 2) 軽トレ: 成功時にメインステが上がり、疲労がたまり、1週すすむ
{
  const G = F.newGame(); F.startRanch(G, 'poland', seeded(2)); const m = G.ranch; const before = m.stats.pow;
  const r = F.doTrain(G, 'dumbbell', always(0.5)); // 0.5: 失敗/ケガ/大成功にならない値
  assert.strictEqual(r.kind, 'normal'); assert.ok(m.stats.pow > before); assert.strictEqual(m.fatigue, 0, '疲労は廃止'); assert.strictEqual(m.week, 1);
}
// 3) 重トレ: メイン・サブ増、対応ステ減
{
  const G = F.newGame(); F.startRanch(G, 'poland', seeded(3)); const m = G.ranch; const s0 = { ...m.stats };
  F.doTrain(G, 'h_pow', always(0.5));
  assert.ok(m.stats.pow > s0.pow && m.stats.lif > s0.lif && m.stats.spd < s0.spd); assert.strictEqual(m.fatigue, 0);
}
// 4) 大成功 / 失敗 / ケガ / おまもり
{
  const G = F.newGame(); F.startRanch(G, 'poland', seeded(4)); G.ranch.fatigue = 0;
  assert.strictEqual(F.doTrain(G, 'run', always(0.05)).kind, 'great');
  assert.strictEqual(F.doTrain(G, 'h_pow', always(0.01)).kind, 'fail', 'ケガ廃止のため重トレ低確率は失敗のみ');
  assert.strictEqual(G.ranch.injured, 0, 'ケガしない');
  G.items.food_pow = 1; assert.ok(F.useItem(G, 'food_pow', always(0.5)).ok);
  G.items.charm = 1; assert.strictEqual(F.useItem(G, 'charm').ok, false, 'アイテムは1週1回まで');
  F.doRest(G, always(0.5)); G.ranch.charm = false;
  assert.ok(F.useItem(G, 'charm').ok, '次の週なら使える'); assert.strictEqual(F.doTrain(G, 'run', always(0.99)).kind, 'great'); assert.strictEqual(G.ranch.charm, false);
}
// 5) 休養・エサ・ショップ
{
  const G = F.newGame(); F.startRanch(G, 'poland', seeded(5)); G.ranch.fatigue = 80;
  F.doRest(G, always(0.5)); assert.ok(G.ranch.fatigue <= 35);
  assert.ok(F.doFeed(G, 'good', always(0.5)).ok); assert.strictEqual(F.doFeed(G, 'good', always(0.5)).ok, false, '月1回');
  const money = G.money; assert.ok(F.buy(G, 'food_pow', 3).ok); assert.strictEqual(G.money, money - 1200); assert.strictEqual(G.items.food_pow, 3, 'まとめ買い3個'); const p0 = G.ranch.stats.pow; const ur = F.useItem(G, 'food_pow', always(0.5)); assert.ok(ur.ok && G.ranch.stats.pow >= p0 + 2 && G.ranch.stats.pow <= p0 + 5, 'パワーおにくで2〜5アップ');
  G.money = 0; assert.strictEqual(F.buy(G, 'charm').ok, false);
  assert.strictEqual(F.buy(G, 'goldapple').ok, false, '非売品');
}
// 6) 修行: 条件を満たすと技を習得 / 満たさないと習得しない / 4週すすむ
{
  const G = F.newGame(); F.startRanch(G, 'prussia', seeded(6)); const m = G.ranch; m.stats.pow = 130;
  const w = m.week; const r = F.goCamp(G, 'europe', always(0.5));
  assert.ok(r.ok && r.learned && (r.learned.id === 'headbutt' || r.learned.id === 'u_prussia_eagle')); assert.ok(m.skills.includes(r.learned.id) && r.gains && r.gains.pow > 0); assert.strictEqual(m.week, w + 4);
  const G2 = F.newGame(); F.startRanch(G2, 'poland', seeded(7)); G2.ranch.stats.pow = 10;
  assert.strictEqual(F.goCamp(G2, 'europe', always(0.5)).learned, null);
  const G3 = F.newGame(); F.startRanch(G3, 'poland', seeded(8)); G3.money = 10; assert.strictEqual(F.goCamp(G3, 'asia', always(0.5)).ok, false);
}
// 7) 探検: 招待状 → 3ステップ → 報酬 → 2週間
{
  const G = F.newGame(); F.startRanch(G, 'poland', seeded(9));
  assert.strictEqual(E.start(G, seeded(1)).ok, false, '招待状なし');
  G.ranch.invite = { until: 999 }; G.ranch.stats.pow = G.ranch.stats.int = G.ranch.stats.spd = G.ranch.stats.ski = G.ranch.stats.def = G.ranch.stats.lif = 900;
  assert.ok(E.start(G, seeded(1)).ok); const w = G.ranch.week; let last;
  for (let i = 0; i < 3; i++) last = E.choose(G, 0, always(0.0)); // 必ず成功
  assert.ok(last.done && last.reward); assert.strictEqual(G.ranch.week, w + 2); assert.strictEqual(G.explore, null);
}
// 8) 一生シミュレーション: ランダム行動で不変条件を守り、寿命で必ず引退する
for (let seed = 1; seed <= 30; seed++) {
  const rng = seeded(seed * 77); const G = F.newGame(); const ids = ['poland', 'japan', 'prussia', 'italy'];
  F.startRanch(G, ids[seed % ids.length], rng); let guard = 0;
  while (G.ranch && guard++ < 1000) {
    const m = G.ranch; const a = rng();
    if (m.injured > 0 || m.fatigue > 70 || a < 0.1) F.doRest(G, rng);
    else if (a < 0.2) { F.doFeed(G, 'plain', rng); F.doTrain(G, 'run', rng); }
    else if (a < 0.28) F.goCamp(G, ['europe', 'asia', 'america', 'antarctic'][Math.floor(rng() * 4)], rng);
    else if (a < 0.33 && m.invite) { E.start(G, rng); while (G.explore) E.choose(G, Math.floor(rng() * 3), rng); }
    else if (a < 0.5) F.doTrain(G, F.HEAVY[Math.floor(rng() * F.HEAVY.length)].id, rng);
    else F.doTrain(G, F.LIGHT[Math.floor(rng() * 6)].id, rng);
    if (G.ranch) { Object.values(G.ranch.stats).forEach((v) => assert.ok(v >= 1 && v <= 3000)); assert.ok(G.ranch.fatigue >= 0 && G.ranch.fatigue <= 100); }
    if (G.ranch && G.ranch.retiring) F.finalizeRetire(G);
  }
  assert.strictEqual(G.ranch, null, '引退する'); assert.strictEqual(G.retired.length, 1); assert.strictEqual(G.hall.length, 1);
  assert.ok(G.retired[0].weeks >= 100 && G.retired[0].weeks <= 170 + 8 + 4, `寿命週: ${G.retired[0].weeks}`);
}

// 9) キャラ別成長タイプ（早熟・晩成）の山なりカーブ検証
{
  const G1 = F.newGame(); F.startRanch(G1, 'prussia', seeded(10)); // 早熟 (peak 0.30)
  const G2 = F.newGame(); F.startRanch(G2, 'muscovy', seeded(10)); // 晩成 (peak 0.72)
  const m1 = G1.ranch, m2 = G2.ranch;
  m1.week = Math.round(m1.lifespan * 0.30);
  m2.week = Math.round(m2.lifespan * 0.30);
  assert.ok(F.growthMult(m1) > F.growthMult(m2), '30%時点では早熟の方がよく伸びる');
  assert.strictEqual(F.stageOf(m1).id, 'peak', '早熟は30%付近がピーク');
  const m1Early = F.growthMult(m1);
  m1.week = Math.round(m1.lifespan * 0.85);
  assert.ok(m1Early > F.growthMult(m1), 'ピークを過ぎると山なりに下がる');
  m2.week = Math.round(m2.lifespan * 0.72);
  assert.strictEqual(F.stageOf(m2).id, 'peak', '晩成は72%付近がピーク');
  assert.ok(F.growthMult(m2) > F.growthMult(m1), '72%時点では晩成の方がよく伸びる');
}

// 10) 修行プレビュー(不足ステータス計算) & ピーク接近・突入・終了の3段階通知
{
  const G = F.newGame(); F.startRanch(G, 'poland', seeded(20)); // 普通 (peak 0.50)
  G.ranch.stats.pow = 85;
  const pv = F.campPreview(G, 'europe');
  const hb = pv.list.find((x) => x.skill.id === 'headbutt');
  assert.ok(hb && !hb.canLearn && hb.reqs[0].lack === 35, 'ずつきにあと35たりない');
  G.ranch.stats.pow = 150;
  const pv2 = F.campPreview(G, 'europe');
  assert.strictEqual(pv2.nextSkill.id, 'headbutt', '条件達成で次回習得予定に表示');
  // 一生ぶん進めて3つのピーク通知がすべて1回ずつ出ることを確認
  let near = 0, on = 0, end = 0;
  while (G.ranch && !G.ranch.retiring) {
    const msgs = F.advanceWeeks(G, 1, seeded(21));
    msgs.forEach((m) => { if (m.startsWith('📣')) near++; if (m.startsWith('🔥')) on++; if (m.startsWith('🌅')) end++; });
  }
  assert.strictEqual(near, 1, 'ピーク接近通知は1回');
  assert.strictEqual(on, 1, 'ピーク突入通知は1回');
  assert.strictEqual(end, 1, 'ピーク終了通知は1回');
}
// 11) 技の自由なセット／外し・同一距離最大4つ制限
{
  const G = F.newGame(); F.startRanch(G, 'poland', seeded(30));
  const m = G.ranch;
  assert.deepStrictEqual(F.getEquippedSkills(m), ['tackle', 'spark', 'u_poland_plunger']);
  assert.ok(F.toggleEquipSkill(G, 'spark').ok, 'ひらめきを外せる');
  assert.ok(F.toggleEquipSkill(G, 'u_poland_plunger').ok); assert.strictEqual(F.toggleEquipSkill(G, 'tackle').ok, false, '最後の1つは外せない');
  // 同じ距離(close)の4技を全部覚えさせてセット
  m.skills = ['tackle', 'headbutt', 'slam', 'treaty', 'spark'];
  m.equippedSkills = ['tackle', 'headbutt', 'slam', 'treaty'];
  assert.ok(F.toggleEquipSkill(G, 'spark').ok, '別距離(near)なら5つ目でもセット可');
  // 仮想的にclose技が5つ目だった場合のガード確認
  const S = require('../js/data/skills.js');
  S.BY_ID.__test_close5 = { id: '__test_close5', name: 'テスト', type: 'pow', range: 'close', guts: 10, power: 10, acc: 80, req: {} };
  m.skills.push('__test_close5');
  assert.strictEqual(F.toggleEquipSkill(G, '__test_close5').ok, false, '同じ距離5つ目はセット不可');
  delete S.BY_ID.__test_close5;
}
// 12) 育成キャラの途中交代（あずける・よびだす）＆途中引退
{
  const G = F.newGame(); F.startRanch(G, 'poland', seeded(40));
  F.doTrain(G, 'dumbbell', always(0.5));
  const uidA = G.ranch.uid, powA = G.ranch.stats.pow, wkA = G.ranch.week;
  assert.ok(F.parkRanch(G).ok && G.ranch === null && G.bench.length === 1, 'あずけられる');
  F.startRanch(G, 'japan', seeded(41));
  assert.strictEqual(G.ranch.charId, 'japan', '別キャラの育成開始');
  assert.ok(F.parkRanch(G).ok && G.bench.length === 2, '2体目もあずけられる');
  assert.ok(F.resumeBench(G, uidA).ok && G.ranch.uid === uidA && G.ranch.stats.pow === powA && G.ranch.week === wkA, '元の状態で育成再開');
  const rec = F.retireNow(G);
  assert.ok(rec && rec.charId === 'poland' && G.ranch === null && G.retired.length === 1 && G.hall.length === 1, '途中引退できる');
}
// 13) 4修行地で覚える技が1つも被らず、南極にもしっかり技があること
{
  const S = require('../js/data/skills.js');
  const camps = ['europe', 'asia', 'america', 'antarctic'];
  const G = F.newGame(); F.startRanch(G, 'poland', seeded(50));
  const seen = new Set();
  const counts = {};
  camps.forEach((cid) => {
    const pv = F.campPreview(G, cid);
    counts[cid] = pv.list.length;
    pv.list.forEach((x) => {
      assert.ok(!seen.has(x.skill.id), `修行地で技が重複: ${x.skill.id} in ${cid}`);
      seen.add(x.skill.id);
    });
  });
  assert.ok(counts.antarctic >= 5, `南極に十分な技がある (${counts.antarctic})`);
  camps.forEach((cid) => assert.ok(counts[cid] >= 3, `${cid}に技がある (${counts[cid]})`));
}
// 14) 毎週自動アイテム使用（おまもり・ステUPアイテム）
{
  const G = F.newGame(); F.startRanch(G, 'poland', seeded(60));
  G.items.charm = 2; G.autoItem = 'charm';
  const r1 = F.doTrain(G, 'dumbbell', always(0.99));
  assert.strictEqual(r1.kind, 'great', '自動おまもりで大成功');
  assert.strictEqual(G.items.charm, 1, '1個消費');
  const r2 = F.doTrain(G, 'dumbbell', always(0.99));
  assert.strictEqual(r2.kind, 'great', '翌週も自動おまもりで大成功');
  assert.strictEqual(G.items.charm, 0, '在庫0');
  const r3 = F.doTrain(G, 'dumbbell', always(0.99));
  assert.strictEqual(r3.kind, 'normal', '在庫切れなら通常トレーニング');
}
console.log('OK: 育成エンジン');
