/* Premium motion layer: Lenis smooth scroll, GSAP ScrollTrigger (pinned section,
   horizontal scroll, image reveals) and a magnetic cursor. Everything heavy is
   desktop-only (fine pointer); phones keep native scrolling and only get light
   transform/opacity reveals, so nothing can lag there. */
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import Lenis from "lenis";

gsap.registerPlugin(ScrollTrigger);

const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;
const FINE = matchMedia("(hover: hover) and (pointer: fine)").matches;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

/* 1. Lenis, desktop only. Touch screens keep the browser's own momentum scroll. */
function smooth() {
  if (!FINE || RM) return;
  const l = new Lenis({ lerp: 0.1, smoothWheel: true, anchors: { offset: -84 } });
  window.__lenis = l;
  l.on("scroll", ScrollTrigger.update);
  gsap.ticker.add((t) => l.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
  $$(".dlg, .dlg-body").forEach((el) => el.setAttribute("data-lenis-prevent", ""));
}

/* 2. Scroll-driven pieces. matchMedia reverts everything cleanly on resize. */
function scrollScenes() {
  if (RM) return;
  const mm = gsap.matchMedia();

  /* every size: portrait drifts slower than the page, Off-screen panels rise in */
  mm.add("(min-width: 1px)", () => {
    const pt = $(".pt-in");
    if (pt) {
      gsap.fromTo(pt, { yPercent: 3 }, {
        yPercent: -3, ease: "none",
        scrollTrigger: { trigger: "#intro", start: "top bottom", end: "bottom top", scrub: 0.5 },
      });
    }
    const panels = $$("#oa .oa-p");
    if (panels.length) {
      gsap.from(panels, {
        y: 56, opacity: 0, duration: 0.9, ease: "power3.out", stagger: 0.09,
        scrollTrigger: { trigger: "#oa", start: "top 88%", once: true },
      });
    }
  });

  /* desktop only: pinned degree section and clip reveal */
  mm.add("(min-width: 861px) and (hover: hover) and (pointer: fine)", () => {
    const oa = $("#oa");
    if (oa) {
      gsap.fromTo(oa, { clipPath: "inset(12% 7% 12% 7% round 22px)" }, {
        clipPath: "inset(0% 0% 0% 0% round 22px)", ease: "none",
        scrollTrigger: { trigger: oa, start: "top 92%", end: "top 38%", scrub: 0.6 },
      });
    }

    const deg = $("#degree");
    const rows = $$("#degree dl > div");
    if (deg && rows.length) {
      gsap.set(rows, { opacity: 0.12, x: -44 });
      const fits = deg.offsetHeight < innerHeight - 100;
      gsap.timeline({
        scrollTrigger: fits
          ? { trigger: deg, start: "top top+=70", end: "+=75%", pin: true, scrub: 0.6, anticipatePin: 1 }
          : { trigger: "#degree dl", start: "top 88%", end: "bottom 55%", scrub: 0.6 },
      }).to(rows, { opacity: 1, x: 0, stagger: 0.3, ease: "none", duration: 0.6 });
    }
  });

  const refresh = () => ScrollTrigger.refresh();
  addEventListener("load", refresh);
  setTimeout(refresh, 1800);
  setTimeout(refresh, 4200);
}

/* 3. Cursor: dot + ring that grows on links and names what you can do. */
const KINDS = [
  ["#gate-skip,#gate .snd", ""],
  ["#gate", "Enter"],
  [".ou-o", "Throw"],
  [".key", "Press"],
  ["input,textarea,select", "off"],
  [".obj", "Drag"],
  [".skf", "Drag"],
  [".cc", "View"],
  [".oa-p", "Open"],
  [".sph-w", "Spin"],
  [".pt", "Look"],
  ["a,button,.pill,[role=button],label,summary", ""],
];

function cursor() {
  if (!FINE || RM) return;
  const root = document.documentElement;
  const dot = document.createElement("div");
  const ring = document.createElement("div");
  dot.className = "cur-d";
  ring.className = "cur-r";
  ring.innerHTML = "<span></span>";
  dot.setAttribute("aria-hidden", "true");
  ring.setAttribute("aria-hidden", "true");
  document.body.append(dot, ring);
  const label = ring.firstChild;
  let px = 0, py = 0;
  gsap.set([dot, ring], { xPercent: -50, yPercent: -50, x: -100, y: -100 });
  const dx = gsap.quickTo(dot, "x", { duration: 0.08, ease: "power3" });
  const dy = gsap.quickTo(dot, "y", { duration: 0.08, ease: "power3" });
  const rx = gsap.quickTo(ring, "x", { duration: 0.42, ease: "power3" });
  const ry = gsap.quickTo(ring, "y", { duration: 0.42, ease: "power3" });
  let shown = false, last = "";

  const setState = (t) => {
    let kind = null;
    if (t && t.closest) {
      for (const [sel, name] of KINDS) { if (t.closest(sel)) { kind = name; break; } }
    }
    const key = kind === null ? "n" : kind;
    if (key === last) return;
    last = key;
    const off = kind === "off";
    ring.classList.toggle("is-off", off);
    dot.classList.toggle("is-off", off);
    ring.classList.toggle("is-link", kind !== null && !off && kind === "");
    ring.classList.toggle("has-label", kind !== null && !off && kind !== "");
    dot.classList.toggle("is-hid", kind !== null && !off && kind !== "");
    label.textContent = kind && kind !== "off" ? kind : "";
  };

  addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    if (!shown) {
      shown = true;
      gsap.set([dot, ring], { x: e.clientX, y: e.clientY });
      root.classList.add("cur-on");
    }
    px = e.clientX; py = e.clientY;
    dx(e.clientX); dy(e.clientY); rx(e.clientX); ry(e.clientY);
    setState(e.target);
  }, { passive: true });
  addEventListener("cur-refresh", () => { const t = shown && document.elementFromPoint(px, py); if (t) setState(t); });
  addEventListener("pointerdown", () => ring.classList.add("down"), { passive: true });
  addEventListener("pointerup", () => ring.classList.remove("down"), { passive: true });
  root.addEventListener("mouseleave", () => root.classList.remove("cur-on"));
  root.addEventListener("mouseenter", () => { if (shown) root.classList.add("cur-on"); });
  root.classList.add("cur");

  /* magnetic pull on the main buttons */
  $$(".pill, .oa-a, #copy, .arr").forEach((el) => {
    el.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      const r = el.getBoundingClientRect();
      gsap.to(el, {
        x: (e.clientX - (r.left + r.width / 2)) * 0.28,
        y: (e.clientY - (r.top + r.height / 2)) * 0.28,
        duration: 0.35, ease: "power3.out", overwrite: "auto",
      });
    });
    el.addEventListener("pointerleave", () => {
      gsap.to(el, { x: 0, y: 0, duration: 0.7, ease: "elastic.out(1,0.5)", overwrite: "auto" });
    });
  });
}

export function initMotion() {
  try { smooth(); } catch (e) { console.error(e); }
  try { scrollScenes(); } catch (e) { console.error(e); }
  try { cursor(); } catch (e) { console.error(e); }
}
