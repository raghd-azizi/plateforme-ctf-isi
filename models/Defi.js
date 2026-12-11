/**
 * Modèle Defi (BF-07, BF-08, BF-15, BF-17, RG-5, RG-7).
 * Les colonnes empreinte_flag et sel ne sont JAMAIS sélectionnées pour
 * les pages participant : le flag n'est jamais transmis au navigateur.
 */
const db = require('../config/db');

/** RG-7 : condition SQL d'un défi visible par les participants. */
const VISIBLE = `d.actif = 1 AND d.publie = 1 AND (d.date_publication IS NULL OR d.date_publication <= NOW())`;

const COLONNES_PUBLIQUES = `d.id, d.competition_id, d.categorie_id, d.titre, d.enonce, d.difficulte,
  d.points, d.lien_ressource, d.date_publication, cat.libelle AS categorie`;

const Defi = {
  VISIBLE,

  /**
   * Liste des défis visibles d'une compétition, avec l'état « résolu » du concurrent.
   * filtres : { categorie, difficulte, etat ('resolu' | 'non_resolu'), tri ('points' | 'categorie') }
   */
  listerPourParticipant(competitionId, cle, filtres = {}) {
    const conditions = ['d.competition_id = ?', VISIBLE];
    const params = [cle, competitionId];
    if (filtres.categorie) { conditions.push('d.categorie_id = ?'); params.push(filtres.categorie); }
    if (['FACILE', 'MOYEN', 'DIFFICILE'].includes(filtres.difficulte)) {
      conditions.push('d.difficulte = ?'); params.push(filtres.difficulte);
    }
    let having = '';
    if (filtres.etat === 'resolu') having = 'HAVING resolu = 1';
    if (filtres.etat === 'non_resolu') having = 'HAVING resolu = 0';
    const ordre = filtres.tri === 'categorie' ? 'cat.libelle, d.points' : 'd.points, d.titre';

    return db.query(
      `SELECT ${COLONNES_PUBLIQUES},
        (SELECT COUNT(*) FROM resolution r WHERE r.defi_id = d.id) AS nb_resolutions,
        EXISTS(SELECT 1 FROM resolution r WHERE r.defi_id = d.id AND r.concurrent_cle = ?) AS resolu
       FROM defi d JOIN categorie cat ON cat.id = d.categorie_id
       WHERE ${conditions.join(' AND ')}
       ${having}
       ORDER BY ${ordre}`,
      params
    );
  },

  /** Défi visible (pour la page participant), sans flag. */
  trouverVisible(id) {
    return db.queryOne(
      `SELECT ${COLONNES_PUBLIQUES} FROM defi d JOIN categorie cat ON cat.id = d.categorie_id
       WHERE d.id = ? AND ${VISIBLE}`,
      [id]
    );
  },

  /** Défi complet (avec empreinte et sel) : usage serveur uniquement. */
  trouverPourVerification(id) {
    return db.queryOne(`SELECT d.* FROM defi d WHERE d.id = ? AND ${VISIBLE}`, [id]);
  },

  /** Défi pour l'organisateur (tous états), sans le flag. */
  trouverPourOrganisateur(id) {
    return db.queryOne(
      `SELECT ${COLONNES_PUBLIQUES}, d.actif, d.publie, d.notifie FROM defi d
       JOIN categorie cat ON cat.id = d.categorie_id WHERE d.id = ?`,
      [id]
    );
  },

  /** BF-18 : défis d'une compétition avec statistiques. */
  listerPourOrganisateur(competitionId) {
    return db.query(
      `SELECT ${COLONNES_PUBLIQUES}, d.actif, d.publie,
        (SELECT COUNT(*) FROM soumission s WHERE s.defi_id = d.id) AS nb_soumissions,
        (SELECT COUNT(*) FROM soumission s WHERE s.defi_id = d.id AND s.correcte = 1) AS nb_correctes,
        (SELECT COUNT(*) FROM resolution r WHERE r.defi_id = d.id) AS nb_resolutions,
        (SELECT COALESCE(e.nom, CONCAT(u.prenom, ' ', u.nom)) FROM resolution r
           JOIN utilisateur u ON u.id = r.utilisateur_id LEFT JOIN equipe e ON e.id = r.equipe_id
           WHERE r.defi_id = d.id AND r.premier_sang = 1 LIMIT 1) AS premier_sang
       FROM defi d JOIN categorie cat ON cat.id = d.categorie_id
       WHERE d.competition_id = ? ORDER BY d.points, d.titre`,
      [competitionId]
    );
  },

  async creer(d) {
    const r = await db.query(
      `INSERT INTO defi (competition_id, categorie_id, titre, enonce, difficulte, points,
         empreinte_flag, sel, lien_ressource, publie, date_publication)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [d.competition_id, d.categorie_id, d.titre, d.enonce, d.difficulte, d.points,
        d.empreinte_flag, d.sel, d.lien_ressource || null, d.publie ? 1 : 0, d.date_publication || null]
    );
    return r.insertId;
  },

  modifier(id, d) {
    return db.query(
      `UPDATE defi SET categorie_id = ?, titre = ?, enonce = ?, difficulte = ?, points = ?,
         lien_ressource = ?, publie = ?, date_publication = ? WHERE id = ?`,
      [d.categorie_id, d.titre, d.enonce, d.difficulte, d.points, d.lien_ressource || null,
        d.publie ? 1 : 0, d.date_publication || null, id]
    );
  },

  modifierFlag(id, empreinte, sel) {
    return db.query('UPDATE defi SET empreinte_flag = ?, sel = ? WHERE id = ?', [empreinte, sel, id]);
  },

  basculerActif(id) {
    return db.query('UPDATE defi SET actif = 1 - actif WHERE id = ?', [id]);
  },

  supprimer(id) {
    return db.query('DELETE FROM defi WHERE id = ?', [id]);
  },

  /** Défis devenus visibles dont les participants n'ont pas encore été notifiés. */
  listerANotifier() {
    return db.query(`SELECT d.id, d.titre, d.competition_id FROM defi d WHERE d.notifie = 0 AND ${VISIBLE}`);
  },

  marquerNotifie(id) {
    return db.query('UPDATE defi SET notifie = 1 WHERE id = ?', [id]);
  },
};

module.exports = Defi;
