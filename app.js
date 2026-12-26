import * as T from 'three';
import { OrbitControls } from './lib/OrbitControls.js';
import { RAD, OBLIQ, sole, istante, oraSolare, altAz, oraAlba, stagioni, enoch } from './sole.js';
import { creaTempio, clamp, R } from './tempio.js';
import { passi } from './cantiere.js';

const $ = id => document.getElementById(id);
const LUOGHI = [
  { nome: 'Val Chero (Piacenza)', lat: 44.79, lon: 9.72, tz: 'Europe/Rome' },
  { nome: 'Roma', lat: 41.9, lon: 12.5, tz: 'Europe/Rome' },
  { nome: 'Gerusalemme', lat: 31.78, lon: 35.23, tz: 'Asia/Jerusalem' },
  { nome: 'Stonehenge', lat: 51.18, lon: -1.83, tz: 'Europe/London' },
  { nome: 'Altra latitudine', lat: 45, lon: 15, tz: null },
  { nome: 'La mia posizione', qui: true },
];
const QUI = LUOGHI.length - 1; // in fondo all'elenco, cosi' gli indici gia' salvati restano validi; nel menu sta in cima
const ANNO = new Date().getFullYear(), GIORNI = new Date(ANNO, 1, 29).getMonth() === 1 ? 366 : 365;
const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
const S = { modo: 'tempio', giorno: 172, ora: 8.5, luogo: QUI, lat: 45, passo: 0, t: 0, va: false, gioca: null, adesso: false };
try { Object.assign(S, JSON.parse(localStorage.getItem('tempio') || '{}')); } catch { /* memoria non disponibile */ }
const vecchio = window.claude?.hot?.data; if (vecchio && 'giorno' in vecchio) Object.assign(S, vecchio);
S.gioca = null; S.va = false; S.t = 0; 
// si apre sempre sulla posizione del telefono; l'ultimo luogo scelto serve solo se la posizione manca
let riserva = LUOGHI[S.luogo] && S.luogo !== QUI ? S.luogo : 0, pos = null, avviso = '', cerca = 0;
if (!(vecchio && 'giorno' in vecchio)) S.luogo = QUI;
try { const p = JSON.parse(localStorage.getItem('tempio-pos')); if (valida(p)) pos = p; } catch { /* idem */ }
function valida(p) { return !!p && Number.isFinite(p.lat) && Number.isFinite(p.lon) && p.lat >= 0 && p.lat <= 60; }
window.claude?.hot?.snapshot?.(() => ({ ...S }));
const salva = () => { try { localStorage.setItem('tempio', JSON.stringify({ luogo: S.luogo === QUI ? riserva : S.luogo, lat: S.lat })); } catch { /* idem */ } };

// ---------- scena ----------
const vista = $('vista'), scena = new T.Scene(), cam = new T.PerspectiveCamera(48, 1, .1, 1200);
const ren = new T.WebGLRenderer({ antialias: true });
ren.setPixelRatio(Math.min(devicePixelRatio, 2)); ren.shadowMap.enabled = true; ren.shadowMap.type = T.PCFSoftShadowMap;
vista.prepend(ren.domElement); ren.domElement.setAttribute('aria-label', 'Modello 3D del tempio: trascina per girare, pizzica per avvicinarti'); ren.domElement.setAttribute('role', 'img');
const orb = new OrbitControls(cam, ren.domElement);
orb.enableDamping = !calmo; orb.maxPolarAngle = Math.PI * .53; orb.minDistance = .5; orb.maxDistance = 90;
let sporco = true, volo = null;
orb.addEventListener('change', () => sporco = true); orb.addEventListener('start', () => volo = null);

const luce = new T.DirectionalLight(0xffffff, 3); luce.castShadow = true; luce.shadow.mapSize.set(2048, 2048);
Object.assign(luce.shadow.camera, { left: -19, right: 19, top: 19, bottom: -19, near: 1, far: 130 }); luce.shadow.bias = -.0006; luce.shadow.normalBias = .02;
const ambiente = new T.HemisphereLight(0xcfe2ff, 0x8a7a5c, 1.2);
scena.add(luce, luce.target, ambiente); scena.fog = new T.Fog(0xffffff, 60, 400);

