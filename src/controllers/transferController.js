const Transaction = require('../models/Transaction');
const User = require('../models/User');
const bazikMonCash = require('../services/moncash.service');
const { AppError, catchAsync } = require('../utils/errors');
const logger = require('../utils/logger');
const mongoose = require('mongoose');

/**
 * Process MonCash withdrawal (send money to MonCash number)
 * POST /api/moncash/withdraw
 */
const moncashWithdraw = catchAsync(async (req, res, next) => {
  const { amount, phoneNumber } = req.body;
  const userId = req.user._id;

  // Validate amount
  if (amount > 75000) {
    return next(new AppError('Maximum withdrawal amount is 75,000 HTG.', 400));
  }
  if (amount < 10) {
    return next(new AppError('Minimum withdrawal amount is 10 HTG.', 400));
  }

  // Calculate fee (can be configured, using 1.5% for withdrawals)
  const fee = Math.ceil(amount * 0.015);
  const total = amount + fee;

  // Check balance
  const user = await User.findById(userId);
  if (user.balance < total) {
    return next(new AppError(
      `Insufficient balance. You need ${total} HTG (amount: ${amount} + fee: ${fee}) but have ${user.balance} HTG.`,
      400
    ));
  }

  // Generate reference ID
  const referenceId = bazikMonCash.generateReferenceId('WDR');

  // Process atomically
  const session = await mongoose.startSession();
  let transaction;

  try {
    await session.withTransaction(async () => {
      // Deduct from balance
      const updatedUser = await User.findOneAndUpdate(
        { _id: userId, balance: { $gte: total } },
        { $inc: { balance: -total } },
        { session, new: true, runValidators: true }
      );

      if (!updatedUser) {
        throw new AppError('Insufficient balance. Transaction could not be processed.', 400);
      }

      // Create transaction
      transaction = await Transaction.create([{
        userId,
        type: 'withdrawal',
        amount,
        fee,
        totalAmount: total,
        status: 'pending',
        referenceId,
        metadata: {
          phoneNumber,
          method: 'moncash',
          customerName: `${req.user.firstName} ${req.user.lastName}`,
        },
      }], { session });

      transaction = transaction[0];
    });
  } catch (error) {
    if (error instanceof AppError) return next(error);
    logger.error(`Withdrawal transaction creation failed: ${error.message}`);
    return next(new AppError('Withdrawal processing failed.', 500));
  } finally {
    await session.endSession();
  }

  // Call Bazik API for MonCash withdrawal
  try {
    const withdrawResult = await bazikMonCash.processWithdrawal({
      amount,
      phoneNumber,
      referenceId,
      description: 'Wallet withdrawal to MonCash',
    });

    // Update transaction with order info if available
    if (withdrawResult?.orderId || withdrawResult?.id) {
      transaction.orderId = withdrawResult.orderId || withdrawResult.id;
      await transaction.save();
    }

    logger.info(`MonCash withdrawal initiated: ${referenceId}, ${amount} HTG to ${phoneNumber}`);

    const updatedUser = await User.findById(userId);

    res.status(200).json({
      status: 'success',
      message: 'Withdrawal initiated successfully. You will receive the funds on your MonCash account.',
      data: {
        transaction: {
          id: transaction._id,
          referenceId,
          amount,
          fee,
          totalAmount: total,
          status: transaction.status,
          phoneNumber,
        },
        newBalance: updatedUser.balance,
        withdrawResult,
      },
    });
  } catch (error) {
    // Refund the user since Bazik API failed
    const refundSession = await mongoose.startSession();
    try {
      await refundSession.withTransaction(async () => {
        // Reverse the deduction
        await User.findByIdAndUpdate(userId, { $inc: { balance: total } }, { session: refundSession });
        
        // Mark transaction as failed
        transaction.status = 'failed';
        transaction.metadata.failureReason = error.message;
        await transaction.save({ session: refundSession });
      });
    } finally {
      await refundSession.endSession();
    }

    logger.error(`MonCash withdrawal failed for ref ${referenceId}: ${error.message}. User refunded.`);
    return next(new AppError(`Withdrawal failed: ${error.message}. Your balance has been restored.`, 502));
  }
});

