(() => {
  const { CHARACTERS, BY_ID, RANKS, RANK_COLORS, STAT_KEYS, STAT_NAMES } = PFChars;
  const { RECIPES, findResult, recipesFor, usedIn, calcBaseGNeeds, buildTree } = PFRecipes;
  const $ = (s, el = document) => el.querySelector(s);
  let rankFilter = 'ALL';
  const merge = { a: null, b: null };

  function makeCanvas(id, size, mood) {
    const cv = document.createElement('canvas'); cv.width = size; cv.height = size;
    FarmRenderer.renderToCanvas(cv, id, mood || 'normal', 0.3); return cv;
  }
  const isDiscovered = (c) => c.rank === 'G' || PFRanch.getState().discovered.includes(c.id);
  function tile(c, onClick) {
    const d = document.createElement('div'); d.className = 'tile';
    d.innerHTML = `<span class="badge" style="background:${RANK_COLORS[c.rank]}">${c.rank}</span>`;
    const cvs = makeCanvas(c.id, 140); if (!isDiscovered(c)) cvs.style.filter = 'brightness(0) opacity(.3)'; d.appendChild(cvs);
    const nm = document.createElement('div'); nm.className = 'nm'; nm.textContent = c.name; d.appendChild(nm);
    d.onclick = () => onClick(c); return d;
  }
  const tag = (id) => { const c = BY_ID[id]; return `<button type="button" class="dexLink" data-jump="${id}"><span class="tag" style="background:${RANK_COLORS[c.rank]}">${c.rank}</span> ${c.name}</button>`; };
  const recipeHtml = (r) => { const pair = findRetiredPair(r.a, r.b); const mb = pair ? ` <button type="button" class="treeMergeBtn" data-ma="${pair[0]}" data-mb="${pair[1]}">✨がっぺい！</button>` : ''; return `<div class="recipe">${tag(r.a)} ＋ ${tag(r.b)} ＝ ${tag(r.result)}${mb}</div>`; };

  let detailHistory = [];
  // 引退ルームから指定ペア(idA, idB)の最も強い個体UIDペアを探す
  function findRetiredPair(idA, idB) {
    const ret = (PFRanch.getState().retired || []).slice().sort((x, y) => (y.stats.pow + y.stats.int + y.stats.lif) - (x.stats.pow + x.stats.int + x.stats.lif));
    const a = ret.find((r) => r.charId === idA);
    if (!a) return null;
    const b = ret.find((r) => r.charId === idB && r.uid !== a.uid);
    return b ? [a.uid, b.uid] : null;
  }
  function hasRetired(cid) { return (PFRanch.getState().retired || []).some((r) => r.charId === cid); }

  function renderTreeHtml(node, depth = 0) {
    const indent = depth * 12;
    const ownedMark = hasRetired(node.id) ? '<span class="haveTag">✅所持</span>' : '';
    if (!node.left || !node.right) {
      return `<div class="treeNode g" style="margin-left:${indent}px">🌱 ${tag(node.id)} ${ownedMark}</div>`;
    }
    const pair = findRetiredPair(node.left.id, node.right.id);
    const mergeBtn = pair ? `<button type="button" class="treeMergeBtn" data-ma="${pair[0]}" data-mb="${pair[1]}">✨がっぺい！</button>` : '';
    return `<div class="treeNode" style="margin-left:${indent}px">${depth === 0 ? '★ ' : '↳ '}${tag(node.id)} ${ownedMark} ${mergeBtn} <small>＝ ${BY_ID[node.left.id].name} ＋ ${BY_ID[node.right.id].name}</small></div>` +
      renderTreeHtml(node.left, depth + 1) + renderTreeHtml(node.right, depth + 1);
  }

  function showDetail(c, pushHist = false) {
    if (!pushHist) detailHistory = [];
    const max = 999;
    const stats = STAT_KEYS.map((k) => { const sg = c.statGrowth[k]; return `<div class="stat"><span>${STAT_NAMES[k]} <i class="gr" style="background:${PFChars.STAT_GROWTH_COLOR[sg]}">${sg}</i></span><div class="bar"><i style="width:${Math.min(100, c.base[k] / max * 100 * 1.6)}%"></i></div><b>${c.base[k]}</b></div>`; }).join('') + '<div style="font-size:11px;color:#555;margin:3px 0 6px">成長率ランク：A(超あがりやすい) → F(超あがりにくい)</div>';
    const mk = recipesFor(c.id).map(recipeHtml).join('') || '<div class="recipe">ぼくじょうで えらべる！（Gランク）</div>';
    const used = usedIn(c.id).map(recipeHtml).join('') || '<div class="recipe">これいじょうのがっぺいはなし（さいごのゴール！）</div>';

    let gNeedsHtml = '';
    let treeHtml = '';
    if (c.rank !== 'G') {
      const needs = calcBaseGNeeds(c.id);
      const total = Object.values(needs).reduce((a, b) => a + b, 0);
      const pills = Object.entries(needs).sort((a, b) => b[1] - a[1]).map(([id, cnt]) =>
        `<button type="button" class="gNeedPill" data-jump="${id}">${BY_ID[id].name} <b>×${cnt}</b></button>`
      ).join('');
      gNeedsHtml = `<h3>📦 必要なGランク（ごうけい ${total}たい）</h3><div class="gNeeds">${pills}</div>`;
      treeHtml = `<details class="treeDetails"><summary>🌳 Gランクまでの合体ツリーをみる</summary><div class="treeBox">${renderTreeHtml(buildTree(c.id))}</div></details>`;
    }

    const backBtn = detailHistory.length ? `<button id="dexBackBtn" class="miniBtn" type="button" style="margin-bottom:6px">◀ ${BY_ID[detailHistory[detailHistory.length - 1]].name} にもどる</button>` : '';
    $('#modalCard').innerHTML = `${backBtn}<div class="top"></div><h2 style="text-align:center">${c.name}</h2>
      <p style="text-align:center;margin:0"><span class="tag" style="background:${RANK_COLORS[c.rank]};color:#fff;border-radius:6px;padding:0 8px;font-weight:900">${c.rank}ランク</span> ${c.profileName}</p>
      <p>${c.desc}</p>${stats}
      <div class="stat"><span>じゅみょう</span><b style="width:auto">${c.lifespan}しゅう（${c.growthTypeName}）</b></div>
      <div class="stat"><span>ガッツ回復</span><b style="width:auto">${c.gutsSpeed.toFixed(1)}/秒（${c.gutsSpeedLabel}・固定）</b></div>
      <h3>★この国の固有技</h3><div class="skills">${PFSkills.UNIQUE_SKILLS.filter((s) => s.owner === c.id).map((s) => `<span class="chip ${s.type}">${s.name} (${PFBattle.RANGE_NAMES[s.range]})</span>`).join('')}</div>
      <h3>つくりかた <small>(タップでたどれるよ)</small></h3>${mk}${gNeedsHtml}${treeHtml}
      <h3>つかいみち</h3>${used}<button class="close">とじる</button>`;
    $('#modalCard .top').appendChild(makeCanvas(c.id, 180));
    $('#modal').hidden = false;
    $('#modalCard .close').onclick = () => { $('#modal').hidden = true; detailHistory = []; };
    const bk = $('#dexBackBtn');
    if (bk) bk.onclick = () => { const prevId = detailHistory.pop(); if (prevId && BY_ID[prevId]) showDetail(BY_ID[prevId], true); };
    $('#modalCard').querySelectorAll('[data-ma]').forEach((btn) => { btn.onclick = () => PFRanch.mergeDirect(btn.dataset.ma, btn.dataset.mb); });
    $('#modalCard').querySelectorAll('[data-jump]').forEach((btn) => {
      btn.onclick = () => {
        const target = BY_ID[btn.dataset.jump];
        if (!target || target.id === c.id) return;
        detailHistory.push(c.id);
        showDetail(target, true);
      };
    });
  }

  function renderDex() {
    const tabs = $('#rankTabs'); tabs.innerHTML = '';
    ['ALL', ...RANKS].forEach((r) => {
      const b = document.createElement('button'); b.textContent = r === 'ALL' ? 'ぜんぶ' : r; if (r === rankFilter) b.className = 'on';
      b.onclick = () => { rankFilter = r; renderDex(); }; tabs.appendChild(b);
    });
    const g = $('#dexGrid'); g.innerHTML = '';
    CHARACTERS.filter((c) => rankFilter === 'ALL' || c.rank === rankFilter).forEach((c) => g.appendChild(tile(c, showDetail)));
  }

  function setSlot(id, cid) {
    const el = $('#' + id); const c = cid ? BY_ID[cid] : null;
    el.querySelector('canvas').getContext('2d').clearRect(0, 0, 140, 140);
    if (c) FarmRenderer.renderToCanvas(el.querySelector('canvas'), c.id, 'normal', 0.3);
    el.querySelector('.nm').textContent = c ? c.name : (id === 'slotR' ? '？' : 'えらんでね');
  }
  function updateMerge() {
    setSlot('slotA', merge.a); setSlot('slotB', merge.b);
    let res = null;
    if (merge.a && merge.b) res = findResult(merge.a, merge.b);
    setSlot('slotR', res);
    if (merge.a && merge.b && !res) { FarmRenderer.renderToCanvas($('#slotR canvas'), merge.a, 'happy', 0.3); $('#slotR .nm').textContent = BY_ID[merge.a].name + ' (うまれかわり)'; }
    if (res) { FarmRenderer.renderToCanvas($('#slotR canvas'), res, 'happy', 0.3); $('#slotR .nm').textContent = BY_ID[res].name + '！'; }
  }
  function renderMergePick() {
    const g = $('#mergePick'); g.innerHTML = '';
    CHARACTERS.forEach((c) => g.appendChild(tile(c, () => {
      if (!merge.a || (merge.a && merge.b)) { merge.a = c.id; merge.b = null; } else { merge.b = c.id; }
      updateMerge();
    })));
  }

  function go(name) {
    if (name === 'ranch') PFRanch.render();
    if (name === 'dex') renderDex();
    if (name === 'versus' && !PFNet.isConnected()) PFVersus.renderPick();
    if (name === 'freebattle') PFFreeBattle.render();
    if (name !== 'battle') {
      if (name === 'title') PFAudio.playBgm('title');
      else if (name === 'ranch') {
        const rm = PFRanch.getState().ranch;
        const mon = rm ? PFFarm.calendar(rm.week).month : 4;
        PFAudio.playBgm(PFAudio.ranchTrackForMonth(mon));
      } else PFAudio.playBgm('dex');
    }
    document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('show', s.id === 'screen-' + name));
    document.querySelectorAll('#nav button').forEach((b) => b.classList.toggle('on', b.dataset.screen === name));
  }
  const bgmBtn = $('#bgmBtn');
  if (bgmBtn) {
    const syncBgmBtn = () => { bgmBtn.textContent = PFAudio.isMuted() ? '🔇 おとOFF' : '🔊 おとON'; };
    syncBgmBtn();
    bgmBtn.onclick = () => { PFAudio.toggleMute(); syncBgmBtn(); };
  }
  // iPad / iOS Safari のピンチズーム＆ダブルタップズームを防止
  ['gesturestart', 'gesturechange', 'gestureend'].forEach((ev) => {
    document.addEventListener(ev, (e) => e.preventDefault(), { passive: false });
  });
  let lastTouchEnd = 0;
  document.addEventListener('touchend', (e) => {
    const now = Date.now();
    if (now - lastTouchEnd <= 300 && !(e.target && e.target.tagName === 'INPUT')) {
      e.preventDefault();
      if (e.target && e.target.closest) { const btn = e.target.closest('button, .tile'); if (btn && !btn.disabled) btn.click(); }
    }
    lastTouchEnd = now;
  }, { passive: false });
  window.PFGo = go;
  document.querySelectorAll('#nav button[data-screen]').forEach((b) => { b.onclick = () => go(b.dataset.screen); });
  document.querySelectorAll('[data-go]').forEach((b) => { b.onclick = () => go(b.dataset.go); });
  $('#modal').onclick = (e) => { if (e.target.id === 'modal') $('#modal').hidden = true; };

  // タイトルのヒーローボールはゆらゆら動く
  const hero = $('#heroCanvas');
  (function loop(t) { FarmRenderer.renderToCanvas(hero, 'poland', 'normal', t / 1000); requestAnimationFrame(loop); })(0);

  PFBattleUI.init(); PFRanch.init(); PFVersus.init(); PFFreeBattle.init(); renderDex(); renderMergePick(); updateMerge(); go(/^#join=/.test(location.hash) ? 'versus' : (location.hash.slice(1) || 'title'));
  window.__pf = { go, showDetail }; // デバッグ用
})();
