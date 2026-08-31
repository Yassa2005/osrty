const express = require('express');
const Family = require('../models/Family');
const FamilyMembership = require('../models/FamilyMembership');
const BeneficiaryFamilyAssociation = require('../models/BeneficiaryFamilyAssociation');
const Meeting = require('../models/Meeting');
const Attendance = require('../models/Attendance');
const Notification = require('../models/Notification');
const ServantEvaluation = require('../models/ServantEvaluation');

const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();
router.use(requireAuth);

async function upcomingBirthdays(familyId) {
  const associations = await BeneficiaryFamilyAssociation.find({ family: familyId, status: 'ACTIVE' }).populate('beneficiary', 'fullName dateOfBirth');
  const today = new Date();

  return associations
    .map((a) => a.beneficiary)
    .filter((b) => b && b.dateOfBirth)
    .map((b) => {
      const dob = new Date(b.dateOfBirth);
      const next = new Date(today.getFullYear(), dob.getMonth(), dob.getDate());
      if (next < today) next.setFullYear(today.getFullYear() + 1);
      return { fullName: b.fullName, daysUntil: Math.ceil((next - today) / (24 * 60 * 60000)) };
    })
    .filter((x) => x.daysUntil <= 14)
    .sort((a, b) => a.daysUntil - b.daysUntil)
    .slice(0, 8);
}

router.get('/secretary', requireRole('FAMILY_SECRETARY'), async (req, res, next) => {
  try {
    const family = await Family.findById(req.user.family).populate('currentFamilyYear');
    const [servantCount, beneficiaryCount, nextMeeting, notifications, birthdays] = await Promise.all([
      FamilyMembership.countDocuments({ family: family._id, status: 'ACTIVE' }),
      BeneficiaryFamilyAssociation.countDocuments({ family: family._id, status: 'ACTIVE' }),
      Meeting.findOne({ family: family._id, date: { $gte: new Date() }, status: 'SCHEDULED' })
        .sort({ date: 1 })
        .populate('responsibleServant', 'fullName'),
      Notification.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(6),
      upcomingBirthdays(family._id),
    ]);

    const recentMeetings = await Meeting.find({ family: family._id, date: { $lt: new Date() } }).sort({ date: -1 }).limit(5);
    const meetingIds = recentMeetings.map((m) => m._id);
    const recentAttendance = await Attendance.find({ meeting: { $in: meetingIds }, subjectType: 'SERVANT' });
    const prayerRate = recentAttendance.length
      ? recentAttendance.filter((a) => a.prayerPresent).length / recentAttendance.length
      : null;
    const meetingRate = recentAttendance.length
      ? recentAttendance.filter((a) => a.meetingPresent).length / recentAttendance.length
      : null;

    // Pending action: the most recent past meeting has active servants who
    // were never evaluated by the Secretary.
    let pendingEvaluations = 0;
    let lastMeetingForEval = null;
    if (recentMeetings.length) {
      lastMeetingForEval = recentMeetings[0];
      const [activeServants, evaluations] = await Promise.all([
        FamilyMembership.countDocuments({ family: family._id, status: 'ACTIVE' }),
        ServantEvaluation.countDocuments({ meeting: lastMeetingForEval._id }),
      ]);
      pendingEvaluations = Math.max(activeServants - evaluations, 0);
    }

    res.json({
      family,
      servantCount,
      beneficiaryCount,
      nextMeeting,
      prayerAttendanceRate: prayerRate,
      meetingAttendanceRate: meetingRate,
      notifications,
      upcomingBirthdays: birthdays,
      pendingActions: {
        pendingEvaluations,
        lastMeetingId: lastMeetingForEval ? lastMeetingForEval._id : null,
        lastMeetingTitle: lastMeetingForEval ? (lastMeetingForEval.title || 'اجتماع الأسرة') : null,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/servant', requireRole('FAMILY_SERVANT'), async (req, res, next) => {
  try {
    const nextMeeting = await Meeting.findOne({ family: req.user.family, date: { $gte: new Date() }, status: 'SCHEDULED' })
      .sort({ date: 1 })
      .populate('responsibleServant', 'fullName');

    const [notifications, beneficiaryCount, birthdays] = await Promise.all([
      Notification.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(6),
      BeneficiaryFamilyAssociation.countDocuments({ family: req.user.family, status: 'ACTIVE' }),
      upcomingBirthdays(req.user.family),
    ]);

    const recentMeetings = await Meeting.find({ family: req.user.family, date: { $lt: new Date() } }).sort({ date: -1 }).limit(8);
    const meetingIds = recentMeetings.map((m) => m._id);
    const myAttendance = await Attendance.find({ meeting: { $in: meetingIds }, subjectType: 'SERVANT', servant: req.user._id });
    const myAttendanceRate = recentMeetings.length ? myAttendance.length / recentMeetings.length : null;

    res.json({
      nextMeeting,
      notifications,
      beneficiaryCount,
      upcomingBirthdays: birthdays,
      myAttendance: {
        meetingsConsidered: recentMeetings.length,
        attended: myAttendance.length,
        rate: myAttendanceRate,
      },
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
