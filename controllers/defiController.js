/**
 * Contrôleur des défis côté participant : consultation (BF-08),
 * soumission d'un flag (BF-09), indices (BF-10), téléchargement des fichiers.
 *
 * La soumission suit le diagramme de séquence « Soumettre un flag ».
 */
const path = require('path');
const Defi = require('../models/Defi');
const Competition = require('../models/Competition');
const Indice = require('../models/Indice');
const FichierDefi = require('../models/FichierDefi');
const Soumission = require('../models/Soumission');
const Resolution = require('../models/Resolution');
const Parametre = require('../models/Parametre');
const { contexteConcurrent } = require('../services/concurrentService');
const { hacherFlag, verifierFlag, normaliserFlag } = require('../services/flagService');
const { calculerScore, competitionEnCours, controlerTentatives } = require('../services/scoreService');
const { notifierCompetition } = require('../services/notificationService');
const { entier } = require('../services/validation');
const { erreurHttp, flash } = require('../utils/http');

/**
 * Charge le défi visible, sa compétition et le contexte du concurrent.
 * Vérifie que l'utilisateur est inscrit (sinon redirection vers la compétition).
 */
async function chargerContexte(req) {
  const defi = await Defi.trouverVisible(entier(req.params.id));
  if (!defi) throw erreurHttp(404, 'Défi introuvable ou non publié.');
  const competition = await Competition.trouverParId(defi.competition_id);
  const contexte = await contexteConcurrent(req.session.utilisateur.id, competition);
  return { defi, competition, contexte };
}

function nonInscrit(req, res, competition) {
  flash(req, 'warning', 'Inscrivez-vous à la compétition pour accéder à ses défis.');
  return res.redirect(`/competitions/${competition.id}`);
}

/** BF-08 : énoncé, fichiers, indices et formulaire de soumission. */
exports.afficher = async (req, res) => {
  const { defi, competition, contexte } = await chargerContexte(req);
  if (!contexte.inscription) return nonInscrit(req, res, competition);

  const [fichiers, indices, resolu, tentatives, parametres] = await Promise.all([
    FichierDefi.listerParDefi(defi.id),
    Indice.listerPourConcurrent(defi.id, contexte.cle),
    Resolution.estResolu(defi.id, contexte.cle),
    Soumission.etatTentatives(defi.id, contexte.cle, req.session.utilisateur.id),
    Parametre.lire(),
  ]);
  const coutUtilise = indices.filter((i) => i.utilise).reduce((s, i) => s + i.cout, 0);

  res.render('participant/defi', {
    titre: defi.titre,
    defi, competition, contexte, fichiers, indices, resolu,
    enCours: competitionEnCours(competition),
    tentativesRestantes: Math.max(0, parametres.max_tentatives - tentatives.nbTentatives),
    scorePossible: calculerScore(defi.points, indices.filter((i) => i.utilise).map((i) => i.cout)),
    coutUtilise,
  });
};

