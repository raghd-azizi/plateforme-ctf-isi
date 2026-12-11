/**
 * Modèle Resolution : défis résolus et classement (BF-11, RG-1, RG-6, RG-8).
 */
const db = require('../config/db');
const { trierClassement } = require('../services/scoreService');

const Resolution = {
  async estResolu(defiId, cle) {
    const r = await db.queryOne('SELECT id FROM resolution WHERE defi_id = ? AND concurrent_cle = ?', [defiId, cle]);
    return Boolean(r);
  },

  /**
   * Crée la résolution. La contrainte UNIQUE (defi_id, concurrent_cle) garantit RG-1
   * même si deux soumissions correctes arrivent en même temps.
   * @returns {{ creee: boolean, premierSang: boolean }}
   */
  async creer({ defiId, competitionId, utilisateurId, equipeId, cle, points }) {
    let r;
    try {
      r = await db.query(
        `INSERT INTO resolution (defi_id, competition_id, utilisateur_id, equipe_id, concurrent_cle, points_obtenus)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [defiId, competitionId, utilisateurId, equipeId || null, cle, points]
      );
    } catch (err) {
      if (err.code === 'ER_DUP_ENTRY') return { creee: false, premierSang: false };
      throw err;
    }
    // Premier sang : la résolution créée est la plus ancienne du défi
    const premiere = await db.queryOne('SELECT MIN(id) AS id FROM resolution WHERE defi_id = ?', [defiId]);
    const premierSang = premiere.id === r.insertId;
    if (premierSang) await db.query('UPDATE resolution SET premier_sang = 1 WHERE id = ?', [r.insertId]);
    return { creee: true, premierSang };
  },

  /**
   * Classement par concurrent (participant en mode individuel, équipe en mode équipes).
   * Les disqualifiés sont retirés (RG-8). Tri selon RG-6.
   */
  async classement(competitionId) {
    const lignes = await db.query(
      `SELECT i.concurrent_cle, i.equipe_id, i.utilisateur_id,
              COALESCE(e.nom, CONCAT(u.prenom, ' ', u.nom)) AS nom,
              agg.points, agg.nb_resolus, agg.derniere_resolution
       FROM inscription i
       LEFT JOIN equipe e ON e.id = i.equipe_id
       LEFT JOIN utilisateur u ON u.id = i.utilisateur_id
       JOIN (SELECT concurrent_cle, SUM(points_obtenus) AS points, COUNT(*) AS nb_resolus,
                    MAX(date_heure) AS derniere_resolution
             FROM resolution WHERE competition_id = ? GROUP BY concurrent_cle) agg
         ON agg.concurrent_cle = i.concurrent_cle
       WHERE i.competition_id = ? AND i.statut <> 'DISQUALIFIEE'`,
      [competitionId, competitionId]
    );
    return trierClassement(lignes);
  },

  /** En mode équipes : classement individuel (contribution de chaque membre). */
  async classementParticipants(competitionId) {
    const lignes = await db.query(
      `SELECT r.utilisateur_id, CONCAT(u.prenom, ' ', u.nom) AS nom, MAX(e.nom) AS equipe,
              SUM(r.points_obtenus) AS points, COUNT(*) AS nb_resolus, MAX(r.date_heure) AS derniere_resolution
       FROM resolution r JOIN utilisateur u ON u.id = r.utilisateur_id
       LEFT JOIN equipe e ON e.id = r.equipe_id
       JOIN inscription i ON i.competition_id = r.competition_id AND i.concurrent_cle = r.concurrent_cle
       WHERE r.competition_id = ? AND i.statut <> 'DISQUALIFIEE'
       GROUP BY r.utilisateur_id, u.prenom, u.nom`,
      [competitionId]
    );
    return trierClassement(lignes);
  },

  /** BF-12 : progression d'un utilisateur (défis résolus, points, catégories). */
  async progression(utilisateurId) {
    const resolus = await db.query(
      `SELECT r.date_heure, r.points_obtenus, r.premier_sang, d.titre AS defi, d.id AS defi_id,
              c.nom AS competition, cat.libelle AS categorie
       FROM resolution r JOIN defi d ON d.id = r.defi_id
       JOIN competition c ON c.id = r.competition_id
       JOIN categorie cat ON cat.id = d.categorie_id
       WHERE r.utilisateur_id = ? ORDER BY r.date_heure DESC`,
      [utilisateurId]
    );
    const parCategorie = {};
    let total = 0;
    for (const r of resolus) {
      total += r.points_obtenus;
      parCategorie[r.categorie] = (parCategorie[r.categorie] || 0) + 1;
    }
    return { resolus, total, parCategorie };
  },
};

module.exports = Resolution;
