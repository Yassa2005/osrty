const mongoose = require('mongoose');

const libraryItemSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, index: 'text' },
    description: { type: String },
    category: {
      type: String,
      enum: ['BOOKS', 'SOURCES', 'SPEAKERS', 'VIDEOS', 'DISCUSSIONS', 'MEETING_IDEAS', 'CHURCH_NEWS'],
      required: true,
    },
    url: { type: String },
    fileUrl: { type: String },
    author: { type: String },
    date: { type: Date },
    tags: [{ type: String, index: true }],
    status: { type: String, enum: ['ACTIVE', 'ARCHIVED'], default: 'ACTIVE' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('LibraryItem', libraryItemSchema);
