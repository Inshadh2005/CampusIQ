'use strict';

const Joi = require('joi');
const path = require('path');
const multer = require('multer');
const { v4: uuidv4 } = require('uuid');
const { sequelize, Question, QuizSession, Flashcard } = require('../models');
const mlClient = require('../services/mlClient');
const { Op } = require('sequelize');

// ===========================================
// Multer Configuration for PDF Upload
// ===========================================
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, path.join(__dirname, '..', 'uploads', 'documents'));
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    const filename = `doc_${req.userId}_${Date.now()}${ext}`;
    cb(null, filename);
  }
});

const fileFilter = (req, file, cb) => {
  const allowedTypes = ['application/pdf'];
  if (allowedTypes.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new Error('Only PDF files are allowed'), false);
  }
};

const uploadPDF = multer({
  storage,
  fileFilter,
  limits: { fileSize: 10 * 1024 * 1024 } // 10MB
}).single('document');

// ===========================================
// Validation Schemas
// ===========================================
const generateQuestionsSchema = Joi.object({
  subject: Joi.string().max(200).optional(),
  topic: Joi.string().max(200).optional(),
  num_questions: Joi.number().integer().min(1).max(50).default(10),
  difficulty: Joi.string().valid('easy', 'medium', 'hard', 'mixed').default('mixed'),
  question_types: Joi.array().items(
    Joi.string().valid('mcq', 'true_false', 'short_answer', 'fill_blank')
  ).default(['mcq'])
});

const startQuizSchema = Joi.object({
  subject: Joi.string().max(200).optional(),
  topic: Joi.string().max(200).optional(),
  num_questions: Joi.number().integer().min(5).max(50).default(10),
  difficulty: Joi.string().valid('easy', 'medium', 'hard', 'mixed').default('mixed')
});

const answerQuestionSchema = Joi.object({
  question_id: Joi.string().uuid().required(),
  user_answer: Joi.string().required(),
  time_taken: Joi.number().integer().min(0).optional()
});

const flashcardReviewSchema = Joi.object({
  quality: Joi.number().integer().min(0).max(5).required()
    .description('0=complete blackout, 1=incorrect, 2=incorrect but remembered, 3=correct with difficulty, 4=correct, 5=perfect')
});

// ===========================================
// SM-2 Algorithm Implementation
// ===========================================
function sm2Algorithm(card, quality) {
  let { ease_factor, interval, repetitions } = card;

  if (quality >= 3) {
    // Correct response
    if (repetitions === 0) {
      interval = 1;
    } else if (repetitions === 1) {
      interval = 6;
    } else {
      interval = Math.round(interval * ease_factor);
    }
    repetitions += 1;
  } else {
    // Incorrect response - reset
    repetitions = 0;
    interval = 1;
  }

  // Update ease factor
  ease_factor = ease_factor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02));
  if (ease_factor < 1.3) ease_factor = 1.3;

  // Calculate next review date
  const next_review = new Date();
  next_review.setDate(next_review.getDate() + interval);

  return {
    ease_factor: parseFloat(ease_factor.toFixed(2)),
    interval,
    repetitions,
    next_review
  };
}

// ===========================================
// Controller Methods
// ===========================================

/**
 * POST /api/v1/study/upload
 * Upload PDF and generate questions from it
 */
