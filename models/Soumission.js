/**
 * Modèle Soumission : journal de toutes les tentatives (BF-12, BF-18, RG-3).
 */
const db = require('../config/db');

const Soumission = {
  enregistrer({ defiId, utilisateurId, equipeId, cle, flagHache, correcte, ip }) {
    return db.query(
      `INSERT INTO soumission (defi_id, utilisateur_id, equipe_id, concurrent_cle, flag_hache, correcte, adresse_ip)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [defiId, utilisateurId, equipeId || null, cle, flagHache, correcte ? 1 : 0, ip || null]
    );
  },

  /** RG-3 : nombre de tentatives du concurrent et date de la dernière tentative de l'utilisateur. */
  async etatTentatives(defiId, cle, utilisateurId) {
    const n = await db.queryOne(
      'SELECT COUNT(*) AS nb FROM soumission WHERE defi_id = ? AND concurrent_cle = ?',
      [defiId, cle]
    );
    const d = await db.queryOne(
      'SELECT MAX(date_heure) AS derniere FROM soumission WHERE defi_id = ? AND utilisateur_id = ?',
      [defiId, utilisateurId]
    );
    return { nbTentatives: Number(n.nb), derniereTentative: d.derniere };
  },

  /** BF-12 : historique des soumissions d'un utilisateur. */
  historique(utilisateurId) {
    return db.query(
      `SELECT s.date_heure, s.correcte, d.titre AS defi, d.id AS defi_id, d.points,
              c.nom AS competition, cat.libelle AS categorie
       FROM soumission s JOIN defi d ON d.id = s.defi_id
       JOIN competition c ON c.id = d.competition_id
       JOIN categorie cat ON cat.id = d.categorie_id
       WHERE s.utilisateur_id = ? ORDER BY s.date_heure DESC LIMIT 200`,
      [utilisateurId]
    );
  },

  /** BF-18 : dernières soumissions d'une compétition (sans le flag). */
  dernieresParCompetition(competitionId) {
    return db.query(
      `SELECT s.date_heure, s.correcte, s.adresse_ip, d.titre AS defi,
              CONCAT(u.prenom, ' ', u.nom) AS participant, e.nom AS equipe
       FROM soumission s JOIN defi d ON d.id = s.defi_id
       JOIN utilisateur u ON u.id = s.utilisateur_id
       LEFT JOIN equipe e ON e.id = s.equipe_id
       WHERE d.competition_id = ? ORDER BY s.date_heure DESC LIMIT 100`,
      [competitionId]
    );
  },

  /** BF-24 : toutes les soumissions d'une compétition, pour l'export CSV. */
  exporterParCompetition(competitionId) {
    return db.query(
      `SELECT s.id, s.date_heure, d.titre AS defi, CONCAT(u.prenom, ' ', u.nom) AS participant,
              u.email, e.nom AS equipe, s.correcte, s.adresse_ip
       FROM soumission s JOIN defi d ON d.id = s.defi_id
       JOIN utilisateur u ON u.id = s.utilisateur_id
       LEFT JOIN equipe e ON e.id = s.equipe_id
       WHERE d.competition_id = ? ORDER BY s.date_heure`,
      [competitionId]
    );
  },
};

module.exports = Soumission;
