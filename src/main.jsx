import React, { Suspense, lazy, useEffect, useRef, useState } from "react";
import { createRoot } from "react-dom/client";
import "./tui/style.css";
import { AnimatedTopDock } from "./tui/shaders/animated-top-dock/AnimatedTopDock.js";
import { ElementsCollection } from "./tui/shaders/elements/ElementsCollection.js";

import { initSound } from "./sound.js";
import { initFx } from "./fx.js";
import { initIntro } from "./intro.js";
import { initOutro } from "./outro.js";
import { initScenes } from "./scenes.js";
import { warm, rehearse } from "./warm.js";
import HalftoneWordmarkFooter from "./HalftoneFooter.jsx";

const Sketch = lazy(() => import("./sb/Sketch.jsx"));
const WireframeForms = lazy(() =>
  import("./tui/shaders/neuform-isolated/NeuformBatchEffects.js").then((m) => ({ default: m.WireframeForms }))
);

/* mount a heavy effect only once its box is near the viewport */
function InView({ children, margin = "400px", section }) {
  const ref = useRef(null);
  const [on, setOn] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!("IntersectionObserver" in window)) { setOn(true); return; }
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setOn(true); io.disconnect(); } }, { rootMargin: margin });
    io.observe(el);
    warm(() => { setOn(true); io.disconnect(); return new Promise((r) => setTimeout(r, 120)); }, 0);
    if (section) warm(() => rehearse(document.querySelector(section), { ms: 450 }), 0);
    return () => io.disconnect();
  }, [margin]);
  return <div ref={ref} style={{ position: "absolute", inset: 0 }}>{on ? <Suspense fallback={null}>{children}</Suspense> : null}</div>;
}

function mount(id, node) {
  const el = document.getElementById(id);
  if (el) createRoot(el).render(node);
}

mount("dock", <div className="shader-frame-dock"><AnimatedTopDock variant="sable" proximity={122} spring={0.19} damping={0.7} widthGrowth={17} heightGrowth={16} drop={3.5} /></div>);
mount("sk", <InView><Sketch /></InView>);

/* a card in the carousel asks the page to open that project's brief */
window.addEventListener("message", (e) => {
  const d = e.data;
  if (!d || d.type !== "open-project" || typeof d.id !== "string") return;
  if (!/^[a-z]+$/.test(d.id)) return;
  const b = document.createElement("button");
  b.setAttribute("data-open", d.id);
  b.style.display = "none";
  document.body.appendChild(b);
  b.click();
  b.remove();
});


function ContactWordmark() {
  const mq = useRef(typeof window !== "undefined" && window.matchMedia ? window.matchMedia("(min-width: 861px)") : null);
  const [vertical, setVertical] = useState(mq.current ? mq.current.matches : true);
  useEffect(() => {
    const m = mq.current; if (!m) return;
    const f = () => setVertical(m.matches);
    m.addEventListener ? m.addEventListener("change", f) : m.addListener(f);
    return () => { m.removeEventListener ? m.removeEventListener("change", f) : m.removeListener(f); };
  }, []);
  const pal = { background: "transparent", ink: "#24231f", warm: "#d4672d" };
  return (
    <InView margin="300px" section="#contact">
      {vertical
        ? <div className="hv-in"><HalftoneWordmarkFooter wordmark="raiyaan" bare rotate crop={-0.3} palette={pal} height="100%" dotGap={5} radius={70} /></div>
        : <HalftoneWordmarkFooter wordmark="raiyaan" bare crop={-0.3} palette={pal} height="100%" dotGap={4} radius={50} />}
    </InView>
  );
}
mount("hwf", <ContactWordmark />);

["#stack", "#offscreen", "#experience", "#latest"].forEach((s) => warm(() => rehearse(document.querySelector(s)), 2));

initSound();
initFx();
try { initIntro(); } catch (e) { console.error(e); if (window.__introEnd) window.__introEnd(); document.documentElement.classList.remove("intro-on"); }
try { initScenes(); } catch (e) { console.error(e); }
try { initOutro(); } catch (e) { console.error(e); }
