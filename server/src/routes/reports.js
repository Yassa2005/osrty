const express = require('express');
const Meeting = require('../models/Meeting');
const Attendance = require('../models/Attendance');
const FamilyMembership = require('../models/FamilyMembership');
const BeneficiaryFamilyAssociation = require('../models/BeneficiaryFamilyAssociation');
const ServantEvaluation = require('../models/ServantEvaluation');
const SecretaryEvaluation = require('../models/SecretaryEvaluation');
const Family = require('../models/Family');

const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();
router.use(requireAuth);

// LEVEL 1: Family overall summary for the given (or current) family year.
router.get('/family', requireRole('FAMILY_SECRETARY'), async (req, res, next) => {
  try {
    const family = await Family.findById(req.user.family);
    const familyYearId = req.query.familyYearId || family.currentFamilyYear;

    const [meetings, servantMemberships, beneficiaryAssociations] = await Promise.all([
      Meeting.find({ familyYear: familyYearId }),
      FamilyMembership.find({ familyYear: familyYearId }),
      BeneficiaryFamilyAssociation.find({ familyYear: familyYearId }),
    ]);

    const meetingIds = meetings.map((m) => m._id);
    const attendance = await Attendance.find({ meeting: { $in: meetingIds } });

    const servantAtt = attendance.filter((a) => a.subjectType === 'SERVANT');
    const beneficiaryAtt = attendance.filter((a) => a.subjectType === 'BENEFICIARY');

    const activeServants = servantMemberships.filter((m) => m.status === 'ACTIVE').length;
    const inactiveServants = servantMemberships.filter((m) => m.status !== 'ACTIVE').length;

    res.json({
      numberOfMeetings: meetings.length,
      activeServants,
      inactiveServants,
      totalBeneficiaries: beneficiaryAssociations.length,
      averageServantAttendanceRate: meetings.length && activeServants
        ? servantAtt.filter((a) => a.meetingPresent).length / (meetings.length * Math.max(activeServants, 1))
        : 0,
      prayerAttendanceRate: servantAtt.length
        ? servantAtt.filter((a) => a.prayerPresent).length / servantAtt.length
        : 0,
      averageBeneficiaryAttendance: meetings.length
        ? beneficiaryAtt.length / meetings.length
        : 0,
    });
  } catch (err) {
    next(err);
  }
});

// LEVEL 3: Individual servant report.
router.get('/servant/:servantId', async (req, res, next) => {
  try {
    const isSelf = String(req.params.servantId) === String(req.user._id);
    const isOwnSecretary = req.user.role === 'FAMILY_SECRETARY';
    if (!isSelf && !isOwnSecretary && !['ADMIN', 'SUPER_ADMIN'].includes(req.user.role)) {
      return res.status(403).json({ error: 'Not permitted.' });
    }

    const family = await Family.findById(req.user.family || req.query.familyId);
    const familyYearId = req.query.familyYearId || (family && family.currentFamilyYear);

    const meetings = await Meeting.find({ familyYear: familyYearId });
    const meetingIds = meetings.map((m) => m._id);

    const [attendance, evaluations] = await Promise.all([
      Attendance.find({ meeting: { $in: meetingIds }, servant: req.params.servantId }),
      ServantEvaluation.find({ servant: req.params.servantId, familyYear: familyYearId }),
    ]);

    const avgRating = evaluations.length
      ? evaluations.reduce((s, e) => s + e.rating, 0) / evaluations.length
      : null;

    res.json({
      meetingsExpected: meetings.length,
      meetingsAttended: attendance.filter((a) => a.meetingPresent).length,
      prayerAttendance: attendance.filter((a) => a.prayerPresent).length,
      absenceCount: meetings.length - attendance.length,
      latenessCount: attendance.filter((a) => a.late).length,
      averageEvaluation: avgRating,
      completedTasks: evaluations.filter((e) => e.taskCompletion === 'COMPLETED').length,
      partialTasks: evaluations.filter((e) => e.taskCompletion === 'PARTIALLY_COMPLETED').length,
      incompleteTasks: evaluations.filter((e) => e.taskCompletion === 'NOT_COMPLETED').length,
    });
  } catch (err) {
    next(err);
  }
});