// cielo: colori in sRGB scritti direttamente, perche' lo shader non passa dalla conversione di three
const grezzo = h => new T.Color().setHex(h, T.LinearSRGBColorSpace);
const uC = { sole: { value: new T.Vector3() }, alto: { value: grezzo(0) }, basso: { value: grezzo(0) }, caldo: { value: 0 } };
const cielo = new T.Mesh(new T.SphereGeometry(900, 48, 32), new T.ShaderMaterial({
  side: T.BackSide, depthWrite: false, fog: false, uniforms: uC,
  vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `varying vec3 d;uniform vec3 sole,alto,basso;uniform float caldo;void main(){vec3 n=normalize(d);
    vec3 c=mix(basso,alto,pow(clamp(n.y,0.,1.),.55));float a=max(dot(n,sole),0.);
    c+=vec3(1.,.55,.2)*caldo*pow(a,6.)*(1.-clamp(n.y*2.,0.,1.))*.7;
    c+=vec3(1.,.85,.6)*pow(a,90.)*.35;c=mix(c,vec3(1.,.97,.86),smoothstep(.99965,.9998,a));gl_FragColor=vec4(c,1.);}`,
})); scena.add(cielo);
const stelle = new T.Points(new T.BufferGeometry(), new T.PointsMaterial({ color: 0xffffff, size: 1.7, sizeAttenuation: false, transparent: true, fog: false, depthWrite: false }));
{ const p = []; let k = 0; while (p.length < 2100) { k++; const y = (k * .618034) % 1, a = k * 2.39996 + Math.sin(k * 12.9) * 3, r = Math.sqrt(1 - y * y); p.push(Math.cos(a) * r * 800, y * 800, Math.sin(a) * r * 800); }
  stelle.geometry.setAttribute('position', new T.Float32BufferAttribute(p, 3)); scena.add(stelle); }

// didattica: arco del sole attorno al tempio, raggio che passa dalla sfera, anello sulla punta dell'ombra
const D = 21, aiuti = new T.Group(); scena.add(aiuti);
const mArco = new T.LineBasicMaterial({ color: 0xffd23f, fog: false }), arcoSole = new T.Line(new T.BufferGeometry(), mArco);
const palla = new T.Mesh(new T.SphereGeometry(.55, 24, 16), new T.MeshBasicMaterial({ color: 0xffdf6b, fog: false }));
const raggio = new T.Mesh(new T.CylinderGeometry(.022, .022, 1, 6).translate(0, .5, 0).rotateX(Math.PI / 2), new T.MeshBasicMaterial({ color: 0xffd23f, transparent: true, opacity: .8 }));
const anello = new T.Mesh(new T.RingGeometry(.2, .32, 32).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0xffd23f }));
const fascio = new T.Mesh(new T.PlaneGeometry(1.2, 1).rotateX(-Math.PI / 2).translate(0, 0, -.5), new T.MeshBasicMaterial({ color: 0xffc861, transparent: true, opacity: .3, depthWrite: false, blending: T.AdditiveBlending }));
aiuti.add(arcoSole, palla, raggio, anello, fascio);

const tempio = creaTempio(scena);
let st, P, dati, sigla = '';
const luogo = () => { const l = LUOGHI[S.luogo]; if (l.qui) return pos ? { ...pos, tz: Intl.DateTimeFormat().resolvedOptions().timeZone } : LUOGHI[riserva].tz ? LUOGHI[riserva] : LUOGHI[0]; return l.tz ? l : { ...l, lat: S.lat }; };

function costruisci() {
  const l = luogo(); st = stagioni(ANNO, l.lon); dati = tempio.costruisci(l.lat); P = passi(dati, st.map(s => s.giorno)); sigla = ''; segui(); sporco = true;
}

