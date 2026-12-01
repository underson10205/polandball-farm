// ブラウザE2E: node tests/e2e.js  (google-chrome と python3 が必要)
const { spawn } = require('child_process');
const fs = require('fs');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const srv = spawn('python3', ['-m', 'http.server', '8777'], { cwd: __dirname + '/..', stdio: 'ignore' });
  const chrome = spawn('google-chrome', ['--headless=new', '--no-sandbox', '--disable-gpu', '--remote-debugging-port=9333', '--window-size=900,1800', 'about:blank'], { stdio: 'ignore' });
  await sleep(2500);
  const targets = await (await fetch('http://localhost:9333/json')).json();
  const ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl);
  await new Promise((r) => { ws.onopen = r; });
  let id = 0; const pending = {}; const errors = [];
  ws.onmessage = (ev) => {
    const msg = JSON.parse(ev.data);
    if (msg.id && pending[msg.id]) pending[msg.id](msg.result || msg.error);
    if (msg.method === 'Runtime.exceptionThrown') errors.push(msg.params.exceptionDetails.exception?.description || msg.params.exceptionDetails.text);
  };
  const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending[i] = r; ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async (expr) => { const r = await send('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) errors.push(JSON.stringify(r.exceptionDetails)); return r.result && r.result.value; };
  await send('Runtime.enable'); await send('Page.enable');
  await send('Page.navigate', { url: 'http://localhost:8777/index.html#ranch' }); await sleep(1500);
  await ev('localStorage.clear(); location.reload()'); await sleep(1500);
  await ev('window.confirm = () => true');
  await ev("document.querySelector('#pickGrid .tile').click()"); await sleep(300);
  const out = await ev(`(async () => {
    const q = (s) => document.querySelector(s); const click = (s) => { const b = q(s); if (b && !b.disabled) b.click(); };
    const r = {};
    r.started = !q('#ranchMain').hidden;
    for (let i = 0; i < 6; i++) click('#cLight button:nth-child(' + (i + 1) + ')');
    click('#cOther button:nth-child(1)'); click('#cHeavy button:nth-child(1)'); click('[data-feed=plain]'); click('[data-buy=drink]');
    r.week = PFRanch.getState().ranch.week; r.log = q('#ranchLog').innerText.split('\\n').slice(0, 3);
    // 一生ぶん進めて引退確認
    for (let i = 0; i < 400 && PFRanch.getState().ranch; i++) { if (!q('#modal').hidden) q('#modalCard .close') && q('#modalCard .close').click(); const m = PFRanch.getState().ranch; if (m.injured || m.fatigue > 60) click('[data-act=rest]'); else click('#cLight button:nth-child(' + (1 + i % 6) + ')'); }
    r.retired = PFRanch.getState().retired.length; r.hall = PFRanch.getState().hall.length;
    return JSON.stringify(r);
  })()`);
  console.log('E2E:', out);
  await sleep(300); await ev("document.getElementById('modal').hidden = true");
  const shot = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync('/tmp/shots/ranch_end.png', Buffer.from(shot.data, 'base64'));
  // 2体目を始めて牧場画面のスクショ
  await ev("document.querySelector('#pickGrid .tile:nth-child(3)').click()"); await sleep(300);
  await ev("PFRanch.getState().ranch.invite = {until: 9999}; PFRanch.render(); for (let i=0;i<4;i++) document.querySelector('#cLight button:nth-child(' + (i+1) + ')').click(); PFRanch.getState().money = 5000; document.querySelector('[data-camp=europe]').click();");
  await sleep(500); const shot2 = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true }); fs.writeFileSync('/tmp/shots/ranch_main.png', Buffer.from(shot2.data, 'base64'));
  console.log('JS errors:', errors.length ? errors : 'none');
  chrome.kill(); srv.kill(); process.exit(errors.length ? 1 : 0);
})();
