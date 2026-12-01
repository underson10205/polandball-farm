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
    STAT_KEYS.forEach((k, i) => { out[k] = Math.min(2000, Math.round(target * mult[i] * factor)); });
    out.lif = Math.min(2000, Math.round(out.lif * 2 + 50)); // 育成キャラのライフ式に合わせる
    return out;
  }
  // ステータスが条件を満たす技のうち、威力の高いもの(各タイプ上位)を使う
  function enemySkills(stats, charId) {
    const pool = charId ? Skills.skillsForChar(charId) : Skills.COMMON_SKILLS;
    const ok = pool.filter((s) => Object.entries(s.req).every(([k, v]) => stats[k] >= v));
    const uniq = ok.filter((s) => s.owner === charId);
    const pick = (type) => ok.filter((s) => s.type === type).sort((a, b) => b.power - a.power).slice(0, 3);
    const list = [...uniq, ...pick('pow'), ...pick('int')].map((s) => s.id);
    return [...new Set(list)].slice(0, 6);
  }
  function makeEnemy(rankIdx, round, rng) {
    const cup = CUPS[rankIdx]; const pool = CHARACTERS.filter((c) => c.rankIndex === rankIdx);
    const ch = pool[ri(rng, 0, pool.length - 1)];
    const stats = enemyStats(ch.id, cup.target, ROUND_FACTOR[round]);
    return { name: ch.name, charId: ch.id, stats, skills: enemySkills(stats, ch.id), fatigue: 0, ai: cup.ai };
  }

  const cupAvailable = (m) => !!m && !m.retiring && !m.injured && Farm.calendar(m.week).weekInMonth === 4;
  const unlockedCups = (G) => { const lv = (G.ranch && G.ranch.cupRank) || 0; return CUPS.filter((c, i) => i <= lv); };
  const canEnterCup = (G, rankIdx) => !!G.ranch && rankIdx <= (G.ranch.cupRank || 0);

  // 大会終了処理: roundsWon 0〜3。賞金・ブリーダーランク・1週経過・疲労
  function finishCup(G, rankIdx, roundsWon, rng) {
    const cup = CUPS[rankIdx], m = G.ranch; const msgs = [];
    const prize = roundsWon >= 3 ? cup.prize : Math.round(cup.prize * 0.1 * roundsWon);
    G.money += prize;
    msgs.push(roundsWon >= 3 ? `🏆 ${cup.name}ゆうしょう！ しょうきん${prize}G` : `${cup.name} ${roundsWon}しょう。しょうきん${prize}G`);
    G.trophies = G.trophies || [];
    if (roundsWon >= 3) {
      if (!G.trophies.includes(cup.rank)) G.trophies.push(cup.rank);
      if (m) { m.wonCups = m.wonCups || []; if (!m.wonCups.includes(cup.rank)) m.wonCups.push(cup.rank); }
      const curLv = (m && m.cupRank) || 0;
      if (m && rankIdx === curLv && rankIdx < CUPS.length - 1) { m.cupRank = rankIdx + 1; G.breederRank = Math.max(G.breederRank || 0, m.cupRank); msgs.push(`🎖️ ランクアップ！ ${CUPS[rankIdx + 1].name}にでられるようになった！`); }
    }
    if (m) { m.fatigue = 0; msgs.push(...Farm.advanceWeeks(G, 1, rng)); }
    return { prize, msgs };
  }

  const api = { CUPS, ROUND_NAMES, makeEnemy, enemyStats, enemySkills, cupAvailable, unlockedCups, canEnterCup, finishCup };
  if (isNode) module.exports = api; else root.PFTournament = api;
})(typeof window !== 'undefined' ? window : globalThis);
