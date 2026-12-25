// Astronomia del tempio: posizione del sole, albe, punta dell'ombra.
// Formule a bassa precisione di Meeus (errore sotto 0,02 gradi): bastano per una meridiana.
// Assi: x = est, y = alto, z = sud. Azimut in gradi da nord verso est.
export const RAD = Math.PI / 180;
export const OBLIQ = 23.44;
const sin = g => Math.sin(g * RAD), cos = g => Math.cos(g * RAD), tan = g => Math.tan(g * RAD);
const mod = (a, b) => ((a % b) + b) % b;

/** Longitudine solare, declinazione (gradi) ed equazione del tempo (minuti) in un istante UTC. */
export function sole(ms) {
  const T = (ms / 864e5 + 2440587.5 - 2451545) / 36525;
  const L0 = mod(280.46646 + 36000.76983 * T, 360);
  const M = 357.52911 + 35999.05029 * T;
  const C = (1.914602 - .004817 * T) * sin(M) + .019993 * sin(2 * M) + .000289 * sin(3 * M);
  const lon = mod(L0 + C - .00569 - .00478 * sin(125.04 - 1934.136 * T), 360);
  const eps = 23.439291 - .0130042 * T + .00256 * cos(125.04 - 1934.136 * T);
  const decl = Math.asin(sin(eps) * sin(lon)) / RAD;
  const ar = Math.atan2(cos(eps) * sin(lon), cos(lon)) / RAD;
  const eot = 4 * (mod(L0 - .0057183 - ar + 180, 360) - 180);
  return { lon, decl, eot };
}

/** Istante UTC del giorno dell'anno e dell'ora solare vera, a una longitudine. */
export function istante(anno, giorno, ora, lonLuogo) {
  const medio = Date.UTC(anno, 0, 1) + (giorno - 1) * 864e5 + (ora - lonLuogo / 15) * 36e5;
  return medio - sole(medio).eot * 6e4;
}

/** Inverso di istante(). */
export function oraSolare(ms, lonLuogo) {
  const t = ms + lonLuogo / 15 * 36e5 + sole(ms).eot * 6e4;
  const anno = new Date(t).getUTCFullYear();
  const g = (t - Date.UTC(anno, 0, 1)) / 864e5;
  return { anno, giorno: Math.floor(g) + 1, ora: (g % 1) * 24 };
}

/** Altezza e azimut geometrici del sole, dati latitudine, declinazione e ora solare vera. */
export function altAz(lat, decl, ora) {
  const H = (ora - 12) * 15;
  const e = -cos(decl) * sin(H);
  const n = cos(lat) * sin(decl) - sin(lat) * cos(decl) * cos(H);
  const u = sin(lat) * sin(decl) + cos(lat) * cos(decl) * cos(H);
  return { alt: Math.asin(u) / RAD, az: mod(Math.atan2(e, n) / RAD, 360), dir: [e, u, -n] };
}

/** Azimut dell'alba su orizzonte piatto. Il tramonto e' simmetrico: 360 - alba. */
export const azAlba = (lat, decl) => Math.acos(Math.max(-1, Math.min(1, sin(decl) / cos(lat)))) / RAD;

/** Ora solare dell'alba. h0 = -0,833 gradi: lembo superiore e rifrazione. */
export function oraAlba(lat, decl, h0 = -.833) {
  const c = (sin(h0) - sin(lat) * sin(decl)) / (cos(lat) * cos(decl));
  return c <= -1 ? 0 : c >= 1 ? 12 : 12 - Math.acos(c) / RAD / 15;
}

/** Punto a terra [x, z] dell'ombra della punta di un'asta alta h; null se il sole e' sotto l'orizzonte. */
export function ombra(lat, decl, ora, h) {
  const { dir: [x, y, z] } = altAz(lat, decl, ora);
  return y > .005 ? [-x / y * h, -z / y * h] : null;
}

/** Altezza dell'asta perche' al solstizio d'inverno l'ombra delle 9 e delle 15 cada a 10,5 m, sul pavimento.
 *  Oltre 2,2 m non serve; sotto 1,2 m le linee d'estate si stringerebbero troppo attorno all'asta. */
export function altezzaAsta(lat) {
  const alt = altAz(lat, -OBLIQ, 9).alt;
  return Math.round(20 * Math.max(1.2, Math.min(2.2, 10.5 * tan(Math.max(0, alt))))) / 20;
}

/** Giorni dell'anno di equinozi e solstizi. */
export function stagioni(anno, lonLuogo) {
  return [0, 90, 180, 270].map((l, i) => {
    let a = Date.UTC(anno, 2 + 3 * i, 15), b = a + 12 * 864e5;
    while (b - a > 1e4) {
      const m = (a + b) / 2;
      if (mod(sole(m).lon - l + 180, 360) - 180 < 0) a = m; else b = m;
    }
    return { ms: a, giorno: oraSolare(a, lonLuogo).giorno };
  });
}

/** I dodici mesi di 1 Enoch 72: porta da cui sorge il sole, giorni, parti di giorno (su 18) a fine mese. */
export const MESI_ENOCH = [[4, 30, 10], [5, 30, 11], [6, 31, 12], [6, 30, 11], [5, 30, 10], [4, 31, 9],
  [3, 30, 8], [2, 30, 7], [1, 31, 6], [1, 30, 7], [2, 30, 8], [3, 31, 9]];

/** Porta e parti del giorno per una longitudine solare. L'anno parte dall'equinozio di primavera. */
export function enoch(lonSole) {
  const m = Math.floor(lonSole / 30) % 12, f = lonSole / 30 - m;
  const prima = MESI_ENOCH[(m + 11) % 12][2], dopo = MESI_ENOCH[m][2];
  return { mese: m + 1, porta: MESI_ENOCH[m][0], parti: prima + (dopo - prima) * f };
}

/** Declinazioni ai confini delle sei porte, da sud (porta 1) a nord (porta 6). */
export const CONFINI = [-90, -60, -30, 0, 30, 60, 90].map(l => Math.asin(sin(OBLIQ) * sin(l)) / RAD);