const mescola = (a, b, t) => grezzo(a).lerp(grezzo(b), clamp(t));
function disegnaCielo(giorno, ora) {
  const l = luogo(), ms = istante(ANNO, giorno, ora, l.lon), s = sole(ms), p = altAz(l.lat, s.decl, ora), v = new T.Vector3(...p.dir), a = p.alt;
  // con il sole raso le ombre sono lunghissime: la luce resta almeno a 0,3 gradi
  const vl = v.clone(); vl.y = Math.max(vl.y, .005); vl.normalize();
  luce.position.copy(vl).multiplyScalar(60);
  const forza = clamp((a + .9) / 9); luce.intensity = a > -.9 ? .5 + 2.6 * Math.sqrt(forza) : 0;
  luce.color.setHex(0xff9a4a).lerp(new T.Color(0xfff6e4), clamp(a / 22));
  const g = clamp((a + 10) / 13); ambiente.intensity = .55 + 1 * g; ambiente.color.setHex(0x7189c9).lerp(new T.Color(0xd8e8ff), g);
  const notte = clamp(-a / 12);
  uC.sole.value.copy(v); uC.alto.value = a > 0 ? mescola(0x47639b, 0x2f7cc4, a / 18) : mescola(0x47639b, 0x0a1433, notte);
  uC.basso.value = a > 0 ? mescola(0xf0b98a, 0xcfe3f0, a / 16) : mescola(0xf0b98a, 0x1d2c55, notte);
  uC.caldo.value = clamp(1 - Math.abs(a) / 12);
  const b = uC.basso.value; scena.fog.color.setRGB(b.r, b.g, b.b, T.SRGBColorSpace);
  stelle.material.opacity = clamp(-a / 10); stelle.visible = a < 0;

  // arco del giorno
  const h = dati.h, a0 = oraAlba(l.lat, s.decl, 0), pt = [];
  for (let i = 0; i <= 90; i++) { const d = altAz(l.lat, s.decl, a0 + (24 - 2 * a0) * i / 90).dir; pt.push(new T.Vector3(d[0] * D, d[1] * D + h, d[2] * D)); }
  arcoSole.geometry.dispose(); arcoSole.geometry = new T.BufferGeometry().setFromPoints(pt);
  const su = a > 0; palla.visible = su; palla.position.set(v.x * D, v.y * D + h, v.z * D);
  const cima = new T.Vector3(0, h, 0), q = su ? new T.Vector3(-v.x / v.y * h, .06, -v.z / v.y * h) : null, r = q && Math.hypot(q.x, q.z);
  const segna = su && tempio.stato.asta > 0; anello.visible = segna && r < R + 1.4;
  raggio.visible = segna;
  if (q) { anello.position.copy(q); const fine = r > 30 ? q.clone().sub(cima).multiplyScalar(30 / r).add(cima) : q; raggio.position.copy(palla.position); raggio.lookAt(fine); raggio.scale.z = palla.position.distanceTo(fine); }
  // fascio di luce quando il sole basso e' dentro una finestra gia' costruita
  const f = a > -.9 && a < 9 && tempio.stato.architravi >= 1 && dati.finestre.slice(0, 6).find(f => Math.abs(f.az - p.az) < 2.2);
  fascio.visible = !!f;
  if (f) { fascio.position.copy(new T.Vector3(-v.x, 0, -v.z).setLength(6)).setY(.07); fascio.rotation.y = -p.az * RAD; fascio.scale.set(1, 1, R + 6); fascio.material.opacity = 1.1 * clamp((9 - a) / 6); }
  if (S.modo === 'tempio') tempio.accendi(enoch(s.lon).porta); else tempio.accendi(0);
  return { ms, s, p, a0, finestra: f, ombra: r };
}

// ---------- punti di vista ----------
const VISTE = {
  panorama: { nome: 'Panorama', da: [8, 16, 25], a: [0, 0, .5] },
  alto: { nome: 'Dall\'alto', da: [0, 40, 6], a: [0, 0, -.5] },
  est: { nome: 'Alba', da: [-6.5, 2.7, 0], a: [R, 1.7, 0], fermo: 1 },
  ovest: { nome: 'Tramonto', da: [6.5, 2.7, 0], a: [-R, 1.7, 0], fermo: 1 },
  vicino: { da: [3.5, 4, 8], a: [0, .9, 0] },
  nord: { da: [2, 13, 12], a: [0, 0, -2] },
  cantiere: { da: [27, 15, 21], a: [2, 0, 0] },
  mira: { da: [-19, 8, 0], a: [3, 3, 0] }, miraO: { da: [19, 8, 0], a: [-3, 3, 0] },
};
$('camere').innerHTML = Object.entries(VISTE).filter(([, v]) => v.nome).map(([k, v]) => `<button data-v="${k}">${v.nome}</button>`).join('');
$('camere').onclick = e => { const v = e.target.dataset.v; if (v) vai(v); };
function vai(k, subito = calmo) {
  const v = VISTE[k], a = new T.Vector3(...v.a), da = new T.Vector3(...v.da);
  if (!v.fermo) da.sub(a).multiplyScalar(Math.max(1, 1.18 / cam.aspect)).add(a); // sugli schermi stretti ci si allontana
  volo = { da0: cam.position.clone(), a0: orb.target.clone(), da, a, t: subito ? 1 : 0 }; sporco = true;
}

