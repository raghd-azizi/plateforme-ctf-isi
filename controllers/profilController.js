/**
 * Contrôleur du profil (BF-04), de l'historique (BF-12) et des notifications (BF-13).
 */
const bcrypt = require('bcryptjs');
const Utilisateur = require('../models/Utilisateur');
const Soumission = require('../models/Soumission');
const Resolution = require('../models/Resolution');
const Notification = require('../models/Notification');
const { texte, validerMotDePasse, EMAIL_REGEX } = require('../services/validation');
const { flash } = require('../utils/http');
const { COUT_BCRYPT } = require('./authController');

exports.afficherProfil = async (req, res) => {
  const profil = await Utilisateur.trouverParId(req.session.utilisateur.id);
  res.render('participant/profil', { titre: 'Mon profil', profil });
};

exports.modifierProfil = async (req, res) => {
  const id = req.session.utilisateur.id;
  const valeurs = { nom: texte(req.body.nom), prenom: texte(req.body.prenom), email: texte(req.body.email).toLowerCase() };
  const erreurs = [];
  if (!valeurs.nom || !valeurs.prenom) erreurs.push('Le nom et le prénom sont obligatoires.');
  if (!EMAIL_REGEX.test(valeurs.email)) erreurs.push("L'adresse e-mail n'est pas valide.");
  const existant = await Utilisateur.trouverParEmailAvecMotDePasse(valeurs.email);
  if (existant && existant.id !== id) erreurs.push('Cette adresse e-mail est déjà utilisée.');
  if (erreurs.length) {
    const profil = { ...(await Utilisateur.trouverParId(id)), ...valeurs };
    return res.status(400).render('participant/profil', { titre: 'Mon profil', profil, erreurs });
  }
  await Utilisateur.modifierProfil(id, valeurs);
  Object.assign(req.session.utilisateur, valeurs);
  flash(req, 'success', 'Profil mis à jour.');
  res.redirect('/profil');
};

exports.changerMotDePasse = async (req, res) => {
  const id = req.session.utilisateur.id;
  const u = await Utilisateur.trouverAvecMotDePasse(id);
  const erreurs = [];
  if (!(await bcrypt.compare(req.body.actuel || '', u.mot_de_passe))) erreurs.push('Mot de passe actuel incorrect.');
  erreurs.push(...validerMotDePasse(req.body.nouveau));
  if (req.body.nouveau !== req.body.confirmation) erreurs.push('Les deux nouveaux mots de passe ne correspondent pas.');
  if (erreurs.length) {
    const profil = await Utilisateur.trouverParId(id);
    return res.status(400).render('participant/profil', { titre: 'Mon profil', profil, erreursMdp: erreurs });
  }
  await Utilisateur.modifierMotDePasse(id, await bcrypt.hash(req.body.nouveau, COUT_BCRYPT));
  flash(req, 'success', 'Mot de passe modifié.');
  res.redirect('/profil');
};

exports.historique = async (req, res) => {
  const id = req.session.utilisateur.id;
  const [soumissions, progression] = await Promise.all([Soumission.historique(id), Resolution.progression(id)]);
  res.render('participant/historique', { titre: 'Mon historique', soumissions, progression });
};

exports.notifications = async (req, res) => {
  const id = req.session.utilisateur.id;
  const notifications = await Notification.lister(id);
  await Notification.marquerToutesLues(id);
  res.render('participant/notifications', { titre: 'Notifications', notifications });
};
