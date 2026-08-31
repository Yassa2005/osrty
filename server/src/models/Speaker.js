const mongoose = require('mongoose');

const speakerSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    phone: { type: String, required: true },
    field: { type: String, required: true },
    bio: { type: String, required: true },
    email: { type: String },
    churchOrFamilyServedWith: { type: String },
    topics: [{ type: String }],
    notes: { type: String },
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Speaker', speakerSchema);
