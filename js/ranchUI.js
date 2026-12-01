// 牧場・育成画面
window.PFRanch = (() => {
  const { BY_ID, RANK_COLORS, STAT_KEYS, STAT_NAMES, CHARACTERS } = PFChars;
  const F = PFFarm, X = PFExplore;
  const $ = (s) => document.querySelector(s);
  const rng = Math.random;
  let G = PFStorage.load();
  let tempMood = null, tempMoodUntil = 0, logLines = [];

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
      <div>${cal.year}ねん${cal.month}がつ${cal.weekInMonth}しゅうめ ・ ${st.name}</div>
      <div class="stat"><span>じゅみょう</span>${bar(m.week, m.lifespan, '#7bd88f')}<b>${m.week}/${m.lifespan}</b></div>
      <div class="stat"><span>ひろう</span>${bar(m.fatigue, 100, m.fatigue > 70 ? '#e33' : '#ffa62b')}<b>${m.fatigue}</b></div>
      <div>💰 ${G.money}G ${m.injured ? `<b class="warn">🤕ケガ(あと${m.injured}しゅう)</b>` : ''} ${m.charm ? '🍀おまもり' : ''} ${m.invite ? '🗺️招待状あり' : ''}</div>`;
    $('#rStats').innerHTML = STAT_KEYS.map((k) => `<div class="stat"><span>${STAT_NAMES[k]}</span>${bar(m.stats[k], 600)}<b>${m.stats[k]}</b></div>`).join('') +
      `<div class="skills">${m.skills.map((id) => { const s = PFSkills.BY_ID[id]; return `<span class="chip ${s.type}">${s.name}</span>`; }).join('')}</div>`;
    const dis = m.injured ? 'disabled' : '';
    $('#cLight').innerHTML = F.LIGHT.map((t) => `<button ${dis} data-t="${t.id}">${t.name}<small>${STAT_NAMES[t.main]}</small></button>`).join('');
    $('#cHeavy').innerHTML = F.HEAVY.map((t) => `<button class="heavy" ${dis} data-t="${t.id}">${t.name}<small>${STAT_NAMES[t.main]}↑${STAT_NAMES[t.down]}↓</small></button>`).join('');
    $('#cOther').innerHTML = `<button data-act="rest">やすむ<small>ひろう-50</small></button>` +
      Object.entries(F.FOODS).map(([id, f]) => `<button data-feed="${id}">${f.name}<small>${f.price}G/月1回</small></button>`).join('');
    $('#cCamp').innerHTML = PFSkills.TRAINING_CAMPS.map((c) => `<button ${dis} data-camp="${c.id}">${c.name}<small>${c.cost}G・4しゅう</small></button>`).join('');
    $('#cExplore').innerHTML = `<button ${m.invite && !m.injured ? '' : 'disabled'} data-act="explore">たんけんにいく<small>${m.invite ? '2しゅう' : '招待状なし(春・秋にとどく)'}</small></button>`;
    const avail = PFTournament.cupAvailable(m);
    $('#cCup').innerHTML = PFTournament.unlockedCups(G).map((c, i) => `<button ${avail ? '' : 'disabled'} data-cup="${i}">${c.name}${G.trophies.includes(c.rank) ? ' 🏆' : ''}<small>しょうきん${c.prize}G${avail ? '' : '・つぎは4しゅうめ'}</small></button>`).join('');
    const inv = Object.entries(G.items).filter(([, n]) => n > 0);
    $('#cShop').innerHTML = ['drink', 'medicine', 'charm'].map((id) => `<button data-buy="${id}">${F.ITEMS[id].name}<small>${F.ITEMS[id].price}G ${F.ITEMS[id].desc}</small></button>`).join('');
    $('#cItems').innerHTML = inv.length ? inv.map(([id, n]) => `<button data-use="${id}">${F.ITEMS[id].name} ×${n}<small>${F.ITEMS[id].desc}</small></button>` +
      (id === 'ancient_gem' ? `<button data-sell="1">ほうせきをうる<small>+${F.ITEMS.ancient_gem.sell}G</small></button>` : '')).join('') : '<em>アイテムなし</em>';
  }

  function renderPick() {
    const g = $('#pickGrid'); g.innerHTML = '';
    CHARACTERS.filter((c) => c.selectable).forEach((c) => {
      const d = document.createElement('div'); d.className = 'tile';
      const cv = document.createElement('canvas'); cv.width = cv.height = 140; FarmRenderer.renderToCanvas(cv, c.id, 'normal', 0.3);
      d.appendChild(cv); d.insertAdjacentHTML('beforeend', `<div class="nm">${c.name}</div><small>${c.profileName}</small>`);
      d.onclick = () => { if (confirm(`${c.name}をそだてる？`)) { const r = F.startRanch(G, c.id, rng); logLines = []; log(r.msgs); render(); } };
      g.appendChild(d);
    });
    $('#retiredList').innerHTML = G.retired.length ? G.retired.map((r) => `<div class="recipe">🎓 ${r.name} (${r.weeks}しゅう) ちから${r.stats.pow} かしこさ${r.stats.int} ライフ${r.stats.lif}</div>`).join('') : '<em>まだ引退したボールはいません</em>';
  }

  function afterAction(res, kind) {
    log(res.msgs);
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
      PFBattleUI.start({
        title: `${cup.name} ${PFTournament.ROUND_NAMES[round]} vs ${enemy.name}`,
        player: { charId: m.charId, name: m.name, stats: m.stats, skills: m.skills, fatigue: m.fatigue }, enemy,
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

  function bind() {
    $('#screen-ranch').addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b || b.disabled || !G.ranch) return;
      if (b.dataset.t) { const r = F.doTrain(G, b.dataset.t, rng); afterAction(r, r.kind); }
      else if (b.dataset.cup) { if (confirm('大会に出る？ (3かいせんかちぬき・おわると1しゅうたつ)')) cupFlow(+b.dataset.cup); }
      else if (b.dataset.act === 'rest') afterAction(F.doRest(G, rng));
      else if (b.dataset.act === 'explore') exploreFlow();
      else if (b.dataset.feed) afterAction(F.doFeed(G, b.dataset.feed, rng));
      else if (b.dataset.camp) { if (confirm('修行にいく？ (4しゅうかん)')) afterAction(F.goCamp(G, b.dataset.camp, rng)); }
      else if (b.dataset.buy) { log(F.buy(G, b.dataset.buy).msgs); render(); }
      else if (b.dataset.use) { log(F.useItem(G, b.dataset.use).msgs); render(); }
      else if (b.dataset.sell) { log(F.sellGem(G).msgs); render(); }
    });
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
