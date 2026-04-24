const Joi = require('joi');

/**
 * Validation schemas for all API endpoints
 */

// Auth schemas
const registerSchema = Joi.object({
  firstName: Joi.string().trim().max(50).required().messages({
    'string.empty': 'First name is required',
    'string.max': 'First name cannot exceed 50 characters',
  }),
  lastName: Joi.string().trim().max(50).required().messages({
    'string.empty': 'Last name is required',
    'string.max': 'Last name cannot exceed 50 characters',
  }),
  email: Joi.string().email().required().messages({
    'string.email': 'Please provide a valid email address',
    'string.empty': 'Email is required',
  }),
  phone: Joi.string().pattern(/^\+?\d{8,15}$/).required().messages({
    'string.pattern.base': 'Please provide a valid phone number',
    'string.empty': 'Phone number is required',
  }),
  password: Joi.string().min(8).required().messages({
    'string.min': 'Password must be at least 8 characters',
    'string.empty': 'Password is required',
  }),
});

const loginSchema = Joi.object({
  email: Joi.string().email().required().messages({
    'string.email': 'Please provide a valid email address',
    'string.empty': 'Email is required',
  }),
  password: Joi.string().required().messages({
    'string.empty': 'Password is required',
  }),
});

// Deposit schema
const depositSchema = Joi.object({
  amount: Joi.number().integer().min(10).max(75000).required().messages({
    'number.base': 'Amount must be a number',
    'number.min': 'Minimum deposit amount is 10 HTG',
    'number.max': 'Maximum deposit amount is 75,000 HTG',
    'any.required': 'Amount is required',
  }),
});

// Payment schema
const paymentSchema = Joi.object({
  serviceId: Joi.string().pattern(/^[0-9a-fA-F]{24}$/).required().messages({
    'string.pattern.base': 'Invalid service ID format',
    'any.required': 'Service ID is required',
  }),
  amount: Joi.number().positive().required().messages({
    'number.positive': 'Amount must be positive',
    'any.required': 'Amount is required',
  }),
  metadata: Joi.object().default({}),
});

// Withdrawal schema
const withdrawalSchema = Joi.object({
  amount: Joi.number().integer().min(10).max(75000).required().messages({
    'number.base': 'Amount must be a number',
    'number.min': 'Minimum withdrawal amount is 10 HTG',
    'number.max': 'Maximum withdrawal amount is 75,000 HTG',
    'any.required': 'Amount is required',
  }),
  phoneNumber: Joi.string().pattern(/^\+?\d{8,15}$/).required().messages({
    'string.pattern.base': 'Please provide a valid phone number',
    'string.empty': 'Phone number is required',
  }),
});

// Transfer schema
const transferSchema = Joi.object({
  amount: Joi.number().integer().min(10).max(75000).required().messages({
    'number.base': 'Amount must be a number',
    'number.min': 'Minimum transfer amount is 10 HTG',
    'number.max': 'Maximum transfer amount is 75,000 HTG',
    'any.required': 'Amount is required',
  }),
  phoneNumber: Joi.string().pattern(/^\+?\d{8,15}$/).required().messages({
    'string.pattern.base': 'Please provide a valid phone number',
    'string.empty': 'Phone number is required',
  }),
  description: Joi.string().trim().max(200).allow('', null),
});

/**
 * Validate request data against a Joi schema
 * @param {Object} schema - Joi schema
 * @param {string} property - Request property to validate ('body', 'params', 'query')
 */
const validate = (schema, property = 'body') => {
  return (req, res, next) => {
    const { error, value } = schema.validate(req[property], {
      abortEarly: false,
      stripUnknown: true,
      allowUnknown: false,
    });

    if (error) {
      const errors = error.details.map((detail) => detail.message);
      return res.status(400).json({
        status: 'fail',
        message: 'Validation error',
        errors,
      });
    }

    // Replace request property with validated value
    req[property] = value;
    next();
  };
};

module.exports = {
  registerSchema,
  loginSchema,
  depositSchema,
  paymentSchema,
  withdrawalSchema,
  transferSchema,
  validate,
};
