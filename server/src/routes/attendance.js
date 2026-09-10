const express = require('express');
const Meeting = require('../models/Meeting');
const Attendance = require('../models/Attendance');
const User = require('../models/User');
const Beneficiary = require('../models/Beneficiary');
const BeneficiaryFamilyAssociation = require('../models/BeneficiaryFamilyAssociation');
const FamilyMembership = require('../models/FamilyMembership');

const { requireAuth, requireRole } = require('../middleware/auth');
const { logAudit } = require('../middleware/audit');

const router = express.Router();
router.use(requireAuth);

async function loadMeetingInWindow(meetingId) {
  const meeting = await Meeting.findById(meetingId);
  if (!meeting) {
    const err = new Error('Meeting not found.');
    err.status = 404;
    throw err;
  }
  const window = meeting.getWindow();
  const now = new Date();
  const withinWindow = now >= window.attendanceOpensAt && now <= window.attendanceClosesAt;
  return { meeting, window, withinWindow, now };
}

// ---------- BENEFICIARY ATTENDANCE (scanned by any active servant) ----------
router.post('/beneficiary/scan', requireRole('FAMILY_SERVANT', 'FAMILY_SECRETARY'), async (req, res, next) => {
  try {
    const { meetingId, qrToken } = req.body;
    const { meeting, withinWindow, now } = await loadMeetingInWindow(meetingId);

    if (String(meeting.family) !== String(req.user.family)) {
      return res.status(403).json({ error: 'This meeting does not belong to your family.' });
    }
    if (!withinWindow) {
      return res.status(409).json({
        error: 'Attendance cannot be recorded now. The attendance window is closed.',
        errorAr: 'لا يمكن تسجيل الحضور الآن. نافذة الحضور مغلقة.',
      });
    }

    const beneficiary = await Beneficiary.findOne({ qrToken });
    if (!beneficiary) return res.status(404).json({ error: 'QR code not recognized.', errorAr: 'رمز QR غير معروف.' });

    const association = await BeneficiaryFamilyAssociation.findOne({
      beneficiary: beneficiary._id,
      family: meeting.family,
      status: 'ACTIVE',
    });
    if (!association) {
      return res.status(403).json({
        error: 'This beneficiary is not associated with this family.',
        errorAr: 'هذا المخدوم غير مرتبط بهذه الأسرة.',
      });
    }

    const existing = await Attendance.findOne({ meeting: meeting._id, beneficiary: beneficiary._id });
    if (existing) {
      return res.status(409).json({
        error: 'Attendance for this person has already been recorded.',
        errorAr: 'تم تسجيل حضور هذا الشخص بالفعل.',
      });
    }

    const attendance = await Attendance.create({
      meeting: meeting._id,
      family: meeting.family,
      subjectType: 'BENEFICIARY',
      beneficiary: beneficiary._id,
      scannedAt: now,
      method: 'QR',
      recordedBy: req.user._id,
    });

    await logAudit(req, { action: 'attendance.beneficiary.qr', entityType: 'Attendance', entityId: attendance._id });

    res.status(201).json({ attendance, beneficiary: { fullName: beneficiary.fullName, profileImageUrl: beneficiary.profileImageUrl } });
  } catch (err) {
    next(err);
  }
});

// Manual beneficiary attendance (QR unavailable), Secretary or authorized servant.
router.post('/beneficiary/manual', requireRole('FAMILY_SERVANT', 'FAMILY_SECRETARY'), async (req, res, next) => {
  try {
    const { meetingId, beneficiaryId, notes } = req.body;
    const { meeting, now } = await loadMeetingInWindow(meetingId);

    const association = await BeneficiaryFamilyAssociation.findOne({
      beneficiary: beneficiaryId, family: meeting.family, status: 'ACTIVE',
    });
    if (!association) return res.status(403).json({ error: 'Beneficiary not associated with this family.' });

    const existing = await Attendance.findOne({ meeting: meeting._id, beneficiary: beneficiaryId });
    if (existing) return res.status(409).json({ error: 'Already recorded.', errorAr: 'تم تسجيل حضور هذا الشخص بالفعل.' });

    const attendance = await Attendance.create({
      meeting: meeting._id,
      family: meeting.family,
      subjectType: 'BENEFICIARY',
      beneficiary: beneficiaryId,
      scannedAt: now,
      method: 'MANUAL',
      recordedBy: req.user._id,
      notes,
    });

    await logAudit(req, { action: 'attendance.beneficiary.manual', entityType: 'Attendance', entityId: attendance._id, metadata: { recordedManuallyBy: req.user._id } });

    res.status(201).json({ attendance });
  } catch (err) {
    next(err);
  }
});

