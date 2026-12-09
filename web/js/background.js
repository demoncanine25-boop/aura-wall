class BackgroundRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas ? canvas.getContext("2d") : null;
    this.time = 0;
    this.smoothBass = 0;
    this.smoothEnergy = 0;
    this.spawnTimer = 1.4;
    this.shootingStars = [];
    this.bgImage = null;
    this.bgImageSrc = "";
    this.bgImageLoaded = false;

    this.targetPointerX = 0;
    this.targetPointerY = 0;
    this.smoothPointerX = 0;
    this.smoothPointerY = 0;
    this.lastMoveRippleTime = -10;
    this.ripples = [];
    this._boundCanvas = null;
    this._onPointerMove = null;
    this._onPointerDown = null;

    this.particles = Array.from({ length: 48 }, (_, i) => ({
      x: ((i * 73) % 100) / 100,
      y: ((i * 41) % 100) / 100,
      r: 0.9 + (i % 3) * 0.65,
      speedX: (((i % 7) - 3) * 0.004),
      speedY: (-0.003 - (i % 5) * 0.002),
      alpha: 0.14 + (i % 4) * 0.07,
      parallax: 14 + (i % 4) * 8,
    }));

    this.bokehOrbs = Array.from({ length: 14 }, (_, i) => ({
      x: ((i * 67 + 13) % 100) / 100,
      y: ((i * 53 + 29) % 100) / 100,
      baseR: 26 + (i % 4) * 18,
      driftX: (((i % 5) - 2) * 0.005),
      driftY: (((i % 3) - 1) * 0.004),
      phase: i * 0.9,
      alpha: 0.05 + (i % 3) * 0.03,
      parallax: 24 + (i % 3) * 10,
    }));

    this.rainDrops = Array.from({ length: 56 }, (_, i) => ({
      x: ((i * 31 + 7) % 100) / 100,
      y: ((i * 47 + 19) % 100) / 100,
      speed: 0.28 + (i % 5) * 0.07,
      len: 14 + (i % 4) * 7,
      alpha: 0.08 + (i % 3) * 0.05,
    }));

    this.webNodes = Array.from({ length: 24 }, (_, i) => ({
      x: ((i * 59 + 11) % 100) / 100,
      y: ((i * 37 + 23) % 100) / 100,
      vx: (((i % 5) - 2) * 0.008) || 0.006,
      vy: (((i % 3) - 1) * 0.007) || -0.005,
      r: 1.5 + (i % 2) * 0.8,
      parallax: 18 + (i % 3) * 6,
    }));

    this._attachPointerListeners();
  }

  _attachPointerListeners() {
    const target = typeof window !== "undefined" ? window : this.canvas;
    if (!target || typeof target.addEventListener !== "function") return;

    const getCanvasCoords = (evt) => {
      const rect = this.canvas && typeof this.canvas.getBoundingClientRect === "function"
        ? this.canvas.getBoundingClientRect()
        : null;
      const w = rect && rect.width > 0 ? rect.width : (typeof window !== "undefined" ? window.innerWidth : 1920);
      const h = rect && rect.height > 0 ? rect.height : (typeof window !== "undefined" ? window.innerHeight : 1080);
      const left = rect ? rect.left : 0;
      const top = rect ? rect.top : 0;
      const clientX = Number.isFinite(evt.clientX) ? evt.clientX : left + w * 0.5;
      const clientY = Number.isFinite(evt.clientY) ? evt.clientY : top + h * 0.5;
      return { x: clientX - left, y: clientY - top, w, h };
    };

    this._onPointerMove = (evt) => {
      const { x, y, w, h } = getCanvasCoords(evt);
      this.targetPointerX = Math.max(-1, Math.min(1, (x / Math.max(1, w)) * 2 - 1));
      this.targetPointerY = Math.max(-1, Math.min(1, (y / Math.max(1, h)) * 2 - 1));

      if (this.time - this.lastMoveRippleTime >= 0.16 && this.ripples.length < 24) {
        this.addRipple(x, y, 0.55);
        this.lastMoveRippleTime = this.time;
      }
    };

    this._onPointerDown = (evt) => {
      const { x, y, w, h } = getCanvasCoords(evt);
      this.targetPointerX = Math.max(-1, Math.min(1, (x / Math.max(1, w)) * 2 - 1));
      this.targetPointerY = Math.max(-1, Math.min(1, (y / Math.max(1, h)) * 2 - 1));
      this.addRipple(x, y, 1.35);
    };

    target.addEventListener("pointermove", this._onPointerMove, { passive: true });
    target.addEventListener("pointerdown", this._onPointerDown, { passive: true });
    this._boundCanvas = target;
  }

  addRipple(x, y, strength = 1) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    if (this.ripples.length >= 30) {
      this.ripples.shift();
    }
    this.ripples.push({
      x,
      y,
      age: 0,
      maxAge: 0.95 + Math.min(0.45, strength * 0.25),
      maxRadius: 85 + strength * 75,
      strength: Math.max(0.25, Math.min(2, strength)),
    });
  }

  setPointerNormalized(nx, ny) {
    if (Number.isFinite(nx)) this.targetPointerX = Math.max(-1, Math.min(1, nx));
    if (Number.isFinite(ny)) this.targetPointerY = Math.max(-1, Math.min(1, ny));
  }

  _syncBackgroundImage(rawPath) {
    const src = typeof rawPath === "string" ? rawPath.trim() : "";
    if (src === this.bgImageSrc) return;

    this.bgImageSrc = src;
    this.bgImageLoaded = false;
    this.bgImage = null;

    if (!src) return;

    const formattedSrc =
      /^[a-zA-Z]:[\\/]/.test(src) && !src.startsWith("file://")
        ? `file:///${src.replace(/\\/g, "/")}`
        : src;

    const img = new Image();
    img.onload = () => {
      if (this.bgImageSrc === src) {
        this.bgImage = img;
        this.bgImageLoaded = true;
      }
    };
    img.onerror = () => {
      if (this.bgImageSrc === src) {
        this.bgImage = null;
        this.bgImageLoaded = false;
      }
    };
    img.src = formattedSrc;
  }

  _spawnShootingStar(width, height, boost = false) {
    const startX = Math.random() * width * 0.85 + width * 0.05;
    const startY = Math.random() * height * 0.42;
    const angle = Math.PI * 0.18 + (Math.random() - 0.5) * 0.22;
    const speed = (boost ? 760 : 540) + Math.random() * 260;

    this.shootingStars.push({
      x: startX,
      y: startY,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0,
      maxLife: 0.55 + Math.random() * 0.35,
      tailLen: (boost ? 140 : 105) + Math.random() * 65,
    });
  }

  _drawCustomImageLayer(ctx, width, height, cfg) {
    if (!this.bgImageLoaded || !this.bgImage) return false;

    const imgW = this.bgImage.naturalWidth || this.bgImage.width;
    const imgH = this.bgImage.naturalHeight || this.bgImage.height;
    if (!imgW || !imgH) return false;

    const baseScale = Math.max(width / imgW, height / imgH);
    const bassPulse = 1 + this.smoothBass * 0.035;
    const driftScale = 1.05 + Math.sin(this.time * 0.22) * 0.015;
    const totalScale = baseScale * driftScale * bassPulse;

    const drawW = imgW * totalScale;
    const drawH = imgH * totalScale;

    const driftX = Math.sin(this.time * 0.19) * Math.max(12, (drawW - width) * 0.22);
    const driftY = Math.cos(this.time * 0.15) * Math.max(12, (drawH - height) * 0.22);
    const paraX = -this.smoothPointerX * 14;
    const paraY = -this.smoothPointerY * 14;

    const x = (width - drawW) * 0.5 + driftX + paraX;
    const y = (height - drawH) * 0.5 + driftY + paraY;

    ctx.save();
    ctx.drawImage(this.bgImage, x, y, drawW, drawH);

    const rawDim = Number(cfg.background_dim);
    const dimAlpha = Number.isFinite(rawDim)
      ? Math.max(0.2, Math.min(0.92, rawDim))
      : 0.62;

    const overlay = ctx.createRadialGradient(
      width * 0.5,
      height * 0.5,
      Math.min(width, height) * 0.15,
      width * 0.5,
      height * 0.5,
      Math.max(width, height) * 0.75
    );
    overlay.addColorStop(0, `rgba(6, 7, 11, ${Math.max(0.15, dimAlpha - 0.12)})`);
    overlay.addColorStop(1, `rgba(4, 5, 8, ${Math.min(0.95, dimAlpha + 0.12)})`);

    ctx.fillStyle = overlay;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();

    return true;
  }

  _drawRipples(ctx, accent, dt) {
    if (this.ripples.length === 0) return;

    ctx.save();
    const next = [];

    for (const r of this.ripples) {
      r.age += dt;
      const t = r.age / r.maxAge;
      if (t >= 1) continue;

      const eased = 1 - Math.pow(1 - t, 2.2);
      const radius = 8 + eased * r.maxRadius;
      const alpha = (1 - t) * (0.14 + r.strength * 0.14);

      ctx.beginPath();
      ctx.arc(r.x, r.y, radius, 0, Math.PI * 2);
      ctx.strokeStyle = this._withAlpha(accent, Math.min(0.55, alpha));
      ctx.lineWidth = Math.max(1, (1 - t) * (1.4 + r.strength * 0.8));
      ctx.stroke();

      next.push(r);
    }

    this.ripples = next;
    ctx.restore();
  }

  render(state, dt, width, height) {
    if (!this.ctx || !width || !height) return;
    const ctx = this.ctx;
    this.time += dt;

    const audio = state.audio || {};
    const cfg = state.config || {};
    const style = (cfg.background_style || "default").toLowerCase();
    const accent = cfg.accent_color || "#ffffff";

    this._syncBackgroundImage(cfg.background_image || cfg.wallpaper_image || "");

    const pointerLerp = Math.min(1, dt * 6.5);
    this.smoothPointerX += (this.targetPointerX - this.smoothPointerX) * pointerLerp;
    this.smoothPointerY += (this.targetPointerY - this.smoothPointerY) * pointerLerp;

    this.smoothBass += ((Number(audio.bass) || 0) - this.smoothBass) * Math.min(1, dt * 10);
    this.smoothEnergy += ((Number(audio.energy) || 0) - this.smoothEnergy) * Math.min(1, dt * 8);

    ctx.clearRect(0, 0, width, height);

    ctx.fillStyle = "#06070a";
    ctx.fillRect(0, 0, width, height);

    const hasCustomImage = this._drawCustomImageLayer(ctx, width, height, cfg);

    if (style === "minimal_dark") {
      const vig = ctx.createRadialGradient(
        width * 0.5,
        height * 0.5,
        Math.min(width, height) * 0.2,
        width * 0.5,
        height * 0.5,
        Math.max(width, height) * 0.75
      );
      vig.addColorStop(0, this._withAlpha(accent, 0.02 + this.smoothBass * 0.025));
      vig.addColorStop(1, "rgba(3, 4, 6, 0.75)");
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, width, height);
      this._drawRipples(ctx, accent, dt);
      return;
    }

    const pulseRadius =
      Math.max(width, height) * (0.34 + this.smoothBass * 0.08 + this.smoothEnergy * 0.05);
    const gx = width * (0.5 + Math.sin(this.time * 0.35) * 0.08) - this.smoothPointerX * 26;
    const gy = height * (0.5 + Math.cos(this.time * 0.28) * 0.07) - this.smoothPointerY * 22;

    const glow = ctx.createRadialGradient(gx, gy, 10, gx, gy, pulseRadius);
    const glowScale = hasCustomImage ? 0.65 : 1.0;
    glow.addColorStop(0, this._withAlpha(accent, (0.11 + this.smoothBass * 0.1) * glowScale));
    glow.addColorStop(0.55, this._withAlpha(accent, (0.03 + this.smoothEnergy * 0.03) * glowScale));
    glow.addColorStop(1, "rgba(6, 7, 10, 0)");

    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);

    if (style === "grid") {
      this._drawGrid(ctx, width, height, accent);
    } else if (style === "bokeh") {
      this._drawBokeh(ctx, width, height, accent, dt);
    } else if (style === "retro_horizon") {
      this._drawRetroHorizon(ctx, width, height, accent);
    } else if (style === "rain") {
      this._drawRain(ctx, width, height, accent, dt);
    } else if (style === "star_web") {
      this._drawStarWeb(ctx, width, height, accent, dt);
    }

    ctx.save();
    for (const p of this.particles) {
      p.x = (p.x + p.speedX * dt * (1 + this.smoothBass * 1.6) + 1) % 1;
      p.y = (p.y + p.speedY * dt * (1 + this.smoothEnergy * 1.4) + 1) % 1;

      const px = p.x * width - this.smoothPointerX * p.parallax;
      const py = p.y * height - this.smoothPointerY * p.parallax;
      const twinkle = 0.7 + 0.3 * Math.sin(this.time * 2.4 + px * 0.02);

      ctx.beginPath();
      ctx.arc(px, py, p.r * (1 + this.smoothBass * 0.45), 0, Math.PI * 2);
      ctx.fillStyle = this._withAlpha(
        accent,
        Math.min(0.65, p.alpha * twinkle + this.smoothBass * 0.08)
      );
      ctx.fill();
    }
    ctx.restore();

    this.spawnTimer -= dt * (1 + this.smoothEnergy * 0.6);
    if (this.spawnTimer <= 0 && this.shootingStars.length < 5) {
      this._spawnShootingStar(width, height, this.smoothBass > 0.55);
      this.spawnTimer = 1.6 + Math.random() * 2.4;
    }

    if (this.shootingStars.length > 0) {
      ctx.save();
      const nextStars = [];

      for (const star of this.shootingStars) {
        star.life += dt;
        star.x += star.vx * dt;
        star.y += star.vy * dt;

        const progress = star.life / star.maxLife;
        if (progress >= 1 || star.x > width + 200 || star.y > height + 200) {
          continue;
        }

        const fade = Math.sin(progress * Math.PI);
        const speedMag = Math.hypot(star.vx, star.vy) || 1;
        const dirX = star.vx / speedMag;
        const dirY = star.vy / speedMag;
        const tailX = star.x - dirX * star.tailLen;
        const tailY = star.y - dirY * star.tailLen;

        const grad = ctx.createLinearGradient(tailX, tailY, star.x, star.y);
        grad.addColorStop(0, this._withAlpha(accent, 0));
        grad.addColorStop(0.7, this._withAlpha(accent, 0.35 * fade));
        grad.addColorStop(1, `rgba(255, 255, 255, ${0.9 * fade})`);

        ctx.strokeStyle = grad;
        ctx.shadowColor = accent;
        ctx.shadowBlur = 12;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(tailX, tailY);
        ctx.lineTo(star.x, star.y);
        ctx.stroke();

        ctx.fillStyle = `rgba(255, 255, 255, ${0.95 * fade})`;
        ctx.beginPath();
        ctx.arc(star.x, star.y, 2.2, 0, Math.PI * 2);
        ctx.fill();

        nextStars.push(star);
      }

      this.shootingStars = nextStars;
      ctx.restore();
    }

    this._drawRipples(ctx, accent, dt);

    const vig = ctx.createRadialGradient(
      width * 0.5,
      height * 0.5,
      Math.min(width, height) * 0.28,
      width * 0.5,
      height * 0.5,
      Math.max(width, height) * 0.72
    );
    vig.addColorStop(0, "rgba(6, 7, 10, 0)");
    vig.addColorStop(1, "rgba(4, 5, 8, 0.58)");
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, width, height);
  }

  _drawGrid(ctx, width, height, accent) {
    const spacing = 56;
    const scrollX = (this.time * 12 - this.smoothPointerX * 16) % spacing;
    const scrollY = (this.time * 8 - this.smoothPointerY * 12) % spacing;
    const alpha = 0.06 + this.smoothEnergy * 0.08 + this.smoothBass * 0.05;

    ctx.save();
    ctx.strokeStyle = this._withAlpha(accent, Math.min(0.24, alpha));
    ctx.lineWidth = 1;

    ctx.beginPath();
    for (let x = -scrollX; x <= width + spacing; x += spacing) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
    }
    for (let y = -scrollY; y <= height + spacing; y += spacing) {
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();

    const horizonY = height * 0.68 + this.smoothBass * 8 - this.smoothPointerY * 10;
    const hGrad = ctx.createLinearGradient(0, horizonY, width, horizonY);
    hGrad.addColorStop(0, this._withAlpha(accent, 0));
    hGrad.addColorStop(0.5, this._withAlpha(accent, 0.16 + this.smoothBass * 0.16));
    hGrad.addColorStop(1, this._withAlpha(accent, 0));

    ctx.strokeStyle = hGrad;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, horizonY);
    ctx.lineTo(width, horizonY);
    ctx.stroke();
    ctx.restore();
  }

  _drawBokeh(ctx, width, height, accent, dt) {
    ctx.save();
    for (const orb of this.bokehOrbs) {
      orb.x = (orb.x + orb.driftX * dt * (1 + this.smoothEnergy) + 1) % 1;
      orb.y = (orb.y + orb.driftY * dt * (1 + this.smoothEnergy) + 1) % 1;

      const cx = orb.x * width - this.smoothPointerX * orb.parallax;
      const cy = orb.y * height - this.smoothPointerY * orb.parallax;
      const pulse = 0.85 + 0.15 * Math.sin(this.time * 1.4 + orb.phase);
      const r = (orb.baseR + this.smoothBass * 14) * pulse;

      const grad = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r);
      grad.addColorStop(0, this._withAlpha(accent, orb.alpha * 1.2));
      grad.addColorStop(0.75, this._withAlpha(accent, orb.alpha * 0.45));
      grad.addColorStop(1, this._withAlpha(accent, 0));

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  _drawRetroHorizon(ctx, width, height, accent) {
    const horizonY = height * 0.64 - this.smoothPointerY * 12;
    const vpX = width * 0.5 - this.smoothPointerX * 28;
    const sunR = Math.min(width, height) * (0.085 + this.smoothBass * 0.02);

    ctx.save();

    // Soft horizon sun glow
    const sunGrad = ctx.createRadialGradient(vpX, horizonY - sunR * 0.25, 4, vpX, horizonY - sunR * 0.25, sunR * 1.8);
    sunGrad.addColorStop(0, this._withAlpha(accent, 0.22 + this.smoothBass * 0.18));
    sunGrad.addColorStop(0.65, this._withAlpha(accent, 0.06));
    sunGrad.addColorStop(1, this._withAlpha(accent, 0));
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(vpX, horizonY - sunR * 0.25, sunR * 1.8, 0, Math.PI * 2);
    ctx.fill();

    // Horizon line
    ctx.strokeStyle = this._withAlpha(accent, 0.35 + this.smoothBass * 0.25);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(0, horizonY);
    ctx.lineTo(width, horizonY);
    ctx.stroke();

    // Perspective converging lines
    ctx.strokeStyle = this._withAlpha(accent, 0.12 + this.smoothEnergy * 0.08);
    ctx.lineWidth = 1;
    const rayCount = 18;
    ctx.beginPath();
    for (let i = -rayCount; i <= rayCount; i++) {
      const bottomX = vpX + (i / rayCount) * width * 0.95;
      ctx.moveTo(vpX, horizonY);
      ctx.lineTo(bottomX, height);
    }

    // Moving horizontal perspective scanlines
    const rows = 9;
    const scroll = (this.time * (0.35 + this.smoothEnergy * 0.25)) % 1;
    for (let r = 0; r < rows; r++) {
      const t = Math.pow((r + scroll) / rows, 1.75);
      const y = horizonY + t * (height - horizonY);
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();

    ctx.restore();
  }

  _drawRain(ctx, width, height, accent, dt) {
    ctx.save();
    ctx.lineCap = "round";

    for (const drop of this.rainDrops) {
      drop.y = (drop.y + drop.speed * dt * (1 + this.smoothEnergy * 0.6)) % 1;
      drop.x = (drop.x + drop.speed * 0.16 * dt) % 1;

      const x = drop.x * width - this.smoothPointerX * 12;
      const y = drop.y * height;
      const dx = drop.len * 0.18;
      const dy = drop.len;

      ctx.strokeStyle = this._withAlpha(accent, drop.alpha + this.smoothEnergy * 0.05);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + dx, y + dy);
      ctx.stroke();
    }

    ctx.restore();
  }

  _drawStarWeb(ctx, width, height, accent, dt) {
    const pts = this.webNodes.map((n) => {
      n.x = (n.x + n.vx * dt * (1 + this.smoothEnergy * 0.5) + 1) % 1;
      n.y = (n.y + n.vy * dt * (1 + this.smoothEnergy * 0.5) + 1) % 1;
      return {
        x: n.x * width - this.smoothPointerX * n.parallax,
        y: n.y * height - this.smoothPointerY * n.parallax,
        r: n.r,
      };
    });

    const maxDist = Math.min(width, height) * 0.18;

    ctx.save();
    ctx.lineWidth = 1;

    for (let i = 0; i < pts.length; i++) {
      for (let j = i + 1; j < pts.length; j++) {
        const d = Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y);
        if (d < maxDist) {
          const strength = (1 - d / maxDist) * (0.14 + this.smoothEnergy * 0.12);
          ctx.strokeStyle = this._withAlpha(accent, strength);
          ctx.beginPath();
          ctx.moveTo(pts[i].x, pts[i].y);
          ctx.lineTo(pts[j].x, pts[j].y);
          ctx.stroke();
        }
      }
    }

    for (const p of pts) {
      ctx.fillStyle = this._withAlpha(accent, 0.45 + this.smoothBass * 0.25);
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  _withAlpha(hex, alpha) {
    const clean = (hex || "#ffffff").replace("#", "");
    if (clean.length !== 6) return `rgba(255, 255, 255, ${alpha})`;
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
  }
}