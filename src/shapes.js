/* Solid shapes made of typed characters, centred on 0,0,0. R is the size in px, y points down. */
const R1 = Math.random, TAU = Math.PI * 2;

function make(n, R, parts) {
  const p = new Float32Array(n * 3), c = new Float32Array(n), sum = parts.reduce((a, b) => a + b[0], 0);
  let i = 0;
  parts.forEach(([w, f], k) => {
    const end = k === parts.length - 1 ? n : Math.min(n, i + Math.round(n * w / sum));
    const m = end - i, a = i;
    for (; i < end; i++) { const v = f(i - a, m); p[i * 3] = v[0] * R; p[i * 3 + 1] = v[1] * R; p[i * 3 + 2] = v[2] * R; c[i] = v[3] || 0; }
  });
  /* shuffle so a half draw still covers every part */
  for (let a = n - 1; a > 0; a--) { const b = (R1() * (a + 1)) | 0; for (let k = 0; k < 3; k++) { const t = p[a * 3 + k]; p[a * 3 + k] = p[b * 3 + k]; p[b * 3 + k] = t; } const t = c[a]; c[a] = c[b]; c[b] = t; }
  return { p, c, s: Math.max(8, R * Math.sqrt(9 / n) * 1.75) };
}
const ball = (x, y, z, r, col) => (i, m) => { const v = 1 - 2 * (i + 0.5) / m, q = Math.sqrt(1 - v * v), t = i * 2.39996; return [x + Math.cos(t) * q * r, y + v * r, z + Math.sin(t) * q * r, col]; };
const seg = (a, b, col, w = 0.006) => () => { const t = R1(), j = () => (R1() - 0.5) * w; return [a[0] + (b[0] - a[0]) * t + j(), a[1] + (b[1] - a[1]) * t + j(), a[2] + (b[2] - a[2]) * t + j(), col]; };
const ring = (r, y, col, tilt = 0, w = 0.012) => () => { const t = R1() * TAU, q = r + (R1() - 0.5) * w, z = Math.sin(t) * q; return [Math.cos(t) * q, y + z * Math.sin(tilt), z * Math.cos(tilt), col]; };

export function database(n, R) {
  const parts = [];
  [-0.72, 0, 0.72].forEach((y) => {
    const h = 0.2, r = 0.92;
    parts.push([22, () => { const t = R1() * TAU; return [Math.cos(t) * r, y + (R1() * 2 - 1) * h, Math.sin(t) * r, 0]; }]);
    [-h, h].forEach((d) => parts.push([d < 0 ? 15 : 1, () => { const t = R1() * TAU, q = Math.sqrt(R1()) * r; return [Math.cos(t) * q, y + d, Math.sin(t) * q, 0]; }], [5, ring(r, y + d, 1)]));
    for (let k = 0; k < 3; k++) parts.push([0.9, ball(Math.cos(1.2 + k * 0.17) * r, y, Math.sin(1.2 + k * 0.17) * r, 0.045, 1)]);
  });
  return make(n, R, parts);
}

export function network(n, R) {
  const L = [4, 6, 6, 3], nodes = L.map((k, a) => Array.from({ length: k }, (_, i) => [-1.15 + a * 0.77, (i - (k - 1) / 2) * 0.36, Math.sin(i * 2.1 + a) * 0.34])), parts = [];
  nodes.forEach((l, a) => l.forEach((q, i) => {
    parts.push([4.6, ball(q[0], q[1], q[2], 0.105, (i * 3 + a) % 4 === 0 ? 1 : 0)]);
    if (nodes[a + 1]) nodes[a + 1].forEach((e, j) => parts.push([1.1, seg(q, e, (i + j + a) % 5 === 0 ? 1 : 0)]));
  }));
  return make(n, R, parts);
}

export function solar(n, R) {
  const parts = [[24, ball(0, 0, 0, 0.3, 1)]];
  [[0.55, 0.06, 0.7], [0.82, 0.1, 2.6], [1.12, 0.085, 4.4], [1.42, 0.13, 5.6]].forEach(([r, s, t], i) => {
    parts.push([9 + i * 3, ring(r, 0, 0, 0, 0.016)], [3 + s * 60, ball(Math.cos(t) * r, 0, Math.sin(t) * r, s, i === 2 ? 1 : 0)]);
    if (i === 3) parts.push([5, () => { const a = R1() * TAU, q = 0.2 + R1() * 0.05; return [Math.cos(t) * r + Math.cos(a) * q, Math.sin(a) * q * 0.35, Math.sin(t) * r + Math.sin(a) * q, 1]; }]);
  });
  return make(n, R, parts);
}

