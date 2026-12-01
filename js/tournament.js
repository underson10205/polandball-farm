// 大会データとロジック: G〜S級の公式戦 (3回戦勝ち抜き)
(function (root) {
  const isNode = typeof module !== 'undefined' && module.exports;
  const Chars = isNode ? require('./data/characters.js') : root.PFChars;
  const Skills = isNode ? require('./data/skills.js') : root.PFSkills;
  const Farm = isNode ? require('./farmEngine.js') : root.PFFarm;
  const { CHARACTERS, RANKS, PROFILES, STAT_KEYS } = Chars;

  // 各ランク大会の敵ステータス目安 (1ステータスあたり) と賞金
  const CUPS = RANKS.map((rank, i) => ({
    rank, name: `${rank}級カップ`, target: [100, 160, 240, 330, 430, 540, 660, 800][i],
    prize: [1000, 2000, 4000, 7000, 12000, 20000, 35000, 60000][i], ai: i < 3 ? 1 : i < 6 ? 2 : 3,
  }));
  const ROUND_FACTOR = [0.85, 1.0, 1.15];
  const ROUND_NAMES = ['1回戦', '準決勝', '決勝'];
  const ri = (rng, a, b) => a + Math.floor(rng() * (b - a + 1));

  function enemyStats(charId, target, factor) {
    const mult = PROFILES[Chars.BY_ID[charId].profile]; const out = {};
    STAT_KEYS.forEach((k, i) => { out[k] = Math.min(999, Math.round(target * mult[i] * factor)); });
    out.lif = Math.min(999, Math.round(out.lif * 2 + 50)); // 育成キャラのライフ式に合わせる
    return out;
  }
  // ステータスが条件を満たす技のうち、威力の高いもの(各タイプ上位)を使う
  function enemySkills(stats) {
    const ok = Skills.SKILLS.filter((s) => Object.entries(s.req).every(([k, v]) => stats[k] >= v));
    const pick = (type) => ok.filter((s) => s.type === type).sort((a, b) => b.power - a.power).slice(0, 3);
    return [...pick('pow'), ...pick('int')].map((s) => s.id);
  }
  function makeEnemy(rankIdx, round, rng) {
    const cup = CUPS[rankIdx]; const pool = CHARACTERS.filter((c) => c.rankIndex === rankIdx);
    const ch = pool[ri(rng, 0, pool.length - 1)];
    const stats = enemyStats(ch.id, cup.target, ROUND_FACTOR[round]);
    return { name: ch.name, charId: ch.id, stats, skills: enemySkills(stats), fatigue: 0, ai: cup.ai };
  }

  const cupAvailable = (m) => !!m && !m.retiring && !m.injured && Farm.calendar(m.week).weekInMonth === 4;
  const unlockedCups = (G) => CUPS.filter((c, i) => i <= (G.breederRank || 0));

  // 大会終了処理: roundsWon 0〜3。賞金・ブリーダーランク・1週経過・疲労
  function finishCup(G, rankIdx, roundsWon, rng) {
    const cup = CUPS[rankIdx], m = G.ranch; const msgs = [];
    const prize = roundsWon >= 3 ? cup.prize : Math.round(cup.prize * 0.1 * roundsWon);
    G.money += prize;
    msgs.push(roundsWon >= 3 ? `🏆 ${cup.name}ゆうしょう！ しょうきん${prize}G` : `${cup.name} ${roundsWon}しょう。しょうきん${prize}G`);
    G.trophies = G.trophies || [];
    if (roundsWon >= 3) {
      if (!G.trophies.includes(cup.rank)) G.trophies.push(cup.rank);
      if (rankIdx === (G.breederRank || 0) && rankIdx < CUPS.length - 1) { G.breederRank = rankIdx + 1; msgs.push(`🎖️ ブリーダーランクアップ！ ${CUPS[rankIdx + 1].name}にでられるようになった！`); }
    }
    if (m) { m.fatigue = Math.min(100, m.fatigue + 15); msgs.push(...Farm.advanceWeeks(G, 1, rng)); }
    return { prize, msgs };
  }

  const api = { CUPS, ROUND_NAMES, makeEnemy, enemyStats, enemySkills, cupAvailable, unlockedCups, finishCup };
  if (isNode) module.exports = api; else root.PFTournament = api;
})(typeof window !== 'undefined' ? window : globalThis);
