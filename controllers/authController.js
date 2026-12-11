/**
 * Contrôleur d'authentification : inscription, connexion, déconnexion,
 * réinitialisation du mot de passe (BF-02, BF-03).
 */
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const Utilisateur = require('../models/Utilisateur');
const { envoyerEmail } = require('../services/mailService');
const { texte, validerInscription, validerMotDePasse } = require('../services/validation');
const { flash } = require('../utils/http');

const COUT_BCRYPT = 10;

/** Ouvre la session de l'utilisateur (nouvel identifiant de session : anti-fixation). */
function ouvrirSession(req, utilisateur) {
  return new Promise((resolve, reject) => {
    const retour = req.session.retour;
    req.session.regenerate((err) => {
      if (err) return reject(err);
      req.session.utilisateur = {
        id: utilisateur.id,
        nom: utilisateur.nom,
        prenom: utilisateur.prenom,
        email: utilisateur.email,
        role: utilisateur.role,
      };
      resolve(retour);
    });
  });
}

exports.afficherConnexion = (req, res) => {
  res.render('auth/connexion', { titre: 'Connexion', email: '' });
};

exports.connecter = async (req, res) => {
  const email = texte(req.body.email).toLowerCase();
  const utilisateur = await Utilisateur.trouverParEmailAvecMotDePasse(email);
  // Même message que l'e-mail existe ou non (ne pas révéler les comptes)
  const ok = utilisateur && (await bcrypt.compare(req.body.motDePasse || '', utilisateur.mot_de_passe));
  if (!ok) {
    return res.status(401).render('auth/connexion', {
      titre: 'Connexion', email, erreurs: ['E-mail ou mot de passe incorrect.'],
    });
  }
  if (utilisateur.statut !== 'ACTIF') {
    return res.status(403).render('auth/connexion', {
      titre: 'Connexion', email, erreurs: ['Votre compte est suspendu. Contactez un administrateur.'],
    });
  }
  const retour = await ouvrirSession(req, utilisateur);
  flash(req, 'success', `Bienvenue, ${utilisateur.prenom} !`);
  res.redirect(retour && retour.startsWith('/') ? retour : '/competitions');
};

exports.afficherInscription = (req, res) => {
  res.render('auth/inscription', { titre: 'Créer un compte', valeurs: {} });
};

exports.inscrire = async (req, res) => {
  const valeurs = {
    nom: texte(req.body.nom),
    prenom: texte(req.body.prenom),
    email: texte(req.body.email).toLowerCase(),
  };
  const erreurs = validerInscription({
    ...valeurs,
    motDePasse: req.body.motDePasse,
    confirmation: req.body.confirmation,
    charte: req.body.charte === 'on',
  });
  if (!erreurs.length && (await Utilisateur.trouverParEmailAvecMotDePasse(valeurs.email))) {
    erreurs.push('Un compte existe déjà avec cette adresse e-mail.');
  }
  if (erreurs.length) {
    return res.status(400).render('auth/inscription', { titre: 'Créer un compte', valeurs, erreurs });
  }
  const motDePasseHache = await bcrypt.hash(req.body.motDePasse, COUT_BCRYPT);
  const id = await Utilisateur.creer({ ...valeurs, motDePasseHache });
  await ouvrirSession(req, { id, ...valeurs, role: 'PARTICIPANT' });
  flash(req, 'success', 'Compte créé avec succès. Inscrivez-vous à une compétition pour commencer !');
  res.redirect('/competitions');
};

exports.deconnecter = (req, res, next) => {
  req.session.destroy((err) => {
    if (err) return next(err);
    res.clearCookie('ctf.sid');
    res.redirect('/');
  });
};

// ---------------------------------------------------------------- Mot de passe oublié

exports.afficherOubli = (req, res) => {
  res.render('auth/oubli', { titre: 'Mot de passe oublié' });
};

exports.demanderReinitialisation = async (req, res) => {
  const email = texte(req.body.email).toLowerCase();
  const utilisateur = await Utilisateur.trouverParEmailAvecMotDePasse(email);
  if (utilisateur) {
    const jeton = crypto.randomBytes(32).toString('hex');
    const empreinte = crypto.createHash('sha256').update(jeton).digest('hex');
    const expiration = new Date(Date.now() + 60 * 60 * 1000); // 1 heure
    await Utilisateur.enregistrerJetonReinitialisation(utilisateur.id, empreinte, expiration);
    const lien = `${process.env.APP_URL || 'http://localhost:3000'}/reinitialiser/${jeton}`;
    await envoyerEmail({
      a: email,
      sujet: 'Réinitialisation de votre mot de passe — Plateforme CTF',
      texte: `Bonjour,\n\nPour choisir un nouveau mot de passe, ouvrez ce lien (valable 1 heure) :\n${lien}\n\nSi vous n'êtes pas à l'origine de cette demande, ignorez cet e-mail.`,
    });
  }
  // Réponse identique dans tous les cas
  flash(req, 'info', 'Si un compte correspond à cette adresse, un e-mail de réinitialisation a été envoyé.');
  res.redirect('/connexion');
};

async function utilisateurDuJeton(jeton) {
  if (!/^[a-f0-9]{64}$/.test(jeton || '')) return null;
  const empreinte = crypto.createHash('sha256').update(jeton).digest('hex');
  return Utilisateur.trouverParJetonReinitialisation(empreinte);
}

exports.afficherReinitialisation = async (req, res) => {
  const utilisateur = await utilisateurDuJeton(req.params.jeton);
  if (!utilisateur) {
    flash(req, 'danger', 'Lien de réinitialisation invalide ou expiré.');
    return res.redirect('/mot-de-passe-oublie');
  }
  res.render('auth/reinitialiser', { titre: 'Nouveau mot de passe', jeton: req.params.jeton });
};

exports.reinitialiser = async (req, res) => {
  const utilisateur = await utilisateurDuJeton(req.params.jeton);
  if (!utilisateur) {
    flash(req, 'danger', 'Lien de réinitialisation invalide ou expiré.');
    return res.redirect('/mot-de-passe-oublie');
  }
  const erreurs = validerMotDePasse(req.body.motDePasse);
  if (req.body.motDePasse !== req.body.confirmation) erreurs.push('Les deux mots de passe ne correspondent pas.');
  if (erreurs.length) {
    return res.status(400).render('auth/reinitialiser', { titre: 'Nouveau mot de passe', jeton: req.params.jeton, erreurs });
  }
  await Utilisateur.modifierMotDePasse(utilisateur.id, await bcrypt.hash(req.body.motDePasse, COUT_BCRYPT));
  flash(req, 'success', 'Mot de passe modifié. Vous pouvez vous connecter.');
  res.redirect('/connexion');
};

exports.COUT_BCRYPT = COUT_BCRYPT;