/**
 * Process NatCash transfer
 * POST /api/natcash/transfer
 */
const natcashTransfer = catchAsync(async (req, res, next) => {
  const { amount, phoneNumber, description } = req.body;
  const userId = req.user._id;

  // Validate amount
  if (amount > 75000) {
    return next(new AppError('Maximum transfer amount is 75,000 HTG.', 400));
  }
  if (amount < 10) {
    return next(new AppError('Minimum transfer amount is 10 HTG.', 400));
  }

  // Calculate fee (1% for NatCash transfers)
  const fee = Math.ceil(amount * 0.01);
  const total = amount + fee;

  // Check balance
  const user = await User.findById(userId);
  if (user.balance < total) {
    return next(new AppError(
      `Insufficient balance. You need ${total} HTG (amount: ${amount} + fee: ${fee}) but have ${user.balance} HTG.`,
      400
    ));
  }

  // Generate reference ID
  const referenceId = bazikMonCash.generateReferenceId('NAT');

  // Process atomically
  const session = await mongoose.startSession();
  let transaction;

  try {
    await session.withTransaction(async () => {
      const updatedUser = await User.findOneAndUpdate(
        { _id: userId, balance: { $gte: total } },
        { $inc: { balance: -total } },
        { session, new: true, runValidators: true }
      );

      if (!updatedUser) {
        throw new AppError('Insufficient balance. Transaction could not be processed.', 400);
      }

      transaction = await Transaction.create([{
        userId,
        type: 'transfer',
        amount,
        fee,
        totalAmount: total,
        status: 'pending',
        referenceId,
        metadata: {
          phoneNumber,
          method: 'natcash',
          description: description || 'NatCash transfer',
          customerName: `${req.user.firstName} ${req.user.lastName}`,
        },
      }], { session });

      transaction = transaction[0];
    });
  } catch (error) {
    if (error instanceof AppError) return next(error);
    logger.error(`NatCash transaction creation failed: ${error.message}`);
    return next(new AppError('Transfer processing failed.', 500));
  } finally {
    await session.endSession();
  }

  // Call Bazik API for NatCash transfer
  try {
    const transferResult = await bazikMonCash.processNatCashTransfer({
      amount,
      phoneNumber,
      referenceId,
      description: description || 'Wallet transfer to NatCash',
    });

    if (transferResult?.orderId || transferResult?.id) {
      transaction.orderId = transferResult.orderId || transferResult.id;
      await transaction.save();
    }

    logger.info(`NatCash transfer initiated: ${referenceId}, ${amount} HTG to ${phoneNumber}`);

    const updatedUser = await User.findById(userId);

    res.status(200).json({
      status: 'success',
      message: 'Transfer initiated successfully. The recipient will receive the funds on their NatCash account.',
      data: {
        transaction: {
          id: transaction._id,
          referenceId,
          amount,
          fee,
          totalAmount: total,
          status: transaction.status,
          phoneNumber,
        },
        newBalance: updatedUser.balance,
        transferResult,
      },
    });
  } catch (error) {
    // Refund user
    const refundSession = await mongoose.startSession();
    try {
      await refundSession.withTransaction(async () => {
        await User.findByIdAndUpdate(userId, { $inc: { balance: total } }, { session: refundSession });
        transaction.status = 'failed';
        transaction.metadata.failureReason = error.message;
        await transaction.save({ session: refundSession });
      });
    } finally {
      await refundSession.endSession();
    }

    logger.error(`NatCash transfer failed for ref ${referenceId}: ${error.message}. User refunded.`);
    return next(new AppError(`Transfer failed: ${error.message}. Your balance has been restored.`, 502));
  }
});

module.exports = {
  moncashWithdraw,
  natcashTransfer,
};
