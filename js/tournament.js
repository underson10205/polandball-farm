// 大会データとロジック: G〜S級の公式戦 (3回戦勝ち抜き)
(function (root) {
  const isNode = typeof module !== 'undefined' && module.exports;
  const Chars = isNode ? require('./data/characters.js') : root.PFChars;
  const Skills = isNode ? require('./data/skills.js') : root.PFSkills;
  const Farm = isNode ? require('./farmEngine.js') : root.PFFarm;
  const { CHARACTERS, RANKS, PROFILES, STAT_KEYS } = Chars;

  // 各ランク大会の敵ステータス目安 (1ステータスあたり) と賞金
  const CUPS = [
    ...RANKS.map((rank, i) => ({
      rank, name: `${rank}級カップ`, target: [120, 220, 360, 520, 720, 960, 1280, 1650][i],
      prize: [1000, 2000, 4000, 7000, 12000, 20000, 35000, 60000][i], ai: i < 3 ? 1 : i < 6 ? 2 : 3, rounds: 3,
    })),
    { rank: 'FOUR', name: '👑 四天王大会', target: 2150, prize: 100000, ai: 3, rounds: 3 },
    { rank: 'LEGEND', name: '🌟 レジェンドカップ', target: 2500, prize: 200000, ai: 3, rounds: 1, isLegend: true },
  ];
  const ROUND_FACTOR = [0.85, 1.0, 1.15];
  const ROUND_NAMES = ['1回戦', '準決勝', '決勝'];
  const ri = (rng, a, b) => a + Math.floor(rng() * (b - a + 1));

  function enemyStats(charId, target, factor) {
    const mult = PROFILES[Chars.BY_ID[charId].profile]; const out = {};
    STAT_KEYS.forEach((k, i) => { out[k] = Math.min(3000, Math.round(target * mult[i] * factor)); });
    out.lif = Math.min(3000, Math.round(out.lif * 2 + 50)); // 育成キャラのライフ式に合わせる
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
  function makeEnemy(rankIdx, round, rng, year = 1) {
    const cup = CUPS[rankIdx];
    if (cup.isLegend) {
      // 奇数年はモストボール、偶数年はポリトカボールとタイマン！(MF2リスペクト)
      const bossId = (year % 2 === 1) ? 'legend_most' : 'legend_poritoka';
      const b = Chars.BY_ID[bossId];
      const skills = Skills.SKILLS.filter((s) => s.owner === bossId).map((s) => s.id);
      return { name: b.name, charId: b.id, stats: { ...b.base }, skills: [...skills, 'tackle', 'spark'], fatigue: 0, ai: 3 };
    }
    // 大会ランクに合わせて敵プールを広げつつ、全員その大会の target 基準でスケーリングする
    const pool = cup.rank === 'FOUR'
      ? CHARACTERS.filter((c) => c.rankIndex >= 5 || ['poland', 'japan', 'usa', 'uk', 'germany', 'russia', 'china'].includes(c.id))
      : rankIdx === 7
        ? CHARACTERS.filter((c) => c.rankIndex >= 5) // S級はB〜Sランクの強豪がS級ステータスで参戦
        : CHARACTERS.filter((c) => c.rankIndex === rankIdx || c.rankIndex === rankIdx - 1);
    const ch = pool[ri(rng, 0, pool.length - 1)];
    const stats = enemyStats(ch.id, cup.target, ROUND_FACTOR[round] || 1.0);
    return { name: ch.name, charId: ch.id, stats, skills: enemySkills(stats, ch.id), fatigue: 0, ai: cup.ai };
  }

  const cupAvailable = (m) => !!m && !m.retiring && Farm.calendar(m.week).weekInMonth === 4;
  // G〜S級(0..7)は現在ランクの1つ上まで「飛び級」参加可能。四天王(8)・レジェンド(9)は前大会優勝が必要
  const maxEnterIdx = (m) => {
    const lv = (m && m.cupRank) || 0;
    return lv < 7 ? lv + 1 : lv;
  };
  const unlockedCups = (G) => { const mx = maxEnterIdx(G.ranch); return CUPS.filter((c, i) => i <= mx); };
  const canEnterCup = (G, rankIdx) => !!G.ranch && rankIdx <= maxEnterIdx(G.ranch);

  // 大会終了処理: roundsWon 0〜3。賞金・ブリーダーランク・1週経過・疲労
  function finishCup(G, rankIdx, roundsWon, rng) {
    const cup = CUPS[rankIdx], m = G.ranch; const msgs = [];
    const needWins = cup.rounds || 3;
    const isChamp = roundsWon >= needWins;
    const prize = isChamp ? cup.prize : Math.round(cup.prize * 0.1 * roundsWon);
    G.money += prize;
    msgs.push(isChamp ? `🏆 ${cup.name}ゆうしょう！ しょうきん${prize}G` : `${cup.name} ${roundsWon}しょう。しょうきん${prize}G`);
    G.trophies = G.trophies || [];
    if (isChamp) {
      if (!G.trophies.includes(cup.rank)) G.trophies.push(cup.rank);
      if (m) {
        m.wonCups = m.wonCups || [];
        if (!m.wonCups.includes(cup.rank)) m.wonCups.push(cup.rank);
        if (cup.isLegend) {
          m.isLegend = true;
          msgs.push(`👑✨ ${m.name}は レジェンドカップを制覇し【真の殿堂入り】をはたした！！`);
        }
      }
      const curLv = (m && m.cupRank) || 0;
      if (m && rankIdx >= curLv && rankIdx < CUPS.length - 1) {
        m.cupRank = rankIdx + 1;
        G.breederRank = Math.max(G.breederRank || 0, m.cupRank);
        msgs.push(`🎖️ ランクアップ！ ${CUPS[rankIdx + 1].name}にでられるようになった！`);
      }
    }
    if (m) { m.fatigue = 0; msgs.push(...Farm.advanceWeeks(G, 1, rng)); }
    return { prize, msgs };
  }

  const api = { CUPS, ROUND_NAMES, makeEnemy, enemyStats, enemySkills, cupAvailable, maxEnterIdx, unlockedCups, canEnterCup, finishCup };
  if (isNode) module.exports = api; else root.PFTournament = api;
})(typeof window !== 'undefined' ? window : globalThis);
