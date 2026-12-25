// Geometria del tempio. Tutto dipende dalla latitudine: finestre, linee della meridiana, altezza dell'asta.
import * as T from 'three';
import { RAD, OBLIQ, CONFINI, altAz, azAlba, oraAlba, ombra, altezzaAsta } from './sole.js';

export const R = 15;          // raggio della cerchia, in metri
const R_LATI = 10.2, R_NORD = 12.3; // fin dove arrivano le linee: a est e ovest ci sono le porte, a nord c'e' piu' spazio
const LUCE = 1.3, LARG = 1, SPESS = .75, ALT = 4, ARCH = .7; // trilite: apertura, montanti, architrave
export const MISURE = { R, LUCE, LARG, SPESS, ALT, ARCH };
const COL = { estate: 0xb3261e, equinozio: 0xb87400, inverno: 0x1b4f9c, ora: 0x3a2f28, mezza: 0x7a6a58 };

export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const liscia = t => { t = clamp(t); return t * t * (3 - 2 * t); };
/** Avanzamento dell'elemento i di n quando il gruppo e' a p: partono uno dopo l'altro, sovrapposti. */
const scala = (p, i, n, sovr = 3) => liscia((p * (n - 1 + sovr) - i) / sovr);
export const polare = (az, r, y = 0) => new T.Vector3(Math.sin(az * RAD) * r, y, -Math.cos(az * RAD) * r);

function caso(seme) { return () => (seme = (seme * 16807) % 2147483647) / 2147483647; }

function tela(w, h, disegna) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  disegna(c.getContext('2d'), w, h);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  return t;
}
function grana(base, punti, seme, extra) {
  return tela(512, 512, (g, w, h) => {
    const r = caso(seme); g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 5200; i++) {
      g.fillStyle = punti[i % punti.length]; g.globalAlpha = .05 + r() * .16;
      const s = 1 + r() * r() * 22; g.beginPath(); g.ellipse(r() * w, r() * h, s, s * (.4 + r() * .6), r() * 3, 0, 7); g.fill();
    }
    g.globalAlpha = 1; extra?.(g, w, h, r);
  });
}

/** Blocco di pietra con spigoli irregolari; origine al centro della base. */
function pietra(w, h, d, seme) {
  const g = new T.BoxGeometry(w, h, d, 4, Math.max(3, Math.round(h * 2.5)), 3), p = g.attributes.position, mem = {}, r = caso(seme);
  for (let i = 0; i < p.count; i++) {
    const k = [p.getX(i), p.getY(i), p.getZ(i)].map(v => v.toFixed(3)).join();
    // i vertici doppi degli spigoli ricevono lo stesso spostamento, altrimenti la pietra si apre
    const s = mem[k] ??= [r() - .5, r() - .5, r() - .5];
    const y = p.getY(i) / h + .5, stretta = 1 - .1 * y;
    p.setXYZ(i, p.getX(i) * stretta + s[0] * .08, p.getY(i) + h / 2 + s[1] * .06, p.getZ(i) * stretta + s[2] * .08);
  }
  g.computeVertexNormals(); return g;
}

/** Nastro piatto sul pavimento lungo punti [x, z]; si scopre con setDrawRange. */
function nastro(punti, largo, y) {
  const v = [], n = [], idx = [];
  punti.forEach((p, i) => {
    const a = punti[Math.max(0, i - 1)], b = punti[Math.min(punti.length - 1, i + 1)];
    let dx = b[0] - a[0], dz = b[1] - a[1]; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    v.push(p[0] - dz * largo / 2, y, p[1] + dx * largo / 2, p[0] + dz * largo / 2, y, p[1] - dx * largo / 2);
    n.push(0, 1, 0, 0, 1, 0);
    if (i) { const k = i * 2; idx.push(k - 2, k, k - 1, k - 1, k, k + 1); }
  });
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(v, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(n, 3));
  g.setIndex(idx); return g;
}
const scopri = (m, p) => { m.visible = p > 0; m.geometry.setDrawRange(0, Math.round(m.geometry.index.count / 6 * clamp(p)) * 6); };
const arco = (r, da, a, n = 160) => Array.from({ length: n + 1 }, (_, i) => { const p = polare(da + (a - da) * i / n, r); return [p.x, p.z]; });

