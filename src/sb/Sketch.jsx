import React, { useEffect, useMemo, useRef } from "react";
import { warm, rehearse } from "../warm.js";
import { CANONICAL_SKETCHBOOK_HTML } from "../tui/shaders/sketchbook/sketchbookDocument.js";
import s0 from "./s0.webp";
import s1 from "./s1.webp";
import s3 from "./s3.webp";
import s4 from "./s4.webp";
import s5 from "./s5.webp";
import s6 from "./s6.webp";
import s7 from "./s7.webp";
import s8 from "./s8.webp";
import fSerif from "./instrument-serif.woff2";
import fItalic from "./instrument-serif-italic.woff2";
import fNews from "./newsreader.woff2";

const PAGES = [
  { url: s0, title: "Hello", place: "Raiyaan" },
  { url: s1, title: "VaultDB", place: "Database from scratch" },
  { url: s3, title: "GPT from Scratch", place: "Language model" },
  { url: s4, title: "NaviSense", place: "Indoor navigation" },
  { url: s5, title: "FindBack", place: "Lost and found" },
  { url: s6, title: "UniResource Hub", place: "Campus booking app" },
  { url: s7, title: "What I am studying", place: "This semester" },
  { url: s8, title: "A letter to my future self", place: "Open in 2036" },
];

const HOST = `<style id="host">
:root{--paper:#efebe1;--ink:#24231f;--ink-soft:rgba(36,35,31,.62);--ink-faint:rgba(36,35,31,.42);--hairline:rgba(36,35,31,.16)}
html,body,.page{width:100%;height:100%;min-height:0;overflow:hidden;background:#efebe1}
body>.wash{display:none}
.page>.top,.page>.rule,.page>.about,.page>.plates,.page>.contact,.page>.foot{display:none!important}
#sketchbook{width:100%;height:100%;min-height:0;padding:12px 0 10px;align-content:center}
#sketchbook>.botany,#sketchbook>.hero-kicker,#sketchbook>.hero-down{display:none!important}
#sketchbook .sb-wrap{gap:8px}
#sketchbook .sb-3d{max-width:min(980px,94vw)}
#sketchbook .sb-captions{min-height:18px}
#sketchbook .sb-wrap.intro :is(.sb-full img,.sb-half-img){filter:none!important}
@media(max-width:640px){#sketchbook{padding:4px 0}#sketchbook .sb-wrap{gap:5px}#sketchbook .sb-3d{max-width:100vw}}
</style>`;

function build() {
  let h = CANONICAL_SKETCHBOOK_HTML;
  h = h.replace("url(sketchbook/instrument-serif.woff2)", `url(${fSerif})`)
       .replace("url(sketchbook/instrument-serif-italic.woff2)", `url(${fItalic})`)
       .replace("url(sketchbook/newsreader.woff2)", `url(${fNews})`);
  const a = h.indexOf("const PAGES=["), b = h.indexOf("PAGES.forEach(p=>p.url=DIR+p.file);");
  if (a < 0 || b < 0) throw new Error("sketchbook source changed");
  h = h.slice(0, a) + "const PAGES=" + JSON.stringify(PAGES) + ";\n" + h.slice(b + "PAGES.forEach(p=>p.url=DIR+p.file);".length);
  h = h.replace("const M=PAGES.length, LAND=6;", "const M=PAGES.length, LAND=0;");
  h = h.replace("function commit(){\n  if(!turn)return;", "function commit(){\n  if(!turn)return;\n  try{parent.postMessage({type:'sb-turn'},'*');}catch(e){}");
  h = h.replace("Drag the page to turn · Drag the glass across it", "Drag a page to turn it · Drag the glass over the ink");
  /* the opening flick through the pages waits until the page says the book is in view */
  if (!h.includes("setTimeout(startIntro,220);")) throw new Error("sketchbook source changed");
  h = h.replace("setTimeout(startIntro,220);", "booted=true;parent.postMessage({type:'sb-ready'},'*');if(wanted)startIntro();");
  h = h.replace("let riffle=null,", `let booted=false,wanted=false;
addEventListener('message',e=>{
  if(e.source!==parent||!e.data)return;
  if(e.data.type==='sb-play'&&!wanted){wanted=true;if(booted&&!turn)startIntro();}
  /* half a page turn, drawn once out of sight */
  if(e.data.type==='sb-warm'&&booted&&!wanted&&!turn){startTurn('next',.4);setTimeout(()=>{turn=null;idx=0;paint();if(wanted)startIntro();},200);}
});
let riffle=null,`);
  return h.replace("</head>", HOST + "</head>");
}

export default function Sketch() {
  const doc = useMemo(build, []), ref = useRef(null);
  useEffect(() => {
    const f = ref.current, say = (type) => f.contentWindow && f.contentWindow.postMessage({ type }, "*");
    let loaded = false, seen = false;
    const play = () => { if (loaded && seen) say("sb-play"); };
    const onLoad = () => { loaded = true; play(); };
    f.addEventListener("load", onLoad);
    const io = new IntersectionObserver(([e]) => { if (!e.isIntersecting || document.documentElement.classList.contains("intro-on") || f.closest("[data-rehearse]")) return; seen = true; io.disconnect(); play(); }, { threshold: 0.4 });
    io.observe(f);
    /* drawing the book ahead of time only helps once its pages are decoded */
    const onReady = (e) => {
      if (e.source !== f.contentWindow || !e.data || e.data.type !== "sb-ready") return;
      warm(() => { setTimeout(() => say("sb-warm"), 200); return rehearse(document.getElementById("skf"), { ms: 600, move: true }); }, 0);
    };
    addEventListener("message", onReady);
    return () => { io.disconnect(); f.removeEventListener("load", onLoad); removeEventListener("message", onReady); };
  }, []);
  return (
    <iframe
      ref={ref}
      title="Sketchbook of projects and a letter to my future self"
      srcDoc={doc}
      sandbox="allow-scripts"
      style={{ position: "absolute", inset: 0, width: "100%", height: "100%", border: 0, background: "#000" }}
    />
  );
}
