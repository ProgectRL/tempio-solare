# Tempio solare in 3D

Una piazza circolare di pietra con finestre rivolte alle albe e ai tramonti di equinozi e solstizi, e al centro un'asta che fa da meridiana. Si apre nel browser, su telefono e computer.

**Apri l'app:** https://progectrl.github.io/tempio-solare/

**Installarla:** su Android, in Chrome, tocca «Installa l'app» oppure menu e poi «Aggiungi a schermata Home»; su iPhone, in Safari, Condividi e poi «Aggiungi alla schermata Home». Dopo la prima apertura funziona anche senza rete.

- **Il tempio:** scegli data, ora e luogo; il sole si sposta e l'ombra segna ora solare e periodo dell'anno.
- **La mia posizione:** è il luogo predefinito. Il browser chiede il permesso; la posizione, arrotondata a circa 1 km, resta sul dispositivo. Senza permesso si usa la Val Chero o l'ultimo luogo scelto.
- **Costruiscilo:** 14 passi animati, dal primo palo alle linee sul pavimento, con le misure calcolate per il luogo scelto.

## Avvio

Serve un piccolo server locale, perché i browser non caricano i moduli da `file://`:

    python3 -m http.server 8000

poi apri `http://localhost:8000`. Non c'è compilazione. I test sul calcolo del sole: `npm test` (Node 20 o successivo).

Dopo ogni modifica lancia `npm run versione`: aggiorna l'impronta in `sw.js`, da cui i telefoni capiscono che c'è una versione nuova.

## File

| File | Contenuto |
|---|---|
| `sole.js` | posizione del sole, albe, ombra della punta, porte di Enoch |
| `tempio.js` | pietre, pavimento e linee della meridiana, calcolati dalla latitudine |
| `cantiere.js` | i 14 passi della costruzione |
| `app.js` | cielo, luce, punti di vista, comandi |
| `sw.js`, `manifest.webmanifest`, `icone/` | installazione e uso senza rete |
| `strumenti/versione.js` | impronta dei file per `sw.js` |
| `test/` | test del calcolo del sole e dell'app installabile |

## Come è orientato

All'equinozio il sole sorge a est e tramonta a ovest; a mezzogiorno sta a sud (sempre, a nord del tropico del Cancro). Le finestre dei solstizi dipendono dalla latitudine: in Val Chero (44,79° N) sono a circa 34° dall'est e dall'ovest.

Limiti: l'orizzonte è piatto; le finestre usano l'alba geometrica (centro del sole, senza rifrazione), mentre gli orari di alba e tramonto includono la rifrazione. Latitudini da 0° a 60° nord.

## Il Libro di Enoch

Dal capitolo 72 di 1 Enoch vengono le sei porte dell'alba e le sei del tramonto, i mesi dell'anno di 364 giorni e la divisione di giorno e notte in 18 parti. Il testo indica le parti a fine mese; i valori intermedi sono interpolati. Il testo non contiene istruzioni per costruire una piazza o una meridiana: pianta, misure e passi sono un progetto originale.

Fonte: [1 Enoch 72](https://sacred-texts.com/bib/boe/boe075.htm), traduzione di R. H. Charles.

## Licenze

[Three.js](https://threejs.org/) è incluso in `lib/` con licenza MIT. I caratteri Marcellus e Figtree sono in `font/` con licenza SIL OFL 1.1.
