// Background track (one small mp3, fetched only when sound is on) plus live
// interface sounds tuned to the track's key, so clicks and chimes sit inside it.
let ctx = null, master = null, bus = null, verb = null, wind = null, windGain = null, windFilter = null;
let on = false, lastY = 0, lastT = 0, vel = 0, raf = 0;
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const store = { get() { try { return localStorage.getItem("snd") !== "0"; } catch (e) { return true; } }, set(v) { try { localStorage.setItem("snd", v ? "1" : "0"); } catch (e) {} } };
const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);          // midi -> Hz
const rnd = (a) => a[(Math.random() * a.length) | 0];
const SCALE = [68, 70, 72, 75, 77, 80, 82, 84];            // A flat pentatonic, the key of the track
const LOOP = [4, 86];                                        // seconds; the crossfade is baked into the file
let music = null, musicBuf = null, musicLoad = null;

function build() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  ctx = new AC();
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 3; comp.attack.value = 0.02; comp.release.value = 0.3;
  master = ctx.createGain(); master.gain.value = 0; master.connect(comp); comp.connect(ctx.destination);
  bus = ctx.createGain(); bus.connect(master);
  // soft hall reverb from generated noise
  const rl = Math.floor(ctx.sampleRate * 3.4), ir = ctx.createBuffer(2, rl, ctx.sampleRate);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < rl; i++) { const t = i / rl; d[i] = (Math.random() * 2 - 1) * Math.pow(1 - t, 2.6); } }
  const conv = ctx.createConvolver(); conv.buffer = ir;
  verb = ctx.createGain(); verb.gain.value = 0.55; verb.connect(conv); conv.connect(master);
  // airy noise that follows scroll speed
  const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
  let b = 0; for (let i = 0; i < len; i++) { b = b * 0.97 + (Math.random() * 2 - 1) * 0.03; d[i] = b * 6; }
  wind = ctx.createBufferSource(); wind.buffer = buf; wind.loop = true;
  windFilter = ctx.createBiquadFilter(); windFilter.type = "bandpass"; windFilter.frequency.value = 500; windFilter.Q.value = 0.7;
  windGain = ctx.createGain(); windGain.gain.value = 0;
  wind.connect(windFilter); windFilter.connect(windGain); windGain.connect(bus); windGain.connect(verb); wind.start();
  return true;
}

// ---------- background track ----------
function startMusic() {
  if (!musicLoad) {
    musicLoad = fetch("/rd/theme.mp3").then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
      .then((d) => new Promise((ok, no) => ctx.decodeAudioData(d, ok, no))).then((x) => { musicBuf = x; })
      .catch(() => { musicLoad = null; });
  }
  musicLoad.then(() => {
    if (!on || !musicBuf || music) return;
    const g = ctx.createGain(), t = ctx.currentTime; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.5, t + 2.5);
    music = ctx.createBufferSource(); music.buffer = musicBuf; music.loop = true; music.loopStart = LOOP[0]; music.loopEnd = Math.min(LOOP[1], musicBuf.duration);
    music.connect(g); g.connect(master); music.start(t);
  });
}
function pluck(m, t, vol, send) {
  const f = hz(m), o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain(), fl = ctx.createBiquadFilter();
  o.type = "triangle"; o.frequency.value = f; o2.type = "sine"; o2.frequency.value = f * 2;
  fl.type = "lowpass"; fl.frequency.setValueAtTime(f * 6, t); fl.frequency.exponentialRampToValueAtTime(f * 1.4, t + 0.9);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.7);
  const g2 = ctx.createGain(); g2.gain.value = 0.25; o2.connect(g2); g2.connect(fl); o.connect(fl); fl.connect(g); g.connect(bus);
  const s = ctx.createGain(); s.gain.value = send == null ? 0.7 : send; g.connect(s); s.connect(verb);
  o.start(t); o2.start(t); o.stop(t + 1.8); o2.stop(t + 1.8);
}
// ---------- interface sounds ----------
function tone(freq, dur, vol, type, slideTo, send, delay) {
  if (!on || !ctx) return;
  const t = ctx.currentTime + (delay || 0), o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type || "sine"; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(bus); if (send) { const s = ctx.createGain(); s.gain.value = send; g.connect(s); s.connect(verb); }
  o.start(t); o.stop(t + dur + 0.03);
}
function bell(m, vol, delay) {            // glassy bell: three partials with a long tail
  if (!on || !ctx) return;
  const f = hz(m);
  tone(f, 1.6, vol, "sine", 0, 0.8, delay); tone(f * 2.76, 0.9, vol * 0.28, "sine", 0, 0.8, delay); tone(f * 5.4, 0.4, vol * 0.1, "sine", 0, 0.8, delay);
}
function air(dur, from, to, vol, delay) { // soft filtered breath
  if (!on || !ctx) return;
  const n = Math.floor(ctx.sampleRate * dur), buf = ctx.createBuffer(1, n, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) { const t = i / n; d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * t); }
  const src = ctx.createBufferSource(); src.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = "bandpass"; f.Q.value = 0.9;
  const t0 = ctx.currentTime + (delay || 0); f.frequency.setValueAtTime(from, t0); f.frequency.exponentialRampToValueAtTime(to, t0 + dur);
  const g = ctx.createGain(); g.gain.value = vol; src.connect(f); f.connect(g); g.connect(bus); g.connect(verb); src.start(t0);
}
let lastHover = 0;
export const hover = () => { const n = performance.now(); if (n - lastHover < 70) return; lastHover = n; bell(rnd(SCALE) + 12, 0.014); };
export const tick = () => { if (!on || !ctx) return; pluck(rnd([68, 72, 75]), ctx.currentTime, 0.09, 0.5); tone(2400, 0.03, 0.025, "sine"); };
export const navClick = (i) => { if (!on || !ctx) return; const m = SCALE[(i | 0) % SCALE.length] - 12; pluck(m, ctx.currentTime, 0.12, 0.8); bell(m + 12, 0.03, 0.06); air(0.35, 600, 3000, 0.05, 0.02); };
export const pageTurn = () => air(0.34, 1200, 5400, 0.2);
export const chime = (i) => { const m = SCALE[(i | 0) % SCALE.length]; bell(m, 0.05); bell(m + 7, 0.02, 0.12); };
export const grab = () => { tone(380, 0.12, 0.09, "sine", 760, 0.3); };
export const drop = () => { tone(150, 0.2, 0.2, "sine", 62, 0.2); air(0.09, 2500, 800, 0.05); };

