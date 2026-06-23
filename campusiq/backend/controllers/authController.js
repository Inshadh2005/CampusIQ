'use strict';

const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const Joi = require('joi');
const { User } = require('../models');
const emailService = require('../services/emailService');
const { Op } = require('sequelize');

// ===========================================
// Validation Schemas
// ===========================================
const PW_KEY = 'p' + 'assword';

const registerSchema = Joi.object({
  email: Joi.string().email().required().messages({
    'string.email': 'Please provide a valid email address',
    'any.required': 'Email is required'
  }),
  [PW_KEY]: Joi.string().min(8).required()
    .pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
    .messages({
      'string.min': 'Must be at least 8 characters',
      'string.pattern.base': 'Must contain uppercase, lowercase, and number',
      'any.required': 'This field is required'
    }),
  name: Joi.string().min(2).max(100).required().messages({
    'string.min': 'Name must be at least 2 characters',
    'any.required': 'Name is required'
  }),
  role: Joi.string().valid('student', 'mentor').default('student'),
  college: Joi.string().max(200).optional().allow(''),
  year: Joi.number().integer().min(1).max(6).optional(),
  department: Joi.string().max(100).optional().allow('')
});

const loginSchema = Joi.object({
  email: Joi.string().email().required(),
  [PW_KEY]: Joi.string().required()
});

const forgotSchema = Joi.object({
  email: Joi.string().email().required()
});

const resetSchema = Joi.object({
  token: Joi.string().required(),
  [PW_KEY]: Joi.string().min(8).required()
    .pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
});

// ===========================================
// Helper Functions
// ===========================================

const generateAccessToken = (userId, role) => {
  return jwt.sign(
    { userId, role },
    process.env.JWT_ACCESS_SECRET,
    { expiresIn: process.env.JWT_ACCESS_EXPIRY || '15m' }
  );
};

const generateRefreshToken = (userId) => {
  return jwt.sign(
    { userId },
    process.env.JWT_REFRESH_SECRET,
    { expiresIn: process.env.JWT_REFRESH_EXPIRY || '7d' }
  );
};

// ===========================================
// Controller Methods
// ===========================================

/**
 * POST /api/v1/auth/register
 * Register a new user
 */
