// 育成エンジン (純粋ロジック。rng を注入できるのでテスト可能)
// ゲーム状態 G: { money, items:{}, ranch:monster|null, retired:[], hall:[], discovered:[] }
(function (root) {
  const isNode = typeof module !== 'undefined' && module.exports;
  const Chars = isNode ? require('./data/characters.js') : root.PFChars;
  const Skills = isNode ? require('./data/skills.js') : root.PFSkills;
  const { BY_ID, STAT_KEYS, STAT_NAMES } = Chars;

  const GROWTH_MULT = { A: 1.3, B: 1.15, C: 1.0, D: 0.88, E: 0.75 };
  const STAGES = [
    { max: 0.2, id: 'young', name: '幼年期', mult: 0.8 },
    { max: 0.45, id: 'grow', name: '成長期', mult: 1.0 },
    { max: 0.7, id: 'peak', name: 'ぜっこうちょう', mult: 1.35 },
    { max: 0.95, id: 'old', name: '晩年', mult: 0.8 },
    { max: 9, id: 'last', name: '引退まぢか', mult: 0.5 },
  ];
  const WEEKS_PER_MONTH = 4, WEEKS_PER_YEAR = 48;
  const CAP = 3000;

  const LIGHT = [
    { id: 'run', name: '走り込み', main: 'lif' }, { id: 'dumbbell', name: 'ダンベル', main: 'pow' },
    { id: 'study', name: 'れきし勉強', main: 'int' }, { id: 'target', name: 'まとあて', main: 'ski' },
    { id: 'hop', name: '反復よことび', main: 'spd' }, { id: 'log', name: '丸太うけ', main: 'def' },
  ];
  const HEAVY = [
    { id: 'h_pow', name: 'ちから特訓', main: 'pow', sub: 'lif', down: 'spd' },
    { id: 'h_int', name: 'かしこさ特訓', main: 'int', sub: 'ski', down: 'def' },
    { id: 'h_spd', name: 'かいひ特訓', main: 'spd', sub: 'lif', down: 'pow' },
    { id: 'h_def', name: 'じょうぶ特訓', main: 'def', sub: 'pow', down: 'int' },
    { id: 'h_ski', name: 'めいちゅう特訓', main: 'ski', sub: 'spd', down: 'lif' },
  ];
  const FOODS = {
    plain: { name: 'ふつうのエサ', price: 0, fatigue: 10, stat: 0 },
    good: { name: 'おいしいエサ', price: 200, fatigue: 20, stat: 3 },
    premium: { name: 'こうきゅうエサ', price: 600, fatigue: 30, stat: 6 },
  };
  const STAT_ITEMS = {
    food_lif: { name: '🍎 げんきリンゴ', price: 400, stat: 'lif', min: 4, max: 8, desc: 'ライフが4〜8あがる' },
    food_pow: { name: '🍖 パワーおにく', price: 400, stat: 'pow', min: 2, max: 5, desc: 'ちからが2〜5あがる' },
    food_int: { name: '📚 ちえのビスケット', price: 400, stat: 'int', min: 2, max: 5, desc: 'かしこさが2〜5あがる' },
    food_ski: { name: '🎯 ねらいキャンディ', price: 400, stat: 'ski', min: 2, max: 5, desc: 'めいちゅうが2〜5あがる' },
    food_spd: { name: '⚡ はやあしゼリー', price: 400, stat: 'spd', min: 2, max: 5, desc: 'かいひが2〜5あがる' },
    food_def: { name: '🛡️ かちかちせんべい', price: 400, stat: 'def', min: 2, max: 5, desc: 'じょうぶさが2〜5あがる' },
  };
  const ITEMS = {
    ...STAT_ITEMS,
    charm: { name: '🍀 トレーニングおまもり', price: 800, desc: 'つぎのトレーニングがだいせいこう' },
    goldapple: { name: '🍏 こがねのリンゴ', price: 0, desc: 'じゅみょうが8しゅうのびる (ひばい品)' },
    star_shard: { name: '⭐ ほしのかけら', price: 0, desc: 'ぜんステータス+15 (ひばい品)' },
    gold_coin: { name: '🪙 おうごんのコイン', price: 0, desc: 'うると2400Gになる (換金アイテム)', sell: 2400 },
    silver_cup: { name: '🏺 ぎんのつぼ', price: 0, desc: 'うると4500Gになる (換金アイテム)', sell: 4500 },
    ancient_gem: { name: '💎 こだいのほうせき', price: 0, desc: 'うると7500Gになる (換金アイテム)', sell: 7500 },
  };
  // 各技がどの修行地(1か所のみ)で覚えられるかを完全排他で決める（被りゼロ！）
  const COMMON_CAMP = {
    headbutt: 'europe', rolling: 'europe',
    beam: 'asia', history: 'asia', flag_wave: 'asia',
    charge: 'america', meteor: 'america',
    slam: 'antarctic', treaty: 'antarctic', galaxy: 'antarctic',
    blizzard_crush: 'antarctic', ice_barrier: 'antarctic',
  };
  function skillCamp(s) {
    if (!s || s.starter || s.id === 'tackle' || s.id === 'spark') return null;
    if (COMMON_CAMP[s.id]) return COMMON_CAMP[s.id];
    if (s.role === 'dmg') return 'europe';
    if (s.role === 'crit') return 'asia';
    if (s.role === 'acc') return 'america';
    if (s.role === 'ult') return 'antarctic';
    // 初期からある固有必殺技は距離・条件で1か所に割り当て
    if (s.req && (s.req.def || s.req.lif)) return 'antarctic';
    if (s.range === 'far') return 'america';
    if (s.range === 'mid') return 'asia';
    return 'europe';
  }
  const CAMP_RULES = {
    europe: { gain: ['pow', 'def'], filter: (s) => skillCamp(s) === 'europe' },
    asia: { gain: ['int', 'ski'], filter: (s) => skillCamp(s) === 'asia' },
    america: { gain: ['ski', 'spd'], filter: (s) => skillCamp(s) === 'america' },
    antarctic: { gain: ['def', 'lif'], filter: (s) => skillCamp(s) === 'antarctic' },
  };

  const ri = (rng, a, b) => a + Math.floor(rng() * (b - a + 1));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const addStat = (m, k, v) => { m.stats[k] = clamp(m.stats[k] + v, 1, CAP); };

  function calendar(week) {
    return {
      year: Math.floor(week / WEEKS_PER_YEAR) + 1,
      month: Math.floor((week % WEEKS_PER_YEAR) / WEEKS_PER_MONTH) + 1,
      weekInMonth: (week % WEEKS_PER_MONTH) + 1,
    };
  }
  function growthInfo(m) {
    const ch = BY_ID[m.charId];
    return Chars.GROWTH_TYPES[ch.growthType || 'normal'];
  }
  function bellCurve(r, gt) {
    const z = (r - gt.peak) / gt.sigma;
    return 0.55 + 0.95 * Math.exp(-0.5 * z * z); // ピークで 1.50、端で 0.55 前後の山なり
  }
  function stageOf(m) {
    const r = m.week / m.lifespan;
    const gt = growthInfo(m);
    const mult = bellCurve(r, gt);
    if (r >= 0.92) return { id: 'last', name: '引退まぢか', mult };
    if (Math.abs(r - gt.peak) <= gt.sigma * 0.65) return { id: 'peak', name: 'ぜっこうちょう', mult };
    if (r < gt.peak) return { id: r < gt.peak * 0.45 ? 'young' : 'grow', name: r < gt.peak * 0.45 ? '幼年期' : '成長期', mult };
    return { id: 'old', name: '晩年', mult };
  }
  const growthMult = (m, statKey) => {
    const ch = BY_ID[m.charId];
    const base = statKey && ch.statGrowth ? Chars.STAT_GROWTH_MULT[ch.statGrowth[statKey]] : GROWTH_MULT[ch.growth];
    return base * bellCurve(m.week / m.lifespan, growthInfo(m));
  };

  function newMonster(charId, rng, opts = {}) {
    const ch = BY_ID[charId];
    const stats = {}; STAT_KEYS.forEach((k) => { stats[k] = Math.min(CAP, ch.base[k] + (opts.bonus ? (opts.bonus[k] || 0) : 0)); });
    return {
      uid: Date.now().toString(36) + ri(rng, 100, 999), charId, name: ch.name, week: 0,
      lifespan: ch.lifespan + ri(rng, -6, 6), stats, fatigue: 0, injured: 0,
      skills: (opts.skills ? opts.skills.slice() : Skills.starterSkills(charId)), equippedSkills: (opts.skills ? opts.skills.slice() : Skills.starterSkills(charId)), charm: false, fedMonth: -1, itemUsedWeek: -1,
      invite: null, trainCount: 0, retiring: false, peakFlags: { near: false, on: false, end: false }, cupRank: 0, wonCups: [],
    };
  }
  function newGame() { return { money: 3000, items: {}, autoItem: '', ranch: null, bench: [], retired: [], hall: [], discovered: [], breederRank: 0, trophies: [] }; }

  const MAX_EQUIP_PER_RANGE = 4;
  function getEquippedSkills(m) {
    if (!m) return [];
    if (!Array.isArray(m.equippedSkills)) {
      const cnt = {};
      m.equippedSkills = (m.skills || []).filter((id) => {
        const sk = Skills.BY_ID[id]; if (!sk) return false;
        cnt[sk.range] = (cnt[sk.range] || 0) + 1;
        return cnt[sk.range] <= MAX_EQUIP_PER_RANGE;
      });
    }
    return m.equippedSkills;
  }
  function toggleEquipSkill(G, skillId) {
    const m = G.ranch; if (!m || !m.skills.includes(skillId)) return { ok: false, msgs: ['おぼえていない技だよ'] };
    const eq = getEquippedSkills(m);
    const idx = eq.indexOf(skillId);
    if (idx >= 0) {
      if (eq.length <= 1) return { ok: false, msgs: ['さいてい1つは技をセットしてね！'] };
      eq.splice(idx, 1);
      return { ok: true, equipped: false, msgs: [`「${Skills.BY_ID[skillId].name}」をはずした`] };
    }
    const sk = Skills.BY_ID[skillId];
    const sameRangeCount = eq.filter((id) => Skills.BY_ID[id] && Skills.BY_ID[id].range === sk.range).length;
    if (sameRangeCount >= MAX_EQUIP_PER_RANGE) {
      return { ok: false, msgs: [`おなじ距離にセットできる技は最大${MAX_EQUIP_PER_RANGE}つまでだよ！`] };
    }
    eq.push(skillId);
    return { ok: true, equipped: true, msgs: [`「${sk.name}」をセットした！`] };
  }

  function startRanch(G, charId, rng, opts) {
    if (G.ranch) throw new Error('すでにそだてちゅうです');
    G.ranch = newMonster(charId, rng, opts);
    if (!G.discovered.includes(charId)) G.discovered.push(charId);
    return { msgs: [`${G.ranch.name}の育成スタート！`] };
  }

  // 1週間すすめる。月初イベント・寿命チェックを行う。
  function advanceWeeks(G, n, rng) {
    const m = G.ranch; const msgs = [];
    for (let i = 0; i < n; i++) {
      m.week += 1;
      if (m.injured > 0) m.injured -= 1;
      const cal = calendar(m.week);
      if (cal.weekInMonth === 1) {
        msgs.push(`${cal.year}ねん${cal.month}がつになった！`);
        if ([3, 4, 9, 10].includes(cal.month) && !m.invite) { m.invite = { until: m.week + 4 }; msgs.push('🗺️ たんけんの招待状がとどいた！'); }
      }
      if (m.invite && m.week > m.invite.until) { m.invite = null; msgs.push('招待状のきげんがきれた…'); }
      const r = m.week / m.lifespan; const gt = growthInfo(m);
      m.peakFlags = m.peakFlags || { near: false, on: false, end: false };
      if (!m.peakFlags.near && r >= gt.peak - gt.sigma * 1.15 && r < gt.peak - gt.sigma * 0.65) {
        m.peakFlags.near = true;
        msgs.push('📣 そろそろピークがちかづいてきたよ！ しっかりきたえるじゅんびをしよう！');
      }
      if (!m.peakFlags.on && r >= gt.peak - gt.sigma * 0.65 && r <= gt.peak + gt.sigma * 0.65) {
        m.peakFlags.on = true; m.peakFlags.near = true;
        msgs.push('🔥 いまがピーク（ぜっこうちょう）だよ！ のうりょくがグングンあがるチャンス！');
      }
      if (!m.peakFlags.end && r > gt.peak + gt.sigma * 0.65) {
        m.peakFlags.end = true; m.peakFlags.on = true; m.peakFlags.near = true;
        msgs.push('🌅 ピークがおわったよ。ここからはムリしすぎずにそだてよう！');
      }
      if (m.week >= m.lifespan) { m.retiring = true; msgs.push(`🎉 ${m.name}はりっぱに引退！`); break; }
    }
    return msgs;
  }

  // 引退したら牧場 → 引退ルーム + 殿堂入り(対戦用コピー)
  // 育成中のキャラをあずける（そのまま保存して別キャラに交代できる）
  function parkRanch(G) {
    if (!G.ranch) return { ok: false, msgs: ['いま育成中のボールがいないよ'] };
    G.bench = G.bench || [];
    const m = G.ranch;
    G.bench.push(m);
    G.ranch = null;
    return { ok: true, msgs: [`🏠 ${m.name}をあずけたよ！いつでもつづきからそだてられるよ`] };
  }
  // あずけていたキャラを呼び出して育成再開
  function resumeBench(G, uid) {
    if (G.ranch) return { ok: false, msgs: ['さきに今のボールをあずけてね'] };
    G.bench = G.bench || [];
    const idx = G.bench.findIndex((x) => x.uid === uid);
    if (idx < 0) return { ok: false, msgs: ['みつからないよ'] };
    const [m] = G.bench.splice(idx, 1);
    G.ranch = m;
    return { ok: true, msgs: [`🎉 ${m.name}の育成をさいかい！`] };
  }
  // 寿命前でも途中で引退させる（引退ルーム＆殿堂入りへ）
  function retireNow(G) {
    if (!G.ranch) return null;
    G.ranch.retiring = true;
    return finalizeRetire(G);
  }

  function finalizeRetire(G) {
    const m = G.ranch; if (!m || !m.retiring) return null;
    const rec = { uid: m.uid, charId: m.charId, name: m.name, stats: { ...m.stats }, skills: m.skills.slice(), weeks: m.week, merged: false, isLegend: !!m.isLegend };
    G.retired.push(rec); G.hall.push({ ...rec, stats: { ...rec.stats }, skills: getEquippedSkills(m).slice() });
    G.ranch = null; return rec;
  }

  function failChance(f, heavy) { return heavy ? 0.06 : 0; }
  function injuryChance() { return 0; }

  // 毎週自動アイテム使用（設定されていて今週未使用かつ在庫ありなら1個使う）
  function applyAutoItem(G, rng) {
    const m = G.ranch, id = G.autoItem;
    if (!m || !id || m.retiring || m.itemUsedWeek === m.week) return [];
    if (!G.items[id] || G.items[id] <= 0) return [];
    const r = useItem(G, id, rng);
    return r.ok ? r.msgs.map((x) => '🔁 ' + x) : [];
  }

  function doTrain(G, trainId, rng) {
    const m = G.ranch; const msgs = [];
    if (!m || m.retiring) return { ok: false, msgs: ['いま育成していません'] };
    
    const t = LIGHT.find((x) => x.id === trainId) || HEAVY.find((x) => x.id === trainId);
    if (!t) return { ok: false, msgs: ['そんなトレーニングはない'] };
    const autoMsgs = applyAutoItem(G, rng);
    const heavy = !!t.sub; const fat0 = m.fatigue;
    let kind = 'normal';
    if (rng() < injuryChance(fat0, heavy)) kind = 'injury';
    else if (rng() < failChance(fat0, heavy)) kind = 'fail';
    else if (m.charm || rng() < 0.12) kind = 'great';
    if (kind !== 'injury' && kind !== 'fail') m.charm = false; // おまもりは成功時に消費
    const gains = {}; let injuryWeeks = 0;
    const full = heavy ? ri(rng, 25, 30) : ri(rng, 12, 16);
    m.fatigue = 0; // 疲労は廃止
    if (kind === 'injury') {
      injuryWeeks = ri(rng, 1, 2); msgs.push(`${t.name}でケガをしてしまった… (${injuryWeeks}しゅう休み)`);
    } else if (kind === 'fail') {
      msgs.push(`${t.name}は しっぱい…。つぎはがんばろう！`);
    } else {
      const greatMul = kind === 'great' ? 1.5 : 1;
      const calc = (a, b, k) => Math.max(1, Math.round(ri(rng, a, b) * growthMult(m, k) * greatMul * (k === 'lif' ? 2 : 1)));
      if (heavy) {
        gains[t.main] = calc(18, 26, t.main); gains[t.sub] = calc(8, 12, t.sub);
        const d = ri(rng, 3, 6); addStat(m, t.down, -d); gains[t.down] = -d;
        addStat(m, t.main, gains[t.main]); addStat(m, t.sub, gains[t.sub]);
      } else {
        gains[t.main] = calc(6, 10, t.main); addStat(m, t.main, gains[t.main]);
      }
      m.trainCount += 1;
      msgs.push(`${kind === 'great' ? '✨だいせいこう！ ' : ''}${t.name}: ` + Object.entries(gains).map(([k, v]) => `${STAT_NAMES[k]}${v > 0 ? '+' : ''}${v}`).join(' '));
    }
    msgs.push(...advanceWeeks(G, 1, rng));
    if (injuryWeeks) m.injured = injuryWeeks; // 経過後にセット (その週の回復カウントで消えないように)
    return { ok: true, kind, gains, msgs: [...msgs, ...autoMsgs] };
  }

  function doRest(G, rng) {
    const m = G.ranch; if (!m || m.retiring) return { ok: false, msgs: [] };
    const autoMsgs = applyAutoItem(G, rng);
    const heal = ri(rng, 45, 55); m.fatigue = clamp(m.fatigue - heal, 0, 100);
    return { ok: true, msgs: [`ゆっくり休んだ`, ...autoMsgs, ...advanceWeeks(G, 1, rng)] };
  }

  function doFeed(G, foodId, rng) {
    const m = G.ranch; const f = FOODS[foodId]; const idx = Math.floor(m.week / WEEKS_PER_MONTH);
    if (!m || !f) return { ok: false, msgs: [] };
    if (m.fedMonth === idx) return { ok: false, msgs: ['こんげつはもうエサをあげた'] };
    if (G.money < f.price) return { ok: false, msgs: ['おかねがたりない！'] };
    G.money -= f.price; m.fedMonth = idx; m.fatigue = clamp(m.fatigue - f.fatigue, 0, 100);
    const msgs = [`${f.name}をあげた！ ひろう-${f.fatigue}`];
    for (let i = 0; i < 2 && f.stat; i++) { const k = STAT_KEYS[ri(rng, 0, 5)]; addStat(m, k, f.stat); msgs.push(`${STAT_NAMES[k]}+${f.stat}`); }
    return { ok: true, msgs };
  }

  function buy(G, id, qty = 1) {
    const it = ITEMS[id];
    const n = Math.max(1, Math.floor(Number(qty) || 1));
    if (!it || !it.price) return { ok: false, msgs: ['うっていません'] };
    const total = it.price * n;
    if (G.money < total) return { ok: false, msgs: ['おかねがたりない！'] };
    G.money -= total; G.items[id] = (G.items[id] || 0) + n;
    return { ok: true, qty: n, total, msgs: [`${it.name}を ${n}こ かった！（-${total}G）`] };
  }
  function sellItem(G, id) {
    const it = ITEMS[id];
    if (!it || !it.sell || !G.items[id]) return { ok: false, msgs: [] };
    G.items[id] -= 1; G.money += it.sell;
    return { ok: true, msgs: [`${it.name}を${it.sell}Gでうった！`] };
  }
  function sellGem(G) { return sellItem(G, 'ancient_gem'); }
  function useItem(G, id, rng = Math.random) {
    const m = G.ranch; if (!m || !G.items[id]) return { ok: false, msgs: ['もっていない'] };
    if (m.itemUsedWeek === m.week) return { ok: false, msgs: ['アイテムは1しゅうに1かいまでだよ！'] };
    const msgs = [], gains = {};
    if (STAT_ITEMS[id]) {
      const it = STAT_ITEMS[id];
      const v = ri(rng, it.min, it.max);
      addStat(m, it.stat, v); gains[it.stat] = v;
      msgs.push(`${it.name}！ ${STAT_NAMES[it.stat]}+${v}`);
    }
        else if (id === 'charm') { if (m.charm) return { ok: false, msgs: ['すでにおまもりをつけている'] }; m.charm = true; msgs.push('つぎのトレーニングはだいせいこうまちがいなし！'); }
    else if (id === 'goldapple') { m.lifespan += 8; msgs.push('じゅみょうが8しゅうのびた！'); }
    else if (id === 'star_shard') { STAT_KEYS.forEach((k) => { addStat(m, k, 15); gains[k] = 15; }); msgs.push('ぜんステータス+15！'); }
    else return { ok: false, msgs: ['ここでは使えない'] };
    G.items[id] -= 1; m.itemUsedWeek = m.week; return { ok: true, gains, msgs };
  }

  // 修行先で覚えられる技・必要ステータス・不足分を一覧で返す
  function campPreview(G, campId) {
    const m = G.ranch; const camp = Skills.TRAINING_CAMPS.find((c) => c.id === campId); const rule = CAMP_RULES[campId];
    if (!m || !camp || !rule) return null;
    const list = Skills.skillsForChar(m.charId).filter((s) => rule.filter(s)).sort((a, b) => (b.owner ? 1 : 0) - (a.owner ? 1 : 0) || b.power - a.power).map((s) => {
      const learned = m.skills.includes(s.id);
      const reqs = Object.entries(s.req).map(([k, v]) => ({ key: k, name: STAT_NAMES[k], need: v, cur: m.stats[k], lack: Math.max(0, v - m.stats[k]) }));
      const canLearn = !learned && reqs.every((r) => r.lack === 0);
      return { skill: s, learned, canLearn, reqs };
    });
    const nextSkill = list.filter((x) => x.canLearn).sort((a, b) => b.skill.power - a.skill.power)[0]?.skill || null;
    return { camp, gain: rule.gain.map((k) => STAT_NAMES[k]), list, nextSkill };
  }

  // 修行: 4週間・有料。ステ条件を満たす技を1つ習得。
  function goCamp(G, campId, rng) {
    const m = G.ranch; const camp = Skills.TRAINING_CAMPS.find((c) => c.id === campId); const rule = CAMP_RULES[campId];
    if (!m || m.retiring || !camp) return { ok: false, msgs: [] };
    
    if (G.money < camp.cost) return { ok: false, msgs: ['おかねがたりない！'] };
    G.money -= camp.cost; const msgs = [`${camp.name}へ修行にでかけた！`];
    const gains = {};
    rule.gain.forEach((k, i) => { const v = Math.round(ri(rng, 28, 40) * (i ? 0.6 : 1) * Math.max(0.7, growthMult(m, k)) * (k === 'lif' ? 2 : 1)); addStat(m, k, v); gains[k] = v; msgs.push(`${STAT_NAMES[k]}+${v}`); });
    m.fatigue = 0;
    const cand = Skills.skillsForChar(m.charId).filter((s) => !m.skills.includes(s.id) && rule.filter(s) && Object.entries(s.req).every(([k, v]) => m.stats[k] >= v)).sort((a, b) => (b.owner ? 1 : 0) - (a.owner ? 1 : 0) || b.power - a.power);
    let learned = null;
    if (cand.length) {
      learned = cand[0]; m.skills.push(learned.id);
      const eq = getEquippedSkills(m);
      const same = eq.filter((id) => Skills.BY_ID[id] && Skills.BY_ID[id].range === learned.range).length;
      if (same < MAX_EQUIP_PER_RANGE) eq.push(learned.id);
      msgs.push(`🌟 新しい技「${learned.name}」をおぼえた！`);
    }
    else msgs.push('ステータスがたりなくて、新しい技はおぼえられなかった…');
    msgs.push(...advanceWeeks(G, 4, rng));
    return { ok: true, learned, gains, camp, msgs };
  }

  const api = { LIGHT, HEAVY, FOODS, ITEMS, STAT_ITEMS, STAGES, CAP, calendar, stageOf, growthMult, newGame, newMonster, startRanch, advanceWeeks, finalizeRetire, parkRanch, resumeBench, retireNow, doTrain, doRest, doFeed, buy, sellItem, sellGem, useItem, applyAutoItem, goCamp, campPreview, getEquippedSkills, toggleEquipSkill, MAX_EQUIP_PER_RANGE, failChance, injuryChance, CAMP_RULES, skillCamp };
  if (isNode) module.exports = api; else root.PFFarm = api;
})(typeof window !== 'undefined' ? window : globalThis);