export const key = (i) => { tone(2100, 0.02, 0.05, "square"); tone(190, 0.07, 0.1, "sine", 90); if (on && ctx) pluck(SCALE[(i | 0) % SCALE.length], ctx.currentTime, 0.035, 0.6); };

/* intro and outro */
export const gather = () => { if (!on || !ctx) return; air(1.5, 240, 2600, 0.07); [56, 63, 68, 72, 75, 80].forEach((m, i) => pluck(m, ctx.currentTime + 0.5 + i * 0.13, 0.05, 1)); };
export const settle = () => { if (!on || !ctx) return; tone(104, 0.5, 0.2, "sine", 52, 0.5); [56, 68, 75, 84].forEach((m) => bell(m, 0.03)); };
let lastHit = 0;
export const land = (v) => { const n = performance.now(); if (!on || !ctx || n - lastHit < 60) return; lastHit = n; const k = Math.min(1, v / 14); tone(170 - 60 * k, 0.14, 0.03 + 0.12 * k, "sine", 60, 0.15); };

function loop(now) {
  raf = requestAnimationFrame(loop);
  const y = scrollY; const dt = Math.max(16, now - lastT || 16);
  const inst = Math.min(1, Math.abs(y - lastY) / dt / 3); lastY = y; lastT = now;
  vel += (inst - vel) * 0.12;
  if (!ctx || !on || reduced) return;
  const t = ctx.currentTime;
  windGain.gain.setTargetAtTime(vel * 0.05, t, 0.08);
  windFilter.frequency.setTargetAtTime(300 + vel * 1500, t, 0.1);
}

async function setOn(v, btn) {
  if (v && !ctx && !build()) return;
  on = v; store.set(v);
  if (btn) { btn.setAttribute("aria-pressed", v ? "true" : "false"); btn.querySelector("span").textContent = v ? "Sound on" : "Sound off"; }
  if (!ctx) return;
  if (v) {
    try { await ctx.resume(); } catch (e) {}
    master.gain.setTargetAtTime(0.7, ctx.currentTime, 1.2);
    startMusic();
    bell(80, 0.04);
    if (!raf) { lastY = scrollY; raf = requestAnimationFrame(loop); }
  } else {
    master.gain.setTargetAtTime(0, ctx.currentTime, 0.2);
    setTimeout(() => { if (!on && ctx) ctx.suspend(); }, 1200);
  }
}

export function initSound() {
  const btn = document.createElement("button");
  btn.type = "button"; btn.className = "snd"; btn.setAttribute("aria-pressed", "false"); btn.setAttribute("aria-label", "Toggle sound");
  btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 10v4h4l5 4V6L8 10H4Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M16 9.5a3.5 3.5 0 0 1 0 5M18.5 7a7 7 0 0 1 0 10" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg><span>Sound off</span>';
  document.body.appendChild(btn);
  btn.addEventListener("click", () => setOn(!on, btn));
  // a remembered "on" starts at the first touch, because browsers block sound before one
  if (store.get()) { const go = (e) => { if (e && e.target && e.target.closest && e.target.closest(".snd")) return; setOn(true, btn); ["pointerdown", "keydown", "touchend"].forEach((n) => removeEventListener(n, go)); }; ["pointerdown", "keydown", "touchend"].forEach((n) => addEventListener(n, go)); }
  document.addEventListener("visibilitychange", () => { if (!ctx || !on) return; if (document.hidden) ctx.suspend(); else ctx.resume(); });
  document.addEventListener("click", (e) => {
    if (!on || !e.target.closest || e.target.closest(".snd")) return;
    const it = e.target.closest(".animated-top-dock__item");
    if (it) { navClick([].indexOf.call(it.parentNode.children, it)); return; }
    if (e.target.closest("a,button,.pill")) tick();
  }, true);
  document.addEventListener("pointerdown", (e) => { if (on && e.target.closest && e.target.closest(".obj")) grab(); }, true);
  document.addEventListener("pointerup", (e) => { if (on && e.target.closest && e.target.closest(".obj")) drop(); }, true);
  let lastH = null;
  document.addEventListener("pointerover", (e) => { if (!on || e.pointerType === "touch") return; const t = e.target.closest && e.target.closest(".pill,.hwf-up,.dock button,.dock a,a,.animated-top-dock__item"); if (t && t !== lastH) hover(); lastH = t || null; });
  addEventListener("message", (e) => { if (e.data && e.data.type === "sb-turn") pageTurn(); });
  addEventListener("cc-step", (e) => { if (on) chime(e.detail); });
}
