(function () {
  const canvases = [
    document.getElementById("bgCanvas"),
    document.getElementById("vizCanvas"),
    document.getElementById("lyricsCanvas"),
    document.getElementById("lightningCanvas"),
  ];

  const titleEl = document.getElementById("trackTitle");
  const artistEl = document.getElementById("trackArtist");

  const bg = new BackgroundRenderer(canvases[0]);
  const viz = new VisualizerRenderer(canvases[1]);
  const lyrics = new LyricsRenderer(canvases[2]);
  const lightning = new LightningRenderer(canvases[3]);

  let width = Math.max(1, window.innerWidth || screen.width || 1280);
  let height = Math.max(1, window.innerHeight || screen.height || 720);

  function resizeAll() {
    width = Math.max(1, window.innerWidth || screen.width || 1280);
    height = Math.max(1, window.innerHeight || screen.height || 720);
    const dpr = window.devicePixelRatio || 1;
    for (const c of canvases) {
      if (!c) continue;
      c.width = Math.floor(width * dpr);
      c.height = Math.floor(height * dpr);
      const ctx = c.getContext("2d");
      if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
  }

  window.addEventListener("resize", resizeAll);
  resizeAll();

  const state = {
    config: {
      lyric_style: "constellation",
      visualizer_style: "radial",
      edge_lightning: true,
      lightning_style: "neon",
      accent_color: "#ffffff",
      demo_mode: false,
    },
    audio: {
      spectrum: new Array(48).fill(0),
      bass: 0,
      energy: 0,
    },
    media: {
      playing: false,
      title: "",
      artist: "",
      time: 0,
      cue: null,
    },
    lastPushAt: 0,
  };

  const demoCue = {
    start: 0,
    end: 9999,
    text: "You might let dreams take flight tonight",
    words: [
      { text: "You", start: 0.0, end: 1.5 },
      { text: "might", start: 1.5, end: 3.0 },
      { text: "let", start: 3.0, end: 4.5 },
      { text: "dreams", start: 4.5, end: 6.5 },
      { text: "take", start: 6.5, end: 8.0 },
      { text: "flight", start: 8.0, end: 9.8 },
      { text: "tonight", start: 9.8, end: 12.0 },
    ],
  };

  window.updateAuraState = function (payload) {
    try {
      if (!payload) return;
      if (payload.config) Object.assign(state.config, payload.config);
      if (payload.audio) Object.assign(state.audio, payload.audio);
      if (payload.media) Object.assign(state.media, payload.media);
      state.lastPushAt = performance.now();
    } catch (_) {
      // Ignore malformed payloads so animation continues smoothly
    }
  };

  let lastFrame = performance.now();
  let demoClock = 0;

  function loop(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - lastFrame) / 1000));
    lastFrame = now;

    if (!width || !height) {
      resizeAll();
    }

    if (state.media.playing) {
      state.media.time += dt;
    }

    const activeState = {
      config: { ...state.config },
      audio: { ...state.audio, spectrum: [...(state.audio.spectrum || [])] },
      media: { ...state.media },
    };

    if (state.config.demo_mode) {
      demoClock = (demoClock + dt) % 12.0;
      const beat = Math.pow(0.5 + 0.5 * Math.sin(demoClock * Math.PI * 2.2), 3);
      activeState.audio.bass = beat;
      activeState.audio.energy = 0.35 + beat * 0.45;
      activeState.audio.spectrum = Array.from({ length: 48 }, (_, i) => {
        const wave = Math.sin(demoClock * 4 + i * 0.28) * 0.5 + 0.5;
        return Math.min(1, wave * (0.3 + beat * 0.7));
      });
      activeState.media.cue = demoCue;
      activeState.media.time = demoClock;
      activeState.media.title = "Preview Mode";
      activeState.media.artist = "AuraWall";
    } else if (!activeState.media.playing && !activeState.media.cue && now - state.lastPushAt > 1500) {
      demoClock = (demoClock + dt) % 12.0;
      activeState.audio.spectrum = Array.from({ length: 48 }, (_, i) =>
        0.12 + 0.08 * Math.sin(demoClock * 2.5 + i * 0.25)
      );
    }

    if (titleEl) titleEl.textContent = activeState.media.title || "";
    if (artistEl) artistEl.textContent = activeState.media.artist || "";

    bg.render(activeState, dt, width, height);
    viz.render(activeState, dt, width, height);
    lyrics.render(activeState, dt, width, height);
    lightning.render(activeState, dt, width, height);

    requestAnimationFrame(loop);
  }

  requestAnimationFrame(loop);
})();