// ---------- pannello ----------
const EVENTI = ['Equinozio di primavera', 'Solstizio d\'estate', 'Equinozio d\'autunno', 'Solstizio d\'inverno'];
$('eventi').innerHTML = EVENTI.map((n, i) => `<button data-i="${i}">${n}</button>`).join('');
$('luogo').innerHTML = [QUI, ...LUOGHI.keys()].slice(0, -1).map(i => `<option value="${i}">${LUOGHI[i].nome}</option>`).join('');
$('c-giorno').max = GIORNI;
const hm = o => { const m = Math.round(o * 60) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };
const durata = o => { const m = Math.round(o * 60); return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} min`; };
const num = v => v.toLocaleString('it-IT', { maximumFractionDigits: 1 });

function scriviTempio(c) {
  const l = luogo();
  $('ora').textContent = hm(S.ora);
  $('data').textContent = new Date(Date.UTC(ANNO, 0, S.giorno)).toLocaleDateString('it-IT', { day: 'numeric', month: 'long', timeZone: 'UTC' }) + ', ora solare';
  const orologio = l.tz ? `Orologio ${new Date(c.ms).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit', timeZone: l.tz })}. ` : '';
  const alba = oraAlba(l.lat, c.s.decl), nomi = { estate: 'del solstizio d\'estate', equinozio: 'dell\'equinozio', inverno: 'del solstizio d\'inverno' };
  $('dettagli').textContent = orologio + (c.finestra ? `Il sole entra dalla finestra ${nomi[c.finestra.id]}.`
    : c.p.alt > 0 && c.ombra > R + 1.4 ? `Sole basso: l'ombra è lunga ${Math.round(c.ombra)} m ed esce dalla piazza.`
    : c.p.alt > -.833 ? `Sole a ${num(Math.max(0, c.p.alt))}° di altezza.` : `Notte: alba alle ${hm(alba)}, tramonto alle ${hm(24 - alba)}.`);
  const n = enoch(c.s.lon);
  $('enoch').innerHTML = `Enoch: il sole sorge dalla <b>porta ${n.porta}</b>, con circa ${num(n.parti)} parti di giorno su 18 (${durata(n.parti / 18 * 24)}). Qui il giorno dura ${durata(24 - 2 * alba)}.`;
  $('c-ora').value = S.ora; $('c-giorno').value = S.giorno; $('c-lat').value = S.lat; $('luogo').value = S.luogo;
  $('r-lat').hidden = S.luogo === QUI || !!LUOGHI[S.luogo].tz; $('nota').textContent = avviso; $('nota').hidden = !avviso; $('v-lat').textContent = num(S.lat) + '° N';
  $('adesso').setAttribute('aria-pressed', S.adesso);
  for (const k of ['ora', 'giorno']) { const b = $('g-' + k), on = S.gioca === k; b.classList.toggle('si', on); b.textContent = on ? 'Ferma' : k === 'ora' ? 'Scorri il giorno' : 'Scorri l\'anno'; }
}
$('c-ora').oninput = e => { S.ora = +e.target.value; S.gioca = null; S.adesso = false; sporco = true; };
$('c-giorno').oninput = e => { S.giorno = +e.target.value; S.gioca = null; S.adesso = false; sporco = true; };
$('c-lat').oninput = e => { S.lat = +e.target.value; costruisci(); salva(); };
$('luogo').onchange = e => { S.luogo = +e.target.value; avviso = ''; cerca++; if (S.luogo === QUI) trova(); else { riserva = S.luogo; costruisci(); salva(); } };

