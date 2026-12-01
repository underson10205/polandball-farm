// ブラウザE2E(バトル): node tests/e2e_battle.js
const { spawn } = require('child_process'); const fs = require('fs');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const srv = spawn('python3', ['-m', 'http.server', '8778'], { cwd: __dirname + '/..', stdio: 'ignore' });
  const chrome = spawn('google-chrome', ['--headless=new', '--no-sandbox', '--disable-gpu', '--remote-debugging-port=9334', '--window-size=900,1100', 'about:blank'], { stdio: 'ignore' });
  await sleep(2500);
  const targets = await (await fetch('http://localhost:9334/json')).json();
  const ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl); await new Promise((r) => { ws.onopen = r; });
  let id = 0; const pending = {}; const errors = [];
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending[m.id]) pending[m.id](m.result || m.error); if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); };
  const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending[i] = r; ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async (x) => { const r = await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) errors.push(JSON.stringify(r.exceptionDetails)); return r.result && r.result.value; };
  const shot = async (f) => { const s = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(f, Buffer.from(s.data, 'base64')); };
  await send('Runtime.enable'); await send('Page.enable');
  await send('Page.navigate', { url: 'http://localhost:8778/index.html#ranch' }); await sleep(1200);
  await ev('localStorage.clear(); location.reload()'); await sleep(1200);
  await ev('window.confirm = () => true');
  await ev("document.querySelector('#pickGrid .tile').click()"); await sleep(300);
  // 月の4週目まで進め、ステータスを盛って大会へ
  await ev("for (let i=0;i<3;i++) document.querySelector('[data-act=rest]').click(); const m=PFRanch.getState().ranch; Object.keys(m.stats).forEach(k=>m.stats[k]=900); m.skills.push('headbutt','beam'); PFRanch.render();");
  console.log('cup button enabled:', await ev("!document.querySelector('[data-cup=\"0\"]').disabled"));
  const money0 = await ev('PFRanch.getState().money'); const week0 = await ev('PFRanch.getState().ranch.week');
  await ev("document.querySelector('[data-cup=\"0\"]').click()"); await sleep(400); await ev("document.getElementById('preFightBtn') && document.getElementById('preFightBtn').click()"); await sleep(600);
  console.log('battle screen shown:', await ev("document.getElementById('screen-battle').classList.contains('show')"));
  await sleep(1800); // READY/FIGHT のあと手動操作を試す
  await ev("document.querySelector('#moveBtns button[data-dir=\"-1\"]').click()"); await sleep(1500);
  console.log('manual move dist:', await ev('PFBattleUI._state().b.dist'), ' skillBtns:', await ev("document.querySelectorAll('#skillBtns [data-sk]').length"));
  await ev("document.querySelector('#skillBtns [data-sk]') && document.querySelector('#skillBtns [data-sk]:not(:disabled)') && document.querySelector('#skillBtns [data-sk]:not(:disabled)').click()"); await sleep(600);
  await shot('/tmp/shots/battle.png');
  await ev("document.getElementById('autoToggle').checked = true");
  for (let i = 0; i < 3; i++) {
    for (let k = 0; k < 120; k++) { if (await ev("!document.getElementById('battleOver').hidden")) break; await sleep(500); }
    console.log('round', i + 1, 'result:', await ev("document.getElementById('battleOverText').textContent"));
    await ev("document.getElementById('battleOverBtn').click()"); await sleep(400); await ev("document.getElementById('preFightBtn') && document.getElementById('preFightBtn').click()"); await sleep(400);
    if (await ev("document.getElementById('screen-ranch').classList.contains('show')")) break;
    await ev("document.getElementById('autoToggle').checked = true");
  }
  await sleep(500);
  console.log('back at ranch:', await ev("document.getElementById('screen-ranch').classList.contains('show')"));
  console.log('money', money0, '->', await ev('PFRanch.getState().money'), ' week', week0, '->', await ev('PFRanch.getState().ranch.week'), ' breederRank', await ev('PFRanch.getState().breederRank'));
  console.log('log:', (await ev("document.getElementById('ranchLog').innerText")).split('\n').slice(0, 3));
  console.log('JS errors:', errors.length ? errors : 'none');
  chrome.kill(); srv.kill(); process.exit(errors.length ? 1 : 0);
})();
