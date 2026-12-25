/* The middle of the page: one idea per section. Every scene draws only while it
   is on screen, and sticky layout does the pinning, so phones keep native scroll. */
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { createGlyphs, seaPts, fontReady } from "./glyphs.js";
import { database, network, solar, pin, shield, finder, calendar } from "./shapes.js";
import { key as keySound } from "./sound.js";
import { warm, breathe } from "./warm.js";

const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
const FINE = matchMedia("(hover:hover) and (pointer:fine)").matches;
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

/* run f(dt, t) only while el is on screen */
function live(el, f, margin = "0px") {
  let on = false, raf = 0, last = 0, t = 0;
  const tick = (now) => { if (!on) { raf = 0; return; } raf = requestAnimationFrame(tick); const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now; t += dt; f(dt, t); };
  new IntersectionObserver(([e]) => { on = e.isIntersecting; if (on && !raf) { last = 0; raf = requestAnimationFrame(tick); } }, { rootMargin: margin }).observe(el);
}
const prog = (el) => { const r = el.getBoundingClientRect(); return cl(-r.top / Math.max(1, r.height - innerHeight)); };
const once = (el, f, margin) => new IntersectionObserver(([e], io) => { if (e.isIntersecting) { io.disconnect(); f(); } }, { rootMargin: margin || "0px" }).observe(el);

/* ---------- 1. the forge: one cloud of characters becomes each project ---------- */
function forge() {
  const sec = $("#forge"); if (!sec) return;
  const cv = $("canvas", sec), head = $(".fg-h", sec), caps = $$(".fg-c", sec), nav = $$(".fg-nav button", sec), K = caps.length;
  nav.forEach((b, i) => b.addEventListener("click", () => {
    const y = sec.offsetTop + (sec.offsetHeight - innerHeight) * ((i + 0.72) / K);
    if (window.__lenis) window.__lenis.scrollTo(y, { duration: 1.4 }); else scrollTo({ top: y, behavior: "smooth" });
  }));
  if (RM) return;
  let begun = false;
  const boot = async () => {
    if (begun) return; begun = true;
    let G = null; try { G = createGlyphs(cv, innerWidth < 861 ? 6000 : 15000); } catch (e) { console.error(e); }
    if (!G) { sec.classList.add("flat"); return; }
    const u = G.u; let S = [], cur = -2, p = prog(sec), mx = 0, my = 0, yaw = 0, slow = 0, fr = 0, w0 = innerWidth;
    let job = 0;
    /* one shape per step: building all eight in a row froze the page for a tenth of a second */
    const shapes = async () => {
      const id = ++job, m = G.W < 861, R = m ? Math.min(G.W * 0.29, G.H * 0.19) : Math.min(G.W * 0.2, G.H * 0.3);
      const next = [];
      for (const f of [() => seaPts(G.n, G.W, G.H), () => database(G.n, R * 0.88), () => network(G.n, R), () => solar(G.n, R * 0.86), () => shield(G.n, R), () => pin(G.n, R), () => finder(G.n, R), () => calendar(G.n, R)]) {
        await breathe(); if (id !== job) return;
        next.push(f());
      }
      S = next;
      u.r = R; u.cx = m ? 0 : G.W * 0.2; u.cy = m ? -G.H * 0.17 : -G.H * 0.02; u.shade = 0.72; cur = -2;
    };
    await fontReady(); await shapes();
    /* one invisible draw, so the graphics driver is ready before the scene is seen */
    G.from(S[0]); G.to(S[1]); u.a = 0; G.render(0);
    addEventListener("resize", () => { if (innerWidth === w0 && !FINE) return; w0 = innerWidth; G.size(); shapes(); });
    if (FINE) sec.addEventListener("pointermove", (e) => { const r = cv.getBoundingClientRect(); u.mx = e.clientX - G.W / 2; u.my = e.clientY - r.top - G.H / 2; mx = u.mx / G.W; my = u.my / G.H; }, { passive: true });
    const tilt = [-0.46, -0.14, -0.5, -0.08, -0.3, -0.06, -0.12];
    live(sec, (dt, t) => {
      if (fr++ < 90 && dt > 0.04 && ++slow === 30) G.draw = (G.n / 2) | 0;
      p += (prog(sec) - p) * Math.min(1, dt * 8);
      const q = Math.min(K - 0.001, p * K), i = Math.floor(q), f = q - i;
      if (i !== cur) { cur = i; G.from(S[i]); G.to(S[i + 1]); u.wave = i ? 0 : 1; u.c0 = i ? 1 : 0; if (p > 0.01) dispatchEvent(new CustomEvent("cc-step", { detail: i })); nav.forEach((b, k) => b.setAttribute("aria-current", k === i ? "true" : "false")); }
      u.p = cl(f / 0.5); u.sp = 0.7; u.burst = i ? 0.55 : 0.35; u.push = FINE ? 34 : 0;
      /* flat-fronted shapes swing, round ones keep turning */
      const turn = ((yaw + Math.PI) % (Math.PI * 2)) - Math.PI; yaw = i > 2 ? yaw + (Math.sin(t * 0.7) * 0.6 - turn) * Math.min(1, dt * 3) : yaw + dt * 0.42;
      const g = i || u.p > 0 ? 1 : 0;
      u.tx = (yaw + mx * 0.7) * (i ? 1 : u.p * g); u.ty += ((tilt[i] + my * 0.35) * (i ? 1 : u.p) - u.ty) * Math.min(1, dt * 4);
      u.a = Math.min(1, 0.25 + p * 30); nav[i].style.setProperty("--k", f.toFixed(3)); if (nav.last !== i) { nav.forEach((b, k) => { if (k !== i) b.style.setProperty("--k", k < i ? 1 : 0); }); nav.last = i; }
      head.classList.toggle("off", q > 0.14);
      caps.forEach((c, k) => { const on = k === i && f > (i ? 0.3 : 0.4); if (on !== c.classList.contains("on")) c.classList.toggle("on", on); });
      G.render(dt);
    });
  };
  once(sec, boot, "900px"); warm(boot);
}

