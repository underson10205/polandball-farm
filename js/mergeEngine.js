// 併合エンジン: 引退した2体 → レシピ通りの新キャラ
// 親2体のステータス合計の 10%〜25% を引き継ぐ（技は引き継がず、新キャラの固有技でスタート）
(function (root) {
  const isNode = typeof module !== 'undefined' && module.exports;
  const Chars = isNode ? require('./data/characters.js') : root.PFChars;
  const Recipes = isNode ? require('./data/recipes.js') : root.PFRecipes;
  const Farm = isNode ? require('./farmEngine.js') : root.PFFarm;
  const { BY_ID, STAT_KEYS } = Chars;
  const MIN_RATE = 0.10, MAX_RATE = 0.25;

  const find = (G, uid) => G.retired.find((r) => r.uid === uid);

  // 引き継ぎ内容をプレビュー (状態は変更しない)
  function preview(G, uidA, uidB) {
    if (!uidA || !uidB) return { ok: false, reason: '2たいえらんでね' };
    if (uidA === uidB) return { ok: false, reason: 'おなじボールはえらべないよ' };
    const a = find(G, uidA), b = find(G, uidB);
    if (!a || !b) return { ok: false, reason: '引退ルームにいないボールだよ' };
    const recipeResult = Recipes.findResult(a.charId, b.charId);
    const isRebirth = !recipeResult;
    const resultId = recipeResult || a.charId; // レシピがない場合は1番目に選んだキャラが生まれ変わる
    const bonusMin = {}, bonusMax = {};
    STAT_KEYS.forEach((k) => {
      const sum = a.stats[k] + b.stats[k];
      bonusMin[k] = Math.round(sum * MIN_RATE);
      bonusMax[k] = Math.round(sum * MAX_RATE);
    });
    return { ok: true, resultId, isRebirth, result: BY_ID[resultId], bonusMin, bonusMax, a, b };
  }

  // 併合を実行。素材2体は引退ルームから卒業し (殿堂入りには残る)、新キャラの育成が始まる。
  function doMerge(G, uidA, uidB, rng = Math.random) {
    if (G.ranch) return { ok: false, msgs: ['いま育成ちゅうのボールがいるよ。引退してからがっぺいしよう'] };
    const p = preview(G, uidA, uidB);
    if (!p.ok) return { ok: false, msgs: [p.reason] };
    const rate = MIN_RATE + rng() * (MAX_RATE - MIN_RATE); // 10%〜25%
    const ratePct = Math.round(rate * 100);
    const bonus = {};
    STAT_KEYS.forEach((k) => { bonus[k] = Math.round((p.a.stats[k] + p.b.stats[k]) * rate); });
    G.retired = G.retired.filter((r) => r.uid !== uidA && r.uid !== uidB);
    // 技は引き継がず、新キャラ自身の初期技＋固有技でスタート
    Farm.startRanch(G, p.resultId, rng, { bonus });
    G.mergeCount = (G.mergeCount || 0) + 1;
    const msgs = [
      `${p.isRebirth ? '🔄' : '✨'} ${p.a.name} ＋ ${p.b.name} ＝ ${p.result.name}${p.isRebirth ? '（パワーアップ転生！）' : '！'}（ステータス合計の${ratePct}%ひきつぎ！）`,
      `${p.a.name}と${p.b.name}は殿堂入りボックスにのこっているよ`,
    ];
    return { ok: true, resultId: p.resultId, rate, ratePct, bonus, preview: p, msgs };
  }

  function hallFighter(rec) { return { charId: rec.charId, name: rec.name, stats: rec.stats, skills: rec.skills, fatigue: 0 }; }

  const api = { preview, doMerge, hallFighter, MIN_RATE, MAX_RATE };
  if (isNode) module.exports = api; else root.PFMerge = api;
})(typeof window !== 'undefined' ? window : globalThis);
