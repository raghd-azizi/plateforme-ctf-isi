/**
 * Prépare les variables disponibles dans toutes les vues :
 * utilisateur connecté, message flash et nombre de notifications non lues.
 */
const Notification = require('../models/Notification');

module.exports = async function variablesVues(req, res, next) {
  res.locals.utilisateur = req.session.utilisateur || null;
  res.locals.cheminActuel = req.path;

  // Message « flash » : affiché une seule fois puis supprimé
  res.locals.flash = req.session.flash || null;
  delete req.session.flash;

  res.locals.nbNotifications = 0;
  if (req.session.utilisateur) {
    try {
      res.locals.nbNotifications = await Notification.compterNonLues(req.session.utilisateur.id);
    } catch (err) {
      return next(err);
    }
  }
  next();
};
