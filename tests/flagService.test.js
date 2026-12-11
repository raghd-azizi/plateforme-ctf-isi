/**
 * Tests unitaires du hachage et de la vérification des flags (RG-5).
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const { preparerFlag, verifierFlag, hacherFlag } = require('../services/flagService');

test('RG-5 : le flag stocké n\'est pas le flag en clair', () => {
  const { sel, empreinte } = preparerFlag('CTF{secret}');
  assert.equal(sel.length, 32);
  assert.equal(empreinte.length, 64);
  assert.ok(!empreinte.includes('secret'));
});

test('un flag correct est accepté', () => {
  const { sel, empreinte } = preparerFlag('CTF{bienvenue_isi}');
  assert.equal(verifierFlag('CTF{bienvenue_isi}', sel, empreinte), true);
});

test('les espaces autour du flag saisi sont ignorés', () => {
  const { sel, empreinte } = preparerFlag('CTF{abc}');
  assert.equal(verifierFlag('  CTF{abc}\n', sel, empreinte), true);
});

test('un flag incorrect ou de casse différente est refusé', () => {
  const { sel, empreinte } = preparerFlag('CTF{abc}');
  assert.equal(verifierFlag('CTF{abd}', sel, empreinte), false);
  assert.equal(verifierFlag('ctf{abc}', sel, empreinte), false);
  assert.equal(verifierFlag('', sel, empreinte), false);
});

test('deux défis au même flag ont des empreintes différentes (sel aléatoire)', () => {
  const a = preparerFlag('CTF{meme}');
  const b = preparerFlag('CTF{meme}');
  assert.notEqual(a.empreinte, b.empreinte);
});

test('une empreinte stockée invalide ne provoque pas d\'erreur', () => {
  assert.equal(verifierFlag('CTF{x}', 'sel', 'pas-une-empreinte'), false);
  assert.equal(hacherFlag('x', 's').length, 64);
});
