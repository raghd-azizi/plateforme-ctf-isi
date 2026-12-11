/**
 * Contrôleur des équipes (BF-05) : créer, rejoindre avec un code, quitter.
 * Règle RG-4 : une seule équipe par compétition et taille maximale paramétrée.
 */
const Equipe = require('../models/Equipe');
const Competition = require('../models/Competition');
const Parametre = require('../models/Parametre');
const { texte, entier } = require('../services/validation');
const { flash, erreurHttp } = require('../utils/http');

exports.lister = async (req, res) => {
  const u = req.session.utilisateur;
  const [equipes, competitions, parametres] = await Promise.all([
    Equipe.listerPourUtilisateur(u.id),
    Competition.listerPubliques(),
    Parametre.lire(),
  ]);
  const competitionsEquipe = competitions.filter((c) => c.mode === 'EQUIPE' && c.etat !== 'TERMINEE');
  res.render('equipes/index', {
    titre: 'Mes équipes', equipes, competitionsEquipe, parametres,
    competitionChoisie: entier(req.query.competition),
  });
};

exports.creer = async (req, res) => {
  const u = req.session.utilisateur;
  const nom = texte(req.body.nom);
  const competition = await Competition.trouverParId(entier(req.body.competition_id));
  if (!competition || competition.mode !== 'EQUIPE' || competition.etat === 'TERMINEE') {
    flash(req, 'danger', 'Compétition invalide pour une équipe.');
    return res.redirect('/equipes');
  }
  if (nom.length < 2 || nom.length > 80) {
    flash(req, 'danger', "Le nom de l'équipe doit contenir entre 2 et 80 caractères.");
    return res.redirect('/equipes');
  }
  if (await Equipe.equipeDeUtilisateur(u.id, competition.id)) {                 // RG-4
    flash(req, 'warning', 'Vous faites déjà partie d\'une équipe pour cette compétition.');
    return res.redirect('/equipes');
  }
  try {
    await Equipe.creer({ nom, competitionId: competition.id, capitaineId: u.id });
  } catch (err) {
    if (err.code === 'ER_DUP_ENTRY') {
      flash(req, 'danger', 'Ce nom d\'équipe est déjà pris (ou vous avez déjà une équipe).');
      return res.redirect('/equipes');
    }
    throw err;
  }
  flash(req, 'success', `Équipe « ${nom} » créée. Partagez le code d'invitation avec vos coéquipiers, puis inscrivez l'équipe.`);
  res.redirect(`/competitions/${competition.id}`);
};

exports.rejoindre = async (req, res) => {
  const u = req.session.utilisateur;
  const equipe = await Equipe.trouverParCode(req.body.code);
  if (!equipe) {
    flash(req, 'danger', "Code d'invitation invalide.");
    return res.redirect('/equipes');
  }
  const competition = await Competition.trouverParId(equipe.competition_id);
  if (competition.etat === 'TERMINEE') {
    flash(req, 'warning', 'Cette compétition est terminée.');
    return res.redirect('/equipes');
  }
  if (await Equipe.equipeDeUtilisateur(u.id, competition.id)) {                 // RG-4
    flash(req, 'warning', 'Vous faites déjà partie d\'une équipe pour cette compétition.');
    return res.redirect('/equipes');
  }
  const { taille_max_equipe: max } = await Parametre.lire();
  if ((await Equipe.compterMembres(equipe.id)) >= max) {                        // RG-4
    flash(req, 'warning', `Cette équipe est complète (${max} membres maximum).`);
    return res.redirect('/equipes');
  }
  try {
    await Equipe.ajouterMembre(u.id, equipe);
  } catch (err) {
    if (err.code !== 'ER_DUP_ENTRY') throw err;
  }
  flash(req, 'success', `Vous avez rejoint l'équipe « ${equipe.nom} ».`);
  res.redirect(`/competitions/${competition.id}`);
};

/**
 * Quitter une équipe. Si le capitaine part, le rôle est transmis au membre
 * le plus ancien (cas « Transférer le rôle de capitaine ») ; le dernier
 * membre qui part supprime l'équipe.
 */
exports.quitter = async (req, res) => {
  const u = req.session.utilisateur;
  const equipe = await Equipe.trouverParId(entier(req.params.id));
  if (!equipe) throw erreurHttp(404, 'Équipe introuvable.');
  const membres = await Equipe.membres(equipe.id);
  if (!membres.some((m) => m.id === u.id)) throw erreurHttp(403, "Vous ne faites pas partie de cette équipe.");

  const autres = membres.filter((m) => m.id !== u.id);
  if (!autres.length) {
    await Equipe.supprimer(equipe.id);
    flash(req, 'info', `Vous avez quitté l'équipe « ${equipe.nom} », qui a été supprimée.`);
  } else {
    if (equipe.capitaine_id === u.id) await Equipe.changerCapitaine(equipe.id, autres[0].id);
    await Equipe.retirerMembre(u.id, equipe.id);
    flash(req, 'info', `Vous avez quitté l'équipe « ${equipe.nom} ».`);
  }
  res.redirect('/equipes');
};
