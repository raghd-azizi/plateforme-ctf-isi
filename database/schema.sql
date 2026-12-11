-- =====================================================================
--  Plateforme de compétitions CTF universitaires — Schéma MySQL
--  Correspond au diagramme de classes (partie Conception).
--
--  « concurrent_cle » identifie celui qui marque les points :
--     'U<id>' pour un participant en mode individuel,
--     'E<id>' pour une équipe en mode par équipes.
--  Cette clé permet des contraintes UNIQUE simples (RG-1, RG-4)
--  sans souffrir du comportement des valeurs NULL dans les index uniques.
-- =====================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

DROP TABLE IF EXISTS notification, annonce, resolution, soumission, indice_utilise,
  indice, fichier_defi, defi, inscription, membre_equipe, equipe, categorie,
  competition, parametre, utilisateur;

SET FOREIGN_KEY_CHECKS = 1;

-- ---------------------------------------------------------------------
CREATE TABLE utilisateur (
  id               INT AUTO_INCREMENT PRIMARY KEY,
  nom              VARCHAR(80)  NOT NULL,
  prenom           VARCHAR(80)  NOT NULL,
  email            VARCHAR(160) NOT NULL UNIQUE,
  mot_de_passe     VARCHAR(100) NOT NULL,             -- empreinte bcrypt
  role             ENUM('PARTICIPANT','ORGANISATEUR','ADMINISTRATEUR') NOT NULL DEFAULT 'PARTICIPANT',
  statut           ENUM('ACTIF','SUSPENDU') NOT NULL DEFAULT 'ACTIF',
  charte_acceptee  TINYINT(1) NOT NULL DEFAULT 0,
  reset_token      CHAR(64) NULL,                     -- empreinte SHA-256 du jeton
  reset_expire     DATETIME NULL,
  date_inscription DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------------------------------------------------------------------
-- BF-25 : paramètres globaux (une seule ligne, id = 1)
CREATE TABLE parametre (
  id                    TINYINT PRIMARY KEY,
  taille_max_equipe     INT NOT NULL DEFAULT 4,
  max_tentatives        INT NOT NULL DEFAULT 10,
  delai_tentatives_sec  INT NOT NULL DEFAULT 10
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
CREATE TABLE competition (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  nom             VARCHAR(150) NOT NULL,
  description     TEXT,
  regles          TEXT,
  date_debut      DATETIME NOT NULL,
  date_fin        DATETIME NOT NULL,
  mode            ENUM('INDIVIDUEL','EQUIPE') NOT NULL DEFAULT 'INDIVIDUEL',
  statut          ENUM('OUVERTE','CLOTUREE') NOT NULL DEFAULT 'OUVERTE',
  organisateur_id INT NOT NULL,
  date_creation   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_comp_orga FOREIGN KEY (organisateur_id) REFERENCES utilisateur(id),
  INDEX idx_comp_dates (date_debut, date_fin)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------------------------------------------------------------------
CREATE TABLE categorie (
  id      INT AUTO_INCREMENT PRIMARY KEY,
  libelle VARCHAR(60) NOT NULL UNIQUE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------------------------------------------------------------------
-- Une équipe est créée pour une compétition donnée.
CREATE TABLE equipe (
  id              INT AUTO_INCREMENT PRIMARY KEY,
  nom             VARCHAR(80) NOT NULL,
  code_invitation CHAR(8) NOT NULL UNIQUE,
  competition_id  INT NOT NULL,
  capitaine_id    INT NOT NULL,
  date_creation   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_eq_comp FOREIGN KEY (competition_id) REFERENCES competition(id) ON DELETE CASCADE,
  CONSTRAINT fk_eq_cap  FOREIGN KEY (capitaine_id)   REFERENCES utilisateur(id),
  UNIQUE KEY uq_eq_nom (competition_id, nom)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- RG-4 : un participant n'appartient qu'à une seule équipe par compétition
CREATE TABLE membre_equipe (
  utilisateur_id INT NOT NULL,
  equipe_id      INT NOT NULL,
  competition_id INT NOT NULL,
  date_adhesion  DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (utilisateur_id, competition_id),
  CONSTRAINT fk_me_user FOREIGN KEY (utilisateur_id) REFERENCES utilisateur(id) ON DELETE CASCADE,
  CONSTRAINT fk_me_eq   FOREIGN KEY (equipe_id)      REFERENCES equipe(id)      ON DELETE CASCADE,
  CONSTRAINT fk_me_comp FOREIGN KEY (competition_id) REFERENCES competition(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------------------------------------------------------------------
-- BF-06 / BF-19 / RG-8 : inscription d'un participant ou d'une équipe
CREATE TABLE inscription (
  id               INT AUTO_INCREMENT PRIMARY KEY,
  competition_id   INT NOT NULL,
  utilisateur_id   INT NULL,
  equipe_id        INT NULL,
  concurrent_cle   VARCHAR(20) NOT NULL,
  statut           ENUM('EN_ATTENTE','VALIDEE','SUSPENDUE','DISQUALIFIEE') NOT NULL DEFAULT 'VALIDEE',
  motif            VARCHAR(255) NULL,
  date_inscription DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_ins_comp FOREIGN KEY (competition_id) REFERENCES competition(id) ON DELETE CASCADE,
  CONSTRAINT fk_ins_user FOREIGN KEY (utilisateur_id) REFERENCES utilisateur(id) ON DELETE CASCADE,
  CONSTRAINT fk_ins_eq   FOREIGN KEY (equipe_id)      REFERENCES equipe(id)      ON DELETE CASCADE,
  UNIQUE KEY uq_ins (competition_id, concurrent_cle)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------------------------------------------------------------------
CREATE TABLE defi (
  id               INT AUTO_INCREMENT PRIMARY KEY,
  competition_id   INT NOT NULL,
  categorie_id     INT NOT NULL,
  titre            VARCHAR(150) NOT NULL,
  enonce           TEXT NOT NULL,
  difficulte       ENUM('FACILE','MOYEN','DIFFICILE') NOT NULL DEFAULT 'FACILE',
  points           INT NOT NULL,
  empreinte_flag   CHAR(64) NOT NULL,                 -- RG-5 : SHA-256(sel + flag)
  sel              CHAR(32) NOT NULL,
  lien_ressource   VARCHAR(255) NULL,
  actif            TINYINT(1) NOT NULL DEFAULT 1,     -- désactivation (BF-15)
  publie           TINYINT(1) NOT NULL DEFAULT 0,     -- RG-7
  date_publication DATETIME NULL,                     -- BF-17 : publication programmée
  notifie          TINYINT(1) NOT NULL DEFAULT 0,     -- participants déjà notifiés (BF-13)
  date_creation    DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_defi_comp FOREIGN KEY (competition_id) REFERENCES competition(id) ON DELETE CASCADE,
  CONSTRAINT fk_defi_cat  FOREIGN KEY (categorie_id)   REFERENCES categorie(id),
  CONSTRAINT ck_defi_points CHECK (points > 0),
  INDEX idx_defi_comp (competition_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE fichier_defi (
  id           INT AUTO_INCREMENT PRIMARY KEY,
  defi_id      INT NOT NULL,
  nom_original VARCHAR(255) NOT NULL,
  chemin       VARCHAR(255) NOT NULL,
  CONSTRAINT fk_fich_defi FOREIGN KEY (defi_id) REFERENCES defi(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE indice (
  id      INT AUTO_INCREMENT PRIMARY KEY,
  defi_id INT NOT NULL,
  texte   TEXT NOT NULL,
  cout    INT NOT NULL DEFAULT 0,
  CONSTRAINT fk_ind_defi FOREIGN KEY (defi_id) REFERENCES defi(id) ON DELETE CASCADE,
  CONSTRAINT ck_ind_cout CHECK (cout >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE indice_utilise (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  indice_id      INT NOT NULL,
  concurrent_cle VARCHAR(20) NOT NULL,
  utilisateur_id INT NOT NULL,
  date_utilisation DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_iu_ind  FOREIGN KEY (indice_id)      REFERENCES indice(id)      ON DELETE CASCADE,
  CONSTRAINT fk_iu_user FOREIGN KEY (utilisateur_id) REFERENCES utilisateur(id) ON DELETE CASCADE,
  UNIQUE KEY uq_iu (indice_id, concurrent_cle)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------------------------------------------------------------------
-- Journal de toutes les tentatives (traçabilité, détection de la triche)
CREATE TABLE soumission (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  defi_id        INT NOT NULL,
  utilisateur_id INT NOT NULL,
  equipe_id      INT NULL,
  concurrent_cle VARCHAR(20) NOT NULL,
  flag_hache     CHAR(64) NOT NULL,                   -- le flag soumis n'est pas gardé en clair
  correcte       TINYINT(1) NOT NULL,
  adresse_ip     VARCHAR(45) NULL,
  date_heure     DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT fk_sou_defi FOREIGN KEY (defi_id)        REFERENCES defi(id)        ON DELETE CASCADE,
  CONSTRAINT fk_sou_user FOREIGN KEY (utilisateur_id) REFERENCES utilisateur(id) ON DELETE CASCADE,
  INDEX idx_sou_conc (defi_id, concurrent_cle),
  INDEX idx_sou_date (date_heure)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- RG-1 : la contrainte UNIQUE empêche tout double comptage,
-- même en cas de soumissions simultanées.
CREATE TABLE resolution (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  defi_id        INT NOT NULL,
  competition_id INT NOT NULL,
  utilisateur_id INT NOT NULL,                        -- membre qui a trouvé le flag
  equipe_id      INT NULL,
  concurrent_cle VARCHAR(20) NOT NULL,
  points_obtenus INT NOT NULL,
  premier_sang   TINYINT(1) NOT NULL DEFAULT 0,
  date_heure     DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  CONSTRAINT fk_res_defi FOREIGN KEY (defi_id)        REFERENCES defi(id)        ON DELETE CASCADE,
  CONSTRAINT fk_res_comp FOREIGN KEY (competition_id) REFERENCES competition(id) ON DELETE CASCADE,
  CONSTRAINT fk_res_user FOREIGN KEY (utilisateur_id) REFERENCES utilisateur(id) ON DELETE CASCADE,
  UNIQUE KEY uq_resolution (defi_id, concurrent_cle),
  INDEX idx_res_comp (competition_id, concurrent_cle)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------------------------------------------------------------------
CREATE TABLE annonce (
  id               INT AUTO_INCREMENT PRIMARY KEY,
  competition_id   INT NOT NULL,
  auteur_id        INT NOT NULL,
  titre            VARCHAR(150) NOT NULL,
  message          TEXT NOT NULL,
  date_publication DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_ann_comp FOREIGN KEY (competition_id) REFERENCES competition(id) ON DELETE CASCADE,
  CONSTRAINT fk_ann_aut  FOREIGN KEY (auteur_id)      REFERENCES utilisateur(id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE notification (
  id             INT AUTO_INCREMENT PRIMARY KEY,
  utilisateur_id INT NOT NULL,
  competition_id INT NULL,
  type           ENUM('NOUVEAU_DEFI','ANNONCE','PREMIER_SANG','FIN_COMPETITION','MODERATION') NOT NULL,
  message        VARCHAR(255) NOT NULL,
  lien           VARCHAR(255) NULL,
  lue            TINYINT(1) NOT NULL DEFAULT 0,
  date           DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_not_user FOREIGN KEY (utilisateur_id) REFERENCES utilisateur(id) ON DELETE CASCADE,
  INDEX idx_not_user (utilisateur_id, lue)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------------------------------------------------------------------
-- Données de référence
INSERT INTO parametre (id, taille_max_equipe, max_tentatives, delai_tentatives_sec) VALUES (1, 4, 10, 10);
INSERT INTO categorie (libelle) VALUES
  ('Web'), ('Cryptographie'), ('Forensique'), ('Rétro-ingénierie'), ('OSINT'), ('Divers');
