/* One WebGL point cloud made of typed characters. Every position is computed in
   the vertex shader, so morphing thousands of glyphs costs the CPU nothing. */
const CH = "01{}<>/=+*#%&@$8()[]?RraiyaanbuldABDUL37xkwe5S2&#@R";
const F = 900; // focal length in px

const VS = `
attribute vec3 aA,aB;attribute float aCA,aCB;attribute vec4 aR;
uniform vec2 uRes,uM,uTilt,uC;uniform float uShade,uC0,uR,uT,uP,uSp,uWave,uBurst,uPush,uSA,uSB,uDpr;
varying float vC,vG,vF;
void main(){
  float k=clamp(uP*(1.+uSp)-aR.x*uSp,0.,1.);k=k*k*k*(k*(k*6.-15.)+10.);
  vec3 p=mix(aA,aB,k);
  p.y+=uWave*(1.-k)*(sin(aA.x*.0055+uT*1.1)+sin(aA.z*.0075-uT*1.7+aA.x*.003))*uRes.y*.03;
  float b=sin(k*3.14159),an=aR.y*6.2832+k*2.2;
  p+=b*uBurst*vec3(cos(an)*uRes.x*.34*aR.z,sin(an)*uRes.y*.38*aR.z,-aR.w*820.);
  float cy=cos(uTilt.x),sy=sin(uTilt.x),cx=cos(uTilt.y),sx=sin(uTilt.y);
  p.xz=vec2(cy*p.x+sy*p.z,-sy*p.x+cy*p.z);p.yz=vec2(cx*p.y-sx*p.z,sx*p.y+cx*p.z);
  float s=${F}./max(${F}.+p.z,40.);
  vec2 q=p.xy*s+uC*mix(uC0,1.,k),m=q-uM;
  q+=m/(length(m)+.001)*uPush*exp(-dot(m,m)/13000.);
  gl_Position=vec4(q.x*2./uRes.x,-q.y*2./uRes.y,0.,1.);
  gl_PointSize=clamp(mix(uSA,uSB,k)*s*uDpr,1.,84.);
  vC=mix(aCA,aCB,k);
  float fl=b>.02?floor(uT*14.+aR.w*9.):floor(uT*.35+aR.w*9.);
  vG=mod(floor(aR.w*51.)+fl*step(.0,b)*7.,51.);
  vF=mix(1.-smoothstep(500.,2300.,aA.z),1.,k)*(1.-(uShade>0.?0.:.6)*smoothstep(0.,60.,aB.z*k))*(1.-uShade*mix(uC0,1.,k)*smoothstep(-uR*.6,uR,p.z));
}`;
const FS = `
precision mediump float;varying float vC,vG,vF;uniform sampler2D uX;uniform float uA;
void main(){
  float g=floor(vG+.5);vec2 c=vec2(mod(g,8.),floor(g/8.));
  float a=texture2D(uX,(c+gl_PointCoord)/8.).a*vF*uA;if(a<.02)discard;
  gl_FragColor=vec4(mix(vec3(.141,.137,.122),vec3(.831,.404,.176),vC)*a,a);
}`;

function atlas() {
  const c = document.createElement("canvas"); c.width = c.height = 512;
  const x = c.getContext("2d"); x.font = "700 56px 'IBM Plex Mono',ui-monospace,Menlo,monospace";
  x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = "#fff";
  for (let i = 0; i < 51; i++) { const a = (i % 8) * 64 + 32, b = ((i / 8) | 0) * 64 + 34; x.fillText(CH[i], a, b); x.lineWidth = 3; x.strokeStyle = "#fff"; x.strokeText(CH[i], a, b); }
  return c;
}

/* the opening shape: a slow sea of characters running to the horizon */
export function seaPts(n, W, H) {
  const p = new Float32Array(n * 3), c = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const z = -420 + Math.pow(Math.random(), 0.8) * 2700, w = W * 0.62 * (F + z) / F;
    p[i * 3] = (Math.random() * 2 - 1) * w; p[i * 3 + 1] = H * 0.3; p[i * 3 + 2] = z;
    c[i] = Math.random() < 0.09 ? 1 : 0;
  }
  return { p, c, s: 15 };
}

/* Safari's canvas ignores condensed widths, so measure the headline style in the page and squeeze the letters to match */
export function fitText(t, size, max) {
  const e = document.createElement("span");
  e.textContent = t; e.style.cssText = "position:absolute;left:-9999px;top:0;white-space:nowrap;visibility:hidden;font:800 100px/1 'Bricolage Grotesque','Arial Narrow',sans-serif;font-variation-settings:'wdth' 78;letter-spacing:-.02em";
  document.body.appendChild(e); const r = e.getBoundingClientRect().width / 100; e.remove();
  const s = Math.min(size, max / r); return { t, size: s, w: s * r };
}

