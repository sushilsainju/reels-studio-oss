/* Quote Card: warm paper, a big quotation mark, serif words that darken as they are spoken, and the source. */
(function () {
  const { R, W, H, U, ctx, DEV, prog, ease, font, head, fit, chunkAt, SAFE, start, accentOn, sceneAt } = Reel;
  const PAPER = "#F4EDE1", INK = "#2B2118", FADE = "rgba(43,33,24,0.22)", ACC = accentOn(PAPER, "#B5482A");
  const m = 96 * U, right = W - Math.max(m, SAFE.right), bottom = H - SAFE.bottom;
  const serif = (w) => (text, size) => head(text, size, w, "Noto Serif Devanagari", "Noto Serif Devanagari");
  const sans = (text, size) => font(text, size, 600, "IBM Plex Sans", "Noto Sans Devanagari");
  const LONG = 150; // a scene longer than this shows its sentence-cut caption chunks instead of the whole quote

  function paper(t) {
    ctx.fillStyle = PAPER; ctx.fillRect(0, 0, W, H);
    const v = ctx.createRadialGradient(W / 2, H * 0.45, Math.min(W, H) * 0.2, W / 2, H * 0.45, Math.max(W, H) * 0.75);
    v.addColorStop(0, "rgba(255,255,255,0.35)"); v.addColorStop(1, "rgba(120,90,60,0.18)");
    ctx.fillStyle = v; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = "rgba(43,33,24,0.25)"; ctx.lineWidth = 2 * U;
    ctx.strokeRect(40 * U, 40 * U, W - 80 * U, H - 80 * U);
  }

  function dots(t, s) {
    const n = R.scenes.length, y = 150 * U, gap = 34 * U, x0 = m;
    for (let i = 0; i < n; i++) {
      ctx.fillStyle = i === s.index ? ACC : FADE;
      ctx.beginPath(); ctx.arc(x0 + i * gap, y, (i === s.index ? 9 : 6) * U, 0, Math.PI * 2); ctx.fill();
    }
  }

  function quote(t, s, last) {
    const long = (s.caption || "").length > LONG;
    const c = long ? chunkAt(s, t, 70) : null;
    const text = long ? (c ? c.text : "") : s.caption || "";
    if (!text) return;
    const words = long ? (c ? c.words : []) : s.words;
    // shrink until the quote and its source fit between the dots and the footer
    const top = 300 * U, avail = bottom - 160 * U - top - 140 * U;
    let F = fit(text, serif(DEV.test(text) ? 600 : 400), 118 * U, right - m, 6, 40 * U);
    while ((F.lines.length - 1) * F.lh + F.size > avail && F.size > 40 * U) F = fit(text, serif(DEV.test(text) ? 600 : 400), F.size * 0.9, right - m, 8, 36 * U);
    const blockH = (F.lines.length - 1) * F.lh + F.size;
    const mid = top + (avail - blockH) / 2 + blockH / 2;
    const y0 = mid - blockH / 2 + F.size * 0.85;
    const p = ease.out(prog(t, s.start, s.start + 0.6)), q = last ? 0 : ease.inOut(prog(t, s.end - 0.35, s.end));
    // the quotation mark
    ctx.globalAlpha = p * (1 - q);
    ctx.fillStyle = ACC; ctx.font = `700 ${Math.round(300 * U)}px "Noto Serif Devanagari", serif`;
    ctx.fillText("“", m - 20 * U, y0 - F.size * 0.6 + (1 - p) * 40 * U);
    // words darken as they are spoken
    ctx.font = serif(DEV.test(text) ? 600 : 400)(text, F.size);
    let k = 0;
    F.lines.forEach((line, i) => {
      let x = m;
      for (const w of line.split(" ")) {
        const wd = words[k++], on = wd ? ease.out(prog(t, wd.t0 - 0.05, wd.t0 + 0.25)) : 1;
        ctx.fillStyle = on >= 1 ? INK : FADE;
        if (on > 0 && on < 1) ctx.fillStyle = `rgba(43,33,24,${0.22 + 0.78 * on})`;
        ctx.fillText(w, x, y0 + i * F.lh); x += ctx.measureText(w).width + ctx.measureText(" ").width;
      }
    });
    // the source
    const src = s.heading || "";
    if (src) {
      const a = ease.out(prog(t, s.voiceStart + 0.4, s.voiceStart + 1));
      ctx.globalAlpha = a * (1 - q);
      const y = y0 + (F.lines.length - 1) * F.lh + 120 * U;
      ctx.fillStyle = ACC; ctx.fillRect(m, y - 14 * U, 70 * U * a, 4 * U);
      ctx.fillStyle = INK; ctx.font = sans(src, 40 * U);
      ctx.fillText(src, m + 96 * U, y);
    }
    ctx.globalAlpha = 1;
  }

  function footer(t) {
    let title = R.title || "";
    ctx.font = `400 ${Math.round(28 * U)}px "IBM Plex Mono", "Noto Sans Devanagari", monospace`;
    if (DEV.test(title)) ctx.font = font(title, 30 * U, 600, "IBM Plex Sans", "Noto Sans Devanagari");
    ctx.fillStyle = "rgba(43,33,24,0.6)";
    while (title.length > 3 && ctx.measureText(title).width > right - m) title = title.slice(0, -2);
    ctx.fillText(title, m, bottom - 60 * U);
  }

  function draw(t) {
    const s = sceneAt(t), last = s.index === R.scenes.length - 1;
    paper(t);
    dots(t, s);
    quote(t, s, last);
    footer(t);
  }

  start(draw, ["400 40px 'Noto Serif Devanagari'", "600 40px 'Noto Serif Devanagari'", "700 40px 'Noto Serif Devanagari'", "600 40px 'IBM Plex Sans'", "600 40px 'Noto Sans Devanagari'", "400 20px 'IBM Plex Mono'"]);
})();