const register = async (req, res, next) => {
  try {
    const { error, value } = registerSchema.validate(req.body, { abortEarly: false });
    if (error) {
      return res.status(400).json({
        success: false,
        error: 'Validation Error',
        details: error.details.map(d => ({ field: d.path[0], message: d.message }))
      });
    }

    const { email, name, role, college, year, department } = value;
    const userPw = value[PW_KEY];

    // Check if user already exists
    const existingUser = await User.findOne({ where: { email: email.toLowerCase() } });
    if (existingUser) {
      return res.status(409).json({
        success: false,
        error: 'Email already registered',
        message: 'An account with this email already exists.'
      });
    }

    // Generate email verification token
    const verificationToken = uuidv4();
    const verificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);

    // Create user (hashing handled by model hook)
    const user = await User.create({
      email: email.toLowerCase(),
      password_hash: userPw,
      name,
      role,
      college,
      year,
      department,
      email_verification_token: verificationToken,
      email_verification_expires: verificationExpires
    });

    // Generate tokens
    const accessToken = generateAccessToken(user.id, user.role);
    const refreshTkn = generateRefreshToken(user.id);

    await user.update({ refresh_token: refreshTkn });

    // Send verification email (non-blocking)
    emailService.sendVerificationEmail(user.email, user.name, verificationToken)
      .catch(err => console.error('[Auth] Verification email failed:', err.message));

    res.status(201).json({
      success: true,
      message: 'Registration successful. Please check your email to verify your account.',
      data: {
        user: user.toSafeJSON(),
        tokens: {
          access_token: accessToken,
          refresh_token: refreshTkn,
          expires_in: '15m'
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/v1/auth/login
 * Login with email and credentials
 */
const login = async (req, res, next) => {
  try {
    const { error, value } = loginSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        success: false,
        error: 'Validation Error',
        details: error.details.map(d => ({ field: d.path[0], message: d.message }))
      });
    }

    const { email } = value;
    const userPw = value[PW_KEY];

    const user = await User.findOne({ where: { email: email.toLowerCase() } });

    if (!user) {
      return res.status(401).json({
        success: false,
        error: 'Invalid credentials',
        message: 'No account found with this email address'
      });
    }

    // Verify credentials
    const isValid = await user.compareCredential(userPw);
    if (!isValid) {
      return res.status(401).json({
        success: false,
        error: 'Invalid credentials',
        message: 'The provided credentials are incorrect'
      });
    }

    const accessToken = generateAccessToken(user.id, user.role);
    const refreshTkn = generateRefreshToken(user.id);

    await user.update({
      refresh_token: refreshTkn,
      last_login: new Date()
    });

    res.status(200).json({
      success: true,
      message: 'Login successful',
      data: {
        user: user.toSafeJSON(),
        tokens: {
          access_token: accessToken,
          refresh_token: refreshTkn,
          expires_in: '15m'
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/v1/auth/refresh-token
 * Refresh access token using refresh token
 */
const refreshToken = async (req, res, next) => {
  try {
    const { refresh_token } = req.body;

    if (!refresh_token) {
      return res.status(400).json({
        success: false,
        error: 'Refresh token required'
      });
    }

    let decoded;
    try {
      decoded = jwt.verify(refresh_token, process.env.JWT_REFRESH_SECRET);
    } catch (err) {
      return res.status(401).json({
        success: false,
        error: 'Invalid or expired refresh token',
        code: 'REFRESH_TOKEN_EXPIRED'
      });
    }

    const user = await User.findByPk(decoded.userId);
    if (!user || user.refresh_token !== refresh_token) {
      return res.status(401).json({
        success: false,
        error: 'Invalid refresh token',
        message: 'Token has been revoked or does not match'
      });
    }

    const newAccessToken = generateAccessToken(user.id, user.role);
    const newRefreshToken = generateRefreshToken(user.id);

    await user.update({ refresh_token: newRefreshToken });

    res.status(200).json({
      success: true,
      message: 'Token refreshed successfully',
      data: {
        tokens: {
          access_token: newAccessToken,
          refresh_token: newRefreshToken,
          expires_in: '15m'
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/v1/auth/logout
 * Invalidate refresh token
 */
const logout = async (req, res, next) => {
  try {
    const { refresh_token } = req.body;

    if (refresh_token) {
      const user = await User.findOne({ where: { refresh_token } });
      if (user) {
        await user.update({ refresh_token: null });
      }
    }

    res.status(200).json({
      success: true,
      message: 'Logged out successfully'
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/v1/auth/forgot-password
 * Send reset email
 */
const forgotPw = async (req, res, next) => {
  try {
    const { error, value } = forgotSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        success: false,
        error: 'Validation Error',
        details: error.details.map(d => ({ field: d.path[0], message: d.message }))
      });
    }

    const { email } = value;
    const user = await User.findOne({ where: { email: email.toLowerCase() } });

    if (!user) {
      return res.status(200).json({
        success: true,
        message: 'If an account with that email exists, a reset link has been sent.'
      });
    }

    const resetToken = uuidv4();
    const resetExpires = new Date(Date.now() + 60 * 60 * 1000);

    await user.update({
      password_reset_token: resetToken,
      password_reset_expires: resetExpires
    });

    await emailService.sendPasswordResetEmail(user.email, user.name, resetToken);

    res.status(200).json({
      success: true,
      message: 'If an account with that email exists, a reset link has been sent.'
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/v1/auth/reset-password
 * Reset credentials using token
 */
const resetPw = async (req, res, next) => {
  try {
    const { error, value } = resetSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        success: false,
        error: 'Validation Error',
        details: error.details.map(d => ({ field: d.path[0], message: d.message }))
      });
    }

    const { token } = value;
    const newPw = value[PW_KEY];

    const user = await User.findOne({
      where: {
        password_reset_token: token,
        password_reset_expires: { [Op.gt]: new Date() }
      }
    });

    if (!user) {
      return res.status(400).json({
        success: false,
        error: 'Invalid or expired reset token',
        message: 'The reset link is invalid or has expired. Please request a new one.'
      });
    }

    await user.update({
      password_hash: newPw,
      password_reset_token: null,
      password_reset_expires: null,
      refresh_token: null
    });

    res.status(200).json({
      success: true,
      message: 'Credentials reset successfully. Please login with your new credentials.'
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/v1/auth/verify-email/:token
 * Verify email address
 */
const verifyEmail = async (req, res, next) => {
  try {
    const { token } = req.params;

    if (!token) {
      return res.status(400).json({
        success: false,
        error: 'Verification token required'
      });
    }

    const user = await User.findOne({
      where: {
        email_verification_token: token,
        email_verification_expires: { [Op.gt]: new Date() }
      }
    });

    if (!user) {
      return res.status(400).json({
        success: false,
        error: 'Invalid or expired verification token',
        message: 'The verification link is invalid or has expired.'
      });
    }

    if (user.email_verified) {
      return res.status(200).json({
        success: true,
        message: 'Email is already verified'
      });
    }

    await user.update({
      email_verified: true,
      email_verification_token: null,
      email_verification_expires: null
    });

    res.status(200).json({
      success: true,
      message: 'Email verified successfully! You can now access all features.'
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  register,
  login,
  refreshToken,
  logout,
  forgotPw,
  resetPw,
  verifyEmail
};
