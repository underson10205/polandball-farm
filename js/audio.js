// モンスターファーム2風 オリジナル作曲BGM (全11曲・マルチトラックWebAudioシンセ) + 効果音
window.PFAudio = (() => {
  let ctx = null, masterGain = null, bgmGain = null;
  let timer = null, curTrack = null, pendingTrack = null, stepIdx = 0;
  let muted = false;
  try { muted = localStorage.getItem('pf-bgm-muted') === '1'; } catch (e) { /* noop */ }

  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

  // 音名パーサ: 'C5' -> 72, 'F#4' -> 66, 'Bb4' -> 70, '-' or null -> 休符
  const NOTE_BASE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function noteToMidi(n) {
    if (!n || n === '-' || n === '.') return null;
    const m = /^([A-G])([#b]?)(-?\d)$/.exec(n);
    if (!m) return null;
    return NOTE_BASE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (Number(m[3]) + 1) * 12;
  }
  const parseSeq = (str) => str.trim().split(/\s+/).map(noteToMidi);

  // 全11曲のオリジナル楽曲データ（メロディ / ベース / 伴奏アルペジオ / ドラム）
  const SONGS = {
    title: {
      name: '♪ はじまりのファーム',
      bpm: 128, leadWave: 'triangle', bassWave: 'sine', arpWave: 'sine', vol: 0.28,
      mel: parseSeq('C5 E5 G5 - A5 G5 E5 - F5 A5 G5 E5 D5 - - - E5 G5 C6 - B5 A5 G5 - A5 G5 F5 E5 D5 - G4 - C5 E5 G5 - A5 G5 E5 - F5 G5 A5 B5 C6 - - - B5 A5 G5 F5 E5 G5 D5 - C5 - - - - - - -'),
      bas: parseSeq('C3 - G3 - C3 - G3 - F3 - C4 - G3 - D3 - C3 - G3 - E3 - B3 - F3 - C4 - G3 - G2 - C3 - G3 - C3 - G3 - F3 - G3 - C3 - G3 - F3 - G3 - E3 - G3 - C3 - G3 - C3 - - -'),
      arp: parseSeq('E4 G4 C5 G4 E4 G4 C5 G4 F4 A4 C5 A4 G4 B4 D5 B4 E4 G4 C5 G4 G4 B4 E5 B4 F4 A4 C5 A4 G4 B4 D5 B4 E4 G4 C5 G4 E4 G4 C5 G4 F4 A4 C5 A4 E4 G4 C5 G4 F4 A4 D5 B4 E4 G4 D5 B4 E4 G4 C5 G4 E4 - - -'),
      drm: 'k - h - s - h - k - h k s - h - k - h - s - h - k - h k s - h - k - h - s - h - k - h k s - h - k - h - s - h - k - h - s - k -'.split(' '),
    },
    ranch_spring: {
      name: '♪ 春のぼくじょう',
      bpm: 112, leadWave: 'triangle', bassWave: 'sine', arpWave: 'sine', vol: 0.25,
      mel: parseSeq('F5 - A5 G5 F5 - C5 - D5 F5 A5 - G5 - - - A5 - C6 Bb5 A5 - F5 - G5 A5 G5 F5 G5 - - - F5 - A5 G5 F5 - C5 - D5 F5 Bb5 A5 G5 - F5 - E5 G5 C6 - Bb5 A5 G5 - F5 - - - - - - -'),
      bas: parseSeq('F3 - C4 - F3 - C4 - Bb2 - F3 - C3 - G3 - F3 - C4 - D3 - A3 - G3 - D4 - C3 - G3 - F3 - C4 - F3 - C4 - Bb2 - F3 - C3 - G3 - C3 - G3 - C3 - G3 - F3 - C4 - F3 - - -'),
      arp: parseSeq('A4 C5 F5 C5 A4 C5 F5 C5 F4 Bb4 D5 Bb4 G4 C5 E5 C5 A4 C5 F5 C5 F4 A4 D5 A4 G4 Bb4 D5 Bb4 G4 C5 E5 C5 A4 C5 F5 C5 A4 C5 F5 C5 F4 Bb4 D5 Bb4 G4 C5 E5 C5 G4 C5 E5 C5 G4 Bb4 E5 C5 A4 C5 F5 C5 A4 - - -'),
      drm: 'k - - h s - h - k - - h s - h - k - - h s - h - k - - h s - h - k - - h s - h - k - - h s - h - k - - h s - h - k - - h s - - -'.split(' '),
    },
    ranch_summer: {
      name: '♪ 夏のぼくじょう',
      bpm: 126, leadWave: 'square', bassWave: 'triangle', arpWave: 'sine', vol: 0.22,
      mel: parseSeq('G5 B5 D6 - B5 G5 E5 - A5 C6 B5 A5 G5 - - - G5 A5 B5 D6 E6 - D6 B5 A5 G5 A5 B5 A5 - - - G5 B5 D6 - E6 D6 B5 - C6 B5 A5 G5 E5 - G5 - A5 B5 C6 - B5 A5 F#5 - G5 - - - - - - -'),
      bas: parseSeq('G3 - D4 - G3 - E3 - C3 - G3 - G3 - D4 - G3 - D4 - E3 - B3 - A3 - E4 - D3 - A3 - G3 - D4 - G3 - B3 - C3 - G3 - E3 - B3 - C3 - G3 - D3 - A3 - G3 - D4 - G3 - - -'),
      arp: parseSeq('B4 D5 G5 D5 B4 D5 G5 D5 C5 E5 A5 E5 B4 D5 G5 D5 B4 D5 G5 D5 B4 E5 G5 E5 C5 E5 A5 E5 A4 D5 F#5 D5 B4 D5 G5 D5 B4 D5 G5 D5 C5 E5 G5 E5 B4 E5 G5 E5 C5 E5 A5 E5 A4 D5 F#5 D5 B4 D5 G5 D5 B4 - - -'),
      drm: 'k - h k s - h - k - h k s - h s k - h k s - h - k - h k s - h - k - h k s - h - k - h k s - h s k - h k s - h - k - h - s - k -'.split(' '),
    },
    ranch_autumn: {
      name: '♪ 秋のぼくじょう',
      bpm: 102, leadWave: 'sine', bassWave: 'sine', arpWave: 'triangle', vol: 0.25,
      mel: parseSeq('F#5 - E5 D5 A5 - F#5 - G5 - F#5 E5 F#5 - - - B5 - A5 G5 F#5 - D5 - E5 - F#5 E5 D5 - - - D5 E5 F#5 A5 B5 - A5 - G5 F#5 E5 D5 E5 - - - F#5 - G5 A5 F#5 - E5 - D5 - - - - - - -'),
      bas: parseSeq('D3 - A3 - D3 - A3 - G3 - D4 - D3 - A3 - B2 - F#3 - D3 - A3 - A2 - E3 - D3 - A3 - D3 - A3 - G3 - D4 - E3 - B3 - A2 - E3 - D3 - A3 - A2 - E3 - D3 - A3 - D3 - - -'),
      arp: parseSeq('F#4 A4 D5 A4 F#4 A4 D5 A4 G4 B4 D5 B4 F#4 A4 D5 A4 F#4 B4 D5 B4 F#4 A4 D5 A4 E4 A4 C#5 A4 F#4 A4 D5 A4 F#4 A4 D5 A4 G4 B4 D5 B4 G4 B4 E5 B4 E4 A4 C#5 A4 F#4 A4 D5 A4 E4 A4 C#5 A4 F#4 A4 D5 A4 F#4 - - -'),
      drm: 'k - - - - h - - k - - - s - - - k - - - - h - - k - - - s - - - k - - - - h - - k - - - s - - - k - - - - h - - k - - - - - - -'.split(' '),
    },
    ranch_winter: {
      name: '♪ 冬のぼくじょう',
      bpm: 106, leadWave: 'sine', bassWave: 'sine', arpWave: 'sine', vol: 0.26,
      mel: parseSeq('Bb5 - F5 - G5 - D5 - Eb5 F5 G5 Bb5 A5 - - - C6 - Bb5 A5 Bb5 - F5 - G5 F5 Eb5 D5 C5 - - - Bb5 - A5 G5 F5 - D5 - Eb5 G5 Bb5 - A5 - G5 - F5 - G5 A5 Bb5 - - - Bb5 - - - - - - -'),
      bas: parseSeq('Bb2 - F3 - G2 - D3 - Eb3 - Bb3 - F3 - C4 - F3 - C4 - Bb2 - F3 - Eb3 - Bb3 - F3 - C4 - Bb2 - F3 - D3 - A3 - Eb3 - Bb3 - F3 - C4 - F3 - C4 - Bb2 - F3 - Bb2 - F3 - Bb2 - - -'),
      arp: parseSeq('D5 F5 Bb5 F5 D5 G5 Bb5 G5 G4 Bb4 Eb5 Bb4 A4 C5 F5 C5 A4 C5 F5 C5 D5 F5 Bb5 F5 G4 Bb4 Eb5 Bb4 A4 C5 F5 C5 D5 F5 Bb5 F5 D5 F5 A5 F5 G4 Bb4 Eb5 Bb4 A4 C5 F5 C5 A4 C5 F5 C5 D5 F5 Bb5 F5 D5 F5 Bb5 F5 D5 - - -'),
      drm: '- - h - - - h - - - h - - - h - - - h - - - h - - - h - - - h - - - h - - - h - - - h - - - h - - - h - - - h - - - h - - - - -'.split(' '),
    },
    dex: {
      name: '♪ ずかん・がっぺい工房',
      bpm: 116, leadWave: 'triangle', bassWave: 'triangle', arpWave: 'sine', vol: 0.24,
      mel: parseSeq('A5 E5 C#5 E5 A5 B5 C#6 - B5 A5 F#5 A5 E5 - - - D5 F#5 A5 - C#6 B5 A5 - B5 A5 G#5 F#5 E5 - - - A5 E5 C#5 E5 A5 B5 C#6 - D6 C#6 B5 A5 B5 - - - C#6 B5 A5 F#5 E5 A5 G#5 - A5 - - - - - - -'),
      bas: parseSeq('A2 - E3 - A2 - E3 - D3 - A3 - A2 - E3 - D3 - A3 - A2 - E3 - E3 - B3 - E3 - B3 - A2 - E3 - A2 - E3 - D3 - A3 - E3 - B3 - D3 - A3 - E3 - B3 - A2 - E3 - A2 - - -'),
      arp: parseSeq('C#4 E4 A4 E4 C#4 E4 A4 E4 D4 F#4 A4 F#4 C#4 E4 A4 E4 D4 F#4 A4 F#4 C#4 E4 A4 E4 E4 G#4 B4 G#4 E4 G#4 B4 G#4 C#4 E4 A4 E4 C#4 E4 A4 E4 D4 F#4 A4 F#4 E4 G#4 B4 G#4 D4 F#4 A4 F#4 E4 G#4 B4 G#4 C#4 E4 A4 E4 C#4 - - -'),
      drm: 'k - h - s - h - k - h - s - h - k - h - s - h - k - h - s - h - k - h - s - h - k - h - s - h - k - h - s - h - k - h - s - - -'.split(' '),
    },
    camp: {
      name: '♪ かいがい修行',
      bpm: 134, leadWave: 'sawtooth', bassWave: 'triangle', arpWave: 'square', vol: 0.22,
      mel: parseSeq('D5 - F5 G5 A5 - G5 F5 G5 - A5 C6 A5 - - - Bb5 - A5 G5 F5 - D5 - E5 G5 F5 E5 D5 - - - A5 - Bb5 C6 D6 - C6 Bb5 A5 G5 F5 G5 A5 - - - G5 F5 E5 D5 E5 G5 A5 - D5 - - - - - - -'),
      bas: parseSeq('D3 D3 A3 D3 D3 D3 A3 D3 G3 G3 D4 G3 D3 D3 A3 D3 Bb2 Bb2 F3 Bb2 D3 D3 A3 D3 A2 A2 E3 A2 D3 D3 A3 D3 D3 D3 A3 D3 Bb2 Bb2 F3 Bb2 F3 F3 C4 F3 A2 A2 E3 A2 G3 G3 D4 G3 A2 A2 E3 A2 D3 D3 A3 D3 D3 - - -'),
      arp: parseSeq('D4 F4 A4 F4 D4 F4 A4 F4 G4 Bb4 D5 Bb4 D4 F4 A4 F4 F4 Bb4 D5 Bb4 D4 F4 A4 F4 E4 A4 C#5 A4 D4 F4 A4 F4 D4 F4 A4 F4 F4 Bb4 D5 Bb4 F4 A4 C5 A4 E4 A4 C#5 A4 G4 Bb4 D5 Bb4 E4 A4 C#5 A4 D4 F4 A4 F4 D4 - - -'),
      drm: 'k - h k s - h k k - h k s - h - k - h k s - h k k - h k s - h s k - h k s - h k k - h k s - h - k - h k s - h k k - s - k - s -'.split(' '),
    },
    explore: {
      name: '♪ いせき探検隊',
      bpm: 124, leadWave: 'triangle', bassWave: 'triangle', arpWave: 'sine', vol: 0.25,
      mel: parseSeq('E5 - G5 B5 A5 - G5 F#5 E5 - B4 - - - - - E5 - G5 B5 C6 - B5 A5 B5 - - - - - - - D6 - C6 B5 A5 - G5 F#5 G5 - F#5 E5 B4 - - - E5 F#5 G5 A5 B5 - F#5 - E5 - - - - - - -'),
      bas: parseSeq('E3 - B3 - C3 - G3 - E3 - B3 - E3 - B2 - E3 - B3 - C3 - G3 - B2 - F#3 - B2 - F#3 - G3 - D4 - A3 - E4 - E3 - B3 - B2 - F#3 - C3 - G3 - B2 - F#3 - E3 - B3 - E3 - - -'),
      arp: parseSeq('E4 G4 B4 G4 E4 G4 C5 G4 E4 G4 B4 G4 E4 G4 B4 G4 E4 G4 B4 G4 E4 G4 C5 G4 F#4 B4 D#5 B4 F#4 B4 D#5 B4 G4 B4 D5 B4 A4 C5 E5 C5 E4 G4 B4 G4 F#4 B4 D#5 B4 E4 G4 C5 G4 F#4 B4 D#5 B4 E4 G4 B4 G4 E4 - - -'),
      drm: 'k - h - s - h k k - h - s - h - k - h - s - h k k - h - s - h - k - h - s - h k k - h - s - h - k - h - s - h k k - h - s - - -'.split(' '),
    },
    battle: {
      name: '♪ 公式戦バトル！',
      bpm: 148, leadWave: 'sawtooth', bassWave: 'square', arpWave: 'triangle', vol: 0.22,
      mel: parseSeq('C5 - Eb5 F5 G5 - F5 Eb5 F5 - G5 Bb5 G5 - - - Ab5 - G5 F5 Eb5 - C5 - D5 F5 Eb5 D5 C5 - G4 - C5 - Eb5 F5 G5 - Bb5 - C6 - Bb5 Ab5 G5 - - - Ab5 G5 F5 Eb5 D5 F5 G5 - C5 - - - - - - -'),
      bas: parseSeq('C3 C3 G3 C3 C3 C3 G3 C3 F3 F3 C4 F3 C3 C3 G3 C3 Ab2 Ab2 Eb3 Ab2 C3 C3 G3 C3 G2 G2 D3 G2 C3 C3 G3 C3 C3 C3 G3 C3 Eb3 Eb3 Bb3 Eb3 Ab2 Ab2 Eb3 Ab2 G2 G2 D3 G2 F3 F3 C4 F3 G2 G2 D3 G2 C3 C3 G3 C3 C3 - G2 -'),
      arp: parseSeq('C4 Eb4 G4 Eb4 C4 Eb4 G4 Eb4 F4 Ab4 C5 Ab4 C4 Eb4 G4 Eb4 Ab4 C5 Eb5 C5 C4 Eb4 G4 Eb4 G4 B4 D5 B4 C4 Eb4 G4 Eb4 C4 Eb4 G4 Eb4 Eb4 G4 Bb4 G4 Ab4 C5 Eb5 C5 G4 B4 D5 B4 F4 Ab4 C5 Ab4 G4 B4 D5 B4 C4 Eb4 G4 Eb4 C4 - - -'),
      drm: 'k h s h k k s h k h s h k k s s k h s h k k s h k h s h k k s h k h s h k k s h k h s h k k s s k h s h k k s h k s k s k - - -'.split(' '),
    },
    battle_boss: {
      name: '♪ けっしょう大決戦！',
      bpm: 160, leadWave: 'sawtooth', bassWave: 'sawtooth', arpWave: 'square', vol: 0.21,
      mel: parseSeq('D5 F5 A5 D6 C6 Bb5 A5 G5 A5 - - - F5 G5 A5 - Bb5 A5 G5 F5 E5 G5 F5 E5 D5 - - - A5 - G5 F5 D6 - C6 Bb5 A5 G5 F5 G5 A5 - D6 - E6 - F6 E6 D6 C6 Bb5 A5 G5 A5 Bb5 C6 D6 - - - - - - -'),
      bas: parseSeq('D3 D3 D3 D3 C3 C3 C3 C3 D3 D3 A3 D3 D3 D3 A3 D3 Bb2 Bb2 F3 Bb2 A2 A2 E3 A2 D3 D3 A3 D3 A2 A2 E3 A2 D3 D3 A3 D3 Bb2 Bb2 F3 Bb2 F3 F3 C4 F3 G3 G3 D4 G3 A2 A2 E3 A2 Bb2 Bb2 C3 C3 D3 D3 A3 D3 D3 - A2 -'),
      arp: parseSeq('D4 F4 A4 D5 C4 E4 G4 C5 D4 F4 A4 D5 D4 F4 A4 D5 Bb3 D4 F4 Bb4 A3 C#4 E4 A4 D4 F4 A4 D5 A3 C#4 E4 A4 D4 F4 A4 D5 Bb3 D4 F4 Bb4 F4 A4 C5 F5 G4 Bb4 D5 G5 A3 C#4 E4 A4 Bb3 D4 F4 Bb4 D4 F4 A4 D5 D4 - - -'),
      drm: 'k h s h k k s h k h s k s h s s k h s h k k s h k h s k k s s h k h s h k k s h k h s k s h s s k h s h k k s h k k s s k - s -'.split(' '),
    },
    victory: {
      name: '♪ ゆうしょうファンファーレ！',
      bpm: 132, leadWave: 'triangle', bassWave: 'triangle', arpWave: 'sine', vol: 0.28,
      mel: parseSeq('C5 - C5 C5 E5 - G5 - C6 - - - G5 - E5 G5 A5 - G5 A5 B5 - C6 - C6 - - - - - - -'),
      bas: parseSeq('C3 - G3 - C3 - G3 - C3 - G3 - C3 - G3 - F3 - C4 - G3 - D4 - C3 - G3 - C3 - - -'),
      arp: parseSeq('C4 E4 G4 C5 C4 E4 G4 C5 C4 E4 G4 C5 C4 E4 G4 C5 F4 A4 C5 F5 G4 B4 D5 G5 C5 E5 G5 C6 C5 - - -'),
      drm: 'k - s k s - k - k - h - s - k s k - h - s - k - k - s - k - - -'.split(' '),
    },
  };

  function ensureCtx() {
    if (!ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return null;
        ctx = new AC();
        masterGain = ctx.createGain(); masterGain.gain.value = 1.0; masterGain.connect(ctx.destination);
        bgmGain = ctx.createGain(); bgmGain.gain.value = 0.85; bgmGain.connect(masterGain);
      } catch (e) { return null; }
    }
    if (ctx && ctx.state === 'suspended') { try { ctx.resume(); } catch (e) { /* noop */ } }
    return ctx;
  }

  // 温かみのあるフィルター付きシンセ発音
  function synthNote(freq, dur, wave, vol, cutoff = 2600, tOffset = 0) {
    if (muted || !freq) return;
    const c = ensureCtx(); if (!c) return;
    const t0 = c.currentTime + tOffset;
    const osc = c.createOscillator();
    const flt = c.createBiquadFilter();
    const g = c.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(freq, t0);
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(cutoff, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(vol, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0008, t0 + Math.max(0.04, dur));
    osc.connect(flt); flt.connect(g); g.connect(bgmGain);
    osc.start(t0); osc.stop(t0 + Math.max(0.05, dur + 0.02));
  }

  function drumHit(kind, vol) {
    if (muted || !kind || kind === '-') return;
    const c = ensureCtx(); if (!c) return;
    const t0 = c.currentTime;
    if (kind === 'k') {
      const o = c.createOscillator(), g = c.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(135, t0); o.frequency.exponentialRampToValueAtTime(42, t0 + 0.11);
      g.gain.setValueAtTime(vol * 1.1, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.12);
      o.connect(g); g.connect(bgmGain); o.start(t0); o.stop(t0 + 0.13);
    } else {
      const len = kind === 's' ? 0.11 : 0.04;
      const buf = c.createBuffer(1, Math.floor(c.sampleRate * len), c.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
      const src = c.createBufferSource(); src.buffer = buf;
      const flt = c.createBiquadFilter(); flt.type = kind === 's' ? 'bandpass' : 'highpass';
      flt.frequency.setValueAtTime(kind === 's' ? 1600 : 5200, t0);
      const g = c.createGain(); g.gain.setValueAtTime(vol * (kind === 's' ? 0.65 : 0.25), t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + len);
      src.connect(flt); flt.connect(g); g.connect(bgmGain); src.start(t0);
    }
  }

  function tone(freq, dur, type, vol, delay = 0, slide = 0) {
    if (muted) return;
    const c = ensureCtx(); if (!c) return;
    const t0 = c.currentTime + delay; const o = c.createOscillator(); const g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t0); if (slide) o.frequency.linearRampToValueAtTime(freq + slide, t0 + dur);
    g.gain.setValueAtTime(vol, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    o.connect(g); g.connect(masterGain); o.start(t0); o.stop(t0 + dur);
  }

  const SE = {
    hit: () => tone(180, 0.14, 'square', 0.15, 0, -90),
    miss: () => tone(500, 0.1, 'sine', 0.08, 0, -200),
    win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, 'triangle', 0.18, i * 0.11)),
    lose: () => [392, 330, 262].forEach((f, i) => tone(f, 0.25, 'sawtooth', 0.1, i * 0.18)),
    fanfare: () => [523, 523, 523, 659, 784, 1047].forEach((f, i) => tone(f, i === 5 ? 0.55 : 0.14, 'triangle', 0.22, [0, 0.13, 0.26, 0.4, 0.54, 0.72][i])),
  };
  function play(name) { try { if (SE[name]) SE[name](); } catch (e) { /* noop */ } }

  function updateNowPlaying() {
    if (typeof document === 'undefined') return;
    const el = document.getElementById('bgmNow');
    if (!el) return;
    const s = SONGS[curTrack];
    el.textContent = (!muted && s) ? s.name : '';
  }

  // 月(1〜12)から春夏秋冬の牧場BGMトラック名を返す
  function ranchTrackForMonth(month) {
    if (month >= 3 && month <= 5) return 'ranch_spring';
    if (month >= 6 && month <= 8) return 'ranch_summer';
    if (month >= 9 && month <= 11) return 'ranch_autumn';
    return 'ranch_winter';
  }

  function playBgm(track, loop = true) {
    if (track === 'ranch') track = 'ranch_spring';
    const song = SONGS[track];
    if (!song) return;
    pendingTrack = track;
    if (muted) { curTrack = track; updateNowPlaying(); return; }
    if (timer && curTrack === track) return;
    stopBgm(false);
    curTrack = track;
    stepIdx = 0;
    updateNowPlaying();
    const c = ensureCtx();
    if (!c) return;
    const stepMs = (60 / song.bpm / 2) * 1000; // 8分音符ステップ
    const dur = stepMs / 1000;
    const tick = () => {
      if (muted || curTrack !== track) return;
      if (ctx && ctx.state === 'suspended') return; // 未アンロック時は待機
      const len = song.mel.length;
      if (!loop && stepIdx >= len) { stopBgm(false); return; }
      const i = stepIdx % len;
      const m = song.mel[i], b = song.bas[i % song.bas.length], a = song.arp[i % song.arp.length], d = song.drm[i % song.drm.length];
      if (m) synthNote(mtof(m), dur * 1.45, song.leadWave, song.vol * 0.48, song.leadWave === 'sawtooth' ? 1800 : 3200);
      if (b) synthNote(mtof(b), dur * 1.6, song.bassWave, song.vol * 0.38, 900);
      if (a) synthNote(mtof(a), dur * 0.9, song.arpWave, song.vol * 0.20, 2200);
      if (d) drumHit(d, song.vol * 0.35);
      stepIdx++;
    };
    tick();
    timer = setInterval(tick, stepMs);
  }

  function stopBgm(clearPending = true) {
    if (timer) { clearInterval(timer); timer = null; }
    curTrack = null;
    if (clearPending) pendingTrack = null;
    updateNowPlaying();
  }

  function unlock() {
    ensureCtx();
    if (!muted && pendingTrack && !timer) playBgm(pendingTrack);
  }

  function toggleMute() {
    muted = !muted;
    try { localStorage.setItem('pf-bgm-muted', muted ? '1' : '0'); } catch (e) { /* noop */ }
    if (muted) stopBgm(false);
    else if (pendingTrack) playBgm(pendingTrack);
    updateNowPlaying();
    return muted;
  }

  if (typeof window !== 'undefined') {
    ['pointerdown', 'keydown'].forEach((ev) => window.addEventListener(ev, unlock, { passive: true }));
  }

  return { play, playBgm, stopBgm, toggleMute, isMuted: () => muted, ranchTrackForMonth, SONGS };
})();
