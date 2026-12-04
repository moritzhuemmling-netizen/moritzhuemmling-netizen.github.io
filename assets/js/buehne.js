/* Startseite: Partikel-Bühne. Eigene Objekte als Punktwolke (Gefäß → MyoBox → DU-O),
   die sich von selbst verwandeln, die Maus schiebt Punkte beiseite, Ziehen dreht.
   Reines WebGL, keine Bibliothek. Punkte: assets/3d/punkte.bin (aus quellen/punkte/punkte.py). */
(() => {
  "use strict";
  const sek = document.querySelector("[data-buehne]");
  if (!sek) return;
  const canvas = sek.querySelector("canvas");
  const kapitel = [...sek.querySelectorAll("[data-kapitel]")];
  const fenster = sek.querySelector(".buehne-fenster");
  const kreuz = sek.querySelector(".fadenkreuz");
  const kreuzWert = kreuz && kreuz.querySelector(".fk-wert");
  const punkteNav = [...sek.querySelectorAll("[data-punkt]")];
  const ruhig = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fein = matchMedia("(pointer: fine)").matches;
  // Intro beim ersten Besuch (Klasse "vorspann" setzt ein kleines Skript im <head>):
  // ein Strich wird gezogen, löst sich in Punkte auf, die Punkte steigen zum Gefäß auf.
  const html = document.documentElement;
  let intro = html.classList.contains("vorspann") && !ruhig && !!window.Vorspann, it = 0, itTempo = 1, introFertig = false;
  const VZ = window.Vorspann ? window.Vorspann.Z : null;
  const I_NAME = VZ ? VZ.name : 0, I_ENDE = VZ ? VZ.ende : 0, I_DAUER = VZ ? VZ.dauer : 0;
  const introAus = () => {
    if (introFertig) return; introFertig = true; intro = false;
    html.classList.add("vorspann-name", "vorspann-ende");
    try { sessionStorage.setItem("intro", "1"); } catch (e) {}
    setTimeout(() => html.classList.remove("vorspann", "vorspann-name", "vorspann-ende"), 2200);
  };
  if (!intro) introAus();
  const gl = canvas.getContext("webgl", { alpha: true, antialias: true, premultipliedAlpha: true });
  if (!gl) { sek.classList.add("ohne-3d"); introAus(); return; }

  const VS = `
attribute vec3 a0, a1, a2; attribute float aR; attribute vec3 aI; attribute vec2 aIS;
uniform float uP, uRot, uTilt, uAspect, uTime, uSize, uScale, uMaus, uIntro;
uniform vec2 uMauspos, uOff;
varying float vA, vR;
float ease(float t) { return t * t * (3.0 - 2.0 * t); }
float hash(float x) { return fract(sin(x * 311.7) * 43758.5453); }
vec3 dreh(vec3 p) {
  float c = cos(uRot), s = sin(uRot);
  p = vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z);
  float ct = cos(uTilt), st = sin(uTilt);
  return vec3(p.x, ct * p.y - st * p.z, st * p.y + ct * p.z);
}
void main() {
  float d = aR * 0.35;
  float t1 = ease(clamp((uP - d) / 0.65, 0.0, 1.0));
  float t2 = ease(clamp((uP - 1.0 - d) / 0.65, 0.0, 1.0));
  vec3 p = mix(mix(a0, a1, t1), a2, t2);
  vec3 dir = normalize(vec3(sin(aR * 91.7), cos(aR * 53.3), sin(aR * 27.1 + 1.0)));
  float wirbel = sin(t1 * 3.14159) + sin(t2 * 3.14159);
  p += dir * wirbel * 0.32 * (0.4 + aR);
  p += dir * 0.007 * sin(uTime * 1.3 + aR * 40.0);
  p = dreh(p);
  float z = 4.2 - p.z;
  vec2 sc = p.xy * uScale * 3.0 / z;
  sc.x /= uAspect;
  sc += uOff;
  float groesse = 1.0;
  vA = clamp(1.3 - (z - 3.2) * 0.65, 0.22, 1.0);
  if (uIntro < 50.0) {
    // Vorspann: Lage, Größe und Deckkraft rechnet vorspann.js je Bild (Blickkoordinaten)
    z = 4.2 - aI.z;
    sc = aI.xy * uScale * 3.0 / z;
    sc.x /= uAspect;
    sc += uOff;
    groesse = aIS.x;
    vA = aIS.y;
  }
  vec2 dm = sc - uMauspos; dm.x *= uAspect;
  float f = uMaus * smoothstep(0.3, 0.0, length(dm)) * 0.12;
  sc += normalize(dm + 1e-5) * f * vec2(1.0 / uAspect, 1.0);
  gl_Position = vec4(sc, 0.0, 1.0);
  gl_PointSize = uSize * (3.4 / z) * (0.7 + aR * 0.6) * groesse;
  vR = aR;
}`;
  const FS = `
precision mediump float;
varying float vA, vR;
uniform vec3 uFarbe, uAkzent;
uniform float uHell;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  if (r > 1.0) discard;
  float a = pow(1.0 - r, 1.7) * vA * uHell;
  float ak = step(0.955, vR);
  vec3 col = mix(uFarbe, uAkzent, ak);
  gl_FragColor = vec4(col * a, a);
}`;
  const shader = (typ, src) => { const s = gl.createShader(typ); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, shader(gl.VERTEX_SHADER, VS));
  gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { sek.classList.add("ohne-3d"); introAus(); return; }
  gl.useProgram(prog);
  const U = {};
  ["uP", "uRot", "uTilt", "uAspect", "uTime", "uSize", "uScale", "uMaus", "uMauspos", "uOff", "uFarbe", "uAkzent", "uHell", "uIntro"].forEach((n) => { U[n] = gl.getUniformLocation(prog, n); });
  // Leuchtende Punkte auf Dunkel: warmes Weiß, jeder ~22. Punkt in der Signalfarbe, additiv gemischt
  // Farbe aus der Farbwelt (CSS --punkt); auf hellem Grund normal gemischt, auf dunklem leuchtend
  let hell = true;
  const farbeLesen = () => {
    const cs = getComputedStyle(document.documentElement);
    const c = (cs.getPropertyValue("--punkt") || "24,24,26").split(",").map((x) => parseFloat(x) / 255);
    const bg = cs.getPropertyValue("--bg").trim();
    const m = bg.match(/^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})/i);
    hell = !m || (parseInt(m[1], 16) + parseInt(m[2], 16) + parseInt(m[3], 16)) / 3 > 110;
    gl.uniform3f(U.uFarbe, c[0], c[1], c[2]);
    gl.uniform3f(U.uAkzent, c[0], c[1], c[2]);
    gl.enable(gl.BLEND);
    if (hell) gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); else gl.blendFunc(gl.ONE, gl.ONE);
  };
  farbeLesen();
  new MutationObserver(farbeLesen).observe(document.documentElement, { attributes: true, attributeFilter: ["data-welt"] });

  let N = 0;
  const attr = (name, data, groesse) => {
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, name); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, groesse, gl.FLOAT, false, 0, 0);
  };
  const basis = document.currentScript.src.replace(/js\/buehne\.js.*$/, "");

  // Zustand
  let fx = 0, fy = 0, fw = 1, fh = 1;
  let w = 1, h = 1, dpr = 1, p = 0, rot = -0.6, rotZiel = -0.6, kipp = 0.12, kippZiel = 0.12;
  let maus = [9, 9], mausAn = 0, mausZiel = 0, ziehen = null, sichtbar = true, laeuft = false, t0 = performance.now(), last = t0, tMorph = t0;
  let aktiv = -1;
  const mobil = () => w < 760;

  const groesse = () => {
    dpr = Math.min(devicePixelRatio || 1, 2);
    w = canvas.clientWidth; h = canvas.clientHeight;
    canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    gl.viewport(0, 0, canvas.width, canvas.height);
    // Objekt sitzt im unsichtbaren „Fenster“ (per CSS gesetzt, je Bildschirm anders)
    const c = canvas.getBoundingClientRect(), f = fenster ? fenster.getBoundingClientRect() : c;
    const unten = sek.querySelector(".buehne-unten");
    const fb = unten ? Math.min(f.bottom, unten.getBoundingClientRect().top - 18) : f.bottom;
    fx = (f.left - c.left) / c.width; fy = (f.top - c.top) / c.height; fw = f.width / c.width; fh = Math.max(0.1, (fb - f.top) / c.height);
  };
  const ro = new ResizeObserver(groesse); ro.observe(canvas);
  if (sek.querySelector(".buehne-unten")) ro.observe(sek.querySelector(".buehne-unten"));
  groesse();

  const fortschritt = () => {
    if (ruhig) return 0;
    const r = sek.getBoundingClientRect();
    const weg = r.height - innerHeight;
    return weg > 0 ? Math.min(1, Math.max(0, -r.top / weg)) : 0;
  };
  const sm = (x) => { x = Math.min(1, Math.max(0, x)); return x * x * (3 - 2 * x); };

  if (fein) {
    sek.addEventListener("pointermove", (e) => {
      const r = canvas.getBoundingClientRect();
      maus = [((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1)];
      mausZiel = 1;
      if (kreuz) {
        const pr = sek.querySelector(".buehne-pin").getBoundingClientRect();
        const kx = e.clientX - pr.left, ky = e.clientY - pr.top;
        kreuz.style.setProperty("--mx", kx + "px"); kreuz.style.setProperty("--my", ky + "px");
        const z = (v) => (v < 0 ? "-" : " ") + Math.abs(v).toFixed(2).padStart(7, "0");
        kreuzWert.textContent = `X${z(kx - pr.width / 2)}\nY${z(pr.height / 2 - ky)}`;
        sek.classList.add("zeigt");
      }
      if (ziehen) { rotZiel = ziehen.rot + (e.clientX - ziehen.x) * 0.008; kippZiel = Math.max(-0.4, Math.min(0.6, ziehen.kipp + (e.clientY - ziehen.y) * 0.004)); }
      wecken();
    });
    sek.addEventListener("pointerleave", () => { mausZiel = 0; sek.classList.remove("zeigt"); });
    canvas.addEventListener("pointerdown", (e) => { ziehen = { x: e.clientX, y: e.clientY, rot: rotZiel, kipp: kippZiel }; canvas.setPointerCapture(e.pointerId); sek.classList.add("zieht"); });
    const los = () => { ziehen = null; sek.classList.remove("zieht"); };
    canvas.addEventListener("pointerup", los); canvas.addEventListener("pointercancel", los);
  }

  const setzeKapitel = (k) => {
    if (k === aktiv) return;
    aktiv = k;
    kapitel.forEach((el, i) => { el.classList.toggle("an", i === k); el.setAttribute("aria-hidden", String(i !== k)); el.querySelector("a").tabIndex = i === k ? 0 : -1; });
    punkteNav.forEach((el, i) => el.classList.toggle("an", i === k));
  };

  const bild = (now) => {
    const dtEcht = Math.max(0, (now - last) / 1000), dt = Math.min(0.05, dtEcht); last = now;
    const roh = fortschritt();
    // verwandelt sich von selbst: Gefäß → MyoBox → DU-O → MyoBox → … (je 3,4 s stehen, 2,4 s Übergang)
    const HALT = 3.4, WANDEL = 2.4, folge = [0, 1, 2, 1];
    if (intro) {
      it += Math.min(0.4, dtEcht) * itTempo; // echte Zeit: auch auf langsamen Geräten nach ~3 s fertig
      if (it > I_NAME) html.classList.add("vorspann-name");
      if (it > I_ENDE) html.classList.add("vorspann-ende");
      if (it >= I_DAUER) { introAus(); tMorph = now; }
    } else if (!introFertig) introAus();
    const tz = ruhig || intro ? 0 : Math.max(0, (now - tMorph) / 1000), abschnitt = Math.floor(tz / (HALT + WANDEL)), lokal = tz % (HALT + WANDEL);
    const von = folge[abschnitt % 4], nach = folge[(abschnitt + 1) % 4];
    const pZiel = von + (nach - von) * (lokal < HALT ? 0 : sm((lokal - HALT) / WANDEL));
    p += (pZiel - p) * (1 - Math.exp(-dt * 8));
    if (!ziehen && !ruhig) rotZiel += dt * 0.12;
    const mausRot = fein && !ziehen ? maus[0] * 0.18 * mausAn : 0;
    rot += (rotZiel + roh * 2.4 + mausRot - rot) * (1 - Math.exp(-dt * 4));
    kipp += (kippZiel + (fein ? -maus[1] * 0.08 * mausAn : 0) - kipp) * (1 - Math.exp(-dt * 4));
    mausAn += (mausZiel - mausAn) * (1 - Math.exp(-dt * 6));
    setzeKapitel(Math.round(p));

    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    const asp = w / h;
    gl.uniform1f(U.uP, p);
    gl.uniform1f(U.uRot, rot);
    gl.uniform1f(U.uTilt, kipp);
    gl.uniform1f(U.uAspect, asp);
    gl.uniform1f(U.uTime, (now - t0) / 1000);
    gl.uniform1f(U.uSize, (mobil() ? 3.6 : 4.4) * dpr * Math.max(1, Math.min(1.7, Math.sqrt(h / 860))));
    gl.uniform1f(U.uHell, hell ? (mobil() ? 0.8 : 0.72) : (mobil() ? 0.5 : 0.42));
    uSkala = Math.min(fh / 0.714, (fw * asp) / 0.8) * 0.94;
    gl.uniform1f(U.uScale, uSkala);
    gl.uniform1f(U.uMaus, intro ? 0 : mausAn);
    gl.uniform1f(U.uIntro, intro ? it : 99);
    if (intro && vPos) {
      // Ziel = Gefäß, genauso gedreht wie gleich im normalen Lauf
      const c = Math.cos(rot), s = Math.sin(rot), ct = Math.cos(kipp), st = Math.sin(kipp);
      for (let i = 0; i < N; i++) {
        const x = a0[i * 3], y = a0[i * 3 + 1], z = a0[i * 3 + 2], xr = c * x + s * z, zr = -s * x + c * z;
        vZiel[i * 3] = xr; vZiel[i * 3 + 1] = ct * y - st * zr; vZiel[i * 3 + 2] = st * y + ct * zr;
      }
      // Szene so groß wie möglich, mittig im Bildschirm
      // Kamera: Sh = Kopf groß im Bild, Sw = ganze Szene; Mitte = Bildschirmmitte
      const k = (uSkala * 3) / 4.2, Sh = Math.min((0.86 * 2) / (2.3 * k), (0.9 * asp * 2) / (2.0 * k));
      const Sw = Math.min((0.86 * 2) / (3.9 * k), (0.92 * asp * 2) / (5.3 * k));
      const offX = (-((fx + fw / 2) * 2 - 1) * asp) / k, offY = ((fy + fh / 2) * 2 - 1) / k;
      const nk = w + "x" + h;
      if (nameKey !== nk && (!document.fonts || document.fonts.status === "loaded")) { nameKey = nk; try { namePx = nameBerechnen(); } catch (e) { namePx = null; } }
      if (namePx) nameUmrechnen(k, asp);
      window.Vorspann.bild(it, vZiel, { Sh, Sw, ox: offX, oy: offY, name: nameZiel }, vPos, vSA);
      gl.bindBuffer(gl.ARRAY_BUFFER, bufI); gl.bufferSubData(gl.ARRAY_BUFFER, 0, vPos);
      gl.bindBuffer(gl.ARRAY_BUFFER, bufIS); gl.bufferSubData(gl.ARRAY_BUFFER, 0, vSA);
    }
    gl.uniform2f(U.uMauspos, maus[0], maus[1]);
    gl.uniform2f(U.uOff, (fx + fw / 2) * 2 - 1, -((fy + fh / 2) * 2 - 1));
    gl.drawArrays(gl.POINTS, 0, intro && vPos ? NI : N);
    if (sichtbar && !ruhig) requestAnimationFrame(bild); else laeuft = false;
  };
  const wecken = () => { if (!laeuft && N) { laeuft = true; last = performance.now(); requestAnimationFrame(bild); } };
  new IntersectionObserver(([e]) => { sichtbar = e.isIntersecting; wecken(); }).observe(sek);
  addEventListener("scroll", wecken, { passive: true });

  let vPos = null, vSA = null, vZiel = null, bufI = null, bufIS = null, a0 = null, uSkala = 1, NI = 0;
  const dynAttr = (name, n, groesse) => {
    const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, n * groesse * 4, gl.DYNAMIC_DRAW);
    const loc = gl.getAttribLocation(prog, name); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, groesse, gl.FLOAT, false, 0, 0); return b;
  };
  // Name als Punkt-Ziele: Buchstaben genau dort, wo gleich die echte Überschrift steht (je Punkt x, y, Anteil von links)
  let nameZiel = null, namePx = null, nameKey = "";
  // Bildschirm-Lage (relativ zur Überschrift) je Bild in Blickkoordinaten umrechnen, falls sich das Layout noch bewegt
  const nameUmrechnen = (k, asp) => {
    const c = canvas.getBoundingClientRect(), r = namePx.h1.getBoundingClientRect(), q = namePx.q, M = q.length / 3;
    if (!nameZiel) nameZiel = new Float32Array(M * 3);
    const ux = (fx + fw / 2) * 2 - 1, uy = -((fy + fh / 2) * 2 - 1);
    for (let i = 0; i < M; i++) {
      const ndx = ((r.left + q[i * 3] - c.left) / c.width) * 2 - 1, ndy = -(((r.top + q[i * 3 + 1] - c.top) / c.height) * 2 - 1);
      nameZiel[i * 3] = ((ndx - ux) * asp) / k; nameZiel[i * 3 + 1] = (ndy - uy) / k; nameZiel[i * 3 + 2] = q[i * 3 + 2];
    }
  };
  const nameBerechnen = () => {
    const h1 = sek.querySelector(".buehne-name"), M = NI - N;
    if (!h1 || M <= 0) return null;
    const r = h1.getBoundingClientRect(), st = getComputedStyle(h1);
    const fs = parseFloat(st.fontSize), W = Math.ceil(r.width) + 8, Hh = Math.ceil(r.height + fs * 0.5);
    const cv = document.createElement("canvas"); cv.width = W; cv.height = Hh;
    const g = cv.getContext("2d"); g.font = `${st.fontStyle} ${st.fontWeight} ${fs}px ${st.fontFamily}`; g.fillStyle = "#000";
    h1.querySelectorAll(".bz").forEach((bz) => {
      // Grundlinie exakt messen: ein unsichtbares Element ohne Höhe sitzt genau auf ihr
      const s = bz.firstElementChild || bz, b = bz.getBoundingClientRect(), txt = s.textContent, mk = document.createElement("i");
      mk.style.cssText = "display:inline-block;width:0;height:0;vertical-align:baseline"; s.appendChild(mk);
      const basis = mk.getBoundingClientRect().top; s.removeChild(mk);
      g.fillText(txt, b.left - r.left, basis - r.top);
    });
    const d = g.getImageData(0, 0, W, Hh).data, px = [];
    for (let y = 0; y < Hh; y++) for (let x = 0; x < W; x++) if (d[(y * W + x) * 4 + 3] > 140) px.push(x, y);
    if (!px.length) return null;
    const n = px.length / 2, q = new Float32Array(M * 3);
    for (let i = 0; i < M; i++) {
      const j = Math.floor(((Math.sin(i * 78.233) * 43758.5453) % 1 + 1) % 1 * n) * 2;
      q[i * 3] = px[j] + Math.random() - 0.5; q[i * 3 + 1] = px[j + 1] + Math.random() - 0.5; q[i * 3 + 2] = px[j] / W;
    }
    return { h1, q };
  };
  // Fürs Intro mehr Punkte (dichterer Kopf): Zusatzpunkte sind Kopien echter Punkte und verschwinden beim Entfalten
  const strecken = (q, n, m, d) => { const o = new Float32Array(m * d); o.set(q.subarray(0, n * d)); for (let i = n; i < m; i++) { const j = (i * 7919) % n; for (let c = 0; c < d; c++) o[i * d + c] = q[j * d + c]; } return o; };
  const kopfLaden = intro ? fetch(basis + "3d/kopf.bin").then((r) => r.arrayBuffer()).catch(() => null) : Promise.resolve(null);
  Promise.all([fetch(basis + "3d/punkte.bin").then((r) => r.arrayBuffer()), kopfLaden]).then(([buf, kopfBuf]) => {
    const roh = new Int16Array(buf);
    N = roh.length / 9;
    const f = new Float32Array(roh.length);
    for (let i = 0; i < roh.length; i++) f[i] = (roh[i] / 32767) * 1.2;
    const mit = intro && kopfBuf; NI = mit ? Math.max(N, 26000) : N;
    attr("a0", strecken(f.subarray(0, N * 3), N, NI, 3), 3);
    attr("a1", strecken(f.subarray(N * 3, N * 6), N, NI, 3), 3);
    attr("a2", strecken(f.subarray(N * 6, N * 9), N, NI, 3), 3);
    const zufall = new Float32Array(NI);
    for (let i = 0; i < NI; i++) { const x = Math.sin(i * 12.9898) * 43758.5453; zufall[i] = x - Math.floor(x); }
    attr("aR", zufall, 1);
    a0 = f.subarray(0, N * 3);
    if (mit) {
      window.Vorspann.bauen(NI, N, new Int16Array(kopfBuf), zufall);
      vPos = new Float32Array(NI * 3); vSA = new Float32Array(NI * 2); vZiel = new Float32Array(N * 3);
      bufI = dynAttr("aI", NI, 3); bufIS = dynAttr("aIS", NI, 2);
    } else if (intro) introAus();
    sek.classList.add("geladen");
    if (intro && performance.now() - t0 > 2500) introAus(); // Punkte kamen zu spät: lieber gleich alles zeigen
    tMorph = performance.now();
    laeuft = false; wecken();
    if (ruhig) requestAnimationFrame(bild);
  }).catch(() => { sek.classList.add("ohne-3d"); introAus(); });
  // Wer scrollt, klickt oder eine Taste drückt, spult das Intro vor
  if (intro) {
    const vor = () => { itTempo = 4; };
    ["wheel", "touchstart", "keydown", "pointerdown"].forEach((ev) => addEventListener(ev, vor, { passive: true, once: true }));
  }
  setzeKapitel(0);
})();
