/* Closing: the same characters come back to say goodbye, and the desk gets
   tipped out onto the floor. Objects can be picked up and thrown. */
import { createGlyphs, seaPts, textPts, fontReady, fitText } from "./glyphs.js";
import { land, grab } from "./sound.js";
import { playIntro } from "./intro.js";
import { warm, breathe } from "./warm.js";

const RM = matchMedia("(prefers-reduced-motion: reduce)").matches;

export function initOutro() {
  const sec = document.getElementById("outro"); if (!sec) return;
  const st = sec.querySelector(".ou-st"), cv = sec.querySelector("canvas"), box = sec.querySelector(".ou-objs"), rep = sec.querySelector("#replay");
  if (RM) { rep.remove(); return; }
  rep.addEventListener("click", playIntro);
  const objs = Array.from(box.children), fine = matchMedia("(hover:hover) and (pointer:fine)").matches;
  let G = null, near = false, raf = 0, last = 0, P = null, tx = 0, ty = 0, p = 0;

  function shapes() {
    const W = G.W, H = G.H, m = W < 861, f = fitText("See you", H * (m ? 0.22 : 0.3), W * (m ? 0.8 : 0.62)), s = f.size;
    const y = (m ? -0.2 : -0.15) * H;
    const sea = seaPts(G.n, W, H);
    G.from(sea); G.to(textPts(G.n, W, H, [{ ...f, x: 0, y: y - s * 0.06 }, { ...fitText("soon.", s, W), x: 0, y: y + s * 0.8, brass: true }], 40));
  }
  const prog = () => { const r = sec.getBoundingClientRect(); return Math.max(0, Math.min(1, -r.top / Math.max(1, r.height - innerHeight))); };

  /* ---------- physics, loaded only when the ending is close ---------- */
  function physics(M) {
    const { Engine, Bodies, Body, Composite, Sleeping, Events, Query } = M;
    const en = Engine.create({ enableSleeping: true }); en.gravity.y = 1.15;
    let W = 0, H = 0, walls = [], bodies = [], live = false, held = null, acc = 0;
    const build = () => {
      Composite.clear(en.world, false); W = st.clientWidth; H = st.clientHeight;
      const fl = H - parseFloat(getComputedStyle(box).getPropertyValue("--floor"));
      const o = { isStatic: true, friction: 0.9 };
      walls = [Bodies.rectangle(W / 2, fl + 100, W * 3, 200, o), Bodies.rectangle(-100, 0, 200, H * 6, o), Bodies.rectangle(W + 100, 0, 200, H * 6, o)];
      Composite.add(en.world, walls); bodies = [];
      objs.forEach((el, i) => {
        const w = el.offsetWidth, h = el.offsetHeight, k = el.dataset.k, opt = { restitution: 0.28, friction: 0.55, frictionAir: 0.012, density: 0.0012 };
        const x = W * (0.12 + 0.76 * (((i * 7) % objs.length) + 0.5) / objs.length), y = -160 - i * Math.min(190, H * 0.2);
        const b = k === "c" ? Bodies.circle(x, y, Math.min(w, h) * 0.49, opt) : Bodies.rectangle(x, y, w * (k === "b" ? 0.84 : 0.95), h * (k === "b" ? 0.86 : 0.95), { ...opt, chamfer: { radius: 10 } });
        Body.setAngle(b, ((i % 5) - 2) * 0.28); b.el = el; b.w = w; b.h = h; bodies.push(b); el.style.visibility = "hidden";
      });
    };
    Events.on(en, "collisionStart", (e) => e.pairs.forEach((q) => { const v = Math.max(q.bodyA.speed, q.bodyB.speed); if (v > 4) land(v); }));
    const paint = () => bodies.forEach((b) => { b.el.style.transform = `translate3d(${(b.position.x - b.w / 2).toFixed(1)}px,${(b.position.y - b.h / 2).toFixed(1)}px,0) rotate(${b.angle.toFixed(3)}rad)`; });
    build();
    objs.forEach((el, i) => {
      el.addEventListener("pointerdown", (e) => {
        if (!live) return; e.preventDefault(); el.setPointerCapture(e.pointerId); const b = bodies[i];
        bodies.forEach((q) => Sleeping.set(q, false)); grab();
        held = { b, x: e.clientX, y: e.clientY, ox: b.position.x - e.clientX, oy: b.position.y - e.clientY };
      });
      el.addEventListener("pointermove", (e) => { if (held && held.b === bodies[i]) { held.x = e.clientX; held.y = e.clientY; } });
      const up = () => { held = null; };
      el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up); el.addEventListener("lostpointercapture", up);
    });
    return {
      drop() { if (live) return; live = true; build(); Composite.add(en.world, bodies); objs.forEach((el) => { el.style.visibility = "visible"; }); paint(); },
      reset() { if (!live) return; live = false; held = null; build(); },
      step(dt) {
        if (!live) return;
        acc = Math.min(acc + dt * 1000, 50);
        while (acc >= 1000 / 60) {
          acc -= 1000 / 60;
          if (held) {
            const b = held.b, vx = (held.x + held.ox - b.position.x) * 0.24, vy = (held.y + held.oy - b.position.y) * 0.24, q = Math.min(1, 42 / (Math.hypot(vx, vy) + 0.01));
            Body.setVelocity(b, { x: vx * q, y: vy * q }); Body.setAngularVelocity(b, b.angularVelocity * 0.9);
          }
          Engine.update(en, 1000 / 60);
          bodies.forEach((b) => { if (b.position.y > H + 300 || b.position.x < -300 || b.position.x > W + 300) { Body.setPosition(b, { x: W / 2, y: -120 }); Body.setVelocity(b, { x: 0, y: 0 }); } });
        }
        paint();
      },
      resize() { const w = live; live = false; build(); if (w) this.drop(); },
    };
  }

  const tick = (now) => {
    raf = near ? requestAnimationFrame(tick) : 0;
    const dt = Math.min(0.05, (now - (last || now)) / 1000); last = now;
    p += (prog() - p) * Math.min(1, dt * 9);
    const u = G.u; u.p = Math.min(1, p / 0.62); u.a = Math.min(1, 0.15 + p * 6);
    u.push = fine ? Math.max(0, u.p - 0.8) * 260 : 0;
    const ease = 1 - Math.pow(0.93, dt * 60);
    u.tx += (tx * u.p - u.tx) * ease; u.ty += (ty * u.p - u.ty) * ease;
    G.render(dt);
    st.classList.toggle("on", p > 0.55);
    if (P) { if (p > 0.6) P.drop(); else if (p < 0.3) P.reset(); P.step(dt); }
  };
  let booted = false;
  async function boot() {
    if (booted) return; booted = true;
    try { G = createGlyphs(cv, innerWidth < 861 ? 5600 : 14000); } catch (e) { console.error(e); }
    if (!G) { sec.classList.add("flat"); return; }
    G.u.burst = 0.3; G.u.sp = 0.8;
    await fontReady(); await breathe(); shapes();
    await breathe(); G.u.a = 0; G.render(0);
    let w = innerWidth;
    addEventListener("resize", () => { if (innerWidth === w && !fine) return; w = innerWidth; G.size(); shapes(); if (P) P.resize(); });
    const go = () => { if (near && !raf) { last = 0; raf = requestAnimationFrame(tick); } };
    new IntersectionObserver(([e]) => { near = e.isIntersecting; go(); }).observe(sec);
    if (fine) st.addEventListener("pointermove", (e) => {
      const r = st.getBoundingClientRect(); G.u.mx = e.clientX - G.W / 2; G.u.my = e.clientY - r.top - G.H / 2;
      tx = -G.u.mx / G.W * 0.4; ty = G.u.my / G.H * 0.2;
    }, { passive: true });
    try { const M = await import("matter-js"); await Promise.all(Array.from(box.querySelectorAll("img")).map((i) => { i.loading = "eager"; return i.decode().catch(() => {}); })); P = physics(M.default || M); } catch (e) { console.error(e); }
  }
  new IntersectionObserver(([e], io) => { if (e.isIntersecting) { io.disconnect(); boot(); } }, { rootMargin: "1400px" }).observe(sec);
  warm(boot);
}
