const mongoose = require('mongoose');

// Stores one-time password reset / activation tokens.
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
