// 併合テスト: node tests/merge.test.js
const assert = require('assert');
const F = require('../js/farmEngine.js');
const M = require('../js/mergeEngine.js');
const { RECIPES } = require('../js/data/recipes.js');
const { BY_ID, STAT_KEYS } = require('../js/data/characters.js');

function seeded(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const rec = (uid, charId, stat, skills) => { const stats = {}; STAT_KEYS.forEach((k) => { stats[k] = stat; }); return { uid, charId, name: BY_ID[charId].name, stats, skills: skills || ['tackle', 'spark'], weeks: 120 }; };
const gameWith = (...recs) => { const G = F.newGame(); recs.forEach((r) => { G.retired.push(r); G.hall.push({ ...r }); }); return G; };

// 1) プレビュー: 正しい結果・引き継ぎ・エラー
{
  const G = gameWith(rec('a', 'poland', 200, ['tackle', 'spark', 'headbutt', 'slam']), rec('b', 'lithuania', 100, ['tackle', 'spark', 'beam']));
  const p = M.preview(G, 'a', 'b');
  assert.ok(p.ok); assert.strictEqual(p.resultId, 'plc');
  assert.strictEqual(p.bonusMin.pow, 30, '合計300の10%');
  assert.strictEqual(p.bonusMax.pow, 75, '合計300の25%');
  assert.strictEqual(M.preview(G, 'b', 'a').resultId, 'plc', '順不同');
  assert.strictEqual(M.preview(G, 'a', 'a').ok, false); assert.strictEqual(M.preview(G, 'a', null).ok, false); assert.strictEqual(M.preview(G, 'a', 'zzz').ok, false);
  const G2 = gameWith(rec('x', 'poland', 100), rec('y', 'japan', 100));
  const reb = M.preview(G2, 'x', 'y'); assert.ok(reb.ok && reb.isRebirth && reb.resultId === 'poland', 'レシピ外は1番目に選んだキャラが生まれ変わる');
}
// 2) 併合: 素材は引退ルームから卒業・殿堂入りには残る・新キャラの育成開始・ステ加算
{
  const G = gameWith(rec('a', 'poland', 200), rec('b', 'lithuania', 100), rec('c', 'japan', 50));
  const r = M.doMerge(G, 'a', 'b', seeded(1));
  assert.ok(r.ok); assert.strictEqual(G.ranch.charId, 'plc'); assert.strictEqual(G.ranch.week, 0);
  assert.deepStrictEqual(G.retired.map((x) => x.uid), ['c'], '素材2体は卒業');
  assert.strictEqual(G.hall.length, 3, '殿堂入りには残る');
  assert.ok(r.ratePct >= 10 && r.ratePct <= 25, '10〜25%引き継ぎ');
  assert.strictEqual(G.ranch.stats.pow, BY_ID.plc.base.pow + r.bonus.pow);
  assert.ok(G.ranch.skills.includes('u_plc_hussar') && !G.ranch.skills.includes('headbutt'), '技は引き継がず新キャラの固有技でスタート'); assert.strictEqual(G.mergeCount, 1); assert.ok(G.discovered.includes('plc'));
  assert.strictEqual(M.doMerge(G, 'c', 'a', seeded(1)).ok, false, '育成中は併合できない');
}
// 3) 失敗時(同一UID等)は状態を変えない & レシピ外は1番目のキャラが転生する
{
  const G = gameWith(rec('x', 'space_poland', 1000), rec('y', 'earthball', 1000)); const before = JSON.stringify(G);
  assert.strictEqual(M.doMerge(G, 'x', 'x', seeded(1)).ok, false); assert.strictEqual(JSON.stringify(G), before);
  const rr = M.doMerge(G, 'x', 'y', seeded(2));
  assert.ok(rr.ok && rr.resultId === 'space_poland' && rr.preview.isRebirth && G.ranch.charId === 'space_poland' && G.ranch.stats.pow > BY_ID.space_poland.base.pow, 'Sランク同士も1番目がパワーアップ転生できる');
}
// 4) 全36レシピをGランクから順番に併合でき、最終的に地球ボール・宇宙ポーランドに到達する
{
  const owned = {}; // charId → record
  const G = F.newGame(); let n = 0;
  const make = (id) => { const r = rec('u' + (n++), id, 150); return r; };
  require('../js/data/characters.js').CHARACTERS.filter(c => c.rank === 'G').map(c => c.id).forEach((id) => { owned[id] = [make(id)]; });
  let progress = true;
  while (progress) {
    progress = false;
    RECIPES.forEach((r) => {
      if (owned[r.result] && owned[r.result].length) return;
      const pa = owned[r.a] && owned[r.a][0], pb = owned[r.b] && owned[r.b][0]; if (!pa || !pb) return;
      // 素材は複数回使われるので、使う分の複製を毎回引退ルームへ入れる (実際は別個体を育成する)
      const A = { ...pa, uid: 'A' + (n++), stats: { ...pa.stats }, skills: pa.skills.slice() }, Bx = { ...pb, uid: 'B' + (n++), stats: { ...pb.stats }, skills: pb.skills.slice() };
      G.retired = [A, Bx]; G.ranch = null;
      const res = M.doMerge(G, A.uid, Bx.uid, seeded(n));
      assert.ok(res.ok, `${r.a}+${r.b}`); assert.strictEqual(res.resultId, r.result);
      const m = G.ranch; owned[r.result] = [{ uid: 'R' + (n++), charId: r.result, name: BY_ID[r.result].name, stats: { ...m.stats }, skills: m.skills.slice() }]; G.ranch = null; progress = true;
    });
  }
  assert.ok(owned.earthball && owned.space_poland, '最終ランクSに到達');
  assert.ok(owned.space_poland[0].stats.pow > owned.poland[0].stats.pow, '上位ほど強い');
}
// 5) 殿堂入りキャラは対戦用ファイターに変換できる
{
  const f = M.hallFighter(rec('h', 'earthball', 500)); assert.ok(f.charId === 'earthball' && f.stats.pow === 500 && f.fatigue === 0);
}
console.log('OK: 併合・殿堂入り');
