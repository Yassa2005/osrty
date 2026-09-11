const express = require('express');
const Beneficiary = require('../models/Beneficiary');
const BeneficiaryFamilyAssociation = require('../models/BeneficiaryFamilyAssociation');
const Family = require('../models/Family');

const { requireAuth, requireRole } = require('../middleware/auth');
const { logAudit } = require('../middleware/audit');
const { newQrToken, renderQrDataUrl } = require('../utils/qr');

const router = express.Router();
router.use(requireAuth);

// List beneficiaries associated with the caller's family (or ?familyId= for admins).
router.get('/', async (req, res, next) => {
  try {
    const familyId = req.user.role === 'ADMIN' || req.user.role === 'SUPER_ADMIN'
      ? req.query.familyId
      : req.user.family;
    if (!familyId) return res.status(400).json({ error: 'familyId is required.' });

    const associations = await BeneficiaryFamilyAssociation.find({ family: familyId, status: 'ACTIVE' })
      .populate('beneficiary')
      .sort({ createdAt: -1 });

    res.json({ beneficiaries: associations.map((a) => a.beneficiary), associations });
  } catch (err) {
    next(err);
  }
});


router.patch('/:id', async (req, res, next) => {
  try {
    const beneficiary = await Beneficiary.findById(req.params.id);
    if (!beneficiary) return res.status(404).json({ errorAr: 'المخدوم غير موجود.' });
    const isAdmin = req.user.role === 'ADMIN' || req.user.role === 'SUPER_ADMIN';
    const familyId = req.user.family;
    const ownAssoc = familyId ? await BeneficiaryFamilyAssociation.exists({ family: familyId, beneficiary: beneficiary._id, status: 'ACTIVE' }) : false;
    if (!isAdmin && !ownAssoc) return res.status(403).json({ errorAr: 'لا تملك صلاحية تعديل هذا المخدوم.' });
    const allowed = ['fullName','phone','dateOfBirth','university','faculty','academicYear','address','gender','emergencyContact','notes','profileImageUrl'];
    for (const key of allowed) if (req.body[key] !== undefined) beneficiary[key] = req.body[key];
    await beneficiary.save();
    await logAudit(req, { action: 'beneficiary.update', entityType: 'Beneficiary', entityId: beneficiary._id });
    res.json({ beneficiary });
  } catch (err) { next(err); }
});

