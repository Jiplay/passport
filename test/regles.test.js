import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  compte,
  enCours,
  genre,
  mrz,
  ordreAuteurs,
  planches,
  roman,
  sceau,
  tilt,
  tourne,
  townCode,
} from '../src/regles.js';

const exemple = JSON.parse(readFileSync(new URL('../exemple/passeport.json', import.meta.url), 'utf8'));

test('the seal of Bouvier, as drawn on the canvas', () => {
  const s = sceau({ lus: 2, continent: 'Europe', lon: 6.14, lat: 46.2 });
  assert.equal(s.notches, 'M0 -42L0 -37M0 42L0 37');
  assert.equal(s.polygon, '2.6,-23.9 19.4,14.2 -21.9,9.7');
  assert.equal(s.axis, 'M-24 -12.3H24');
});

test('the seal grows a notch with each book read', () => {
  assert.equal(sceau({ lus: 3, continent: 'asie', lon: 135.77, lat: 35 }).notches,
    'M0 -42L0 -37M36.4 21L32 18.5M-36.4 21L-32 18.5');
  assert.equal(sceau({ lus: 0, continent: 'asie', lon: 0, lat: 0 }).notches, '');
});

test('tilt follows -5, 4, -2, 6, -3, 2, then again', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5, 6].map(tilt), [-5, 4, -2, 6, -3, 2, -5]);
});

test('an unknown genre is stamped as a novel', () => {
  assert.equal(genre('polar'), 'polar');
  assert.equal(genre('autofiction'), 'roman');
});

test('town codes and roman figures', () => {
  assert.equal(townCode('Genève'), 'GEN');
  assert.equal(townCode('La Canée'), 'LAC');
  assert.equal(roman(6), 'VI');
});

test('the machine lines are 36 characters', () => {
  const bouvier = exemple.auteurs.find((a) => a.id === 'bouvier');
  const [l1, l2] = mrz(bouvier, 1, 2026, 'TTR');
  assert.equal(l1, 'P<TTRBOUVIER<<NICOLAS<<<<<<<<<<<<<<<');
  assert.equal(mrz(bouvier, 1, 2026)[0], 'P<LECBOUVIER<<NICOLAS<<<<<<<<<<<<<<<');
  assert.equal(l2, '001<GEN<1929<<02<01<<2026<<<<<<<<<<<');
  assert.equal(l1.length, 36);
});

test('authors come in the order they entered the passport', () => {
  assert.deepEqual(ordreAuteurs(exemple.auteurs).map((a) => a.id)[0], 'ernaux');
});

test('one spread per author, books to read get no stamp', () => {
  const p = planches(exemple);
  const maillart = p.find((x) => x.auteur.id === 'maillart');
  assert.equal(maillart.pages[1].livres.length, 1);
  assert.equal(p.length, exemple.auteurs.length);
});

test('past three stamps, only the right page turns: the author stays on the left', () => {
  const a = {
    id: 'x', prenom: 'A', nom: 'B', ville: 'Lyon', continent: 'europe', lon: 0, lat: 0,
    livres: Array.from({ length: 5 }, (_, i) => ({ titre: `L${i}`, genre: 'roman', etat: 'lu', date: `2026-01-0${i + 1}` })),
  };
  const p = planches({ auteurs: [a] });
  assert.equal(p.length, 2);
  assert.equal(p[1].pages[0], p[0].pages[0]);
  assert.equal(p[1].suite, true);
  assert.equal(p[1].pages[1].livres.length, 2);
});

test('the counts on the cover', () => {
  assert.equal(compte(exemple), '6 auteurs · 11 tampons · 1 livre en cours');
  assert.equal(enCours(exemple).livre.titre, 'Chronique japonaise');
});

test('a page let go turns past a third, or on a flick, and falls back when pushed back', () => {
  assert.equal(tourne(0.5, 0), true);
  assert.equal(tourne(0.2, 0), false);
  assert.equal(tourne(0.05, 0.8), true);
  assert.equal(tourne(0.6, -0.8), false);
  assert.equal(tourne(0, 0.8), false);
});
