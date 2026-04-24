const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const config = {
  port: process.env.PORT || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  
  // MongoDB
  mongoUri: process.env.MONGO_URI || 'mongodb://localhost:27017/bazikpay',
  
  // JWT
  jwtSecret: process.env.JWT_SECRET || 'fallback_secret_change_in_production',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  
  // Bazik API
  bazikUserId: process.env.BAZIK_USER_ID,
  bazikSecretKey: process.env.BAZIK_SECRET_KEY,
  bazikBaseUrl: 'https://api.bazik.io',
  
  // Frontend URLs
  frontendSuccessUrl: process.env.FRONTEND_SUCCESS_URL || 'http://localhost:3000/deposit/success',
  frontendErrorUrl: process.env.FRONTEND_ERROR_URL || 'http://localhost:3000/deposit/error',
  
  // Backend URL (for webhook)
  baseUrl: process.env.BASE_URL || 'http://localhost:5000',
  
  // Rate Limiting
  rateLimitWindowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS, 10) || 60000,
  rateLimitMax: parseInt(process.env.RATE_LIMIT_MAX, 10) || 100,
  
  // Deposit Limits (HTG)
  maxDepositAmount: 75000,
  minDepositAmount: 10,
};

module.exports = config;
