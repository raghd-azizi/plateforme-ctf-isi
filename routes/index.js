/**
 * Table des routes de l'application.
 *   /                       accueil, compétitions, classements (public)
 *   /connexion, /inscription…  authentification
 *   /competitions, /defis, /equipes, /profil…  participant
 *   /organisateur/…         espace organisateur
 *   /admin/…                espace administrateur
 */
const express = require('express');
const { asyncHandler: a } = require('../utils/http');
const { exigerConnexion, exigerRole, exigerVisiteur } = require('../middlewares/auth');
const { limiteSoumission, limiteConnexion } = require('../middlewares/limiteurs');
const { verifierJeton } = require('../middlewares/csrf');
const upload = require('../middlewares/upload');

const auth = require('../controllers/authController');
const profil = require('../controllers/profilController');
const competitions = require('../controllers/competitionController');
const defis = require('../controllers/defiController');
const equipes = require('../controllers/equipeController');
const orga = require('../controllers/organisateurController');
const admin = require('../controllers/adminController');

const router = express.Router();

// ---------------------------------------------------------------- Visiteur (BF-01 à BF-03)
router.get('/', a(competitions.accueil));
router.get('/competitions', a(competitions.lister));
router.get('/competitions/:id', a(competitions.afficher));
router.get('/competitions/:id/classement', a(competitions.classement));

router.get('/connexion', exigerVisiteur, auth.afficherConnexion);
router.post('/connexion', exigerVisiteur, limiteConnexion, a(auth.connecter));
router.get('/inscription', exigerVisiteur, auth.afficherInscription);
router.post('/inscription', exigerVisiteur, limiteConnexion, a(auth.inscrire));
router.post('/deconnexion', auth.deconnecter);
router.get('/mot-de-passe-oublie', auth.afficherOubli);
router.post('/mot-de-passe-oublie', limiteConnexion, a(auth.demanderReinitialisation));
router.get('/reinitialiser/:jeton', a(auth.afficherReinitialisation));
router.post('/reinitialiser/:jeton', a(auth.reinitialiser));
router.get('/charte', (req, res) => res.render('charte', { titre: "Charte d'utilisation" }));

// ---------------------------------------------------------------- Participant (BF-04 à BF-13)
router.get('/profil', exigerConnexion, a(profil.afficherProfil));
router.post('/profil', exigerConnexion, a(profil.modifierProfil));
router.post('/profil/mot-de-passe', exigerConnexion, a(profil.changerMotDePasse));
router.get('/historique', exigerConnexion, a(profil.historique));
router.get('/notifications', exigerConnexion, a(profil.notifications));

router.get('/equipes', exigerConnexion, a(equipes.lister));
router.post('/equipes', exigerConnexion, a(equipes.creer));
router.post('/equipes/rejoindre', exigerConnexion, a(equipes.rejoindre));
router.post('/equipes/:id/quitter', exigerConnexion, a(equipes.quitter));

router.post('/competitions/:id/inscription', exigerConnexion, a(competitions.inscrire));

router.get('/defis/:id', exigerConnexion, a(defis.afficher));
router.post('/defis/:id/soumettre', exigerConnexion, limiteSoumission, a(defis.soumettre));
router.post('/defis/:id/indices/:indiceId', exigerConnexion, a(defis.utiliserIndice));
router.get('/fichiers/:id', exigerConnexion, a(defis.telechargerFichier));

// ---------------------------------------------------------------- Organisateur (BF-14 à BF-20)
const o = express.Router();
o.use(exigerRole('ORGANISATEUR'));
const avecFichiers = [upload.array('fichiers', 5), verifierJeton]; // multer puis CSRF

o.get('/', a(orga.tableauDeBord));
o.get('/competitions/nouvelle', a(orga.formulaireCompetition));
o.post('/competitions', a(orga.creerCompetition));
o.get('/competitions/:id', a(orga.afficherCompetition));
o.get('/competitions/:id/modifier', a(orga.formulaireCompetition));
o.post('/competitions/:id/modifier', a(orga.modifierCompetition));
o.post('/competitions/:id/cloturer', a(orga.cloturer));
o.post('/competitions/:id/rouvrir', a(orga.rouvrir));
o.post('/competitions/:id/supprimer', a(orga.supprimerCompetition));
o.post('/competitions/:id/annonces', a(orga.publierAnnonce));
o.post('/annonces/:id/supprimer', a(orga.supprimerAnnonce));
o.post('/inscriptions/:id/statut', a(orga.changerStatutInscription));

o.get('/competitions/:id/defis/nouveau', a(orga.formulaireNouveauDefi));
o.post('/competitions/:id/defis', ...avecFichiers, a(orga.creerDefi));
o.get('/defis/:id/modifier', a(orga.formulaireModifierDefi));
o.post('/defis/:id/modifier', ...avecFichiers, a(orga.modifierDefi));
o.post('/defis/:id/basculer', a(orga.basculerDefi));
o.post('/defis/:id/supprimer', a(orga.supprimerDefi));
o.post('/defis/:id/indices', a(orga.ajouterIndice));
o.post('/indices/:id/supprimer', a(orga.supprimerIndice));
o.post('/fichiers/:id/supprimer', a(orga.supprimerFichier));
router.use('/organisateur', o);

// ---------------------------------------------------------------- Administrateur (BF-21 à BF-25)
const ad = express.Router();
ad.use(exigerRole('ADMINISTRATEUR'));
ad.get('/', a(admin.tableauDeBord));
ad.get('/utilisateurs', a(admin.listerUtilisateurs));
ad.get('/utilisateurs/nouveau', a(admin.formulaireUtilisateur));
ad.post('/utilisateurs', a(admin.creerUtilisateur));
ad.get('/utilisateurs/:id/modifier', a(admin.formulaireUtilisateur));
ad.post('/utilisateurs/:id/modifier', a(admin.modifierUtilisateur));
ad.post('/utilisateurs/:id/supprimer', a(admin.supprimerUtilisateur));
ad.get('/competitions/:id/export/:type', a(admin.exporter));
ad.get('/parametres', a(admin.afficherParametres));
ad.post('/parametres', a(admin.modifierParametres));
router.use('/admin', ad);

module.exports = router;
