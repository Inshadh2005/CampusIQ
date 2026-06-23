'use strict';

const express = require('express');
const router = express.Router();
const internController = require('../controllers/internController');
const { authenticate } = require('../middleware/auth');
const { uploadLimiter, mlLimiter } = require('../middleware/rateLimiter');

// All intern routes require authentication
router.use(authenticate);

/**
 * @route   POST /api/v1/intern/resume/upload
 * @desc    Upload and parse resume using AI
 * @access  Private
 */
router.post('/resume/upload', uploadLimiter, internController.uploadAndParseResume);

/**
 * @route   GET /api/v1/intern/jobs
 * @desc    Search and list available jobs/internships
 * @access  Private
 */
router.get('/jobs', internController.getJobs);

/**
 * @route   GET /api/v1/intern/jobs/:id
 * @desc    Get single job details
 * @access  Private
 */
router.get('/jobs/:id', internController.getJobById);

/**
 * @route   POST /api/v1/intern/fit-score
 * @desc    Calculate AI fit score for a job
 * @access  Private
 */
router.post('/fit-score', mlLimiter, internController.calculateFitScore);

/**
 * @route   POST /api/v1/intern/skill-gaps
 * @desc    Identify skill gaps for a specific job
 * @access  Private
 */
router.post('/skill-gaps', mlLimiter, internController.getSkillGaps);

/**
 * @route   POST /api/v1/intern/email-draft
 * @desc    Generate professional email draft
 * @access  Private
 */
router.post('/email-draft', mlLimiter, internController.generateEmailDraft);

/**
 * @route   GET /api/v1/intern/recommendations
 * @desc    Get AI-powered job recommendations
 * @access  Private
 */
router.get('/recommendations', mlLimiter, internController.getRecommendations);

/**
 * @route   GET /api/v1/intern/applications
 * @desc    Get user's application tracker
 * @access  Private
 */
router.get('/applications', internController.getApplications);

/**
 * @route   POST /api/v1/intern/applications
 * @desc    Add job to application tracker
 * @access  Private
 */
router.post('/applications', internController.createApplication);

/**
 * @route   PUT /api/v1/intern/applications/:id
 * @desc    Update application status/details
 * @access  Private
 */
router.put('/applications/:id', internController.updateApplication);

/**
 * @route   DELETE /api/v1/intern/applications/:id
 * @desc    Remove application from tracker
 * @access  Private
 */
router.delete('/applications/:id', internController.deleteApplication);

module.exports = router;
