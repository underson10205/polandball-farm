// ブラウザE2E(併合・殿堂入り): node tests/e2e_merge.js
const { spawn } = require('child_process'); const fs = require('fs');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const srv = spawn('python3', ['-m', 'http.server', '8779'], { cwd: __dirname + '/..', stdio: 'ignore' });
  const chrome = spawn('google-chrome', ['--headless=new', '--no-sandbox', '--disable-gpu', '--remote-debugging-port=9335', '--window-size=900,1500', 'about:blank'], { stdio: 'ignore' });
  await sleep(2500);
  const targets = await (await fetch('http://localhost:9335/json')).json();
  const ws = new WebSocket(targets.find((t) => t.type === 'page').webSocketDebuggerUrl); await new Promise((r) => { ws.onopen = r; });
  let id = 0; const pending = {}; const errors = [];
  ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && pending[m.id]) pending[m.id](m.result || m.error); if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text); };
  const send = (method, params = {}) => new Promise((r) => { const i = ++id; pending[i] = r; ws.send(JSON.stringify({ id: i, method, params })); });
  const ev = async (x) => { const r = await send('Runtime.evaluate', { expression: x, returnByValue: true, awaitPromise: true }); if (r.exceptionDetails) errors.push(JSON.stringify(r.exceptionDetails)); return r.result && r.result.value; };
  const shot = async (f, full) => { const s = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: !!full }); fs.writeFileSync(f, Buffer.from(s.data, 'base64')); };
  await send('Runtime.enable'); await send('Page.enable');
  await send('Page.navigate', { url: 'http://localhost:8779/index.html#ranch' }); await sleep(1200);
  const mk = (uid, charId, name, v, skills) => ({ uid, charId, name, stats: { lif: v * 2, pow: v, int: v, ski: v, spd: v, def: v }, skills, weeks: 120 });
  const save = { money: 3000, items: {}, ranch: null, discovered: ['poland', 'lithuania'], breederRank: 0, trophies: [],
    retired: [mk('a', 'poland', 'ポーランド', 200, ['tackle', 'spark', 'headbutt']), mk('b', 'lithuania', 'リトアニア', 100, ['tackle', 'spark', 'beam']), mk('c', 'japan', '日本', 80, ['tackle', 'spark'])],
    hall: [mk('a', 'poland', 'ポーランド', 200, ['tackle', 'spark', 'headbutt']), mk('b', 'lithuania', 'リトアニア', 100, ['tackle', 'spark', 'beam']), mk('c', 'japan', '日本', 80, ['tackle', 'spark'])] };
  await ev(`localStorage.setItem('polandball-farm-save-v2', ${JSON.stringify(JSON.stringify(save))}); location.reload()`); await sleep(1500);
  await ev('window.confirm = () => true');
  console.log('retired cards:', await ev("document.querySelectorAll('#retiredList .tile').length"), ' hall cards:', await ev("document.querySelectorAll('#hallList .tile').length"));
  // レシピ外 (ポーランド + 日本)
  await ev("document.querySelector('#retiredList [data-uid=a]').click()"); await ev("document.querySelector('#retiredList [data-uid=c]').click()");
  console.log('no recipe:', await ev("document.getElementById('mergeInfo').innerText + ' / btn disabled=' + document.getElementById('mergeBtn').disabled"));
  // ポーランド + リトアニア
  await ev("document.querySelector('#retiredList [data-uid=c]').click(); document.querySelector('#retiredList [data-uid=b]').click()");
  console.log('recipe ok:', (await ev("document.getElementById('mergeInfo').innerText + ' / btn disabled=' + document.getElementById('mergeBtn').disabled")).replace(/\n/g, ' | '));
  await shot('/tmp/shots/merge_pick.png', true);
  await ev("document.getElementById('mergeBtn').click()"); await sleep(1000); await shot('/tmp/shots/merge_anim1.png');
  await sleep(2200); await shot('/tmp/shots/merge_anim2.png');
  console.log('result text:', await ev("document.getElementById('mergeTxt').textContent"));
  await ev("document.getElementById('mergeOk').click()"); await sleep(300);
  console.log('ranch:', await ev("JSON.stringify({id: PFRanch.getState().ranch.charId, pow: PFRanch.getState().ranch.stats.pow, skills: PFRanch.getState().ranch.skills, retired: PFRanch.getState().retired.map(r=>r.uid), hall: PFRanch.getState().hall.length, merges: PFRanch.getState().mergeCount})"));
  // 殿堂入りでれんしゅう対戦 (牧場がある間はピック画面にいないので、一度引退扱いにして確認)
  await ev("const G=PFRanch.getState(); G.ranch=null; PFRanch.render();");
  await ev("document.querySelector('#hallList [data-uid=a]').click()"); await sleep(200);
  await ev("document.querySelector('#modalCard [data-p=\"0\"]').click()"); await sleep(800);
  console.log('practice battle shown:', await ev("document.getElementById('screen-battle').classList.contains('show')"), await ev("document.getElementById('battleTitle').textContent"));
  // 図鑑のシルエット
  await ev("PFGo('dex')"); await sleep(300);
  console.log('dex silhouettes:', await ev("[...document.querySelectorAll('#dexGrid canvas')].filter(c=>c.style.filter).length"));
  console.log('JS errors:', errors.length ? errors : 'none');
  chrome.kill(); srv.kill(); process.exit(errors.length ? 1 : 0);
})();
