const mongoose = require('mongoose');

const transactionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User ID is required'],
      index: true,
    },
    type: {
      type: String,
      enum: ['deposit', 'payment', 'withdrawal', 'transfer'],
      required: [true, 'Transaction type is required'],
    },
    amount: {
      type: Number,
      required: [true, 'Amount is required'],
      min: [0, 'Amount cannot be negative'],
    },
    fee: {
      type: Number,
      default: 0,
      min: [0, 'Fee cannot be negative'],
    },
    totalAmount: {
      type: Number,
      required: [true, 'Total amount is required'],
      min: [0, 'Total amount cannot be negative'],
    },
    status: {
      type: String,
      enum: ['pending', 'success', 'failed'],
      default: 'pending',
      index: true,
    },
    referenceId: {
      type: String,
      unique: true,
      sparse: true,
      index: true,
    },
    orderId: {
      type: String,
      sparse: true,
      index: true,
    },
    serviceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Service',
      default: null,
    },
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    processedAt: {
      type: Date,
      default: null,
    },
    webhookReceived: {
      type: Boolean,
      default: false,
    },
    verificationChecked: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

// Index for querying by user and status
transactionSchema.index({ userId: 1, status: 1, createdAt: -1 });

// Prevent duplicate referenceId
transactionSchema.index({ referenceId: 1 }, { unique: true, sparse: true });

// Method to mark as success
transactionSchema.methods.markSuccess = async function (orderId = null) {
  this.status = 'success';
  this.processedAt = new Date();
  if (orderId) this.orderId = orderId;
  this.verificationChecked = true;
  return await this.save();
};

// Method to mark as failed
transactionSchema.methods.markFailed = async function (reason = '') {
  this.status = 'failed';
  this.processedAt = new Date();
  if (reason) this.metadata.failureReason = reason;
  return await this.save();
};

module.exports = mongoose.model('Transaction', transactionSchema);
