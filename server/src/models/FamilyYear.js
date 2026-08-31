const mongoose = require('mongoose');

const familyYearSchema = new mongoose.Schema(
  {
    family: { type: mongoose.Schema.Types.ObjectId, ref: 'Family', required: true, index: true },
    label: { type: String, required: true }, // e.g. "2025/2026"
    startDate: { type: Date, required: true },
    endDate: { type: Date },
    secretary: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    status: { type: String, enum: ['ACTIVE', 'COMPLETED'], default: 'ACTIVE' },
  },
  { timestamps: true }
);

familyYearSchema.index({ family: 1, label: 1 }, { unique: true });

module.exports = mongoose.model('FamilyYear', familyYearSchema);
