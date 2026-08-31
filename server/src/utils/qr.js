const QRCode = require('qrcode');
const { v4: uuidv4 } = require('uuid');

// Generates a new opaque QR identity token. This is what gets embedded in
// the QR image - never the person's national ID or other personal data.
function newQrToken(prefix) {
  return `${prefix}_${uuidv4()}`;
}

// Renders a QR token as a PNG data URL the frontend can display directly.
async function renderQrDataUrl(token) {
  return QRCode.toDataURL(token, { margin: 1, width: 320 });
}

module.exports = { newQrToken, renderQrDataUrl };