/* fill text with n evenly spaced glyphs. lines: {t, x, y (baseline), size, w?, brass} in px from the screen centre */
export function textPts(n, W, H, lines, depth) {
  const k = Math.min(1, 1100 / W), cv = document.createElement("canvas");
  cv.width = Math.ceil(W * k); cv.height = Math.ceil(H * k);
  const x = cv.getContext("2d", { willReadFrequently: true });
  lines.forEach((l) => {
    x.save();
    x.setTransform(k, 0, 0, k, cv.width / 2 + l.x * k, cv.height / 2 + l.y * k);
    x.font = font(l.size); x.textAlign = "center"; x.fillStyle = l.brass ? "#f00" : "#00f";
    if ("letterSpacing" in x) x.letterSpacing = ((l.w ? -0.035 : 0.005) * l.size).toFixed(2) + "px";
    if (l.w) x.scale(l.w / x.measureText(l.t).width, 1);
    x.fillText(l.t, 0, 0); x.restore();
  });
  const d = x.getImageData(0, 0, cv.width, cv.height).data;
  let area = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 127) area++;
  const step = Math.max(1, Math.sqrt(area / n) * 0.985), pts = [];
  /* one half of a checkerboard first, so drawing only half the glyphs still fills the letters evenly */
  const half = [[], []];
  for (let y = step / 2, r = 0; y < cv.height; y += step, r++) for (let q = step / 2, e = 0; q < cv.width; q += step, e++) {
    const o = ((y | 0) * cv.width + (q | 0)) * 4;
    if (d[o + 3] > 127) { half[(r + e) & 1].push(pts.length / 3); pts.push((q - cv.width / 2) / k, (y - cv.height / 2) / k, d[o] > 127 ? 1 : 0); }
  }
  const m = pts.length / 3, mix = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = (Math.random() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const id = mix(half[0]).concat(mix(half[1]));
  const p = new Float32Array(n * 3), c = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const j = m ? id[i % m] * 3 : 0;
    p[i * 3] = pts[j] || 0; p[i * 3 + 1] = pts[j + 1] || 0; p[i * 3 + 2] = depth && i % 5 === 0 ? Math.random() * depth : 0; c[i] = pts[j + 2] || 0;
  }
  return { p, c, s: Math.max(5, step / k * 2) };
}
export const font = (s) => `800 condensed ${s}px 'Bricolage Grotesque','Arial Narrow',sans-serif`;
export const fontReady = () => Promise.race([
  document.fonts && document.fonts.load ? document.fonts.load("800 100px 'Bricolage Grotesque'", "Hello").catch(() => {}) : Promise.resolve(),
  new Promise((r) => setTimeout(r, 1800)),
]);

export function createGlyphs(canvas, n) {
  const gl = canvas.getContext("webgl", { alpha: true, antialias: false, premultipliedAlpha: true, powerPreference: "high-performance" });
  if (!gl) return null;
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
  const pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr); gl.useProgram(pr);
  const buf = {}, U = {};
  ["uRes", "uM", "uTilt", "uT", "uP", "uSp", "uWave", "uBurst", "uPush", "uSA", "uSB", "uDpr", "uA", "uC", "uShade", "uR", "uC0"].forEach((k) => { U[k] = gl.getUniformLocation(pr, k); });
  const attr = (k, size, data) => {
    if (!buf[k]) { buf[k] = gl.createBuffer(); const l = gl.getAttribLocation(pr, k); gl.bindBuffer(gl.ARRAY_BUFFER, buf[k]); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, gl.FLOAT, false, 0, 0); }
    gl.bindBuffer(gl.ARRAY_BUFFER, buf[k]); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  };
  const r = new Float32Array(n * 4); for (let i = 0; i < r.length; i++) r[i] = Math.random();
  attr("aR", 4, r);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas()); gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  const g = {
    n, draw: n, W: 0, H: 0, a: null, b: null, t: 0,
    u: { p: 0, sp: 0.6, wave: 1, burst: 0, push: 0, a: 1, mx: 9999, my: 9999, tx: 0, ty: 0, cx: 0, cy: 0, c0: 0, shade: 0, r: 1 },
    size() {
      g.W = canvas.clientWidth; g.H = canvas.clientHeight; g.dpr = Math.min(devicePixelRatio || 1, g.W < 861 ? 2 : 1.75);
      canvas.width = Math.round(g.W * g.dpr); canvas.height = Math.round(g.H * g.dpr); gl.viewport(0, 0, canvas.width, canvas.height);
    },
    from(o) { g.a = o; attr("aA", 3, o.p); attr("aCA", 1, o.c); },
    to(o) { g.b = o; attr("aB", 3, o.p); attr("aCB", 1, o.c); },
    render(dt) {
      if (!g.a || !g.b || gl.isContextLost()) return;
      g.t += dt; const u = g.u, thin = g.draw < n ? 1.35 : 1;
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(U.uRes, g.W, g.H); gl.uniform2f(U.uM, u.mx, u.my); gl.uniform2f(U.uTilt, u.tx, u.ty);
      gl.uniform2f(U.uC, u.cx, u.cy); gl.uniform1f(U.uShade, u.shade); gl.uniform1f(U.uC0, u.c0); gl.uniform1f(U.uR, u.r); gl.uniform1f(U.uT, g.t); gl.uniform1f(U.uP, u.p); gl.uniform1f(U.uSp, u.sp); gl.uniform1f(U.uWave, u.wave); gl.uniform1f(U.uBurst, u.burst);
      gl.uniform1f(U.uPush, u.push); gl.uniform1f(U.uSA, g.a.s * thin); gl.uniform1f(U.uSB, g.b.s * thin); gl.uniform1f(U.uDpr, g.dpr); gl.uniform1f(U.uA, u.a);
      gl.drawArrays(gl.POINTS, 0, g.draw);
    },
    destroy() { const e = gl.getExtension("WEBGL_lose_context"); if (e) e.loseContext(); },
  };
  g.size();
  return g;
}
