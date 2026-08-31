const mongoose = require('mongoose');

const adminRequestSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true },
    nationalId: { type: String, required: true },
    phone: { type: String, required: true },
    email: { type: String, required: true },
    nationalIdImageUrl: { type: String },
    passwordHash: { type: String, required: true },
    reason: { type: String },

    status: { type: String, enum: ['PENDING', 'APPROVED', 'REJECTED'], default: 'PENDING' },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: { type: Date },
    rejectionReason: { type: String },
    createdUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('AdminRequest', adminRequestSchema);