export function pin(n, R) {
  const parts = [[60, () => {
    /* teardrop: a sphere that runs into a point, with a hole through the front */
    for (;;) {
      const v = Math.pow(R1(), 0.8) * Math.PI, t = R1() * TAU, up = v < 1.95;
      let r, y;
      if (up) { r = Math.sin(v) * 0.6; y = -0.42 - Math.cos(v) * 0.6; } else { const k = (v - 1.95) / (Math.PI - 1.95); r = Math.sin(1.95) * 0.6 * (1 - k); y = -0.42 - Math.cos(1.95) * 0.6 + k * 0.92; }
      const x = Math.cos(t) * r, z = Math.sin(t) * r * 0.72;
      if (Math.hypot(x, y + 0.42) > 0.24) return [x, y, z, 0];
    }
  }], [14, () => { const t = R1() * TAU, z = (R1() * 2 - 1) * 0.4; return [Math.cos(t) * 0.24, -0.42 + Math.sin(t) * 0.24, z, 1]; }]];
  [0.28, 0.56, 0.86, 1.16].forEach((r, i) => parts.push([5 + i * 3, ring(r, 0.76, i % 2 ? 0 : 1, 0, 0.02)]));
  return make(n, R, parts);
}

export function shield(n, R) {
  const half = (y) => (y < 0 ? 0.84 : 0.84 * Math.sqrt(Math.max(0, 1 - Math.pow(y / 1.05, 1.9)))), z = (x, y) => (1 - x * x * 1.1 - y * y * 0.25) * 0.34;
  const cross = (x, y) => (Math.abs(x) < 0.15 && Math.abs(y + 0.08) < 0.46) || (Math.abs(y + 0.08) < 0.15 && Math.abs(x) < 0.46);
  const face = (d) => () => { for (;;) { const y = -0.95 + R1() * 2, x = (R1() * 2 - 1) * 0.84, h = half(y); if (Math.abs(x) <= h) return [x, y, d < 0 ? -z(x, y) : 0.1, d < 0 && cross(x, y) ? 1 : 0]; } };
  return make(n, R, [[62, face(-1)], [16, face(1)], [14, () => { const y = -0.95 + R1() * 2, h = half(y), s = R1() < 0.5 ? -1 : 1; return [s * h, y, -z(h, y) * R1(), 0]; }], [5, () => { const x = (R1() * 2 - 1) * 0.84; return [x, -0.95, -z(x, -0.95) * R1(), 0]; }]]);
}

const tube = (cx, cy, r, q, col) => () => { const t = R1() * TAU, a = R1() * TAU, d = r + Math.cos(a) * q; return [cx + Math.cos(t) * d, cy + Math.sin(t) * d, Math.sin(a) * q, col]; };
const rod = (a, b, q, col) => () => { const t = R1(), g = R1() * TAU, dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy); return [a[0] + dx * t - dy / l * Math.cos(g) * q, a[1] + dy * t + dx / l * Math.cos(g) * q, Math.sin(g) * q, col]; };

/* a magnifying glass over a lost key */
export function finder(n, R) {
  return make(n, R, [[40, tube(-0.18, -0.22, 0.68, 0.085, 0)], [6, rod([0.32, 0.28], [0.44, 0.4], 0.07, 0)], [24, rod([0.42, 0.38], [0.98, 0.94], 0.125, 1)],
    [9, tube(-0.18, -0.46, 0.15, 0.045, 1)], [7, rod([-0.18, -0.3], [-0.18, 0.2], 0.04, 1)], [2.4, rod([-0.18, 0.05], [-0.03, 0.05], 0.035, 1)], [2.4, rod([-0.18, 0.17], [0.0, 0.17], 0.035, 1)]]);
}

/* a booking calendar: some slots taken, one just booked */
export function calendar(n, R) {
  const w = 0.98, h = 0.88, d = 0.1, parts = [], z = () => (R1() * 2 - 1) * d;
  parts.push([20, () => { const e = R1() < h / (w + h), s = R1() < 0.5 ? -1 : 1; return e ? [s * w, (R1() * 2 - 1) * h, z(), 0] : [(R1() * 2 - 1) * w, s * h, z(), 0]; }]);
  parts.push([17, () => [(R1() * 2 - 1) * w, -h + R1() * 0.34, -d, 1]]);
  [-0.5, 0.5].forEach((x) => parts.push([3.5, rod([x, -h - 0.16], [x, -h + 0.14], 0.055, 0)]));
  for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) {
    const x = -0.76 + c * 0.38, y = -0.33 + r * 0.33, k = (c * 7 + r * 5) % 4, s = 0.12, hit = r === 2 && c === 3;
    if (hit || k === 0) parts.push([4.2, () => [x + (R1() * 2 - 1) * s, y + (R1() * 2 - 1) * s, -d, hit ? 1 : 0]]);
    else parts.push([1.8, () => { const e = R1() < 0.5, g = R1() < 0.5 ? -s : s, u = (R1() * 2 - 1) * s; return e ? [x + g, y + u, -d, 0] : [x + u, y + g, -d, 0]; }]);
  }
  return make(n, R, parts);
}
