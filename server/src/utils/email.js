const nodemailer = require('nodemailer');

let transporter = null;

function getTransporter() {
  if (transporter) return transporter;
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT || 587),
    secure: process.env.SMTP_SECURE === 'true',
    auth: process.env.SMTP_USER
      ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
      : undefined,
  });
  return transporter;
}

// Sends an email, or just logs it if EMAIL_DRY_RUN=true (default for local dev).
async function sendEmail({ to, subject, html, text }) {
  if (process.env.EMAIL_DRY_RUN === 'true' || !process.env.SMTP_HOST) {
    console.log('\n----- [email:dry-run] -----');
    console.log('to:', to);
    console.log('subject:', subject);
    console.log(text || html);
    console.log('----------------------------\n');
    return { dryRun: true };
  }

  const info = await getTransporter().sendMail({
    from: process.env.SMTP_FROM || 'OSRTY <no-reply@osrty.app>',
    to,
    subject,
    html,
    text,
  });
  return info;
}

module.exports = { sendEmail };
