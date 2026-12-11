/**
 * Protection CSRF par jeton de synchronisation.
 * Un jeton aléatoire est conservé en session et ajouté à chaque formulaire
 * (champ caché « _csrf »). Toute requête POST sans le bon jeton est rejetée.
 */
const crypto = require('crypto');

/** Crée le jeton en session et l'expose aux vues (res.locals.csrfToken). */
function genererJeton(req, res, next) {
  if (!req.session.csrfToken) {
    req.session.csrfToken = crypto.randomBytes(32).toString('hex');
  }
  res.locals.csrfToken = req.session.csrfToken;
  next();
}

/** Vérifie le jeton sur les requêtes qui modifient des données. */
function verifierJeton(req, res, next) {
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
  const recu = (req.body && req.body._csrf) || req.get('x-csrf-token') || '';
  const attendu = req.session.csrfToken || '';
  const ok = recu.length === attendu.length && attendu.length > 0 &&
    crypto.timingSafeEqual(Buffer.from(recu), Buffer.from(attendu));
  if (ok) return next();
  return res.status(403).render('erreur', {
    titre: 'Requête refusée',
    code: 403,
    message: 'Jeton de sécurité (CSRF) invalide ou expiré. Rechargez la page et réessayez.',
  });
}

/**
 * Version globale : vérifie toutes les requêtes sauf les formulaires multipart
 * (envoi de fichiers). Pour ceux-ci, la route appelle verifierJeton après multer.
 */
function verifierJetonSaufMultipart(req, res, next) {
  if (req.is('multipart/form-data')) return next();
  return verifierJeton(req, res, next);
}

module.exports = { genererJeton, verifierJeton, verifierJetonSaufMultipart };
