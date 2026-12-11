/**
 * Contrôleur de l'organisateur : compétitions (BF-14), défis (BF-15, BF-17),
 * indices (BF-16), suivi (BF-18), modération (BF-19), annonces (BF-20).
 * Un organisateur ne gère que ses propres compétitions ; l'administrateur gère tout.
 */
const fs = require('fs/promises');
const path = require('path');
const Competition = require('../models/Competition');
const Defi = require('../models/Defi');
const Categorie = require('../models/Categorie');
const Indice = require('../models/Indice');
const FichierDefi = require('../models/FichierDefi');
const Inscription = require('../models/Inscription');
const Annonce = require('../models/Annonce');
const Soumission = require('../models/Soumission');
const Resolution = require('../models/Resolution');
const Equipe = require('../models/Equipe');
const { preparerFlag } = require('../services/flagService');
const { notifierCompetition, notifierUtilisateurs, publierDefisProgrammes } = require('../services/notificationService');
const { texte, entier, validerCompetition, validerDefi } = require('../services/validation');
const { erreurHttp, flash } = require('../utils/http');

const DOSSIER_UPLOADS = path.join(__dirname, '..', 'uploads');

// ------------------------------------------------------------------ Contrôles d'accès

async function competitionGeree(req, id) {
  const competition = await Competition.trouverParId(entier(id));
  if (!competition) throw erreurHttp(404, 'Compétition introuvable.');
  const u = req.session.utilisateur;
  if (u.role !== 'ADMINISTRATEUR' && competition.organisateur_id !== u.id) {
    throw erreurHttp(403, "Vous n'êtes pas l'organisateur de cette compétition.");
  }
  return competition;
}

async function defiGere(req, id) {
  const defi = await Defi.trouverPourOrganisateur(entier(id));
  if (!defi) throw erreurHttp(404, 'Défi introuvable.');
  const competition = await competitionGeree(req, defi.competition_id);
  return { defi, competition };
}

async function supprimerFichiersTelecharges(fichiers = []) {
  await Promise.all(fichiers.map((f) => fs.unlink(f.path).catch(() => {})));
}

// ------------------------------------------------------------------ Compétitions (BF-14)

exports.tableauDeBord = async (req, res) => {
  const competitions = await Competition.listerPourOrganisateur(req.session.utilisateur);
  res.render('orga/index', { titre: 'Espace organisateur', competitions });
};

function valeursCompetition(body) {
  return {
    nom: texte(body.nom),
    description: texte(body.description),
    regles: texte(body.regles),
    date_debut: body.date_debut ? new Date(body.date_debut) : null,
    date_fin: body.date_fin ? new Date(body.date_fin) : null,
    mode: body.mode,
  };
}

exports.formulaireCompetition = async (req, res) => {
  const competition = req.params.id ? await competitionGeree(req, req.params.id) : { mode: 'INDIVIDUEL' };
  res.render('orga/competition_form', { titre: req.params.id ? 'Modifier la compétition' : 'Nouvelle compétition', competition });
};

exports.creerCompetition = async (req, res) => {
  const valeurs = valeursCompetition(req.body);
  const erreurs = validerCompetition(valeurs);
  if (erreurs.length) {
    return res.status(400).render('orga/competition_form', { titre: 'Nouvelle compétition', competition: valeurs, erreurs });
  }
  const id = await Competition.creer(valeurs, req.session.utilisateur.id);
  flash(req, 'success', 'Compétition créée. Ajoutez maintenant des défis.');
  res.redirect(`/organisateur/competitions/${id}`);
};

exports.modifierCompetition = async (req, res) => {
  const competition = await competitionGeree(req, req.params.id);
  const valeurs = valeursCompetition(req.body);
  const erreurs = validerCompetition(valeurs);
  if (erreurs.length) {
    return res.status(400).render('orga/competition_form', {
      titre: 'Modifier la compétition', competition: { ...competition, ...valeurs }, erreurs,
    });
  }
  await Competition.modifier(competition.id, valeurs);
  flash(req, 'success', 'Compétition modifiée.');
  res.redirect(`/organisateur/competitions/${competition.id}`);
};

