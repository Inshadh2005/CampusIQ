'use strict';

const express = require('express');
const router = express.Router();
const studyController = require('../controllers/studyController');
const { authenticate } = require('../middleware/auth');
const { uploadLimiter, mlLimiter } = require('../middleware/rateLimiter');

// All study routes require authentication
router.use(authenticate);

/**
 * @route   POST /api/v1/study/upload
 * @desc    Upload PDF and generate questions
 * @access  Private
 */
router.post('/upload', uploadLimiter, studyController.uploadDocument);

/**
 * @route   GET /api/v1/study/questions
 * @desc    Get generated questions with filtering
 * @access  Private
 */
router.get('/questions', studyController.getQuestions);

/**
 * @route   POST /api/v1/study/quiz/start
 * @desc    Start a new quiz session
 * @access  Private
 */
router.post('/quiz/start', studyController.startQuiz);

/**
 * @route   POST /api/v1/study/quiz/:sessionId/answer
 * @desc    Submit answer for a quiz question
 * @access  Private
 */
router.post('/quiz/:sessionId/answer', studyController.answerQuestion);

/**
 * @route   GET /api/v1/study/quiz/:sessionId
 * @desc    Get quiz session results
 * @access  Private
 */
router.get('/quiz/:sessionId', studyController.getQuizResults);

/**
 * @route   GET /api/v1/study/heatmap
 * @desc    Get study activity heatmap
 * @access  Private
 */
router.get('/heatmap', studyController.getHeatmap);

/**
 * @route   GET /api/v1/study/flashcards
 * @desc    Get flashcards (all or due for review)
 * @access  Private
 */
router.get('/flashcards', studyController.getFlashcards);

/**
 * @route   POST /api/v1/study/flashcards
 * @desc    Create a new flashcard manually
 * @access  Private
 */
router.post('/flashcards', studyController.createFlashcard);

/**
 * @route   POST /api/v1/study/flashcards/:id/review
 * @desc    Review a flashcard (SM-2 spaced repetition)
 * @access  Private
 */
router.post('/flashcards/:id/review', studyController.reviewFlashcard);

/**
 * @route   POST /api/v1/study/flashcards/generate
 * @desc    AI-generate flashcards from content
 * @access  Private
 */
router.post('/flashcards/generate', mlLimiter, studyController.generateFlashcards);

module.exports = router;
