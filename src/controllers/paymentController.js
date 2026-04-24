const Transaction = require('../models/Transaction');
const User = require('../models/User');
const Service = require('../models/Service');
const { AppError, catchAsync } = require('../utils/errors');
const logger = require('../utils/logger');
const mongoose = require('mongoose');

/**
 * Get available services
 * GET /api/services
 */
const getServices = catchAsync(async (req, res, next) => {
  const services = await Service.find({ isActive: true }).sort({ name: 1 });

  res.status(200).json({
    status: 'success',
    results: services.length,
    data: { services },
  });
});

/**
 * Get a single service
 * GET /api/services/:id
 */
const getService = catchAsync(async (req, res, next) => {
  const service = await Service.findOne({ _id: req.params.id, isActive: true });

  if (!service) {
    return next(new AppError('Service not found.', 404));
  }

  res.status(200).json({
    status: 'success',
    data: { service },
  });
});

/**
 * Pay for a service using wallet balance
 * POST /api/pay
 */
const payForService = catchAsync(async (req, res, next) => {
  const { serviceId, amount, metadata = {} } = req.body;
  const userId = req.user._id;

  // 1. Fetch service configuration
  const service = await Service.findOne({ _id: serviceId, isActive: true });
  if (!service) {
    return next(new AppError('Service not found or inactive.', 404));
  }

  // 2. Validate amount against service limits
  if (amount < service.minAmount) {
    return next(new AppError(`Minimum amount for ${service.name} is ${service.minAmount} HTG.`, 400));
  }
  if (amount > service.maxAmount) {
    return next(new AppError(`Maximum amount for ${service.name} is ${service.maxAmount} HTG.`, 400));
  }

  // 3. Validate required fields dynamically
  if (service.requiredFields && service.requiredFields.length > 0) {
    const missingFields = [];
    for (const field of service.requiredFields) {
      if (field.required && !metadata[field.name]) {
        missingFields.push(field.label || field.name);
      }
    }
    if (missingFields.length > 0) {
      return next(new AppError(`Missing required fields: ${missingFields.join(', ')}`, 400));
    }
  }

  // 4. Calculate fees and total
  const fee = Math.ceil(amount * (service.feePercentage / 100));
  const total = amount + fee;

  // 5. Check user balance
  const user = await User.findById(userId);
  if (user.balance < total) {
    return next(new AppError(
      `Insufficient balance. You need ${total} HTG (amount: ${amount} + fee: ${fee}) but have ${user.balance} HTG.`,
      400
    ));
  }

  // 6. Process payment atomically using MongoDB transaction
  const session = await mongoose.startSession();
  let transaction;

  try {
    await session.withTransaction(async () => {
      // Deduct from user balance atomically
      const updatedUser = await User.findOneAndUpdate(
        { _id: userId, balance: { $gte: total } },
        { $inc: { balance: -total } },
        { session, new: true, runValidators: true }
      );

      if (!updatedUser) {
        throw new AppError('Insufficient balance. Transaction could not be processed.', 400);
      }

      // Create transaction record
      transaction = await Transaction.create([{
        userId,
        type: 'payment',
        amount,
        fee,
        totalAmount: total,
        status: 'success', // Payment is instant from wallet
        serviceId,
        metadata: {
          ...metadata,
          serviceName: service.name,
          serviceCategory: service.category,
        },
        processedAt: new Date(),
      }], { session });

      transaction = transaction[0];
    });

    logger.info(`Service payment processed: ${service.name}, Amount ${amount} HTG, Fee ${fee} HTG, User ${userId}`);

    // 7. Optionally call external Bazik service if endpoint is configured
    if (service.bazikEndpoint) {
      try {
        const bazikAuth = require('../services/bazik.service');
        const payload = {
          gdes: amount,
          ...metadata,
        };
        
        await bazikAuth.makeRequest(service.bazikMethod, service.bazikEndpoint, payload);
        logger.info(`External service call successful for ${service.name}`);
      } catch (externalError) {
        // Log but don't fail - the wallet deduction already happened
        logger.error(`External service call failed for ${service.name}: ${externalError.message}`);
        // Could add a retry mechanism or manual processing queue here
      }
    }
  } catch (error) {
    if (error instanceof AppError) {
      return next(error);
    }
    logger.error(`Payment transaction failed: ${error.message}`);
    return next(new AppError('Payment processing failed. Please try again.', 500));
  } finally {
    await session.endSession();
  }

  // Fetch updated user balance
  const updatedUser = await User.findById(userId);

  res.status(200).json({
    status: 'success',
    message: `Payment of ${total} HTG for ${service.name} processed successfully.`,
    data: {
      transaction: {
        id: transaction._id,
        type: transaction.type,
        amount: transaction.amount,
        fee: transaction.fee,
        totalAmount: transaction.totalAmount,
        status: transaction.status,
        serviceName: service.name,
        createdAt: transaction.createdAt,
      },
      newBalance: updatedUser.balance,
    },
  });
});

module.exports = {
  getServices,
  getService,
  payForService,
};
