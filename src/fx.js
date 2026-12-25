/* Scroll and motion effects: back-to-top ring, particle portrait, eclipse,
   horizontal accordion, spiral gallery, dock reveal. Vanilla, no dependencies. */
const RM = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (t) => t * t * (3 - 2 * t);
const $ = (s, r = document) => r.querySelector(s);
const dprOf = () => Math.min(window.devicePixelRatio || 1, 2);

/* run a loop only while an element is on screen */
function whileVisible(el, tick, margin = "120px") {
  let on = false, raf = 0, last = 0;
  const frame = (t) => {
    if (!on) return;
    tick(t, t - last);
    last = t;
    raf = requestAnimationFrame(frame);
  };
  const io = new IntersectionObserver(([e]) => {
    const was = on;
    on = e.isIntersecting;
    if (on && !was) { last = performance.now(); raf = requestAnimationFrame(frame); }
    if (!on) cancelAnimationFrame(raf);
  }, { rootMargin: margin });
  io.observe(el);
  return () => { on = false; cancelAnimationFrame(raf); io.disconnect(); };
}

/* ---------- 1. back to top, with a scroll progress ring ---------- */
function backToTop() {
  const b = document.createElement("button");
  b.type = "button";
  b.className = "btt";
  b.setAttribute("aria-label", "Back to top");
  b.innerHTML =
    '<svg viewBox="0 0 48 48" aria-hidden="true"><circle class="bt-track" cx="24" cy="24" r="21"/><circle class="bt-ring" cx="24" cy="24" r="21"/></svg>' +
    '<svg class="bt-arr" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 19V6M6 11l6-6 6 6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  document.body.appendChild(b);
  const ring = $(".bt-ring", b);
  const C = 2 * Math.PI * 21;
  ring.style.strokeDasharray = C;
  let mx = 0, my = 0, tx = 0, ty = 0, near = false;
  const upd = () => {
    const max = document.documentElement.scrollHeight - innerHeight;
    const p = max > 0 ? clamp(scrollY / max, 0, 1) : 0;
    ring.style.strokeDashoffset = C * (1 - p);
    b.classList.toggle("on", scrollY > innerHeight * 0.7);
  };
  addEventListener("scroll", upd, { passive: true });
  addEventListener("resize", upd);
  upd();
  b.addEventListener("click", () => scrollTo({ top: 0, behavior: RM ? "auto" : "smooth" }));
  if (!RM && matchMedia("(hover:hover)").matches) {
    addEventListener("pointermove", (e) => {
      const r = b.getBoundingClientRect();
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const dx = e.clientX - cx, dy = e.clientY - cy;
      const d = Math.hypot(dx, dy);
      near = d < 90;
      mx = near ? dx * 0.28 : 0;
      my = near ? dy * 0.28 : 0;
    }, { passive: true });
    let last = 0;
    const loop = (now) => {
      const k = 1 - Math.pow(0.82, last && now ? Math.min(3, (now - last) * 0.06) : 1); last = now || 0;
      tx += (mx - tx) * k; ty += (my - ty) * k;
      b.style.setProperty("--tx", tx.toFixed(2) + "px");
      b.style.setProperty("--ty", ty.toFixed(2) + "px");
      requestAnimationFrame(loop);
    };
    loop();
  }
}

/* ---------- 2. dock hides on the way down, returns on the way up ---------- */
function dockReveal() {
  const d = $("#dock");
  if (!d || RM) return;
  let lastY = scrollY, hidden = false;
  addEventListener("scroll", () => {
    const y = scrollY, dy = y - lastY;
    if (Math.abs(dy) < 6) return;
    const hide = dy > 0 && y > 480;
    if (hide !== hidden && !d.matches(":hover, :focus-within")) {
      hidden = hide;
      d.classList.toggle("dock-away", hide);
    } else if (!hide && hidden) {
      hidden = false;
      d.classList.remove("dock-away");
    }
    lastY = y;
  }, { passive: true });
  d.addEventListener("focusin", () => { hidden = false; d.classList.remove("dock-away"); });
}

