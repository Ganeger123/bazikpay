const express = require('express');
const router = express.Router();
const { moncashWithdraw, natcashTransfer } = require('../controllers/transferController');
const { protect } = require('../middleware/auth');
const { validate, withdrawalSchema, transferSchema } = require('../validators');

// MonCash withdrawal
router.post('/moncash/withdraw', protect, validate(withdrawalSchema), moncashWithdraw);

// NatCash transfer
router.post('/natcash/transfer', protect, validate(transferSchema), natcashTransfer);

module.exports = router;
