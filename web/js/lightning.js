class LightningRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas ? canvas.getContext("2d") : null;
    this.time = 0;
    this.smoothBass = 0;
    this.smoothEnergy = 0;
    this.boltSeed = 0;
    this.boltTimer = 0;
    this.starfallTimer = 0.2;
    this.starfallStreaks = [];
  }

  render(state, dt, width, height) {
    if (!this.ctx || !width || !height) return;
    const ctx = this.ctx;
    this.time += dt;

    const cfg = state.config || {};
    if (cfg.edge_lightning === false) {
      ctx.clearRect(0, 0, width, height);
      return;
    }

    const audio = state.audio || {};
    const rawBass = Number(audio.bass) || 0;
    const rawEnergy = Number(audio.energy) || 0;

    this.smoothBass += (rawBass - this.smoothBass) * Math.min(1, dt * 10);
    this.smoothEnergy += (rawEnergy - this.smoothEnergy) * Math.min(1, dt * 8);

    this.boltTimer -= dt;
    if (this.boltTimer <= 0) {
      this.boltSeed += 1;
      this.boltTimer = Math.max(0.05, 0.14 - this.smoothBass * 0.05);
    }

    const style = (cfg.lightning_style || "neon").toLowerCase();
    const accent = cfg.accent_color || "#ffffff";

    ctx.clearRect(0, 0, width, height);

    if (style === "arc") {
      this._drawArc(ctx, width, height, accent);
    } else if (style === "aurora") {
      this._drawAurora(ctx, width, height, accent);
    } else if (style === "pulse") {
      this._drawPulse(ctx, width, height, accent);
    } else if (style === "laser") {
      this._drawLaser(ctx, width, height, accent);
    } else if (style === "brackets") {
      this._drawBrackets(ctx, width, height, accent);
    } else if (style === "chase") {
      this._drawChase(ctx, width, height, accent);
    } else if (style === "comet") {
      this._drawComet(ctx, width, height, accent);
    } else if (style === "heartbeat") {
      this._drawHeartbeat(ctx, width, height, accent);
    } else if (style === "double_frame") {
      this._drawDoubleFrame(ctx, width, height, accent);
    } else if (style === "starfall") {
      this._drawStarfall(ctx, width, height, accent, dt);
    } else if (style === "prism") {
      this._drawPrism(ctx, width, height, accent);
    } else if (style === "wave_border") {
      this._drawWaveBorder(ctx, width, height, accent);
    } else {
      this._drawNeon(ctx, width, height, accent);
    }
  }

  _pseudoRandom(n) {
    const x = Math.sin(n * 12.9898 + this.boltSeed * 78.233) * 43758.5453;
    return x - Math.floor(x);
  }

  _withAlpha(hex, alpha) {
    const clean = (hex || "#ffffff").replace("#", "");
    if (clean.length !== 6) return `rgba(255, 255, 255, ${alpha})`;
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }

  _pointOnPerimeter(w, h, pad, dist) {
    const rectW = Math.max(10, w - pad * 2);
    const rectH = Math.max(10, h - pad * 2);
    const perimeter = 2 * (rectW + rectH);
    let d = ((dist % perimeter) + perimeter) % perimeter;

    if (d <= rectW) return { x: pad + d, y: pad, perimeter };
    d -= rectW;
    if (d <= rectH) return { x: w - pad, y: pad + d, perimeter };
    d -= rectH;
    if (d <= rectW) return { x: w - pad - d, y: h - pad, perimeter };
    d -= rectH;
    return { x: pad, y: h - pad - d, perimeter };
  }

  _drawNeon(ctx, w, h, accent) {
    const inset = 10;
    const rx = w - inset * 2;
    const ry = h - inset * 2;
    const glowStrength = 16 + this.smoothBass * 26 + this.smoothEnergy * 10;

    ctx.save();

    ctx.strokeStyle = this._withAlpha(accent, 0.24 + this.smoothBass * 0.24);
    ctx.shadowColor = accent;
    ctx.shadowBlur = glowStrength * 1.3;
    ctx.lineWidth = 7 + this.smoothBass * 4;
    ctx.strokeRect(inset, inset, rx, ry);

    ctx.strokeStyle = accent;
    ctx.shadowBlur = glowStrength;
    ctx.globalAlpha = 0.85 + this.smoothBass * 0.15;
    ctx.lineWidth = 2.4 + this.smoothBass * 2.2;
    ctx.strokeRect(inset, inset, rx, ry);

    ctx.strokeStyle = "#ffffff";
    ctx.shadowBlur = 6;
    ctx.globalAlpha = 0.65 + this.smoothBass * 0.3;
    ctx.lineWidth = 1.0;
    ctx.strokeRect(inset, inset, rx, ry);

    const corners = [
      [inset, inset],
      [w - inset, inset],
      [inset, h - inset],
      [w - inset, h - inset],
    ];
    ctx.fillStyle = "#ffffff";
    ctx.shadowColor = accent;
    ctx.shadowBlur = 14;
    for (const [cx, cy] of corners) {
      ctx.beginPath();
      ctx.arc(cx, cy, 2.2 + this.smoothBass * 1.8, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  _drawArc(ctx, w, h, accent) {
    const segments = 34;
    const amp = 5 + this.smoothBass * 20;
    const pad = 12;

    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    const drawStream = (x1, y1, x2, y2, seedOffset) => {
      const pts = [];
      const isHorizontal = Math.abs(y2 - y1) < 1;

      for (let i = 0; i <= segments; i++) {
        const t = i / segments;
        const env = Math.sin(t * Math.PI);
        const wave = Math.sin(t * Math.PI * 5 + this.time * 9 + seedOffset) * 0.45;
        const rnd = (this._pseudoRandom(i + seedOffset) - 0.5) * 2;
        const disp = (rnd * 0.65 + wave) * amp * env;

        const px = isHorizontal ? x1 + (x2 - x1) * t : x1 + disp;
        const py = isHorizontal ? y1 + disp : y1 + (y2 - y1) * t;
        pts.push({ x: px, y: py });
      }

      ctx.beginPath();
      pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.strokeStyle = accent;
      ctx.shadowColor = accent;
      ctx.shadowBlur = 18 + this.smoothBass * 24;
      ctx.globalAlpha = 0.65 + this.smoothBass * 0.3;
      ctx.lineWidth = 2.2 + this.smoothBass * 2.2;
      ctx.stroke();

      ctx.beginPath();
      pts.forEach((p, idx) => (idx === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
      ctx.strokeStyle = "#ffffff";
      ctx.shadowBlur = 6;
      ctx.globalAlpha = 0.55 + this.smoothBass * 0.4;
      ctx.lineWidth = 0.9;
      ctx.stroke();
    };

    drawStream(pad, pad, w - pad, pad, 12);
    drawStream(pad, h - pad, w - pad, h - pad, 44);
    drawStream(pad, pad, pad, h - pad, 76);
    drawStream(w - pad, pad, w - pad, h - pad, 108);

    ctx.restore();
  }

  _drawAurora(ctx, w, h, accent) {
    const depth = 18 + this.smoothEnergy * 30 + this.smoothBass * 20;
    const steps = 64;

    ctx.save();

    const drawRibbon = (horizontal, edgePos, inwardSign) => {
      const grad = horizontal
        ? ctx.createLinearGradient(0, edgePos, 0, edgePos + inwardSign * depth * 1.4)
        : ctx.createLinearGradient(edgePos, 0, edgePos + inwardSign * depth * 1.4, 0);

      grad.addColorStop(0, this._withAlpha(accent, 0.32 + this.smoothEnergy * 0.25));
      grad.addColorStop(0.6, this._withAlpha(accent, 0.08 + this.smoothBass * 0.1));
      grad.addColorStop(1, this._withAlpha(accent, 0));

      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const primary =
          Math.sin(t * Math.PI * 3 + this.time * 1.7) * 0.55 +
          Math.cos(t * Math.PI * 5 - this.time * 1.2) * 0.45;
        const wave = (0.5 + 0.5 * primary) * depth;

        if (horizontal) {
          const x = t * w;
          const y = edgePos + inwardSign * wave;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        } else {
          const y = t * h;
          const x = edgePos + inwardSign * wave;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
      }

      ctx.strokeStyle = accent;
      ctx.shadowColor = accent;
      ctx.shadowBlur = 20 + this.smoothEnergy * 18;
      ctx.globalAlpha = 0.55 + this.smoothEnergy * 0.35;
      ctx.lineWidth = 2.4;
      ctx.stroke();

      if (horizontal) {
        ctx.lineTo(w, edgePos);
        ctx.lineTo(0, edgePos);
      } else {
        ctx.lineTo(edgePos, h);
        ctx.lineTo(edgePos, 0);
      }
      ctx.closePath();
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 0.7;
      ctx.fillStyle = grad;
      ctx.fill();
    };

    drawRibbon(true, 6, 1);
    drawRibbon(true, h - 6, -1);
    drawRibbon(false, 6, 1);
    drawRibbon(false, w - 6, -1);

    ctx.restore();
  }

  _drawPulse(ctx, w, h, accent) {
    const waveCount = 2;
    const maxSpread = Math.min(w, h) * 0.055;
    const speed = 0.34 + this.smoothEnergy * 0.22;

    ctx.save();
    ctx.strokeStyle = accent;
    ctx.shadowColor = accent;

    for (let i = 0; i < waveCount; i++) {
      const phase = (this.time * speed + i / waveCount) % 1;
      const eased = 1 - Math.pow(1 - phase, 2.2);
      const inset = 10 + eased * maxSpread + this.smoothBass * 6;
      const envelope = Math.sin(phase * Math.PI);
      const alpha = envelope * (0.34 + this.smoothBass * 0.38);

      if (alpha <= 0.02 || w <= inset * 2 + 10 || h <= inset * 2 + 10) continue;

      ctx.globalAlpha = Math.min(0.82, alpha);
      ctx.shadowBlur = 16 + envelope * 14;
      ctx.lineWidth = 1.4 + envelope * (1.6 + this.smoothBass * 1.4);
      ctx.strokeRect(inset, inset, w - inset * 2, h - inset * 2);
    }

    ctx.restore();
  }

  _drawLaser(ctx, w, h, accent) {
    const pad = 11;
    const beamLen = Math.min(w, h) * (0.24 + this.smoothBass * 0.1);
    const speed = 0.11 + this.smoothEnergy * 0.08;
    const posX = ((this.time * speed) % 1) * (w - pad * 2);
    const posY = ((this.time * speed * 0.8) % 1) * (h - pad * 2);

    ctx.save();
    ctx.lineCap = "round";

    ctx.strokeStyle = this._withAlpha(accent, 0.1);
    ctx.lineWidth = 1;
    ctx.strokeRect(pad, pad, w - pad * 2, h - pad * 2);

    const drawBeam = (x1, y1, x2, y2) => {
      const grad = ctx.createLinearGradient(x1, y1, x2, y2);
      grad.addColorStop(0, this._withAlpha(accent, 0));
      grad.addColorStop(0.55, this._withAlpha(accent, 0.78));
      grad.addColorStop(1, "#ffffff");

      ctx.strokeStyle = grad;
      ctx.shadowColor = accent;
      ctx.shadowBlur = 16 + this.smoothBass * 14;
      ctx.globalAlpha = 0.82;
      ctx.lineWidth = 2.0 + this.smoothBass * 1.4;

      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      ctx.fillStyle = "#ffffff";
      ctx.shadowBlur = 12;
      ctx.globalAlpha = 0.88;
      ctx.beginPath();
      ctx.arc(x2, y2, 2.2 + this.smoothBass * 1.1, 0, Math.PI * 2);
      ctx.fill();
    };

    const topEnd = Math.min(w - pad, pad + posX);
    const topStart = Math.max(pad, topEnd - beamLen);
    drawBeam(topStart, pad, topEnd, pad);

    const botEnd = Math.max(pad, w - pad - posX);
    const botStart = Math.min(w - pad, botEnd + beamLen);
    drawBeam(botStart, h - pad, botEnd, h - pad);

    const leftEnd = Math.min(h - pad, pad + posY);
    const leftStart = Math.max(pad, leftEnd - beamLen * 0.85);
    drawBeam(pad, leftStart, pad, leftEnd);

    const rightEnd = Math.max(pad, h - pad - posY);
    const rightStart = Math.min(h - pad, rightEnd + beamLen * 0.85);
    drawBeam(w - pad, rightStart, w - pad, rightEnd);

    ctx.restore();
  }

  _drawBrackets(ctx, w, h, accent) {
    const pad = 18;
    const arm = Math.min(w, h) * 0.09 + this.smoothBass * 16;
    const tick = 14;

    ctx.save();
    ctx.strokeStyle = accent;
    ctx.shadowColor = accent;
    ctx.shadowBlur = 14 + this.smoothBass * 16;
    ctx.lineCap = "round";

    ctx.lineWidth = 2.6 + this.smoothBass * 2;
    ctx.globalAlpha = 0.92;

    const corners = [
      { x: pad, y: pad, sx: 1, sy: 1 },
      { x: w - pad, y: pad, sx: -1, sy: 1 },
      { x: pad, y: h - pad, sx: 1, sy: -1 },
      { x: w - pad, y: h - pad, sx: -1, sy: -1 },
    ];

    for (const c of corners) {
      ctx.beginPath();
      ctx.moveTo(c.x, c.y + c.sy * arm);
      ctx.lineTo(c.x, c.y);
      ctx.lineTo(c.x + c.sx * arm, c.y);
      ctx.stroke();

      ctx.save();
      ctx.globalAlpha = 0.45 + this.smoothEnergy * 0.3;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(c.x + c.sx * 6, c.y + c.sy * 6);
      ctx.lineTo(c.x + c.sx * (tick + 6), c.y + c.sy * (tick + 6));
      ctx.stroke();
      ctx.restore();
    }

    ctx.globalAlpha = 0.35 + this.smoothEnergy * 0.35;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(w * 0.5 - tick, pad);
    ctx.lineTo(w * 0.5 + tick, pad);
    ctx.moveTo(w * 0.5 - tick, h - pad);
    ctx.lineTo(w * 0.5 + tick, h - pad);
    ctx.moveTo(pad, h * 0.5 - tick);
    ctx.lineTo(pad, h * 0.5 + tick);
    ctx.moveTo(w - pad, h * 0.5 - tick);
    ctx.lineTo(w - pad, h * 0.5 + tick);
    ctx.stroke();

    ctx.restore();
  }

  _drawChase(ctx, w, h, accent) {
    const pad = 11;
    const sample = this._pointOnPerimeter(w, h, pad, 0);
    const perimeter = sample.perimeter;
    const segLen = perimeter * (0.14 + this.smoothBass * 0.04);
    const speed = 0.055 + this.smoothEnergy * 0.05;
    const steps = 24;

    ctx.save();
    ctx.lineCap = "round";
    ctx.shadowColor = accent;
    ctx.shadowBlur = 16 + this.smoothBass * 14;

    const drawRunner = (startDist) => {
      for (let i = 0; i < steps; i++) {
        const f1 = i / steps;
        const f2 = (i + 1) / steps;
        const p1 = this._pointOnPerimeter(w, h, pad, startDist + f1 * segLen);
        const p2 = this._pointOnPerimeter(w, h, pad, startDist + f2 * segLen);

        const taper = Math.sin(f1 * Math.PI);
        ctx.strokeStyle = this._withAlpha(accent, 0.14 + taper * 0.66);
        ctx.lineWidth = Math.max(1.2, (1.4 + this.smoothBass * 1.6) * (0.45 + taper * 0.55));
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.stroke();
      }
    };

    const phaseA = this.time * speed * perimeter;
    const phaseB = (phaseA + perimeter * 0.5) % perimeter;
    drawRunner(phaseA);
    drawRunner(phaseB);

    ctx.restore();
  }

  _drawComet(ctx, w, h, accent) {
    const pad = 11;
    const sample = this._pointOnPerimeter(w, h, pad, 0);
    const perimeter = sample.perimeter;
    const tailLen = perimeter * (0.22 + this.smoothEnergy * 0.06);
    const speed = 0.065 + this.smoothEnergy * 0.055 + this.smoothBass * 0.025;
    const headDist = this.time * speed * perimeter;
    const steps = 32;

    ctx.save();
    ctx.lineCap = "round";
    ctx.shadowColor = accent;
    ctx.shadowBlur = 16 + this.smoothBass * 14;

    for (let i = 0; i < steps; i++) {
      const f1 = i / steps;
      const f2 = (i + 1) / steps;
      const p1 = this._pointOnPerimeter(w, h, pad, headDist - f1 * tailLen);
      const p2 = this._pointOnPerimeter(w, h, pad, headDist - f2 * tailLen);

      const fade = Math.pow(1 - f1, 1.35);
      ctx.strokeStyle = this._withAlpha(accent, fade * 0.82);
      ctx.lineWidth = Math.max(1.1, (1.8 + this.smoothBass * 1.6) * fade);
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
    }

    const head = this._pointOnPerimeter(w, h, pad, headDist);
    ctx.fillStyle = "#ffffff";
    ctx.globalAlpha = 0.92;
    ctx.beginPath();
    ctx.arc(head.x, head.y, 2.8 + this.smoothBass * 1.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  _drawHeartbeat(ctx, w, h, accent) {
    const padX = 36;
    const spanW = Math.max(100, w - padX * 2);
    const spikeAmp = 14 + this.smoothBass * 22;
    const steps = 160;
    const speed = 0.55 + this.smoothEnergy * 0.35;
    const phase = this.time * speed;

    // Smooth, recognizable P-QRS-T heartbeat complex spaced cleanly along the edge
    const ecgAt = (t) => {
      const cycle = ((t * 2.0 - phase) % 1 + 1) % 1;

      // Gentle P wave
      if (cycle >= 0.24 && cycle < 0.31) {
        const p = (cycle - 0.24) / 0.07;
        return -Math.sin(p * Math.PI) * 0.22;
      }
      // Slight Q dip
      if (cycle >= 0.35 && cycle < 0.38) {
        const q = (cycle - 0.35) / 0.03;
        return Math.sin(q * Math.PI) * 0.18;
      }
      // Crisp R peak
      if (cycle >= 0.38 && cycle < 0.43) {
        const r = (cycle - 0.38) / 0.05;
        return -Math.sin(r * Math.PI) * 1.0;
      }
      // S dip
      if (cycle >= 0.43 && cycle < 0.48) {
        const s = (cycle - 0.43) / 0.05;
        return Math.sin(s * Math.PI) * 0.52;
      }
      // Smooth T wave
      if (cycle >= 0.54 && cycle < 0.64) {
        const tw = (cycle - 0.54) / 0.1;
        return -Math.sin(tw * Math.PI) * 0.32;
      }
      return 0;
    };

    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = accent;
    ctx.shadowColor = accent;
    ctx.shadowBlur = 14 + this.smoothBass * 14;
    ctx.globalAlpha = 0.78 + this.smoothBass * 0.18;
    ctx.lineWidth = 2.0 + this.smoothBass * 1.5;

    // Top heartbeat trace
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = padX + t * spanW;
      const y = 20 + ecgAt(t) * spikeAmp;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Bottom heartbeat trace
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const x = padX + t * spanW;
      const y = h - 20 - ecgAt(t) * spikeAmp;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    ctx.restore();
  }

  _drawDoubleFrame(ctx, w, h, accent) {
    const outerPad = 10 + this.smoothBass * 5;
    const gap = 10 + this.smoothEnergy * 10;
    const innerPad = outerPad + gap;
    const cornerLen = Math.min(w, h) * 0.05;

    ctx.save();
    ctx.strokeStyle = accent;
    ctx.shadowColor = accent;

    ctx.shadowBlur = 16 + this.smoothBass * 20;
    ctx.globalAlpha = 0.72 + this.smoothBass * 0.25;
    ctx.lineWidth = 2.0 + this.smoothBass * 2.2;
    ctx.strokeRect(outerPad, outerPad, w - outerPad * 2, h - outerPad * 2);

    if (w > innerPad * 2 + 20 && h > innerPad * 2 + 20) {
      ctx.shadowBlur = 10 + this.smoothEnergy * 12;
      ctx.globalAlpha = 0.36 + this.smoothEnergy * 0.35;
      ctx.lineWidth = 1.2 + this.smoothEnergy * 1.2;
      ctx.strokeRect(innerPad, innerPad, w - innerPad * 2, h - innerPad * 2);
    }

    ctx.globalAlpha = 0.55 + this.smoothBass * 0.35;
    ctx.lineWidth = 1.5;
    const bridges = [
      [outerPad, outerPad + cornerLen, innerPad, outerPad + cornerLen],
      [outerPad + cornerLen, outerPad, outerPad + cornerLen, innerPad],
      [w - outerPad, outerPad + cornerLen, w - innerPad, outerPad + cornerLen],
      [w - outerPad - cornerLen, outerPad, w - outerPad - cornerLen, innerPad],
      [outerPad, h - outerPad - cornerLen, innerPad, h - outerPad - cornerLen],
      [outerPad + cornerLen, h - outerPad, outerPad + cornerLen, h - innerPad],
      [w - outerPad, h - outerPad - cornerLen, w - innerPad, h - outerPad - cornerLen],
      [w - outerPad - cornerLen, h - outerPad, w - outerPad - cornerLen, h - innerPad],
    ];

    for (const [x1, y1, x2, y2] of bridges) {
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }

    ctx.restore();
  }

  _drawStarfall(ctx, w, h, accent, dt) {
    const pad = 22;
    const corners = [
      { x: pad, y: pad, angleToCorner: Math.PI * 0.25 },
      { x: w - pad, y: pad, angleToCorner: Math.PI * 0.75 },
      { x: pad, y: h - pad, angleToCorner: -Math.PI * 0.25 },
      { x: w - pad, y: h - pad, angleToCorner: -Math.PI * 0.75 },
    ];

    this.starfallTimer -= dt * (1 + this.smoothEnergy * 0.8);
    if (this.starfallTimer <= 0 && this.starfallStreaks.length < 28) {
      const c = corners[Math.floor(Math.random() * corners.length)];
      const spread = (Math.random() - 0.5) * 0.9;
      const travelAngle = c.angleToCorner + spread;
      const distFromCorner = 75 + Math.random() * Math.min(w, h) * 0.22;
      const speed = 130 + Math.random() * 110 + this.smoothBass * 90;

      const startX = c.x - Math.cos(travelAngle) * distFromCorner;
      const startY = c.y - Math.sin(travelAngle) * distFromCorner;

      this.starfallStreaks.push({
        x: startX,
        y: startY,
        vx: Math.cos(travelAngle) * speed,
        vy: Math.sin(travelAngle) * speed,
        life: 0,
        maxLife: 0.5 + Math.random() * 0.35,
        tailLen: 48 + Math.random() * 44,
      });

      this.starfallTimer = Math.max(0.06, 0.17 - this.smoothEnergy * 0.07);
    }

    ctx.save();

    const baseRingR = 16 + this.smoothBass * 12;
    for (let idx = 0; idx < corners.length; idx++) {
      const c = corners[idx];

      ctx.beginPath();
      ctx.arc(c.x, c.y, baseRingR, 0, Math.PI * 2);
      ctx.strokeStyle = accent;
      ctx.shadowColor = accent;
      ctx.shadowBlur = 16 + this.smoothBass * 18;
      ctx.globalAlpha = 0.75 + this.smoothBass * 0.2;
      ctx.lineWidth = 2.0 + this.smoothBass * 1.5;
      ctx.stroke();

      const pulsePhase = (this.time * (0.65 + this.smoothEnergy * 0.45) + idx * 0.25) % 1;
      const outerR = baseRingR + 8 + pulsePhase * (28 + this.smoothBass * 18);
      ctx.beginPath();
      ctx.arc(c.x, c.y, outerR, 0, Math.PI * 2);
      ctx.strokeStyle = this._withAlpha(accent, (1 - pulsePhase) * 0.65);
      ctx.shadowBlur = 10;
      ctx.globalAlpha = 1;
      ctx.lineWidth = 1.4;
      ctx.stroke();

      const orbitAngle = this.time * (idx % 2 === 0 ? 1.5 : -1.5) + idx * 1.5;
      const orbitR = baseRingR + 6;
      const ox = c.x + Math.cos(orbitAngle) * orbitR;
      const oy = c.y + Math.sin(orbitAngle) * orbitR;

      ctx.fillStyle = "#ffffff";
      ctx.shadowColor = accent;
      ctx.shadowBlur = 12;
      ctx.globalAlpha = 0.92;
      ctx.beginPath();
      ctx.arc(ox, oy, 2.4 + this.smoothBass * 1.2, 0, Math.PI * 2);
      ctx.fill();
    }

    const nextStreaks = [];
    for (const s of this.starfallStreaks) {
      s.life += dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;

      const t = s.life / s.maxLife;
      if (t >= 1) continue;

      const fade = Math.sin(t * Math.PI);
      const mag = Math.hypot(s.vx, s.vy) || 1;
      const dx = s.vx / mag;
      const dy = s.vy / mag;
      const tx = s.x - dx * s.tailLen;
      const ty = s.y - dy * s.tailLen;

      const grad = ctx.createLinearGradient(tx, ty, s.x, s.y);
      grad.addColorStop(0, this._withAlpha(accent, 0));
      grad.addColorStop(1, this._withAlpha(accent, 0.85 * fade));

      ctx.strokeStyle = grad;
      ctx.shadowColor = accent;
      ctx.shadowBlur = 12;
      ctx.globalAlpha = fade;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(s.x, s.y);
      ctx.stroke();

      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(s.x, s.y, 2.0, 0, Math.PI * 2);
      ctx.fill();

      nextStreaks.push(s);
    }
    this.starfallStreaks = nextStreaks;

    ctx.restore();
  }

  _drawPrism(ctx, w, h, accent) {
    const pad = 10;
    const segments = 24;
    const maxThick = 6 + this.smoothBass * 12;

    ctx.save();
    ctx.fillStyle = accent;
    ctx.shadowColor = accent;
    ctx.shadowBlur = 14 + this.smoothBass * 16;

    const hSlot = (w - pad * 2) / segments;
    const hBarW = Math.max(3, hSlot * 0.62);
    for (let i = 0; i < segments; i++) {
      const wave = 0.35 + 0.65 * Math.abs(Math.sin(this.time * 2.4 + i * 0.45));
      const thick = wave * maxThick * (0.5 + this.smoothEnergy * 0.7);
      const x = pad + i * hSlot + (hSlot - hBarW) * 0.5;
      ctx.globalAlpha = Math.min(0.95, 0.25 + wave * 0.65);

      ctx.fillRect(x, pad, hBarW, thick);
      ctx.fillRect(x, h - pad - thick, hBarW, thick);
    }

    const vSegments = 14;
    const vSlot = (h - pad * 2) / vSegments;
    const vBarH = Math.max(3, vSlot * 0.62);
    for (let i = 0; i < vSegments; i++) {
      const wave = 0.35 + 0.65 * Math.abs(Math.cos(this.time * 2.1 + i * 0.5));
      const thick = wave * maxThick * (0.5 + this.smoothEnergy * 0.7);
      const y = pad + i * vSlot + (vSlot - vBarH) * 0.5;
      ctx.globalAlpha = Math.min(0.95, 0.25 + wave * 0.65);

      ctx.fillRect(pad, y, thick, vBarH);
      ctx.fillRect(w - pad - thick, y, thick, vBarH);
    }

    ctx.restore();
  }

  _drawWaveBorder(ctx, w, h, accent) {
    const amp = 5 + this.smoothBass * 14 + this.smoothEnergy * 6;
    const steps = 64;
    const pad = 12;

    ctx.save();
    ctx.strokeStyle = accent;
    ctx.shadowColor = accent;
    ctx.shadowBlur = 16 + this.smoothBass * 18;
    ctx.globalAlpha = 0.78 + this.smoothBass * 0.2;
    ctx.lineWidth = 2.0 + this.smoothBass * 1.8;

    for (const baseY of [pad, h - pad]) {
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const x = pad + t * (w - pad * 2);
        const y = baseY + Math.sin(t * Math.PI * 8 + this.time * 3.0) * amp;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    for (const baseX of [pad, w - pad]) {
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        const y = pad + t * (h - pad * 2);
        const x = baseX + Math.cos(t * Math.PI * 6 - this.time * 2.6) * amp;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }

    ctx.restore();
  }
}