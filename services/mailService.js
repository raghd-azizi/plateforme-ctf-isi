/**
 * Envoi d'e-mails avec Nodemailer.
 * Si SMTP_HOST n'est pas configuré (développement), l'e-mail est affiché
 * dans la console au lieu d'être envoyé.
 */
const nodemailer = require('nodemailer');

let transporteur = null;
if (process.env.SMTP_HOST) {
  transporteur = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 587,
    secure: Number(process.env.SMTP_PORT) === 465,
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD } : undefined,
  });
}

async function envoyerEmail({ a, sujet, texte }) {
  if (!transporteur) {
    console.log(`\n[E-MAIL simulé] À : ${a}\nSujet : ${sujet}\n${texte}\n`);
    return;
  }
  try {
    await transporteur.sendMail({ from: process.env.MAIL_FROM, to: a, subject: sujet, text: texte });
  } catch (err) {
    // Une panne SMTP ne doit pas interrompre le service
    console.error('[E-MAIL] Échec de l\'envoi :', err.message);
  }
}

module.exports = { envoyerEmail };
