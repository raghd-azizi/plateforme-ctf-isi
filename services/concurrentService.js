/**
 * Détermine « qui concourt » pour un utilisateur dans une compétition :
 * lui-même (mode individuel) ou son équipe (mode par équipes).
 */
const Equipe = require('../models/Equipe');
const Inscription = require('../models/Inscription');
const { cleConcurrent } = require('./scoreService');

/**
 * @returns {Promise<{ cle: string|null, equipe: object|null, inscription: object|null }>}
 *   cle est null si l'utilisateur n'a pas d'équipe en mode par équipes.
 */
async function contexteConcurrent(utilisateurId, competition) {
  let equipe = null;
  if (competition.mode === 'EQUIPE') {
    equipe = await Equipe.equipeDeUtilisateur(utilisateurId, competition.id);
    if (!equipe) return { cle: null, equipe: null, inscription: null };
  }
  const cle = cleConcurrent(competition.mode, utilisateurId, equipe && equipe.id);
  const inscription = await Inscription.trouver(competition.id, cle);
  return { cle, equipe, inscription };
}

module.exports = { contexteConcurrent };
