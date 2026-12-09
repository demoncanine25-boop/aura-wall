class LyricsRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas ? canvas.getContext("2d") : null;
    this.time = 0;
    this.pauseAlpha = 1;
    this.smoothBass = 0;
    this.lastCueText = "";
    this.cueAppearTime = 0;
    this._ambientStars = Array.from({ length: 28 }, (_, i) => ({
      nx: ((i * 37) % 100) / 100,
      ny: ((i * 61) % 100) / 100,
      phase: i * 0.77,
      size: 1.2 + (i % 3) * 0.65,
    }));
  }

  render(state, dt, width, height) {
    if (!this.ctx || !width || !height) return;
    const ctx = this.ctx;
    this.time += dt;

    const cfg = state.config || {};
    const audio = state.audio || {};
    const media = state.media || {};
    const style = (cfg.lyric_style || "constellation").toLowerCase();
    const accent = cfg.accent_color || "#ffffff";

    this.smoothBass += ((Number(audio.bass) || 0) - this.smoothBass) * Math.min(1, dt * 14);

    const shouldShow = Boolean(media.playing || cfg.demo_mode);
    const targetAlpha = shouldShow ? 1 : 0;
    const fadeSpeed = shouldShow ? 8.0 : 1.2;
    this.pauseAlpha += (targetAlpha - this.pauseAlpha) * Math.min(1, dt * fadeSpeed);

    ctx.clearRect(0, 0, width, height);

    const cue = media.cue;
    if (!cue || !cue.text || this.pauseAlpha <= 0.01) {
      return;
    }

    if (cue.text !== this.lastCueText) {
      this.lastCueText = cue.text;
      this.cueAppearTime = this.time;
    }

    const currentTime = Number(media.time) || 0;
    const words = Array.isArray(cue.words) && cue.words.length > 0 ? cue.words : null;
    const nextCue = media.nextCue || media.upcomingCue || null;

    ctx.save();
    ctx.globalAlpha = this.pauseAlpha;

    if (style === "kinetic") {
      this._drawKinetic(ctx, width, height, cue, words, currentTime, accent);
    } else if (style === "minimalist") {
      this._drawMinimalist(ctx, width, height, cue, currentTime, accent);
    } else if (style === "typewriter") {
      this._drawTypewriter(ctx, width, height, cue, currentTime, accent);
    } else if (style === "karaoke") {
      this._drawKaraoke(ctx, width, height, cue, currentTime, accent);
    } else if (style === "drift") {
      this._drawDrift(ctx, width, height, cue, currentTime, accent);
    } else if (style === "spotlight") {
      this._drawSpotlight(ctx, width, height, cue, words, currentTime, accent);
    } else if (style === "split") {
      this._drawSplit(ctx, width, height, cue, words, currentTime, accent);
    } else if (style === "pulse_wave") {
      this._drawPulseWave(ctx, width, height, cue, words, currentTime, accent);
    } else if (style === "outline") {
      this._drawOutline(ctx, width, height, cue, currentTime, accent);
    } else if (style === "blur_focus") {
      this._drawBlurFocus(ctx, width, height, cue, words, currentTime, accent);
    } else if (style === "teleprompter") {
      this._drawTeleprompter(ctx, width, height, cue, nextCue, currentTime, accent);
    } else if (style === "glitch") {
      this._drawGlitch(ctx, width, height, cue, currentTime, accent);
    } else if (style === "orbit_text") {
      this._drawOrbitText(ctx, width, height, cue, words, currentTime, accent);
    } else {
      this._drawConstellation(ctx, width, height, cue, words, currentTime, accent);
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

  _isWordActive(word, currentTime) {
    if (!word) return false;
    return currentTime >= (word.start ?? 0) - 0.05 && currentTime <= (word.end ?? 9999) + 0.15;
  }

  _isWordPassed(word, currentTime) {
    if (!word) return false;
    return currentTime > (word.end ?? 9999) + 0.15;
  }

  _getCueProgress(cue, currentTime) {
    const start = Number(cue.start) || 0;
    const end = Number(cue.end) || start + 3;
    return Math.max(0, Math.min(1, (currentTime - start) / Math.max(0.2, end - start)));
  }

  _drawConstellation(ctx, w, h, cue, words, currentTime, accent) {
    const centerY = h * 0.78;
    const fontSize = Math.max(22, Math.min(42, Math.round(w * 0.026)));
    ctx.font = `600 ${fontSize}px "Segoe UI", sans-serif`;
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";

    const tokens = words
      ? words.map((item) => item.text)
      : cue.text.split(/\s+/).filter(Boolean);

    const spaceW = ctx.measureText(" ").width;
    const wordWidths = tokens.map((tok) => ctx.measureText(tok).width);
    const totalW =
      wordWidths.reduce((sum, bw) => sum + bw, 0) + Math.max(0, tokens.length - 1) * spaceW;

    let cursorX = (w - totalW) * 0.5;
    const wordStars = [];

    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i];
      const bw = wordWidths[i];
      const wordObj = words ? words[i] : null;
      const active = wordObj ? this._isWordActive(wordObj, currentTime) : false;
      const passed = wordObj ? this._isWordPassed(wordObj, currentTime) : false;

      const wy = centerY + Math.sin(this.time * 1.8 + i * 0.85) * 4;
      const starX = cursorX + bw * 0.5 + Math.cos(this.time * 1.2 + i) * 3;
      const starY = wy - fontSize * 0.78 + Math.sin(this.time * 1.6 + i * 1.3) * 5;

      wordStars.push({ x: starX, y: starY, active, passed });

      ctx.save();
      if (active) {
        ctx.fillStyle = "#ffffff";
        ctx.shadowColor = accent;
        ctx.shadowBlur = 16;
        ctx.globalAlpha = 1;
      } else if (passed) {
        ctx.fillStyle = accent;
        ctx.shadowBlur = 0;
        ctx.globalAlpha = 0.82;
      } else {
        ctx.fillStyle = "#d6dde8";
        ctx.shadowBlur = 0;
        ctx.globalAlpha = 0.45;
      }

      ctx.fillText(tok, cursorX, wy);
      ctx.restore();

      cursorX += bw + spaceW;
    }

    const screenStars = this._ambientStars.map((s, idx) => ({
      x: s.nx * w + Math.cos(this.time * 0.45 + s.phase) * 18,
      y: s.ny * h * 0.88 + Math.sin(this.time * 0.55 + s.phase) * 14,
      size: s.size,
      twinkle: 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(this.time * 2.5 + s.phase)),
      idx,
    }));

    ctx.save();
    ctx.lineCap = "round";

    if (wordStars.length > 1) {
      for (let i = 0; i < wordStars.length - 1; i++) {
        const a = wordStars[i];
        const b = wordStars[i + 1];
        const linked = a.active || b.active || (a.passed && b.passed);

        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.strokeStyle = linked ? accent : this._withAlpha(accent, 0.25);
        ctx.globalAlpha = a.active || b.active ? 0.75 : linked ? 0.42 : 0.18;
        ctx.lineWidth = a.active || b.active ? 1.8 + this.smoothBass * 1.4 : 1.1;
        ctx.stroke();
      }
    }

    const activeNodes = wordStars.filter((ws) => ws.active || ws.passed);
    const focalNode =
      wordStars.find((ws) => ws.active) || activeNodes[activeNodes.length - 1] || null;

    if (focalNode) {
      const maxSpanDist = Math.hypot(w, h) * 0.26;
      for (const st of screenStars) {
        const dist = Math.hypot(st.x - focalNode.x, st.y - focalNode.y);
        if (dist < maxSpanDist) {
          const strength = 1 - dist / maxSpanDist;
          ctx.beginPath();
          ctx.moveTo(focalNode.x, focalNode.y);
          ctx.lineTo(st.x, st.y);
          ctx.strokeStyle = accent;
          ctx.globalAlpha = strength * 0.36;
          ctx.lineWidth = 1.1;
          ctx.stroke();
        }
      }
    }

    for (const st of screenStars) {
      ctx.globalAlpha = Math.min(0.85, st.twinkle * 0.65);
      ctx.fillStyle = st.twinkle > 0.78 ? "#ffffff" : accent;
      ctx.beginPath();
      ctx.arc(st.x, st.y, st.size, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const ws of wordStars) {
      ctx.globalAlpha = ws.active ? 1 : ws.passed ? 0.8 : 0.42;
      ctx.fillStyle = ws.active ? "#ffffff" : accent;
      ctx.beginPath();
      ctx.arc(ws.x, ws.y, ws.active ? 3.5 + this.smoothBass * 1.5 : 2.1, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  _drawKinetic(ctx, w, h, cue, words, currentTime, accent) {
    const centerY = h * 0.78;
    const fontSize = Math.max(24, Math.min(46, Math.round(w * 0.029)));
    ctx.font = `700 ${fontSize}px "Segoe UI", sans-serif`;
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.shadowBlur = 0;

    const tokens = words
      ? words.map((item) => item.text)
      : cue.text.split(/\s+/).filter(Boolean);

    const spaceW = ctx.measureText(" ").width * 1.15;
    const wordWidths = tokens.map((tok) => ctx.measureText(tok).width);
    const totalW =
      wordWidths.reduce((sum, bw) => sum + bw, 0) + Math.max(0, tokens.length - 1) * spaceW;

    let cursorX = (w - totalW) * 0.5;
    const bassLift = this.smoothBass * 5;

    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i];
      const bw = wordWidths[i];
      const wordObj = words ? words[i] : null;
      const active = wordObj ? this._isWordActive(wordObj, currentTime) : false;

      let pop = 0;
      if (wordObj && active) {
        const dur = Math.max(0.15, (wordObj.end || currentTime + 0.5) - (wordObj.start || currentTime));
        const progress = Math.max(0, Math.min(1, (currentTime - (wordObj.start || 0)) / dur));
        pop = Math.sin(progress * Math.PI);
      }

      const bounceY = -pop * 9 - (active ? bassLift : bassLift * 0.25);
      const scale = 1 + pop * 0.13 + (active ? this.smoothBass * 0.03 : 0);

      ctx.save();
      const pivotX = cursorX + bw * 0.5;
      const pivotY = centerY + bounceY;
      ctx.translate(pivotX, pivotY);
      ctx.scale(scale, scale);

      if (active) {
        ctx.fillStyle = "#ffffff";
        ctx.globalAlpha = 1;
      } else {
        ctx.fillStyle = accent;
        ctx.globalAlpha = 0.48;
      }

      ctx.fillText(tok, -bw * 0.5, 0);
      ctx.restore();

      cursorX += bw + spaceW;
    }
  }

  _drawMinimalist(ctx, w, h, cue, currentTime, accent) {
    const centerY = h * 0.78;
    const fontSize = Math.max(20, Math.min(36, Math.round(w * 0.023)));

    ctx.save();
    ctx.font = `400 ${fontSize}px "Segoe UI", sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#f2f5f9";
    ctx.shadowColor = "rgba(0, 0, 0, 0.75)";
    ctx.shadowBlur = 12;
    ctx.globalAlpha = 0.92;
    ctx.fillText(cue.text, w * 0.5, centerY);

    const ratio = this._getCueProgress(cue, currentTime);
    const barW = Math.min(260, Math.max(120, ctx.measureText(cue.text).width * 0.55));
    const barY = centerY + fontSize * 0.85;

    ctx.shadowBlur = 0;
    ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
    ctx.fillRect(w * 0.5 - barW * 0.5, barY, barW, 2);

    ctx.fillStyle = accent;
    ctx.fillRect(w * 0.5 - barW * 0.5, barY, barW * ratio, 2);
    ctx.restore();
  }

  _drawTypewriter(ctx, w, h, cue, currentTime, accent) {
    const centerY = h * 0.78;
    const fontSize = Math.max(22, Math.min(40, Math.round(w * 0.025)));
    const fullText = cue.text;
    const progress = this._getCueProgress(cue, currentTime);

    const revealRatio = Math.min(1, progress / 0.75);
    const charCount = Math.max(1, Math.min(fullText.length, Math.ceil(fullText.length * revealRatio)));
    const visibleText = fullText.slice(0, charCount);

    ctx.save();
    ctx.font = `600 ${fontSize}px "Segoe UI", sans-serif`;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";

    const fullW = ctx.measureText(fullText).width;
    const visW = ctx.measureText(visibleText).width;
    const startX = (w - fullW) * 0.5;

    ctx.fillStyle = "#ffffff";
    ctx.shadowColor = accent;
    ctx.shadowBlur = 14;
    ctx.fillText(visibleText, startX, centerY);

    const blink = 0.5 + 0.5 * Math.sin(this.time * 9.0);
    ctx.fillStyle = accent;
    ctx.globalAlpha = Math.max(0.2, blink);
    ctx.fillRect(startX + visW + 4, centerY - fontSize * 0.42, Math.max(3, fontSize * 0.12), fontSize * 0.84);

    ctx.restore();
  }

  _drawKaraoke(ctx, w, h, cue, currentTime, accent) {
    const centerY = h * 0.78;
    const fontSize = Math.max(24, Math.min(42, Math.round(w * 0.027)));
    const text = cue.text;
    const ratio = this._getCueProgress(cue, currentTime);

    ctx.save();
    ctx.font = `700 ${fontSize}px "Segoe UI", sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    const totalW = ctx.measureText(text).width;
    const leftX = (w - totalW) * 0.5;
    const sweepW = totalW * ratio;

    ctx.fillStyle = "rgba(220, 228, 242, 0.35)";
    ctx.fillText(text, w * 0.5, centerY);

    ctx.save();
    ctx.beginPath();
    ctx.rect(leftX, centerY - fontSize, sweepW, fontSize * 2);
    ctx.clip();

    ctx.fillStyle = "#ffffff";
    ctx.shadowColor = accent;
    ctx.shadowBlur = 18 + this.smoothBass * 12;
    ctx.fillText(text, w * 0.5, centerY);
    ctx.restore();

    if (ratio > 0.01 && ratio < 0.99) {
      const headX = leftX + sweepW;
      ctx.fillStyle = accent;
      ctx.shadowColor = accent;
      ctx.shadowBlur = 14;
      ctx.fillRect(headX - 1.5, centerY - fontSize * 0.52, 3, fontSize * 1.04);
    }

    ctx.restore();
  }

  _drawDrift(ctx, w, h, cue, currentTime, accent) {
    const ratio = this._getCueProgress(cue, currentTime);
    const fontSize = Math.max(22, Math.min(40, Math.round(w * 0.025)));

    const floatY = h * 0.81 - ratio * (h * 0.05) + Math.sin(this.time * 1.8) * 5;
    const floatX = w * 0.5 + Math.cos(this.time * 1.2) * 14;
    const edgeFade = Math.min(1, Math.sin(ratio * Math.PI) * 1.6 + 0.25);

    ctx.save();
    ctx.font = `500 ${fontSize}px "Segoe UI", sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.globalAlpha = Math.min(1, edgeFade);
    ctx.fillStyle = this._withAlpha(accent, 0.28);
    ctx.shadowColor = accent;
    ctx.shadowBlur = 20 + this.smoothBass * 16;
    ctx.fillText(cue.text, floatX, floatY);

    ctx.shadowBlur = 8;
    ctx.fillStyle = "#f5f8ff";
    ctx.fillText(cue.text, floatX, floatY);
    ctx.restore();
  }

  _drawSpotlight(ctx, w, h, cue, words, currentTime, accent) {
    const centerY = h * 0.78;
    const fontSize = Math.max(22, Math.min(42, Math.round(w * 0.026)));
    ctx.font = `600 ${fontSize}px "Segoe UI", sans-serif`;
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";

    const tokens = words
      ? words.map((item) => item.text)
      : cue.text.split(/\s+/).filter(Boolean);

    const spaceW = ctx.measureText(" ").width;
    const wordWidths = tokens.map((tok) => ctx.measureText(tok).width);
    const totalW =
      wordWidths.reduce((sum, bw) => sum + bw, 0) + Math.max(0, tokens.length - 1) * spaceW;

    let cursorX = (w - totalW) * 0.5;
    let spotX = w * 0.5;

    if (words) {
      const activeIdx = words.findIndex((wordObj) => this._isWordActive(wordObj, currentTime));
      if (activeIdx >= 0) {
        let acc = (w - totalW) * 0.5;
        for (let i = 0; i < activeIdx; i++) acc += wordWidths[i] + spaceW;
        spotX = acc + wordWidths[activeIdx] * 0.5;
      } else {
        const ratio = this._getCueProgress(cue, currentTime);
        spotX = (w - totalW) * 0.5 + totalW * ratio;
      }
    } else {
      const ratio = this._getCueProgress(cue, currentTime);
      spotX = (w - totalW) * 0.5 + totalW * ratio;
    }

    const spotR = Math.max(70, fontSize * (2.6 + this.smoothBass * 0.6));
    const grad = ctx.createRadialGradient(spotX, centerY, 4, spotX, centerY, spotR);
    grad.addColorStop(0, this._withAlpha(accent, 0.34 + this.smoothBass * 0.14));
    grad.addColorStop(0.6, this._withAlpha(accent, 0.1));
    grad.addColorStop(1, this._withAlpha(accent, 0));

    ctx.save();
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(spotX, centerY, spotR, 0, Math.PI * 2);
    ctx.fill();

    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i];
      const bw = wordWidths[i];
      const wordObj = words ? words[i] : null;
      const active = wordObj ? this._isWordActive(wordObj, currentTime) : false;
      const dist = Math.abs(cursorX + bw * 0.5 - spotX);
      const near = Math.max(0, 1 - dist / Math.max(90, totalW * 0.35));

      ctx.save();
      if (active || near > 0.65) {
        ctx.fillStyle = "#ffffff";
        ctx.shadowColor = accent;
        ctx.shadowBlur = 16;
        ctx.globalAlpha = 1;
      } else {
        ctx.fillStyle = "#dce3ef";
        ctx.shadowBlur = 0;
        ctx.globalAlpha = 0.25 + near * 0.45;
      }
      ctx.fillText(tok, cursorX, centerY);
      ctx.restore();

      cursorX += bw + spaceW;
    }
    ctx.restore();
  }

  _drawSplit(ctx, w, h, cue, words, currentTime, accent) {
    const fontSize = Math.max(22, Math.min(40, Math.round(w * 0.025)));
    ctx.font = `600 ${fontSize}px "Segoe UI", sans-serif`;
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";

    const tokens = words
      ? words.map((item) => item.text)
      : cue.text.split(/\s+/).filter(Boolean);

    const mid = Math.ceil(tokens.length * 0.5);
    const lines = [
      { items: tokens.slice(0, mid), startIdx: 0, y: h * 0.74 },
      { items: tokens.slice(mid), startIdx: mid, y: h * 0.81 },
    ].filter((ln) => ln.items.length > 0);

    const spaceW = ctx.measureText(" ").width;

    for (const line of lines) {
      const widths = line.items.map((tok) => ctx.measureText(tok).width);
      const lineW =
        widths.reduce((sum, bw) => sum + bw, 0) + Math.max(0, line.items.length - 1) * spaceW;
      let cursorX = (w - lineW) * 0.5;

      for (let j = 0; j < line.items.length; j++) {
        const globalIdx = line.startIdx + j;
        const tok = line.items[j];
        const bw = widths[j];
        const wordObj = words ? words[globalIdx] : null;
        const active = wordObj ? this._isWordActive(wordObj, currentTime) : false;

        ctx.save();
        if (active) {
          ctx.fillStyle = "#ffffff";
          ctx.shadowColor = accent;
          ctx.shadowBlur = 16;
          ctx.globalAlpha = 1;
        } else {
          ctx.fillStyle = accent;
          ctx.shadowBlur = 0;
          ctx.globalAlpha = 0.52;
        }
        ctx.fillText(tok, cursorX, line.y);
        ctx.restore();

        cursorX += bw + spaceW;
      }
    }
  }

  _drawPulseWave(ctx, w, h, cue, words, currentTime, accent) {
    const centerY = h * 0.78;
    const fontSize = Math.max(22, Math.min(42, Math.round(w * 0.026)));
    ctx.font = `700 ${fontSize}px "Segoe UI", sans-serif`;
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";

    const tokens = words
      ? words.map((item) => item.text)
      : cue.text.split(/\s+/).filter(Boolean);

    const spaceW = ctx.measureText(" ").width;
    const wordWidths = tokens.map((tok) => ctx.measureText(tok).width);
    const totalW =
      wordWidths.reduce((sum, bw) => sum + bw, 0) + Math.max(0, tokens.length - 1) * spaceW;

    let cursorX = (w - totalW) * 0.5;

    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i];
      const bw = wordWidths[i];
      const wordObj = words ? words[i] : null;
      const active = wordObj ? this._isWordActive(wordObj, currentTime) : false;

      const waveAmp = 5 + this.smoothBass * 10;
      const wy = centerY + Math.sin(this.time * 3.4 + i * 0.75) * waveAmp;

      ctx.save();
      if (active) {
        ctx.fillStyle = "#ffffff";
        ctx.shadowColor = accent;
        ctx.shadowBlur = 18;
        ctx.globalAlpha = 1;
      } else {
        ctx.fillStyle = accent;
        ctx.shadowColor = accent;
        ctx.shadowBlur = 6;
        ctx.globalAlpha = 0.56;
      }
      ctx.fillText(tok, cursorX, wy);
      ctx.restore();

      cursorX += bw + spaceW;
    }
  }

  _drawOutline(ctx, w, h, cue, currentTime, accent) {
    const centerY = h * 0.78;
    const fontSize = Math.max(24, Math.min(44, Math.round(w * 0.028)));
    const text = cue.text;
    const ratio = this._getCueProgress(cue, currentTime);

    ctx.save();
    ctx.font = `800 ${fontSize}px "Segoe UI", sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    ctx.lineWidth = 2;
    ctx.strokeStyle = this._withAlpha(accent, 0.85);
    ctx.strokeText(text, w * 0.5, centerY);

    const totalW = ctx.measureText(text).width;
    const leftX = (w - totalW) * 0.5;
    ctx.save();
    ctx.beginPath();
    ctx.rect(leftX, centerY - fontSize, totalW * ratio, fontSize * 2);
    ctx.clip();

    ctx.fillStyle = "#ffffff";
    ctx.shadowColor = accent;
    ctx.shadowBlur = 14 + this.smoothBass * 10;
    ctx.fillText(text, w * 0.5, centerY);
    ctx.restore();

    ctx.restore();
  }

  _drawBlurFocus(ctx, w, h, cue, words, currentTime, accent) {
    const centerY = h * 0.78;
    const fontSize = Math.max(22, Math.min(42, Math.round(w * 0.026)));
    ctx.font = `600 ${fontSize}px "Segoe UI", sans-serif`;
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";

    const tokens = words
      ? words.map((item) => item.text)
      : cue.text.split(/\s+/).filter(Boolean);

    const spaceW = ctx.measureText(" ").width;
    const wordWidths = tokens.map((tok) => ctx.measureText(tok).width);
    const totalW =
      wordWidths.reduce((sum, bw) => sum + bw, 0) + Math.max(0, tokens.length - 1) * spaceW;

    let cursorX = (w - totalW) * 0.5;

    for (let i = 0; i < tokens.length; i++) {
      const tok = tokens[i];
      const bw = wordWidths[i];
      const wordObj = words ? words[i] : null;
      const active = wordObj ? this._isWordActive(wordObj, currentTime) : false;

      ctx.save();
      if (active) {
        ctx.fillStyle = "#ffffff";
        ctx.shadowColor = accent;
        ctx.shadowBlur = 18;
        ctx.globalAlpha = 1;
      } else {
        ctx.fillStyle = this._withAlpha(accent, 0.65);
        ctx.shadowBlur = 0;
        ctx.globalAlpha = 0.28;
      }

      ctx.fillText(tok, cursorX, centerY);
      ctx.restore();

      cursorX += bw + spaceW;
    }
  }

  _drawTeleprompter(ctx, w, h, cue, nextCue, currentTime, accent) {
    const mainY = h * 0.78;
    const nextY = h * 0.725;
    const mainSize = Math.max(22, Math.min(40, Math.round(w * 0.025)));
    const nextSize = Math.max(15, Math.min(24, Math.round(w * 0.016)));
    const ratio = this._getCueProgress(cue, currentTime);

    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    if (nextCue && nextCue.text) {
      ctx.font = `500 ${nextSize}px "Segoe UI", sans-serif`;
      ctx.fillStyle = this._withAlpha(accent, 0.55);
      ctx.globalAlpha = 0.42;
      ctx.fillText(nextCue.text, w * 0.5, nextY);
    }

    ctx.font = `700 ${mainSize}px "Segoe UI", sans-serif`;
    ctx.fillStyle = "#ffffff";
    ctx.shadowColor = accent;
    ctx.shadowBlur = 14 + this.smoothBass * 10;
    ctx.globalAlpha = 0.96;
    ctx.fillText(cue.text, w * 0.5, mainY);

    const barW = Math.min(220, Math.max(100, ctx.measureText(cue.text).width * 0.45));
    const barY = mainY + mainSize * 0.85;
    ctx.shadowBlur = 0;
    ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
    ctx.fillRect(w * 0.5 - barW * 0.5, barY, barW, 2);
    ctx.fillStyle = accent;
    ctx.fillRect(w * 0.5 - barW * 0.5, barY, barW * ratio, 2);

    ctx.restore();
  }

  _drawGlitch(ctx, w, h, cue, currentTime, accent) {
    const centerY = h * 0.78;
    const fontSize = Math.max(24, Math.min(42, Math.round(w * 0.027)));
    const text = cue.text;
    const glitchMag = this.smoothBass > 0.42 ? (this.smoothBass - 0.42) * 14 : 0;

    ctx.save();
    ctx.font = `800 ${fontSize}px "Segoe UI", sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    if (glitchMag > 0.4) {
      const jitterX = Math.sin(this.time * 47) * glitchMag;
      ctx.fillStyle = this._withAlpha(accent, 0.65);
      ctx.fillText(text, w * 0.5 + jitterX, centerY - 2);

      ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
      ctx.fillText(text, w * 0.5 - jitterX, centerY + 2);
    }

    ctx.fillStyle = "#ffffff";
    ctx.shadowColor = accent;
    ctx.shadowBlur = 12;
    ctx.fillText(text, w * 0.5, centerY);

    ctx.restore();
  }

  _drawOrbitText(ctx, w, h, cue, words, currentTime, accent) {
    const baseY = h * 0.78;
    const fontSize = Math.max(20, Math.min(36, Math.round(w * 0.023)));
    ctx.font = `600 ${fontSize}px "Segoe UI", sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";

    const tokens = words
      ? words.map((item) => item.text)
      : cue.text.split(/\s+/).filter(Boolean);

    const arcSpan = Math.min(w * 0.62, Math.max(180, tokens.length * 64));
    const startX = (w - arcSpan) * 0.5;
    const arcLift = 18 + this.smoothBass * 10;

    for (let i = 0; i < tokens.length; i++) {
      const t = tokens.length > 1 ? i / (tokens.length - 1) : 0.5;
      const centered = t * 2 - 1; // -1..1
      const x = startX + t * arcSpan;
      const archY = -Math.cos(centered * Math.PI * 0.5) * arcLift;
      const y = baseY + archY;
      const angle = centered * 0.14;

      const wordObj = words ? words[i] : null;
      const active = wordObj ? this._isWordActive(wordObj, currentTime) : false;

      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(angle);
      if (active) {
        ctx.fillStyle = "#ffffff";
        ctx.shadowColor = accent;
        ctx.shadowBlur = 16;
        ctx.globalAlpha = 1;
      } else {
        ctx.fillStyle = accent;
        ctx.shadowBlur = 0;
        ctx.globalAlpha = 0.65;
      }
      ctx.fillText(tokens[i], 0, 0);
      ctx.restore();
    }
  }
}