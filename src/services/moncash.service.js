const bazikAuth = require('./bazik.service');
const config = require('../config');
const logger = require('../utils/logger');
const { v4: uuidv4 } = require('uuid');

/**
 * Bazik MonCash Service
 * 
 * Handles all MonCash-related operations including:
 * - Creating payment tokens
 * - Payment verification
 * - Withdrawals
 */
class BazikMonCashService {
  /**
   * Create a MonCash payment token
   * @param {Object} params
   * @param {number} params.amount - Amount in HTG (gourdes)
   * @param {string} params.referenceId - Unique reference ID
   * @param {string} params.description - Payment description
   * @param {Object} params.customer - Customer info { firstName, lastName, email }
   * @returns {Promise<Object>} Payment token data from Bazik
   */
  async createPaymentToken({ amount, referenceId, description, customer }) {
    try {
      logger.info(`Creating MonCash payment token for ${amount} HTG, ref: ${referenceId}`);

      const payload = {
        gdes: amount,
        userID: config.bazikUserId,
        successUrl: config.frontendSuccessUrl,
        errorUrl: config.frontendErrorUrl,
        webhookUrl: `${config.baseUrl}/api/webhook/bazik`,
        referenceId,
        description: description || 'Wallet deposit',
        customer: {
          firstName: customer?.firstName || 'Customer',
          lastName: customer?.lastName || '',
          email: customer?.email || '',
        },
      };

      const response = await bazikAuth.makeRequest('POST', '/moncash/token', payload);

      logger.info(`MonCash payment token created successfully for ref: ${referenceId}`);

      return response;
    } catch (error) {
      logger.error('Failed to create MonCash payment token:', {
        referenceId,
        amount,
        error: error.message,
      });
      throw new Error(`MonCash payment creation failed: ${error.message}`);
    }
  }

  /**
   * Verify a payment by order ID
   * @param {string} orderId - The order ID from Bazik
   * @returns {Promise<Object>} Order details including payment status
   */
  async verifyPayment(orderId) {
    try {
      logger.info(`Verifying payment for order: ${orderId}`);

      const response = await bazikAuth.makeRequest('GET', `/order/${orderId}`);

      logger.info(`Payment verification result for order ${orderId}: status=${response?.status || 'unknown'}`);

      return response;
    } catch (error) {
      logger.error(`Failed to verify payment for order ${orderId}:`, {
        error: error.message,
      });
      throw new Error(`Payment verification failed: ${error.message}`);
    }
  }

  /**
   * Process a MonCash withdrawal (send money to MonCash number)
   * @param {Object} params
   * @param {number} params.amount - Amount in HTG
   * @param {string} params.phoneNumber - Recipient MonCash number
   * @param {string} params.referenceId - Unique reference ID
   * @param {string} params.description - Withdrawal description
   * @returns {Promise<Object>} Withdrawal response from Bazik
   */
  async processWithdrawal({ amount, phoneNumber, referenceId, description }) {
    try {
      logger.info(`Processing MonCash withdrawal: ${amount} HTG to ${phoneNumber}`);

      const payload = {
        gdes: amount,
        phoneNumber,
        referenceId,
        description: description || 'Wallet withdrawal',
      };

      const response = await bazikAuth.makeRequest('POST', '/moncash/withdraw', payload);

      logger.info(`MonCash withdrawal initiated for ref: ${referenceId}`);

      return response;
    } catch (error) {
      logger.error('Failed to process MonCash withdrawal:', {
        referenceId,
        amount,
        error: error.message,
      });
      throw new Error(`MonCash withdrawal failed: ${error.message}`);
    }
  }

  /**
   * Process a NatCash transfer (send money to NatCash number)
   * @param {Object} params
   * @param {number} params.amount - Amount in HTG
   * @param {string} params.phoneNumber - Recipient NatCash number
   * @param {string} params.referenceId - Unique reference ID
   * @param {string} params.description - Transfer description
   * @returns {Promise<Object>} Transfer response from Bazik
   */
  async processNatCashTransfer({ amount, phoneNumber, referenceId, description }) {
    try {
      logger.info(`Processing NatCash transfer: ${amount} HTG to ${phoneNumber}`);

      const payload = {
        gdes: amount,
        phoneNumber,
        referenceId,
        description: description || 'NatCash transfer',
      };

      const response = await bazikAuth.makeRequest('POST', '/natcash/transfers', payload);

      logger.info(`NatCash transfer initiated for ref: ${referenceId}`);

      return response;
    } catch (error) {
      logger.error('Failed to process NatCash transfer:', {
        referenceId,
        amount,
        error: error.message,
      });
      throw new Error(`NatCash transfer failed: ${error.message}`);
    }
  }

  /**
   * Generate a unique reference ID for transactions
   * @param {string} prefix - Prefix for the reference ID
   * @returns {string} Unique reference ID
   */
  generateReferenceId(prefix = 'BZK') {
    const timestamp = Date.now().toString(36).toUpperCase();
    const uuid = uuidv4().split('-')[0].toUpperCase();
    return `${prefix}-${timestamp}-${uuid}`;
  }
}

module.exports = new BazikMonCashService();
