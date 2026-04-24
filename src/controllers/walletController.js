const User = require('../models/User');
const Transaction = require('../models/Transaction');
const { AppError, catchAsync } = require('../utils/errors');

/**
 * Get wallet balance
 * GET /api/wallet/balance
 */
const getBalance = catchAsync(async (req, res, next) => {
  const user = await User.findById(req.user._id);

  res.status(200).json({
    status: 'success',
    data: {
      balance: user.balance,
      currency: 'HTG',
    },
  });
});

/**
 * Get wallet summary (balance + recent transactions)
 * GET /api/wallet/summary
 */
const getWalletSummary = catchAsync(async (req, res, next) => {
  const user = await User.findById(req.user._id);

  // Get recent transactions
  const recentTransactions = await Transaction.find({ userId: req.user._id })
    .sort({ createdAt: -1 })
    .limit(5);

  // Get summary stats
  const stats = await Transaction.aggregate([
    { $match: { userId: req.user._id, status: 'success' } },
    {
      $group: {
        _id: '$type',
        totalAmount: { $sum: '$totalAmount' },
        count: { $sum: 1 },
      },
    },
  ]);

  const summary = {
    deposits: { total: 0, count: 0 },
    payments: { total: 0, count: 0 },
    withdrawals: { total: 0, count: 0 },
    transfers: { total: 0, count: 0 },
  };

  stats.forEach((stat) => {
    if (stat._id === 'deposit') {
      summary.deposits = { total: stat.totalAmount, count: stat.count };
    } else if (stat._id === 'payment') {
      summary.payments = { total: stat.totalAmount, count: stat.count };
    } else if (stat._id === 'withdrawal') {
      summary.withdrawals = { total: stat.totalAmount, count: stat.count };
    } else if (stat._id === 'transfer') {
      summary.transfers = { total: stat.totalAmount, count: stat.count };
    }
  });

  res.status(200).json({
    status: 'success',
    data: {
      balance: user.balance,
      currency: 'HTG',
      summary,
      recentTransactions,
    },
  });
});

module.exports = {
  getBalance,
  getWalletSummary,
};
