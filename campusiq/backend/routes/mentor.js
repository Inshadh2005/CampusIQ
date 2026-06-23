'use strict';

const express = require('express');
const router = express.Router();
const mentorController = require('../controllers/mentorController');
const { authenticate } = require('../middleware/auth');
const { mlLimiter } = require('../middleware/rateLimiter');

// All mentor routes require authentication
router.use(authenticate);

/**
 * @route   POST /api/v1/mentor/register
 * @desc    Register as a mentor
 * @access  Private
 */
router.post('/register', mentorController.registerMentor);

/**
 * @route   GET /api/v1/mentor/profile
 * @desc    Get own mentor profile
 * @access  Private (Mentor)
 */
router.get('/profile', mentorController.getMentorProfile);

/**
 * @route   PUT /api/v1/mentor/profile
 * @desc    Update mentor profile
 * @access  Private (Mentor)
 */
router.put('/profile', mentorController.updateMentorProfile);

/**
 * @route   POST /api/v1/mentor/match
 * @desc    AI-powered mentor matching
 * @access  Private
 */
router.post('/match', mlLimiter, mentorController.matchMentors);

/**
 * @route   GET /api/v1/mentor/list
 * @desc    Browse all available mentors
 * @access  Private
 */
router.get('/list', mentorController.listMentors);

/**
 * @route   POST /api/v1/mentor/sessions/book
 * @desc    Book a mentor session
 * @access  Private
 */
router.post('/sessions/book', mentorController.bookSession);

/**
 * @route   GET /api/v1/mentor/sessions
 * @desc    Get user's mentor sessions
 * @access  Private
 */
router.get('/sessions', mentorController.getSessions);

/**
 * @route   POST /api/v1/mentor/sessions/:id/review
 * @desc    Review a completed session
 * @access  Private
 */
router.post('/sessions/:id/review', mentorController.reviewSession);

/**
 * @route   PATCH /api/v1/mentor/sessions/:id/cancel
 * @desc    Cancel a session
 * @access  Private
 */
router.patch('/sessions/:id/cancel', mentorController.cancelSession);

/**
 * @route   POST /api/v1/mentor/qa
 * @desc    AI Q&A for career/academic guidance
 * @access  Private
 */
router.post('/qa', mlLimiter, mentorController.askQuestion);

/**
 * @route   GET /api/v1/mentor/leaderboard
 * @desc    Get mentor leaderboard
 * @access  Private
 */
router.get('/leaderboard', mentorController.getLeaderboard);

module.exports = router;
