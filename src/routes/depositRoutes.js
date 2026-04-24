const express = require('express');
const router = express.Router();
const { createDeposit, verifyPayment, getTransactions, getTransaction } = require('../controllers/depositController');
const { protect } = require('../middleware/auth');
const { validate, depositSchema } = require('../validators');

// Protected routes
router.post('/deposit', protect, validate(depositSchema), createDeposit);
router.get('/verify/:orderId', protect, verifyPayment);
router.get('/transactions', protect, getTransactions);
router.get('/transactions/:id', protect, getTransaction);

module.exports = router;