// LEVEL 2: Secretary report (reuses the anonymous evaluation aggregate,
// plus how many meetings they personally ran attendance for).
router.get('/secretary', requireRole('FAMILY_SECRETARY'), async (req, res, next) => {
  try {
    const family = await Family.findById(req.user.family);
    const familyYearId = req.query.familyYearId || family.currentFamilyYear;

    const [meetings, evaluations] = await Promise.all([
      Meeting.find({ familyYear: familyYearId }),
      SecretaryEvaluation.find({ secretary: req.user._id, familyYear: familyYearId }).select('score feedback createdAt'),
    ]);

    const averageScore = evaluations.length
      ? evaluations.reduce((s, e) => s + e.score, 0) / evaluations.length
      : null;

    res.json({
      meetingsRun: meetings.length,
      averageScore,
      responseCount: evaluations.length,
      feedback: evaluations.map((e) => e.feedback).filter(Boolean),
    });
  } catch (err) {
    next(err);
  }
});

// LEVEL 4: Beneficiary report - per-beneficiary attendance rate for the family year.
router.get('/beneficiary', requireRole('FAMILY_SECRETARY'), async (req, res, next) => {
  try {
    const family = await Family.findById(req.user.family);
    const familyYearId = req.query.familyYearId || family.currentFamilyYear;

    const [meetings, associations] = await Promise.all([
      Meeting.find({ familyYear: familyYearId }),
      BeneficiaryFamilyAssociation.find({ familyYear: familyYearId }).populate('beneficiary', 'fullName phone'),
    ]);
    const meetingIds = meetings.map((m) => m._id);
    const attendance = await Attendance.find({ meeting: { $in: meetingIds }, subjectType: 'BENEFICIARY' });

    const rows = associations.map((a) => {
      const count = attendance.filter((x) => String(x.beneficiary) === String(a.beneficiary._id)).length;
      return {
        beneficiaryId: a.beneficiary._id,
        fullName: a.beneficiary.fullName,
        phone: a.beneficiary.phone,
        meetingsAttended: count,
        meetingsExpected: meetings.length,
        attendanceRate: meetings.length ? count / meetings.length : 0,
      };
    });

    res.json({ totalBeneficiaries: associations.length, totalMeetings: meetings.length, rows });
  } catch (err) {
    next(err);
  }
});

// LEVEL 5: Attendance report - per-meeting rollup across the family year (for charting).
router.get('/attendance', requireRole('FAMILY_SECRETARY'), async (req, res, next) => {
  try {
    const family = await Family.findById(req.user.family);
    const familyYearId = req.query.familyYearId || family.currentFamilyYear;

    const meetings = await Meeting.find({ familyYear: familyYearId }).sort({ date: 1 });
    const meetingIds = meetings.map((m) => m._id);
    const attendance = await Attendance.find({ meeting: { $in: meetingIds } });

    const rows = meetings.map((m) => {
      const att = attendance.filter((a) => String(a.meeting) === String(m._id));
      return {
        meetingId: m._id,
        date: m.date,
        title: m.title,
        servantsPresent: att.filter((a) => a.subjectType === 'SERVANT' && a.meetingPresent).length,
        prayerPresent: att.filter((a) => a.subjectType === 'SERVANT' && a.prayerPresent).length,
        beneficiariesPresent: att.filter((a) => a.subjectType === 'BENEFICIARY').length,
      };
    });

    res.json({ rows });
  } catch (err) {
    next(err);
  }
});

// LEVEL 6: Meeting/plan report - plan completion + per-meeting status.
router.get('/meetings', requireRole('FAMILY_SECRETARY'), async (req, res, next) => {
  try {
    const family = await Family.findById(req.user.family);
    const familyYearId = req.query.familyYearId || family.currentFamilyYear;

    const meetings = await Meeting.find({ familyYear: familyYearId }).sort({ date: 1 });
    const total = meetings.length;
    const completed = meetings.filter((m) => m.status === 'COMPLETED' || new Date(m.date) < new Date()).length;
    const cancelled = meetings.filter((m) => m.status === 'CANCELLED').length;
    const manuallyAdded = meetings.filter((m) => m.isManuallyAdded).length;

    res.json({
      totalMeetings: total,
      completedMeetings: completed,
      cancelledMeetings: cancelled,
      manuallyAddedMeetings: manuallyAdded,
      planCompletionRate: total ? completed / total : 0,
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
