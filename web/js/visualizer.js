class VisualizerRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas ? canvas.getContext("2d") : null;
    this.time = 0;
    this.spinAngle = 0;
    this.smoothBands = new Array(48).fill(0.12);
    this.smoothBass = 0;
  }

  render(state, dt, width, height) {
    if (!this.ctx || !width || !height) return;
    const ctx = this.ctx;
    this.time += dt;

    const cfg = state.config || {};
    const audio = state.audio || {};
    const media = state.media || {};
    const style = (cfg.visualizer_style || "radial").toLowerCase();
    const accent = cfg.accent_color || "#ffffff";
    const word = String(cfg.visualizer_word || "AURA").trim() || "AURA";
    const rawSpectrum = Array.isArray(audio.spectrum) ? audio.spectrum : [];

    const count = Math.max(48, rawSpectrum.length || 48);
    if (this.smoothBands.length !== count) {
      this.smoothBands = new Array(count).fill(0.12);
    }

    const attack = Math.min(1, dt * 18);
    const release = Math.min(1, dt * 8);

    for (let i = 0; i < count; i++) {
      const rawVal = rawSpectrum[i] !== undefined ? Number(rawSpectrum[i]) || 0 : 0;
      const ambient = 0.08 + 0.05 * Math.sin(this.time * 2.2 + i * 0.25);
      const target = Math.min(1, Math.max(rawVal, ambient));
      const factor = target > this.smoothBands[i] ? attack : release;
      this.smoothBands[i] += (target - this.smoothBands[i]) * factor;
    }

    const targetBass = Math.min(1, Math.max(Number(audio.bass) || 0, this.smoothBands[2] || 0));
    this.smoothBass += (targetBass - this.smoothBass) * Math.min(1, dt * 12);

    const spinRate = media.playing || cfg.demo_mode ? 0.65 + this.smoothBass * 0.9 : 0.18;
    this.spinAngle += dt * spinRate;

    ctx.clearRect(0, 0, width, height);

    if (style === "plasma") {
      this._drawPlasma(ctx, width, height, this.smoothBands, this.smoothBass, accent);
    } else if (style === "bars") {
      this._drawBars(ctx, width, height, this.smoothBands, this.smoothBass, accent);
    } else if (style === "wave") {
      this._drawWave(ctx, width, height, this.smoothBands, this.smoothBass, accent);
    } else if (style === "rings") {
      this._drawRings(ctx, width, height, this.smoothBands, this.smoothBass, accent);
    } else if (style === "mirror") {
      this._drawMirror(ctx, width, height, this.smoothBands, this.smoothBass, accent);
    } else if (style === "word_ring") {
      this._drawWordRing(ctx, width, height, this.smoothBands, this.smoothBass, accent, word);
    } else if (style === "word_wave") {
      this._drawWordWave(ctx, width, height, this.smoothBands, this.smoothBass, accent, word);
    } else if (style === "spiral") {
      this._drawSpiral(ctx, width, height, this.smoothBands, this.smoothBass, accent);
    } else if (style === "horizon") {
      this._drawHorizon(ctx, width, height, this.smoothBands, this.smoothBass, accent);
    } else if (style === "dots") {
      this._drawDots(ctx, width, height, this.smoothBands, this.smoothBass, accent);
    } else if (style === "vinyl") {
      this._drawVinyl(ctx, width, height, this.smoothBands, this.smoothBass, accent);
    } else if (style === "tunnel") {
      this._drawTunnel(ctx, width, height, this.smoothBands, this.smoothBass, accent);
    } else if (style === "dna") {
      this._drawDna(ctx, width, height, this.smoothBands, this.smoothBass, accent);
    } else {
      this._drawRadial(ctx, width, height, this.smoothBands, this.smoothBass, accent);
    }
  }

  _withAlpha(hex, alpha) {
    const clean = (hex || "#ffffff").replace("#", "");
    if (clean.length !== 6) return `rgba(255, 255, 255, ${alpha})`;
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  _drawRadial(ctx, w, h, spectrum, bass, accent) {
    const cx = w * 0.5;
    const cy = h * 0.5;
    const count = spectrum.length;
    const minDim = Math.min(w, h);
    const baseRadius = minDim * 0.14 + bass * minDim * 0.035;
    const maxBarLen = minDim * 0.16;

    ctx.save();

    if (bass > 0.35) {
      const waveProgress = (bass - 0.35) / 0.65;
      const shockRadius = baseRadius + maxBarLen * 0.45 + waveProgress * minDim * 0.09;
      ctx.beginPath();
      ctx.arc(cx, cy, shockRadius, 0, Math.PI * 2);
      ctx.strokeStyle = accent;
      ctx.globalAlpha = Math.max(0, (1 - waveProgress) * 0.42);
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.arc(cx, cy, baseRadius, 0, Math.PI * 2);
    ctx.strokeStyle = accent;
    ctx.globalAlpha = 0.22 + bass * 0.25;
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.strokeStyle = accent;
    ctx.shadowColor = accent;
    ctx.shadowBlur = 14;

    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 - Math.PI / 2;
      const val = Math.max(0.06, spectrum[i]);
      const rOuter = baseRadius + val * maxBarLen;

      const x1 = cx + Math.cos(angle) * baseRadius;
      const y1 = cy + Math.sin(angle) * baseRadius;
      const x2 = cx + Math.cos(angle) * rOuter;
      const y2 = cy + Math.sin(angle) * rOuter;

      ctx.beginPath();
      ctx.globalAlpha = Math.min(1, 0.35 + val * 0.65);
      ctx.lineWidth = Math.max(2, (minDim / 320) * 2.6);
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }

    ctx.restore();
  }

  _drawBars(ctx, w, h, spectrum, bass, accent) {
    const count = spectrum.length;
    const totalWidth = w * 0.72;
    const startX = (w - totalWidth) * 0.5;
    const baseY = h * 0.76;
    const slotW = totalWidth / count;
    const barW = Math.max(2, slotW * 0.62);
    const maxH = h * 0.22 + bass * h * 0.04;

    ctx.save();
    ctx.fillStyle = accent;
    ctx.shadowColor = accent;
    ctx.shadowBlur = 12;

    for (let i = 0; i < count; i++) {
      const val = Math.max(0.06, spectrum[i]);
      const barH = val * maxH;
      const x = startX + i * slotW + (slotW - barW) * 0.5;
      ctx.globalAlpha = Math.min(1, 0.35 + val * 0.65);
      ctx.fillRect(x, baseY - barH, barW, barH);
    }

    ctx.restore();
  }

  _drawPlasma(ctx, w, h, spectrum, bass, accent) {
    const cx = w * 0.5;
    const cy = h * 0.5;
    const count = spectrum.length;
    const baseR = Math.min(w, h) * 0.16 + bass * 26;

    ctx.save();
    ctx.beginPath();
    for (let i = 0; i <= count; i++) {
      const idx = i % count;
      const angle = (idx / count) * Math.PI * 2;
      const ripple =
        Math.sin(angle * 4 + this.time * 2.6) * 8 +
        Math.cos(angle * 7 - this.time * 1.9) * 5;
      const r = baseR + spectrum[idx] * Math.min(w, h) * 0.11 + ripple;
      const x = cx + Math.cos(angle) * r;
      const y = cy + Math.sin(angle) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.strokeStyle = accent;
    ctx.shadowColor = accent;
    ctx.shadowBlur = 18;
    ctx.globalAlpha = 0.75;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();
  }

  _drawWave(ctx, w, h, spectrum, bass, accent) {
    const count = spectrum.length;
    const centerY = h * 0.5;
    const ampScale = h * 0.14 + bass * h * 0.04;

    ctx.save();
    ctx.strokeStyle = accent;
    ctx.shadowColor = accent;
    ctx.shadowBlur = 16;

    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      const t = i / Math.max(1, count - 1);
      const x = w * 0.12 + t * w * 0.76;
      const env = Math.sin(t * Math.PI);
      const waveOffset =
        Math.sin(t * Math.PI * 6 + this.time * 3.8) * 0.45 +
        (spectrum[i] - 0.1) * 1.35;
      const y = centerY + waveOffset * ampScale * env;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.globalAlpha = 0.88;
    ctx.lineWidth = 2.8;
    ctx.stroke();

    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      const t = i / Math.max(1, count - 1);
      const x = w * 0.12 + t * w * 0.76;
      const env = Math.sin(t * Math.PI);
      const y =
        centerY +
        Math.cos(t * Math.PI * 4 - this.time * 2.5) * spectrum[i] * ampScale * 0.65 * env;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.shadowBlur = 6;
    ctx.globalAlpha = 0.36;
    ctx.lineWidth = 1.4;
    ctx.stroke();

    ctx.restore();
  }

  _drawRings(ctx, w, h, spectrum, bass, accent) {
    const cx = w * 0.5;
    const cy = h * 0.5;
    const minDim = Math.min(w, h);
    const count = spectrum.length;

    const avgRange = (startFrac, endFrac) => {
      const a = Math.max(0, Math.floor(count * startFrac));
      const b = Math.min(count, Math.max(a + 1, Math.floor(count * endFrac)));
      let sum = 0;
      for (let i = a; i < b; i++) sum += spectrum[i];
      return sum / (b - a);
    };

    const lowAvg = avgRange(0.0, 0.25);
    const midAvg = avgRange(0.25, 0.65);
    const highAvg = avgRange(0.65, 1.0);

    const rings = [
      { r: minDim * (0.11 + bass * 0.03 + lowAvg * 0.04), alpha: 0.85, width: 2.6, dash: [] },
      { r: minDim * (0.17 + midAvg * 0.045), alpha: 0.58, width: 1.8, dash: [10, 8] },
      { r: minDim * (0.23 + highAvg * 0.05), alpha: 0.38, width: 1.4, dash: [4, 10] },
    ];

    ctx.save();
    ctx.strokeStyle = accent;
    ctx.shadowColor = accent;
    ctx.shadowBlur = 14;

    rings.forEach((ring, idx) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(this.time * (idx % 2 === 0 ? 0.25 : -0.18));
      ctx.setLineDash(ring.dash);
      ctx.globalAlpha = ring.alpha;
      ctx.lineWidth = ring.width;
      ctx.beginPath();
      ctx.arc(0, 0, ring.r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    });

    ctx.restore();
  }

  _drawMirror(ctx, w, h, spectrum, bass, accent) {
    const count = spectrum.length;
    const totalWidth = w * 0.72;
    const startX = (w - totalWidth) * 0.5;
    const centerY = h * 0.5;
    const slotW = totalWidth / count;
    const barW = Math.max(2, slotW * 0.58);
    const maxHalfH = h * 0.14 + bass * h * 0.035;

    ctx.save();
    ctx.fillStyle = accent;
    ctx.shadowColor = accent;
    ctx.shadowBlur = 12;

    for (let i = 0; i < count; i++) {
      const val = Math.max(0.06, spectrum[i]);
      const halfH = val * maxHalfH;
      const x = startX + i * slotW + (slotW - barW) * 0.5;
      ctx.globalAlpha = Math.min(1, 0.35 + val * 0.65);

      ctx.fillRect(x, centerY - halfH, barW, halfH);
      ctx.fillRect(x, centerY, barW, halfH);
    }

    ctx.restore();
  }

  _drawWordRing(ctx, w, h, spectrum, bass, accent, word) {
    const cx = w * 0.5;
    const cy = h * 0.5;
    const minDim = Math.min(w, h);
    const items = 16;
    const baseRadius = minDim * 0.15 + bass * minDim * 0.03;
    const fontSize = Math.max(12, Math.min(20, Math.round(minDim * 0.019)));

    ctx.save();
    ctx.font = `700 ${fontSize}px "Segoe UI", sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = accent;
    ctx.shadowColor = accent;
    ctx.shadowBlur = 12;

    for (let i = 0; i < items; i++) {
      const bandIdx = Math.min(spectrum.length - 1, Math.floor((i / items) * spectrum.length));
      const val = Math.max(0.05, spectrum[bandIdx]);
      const angle = (i / items) * Math.PI * 2 + this.time * 0.35;
      const dist = baseRadius + val * minDim * 0.11;

      const x = cx + Math.cos(angle) * dist;
      const y = cy + Math.sin(angle) * dist;

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle + Math.PI * 0.5);
      const scale = 0.85 + val * 0.55;
      ctx.scale(scale, scale);
      ctx.globalAlpha = Math.min(1, 0.35 + val * 0.65);
      ctx.fillText(word, 0, 0);
      ctx.restore();
    }

    ctx.restore();
  }

  _drawWordWave(ctx, w, h, spectrum, bass, accent, word) {
    const chars = Array.from(word);
    const repeats = chars.length === 1 ? Math.min(12, Math.max(5, word.length)) : 1;
    const tokens = [];
    for (let r = 0; r < repeats; r++) {
      for (const ch of chars) {
        if (ch.trim()) tokens.push(ch);
      }
    }
    if (tokens.length === 0) tokens.push("A");

    const centerY = h * 0.5;
    const spanW = Math.min(w * 0.76, Math.max(240, tokens.length * 46));
    const startX = (w - spanW) * 0.5;
    const stepX = tokens.length > 1 ? spanW / (tokens.length - 1) : 0;
    const fontSize = Math.max(20, Math.min(44, Math.round(Math.min(w, h) * 0.036)));

    ctx.save();
    ctx.font = `800 ${fontSize}px "Segoe UI", sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = accent;
    ctx.shadowColor = accent;
    ctx.shadowBlur = 14;

    for (let i = 0; i < tokens.length; i++) {
      const bandIdx = Math.min(spectrum.length - 1, Math.floor((i / tokens.length) * spectrum.length));
      const val = Math.max(0.05, spectrum[bandIdx]);
      const x = tokens.length > 1 ? startX + i * stepX : w * 0.5;
      const lift = val * h * 0.11 + bass * h * 0.03;
      const y = centerY - lift + Math.sin(this.time * 3.0 + i * 0.6) * 6;
      const scale = 0.9 + val * 0.45;

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.sin(this.time * 2.5 + i) * 0.08 * val);
      ctx.scale(scale, scale);
      ctx.globalAlpha = Math.min(1, 0.35 + val * 0.65);
      ctx.fillText(tokens[i], 0, 0);
      ctx.restore();
    }

    ctx.restore();
  }

  _drawSpiral(ctx, w, h, spectrum, bass, accent) {
    const cx = w * 0.5;
    const cy = h * 0.5;
    const count = spectrum.length;
    const minDim = Math.min(w, h);
    const turns = 2.4;
    const maxR = minDim * (0.25 + bass * 0.04);

    ctx.save();
    ctx.strokeStyle = accent;
    ctx.fillStyle = accent;
    ctx.shadowColor = accent;
    ctx.shadowBlur = 14;

    ctx.beginPath();
    const pts = [];

    for (let i = 0; i < count; i++) {
      const t = i / Math.max(1, count - 1);
      const val = Math.max(0.05, spectrum[i]);
      const angle = t * turns * Math.PI * 2 + this.time * 0.85;
      const r = minDim * 0.03 + t * maxR + val * minDim * 0.045;
      const x = cx + Math.cos(angle) * r;
      const y = cy + Math.sin(angle) * r;
      pts.push({ x, y, val });

      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }

    ctx.globalAlpha = 0.72;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    for (const p of pts) {
      ctx.globalAlpha = Math.min(1, 0.35 + p.val * 0.65);
      ctx.beginPath();
      ctx.arc(p.x, p.y, 2 + p.val * 4.2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  _drawHorizon(ctx, w, h, spectrum, bass, accent) {
    const count = spectrum.length;
    const centerX = w * 0.5;
    const totalHeight = h * 0.52;
    const startY = (h - totalHeight) * 0.5;
    const slotH = totalHeight / count;
    const barH = Math.max(2, slotH * 0.58);
    const maxHalfW = w * 0.18 + bass * w * 0.03;

    ctx.save();
    ctx.fillStyle = accent;
    ctx.shadowColor = accent;
    ctx.shadowBlur = 12;

    ctx.fillRect(centerX - 0.75, startY, 1.5, totalHeight);

    for (let i = 0; i < count; i++) {
      const val = Math.max(0.06, spectrum[i]);
      const halfW = val * maxHalfW;
      const y = startY + i * slotH + (slotH - barH) * 0.5;
      ctx.globalAlpha = Math.min(1, 0.32 + val * 0.68);

      ctx.fillRect(centerX - halfW, y, halfW, barH);
      ctx.fillRect(centerX, y, halfW, barH);
    }

    ctx.restore();
  }

  _drawDots(ctx, w, h, spectrum, bass, accent) {
    const cx = w * 0.5;
    const cy = h * 0.5;
    const count = spectrum.length;
    const minDim = Math.min(w, h);
    const ringsCount = 3;
    const perRing = Math.max(12, Math.floor(count / ringsCount));

    ctx.save();
    ctx.fillStyle = accent;
    ctx.shadowColor = accent;
    ctx.shadowBlur = 12;

    for (let rIdx = 0; rIdx < ringsCount; rIdx++) {
      const baseR = minDim * (0.1 + rIdx * 0.065) + bass * minDim * 0.02;
      const rot = this.time * (rIdx % 2 === 0 ? 0.35 : -0.28);

      for (let i = 0; i < perRing; i++) {
        const specIdx = Math.min(count - 1, rIdx * perRing + i);
        const val = Math.max(0.05, spectrum[specIdx]);
        const angle = (i / perRing) * Math.PI * 2 + rot;
        const radius = baseR + val * minDim * 0.025;
        const x = cx + Math.cos(angle) * radius;
        const y = cy + Math.sin(angle) * radius;

        ctx.globalAlpha = Math.min(1, 0.28 + val * 0.72);
        ctx.beginPath();
        ctx.arc(x, y, 2.2 + val * 5.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  _drawVinyl(ctx, w, h, spectrum, bass, accent) {
    const cx = w * 0.5;
    const cy = h * 0.5;
    const minDim = Math.min(w, h);
    const outerR = minDim * (0.16 + bass * 0.025);
    const labelR = outerR * 0.32;

    ctx.save();
    ctx.translate(cx, cy);

    // Outer bass halo ring
    ctx.beginPath();
    ctx.arc(0, 0, outerR + 8 + bass * 14, 0, Math.PI * 2);
    ctx.strokeStyle = this._withAlpha(accent, 0.35 + bass * 0.45);
    ctx.shadowColor = accent;
    ctx.shadowBlur = 16 + bass * 14;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Vinyl disc body
    ctx.beginPath();
    ctx.arc(0, 0, outerR, 0, Math.PI * 2);
    ctx.fillStyle = "#0b0d14";
    ctx.shadowBlur = 14;
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = accent;
    ctx.globalAlpha = 0.75;
    ctx.stroke();

    // Rotating vinyl grooves & sheen notches
    ctx.save();
    ctx.rotate(this.spinAngle);

    for (let g = 1; g <= 4; g++) {
      const gr = labelR + ((outerR - labelR) * g) / 5;
      ctx.beginPath();
      ctx.arc(0, 0, gr, 0, Math.PI * 2);
      ctx.strokeStyle = this._withAlpha(accent, 0.16 + (g % 2) * 0.08);
      ctx.lineWidth = 1;
      ctx.stroke();
    }

    // Subtle rotation markers so spin is clearly visible
    ctx.strokeStyle = accent;
    ctx.globalAlpha = 0.65;
    ctx.lineWidth = 2;
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (labelR + 6), Math.sin(a) * (labelR + 6));
      ctx.lineTo(Math.cos(a) * (outerR - 6), Math.sin(a) * (outerR - 6));
      ctx.stroke();
    }
    ctx.restore();

    // Center label
    ctx.beginPath();
    ctx.arc(0, 0, labelR, 0, Math.PI * 2);
    ctx.fillStyle = this._withAlpha(accent, 0.24 + bass * 0.2);
    ctx.fill();
    ctx.strokeStyle = accent;
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // Spindle hole
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(3, labelR * 0.18), 0, Math.PI * 2);
    ctx.fillStyle = "#06070a";
    ctx.fill();

    ctx.restore();
  }

  _drawTunnel(ctx, w, h, spectrum, bass, accent) {
    const cx = w * 0.5;
    const cy = h * 0.5;
    const maxR = Math.min(w, h) * 0.36;
    const ringCount = 7;
    const speed = 0.35 + bass * 0.45;
    const travel = (this.time * speed) % 1;

    ctx.save();
    ctx.shadowColor = accent;

    for (let i = 0; i < ringCount; i++) {
      const depth = ((i / ringCount + travel) % 1);
      const eased = Math.pow(depth, 1.45);
      const r = Math.max(8, eased * maxR + bass * 10 * eased);
      const bandIdx = Math.min(spectrum.length - 1, i * 6);
      const val = spectrum[bandIdx] || 0.2;
      const alpha = Math.sin(depth * Math.PI) * (0.28 + val * 0.55);

      if (alpha <= 0.02) continue;

      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle = accent;
      ctx.shadowBlur = 12 * eased;
      ctx.globalAlpha = Math.min(0.9, alpha);
      ctx.lineWidth = 1.2 + eased * (2.2 + val * 1.8);
      ctx.stroke();
    }

    ctx.restore();
  }

  _drawDna(ctx, w, h, spectrum, bass, accent) {
    const count = spectrum.length;
    const centerY = h * 0.5;
    const spanW = w * 0.72;
    const startX = (w - spanW) * 0.5;
    const amp = h * 0.085 + bass * h * 0.025;
    const freq = Math.PI * 3.5;

    ctx.save();
    ctx.shadowColor = accent;
    ctx.shadowBlur = 12 + bass * 10;

    const strandA = [];
    const strandB = [];

    for (let i = 0; i < count; i++) {
      const t = i / Math.max(1, count - 1);
      const x = startX + t * spanW;
      const val = Math.max(0.06, spectrum[i]);
      const localAmp = amp * (0.65 + val * 0.65);
      const phase = t * freq + this.time * 2.4;

      const yA = centerY + Math.sin(phase) * localAmp;
      const yB = centerY + Math.sin(phase + Math.PI) * localAmp;
      strandA.push({ x, y: yA, val });
      strandB.push({ x, y: yB, val });
    }

    // Connecting rungs between strands
    for (let i = 0; i < count; i += 2) {
      const a = strandA[i];
      const b = strandB[i];
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.strokeStyle = this._withAlpha(accent, 0.16 + a.val * 0.28);
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    // Strand A
    ctx.beginPath();
    strandA.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.strokeStyle = accent;
    ctx.globalAlpha = 0.85;
    ctx.lineWidth = 2.4;
    ctx.stroke();

    // Strand B
    ctx.beginPath();
    strandB.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
    ctx.strokeStyle = "#ffffff";
    ctx.globalAlpha = 0.62;
    ctx.lineWidth = 1.8;
    ctx.stroke();

    ctx.restore();
  }
}