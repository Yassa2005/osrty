const express = require('express');
const Speaker = require('../models/Speaker');
const { requireAuth, requireRole } = require('../middleware/auth');
const { logAudit } = require('../middleware/audit');

const router = express.Router();
router.use(requireAuth);

router.get('/', async (req, res, next) => {
  try {
    const { q } = req.query;
    const filter = {};
    if (q) filter.$or = [{ name: new RegExp(q, 'i') }, { field: new RegExp(q, 'i') }];
    const speakers = await Speaker.find(filter).sort({ name: 1 });
    res.json({ speakers });
  } catch (err) {
    next(err);
  }
});

router.post('/', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const speaker = await Speaker.create({ ...req.body, createdBy: req.user._id });
    await logAudit(req, { action: 'speaker.create', entityType: 'Speaker', entityId: speaker._id });
    res.status(201).json({ speaker });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const speaker = await Speaker.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!speaker) return res.status(404).json({ error: 'Not found.' });
    await logAudit(req, { action: 'speaker.update', entityType: 'Speaker', entityId: speaker._id });
    res.json({ speaker });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
