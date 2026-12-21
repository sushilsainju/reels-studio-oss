/* Diya Glow: maroon and gold, a turning mandala, rising embers and a flickering diya. */
(function () {
  const { R, W, H, U, ctx, DEV, clamp, prog, ease, font, head, wrap, chunkAt, mulberry, start, accent } = Reel;
  const GOLD = Reel.accentOn("#3A0D12", "#F2C46D"), CREAM = "#FBEFD9";
  const ratio = W / H;
  const cx = W / 2;
  const portrait = ratio < 0.8, square = !portrait && ratio <= 1.3;
  const mandalaY = portrait ? H * 0.34 : square ? H * 0.33 : H * 0.42;
  const mandalaR = Math.min(W, H) * (square ? 0.27 : 0.36);
  const diyaY = portrait ? H * 0.71 : square ? H * 0.94 : H * 0.86;
  const diyaScale = square ? 0.75 : 1;
  const capY = portrait ? H * 0.585 : square ? H * 0.69 : H * 0.72;

  const rnd = mulberry(7);
  const embers = Array.from({ length: 70 }, () => ({ x: rnd(), y: rnd(), v: 0.02 + rnd() * 0.05, r: 1.5 + rnd() * 3.5, ph: rnd() * 6.28, sw: 0.01 + rnd() * 0.03 }));

  function background(t) {
    const g = ctx.createRadialGradient(cx, diyaY, 0, cx, diyaY, Math.max(W, H) * 0.9);
    g.addColorStop(0, "#6E1F0E"); g.addColorStop(0.35, "#3E0C0A"); g.addColorStop(1, "#120404");
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const v = ctx.createRadialGradient(cx, H / 2, Math.min(W, H) * 0.4, cx, H / 2, Math.max(W, H) * 0.75);
    v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,0,0,0.55)");
    ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
  }

  function mandala(t) {
    ctx.save();
    ctx.translate(cx, mandalaY);
    ctx.strokeStyle = "rgba(242,196,109,0.28)"; ctx.lineWidth = 2 * U;
    const rings = [{ n: 24, r: 1.0, w: 0.16, d: 1 }, { n: 16, r: 0.78, w: 0.2, d: -1 }, { n: 8, r: 0.52, w: 0.3, d: 1 }];
    for (const ring of rings) {
      ctx.save();
      ctx.rotate(t * 0.06 * ring.d);
      const R0 = mandalaR * ring.r;
      for (let i = 0; i < ring.n; i++) {
        ctx.rotate((Math.PI * 2) / ring.n);
        ctx.beginPath();
        ctx.moveTo(0, -R0 * (1 - ring.w));
        ctx.quadraticCurveTo(R0 * ring.w * 0.6, -R0 * (1 - ring.w / 2), 0, -R0);
        ctx.quadraticCurveTo(-R0 * ring.w * 0.6, -R0 * (1 - ring.w / 2), 0, -R0 * (1 - ring.w));
        ctx.stroke();
      }
      ctx.restore();
    }
    ctx.setLineDash([2 * U, 10 * U]);
    for (const k of [1.08, 0.66, 0.34]) { ctx.beginPath(); ctx.arc(0, 0, mandalaR * k, 0, Math.PI * 2); ctx.stroke(); }
    ctx.setLineDash([]);
    ctx.restore();
  }

  function embersAt(t) {
    for (const e of embers) {
      const y = ((e.y - t * e.v) % 1 + 1) % 1;
      const x = e.x + Math.sin(t * 0.9 + e.ph) * e.sw;
      const a = 0.25 + 0.5 * (0.5 + 0.5 * Math.sin(t * 3 + e.ph * 3)) * (0.4 + 0.6 * y);
      ctx.fillStyle = `rgba(255,179,71,${a.toFixed(3)})`;
      ctx.beginPath(); ctx.arc(x * W, y * H, e.r * U, 0, Math.PI * 2); ctx.fill();
    }
  }

  function diya(t) {
    const s = (Math.min(W, H) / 1080) * diyaScale;
    const flick = 1 + 0.06 * Math.sin(t * 13.1) + 0.04 * Math.sin(t * 7.3 + 1) + 0.03 * Math.sin(t * 21.7);
    const glow = ctx.createRadialGradient(cx, diyaY - 60 * s, 0, cx, diyaY - 60 * s, 260 * s * flick);
    glow.addColorStop(0, "rgba(255,200,90,0.55)"); glow.addColorStop(1, "rgba(255,140,40,0)");
    ctx.fillStyle = glow; ctx.fillRect(cx - 300 * s, diyaY - 360 * s, 600 * s, 600 * s);
    // flame
    ctx.save(); ctx.translate(cx, diyaY - 28 * s); ctx.scale(1, flick);
    const fg = ctx.createLinearGradient(0, -110 * s, 0, 0);
    fg.addColorStop(0, "rgba(255,255,220,0.0)"); fg.addColorStop(0.25, "#FFF3B0"); fg.addColorStop(0.7, "#FFB000"); fg.addColorStop(1, "#FF6A00");
    ctx.fillStyle = fg;
    const sway = Math.sin(t * 2.3) * 6 * s;
    ctx.beginPath(); ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-26 * s, -20 * s, -14 * s + sway, -70 * s, sway, -112 * s);
    ctx.bezierCurveTo(14 * s + sway, -70 * s, 26 * s, -20 * s, 0, 0);
    ctx.fill(); ctx.restore();
    // bowl
    ctx.fillStyle = "#7A2E10";
    ctx.beginPath(); ctx.moveTo(cx - 150 * s, diyaY - 20 * s);
    ctx.quadraticCurveTo(cx, diyaY + 120 * s, cx + 150 * s, diyaY - 20 * s);
    ctx.quadraticCurveTo(cx + 175 * s, diyaY - 34 * s, cx + 190 * s, diyaY - 52 * s);
    ctx.lineTo(cx + 120 * s, diyaY - 20 * s); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = GOLD; ctx.lineWidth = 4 * s;
    ctx.beginPath(); ctx.ellipse(cx - 10 * s, diyaY - 20 * s, 140 * s, 18 * s, 0, 0, Math.PI * 2); ctx.stroke();
  }

  function heading(t, s, last) {
    const text = s.heading || "";
    if (!text) return;
    const a = ease.out(prog(t, s.start + 0.1, s.start + 0.9)) * (last ? 1 : 1 - prog(t, s.end - 0.45, s.end));
    let size = 92 * U;
    ctx.font = head(text, size, 700, "Noto Serif Devanagari", "Noto Serif Devanagari");
    let lines = wrap(text, mandalaR * 1.6);
    while (lines.length > 3 && size > 44 * U) { size *= 0.9; ctx.font = head(text, size, 700, "Noto Serif Devanagari", "Noto Serif Devanagari"); lines = wrap(text, mandalaR * 1.6); }
    const lh = size * 1.3;
    const y0 = mandalaY - ((lines.length - 1) * lh) / 2 + size * 0.35 + (1 - a) * 24 * U;
    ctx.save();
    ctx.globalAlpha = a; ctx.textAlign = "center"; ctx.fillStyle = GOLD;
    ctx.shadowColor = "rgba(255,170,60,0.6)"; ctx.shadowBlur = 30 * U;
    lines.forEach((l, i) => ctx.fillText(l, cx, y0 + i * lh));
    ctx.restore();
    if (s.labels.length) {
      ctx.save();
      ctx.globalAlpha = a * 0.85; ctx.textAlign = "center"; ctx.fillStyle = GOLD;
      const lab = s.labels.join("  ·  ");
      ctx.font = font(lab, 34 * U, 600, "Noto Serif Devanagari", "Noto Serif Devanagari");
      ctx.fillText(lab, cx, y0 + (lines.length - 1) * lh + size * 0.55 + 44 * U);
      ctx.restore();
    }
  }

  function caption(t, s) {
    if (t < s.voiceStart - 0.2) return;
    const c = chunkAt(s, t, ratio < 0.8 ? 34 : 52);
    if (!c) return;
    const a = ease.out(prog(t, c.t0 - 0.1, c.t0 + 0.3)) * (1 - prog(t, s.end - 0.3, s.end));
    let size = 54 * U;
    ctx.font = font(c.text, size, 400, "Noto Serif Devanagari", "Noto Serif Devanagari");
    let lines = wrap(c.text, W - 200 * U);
    while (lines.length > 2 && size > 30 * U) { size *= 0.9; ctx.font = font(c.text, size, 400, "Noto Serif Devanagari", "Noto Serif Devanagari"); lines = wrap(c.text, W - 200 * U); }
    ctx.save();
    ctx.globalAlpha = clamp(a); ctx.textAlign = "center"; ctx.fillStyle = CREAM;
    ctx.shadowColor = "rgba(0,0,0,0.6)"; ctx.shadowBlur = 12 * U;
    lines.forEach((l, i) => ctx.fillText(l, cx, capY + i * size * 1.45));
    ctx.restore();
  }

  function draw(t) {
    const s = Reel.sceneAt(t);
    const last = s.index === R.scenes.length - 1;
    background(t);
    mandala(t);
    embersAt(t);
    diya(t);
    heading(t, s, last);
    caption(t, s);
  }

  start(draw, ["700 40px 'Noto Serif Devanagari'", "400 40px 'Noto Serif Devanagari'", "600 30px 'Noto Serif Devanagari'"]);
})();
