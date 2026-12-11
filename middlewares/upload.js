/**
 * Configuration de multer pour les fichiers joints aux défis (BF-15).
 * Les fichiers sont renommés aléatoirement et stockés dans /uploads,
 * qui n'est PAS servi publiquement : le téléchargement passe par une route
 * qui vérifie les droits (défi publié, utilisateur connecté).
 */
const multer = require('multer');
const path = require('path');
const crypto = require('crypto');

const EXTENSIONS_INTERDITES = ['.exe', '.bat', '.cmd', '.sh', '.php', '.js', '.html', '.htm'];

const stockage = multer.diskStorage({
  destination: path.join(__dirname, '..', 'uploads'),
  filename: (req, fichier, cb) => {
    const ext = path.extname(fichier.originalname).toLowerCase();
    cb(null, crypto.randomBytes(16).toString('hex') + ext);
  },
});

const upload = multer({
  storage: stockage,
  limits: { fileSize: 10 * 1024 * 1024, files: 5 }, // 10 Mo par fichier, 5 fichiers max
  fileFilter: (req, fichier, cb) => {
    const ext = path.extname(fichier.originalname).toLowerCase();
    if (EXTENSIONS_INTERDITES.includes(ext)) {
      return cb(Object.assign(new Error(`Type de fichier non autorisé : ${ext}`), { status: 400 }));
    }
    cb(null, true);
  },
});

module.exports = upload;
