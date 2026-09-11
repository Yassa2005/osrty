const express = require('express');
const bcrypt = require('bcryptjs');

const User = require('../models/User');
const Family = require('../models/Family');
const FamilyYear = require('../models/FamilyYear');
const FamilyMembership = require('../models/FamilyMembership');
const FamilyRegistrationRequest = require('../models/FamilyRegistrationRequest');
const AdminRequest = require('../models/AdminRequest');
const PasswordRecoveryRequest = require('../models/PasswordRecoveryRequest');
const Beneficiary = require('../models/Beneficiary');
const AuditLog = require('../models/AuditLog');
const Notification = require('../models/Notification');
const Meeting = require('../models/Meeting');
const MeetingPlan = require('../models/MeetingPlan');
const Attendance = require('../models/Attendance');
const BeneficiaryFamilyAssociation = require('../models/BeneficiaryFamilyAssociation');
const LibraryItem = require('../models/LibraryItem');

const { requireAuth, requireRole, requireAdminPermission } = require('../middleware/auth');
const { logAudit } = require('../middleware/audit');
const { sendEmail } = require('../utils/email');
const { newQrToken } = require('../utils/qr');

const router = express.Router();
router.use(requireAuth, requireRole('ADMIN'));

// ---------- FAMILY REGISTRATION REQUESTS ----------
router.get('/family-requests', async (req, res, next) => {
  try {
    const status = req.query.status || 'PENDING';
    const requests = await FamilyRegistrationRequest.find({ status }).sort({ createdAt: -1 });
    res.json({ requests });
  } catch (err) {
    next(err);
  }
});

router.post('/family-requests/:id/approve', async (req, res, next) => {
  try {
    const request = await FamilyRegistrationRequest.findById(req.params.id);
    if (!request) return res.status(404).json({ error: 'Request not found.' });
    if (request.status !== 'PENDING') {
      return res.status(409).json({ error: 'Request already reviewed.', errorAr: 'تمت مراجعة هذا الطلب بالفعل.' });
    }

    // Create the Secretary user (active immediately - they created their own password already)
    const secretary = await User.create({
      fullName: request.applicantFullName,
      nationalId: request.applicantNationalId,
      nationalIdImageUrl: request.applicantNationalIdImageUrl,
      phone: request.applicantPhone,
      email: request.applicantEmail,
      passwordHash: request.passwordHash,
      role: 'FAMILY_SECRETARY',
      qrToken: newQrToken('SRV'),
      status: 'ACTIVE',
    });

    const family = await Family.create({
      name: request.familyName,
      church: request.church,
      universities: request.universities,
      faculties: request.faculties,
      targetYearsOrGroups: request.targetYearsOrGroups,
      regularMeetingDay: request.regularMeetingDay,
      regularMeetingStartTime: request.regularMeetingStartTime,
      regularMeetingDurationMinutes: request.regularMeetingDurationMinutes,
      usualLocation: request.usualLocation,
    });

    const now = new Date();
    const familyYear = await FamilyYear.create({
      family: family._id,
      label: `${now.getFullYear()}/${now.getFullYear() + 1}`,
      startDate: now,
      secretary: secretary._id,
      status: 'ACTIVE',
    });

    family.currentFamilyYear = familyYear._id;
    await family.save();

    secretary.family = family._id;
    await secretary.save();

    await FamilyMembership.create({
      user: secretary._id,
      family: family._id,
      familyYear: familyYear._id,
      roleInFamily: 'SECRETARY',
      status: 'ACTIVE',
    });

    request.status = 'APPROVED';
    request.reviewedBy = req.user._id;
    request.reviewedAt = new Date();
    request.createdFamily = family._id;
    request.createdUser = secretary._id;
    await request.save();

    await Notification.create({
      user: secretary._id,
      type: 'FAMILY_APPROVED',
      title: 'Your family has been approved',
      body: `${family.name} is now active. You can log in and start managing your family.`,
    });
    await sendEmail({
      to: secretary.email,
      subject: 'OSRTY - Family approved',
      text: `Your family "${family.name}" has been approved. You can now log in at ${process.env.CLIENT_URL}/login`,
    });

    await logAudit(req, { action: 'family_request.approve', entityType: 'Family', entityId: family._id });

    res.json({ message: 'Family approved.', family, secretary });
  } catch (err) {
    next(err);
  }
});

