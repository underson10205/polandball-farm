// ブラウザE2E(通信対戦・2タブ): node tests/e2e_versus.js
const { spawn } = require('child_process');
const fs = require('fs');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function attach(wsUrl) {
  const ws = new WebSocket(wsUrl);
  await new Promise((r) => { ws.onopen = r; });
  let id = 0; const pending = {}; const errors = [];
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.id && pending[m.id]) pending[m.id](m.result || m.error);
    if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text);
  };
  const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending[i] = r; ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async (x) => { const r = await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) errors.push(JSON.stringify(r.exceptionDetails)); return r.result && r.result.value; };
  const shot = async (f) => { const s = await send('Page.captureScreenshot', { format: 'png' }); fs.writeFileSync(f, Buffer.from(s.data, 'base64')); };
  await send('Runtime.enable'); await send('Page.enable');
  return { send, ev, shot, errors, ws };
}

(async () => {
  const srv = spawn('python3', ['-m', 'http.server', '8780'], { cwd: __dirname + '/..', stdio: 'ignore' });
  const chrome = spawn('google-chrome', ['--headless=new', '--no-sandbox', '--disable-gpu', '--remote-debugging-port=9336', '--window-size=900,1100', 'http://localhost:8780/index.html#versus'], { stdio: 'ignore' });
  await sleep(2500);
  // 2つ目のタブを開く
  await fetch('http://localhost:9336/json/new?http://localhost:8780/index.html#versus', { method: 'PUT' });
  await sleep(1500);
  const pages = (await (await fetch('http://localhost:9336/json')).json()).filter((t) => t.type === 'page');
  const host = await attach(pages[0].webSocketDebuggerUrl);
  const guest = await attach(pages[1].webSocketDebuggerUrl);
  await host.ev('window.alert = () => {}; window.confirm = () => true;');
  await guest.ev('window.alert = () => {}; window.confirm = () => true;');

  // 1) ホストがボール選択 → へやをつくる
  await host.ev("document.querySelectorAll('#vsPick .tile')[0].click(); document.getElementById('vsHost').click();");
  let code = '';
  for (let i = 0; i < 30; i++) {
    code = await host.ev("document.getElementById('vsCodeBig').textContent.trim()");
    if (/^\d{4}$/.test(code)) break;
    await sleep(300);
  }
  const hasQR = await host.ev("!!document.querySelector('#vsQR svg')");
  console.log('host room:', code, 'QR:', hasQR);

  // 2) ゲストが別ボール選択 → コード入力 → 参加
  await guest.ev(`document.querySelectorAll('#vsPick .tile')[1].click(); document.getElementById('vsCode').value = '${code}'; document.getElementById('vsJoin').click();`);
  for (let i = 0; i < 30; i++) {
    const ready = await host.ev("!document.getElementById('vsStart').hidden");
    if (ready) break;
    await sleep(300);
  }
  console.log('host start visible:', await host.ev("!document.getElementById('vsStart').hidden"), 'guest opp:', await guest.ev("PFVersus._state().oppSpec && PFVersus._state().oppSpec.name"));
  await host.shot('/tmp/shots/versus_lobby.png');

  // 3) 対戦スタート！
  await host.ev("document.getElementById('vsStart').click()");
  await sleep(2200); // イントロ終了待ち
  console.log('in battle host/guest:', await host.ev("document.getElementById('screen-battle').classList.contains('show')"), await guest.ev("document.getElementById('screen-battle').classList.contains('show')"));

  // 4) 両者から操作して同期を確認
  await host.ev("document.querySelector('#skillBtns [data-sk]:not(:disabled)') && document.querySelector('#skillBtns [data-sk]:not(:disabled)').click()");
  await sleep(400);
  await guest.ev("document.querySelector('#skillBtns [data-sk]:not(:disabled)') && document.querySelector('#skillBtns [data-sk]:not(:disabled)').click()");
  await sleep(600);
  const hSnap = await host.ev("JSON.stringify({aHp: PFBattleUI._state().b.a.hp, bHp: PFBattleUI._state().b.b.hp, dist: PFBattleUI._state().b.dist})");
  const gSnap = await guest.ev("JSON.stringify({aHp: PFBattleUI._state().b.a.hp, bHp: PFBattleUI._state().b.b.hp, dist: PFBattleUI._state().b.dist})");
  console.log('host state:', hSnap);
  console.log('guest state:', gSnap);
  await guest.shot('/tmp/shots/versus_battle_guest.png');

  const errs = [...host.errors, ...guest.errors];
  console.log('JS errors:', errs.length ? errs : 'none');
  const ok = /^\d{4}$/.test(code) && hasQR && hSnap === gSnap && errs.length === 0;
  chrome.kill(); srv.kill();
  process.exit(ok ? 0 : 1);
})();
