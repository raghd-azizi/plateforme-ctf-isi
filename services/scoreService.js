/**
 * Règles de calcul des scores et du classement (fonctions pures, testables).
 */

/**
 * RG-6 : score d'une résolution = points du défi − coût des indices utilisés.
 * Le score ne peut pas être négatif.
 */
function calculerScore(pointsDefi, coutsIndices = []) {
  const total = coutsIndices.reduce((somme, cout) => somme + Number(cout || 0), 0);
  return Math.max(0, Number(pointsDefi) - total);
}

/**
 * Clé identifiant le concurrent qui marque les points :
 * 'E<id>' pour une équipe (mode EQUIPE), 'U<id>' pour un participant.
 */
function cleConcurrent(mode, utilisateurId, equipeId) {
  if (mode === 'EQUIPE') {
    if (!equipeId) throw new Error('Une équipe est requise en mode par équipes');
    return 'E' + equipeId;
  }
  return 'U' + utilisateurId;
}

/**
 * RG-6 : tri du classement. Plus de points d'abord ; en cas d'égalité,
 * celui dont la dernière résolution est la plus ancienne (le plus rapide) est devant.
 * Chaque ligne : { points, derniere_resolution }. Ajoute le champ « rang ».
 */
function trierClassement(lignes) {
  const triees = [...lignes].sort((a, b) => {
    if (Number(b.points) !== Number(a.points)) return Number(b.points) - Number(a.points);
    return new Date(a.derniere_resolution) - new Date(b.derniere_resolution);
  });
  return triees.map((ligne, i) => ({ ...ligne, rang: i + 1 }));
}

/**
 * RG-2 : une soumission n'est acceptée que pendant la compétition.
 */
function competitionEnCours(competition, maintenant = new Date()) {
  if (!competition || competition.statut === 'CLOTUREE') return false;
  return new Date(competition.date_debut) <= maintenant && maintenant <= new Date(competition.date_fin);
}

/**
 * RG-3 : contrôle du nombre de tentatives et du délai entre deux tentatives.
 * @returns {{ autorise: boolean, motif?: string, attente?: number }}
 */
function controlerTentatives({ nbTentatives, derniereTentative, maxTentatives, delaiSec }, maintenant = new Date()) {
  if (nbTentatives >= maxTentatives) {
    return { autorise: false, motif: `Nombre maximal de tentatives atteint (${maxTentatives}).` };
  }
  if (derniereTentative) {
    const ecoule = (maintenant - new Date(derniereTentative)) / 1000;
    if (ecoule < delaiSec) {
      const attente = Math.ceil(delaiSec - ecoule);
      return { autorise: false, motif: `Veuillez patienter ${attente} s avant une nouvelle tentative.`, attente };
    }
  }
  return { autorise: true };
}

module.exports = { calculerScore, cleConcurrent, trierClassement, competitionEnCours, controlerTentatives };
