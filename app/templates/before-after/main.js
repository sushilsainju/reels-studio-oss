/* Before / After: a grey "before" panel, then the coloured "after" wipes in over it, with a cross and a tick. */
(function () {
  const { R, W, H, U, ctx, DEV, prog, ease, font, head, fit, chunkAt, SAFE, start, accentOn, contrast, sceneAt } = Reel;
  const BG = "#14161B", GREY = "#2B2F38", MUTE = "#9AA1AD", WHITE = "#FFFFFF", NO = "#F05252";
  const YES = accentOn(BG, "#22C55E");
  const ON = contrast(YES, "#FFFFFF") >= 3 ? "#FFFFFF" : "#111111"; // text on the "after" panel
  const m = 64 * U, right = W - Math.max(m, SAFE.right), bottom = H - SAFE.bottom;
  const portrait = W / H < 0.8;
  const L = { ne: ["पहिले", "अहिले"], hi: ["पहले", "अब"] }[R.language] || ["BEFORE", "AFTER"];
  const headF = (text, size) => head(text, size, 800, "Poppins", "Noto Sans Devanagari");
  const sans = (w) => (text, size) => font(text, size, w, "Poppins", "Noto Sans Devanagari");

  function backdrop() {
    ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
  }

  function title(t, s, last) {
    const text = s.heading || "";
    if (!text) return 200 * U;
    const big = s.labels.length < 2; // a scene without a comparison shows its heading large in the middle
    const F = fit(text, headF, big ? 120 * U : 80 * U, right - m, 3, 44 * U);
    const p = ease.out(prog(t, s.start + 0.1, s.start + 0.5)), q = last ? 0 : ease.inOut(prog(t, s.end - 0.3, s.end));
    const y0 = big ? bottom / 2 - ((F.lines.length - 1) * F.lh) / 2 : 250 * U + F.size; // below the logo slot
    ctx.globalAlpha = p * (1 - q); ctx.fillStyle = WHITE;
    if (big) ctx.textAlign = "center";
    F.lines.forEach((l, i) => ctx.fillText(l, big ? (m + right) / 2 : m, y0 + i * F.lh + (1 - p) * 24 * U));
    ctx.textAlign = "left"; ctx.globalAlpha = 1;
    return y0 + (F.lines.length - 1) * F.lh + 60 * U;
  }

  function mark(kind, x, y, r, p, col) {
    ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = 9 * U; ctx.lineCap = "round"; ctx.lineJoin = "round";
    ctx.beginPath();
    if (kind === "x") { const k = r * 0.5 * p; ctx.moveTo(x - k, y - k); ctx.lineTo(x + k, y + k); ctx.moveTo(x + k, y - k); ctx.lineTo(x - k, y + k); }
    else { ctx.moveTo(x - r * 0.5, y); ctx.lineTo(x - r * 0.12, y + r * 0.38 * Math.min(1, p * 2)); if (p > 0.5) ctx.lineTo(x - r * 0.12 + (r * 0.62) * (p - 0.5) * 2, y + r * 0.38 - r * 0.8 * (p - 0.5) * 2); }
    ctx.stroke(); ctx.restore();
  }

  function panel(x, y, w, h, fill, tag, text, ink, tagInk, k, p) {
    ctx.fillStyle = fill; ctx.beginPath(); ctx.roundRect(x, y, w, h, 28 * U); ctx.fill();
    ctx.font = sans(700)(tag, 38 * U); ctx.fillStyle = tagInk;
    ctx.fillText(tag, x + 40 * U, y + 70 * U);
    const F = fit(text, sans(700), (portrait ? 70 : 56) * U, w - 180 * U, 3, 34 * U);
    const blockH = (F.lines.length - 1) * F.lh;
    ctx.fillStyle = ink;
    F.lines.forEach((l, i) => ctx.fillText(l, x + 40 * U, y + h / 2 + F.size * 0.4 - blockH / 2 + i * F.lh + 20 * U));
    mark(k, x + w - 80 * U, y + 70 * U, 56 * U, p, k === "x" ? NO : ink);
  }

  function compare(t, s, last, top) {
    if (s.labels.length < 2) return;
    const q = last ? 0 : ease.inOut(prog(t, s.end - 0.3, s.end));
    const capTop = bottom - 210 * U, gap = 30 * U;
    const area = { x: m, y: top, w: right - m, h: capTop - 40 * U - top };
    const [a, b] = portrait
      ? [{ x: area.x, y: area.y, w: area.w, h: (area.h - gap) / 2 }, { x: area.x, y: area.y + (area.h + gap) / 2, w: area.w, h: (area.h - gap) / 2 }]
      : [{ x: area.x, y: area.y, w: (area.w - gap) / 2, h: area.h }, { x: area.x + (area.w + gap) / 2, y: area.y, w: (area.w - gap) / 2, h: area.h }];
    const span = s.voiceEnd - s.voiceStart, tAfter = s.voiceStart + span * 0.45;
    const pa = ease.out(prog(t, s.start + 0.2, s.start + 0.6)), pb = ease.inOut(prog(t, tAfter, tAfter + 0.6));
    ctx.globalAlpha = pa * (1 - q);
    panel(a.x, a.y, a.w, a.h, GREY, L[0], s.labels[0], MUTE, MUTE, "x", ease.out(prog(t, s.start + 0.5, s.start + 0.9)));
    // the "after" panel wipes in from the left
    if (pb > 0) {
      ctx.save(); ctx.beginPath(); ctx.rect(b.x, b.y, b.w * pb, b.h); ctx.clip();
      panel(b.x, b.y, b.w, b.h, YES, L[1], s.labels[1], ON, ON, "v", ease.out(prog(t, tAfter + 0.4, tAfter + 0.9)));
      ctx.restore();
      if (pb < 1) { ctx.fillStyle = WHITE; ctx.fillRect(b.x + b.w * pb - 3 * U, b.y, 6 * U, b.h); }
    } else {
      ctx.strokeStyle = "rgba(255,255,255,0.18)"; ctx.lineWidth = 3 * U; ctx.setLineDash([14 * U, 12 * U]);
      ctx.beginPath(); ctx.roundRect(b.x, b.y, b.w, b.h, 28 * U); ctx.stroke(); ctx.setLineDash([]);
      ctx.font = sans(700)(L[1], 30 * U); ctx.fillStyle = "rgba(255,255,255,0.3)"; ctx.fillText(L[1] + " …", b.x + 40 * U, b.y + 70 * U);
    }
    ctx.globalAlpha = 1;
  }

  function caption(t, s) {
    const c = chunkAt(s, t, 40);
    if (!c || t < s.voiceStart - 0.1) return;
    const F = fit(c.text, sans(600), 48 * U, right - m, 2, 30 * U);
    const y = bottom - 50 * U - (F.lines.length - 1) * F.lh;
    ctx.globalAlpha = ease.out(prog(t, c.t0 - 0.05, c.t0 + 0.18));
    ctx.fillStyle = WHITE;
    F.lines.forEach((l, i) => ctx.fillText(l, m, y + i * F.lh));
    ctx.globalAlpha = 1;
  }

  function draw(t) {
    const s = sceneAt(t), last = s.index === R.scenes.length - 1;
    backdrop();
    const top = title(t, s, last);
    compare(t, s, last, top);
    caption(t, s);
  }

  start(draw, ["800 40px 'Poppins'", "700 40px 'Poppins'", "600 40px 'Poppins'", "800 40px 'Noto Sans Devanagari'", "700 40px 'Noto Sans Devanagari'", "600 40px 'Noto Sans Devanagari'"]);
})();
