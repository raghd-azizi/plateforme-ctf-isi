/**
 * Initialisation de la base : création de la base, des tables (schema.sql)
 * et de données de démonstration.
 *   Utilisation : npm run init-db
 * ATTENTION : supprime et recrée toutes les tables.
 */
require('dotenv').config();
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const { preparerFlag } = require('../services/flagService');

async function main() {
  const nomBase = process.env.DB_NAME || 'ctf_platform';
  const connexion = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    multipleStatements: true,
  });

  console.log(`> Création de la base « ${nomBase} »…`);
  await connexion.query(`CREATE DATABASE IF NOT EXISTS \`${nomBase}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  await connexion.query(`USE \`${nomBase}\``);

  console.log('> Création des tables (schema.sql)…');
  const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  await connexion.query(schema);

  console.log('> Insertion des comptes de démonstration…');
  const comptes = [
    ['Admin', 'Plateforme', process.env.ADMIN_EMAIL || 'admin@ctf.local', process.env.ADMIN_PASSWORD || 'Admin@2026', 'ADMINISTRATEUR'],
    ['Zouaghia', 'Zakia', 'orga@ctf.local', 'Orga@2026', 'ORGANISATEUR'],
    ['Azizi', 'Raghd', 'raghd@ctf.local', 'Etudiant@2026', 'PARTICIPANT'],
    ['Mrabet', 'Asma', 'asma@ctf.local', 'Etudiant@2026', 'PARTICIPANT'],
  ];
  const ids = {};
  for (const [nom, prenom, email, mdp, role] of comptes) {
    const hash = await bcrypt.hash(mdp, 10);
    const [r] = await connexion.execute(
      'INSERT INTO utilisateur (nom, prenom, email, mot_de_passe, role, charte_acceptee) VALUES (?, ?, ?, ?, ?, 1)',
      [nom, prenom, email, hash, role]
    );
    ids[email] = r.insertId;
  }
  const orgaId = ids['orga@ctf.local'];

  console.log('> Insertion des compétitions et défis de démonstration…');
  const maintenant = new Date();
  const jour = 24 * 3600 * 1000;
  const [c1] = await connexion.execute(
    `INSERT INTO competition (nom, description, regles, date_debut, date_fin, mode, organisateur_id)
     VALUES (?, ?, ?, ?, ?, 'INDIVIDUEL', ?)`,
    ['CTF d\'initiation ISI 2026', 'Compétition d\'entraînement ouverte à tous les étudiants.',
     'Le partage de flags est interdit. Toute tentative de triche entraîne la disqualification.',
     new Date(maintenant - jour), new Date(+maintenant + 30 * jour), orgaId]
  );
  const [c2] = await connexion.execute(
    `INSERT INTO competition (nom, description, regles, date_debut, date_fin, mode, organisateur_id)
     VALUES (?, ?, ?, ?, ?, 'EQUIPE', ?)`,
    ['CTF inter-classes (équipes)', 'Compétition par équipes de 4 au maximum.',
     'Une seule équipe par participant.', new Date(maintenant - jour), new Date(+maintenant + 15 * jour), orgaId]
  );

  // [compétition, catégorie, titre, énoncé, difficulté, points, flag, indices]
  const defis = [
    [c1.insertId, 1, 'Bienvenue', 'Le flag est caché dans le code source de la page d\'accueil d\'un site fictif : CTF{bienvenue_isi}. (Défi de démonstration.)', 'FACILE', 50, 'CTF{bienvenue_isi}', [['Regardez attentivement l\'énoncé.', 10]]],
    [c1.insertId, 2, 'César', 'Déchiffrez : FWI{fhvdu_hvw_idfloh} (décalage inconnu).', 'FACILE', 100, 'CTF{cesar_est_facile}', [['Essayez un décalage de 3.', 30]]],
    [c1.insertId, 2, 'Base64', 'Décodez : Q1RGe2Jhc2U2NF9uZXN0X3Bhc19kdV9jaGlmZnJlbWVudH0=', 'FACILE', 100, 'CTF{base64_nest_pas_du_chiffrement}', []],
    [c1.insertId, 5, 'OSINT : la devise', 'Quelle est la devise de la République tunisienne ? Format : CTF{mot1_mot2_mot3} en minuscules, sans accents.', 'MOYEN', 200, 'CTF{liberte_dignite_justice}', [['Article 4 de la Constitution.', 50]]],
    [c2.insertId, 1, 'Robots', 'Les robots savent des choses que les humains ignorent. Flag : CTF{robots_txt} (démo).', 'FACILE', 100, 'CTF{robots_txt}', []],
    [c2.insertId, 3, 'Métadonnées', 'Un fichier image contient un flag dans ses métadonnées EXIF. Flag de démo : CTF{exif_parle}.', 'MOYEN', 250, 'CTF{exif_parle}', [['Utilisez exiftool.', 50]]],
  ];
  for (const [compId, catId, titre, enonce, diff, pts, flag, indices] of defis) {
    const { sel, empreinte } = preparerFlag(flag);
    const [d] = await connexion.execute(
      `INSERT INTO defi (competition_id, categorie_id, titre, enonce, difficulte, points, empreinte_flag, sel, publie)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      [compId, catId, titre, enonce, diff, pts, empreinte, sel]
    );
    for (const [texte, cout] of indices) {
      await connexion.execute('INSERT INTO indice (defi_id, texte, cout) VALUES (?, ?, ?)', [d.insertId, texte, cout]);
    }
  }

  await connexion.end();
  console.log('\n✔ Base initialisée.');
  console.log('  Administrateur :', process.env.ADMIN_EMAIL || 'admin@ctf.local', '/', process.env.ADMIN_PASSWORD || 'Admin@2026');
  console.log('  Organisateur   : orga@ctf.local / Orga@2026');
  console.log('  Participants   : raghd@ctf.local, asma@ctf.local / Etudiant@2026');
}

main().catch((err) => {
  console.error('✖ Erreur lors de l\'initialisation :', err.message);
  process.exit(1);
});