const uploadDocument = async (req, res, next) => {
  uploadPDF(req, res, async (err) => {
    try {
      if (err) {
        if (err instanceof multer.MulterError) {
          return res.status(400).json({
            success: false,
            error: 'Upload Error',
            message: err.code === 'LIMIT_FILE_SIZE' ? 'File size must be less than 10MB' : err.message
          });
        }
        return res.status(400).json({ success: false, error: 'Upload Error', message: err.message });
      }

      if (!req.file) {
        return res.status(400).json({
          success: false,
          error: 'No file uploaded',
          message: 'Please upload a PDF document'
        });
      }

      const filePath = req.file.path;
      const subject = req.body.subject || null;
      const topic = req.body.topic || null;

      // Call ML service to extract text and generate questions
      let generatedQuestions = [];
      try {
        const result = await mlClient.generateQuestionsFromPDF(filePath, {
          numQuestions: parseInt(req.body.num_questions) || 10,
          difficulty: req.body.difficulty || 'mixed',
          questionTypes: req.body.question_types || ['mcq', 'true_false'],
          topic
        });
        generatedQuestions = result.questions || [];
      } catch (mlError) {
        console.error('[Study] ML question generation failed:', mlError.message);
        return res.status(200).json({
          success: true,
          message: 'Document uploaded but question generation is unavailable. Try again later.',
          data: {
            filename: req.file.originalname,
            questions_generated: 0,
            ml_status: 'unavailable'
          }
        });
      }

      // Save generated questions to database
      const savedQuestions = await Promise.all(
        generatedQuestions.map(q => Question.create({
          user_id: req.userId,
          subject,
          topic: q.topic || topic,
          source_document: req.file.originalname,
          question_text: q.question_text || q.question,
          question_type: q.question_type || 'mcq',
          options: q.options || [],
          correct_answer: q.correct_answer || q.answer,
          explanation: q.explanation || null,
          difficulty: q.difficulty || 'medium',
          bloom_level: q.bloom_level || 'understand'
        }))
      );

      res.status(201).json({
        success: true,
        message: `Document processed. ${savedQuestions.length} questions generated.`,
        data: {
          filename: req.file.originalname,
          questions_generated: savedQuestions.length,
          questions: savedQuestions
        }
      });
    } catch (error) {
      next(error);
    }
  });
};

/**
 * GET /api/v1/study/questions
 * Get generated questions with filtering
 */
