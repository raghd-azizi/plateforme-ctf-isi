/**
 * Contrôleur de l'administrateur : comptes (BF-21), rôles (BF-22),
 * tableau de bord (BF-23), export CSV (BF-24), paramètres (BF-25).
 */
const bcrypt = require('bcryptjs');
const Utilisateur = require('../models/Utilisateur');
const Competition = require('../models/Competition');
const Statistiques = require('../models/Statistiques');
const Parametre = require('../models/Parametre');
const Resolution = require('../models/Resolution');
const Soumission = require('../models/Soumission');
const { texte, entier, validerMotDePasse, EMAIL_REGEX } = require('../services/validation');
const { versCsv } = require('../utils/csv');
const { erreurHttp, flash } = require('../utils/http');
const { COUT_BCRYPT } = require('./authController');

const ROLES = ['PARTICIPANT', 'ORGANISATEUR', 'ADMINISTRATEUR'];
const STATUTS = ['ACTIF', 'SUSPENDU'];

// ------------------------------------------------------------------ Tableau de bord (BF-23)

exports.tableauDeBord = async (req, res) => {
  const [compteurs, defis, parJour, categories, competitions] = await Promise.all([
    Statistiques.compteurs(),
    Statistiques.defisParResolutions(),
    Statistiques.soumissionsParJour(),
    Statistiques.repartitionCategories(),
    Competition.listerPubliques(),
  ]);
  // Données des graphiques (lues par public/js/graphiques.js)
  const graphiques = {
    parJour: {
      labels: parJour.map((j) => j.jour),
      total: parJour.map((j) => Number(j.total)),
      correctes: parJour.map((j) => Number(j.correctes)),
    },
    categories: {
      labels: categories.map((c) => c.libelle),
      defis: categories.map((c) => Number(c.nb_defis)),
      resolutions: categories.map((c) => Number(c.nb_resolutions)),
    },
  };
  res.render('admin/index', {
    titre: 'Tableau de bord',
    compteurs,
    plusResolus: defis.slice(0, 5),
    moinsResolus: [...defis].reverse().slice(0, 5),
    competitions,
    graphiques,
  });
};

// ------------------------------------------------------------------ Comptes et rôles (BF-21, BF-22)

exports.listerUtilisateurs = async (req, res) => {
  const recherche = texte(req.query.q);
  const utilisateurs = await Utilisateur.lister(recherche);
  res.render('admin/utilisateurs', { titre: 'Utilisateurs', utilisateurs, recherche });
};

exports.formulaireUtilisateur = async (req, res) => {
  const cible = req.params.id ? await Utilisateur.trouverParId(entier(req.params.id)) : { role: 'PARTICIPANT', statut: 'ACTIF' };
  if (!cible) throw erreurHttp(404, 'Utilisateur introuvable.');
  res.render('admin/utilisateur_form', { titre: req.params.id ? "Modifier l'utilisateur" : 'Nouvel utilisateur', cible, ROLES, STATUTS });
};

function valeursUtilisateur(body) {
  return {
    nom: texte(body.nom),
    prenom: texte(body.prenom),
    email: texte(body.email).toLowerCase(),
    role: ROLES.includes(body.role) ? body.role : 'PARTICIPANT',
    statut: STATUTS.includes(body.statut) ? body.statut : 'ACTIF',
  };
}

async function erreursUtilisateur(valeurs, idActuel) {
  const erreurs = [];
  if (!valeurs.nom || !valeurs.prenom) erreurs.push('Le nom et le prénom sont obligatoires.');
  if (!EMAIL_REGEX.test(valeurs.email)) erreurs.push("L'adresse e-mail n'est pas valide.");
  const existant = await Utilisateur.trouverParEmailAvecMotDePasse(valeurs.email);
  if (existant && existant.id !== idActuel) erreurs.push('Cette adresse e-mail est déjà utilisée.');
  return erreurs;
}

exports.creerUtilisateur = async (req, res) => {
  const valeurs = valeursUtilisateur(req.body);
  const erreurs = [...(await erreursUtilisateur(valeurs, null)), ...validerMotDePasse(req.body.motDePasse)];
  if (erreurs.length) {
    return res.status(400).render('admin/utilisateur_form', { titre: 'Nouvel utilisateur', cible: valeurs, ROLES, STATUTS, erreurs });
  }
  const id = await Utilisateur.creer({ ...valeurs, motDePasseHache: await bcrypt.hash(req.body.motDePasse, COUT_BCRYPT) });
  if (valeurs.statut !== 'ACTIF') await Utilisateur.modifierParAdmin(id, valeurs);
  flash(req, 'success', 'Utilisateur créé.');
  res.redirect('/admin/utilisateurs');
};

