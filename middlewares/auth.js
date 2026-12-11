/**
 * Middlewares d'authentification et de contrôle d'accès par rôle.
 */

/** Exige une session ouverte ; sinon redirige vers la connexion. */
function exigerConnexion(req, res, next) {
  if (req.session && req.session.utilisateur) return next();
  req.session.flash = { type: 'warning', message: 'Veuillez vous connecter pour accéder à cette page.' };
  req.session.retour = req.originalUrl;
  return res.redirect('/connexion');
}

/**
 * Exige un des rôles donnés. L'administrateur a accès à tout.
 *   router.get('/admin', exigerRole('ADMINISTRATEUR'), ...)
 */
function exigerRole(...roles) {
  return (req, res, next) => {
    const u = req.session && req.session.utilisateur;
    if (!u) return exigerConnexion(req, res, next);
    if (u.role === 'ADMINISTRATEUR' || roles.includes(u.role)) return next();
    return res.status(403).render('erreur', {
      titre: 'Accès refusé',
      code: 403,
      message: "Vous n'avez pas les droits nécessaires pour accéder à cette page.",
    });
  };
}

/** Empêche un utilisateur déjà connecté d'ouvrir les pages connexion/inscription. */
function exigerVisiteur(req, res, next) {
  if (req.session && req.session.utilisateur) return res.redirect('/');
  return next();
}

module.exports = { exigerConnexion, exigerRole, exigerVisiteur };
