const mongoose = require('mongoose');

// A Beneficiary is a GLOBAL identity (deduplicated by nationalId), separate
// from which families they attend. The many-to-many link to families lives
// in BeneficiaryFamilyAssociation.
const beneficiarySchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true, trim: true },
    nationalId: { type: String, required: true, unique: true, index: true },
    phone: { type: String, required: true },
    dateOfBirth: { type: Date, required: true },

    university: { type: String },
    faculty: { type: String },
    academicYear: { type: String },
    address: { type: String },
  gender: { type: String, enum: ['MALE', 'FEMALE'], default: undefined },
    emergencyContact: { type: String },
    notes: { type: String },
    profileImageUrl: { type: String },

    // Permanent opaque QR identity - same QR works across every family this
    // beneficiary is associated with.
    qrToken: { type: String, unique: true, index: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Beneficiary', beneficiarySchema);
