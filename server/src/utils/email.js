const nodemailer = require('nodemailer');

let transporter = null;

function emailDryRunEnabled() {
  // Never silently dry-run in production unless it is explicitly requested.
  return process.env.EMAIL_DRY_RUN === 'true' && process.env.NODE_ENV !== 'production';
}

function assertEmailConfiguration() {
  if (emailDryRunEnabled()) return;
  const missing = [];
  if (!process.env.SMTP_HOST) missing.push('SMTP_HOST');
  if (!process.env.SMTP_FROM) missing.push('SMTP_FROM');
  if (missing.length) {
    throw new Error(`Email service is not configured. Missing: ${missing.join(', ')}`);
  }
}

function getTransporter() {
  if (transporter) return transporter;
  assertEmailConfiguration();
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

async function sendEmail({ to, subject, html, text }) {
  if (emailDryRunEnabled()) {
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
