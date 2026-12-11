/**
 * Modèle Indice et IndiceUtilise (BF-10, BF-16).
 */
const db = require('../config/db');

const Indice = {
  listerParDefi(defiId) {
    return db.query('SELECT * FROM indice WHERE defi_id = ? ORDER BY cout, id', [defiId]);
  },

  /** Indices d'un défi pour un concurrent : le texte n'est révélé que si l'indice a été utilisé. */
  async listerPourConcurrent(defiId, cle) {
    const lignes = await db.query(
      `SELECT i.id, i.cout, i.texte,
         EXISTS(SELECT 1 FROM indice_utilise iu WHERE iu.indice_id = i.id AND iu.concurrent_cle = ?) AS utilise
       FROM indice i WHERE i.defi_id = ? ORDER BY i.cout, i.id`,
      [cle, defiId]
    );
    return lignes.map((l) => ({ ...l, texte: l.utilise ? l.texte : null }));
  },

  trouverParId(id) {
    return db.queryOne('SELECT * FROM indice WHERE id = ?', [id]);
  },

  async creer(defiId, texte, cout) {
    const r = await db.query('INSERT INTO indice (defi_id, texte, cout) VALUES (?, ?, ?)', [defiId, texte, cout]);
    return r.insertId;
  },

  supprimer(id) {
    return db.query('DELETE FROM indice WHERE id = ?', [id]);
  },

  /** Enregistre l'utilisation (ignorée si déjà utilisé grâce à la contrainte UNIQUE). */
  utiliser(indiceId, cle, utilisateurId) {
    return db.query(
      'INSERT IGNORE INTO indice_utilise (indice_id, concurrent_cle, utilisateur_id) VALUES (?, ?, ?)',
      [indiceId, cle, utilisateurId]
    );
  },

  /** Coûts des indices utilisés par un concurrent sur un défi (pour RG-6). */
  async coutsUtilises(defiId, cle) {
    const lignes = await db.query(
      `SELECT i.cout FROM indice_utilise iu JOIN indice i ON i.id = iu.indice_id
       WHERE i.defi_id = ? AND iu.concurrent_cle = ?`,
      [defiId, cle]
    );
    return lignes.map((l) => l.cout);
  },
};

module.exports = Indice;
