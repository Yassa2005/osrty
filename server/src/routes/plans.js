const express = require('express');
const MeetingPlan = require('../models/MeetingPlan');
const Meeting = require('../models/Meeting');
const Attendance = require('../models/Attendance');
const Family = require('../models/Family');

const { requireAuth, requireRole } = require('../middleware/auth');
const { logAudit } = require('../middleware/audit');

const router = express.Router();
router.use(requireAuth);

const DAY_INDEX = { SUN: 0, MON: 1, TUE: 2, WED: 3, THU: 4, FRI: 5, SAT: 6 };

function addCalendarMonths(date, months) {
  const result = new Date(date);
  const originalDay = result.getUTCDate();
  result.setUTCDate(1);
  result.setUTCMonth(result.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(result.getUTCFullYear(), result.getUTCMonth() + 1, 0)).getUTCDate();
  result.setUTCDate(Math.min(originalDay, lastDay));
  return result;
}

function endDateForPlanType(startDate, type) {
  const months = { QUARTERLY: 3, HALF_YEAR: 6, ANNUAL: 12 }[type];
  if (!months) return null;
  const endExclusive = addCalendarMonths(startDate, months);
  endExclusive.setUTCDate(endExclusive.getUTCDate() - 1);
  return endExclusive;
}


function generateMeetingDatesUtc(startDate, endDate, meetingDay) {
  const targetDow = DAY_INDEX[meetingDay];
  if (targetDow === undefined) return [];
  const cursor = new Date(startDate);
  const end = new Date(endDate);
  const diff = (targetDow - cursor.getUTCDay() + 7) % 7;
  cursor.setUTCDate(cursor.getUTCDate() + diff);
  const dates = [];
  while (cursor <= end) {
    dates.push(new Date(cursor));
    cursor.setUTCDate(cursor.getUTCDate() + 7);
  }
  return dates;
}

// Kept/exported for backward compatibility with any existing consumers.
function generateMeetingDates(startDate, endDate, meetingDay) {
  const targetDow = DAY_INDEX[meetingDay];
  if (targetDow === undefined) return [];
  const dates = [];
  const cursor = new Date(startDate);
  const diff = (targetDow - cursor.getDay() + 7) % 7;
  cursor.setDate(cursor.getDate() + diff);
  while (cursor <= endDate) {
    dates.push(new Date(cursor));
    cursor.setDate(cursor.getDate() + 7);
  }
  return dates;
}

function familyIdFor(req) {
  return req.user.role === 'ADMIN' || req.user.role === 'SUPER_ADMIN' ? req.query.familyId || req.user.family : req.user.family;
}

async function getPlanForSecretary(req, id) {
  return MeetingPlan.findOne({ _id: id, family: req.user.family });
}

