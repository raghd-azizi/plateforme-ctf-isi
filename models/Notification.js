/**
 * Modèle Notification : notifications dans l'application (BF-13).
 */
const db = require('../config/db');

const Notification = {
  async compterNonLues(utilisateurId) {
    const r = await db.queryOne('SELECT COUNT(*) AS n FROM notification WHERE utilisateur_id = ? AND lue = 0', [utilisateurId]);
    return Number(r.n);
  },

  lister(utilisateurId) {
    return db.query(
      'SELECT * FROM notification WHERE utilisateur_id = ? ORDER BY date DESC LIMIT 100',
      [utilisateurId]
    );
  },

  /** Crée la même notification pour plusieurs utilisateurs. */
  async creerPourPlusieurs(utilisateurIds, { competitionId = null, type, message, lien = null }) {
    for (const id of utilisateurIds) {
      await db.query(
        'INSERT INTO notification (utilisateur_id, competition_id, type, message, lien) VALUES (?, ?, ?, ?, ?)',
        [id, competitionId, type, message.slice(0, 255), lien]
      );
    }
  },

  marquerToutesLues(utilisateurId) {
    return db.query('UPDATE notification SET lue = 1 WHERE utilisateur_id = ?', [utilisateurId]);
  },
};

module.exports = Notification;
