// かんたんな効果音 (WebAudio)。ブラウザの自動再生制限のため、最初のタップ後に鳴る。
window.PFAudio = (() => {
  let ctx = null; let enabled = true;
  function ensure() { if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { enabled = false; } } return ctx; }
  function tone(freq, dur, type, vol, delay = 0, slide = 0) {
    const c = ensure(); if (!c || !enabled) return;
    const t0 = c.currentTime + delay; const o = c.createOscillator(); const g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t0); if (slide) o.frequency.linearRampToValueAtTime(freq + slide, t0 + dur);
    g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + dur); o.connect(g); g.connect(c.destination); o.start(t0); o.stop(t0 + dur);
  }
  const SE = {
    hit: () => tone(180, 0.14, 'square', 0.15, 0, -90), miss: () => tone(500, 0.1, 'sine', 0.08, 0, -200),
    win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.2, 'triangle', 0.18, i * 0.12)),
    lose: () => [392, 330, 262].forEach((f, i) => tone(f, 0.25, 'sawtooth', 0.1, i * 0.18)),
  };
  function play(name) { try { if (SE[name]) SE[name](); } catch (e) { /* noop */ } }
  return { play };
})();
