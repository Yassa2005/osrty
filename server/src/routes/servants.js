const express = require('express');
const User = require('../models/User');
const FamilyMembership = require('../models/FamilyMembership');
const Family = require('../models/Family');
const Notification = require('../models/Notification');

const { requireAuth, requireRole } = require('../middleware/auth');
const { logAudit } = require('../middleware/audit');
const { sendEmail } = require('../utils/email');
const { newQrToken, renderQrDataUrl } = require('../utils/qr');
const { generateOpaqueToken } = require('../utils/tokens');
const PasswordRecoveryRequest = require('../models/PasswordRecoveryRequest');

async function issueActivationEmail(servant, family) {
  const { raw, hash } = generateOpaqueToken();
  await PasswordRecoveryRequest.deleteMany({
    user: servant._id,
    status: 'PENDING',
  });
  await PasswordRecoveryRequest.create({
    user: servant._id,
    tokenHash: hash,
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60000),
    requiresApproval: false,
    status: 'PENDING',
  });

  const activationLink = `${process.env.CLIENT_URL}/activate?uid=${servant._id}&token=${raw}`;
  await sendEmail({
    to: servant.email,
    subject: 'OSRTY - تفعيل حساب الخادم',
    text: `مرحبًا ${servant.fullName}\n\nتمت إضافتك كخادم في أسرة ${family.name}. أنشئ كلمة المرور الخاصة بك من الرابط التالي:\n${activationLink}\n\nالرابط صالح لمدة 7 أيام.`,
    html: `
      <div dir="rtl" style="font-family:Arial,sans-serif;line-height:1.7">
        <h2>مرحبًا ${servant.fullName}</h2>
        <p>تمت إضافتك كخادم في أسرة <strong>${family.name}</strong>.</p>
        <p>اضغط على الزر التالي لإنشاء كلمة المرور وتفعيل حسابك:</p>
        <p><a href="${activationLink}" style="display:inline-block;padding:10px 16px;background:#17324d;color:#fff;text-decoration:none;border-radius:8px">تفعيل الحساب</a></p>
        <p style="color:#666">الرابط صالح لمدة 7 أيام.</p>
      </div>
    `,
  });
  return activationLink;
}

const router = express.Router();
router.use(requireAuth);

// List servants in the caller's own family (secretary/servant) or a given family (admin).
router.get('/', async (req, res, next) => {
  try {
    const familyId = req.user.role === 'ADMIN' || req.user.role === 'SUPER_ADMIN'
      ? req.query.familyId
      : req.user.family;
    if (!familyId) return res.status(400).json({ error: 'familyId is required.' });

    const memberships = await FamilyMembership.find({ family: familyId, status: 'ACTIVE' })
      .populate('user', '-passwordHash')
      .sort({ createdAt: -1 });

    res.json({ servants: memberships.map((m) => ({ membership: m._id, roleInFamily: m.roleInFamily, ...m.user.toObject() })) });
  } catch (err) {
    next(err);
  }
});

// View a servant profile - Secretary can view servants in their family; the servant can view self; Admins can view any servant.
router.get('/:id/profile', async (req, res, next) => {
  try {
    const servant = await User.findOne({ _id: req.params.id, role: 'FAMILY_SERVANT' }).select('-passwordHash -nationalIdImageUrl');
    if (!servant) return res.status(404).json({ error: 'Servant not found.', errorAr: 'الخادم غير موجود.' });

    const isSelf = String(servant._id) === String(req.user._id);
    const isOwnSecretary = req.user.role === 'FAMILY_SECRETARY' && String(servant.family) === String(req.user.family);
    const isAdmin = req.user.role === 'ADMIN' || req.user.role === 'SUPER_ADMIN';
    if (!isSelf && !isOwnSecretary && !isAdmin) return res.status(403).json({ error: 'Not permitted.', errorAr: 'لا تملك صلاحية عرض هذا الملف.' });

    const family = await Family.findById(servant.family).select('name church regularMeetingDay regularMeetingStartTime');
    const membership = await FamilyMembership.findOne({ user: servant._id, family: servant.family }).sort({ createdAt: -1 });

    res.json({ servant, family, membership });
  } catch (err) {
    next(err);
  }
});


router.patch('/:id', async (req, res, next) => {
  try {
    const servant = await User.findOne({ _id: req.params.id, role: 'FAMILY_SERVANT' });
    if (!servant) return res.status(404).json({ errorAr: 'الخادم غير موجود.' });
    const isSelf = String(servant._id) === String(req.user._id);
    const isOwnSecretary = req.user.role === 'FAMILY_SECRETARY' && String(servant.family) === String(req.user.family);
    const isAdmin = req.user.role === 'ADMIN' || req.user.role === 'SUPER_ADMIN';
    if (!isSelf && !isOwnSecretary && !isAdmin) return res.status(403).json({ errorAr: 'لا تملك صلاحية تعديل هذا الخادم.' });
    const allowed = isSelf && !isOwnSecretary && !isAdmin
      ? ['phone', 'university', 'faculty', 'yearOrGrade', 'profileImageUrl']
      : ['fullName', 'phone', 'email', 'university', 'faculty', 'yearOrGrade', 'roleInFamily', 'profileImageUrl', 'status'];
    for (const key of allowed) if (req.body[key] !== undefined) servant[key] = req.body[key];
    await servant.save();
    await logAudit(req, { action: 'servant.update', entityType: 'User', entityId: servant._id });
    res.json({ servant });
  } catch (err) { next(err); }
});