// Add / associate a beneficiary. If the national ID already exists globally,
// we associate the EXISTING identity with this family instead of creating a duplicate.
router.post('/', requireRole('FAMILY_SERVANT'), async (req, res, next) => {
  try {
    const {
      fullName, nationalId, phone, dateOfBirth,
      university, faculty, academicYear, address, gender,
      emergencyContact, notes, profileImageUrl,
    } = req.body;

    if (!fullName || !nationalId || !phone || !dateOfBirth) {
      return res.status(400).json({ error: 'Missing required beneficiary fields.', errorAr: 'يرجى إكمال البيانات المطلوبة للمخدوم.' });
    }
    // gender is optional - never let an empty string reach the schema's enum validator.
    const cleanGender = gender || undefined;

    const family = await Family.findById(req.user.family);
    if (!family || !family.currentFamilyYear) {
      return res.status(400).json({ error: 'Family has no active service year.' });
    }

    let beneficiary = await Beneficiary.findOne({ nationalId });
    let isExisting = Boolean(beneficiary);

    if (!beneficiary) {
      beneficiary = await Beneficiary.create({
        fullName, nationalId, phone, dateOfBirth,
        university, faculty, academicYear, address, gender: cleanGender,
        emergencyContact, notes, profileImageUrl,
        qrToken: newQrToken('BEN'),
      });
    }

    const existingAssociation = await BeneficiaryFamilyAssociation.findOne({
      beneficiary: beneficiary._id,
      familyYear: family.currentFamilyYear,
    });
    if (existingAssociation) {
      return res.status(409).json({
        error: 'This beneficiary is already associated with this family for the current year.',
        errorAr: 'هذا المخدوم مرتبط بالفعل بهذه الأسرة لهذا العام.',
      });
    }

    // If beneficiary already exists (in this or other families), warn the caller.
    let otherFamilies = [];
    if (isExisting) {
      const otherAssociations = await BeneficiaryFamilyAssociation.find({
        beneficiary: beneficiary._id,
        status: 'ACTIVE',
      }).populate('family', 'name church');
      otherFamilies = otherAssociations.map((a) => ({ id: a.family._id, name: a.family.name, church: a.family.church }));
    }

    const association = await BeneficiaryFamilyAssociation.create({
      beneficiary: beneficiary._id,
      family: family._id,
      familyYear: family.currentFamilyYear,
      addedBy: req.user._id,
    });

    await logAudit(req, {
      action: isExisting ? 'beneficiary.associate_existing' : 'beneficiary.create',
      entityType: 'Beneficiary',
      entityId: beneficiary._id,
      metadata: { familyId: family._id },
    });

    res.status(201).json({
      beneficiary,
      association,
      alreadyExistsGlobally: isExisting,
      warning: isExisting ? 'هذا المخدوم مسجل بالفعل في أسر أخرى' : null,
      otherFamilies,
    });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', requireRole('FAMILY_SERVANT'), async (req, res, next) => {
  try {
    const association = await BeneficiaryFamilyAssociation.findOne({
      beneficiary: req.params.id,
      family: req.user.family,
      status: 'ACTIVE',
    });
    if (!association) return res.status(404).json({ error: 'Beneficiary not found in your family.' });

    const allowedFields = [
      'fullName', 'phone', 'dateOfBirth', 'university', 'faculty', 'academicYear',
      'address', 'gender', 'emergencyContact', 'notes', 'profileImageUrl',
    ];
    const updates = {};
    for (const field of allowedFields) {
      if (req.body[field] !== undefined) updates[field] = req.body[field];
    }
    // Same empty-string-vs-enum guard as on create.
    if (updates.gender === '') delete updates.gender;

    const beneficiary = await Beneficiary.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true });

    await logAudit(req, { action: 'beneficiary.update', entityType: 'Beneficiary', entityId: beneficiary._id, metadata: updates });

    res.json({ beneficiary });
  } catch (err) {
    next(err);
  }
});

router.get('/:id/qr', requireRole('FAMILY_SERVANT'), async (req, res, next) => {
  try {
    const association = await BeneficiaryFamilyAssociation.findOne({
      beneficiary: req.params.id,
      family: req.user.family,
      status: 'ACTIVE',
    });
    if (!association) return res.status(404).json({ error: 'Beneficiary not found in your family.' });

    const beneficiary = await Beneficiary.findById(req.params.id);
    const dataUrl = await renderQrDataUrl(beneficiary.qrToken);
    res.json({ qrDataUrl: dataUrl });
  } catch (err) {
    next(err);
  }
});

// Birthdays in the next 14 days, for the caller's family.
router.get('/birthdays/upcoming', requireRole('FAMILY_SERVANT'), async (req, res, next) => {
  try {
    const associations = await BeneficiaryFamilyAssociation.find({ family: req.user.family, status: 'ACTIVE' })
      .populate('beneficiary');

    const today = new Date();
    const in14Days = new Date(today.getTime() + 14 * 24 * 60 * 60000);

    const upcoming = associations
      .map((a) => a.beneficiary)
      .filter((b) => b && b.dateOfBirth)
      .map((b) => {
        const dob = new Date(b.dateOfBirth);
        const next = new Date(today.getFullYear(), dob.getMonth(), dob.getDate());
        if (next < today) next.setFullYear(today.getFullYear() + 1);
        return { beneficiary: b, nextBirthday: next, daysUntil: Math.ceil((next - today) / (24 * 60 * 60000)) };
      })
      .filter((x) => x.nextBirthday <= in14Days)
      .sort((a, b) => a.daysUntil - b.daysUntil);

    res.json({ upcoming });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
