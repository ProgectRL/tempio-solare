import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../sole.js';
const vicino = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m || ''} ${a} atteso ${b} ±${e}`);

test('equinozi e solstizi 2026 (istanti pubblicati, UTC)', () => {
  const attesi = ['2026-03-20T14:46Z', '2026-06-21T08:24Z', '2026-09-23T00:05Z', '2026-12-21T20:50Z'];
  S.stagioni(2026, 0).forEach((s, i) => vicino(s.ms, Date.parse(attesi[i]), 20 * 6e4, attesi[i]));
});
test('equazione del tempo ai massimi', () => {
  vicino(S.sole(Date.UTC(2026, 1, 11, 12)).eot, -14.2, .2);
  vicino(S.sole(Date.UTC(2026, 10, 3, 12)).eot, 16.4, .2);
});
test('agli equinozi il sole sorge a est e a mezzogiorno sta a sud, a ogni latitudine', () => {
  for (const lat of [10, 31.8, 44.8, 60]) {
    vicino(S.azAlba(lat, 0), 90, 1e-9);
    const m = S.altAz(lat, 0, 12);
    vicino(m.az, 180, 1e-6); vicino(m.alt, 90 - lat, 1e-6);
  }
});
test('le finestre sono sulla direzione vera del sole sull\'orizzonte', () => {
  for (const d of [-S.OBLIQ, 0, S.OBLIQ]) {
    const p = S.altAz(44.8, d, S.oraAlba(44.8, d, 0));
    vicino(p.alt, 0, 1e-6); vicino(p.az, S.azAlba(44.8, d), 1e-6);
  }
});
test('a mezzogiorno l\'ombra cade a nord', () => {
  const [x, z] = S.ombra(44.8, 0, 12, 2.5);
  vicino(x, 0, 1e-9); vicino(z, -2.5 * Math.tan(44.8 * S.RAD), 1e-9);
});
test('le linee orarie sono rette e quella d\'equinozio e\' una retta est-ovest', () => {
  const [a, b, c] = [-20, 0, 20].map(d => S.ombra(44.8, d, 9, 2.5));
  vicino((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]), 0, 1e-9);
  vicino(S.ombra(44.8, 0, 8, 2.5)[1], S.ombra(44.8, 0, 15, 2.5)[1], 1e-9);
});
test('istante e oraSolare sono inversi', () => {
  const r = S.oraSolare(S.istante(2026, 200, 9.5, 9.7), 9.7);
  assert.equal(r.giorno, 200); vicino(r.ora, 9.5, .001);
});
test('calendario di Enoch: 364 giorni, porte e parti', () => {
  assert.equal(S.MESI_ENOCH.reduce((s, m) => s + m[1], 0), 364);
  assert.equal(S.enoch(1).porta, 4); assert.equal(S.enoch(89).porta, 6); assert.equal(S.enoch(269).porta, 1);
  vicino(S.enoch(90).parti, 12, .01); vicino(S.enoch(270).parti, 6, .01); vicino(S.enoch(180).parti, 9, .01);
});
test('al solstizio d\'inverno le ore dalle 9 alle 15 cadono sul pavimento', () => {
  for (const lat of [31.78, 41.9, 44.79, 51.18]) for (let H = 9; H <= 15; H++)
    assert.ok(Math.hypot(...S.ombra(lat, -S.OBLIQ, H, S.altezzaAsta(lat))) <= 12.4, `${lat} ore ${H}`);
});
