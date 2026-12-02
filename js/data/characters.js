// ポーランドボールファーム: 全48体のキャラクター定義 (G〜Sランク)
(function (root) {
  const RANKS = ['G', 'F', 'E', 'D', 'C', 'B', 'A', 'S'];
  const RANK_COLORS = { G: '#9aa3b2', F: '#4cc86b', E: '#3aa0ff', D: '#a05cff', C: '#ff9f2e', B: '#ff4d4d', A: '#ffc928', S: '#ff4fd8' };
  const STAT_KEYS = ['lif', 'pow', 'int', 'ski', 'spd', 'def'];
  const STAT_NAMES = { lif: 'ライフ', pow: 'ちから', int: 'かしこさ', ski: 'めいちゅう', spd: 'かいひ', def: 'じょうぶさ' };

  // ランクごとの初期ステータス基準値 / 寿命(週) / 成長適性
  const RANK_BASE = { G: 30, F: 45, E: 65, D: 85, C: 110, B: 140, A: 175, S: 220 };
  const RANK_LIFESPAN = { G: 120, F: 124, E: 130, D: 136, C: 142, B: 148, A: 154, S: 160 };
  const GROWTH_TYPES = {
    early:   { id: 'early',   name: '早熟', peak: 0.30, sigma: 0.22 },
    normal:  { id: 'normal',  name: '普通', peak: 0.50, sigma: 0.24 },
    sustain: { id: 'sustain', name: '持続', peak: 0.56, sigma: 0.30 },
    late:    { id: 'late',    name: '晩成', peak: 0.72, sigma: 0.22 },
  };
  // キャラごとの成長タイプ（未指定はランクに応じた既定値）
  const CHAR_GROWTH_TYPE = {
    poland: 'normal', lithuania: 'early', prussia: 'early', austria: 'normal',
    england: 'sustain', scotland: 'early', france: 'normal', spain: 'early',
    italy: 'early', japan: 'sustain', muscovy: 'late', usa13: 'late',
    plc: 'normal', germany: 'sustain', uk: 'sustain', iberia: 'early',
    russia: 'late', usa: 'normal', korea: 'early', china: 'late', rome_city: 'normal',
    german_empire: 'sustain', austria_hungary: 'normal', napoleon: 'early',
    spanish_empire: 'early', shogunate: 'early', canada: 'sustain', brazil: 'normal', switzerland: 'sustain',
    british_empire: 'sustain', ussr: 'late', hre: 'late', roman_empire: 'sustain', mongol: 'early', ming: 'late',
    eu: 'sustain', nato: 'sustain', brics: 'late', asean: 'normal', byzantine: 'late',
    eurasia: 'late', pan_europe: 'sustain', pacific: 'normal',
    un: 'sustain', world_empire: 'late', nasa_poland: 'late',
    earthball: 'late', space_poland: 'late',
  };
  // キャラごとのガッツ回復スピード (1秒あたりの回復量: 2.4〜5.2、鍛えられない固有値)
  const CHAR_GUTS_SPEED = {
    poland: 3.8, lithuania: 3.6, prussia: 4.1, austria: 3.9,
    england: 3.5, scotland: 3.2, france: 4.0, spain: 4.3,
    italy: 4.5, japan: 4.6, muscovy: 2.8, usa13: 3.7,
    plc: 3.9, germany: 3.4, uk: 3.6, iberia: 4.4,
    russia: 2.7, usa: 4.0, korea: 4.7, china: 2.9, rome_city: 3.7,
    german_empire: 3.5, austria_hungary: 3.6, napoleon: 4.5,
    spanish_empire: 4.2, shogunate: 4.6, canada: 3.3, brazil: 4.8, switzerland: 3.1,
    british_empire: 3.8, ussr: 2.9, hre: 3.3, roman_empire: 3.9, mongol: 4.9, ming: 3.0,
    eu: 3.9, nato: 3.7, brics: 3.2, asean: 4.5, byzantine: 3.8,
    eurasia: 3.1, pan_europe: 4.0, pacific: 4.6,
    un: 4.2, world_empire: 3.3, nasa_poland: 4.8,
    earthball: 4.1, space_poland: 5.0,
  };
  function gutsLabel(sp) { return sp >= 4.4 ? 'とてもはやい' : sp >= 3.8 ? 'はやい' : sp >= 3.2 ? 'ふつう' : 'おそい'; }
  const RANK_GROWTH = { G: 'E', F: 'D', E: 'C', D: 'C', C: 'B', B: 'B', A: 'A', S: 'A' };

  // タイプ別ステータス倍率 [lif, pow, int, ski, spd, def]
  const PROFILES = {
    bal: [1.0, 1.0, 1.0, 1.0, 1.0, 1.0],
    pow: [1.1, 1.4, 0.7, 0.9, 0.9, 1.2],
    int: [0.9, 0.7, 1.4, 1.1, 1.0, 0.9],
    spd: [0.9, 0.9, 1.0, 1.1, 1.4, 0.8],
    def: [1.2, 1.0, 0.8, 0.8, 0.7, 1.5],
    ski: [0.9, 1.0, 1.1, 1.4, 1.1, 0.8],
    life: [1.5, 1.1, 0.8, 0.9, 0.8, 1.1],
    ai: [0.9, 0.8, 1.3, 1.2, 1.2, 0.8],
  };
  const PROFILE_NAMES = { bal: 'バランス型', pow: 'ちから型', int: 'かしこさ型', spd: 'かいひ型', def: 'じょうぶ型', ski: 'めいちゅう型', life: 'ライフ型', ai: 'かしこ・回避型' };

  // [id, 名前, ランク, タイプ, 国旗仕様, ひとこと]
  // 国旗仕様: t=h|v|cross|x|union|disc|diamond|plain, c=色配列, w=重み, em=中央絵文字, tx=中央文字, acc=頭の飾り絵文字, ring=星の輪, canton=左上の青
  const RAW = [
    // ---- G ----
    ['poland', 'ポーランド', 'G', 'bal', { t: 'h', c: ['#ffffff', '#dc143c'] }, 'ぜんぶのはじまり。バランスのよい主役ボール。'],
    ['lithuania', 'リトアニア', 'G', 'ski', { t: 'h', c: ['#fdb913', '#006a44', '#c1272d'] }, 'ポーランドのなかよし。ねらいがせいかく。'],
    ['prussia', 'プロイセン', 'G', 'pow', { t: 'h', c: ['#111111', '#ffffff'], acc: '🪖' }, 'つよくてがんじょうな軍人ボール。'],
    ['austria', 'オーストリア', 'G', 'ai', { t: 'h', c: ['#ed2939', '#ffffff', '#ed2939'], acc: '🎻' }, 'おんがくがとくい。ひらりとかわす。'],
    ['england', 'イングランド', 'G', 'ski', { t: 'cross', c: ['#ffffff', '#ce1124'], acc: '🎩' }, 'しんしボール。じっくりねらう。'],
    ['scotland', 'スコットランド', 'G', 'life', { t: 'x', c: ['#0065bd', '#ffffff'] }, 'タフでげんき。ライフがおおい。'],
    ['france', 'フランス', 'G', 'int', { t: 'v', c: ['#0055a4', '#ffffff', '#ef4135'], acc: '🥖' }, 'おしゃれでかしこい。'],
    ['spain', 'スペイン', 'G', 'spd', { t: 'h', c: ['#aa151b', '#f1bf00', '#aa151b'], w: [1, 2, 1] }, 'ひらひらかわすのがうまい。'],
    ['italy', 'イタリア', 'G', 'ai', { t: 'v', c: ['#009246', '#ffffff', '#ce2b37'], acc: '🍕' }, 'ピザがすき。すばやくてかしこい。'],
    ['japan', '日本', 'G', 'ai', { t: 'disc', c: ['#ffffff', '#bc002d'], acc: '🌸' }, 'ぎじゅつりょくの高いボール。'],
    ['muscovy', 'モスクワ大公国', 'G', 'def', { t: 'h', c: ['#8b1a1a', '#d4af37'] }, 'さむさにつよい。とてもがんじょう。'],
    ['usa13', '13植民地', 'G', 'pow', { t: 'h', c: ['#b22234', '#ffffff', '#b22234', '#ffffff', '#b22234', '#ffffff', '#b22234'], canton: '#3c3b6e' }, 'これからぐんぐんそだつ！'],
    // ---- F ----
    ['plc', 'ポーランド・リトアニア共和国', 'F', 'bal', { t: 'v', c: ['#ffffff', '#dc143c', '#fdb913'], em: '🦅' }, '二つのくにが一つになった！'],
    ['germany', 'ドイツ', 'F', 'def', { t: 'h', c: ['#111111', '#dd0000', '#ffce00'] }, 'まじめでがんじょう。'],
    ['uk', 'イギリス', 'F', 'bal', { t: 'union', c: ['#012169', '#ffffff', '#c8102e'] }, 'いくつものくにの連合ボール。'],
    ['iberia', 'イベリア連合', 'F', 'spd', { t: 'h', c: ['#aa151b', '#f1bf00', '#006600'], em: '⛵' }, 'うみをこえるぼうけんしゃ。'],
    ['russia', 'ロシア', 'F', 'life', { t: 'h', c: ['#ffffff', '#0039a6', '#d52b1e'] }, 'おおきくてタフ！'],
    ['usa', 'アメリカ', 'F', 'pow', { t: 'h', c: ['#b22234', '#ffffff', '#b22234', '#ffffff', '#b22234', '#ffffff', '#b22234'], canton: '#3c3b6e', acc: '🍔' }, 'パワフルなひーろー。'],
    ['korea', '韓国', 'F', 'spd', { t: 'disc', c: ['#ffffff', '#cd2e3a'], em: '☯️' }, 'ダンスがとくい。すばしっこい。'],
    ['china', '中国', 'F', 'life', { t: 'plain', c: ['#de2910'], em: '⭐', acc: '🐼' }, 'とっても大きなボール。'],
    ['rome_city', 'ローマ共和国', 'F', 'bal', { t: 'plain', c: ['#8b0000'], tx: 'SPQR', acc: '🏛️' }, 'ローマ帝国のご先祖さま。'],
    // ---- E ----
    ['german_empire', 'ドイツ帝国', 'E', 'pow', { t: 'h', c: ['#111111', '#ffffff', '#dd0000'], acc: '🪖' }, 'つよいパワーのほこり高き帝国。'],
    ['austria_hungary', 'オーストリア＝ハンガリー帝国', 'E', 'int', { t: 'h', c: ['#ed2939', '#ffffff', '#477050'], acc: '👑' }, 'ふたつの国のちえをあわせもつ。'],
    ['napoleon', 'フランス第一帝政', 'E', 'ski', { t: 'v', c: ['#0055a4', '#ffffff', '#ef4135'], acc: '🎩' }, 'ナポレオンが大かつやく！'],
    ['spanish_empire', 'スペイン帝国', 'E', 'spd', { t: 'cross', c: ['#ffffff', '#c8102e'], acc: '👑' }, '太陽のしずまない帝国。'],
    ['shogunate', '大日本帝国', 'E', 'ai', { t: 'disc', c: ['#ffffff', '#bc002d'], acc: '⚔️' }, 'サムライのこころをもつ。'],
    ['canada', 'カナダ', 'E', 'life', { t: 'v', c: ['#ff0000', '#ffffff', '#ff0000'], w: [1, 2, 1], em: '🍁' }, 'やさしくてライフがおおい。'],
    ['brazil', 'ブラジル', 'E', 'spd', { t: 'diamond', c: ['#009c3b', '#ffdf00', '#002776'], acc: '⚽' }, 'サッカーがじょうず！'],
    ['switzerland', 'スイス', 'E', 'def', { t: 'cross', c: ['#da291c', '#ffffff'], acc: '🧀' }, 'まもりはてっぺき！'],
    // ---- D ----
    ['british_empire', '大英帝国', 'D', 'int', { t: 'union', c: ['#012169', '#ffffff', '#c8102e'], acc: '👑' }, 'せかいじゅうに仲間がいる。'],
    ['ussr', 'ソビエト連邦', 'D', 'pow', { t: 'plain', c: ['#cc0000'], em: '☭', acc: '🪖' }, 'ものすごいパワー！'],
    ['hre', '神聖ローマ帝国', 'D', 'bal', { t: 'h', c: ['#111111', '#fcd116'], em: '🦅', acc: '👑' }, 'ふるくてえらい帝国。'],
    ['roman_empire', 'ローマ帝国', 'D', 'pow', { t: 'plain', c: ['#7b1113'], em: '🦅', acc: '🏛️' }, 'すべての道はローマにつづく。'],
    ['mongol', 'モンゴル帝国', 'D', 'spd', { t: 'v', c: ['#c4272f', '#015197', '#c4272f'], em: '🐎' }, 'ユーラシアをかけぬける！'],
    ['ming', '大中華帝国', 'D', 'life', { t: 'plain', c: ['#de2910'], em: '🐉', acc: '👑' }, 'りゅうのちからをもつ。'],
    // ---- C ----
    ['eu', 'EU（欧州連合）', 'C', 'bal', { t: 'plain', c: ['#003399'], ring: 12 }, 'みんなで手をつなぐボール。'],
    ['nato', 'NATOボール', 'C', 'def', { t: 'plain', c: ['#003c7e'], em: '🧭', acc: '🛡️' }, 'みんなでまもる！'],
    ['brics', 'BRICS連合', 'C', 'life', { t: 'h', c: ['#009739', '#fedd00', '#da291c', '#002776', '#ffffff'] }, 'あたらしい力のなかま。'],
    ['asean', 'アジア連合', 'C', 'ai', { t: 'disc', c: ['#1e3a8a', '#ef4444'], em: '🌾' }, 'アジアのなかまがむすばれた。'],
    ['byzantine', '東ローマ帝国', 'C', 'int', { t: 'cross', c: ['#5b2a86', '#f2c200'], acc: '👑' }, '千年のちえをもつ。'],
    // ---- B ----
    ['eurasia', 'ユーラシア帝国', 'B', 'pow', { t: 'h', c: ['#cc0000', '#ffffff', '#0039a6'], em: '🌏', acc: '👑' }, '大陸ぜんぶをささえる巨大ボール。'],
    ['pan_europe', '大ヨーロッパ連邦', 'B', 'int', { t: 'plain', c: ['#003399'], ring: 12, acc: '👑' }, 'ヨーロッパがひとつに。'],
    ['pacific', '環太平洋連合', 'B', 'spd', { t: 'plain', c: ['#0b5394'], em: '🌊', acc: '🏄' }, '太平洋をおさえる海のボール。'],
    // ---- A ----
    ['un', '国連（UNボール）', 'A', 'bal', { t: 'plain', c: ['#4b92db'], em: '🌐', acc: '🕊️' }, 'せかいをへいわにみちびく。'],
    ['world_empire', 'パンゲア帝国', 'A', 'life', { t: 'plain', c: ['#1a237e'], em: '🌍', acc: '👑' }, 'ひとつだった大陸のちから！'],
    ['nasa_poland', '宇宙開発ポーランド', 'A', 'ai', { t: 'h', c: ['#ffffff', '#dc143c'], em: '🚀', acc: '🧑‍🚀' }, 'ポーランドが宇宙へとびだした！'],
    // ---- S ----
    ['earthball', '地球ボール', 'S', 'life', { t: 'plain', c: ['#1e6fd9'], em: '🌍', acc: '✨' }, 'ちきゅうそのもの。さいきょうクラスのたいりょく！'],
    ['space_poland', '宇宙ポーランド', 'S', 'ai', { t: 'h', c: ['#ffffff', '#dc143c'], em: '⭐', acc: '🚀' }, 'Poland can into space!! さいごのゴール！'],
  ];

  const STAT_GROWTH_GRADES = ['A', 'B', 'C', 'D', 'E', 'F'];
  const STAT_GROWTH_MULT = { A: 1.45, B: 1.25, C: 1.05, D: 0.88, E: 0.72, F: 0.58 };
  const STAT_GROWTH_COLOR = { A: '#e6396b', B: '#f08214', C: '#2aa34a', D: '#2c82e0', E: '#7a5af8', F: '#8690a0' };
  const STAT_GROWTH_DESC = { A: '超あがりやすい', B: 'あがりやすい', C: 'ふつう', D: 'すこしあがりにくい', E: 'あがりにくい', F: '超あがりにくい' };
  function calcStatGrowth(rankIdx, profile) {
    const mult = PROFILES[profile]; const out = {};
    STAT_KEYS.forEach((k, i) => {
      const score = mult[i] * 2.2 + rankIdx * 0.24;
      out[k] = score >= 3.65 ? 'A' : score >= 3.05 ? 'B' : score >= 2.50 ? 'C' : score >= 2.05 ? 'D' : score >= 1.72 ? 'E' : 'F';
    });
    return out;
  }
  function calcBaseStats(rank, profile) {
    const base = RANK_BASE[rank];
    const mult = PROFILES[profile];
    const out = {};
    STAT_KEYS.forEach((k, i) => { out[k] = Math.round(base * mult[i]); });
    // ライフだけは大きめに
    out.lif = Math.min(3000, Math.round(out.lif * 2 + 50));
    return out;
  }

  const CHARACTERS = RAW.map(([id, name, rank, profile, flag, desc]) => ({
    id, name, rank, profile, flag, desc,
    profileName: PROFILE_NAMES[profile],
    rankIndex: RANKS.indexOf(rank),
    base: calcBaseStats(rank, profile),
    growth: RANK_GROWTH[rank],
    statGrowth: calcStatGrowth(RANKS.indexOf(rank), profile),
    lifespan: RANK_LIFESPAN[rank],
    gutsSpeed: CHAR_GUTS_SPEED[id] || 3.6,
    gutsSpeedLabel: gutsLabel(CHAR_GUTS_SPEED[id] || 3.6),
    gutsRate: (CHAR_GUTS_SPEED[id] || 3.6) >= 4.1 ? 'fast' : (CHAR_GUTS_SPEED[id] || 3.6) >= 3.3 ? 'normal' : 'slow',
    growthType: CHAR_GROWTH_TYPE[id] || 'normal',
    growthTypeName: GROWTH_TYPES[CHAR_GROWTH_TYPE[id] || 'normal'].name,
    selectable: rank === 'G', // Gランクは最初から自由に選べる
  }));

  const BY_ID = {};
  CHARACTERS.forEach((c) => { BY_ID[c.id] = c; });


  // レジェンドカップ専用の伝説の王者2体（図鑑48体とは別枠）
  const LEGEND_BOSSES = [
    {
      id: 'legend_most', name: '伝説のモストボール', rank: 'S', profile: 'pow',
      flag: { t: 'h', c: ['#ffb703', '#d62828', '#ffb703'], em: '🦁', acc: '👑' },
      desc: 'レジェンドカップの伝説の王者。圧倒的なちからとタフさを誇る！',
      profileName: '伝説のちから型', rankIndex: 7,
      base: { lif: 2200, pow: 1750, int: 1100, ski: 1500, spd: 1200, def: 1650 },
      growth: 'A', statGrowth: { lif: 'A', pow: 'A', int: 'B', ski: 'A', spd: 'B', def: 'A' },
      lifespan: 160, gutsSpeed: 4.5, gutsSpeedLabel: 'とてもはやい', gutsRate: 'fast',
      growthType: 'late', growthTypeName: '晩成', selectable: false, isBoss: true,
    },
    {
      id: 'legend_poritoka', name: '伝説のポリトカボール', rank: 'S', profile: 'ai',
      flag: { t: 'h', c: ['#caf0f8', '#0077b6', '#90e0ef'], em: '🦅', acc: '⚡' },
      desc: 'レジェンドカップの伝説の神鳥。華麗な回避と超かしこさ技で圧倒する！',
      profileName: '伝説のかしこ・回避型', rankIndex: 7,
      base: { lif: 1900, pow: 1150, int: 1800, ski: 1650, spd: 1750, def: 1300 },
      growth: 'A', statGrowth: { lif: 'A', pow: 'B', int: 'A', ski: 'A', spd: 'A', def: 'B' },
      lifespan: 160, gutsSpeed: 5.2, gutsSpeedLabel: 'とてもはやい', gutsRate: 'fast',
      growthType: 'late', growthTypeName: '晩成', selectable: false, isBoss: true,
    },
  ];
  LEGEND_BOSSES.forEach((b) => { BY_ID[b.id] = b; });

  const api = { LEGEND_BOSSES, RANKS, RANK_COLORS, GROWTH_TYPES, STAT_GROWTH_GRADES, STAT_GROWTH_MULT, STAT_GROWTH_COLOR, STAT_GROWTH_DESC, STAT_KEYS, STAT_NAMES, PROFILES, PROFILE_NAMES, CHARACTERS, BY_ID, RANK_BASE, RANK_LIFESPAN };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PFChars = api;
})(typeof window !== 'undefined' ? window : globalThis);
