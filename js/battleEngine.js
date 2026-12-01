// MF2風 3距離リアルタイムバトルエンジン (純粋ロジック / dt刻みで進行 / rng注入でテスト可能)
// 距離: 0=近 1=中 2=遠。両者で共有。技は決まった距離でしか出せない。
(function (root) {
  const isNode = typeof module !== 'undefined' && module.exports;
  const Chars = isNode ? require('./data/characters.js') : root.PFChars;
  const Skills = isNode ? require('./data/skills.js') : root.PFSkills;
  const RANGE = ['near', 'mid', 'far'];
  const RANGE_NAMES = { near: '近', mid: '中', far: '遠' };
  const GUTS_REGEN = { fast: 7, normal: 5.5, slow: 4.2 };
  const GUTS_MAX = 99;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function makeFighter(spec) {
    const ch = Chars.BY_ID[spec.charId];
    const fat = clamp(spec.fatigue || 0, 0, 100);
    const f = 1 - fat / 100 * 0.2; // ひろうで最大20%ダウン
    const stats = {}; Chars.STAT_KEYS.forEach((k) => { stats[k] = Math.max(1, Math.round(spec.stats[k] * (k === 'lif' ? 1 : f))); });
    const skills = (spec.skills || []).map((id) => Skills.BY_ID[id]).filter(Boolean);
    return {
      name: spec.name || ch.name, charId: spec.charId, stats, skills, maxHp: stats.lif, hp: stats.lif,
      guts: spec.guts == null ? 40 : spec.guts, busy: 0, gutsRate: GUTS_REGEN[ch.gutsRate] || 5.5, moodT: 0, mood: 'normal',
    };
  }

  // ai: {a: null|1|2|3, b: null|1|2|3} (null=手動操作)
  function createBattle(opts) {
    return {
      t: 0, limit: opts.limit || 60, dist: opts.startDist == null ? 1 : opts.startDist, rng: opts.rng || Math.random,
      a: makeFighter(opts.a), b: makeFighter(opts.b), ai: { a: null, b: 2, ...(opts.ai || {}) },
      aiTimer: { a: 0.5, b: 0.6 }, events: [], over: false, winner: null,
    };
  }
  const other = (s) => (s === 'a' ? 'b' : 'a');

  function resolveSkill(B, side, sk) {
    const f = B[side], e = B[other(side)], rng = B.rng;
    const gutsRatio = f.guts / GUTS_MAX; // 使用前のガッツが多いほど有利
    const hitP = clamp((sk.acc + (f.stats.ski - e.stats.spd) * 0.08 + gutsRatio * 10) / 100, 0.05, 0.99);
    if (rng() >= hitP) { return { type: 'miss', side, skill: sk, dmg: 0 }; }
    const A = sk.type === 'pow' ? f.stats.pow : f.stats.int;
    const D = sk.type === 'pow' ? e.stats.def : e.stats.def * 0.3 + e.stats.int * 0.3;
    let dmg = sk.power * Math.pow(A / (D * 0.6 + 40), 0.6) * (1 + gutsRatio * 0.2) * (0.9 + rng() * 0.2);
    const crit = rng() < 0.05 + f.stats.ski / (f.stats.ski + 300) * 0.1;
    if (crit) dmg *= 1.5;
    dmg = Math.max(1, Math.round(dmg)); e.hp = Math.max(0, e.hp - dmg); e.mood = 'hurt'; e.moodT = 0.5;
    if (sk.knockback) B.dist = Math.min(2, B.dist + 1);
    if (sk.gutsDown) e.guts = Math.max(0, e.guts - sk.gutsDown);
    return { type: crit ? 'crit' : 'hit', side, skill: sk, dmg };
  }

  // 行動を実行。成功したら true
  function act(B, side, action) {
    const f = B[side]; if (B.over || !action || f.busy > 0) return false;
    if (action.type === 'move') {
      const nd = clamp(B.dist + action.dir, 0, 2); if (nd === B.dist) return false;
      B.dist = nd; f.busy = 0.5; B.events.push({ type: 'move', side, dist: nd }); return true;
    }
    if (action.type === 'skill') {
      const sk = f.skills.find((s) => s.id === action.id);
      if (!sk || f.guts < sk.guts || sk.range !== RANGE[B.dist]) return false;
      f.guts -= sk.guts; f.busy = 0.7 + sk.guts / 40;
      const ev = resolveSkill(B, side, sk); ev.t = B.t; B.events.push(ev); return true;
    }
    return false;
  }

  function aiDecide(B, side, level) {
    const f = B[side], rng = B.rng; const cur = RANGE[B.dist];
    const score = (s) => s.power * s.acc / 100;
    const usable = f.skills.filter((s) => s.range === cur && f.guts >= s.guts);
    if (usable.length) {
      const best = usable.slice().sort((a, b) => score(b) - score(a))[0];
      const pickBest = rng() < 0.4 + level * 0.18;
      // 大技がもうすぐ撃てるなら、すこし待ってガッツをためる (レベル3のみ)
      if (level >= 3 && f.skills.some((s) => s.range === cur && s.power > best.power && s.guts - f.guts <= 8) && rng() < 0.6) return null;
      return { type: 'skill', id: (pickBest ? best : usable[Math.floor(rng() * usable.length)]).id };
    }
    // 今の距離では撃てない → 撃てる技がある距離へ移動
    const reach = f.skills.filter((s) => f.guts >= s.guts - 15).sort((a, b) => score(b) - score(a))[0];
    if (reach && rng() < 0.5 + level * 0.15) { const want = RANGE.indexOf(reach.range); if (want !== B.dist) return { type: 'move', dir: want < B.dist ? -1 : 1 }; }
    return null;
  }

  function step(B, dt) {
    if (B.over) return;
    B.t += dt;
    ['a', 'b'].forEach((s) => {
      const f = B[s]; f.busy = Math.max(0, f.busy - dt); f.guts = Math.min(GUTS_MAX, f.guts + f.gutsRate * dt);
      f.moodT = Math.max(0, f.moodT - dt); if (f.moodT === 0) f.mood = 'normal';
    });
    ['a', 'b'].forEach((s) => {
      const lv = B.ai[s]; if (!lv) return;
      B.aiTimer[s] -= dt;
      if (B.aiTimer[s] <= 0 && B[s].busy <= 0) {
        act(B, s, aiDecide(B, s, lv));
        B.aiTimer[s] = (1.0 - lv * 0.2) + B.rng() * 0.25;
      }
    });
    if (B.a.hp <= 0 || B.b.hp <= 0) { B.over = true; B.winner = B.a.hp <= 0 ? 'b' : 'a'; B.reason = 'ko'; }
    else if (B.t >= B.limit) {
      B.over = true; B.reason = 'time';
      const ra = B.a.hp / B.a.maxHp, rb = B.b.hp / B.b.maxHp;
      B.winner = Math.abs(ra - rb) < 1e-9 ? 'draw' : (ra > rb ? 'a' : 'b');
    }
    if (B.over) B.events.push({ type: 'end', winner: B.winner, reason: B.reason });
  }

  function simulate(B, dt = 0.1) { let n = 0; while (!B.over && n++ < 100000) step(B, dt); return B; }


  // ---- 通信対戦用: 受信ファイターの検証 / スナップショット同期 (ホスト権威型) ----
  function sanitizeSpec(spec) {
    if (!spec || typeof spec !== 'object' || !Chars.BY_ID[spec.charId]) return null;
    const stats = {};
    for (const k of Chars.STAT_KEYS) { const v = Number(spec.stats && spec.stats[k]); if (!Number.isFinite(v)) return null; stats[k] = clamp(Math.round(v), 1, 999); }
    const skills = (Array.isArray(spec.skills) ? spec.skills : []).filter((id) => Skills.BY_ID[id]).slice(0, 12);
    if (!skills.length) return null;
    return { charId: spec.charId, name: String(spec.name || Chars.BY_ID[spec.charId].name).slice(0, 20), stats, skills, fatigue: 0 };
  }
  const slimEvent = (e) => ({ type: e.type, side: e.side, skillId: e.skill && e.skill.id, dmg: e.dmg, dist: e.dist, winner: e.winner, reason: e.reason });
  function snapshot(B, events) {
    const f = (x) => ({ hp: x.hp, guts: Math.round(x.guts * 10) / 10, busy: Math.round(x.busy * 100) / 100, mood: x.mood, moodT: x.moodT });
    return { t: Math.round(B.t * 100) / 100, dist: B.dist, a: f(B.a), b: f(B.b), over: B.over, winner: B.winner, reason: B.reason, ev: (events || []).map(slimEvent) };
  }
  function applySnapshot(B, snap) {
    B.t = snap.t; B.dist = snap.dist; Object.assign(B.a, snap.a); Object.assign(B.b, snap.b);
    snap.ev.forEach((e) => { B.events.push({ ...e, skill: e.skillId ? Skills.BY_ID[e.skillId] : undefined }); });
    if (snap.over && !B.over) { B.over = true; B.winner = snap.winner; B.reason = snap.reason; }
  }

  const api = { sanitizeSpec, snapshot, applySnapshot, RANGE, RANGE_NAMES, GUTS_MAX, makeFighter, createBattle, act, step, simulate, aiDecide };
  if (isNode) module.exports = api; else root.PFBattle = api;
})(typeof window !== 'undefined' ? window : globalThis);
