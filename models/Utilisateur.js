/**
 * Modèle Utilisateur : accès à la table « utilisateur ».
 */
const db = require('../config/db');

const COLONNES_PUBLIQUES = 'id, nom, prenom, email, role, statut, date_inscription';

const Utilisateur = {
  trouverParId(id) {
    return db.queryOne(`SELECT ${COLONNES_PUBLIQUES} FROM utilisateur WHERE id = ?`, [id]);
  },

  /** Inclut l'empreinte du mot de passe : à n'utiliser que pour l'authentification. */
  trouverParEmailAvecMotDePasse(email) {
    return db.queryOne('SELECT * FROM utilisateur WHERE email = ?', [email]);
  },

  trouverAvecMotDePasse(id) {
    return db.queryOne('SELECT * FROM utilisateur WHERE id = ?', [id]);
  },

  async creer({ nom, prenom, email, motDePasseHache, role = 'PARTICIPANT' }) {
    const r = await db.query(
      'INSERT INTO utilisateur (nom, prenom, email, mot_de_passe, role, charte_acceptee) VALUES (?, ?, ?, ?, ?, 1)',
      [nom, prenom, email, motDePasseHache, role]
    );
    return r.insertId;
  },

  modifierProfil(id, { nom, prenom, email }) {
    return db.query('UPDATE utilisateur SET nom = ?, prenom = ?, email = ? WHERE id = ?', [nom, prenom, email, id]);
  },

  modifierMotDePasse(id, motDePasseHache) {
    return db.query(
      'UPDATE utilisateur SET mot_de_passe = ?, reset_token = NULL, reset_expire = NULL WHERE id = ?',
      [motDePasseHache, id]
    );
  },

  enregistrerJetonReinitialisation(id, empreinteJeton, expiration) {
    return db.query('UPDATE utilisateur SET reset_token = ?, reset_expire = ? WHERE id = ?', [empreinteJeton, expiration, id]);
  },

  trouverParJetonReinitialisation(empreinteJeton) {
    return db.queryOne(
      'SELECT id, email FROM utilisateur WHERE reset_token = ? AND reset_expire > NOW()',
      [empreinteJeton]
    );
  },

  // ---- Administration (BF-21, BF-22) ----
  lister(recherche = '') {
    const motif = `%${recherche}%`;
    return db.query(
      `SELECT ${COLONNES_PUBLIQUES} FROM utilisateur
       WHERE nom LIKE ? OR prenom LIKE ? OR email LIKE ?
       ORDER BY date_inscription DESC`,
      [motif, motif, motif]
    );
  },

  modifierParAdmin(id, { nom, prenom, email, role, statut }) {
    return db.query(
      'UPDATE utilisateur SET nom = ?, prenom = ?, email = ?, role = ?, statut = ? WHERE id = ?',
      [nom, prenom, email, role, statut, id]
    );
  },

  supprimer(id) {
    return db.query('DELETE FROM utilisateur WHERE id = ?', [id]);
  },
};

module.exports = Utilisateur;
