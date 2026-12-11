/**
 * Contrôleur des compétitions côté visiteur / participant
 * (BF-01 consultation, BF-06 inscription, BF-07 liste des défis, BF-11 classement).
 */
const Competition = require('../models/Competition');
const Inscription = require('../models/Inscription');
const Defi = require('../models/Defi');
const Categorie = require('../models/Categorie');
const Annonce = require('../models/Annonce');
const Resolution = require('../models/Resolution');
const Equipe = require('../models/Equipe');
const { contexteConcurrent } = require('../services/concurrentService');
const { entier } = require('../services/validation');
const { erreurHttp, flash } = require('../utils/http');

async function chargerCompetition(id) {
  const competition = await Competition.trouverParId(entier(id));
  if (!competition) throw erreurHttp(404, 'Compétition introuvable.');
  return competition;
}

exports.accueil = async (req, res) => {
  const competitions = await Competition.listerPubliques();
  res.render('index', { titre: 'Accueil', competitions: competitions.slice(0, 6) });
};

exports.lister = async (req, res) => {
  const competitions = await Competition.listerPubliques();
  res.render('participant/competitions', { titre: 'Compétitions', competitions });
};

/** Page d'une compétition : informations, annonces, inscription et défis. */
exports.afficher = async (req, res) => {
  const competition = await chargerCompetition(req.params.id);
  const annonces = await Annonce.listerParCompetition(competition.id);
  const donnees = { titre: competition.nom, competition, annonces, contexte: null, defis: [], categories: [], filtres: {}, membres: [] };

  if (req.session.utilisateur) {
    const contexte = await contexteConcurrent(req.session.utilisateur.id, competition);
    donnees.contexte = contexte;
    if (contexte.equipe) donnees.membres = await Equipe.membres(contexte.equipe.id);
    if (contexte.inscription && competition.etat !== 'A_VENIR') {
      donnees.filtres = {
        categorie: entier(req.query.categorie),
        difficulte: req.query.difficulte || '',
        etat: req.query.etat || '',
        tri: req.query.tri || 'points',
      };
      donnees.defis = await Defi.listerPourParticipant(competition.id, contexte.cle, donnees.filtres);
      donnees.categories = await Categorie.lister();
    }
  }
  res.render('participant/competition', donnees);
};

/** BF-06 : inscription individuelle ou de son équipe. */
exports.inscrire = async (req, res) => {
  const competition = await chargerCompetition(req.params.id);
  const u = req.session.utilisateur;
  const url = `/competitions/${competition.id}`;

  if (competition.etat === 'TERMINEE') {
    flash(req, 'warning', 'Cette compétition est terminée.');
    return res.redirect(url);
  }
  const contexte = await contexteConcurrent(u.id, competition);
  if (competition.mode === 'EQUIPE') {
    if (!contexte.equipe) {
      flash(req, 'warning', "Créez ou rejoignez d'abord une équipe pour cette compétition.");
      return res.redirect(url);
    }
    if (contexte.equipe.capitaine_id !== u.id) {
      flash(req, 'warning', "Seul le capitaine peut inscrire l'équipe.");
      return res.redirect(url);
    }
  }
  if (contexte.inscription) {
    flash(req, 'info', 'Vous êtes déjà inscrit à cette compétition.');
    return res.redirect(url);
  }
  try {
    await Inscription.inscrire({
      competitionId: competition.id,
      utilisateurId: competition.mode === 'INDIVIDUEL' ? u.id : null,
      equipeId: contexte.equipe ? contexte.equipe.id : null,
      cle: contexte.cle,
    });
  } catch (err) {
    if (err.code !== 'ER_DUP_ENTRY') throw err; // double clic : déjà inscrit
  }
  flash(req, 'success', 'Inscription enregistrée. Bonne chance !');
  res.redirect(url);
};

/** BF-01 / BF-11 : classement (public). */
exports.classement = async (req, res) => {
  const competition = await chargerCompetition(req.params.id);
  const classement = await Resolution.classement(competition.id);
  const classementParticipants = competition.mode === 'EQUIPE'
    ? await Resolution.classementParticipants(competition.id) : null;
  res.render('participant/classement', { titre: `Classement — ${competition.nom}`, competition, classement, classementParticipants });
};
