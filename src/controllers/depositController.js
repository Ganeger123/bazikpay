const Transaction = require('../models/Transaction');
const User = require('../models/User');
const bazikMonCash = require('../services/moncash.service');
const { AppError, catchAsync } = require('../utils/errors');
const logger = require('../utils/logger');
const mongoose = require('mongoose');

/**
 * Create a deposit (initiate MonCash payment)
 * POST /api/deposit
 */
const createDeposit = catchAsync(async (req, res, next) => {
  const { amount } = req.body;
  const userId = req.user._id;

  // Validate amount limits
  if (amount > 75000) {
    return next(new AppError('Maximum deposit amount is 75,000 HTG.', 400));
  }
  if (amount < 10) {
    return next(new AppError('Minimum deposit amount is 10 HTG.', 400));
  }

  // Generate unique reference ID
  const referenceId = bazikMonCash.generateReferenceId('DEP');

  // Create pending transaction in database
  const transaction = await Transaction.create({
    userId,
    type: 'deposit',
    amount,
    fee: 0,
    totalAmount: amount,
    status: 'pending',
    referenceId,
    metadata: {
      customerName: `${req.user.firstName} ${req.user.lastName}`,
      customerEmail: req.user.email,
    },
  });

  logger.info(`Deposit transaction created: ${referenceId} for ${amount} HTG by user ${userId}`);

  try {
    // Call Bazik MonCash API to create payment token
    const paymentData = await bazikMonCash.createPaymentToken({
      amount,
      referenceId,
      description: 'Wallet deposit',
      customer: {
        firstName: req.user.firstName,
        lastName: req.user.lastName,
        email: req.user.email,
      },
    });

    res.status(200).json({
      status: 'success',
      message: 'Payment initiated. Please complete the MonCash payment.',
      data: {
        transactionId: transaction._id,
        referenceId,
        amount,
        paymentData, // Contains payment URL or token from Bazik
      },
    });
  } catch (error) {
    // Mark transaction as failed if payment creation fails
    transaction.status = 'failed';
    transaction.metadata.failureReason = error.message;
    await transaction.save();

    logger.error(`Deposit failed for ref ${referenceId}: ${error.message}`);

    return next(new AppError(`Failed to create payment: ${error.message}`, 502));
  }
});

/**
 * Verify a payment by order ID
 * GET /api/verify/:orderId
 */
const verifyPayment = catchAsync(async (req, res, next) => {
  const { orderId } = req.params;

  if (!orderId) {
    return next(new AppError('Order ID is required.', 400));
  }

  // Call Bazik API to verify the order
  let orderData;
  try {
    orderData = await bazikMonCash.verifyPayment(orderId);
  } catch (error) {
    logger.error(`Payment verification API call failed for order ${orderId}: ${error.message}`);
    return next(new AppError(`Verification failed: ${error.message}`, 502));
  }

  // Find transaction by orderId or referenceId
  let transaction = await Transaction.findOne({
    $or: [
      { orderId: orderId },
      { referenceId: orderData?.referenceId },
    ],
  });

  if (!transaction) {
    return next(new AppError('Transaction not found for this order.', 404));
  }

  // Prevent duplicate processing - if already processed as success, return current state
  if (transaction.status === 'success') {
    return res.status(200).json({
      status: 'success',
      message: 'Payment already verified and processed.',
      data: {
        transactionId: transaction._id,
        referenceId: transaction.referenceId,
        amount: transaction.amount,
        status: transaction.status,
        processedAt: transaction.processedAt,
      },
    });
  }

  const paymentStatus = orderData?.status?.toLowerCase();
  const isSuccessful = paymentStatus === 'success' || paymentStatus === 'completed' || paymentStatus === 'paid';

  if (isSuccessful) {
    // Use MongoDB session for atomicity
    const session = await mongoose.startSession();
    
    try {
      await session.withTransaction(async () => {
        // Update transaction status
        transaction.status = 'success';
        transaction.orderId = orderId;
        transaction.processedAt = new Date();
        transaction.verificationChecked = true;
        await transaction.save({ session });

        // Credit user balance atomically
        await User.findByIdAndUpdate(
          transaction.userId,
          { $inc: { balance: transaction.amount } },
          { session, runValidators: true }
        );

        logger.info(`Payment verified and balance credited: Order ${orderId}, Amount ${transaction.amount} HTG, User ${transaction.userId}`);
      });
    } finally {
      await session.endSession();
    }

    // Refresh transaction for response
    transaction = await Transaction.findById(transaction._id);
  } else if (paymentStatus === 'failed' || paymentStatus === 'cancelled') {
    // Mark as failed
    transaction.status = 'failed';
    transaction.orderId = orderId;
    transaction.processedAt = new Date();
    transaction.verificationChecked = true;
    transaction.metadata.failureReason = `Payment status: ${paymentStatus}`;
    await transaction.save();

    logger.warn(`Payment failed: Order ${orderId}, Status: ${paymentStatus}`);
  } else {
    // Still pending or unknown status
    transaction.orderId = orderId;
    transaction.verificationChecked = true;
    await transaction.save();

    logger.info(`Payment status pending: Order ${orderId}, Status: ${paymentStatus}`);
  }

  res.status(200).json({
    status: 'success',
    message: isSuccessful
      ? 'Payment verified and wallet credited successfully.'
      : paymentStatus === 'failed'
      ? 'Payment was not successful.'
      : 'Payment is still being processed.',
    data: {
      transactionId: transaction._id,
      referenceId: transaction.referenceId,
      amount: transaction.amount,
      status: transaction.status,
      orderStatus: paymentStatus,
    },
  });
});

/**
 * Get user transactions
 * GET /api/transactions
 */
const getTransactions = catchAsync(async (req, res, next) => {
  const { type, status, page = 1, limit = 20 } = req.query;

  const filter = { userId: req.user._id };
  if (type) filter.type = type;
  if (status) filter.status = status;

  const skip = (parseInt(page, 10) - 1) * parseInt(limit, 10);

  const [transactions, total] = await Promise.all([
    Transaction.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(parseInt(limit, 10)),
    Transaction.countDocuments(filter),
  ]);

  res.status(200).json({
    status: 'success',
    results: transactions.length,
    total,
    page: parseInt(page, 10),
    totalPages: Math.ceil(total / parseInt(limit, 10)),
    data: { transactions },
  });
});

/**
 * Get a single transaction
 * GET /api/transactions/:id
 */
const getTransaction = catchAsync(async (req, res, next) => {
  const transaction = await Transaction.findOne({
    _id: req.params.id,
    userId: req.user._id,
  });

  if (!transaction) {
    return next(new AppError('Transaction not found.', 404));
  }

  res.status(200).json({
    status: 'success',
    data: { transaction },
  });
});

module.exports = {
  createDeposit,
  verifyPayment,
  getTransactions,
  getTransaction,
};
