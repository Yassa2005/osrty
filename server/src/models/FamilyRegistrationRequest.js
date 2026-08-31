const mongoose = require('mongoose');

const familyRegistrationRequestSchema = new mongoose.Schema(
  {
    // Applicant (will become the Secretary if approved)
    applicantFullName: { type: String, required: true },
    applicantNationalId: { type: String, required: true },
    applicantPhone: { type: String, required: true },
    applicantEmail: { type: String, required: true },
    applicantNationalIdImageUrl: { type: String },
    passwordHash: { type: String, required: true },

    // Family data
    familyName: { type: String, required: true },
    church: { type: String, required: true },
    universities: [{ type: String }],
    faculties: [{ type: String }],
    targetYearsOrGroups: { type: String },
    regularMeetingDay: { type: String },
    regularMeetingStartTime: { type: String },
    regularMeetingDurationMinutes: { type: Number },
    usualLocation: { type: String },

    status: { type: String, enum: ['PENDING', 'APPROVED', 'REJECTED'], default: 'PENDING' },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: { type: Date },
    rejectionReason: { type: String },

    // set once approved
    createdFamily: { type: mongoose.Schema.Types.ObjectId, ref: 'Family' },
    createdUser: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('FamilyRegistrationRequest', familyRegistrationRequestSchema);
