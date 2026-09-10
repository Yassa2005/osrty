const mongoose = require('mongoose');

const libraryItemSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, index: 'text' },
    description: { type: String, trim: true },
    content: { type: String },
    category: {
      type: String,
      enum: ['BOOKS', 'SOURCES', 'SPEAKERS', 'VIDEOS', 'DISCUSSIONS', 'MEETING_IDEAS', 'CHURCH_NEWS', 'LESSONS', 'ACTIVITIES', 'SERVICE_RESOURCES', 'DOCUMENTS', 'MEDIA', 'OTHER'],
      required: true,
    },
    url: { type: String, trim: true },
    fileUrl: { type: String, trim: true },
    author: { type: String, trim: true },
    date: { type: Date },
    tags: [{ type: String, index: true }],
    visibility: { type: String, enum: ['PUBLIC', 'FAMILY_ONLY'], default: 'PUBLIC', index: true },
    family: { type: mongoose.Schema.Types.ObjectId, ref: 'Family', default: null, index: true },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    status: { type: String, enum: ['ACTIVE', 'ARCHIVED'], default: 'ACTIVE', index: true },
  },
  { timestamps: true }
);

libraryItemSchema.pre('validate', function validateVisibility(next) {
  if (this.visibility === 'FAMILY_ONLY' && !this.family) {
    this.invalidate('family', 'Family-only library items must belong to a family.');
  }
  if (this.visibility === 'PUBLIC') this.family = this.family || null;
  next();
});

module.exports = mongoose.model('LibraryItem', libraryItemSchema);
