const express = require('express');
const FamilyYear = require('../models/FamilyYear');
const Family = require('../models/Family');
const FamilyMembership = require('../models/FamilyMembership');
const BeneficiaryFamilyAssociation = require('../models/BeneficiaryFamilyAssociation');
const User = require('../models/User');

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

// Servants + beneficiaries that were active in a given family year - used by
// the "start new year" wizard to let the Secretary pick who to carry over.
router.get('/:id/members', requireRole('FAMILY_SECRETARY'), async (req, res, next) => {
  try {
    const year = await FamilyYear.findOne({ _id: req.params.id, family: req.user.family });
    if (!year) return res.status(404).json({ error: 'Service year not found.' });

    const [memberships, associations] = await Promise.all([
      FamilyMembership.find({ familyYear: year._id, status: 'ACTIVE' }).populate('user', 'fullName roleInFamily role'),
      BeneficiaryFamilyAssociation.find({ familyYear: year._id, status: 'ACTIVE' }).populate('beneficiary', 'fullName'),
    ]);

    res.json({
      servants: memberships.map((m) => ({ id: m.user._id, fullName: m.user.fullName, roleInFamily: m.roleInFamily, isSecretary: m.roleInFamily === 'SECRETARY' })),
      beneficiaries: associations.map((a) => ({ id: a.beneficiary._id, fullName: a.beneficiary.fullName })),
    });
  } catch (err) {
    next(err);
  }
});

// "بدء سنة خدمة جديدة" - start a new service year.
// mode: "FRESH" | "COPY"
// copy: { servantIds: [...], beneficiaryIds: [...] }  - explicit selections from the wizard.
//   (Passing no copy object with mode COPY copies nothing - the frontend always
//   sends explicit arrays once the Secretary has made their selection.)
// newSecretaryId: optional - reassign the Secretary role to a different active
//   servant for the new year. Defaults to the current Secretary.
router.post('/start-new-year', requireRole('FAMILY_SECRETARY'), async (req, res, next) => {
  try {
    const { label, startDate, mode, copy, newSecretaryId } = req.body;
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

    // Resolve who the new Secretary will be. Must be either the current
    // Secretary or a currently-active servant in this family.
    let newSecretary = req.user;
    if (newSecretaryId && String(newSecretaryId) !== String(req.user._id)) {
      const candidate = await User.findById(newSecretaryId);
      const isActiveServantHere = candidate && String(candidate.family) === String(family._id) &&
        ['FAMILY_SERVANT', 'FAMILY_SECRETARY'].includes(candidate.role) && candidate.status === 'ACTIVE';
      if (!isActiveServantHere) {
        return res.status(400).json({
          error: 'The chosen new Secretary must be an active servant in this family.',
          errorAr: 'يجب أن يكون أمين الأسرة الجديد خادمًا نشطًا في هذه الأسرة.',
        });
      }
      newSecretary = candidate;
    }

    const newYear = await FamilyYear.create({
      family: family._id,
      label,
      startDate: new Date(startDate),
      secretary: newSecretary._id,
      status: 'ACTIVE',
    });

    family.currentFamilyYear = newYear._id;
    await family.save();

    let copiedServants = 0;
    let copiedBeneficiaries = 0;

    // Meetings, attendance, evaluations and reports are NEVER auto-copied - only
    // membership records, and only for the servants/beneficiaries explicitly selected.
    if (mode === 'COPY' && previousYear && copy) {
      if (Array.isArray(copy.servantIds) && copy.servantIds.length) {
        for (const userId of copy.servantIds) {
          const isThisPersonTheNewSecretary = String(userId) === String(newSecretary._id);
          await FamilyMembership.create({
            user: userId,
            family: family._id,
            familyYear: newYear._id,
            roleInFamily: isThisPersonTheNewSecretary ? 'SECRETARY' : 'SERVANT',
            status: 'ACTIVE',
          });
          copiedServants += 1;
        }
      }
      if (Array.isArray(copy.beneficiaryIds) && copy.beneficiaryIds.length) {
        for (const beneficiaryId of copy.beneficiaryIds) {
          await BeneficiaryFamilyAssociation.create({
            beneficiary: beneficiaryId,
            family: family._id,
            familyYear: newYear._id,
            addedBy: req.user._id,
          });
          copiedBeneficiaries += 1;
        }
      }
    }

    // Make sure the new Secretary always has a membership row for the new
    // year even if they weren't in the copied-servants list (e.g. fresh start,
    // or they're newly promoted from last year's beneficiary list - not
    // applicable here, but from any active servant).
    const secretaryHasMembership = await FamilyMembership.findOne({ user: newSecretary._id, familyYear: newYear._id });
    if (!secretaryHasMembership) {
      await FamilyMembership.create({
        user: newSecretary._id,
        family: family._id,
        familyYear: newYear._id,
        roleInFamily: 'SECRETARY',
        status: 'ACTIVE',
      });
    } else if (secretaryHasMembership.roleInFamily !== 'SECRETARY') {
      secretaryHasMembership.roleInFamily = 'SECRETARY';
      await secretaryHasMembership.save();
    }

    // Update User.role for both the outgoing and incoming Secretary so login
    // permissions reflect the change (a User has one global role - this is a
    // deliberate simplification since OSRTY families don't overlap per user).
    if (String(newSecretary._id) !== String(req.user._id)) {
      req.user.role = 'FAMILY_SERVANT';
      await req.user.save();
    }
    newSecretary.role = 'FAMILY_SECRETARY';
    newSecretary.family = family._id;
    await newSecretary.save();

    await logAudit(req, {
      action: 'family_year.start_new',
      entityType: 'FamilyYear',
      entityId: newYear._id,
      metadata: { mode, copiedServants, copiedBeneficiaries, newSecretaryId: newSecretary._id },
    });

    res.status(201).json({ familyYear: newYear, copiedServants, copiedBeneficiaries, newSecretary: { id: newSecretary._id, fullName: newSecretary.fullName } });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
