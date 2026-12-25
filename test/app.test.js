import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { impronta } from '../strumenti/versione.js';
const leggi = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');

test('sw.js ha la versione dei file attuali (altrimenti: npm run versione)', () => {
  const { scritta, giusta } = impronta(); assert.equal(scritta, giusta);
});
test('ogni file che la pagina carica e\' conservato per l\'uso senza rete', () => {
  const { file } = impronta(), usati = new Set();
  for (const m of leggi('index.html').matchAll(/(?:src|url\(|href)=?["(]?(?:\.\/)?((?:font|lib|icone)\/[\w.-]+|app\.js|manifest\.webmanifest)/g)) usati.add(m[1]);
  for (const f of ['app.js', 'tempio.js', 'cantiere.js']) for (const m of leggi(f).matchAll(/from '\.\/([^']+)'/g)) usati.add(m[1]);
  assert.ok(usati.size > 8); usati.delete('icone/icona-180.png'); // solo per iPhone, all'installazione
  for (const f of usati) assert.ok(file.includes(f), f);
});
