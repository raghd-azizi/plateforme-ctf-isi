/**
 * Modèle Categorie (web, cryptographie, forensique, …).
 */
const db = require('../config/db');

module.exports = {
  lister() {
    return db.query('SELECT id, libelle FROM categorie ORDER BY libelle');
  },
};
