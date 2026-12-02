// じキャラ同士で対戦する画面（殿堂入り + いま育成中のボール + おためし）
window.PFFreeBattle = (() => {
  const { BY_ID, RANK_COLORS } = PFChars;
  const $ = (s) => document.querySelector(s);
  let pickA = null, pickB = null;

  function listFighters() {
    const G = PFRanch.getState();
    const list = [];
    if (G.ranch) {
      const m = G.ranch;
      list.push({
        uid: 'ranch-cur', charId: m.charId, name: m.name + ' (育成中)',
        stats: { ...m.stats }, skills: PFFarm.getEquippedSkills(m).slice(), tag: '育成中',
      });
    }
    (G.hall || []).forEach((rec) => {
      list.push({
        uid: rec.uid, charId: rec.charId, name: rec.name,
        stats: { ...rec.stats }, skills: (rec.skills || []).slice(), tag: '殿堂',
      });
    });
    // まだキャラが少ないとき用のおためし枠
    if (list.length < 2) {
      ['poland', 'prussia', 'japan'].forEach((id) => {
        const stats = PFTournament.enemyStats(id, 150, 1);
        list.push({
          uid: 'trial-' + id, charId: id, name: BY_ID[id].name + ' (おためし)',
          stats, skills: PFTournament.enemySkills(stats, id), tag: 'おためし',
        });
      });
    }
    return list;
  }

  function renderSlot(elId, rec, label) {
    const el = $('#' + elId);
    if (!rec) {
      el.innerHTML = `<div class="preLabel">${label}</div><div class="nm" style="padding:36px 0">えらんでね</div>`;
      return;
    }
    const ch = BY_ID[rec.charId];
    el.innerHTML = `<div class="preLabel">${label}</div><span class="badge" style="background:${RANK_COLORS[ch.rank]}">${ch.rank}</span>`;
    const cv = document.createElement('canvas'); cv.width = cv.height = 110;
    FarmRenderer.renderToCanvas(cv, rec.charId, 'normal', 0.3);
    el.appendChild(cv);
    el.insertAdjacentHTML('beforeend', `<div class="nm">${rec.name}</div><small>力${rec.stats.pow} 賢${rec.stats.int} 命${rec.stats.ski}<br>回${rec.stats.spd} 丈${rec.stats.def} 体${rec.stats.lif}</small>`);
  }

  function render() {
    const list = listFighters();
    const recA = list.find((x) => x.uid === pickA) || null;
    const recB = list.find((x) => x.uid === pickB) || null;
    if (!recA) pickA = null;
    if (!recB) pickB = null;

    renderSlot('fbSlotA', recA, '1P（じぶん）');
    renderSlot('fbSlotB', recB, '2P（CPUあいて）');
    $('#fbStart').disabled = !(recA && recB);

    const g = $('#fbPick'); g.innerHTML = '';
    list.forEach((rec) => {
      const ch = BY_ID[rec.charId];
      const isA = rec.uid === pickA, isB = rec.uid === pickB;
      const d = document.createElement('div');
      d.className = 'tile' + (isA ? ' selA' : '') + (isB ? ' selB' : '');
      d.innerHTML = `<span class="badge" style="background:${RANK_COLORS[ch.rank]}">${ch.rank}</span>` +
        (isA ? '<span class="pickTag a">1P</span>' : '') + (isB ? '<span class="pickTag b">2P</span>' : '');
      const cv = document.createElement('canvas'); cv.width = cv.height = 100;
      FarmRenderer.renderToCanvas(cv, rec.charId, 'normal', 0.3);
      d.appendChild(cv);
      d.insertAdjacentHTML('beforeend', `<div class="nm">${rec.name}</div><small>力${rec.stats.pow} 賢${rec.stats.int} 体${rec.stats.lif}</small>`);
      d.onclick = () => {
        if (!pickA || (pickA && pickB)) { pickA = rec.uid; pickB = null; }
        else { pickB = rec.uid; }
        render();
      };
      g.appendChild(d);
    });
  }

  function init() {
    $('#fbSwap').onclick = () => { [pickA, pickB] = [pickB, pickA]; render(); };
    $('#fbStart').onclick = () => {
      const list = listFighters();
      const a = list.find((x) => x.uid === pickA), b = list.find((x) => x.uid === pickB);
      if (!a || !b) return;
      const aiLv = Number($('#fbAiLv').value || 2);
      const watch = $('#fbWatch').checked;
      PFBattleUI.previewAndStart({
        title: `じキャラたいせん ${a.name} vs ${b.name}`,
        player: { charId: a.charId, name: a.name, stats: a.stats, skills: a.skills, fatigue: 0 },
        enemy: { charId: b.charId, name: b.name, stats: b.stats, skills: b.skills, fatigue: 0, ai: aiLv },
        onCancel: () => {},
        onEnd: () => { PFGo('freebattle'); render(); },
      });
      // かんせんモード(AI同士)の場合はバトル開始後に自動で「おまかせ」をONにする
      if (watch) {
        const orig = $('#preFightBtn').onclick;
        $('#preFightBtn').onclick = () => { orig(); $('#autoToggle').checked = true; };
      }
    };
    render();
  }

  return { init, render };
})();
