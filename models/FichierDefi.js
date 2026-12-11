/**
 * Modèle FichierDefi : fichiers joints à un défi (BF-08, BF-15).
 */
const db = require('../config/db');

module.exports = {
  listerParDefi(defiId) {
    return db.query('SELECT id, defi_id, nom_original FROM fichier_defi WHERE defi_id = ? ORDER BY id', [defiId]);
  },

  trouverParId(id) {
    return db.queryOne('SELECT * FROM fichier_defi WHERE id = ?', [id]);
  },

  ajouter(defiId, nomOriginal, chemin) {
    return db.query('INSERT INTO fichier_defi (defi_id, nom_original, chemin) VALUES (?, ?, ?)', [defiId, nomOriginal, chemin]);
  },

  supprimer(id) {
    return db.query('DELETE FROM fichier_defi WHERE id = ?', [id]);
  },
};
