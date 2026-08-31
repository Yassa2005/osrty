const jwt = require('jsonwebtoken');
const crypto = require('crypto');

function signAuthToken(user) {
  return jwt.sign(
    {
      sub: user._id.toString(),
      role: user.role,
      familyId: user.family ? user.family.toString() : null,
    },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
}

function verifyAuthToken(token) {
  return jwt.verify(token, process.env.JWT_SECRET);
}

// Random opaque token for password reset / account activation links.
// Stored as a SHA-256 hash in the DB, raw value only ever sent to the user.
function generateOpaqueToken() {
  const raw = crypto.randomBytes(32).toString('hex');
  const hash = crypto.createHash('sha256').update(raw).digest('hex');
  return { raw, hash };
}

function hashOpaqueToken(raw) {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

module.exports = { signAuthToken, verifyAuthToken, generateOpaqueToken, hashOpaqueToken };
