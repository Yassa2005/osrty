const express = require('express');
const LibraryItem = require('../models/LibraryItem');
const { requireAuth, requireRole } = require('../middleware/auth');
const { logAudit } = require('../middleware/audit');

const router = express.Router();
router.use(requireAuth);

router.get('/', async (req, res, next) => {
  try {
    const { q, category, tag } = req.query;
    const filter = { status: 'ACTIVE' };
    if (category) filter.category = category;
    if (tag) filter.tags = tag;
    if (q) filter.$text = { $search: q };

    const items = await LibraryItem.find(filter).sort({ createdAt: -1 }).limit(200);
    res.json({ items });
  } catch (err) {
    next(err);
  }
});

router.post('/', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const item = await LibraryItem.create({ ...req.body, createdBy: req.user._id });
    await logAudit(req, { action: 'library.create', entityType: 'LibraryItem', entityId: item._id });
    res.status(201).json({ item });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const item = await LibraryItem.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
    if (!item) return res.status(404).json({ error: 'Not found.' });
    await logAudit(req, { action: 'library.update', entityType: 'LibraryItem', entityId: item._id });
    res.json({ item });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/archive', requireRole('ADMIN'), async (req, res, next) => {
  try {
    const item = await LibraryItem.findByIdAndUpdate(req.params.id, { status: 'ARCHIVED' }, { new: true });
    if (!item) return res.status(404).json({ error: 'Not found.' });
    await logAudit(req, { action: 'library.archive', entityType: 'LibraryItem', entityId: item._id });
    res.json({ item });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
