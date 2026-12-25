/* On a computer, heavy scenes get ready while the opening covers the page, one small
   step at a time, so the first scroll never has to stop and build them. The moment
   someone enters, whatever is left is dropped and each scene loads as it comes near.
   Phones skip all of this: there it made the first screen stutter for no gain. */
const DESK = matchMedia("(min-width: 861px) and (hover: hover) and (pointer: fine)").matches;
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
const idle = () => new Promise((r) => { if ("requestIdleCallback" in window) requestIdleCallback(() => r(), { timeout: 300 }); else setTimeout(r, 24); });
const covered = () => { const g = document.getElementById("gate"); return !!g && g.classList.contains("ready") && !g.classList.contains("lift") && !g.classList.contains("go"); };

/* give the browser a frame between two pieces of work */
export const breathe = () => new Promise((r) => setTimeout(r, 0));

const jobs = [];
let begun = false, busy = false;
async function run() {
  if (!begun || busy) return;
  busy = true;
  while (jobs.length) {
    await idle();
    if (!covered()) { jobs.length = 0; break; }
    try { await jobs.shift().f(); } catch (e) { console.error(e); }
  }
  busy = false;
}
/* called once the opening has settled and is waiting for the visitor */
export const startWarm = () => { begun = true; run(); };

/* queue f; jobs run one after another, lowest order first */
export function warm(f, order = 1) {
  if (!DESK) return;
  const i = jobs.findIndex((j) => j.order > order);
  jobs.splice(i < 0 ? jobs.length : i, 0, { f, order });
  run();
}

/* The first paint of a heavy piece is the slow one, so it is done once behind the
   opening. A copy is used, so reveals and scroll positions of the real section are
   untouched. move: true slides the piece itself, for what cannot be copied (an iframe). */
export async function rehearse(el, { ms = 350, move = false } = {}) {
  if (!el || !covered()) return;
  const g = document.getElementById("gate"), r = el.getBoundingClientRect(), vh = innerHeight, was = el.style.translate;
  let box = null, it = el;
  if (move) el.dataset.rehearse = "";
  else {
    box = document.createElement("div");
    box.inert = true; box.setAttribute("aria-hidden", "true");
    box.style.cssText = "position:fixed;inset:0;overflow:hidden;pointer-events:none;z-index:1";
    it = el.cloneNode(true);
    it.style.cssText += `;position:absolute;top:0;left:${r.left}px;width:${r.width}px;margin:0`;
    box.append(it); el.parentNode.append(box);
  }
  g.style.opacity = "0.999"; // a fully opaque cover would let the browser skip what is behind it
  /* a piece taller than the screen slides through it, a shorter one rises to the middle */
  const top = move ? r.top : 0, from = vh * 0.8, to = r.height > vh ? vh - r.height : (vh - r.height) / 2, t0 = performance.now();
  for (let t = 0; t < ms && covered(); t = performance.now() - t0) {
    it.style.translate = `0 ${Math.round(from + (to - from) * Math.min(1, (1.2 * t) / ms) - top)}px`;
    await pause(16);
  }
  if (box) box.remove(); else { el.style.translate = was; delete el.dataset.rehearse; }
  g.style.opacity = "";
}
