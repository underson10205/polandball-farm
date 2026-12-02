// MF2風 コロシアム4距離(+範囲外)リアルタイムバトルエンジン
// コロシアム座標 x: 0.0 (左壁) 〜 4.2 (右壁)。壁より後ろには下がれない。
// 距離: 0=超近 / 1=近 / 2=中 / 3=遠 / 4=範囲外(どちらも技が出せない)
(function (root) {
  const isNode = typeof module !== 'undefined' && module.exports;
  const Chars = isNode ? require('./data/characters.js') : root.PFChars;
  const Skills = isNode ? require('./data/skills.js') : root.PFSkills;
  const RANGE = ['close', 'near', 'mid', 'far'];
  const RANGE_NAMES = { close: '超近', near: '近', mid: '中', far: '遠', out: '範囲外' };
  const MAX_DIST = 3; // 技が届く最大距離インデックス (4は範囲外)
  const ARENA_MIN = 0.0, ARENA_MAX = 4.2, MIN_GAP = 0.25;
  const GUTS_MAX = 99;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function gapToDist(gap) {
    if (gap < 0.75) return 0; // 超近
    if (gap < 1.65) return 1; // 近
    if (gap < 2.55) return 2; // 中
    if (gap < 3.45) return 3; // 遠
    return 4;                 // 範囲外 (どちらも技が出せない)
  }
  const DIST_CENTERS = [0.35, 1.15, 2.05, 2.95, 3.85];

  function makeFighter(spec, initX) {
    const ch = Chars.BY_ID[spec.charId];
    const fat = clamp(spec.fatigue || 0, 0, 100);
    const f = 1 - fat / 100 * 0.2;
    const stats = {}; Chars.STAT_KEYS.forEach((k) => { stats[k] = Math.max(1, Math.round(spec.stats[k] * (k === 'lif' ? 1 : f))); });
    const skills = (spec.skills || []).map((id) => Skills.BY_ID[id]).filter(Boolean);
    return {
      name: spec.name || ch.name, charId: spec.charId, stats, skills, maxHp: stats.lif, hp: stats.lif,
      guts: spec.guts == null ? 50 : spec.guts, busy: 0,
      gutsRate: ch.gutsSpeed || 3.6,
      moveSpeed: 0.72 + Math.min(1, stats.spd / 3000) * 0.48,
      x: initX, moveDir: 0, moveTarget: null,
      moodT: 0, mood: 'normal',
    };
  }

  function syncDist(B) {
    B.posDist = Math.max(MIN_GAP, B.b.x - B.a.x);
    B.dist = gapToDist(B.posDist);
  }

  // ai: {a: null|1|2|3, b: null|1|2|3} (null=手動操作)
  function createBattle(opts) {
    const startDist = opts.startDist == null ? 1 : clamp(opts.startDist, 0, 4);
    const gap = DIST_CENTERS[startDist];
    const mid = (ARENA_MIN + ARENA_MAX) / 2;
    const B = {
      t: 0, limit: opts.limit || 60, dist: startDist, posDist: gap, rng: opts.rng || Math.random,
      a: makeFighter(opts.a, clamp(mid - gap / 2, ARENA_MIN, ARENA_MAX - MIN_GAP)),
      b: makeFighter(opts.b, clamp(mid + gap / 2, ARENA_MIN + MIN_GAP, ARENA_MAX)),
      ai: { a: null, b: 2, ...(opts.ai || {}) },
      aiTimer: { a: 1.0, b: 1.2 }, events: [], over: false, winner: null,
    };
    syncDist(B);
    return B;
  }
  const other = (s) => (s === 'a' ? 'b' : 'a');

  // ガッツ50を基準に、少ないと命中率・ダメージが下がり、多いと上がる
  function calcHitChance(f, e, sk, gutsOverride) {
    const g = gutsOverride == null ? f.guts : gutsOverride;
    const gutsDelta = (g - 50) / 50;
    return clamp(Math.round(sk.acc + (f.stats.ski - e.stats.spd) * 0.1 + gutsDelta * 18), 1, 99);
  }

  // ノックバック / つきとばしで相手を後ろ(壁方向)へ吹き飛ばす
  function knockBack(B, tgtSide, amount) {
    const atk = B[other(tgtSide)], tgt = B[tgtSide];
    if (tgtSide === 'b') {
      const want = Math.min(ARENA_MAX, tgt.x + amount);
      const rem = (tgt.x + amount) - want;
      tgt.x = want;
      if (rem > 0) atk.x = Math.max(ARENA_MIN, atk.x - rem * 0.5); // 壁際なら自分が少し押し返される
    } else {
      const want = Math.max(ARENA_MIN, tgt.x - amount);
      const rem = want - (tgt.x - amount);
      tgt.x = want;
      if (rem > 0) atk.x = Math.min(ARENA_MAX, atk.x + rem * 0.5);
    }
    tgt.moveDir = 0; tgt.moveTarget = null;
    syncDist(B);
  }

  function resolveSkill(B, side, sk, preGuts) {
    const f = B[side], e = B[other(side)], rng = B.rng;
    const gutsDelta = (preGuts - 50) / 50;
    const hitPct = calcHitChance(f, e, sk, preGuts);
    if (rng() * 100 >= hitPct) { return { type: 'miss', side, skill: sk, dmg: 0, hitPct }; }
    const A = sk.type === 'pow' ? f.stats.pow : f.stats.int;
    const D = sk.type === 'pow' ? (e.stats.def + e.stats.pow) / 2 : (e.stats.def + e.stats.int) / 2;
    const gutsDmgMult = 1 + gutsDelta * 0.3;
    let dmg = sk.power * 1.35 * Math.pow(A / (D * 0.55 + 35), 0.82) * gutsDmgMult * (0.9 + rng() * 0.2);
    const baseCrit = (sk.crit != null ? sk.crit : 8) / 100;
    const crit = rng() < baseCrit + f.stats.ski / (f.stats.ski + 400) * 0.12;
    if (crit) dmg *= 1.5;
    dmg = Math.max(1, Math.round(dmg)); e.hp = Math.max(0, e.hp - dmg); e.mood = 'hurt'; e.moodT = 0.7;
    if (sk.knockback) knockBack(B, other(side), 0.9);
    if (sk.gutsDown) e.guts = Math.max(0, e.guts - sk.gutsDown);
    return { type: crit ? 'crit' : 'hit', side, skill: sk, dmg, hitPct };
  }

  function canMove(B, side, dir) {
    const f = B[side], e = B[other(side)];
    const d = dir < 0 ? -1 : 1; // -1=近づく, +1=離れる
    if (side === 'a') {
      if (d > 0) return f.x > ARENA_MIN + 0.02; // 左壁まで
      return f.x < e.x - MIN_GAP - 0.02;        // 相手まで
    } else {
      if (d > 0) return f.x < ARENA_MAX - 0.02; // 右壁まで
      return f.x > e.x + MIN_GAP + 0.02;
    }
  }

  // 行動を実行。成功したら true
  function act(B, side, action) {
    const f = B[side], e = B[other(side)];
    if (B.over || !action || f.busy > 0) return false;
    if (action.type === 'move') {
      const dir = action.dir < 0 ? -1 : 1; // -1=近づく, +1=離れる
      if (!canMove(B, side, dir)) return false;
      const stepAmt = 0.9;
      let tx;
      if (side === 'a') {
        tx = dir > 0 ? Math.max(ARENA_MIN, f.x - stepAmt) : Math.min(e.x - MIN_GAP, f.x + stepAmt);
      } else {
        tx = dir > 0 ? Math.min(ARENA_MAX, f.x + stepAmt) : Math.max(e.x + MIN_GAP, f.x - stepAmt);
      }
      f.moveDir = dir; f.moveTarget = tx;
      B.events.push({ type: 'move', side, dist: B.dist });
      return true;
    }
    if (action.type === 'push') {
      if (B.dist !== 0) return false; // 一番近い距離(超近)のみ
      f.moveDir = 0; f.moveTarget = null;
      const pct = clamp(Math.round(75 + (f.stats.pow - e.stats.def) * 0.08), 40, 95);
      const ok = B.rng() * 100 < pct;
      f.busy = ok ? 0.65 : 0.75;
      if (ok) {
        // 遠距離(約3.0)まで一気に吹き飛ばす（壁に当たったらそこで止まる）
        knockBack(B, other(side), Math.max(1.8, 3.0 - B.posDist));
        e.busy = Math.max(e.busy, 1.1);
        e.mood = 'hurt'; e.moodT = 0.7;
      }
      B.events.push({ type: ok ? 'push_hit' : 'push_miss', side, skill: { id: 'push', name: 'つきとばし', type: 'pow' }, dmg: 0, hitPct: pct, t: B.t });
      return true;
    }
    if (action.type === 'skill') {
      if (B.dist >= 4) return false; // 範囲外では技を出せない
      const sk = f.skills.find((s) => s.id === action.id);
      if (!sk || f.guts < sk.guts || sk.range !== RANGE[B.dist]) return false;
      f.moveDir = 0; f.moveTarget = null;
      const preGuts = f.guts;
      f.guts -= sk.guts; f.busy = 1.35 + sk.guts / 35;
      const ev = resolveSkill(B, side, sk, preGuts); ev.t = B.t; B.events.push(ev); return true;
    }
    return false;
  }

  function aiDecide(B, side, level) {
    const f = B[side], e = B[other(side)], rng = B.rng;
    // 範囲外にいるなら必ず近づく！
    if (B.dist >= 4) return { type: 'move', dir: -1 };
    const cur = RANGE[B.dist];
    const score = (s) => s.power * Math.pow(s.type === 'pow' ? f.stats.pow : f.stats.int, 0.6) * calcHitChance(f, e, s) / 100;
    const usable = f.skills.filter((s) => s.range === cur && f.guts >= s.guts);
    const hasMidFar = f.skills.some((s) => s.range === 'mid' || s.range === 'far');
    const desiredGuts = 45 + level * 12;

    // 超近距離(0)で張り付いているとき：中・遠距離技を持つキャラは積極的に「つきとばし」！
    // それ以外でも膠着を崩すために一定確率でつきとばしを使う
    if (B.dist === 0) {
      const pushChance = hasMidFar ? (f.guts >= 35 ? 0.52 : 0.38) : 0.22;
      if (rng() < pushChance) return { type: 'push' };
    }

    // 持っている技の距離が複数ある場合、同じ距離に居座らずいろんな距離へ動いて技を使う
    const otherRanges = [...new Set(f.skills.map((s) => s.range))].filter((r) => r !== cur);
    if (otherRanges.length && rng() < (usable.length ? 0.34 : 0.72)) {
      const targetRange = otherRanges[Math.floor(rng() * otherRanges.length)];
      const want = RANGE.indexOf(targetRange);
      if (want > B.dist && B.dist === 0 && rng() < 0.65) return { type: 'push' };
      const d = want < B.dist ? -1 : 1;
      if (want !== B.dist && canMove(B, side, d)) return { type: 'move', dir: d };
    }

    if (usable.length) {
      const best = usable.slice().sort((a, b) => score(b) - score(a))[0];
      const canFinish = e.hp <= best.power * 0.8;
      if (!canFinish && f.guts < desiredGuts) {
        const waitP = clamp(0.45 + (desiredGuts - f.guts) / 115, 0.40, 0.78);
        if (rng() < waitP) return null;
      }
      if (f.skills.some((s) => s.range === cur && s.power > best.power && s.guts - f.guts <= 14) && rng() < 0.65) return null;
      const pickBest = rng() < 0.45 + level * 0.14;
      return { type: 'skill', id: (pickBest ? best : usable[Math.floor(rng() * usable.length)]).id };
    }
    if (f.guts < 25 && rng() < 0.4) return null;
    const reach = f.skills.filter((s) => f.guts >= s.guts - 18).sort((a, b) => score(b) - score(a))[0];
    if (reach) {
      const want = RANGE.indexOf(reach.range);
      if (want > B.dist && B.dist === 0 && rng() < 0.7) return { type: 'push' };
      const d = want < B.dist ? -1 : 1;
      if (want !== B.dist && canMove(B, side, d)) return { type: 'move', dir: d };
    }
    return null;
  }

  function step(B, dt) {
    if (B.over) return;
    B.t += dt;
    ['a', 'b'].forEach((s) => {
      const f = B[s], e = B[other(s)];
      f.busy = Math.max(0, f.busy - dt);
      f.guts = Math.min(GUTS_MAX, f.guts + f.gutsRate * dt);
      f.moodT = Math.max(0, f.moodT - dt); if (f.moodT === 0) f.mood = 'normal';
      if (f.busy <= 0 && f.moveDir !== 0 && f.moveTarget != null) {
        const speed = f.moveSpeed * (f.moveDir < 0 ? 1.35 : 0.78); // 近づく方が下がるより速い
        const worldDir = (s === 'a') ? (f.moveDir < 0 ? 1 : -1) : (f.moveDir < 0 ? -1 : 1);
        const next = f.x + worldDir * speed * dt;
        const lo = s === 'a' ? ARENA_MIN : e.x + MIN_GAP;
        const hi = s === 'a' ? e.x - MIN_GAP : ARENA_MAX;
        const clamped = clamp(next, lo, hi);
        if ((worldDir > 0 && clamped >= Math.min(hi, f.moveTarget)) || (worldDir < 0 && clamped <= Math.max(lo, f.moveTarget)) || Math.abs(clamped - f.x) < 1e-6) {
          f.x = clamped; f.moveDir = 0; f.moveTarget = null;
        } else {
          f.x = clamped;
        }
      }
    });
    // 重なり防止＆壁制限
    B.a.x = clamp(B.a.x, ARENA_MIN, ARENA_MAX - MIN_GAP);
    B.b.x = clamp(B.b.x, B.a.x + MIN_GAP, ARENA_MAX);
    syncDist(B);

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
    for (const k of Chars.STAT_KEYS) { const v = Number(spec.stats && spec.stats[k]); if (!Number.isFinite(v)) return null; stats[k] = clamp(Math.round(v), 1, 3000); }
    const skills = (Array.isArray(spec.skills) ? spec.skills : []).filter((id) => Skills.BY_ID[id]).slice(0, 12);
    if (!skills.length) return null;
    return { charId: spec.charId, name: String(spec.name || Chars.BY_ID[spec.charId].name).slice(0, 20), stats, skills, fatigue: 0 };
  }
  const slimEvent = (e) => ({ type: e.type, side: e.side, skillId: e.skill && e.skill.id, dmg: e.dmg, dist: e.dist, winner: e.winner, reason: e.reason });
  function snapshot(B, events) {
    const f = (x) => ({ hp: x.hp, guts: Math.round(x.guts * 10) / 10, busy: Math.round(x.busy * 100) / 100, x: Math.round(x.x * 1000) / 1000, moveDir: x.moveDir, mood: x.mood, moodT: x.moodT });
    return { t: Math.round(B.t * 100) / 100, dist: B.dist, posDist: Math.round(B.posDist * 1000) / 1000, a: f(B.a), b: f(B.b), over: B.over, winner: B.winner, reason: B.reason, ev: (events || []).map(slimEvent) };
  }
  function applySnapshot(B, snap) {
    B.t = snap.t; B.dist = snap.dist; B.posDist = snap.posDist != null ? snap.posDist : snap.dist;
    Object.assign(B.a, snap.a); Object.assign(B.b, snap.b);
    const PUSH_SK = { id: 'push', name: 'つきとばし', type: 'pow' };
    snap.ev.forEach((e) => { B.events.push({ ...e, skill: e.skillId === 'push' ? PUSH_SK : (e.skillId ? Skills.BY_ID[e.skillId] : undefined) }); });
    if (snap.over && !B.over) { B.over = true; B.winner = snap.winner; B.reason = snap.reason; }
  }

  const api = { sanitizeSpec, snapshot, applySnapshot, calcHitChance, canMove, gapToDist, RANGE, RANGE_NAMES, MAX_DIST, ARENA_MIN, ARENA_MAX, GUTS_MAX, makeFighter, createBattle, act, step, simulate, aiDecide };
  if (isNode) module.exports = api; else root.PFBattle = api;
})(typeof window !== 'undefined' ? window : globalThis);
