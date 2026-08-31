const mongoose = require('mongoose');

const beneficiaryFamilyAssociationSchema = new mongoose.Schema(
  {
    beneficiary: { type: mongoose.Schema.Types.ObjectId, ref: 'Beneficiary', required: true, index: true },
    family: { type: mongoose.Schema.Types.ObjectId, ref: 'Family', required: true, index: true },
    familyYear: { type: mongoose.Schema.Types.ObjectId, ref: 'FamilyYear', required: true },
    status: { type: String, enum: ['ACTIVE', 'INACTIVE'], default: 'ACTIVE' },
    addedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

beneficiaryFamilyAssociationSchema.index(
  { beneficiary: 1, familyYear: 1 },
  { unique: true }
);

module.exports = mongoose.model(
  'BeneficiaryFamilyAssociation',
  beneficiaryFamilyAssociationSchema
);
