// バトル・大会テスト: node tests/battle.test.js
const assert = require('assert');
const B = require('../js/battleEngine.js');
const T = require('../js/tournament.js');
const F = require('../js/farmEngine.js');

function seeded(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
const fighter = (charId, target, skills, fatigue) => ({ charId, stats: T.enemyStats(charId, target, 1), skills: skills || T.enemySkills(T.enemyStats(charId, target, 1)), fatigue: fatigue || 0 });

// 1) 距離・ガッツ・技の使用条件
{
  const b = B.createBattle({ a: { charId: 'poland', stats: T.enemyStats('poland', 200, 1), skills: ['tackle', 'spark'] }, b: fighter('japan', 200), rng: seeded(1), ai: { a: null, b: null } });
  assert.strictEqual(b.dist, 1);
  assert.strictEqual(B.act(b, 'a', { type: 'skill', id: 'tackle' }), false, 'たいあたりは超近距離のみ');
  assert.strictEqual(B.act(b, 'a', { type: 'skill', id: 'spark' }), true, 'ひらめきは近距離で撃てる');
  assert.ok(b.a.guts < 50 && b.a.busy > 0);
  assert.strictEqual(B.act(b, 'a', { type: 'move', dir: -1 }), false, 'ビジー中は動けない');
  B.step(b, 2); assert.ok(b.a.busy === 0 && b.a.guts > 50 - 12, 'ガッツ自然回復');
  assert.ok(B.act(b, 'a', { type: 'move', dir: -1 })); assert.ok(b.posDist > 0.75, '押した瞬間はワープせずゆっくり移動開始'); B.step(b, 2); assert.strictEqual(b.dist, 0, '時間をかけて超近へ到達');
  assert.ok(B.act(b, 'a', { type: 'move', dir: 1 })); B.step(b, 2); assert.strictEqual(b.dist, 1);
  b.a.busy = 0; b.a.guts = 0; assert.strictEqual(B.act(b, 'a', { type: 'skill', id: 'spark' }), false, 'ガッツ不足');
  b.a.x = B.ARENA_MIN; b.b.x = B.ARENA_MAX; B.step(b, 0.05); assert.strictEqual(b.dist, 4, '両端まで離れると範囲外(4)'); assert.strictEqual(B.act(b, 'a', { type: 'move', dir: 1 }), false, '左の壁より後ろへは下がれない'); assert.strictEqual(B.act(b, 'b', { type: 'move', dir: 1 }), false, '右の壁より後ろへは下がれない'); assert.strictEqual(B.act(b, 'a', { type: 'skill', id: 'spark' }), false, '範囲外では技が使えない');
}
// 2) ノックバック・ガッツダウン・ダメージ下限・KO判定
{
  const b = B.createBattle({ a: { charId: 'prussia', stats: T.enemyStats('prussia', 300, 1), skills: ['slam'], guts: 99 }, b: fighter('poland', 100, ['tackle']), rng: () => 0.0, ai: { a: null, b: null }, startDist: 0 });
  assert.ok(B.act(b, 'a', { type: 'skill', id: 'slam' })); assert.strictEqual(b.dist, 1, '吹き飛ばし');
  assert.ok(b.b.hp < b.b.maxHp);
  const c = B.createBattle({ a: { charId: 'poland', stats: T.enemyStats('poland', 1, 1), skills: ['tackle'], guts: 99 }, b: fighter('poland', 999, ['tackle']), rng: () => 0.0, ai: { a: null, b: null }, startDist: 0 });
  B.act(c, 'a', { type: 'skill', id: 'tackle' }); assert.ok(c.b.maxHp - c.b.hp >= 1, '最低1ダメージ');
  const k = B.createBattle({ a: fighter('earthball', 800), b: fighter('poland', 50), rng: seeded(3), ai: { a: 3, b: 1 } });
  B.simulate(k); assert.ok(k.over && k.winner === 'a' && k.reason === 'ko');
}
// 3) 時間切れ: HP割合で勝敗、同じなら引き分け
{
  const b = B.createBattle({ a: fighter('poland', 100, ['tackle']), b: fighter('poland', 100, ['tackle']), rng: seeded(5), ai: { a: null, b: null }, limit: 5 });
  B.simulate(b); assert.strictEqual(b.winner, 'draw'); assert.strictEqual(b.reason, 'time');
  b.over = false; b.t = 0; b.b.hp = 1; B.step(b, 6); assert.strictEqual(b.winner, 'a');
}
// 4) AI同士は必ず60秒以内に終わり、決定論的
{
  for (let s = 1; s <= 20; s++) { const b = B.createBattle({ a: fighter('france', 200), b: fighter('japan', 200), rng: seeded(s), ai: { a: 2, b: 2 } }); B.simulate(b); assert.ok(b.over && b.t <= 60.2); }
  const r = (s) => { const b = B.createBattle({ a: fighter('france', 200), b: fighter('japan', 200), rng: seeded(s), ai: { a: 2, b: 2 } }); B.simulate(b); return [b.winner, b.a.hp, b.b.hp, b.t].join(); };
  assert.strictEqual(r(42), r(42));
}
// 5) バランス: 同格はほぼ五分、格上は勝ちやすく、疲労はマイナス
function winRate(aTarget, bTarget, n, fatA) {
  let w = 0, d = 0;
  for (let s = 1; s <= n; s++) {
    const b = B.createBattle({ a: fighter('poland', aTarget, null, fatA), b: fighter('poland', bTarget), rng: seeded(s * 31), ai: { a: 2, b: 2 } });
    B.simulate(b); if (b.winner === 'a') w++; else if (b.winner === 'draw') d += 0.5;
  } return (w + d) / n;
}
{
  const even = winRate(300, 300, 400), strong = winRate(450, 300, 200), weak = winRate(200, 300, 200), tired = winRate(300, 300, 400, 100);
  console.log('勝率 同格', even.toFixed(2), '1.5倍', strong.toFixed(2), '0.67倍', weak.toFixed(2), 'ひろう100', tired.toFixed(2));
  assert.ok(even > 0.35 && even < 0.65, '同格は五分'); assert.ok(strong > 0.8, '格上が勝つ'); assert.ok(weak < 0.2, '格下は負ける'); assert.ok(tired < even - 0.1, '疲労で不利');
}
// 6) 大会: 敵生成・賞金・ブリーダーランク・週経過
{
  T.CUPS.forEach((c, i) => [0, 1, 2].forEach((r) => { const e = T.makeEnemy(i, r, seeded(i * 3 + r)); assert.ok(e.skills.length >= 2 && Object.values(e.stats).every((v) => v >= 1 && v <= 3000), `${c.rank} r${r}`); }));
  const G = F.newGame(); F.startRanch(G, 'poland', seeded(1)); const m = G.ranch;
  assert.strictEqual(T.cupAvailable(m), false); m.week = 3; assert.strictEqual(T.cupAvailable(m), true); 
  assert.strictEqual(T.unlockedCups(G).length, 2, '初期はG級+飛び級F級の2つ');
  const money = G.money; const r = T.finishCup(G, 0, 3, seeded(1));
  assert.strictEqual(r.prize, 1000); assert.strictEqual(G.money - money >= 1000, true); assert.strictEqual(G.breederRank, 1); assert.ok(G.trophies.includes('G')); assert.strictEqual(m.week, 4);
  const r2 = T.finishCup(G, 0, 1, seeded(1)); assert.strictEqual(r2.prize, 100); assert.strictEqual(G.breederRank, 1, '負けても/再優勝でも上がりすぎない');
  T.finishCup(G, 1, 3, seeded(1)); assert.strictEqual(G.breederRank, 2);
  m.cupRank = 7; T.finishCup(G, 7, 3, seeded(1)); assert.strictEqual(m.cupRank, 8, 'S級優勝で四天王大会解放');
  T.finishCup(G, 8, 3, seeded(1)); assert.strictEqual(m.cupRank, 9, '四天王大会優勝でレジェンドカップ解放');
  assert.strictEqual(T.makeEnemy(9, 0, seeded(1), 1).charId, 'legend_most', '奇数年はモストボール');
  assert.strictEqual(T.makeEnemy(9, 0, seeded(1), 2).charId, 'legend_poritoka', '偶数年はポリトカボール');
  T.finishCup(G, 9, 1, seeded(1)); assert.strictEqual(m.isLegend, true, 'レジェンドカップ優勝で真の殿堂入り');
  assert.strictEqual(m.cupRank, 9, 'レジェンドで頭打ち');
  // 新しいボールを育て始めると、またG級優勝から解放が必要
  G.ranch = null; F.startRanch(G, 'japan', seeded(2)); assert.strictEqual(T.unlockedCups(G).length, 2, '新個体はG級+飛び級F級が出場可'); assert.strictEqual(T.canEnterCup(G, 1), true, 'F級は飛び級OK'); assert.strictEqual(T.canEnterCup(G, 2), false, '2つ上のE級は不可'); T.finishCup(G, 1, 3, seeded(3)); assert.strictEqual(G.ranch.cupRank, 2, 'F級飛び級優勝で一気にEランクへ'); assert.strictEqual(T.canEnterCup(G, 3), true, 'さらにD級へ飛び級OK');
}
// 7) 育成キャラ → 大会の通し (育成後のステータスで G級カップを戦える)
{
  const rng = seeded(11); const G = F.newGame(); F.startRanch(G, 'prussia', rng);
  for (let i = 0; i < 60; i++) { const m = G.ranch; if (m.injured || m.fatigue > 55) F.doRest(G, rng); else F.doTrain(G, ['h_pow', 'dumbbell', 'log', 'run', 'h_def'][i % 5], rng); }
  const m = G.ranch; let w = 0;
  for (let s = 1; s <= 40; s++) { const e = T.makeEnemy(0, 1, seeded(s)); const b = B.createBattle({ a: { charId: m.charId, stats: m.stats, skills: m.skills, fatigue: 0 }, b: e, rng: seeded(s), ai: { a: 2, b: e.ai } }); B.simulate(b); if (b.winner === 'a') w++; }
  console.log('60週育成プロイセン vs G級準決勝 勝率', (w / 40).toFixed(2), 'pow', m.stats.pow, 'lif', m.stats.lif); assert.ok(w / 40 > 0.3, '育成すればG級は戦える');
}
console.log('OK: バトル・大会');

// 8) 通信対戦: 受信ファイターの検証 / スナップショット同期
{
  assert.strictEqual(B.sanitizeSpec(null), null); assert.strictEqual(B.sanitizeSpec({ charId: 'nope', stats: {}, skills: ['tackle'] }), null);
  assert.strictEqual(B.sanitizeSpec({ charId: 'poland', stats: { lif: 1 }, skills: ['tackle'] }), null, 'ステ欠損は拒否');
  const ok = B.sanitizeSpec({ charId: 'poland', stats: { lif: 99999, pow: -5, int: 10, ski: 10, spd: 10, def: 10 }, skills: ['tackle', 'hack', 'spark'], fatigue: 99 });
  assert.ok(ok && ok.stats.lif === 3000 && ok.stats.pow === 1 && ok.skills.join() === 'tackle,spark' && ok.fatigue === 0, '範囲外はクランプ・未知の技は除外');
  const spec = (id, t) => ({ charId: id, stats: T.enemyStats(id, t, 1), skills: T.enemySkills(T.enemyStats(id, t, 1)) });
  const host = B.createBattle({ a: spec('prussia', 300), b: spec('japan', 280), rng: seeded(9), ai: { a: 2, b: 2 } });
  const guest = B.createBattle({ a: spec('prussia', 300), b: spec('japan', 280), rng: seeded(1), ai: { a: null, b: null } });
  let n = 0, hits = 0;
  while (!host.over && n++ < 2000) {
    B.step(host, 0.05);
    if (n % 3 === 0 || host.over) {
      const evs = host.events.splice(0); hits += evs.filter((e) => e.type === 'hit' || e.type === 'crit').length;
      const snap = JSON.parse(JSON.stringify(B.snapshot(host, evs))); B.applySnapshot(guest, snap);
      assert.strictEqual(guest.a.hp, host.a.hp); assert.strictEqual(guest.b.hp, host.b.hp); assert.strictEqual(guest.dist, host.dist);
      guest.events.splice(0).forEach((e) => { if (e.skillId) assert.ok(e.skill && e.skill.id === e.skillId, '技を復元'); });
    }
  }
  assert.ok(host.over && guest.over && guest.winner === host.winner && guest.reason === host.reason, '勝敗も同期'); assert.ok(hits > 0);
  // ゲスト側の入力はホストの act() で処理される (b側)
  const h2 = B.createBattle({ a: spec('poland', 200), b: spec('japan', 200), rng: seeded(2), ai: { a: null, b: null } });
  const midSkill = h2.b.skills.find((x) => x.range === 'near'); assert.ok(midSkill, '近距離技がある');
  assert.ok(B.act(h2, 'b', { type: 'skill', id: midSkill.id }) && h2.b.guts < 50); assert.strictEqual(B.act(h2, 'b', { type: 'skill', id: midSkill.id }), false, 'ビジー中');
}

// 9) ガッツによる命中率・ダメージ変動 & CPUのガッツ貯め思考
{
  const lowB = B.createBattle({ a: { charId: 'poland', stats: T.enemyStats('poland', 200, 1), skills: ['tackle', 'spark'], guts: 15 }, b: fighter('poland', 200), rng: () => 0.5, ai: { a: null, b: null } });
  const highB = B.createBattle({ a: { charId: 'poland', stats: T.enemyStats('poland', 200, 1), skills: ['tackle', 'spark'], guts: 95 }, b: fighter('poland', 200), rng: () => 0.5, ai: { a: null, b: null } });
  const sk = lowB.a.skills[1];
  const hitLow = B.calcHitChance(lowB.a, lowB.b, sk);
  const hitHigh = B.calcHitChance(highB.a, highB.b, sk);
  assert.ok(hitHigh >= hitLow + 15, `ガッツ高で命中UP (${hitLow}% -> ${hitHigh}%)`);
  const meteor = require('../js/data/skills.js').BY_ID.meteor;
  assert.ok(B.calcHitChance(lowB.a, lowB.b, sk) > B.calcHitChance(lowB.a, lowB.b, meteor) + 30, '当たりやすい技と当たりにくい大技で明確な命中差');
  // ダメージ差
  lowB.rng = () => 0.0; highB.rng = () => 0.0;
  B.act(lowB, 'a', { type: 'skill', id: 'spark' });
  B.act(highB, 'a', { type: 'skill', id: 'spark' });
  const dmgLow = lowB.b.maxHp - lowB.b.hp, dmgHigh = highB.b.maxHp - highB.b.hp;
  assert.ok(dmgHigh > dmgLow * 1.4, `ガッツ高でダメージUP (${dmgLow} -> ${dmgHigh})`);
  // CPUが低ガッツ時に待機(ガッツ貯め)を選ぶことがある
  let waits = 0, attacks = 0;
  const rng = seeded(123);
  for (let i = 0; i < 60; i++) {
    const cb = B.createBattle({ a: fighter('poland', 200), b: { charId: 'poland', stats: T.enemyStats('poland', 200, 1), skills: ['tackle', 'spark'], guts: 20 }, rng, ai: { a: null, b: 2 } });
    const d = B.aiDecide(cb, 'b', 2);
    if (d === null) waits++; else attacks++;
  }
  assert.ok(waits > 20 && attacks > 0, `CPUがガッツ貯めを選択する (waits=${waits}, attacks=${attacks})`);
  // 実戦でMISSも発生する（全攻撃命中にならない）
  let hits = 0, misses = 0;
  for (let s = 1; s <= 30; s++) {
    const mb = B.createBattle({ a: fighter('poland', 200), b: fighter('poland', 200), rng: seeded(s * 9), ai: { a: 2, b: 2 } });
    B.simulate(mb);
    mb.events.forEach((e) => { if (e.type === 'hit' || e.type === 'crit') hits++; if (e.type === 'miss') misses++; });
  }
  assert.ok(hits > 0 && misses > 0, `命中とMISSが両方発生 (hits=${hits}, misses=${misses})`);
}

// 10) つきとばし: 超近/近距離でのみ実行でき、成功で距離が離れて相手がひるむ
{
  const pb = B.createBattle({ a: fighter('poland', 200), b: fighter('poland', 200), rng: () => 0.0, ai: { a: null, b: null }, startDist: 0 });
  assert.ok(B.act(pb, 'a', { type: 'push' }), '超近距離でつきとばし成功');
  assert.ok(pb.posDist >= 2.0 && pb.dist >= 2, '距離が大きく離れる');
  assert.ok(pb.b.busy >= 1.0, '相手が少しの間ひるむ');
  pb.a.busy = 0; pb.a.x = 1.5; pb.b.x = 2.6; B.step(pb, 0.05);
  assert.strictEqual(B.act(pb, 'a', { type: 'push' }), false, '近距離以上ではつきとばし不可(超近のみ)');
}
// 11) 初期ガッツ50 & 近づく方が下がるより速い
{
  const cb = B.createBattle({ a: fighter('poland', 200), b: fighter('poland', 200), rng: () => 0.5, ai: { a: null, b: null }, startDist: 1 });
  assert.strictEqual(cb.a.guts, 50, '初期ガッツは50');
  B.act(cb, 'a', { type: 'move', dir: -1 }); // aが近づく
  B.act(cb, 'b', { type: 'move', dir: 1 });  // bが下がる
  B.step(cb, 0.5);
  assert.ok(cb.posDist < 1.15, '同ステータスなら近づく方が下がるより速く距離が縮まる');
}
console.log('OK: 通信同期');
