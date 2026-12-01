// MF2風 4距離リアルタイムバトルエンジン (純粋ロジック / dt刻みで進行 / rng注入でテスト可能)
// 距離: 0=超近 1=近 2=中 3=遠。posDist (0.0〜3.0) を連続値で持ち、ゆっくり移動する。
(function (root) {
  const isNode = typeof module !== 'undefined' && module.exports;
  const Chars = isNode ? require('./data/characters.js') : root.PFChars;
  const Skills = isNode ? require('./data/skills.js') : root.PFSkills;
  const RANGE = ['close', 'near', 'mid', 'far'];
  const RANGE_NAMES = { close: '超近', near: '近', mid: '中', far: '遠' };
  const MAX_DIST = RANGE.length - 1;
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
      guts: spec.guts == null ? 50 : spec.guts, busy: 0,
      gutsRate: ch.gutsSpeed || 3.6, // キャラ固有のガッツ回復速度(鍛えられない)
      moveSpeed: 0.72 + Math.min(1, stats.spd / 2000) * 0.48, // 1段階あたり約0.9〜1.4秒かけてゆっくり移動
      moveDir: 0, moveTarget: null,
      moodT: 0, mood: 'normal',
    };
  }

  // ai: {a: null|1|2|3, b: null|1|2|3} (null=手動操作)
  function createBattle(opts) {
    const startDist = opts.startDist == null ? 1 : clamp(opts.startDist, 0, MAX_DIST);
    return {
      t: 0, limit: opts.limit || 60, dist: startDist, posDist: startDist, rng: opts.rng || Math.random,
      a: makeFighter(opts.a), b: makeFighter(opts.b), ai: { a: null, b: 2, ...(opts.ai || {}) },
      aiTimer: { a: 1.0, b: 1.2 }, events: [], over: false, winner: null,
    };
  }
  const other = (s) => (s === 'a' ? 'b' : 'a');

  // ガッツ50を基準に、少ないと命中率・ダメージが下がり、多いと上がる
  function calcHitChance(f, e, sk, gutsOverride) {
    const g = gutsOverride == null ? f.guts : gutsOverride;
    const gutsDelta = (g - 50) / 50; // -1.0 (g=0) 〜 +0.98 (g=99)
    return clamp(Math.round(sk.acc * 0.8 + (f.stats.ski - e.stats.spd) * 0.1 + gutsDelta * 18), 5, 95);
  }

  function resolveSkill(B, side, sk, preGuts) {
    const f = B[side], e = B[other(side)], rng = B.rng;
    const gutsDelta = (preGuts - 50) / 50;
    const hitPct = calcHitChance(f, e, sk, preGuts);
    if (rng() * 100 >= hitPct) { return { type: 'miss', side, skill: sk, dmg: 0, hitPct }; }
    const A = sk.type === 'pow' ? f.stats.pow : f.stats.int;
    const D = sk.type === 'pow' ? e.stats.def : e.stats.def * 0.3 + e.stats.int * 0.3;
    const gutsDmgMult = 1 + gutsDelta * 0.3; // 0.70倍 (g=0) 〜 1.30倍 (g=99)
    let dmg = sk.power * Math.pow(A / (D * 0.6 + 40), 0.6) * gutsDmgMult * (0.9 + rng() * 0.2);
    const crit = rng() < 0.05 + f.stats.ski / (f.stats.ski + 300) * 0.1;
    if (crit) dmg *= 1.5;
    dmg = Math.max(1, Math.round(dmg)); e.hp = Math.max(0, e.hp - dmg); e.mood = 'hurt'; e.moodT = 0.7;
    if (sk.knockback) {
      B.posDist = Math.min(MAX_DIST, B.posDist + 1); B.dist = Math.round(B.posDist);
      e.moveDir = 0; e.moveTarget = null;
    }
    if (sk.gutsDown) e.guts = Math.max(0, e.guts - sk.gutsDown);
    return { type: crit ? 'crit' : 'hit', side, skill: sk, dmg, hitPct };
  }

  // 行動を実行。成功したら true
  function act(B, side, action) {
    const f = B[side]; if (B.over || !action || f.busy > 0) return false;
    if (action.type === 'move') {
      const dir = action.dir < 0 ? -1 : 1;
      const target = dir < 0 ? Math.max(0, Math.ceil(B.posDist - 0.05) - 1) : Math.min(MAX_DIST, Math.floor(B.posDist + 0.05) + 1);
      if (Math.abs(target - B.posDist) < 0.01) return false;
      f.moveDir = dir; f.moveTarget = target;
      B.events.push({ type: 'move', side, dist: target });
      return true;
    }
    if (action.type === 'push') {
      if (B.dist > 1) return false; // 超近・近距離のみ
      f.moveDir = 0; f.moveTarget = null;
      const e = B[other(side)];
      const pct = clamp(Math.round(75 + (f.stats.pow - e.stats.def) * 0.08), 40, 95);
      const ok = B.rng() * 100 < pct;
      f.busy = ok ? 0.65 : 0.75;
      if (ok) {
        B.posDist = Math.min(MAX_DIST, B.posDist + 1.4);
        B.dist = Math.round(B.posDist);
        e.moveDir = 0; e.moveTarget = null;
        e.busy = Math.max(e.busy, 1.1);
        e.mood = 'hurt'; e.moodT = 0.7;
      }
      B.events.push({ type: ok ? 'push_hit' : 'push_miss', side, skill: { id: 'push', name: 'つきとばし', type: 'pow' }, dmg: 0, hitPct: pct, t: B.t });
      return true;
    }
    if (action.type === 'skill') {
      const sk = f.skills.find((s) => s.id === action.id);
      if (!sk || f.guts < sk.guts || sk.range !== RANGE[B.dist]) return false;
      f.moveDir = 0; f.moveTarget = null; // 技を出したら移動を止める
      const preGuts = f.guts;
      f.guts -= sk.guts; f.busy = 1.35 + sk.guts / 35;
      const ev = resolveSkill(B, side, sk, preGuts); ev.t = B.t; B.events.push(ev); return true;
    }
    return false;
  }

  function aiDecide(B, side, level) {
    const f = B[side], e = B[other(side)], rng = B.rng; const cur = RANGE[B.dist];
    const score = (s) => s.power * Math.pow(s.type === 'pow' ? f.stats.pow : f.stats.int, 0.6) * calcHitChance(f, e, s) / 100;
    const usable = f.skills.filter((s) => s.range === cur && f.guts >= s.guts);
    const bestAll = f.skills.slice().sort((a, b) => score(b) - score(a))[0];
    const desiredGuts = 45 + level * 12; // Lv1:57 / Lv2:69 / Lv3:81
    // 得意な距離が別にあるならそちらへ移動（遠ざかりたいのに超近・近に張り付かれたらつきとばし！）
    if (bestAll && bestAll.range !== cur && (!usable.length || score(bestAll) > score(usable[0]) * 1.6) && rng() < 0.4 + level * 0.1) {
      const want = RANGE.indexOf(bestAll.range);
      if (want > B.dist && B.dist <= 1 && rng() < 0.45) return { type: 'push' };
      if (want !== B.dist) return { type: 'move', dir: want < B.dist ? -1 : 1 };
    }
    if (usable.length) {
      const best = usable.slice().sort((a, b) => score(b) - score(a))[0];
      // 連打せず、ガッツが少ないときはあえて貯める選択をする（トドメ時・満タン近くは撃つ）
      const canFinish = e.hp <= best.power * 0.8;
      if (!canFinish && f.guts < desiredGuts) {
        const waitP = clamp(0.5 + (desiredGuts - f.guts) / 110, 0.45, 0.82);
        if (rng() < waitP) return null;
      }
      // もうすぐ大技が撃てるなら待つ
      if (f.skills.some((s) => s.range === cur && s.power > best.power && s.guts - f.guts <= 12) && rng() < 0.65) return null;
      const pickBest = rng() < 0.45 + level * 0.16;
      return { type: 'skill', id: (pickBest ? best : usable[Math.floor(rng() * usable.length)]).id };
    }
    // 今の距離では撃てない → 撃てる技がある距離へ移動（ガッツが低いときはそのまま貯めることも）
    if (f.guts < 25 && rng() < 0.5) return null;
    const reach = f.skills.filter((s) => f.guts >= s.guts - 15).sort((a, b) => score(b) - score(a))[0];
    if (reach && rng() < 0.45 + level * 0.15) { const want = RANGE.indexOf(reach.range); if (want !== B.dist) return { type: 'move', dir: want < B.dist ? -1 : 1 }; }
    return null;
  }

  function step(B, dt) {
    if (B.over) return;
    B.t += dt;
    // ゆっくり移動の更新
    ['a', 'b'].forEach((s) => {
      const f = B[s];
      f.busy = Math.max(0, f.busy - dt);
      f.guts = Math.min(GUTS_MAX, f.guts + f.gutsRate * dt);
      f.moodT = Math.max(0, f.moodT - dt); if (f.moodT === 0) f.mood = 'normal';
      if (f.busy <= 0 && f.moveDir !== 0 && f.moveTarget != null) {
        const speed = f.moveSpeed * (f.moveDir < 0 ? 1.35 : 0.78); // 近づく方が下がるより速い
        const delta = f.moveDir * speed * dt;
        const next = B.posDist + delta;
        if ((f.moveDir < 0 && next <= f.moveTarget) || (f.moveDir > 0 && next >= f.moveTarget)) {
          B.posDist = f.moveTarget; f.moveDir = 0; f.moveTarget = null;
        } else {
          B.posDist = clamp(next, 0, MAX_DIST);
        }
      }
    });
    B.posDist = clamp(B.posDist, 0, MAX_DIST);
    B.dist = Math.round(B.posDist);

    ['a', 'b'].forEach((s) => {
      const lv = B.ai[s]; if (!lv) return;
      B.aiTimer[s] -= dt;
      if (B.aiTimer[s] <= 0 && B[s].busy <= 0 && B[s].moveDir === 0) {
        act(B, s, aiDecide(B, s, lv));
        B.aiTimer[s] = (1.45 - lv * 0.18) + B.rng() * 0.45;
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
    for (const k of Chars.STAT_KEYS) { const v = Number(spec.stats && spec.stats[k]); if (!Number.isFinite(v)) return null; stats[k] = clamp(Math.round(v), 1, 9999); }
    const skills = (Array.isArray(spec.skills) ? spec.skills : []).filter((id) => Skills.BY_ID[id]).slice(0, 12);
    if (!skills.length) return null;
    return { charId: spec.charId, name: String(spec.name || Chars.BY_ID[spec.charId].name).slice(0, 20), stats, skills, fatigue: 0 };
  }
  const slimEvent = (e) => ({ type: e.type, side: e.side, skillId: e.skill && e.skill.id, dmg: e.dmg, dist: e.dist, winner: e.winner, reason: e.reason });
  function snapshot(B, events) {
    const f = (x) => ({ hp: x.hp, guts: Math.round(x.guts * 10) / 10, busy: Math.round(x.busy * 100) / 100, moveDir: x.moveDir, mood: x.mood, moodT: x.moodT });
    return { t: Math.round(B.t * 100) / 100, dist: B.dist, posDist: Math.round(B.posDist * 1000) / 1000, a: f(B.a), b: f(B.b), over: B.over, winner: B.winner, reason: B.reason, ev: (events || []).map(slimEvent) };
  }
  function applySnapshot(B, snap) {
    B.t = snap.t; B.dist = snap.dist; B.posDist = snap.posDist != null ? snap.posDist : snap.dist;
    Object.assign(B.a, snap.a); Object.assign(B.b, snap.b);
    const PUSH_SK = { id: 'push', name: 'つきとばし', type: 'pow' };
    snap.ev.forEach((e) => { B.events.push({ ...e, skill: e.skillId === 'push' ? PUSH_SK : (e.skillId ? Skills.BY_ID[e.skillId] : undefined) }); });
    if (snap.over && !B.over) { B.over = true; B.winner = snap.winner; B.reason = snap.reason; }
  }

  const api = { sanitizeSpec, snapshot, applySnapshot, calcHitChance, RANGE, RANGE_NAMES, MAX_DIST, GUTS_MAX, makeFighter, createBattle, act, step, simulate, aiDecide };
  if (isNode) module.exports = api; else root.PFBattle = api;
})(typeof window !== 'undefined' ? window : globalThis);
