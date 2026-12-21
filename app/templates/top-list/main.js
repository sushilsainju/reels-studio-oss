/* Top List: cream paper, black outlines and hard shadows, a big numbered card per item and a list that fills in. */
(function () {
  const { R, W, H, U, ctx, DEV, prog, ease, font, head, fit, chunkAt, SAFE, start, accent, contrast, sceneAt } = Reel;
  const BG = "#FFF6E0", INK = "#111111", CARD = "#FFFFFF", FILL = accent("#FFD43B");
  const ON = contrast(FILL, "#111111") >= 4.5 ? "#111111" : "#FFFFFF"; // text on the accent fill
  const m = 64 * U, right = W - Math.max(m, SAFE.right), bottom = H - SAFE.bottom;
  const B = 5 * U, SH = 12 * U;
  const headF = (text, size) => head(text, size, 800, "Poppins", "Noto Sans Devanagari");
  const sans = (w) => (text, size) => font(text, size, w, "Poppins", "Noto Sans Devanagari");
  const pad2 = (n) => String(n).padStart(2, "0");
  const side = W / H >= 0.8; // square and wide: the number card sits left of the heading

  function card(x, y, w, h, fill, r) {
    ctx.fillStyle = INK; ctx.beginPath(); ctx.roundRect(x + SH, y + SH, w, h, r); ctx.fill();
    ctx.fillStyle = fill; ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.fill();
    ctx.strokeStyle = INK; ctx.lineWidth = B; ctx.beginPath(); ctx.roundRect(x, y, w, h, r); ctx.stroke();
  }

  function backdrop(t) {
    ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = "rgba(17,17,17,0.08)";
    const g = 46 * U;
    for (let y = g; y < H; y += g) for (let x = g; x < W; x += g) { ctx.beginPath(); ctx.arc(x, y, 2.4 * U, 0, Math.PI * 2); ctx.fill(); }
  }

  function header(t, s) {
    let title = R.title || "";
    const F = fit(title, headF, 52 * U, right - m - 40 * U, 2, 30 * U);
    const h = (F.lines.length - 1) * F.lh + F.size + 44 * U, y = 190 * U; // below the logo slot
    card(m, y, right - m - SH, h, INK, 18 * U);
    ctx.fillStyle = "#FFFFFF";
    F.lines.forEach((l, i) => ctx.fillText(l, m + 28 * U, y + 22 * U + F.size * 0.9 + i * F.lh));
    // progress pills: one per item
    const n = R.scenes.length, gap = 12 * U, w = (right - m - SH - gap * (n - 1)) / n, py = y + h + 34 * U;
    for (let i = 0; i < n; i++) {
      const x = m + i * (w + gap);
      ctx.fillStyle = i < s.index ? INK : i === s.index ? FILL : "rgba(17,17,17,0.1)";
      ctx.beginPath(); ctx.roundRect(x, py, w, 14 * U, 7 * U); ctx.fill();
      if (i === s.index) { ctx.strokeStyle = INK; ctx.lineWidth = 3 * U; ctx.stroke(); }
    }
    return py + 14 * U;
  }

  function item(t, s, last, top) {
    const p = ease.back(prog(t, s.start + 0.05, s.start + 0.55)), q = last ? 0 : ease.inOut(prog(t, s.end - 0.3, s.end));
    const slide = (1 - Math.min(1, Math.max(0, p))) * W * 0.6 + q * -W;
    // lay the item out first, then centre it between the header and the caption
    const avail = bottom - 250 * U - top;
    const size = side ? Math.min(360 * U, avail * 0.8) : Math.min(400 * U, (right - m) * 0.45);
    const hx0 = side ? m + size + 70 * U : m;
    const text = s.heading || "", w = right - hx0 - SH;
    const F = text ? fit(text, headF, (side ? 84 : 104) * U, w - 64 * U, 3, 40 * U) : null;
    const headH = F ? (F.lines.length - 1) * F.lh + F.size + 70 * U : 0;
    const tagsH = s.labels.length ? 40 * U + 66 * U : 0;
    const total = side ? Math.max(size, headH + tagsH) : size + 60 * U + headH + tagsH;
    // the number card, tilted
    const nx = m + slide, ny = top + Math.max(side ? 40 * U : 60 * U, (avail - total) * 0.45);
    ctx.save(); ctx.translate(nx + size / 2, ny + size / 2); ctx.rotate(-0.06);
    card(-size / 2, -size / 2, size, size, FILL, 28 * U);
    ctx.fillStyle = ON; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.font = `800 ${Math.round(size * 0.55)}px "Poppins", sans-serif`;
    ctx.fillText(pad2(s.index + 1), 0, size * 0.04);
    ctx.restore(); ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
    // the heading card
    let y = side ? ny + Math.max(0, (size - headH - tagsH) / 2) : ny + size + 60 * U;
    if (F) {
      ctx.font = headF(text, F.size);
      const h = headH;
      const hx = hx0 + slide * 1.2;
      card(hx, y, w, h, CARD, 22 * U);
      const acc = (s.accent || "").toLowerCase(), sp = ctx.measureText(" ").width;
      F.lines.forEach((line, i) => {
        let x = hx + 32 * U;
        for (const wd of line.split(" ")) {
          const hit = acc && wd.toLowerCase().includes(acc), ww = ctx.measureText(wd).width;
          if (hit) { ctx.fillStyle = FILL; ctx.fillRect(x - 6 * U, y + 30 * U + i * F.lh + F.size * 0.15, ww + 12 * U, F.size * 0.95); }
          ctx.fillStyle = hit ? ON : INK; ctx.fillText(wd, x, y + 32 * U + F.size * 0.9 + i * F.lh);
          x += ww + sp;
        }
      });
      y += h + 40 * U;
    }
    // tags
    ctx.font = sans(700)("Aa", 36 * U); ctx.textBaseline = "middle";
    let x = hx0;
    s.labels.slice(0, 3).forEach((l, i) => {
      const a = s.start + 0.6 + 0.15 * i, pp = ease.out(prog(t, a, a + 0.3));
      ctx.font = sans(700)(l, 36 * U);
      const w = ctx.measureText("#" + l).width + 48 * U, h = 66 * U;
      ctx.globalAlpha = pp * (1 - q);
      ctx.fillStyle = INK; ctx.beginPath(); ctx.roundRect(x + 6 * U + slide, y + 6 * U, w, h, h / 2); ctx.fill();
      ctx.fillStyle = CARD; ctx.beginPath(); ctx.roundRect(x + slide, y, w, h, h / 2); ctx.fill();
      ctx.strokeStyle = INK; ctx.lineWidth = 3.5 * U; ctx.stroke();
      ctx.fillStyle = INK; ctx.fillText("#" + l, x + 22 * U + slide, y + h / 2 + 2 * U);
      x += w + 24 * U;
      ctx.globalAlpha = 1;
    });
    ctx.textBaseline = "alphabetic";
  }

  function caption(t, s) {
    const c = chunkAt(s, t, 42);
    if (!c || t < s.voiceStart - 0.1) return;
    const w = right - m - SH, F = fit(c.text, sans(600), 46 * U, w - 60 * U, 2, 30 * U);
    const h = (F.lines.length - 1) * F.lh + F.size + 46 * U, y = bottom - 30 * U - h;
    ctx.globalAlpha = ease.out(prog(t, c.t0 - 0.05, c.t0 + 0.18));
    card(m, y, w, h, CARD, 18 * U);
    ctx.fillStyle = INK;
    F.lines.forEach((l, i) => ctx.fillText(l, m + 30 * U, y + 23 * U + F.size * 0.9 + i * F.lh));
    ctx.globalAlpha = 1;
  }

  function draw(t) {
    const s = sceneAt(t), last = s.index === R.scenes.length - 1;
    backdrop(t);
    const top = header(t, s);
    item(t, s, last, top);
    caption(t, s);
  }

  start(draw, ["800 40px 'Poppins'", "700 40px 'Poppins'", "600 40px 'Poppins'", "800 40px 'Noto Sans Devanagari'", "700 40px 'Noto Sans Devanagari'", "600 40px 'Noto Sans Devanagari'"]);
})();