router.post('/family-requests/:id/reject', async (req, res, next) => {
  try {
    const { reason } = req.body;
    if (!reason) {
      return res.status(400).json({ error: 'A rejection reason is required.', errorAr: 'سبب الرفض مطلوب.' });
    }
    const request = await FamilyRegistrationRequest.findById(req.params.id);
    if (!request) return res.status(404).json({ error: 'Request not found.' });
    if (request.status !== 'PENDING') {
      return res.status(409).json({ error: 'Request already reviewed.' });
    }

    request.status = 'REJECTED';
    request.reviewedBy = req.user._id;
    request.reviewedAt = new Date();
    request.rejectionReason = reason;
    await request.save();

    await sendEmail({
      to: request.applicantEmail,
      subject: 'OSRTY - Family request update',
      text: `Your family registration request was not approved. Reason: ${reason}`,
    });

    await logAudit(req, { action: 'family_request.reject', entityType: 'FamilyRegistrationRequest', entityId: request._id, metadata: { reason } });

    res.json({ message: 'Request rejected.', request });
  } catch (err) {
    next(err);
  }
});

// ---------- ADMIN REQUESTS ----------
router.get('/admin-requests', async (req, res, next) => {
  try {
    const status = req.query.status || 'PENDING';
    const requests = await AdminRequest.find({ status }).sort({ createdAt: -1 });
    res.json({ requests });
  } catch (err) {
    next(err);
  }
});

router.post('/admin-requests/:id/approve', async (req, res, next) => {
  try {
    const request = await AdminRequest.findById(req.params.id);
    if (!request) return res.status(404).json({ error: 'Request not found.' });
    if (request.status !== 'PENDING') return res.status(409).json({ error: 'Already reviewed.' });

    const admin = await User.create({
      fullName: request.fullName,
      nationalId: request.nationalId,
      nationalIdImageUrl: request.nationalIdImageUrl,
      phone: request.phone,
      email: request.email,
      passwordHash: request.passwordHash,
      role: 'ADMIN',
      adminPermissions: { viewFamilies: true, manageFamilies: true, viewReports: true, viewLibrary: true, moderateLibrary: true, viewAudit: false },
      status: 'ACTIVE',
    });

    request.status = 'APPROVED';
    request.reviewedBy = req.user._id;
    request.reviewedAt = new Date();
    request.createdUser = admin._id;
    await request.save();

    await sendEmail({ to: admin.email, subject: 'OSRTY - Admin access approved', text: 'Your Admin access has been approved. You can now log in.' });
    await logAudit(req, { action: 'admin_request.approve', entityType: 'User', entityId: admin._id });

    res.json({ message: 'Admin approved.', admin });
  } catch (err) {
    next(err);
  }
});

router.post('/admin-requests/:id/reject', async (req, res, next) => {
  try {
    const { reason } = req.body;
    if (!reason) return res.status(400).json({ error: 'A rejection reason is required.' });

    const request = await AdminRequest.findById(req.params.id);
    if (!request) return res.status(404).json({ error: 'Request not found.' });
    if (request.status !== 'PENDING') return res.status(409).json({ error: 'Already reviewed.' });

    request.status = 'REJECTED';
    request.reviewedBy = req.user._id;
    request.reviewedAt = new Date();
    request.rejectionReason = reason;
    await request.save();

    await sendEmail({ to: request.email, subject: 'OSRTY - Admin request update', text: `Your admin access request was not approved. Reason: ${reason}` });
    await logAudit(req, { action: 'admin_request.reject', entityType: 'AdminRequest', entityId: request._id, metadata: { reason } });

    res.json({ message: 'Request rejected.' });
  } catch (err) {
    next(err);
  }
});

