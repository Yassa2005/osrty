const mongoose = require('mongoose');

// Anonymous by design: we still store which servant submitted it (for
// duplicate-prevention / audit purposes) but this field is NEVER returned
// to the Secretary or to normal Admins via the API - only aggregates are.
const secretaryEvaluationSchema = new mongoose.Schema(
  {
    secretary: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    familyYear: { type: mongoose.Schema.Types.ObjectId, ref: 'FamilyYear', required: true },
    submittedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, select: false },
    score: { type: Number, min: 1, max: 10, required: true },
    feedback: { type: String },
  },
  { timestamps: true }
);

secretaryEvaluationSchema.index({ secretary: 1, familyYear: 1, submittedBy: 1 }, { unique: true });

module.exports = mongoose.model('SecretaryEvaluation', secretaryEvaluationSchema);
