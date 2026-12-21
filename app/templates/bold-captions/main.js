/* Bold Captions: dark background, slow colour glows, big word-by-word captions. */
(function () {
  const { R, W, H, U, ctx, DEV, clamp, prog, ease, font, start, accent } = Reel;
  const BG = "#0D0E12", HI = Reel.accentOn("#0D0E12", "#FFD43B");
  const HUES = [[124, 92, 255], [255, 92, 138], [46, 196, 182], [255, 183, 3], [72, 149, 239]];
  const ratio = W / H;
  const m = 80 * U;
  const big = ratio < 0.8 ? 118 * U : ratio > 1.3 ? 104 * U : 96 * U;
  const centerY = ratio < 0.8 ? H * 0.47 : H * 0.52;
  const maxW = W - 2 * m;
  const K = Reel.kit && Reel.kit.font ? `"${Reel.kit.font}", ` : "";
  const bigFont = (w, size) => DEV.test(w) ? `800 ${Math.round(size * 0.86)}px ${K}"Noto Sans Devanagari", sans-serif` : `${K ? 800 : 400} ${Math.round(size)}px ${K}"Anton", "Noto Sans Devanagari", sans-serif`;
  const disp = (w) => (DEV.test(w) ? w : w.toUpperCase());

  function glows(t, s) {
    ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
    const k = s.index;
    const cross = prog(t, s.start, s.start + 0.8);
    const blobs = [
      { x: 0.25 + 0.08 * Math.sin(t * 0.31), y: 0.28 + 0.05 * Math.cos(t * 0.23), r: 0.75 },
      { x: 0.78 + 0.06 * Math.cos(t * 0.27), y: 0.62 + 0.07 * Math.sin(t * 0.19), r: 0.8 },
      { x: 0.4 + 0.07 * Math.sin(t * 0.21 + 2), y: 0.9 + 0.04 * Math.cos(t * 0.33), r: 0.6 },
    ];
    blobs.forEach((b, i) => {
      const a = HUES[(k + i) % HUES.length], p = HUES[(Math.max(0, k - 1) + i) % HUES.length];
      const c = a.map((v, j) => Math.round(p[j] + (v - p[j]) * cross));
      const g = ctx.createRadialGradient(b.x * W, b.y * H, 0, b.x * W, b.y * H, b.r * Math.max(W, H) * 0.55);
      g.addColorStop(0, `rgba(${c[0]},${c[1]},${c[2]},0.34)`);
      g.addColorStop(1, `rgba(${c[0]},${c[1]},${c[2]},0)`);
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    });
  }

  /** Lays the scene's words out in pages that fit the frame: at most 3 lines per page, a new page at each sentence end, a long sentence's lines spread evenly over its pages. */
  const pageCache = new Map();
  function pages(s) {
    if (pageCache.has(s.id)) return pageCache.get(s.id);
    const out = [];
    const lineH = big * 1.12;
    const space = big * 0.28;
    let lines = [], line = null;
    const flush = () => {
      const n = Math.ceil(lines.length / 3), per = Math.ceil(lines.length / n);
      for (let k = 0; k < lines.length; k += per) out.push({ lines: lines.slice(k, k + per), first: lines[k].words[0].i });
      lines = []; line = null;
    };
    for (let i = 0; i < s.words.length; i++) {
      const w = s.words[i];
      ctx.font = bigFont(w.w, big);
      const width = ctx.measureText(disp(w.w)).width;
      if (!line || line.width + space + width > maxW) { line = { words: [], width: 0 }; lines.push(line); }
      if (line.words.length) line.width += space;
      line.words.push({ i, x: line.width, width, w: w.w });
      line.width += width;
      if (Reel.endsSentence(w.w)) flush();
    }
    if (lines.length) flush();
    out.forEach((p) => (p.h = p.lines.length * lineH));
    pageCache.set(s.id, out);
    return out;
  }

  function captions(t, s) {
    if (t < s.voiceStart - 0.15) return;
    const ps = pages(s);
    if (!ps.length) return;
    const k = Math.max(0, Reel.activeWord(s, t));
    let pi = 0; ps.forEach((p, j) => { if (k >= p.first) pi = j; });
    const page = ps[pi];
    const t0 = s.words[page.first].t0;
    const enter = ease.out(prog(t, t0 - 0.12, t0 + 0.12));
    const lineH = big * 1.12;
    const y0 = centerY - page.h / 2 + big * 0.88 + (1 - enter) * 30 * U;
    ctx.textBaseline = "alphabetic";
    page.lines.forEach((line, li) => {
      const x0 = (W - line.width) / 2;
      for (const wd of line.words) {
        const w = s.words[wd.i];
        ctx.font = bigFont(wd.w, big);
        const spoken = t >= w.t0;
        const current = wd.i === k && t <= w.t1 + 0.25;
        const pop = current ? ease.back(prog(t, w.t0, w.t0 + 0.14)) : 1;
        const scale = current ? 1 + 0.1 * pop - 0.1 * prog(t, w.t1, w.t1 + 0.2) : 1;
        ctx.save();
        const cx = x0 + wd.x + wd.width / 2, cy = y0 + li * lineH - big * 0.35;
        ctx.translate(cx, cy); ctx.scale(scale, scale); ctx.translate(-cx, -cy);
        ctx.globalAlpha = enter * (spoken ? 1 : 0.3);
        ctx.shadowColor = "rgba(0,0,0,0.45)"; ctx.shadowBlur = 18 * U; ctx.shadowOffsetY = 6 * U;
        ctx.fillStyle = current ? HI : "#FFFFFF";
        ctx.fillText(disp(wd.w), x0 + wd.x, y0 + li * lineH);
        ctx.restore();
      }
    });
  }

  function tag(t, s) {
    const text = (s.heading || "").trim();
    if (!text) return;
    const p = ease.back(prog(t, s.start + 0.05, s.start + 0.4));
    const out = s.index === R.scenes.length - 1 ? 0 : prog(t, s.end - 0.25, s.end);
    const size = 34 * U;
    ctx.font = DEV.test(text) ? `700 ${size}px "Noto Sans Devanagari"` : `600 ${size}px "IBM Plex Sans"`;
    const label = DEV.test(text) ? text : text.toUpperCase();
    const w = ctx.measureText(label).width + 56 * U, h = 70 * U;
    const y = ratio < 0.8 ? H * 0.2 : H * 0.14;
    ctx.save();
    ctx.globalAlpha = clamp(p) * (1 - out);
    ctx.translate(W / 2, y); ctx.scale(0.85 + 0.15 * p, 0.85 + 0.15 * p);
    ctx.fillStyle = "rgba(255,255,255,0.08)"; ctx.strokeStyle = "rgba(255,255,255,0.35)"; ctx.lineWidth = 2 * U;
    ctx.beginPath(); ctx.roundRect(-w / 2, -h / 2, w, h, h / 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#FFFFFF"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText(label, 0, 2 * U);
    ctx.restore();
    ctx.textAlign = "left";
  }

  function progressBar(t) {
    const y = ratio < 0.8 ? H - 470 * U : H - 90 * U;
    ctx.fillStyle = "rgba(255,255,255,0.14)"; ctx.fillRect(m, y, W - 2 * m, 6 * U);
    ctx.fillStyle = HI; ctx.fillRect(m, y, (W - 2 * m) * (t / R.duration), 6 * U);
  }

  function draw(t) {
    const s = Reel.sceneAt(t);
    glows(t, s);
    tag(t, s);
    captions(t, s);
    progressBar(t);
  }

  start(draw, ["400 40px 'Anton'", "800 40px 'Noto Sans Devanagari'", "700 40px 'Noto Sans Devanagari'", "600 30px 'IBM Plex Sans'"]);
})();
