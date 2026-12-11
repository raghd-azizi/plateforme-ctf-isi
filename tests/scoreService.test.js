/**
 * Tests unitaires des règles de gestion (scoring, classement, tentatives).
 * Lancement : npm test   (testeur intégré de Node.js, aucune dépendance)
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const {
  calculerScore, cleConcurrent, trierClassement, competitionEnCours, controlerTentatives,
} = require('../services/scoreService');

test('RG-6 : score = points du défi − coût des indices', () => {
  assert.equal(calculerScore(100, []), 100);
  assert.equal(calculerScore(100, [10, 20]), 70);
});

test('RG-6 : le score ne devient jamais négatif', () => {
  assert.equal(calculerScore(50, [40, 30]), 0);
});

test('clé du concurrent : participant en individuel, équipe en mode équipes', () => {
  assert.equal(cleConcurrent('INDIVIDUEL', 12, null), 'U12');
  assert.equal(cleConcurrent('EQUIPE', 12, 5), 'E5');
  assert.throws(() => cleConcurrent('EQUIPE', 12, null));
});

test('RG-6 : classement par points décroissants', () => {
  const c = trierClassement([
    { nom: 'A', points: 100, derniere_resolution: '2026-12-01T10:00:00' },
    { nom: 'B', points: 300, derniere_resolution: '2026-12-01T12:00:00' },
  ]);
  assert.deepEqual(c.map((l) => [l.nom, l.rang]), [['B', 1], ['A', 2]]);
});

test('RG-6 : à égalité, le plus rapide (dernière résolution la plus ancienne) est devant', () => {
  const c = trierClassement([
    { nom: 'Lent', points: 200, derniere_resolution: '2026-12-01T12:00:00' },
    { nom: 'Rapide', points: 200, derniere_resolution: '2026-12-01T09:00:00' },
  ]);
  assert.equal(c[0].nom, 'Rapide');
});

test('RG-2 : soumission acceptée uniquement pendant la compétition', () => {
  const comp = { statut: 'OUVERTE', date_debut: '2026-12-01T08:00:00', date_fin: '2026-12-10T18:00:00' };
  assert.equal(competitionEnCours(comp, new Date('2026-12-05T10:00:00')), true);
  assert.equal(competitionEnCours(comp, new Date('2026-11-30T10:00:00')), false);
  assert.equal(competitionEnCours(comp, new Date('2026-12-11T10:00:00')), false);
  assert.equal(competitionEnCours({ ...comp, statut: 'CLOTUREE' }, new Date('2026-12-05T10:00:00')), false);
});

test('RG-3 : refus au-delà du nombre maximal de tentatives', () => {
  const r = controlerTentatives({ nbTentatives: 10, derniereTentative: null, maxTentatives: 10, delaiSec: 10 });
  assert.equal(r.autorise, false);
});

test('RG-3 : refus si le délai minimal entre deux tentatives n\'est pas écoulé', () => {
  const maintenant = new Date('2026-12-05T10:00:05');
  const r = controlerTentatives(
    { nbTentatives: 2, derniereTentative: new Date('2026-12-05T10:00:00'), maxTentatives: 10, delaiSec: 10 },
    maintenant
  );
  assert.equal(r.autorise, false);
  assert.equal(r.attente, 5);
});

test('RG-3 : tentative autorisée si la limite et le délai sont respectés', () => {
  const r = controlerTentatives(
    { nbTentatives: 2, derniereTentative: new Date('2026-12-05T10:00:00'), maxTentatives: 10, delaiSec: 10 },
    new Date('2026-12-05T10:00:30')
  );
  assert.equal(r.autorise, true);
});
