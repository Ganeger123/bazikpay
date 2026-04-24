const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const config = require('./config');
const logger = require('./utils/logger');
const { globalErrorHandler } = require('./utils/errors');

// Route imports
const authRoutes = require('./routes/authRoutes');
const depositRoutes = require('./routes/depositRoutes');
const paymentRoutes = require('./routes/paymentRoutes');
const transferRoutes = require('./routes/transferRoutes');
const webhookRoutes = require('./routes/webhookRoutes');
const walletRoutes = require('./routes/walletRoutes');

const app = express();

// ============================================
// SECURITY MIDDLEWARE
// ============================================

// Set security HTTP headers
app.use(helmet());

// Enable CORS
app.use(cors({
  origin: config.nodeEnv === 'production' 
    ? [config.frontendSuccessUrl?.replace(/\/deposit\/success$/, ''), config.frontendErrorUrl?.replace(/\/deposit\/error$/, '')]
    : '*',
  credentials: true,
}));

// Rate limiting
const limiter = rateLimit({
  windowMs: config.rateLimitWindowMs,
  max: config.rateLimitMax,
  message: {
    status: 'error',
    message: 'Too many requests from this IP. Please try again later.',
  },
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api/', limiter);

// Webhook rate limiting (more lenient for webhook endpoint)
const webhookLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 200,
  message: {
    status: 'error',
    message: 'Too many webhook requests.',
  },
});
app.use('/api/webhook/', webhookLimiter);

// ============================================
// BODY PARSING
// ============================================

app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true, limit: '10kb' }));

// HTTP request logging
if (config.nodeEnv !== 'test') {
  app.use(morgan('combined', {
    stream: {
      write: (message) => logger.http(message.trim()),
    },
  }));
}

// ============================================
// ROUTES
// ============================================

// Health check endpoint
app.get('/health', (req, res) => {
  res.status(200).json({
    status: 'success',
    message: 'BazikPay API is running',
    timestamp: new Date().toISOString(),
    environment: config.nodeEnv,
  });
});

// API routes
app.use('/api/auth', authRoutes);
app.use('/api', depositRoutes);
app.use('/api', paymentRoutes);
app.use('/api', transferRoutes);
app.use('/api/webhook', webhookRoutes);
app.use('/api/wallet', walletRoutes);

// API info endpoint
app.get('/api', (req, res) => {
  res.status(200).json({
    status: 'success',
    message: 'Welcome to BazikPay API',
    version: '1.0.0',
    endpoints: {
      auth: {
        register: 'POST /api/auth/register',
        login: 'POST /api/auth/login',
        me: 'GET /api/auth/me',
        updatePassword: 'PATCH /api/auth/update-password',
      },
      deposit: {
        create: 'POST /api/deposit',
        verify: 'GET /api/verify/:orderId',
      },
      wallet: {
        balance: 'GET /api/wallet/balance',
        summary: 'GET /api/wallet/summary',
      },
      services: {
        list: 'GET /api/services',
        detail: 'GET /api/services/:id',
        pay: 'POST /api/pay',
      },
      transfers: {
        moncashWithdraw: 'POST /api/moncash/withdraw',
        natcashTransfer: 'POST /api/natcash/transfer',
      },
      webhook: {
        bazik: 'POST /api/webhook/bazik',
      },
      transactions: {
        list: 'GET /api/transactions',
        detail: 'GET /api/transactions/:id',
      },
    },
  });
});

// ============================================
// ERROR HANDLING
// ============================================

// Handle 404 for undefined routes
app.all('*', (req, res, next) => {
  res.status(404).json({
    status: 'fail',
    message: `Cannot find ${req.method} ${req.originalUrl} on this server.`,
  });
});

// Global error handler
app.use(globalErrorHandler);

// ============================================
// DATABASE CONNECTION & SERVER START
// ============================================

const connectDB = async () => {
  try {
    const conn = await mongoose.connect(config.mongoUri);
    logger.info(`MongoDB connected: ${conn.connection.host}`);
  } catch (error) {
    logger.error('MongoDB connection failed:', error.message);
    process.exit(1);
  }
};

const startServer = async () => {
  await connectDB();

  const PORT = config.port;
  app.listen(PORT, () => {
    logger.info(`🚀 BazikPay server running on port ${PORT} in ${config.nodeEnv} mode`);
    logger.info(`📍 API available at http://localhost:${PORT}/api`);
    logger.info(`❤️  Health check at http://localhost:${PORT}/health`);
  });
};

// Handle unhandled promise rejections
process.on('unhandledRejection', (err) => {
  logger.error('UNHANDLED REJECTION! Shutting down...', err);
  process.exit(1);
});

// Handle uncaught exceptions
process.on('uncaughtException', (err) => {
  logger.error('UNCAUGHT EXCEPTION! Shutting down...', err);
  process.exit(1);
});

// Start the server
startServer();

module.exports = app;
