/**
 * Modèle Equipe et MembreEquipe (BF-05, RG-4).
 */
const crypto = require('crypto');
const db = require('../config/db');

/** Code d'invitation de 8 caractères lisibles (sans 0/O ni 1/I). */
function genererCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const octets = crypto.randomBytes(8);
  return Array.from(octets, (o) => alphabet[o % alphabet.length]).join('');
}

const Equipe = {
  genererCode,

  /** Crée l'équipe et y ajoute le capitaine, dans une transaction. */
  async creer({ nom, competitionId, capitaineId }) {
    const connexion = await db.pool.getConnection();
    try {
      await connexion.beginTransaction();
      const [r] = await connexion.execute(
        'INSERT INTO equipe (nom, code_invitation, competition_id, capitaine_id) VALUES (?, ?, ?, ?)',
        [nom, genererCode(), competitionId, capitaineId]
      );
      await connexion.execute(
        'INSERT INTO membre_equipe (utilisateur_id, equipe_id, competition_id) VALUES (?, ?, ?)',
        [capitaineId, r.insertId, competitionId]
      );
      await connexion.commit();
      return r.insertId;
    } catch (err) {
      await connexion.rollback();
      throw err;
    } finally {
      connexion.release();
    }
  },

  trouverParId(id) {
    return db.queryOne('SELECT * FROM equipe WHERE id = ?', [id]);
  },

  trouverParCode(code) {
    return db.queryOne('SELECT * FROM equipe WHERE code_invitation = ?', [String(code || '').trim().toUpperCase()]);
  },

  /** Équipe de l'utilisateur pour une compétition (ou null). */
  equipeDeUtilisateur(utilisateurId, competitionId) {
    return db.queryOne(
      `SELECT e.* FROM equipe e JOIN membre_equipe m ON m.equipe_id = e.id
       WHERE m.utilisateur_id = ? AND m.competition_id = ?`,
      [utilisateurId, competitionId]
    );
  },

  /** Toutes les équipes de l'utilisateur, avec la compétition et les membres. */
  async listerPourUtilisateur(utilisateurId) {
    const equipes = await db.query(
      `SELECT e.*, c.nom AS competition, c.id AS competition_id
       FROM equipe e JOIN membre_equipe m ON m.equipe_id = e.id
       JOIN competition c ON c.id = e.competition_id
       WHERE m.utilisateur_id = ? ORDER BY e.date_creation DESC`,
      [utilisateurId]
    );
    for (const e of equipes) e.membres = await Equipe.membres(e.id);
    return equipes;
  },

  membres(equipeId) {
    return db.query(
      `SELECT u.id, u.nom, u.prenom, u.email, m.date_adhesion
       FROM membre_equipe m JOIN utilisateur u ON u.id = m.utilisateur_id
       WHERE m.equipe_id = ? ORDER BY m.date_adhesion`,
      [equipeId]
    );
  },

  async compterMembres(equipeId) {
    const r = await db.queryOne('SELECT COUNT(*) AS n FROM membre_equipe WHERE equipe_id = ?', [equipeId]);
    return r.n;
  },

  ajouterMembre(utilisateurId, equipe) {
    return db.query(
      'INSERT INTO membre_equipe (utilisateur_id, equipe_id, competition_id) VALUES (?, ?, ?)',
      [utilisateurId, equipe.id, equipe.competition_id]
    );
  },

  retirerMembre(utilisateurId, equipeId) {
    return db.query('DELETE FROM membre_equipe WHERE utilisateur_id = ? AND equipe_id = ?', [utilisateurId, equipeId]);
  },

  changerCapitaine(equipeId, nouveauCapitaineId) {
    return db.query('UPDATE equipe SET capitaine_id = ? WHERE id = ?', [nouveauCapitaineId, equipeId]);
  },

  supprimer(equipeId) {
    return db.query('DELETE FROM equipe WHERE id = ?', [equipeId]);
  },
};

module.exports = Equipe;
