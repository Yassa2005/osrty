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

    // RULE: a servant cannot be active in more than one family. Checked
    // server-side by national ID, not just in the UI.
    const existingUserByNationalId = await User.findOne({ nationalId });
    if (existingUserByNationalId) {
      const activeMembership = await FamilyMembership.findOne({ user: existingUserByNationalId._id, status: 'ACTIVE' });
      if (activeMembership) {
        return res.status(409).json({
          error: 'This national ID is already registered as an active servant in another family.',
          errorAr: 'هذا الرقم القومي مسجل بالفعل لخادم في أسرة أخرى.',
        });
      }
    }

    const family = await Family.findById(req.user.family);
    if (!family || !family.currentFamilyYear) {
      return res.status(400).json({ error: 'Family has no active service year.' });
    }

    let servant = existingUserByNationalId;
    if (!servant) {
      servant = new User({
        fullName,
        nationalId,
        nationalIdImageUrl,
        phone,
        email: email.toLowerCase(),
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
      servant.family = family._id;
      await servant.save();
    }

    await FamilyMembership.create({
      user: servant._id,
      family: family._id,
      familyYear: family.currentFamilyYear,
      roleInFamily: 'SERVANT',
      status: 'ACTIVE',
    });

    // Activation flow: servant sets their own password via emailed link.
    const { raw, hash } = generateOpaqueToken();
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
      subject: 'OSRTY - Activate your account',
      text: `You were added as a servant in ${family.name}. Set your password here: ${activationLink}`,
    });

    await Notification.create({
      user: servant._id,
      type: 'SERVANT_ACCOUNT_CREATED',
      title: `Welcome to ${family.name}`,
      body: 'Check your email to activate your account.',
    });

    await logAudit(req, { action: 'servant.add', entityType: 'User', entityId: servant._id, metadata: { familyId: family._id } });

    res.status(201).json({ message: 'Servant added. Activation email sent.', servant });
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
