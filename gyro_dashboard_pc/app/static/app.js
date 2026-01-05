(() => {
  // ---------- UI refs ----------
  const elX = document.getElementById("x");
  const elY = document.getElementById("y");
  const elZ = document.getElementById("z");
  const elWsState = document.getElementById("wsState");
  const elRateHz = document.getElementById("rateHz");

  const inpWindowSec = document.getElementById("windowSec");
  const inpMaxFps = document.getElementById("maxFps");
  const btnPause = document.getElementById("btnPause");
  const btnClear = document.getElementById("btnClear");
  const btnResetZoom = document.getElementById("btnResetZoom");

  // ---------- State ----------
  let isPaused = false;
  let userZoomed = false;

  // time base
  let t0Sec = null; // first sample time in seconds (relative base)

  // data buffers
  const xs = []; // {x: timeSec, y: value}
  const ys = [];
  const zs = [];

  // incoming message rate estimation
  const msgTimes = []; // performance.now() timestamps (ms)

  // chart redraw throttling
  let lastDrawMs = 0;

  function nowMs() { return performance.now(); }

  function setWsState(text, ok) {
    elWsState.textContent = text;
    elWsState.className = ok ? "ok" : "bad";
  }

  function format2(v) {
    if (typeof v !== "number" || Number.isNaN(v)) return "-";
    return v.toFixed(2);
  }

  function getWindowSec() {
    const v = parseFloat(inpWindowSec.value);
    return Number.isFinite(v) && v > 0 ? v : 20;
  }

  function getMaxFps() {
    const v = parseFloat(inpMaxFps.value);
    return Number.isFinite(v) && v > 0 ? v : 20;
  }

  function clearData() {
    xs.length = 0; ys.length = 0; zs.length = 0;
    t0Sec = null;
    userZoomed = false;
    chart.resetZoom();
    chart.update("none");
  }

  // ---------- Chart ----------
  const ctx = document.getElementById("gyroChart");

  const chart = new Chart(ctx, {
    type: "line",
    data: {
      datasets: [
        { label: "X", data: xs, parsing: false, pointRadius: 0, borderWidth: 1 },
        { label: "Y", data: ys, parsing: false, pointRadius: 0, borderWidth: 1 },
        { label: "Z", data: zs, parsing: false, pointRadius: 0, borderWidth: 1 },
      ],
    },
    options: {
      animation: false,
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: "nearest", intersect: false },
      scales: {
        x: {
          type: "linear",
          title: { display: true, text: "Time (sec, relative)" },
        },
        y: {
          title: { display: true, text: "Gyro (deg/sec)" },
        },
      },
      plugins: {
        tooltip: {
          enabled: true,
          callbacks: {
            title: (items) => {
              if (!items || !items.length) return "";
              return `t = ${items[0].parsed.x.toFixed(3)} s`;
            },
            label: (item) => `${item.dataset.label}: ${item.parsed.y.toFixed(3)}`
          }
        },
        legend: { display: true },
        zoom: {
          pan: {
            enabled: true,
            mode: "x",
            modifierKey: "ctrl",
            onPanComplete: () => { userZoomed = true; },
          },
          zoom: {
            wheel: { enabled: true },
            pinch: { enabled: true },
            mode: "x",
            onZoomComplete: () => { userZoomed = true; },
          }
        }
      }
    },
  });

  // ---------- Controls ----------
  btnPause.addEventListener("click", () => {
    isPaused = !isPaused;
    btnPause.textContent = isPaused ? "Resume" : "Pause";
  });

  btnClear.addEventListener("click", () => clearData());

  btnResetZoom.addEventListener("click", () => {
    chart.resetZoom();
    userZoomed = false;
    chart.update("none");
  });

  // ---------- WebSocket ----------
  const wsUrl = `ws://${location.host}/ws/gyro`;
  const ws = new WebSocket(wsUrl);

  ws.onopen = () => setWsState("OPEN", true);
  ws.onclose = () => setWsState("CLOSED", false);
  ws.onerror = () => setWsState("ERROR", false);

  ws.onmessage = (event) => {
    
    if (isPaused) {
        // still allow hover & zoom
        chart.update("none");
        return;
        }


    let d;
    try { d = JSON.parse(event.data); }
    catch { return; }

    // Update numeric display
    const xVal = Number(d.x);
    const yVal = Number(d.y);
    const zVal = Number(d.z);

    elX.textContent = format2(xVal);
    elY.textContent = format2(yVal);
    elZ.textContent = format2(zVal);

    // Rate calculation
    const tNow = nowMs();
    msgTimes.push(tNow);
    // keep last 2 seconds
    const cutoff = tNow - 2000;
    while (msgTimes.length && msgTimes[0] < cutoff) msgTimes.shift();
    // msgs per second (approx)
    const hz = msgTimes.length / 2.0;
    elRateHz.textContent = hz.toFixed(1);

    // Time base (start from zero)
    // Prefer sender monotonic timestamp if provided
    let sampleSec;
    if (typeof d.t_ns === "number") {
      const tSenderSec = d.t_ns / 1e9;
      if (t0Sec === null) t0Sec = tSenderSec;
      sampleSec = tSenderSec - t0Sec;
    } else {
      // fallback to browser time
      const tBrowserSec = tNow / 1000.0;
      if (t0Sec === null) t0Sec = tBrowserSec;
      sampleSec = tBrowserSec - t0Sec;
    }

    // Push points
    xs.push({ x: sampleSec, y: xVal });
    ys.push({ x: sampleSec, y: yVal });
    zs.push({ x: sampleSec, y: zVal });

    // Trim to window unless user zoomed/panned
    if (!userZoomed) {
      const win = getWindowSec();
      const minT = sampleSec - win;

      while (xs.length && xs[0].x < minT) xs.shift();
      while (ys.length && ys[0].x < minT) ys.shift();
      while (zs.length && zs[0].x < minT) zs.shift();

      // keep x axis following the window
      chart.options.scales.x.min = Math.max(0, sampleSec - win);
      chart.options.scales.x.max = Math.max(win, sampleSec);
    }

    // Redraw throttled by Max FPS
    const maxFps = getMaxFps();
    const minFrameMs = 1000 / maxFps;
    if (tNow - lastDrawMs >= minFrameMs) {
      lastDrawMs = tNow;
      chart.update("none");
    }
  };

  // Optional: send a ping every 5s to keep connection warm (mostly useful on some networks)
  // setInterval(() => { try { ws.send(JSON.stringify({ type: "ping", t: Date.now() })); } catch {} }, 5000);
})();
