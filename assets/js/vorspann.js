/* Vorspann der Startseite (nur beim ersten Besuch, siehe buehne.js). Ein kleiner Film über den Entwurfsprozess:
   ein Kopf im Profil wird abgetastet → die Schädeldecke klappt auf → ein Gehirn steigt heraus → drei Glühbirnen
   ploppen → ein Bleistift skizziert und schraffiert ein Gefäß → Zahnräder rollen rein und rattern → die Idee saugt
   alles ein → daraus wird das echte Gefäß. Alles aus Punkten und räumlich; die Kamera fährt jede Station groß an.
   Jedes Bild rechnet die Lage aller Punkte auf der CPU und gibt sie an buehne.js.
   Kopf: assets/3d/kopf.bin (aus quellen/kopf/kopf_profil.py, je Punkt x, y, z, Deckel, Helligkeit). */
(() => {
  "use strict";
  const kl = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
  const weich = (x) => { x = kl(x); return x * x * (3 - 2 * x); };
  const aus3 = (x) => 1 - Math.pow(1 - kl(x), 3);
  const ein3 = (x) => Math.pow(kl(x), 3);
  const ueber = (x) => { x = kl(x); const c = 1.70158; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
  const TAU = Math.PI * 2;

  // Zeitplan (Film-Sekunden; abgespielt wird TEMPO-mal so schnell)
  const TEMPO = 1.22;
  const Z = {
    deckel: 1.1, hirn: 1.35, birnen: [2.0, 2.2, 2.4], zeichnen: [2.95, 3.85], raeder: 3.8, rattern: 4.2,
    idee: 5.05, sog: 5.35, entfalten: 5.9, name: 6.5, nameAus: 6.62, ende: 6.8, dauer: 7.3,
  };
  // Kamera: [Zeit, Mitte x, Mitte y, Zoom (× Kopfgröße, -1 = alles im Bild)]
  const KAMERA = [[0, 0.1, -0.12, 1], [1.15, 0.1, -0.02, 0.97], [1.9, 0.12, 0.72, 0.8], [2.7, 0.15, 1.1, 0.78],
    [3.02, 1.92, 0.42, 1.62], [3.8, 1.9, 0.38, 1.72], [4.15, -1.93, 0.27, 1.58], [4.75, -1.9, 0.24, 1.66], [5.25, 0.1, 0.62, -1], [99, 0.1, 0.62, -1]];
  // Kamerafahrt als glatte Kurve durch die Stationen (monoton, ohne Überschwingen), nie ganz still
  const kamera = (t, Sh, Sw) => {
    const K = KAMERA; let k = 0; while (k < K.length - 2 && t > K[k + 1][0]) k++;
    const wert = (j, c) => (c === 3 ? (K[j][3] < 0 ? Sw : Sh * K[j][3]) : K[j][c]);
    const h = K[k + 1][0] - K[k][0], u = kl((t - K[k][0]) / h), u2 = u * u, u3 = u2 * u, o = [];
    const neig = (j, c) => {
      if (j <= 0 || j >= K.length - 1) return 0;
      const d0 = (wert(j, c) - wert(j - 1, c)) / (K[j][0] - K[j - 1][0]), d1 = (wert(j + 1, c) - wert(j, c)) / (K[j + 1][0] - K[j][0]);
      return d0 * d1 <= 0 ? 0 : (2 * d0 * d1) / (d0 + d1);
    };
    for (let c = 1; c <= 3; c++) o.push((2 * u3 - 3 * u2 + 1) * wert(k, c) + (u3 - 2 * u2 + u) * neig(k, c) * h + (-2 * u3 + 3 * u2) * wert(k + 1, c) + (u3 - u2) * neig(k + 1, c) * h);
    return o;
  };

  // Polylinien gleichmäßig nach Bogenlänge abtasten; mehrere Striche hintereinander = Zeichenreihenfolge
  const striche = (liste) => {
    const seg = []; let ges = 0;
    liste.forEach((pl) => { for (let i = 1; i < pl.length; i++) { const l = Math.hypot(pl[i][0] - pl[i - 1][0], pl[i][1] - pl[i - 1][1]); seg.push([pl[i - 1], pl[i], ges, l]); ges += l; } });
    return (u) => {
      const z = kl(u) * ges; let lo = 0, hi = seg.length - 1;
      while (lo < hi) { const m = (lo + hi + 1) >> 1; if (seg[m][2] <= z) lo = m; else hi = m - 1; }
      const [a, b, s0, l] = seg[lo], f = l ? (z - s0) / l : 0;
      return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
    };
  };
  const glatt = (P, n = 10) => {
    const o = [], Q = [P[0], ...P, P[P.length - 1]];
    for (let i = 1; i < Q.length - 2; i++) for (let j = 0; j < n; j++) {
      const t = j / n, a = Q[i - 1], b = Q[i], c = Q[i + 1], d = Q[i + 2];
      o.push([0, 1].map((k) => 0.5 * (2 * b[k] + (-a[k] + c[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (-a[k] + 3 * b[k] - 3 * c[k] + d[k]) * t * t * t)));
    }
    o.push(P[P.length - 1]); return o;
  };
  const innen = (poly, x, y) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i], b = poly[j]; if ((a[1] > y) !== (b[1] > y) && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) c = !c; } return c; };

  // Skizze: Gefäß-Umriss, dann schnell schraffiert (Scribble auf der Schattenseite), dann Maßlinie
  const GEFAESS = glatt([[0, -0.42], [0.19, -0.38], [0.27, -0.22], [0.25, -0.02], [0.16, 0.17], [0.12, 0.31], [0.17, 0.43], [0.25, 0.49], [0.15, 0.51], [0.07, 0.43], [0.02, 0.3], [-0.06, 0.16], [-0.18, -0.02], [-0.26, -0.2], [-0.2, -0.37], [0, -0.42]], 8);
  const scribble = (() => {
    const o = [], d = [Math.SQRT1_2, Math.SQRT1_2], n = [-Math.SQRT1_2, Math.SQRT1_2];
    let richtung = 1;
    for (let c = -0.45; c < 0.45; c += 0.03) {
      const drin = [];
      for (let s = -0.8; s <= 0.8; s += 0.006) { const x = n[0] * c + d[0] * s, y = n[1] * c + d[1] * s; if (x > -0.02 && innen(GEFAESS, x, y)) drin.push([x, y]); }
      if (drin.length < 3) continue;
      o.push(...(richtung > 0 ? [drin[0], drin[drin.length - 1]] : [drin[drin.length - 1], drin[0]])); richtung = -richtung;
    }
    return o;
  })();
  const skizzeForm = striche([GEFAESS, scribble,
    [[-0.42, -0.42], [-0.42, 0.51]], [[-0.47, -0.42], [-0.33, -0.42]], [[-0.47, 0.51], [-0.33, 0.51]],
    [[-0.445, -0.36], [-0.42, -0.42], [-0.395, -0.36]], [[-0.445, 0.45], [-0.42, 0.51], [-0.395, 0.45]]]);

  // Zahnrad (Modul 0,05), räumlich mit Dicke: Vorder- und Rückkontur, Zahnflanken, Kranz, Nabe
  const M = 0.05, rad = (z) => (M * z) / 2, DICKE = 0.07;
  const zahnradPunkt = (z, rnd) => {
    const R = rad(z), T = TAU / z, kontur = [];
    for (let k = 0; k <= z; k++) for (const [f, rr] of [[-0.5, R - M], [-0.3, R - M], [-0.17, R + M], [0.17, R + M], [0.3, R - M]]) kontur.push([rr * Math.cos((k + f) * T), rr * Math.sin((k + f) * T)]);
    const umriss = striche([kontur]), x = rnd();
    if (x < 0.72) { const q = umriss(rnd()); return [q[0], q[1], rnd() < 0.5 ? DICKE / 2 : -DICKE / 2]; }
    if (x < 0.82) { const q = kontur[Math.floor(rnd() * kontur.length)]; return [q[0], q[1], (rnd() - 0.5) * DICKE]; }
    if (x < 0.9) { const a = rnd() * TAU, r = R - 1.9 * M; return [r * Math.cos(a), r * Math.sin(a), rnd() < 0.5 ? DICKE / 2 : -DICKE / 2]; }
    const a = rnd() * TAU, r = R * 0.24; return [r * Math.cos(a), r * Math.sin(a), (rnd() - 0.5) * DICKE * 1.8];
  };
  // Glühbirne als Drehkörper (y nach oben, Glasmitte im Ursprung): Kolben, Hals, Gewinde, Glühdraht
  const birnePunkt = (rnd) => {
    const x = rnd(), a = rnd() * TAU;
    if (x < 0.46) {
      const v = rnd() * 0.85 + 0.15, ph = Math.acos(1 - 2 * v);
      let r = 0.2 * Math.sin(ph), y = 0.2 * Math.cos(ph);
      if (y < -0.1) { const f = (y + 0.1) / -0.1; r = r * (1 - f) + 0.075 * f; y = -0.1 - f * 0.15; }
      return [r * Math.cos(a), y, r * Math.sin(a), 0];
    }
    if (x < 0.74) { const k = Math.floor(rnd() * 6); return [0.078 * Math.cos(a), -0.27 - k * 0.022, 0.078 * Math.sin(a), 1]; }
    if (x < 0.8) { const y = -0.25 - rnd() * 0.13; return [0.075 * Math.cos(a), y, 0.075 * Math.sin(a), 1]; }
    if (x < 0.83) { const r = rnd() * 0.035; return [r * Math.cos(a), -0.4, r * Math.sin(a), 1]; }
    const s = rnd();
    if (s < 0.45) { const sg = s < 0.225 ? -1 : 1, h = rnd(); return [sg * (0.02 + 0.025 * h), -0.25 + h * 0.24, 0, 2]; }
    const u = rnd(); return [-0.045 + u * 0.09, -0.01 + 0.025 * Math.sin(u * TAU * 5), 0.025 * Math.cos(u * TAU * 5), 2];
  };
  // Bleistift, sechskantig: Spitze im Ursprung, Achse entlang +x
  const stiftPunkt = (rnd) => {
    const x = rnd(), kante = Math.floor(rnd() * 6), w0 = (kante / 6) * TAU, w1 = ((kante + 1) / 6) * TAU, rr = 0.036;
    const hex = (f) => [rr * Math.cos(w0 + (w1 - w0) * f), rr * Math.sin(w0 + (w1 - w0) * f)];
    if (x < 0.34) { const a = 0.13 + rnd() * 0.67; return [a, rr * Math.cos(w0), rr * Math.sin(w0)]; }
    if (x < 0.5) { const a = 0.13 + rnd() * 0.67, q = hex(rnd()); return [a, q[0], q[1]]; }
    if (x < 0.68) { const f = rnd(); return [0.13 * f, rr * Math.cos(w0) * f, rr * Math.sin(w0) * f]; }
    if (x < 0.74) { const f = rnd() * 0.35; return [0.13 * f, rr * Math.cos(w0) * f, rr * Math.sin(w0) * f]; }
    if (x < 0.88) { const a = 0.8 + Math.floor(rnd() * 4) * 0.018, w = rnd() * TAU; return [a, 0.039 * Math.cos(w), 0.039 * Math.sin(w)]; }
    const a = 0.86 + rnd() * 0.07, w = rnd() * TAU; return [a, 0.034 * Math.cos(w), 0.034 * Math.sin(w)];
  };

  // Rollen: 0 Kopf, 1 Gehirn, 2 Birne, 3 Strahl, 4 Stift, 5 Skizze, 6 Zahnrad, 7 Funke
  let N = 0, NE = 0, R, A, B, C, D, K, RND;
  const ZAEHNE = [13, 9], RAD = [rad(13), rad(9)];

  const bauen = (n, nEcht, kopf, zufall) => {
    N = n; NE = nEcht; R = new Uint8Array(N); A = new Float32Array(N); B = new Float32Array(N); C = new Float32Array(N); D = new Float32Array(N); K = new Uint8Array(N); RND = zufall;
    let zz = 11; const rnd = () => { zz = (zz * 16807) % 2147483647; return zz / 2147483647; };
    // Rollen zufällig über alle Indizes verteilen (echte und Zusatzpunkte gemischt)
    const MK = Math.min(Math.floor(kopf.length / 5), Math.floor(N * 0.5));
    const reihe = Array.from({ length: N }, (_, i) => i).sort((a, b) => RND[a] - RND[b]);
    let z = 0;
    for (let j = 0; j < MK; j++) { const i = reihe[z++]; R[i] = 0; A[i] = kopf[j * 5] / 10000; B[i] = kopf[j * 5 + 1] / 10000; C[i] = kopf[j * 5 + 2] / 10000; K[i] = kopf[j * 5 + 3]; D[i] = kopf[j * 5 + 4] / 1000; }
    // Gehirn (z = vorne): Großhirn mit gewundenen Furchen, Kleinhirn, Hirnstamm
    const grosshirn = (sg, th, ph) => {
      let x = Math.cos(ph) * Math.cos(th), y = Math.sin(ph), z2 = Math.cos(ph) * Math.sin(th);
      x = x * 0.2 + sg * 0.19; y *= 0.27; z2 *= 0.43;
      if (sg * x < 0.012) x = sg * 0.012;
      if (y < -0.1) y = -0.1 + (y + 0.1) * 0.35;
      if (z2 > 0.2) y -= (z2 - 0.2) * 0.25;
      return [x, y, z2];
    };
    const windungen = [];
    for (let c = 0; c < 170; c++) {
      const sg = c % 2 ? 1 : -1, w = []; let th = rnd() * TAU, ph = rnd() * 2.3 - 0.85, h = rnd() * TAU;
      for (let s = 0; s < 22; s++) { th += Math.cos(h) * 0.07; ph = Math.max(-0.85, Math.min(1.5, ph + Math.sin(h) * 0.07)); h += (rnd() - 0.5) * 1.9; w.push(grosshirn(sg, th, ph)); }
      windungen.push(w);
    }
    const hirnPunkt = (r) => {
      if (r < 0.8) { const w = windungen[Math.floor(rnd() * windungen.length)], s = rnd() * (w.length - 1), j = Math.floor(s), f2 = s - j;
        return [w[j][0] + (w[j + 1][0] - w[j][0]) * f2, w[j][1] + (w[j + 1][1] - w[j][1]) * f2, w[j][2] + (w[j + 1][2] - w[j][2]) * f2, s / 22]; }
      if (r < 0.93) { const a = rnd() * TAU, b = (Math.floor(rnd() * 7) / 7) * 1.3 - 0.65; return [Math.cos(b) * Math.cos(a) * 0.17, -0.17 + Math.sin(b) * 0.08, -0.27 + Math.cos(b) * Math.sin(a) * 0.12, rnd()]; }
      const u = rnd(), a = rnd() * TAU; return [Math.cos(a) * 0.045, -0.14 - u * 0.3, -0.12 - u * 0.05 + Math.sin(a) * 0.045, rnd()];
    };
    const rest = N - MK, anteil = [[1, 0.31], [2, 0.18], [3, 0.02], [4, 0.055], [5, 0.21], [6, 0.2], [7, 0.025]];
    for (const [rolle, f] of anteil) {
      const bis = rolle === 7 ? N : Math.min(N, z + Math.round(rest * f));
      for (; z < bis; z++) {
        const i = reihe[z]; R[i] = rolle; const r = rnd();
        if (rolle === 1) { const q = hirnPunkt(r); A[i] = q[0] + (rnd() - 0.5) * 0.008; B[i] = q[1] + (rnd() - 0.5) * 0.008; C[i] = q[2]; D[i] = q[3]; }
        else if (rolle === 2) { const q = birnePunkt(rnd); K[i] = z % 3; A[i] = q[0]; B[i] = q[1]; C[i] = q[2]; D[i] = q[3]; }
        else if (rolle === 3) { K[i] = z % 3; A[i] = (Math.floor(rnd() * 9) / 9) * TAU + 0.17; B[i] = rnd(); }
        else if (rolle === 4) { const q = stiftPunkt(rnd); A[i] = q[0] * 0.8; B[i] = q[1] * 0.8; C[i] = q[2] * 0.8; }
        else if (rolle === 5) { const q = skizzeForm(r); A[i] = q[0] + (rnd() - 0.5) * 0.007; B[i] = q[1] + (rnd() - 0.5) * 0.007; D[i] = r; }
        else if (rolle === 6) { K[i] = rnd() < 0.6 ? 0 : 1; const q = zahnradPunkt(ZAEHNE[K[i]], rnd); A[i] = Math.hypot(q[0], q[1]); B[i] = Math.atan2(q[1], q[0]); C[i] = q[2]; }
        else { A[i] = rnd() * TAU; B[i] = 0.5 + rnd() * 0.35; C[i] = (rnd() - 0.5) * 1.2; D[i] = 0.5 + rnd() * 1.2; }
      }
    }
  };

  // ── Ein Bild ────────────────────────────────────────────────────────────
  const BIRNE = [[-0.62, 1.95], [0.15, 2.3], [0.92, 1.95]];
  const SKIZZE = [1.95, 0.38], ZR0 = [-1.75, 0.45], ZR_WINKEL = -2.3;
  const ZR1 = [ZR0[0] + (RAD[0] + RAD[1]) * Math.cos(ZR_WINKEL), ZR0[1] + (RAD[0] + RAD[1]) * Math.sin(ZR_WINKEL)];
  // erst um y drehen, dann um x kippen
  const dreh = (x, y, z, cy, sy, cx, sx, o) => { const xr = cy * x + sy * z, zr = -sy * x + cy * z; o[0] = xr; o[1] = cx * y - sx * zr; o[2] = sx * y + cx * zr; };
  const tmp = [0, 0, 0];

  const bild = (t, ziel, kam, pos, sa) => {
    t *= TEMPO;
    const [cx, cy, s0] = kamera(t, kam.Sh, kam.Sw);
    const ideeZoom = 1 + 0.1 * weich((t - Z.idee) / 0.4) * (1 - weich((t - Z.sog) / 0.3));
    const S = s0 * ideeZoom, NZ = kam.name, NN = NZ ? NZ.length / 3 : 0;
    const V = (x, y, z, o) => { pos[o] = (x - cx) * S + kam.ox; pos[o + 1] = (y - cy) * S + kam.oy; pos[o + 2] = z * S; };

    // Kopf: dreht sich aus der Dreiviertelansicht ins Profil (Gesicht nach rechts) und pendelt leicht
    const yaw = Math.PI / 2 - 0.62 + 0.5 * aus3(t / 1.6) + 0.07 * Math.sin(t * 0.8) * kl(t - 1.2);
    const kcy = Math.cos(yaw), ksy = Math.sin(yaw), kcx = Math.cos(0.05), ksx = Math.sin(0.05);
    const deckelW = -1.9 * ueber((t - Z.deckel) / 0.7), dc = Math.cos(deckelW), ds = Math.sin(deckelW), PV = [0.48, -0.76];
    const hirnE = ueber((t - Z.hirn) / 0.7), hirnS = (0.75 + 0.45 * hirnE) * (1 + 0.025 * Math.sin(t * 9) * kl(t - 2.0)), hirnY = 0.25 + 0.75 * hirnE;
    // Birnen drehen sich langsam, damit man sieht, dass sie rund sind
    const bw = t * 0.9, bcy = Math.cos(bw), bsy = Math.sin(bw), bcx = Math.cos(0.25), bsx = Math.sin(0.25);
    const ideeA = ueber((t - Z.idee) / 0.4);
    // Zahnräder: rollen von links rein, dann rattern sie Zahn für Zahn
    const roll = -1.6 * (1 - aus3((t - Z.raeder) / 0.5)), kt = Math.max(0, t - Z.rattern) * 7, schritt = Math.floor(kt) + weich((kt % 1) / 0.3);
    const w0 = -(roll + 1.6) / RAD[0] - schritt * (TAU / ZAEHNE[0]) * 0.5, ruck = 0.014 * (1 - kl((kt % 1) / 0.22)) * kl(kt);
    const wink = [ZR_WINKEL + w0, ZR_WINKEL + Math.PI + Math.PI / ZAEHNE[1] - (w0 * ZAEHNE[0]) / ZAEHNE[1]];
    const zrMitte = [[ZR0[0] + roll, ZR0[1] + ruck], [ZR1[0] + roll, ZR1[1] - ruck]];
    const zcy = Math.cos(0.42), zsy = Math.sin(0.42), zcx = Math.cos(0.22), zsx = Math.sin(0.22);
    // Stift folgt der Skizze und zittert beim Schraffieren
    const zu = kl((t - Z.zeichnen[0]) / (Z.zeichnen[1] - Z.zeichnen[0]));
    const spitze = skizzeForm(zu), rein = 1 - aus3((t - Z.zeichnen[0] + 0.2) / 0.25), raus = aus3((t - Z.zeichnen[1]) / 0.3);
    const tx = SKIZZE[0] + spitze[0] + 0.7 * (rein + raus) + Math.sin(t * 47) * 0.006, ty = SKIZZE[1] + spitze[1] + 0.5 * (rein + raus) + Math.cos(t * 39) * 0.006;
    const stiftA = kl((t - Z.zeichnen[0] + 0.25) / 0.2) * (1 - kl((t - Z.zeichnen[1] - 0.15) / 0.2));
    const sw = 0.95, scz = Math.cos(sw), ssz = Math.sin(sw), drall = t * 2.2, dcz = Math.cos(drall), dsz = Math.sin(drall);
    const ix = (BIRNE[1][0] - cx) * S + kam.ox, iy = (BIRNE[1][1] - cy) * S + kam.oy;

    for (let i = 0; i < N; i++) {
      const o = i * 3, r = RND[i], rolle = R[i];
      let gr = 0.85, al = 0.9;
      if (rolle === 0) {
        // Kopf wird von oben nach unten abgetastet
        let x = A[i], y = B[i], z = C[i];
        const e = aus3((t - (1 - (y + 1.23) / 2.15) * 0.65 - r * 0.15) / 0.45), weg = (1 - e) * 0.35;
        x *= 1 + weg; z *= 1 + weg; y += weg * 0.4;
        if (K[i] & 1) { const dy = y - PV[0], dz = z - PV[1]; y = PV[0] + dy * dc - dz * ds; z = PV[1] + dy * ds + dz * dc; }
        dreh(x, y, z, kcy, ksy, kcx, ksx, tmp); V(tmp[0], tmp[1], tmp[2], o);
        const sicht = 0.15 + 0.85 * kl((tmp[2] + 0.12) / 0.35); // abgewandte Seite fast unsichtbar
        al = e * sicht * (0.4 + 0.6 * D[i]) * (K[i] & 1 ? 1 - 0.72 * kl((t - Z.deckel - 0.4) / 0.5) : 1);
        gr = (0.72 + 0.25 * D[i]) * (1 + 1.6 * e * (1 - e));
        if (Math.abs(A[i]) < 0.035) { al = Math.min(1, al * 1.5); gr *= 1.25; } // Profillinie kräftiger
      } else if (rolle === 1) {
        // Gehirn steigt aus dem offenen Kopf, Strom läuft durch die Windungen
        dreh(A[i] * hirnS, hirnY + B[i] * hirnS, -0.05 + C[i] * hirnS, kcy, ksy, kcx, ksx, tmp); V(tmp[0], tmp[1], tmp[2], o);
        al = kl((t - Z.hirn) / 0.3) * (0.65 + 0.35 * Math.max(0, Math.sin(D[i] * 14 - t * 9))) * (0.3 + 0.7 * kl((tmp[2] + 0.1) / 0.3)); gr = 0.85;
      } else if (rolle === 2 || rolle === 3) {
        const k = K[i], tb = Z.birnen[k], e = ueber((t - tb) / 0.45), fl = aus3((t - tb) / 0.35);
        const gross = k === 1 ? 1 + 0.4 * ideeA : 1 - 0.3 * kl((t - Z.idee) / 0.3);
        const mx = (BIRNE[k][0] - 0.05) * fl + 0.05, my = hirnY + 0.3 + (BIRNE[k][1] - hirnY - 0.3) * fl;
        if (rolle === 2) {
          const sk = e * gross * 1.15; dreh(A[i] * sk, B[i] * sk, C[i] * sk, bcy, bsy, bcx, bsx, tmp);
          V(mx + tmp[0], my + tmp[1], tmp[2], o);
          const licht = D[i] === 2 ? 1 : D[i] === 1 ? 0.95 : 0.5 + 0.5 * kl((tmp[2] + 0.05) / 0.2);
          al = kl((t - tb) / 0.06) * licht * (k === 1 || t < Z.idee ? 1 : 1 - 0.5 * kl((t - Z.idee) / 0.3));
          gr = D[i] === 2 ? 0.95 + (k === 1 ? 0.5 * ideeA : 0) : 0.8;
        } else {
          const t1 = kl((t - tb - 0.12) / 0.5), t2 = k === 1 ? kl((t - Z.idee - 0.1) / 0.6) : 0, sch = t2 > 0 ? t2 : t1;
          const rr = (0.3 + 0.2 * aus3(sch) * (t2 > 0 ? 1.6 : 1)) * gross + B[i] * 0.1;
          V(mx + Math.cos(A[i]) * rr, my + Math.sin(A[i]) * rr, 0, o); al = sch > 0 && sch < 1 ? 1 - sch : 0; gr = 0.7;
        }
      } else if (rolle === 4) {
        // Bleistift: dreht sich um die eigene Achse, Spitze an der Zeichnung
        const ay = B[i] * dcz - C[i] * dsz, az = B[i] * dsz + C[i] * dcz;
        V(tx + A[i] * scz - ay * ssz, ty + A[i] * ssz + ay * scz, az + 0.1, o); al = stiftA * (0.6 + 0.4 * kl((az + 0.03) / 0.06)); gr = 0.85;
      } else if (rolle === 5) { V(SKIZZE[0] + A[i], SKIZZE[1] + B[i], 0, o); al = D[i] <= zu ? 0.95 : 0; gr = 0.72; }
      else if (rolle === 6) {
        const k = K[i], m = zrMitte[k], a = B[i] + wink[k];
        dreh(Math.cos(a) * A[i], Math.sin(a) * A[i], C[i], zcy, zsy, zcx, zsx, tmp); V(m[0] + tmp[0], m[1] + tmp[1], tmp[2], o);
        al = kl((t - Z.raeder) / 0.12) * (0.55 + 0.45 * kl((tmp[2] * 3 + 0.35) / 0.55)); gr = 0.9;
      } else {
        const a = A[i] + t * D[i] * 1.6;
        dreh(Math.cos(a) * B[i] * hirnS * 1.4, hirnY + C[i] * hirnS * 0.6, Math.sin(a) * B[i] * hirnS * 1.4, kcy, ksy, kcx, ksx, tmp); V(tmp[0], tmp[1], tmp[2], o);
        al = kl((t - 2.0) / 0.4) * 0.55; gr = 0.5;
      }
      // Idee: alles wird in die mittlere Birne gesogen …
      const ord = rolle === 0 ? 0.14 + r * 0.12 : rolle === 1 || rolle === 7 ? 0.08 + r * 0.08 : r * 0.08;
      const tin = ein3((t - Z.sog - ord) / 0.42);
      if (tin > 0) {
        if (al < 0.05) { pos[o] = ix + Math.sin(r * 77.7) * 0.014; pos[o + 1] = iy + Math.cos(r * 33.3) * 0.014; pos[o + 2] = 0; al = 0.9 * tin; gr = 0.5; } else {
        pos[o] += (ix + Math.sin(r * 77.7) * 0.014 - pos[o]) * tin; pos[o + 1] += (iy + Math.cos(r * 33.3) * 0.014 - pos[o + 1]) * tin; pos[o + 2] -= pos[o + 2] * tin;
        al += (0.9 - al) * tin; gr += (0.5 - gr) * tin; }
      }
      // … und entfaltet sich als Gefäß; die Zusatzpunkte schreiben den Namen und gehen in die echte Schrift über
      if (i >= NE && NN) {
        const tn = aus3((t - Z.entfalten - r * 0.12) / 0.62);
        if (tn > 0) {
          const j = ((i - NE) % NN) * 3, w = Math.sin(tn * Math.PI) * (0.04 + r * 0.08);
          pos[o] += (NZ[j] - pos[o]) * tn + Math.sin(r * 91.7) * w; pos[o + 1] += (NZ[j + 1] - pos[o + 1]) * tn + Math.cos(r * 53.3) * w; pos[o + 2] -= pos[o + 2] * tn;
          al += (0.95 * (1 - kl((t - Z.nameAus - NZ[j + 2] * 0.45) / 0.22)) - al) * tn; gr += (0.6 - gr) * tn;
        }
        sa[i * 2] = gr; sa[i * 2 + 1] = al; continue;
      }
      const tout = aus3((t - Z.entfalten - r * 0.15) / 0.8);
      if (tout > 0) {
        const zi = (i < NE ? i : (i * 7919) % NE) * 3, w = Math.sin(tout * Math.PI) * (0.03 + r * 0.06);
        pos[o] += (ziel[zi] - pos[o]) * tout + Math.sin(r * 91.7) * w; pos[o + 1] += (ziel[zi + 1] - pos[o + 1]) * tout + Math.cos(r * 53.3) * w; pos[o + 2] += (ziel[zi + 2] - pos[o + 2]) * tout;
        const ag = i < NE ? Math.min(1, Math.max(0.22, 1.3 - (4.2 - ziel[zi + 2] - 3.2) * 0.65)) : 0;
        al += (ag - al) * tout; gr += (1 - gr) * tout;
      }
      sa[i * 2] = gr; sa[i * 2 + 1] = al;
    }
  };

  window.Vorspann = { Z: { name: Z.name / TEMPO, ende: Z.ende / TEMPO, dauer: Z.dauer / TEMPO }, bauen, bild };
})();
