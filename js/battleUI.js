// バトル画面 (リアルタイム3距離)。PFBattleUI.start({title, player, enemy, onEnd}) で開始。
window.PFBattleUI = (() => {
  const B = PFBattle;
  const $ = (s) => document.querySelector(s);
  const W = 640, H = 300;
  let st = null, raf = 0, last = 0;

  function start(opts) {
    st = {
      opts, b: B.createBattle({ a: opts.player, b: opts.enemy, ai: { a: null, b: opts.enemy.ai || 2 } }),
      intro: 1.4, texts: [], shake: 0, lastDist: -1, ended: false, time: 0,
    };
    $('#battleTitle').textContent = opts.title || 'バトル';
    $('#autoToggle').checked = false; $('#battleOver').hidden = true;
    PFGo('battle'); buildCommands(true); cancelAnimationFrame(raf); last = performance.now(); raf = requestAnimationFrame(loop);
  }

  function buildCommands(force) {
    const b = st.b; if (!force && st.lastDist === b.dist) return; st.lastDist = b.dist;
    const sk = b.a.skills.filter((s) => s.range === B.RANGE[b.dist]);
    $('#skillBtns').innerHTML = sk.length ? sk.map((s) => `<button class="sk ${s.type}" data-sk="${s.id}">${s.name}<small>${s.type === 'pow' ? '力' : '賢'} ・ ガッツ${s.guts}</small></button>`).join('')
      : '<em>この距離で出せる技がない！ うごこう</em>';
  }
  function updateButtons() {
    const b = st.b, f = b.a, can = !b.over && st.intro <= 0 && f.busy <= 0 && !$('#autoToggle').checked;
    document.querySelectorAll('#skillBtns [data-sk]').forEach((el) => { const s = f.skills.find((x) => x.id === el.dataset.sk); el.disabled = !can || f.guts < s.guts; el.classList.toggle('ready', !el.disabled); });
    document.querySelectorAll('#moveBtns button').forEach((el) => { el.disabled = !can; });
  }

  function pushEvents() {
    const b = st.b;
    b.events.splice(0).forEach((ev) => {
      if (ev.type === 'end') { finish(); return; }
      if (ev.type !== 'hit' && ev.type !== 'crit' && ev.type !== 'miss') return;
      const tgtSide = ev.side === 'a' ? 'b' : 'a';
      st.texts.push({ side: tgtSide, t: 0, text: ev.type === 'miss' ? 'MISS' : (ev.type === 'crit' ? `CRITICAL! ${ev.dmg}` : String(ev.dmg)), color: ev.type === 'miss' ? '#ddd' : (ev.type === 'crit' ? '#ffe14a' : '#ff5a5a'), skill: ev.skill.name });
      if (ev.type !== 'miss') st.shake = 0.25;
      PFAudio && PFAudio.play(ev.type === 'miss' ? 'miss' : 'hit');
    });
  }

  function finish() {
    if (st.ended) return; st.ended = true; const b = st.b;
    const won = b.winner === 'a';
    $('#battleOverText').textContent = b.winner === 'draw' ? 'ひきわけ…' : (won ? '🎉 しょうり！' : '😢 まけちゃった…');
    $('#battleOverSub').textContent = (b.reason === 'ko' ? 'KO！' : 'タイムアップ！') + `  のこりHP ${b.a.hp} vs ${b.b.hp}`;
    $('#battleOver').hidden = false; PFAudio && PFAudio.play(won ? 'win' : 'lose');
    $('#battleOverBtn').onclick = () => { $('#battleOver').hidden = true; st.opts.onEnd(won); };
  }

  function draw() {
    const cv = $('#battleCanvas'), ctx = cv.getContext('2d'), b = st.b, t = st.time;
    ctx.clearRect(0, 0, W, H);
    const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#9fdcff'); g.addColorStop(0.65, '#e8f8ff'); g.addColorStop(0.65, '#8fd16a'); g.addColorStop(1, '#5fae48');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.save(); if (st.shake > 0) ctx.translate((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 6);
    const gap = [120, 270, 430][b.dist], cx = W / 2, y = H * 0.68, r = 52;
    // 距離ガイド
    ctx.fillStyle = 'rgba(0,0,0,.18)'; [[cx - gap / 2], [cx + gap / 2]].forEach(([x]) => { ctx.beginPath(); ctx.ellipse(x, y + r * 0.9, r * 0.9, 9, 0, 0, Math.PI * 2); ctx.fill(); });
    const pos = { a: cx - gap / 2, b: cx + gap / 2 };
    ['a', 'b'].forEach((s) => {
      const f = b[s]; let mood = f.mood; if (b.over && f.hp <= 0) mood = 'dead'; else if (b.over && b.winner === s) mood = 'happy';
      const lunge = f.busy > 0.4 ? (s === 'a' ? 14 : -14) : 0;
      FarmRenderer.drawBall(ctx, pos[s] + lunge, y, r, f.charId, { mood, time: t, moving: f.busy > 0.2 });
    });
    st.texts.forEach((x) => { ctx.font = '900 22px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.lineWidth = 5; ctx.strokeStyle = '#1a1d26'; const px = pos[x.side], py = y - r - 20 - x.t * 50; ctx.globalAlpha = Math.max(0, 1 - x.t / 1.2); ctx.strokeText(x.text, px, py); ctx.fillStyle = x.color; ctx.fillText(x.text, px, py); ctx.font = '700 12px system-ui'; ctx.fillStyle = '#fff'; ctx.strokeText(x.skill, px, py + 16); ctx.fillText(x.skill, px, py + 16); ctx.globalAlpha = 1; });
    ctx.restore();
    if (st.intro > 0) { ctx.font = '900 54px system-ui'; ctx.textAlign = 'center'; ctx.lineWidth = 8; ctx.strokeStyle = '#1a1d26'; const msg = st.intro > 0.5 ? 'READY?' : 'FIGHT!'; ctx.strokeText(msg, cx, 100); ctx.fillStyle = '#ffe14a'; ctx.fillText(msg, cx, 100); }
  }

  function hud() {
    const b = st.b;
    const side = (s, el) => {
      const f = b[s]; $(el).innerHTML = `<div class="hn">${f.name}</div>
        <div class="hbar"><i style="width:${f.hp / f.maxHp * 100}%;background:${f.hp / f.maxHp < 0.3 ? '#e33' : '#43c06b'}"></i><b>${f.hp}/${f.maxHp}</b></div>
        <div class="gbar"><i style="width:${f.guts / B.GUTS_MAX * 100}%"></i><b>ガッツ ${Math.floor(f.guts)}</b></div>`;
    };
    side('a', '#hudA'); side('b', '#hudB');
    $('#battleTimer').textContent = Math.max(0, Math.ceil(b.limit - b.t));
    $('#distLabel').textContent = `きょり：${B.RANGE_NAMES[B.RANGE[b.dist]]}`;
  }

  function loop(now) {
    if (!st) return; const dt = Math.min(0.05, (now - last) / 1000); last = now; st.time += dt;
    if (st.intro > 0) st.intro -= dt; else { st.b.ai.a = $('#autoToggle').checked ? 2 : null; B.step(st.b, dt); }
    st.texts.forEach((x) => { x.t += dt; }); st.texts = st.texts.filter((x) => x.t < 1.2); st.shake = Math.max(0, st.shake - dt);
    pushEvents(); buildCommands(); updateButtons(); hud(); draw();
    if (!(st.ended && $('#battleOver').hidden)) raf = requestAnimationFrame(loop);
  }

  function init() {
    $('#moveBtns').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b && st) B.act(st.b, 'a', { type: 'move', dir: +b.dataset.dir }); });
    $('#skillBtns').addEventListener('click', (e) => { const b = e.target.closest('[data-sk]'); if (b && st) B.act(st.b, 'a', { type: 'skill', id: b.dataset.sk }); });
    document.addEventListener('keydown', (e) => { if (!st || $('#screen-battle').hidden) return; if (e.key === 'ArrowLeft') B.act(st.b, 'a', { type: 'move', dir: -1 }); if (e.key === 'ArrowRight') B.act(st.b, 'a', { type: 'move', dir: 1 }); const n = +e.key; if (n >= 1 && n <= 9) { const el = document.querySelectorAll('#skillBtns [data-sk]')[n - 1]; if (el) el.click(); } });
  }
  return { init, start, _state: () => st };
})();
