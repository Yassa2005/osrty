const express = require('express');
const MeetingPlan = require('../models/MeetingPlan');
const Meeting = require('../models/Meeting');
const Family = require('../models/Family');

const { requireAuth, requireRole } = require('../middleware/auth');
const { logAudit } = require('../middleware/audit');

const router = express.Router();
router.use(requireAuth);

const DAY_INDEX = { SUN: 0, MON: 1, TUE: 2, WED: 3, THU: 4, FRI: 5, SAT: 6 };

// Generates every occurrence of `meetingDay` between startDate and endDate (inclusive).
function generateMeetingDates(startDate, endDate, meetingDay) {
  const targetDow = DAY_INDEX[meetingDay];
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

router.get('/', async (req, res, next) => {
  try {
    const familyId = req.user.role === 'ADMIN' || req.user.role === 'SUPER_ADMIN' ? req.query.familyId : req.user.family;
    const plans = await MeetingPlan.find({ family: familyId }).sort({ createdAt: -1 });
    res.json({ plans });
  } catch (err) {
    next(err);
  }
});

// Create a plan and auto-generate its meetings.
router.post('/', requireRole('FAMILY_SECRETARY'), async (req, res, next) => {
  try {
    const { type, startDate, endDate, meetingDay, startTime, durationMinutes } = req.body;
    if (!type || !startDate || !endDate || !meetingDay) {
      return res.status(400).json({ error: 'type, startDate, endDate and meetingDay are required.' });
    }

    const family = await Family.findById(req.user.family);
    if (!family || !family.currentFamilyYear) {
      return res.status(400).json({ error: 'Family has no active service year.' });
    }

    const start = new Date(startDate);
    const end = new Date(endDate);
    if (end < start) {
      return res.status(400).json({ error: 'endDate must be after startDate.' });
    }

    const plan = await MeetingPlan.create({
      family: family._id,
      familyYear: family.currentFamilyYear,
      type,
      startDate: start,
      endDate: end,
      meetingDay,
      status: 'DRAFT',
      createdBy: req.user._id,
    });

    const dates = generateMeetingDates(start, end, meetingDay);
    const meetings = await Meeting.insertMany(
      dates.map((date) => ({
        family: family._id,
        familyYear: family.currentFamilyYear,
        plan: plan._id,
        date,
        startTime: startTime || family.regularMeetingStartTime || '18:00',
        durationMinutes: durationMinutes || family.regularMeetingDurationMinutes || 90,
        location: family.usualLocation,
        isManuallyAdded: false,
      }))
    );

    await logAudit(req, { action: 'plan.create', entityType: 'MeetingPlan', entityId: plan._id, metadata: { meetingsGenerated: meetings.length } });

    res.status(201).json({ plan, meetingsGenerated: meetings.length, meetings });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', requireRole('FAMILY_SECRETARY'), async (req, res, next) => {
  try {
    const plan = await MeetingPlan.findOne({ _id: req.params.id, family: req.user.family });
    if (!plan) return res.status(404).json({ error: 'Plan not found.' });

    const allowed = ['status'];
    for (const field of allowed) {
      if (req.body[field] !== undefined) plan[field] = req.body[field];
    }
    await plan.save();

    await logAudit(req, { action: 'plan.update', entityType: 'MeetingPlan', entityId: plan._id });

    res.json({ plan });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
module.exports.generateMeetingDates = generateMeetingDates;
