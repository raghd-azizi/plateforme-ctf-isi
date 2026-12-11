/**
 * Service de notifications (BF-13) : nouveau défi, annonce, premier sang,
 * fin de compétition, décision de modération.
 */
const Notification = require('../models/Notification');
const Inscription = require('../models/Inscription');
const Defi = require('../models/Defi');

/** Notifie tous les participants concernés par une compétition. */
async function notifierCompetition(competitionId, { type, message, lien }) {
  const ids = await Inscription.utilisateursConcernes(competitionId);
  if (ids.length) await Notification.creerPourPlusieurs(ids, { competitionId, type, message, lien });
  return ids.length;
}

/** Notifie des utilisateurs précis. */
function notifierUtilisateurs(ids, donnees) {
  return Notification.creerPourPlusieurs(ids, donnees);
}

/**
 * BF-17 : publie les notifications des défis devenus visibles
 * (publication immédiate ou date programmée atteinte).
 */
async function publierDefisProgrammes() {
  const defis = await Defi.listerANotifier();
  for (const d of defis) {
    await notifierCompetition(d.competition_id, {
      type: 'NOUVEAU_DEFI',
      message: `Nouveau défi publié : « ${d.titre} »`,
      lien: `/defis/${d.id}`,
    });
    await Defi.marquerNotifie(d.id);
  }
  return defis.length;
}

module.exports = { notifierCompetition, notifierUtilisateurs, publierDefisProgrammes };
