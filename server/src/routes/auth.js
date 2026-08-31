const express = require('express');
const bcrypt = require('bcryptjs');
const validator = require('validator');

const User = require('../models/User');
const Family = require('../models/Family');
const FamilyRegistrationRequest = require('../models/FamilyRegistrationRequest');
const AdminRequest = require('../models/AdminRequest');
const PasswordRecoveryRequest = require('../models/PasswordRecoveryRequest');
const { signAuthToken, generateOpaqueToken, hashOpaqueToken } = require('../utils/tokens');
const { sendEmail } = require('../utils/email');
const { logAudit } = require('../middleware/audit');
const { requireAuth } = require('../middleware/auth');

// Attaches the family's name to a serialized user object, so the frontend
// navbar can show it without a second round-trip. Read-only convenience field.
async function withFamilyName(user) {
  const plain = user.toJSON ? user.toJSON() : user;
  if (!user.family) return plain;
  const family = await Family.findById(user.family).select('name');
  return { ...plain, familyName: family ? family.name : null };
}

const router = express.Router();

// ---------- LOGIN ----------
// Servants/Secretaries can log in with nationalId OR email + password.
// Admins/Super Admins log in with email + password.
router.post('/login', async (req, res, next) => {
  try {
    const { identifier, password } = req.body;
    if (!identifier || !password) {
      return res.status(400).json({ error: 'Identifier and password are required.', errorAr: 'يرجى إدخال بيانات الدخول.' });
    }

    const user = await User.findOne({
      $or: [{ email: identifier.toLowerCase() }, { nationalId: identifier }],
    });

    if (!user) {
      return res.status(401).json({ error: 'Invalid credentials.', errorAr: 'بيانات الدخول غير صحيحة.' });
    }
    if (user.status === 'PENDING_ACTIVATION') {
      return res.status(403).json({
        error: 'Account not activated yet. Check your email for the activation link.',
        errorAr: 'لم يتم تفعيل الحساب بعد. يرجى مراجعة بريدك الإلكتروني.',
      });
    }
    if (user.status === 'INACTIVE' || user.status === 'ARCHIVED') {
      return res.status(403).json({ error: 'This account is not active.', errorAr: 'هذا الحساب غير نشط.' });
    }

    const ok = await user.comparePassword(password);
    if (!ok) {
      return res.status(401).json({ error: 'Invalid credentials.', errorAr: 'بيانات الدخول غير صحيحة.' });
    }

    user.lastLoginAt = new Date();
    await user.save();

    const token = signAuthToken(user);
    await logAudit(req, { action: 'auth.login', entityType: 'User', entityId: user._id });

    res.json({ token, user: await withFamilyName(user) });
  } catch (err) {
    next(err);
  }
});

router.get('/me', requireAuth, async (req, res) => {
  res.json({ user: await withFamilyName(req.user) });
});