// ---------- MANAGE ADMINS (Super Admin only) ----------
router.get('/admins', requireRole('SUPER_ADMIN'), async (req, res, next) => {
  try {
    const admins = await User.find({ role: { $in: ['ADMIN', 'SUPER_ADMIN'] } }).sort({ createdAt: -1 });
    res.json({ admins });
  } catch (err) {
    next(err);
  }
});

router.patch('/admins/:id/deactivate', requireRole('SUPER_ADMIN'), async (req, res, next) => {
  try {
    const admin = await User.findById(req.params.id);
    if (!admin || !['ADMIN', 'SUPER_ADMIN'].includes(admin.role)) {
      return res.status(404).json({ error: 'Admin not found.' });
    }
    admin.status = 'INACTIVE';
    await admin.save();
    await logAudit(req, { action: 'admin.deactivate', entityType: 'User', entityId: admin._id });
    res.json({ message: 'Admin deactivated.' });
  } catch (err) {
    next(err);
  }
});


router.patch('/admins/:id/permissions', requireRole('SUPER_ADMIN'), async (req, res, next) => {
  try {
    const admin = await User.findById(req.params.id);
    if (!admin || admin.role !== 'ADMIN') return res.status(404).json({ errorAr: 'المشرف غير موجود.' });
    const allowed = ['viewFamilies', 'manageFamilies', 'viewReports', 'viewLibrary', 'moderateLibrary', 'viewAudit'];
    admin.adminPermissions = admin.adminPermissions || {};
    for (const key of allowed) if (req.body[key] !== undefined) admin.adminPermissions[key] = Boolean(req.body[key]);
    await admin.save();
    await logAudit(req, { action: 'admin.permissions.update', entityType: 'User', entityId: admin._id, metadata: { permissions: admin.adminPermissions } });
    res.json({ admin });
  } catch (err) { next(err); }
});

router.patch('/families/:familyId/users/:userId', requireAdminPermission('manageFamilies'), async (req, res, next) => {
  try {
    const user = await User.findOne({ _id: req.params.userId, family: req.params.familyId, role: { $in: ['FAMILY_SECRETARY', 'FAMILY_SERVANT'] } });
    if (!user) return res.status(404).json({ errorAr: 'المستخدم غير موجود داخل هذه الأسرة.' });
    const allowed = ['fullName', 'phone', 'email', 'university', 'faculty', 'yearOrGrade', 'roleInFamily', 'profileImageUrl', 'status'];
    for (const key of allowed) if (req.body[key] !== undefined) user[key] = req.body[key];
    await user.save();
    await logAudit(req, { action: 'admin.user.update', entityType: 'User', entityId: user._id, metadata: { familyId: req.params.familyId } });
    res.json({ user });
  } catch (err) { next(err); }
});

router.patch('/families/:familyId/beneficiaries/:beneficiaryId', requireAdminPermission('manageFamilies'), async (req, res, next) => {
  try {
    const assoc = await BeneficiaryFamilyAssociation.findOne({ family: req.params.familyId, beneficiary: req.params.beneficiaryId, status: 'ACTIVE' });
    if (!assoc) return res.status(404).json({ errorAr: 'المخدوم غير موجود داخل هذه الأسرة.' });
    const beneficiary = await Beneficiary.findById(req.params.beneficiaryId);
    if (!beneficiary) return res.status(404).json({ errorAr: 'المخدوم غير موجود.' });
    const allowed = ['fullName', 'phone', 'dateOfBirth', 'university', 'faculty', 'academicYear', 'address', 'gender', 'emergencyContact', 'notes', 'profileImageUrl'];
    for (const key of allowed) if (req.body[key] !== undefined) beneficiary[key] = req.body[key];
    await beneficiary.save();
    await logAudit(req, { action: 'admin.beneficiary.update', entityType: 'Beneficiary', entityId: beneficiary._id, metadata: { familyId: req.params.familyId } });
    res.json({ beneficiary });
  } catch (err) { next(err); }
});

