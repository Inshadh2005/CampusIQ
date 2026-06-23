'use strict';

const Joi = require('joi');
const path = require('path');
const multer = require('multer');
const { v4: uuidv4 } = require('uuid');
const { User, Job, Application } = require('../models');
const mlClient = require('../services/mlClient');
const { Op } = require('sequelize');

// ===========================================
// Multer Configuration for Resume Upload
// ===========================================
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, '..', 'uploads', 'resumes'));
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    const filename = `resume_${req.userId}_${Date.now()}${ext}`;
    cb(null, filename);
  }
});

const fileFilter = (req, file, cb) => {
  const allowedTypes = [
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ];
  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Only PDF and Word documents are allowed'), false);
  }
};

const uploadResume = multer({
  storage,
  fileFilter,
  limits: { fileSize: 5 * 1024 * 1024 } // 5MB limit
}).single('resume');

// ===========================================
// Validation Schemas
// ===========================================
const applicationSchema = Joi.object({
  job_id: Joi.string().uuid().required(),
  status: Joi.string().valid('wishlist', 'applied', 'interview', 'offer', 'rejected', 'withdrawn').default('wishlist'),
  notes: Joi.string().max(2000).optional().allow('')
});

const updateApplicationSchema = Joi.object({
  status: Joi.string().valid('wishlist', 'applied', 'interview', 'offer', 'rejected', 'withdrawn').optional(),
  notes: Joi.string().max(2000).optional().allow(''),
  interview_date: Joi.date().iso().optional(),
  offer_deadline: Joi.date().iso().optional()
});

const jobSearchSchema = Joi.object({
  query: Joi.string().max(200).optional(),
  type: Joi.string().valid('full-time', 'part-time', 'internship', 'contract', 'remote', 'hybrid').optional(),
  location: Joi.string().max(100).optional(),
  experience_level: Joi.string().valid('entry', 'mid', 'senior', 'lead').optional(),
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(50).default(20)
});

// ===========================================
// Controller Methods
// ===========================================

/**
 * POST /api/v1/intern/resume/upload
 * Upload and parse resume
 */
const uploadAndParseResume = async (req, res, next) => {
  uploadResume(req, res, async (err) => {
    try {
      if (err) {
        if (err instanceof multer.MulterError) {
          return res.status(400).json({
            success: false,
            error: 'Upload Error',
            message: err.code === 'LIMIT_FILE_SIZE' ? 'File size must be less than 5MB' : err.message
          });
        }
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
          message: 'Please upload a PDF or Word document'
        });
      }

      const filePath = req.file.path;
      const resumeUrl = `/uploads/resumes/${req.file.filename}`;

      // Update user's resume URL
      await User.update(
        { resume_url: resumeUrl },
        { where: { id: req.userId } }
      );

      // Call ML service to parse resume (NER)
      let parsedData = null;
      try {
        parsedData = await mlClient.parseResume(filePath);
      } catch (mlError) {
        console.error('[Intern] ML resume parse failed:', mlError.message);
        // Continue without ML parsing - still save the file
      }

      // If ML returned extracted skills, update user profile
      if (parsedData && parsedData.skills) {
        await User.update(
          { skills: parsedData.skills },
          { where: { id: req.userId } }
        );
      }

      res.status(200).json({
        success: true,
        message: 'Resume uploaded and parsed successfully',
        data: {
          resume_url: resumeUrl,
          filename: req.file.originalname,
          size: req.file.size,
          parsed: parsedData || null
        }
      });
    } catch (error) {
      next(error);
    }
  });
};

/**
 * GET /api/v1/intern/jobs
 * Search and list available jobs/internships
 */
