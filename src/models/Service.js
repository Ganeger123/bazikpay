const mongoose = require('mongoose');

const serviceSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Service name is required'],
      trim: true,
      unique: true,
    },
    description: {
      type: String,
      trim: true,
    },
    category: {
      type: String,
      enum: ['utility', 'telecom', 'internet', 'television', 'other'],
      default: 'other',
    },
    feePercentage: {
      type: Number,
      default: 0,
      min: [0, 'Fee percentage cannot be negative'],
      max: [100, 'Fee percentage cannot exceed 100'],
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    requiredFields: [
      {
        name: {
          type: String,
          required: true,
        },
        label: {
          type: String,
          required: true,
        },
        type: {
          type: String,
          enum: ['string', 'number', 'email', 'phone'],
          default: 'string',
        },
        required: {
          type: Boolean,
          default: true,
        },
      },
    ],
    minAmount: {
      type: Number,
      default: 0,
    },
    maxAmount: {
      type: Number,
      default: 100000,
    },
    bazikEndpoint: {
      type: String,
      trim: true,
    },
    bazikMethod: {
      type: String,
      enum: ['POST', 'GET'],
      default: 'POST',
    },
  },
  {
    timestamps: true,
  }
);

serviceSchema.index({ category: 1, isActive: 1 });

module.exports = mongoose.model('Service', serviceSchema);