// Add a servant - Secretary only, within their own family.
router.post('/', requireRole('FAMILY_SECRETARY'), async (req, res, next) => {
  try {
    const {
      fullName, nationalId, nationalIdImageUrl, phone, email,
      university, faculty, yearOrGrade, roleInFamily, profileImageUrl,
    } = req.body;

    if (!fullName || !nationalId || !phone || !email) {
      return res.status(400).json({ error: 'Missing required servant fields.', errorAr: 'يرجى إكمال بيانات الخادم.' });
    }

    // A servant identity is reusable after leaving a family, but never while an ACTIVE
    // family membership still exists. Match by both national ID and email so a moved
    // servant reuses the same User record instead of creating a duplicate account.
    const normalizedEmail = email.trim().toLowerCase();
    const existingByNationalId = await User.findOne({ nationalId });
    const existingByEmail = await User.findOne({ email: normalizedEmail });

    if (existingByNationalId && existingByEmail && String(existingByNationalId._id) !== String(existingByEmail._id)) {
      return res.status(409).json({
        error: 'National ID and email belong to different existing accounts.',
        errorAr: 'الرقم القومي والبريد الإلكتروني مرتبطان بحسابين مختلفين بالفعل.',
      });
    }

    const existingUser = existingByNationalId || existingByEmail;
    if (existingUser) {
      const activeMembership = await FamilyMembership.findOne({ user: existingUser._id, status: 'ACTIVE' });
      if (activeMembership) {
        const activeFamily = await Family.findById(activeMembership.family).select('name');
        return res.status(409).json({
          error: `This servant is already active in ${activeFamily?.name || 'another family'}.`,
          errorAr: `هذا الخادم مرتبط حاليًا بخدمة نشطة في ${activeFamily?.name || 'أسرة أخرى'}.`,
        });
      }
    }

    const family = await Family.findById(req.user.family);
    if (!family || !family.currentFamilyYear) {
      return res.status(400).json({ error: 'Family has no active service year.' });
    }

    let servant = existingUser;
    if (!servant) {
      servant = new User({
        fullName,
        nationalId,
        nationalIdImageUrl,
        phone,
        email: normalizedEmail,
        role: 'FAMILY_SERVANT',
        family: family._id,
        university,
        faculty,
        yearOrGrade,
        roleInFamily,
        profileImageUrl,
        qrToken: newQrToken('SRV'),
        status: 'PENDING_ACTIVATION',
      });
      await servant.setPassword(generateOpaqueToken().raw); // temp random password, replaced on activation
      await servant.save();
    } else {
      // Re-joining an existing account: attach it to the new family and require
      // activation again so the new family's invitation flow remains explicit.
      servant.fullName = fullName;
      servant.phone = phone;
      servant.email = normalizedEmail;
      servant.family = family._id;
      servant.university = university;
      servant.faculty = faculty;
      servant.yearOrGrade = yearOrGrade;
      servant.roleInFamily = roleInFamily;
      servant.profileImageUrl = profileImageUrl;
      servant.status = 'PENDING_ACTIVATION';
      await servant.setPassword(generateOpaqueToken().raw);
      await servant.save();
    }

    // If the servant is rejoining the same family/year after a previous removal,
    // reuse that inactive membership instead of violating the unique index.
    const existingInactiveMembership = await FamilyMembership.findOne({
      user: servant._id,
      family: family._id,
      familyYear: family.currentFamilyYear,
    });
    if (existingInactiveMembership) {
      existingInactiveMembership.status = 'ACTIVE';
      existingInactiveMembership.deactivatedAt = undefined;
      existingInactiveMembership.joinedAt = new Date();
      await existingInactiveMembership.save();
    } else {
      await FamilyMembership.create({
        user: servant._id,
        family: family._id,
        familyYear: family.currentFamilyYear,
        roleInFamily: 'SERVANT',
        status: 'ACTIVE',
      });
    }

    await FamilyMembership.findOneAndUpdate({
      user: servant._id,
      status: 'ACTIVE',
      family: { $ne: family._id },
    }, { $set: { status: 'INACTIVE', deactivatedAt: new Date() } });


    // Activation flow: servant sets their own password via emailed link.
    let emailSent = false;
    let emailWarning = '';
    try {
      await issueActivationEmail(servant, family);
      emailSent = true;
    } catch (emailErr) {
      console.error('[osrty-api] servant activation email failed:', emailErr.message);
      emailWarning = 'تمت إضافة الخادم، لكن تعذر إرسال بريد التفعيل. استخدم زر إعادة إرسال التفعيل بعد ضبط خدمة البريد.';
    }

    await Notification.create({
      user: servant._id,
      type: 'SERVANT_ACCOUNT_CREATED',
      title: `Welcome to ${family.name}`,
      body: 'Check your email to activate your account.',
    });

    await logAudit(req, { action: 'servant.add', entityType: 'User', entityId: servant._id, metadata: { familyId: family._id } });

    res.status(201).json({ message: emailSent ? 'Servant added. Activation email sent.' : 'Servant added, but activation email was not sent.', messageAr: emailSent ? 'تمت إضافة الخادم وإرسال رابط التفعيل بالبريد الإلكتروني.' : emailWarning, emailSent, servant });
  } catch (err) {
    next(err);
  }
});

