// 牧場・育成画面
window.PFRanch = (() => {
  const { BY_ID, RANK_COLORS, STAT_KEYS, STAT_NAMES, CHARACTERS } = PFChars;
  const F = PFFarm, X = PFExplore;
  const $ = (s) => document.querySelector(s);
  const rng = Math.random;
  let G = PFStorage.load();
  let tempMood = null, tempMoodUntil = 0, logLines = [], lastGains = {}, lastToast = null;

  const save = () => PFStorage.save(G);
  function log(msgs) { logLines = [...msgs.slice().reverse(), ...logLines].slice(0, 40); renderLog(); }
  function renderLog() { $('#ranchLog').innerHTML = logLines.map((l) => `<div>${l}</div>`).join(''); }
  const bar = (v, max, color) => `<div class="bar"><i style="width:${Math.min(100, v / max * 100)}%;${color ? 'background:' + color : ''}"></i></div>`;

  function render() {
    save();
    $('#ranchPick').hidden = !!G.ranch; $('#ranchMain').hidden = !G.ranch;
    if (!G.ranch) return renderPick();
    const m = G.ranch, ch = BY_ID[m.charId], cal = F.calendar(m.week), st = F.stageOf(m);
    $('#rInfo').innerHTML = `<div class="rname">${m.name} <span class="rk" style="background:${RANK_COLORS[ch.rank]}">${ch.rank}</span></div>
      <div>${cal.year}ねん${cal.month}がつ${cal.weekInMonth}しゅうめ ・ ${st.name}（${ch.growthTypeName}）</div>
      <div class="stat"><span>じゅみょう</span>${bar(m.week, m.lifespan, '#7bd88f')}<b>${m.week}/${m.lifespan}</b></div>
      <div class="stat"><span>ひろう</span>${bar(m.fatigue, 100, m.fatigue > 70 ? '#e33' : '#ffa62b')}<b>${m.fatigue}</b></div>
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
    $('#cOther').innerHTML = `<button data-act="rest">やすむ<small>ひろう-50</small></button>` +
      Object.entries(F.FOODS).map(([id, f]) => `<button data-feed="${id}">${f.name}<small>${f.price}G/月1回</small></button>`).join('');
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
    const inv = Object.entries(G.items).filter(([, n]) => n > 0);
    $('#cShop').innerHTML = ['drink', 'medicine', 'charm'].map((id) => `<button data-buy="${id}">${F.ITEMS[id].name}<small>${F.ITEMS[id].price}G ${F.ITEMS[id].desc}</small></button>`).join('');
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
      `ひきつぎ: ${STAT_KEYS.map((k) => STAT_NAMES[k] + '+' + p.bonus[k]).join(' ')}<br>技: ${p.skills.length ? p.skills.map((id) => PFSkills.BY_ID[id].name).join('、') : 'なし'}`;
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
        if (t > 2.3 && $('#mergeOk').hidden) { $('#mergeTxt').textContent = `${p.result.name}が うまれた！`; $('#mergeSub').innerHTML = `${p.result.rank}ランク ・ ${p.result.profileName}<br>${p.result.desc}`; $('#mergeOk').hidden = false; PFAudio.play('win'); } }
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

  function exploreFlow() {
    const r = X.start(G, rng); log(r.msgs); if (!r.ok) return render();
    const showStep = () => {
      const ex = G.explore; const step = ex.steps[ex.step]; const m = G.ranch;
      $('#modalCard').innerHTML = `<h2>🗺️ ${ex.siteName} (${ex.step + 1}/3)</h2><p>${step.text}</p>` +
        step.options.map((o, i) => `<button class="big" data-o="${i}">${o.label}<br><small>(${o.statName} ${m.stats[o.stat]} / せいこうりつ ${Math.round(X.successChance(m.stats[o.stat], ex.difficulty) * 100)}%)</small></button>`).join('<div style="height:8px"></div>');
      $('#modal').hidden = false;
      $('#modalCard').querySelectorAll('[data-o]').forEach((b) => { b.onclick = () => {
        const res = X.choose(G, +b.dataset.o, rng); log(res.msgs); save();
        if (res.done) { $('#modal').hidden = true; checkRetire(); render(); } else showStep();
        if (res.done) { tempMood = res.reward ? 'happy' : null; tempMoodUntil = performance.now() + 1800; }
      }; });
    };
    showStep();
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
          const res = PFTournament.finishCup(G, rankIdx, won, rng); log(res.msgs); save();
          PFGo('ranch'); checkRetire(); render();
        },
      });
    };
    next();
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
      return `<div class="campRow"><div><span class="chip ${sk.type}">${sk.name}</span> <small>きょり:${rName} / 威力${sk.power} / 命中${sk.acc}% / ガッツ${sk.guts}</small></div><div class="campReq">${stHtml}</div></div>`;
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
    $('#modal').hidden = false;
    $('#campNoBtn').onclick = () => { $('#modal').hidden = true; };
    $('#campGoBtn').onclick = () => { $('#modal').hidden = true; afterAction(F.goCamp(G, campId, rng)); };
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
      if (b.dataset.t) { const r = F.doTrain(G, b.dataset.t, rng); afterAction(r, r.kind); }
      else if (b.dataset.cup) { if (confirm('大会に出る？ (3かいせんかちぬき・おわると1しゅうたつ)')) cupFlow(+b.dataset.cup); }
      else if (b.dataset.act === 'rest') afterAction(F.doRest(G, rng));
      else if (b.dataset.act === 'explore') exploreFlow();
      else if (b.dataset.feed) afterAction(F.doFeed(G, b.dataset.feed, rng));
      else if (b.dataset.camp) campModal(b.dataset.camp);
      else if (b.dataset.buy) { log(F.buy(G, b.dataset.buy).msgs); render(); }
      else if (b.dataset.use) { log(F.useItem(G, b.dataset.use).msgs); render(); }
      else if (b.dataset.sell) { log(F.sellGem(G).msgs); render(); }
    });
    $('#mergeBtn').onclick = mergeFlow;
    $('#resetBtn').onclick = () => { if (confirm('セーブデータを消して最初からやり直す？')) { G = PFStorage.reset(); logLines = []; render(); renderLog(); } };
    // 牧場のボールはゆらゆら動く
    const cv = $('#ranchCanvas');
    (function loop(t) {
      if (G.ranch && !$('#screen-ranch').hidden && $('#screen-ranch').classList.contains('show')) {
        const m = G.ranch; let mood = (m.injured || m.fatigue > 75) ? 'hurt' : 'normal';
        if (tempMood && performance.now() < tempMoodUntil) mood = tempMood;
        FarmRenderer.renderToCanvas(cv, m.charId, mood, t / 1000);
      }
      requestAnimationFrame(loop);
    })(0);
  }

  function init() { bind(); render(); renderLog(); }
  return { init, render, getState: () => G };
})();
