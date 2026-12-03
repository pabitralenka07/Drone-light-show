(() => {
  "use strict";

  // ---------------------------------------------------------------------------
  // DOM & Canvas Setup
  // ---------------------------------------------------------------------------
  const canvas = document.getElementById("scene");
  const ctx = canvas.getContext("2d", { alpha: false });

  const welcomeEl = document.getElementById("welcome");
  const welcomeNameInput = document.getElementById("welcome-name");
  const choosePhotoBtn = document.getElementById("choose-photo-btn");
  const fileInput = document.getElementById("file-input");

  const controlsEl = document.getElementById("controls");
  const btnPhoto = document.getElementById("btn-photo");
  const btnName = document.getElementById("btn-name");
  const btnReplay = document.getElementById("btn-replay");
  const btnSave = document.getElementById("btn-save");
  const btnSound = document.getElementById("btn-sound");
  const iconSoundOn = document.getElementById("icon-sound-on");
  const iconSoundOff = document.getElementById("icon-sound-off");

  // ---------------------------------------------------------------------------
  // Math & Utility Helpers
  // ---------------------------------------------------------------------------
  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  const lerp = (a, b, t) => a + (b - a) * t;
  const smoothstep = (x) => {
    const t = clamp(x, 0, 1);
    return t * t * (3 - 2 * t);
  };
  const smootherstep = (x) => {
    const t = clamp(x, 0, 1);
    return t * t * t * (t * (t * 6 - 15) + 10);
  };

  function percentile(arr, p) {
    if (!arr.length) return 0;
    const sorted = Float32Array.from(arr).sort();
    const idx = clamp(Math.floor(p * (sorted.length - 1)), 0, sorted.length - 1);
    return sorted[idx];
  }

  function rgbDist(r1, g1, b1, r2, g2, b2) {
    const dr = r1 - r2;
    const dg = g1 - g2;
    const db = b1 - b2;
    return Math.sqrt(dr * dr + dg * dg + db * db);
  }

  function rgbToHueSat(r, g, b) {
    const rn = r / 255;
    const gn = g / 255;
    const bn = b / 255;
    const max = Math.max(rn, gn, bn);
    const min = Math.min(rn, gn, bn);
    const d = max - min;
    const sat = max === 0 ? 0 : d / max;
    let hue = 0;
    if (d > 0) {
      if (max === rn) hue = ((gn - bn) / d + (gn < bn ? 6 : 0)) * 60;
      else if (max === gn) hue = ((bn - rn) / d + 2) * 60;
      else hue = ((rn - gn) / d + 4) * 60;
    }
    return { hue, sat };
  }

  // ---------------------------------------------------------------------------
  // State
  // ---------------------------------------------------------------------------
  let W = 0;
  let H = 0;
  let dpr = 1;
  let horizon = 0;

  let skylineCanvas = document.createElement("canvas");
  let skylineCtx = skylineCanvas.getContext("2d");

  let currentImage = null;
  let showName = "";
  let drones = [];
  let portraitBox = null; // { left, top, width, height, faceCX, faceBottomY }

  const LOOP_DURATION = 27;
  let showTime = 0;
  let blinkClock = 0;
  let lastFrameMs = performance.now();
  let hideControlsTimer = null;

  // Fireworks state
  let rockets = [];
  let sparks = [];
  let flashes = [];
  let nextRocketTimer = 0.6;

  // ---------------------------------------------------------------------------
  // Single-Stroke Drone Font (4x6 units, y down)
  // ---------------------------------------------------------------------------
  const O_ = [[1, 0], [3, 0], [4, 1], [4, 5], [3, 6], [1, 6], [0, 5], [0, 1], [1, 0]];
  const P_ = [[0, 6], [0, 0], [3, 0], [4, 1], [4, 2], [3, 3], [0, 3]];
  const GLYPHS = {
    A: [[[0, 6], [2, 0], [4, 6]], [[0.7, 4], [3.3, 4]]],
    B: [P_, [[3, 3], [4, 4], [4, 5], [3, 6], [0, 6]]],
    C: [[[4, 1], [3, 0], [1, 0], [0, 1], [0, 5], [1, 6], [3, 6], [4, 5]]],
    D: [[[0, 0], [0, 6], [2.5, 6], [4, 4.5], [4, 1.5], [2.5, 0], [0, 0]]],
    E: [[[4, 0], [0, 0], [0, 6], [4, 6]], [[0, 3], [3, 3]]],
    F: [[[4, 0], [0, 0], [0, 6]], [[0, 3], [3, 3]]],
    G: [[[4, 1], [3, 0], [1, 0], [0, 1], [0, 5], [1, 6], [3, 6], [4, 5], [4, 3.5], [2.5, 3.5]]],
    H: [[[0, 0], [0, 6]], [[4, 0], [4, 6]], [[0, 3], [4, 3]]],
    I: [[[1, 0], [3, 0]], [[2, 0], [2, 6]], [[1, 6], [3, 6]]],
    J: [[[4, 0], [4, 5], [3, 6], [1, 6], [0, 5]]],
    K: [[[0, 0], [0, 6]], [[4, 0], [0, 3.5]], [[1.3, 2.6], [4, 6]]],
    L: [[[0, 0], [0, 6], [4, 6]]],
    M: [[[0, 6], [0, 0], [2, 3], [4, 0], [4, 6]]],
    N: [[[0, 6], [0, 0], [4, 6], [4, 0]]],
    O: [O_],
    P: [P_],
    Q: [O_, [[2.5, 4.5], [4, 6]]],
    R: [P_, [[2, 3], [4, 6]]],
    S: [[[4, 1], [3, 0], [1, 0], [0, 1], [0, 2], [1, 3], [3, 3], [4, 4], [4, 5], [3, 6], [1, 6], [0, 5]]],
    T: [[[0, 0], [4, 0]], [[2, 0], [2, 6]]],
    U: [[[0, 0], [0, 5], [1, 6], [3, 6], [4, 5], [4, 0]]],
    V: [[[0, 0], [2, 6], [4, 0]]],
    W: [[[0, 0], [1, 6], [2, 3], [3, 6], [4, 0]]],
    X: [[[0, 0], [4, 6]], [[4, 0], [0, 6]]],
    Y: [[[0, 0], [2, 3], [4, 0]], [[2, 3], [2, 6]]],
    Z: [[[0, 0], [4, 0], [0, 6], [4, 6]]],
    "0": [O_],
    "1": [[[1, 1], [2, 0], [2, 6]], [[1, 6], [3, 6]]],
    "2": [[[0, 1], [1, 0], [3, 0], [4, 1], [4, 2], [0, 6], [4, 6]]],
    "3": [[[0, 1], [1, 0], [3, 0], [4, 1], [4, 2], [3, 3], [1.5, 3]], [[3, 3], [4, 4], [4, 5], [3, 6], [1, 6], [0, 5]]],
    "4": [[[3, 6], [3, 0], [0, 4], [4, 4]]],
    "5": [[[4, 0], [0, 0], [0, 3], [3, 3], [4, 4], [4, 5], [3, 6], [0, 6]]],
    "6": [[[4, 0.5], [3, 0], [1, 0], [0, 1], [0, 5], [1, 6], [3, 6], [4, 5], [4, 4], [3, 3], [0, 3]]],
    "7": [[[0, 0], [4, 0], [1.5, 6]]],
    "8": [[[1, 3], [0, 2], [0, 1], [1, 0], [3, 0], [4, 1], [4, 2], [3, 3], [1, 3], [0, 4], [0, 5], [1, 6], [3, 6], [4, 5], [4, 4], [3, 3]]],
    "9": [[[4, 3], [1, 3], [0, 2], [0, 1], [1, 0], [3, 0], [4, 1], [4, 5], [3, 6], [1, 6]]],
    "-": [[[1, 3], [3, 3]]],
    "!": [[[2, 0], [2, 4.2]], [[2, 6], [2, 6]]],
    ".": [[[2, 6], [2, 6]]],
    "♥": [[[2, 6], [0, 3], [0, 1], [1, 0], [2, 1], [3, 0], [4, 1], [4, 3], [2, 6]]],
  };

  // ---------------------------------------------------------------------------
  // Web Audio API Firecracker Synthesizer
  // ---------------------------------------------------------------------------
  const sound = (() => {
    let ac = null;
    let master = null;
    let noiseBuffer = null;
    let enabled = localStorage.getItem("droneShowSound") === "on";
    let unlocked = false;

    function initAudio() {
      if (ac) return;
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      ac = new AudioCtx();
      const comp = ac.createDynamicsCompressor();
      comp.threshold.value = -16;
      comp.ratio.value = 6;
      master = ac.createGain();
      master.gain.value = 0.7;
      comp.connect(master);
      master.connect(ac.destination);

      // 2-second white-noise buffer
      const len = ac.sampleRate * 2;
      noiseBuffer = ac.createBuffer(1, len, ac.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
    }

    function unlock() {
      if (!enabled) return;
      initAudio();
      if (ac && ac.state === "suspended") {
        ac.resume().catch(() => {});
      }
      unlocked = true;
    }

    function setEnabled(val) {
      enabled = !!val;
      localStorage.setItem("droneShowSound", enabled ? "on" : "off");
      if (enabled) unlock();
      updateSoundIcon();
    }

    function isEnabled() {
      return enabled;
    }

    function panNode(xNorm) {
      if (ac.createStereoPanner) {
        const p = ac.createStereoPanner();
        p.pan.value = clamp(xNorm * 2 - 1, -0.95, 0.95);
        return p;
      }
      return null;
    }

    function connectWithPan(node, xNorm) {
      const p = panNode(xNorm);
      if (p) {
        node.connect(p);
        p.connect(master.context ? master : ac.destination);
        // Connect into compressor (input of chain)
        p.disconnect();
        // We actually want: node -> pan -> comp -> master -> dest
        // Let's keep a reference to comp by connecting to master's input:
      }
    }

    // Rebuild clean chain helper
    let compNode = null;
    function ensureChain() {
      initAudio();
      if (!ac) return false;
      if (ac.state === "suspended") ac.resume().catch(() => {});
      if (!compNode) {
        compNode = ac.createDynamicsCompressor();
        compNode.threshold.value = -16;
        compNode.ratio.value = 6;
        master = ac.createGain();
        master.gain.value = 0.7;
        compNode.connect(master);
        master.connect(ac.destination);
      }
      return true;
    }

    function route(src, xNorm) {
      if (ac.createStereoPanner) {
        const p = ac.createStereoPanner();
        p.pan.value = clamp(xNorm * 2 - 1, -0.95, 0.95);
        src.connect(p);
        p.connect(compNode);
      } else {
        src.connect(compNode);
      }
    }

    function playLaunch(xNorm, flightDur) {
      if (!enabled || !unlocked || !ensureChain()) return;
      const now = ac.currentTime;

      // 55% get a sine whistle sliding from 700-1000 Hz to 1800-2700 Hz
      if (Math.random() < 0.55) {
        const osc = ac.createOscillator();
        const g = ac.createGain();
        osc.type = "sine";
        const f0 = 700 + Math.random() * 300;
        const f1 = 1800 + Math.random() * 900;
        osc.frequency.setValueAtTime(f0, now);
        osc.frequency.exponentialRampToValueAtTime(f1, now + flightDur);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.035, now + 0.08);
        g.gain.exponentialRampToValueAtTime(0.0008, now + flightDur);
        osc.connect(g);
        route(g, xNorm);
        osc.start(now);
        osc.stop(now + flightDur + 0.02);
      }

      // Band-pass noise hiss 2.5 -> 5 kHz (gain 0.05)
      const noise = ac.createBufferSource();
      noise.buffer = noiseBuffer;
      noise.loop = true;
      const bp = ac.createBiquadFilter();
      bp.type = "bandpass";
      bp.Q.value = 2.2;
      bp.frequency.setValueAtTime(2500, now);
      bp.frequency.exponentialRampToValueAtTime(5000, now + flightDur);
      const ng = ac.createGain();
      ng.gain.setValueAtTime(0.001, now);
      ng.gain.linearRampToValueAtTime(0.05, now + 0.05);
      ng.gain.exponentialRampToValueAtTime(0.001, now + flightDur);
      noise.connect(bp);
      bp.connect(ng);
      route(ng, xNorm);
      noise.start(now, Math.random() * 1.0);
      noise.stop(now + flightDur + 0.02);
    }

    function playBurst(xNorm, yNorm, isWillow) {
      if (!enabled || !unlocked || !ensureChain()) return;
      // Farther = later and quieter (use distance from lower-centre)
      const dist = clamp(Math.hypot(xNorm - 0.5, 1 - yNorm), 0.1, 1.2);
      const delay = lerp(0.04, 0.22, clamp(dist / 1.1, 0, 1));
      const vol = lerp(1.0, 0.48, clamp(dist / 1.1, 0, 1));
      const t0 = ac.currentTime + delay;

      // Sine thump 95 -> 38 Hz over 0.45 s
      const thump = ac.createOscillator();
      const tg = ac.createGain();
      thump.type = "sine";
      thump.frequency.setValueAtTime(95, t0);
      thump.frequency.exponentialRampToValueAtTime(38, t0 + 0.45);
      tg.gain.setValueAtTime(0.45 * vol, t0);
      tg.gain.exponentialRampToValueAtTime(0.001, t0 + 0.45);
      thump.connect(tg);
      route(tg, xNorm);
      thump.start(t0);
      thump.stop(t0 + 0.47);

      // Low-pass noise rumble 1200 -> 160 Hz over 1.2-2.0 s
      const rumbleDur = 1.2 + Math.random() * 0.8;
      const rumble = ac.createBufferSource();
      rumble.buffer = noiseBuffer;
      const lp = ac.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(1200, t0);
      lp.frequency.exponentialRampToValueAtTime(160, t0 + rumbleDur);
      const rg = ac.createGain();
      rg.gain.setValueAtTime(0.4 * vol, t0);
      rg.gain.exponentialRampToValueAtTime(0.001, t0 + rumbleDur);
      rumble.connect(lp);
      lp.connect(rg);
      route(rg, xNorm);
      rumble.start(t0, Math.random() * 0.5);
      rumble.stop(t0 + rumbleDur + 0.02);

      // 0.12 s high-pass noise crack
      const crack = ac.createBufferSource();
      crack.buffer = noiseBuffer;
      const hp = ac.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = 1800;
      const cg = ac.createGain();
      cg.gain.setValueAtTime(0.5 * vol, t0);
      cg.gain.exponentialRampToValueAtTime(0.001, t0 + 0.12);
      crack.connect(hp);
      hp.connect(cg);
      route(cg, xNorm);
      crack.start(t0, Math.random() * 1.2);
      crack.stop(t0 + 0.14);

      // Crackle pops: willows and 35% of others
      if (isWillow || Math.random() < 0.35) {
        const count = 26 + Math.floor(Math.random() * 31);
        const startOffset = isWillow ? 1.4 : 0.8;
        for (let i = 0; i < count; i++) {
          const pt = t0 + startOffset + Math.random() * 1.1;
          const dur = 0.012 + Math.random() * 0.02;
          const pop = ac.createBufferSource();
          pop.buffer = noiseBuffer;
          const php = ac.createBiquadFilter();
          php.type = "highpass";
          php.frequency.value = 2600 + Math.random() * 2000;
          const pg = ac.createGain();
          pg.gain.setValueAtTime((0.12 + Math.random() * 0.16) * vol, pt);
          pg.gain.exponentialRampToValueAtTime(0.001, pt + dur);
          pop.connect(php);
          php.connect(pg);
          route(pg, clamp(xNorm + (Math.random() - 0.5) * 0.16, 0, 1));
          pop.start(pt, Math.random() * 1.5);
          pop.stop(pt + dur + 0.01);
        }
      }
    }

    return { setEnabled, isEnabled, unlock, playLaunch, playBurst };
  })();

  function updateSoundIcon() {
    const on = sound.isEnabled();
    iconSoundOn.classList.toggle("hidden", !on);
    iconSoundOff.classList.toggle("hidden", on);
    btnSound.setAttribute("aria-pressed", on ? "true" : "false");
  }

  // ---------------------------------------------------------------------------
  // 1. THE SCENE: Skyline Offscreen Pre-render
  // ---------------------------------------------------------------------------
  function buildSkyline() {
    horizon = H * 0.965;
    skylineCanvas.width = Math.max(1, Math.round(W * dpr));
    skylineCanvas.height = Math.max(1, Math.round(H * dpr));
    const sctx = skylineCtx;
    sctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    sctx.clearRect(0, 0, W, H);

    // Faint city glow behind buildings: 80% H to horizon
    const glow = sctx.createLinearGradient(0, H * 0.8, 0, horizon);
    glow.addColorStop(0, "rgba(70,35,90,0)");
    glow.addColorStop(1, "rgba(90,45,80,0.45)");
    sctx.fillStyle = glow;
    sctx.fillRect(0, H * 0.8, W, horizon - H * 0.8);

    // Deterministic-ish seeded random for consistent skyline across frames
    let seed = 1337;
    const rand = () => {
      seed = (seed * 16807) % 2147483647;
      return (seed - 1) / 2147483646;
    };

    const widthScale = clamp(W / 1100, 0.45, 1);
    const maxHF = W > H ? 0.1 : 0.07;

    let x = 0;
    while (x < W) {
      const bw = (18 + rand() * 55) * widthScale;
      const r = rand();
      const bh = H * (0.03 + r * r * maxHF);
      const bx = x;
      const by = horizon - bh;

      sctx.fillStyle = "#030306";
      sctx.fillRect(bx, by, bw + 1, bh + 2);

      // 12% get a 2px antenna of height 2.5% H
      if (rand() < 0.12) {
        const ah = H * 0.025;
        sctx.fillRect(bx + bw * 0.5 - 1, by - ah, 2, ah);
      }

      // Windows on a 6x7 px grid, 6% lit as 2x2 px dots
      for (let wy = by + 5; wy < horizon - 4; wy += 7) {
        for (let wx = bx + 4; wx < bx + bw - 4; wx += 6) {
          if (rand() < 0.06) {
            const g = Math.floor(190 + rand() * 50);
            const a = 0.25 + rand() * 0.35;
            sctx.fillStyle = `rgba(255,${g},120,${a.toFixed(2)})`;
            sctx.fillRect(wx, wy, 2, 2);
          }
        }
      }

      x += bw;
    }

    // Solid black below the base
    sctx.fillStyle = "#000000";
    sctx.fillRect(0, horizon, W, H - horizon + 2);
  }

  // ---------------------------------------------------------------------------
  // 2. READING ANY PHOTO (Background removal, Face finding, Exposure, Bust)
  // ---------------------------------------------------------------------------
  function drawImageToWidth(img, targetW, cropRect) {
    const sx = cropRect ? cropRect.x : 0;
    const sy = cropRect ? cropRect.y : 0;
    const sw = cropRect ? cropRect.w : img.naturalWidth || img.width;
    const sh = cropRect ? cropRect.h : img.naturalHeight || img.height;
    const aw = targetW;
    const ah = Math.max(40, Math.round((sh * aw) / sw));
    const c = document.createElement("canvas");
    c.width = aw;
    c.height = ah;
    const cctx = c.getContext("2d");
    cctx.drawImage(img, sx, sy, sw, sh, 0, 0, aw, ah);
    const imgData = cctx.getImageData(0, 0, aw, ah);
    return { aw, ah, data: imgData.data };
  }

  function removeBackground(data, aw, ah, oval) {
    const total = aw * ah;
    // Sample TOP 3 rows and outer 3 columns of upper 62%
    const samples = [];
    const maxY = Math.floor(ah * 0.62);
    for (let y = 0; y < ah; y++) {
      for (let x = 0; x < aw; x++) {
        const isTop = y < 3;
        const isSide = y < maxY && (x < 3 || x >= aw - 3);
        if (!isTop && !isSide) continue;
        const i = (y * aw + x) * 4;
        if (data[i + 3] < 128) continue;
        samples.push([data[i], data[i + 1], data[i + 2]]);
      }
    }

    const mask = new Uint8Array(total); // 1 = subject, 0 = background
    for (let i = 0; i < total; i++) {
      mask[i] = data[i * 4 + 3] >= 128 ? 1 : 0;
    }

    if (samples.length < 12) {
      return { mask, ratio: 1, ok: false };
    }

    // K-means (k=4, 10 iterations)
    const k = 4;
    const centroids = [];
    for (let c = 0; c < k; c++) {
      const s = samples[Math.floor((c / k) * samples.length)];
      centroids.push([s[0], s[1], s[2]]);
    }

    const assign = new Uint8Array(samples.length);
    for (let iter = 0; iter < 10; iter++) {
      const sums = Array.from({ length: k }, () => [0, 0, 0, 0]);
      for (let sIdx = 0; sIdx < samples.length; sIdx++) {
        const s = samples[sIdx];
        let bestC = 0;
        let bestD = Infinity;
        for (let c = 0; c < k; c++) {
          const d = rgbDist(s[0], s[1], s[2], centroids[c][0], centroids[c][1], centroids[c][2]);
          if (d < bestD) {
            bestD = d;
            bestC = c;
          }
        }
        assign[sIdx] = bestC;
        sums[bestC][0] += s[0];
        sums[bestC][1] += s[1];
        sums[bestC][2] += s[2];
        sums[bestC][3] += 1;
      }
      for (let c = 0; c < k; c++) {
        if (sums[c][3] > 0) {
          centroids[c][0] = sums[c][0] / sums[c][3];
          centroids[c][1] = sums[c][1] / sums[c][3];
          centroids[c][2] = sums[c][2] / sums[c][3];
        }
      }
    }

    // Drop clusters with under 10% of samples
    const counts = [0, 0, 0, 0];
    for (let i = 0; i < samples.length; i++) counts[assign[i]]++;
    let active = centroids.filter((_, idx) => counts[idx] >= samples.length * 0.1);
    if (!active.length) {
      let maxIdx = 0;
      for (let c = 1; c < k; c++) if (counts[c] > counts[maxIdx]) maxIdx = c;
      active = [centroids[maxIdx]];
    }

    // Sample bgDist for spread (85th percentile)
    const sampleDists = new Float32Array(samples.length);
    for (let i = 0; i < samples.length; i++) {
      const s = samples[i];
      let best = Infinity;
      for (let c = 0; c < active.length; c++) {
        const d = rgbDist(s[0], s[1], s[2], active[c][0], active[c][1], active[c][2]);
        if (d < best) best = d;
      }
      sampleDists[i] = best;
    }
    const spread = percentile(sampleDists, 0.85);
    const tol = clamp(spread * 1.6 + 16, 24, 72);

    // Flood-fill from all four borders through pixels with bgDist < tol, avoiding protected oval
    const visited = new Uint8Array(total);
    const queue = new Int32Array(total);
    let qHead = 0;
    let qTail = 0;

    const inOval = (x, y) => {
      const dx = (x - oval.cx) / oval.rx;
      const dy = (y - oval.cy) / oval.ry;
      return dx * dx + dy * dy <= 1;
    };

    const isBgPixel = (idx) => {
      const p = idx * 4;
      if (data[p + 3] < 128) return true;
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      let best = Infinity;
      for (let c = 0; c < active.length; c++) {
        const d = rgbDist(r, g, b, active[c][0], active[c][1], active[c][2]);
        if (d < best) best = d;
      }
      return best < tol;
    };

    const tryPush = (x, y) => {
      if (x < 0 || x >= aw || y < 0 || y >= ah) return;
      const idx = y * aw + x;
      if (visited[idx] || inOval(x, y)) return;
      if (isBgPixel(idx)) {
        visited[idx] = 1;
        mask[idx] = 0;
        queue[qTail++] = idx;
      }
    };

    for (let x = 0; x < aw; x++) {
      tryPush(x, 0);
      tryPush(x, ah - 1);
    }
    for (let y = 0; y < ah; y++) {
      tryPush(0, y);
      tryPush(aw - 1, y);
    }

    while (qHead < qTail) {
      const idx = queue[qHead++];
      const x = idx % aw;
      const y = (idx - x) / aw;
      tryPush(x + 1, y);
      tryPush(x - 1, y);
      tryPush(x, y + 1);
      tryPush(x, y - 1);
    }

    // Keep only the largest connected piece of mask === 1
    const compVisited = new Uint8Array(total);
    const compQueue = new Int32Array(total);
    let bestComp = null;
    let bestSize = 0;

    for (let i = 0; i < total; i++) {
      if (mask[i] === 0 || compVisited[i]) continue;
      let h = 0;
      let t = 0;
      compQueue[t++] = i;
      compVisited[i] = 1;
      while (h < t) {
        const cur = compQueue[h++];
        const cx = cur % aw;
        const cy = (cur - cx) / aw;
        if (cx + 1 < aw && mask[cur + 1] && !compVisited[cur + 1]) {
          compVisited[cur + 1] = 1;
          compQueue[t++] = cur + 1;
        }
        if (cx - 1 >= 0 && mask[cur - 1] && !compVisited[cur - 1]) {
          compVisited[cur - 1] = 1;
          compQueue[t++] = cur - 1;
        }
        if (cy + 1 < ah && mask[cur + aw] && !compVisited[cur + aw]) {
          compVisited[cur + aw] = 1;
          compQueue[t++] = cur + aw;
        }
        if (cy - 1 >= 0 && mask[cur - aw] && !compVisited[cur - aw]) {
          compVisited[cur - aw] = 1;
          compQueue[t++] = cur - aw;
        }
      }
      if (t > bestSize) {
        bestSize = t;
        bestComp = compQueue.slice(0, t);
      }
    }

    mask.fill(0);
    if (bestComp) {
      for (let i = 0; i < bestComp.length; i++) mask[bestComp[i]] = 1;
    }

    const ratio = bestSize / total;
    const ok = ratio >= 0.05 && ratio <= 0.92;
    return { mask, ratio, ok };
  }

  function findFace(data, aw, ah, subjectMask) {
    const total = aw * ah;
    let subjMinY = ah;
    let subjMaxY = 0;
    let chromaSum = 0;
    let subjCount = 0;

    for (let y = 0; y < ah; y++) {
      for (let x = 0; x < aw; x++) {
        const idx = y * aw + x;
        if (!subjectMask[idx]) continue;
        if (y < subjMinY) subjMinY = y;
        if (y > subjMaxY) subjMaxY = y;
        const p = idx * 4;
        const r = data[p];
        const g = data[p + 1];
        const b = data[p + 2];
        chromaSum += Math.max(r, g, b) - Math.min(r, g, b);
        subjCount++;
      }
    }

    if (subjCount === 0) {
      return { cx: aw * 0.5, top: ah * 0.18, w: aw * 0.34, h: aw * 0.34 * 1.32, rx: aw * 0.18, ry: aw * 0.24 };
    }

    const isBW = chromaSum / subjCount < 16;
    const candidate = new Uint8Array(total);

    if (!isBW) {
      const skinBright = [];
      const skinFlags = new Uint8Array(total);
      for (let i = 0; i < total; i++) {
        if (!subjectMask[i]) continue;
        const p = i * 4;
        const r = data[p];
        const g = data[p + 1];
        const b = data[p + 2];
        const Y = 0.299 * r + 0.587 * g + 0.114 * b;
        const Cb = 128 - 0.1687 * r - 0.3313 * g + 0.5 * b;
        const Cr = 128 + 0.5 * r - 0.4187 * g - 0.0813 * b;
        if (Y > 30 && Cr > 136 && Cr < 178 && Cb > 80 && Cb < 132 && r > b) {
          skinFlags[i] = 1;
          skinBright.push(Y);
        }
      }
      if (skinBright.length > 20) {
        const thresh = 0.55 * percentile(skinBright, 0.9);
        for (let i = 0; i < total; i++) {
          if (skinFlags[i]) {
            const p = i * 4;
            const Y = 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
            if (Y > thresh) candidate[i] = 1;
          }
        }
      }
    }

    // Fallback for B&W or no skin detected
    let candCount = 0;
    for (let i = 0; i < total; i++) if (candidate[i]) candCount++;
    if (isBW || candCount < 30) {
      candidate.fill(0);
      const upperLimitY = subjMinY + (subjMaxY - subjMinY) * 0.7;
      const upperLum = [];
      for (let y = 0; y <= upperLimitY; y++) {
        for (let x = 0; x < aw; x++) {
          const idx = y * aw + x;
          if (!subjectMask[idx]) continue;
          const p = idx * 4;
          upperLum.push(0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2]);
        }
      }
      const p62 = percentile(upperLum, 0.62);
      for (let y = 0; y <= upperLimitY; y++) {
        for (let x = 0; x < aw; x++) {
          const idx = y * aw + x;
          if (!subjectMask[idx]) continue;
          const p = idx * 4;
          const Y = 0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2];
          if (Y > p62) candidate[idx] = 1;
        }
      }
    }

    // Connected blobs
    const minBlobSize = Math.max(30, Math.round(total * 0.0004));
    const visited = new Uint8Array(total);
    const queue = new Int32Array(total);

    let bestScore = -1;
    let bestPixels = null;
    let bestMinY = 0;
    let bestMaxY = 0;

    for (let i = 0; i < total; i++) {
      if (!candidate[i] || visited[i]) continue;
      let h = 0;
      let t = 0;
      queue[t++] = i;
      visited[i] = 1;

      let minX = aw;
      let maxX = 0;
      let minY = ah;
      let maxY = 0;
      let sumX = 0;
      let sumY = 0;
      let touchesEdge = false;

      while (h < t) {
        const cur = queue[h++];
        const x = cur % aw;
        const y = (cur - x) / aw;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        sumX += x;
        sumY += y;
        if (x === 0 || x === aw - 1 || y === 0 || y === ah - 1) touchesEdge = true;

        if (x + 1 < aw && candidate[cur + 1] && !visited[cur + 1]) {
          visited[cur + 1] = 1;
          queue[t++] = cur + 1;
        }
        if (x - 1 >= 0 && candidate[cur - 1] && !visited[cur - 1]) {
          visited[cur - 1] = 1;
          queue[t++] = cur - 1;
        }
        if (y + 1 < ah && candidate[cur + aw] && !visited[cur + aw]) {
          visited[cur + aw] = 1;
          queue[t++] = cur + aw;
        }
        if (y - 1 >= 0 && candidate[cur - aw] && !visited[cur - aw]) {
          visited[cur - aw] = 1;
          queue[t++] = cur - aw;
        }
      }

      if (t < minBlobSize) continue;
      const bw = maxX - minX + 1;
      const bh = maxY - minY + 1;
      const aspect = bh / bw;
      const fillRatio = t / (bw * bh);
      const shape =
        (aspect >= 0.7 && aspect <= 3 ? 1 : 0.35) *
        (fillRatio > 0.4 ? 1 : fillRatio > 0.25 ? 0.6 : 0.3);
      const edgeMult = touchesEdge ? 0.12 : 1;
      const bigMult = t > total * 0.25 ? 0.1 : 1;
      const cx = sumX / t;
      const cy = sumY / t;
      const centrality = 1 - 0.5 * Math.abs(cx / aw - 0.5) * 2;
      const topCloseness = 1 - 0.5 * clamp((cy - subjMinY) / Math.max(1, subjMaxY - subjMinY), 0, 1);

      const score = Math.sqrt(t) * shape * edgeMult * bigMult * centrality * topCloseness;
      if (score > bestScore) {
        bestScore = score;
        bestPixels = queue.slice(0, t);
        bestMinY = minY;
        bestMaxY = maxY;
      }
    }

    if (!bestPixels) {
      const w = aw * 0.34;
      const h = w * 1.32;
      return { cx: aw * 0.5, top: ah * 0.16, w, h, rx: (w / 2) * 1.06, ry: (h / 2) * 1.06 };
    }

    // Size the face from its TOP 45% of rows
    const topCutoffY = bestMinY + Math.max(1, Math.floor((bestMaxY - bestMinY + 1) * 0.45));
    const rowMinX = new Int32Array(topCutoffY - bestMinY + 1).fill(aw);
    const rowMaxX = new Int32Array(topCutoffY - bestMinY + 1).fill(-1);
    let topCount = 0;
    let topSumX = 0;

    for (let i = 0; i < bestPixels.length; i++) {
      const cur = bestPixels[i];
      const x = cur % aw;
      const y = (cur - x) / aw;
      if (y <= topCutoffY) {
        const rIdx = y - bestMinY;
        if (x < rowMinX[rIdx]) rowMinX[rIdx] = x;
        if (x > rowMaxX[rIdx]) rowMaxX[rIdx] = x;
        topSumX += x;
        topCount++;
      }
    }

    const rowWidths = [];
    for (let r = 0; r < rowMinX.length; r++) {
      if (rowMaxX[r] >= rowMinX[r]) {
        rowWidths.push(rowMaxX[r] - rowMinX[r] + 1);
      }
    }

    const faceW = Math.max(16, percentile(rowWidths, 0.7));
    const faceH = 1.32 * faceW;
    const faceCX = topCount > 0 ? topSumX / topCount : aw * 0.5;
    const faceTop = bestMinY - 0.08 * faceW;

    return {
      cx: faceCX,
      top: faceTop,
      w: faceW,
      h: faceH,
      rx: (faceW / 2) * 1.06,
      ry: (faceH / 2) * 1.06,
    };
  }

  function makeFallbackBustOval(aw, ah, face) {
    const mask = new Uint8Array(aw * ah);
    const cx = face.cx;
    const cy = face.top + face.h * 1.15;
    const rx = Math.max(face.w * 1.45, aw * 0.34);
    const ry = Math.max(face.h * 1.45, ah * 0.48);
    for (let y = 0; y < ah; y++) {
      for (let x = 0; x < aw; x++) {
        const dx = (x - cx) / rx;
        const dy = (y - cy) / ry;
        if (dx * dx + dy * dy <= 1) {
          mask[y * aw + x] = 1;
        }
      }
    }
    return mask;
  }

  function analyzePhoto(img) {
    let { aw, ah, data } = drawImageToWidth(img, 360, null);

    const runPass = () => {
      const pass1 = removeBackground(data, aw, ah, {
        cx: aw * 0.5,
        cy: ah * 0.42,
        rx: aw * 0.13,
        ry: ah * 0.18,
      });

      let subjForFace = pass1.mask;
      if (!pass1.ok) {
        subjForFace = new Uint8Array(aw * ah);
        for (let i = 0; i < aw * ah; i++) {
          subjForFace[i] = data[i * 4 + 3] >= 128 ? 1 : 0;
        }
      }

      const face = findFace(data, aw, ah, subjForFace);

      // Final background removal pass with 1.2x face oval
      const pass2 = removeBackground(data, aw, ah, {
        cx: face.cx,
        cy: face.top + face.h * 0.5,
        rx: face.rx * 1.2,
        ry: face.ry * 1.2,
      });

      const finalMask = pass2.ok ? pass2.mask : makeFallbackBustOval(aw, ah, face);
      return { face, mask: finalMask };
    };

    let res = runPass();

    // c) Small person crop & redo (a) and (b) once
    if (res.face.h < 0.24 * ah && res.face.w < 0.26 * aw) {
      const natW = img.naturalWidth || img.width;
      const natH = img.naturalHeight || img.height;
      const toNat = natW / aw;

      const cw = Math.min(natW, res.face.w * 3.6 * toNat);
      const ch = Math.min(natH, res.face.h * 3.3 * toNat);
      const cx = clamp(res.face.cx * toNat - cw / 2, 0, Math.max(0, natW - cw));
      const cy = clamp((res.face.top - res.face.h * 0.75) * toNat, 0, Math.max(0, natH - ch));

      const cropped = drawImageToWidth(img, 360, { x: cx, y: cy, w: cw, h: ch });
      aw = cropped.aw;
      ah = cropped.ah;
      data = cropped.data;
      res = runPass();
    }

    const { face, mask } = res;
    const total = aw * ah;
    const faceCY = face.top + face.h * 0.5;
    const inFaceOval = (x, y) => {
      const dx = (x - face.cx) / face.rx;
      const dy = (y - faceCY) / face.ry;
      return dx * dx + dy * dy <= 1;
    };

    // d) Exposure normalization inside subject
    const lumArr = [];
    for (let i = 0; i < total; i++) {
      if (!mask[i]) continue;
      const p = i * 4;
      lumArr.push((0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2]) / 255);
    }
    const p2 = percentile(lumArr, 0.02);
    const p985 = percentile(lumArr, 0.985);
    const span = Math.max(0.02, p985 - p2);

    const faceLumStretched = [];
    for (let y = 0; y < ah; y++) {
      for (let x = 0; x < aw; x++) {
        const idx = y * aw + x;
        if (!mask[idx] || !inFaceOval(x, y)) continue;
        const p = idx * 4;
        const l0 = (0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2]) / 255;
        faceLumStretched.push(clamp((l0 - p2) / span, 0, 1));
      }
    }
    const faceP60 = clamp(percentile(faceLumStretched, 0.6), 0.05, 0.95);
    const gamma = Math.log(0.66) / Math.log(faceP60);

    const normRGB = new Float32Array(total * 3);
    const normL = new Float32Array(total);
    for (let i = 0; i < total; i++) {
      const p = i * 4;
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      const oldL = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      if (!mask[i]) {
        normL[i] = oldL;
        continue;
      }
      const stretched = clamp((oldL - p2) / span, 0, 1);
      const newL = Math.pow(stretched, gamma);
      normL[i] = newL;
      const q = i * 3;
      if (oldL > 0.002) {
        const sc = newL / oldL;
        normRGB[q] = clamp(r * sc, 0, 255);
        normRGB[q + 1] = clamp(g * sc, 0, 255);
        normRGB[q + 2] = clamp(b * sc, 0, 255);
      } else {
        normRGB[q] = newL * 255;
        normRGB[q + 1] = newL * 255;
        normRGB[q + 2] = newL * 255;
      }
    }

    // e) Skin map from centre half of face oval
    let frSum = 0;
    let fgSum = 0;
    let fbSum = 0;
    let flSum = 0;
    let fCnt = 0;
    for (let y = 0; y < ah; y++) {
      for (let x = 0; x < aw; x++) {
        const idx = y * aw + x;
        if (!mask[idx]) continue;
        const dx = (x - face.cx) / (face.rx * 0.5);
        const dy = (y - faceCY) / (face.ry * 0.5);
        if (dx * dx + dy * dy <= 1) {
          const q = idx * 3;
          frSum += normRGB[q];
          fgSum += normRGB[q + 1];
          fbSum += normRGB[q + 2];
          flSum += normL[idx];
          fCnt++;
        }
      }
    }
    const faceAvgR = fCnt ? frSum / fCnt : 200;
    const faceAvgG = fCnt ? fgSum / fCnt : 165;
    const faceAvgB = fCnt ? fbSum / fCnt : 145;
    const faceAvgL = fCnt ? flSum / fCnt : 0.6;
    const FACE_L = Math.max(0.3, faceAvgL);

    const skinMask = new Uint8Array(total);
    for (let i = 0; i < total; i++) {
      if (!mask[i]) continue;
      const q = i * 3;
      const d = rgbDist(normRGB[q], normRGB[q + 1], normRGB[q + 2], faceAvgR, faceAvgG, faceAvgB);
      if (d < 62 && normL[i] > 0.6 * faceAvgL) {
        skinMask[i] = 1;
      }
    }

    // f) Bust shape: gentle curve with rounded shoulders
    const bustMask = new Uint8Array(total);
    let skinArea = 0;
    for (let y = 0; y < ah; y++) {
      for (let x = 0; x < aw; x++) {
        const idx = y * aw + x;
        if (!mask[idx]) continue;
        const dx = (x - face.cx) / (aw * 0.5);
        const yMax = ah * 0.985 - ah * 0.06 * dx * dx;
        if (y < yMax) {
          bustMask[idx] = 1;
          if (skinMask[idx] || inFaceOval(x, y)) skinArea++;
        }
      }
    }

    return {
      aw,
      ah,
      face,
      faceCY,
      inFaceOval,
      normRGB,
      normL,
      skinMask,
      bustMask,
      skinArea,
      FACE_L,
      faceAvgColor: [faceAvgR, faceAvgG, faceAvgB],
    };
  }

  // ---------------------------------------------------------------------------
  // 3 & 4. LAYOUT + DRONE GENERATION
  // ---------------------------------------------------------------------------
  function buildIntegralImage(arr, w, h) {
    const int = new Float64Array((w + 1) * (h + 1));
    for (let y = 1; y <= h; y++) {
      let rowSum = 0;
      for (let x = 1; x <= w; x++) {
        rowSum += arr[(y - 1) * w + (x - 1)];
        int[y * (w + 1) + x] = int[(y - 1) * (w + 1) + x] + rowSum;
      }
    }
    return int;
  }

  function queryBoxMean(int, w, h, cx, cy, half) {
    const x0 = clamp(Math.floor(cx - half), 0, w - 1);
    const y0 = clamp(Math.floor(cy - half), 0, h - 1);
    const x1 = clamp(Math.floor(cx + half), 0, w - 1);
    const y1 = clamp(Math.floor(cy + half), 0, h - 1);
    const stride = w + 1;
    const sum =
      int[(y1 + 1) * stride + (x1 + 1)] -
      int[y0 * stride + (x1 + 1)] -
      int[(y1 + 1) * stride + x0] +
      int[y0 * stride + x0];
    const area = (x1 - x0 + 1) * (y1 - y0 + 1);
    return sum / Math.max(1, area);
  }

  function droneColorFromRGB(r, g, b, L, isLine) {
    let cr = r * 1.35 + 30;
    let cg = g * 1.35 + 20;
    let cb = b * 1.35 + 25;
    const mean = (cr + cg + cb) / 3;
    cr = Math.max(0, mean + (cr - mean) * 1.45);
    cg = Math.max(0, mean + (cg - mean) * 1.45);
    cb = Math.max(0, mean + (cb - mean) * 1.45);
    const maxC = Math.max(1, cr, cg, cb);
    const s = 255 / maxC;
    cr *= s;
    cg *= s;
    cb *= s;

    if (isLine) {
      cr = Math.min(255, cr * 0.62 + 255 * 0.3);
      cg = Math.min(255, cg * 0.62 + 255 * 0.3);
      cb = Math.min(255, cb * 0.62 + 255 * 0.3);
    } else {
      const v = Math.min(1, 0.5 + 0.7 * Math.pow(Math.max(0.01, L), 0.9));
      cr *= v;
      cg *= v;
      cb *= v;
    }
    return [Math.round(cr), Math.round(cg), Math.round(cb)];
  }

  function makeDroneVisualStrings(rgb) {
    const [r, g, b] = rgb;
    const ir = Math.round(lerp(r, 255, 0.7));
    const ig = Math.round(lerp(g, 255, 0.7));
    const ib = Math.round(lerp(b, 255, 0.7));
    return {
      outerColor: `rgb(${r},${g},${b})`,
      innerColor: `rgb(${ir},${ig},${ib})`,
    };
  }

  function buildNameDrones(name, top, portraitH, textH, gap, sp) {
    if (!name || !textH) return [];
    const clean = name.toUpperCase().slice(0, 24);
    const unit0 = textH / 6;
    const charW = 4;
    const charGap = 1.6;
    const totalUnits = clean.length * charW + Math.max(0, clean.length - 1) * charGap;
    const maxW = W * 0.82;
    const unit = totalUnits * unit0 > maxW ? maxW / totalUnits : unit0;
    const totalPxW = totalUnits * unit;
    const startX = (W - totalPxW) / 2;
    const startY = top + portraitH + gap + (textH - 6 * unit) * 0.5;

    const stepUnits = 0.78;
    const minDistPx = 0.7 * stepUnits * unit;
    const minDistSq = minDistPx * minDistPx;
    const pts = [];

    for (let i = 0; i < clean.length; i++) {
      const ch = clean[i];
      const ox = startX + i * (charW + charGap) * unit;
      const strokes = GLYPHS[ch];
      if (!strokes) continue;

      for (let s = 0; s < strokes.length; s++) {
        const poly = strokes[s];
        for (let p = 0; p < poly.length - 1; p++) {
          const [x0, y0] = poly[p];
          const [x1, y1] = poly[p + 1];
          const lenU = Math.hypot(x1 - x0, y1 - y0);
          const steps = Math.max(1, Math.round(lenU / stepUnits));
          for (let k = 0; k <= steps; k++) {
            const t = steps === 0 ? 0 : k / steps;
            const px = ox + lerp(x0, x1, t) * unit;
            const py = startY + lerp(y0, y1, t) * unit;

            let tooClose = false;
            for (let j = pts.length - 1; j >= 0; j--) {
              const dx = pts[j].tx - px;
              const dy = pts[j].ty - py;
              if (dx * dx + dy * dy < minDistSq) {
                tooClose = true;
                break;
              }
            }
            if (!tooClose) {
              const rgb = [255, 196, 140];
              const vis = makeDroneVisualStrings(rgb);
              pts.push({
                tx: px,
                ty: py,
                photoY: 0,
                baseAlpha: 1,
                r: Math.max(1.4, sp * 0.2),
                outerColor: vis.outerColor,
                innerColor: vis.innerColor,
                isName: true,
                isHair: false,
                isEye: false,
                isEyelid: false,
                hairWeight: 0,
                side: 0,
              });
            }
          }
        }
      }
    }
    return pts;
  }

  function generateDronesFromPhoto(photo) {
    const {
      aw,
      ah,
      face,
      faceCY,
      inFaceOval,
      normRGB,
      normL,
      skinMask,
      bustMask,
      skinArea,
      FACE_L,
      faceAvgColor,
    } = photo;

    // 3. LAYOUT
    const textH = showName ? Math.min(H * 0.06, W * 0.1) : 0;
    const gap = showName ? H * 0.02 : 0;
    const room = horizon - H * (W > H ? 0.14 : 0.11);
    const scale = Math.min((W * 0.9) / aw, (room - textH - gap) / ah);
    const portraitW = aw * scale;
    const portraitH = ah * scale;
    const spare = room - portraitH - gap - textH;
    const top = Math.max(H * 0.025, W > H ? spare - H * 0.04 : spare * 0.45);
    const left = (W - portraitW) / 2;

    portraitBox = {
      left,
      top,
      width: portraitW,
      height: portraitH,
      blockHeight: portraitH + gap + textH,
      faceCX: left + face.cx * scale,
      faceBottomY: top + (face.top + face.h) * scale,
    };

    // 4. THE DRONES
    const sp = Math.max(
      5,
      Math.sqrt(
        (Math.max(100, skinArea) * scale * scale) /
          (2400 * 0.62 * clamp(portraitW / 900, 0.6, 1))
      )
    );
    const rad = Math.max(1, Math.round((sp / scale) * 0.4));
    const R = Math.max(1.4, sp * 0.2);

    // Spatial hash for fast min-distance checks in screen px
    const cellSize = sp;
    const grid = new Map();
    const cellKey = (cx, cy) => `${cx},${cy}`;

    function canPlace(sx, sy, minDist) {
      const cx = Math.floor(sx / cellSize);
      const cy = Math.floor(sy / cellSize);
      const minD2 = minDist * minDist;
      const range = Math.ceil(minDist / cellSize);
      for (let dy = -range; dy <= range; dy++) {
        for (let dx = -range; dx <= range; dx++) {
          const list = grid.get(cellKey(cx + dx, cy + dy));
          if (!list) continue;
          for (let i = 0; i < list.length; i++) {
            const p = list[i];
            const ddx = p.tx - sx;
            const ddy = p.ty - sy;
            if (ddx * ddx + ddy * ddy < minD2) return false;
          }
        }
      }
      return true;
    }

    function registerPoint(pt) {
      const cx = Math.floor(pt.tx / cellSize);
      const cy = Math.floor(pt.ty / cellSize);
      const key = cellKey(cx, cy);
      let list = grid.get(key);
      if (!list) {
        list = [];
        grid.set(key, list);
      }
      list.push(pt);
    }

    const intL = buildIntegralImage(normL, aw, ah);

    function samplePatch(px, py) {
      const x0 = clamp(Math.round(px - rad), 0, aw - 1);
      const x1 = clamp(Math.round(px + rad), 0, aw - 1);
      const y0 = clamp(Math.round(py - rad), 0, ah - 1);
      const y1 = clamp(Math.round(py + rad), 0, ah - 1);
      let rSum = 0;
      let gSum = 0;
      let bSum = 0;
      let lSum = 0;
      let cnt = 0;
      let skinCnt = 0;
      let darkCnt = 0;
      let eyeDark = false;
      let eyeWhite = false;

      for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
          const idx = y * aw + x;
          if (!bustMask[idx]) continue;
          const q = idx * 3;
          rSum += normRGB[q];
          gSum += normRGB[q + 1];
          bSum += normRGB[q + 2];
          const L = normL[idx];
          lSum += L;
          cnt++;
          if (skinMask[idx]) skinCnt++;
          if (L < FACE_L * 0.38) darkCnt++;
          if (L < FACE_L * 0.45) eyeDark = true;
          if (L > FACE_L * 0.92) eyeWhite = true;
        }
      }

      if (!cnt) return null;
      return {
        r: rSum / cnt,
        g: gSum / cnt,
        b: bSum / cnt,
        L: lSum / cnt,
        skinFrac: skinCnt / cnt,
        darkFrac: darkCnt / cnt,
        eyeBoth: eyeDark && eyeWhite,
      };
    }

    const eyelidRGB = droneColorFromRGB(
      faceAvgColor[0],
      faceAvgColor[1],
      faceAvgColor[2],
      FACE_L,
      false
    );
    const eyelidVis = makeDroneVisualStrings(eyelidRGB);

    const list = [];

    const addDrone = (px, py, isLine, sampleX, sampleY, minDist) => {
      const sx = left + px * scale;
      const sy = top + py * scale;
      if (!canPlace(sx, sy, minDist)) return;

      const patch = samplePatch(sampleX, sampleY);
      if (!patch) return;

      const onFace = inFaceOval(px, py);
      const inEyeBand =
        onFace &&
        py >= face.top + face.h * 0.12 &&
        py <= face.top + face.h * 0.5;

      // Face clarity check
      if (onFace) {
        const local17 = queryBoxMean(intL, aw, ah, px, py, 8);
        const { hue, sat } = rgbToHueSat(patch.r, patch.g, patch.b);
        const isLips = (hue < 15 || hue > 335) && sat > 0.3;
        const isGap =
          patch.darkFrac > 0.3 ||
          (patch.L < 0.8 * local17 && !isLips) ||
          patch.L < FACE_L * 0.6;

        if (isGap) {
          // Dark eye spots get a hidden eyelid drone that lights up while blinking
          if (inEyeBand && patch.darkFrac > 0.25) {
            const d = {
              tx: sx,
              ty: sy,
              photoY: py,
              baseAlpha: 0.12 + 0.88 * smoothstep((ah * 0.985 - py) / (ah * 0.2)),
              r: R,
              outerColor: eyelidVis.outerColor,
              innerColor: eyelidVis.innerColor,
              isName: false,
              isHair: false,
              isEye: false,
              isEyelid: true,
              hairWeight: 0,
              side: 0,
            };
            list.push(d);
          }
          return;
        }
      }

      const rgb = droneColorFromRGB(patch.r, patch.g, patch.b, patch.L, isLine);
      const vis = makeDroneVisualStrings(rgb);

      const isHair = !onFace && !skinMask[Math.round(py) * aw + Math.round(px)] && patch.L < FACE_L * 0.85;
      let hairWeight = 0;
      if (isHair) {
        const topDist = clamp((py - Math.max(0, face.top - face.h * 0.3)) / Math.max(1, ah * 0.7), 0, 1);
        const ovalDist = Math.hypot((px - face.cx) / face.rx, (py - faceCY) / face.ry) - 1;
        hairWeight = topDist * smoothstep(ovalDist * 2.5);
      }

      const d = {
        tx: sx,
        ty: sy,
        photoY: py,
        baseAlpha: 0.12 + 0.88 * smoothstep((ah * 0.985 - py) / (ah * 0.2)),
        r: R,
        outerColor: vis.outerColor,
        innerColor: vis.innerColor,
        eyelidOuter: eyelidVis.outerColor,
        eyelidInner: eyelidVis.innerColor,
        isName: false,
        isHair,
        isEye: inEyeBand && patch.eyeBoth,
        isEyelid: false,
        hairWeight,
        side: px < face.cx ? -1 : 1,
      };
      registerPoint(d);
      list.push(d);
    };

    // 1) Silhouette: real edge of subject against background (not bust's bottom curve)
    const edgePixels = [];
    for (let y = 1; y < ah - 1; y++) {
      for (let x = 1; x < aw - 1; x++) {
        const idx = y * aw + x;
        if (!bustMask[idx]) continue;
        const dx = (x - face.cx) / (aw * 0.5);
        const yMax = ah * 0.985 - ah * 0.06 * dx * dx;
        if (y >= yMax - 1.8) continue; // skip bust's bottom curve

        const nUp = bustMask[idx - aw];
        const nDn = bustMask[idx + aw];
        const nLt = bustMask[idx - 1];
        const nRt = bustMask[idx + 1];
        if (!nUp || !nDn || !nLt || !nRt) {
          // Compute inward direction
          let ix = (nRt ? 1 : 0) - (nLt ? 1 : 0);
          let iy = (nDn ? 1 : 0) - (nUp ? 1 : 0);
          const il = Math.hypot(ix, iy) || 1;
          ix /= il;
          iy /= il;
          edgePixels.push({ x, y, ix, iy });
        }
      }
    }
    for (let i = 0; i < edgePixels.length; i++) {
      const e = edgePixels[i];
      const sx = clamp(e.x + e.ix * 2.2 * rad, 0, aw - 1);
      const sy = clamp(e.y + e.iy * 2.2 * rad, 0, ah - 1);
      addDrone(e.x, e.y, false, sx, sy, 0.92 * sp);
    }

    // 2) Skin FILL: clean hex grid
    const rowStep = sp * 0.866;
    let rowIdx = 0;
    for (let sy = top; sy < top + portraitH; sy += rowStep) {
      const xOff = rowIdx % 2 === 1 ? sp * 0.5 : 0;
      for (let sx = left + xOff; sx < left + portraitW; sx += sp) {
        const px = (sx - left) / scale;
        const py = (sy - top) / scale;
        const ix = clamp(Math.round(px), 0, aw - 1);
        const iy = clamp(Math.round(py), 0, ah - 1);
        const idx = iy * aw + ix;
        if (!bustMask[idx]) continue;

        const onFace = inFaceOval(px, py);
        if (onFace) {
          addDrone(px, py, false, px, py, 0.62 * sp);
        } else {
          const patch = samplePatch(px, py);
          if (patch && patch.skinFrac > 0.5) {
            addDrone(px, py, false, px, py, 0.62 * sp);
          }
        }
      }
      rowIdx++;
    }

    // 3) Hair and clothes as LINES: gradient of 3x3 blurred copy on non-skin bust pixels
    const blurred = new Float32Array(aw * ah);
    for (let y = 1; y < ah - 1; y++) {
      for (let x = 1; x < aw - 1; x++) {
        const idx = y * aw + x;
        blurred[idx] =
          (normL[idx - aw - 1] +
            normL[idx - aw] +
            normL[idx - aw + 1] +
            normL[idx - 1] +
            normL[idx] +
            normL[idx + 1] +
            normL[idx + aw - 1] +
            normL[idx + aw] +
            normL[idx + aw + 1]) /
          9;
      }
    }

    const gradCandidates = [];
    const gradValues = [];
    for (let y = 2; y < ah - 2; y++) {
      for (let x = 2; x < aw - 2; x++) {
        const idx = y * aw + x;
        if (!bustMask[idx] || skinMask[idx] || inFaceOval(x, y)) continue;
        const gx = blurred[idx + 1] - blurred[idx - 1];
        const gy = blurred[idx + aw] - blurred[idx - aw];
        const g = Math.hypot(gx, gy);
        if (g > 0.005) {
          gradCandidates.push({ x, y, g });
          gradValues.push(g);
        }
      }
    }
    if (gradValues.length) {
      const p62 = percentile(gradValues, 0.62);
      const strong = gradCandidates.filter((c) => c.g >= p62).sort((a, b) => b.g - a.g);
      for (let i = 0; i < strong.length; i++) {
        const c = strong[i];
        addDrone(c.x, c.y, true, c.x, c.y, 0.98 * sp);
      }
    }

    // Add name drones
    const namePts = buildNameDrones(showName, top, portraitH, textH, gap, sp);
    for (let i = 0; i < namePts.length; i++) list.push(namePts[i]);

    // -------------------------------------------------------------------------
    // 5. Assign Launch Spots, Globe Points (band-paired Fibonacci sphere), Stagger
    // -------------------------------------------------------------------------
    const N = list.length;
    if (N === 0) return [];

    // Launch spots behind skyline: sorted left to right by target x, 10 rows
    const byX = list.map((d, i) => ({ x: d.tx, i })).sort((a, b) => a.x - b.x);
    const cols = Math.max(1, Math.ceil(N / 10));
    for (let k = 0; k < N; k++) {
      const d = list[byX[k].i];
      const col = Math.floor(k / 10);
      const row = k % 10;
      d.lx = 0.06 * W + (col / Math.max(1, cols - 1)) * 0.88 * W;
      d.ly = 0.975 * H + row * 0.0016 * H;
      d.stagger = Math.random() * 0.22;
    }

    // Fibonacci sphere points (y from top to bottom)
    const golden = Math.PI * (3 - Math.sqrt(5));
    const spherePts = [];
    for (let i = 0; i < N; i++) {
      const y = N === 1 ? 0 : -1 + (2 * i) / (N - 1); // -1 (top) to +1 (bottom)
      const radAtY = Math.sqrt(Math.max(0, 1 - y * y));
      const theta = golden * i;
      spherePts.push({
        x: Math.cos(theta) * radAtY,
        y,
        z: Math.sin(theta) * radAtY,
      });
    }

    // Band pairing between portrait drones (sorted by y) and sphere points (sorted by y)
    const bands = Math.max(1, Math.round(Math.sqrt(N) / 1.4));
    const dronesByY = list.slice().sort((a, b) => a.ty - b.ty);
    const bandSize = N / bands;
    for (let b = 0; b < bands; b++) {
      const s0 = Math.floor(b * bandSize);
      const s1 = b === bands - 1 ? N : Math.floor((b + 1) * bandSize);
      const dSlice = dronesByY.slice(s0, s1).sort((a, b) => a.tx - b.tx);
      const sSlice = spherePts.slice(s0, s1).sort((a, b) => a.x - b.x);
      for (let k = 0; k < dSlice.length; k++) {
        dSlice[k].gx = sSlice[k].x;
        dSlice[k].gy = sSlice[k].y;
        dSlice[k].gz = sSlice[k].z;
      }
    }

    return list;
  }

  // ---------------------------------------------------------------------------
  // 6. FIREWORKS
  // ---------------------------------------------------------------------------
  const PALETTES = [
    [0, 30],
    [45, 55],
    [120, 160],
    [190, 210],
    [280, 320],
    [330, 350],
  ];

  function pickFireworkTarget() {
    const pad = Math.min(W, H) * 0.1;
    let tx = 0;
    let ty = 0;
    for (let attempt = 0; attempt < 30; attempt++) {
      tx = W * (0.04 + Math.random() * 0.92);
      ty = horizon * (0.08 + Math.random() * 0.72);
      if (!portraitBox) break;
      const inBox =
        tx >= portraitBox.left - pad &&
        tx <= portraitBox.left + portraitBox.width + pad &&
        ty >= portraitBox.top - pad &&
        ty <= portraitBox.top + portraitBox.height + pad;
      if (!inBox) break;
    }
    return { tx, ty };
  }

  function spawnRocket(silent) {
    const { tx, ty } = pickFireworkTarget();
    const dur = 0.9 + Math.random() * 0.6;
    rockets.push({
      sx: tx + (Math.random() - 0.5) * W * 0.06,
      sy: horizon,
      tx,
      ty,
      t: 0,
      dur,
      silent: !!silent,
    });
    if (!silent) {
      sound.playLaunch(tx / Math.max(1, W), dur);
    }
  }

  function createBurst(x, y, silent, targetSparks, targetFlashes) {
    const count = 110 + Math.floor(Math.random() * 81);
    const baseSpeed = Math.min(W, H) * (0.2 + Math.random() * 0.12);
    const isRing = Math.random() < 0.3;
    const isWillow = Math.random() < 0.18;
    const pal = PALETTES[Math.floor(Math.random() * PALETTES.length)];
    const baseHue = pal[0] + Math.random() * (pal[1] - pal[0]);

    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = isRing ? baseSpeed : baseSpeed * (0.25 + Math.random() * 0.85);
      const maxLife = isWillow ? 2.6 + Math.random() * 1.0 : 1.3 + Math.random() * 0.9;
      const drag = isWillow ? 1.6 : 1.1;
      let color;
      if (isWillow) {
        color = "255,200,120";
      } else {
        const h = Math.round(baseHue + (Math.random() - 0.5) * 14);
        color = hslToRgbStr(h, 100, 64);
      }
      targetSparks.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0,
        maxLife,
        drag,
        color,
      });
    }

    targetFlashes.push({
      x,
      y,
      radius: 0.32 * Math.min(W, H),
      life: 0,
      maxLife: 0.6,
      color: isWillow ? "255,200,120" : hslToRgbStr(Math.round(baseHue), 100, 68),
    });

    if (!silent) {
      sound.playBurst(x / Math.max(1, W), y / Math.max(1, H), isWillow);
    }
  }

  function hslToRgbStr(h, s, l) {
    const sn = s / 100;
    const ln = l / 100;
    const c = (1 - Math.abs(2 * ln - 1)) * sn;
    const hp = (((h % 360) + 360) % 360) / 60;
    const x = c * (1 - Math.abs((hp % 2) - 1));
    let r = 0,
      g = 0,
      b = 0;
    if (hp < 1) [r, g, b] = [c, x, 0];
    else if (hp < 2) [r, g, b] = [x, c, 0];
    else if (hp < 3) [r, g, b] = [0, c, x];
    else if (hp < 4) [r, g, b] = [0, x, c];
    else if (hp < 5) [r, g, b] = [x, 0, c];
    else [r, g, b] = [c, 0, x];
    const m = ln - c / 2;
    return `${Math.round((r + m) * 255)},${Math.round((g + m) * 255)},${Math.round((b + m) * 255)}`;
  }

  function stepFireworks(dt, t) {
    nextRocketTimer -= dt;
    if (nextRocketTimer <= 0) {
      const peak = t >= 6 && t <= 20;
      spawnRocket(false);
      if (peak && Math.random() < 0.35) spawnRocket(false);
      nextRocketTimer = peak ? 0.3 + Math.random() * 0.5 : 0.9 + Math.random() * 1.3;
    }

    for (let i = rockets.length - 1; i >= 0; i--) {
      const r = rockets[i];
      r.t += dt;
      if (r.t >= r.dur) {
        createBurst(r.tx, r.ty, r.silent, sparks, flashes);
        rockets.splice(i, 1);
      }
    }

    const grav = H * 0.09;
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.life += dt;
      if (s.life >= s.maxLife) {
        sparks.splice(i, 1);
        continue;
      }
      const damp = Math.exp(-s.drag * dt);
      s.vx *= damp;
      s.vy = s.vy * damp + grav * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
    }

    for (let i = flashes.length - 1; i >= 0; i--) {
      flashes[i].life += dt;
      if (flashes[i].life >= flashes[i].maxLife) flashes.splice(i, 1);
    }
  }

  function drawFireworks(targetCtx, rList, sList, fList) {
    targetCtx.save();
    targetCtx.globalCompositeOperation = "lighter";

    // Radial flashes
    for (let i = 0; i < fList.length; i++) {
      const f = fList[i];
      const a = 0.22 * (1 - f.life / f.maxLife);
      if (a <= 0.002) continue;
      const grad = targetCtx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.radius);
      grad.addColorStop(0, `rgba(${f.color},${a.toFixed(3)})`);
      grad.addColorStop(1, `rgba(${f.color},0)`);
      targetCtx.fillStyle = grad;
      targetCtx.beginPath();
      targetCtx.arc(f.x, f.y, f.radius, 0, Math.PI * 2);
      targetCtx.fill();
    }

    // Rockets
    targetCtx.strokeStyle = "rgba(255,220,180,0.8)";
    targetCtx.lineWidth = 2;
    targetCtx.lineCap = "round";
    for (let i = 0; i < rList.length; i++) {
      const r = rList[i];
      const u1 = clamp(r.t / r.dur, 0, 1);
      const u0 = clamp((r.t - 0.07) / r.dur, 0, 1);
      const e1 = 1 - (1 - u1) * (1 - u1);
      const e0 = 1 - (1 - u0) * (1 - u0);
      targetCtx.beginPath();
      targetCtx.moveTo(lerp(r.sx, r.tx, e0), lerp(r.sy, r.ty, e0));
      targetCtx.lineTo(lerp(r.sx, r.tx, e1), lerp(r.sy, r.ty, e1));
      targetCtx.stroke();
    }

    // Sparks
    targetCtx.lineWidth = 1.8;
    targetCtx.lineCap = "round";
    for (let i = 0; i < sList.length; i++) {
      const s = sList[i];
      const frac = s.life / s.maxLife;
      let a = Math.pow(Math.max(0, 1 - frac), 1.5);
      if (frac > 0.6) {
        a *= 0.6 + 0.4 * Math.sin(40 * s.life);
      }
      if (a <= 0.01) continue;
      targetCtx.strokeStyle = `rgba(${s.color},${a.toFixed(3)})`;
      targetCtx.beginPath();
      targetCtx.moveTo(s.x - s.vx * 0.07, s.y - s.vy * 0.07);
      targetCtx.lineTo(s.x, s.y);
      targetCtx.stroke();
    }

    targetCtx.restore();
  }

  // ---------------------------------------------------------------------------
  // 5. RENDER FRAME (Sky, Fireworks, Drones, Skyline)
  // ---------------------------------------------------------------------------
  function getBlinkAmount(bClock) {
    const mod = bClock % 15.5;
    const times = [1.2, 5.1, 5.45, 9.6, 13.4];
    for (let i = 0; i < times.length; i++) {
      const u = (mod - times[i]) / 0.26;
      if (u >= 0 && u <= 1) {
        return Math.pow(Math.sin(Math.PI * u), 0.7);
      }
    }
    return 0;
  }

  function renderFrame(targetCtx, t, bClock, rList, sList, fList) {
    // Sky
    const sky = targetCtx.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, "#010207");
    sky.addColorStop(1, "#0a0b1a");
    targetCtx.fillStyle = sky;
    targetCtx.fillRect(0, 0, W, H);

    // Fireworks behind drones
    drawFireworks(targetCtx, rList, sList, fList);

    // Drones
    if (drones.length && portraitBox) {
      const globeCX = W * 0.5;
      const globeCY = portraitBox.top + portraitBox.blockHeight * 0.47;
      const globeR = 0.4 * Math.min(W, portraitBox.blockHeight);
      const rot = 2 * Math.PI * (smootherstep((t - 1.5) / 6.5) + smootherstep((t - 19.6) / 6.5));
      const cosR = Math.cos(rot);
      const sinR = Math.sin(rot);

      const breathScale = 1 + 0.007 * Math.sin((2 * Math.PI * t) / 4.8);
      const breathLift = -0.003 * portraitBox.height;
      const blinkAmt = getBlinkAmount(bClock);

      // Compute continuous phase weights
      const holdWeight =
        t >= 4.8 && t <= 22.8
          ? smoothstep((t - 4.8) / 3.5) * (1 - smoothstep((t - 19.3) / 3.5))
          : 0;

      for (let i = 0; i < drones.length; i++) {
        const d = drones[i];
        const stag = d.stagger;

        // Globe projected coordinates
        const rx = d.gx * cosR - d.gz * sinR;
        const rz = d.gx * sinR + d.gz * cosR;
        const persp = 1 / (1.6 - rz * 0.5);
        const gx = globeCX + rx * globeR * persp * 1.25;
        const gy = globeCY + d.gy * globeR * persp * 1.25;
        const gBright = 0.35 + 0.65 * ((rz + 1) * 0.5);

        // Alive portrait target
        let px = d.tx;
        let py = d.ty;
        if (!d.isName && holdWeight > 0) {
          const bx = portraitBox.faceCX + (px - portraitBox.faceCX) * breathScale;
          const by = portraitBox.faceBottomY + (py - portraitBox.faceBottomY) * breathScale + breathLift;
          px = lerp(px, bx, holdWeight);
          py = lerp(py, by, holdWeight);
          if (d.isHair && d.hairWeight > 0) {
            const w = d.hairWeight * holdWeight;
            px +=
              w * (3.4 * Math.sin(1.1 * t - py * 0.011) + Math.sin(2.3 * t + py * 0.03)) +
              w * d.side * 1.1 * Math.sin(0.55 * t - py * 0.0055);
            py += w * 0.6 * Math.sin(1.1 * t - py * 0.011 + 1.3);
          }
        }

        let x = d.lx;
        let y = d.ly;
        let bright = 1;
        let alpha = d.baseAlpha;

        if (t < 1.2) {
          alpha *= 0.5 * smootherstep(clamp((t - stag * 2.5) / 0.5, 0, 1));
          bright = 1;
        } else if (t < 4.0) {
          const q = smootherstep(clamp(((t - 1.2) / 2.8 - stag) / (1 - stag), 0, 1));
          x = lerp(d.lx, gx, q);
          y = lerp(d.ly, gy, q);
          bright = lerp(0.5, gBright, q);
        } else if (t < 4.8) {
          x = gx;
          y = gy;
          bright = gBright;
        } else if (t < 8.3) {
          const q = smootherstep(clamp(((t - 4.8) / 3.5 - stag) / (1 - stag), 0, 1));
          x = lerp(gx, px, q);
          y = lerp(gy, py, q);
          bright = lerp(gBright, 1, q);
        } else if (t < 19.3) {
          x = px;
          y = py;
          bright = 1;
        } else if (t < 22.8) {
          const q = smootherstep(clamp(((t - 19.3) / 3.5 - stag) / (1 - stag), 0, 1));
          x = lerp(px, gx, q);
          y = lerp(py, gy, q);
          bright = lerp(1, gBright, q);
        } else if (t < 26.2) {
          const q = smootherstep(clamp(((t - 22.8) / 3.4 - stag) / (1 - stag), 0, 1));
          x = lerp(gx, d.lx, q);
          y = lerp(gy, d.ly, q);
          bright = lerp(gBright, 0.5, q);
        } else {
          bright = 0.5;
        }

        if (t >= 26.0) {
          alpha *= 1 - smootherstep(clamp((t - 26.0) / 1.0, 0, 1));
        }

        // Eyelid / blink handling
        if (d.isEyelid) {
          alpha *= blinkAmt * holdWeight;
        }

        const finalAlpha = alpha * bright;
        if (finalAlpha <= 0.015) continue;

        targetCtx.globalAlpha = finalAlpha;
        let outer = d.outerColor;
        let inner = d.innerColor;
        if (d.isEye && blinkAmt > 0.05 && holdWeight > 0.5) {
          outer = d.eyelidOuter;
          inner = d.eyelidInner;
        }

        targetCtx.fillStyle = outer;
        targetCtx.beginPath();
        targetCtx.arc(x, y, d.r, 0, Math.PI * 2);
        targetCtx.fill();

        targetCtx.fillStyle = inner;
        targetCtx.beginPath();
        targetCtx.arc(x, y, d.r * 0.58, 0, Math.PI * 2);
        targetCtx.fill();
      }
      targetCtx.globalAlpha = 1;
    }

    // Skyline drawn on top of everything
    targetCtx.drawImage(skylineCanvas, 0, 0, W, H);
  }

  // ---------------------------------------------------------------------------
  // Main Loop
  // ---------------------------------------------------------------------------
  function tick(nowMs) {
    const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastFrameMs) / 1000));
    lastFrameMs = nowMs;

    showTime = (showTime + dt) % LOOP_DURATION;
    blinkClock += dt;

    stepFireworks(dt, showTime);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    renderFrame(ctx, showTime, blinkClock, rockets, sparks, flashes);

    requestAnimationFrame(tick);
  }

  // ---------------------------------------------------------------------------
  // Resize & Rebuild
  // ---------------------------------------------------------------------------
  let cachedPhotoAnalysis = null;

  function resize() {
    W = window.innerWidth;
    H = window.innerHeight;
    dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.max(1, Math.round(W * dpr));
    canvas.height = Math.max(1, Math.round(H * dpr));
    buildSkyline();
    if (cachedPhotoAnalysis) {
      drones = generateDronesFromPhoto(cachedPhotoAnalysis);
    }
  }

  function loadImageFromSrc(src) {
    if (!src) {
      currentImage = null;
      cachedPhotoAnalysis = null;
      drones = [];
      portraitBox = null;
      welcomeEl.classList.remove("hidden");
      return;
    }

    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      currentImage = img;
      cachedPhotoAnalysis = analyzePhoto(img);
      drones = generateDronesFromPhoto(cachedPhotoAnalysis);
      welcomeEl.classList.add("hidden");
      showTime = 0;
    };
    img.onerror = () => {
      // If external or invalid image fails, fall back to welcome screen
      welcomeEl.classList.remove("hidden");
    };
    img.src = src;
  }

  function handleFile(file) {
    if (!file || !file.type.startsWith("image/")) return;
    if (welcomeEl && !welcomeEl.classList.contains("hidden") && welcomeNameInput.value.trim()) {
      setShowName(welcomeNameInput.value);
    }
    const reader = new FileReader();
    reader.onload = (e) => {
      loadImageFromSrc(e.target.result);
    };
    reader.readAsDataURL(file);
  }

  function setShowName(val) {
    showName = (val || "").trim().toUpperCase().slice(0, 24);
    localStorage.setItem("droneShowName", showName);
    if (cachedPhotoAnalysis) {
      drones = generateDronesFromPhoto(cachedPhotoAnalysis);
    }
  }

  // ---------------------------------------------------------------------------
  // 8. UI & Controls
  // ---------------------------------------------------------------------------
  function bumpControls() {
    controlsEl.classList.remove("faded");
    clearTimeout(hideControlsTimer);
    hideControlsTimer = setTimeout(() => {
      controlsEl.classList.add("faded");
    }, 2800);
  }

  window.addEventListener("mousemove", bumpControls);
  window.addEventListener("touchstart", () => {
    bumpControls();
    sound.unlock();
  });

  // Click sky to jump straight to reveal (t = 4.8)
  canvas.addEventListener("click", () => {
    sound.unlock();
    bumpControls();
    if (drones.length) {
      showTime = 4.8;
    }
  });

  choosePhotoBtn.addEventListener("click", () => {
    sound.unlock();
    fileInput.click();
  });
  btnPhoto.addEventListener("click", () => {
    sound.unlock();
    fileInput.click();
  });
  fileInput.addEventListener("change", (e) => {
    if (e.target.files && e.target.files[0]) {
      handleFile(e.target.files[0]);
      e.target.value = "";
    }
  });

  btnName.addEventListener("click", () => {
    sound.unlock();
    const next = window.prompt("Name to write in drones (leave empty for none):", showName);
    if (next !== null) {
      setShowName(next);
    }
  });

  btnReplay.addEventListener("click", () => {
    sound.unlock();
    showTime = 0;
  });

  btnSound.addEventListener("click", () => {
    sound.setEnabled(!sound.isEnabled());
  });

  // Save: always downloads the complete held portrait (t = 14 s, eyes open) + 6 bursts
  btnSave.addEventListener("click", () => {
    sound.unlock();
    if (!drones.length) return;

    const saveCanvas = document.createElement("canvas");
    saveCanvas.width = canvas.width;
    saveCanvas.height = canvas.height;
    const sctx = saveCanvas.getContext("2d", { alpha: false });
    sctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // 6 silent, freshly made bursts around the portrait advanced ~0.55 s
    const saveSparks = [];
    const saveFlashes = [];
    const cx = portraitBox.left + portraitBox.width * 0.5;
    const cy = portraitBox.top + portraitBox.height * 0.45;
    const radX = portraitBox.width * 0.68;
    const radY = portraitBox.height * 0.56;
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 - Math.PI / 6;
      const bx = clamp(cx + Math.cos(ang) * radX, W * 0.06, W * 0.94);
      const by = clamp(cy + Math.sin(ang) * radY, horizon * 0.08, horizon * 0.8);
      createBurst(bx, by, true, saveSparks, saveFlashes);
    }
    const grav = H * 0.09;
    const step = 0.025;
    for (let t = 0; t < 0.55; t += step) {
      for (let i = 0; i < saveSparks.length; i++) {
        const s = saveSparks[i];
        s.life += step;
        const damp = Math.exp(-s.drag * step);
        s.vx *= damp;
        s.vy = s.vy * damp + grav * step;
        s.x += s.vx * step;
        s.y += s.vy * step;
      }
      for (let i = 0; i < saveFlashes.length; i++) {
        saveFlashes[i].life += step;
      }
    }

    // t = 14 s, blinkClock = 0 (eyes open)
    renderFrame(sctx, 14, 0, [], saveSparks, saveFlashes);

    const link = document.createElement("a");
    const slug = showName ? showName.toLowerCase().replace(/[^a-z0-9]+/g, "-") + "-" : "";
    link.download = `${slug}drone-show.png`;
    link.href = saveCanvas.toDataURL("image/png");
    link.click();
  });

  // Drag-and-drop anywhere on page
  window.addEventListener("dragover", (e) => {
    e.preventDefault();
    document.body.classList.add("drag-over");
  });
  window.addEventListener("dragleave", (e) => {
    if (e.relatedTarget === null) document.body.classList.remove("drag-over");
  });
  window.addEventListener("drop", (e) => {
    e.preventDefault();
    document.body.classList.remove("drag-over");
    if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) {
      handleFile(e.dataTransfer.files[0]);
    }
  });

  // Keyboard shortcuts: U photo, N name, R replay, S save, M sound
  window.addEventListener("keydown", (e) => {
    if (document.activeElement && document.activeElement.tagName === "INPUT") return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === "u") btnPhoto.click();
    else if (k === "n") btnName.click();
    else if (k === "r") btnReplay.click();
    else if (k === "s") {
      e.preventDefault();
      btnSave.click();
    } else if (k === "m") btnSound.click();
  });

  window.addEventListener("resize", resize);

  // ---------------------------------------------------------------------------
  // Boot
  // ---------------------------------------------------------------------------
  const params = new URLSearchParams(window.location.search);
  const urlName = params.get("name");
  const urlPhoto = params.get("photo");

  if (urlName !== null) {
    showName = urlName.trim().toUpperCase().slice(0, 24);
  } else {
    showName = (localStorage.getItem("droneShowName") || "").toUpperCase().slice(0, 24);
  }
  welcomeNameInput.value = showName;
  welcomeNameInput.addEventListener("input", () => {
    setShowName(welcomeNameInput.value);
  });

  updateSoundIcon();
  resize();
  bumpControls();

  const initialSrc = urlPhoto || window.PHOTO_SRC || "";
  loadImageFromSrc(initialSrc);

  requestAnimationFrame(tick);
})();
