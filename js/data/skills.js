// 技データ (力技 pow / 賢さ技 int)。range: close/near/mid/far (4距離)、guts=消費ガッツ、req=習得に必要なステータス
(function (root) {
  const S = (id, name, type, range, guts, power, acc, req, extra) => ({ id, name, type, range, guts, power, acc, req, ...(extra || {}) });
  const SKILLS = [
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
  // 修行先: 行くとステータス条件を満たす技を覚える
  const TRAINING_CAMPS = [
    { id: 'europe', name: 'ヨーロッパ軍事学校', focus: 'pow', cost: 800 },
    { id: 'asia', name: 'アジア賢者の塔', focus: 'int', cost: 800 },
    { id: 'america', name: 'アメリカ射撃場', focus: 'ski', cost: 800 },
    { id: 'antarctic', name: '南極サバイバル基地', focus: 'def', cost: 800 },
  ];
  const BY_ID = {};
  SKILLS.forEach((s) => { BY_ID[s.id] = s; });
  const api = { SKILLS, BY_ID, TRAINING_CAMPS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.PFSkills = api;
})(typeof window !== 'undefined' ? window : globalThis);
