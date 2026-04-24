const express = require('express');
const router = express.Router();
const { getServices, getService, payForService } = require('../controllers/paymentController');
const { protect } = require('../middleware/auth');
const { validate, paymentSchema } = require('../validators');

// Protected routes
router.get('/services', protect, getServices);
router.get('/services/:id', protect, getService);
router.post('/pay', protect, validate(paymentSchema), payForService);

module.exports = router;