// ---------- FAMILY REGISTRATION REQUEST ("طلب إنشاء أسرة") ----------
router.post('/family-requests', async (req, res, next) => {
  try {
    const {
      applicantFullName,
      applicantNationalId,
      applicantPhone,
      applicantEmail,
      applicantNationalIdImageUrl,
      password,
      familyName,
      church,
      universities,
      faculties,
      targetYearsOrGroups,
      regularMeetingDay,
      regularMeetingStartTime,
      regularMeetingDurationMinutes,
      usualLocation,
    } = req.body;

    if (!applicantFullName || !applicantNationalId || !applicantPhone || !applicantEmail || !password) {
      return res.status(400).json({ error: 'Missing required applicant fields.', errorAr: 'يرجى إكمال بيانات مقدم الطلب.' });
    }
    if (!validator.isEmail(applicantEmail)) {
      return res.status(400).json({ error: 'Invalid email.', errorAr: 'البريد الإلكتروني غير صحيح.' });
    }
    if (!familyName || !church) {
      return res.status(400).json({ error: 'Missing required family fields.', errorAr: 'يرجى إكمال بيانات الأسرة.' });
    }

    const existingUser = await User.findOne({
      $or: [{ nationalId: applicantNationalId }, { email: applicantEmail.toLowerCase() }],
    });
    if (existingUser) {
      return res.status(409).json({
        error: 'A user with this national ID or email already exists.',
        errorAr: 'يوجد مستخدم بنفس الرقم القومي أو البريد الإلكتروني بالفعل.',
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const request = await FamilyRegistrationRequest.create({
      applicantFullName,
      applicantNationalId,
      applicantPhone,
      applicantEmail: applicantEmail.toLowerCase(),
      applicantNationalIdImageUrl,
      passwordHash,
      familyName,
      church,
      universities,
      faculties,
      targetYearsOrGroups,
      regularMeetingDay,
      regularMeetingStartTime,
      regularMeetingDurationMinutes,
      usualLocation,
    });

    await logAudit(req, { action: 'family_request.create', entityType: 'FamilyRegistrationRequest', entityId: request._id });

    res.status(201).json({
      message: 'Request submitted. You will be notified once an Admin reviews it.',
      messageAr: 'تم إرسال الطلب. سيتم إخطارك بمجرد مراجعته من قبل الإدارة.',
      requestId: request._id,
    });
  } catch (err) {
    next(err);
  }
});

// ---------- ADMIN ACCESS REQUEST ("طلب أن تصبح Admin") ----------
router.post('/admin-requests', async (req, res, next) => {
  try {
    const { fullName, nationalId, phone, email, nationalIdImageUrl, password, reason } = req.body;

    if (!fullName || !nationalId || !phone || !email || !password) {
      return res.status(400).json({ error: 'Missing required fields.', errorAr: 'يرجى إكمال البيانات المطلوبة.' });
    }

    const existingUser = await User.findOne({ $or: [{ nationalId }, { email: email.toLowerCase() }] });
    if (existingUser) {
      return res.status(409).json({
        error: 'A user with this national ID or email already exists.',
        errorAr: 'يوجد مستخدم بنفس الرقم القومي أو البريد الإلكتروني بالفعل.',
      });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const request = await AdminRequest.create({
      fullName,
      nationalId,
      phone,
      email: email.toLowerCase(),
      nationalIdImageUrl,
      passwordHash,
      reason,
    });

    await logAudit(req, { action: 'admin_request.create', entityType: 'AdminRequest', entityId: request._id });

    res.status(201).json({
      message: 'Admin access request submitted.',
      messageAr: 'تم إرسال طلب صلاحية الإدارة.',
      requestId: request._id,
    });
  } catch (err) {
    next(err);
  }
});

// ---------- PASSWORD RESET (self-service, for SECRETARY / SERVANT / ADMIN) ----------
router.post('/password/forgot', async (req, res, next) => {
  try {
    const { identifier } = req.body;
    const user = await User.findOne({
      $or: [{ email: (identifier || '').toLowerCase() }, { nationalId: identifier }],
    });

    // Always respond the same way to avoid leaking which accounts exist.
    const genericResponse = {
      message: 'If an account exists, a reset link has been sent.',
      messageAr: 'في حال وجود حساب، تم إرسال رابط إعادة تعيين كلمة المرور.',
    };
    if (!user) return res.json(genericResponse);

    const requiresApproval = user.role === 'SUPER_ADMIN';
    const { raw, hash } = generateOpaqueToken();
    const expiresAt = new Date(Date.now() + Number(process.env.RESET_TOKEN_EXPIRES_MIN || 30) * 60000);

    await PasswordRecoveryRequest.create({
      user: user._id,
      tokenHash: hash,
      expiresAt,
      requiresApproval,
      status: requiresApproval ? 'PENDING' : 'PENDING',
    });

    if (requiresApproval) {
      // A Super Admin's reset needs another Super Admin to approve first.
      // (See /admin/recovery-requests routes.)
      await logAudit(req, { action: 'password.recovery_requested_high_risk', entityType: 'User', entityId: user._id });
      return res.json(genericResponse);
    }

    const resetLink = `${process.env.CLIENT_URL}/reset-password?token=${raw}&uid=${user._id}`;
    await sendEmail({
      to: user.email,
      subject: 'OSRTY - Password reset',
      text: `Reset your password: ${resetLink}\nThis link expires in ${process.env.RESET_TOKEN_EXPIRES_MIN || 30} minutes.`,
    });

    res.json(genericResponse);
  } catch (err) {
    next(err);
  }
});

router.post('/password/reset', async (req, res, next) => {
  try {
    const { uid, token, newPassword } = req.body;
    if (!uid || !token || !newPassword) {
      return res.status(400).json({ error: 'Missing fields.', errorAr: 'بيانات ناقصة.' });
    }

    const tokenHash = hashOpaqueToken(token);
    const record = await PasswordRecoveryRequest.findOne({
      user: uid,
      tokenHash,
      status: { $in: ['PENDING', 'APPROVED'] },
      expiresAt: { $gt: new Date() },
    });

    if (!record) {
      return res.status(400).json({ error: 'Invalid or expired reset link.', errorAr: 'رابط إعادة التعيين غير صالح أو منتهي.' });
    }
    if (record.requiresApproval && record.status !== 'APPROVED') {
      return res.status(403).json({
        error: 'This reset requires Super Admin approval first.',
        errorAr: 'تتطلب إعادة التعيين موافقة أحد المشرفين العامين أولاً.',
      });
    }

    const user = await User.findById(uid);
    if (!user) return res.status(404).json({ error: 'User not found.' });

    await user.setPassword(newPassword);
    await user.save();

    record.status = 'USED';
    record.usedAt = new Date();
    await record.save();

    await logAudit(req, { action: 'password.reset', entityType: 'User', entityId: user._id });

    res.json({ message: 'Password updated. You can now log in.', messageAr: 'تم تحديث كلمة المرور. يمكنك الآن تسجيل الدخول.' });
  } catch (err) {
    next(err);
  }
});

// ---------- ACCOUNT ACTIVATION (servant sets password after Secretary adds them) ----------
router.post('/activate', async (req, res, next) => {
  try {
    const { uid, token, password } = req.body;
    const tokenHash = hashOpaqueToken(token);

    const record = await PasswordRecoveryRequest.findOne({
      user: uid,
      tokenHash,
      status: 'PENDING',
      expiresAt: { $gt: new Date() },
    });
    if (!record) {
      return res.status(400).json({ error: 'Invalid or expired activation link.', errorAr: 'رابط التفعيل غير صالح أو منتهي.' });
    }

    const user = await User.findById(uid);
    if (!user) return res.status(404).json({ error: 'User not found.' });

    await user.setPassword(password);
    user.status = 'ACTIVE';
    await user.save();

    record.status = 'USED';
    record.usedAt = new Date();
    await record.save();

    await logAudit(req, { action: 'account.activated', entityType: 'User', entityId: user._id });

    res.json({ message: 'Account activated. You can now log in.', messageAr: 'تم تفعيل الحساب. يمكنك الآن تسجيل الدخول.' });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