exports.cloturer = async (req, res) => {
  const competition = await competitionGeree(req, req.params.id);
  await Competition.changerStatut(competition.id, 'CLOTUREE');
  await notifierCompetition(competition.id, {
    type: 'FIN_COMPETITION',
    message: `La compétition « ${competition.nom} » est terminée. Consultez le classement final !`,
    lien: `/competitions/${competition.id}/classement`,
  });
  flash(req, 'success', 'Compétition clôturée. Les participants ont été notifiés.');
  res.redirect(`/organisateur/competitions/${competition.id}`);
};

exports.rouvrir = async (req, res) => {
  const competition = await competitionGeree(req, req.params.id);
  await Competition.changerStatut(competition.id, 'OUVERTE');
  flash(req, 'success', 'Compétition rouverte.');
  res.redirect(`/organisateur/competitions/${competition.id}`);
};

exports.supprimerCompetition = async (req, res) => {
  const competition = await competitionGeree(req, req.params.id);
  await Competition.supprimer(competition.id);
  flash(req, 'success', `Compétition « ${competition.nom} » supprimée.`);
  res.redirect('/organisateur');
};

/** BF-18 : suivi en temps réel d'une compétition. */
exports.afficherCompetition = async (req, res) => {
  const competition = await competitionGeree(req, req.params.id);
  const [defis, inscriptions, annonces, soumissions, classement] = await Promise.all([
    Defi.listerPourOrganisateur(competition.id),
    Inscription.listerParCompetition(competition.id),
    Annonce.listerParCompetition(competition.id),
    Soumission.dernieresParCompetition(competition.id),
    Resolution.classement(competition.id),
  ]);
  // Membres de chaque équipe inscrite (mode équipes)
  for (const i of inscriptions) {
    if (i.equipe_id) i.membres = await Equipe.membres(i.equipe_id);
  }
  res.render('orga/competition', {
    titre: competition.nom, competition, defis, inscriptions, annonces, soumissions, classement: classement.slice(0, 10),
  });
};

// ------------------------------------------------------------------ Défis (BF-15, BF-17)

function valeursDefi(body) {
  const publication = body.publication || 'brouillon';
  return {
    titre: texte(body.titre),
    enonce: texte(body.enonce),
    categorie_id: entier(body.categorie_id),
    difficulte: body.difficulte,
    points: entier(body.points),
    lien_ressource: texte(body.lien_ressource),
    publication,
    publie: publication !== 'brouillon',
    date_publication: publication === 'programmee' && body.date_publication ? new Date(body.date_publication) : null,
  };
}

function erreursPublication(valeurs) {
  if (valeurs.publication === 'programmee' && !(valeurs.date_publication && !Number.isNaN(+valeurs.date_publication))) {
    return ['Indiquez la date de publication programmée.'];
  }
  if (valeurs.lien_ressource && !/^https?:\/\//i.test(valeurs.lien_ressource)) {
    return ['Le lien de ressource doit commencer par http:// ou https://.'];
  }
  return [];
}

exports.formulaireNouveauDefi = async (req, res) => {
  const competition = await competitionGeree(req, req.params.id);
  res.render('orga/defi_form', {
    titre: 'Nouveau défi', competition, defi: { difficulte: 'FACILE', publication: 'brouillon' },
    categories: await Categorie.lister(), indices: [], fichiers: [],
  });
};

exports.creerDefi = async (req, res) => {
  const competition = await competitionGeree(req, req.params.id);
  const valeurs = valeursDefi(req.body);
  const flag = texte(req.body.flag);
  const erreurs = [...validerDefi(valeurs, { flagObligatoire: true, flag }), ...erreursPublication(valeurs)];
  if (erreurs.length) {
    await supprimerFichiersTelecharges(req.files);
    return res.status(400).render('orga/defi_form', {
      titre: 'Nouveau défi', competition, defi: valeurs, categories: await Categorie.lister(), indices: [], fichiers: [], erreurs,
    });
  }
  const { sel, empreinte } = preparerFlag(flag);
  const id = await Defi.creer({ ...valeurs, competition_id: competition.id, sel, empreinte_flag: empreinte });
  for (const f of req.files || []) await FichierDefi.ajouter(id, f.originalname, f.filename);
  await publierDefisProgrammes(); // notifie tout de suite si le défi est déjà visible
  flash(req, 'success', 'Défi créé. Vous pouvez maintenant ajouter des indices.');
  res.redirect(`/organisateur/defis/${id}/modifier`);
};

