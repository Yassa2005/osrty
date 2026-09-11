const { verifyAuthToken } = require('../utils/tokens');
const User = require('../models/User');

async function requireAuth(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) {
      return res.status(401).json({ error: 'Not authenticated.', errorAr: 'يجب تسجيل الدخول.' });
    }

    const payload = verifyAuthToken(token);
    const user = await User.findById(payload.sub);
    if (!user || user.status === 'ARCHIVED') {
      return res.status(401).json({ error: 'Account not found or inactive.', errorAr: 'الحساب غير موجود أو غير نشط.' });
    }
    if (user.status === 'INACTIVE') {
      return res.status(403).json({ error: 'Account is deactivated.', errorAr: 'تم إيقاف هذا الحساب.' });
    }

    req.user = user;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired session.', errorAr: 'الجلسة غير صالحة أو منتهية.' });
  }
}

// Role-based authorization. Pass one or more allowed roles.
// SUPER_ADMIN can always do anything an ADMIN can (rule #34 in spec).
function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ error: 'Not authenticated.' });
    const effectiveRoles = new Set(roles);
    if (effectiveRoles.has('ADMIN')) effectiveRoles.add('SUPER_ADMIN');
    if (!effectiveRoles.has(req.user.role)) {
      return res.status(403).json({ error: 'You do not have permission to perform this action.', errorAr: 'لا تملك الصلاحية لتنفيذ هذا الإجراء.' });
    }
    next();
  };
}

function requireAdminPermission(permission) {
  return (req, res, next) => {
    if (req.user?.role === 'SUPER_ADMIN') return next();
    if (req.user?.role !== 'ADMIN') return res.status(403).json({ errorAr: 'هذه الصلاحية متاحة للإدارة فقط.' });
    const permissions = req.user.adminPermissions || {};
    if (permissions[permission] !== false) return next();
    return res.status(403).json({ error: 'This admin permission is disabled.', errorAr: 'هذه الصلاحية غير مفعلة لهذا المشرف.' });
  };
}

// Ensures a Secretary/Servant is only acting within their own family.
// (Admins bypass this - they operate cross-family through explicit :familyId params.)
function requireSameFamily(getFamilyId) {
  return (req, res, next) => {
    if (req.user.role === 'SUPER_ADMIN' || req.user.role === 'ADMIN') return next();

    const targetFamilyId = getFamilyId(req);
    if (!req.user.family || String(req.user.family) !== String(targetFamilyId)) {
      return res.status(403).json({
        error: 'You do not have access to this family.',
        errorAr: 'لا تملك صلاحية الوصول إلى هذه الأسرة.',
      });
    }
    next();
  };
}

module.exports = { requireAuth, requireRole, requireAdminPermission, requireSameFamily };