// ---------- SERVANT ATTENDANCE (only recorded by the Secretary) ----------
router.post('/servant/scan', requireRole('FAMILY_SECRETARY'), async (req, res, next) => {
  try {
    const { meetingId, qrToken } = req.body;
    const { meeting, window, withinWindow, now } = await loadMeetingInWindow(meetingId);

    if (String(meeting.family) !== String(req.user.family)) {
      return res.status(403).json({ error: 'This meeting does not belong to your family.' });
    }
    if (!withinWindow) {
      return res.status(409).json({
        error: 'Attendance cannot be recorded now. The attendance window is closed.',
        errorAr: 'لا يمكن تسجيل الحضور الآن. نافذة الحضور مغلقة.',
      });
    }

    const servant = await User.findOne({ qrToken });
    if (!servant) return res.status(404).json({ error: 'QR code not recognized.', errorAr: 'رمز QR غير معروف.' });

    const membership = await FamilyMembership.findOne({ user: servant._id, family: meeting.family, status: 'ACTIVE' });
    if (!membership) return res.status(403).json({ error: 'This servant is not an active member of your family.' });

    const existing = await Attendance.findOne({ meeting: meeting._id, servant: servant._id });
    if (existing) return res.status(409).json({ error: 'Already recorded.', errorAr: 'تم تسجيل حضور هذا الشخص بالفعل.' });

    const inPrayerWindow = now <= window.prayerEnd;
    const attendance = await Attendance.create({
      meeting: meeting._id,
      family: meeting.family,
      subjectType: 'SERVANT',
      servant: servant._id,
      scannedAt: now,
      method: 'QR',
      recordedBy: req.user._id,
      prayerPresent: inPrayerWindow,
      meetingPresent: true,
      late: now > window.start,
    });

    await logAudit(req, { action: 'attendance.servant.qr', entityType: 'Attendance', entityId: attendance._id });

    res.status(201).json({
      attendance,
      servant: {
        fullName: servant.fullName,
        profileImageUrl: servant.profileImageUrl,
        roleInFamily: servant.roleInFamily,
      },
      prayerPresent: inPrayerWindow,
    });
  } catch (err) {
    next(err);
  }
});

router.post('/servant/manual', requireRole('FAMILY_SECRETARY'), async (req, res, next) => {
  try {
    const { meetingId, servantId, prayerPresent, meetingPresent, notes } = req.body;
    const { meeting, now } = await loadMeetingInWindow(meetingId);

    const membership = await FamilyMembership.findOne({ user: servantId, family: meeting.family, status: 'ACTIVE' });
    if (!membership) return res.status(403).json({ error: 'Servant not an active member of your family.' });

    const existing = await Attendance.findOne({ meeting: meeting._id, servant: servantId });
    if (existing) return res.status(409).json({ error: 'Already recorded.', errorAr: 'تم تسجيل حضور هذا الشخص بالفعل.' });

    const attendance = await Attendance.create({
      meeting: meeting._id,
      family: meeting.family,
      subjectType: 'SERVANT',
      servant: servantId,
      scannedAt: now,
      method: 'MANUAL',
      recordedBy: req.user._id,
      prayerPresent: Boolean(prayerPresent),
      meetingPresent: meetingPresent !== false,
      notes,
    });

    await logAudit(req, { action: 'attendance.servant.manual', entityType: 'Attendance', entityId: attendance._id });

    res.status(201).json({ attendance });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
