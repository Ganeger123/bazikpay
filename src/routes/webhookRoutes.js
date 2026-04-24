const express = require('express');
const router = express.Router();
const { handleBazikWebhook } = require('../controllers/webhookController');

// Webhook endpoint - no authentication (Bazik calls this)
router.post('/bazik', handleBazikWebhook);

module.exports = router;
