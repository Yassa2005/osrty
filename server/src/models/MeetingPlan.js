const mongoose = require('mongoose');

const meetingPlanSchema = new mongoose.Schema(
  {
    family: { type: mongoose.Schema.Types.ObjectId, ref: 'Family', required: true, index: true },
    familyYear: { type: mongoose.Schema.Types.ObjectId, ref: 'FamilyYear', required: true, index: true },
    type: { type: String, enum: ['QUARTERLY', 'HALF_YEAR', 'ANNUAL'], required: true },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    meetingDay: {
      type: String,
      enum: ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'],
      required: true,
    },
    status: { type: String, enum: ['DRAFT', 'ACTIVE', 'COMPLETED'], default: 'DRAFT' },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('MeetingPlan', meetingPlanSchema);
