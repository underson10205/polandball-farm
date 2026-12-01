// 併合エンジン: 引退した2体 → レシピ通りの新キャラ (レシピ外は併合できない)
(function (root) {
  const isNode = typeof module !== 'undefined' && module.exports;
  const Chars = isNode ? require('./data/characters.js') : root.PFChars;
  const Recipes = isNode ? require('./data/recipes.js') : root.PFRecipes;
  const Skills = isNode ? require('./data/skills.js') : root.PFSkills;
  const Farm = isNode ? require('./farmEngine.js') : root.PFFarm;
  const { BY_ID, STAT_KEYS } = Chars;
  const DEFAULT_SKILLS = ['tackle', 'spark'];
  const INHERIT_RATE = 0.2, MAX_INHERIT_SKILLS = 2;

  const find = (G, uid) => G.retired.find((r) => r.uid === uid);

  // 引き継ぎ内容をプレビュー (状態は変更しない)
  function preview(G, uidA, uidB) {
    if (!uidA || !uidB) return { ok: false, reason: '2たいえらんでね' };
    if (uidA === uidB) return { ok: false, reason: 'おなじボールはえらべないよ' };
    const a = find(G, uidA), b = find(G, uidB);
    if (!a || !b) return { ok: false, reason: 'ひきょうルームにいないボールだよ' };
    const resultId = Recipes.findResult(a.charId, b.charId);
    if (!resultId) return { ok: false, reason: 'このくみあわせのレシピはないよ…', a, b };
    const bonus = {}; STAT_KEYS.forEach((k) => { bonus[k] = Math.round((a.stats[k] + b.stats[k]) / 2 * INHERIT_RATE); });
    const skills = [...new Set([...a.skills, ...b.skills])].filter((id) => !DEFAULT_SKILLS.includes(id) && Skills.BY_ID[id])
      .sort((x, y) => Skills.BY_ID[y].power - Skills.BY_ID[x].power).slice(0, MAX_INHERIT_SKILLS);
    return { ok: true, resultId, result: BY_ID[resultId], bonus, skills, a, b };
  }

  // 併合を実行。素材2体は引退ルームから卒業し (殿堂入りには残る)、新キャラの育成が始まる。
  function doMerge(G, uidA, uidB, rng) {
    if (G.ranch) return { ok: false, msgs: ['いま育成ちゅうのボールがいるよ。引退してからがっぺいしよう'] };
    const p = preview(G, uidA, uidB);
    if (!p.ok) return { ok: false, msgs: [p.reason] };
    G.retired = G.retired.filter((r) => r.uid !== uidA && r.uid !== uidB);
    Farm.startRanch(G, p.resultId, rng, { bonus: p.bonus, skills: [...DEFAULT_SKILLS, ...p.skills] });
    G.mergeCount = (G.mergeCount || 0) + 1;
    const msgs = [`✨ ${p.a.name} ＋ ${p.b.name} ＝ ${p.result.name}！`];
    if (p.skills.length) msgs.push('ひきついだ技: ' + p.skills.map((id) => Skills.BY_ID[id].name).join('、'));
    msgs.push(`${p.a.name}と${p.b.name}は殿堂入りボックスにのこっているよ`);
    return { ok: true, resultId: p.resultId, preview: p, msgs };
  }

  // 殿堂入りキャラを対戦用ファイターに変換 (れんしゅう対戦・通信対戦で使う)
  function hallFighter(rec) { return { charId: rec.charId, name: rec.name, stats: rec.stats, skills: rec.skills, fatigue: 0 }; }

  const api = { preview, doMerge, hallFighter, DEFAULT_SKILLS, INHERIT_RATE, MAX_INHERIT_SKILLS };
  if (isNode) module.exports = api; else root.PFMerge = api;
})(typeof window !== 'undefined' ? window : globalThis);