// ---------- FAMILIES (view, cross-family) ----------
router.get('/families', requireAdminPermission('viewFamilies'), async (req, res, next) => {
  try {
    const families = await Family.find().sort({ createdAt: -1 }).populate('currentFamilyYear').lean();
    const familyIds = families.map((f) => f._id);
    const [secretaries, servantCounts, beneficiaryCounts, planCounts] = await Promise.all([
      User.find({ family: { $in: familyIds }, role: 'FAMILY_SECRETARY', status: { $ne: 'ARCHIVED' } }).select('fullName email phone family').lean(),
      FamilyMembership.aggregate([{ $match: { family: { $in: familyIds }, roleInFamily: 'SERVANT', status: 'ACTIVE' } }, { $group: { _id: '$family', count: { $sum: 1 } } }]),
      BeneficiaryFamilyAssociation.aggregate([{ $match: { family: { $in: familyIds }, status: 'ACTIVE' } }, { $group: { _id: '$family', count: { $sum: 1 } } }]),
      MeetingPlan.aggregate([{ $match: { family: { $in: familyIds } } }, { $group: { _id: '$family', count: { $sum: 1 } } }]),
    ]);
    const map = (rows) => new Map(rows.map((r) => [String(r._id), r.count]));
    const servantMap = map(servantCounts); const beneficiaryMap = map(beneficiaryCounts); const planMap = map(planCounts);
    const secretaryMap = new Map(secretaries.map((u) => [String(u.family), u]));
    res.json({ families: families.map((f) => ({ ...f, secretary: secretaryMap.get(String(f._id)) || null, stats: { servants: servantMap.get(String(f._id)) || 0, beneficiaries: beneficiaryMap.get(String(f._id)) || 0, plans: planMap.get(String(f._id)) || 0 } })) });
  } catch (err) {
    next(err);
  }
});

router.get('/families/:id', requireAdminPermission('viewFamilies'), async (req, res, next) => {
  try {
    const family = await Family.findById(req.params.id).populate('currentFamilyYear');
    if (!family) return res.status(404).json({ error: 'Family not found.' });

    const [servantCount, beneficiaryCount] = await Promise.all([
      FamilyMembership.countDocuments({ family: family._id, status: 'ACTIVE' }),
      require('../models/BeneficiaryFamilyAssociation').countDocuments({ family: family._id, status: 'ACTIVE' }),
    ]);

    res.json({ family, stats: { servantCount, beneficiaryCount } });
  } catch (err) {
    next(err);
  }
});

router.get('/families/:id/overview', requireAdminPermission('viewFamilies'), async (req, res, next) => {
  try {
    const family = await Family.findById(req.params.id).populate('currentFamilyYear').lean();
    if (!family) return res.status(404).json({ error: 'Family not found.', errorAr: 'الأسرة غير موجودة.' });

    const [secretary, servants, associations, years, plans, meetings, attendance, library] = await Promise.all([
      User.findOne({ family: family._id, role: 'FAMILY_SECRETARY' }).select('fullName email phone status role profileImageUrl').lean(),
      User.find({ family: family._id, role: 'FAMILY_SERVANT' }).select('fullName email phone status role roleInFamily university faculty yearOrGrade createdAt').sort({ createdAt: -1 }).lean(),
      BeneficiaryFamilyAssociation.find({ family: family._id, status: 'ACTIVE' }).populate('beneficiary', 'fullName phone university faculty academicYear status').lean(),
      FamilyYear.find({ family: family._id }).sort({ startDate: -1 }).lean(),
      MeetingPlan.find({ family: family._id }).sort({ startDate: -1 }).limit(100).lean(),
      Meeting.find({ family: family._id }).sort({ date: -1 }).limit(100).select('date title topic status familyYear plan responsibleServant').populate('responsibleServant', 'fullName').lean(),
      Attendance.find({ family: family._id }).select('meeting subjectType meetingPresent prayerPresent scannedAt').lean(),
      LibraryItem.find({ family: family._id }).sort({ createdAt: -1 }).limit(100).lean(),
    ]);

    const completedMeetings = meetings.filter((m) => m.status === 'COMPLETED').length;
    const servantMeetings = attendance.filter((a) => a.subjectType === 'SERVANT');
    const attendanceRate = servantMeetings.length ? servantMeetings.filter((a) => a.meetingPresent).length / servantMeetings.length : 0;

    res.json({
      family,
      secretary,
      servants,
      beneficiaries: associations.map((a) => ({ ...(a.beneficiary || {}), associationStatus: a.status })),
      years,
      plans,
      meetings,
      reports: { completedMeetings, attendanceRecords: attendance.length, activePlans: plans.filter((p) => p.status === 'ACTIVE').length, attendanceRate },
      library: { total: library.length, publicCount: library.filter((x) => x.visibility === 'PUBLIC').length, privateCount: library.filter((x) => x.visibility === 'FAMILY_ONLY').length },
      stats: { activeServants: servants.filter((s) => s.status === 'ACTIVE').length, activeBeneficiaries: associations.length, plans: plans.length, meetings: meetings.length },
    });
  } catch (err) {
    next(err);
  }
});

