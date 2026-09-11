const express = require('express');
const LibraryItem = require('../models/LibraryItem');
const Family = require('../models/Family');
const { requireAuth, requireRole, requireAdminPermission } = require('../middleware/auth');
const { logAudit } = require('../middleware/audit');

const router = express.Router();
router.use(requireAuth);

function visibleFilter(user) {
  if (user.role === 'ADMIN' || user.role === 'SUPER_ADMIN') return { status: 'ACTIVE' };
  return {
    status: 'ACTIVE',
    $or: [
      { visibility: 'PUBLIC' },
      ...(user.family ? [{ visibility: 'FAMILY_ONLY', family: user.family }] : []),
    ],
  };
}

router.get('/', async (req, res, next) => {
  try {
    const { q, category, tag, visibility } = req.query;
    const filter = visibleFilter(req.user);
    if (category) filter.category = category;
    if (tag) filter.tags = tag;
    if (visibility && (req.user.role === 'ADMIN' || req.user.role === 'SUPER_ADMIN')) filter.visibility = visibility;
    if (q) filter.$text = { $search: q };

    const items = await LibraryItem.find(filter)
      .sort({ createdAt: -1 })
      .limit(250)
      .populate('createdBy', 'fullName role')
      .populate('family', 'name');

    res.json({ items });
  } catch (err) {
    next(err);
  }
});

router.get('/categories', requireRole('FAMILY_SECRETARY', 'FAMILY_SERVANT', 'ADMIN'), async (_req, res) => {
  res.json({
    categories: [
      ['BOOKS', 'كتب'], ['SOURCES', 'مصادر'], ['SPEAKERS', 'متحدثون'], ['VIDEOS', 'فيديوهات'],
      ['DISCUSSIONS', 'مناقشات'], ['MEETING_IDEAS', 'أفكار اجتماعات'], ['CHURCH_NEWS', 'أخبار الكنيسة'],
      ['LESSONS', 'دروس'], ['ACTIVITIES', 'أنشطة'], ['SERVICE_RESOURCES', 'موارد خدمة'],
      ['DOCUMENTS', 'مستندات'], ['MEDIA', 'وسائط'], ['OTHER', 'أخرى'],
    ],
  });
});

router.post('/', requireRole('FAMILY_SECRETARY', 'ADMIN'), async (req, res, next) => {
  try {
    const { title, description, content, category, url, fileUrl, author, date, tags, visibility = 'PUBLIC' } = req.body;
    if (!title || !category) return res.status(400).json({ error: 'Title and category are required.', errorAr: 'العنوان والتصنيف مطلوبان.' });
    if (!['PUBLIC', 'FAMILY_ONLY'].includes(visibility)) return res.status(400).json({ error: 'Invalid visibility.', errorAr: 'اختيار الظهور غير صحيح.' });

    let family = null;
    if (req.user.role === 'FAMILY_SECRETARY') {
      if (!req.user.family) return res.status(400).json({ error: 'Secretary has no family.', errorAr: 'أمين الأسرة غير مرتبط بأسرة.' });
      family = req.user.family;
      if (visibility === 'PUBLIC') family = null;
    } else if (req.body.family) {
      family = req.body.family;
      const exists = await Family.exists({ _id: family });
      if (!exists) return res.status(404).json({ error: 'Family not found.', errorAr: 'الأسرة غير موجودة.' });
    }

    const item = await LibraryItem.create({
      title, description, content, category, url, fileUrl, author, date, tags: Array.isArray(tags) ? tags : [],
      visibility, family, createdBy: req.user._id,
    });
    await item.populate('createdBy', 'fullName role');
    await item.populate('family', 'name');
    await logAudit(req, { action: 'library.create', entityType: 'LibraryItem', entityId: item._id, metadata: { visibility, family: family ? String(family) : null } });
    res.status(201).json({ item });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id', requireRole('FAMILY_SECRETARY', 'ADMIN'), async (req, res, next) => {
  try {
    const item = await LibraryItem.findById(req.params.id);
    if (!item) return res.status(404).json({ error: 'Not found.', errorAr: 'المحتوى غير موجود.' });

    const isAdmin = req.user.role === 'ADMIN' || req.user.role === 'SUPER_ADMIN';
    if (!isAdmin && (!req.user.family || String(item.family) !== String(req.user.family))) {
      return res.status(403).json({ error: 'Not permitted.', errorAr: 'لا تملك صلاحية تعديل هذا المحتوى.' });
    }

    const allowed = ['title', 'description', 'content', 'category', 'url', 'fileUrl', 'author', 'date', 'tags'];
    allowed.forEach((field) => {
      if (req.body[field] !== undefined) item[field] = req.body[field];
    });
    if (req.body.visibility !== undefined) {
      if (!['PUBLIC', 'FAMILY_ONLY'].includes(req.body.visibility)) return res.status(400).json({ error: 'Invalid visibility.', errorAr: 'اختيار الظهور غير صحيح.' });
      item.visibility = req.body.visibility;
    }
    if (isAdmin && req.body.family !== undefined) item.family = req.body.family || null;
    if (!isAdmin) item.family = req.user.family;
    if (item.visibility === 'PUBLIC') item.family = null;
    await item.save();
    await item.populate('createdBy', 'fullName role');
    await item.populate('family', 'name');
    await logAudit(req, { action: 'library.update', entityType: 'LibraryItem', entityId: item._id });
    res.json({ item });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', requireRole('ADMIN'), requireAdminPermission('moderateLibrary'), async (req, res, next) => {
  try {
    const item = await LibraryItem.findByIdAndUpdate(req.params.id, { status: 'ARCHIVED' }, { new: true });
    if (!item) return res.status(404).json({ error: 'Not found.', errorAr: 'المحتوى غير موجود.' });
    await logAudit(req, { action: 'library.delete', entityType: 'LibraryItem', entityId: item._id });
    res.json({ message: 'Library item deleted.', item });
  } catch (err) {
    next(err);
  }
});

router.patch('/:id/archive', requireRole('ADMIN'), requireAdminPermission('moderateLibrary'), async (req, res, next) => {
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