export function creaTempio(scena) {
  const mat = {
    sasso: new T.MeshLambertMaterial({ map: grana('#b9ad99', ['#8d8272', '#d8cfbd', '#6f6a5f', '#a89a80'], 7) }),
    lastra: new T.MeshLambertMaterial({ map: grana('#d9cdb6', ['#c2b498', '#efe6d4', '#b5a78c'], 11, (g, w, h) => {
      g.strokeStyle = '#a89a7f'; g.lineWidth = 2; g.globalAlpha = .55;
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) g.strokeRect(i * 128 + (j % 2) * 64 - 64, j * 128, 128, 128);
    }) }),
    prato: new T.MeshLambertMaterial({ map: grana('#7c8f4e', ['#5f7a3a', '#93a35c', '#a79f63', '#546b35'], 5) }),
    travi: new T.MeshLambertMaterial({ map: tela(256, 128, (g, w, h) => {
      g.fillStyle = '#3d2716'; g.fillRect(0, 0, w, h); g.fillStyle = '#a5713f'; g.fillRect(0, 4, w, 52);
      for (let i = 0; i < 5; i++) { g.fillStyle = '#b98550'; g.beginPath(); g.arc(26 + i * 51, 94, 25, 0, 7); g.fill(); g.strokeStyle = '#7d5128'; g.lineWidth = 3; g.beginPath(); g.arc(26 + i * 51, 94, 13, 0, 7); g.stroke(); }
    }) }), legno: new T.MeshLambertMaterial({ color: 0x8a5a2f }), corda: new T.MeshLambertMaterial({ color: 0xe9d9ae }),
    fossa: new T.MeshLambertMaterial({ color: 0x4b3a29 }), bronzo: new T.MeshLambertMaterial({ color: 0x9a6a2c }),
    calce: new T.MeshLambertMaterial({ color: 0xfaf6ea, side: T.DoubleSide }),
  };
  mat.travi.map.wrapT = T.RepeatWrapping; mat.sasso.map.wrapS = mat.sasso.map.wrapT = mat.lastra.map.wrapS = mat.lastra.map.wrapT = T.RepeatWrapping;
  mat.lastra.map.repeat.set(5, 5); mat.prato.map.wrapS = mat.prato.map.wrapT = T.RepeatWrapping; mat.prato.map.repeat.set(70, 70);
  const lin = c => new T.MeshLambertMaterial({ color: c, side: T.DoubleSide });
  const mLin = Object.fromEntries(Object.entries(COL).map(([k, c]) => [k, lin(c)]));

  const prato = new T.Mesh(new T.CircleGeometry(420, 64).rotateX(-Math.PI / 2), mat.prato); prato.receiveShadow = true; prato.position.y = -.06; scena.add(prato);
  let G = null, e = null, stato = {};

  const mesh = (g, m, padre = G, ombre = true) => { const o = new T.Mesh(g, m); o.castShadow = ombre; o.receiveShadow = true; padre.add(o); return o; };
  const striscia = (pt, w, y, m) => mesh(nastro(pt, w, y), m, G, false);
  const palo = (h, r, m) => mesh(new T.CylinderGeometry(r, r, h, 10).translate(0, h / 2, 0), m);

  /** Scritta stesa sul pavimento, leggibile da sud. */
  function scritta(testo, x, z, alto, colore = '#2c241e') {
    const t = tela(64 * Math.max(1.2, testo.length * .62), 80, (g, w, h) => {
      g.font = '600 60px Marcellus, Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = colore; g.fillText(testo, w / 2, h / 2 + 3, w);
    });
    const w = alto * t.image.width / 80;
    const m = new T.Mesh(new T.PlaneGeometry(w, alto).rotateX(-Math.PI / 2), new T.MeshLambertMaterial({ map: t, transparent: true, depthWrite: false }));
    m.position.set(x, .05, z); m.renderOrder = 2; m.receiveShadow = true; G.add(m); return m;
  }

  function costruisci(lat) {
    if (G) { scena.remove(G); G.traverse(o => { o.geometry?.dispose(); if (o.material?.map && !Object.values(mat).includes(o.material)) { o.material.map.dispose(); o.material.dispose(); } }); }
    G = new T.Group(); scena.add(G);
    const h = altezzaAsta(lat), azE = azAlba(lat, OBLIQ), azI = azAlba(lat, -OBLIQ);
    e = { lat, h, azE, azI };

    e.pavimento = mesh(new T.CircleGeometry(R + 1.6, 120, Math.PI / 2, -Math.PI * 2).rotateX(-Math.PI / 2), mat.lastra, G, false);
    // CircleGeometry a verso negativo guarda in basso: si rigirano le facce
    { const ix = e.pavimento.geometry.index.array; for (let i = 0; i < ix.length; i += 3) [ix[i], ix[i + 1]] = [ix[i + 1], ix[i]]; e.pavimento.geometry.computeVertexNormals(); }

    // triliti: le finestre
    e.finestre = [
      { id: 'estate', az: azE }, { id: 'equinozio', az: 90 }, { id: 'inverno', az: azI },
      { id: 'inverno', az: 360 - azI }, { id: 'equinozio', az: 270 }, { id: 'estate', az: 360 - azE },
      { id: 'sud', az: 180 }, { id: 'nord', az: 0 },
    ];
    e.montanti = []; e.architravi = []; e.fosse = [];
    e.finestre.forEach((f, i) => {
      const g = new T.Group(); g.rotation.y = -f.az * RAD; G.add(g); // nel gruppo -z guarda verso l'esterno
      for (const s of [-1, 1]) {
        const perno = new T.Group(); perno.position.set(s * (LUCE + LARG) / 2, 0, -R); g.add(perno);
        const m = mesh(pietra(LARG, ALT, SPESS, 31 + i * 7 + s), mat.sasso, perno);
        e.montanti.push({ perno, m });
        const b = mesh(new T.CircleGeometry(.75, 20).rotateX(-Math.PI / 2), mat.fossa, g, false); b.position.set(s * (LUCE + LARG) / 2, .015, -R); e.fosse.push(b);
      }
      const a = mesh(pietra(LUCE + 2 * LARG + .3, ARCH, SPESS + .1, 97 + i * 3), mat.sasso, g);
      const c = mesh(new T.BoxGeometry(2.6, 1, 1.1).translate(0, .5, 0), mat.travi, g); // catasta di travi per alzare l'architrave
      e.architravi.push({ a, c });
    });

    // recinto basso fra le finestre
    e.recinto = []; const r = caso(77);
    for (let az = 0; az < 360; az += 5) {
      if (e.finestre.some(f => Math.abs(((az - f.az + 540) % 360) - 180) < 9)) continue;
      const m = mesh(pietra(.85, .95 + r() * .3, .5, 200 + az), mat.sasso); m.position.copy(polare(az, R)); m.rotation.y = -az * RAD + (r() - .5) * .12; e.recinto.push(m);
    }

    // asta: provvisoria di legno, poi di bronzo con la sfera che segna
    e.pali = palo(h, .06, mat.legno);
    e.asta = new T.Group(); G.add(e.asta);
    mesh(new T.CylinderGeometry(.035, .07, h, 12).translate(0, h / 2, 0), mat.bronzo, e.asta);
    mesh(new T.SphereGeometry(.13, 20, 14).translate(0, h, 0), mat.bronzo, e.asta);
    mesh(new T.CylinderGeometry(.26, .32, .16, 24).translate(0, .08, 0), mat.sasso, e.asta);

    // corda che traccia il cerchio
    e.corda = new T.Group(); G.add(e.corda);
    mesh(new T.CylinderGeometry(.025, .025, R, 6).rotateX(Math.PI / 2).translate(0, .3, -R / 2), mat.corda, e.corda);
    mesh(new T.CylinderGeometry(.05, .02, 1, 8).translate(0, .5, -R), mat.legno, e.corda);
    e.cerchio = striscia(arco(R, 0, 360, 240), .14, .012, mat.calce);

    // cerchio delle ombre uguali, per trovare il nord
    const p9 = ombra(lat, 0, 9, h); e.rInd = Math.hypot(...p9); e.p9 = p9;
    e.indiano = striscia(arco(e.rInd, 0, 360), .06, .014, mat.calce);
    e.segni = [p9, [-p9[0], p9[1]]].map(([x, z]) => { const m = palo(.5, .05, mat.legno); m.position.set(x, 0, z); return m; });
    e.base = striscia([p9, [-p9[0], p9[1]]], .05, .016, mat.calce);
    e.meridiana = striscia([[0, R], [0, -R]], .08, .02, mat.calce);
    e.estovest = striscia([[-R, 0], [R, 0]], .08, .02, mat.calce);

    // fili di mira verso i punti di alba e tramonto
    e.mire = e.finestre.slice(0, 6).map(f => {
      const p = polare(f.az, R), k = palo(1.6, .06, mat.legno); k.position.copy(p);
      return { id: f.id, est: f.az < 180, k, filo: striscia([[0, 0], [p.x, p.z]], .07, .022, mLin[f.id]) };
    });

    // sei porte di Enoch a est e sei a ovest: settori fra due confini di mese
    e.porte = [];
    for (let i = 0; i < 6; i++) for (const est of [true, false]) {
      let a = azAlba(lat, CONFINI[i]), b = azAlba(lat, CONFINI[i + 1]); if (!est) { a = 360 - a; b = 360 - b; }
      const m = striscia(arco(12.9, a, b, 12), .5, .024, new T.MeshLambertMaterial({ color: i % 2 ? 0xc9a56a : 0x9c7a4c, side: T.DoubleSide }));
      const p = polare((a + b) / 2, 12.2);
      e.porte.push({ n: i + 1, m, base: m.material.color.clone(), s: scritta(String(i + 1), p.x, p.z, .85) });
    }
    e.cardinali = [['N', 0], ['E', 90], ['S', 180], ['O', 270]].map(([t, az]) => { const p = polare(az, 13.85); return scritta(t, p.x, p.z, 1.5); });

    // punto d'ombra sul pavimento utile, altrimenti null
    const sulPavimento = (d, H, lati = R_LATI) => {
      const q = ombra(lat, d, H, h); if (!q) return null;
      return Math.hypot(...q) <= (Math.abs(Math.atan2(q[0], -q[1])) / RAD < azE ? R_NORD : lati) ? q : null;
    };

    // linee orarie: la punta dell'ombra alla stessa ora, da un solstizio all'altro
    e.ore = [];
    for (let H = 4; H <= 20; H++) {
      const pt = [];
      const lati = sulPavimento(-OBLIQ, H) ? R_NORD : R_LATI; // se arriva al solstizio d'inverno, la linea non va interrotta
      for (let i = 0; i <= 60; i++) { const q = sulPavimento(OBLIQ - i * OBLIQ / 30, H, lati); if (q) pt.push(q); }
      if (pt.length < 2) continue;
      const fine = pt.reduce((a, b) => Math.hypot(...b) > Math.hypot(...a) ? b : a), altro = pt[0] === fine ? pt[1] : pt.at(-2);
      const l = Math.hypot(fine[0] - altro[0], fine[1] - altro[1]) || 1, k = .62 / l;
      e.ore.push({ H, m: striscia(pt, H === 12 ? .1 : .055, .03, mLin.ora), s: scritta(String(H), fine[0] + (fine[0] - altro[0]) * k, fine[1] + (fine[1] - altro[1]) * k, 1) });
    }
    // mezz'ore, solo da ottobre a febbraio: li' le ore sono distanti e c'e' posto
    e.mezze = [];
    for (let H = 4.5; H < 20; H++) {
      const pt = []; for (let i = 0; i <= 20; i++) { const q = sulPavimento(CONFINI[0] + (CONFINI[2] - CONFINI[0]) * i / 20, H); if (q) pt.push(q); }
      if (pt.length > 5) e.mezze.push(striscia(pt, .03, .029, mLin.mezza));
    }
    // linee delle date: il cammino della punta in un giorno, ai sette confini di mese
    const nomi = ['21 dic', '20 gen · 22 nov', '19 feb · 23 ott', '20 mar · 23 set', '20 apr · 23 ago', '21 mag · 23 lug', '21 giu'];
    e.date = CONFINI.map((d, i) => {
      const pt = [], a = oraAlba(lat, d, 0);
      for (let j = 0; j <= 240; j++) { const q = sulPavimento(d, a + (24 - 2 * a) * j / 240); if (q) pt.push(q); }
      const id = i === 0 ? 'inverno' : i === 3 ? 'equinozio' : i === 6 ? 'estate' : null;
      // scritte dove non passano linee: sopra la curva d'inverno, sotto quella d'estate, in testa alla retta d'equinozio
      const q = sulPavimento(d, 12), dentro = !!q;
      const [x, z] = !dentro ? [0, 0] : i === 3 ? [Math.min(...pt.map(p => p[0])) + 1.7, q[1] - .45] : [0, i ? Math.max(q[1], 0) + 1.4 : q[1] - 1.6];
      return { d, m: pt.length > 1 ? striscia(pt, id ? .1 : .045, .034, id ? mLin[id] : mLin.ora) : null,
        s: id && dentro ? scritta(nomi[i], x, z, i === 3 ? .72 : .95, '#' + COL[id].toString(16).padStart(6, '0')) : null };
    });

    // una persona di 1,70 m, per la scala
    e.persona = new T.Group(); G.add(e.persona); e.persona.position.set(3.2, 0, 12.2);
    mesh(new T.CylinderGeometry(.13, .3, 1.42, 14).translate(0, .71, 0), new T.MeshLambertMaterial({ color: 0xa83a2a }), e.persona);
    mesh(new T.SphereGeometry(.14, 16, 12).translate(0, 1.56, 0), new T.MeshLambertMaterial({ color: 0xb98060 }), e.persona);
    mostra(); return e;
  }

  const FINITO = { fosse: 0, montanti: 1, architravi: 1, recinto: 1, pavimento: 1, asta: 1, ore: 1, date: 1, porte: 1, persona: 1 };

  /** Mette in scena uno stato: ogni voce va da 0 (assente) a 1 (finita). Le voci mancanti valgono 0. */
  function mostra(s = FINITO) {
    const v = k => s[k] ?? 0; stato = { asta: v('asta'), architravi: v('architravi') };
    e.pavimento.visible = v('pavimento') > 0; e.pavimento.geometry.setDrawRange(0, Math.round(120 * clamp(v('pavimento'))) * 3);
    e.fosse.forEach((o, i) => { const k = scala(v('fosse'), i, 16); o.visible = k > 0; o.scale.setScalar(k || 1); });
    e.montanti.forEach(({ perno, m }, i) => {
      const k = scala(v('montanti'), i, 16, 4); m.visible = k > 0;
      perno.rotation.x = -(1 - k) * Math.PI / 2; perno.position.y = (1 - k) * SPESS / 2;
    });
    e.architravi.forEach(({ a, c }, i) => {
      const k = v('architravi') >= 1 ? 1 : clamp((v('architravi') * 10 - i) / 3), su = liscia(k / .7), dentro = liscia((k - .7) / .3);
      a.visible = k > 0; a.position.set(0, .25 + su * (ALT - .3) + (dentro > 0 ? .05 * (1 - dentro) : 0), -R - 1.15 * (1 - dentro));
      c.visible = k > 0 && k < 1; c.scale.y = Math.max(.05, .2 + su * (ALT - .3)); c.position.z = -R - 1.15;
      if (k > 0 && k < 1) mat.travi.map.repeat.y = Math.max(1, Math.round(c.scale.y / .7));
    });
    e.recinto.forEach((m, i) => { const k = scala(v('recinto'), i, e.recinto.length, 6); m.visible = k > 0; m.scale.y = k || 1; });
    e.pali.visible = v('pali') > 0; e.pali.position.y = (1 - liscia(v('pali'))) * 2;
    e.asta.visible = v('asta') > 0; e.asta.position.y = (1 - liscia(v('asta'))) * 3;
    e.corda.visible = v('corda') > 0 && v('corda') < 1; e.corda.rotation.y = -v('corda') * Math.PI * 2;
    scopri(e.cerchio, v('cerchio')); scopri(e.indiano, v('indiano')); scopri(e.base, v('base')); scopri(e.meridiana, v('meridiana')); scopri(e.estovest, v('estovest'));
    e.segni.forEach((m, i) => m.visible = v('segni') > i);
    e.mire.forEach(m => { const k = v(m.est ? m.id : m.id + 'O'); m.k.visible = k > 0; scopri(m.filo, k); });
    e.porte.forEach((p, i) => { const k = scala(v('porte'), i, 12); scopri(p.m, k); p.s.visible = k > .9; });
    e.cardinali.forEach((m, i) => m.visible = v('porte') > i / 4);
    e.ore.forEach((o, i) => { const k = v('ore') >= 1 ? 1 : scala(v('ore'), i, e.ore.length, 1.5); scopri(o.m, k); o.s.visible = k > .9; });
    e.mezze.forEach(m => scopri(m, (v('ore') - .9) * 10));
    e.date.forEach((o, i) => { const k = scala(v('date'), i, 7, 1.2); if (o.m) scopri(o.m, k); if (o.s) o.s.visible = k > .9; });
    e.persona.visible = v('persona') > 0;
  }

  /** Accende la porta del giorno. */
  const accendi = n => e?.porte.forEach(p => p.m.material.color.copy(p.n === n ? new T.Color(0xffc21a) : p.base));
  return { costruisci, mostra, accendi, get stato() { return stato; } };
}
