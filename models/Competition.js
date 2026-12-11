/**
 * Modèle Competition (BF-01, BF-14).
 */
const db = require('../config/db');

const Competition = {
  /** Liste publique, avec l'état calculé : A_VENIR, EN_COURS ou TERMINEE. */
  listerPubliques() {
    return db.query(
      `SELECT c.*, CONCAT(u.prenom, ' ', u.nom) AS organisateur,
        CASE WHEN c.statut = 'CLOTUREE' OR c.date_fin < NOW() THEN 'TERMINEE'
             WHEN c.date_debut > NOW() THEN 'A_VENIR' ELSE 'EN_COURS' END AS etat,
        (SELECT COUNT(*) FROM inscription i WHERE i.competition_id = c.id) AS nb_inscrits
       FROM competition c JOIN utilisateur u ON u.id = c.organisateur_id
       ORDER BY c.date_debut DESC`
    );
  },

  trouverParId(id) {
    return db.queryOne(
      `SELECT c.*,
        CASE WHEN c.statut = 'CLOTUREE' OR c.date_fin < NOW() THEN 'TERMINEE'
             WHEN c.date_debut > NOW() THEN 'A_VENIR' ELSE 'EN_COURS' END AS etat
       FROM competition c WHERE c.id = ?`,
      [id]
    );
  },

  /** Compétitions gérées par un organisateur (toutes pour un administrateur). */
  listerPourOrganisateur(utilisateur) {
    const tous = utilisateur.role === 'ADMINISTRATEUR';
    return db.query(
      `SELECT c.*,
        (SELECT COUNT(*) FROM defi d WHERE d.competition_id = c.id) AS nb_defis,
        (SELECT COUNT(*) FROM inscription i WHERE i.competition_id = c.id) AS nb_inscrits
       FROM competition c ${tous ? '' : 'WHERE c.organisateur_id = ?'}
       ORDER BY c.date_debut DESC`,
      tous ? [] : [utilisateur.id]
    );
  },

  async creer(donnees, organisateurId) {
    const r = await db.query(
      `INSERT INTO competition (nom, description, regles, date_debut, date_fin, mode, organisateur_id)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [donnees.nom, donnees.description, donnees.regles, donnees.date_debut, donnees.date_fin, donnees.mode, organisateurId]
    );
    return r.insertId;
  },

  modifier(id, donnees) {
    return db.query(
      `UPDATE competition SET nom = ?, description = ?, regles = ?, date_debut = ?, date_fin = ?, mode = ?
       WHERE id = ?`,
      [donnees.nom, donnees.description, donnees.regles, donnees.date_debut, donnees.date_fin, donnees.mode, id]
    );
  },

  changerStatut(id, statut) {
    return db.query('UPDATE competition SET statut = ? WHERE id = ?', [statut, id]);
  },

  supprimer(id) {
    return db.query('DELETE FROM competition WHERE id = ?', [id]);
  },
};

module.exports = Competition;