exports.formulaireModifierDefi = async (req, res) => {
  const { defi, competition } = await defiGere(req, req.params.id);
  defi.publication = !defi.publie ? 'brouillon' : (defi.date_publication ? 'programmee' : 'maintenant');
  const [categories, indices, fichiers] = await Promise.all([
    Categorie.lister(), Indice.listerParDefi(defi.id), FichierDefi.listerParDefi(defi.id),
  ]);
  res.render('orga/defi_form', { titre: 'Modifier le défi', competition, defi, categories, indices, fichiers });
};

exports.modifierDefi = async (req, res) => {
  const { defi, competition } = await defiGere(req, req.params.id);
  const valeurs = valeursDefi(req.body);
  const erreurs = [...validerDefi(valeurs, { flagObligatoire: false }), ...erreursPublication(valeurs)];
  if (erreurs.length) {
    await supprimerFichiersTelecharges(req.files);
    const [categories, indices, fichiers] = await Promise.all([
      Categorie.lister(), Indice.listerParDefi(defi.id), FichierDefi.listerParDefi(defi.id),
    ]);
    return res.status(400).render('orga/defi_form', {
      titre: 'Modifier le défi', competition, defi: { ...defi, ...valeurs }, categories, indices, fichiers, erreurs,
    });
  }
  await Defi.modifier(defi.id, valeurs);
  const nouveauFlag = texte(req.body.flag);
  if (nouveauFlag) {
    const { sel, empreinte } = preparerFlag(nouveauFlag);
    await Defi.modifierFlag(defi.id, empreinte, sel);
  }
  for (const f of req.files || []) await FichierDefi.ajouter(defi.id, f.originalname, f.filename);
  await publierDefisProgrammes();
  flash(req, 'success', 'Défi enregistré.');
  res.redirect(`/organisateur/defis/${defi.id}/modifier`);
};

exports.basculerDefi = async (req, res) => {
  const { defi, competition } = await defiGere(req, req.params.id);
  await Defi.basculerActif(defi.id);
  flash(req, 'success', `Défi « ${defi.titre} » ${defi.actif ? 'désactivé' : 'réactivé'}.`);
  res.redirect(`/organisateur/competitions/${competition.id}`);
};

exports.supprimerDefi = async (req, res) => {
  const { defi, competition } = await defiGere(req, req.params.id);
  const fichiers = await FichierDefi.listerParDefi(defi.id);
  const chemins = [];
  for (const f of fichiers) chemins.push((await FichierDefi.trouverParId(f.id)).chemin);
  await Defi.supprimer(defi.id);
  await Promise.all(chemins.map((c) => fs.unlink(path.join(DOSSIER_UPLOADS, path.basename(c))).catch(() => {})));
  flash(req, 'success', `Défi « ${defi.titre} » supprimé.`);
  res.redirect(`/organisateur/competitions/${competition.id}`);
};

exports.supprimerFichier = async (req, res) => {
  const fichier = await FichierDefi.trouverParId(entier(req.params.id));
  if (!fichier) throw erreurHttp(404, 'Fichier introuvable.');
  await defiGere(req, fichier.defi_id);
  await FichierDefi.supprimer(fichier.id);
  await fs.unlink(path.join(DOSSIER_UPLOADS, path.basename(fichier.chemin))).catch(() => {});
  flash(req, 'success', 'Fichier supprimé.');
  res.redirect(`/organisateur/defis/${fichier.defi_id}/modifier`);
};

// ------------------------------------------------------------------ Indices (BF-16)