/* ---------- 3. particle portrait, built from the ASCII portrait ---------- */
function portrait() {
  const fig = $("#asc"), pre = fig && $(".a1", fig);
  if (!fig || !pre) return;
  const lines = pre.textContent.split("\n");
  const rows = lines.length;
  const cols = Math.max(...lines.map((l) => l.length));
  const WGT = { "@": 1, "%": 0.92, "#": 0.84, "*": 0.64, "+": 0.52, "=": 0.44, "-": 0.32, ":": 0.24, ".": 0.16, ",": 0.2, "'": 0.2, "`": 0.2 };
  const pts = [];
  for (let r = 0; r < rows; r++) {
    const l = lines[r];
    for (let c = 0; c < l.length; c++) {
      const ch = l[c];
      if (ch === " ") continue;
      const w = WGT[ch] ?? 0.5;
      pts.push({ hx: (c + 0.5) / cols, hy: (r + 0.5) / rows, w });
    }
  }
  const cv = document.createElement("canvas");
  cv.className = "asc-cv";
  cv.setAttribute("role", "img");
  cv.setAttribute("aria-label", "Particle portrait of Raiyaan");
  fig.appendChild(cv);
  const ctx = cv.getContext("2d");
  let W = 0, H = 0, dpr = 1;
  const n = pts.length;
  const X = new Float32Array(n), Y = new Float32Array(n), VX = new Float32Array(n), VY = new Float32Array(n);
  const HX = new Float32Array(n), HY = new Float32Array(n), WT = new Float32Array(n), RS = new Float32Array(n);
  const size = () => {
    const r = fig.getBoundingClientRect();
    W = Math.max(1, r.width); H = Math.max(1, r.height); dpr = dprOf();
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cv.style.width = W + "px"; cv.style.height = H + "px";
    for (let i = 0; i < n; i++) { HX[i] = pts[i].hx * W; HY[i] = pts[i].hy * H; }
  };
  size();
  for (let i = 0; i < n; i++) {
    WT[i] = pts[i].w; RS[i] = Math.random();
    X[i] = Math.random() * W; Y[i] = Math.random() * H * 1.2 - H * 0.1;
    if (RM) { X[i] = HX[i]; Y[i] = HY[i]; }
  }
  addEventListener("resize", () => { size(); if (RM) draw(0); });
  let px = -9999, py = -9999, started = false, t0 = 0;
  fig.addEventListener("pointermove", (e) => {
    const r = cv.getBoundingClientRect();
    px = e.clientX - r.left; py = e.clientY - r.top;
  }, { passive: true });
  fig.addEventListener("pointerleave", () => { px = py = -9999; });
  const draw = (time) => {
    const cell = W / cols;
    const R = Math.max(60, W * 0.12);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const k = started ? 0.06 : 0, damp = 0.82;
    const cool = [], warm = [];
    for (let i = 0; i < n; i++) {
      if (!RM && started) {
        const age = (time - t0) / 1000 - HY[i] / H * 0.9;
        if (age > 0) {
          let ax = (HX[i] - X[i]) * k, ay = (HY[i] - Y[i]) * k;
          const dx = X[i] - px, dy = Y[i] - py, d2 = dx * dx + dy * dy;
          if (d2 < R * R) {
            const d = Math.sqrt(d2) || 1, f = (1 - d / R);
            ax += (dx / d) * f * 2.1; ay += (dy / d) * f * 2.1;
          }
          VX[i] = (VX[i] + ax) * damp; VY[i] = (VY[i] + ay) * damp;
          X[i] += VX[i]; Y[i] += VY[i];
        }
      }
      const off = Math.abs(X[i] - HX[i]) + Math.abs(Y[i] - HY[i]);
      (off > cell * 1.6 ? warm : cool).push(i);
    }
    const rad = (i) => cell * (0.22 + 0.5 * WT[i]);
    ctx.fillStyle = "rgba(36,35,31,.9)";
    ctx.beginPath();
    for (const i of cool) { const r = rad(i); ctx.moveTo(X[i] + r, Y[i]); ctx.arc(X[i], Y[i], r, 0, 6.2832); }
    ctx.fill();
    ctx.fillStyle = "rgba(212,103,45,.95)";
    ctx.beginPath();
    for (const i of warm) { const r = rad(i) * 1.1; ctx.moveTo(X[i] + r, Y[i]); ctx.arc(X[i], Y[i], r, 0, 6.2832); }
    ctx.fill();
  };
  fig.classList.add("is-particles");
  if (RM) { draw(0); return; }
  const io = new IntersectionObserver(([e]) => { if (e.isIntersecting && !started) { started = true; t0 = performance.now(); } }, { threshold: 0.25 });
  io.observe(fig);
  whileVisible(fig, (t) => draw(t));
}