/** BF-09 : soumission d'un flag. */
exports.soumettre = async (req, res) => {
  const u = req.session.utilisateur;
  const defiId = entier(req.params.id);
  const url = `/defis/${defiId}`;

  // 1. Défi visible + compétition + concurrent
  const defi = await Defi.trouverPourVerification(defiId);
  if (!defi) throw erreurHttp(404, 'Défi introuvable ou non publié.');
  const competition = await Competition.trouverParId(defi.competition_id);
  const { cle, equipe, inscription } = await contexteConcurrent(u.id, competition);
  if (!inscription) return nonInscrit(req, res, competition);

  // 2. Règles de gestion
  if (!competitionEnCours(competition)) {                                     // RG-2
    flash(req, 'warning', "La compétition n'est pas en cours : soumission refusée.");
    return res.redirect(url);
  }
  if (inscription.statut === 'DISQUALIFIEE' || inscription.statut === 'SUSPENDUE') { // RG-8
    flash(req, 'danger', `Soumission impossible : participation ${inscription.statut === 'DISQUALIFIEE' ? 'disqualifiée' : 'suspendue'}.`);
    return res.redirect(url);
  }
  if (await Resolution.estResolu(defi.id, cle)) {                            // RG-1
    flash(req, 'info', 'Ce défi est déjà résolu.');
    return res.redirect(url);
  }
  const parametres = await Parametre.lire();                                 // RG-3
  const etat = await Soumission.etatTentatives(defi.id, cle, u.id);
  const controle = controlerTentatives({
    ...etat, maxTentatives: parametres.max_tentatives, delaiSec: parametres.delai_tentatives_sec,
  });
  if (!controle.autorise) {
    flash(req, 'warning', controle.motif);
    return res.redirect(url);
  }

  // 3. Vérification du flag par comparaison des empreintes (RG-5)
  const flag = normaliserFlag(req.body.flag);
  if (!flag || flag.length > 200) {
    flash(req, 'warning', flag ? 'Flag trop long (200 caractères maximum).' : 'Saisissez un flag.');
    return res.redirect(url);
  }
  const correct = verifierFlag(flag, defi.sel, defi.empreinte_flag);

  // 4. Journalisation de la tentative (correcte ou non)
  await Soumission.enregistrer({
    defiId: defi.id, utilisateurId: u.id, equipeId: equipe && equipe.id, cle,
    flagHache: hacherFlag(flag, defi.sel), correcte: correct, ip: req.ip,
  });

  if (!correct) {
    const restantes = parametres.max_tentatives - etat.nbTentatives - 1;
    flash(req, 'danger', `Flag incorrect. Tentatives restantes : ${Math.max(0, restantes)}.`);
    return res.redirect(url);
  }

  // 5. Résolution avec le score (RG-6) ; la contrainte UNIQUE empêche le double comptage
  const couts = await Indice.coutsUtilises(defi.id, cle);
  const points = calculerScore(defi.points, couts);
  const { creee, premierSang } = await Resolution.creer({
    defiId: defi.id, competitionId: competition.id, utilisateurId: u.id,
    equipeId: equipe && equipe.id, cle, points,
  });
  if (!creee) {
    flash(req, 'info', 'Ce défi vient d\'être résolu (soumission simultanée) : les points n\'ont été comptés qu\'une fois.');
    return res.redirect(url);
  }

  // 6. Premier sang : notification diffusée à tous les participants
  if (premierSang) {
    const auteur = equipe ? `l'équipe ${equipe.nom}` : `${u.prenom} ${u.nom}`;
    await notifierCompetition(competition.id, {
      type: 'PREMIER_SANG',
      message: `Premier sang sur « ${defi.titre} » par ${auteur} !`,
      lien: `/competitions/${competition.id}/classement`,
    });
  }
  flash(req, 'success', `Bravo, flag correct ! +${points} points${premierSang ? ' — premier sang !' : ''}`);
  res.redirect(url);
};

/** BF-10 : utilisation d'un indice (coût annoncé et confirmé côté navigateur). */
exports.utiliserIndice = async (req, res) => {
  const { defi, competition, contexte } = await chargerContexte(req);
  if (!contexte.inscription) return nonInscrit(req, res, competition);
  const url = `/defis/${defi.id}`;
  const indice = await Indice.trouverParId(entier(req.params.indiceId));
  if (!indice || indice.defi_id !== defi.id) throw erreurHttp(404, 'Indice introuvable.');
  if (!competitionEnCours(competition)) {
    flash(req, 'warning', "La compétition n'est pas en cours.");
    return res.redirect(url);
  }
  if (await Resolution.estResolu(defi.id, contexte.cle)) {
    flash(req, 'info', 'Défi déjà résolu : indice inutile.');
    return res.redirect(url);
  }
  await Indice.utiliser(indice.id, contexte.cle, req.session.utilisateur.id);
  flash(req, 'info', `Indice débloqué (−${indice.cout} points sur ce défi).`);
  res.redirect(url);
};

/** Téléchargement d'un fichier joint, uniquement si le défi est visible et l'utilisateur inscrit. */
exports.telechargerFichier = async (req, res) => {
  const fichier = await FichierDefi.trouverParId(entier(req.params.id));
  if (!fichier) throw erreurHttp(404, 'Fichier introuvable.');
  const u = req.session.utilisateur;
  const estOrga = u.role === 'ORGANISATEUR' || u.role === 'ADMINISTRATEUR';
  if (!estOrga) {
    const defi = await Defi.trouverVisible(fichier.defi_id);
    if (!defi) throw erreurHttp(404, 'Fichier introuvable.');
    const competition = await Competition.trouverParId(defi.competition_id);
    const { inscription } = await contexteConcurrent(u.id, competition);
    if (!inscription) throw erreurHttp(403, 'Inscrivez-vous à la compétition pour télécharger ce fichier.');
  }
  res.download(path.join(__dirname, '..', 'uploads', path.basename(fichier.chemin)), fichier.nom_original);
};
