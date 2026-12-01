// 牧場・育成画面
window.PFRanch = (() => {
  const { BY_ID, RANK_COLORS, STAT_KEYS, STAT_NAMES, CHARACTERS } = PFChars;
  const F = PFFarm, X = PFExplore;
  const $ = (s) => document.querySelector(s);
  const rng = Math.random;
  let G = PFStorage.load();
  let tempMood = null, tempMoodUntil = 0, logLines = [], lastGains = {}, lastToast = null, trainAnim = null;

  const save = () => PFStorage.save(G);
  function log(msgs) { logLines = [...msgs.slice().reverse(), ...logLines].slice(0, 40); renderLog(); }
  function renderLog() { $('#ranchLog').innerHTML = logLines.map((l) => `<div>${l}</div>`).join(''); }
  const bar = (v, max, color) => `<div class="bar"><i style="width:${Math.min(100, v / max * 100)}%;${color ? 'background:' + color : ''}"></i></div>`;

  function render() {
    save();
    $('#ranchPick').hidden = !!G.ranch; $('#ranchMain').hidden = !G.ranch;
    if (!G.ranch) return renderPick();
    const m = G.ranch, ch = BY_ID[m.charId], cal = F.calendar(m.week), st = F.stageOf(m);
    if ($('#screen-ranch').classList.contains('show') && $('#modal').hidden) PFAudio.playBgm(PFAudio.ranchTrackForMonth(cal.month));
    $('#rInfo').innerHTML = `<div class="rname">${m.name} <span class="rk" style="background:${RANK_COLORS[ch.rank]}">${ch.rank}</span></div>
      <div>${cal.year}ねん${cal.month}がつ${cal.weekInMonth}しゅうめ ・ ${st.name}（${ch.growthTypeName}）</div>
      <div class="stat"><span>じゅみょう</span>${bar(m.week, m.lifespan, '#7bd88f')}<b>${m.week}/${m.lifespan}</b></div>
      <div>💰 ${G.money}G ${m.injured ? `<b class="warn">🤕ケガ(あと${m.injured}しゅう)</b>` : ''} ${m.charm ? '🍀おまもり' : ''} ${m.invite ? '🗺️招待状あり' : ''}</div>`;
    const toastHtml = lastToast ? `<div class="rToast ${lastToast.kind || ''}">${lastToast.text}</div>` : '';
    $('#rStats').innerHTML = toastHtml + STAT_KEYS.map((k) => {
      const d = lastGains[k];
      const delta = d ? `<em class="delta ${d > 0 ? 'up' : 'dn'}">${d > 0 ? '+' + d : d}</em>` : '';
      const sg = ch.statGrowth[k];
      return `<div class="stat"><span>${STAT_NAMES[k]} <i class="gr" style="background:${PFChars.STAT_GROWTH_COLOR[sg]}" title="${PFChars.STAT_GROWTH_DESC[sg]}">${sg}</i></span>${bar(m.stats[k], 2000)}<b>${m.stats[k]}</b>${delta}</div>`;
    }).join('') +
      `<div class="stat"><span>ガッツ回復</span>${bar(ch.gutsSpeed, 5.2, '#4da6ff')}<b style="width:auto">${ch.gutsSpeed.toFixed(1)}/秒(${ch.gutsSpeedLabel}・固定)</b></div>` +
      `<div class="skills">${F.getEquippedSkills(m).map((id) => { const s = PFSkills.BY_ID[id]; return `<span class="chip ${s.type}">${s.name}</span>`; }).join('')} <button id="skillSetBtn" class="miniBtn" type="button">🔧 技セット(${F.getEquippedSkills(m).length}/${m.skills.length})</button></div>`;
    const dis = m.injured ? 'disabled' : '';
    $('#cLight').innerHTML = F.LIGHT.map((t) => `<button ${dis} data-t="${t.id}">${t.name}<small>${STAT_NAMES[t.main]}</small></button>`).join('');
    $('#cHeavy').innerHTML = F.HEAVY.map((t) => `<button class="heavy" ${dis} data-t="${t.id}">${t.name}<small>${STAT_NAMES[t.main]}↑${STAT_NAMES[t.down]}↓</small></button>`).join('');
    $('#cOther').innerHTML = `<button data-act="rest">やすむ<small>1しゅうやすむ</small></button>`;
    $('#cCamp').innerHTML = PFSkills.TRAINING_CAMPS.map((c) => `<button ${dis} data-camp="${c.id}">${c.name}<small>${c.cost}G・4しゅう</small></button>`).join('');
    $('#cExplore').innerHTML = `<button ${m.invite && !m.injured ? '' : 'disabled'} data-act="explore">たんけんにいく<small>${m.invite ? '2しゅう' : '招待状なし(春・秋にとどく)'}</small></button>`;
    const avail = PFTournament.cupAvailable(m);
    const myRank = m.cupRank || 0, myWon = m.wonCups || [];
    $('#cCup').innerHTML = PFTournament.CUPS.map((c, i) => {
      const unlocked = i <= myRank;
      const canGo = avail && unlocked;
      const sub = !unlocked ? `🔒 ${PFTournament.CUPS[i - 1].name}ゆうしょうでかいほう` : `しょうきん${c.prize}G${avail ? '' : '・つぎは4しゅうめ'}`;
      return `<button ${canGo ? '' : 'disabled'} data-cup="${i}">${c.name}${myWon.includes(c.rank) ? ' 🏆' : ''}<small>${sub}</small></button>`;
    }).join('');
    const inv = Object.entries(G.items).filter(([id, n]) => n > 0 && F.ITEMS[id]);
    $('#cShop').innerHTML = [...Object.keys(F.STAT_ITEMS), 'medicine', 'charm'].map((id) => `<button data-buy="${id}">${F.ITEMS[id].name}<small>${F.ITEMS[id].price}G ${F.ITEMS[id].desc}</small></button>`).join('');
    const itemDis = m.itemUsedWeek === m.week ? 'disabled' : '';
    $('#cItems').innerHTML = inv.length ? inv.map(([id, n]) => `<button ${itemDis} data-use="${id}">${F.ITEMS[id].name} ×${n}<small>${itemDis ? 'こんしゅうはもうつかったよ' : F.ITEMS[id].desc}</small></button>` +
      (id === 'ancient_gem' ? `<button data-sell="1">ほうせきをうる<small>+${F.ITEMS.ancient_gem.sell}G</small></button>` : '')).join('') : '<em>アイテムなし</em>';
  }

  function renderPick() {
    const g = $('#pickGrid'); g.innerHTML = '';
    CHARACTERS.filter((c) => c.selectable).forEach((c) => {
      const d = document.createElement('div'); d.className = 'tile';
      const cv = document.createElement('canvas'); cv.width = cv.height = 140; FarmRenderer.renderToCanvas(cv, c.id, 'normal', 0.3);
      d.appendChild(cv); d.insertAdjacentHTML('beforeend', `<div class="nm">${c.name}</div><small>${c.profileName}</small>`);
      d.onclick = () => { if (confirm(`${c.name}をそだてる？`)) { const r = F.startRanch(G, c.id, rng); logLines = []; lastGains = {}; lastToast = { text: r.msgs[0], kind: '' }; log(r.msgs); render(); } };
      g.appendChild(d);
    });
    renderRetired(); renderHall();
  }

  // ---- 引退ルームと併合 ----
  let selMerge = [];
  function miniCard(rec, cls, attrs) {
    const d = document.createElement('div'); d.className = 'tile ' + (cls || ''); d.dataset.uid = rec.uid;
    const ch = BY_ID[rec.charId];
    d.innerHTML = `<span class="badge" style="background:${RANK_COLORS[ch.rank]}">${ch.rank}</span>`;
    const cv = document.createElement('canvas'); cv.width = cv.height = 100; FarmRenderer.renderToCanvas(cv, rec.charId, 'normal', 0.3); d.appendChild(cv);
    d.insertAdjacentHTML('beforeend', `<div class="nm">${rec.name}</div><small>力${rec.stats.pow} 賢${rec.stats.int} 命${rec.stats.ski}<br>回${rec.stats.spd} 丈${rec.stats.def} 体${rec.stats.lif}</small>`);
    return d;
  }
  function renderRetired() {
    selMerge = selMerge.filter((uid) => G.retired.some((r) => r.uid === uid));
    const list = $('#retiredList'); list.innerHTML = '';
    if (!G.retired.length) list.innerHTML = '<em>まだ引退したボールはいません</em>';
    G.retired.forEach((rec) => {
      const d = miniCard(rec, selMerge.includes(rec.uid) ? 'sel' : '');
      d.onclick = () => { selMerge = selMerge.includes(rec.uid) ? selMerge.filter((x) => x !== rec.uid) : [...selMerge, rec.uid].slice(-2); renderRetired(); };
      list.appendChild(d);
    });
    const info = $('#mergeInfo'), btn = $('#mergeBtn');
    const p = selMerge.length === 2 ? PFMerge.preview(G, selMerge[0], selMerge[1]) : null;
    if (!p) { info.textContent = selMerge.length ? 'もう1たいえらんでね' : ''; btn.disabled = true; return; }
    if (!p.ok) { info.innerHTML = `<b class="warn">${p.reason}</b>`; btn.disabled = true; return; }
    info.innerHTML = `<b>${p.a.name} ＋ ${p.b.name} ＝ <span style="color:${RANK_COLORS[p.result.rank]}">${p.result.name} (${p.result.rank}ランク)</span></b><br>` +
      `ひきつぎ(合計の10〜25%): ${STAT_KEYS.map((k) => STAT_NAMES[k] + '+' + p.bonusMin[k] + '〜' + p.bonusMax[k]).join(' ')}<br><small>※技は引き継がず、あたらしい国の固有技でスタート！</small>`;
    btn.disabled = false;
  }
  function renderHall() {
    const list = $('#hallList'); list.innerHTML = '';
    if (!G.hall.length) list.innerHTML = '<em>引退したボールがここにとうろくされるよ</em>';
    G.hall.forEach((rec) => { const d = miniCard(rec, ''); d.onclick = () => practiceMenu(rec); list.appendChild(d); });
  }
  function practiceMenu(rec) {
    $('#modalCard').innerHTML = `<h2 style="text-align:center">${rec.name} でれんしゅうたいせん</h2><p style="text-align:center">あいてのランクをえらんでね（けっかはなにもかわらないよ）</p>
      <div class="btns">${PFTournament.CUPS.map((c, i) => `<button data-p="${i}">${c.rank}ランク</button>`).join('')}</div><button class="close">やめる</button>`;
    $('#modal').hidden = false; $('#modalCard .close').onclick = () => { $('#modal').hidden = true; };
    $('#modalCard').querySelectorAll('[data-p]').forEach((b) => { b.onclick = () => {
      $('#modal').hidden = true; const enemy = PFTournament.makeEnemy(+b.dataset.p, 1, rng);
      PFBattleUI.previewAndStart({ title: `れんしゅう ${rec.name} vs ${enemy.name}`, player: PFMerge.hallFighter(rec), enemy, onEnd: () => { PFGo('ranch'); render(); }, onCancel: () => {} });
    }; });
  }
  function mergeFlow() {
    if (selMerge.length !== 2 || !confirm('がっぺいする？ (そざいの2たいは引退ルームからそつぎょうするよ)')) return;
    const res = PFMerge.doMerge(G, selMerge[0], selMerge[1], rng); if (!res.ok) { log(res.msgs); return render(); }
    selMerge = []; save(); log(res.msgs);
    const p = res.preview, card = $('#modalCard');
    card.innerHTML = '<canvas id="mergeCv" width="360" height="220" style="width:100%"></canvas><h2 id="mergeTxt" style="text-align:center"></h2><div id="mergeSub" style="text-align:center"></div><button class="close" id="mergeOk" hidden>OK</button>';
    $('#modal').hidden = false; const cv = $('#mergeCv'), ctx = cv.getContext('2d'); const t0 = performance.now();
    (function anim(now) {
      const t = (now - t0) / 1000; ctx.clearRect(0, 0, 360, 220);
      const g = ctx.createLinearGradient(0, 0, 0, 220); g.addColorStop(0, '#fff3b0'); g.addColorStop(1, '#ffd0f0'); ctx.fillStyle = g; ctx.fillRect(0, 0, 360, 220);
      if (t < 1.3) { const k = Math.min(1, t / 1.1), e = k * k; FarmRenderer.drawBall(ctx, 60 + 120 * e, 130, 42, p.a.charId, { time: t, moving: true }); FarmRenderer.drawBall(ctx, 300 - 120 * e, 130, 42, p.b.charId, { time: t, moving: true }); }
      else if (t < 1.7) { ctx.fillStyle = `rgba(255,255,255,${Math.min(1, (t - 1.3) / 0.2)})`; ctx.fillRect(0, 0, 360, 220); }
      else { const k = Math.min(1, (t - 1.7) / 0.5), sc = 0.4 + 0.6 * (1 - Math.pow(1 - k, 3)); ctx.save(); ctx.translate(180, 130); ctx.scale(sc, sc); FarmRenderer.drawBall(ctx, 0, 0, 56, p.resultId, { mood: 'happy', time: t }); ctx.restore();
        if (t > 2.3 && $('#mergeOk').hidden) { $('#mergeTxt').textContent = `${p.result.name}が うまれた！`; $('#mergeSub').innerHTML = `${p.result.rank}ランク ・ ${p.result.profileName}<br>✨ ステータス合計の <b>${res.ratePct}%</b> をひきついだ！<br>${p.result.desc}`; $('#mergeOk').hidden = false; PFAudio.play('win'); } }
      if ($('#modal').hidden) return; requestAnimationFrame(anim);
    })(t0);
    $('#mergeOk').onclick = () => { $('#modal').hidden = true; PFGo('ranch'); render(); };
  }

  function showPeakNotice(msgs) {
    const hit = (msgs || []).find((x) => x.startsWith('📣') || x.startsWith('🔥') || x.startsWith('🌅'));
    if (!hit || (G.ranch && G.ranch.retiring)) return;
    $('#modalCard').innerHTML = `<h2 style="text-align:center">📢 せいちょうの おしらせ</h2><p style="text-align:center;font-size:16px;font-weight:900">${hit}</p><button class="close">わかった！</button>`;
    $('#modal').hidden = false; $('#modalCard .close').onclick = () => { $('#modal').hidden = true; };
  }
  function afterAction(res, kind) {
    lastGains = (res && res.gains) ? res.gains : {};
    if (res && res.msgs && res.msgs.length) lastToast = { text: res.msgs[0], kind: kind || (res.learned ? 'great' : '') };
    log(res.msgs); showPeakNotice(res.msgs);
    if (kind === 'great' || (res.learned)) { tempMood = 'happy'; tempMoodUntil = performance.now() + 1800; }
    if (kind === 'injury') { tempMood = 'hurt'; tempMoodUntil = performance.now() + 1800; }
    checkRetire(); render();
  }
  function checkRetire() {
    if (G.ranch && G.ranch.retiring) {
      const rec = F.finalizeRetire(G); save();
      $('#modalCard').innerHTML = `<h2 style="text-align:center">🎉 ${rec.name}は りっぱに引退しました！</h2><div class="top"></div>
        <p style="text-align:center">${rec.weeks}しゅうかん、おつかれさま！<br>引退ルームと殿堂入り(対戦用)にとうろくしたよ。</p><button class="close">OK</button>`;
      const cv = document.createElement('canvas'); cv.width = cv.height = 180; FarmRenderer.renderToCanvas(cv, rec.charId, 'happy', 0.3); $('#modalCard .top').appendChild(cv);
      $('#modal').hidden = false; $('#modalCard .close').onclick = () => { $('#modal').hidden = true; render(); };
    }
  }

  // ① トレーニング・休養のアニメーション描画 (#ranchCanvas)
  function drawTrainAnim(cv, charId, anim, now) {
    const ctx = cv.getContext('2d'), W = cv.width, H = cv.height;
    const elapsed = (now - anim.start) / 1000;
    const p = Math.min(1, elapsed / (anim.dur / 1000));
    const t = elapsed;
    ctx.clearRect(0, 0, W, H);
    // 背景
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, anim.id === 'rest' ? '#c8e6ff' : '#a8e4ff');
    bg.addColorStop(0.68, '#eef9ff'); bg.addColorStop(0.68, '#8bd168'); bg.addColorStop(1, '#5ca844');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

    const cx = W / 2, cy = H * 0.64, r = 46;
    const fail = anim.kind === 'fail' || anim.kind === 'injury';
    const great = anim.kind === 'great';
    const mood = fail && p > 0.55 ? 'hurt' : great && p > 0.55 ? 'happy' : 'normal';
    let bx = cx, by = cy, rot = 0, moving = true;

    if (anim.id === 'run') {
      // スピード線＆ダッシュ
      ctx.strokeStyle = 'rgba(255,255,255,0.75)'; ctx.lineWidth = 3;
      for (let i = 0; i < 6; i++) {
        const lx = ((W - (t * 360 + i * 55)) % (W + 40)) - 20, ly = 40 + i * 26;
        ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(lx + 34, ly); ctx.stroke();
      }
      bx = cx + Math.sin(t * 14) * 14;
      by = cy - Math.abs(Math.sin(t * 16)) * 18;
    } else if (anim.id === 'dumbbell' || anim.id === 'h_pow') {
      const lift = Math.abs(Math.sin(t * 8));
      by = cy + (1 - lift) * 6;
      const item = anim.id === 'h_pow' ? '🪨' : '🏋️';
      ctx.font = '38px system-ui, "Noto Color Emoji", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(item, cx, cy - 58 - lift * 22);
    } else if (anim.id === 'study' || anim.id === 'h_int') {
      moving = false;
      ctx.font = '28px system-ui, "Noto Color Emoji", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('📖', cx, cy + 48);
      for (let i = 0; i < 3; i++) {
        const a = t * 4 + i * (Math.PI * 2 / 3);
        ctx.fillText(i === 0 ? '💡' : '✨', cx + Math.cos(a) * 62, cy - 18 + Math.sin(a) * 28);
      }
    } else if (anim.id === 'target') {
      bx = cx - 44; moving = false;
      ctx.font = '38px system-ui, "Noto Color Emoji", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('🎯', W - 38, cy - 8);
      const ap = (t * 2.2) % 1;
      const ax = bx + 26 + (W - 38 - (bx + 26)) * ap;
      ctx.fillStyle = '#ff595e'; ctx.beginPath(); ctx.arc(ax, cy - 8, 6, 0, Math.PI * 2); ctx.fill();
    } else if (anim.id === 'hop' || anim.id === 'h_spd') {
      bx = cx + Math.sin(t * 15) * 52;
      by = cy - Math.abs(Math.cos(t * 15)) * 26;
      // 残像ライン
      ctx.strokeStyle = 'rgba(255,220,60,0.65)'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(cx - 52, cy); ctx.lineTo(cx + 52, cy); ctx.stroke();
    } else if (anim.id === 'log' || anim.id === 'h_def') {
      const lp = (t * 1.9) % 1;
      const lx = W - 10 - lp * (W / 2 - 20);
      ctx.font = '34px system-ui, "Noto Color Emoji", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('🪵', lx, cy - 4);
      bx = cx - (lp > 0.8 ? 10 : 0);
    } else if (anim.id === 'rest') {
      moving = false;
      ctx.font = '26px system-ui, "Noto Color Emoji", sans-serif'; ctx.textAlign = 'center';
      ctx.fillText('💤', cx + 38, cy - 44 - (t * 25) % 24);
    }

    if (fail && p > 0.55) { rot = 0.55; by += 10; }
    ctx.save(); ctx.translate(bx, by); if (rot) ctx.rotate(rot);
    FarmRenderer.drawBall(ctx, 0, 0, r, charId, { mood, time: t, moving });
    ctx.restore();

    // 大成功キラキラ or 結果ラベル
    if (great && p > 0.35) {
      ctx.font = '22px system-ui, "Noto Color Emoji", sans-serif'; ctx.textAlign = 'center';
      for (let i = 0; i < 6; i++) {
        const a = t * 5 + i * Math.PI / 3;
        ctx.fillText('✨', cx + Math.cos(a) * 72, cy - 10 + Math.sin(a) * 58);
      }
    }
    if (anim.label) {
      ctx.fillStyle = fail ? 'rgba(210,30,30,0.88)' : great ? 'rgba(230,130,0,0.92)' : 'rgba(26,29,38,0.82)';
      ctx.beginPath(); ctx.roundRect(10, 8, W - 20, 26, 12); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = '900 12px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(anim.label, W / 2, 25);
    }
  }

  // ② 探検アニメーション＆わかりやすい成果まとめ画面
  function exploreFlow() {
    const r = X.start(G, rng); log(r.msgs); if (!r.ok) return render();
    PFAudio.playBgm('explore');
    const summary = { siteName: G.explore.siteName, siteId: G.explore.siteId, totalMoney: 0, items: [], reward: null, wins: 0, injured: false };
    let expMode = 'walk', expFlash = 0;

    function startExpCanvas(charId, siteId) {
      const t0 = performance.now();
      (function anim(now) {
        const cv = document.getElementById('expCv');
        if ($('#modal').hidden || !cv) return;
        const ctx = cv.getContext('2d'), W = cv.width, H = cv.height, t = (now - t0) / 1000;
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        if (siteId === 'pyramid') { bg.addColorStop(0, '#ffd166'); bg.addColorStop(0.65, '#f4a261'); bg.addColorStop(1, '#e76f51'); }
        else if (siteId === 'space') { bg.addColorStop(0, '#0b132b'); bg.addColorStop(1, '#1c2541'); }
        else { bg.addColorStop(0, '#0077b6'); bg.addColorStop(1, '#023e8a'); }
        ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
        // 背景モチーフ
        ctx.font = '32px system-ui, "Noto Color Emoji", sans-serif'; ctx.textAlign = 'center';
        const icon = siteId === 'pyramid' ? '🏜️' : siteId === 'space' ? '🛰️' : '🫧';
        for (let i = 0; i < 4; i++) {
          const sx = ((W + 60) - ((t * 55 + i * 110) % (W + 80)));
          ctx.fillText(icon, sx, 38 + (i % 2) * 22);
        }
        // 地面
        ctx.fillStyle = siteId === 'pyramid' ? '#c97b36' : siteId === 'space' ? '#3a506b' : '#0096c7';
        ctx.fillRect(0, H * 0.74, W, H * 0.26);
        // 歩くボール
        const bx = W * 0.35 + (expMode === 'win' ? Math.sin(t * 10) * 10 : 0);
        const by = H * 0.62 - (expMode === 'win' ? Math.abs(Math.sin(t * 8)) * 18 : 0);
        const mood = expMode === 'win' ? 'happy' : expMode === 'fail' ? 'hurt' : 'normal';
        FarmRenderer.drawBall(ctx, bx, by, 34, charId, { mood, time: t, moving: expMode === 'walk' });
        ctx.font = '26px system-ui, "Noto Color Emoji", sans-serif';
        if (expMode === 'walk') ctx.fillText('🔦', bx + 38, by - 4);
        else if (expMode === 'win') { ctx.fillText('✨💰✨', W * 0.68, H * 0.48 - Math.sin(t * 6) * 8); }
        else if (expMode === 'fail') { ctx.fillText('💥', bx + 20, by - 26); }
        requestAnimationFrame(anim);
      })(t0);
    }

    const showSummary = () => {
      const m = G.ranch;
      const itemText = summary.items.length ? summary.items.map((id) => F.ITEMS[id].name).join('、') : 'なし';
      const rewText = summary.reward ? `🎁 お宝ゲット！「${F.ITEMS[summary.reward].name}」` : 'お宝はみつからなかった…';
      $('#modalCard').innerHTML = `<h2 style="text-align:center">🗺️ たんけんの せいか！</h2>
        <canvas id="expCv" width="360" height="140" style="width:100%;border:3px solid var(--ink);border-radius:12px;display:block;margin-bottom:8px"></canvas>
        <div class="resBox">
          <div>📍 ばしょ: <b>${summary.siteName}</b></div>
          <div>✅ せいこう: <b>${summary.wins} / 3 かい</b></div>
          <div class="vicPrize">💰 みつけたおかね: +${summary.totalMoney}G</div>
          <div>🎒 ひろったアイテム: <b>${itemText}</b></div>
          <div class="vicRank">${rewText}</div>
          ${summary.injured ? '<div class="warn">🤕 たんけんでケガをしてしまった…</div>' : ''}
        </div>
        <button id="expDoneBtn" class="big" style="width:100%;margin-top:8px">ぼくじょうにもどる</button>`;
      expMode = summary.wins >= 2 ? 'win' : 'fail';
      if (m) startExpCanvas(m.charId, summary.siteId);
      if (summary.reward) PFAudio.play('fanfare');
      $('#expDoneBtn').onclick = () => { $('#modal').hidden = true; checkRetire(); render(); };
    };

    const showStep = (prevMsg) => {
      const ex = G.explore, step = ex.steps[ex.step], m = G.ranch;
      expMode = 'walk';
      $('#modalCard').innerHTML = `<h2 style="text-align:center">🗺️ ${ex.siteName} (${ex.step + 1}/3)</h2>
        <canvas id="expCv" width="360" height="140" style="width:100%;border:3px solid var(--ink);border-radius:12px;display:block;margin-bottom:6px"></canvas>
        ${prevMsg ? `<div class="rToast ${prevMsg.ok ? 'great' : 'fail'}">${prevMsg.text}</div>` : ''}
        <p style="text-align:center;font-weight:900;margin:6px 0">${step.text}</p>` +
        step.options.map((o, i) => `<button class="big" style="width:100%;margin-bottom:6px" data-o="${i}">${o.label}<br><small>(${o.statName} ${m.stats[o.stat]} / せいこうりつ ${Math.round(X.successChance(m.stats[o.stat], ex.difficulty) * 100)}%)</small></button>`).join('');
      $('#modal').hidden = false;
      startExpCanvas(m.charId, ex.siteId);
      $('#modalCard').querySelectorAll('[data-o]').forEach((b) => {
        b.onclick = () => {
          const res = X.choose(G, +b.dataset.o, rng); log(res.msgs); save();
          summary.totalMoney += res.gotMoney || 0;
          if (res.gotItem) summary.items.push(res.gotItem);
          if (res.gotInjured) summary.injured = true;
          summary.wins = res.wins;
          if (res.reward) summary.reward = res.reward;
          expMode = res.win ? 'win' : 'fail';
          PFAudio.play(res.win ? 'win' : 'miss');
          const msgTxt = res.msgs.filter((x) => !x.startsWith('🎁') && !x.includes('おこづかい')).join(' / ');
          if (res.done) {
            setTimeout(() => showSummary(), 650);
          } else {
            setTimeout(() => showStep({ ok: res.win, text: msgTxt }), 650);
          }
        };
      });
    };
    showStep(null);
  }

  // ① 大会優勝のおめでたい表彰式セレモニー（紙吹雪・花火・後光・ジャンプ・ファンファーレ）
  function showCupVictory(cup, charId, ballName, res) {
    const rankUpMsg = res.msgs.find((x) => x.startsWith('🎖️')) || '';
    $('#modalCard').innerHTML = `<h2 style="text-align:center;color:#d96b00;margin:2px 0 6px">🏆 祝！ ${cup.name} ゆうしょう！！ 🏆</h2>
      <canvas id="vicCv" width="380" height="230" style="width:100%;border:3px solid var(--ink);border-radius:12px;display:block"></canvas>
      <div style="text-align:center;font-weight:900;font-size:16px;margin-top:6px">${ballName}、おめでとう！！</div>
      <div class="vicPrize" style="text-align:center">💰 ゆうしょう賞金 +${res.prize}G！</div>
      ${rankUpMsg ? `<div class="vicRank" style="text-align:center">${rankUpMsg}</div>` : ''}
      <button id="vicOkBtn" class="big" style="width:100%;margin-top:8px">やったー！</button>`;
    $('#modal').hidden = false;
    PFAudio.playBgm('victory', true);
    PFAudio.play('fanfare');

    const cv = $('#vicCv'), ctx = cv.getContext('2d'), W = 380, H = 230;
    const colors = ['#ff4d6d', '#ffca3a', '#4cc9f0', '#80ed99', '#ff9f1c', '#c77dff'];
    const conf = Array.from({ length: 65 }, () => ({
      x: Math.random() * W, y: Math.random() * H - H, vy: 45 + Math.random() * 65,
      vx: (Math.random() - 0.5) * 40, sz: 5 + Math.random() * 5, rot: Math.random() * 6,
      vr: (Math.random() - 0.5) * 8, col: colors[Math.floor(Math.random() * colors.length)],
    }));
    const bursts = [{ x: 78, y: 62, phase: 0, col: '#ffca3a' }, { x: 302, y: 58, phase: 0.55, col: '#ff4d6d' }, { x: 190, y: 42, phase: 1.1, col: '#4cc9f0' }];
    const t0 = performance.now();
    (function anim(now) {
      if ($('#modal').hidden || !document.getElementById('vicCv')) return;
      const t = (now - t0) / 1000;
      const bg = ctx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#fff3b0'); bg.addColorStop(1, '#ffd6a5');
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
      // 回転する金色の後光
      ctx.save(); ctx.translate(W / 2, 130); ctx.rotate(t * 0.6);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
      for (let i = 0; i < 12; i++) {
        ctx.rotate(Math.PI / 6); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-16, -240); ctx.lineTo(16, -240); ctx.closePath(); ctx.fill();
      }
      ctx.restore();
      // 花火
      bursts.forEach((b) => {
        const lp = (t + b.phase) % 1.6;
        if (lp < 0.9) {
          const p = lp / 0.9; ctx.save(); ctx.globalAlpha = 1 - p; ctx.fillStyle = b.col;
          for (let i = 0; i < 12; i++) {
            const a = (i / 12) * Math.PI * 2;
            ctx.beginPath(); ctx.arc(b.x + Math.cos(a) * p * 46, b.y + Math.sin(a) * p * 46, 3.5 * (1 - p * 0.5), 0, Math.PI * 2); ctx.fill();
          }
          ctx.restore();
        }
      });
      // 表彰台
      ctx.fillStyle = '#f4a261'; ctx.strokeStyle = '#1a1d26'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.roundRect(W / 2 - 70, 178, 140, 44, 8); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.font = '900 22px system-ui'; ctx.textAlign = 'center'; ctx.fillText('1st', W / 2, 208);
      // 大喜びジャンプする優勝ボール
      const jump = Math.abs(Math.sin(t * 6.5)) * 24;
      FarmRenderer.drawBall(ctx, W / 2, 144 - jump, 46, charId, { mood: 'happy', time: t, moving: true });
      // 王冠＆トロフィー
      ctx.font = '32px system-ui, "Noto Color Emoji", sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText('👑', W / 2, 86 - jump);
      ctx.font = '40px system-ui, "Noto Color Emoji", sans-serif';
      ctx.fillText('🏆', W / 2 - 84, 152 + Math.sin(t * 4) * 5);
      ctx.fillText('🏆', W / 2 + 84, 152 + Math.cos(t * 4) * 5);
      // 紙吹雪
      conf.forEach((c) => {
        c.y += c.vy * 0.016; c.x += Math.sin(t * 3 + c.rot) * 0.8 + c.vx * 0.016; c.rot += c.vr * 0.016;
        if (c.y > H + 10) { c.y = -10; c.x = Math.random() * W; }
        ctx.save(); ctx.translate(c.x, c.y); ctx.rotate(c.rot); ctx.fillStyle = c.col;
        ctx.fillRect(-c.sz / 2, -c.sz / 3, c.sz, c.sz * 0.65); ctx.restore();
      });
      requestAnimationFrame(anim);
    })(t0);
    $('#vicOkBtn').onclick = () => { $('#modal').hidden = true; checkRetire(); render(); };
  }

  // 大会: 3回戦勝ち抜き。負けたら終了。終わったら1週間経過
  function cupFlow(rankIdx) {
    const m = G.ranch, cup = PFTournament.CUPS[rankIdx]; let round = 0, won = 0;
    const next = () => {
      const enemy = PFTournament.makeEnemy(rankIdx, round, rng);
      PFBattleUI.previewAndStart({
        title: `${cup.name} ${PFTournament.ROUND_NAMES[round]} vs ${enemy.name}`,
        player: { charId: m.charId, name: m.name, stats: m.stats, skills: F.getEquippedSkills(m), fatigue: m.fatigue }, enemy,
        onEnd: (win) => {
          if (win) { won++; round++; }
          if (win && round < 3) { log([`${PFTournament.ROUND_NAMES[round - 1]}とっぱ！`]); return next(); }
          const charId = m.charId, ballName = m.name;
          const res = PFTournament.finishCup(G, rankIdx, won, rng); log(res.msgs); save();
          PFGo('ranch');
          if (won >= 3) { render(); showCupVictory(cup, charId, ballName, res); }
          else { checkRetire(); render(); }
        },
      });
    };
    next();
  }

  // ③ 修行の成果モーダル（上がったステータス・覚えた必殺技をわかりやすく表示）
  function showCampResult(res) {
    const m = G.ranch;
    const gainHtml = Object.entries(res.gains || {}).map(([k, v]) => `<span class="gainPill">${STAT_NAMES[k]} +${v}</span>`).join(' ');
    const sk = res.learned;
    const skillHtml = sk
      ? `<div class="vicRank" style="text-align:center">🌟 あたらしい技をおぼえた！！<br><span class="chip ${sk.type}" style="font-size:16px;padding:3px 10px;margin:6px 0">${sk.owner ? '★固有 ' : ''}${sk.name}</span><br><small>きょり:${PFBattle.RANGE_NAMES[sk.range]} / 威力${sk.power} / 命中${sk.acc}% / ガッツ${sk.guts}</small></div>`
      : `<div class="recipe" style="text-align:center">こんかいは条件をみたす新しい技はなかったよ（能力はしっかりアップ！）</div>`;
    $('#modalCard').innerHTML = `<h2 style="text-align:center">✈️ ${res.camp.name} のせいか！</h2>
      <canvas id="campCv" width="340" height="145" style="width:100%;border:3px solid var(--ink);border-radius:12px;display:block;margin-bottom:8px"></canvas>
      <div style="text-align:center;margin:6px 0"><div style="font-size:12px;font-weight:900;color:#555;margin-bottom:4px">あがったステータス</div>${gainHtml}</div>
      ${skillHtml}
      <button id="campOkBtn" class="big" style="width:100%;margin-top:8px">OK！</button>`;
    $('#modal').hidden = false;
    if (sk) PFAudio.play('fanfare'); else PFAudio.play('win');
    if (m) {
      const t0 = performance.now();
      (function anim(now) {
        const cv = document.getElementById('campCv');
        if ($('#modal').hidden || !cv) return;
        const ctx = cv.getContext('2d'), W = cv.width, H = cv.height, t = (now - t0) / 1000;
        const bg = ctx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, sk ? '#fff3b0' : '#d8f3dc'); bg.addColorStop(1, sk ? '#ffd6a5' : '#b7e4c7');
        ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
        FarmRenderer.drawBall(ctx, W / 2, H * 0.62 - Math.abs(Math.sin(t * 6)) * 14, 40, m.charId, { mood: 'happy', time: t, moving: true });
        if (sk) {
          ctx.font = '24px system-ui, "Noto Color Emoji", sans-serif'; ctx.textAlign = 'center';
          for (let i = 0; i < 6; i++) { const a = t * 4 + i * Math.PI / 3; ctx.fillText('✨', W / 2 + Math.cos(a) * 76, H * 0.55 + Math.sin(a) * 44); }
        }
        requestAnimationFrame(anim);
      })(t0);
    }
    $('#campOkBtn').onclick = () => { $('#modal').hidden = true; showPeakNotice(res.msgs); checkRetire(); render(); };
  }

  // ① 修行前確認モーダル（覚えられる技・必要ステータス・不足分を表示）
  function campModal(campId) {
    const pv = F.campPreview(G, campId); if (!pv) return;
    const rows = pv.list.map((x) => {
      const sk = x.skill;
      const rName = PFBattle.RANGE_NAMES[sk.range];
      let stHtml = '';
      if (x.learned) stHtml = '<span class="okTag">✅ おぼえすみ</span>';
      else if (x.canLearn) {
        const isNext = pv.nextSkill && pv.nextSkill.id === sk.id;
        stHtml = isNext ? '<span class="nextTag">🌟 こんかいおぼえる！</span>' : '<span class="okTag">✨ おぼえられる</span>';
      } else {
        stHtml = x.reqs.map((r) => r.lack > 0
          ? `<span class="lack">${r.name}${r.need} (あと${r.lack}たりない)</span>`
          : `<span class="met">${r.name}${r.need} OK</span>`).join(' ');
      }
      return `<div class="campRow"><div><span class="chip ${sk.type}">${sk.owner ? '★固有 ' : ''}${sk.name}</span> <small>きょり:${rName} / 威力${sk.power} / 命中${sk.acc}% / ガッツ${sk.guts}</small></div><div class="campReq">${stHtml}</div></div>`;
    }).join('');
    const canGo = G.money >= pv.camp.cost && !G.ranch.injured;
    $('#modalCard').innerHTML = `<h2 style="text-align:center">✈️ ${pv.camp.name}</h2>
      <p style="text-align:center;margin:4px 0">ひよう: <b>${pv.camp.cost}G</b> ・ きかん: <b>4しゅうかん</b><br>のびる能力: <b>${pv.gain.join('・')}</b></p>
      <div style="text-align:center;margin:6px 0;font-weight:900">${pv.nextSkill ? `🌟 いま行くと「${pv.nextSkill.name}」をおぼえられるよ！` : 'いまは条件をみたす新しい技がないよ（能力だけアップ）'}</div>
      <div class="campList">${rows}</div>
      <div style="display:flex;gap:8px;justify-content:center;margin-top:10px">
        <button id="campGoBtn" class="big" style="flex:1" ${canGo ? '' : 'disabled'}>${canGo ? 'しゅぎょうにいく！' : 'おかねがたりない'}</button>
        <button id="campNoBtn" class="close" style="margin:0">やめる</button>
      </div>`;
    $('#modal').hidden = false; PFAudio.playBgm('camp');
    $('#campNoBtn').onclick = () => { $('#modal').hidden = true; render(); };
    $('#campGoBtn').onclick = () => { const res = F.goCamp(G, campId, rng); if (!res.ok) { $('#modal').hidden = true; log(res.msgs); render(); return; } lastGains = res.gains || {}; lastToast = { text: res.msgs[0], kind: res.learned ? 'great' : '' }; log(res.msgs); save(); showCampResult(res); };
  }

  // 技のセット／外すモーダル（距離ごとに最大4つ）
  function skillSetModal() {
    const m = G.ranch; if (!m) return;
    const eq = F.getEquippedSkills(m);
    let errMsg = '';
    const drawModal = () => {
      const blocks = PFBattle.RANGE.map((rk) => {
        const list = m.skills.map((id) => PFSkills.BY_ID[id]).filter((s) => s && s.range === rk);
        const eqCount = list.filter((s) => eq.includes(s.id)).length;
        const btns = list.length ? list.map((s) => {
          const on = eq.includes(s.id);
          return `<button class="skToggle ${on ? 'on ' + s.type : 'off'}" data-eq="${s.id}">${on ? '✅ ' : ''}${s.name}<small>威力${s.power} / 命中${s.acc}% / ガッツ${s.guts}</small></button>`;
        }).join('') : '<em style="font-size:12px;color:#888">おぼえている技なし</em>';
        return `<div class="skGroup"><div class="skHead">きょり：${PFBattle.RANGE_NAMES[rk]}（セット ${eqCount}/${F.MAX_EQUIP_PER_RANGE}）</div><div class="skGrid">${btns}</div></div>`;
      }).join('');
      $('#modalCard').innerHTML = `<h2 style="text-align:center">🔧 技のセット（各距離4つまで）</h2>
        ${errMsg ? `<div class="warn" style="text-align:center;font-weight:900;margin-bottom:6px">${errMsg}</div>` : ''}
        ${blocks}
        <button class="close">とじる</button>`;
      $('#modal').hidden = false;
      $('#modalCard .close').onclick = () => { $('#modal').hidden = true; render(); };
      $('#modalCard').querySelectorAll('[data-eq]').forEach((b) => {
        b.onclick = () => {
          const r = F.toggleEquipSkill(G, b.dataset.eq);
          errMsg = r.ok ? '' : r.msgs[0];
          save(); drawModal();
        };
      });
    };
    drawModal();
  }

  function bind() {
    $('#screen-ranch').addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b || b.disabled || !G.ranch) return;
      if (b.id === 'skillSetBtn') { skillSetModal(); return; }
      if (b.dataset.t) { const r = F.doTrain(G, b.dataset.t, rng); if (r.ok) trainAnim = { id: b.dataset.t, kind: r.kind, start: performance.now(), dur: 1150, label: r.msgs[0] }; afterAction(r, r.kind); }
      else if (b.dataset.cup) { if (confirm('大会に出る？ (3かいせんかちぬき・おわると1しゅうたつ)')) cupFlow(+b.dataset.cup); }
      else if (b.dataset.act === 'rest') { const r = F.doRest(G, rng); if (r.ok) trainAnim = { id: 'rest', kind: 'normal', start: performance.now(), dur: 1000, label: 'ゆっくりやすんだよ 💤' }; afterAction(r); }
      else if (b.dataset.act === 'explore') exploreFlow();
      else if (b.dataset.feed) afterAction(F.doFeed(G, b.dataset.feed, rng));
      else if (b.dataset.camp) campModal(b.dataset.camp);
      else if (b.dataset.buy) { log(F.buy(G, b.dataset.buy).msgs); render(); }
      else if (b.dataset.use) { const r = F.useItem(G, b.dataset.use, rng); afterAction(r, r.ok ? 'great' : ''); }
      else if (b.dataset.sell) { log(F.sellGem(G).msgs); render(); }
    });
    $('#mergeBtn').onclick = mergeFlow;
    $('#resetBtn').onclick = () => { if (confirm('セーブデータを消して最初からやり直す？')) { G = PFStorage.reset(); logLines = []; render(); renderLog(); } };
    // 牧場のボールはゆらゆら動く
    const cv = $('#ranchCanvas');
    (function loop(t) {
      if (G.ranch && !$('#screen-ranch').hidden && $('#screen-ranch').classList.contains('show')) {
        const m = G.ranch; const now = performance.now();
        if (trainAnim && now - trainAnim.start < trainAnim.dur) {
          drawTrainAnim(cv, m.charId, trainAnim, now);
        } else {
          trainAnim = null;
          let mood = m.injured ? 'hurt' : 'normal';
          if (tempMood && now < tempMoodUntil) mood = tempMood;
          FarmRenderer.renderToCanvas(cv, m.charId, mood, t / 1000);
        }
      }
      requestAnimationFrame(loop);
    })(0);
  }

  function init() { bind(); render(); renderLog(); }
  return { init, render, getState: () => G };
})();
