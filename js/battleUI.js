// バトル画面 (リアルタイム3距離)。
// PFBattleUI.start({title, player, enemy, onEnd})                 … CPU戦
// PFBattleUI.startNet({title, role:'host'|'guest', a, b, onEnd})  … 通信対戦 (ホスト権威型)
window.PFBattleUI = (() => {
  const B = PFBattle;
  const $ = (s) => document.querySelector(s);
  const W = 640, H = 300, SNAP_MS = 50;
  let st = null, raf = 0, last = 0;

  function begin(s) {
    st = Object.assign({ intro: 1.4, texts: [], shake: 0, lastDist: -1, ended: false, time: 0, snapAcc: 0, pendingEv: [], net: null, me: 'a' }, s);
    $('#battleTitle').textContent = st.title || 'バトル';
    $('#autoToggle').checked = false; $('#autoLabel').hidden = !!st.net; $('#battleOver').hidden = true;
    PFGo('battle'); buildCommands(true); cancelAnimationFrame(raf); last = performance.now(); raf = requestAnimationFrame(loop);
  }
  function start(opts) {
    begin({ title: opts.title, onEnd: opts.onEnd, b: B.createBattle({ a: opts.player, b: opts.enemy, ai: { a: null, b: opts.enemy.ai || 2 } }) });
  }
  function startNet(opts) {
    const guest = opts.role === 'guest';
    begin({ title: opts.title, onEnd: opts.onEnd, me: guest ? 'b' : 'a', net: { role: opts.role },
      b: B.createBattle({ a: opts.a, b: opts.b, ai: { a: null, b: null } }) });
  }

  // 自分の操作。ゲストはホストへ送信、それ以外は直接エンジンへ。
  function act(action) {
    if (!st || st.b.over || st.intro > 0) return false;
    if (st.net && st.net.role === 'guest') return PFNet.send('input', action);
    return B.act(st.b, st.me, action);
  }
  // ホストが受け取ったゲストの入力
  function remoteInput(action) { if (st && st.net && st.net.role === 'host' && st.intro <= 0 && action && (action.type === 'skill' || action.type === 'move')) B.act(st.b, 'b', { type: action.type, id: action.id, dir: action.dir === -1 ? -1 : 1 }); }
  // ゲストが受け取ったスナップショット
  function remoteState(snap) { if (st && st.net && st.net.role === 'guest') B.applySnapshot(st.b, snap); }
  function remoteLost() { if (st && !st.ended) { st.b.over = true; st.b.winner = st.me; st.b.reason = 'lost'; finish(); } }

  function buildCommands(force) {
    const b = st.b; if (!force && st.lastDist === b.dist) return; st.lastDist = b.dist;
    const sk = b[st.me].skills.filter((s) => s.range === B.RANGE[b.dist]);
    $('#skillBtns').innerHTML = sk.length ? sk.map((s) => `<button class="sk ${s.type}" data-sk="${s.id}">${s.name}<small>${s.type === 'pow' ? '力' : '賢'} ・ ガッツ${s.guts}</small></button>`).join('')
      : '<em>この距離で出せる技がない！ うごこう</em>';
  }
  function updateButtons() {
    const b = st.b, f = b[st.me], can = !b.over && st.intro <= 0 && f.busy <= 0 && !$('#autoToggle').checked;
    document.querySelectorAll('#skillBtns [data-sk]').forEach((el) => { const s = f.skills.find((x) => x.id === el.dataset.sk); el.disabled = !can || f.guts < s.guts; el.classList.toggle('ready', !el.disabled); });
    document.querySelectorAll('#moveBtns button').forEach((el) => { el.disabled = !can; });
  }

  function pushEvents() {
    const b = st.b;
    if (st.net && st.net.role === 'host') st.pendingEv.push(...b.events.map((e) => e)); // 送信用に控える
    b.events.splice(0).forEach((ev) => {
      if (ev.type === 'end') { finish(); return; }
      if (ev.type !== 'hit' && ev.type !== 'crit' && ev.type !== 'miss') return;
      const tgtSide = ev.side === 'a' ? 'b' : 'a';
      st.texts.push({ side: tgtSide, t: 0, text: ev.type === 'miss' ? 'MISS' : (ev.type === 'crit' ? `CRITICAL! ${ev.dmg}` : String(ev.dmg)), color: ev.type === 'miss' ? '#ddd' : (ev.type === 'crit' ? '#ffe14a' : '#ff5a5a'), skill: ev.skill ? ev.skill.name : '' });
      if (ev.type !== 'miss') st.shake = 0.25;
      PFAudio.play(ev.type === 'miss' ? 'miss' : 'hit');
    });
  }

  function finish() {
    if (st.ended) return; st.ended = true; const b = st.b;
    const won = b.winner === st.me;
    $('#battleOverText').textContent = b.winner === 'draw' ? 'ひきわけ…' : (b.reason === 'lost' ? 'あいてがいなくなっちゃった…' : (won ? '🎉 しょうり！' : '😢 まけちゃった…'));
    $('#battleOverSub').textContent = b.reason === 'lost' ? 'つうしんがきれたよ' : (b.reason === 'ko' ? 'KO！' : 'タイムアップ！') + `  のこりHP ${b[st.me].hp} vs ${b[st.me === 'a' ? 'b' : 'a'].hp}`;
    $('#battleOver').hidden = false; PFAudio.play(won ? 'win' : 'lose');
    $('#battleOverBtn').onclick = () => { $('#battleOver').hidden = true; st.onEnd(won); };
  }

  function draw() {
    const cv = $('#battleCanvas'), ctx = cv.getContext('2d'), b = st.b, t = st.time;
    ctx.clearRect(0, 0, W, H);
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#9fdcff'); g.addColorStop(0.65, '#e8f8ff'); g.addColorStop(0.65, '#8fd16a'); g.addColorStop(1, '#5fae48');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.save(); if (st.shake > 0) ctx.translate((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 6);
    const gap = [120, 270, 430][b.dist], cx = W / 2, y = H * 0.68, r = 52;
    const other = st.me === 'a' ? 'b' : 'a'; // 自分はいつも左がわ
    const pos = { [st.me]: cx - gap / 2, [other]: cx + gap / 2 };
    ctx.fillStyle = 'rgba(0,0,0,.18)'; [pos.a, pos.b].forEach((x) => { ctx.beginPath(); ctx.ellipse(x, y + r * 0.9, r * 0.9, 9, 0, 0, Math.PI * 2); ctx.fill(); });
    ['a', 'b'].forEach((s) => {
      const f = b[s]; let mood = f.mood; if (b.over && f.hp <= 0) mood = 'dead'; else if (b.over && b.winner === s) mood = 'happy';
      const dir = s === st.me ? 1 : -1, lunge = f.busy > 0.4 ? 14 * dir : 0;
      FarmRenderer.drawBall(ctx, pos[s] + lunge, y, r, f.charId, { mood, time: t, moving: f.busy > 0.2 });
    });
    st.texts.forEach((x) => { ctx.font = '900 22px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 5; ctx.strokeStyle = '#1a1d26'; const px = pos[x.side], py = y - r - 20 - x.t * 50; ctx.globalAlpha = Math.max(0, 1 - x.t / 1.2); ctx.strokeText(x.text, px, py); ctx.fillStyle = x.color; ctx.fillText(x.text, px, py); ctx.font = '700 12px system-ui'; ctx.fillStyle = '#fff'; ctx.strokeText(x.skill, px, py + 16); ctx.fillText(x.skill, px, py + 16); ctx.globalAlpha = 1; });
    ctx.restore();
    if (st.intro > 0) { ctx.font = '900 54px system-ui'; ctx.textAlign = 'center'; ctx.lineWidth = 8; ctx.strokeStyle = '#1a1d26'; const msg = st.intro > 0.5 ? 'READY?' : 'FIGHT!'; ctx.strokeText(msg, cx, 100); ctx.fillStyle = '#ffe14a'; ctx.fillText(msg, cx, 100); }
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
    $('#distLabel').textContent = `きょり：${B.RANGE_NAMES[B.RANGE[b.dist]]}`;
  }

  function loop(now) {
    if (!st) return; const dt = Math.min(0.05, (now - last) / 1000); last = now; st.time += dt;
    const isGuest = st.net && st.net.role === 'guest';
    if (st.intro > 0) st.intro -= dt;
    else if (!isGuest) { st.b.ai.a = (!st.net && $('#autoToggle').checked) ? 2 : null; B.step(st.b, dt); }
    else { const f = st.b[st.me]; f.busy = Math.max(0, f.busy - dt); f.guts = Math.min(B.GUTS_MAX, f.guts + f.gutsRate * dt); } // ゲストは次のスナップショットまで自分の分だけ滑らかに
    st.texts.forEach((x) => { x.t += dt; }); st.texts = st.texts.filter((x) => x.t < 1.2); st.shake = Math.max(0, st.shake - dt);
    pushEvents();
    if (st.net && st.net.role === 'host') { // ホスト → ゲストへ状態を配信
      st.snapAcc += dt * 1000;
      if ((st.snapAcc >= SNAP_MS || st.b.over) && !st.sentFinal) { st.snapAcc = 0; PFNet.send('state', B.snapshot(st.b, st.pendingEv.splice(0))); if (st.b.over) st.sentFinal = true; }
    }
    buildCommands(); updateButtons(); hud(); draw();
    if (!(st.ended && $('#battleOver').hidden)) raf = requestAnimationFrame(loop);
  }

  function init() {
    $('#moveBtns').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b && st) act({ type: 'move', dir: +b.dataset.dir }); });
    $('#skillBtns').addEventListener('click', (e) => { const b = e.target.closest('[data-sk]'); if (b && st) act({ type: 'skill', id: b.dataset.sk }); });
    document.addEventListener('keydown', (e) => { if (!st || $('#screen-battle').hidden) return; if (e.key === 'ArrowLeft') act({ type: 'move', dir: -1 }); if (e.key === 'ArrowRight') act({ type: 'move', dir: 1 }); const n = +e.key; if (n >= 1 && n <= 9) { const el = document.querySelectorAll('#skillBtns [data-sk]')[n - 1]; if (el) el.click(); } });
  }
  return { init, start, startNet, remoteInput, remoteState, remoteLost, _act: act, _state: () => st };
})();
