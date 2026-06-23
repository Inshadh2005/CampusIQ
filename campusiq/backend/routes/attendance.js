'use strict';

const express = require('express');
const router = express.Router();
const attendanceController = require('../controllers/attendanceController');
const { authenticate } = require('../middleware/auth');
const { uploadLimiter, mlLimiter } = require('../middleware/rateLimiter');

// All attendance routes require authentication
router.use(authenticate);

/**
 * @route   POST /api/v1/attendance/timetable/upload
 * @desc    Upload and parse timetable using AI
 * @access  Private
 */
router.post('/timetable/upload', uploadLimiter, attendanceController.uploadTimetableFile);

/**
 * @route   GET /api/v1/attendance/subjects
 * @desc    Get all subjects for the user
 * @access  Private
 */
router.get('/subjects', attendanceController.getSubjects);

/**
 * @route   POST /api/v1/attendance/subjects
 * @desc    Add a new subject
 * @access  Private
 */
router.post('/subjects', attendanceController.addSubject);

/**
 * @route   POST /api/v1/attendance/log
 * @desc    Log attendance for a single class
 * @access  Private
 */
router.post('/log', attendanceController.logAttendance);

/**
 * @route   POST /api/v1/attendance/log/bulk
 * @desc    Bulk log attendance for multiple subjects
 * @access  Private
 */
router.post('/log/bulk', attendanceController.bulkLogAttendance);

/**
 * @route   GET /api/v1/attendance/prediction
 * @desc    Get AI attendance prediction (safe to skip)
 * @access  Private
 */
router.get('/prediction', mlLimiter, attendanceController.getPrediction);

/**
 * @route   GET /api/v1/attendance/marks
 * @desc    Get attendance marks summary
 * @access  Private
 */
router.get('/marks', attendanceController.getMarks);

/**
 * @route   POST /api/v1/attendance/cgpa
 * @desc    Calculate estimated CGPA based on attendance + grades
 * @access  Private
 */
router.post('/cgpa', attendanceController.getCGPA);

/**
 * @route   GET /api/v1/attendance/history
 * @desc    Get attendance history/calendar
 * @access  Private
 */
router.get('/history', attendanceController.getHistory);

module.exports = router;
