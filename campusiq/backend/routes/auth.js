'use strict';

const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { authLimiter, passwordResetLimiter } = require('../middleware/rateLimiter');

/**
 * @route   POST /api/v1/auth/register
 * @desc    Register a new user
 * @access  Public
 */
router.post('/register', authLimiter, authController.register);

/**
 * @route   POST /api/v1/auth/login
 * @desc    Login with email and credentials
 * @access  Public
 */
router.post('/login', authLimiter, authController.login);

/**
 * @route   POST /api/v1/auth/refresh-token
 * @desc    Refresh access token using refresh token
 * @access  Public
 */
router.post('/refresh-token', authController.refreshToken);

/**
 * @route   POST /api/v1/auth/logout
 * @desc    Logout and invalidate refresh token
 * @access  Public
 */
router.post('/logout', authController.logout);

/**
 * @route   POST /api/v1/auth/forgot-password
 * @desc    Send credential reset email
 * @access  Public
 */
router.post('/forgot-password', passwordResetLimiter, authController.forgotPw);

/**
 * @route   POST /api/v1/auth/reset-password
 * @desc    Reset credentials using token
 * @access  Public
 */
router.post('/reset-password', authController.resetPw);

/**
 * @route   GET /api/v1/auth/verify-email/:token
 * @desc    Verify email address
 * @access  Public
 */
router.get('/verify-email/:token', authController.verifyEmail);

module.exports = router;
