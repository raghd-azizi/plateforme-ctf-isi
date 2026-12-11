/**
 * Génération de fichiers CSV (BF-24), lisibles par Excel en français
 * (séparateur « ; » et encodage UTF-8 avec BOM).
 */

function cellule(valeur) {
  if (valeur === null || valeur === undefined) return '';
  let texte = valeur instanceof Date ? valeur.toISOString().replace('T', ' ').slice(0, 19) : String(valeur);
  // Protection contre l'injection de formules dans Excel
  if (/^[=+\-@\t\r]/.test(texte)) texte = "'" + texte;
  return /[";\n\r]/.test(texte) ? '"' + texte.replace(/"/g, '""') + '"' : texte;
}

/**
 * @param {string[]} entetes  titres des colonnes
 * @param {Array<Array>} lignes  valeurs, dans l'ordre des en-têtes
 */
function versCsv(entetes, lignes) {
  const contenu = [entetes, ...lignes].map((l) => l.map(cellule).join(';')).join('\r\n');
  return '﻿' + contenu;
}

module.exports = { versCsv, cellule };
