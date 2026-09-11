const express = require('express');
const Family = require('../models/Family');
const FamilyYear = require('../models/FamilyYear');
const FamilyMembership = require('../models/FamilyMembership');
const BeneficiaryFamilyAssociation = require('../models/BeneficiaryFamilyAssociation');
const User = require('../models/User');

const { requireAuth, requireRole } = require('../middleware/auth');
const { logAudit } = require('../middleware/audit');

const router = express.Router();
router.use(requireAuth, requireRole('FAMILY_SERVANT', 'FAMILY_SECRETARY'));

router.get('/mine', async (req, res, next) => {
  try {
    const family = await Family.findById(req.user.family).populate('currentFamilyYear');
    if (!family) return res.status(404).json({ error: 'Family not found.' });

    const secretary = await User.findOne({ family: family._id, role: 'FAMILY_SECRETARY' }).select('fullName phone email');

    const [servantCount, beneficiaryCount] = await Promise.all([
      FamilyMembership.countDocuments({ family: family._id, status: 'ACTIVE' }),
      BeneficiaryFamilyAssociation.countDocuments({ family: family._id, status: 'ACTIVE' }),
    ]);

    res.json({ family, secretary, servantCount, beneficiaryCount });
  } catch (err) {
    next(err);
  }
});

// Secretary can edit the family's own descriptive info (not its identity/church affiliation lightly - but
// this covers the fields that legitimately change year to year).
router.patch('/mine', requireRole('FAMILY_SECRETARY'), async (req, res, next) => {
  try {
    const allowed = [
      'universities', 'faculties', 'targetYearsOrGroups', 'regularMeetingDay',
      'regularMeetingStartTime', 'regularMeetingDurationMinutes', 'usualLocation',
    ];
    const updates = {};
    for (const field of allowed) {
      if (req.body[field] !== undefined) updates[field] = req.body[field];
    }

    const family = await Family.findByIdAndUpdate(req.user.family, updates, { new: true, runValidators: true }).populate('currentFamilyYear');
    await logAudit(req, { action: 'family.update', entityType: 'Family', entityId: family._id, metadata: updates });

    res.json({ family });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
