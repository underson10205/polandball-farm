// バトル画面 (リアルタイム3距離・命中率表示・技アニメーション付き)
// PFBattleUI.start({title, player, enemy, onEnd})                 … CPU戦
// PFBattleUI.startNet({title, role:'host'|'guest', a, b, onEnd})  … 通信対戦 (ホスト権威型)
window.PFBattleUI = (() => {
  const B = PFBattle;
  const $ = (s) => document.querySelector(s);
  const W = 640, H = 300, SNAP_MS = 50;
  let st = null, raf = 0, last = 0;

  function begin(s) {
    st = Object.assign({ intro: 1.4, texts: [], anims: [], shake: 0, lastDist: -1, ended: false, time: 0, snapAcc: 0, pendingEv: [], net: null, me: 'a', banner: null }, s);
    $('#battleTitle').textContent = st.title || 'バトル';
    $('#autoToggle').checked = false; $('#autoLabel').hidden = !!st.net; $('#battleOver').hidden = true;
    PFGo('battle');
    PFAudio.playBgm((st.net || /決勝|S級|A級|四天王|レジェンド/.test(st.title || '')) ? 'battle_boss' : 'battle');
    buildCommands(true); cancelAnimationFrame(raf); last = performance.now(); raf = requestAnimationFrame(loop);
  }
  function start(opts) {
    begin({ title: opts.title, onEnd: opts.onEnd, b: B.createBattle({ a: opts.player, b: opts.enemy, ai: { a: null, b: opts.enemy.ai || 2 } }) });
  }
  function startNet(opts) {
    const guest = opts.role === 'guest';
    begin({ title: opts.title, onEnd: opts.onEnd, me: guest ? 'b' : 'a', net: { role: opts.role },
      b: B.createBattle({ a: opts.a, b: opts.b, ai: { a: null, b: null } }) });
  }

  function act(action) {
    if (!st || st.b.over || st.intro > 0) return false;
    if (st.net && st.net.role === 'guest') return PFNet.send('input', action);
    return B.act(st.b, st.me, action);
  }
  function remoteInput(action) { if (st && st.net && st.net.role === 'host' && st.intro <= 0 && action && (action.type === 'skill' || action.type === 'move' || action.type === 'push')) B.act(st.b, 'b', { type: action.type, id: action.id, dir: action.dir === -1 ? -1 : 1 }); }
  function remoteState(snap) { if (st && st.net && st.net.role === 'guest') B.applySnapshot(st.b, snap); }
  function remoteLost() { if (st && !st.ended) { st.b.over = true; st.b.winner = st.me; st.b.reason = 'lost'; finish(); } }

  function buildCommands(force) {
    const b = st.b; if (!force && st.lastDist === b.dist) return; st.lastDist = b.dist;
    const other = st.me === 'a' ? 'b' : 'a';
    const out = b.dist >= 4;
    const curRange = out ? null : B.RANGE[b.dist];
    const sk = out ? [] : b[st.me].skills.filter((s) => s.range === curRange);
    $('#skillBtns').innerHTML = sk.length ? sk.map((s, i) => `<button class="sk ${s.type}" data-sk="${s.id}">[${i + 1}] ${s.name}<small>${s.type === 'pow' ? '力' : '賢'}・ガッツ${s.guts}・<span class="hit">命中--%</span></small></button>`).join('')
      : (out ? '<em>範囲外！ おたがい技がとどかない（ちかづこう！）</em>' : '<em>この距離で出せる技がない！ うごこう</em>');
    const osk = out ? [] : b[other].skills.filter((s) => s.range === curRange);
    $('#oppSkills').innerHTML = osk.length ? osk.map((s) => `<div class="osk ${s.type}" data-osk="${s.id}"><b>${s.name}</b><small>ガッツ${s.guts}・<span class="hit">命中--%</span></small></div>`).join('')
      : `<em style="font-size:11px;color:#777">${out ? '範囲外（技とどかない）' : 'この距離の技なし'}</em>`;
  }
  function updateButtons() {
    const b = st.b, f = b[st.me], e = b[st.me === 'a' ? 'b' : 'a'];
    const can = !b.over && st.intro <= 0 && f.busy <= 0 && !$('#autoToggle').checked;
    document.querySelectorAll('#skillBtns [data-sk]').forEach((el) => {
      const s = f.skills.find((x) => x.id === el.dataset.sk);
      if (!s) return;
      el.disabled = !can || f.guts < s.guts;
      el.classList.toggle('ready', !el.disabled);
      const hitEl = el.querySelector('.hit');
      if (hitEl) hitEl.textContent = `命中${B.calcHitChance(f, e, s)}%`;
    });
    document.querySelectorAll('#moveBtns button').forEach((el) => { el.disabled = !can || (el.dataset.push ? b.dist !== 0 : !B.canMove(b, st.me, +el.dataset.dir)); });
    document.querySelectorAll('#oppSkills [data-osk]').forEach((el) => {
      const s = e.skills.find((x) => x.id === el.dataset.osk);
      if (!s) return;
      el.classList.toggle('ready', !b.over && e.guts >= s.guts);
      const hitEl = el.querySelector('.hit');
      if (hitEl) hitEl.textContent = `命中${B.calcHitChance(e, f, s)}%`;
    });
  }

  function pushEvents() {
    const b = st.b;
    if (st.net && st.net.role === 'host') st.pendingEv.push(...b.events.map((e) => e));
    b.events.splice(0).forEach((ev) => {
      if (ev.type === 'end') { finish(); return; }
      if (ev.type === 'push_hit' || ev.type === 'push_miss') {
        const tgtSide = ev.side === 'a' ? 'b' : 'a';
        const ok = ev.type === 'push_hit';
        st.anims.push({ side: ev.side, tgt: tgtSide, skillId: 'tackle', skillType: 'pow', hit: ok, crit: false, t: 0, dur: 0.55 });
        st.banner = { text: `${b[ev.side].name} の つきとばし！`, color: '#ffca3a', t: 0, dur: 1.0 };
        st.texts.push({ side: tgtSide, t: 0, delay: 0.2, text: ok ? 'ふきとばした！' : 'しっぱい！', color: ok ? '#ffe14a' : '#ddd', skill: 'つきとばし' });
        if (ok) st.shake = 0.22;
        PFAudio.play(ok ? 'hit' : 'miss');
        return;
      }
      if (ev.type !== 'hit' && ev.type !== 'crit' && ev.type !== 'miss') return;
      const tgtSide = ev.side === 'a' ? 'b' : 'a';
      const sk = ev.skill || { id: 'tackle', name: '', type: 'pow' };
      const dur = (sk.id === 'galaxy' || sk.id === 'meteor' || sk.id === 'slam') ? 0.95 : 0.72;
      st.anims.push({ side: ev.side, tgt: tgtSide, skillId: sk.id, skillType: sk.type, fx: sk.fx || null, range: sk.range || 'close', hit: ev.type !== 'miss', crit: ev.type === 'crit', t: 0, dur });
      st.banner = { text: `${b[ev.side].name} の ${sk.name}！`, color: sk.type === 'pow' ? '#ff6b6b' : '#4da6ff', t: 0, dur: 1.2 };
      st.texts.push({ side: tgtSide, t: 0, delay: dur * 0.42, text: ev.type === 'miss' ? 'MISS!' : (ev.type === 'crit' ? `CRITICAL! ${ev.dmg}` : `-${ev.dmg}`), color: ev.type === 'miss' ? '#ffffff' : (ev.type === 'crit' ? '#ffe14a' : '#ff4d4d'), skill: ev.type === 'miss' ? 'かわした！' : sk.name });
      if (ev.type !== 'miss') st.shake = 0.28;
      PFAudio.play(ev.type === 'miss' ? 'miss' : 'hit');
    });
  }

  function finish() {
    if (st.ended) return; st.ended = true; const b = st.b;
    const won = b.winner === st.me;
    $('#battleOverText').textContent = b.winner === 'draw' ? 'ひきわけ…' : (b.reason === 'lost' ? 'あいてがいなくなっちゃった…' : (won ? '🎉 しょうり！' : '😢 まけちゃった…'));
    $('#battleOverSub').textContent = b.reason === 'lost' ? 'つうしんがきれたよ' : (b.reason === 'ko' ? 'KO！' : 'タイムアップ！') + `  のこりHP ${b[st.me].hp} vs ${b[st.me === 'a' ? 'b' : 'a'].hp}`;
    $('#battleOver').hidden = false; if (won) PFAudio.playBgm('victory', false); PFAudio.play(won ? 'win' : 'lose');
    $('#battleOverBtn').onclick = () => { $('#battleOver').hidden = true; st.onEnd(won); };
  }

  // 技ごとのボール移動・回転オフセット
  function ballAnimTransform(side, basePos) {
    let dx = 0, dy = 0, rot = 0, flash = 0;
    const other = side === 'a' ? 'b' : 'a';
    const toward = basePos[other] - basePos[side];
    for (const a of st.anims) {
      const p = Math.min(1, a.t / a.dur);
      if (a.side === side) {
        const rush = p < 0.48 ? Math.sin((p / 0.48) * Math.PI * 0.5) : Math.max(0, 1 - (p - 0.48) / 0.52);
        if (a.skillId === 'tackle' || a.skillId === 'charge') {
          dx += toward * 0.65 * rush;
        } else if (a.skillId === 'headbutt') {
          dx += toward * 0.68 * rush;
          dy -= Math.sin(p * Math.PI) * 58;
        } else if (a.skillId === 'rolling') {
          dx += toward * 0.72 * rush;
          rot += p * Math.PI * 6 * (toward >= 0 ? 1 : -1);
        } else if (a.skillId === 'slam' || a.skillId === 'meteor') {
          dx += toward * 0.78 * (p < 0.55 ? p / 0.55 : Math.max(0, 1 - (p - 0.55) / 0.45));
          dy -= Math.sin(Math.min(1, p / 0.6) * Math.PI) * 115;
        } else {
          // 賢さ技: 少し溜めて前に押し出す
          dx += (p < 0.3 ? -14 * (p / 0.3) : 12 * Math.max(0, 1 - (p - 0.3) / 0.5)) * (toward >= 0 ? 1 : -1);
        }
      } else if (a.tgt === side && p > 0.38) {
        const hp = (p - 0.38) / 0.62;
        if (a.hit) {
          // ヒット時のノックバック＆フラッシュ
          dx -= Math.sin(hp * Math.PI) * 24 * (toward >= 0 ? 1 : -1);
          flash = Math.max(flash, hp < 0.45 ? 1 : 0);
        } else {
          // MISS時はぴょんとジャンプして回避！
          dy -= Math.sin(hp * Math.PI) * 52;
        }
      }
    }
    return { dx, dy, rot, flash };
  }

  // 技ごとのCanvas2Dエフェクト
  function drawSkillAnim(ctx, a, pos, y, r) {
    const p = Math.min(1, a.t / a.dur);
    const sx = pos[a.side], tx = pos[a.tgt], dir = tx >= sx ? 1 : -1;
    const impact = p > 0.42;
    const ip = Math.max(0, (p - 0.42) / 0.58);
    ctx.save();

    if (a.fx) {
      // 国別固有技の風刺絵文字アニメーション（飛翔＋着弾炸裂！）
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      if (!impact) {
        const fp = p / 0.42;
        const fxX = sx + (tx - sx) * fp;
        const fxY = y - Math.sin(fp * Math.PI) * (a.range === 'far' ? 70 : 34);
        ctx.font = `${Math.round(36 + fp * 24)}px system-ui, "Noto Color Emoji", sans-serif`;
        ctx.save(); ctx.translate(fxX, fxY); ctx.rotate(fp * Math.PI * 2 * dir); ctx.fillText(a.fx, 0, 0); ctx.restore();
      } else {
        ctx.globalAlpha = Math.max(0, 1 - ip);
        ctx.font = `${Math.round(52 - ip * 16)}px system-ui, "Noto Color Emoji", sans-serif`;
        for (let i = 0; i < 4; i++) {
          const ang = (i / 4) * Math.PI * 2 + ip * 2;
          const dist = 16 + ip * 62;
          ctx.fillText(a.fx, tx + Math.cos(ang) * dist, y + Math.sin(ang) * dist * 0.7);
        }
        ctx.globalAlpha = 1;
      }
    } else if (a.skillId === 'galaxy') {
      // 星空暗転＋虹色極太レーザー
      ctx.fillStyle = `rgba(10, 14, 42, ${Math.sin(p * Math.PI) * 0.55})`;
      ctx.fillRect(0, 0, W, H);
      if (p > 0.2) {
        const bw = Math.sin(Math.min(1, (p - 0.2) / 0.7) * Math.PI) * 44;
        const colors = ['#ff4fd8', '#ffe14a', '#4df0ff', '#ffffff'];
        colors.forEach((col, i) => {
          ctx.strokeStyle = col; ctx.lineWidth = Math.max(2, bw * (1 - i * 0.22));
          ctx.beginPath(); ctx.moveTo(sx + dir * r * 0.6, y); ctx.lineTo(tx, y); ctx.stroke();
        });
      }
    } else if (a.skillId === 'beam') {
      const lp = Math.min(1, p / 0.45);
      const ex = sx + (tx - sx) * lp;
      ctx.strokeStyle = 'rgba(77, 166, 255, 0.55)'; ctx.lineWidth = 24 * (1 - ip * 0.7);
      ctx.beginPath(); ctx.moveTo(sx + dir * r * 0.6, y); ctx.lineTo(ex, y); ctx.stroke();
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 10 * (1 - ip * 0.7);
      ctx.beginPath(); ctx.moveTo(sx + dir * r * 0.6, y); ctx.lineTo(ex, y); ctx.stroke();
    } else if (a.skillId === 'spark') {
      // 稲妻ジグザグ
      ctx.strokeStyle = '#ffe14a'; ctx.lineWidth = 5; ctx.shadowColor = '#ffaa00'; ctx.shadowBlur = 10;
      ctx.beginPath(); ctx.moveTo(sx + dir * r * 0.5, y - 10);
      const steps = 6;
      for (let i = 1; i <= steps; i++) {
        const f = i / steps * Math.min(1, p / 0.5);
        ctx.lineTo(sx + (tx - sx) * f, y - 10 + (i % 2 ? -22 : 22) * (1 - f * 0.5));
      }
      ctx.stroke();
    } else if (a.skillId === 'flag_wave') {
      // 3重波動リング
      for (let i = 0; i < 3; i++) {
        const wp = Math.max(0, Math.min(1, p * 1.4 - i * 0.16));
        if (wp <= 0 || wp >= 1) continue;
        const wx = sx + (tx - sx) * wp;
        ctx.strokeStyle = ['#ff595e', '#ffca3a', '#1982c4'][i]; ctx.lineWidth = 6 * (1 - wp * 0.5);
        ctx.beginPath(); ctx.ellipse(wx, y, 16 + wp * 26, 36 + wp * 20, 0, 0, Math.PI * 2); ctx.stroke();
      }
    } else if (a.skillId === 'history') {
      // 本・巻物が相手を包む
      ctx.font = '28px system-ui, "Noto Color Emoji", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      for (let i = 0; i < 4; i++) {
        const ang = p * Math.PI * 4 + i * Math.PI / 2;
        const rad = 52 * (1 - Math.abs(p - 0.5));
        ctx.fillText(i % 2 ? '📜' : '📖', tx + Math.cos(ang) * rad, y + Math.sin(ang) * rad * 0.65);
      }
    } else if (a.skillId === 'treaty') {
      // 巨大スタンプ拳が飛ぶ
      const fp = Math.min(1, p / 0.5);
      const fx = sx + (tx - sx) * fp;
      ctx.font = `${Math.round(36 + fp * 28)}px system-ui, "Noto Color Emoji", sans-serif`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('✊', fx, y - 6);
    } else if (a.skillId === 'meteor') {
      // 炎の隕石＆着弾爆発
      if (!impact) {
        const mp = p / 0.42;
        const mx = sx + (tx - sx) * mp, my = y - 130 * Math.sin(mp * Math.PI * 0.9);
        ctx.fillStyle = 'rgba(255, 110, 30, 0.75)';
        ctx.beginPath(); ctx.arc(mx, my, 34, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff176';
        ctx.beginPath(); ctx.arc(mx, my, 18, 0, Math.PI * 2); ctx.fill();
      }
    } else if (a.skillId === 'charge' || a.skillId === 'rolling') {
      // スピード線
      ctx.strokeStyle = a.skillId === 'charge' ? 'rgba(255,80,40,0.7)' : 'rgba(255,255,255,0.75)';
      ctx.lineWidth = 4;
      for (let i = -2; i <= 2; i++) {
        const ly = y + i * 14;
        ctx.beginPath(); ctx.moveTo(sx, ly); ctx.lineTo(sx + (tx - sx) * Math.min(1, p * 1.6), ly); ctx.stroke();
      }
    }

    // ヒット時の衝撃リング＆火花（全技共通の気持ちいい手応え）
    if (impact && a.hit) {
      const rad = 18 + ip * (a.crit ? 82 : 58);
      ctx.globalAlpha = Math.max(0, 1 - ip);
      ctx.strokeStyle = a.crit ? '#ffe14a' : (a.skillType === 'pow' ? '#ff6b4a' : '#4da6ff');
      ctx.lineWidth = a.crit ? 9 : 6;
      if (a.skillId === 'slam') {
        ctx.beginPath(); ctx.ellipse(tx, y + r * 0.8, rad * 1.4, rad * 0.35, 0, 0, Math.PI * 2); ctx.stroke();
      } else {
        ctx.beginPath(); ctx.arc(tx, y, rad, 0, Math.PI * 2); ctx.stroke();
      }
      // 飛び散る星・火花
      const sparks = a.crit ? 8 : 5;
      ctx.fillStyle = a.crit ? '#ffe14a' : '#ffffff';
      for (let i = 0; i < sparks; i++) {
        const ang = (i / sparks) * Math.PI * 2 + ip * 1.5;
        ctx.beginPath(); ctx.arc(tx + Math.cos(ang) * rad * 0.95, y + Math.sin(ang) * rad * 0.95, 5 * (1 - ip), 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.restore();
  }

  function draw() {
    const cv = $('#battleCanvas'), ctx = cv.getContext('2d'), b = st.b, t = st.time;
    ctx.clearRect(0, 0, W, H);
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#9fdcff'); g.addColorStop(0.65, '#e8f8ff'); g.addColorStop(0.65, '#8fd16a'); g.addColorStop(1, '#5fae48');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.save(); if (st.shake > 0) ctx.translate((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 6);
    const cx = W / 2, y = H * 0.68, r = 50;
    const other = st.me === 'a' ? 'b' : 'a';
    const pad = 74, span = W - pad * 2;
    // コロシアムの左右の壁（石柱＋柵）
    ctx.fillStyle = '#d7ccc8'; ctx.strokeStyle = '#5d4037'; ctx.lineWidth = 3;
    ctx.fillRect(0, 70, 26, H - 70); ctx.strokeRect(0, 70, 26, H - 70);
    ctx.fillRect(W - 26, 70, 26, H - 70); ctx.strokeRect(W - 26, 70, 26, H - 70);
    ctx.fillStyle = '#bcaaa4';
    ctx.fillRect(0, 62, 32, 12); ctx.strokeRect(0, 62, 32, 12);
    ctx.fillRect(W - 32, 62, 32, 12); ctx.strokeRect(W - 32, 62, 32, 12);
    const toCanvasX = (worldX) => pad + ((st.me === 'a' ? worldX : (B.ARENA_MAX - worldX)) / B.ARENA_MAX) * span;
    const pos = { a: toCanvasX(b.a.x), b: toCanvasX(b.b.x) };

    // 影
    ctx.fillStyle = 'rgba(0,0,0,.18)'; [pos.a, pos.b].forEach((x) => { ctx.beginPath(); ctx.ellipse(x, y + r * 0.9, r * 0.9, 9, 0, 0, Math.PI * 2); ctx.fill(); });

    // ボール描画（アニメーションオフセット付き）
    ['a', 'b'].forEach((s) => {
      const f = b[s]; let mood = f.mood; if (b.over && f.hp <= 0) mood = 'dead'; else if (b.over && b.winner === s) mood = 'happy';
      const tr = ballAnimTransform(s, pos);
      ctx.save();
      ctx.translate(pos[s] + tr.dx, y + tr.dy);
      if (tr.rot) ctx.rotate(tr.rot);
      FarmRenderer.drawBall(ctx, 0, 0, r, f.charId, { mood, time: t, moving: f.moveDir !== 0 || f.busy > 0.2, hitFlash: tr.flash });
      ctx.restore();
    });

    // 技エフェクト
    st.anims.forEach((a) => drawSkillAnim(ctx, a, pos, y, r));

    // ダメージ / MISS テキスト
    st.texts.forEach((x) => {
      const vt = x.t - (x.delay || 0);
      if (vt < 0) return;
      ctx.font = '900 24px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 5; ctx.strokeStyle = '#1a1d26';
      const px = pos[x.side], py = y - r - 24 - vt * 44;
      ctx.globalAlpha = Math.max(0, 1 - vt / 1.15);
      ctx.strokeText(x.text, px, py); ctx.fillStyle = x.color; ctx.fillText(x.text, px, py);
      ctx.font = '700 13px system-ui'; ctx.fillStyle = '#fff'; ctx.strokeText(x.skill, px, py + 17); ctx.fillText(x.skill, px, py + 17);
      ctx.globalAlpha = 1;
    });

    // 技名バナー
    if (st.banner) {
      const bp = st.banner.t / st.banner.dur;
      ctx.globalAlpha = bp > 0.75 ? (1 - bp) / 0.25 : 1;
      ctx.fillStyle = 'rgba(26,29,38,0.82)'; ctx.beginPath(); ctx.roundRect(cx - 170, 12, 340, 32, 16); ctx.fill();
      ctx.font = '900 16px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.fillStyle = st.banner.color;
      ctx.fillText(st.banner.text, cx, 33); ctx.globalAlpha = 1;
    }

    ctx.restore();
    if (st.intro > 0) { ctx.font = '900 54px system-ui'; ctx.textAlign = 'center'; ctx.lineWidth = 8; ctx.strokeStyle = '#1a1d26'; const msg = st.intro > 0.5 ? 'READY?' : 'FIGHT!'; ctx.strokeText(msg, cx, 110); ctx.fillStyle = '#ffe14a'; ctx.fillText(msg, cx, 110); }
  }

  function hud() {
    const b = st.b, other = st.me === 'a' ? 'b' : 'a';
    const side = (s, el) => {
      const f = b[s]; $(el).innerHTML = `<div class="hn">${f.name}${s === st.me && st.net ? ' (あなた)' : ''}</div>
        <div class="hbar"><i style="width:${f.hp / f.maxHp * 100}%;background:${f.hp / f.maxHp < 0.3 ? '#e33' : '#43c06b'}"></i><b>${f.hp}/${f.maxHp}</b></div>
        <div class="gbar"><i style="width:${f.guts / B.GUTS_MAX * 100}%"></i><b>ガッツ ${Math.floor(f.guts)}</b></div>`;
    };
    side(st.me, '#hudA'); side(other, '#hudB');
    $('#battleTimer').textContent = Math.max(0, Math.ceil(b.limit - b.t));
    $('#distLabel').textContent = b.dist >= 4 ? 'きょり：範囲外 〇〇〇〇×' : (`きょり：${B.RANGE_NAMES[B.RANGE[b.dist]]} ` + ['①','②','③','④'].map((n, i) => i === b.dist ? '●' : '○').join(''));
  }

  function loop(now) {
    if (!st) return; const dt = Math.min(0.05, (now - last) / 1000); last = now; st.time += dt;
    const isGuest = st.net && st.net.role === 'guest';
    if (st.intro > 0) st.intro -= dt;
    else if (!isGuest) { st.b.ai.a = (!st.net && $('#autoToggle').checked) ? 2 : null; B.step(st.b, dt); }
    else { const f = st.b[st.me]; f.busy = Math.max(0, f.busy - dt); f.guts = Math.min(B.GUTS_MAX, f.guts + f.gutsRate * dt); }
    st.anims.forEach((a) => { a.t += dt; }); st.anims = st.anims.filter((a) => a.t < a.dur);
    st.texts.forEach((x) => { x.t += dt; }); st.texts = st.texts.filter((x) => x.t < 1.2 + (x.delay || 0));
    if (st.banner) { st.banner.t += dt; if (st.banner.t >= st.banner.dur) st.banner = null; }
    st.shake = Math.max(0, st.shake - dt);
    pushEvents();
    if (st.net && st.net.role === 'host') {
      st.snapAcc += dt * 1000;
      if ((st.snapAcc >= SNAP_MS || st.b.over) && !st.sentFinal) { st.snapAcc = 0; PFNet.send('state', B.snapshot(st.b, st.pendingEv.splice(0))); if (st.b.over) st.sentFinal = true; }
    }
    buildCommands(); updateButtons(); hud(); draw();
    if (!(st.ended && $('#battleOver').hidden)) raf = requestAnimationFrame(loop);
  }

  function init() {
    $('#moveBtns').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b || !st) return; if (b.dataset.push) act({ type: 'push' }); else act({ type: 'move', dir: +b.dataset.dir }); });
    $('#skillBtns').addEventListener('click', (e) => { const b = e.target.closest('[data-sk]'); if (b && st) act({ type: 'skill', id: b.dataset.sk }); });
    document.addEventListener('keydown', (e) => {
      if (!st || !$('#screen-battle').classList.contains('show')) return;
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA')) return;
      const k = e.key.toLowerCase();
      if (k === 'a' || e.key === 'ArrowLeft') { e.preventDefault(); act({ type: 'move', dir: 1 }); } // 左へ下がる(はなれる)
      else if (k === 'd' || e.key === 'ArrowRight') { e.preventDefault(); act({ type: 'move', dir: -1 }); } // 右へ進む(ちかづく)
      else if (k === 's' || e.code === 'Space' || e.key === ' ') { e.preventDefault(); act({ type: 'push' }); } // つきとばし
      else if (e.key >= '1' && e.key <= '9') { const el = document.querySelectorAll('#skillBtns [data-sk]')[Number(e.key) - 1]; if (el && !el.disabled) el.click(); }
    });
  }

  // ③ 戦闘前に自分と相手のステータス・ガッツ回復・技を確認するモーダル
  function previewAndStart(opts) {
    const chA = PFChars.BY_ID[opts.player.charId], chB = PFChars.BY_ID[opts.enemy.charId];
    const renderSide = (spec, ch, label) => {
      const skHtml = (spec.skills || []).map((id) => {
        const sk = PFSkills.BY_ID[id];
        return sk ? `<span class="chip ${sk.type}">${sk.name}<small>(${B.RANGE_NAMES[sk.range]})</small></span>` : '';
      }).join('');
      const stHtml = PFChars.STAT_KEYS.map((k) => `<div class="pstat"><span>${PFChars.STAT_NAMES[k]}</span><b>${spec.stats[k]}</b></div>`).join('');
      return `<div class="preCol">
        <div class="preLabel">${label}</div>
        <canvas class="preCv" data-cid="${spec.charId}" width="110" height="110"></canvas>
        <div class="preName">${spec.name || ch.name} <span class="rk" style="background:${PFChars.RANK_COLORS[ch.rank]}">${ch.rank}</span></div>
        <div class="preGuts">⚡ガッツ回復: <b>${ch.gutsSpeed.toFixed(1)}/秒</b> (${ch.gutsSpeedLabel})</div>
        ${stHtml}
        <div class="preSkills">${skHtml}</div>
      </div>`;
    };
    $('#modalCard').innerHTML = `<h2 style="text-align:center">⚔️ ${opts.title || 'たいせん'}</h2>
      <div class="preGrid">${renderSide(opts.player, chA, 'あなた')}${renderSide(opts.enemy, chB, 'あいて')}</div>
      <div style="display:flex;gap:8px;justify-content:center;margin-top:10px">
        <button id="preFightBtn" class="big" style="flex:1">たたかう！</button>
        ${opts.onCancel ? '<button id="preCancelBtn" class="close" style="margin:0">やめる</button>' : ''}
      </div>`;
    $('#modalCard').querySelectorAll('.preCv').forEach((cv) => FarmRenderer.renderToCanvas(cv, cv.dataset.cid, 'normal', 0.3));
    $('#modal').hidden = false;
    $('#preFightBtn').onclick = () => { $('#modal').hidden = true; start(opts); };
    if (opts.onCancel) $('#preCancelBtn').onclick = () => { $('#modal').hidden = true; opts.onCancel(); };
  }

  return { init, start, previewAndStart, startNet, remoteInput, remoteState, remoteLost, _act: act, _state: () => st };
})();
