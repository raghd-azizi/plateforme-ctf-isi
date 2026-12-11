# Plateforme web de compétitions CTF universitaires

Mini-projet — matière **Outils de travail collaboratif (Génie logiciel)**, ISI – Université Tunis El Manar
Réalisé par **Raghd AZIZI** et **Asma MRABET** (L2-CS) — Enseignante : Dr. Zakia ZOUAGHIA

Application web permettant d'organiser, de suivre et de participer à des compétitions CTF (Capture The Flag)
de façon automatisée, équitable et sécurisée : catalogue de défis, vérification automatique des flags,
classement en direct, équipes, indices, notifications, tableau de bord et export CSV.

---

## 1. Technologies

| Domaine | Choix |
|---|---|
| Serveur | Node.js (≥ 18) + Express 4 |
| Base de données | MySQL 8 / MariaDB (XAMPP), bibliothèque `mysql2` (requêtes préparées) |
| Vues | EJS + Bootstrap 5 + Chart.js |
| Sécurité | `bcryptjs`, `express-session`, `helmet`, `express-rate-limit`, jeton CSRF, SHA-256 salé pour les flags |
| Fichiers joints | `multer` |
| E-mails | `nodemailer` (simulés dans la console si aucun serveur SMTP n'est configuré) |
| Tests | testeur intégré de Node.js (`node --test`) |

> `bcryptjs` est la version JavaScript pure de bcrypt (même algorithme) : elle s'installe sans compilation sous Windows.

## 2. Organisation du code (patron MVC)

```
ctf-platform/
├── server.js               Point d'entrée (démarrage du serveur)
├── app.js                  Configuration Express : sécurité, sessions, routes, erreurs
├── config/db.js            Connexion MySQL (pool + requêtes préparées)
├── database/
│   ├── schema.sql          Tables, clés étrangères, contraintes UNIQUE, index
│   └── init.js             Création de la base + données de démonstration
├── routes/index.js         Table de toutes les routes (par acteur)
├── middlewares/            auth (rôles), csrf, limiteurs (anti-force brute), upload, variablesVues
├── controllers/            Logique métier : auth, profil, competition, defi, equipe, organisateur, admin
├── models/                 Accès aux données (une classe par table du diagramme de classes)
├── services/               Règles de gestion : flagService, scoreService, notificationService, validation…
├── utils/                  Outils : erreurs HTTP, export CSV, mise en forme
├── views/                  Pages EJS (partials, auth, participant, equipes, orga, admin)
├── public/                 CSS et JavaScript du navigateur
├── uploads/                Fichiers joints aux défis (non publics)
└── tests/                  Tests unitaires
```

## 3. Installation et lancement (Windows, Linux ou macOS)

**Prérequis :** [Node.js 18 ou plus](https://nodejs.org) et MySQL (par exemple via **XAMPP** : démarrer « MySQL » dans le panneau XAMPP).

```bash
# 1. Installer les dépendances
npm install

# 2. Créer le fichier de configuration
#    Windows : copy .env.example .env      Linux/macOS : cp .env.example .env
#    puis adapter DB_USER / DB_PASSWORD si nécessaire (XAMPP : root, mot de passe vide)

# 3. Créer la base et les données de démonstration
npm run init-db

# 4. Démarrer l'application
npm start
```

Ouvrir ensuite **http://localhost:3000**.

### Comptes de démonstration

| Rôle | E-mail | Mot de passe |
|---|---|---|
| Administrateur | admin@ctf.local | Admin@2026 |
| Organisateur | orga@ctf.local | Orga@2026 |
| Participant | raghd@ctf.local | Etudiant@2026 |
| Participant | asma@ctf.local | Etudiant@2026 |

### Flags des défis de démonstration (pour la présentation)

| Défi | Flag |
|---|---|
| Bienvenue | `CTF{bienvenue_isi}` |
| César | `CTF{cesar_est_facile}` |
| Base64 | `CTF{base64_nest_pas_du_chiffrement}` |
| OSINT : la devise | `CTF{liberte_dignite_justice}` |
| Robots (équipes) | `CTF{robots_txt}` |
| Métadonnées (équipes) | `CTF{exif_parle}` |

## 4. Correspondance avec le cahier des charges

| Besoin | Où dans le code |
|---|---|
| BF-01 Compétitions et classement public | `GET /competitions`, `GET /competitions/:id/classement` |
| BF-02 / BF-03 Inscription, connexion, mot de passe oublié | `controllers/authController.js` |
| BF-04 Profil | `GET/POST /profil` |
| BF-05 Équipes (code d'invitation) | `controllers/equipeController.js` |
| BF-06 Inscription à une compétition | `POST /competitions/:id/inscription` |
| BF-07 / BF-08 Défis, filtres, fichiers | `GET /competitions/:id`, `GET /defis/:id`, `GET /fichiers/:id` |
| BF-09 Soumission d'un flag | `defiController.soumettre` (suit le diagramme de séquence) |
| BF-10 Indices payants | `POST /defis/:id/indices/:indiceId` |
| BF-11 Classement en direct | `Resolution.classement` + actualisation automatique |
| BF-12 Historique et progression | `GET /historique` |
| BF-13 Notifications | `services/notificationService.js`, `GET /notifications` |
| BF-14 à BF-20 Organisateur | `controllers/organisateurController.js` (`/organisateur/...`) |
| BF-21 à BF-25 Administrateur | `controllers/adminController.js` (`/admin/...`) |
| RG-1 Pas de double comptage | contrainte `UNIQUE (defi_id, concurrent_cle)` sur `resolution` |
| RG-2 Période de compétition | `scoreService.competitionEnCours` |
| RG-3 Tentatives limitées + délai | `scoreService.controlerTentatives` + `express-rate-limit` |
| RG-4 Une équipe par compétition, taille max | clé primaire `membre_equipe (utilisateur_id, competition_id)` + contrôle de taille |
| RG-5 Flags hachés, jamais envoyés au navigateur | `services/flagService.js` (SHA-256 + sel, comparaison en temps constant) |
| RG-6 Score − indices, départage au temps | `scoreService.calculerScore`, `scoreService.trierClassement` |
| RG-7 Défi non publié invisible | condition `Defi.VISIBLE` |
| RG-8 Disqualifié retiré du classement | filtre `statut <> 'DISQUALIFIEE'` + refus de soumission |

## 5. Sécurité mise en œuvre

- Mots de passe hachés avec bcrypt ; flags hachés avec SHA-256 salé ; jetons de réinitialisation hachés.
- Sessions par cookie `HttpOnly`, `SameSite=Lax`, `Secure` en production ; identifiant régénéré à la connexion.
- Contrôle d'accès par rôle sur chaque route (`exigerConnexion`, `exigerRole`).
- Requêtes SQL préparées (anti-injection) ; échappement automatique des sorties EJS (anti-XSS).
- Jeton CSRF sur tous les formulaires ; en-têtes de sécurité et politique CSP via `helmet`.
- Limitation du débit sur la connexion et la soumission des flags (anti-force brute).
- Journalisation de toutes les soumissions (IP, date) pour la détection de la triche.
- Fichiers joints renommés aléatoirement, stockés hors du dossier public, téléchargés après contrôle des droits.
- Export CSV protégé contre l'injection de formules Excel.

## 6. Tests

```bash
npm test
```

Les tests unitaires (`tests/`) vérifient les règles de gestion : calcul du score (RG-6), départage (RG-6),
période (RG-2), tentatives (RG-3), hachage et vérification des flags (RG-5), validation des formulaires et export CSV.

## 7. Déploiement

- **Code source :** dépôt GitHub (fichier `.gitignore` fourni : `node_modules` et `.env` ne sont pas publiés).
- **Mise en ligne :** Render (service web Node.js, commande de démarrage `npm start`) avec une base MySQL
  hébergée séparément ; définir les variables de `.env.example` dans le tableau de bord, avec `NODE_ENV=production`.
- **Solution de secours :** exécution locale (XAMPP + Node.js) pour la démonstration.

> En production, remplacer le stockage des sessions en mémoire par un stockage persistant (par exemple `express-mysql-session`).
