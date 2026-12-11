/**
 * Outils HTTP communs aux contrôleurs.
 */

/** Crée une erreur portant un code HTTP (traitée par le gestionnaire d'erreurs). */
function erreurHttp(code, message) {
  const err = new Error(message);
  err.status = code;
  return err;
}

/**
 * Enveloppe un contrôleur asynchrone : toute exception est transmise
 * au gestionnaire d'erreurs d'Express (Express 4 ne le fait pas seul).
 */
function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

/** Enregistre un message affiché une fois sur la page suivante. */
function flash(req, type, message) {
  req.session.flash = { type, message };
}

/** Adresse de retour sûre (uniquement un chemin interne). */
function retourSur(req, defaut) {
  const ref = req.get('referer') || '';
  try {
    const url = new URL(ref);
    if (url.host === req.get('host')) return url.pathname + url.search;
  } catch (e) { /* referer absent ou invalide */ }
  return defaut;
}

module.exports = { erreurHttp, asyncHandler, flash, retourSur };
