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

// ---------- PASSWORD RESET (self-service for every user role) ----------
router.post('/password/forgot', async (req, res, next) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const genericResponse = {
      message: 'If an account exists, a reset link has been sent to its email address.',
      messageAr: 'إذا كان هناك حساب بهذا البريد، فسيتم إرسال رابط إعادة تعيين كلمة المرور إليه.',
    };

    if (!validator.isEmail(email)) {
      // Keep the response generic and do not reveal account existence.
      return res.json(genericResponse);
    }

    const user = await User.findOne({ email });
    if (!user) return res.json(genericResponse);

    const { raw, hash } = generateOpaqueToken();
    const expiresMinutes = Number(process.env.RESET_TOKEN_EXPIRES_MIN || 30);
    const expiresAt = new Date(Date.now() + expiresMinutes * 60000);

    // Invalidate older unused reset links for this user so only the latest
    // requested link remains usable.
    await PasswordRecoveryRequest.updateMany(
      { user: user._id, status: 'PENDING', requiresApproval: false },
      { $set: { status: 'EXPIRED', expiresAt: new Date() } }
    );

    await PasswordRecoveryRequest.create({
      user: user._id,
      tokenHash: hash,
      expiresAt,
      requiresApproval: false,
      status: 'PENDING',
    });

    const resetLink = `${process.env.CLIENT_URL}/reset-password?token=${raw}&uid=${user._id}`;

    try {
      await sendEmail({
        to: user.email,
        subject: 'OSRTY | إعادة تعيين كلمة المرور',
        text: [
          `مرحبًا ${user.fullName}،`,
          '',
          'تلقينا طلبًا لإعادة تعيين كلمة مرور حسابك في OSRTY.',
          `استخدم الرابط التالي لإعادة تعيين كلمة المرور: ${resetLink}`,
          '',
          `صلاحية الرابط: ${expiresMinutes} دقيقة.`,
          'إذا لم تطلب إعادة التعيين، يمكنك تجاهل هذه الرسالة.',
        ].join('\n'),
        html: `
          <div dir="rtl" style="font-family:Arial,sans-serif;line-height:1.8;max-width:640px;margin:auto">
            <h2 style="color:#1F3A5F">OSRTY</h2>
            <p>مرحبًا ${user.fullName}،</p>
            <p>تلقينا طلبًا لإعادة تعيين كلمة مرور حسابك.</p>
            <p><a href="${resetLink}" style="display:inline-block;padding:12px 18px;background:#1F3A5F;color:#fff;text-decoration:none;border-radius:8px">إعادة تعيين كلمة المرور</a></p>
            <p>صلاحية الرابط <strong>${expiresMinutes} دقيقة</strong>، ولن يمكن استخدام الرابط بعد إتمام إعادة التعيين.</p>
            <p style="color:#666">إذا لم تطلب إعادة التعيين، فتجاهل هذه الرسالة.</p>
          </div>
        `,
      });
      return res.json(genericResponse);
    } catch (emailError) {
      req.log?.error?.(emailError);
      console.error('[password-reset] email send failed:', emailError.message);
      await PasswordRecoveryRequest.updateOne({ tokenHash: hash }, { $set: { status: 'EXPIRED', expiresAt: new Date() } });
      return res.status(503).json({
        error: 'Password reset email is temporarily unavailable.',
        errorAr: 'خدمة البريد الإلكتروني لإعادة تعيين كلمة المرور غير متاحة مؤقتًا. حاول مرة أخرى لاحقًا.',
      });
    }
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

    if (String(newPassword).length < 8) {
      return res.status(400).json({
        error: 'Password must be at least 8 characters.',
        errorAr: 'كلمة المرور يجب أن تكون 8 أحرف على الأقل.',
      });
    }

    const tokenHash = hashOpaqueToken(token);
    const record = await PasswordRecoveryRequest.findOne({
      user: uid,
      tokenHash,
      status: 'PENDING',
      requiresApproval: false,
      expiresAt: { $gt: new Date() },
    });

    if (!record) {
      return res.status(400).json({ error: 'Invalid or expired reset link.', errorAr: 'رابط إعادة التعيين غير صالح أو منتهي.' });
    }

    const user = await User.findById(uid);
    if (!user) return res.status(404).json({ error: 'User not found.', errorAr: 'المستخدم غير موجود.' });

    await user.setPassword(newPassword);
    await user.save();

    record.status = 'USED';
    record.usedAt = new Date();
    await record.save();

    await logAudit(req, { action: 'password.reset', entityType: 'User', entityId: user._id });

    // Invalidate any other outstanding reset requests for the same user.
    await PasswordRecoveryRequest.updateMany(
      { user: user._id, status: 'PENDING' },
      { $set: { status: 'EXPIRED', expiresAt: new Date() } }
    );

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
