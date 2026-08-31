const express = require('express');
const User = require('../models/User');
const { requireAuth } = require('../middleware/auth');
const { logAudit } = require('../middleware/audit');

const router = express.Router();
router.use(requireAuth);

router.get('/me', (req, res) => {
  res.json({ user: req.user });
});

// Only non-sensitive, self-editable fields. Role, nationalId, family and
// status can never be changed through this route.
router.patch('/me', async (req, res, next) => {
  try {
    const allowed = ['phone', 'profileImageUrl', 'university', 'faculty', 'yearOrGrade'];
    for (const field of allowed) {
      if (req.body[field] !== undefined) req.user[field] = req.body[field];
    }
    await req.user.save();
    await logAudit(req, { action: 'profile.update', entityType: 'User', entityId: req.user._id });
    res.json({ user: req.user });
  } catch (err) {
    next(err);
  }
});

router.post('/change-password', async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Both current and new password are required.', errorAr: 'يرجى إدخال كلمة المرور الحالية والجديدة.' });
    }
    const ok = await req.user.comparePassword(currentPassword);
    if (!ok) {
      return res.status(401).json({ error: 'Current password is incorrect.', errorAr: 'كلمة المرور الحالية غير صحيحة.' });
    }
    await req.user.setPassword(newPassword);
    await req.user.save();
    await logAudit(req, { action: 'profile.change_password', entityType: 'User', entityId: req.user._id });
    res.json({ message: 'Password updated.', messageAr: 'تم تحديث كلمة المرور.' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
