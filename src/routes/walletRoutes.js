const express = require('express');
const router = express.Router();
const { getBalance, getWalletSummary } = require('../controllers/walletController');
const { protect } = require('../middleware/auth');

// Protected routes
router.get('/balance', protect, getBalance);
router.get('/summary', protect, getWalletSummary);

module.exports = router;
