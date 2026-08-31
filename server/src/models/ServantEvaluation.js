const mongoose = require('mongoose');

const servantEvaluationSchema = new mongoose.Schema(
  {
    servant: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    meeting: { type: mongoose.Schema.Types.ObjectId, ref: 'Meeting', required: true },
    familyYear: { type: mongoose.Schema.Types.ObjectId, ref: 'FamilyYear', required: true },
    secretary: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },

    roleOnThatDay: { type: String },
    taskCompletion: {
      type: String,
      enum: ['COMPLETED', 'PARTIALLY_COMPLETED', 'NOT_COMPLETED'],
      required: true,
    },
    rating: { type: Number, min: 1, max: 10, required: true },
    notes: { type: String },
  },
  { timestamps: true }
);

servantEvaluationSchema.index({ servant: 1, meeting: 1 }, { unique: true });

module.exports = mongoose.model('ServantEvaluation', servantEvaluationSchema);
