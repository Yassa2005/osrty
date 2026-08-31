const express = require('express');
const Family = require('../models/Family');
const FamilyMembership = require('../models/FamilyMembership');
const BeneficiaryFamilyAssociation = require('../models/BeneficiaryFamilyAssociation');
const Meeting = require('../models/Meeting');
const Attendance = require('../models/Attendance');
const Notification = require('../models/Notification');

const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();
router.use(requireAuth);

router.get('/secretary', requireRole('FAMILY_SECRETARY'), async (req, res, next) => {
  try {
    const family = await Family.findById(req.user.family).populate('currentFamilyYear');
    const [servantCount, beneficiaryCount, nextMeeting, notifications] = await Promise.all([
      FamilyMembership.countDocuments({ family: family._id, status: 'ACTIVE' }),
      BeneficiaryFamilyAssociation.countDocuments({ family: family._id, status: 'ACTIVE' }),
      Meeting.findOne({ family: family._id, date: { $gte: new Date() }, status: 'SCHEDULED' }).sort({ date: 1 }),
      Notification.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(5),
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

    res.json({
      family,
      servantCount,
      beneficiaryCount,
      nextMeeting,
      prayerAttendanceRate: prayerRate,
      meetingAttendanceRate: meetingRate,
      notifications,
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

    const notifications = await Notification.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(5);
    const beneficiaryCount = await BeneficiaryFamilyAssociation.countDocuments({ family: req.user.family, status: 'ACTIVE' });

    res.json({ nextMeeting, notifications, beneficiaryCount });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
