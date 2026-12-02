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
    sweden: 'normal',
    norway: 'sustain',
    finland: 'sustain',
    greece: 'normal',
    egypt: 'late',
    turkey: 'early',
    mexico: 'early',
    india: 'late',
    portugal: 'early',
    netherlands: 'normal',
    belgium: 'normal',
    ukraine: 'sustain',
    denmark: 'early',
    australia: 'normal',
    argentina: 'early',
    saudi: 'sustain',
    vietnam: 'early',
    thailand: 'normal',
    kalmar: 'sustain',
    ottoman: 'sustain',
    sparta: 'early',
    ancient_egypt: 'late',
    aztec: 'early',
    inca: 'sustain',
    mughal: 'late',
    viking: 'early',
    dutch_empire: 'normal',
    nepal: 'early',
    nordic: 'sustain',
    persia: 'sustain',
    macedon: 'early',
    carthage: 'sustain',
    maya: 'late',
    kazakh: 'sustain',
    israel: 'late',
    singapore: 'sustain',
    antarctica: 'late',
    arab_league: 'sustain',
    african_union: 'sustain',
    latam: 'normal',
    oceania: 'normal',
    silk_road: 'sustain',
    mediterranean: 'sustain',
    americas: 'sustain',
    orient: 'late',
    afro_eurasia: 'late',
    polar_union: 'late',
    moon_base: 'late',
    mars_colony: 'late',
    atlantis_king: 'late',
    solar_system: 'late',
    galaxy_ball: 'late',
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
    sweden: 3.9,
    norway: 3.6,
    finland: 3.7,
    greece: 3.8,
    egypt: 3.3,
    turkey: 4.1,
    mexico: 4.4,
    india: 4.2,
    portugal: 4.2,
    netherlands: 4.0,
    belgium: 3.9,
    ukraine: 3.8,
    denmark: 4.1,
    australia: 4.3,
    argentina: 4.6,
    saudi: 3.4,
    vietnam: 4.5,
    thailand: 4.2,
    kalmar: 4.0,
    ottoman: 3.8,
    sparta: 4.3,
    ancient_egypt: 3.7,
    aztec: 4.2,
    inca: 3.6,
    mughal: 3.9,
    viking: 4.5,
    dutch_empire: 4.1,
    nepal: 4.7,
    nordic: 4.1,
    persia: 4.0,
    macedon: 4.6,
    carthage: 3.8,
    maya: 4.1,
    kazakh: 3.7,
    israel: 4.4,
    singapore: 4.6,
    antarctica: 3.5,
    arab_league: 4.1,
    african_union: 4.0,
    latam: 4.7,
    oceania: 4.5,
    silk_road: 4.2,
    mediterranean: 4.1,
    americas: 4.3,
    orient: 4.2,
    afro_eurasia: 3.9,
    polar_union: 4.0,
    moon_base: 4.8,
    mars_colony: 4.6,
    atlantis_king: 4.7,
    solar_system: 4.9,
    galaxy_ball: 5.1,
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
    // ---- 追加52体 (合計100体!) ----
    ["sweden", "スウェーデン", "G", "bal", {"t": "cross", "c": ["#006aa7", "#fecc00"], "acc": "🛋️"}, "家具づくりがとくいな北欧ボール。"],
    ["norway", "ノルウェー", "G", "life", {"t": "cross", "c": ["#ba0c2f", "#00205b"], "acc": "🐟"}, "サーモンと海を愛するタフな北欧ボール。"],
    ["finland", "フィンランド", "G", "ski", {"t": "cross", "c": ["#ffffff", "#003580"], "acc": "🧖"}, "サウナでととのう超精密スナイパー。"],
    ["greece", "ギリシャ", "G", "int", {"t": "h", "c": ["#0d5eaf", "#ffffff", "#0d5eaf", "#ffffff", "#0d5eaf"], "canton": "#0d5eaf", "acc": "🏛️"}, "古代のちえと哲学をもつボール。"],
    ["egypt", "エジプト", "G", "def", {"t": "h", "c": ["#ce1126", "#ffffff", "#000000"], "em": "🦅", "acc": "🔺"}, "ピラミッドのようにどっしり頑丈。"],
    ["turkey", "トルコ", "G", "pow", {"t": "plain", "c": ["#e30a17"], "em": "🌙", "acc": "🥙"}, "アツアツのケバブパワーで攻める！"],
    ["mexico", "メキシコ", "G", "spd", {"t": "v", "c": ["#006847", "#ffffff", "#ce1126"], "em": "🦅", "acc": "🌮"}, "タコスを食べて陽気にステップ！"],
    ["india", "インド", "G", "ai", {"t": "h", "c": ["#ff9933", "#ffffff", "#138808"], "em": "☸️", "acc": "🍛"}, "スパイスとITの頭脳派ボール。"],
    ["portugal", "ポルトガル", "F", "spd", {"t": "v", "c": ["#006600", "#ff0000"], "w": [2, 3], "em": "🛡️", "acc": "⛵"}, "大航海時代をきりひらいた海の民。"],
    ["netherlands", "オランダ", "F", "int", {"t": "h", "c": ["#ae1c28", "#ffffff", "#21468b"], "acc": "🌷"}, "風車とチューリップの商売上手。"],
    ["belgium", "ベルギー", "F", "bal", {"t": "v", "c": ["#000000", "#fae042", "#ed2939"], "acc": "🧇"}, "ワッフルとチョコのヨーロッパ交差点。"],
    ["ukraine", "ウクライナ", "F", "life", {"t": "h", "c": ["#0057b7", "#ffd700"], "acc": "🌻"}, "ひまわり畑のようにたくましい！"],
    ["denmark", "デンマーク", "F", "ski", {"t": "cross", "c": ["#c60c30", "#ffffff"], "acc": "🧱"}, "ブロックを組み立てる名手ボール。"],
    ["australia", "オーストラリア", "F", "pow", {"t": "union", "c": ["#00008b", "#ffffff", "#ff0000"], "acc": "🦘"}, "カンガルーパンチが強烈！"],
    ["argentina", "アルゼンチン", "F", "spd", {"t": "h", "c": ["#74acdf", "#ffffff", "#74acdf"], "em": "☀️", "acc": "⚽"}, "華麗なドリブルで相手をほんろう！"],
    ["saudi", "サウジアラビア", "F", "def", {"t": "plain", "c": ["#006c35"], "em": "⚔️", "acc": "🛢️"}, "砂漠のオアシスを守る鉄壁ボール。"],
    ["vietnam", "ベトナム", "F", "spd", {"t": "plain", "c": ["#da251d"], "em": "⭐", "acc": "🍜"}, "すばしっこくてタフな東南アジアの星。"],
    ["thailand", "タイ", "F", "pow", {"t": "h", "c": ["#a51931", "#f4f5f8", "#2d2a4a", "#f4f5f8", "#a51931"], "acc": "🐘"}, "ムエタイの強烈キックがうなる！"],
    ["kalmar", "カルマル同盟", "E", "bal", {"t": "cross", "c": ["#ffcc00", "#d00c33"], "acc": "👑"}, "北欧三国がひとつになった同盟！"],
    ["ottoman", "オスマン帝国", "E", "pow", {"t": "plain", "c": ["#c8102e"], "em": "🌙", "acc": "👑"}, "巨大な大砲で時代を動かした大帝国。"],
    ["sparta", "スパルタ", "E", "pow", {"t": "plain", "c": ["#8b0000"], "tx": "Λ", "acc": "🛡️"}, "最強の戦士たち！ちからと気合い！"],
    ["ancient_egypt", "古代エジプト王国", "E", "int", {"t": "h", "c": ["#d4af37", "#1a237e", "#d4af37"], "em": "👁️", "acc": "🐍"}, "ファラオの神秘パワーが眠る。"],
    ["aztec", "アステカ帝国", "E", "pow", {"t": "h", "c": ["#006847", "#ffd700", "#ce1126"], "em": "☀️", "acc": "🪶"}, "太陽の神殿を守る勇猛な帝国。"],
    ["inca", "インカ帝国", "E", "def", {"t": "h", "c": ["#e53935", "#fb8c00", "#fdd835", "#43a047", "#1e88e5"], "em": "☀️", "acc": "🦙"}, "天空のアンデス山脈を支配した帝国。"],
    ["mughal", "ムガル帝国", "E", "int", {"t": "plain", "c": ["#006400"], "em": "🕌", "acc": "👑"}, "タージマハルの輝きをもつ大帝国。"],
    ["viking", "バイキング帝国", "E", "pow", {"t": "x", "c": ["#1d3557", "#e63946"], "acc": "🪓"}, "荒波をこえて突き進む海の戦士！"],
    ["dutch_empire", "オランダ海上帝国", "E", "ski", {"t": "h", "c": ["#ff6f00", "#ffffff", "#21468b"], "acc": "⛵"}, "世界中の海をかけめぐる貿易王。"],
    ["nepal", "ネパール", "E", "pow", {"t": "plain", "c": ["#dc143c"], "em": "🏔️", "acc": "🦖"}, "ヒマラヤの牙！ガオーッ！！"],
    ["nordic", "北欧連合", "D", "bal", {"t": "cross", "c": ["#005293", "#fecb00"], "acc": "❄️"}, "オーロラ輝く北国の最強タッグ。"],
    ["persia", "ペルシャ帝国", "D", "pow", {"t": "h", "c": ["#239f40", "#ffffff", "#da0000"], "em": "🦁", "acc": "👑"}, "古代オリエントに君臨した黄金帝国。"],
    ["macedon", "マケドニア帝国", "D", "ski", {"t": "plain", "c": ["#b71c1c"], "em": "☀️", "acc": "⚔️"}, "アレクサンドロス大王の電撃進軍！"],
    ["carthage", "カルタゴ", "D", "def", {"t": "plain", "c": ["#4a148c"], "em": "🐘", "acc": "⚓"}, "アルプスを越える戦象軍団！"],
    ["maya", "マヤ文明", "D", "int", {"t": "h", "c": ["#00897b", "#ffd54f", "#00695c"], "em": "🗿", "acc": "🌟"}, "星を読みとく超古代の天文学者。"],
    ["kazakh", "カザフブリック", "D", "def", {"t": "plain", "c": ["#00afca"], "em": "🦅", "acc": "🧱"}, "四角いレンガ型の人気キャラ！"],
    ["israel", "イスラエルキューブ", "D", "int", {"t": "h", "c": ["#ffffff", "#0038b8", "#ffffff"], "em": "✡️", "acc": "🧊"}, "超物理学をあやつるハイテク立方体！"],
    ["singapore", "トライガポール", "D", "ai", {"t": "h", "c": ["#ef3340", "#ffffff"], "em": "🌙", "acc": "🔺"}, "ピラミッド三角の超優等生ボール！"],
    ["antarctica", "南極ボール", "D", "def", {"t": "plain", "c": ["#1b4965"], "em": "🐧", "acc": "🧊"}, "ペンギンといっしょに極寒を生き抜く！"],
    ["arab_league", "アラブ連盟", "C", "int", {"t": "plain", "c": ["#007a3d"], "em": "🌙", "acc": "🕌"}, "砂漠の星々をむすぶ大連盟。"],
    ["african_union", "アフリカ連合", "C", "life", {"t": "plain", "c": ["#009a44"], "em": "🌍", "acc": "🦁"}, "広大な大地のいのちがみなぎる！"],
    ["latam", "ラテンアメリカ連合", "C", "spd", {"t": "h", "c": ["#009c3b", "#ffdf00", "#006847"], "em": "☀️", "acc": "🎉"}, "情熱とリズムで戦う太陽の連合！"],
    ["oceania", "オセアニア連合", "C", "spd", {"t": "plain", "c": ["#006994"], "em": "🦘", "acc": "🌊"}, "南の海と島々を束ねる波乗り連合。"],
    ["silk_road", "シルクロード帝国", "C", "bal", {"t": "h", "c": ["#c62828", "#ffd54f", "#1565c0"], "em": "🐪", "acc": "👑"}, "東西の文明をつないだ伝説の交易帝国。"],
    ["mediterranean", "地中海帝国", "C", "pow", {"t": "plain", "c": ["#0077b6"], "em": "🏛️", "acc": "👑"}, "青い地中海すべてを治めた覇者！"],
    ["americas", "南北アメリカ連合", "B", "pow", {"t": "h", "c": ["#b22234", "#ffffff", "#009c3b"], "em": "🦅", "acc": "🗽"}, "北から南まで新大陸がひとつに！"],
    ["orient", "オリエント大帝国", "B", "int", {"t": "plain", "c": ["#4a148c"], "em": "🌙", "acc": "👑"}, "古代文明の英知がすべて集結！"],
    ["afro_eurasia", "アフロ・ユーラシア連合", "B", "life", {"t": "h", "c": ["#007a3d", "#ffd700", "#003399"], "em": "🌍", "acc": "👑"}, "世界最大の陸地をひとつにした超連合！"],
    ["polar_union", "極地連邦", "B", "def", {"t": "h", "c": ["#caf0f8", "#0077b6", "#03045e"], "em": "❄️", "acc": "🐧"}, "北極と南極の絶対零度パワー！"],
    ["moon_base", "月面連邦", "A", "ai", {"t": "plain", "c": ["#495057"], "em": "🌕", "acc": "🚀"}, "ついに月にできたポーランドボール基地！"],
    ["mars_colony", "火星コロニー", "A", "pow", {"t": "plain", "c": ["#c1440e"], "em": "🔴", "acc": "🛸"}, "赤い惑星をテラフォーミング！"],
    ["atlantis_king", "アトランティス帝国", "A", "int", {"t": "plain", "c": ["#00b4d8"], "em": "🔱", "acc": "👑"}, "伝説の超古代海底文明がよみがえる！"],
    ["solar_system", "太陽系ボール", "S", "pow", {"t": "plain", "c": ["#10002b"], "em": "🪐", "acc": "☀️"}, "すべての惑星を従える太陽系の王者！"],
    ["galaxy_ball", "銀河ボール", "S", "ai", {"t": "plain", "c": ["#0b090a"], "em": "🌌", "acc": "✨"}, "1000億の星が輝く究極の銀河ボール！"],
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

  CHARACTERS.sort((a, b) => a.rankIndex - b.rankIndex);
  const BY_ID = {};
  CHARACTERS.forEach((c) => { BY_ID[c.id] = c; });


  // レジェンドカップ専用の伝説の王者2体（図鑑48体とは別枠）
  const LEGEND_BOSSES = [
    {
      id: 'legend_most', name: '伝説のモストボール', rank: 'S', profile: 'pow',
      flag: { t: 'h', c: ['#ffb703', '#d62828', '#ffb703'], em: '🦁', acc: '👑' },
      desc: 'レジェンドカップの伝説の王者。圧倒的なちからとタフさを誇る！',
      profileName: '伝説のちから型', rankIndex: 7,
      base: { lif: 2900, pow: 2550, int: 1750, ski: 2250, spd: 1850, def: 2450 },
      growth: 'A', statGrowth: { lif: 'A', pow: 'A', int: 'B', ski: 'A', spd: 'B', def: 'A' },
      lifespan: 160, gutsSpeed: 4.5, gutsSpeedLabel: 'とてもはやい', gutsRate: 'fast',
      growthType: 'late', growthTypeName: '晩成', selectable: false, isBoss: true,
    },
    {
      id: 'legend_poritoka', name: '伝説のポリトカボール', rank: 'S', profile: 'ai',
      flag: { t: 'h', c: ['#caf0f8', '#0077b6', '#90e0ef'], em: '🦅', acc: '⚡' },
      desc: 'レジェンドカップの伝説の神鳥。華麗な回避と超かしこさ技で圧倒する！',
      profileName: '伝説のかしこ・回避型', rankIndex: 7,
      base: { lif: 2700, pow: 1800, int: 2600, ski: 2450, spd: 2550, def: 1950 },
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
