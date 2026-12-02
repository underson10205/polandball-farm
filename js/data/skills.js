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
    S('blizzard_crush', '❄️ ブリザードクラッシュ', 'pow', 'close', 36, 74, 68, { lif: 320, def: 180 }, { fx: '❄️', knockback: true, crit: 12 }),
    S('ice_barrier', '🧊 アイスバリア弾', 'int', 'mid', 32, 66, 76, { def: 180, int: 180 }, { fx: '🧊', gutsDown: 18, crit: 12 }),
  ];

  // 国別固有技定義: [charId, [初期固有技: idSuffix, name, type, range, guts, power, acc, fx, extra], [修行必殺技: idSuffix, name, type, range, guts, power, acc, req, fx, extra]]
  const UNIQUE_RAW = [
    // G
    ['poland', ['plunger', 'スッポンアタック', 'pow', 'close', 14, 28, 84, '🪠'], ['dream', '宇宙へのあこがれ', 'int', 'far', 32, 56, 68, { int: 140 }, '🚀']],
    ['lithuania', ['basket', 'バスケットシュート', 'int', 'mid', 16, 28, 84, '🏀'], ['baltic', 'バルトの守護波', 'int', 'near', 28, 52, 74, { int: 140 }, '🏰']],
    ['prussia', ['march', '鉄血行進', 'pow', 'close', 16, 32, 80, '🪖'], ['eagle', '黒ワシの号令', 'pow', 'mid', 32, 60, 66, { pow: 160 }, '🦅', { knockback: true }]],
    ['austria', ['violin', 'クラシック音波', 'int', 'mid', 16, 28, 86, '🎻'], ['couch', 'カウンセリング', 'int', 'far', 28, 50, 76, { int: 140 }, '🛋️', { gutsDown: 18 }]],
    ['england', ['tea', 'アツアツ紅茶', 'int', 'near', 15, 27, 86, '☕'], ['cane', '紳士ステッキ連打', 'int', 'close', 30, 56, 72, { ski: 140 }, '🎩']],
    ['scotland', ['logthrow', '丸太なげ', 'pow', 'mid', 18, 32, 78, '🪵'], ['bagpipe', 'バグパイプ大音量', 'pow', 'far', 30, 56, 70, { lif: 260 }, '🎵', { gutsDown: 15 }]],
    ['france', ['baguette', 'バゲット斬り', 'int', 'close', 15, 29, 84, '🥖'], ['croissant', 'クロワッサン嵐', 'int', 'far', 30, 58, 70, { int: 150 }, '🥐']],
    ['spain', ['flamenco', 'フラメンコステップ', 'int', 'near', 15, 28, 85, '💃'], ['bull', '闘牛チャージ', 'int', 'mid', 30, 58, 66, { spd: 140 }, '🐂', { knockback: true }]],
    ['italy', ['pizza', 'アツアツピザ投げ', 'int', 'mid', 15, 28, 84, '🍕'], ['pasta', 'パスタぐるぐる', 'int', 'far', 28, 52, 76, { int: 140 }, '🍝', { gutsDown: 16 }]],
    ['japan', ['shinkansen', '新幹線アタック', 'int', 'mid', 18, 32, 82, '🚄', { knockback: true }], ['hitech', 'ハイテクビーム', 'int', 'far', 32, 60, 74, { int: 150 }, '🤖']],
    ['muscovy', ['bear', 'シロクマ体当たり', 'pow', 'close', 18, 33, 78, '🐻'], ['frost', 'こごえる吹雪', 'pow', 'far', 30, 56, 70, { def: 150 }, '❄️', { gutsDown: 14 }]],
    ['usa13', ['bell', '自由の鐘アタック', 'pow', 'close', 16, 30, 82, '🔔'], ['teaparty', 'ティーパーティー投げ', 'pow', 'mid', 28, 54, 72, { pow: 140 }, '🫖']],
    // F
    ['plc', ['hussar', 'フサリア突撃', 'pow', 'mid', 20, 38, 80, '🪽', { knockback: true }], ['unionbeam', '二国同盟レーザー', 'int', 'far', 34, 66, 68, { int: 180 }, '👑']],
    ['germany', ['gear', 'カンペキ歯車', 'pow', 'close', 18, 36, 82, '⚙️'], ['pretzel', 'プレッツェル投げ', 'pow', 'mid', 32, 62, 72, { def: 180 }, '🥨']],
    ['uk', ['fog', 'ロンドン霧ビーム', 'int', 'far', 18, 34, 84, '🌧️'], ['navy', '大艦隊砲撃', 'pow', 'far', 36, 68, 64, { ski: 180 }, '🚢']],
    ['iberia', ['compass', '羅針盤フラッシュ', 'int', 'near', 18, 34, 84, '🧭'], ['galleon', '大航海キャノン', 'int', 'far', 34, 66, 66, { spd: 180 }, '⛵']],
    ['russia', ['matryoshka', 'マトリョーシカ連撃', 'pow', 'near', 20, 38, 80, '🪆'], ['winter', '冬将軍ブリザード', 'pow', 'far', 36, 68, 66, { lif: 360 }, '⛄', { gutsDown: 18 }]],
    ['usa', ['burger', 'ギガバーガー落とし', 'pow', 'close', 20, 40, 76, '🍔', { knockback: true }], ['freedom', 'フリーダムミサイル', 'pow', 'far', 38, 72, 62, { pow: 200 }, '🦅']],
    ['korea', ['kimchi', '激辛キムチブレス', 'int', 'near', 18, 35, 84, '🌶️'], ['kpop', 'K-POPウェーブ', 'int', 'mid', 32, 64, 72, { spd: 180 }, '🎤']],
    ['china', ['panda', 'パンダローリング', 'pow', 'near', 19, 36, 82, '🐼'], ['firework', '万里の花火砲', 'pow', 'far', 36, 68, 66, { lif: 360 }, '🎆']],
    ['rome_city', ['testudo', '亀甲陣アタック', 'pow', 'close', 19, 36, 82, '🛡️'], ['senate', '元老院の演説', 'int', 'mid', 32, 62, 74, { int: 180 }, '📜', { gutsDown: 18 }]],
    // E
    ['german_empire', ['reich', 'ライヒタングル圧迫', 'pow', 'close', 22, 44, 76, '📏', { knockback: true }], ['train', '鉄のシュネルトレイン', 'pow', 'mid', 38, 74, 64, { pow: 240 }, '🚂']],
    ['austria_hungary', ['eyepatch', '眼帯ダブルビーム', 'int', 'mid', 20, 40, 80, '👀'], ['dual', '双頭のワシ光線', 'int', 'far', 36, 72, 68, { int: 230 }, '👑']],
    ['napoleon', ['order', '皇帝の号令', 'int', 'mid', 20, 40, 82, '⚔️'], ['cannon', 'ナポレオン大砲', 'int', 'far', 38, 76, 62, { ski: 230 }, '💣', { knockback: true }]],
    ['spanish_empire', ['gold', '黄金エルドラド光', 'int', 'mid', 20, 40, 80, '🪙'], ['armada', '無敵艦隊ボレー', 'int', 'far', 38, 74, 64, { spd: 230 }, '⛵']],
    ['shogunate', ['katana', 'サムライ一閃', 'int', 'close', 22, 44, 80, '⚔️'], ['sakura', '桜吹雪の舞', 'int', 'far', 36, 72, 70, { int: 230 }, '🌸']],
    ['canada', ['maple', 'メープルシロップ罠', 'pow', 'near', 20, 38, 84, '🍁', { gutsDown: 16 }], ['hockey', 'ホッケーシュート', 'pow', 'mid', 34, 70, 70, { lif: 420 }, '🏒']],
    ['brazil', ['samba', 'カーニバルサンバ', 'int', 'near', 20, 40, 82, '🎉'], ['bicycle', 'オーバーヘッド弾', 'int', 'mid', 36, 74, 66, { spd: 230 }, '⚽', { knockback: true }]],
    ['switzerland', ['fondue', 'チーズフォンデュ砲', 'pow', 'mid', 20, 40, 82, '🧀'], ['neutral', '永世中立バリア弾', 'pow', 'far', 36, 70, 72, { def: 240 }, '🏦']],
    // D
    ['british_empire', ['monocle', 'モノクル帝国砲', 'int', 'mid', 24, 48, 78, '🎩'], ['sunbeam', '太陽の沈まぬ光線', 'int', 'far', 40, 82, 64, { int: 280 }, '☀️']],
    ['ussr', ['siberia', 'シベリア大寒波', 'pow', 'far', 24, 46, 78, '❄️', { gutsDown: 18 }], ['sputnik', 'スプートニク落とし', 'pow', 'far', 42, 86, 58, { pow: 300 }, '🛰️', { knockback: true }]],
    ['hre', ['crown', '皇帝クラウンプレス', 'pow', 'close', 24, 48, 76, '👑'], ['states300', '300領邦メテオ', 'int', 'far', 42, 84, 60, { int: 280 }, '🧩']],
    ['roman_empire', ['colosseum', 'コロッセオ大車輪', 'pow', 'close', 24, 50, 76, '🏟️', { knockback: true }], ['allroads', 'すべての道レーザー', 'pow', 'far', 40, 82, 64, { pow: 280 }, '🏛️']],
    ['mongol', ['cavalry', '騎馬軍団ラッシュ', 'int', 'mid', 24, 48, 80, '🐎', { knockback: true }], ['arrows', '草原の矢の雨', 'int', 'far', 40, 82, 66, { spd: 290 }, '🏹']],
    ['ming', ['stamp', '天下統一スタンプ', 'pow', 'close', 24, 50, 74, '🏯'], ['dragon', '黄金の龍ブレス', 'pow', 'far', 42, 86, 62, { lif: 520 }, '🐉']],
    // C
    ['eu', ['euro', 'ユーロコインシャワー', 'int', 'mid', 26, 54, 78, '💶'], ['stars12', '12星リング波', 'int', 'far', 42, 88, 66, { int: 320 }, '⭐']],
    ['nato', ['aegis', 'イージス鉄壁アタック', 'pow', 'close', 26, 54, 78, '🛡️'], ['radar', '衛星ロックオン砲', 'pow', 'far', 42, 86, 70, { def: 320 }, '📡']],
    ['brics', ['growth', '新興パワーチャージ', 'pow', 'mid', 26, 54, 76, '📈'], ['chorus', '五カ国コーラス波', 'pow', 'far', 42, 88, 64, { lif: 580 }, '🌐']],
    ['asean', ['noodle', '激ウマ麺トルネード', 'int', 'near', 25, 52, 80, '🍜'], ['thunder', '豊穣サンダー', 'int', 'far', 42, 88, 66, { int: 320 }, '🌾']],
    ['byzantine', ['wall', '鉄壁の城壁プレス', 'int', 'close', 26, 54, 76, '🧱'], ['greekfire', 'ギリシャの火', 'int', 'mid', 42, 90, 64, { int: 330 }, '🔥']],
    // B
    ['eurasia', ['quake', '大陸プレート激震', 'pow', 'close', 28, 60, 74, '🌏', { knockback: true }], ['transsib', 'シベリア横断キャノン', 'pow', 'far', 46, 96, 58, { pow: 380 }, '🚆']],
    ['pan_europe', ['ode', '第九シンフォニー砲', 'int', 'mid', 28, 58, 78, '🎼'], ['unify', '欧州統一フラッシュ', 'int', 'far', 46, 96, 64, { int: 380 }, '👑']],
    ['pacific', ['surf', 'ビッグウェーブ突進', 'int', 'mid', 28, 58, 78, '🏄'], ['tsunami', 'パシフィック大津波', 'int', 'far', 46, 96, 62, { spd: 380 }, '🌊', { knockback: true }]],
    // A
    ['un', ['dove', 'へいわのハト大群', 'int', 'far', 30, 62, 80, '🕊️', { gutsDown: 22 }], ['council', '安全保障バリア砲', 'int', 'mid', 48, 102, 66, { int: 420 }, '🌐']],
    ['world_empire', ['magma', '超大陸マグマ弾', 'pow', 'far', 30, 64, 74, '🌋'], ['pangaea', 'パンゲア大地震', 'pow', 'close', 48, 106, 60, { lif: 720 }, '🦖', { knockback: true }]],
    ['nasa_poland', ['sat', '人工衛星レーザー', 'int', 'far', 30, 64, 78, '🛰️'], ['launch', 'ロケット打ち上げ', 'int', 'far', 48, 106, 60, { int: 420 }, '🚀', { knockback: true }]],
    // S
    ['earthball', ['gravity', 'グラビティプレス', 'pow', 'close', 32, 70, 74, '🌍', { knockback: true }], ['nova', 'プラネットノヴァ', 'pow', 'far', 52, 118, 60, { lif: 800 }, '☄️']],
    ['space_poland', ['spaceplunger', '銀河スッポンダイブ', 'int', 'mid', 32, 72, 76, '🪠', { knockback: true }], ['intospace', 'キャン・イントゥ・スペース！', 'int', 'far', 54, 125, 62, { int: 480 }, '🌌']],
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


  // 各キャラ追加4種固有技: [命中技(acc), 大ダメージ技(dmg), クリティカル技(crit), 超必殺技(ult)]
  const EXTRA_4 = {"poland": [["🎯", "スッポン連打", "near"], ["💥", "配管工スマッシュ", "close"], ["⚡", "ワルシャワの一突き", "close"], ["🌠", "夢の宇宙ロケット砲", "far"]], "lithuania": [["🎯", "3ポイントシュート", "far"], ["💥", "バルト巨岩落とし", "mid"], ["⚡", "ヴィリニュス閃光", "near"], ["🌠", "大公国グランドスラム", "far"]], "prussia": [["🎯", "規律の斉射", "mid"], ["💥", "鉄十字クラッシュ", "close"], ["⚡", "プロイセン急所突き", "close"], ["🌠", "鉄血ビスマルク砲", "far"]], "austria": [["🎯", "ワルツの連打", "near"], ["💥", "グランドピアノ落とし", "mid"], ["⚡", "指揮棒クリティカル", "close"], ["🌠", "ハプスブルク交響曲", "far"]], "england": [["🎯", "ティーカップ連投", "mid"], ["💥", "ビッグベン落とし", "close"], ["⚡", "ロイヤルフェンシング", "near"], ["🌠", "大英王冠フィナーレ", "far"]], "scotland": [["🎯", "タータン連撃", "near"], ["💥", "ハイランド大丸太", "close"], ["⚡", "クレイモア一閃", "close"], ["🌠", "ネッシー大出現プレス", "mid"]], "france": [["🎯", "マカロン連射", "mid"], ["💥", "エッフェル塔落とし", "close"], ["⚡", "フェンシング急所突き", "near"], ["🌠", "トリコロール革命砲", "far"]], "spain": [["🎯", "カスタネット連打", "near"], ["💥", "サグラダ大聖堂落とし", "mid"], ["⚡", "マタドール一閃", "close"], ["🌠", "情熱の太陽フィエスタ", "far"]], "italy": [["🎯", "エスプレッソ連射", "near"], ["💥", "ピサの斜塔倒し", "close"], ["⚡", "ベネチア仮面の閃き", "mid"], ["🌠", "ルネサンス大爆発", "far"]], "japan": [["🎯", "スシ手裏剣", "mid"], ["💥", "富士山インパクト", "close"], ["⚡", "居合抜き・極", "close"], ["🌠", "ギガメカ・サンライズ", "far"]], "muscovy": [["🎯", "つらら連射", "mid"], ["💥", "クレムリン大鐘落とし", "close"], ["⚡", "白熊クロー一閃", "close"], ["🌠", "極寒ツァーリ大吹雪", "far"]], "usa13": [["🎯", "独立宣言連打", "near"], ["💥", "開拓大砲スマッシュ", "mid"], ["⚡", "ミニットマン狙撃", "far"], ["🌠", "リバティ建国キャノン", "far"]], "plc": [["🎯", "羽根槍連撃", "near"], ["💥", "コモンウェルス大突撃", "mid"], ["⚡", "ウィングランス急所", "close"], ["🌠", "最強フサリア大進撃", "mid"]], "germany": [["🎯", "精密ボルト連射", "mid"], ["💥", "アウトバーン激突", "mid"], ["⚡", "マイスター精密突き", "close"], ["🌠", "ゲルマン超工学キャノン", "far"]], "uk": [["🎯", "アフタヌーン連射", "mid"], ["💥", "ロンドンバス激突", "close"], ["⚡", "紳士モノクル狙撃", "far"], ["🌠", "ユニオンジャック大艦砲", "far"]], "iberia": [["🎯", "大航海コンパス弾", "near"], ["💥", "ガレオン船体当たり", "mid"], ["⚡", "探検家の急所突き", "close"], ["🌠", "新大陸発見大砲撃", "far"]], "russia": [["🎯", "雪玉マシンガン", "mid"], ["💥", "ツァーリ大鐘プレス", "close"], ["⚡", "シベリア氷柱突き", "near"], ["🌠", "大ロシア冬将軍ノヴァ", "far"]], "usa": [["🎯", "ポテトマシンガン", "mid"], ["💥", "自由の女神プレス", "close"], ["⚡", "イーグルスナイプ", "far"], ["🌠", "スターズ＆ストライプス砲", "far"]], "korea": [["🎯", "リズム連打ビート", "near"], ["💥", "メガホン大音波", "mid"], ["⚡", "テコンドー急所蹴り", "close"], ["🌠", "ワールドツアー大熱狂波", "far"]], "china": [["🎯", "ギョウザ連撃", "near"], ["💥", "万里の長城プレス", "close"], ["⚡", "カンフー急所突き", "close"], ["🌠", "真・九龍皇帝波", "far"]], "rome_city": [["🎯", "グラディウス連斬", "close"], ["💥", "ローマ戦車アタック", "mid"], ["⚡", "百人隊長の一突き", "close"], ["🌠", "SPQR大軍団突撃", "mid"]], "german_empire": [["🎯", "ピッケル連突き", "close"], ["💥", "超巨大列車クラッシュ", "mid"], ["⚡", "ライヒ精密ロックオン", "far"], ["🌠", "アンシュルス超圧迫", "close"]], "austria_hungary": [["🎯", "二重帝国連射", "mid"], ["💥", "ドナウ大洪水波", "far"], ["⚡", "眼帯ツインスナイプ", "far"], ["🌠", "ウィーン大帝国フィナーレ", "far"]], "napoleon": [["🎯", "皇帝騎兵連撃", "near"], ["💥", "凱旋門大プレス", "close"], ["⚡", "アウステルリッツ閃", "mid"], ["🌠", "大陸軍グラン・キャノン", "far"]], "spanish_empire": [["🎯", "黄金コイン連射", "mid"], ["💥", "無敵艦隊大衝突", "mid"], ["⚡", "コンキスタ一閃", "close"], ["🌠", "沈まぬ太陽エルドラド砲", "far"]], "shogunate": [["🎯", "手裏剣乱舞", "mid"], ["💥", "大名城落とし", "close"], ["⚡", "秘剣・つばめ返し", "close"], ["🌠", "天下無双・桜花爛漫斬", "mid"]], "canada": [["🎯", "パック連射シュート", "mid"], ["💥", "ナイアガラ大滝落とし", "far"], ["⚡", "ビーバー急所かじり", "close"], ["🌠", "グレート・メープルストーム", "far"]], "brazil": [["🎯", "ドリブル連撃", "near"], ["💥", "アマゾン大河プレス", "mid"], ["⚡", "バナナシュート狙撃", "far"], ["🌠", "リオ・カーニバル大爆発", "far"]], "switzerland": [["🎯", "精密時計針連射", "mid"], ["💥", "アルプス大雪崩", "far"], ["⚡", "スイスアーミー一閃", "close"], ["🌠", "アルペン完全要塞砲", "far"]], "british_empire": [["🎯", "紅茶ミスト連射", "mid"], ["💥", "七つの海大砲撃", "far"], ["⚡", "ロイヤルネイビー狙撃", "far"], ["🌠", "パクス・ブリタニカ光線", "far"]], "ussr": [["🎯", "赤い星連射", "mid"], ["💥", "赤の広場大行進", "close"], ["⚡", "コサック急所蹴り", "near"], ["🌠", "超巨大スプートニク落下", "far"]], "hre": [["🎯", "領邦ミニ弾連射", "mid"], ["💥", "帝国選帝侯プレス", "close"], ["⚡", "双頭ワシ急所突き", "near"], ["🌠", "神聖ローマ300連発砲", "far"]], "roman_empire": [["🎯", "ピルム投槍連射", "mid"], ["💥", "パンテオン大落下", "close"], ["⚡", "皇帝シーザーの一閃", "close"], ["🌠", "パクス・ロマーナ大号令", "far"]], "mongol": [["🎯", "速射騎馬アロー", "far"], ["💥", "大草原大蹂躙", "mid"], ["⚡", "チンギス急所射抜き", "far"], ["🌠", "ユーラシア大帝国ラッシュ", "mid"]], "ming": [["🎯", "大艦隊連射砲", "mid"], ["💥", "紫禁城大スタンプ", "close"], ["⚡", "青龍刀一閃", "close"], ["🌠", "真・天子大中華ドラゴン", "far"]], "eu": [["🎯", "12スター連射", "mid"], ["💥", "ブリュッセル議決砲", "far"], ["⚡", "ユーロ急所フラッシュ", "near"], ["🌠", "ヨーロピアン・ユニティ砲", "far"]], "nato": [["🎯", "防衛ミサイル連射", "mid"], ["💥", "集団防衛メガプレス", "close"], ["⚡", "ピンポイント衛星狙撃", "far"], ["🌠", "イージス・アルティメット砲", "far"]], "brics": [["🎯", "5カ国リレー連撃", "near"], ["💥", "巨大市場メガクラッシュ", "mid"], ["⚡", "新興パワー急所突き", "close"], ["🌠", "グローバルサウス大爆発", "far"]], "asean": [["🎯", "スパイス連射", "near"], ["💥", "モンスーン大豪雨", "far"], ["⚡", "バンブー急所突き", "close"], ["🌠", "アジアンドリーム大雷撃", "far"]], "byzantine": [["🎯", "モザイク光弾連射", "mid"], ["💥", "ハギアソフィア落とし", "close"], ["⚡", "ビザンツ精密射撃", "far"], ["🌠", "千年帝国ギリシャ大炎上", "far"]], "eurasia": [["🎯", "ステップ連撃", "near"], ["💥", "超大陸ハンマー", "close"], ["⚡", "ウラル山脈一閃", "close"], ["🌠", "ユーラシア超プレート崩壊", "far"]], "pan_europe": [["🎯", "カルテット音波連射", "mid"], ["💥", "欧州大聖堂プレス", "close"], ["⚡", "黄金コンチェルト閃", "near"], ["🌠", "グランド・ヨーロッパ交響砲", "far"]], "pacific": [["🎯", "サーフ連撃", "near"], ["💥", "マリアナ海溝プレス", "close"], ["⚡", "環太平洋ライフル波", "far"], ["🌠", "パシフィック超巨大津波", "far"]], "un": [["🎯", "ハトフェザー連射", "mid"], ["💥", "国際会議ハンマー", "close"], ["⚡", "ブルーヘルメット閃", "near"], ["🌠", "ワールドピース・オーロラ砲", "far"]], "world_empire": [["🎯", "化石メテオ連射", "mid"], ["💥", "超大陸クラッシュ", "close"], ["⚡", "ティラノ急所噛み", "close"], ["🌠", "パンゲア創世大噴火", "far"]], "nasa_poland": [["🎯", "ミニ衛星連射", "mid"], ["💥", "ブースター大激突", "mid"], ["⚡", "軌道ピンポイント砲", "far"], ["🌠", "アポロ・ポーランド発射！", "far"]], "earthball": [["🎯", "衛星ムーン連撃", "mid"], ["💥", "マントル大激震", "close"], ["⚡", "地軸クリティカル閃", "near"], ["🌠", "ガイア・プラネットブレイク", "far"]], "space_poland": [["🎯", "スターダスト連射", "mid"], ["💥", "サターンリング砲", "far"], ["⚡", "光速スッポン閃", "near"], ["🌠", "ビッグバン・イントゥ・スペース！", "far"]]};
  const CHAR_META = {"poland": [0, "bal"], "lithuania": [0, "int"], "prussia": [0, "pow"], "austria": [0, "int"], "england": [0, "int"], "scotland": [0, "pow"], "france": [0, "int"], "spain": [0, "int"], "italy": [0, "int"], "japan": [0, "int"], "muscovy": [0, "pow"], "usa13": [0, "pow"], "plc": [1, "bal"], "germany": [1, "pow"], "uk": [1, "bal"], "iberia": [1, "int"], "russia": [1, "pow"], "usa": [1, "pow"], "korea": [1, "int"], "china": [1, "pow"], "rome_city": [1, "bal"], "german_empire": [2, "pow"], "austria_hungary": [2, "int"], "napoleon": [2, "int"], "spanish_empire": [2, "int"], "shogunate": [2, "int"], "canada": [2, "pow"], "brazil": [2, "int"], "switzerland": [2, "pow"], "british_empire": [3, "int"], "ussr": [3, "pow"], "hre": [3, "bal"], "roman_empire": [3, "pow"], "mongol": [3, "int"], "ming": [3, "pow"], "eu": [4, "bal"], "nato": [4, "pow"], "brics": [4, "pow"], "asean": [4, "int"], "byzantine": [4, "int"], "eurasia": [5, "pow"], "pan_europe": [5, "int"], "pacific": [5, "int"], "un": [6, "bal"], "world_empire": [6, "pow"], "nasa_poland": [6, "int"], "earthball": [7, "pow"], "space_poland": [7, "int"]};
  Object.entries(EXTRA_4).forEach(([cid, list]) => {
    const [rk, pref] = CHAR_META[cid] || [0, 'bal'];
    const tAcc  = pref === 'bal' ? 'pow' : pref;
    const tDmg  = pref === 'bal' ? 'pow' : pref;
    const tCrit = pref === 'bal' ? 'int' : pref;
    const tUlt  = pref === 'bal' ? 'int' : pref;
    const specs = [
      { suf: 'acc',  role: 'acc',  type: tAcc,  guts: 16 + rk,     power: 30 + rk * 4,  acc: 92, crit: 10, req: { [tAcc]: 110 + rk * 26 } },
      { suf: 'dmg',  role: 'dmg',  type: tDmg,  guts: 34 + rk * 2, power: 68 + rk * 7,  acc: 62, crit: 8,  req: { [tDmg]: 190 + rk * 40 } },
      { suf: 'crit', role: 'crit', type: tCrit, guts: 26 + rk,     power: 46 + rk * 6,  acc: 74, crit: 35, req: { [tCrit]: 150 + rk * 32, ski: 100 + rk * 22 } },
      { suf: 'ult',  role: 'ult',  type: tUlt,  guts: 58 + rk * 2, power: 108 + rk * 10, acc: 56, crit: 18, req: { [tUlt]: 300 + rk * 52, ski: 150 + rk * 28 }, knockback: true },
    ];
    specs.forEach((sp, i) => {
      const [fx, nm, rng] = list[i];
      const id = `u_${cid}_${sp.suf}`;
      UNIQUE_SKILLS.push(S(id, `${fx} ${nm}`, sp.type, rng, sp.guts, sp.power, sp.acc, sp.req, {
        owner: cid, fx, role: sp.role, crit: sp.crit, ...(sp.knockback ? { knockback: true } : {}),
      }));
    });
  });


  // レジェンドボス専用技（モストボール / ポリトカボール）
  const BOSS_SKILLS = [
    S('b_most_roar', '🦁 黄金の咆哮', 'pow', 'mid', 24, 62, 86, {}, { owner: 'legend_most', fx: '🦁', crit: 15 }),
    S('b_most_smash', '👑 レジェンドスマッシュ', 'pow', 'close', 38, 105, 72, {}, { owner: 'legend_most', fx: '👑', knockback: true, crit: 20 }),
    S('b_most_meteor', '☄️ 王者のメテオ', 'pow', 'far', 58, 155, 62, {}, { owner: 'legend_most', fx: '☄️', knockback: true, crit: 22 }),
    S('b_pori_feather', '🪶 疾風フェザー', 'int', 'near', 18, 55, 92, {}, { owner: 'legend_poritoka', fx: '🪶', crit: 18 }),
    S('b_pori_thunder', '⚡ 蒼天サンダー', 'int', 'mid', 32, 92, 80, {}, { owner: 'legend_poritoka', fx: '⚡', crit: 35 }),
    S('b_pori_nova', '🌟 スターライトノヴァ', 'int', 'far', 58, 155, 66, {}, { owner: 'legend_poritoka', fx: '🌟', gutsDown: 22, crit: 20 }),
  ];
  const SKILLS = [...COMMON_SKILLS, ...UNIQUE_SKILLS, ...BOSS_SKILLS];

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
