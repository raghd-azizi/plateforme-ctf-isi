/**
 * Modèle Inscription : participation d'un participant ou d'une équipe
 * à une compétition (BF-06), avec modération (BF-19, RG-8).
 */
const db = require('../config/db');

const Inscription = {
  async inscrire({ competitionId, utilisateurId = null, equipeId = null, cle }) {
    const r = await db.query(
      'INSERT INTO inscription (competition_id, utilisateur_id, equipe_id, concurrent_cle) VALUES (?, ?, ?, ?)',
      [competitionId, utilisateurId, equipeId, cle]
    );
    return r.insertId;
  },

  trouver(competitionId, cle) {
    return db.queryOne('SELECT * FROM inscription WHERE competition_id = ? AND concurrent_cle = ?', [competitionId, cle]);
  },

  trouverParId(id) {
    return db.queryOne('SELECT * FROM inscription WHERE id = ?', [id]);
  },

  /** Inscriptions d'une compétition, avec le nom du concurrent. */
  listerParCompetition(competitionId) {
    return db.query(
      `SELECT i.*, COALESCE(e.nom, CONCAT(u.prenom, ' ', u.nom)) AS concurrent,
              u.email, (SELECT COUNT(*) FROM membre_equipe m WHERE m.equipe_id = i.equipe_id) AS nb_membres
       FROM inscription i
       LEFT JOIN utilisateur u ON u.id = i.utilisateur_id
       LEFT JOIN equipe e ON e.id = i.equipe_id
       WHERE i.competition_id = ? ORDER BY i.date_inscription`,
      [competitionId]
    );
  },

  changerStatut(id, statut, motif) {
    return db.query('UPDATE inscription SET statut = ?, motif = ? WHERE id = ?', [statut, motif || null, id]);
  },

  /**
   * Identifiants des utilisateurs concernés par une compétition (à notifier) :
   * participants inscrits individuellement + membres des équipes inscrites,
   * hors disqualifiés.
   */
  async utilisateursConcernes(competitionId) {
    const lignes = await db.query(
      `SELECT i.utilisateur_id AS id FROM inscription i
        WHERE i.competition_id = ? AND i.utilisateur_id IS NOT NULL AND i.statut <> 'DISQUALIFIEE'
       UNION
       SELECT m.utilisateur_id AS id FROM inscription i
        JOIN membre_equipe m ON m.equipe_id = i.equipe_id
        WHERE i.competition_id = ? AND i.statut <> 'DISQUALIFIEE'`,
      [competitionId, competitionId]
    );
    return lignes.map((l) => l.id);
  },
};

module.exports = Inscription;