router.get('/', async (req, res, next) => {
  try {
    const familyId = familyIdFor(req);
    const plans = await MeetingPlan.find({ family: familyId }).sort({ createdAt: -1 });
    const planIds = plans.map((p) => p._id);
    const counts = await Meeting.aggregate([
      { $match: { plan: { $in: planIds } } },
      { $group: { _id: '$plan', count: { $sum: 1 } } },
    ]);
    const countMap = new Map(counts.map((x) => [String(x._id), x.count]));
    res.json({
      plans: plans.map((p) => ({ ...p.toObject(), sessionCount: countMap.get(String(p._id)) || 0 })),
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', async (req, res, next) => {
  try {
    const familyId = req.user.role === 'ADMIN' || req.user.role === 'SUPER_ADMIN' ? req.query.familyId || req.user.family : req.user.family;
    const plan = await MeetingPlan.findOne({ _id: req.params.id, family: familyId });
    if (!plan) return res.status(404).json({ error: 'Plan not found.', errorAr: 'الخطة غير موجودة.' });

    const sessions = await Meeting.find({ plan: plan._id })
      .sort({ date: 1, createdAt: 1 })
      .populate('responsibleServant', 'fullName')
      .populate('planB.responsibleServant', 'fullName');

    res.json({ plan, sessions });
  } catch (err) {
    next(err);
  }
});

// Create an EMPTY editable plan. Sessions are added manually afterwards.
router.post('/', requireRole('FAMILY_SECRETARY'), async (req, res, next) => {
  try {
    const { type, name, description, startDate, endDate, meetingDay, autoGenerate, startTime, durationMinutes } = req.body;
    if (!type || !startDate) {
      return res.status(400).json({ error: 'type and startDate are required.' });
    }

    const family = await Family.findById(req.user.family);
    if (!family || !family.currentFamilyYear) {
      return res.status(400).json({ error: 'Family has no active service year.' });
    }

    const start = new Date(startDate);
    if (Number.isNaN(start.getTime())) {
      return res.status(400).json({ error: 'Invalid start date.', errorAr: 'تاريخ بداية غير صالح.' });
    }

    let end;
    if (endDate) {
      end = new Date(endDate);
    } else {
      end = endDateForPlanType(start, type);
    }
    if (!end || Number.isNaN(end.getTime()) || end < start) {
      return res.status(400).json({ error: 'A valid endDate is required for this planning mode.', errorAr: 'يجب إدخال تاريخ نهاية صالح لهذه الطريقة.' });
    }
    if (autoGenerate && DAY_INDEX[meetingDay] === undefined) {
      return res.status(400).json({ error: 'meetingDay is required for automatic planning.', errorAr: 'يجب اختيار يوم الاجتماع عند استخدام التخطيط التلقائي.' });
    }

    const plan = await MeetingPlan.create({
      family: family._id,
      familyYear: family.currentFamilyYear,
      type,
      name: name || '',
      description: description || '',
      startDate: start,
      endDate: end,
      meetingDay: meetingDay || undefined,
      status: 'DRAFT',
      createdBy: req.user._id,
    });

    let meetingsGenerated = 0;
    if (autoGenerate) {
      const familyStartTime = family.regularMeetingStartTime || '18:00';
      const familyDuration = family.regularMeetingDurationMinutes || 90;
      const dates = generateMeetingDatesUtc(start, end, meetingDay);
      if (dates.length) {
        const docs = dates.map((date) => ({
          family: family._id,
          familyYear: plan.familyYear,
          plan: plan._id,
          date,
          startTime: startTime || familyStartTime,
          durationMinutes: Number(durationMinutes) || familyDuration,
          prayerWindowMinutes: 30,
          title: '',
          topic: '',
          description: '',
          plannedActivities: [],
          notes: '',
          spiritualGoal: '',
          serviceGoal: '',
          mainObjective: '',
          expectedOutcome: '',
          location: family.usualLocation || '',
          isManuallyAdded: false,
          status: 'SCHEDULED',
        }));
        const created = await Meeting.insertMany(docs);
        meetingsGenerated = created.length;
      }
    }

    await logAudit(req, {
      action: 'plan.create', entityType: 'MeetingPlan', entityId: plan._id,
      metadata: { autoGenerate: Boolean(autoGenerate), meetingDay: meetingDay || null, meetingsGenerated },
    });
    res.status(201).json({ plan, meetingsGenerated, sessions: [] });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', requireRole('FAMILY_SECRETARY'), async (req, res, next) => {
  try {
    const plan = await getPlanForSecretary(req, req.params.id);
    if (!plan) return res.status(404).json({ error: 'Plan not found.' });

    const allowed = ['status', 'name', 'description', 'startDate', 'endDate', 'meetingDay'];
    for (const field of allowed) {
      if (req.body[field] !== undefined) plan[field] = req.body[field] || undefined;
    }

    if (plan.endDate < plan.startDate) {
      return res.status(400).json({ error: 'endDate must be after startDate.', errorAr: 'تاريخ النهاية يجب أن يكون بعد تاريخ البداية.' });
    }

    const outsideSessionCount = await Meeting.countDocuments({
      plan: plan._id,
      $or: [
        { date: { $lt: plan.startDate } },
        { date: { $gt: plan.endDate } },
      ],
    });
    if (outsideSessionCount > 0) {
      return res.status(400).json({
        error: 'Plan dates cannot exclude existing sessions. Move or delete those sessions first.',
        errorAr: 'لا يمكن تغيير حدود الخطة بما يُخرج أيامًا موجودة منها. انقل هذه الأيام أو احذفها أولًا.',
      });
    }

    await plan.save();
    await logAudit(req, { action: 'plan.update', entityType: 'MeetingPlan', entityId: plan._id });
    res.json({ plan });
  } catch (err) {
    next(err);
  }
});

// Delete a plan and its sessions - Secretary only. Historical plan data is explicitly removed by this action.
router.delete('/:id', requireRole('FAMILY_SECRETARY'), async (req, res, next) => {
  try {
    const plan = await getPlanForSecretary(req, req.params.id);
    if (!plan) return res.status(404).json({ error: 'Plan not found.', errorAr: 'الخطة غير موجودة.' });

    const sessionIds = await Meeting.find({ plan: plan._id }).distinct('_id');
    const sessionCount = sessionIds.length;
    if (sessionIds.length) await Attendance.deleteMany({ meeting: { $in: sessionIds } });
    await Meeting.deleteMany({ plan: plan._id });
    await plan.deleteOne();

    await logAudit(req, {
      action: 'plan.delete',
      entityType: 'MeetingPlan',
      entityId: plan._id,
      metadata: { sessionCount },
    });

    res.json({ message: 'Plan deleted.', messageAr: 'تم حذف الخطة وجميع أيامها.' });
  } catch (err) {
    next(err);
  }
});

// Add a manual session to an existing plan at any date within the plan range.
router.post('/:id/sessions', requireRole('FAMILY_SECRETARY'), async (req, res, next) => {
  try {
    const plan = await getPlanForSecretary(req, req.params.id);
    if (!plan) return res.status(404).json({ error: 'Plan not found.' });

    const family = await Family.findById(req.user.family);
    const { date, startTime, durationMinutes } = req.body;
    if (!date) return res.status(400).json({ error: 'date is required.' });

    const sessionDate = new Date(date);
    if (Number.isNaN(sessionDate.getTime())) return res.status(400).json({ error: 'Invalid date.', errorAr: 'تاريخ غير صالح.' });
    if (sessionDate < plan.startDate || sessionDate > plan.endDate) {
      return res.status(400).json({ error: 'Session date must be within the plan range.' });
    }

    const session = await Meeting.create({
      ...req.body,
      family: family._id,
      familyYear: plan.familyYear,
      plan: plan._id,
      date: sessionDate,
      startTime: startTime || family.regularMeetingStartTime || '18:00',
      durationMinutes: durationMinutes || family.regularMeetingDurationMinutes || 90,
      location: req.body.location ?? family.usualLocation,
      isManuallyAdded: true,
    });

    await logAudit(req, { action: 'plan.session.create', entityType: 'Meeting', entityId: session._id, metadata: { planId: plan._id } });
    res.status(201).json({ session: await session.populate('responsibleServant', 'fullName') });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/sessions/:sessionId', requireRole('FAMILY_SECRETARY'), async (req, res, next) => {
  try {
    const plan = await getPlanForSecretary(req, req.params.id);
    if (!plan) return res.status(404).json({ error: 'Plan not found.' });

    const session = await Meeting.findOne({ _id: req.params.sessionId, plan: plan._id, family: req.user.family });
    if (!session) return res.status(404).json({ error: 'Session not found.' });

    const editable = [
      'date', 'startTime', 'durationMinutes', 'title', 'topic', 'responsibleServant',
      'location', 'description', 'plannedActivities', 'notes', 'spiritualGoal',
      'serviceGoal', 'mainObjective', 'expectedOutcome', 'planB', 'status',
    ];

    for (const field of editable) {
      if (req.body[field] !== undefined) session[field] = req.body[field];
    }

    if (session.date < plan.startDate || session.date > plan.endDate) {
      return res.status(400).json({ error: 'Session date must be within the plan range.' });
    }

    await session.save();
    await logAudit(req, { action: 'plan.session.update', entityType: 'Meeting', entityId: session._id, metadata: { planId: plan._id } });
    await session.populate('responsibleServant', 'fullName');
    await session.populate('planB.responsibleServant', 'fullName');
    res.json({ session });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id/sessions/:sessionId', requireRole('FAMILY_SECRETARY'), async (req, res, next) => {
  try {
    const plan = await getPlanForSecretary(req, req.params.id);
    if (!plan) return res.status(404).json({ error: 'Plan not found.' });

    const session = await Meeting.findOne({ _id: req.params.sessionId, plan: plan._id, family: req.user.family });
    if (!session) return res.status(404).json({ error: 'Session not found.' });

    await session.deleteOne();
    await logAudit(req, { action: 'plan.session.delete', entityType: 'Meeting', entityId: session._id, metadata: { planId: plan._id } });
    res.json({ message: 'Session deleted.', messageAr: 'تم حذف اليوم من الخطة.' });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/sessions/:sessionId/duplicate', requireRole('FAMILY_SECRETARY'), async (req, res, next) => {
  try {
    const plan = await getPlanForSecretary(req, req.params.id);
    if (!plan) return res.status(404).json({ error: 'Plan not found.' });

    const source = await Meeting.findOne({ _id: req.params.sessionId, plan: plan._id, family: req.user.family }).lean();
    if (!source) return res.status(404).json({ error: 'Session not found.' });

    const requestedDate = req.body.date ? new Date(req.body.date) : new Date(source.date);
    if (Number.isNaN(requestedDate.getTime()) || requestedDate < plan.startDate || requestedDate > plan.endDate) {
      return res.status(400).json({ error: 'A valid new date within the plan range is required.' });
    }

    delete source._id;
    delete source.createdAt;
    delete source.updatedAt;
    const duplicate = await Meeting.create({
      ...source,
      date: requestedDate,
      isManuallyAdded: true,
      title: source.title ? `${source.title} (نسخة)` : source.title,
    });

    await logAudit(req, { action: 'plan.session.duplicate', entityType: 'Meeting', entityId: duplicate._id, metadata: { planId: plan._id, sourceId: req.params.sessionId } });
    await duplicate.populate('responsibleServant', 'fullName');
    await duplicate.populate('planB.responsibleServant', 'fullName');
    res.status(201).json({ session: duplicate });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
module.exports.generateMeetingDates = generateMeetingDates;
