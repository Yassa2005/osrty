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

module.exports = router;
