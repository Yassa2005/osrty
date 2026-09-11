const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const ROLES = ['SUPER_ADMIN', 'ADMIN', 'FAMILY_SECRETARY', 'FAMILY_SERVANT'];

const userSchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true },
    nationalId: { type: String, required: true, unique: true, index: true },
    nationalIdImageUrl: { type: String }, // sensitive - only exposed to authorized roles
    phone: { type: String, required: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },

    role: { type: String, enum: ROLES, required: true },

    adminPermissions: {
      viewFamilies: { type: Boolean, default: true },
      manageFamilies: { type: Boolean, default: true },
      viewReports: { type: Boolean, default: true },
      viewLibrary: { type: Boolean, default: true },
      moderateLibrary: { type: Boolean, default: true },
      viewAudit: { type: Boolean, default: false },
    },

    // Only meaningful for FAMILY_SECRETARY / FAMILY_SERVANT
    family: { type: mongoose.Schema.Types.ObjectId, ref: 'Family', default: null },
    university: { type: String },
    faculty: { type: String },
    yearOrGrade: { type: String },
    roleInFamily: { type: String },
    profileImageUrl: { type: String },

    // Permanent QR identity for servants/secretaries (never for beneficiaries - see Beneficiary model)
    qrToken: { type: String, unique: true, sparse: true, index: true },

    status: {
      type: String,
      enum: ['PENDING_ACTIVATION', 'ACTIVE', 'INACTIVE', 'ARCHIVED'],
      default: 'ACTIVE',
    },

    languagePreference: {
      type: String,
      enum: ['MIXED', 'AR', 'EN'],
      default: 'MIXED',
    },
    notificationSettings: {
      email: { type: Boolean, default: true },
      inApp: { type: Boolean, default: true },
    },

    lastLoginAt: { type: Date },
  },
  { timestamps: true }
);

userSchema.methods.setPassword = async function setPassword(plainPassword) {
  const salt = await bcrypt.genSalt(12);
  this.passwordHash = await bcrypt.hash(plainPassword, salt);
};

userSchema.methods.comparePassword = function comparePassword(plainPassword) {
  return bcrypt.compare(plainPassword, this.passwordHash);
};

// Never leak passwordHash / raw national ID image through default JSON serialization.
userSchema.set('toJSON', {
  transform(_doc, ret) {
    delete ret.passwordHash;
    return ret;
  },
});

userSchema.index({ family: 1, role: 1 });

module.exports = mongoose.model('User', userSchema);
module.exports.ROLES = ROLES;
