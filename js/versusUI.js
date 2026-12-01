// つうしんたいせんの画面 (ロビー)。ホスト権威型: ホストがバトルを進め、ゲストは操作を送って状態を受け取る。
window.PFVersus = (() => {
  const { BY_ID, RANK_COLORS } = PFChars;
  const $ = (s) => document.querySelector(s);
  const params = new URLSearchParams(location.search);
  const netOpts = { noBC: params.has('nobc') };
  let mySpec = null, oppSpec = null, mySel = null, inBattle = false;

  // 殿堂入りが空でも遊べるおためしボール
  function trialBalls() {
    return ['poland', 'prussia', 'japan'].map((id) => {
      const stats = PFTournament.enemyStats(id, 150, 1);
      return { uid: 'trial-' + id, charId: id, name: BY_ID[id].name + '(おためし)', stats, skills: PFTournament.enemySkills(stats, id) };
    });
  }
  const candidates = () => [...PFRanch.getState().hall, ...trialBalls()];

  function card(el, rec, spec) {
    const ch = BY_ID[rec.charId]; el.innerHTML = `<span class="badge" style="background:${RANK_COLORS[ch.rank]}">${ch.rank}</span>`;
    const cv = document.createElement('canvas'); cv.width = cv.height = 100; FarmRenderer.renderToCanvas(cv, rec.charId, 'normal', 0.3); el.appendChild(cv);
    el.insertAdjacentHTML('beforeend', `<div class="nm">${rec.name}</div>${spec ? '' : ''}<small>力${rec.stats.pow} 賢${rec.stats.int} 命${rec.stats.ski}<br>回${rec.stats.spd} 丈${rec.stats.def} 体${rec.stats.lif}<br>⚡回復${ch.gutsSpeed.toFixed(1)}/秒</small>`);
  }
  function renderPick() {
    const g = $('#vsPick'); g.innerHTML = '';
    candidates().forEach((rec) => {
      const d = document.createElement('div'); d.className = 'tile' + (mySel === rec.uid ? ' sel' : ''); card(d, rec);
      d.onclick = () => { if (PFNet.isConnected()) return; mySel = rec.uid; mySpec = PFBattle.sanitizeSpec(PFMerge.hallFighter(rec)); renderPick(); };
      g.appendChild(d);
    });
  }

  function showRoom(code) {
    $('#vsRoom').hidden = false; $('#vsMenu').hidden = true;
    const isHost = PFNet.getRole() === 'host';
    $('#vsCodeBig').textContent = isHost ? code : `へや ${code}`;
    $('#vsQR').innerHTML = '';
    if (isHost && window.qrcode) { const url = location.href.split('#')[0].split('?')[0] + '#join=' + code; const qr = window.qrcode(0, 'M'); qr.addData(url); qr.make(); $('#vsQR').innerHTML = qr.createSvgTag(5, 2); }
    card($('#vsMe'), { ...mySpec }); $('#vsOpp').innerHTML = '<div class="nm">…あいてをまってるよ</div>'; oppSpec = null;
    updateStart();
  }
  function status(t) { $('#vsStatus').textContent = t; }
  function updateStart() {
    const isHost = PFNet.getRole() === 'host', ready = PFNet.isConnected() && oppSpec;
    $('#vsStart').hidden = !(isHost && ready);
    if (!PFNet.isConnected()) status(isHost ? 'あいてがはいってくるのをまってるよ（コードかQRをおしえてね）' : 'つなげているよ…');
    else if (!oppSpec) status('つながった！ あいてのボールをまってるよ');
    else status(isHost ? 'じゅんびOK！「たたかう！」をおそう' : 'ホストがはじめるのをまってるよ');
  }
  function resetUI() { PFNet.close(); $('#vsRoom').hidden = true; $('#vsMenu').hidden = false; oppSpec = null; inBattle = false; renderPick(); }

  function startBattle(a, b, role) {
    inBattle = true;
    PFBattleUI.startNet({ role, a, b, title: `つうしんたいせん ${a.name} vs ${b.name}`, onEnd: () => { inBattle = false; PFGo('versus'); if (PFNet.isConnected()) updateStart(); else resetUI(); } });
  }

  function bindNet() {
    PFNet.on('connected', () => { PFNet.send('hello', { fighter: mySpec }); updateStart(); });
    PFNet.on('disconnected', () => { if (inBattle) PFBattleUI.remoteLost(); else { alert('あいてとのつうしんがきれたよ'); resetUI(); } });
    PFNet.on('message', (type, payload) => {
      if (type === 'hello') { const sp = PFBattle.sanitizeSpec(payload && payload.fighter); if (!sp) return; oppSpec = sp; card($('#vsOpp'), sp); updateStart(); }
      else if (type === 'start' && PFNet.getRole() === 'guest') { const a = PFBattle.sanitizeSpec(payload && payload.a), b = PFBattle.sanitizeSpec(payload && payload.b); if (a && b) startBattle(a, b, 'guest'); }
      else if (type === 'input') PFBattleUI.remoteInput(payload);
      else if (type === 'state') PFBattleUI.remoteState(payload);
    });
  }

  function init() {
    const m = location.hash.match(/^#join=(\d{4})$/); if (m) $('#vsCode').value = m[1];
    renderPick(); bindNet();
    const needPick = () => { if (!mySpec) { alert('さきにつかうボールをえらんでね'); return true; } return false; };
    $('#vsHost').onclick = async () => { if (needPick()) return; const code = await PFNet.host(netOpts); showRoom(code); };
    $('#vsJoin').onclick = async () => {
      if (needPick()) return; const code = $('#vsCode').value.trim();
      if (!/^\d{4}$/.test(code)) return alert('4けたのコードをいれてね');
      showRoom(code);
      try { await PFNet.join(code, netOpts); updateStart(); } catch (e) { alert(e.message); resetUI(); }
    };
    $('#vsStart').onclick = () => { if (!(oppSpec && mySpec)) return; PFNet.send('start', { a: mySpec, b: oppSpec }); startBattle(mySpec, oppSpec, 'host'); };
    $('#vsLeave').onclick = resetUI;
  }
  return { init, renderPick, _state: () => ({ mySpec, oppSpec }) };
})();