// ---------- SUPER ADMIN RECOVERY APPROVALS ----------
router.get('/recovery-requests', requireRole('SUPER_ADMIN'), async (req, res, next) => {
  try {
    const requests = await PasswordRecoveryRequest.find({ requiresApproval: true, status: 'PENDING' })
      .populate('user', 'fullName email role')
      .sort({ createdAt: -1 });
    res.json({ requests });
  } catch (err) {
    next(err);
  }
});

router.post('/recovery-requests/:id/approve', requireRole('SUPER_ADMIN'), async (req, res, next) => {
  try {
    const record = await PasswordRecoveryRequest.findById(req.params.id).populate('user');
    if (!record) return res.status(404).json({ error: 'Request not found.' });

    record.status = 'APPROVED';
    record.approvedBy = req.user._id;
    await record.save();

    // NOTE: raw token was only known at creation time and was already
    // emailed in a real flow with SMTP configured. In dry-run mode the
    // original email is printed to the server console.
    await logAudit(req, { action: 'recovery.approve', entityType: 'User', entityId: record.user._id });

    res.json({ message: 'Recovery approved. The user can now use their reset link.' });
  } catch (err) {
    next(err);
  }
});

// ---------- SYSTEM ANALYTICS ----------
router.get('/analytics', requireAdminPermission('viewReports'), async (req, res, next) => {
  try {
    const [totalFamilies, activeFamilies, pendingFamilyRequests, totalServants, totalBeneficiaries, pendingAdminRequests] =
      await Promise.all([
        Family.countDocuments(),
        Family.countDocuments({ status: 'ACTIVE' }),
        FamilyRegistrationRequest.countDocuments({ status: 'PENDING' }),
        User.countDocuments({ role: { $in: ['FAMILY_SECRETARY', 'FAMILY_SERVANT'] }, status: 'ACTIVE' }),
        Beneficiary.countDocuments(),
        AdminRequest.countDocuments({ status: 'PENDING' }),
      ]);

    res.json({
      totalFamilies,
      activeFamilies,
      pendingFamilyRequests,
      totalServants,
      totalBeneficiaries,
      pendingAdminRequests,
    });
  } catch (err) {
    next(err);
  }
});

// ---------- AUDIT LOG ----------
router.get('/audit-logs', requireAdminPermission('viewAudit'), async (req, res, next) => {
  try {
    const { entityType, action, limit = 100 } = req.query;
    const filter = {};
    if (entityType) filter.entityType = entityType;
    if (action) filter.action = action;

    const logs = await AuditLog.find(filter)
      .sort({ createdAt: -1 })
      .limit(Math.min(Number(limit), 500))
      .populate('actor', 'fullName role');

    res.json({ logs });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
