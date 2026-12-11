/**
 * Point d'entrée : démarre le serveur HTTP.
 *   npm start
 */
const app = require('./app');
const { publierDefisProgrammes } = require('./services/notificationService');

const PORT = Number(process.env.PORT) || 3000;

app.listen(PORT, () => {
  console.log(`Plateforme CTF démarrée : http://localhost:${PORT}`);
});

// BF-17 : chaque minute, notifie les participants des défis dont la date de
// publication programmée vient d'être atteinte.
setInterval(() => {
  publierDefisProgrammes().catch((err) => console.error('[PUBLICATION PROGRAMMÉE]', err.message));
}, 60 * 1000);
