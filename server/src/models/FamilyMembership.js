const mongoose = require('mongoose');

// One record per (servant, family, familyYear). Historical records are kept
// forever with status ARCHIVED/INACTIVE instead of being deleted, so a
// servant's service history across years remains visible.
const familyMembershipSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    family: { type: mongoose.Schema.Types.ObjectId, ref: 'Family', required: true, index: true },
    familyYear: { type: mongoose.Schema.Types.ObjectId, ref: 'FamilyYear', required: true },
    roleInFamily: { type: String, enum: ['SECRETARY', 'SERVANT'], required: true },
    status: { type: String, enum: ['ACTIVE', 'INACTIVE', 'ARCHIVED'], default: 'ACTIVE' },
    joinedAt: { type: Date, default: Date.now },
    deactivatedAt: { type: Date },
  },
  { timestamps: true }
);

familyMembershipSchema.index({ user: 1, familyYear: 1 }, { unique: true });

module.exports = mongoose.model('FamilyMembership', familyMembershipSchema);
