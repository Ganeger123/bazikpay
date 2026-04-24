const axios = require('axios');
const config = require('../config');
const logger = require('../utils/logger');

/**
 * Bazik Authentication Service
 * 
 * Handles token management for the Bazik API:
 * - Fetches access tokens from the Bazik API
 * - Caches tokens in memory
 * - Automatically refreshes tokens when expired
 * - Provides Bearer token for all API requests
 */
class BazikAuthService {
  constructor() {
    this.accessToken = null;
    this.tokenExpiresAt = null;
    this.refreshPromise = null;
    // Add a buffer of 60 seconds before actual expiration
    this.expirationBuffer = 60 * 1000; // 60 seconds in ms
  }

  /**
   * Check if the current token is valid (not expired)
   * @returns {boolean}
   */
  isTokenValid() {
    return (
      this.accessToken !== null &&
      this.tokenExpiresAt !== null &&
      Date.now() < this.tokenExpiresAt - this.expirationBuffer
    );
  }

  /**
   * Get a valid access token, refreshing if necessary
   * Uses a singleton promise to prevent concurrent refresh requests
   * @returns {Promise<string>} The access token
   */
  async getToken() {
    if (this.isTokenValid()) {
      return this.accessToken;
    }

    // If a refresh is already in progress, wait for it
    if (this.refreshPromise) {
      return this.refreshPromise;
    }

    // Start a new refresh
    this.refreshPromise = this._refreshToken();
    
    try {
      const token = await this.refreshPromise;
      return token;
    } finally {
      this.refreshPromise = null;
    }
  }

  /**
   * Refresh the access token from the Bazik API
   * @private
   * @returns {Promise<string>} The new access token
   */
  async _refreshToken() {
    try {
      logger.info('Refreshing Bazik access token...');

      const response = await axios.post(`${config.bazikBaseUrl}/token`, {
        userId: config.bazikUserId,
        secretKey: config.bazikSecretKey,
      }, {
        headers: {
          'Content-Type': 'application/json',
        },
        timeout: 30000,
      });

      const { access_token, expires_in } = response.data;

      if (!access_token) {
        throw new Error('No access_token received from Bazik API');
      }

      this.accessToken = access_token;
      // expires_in is typically in seconds, convert to milliseconds
      this.tokenExpiresAt = Date.now() + (expires_in || 3600) * 1000;

      logger.info(`Bazik token refreshed. Expires at: ${new Date(this.tokenExpiresAt).toISOString()}`);

      return this.accessToken;
    } catch (error) {
      logger.error('Failed to refresh Bazik access token:', {
        message: error.message,
        status: error.response?.status,
        data: error.response?.data,
      });

      // Reset cached token on failure
      this.accessToken = null;
      this.tokenExpiresAt = null;

      throw new Error(
        `Bazik authentication failed: ${error.response?.data?.message || error.message}`
      );
    }
  }

  /**
   * Force refresh the token (useful for testing or after 401 errors)
   * @returns {Promise<string>}
   */
  async forceRefresh() {
    this.accessToken = null;
    this.tokenExpiresAt = null;
    return this.getToken();
  }

  /**
   * Get authorization headers for API requests
   * @returns {Promise<Object>} Headers object with Bearer token
   */
  async getAuthHeaders() {
    const token = await this.getToken();
    return {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    };
  }

  /**
   * Make an authenticated request to the Bazik API
   * Automatically handles token expiration and retries once
   * @param {string} method - HTTP method
   * @param {string} endpoint - API endpoint (relative to base URL)
   * @param {Object} data - Request body (for POST/PUT)
   * @param {Object} params - Query parameters (for GET)
   * @returns {Promise<Object>} Response data
   */
  async makeRequest(method, endpoint, data = null, params = null) {
    try {
      const headers = await this.getAuthHeaders();

      const requestConfig = {
        method,
        url: `${config.bazikBaseUrl}${endpoint}`,
        headers,
        timeout: 30000,
      };

      if (data) requestConfig.data = data;
      if (params) requestConfig.params = params;

      const response = await axios(requestConfig);
      return response.data;
    } catch (error) {
      // If we get a 401, try refreshing the token once
      if (error.response?.status === 401) {
        logger.warn('Received 401 from Bazik API, refreshing token and retrying...');
        
        try {
          await this.forceRefresh();
          const headers = await this.getAuthHeaders();

          const retryConfig = {
            method,
            url: `${config.bazikBaseUrl}${endpoint}`,
            headers,
            timeout: 30000,
          };

          if (data) retryConfig.data = data;
          if (params) retryConfig.params = params;

          const retryResponse = await axios(retryConfig);
          return retryResponse.data;
        } catch (retryError) {
          logger.error('Retry after token refresh also failed:', {
            message: retryError.message,
            status: retryError.response?.status,
          });
          throw retryError;
        }
      }

      logger.error(`Bazik API request failed [${method} ${endpoint}]:`, {
        message: error.message,
        status: error.response?.status,
        data: error.response?.data,
      });

      throw error;
    }
  }
}

// Export as singleton
module.exports = new BazikAuthService();
