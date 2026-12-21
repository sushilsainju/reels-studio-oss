/* Market Card: graphite desk, a big heading and figures from the labels that count up, green up and red down. */
(function () {
  const { R, W, H, U, ctx, DEV, prog, ease, font, head, fit, chunkAt, SAFE, start, accentOn, sceneAt } = Reel;
  const BG = "#0D1117", PANEL = "#161B22", LINE = "rgba(255,255,255,0.07)", INK = "#E6EDF3", MUTED = "#8B949E";
  const UP = "#22C55E", DOWN = "#F05252", ACC = accentOn(BG, "#38BDF8");
  const m = 64 * U, right = W - Math.max(m, SAFE.right), bottom = H - SAFE.bottom;
  const portrait = W / H < 0.8;
  const sans = (w) => (text, size) => font(text, size, w, "Poppins", "Noto Sans Devanagari");
  const headF = (text, size) => head(text, size, 800, "Poppins", "Noto Sans Devanagari");
  const note = R.language === "ne" ? "जानकारीका लागि मात्र, लगानी सल्लाह होइन" : R.language === "hi" ? "केवल जानकारी के लिए, निवेश सलाह नहीं" : "For information only, not investment advice";
  const strip = (w) => w.replace(/[.,!?;:।"'“”‘’()]/g, "").toLowerCase();

  // Figures may use Devanagari digits; count up in ASCII and show them back in the script they were written in.
  const DIG = "०१२३४५६७८९";
  const toAscii = (x) => x.replace(/[०-९]/g, (d) => String(DIG.indexOf(d)));
  const NUM = /[-+−]?\d[\d,]*(?:\.\d+)?/;
  function parse(label) {
    const a = toAscii(label), mm = a.match(NUM);
    if (!mm) return { name: label, value: "", n: null };
    // a currency word just before the number belongs to the value ("Turnover Rs 1.9 Arba" → "Turnover" / "Rs 1.9 Arba")
    const cur = label.slice(0, mm.index).match(/(?:Rs\.?|NPR|INR|रु\.?|रू\.?|₹|\$)\s*$/);
    const start = cur ? mm.index - cur[0].length : mm.index;
    const name = label.slice(0, start).trim(), value = label.slice(start).trim(), lead = label.slice(start, mm.index);
    const raw = mm[0].replace(/[,+−]/g, "").replace(/^-/, "");
    const sign = /^[-−]/.test(mm[0]) ? -1 : /^\+/.test(mm[0]) ? 1 : 0;
    return { name, value, lead, n: parseFloat(raw), dec: (raw.split(".")[1] || "").length, comma: mm[0].includes(","), dev: /[०-९]/.test(label), sign, numText: mm[0], tail: a.slice(mm.index + mm[0].length) };
  }
  function shown(f, p) {
    if (f.n == null) return f.value;
    let x = (f.n * p).toFixed(f.dec);
    if (f.comma) x = Number(x).toLocaleString("en-IN", { minimumFractionDigits: f.dec, maximumFractionDigits: f.dec });
    const out = f.lead + (f.sign > 0 ? "+" : f.sign < 0 ? "−" : "") + x + f.tail;
    return f.dev ? out.replace(/\d/g, (d) => DIG[d]) : out;
  }

  function desk(t) {
    ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = LINE; ctx.lineWidth = 1;
    const g = 60 * U;
    ctx.beginPath();
    for (let y = g; y < H; y += g) { ctx.moveTo(0, Math.round(y) + 0.5); ctx.lineTo(W, Math.round(y) + 0.5); }
    for (let x = g; x < W; x += g) { ctx.moveTo(Math.round(x) + 0.5, 0); ctx.lineTo(Math.round(x) + 0.5, H); }
    ctx.stroke();
    const glow = ctx.createRadialGradient(W * 0.8, H * 0.15, 0, W * 0.8, H * 0.15, W * 0.9);
    glow.addColorStop(0, "rgba(56,189,248,0.10)"); glow.addColorStop(1, "rgba(56,189,248,0)");
    ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
  }

  function header(t, s) {
    const y = 150 * U;
    ctx.textBaseline = "alphabetic";
    ctx.fillStyle = ACC; ctx.fillRect(m, y - 30 * U, 10 * U, 36 * U);
    let title = (R.title || "").toUpperCase();
    ctx.font = sans(700)(title, 36 * U); ctx.fillStyle = INK;
    while (title.length > 3 && ctx.measureText(title).width > (right - m) * 0.62) title = title.slice(0, -2);
    ctx.fillText(title, m + 26 * U, y);
    ctx.font = sans(400)(note, 26 * U); ctx.fillStyle = MUTED;
    ctx.fillText(note, m + 26 * U, y + 40 * U);
    // scene steps
    const n = R.scenes.length, w = (right - m) / n;
    for (let i = 0; i < n; i++) {
      ctx.fillStyle = i < s.index ? ACC : "rgba(255,255,255,0.14)"; ctx.fillRect(m + i * w, y + 70 * U, w - 8 * U, 5 * U);
      if (i === s.index) { ctx.fillStyle = ACC; ctx.fillRect(m + i * w, y + 70 * U, (w - 8 * U) * prog(t, s.start, s.end), 5 * U); }
    }
  }

  function heading(t, s, last) {
    const text = s.heading || "";
    if (!text) return 330 * U;
    const F = fit(text, headF, 110 * U, right - m, 3, 52 * U);
    const y0 = 330 * U + F.size;
    const p = ease.out(prog(t, s.start + 0.1, s.start + 0.6)), q = last ? 0 : ease.inOut(prog(t, s.end - 0.3, s.end));
    ctx.globalAlpha = p * (1 - q);
    const accent = strip(s.accent || ""), sp = ctx.measureText(" ").width;
    F.lines.forEach((line, i) => {
      let x = m;
      for (const w of line.split(" ")) {
        ctx.fillStyle = accent && strip(w).includes(accent) ? ACC : INK;
        ctx.fillText(w, x, y0 + i * F.lh + (1 - p) * 30 * U); x += ctx.measureText(w).width + sp;
      }
    });
    ctx.globalAlpha = 1;
    return y0 + (F.lines.length - 1) * F.lh + 70 * U;
  }

  function figures(t, s, last, top, capTop) {
    const fs = s.labels.slice(0, 3).map(parse);
    if (!fs.length) return;
    const gap = 22 * U, rows = portrait ? fs.length : 1, cols = portrait ? 1 : fs.length;
    const h = Math.min(190 * U, (capTop - top - gap * (rows - 1)) / rows), w = (right - m - gap * (cols - 1)) / cols;
    top += Math.max(0, (capTop - top - rows * h - (rows - 1) * gap) * 0.4);
    const q = last ? 0 : ease.inOut(prog(t, s.end - 0.3, s.end));
    fs.forEach((f, i) => {
      const a = s.start + 0.5 + 0.35 * i, p = ease.out(prog(t, a, a + 0.4)), c = ease.out(prog(t, a + 0.1, a + 1.1));
      const x = m + (portrait ? 0 : i * (w + gap)), y = top + (portrait ? i * (h + gap) : 0);
      const col = f.sign > 0 ? UP : f.sign < 0 ? DOWN : INK;
      ctx.globalAlpha = p * (1 - q);
      ctx.fillStyle = PANEL; ctx.fillRect(x + (1 - p) * 40 * U, y, w, h);
      ctx.fillStyle = f.sign ? col : ACC; ctx.fillRect(x + (1 - p) * 40 * U, y, 6 * U, h);
      ctx.textBaseline = "middle";
      ctx.font = sans(600)(f.name, 34 * U); ctx.fillStyle = MUTED;
      ctx.fillText(f.name, x + 40 * U, y + h * 0.3);
      const v = shown(f, c);
      const F = fit(v, sans(800), 76 * U, w - 140 * U, 1, 36 * U);
      ctx.fillStyle = col; ctx.fillText(v, x + 40 * U, y + h * 0.66);
      if (f.sign) {
        const ax = x + w - 70 * U, ay = y + h * 0.5, k = 26 * U * f.sign;
        ctx.beginPath(); ctx.moveTo(ax - 22 * U, ay + k * 0.5); ctx.lineTo(ax + 22 * U, ay + k * 0.5); ctx.lineTo(ax, ay - k * 0.7); ctx.closePath(); ctx.fill();
      }
      ctx.textBaseline = "alphabetic";
    });
    ctx.globalAlpha = 1;
  }

  function caption(t, s, capTop) {
    const c = chunkAt(s, t, 40);
    if (!c || t < s.voiceStart - 0.1) return;
    const F = fit(c.text, sans(600), 48 * U, right - m, 2, 30 * U);
    const y = bottom - 40 * U - (F.lines.length - 1) * F.lh;
    ctx.globalAlpha = ease.out(prog(t, c.t0 - 0.05, c.t0 + 0.18));
    ctx.fillStyle = INK;
    F.lines.forEach((l, i) => ctx.fillText(l, m, y + i * F.lh));
    ctx.globalAlpha = 1;
  }

  function draw(t) {
    const s = sceneAt(t), last = s.index === R.scenes.length - 1;
    const capTop = bottom - 200 * U;
    desk(t);
    header(t, s);
    const top = heading(t, s, last);
    figures(t, s, last, top, capTop);
    caption(t, s, capTop);
  }

  start(draw, ["800 40px 'Poppins'", "700 40px 'Poppins'", "600 40px 'Poppins'", "800 40px 'Noto Sans Devanagari'", "600 40px 'Noto Sans Devanagari'", "400 40px 'Noto Sans Devanagari'"]);
})();
