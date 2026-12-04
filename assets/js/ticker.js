/* Projekt-Ticker: Band läuft endlos und langsam, Maus/Finger ziehen mit Schwung, Mausrad seitlich.
   Beim Zeigen bleibt das Projekt hell, die anderen treten zurück, ein Licht folgt der Maus. */
(() => {
  "use strict";
  const box = document.querySelector("[data-ticker]");
  if (!box) return;
  const band = box.querySelector(".tk-band");
  const ruhig = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const original = [...band.children];

  // Handy: kein Laufband, sondern ein ruhiges Raster (alle Projekte auf einen Blick); Objekte fallen trotzdem nacheinander rein
  if (matchMedia("(max-width: 760px)").matches) {
    box.classList.add("als-raster");
    if (ruhig) { box.classList.add("da", "fertig"); return; }
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect(); box.classList.add("da");
      setTimeout(() => box.classList.add("fertig"), (original.length * 0.11 + 1.4) * 1000);
    }, { threshold: 0.1 });
    io.observe(box);
    return;
  }

  // Kopien für die Endlosschleife (für Screenreader und Tastatur unsichtbar)
  const kopieren = () => original.forEach((li) => {
    const k = li.cloneNode(true);
    k.setAttribute("aria-hidden", "true"); k.dataset.kopie = "";
    k.querySelectorAll("a").forEach((a) => a.tabIndex = -1);
    k.querySelectorAll("[style*=view-transition]").forEach((el) => el.style.removeProperty("view-transition-name"));
    band.appendChild(k);
  });
  kopieren(); kopieren();

  let breite = 0, x = 0, v = 0, ziel = ruhig ? 0 : -28, schweben = false, sichtbar = false, last = performance.now();
  let zug = null, bewegt = 0;
  const messen = () => { breite = original.reduce((s, li) => s + li.getBoundingClientRect().width, 0) + parseFloat(getComputedStyle(band).columnGap || 0) * original.length; };
  new ResizeObserver(messen).observe(band); messen();
  const wickeln = () => { if (breite) { while (x <= -breite) x += breite; while (x > 0) x -= breite; } };

  const schritt = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!zug) {
      const soll = schweben ? 0 : ziel;
      v += (soll - v) * (1 - Math.exp(-dt * 2.2));
      x += v * dt;
    }
    wickeln();
    band.style.transform = `translate3d(${x}px,0,0)`;
    if (sichtbar) requestAnimationFrame(schritt);
  };
  // Hereinkommen: einmal, wenn das Band zu sehen ist; danach übernehmen die Zeige-Übergänge
  const kommen = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    kommen.disconnect();
    box.classList.add("da");
    setTimeout(() => box.classList.add("fertig"), (original.length * 0.11 + 1.4) * 1000);
  }, { threshold: 0.25 });
  if (ruhig) box.classList.add("da", "fertig"); else kommen.observe(box);
  new IntersectionObserver(([e]) => { const war = sichtbar; sichtbar = e.isIntersecting; if (sichtbar && !war) { last = performance.now(); requestAnimationFrame(schritt); } }).observe(box);

  // Ziehen (Maus + Finger); senkrechtes Wischen bleibt Scrollen
  box.addEventListener("pointerdown", (e) => {
    if (e.button !== 0) return;
    zug = { x0: e.clientX, y0: e.clientY, xs: x, t: performance.now(), lx: e.clientX, achse: null }; bewegt = 0; v = 0;
  });
  addEventListener("pointermove", (e) => {
    if (!zug) return;
    const dx = e.clientX - zug.x0, dy = e.clientY - zug.y0;
    if (!zug.achse && Math.hypot(dx, dy) > 6) zug.achse = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
    if (zug.achse === "y") { zug = null; return; }
    if (zug.achse === "x") {
      box.classList.add("zieht");
      const now = performance.now();
      v = ((e.clientX - zug.lx) / Math.max(1, now - zug.t)) * 1000; zug.t = now; zug.lx = e.clientX;
      x = zug.xs + dx; bewegt = Math.abs(dx);
    }
  });
  const los = () => { if (!zug) return; zug = null; box.classList.remove("zieht"); v = Math.max(-2500, Math.min(2500, v)); };
  addEventListener("pointerup", los); addEventListener("pointercancel", los);
  box.addEventListener("click", (e) => { if (bewegt > 6) { e.preventDefault(); e.stopPropagation(); } }, true);
  box.addEventListener("dragstart", (e) => e.preventDefault());

  // Mausrad / Trackpad seitlich
  box.addEventListener("wheel", (e) => {
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) { e.preventDefault(); x -= e.deltaX; v = -e.deltaX * 8; }
  }, { passive: false });

  // Tastatur: fokussiertes Projekt sichtbar machen
  band.addEventListener("focusin", (e) => {
    const li = e.target.closest(".tk"); if (!li) return;
    const r = li.getBoundingClientRect(), b = box.getBoundingClientRect();
    if (r.left < b.left || r.right > b.right) x += b.left + b.width / 2 - (r.left + r.width / 2);
    schweben = true;
  });
  band.addEventListener("focusout", () => { schweben = false; });

  // Zeigen: Band wird langsam, das Projekt bleibt hell, ein Licht folgt der Maus
  let an = null;
  const zeigen = (e) => {
    if (e.pointerType === "touch") return;
    const li = e.target.closest(".tk"); if (!li) return;
    if (li !== an) { if (an) an.classList.remove("an"); an = li; li.classList.add("an"); }
    schweben = true;
    const bild = li.querySelector(".tk-bild"), r = bild.getBoundingClientRect();
    bild.style.setProperty("--lx", ((e.clientX - r.left) / r.width) * 100 + "%");
    bild.style.setProperty("--ly", ((e.clientY - r.top) / r.height) * 100 + "%");
  };
  band.addEventListener("pointermove", zeigen);
  band.addEventListener("pointerover", zeigen);
  band.addEventListener("pointerleave", () => { schweben = false; if (an) an.classList.remove("an"); an = null; });
})();
