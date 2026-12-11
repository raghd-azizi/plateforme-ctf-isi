/**
 * Connexion à MySQL via un pool de connexions (mysql2/promise).
 * Toutes les requêtes de l'application passent par db.query(sql, params)
 * avec des paramètres « ? » : ce sont des requêtes préparées,
 * ce qui protège contre les injections SQL.
 */
const mysql = require('mysql2/promise');

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT) || 3306,
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'ctf_platform',
  waitForConnections: true,
  connectionLimit: 10,
  dateStrings: false,
  timezone: 'local',
});

/**
 * Exécute une requête préparée et renvoie les lignes (SELECT)
 * ou le résultat (INSERT/UPDATE/DELETE).
 */
async function query(sql, params = []) {
  const [rows] = await pool.execute(sql, params);
  return rows;
}

/** Renvoie la première ligne d'un SELECT, ou null. */
async function queryOne(sql, params = []) {
  const rows = await query(sql, params);
  return rows[0] || null;
}

module.exports = { pool, query, queryOne };