/* ---------- 4. eclipse: a ring of dots that pulls into streaks of light as you scroll ---------- */
function eclipse() {
  const host = $("#ecl"), sec = $("#contact");
  if (!host || !sec) return;
  const cv = $("canvas", host), ctx = cv.getContext("2d");
  let S = 0, dpr = 1;
  const N = 2400;
  const A = new Float32Array(N), D = new Float32Array(N), L = new Float32Array(N), Z = new Float32Array(N), AL = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    A[i] = Math.random() * 6.2832;
    const u = Math.random();
    D[i] = Math.pow(u, 2.3);              /* most dots hug the rim */
    L[i] = 0.35 + Math.random() * 1.05;   /* streak length factor */
    Z[i] = 0.5 + Math.random() * 1.3;     /* dot size */
    AL[i] = 0.35 + Math.random() * 0.65;
  }
  const size = () => {
    const r = host.getBoundingClientRect();
    S = Math.max(1, Math.min(r.width, r.height)); dpr = dprOf();
    cv.width = Math.round(r.width * dpr); cv.height = Math.round(r.height * dpr);
    cv.style.width = r.width + "px"; cv.style.height = r.height + "px";
  };
  size();
  addEventListener("resize", size);
  const prog = () => {
    const r = sec.getBoundingClientRect();
    return clamp((innerHeight - r.top) / (innerHeight + r.height * 0.55), 0, 1);
  };
  const draw = (time) => {
    const w = cv.width / dpr, h = cv.height / dpr;
    const p = prog();
    const s = RM ? 0.25 : smooth(clamp((p - 0.3) / 0.6, 0, 1));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const cx = w / 2, cy = h / 2, R = S * 0.15;
    const spin = RM ? 0 : time * 0.00006;
    ctx.lineCap = "round";
    /* faint halo */
    const g = ctx.createRadialGradient(cx, cy, R * 0.9, cx, cy, R * (1.7 + s * 0.8));
    g.addColorStop(0, "rgba(212,103,45," + (0.1 + s * 0.12) + ")");
    g.addColorStop(1, "rgba(212,103,45,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    /* dots become streaks */
    for (let pass = 0; pass < 2; pass++) {
      ctx.beginPath();
      for (let i = 0; i < N; i++) {
        if ((i & 1) !== pass) continue;
        const a = A[i] + spin;
        const r0 = R * (1.02 + D[i] * 0.95);
        const len = Math.min(s * L[i] * R * (0.5 + (1 - D[i]) * 1.7), S * 0.49 - r0);
        const ca = Math.cos(a), sa = Math.sin(a);
        ctx.moveTo(cx + ca * r0, cy + sa * r0);
        ctx.lineTo(cx + ca * (r0 + len + 0.01), cy + sa * (r0 + len + 0.01));
      }
      ctx.lineWidth = pass ? 1.1 + s * 0.2 : 1.9 - s * 0.7;
      ctx.strokeStyle = pass ? "rgba(36,35,31," + (0.4 - s * 0.14) + ")" : "rgba(212,103,45," + (0.38 + s * 0.12) + ")";
      ctx.stroke();
    }
    /* the moon */
    ctx.fillStyle = "#f3f0e8";
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, 6.2832); ctx.fill();
    ctx.strokeStyle = "rgba(36,35,31," + (0.28 + s * 0.45) + ")";
    ctx.lineWidth = 1.2;
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, 6.2832); ctx.stroke();
  };
  if (RM) { draw(0); addEventListener("resize", () => draw(0)); return; }
  whileVisible(host, (t) => draw(t), "200px");
}

