const mongoose = require('mongoose');

const planBSessionSchema = new mongoose.Schema(
  {
    title: { type: String, default: '' },
    topic: { type: String, default: '' },
    description: { type: String, default: '' },
    location: { type: String, default: '' },
    responsibleServant: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    plannedActivities: [{ type: String }],
    spiritualGoal: { type: String, default: '' },
    serviceGoal: { type: String, default: '' },
    mainObjective: { type: String, default: '' },
    expectedOutcome: { type: String, default: '' },
    notes: { type: String, default: '' },
  },
  { _id: false }
);

const meetingSchema = new mongoose.Schema(
  {
    family: { type: mongoose.Schema.Types.ObjectId, ref: 'Family', required: true, index: true },
    familyYear: { type: mongoose.Schema.Types.ObjectId, ref: 'FamilyYear', required: true, index: true },
    plan: { type: mongoose.Schema.Types.ObjectId, ref: 'MeetingPlan', default: null }, // null = manually added

    date: { type: Date, required: true, index: true },
    startTime: { type: String, required: true }, // "18:00"
    durationMinutes: { type: Number, default: 90 },
    prayerWindowMinutes: { type: Number, default: 30 },

    title: { type: String },
    topic: { type: String },
    responsibleServant: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    location: { type: String },
    description: { type: String },
    plannedActivities: [{ type: String }],
    notes: { type: String },

    spiritualGoal: { type: String },
    serviceGoal: { type: String },
    mainObjective: { type: String },
    expectedOutcome: { type: String },
    // Optional alternative program for the same meeting date.
    planB: { type: planBSessionSchema, default: null },

    isManuallyAdded: { type: Boolean, default: false },
    status: { type: String, enum: ['SCHEDULED', 'COMPLETED', 'CANCELLED'], default: 'SCHEDULED' },
  },
  { timestamps: true }
);

meetingSchema.methods.getWindow = function getWindow() {
  const [h, m] = this.startTime.split(':').map(Number);
  const start = new Date(this.date);
  start.setHours(h, m, 0, 0);

  const prayerEnd = new Date(start.getTime() + this.prayerWindowMinutes * 60000);
  const meetingEnd = new Date(start.getTime() + this.durationMinutes * 60000);
  const attendanceOpensAt = new Date(start.getTime() - 60 * 60000);
  const attendanceClosesAt = new Date(start.getTime() + 60 * 60000);

  return { start, prayerEnd, meetingEnd, attendanceOpensAt, attendanceClosesAt };
};

module.exports = mongoose.model('Meeting', meetingSchema);