exports.modifierUtilisateur = async (req, res) => {
  const id = entier(req.params.id);
  const cible = await Utilisateur.trouverParId(id);
  if (!cible) throw erreurHttp(404, 'Utilisateur introuvable.');
  const valeurs = valeursUtilisateur(req.body);
  const erreurs = await erreursUtilisateur(valeurs, id);
  if (id === req.session.utilisateur.id && (valeurs.role !== 'ADMINISTRATEUR' || valeurs.statut !== 'ACTIF')) {
    erreurs.push('Vous ne pouvez pas retirer vos propres droits d\'administrateur ni suspendre votre compte.');
  }
  if (req.body.motDePasse) erreurs.push(...validerMotDePasse(req.body.motDePasse));
  if (erreurs.length) {
    return res.status(400).render('admin/utilisateur_form', {
      titre: "Modifier l'utilisateur", cible: { ...cible, ...valeurs }, ROLES, STATUTS, erreurs,
    });
  }
  await Utilisateur.modifierParAdmin(id, valeurs);
  if (req.body.motDePasse) await Utilisateur.modifierMotDePasse(id, await bcrypt.hash(req.body.motDePasse, COUT_BCRYPT));
  flash(req, 'success', 'Utilisateur modifié.');
  res.redirect('/admin/utilisateurs');
};

exports.supprimerUtilisateur = async (req, res) => {
  const id = entier(req.params.id);
  if (id === req.session.utilisateur.id) {
    flash(req, 'danger', 'Vous ne pouvez pas supprimer votre propre compte.');
    return res.redirect('/admin/utilisateurs');
  }
  try {
    await Utilisateur.supprimer(id);
    flash(req, 'success', 'Utilisateur supprimé.');
  } catch (err) {
    if (err.code !== 'ER_ROW_IS_REFERENCED_2') throw err;
    flash(req, 'danger', 'Suppression impossible : cet utilisateur organise des compétitions ou capitaine une équipe. Suspendez plutôt son compte.');
  }
  res.redirect('/admin/utilisateurs');
};

// ------------------------------------------------------------------ Export CSV (BF-24)

exports.exporter = async (req, res) => {
  const competition = await Competition.trouverParId(entier(req.params.id));
  if (!competition) throw erreurHttp(404, 'Compétition introuvable.');
  let csv;
  let nom;
  if (req.params.type === 'classement') {
    const lignes = await Resolution.classement(competition.id);
    csv = versCsv(['Rang', 'Concurrent', 'Points', 'Défis résolus', 'Dernière résolution'],
      lignes.map((l) => [l.rang, l.nom, l.points, l.nb_resolus, l.derniere_resolution]));
    nom = `classement_competition_${competition.id}.csv`;
  } else if (req.params.type === 'soumissions') {
    const lignes = await Soumission.exporterParCompetition(competition.id);
    csv = versCsv(['Id', 'Date', 'Défi', 'Participant', 'E-mail', 'Équipe', 'Correcte', 'Adresse IP'],
      lignes.map((l) => [l.id, l.date_heure, l.defi, l.participant, l.email, l.equipe, l.correcte ? 'oui' : 'non', l.adresse_ip]));
    nom = `soumissions_competition_${competition.id}.csv`;
  } else {
    throw erreurHttp(404, "Type d'export inconnu.");
  }
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${nom}"`);
  res.send(csv);
};

// ------------------------------------------------------------------ Paramètres (BF-25)

exports.afficherParametres = async (req, res) => {
  res.render('admin/parametres', { titre: 'Paramètres', parametres: await Parametre.lire() });
};

exports.modifierParametres = async (req, res) => {
  const parametres = {
    taille_max_equipe: entier(req.body.taille_max_equipe),
    max_tentatives: entier(req.body.max_tentatives),
    delai_tentatives_sec: entier(req.body.delai_tentatives_sec),
  };
  const erreurs = [];
  if (!(parametres.taille_max_equipe >= 1 && parametres.taille_max_equipe <= 20)) erreurs.push("La taille d'équipe doit être comprise entre 1 et 20.");
  if (!(parametres.max_tentatives >= 1 && parametres.max_tentatives <= 1000)) erreurs.push('Le nombre de tentatives doit être compris entre 1 et 1000.');
  if (!(parametres.delai_tentatives_sec >= 0 && parametres.delai_tentatives_sec <= 3600)) erreurs.push('Le délai doit être compris entre 0 et 3600 secondes.');
  if (erreurs.length) return res.status(400).render('admin/parametres', { titre: 'Paramètres', parametres, erreurs });
  await Parametre.modifier(parametres);
  flash(req, 'success', 'Paramètres enregistrés.');
  res.redirect('/admin/parametres');
};
