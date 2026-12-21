/*
 * Shared runtime for Reels Studio templates.
 * Contract with the renderer: window.REEL holds the reel (size, timings, scenes); the template calls
 * Reel.start(draw, fonts), which loads the fonts, sets window.render(t) and then window.READY = true.
 * render(t) must be deterministic: the same t always draws the same frame.
 */
(function () {
  const DEMO = {
    width: 1080, height: 1920, fps: 30, duration: 14, title: "Demo reel", language: "ne",
    scenes: [
      { id: "a", start: 0, end: 4.8, voiceStart: 0.6, voiceEnd: 4.4, say: "हरेक भान्सामा सुनिने त्यो आवाज, प्रेसर कुकरको सिट्ठी।", heading: "प्रेसर कुकरको सिट्ठी", accent: "सिट्ठी", labels: ["बाफ", "चाप"] },
      { id: "b", start: 4.8, end: 9.6, voiceStart: 5.1, voiceEnd: 9.2, say: "Steam can't escape, so the pressure inside keeps rising.", heading: "Pressure builds up", accent: "Pressure", labels: ["Gasket", "Steam", "120 °C"] },
      { id: "c", start: 9.6, end: 14, voiceStart: 9.9, voiceEnd: 12.8, say: "Never force the lid open while there is pressure inside.", heading: "Safety first", accent: "Safety", labels: [] },
    ],
  };
  // window.REEL_DEMO: a template's own demo (its demo.js), used only when the page is opened without a reel
  const R = window.REEL || window.REEL_DEMO || DEMO;
  R.scenes.forEach((s, i) => {
    s.index = i;
    s.caption = s.caption || s.say || "";
    s.labels = s.labels || [];
    if (!s.words || !s.words.length) s.words = spreadWords(s.caption, s.voiceStart, s.voiceEnd);
  });

  const W = R.width, H = R.height, U = Math.min(W, H) / 1080;
  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  document.body.appendChild(canvas);
  window.__canvas = canvas;
  const ctx = canvas.getContext("2d");

  const DEV = /[\u0900-\u097F]/;
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const lerp = (a, b, p) => a + (b - a) * p;
  const prog = (t, a, b) => (b <= a ? (t >= b ? 1 : 0) : clamp((t - a) / (b - a)));
  const ease = {
    out: (p) => 1 - Math.pow(1 - p, 3),
    inOut: (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2),
    back: (p) => { const c = 1.6; return 1 + (c + 1) * Math.pow(p - 1, 3) + c * Math.pow(p - 1, 2); },
  };

  function spreadWords(text, t0, t1) {
    const words = (text || "").split(/\s+/).filter(Boolean);
    if (!words.length) return [];
    const weights = words.map((w) => 1 + w.length);
    const total = weights.reduce((a, b) => a + b, 0);
    let t = t0; const span = Math.max(0.2, t1 - t0);
    return words.map((w, i) => { const d = (span * weights[i]) / total; const r = { w, t0: t, t1: t + d }; t += d; return r; });
  }

  function sceneAt(t) {
    for (const s of R.scenes) if (t >= s.start && t < s.end) return s;
    return R.scenes[R.scenes.length - 1];
  }

  /** Font string; Devanagari text gets the Devanagari family, everything else the Latin one. */
  function font(text, size, weight, latin, dev) {
    const fam = DEV.test(text) ? `"${dev}", "${latin}"` : `"${latin}", "${dev}"`;
    return `${weight} ${Math.round(size)}px ${fam}, sans-serif`;
  }

  // Brand kit (window.REEL.kit, paid plans): colours, a heading font, a logo and an outro. Templates ask for them with
  // Reel.accent(own) / Reel.accent2(own) and Reel.head(...) instead of hard-coding; the runtime draws the logo itself.
  const KIT = R.kit || window.__DEMO_KIT || null; // __DEMO_KIT: npm run stills with KIT=1
  const accent = (own) => (KIT && KIT.primary) || own;
  const accent2 = (own) => (KIT && KIT.secondary) || own;
  const luminance = (hex) => {
    const n = parseInt(hex.slice(1), 16);
    const c = [n >> 16, (n >> 8) & 255, n & 255].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  };
  const contrast = (a, b) => { const x = luminance(a), y = luminance(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  /** For text or marks on background bg: the kit colour that reads on it (contrast 3+), else the template's own. */
  const accentOn = (bg, own) => (KIT ? [KIT.primary, KIT.secondary].find((c) => c && contrast(c, bg) >= 3) : null) || own;
  /** Like font(), with the kit's heading family first when it has one (the template's families stay as fallbacks). */
  function head(text, size, weight, latin, dev) {
    const base = font(text, size, weight, latin, dev);
    return KIT && KIT.font ? base.replace(`${Math.round(size)}px `, `${Math.round(size)}px "${KIT.font}", `) : base;
  }
  /** The logo fitted into a box h tall and at most maxW wide, at (x, top); x is its right edge, or its centre with align "center". */
  let logoImg = null;
  function drawLogo(x, top, h, maxW, alpha, align) {
    if (!logoImg) return;
    const s = Math.min(h / logoImg.naturalHeight, maxW / logoImg.naturalWidth);
    const w = logoImg.naturalWidth * s, hh = logoImg.naturalHeight * s;
    ctx.save();
    ctx.globalAlpha = alpha == null ? 0.92 : alpha;
    ctx.drawImage(logoImg, align === "center" ? x - w / 2 : x - w, top, w, hh);
    ctx.restore();
  }

  /** Wraps text into at most maxLines lines of maxW, shrinking from size down to minSize; sets ctx.font. */
  function fit(text, fontOf, size, maxW, maxLines, minSize) {
    ctx.font = fontOf(text, size);
    let lines = wrap(text, maxW);
    while (lines.length > maxLines && size > minSize) { size *= 0.92; ctx.font = fontOf(text, size); lines = wrap(text, maxW); }
    return { lines, size, lh: size * (DEV.test(text) ? 1.36 : 1.18) };
  }
  // Where the platforms draw their buttons and caption on a vertical reel; captions and key labels stay clear of it.
  const SAFE = W / H < 0.8 ? { bottom: 400 * U, right: 140 * U } : { bottom: 90 * U, right: 60 * U };

  /** Word-wraps on spaces to maxWidth using the context's current font. */
  function wrap(text, maxWidth) {
    const words = (text || "").split(/\s+/).filter(Boolean);
    const lines = []; let line = "";
    for (const w of words) {
      const next = line ? line + " " + w : w;
      if (line && ctx.measureText(next).width > maxWidth) { lines.push(line); line = w; } else line = next;
    }
    if (line) lines.push(line);
    return lines;
  }

  // Caption breaking: mirror of chunkWords in src/lib/timeline.ts (the SRT). `npm run check:captions` keeps the two in step.
  const END = /[\u0964\u0965?!.]["'\u201D\u2019\u00BB)\]]*$/;
  const COMMA = /[,\u060C]["'\u201D\u2019\u00BB)\]]*$/;
  const textOf = (ws) => ws.map((w) => w.w).join(" ");
  const isShort = (w) => w.w.replace(/[^\p{L}\p{M}\p{N}]/gu, "").length <= 3;
  const endsSentence = (text) => END.test(text);

  function splitSentence(ws, max) {
    const n = ws.length, best = [0], cut = [0];
    for (let i = 1; i <= n; i++) {
      best[i] = Infinity;
      for (let j = i - 1; j >= 0; j--) {
        const len = textOf(ws.slice(j, i)).length;
        if (len > max && i - j > 1) break;
        let c = best[j] + Math.max(0, max - len) ** 2;
        if (i < n && COMMA.test(ws[i - 1].w)) c -= 0.15 * max * max;
        if (i - j === 1 && n > 1 && isShort(ws[j])) c += max * max;
        if (c < best[i]) { best[i] = c; cut[i] = j; }
      }
    }
    const out = [];
    for (let i = n; i > 0; i = cut[i]) out.unshift(ws.slice(cut[i], i));
    return out;
  }

  function chunkWords(words, max) {
    const out = [];
    let sentence = [];
    for (const w of words) {
      sentence.push(w);
      if (END.test(w.w)) { out.push(...splitSentence(sentence, max)); sentence = []; }
    }
    if (sentence.length) out.push(...splitSentence(sentence, max));
    for (let i = 0; i < out.length; i++) {
      if (out.length < 2 || out[i].length !== 1 || !isShort(out[i][0])) continue;
      if (i + 1 < out.length && textOf([...out[i], ...out[i + 1]]).length <= max) { out[i + 1] = [...out[i], ...out[i + 1]]; out.splice(i--, 1); }
      else if (i > 0 && textOf([...out[i - 1], ...out[i]]).length <= max) { out[i - 1] = [...out[i - 1], ...out[i]]; out.splice(i--, 1); }
    }
    return out;
  }

  /** Splits a scene's words into caption chunks of about maxChars, broken at sentence ends, with their own times. */
  const chunkCache = new Map();
  function chunks(scene, maxChars) {
    const key = scene.index + "|" + maxChars;
    if (!chunkCache.has(key)) chunkCache.set(key, chunkWords(scene.words, maxChars).map((ws) => ({ text: textOf(ws), t0: ws[0].t0, t1: ws[ws.length - 1].t1, words: ws })));
    return chunkCache.get(key);
  }
  function chunkAt(scene, t, maxChars) {
    const cs = chunks(scene, maxChars);
    if (!cs.length) return null;
    let c = cs[0];
    for (const x of cs) if (t >= x.t0 - 0.05) c = x;
    return c;
  }
  function activeWord(scene, t) {
    let k = -1;
    scene.words.forEach((w, i) => { if (t >= w.t0) k = i; });
    return k;
  }

  /** Clip-reveal from left to right (p 0→1), and wipe-out left to right (q 0→1). */
  function reveal(x, y, w, h, p, q, draw) {
    if (p <= 0 || q >= 1) return;
    ctx.save();
    ctx.beginPath();
    ctx.rect(x + w * q, y, w * (p - q), h);
    ctx.clip();
    draw();
    ctx.restore();
  }

  function mulberry(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6d2b79f5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /**
   * opts.logo: where the kit's logo goes, { right, top, h, maxW } in pixels, or false when the template draws it itself.
   * The default is the top-right corner, clear of the platforms' top bar; templates with something there move it.
   */
  async function start(draw, fontSpecs, opts) {
    opts = opts || {};
    const specs = (fontSpecs || []).slice();
    if (KIT && KIT.font) specs.push(`600 40px "${KIT.font}"`, `700 40px "${KIT.font}"`, `800 40px "${KIT.font}"`);
    try {
      await Promise.all(specs.map((f) => document.fonts.load(f, "अआक Aa1")));
      await document.fonts.ready;
    } catch (e) { console.warn("font load", e); }
    if (KIT && KIT.logo) {
      try { const img = new Image(); img.src = KIT.logo; await img.decode(); logoImg = img; } catch (e) { console.warn("logo load", e); }
    }
    const slot = opts.logo === false ? null : Object.assign({ right: W - 56 * U, top: 72 * U, h: 88 * U, maxW: 240 * U }, opts.logo || {});
    window.render = (t) => {
      ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.shadowBlur = 0;
      draw(Math.max(0, Math.min(R.duration, t)));
      if (slot) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.shadowBlur = 0; drawLogo(slot.right, slot.top, slot.h, slot.maxW); }
    };
    window.DUR = R.duration;
    window.READY = true;
    if (!window.REEL) {
      // Opened directly in a browser: loop the demo so the template can be designed live.
      const t0 = performance.now();
      const loop = () => { window.render(((performance.now() - t0) / 1000) % R.duration); requestAnimationFrame(loop); };
      requestAnimationFrame(loop);
    }
  }

  window.Reel = { R, W, H, U, ctx, canvas, DEV, clamp, lerp, prog, ease, sceneAt, font, head, wrap, fit, SAFE, kit: KIT, accent, accent2, accentOn, contrast, drawLogo, chunkWords, chunks, chunkAt, endsSentence, activeWord, reveal, mulberry, start };
})();
