/**
 * Requêtes statistiques du tableau de bord administrateur (BF-23).
 */
const db = require('../config/db');

module.exports = {
  async compteurs() {
    return db.queryOne(
      `SELECT
        (SELECT COUNT(*) FROM utilisateur WHERE role = 'PARTICIPANT') AS participants,
        (SELECT COUNT(*) FROM equipe) AS equipes,
        (SELECT COUNT(*) FROM competition) AS competitions,
        (SELECT COUNT(*) FROM defi) AS defis,
        (SELECT COUNT(*) FROM soumission) AS soumissions,
        (SELECT COUNT(*) FROM resolution) AS resolutions`
    );
  },

  /** Défis triés par nombre de résolutions (les plus et les moins résolus). */
  defisParResolutions() {
    return db.query(
      `SELECT d.id, d.titre, c.nom AS competition, COUNT(r.id) AS nb_resolutions
       FROM defi d JOIN competition c ON c.id = d.competition_id
       LEFT JOIN resolution r ON r.defi_id = d.id
       GROUP BY d.id, d.titre, c.nom ORDER BY nb_resolutions DESC, d.titre`
    );
  },

  /** Soumissions par jour sur les 14 derniers jours. */
  soumissionsParJour() {
    return db.query(
      `SELECT DATE_FORMAT(date_heure, '%Y-%m-%d') AS jour, COUNT(*) AS total, SUM(correcte) AS correctes
       FROM soumission WHERE date_heure >= DATE_SUB(CURDATE(), INTERVAL 13 DAY)
       GROUP BY jour ORDER BY jour`
    );
  },

  /** Répartition des défis et des résolutions par catégorie. */
  repartitionCategories() {
    return db.query(
      `SELECT cat.libelle, COUNT(DISTINCT d.id) AS nb_defis, COUNT(r.id) AS nb_resolutions
       FROM categorie cat LEFT JOIN defi d ON d.categorie_id = cat.id
       LEFT JOIN resolution r ON r.defi_id = d.id
       GROUP BY cat.id, cat.libelle ORDER BY cat.libelle`
    );
  },
};
