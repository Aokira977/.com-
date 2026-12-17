(() => {
  "use strict";

  // =============================
  // AI API ADAPTER (PLACEHOLDER)
  // =============================
  // INSERT AI API HERE
  const AI_CONFIG = {
    enabled: false,
    mode: "SIMULATION",
    endpoint: "",
    apiKey: "",
    timeoutMs: 15000,
  };

  const MODEL_CONFIG = {
    name: "aokira-local-sim-v1",
    confidenceThreshold: 0.8,
    sensitivity: 7,
    targetFps: 30,
  };

  const API_CONFIG = {
    headers: {
      "Content-Type": "application/json",
      // "Authorization": `Bearer ${AI_CONFIG.apiKey}`
    },
  };

  function initializeAI(customConfig = {}) {
    Object.assign(AI_CONFIG, customConfig);
    const connected = Boolean(AI_CONFIG.enabled && AI_CONFIG.endpoint);
    updateTopStatus("ai", connected ? "ONLINE" : "READY", connected ? "dot-online" : "dot-ready");
    const privLabel = document.getElementById("privacy-label");
    if (privLabel) privLabel.textContent = connected ? "EXTERNAL AI" : "LOCAL SIMULATION";
    if (!connected) {
      logTerminal("AI adapter waiting — running local SIMULATION MODE.", "warn");
    } else {
      logTerminal(`AI adapter initialized: ${MODEL_CONFIG.name}`, "ok");
    }
    return { connected, mode: connected ? "EXTERNAL_AI" : "SIMULATION" };
  }

  async function sendToAI(payload) {
    // INSERT AI API HERE: ganti blok simulasi ini dengan fetch() ke endpoint model Anda.
    if (!AI_CONFIG.enabled || !AI_CONFIG.endpoint) {
      return {
        simulated: true,
        status: "SIMULATION_ONLY",
        message: "AI ENGINE NOT CONNECTED — RUNNING SIMULATION MODE.",
        payloadSize: JSON.stringify(payload).length,
      };
    }
    const res = await fetch(AI_CONFIG.endpoint, {
      method: "POST",
      headers: API_CONFIG.headers,
      body: JSON.stringify({ model: MODEL_CONFIG.name, data: payload }),
    });
    if (!res.ok) throw new Error(`AI HTTP ${res.status}`);
    return res.json();
  }

  function processAIResult(rawResult) {
    return {
      id: `AOK-${rawResult.simulated ? "SIM" : "AI"}-${String(simulationState.aiAnalyses + 1).padStart(4, "0")}`,
      interpretation: rawResult.message || "Processed successfully.",
      simulated: Boolean(rawResult.simulated),
      timestamp: new Date().toISOString(),
    };
  }

  async function analyzeWithAI(moduleName, data) {
    updateTopStatus("ai", "PROCESSING", "dot-proc");
    try {
      const raw = await sendToAI({ module: moduleName, data });
      const result = processAIResult(raw);
      simulationState.aiAnalyses += 1;
      updateKPIs();
      updateTopStatus("ai", AI_CONFIG.enabled && AI_CONFIG.endpoint ? "ONLINE" : "READY", "dot-ready");
      return result;
    } catch (err) {
      updateTopStatus("ai", "ERROR", "dot-err");
      showAlert("AI ENGINE NOT CONNECTED — RUNNING SIMULATION MODE.");
      logTerminal(`AI error: ${err.message}`, "err");
      return processAIResult({ simulated: true, message: "Fallback to local simulation." });
    }
  }

  // =============================
  // GLOBAL STATE & CONSTANTS
  // =============================
  const STORAGE_KEYS = {
    history: "aokira_tracking_history_v1",
    settings: "aokira_tracking_settings_v1",
  };

  const DEFAULT_SETTINGS = {
    simMode: true,
    aiMode: false,
    sensitivity: 7,
    confThreshold: 80,
    fps: 30,
    quality: "high",
    grid: true,
    particles: true,
    glow: true,
    animations: true,
    darkMode: true,
    reducedMotion: false,
    endpoint: "",
    modelName: "custom-vision-model",
  };

  const simulationState = {
    running: true,
    recording: false,
    frame: 0,
    maxFrames: 240,
    time: 0,
    speed: 1,
    fps: 30,
    procMs: 0,
    lastRafTime: performance.now(),
    objectsTracked: 1,
    handsDetected: 1,
    motionEvents: 0,
    audioSamples: 0,
    aiAnalyses: 0,
    avgConfidence: 94.2,
    trajectory: [],
    confidenceHistory: [],
    dataRows: [],
    landmarks: [],
    prevIndexPos: null,
    prevVelocity: 0,
    events: [
      { frame: 18, time: 0.6, type: "hand", label: "Hand detected" },
      { frame: 62, time: 2.07, type: "finger", label: "Finger movement" },
      { frame: 112, time: 3.73, type: "mouth", label: "Mouth movement" },
      { frame: 158, time: 5.27, type: "object", label: "Object detected" },
      { frame: 204, time: 6.8, type: "audio", label: "Audio detected" },
    ],
    settings: loadSettings(),
    sortKey: "frame",
    sortAsc: true,
  };

  // Utility Helpers
  const $ = (id) => document.getElementById(id);
  const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
  const fmtTime = (sec) => {
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    const ms = Math.floor((sec % 1) * 100);
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${String(ms).padStart(2, "0")}`;
  };

  function toast(msg) {
    const container = $("toast-container");
    if (!container) return;
    const el = document.createElement("div");
    el.className = "toast";
    el.textContent = msg;
    container.appendChild(el);
    setTimeout(() => el.remove(), 3200);
  }

  function showAlert(msg) {
    const box = $("global-alert");
    const txt = $("global-alert-text");
    if (!box || !txt) return;
    txt.textContent = msg;
    box.classList.remove("hidden");
  }

  function logTerminal(msg, level = "") {
    const term = $("system-terminal");
    if (!term) return;
    const line = document.createElement("div");
    line.className = `term-line ${level}`;
    const now = new Date().toLocaleTimeString("en-GB", { hour12: false });
    line.textContent = `[${now}] «${msg}»`;
    term.appendChild(line);
    while (term.children.length > 80) term.removeChild(term.firstChild);
    term.scrollTop = term.scrollHeight;
  }

  function updateTopStatus(kind, text, dotClass) {
    const label = $(`status-${kind}`);
    const dot = $(`dot-${kind}`);
    if (label) label.textContent = text;
    if (dot) dot.className = `status-dot ${dotClass}`;
  }

  function loadSettings() {
    try {
      return { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem(STORAGE_KEYS.settings) || "{}") };
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }

  function saveSettings() {
    localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(simulationState.settings));
  }

  function applySettingsToUI() {
    const s = simulationState.settings;
    document.documentElement.dataset.theme = s.darkMode ? "dark" : "light";
    document.documentElement.dataset.glow = String(s.glow);
    document.documentElement.dataset.animations = String(s.animations);
    document.documentElement.dataset.reducedMotion = String(s.reducedMotion);
    MODEL_CONFIG.sensitivity = Number(s.sensitivity);
    MODEL_CONFIG.confidenceThreshold = Number(s.confThreshold) / 100;
    MODEL_CONFIG.targetFps = Number(s.fps);
    simulationState.fps = Number(s.fps);
    const map = [
      ["set-sim-mode", s.simMode, "checked"],
      ["set-ai-mode", s.aiMode, "checked"],
      ["set-sensitivity", s.sensitivity, "value"],
      ["set-conf-threshold", s.confThreshold, "value"],
      ["set-fps", s.fps, "value"],
      ["set-quality", s.quality, "value"],
      ["set-grid", s.grid, "checked"],
      ["set-particles", s.particles, "checked"],
      ["set-glow", s.glow, "checked"],
      ["set-animations", s.animations, "checked"],
      ["set-dark-mode", s.darkMode, "checked"],
      ["set-reduced-motion", s.reducedMotion, "checked"],
      ["api-endpoint-input", s.endpoint, "value"],
      ["api-model-input", s.modelName, "value"],
    ];
    map.forEach(([id, val, prop]) => {
      const el = $(id);
      if (el) el[prop] = val;
    });
  }

  // =============================
  // LOADING SCREEN
  // =============================
  function runLoadingSequence() {
    const screen = $("loading-screen");
    const status = $("loader-status-text");
    const bar = $("loader-progress-bar");
    const pct = $("loader-percent");
    const steps = [
      [18, "INITIALIZING GEOMETRY ENGINE..."],
      [42, "INITIALIZING MOTION ENGINE..."],
      [70, "INITIALIZING SIMULATION ENGINE..."],
      [92, "LOADING AI ADAPTER INTERFACE..."],
      [100, "SYSTEM READY"],
    ];
    let i = 0;
    const timer = setInterval(() => {
      if (i >= steps.length) {
        clearInterval(timer);
        setTimeout(() => screen && screen.classList.add("fade-out"), 240);
        return;
      }
      const [p, t] = steps[i++];
      if (bar) bar.style.width = `${p}%`;
      if (pct) pct.textContent = `${p}%`;
      if (status) status.textContent = t;
    }, 260);
  }

  // =============================
  // BACKGROUND GEOMETRY CANVAS
  // =============================
  function initBackgroundCanvas() {
    const canvas = $("bg-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    let w = 0, h = 0, angle = 0;
    const particles = Array.from({ length: 42 }, (_, i) => ({
      x: (i * 97) % 1000 / 1000,
      y: (i * 53) % 1000 / 1000,
      vx: ((i % 7) - 3) * 0.00008,
      vy: ((i % 5) - 2) * 0.00008,
    }));

    function resize() {
      w = canvas.width = window.innerWidth;
      h = canvas.height = window.innerHeight;
    }
    window.addEventListener("resize", resize);
    resize();

    function draw() {
      ctx.clearRect(0, 0, w, h);
      const s = simulationState.settings;
      if (s.grid) {
        ctx.strokeStyle = s.darkMode ? "rgba(34, 211, 238, 0.06)" : "rgba(14, 116, 144, 0.08)";
        ctx.lineWidth = 1;
        const step = 48;
        ctx.beginPath();
        for (let x = 0; x < w; x += step) { ctx.moveTo(x, 0); ctx.lineTo(x, h); }
        for (let y = 0; y < h; y += step) { ctx.moveTo(0, y); ctx.lineTo(w, y); }
        ctx.stroke();

        // Rotating geometry rings
        ctx.save();
        ctx.translate(w * 0.82, h * 0.22);
        ctx.rotate(angle);
        ctx.strokeStyle = "rgba(59, 130, 246, 0.14)";
        ctx.beginPath();
        ctx.arc(0, 0, 120, 0, Math.PI * 1.4);
        ctx.stroke();
        ctx.rotate(-angle * 2);
        ctx.strokeStyle = "rgba(139, 92, 246, 0.12)";
        ctx.beginPath();
        ctx.arc(0, 0, 82, 0.3, Math.PI * 1.8);
        ctx.stroke();
        ctx.restore();
        angle += 0.003;
      }

      if (s.particles) {
        ctx.fillStyle = "rgba(34, 211, 238, 0.45)";
        particles.forEach((p) => {
          p.x = (p.x + p.vx + 1) % 1;
          p.y = (p.y + p.vy + 1) % 1;
          ctx.beginPath();
          ctx.arc(p.x * w, p.y * h, 1.5, 0, Math.PI * 2);
          ctx.fill();
        });
      }
      if (s.animations && !s.reducedMotion) requestAnimationFrame(draw);
    }
    draw();
  }

  // =============================
  // NAVIGATION & COMMAND PALETTE
  // =============================
  function switchView(viewId) {
    document.querySelectorAll(".workspace-view").forEach((v) => v.classList.remove("active"));
    const target = $(`view-${viewId}`);
    if (!target) return;
    target.classList.add("active");
    const title = target.dataset.title || viewId.toUpperCase();
    const label = $("active-view-label");
    if (label) label.textContent = title;

    document.querySelectorAll(".nav-item, .mb-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.view === viewId);
    });
    const sidebar = $("sidebar");
    if (sidebar) sidebar.classList.remove("mobile-open");
    logTerminal(`Switched workspace → ${title}`);
    if (viewId === "geometry-engine") drawGeometry();
    if (viewId === "prediction-lab") drawInnovationPanels();
    if (viewId === "history") renderHistory();
  }

  const PALETTE_COMMANDS = [
    { label: "Open Dashboard", action: () => switchView("dashboard") },
    { label: "Open Hand Tracking", action: () => switchView("hand-tracking") },
    { label: "Open Handwriting Lab", action: () => switchView("handwriting") },
    { label: "Open Lip Lab", action: () => switchView("lip-motion") },
    { label: "Open Synthetic PIN Lab", action: () => switchView("pin-lab") },
    { label: "Open Object Motion", action: () => switchView("object-motion") },
    { label: "Open Dice Lab", action: () => switchView("dice-lab") },
    { label: "Open Audio Lab", action: () => switchView("audio-lab") },
    { label: "Open Chess Lab", action: () => switchView("chess-lab") },
    { label: "Open Prediction Lab", action: () => switchView("prediction-lab") },
    { label: "Open Geometry", action: () => switchView("geometry-engine") },
    { label: "Open Algorithm Lab", action: () => switchView("algorithm-lab") },
    { label: "Open AI Reconstruction", action: () => switchView("ai-reconstruction") },
    { label: "Open History", action: () => switchView("history") },
    { label: "Open Settings", action: () => switchView("settings") },
    { label: "Start Simulation", action: () => { simulationState.running = true; toast("Simulation started"); } },
    { label: "Stop Simulation", action: () => { simulationState.running = false; toast("Simulation paused"); } },
  ];

  function initNavigation() {
    document.querySelectorAll("[data-view]").forEach((btn) => {
      btn.addEventListener("click", () => switchView(btn.dataset.view));
    });
    const collapseBtn = $("sidebar-collapse-btn");
    if (collapseBtn) collapseBtn.addEventListener("click", () => $("sidebar").classList.toggle("collapsed"));
    const mobileBtn = $("mobile-menu-btn");
    if (mobileBtn) mobileBtn.addEventListener("click", () => $("sidebar").classList.toggle("mobile-open"));
    const topSet = $("topbar-settings-btn");
    if (topSet) topSet.addEventListener("click", () => switchView("settings"));
    const alertClose = $("global-alert-close");
    if (alertClose) alertClose.addEventListener("click", () => $("global-alert").classList.add("hidden"));
    const termClear = $("terminal-clear-btn");
    if (termClear) termClear.addEventListener("click", () => { $("system-terminal").innerHTML = ""; });
    const dashAI = $("dash-open-ai");
    if (dashAI) dashAI.addEventListener("click", () => switchView("ai-reconstruction"));
    const dashSim = $("dash-start-all");
    if (dashSim) dashSim.addEventListener("click", () => { simulationState.running = true; saveHistory("Dashboard Simulation", "live_stream.sim", simulationState.avgConfidence, "Running live kinematics"); toast("Simulation Engine Active"); });

    // Global Search filter sidebar
    const searchInput = $("global-search-input");
    if (searchInput) {
      searchInput.addEventListener("input", () => {
        const q = searchInput.value.toLowerCase();
        document.querySelectorAll(".sidebar-nav .nav-item").forEach((item) => {
          item.style.display = item.textContent.toLowerCase().includes(q) ? "flex" : "none";
        });
      });
    }

    // Command Palette
    const palette = $("command-palette");
    const palInput = $("palette-input");
    const palList = $("palette-list");
    function renderPalette(q = "") {
      palList.innerHTML = "";
      PALETTE_COMMANDS.filter((c) => c.label.toLowerCase().includes(q.toLowerCase())).forEach((c) => {
        const b = document.createElement("button");
        b.className = "palette-item";
        b.type = "button";
        b.innerHTML = `<span>${c.label}</span><span style="color:var(--cyan)">↵</span>`;
        b.addEventListener("click", () => { c.action(); palette.classList.add("hidden"); });
        palList.appendChild(b);
      });
    }
    function openPalette() {
      palette.classList.remove("hidden");
      palInput.value = "";
      renderPalette("");
      palInput.focus();
    }
    if ($("open-palette-btn")) $("open-palette-btn").addEventListener("click", openPalette);
    if (palInput) {
      palInput.addEventListener("input", () => renderPalette(palInput.value));
      palInput.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          const first = palList.querySelector(".palette-item");
          if (first) first.click();
        }
      });
    }
    if (palette) {
      palette.addEventListener("click", (e) => { if (e.target === palette) palette.classList.add("hidden"); });
    }
    window.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        openPalette();
      } else if (e.key === "Escape") {
        palette.classList.add("hidden");
      }
    });
  }

  // =============================
  // LIVE TRACKING & HAND ENGINE
  // =============================
  const HAND_BONES = [
    [0,1],[1,2],[2,3],[3,4],
    [0,5],[5,6],[6,7],[7,8],
    [0,9],[9,10],[10,11],[11,12],
    [0,13],[13,14],[14,15],[15,16],
    [0,17],[17,18],[18,19],[19,20],
    [5,9],[9,13],[13,17],
  ];

  function computeHandLandmarks(t) {
    const cx = 0.5 + 0.12 * Math.sin(t * 0.9) + 0.04 * Math.cos(t * 1.9);
    const cy = 0.62 + 0.08 * Math.cos(t * 1.1);
    const spread = 0.055 + 0.015 * Math.sin(t * 1.7);
    const curl = (phase) => 0.02 + 0.03 * (0.5 + 0.5 * Math.sin(t * 2.1 + phase));
    const pts = [];
    // Wrist
    pts.push({ x: cx, y: cy, z: 0.08 * Math.sin(t) });
    // Thumb (1-4)
    for (let i = 1; i <= 4; i++) {
      pts.push({ x: cx - 0.045 - i * 0.022, y: cy - i * 0.038 + curl(0.2) * (i * 0.3), z: 0.05 + i * 0.015 });
    }
    // Fingers (Index..Pinky)
    const fingerOffsets = [-1.5, -0.5, 0.5, 1.5];
    const fingerLens = [0.056, 0.064, 0.058, 0.045];
    fingerOffsets.forEach((off, fi) => {
      const fx = cx + off * spread;
      const baseLen = fingerLens[fi];
      for (let j = 1; j <= 4; j++) {
        pts.push({
          x: fx + off * 0.008 * j + 0.006 * Math.sin(t * 2 + fi),
          y: cy - 0.09 - j * baseLen + curl(fi * 0.7) * j * 0.45,
          z: 0.04 + 0.03 * Math.cos(t + fi + j * 0.4),
        });
      }
    });
    return pts;
  }

  function drawGrid(ctx, w, h, step = 40) {
    ctx.strokeStyle = "rgba(34, 211, 238, 0.09)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x < w; x += step) { ctx.moveTo(x, 0); ctx.lineTo(x, h); }
    for (let y = 0; y < h; y += step) { ctx.moveTo(0, y); ctx.lineTo(w, y); }
    ctx.stroke();
    ctx.strokeStyle = "rgba(59, 130, 246, 0.25)";
    ctx.beginPath();
    ctx.moveTo(0, h / 2); ctx.lineTo(w, h / 2);
    ctx.moveTo(w / 2, 0); ctx.lineTo(w / 2, h);
    ctx.stroke();
  }

  function drawHandSkeleton(ctx, w, h, pts, showBox = true) {
    ctx.strokeStyle = "#22d3ee";
    ctx.lineWidth = 2;
    HAND_BONES.forEach(([a, b]) => {
      ctx.beginPath();
      ctx.moveTo(pts[a].x * w, pts[a].y * h);
      ctx.lineTo(pts[b].x * w, pts[b].y * h);
      ctx.stroke();
    });
    let minX = 1, maxX = 0, minY = 1, maxY = 0;
    pts.forEach((p, idx) => {
      minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
      minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
      ctx.fillStyle = idx === 8 ? "#a78bfa" : "#e0f2fe";
      ctx.beginPath();
      ctx.arc(p.x * w, p.y * h, idx === 8 ? 5 : 3.2, 0, Math.PI * 2);
      ctx.fill();
    });
    if (showBox) {
      ctx.strokeStyle = "rgba(139, 92, 246, 0.7)";
      ctx.setLineDash([6, 4]);
      ctx.strokeRect(minX * w - 16, minY * h - 16, (maxX - minX) * w + 32, (maxY - minY) * h + 32);
      ctx.setLineDash([]);
    }
  }

  function updateKPIs() {
    const s = simulationState;
    if ($("kpi-frames")) $("kpi-frames").textContent = s.frame;
    if ($("kpi-objects")) $("kpi-objects").textContent = s.objectsTracked;
    if ($("kpi-hands")) $("kpi-hands").textContent = s.handsDetected;
    if ($("kpi-events")) $("kpi-events").textContent = s.motionEvents;
    if ($("kpi-audio")) $("kpi-audio").textContent = s.audioSamples;
    if ($("kpi-ai")) $("kpi-ai").textContent = s.aiAnalyses;
    if ($("kpi-confidence")) $("kpi-confidence").textContent = `${s.avgConfidence.toFixed(1)}%`;
    if ($("kpi-proctime")) $("kpi-proctime").textContent = `${s.procMs.toFixed(1)} ms`;
    if ($("topbar-fps")) $("topbar-fps").textContent = Math.round(s.fps);
    if ($("topbar-proc")) $("topbar-proc").textContent = `${s.procMs.toFixed(1)}ms`;
    if ($("topbar-frame")) $("topbar-frame").textContent = String(s.frame).padStart(3, "0");
    if ($("live-frame-badge")) $("live-frame-badge").textContent = `FRAME ${String(s.frame).padStart(3, "0")} / ${s.maxFrames}`;
    if ($("hand-frame-info")) $("hand-frame-info").textContent = `FRAME ${String((s.frame % s.maxFrames) + 1).padStart(3, "0")} / ${s.maxFrames}`;
    if ($("hand-fa-frame")) $("hand-fa-frame").textContent = `FRAME ${String((s.frame % s.maxFrames) + 1).padStart(3, "0")} / ${s.maxFrames}`;
    if ($("hand-fa-time")) $("hand-fa-time").textContent = fmtTime(s.time);
    if ($("hand-frame-slider")) $("hand-frame-slider").value = (s.frame % s.maxFrames) + 1;
  }

  function renderLiveCanvas() {
    const canvas = $("live-tracking-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const w = canvas.width, h = canvas.height;
    ctx.fillStyle = "#030712";
    ctx.fillRect(0, 0, w, h);
    drawGrid(ctx, w, h, 40);

    // Trajectory
    if (simulationState.trajectory.length > 1) {
      ctx.strokeStyle = "rgba(34, 211, 238, 0.7)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      simulationState.trajectory.forEach((p, i) => {
        if (i === 0) ctx.moveTo(p.x * w, p.y * h);
        else ctx.lineTo(p.x * w, p.y * h);
      });
      ctx.stroke();
    }

    drawHandSkeleton(ctx, w, h, simulationState.landmarks, true);

    const idxPt = simulationState.landmarks[8];
    if (idxPt) {
      // Motion vector arrow
      ctx.strokeStyle = "#f59e0b";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(idxPt.x * w, idxPt.y * h);
      ctx.lineTo(idxPt.x * w + 38 * Math.cos(simulationState.time), idxPt.y * h + 38 * Math.sin(simulationState.time));
      ctx.stroke();
      ctx.fillStyle = "#22d3ee";
      ctx.font = "12px monospace";
      ctx.fillText(`INDEX #8 (${idxPt.x.toFixed(3)}, ${idxPt.y.toFixed(3)})`, idxPt.x * w + 12, idxPt.y * h - 10);
      if ($("live-hud-coords")) $("live-hud-coords").textContent = `X: ${idxPt.x.toFixed(3)} | Y: ${idxPt.y.toFixed(3)}`;
      if ($("live-hud-conf")) $("live-hud-conf").textContent = `CONF: ${simulationState.avgConfidence.toFixed(1)}%`;
    }
  }

  function renderHandLabCanvas(vel, acc, angle) {
    const canvas = $("hand-tracking-canvas");
    if (canvas) {
      const ctx = canvas.getContext("2d");
      const vid = $("hand-source-video");
      ctx.fillStyle = "#030712";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      if (vid && vid.readyState >= 2) ctx.drawImage(vid, 0, 0, canvas.width, canvas.height);
      drawGrid(ctx, canvas.width, canvas.height, 44);
      drawHandSkeleton(ctx, canvas.width, canvas.height, simulationState.landmarks, true);
    }

    const selIdx = Number($("hand-landmark-select")?.value || 8);
    const lm = simulationState.landmarks[selIdx] || { x: 0, y: 0, z: 0 };
    if ($("lm-x")) $("lm-x").textContent = lm.x.toFixed(3);
    if ($("lm-y")) $("lm-y").textContent = lm.y.toFixed(3);
    if ($("lm-z")) $("lm-z").textContent = lm.z.toFixed(3);
    if ($("lm-conf")) $("lm-conf").textContent = `${simulationState.avgConfidence.toFixed(1)}%`;

    if ($("hm-dist")) $("hm-dist").textContent = (vel * 0.033).toFixed(4);
    if ($("hm-vel")) $("hm-vel").textContent = `${vel.toFixed(3)} u/s`;
    if ($("hm-acc")) $("hm-acc").textContent = `${acc.toFixed(3)} u/s²`;
    if ($("hm-angle")) $("hm-angle").textContent = `${angle.toFixed(1)}°`;
    if ($("hm-dir")) $("hm-dir").textContent = `${((Math.atan2(Math.sin(simulationState.time), Math.cos(simulationState.time)) * 180) / Math.PI).toFixed(1)}°`;
    if ($("hm-intensity")) $("hm-intensity").textContent = vel > 0.65 ? "HIGH" : vel > 0.3 ? "MEDIUM" : "LOW";

    // Real-time kinematics spark chart
    const chart = $("hand-math-chart");
    if (chart) {
      const ctx = chart.getContext("2d");
      ctx.fillStyle = "#020611";
      ctx.fillRect(0, 0, chart.width, chart.height);
      ctx.strokeStyle = "#22d3ee";
      ctx.lineWidth = 2;
      ctx.beginPath();
      const hist = simulationState.confidenceHistory;
      hist.forEach((v, i) => {
        const x = (i / Math.max(1, hist.length - 1)) * chart.width;
        const y = chart.height - ((v - 70) / 30) * chart.height;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      });
      ctx.stroke();
    }
  }

  function renderConfidenceMap() {
    const canvas = $("confidence-map-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const w = canvas.width, h = canvas.height;
    ctx.fillStyle = "#020611";
    ctx.fillRect(0, 0, w, h);
    drawGrid(ctx, w, h, 38);
    const arr = simulationState.confidenceHistory;
    if (arr.length < 2) return;
    ctx.strokeStyle = "#3b82f6";
    ctx.lineWidth = 2;
    ctx.beginPath();
    arr.forEach((v, i) => {
      const x = (i / (arr.length - 1)) * w;
      const y = h - clamp((v - 70) / 30, 0, 1) * (h - 20) - 10;
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.stroke();
    const avg = arr.reduce((a, b) => a + b, 0) / arr.length;
    if ($("conf-map-avg")) $("conf-map-avg").textContent = `AVG: ${avg.toFixed(1)}%`;
  }

  function renderBeforeAfter() {
    const bCanvas = $("compare-before-canvas");
    const aCanvas = $("compare-after-canvas");
    if (!bCanvas || !aCanvas) return;
    const bCtx = bCanvas.getContext("2d");
    const aCtx = aCanvas.getContext("2d");
    const w = bCanvas.width, h = bCanvas.height;

    bCtx.fillStyle = "#050b18";
    bCtx.fillRect(0, 0, w, h);
    bCtx.fillStyle = "rgba(148, 163, 184, 0.25)";
    const cx = (0.5 + 0.14 * Math.sin(simulationState.time)) * w;
    const cy = (0.5 + 0.12 * Math.cos(simulationState.time * 1.2)) * h;
    bCtx.beginPath(); bCtx.arc(cx, cy, 42, 0, Math.PI * 2); bCtx.fill();

    aCtx.fillStyle = "#030712";
    aCtx.fillRect(0, 0, w, h);
    drawGrid(aCtx, w, h, 36);
    aCtx.fillStyle = "rgba(34, 211, 238, 0.25)";
    aCtx.beginPath(); aCtx.arc(cx, cy, 42, 0, Math.PI * 2); aCtx.fill();
    aCtx.strokeStyle = "#22d3ee";
    aCtx.lineWidth = 2;
    aCtx.strokeRect(cx - 56, cy - 56, 112, 112);
    aCtx.fillStyle = "#22d3ee";
    aCtx.font = "12px monospace";
    aCtx.fillText(`TRACKED (${(cx / w).toFixed(2)}, ${(cy / h).toFixed(2)})`, cx - 54, cy - 64);
  }

  function stepSimulation(dt) {
    const t0 = performance.now();
    simulationState.time += dt * simulationState.speed;
    simulationState.frame = (simulationState.frame + 1) % simulationState.maxFrames;
    simulationState.landmarks = computeHandLandmarks(simulationState.time);
    const idx = simulationState.landmarks[8];
    const wrist = simulationState.landmarks[0];
    const mid = simulationState.landmarks[12];

    // Real kinematics math
    let dist = 0, vel = 0, acc = 0, angle = 0;
    if (simulationState.prevIndexPos) {
      dist = Math.hypot(idx.x - simulationState.prevIndexPos.x, idx.y - simulationState.prevIndexPos.y);
      vel = dist / Math.max(dt, 0.001);
      acc = (vel - simulationState.prevVelocity) / Math.max(dt, 0.001);
    }
    const ax = idx.x - wrist.x, ay = idx.y - wrist.y;
    const bx = mid.x - wrist.x, by = mid.y - wrist.y;
    const denom = Math.hypot(ax, ay) * Math.hypot(bx, by) || 1;
    angle = (Math.acos(clamp((ax * bx + ay * by) / denom, -1, 1)) * 180) / Math.PI;

    simulationState.prevIndexPos = { x: idx.x, y: idx.y };
    simulationState.prevVelocity = vel;
    simulationState.trajectory.push({ x: idx.x, y: idx.y });
    if (simulationState.trajectory.length > 90) simulationState.trajectory.shift();

    const conf = clamp(92 + 5 * Math.sin(simulationState.time * 0.7) - Math.min(Math.abs(acc) * 0.5, 4), 76, 99.2);
    simulationState.avgConfidence = conf;
    simulationState.confidenceHistory.push(conf);
    if (simulationState.confidenceHistory.length > 60) simulationState.confidenceHistory.shift();

    // Anomaly threshold check
    const badge = $("live-anomaly-badge");
    const status = Math.abs(acc) > 8 ? "ANOMALY" : Math.abs(acc) > 4 ? "WARNING" : "NORMAL";
    if (badge) {
      badge.textContent = status;
      badge.className = `badge badge-${status.toLowerCase()}`;
    }
    if (simulationState.frame % 15 === 0) {
      if (status !== "NORMAL") simulationState.motionEvents += 1;
      simulationState.dataRows.unshift({
        frame: simulationState.frame,
        time: fmtTime(simulationState.time),
        x: idx.x.toFixed(3),
        y: idx.y.toFixed(3),
        velocity: vel.toFixed(3),
        acceleration: acc.toFixed(3),
        angle: angle.toFixed(1),
        confidence: `${conf.toFixed(1)}%`,
        event: status === "NORMAL" ? "Hand Tracking" : status,
      });
      if (simulationState.dataRows.length > 40) simulationState.dataRows.pop();
      renderDataTable();
    }

    simulationState.procMs = Math.max(0.8, performance.now() - t0 + 1.4);
    renderLiveCanvas();
    renderHandLabCanvas(vel, acc, angle);
    renderConfidenceMap();
    renderBeforeAfter();
    renderObjectLab();
    renderLipLab();
    updateKPIs();
    updateAnomalyCard(vel, acc, angle);
  }

  function mainLoop(now) {
    const dt = Math.min(0.05, (now - simulationState.lastRafTime) / 1000);
    simulationState.lastRafTime = now;
    if (simulationState.running) stepSimulation(dt);
    const clk = $("terminal-clock");
    if (clk) clk.textContent = new Date().toLocaleTimeString("en-GB", { hour12: false });
    requestAnimationFrame(mainLoop);
  }

  // =============================
  // DATA TABLE, EXPORT & TIMELINE
  // =============================
  function renderDataTable() {
    const tbody = $("tracking-data-tbody");
    if (!tbody) return;
    const q = ($("data-table-search")?.value || "").toLowerCase();
    const rows = simulationState.dataRows
      .filter((r) => JSON.stringify(r).toLowerCase().includes(q))
      .sort((a, b) => {
        const av = a[simulationState.sortKey], bv = b[simulationState.sortKey];
        return simulationState.sortAsc ? String(av).localeCompare(String(bv), undefined, { numeric: true }) : String(bv).localeCompare(String(av), undefined, { numeric: true });
      });
    tbody.innerHTML = rows.map((r) => `
      <tr>
        <td>${String(r.frame).padStart(3, "0")}</td>
        <td>${r.time}</td>
        <td>${r.x}</td>
        <td>${r.y}</td>
        <td>${r.velocity}</td>
        <td>${r.acceleration}</td>
        <td>${r.angle}&deg;</td>
        <td>${r.confidence}</td>
        <td>${r.event}</td>
      </tr>`).join("");
  }

  function downloadFile(filename, content, type) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = filename; a.click();
    URL.revokeObjectURL(url);
  }

  function initTimelineAndExports() {
    const track = $("motion-timeline-track");
    if (track) {
      track.innerHTML = "";
      simulationState.events.forEach((ev) => {
        const dot = document.createElement("button");
        dot.type = "button";
        dot.className = `timeline-event ev-${ev.type}`;
        dot.style.left = `${(ev.frame / simulationState.maxFrames) * 100}%`;
        dot.title = `${ev.label} (Frame ${ev.frame})`;
        dot.addEventListener("click", () => {
          simulationState.frame = ev.frame;
          simulationState.time = ev.time;
          logTerminal(`Jumped to ${ev.label} — Frame ${ev.frame}`);
          updateKPIs();
        });
        track.appendChild(dot);
      });
    }
    $("export-csv-btn")?.addEventListener("click", () => {
      const header = "FRAME,TIME,X,Y,VELOCITY,ACCELERATION,ANGLE,CONFIDENCE,EVENT\n";
      const body = simulationState.dataRows.map((r) => `${r.frame},${r.time},${r.x},${r.y},${r.velocity},${r.acceleration},${r.angle},${r.confidence},${r.event}`).join("\n");
      downloadFile("aokira_tracking_data.csv", header + body, "text/csv");
      toast("CSV exported");
    });
    $("export-json-btn")?.addEventListener("click", () => {
      downloadFile("aokira_tracking_data.json", JSON.stringify(simulationState.dataRows, null, 2), "application/json");
      toast("JSON exported");
    });
    $("data-table-search")?.addEventListener("input", renderDataTable);
    document.querySelectorAll("#tracking-data-table th[data-sort]").forEach((th) => {
      th.addEventListener("click", () => {
        const k = th.dataset.sort;
        simulationState.sortAsc = simulationState.sortKey === k ? !simulationState.sortAsc : true;
        simulationState.sortKey = k;
        renderDataTable();
      });
    });

    // Before/After Slider
    const range = $("compare-range");
    const mask = $("compare-after-mask");
    const div = $("compare-divider");
    range?.addEventListener("input", () => {
      const pct = `${range.value}%`;
      if (mask) mask.style.width = pct;
      if (div) div.style.left = pct;
    });

    // Live Controls
    $("live-play-btn")?.addEventListener("click", () => { simulationState.running = true; logTerminal("Live tracking resumed."); });
    $("live-pause-btn")?.addEventListener("click", () => { simulationState.running = false; logTerminal("Live tracking paused."); });
    $("live-reset-btn")?.addEventListener("click", () => { simulationState.frame = 0; simulationState.time = 0; simulationState.trajectory = []; toast("Simulation reset"); });
    $("live-step-btn")?.addEventListener("click", () => { simulationState.running = false; stepSimulation(1 / 30); });
    $("live-simulate-btn")?.addEventListener("click", () => { simulationState.running = true; simulationState.motionEvents += 1; toast("Simulation pulse injected"); });
    $("live-clear-btn")?.addEventListener("click", () => { simulationState.trajectory = []; simulationState.dataRows = []; renderDataTable(); });
    $("live-record-btn")?.addEventListener("click", () => {
      simulationState.recording = !simulationState.recording;
      toast(simulationState.recording ? "Recording markers..." : "Recording stopped");
    });
    $("live-speed-select")?.addEventListener("change", (e) => { simulationState.speed = Number(e.target.value); });

    // Hand Analyzer Controls
    $("hand-play-btn")?.addEventListener("click", () => { simulationState.running = true; });
    $("hand-pause-btn")?.addEventListener("click", () => { simulationState.running = false; });
    $("hand-prev-btn")?.addEventListener("click", () => { simulationState.running = false; simulationState.frame = Math.max(0, simulationState.frame - 1); updateKPIs(); });
    $("hand-next-btn")?.addEventListener("click", () => { simulationState.running = false; stepSimulation(1 / 30); });
    $("hand-reset-btn")?.addEventListener("click", () => { simulationState.frame = 0; simulationState.time = 0; updateKPIs(); });
    $("hand-sim-btn")?.addEventListener("click", () => { simulationState.running = true; toast("Hand simulation running"); });
    $("hand-clear-btn")?.addEventListener("click", () => { simulationState.trajectory = []; });
    $("hand-speed-select")?.addEventListener("change", (e) => { simulationState.speed = Number(e.target.value); });
    $("hand-frame-slider")?.addEventListener("input", (e) => {
      simulationState.frame = Number(e.target.value);
      simulationState.time = simulationState.frame / simulationState.fps;
      updateKPIs();
    });
  }

  // =============================
  // VIDEO UPLOAD SYSTEM
  // =============================
  function initVideoUploads() {
    document.querySelectorAll("[data-select-file]").forEach((btn) => {
      btn.addEventListener("click", () => $(btn.dataset.selectFile)?.click());
    });
    ["hand", "lip", "object", "dice"].forEach((key) => {
      const input = $(`${key}-video-input`);
      const zone = document.querySelector(`.dropzone[data-upload-target="${key}"]`);
      const meta = $(`${key}-video-meta`);
      const video = $(`${key}-source-video`);

      function handleFile(file) {
        if (!file) return;
        const url = URL.createObjectURL(file);
        if (video) { video.src = url; video.load(); }
        video?.addEventListener("loadedmetadata", () => {
          if (meta) {
            meta.classList.remove("hidden");
            meta.innerHTML = `
              <div><strong>File:</strong> ${file.name}</div>
              <div><strong>Size:</strong> ${(file.size / 1024 / 1024).toFixed(2)} MB</div>
              <div><strong>Duration:</strong> ${video.duration.toFixed(2)} s</div>
              <div><strong>Resolution:</strong> ${video.videoWidth} &times; ${video.videoHeight}</div>
              <div><strong>Type:</strong> ${file.type || "video"}</div>`;
          }
          if (key === "hand" && $("hand-fa-res")) $("hand-fa-res").textContent = `${video.videoWidth} × ${video.videoHeight}`;
          logTerminal(`Loaded video: ${file.name}`, "ok");
          saveHistory(`${key.toUpperCase()} Video Upload`, file.name, simulationState.avgConfidence, `${video.videoWidth}x${video.videoHeight}`);
        }, { once: true });
        video?.addEventListener("error", () => {
          showAlert("Unable to process video.");
          logTerminal("Unable to process video.", "err");
        }, { once: true });
      }

      input?.addEventListener("change", () => handleFile(input.files[0]));
      zone?.addEventListener("dragover", (e) => { e.preventDefault(); zone.classList.add("dragover"); });
      zone?.addEventListener("dragleave", () => zone.classList.remove("dragover"));
      zone?.addEventListener("drop", (e) => {
        e.preventDefault();
        zone.classList.remove("dragover");
        handleFile(e.dataTransfer.files[0]);
      });
    });
  }

  // =============================
  // HANDWRITING LAB
  // =============================
  function initHandwritingLab() {
    const canvas = $("hw-trace-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const origCtx = $("hw-original-canvas")?.getContext("2d");
    const trackCtx = $("hw-tracking-canvas")?.getContext("2d");
    let drawing = false, strokes = [], undone = [], current = [];

    function redraw() {
      ctx.fillStyle = "#030712";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      drawGrid(ctx, canvas.width, canvas.height, 36);
      strokes.forEach((st) => {
        ctx.strokeStyle = "#22d3ee";
        ctx.lineWidth = st.thickness;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.beginPath();
        st.pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x, p.y) : ctx.lineTo(p.x, p.y)));
        ctx.stroke();
      });
      const totalPts = strokes.reduce((a, s) => a + s.pts.length, 0);
      if ($("hw-points")) $("hw-points").textContent = totalPts;
      if (trackCtx) {
        trackCtx.fillStyle = "#030712";
        trackCtx.fillRect(0, 0, 420, 240);
        strokes.forEach((st) => st.pts.forEach((p, i) => {
          if (i % 4 === 0) {
            trackCtx.fillStyle = "#a78bfa";
            trackCtx.beginPath(); trackCtx.arc(p.x, p.y, 2.5, 0, Math.PI * 2); trackCtx.fill();
          }
        }));
      }
      if (origCtx) {
        origCtx.fillStyle = "#050b18";
        origCtx.fillRect(0, 0, 420, 240);
        origCtx.fillStyle = "rgba(34,211,238,0.45)";
        origCtx.font = "12px monospace";
        origCtx.fillText("POINTER / VIDEO REFERENCE STREAM", 92, 124);
      }
    }

    function getPos(e) {
      const r = canvas.getBoundingClientRect();
      const pt = e.touches ? e.touches[0] : e;
      return { x: ((pt.clientX - r.left) / r.width) * canvas.width, y: ((pt.clientY - r.top) / r.height) * canvas.height, t: performance.now() };
    }

    canvas.addEventListener("pointerdown", (e) => {
      drawing = true;
      current = [getPos(e)];
      strokes.push({ thickness: Number($("hw-thickness")?.value || 3), pts: current });
      undone = [];
    });
    canvas.addEventListener("pointermove", (e) => {
      if (!drawing) return;
      const p = getPos(e);
      const prev = current[current.length - 1];
      const dt = Math.max((p.t - prev.t) / 1000, 0.005);
      const spd = Math.hypot(p.x - prev.x, p.y - prev.y) / dt;
      if ($("hw-speed")) $("hw-speed").textContent = `${spd.toFixed(0)} px/s`;
      if ($("hw-pressure")) $("hw-pressure").textContent = clamp(0.95 - spd / 2200, 0.2, 0.98).toFixed(2);
      current.push(p);
      redraw();
    });
    window.addEventListener("pointerup", () => { drawing = false; });

    $("hw-clear-btn")?.addEventListener("click", () => { strokes = []; undone = []; redraw(); });
    $("hw-undo-btn")?.addEventListener("click", () => { if (strokes.length) undone.push(strokes.pop()); redraw(); });
    $("hw-redo-btn")?.addEventListener("click", () => { if (undone.length) strokes.push(undone.pop()); redraw(); });
    $("hw-export-btn")?.addEventListener("click", () => {
      const a = document.createElement("a");
      a.href = canvas.toDataURL("image/png");
      a.download = "aokira_handwriting.png";
      a.click();
    });
    $("hw-sim-btn")?.addEventListener("click", () => {
      const pts = [];
      for (let i = 0; i <= 50; i++) {
        pts.push({ x: 60 + i * 6, y: 125 + Math.sin(i * 0.28) * 35 });
      }
      strokes.push({ thickness: 3, pts });
      if ($("hw-ai-output")) $("hw-ai-output").textContent = "AOKIRA";
      redraw();
      toast("Simulated motion trace added");
    });
    $("hw-replay-btn")?.addEventListener("click", () => {
      const backup = [...strokes];
      let i = 0;
      strokes = [];
      redraw();
      const iv = setInterval(() => {
        if (i >= backup.length) { clearInterval(iv); return; }
        strokes.push(backup[i++]);
        redraw();
      }, 280);
    });
    redraw();
  }

  // =============================
  // LIP MOTION LAB
  // =============================
  let lipPlaying = true;
  function renderLipLab() {
    const oCanvas = $("lip-original-canvas");
    const tCanvas = $("lip-tracking-canvas");
    if (!oCanvas || !tCanvas || !lipPlaying) return;
    const t = simulationState.time;
    const opening = 0.2 + 0.7 * Math.abs(Math.sin(t * 2.6));
    const mw = 136 + 18 * Math.sin(t * 1.8);
    const mh = 22 + opening * 46;

    const oCtx = oCanvas.getContext("2d");
    oCtx.fillStyle = "#050b18";
    oCtx.fillRect(0, 0, oCanvas.width, oCanvas.height);
    oCtx.strokeStyle = "rgba(148,163,184,0.3)";
    oCtx.beginPath(); oCtx.ellipse(260, 140, 92, 112, 0, 0, Math.PI * 2); oCtx.stroke();
    oCtx.fillStyle = "rgba(244,114,182,0.28)";
    oCtx.beginPath(); oCtx.ellipse(260, 175, mw / 2, mh / 2, 0, 0, Math.PI * 2); oCtx.fill();

    const tCtx = tCanvas.getContext("2d");
    tCtx.fillStyle = "#030712";
    tCtx.fillRect(0, 0, tCanvas.width, tCanvas.height);
    drawGrid(tCtx, tCanvas.width, tCanvas.height, 36);
    const cx = 260, cy = 140;
    tCtx.strokeStyle = "#8b5cf6";
    tCtx.strokeRect(cx - mw / 2 - 18, cy - mh / 2 - 18, mw + 36, mh + 36);
    tCtx.strokeStyle = "#22d3ee";
    tCtx.lineWidth = 2;
    tCtx.beginPath();
    tCtx.ellipse(cx, cy, mw / 2, mh / 2, 0, 0, Math.PI * 2);
    tCtx.stroke();

    if ($("lip-width")) $("lip-width").textContent = `${mw.toFixed(1)} px`;
    if ($("lip-height")) $("lip-height").textContent = `${mh.toFixed(1)} px`;
    if ($("lip-ratio")) $("lip-ratio").textContent = (mh / mw).toFixed(2);
    if ($("lip-opening")) $("lip-opening").textContent = `${Math.round(opening * 100)}%`;
    if ($("lip-speed")) $("lip-speed").textContent = `${(opening * 48).toFixed(1)} px/s`;
    if ($("lip-freq")) $("lip-freq").textContent = "2.6 Hz";
    if ($("lip-conf")) $("lip-conf").textContent = `${simulationState.avgConfidence.toFixed(1)}%`;
  }

  function initLipLab() {
    $("lip-play-btn")?.addEventListener("click", () => { lipPlaying = true; });
    $("lip-pause-btn")?.addEventListener("click", () => { lipPlaying = false; });
    $("lip-reset-btn")?.addEventListener("click", () => { $("lip-phrase-output").textContent = "HELLO"; });
    $("lip-phrase-select")?.addEventListener("change", (e) => {
      if ($("lip-phrase-output")) $("lip-phrase-output").textContent = e.target.value;
    });
  }

  // =============================
  // SYNTHETIC PIN LAB
  // =============================
  function initPinLab() {
    const keyCoords = {
      1: [110, 60], 2: [260, 60], 3: [410, 60],
      4: [110, 125], 5: [260, 125], 6: [410, 125],
      7: [110, 190], 8: [260, 190], 9: [410, 190],
      0: [260, 250],
    };
    let touches = [];
    const canvas = $("pin-trajectory-canvas");
    const probCanvas = $("pin-prob-chart");

    function renderPin() {
      const disp = $("pin-display");
      if (disp) disp.textContent = touches.map((t) => t.d).join("").padEnd(4, "-");
      const log = $("pin-motion-log");
      if (log) {
        log.innerHTML = touches.map((t, i) => `<div>Touch #${i + 1} [${t.d}] &bull; X:${t.x} Y:${t.y} &bull; ${t.v.toFixed(1)} px/s</div>`).join("");
      }
      if (canvas) {
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#030712";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        drawGrid(ctx, canvas.width, canvas.height, 40);
        Object.entries(keyCoords).forEach(([k, [x, y]]) => {
          ctx.strokeStyle = "rgba(34,211,238,0.35)";
          ctx.strokeRect(x - 24, y - 18, 48, 36);
          ctx.fillStyle = "#94a3b8";
          ctx.font = "12px monospace";
          ctx.fillText(k, x - 4, y + 4);
        });
        if (touches.length) {
          ctx.strokeStyle = "#22d3ee";
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          touches.forEach((t, i) => (i === 0 ? ctx.moveTo(t.x, t.y) : ctx.lineTo(t.x, t.y)));
          ctx.stroke();
        }
      }
      if (probCanvas) {
        const ctx = probCanvas.getContext("2d");
        ctx.fillStyle = "#020611";
        ctx.fillRect(0, 0, probCanvas.width, probCanvas.height);
        for (let i = 0; i < 6; i++) {
          const val = touches.length ? 22 + ((i * 19 + touches.length * 13) % 62) : 15;
          ctx.fillStyle = "rgba(34,211,238,0.65)";
          ctx.fillRect(24 + i * 56, 130 - val, 36, val);
        }
      }
      let totalDist = 0;
      for (let i = 1; i < touches.length; i++) {
        totalDist += Math.hypot(touches[i].x - touches[i - 1].x, touches[i].y - touches[i - 1].y);
      }
      if ($("pin-dist-pat")) $("pin-dist-pat").textContent = `${totalDist.toFixed(1)} px`;
      if ($("pin-time-pat")) $("pin-time-pat").textContent = `${touches.length * 240} ms`;
      if ($("pin-dir-pat")) $("pin-dir-pat").textContent = touches.length > 1 ? "MULTI-VEC" : "—";
      if ($("pin-conf")) $("pin-conf").textContent = touches.length ? "89.4%" : "0.0%";
    }

    document.querySelectorAll("#pin-keypad [data-digit]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (touches.length >= 6) return;
        const d = btn.dataset.digit;
        const [x, y] = keyCoords[d];
        const prev = touches[touches.length - 1];
        const v = prev ? Math.hypot(x - prev.x, y - prev.y) * 4.1 : 120;
        touches.push({ d, x, y, v });
        renderPin();
      });
    });
    $("pin-clear-btn")?.addEventListener("click", () => { touches = []; renderPin(); });
    $("pin-run-btn")?.addEventListener("click", () => {
      touches = ["1", "5", "9", "0"].map((d, i) => ({ d, x: keyCoords[d][0], y: keyCoords[d][1], v: 180 + i * 42 }));
      renderPin();
      toast("Synthetic PIN trajectory generated");
    });
    renderPin();
  }

  // =============================
  // OBJECT MOTION LAB
  // =============================
  let objPlaying = true, objTrail = [], objPhase = 0;
  function renderObjectLab() {
    const oC = $("obj-original-canvas");
    const tC = $("obj-tracking-canvas");
    const trC = $("obj-trajectory-canvas");
    if (!oC || !tC || !trC || !objPlaying) return;
    objPhase += 0.03 * simulationState.speed;
    const x = 210 + 130 * Math.sin(objPhase);
    const y = 120 + 68 * Math.cos(objPhase * 1.6);
    objTrail.push({ x, y });
    if (objTrail.length > 70) objTrail.shift();

    const oCtx = oC.getContext("2d");
    oCtx.fillStyle = "#050b18"; oCtx.fillRect(0, 0, oC.width, oC.height);
    oCtx.fillStyle = "#3b82f6"; oCtx.beginPath(); oCtx.arc(x, y, 22, 0, Math.PI * 2); oCtx.fill();

    const tCtx = tC.getContext("2d");
    tCtx.fillStyle = "#030712"; tCtx.fillRect(0, 0, tC.width, tC.height);
    drawGrid(tCtx, tC.width, tC.height, 36);
    tCtx.strokeStyle = "#22d3ee"; tCtx.strokeRect(x - 28, y - 28, 56, 56);
    tCtx.fillStyle = "#22d3ee"; tCtx.beginPath(); tCtx.arc(x, y, 4, 0, Math.PI * 2); tCtx.fill();

    const trCtx = trC.getContext("2d");
    trCtx.fillStyle = "#030712"; trCtx.fillRect(0, 0, trC.width, trC.height);
    drawGrid(trCtx, trC.width, trC.height, 36);
    trCtx.strokeStyle = "#8b5cf6"; trCtx.lineWidth = 2; trCtx.beginPath();
    objTrail.forEach((p, i) => (i === 0 ? trCtx.moveTo(p.x, p.y) : trCtx.lineTo(p.x, p.y)));
    trCtx.stroke();

    if ($("obj-speed")) $("obj-speed").textContent = `${(120 + 40 * Math.abs(Math.cos(objPhase))).toFixed(1)} px/s`;
    if ($("obj-acc")) $("obj-acc").textContent = `${(Math.sin(objPhase) * 28).toFixed(1)} px/s²`;
    if ($("obj-dir")) $("obj-dir").textContent = `${Math.round((objPhase * 57.3) % 360)}°`;
    if ($("obj-center")) $("obj-center").textContent = `(${Math.round(x)}, ${Math.round(y)})`;
    if ($("obj-conf")) $("obj-conf").textContent = `${simulationState.avgConfidence.toFixed(1)}%`;
  }

  function initObjectLab() {
    $("obj-play-btn")?.addEventListener("click", () => { objPlaying = true; });
    $("obj-pause-btn")?.addEventListener("click", () => { objPlaying = false; });
    $("obj-reset-btn")?.addEventListener("click", () => { objTrail = []; objPhase = 0; });
    $("obj-sim-btn")?.addEventListener("click", () => { objPhase = Math.random() * 6.28; });
    $("obj-clear-btn")?.addEventListener("click", () => { objTrail = []; });
  }

  // =============================
  // DICE LAB (3D CSS + PROBABILITY)
  // =============================
  function initDiceLab() {
    const counts = [1, 1, 1, 1, 1, 1];
    const cube = $("dice-cube");
    const faceRots = {
      1: [0, 0], 2: [0, -90], 3: [-90, 0],
      4: [90, 0], 5: [0, 90], 6: [0, 180],
    };
    const trajCanvas = $("dice-trajectory-canvas");
    function drawDiceTraj(face) {
      if (!trajCanvas) return;
      const ctx = trajCanvas.getContext("2d");
      ctx.fillStyle = "#030712"; ctx.fillRect(0, 0, trajCanvas.width, trajCanvas.height);
      drawGrid(ctx, trajCanvas.width, trajCanvas.height, 36);
      ctx.strokeStyle = "#22d3ee"; ctx.lineWidth = 2; ctx.beginPath();
      for (let i = 0; i <= 40; i++) {
        const x = 30 + i * 11;
        const y = 195 - Math.abs(Math.sin(i * 0.25 + face)) * (130 - i * 2.4);
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    function updateBars() {
      const sum = counts.reduce((a, b) => a + b, 0);
      for (let f = 1; f <= 6; f++) {
        const pct = (counts[f - 1] / sum) * 100;
        if ($(`dice-bar-${f}`)) $(`dice-bar-${f}`).style.width = `${pct}%`;
        if ($(`dice-pct-${f}`)) $(`dice-pct-${f}`).textContent = `${pct.toFixed(1)}%`;
      }
    }
    $("dice-roll-btn")?.addEventListener("click", () => {
      const face = Math.floor(Math.random() * 6) + 1;
      counts[face - 1] += 1;
      const [rx, ry] = faceRots[face];
      if (cube) cube.style.transform = `rotateX(${rx + 720}deg) rotateY(${ry + 720}deg)`;
      if ($("dice-face-result")) $("dice-face-result").textContent = `FACE ${face} (SIM)`;
      if ($("dice-vel")) $("dice-vel").textContent = (4.2 + Math.random() * 3).toFixed(2);
      if ($("dice-acc")) $("dice-acc").textContent = (-9.8).toFixed(1);
      if ($("dice-rot")) $("dice-rot").textContent = `${rx}° / ${ry}°`;
      if ($("dice-col")) $("dice-col").textContent = String(2 + (face % 3));
      updateBars();
      drawDiceTraj(face);
    });
    $("dice-unknown-btn")?.addEventListener("click", () => {
      if ($("dice-face-result")) $("dice-face-result").textContent = "UNKNOWN";
      toast("Hidden dice face marked UNKNOWN");
    });
    $("dice-reset-btn")?.addEventListener("click", () => {
      counts.fill(1);
      updateBars();
      if ($("dice-face-result")) $("dice-face-result").textContent = "UNKNOWN";
      drawDiceTraj(1);
    });
    updateBars();
    drawDiceTraj(1);
  }

  // =============================
  // AUDIO / VOICE LAB
  // =============================
  function initAudioLab() {
    const canvas = $("audio-waveform-canvas");
    const player = $("audio-player");
    let mediaRecorder = null, chunks = [], audioCtx = null, analyser = null, audioUrl = null;

    function drawWave() {
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      const w = canvas.width, h = canvas.height;
      ctx.fillStyle = "#020611"; ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = "#22d3ee"; ctx.lineWidth = 2; ctx.beginPath();
      if (analyser) {
        const data = new Uint8Array(analyser.frequencyBinCount);
        analyser.getByteTimeDomainData(data);
        let sumSq = 0, peak = 0, zcr = 0;
        for (let i = 0; i < data.length; i++) {
          const v = (data[i] - 128) / 128;
          sumSq += v * v;
          peak = Math.max(peak, Math.abs(v));
          if (i > 0 && ((data[i - 1] - 128) * (data[i] - 128) < 0)) zcr++;
          const x = (i / data.length) * w;
          const y = h / 2 + v * (h * 0.42);
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
        const rms = Math.sqrt(sumSq / data.length);
        if ($("aud-amp")) $("aud-amp").textContent = rms.toFixed(3);
        if ($("aud-rms")) $("aud-rms").textContent = rms.toFixed(3);
        if ($("aud-peak")) $("aud-peak").textContent = peak.toFixed(3);
        if ($("aud-zcr")) $("aud-zcr").textContent = (zcr / data.length).toFixed(3);
        simulationState.audioSamples += 1;
      } else {
        for (let x = 0; x < w; x += 6) {
          const y = h / 2 + Math.sin(x * 0.03 + simulationState.time * 4) * 18;
          if (x === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      requestAnimationFrame(drawWave);
    }
    drawWave();

    $("audio-rec-btn")?.addEventListener("click", async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        updateTopStatus("mic", "ONLINE", "dot-online");
        audioCtx = new AudioContext();
        analyser = audioCtx.createAnalyser();
        audioCtx.createMediaStreamSource(stream).connect(analyser);
        chunks = [];
        mediaRecorder = new MediaRecorder(stream);
        mediaRecorder.ondataavailable = (e) => chunks.push(e.data);
        mediaRecorder.onstop = () => {
          const blob = new Blob(chunks, { type: "audio/webm" });
          audioUrl = URL.createObjectURL(blob);
          if (player) player.src = audioUrl;
          stream.getTracks().forEach((t) => t.stop());
        };
        mediaRecorder.start();
        toast("Recording started");
      } catch {
        updateTopStatus("mic", "ERROR", "dot-err");
        showAlert("Microphone permission denied.");
      }
    });
    $("audio-stop-btn")?.addEventListener("click", () => { mediaRecorder?.stop(); toast("Recording stopped"); });
    $("audio-play-btn")?.addEventListener("click", () => { player?.play(); });
    $("audio-dl-btn")?.addEventListener("click", () => {
      if (!audioUrl) return toast("No audio recorded");
      const a = document.createElement("a"); a.href = audioUrl; a.download = "aokira_audio.webm"; a.click();
    });
    $("audio-clear-btn")?.addEventListener("click", () => { if (player) player.src = ""; analyser = null; audioUrl = null; });
    $("audio-file-input")?.addEventListener("change", (e) => {
      const f = e.target.files[0];
      if (f && player) {
        audioUrl = URL.createObjectURL(f);
        player.src = audioUrl;
        toast(`Loaded ${f.name}`);
      }
    });
  }

  // =============================
  // CHESS MOTION LAB
  // =============================
  function initChessLab() {
    const boardEl = $("chess-board");
    if (!boardEl) return;
    const initSetup = [
      ["♜","♞","♝","♛","♚","♝","♞","♜"],
      ["♟","♟","♟","♟","♟","♟","♟","♟"],
      ["","","","","","","",""],
      ["","","","","","","",""],
      ["","","","","","","",""],
      ["","","","","","","",""],
      ["♙","♙","♙","♙","♙","♙","♙","♙"],
      ["♖","♘","♗","♕","♔","♗","♘","♖"],
    ];
    let board = initSetup.map((r) => [...r]);
    let selected = null, moves = [];
    const files = "ABCDEFGH";

    function render() {
      boardEl.innerHTML = "";
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const sq = document.createElement("div");
          sq.className = `chess-square ${(r + c) % 2 === 0 ? "light" : "dark"}`;
          if (selected && selected.r === r && selected.c === c) sq.classList.add("selected");
          sq.textContent = board[r][c];
          if (r === 7 || c === 7) {
            const coord = document.createElement("span");
            coord.className = "chess-coord";
            coord.textContent = `${files[c]}${8 - r}`;
            sq.appendChild(coord);
          }
          sq.addEventListener("click", () => {
            if (!selected && board[r][c]) {
              selected = { r, c };
            } else if (selected && (selected.r !== r || selected.c !== c)) {
              const piece = board[selected.r][selected.c];
              moves.push({ from: { ...selected }, to: { r, c }, piece, captured: board[r][c] });
              board[r][c] = piece;
              board[selected.r][selected.c] = "";
              selected = null;
              renderMoveList();
            } else {
              selected = null;
            }
            render();
          });
          boardEl.appendChild(sq);
        }
      }
    }
    function renderMoveList() {
      const list = $("chess-move-list");
      if (!list) return;
      list.innerHTML = moves.map((m, i) => `<li>Move #${i + 1}: ${m.piece} ${files[m.from.c]}${8 - m.from.r} &rarr; ${files[m.to.c]}${8 - m.to.r}</li>`).join("");
    }
    $("chess-undo-btn")?.addEventListener("click", () => {
      const last = moves.pop();
      if (!last) return;
      board[last.from.r][last.from.c] = last.piece;
      board[last.to.r][last.to.c] = last.captured;
      render(); renderMoveList();
    });
    $("chess-reset-btn")?.addEventListener("click", () => {
      board = initSetup.map((r) => [...r]); moves = []; selected = null;
      render(); renderMoveList();
    });
    $("chess-sim-btn")?.addEventListener("click", () => {
      if (board[6][4]) {
        moves.push({ from: { r: 6, c: 4 }, to: { r: 4, c: 4 }, piece: board[6][4], captured: "" });
        board[4][4] = board[6][4]; board[6][4] = "";
        render(); renderMoveList();
      }
    });
    $("chess-replay-btn")?.addEventListener("click", () => toast(`Replaying ${moves.length} move(s)`));
    render();
  }

  // =============================
  // INNOVATION & PREDICTION LAB
  // =============================
  function updateAnomalyCard(vel, acc, angle) {
    if ($("anom-acc")) $("anom-acc").textContent = Math.abs(acc) > 6 ? "ANOMALY" : "OK";
    if ($("anom-dir")) $("anom-dir").textContent = angle > 70 ? "WARNING" : "OK";
    if ($("anom-pause")) $("anom-pause").textContent = vel < 0.02 ? "WARNING" : "OK";
    if ($("anom-dev")) $("anom-dev").textContent = "OK";
    const status = Math.abs(acc) > 6 ? "ANOMALY" : angle > 70 ? "WARNING" : "NORMAL";
    const b = $("anomaly-status-badge");
    if (b) { b.textContent = status; b.className = `badge badge-${status.toLowerCase()}`; }
  }

  function drawInnovationPanels() {
    // 1. Fingerprint Radar
    const rc = $("fingerprint-radar-canvas");
    if (rc) {
      const ctx = rc.getContext("2d");
      const cx = rc.width / 2, cy = rc.height / 2, r = 95;
      ctx.fillStyle = "#030712"; ctx.fillRect(0, 0, rc.width, rc.height);
      const labels = ["Velocity", "Accel", "Direction", "Angle", "Timing", "Traj"];
      const vals = [0.78, 0.62, 0.85, 0.71, 0.68, 0.82];
      ctx.strokeStyle = "rgba(34,211,238,0.2)";
      for (let ring = 0.25; ring <= 1; ring += 0.25) {
        ctx.beginPath();
        labels.forEach((_, i) => {
          const a = (Math.PI * 2 * i) / labels.length - Math.PI / 2;
          const x = cx + Math.cos(a) * r * ring, y = cy + Math.sin(a) * r * ring;
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        });
        ctx.closePath(); ctx.stroke();
      }
      ctx.fillStyle = "rgba(34,211,238,0.25)";
      ctx.strokeStyle = "#22d3ee";
      ctx.beginPath();
      vals.forEach((v, i) => {
        const a = (Math.PI * 2 * i) / labels.length - Math.PI / 2;
        const x = cx + Math.cos(a) * r * v, y = cy + Math.sin(a) * r * v;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        ctx.fillStyle = "#e2e8f0"; ctx.font = "11px monospace";
        ctx.fillText(labels[i], cx + Math.cos(a) * (r + 18) - 20, cy + Math.sin(a) * (r + 18));
      });
      ctx.closePath(); ctx.fillStyle = "rgba(34,211,238,0.22)"; ctx.fill(); ctx.stroke();
    }

    // 2. Trajectory Predictor
    const pc = $("predictor-canvas");
    if (pc) {
      const ctx = pc.getContext("2d");
      ctx.fillStyle = "#030712"; ctx.fillRect(0, 0, pc.width, pc.height);
      drawGrid(ctx, pc.width, pc.height, 36);
      ctx.strokeStyle = "#22d3ee"; ctx.lineWidth = 2; ctx.beginPath();
      for (let i = 0; i <= 25; i++) {
        const x = 30 + i * 11, y = 160 - Math.sin(i * 0.22) * 65;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke();
      ctx.strokeStyle = "#f59e0b"; ctx.setLineDash([6, 4]); ctx.beginPath();
      for (let i = 25; i <= 38; i++) {
        const x = 30 + i * 11, y = 160 - Math.sin(i * 0.22) * 65 + (i - 25) * 1.4;
        if (i === 25) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.stroke(); ctx.setLineDash([]);
      if ($("pred-conf")) $("pred-conf").textContent = "87.4%";
      if ($("pred-err")) $("pred-err").textContent = "4.2 px";
      if ($("pred-error-badge")) $("pred-error-badge").textContent = "ERR: 4.2 px";
    }

    // 3. Motion Heatmap
    const hc = $("heatmap-canvas");
    if (hc) {
      const ctx = hc.getContext("2d");
      ctx.fillStyle = "#030712"; ctx.fillRect(0, 0, hc.width, hc.height);
      simulationState.trajectory.forEach((p) => {
        const g = ctx.createRadialGradient(p.x * hc.width, p.y * hc.height, 2, p.x * hc.width, p.y * hc.height, 36);
        g.addColorStop(0, "rgba(239,68,68,0.22)");
        g.addColorStop(0.5, "rgba(245,158,11,0.12)");
        g.addColorStop(1, "rgba(34,211,238,0)");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, hc.width, hc.height);
      });
    }

    // 4. Vector Field
    const vc = $("vector-field-canvas");
    if (vc) {
      const ctx = vc.getContext("2d");
      ctx.fillStyle = "#030712"; ctx.fillRect(0, 0, vc.width, vc.height);
      for (let x = 24; x < vc.width; x += 38) {
        for (let y = 24; y < vc.height; y += 38) {
          const a = Math.atan2(y - vc.height / 2, x - vc.width / 2) + simulationState.time * 0.4;
          ctx.strokeStyle = "#22d3ee";
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * 14, y + Math.sin(a) * 14); ctx.stroke();
        }
      }
    }
  }

  // =============================
  // GEOMETRY ENGINE
  // =============================
  let activeGeo = "distance";
  function drawGeometry() {
    const c = $("geometry-canvas");
    if (!c) return;
    const ctx = c.getContext("2d");
    const a = Number($("geo-param-a")?.value || 90);
    const b = Number($("geo-param-b")?.value || 120);
    const ang = Number($("geo-param-c")?.value || 45);
    const rot = Number($("geo-param-rot")?.value || 0);
    if ($("geo-val-a")) $("geo-val-a").textContent = a;
    if ($("geo-val-b")) $("geo-val-b").textContent = b;
    if ($("geo-val-c")) $("geo-val-c").textContent = ang;
    if ($("geo-val-rot")) $("geo-val-rot").textContent = `${rot}°`;

    ctx.fillStyle = "#030712"; ctx.fillRect(0, 0, c.width, c.height);
    drawGrid(ctx, c.width, c.height, 40);
    const cx = c.width / 2, cy = c.height / 2;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate((rot * Math.PI) / 180);
    ctx.strokeStyle = "#22d3ee"; ctx.lineWidth = 2.5;
    if (activeGeo === "circle") {
      ctx.beginPath(); ctx.arc(0, 0, a, 0, Math.PI * 2); ctx.stroke();
      $("geo-out-1").textContent = `Area: ${(Math.PI * a * a).toFixed(1)}`;
      $("geo-out-2").textContent = `Circ: ${(2 * Math.PI * a).toFixed(1)}`;
      $("geo-out-formula").textContent = "A = πr², C = 2πr";
    } else if (activeGeo === "polygon") {
      const sides = clamp(Math.round(ang / 30), 3, 12);
      ctx.beginPath();
      for (let i = 0; i < sides; i++) {
        const theta = (Math.PI * 2 * i) / sides;
        const x = Math.cos(theta) * a, y = Math.sin(theta) * a;
        if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath(); ctx.stroke();
      $("geo-out-1").textContent = `Sides: ${sides}`;
      $("geo-out-2").textContent = `Radius: ${a}`;
      $("geo-out-formula").textContent = "Regular n-gon";
    } else {
      ctx.beginPath();
      ctx.moveTo(-a / 2, b / 2); ctx.lineTo(a / 2, -b / 2);
      ctx.stroke();
      if (activeGeo === "triangle") {
        ctx.beginPath();
        ctx.moveTo(-a / 2, b / 2); ctx.lineTo(a / 2, -b / 2); ctx.lineTo(a / 2, b / 2); ctx.closePath(); ctx.stroke();
      }
      const dist = Math.hypot(a, b);
      $("geo-out-1").textContent = `d = ${dist.toFixed(2)}`;
      $("geo-out-2").textContent = `θ = ${ang}°`;
      $("geo-out-formula").textContent = "d = √(Δx² + Δy²)";
    }
    ctx.restore();
  }

  function initGeometryEngine() {
    document.querySelectorAll("#geo-tool-tabs [data-geo]").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("#geo-tool-tabs [data-geo]").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        activeGeo = btn.dataset.geo;
        drawGeometry();
      });
    });
    ["geo-param-a", "geo-param-b", "geo-param-c", "geo-param-rot"].forEach((id) => {
      $(id)?.addEventListener("input", drawGeometry);
    });
  }

  // =============================
  // ALGORITHM LAB
  // =============================
  function initAlgorithmLab() {
    const canvas = $("algorithm-canvas");
    const log = $("algo-steps-log");
    let arr = [], idx = 0, timer = null, algo = "sorting";

    function resetArr() {
      arr = Array.from({ length: 18 }, () => Math.floor(20 + Math.random() * 190));
      idx = 0;
      if (log) log.textContent = "Ready. Press START or STEP.";
      draw();
    }
    function draw() {
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#030712"; ctx.fillRect(0, 0, canvas.width, canvas.height);
      const bw = canvas.width / arr.length;
      arr.forEach((v, i) => {
        ctx.fillStyle = i === idx ? "#f59e0b" : "#22d3ee";
        ctx.fillRect(i * bw + 4, canvas.height - v - 16, bw - 8, v);
      });
    }
    function step() {
      if (algo === "sorting") {
        if (idx < arr.length - 1) {
          for (let j = idx + 1; j < arr.length; j++) {
            if (arr[j] < arr[idx]) [arr[idx], arr[j]] = [arr[j], arr[idx]];
          }
          idx++;
          if (log) log.textContent = `Pass ${idx}: sorted index ${idx - 1}`;
        } else {
          clearInterval(timer);
          if ($("algo-status-text")) $("algo-status-text").textContent = "COMPLETED";
        }
      } else {
        idx = (idx + 1) % arr.length;
        if (log) log.textContent = `[${algo.toUpperCase()}] inspecting index ${idx} (value=${arr[idx]})`;
      }
      draw();
    }
    document.querySelectorAll("#algo-tabs [data-algo]").forEach((btn) => {
      btn.addEventListener("click", () => {
        document.querySelectorAll("#algo-tabs [data-algo]").forEach((b) => b.classList.remove("active"));
        btn.classList.add("active");
        algo = btn.dataset.algo;
        resetArr();
      });
    });
    $("algo-start-btn")?.addEventListener("click", () => { clearInterval(timer); timer = setInterval(step, 280); });
    $("algo-step-btn")?.addEventListener("click", step);
    $("algo-reset-btn")?.addEventListener("click", () => { clearInterval(timer); resetArr(); });
    $("algo-rand-btn")?.addEventListener("click", resetArr);
    resetArr();
  }

  // =============================
  // AI RECONSTRUCTION PIPELINE
  // =============================
  function initAIPipeline() {
    $("ai-run-pipeline-btn")?.addEventListener("click", async () => {
      const nodes = document.querySelectorAll("#ai-pipeline-flow .pflow-node");
      nodes.forEach((n) => n.classList.remove("active"));
      for (let i = 0; i < nodes.length; i++) {
        nodes[i].classList.add("active");
        await new Promise((r) => setTimeout(r, 260));
      }
      const res = await analyzeWithAI("AI_RECONSTRUCTION", { frames: simulationState.frame, events: simulationState.motionEvents });
      if ($("res-id")) $("res-id").textContent = res.id;
      if ($("res-frames")) $("res-frames").textContent = simulationState.frame;
      if ($("res-events")) $("res-events").textContent = simulationState.motionEvents;
      if ($("res-avg-conf")) $("res-avg-conf").textContent = `${simulationState.avgConfidence.toFixed(1)}%`;
      if ($("res-proc")) $("res-proc").textContent = `${simulationState.procMs.toFixed(1)} ms`;
      if ($("res-ai-interp")) $("res-ai-interp").textContent = res.interpretation;
      saveHistory("AI Reconstruction", "simulation_stream.virtual", simulationState.avgConfidence, res.interpretation);
      toast("Pipeline completed (Simulation Mode)");
    });
  }

  // =============================
  // HISTORY & SETTINGS
  // =============================
  function saveHistory(type, filename, confidence, result) {
    try {
      const list = JSON.parse(localStorage.getItem(STORAGE_KEYS.history) || "[]");
      list.unshift({
        id: `AOK-SIM-${String(list.length + 1).padStart(4, "0")}`,
        type, filename,
        timestamp: new Date().toLocaleString("id-ID"),
        confidence: `${Number(confidence).toFixed(1)}%`,
        result,
      });
      localStorage.setItem(STORAGE_KEYS.history, JSON.stringify(list.slice(0, 50)));
    } catch { /* ignore storage quota errors */ }
  }

  function renderHistory() {
    const tbody = $("history-tbody");
    if (!tbody) return;
    const list = JSON.parse(localStorage.getItem(STORAGE_KEYS.history) || "[]");
    tbody.innerHTML = list.length ? list.map((h) => `
      <tr>
        <td>${h.id}</td><td>${h.type}</td><td>${h.filename}</td>
        <td>${h.timestamp}</td><td>${h.confidence}</td><td>${h.result}</td>
        <td><button class="btn btn-sm" type="button" data-open-hist="1">OPEN</button></td>
      </tr>`).join("") : `<tr><td colspan="7" style="color:var(--text-dim)">Belum ada riwayat analisis tersimpan.</td></tr>`;
    tbody.querySelectorAll("[data-open-hist]").forEach((b) => b.addEventListener("click", () => switchView("ai-reconstruction")));
  }

  function initSettings() {
    const bind = (id, key, prop = "checked") => {
      $(id)?.addEventListener("change", (e) => {
        simulationState.settings[key] = prop === "checked" ? e.target.checked : e.target.value;
        saveSettings();
        applySettingsToUI();
      });
    };
    bind("set-sim-mode", "simMode");
    bind("set-ai-mode", "aiMode");
    bind("set-sensitivity", "sensitivity", "value");
    bind("set-conf-threshold", "confThreshold", "value");
    bind("set-fps", "fps", "value");
    bind("set-quality", "quality", "value");
    bind("set-grid", "grid");
    bind("set-particles", "particles");
    bind("set-glow", "glow");
    bind("set-animations", "animations");
    bind("set-dark-mode", "darkMode");
    bind("set-reduced-motion", "reducedMotion");

    $("api-save-btn")?.addEventListener("click", () => {
      simulationState.settings.endpoint = $("api-endpoint-input").value.trim();
      simulationState.settings.modelName = $("api-model-input").value.trim();
      saveSettings();
      initializeAI({ endpoint: simulationState.settings.endpoint, enabled: Boolean(simulationState.settings.endpoint) });
      toast("Adapter config saved locally");
    });
    $("api-test-btn")?.addEventListener("click", async () => {
      const r = await analyzeWithAI("ADAPTER_TEST", { ping: true });
      toast(r.simulated ? "SIMULATION MODE active" : "AI adapter connected");
    });
    $("settings-reset-btn")?.addEventListener("click", () => {
      simulationState.settings = { ...DEFAULT_SETTINGS };
      saveSettings();
      applySettingsToUI();
      toast("Settings reset to defaults");
    });
    $("history-clear-btn")?.addEventListener("click", () => {
      localStorage.removeItem(STORAGE_KEYS.history);
      renderHistory();
      toast("History cleared");
    });
    $("pred-run-btn")?.addEventListener("click", () => { drawInnovationPanels(); toast("Innovation panels updated"); });
  }

  // =============================
  // BOOTSTRAP
  // =============================
  function boot() {
    applySettingsToUI();
    runLoadingSequence();
    initBackgroundCanvas();
    initNavigation();
    initTimelineAndExports();
    initVideoUploads();
    initHandwritingLab();
    initLipLab();
    initPinLab();
    initObjectLab();
    initDiceLab();
    initAudioLab();
    initChessLab();
    initGeometryEngine();
    initAlgorithmLab();
    initAIPipeline();
    initSettings();
    initializeAI();
    logTerminal("Initializing tracking engine...");
    logTerminal("Loading geometry module...");
    logTerminal("Canvas initialized.");
    logTerminal("Simulation engine ready.", "ok");
    logTerminal("AI adapter waiting...", "warn");
    logTerminal("System ready.", "ok");
    requestAnimationFrame(mainLoop);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
