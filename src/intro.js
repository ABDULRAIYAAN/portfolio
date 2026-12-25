/* Opening: a sea of typed characters gathers into "Hello.", then flies past the
   camera and lands exactly on the headline, which takes over from it. */
import gsap from "gsap";
import { createGlyphs, seaPts, textPts, fontReady, fitText } from "./glyphs.js";
import { gather, settle } from "./sound.js";
import { startWarm } from "./warm.js";

const root = document.documentElement;
const HOLD = 4.2; // seconds "Hello." waits before the page opens by itself
let busy = false;

function headline(W, H) {
  /* measure the real headline so the glyphs can land on it */
  const spans = Array.from(document.querySelectorAll(".hero h1 span"));
  const lines = spans.map((s, i) => {
    const old = s.style.transform; s.style.transform = "none";
    const rg = document.createRange(); rg.selectNodeContents(s);
    const r = rg.getBoundingClientRect(), size = parseFloat(getComputedStyle(s).fontSize), t = s.textContent.trim();
    const pin = document.createElement("i"); pin.style.cssText = "display:inline-block;width:0;height:0"; s.appendChild(pin); // sits on the baseline
    const base = pin.getBoundingClientRect().bottom; pin.remove(); s.style.transform = old;
    return { t, x: r.left + r.width / 2 - W / 2, y: base - H / 2, size, w: r.width, brass: i === 1, bottom: r.bottom };
  });
  const fits = lines.every((l) => l.bottom < H - 10);
  if (fits) return { fits, lines };
  const b = fitText("Raiyaan.", H * 0.2, W * 0.78), k = b.size;
  return { fits, lines: [{ ...fitText("Abdul", k, W), x: 0, y: -k * 0.06 }, { ...b, x: 0, y: k * 0.82, brass: true }] };
}

