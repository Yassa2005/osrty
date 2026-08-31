const AuditLog = require('../models/AuditLog');

// Fire-and-forget audit write. Never throws into the request path -
// a failed audit write should never block the actual user action.
async function logAudit(req, { action, entityType, entityId, metadata }) {
  try {
    await AuditLog.create({
      actor: req.user ? req.user._id : null,
      actorRole: req.user ? req.user.role : 'ANONYMOUS',
      action,
      entityType,
      entityId,
      metadata,
      ip: req.ip,
      userAgent: req.headers['user-agent'],
    });
  } catch (err) {
    console.error('[audit] failed to write log', action, err.message);
  }
}

module.exports = { logAudit };
