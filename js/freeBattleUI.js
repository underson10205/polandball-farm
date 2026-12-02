// たいせん画面（じぶんのボール同士 / 大会CPUとの対戦・かんせんモード）
window.PFFreeBattle = (() => {
  const { BY_ID, RANK_COLORS, RANKS, CHARACTERS } = PFChars;
  const $ = (s) => document.querySelector(s);
  let recA = null, recB = null;
  let activeSlot = 'A'; // 'A' (1P) or 'B' (2P)
  let tab = 'mine';     // 'mine' | 'cup'
  let cupRank = 'G';    // 'ALL' | 'G'..'S'

  function myFighters() {
    const G = PFRanch.getState();
    const list = [];
    if (G.ranch) {
      const m = G.ranch;
      list.push({
        uid: 'ranch-cur', charId: m.charId, name: m.name + ' (育成中)',
        stats: { ...m.stats }, skills: PFFarm.getEquippedSkills(m).slice(),
      });
    }
    (G.hall || []).forEach((rec) => {
      list.push({
        uid: rec.uid, charId: rec.charId, name: rec.name,
        stats: { ...rec.stats }, skills: (rec.skills || []).slice(),
      });
    });
    if (list.length === 0) {
      ['poland', 'prussia', 'japan'].forEach((id) => {
        const stats = PFTournament.enemyStats(id, 150, 1);
        list.push({
          uid: 'trial-' + id, charId: id, name: BY_ID[id].name + ' (おためし)',
          stats, skills: PFTournament.enemySkills(stats, id),
        });
      });
    }
    return list;
  }

  // 大会に出てくるCPUキャラ一覧（各キャラのランクに対応する大会の強さ・技）
  function cupFighters() {
    if (cupRank === 'LEGEND') {
      return PFChars.LEGEND_BOSSES.map((b) => ({
        uid: 'cup-' + b.id, charId: b.id, name: b.name,
        stats: { ...b.base }, skills: [...PFSkills.SKILLS.filter((s) => s.owner === b.id).map((s) => s.id), 'tackle', 'spark'], cupAi: 3,
      }));
    }
    return CHARACTERS
      .filter((c) => cupRank === 'ALL' || c.rank === cupRank)
      .map((c) => {
        const cup = PFTournament.CUPS[c.rankIndex];
        const stats = PFTournament.enemyStats(c.id, cup.target, 1.0);
        return {
          uid: 'cup-' + c.id, charId: c.id, name: `${c.name} (${c.rank}級CPU)`,
          stats, skills: PFTournament.enemySkills(stats, c.id), cupAi: cup.ai,
        };
      });
  }

  function renderSlot(elId, rec, label, isActive) {
    const el = $('#' + elId);
    el.className = 'tile' + (isActive ? (elId === 'fbSlotA' ? ' selA' : ' selB') : '');
    if (!rec) {
      el.innerHTML = `<div class="preLabel">${label}${isActive ? ' ◀選択中' : ''}</div><div class="nm" style="padding:36px 0">えらんでね</div>`;
      return;
    }
    const ch = BY_ID[rec.charId];
    el.innerHTML = `<div class="preLabel">${label}${isActive ? ' ◀' : ''}</div><span class="badge" style="background:${RANK_COLORS[ch.rank]}">${ch.rank}</span>`;
    const cv = document.createElement('canvas'); cv.width = cv.height = 104;
    FarmRenderer.renderToCanvas(cv, rec.charId, 'normal', 0.3);
    el.appendChild(cv);
    el.insertAdjacentHTML('beforeend', `<div class="nm">${rec.name}</div><small>力${rec.stats.pow} 賢${rec.stats.int} 命${rec.stats.ski}<br>回${rec.stats.spd} 丈${rec.stats.def} 体${rec.stats.lif}</small>`);
  }

  function render() {
    // 育成中キャラの最新ステータスに追従
    const mine = myFighters();
    if (recA && recA.uid === 'ranch-cur') recA = mine.find((x) => x.uid === 'ranch-cur') || null;
    if (recB && recB.uid === 'ranch-cur') recB = mine.find((x) => x.uid === 'ranch-cur') || null;

    renderSlot('fbSlotA', recA, '1P（じぶん）', activeSlot === 'A');
    renderSlot('fbSlotB', recB, '2P（CPUあいて）', activeSlot === 'B');
    $('#fbStart').disabled = !(recA && recB);

    // タブ表示
    document.querySelectorAll('#fbTabs button').forEach((b) => b.classList.toggle('on', b.dataset.fbtab === tab));
    const rf = $('#fbCupRanks');
    rf.hidden = tab !== 'cup';
    if (tab === 'cup') {
      rf.innerHTML = '';
      ['ALL', ...RANKS, 'LEGEND'].forEach((r) => {
        const b = document.createElement('button');
        b.textContent = r === 'ALL' ? 'ぜんぶ' : r === 'LEGEND' ? '🌟伝説' : r + '級';
        if (r === cupRank) b.className = 'on';
        b.onclick = () => { cupRank = r; render(); };
        rf.appendChild(b);
      });
    }

    const list = tab === 'cup' ? cupFighters() : mine;
    const g = $('#fbPick'); g.innerHTML = '';
    list.forEach((rec) => {
      const ch = BY_ID[rec.charId];
      const isA = recA && recA.uid === rec.uid, isB = recB && recB.uid === rec.uid;
      const d = document.createElement('div');
      d.className = 'tile' + (isA ? ' selA' : '') + (isB ? ' selB' : '');
      d.innerHTML = `<span class="badge" style="background:${RANK_COLORS[ch.rank]}">${ch.rank}</span>` +
        (isA ? '<span class="pickTag a">1P</span>' : '') + (isB ? '<span class="pickTag b">2P</span>' : '');
      const cv = document.createElement('canvas'); cv.width = cv.height = 100;
      FarmRenderer.renderToCanvas(cv, rec.charId, 'normal', 0.3);
      d.appendChild(cv);
      d.insertAdjacentHTML('beforeend', `<div class="nm">${rec.name}</div><small>力${rec.stats.pow} 賢${rec.stats.int} 体${rec.stats.lif}</small>`);
      d.onclick = () => {
        if (activeSlot === 'A') { recA = rec; activeSlot = 'B'; }
        else { recB = rec; }
        render();
      };
      g.appendChild(d);
    });
  }

  function init() {
    $('#fbSlotA').onclick = () => { activeSlot = 'A'; render(); };
    $('#fbSlotB').onclick = () => { activeSlot = 'B'; render(); };
    $('#fbSwap').onclick = () => { [recA, recB] = [recB, recA]; render(); };
    document.querySelectorAll('#fbTabs button').forEach((b) => {
      b.onclick = () => { tab = b.dataset.fbtab; render(); };
    });
    $('#fbStart').onclick = () => {
      if (!recA || !recB) return;
      const aiLv = Number($('#fbAiLv').value || 2);
      const watch = $('#fbWatch').checked;
      PFBattleUI.previewAndStart({
        title: `たいせん ${recA.name} vs ${recB.name}`,
        player: { charId: recA.charId, name: recA.name, stats: recA.stats, skills: recA.skills, fatigue: 0 },
        enemy: { charId: recB.charId, name: recB.name, stats: recB.stats, skills: recB.skills, fatigue: 0, ai: aiLv },
        onCancel: () => {},
        onEnd: () => { PFGo('freebattle'); render(); },
      });
      if (watch) {
        const orig = $('#preFightBtn').onclick;
        $('#preFightBtn').onclick = () => { orig(); $('#autoToggle').checked = true; };
      }
    };
    render();
  }

  return { init, render };
})();
