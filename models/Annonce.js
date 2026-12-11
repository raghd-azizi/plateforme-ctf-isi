/**
 * Modèle Annonce : messages publiés par l'organisateur (BF-20).
 */
const db = require('../config/db');

module.exports = {
  listerParCompetition(competitionId) {
    return db.query(
      `SELECT a.*, CONCAT(u.prenom, ' ', u.nom) AS auteur FROM annonce a
       JOIN utilisateur u ON u.id = a.auteur_id
       WHERE a.competition_id = ? ORDER BY a.date_publication DESC`,
      [competitionId]
    );
  },

  async creer({ competitionId, auteurId, titre, message }) {
    const r = await db.query(
      'INSERT INTO annonce (competition_id, auteur_id, titre, message) VALUES (?, ?, ?, ?)',
      [competitionId, auteurId, titre, message]
    );
    return r.insertId;
  },

  trouverParId(id) {
    return db.queryOne('SELECT * FROM annonce WHERE id = ?', [id]);
  },

  supprimer(id) {
    return db.query('DELETE FROM annonce WHERE id = ?', [id]);
  },
};