/* ---------- 4. keycaps: press them, or type on a real keyboard ---------- */
function keys() {
  const sec = $("#stack"), ks = $$("#stack .key"); if (!ks.length) return;
  let seen = false; const tap = (k, q, hold = 130) => { k.classList.add("down"); if (!q) keySound(ks.indexOf(k)); setTimeout(() => k.classList.remove("down"), hold); };
  ks.forEach((k) => { k.addEventListener("pointerdown", () => tap(k)); if (FINE) k.addEventListener("pointerenter", () => tap(k)); });
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; }, { threshold: 0.25 }).observe(sec);
  addEventListener("keydown", (e) => {
    if (!seen || e.metaKey || e.ctrlKey || e.altKey || e.repeat || (e.target.closest && e.target.closest("input,textarea,.dlg"))) return;
    ks.filter((k) => k.dataset.c === e.key.toLowerCase()).forEach((k) => tap(k));
  });
  if (!RM) once($(".stk-l", sec), () => ks.forEach((k, i) => setTimeout(() => tap(k, true, 200), 250 + i * 70)), "-25% 0px");
}

/* ---------- 5. results: a card that follows the pointer, numbers that count ---------- */
function results() {
  const led = $("#ledger"); if (!led || RM) return;
  $$("li", led).forEach((li) => {
    const em = $("em", li), full = em.textContent, n = full.match(/\d+/); if (!n) return;
    once(li, () => { const o = { v: 0 }, N = +n[0]; gsap.to(o, { v: N, duration: 1.2, ease: "power3.out", delay: 0.2, onUpdate: () => { em.textContent = full.replace(n[0], Math.round(o.v)); }, onComplete: () => { em.textContent = full; } }); }, "-22% 0px");
  });
  if (!FINE) return;
  const card = document.createElement("div"); card.className = "res"; card.setAttribute("aria-hidden", "true"); card.innerHTML = "<div><i></i></div>"; document.body.appendChild(card);
  const inn = card.firstChild, tx = inn.firstChild, X = gsap.quickTo(card, "x", { duration: 0.55, ease: "power3" }), Y = gsap.quickTo(card, "y", { duration: 0.55, ease: "power3" }), R = gsap.quickTo(inn, "rotation", { duration: 0.6, ease: "power3" });
  let lx = 0, first = true;
  led.addEventListener("pointerover", (e) => {
    const li = e.target.closest("li"); if (!li || li.classList.contains("hot")) return;
    $$("li", led).forEach((q) => q.classList.toggle("hot", q === li)); led.classList.add("pick");
    const s = li.dataset.big; tx.textContent = s; gsap.fromTo(tx, { yPercent: 110 }, { yPercent: 0, duration: 0.5, ease: "power4.out" }); card.classList.add("on");
  });
  led.addEventListener("pointermove", (e) => { if (first) { gsap.set(card, { x: e.clientX, y: e.clientY }); first = false; } X(e.clientX); Y(e.clientY); R(cl((e.clientX - lx) * 0.9, -16, 16)); lx = e.clientX; }, { passive: true });
  led.addEventListener("pointerleave", () => { card.classList.remove("on"); led.classList.remove("pick"); $$("li", led).forEach((q) => q.classList.remove("hot")); first = true; });
}