const getJobs = async (req, res, next) => {
  try {
    const { error, value } = jobSearchSchema.validate(req.query);
    if (error) {
      return res.status(400).json({
        success: false,
        error: 'Validation Error',
        details: error.details.map(d => ({ field: d.path[0], message: d.message }))
      });
    }

    const { query, type, location, experience_level, page, limit } = value;
    const offset = (page - 1) * limit;

    // Build where clause
    const where = { is_active: true };
    if (query) {
      where[Op.or] = [
        { title: { [Op.like]: `%${query}%` } },
        { company: { [Op.like]: `%${query}%` } },
        { description: { [Op.like]: `%${query}%` } }
      ];
    }
    if (type) where.type = type;
    if (location) where.location = { [Op.like]: `%${location}%` };
    if (experience_level) where.experience_level = experience_level;

    const { rows: jobs, count: total } = await Job.findAndCountAll({
      where,
      limit,
      offset,
      order: [['created_at', 'DESC']]
    });

    res.set('X-Total-Count', total);
    res.set('X-Page', page);
    res.set('X-Per-Page', limit);

    res.status(200).json({
      success: true,
      data: {
        jobs,
        pagination: {
          total,
          page,
          limit,
          totalPages: Math.ceil(total / limit)
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/v1/intern/jobs/:id
 * Get single job details
 */
const getJobById = async (req, res, next) => {
  try {
    const job = await Job.findByPk(req.params.id);

    if (!job) {
      return res.status(404).json({
        success: false,
        error: 'Job not found'
      });
    }

    res.status(200).json({
      success: true,
      data: { job }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/v1/intern/fit-score
 * Calculate AI fit score between student and a job
 */
const calculateFitScore = async (req, res, next) => {
  try {
    const { job_id } = req.body;

    if (!job_id) {
      return res.status(400).json({
        success: false,
        error: 'job_id is required'
      });
    }

    const [user, job] = await Promise.all([
      User.findByPk(req.userId),
      Job.findByPk(job_id)
    ]);

    if (!job) {
      return res.status(404).json({
        success: false,
        error: 'Job not found'
      });
    }

    // Build student profile for ML
    const studentProfile = {
      skills: user.skills || [],
      department: user.department,
      year: user.year,
      college: user.college
    };

    const jobRequirements = {
      title: job.title,
      requirements: job.requirements || [],
      skills_required: job.skills_required || [],
      experience_level: job.experience_level,
      description: job.description
    };

    // Call ML service
    let fitResult;
    try {
      fitResult = await mlClient.calculateFitScore(studentProfile, jobRequirements);
    } catch (mlError) {
      // Fallback: simple keyword matching
      const studentSkills = (user.skills || []).map(s => s.toLowerCase());
      const jobSkills = (job.skills_required || job.requirements || []).map(s => s.toLowerCase());
      const matchCount = studentSkills.filter(s => jobSkills.some(js => js.includes(s) || s.includes(js))).length;
      const score = jobSkills.length > 0 ? Math.round((matchCount / jobSkills.length) * 100) : 50;

      fitResult = {
        score: Math.min(score, 100),
        matching_skills: studentSkills.filter(s => jobSkills.some(js => js.includes(s))),
        missing_skills: jobSkills.filter(js => !studentSkills.some(s => js.includes(s) || s.includes(js))),
        fallback: true
      };
    }

    res.status(200).json({
      success: true,
      data: {
        job_id: job.id,
        job_title: job.title,
        company: job.company,
        fit_score: fitResult.score,
        matching_skills: fitResult.matching_skills || [],
        missing_skills: fitResult.missing_skills || [],
        recommendations: fitResult.recommendations || []
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/v1/intern/skill-gaps
 * Identify skill gaps for a specific job
 */
const getSkillGaps = async (req, res, next) => {
  try {
    const { job_id } = req.body;

    if (!job_id) {
      return res.status(400).json({ success: false, error: 'job_id is required' });
    }

    const [user, job] = await Promise.all([
      User.findByPk(req.userId),
      Job.findByPk(job_id)
    ]);

    if (!job) {
      return res.status(404).json({ success: false, error: 'Job not found' });
    }

    let gapsResult;
    try {
      gapsResult = await mlClient.identifySkillGaps(user.skills || [], job.requirements || []);
    } catch (mlError) {
      // Fallback
      const studentSkills = (user.skills || []).map(s => s.toLowerCase());
      const jobReqs = (job.skills_required || job.requirements || []).map(s => s.toLowerCase());
      const gaps = jobReqs.filter(r => !studentSkills.some(s => r.includes(s) || s.includes(r)));

      gapsResult = {
        gaps: gaps,
        recommendations: gaps.map(g => ({
          skill: g,
          priority: 'high',
          resources: [`Search for "${g}" courses on Coursera or Udemy`]
        }))
      };
    }

    res.status(200).json({
      success: true,
      data: {
        job_id: job.id,
        job_title: job.title,
        skill_gaps: gapsResult.gaps || [],
        recommendations: gapsResult.recommendations || [],
        learning_path: gapsResult.learning_path || null
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/v1/intern/email-draft
 * Generate a professional email draft for application/follow-up
 */
const generateEmailDraft = async (req, res, next) => {
  try {
    const schema = Joi.object({
      job_id: Joi.string().uuid().required(),
      purpose: Joi.string().valid('application', 'follow_up', 'thank_you', 'inquiry').required()
    });

    const { error, value } = schema.validate(req.body);
    if (error) {
      return res.status(400).json({
        success: false,
        error: 'Validation Error',
        details: error.details.map(d => ({ field: d.path[0], message: d.message }))
      });
    }

    const { job_id, purpose } = value;

    const [user, job] = await Promise.all([
      User.findByPk(req.userId),
      Job.findByPk(job_id)
    ]);

    if (!job) {
      return res.status(404).json({ success: false, error: 'Job not found' });
    }

    let emailResult;
    try {
      emailResult = await mlClient.generateEmailDraft(
        { name: user.name, skills: user.skills, college: user.college, department: user.department },
        { title: job.title, company: job.company, description: job.description },
        purpose
      );
    } catch (mlError) {
      // Fallback: template-based email
      const templates = {
        application: `Subject: Application for ${job.title} at ${job.company}\n\nDear Hiring Manager,\n\nI am writing to express my interest in the ${job.title} position at ${job.company}. As a ${user.department || 'student'} at ${user.college || 'my university'}, I believe my skills in ${(user.skills || []).slice(0, 3).join(', ')} make me a strong candidate.\n\nI would welcome the opportunity to discuss how my background aligns with your needs.\n\nBest regards,\n${user.name}`,
        follow_up: `Subject: Following up on ${job.title} application\n\nDear Hiring Manager,\n\nI wanted to follow up on my application for the ${job.title} position at ${job.company}. I remain very interested in this opportunity and would love to discuss my qualifications further.\n\nThank you for your time.\n\nBest regards,\n${user.name}`,
        thank_you: `Subject: Thank you - ${job.title} Interview\n\nDear Hiring Manager,\n\nThank you for taking the time to discuss the ${job.title} role at ${job.company}. I enjoyed learning more about the position and your team.\n\nI am excited about the opportunity and look forward to hearing from you.\n\nBest regards,\n${user.name}`,
        inquiry: `Subject: Inquiry about ${job.title} at ${job.company}\n\nDear Hiring Manager,\n\nI am a ${user.department || 'student'} at ${user.college || 'my university'} and I'm interested in learning more about the ${job.title} position at ${job.company}.\n\nCould you provide more details about the role and application process?\n\nThank you,\n${user.name}`
      };

      emailResult = { email_draft: templates[purpose] || templates.application };
    }

    res.status(200).json({
      success: true,
      data: {
        purpose,
        job_title: job.title,
        company: job.company,
        email_draft: emailResult.email_draft,
        suggestions: emailResult.suggestions || []
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/v1/intern/applications
 * Get user's applications with optional filtering
 */
const getApplications = async (req, res, next) => {
  try {
    const { status, page = 1, limit = 20 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);

    const where = { user_id: req.userId };
    if (status) where.status = status;

    const { rows: applications, count: total } = await Application.findAndCountAll({
      where,
      include: [{ model: Job, as: 'job' }],
      limit: parseInt(limit),
      offset,
      order: [['updated_at', 'DESC']]
    });

    res.status(200).json({
      success: true,
      data: {
        applications,
        pagination: {
          total,
          page: parseInt(page),
          limit: parseInt(limit),
          totalPages: Math.ceil(total / parseInt(limit))
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/v1/intern/applications
 * Create a new application (add to tracker)
 */
const createApplication = async (req, res, next) => {
  try {
    const { error, value } = applicationSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        success: false,
        error: 'Validation Error',
        details: error.details.map(d => ({ field: d.path[0], message: d.message }))
      });
    }

    const { job_id, status, notes } = value;

    // Check job exists
    const job = await Job.findByPk(job_id);
    if (!job) {
      return res.status(404).json({ success: false, error: 'Job not found' });
    }

    // Check if already applied
    const existing = await Application.findOne({
      where: { user_id: req.userId, job_id }
    });
    if (existing) {
      return res.status(409).json({
        success: false,
        error: 'Application already exists',
        message: 'You have already added this job to your tracker'
      });
    }

    const application = await Application.create({
      user_id: req.userId,
      job_id,
      status,
      notes,
      applied_at: status === 'applied' ? new Date() : null
    });

    const fullApplication = await Application.findByPk(application.id, {
      include: [{ model: Job, as: 'job' }]
    });

    res.status(201).json({
      success: true,
      message: 'Application added to tracker',
      data: { application: fullApplication }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PUT /api/v1/intern/applications/:id
 * Update application status/details
 */
const updateApplication = async (req, res, next) => {
  try {
    const { error, value } = updateApplicationSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        success: false,
        error: 'Validation Error',
        details: error.details.map(d => ({ field: d.path[0], message: d.message }))
      });
    }

    const application = await Application.findOne({
      where: { id: req.params.id, user_id: req.userId }
    });

    if (!application) {
      return res.status(404).json({
        success: false,
        error: 'Application not found'
      });
    }

    // If status changing to 'applied', set applied_at
    if (value.status === 'applied' && application.status !== 'applied') {
      value.applied_at = new Date();
    }

    await application.update(value);

    const updated = await Application.findByPk(application.id, {
      include: [{ model: Job, as: 'job' }]
    });

    res.status(200).json({
      success: true,
      message: 'Application updated',
      data: { application: updated }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * DELETE /api/v1/intern/applications/:id
 * Remove application from tracker
 */
const deleteApplication = async (req, res, next) => {
  try {
    const application = await Application.findOne({
      where: { id: req.params.id, user_id: req.userId }
    });

    if (!application) {
      return res.status(404).json({
        success: false,
        error: 'Application not found'
      });
    }

    await application.destroy();

    res.status(200).json({
      success: true,
      message: 'Application removed from tracker'
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/v1/intern/recommendations
 * Get AI-powered job recommendations
 */
const getRecommendations = async (req, res, next) => {
  try {
    const user = await User.findByPk(req.userId);
    const limit = parseInt(req.query.limit) || 10;

    let recommendations;
    try {
      recommendations = await mlClient.getJobRecommendations(
        { skills: user.skills, department: user.department, year: user.year },
        limit
      );
    } catch (mlError) {
      // Fallback: return latest jobs matching user skills
      const userSkills = user.skills || [];
      const where = { is_active: true };

      if (userSkills.length > 0) {
        where[Op.or] = userSkills.map(skill => ({
          [Op.or]: [
            { title: { [Op.like]: `%${skill}%` } },
            { description: { [Op.like]: `%${skill}%` } }
          ]
        }));
      }

      const jobs = await Job.findAll({
        where,
        limit,
        order: [['created_at', 'DESC']]
      });

      recommendations = { jobs: jobs, source: 'keyword_match' };
    }

    res.status(200).json({
      success: true,
      data: {
        recommendations: recommendations.jobs || [],
        method: recommendations.source || 'ai_matching'
      }
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  uploadAndParseResume,
  getJobs,
  getJobById,
  calculateFitScore,
  getSkillGaps,
  generateEmailDraft,
  getApplications,
  createApplication,
  updateApplication,
  deleteApplication,
  getRecommendations
};
