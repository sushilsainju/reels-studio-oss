/* Festival Greeting: saffron to magenta, swaying bunting, falling marigold petals, a rangoli ring and a big greeting. */
(function () {
  const { R, W, H, U, ctx, DEV, prog, ease, font, head, fit, chunkAt, mulberry, SAFE, start, accentOn, sceneAt } = Reel;
  const TOP = "#FF8A00", BOTTOM = "#C2185B", GOLD = accentOn("#E2483A", "#FFE08A"), WHITE = "#FFFFFF";
  const m = 64 * U, right = W - Math.max(m, SAFE.right), bottom = H - SAFE.bottom;
  const portrait = W / H < 0.8;
  const cx = W / 2, ringY = portrait ? Math.min(H * 0.4, bottom * 0.5) : H * 0.4, ringR = Math.min(W, H) * (portrait ? 0.36 : 0.25);
  const capTop = bottom - 180 * U; // wishes stay above the caption
  const greet = (text, size) => head(text, size, 800, "Baloo 2", "Baloo 2");
  const sans = (w) => (text, size) => font(text, size, w, "Baloo 2", "Baloo 2");

  // petals: fixed seeds, positions computed from t only
  const rnd = mulberry(7);
  const PETALS = Array.from({ length: 46 }, () => ({ x: rnd() * W, y: rnd() * H, v: (60 + rnd() * 90) * U, sw: (20 + rnd() * 50) * U, f: 0.6 + rnd() * 1.2, ph: rnd() * 6.28, r: (10 + rnd() * 12) * U, c: rnd() < 0.6 ? "#FFB300" : rnd() < 0.5 ? "#FF6F00" : "#FFF3C4" }));
  const FLAGS = ["#FFD54F", "#43A047", "#E53935", "#FFFFFF", "#1E88E5"];

  function sky() {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, TOP); g.addColorStop(1, BOTTOM);
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    const glow = ctx.createRadialGradient(cx, ringY, 0, cx, ringY, ringR * 1.6);
    glow.addColorStop(0, "rgba(255,240,200,0.35)"); glow.addColorStop(1, "rgba(255,240,200,0)");
    ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
  }

  function bunting(t) {
    for (const [y0, sag, n, ph] of [[0, 120 * U, 9, 0], [-30 * U, 190 * U, 12, 1.3]]) {
      const pts = [];
      for (let i = 0; i <= n; i++) { const u = i / n, x = u * W; pts.push([x, y0 + Math.sin(u * Math.PI) * sag + Math.sin(t * 1.4 + ph + u * 3) * 6 * U]); }
      ctx.strokeStyle = "rgba(90,30,10,0.55)"; ctx.lineWidth = 2.5 * U;
      ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
      for (let i = 0; i < n; i++) {
        const [x1, y1] = pts[i], [x2, y2] = pts[i + 1], sway = Math.sin(t * 2 + i + ph) * 8 * U;
        ctx.fillStyle = FLAGS[(i + (ph ? 2 : 0)) % FLAGS.length];
        ctx.beginPath(); ctx.moveTo(x1 + 6 * U, y1); ctx.lineTo(x2 - 6 * U, y2); ctx.lineTo((x1 + x2) / 2 + sway, (y1 + y2) / 2 + 70 * U); ctx.closePath(); ctx.fill();
      }
    }
  }

  function rangoli(t, s) {
    const p = ease.out(prog(t, s.start, s.start + 0.8));
    ctx.save(); ctx.translate(cx, ringY); ctx.rotate(t * 0.12);
    for (let k = 0; k < 3; k++) {
      const r = ringR * (0.62 + 0.19 * k) * (0.85 + 0.15 * p), n = 16 + 8 * k;
      ctx.fillStyle = k === 1 ? "rgba(255,255,255,0.55)" : "rgba(255,224,138,0.6)";
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + (k % 2 ? t * 0.1 : 0);
        ctx.save(); ctx.translate(Math.cos(a) * r, Math.sin(a) * r); ctx.rotate(a);
        ctx.beginPath(); ctx.ellipse(0, 0, (14 - 2 * k) * U, (6 - k) * U, 0, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }
    }
    ctx.restore();
  }

  function petals(t) {
    for (const q of PETALS) {
      const y = ((q.y + q.v * t) % (H + 80 * U)) - 40 * U, x = q.x + Math.sin(t * q.f + q.ph) * q.sw;
      ctx.save(); ctx.translate(x, y); ctx.rotate(t * q.f + q.ph);
      ctx.fillStyle = q.c; ctx.globalAlpha = 0.9;
      ctx.beginPath(); ctx.ellipse(0, 0, q.r, q.r * 0.45, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }

  function greeting(t, s, last) {
    const text = s.heading || "";
    if (!text) return ringY;
    const F = fit(text, greet, 170 * U, right - m - 20 * U, 2, 70 * U);
    const p = ease.back(prog(t, s.start + 0.15, s.start + 0.75)), q = last ? 0 : ease.inOut(prog(t, s.end - 0.3, s.end));
    const sc = Math.max(0.01, p * (1 - q * 0.2));
    const blockH = (F.lines.length - 1) * F.lh;
    ctx.save(); ctx.translate(cx, ringY); ctx.scale(sc, sc); ctx.globalAlpha = Math.min(1, p) * (1 - q);
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.shadowColor = "rgba(120,20,40,0.55)"; ctx.shadowBlur = 24 * U; ctx.shadowOffsetY = 6 * U;
    ctx.fillStyle = WHITE;
    F.lines.forEach((l, i) => ctx.fillText(l, 0, i * F.lh - blockH / 2));
    ctx.restore();
    return ringY + blockH / 2 + F.size * 0.6;
  }

  function wishes(t, s, last, y) {
    const labels = s.labels.slice(0, 3);
    if (!labels.length) return;
    const q = last ? 0 : ease.inOut(prog(t, s.end - 0.3, s.end));
    ctx.font = sans(700)(labels.join(" "), 44 * U);
    const pad = 32 * U, gap = 20 * U, ws = labels.map((l) => ctx.measureText(l).width + 2 * pad);
    let x = cx - (ws.reduce((a, b) => a + b, 0) + gap * (labels.length - 1)) / 2;
    const top = Math.min(Math.max(y + 50 * U, ringY + ringR + 30 * U), capTop - 100 * U);
    ctx.textBaseline = "middle"; ctx.textAlign = "center";
    labels.forEach((l, i) => {
      const a = s.start + 0.8 + 0.2 * i, p = ease.back(prog(t, a, a + 0.4));
      ctx.globalAlpha = Math.min(1, Math.max(0, p)) * (1 - q);
      const w = ws[i], h = 80 * U, yy = top + (1 - Math.min(1, p)) * 30 * U;
      ctx.fillStyle = "rgba(255,255,255,0.92)";
      ctx.beginPath(); ctx.roundRect(x, yy, w, h, h / 2); ctx.fill();
      ctx.fillStyle = BOTTOM; ctx.fillText(l, x + w / 2, yy + h / 2 + 3 * U);
      x += w + gap;
    });
    ctx.globalAlpha = 1; ctx.textAlign = "left"; ctx.textBaseline = "alphabetic";
  }

  function caption(t, s) {
    const c = chunkAt(s, t, 40);
    if (!c || t < s.voiceStart - 0.1) return;
    const F = fit(c.text, sans(600), 52 * U, right - m - 60 * U, 2, 32 * U);
    const h = (F.lines.length - 1) * F.lh + F.size + 50 * U, y = bottom - 30 * U - h;
    ctx.globalAlpha = ease.out(prog(t, c.t0 - 0.05, c.t0 + 0.18));
    ctx.fillStyle = "rgba(80,10,40,0.45)";
    ctx.beginPath(); ctx.roundRect(m, y, right - m, h, 28 * U); ctx.fill();
    ctx.fillStyle = WHITE; ctx.textAlign = "center";
    F.lines.forEach((l, i) => ctx.fillText(l, (m + right) / 2, y + 25 * U + F.size * 0.9 + i * F.lh));
    ctx.textAlign = "left"; ctx.globalAlpha = 1;
  }

  function draw(t) {
    const s = sceneAt(t), last = s.index === R.scenes.length - 1;
    sky();
    rangoli(t, s);
    petals(t);
    bunting(t);
    const y = greeting(t, s, last);
    wishes(t, s, last, y);
    caption(t, s);
  }

  start(draw, ["800 40px 'Baloo 2'", "700 40px 'Baloo 2'", "600 40px 'Baloo 2'"]);
})();
