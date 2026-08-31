const mongoose = require('mongoose');

// Covers both: (a) normal self-service reset (tokenHash based) and
// (b) higher-risk Admin/Super-Admin recovery which needs another
// Super Admin's approval before a reset link is issued.
const passwordRecoveryRequestSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    tokenHash: { type: String },
    expiresAt: { type: Date },
    requiresApproval: { type: Boolean, default: false },
    status: {
      type: String,
      enum: ['PENDING', 'APPROVED', 'REJECTED', 'USED', 'EXPIRED'],
      default: 'PENDING',
    },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    usedAt: { type: Date },
  },
  { timestamps: true }
);

module.exports = mongoose.model('PasswordRecoveryRequest', passwordRecoveryRequestSchema);
