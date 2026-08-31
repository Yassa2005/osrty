const express = require('express');
const FamilyYear = require('../models/FamilyYear');
const Family = require('../models/Family');
const FamilyMembership = require('../models/FamilyMembership');
const BeneficiaryFamilyAssociation = require('../models/BeneficiaryFamilyAssociation');

const { requireAuth, requireRole } = require('../middleware/auth');
const { logAudit } = require('../middleware/audit');

const router = express.Router();
router.use(requireAuth);

router.get('/', async (req, res, next) => {
  try {
    const familyId = req.user.role === 'ADMIN' || req.user.role === 'SUPER_ADMIN' ? req.query.familyId : req.user.family;
    const years = await FamilyYear.find({ family: familyId }).sort({ startDate: -1 });
    res.json({ years });
  } catch (err) {
    next(err);
  }
});

// "بدء سنة خدمة جديدة" - start a new service year.
// mode: "FRESH" | "COPY"   copy: { servants: bool, beneficiaries: bool }
router.post('/start-new-year', requireRole('FAMILY_SECRETARY'), async (req, res, next) => {
  try {
    const { label, startDate, mode, copy } = req.body;
    if (!label || !startDate || !mode) {
      return res.status(400).json({ error: 'label, startDate and mode are required.' });
    }

    const family = await Family.findById(req.user.family);
    const previousYear = await FamilyYear.findById(family.currentFamilyYear);
    if (previousYear) {
      previousYear.status = 'COMPLETED';
      previousYear.endDate = new Date();
      await previousYear.save();
    }

    const newYear = await FamilyYear.create({
      family: family._id,
      label,
      startDate: new Date(startDate),
      secretary: req.user._id,
      status: 'ACTIVE',
    });

    family.currentFamilyYear = newYear._id;
    await family.save();

    let copiedServants = 0;
    let copiedBeneficiaries = 0;

    // Meetings, attendance, evaluations and reports are NEVER auto-copied - only
    // membership records, and only when explicitly requested.
    if (mode === 'COPY' && previousYear) {
      if (copy && copy.servants) {
        const previousMemberships = await FamilyMembership.find({ familyYear: previousYear._id, status: 'ACTIVE' });
        for (const m of previousMemberships) {
          await FamilyMembership.create({
            user: m.user,
            family: family._id,
            familyYear: newYear._id,
            roleInFamily: m.roleInFamily,
            status: 'ACTIVE',
          });
          copiedServants += 1;
        }
      }
      if (copy && copy.beneficiaries) {
        const previousAssociations = await BeneficiaryFamilyAssociation.find({ familyYear: previousYear._id, status: 'ACTIVE' });
        for (const a of previousAssociations) {
          await BeneficiaryFamilyAssociation.create({
            beneficiary: a.beneficiary,
            family: family._id,
            familyYear: newYear._id,
            addedBy: req.user._id,
          });
          copiedBeneficiaries += 1;
        }
      }
    }

    await logAudit(req, {
      action: 'family_year.start_new',
      entityType: 'FamilyYear',
      entityId: newYear._id,
      metadata: { mode, copiedServants, copiedBeneficiaries },
    });

    res.status(201).json({ familyYear: newYear, copiedServants, copiedBeneficiaries });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
