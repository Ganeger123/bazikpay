const Transaction = require('../models/Transaction');
const User = require('../models/User');
const { catchAsync } = require('../utils/errors');
const logger = require('../utils/logger');
const mongoose = require('mongoose');

/**
 * Handle Bazik webhook notifications
 * POST /api/webhook/bazik
 * 
 * This endpoint receives real-time payment notifications from the Bazik API.
 * It must handle:
 * - Payment success notifications
 * - Payment failure notifications
 * - Duplicate webhook prevention
 */
const handleBazikWebhook = catchAsync(async (req, res, next) => {
  const payload = req.body;

  logger.info('Bazik webhook received:', {
    headers: req.headers,
    body: JSON.stringify(payload).substring(0, 500),
  });

  // Immediately respond with 200 to acknowledge receipt
  // This is critical - Bazik expects a quick response
  res.status(200).json({ status: 'received' });

  // Process the webhook asynchronously
  try {
    await processWebhookPayload(payload);
  } catch (error) {
    logger.error('Webhook processing error:', {
      error: error.message,
      payload: JSON.stringify(payload).substring(0, 500),
    });
    // Don't send another response - we already acknowledged with 200
  }
});

/**
 * Process the webhook payload
 * @param {Object} payload - Webhook data from Bazik
 */
async function processWebhookPayload(payload) {
  const {
    orderId,
    referenceId,
    status,
    gdes,
    userId: bazikUserId,
  } = payload;

  // Find the transaction by referenceId or orderId
  let transaction = await Transaction.findOne({
    $or: [
      { referenceId },
      { orderId },
    ],
  });

  if (!transaction) {
    logger.warn(`Webhook: No transaction found for referenceId=${referenceId} or orderId=${orderId}`);
    return;
  }

  // CRITICAL: Prevent duplicate processing
  // If the transaction is already marked as success, skip processing
  if (transaction.status === 'success') {
    logger.info(`Webhook: Transaction ${transaction.referenceId} already processed as success. Skipping duplicate.`);
    return;
  }

  // If already failed, also skip (unless we want to retry)
  if (transaction.status === 'failed') {
    logger.info(`Webhook: Transaction ${transaction.referenceId} already marked as failed. Skipping.`);
    return;
  }

  const paymentStatus = status?.toString().toLowerCase();
  const isSuccessful = paymentStatus === 'success' || paymentStatus === 'completed' || paymentStatus === 'paid';

  if (isSuccessful) {
    // Use MongoDB session for atomic processing
    const session = await mongoose.startSession();

    try {
      await session.withTransaction(async () => {
        // Double-check status within the transaction (prevents race condition)
        const freshTransaction = await Transaction.findById(transaction._id).session(session);
        
        if (freshTransaction.status === 'success') {
          logger.info(`Webhook: Race condition detected. Transaction ${transaction.referenceId} already processed.`);
          return;
        }

        // Update transaction status
        freshTransaction.status = 'success';
        freshTransaction.orderId = orderId || freshTransaction.orderId;
        freshTransaction.processedAt = new Date();
        freshTransaction.webhookReceived = true;
        await freshTransaction.save({ session });

        // Credit user balance atomically
        const updatedUser = await User.findByIdAndUpdate(
          freshTransaction.userId,
          { $inc: { balance: freshTransaction.amount } },
          { session, new: true, runValidators: true }
        );

        if (!updatedUser) {
          throw new Error(`User ${freshTransaction.userId} not found for balance credit`);
        }

        logger.info(`Webhook: Payment SUCCESS. Transaction ${freshTransaction.referenceId}, Amount ${freshTransaction.amount} HTG credited to user ${freshTransaction.userId}. New balance: ${updatedUser.balance}`);
      });
    } finally {
      await session.endSession();
    }
  } else if (paymentStatus === 'failed' || paymentStatus === 'cancelled') {
    // Mark as failed
    transaction.status = 'failed';
    transaction.orderId = orderId || transaction.orderId;
    transaction.processedAt = new Date();
    transaction.webhookReceived = true;
    transaction.metadata.webhookFailureReason = status;
    await transaction.save();

    logger.warn(`Webhook: Payment FAILED. Transaction ${transaction.referenceId}, Status: ${status}`);
  } else {
    // Unknown or pending status - just log it
    transaction.webhookReceived = true;
    transaction.metadata.webhookStatus = status;
    await transaction.save();

    logger.info(`Webhook: Unknown/pending status for transaction ${transaction.referenceId}. Status: ${status}`);
  }
}

module.exports = {
  handleBazikWebhook,
};
