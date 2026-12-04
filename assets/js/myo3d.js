/* MyoBox in 3D – nutzt das Modell aus der MyoBox-Präsentation (myobox-core.js, three.js r128).
   Lädt erst, wenn der Bereich ins Bild kommt. Ziehen = drehen. Modi: Ganz, Aufbau, Innenleben, Spielen. */
(() => {
  "use strict";
  const boxen = [...document.querySelectorAll("[data-myo3d]")];
  if (!boxen.length) return;
  const ruhig = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const basis = document.currentScript.src.replace(/myo3d\.js.*$/, "vendor/");
  const laden = (src) => new Promise((ok, fehler) => {
    const s = document.createElement("script"); s.src = basis + src; s.onload = ok; s.onerror = fehler; document.head.appendChild(s);
  });
  let bibliothek = null;
  const bereit = () => bibliothek || (bibliothek = laden("three-r128.min.js").then(() => laden("RoomEnvironment.js")).then(() => laden("myobox-core.js")));

  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;

  // Kamera pro Modus: Position, Ziel
  const KAMERA = {
    ganz:   { cam: [0, 170, 545], ziel: [0, 88, 0] },
    aufbau: { cam: [0, 250, 600], ziel: [0, 66, 0] },
    innen:  { cam: [0, 270, 700], ziel: [0, 112, 0] },
    spielen:{ cam: [0, 125, 470], ziel: [0, 96, 0] },
    anlegen:{ cam: [-270, 820, 780], ziel: [-255, 70, 60] },
    anlegenHoch: { cam: [0, 980, 900], ziel: [0, 0, 190] },   // Handy: Arm zeigt zur Kamera
  };

  function starten(box) {
    const canvas = box.querySelector("canvas");
    const knoepfe = [...box.parentElement.querySelectorAll("[data-modus]")];
    const spannen = box.parentElement.querySelector("[data-spannen]");
    const S = window.MyoCore.Stage(canvas);
    const M = S.M;
    box.classList.add("geladen");

    let modus = "ganz", t = 0, last = performance.now(), laeuft = false, sichtbar = true;
    let rot = -0.55, rotZiel = -0.55, kipp = 0, kippZiel = 0, auto = !ruhig, ziehen = null, leerlauf = 0;
    let b = 1, bZiel = 1, ex = 0, exZiel = 0, aufbauStart = -1, anlegenStart = -1, druck = false, kraft = 0;
    const kam = { cam: [...KAMERA.ganz.cam], ziel: [...KAMERA.ganz.ziel] };

    const groesse = () => {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (!w || !h) return;
      S.R.setSize(w, h, false); S.cam.aspect = w / h;
      S.cam.fov = w / h < 1 ? 31 : 28;          // Hochformat (Handy): etwas weiter
      S.cam.updateProjectionMatrix();
    };
    new ResizeObserver(groesse).observe(canvas); groesse();

    const setzeModus = (m) => {
      modus = m;
      knoepfe.forEach((k) => k.setAttribute("aria-pressed", String(k.dataset.modus === m)));
      box.dataset.modus = m;
      if (m !== "ganz") box.classList.add("beruehrt");
      if (spannen) spannen.hidden = m !== "spielen";
      exZiel = m === "innen" ? 1 : 0;
      if (m === "aufbau") { b = 0; bZiel = 1; aufbauStart = t; } else { bZiel = 1; }
      if (m === "spielen") { rotZiel = 0; kippZiel = 0; auto = false; M.screen.set("flyer"); }
      else if (m === "anlegen") { rotZiel = S.cam.aspect < 1 ? Math.PI / 2 : 0; kippZiel = 0; auto = false; anlegenStart = t; M.screen.set("flyer"); }
      else { auto = !ruhig; }
      M.screen.drive = m === "spielen" ? 0 : null;
      if (m !== "anlegen") anlegenStart = -1;
      wecken();
    };
    knoepfe.forEach((k) => k.addEventListener("click", () => setzeModus(k.dataset.modus)));

    // Ziehen zum Drehen (horizontal), leicht kippen (vertikal)
    canvas.addEventListener("pointerdown", (e) => {
      ziehen = { x: e.clientX, y: e.clientY, rot: rotZiel, kipp: kippZiel };
      auto = false; canvas.setPointerCapture(e.pointerId); box.classList.add("zieht", "beruehrt"); wecken();
    });
    canvas.addEventListener("pointermove", (e) => {
      if (!ziehen) return;
      rotZiel = ziehen.rot + (e.clientX - ziehen.x) * 0.012;
      kippZiel = clamp(ziehen.kipp + (e.clientY - ziehen.y) * 0.004, -0.35, 0.5);
    });
    const loslassen = () => { ziehen = null; leerlauf = 0; box.classList.remove("zieht"); };
    canvas.addEventListener("pointerup", loslassen);
    canvas.addEventListener("pointercancel", loslassen);

    // Muskel anspannen: Knopf gedrückt halten oder Leertaste
    if (spannen) {
      const an = (e) => { e.preventDefault(); druck = true; spannen.classList.add("aktiv"); wecken(); };
      const aus = () => { druck = false; spannen.classList.remove("aktiv"); };
      spannen.addEventListener("pointerdown", an);
      ["pointerup", "pointerleave", "pointercancel"].forEach((ev) => spannen.addEventListener(ev, aus));
      spannen.addEventListener("keydown", (e) => { if (e.key === " " || e.key === "Enter") an(e); });
      spannen.addEventListener("keyup", aus);
    }

    const bild = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
      if (auto && !ziehen) { leerlauf += dt; rotZiel += dt * 0.25; }
      else if (!ziehen && !ruhig && modus !== "spielen" && modus !== "anlegen") { leerlauf += dt; if (leerlauf > 4) auto = true; }
      rot = lerp(rot, rotZiel, 1 - Math.exp(-dt * 8));
      kipp = lerp(kipp, kippZiel, 1 - Math.exp(-dt * 8));
      if (modus === "aufbau" && aufbauStart >= 0) b = clamp((t - aufbauStart) / 5.5);
      else b = lerp(b, bZiel, 1 - Math.exp(-dt * 6));
      ex = lerp(ex, exZiel, 1 - Math.exp(-dt * 4));
      kraft = lerp(kraft, druck ? 1 : 0, 1 - Math.exp(-dt * (druck ? 3.2 : 2.2)));
      if (modus === "spielen") M.screen.drive = kraft;

      // Anlegen: Arm fährt ein, Elektroden, Kabel – dann Faust ballen im Takt
      let armLv = 0;
      if (anlegenStart >= 0) {
        const at = t - anlegenStart, armT = Math.min(window.MyoCore.ARM_LEN, at);
        const faust = at < 5 ? 0 : 0.5 - 0.5 * Math.cos((at - 5) / 2.25 * Math.PI * 2);
        armLv = M.arm.apply(armT, 0, at >= 5 ? faust : null);
        M.screen.drive = at > 4.6 ? armLv : null;
      } else M.arm.apply(-1, 1, null);

      const k = modus === "anlegen" && S.cam.aspect < 1 ? KAMERA.anlegenHoch : KAMERA[modus];
      for (let i = 0; i < 3; i++) { kam.cam[i] = lerp(kam.cam[i], k.cam[i], 1 - Math.exp(-dt * 4)); kam.ziel[i] = lerp(kam.ziel[i], k.ziel[i], 1 - Math.exp(-dt * 4)); }
      const hochformat = S.cam.aspect < 1 && modus !== "anlegen" ? 1.08 : 1;
      S.cam.position.set(kam.cam[0] * hochformat, kam.cam[1] + kipp * 420, kam.cam[2] * hochformat);
      S.cam.lookAt(kam.ziel[0], kam.ziel[1], kam.ziel[2]);

      M.model.rotation.y = rot;
      M.apply({ b, ex, ph: 1 - ex }, t, modus === "spielen" ? kraft : anlegenStart >= 0 ? armLv : M.screen.level);
      M.tickScreen(dt);
      S.R.render(S.scene, S.cam);
      if (sichtbar) requestAnimationFrame(bild); else laeuft = false;
    };
    const wecken = () => { if (!laeuft && sichtbar) { laeuft = true; last = performance.now(); requestAnimationFrame(bild); } };
    new IntersectionObserver(([e]) => { sichtbar = e.isIntersecting; wecken(); }, { rootMargin: "100px" }).observe(box);
    setzeModus("ganz");
  }

  const io = new IntersectionObserver((eintraege) => {
    eintraege.forEach((e) => {
      if (!e.isIntersecting) return;
      io.unobserve(e.target);
      bereit().then(() => starten(e.target)).catch(() => e.target.classList.add("fehler"));
    });
  }, { rootMargin: "400px 0px" });
  boxen.forEach((b) => io.observe(b));
})();
