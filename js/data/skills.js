// 技データ (力技 pow / 賢さ技 int)。range: close/near/mid/far (4距離)
// 共通技12種 + 全48体ごとの国別風刺ネタ固有技96種 (各キャラ初期1種 + 修行必殺1種)
(function (root) {
  const S = (id, name, type, range, guts, power, acc, req, extra) => ({ id, name, type, range, guts, power, acc, req, ...(extra || {}) });

  // 共通技 (全キャラ習得可能)
  const COMMON_SKILLS = [
    // 力技
    S('tackle', 'たいあたり', 'pow', 'close', 10, 20, 88, {}),
    S('headbutt', 'ずつき', 'pow', 'close', 18, 36, 74, { pow: 120 }),
    S('rolling', 'ローリング', 'pow', 'near', 14, 24, 82, { pow: 100, spd: 80 }),
    S('slam', 'ボディプレス', 'pow', 'close', 30, 64, 55, { pow: 220, lif: 400 }, { knockback: true }),
    S('charge', 'とっしん', 'pow', 'mid', 24, 46, 66, { pow: 180, spd: 140 }, { knockback: true }),
    S('meteor', 'メテオダイブ', 'pow', 'far', 45, 90, 48, { pow: 360, ski: 200 }),
    // 賢さ技
    S('spark', 'ひらめき', 'int', 'near', 12, 20, 92, {}),
    S('beam', 'ちえビーム', 'int', 'mid', 20, 32, 84, { int: 120 }),
    S('history', 'れきしの講義', 'int', 'far', 26, 40, 76, { int: 160 }, { gutsDown: 15 }),
    S('flag_wave', 'こっきウェーブ', 'int', 'mid', 28, 46, 72, { int: 180, ski: 120 }),
    S('treaty', 'どうめいパンチ', 'int', 'close', 34, 60, 62, { int: 240, def: 150 }),
    S('galaxy', 'ギャラクシーレーザー', 'int', 'far', 50, 95, 52, { int: 380, ski: 220 }),
  ];

  // 国別固有技定義: [charId, [初期固有技: idSuffix, name, type, range, guts, power, acc, fx, extra], [修行必殺技: idSuffix, name, type, range, guts, power, acc, req, fx, extra]]
  const UNIQUE_RAW = [
    // G
    ['poland', ['plunger', 'スッポンアタック', 'pow', 'close', 14, 28, 84, '🪠'], ['dream', '宇宙へのあこがれ', 'int', 'far', 32, 56, 68, { int: 140 }, '🚀']],
    ['lithuania', ['basket', 'バスケットシュート', 'pow', 'mid', 16, 28, 84, '🏀'], ['baltic', 'バルトの守護波', 'int', 'near', 28, 52, 74, { int: 140 }, '🏰']],
    ['prussia', ['march', '鉄血行進', 'pow', 'close', 16, 32, 80, '🪖'], ['eagle', '黒ワシの号令', 'pow', 'mid', 32, 60, 66, { pow: 160 }, '🦅', { knockback: true }]],
    ['austria', ['violin', 'クラシック音波', 'int', 'mid', 16, 28, 86, '🎻'], ['couch', 'カウンセリング', 'int', 'far', 28, 50, 76, { int: 140 }, '🛋️', { gutsDown: 18 }]],
    ['england', ['tea', 'アツアツ紅茶', 'int', 'near', 15, 27, 86, '☕'], ['cane', '紳士ステッキ連打', 'pow', 'close', 30, 56, 72, { ski: 140 }, '🎩']],
    ['scotland', ['logthrow', '丸太なげ', 'pow', 'mid', 18, 32, 78, '🪵'], ['bagpipe', 'バグパイプ大音量', 'int', 'far', 30, 56, 70, { lif: 260 }, '🎵', { gutsDown: 15 }]],
    ['france', ['baguette', 'バゲット斬り', 'pow', 'close', 15, 29, 84, '🥖'], ['croissant', 'クロワッサン嵐', 'int', 'far', 30, 58, 70, { int: 150 }, '🥐']],
    ['spain', ['flamenco', 'フラメンコステップ', 'pow', 'near', 15, 28, 85, '💃'], ['bull', '闘牛チャージ', 'pow', 'mid', 30, 58, 66, { spd: 140 }, '🐂', { knockback: true }]],
    ['italy', ['pizza', 'アツアツピザ投げ', 'pow', 'mid', 15, 28, 84, '🍕'], ['pasta', 'パスタぐるぐる', 'int', 'far', 28, 52, 76, { int: 140 }, '🍝', { gutsDown: 16 }]],
    ['japan', ['shinkansen', '新幹線アタック', 'pow', 'mid', 18, 32, 82, '🚄', { knockback: true }], ['hitech', 'ハイテクビーム', 'int', 'far', 32, 60, 74, { int: 150 }, '🤖']],
    ['muscovy', ['bear', 'シロクマ体当たり', 'pow', 'close', 18, 33, 78, '🐻'], ['frost', 'こごえる吹雪', 'int', 'far', 30, 56, 70, { def: 150 }, '❄️', { gutsDown: 14 }]],
    ['usa13', ['bell', '自由の鐘アタック', 'pow', 'close', 16, 30, 82, '🔔'], ['teaparty', 'ティーパーティー投げ', 'int', 'mid', 28, 54, 72, { pow: 140 }, '🫖']],
    // F
    ['plc', ['hussar', 'フサリア突撃', 'pow', 'mid', 20, 38, 80, '🪽', { knockback: true }], ['unionbeam', '二国同盟レーザー', 'int', 'far', 34, 66, 68, { int: 180 }, '👑']],
    ['germany', ['gear', 'カンペキ歯車', 'pow', 'close', 18, 36, 82, '⚙️'], ['pretzel', 'プレッツェル投げ', 'int', 'mid', 32, 62, 72, { def: 180 }, '🥨']],
    ['uk', ['fog', 'ロンドン霧ビーム', 'int', 'far', 18, 34, 84, '🌧️'], ['navy', '大艦隊砲撃', 'pow', 'far', 36, 68, 64, { ski: 180 }, '🚢']],
    ['iberia', ['compass', '羅針盤フラッシュ', 'int', 'near', 18, 34, 84, '🧭'], ['galleon', '大航海キャノン', 'pow', 'far', 34, 66, 66, { spd: 180 }, '⛵']],
    ['russia', ['matryoshka', 'マトリョーシカ連撃', 'pow', 'near', 20, 38, 80, '🪆'], ['winter', '冬将軍ブリザード', 'int', 'far', 36, 68, 66, { lif: 360 }, '⛄', { gutsDown: 18 }]],
    ['usa', ['burger', 'ギガバーガー落とし', 'pow', 'close', 20, 40, 76, '🍔', { knockback: true }], ['freedom', 'フリーダムミサイル', 'pow', 'far', 38, 72, 62, { pow: 200 }, '🦅']],
    ['korea', ['kimchi', '激辛キムチブレス', 'int', 'near', 18, 35, 84, '🌶️'], ['kpop', 'K-POPウェーブ', 'int', 'mid', 32, 64, 72, { spd: 180 }, '🎤']],
    ['china', ['panda', 'パンダローリング', 'pow', 'near', 19, 36, 82, '🐼'], ['firework', '万里の花火砲', 'int', 'far', 36, 68, 66, { lif: 360 }, '🎆']],
    ['rome_city', ['testudo', '亀甲陣アタック', 'pow', 'close', 19, 36, 82, '🛡️'], ['senate', '元老院の演説', 'int', 'mid', 32, 62, 74, { int: 180 }, '📜', { gutsDown: 18 }]],
    // E
    ['german_empire', ['reich', 'ライヒタングル圧迫', 'pow', 'close', 22, 44, 76, '📏', { knockback: true }], ['train', '鉄のシュネルトレイン', 'pow', 'mid', 38, 74, 64, { pow: 240 }, '🚂']],
    ['austria_hungary', ['eyepatch', '眼帯ダブルビーム', 'int', 'mid', 20, 40, 80, '👀'], ['dual', '双頭のワシ光線', 'int', 'far', 36, 72, 68, { int: 230 }, '👑']],
    ['napoleon', ['order', '皇帝の号令', 'int', 'mid', 20, 40, 82, '⚔️'], ['cannon', 'ナポレオン大砲', 'pow', 'far', 38, 76, 62, { ski: 230 }, '💣', { knockback: true }]],
    ['spanish_empire', ['gold', '黄金エルドラド光', 'int', 'mid', 20, 40, 80, '🪙'], ['armada', '無敵艦隊ボレー', 'pow', 'far', 38, 74, 64, { spd: 230 }, '⛵']],
    ['shogunate', ['katana', 'サムライ一閃', 'pow', 'close', 22, 44, 80, '⚔️'], ['sakura', '桜吹雪の舞', 'int', 'far', 36, 72, 70, { int: 230 }, '🌸']],
    ['canada', ['maple', 'メープルシロップ罠', 'int', 'near', 20, 38, 84, '🍁', { gutsDown: 16 }], ['hockey', 'ホッケーシュート', 'pow', 'mid', 34, 70, 70, { lif: 420 }, '🏒']],
    ['brazil', ['samba', 'カーニバルサンバ', 'int', 'near', 20, 40, 82, '🎉'], ['bicycle', 'オーバーヘッド弾', 'pow', 'mid', 36, 74, 66, { spd: 230 }, '⚽', { knockback: true }]],
    ['switzerland', ['fondue', 'チーズフォンデュ砲', 'int', 'mid', 20, 40, 82, '🧀'], ['neutral', '永世中立バリア弾', 'int', 'far', 36, 70, 72, { def: 240 }, '🏦']],
    // D
    ['british_empire', ['monocle', 'モノクル帝国砲', 'pow', 'mid', 24, 48, 78, '🎩'], ['sunbeam', '太陽の沈まぬ光線', 'int', 'far', 40, 82, 64, { int: 280 }, '☀️']],
    ['ussr', ['siberia', 'シベリア大寒波', 'int', 'far', 24, 46, 78, '❄️', { gutsDown: 18 }], ['sputnik', 'スプートニク落とし', 'pow', 'far', 42, 86, 58, { pow: 300 }, '🛰️', { knockback: true }]],
    ['hre', ['crown', '皇帝クラウンプレス', 'pow', 'close', 24, 48, 76, '👑'], ['states300', '300領邦メテオ', 'int', 'far', 42, 84, 60, { int: 280 }, '🧩']],
    ['roman_empire', ['colosseum', 'コロッセオ大車輪', 'pow', 'close', 24, 50, 76, '🏟️', { knockback: true }], ['allroads', 'すべての道レーザー', 'int', 'far', 40, 82, 64, { pow: 280 }, '🏛️']],
    ['mongol', ['cavalry', '騎馬軍団ラッシュ', 'pow', 'mid', 24, 48, 80, '🐎', { knockback: true }], ['arrows', '草原の矢の雨', 'pow', 'far', 40, 82, 66, { spd: 290 }, '🏹']],
    ['ming', ['stamp', '天下統一スタンプ', 'pow', 'close', 24, 50, 74, '🏯'], ['dragon', '黄金の龍ブレス', 'int', 'far', 42, 86, 62, { lif: 520 }, '🐉']],
    // C
    ['eu', ['euro', 'ユーロコインシャワー', 'int', 'mid', 26, 54, 78, '💶'], ['stars12', '12星リング波', 'int', 'far', 42, 88, 66, { int: 320 }, '⭐']],
    ['nato', ['aegis', 'イージス鉄壁アタック', 'pow', 'close', 26, 54, 78, '🛡️'], ['radar', '衛星ロックオン砲', 'int', 'far', 42, 86, 70, { def: 320 }, '📡']],
    ['brics', ['growth', '新興パワーチャージ', 'pow', 'mid', 26, 54, 76, '📈'], ['chorus', '五カ国コーラス波', 'int', 'far', 42, 88, 64, { lif: 580 }, '🌐']],
    ['asean', ['noodle', '激ウマ麺トルネード', 'pow', 'near', 25, 52, 80, '🍜'], ['thunder', '豊穣サンダー', 'int', 'far', 42, 88, 66, { int: 320 }, '🌾']],
    ['byzantine', ['wall', '鉄壁の城壁プレス', 'pow', 'close', 26, 54, 76, '🧱'], ['greekfire', 'ギリシャの火', 'int', 'mid', 42, 90, 64, { int: 330 }, '🔥']],
    // B
    ['eurasia', ['quake', '大陸プレート激震', 'pow', 'close', 28, 60, 74, '🌏', { knockback: true }], ['transsib', 'シベリア横断キャノン', 'pow', 'far', 46, 96, 58, { pow: 380 }, '🚆']],
    ['pan_europe', ['ode', '第九シンフォニー砲', 'int', 'mid', 28, 58, 78, '🎼'], ['unify', '欧州統一フラッシュ', 'int', 'far', 46, 96, 64, { int: 380 }, '👑']],
    ['pacific', ['surf', 'ビッグウェーブ突進', 'pow', 'mid', 28, 58, 78, '🏄'], ['tsunami', 'パシフィック大津波', 'int', 'far', 46, 96, 62, { spd: 380 }, '🌊', { knockback: true }]],
    // A
    ['un', ['dove', 'へいわのハト大群', 'int', 'far', 30, 62, 80, '🕊️', { gutsDown: 22 }], ['council', '安全保障バリア砲', 'int', 'mid', 48, 102, 66, { int: 420 }, '🌐']],
    ['world_empire', ['magma', '超大陸マグマ弾', 'pow', 'far', 30, 64, 74, '🌋'], ['pangaea', 'パンゲア大地震', 'pow', 'close', 48, 106, 60, { lif: 720 }, '🦖', { knockback: true }]],
    ['nasa_poland', ['sat', '人工衛星レーザー', 'int', 'far', 30, 64, 78, '🛰️'], ['launch', 'ロケット打ち上げ', 'pow', 'far', 48, 106, 60, { int: 420 }, '🚀', { knockback: true }]],
    // S
    ['earthball', ['gravity', 'グラビティプレス', 'pow', 'close', 32, 70, 74, '🌍', { knockback: true }], ['nova', 'プラネットノヴァ', 'int', 'far', 52, 118, 60, { lif: 800 }, '☄️']],
    ['space_poland', ['spaceplunger', '銀河スッポンダイブ', 'pow', 'mid', 32, 72, 76, '🪠', { knockback: true }], ['intospace', 'キャン・イントゥ・スペース！', 'int', 'far', 54, 125, 62, { int: 480 }, '🌌']],
  ];

  const UNIQUE_SKILLS = [];
  const STARTER_UNIQUE = {};
  UNIQUE_RAW.forEach(([cid, s1, s2]) => {
    const id1 = `u_${cid}_${s1[0]}`;
    const sk1 = S(id1, `${s1[7]} ${s1[1]}`, s1[2], s1[3], s1[4], s1[5], s1[6], {}, { owner: cid, fx: s1[7], starter: true, ...(s1[8] || {}) });
    const id2 = `u_${cid}_${s2[0]}`;
    const sk2 = S(id2, `${s2[8]} ${s2[1]}`, s2[2], s2[3], s2[4], s2[5], s2[6], s2[7], { owner: cid, fx: s2[8], ...(s2[9] || {}) });
    UNIQUE_SKILLS.push(sk1, sk2);
    STARTER_UNIQUE[cid] = id1;
  });

  const SKILLS = [...COMMON_SKILLS, ...UNIQUE_SKILLS];

  // 修行先: 行くとステータス条件を満たす技を覚える (そのキャラの固有必殺技も対象)
  const TRAINING_CAMPS = [
    { id: 'europe', name: 'ヨーロッパ軍事学校', focus: 'pow', cost: 800 },
    { id: 'asia', name: 'アジア賢者の塔', focus: 'int', cost: 800 },
    { id: 'america', name: 'アメリカ射撃場', focus: 'ski', cost: 800 },
    { id: 'antarctic', name: '南極サバイバル基地', focus: 'def', cost: 800 },
  ];

  const BY_ID = {};
  SKILLS.forEach((s) => { BY_ID[s.id] = s; });

  function skillsForChar(charId) { return SKILLS.filter((s) => !s.owner || s.owner === charId); }
  function starterSkills(charId) {
    const u = STARTER_UNIQUE[charId];
    return u ? ['tackle', 'spark', u] : ['tackle', 'spark'];
  }

  const api = { SKILLS, COMMON_SKILLS, UNIQUE_SKILLS, STARTER_UNIQUE, BY_ID, TRAINING_CAMPS, skillsForChar, starterSkills };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PFSkills = api;
})(typeof window !== 'undefined' ? window : globalThis);
