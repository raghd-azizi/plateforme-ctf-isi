/**
 * Service de hachage et de vérification des flags (RG-5).
 * Le flag n'est jamais stocké en clair : on garde SHA-256(sel + flag).
 * La comparaison se fait en temps constant pour éviter les attaques temporelles.
 */
const crypto = require('crypto');

/** Normalise un flag saisi : supprime les espaces en début et fin. */
function normaliserFlag(flag) {
  return String(flag || '').trim();
}

/** Génère un sel aléatoire de 16 octets (32 caractères hexadécimaux). */
function genererSel() {
  return crypto.randomBytes(16).toString('hex');
}

/** Calcule l'empreinte SHA-256 (hexadécimal) du flag avec son sel. */
function hacherFlag(flag, sel) {
  return crypto.createHash('sha256').update(sel + normaliserFlag(flag), 'utf8').digest('hex');
}

/**
 * Prépare un flag pour l'enregistrement d'un défi.
 * @returns {{ sel: string, empreinte: string }}
 */
function preparerFlag(flag) {
  const sel = genererSel();
  return { sel, empreinte: hacherFlag(flag, sel) };
}

/**
 * Vérifie un flag soumis par rapport à l'empreinte enregistrée.
 * @returns {boolean} true si le flag est correct
 */
function verifierFlag(flagSoumis, sel, empreinteStockee) {
  const calcule = Buffer.from(hacherFlag(flagSoumis, sel), 'hex');
  const attendu = Buffer.from(String(empreinteStockee || ''), 'hex');
  if (calcule.length !== attendu.length) return false;
  return crypto.timingSafeEqual(calcule, attendu);
}

module.exports = { normaliserFlag, genererSel, hacherFlag, preparerFlag, verifierFlag };
