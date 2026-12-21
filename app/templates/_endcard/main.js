/* The Free plan's end card: "Made with Reels Studio", about 2 s, appended after the reel. Not a style (folders starting with _ are hidden). */
(function () {
  const { R, W, H, U, ctx, prog, ease, start } = Reel;
  const PAPER = "#F6F5F0", INK = "#141414", MUTED = "#5A5955", ACC = "#FF4D1A";
  const brand = R.brand || "Reels Studio";
  const site = R.site || "";

  function draw(t) {
    ctx.fillStyle = PAPER; ctx.fillRect(0, 0, W, H);
    const a = ease.out(prog(t, 0, 0.35));
    const cx = W / 2, cy = H * 0.46;
    ctx.globalAlpha = a;
    ctx.textAlign = "center"; ctx.textBaseline = "alphabetic";
    ctx.fillStyle = MUTED;
    ctx.font = `600 ${Math.round(40 * U)}px "Noto Sans Devanagari", "IBM Plex Sans", sans-serif`;
    ctx.fillText("यसद्वारा बनाइएको", cx, cy - 110 * U);
    ctx.font = `400 ${Math.round(30 * U)}px "IBM Plex Mono", monospace`;
    ctx.fillText("MADE WITH", cx, cy - 56 * U);
    ctx.fillStyle = INK;
    ctx.font = `600 ${Math.round(96 * U)}px "IBM Plex Sans", sans-serif`;
    ctx.fillText(brand, cx, cy + 50 * U);
    const lw = 360 * U * ease.out(prog(t, 0.2, 0.9));
    ctx.fillStyle = ACC; ctx.fillRect(cx - lw / 2, cy + 90 * U, lw, 8 * U);
    if (site) {
      ctx.fillStyle = MUTED;
      ctx.font = `400 ${Math.round(34 * U)}px "IBM Plex Mono", monospace`;
      ctx.fillText(site, cx, cy + 170 * U);
    }
    ctx.globalAlpha = 1;
  }

  start(draw, [`600 40px "Noto Sans Devanagari"`, `400 30px "IBM Plex Mono"`, `600 96px "IBM Plex Sans"`]);
})();
