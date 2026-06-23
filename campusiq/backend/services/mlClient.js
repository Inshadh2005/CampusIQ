'use strict';

const axios = require('axios');

/**
 * ML Service Client
 * Communicates with the Python FastAPI ML microservice
 * Includes retry logic, timeout handling, and health checks
 */
class MLClient {
  constructor() {
    this.baseURL = process.env.ML_SERVICE_URL || 'http://localhost:8000';
    this.timeout = parseInt(process.env.ML_SERVICE_TIMEOUT, 10) || 30000;
    this.maxRetries = parseInt(process.env.ML_SERVICE_RETRIES, 10) || 3;

    this.client = axios.create({
      baseURL: this.baseURL,
      timeout: this.timeout,
      headers: {
        'Content-Type': 'application/json',
        'X-Service-Name': 'campusiq-backend'
      }
    });

    // Request interceptor for logging
    this.client.interceptors.request.use(
      (config) => {
        config.metadata = { startTime: Date.now() };
        console.log(`[ML Client] ${config.method.toUpperCase()} ${config.url}`);
        return config;
      },
      (error) => Promise.reject(error)
    );

    // Response interceptor for logging
    this.client.interceptors.response.use(
      (response) => {
        const duration = Date.now() - response.config.metadata.startTime;
        console.log(`[ML Client] Response ${response.status} (${duration}ms)`);
        return response;
      },
      (error) => {
        if (error.config && error.config.metadata) {
          const duration = Date.now() - error.config.metadata.startTime;
          console.error(`[ML Client] Error after ${duration}ms:`, error.message);
        }
        return Promise.reject(error);
      }
    );
  }

  /**
   * Retry wrapper for ML service calls
   */
  async withRetry(fn, retries = this.maxRetries) {
    let lastError;
    for (let attempt = 1; attempt <= retries; attempt++) {
      try {
        return await fn();
      } catch (error) {
        lastError = error;
        if (attempt < retries) {
          const delay = Math.pow(2, attempt) * 1000; // Exponential backoff
          console.log(`[ML Client] Retry ${attempt}/${retries} after ${delay}ms`);
          await new Promise(resolve => setTimeout(resolve, delay));
        }
      }
    }
    throw lastError;
  }

  /**
   * Health check for ML service
   */
  async healthCheck() {
    try {
      const response = await this.client.get('/health', { timeout: 5000 });
      return { healthy: true, data: response.data };
    } catch (error) {
      return { healthy: false, error: error.message };
    }
  }

  // ===========================================
  // InternMatch ML Endpoints
  // ===========================================

  /**
   * Parse resume using NER (Named Entity Recognition)
   * @param {string} resumePath - Path to the uploaded resume file
   */
  async parseResume(resumePath) {
    return this.withRetry(async () => {
      const response = await this.client.post('/intern/parse-resume', {
        file_path: resumePath
      });
      return response.data;
    });
  }

  /**
   * Calculate fit score between student profile and job
   * @param {Object} studentProfile - Student skills, experience, education
   * @param {Object} jobRequirements - Job requirements and skills
   */
  async calculateFitScore(studentProfile, jobRequirements) {
    return this.withRetry(async () => {
      const response = await this.client.post('/intern/fit-score', {
        student: studentProfile,
        job: jobRequirements
      });
      return response.data;
    });
  }

  /**
   * Identify skill gaps between student and job requirements
   */
  async identifySkillGaps(studentSkills, jobRequirements) {
    return this.withRetry(async () => {
      const response = await this.client.post('/intern/skill-gaps', {
        student_skills: studentSkills,
        job_requirements: jobRequirements
      });
      return response.data;
    });
  }

  /**
   * Generate a professional email draft for job application
   */
  async generateEmailDraft(studentProfile, jobDetails, purpose) {
    return this.withRetry(async () => {
      const response = await this.client.post('/intern/email-draft', {
        student: studentProfile,
        job: jobDetails,
        purpose: purpose
      });
      return response.data;
    });
  }

  /**
   * Get job recommendations based on student profile
   */
  async getJobRecommendations(studentProfile, limit = 10) {
    return this.withRetry(async () => {
      const response = await this.client.post('/intern/recommendations', {
        student: studentProfile,
        limit: limit
      });
      return response.data;
    });
  }

  // ===========================================
  // StudyBot ML Endpoints
  // ===========================================

  /**
   * Extract text and generate questions from uploaded PDF
   */
  async generateQuestionsFromPDF(filePath, options = {}) {
    return this.withRetry(async () => {
      const response = await this.client.post('/study/generate-questions', {
        file_path: filePath,
        num_questions: options.numQuestions || 10,
        difficulty: options.difficulty || 'mixed',
        question_types: options.questionTypes || ['mcq', 'true_false', 'short_answer'],
        topic: options.topic || null
      }, { timeout: 60000 }); // Longer timeout for PDF processing
      return response.data;
    });
  }

  /**
   * Generate flashcards from text content
   */
  async generateFlashcards(content, options = {}) {
    return this.withRetry(async () => {
      const response = await this.client.post('/study/generate-flashcards', {
        content: content,
        num_cards: options.numCards || 10,
        topic: options.topic || null
      });
      return response.data;
    });
  }

  /**
   * Get study performance analytics
   */
  async getStudyAnalytics(quizHistory, flashcardHistory) {
    return this.withRetry(async () => {
      const response = await this.client.post('/study/analytics', {
        quiz_history: quizHistory,
        flashcard_history: flashcardHistory
      });
      return response.data;
    });
  }

  // ===========================================
  // AttendanceAI ML Endpoints
  // ===========================================

  /**
   * Parse timetable from uploaded image/PDF
   */
  async parseTimetable(filePath) {
    return this.withRetry(async () => {
      const response = await this.client.post('/attendance/parse-timetable', {
        file_path: filePath
      }, { timeout: 45000 });
      return response.data;
    });
  }

  /**
   * Predict attendance and suggest which classes to skip safely
   */
  async predictAttendance(attendanceData, subjects) {
    return this.withRetry(async () => {
      const response = await this.client.post('/attendance/predict', {
        attendance_history: attendanceData,
        subjects: subjects
      });
      return response.data;
    });
  }

  /**
   * Calculate optimal attendance strategy
   */
  async calculateAttendanceStrategy(currentAttendance, remainingClasses, minPercentage) {
    return this.withRetry(async () => {
      const response = await this.client.post('/attendance/strategy', {
        current: currentAttendance,
        remaining: remainingClasses,
        min_percentage: minPercentage
      });
      return response.data;
    });
  }

  // ===========================================
  // MentorLink ML Endpoints
  // ===========================================

  /**
   * Match student with best mentor based on needs
   */
  async matchMentor(studentProfile, mentorProfiles, preferences) {
    return this.withRetry(async () => {
      const response = await this.client.post('/mentor/match', {
        student: studentProfile,
        mentors: mentorProfiles,
        preferences: preferences
      });
      return response.data;
    });
  }

  /**
   * Generate mentor-student compatibility score
   */
  async compatibilityScore(studentProfile, mentorProfile) {
    return this.withRetry(async () => {
      const response = await this.client.post('/mentor/compatibility', {
        student: studentProfile,
        mentor: mentorProfile
      });
      return response.data;
    });
  }

  /**
   * AI-powered Q&A for mentor preparation
   */
  async mentorQA(question, context) {
    return this.withRetry(async () => {
      const response = await this.client.post('/mentor/qa', {
        question: question,
        context: context
      });
      return response.data;
    });
  }
}

// Singleton instance
const mlClient = new MLClient();

module.exports = mlClient;
