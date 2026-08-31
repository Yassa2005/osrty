const mongoose = require('mongoose');

const familySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    church: { type: String, required: true },
    universities: [{ type: String }],
    faculties: [{ type: String }],
    targetYearsOrGroups: { type: String },
    regularMeetingDay: {
      type: String,
      enum: ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'],
    },
    regularMeetingStartTime: { type: String }, // "18:00"
    regularMeetingDurationMinutes: { type: Number, default: 90 },
    usualLocation: { type: String },

    // current active service year, denormalized for quick dashboard reads
    currentFamilyYear: { type: mongoose.Schema.Types.ObjectId, ref: 'FamilyYear', default: null },

    status: { type: String, enum: ['ACTIVE', 'INACTIVE', 'ARCHIVED'], default: 'ACTIVE' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Family', familySchema);