/** Chiede la posizione al telefono. Nel frattempo, e se non arriva, vale l'ultima nota o il luogo di riserva. */
function trova() {
  const giro = ++cerca, coord = p => `${num(p.lat)}° N, ${num(Math.abs(p.lon))}° ${p.lon < 0 ? 'O' : 'E'}`;
  const ripiega = perche => { S.luogo = LUOGHI[riserva].tz ? riserva : 0; avviso = `${perche} Uso ${LUOGHI[S.luogo].nome}.`; costruisci(); };
  avviso = pos ? `Ultima posizione nota: ${coord(pos)}. La sto aggiornando…` : 'Sto cercando la tua posizione…'; costruisci();
  if (!navigator.geolocation) return ripiega('Questo browser non dà la posizione.');
  navigator.geolocation.getCurrentPosition(({ coords: c }) => {
    if (giro !== cerca) return; // nel frattempo e' stato scelto un altro luogo
    // due decimali, circa un chilometro: per le ombre bastano
    const p = { lat: Math.round(c.latitude * 100) / 100, lon: Math.round(c.longitude * 100) / 100 };
    if (!valida(p)) return ripiega('Il tempio funziona fra l\'equatore e 60° nord, e tu sei fuori.');
    const uguale = pos && pos.lat === p.lat && pos.lon === p.lon; pos = p; avviso = `Sei a ${coord(p)}. La posizione resta sul telefono.`;
    try { localStorage.setItem('tempio-pos', JSON.stringify(p)); } catch { /* idem */ }
    if (uguale) sporco = true; else costruisci();
  }, e => {
    if (giro !== cerca) return;
    if (e.code === 1) { pos = null; try { localStorage.removeItem('tempio-pos'); } catch { /* idem */ } return ripiega('Posizione non permessa: puoi attivarla dalle impostazioni del sito nel browser.'); }
    if (pos) { avviso = `Ultima posizione nota: ${coord(pos)}.`; sporco = true; } else ripiega('Posizione non trovata.');
  }, { timeout: 15000, maximumAge: 6e5 });
}
$('g-ora').onclick = e => { e.preventDefault(); S.adesso = false; S.gioca = S.gioca === 'ora' ? null : 'ora'; sporco = true; };
$('g-giorno').onclick = e => { e.preventDefault(); S.adesso = false; S.gioca = S.gioca === 'giorno' ? null : 'giorno'; sporco = true; };
$('eventi').onclick = e => {
  const i = e.target.dataset.i; if (i === undefined) return;
  S.giorno = st[i].giorno; S.gioca = null; S.adesso = false; const l = luogo(), d = sole(st[i].ms).decl;
  S.ora = oraAlba(l.lat, d, 0) + .15; // qualche minuto dopo l'alba: il disco e' appena sopra l'orizzonte
  const f = [90, dati.azE, 90, dati.azI][i], s = Math.sin(f * RAD), c = -Math.cos(f * RAD);
  VISTE.finestra = { da: [-s * 6.5 - c * .4, 2.7, -c * 6.5 + s * .4], a: [s * R, 1.7, c * R], fermo: 1 }; vai('finestra');
};
// «Adesso» resta acceso, e segue l'orologio, finche' non si cambia data o ora
function segui() { if (!S.adesso) return; const q = oraSolare(Date.now(), luogo().lon); S.giorno = Math.min(q.giorno, GIORNI); S.ora = q.ora; sporco = true; }
$('adesso').onclick = () => { S.adesso = true; S.gioca = null; segui(); };
setInterval(segui, 15000); document.addEventListener('visibilitychange', segui);
$('info').onclick = () => $('guida').showModal();

function passo(i, va = !calmo) {
  S.passo = clamp(i, 0, P.length - 1); S.t = va ? 0 : 1; S.va = va; vai(P[S.passo].vista); sigla = ''; sporco = true;
}
function scriviPasso() {
  const p = P[S.passo], k = S.passo + '|' + S.va + '|' + (S.t >= 1); if (k === sigla) return; sigla = k;
  $('passi').innerHTML = P.map((q, i) => `<button data-i="${i}" class="${i < S.passo ? 'fatto' : ''}" ${i === S.passo ? 'aria-current="step"' : ''} aria-label="Passo ${i + 1}: ${q.nome}"></button>`).join('');
  $('titolo').textContent = `${S.passo + 1} di ${P.length}. ${p.nome}`; $('testo').textContent = p.testo;
  const ultimo = S.passo === P.length - 1;
  $('indietro').disabled = !S.passo; $('va').textContent = S.va ? 'Pausa' : S.t >= 1 ? 'Rivedi' : 'Riprendi';
  $('avanti').textContent = ultimo ? 'Al tempio' : 'Avanti'; $('avanti').classList.toggle('si', S.t >= 1);
}
$('passi').onclick = e => { const i = e.target.dataset.i; if (i !== undefined) passo(+i); };
$('indietro').onclick = () => passo(S.passo - 1);
$('avanti').onclick = () => S.passo < P.length - 1 ? passo(S.passo + 1) : modo('tempio');
$('va').onclick = () => { if (S.t >= 1) return passo(S.passo, true); S.va = !S.va; sporco = true; };

