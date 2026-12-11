/**
 * Modèle Parametre : paramètres globaux de la plateforme (BF-25).
 */
const db = require('../config/db');

const PAR_DEFAUT = { taille_max_equipe: 4, max_tentatives: 10, delai_tentatives_sec: 10 };

const Parametre = {
  async lire() {
    const p = await db.queryOne('SELECT taille_max_equipe, max_tentatives, delai_tentatives_sec FROM parametre WHERE id = 1');
    return p || PAR_DEFAUT;
  },

  modifier({ taille_max_equipe, max_tentatives, delai_tentatives_sec }) {
    return db.query(
      `INSERT INTO parametre (id, taille_max_equipe, max_tentatives, delai_tentatives_sec) VALUES (1, ?, ?, ?)
       ON DUPLICATE KEY UPDATE taille_max_equipe = VALUES(taille_max_equipe),
         max_tentatives = VALUES(max_tentatives), delai_tentatives_sec = VALUES(delai_tentatives_sec)`,
      [taille_max_equipe, max_tentatives, delai_tentatives_sec]
    );
  },
};

module.exports = Parametre;