/* ---------- 5. horizontal accordion for the off-screen roles ---------- */
function accordion() {
  const box = $(".off");
  if (!box) return;
  const items = [...box.children];
  box.classList.add("acc");
  const set = (i) => items.forEach((el, k) => {
    el.classList.toggle("on", k === i);
    el.setAttribute("aria-expanded", k === i ? "true" : "false");
  });
  items.forEach((el, i) => {
    el.tabIndex = 0;
    el.setAttribute("role", "button");
    const num = document.createElement("i");
    num.className = "acc-n";
    num.textContent = String(i + 1).padStart(2, "0");
    el.prepend(num);
    el.dataset.k = ($('.k', el) || {}).textContent || '';
    el.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") set(i); });
    el.addEventListener("focus", () => set(i));
    el.addEventListener("click", () => set(i));
    el.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); items[(i + 1) % items.length].focus(); }
      if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); items[(i - 1 + items.length) % items.length].focus(); }
    });
  });
  set(0);
}

/* ---------- 6. a small rotating 3D wireframe in each opened panel ---------- */
function mk() { return { v: [], e: [] }; }
function addPrism(m, pts, y0, y1) {          /* pts: [x,z] ring, extruded along y */
  const n = pts.length, b = m.v.length;
  pts.forEach(([x, z]) => m.v.push([x, y0, z]));
  pts.forEach(([x, z]) => m.v.push([x, y1, z]));
  for (let i = 0; i < n; i++) { m.e.push([b + i, b + (i + 1) % n], [b + n + i, b + n + (i + 1) % n], [b + i, b + n + i]); }
}
function addBox(m, cx, cy, cz, sx, sy, sz) {
  const b = m.v.length;
  for (const dx of [-1, 1]) for (const dy of [-1, 1]) for (const dz of [-1, 1]) m.v.push([cx + dx * sx, cy + dy * sy, cz + dz * sz]);
  [[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]].forEach(([a, c]) => m.e.push([b + a, b + c]));
}
const ngon = (n, r, x = 0, z = 0) => Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * 6.2832) * r, z + Math.sin(i / n * 6.2832) * r]);
const MODELS = {
  net() {                                  /* AI: a small neural network */
    const m = mk(), L = [3, 5, 5, 3], idx = [];
    L.forEach((c, li) => { idx.push([]); for (let k = 0; k < c; k++) { idx[li].push(m.v.length); m.v.push([(li - 1.5) * 0.95, 0, (k - (c - 1) / 2) * 0.62]); } });
    for (let li = 0; li < L.length - 1; li++) for (const a of idx[li]) for (const b of idx[li + 1]) m.e.push([a, b]);
    m.dots = true; return m;
  },
  hike() {                                 /* mountain range as a wire grid */
    const m = mk(), N = 15, peaks = [[-0.7, -0.2, 1.5, 0.55], [0.6, 0.35, 1.2, 0.5], [0.1, -0.8, 0.8, 0.4], [-1.1, 0.9, 0.6, 0.35]];
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const x = (i / (N - 1) - 0.5) * 3.4, z = (j / (N - 1) - 0.5) * 3.4;
      let h = 0; peaks.forEach(([px, pz, ph, pr]) => { h += ph * Math.exp(-((x - px) ** 2 + (z - pz) ** 2) / (pr * pr)); });
      m.v.push([x, 0.55 - h, z]);
    }
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) { if (i < N - 1) m.e.push([i * N + j, (i + 1) * N + j]); if (j < N - 1) m.e.push([i * N + j, i * N + j + 1]); }
    return m;
  },
  chain() {                                /* blockchain: linked blocks */
    const m = mk();
    for (let i = 0; i < 4; i++) addBox(m, (i - 1.5) * 1.15, 0, 0, 0.36, 0.36, 0.36);
    for (let i = 0; i < 3; i++) { const a = i * 8, b = (i + 1) * 8; m.e.push([a + 7, b + 0], [a + 5, b + 2], [a + 3, b + 4].map((x) => x), [a + 1, b + 6]); }
    m.e = m.e.filter((e) => e.length === 2);
    return m;
  },
  city() {                                 /* real estate: a block of buildings */
    const m = mk(), B = [[-1.1, -0.6, 0.3, 1.2], [-0.35, 0.2, 0.32, 0.8], [0.4, -0.5, 0.3, 1.5], [1.1, 0.3, 0.3, 0.6], [0.2, 0.9, 0.28, 0.5], [-0.9, 0.8, 0.26, 0.45]];
    B.forEach(([x, z, s, h]) => addBox(m, x, 0.8 - h, z, s, h, s));
    addBox(m, 0, 0.82, 0, 1.7, 0.01, 1.4);
    return m;
  },
  globe() {                                /* Model UN: a globe */
    const m = mk(), S = 28;
    for (const lat of [-60, -30, 0, 30, 60]) { const b = m.v.length, r = Math.cos(lat * Math.PI / 180) * 1.25, y = Math.sin(lat * Math.PI / 180) * 1.25; for (let i = 0; i < S; i++) m.v.push([Math.cos(i / S * 6.2832) * r, y, Math.sin(i / S * 6.2832) * r]); for (let i = 0; i < S; i++) m.e.push([b + i, b + (i + 1) % S]); }
    for (let k = 0; k < 6; k++) { const b = m.v.length, a = k / 6 * Math.PI; for (let i = 0; i < S; i++) { const t = i / S * 6.2832; m.v.push([Math.cos(t) * 1.25 * Math.cos(a), Math.sin(t) * 1.25, Math.cos(t) * 1.25 * Math.sin(a)]); } for (let i = 0; i < S; i++) m.e.push([b + i, b + (i + 1) % S]); }
    return m;
  },
  circle() {                               /* focus group: people around a table */
    const m = mk(), n = 8;
    addPrism(m, ngon(24, 0.8), 0.1, 0.2);
    for (let i = 0; i < n; i++) { const a = i / n * 6.2832, x = Math.cos(a) * 1.45, z = Math.sin(a) * 1.45, b = m.v.length; addPrism(m, ngon(6, 0.2, x, z), -0.1, 0.35); m.e.push([b, b]); }
    m.e = m.e.filter((e) => e[0] !== e[1]);
    return m;
  },
  gym() {                                  /* dumbbell */
    const m = mk();
    for (const side of [-1, 1]) { addPrism(m, ngon(10, 0.75, 0, 0).map(([a, b]) => [a, b]), 0, 0); }
    m.v.length = 0; m.e.length = 0;
    const rot = (pts, x) => pts.map(([a, b]) => [a, b]);
    const ring = (x, r, w) => { const b = m.v.length, n = 10; for (let i = 0; i < n; i++) { const a = i / n * 6.2832; m.v.push([x - w, Math.cos(a) * r, Math.sin(a) * r]); } for (let i = 0; i < n; i++) { const a = i / n * 6.2832; m.v.push([x + w, Math.cos(a) * r, Math.sin(a) * r]); } for (let i = 0; i < n; i++) m.e.push([b + i, b + (i + 1) % n], [b + n + i, b + n + (i + 1) % n], [b + i, b + n + i]); };
    ring(-1.05, 0.75, 0.12); ring(-0.78, 0.55, 0.1); ring(1.05, 0.75, 0.12); ring(0.78, 0.55, 0.1); ring(0, 0.12, 0.7);
    return m;
  },
};
const ORDER = ["net", "hike", "chain", "city", "globe", "circle", "gym"];

