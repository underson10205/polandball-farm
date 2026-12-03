// ポーランドボールファーム用レンダラー。
// 既存の PBRenderer が対応している国はそのまま使い、それ以外は国旗仕様(flag)から描画する。
window.FarmRenderer = (() => {
  const INK = '#1a1d26';
  const DELEGATE = new Set(['poland', 'japan', 'france', 'italy', 'spain', 'germany', 'uk', 'usa', 'russia', 'canada', 'switzerland']);

  function weights(f, n) { return (f.w && f.w.length === n) ? f.w : new Array(n).fill(1); }

  function drawStar(ctx, cx, cy, R, color) {
    ctx.fillStyle = color; ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + i * Math.PI / 5; const rr = i % 2 ? R * 0.42 : R;
      ctx.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
    }
    ctx.closePath(); ctx.fill();
  }

  function paintFlag(ctx, r, f) {
    const c = f.c; const d = r * 2;
    ctx.fillStyle = c[0]; ctx.fillRect(-r, -r, d, d);
    const stripes = (horizontal) => {
      const w = weights(f, c.length); const sum = w.reduce((a, b) => a + b, 0); let p = -r;
      c.forEach((col, i) => {
        const len = d * w[i] / sum; ctx.fillStyle = col;
        if (horizontal) ctx.fillRect(-r, p, d, len + 1); else ctx.fillRect(p, -r, len + 1, d);
        p += len;
      });
    };
    switch (f.t) {
      case 'h': stripes(true); break;
      case 'v': stripes(false); break;
      case 'cross': ctx.fillStyle = c[1]; ctx.fillRect(-r, -r * 0.18, d, r * 0.36); ctx.fillRect(-r * 0.5, -r, r * 0.36, d); break;
      case 'x':
        ctx.strokeStyle = c[1]; ctx.lineWidth = r * 0.4;
        ctx.beginPath(); ctx.moveTo(-r, -r); ctx.lineTo(r, r); ctx.moveTo(r, -r); ctx.lineTo(-r, r); ctx.stroke(); break;
      case 'union':
        ctx.strokeStyle = c[1]; ctx.lineWidth = r * 0.34;
        ctx.beginPath(); ctx.moveTo(-r, -r); ctx.lineTo(r, r); ctx.moveTo(r, -r); ctx.lineTo(-r, r); ctx.stroke();
        ctx.fillStyle = c[1]; ctx.fillRect(-r, -r * 0.3, d, r * 0.6); ctx.fillRect(-r * 0.3, -r, r * 0.6, d);
        ctx.fillStyle = c[2]; ctx.fillRect(-r, -r * 0.16, d, r * 0.32); ctx.fillRect(-r * 0.16, -r, r * 0.32, d); break;
      case 'disc': ctx.fillStyle = c[1]; ctx.beginPath(); ctx.arc(0, 0, r * 0.5, 0, Math.PI * 2); ctx.fill(); break;
      case 'diamond':
        ctx.fillStyle = c[1]; ctx.beginPath(); ctx.moveTo(0, -r * 0.8); ctx.lineTo(r * 0.9, 0); ctx.lineTo(0, r * 0.8); ctx.lineTo(-r * 0.9, 0); ctx.closePath(); ctx.fill();
        ctx.fillStyle = c[2]; ctx.beginPath(); ctx.arc(0, 0, r * 0.38, 0, Math.PI * 2); ctx.fill(); break;
      default: break;
    }
    if (f.canton) { ctx.fillStyle = f.canton; ctx.fillRect(-r, -r, r * 1.05, r * 1.0); }
    if (f.ring) for (let i = 0; i < f.ring; i++) { const a = i / f.ring * Math.PI * 2; drawStar(ctx, Math.cos(a) * r * 0.6, Math.sin(a) * r * 0.6, r * 0.13, '#ffdd33'); }
    if (f.em) { ctx.font = `${Math.round(r * 0.6)}px system-ui, "Noto Color Emoji", sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillStyle = "#ffd700"; ctx.fillText(f.em, 0, r * 0.42); }
    if (f.tx) { ctx.font = `900 ${Math.round(r * 0.42)}px system-ui, sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#ffd700'; ctx.fillText(f.tx, 0, r * 0.3); }
  }

  function drawEyes(ctx, r, mood) {
    const sp = r * 0.33, ey = -r * 0.1, rx = r * 0.19, ry = r * 0.24;
    ctx.lineWidth = Math.max(1.8, r * 0.085); ctx.strokeStyle = INK;
    [-1, 1].forEach((s) => {
      const x = s * sp;
      if (mood === 'dead') {
        const sz = rx * 0.85;
        ctx.beginPath(); ctx.moveTo(x - sz, ey - sz); ctx.lineTo(x + sz, ey + sz);
        ctx.moveTo(x + sz, ey - sz); ctx.lineTo(x - sz, ey + sz); ctx.stroke();
        return;
      }
      if (mood === 'hurt') {
        const sz = rx * 0.9;
        ctx.beginPath();
        if (s < 0) { ctx.moveTo(x - sz, ey - sz * 0.8); ctx.lineTo(x + sz * 0.7, ey); ctx.lineTo(x - sz, ey + sz * 0.8); }
        else { ctx.moveTo(x + sz, ey - sz * 0.8); ctx.lineTo(x - sz * 0.7, ey); ctx.lineTo(x + sz, ey + sz * 0.8); }
        ctx.stroke();
        return;
      }
      if (mood === 'happy') { ctx.beginPath(); ctx.arc(x, ey + ry * 0.3, rx, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); return; }
      // 本家ポーランドボール準拠：白目のみ（黒目は描かない！）
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(x, ey, rx, ry, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    });
  }

  function drawCustom(ctx, x, y, r, f, o) {
    const t = o.time || 0;
    const hop = Math.abs(Math.sin(t * (o.moving ? 11 : 3))) * (o.moving ? 0.28 : 0.2) * r;
    ctx.save(); ctx.translate(x, y - hop);
    ctx.save(); ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.clip(); paintFlag(ctx, r, f); ctx.restore();
    ctx.lineWidth = Math.max(2, r * 0.1); ctx.strokeStyle = INK; ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.stroke();
    drawEyes(ctx, r, o.mood);
    ctx.restore();
  }

  function drawAcc(ctx, x, y, r, f, o, id) {
    if (!f.acc || DELEGATE.has(id)) return; // 既存レンダラー側にすでに帽子等がある
    const hop = Math.abs(Math.sin((o.time || 0) * 3)) * 0.2 * r;
    ctx.save(); ctx.font = `${Math.round(r * 0.8)}px system-ui, "Noto Color Emoji", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(f.acc, x, y - r * 0.98 - hop); ctx.restore();
  }

  function drawBall(ctx, x, y, r, id, opts = {}) {
    const ch = PFChars.BY_ID[id]; const f = ch.flag;
    if (DELEGATE.has(id)) PBRenderer.drawBall(ctx, x, y, r, id, opts); else drawCustom(ctx, x, y, r, f, opts);
    drawAcc(ctx, x, y, r, f, opts, id);
  }

  function renderToCanvas(canvas, id, mood = 'normal', time = 0) {
    const ctx = canvas.getContext('2d'); const w = canvas.width, h = canvas.height;
    ctx.clearRect(0, 0, w, h);
    drawBall(ctx, w / 2, h * 0.6, Math.min(w, h) * 0.3, id, { mood, time });
  }
  return { drawBall, renderToCanvas };
})();
