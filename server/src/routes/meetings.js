const express = require('express');
const Meeting = require('../models/Meeting');
const Family = require('../models/Family');
const Attendance = require('../models/Attendance');
const FamilyMembership = require('../models/FamilyMembership');
const BeneficiaryFamilyAssociation = require('../models/BeneficiaryFamilyAssociation');

const { requireAuth, requireRole } = require('../middleware/auth');
const { logAudit } = require('../middleware/audit');

const router = express.Router();
router.use(requireAuth);

router.get('/', async (req, res, next) => {
  try {
    const familyId = req.user.role === 'ADMIN' || req.user.role === 'SUPER_ADMIN' ? req.query.familyId : req.user.family;
    if (!familyId) return res.status(400).json({ error: 'familyId is required.' });

    const { from, to } = req.query;
    const filter = { family: familyId };
    if (from || to) {
      filter.date = {};
      if (from) filter.date.$gte = new Date(from);
      if (to) filter.date.$lte = new Date(to);
    }

    const meetings = await Meeting.find(filter).sort({ date: 1 }).populate('responsibleServant', 'fullName');
    res.json({ meetings });
  } catch (err) {
    next(err);
  }
});

router.get('/next', requireRole('FAMILY_SERVANT', 'FAMILY_SECRETARY'), async (req, res, next) => {
  try {
    const meeting = await Meeting.findOne({ family: req.user.family, date: { $gte: new Date() }, status: 'SCHEDULED' })
      .sort({ date: 1 })
      .populate('responsibleServant', 'fullName');
    res.json({ meeting });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const meeting = await Meeting.findById(req.params.id).populate('responsibleServant', 'fullName');
    if (!meeting) return res.status(404).json({ error: 'Meeting not found.' });
    res.json({ meeting, window: meeting.getWindow() });
  } catch (err) {
    next(err);
  }
});

// Add a one-off meeting outside a plan's generated schedule.
router.post('/', requireRole('FAMILY_SECRETARY'), async (req, res, next) => {
  try {
    const family = await Family.findById(req.user.family);
    if (!family || !family.currentFamilyYear) {
      return res.status(400).json({ error: 'Family has no active service year.' });
    }

    const meeting = await Meeting.create({
      ...req.body,
      family: family._id,
      familyYear: family.currentFamilyYear,
      plan: null,
      isManuallyAdded: true,
    });

    await logAudit(req, { action: 'meeting.create_manual', entityType: 'Meeting', entityId: meeting._id });

    res.status(201).json({ meeting });
  } catch (err) {
    next(err);
  }
});

// Edit a meeting's content fields (title, topic, responsible servant, etc.)
router.patch('/:id', requireRole('FAMILY_SECRETARY'), async (req, res, next) => {
  try {
    const meeting = await Meeting.findOne({ _id: req.params.id, family: req.user.family });
    if (!meeting) return res.status(404).json({ error: 'Meeting not found.' });

    const editable = [
      'title', 'topic', 'responsibleServant', 'location', 'description',
      'plannedActivities', 'notes', 'spiritualGoal', 'serviceGoal',
      'mainObjective', 'expectedOutcome', 'startTime', 'durationMinutes', 'status',
    ];
    for (const field of editable) {
      if (req.body[field] !== undefined) meeting[field] = req.body[field];
    }
    await meeting.save();

    await logAudit(req, { action: 'meeting.update', entityType: 'Meeting', entityId: meeting._id });

    res.json({ meeting });
  } catch (err) {
    next(err);
  }
});

// "ملخص يوم الاجتماع" - full meeting-day summary with attendance rollups.
router.get('/:id/summary', async (req, res, next) => {
  try {
    const meeting = await Meeting.findById(req.params.id).populate('responsibleServant', 'fullName');
    if (!meeting) return res.status(404).json({ error: 'Meeting not found.' });

    const [servantMemberships, beneficiaryAssociations, attendanceRecords] = await Promise.all([
      FamilyMembership.find({ family: meeting.family, status: 'ACTIVE' }).populate('user', 'fullName phone roleInFamily'),
      BeneficiaryFamilyAssociation.find({ family: meeting.family, status: 'ACTIVE' }).populate('beneficiary', 'fullName phone'),
      Attendance.find({ meeting: meeting._id }),
    ]);

    const attByServant = new Map(attendanceRecords.filter((a) => a.subjectType === 'SERVANT').map((a) => [String(a.servant), a]));
    const attByBeneficiary = new Map(attendanceRecords.filter((a) => a.subjectType === 'BENEFICIARY').map((a) => [String(a.beneficiary), a]));

    const servantRows = servantMemberships.map((m) => {
      const att = attByServant.get(String(m.user._id));
      return {
        name: m.user.fullName,
        phone: m.user.phone,
        role: m.roleInFamily,
        present: Boolean(att),
        prayerPresent: att ? att.prayerPresent : false,
        meetingPresent: att ? att.meetingPresent : false,
        method: att ? att.method : null,
        arrivalTime: att ? att.scannedAt : null,
        notes: att ? att.notes : null,
      };
    });

    const beneficiaryRows = beneficiaryAssociations.map((a) => {
      const att = attByBeneficiary.get(String(a.beneficiary._id));
      return {
        name: a.beneficiary.fullName,
        phone: a.beneficiary.phone,
        present: Boolean(att),
        method: att ? att.method : null,
        scanTime: att ? att.scannedAt : null,
      };
    });

    res.json({
      meeting,
      servantAttendance: servantRows,
      beneficiaryAttendance: beneficiaryRows,
      totals: {
        servantsPresent: servantRows.filter((r) => r.present).length,
        servantsTotal: servantRows.length,
        beneficiariesPresent: beneficiaryRows.filter((r) => r.present).length,
        beneficiariesTotal: beneficiaryRows.length,
      },
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
