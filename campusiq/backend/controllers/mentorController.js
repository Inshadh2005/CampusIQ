'use strict';

const Joi = require('joi');
const { User, Mentor, MentorSession } = require('../models');
const mlClient = require('../services/mlClient');
const emailService = require('../services/emailService');
const { Op } = require('sequelize');

// ===========================================
// Validation Schemas
// ===========================================
const registerMentorSchema = Joi.object({
  expertise: Joi.array().items(Joi.string().max(100)).min(1).required(),
  bio: Joi.string().max(2000).optional().allow(''),
  company: Joi.string().max(200).optional().allow(''),
  designation: Joi.string().max(200).optional().allow(''),
  years_experience: Joi.number().integer().min(0).max(50).optional(),
  linkedin_url: Joi.string().uri().optional().allow(''),
  availability: Joi.array().items(Joi.object({
    day: Joi.string().valid('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday').required(),
    start_time: Joi.string().pattern(/^\d{2}:\d{2}$/).required(),
    end_time: Joi.string().pattern(/^\d{2}:\d{2}$/).required()
  })).optional(),
  hourly_rate: Joi.number().min(0).optional(),
  max_mentees: Joi.number().integer().min(1).max(20).default(5),
  topics: Joi.array().items(Joi.string().max(100)).optional()
});

const bookSessionSchema = Joi.object({
  mentor_id: Joi.string().uuid().required(),
  scheduled_at: Joi.date().iso().min('now').required(),
  duration_minutes: Joi.number().integer().min(15).max(120).default(30),
  topic: Joi.string().max(300).optional().allow(''),
  description: Joi.string().max(2000).optional().allow('')
});

const reviewSessionSchema = Joi.object({
  rating: Joi.number().integer().min(1).max(5).required(),
  review: Joi.string().max(1000).optional().allow('')
});

const matchPreferencesSchema = Joi.object({
  skills_needed: Joi.array().items(Joi.string()).min(1).required(),
  preferred_experience: Joi.string().valid('any', '1-3', '3-5', '5-10', '10+').default('any'),
  preferred_day: Joi.string().valid('Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday').optional(),
  max_rate: Joi.number().min(0).optional(),
  limit: Joi.number().integer().min(1).max(20).default(5)
});

const qaSchema = Joi.object({
  question: Joi.string().min(10).max(2000).required(),
  context: Joi.string().max(5000).optional().allow('')
});

// ===========================================
// Controller Methods
// ===========================================

/**
 * POST /api/v1/mentor/register
 * Register as a mentor
 */