function accModels() {
  const box = $(".off");
  if (!box) return;
  const items = [...box.children];
  const R = [];
  items.forEach((el, i) => {
    const fn = MODELS[ORDER[i]];
    if (!fn) return;
    const cv = document.createElement("canvas");
    cv.className = "acc-cv";
    cv.setAttribute("aria-hidden", "true");
    el.appendChild(cv);
    R.push({ el, cv, ctx: cv.getContext("2d"), m: fn(), yaw: i * 0.9, px: 0, py: 0, tx: 0, ty: 0 });
    el.addEventListener("pointermove", (e) => {
      const r = el.getBoundingClientRect();
      const o = R[R.findIndex((q) => q.el === el)];
      if (o) { o.tx = ((e.clientX - r.left) / r.width - 0.5) * 1.4; o.ty = ((e.clientY - r.top) / r.height - 0.5) * 0.5; }
    }, { passive: true });
  });
  const paint = (o, t, dt = 16.667) => {
    const { cv, ctx, m } = o, dpr = dprOf();
    const w = cv.clientWidth, h = cv.clientHeight;
    if (w < 20 || h < 20) return;
    if (cv.width !== Math.round(w * dpr) || cv.height !== Math.round(h * dpr)) { cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    const ease = 1 - Math.pow(0.94, Math.min(3, dt * 0.06));
    o.px += (o.tx - o.px) * ease; o.py += (o.ty - o.py) * ease;
    const yaw = o.yaw + (RM ? 0 : t * 0.00028) + o.px, tilt = 0.5 + o.py;
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cx = Math.cos(tilt), sx = Math.sin(tilt);
    const sc = Math.min(w / 4.3, h / 3.2);
    const P = m.v.map(([x, y, z]) => {
      const x1 = x * cy + z * sy, z1 = -x * sy + z * cy;
      const y2 = y * cx - z1 * sx, z2 = y * sx + z1 * cx;
      const f = 6 / (6 - z2);
      return [w / 2 + x1 * sc * f, h / 2 + y2 * sc * f, z2];
    });
    ctx.lineWidth = 1;
    for (const [a, b] of m.e) {
      const d = (P[a][2] + P[b][2]) / 2;
      const al = clamp(0.38 + d * 0.22, 0.12, 0.85);
      ctx.strokeStyle = "rgba(36,35,31," + al.toFixed(2) + ")";
      ctx.beginPath(); ctx.moveTo(P[a][0], P[a][1]); ctx.lineTo(P[b][0], P[b][1]); ctx.stroke();
    }
    ctx.fillStyle = "rgba(212,103,45,.95)";
    if (m.dots) for (const p of P) { ctx.beginPath(); ctx.arc(p[0], p[1], 3, 0, 6.2832); ctx.fill(); }
    else for (let i = 0; i < P.length; i += 1) { if (P[i][2] > 0.6) { ctx.beginPath(); ctx.arc(P[i][0], P[i][1], 1.4, 0, 6.2832); ctx.fill(); } }
  };
  whileVisible(box, (t, dt) => { for (const o of R) { if (o.el.classList.contains("on")) { o.live = true; paint(o, t, dt); } else if (o.live) { o.live = false; setTimeout(() => o.ctx.clearRect(0, 0, o.cv.width, o.cv.height), 600); } } }, "100px");
  if (RM) setTimeout(() => R.forEach((o) => paint(o, 0)), 900);
}

/* ---------- ASCII portrait build: characters scatter in and flow into the face as you scroll to it ---------- */
function asciiBuild() {
  const fig = $("#pt"), inner = fig && $(".pt-in", fig);
  if (!fig || !inner || RM) return;
  const GL = ".,:;i1t fLCG08@".replace(" ", "");
  const P = 3, TW = 18, TH = 26, SRC_W = 2340;
  const atlas = new Image();
  const load = Promise.all([
    fetch("/rd/me-ascii.txt").then((r) => (r.ok ? r.text() : Promise.reject())),
    new Promise((res, rej) => { atlas.onload = res; atlas.onerror = rej; atlas.src = "/rd/me-atlas.png"; }),
  ]);
  load.then(([txt]) => {
    const rows = txt.split("\n"), R = rows.length, C = 230, gi = [], cx = [], cy = [];
    for (let r = 0; r < R; r++) for (let c = 0; c < rows[r].length; c++) { const k = GL.indexOf(rows[r][c]); if (k >= 0) { gi.push(k); cx.push(c); cy.push(r); } }
    const n = gi.length, cv = document.createElement("canvas"), gl = cv.getContext("webgl", { alpha: true, antialias: false, premultipliedAlpha: true });
    if (!gl) throw new Error("no webgl");
    cv.className = "pt-cv"; cv.setAttribute("aria-hidden", "true"); inner.appendChild(cv);
    const G = GL.length;
    /* every character has a scrambled place and a home on the face; scrolling carries it from one to the other.
       It drifts as a wrong brass letter, corkscrews in, and turns into the right letter on arrival. All of it runs on the GPU. */
    const VS = `attribute vec2 aS,aH;attribute vec4 aV;uniform vec2 uR;uniform float uP,uT,uZ;varying vec2 vG;
    void main(){
      float e=clamp(uP*1.55-aV.x*.55,0.,1.);e=e*e*(3.-2.*e);float u=1.-e,w=aV.y;
      vec2 s=(aS+.02*vec2(sin(uT*.9+w),cos(uT*.8+w*1.7)))*uR;
      vec2 p=s*u+aH*uR.x*e+vec2(cos(w+e*5.),sin(w+e*5.))*u*e*uR.x*.16;
      gl_Position=vec4(p.x/uR.x*2.-1.,1.-p.y/uR.y*2.,0.,1.);gl_PointSize=uZ;
      vG=vec2(e>.93?aV.z:floor(mod(aV.w+floor(uT*12.)*(1.+mod(aV.w,4.)),${G}.)),e>.8?0.:1.);
    }`, FS = `precision mediump float;varying vec2 vG;uniform sampler2D uX;
    void main(){float x=(gl_PointCoord.x*${TH}.-${(TH - TW) / 2}.)/${TW}.;if(x<0.||x>1.)discard;gl_FragColor=texture2D(uX,vec2((floor(vG.x+.5)+clamp(x,.03,.97))/${G}.,(floor(vG.y+.5)+clamp(gl_PointCoord.y,.02,.98))*.5));}`;
    const pr = gl.createProgram();
    [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]].forEach(([k, s]) => { const o = gl.createShader(k); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); gl.attachShader(pr, o); });
    gl.linkProgram(pr); gl.useProgram(pr);
    const S = new Float32Array(n * 2), HM = new Float32Array(n * 2), V = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      const a = Math.random() * 6.2832, q = Math.pow(Math.random(), 0.7) * 0.56;
      S[i * 2] = 0.5 + Math.cos(a) * q; S[i * 2 + 1] = 0.5 + Math.sin(a) * q;
      HM[i * 2] = cx[i] / C + (TW / 2 - P) / SRC_W; HM[i * 2 + 1] = cy[i] * 1.8 / C + (TH / 2 - P) / SRC_W;
      V[i * 4] = (cy[i] / R) * 0.62 + Math.random() * 0.38; V[i * 4 + 1] = Math.random() * 6.2832; V[i * 4 + 2] = gi[i]; V[i * 4 + 3] = (Math.random() * 97) | 0;
    }
    [["aS", 2, S], ["aH", 2, HM], ["aV", 4, V]].forEach(([k, m, d]) => { const l = gl.getAttribLocation(pr, k); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, d, gl.STATIC_DRAW); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, m, gl.FLOAT, false, 0, 0); });
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas);
    [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]].forEach(([k, v]) => gl.texParameteri(gl.TEXTURE_2D, k, v));
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    const U = {}; ["uR", "uP", "uT", "uZ"].forEach((k) => { U[k] = gl.getUniformLocation(pr, k); });
    let W = 0, H = 0, dpr = 1, p = 0, t = 0, last = 0, raf = 0, full = false;
    const size = () => {
      W = Math.max(1, inner.offsetWidth); H = Math.max(1, inner.offsetHeight); dpr = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); cv.style.width = W + "px"; cv.style.height = H + "px"; gl.viewport(0, 0, cv.width, cv.height);
    };
    const draw = () => {
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(U.uR, W, H); gl.uniform1f(U.uP, p); gl.uniform1f(U.uT, t % 600); gl.uniform1f(U.uZ, Math.max(3, TH * W / SRC_W * dpr)); gl.drawArrays(gl.POINTS, 0, n);
    };
    /* 0 until the visitor scrolls; 1 when the portrait is comfortably on screen */
    const goal = () => {
      const r = fig.getBoundingClientRect(), vh = innerHeight, end = Math.max(vh * 0.14, Math.min(vh * 0.36, (vh - r.height) * 0.5)), y = window.scrollY;
      return Math.max(0, Math.min(1, (vh * 0.86 - r.top) / (vh * 0.86 - end), (y - 8) / (vh * 0.4)));
    };
    const loop = (now) => {
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - (last || now)) / 1000), g = goal(), d = g - p; last = now; t += dt;
      p += Math.sign(d) * Math.min(Math.abs(d), Math.max(Math.abs(d) * 5, 0.08) * dt, 0.75 * dt);   // never faster than about a second and a half, even after a jump
      if (p > 0.999) p = 1;
      const done = p === 1;
      if (done !== full) { full = done; fig.classList.toggle("pt-anim", !done); cv.style.opacity = done ? "0" : "1"; }
      if (!done) draw();
    };
    size(); draw();
    new IntersectionObserver(([e]) => { cancelAnimationFrame(raf); if (e.isIntersecting) { last = 0; raf = requestAnimationFrame(loop); } else if (fig.getBoundingClientRect().top > 0) { p = 0; } }, { rootMargin: "60px" }).observe(fig);
    let w0 = innerWidth; addEventListener("resize", () => { if (innerWidth !== w0) { w0 = innerWidth; size(); } });
  }).catch(() => { fig.classList.remove("pt-anim"); });
}

