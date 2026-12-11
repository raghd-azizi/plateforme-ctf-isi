/**
 * Petites fonctions de validation des données reçues des formulaires.
 * Chaque fonction renvoie une liste de messages d'erreur (vide si tout est correct).
 */

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function texte(valeur) {
  return String(valeur || '').trim();
}

function entier(valeur, defaut = null) {
  const n = Number.parseInt(valeur, 10);
  return Number.isNaN(n) ? defaut : n;
}

/** Mot de passe : 8 caractères minimum, une lettre et un chiffre. */
function validerMotDePasse(mdp) {
  const erreurs = [];
  if (!mdp || mdp.length < 8) erreurs.push('Le mot de passe doit contenir au moins 8 caractères.');
  if (!/[A-Za-z]/.test(mdp || '') || !/[0-9]/.test(mdp || '')) {
    erreurs.push('Le mot de passe doit contenir au moins une lettre et un chiffre.');
  }
  return erreurs;
}

function validerInscription({ nom, prenom, email, motDePasse, confirmation, charte }) {
  const erreurs = [];
  if (!texte(nom) || !texte(prenom)) erreurs.push('Le nom et le prénom sont obligatoires.');
  if (!EMAIL_REGEX.test(texte(email))) erreurs.push("L'adresse e-mail n'est pas valide.");
  erreurs.push(...validerMotDePasse(motDePasse));
  if (motDePasse !== confirmation) erreurs.push('Les deux mots de passe ne correspondent pas.');
  if (!charte) erreurs.push("Vous devez accepter la charte d'utilisation.");
  return erreurs;
}

function validerCompetition({ nom, date_debut, date_fin, mode }) {
  const erreurs = [];
  if (!texte(nom)) erreurs.push('Le nom de la compétition est obligatoire.');
  const debut = new Date(date_debut);
  const fin = new Date(date_fin);
  if (Number.isNaN(+debut) || Number.isNaN(+fin)) erreurs.push('Les dates de début et de fin sont obligatoires.');
  else if (fin <= debut) erreurs.push('La date de fin doit être postérieure à la date de début.');
  if (!['INDIVIDUEL', 'EQUIPE'].includes(mode)) erreurs.push('Le mode de compétition est invalide.');
  return erreurs;
}

function validerDefi({ titre, enonce, points, difficulte, categorie_id }, { flagObligatoire, flag }) {
  const erreurs = [];
  if (!texte(titre)) erreurs.push('Le titre est obligatoire.');
  if (!texte(enonce)) erreurs.push("L'énoncé est obligatoire.");
  if (!(entier(points) > 0)) erreurs.push('Le nombre de points doit être un entier positif.');
  if (!['FACILE', 'MOYEN', 'DIFFICILE'].includes(difficulte)) erreurs.push('La difficulté est invalide.');
  if (!entier(categorie_id)) erreurs.push('La catégorie est obligatoire.');
  if (flagObligatoire && !texte(flag)) erreurs.push('Le flag est obligatoire.');
  return erreurs;
}

module.exports = { texte, entier, validerMotDePasse, validerInscription, validerCompetition, validerDefi, EMAIL_REGEX };
