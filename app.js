/**
 * Configuration de l'application Express (patron MVC).
 * Ordre de traitement d'une requête :
 *   sécurité (helmet) → analyse du corps → session → jeton CSRF
 *   → variables communes des vues → routes → gestion des erreurs.
 */
require('dotenv').config();
const path = require('path');
const express = require('express');
const session = require('express-session');
const helmet = require('helmet');

const { genererJeton, verifierJetonSaufMultipart } = require('./middlewares/csrf');
const variablesVues = require('./middlewares/variablesVues');
const routes = require('./routes');

const app = express();
const enProduction = process.env.NODE_ENV === 'production';

// --- Moteur de vues EJS ---
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
// Fonctions de mise en forme utilisables dans toutes les vues
Object.assign(app.locals, require('./utils/format'));
// Valeurs par défaut (utiles si une erreur survient avant le middleware variablesVues)
Object.assign(app.locals, { utilisateur: null, flash: null, nbNotifications: 0, csrfToken: '', cheminActuel: '' });

// Derrière un proxy HTTPS (Render, etc.), nécessaire pour les cookies « secure »
if (enProduction) app.set('trust proxy', 1);

// --- En-têtes de sécurité HTTP (helmet) ---
app.use(helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", 'https://cdn.jsdelivr.net'],
      styleSrc: ["'self'", 'https://cdn.jsdelivr.net'],
      fontSrc: ["'self'", 'https://cdn.jsdelivr.net'],
      imgSrc: ["'self'", 'data:'],
      // En développement (http://localhost), ne pas forcer le passage en HTTPS
      upgradeInsecureRequests: enProduction ? [] : null,
    },
  },
}));

// --- Analyse du corps des requêtes ---
app.use(express.urlencoded({ extended: false, limit: '200kb' }));
app.use(express.json({ limit: '200kb' }));

// --- Fichiers statiques (CSS, JS) ---
app.use(express.static(path.join(__dirname, 'public')));

// --- Sessions (cookie HttpOnly) ---
app.use(session({
  name: 'ctf.sid',
  secret: process.env.SESSION_SECRET || 'secret-de-developpement-a-changer',
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    sameSite: 'lax',
    secure: enProduction,
    maxAge: 4 * 60 * 60 * 1000, // 4 heures
  },
}));

// --- CSRF + variables communes aux vues ---
app.use(genererJeton);
app.use(verifierJetonSaufMultipart);
app.use(variablesVues);

// --- Routes de l'application ---
app.use('/', routes);

// --- Page 404 ---
app.use((req, res) => {
  res.status(404).render('erreur', { titre: 'Page introuvable', code: 404, message: "La page demandée n'existe pas." });
});

// --- Gestion centralisée des erreurs (le service n'est pas interrompu) ---
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error('[ERREUR]', err);
  let code = err.status || 500;
  let message = code === 500 ? 'Une erreur interne est survenue. Réessayez plus tard.' : err.message;
  if (err.name === 'MulterError') { // erreurs d'envoi de fichiers
    code = 400;
    message = err.code === 'LIMIT_FILE_SIZE' ? 'Fichier trop volumineux (10 Mo maximum).' : "Envoi de fichiers refusé (5 fichiers maximum).";
  }
  res.status(code).render('erreur', { titre: 'Erreur', code, message });
});

module.exports = app;