exports.ajouterIndice = async (req, res) => {
  const { defi } = await defiGere(req, req.params.id);
  const texteIndice = texte(req.body.texte);
  const cout = entier(req.body.cout, -1);
  if (!texteIndice || cout < 0 || cout > defi.points) {
    flash(req, 'danger', `L'indice doit avoir un texte et un coût entre 0 et ${defi.points} points.`);
  } else {
    await Indice.creer(defi.id, texteIndice, cout);
    flash(req, 'success', 'Indice ajouté.');
  }
  res.redirect(`/organisateur/defis/${defi.id}/modifier`);
};

exports.supprimerIndice = async (req, res) => {
  const indice = await Indice.trouverParId(entier(req.params.id));
  if (!indice) throw erreurHttp(404, 'Indice introuvable.');
  await defiGere(req, indice.defi_id);
  await Indice.supprimer(indice.id);
  flash(req, 'success', 'Indice supprimé.');
  res.redirect(`/organisateur/defis/${indice.defi_id}/modifier`);
};

// ------------------------------------------------------------------ Modération (BF-19, RG-8)

exports.changerStatutInscription = async (req, res) => {
  const inscription = await Inscription.trouverParId(entier(req.params.id));
  if (!inscription) throw erreurHttp(404, 'Inscription introuvable.');
  const competition = await competitionGeree(req, inscription.competition_id);
  const statut = req.body.statut;
  const motif = texte(req.body.motif).slice(0, 255);
  if (!['VALIDEE', 'SUSPENDUE', 'DISQUALIFIEE'].includes(statut)) throw erreurHttp(400, 'Statut invalide.');
  if (statut !== 'VALIDEE' && !motif) {
    flash(req, 'danger', 'Le motif est obligatoire pour une suspension ou une disqualification.');
    return res.redirect(`/organisateur/competitions/${competition.id}#inscriptions`);
  }
  await Inscription.changerStatut(inscription.id, statut, motif);

  // Notification des personnes concernées
  const ids = inscription.equipe_id
    ? (await Equipe.membres(inscription.equipe_id)).map((m) => m.id)
    : [inscription.utilisateur_id];
  const libelles = { VALIDEE: 'validée', SUSPENDUE: 'suspendue', DISQUALIFIEE: 'disqualifiée' };
  await notifierUtilisateurs(ids, {
    competitionId: competition.id,
    type: 'MODERATION',
    message: `Votre participation à « ${competition.nom} » a été ${libelles[statut]}${motif ? ' : ' + motif : ''}.`,
    lien: `/competitions/${competition.id}`,
  });
  flash(req, 'success', `Participation ${libelles[statut]}.`);
  res.redirect(`/organisateur/competitions/${competition.id}#inscriptions`);
};

// ------------------------------------------------------------------ Annonces (BF-20)

exports.publierAnnonce = async (req, res) => {
  const competition = await competitionGeree(req, req.params.id);
  const titre = texte(req.body.titre).slice(0, 150);
  const message = texte(req.body.message);
  if (!titre || !message) {
    flash(req, 'danger', "Le titre et le message de l'annonce sont obligatoires.");
    return res.redirect(`/organisateur/competitions/${competition.id}#annonces`);
  }
  await Annonce.creer({ competitionId: competition.id, auteurId: req.session.utilisateur.id, titre, message });
  const n = await notifierCompetition(competition.id, {
    type: 'ANNONCE', message: `Annonce : ${titre}`, lien: `/competitions/${competition.id}`,
  });
  flash(req, 'success', `Annonce publiée (${n} participant(s) notifié(s)).`);
  res.redirect(`/organisateur/competitions/${competition.id}#annonces`);
};

exports.supprimerAnnonce = async (req, res) => {
  const annonce = await Annonce.trouverParId(entier(req.params.id));
  if (!annonce) throw erreurHttp(404, 'Annonce introuvable.');
  await competitionGeree(req, annonce.competition_id);
  await Annonce.supprimer(annonce.id);
  flash(req, 'success', 'Annonce supprimée.');
  res.redirect(`/organisateur/competitions/${annonce.competition_id}#annonces`);
};
