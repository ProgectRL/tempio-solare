// I passi del cantiere. Ogni passo dice cosa si vede (scena), che sole c'e' (cielo) e cosa si fa (testo).
import { RAD, OBLIQ, oraAlba } from './sole.js';
import { MISURE, clamp } from './tempio.js';

const { R, LUCE, ALT } = MISURE;
const n = (v, d = 1) => v.toLocaleString('it-IT', { minimumFractionDigits: d, maximumFractionDigits: d });
const mix = (a, b, t) => a + (b - a) * clamp(t);

/** st = giorni [equinozio primavera, solstizio estate, equinozio autunno, solstizio inverno]. */
export function passi(e, st) {
  const { lat, h, azE } = e, amp = 90 - azE, corda = 2 * R * Math.sin(amp / 2 * RAD);
  const alba = d => oraAlba(lat, d, 0), albaE = alba(OBLIQ), albaI = alba(-OBLIQ);
  // osservazione: due terzi del passo all'alba, poi il tramonto dello stesso giorno
  const osserva = (da, a, oA, oB, id) => ({
    dura: 11,
    cielo: t => t < .62 ? [mix(da, a, t / .55), mix(oA, oB, t / .55) + .22] : [a, mix(24 - oB - 1.6, 24 - oB - .22, (t - .62) / .3)],
    scena: t => ({ [id]: clamp((t - .5) / .1), [id + 'O']: clamp((t - .88) / .1) }),
  });
  const P = [
    { nome: 'Pianta il palo al centro', dura: 5, vista: 'vicino',
      testo: `Scegli un terreno piano, con l'orizzonte libero a est e a ovest. Pianta un palo dritto, controllato col filo a piombo, che sporga ${n(h, 2)} m. Da qui partono tutte le misure.`,
      cielo: () => [st[0], 10], scena: t => ({ pali: t * 1.6 }) },
    { nome: 'Traccia il cerchio con la corda', dura: 7, vista: 'alto',
      testo: `Lega al palo una corda di ${R} m e gira tenendola tesa, segnando il suolo con la calce. La piazza ha un diametro di ${2 * R} m.`,
      cielo: () => [st[0], 10], scena: t => ({ corda: t, cerchio: t }) },
    { nome: 'Trova il nord con le ombre', dura: 12, vista: 'nord',
      testo: `Traccia un secondo cerchio di ${n(e.rInd)} m. Segna dove la punta dell'ombra lo tocca al mattino e dove lo tocca di nuovo al pomeriggio. La retta dal palo al punto medio dei due segni indica il nord; dalla parte opposta c'è il sud, dove il sole sta a mezzogiorno.`,
      cielo: t => [st[0], mix(8.2, 15.4, (t - .1) / .6)],
      scena: t => { const o = mix(8.2, 15.4, (t - .1) / .6); return { indiano: t / .1, segni: o >= 15 ? 2 : o >= 9 ? 1 : 0, base: (t - .7) / .1, meridiana: (t - .8) / .18 }; } },
    { nome: 'Fissa est e ovest con l\'equinozio', vista: 'mira', vista2: 'miraO',
      testo: 'Traccia la perpendicolare alla linea nord-sud. Nel giorno di equinozio il sole sorge in fondo a questa linea, a est, e tramonta all\'altro capo, a ovest. Pianta un picchetto in ciascun punto.',
      ...osserva(st[0], st[0], 6, 6, 'equinozio'), prima: { estovest: 1 } },
    { nome: 'Segna l\'alba del solstizio d\'estate', vista: 'mira', vista2: 'miraO',
      testo: `Ogni mattina l'alba si sposta verso nord, finché intorno al 21 giugno si ferma. Quel punto è a ${n(amp)}° dall'est: sul cerchio, ${n(corda, 2)} m in linea retta dal picchetto dell'equinozio. Il tramonto è simmetrico a ovest.`,
      ...osserva(st[0], st[1], 6, albaE, 'estate') },
    { nome: 'Segna l\'alba del solstizio d\'inverno', vista: 'mira', vista2: 'miraO',
      testo: `Poi l'alba torna indietro, ripassa dall'est e si ferma intorno al 21 dicembre, ${n(amp)}° verso sud. Anche qui il picchetto va a ${n(corda, 2)} m da quello dell'equinozio.`,
      ...osserva(st[1], st[3], albaE, albaI, 'inverno') },
    { nome: 'Scava le fosse', dura: 6, vista: 'alto',
      testo: `Due fosse per ogni finestra, a cavallo del picchetto: sei finestre per albe e tramonti, più la porta sud e la porta nord. Fra i montanti resta una luce di ${n(LUCE)} m, così il raggio passa anche nei giorni vicini.`,
      cielo: t => [st[0] + 30, mix(9, 10.5, t)], scena: t => ({ fosse: t * 1.1 }) },
    { nome: 'Alza i montanti', dura: 12, vista: 'cantiere',
      testo: `Sedici pietre che sporgono ${ALT} m dal suolo. Ognuna arriva sdraiata con il piede sulla fossa, poi si raddrizza con leve e funi e si blocca con pietrisco.`,
      cielo: t => [st[0] + 60, mix(9, 12, t)], scena: t => ({ montanti: t * 1.05 }) },
    { nome: 'Posa gli architravi', dura: 12, vista: 'cantiere',
      testo: 'L\'architrave sale su una catasta di travi, aggiunte uno strato alla volta. Arrivato in cima, scivola di lato sui due montanti e chiude la finestra.',
      cielo: t => [st[0] + 80, mix(12, 15, t)], scena: t => ({ architravi: t * 1.05 }) },
    { nome: 'Chiudi la cerchia e lastrica', dura: 9, vista: 'alto',
      testo: 'Pietre basse, circa un metro, completano il cerchio senza coprire il sole. Poi si posa il pavimento, in piano: se pende, le ore risultano sbagliate.',
      cielo: t => [st[1], mix(9, 11, t)], scena: t => ({ recinto: t / .5, pavimento: (t - .4) / .55 }) },
    { nome: 'Metti l\'asta definitiva', dura: 6, vista: 'vicino',
      testo: `Al posto del palo va un'asta di bronzo con una piccola sfera a ${n(h, 2)} m da terra. È la sua ombra a segnare ora e data. L'asta è bassa apposta: più alta, l'ombra d'inverno uscirebbe dalla piazza per molte ore.`,
      cielo: () => [st[1], 10], scena: t => ({ asta: t * 1.5, pali: 0, persona: 1 }) },
    { nome: 'Traccia le linee delle ore', dura: 12, vista: 'alto',
      testo: 'A ogni ora segna il punto d\'ombra della sfera, in un giorno d\'estate e in uno d\'inverno. I punti della stessa ora stanno su una retta: uniscili e scrivi il numero. Le 12 cadono sulla linea nord-sud. Fra ottobre e febbraio le ore sono distanti: aggiungi le mezz\'ore, con linee più sottili.',
      cielo: t => { const p = e.ore, a = p[0]?.H ?? 6, b = p.at(-1)?.H ?? 18; return [st[1], mix(Math.max(a, albaE + .2), Math.min(b, 23.8 - albaE), t)]; }, scena: t => ({ ore: t * 1.05 }) },
    { nome: 'Traccia le linee delle date', dura: 12, vista: 'alto',
      testo: 'A mezzogiorno l\'ombra è lunga d\'inverno e corta d\'estate. Seguendola per un giorno intero si ottiene la linea di quella data: blu il solstizio d\'inverno, ocra gli equinozi (l\'unica dritta), rossa il solstizio d\'estate.',
      cielo: t => [mix(st[3] - 365, st[1], t), 12], scena: t => ({ date: t * 1.05 }) },
    { nome: 'Segna le sei porte e inaugura', dura: 12, vista: 'panorama',
      testo: 'Nel lastricato, a est e a ovest, sei settori numerati riprendono le sei porte del Libro di Enoch: 1 la più a sud, 6 la più a nord. Il tempio è pronto: l\'ombra della sfera ora segna insieme ora e periodo dell\'anno.',
      cielo: t => [st[1], mix(albaE + .3, 18, t)], scena: t => ({ porte: t * 3 }) },
  ];
  // stato accumulato: ogni passo parte da cio' che i precedenti hanno finito
  const spariti = { corda: 0, base: 0, indiano: 0, segni: 0 };
  let acc = {};
  return P.map((p, i) => {
    if (i === 3) acc = { ...acc, ...spariti };
    if (i === 6) acc = { ...acc, equinozioO: 1 };
    const base = { ...acc, ...p.prima };
    acc = { ...base, ...p.scena(1) };
    if (i === 6) acc.montanti = 0;
    if (i === 7) acc = { ...acc, fosse: 0, ...Object.fromEntries(['equinozio', 'estate', 'inverno'].flatMap(k => [[k, 0], [k + 'O', 0]])) };
    if (i === 9) acc = { ...acc, cerchio: 0, meridiana: 0, estovest: 0 };
    return { ...p, scena: t => ({ ...base, ...p.scena(t) }) };
  });
}