export function playIntro() {
  const gate = document.getElementById("gate");
  if (!gate || busy) return;
  busy = true; clearTimeout(window.__gateT);
  root.classList.add("intro-on");
  gate.classList.remove("lift", "ready"); gate.style.opacity = "";
  scrollTo({ top: 0, behavior: "instant" });
  if (window.__lenis) { window.__lenis.scrollTo(0, { immediate: true, force: true }); window.__lenis.stop(); }

  const old = gate.querySelector("canvas"), cv = document.createElement("canvas"); cv.setAttribute("aria-hidden", "true");
  if (old) old.replaceWith(cv); else gate.prepend(cv);
  const bar = gate.querySelector(".gate-bar i"), under = ["main", "dock"].map((i) => document.getElementById(i)).filter(Boolean), offs = [];
  const on = (t, e, f, o) => { t.addEventListener(e, f, o); offs.push(() => t.removeEventListener(e, f, o)); };
  let G = null, raf = 0, last = 0, stage = 0, want = false, ended = false, slow = 0, frames = 0;
  under.forEach((e) => { e.inert = true; });

  const finish = (fast) => {
    if (ended) return; ended = true;
    offs.forEach((f) => f());
    under.forEach((e) => { e.inert = false; });
    root.classList.remove("intro-on"); root.classList.add("intro-done");
    if (window.__lenis) window.__lenis.start();
    if (window.__introEnd) window.__introEnd();
    gate.classList.add("lift"); dispatchEvent(new Event("cur-refresh"));
    gsap.killTweensOf(bar);
    const end = () => { cancelAnimationFrame(raf); if (G) G.destroy(); cv.remove(); busy = false; };
    if (G && !fast) { gsap.killTweensOf(G.u); gsap.to(G.u, { a: 0, duration: 0.55, ease: "power2.in", onComplete: end }); }
    else gsap.to(cv, { opacity: 0, duration: 0.3, onComplete: end });
  };

  try { G = createGlyphs(cv, innerWidth < 861 ? 6000 : 16000); } catch (e) { console.error(e); }
  if (!G) { finish(true); return; }

  const W = () => G.W, H = () => G.H, u = G.u;
  const sea = seaPts(G.n, W(), H()); G.from(sea); G.to(sea); u.a = 0;
  gsap.to(u, { a: 1, duration: 0.7 });
  const tick = (now) => {
    raf = requestAnimationFrame(tick);
    const dt = Math.min(0.05, (now - (last || now)) / 1000); 
    /* weak GPU: draw half the glyphs, a little larger */
    if (last && frames++ < 60 && now - last > 40 && ++slow === 18) G.draw = (G.n / 2) | 0;
    last = now; G.render(dt);
  };
  raf = requestAnimationFrame(tick);

  let hello = null, born = performance.now();
  const helloPts = () => { const f = fitText("Hello.", H() * 0.58, W() * (W() < 861 ? 0.76 : 0.66)); return textPts(G.n, W(), H(), [{ ...f, x: 0, y: f.size * 0.26 }], 36); };
  fontReady().then(() => new Promise((r) => setTimeout(r, Math.max(0, 1100 - (performance.now() - born))))).then(() => {
    if (ended) return;
    hello = helloPts(); G.to(hello); stage = 1; u.sp = 0.9; u.burst = 0.12;
    gsap.fromTo(u, { p: 0 }, { p: 1, duration: want ? 0.9 : 1.7, ease: "none", onComplete: () => {
      if (ended) return;
      stage = 2; G.from(hello); u.wave = 0; u.p = 0; u.burst = 0; G.to(hello);
      gate.classList.add("ready"); startWarm(); gsap.to(u, { push: innerWidth < 861 ? 34 : 60, duration: 0.6 });
      if (want) open(); else gsap.fromTo(bar, { scaleX: 0 }, { scaleX: 1, duration: HOLD, ease: "none", onComplete: open });
    } });
  });

  function open() {
    if (stage !== 2 || ended) return; stage = 3;
    gsap.killTweensOf(bar); gate.classList.remove("ready"); gate.classList.add("go");
    gather();
    const h = headline(W(), H()); G.to(textPts(G.n, W(), H(), h.lines, 0));
    u.sp = 0.75; u.burst = 1;
    gsap.to(u, { push: 0, tx: 0, ty: 0, duration: 0.5, overwrite: "auto" });
    gsap.to(u, { p: 1, duration: 2.1, ease: "none", onComplete: () => {
      settle(); gate.classList.remove("go");
      if (h.fits) { finish(); return; }
      /* phones: the headline sits lower on the page, so the glyph name clears before the page shows */
      G.from(G.b); u.p = 0; G.to(seaPts(G.n, W(), H())); u.burst = 0.5;
      gsap.to(u, { p: 0.5, a: 0, duration: 0.7, delay: 0.5, ease: "power2.in", onComplete: () => finish(true) });
    } });
  }
  const enter = () => { want = true; open(); };

  on(gate, "click", (e) => { if (!e.target.closest("#gate-skip")) enter(); });
  on(gate.querySelector("#gate-skip"), "click", (e) => { e.stopPropagation(); finish(true); });
  on(window, "wheel", (e) => { e.preventDefault(); enter(); }, { passive: false });
  on(gate, "touchmove", (e) => { e.preventDefault(); enter(); }, { passive: false });
  on(window, "keydown", (e) => {
    if (e.key === "Escape") finish(true);
    else if (["Enter", " ", "ArrowDown", "PageDown"].includes(e.key) && !(e.target.closest && e.target.closest("button"))) { e.preventDefault(); enter(); }
  });
  on(window, "pointermove", (e) => {
    if (e.pointerType === "touch") return;
    u.mx = e.clientX - W() / 2; u.my = e.clientY - H() / 2;
    if (stage < 3) gsap.to(u, { tx: -u.mx / W() * 0.5, ty: u.my / H() * 0.3, duration: 0.9, ease: "power2.out", overwrite: "auto" });
  }, { passive: true });
  on(window, "resize", () => {
    G.size(); if (stage === 2) { hello = helloPts(); G.from(hello); G.to(hello); }
  });
}

export function initIntro() {
  if (root.classList.contains("intro-on")) playIntro();
}