function modo(m) {
  S.modo = m; S.gioca = null; S.va = false;
  for (const k of ['tempio', 'cantiere']) { $('tab-' + k).setAttribute('aria-selected', k === m); $('p-' + k).hidden = k !== m; }
  $('camere').hidden = m !== 'tempio';
  if (m === 'cantiere') passo(S.passo >= P.length - 1 ? 0 : S.passo); else { tempio.mostra(); vai('panorama'); }
  sporco = true;
}
$('tab-tempio').onclick = () => modo('tempio'); $('tab-cantiere').onclick = () => modo('cantiere');
document.querySelector('[role=tablist]').onkeydown = e => { if (/^Arrow(Left|Right)$/.test(e.key)) { const m = S.modo === 'tempio' ? 'cantiere' : 'tempio'; modo(m); $('tab-' + m).focus(); } };

// ---------- installazione e uso senza rete ----------
const mostraInvito = () => { $('installa').hidden = !window.invito; };
addEventListener('invito', mostraInvito); mostraInvito();
addEventListener('appinstalled', () => { window.invito = null; mostraInvito(); });
$('installa').onclick = async () => { const i = window.invito; if (!i) return; window.invito = null; mostraInvito(); await i.prompt(); }; // un invito vale una volta sola
if (matchMedia('(display-mode: standalone)').matches) $('come-installare').hidden = true;
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

// ---------- ciclo: si ridisegna solo quando serve ----------
let prima = 0;
function avanza(dt) {
  if (S.gioca === 'ora') { const l = luogo(), a = oraAlba(l.lat, sole(istante(ANNO, S.giorno, S.ora, l.lon)).decl); S.ora = (S.ora + dt * (S.ora > a - .5 && S.ora < 24.5 - a ? .7 : 4)) % 24; sporco = true; }
  if (S.gioca === 'giorno') { S.giorno += dt * 18; if (S.giorno >= GIORNI + 1) S.giorno -= GIORNI; sporco = true; }
  if (S.modo === 'cantiere' && S.va) {
    const p = P[S.passo], t0 = S.t; S.t = Math.min(1, S.t + dt / p.dura); if (p.vista2 && t0 < .62 && S.t >= .62) vai(p.vista2);
    if (S.t >= 1) S.va = false; sporco = true; }
  if (volo) {
    volo.t = Math.min(1, volo.t + dt / 1.4); const k = 1 - (1 - volo.t) ** 3;
    cam.position.lerpVectors(volo.da0, volo.da, k); orb.target.lerpVectors(volo.a0, volo.a, k); if (volo.t >= 1) volo = null; sporco = true;
  }
  orb.update();
}
function disegna() {
  if (S.modo === 'cantiere') { const p = P[S.passo]; tempio.mostra(p.scena(S.t)); disegnaCielo(...p.cielo(S.t)); scriviPasso(); }
  else { tempio.mostra(); S.giorno = Math.max(1, S.giorno); const g = Math.floor(S.giorno), v = S.giorno; S.giorno = g; scriviTempio(disegnaCielo(g, S.ora)); S.giorno = v; }
  cielo.position.copy(cam.position); stelle.position.copy(cam.position);
  ren.render(scena, cam);
}
function giro(t) {
  const dt = Math.min(.1, (t - prima) / 1000); prima = t; avanza(dt);
  if (sporco) { sporco = false; disegna(); }
  requestAnimationFrame(giro);
}
new ResizeObserver(() => {
  const w = vista.clientWidth, h = vista.clientHeight; if (!w || !h) return;
  cam.aspect = w / h; cam.updateProjectionMatrix(); ren.setSize(w, h, false);
  if (dati) disegna(); // subito: ridimensionare svuota la tela e si vedrebbe un lampo
}).observe(vista);
cam.aspect = vista.clientWidth / vista.clientHeight || 1;

// le scritte sul pavimento usano lo stesso carattere del titolo: si aspetta al massimo un secondo e mezzo
await Promise.race([document.fonts.load('600 60px Marcellus'), new Promise(r => setTimeout(r, 1500))]).catch(() => {});
if (S.luogo === QUI) trova(); else costruisci();
vai('panorama', true); if (S.modo === 'cantiere') modo('cantiere'); $('attesa').remove();
window.tempioProva = { S, passo, modo, vai, avanza, disegna, get P() { return P; } };
if (!window.PROVA) requestAnimationFrame(t => { prima = t; giro(t); });