const getQuestions = async (req, res, next) => {
  try {
    const { subject, topic, difficulty, type, page = 1, limit = 20 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);

    const where = { user_id: req.userId };
    if (subject) where.subject = subject;
    if (topic) where.topic = { [Op.like]: `%${topic}%` };
    if (difficulty) where.difficulty = difficulty;
    if (type) where.question_type = type;

    const { rows: questions, count: total } = await Question.findAndCountAll({
      where,
      limit: parseInt(limit),
      offset,
      order: [['created_at', 'DESC']]
    });

    res.status(200).json({
      success: true,
      data: {
        questions,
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
 * POST /api/v1/study/quiz/start
 * Start a new quiz session
 */
const startQuiz = async (req, res, next) => {
  try {
    const { error, value } = startQuizSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        success: false,
        error: 'Validation Error',
        details: error.details.map(d => ({ field: d.path[0], message: d.message }))
      });
    }

    const { subject, topic, num_questions, difficulty } = value;

    // Build query for available questions
    const where = { user_id: req.userId };
    if (subject) where.subject = subject;
    if (topic) where.topic = { [Op.like]: `%${topic}%` };
    if (difficulty && difficulty !== 'mixed') where.difficulty = difficulty;

    // Get random questions
    const questions = await Question.findAll({
      where,
      order: [sequelize.fn('RAND')],
      limit: num_questions
    });

    if (questions.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'No questions available',
        message: 'Upload a document first to generate questions for this subject/topic'
      });
    }

    // Create quiz session
    const session = await QuizSession.create({
      user_id: req.userId,
      subject,
      topic,
      total_questions: questions.length,
      difficulty,
      status: 'in_progress',
      started_at: new Date()
    });

    // Return questions without correct answers
    const sanitizedQuestions = questions.map(q => ({
      id: q.id,
      question_text: q.question_text,
      question_type: q.question_type,
      options: q.options,
      difficulty: q.difficulty
    }));

    res.status(201).json({
      success: true,
      message: 'Quiz started',
      data: {
        session_id: session.id,
        total_questions: questions.length,
        difficulty,
        questions: sanitizedQuestions
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/v1/study/quiz/:sessionId/answer
 * Submit an answer for a quiz question
 */
const answerQuestion = async (req, res, next) => {
  try {
    const { error, value } = answerQuestionSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        success: false,
        error: 'Validation Error',
        details: error.details.map(d => ({ field: d.path[0], message: d.message }))
      });
    }

    const { sessionId } = req.params;
    const { question_id, user_answer, time_taken } = value;

    // Validate session
    const session = await QuizSession.findOne({
      where: { id: sessionId, user_id: req.userId, status: 'in_progress' }
    });

    if (!session) {
      return res.status(404).json({
        success: false,
        error: 'Quiz session not found or already completed'
      });
    }

    // Get question and check answer
    const question = await Question.findByPk(question_id);
    if (!question) {
      return res.status(404).json({ success: false, error: 'Question not found' });
    }

    const isCorrect = user_answer.toLowerCase().trim() === question.correct_answer.toLowerCase().trim();

    // Update question stats
    await question.update({
      times_asked: question.times_asked + 1,
      times_correct: isCorrect ? question.times_correct + 1 : question.times_correct
    });

    // Update session answers
    const answers = session.answers || [];
    answers.push({
      question_id,
      user_answer,
      is_correct: isCorrect,
      time_taken: time_taken || 0
    });

    const updateData = {
      answers,
      correct_answers: session.correct_answers + (isCorrect ? 1 : 0),
      wrong_answers: session.wrong_answers + (isCorrect ? 0 : 1)
    };

    // Check if quiz is complete
    if (answers.length >= session.total_questions) {
      updateData.status = 'completed';
      updateData.completed_at = new Date();
      updateData.score = parseFloat(((updateData.correct_answers / session.total_questions) * 100).toFixed(2));
      updateData.time_taken_seconds = time_taken
        ? answers.reduce((sum, a) => sum + (a.time_taken || 0), 0)
        : Math.round((new Date() - new Date(session.started_at)) / 1000);
    }

    await session.update(updateData);

    res.status(200).json({
      success: true,
      data: {
        is_correct: isCorrect,
        correct_answer: question.correct_answer,
        explanation: question.explanation,
        progress: {
          answered: answers.length,
          total: session.total_questions,
          correct: updateData.correct_answers,
          wrong: updateData.wrong_answers
        },
        quiz_completed: updateData.status === 'completed',
        score: updateData.score || null
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/v1/study/quiz/:sessionId
 * Get quiz session results
 */
const getQuizResults = async (req, res, next) => {
  try {
    const session = await QuizSession.findOne({
      where: { id: req.params.sessionId, user_id: req.userId }
    });

    if (!session) {
      return res.status(404).json({ success: false, error: 'Quiz session not found' });
    }

    res.status(200).json({
      success: true,
      data: { session }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/v1/study/heatmap
 * Get study activity heatmap data
 */
const getHeatmap = async (req, res, next) => {
  try {
    const { days = 90 } = req.query;
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - parseInt(days));

    // Get quiz sessions grouped by date
    const sessions = await QuizSession.findAll({
      where: {
        user_id: req.userId,
        created_at: { [Op.gte]: startDate }
      },
      attributes: ['id', 'score', 'total_questions', 'created_at'],
      order: [['created_at', 'ASC']]
    });

    // Get flashcard reviews grouped by date
    const flashcards = await Flashcard.findAll({
      where: {
        user_id: req.userId,
        last_reviewed: { [Op.gte]: startDate }
      },
      attributes: ['id', 'last_reviewed', 'total_reviews']
    });

    // Build heatmap data
    const heatmapData = {};
    sessions.forEach(s => {
      const date = new Date(s.created_at).toISOString().split('T')[0];
      if (!heatmapData[date]) heatmapData[date] = { quizzes: 0, questions: 0, reviews: 0, score_sum: 0 };
      heatmapData[date].quizzes += 1;
      heatmapData[date].questions += s.total_questions;
      heatmapData[date].score_sum += s.score || 0;
    });

    flashcards.forEach(f => {
      if (f.last_reviewed) {
        const date = new Date(f.last_reviewed).toISOString().split('T')[0];
        if (!heatmapData[date]) heatmapData[date] = { quizzes: 0, questions: 0, reviews: 0, score_sum: 0 };
        heatmapData[date].reviews += 1;
      }
    });

    res.status(200).json({
      success: true,
      data: {
        heatmap: heatmapData,
        summary: {
          total_quizzes: sessions.length,
          total_questions_answered: sessions.reduce((sum, s) => sum + s.total_questions, 0),
          total_flashcard_reviews: flashcards.length,
          avg_score: sessions.length > 0
            ? parseFloat((sessions.reduce((sum, s) => sum + (s.score || 0), 0) / sessions.length).toFixed(2))
            : 0
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/v1/study/flashcards
 * Get flashcards (due for review or all)
 */
const getFlashcards = async (req, res, next) => {
  try {
    const { due_only, subject, topic, page = 1, limit = 20 } = req.query;
    const offset = (parseInt(page) - 1) * parseInt(limit);

    const where = { user_id: req.userId, is_suspended: false };
    if (due_only === 'true') {
      where.next_review = { [Op.lte]: new Date() };
    }
    if (subject) where.subject = subject;
    if (topic) where.topic = { [Op.like]: `%${topic}%` };

    const { rows: flashcards, count: total } = await Flashcard.findAndCountAll({
      where,
      limit: parseInt(limit),
      offset,
      order: [['next_review', 'ASC']]
    });

    res.status(200).json({
      success: true,
      data: {
        flashcards,
        due_count: await Flashcard.count({
          where: { user_id: req.userId, is_suspended: false, next_review: { [Op.lte]: new Date() } }
        }),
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
 * POST /api/v1/study/flashcards
 * Create a new flashcard
 */
const createFlashcard = async (req, res, next) => {
  try {
    const schema = Joi.object({
      front: Joi.string().required(),
      back: Joi.string().required(),
      subject: Joi.string().max(200).optional(),
      topic: Joi.string().max(200).optional(),
      tags: Joi.array().items(Joi.string()).optional()
    });

    const { error, value } = schema.validate(req.body);
    if (error) {
      return res.status(400).json({
        success: false,
        error: 'Validation Error',
        details: error.details.map(d => ({ field: d.path[0], message: d.message }))
      });
    }

    const flashcard = await Flashcard.create({
      user_id: req.userId,
      ...value,
      next_review: new Date()
    });

    res.status(201).json({
      success: true,
      message: 'Flashcard created',
      data: { flashcard }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/v1/study/flashcards/:id/review
 * Review a flashcard (SM-2 algorithm)
 */
const reviewFlashcard = async (req, res, next) => {
  try {
    const { error, value } = flashcardReviewSchema.validate(req.body);
    if (error) {
      return res.status(400).json({
        success: false,
        error: 'Validation Error',
        details: error.details.map(d => ({ field: d.path[0], message: d.message }))
      });
    }

    const flashcard = await Flashcard.findOne({
      where: { id: req.params.id, user_id: req.userId }
    });

    if (!flashcard) {
      return res.status(404).json({ success: false, error: 'Flashcard not found' });
    }

    const { quality } = value;

    // Apply SM-2 algorithm
    const sm2Result = sm2Algorithm(flashcard, quality);

    // Update quality history
    const qualityHistory = flashcard.quality_history || [];
    qualityHistory.push(quality);

    await flashcard.update({
      ease_factor: sm2Result.ease_factor,
      interval: sm2Result.interval,
      repetitions: sm2Result.repetitions,
      next_review: sm2Result.next_review,
      last_reviewed: new Date(),
      total_reviews: flashcard.total_reviews + 1,
      correct_count: quality >= 3 ? flashcard.correct_count + 1 : flashcard.correct_count,
      quality_history: qualityHistory
    });

    res.status(200).json({
      success: true,
      message: 'Flashcard reviewed',
      data: {
        flashcard_id: flashcard.id,
        quality,
        new_interval: sm2Result.interval,
        next_review: sm2Result.next_review,
        ease_factor: sm2Result.ease_factor,
        repetitions: sm2Result.repetitions
      }
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/v1/study/flashcards/generate
 * Generate flashcards from content using AI
 */
const generateFlashcards = async (req, res, next) => {
  try {
    const schema = Joi.object({
      content: Joi.string().min(50).required(),
      subject: Joi.string().max(200).optional(),
      topic: Joi.string().max(200).optional(),
      num_cards: Joi.number().integer().min(1).max(30).default(10)
    });

    const { error, value } = schema.validate(req.body);
    if (error) {
      return res.status(400).json({
        success: false,
        error: 'Validation Error',
        details: error.details.map(d => ({ field: d.path[0], message: d.message }))
      });
    }

    const { content, subject, topic, num_cards } = value;

    let generatedCards;
    try {
      generatedCards = await mlClient.generateFlashcards(content, { numCards: num_cards, topic });
    } catch (mlError) {
      return res.status(503).json({
        success: false,
        error: 'AI service unavailable',
        message: 'Flashcard generation service is currently unavailable. Please try again later.'
      });
    }

    // Save generated flashcards
    const cards = generatedCards.flashcards || [];
    const savedCards = await Promise.all(
      cards.map(card => Flashcard.create({
        user_id: req.userId,
        front: card.front || card.question,
        back: card.back || card.answer,
        subject,
        topic: card.topic || topic,
        next_review: new Date()
      }))
    );

    res.status(201).json({
      success: true,
      message: `${savedCards.length} flashcards generated`,
      data: { flashcards: savedCards }
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  uploadDocument,
  getQuestions,
  startQuiz,
  answerQuestion,
  getQuizResults,
  getHeatmap,
  getFlashcards,
  createFlashcard,
  reviewFlashcard,
  generateFlashcards
};
