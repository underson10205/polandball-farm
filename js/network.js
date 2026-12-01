// 1vs1 通信レイヤ: PeerJS (WebRTC) + 同一ブラウザ用 BroadcastChannel フォールバック。
// ホストが 4けたのへやコードで待ち受け、ゲストがコード/QRで参加する。
window.PFNet = (() => {
  const PREFIX = 'pbfarm26-';
  const ICE = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }];
  const BC_NAME = 'pbfarm26';
  let peer = null, bc = null, link = null, role = null, code = '', cid = '', pingTimer = null, pingMs = 0, useBC = true;
  const handlers = { status() {}, connected() {}, disconnected() {}, message() {}, error() {} };
  const on = (ev, fn) => { handlers[ev] = fn || (() => {}); };
  const genCode = () => String(1000 + Math.floor(Math.random() * 9000));
  const genId = () => 'c_' + Math.random().toString(36).slice(2, 10);

  function cleanup() {
    clearInterval(pingTimer); pingTimer = null;
    if (link) { const l = link; link = null; try { l.close(); } catch (e) { /* noop */ } }
    if (peer) { try { peer.destroy(); } catch (e) { /* noop */ } peer = null; }
    if (bc) { try { bc.close(); } catch (e) { /* noop */ } bc = null; }
    role = null; code = ''; cid = ''; pingMs = 0;
  }

  function setLink(l) {
    if (link) { try { l.close(); } catch (e) { /* noop */ } return false; }
    link = l;
    l.onmessage = (d) => {
      if (!d || typeof d !== 'object') return;
      if (d.type === '__ping') return send('__pong', d.payload);
      if (d.type === '__pong') { pingMs = Math.max(1, Math.round((Date.now() - (d.payload && d.payload.t || Date.now())) / 2)); return; }
      handlers.message(d.type, d.payload);
    };
    l.onclose = () => { if (link === l) { link = null; clearInterval(pingTimer); handlers.disconnected(); } };
    pingTimer = setInterval(() => send('__ping', { t: Date.now() }), 2000);
    handlers.connected(role);
    return true;
  }

  function send(type, payload) {
    if (!link) return false;
    try { link.send({ type, payload }); return true; } catch (e) { return false; }
  }

  const peerLink = (conn) => ({ conn, onmessage: null, onclose: null, send: (d) => conn.send(d), close: () => conn.close() });
  function bcLink(myCid, from) {
    const l = { onmessage: null, onclose: null, send: (d) => bc && bc.postMessage({ kind: 'data', cid: myCid, from, data: d }), close: () => { try { bc && bc.postMessage({ kind: 'bye', cid: myCid, from }); } catch (e) { /* noop */ } } };
    l.cid = myCid; return l;
  }

  // ホスト: へやをつくる。コードを返す。
  function host(opts = {}) {
    cleanup(); role = 'host'; code = genCode(); useBC = !opts.noBC;
    const myCode = code;
    if (useBC && typeof BroadcastChannel !== 'undefined') {
      bc = new BroadcastChannel(BC_NAME);
      bc.onmessage = (e) => {
        const m = e.data || {};
        if (m.kind === 'join' && m.code === myCode && !link) { const l = bcLink(m.cid, 'h'); bc.postMessage({ kind: 'accept', cid: m.cid, code: myCode }); setLink(l); }
        else if (m.kind === 'data' && link && link.cid === m.cid && m.from === 'g') link.onmessage && link.onmessage(m.data);
        else if (m.kind === 'bye' && link && link.cid === m.cid && m.from === 'g') link.onclose && link.onclose();
      };
    }
    return new Promise((resolve) => {
      let settled = false; const done = () => { if (!settled) { settled = true; resolve(myCode); } };
      handlers.status(`へや ${myCode} でまっているよ`);
      if (typeof window.Peer === 'undefined') return done();
      try { peer = new window.Peer(PREFIX + myCode, { debug: 0, config: { iceServers: ICE } }); } catch (e) { return done(); }
      const to = setTimeout(done, 6500);
      peer.on('open', () => { clearTimeout(to); done(); });
      peer.on('connection', (conn) => {
        const pl = peerLink(conn);
        conn.on('open', () => { if (link) { try { conn.send({ type: '__full' }); } catch (e) { /* noop */ } setTimeout(() => conn.close(), 150); return; } setLink(pl); });
        conn.on('data', (d) => { if (link === pl && pl.onmessage) pl.onmessage(d); });
        conn.on('close', () => { if (link === pl && pl.onclose) pl.onclose(); });
      });
      peer.on('error', (err) => { clearTimeout(to); handlers.error(err); done(); });
    });
  }

  // ゲスト: コードでへやにはいる。つながったら resolve、だめなら reject。
  function join(inputCode, opts = {}) {
    cleanup(); role = 'guest'; code = String(inputCode).trim(); cid = genId(); useBC = !opts.noBC;
    return new Promise((resolve, reject) => {
      let settled = false, retry = null;
      const ok = () => { if (!settled) { settled = true; clearInterval(retry); clearTimeout(to); resolve(); } };
      const fail = (msg) => { if (!settled) { settled = true; clearInterval(retry); clearTimeout(to); cleanup(); reject(new Error(msg)); } };
      const prev = handlers.connected; handlers.connected = (r) => { handlers.connected = prev; ok(); prev(r); };
      const to = setTimeout(() => fail(`へや「${code}」がみつからないよ。コードをたしかめてね`), 9000);
      if (useBC && typeof BroadcastChannel !== 'undefined') {
        bc = new BroadcastChannel(BC_NAME);
        const myCid = cid;
        bc.onmessage = (e) => {
          const m = e.data || {};
          if (m.kind === 'accept' && m.cid === myCid) setLink(bcLink(myCid, 'g'));
          else if (m.kind === 'data' && link && link.cid === myCid && m.from === 'h') link.onmessage && link.onmessage(m.data);
          else if (m.kind === 'bye' && link && link.cid === myCid && m.from === 'h') link.onclose && link.onclose();
        };
        const ping = () => bc && bc.postMessage({ kind: 'join', code, cid: myCid }); ping(); retry = setInterval(ping, 700);
      }
      if (typeof window.Peer === 'undefined') return;
      try { peer = new window.Peer(undefined, { debug: 0, config: { iceServers: ICE } }); } catch (e) { return; }
      peer.on('open', () => {
        if (link) return; const conn = peer.connect(PREFIX + code, { reliable: true }); const pl = peerLink(conn);
        conn.on('open', () => { if (!link) setLink(pl); });
        conn.on('data', (d) => { if (d && d.type === '__full') return fail('へやがいっぱいだよ'); if (link === pl && pl.onmessage) pl.onmessage(d); });
        conn.on('close', () => { if (link === pl && pl.onclose) pl.onclose(); });
      });
      peer.on('error', (err) => { handlers.error(err); /* BroadcastChannel側で接続できる場合があるのでタイムアウトまで待つ */ });
    });
  }

  return { host, join, send, on, close: cleanup, isConnected: () => !!link, getRole: () => role, getCode: () => code, getPing: () => pingMs };
})();
