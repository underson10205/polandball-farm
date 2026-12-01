// 効果音 (WebAudio) + シーン別BGM (MP3ループ再生・ミュート切替・自動再生ロック解除対応)
window.PFAudio = (() => {
  const TRACKS = {
    title: 'bgm/title.mp3',
    ranch: 'bgm/ranch.mp3',
    dex: 'bgm/dex.mp3',
    battle: 'bgm/battle.mp3',
    battle_boss: 'bgm/battle_boss.mp3',
    victory: 'bgm/victory.mp3',
  };
  let ctx = null, bgmEl = null, curTrack = null, pendingTrack = null;
  let muted = false;
  try { muted = localStorage.getItem('pf-bgm-muted') === '1'; } catch (e) { /* noop */ }

  function ensureCtx() {
    if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { /* noop */ } }
    if (ctx && ctx.state === 'suspended') { try { ctx.resume(); } catch (e) { /* noop */ } }
    return ctx;
  }
  function tone(freq, dur, type, vol, delay = 0, slide = 0) {
    if (muted) return;
    const c = ensureCtx(); if (!c) return;
    const t0 = c.currentTime + delay; const o = c.createOscillator(); const g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t0); if (slide) o.frequency.linearRampToValueAtTime(freq + slide, t0 + dur);
    g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + dur); o.connect(g); g.connect(c.destination); o.start(t0); o.stop(t0 + dur);
  }
  const SE = {
    hit: () => tone(180, 0.14, 'square', 0.15, 0, -90),
    miss: () => tone(500, 0.1, 'sine', 0.08, 0, -200),
    win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.2, 'triangle', 0.18, i * 0.12)),
    lose: () => [392, 330, 262].forEach((f, i) => tone(f, 0.25, 'sawtooth', 0.1, i * 0.18)),
  };
  function play(name) { try { if (SE[name]) SE[name](); } catch (e) { /* noop */ } }

  function playBgm(track, loop = true) {
    if (!TRACKS[track]) return;
    pendingTrack = track;
    if (muted) { curTrack = track; return; }
    if (bgmEl && curTrack === track && !bgmEl.paused) return;
    stopBgm(false);
    curTrack = track;
    try {
      const a = new Audio(TRACKS[track]);
      a.loop = loop;
      a.volume = track === 'battle' || track === 'battle_boss' ? 0.34 : 0.30;
      bgmEl = a;
      const p = a.play();
      if (p && p.catch) p.catch(() => { /* 初回タップ待ち */ });
    } catch (e) { /* noop */ }
  }
  function stopBgm(clearPending = true) {
    if (bgmEl) { try { bgmEl.pause(); bgmEl.currentTime = 0; } catch (e) { /* noop */ } bgmEl = null; }
    curTrack = null;
    if (clearPending) pendingTrack = null;
  }
  function unlock() {
    ensureCtx();
    if (!muted && pendingTrack && (!bgmEl || bgmEl.paused)) playBgm(pendingTrack);
  }
  function toggleMute() {
    muted = !muted;
    try { localStorage.setItem('pf-bgm-muted', muted ? '1' : '0'); } catch (e) { /* noop */ }
    if (muted) stopBgm(false);
    else if (pendingTrack) playBgm(pendingTrack);
    return muted;
  }

  // ユーザーの最初の操作で自動再生ロックを解除
  if (typeof window !== 'undefined') {
    ['pointerdown', 'keydown'].forEach((ev) => window.addEventListener(ev, unlock, { passive: true }));
  }

  return { play, playBgm, stopBgm, toggleMute, isMuted: () => muted };
})();
