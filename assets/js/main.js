/* Portfolio Moritz Hümmling – Interaktion (v3, reduziert)
   Ohne Abhängigkeiten. Ohne JavaScript bleibt alles lesbar und bedienbar. */
(() => {
  "use strict";
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const ruhig = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ── Überschriften in Wörter zerlegen (für den Schiebe-Effekt) ─────── */
  const zerlegen = (el) => {
    const text = el.textContent.replace(/\s+/g, " ").trim();
    let k = 0;
    const lauf = (knoten) => {
      [...knoten.childNodes].forEach((n) => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach((teil) => {
            if (!teil) return;
            if (/^\s+$/.test(teil)) { frag.appendChild(document.createTextNode(teil)); return; }
            const w = document.createElement("span");
            const innen = document.createElement("span");
            w.className = "w";
            w.setAttribute("aria-hidden", "true");
            innen.textContent = teil;
            innen.style.setProperty("--d", `${Math.min(k++ * 0.03, 0.5)}s`);
            w.appendChild(innen);
            frag.appendChild(w);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1) lauf(n);
      });
    };
    lauf(el);
    el.setAttribute("aria-label", text);
  };
  const woerter = ruhig ? [] : $$("[data-woerter]");
  woerter.forEach(zerlegen);

  /* ── Alles, was beim Scrollen erscheint ────────────────────────────── */
  const zeigen = (el) => {
    el.classList.add("sichtbar");
    if (el.hasAttribute("data-woerter")) el.classList.add("woerter-an");
  };
  const ziele = [...$$("[data-einblenden]"), ...woerter];
  if ("IntersectionObserver" in window && !ruhig) {
    const io = new IntersectionObserver((eintraege) => {
      eintraege.forEach((e) => { if (e.isIntersecting) { zeigen(e.target); io.unobserve(e.target); } });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.01 });
    ziele.forEach((el) => io.observe(el));
    // Sicherheitsnetz: was beim Laden schon sichtbar ist, erscheint garantiert
    setTimeout(() => ziele.forEach((el) => { if (el.getBoundingClientRect().top < innerHeight) zeigen(el); }), 900);
  } else {
    ziele.forEach(zeigen);
  }

  /* ── Kopfzeile: Kapsel, gleitendes Feld, kompakt beim Scrollen ────── */
  const kopf = $("[data-kopf]");
  const html = document.documentElement;
  if (kopf) {
    let letztes = scrollY, wartet = false, sprungBis = 0;
    const pruefen = () => {
      const y = scrollY;
      kopf.classList.toggle("kompakt", y > 120);
      if (performance.now() < sprungBis) kopf.classList.remove("versteckt");   // beim Sprung über die Navigation bleibt die Kopfzeile stehen
      else if (!html.classList.contains("menue-offen")) {
        if (y > 600 && y > letztes + 4 && !$(".lb[open]")) kopf.classList.add("versteckt");
        else if (y < letztes - 4 || y <= 600) kopf.classList.remove("versteckt");
      }
      letztes = y;
      wartet = false;
    };
    addEventListener("scroll", () => { if (!wartet) { wartet = true; requestAnimationFrame(pruefen); } }, { passive: true });
    pruefen();

    const nav = $("[data-nav]", kopf);
    const feld = nav && $(".nav-feld", nav);
    const links = nav ? $$("a", nav) : [];
    let aktivLink = links.find((l) => l.hasAttribute("aria-current")) || null;
    const feldAuf = (l) => {
      if (!feld) return;
      if (!l) { feld.classList.remove("sichtbar"); return; }
      feld.style.width = l.offsetWidth + "px";
      feld.style.transform = `translateX(${l.offsetLeft}px)`;
      feld.classList.add("sichtbar");
    };
    links.forEach((l) => {
      l.addEventListener("pointerenter", () => feldAuf(l));
      l.addEventListener("focus", () => feldAuf(l));
    });
    if (nav) nav.addEventListener("pointerleave", () => feldAuf(aktivLink));
    // Startseite: der Abschnitt im Bild ist in der Navigation markiert
    const abschnitte = links.map((l) => [l, document.getElementById((l.hash || "").slice(1))]).filter(([, el]) => el && el.closest("body.start"));
    if (abschnitte.length && "IntersectionObserver" in window) {
      const sio = new IntersectionObserver(() => {
        const mitte = innerHeight * 0.45;
        let treffer = null;
        abschnitte.forEach(([l, el]) => { const r = el.getBoundingClientRect(); if (r.top < mitte && r.bottom > mitte) treffer = l; });
        if (treffer !== aktivLink) {
          links.forEach((l) => l.classList.toggle("an", l === treffer));
          aktivLink = treffer;
          if (!nav.matches(":hover")) feldAuf(aktivLink);
        }
      }, { threshold: [0, 0.25, 0.5, 0.75, 1], rootMargin: "-40% 0px -50% 0px" });
      abschnitte.forEach(([, el]) => sio.observe(el));
    }
    if (document.fonts) document.fonts.ready.then(() => feldAuf(aktivLink)); else feldAuf(aktivLink);
    addEventListener("resize", () => feldAuf(aktivLink));

    // Menü (mobil)
    const knopf = $("[data-menue]", kopf);
    const panel = $("[data-menue-panel]");
    if (knopf && panel) {
      const setzen = (auf) => {
        html.classList.toggle("menue-offen", auf);
        knopf.setAttribute("aria-expanded", String(auf));
        panel.toggleAttribute("inert", !auf);
      };
      panel.setAttribute("inert", "");
      knopf.addEventListener("click", () => setzen(!html.classList.contains("menue-offen")));
      $$("[data-menue-link]", panel).forEach((l) => l.addEventListener("click", () => setzen(false)));
      addEventListener("keydown", (ev) => { if (ev.key === "Escape" && html.classList.contains("menue-offen")) { setzen(false); knopf.focus(); } });
      matchMedia("(min-width: 761px)").addEventListener("change", (m) => { if (m.matches) setzen(false); });
    }

    // Sprünge zu Abschnitten (#arbeiten, #ueber, #kontakt …): Überschrift landet genau unter der Kopfzeile
    const ruhigScroll = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const sprungZiel = (el) => {
      const karte = el.classList.contains("block-arbeiten");   // die dunkle Projekt-Bühne
      const anker = karte ? el : (el.querySelector(".block-titel") || el);
      const cs = getComputedStyle(kopf);
      const kopfUnten = parseFloat(cs.top) + kopf.offsetHeight;
      const luft = Math.round(Math.min(48, Math.max(26, innerWidth * 0.028)));
      // Bühne füllt den Bildschirm ab der Oberkante (Kapsel schwebt darüber), Textabschnitte: Überschrift mit Luft unter der Kapsel
      const y = anker.getBoundingClientRect().top + scrollY - (karte ? 0 : kopfUnten + luft);
      return Math.max(0, Math.min(y, document.documentElement.scrollHeight - innerHeight));
    };
    const springen = (el, sanft) => {
      sprungBis = performance.now() + 1600;
      kopf.classList.remove("versteckt");
      scrollTo({ top: sprungZiel(el), behavior: sanft && !ruhigScroll ? "smooth" : "auto" });
      // Bilder können beim Scrollen nachladen und das Ziel verschieben: am Ende einmal nachjustieren
      const nach = () => { const y = sprungZiel(el); if (Math.abs(y - scrollY) > 2) scrollTo({ top: y, behavior: "auto" }); sprungBis = performance.now() + 300; };
      if ("onscrollend" in window) addEventListener("scrollend", nach, { once: true }); else setTimeout(nach, 900);
    };
    document.addEventListener("click", (ev) => {
      const a = ev.target.closest && ev.target.closest('a[href*="#"]');
      if (!a || ev.defaultPrevented || ev.button || ev.metaKey || ev.ctrlKey || ev.shiftKey) return;
      const url = new URL(a.href, location.href);
      if (url.pathname.replace(/index\.html$/, "") !== location.pathname.replace(/index\.html$/, "") || !url.hash) return;
      const el = document.getElementById(decodeURIComponent(url.hash.slice(1)));
      if (!el) return;
      ev.preventDefault();
      if (html.classList.contains("menue-offen") && knopf) knopf.click();
      history.pushState(null, "", url.hash);
      requestAnimationFrame(() => springen(el, true));
    });
    // Ankunft mit #abschnitt (z. B. „← Alle Projekte“ von einer Projektseite)
    if (location.hash.length > 1) {
      const el = document.getElementById(decodeURIComponent(location.hash.slice(1)));
      if (el) addEventListener("load", () => setTimeout(() => springen(el, false), 60), { once: true });
    }
  }

  /* ── Ortszeit ──────────────────────────────────────────────────────── */
  const uhren = $$("[data-uhr]");
  if (uhren.length) {
    const fmt = new Intl.DateTimeFormat("de-DE", { timeZone: "Europe/Berlin", hour: "2-digit", minute: "2-digit" });
    const tick = () => { const t = fmt.format(new Date()); uhren.forEach((u) => { u.textContent = t; }); };
    tick();
    setInterval(tick, 10000);
  }

  /* ── Name: Buchstaben steigen auf ──────────────────────────────────── */
  $$("[data-name]").forEach((h) => {
    const text = h.textContent.replace(/\s+/g, " ").trim();
    let i = 0;
    $$(".bn-zeile", h).forEach((z) => {
      const zeichen = [...z.textContent];
      z.textContent = "";
      zeichen.forEach((c) => {
        const bz = document.createElement("span"); bz.className = "bz"; bz.setAttribute("aria-hidden", "true");
        const s = document.createElement("span"); s.textContent = c; s.style.setProperty("--i", i++);
        if (c === "t") bz.classList.add("tz");
        bz.appendChild(s); z.appendChild(bz);
      });
    });
    h.setAttribute("aria-label", text);
    // Schriftgröße so setzen, dass die längste Zeile genau von Rand zu Rand reicht
    const einpassen = () => {
      h.style.fontSize = "";
      const cs = getComputedStyle(h);
      const platz = h.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      const zeilen = {};
      $$(".bz", h).forEach((b) => { const r = b.getBoundingClientRect(); const k = Math.round(r.top / 4); zeilen[k] = zeilen[k] || [1e9, -1e9]; zeilen[k][0] = Math.min(zeilen[k][0], r.left); zeilen[k][1] = Math.max(zeilen[k][1], r.right); });
      const breit = Math.max(...Object.values(zeilen).map(([l, r]) => r - l));
      if (breit > 0) h.style.fontSize = parseFloat(cs.fontSize) * (platz / breit) * 0.998 + "px";
    };
    (document.fonts ? document.fonts.ready : Promise.resolve()).then(einpassen);
    let rt; addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(einpassen, 120); });
    requestAnimationFrame(() => requestAnimationFrame(() => h.classList.add("an")));
  });

  /* ── Lesen: Wörter werden beim Scrollen hell ───────────────────────── */
  const lesen = $$("[data-lesen]");
  if (lesen.length) {
    const gruppen = lesen.map((el) => {
      const woerter = el.textContent.trim().split(/\s+/);
      el.setAttribute("aria-label", el.textContent.trim());
      el.innerHTML = woerter.map((w) => `<span class="lw" aria-hidden="true">${w.replace(/[<>&]/g, "")}</span>`).join(" ");
      return [el, $$(".lw", el)];
    });
    const lauf = () => {
      gruppen.forEach(([el, ws]) => {
        const r = el.getBoundingClientRect();
        const p = ruhig ? 1 : Math.min(1, Math.max(0, (innerHeight * 0.85 - r.top) / (innerHeight * 0.5)));
        const n = Math.round(p * ws.length);
        ws.forEach((w, k) => w.classList.toggle("an", k < n));
      });
    };
    let lw = false;
    addEventListener("scroll", () => { if (!lw) { lw = true; requestAnimationFrame(() => { lw = false; lauf(); }); } }, { passive: true });
    lauf();
  }

  /* ── Magnet-Knopf ──────────────────────────────────────────────────── */
  const fein = matchMedia("(hover: hover) and (pointer: fine)").matches;
  if (false) {
    $$("[data-magnet]").forEach((m) => {
      const zone = m.parentElement;
      zone.addEventListener("pointermove", (ev) => {
        const r = m.getBoundingClientRect();
        const dx = ev.clientX - (r.left + r.width / 2), dy = ev.clientY - (r.top + r.height / 2);
        const d = Math.hypot(dx, dy), reich = r.width * 1.1;
        if (d < reich) m.style.transform = `translate(${dx * 0.28}px, ${dy * 0.28}px)`;
        else m.style.transform = "";
      });
      zone.addEventListener("pointerleave", () => { m.style.transform = ""; });
    });
  }

  /* ── Eigener Cursor (aus – wirkte zu sehr nach Effekt) ── */
  if (false) {
    const c = document.createElement("div");
    c.className = "cursor"; c.setAttribute("aria-hidden", "true");
    c.innerHTML = '<div class="cursor-k"><span></span></div>';
    document.body.appendChild(c);
    const k = c.firstElementChild, txt = k.firstElementChild;
    let mx = -100, my = -100, cx = -100, cy = -100, laeuft = false;
    const lauf = () => {
      cx += (mx - cx) * 0.24; cy += (my - cy) * 0.24;
      c.style.transform = `translate3d(${cx}px, ${cy}px, 0)`;
      if (Math.abs(mx - cx) + Math.abs(my - cy) > 0.1) requestAnimationFrame(lauf); else laeuft = false;
    };
    const bewerten = (el) => {
      const ziel = el && el.closest ? el : null;
      const label = ziel && ziel.closest("[data-cursor]");
      const zieh = ziel && ziel.closest(".buehne-canvas, .d3-buehne");
      const link = ziel && ziel.closest("a, button, [role=button], label, summary");
      const aus = ziel && ziel.closest("[data-cursor-aus]");
      c.classList.toggle("label", !!label);
      c.classList.toggle("zieht", !label && !!zieh);
      c.classList.toggle("link", !label && !zieh && !!link && !aus);
      c.classList.toggle("weg", !!aus);
      const t = label ? label.dataset.cursor : zieh ? "Ziehen" : "";
      if (txt.textContent !== t) txt.textContent = t;
    };
    addEventListener("pointermove", (ev) => {
      if (ev.pointerType !== "mouse") return;
      mx = ev.clientX; my = ev.clientY;
      html.classList.toggle("cursor-an", !$(".lb[open]"));
      bewerten(ev.target);
      if (!laeuft) { laeuft = true; requestAnimationFrame(lauf); }
    }, { passive: true });
    // beim Scrollen wandert der Inhalt unter dem Cursor durch
    let bw = false;
    addEventListener("scroll", () => { if (mx > -50 && !bw) { bw = true; requestAnimationFrame(() => { bw = false; bewerten(document.elementFromPoint(mx, my)); }); } }, { passive: true });
    document.addEventListener("pointerleave", () => html.classList.remove("cursor-an"));
    addEventListener("blur", () => html.classList.remove("cursor-an"));
  }

  /* ── Lightbox ──────────────────────────────────────────────────────── */
  const dlg = $("[data-lb-dialog]");
  if (dlg && typeof dlg.showModal === "function") {
    const lbImg = $("img", dlg);
    const lbCap = $("figcaption", dlg);
    const zaehler = $("[data-lb-zaehler]", dlg);
    let liste = [], n = 0, ausloeser = null;
    const zwei = (x) => String(x).padStart(2, "0");
    const zeige = (k) => {
      n = (k + liste.length) % liste.length;
      const b = liste[n];
      lbImg.src = b.src;
      lbImg.alt = b.alt || "";
      lbCap.textContent = b.cap || "";
      zaehler.textContent = `${b.titel ? b.titel + "    " : ""}${zwei(n + 1)} / ${zwei(liste.length)}`;
      [liste[n + 1], liste[n - 1]].forEach((x) => { if (x) { const i = new Image(); i.src = x.src; } });
    };
    const oeffnen = (bilder, start, von) => {
      liste = bilder; ausloeser = von;
      dlg.classList.toggle("einzeln", bilder.length < 2);
      zeige(start);
      dlg.showModal();
      document.documentElement.style.overflow = "hidden";
    };
    dlg.addEventListener("close", () => {
      document.documentElement.style.overflow = "";
      lbImg.removeAttribute("src");
      if (ausloeser) ausloeser.focus({ preventScroll: true });
    });
    const alle = $$("a[data-lb]");
    alle.forEach((a, k) => a.addEventListener("click", (ev) => {
      ev.preventDefault();
      oeffnen(alle.map((x) => ({ src: x.href, cap: x.dataset.cap, alt: ($("img", x) || {}).alt })), k, a);
    }));
    const gal = $("#galerien");
    if (gal) {
      const g = JSON.parse(gal.textContent);
      $$("[data-galerie]").forEach((btn) => btn.addEventListener("click", () => oeffnen(g[btn.dataset.galerie], 0, btn)));
    }
    $("[data-lb-zu]", dlg).addEventListener("click", () => dlg.close());
    $("[data-lb-vor]", dlg).addEventListener("click", () => zeige(n + 1));
    $("[data-lb-zurueck]", dlg).addEventListener("click", () => zeige(n - 1));
    dlg.addEventListener("click", (ev) => { if (ev.target === dlg || ev.target.classList.contains("lb-fig")) dlg.close(); });
    dlg.addEventListener("keydown", (ev) => {
      if (ev.key === "ArrowRight") zeige(n + 1);
      if (ev.key === "ArrowLeft") zeige(n - 1);
    });
    let sx = null;
    dlg.addEventListener("touchstart", (ev) => { sx = ev.touches[0].clientX; }, { passive: true });
    dlg.addEventListener("touchend", (ev) => {
      if (sx === null) return;
      const dx = ev.changedTouches[0].clientX - sx;
      if (Math.abs(dx) > 50) zeige(n + (dx < 0 ? 1 : -1));
      sx = null;
    });
  }

  /* ── Film: Vorschaubild mit Startknopf, Video lädt erst beim Klick ──── */
  $$("[data-film]").forEach((box) => {
    const knopf = $("[data-film-start]", box);
    knopf.addEventListener("click", () => {
      const yt = $("template[data-film-yt]", box);
      box.classList.add("spielt");
      if (yt) {
        // YouTube erst jetzt laden (Zwei-Klick-Lösung, vorher keine Verbindung)
        const frame = yt.content.firstElementChild.cloneNode(true);
        box.appendChild(frame);
        frame.focus({ preventScroll: true });
        return;
      }
      const video = $("video", box);
      video.play().catch(() => {});
      video.focus({ preventScroll: true });
    });
  });

  /* ── Kurz zu mir: Foto taucht hinter der Projekt-Bühne auf ── */
  const ich = document.querySelector("[data-ich]");
  if (ich && !ruhig) {
    let wartet = false;
    const ichRechnen = () => {
      wartet = false;
      const r = (ich.querySelector(".ich-bild") || ich).getBoundingClientRect(), vh = innerHeight;
      const p = Math.min(1, Math.max(0, (vh - r.top) / (vh * 0.6)));
      ich.style.setProperty("--p", p.toFixed(3));
    };
    addEventListener("scroll", () => { if (!wartet) { wartet = true; requestAnimationFrame(ichRechnen); } }, { passive: true });
    addEventListener("resize", ichRechnen);
    ichRechnen();
  }

  /* ── Clips: laufen stumm, solange sie zu sehen sind ─────────────────── */
  const clips = $$("video[data-clip]");
  if (ruhig) {
    clips.forEach((v) => { v.controls = true; });
  } else if ("IntersectionObserver" in window) {
    const cio = new IntersectionObserver((eintraege) => {
      eintraege.forEach((e) => {
        const v = e.target;
        if (e.isIntersecting) { v.preload = "auto"; v.play().catch(() => { v.controls = true; }); }
        else v.pause();
      });
    }, { rootMargin: "200px 0px", threshold: 0 });
    clips.forEach((v) => cio.observe(v));
  }

  /* ── E-Mail kopieren ───────────────────────────────────────────────── */
  $$("[data-kopieren]").forEach((btn) => {
    const text = btn.textContent;
    btn.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(btn.dataset.kopieren);
        btn.textContent = "Kopiert ✓";
        btn.classList.add("ok");
      } catch {
        btn.textContent = btn.dataset.kopieren;
      }
      setTimeout(() => { btn.textContent = text; btn.classList.remove("ok"); }, 2200);
    });
  });
})();

/* 3D-Modelle (model-viewer): sanft einblenden, Hinweis ausblenden, sobald jemand dreht */
document.querySelectorAll("model-viewer").forEach((m) => {
  const b = m.parentElement;
  if (m.loaded) b.classList.add("geladen");
  m.addEventListener("load", () => b.classList.add("geladen"));
  m.addEventListener("error", () => b.classList.add("fehler"));
  m.addEventListener("pointerdown", () => b.classList.add("beruehrt"));
});
