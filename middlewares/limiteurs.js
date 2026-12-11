/**
 * Limitation du débit des requêtes (anti-force brute), avec express-rate-limit.
 * Complète la règle RG-3, contrôlée aussi en base par le contrôleur.
 */
const rateLimit = require('express-rate-limit');

function reponseTropDeRequetes(message) {
  return (req, res) => {
    res.status(429).render('erreur', { titre: 'Trop de requêtes', code: 429, message });
  };
}

/** Soumission de flags : 20 requêtes par minute et par utilisateur. */
const limiteSoumission = rateLimit({
  windowMs: 60 * 1000,
  limit: 20,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => (req.session && req.session.utilisateur ? 'u' + req.session.utilisateur.id : req.ip),
  handler: reponseTropDeRequetes('Trop de soumissions en peu de temps. Patientez une minute.'),
});

/** Connexion / mot de passe oublié : 10 essais par 15 minutes et par adresse IP. */
const limiteConnexion = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
  handler: reponseTropDeRequetes('Trop de tentatives de connexion. Réessayez dans 15 minutes.'),
});

module.exports = { limiteSoumission, limiteConnexion };
