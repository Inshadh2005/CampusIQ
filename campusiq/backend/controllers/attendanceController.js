'use strict';

const Joi = require('joi');
const path = require('path');
const multer = require('multer');
const { Subject, Attendance, User } = require('../models');
const mlClient = require('../services/mlClient');
const emailService = require('../services/emailService');
const { Op, fn, col, literal } = require('sequelize');

// ===========================================
// Multer Configuration for Timetable Upload
// ===========================================
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, '..', 'uploads', 'timetables'));
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    const filename = `timetable_${req.userId}_${Date.now()}${ext}`;
    cb(null, filename);
  }
});

const uploadTimetable = multer({
  storage,
  fileFilter: (req, file, cb) => {
    const allowed = ['application/pdf', 'image/jpeg', 'image/png', 'image/jpg'];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only PDF and image files are allowed'), false);
    }
  },
  limits: { fileSize: 5 * 1024 * 1024 }
}).single('timetable');

// ===========================================
// Validation Schemas
// ===========================================
const subjectSchema = Joi.object({
  name: Joi.string().min(1).max(200).required(),
  code: Joi.string().max(20).optional().allow(''),
  credits: Joi.number().integer().min(1).max(10).optional(),
  semester: Joi.number().integer().min(1).max(12).optional(),
  required_percentage: Joi.number().min(0).max(100).default(75),
  schedule: Joi.array().items(Joi.object({
    day: Joi.string().valid('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday').required(),
    time: Joi.string().required(),
    room: Joi.string().optional().allow('')
  })).optional(),
  teacher: Joi.string().max(100).optional().allow(''),
  color: Joi.string().pattern(/^#[0-9A-Fa-f]{6}$/).optional()
});

const logAttendanceSchema = Joi.object({
  subject_id: Joi.string().uuid().required(),
  date: Joi.date().iso().required(),
  status: Joi.string().valid('present', 'absent', 'late', 'excused').required(),
  slot: Joi.number().integer().min(1).optional(),
  notes: Joi.string().max(500).optional().allow('')
});

const bulkLogSchema = Joi.object({
  date: Joi.date().iso().required(),
  records: Joi.array().items(Joi.object({
    subject_id: Joi.string().uuid().required(),
    status: Joi.string().valid('present', 'absent', 'late', 'excused').required(),
    slot: Joi.number().integer().min(1).optional()
  })).min(1).required()
});

// ===========================================
// Controller Methods
// ===========================================

/**
 * POST /api/v1/attendance/timetable/upload
 * Upload and parse timetable using AI
 */
const uploadTimetableFile = async (req, res, next) => {
  uploadTimetable(req, res, async (err) => {
    try {
      if (err) {
        return res.status(400).json({
          success: false,
          error: 'Upload Error',
          message: err.message
        });
      }

      if (!req.file) {
        return res.status(400).json({
          success: false,
          error: 'No file uploaded',
          message: 'Please upload a timetable image or PDF'
        });
      }

      const filePath = req.file.path;

      // Call ML service to parse timetable
      let parsedTimetable = null;
      try {
        parsedTimetable = await mlClient.parseTimetable(filePath);
      } catch (mlError) {
        console.error('[Attendance] ML timetable parse failed:', mlError.message);
        return res.status(200).json({
          success: true,
          message: 'Timetable uploaded but automatic parsing is unavailable. Please add subjects manually.',
          data: {
            filename: req.file.originalname,
            parsed: false,
            subjects: []
          }
        });
      }

      // Create subjects from parsed data
      const subjects = parsedTimetable.subjects || [];
      const createdSubjects = [];

      for (const subj of subjects) {
        const existing = await Subject.findOne({
          where: { user_id: req.userId, name: subj.name }
        });

        if (!existing) {
          const created = await Subject.create({
            user_id: req.userId,
            name: subj.name,
            code: subj.code || null,
            schedule: subj.schedule || [],
            teacher: subj.teacher || null
          });
          createdSubjects.push(created);
        }
      }

      res.status(201).json({
        success: true,
        message: `Timetable parsed. ${createdSubjects.length} subjects added.`,
        data: {
          filename: req.file.originalname,
          parsed: true,
          subjects_added: createdSubjects.length,
          subjects: createdSubjects
        }
      });
    } catch (error) {
      next(error);
    }
  });
};

/**
 * GET /api/v1/attendance/subjects
 * Get all subjects for the user
 */
const getSubjects = async (req, res, next) => {
  try {
    const { semester } = req.query;
    const where = { user_id: req.userId };
    if (semester) where.semester = parseInt(semester);

    const subjects = await Subject.findAll({
      where,
      order: [['name', 'ASC']]
    });

    // Calculate attendance percentage for each subject
    const subjectsWithStats = subjects.map(s => {
      const data = s.toJSON();
      data.attendance_percentage = s.total_classes > 0
        ? parseFloat(((s.attended_classes / s.total_classes) * 100).toFixed(2))
        : 0;
      data.is_safe = data.attendance_percentage >= s.required_percentage;
      return data;
    });

    res.status(200).json({
      success: true,
      data: { subjects: subjectsWithStats }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/v1/attendance/subjects
 * Add a new subject
 */
const addSubject = async (req, res, next) => {
  try {
    const { error, value } = subjectSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        success: false,
        error: 'Validation Error',
        details: error.details.map(d => ({ field: d.path[0], message: d.message }))
      });
    }

    // Check for duplicate
    const existing = await Subject.findOne({
      where: { user_id: req.userId, name: value.name }
    });
    if (existing) {
      return res.status(409).json({
        success: false,
        error: 'Subject already exists',
        message: `A subject named "${value.name}" already exists`
      });
    }

    const subject = await Subject.create({
      user_id: req.userId,
      ...value
    });

    res.status(201).json({
      success: true,
      message: 'Subject added',
      data: { subject }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/v1/attendance/log
 * Log attendance for a single class
 */
const logAttendance = async (req, res, next) => {
  try {
    const { error, value } = logAttendanceSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        success: false,
        error: 'Validation Error',
        details: error.details.map(d => ({ field: d.path[0], message: d.message }))
      });
    }

    const { subject_id, date, status, slot, notes } = value;

    // Verify subject belongs to user
    const subject = await Subject.findOne({
      where: { id: subject_id, user_id: req.userId }
    });
    if (!subject) {
      return res.status(404).json({ success: false, error: 'Subject not found' });
    }

    // Check for existing record
    const existingWhere = { user_id: req.userId, subject_id, date };
    if (slot) existingWhere.slot = slot;

    const existing = await Attendance.findOne({ where: existingWhere });
    if (existing) {
      // Update existing record
      await existing.update({ status, notes });
    } else {
      // Create new record
      await Attendance.create({
        user_id: req.userId,
        subject_id,
        date,
        status,
        slot,
        notes
      });
    }

    // Update subject totals
    const totalClasses = await Attendance.count({
      where: { user_id: req.userId, subject_id }
    });
    const attendedClasses = await Attendance.count({
      where: { user_id: req.userId, subject_id, status: { [Op.in]: ['present', 'late'] } }
    });

    await subject.update({ total_classes: totalClasses, attended_classes: attendedClasses });

    // Check if attendance is below threshold and send alert
    const percentage = totalClasses > 0 ? (attendedClasses / totalClasses) * 100 : 100;
    if (percentage < subject.required_percentage && totalClasses >= 5) {
      const user = await User.findByPk(req.userId);
      emailService.sendAttendanceAlert(
        user.email, user.name, subject.name,
        percentage.toFixed(1), subject.required_percentage
      ).catch(err => console.error('[Attendance] Alert email failed:', err.message));
    }

    res.status(200).json({
      success: true,
      message: 'Attendance logged',
      data: {
        subject: subject.name,
        date,
        status,
        total_classes: totalClasses,
        attended_classes: attendedClasses,
        percentage: parseFloat(percentage.toFixed(2))
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/v1/attendance/log/bulk
 * Log attendance for multiple subjects at once (daily log)
 */
const bulkLogAttendance = async (req, res, next) => {
  try {
    const { error, value } = bulkLogSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        success: false,
        error: 'Validation Error',
        details: error.details.map(d => ({ field: d.path[0], message: d.message }))
      });
    }

    const { date, records } = value;
    const results = [];

    for (const record of records) {
      const subject = await Subject.findOne({
        where: { id: record.subject_id, user_id: req.userId }
      });
      if (!subject) continue;

      const [attendance, created] = await Attendance.findOrCreate({
        where: {
          user_id: req.userId,
          subject_id: record.subject_id,
          date,
          slot: record.slot || null
        },
        defaults: {
          user_id: req.userId,
          subject_id: record.subject_id,
          date,
          status: record.status,
          slot: record.slot || null
        }
      });

      if (!created) {
        await attendance.update({ status: record.status });
      }

      // Update subject totals
      const totalClasses = await Attendance.count({
        where: { user_id: req.userId, subject_id: record.subject_id }
      });
      const attendedClasses = await Attendance.count({
        where: {
          user_id: req.userId,
          subject_id: record.subject_id,
          status: { [Op.in]: ['present', 'late'] }
        }
      });
      await subject.update({ total_classes: totalClasses, attended_classes: attendedClasses });

      results.push({
        subject: subject.name,
        status: record.status,
        percentage: totalClasses > 0 ? parseFloat(((attendedClasses / totalClasses) * 100).toFixed(2)) : 0
      });
    }

    res.status(200).json({
      success: true,
      message: `Attendance logged for ${results.length} subjects`,
      data: { date, results }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/v1/attendance/prediction
 * Get AI attendance prediction (which classes can be safely skipped)
 */
const getPrediction = async (req, res, next) => {
  try {
    const subjects = await Subject.findAll({
      where: { user_id: req.userId }
    });

    if (subjects.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'No subjects found',
        message: 'Please add subjects first'
      });
    }

    // Get attendance history
    const attendance = await Attendance.findAll({
      where: { user_id: req.userId },
      order: [['date', 'DESC']],
      limit: 500
    });

    let prediction;
    try {
      prediction = await mlClient.predictAttendance(
        attendance.map(a => a.toJSON()),
        subjects.map(s => s.toJSON())
      );
    } catch (mlError) {
      // Fallback: simple calculation
      prediction = {
        subjects: subjects.map(s => {
          const percentage = s.total_classes > 0 ? (s.attended_classes / s.total_classes) * 100 : 100;
          const canSkip = percentage > s.required_percentage + 5;
          const classesToSkip = canSkip
            ? Math.floor(((percentage - s.required_percentage) / 100) * s.total_classes)
            : 0;

          return {
            subject: s.name,
            current_percentage: parseFloat(percentage.toFixed(2)),
            required_percentage: s.required_percentage,
            can_skip: canSkip,
            safe_skips_remaining: Math.max(0, classesToSkip),
            risk_level: percentage < s.required_percentage ? 'high' :
                        percentage < s.required_percentage + 5 ? 'medium' : 'low'
          };
        }),
        source: 'calculation'
      };
    }

    res.status(200).json({
      success: true,
      data: {
        predictions: prediction.subjects || prediction,
        generated_at: new Date().toISOString()
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/v1/attendance/marks
 * Get attendance marks summary
 */
const getMarks = async (req, res, next) => {
  try {
    const { semester } = req.query;
    const where = { user_id: req.userId };
    if (semester) where.semester = parseInt(semester);

    const subjects = await Subject.findAll({ where });

    const marks = subjects.map(s => {
      const percentage = s.total_classes > 0 ? (s.attended_classes / s.total_classes) * 100 : 0;
      // Internal marks based on attendance (typically 5 marks for attendance)
      const attendanceMarks = Math.min(5, (percentage / 100) * 5);

      return {
        subject: s.name,
        code: s.code,
        credits: s.credits,
        total_classes: s.total_classes,
        attended: s.attended_classes,
        percentage: parseFloat(percentage.toFixed(2)),
        attendance_marks: parseFloat(attendanceMarks.toFixed(2)),
        max_attendance_marks: 5,
        status: percentage >= s.required_percentage ? 'eligible' : 'shortage'
      };
    });

    res.status(200).json({
      success: true,
      data: { marks }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/v1/attendance/cgpa
 * Calculate estimated CGPA impact based on attendance
 */
const getCGPA = async (req, res, next) => {
  try {
    const schema = Joi.object({
      grades: Joi.array().items(Joi.object({
        subject_id: Joi.string().uuid().required(),
        grade_points: Joi.number().min(0).max(10).required()
      })).optional()
    });

    const subjects = await Subject.findAll({
      where: { user_id: req.userId }
    });

    if (subjects.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'No subjects found'
      });
    }

    // Calculate based on provided grades or estimate
    const grades = req.body.grades || [];
    let totalCredits = 0;
    let totalGradePoints = 0;

    const subjectResults = subjects.map(s => {
      const grade = grades.find(g => g.subject_id === s.id);
      const credits = s.credits || 3;
      const gradePoint = grade ? grade.grade_points : 7.0; // Default estimate

      totalCredits += credits;
      totalGradePoints += gradePoint * credits;

      const percentage = s.total_classes > 0 ? (s.attended_classes / s.total_classes) * 100 : 100;

      return {
        subject: s.name,
        credits,
        grade_points: gradePoint,
        attendance_percentage: parseFloat(percentage.toFixed(2)),
        eligible: percentage >= s.required_percentage
      };
    });

    const cgpa = totalCredits > 0 ? parseFloat((totalGradePoints / totalCredits).toFixed(2)) : 0;

    // Calculate subjects at risk (not eligible due to attendance)
    const atRisk = subjectResults.filter(s => !s.eligible);

    res.status(200).json({
      success: true,
      data: {
        cgpa,
        total_credits: totalCredits,
        subjects: subjectResults,
        at_risk: atRisk,
        message: atRisk.length > 0
          ? `⚠️ ${atRisk.length} subject(s) at risk due to low attendance`
          : '✅ All subjects have sufficient attendance'
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/v1/attendance/history
 * Get attendance history/calendar data
 */
const getHistory = async (req, res, next) => {
  try {
    const { subject_id, month, year } = req.query;
    const where = { user_id: req.userId };

    if (subject_id) where.subject_id = subject_id;

    if (month && year) {
      const startDate = new Date(parseInt(year), parseInt(month) - 1, 1);
      const endDate = new Date(parseInt(year), parseInt(month), 0);
      where.date = { [Op.between]: [startDate, endDate] };
    }

    const records = await Attendance.findAll({
      where,
      include: [{ model: Subject, as: 'subject', attributes: ['name', 'code', 'color'] }],
      order: [['date', 'DESC']]
    });

    res.status(200).json({
      success: true,
      data: { records }
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  uploadTimetableFile,
  getSubjects,
  addSubject,
  logAttendance,
  bulkLogAttendance,
  getPrediction,
  getMarks,
  getCGPA,
  getHistory
};
