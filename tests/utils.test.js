/**
 * Tests unitaires de la validation des formulaires et de l'export CSV.
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const { validerInscription, validerCompetition, validerMotDePasse } = require('../services/validation');
const { versCsv, cellule } = require('../utils/csv');

test('inscription valide', () => {
  const e = validerInscription({
    nom: 'Azizi', prenom: 'Raghd', email: 'raghd@isi.tn', motDePasse: 'Secret123', confirmation: 'Secret123', charte: true,
  });
  assert.deepEqual(e, []);
});

test('inscription refusée sans acceptation de la charte', () => {
  const e = validerInscription({
    nom: 'A', prenom: 'B', email: 'a@b.tn', motDePasse: 'Secret123', confirmation: 'Secret123', charte: false,
  });
  assert.ok(e.some((m) => m.includes('charte')));
});

test('mot de passe trop faible refusé', () => {
  assert.ok(validerMotDePasse('abc').length > 0);
  assert.ok(validerMotDePasse('abcdefgh').length > 0); // pas de chiffre
  assert.equal(validerMotDePasse('abcdefg1').length, 0);
});

test('compétition : la date de fin doit suivre la date de début', () => {
  const e = validerCompetition({ nom: 'CTF', date_debut: '2026-12-10T10:00', date_fin: '2026-12-01T10:00', mode: 'INDIVIDUEL' });
  assert.ok(e.some((m) => m.includes('postérieure')));
});

test('CSV : séparateur « ; », guillemets échappés, BOM UTF-8', () => {
  const csv = versCsv(['Nom', 'Points'], [['Équipe "A"; test', 10]]);
  assert.ok(csv.startsWith('﻿'));
  assert.ok(csv.includes('"Équipe ""A""; test";10'));
});

test('CSV : protection contre l\'injection de formules Excel', () => {
  assert.equal(cellule('=1+1'), "'=1+1");
  assert.equal(cellule('@SUM(A1)'), "'@SUM(A1)");
});