/* phones: the floating buttons hide while scrolling and after a short idle, and come back on touch, so they never sit on text */
function floatCalm() {
  if (!matchMedia("(max-width: 860px)").matches) return;
  const root = document.documentElement;
  let stop = 0, idle = 0;
  const hide = () => { if (scrollY > 120) root.classList.add("calm"); };
  const arm = () => { clearTimeout(idle); idle = setTimeout(hide, 2400); };
  addEventListener("scroll", () => {
    if (scrollY > 120) root.classList.add("calm");
    clearTimeout(stop);
    stop = setTimeout(() => { root.classList.remove("calm"); arm(); }, 260);
  }, { passive: true });
  addEventListener("touchstart", () => { root.classList.remove("calm"); arm(); }, { passive: true });
}

import { initMotion } from "./motion.js";

export function initFx() {
  try { floatCalm(); } catch (e) { console.error(e); }
  try { asciiBuild(); } catch (e) { console.error(e); }
  try { backToTop(); } catch (e) { console.error(e); }
  try { dockReveal(); } catch (e) { console.error(e); }
  try { portrait(); } catch (e) { console.error(e); }
  try { eclipse(); } catch (e) { console.error(e); }
  try { accordion(); } catch (e) { console.error(e); }
  try { accModels(); } catch (e) { console.error(e); }
  try { initMotion(); } catch (e) { console.error(e); }
}
