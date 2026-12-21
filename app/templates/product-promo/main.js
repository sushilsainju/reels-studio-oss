/* Product Promo: brand colours, drifting shapes, a big offer headline, a spinning price badge, a CTA button at the end. */
(function () {
  const { R, W, H, U, ctx, DEV, prog, ease, font, head, fit, chunkAt, SAFE, start, accent, accent2, contrast, sceneAt } = Reel;
  // here the kit's colours are the whole look: the second colour is the background, the main one the highlights
  const P = accent("#FF3D7F"), BG = accent2("#1B1035");
  const dark = contrast(BG, "#FFFFFF") >= 3;
  const INK = dark ? "#FFFFFF" : "#141414", SOFT = dark ? "rgba(255,255,255,0.75)" : "rgba(20,20,20,0.7)";
  const HI = contrast(P, BG) >= 2.2 ? P : INK;
  const ON = contrast(P, "#FFFFFF") >= 3 ? "#FFFFFF" : "#141414";
  const m = 64 * U, right = W - Math.max(m, SAFE.right), bottom = H - SAFE.bottom;
  const headF = (text, size) => head(text, size, 800, "Poppins", "Noto Sans Devanagari");
  const sans = (w) => (text, size) => font(text, size, w, "Poppins", "Noto Sans Devanagari");
  const strip = (w) => w.replace(/[.,!?;:।"'“”‘’()]/g, "").toLowerCase();
  const portrait = W / H < 0.8;
  const SHAPES = [[0.15, 0.2, 0.32, 0.3], [0.9, 0.35, 0.42, 1.7], [0.3, 0.75, 0.26, 3.1], [0.85, 0.85, 0.3, 4.4]];

  function backdrop(t) {
    ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
    for (const [fx, fy, fr, ph] of SHAPES) {
      const x = fx * W + Math.sin(t * 0.4 + ph) * 40 * U, y = fy * H + Math.cos(t * 0.33 + ph) * 50 * U, r = fr * Math.min(W, H);
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, P + "55"); g.addColorStop(1, P + "00");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
    }
  }

  function brand(t) {
    let title = (R.title || "").toUpperCase();
    ctx.font = sans(800)(title, 38 * U); ctx.fillStyle = INK;
    while (title.length > 3 && ctx.measureText(title).width > (right - m) * 0.6) title = title.slice(0, -2);
    ctx.fillText(title, m, 140 * U);
    ctx.fillStyle = HI; ctx.fillRect(m, 160 * U, 80 * U, 8 * U);
  }

  // the headline rises word by word; the last scene puts it inside a pulsing button
  function headline(t, s, last) {
    const text = s.heading || "";
    if (!text) return 400 * U;
    const cta = last && R.scenes.length > 1;
    // square and wide: the badge sits at the right, so the headline leaves room for it
    const room = !portrait && !cta && s.labels[0] ? 2 * badgeR() + 60 * U : 0;
    const F = fit(text, headF, cta ? 104 * U : (portrait ? 150 : 110) * U, right - m - (cta ? 120 * U : 0) - room, cta ? 2 : 4, 44 * U);
    const q = last ? 0 : ease.inOut(prog(t, s.end - 0.3, s.end));
    if (cta) {
      const blockH = (F.lines.length - 1) * F.lh + F.size, h = blockH + 90 * U, y = (bottom - 200 * U) * 0.56 - h / 2;
      const p = ease.back(prog(t, s.start + 0.1, s.start + 0.6)), pulse = 1 + 0.03 * Math.sin((t - s.start) * 5);
      ctx.save(); ctx.translate((m + right) / 2, y + h / 2); ctx.scale(p * pulse, p * pulse);
      ctx.fillStyle = P; ctx.beginPath(); ctx.roundRect(-(right - m) / 2, -h / 2, right - m, h, h / 2); ctx.fill();
      ctx.fillStyle = ON; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      F.lines.forEach((l, i) => ctx.fillText(l, 0, i * F.lh - (F.lines.length - 1) * F.lh / 2 + 4 * U));
      ctx.restore(); ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
      return y + h + 50 * U;
    }
    const y0 = (portrait ? 380 : 260) * U + F.size, acc = strip(s.accent || ""), sp = ctx.measureText(" ").width;
    let k = 0;
    F.lines.forEach((line, i) => {
      let x = m;
      for (const w of line.split(" ")) {
        const a = s.start + 0.1 + 0.08 * k++, p = ease.out(prog(t, a, a + 0.4));
        ctx.globalAlpha = p * (1 - q);
        ctx.fillStyle = acc && strip(w).includes(acc) ? HI : INK;
        ctx.fillText(w, x, y0 + i * F.lh + (1 - p) * 50 * U);
        x += ctx.measureText(w).width + sp;
      }
    });
    ctx.globalAlpha = 1;
    return y0 + (F.lines.length - 1) * F.lh + 70 * U;
  }

  const badgeR = () => (portrait ? 185 * U : Math.min(170 * U, (bottom - 230 * U - 260 * U) / 2));
  function badge(t, s, last, y) {
    const lab = s.labels[0];
    if (!lab || (last && R.scenes.length > 1)) return y;
    const r = badgeR(), cx = right - r - 10 * U, cy = portrait ? y + r + 20 * U : (260 * U + bottom - 230 * U) / 2;
    const p = ease.back(prog(t, s.start + 0.5, s.start + 0.95)), q = last ? 0 : ease.inOut(prog(t, s.end - 0.3, s.end));
    if (p <= 0) return cy + r;
    ctx.save(); ctx.translate(cx, cy); ctx.scale(p * (1 - q), p * (1 - q)); ctx.rotate(t * 0.35);
    ctx.fillStyle = P; ctx.beginPath();
    for (let i = 0; i < 32; i++) { const a = (i / 32) * Math.PI * 2, rr = i % 2 ? r * 0.86 : r; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    ctx.closePath(); ctx.fill();
    ctx.rotate(-t * 0.35 - 0.12);
    const F = fit(lab, sans(800), 76 * U, r * 1.45, 2, 30 * U);
    ctx.fillStyle = ON; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    F.lines.forEach((l, i) => ctx.fillText(l, 0, i * F.lh - (F.lines.length - 1) * F.lh / 2 + 4 * U));
    ctx.restore(); ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
    return cy + r;
  }

  function features(t, s, last, y) {
    const cta = last && R.scenes.length > 1;
    const list = cta ? s.labels.slice(0, 2) : s.labels.slice(1, 4);
    const q = last ? 0 : ease.inOut(prog(t, s.end - 0.3, s.end));
    list.forEach((l, i) => {
      const a = s.start + 0.8 + 0.2 * i, p = ease.out(prog(t, a, a + 0.35));
      ctx.globalAlpha = p * (1 - q);
      const yy = y + 30 * U + i * 110 * U;
      ctx.font = sans(700)(l, 54 * U);
      if (cta) { ctx.textAlign = "center"; ctx.fillStyle = INK; ctx.fillText(l, (m + right) / 2, yy + 40 * U); ctx.textAlign = "left"; return; }
      ctx.fillStyle = HI; ctx.beginPath(); ctx.arc(m + 18 * U + (1 - p) * 30 * U, yy + 22 * U, 14 * U, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = INK; ctx.fillText(l, m + 50 * U + (1 - p) * 30 * U, yy + 40 * U);
    });
    ctx.globalAlpha = 1;
  }

  function caption(t, s) {
    const c = chunkAt(s, t, 44);
    if (!c || t < s.voiceStart - 0.1) return;
    const F = fit(c.text, sans(600), 48 * U, right - m, 2, 30 * U);
    const y = bottom - 50 * U - (F.lines.length - 1) * F.lh;
    ctx.globalAlpha = ease.out(prog(t, c.t0 - 0.05, c.t0 + 0.18));
    ctx.fillStyle = SOFT;
    F.lines.forEach((l, i) => ctx.fillText(l, m, y + i * F.lh));
    ctx.globalAlpha = 1;
  }

  function draw(t) {
    const s = sceneAt(t), last = s.index === R.scenes.length - 1;
    backdrop(t);
    brand(t);
    let y = headline(t, s, last);
    const cta = last && R.scenes.length > 1;
    if (!cta && s.labels.length > 1) {
      // features on the left, the badge beside them on the right
      badge(t, s, last, y - 20 * U);
      features(t, s, last, y + 40 * U);
    } else {
      y = badge(t, s, last, y);
      features(t, s, last, y);
    }
    caption(t, s);
  }

  start(draw, ["800 40px 'Poppins'", "700 40px 'Poppins'", "600 40px 'Poppins'", "800 40px 'Noto Sans Devanagari'", "700 40px 'Noto Sans Devanagari'", "600 40px 'Noto Sans Devanagari'"]);
})();
