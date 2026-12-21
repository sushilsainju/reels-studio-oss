/* A brand kit's outro: logo, headline, handle and website on the kit's colour, about 2.5 s, appended after the reel. Not a style. */
(function () {
  const { R, W, H, U, ctx, DEV, prog, ease, font, head, wrap, drawLogo, start } = Reel;
  const kit = Reel.kit || { primary: "#FF4D1A", secondary: "#141414", outro: {} };
  const o = kit.outro || {};
  const BG = kit.secondary, ACC = kit.primary;
  // Light or dark ink, whichever reads on the kit's background.
  const lum = (hex) => { const n = parseInt(hex.slice(1), 16); const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const INK = lum(BG) > 0.35 ? "#141414" : "#FFFFFF";
  const MUTED = INK === "#FFFFFF" ? "rgba(255,255,255,0.72)" : "rgba(20,20,20,0.68)";
  const headline = o.headline || (R.language === "ne" ? "थप भिडियोका लागि फलो गर्नुहोस्" : R.language === "hi" ? "और वीडियो के लिए फ़ॉलो करें" : "Follow for more");
  const cx = W / 2;
  const hasLogo = !!kit.logo;
  // Kept above the platforms' bottom 400 px.
  const midY = Math.min(H * 0.44, H - 520 * U);

  function draw(t) {
    ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
    const a = ease.out(prog(t, 0, 0.4));
    let y = midY - (hasLogo ? 170 * U : 60 * U);
    if (hasLogo) {
      const s = 0.85 + 0.15 * ease.back(prog(t, 0, 0.5));
      const h = 220 * U * s, maxW = 560 * U * s;
      drawLogo(cx, y - h / 2 - 40 * U, h, maxW, a, "center");
      y += 160 * U;
    }
    ctx.globalAlpha = ease.out(prog(t, 0.15, 0.55));
    ctx.textAlign = "center"; ctx.textBaseline = "alphabetic"; ctx.fillStyle = INK;
    let size = 72 * U;
    ctx.font = head(headline, size, 700, "IBM Plex Sans", "Noto Sans Devanagari");
    let lines = wrap(headline, W - 240 * U);
    while (lines.length > 2 && size > 44 * U) { size *= 0.9; ctx.font = head(headline, size, 700, "IBM Plex Sans", "Noto Sans Devanagari"); lines = wrap(headline, W - 240 * U); }
    const lh = size * (DEV.test(headline) ? 1.35 : 1.15);
    lines.forEach((l, i) => ctx.fillText(l, cx, y + i * lh));
    y += (lines.length - 1) * lh + 40 * U;
    const lw = 220 * U * ease.out(prog(t, 0.3, 0.9));
    ctx.globalAlpha = 1;
    ctx.fillStyle = ACC; ctx.fillRect(cx - lw / 2, y, lw, 8 * U);
    y += 90 * U;
    ctx.globalAlpha = ease.out(prog(t, 0.35, 0.75));
    if (o.handle) {
      ctx.fillStyle = ACC; ctx.font = font(o.handle, 56 * U, 700, "IBM Plex Sans", "Noto Sans Devanagari");
      ctx.fillText(o.handle, cx, y); y += 76 * U;
    }
    if (o.website) {
      ctx.fillStyle = MUTED; ctx.font = `400 ${Math.round(38 * U)}px "IBM Plex Mono", monospace`;
      ctx.fillText(o.website, cx, y);
    }
    ctx.globalAlpha = 1;
  }

  start(draw, [`700 40px "IBM Plex Sans"`, `700 40px "Noto Sans Devanagari"`, `600 40px "IBM Plex Sans"`, `400 30px "IBM Plex Mono"`], { logo: false });
})();
