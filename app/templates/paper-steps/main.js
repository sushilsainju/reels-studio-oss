/* Paper Steps: warm grid paper, black ink, one orange accent for progress. */
(function () {
  const { R, W, H, U, ctx, DEV, prog, ease, font, head, wrap, chunkAt, reveal, start, accent, kit } = Reel;
  const PAPER = "#F6F5F0", INK = "#141414", GRAPH = "#5A5955", ACC = accent("#FF4D1A"), LIGHT = "#D9D8D3";
  const ratio = W / H;
  const m = 72 * U;
  const pad = (n) => String(n).padStart(2, "0");
  const strip = (w) => w.replace(/[.,!?;:।"'“”‘’()]/g, "").toLowerCase();

  let L;
  if (ratio < 0.8) {
    const plateY = H * 0.34, plateH = H * 0.3;
    L = { header: 120 * U, headRegion: [190 * U, plateY - 40 * U], headW: W - 2 * m, headSize: 100 * U, plate: { x: m, y: plateY, w: W - 2 * m, h: plateH }, cap: { x: m, y: plateY + plateH + 60 * U, w: W - 2 * m - 140 * U, h: 210 * U, top: true }, capSize: 50 * U, capChars: 30 };
  } else if (ratio > 1.3) {
    L = { header: 90 * U, headRegion: [140 * U, H - 380 * U], headW: W * 0.44, headSize: 84 * U, plate: { x: W * 0.53, y: 170 * U, w: W * 0.47 - m, h: H - 340 * U }, cap: { x: m, y: H - 330 * U, w: W * 0.44, h: 190 * U }, capSize: 44 * U, capChars: 42 };
  } else {
    L = { header: 90 * U, headRegion: [130 * U, H * 0.40 - 30 * U], headW: W - 2 * m, headSize: 76 * U, plate: { x: m, y: H * 0.40, w: W - 2 * m, h: H * 0.30 }, cap: { x: m, y: H - 250 * U, w: W - 2 * m, h: 170 * U }, capSize: 42 * U, capChars: 40 };
  }

  const headFont = (text, size) => head(text, size, DEV.test(text) ? 700 : 600, "IBM Plex Sans", "Noto Sans Devanagari");
  const capFont = (text, size) => font(text, size, 600, "IBM Plex Sans", "Noto Sans Devanagari");
  const mono = (size, w = 400) => `${w} ${Math.round(size)}px "IBM Plex Mono", monospace`;

  function paper() {
    ctx.fillStyle = PAPER; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = "rgba(20,20,20,0.05)"; ctx.lineWidth = 1;
    const g = 40 * U;
    ctx.beginPath();
    for (let x = g; x < W; x += g) { ctx.moveTo(Math.round(x) + 0.5, 0); ctx.lineTo(Math.round(x) + 0.5, H); }
    for (let y = g; y < H; y += g) { ctx.moveTo(0, Math.round(y) + 0.5); ctx.lineTo(W, Math.round(y) + 0.5); }
    ctx.stroke();
    ctx.strokeStyle = "rgba(20,20,20,0.14)"; ctx.lineWidth = 1.5 * U;
    const c = 200 * U, k = 7 * U;
    ctx.beginPath();
    for (let x = c; x < W; x += c) for (let y = c; y < H; y += c) { ctx.moveTo(x - k, y); ctx.lineTo(x + k, y); ctx.moveTo(x, y - k); ctx.lineTo(x, y + k); }
    ctx.stroke();
  }

  function header(t, s) {
    ctx.font = mono(26 * U, 500); ctx.fillStyle = GRAPH; ctx.textBaseline = "alphabetic";
    let title = (R.title || "").toUpperCase();
    while (title.length > 3 && ctx.measureText(title).width > (W - 2 * m) * 0.68) title = title.slice(0, -2);
    ctx.textAlign = "left"; ctx.fillText(title, m, L.header);
    // a kit logo takes the step counter's place
    if (!(kit && kit.logo)) { ctx.textAlign = "right"; ctx.fillText(`${pad(s.index + 1)} / ${pad(R.scenes.length)}`, W - m, L.header); }
    ctx.textAlign = "left";
    const y = L.header + 24 * U;
    ctx.fillStyle = "rgba(20,20,20,0.55)"; ctx.fillRect(m, y, W - 2 * m, 1.5 * U);
    ctx.fillStyle = ACC; ctx.fillRect(m, y - 1 * U, (W - 2 * m) * (t / R.duration), 3.5 * U);
  }

  function heading(t, s, last) {
    const text = s.heading || "";
    if (!text) return;
    let size = L.headSize;
    ctx.font = headFont(text, size);
    let lines = wrap(text, L.headW);
    while (lines.length > 3 && size > 40 * U) { size *= 0.9; ctx.font = headFont(text, size); lines = wrap(text, L.headW); }
    const lh = size * (DEV.test(text) ? 1.32 : 1.14);
    const [r0, r1] = L.headRegion;
    const blockH = (lines.length - 1) * lh + size;
    const top = r0 + Math.max(0, (r1 - r0 - blockH) / 2) + size * 0.86;
    const p = ease.out(prog(t, s.start + 0.12, s.start + 0.7));
    const q = last ? 0 : ease.inOut(prog(t, s.end - 0.35, s.end));
    const accent = strip(s.accent || "");
    reveal(m - 4 * U, top - size, L.headW + 8 * U, lines.length * lh + size * 0.6, p, q, () => {
      ctx.textBaseline = "alphabetic";
      const space = ctx.measureText(" ").width;
      lines.forEach((line, i) => {
        let x = m;
        for (const w of line.split(" ")) {
          ctx.fillStyle = accent && strip(w).includes(accent) ? ACC : INK;
          ctx.fillText(w, x, top + i * lh);
          x += ctx.measureText(w).width + space;
        }
      });
    });
  }

  function plate(t, s, last) {
    const P = L.plate;
    const q = last ? 0 : ease.inOut(prog(t, s.end - 0.35, s.end));
    ctx.strokeStyle = GRAPH; ctx.lineWidth = 2 * U;
    const k = 22 * U, o = 10 * U;
    ctx.beginPath();
    for (const [x, y, dx, dy] of [[P.x, P.y, -1, -1], [P.x + P.w, P.y, 1, -1], [P.x, P.y + P.h, -1, 1], [P.x + P.w, P.y + P.h, 1, 1]]) {
      ctx.moveTo(x + dx * o, y); ctx.lineTo(x + dx * (o + k), y);
      ctx.moveTo(x, y + dy * o); ctx.lineTo(x, y + dy * (o + k));
    }
    ctx.stroke();
    ctx.strokeStyle = "rgba(20,20,20,0.35)"; ctx.lineWidth = 1.2 * U;
    ctx.strokeRect(P.x, P.y, P.w, P.h);
    ctx.font = mono(22 * U, 500); ctx.fillStyle = GRAPH;
    ctx.fillText(`FIG. ${pad(s.index + 1)}`, P.x + 22 * U, P.y + 40 * U);

    // the big outlined step number
    const numSize = Math.min(P.h * 0.66, P.w * 0.42);
    const nx = P.x + 40 * U, ny = P.y + P.h * 0.5 + numSize * 0.36;
    const p = ease.out(prog(t, s.start + 0.25, s.start + 1.0));
    ctx.font = mono(numSize, 500);
    const numW = ctx.measureText(pad(s.index + 1)).width;
    reveal(nx - 6 * U, ny - numSize, numW + 12 * U, numSize * 1.2, p, q, () => {
      ctx.lineWidth = 3 * U; ctx.strokeStyle = INK; ctx.lineJoin = "round";
      ctx.strokeText(pad(s.index + 1), nx, ny);
    });

    // callouts: dot on the number, leader, label
    const labels = s.labels.slice(0, 3);
    const colX = Math.max(nx + numW + 70 * U, P.x + P.w * 0.5);
    const step = (P.h - 140 * U) / Math.max(1, labels.length);
    labels.forEach((lab, i) => {
      const y = P.y + 100 * U + step * (i + 0.5);
      const a = s.start + 0.7 + 0.3 * i;
      const g = ease.out(prog(t, a, a + 0.3));
      const w = ease.out(prog(t, a + 0.25, a + 0.6));
      const dotX = nx + numW * (0.62 + 0.1 * i);
      reveal(dotX - 10 * U, y - 40 * U, colX - dotX + P.w, 80 * U, Math.min(1, g * 1.2), q, () => {
        ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(dotX, y, 6 * U, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = INK; ctx.lineWidth = 2 * U;
        ctx.beginPath(); ctx.moveTo(dotX, y); ctx.lineTo(dotX + (colX - dotX) * g, y); ctx.stroke();
      });
      const textX = colX + 14 * U;
      const labTxt = `${pad(i + 1)} ${lab.toUpperCase()}`;
      ctx.font = font(lab, 30 * U, DEV.test(lab) ? 600 : 500, "IBM Plex Mono", "Noto Sans Devanagari");
      const tw = ctx.measureText(labTxt).width;
      reveal(colX, y - 34 * U, tw + 40 * U, 68 * U, w, q, () => {
        ctx.strokeStyle = INK; ctx.lineWidth = 2 * U;
        ctx.strokeRect(colX, y - 30 * U, Math.min(tw + 28 * U, P.x + P.w - colX - 16 * U), 60 * U);
        ctx.fillStyle = INK; ctx.textBaseline = "middle"; ctx.fillText(labTxt, textX, y + 2 * U); ctx.textBaseline = "alphabetic";
      });
    });

    // the one-colour path: the scene's narration progress
    const y = P.y + P.h - 38 * U, x0 = P.x + 40 * U, x1 = P.x + P.w - 40 * U;
    const v = prog(t, s.voiceStart, s.voiceEnd);
    ctx.strokeStyle = LIGHT; ctx.lineWidth = 4 * U; ctx.setLineDash([10 * U, 10 * U]);
    ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x1, y); ctx.stroke(); ctx.setLineDash([]);
    if (v > 0) {
      ctx.strokeStyle = ACC; ctx.lineWidth = 5 * U;
      ctx.beginPath(); ctx.moveTo(x0, y); ctx.lineTo(x0 + (x1 - x0) * v, y); ctx.stroke();
      ctx.fillStyle = ACC; ctx.beginPath(); ctx.arc(x0 + (x1 - x0) * v, y, 9 * U, 0, Math.PI * 2); ctx.fill();
    }
  }

  function caption(t, s) {
    const c = chunkAt(s, t, L.capChars);
    if (!c || t < s.voiceStart - 0.1 || t > s.end) return;
    const C = L.cap;
    let size = L.capSize * (DEV.test(c.text) ? 1.04 : 1);
    ctx.font = capFont(c.text, size);
    let lines = wrap(c.text, C.w - 56 * U);
    while (lines.length > 2 && size > 28 * U) { size *= 0.9; ctx.font = capFont(c.text, size); lines = wrap(c.text, C.w - 56 * U); }
    const lh = size * (DEV.test(c.text) ? 1.38 : 1.22);
    const h = lines.length * lh + 44 * U;
    const y0 = C.top ? C.y : C.y + C.h - h;
    ctx.fillStyle = "rgba(246,245,240,0.97)"; ctx.fillRect(C.x, y0, C.w, h);
    ctx.fillStyle = INK; ctx.fillRect(C.x, y0, 5 * U, h);
    const p = ease.out(prog(t, c.t0 - 0.05, c.t0 + 0.2));
    reveal(C.x + 20 * U, y0, C.w, h, p, 0, () => {
      ctx.fillStyle = INK; ctx.textBaseline = "alphabetic";
      lines.forEach((line, i) => ctx.fillText(line, C.x + 32 * U, y0 + 22 * U + size * 0.95 + i * lh));
    });
  }

  function draw(t) {
    const s = Reel.sceneAt(t);
    const last = s.index === R.scenes.length - 1;
    paper();
    header(t, s);
    heading(t, s, last);
    plate(t, s, last);
    caption(t, s);
  }

  start(draw, ["600 40px 'IBM Plex Sans'", "500 20px 'IBM Plex Mono'", "400 20px 'IBM Plex Mono'", "700 40px 'Noto Sans Devanagari'", "600 40px 'Noto Sans Devanagari'"], { logo: { right: W - m, top: L.header - 52 * U, h: 64 * U, maxW: 220 * U } });
})();
