const express = require('express');
const ServantEvaluation = require('../models/ServantEvaluation');
const SecretaryEvaluation = require('../models/SecretaryEvaluation');
const Family = require('../models/Family');

const { requireAuth, requireRole } = require('../middleware/auth');
const { logAudit } = require('../middleware/audit');

const router = express.Router();
router.use(requireAuth);

// ---------- SECRETARY -> SERVANT EVALUATIONS ----------
router.post('/servants', requireRole('FAMILY_SECRETARY'), async (req, res, next) => {
  try {
    const { servantId, meetingId, roleOnThatDay, taskCompletion, rating, notes } = req.body;
    const family = await Family.findById(req.user.family);

    const evaluation = await ServantEvaluation.findOneAndUpdate(
      { servant: servantId, meeting: meetingId },
      {
        servant: servantId,
        meeting: meetingId,
        familyYear: family.currentFamilyYear,
        secretary: req.user._id,
        roleOnThatDay,
        taskCompletion,
        rating,
        notes,
      },
      { upsert: true, new: true, runValidators: true }
    );

    await logAudit(req, { action: 'evaluation.servant.upsert', entityType: 'ServantEvaluation', entityId: evaluation._id });

    res.status(201).json({ evaluation });
  } catch (err) {
    next(err);
  }
});

// Servant sees only their own evaluations. Secretary sees their family's.
router.get('/servants/:servantId', async (req, res, next) => {
  try {
    const isSelf = String(req.params.servantId) === String(req.user._id);
    const isOwnSecretary = req.user.role === 'FAMILY_SECRETARY';
    const isAdmin = req.user.role === 'ADMIN' || req.user.role === 'SUPER_ADMIN';

    if (!isSelf && !isOwnSecretary && !isAdmin) {
      return res.status(403).json({ error: 'Not permitted to view these evaluations.' });
    }

    const evaluations = await ServantEvaluation.find({ servant: req.params.servantId })
      .populate('meeting', 'date title')
      .sort({ createdAt: -1 });

    res.json({ evaluations });
  } catch (err) {
    next(err);
  }
});

// ---------- SERVANT -> SECRETARY EVALUATIONS (anonymous) ----------
router.post('/secretary', requireRole('FAMILY_SERVANT'), async (req, res, next) => {
  try {
    const { score, feedback } = req.body;
    const family = await Family.findById(req.user.family);
    const secretary = await require('../models/User').findOne({ family: family._id, role: 'FAMILY_SECRETARY' });
    if (!secretary) return res.status(404).json({ error: 'Secretary not found.' });

    await SecretaryEvaluation.findOneAndUpdate(
      { secretary: secretary._id, familyYear: family.currentFamilyYear, submittedBy: req.user._id },
      { score, feedback },
      { upsert: true, runValidators: true }
    );

    // Deliberately not returning the created document with submittedBy - anonymity by design.
    await logAudit(req, { action: 'evaluation.secretary.submit', entityType: 'SecretaryEvaluation', entityId: secretary._id, metadata: { anonymized: true } });

    res.status(201).json({ message: 'Evaluation submitted anonymously. Thank you.' });
  } catch (err) {
    next(err);
  }
});

// Secretary sees only the AGGREGATE + anonymous feedback text, never who submitted what.
router.get('/secretary/mine/summary', requireRole('FAMILY_SECRETARY'), async (req, res, next) => {
  try {
    const family = await Family.findById(req.user.family);
    const evaluations = await SecretaryEvaluation.find({
      secretary: req.user._id,
      familyYear: family.currentFamilyYear,
    }).select('score feedback createdAt'); // submittedBy is `select: false` on the schema

    const average = evaluations.length
      ? evaluations.reduce((sum, e) => sum + e.score, 0) / evaluations.length
      : null;

    res.json({
      averageScore: average,
      responseCount: evaluations.length,
      feedback: evaluations.map((e) => e.feedback).filter(Boolean),
    });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
