/**
 * Fonctions de mise en forme disponibles dans toutes les vues (app.locals).
 */

function formatDate(d) {
  if (!d) return '—';
  return new Date(d).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });
}

/** Valeur pour un champ <input type="datetime-local"> (heure locale). */
function versInputDate(d) {
  if (!d) return '';
  const date = new Date(d);
  const decale = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return decale.toISOString().slice(0, 16);
}

const LIBELLES = {
  EN_COURS: 'En cours', A_VENIR: 'À venir', TERMINEE: 'Terminée',
  INDIVIDUEL: 'Individuel', EQUIPE: 'Par équipes',
  FACILE: 'Facile', MOYEN: 'Moyen', DIFFICILE: 'Difficile',
  EN_ATTENTE: 'En attente', VALIDEE: 'Validée', SUSPENDUE: 'Suspendue', DISQUALIFIEE: 'Disqualifiée',
  PARTICIPANT: 'Participant', ORGANISATEUR: 'Organisateur', ADMINISTRATEUR: 'Administrateur',
  ACTIF: 'Actif', SUSPENDU: 'Suspendu',
};

function libelle(code) {
  return LIBELLES[code] || code;
}

const COULEURS = {
  EN_COURS: 'success', A_VENIR: 'info', TERMINEE: 'secondary',
  FACILE: 'success', MOYEN: 'warning', DIFFICILE: 'danger',
  EN_ATTENTE: 'warning', VALIDEE: 'success', SUSPENDUE: 'warning', DISQUALIFIEE: 'danger',
};

function couleur(code) {
  return COULEURS[code] || 'secondary';
}

module.exports = { formatDate, versInputDate, libelle, couleur };
