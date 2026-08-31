const mongoose = require('mongoose');

const attendanceSchema = new mongoose.Schema(
  {
    meeting: { type: mongoose.Schema.Types.ObjectId, ref: 'Meeting', required: true, index: true },
    family: { type: mongoose.Schema.Types.ObjectId, ref: 'Family', required: true },

    subjectType: { type: String, enum: ['SERVANT', 'BENEFICIARY'], required: true },
    servant: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    beneficiary: { type: mongoose.Schema.Types.ObjectId, ref: 'Beneficiary', default: null },

    scannedAt: { type: Date, required: true },
    method: { type: String, enum: ['QR', 'MANUAL'], required: true },
    recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },

    // Servants only:
    prayerPresent: { type: Boolean, default: null },
    meetingPresent: { type: Boolean, default: null },
    late: { type: Boolean, default: false },

    notes: { type: String },
  },
  { timestamps: true }
);

// Prevent duplicate attendance for the same person + meeting.
attendanceSchema.index(
  { meeting: 1, servant: 1 },
  { unique: true, partialFilterExpression: { subjectType: 'SERVANT' } }
);
attendanceSchema.index(
  { meeting: 1, beneficiary: 1 },
  { unique: true, partialFilterExpression: { subjectType: 'BENEFICIARY' } }
);

module.exports = mongoose.model('Attendance', attendanceSchema);
