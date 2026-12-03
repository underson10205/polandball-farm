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
    $('#rInfo').innerHTML = `<div class="rname">${m.isLegend ? '👑 ' : ''}${m.name} <span class="rk" style="background:${RANK_COLORS[ch.rank]}">${ch.rank}</span> <button id="parkBtn" class="miniBtn" type="button">🏠 あずけて交代</button> <button id="retireNowBtn" class="miniBtn" type="button" style="background:#ffd6e0">🎓 いま引退</button></div>
      <div>${cal.year}ねん${cal.month}がつ${cal.weekInMonth}しゅうめ ・ ${st.name}（${ch.growthTypeName}）</div>
      <div class="stat"><span>じゅみょう</span>${bar(m.week, m.lifespan, '#7bd88f')}<b>${m.week}/${m.lifespan}</b></div>
      <div>💰 ${G.money}G  ${m.charm ? '🍀おまもり' : ''} ${m.invite ? '🗺️招待状あり' : ''}</div>`;
    const toastHtml = lastToast ? `<div class="rToast ${lastToast.kind || ''}">${lastToast.text}</div>` : '';
    $('#rStats').innerHTML = toastHtml + STAT_KEYS.map((k) => {
      const sg = ch.statGrowth[k];
      return `<div class="stat"><span>${STAT_NAMES[k]} <i class="gr" style="background:${PFChars.STAT_GROWTH_COLOR[sg]}" title="${PFChars.STAT_GROWTH_DESC[sg]}">${sg}</i></span>${bar(m.stats[k], 3000)}<b>${m.stats[k]}</b></div>`;
    }).join('') +
      `<div class="stat"><span>ガッツ回復</span>${bar(ch.gutsSpeed, 5.2, '#4da6ff')}<b style="width:auto">${ch.gutsSpeed.toFixed(1)}/秒(${ch.gutsSpeedLabel}・固定)</b></div>` +
      `<div class="skills">${F.getEquippedSkills(m).map((id) => { const s = PFSkills.BY_ID[id]; return `<span class="chip ${s.type}">${s.name}</span>`; }).join('')} <button id="skillSetBtn" class="miniBtn" type="button">🔧 技セット(${F.getEquippedSkills(m).length}/${m.skills.length})</button></div>`;
    const dis = '';
    $('#cLight').innerHTML = F.LIGHT.map((t) => `<button ${dis} data-t="${t.id}">${t.name}<small>${STAT_NAMES[t.main]}</small></button>`).join('');
    $('#cHeavy').innerHTML = F.HEAVY.map((t) => `<button class="heavy" ${dis} data-t="${t.id}">${t.name}<small>${STAT_NAMES[t.main]}↑${STAT_NAMES[t.down]}↓</small></button>`).join('');
    $('#cOther').innerHTML = `<button data-act="rest">やすむ<small>1しゅうやすむ</small></button>`;
    $('#cCamp').innerHTML = PFSkills.TRAINING_CAMPS.map((c) => `<button ${dis} data-camp="${c.id}">${c.name}<small>${c.cost}G・4しゅう</small></button>`).join('');
    $('#cExplore').innerHTML = `<button ${m.invite ? '' : 'disabled'} data-act="explore">たんけんにいく<small>${m.invite ? '2しゅう' : '招待状なし(春・秋にとどく)'}</small></button>`;
    const avail = PFTournament.cupAvailable(m);
    const myRank = m.cupRank || 0, maxEnter = PFTournament.maxEnterIdx(m), myWon = m.wonCups || [];
    $('#cCup').innerHTML = PFTournament.CUPS.map((c, i) => {
      const unlocked = i <= maxEnter;
      const isJump = unlocked && i === myRank + 1 && i <= 7;
      const canGo = avail && unlocked;
      const sub = !unlocked
        ? `🔒 ${PFTournament.CUPS[i - 1].name}ゆうしょうでかいほう`
        : `${isJump ? '⚡とび級OK・' : ''}しょうきん${c.prize}G${avail ? '' : '・4しゅうめ'}`;
      return `<button ${canGo ? '' : 'disabled'} data-cup="${i}">${c.name}${myWon.includes(c.rank) ? ' 🏆' : ''}<small>${sub}</small></button>`;
    }).join('');
    // 毎週自動アイテム選択ドロップダウンを更新
    const sel = $('#autoItemSel');
    if (sel) {
      const opts = [['', 'つかわない'], ...Object.keys(F.STAT_ITEMS).map((id) => [id, `${F.ITEMS[id].name} (のこ${G.items[id] || 0})`]), ['charm', `${F.ITEMS.charm.name} (のこ${G.items.charm || 0})`]];
      sel.innerHTML = opts.map(([id, label]) => `<option value="${id}" ${G.autoItem === id ? 'selected' : ''}>${label}</option>`).join('');
    }
    const inv = Object.entries(G.items).filter(([id, n]) => n > 0 && F.ITEMS[id]);
    $('#cShop').innerHTML = [...Object.keys(F.STAT_ITEMS), 'charm'].map((id) => `<button data-buy="${id}">${F.ITEMS[id].name}<small>${F.ITEMS[id].price}G ${F.ITEMS[id].desc}</small></button>`).join('');
    const itemDis = m.itemUsedWeek === m.week ? 'disabled' : '';
    $('#cItems').innerHTML = inv.length ? inv.map(([id, n]) => {
      const it = F.ITEMS[id];
      if (it.sell) return `<button data-sell="${id}" style="background:#ffe082">${it.name} ×${n}<small>タップでうる (+${it.sell}G)</small></button>`;
      return `<button ${itemDis} data-use="${id}">${it.name} ×${n}<small>${itemDis ? 'こんしゅうはもうつかったよ' : it.desc}</small></button>`;
    }).join('') : '<em>アイテムなし</em>';
  }

  function renderPick() {
    const bench = G.bench || [];
    const bw = $('#benchWrap'), bl = $('#benchList');
    if (bw) bw.hidden = bench.length === 0;
    if (bl) bl.innerHTML = '';
    bench.forEach((m) => {
      const ch = BY_ID[m.charId];
      const d = document.createElement('div'); d.className = 'tile';
      d.innerHTML = `<span class="badge" style="background:${RANK_COLORS[ch.rank]}">${ch.rank}</span>`;
      const cv = document.createElement('canvas'); cv.width = cv.height = 100; FarmRenderer.renderToCanvas(cv, m.charId, 'normal', 0.3); d.appendChild(cv);
      d.insertAdjacentHTML('beforeend', `<div class="nm">${m.name}</div><small>${m.week}/${m.lifespan}しゅう<br>力${m.stats.pow} 賢${m.stats.int} 体${m.stats.lif}</small>`);
      d.onclick = () => { const res = F.resumeBench(G, m.uid); if (res.ok) { logLines = []; lastGains = {}; lastToast = { text: res.msgs[0], kind: '' }; log(res.msgs); render(); } };
      if (bl) bl.appendChild(d);
    });
    const g = $('#pickGrid'); g.innerHTML = '';
    CHARACTERS.filter((c) => c.selectable).forEach((c) => {
      const d = document.createElement('div'); d.className = 'tile';
      const cv = document.createElement('canvas'); cv.width = cv.height = 140; FarmRenderer.renderToCanvas(cv, c.id, 'normal', 0.3);
      d.appendChild(cv); d.insertAdjacentHTML('beforeend', `<div class="nm">${c.name}</div><small>${c.profileName}</small>`);
      d.onclick = () => {
        $('#modalCard').innerHTML = `<h2 style="text-align:center">${c.name} をそだてる？</h2><div class="top"></div>
          <p style="text-align:center">${c.profileName}・${c.growthTypeName}<br>${c.desc}</p>
          <div style="display:flex;gap:8px"><button id="pickYesBtn" class="big" style="flex:1">そだてる！</button><button id="pickNoBtn" class="close" style="margin:0">やめる</button></div>`;
        const pcv = document.createElement('canvas'); pcv.width = pcv.height = 150; FarmRenderer.renderToCanvas(pcv, c.id, 'happy', 0.3);
        $('#modalCard .top').appendChild(pcv);
        $('#modal').hidden = false;
        $('#pickNoBtn').onclick = () => { $('#modal').hidden = true; };
        $('#pickYesBtn').onclick = () => {
          $('#modal').hidden = true;
          const r = F.startRanch(G, c.id, rng); logLines = []; lastGains = {}; lastToast = { text: r.msgs[0], kind: '' }; log(r.msgs); render();
        };
      };
      g.appendChild(d);
    });
    renderRetired(); renderHall();
  }

  // ---- 引退ルームと併合 ----
  let selMerge = [];
  function miniCard(rec, cls, attrs) {
    const d = document.createElement('div'); d.className = 'tile ' + (cls || '') + (rec.isLegend ? ' legendCard' : ''); d.dataset.uid = rec.uid;
    const ch = BY_ID[rec.charId];
    d.innerHTML = `<span class="badge" style="background:${RANK_COLORS[ch.rank]}">${ch.rank}</span>`;
    const cv = document.createElement('canvas'); cv.width = cv.height = 100; FarmRenderer.renderToCanvas(cv, rec.charId, 'normal', 0.3); d.appendChild(cv);
    d.insertAdjacentHTML('beforeend', `<div class="nm">${rec.isLegend ? '👑 ' : ''}${rec.name}</div><small>力${rec.stats.pow} 賢${rec.stats.int} 命${rec.stats.ski}<br>回${rec.stats.spd} 丈${rec.stats.def} 体${rec.stats.lif}</small>`);
    return d;
  }
  function renderRetired() {
    selMerge = selMerge.filter((uid) => G.retired.some((r) => r.uid === uid));
    const list = $('#retiredList'); list.innerHTML = '';
    if (!G.retired.length) list.innerHTML = '<em>まだ引退したボールはいません</em>';
    G.retired.forEach((rec) => {
      const sIdx = selMerge.indexOf(rec.uid); const d = miniCard(rec, sIdx >= 0 ? 'sel' : ''); if (sIdx >= 0) d.insertAdjacentHTML('beforeend', `<span class="pickTag ${sIdx === 0 ? 'a' : 'b'}">${sIdx + 1}</span>`);
      d.onclick = () => { selMerge = selMerge.includes(rec.uid) ? selMerge.filter((x) => x !== rec.uid) : [...selMerge, rec.uid].slice(-2); renderRetired(); };
      list.appendChild(d);
    });
    const info = $('#mergeInfo'), btn = $('#mergeBtn');
    const p = selMerge.length === 2 ? PFMerge.preview(G, selMerge[0], selMerge[1]) : null;
    if (!p) { info.textContent = selMerge.length ? 'もう1たいえらんでね' : ''; btn.disabled = true; return; }
    if (!p.ok) { info.innerHTML = `<b class="warn">${p.reason}</b>`; btn.disabled = true; return; }
    info.innerHTML = `<b>${p.a.name} ＋ ${p.b.name} ＝ <span style="color:${RANK_COLORS[p.result.rank]}">${p.result.name} (${p.result.rank}ランク)</span>${p.isRebirth ? ' 🔄うまれかわり' : ''}</b><br>` +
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

  // ① 全10種トレーニング＋休養の完全個別アニメーション描画 (#ranchCanvas)
  function drawTrainAnim(cv, charId, anim, now) {
    const ctx = cv.getContext('2d'), W = cv.width, H = cv.height;
    const elapsed = (now - anim.start) / 1000;
    const p = Math.min(1, elapsed / (anim.dur / 1000));
    const t = elapsed;
    ctx.clearRect(0, 0, W, H);

    // 種目ごとの背景
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    if (anim.id === 'h_int') { bg.addColorStop(0, '#141b3d'); bg.addColorStop(1, '#2b3a7a'); }
    else if (anim.id === 'h_def') { bg.addColorStop(0, '#62b6cb'); bg.addColorStop(1, '#1b4965'); }
    else if (anim.id === 'h_pow') { bg.addColorStop(0, '#ffe0b2'); bg.addColorStop(0.68, '#ffcc80'); bg.addColorStop(0.68, '#8d6e63'); bg.addColorStop(1, '#5d4037'); }
    else if (anim.id === 'rest') { bg.addColorStop(0, '#2c3e6b'); bg.addColorStop(0.68, '#536ea8'); bg.addColorStop(0.68, '#4a7c59'); bg.addColorStop(1, '#2f5233'); }
    else { bg.addColorStop(0, '#a8e4ff'); bg.addColorStop(0.68, '#eef9ff'); bg.addColorStop(0.68, '#8bd168'); bg.addColorStop(1, '#5ca844'); }
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

    const cx = W / 2, cy = H * 0.65, r = 42;
    const fail = anim.kind === 'fail' || anim.kind === 'injury';
    const great = anim.kind === 'great';
    const mood = fail && p > 0.6 ? 'hurt' : great && p > 0.6 ? 'happy' : 'normal';
    let bx = cx, by = cy, rot = 0, moving = true, postDraw = null;

    if (anim.id === 'run') {
      // 1) 走り込み: 流れるトラック＆木＋全力ダッシュ＆汗
      ctx.fillStyle = '#d97757'; ctx.fillRect(0, H * 0.72, W, H * 0.28);
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
      for (let i = 0; i < 5; i++) {
        const lx = W - ((t * 320 + i * 65) % (W + 60));
        ctx.beginPath(); ctx.moveTo(lx, H * 0.84); ctx.lineTo(lx + 32, H * 0.84); ctx.stroke();
      }
      ctx.font = '26px system-ui, "Noto Color Emoji", sans-serif';
      for (let i = 0; i < 3; i++) { const tx = W - ((t * 160 + i * 95) % (W + 50)); ctx.fillText('🌲', tx, H * 0.66); }
      bx = cx - 10 + Math.sin(t * 14) * 8; by = cy - Math.abs(Math.sin(t * 18)) * 16; rot = 0.12;
      postDraw = () => {
        ctx.fillStyle = '#4cc9f0';
        for (let i = 0; i < 3; i++) { const sp = (t * 3 + i * 0.33) % 1; ctx.beginPath(); ctx.arc(bx - 30 - sp * 40, by - 15 + sp * 20, 4 * (1 - sp), 0, Math.PI * 2); ctx.fill(); }
      };
    } else if (anim.id === 'dumbbell') {
      // 2) ダンベル: 両手に手描きダンベルで左右交互アームカール筋トレ！
      moving = false;
      const curlL = Math.abs(Math.sin(t * 9)), curlR = Math.abs(Math.cos(t * 9));
      by = cy + (curlL + curlR) * 2;
      const drawDB = (x, y) => {
        ctx.save(); ctx.translate(x, y); ctx.strokeStyle = '#222'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(-14, 0); ctx.lineTo(14, 0); ctx.stroke();
        ctx.fillStyle = '#333'; ctx.beginPath(); ctx.arc(-14, 0, 8, 0, Math.PI * 2); ctx.arc(14, 0, 8, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      };
      postDraw = () => {
        drawDB(bx - 48, by + 6 - curlL * 36);
        drawDB(bx + 48, by + 6 - curlR * 36);
        ctx.fillStyle = '#4cc9f0'; ctx.beginPath(); ctx.arc(bx + 30, by - 36 - (t * 20 % 14), 3.5, 0, Math.PI * 2); ctx.fill();
      };
    } else if (anim.id === 'h_pow') {
      // 3) ちから特訓: 特大バーベルを頭上にググッと持ち上げてプルプル震えるガチ筋トレ！
      moving = false;
      const lift = Math.min(1, Math.sin(Math.min(1, p * 1.25) * Math.PI * 0.5));
      const shake = lift > 0.7 ? Math.sin(t * 55) * 2.8 : 0;
      bx = cx + shake; by = cy + 6 - lift * 6;
      // 赤いパワーオーラ
      ctx.strokeStyle = `rgba(255, 70, 30, ${0.3 + lift * 0.5})`; ctx.lineWidth = 5;
      ctx.beginPath(); ctx.arc(cx, cy, r + 10 + Math.sin(t * 20) * 6, 0, Math.PI * 2); ctx.stroke();
      postDraw = () => {
        const barY = by - 24 - lift * 44;
        ctx.save(); ctx.translate(bx, barY);
        ctx.strokeStyle = '#cfd8dc'; ctx.lineWidth = 6;
        ctx.beginPath(); ctx.moveTo(-78, 0); ctx.lineTo(78, 0); ctx.stroke();
        // 左右3枚ずつの重りプレート
        [-1, 1].forEach((s) => {
          [[52, 24, 8], [62, 20, 7], [71, 15, 6]].forEach(([px, ph, pw]) => {
            ctx.fillStyle = '#263238'; ctx.strokeStyle = '#ff5252'; ctx.lineWidth = 2;
            ctx.fillRect(s * px - pw / 2, -ph, pw, ph * 2); ctx.strokeRect(s * px - pw / 2, -ph, pw, ph * 2);
          });
        });
        ctx.restore();
        // 気合いの汗＆炎
        ctx.font = '18px system-ui, "Noto Color Emoji", sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('🔥', bx - 52, by + 26); ctx.fillText('🔥', bx + 52, by + 26);
        if (lift > 0.75) ctx.fillText('💢', bx + 38, by - 30);
      };
    } else if (anim.id === 'study') {
      // 4) れきし勉強: 黒板＆机と開いた本＋ひらめき電球
      moving = false; by = cy + 4;
      ctx.fillStyle = '#1b5e20'; ctx.strokeStyle = '#8d6e63'; ctx.lineWidth = 4;
      ctx.fillRect(24, 40, W - 48, 52); ctx.strokeRect(24, 40, W - 48, 52);
      ctx.fillStyle = '#fff'; ctx.font = '700 13px monospace'; ctx.textAlign = 'center';
      ctx.fillText('1600  1789  1945  HISTORY!', cx, 70);
      postDraw = () => {
        ctx.fillStyle = '#d7ccc8'; ctx.fillRect(cx - 56, cy + 32, 112, 14);
        ctx.font = '28px system-ui, "Noto Color Emoji", sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('📖', cx, cy + 30);
        if (Math.sin(t * 8) > 0) ctx.fillText('💡', cx + 44, cy - 36);
      };
    } else if (anim.id === 'h_int') {
      // 5) かしこさ特訓: 宇宙サイバー空間で数式リング＆地球儀高速回転！
      moving = false; by = cy - 10 + Math.sin(t * 5) * 8;
      ctx.strokeStyle = 'rgba(77, 240, 255, 0.7)'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(cx, by, 78, 24, t * 2, 0, Math.PI * 2); ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 225, 74, 0.7)';
      ctx.beginPath(); ctx.ellipse(cx, by, 78, 24, -t * 2, 0, Math.PI * 2); ctx.stroke();
      postDraw = () => {
        const syms = ['🧠', '⚙️', '🌐', '📐'];
        ctx.font = '22px system-ui, "Noto Color Emoji", sans-serif'; ctx.textAlign = 'center';
        syms.forEach((em, i) => { const a = t * 4.5 + i * Math.PI / 2; ctx.fillText(em, cx + Math.cos(a) * 68, by + Math.sin(a) * 44); });
      };
    } else if (anim.id === 'target') {
      // 6) まとあて: 上下に動く赤白同心円の的へ3連射ダーツ！
      moving = false; bx = 54; by = cy;
      const ty = cy - 16 + Math.sin(t * 5) * 28, tx = W - 40;
      [28, 20, 12, 5].forEach((rr, i) => { ctx.fillStyle = i % 2 ? '#fff' : '#e63946'; ctx.beginPath(); ctx.arc(tx, ty, rr, 0, Math.PI * 2); ctx.fill(); });
      const sp = (t * 2.6) % 1;
      const ax = bx + 32 + (tx - bx - 32) * sp;
      ctx.strokeStyle = '#ffca3a'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(ax - 16, ty); ctx.lineTo(ax, ty); ctx.stroke();
      if (sp > 0.85) { ctx.strokeStyle = '#ffe14a'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(tx, ty, 14 + (sp - 0.85) * 90, 0, Math.PI * 2); ctx.stroke(); }
    } else if (anim.id === 'hop') {
      // 7) 反復よことび: 3本の白線ラインを高速サイドステップ＆残像
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 3;
      [cx - 56, cx, cx + 56].forEach((lx) => { ctx.beginPath(); ctx.moveTo(lx, H * 0.68); ctx.lineTo(lx, H - 8); ctx.stroke(); });
      bx = cx + Math.sin(t * 14) * 56; by = cy - Math.abs(Math.cos(t * 14)) * 24;
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath(); ctx.arc(cx + Math.sin(t * 14 - 0.35) * 56, cy - 10, r * 0.7, 0, Math.PI * 2); ctx.fill();
    } else if (anim.id === 'h_spd') {
      // 8) かいひ特訓: 降ってくる障害物を左右＆ジャンプで華麗に連続回避！
      bx = cx + Math.sin(t * 9) * 58; by = cy - Math.abs(Math.sin(t * 12)) * 22;
      postDraw = () => {
        ctx.font = '26px system-ui, "Noto Color Emoji", sans-serif'; ctx.textAlign = 'center';
        for (let i = 0; i < 4; i++) {
          const fp = (t * 1.8 + i * 0.27) % 1;
          const fx = 34 + i * 50, fy = 20 + fp * (H - 35);
          ctx.fillText(i % 2 ? '☄️' : '⚡', fx, fy);
        }
      };
    } else if (anim.id === 'log') {
      // 9) 丸太うけ: 年輪付き丸太を正面からガシッと受け止め！
      moving = false;
      const lp = (t * 2.0) % 1;
      const hit = lp > 0.72;
      bx = cx - 26 - (hit ? 10 : 0);
      postDraw = () => {
        const lx = W - 10 - Math.min(0.75, lp) * (W - bx - 48);
        ctx.fillStyle = '#8d5524'; ctx.strokeStyle = '#3e2723'; ctx.lineWidth = 3;
        ctx.fillRect(lx, cy - 18, 66, 36); ctx.strokeRect(lx, cy - 18, 66, 36);
        ctx.fillStyle = '#d7a86e'; ctx.beginPath(); ctx.ellipse(lx, cy, 8, 18, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        if (hit) { ctx.strokeStyle = '#ffca3a'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(bx + r, cy, 18 + (lp - 0.72) * 80, 0, Math.PI * 2); ctx.stroke(); }
      };
    } else if (anim.id === 'h_def') {
      // 10) じょうぶ特訓: 滝行！ドバババと落ちる青い滝の下で岩に座って耐える！
      moving = false; bx = cx + Math.sin(t * 40) * 1.8; by = cy - 4;
      // 滝の水柱
      ctx.fillStyle = 'rgba(180, 235, 255, 0.78)'; ctx.fillRect(cx - 46, 0, 92, H);
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3;
      for (let i = 0; i < 6; i++) {
        const wy = (t * 280 + i * 44) % H;
        ctx.beginPath(); ctx.moveTo(cx - 34 + i * 14, wy); ctx.lineTo(cx - 34 + i * 14, wy + 24); ctx.stroke();
      }
      // 岩
      ctx.fillStyle = '#607d8b'; ctx.beginPath(); ctx.ellipse(cx, cy + 44, 58, 20, 0, 0, Math.PI * 2); ctx.fill();
      postDraw = () => {
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI + Math.sin(t * 14 + i) * 0.2; ctx.beginPath(); ctx.arc(cx + Math.cos(a) * 44, cy - 34 - Math.abs(Math.sin(t * 12 + i)) * 12, 5, 0, Math.PI * 2); ctx.fill(); }
      };
    } else if (anim.id === 'h_ski') {
      // 11) めいちゅう特訓: 高速で動く3つの的をロックオン照準＆レーザーで連続撃ち抜き！
      moving = false; bx = 48; by = cy;
      const targets = [[W - 44, 62 + Math.sin(t * 7) * 18], [W - 72, 118 + Math.cos(t * 9) * 20], [W - 36, 158 + Math.sin(t * 8 + 1) * 14]];
      const curIdx = Math.floor(t * 3) % targets.length;
      targets.forEach(([tx, ty], i) => {
        [16, 10, 4].forEach((rr, k) => { ctx.fillStyle = k % 2 ? '#fff' : '#e63946'; ctx.beginPath(); ctx.arc(tx, ty, rr, 0, Math.PI * 2); ctx.fill(); });
        if (i === curIdx) {
          // 緑のロックオン照準＋レーザー
          ctx.strokeStyle = '#00e676'; ctx.lineWidth = 2.5;
          ctx.beginPath(); ctx.arc(tx, ty, 22, 0, Math.PI * 2); ctx.moveTo(tx - 26, ty); ctx.lineTo(tx + 26, ty); ctx.moveTo(tx, ty - 26); ctx.lineTo(tx, ty + 26); ctx.stroke();
          ctx.strokeStyle = '#ffea00'; ctx.lineWidth = 4;
          ctx.beginPath(); ctx.moveTo(bx + 34, by - 8); ctx.lineTo(tx, ty); ctx.stroke();
        }
      });
    } else if (anim.id === 'rest') {
      // 休養: 星空の下でスヤスヤ昼寝
      moving = false; by = cy + 10;
      ctx.fillStyle = '#fff59d';
      [[34, 48], [176, 42], [140, 62], [62, 66]].forEach(([sx, sy]) => { ctx.beginPath(); ctx.arc(sx, sy, 2.5, 0, Math.PI * 2); ctx.fill(); });
      postDraw = () => {
        ctx.font = '26px system-ui, "Noto Color Emoji", sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('💤', cx + 38, cy - 34 - (t * 24) % 24);
      };
    }

    if (fail && p > 0.6) { rot = 0.65; by += 10; }
    ctx.save(); ctx.translate(bx, by); if (rot) ctx.rotate(rot);
    FarmRenderer.drawBall(ctx, 0, 0, r, charId, { mood, time: t, moving });
    ctx.restore();
    if (postDraw) postDraw();

    if (great && p > 0.4) {
      ctx.font = '20px system-ui, "Noto Color Emoji", sans-serif'; ctx.textAlign = 'center';
      for (let i = 0; i < 6; i++) { const a = t * 5 + i * Math.PI / 3; ctx.fillText('✨', cx + Math.cos(a) * 74, cy - 10 + Math.sin(a) * 56); }
    }
    if (anim.label) {
      ctx.fillStyle = fail ? 'rgba(210,30,30,0.88)' : great ? 'rgba(230,130,0,0.92)' : 'rgba(26,29,38,0.82)';
      ctx.beginPath(); ctx.roundRect(8, 6, W - 16, 26, 12); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.font = '900 11px system-ui, sans-serif'; ctx.textAlign = 'center';
      ctx.fillText(anim.label, W / 2, 23);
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
          <div>🎒 ひろったアイテム: <b>${itemText}</b></div>
          <div class="vicRank">${rewText}</div>
          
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
    const rankUpMsg = res.msgs.find((x) => x.startsWith('👑✨') || x.startsWith('🎖️')) || '';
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
    const m = G.ranch, cup = PFTournament.CUPS[rankIdx], totalRounds = cup.rounds || 3;
    const cal = F.calendar(m.week);
    let round = 0, won = 0;
    const next = () => {
      const enemy = PFTournament.makeEnemy(rankIdx, round, rng, cal.year);
      const rLabel = totalRounds === 1 ? '伝説のタイマン' : PFTournament.ROUND_NAMES[round];
      PFBattleUI.previewAndStart({
        title: `${cup.name} ${rLabel} vs ${enemy.name}`,
        player: { charId: m.charId, name: m.name, stats: m.stats, skills: F.getEquippedSkills(m), fatigue: 0 }, enemy,
        onEnd: (win) => {
          if (win) { won++; round++; }
          if (win && round < totalRounds) { log([`${PFTournament.ROUND_NAMES[round - 1]}とっぱ！`]); return next(); }
          const charId = m.charId, ballName = m.name;
          const res = PFTournament.finishCup(G, rankIdx, won, rng); log(res.msgs); save();
          PFGo('ranch');
          if (won >= totalRounds) { render(); showCupVictory(cup, charId, ballName, res); }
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
      ? `<div class="vicRank" style="text-align:center">🌟 あたらしい技をおぼえた！！<br><span class="chip ${sk.type}" style="font-size:16px;padding:3px 10px;margin:6px 0">${sk.owner ? '★固有 ' : ''}${sk.name}</span><br><small>きょり:${PFBattle.RANGE_NAMES[sk.range]} / 威力${sk.power} / 命中${sk.acc}% / クリ${sk.crit||8}% / ガッツ${sk.guts}</small></div>`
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
      return `<div class="campRow"><div><span class="chip ${sk.type}">${sk.owner ? '★固有 ' : ''}${sk.name}</span> <small>${{acc:'[命中技] ',dmg:'[大ダメ] ',crit:'[クリ技] ',ult:'[超必殺] '}[sk.role]||''}きょり:${rName} / 威力${sk.power} / 命中${sk.acc}% / クリ${sk.crit||8}% / ガッツ${sk.guts}</small></div><div class="campReq">${stHtml}</div></div>`;
    }).join('');
    const canGo = G.money >= pv.camp.cost;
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
          return `<button class="skToggle ${on ? 'on ' + s.type : 'off'}" data-eq="${s.id}">${on ? '✅ ' : ''}${s.name}<small>威力${s.power} / 命中${s.acc}% / クリ${s.crit||8}% / ガッツ${s.guts}</small></button>`;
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

  // アイテムまとめ買いモーダル
  function buyModal(id) {
    const it = F.ITEMS[id]; if (!it || !it.price) return;
    const maxBuy = Math.floor(G.money / it.price);
    let qty = Math.max(1, Math.min(1, maxBuy || 1));
    const draw = () => {
      const total = it.price * qty;
      const canBuy = maxBuy >= 1 && qty >= 1 && qty <= maxBuy;
      $('#modalCard').innerHTML = `<h2 style="text-align:center">🛒 ${it.name}</h2>
        <p style="text-align:center;margin:4px 0">${it.desc}<br>1こ <b>${it.price}G</b>（もってる数：${G.items[id] || 0}こ / 💰${G.money}G）</p>
        <div class="qtyRow">
          <button id="qMinus" class="miniBtn" type="button">－</button>
          <b id="qVal" style="font-size:22px;min-width:64px;text-align:center">${qty}こ</b>
          <button id="qPlus" class="miniBtn" type="button">＋</button>
        </div>
        <div class="qtyQuick">
          <button data-q="1" class="miniBtn" type="button">1こ</button>
          <button data-q="5" class="miniBtn" type="button">5こ</button>
          <button data-q="10" class="miniBtn" type="button">10こ</button>
          <button data-q="max" class="miniBtn" type="button">MAX(${maxBuy})</button>
        </div>
        <div style="text-align:center;font-weight:900;font-size:16px;margin:8px 0">ごうけい：${total}G</div>
        <div style="display:flex;gap:8px">
          <button id="buyGoBtn" class="big" style="flex:1" ${canBuy ? '' : 'disabled'}>${canBuy ? `${qty}こ かう！` : 'おかねがたりない'}</button>
          <button id="buyNoBtn" class="close" style="margin:0">やめる</button>
        </div>`;
      $('#modal').hidden = false;
      $('#qMinus').onclick = () => { qty = Math.max(1, qty - 1); draw(); };
      $('#qPlus').onclick = () => { qty = Math.min(Math.max(1, maxBuy), qty + 1); draw(); };
      $('#modalCard').querySelectorAll('[data-q]').forEach((b) => {
        b.onclick = () => {
          const v = b.dataset.q === 'max' ? maxBuy : Number(b.dataset.q);
          qty = Math.max(1, Math.min(Math.max(1, maxBuy), v));
          draw();
        };
      });
      $('#buyNoBtn').onclick = () => { $('#modal').hidden = true; };
      $('#buyGoBtn').onclick = () => {
        const res = F.buy(G, id, qty);
        $('#modal').hidden = true;
        log(res.msgs);
        if (res.ok) lastToast = { text: res.msgs[0], kind: 'great' };
        render();
      };
    };
    draw();
  }

  function bind() {
    const autoSel = $('#autoItemSel');
    if (autoSel) autoSel.onchange = () => { G.autoItem = autoSel.value; save(); };

    // 長押し連続トレーニング（放すか、ピーク通知・引退モーダルが出たら自動停止）
    let holdStart = null, holdTick = null, holdRan = false;
    const stopHold = () => {
      clearTimeout(holdStart); clearInterval(holdTick);
      holdStart = null; holdTick = null;
    };
    const runTrainBtn = (trainId, isRest) => {
      if (!G.ranch || G.ranch.retiring || !$('#modal').hidden) { stopHold(); return false; }
      if (isRest) {
        const r = F.doRest(G, rng);
        if (r.ok) trainAnim = { id: 'rest', kind: 'normal', start: performance.now(), dur: 1000, label: 'ゆっくりやすんだよ 💤' };
        afterAction(r);
      } else {
        const r = F.doTrain(G, trainId, rng);
        if (r.ok) trainAnim = { id: trainId, kind: r.kind, start: performance.now(), dur: 1450, label: r.msgs[0] };
        afterAction(r, r.kind);
      }
      if (!G.ranch || G.ranch.retiring || !$('#modal').hidden) { stopHold(); return false; }
      return true;
    };
    $('#screen-ranch').addEventListener('pointerdown', (e) => {
      const b = e.target.closest('button');
      if (!b || b.disabled || !G.ranch) return;
      const tid = b.dataset.t, isRest = b.dataset.act === 'rest';
      if (!tid && !isRest) return;
      stopHold(); holdRan = false;
      holdStart = setTimeout(() => {
        holdRan = true;
        if (!runTrainBtn(tid, isRest)) return;
        holdTick = setInterval(() => { runTrainBtn(tid, isRest); }, 180);
      }, 420);
    });
    ['pointerup', 'pointercancel', 'pointerleave', 'blur'].forEach((ev) => window.addEventListener(ev, stopHold));
    $('#screen-ranch').addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b || b.disabled || !G.ranch) return;
      if (b.id === 'skillSetBtn') { skillSetModal(); return; }
      if (b.id === 'parkBtn') { const r = F.parkRanch(G); log(r.msgs); lastGains = {}; lastToast = null; render(); return; }
      if (b.id === 'retireNowBtn') {
        $('#modalCard').innerHTML = `<h2 style="text-align:center">🎓 ${G.ranch.name} をいま引退させる？</h2>
          <p style="text-align:center">引退ルーム（併合用）と殿堂入り（対戦用）にとうろくされるよ。</p>
          <div style="display:flex;gap:8px"><button id="retYesBtn" class="big" style="flex:1">引退させる</button><button id="retNoBtn" class="close" style="margin:0">やめる</button></div>`;
        $('#modal').hidden = false;
        $('#retNoBtn').onclick = () => { $('#modal').hidden = true; };
        $('#retYesBtn').onclick = () => {
          const rec = F.retireNow(G); save();
          if (rec) {
            $('#modalCard').innerHTML = `<h2 style="text-align:center">🎉 ${rec.name}は 引退しました！</h2><div class="top"></div><p style="text-align:center">${rec.weeks}しゅうかん、おつかれさま！<br>引退ルームと殿堂入りにとうろくしたよ。</p><button class="close">OK</button>`;
            const cv = document.createElement('canvas'); cv.width = cv.height = 180; FarmRenderer.renderToCanvas(cv, rec.charId, 'happy', 0.3); $('#modalCard .top').appendChild(cv);
            $('#modalCard .close').onclick = () => { $('#modal').hidden = true; render(); };
          } else { $('#modal').hidden = true; }
          render();
        };
        return;
      }
      if (b.dataset.t) { if (holdRan) { holdRan = false; return; } runTrainBtn(b.dataset.t, false); }
      else if (b.dataset.cup) { cupFlow(+b.dataset.cup); }
      else if (b.dataset.act === 'rest') { if (holdRan) { holdRan = false; return; } runTrainBtn(null, true); }
      else if (b.dataset.act === 'explore') exploreFlow();
      else if (b.dataset.feed) afterAction(F.doFeed(G, b.dataset.feed, rng));
      else if (b.dataset.camp) campModal(b.dataset.camp);
      else if (b.dataset.buy) { buyModal(b.dataset.buy); }
      else if (b.dataset.use) { const r = F.useItem(G, b.dataset.use, rng); afterAction(r, r.ok ? 'great' : ''); }
      else if (b.dataset.sell) { const r = F.sellItem(G, b.dataset.sell); log(r.msgs); lastToast = r.msgs[0] ? { text: r.msgs[0], kind: 'great' } : lastToast; render(); }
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
          let mood = 'normal';
          if (tempMood && now < tempMoodUntil) mood = tempMood;
          FarmRenderer.renderToCanvas(cv, m.charId, mood, t / 1000);
        }
      }
      requestAnimationFrame(loop);
    })(0);
  }

  // 図鑑・合体ツリーから直接合体（育成中がいれば自動であずけて合体する）
  function mergeDirect(uidA, uidB) {
    const p = PFMerge.preview(G, uidA, uidB);
    if (!p.ok) { alert(p.reason); return; }
    const parkNote = G.ranch ? `<p style="color:#d96b00;font-weight:900">※いま育成中の「${G.ranch.name}」は自動であずけられるよ！</p>` : '';
    $('#modalCard').innerHTML = `<h2 style="text-align:center">✨ 直接がっぺい！</h2>
      <p style="text-align:center"><b>${p.a.name} ＋ ${p.b.name} ＝ ${p.result.name} (${p.result.rank}ランク)</b><br>
      ひきつぎ(合計の10〜25%): ${STAT_KEYS.map((k) => STAT_NAMES[k] + '+' + p.bonusMin[k] + '〜' + p.bonusMax[k]).join(' ')}</p>
      ${parkNote}
      <div style="display:flex;gap:8px"><button id="dmYes" class="big" style="flex:1">がっぺいする！</button><button id="dmNo" class="close" style="margin:0">やめる</button></div>`;
    $('#modal').hidden = false;
    $('#dmNo').onclick = () => { $('#modal').hidden = true; };
    $('#dmYes').onclick = () => {
      if (G.ranch) F.parkRanch(G);
      selMerge = [uidA, uidB];
      const res = PFMerge.doMerge(G, uidA, uidB, rng);
      if (!res.ok) { $('#modal').hidden = true; log(res.msgs); render(); return; }
      selMerge = []; save(); log(res.msgs);
      const pr = res.preview, card = $('#modalCard');
      card.innerHTML = '<canvas id="mergeCv" width="360" height="220" style="width:100%"></canvas><h2 id="mergeTxt" style="text-align:center"></h2><div id="mergeSub" style="text-align:center"></div><button class="close" id="mergeOk" hidden>OK</button>';
      const cv = $('#mergeCv'), ctx = cv.getContext('2d'); const t0 = performance.now();
      (function anim(now) {
        const t = (now - t0) / 1000; ctx.clearRect(0, 0, 360, 220);
        const g = ctx.createLinearGradient(0, 0, 0, 220); g.addColorStop(0, '#fff3b0'); g.addColorStop(1, '#ffd0f0'); ctx.fillStyle = g; ctx.fillRect(0, 0, 360, 220);
        if (t < 1.3) { const k = Math.min(1, t / 1.1), e = k * k; FarmRenderer.drawBall(ctx, 60 + 120 * e, 130, 42, pr.a.charId, { time: t, moving: true }); FarmRenderer.drawBall(ctx, 300 - 120 * e, 130, 42, pr.b.charId, { time: t, moving: true }); }
        else if (t < 1.7) { ctx.fillStyle = `rgba(255,255,255,${Math.min(1, (t - 1.3) / 0.2)})`; ctx.fillRect(0, 0, 360, 220); }
        else { const k = Math.min(1, (t - 1.7) / 0.5), sc = 0.4 + 0.6 * (1 - Math.pow(1 - k, 3)); ctx.save(); ctx.translate(180, 130); ctx.scale(sc, sc); FarmRenderer.drawBall(ctx, 0, 0, 56, pr.resultId, { mood: 'happy', time: t }); ctx.restore();
          if (t > 2.3 && $('#mergeOk').hidden) { $('#mergeTxt').textContent = `${pr.result.name}が うまれた！`; $('#mergeSub').innerHTML = `${pr.result.rank}ランク ・ ${pr.result.profileName}<br>✨ ステータス合計の <b>${res.ratePct}%</b> をひきついだ！<br>${pr.result.desc}`; $('#mergeOk').hidden = false; PFAudio.play('win'); } }
        if ($('#modal').hidden) return; requestAnimationFrame(anim);
      })(t0);
      $('#mergeOk').onclick = () => { $('#modal').hidden = true; PFGo('ranch'); render(); };
    };
  }

  function init() { bind(); render(); renderLog(); }
  return { init, render, mergeDirect, getState: () => G };
})();