/* ---------- 7. right now: a tiny language model and a split-flap board ---------- */
const BARD = "Shall I compare thee to a summer's day? Thou art more lovely and more temperate: Rough winds do shake the darling buds of May, And summer's lease hath all too short a date. Sometime too hot the eye of heaven shines, And often is his gold complexion dimm'd; And every fair from fair sometime declines, By chance or nature's changing course untrimm'd; But thy eternal summer shall not fade, Nor lose possession of that fair thou ow'st; Nor shall death brag thou wander'st in his shade, When in eternal lines to time thou grow'st: So long as men can breathe or eyes can see, So long lives this, and this gives life to thee. To be, or not to be, that is the question: Whether 'tis nobler in the mind to suffer The slings and arrows of outrageous fortune, Or to take arms against a sea of troubles And by opposing end them. To sleep, perchance to dream, ay, there's the rub: For in that sleep of death what dreams may come, When we have shuffled off this mortal coil, Must give us pause. Tomorrow, and tomorrow, and tomorrow, Creeps in this petty pace from day to day, To the last syllable of recorded time; And all our yesterdays have lighted fools The way to dusty death. Out, out, brief candle! Life's but a walking shadow, a poor player, That struts and frets his hour upon the stage, And then is heard no more. All the world's a stage, And all the men and women merely players; They have their exits and their entrances, And one man in his time plays many parts. ";
function now() {
  const out = $("#gen"), fl = $("#flap");
  if (out) {
    const O = 4, T = {}; for (let i = 0; i < BARD.length; i++) { const k = (BARD + BARD.slice(0, 9)).slice(i, i + O); (T[k] = T[k] || []).push((BARD + BARD.slice(0, 9))[i + O]); }
    let s = "Shall I "; const step = () => { const o = T[s.slice(-O)] || [" "]; s += o[(Math.random() * o.length) | 0]; };
    if (RM) { for (let i = 0; i < 130; i++) step(); out.textContent = s; } else {
      let acc = 0; const cap = () => Math.floor(out.clientWidth / 8.2) * 4;
      live(out, (dt) => { acc += dt; let ch = false; while (acc > 0.034) { acc -= 0.034; if (s.length > cap()) s = s.slice(s.indexOf(" ", Math.floor(cap() / 4)) + 1); step(); ch = true; } if (ch) out.textContent = s; });
    }
  }
  if (fl) {
    const M = ["AI INTERNSHIP", "ML INTERNSHIP", "SOFTWARE ROLE", "MALAYSIA", "OR ABROAD"], N = 13, A = " ABCDEFGHIJKLMNOPQRSTUVWXYZ"; let k = 0, wait = 0;
    const pad = (m) => m.padEnd(N, " "), cell = Array.from({ length: N }, (_, i) => { const e = document.createElement("span"); e.textContent = pad(M[0])[i]; fl.appendChild(e); return { e, at: A.indexOf(pad(M[0])[i]), to: 0, n: 0 }; });
    if (RM) return;
    let acc = 0; cell.forEach((c) => { c.to = c.at; });
    live(fl, (dt) => {
      acc += dt; if (acc < 0.05) return; acc = 0; let busy = false;
      cell.forEach((c) => { if (c.at === c.to) return; busy = true; const gap = (c.to - c.at + A.length) % A.length; c.at = (c.at + (gap > 9 ? 3 : 1)) % A.length; c.e.textContent = A[c.at]; c.e.classList.remove("f"); void c.e.offsetWidth; c.e.classList.add("f"); });
      wait = busy ? 0 : wait + 0.05; if (wait > 1.9) { wait = 0; k = (k + 1) % M.length; const m = pad(M[k]); cell.forEach((c, i) => { c.to = A.indexOf(m[i]); }); }
    });
  }
}

