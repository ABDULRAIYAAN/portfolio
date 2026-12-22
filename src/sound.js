// Live-synthesised sound (Web Audio, no audio files). Off by default; the
// visitor turns it on with the Sound button. Quiet by design.
let ctx = null, master = null, wind = null, windGain = null, windFilter = null, drone = null;
let on = false, lastY = 0, lastT = 0, vel = 0, raf = 0;
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const store = { get() { try { return localStorage.getItem("snd") !== "0"; } catch (e) { return true; } }, set(v) { try { localStorage.setItem("snd", v ? "1" : "0"); } catch (e) {} } };

function build() {
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return false;
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
  // airy noise that follows scroll speed
  const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
  let b = 0; for (let i = 0; i < len; i++) { b = b * 0.97 + (Math.random() * 2 - 1) * 0.03; d[i] = b * 6; }
  wind = ctx.createBufferSource(); wind.buffer = buf; wind.loop = true;
  windFilter = ctx.createBiquadFilter(); windFilter.type = "bandpass"; windFilter.frequency.value = 500; windFilter.Q.value = 0.7;
  windGain = ctx.createGain(); windGain.gain.value = 0;
  wind.connect(windFilter); windFilter.connect(windGain); windGain.connect(master); wind.start();
  // very low, soft bed
  drone = ctx.createGain(); drone.gain.value = 0.035; drone.connect(master);
  [55, 82.4].forEach((f, i) => { const o = ctx.createOscillator(); o.type = "sine"; o.frequency.value = f; o.detune.value = i ? 6 : -4; o.connect(drone); o.start(); });
  return true;
}

function tone(freq, dur, vol, type, slideTo) {
  if (!on || !ctx) return;
  const t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type || "sine"; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
}
export const tick = () => tone(900, 0.07, 0.07, "sine", 560);
export const hover = () => tone(1500, 0.035, 0.022, "sine");
export const pageTurn = () => {
  if (!on || !ctx) return;
  const c = ctx, n = Math.floor(c.sampleRate * 0.34), buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) { const t = i / n; d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * Math.min(1, t * 1.1)) * (1 - t * 0.5); }
  const src = c.createBufferSource(); src.buffer = buf;
  const f = c.createBiquadFilter(); f.type = "bandpass"; f.Q.value = 0.8;
  const t0 = c.currentTime;
  f.frequency.setValueAtTime(1200, t0); f.frequency.exponentialRampToValueAtTime(5400, t0 + 0.3);
  const g = c.createGain(); g.gain.value = 0.22;
  src.connect(f); f.connect(g); g.connect(master); src.start(t0);
};
export const navClick = () => {
  if (!on || !ctx) return;
  tone(340, 0.11, 0.2, "triangle", 170);
  tone(1250, 0.06, 0.06, "sine", 900);
  const c = ctx, n = Math.floor(c.sampleRate * 0.22), buf = c.createBuffer(1, n, c.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) { const t = i / n; d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * t) * 0.8; }
  const src = c.createBufferSource(); src.buffer = buf;
  const f = c.createBiquadFilter(); f.type = "bandpass"; f.Q.value = 1.1;
  const t0 = c.currentTime + 0.03; f.frequency.setValueAtTime(700, t0); f.frequency.exponentialRampToValueAtTime(3200, t0 + 0.2);
  const g = c.createGain(); g.gain.value = 0.12; src.connect(f); f.connect(g); g.connect(master); src.start(t0);
};
export const chime = (i) => { const n = [392, 440, 494, 523, 587, 659, 698]; const f = n[(i | 0) % n.length]; tone(f, 0.5, 0.06, "triangle"); tone(f * 1.5, 0.4, 0.025, "sine"); };

function loop(now) {
  raf = requestAnimationFrame(loop);
  const y = scrollY; const dt = Math.max(16, now - lastT || 16);
  const inst = Math.min(1, Math.abs(y - lastY) / dt / 3); lastY = y; lastT = now;
  vel += (inst - vel) * 0.12;
  if (!ctx || !on || reduced) return;
  const t = ctx.currentTime;
  windGain.gain.setTargetAtTime(vel * 0.16, t, 0.08);
  windFilter.frequency.setTargetAtTime(300 + vel * 1500, t, 0.1);
}

async function setOn(v, btn) {
  if (v && !ctx && !build()) return;
  on = v; store.set(v);
  if (btn) { btn.setAttribute("aria-pressed", v ? "true" : "false"); btn.querySelector("span").textContent = v ? "Sound on" : "Sound off"; }
  if (!ctx) return;
  if (v) { try { await ctx.resume(); } catch (e) {} master.gain.setTargetAtTime(0.9, ctx.currentTime, 0.4); tick(); if (!raf) { lastY = scrollY; raf = requestAnimationFrame(loop); } }
  else { master.gain.setTargetAtTime(0, ctx.currentTime, 0.15); }
}

export function initSound() {
  const btn = document.createElement("button");
  btn.type = "button"; btn.className = "snd"; btn.setAttribute("aria-pressed", "false"); btn.setAttribute("aria-label", "Toggle sound");
  btn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M4 10v4h4l5 4V6L8 10H4Z" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/><path d="M16 9.5a3.5 3.5 0 0 1 0 5M18.5 7a7 7 0 0 1 0 10" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg><span>Sound off</span>';
  document.body.appendChild(btn);
  btn.addEventListener("click", () => setOn(!on, btn));
  // a remembered "on" starts at the first touch, because browsers block sound before one
  if (store.get()) { const go = (e) => { if (e && e.target && e.target.closest && e.target.closest(".snd")) return; setOn(true, btn); ["pointerdown", "keydown", "touchend"].forEach((n) => removeEventListener(n, go)); }; ["pointerdown", "keydown", "touchend"].forEach((n) => addEventListener(n, go)); }
  document.addEventListener("click", (e) => { if (!on || !e.target.closest || e.target.closest(".snd")) return; if (e.target.closest(".animated-top-dock__item")) { navClick(); return; } if (e.target.closest("a,button,.pill")) tick(); }, true);
  let lastH = null;
  document.addEventListener("pointerover", (e) => { if (!on || e.pointerType === "touch") return; const t = e.target.closest && e.target.closest(".pill,.hwf-up,.dock button,.dock a,a"); if (t && t !== lastH) { hover(); } lastH = t || null; });
  addEventListener("message", (e) => { if (e.data && e.data.type === "sb-turn") pageTurn(); });
  addEventListener("cc-step", (e) => { if (on) chime(e.detail); });
}