const registerMentor = async (req, res, next) => {
  try {
    const { error, value } = registerMentorSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        success: false,
        error: 'Validation Error',
        details: error.details.map(d => ({ field: d.path[0], message: d.message }))
      });
    }

    // Check if already registered as mentor
    const existing = await Mentor.findOne({ where: { user_id: req.userId } });
    if (existing) {
      return res.status(409).json({
        success: false,
        error: 'Already registered',
        message: 'You are already registered as a mentor'
      });
    }

    // Update user role
    await User.update({ role: 'mentor' }, { where: { id: req.userId } });

    // Create mentor profile
    const mentor = await Mentor.create({
      user_id: req.userId,
      expertise: value.expertise,
      bio: value.bio,
      company: value.company,
      designation: value.designation,
      years_experience: value.years_experience,
      linkedin_url: value.linkedin_url,
      availability: value.availability,
      hourly_rate: value.hourly_rate || 0,
      max_mentees: value.max_mentees,
      topics: value.topics || value.expertise
    });

    res.status(201).json({
      success: true,
      message: 'Successfully registered as a mentor',
      data: { mentor }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/v1/mentor/profile
 * Get own mentor profile
 */
const getMentorProfile = async (req, res, next) => {
  try {
    const mentor = await Mentor.findOne({
      where: { user_id: req.userId },
      include: [{ model: User, as: 'user', attributes: ['name', 'email', 'college', 'department', 'avatar_url'] }]
    });

    if (!mentor) {
      return res.status(404).json({
        success: false,
        error: 'Mentor profile not found',
        message: 'You are not registered as a mentor'
      });
    }

    res.status(200).json({
      success: true,
      data: { mentor }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PUT /api/v1/mentor/profile
 * Update mentor profile
 */
const updateMentorProfile = async (req, res, next) => {
  try {
    const mentor = await Mentor.findOne({ where: { user_id: req.userId } });
    if (!mentor) {
      return res.status(404).json({ success: false, error: 'Mentor profile not found' });
    }

    const allowedFields = ['expertise', 'bio', 'company', 'designation', 'years_experience',
      'linkedin_url', 'availability', 'hourly_rate', 'max_mentees', 'topics', 'is_active'];

    const updates = {};
    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        updates[field] = req.body[field];
      }
    }

    await mentor.update(updates);

    res.status(200).json({
      success: true,
      message: 'Mentor profile updated',
      data: { mentor }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/v1/mentor/match
 * AI-powered mentor matching based on student needs
 */
const matchMentors = async (req, res, next) => {
  try {
    const { error, value } = matchPreferencesSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        success: false,
        error: 'Validation Error',
        details: error.details.map(d => ({ field: d.path[0], message: d.message }))
      });
    }

    const { skills_needed, preferred_experience, preferred_day, max_rate, limit } = value;

    // Get available mentors
    const mentorWhere = { is_active: true };
    if (max_rate !== undefined) {
      mentorWhere.hourly_rate = { [Op.lte]: max_rate };
    }

    const mentors = await Mentor.findAll({
      where: mentorWhere,
      include: [{ model: User, as: 'user', attributes: ['name', 'college', 'department', 'avatar_url'] }]
    });

    if (mentors.length === 0) {
      return res.status(200).json({
        success: true,
        data: { matches: [], message: 'No mentors available matching your criteria' }
      });
    }

    // Get student profile
    const student = await User.findByPk(req.userId);
    const studentProfile = {
      skills: student.skills || [],
      department: student.department,
      year: student.year,
      skills_needed
    };

    let matchResults;
    try {
      matchResults = await mlClient.matchMentor(
        studentProfile,
        mentors.map(m => ({
          id: m.id,
          expertise: m.expertise,
          topics: m.topics,
          rating: m.rating,
          years_experience: m.years_experience,
          availability: m.availability
        })),
        { preferred_experience, preferred_day }
      );
    } catch (mlError) {
      // Fallback: keyword matching
      matchResults = {
        matches: mentors.map(m => {
          const expertiseSet = (m.expertise || []).map(e => e.toLowerCase());
          const topicsSet = (m.topics || []).map(t => t.toLowerCase());
          const allMentorSkills = [...expertiseSet, ...topicsSet];

          const matchScore = skills_needed.reduce((score, skill) => {
            const skillLower = skill.toLowerCase();
            if (allMentorSkills.some(ms => ms.includes(skillLower) || skillLower.includes(ms))) {
              return score + 1;
            }
            return score;
          }, 0);

          const compatibility = skills_needed.length > 0
            ? Math.round((matchScore / skills_needed.length) * 100)
            : 50;

          return {
            mentor_id: m.id,
            compatibility_score: compatibility,
            matching_skills: skills_needed.filter(s =>
              allMentorSkills.some(ms => ms.includes(s.toLowerCase()) || s.toLowerCase().includes(ms))
            )
          };
        }).sort((a, b) => b.compatibility_score - a.compatibility_score).slice(0, limit)
      };
    }

    // Enrich results with mentor details
    const enrichedMatches = (matchResults.matches || []).map(match => {
      const mentor = mentors.find(m => m.id === match.mentor_id);
      return {
        ...match,
        mentor: mentor ? {
          id: mentor.id,
          name: mentor.user ? mentor.user.name : 'Unknown',
          expertise: mentor.expertise,
          company: mentor.company,
          designation: mentor.designation,
          rating: mentor.rating,
          total_sessions: mentor.total_sessions,
          hourly_rate: mentor.hourly_rate,
          availability: mentor.availability,
          avatar_url: mentor.user ? mentor.user.avatar_url : null
        } : null
      };
    });

    res.status(200).json({
      success: true,
      data: {
        matches: enrichedMatches,
        total_mentors_searched: mentors.length
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/v1/mentor/list
 * Browse all available mentors
 */
const listMentors = async (req, res, next) => {
  try {
    const { expertise, company, page = 1, limit = 20 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);

    const where = { is_active: true };

    const mentors = await Mentor.findAndCountAll({
      where,
      include: [{ model: User, as: 'user', attributes: ['name', 'college', 'department', 'avatar_url'] }],
      limit: parseInt(limit),
      offset,
      order: [['rating', 'DESC'], ['total_sessions', 'DESC']]
    });

    // Filter by expertise if provided (JSON field search)
    let filteredMentors = mentors.rows;
    if (expertise) {
      filteredMentors = mentors.rows.filter(m =>
        (m.expertise || []).some(e => e.toLowerCase().includes(expertise.toLowerCase()))
      );
    }

    res.status(200).json({
      success: true,
      data: {
        mentors: filteredMentors,
        pagination: {
          total: mentors.count,
          page: parseInt(page),
          limit: parseInt(limit),
          totalPages: Math.ceil(mentors.count / parseInt(limit))
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/v1/mentor/sessions/book
 * Book a mentor session
 */
const bookSession = async (req, res, next) => {
  try {
    const { error, value } = bookSessionSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        success: false,
        error: 'Validation Error',
        details: error.details.map(d => ({ field: d.path[0], message: d.message }))
      });
    }

    const { mentor_id, scheduled_at, duration_minutes, topic, description } = value;

    // Get mentor
    const mentor = await Mentor.findByPk(mentor_id, {
      include: [{ model: User, as: 'user', attributes: ['name', 'email'] }]
    });

    if (!mentor) {
      return res.status(404).json({ success: false, error: 'Mentor not found' });
    }

    if (!mentor.is_active) {
      return res.status(400).json({
        success: false,
        error: 'Mentor unavailable',
        message: 'This mentor is currently not accepting sessions'
      });
    }

    // Check if mentor is at capacity
    if (mentor.current_mentees >= mentor.max_mentees) {
      return res.status(400).json({
        success: false,
        error: 'Mentor at capacity',
        message: 'This mentor has reached their maximum number of mentees'
      });
    }

    // Check for scheduling conflicts
    const conflictStart = new Date(scheduled_at);
    const conflictEnd = new Date(conflictStart.getTime() + duration_minutes * 60000);

    const conflict = await MentorSession.findOne({
      where: {
        mentor_id,
        status: { [Op.in]: ['pending', 'confirmed'] },
        scheduled_at: { [Op.between]: [conflictStart, conflictEnd] }
      }
    });

    if (conflict) {
      return res.status(409).json({
        success: false,
        error: 'Time slot conflict',
        message: 'The mentor already has a session scheduled at this time'
      });
    }

    // Create session
    const session = await MentorSession.create({
      mentor_id,
      mentee_id: req.userId,
      scheduled_at,
      duration_minutes,
      topic,
      description,
      status: 'pending'
    });

    // Update mentor session count
    await mentor.update({ current_mentees: mentor.current_mentees + 1 });

    // Send confirmation emails
    const student = await User.findByPk(req.userId);
    emailService.sendSessionConfirmation(
      student.email, student.name,
      mentor.user.name, scheduled_at, topic
    ).catch(err => console.error('[Mentor] Student confirmation email failed:', err.message));

    emailService.sendSessionConfirmation(
      mentor.user.email, mentor.user.name,
      student.name, scheduled_at, topic
    ).catch(err => console.error('[Mentor] Mentor confirmation email failed:', err.message));

    res.status(201).json({
      success: true,
      message: 'Session booked successfully',
      data: { session }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/v1/mentor/sessions
 * Get user's mentor sessions (as mentee or mentor)
 */
const getSessions = async (req, res, next) => {
  try {
    const { role = 'mentee', status, page = 1, limit = 20 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);

    let where = {};
    if (role === 'mentee') {
      where.mentee_id = req.userId;
    } else {
      const mentor = await Mentor.findOne({ where: { user_id: req.userId } });
      if (!mentor) {
        return res.status(404).json({ success: false, error: 'Not registered as mentor' });
      }
      where.mentor_id = mentor.id;
    }

    if (status) where.status = status;

    const { rows: sessions, count: total } = await MentorSession.findAndCountAll({
      where,
      include: [
        {
          model: Mentor, as: 'mentor',
          include: [{ model: User, as: 'user', attributes: ['name', 'email', 'avatar_url'] }]
        },
        { model: User, as: 'mentee', attributes: ['name', 'email', 'avatar_url', 'college', 'department'] }
      ],
      limit: parseInt(limit),
      offset,
      order: [['scheduled_at', 'DESC']]
    });

    res.status(200).json({
      success: true,
      data: {
        sessions,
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
 * POST /api/v1/mentor/sessions/:id/review
 * Review a completed session
 */
const reviewSession = async (req, res, next) => {
  try {
    const { error, value } = reviewSessionSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        success: false,
        error: 'Validation Error',
        details: error.details.map(d => ({ field: d.path[0], message: d.message }))
      });
    }

    const session = await MentorSession.findOne({
      where: { id: req.params.id, mentee_id: req.userId, status: 'completed' }
    });

    if (!session) {
      return res.status(404).json({
        success: false,
        error: 'Session not found or not yet completed'
      });
    }

    if (session.rating) {
      return res.status(400).json({
        success: false,
        error: 'Already reviewed',
        message: 'You have already reviewed this session'
      });
    }

    const { rating, review } = value;
    await session.update({ rating, review });

    // Update mentor's average rating
    const mentor = await Mentor.findByPk(session.mentor_id);
    const newTotalReviews = mentor.total_reviews + 1;
    const newRating = ((mentor.rating * mentor.total_reviews) + rating) / newTotalReviews;

    await mentor.update({
      rating: parseFloat(newRating.toFixed(2)),
      total_reviews: newTotalReviews,
      total_sessions: mentor.total_sessions + 1
    });

    res.status(200).json({
      success: true,
      message: 'Review submitted',
      data: { session }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/v1/mentor/qa
 * AI-powered Q&A for career/academic guidance
 */
const askQuestion = async (req, res, next) => {
  try {
    const { error, value } = qaSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        success: false,
        error: 'Validation Error',
        details: error.details.map(d => ({ field: d.path[0], message: d.message }))
      });
    }

    const { question, context } = value;

    let answer;
    try {
      answer = await mlClient.mentorQA(question, context || '');
    } catch (mlError) {
      return res.status(503).json({
        success: false,
        error: 'AI service unavailable',
        message: 'The Q&A service is currently unavailable. Please try again later.'
      });
    }

    res.status(200).json({
      success: true,
      data: {
        question,
        answer: answer.answer || answer.response,
        sources: answer.sources || [],
        confidence: answer.confidence || null
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/v1/mentor/leaderboard
 * Get mentor leaderboard by rating and sessions
 */
const getLeaderboard = async (req, res, next) => {
  try {
    const { limit = 20 } = req.query;

    const mentors = await Mentor.findAll({
      where: { is_active: true, total_sessions: { [Op.gt]: 0 } },
      include: [{ model: User, as: 'user', attributes: ['name', 'college', 'avatar_url'] }],
      order: [['rating', 'DESC'], ['total_sessions', 'DESC']],
      limit: parseInt(limit)
    });

    const leaderboard = mentors.map((m, index) => ({
      rank: index + 1,
      mentor_id: m.id,
      name: m.user ? m.user.name : 'Unknown',
      avatar_url: m.user ? m.user.avatar_url : null,
      college: m.user ? m.user.college : null,
      expertise: m.expertise,
      company: m.company,
      rating: m.rating,
      total_sessions: m.total_sessions,
      total_reviews: m.total_reviews
    }));

    res.status(200).json({
      success: true,
      data: { leaderboard }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PATCH /api/v1/mentor/sessions/:id/cancel
 * Cancel a session
 */
const cancelSession = async (req, res, next) => {
  try {
    const { reason } = req.body;

    const session = await MentorSession.findByPk(req.params.id);
    if (!session) {
      return res.status(404).json({ success: false, error: 'Session not found' });
    }

    // Determine who is cancelling
    const isMentee = session.mentee_id === req.userId;
    const mentor = await Mentor.findByPk(session.mentor_id);
    const isMentor = mentor && mentor.user_id === req.userId;

    if (!isMentee && !isMentor) {
      return res.status(403).json({
        success: false,
        error: 'Not authorized to cancel this session'
      });
    }

    if (['completed', 'cancelled'].includes(session.status)) {
      return res.status(400).json({
        success: false,
        error: 'Cannot cancel this session',
        message: `Session is already ${session.status}`
      });
    }

    await session.update({
      status: 'cancelled',
      cancelled_by: isMentee ? 'mentee' : 'mentor',
      cancel_reason: reason || null
    });

    // Decrease mentor's current mentees
    if (mentor) {
      await mentor.update({
        current_mentees: Math.max(0, mentor.current_mentees - 1)
      });
    }

    res.status(200).json({
      success: true,
      message: 'Session cancelled',
      data: { session }
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  registerMentor,
  getMentorProfile,
  updateMentorProfile,
  matchMentors,
  listMentors,
  bookSession,
  getSessions,
  reviewSession,
  askQuestion,
  getLeaderboard,
  cancelSession
};
