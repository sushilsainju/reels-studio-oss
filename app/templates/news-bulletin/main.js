/* News Bulletin: navy studio, red live tag, wiped headline, a ticker of the scene's facts. */
(function () {
  const { R, W, H, U, ctx, DEV, prog, ease, font, head, fit, chunkAt, reveal, SAFE, start, accentOn, sceneAt } = Reel;
  const NAVY = "#0A1A3A", DEEP = "#050D20", RED = accentOn("#0A1A3A", "#E11D2E"), WHITE = "#FFFFFF";
  const m = 64 * U;
  const right = W - Math.max(m, SAFE.right);
  const tickerY = H - SAFE.bottom - 96 * U, tickerH = 72 * U;
  const capBottom = tickerY - 28 * U;
  const barY = 190 * U;
  const live = R.language === "ne" ? "ताजा" : R.language === "hi" ? "ताज़ा" : "LIVE";
  const update = R.language === "ne" ? "अपडेट" : R.language === "hi" ? "अपडेट" : "UPDATE";
  const sans = (w) => (text, size) => font(text, size, w, "Poppins", "Noto Sans Devanagari");
  const headF = (text, size) => head(text, size, 800, "Poppins", "Noto Sans Devanagari");
  const strip = (w) => w.replace(/[.,!?;:।"'“”‘’()]/g, "").toLowerCase();

  function studio(t) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, NAVY); g.addColorStop(1, DEEP);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    // slow diagonal light bands
    ctx.save(); ctx.globalAlpha = 0.06; ctx.fillStyle = WHITE;
    const off = (t * 40 * U) % (220 * U);
    for (let x = -H; x < W + H; x += 220 * U) {
      ctx.beginPath(); ctx.moveTo(x + off, 0); ctx.lineTo(x + off + 90 * U, 0); ctx.lineTo(x + off + 90 * U - H * 0.6, H); ctx.lineTo(x + off - H * 0.6, H); ctx.fill();
    }
    ctx.restore();
  }

  function topBar(t, s) {
    ctx.textBaseline = "middle";
    ctx.font = sans(700)(live, 30 * U);
    const tw = ctx.measureText(live).width + 64 * U;
    ctx.fillStyle = RED; ctx.fillRect(m, barY - 30 * U, tw, 60 * U);
    const blink = 0.5 + 0.5 * Math.cos(t * Math.PI * 2);
    ctx.fillStyle = `rgba(255,255,255,${0.4 + 0.6 * blink})`;
    ctx.beginPath(); ctx.arc(m + 24 * U, barY, 8 * U, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = WHITE; ctx.fillText(live, m + 42 * U, barY + 2 * U);
    let title = R.title || "";
    ctx.font = sans(600)(title, 30 * U); ctx.fillStyle = "rgba(255,255,255,0.85)";
    while (title.length > 3 && ctx.measureText(title).width > right - m - tw - 40 * U) title = title.slice(0, -2);
    ctx.fillText(title, m + tw + 24 * U, barY + 2 * U);
    ctx.fillStyle = "rgba(255,255,255,0.25)"; ctx.fillRect(m, barY + 52 * U, right - m, 2 * U);
    ctx.fillStyle = RED; ctx.fillRect(m, barY + 51 * U, (right - m) * ((s.index + prog(t, s.start, s.end)) / R.scenes.length), 4 * U);
    ctx.textBaseline = "alphabetic";
  }

  // a slowly turning wireframe globe with a pulsing location dot
  function globe(t) {
    const cx = (m + right) / 2, gy = barY + (capBottom - 330 * U - barY) * 0.42, r = Math.min((right - m) * 0.36, (capBottom - barY) * 0.2);
    ctx.save(); ctx.strokeStyle = "rgba(255,255,255,0.16)"; ctx.lineWidth = 2 * U;
    ctx.beginPath(); ctx.arc(cx, gy, r, 0, Math.PI * 2); ctx.stroke();
    for (let k = -2; k <= 2; k++) { const y = gy + (k / 3) * r, rx = Math.sqrt(1 - (k / 3) ** 2) * r; ctx.beginPath(); ctx.ellipse(cx, y, rx, rx * 0.12, 0, 0, Math.PI * 2); ctx.stroke(); }
    for (let k = 0; k < 6; k++) { const a = ((k / 6) * Math.PI + t * 0.25) % Math.PI; ctx.beginPath(); ctx.ellipse(cx, gy, Math.abs(Math.cos(a)) * r, r, 0, 0, Math.PI * 2); ctx.stroke(); }
    const px = cx + r * 0.32, py = gy - r * 0.18, pulse = (t % 1.6) / 1.6;
    ctx.fillStyle = RED; ctx.beginPath(); ctx.arc(px, py, 9 * U, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = RED; ctx.globalAlpha = 1 - pulse; ctx.beginPath(); ctx.arc(px, py, 9 * U + pulse * 50 * U, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  function headline(t, s, last) {
    const text = s.heading || "";
    if (!text) return;
    const F = fit(text, headF, 96 * U, right - m, 3, 48 * U);
    const p = ease.out(prog(t, s.start + 0.2, s.start + 0.75));
    const q = last ? 0 : ease.inOut(prog(t, s.end - 0.3, s.end));
    // lower third: the headline sits just above the caption strip
    const y0 = capBottom - 190 * U - (F.lines.length - 1) * F.lh - 40 * U;
    // the red wipe that brings each headline in
    const wipe = prog(t, s.start, s.start + 0.45);
    if (wipe > 0 && wipe < 1) { ctx.fillStyle = RED; ctx.fillRect(m, y0 - F.size, (right - m) * (1 - Math.abs(1 - 2 * wipe)), F.lines.length * F.lh + 20 * U); }
    const accent = strip(s.accent || "");
    reveal(m, y0 - F.size * 1.1, right - m, F.lines.length * F.lh + F.size, p, q, () => {
      const sp = ctx.measureText(" ").width;
      F.lines.forEach((line, i) => {
        let x = m;
        for (const w of line.split(" ")) {
          ctx.fillStyle = accent && strip(w).includes(accent) ? RED : WHITE;
          ctx.fillText(w, x, y0 + i * F.lh); x += ctx.measureText(w).width + sp;
        }
      });
      ctx.fillStyle = RED; ctx.fillRect(m, y0 + (F.lines.length - 1) * F.lh + 36 * U, 140 * U, 10 * U);
    });
  }

  function caption(t, s) {
    const c = chunkAt(s, t, 42);
    if (!c || t < s.voiceStart - 0.1) return;
    const w = right - m, pad = 30 * U;
    const F = fit(c.text, sans(600), 46 * U, w - 2 * pad, 2, 30 * U);
    const h = F.lines.length * F.lh + 2 * pad - F.lh + F.size;
    const y = capBottom - h;
    const a = ease.out(prog(t, c.t0 - 0.05, c.t0 + 0.18));
    ctx.globalAlpha = a;
    ctx.fillStyle = WHITE; ctx.fillRect(m, y, w, h);
    ctx.fillStyle = RED; ctx.fillRect(m, y, 8 * U, h);
    ctx.fillStyle = "#0B1220";
    F.lines.forEach((l, i) => ctx.fillText(l, m + pad + 8 * U, y + pad + F.size * 0.9 + i * F.lh));
    ctx.globalAlpha = 1;
  }

  function ticker(t, s) {
    const items = s.labels.length ? s.labels : [R.title || ""];
    const text = items.join("   •   ") + "   •   ";
    ctx.fillStyle = WHITE; ctx.fillRect(0, tickerY, W, tickerH);
    ctx.font = sans(700)(text, 32 * U); ctx.textBaseline = "middle";
    const lw = ctx.measureText(update).width + 48 * U;
    const tw = ctx.measureText(text).width;
    ctx.save(); ctx.beginPath(); ctx.rect(lw, tickerY, W - lw, tickerH); ctx.clip();
    ctx.fillStyle = "#0B1220";
    let x = lw + 30 * U - ((t - s.start) * 140 * U) % tw;
    for (; x < W; x += tw) ctx.fillText(text, x, tickerY + tickerH / 2 + 2 * U);
    ctx.restore();
    ctx.fillStyle = RED; ctx.fillRect(0, tickerY, lw, tickerH);
    ctx.fillStyle = WHITE; ctx.fillText(update, 24 * U, tickerY + tickerH / 2 + 2 * U);
    ctx.textBaseline = "alphabetic";
  }

  function draw(t) {
    const s = sceneAt(t), last = s.index === R.scenes.length - 1;
    studio(t);
    globe(t);
    topBar(t, s);
    headline(t, s, last);
    caption(t, s);
    ticker(t, s);
  }

  start(draw, ["800 40px 'Poppins'", "700 40px 'Poppins'", "600 40px 'Poppins'", "800 40px 'Noto Sans Devanagari'", "700 40px 'Noto Sans Devanagari'", "600 40px 'Noto Sans Devanagari'"]);
})();