/* ---------- 8. headings stretch towards the pointer ---------- */
function elastic() {
  if (!FINE || RM) return;
  const hs = $$(".head h2.sw, #contact h2"), L = [];
  const split = (n) => Array.from(n.childNodes).forEach((c) => {
    if (c.nodeType === 1) { split(c); return; }
    if (c.nodeType !== 3 || !c.nodeValue.trim()) return;
    const f = document.createDocumentFragment();
    c.nodeValue.split(/(\s+)/).forEach((w) => { if (!w) return; if (/^\s+$/.test(w)) { f.append(" "); return; } const o = document.createElement("span"); o.className = "el-w"; o.setAttribute("aria-hidden", "true"); for (const ch of w) { const s = document.createElement("span"); s.className = "el"; s.textContent = ch; o.append(s); } f.append(o); });
    c.replaceWith(f);
  });
  hs.forEach((h) => { if (!h.hasAttribute("aria-label")) h.setAttribute("aria-label", h.textContent.trim()); split(h); L.push({ h, on: false, c: $$(".el", h).map((e) => ({ e, v: 0, x: 0 })) }); });
  let mx = -999, my = -999, raf = 0;
  const io = new IntersectionObserver((en) => en.forEach((x) => { L.find((l) => l.h === x.target).on = x.isIntersecting; })); hs.forEach((h) => io.observe(h));
  const tick = () => {
    let busy = false;
    L.forEach((l) => {
      if (!l.on) return; const r = l.h.getBoundingClientRect(), nearY = my > r.top - 130 && my < r.bottom + 130;
      if (!nearY && !l.hot) return; l.hot = false;
      const box = l.c.map((q) => q.e.getBoundingClientRect());
      l.c.forEach((q, i) => { const b = box[i], d = Math.hypot((b.left + b.width / 2 - mx), (b.bottom - b.height / (1 + q.v) / 2 - my) * 0.9), t = nearY ? Math.exp(-d * d / 15000) * 0.42 : 0; q.v += (t - q.v) * 0.16; if (Math.abs(t - q.v) > 0.002 || q.v > 0.004) { l.hot = true; busy = true; } else q.v = 0; });
      l.c.forEach((q) => { q.e.style.transform = q.v ? `scale(${(1 - q.v * 0.12).toFixed(3)},${(1 + q.v).toFixed(3)})` : ""; });
    });
    raf = busy ? requestAnimationFrame(tick) : 0;
  };
  addEventListener("pointermove", (e) => { mx = e.clientX; my = e.clientY; if (!raf) raf = requestAnimationFrame(tick); }, { passive: true });
}

export function initScenes() {
  [forge, keys, results, now, elastic].forEach((f) => { try { f(); } catch (e) { console.error(f.name, e); } });
  ScrollTrigger.refresh();
}