// Resend activation link - Secretary only.
router.post('/:id/resend-activation', requireRole('FAMILY_SECRETARY'), async (req, res, next) => {
  try {
    const servant = await User.findOne({
      _id: req.params.id,
      family: req.user.family,
      role: 'FAMILY_SERVANT',
    });
    if (!servant) return res.status(404).json({ error: 'Servant not found.' });
    if (servant.status === 'ACTIVE') {
      return res.status(400).json({ error: 'This servant account is already active.', errorAr: 'حساب هذا الخادم مفعل بالفعل.' });
    }
    const family = await Family.findById(req.user.family);
    if (!family) return res.status(400).json({ error: 'Family not found.' });

    await issueActivationEmail(servant, family);
    await Notification.create({
      user: servant._id,
      type: 'SERVANT_ACCOUNT_ACTIVATION_RESENT',
      title: `Activation link resent for ${family.name}`,
      body: 'A new account activation link was sent to your email.',
    });
    await logAudit(req, { action: 'servant.activation_resend', entityType: 'User', entityId: servant._id, metadata: { familyId: family._id } });
    res.json({ message: 'Activation email sent again.', messageAr: 'تم إعادة إرسال رابط تفعيل الحساب.' });
  } catch (err) {
    next(err);
  }
});

// Deactivate a servant - Secretary only. Never deletes, only archives.
router.patch('/:id/deactivate', requireRole('FAMILY_SECRETARY'), async (req, res, next) => {
  try {
    const membership = await FamilyMembership.findOne({
      user: req.params.id,
      family: req.user.family,
      status: 'ACTIVE',
    });
    if (!membership) return res.status(404).json({ error: 'Active membership not found.' });

    membership.status = 'INACTIVE';
    membership.deactivatedAt = new Date();
    await membership.save();

    const servant = await User.findById(req.params.id);
    if (servant && String(servant.family) === String(req.user.family)) {
      servant.status = 'INACTIVE';
      await servant.save();
    }

    await logAudit(req, { action: 'servant.deactivate', entityType: 'User', entityId: req.params.id });

    res.json({ message: 'Servant deactivated. Historical records are preserved.', messageAr: 'تم إيقاف الخادم مع الحفاظ على سجله السابق.' });
  } catch (err) {
    next(err);
  }
});

// Remove a servant from the current family service. We keep the user record/history and deactivate the membership.
router.delete('/:id', requireRole('FAMILY_SECRETARY'), async (req, res, next) => {
  try {
    const membership = await FamilyMembership.findOne({
      user: req.params.id,
      family: req.user.family,
      status: { $in: ['ACTIVE', 'INACTIVE'] },
    });
    if (!membership) return res.status(404).json({ error: 'Servant membership not found.', errorAr: 'الخادم غير موجود في أسرتك.' });

    membership.status = 'INACTIVE';
    membership.deactivatedAt = new Date();
    await membership.save();

    const servant = await User.findOne({ _id: req.params.id, role: 'FAMILY_SERVANT', family: req.user.family });
    if (servant) {
      servant.status = 'INACTIVE';
      await servant.save();
    }

    await logAudit(req, {
      action: 'servant.remove_from_family',
      entityType: 'User',
      entityId: req.params.id,
      metadata: { familyId: req.user.family },
    });

    res.json({ message: 'Servant removed from family service. Historical records are preserved.', messageAr: 'تمت إزالة الخادم من الخدمة مع الحفاظ على سجله السابق.' });
  } catch (err) {
    next(err);
  }
});

// Get a servant's own QR code (or the Secretary fetching one of their servants').
router.get('/:id/qr', async (req, res, next) => {
  try {
    const servant = await User.findById(req.params.id);
    if (!servant || !servant.qrToken) return res.status(404).json({ error: 'Servant not found.' });

    const isSelf = String(servant._id) === String(req.user._id);
    const isOwnSecretary = req.user.role === 'FAMILY_SECRETARY' && String(servant.family) === String(req.user.family);
    if (!isSelf && !isOwnSecretary && req.user.role !== 'ADMIN' && req.user.role !== 'SUPER_ADMIN') {
      return res.status(403).json({ error: 'Not permitted.' });
    }

    const dataUrl = await renderQrDataUrl(servant.qrToken);
    res.json({ qrDataUrl: dataUrl });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
