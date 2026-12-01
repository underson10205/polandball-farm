// 探検ミニイベント (3ステップ・選択式)。完了すると2週間すすむ。
(function (root) {
  const isNode = typeof module !== 'undefined' && module.exports;
  const Chars = isNode ? require('./data/characters.js') : root.PFChars;
  const Farm = isNode ? require('./farmEngine.js') : root.PFFarm;
  const { BY_ID, STAT_NAMES } = Chars;

  const SITES = [
    { id: 'pyramid', name: 'ピラミッド遺跡', steps: ['せまい通路にわなが！', 'おおきな石のとびらがふさがっている', '宝のへやにたどりついた！'] },
    { id: 'space', name: '宇宙ステーションあと', steps: ['むじゅうりょくの通路をすすむ', 'こわれたドアがひらかない', 'コントロールルームでお宝をはっけん！'] },
    { id: 'atlantis', name: '深海アトランティス', steps: ['うずまく海流にのまれそう！', 'ふしぎな守護ゴーレムがあらわれた', '海底神殿のおくにお宝が！'] },
  ];
  const PICK_STATS = ['pow', 'int', 'spd', 'ski', 'def', 'lif'];
  const LABELS = { pow: 'ちからでおしきる', int: 'あたまでかんがえる', spd: 'すばやくすりぬける', ski: 'ねらいすまして', def: 'がまんしてたえる', lif: 'こんじょうですすむ' };
  const ri = (rng, a, b) => a + Math.floor(rng() * (b - a + 1));
  const shuffle = (arr, rng) => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

  function start(G, rng) {
    const m = G.ranch;
    if (!m || m.retiring || !m.invite) return { ok: false, msgs: ['たんけんの招待状がない'] };
    if (m.injured > 0) return { ok: false, msgs: ['ケガをしているのでたんけんにいけない'] };
    const site = SITES[ri(rng, 0, SITES.length - 1)];
    const rank = BY_ID[m.charId].rankIndex;
    const steps = site.steps.map((text) => ({ text, options: shuffle(PICK_STATS, rng).slice(0, 3).map((s) => ({ stat: s, label: LABELS[s], statName: STAT_NAMES[s] })) }));
    m.invite = null;
    G.explore = { siteId: site.id, siteName: site.name, step: 0, steps, wins: 0, difficulty: 60 + rank * 45, log: [] };
    return { ok: true, explore: G.explore, msgs: [`${site.name}へたんけんにしゅっぱつ！`] };
  }

  const successChance = (stat, diff) => Math.max(0.15, Math.min(0.9, 0.2 + stat / (diff * 1.6)));

  function choose(G, optionIndex, rng) {
    const m = G.ranch, ex = G.explore; const msgs = [];
    if (!m || !ex) return { ok: false, msgs: [] };
    const step = ex.steps[ex.step]; const opt = step.options[optionIndex];
    const p = successChance(m.stats[opt.stat], ex.difficulty);
    const win = rng() < p; const rank = BY_ID[m.charId].rankIndex;
    let gotMoney = 0, gotItem = null, gotInjured = false;
    if (win) {
      ex.wins += 1; gotMoney = ri(rng, 200, 500) * (1 + rank * 0.5) | 0; G.money += gotMoney;
      msgs.push(`${opt.label}…せいこう！ ${gotMoney}G見つけた`);
      if (rng() < 0.3) { const ks = Object.keys(Farm.STAT_ITEMS); const k = ks[ri(rng, 0, ks.length - 1)]; G.items[k] = (G.items[k] || 0) + 1; gotItem = k; msgs.push(`${Farm.ITEMS[k].name}をひろった！`); }
    } else {
      msgs.push(`${opt.label}…しっぱい！`);
      if (rng() < 0.15) { m.injured = 1; gotInjured = true; msgs.push('ケガをしてしまった！'); }
    }
    ex.step += 1; const done = ex.step >= ex.steps.length; let reward = null;
    if (done) {
      if (ex.wins === 3) { reward = ['goldapple', 'star_shard', 'ancient_gem'][ri(rng, 0, 2)]; }
      else if (ex.wins === 2 && rng() < 0.3) reward = 'ancient_gem';
      if (reward) { G.items[reward] = (G.items[reward] || 0) + 1; msgs.push(`🎁 お宝「${Farm.ITEMS[reward].name}」をもちかえった！`); }
      msgs.push(...Farm.advanceWeeks(G, 2, rng)); G.explore = null;
    }
    return { ok: true, win, chance: p, done, reward, gotMoney, gotItem, gotInjured, wins: ex.wins, msgs };
  }

  const api = { SITES, start, choose, successChance };
  if (isNode) module.exports = api; else root.PFExplore = api;
})(typeof window !== 'undefined' ? window : globalThis);
