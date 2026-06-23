-- ============================================================
-- CampusIQ Database Schema
-- MySQL 8.0+
-- ============================================================

-- Create database if not exists (handled by Docker env, but safe to include)
CREATE DATABASE IF NOT EXISTS campusiq
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE campusiq;

-- ============================================================
-- USERS
-- ============================================================
CREATE TABLE users (
    id CHAR(36) NOT NULL DEFAULT (UUID()),
    email VARCHAR(255) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    name VARCHAR(150) NOT NULL,
    role ENUM('student', 'mentor', 'admin') NOT NULL DEFAULT 'student',
    college VARCHAR(255) DEFAULT NULL,
    year TINYINT UNSIGNED DEFAULT NULL COMMENT 'Academic year (1-6)',
    department VARCHAR(150) DEFAULT NULL,
    skills JSON DEFAULT NULL COMMENT 'Array of skill strings',
    resume_text LONGTEXT DEFAULT NULL COMMENT 'Extracted text from resume',
    resume_url VARCHAR(500) DEFAULT NULL,
    profile_embedding BLOB DEFAULT NULL COMMENT 'SBERT embedding vector (384-dim float32)',
    email_verified BOOLEAN NOT NULL DEFAULT FALSE,
    email_token VARCHAR(255) DEFAULT NULL,
    refresh_token VARCHAR(500) DEFAULT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    
    PRIMARY KEY (id),
    UNIQUE KEY uk_users_email (email),
    INDEX idx_users_role (role),
    INDEX idx_users_college (college),
    INDEX idx_users_department (department),
    INDEX idx_users_email_token (email_token),
    INDEX idx_users_created_at (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- JOBS
-- ============================================================
CREATE TABLE jobs (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    title VARCHAR(300) NOT NULL,
    company VARCHAR(255) NOT NULL,
    description LONGTEXT NOT NULL,
    requirements JSON DEFAULT NULL COMMENT 'Array of requirement strings',
    location VARCHAR(255) DEFAULT NULL,
    type ENUM('full-time', 'part-time', 'internship', 'contract', 'remote') NOT NULL DEFAULT 'full-time',
    salary_range VARCHAR(100) DEFAULT NULL COMMENT 'e.g., 50000-70000 or 15/hr',
    url VARCHAR(500) DEFAULT NULL,
    embedding BLOB DEFAULT NULL COMMENT 'SBERT embedding vector (384-dim float32)',
    posted_at TIMESTAMP DEFAULT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    PRIMARY KEY (id),
    INDEX idx_jobs_company (company),
    INDEX idx_jobs_type (type),
    INDEX idx_jobs_location (location),
    INDEX idx_jobs_posted_at (posted_at),
    INDEX idx_jobs_created_at (created_at),
    FULLTEXT INDEX ft_jobs_title_description (title, description)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- APPLICATIONS
-- ============================================================
CREATE TABLE applications (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    user_id CHAR(36) NOT NULL,
    job_id BIGINT UNSIGNED NOT NULL,
    status ENUM('saved', 'applied', 'interviewing', 'offered', 'rejected', 'withdrawn') NOT NULL DEFAULT 'saved',
    notes TEXT DEFAULT NULL,
    applied_at TIMESTAMP DEFAULT NULL,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    
    PRIMARY KEY (id),
    UNIQUE KEY uk_applications_user_job (user_id, job_id),
    INDEX idx_applications_status (status),
    INDEX idx_applications_applied_at (applied_at),
    
    CONSTRAINT fk_applications_user FOREIGN KEY (user_id)
        REFERENCES users(id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_applications_job FOREIGN KEY (job_id)
        REFERENCES jobs(id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- SUBJECTS
-- ============================================================
CREATE TABLE subjects (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    user_id CHAR(36) NOT NULL,
    name VARCHAR(255) NOT NULL,
    code VARCHAR(30) DEFAULT NULL,
    credits TINYINT UNSIGNED DEFAULT 3,
    semester TINYINT UNSIGNED DEFAULT NULL,
    total_classes INT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Total classes conducted so far',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    PRIMARY KEY (id),
    UNIQUE KEY uk_subjects_user_code (user_id, code),
    INDEX idx_subjects_semester (semester),
    
    CONSTRAINT fk_subjects_user FOREIGN KEY (user_id)
        REFERENCES users(id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- ATTENDANCE RECORDS
-- ============================================================
CREATE TABLE attendance_records (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    user_id CHAR(36) NOT NULL,
    subject_id BIGINT UNSIGNED NOT NULL,
    date DATE NOT NULL,
    status ENUM('present', 'absent') NOT NULL DEFAULT 'present',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    PRIMARY KEY (id),
    UNIQUE KEY uk_attendance_user_subject_date (user_id, subject_id, date),
    INDEX idx_attendance_date (date),
    INDEX idx_attendance_status (status),
    INDEX idx_attendance_subject (subject_id),
    
    CONSTRAINT fk_attendance_user FOREIGN KEY (user_id)
        REFERENCES users(id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_attendance_subject FOREIGN KEY (subject_id)
        REFERENCES subjects(id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- TIMETABLE SLOTS
-- ============================================================
CREATE TABLE timetable_slots (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    user_id CHAR(36) NOT NULL,
    subject_id BIGINT UNSIGNED NOT NULL,
    day_of_week ENUM('monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday') NOT NULL,
    start_time TIME NOT NULL,
    end_time TIME NOT NULL,
    room VARCHAR(50) DEFAULT NULL,
    
    PRIMARY KEY (id),
    INDEX idx_timetable_user_day (user_id, day_of_week),
    INDEX idx_timetable_subject (subject_id),
    
    CONSTRAINT fk_timetable_user FOREIGN KEY (user_id)
        REFERENCES users(id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_timetable_subject FOREIGN KEY (subject_id)
        REFERENCES subjects(id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- QUESTIONS (Generated Quiz Questions)
-- ============================================================
CREATE TABLE questions (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    subject_id BIGINT UNSIGNED DEFAULT NULL,
    passage_text TEXT DEFAULT NULL COMMENT 'Source passage for NLI generation',
    question_text TEXT NOT NULL,
    correct_answer TEXT NOT NULL,
    distractors JSON NOT NULL COMMENT 'Array of incorrect answer strings',
    difficulty ENUM('easy', 'medium', 'hard') NOT NULL DEFAULT 'medium',
    topic VARCHAR(255) DEFAULT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    PRIMARY KEY (id),
    INDEX idx_questions_subject (subject_id),
    INDEX idx_questions_difficulty (difficulty),
    INDEX idx_questions_topic (topic),
    
    CONSTRAINT fk_questions_subject FOREIGN KEY (subject_id)
        REFERENCES subjects(id) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- QUIZ SESSIONS
-- ============================================================
CREATE TABLE quiz_sessions (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    user_id CHAR(36) NOT NULL,
    subject_id BIGINT UNSIGNED DEFAULT NULL,
    total_questions INT UNSIGNED NOT NULL DEFAULT 0,
    correct_count INT UNSIGNED NOT NULL DEFAULT 0,
    score_percent DECIMAL(5,2) DEFAULT NULL,
    topic_scores JSON DEFAULT NULL COMMENT '{"topic_name": {"correct": n, "total": m}}',
    started_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP DEFAULT NULL,
    
    PRIMARY KEY (id),
    INDEX idx_quiz_sessions_user (user_id),
    INDEX idx_quiz_sessions_subject (subject_id),
    INDEX idx_quiz_sessions_completed (completed_at),
    INDEX idx_quiz_sessions_score (score_percent),
    
    CONSTRAINT fk_quiz_sessions_user FOREIGN KEY (user_id)
        REFERENCES users(id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_quiz_sessions_subject FOREIGN KEY (subject_id)
        REFERENCES subjects(id) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- QUIZ ANSWERS
-- ============================================================
CREATE TABLE quiz_answers (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    session_id BIGINT UNSIGNED NOT NULL,
    question_id BIGINT UNSIGNED NOT NULL,
    user_answer TEXT DEFAULT NULL,
    is_correct BOOLEAN NOT NULL DEFAULT FALSE,
    nli_confidence DECIMAL(5,4) DEFAULT NULL COMMENT 'NLI model confidence score 0-1',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    PRIMARY KEY (id),
    UNIQUE KEY uk_quiz_answers_session_question (session_id, question_id),
    INDEX idx_quiz_answers_correct (is_correct),
    
    CONSTRAINT fk_quiz_answers_session FOREIGN KEY (session_id)
        REFERENCES quiz_sessions(id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_quiz_answers_question FOREIGN KEY (question_id)
        REFERENCES questions(id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- FLASHCARDS (Spaced Repetition)
-- ============================================================
CREATE TABLE flashcards (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    user_id CHAR(36) NOT NULL,
    question_id BIGINT UNSIGNED NOT NULL,
    ease_factor DECIMAL(4,2) NOT NULL DEFAULT 2.50 COMMENT 'SM-2 ease factor',
    interval_days INT UNSIGNED NOT NULL DEFAULT 1 COMMENT 'Days until next review',
    repetitions INT UNSIGNED NOT NULL DEFAULT 0 COMMENT 'Successful consecutive reviews',
    next_review_date DATE NOT NULL DEFAULT (CURRENT_DATE),
    last_reviewed_at TIMESTAMP DEFAULT NULL,
    
    PRIMARY KEY (id),
    UNIQUE KEY uk_flashcards_user_question (user_id, question_id),
    INDEX idx_flashcards_next_review (user_id, next_review_date),
    INDEX idx_flashcards_ease (ease_factor),
    
    CONSTRAINT fk_flashcards_user FOREIGN KEY (user_id)
        REFERENCES users(id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_flashcards_question FOREIGN KEY (question_id)
        REFERENCES questions(id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- MENTORS
-- ============================================================
CREATE TABLE mentors (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    user_id CHAR(36) NOT NULL,
    expertise JSON NOT NULL COMMENT 'Array of expertise areas',
    bio TEXT DEFAULT NULL,
    company VARCHAR(255) DEFAULT NULL,
    years_experience TINYINT UNSIGNED DEFAULT 0,
    rating DECIMAL(3,2) DEFAULT 0.00 COMMENT 'Average rating 0-5',
    total_sessions INT UNSIGNED NOT NULL DEFAULT 0,
    available_slots JSON DEFAULT NULL COMMENT '[{"day": "monday", "start": "10:00", "end": "12:00"}]',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    PRIMARY KEY (id),
    UNIQUE KEY uk_mentors_user (user_id),
    INDEX idx_mentors_rating (rating DESC),
    INDEX idx_mentors_company (company),
    INDEX idx_mentors_experience (years_experience),
    
    CONSTRAINT fk_mentors_user FOREIGN KEY (user_id)
        REFERENCES users(id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- MENTOR SESSIONS
-- ============================================================
CREATE TABLE mentor_sessions (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    mentor_id BIGINT UNSIGNED NOT NULL,
    mentee_id CHAR(36) NOT NULL,
    scheduled_at TIMESTAMP NOT NULL,
    duration_minutes SMALLINT UNSIGNED NOT NULL DEFAULT 30,
    topic VARCHAR(300) DEFAULT NULL,
    status ENUM('pending', 'confirmed', 'completed', 'cancelled', 'no-show') NOT NULL DEFAULT 'pending',
    meeting_link VARCHAR(500) DEFAULT NULL,
    notes TEXT DEFAULT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    PRIMARY KEY (id),
    INDEX idx_mentor_sessions_mentor (mentor_id),
    INDEX idx_mentor_sessions_mentee (mentee_id),
    INDEX idx_mentor_sessions_scheduled (scheduled_at),
    INDEX idx_mentor_sessions_status (status),
    
    CONSTRAINT fk_mentor_sessions_mentor FOREIGN KEY (mentor_id)
        REFERENCES mentors(id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_mentor_sessions_mentee FOREIGN KEY (mentee_id)
        REFERENCES users(id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- QA POSTS (Questions in Q&A Forum)
-- ============================================================
CREATE TABLE qa_posts (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    user_id CHAR(36) NOT NULL,
    question_text TEXT NOT NULL,
    question_embedding BLOB DEFAULT NULL COMMENT 'SBERT embedding for semantic search',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    PRIMARY KEY (id),
    INDEX idx_qa_posts_user (user_id),
    INDEX idx_qa_posts_created (created_at),
    FULLTEXT INDEX ft_qa_posts_question (question_text),
    
    CONSTRAINT fk_qa_posts_user FOREIGN KEY (user_id)
        REFERENCES users(id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- QA ANSWERS
-- ============================================================
CREATE TABLE qa_answers (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    post_id BIGINT UNSIGNED NOT NULL,
    user_id CHAR(36) NOT NULL,
    answer_text TEXT NOT NULL,
    upvotes INT UNSIGNED NOT NULL DEFAULT 0,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    PRIMARY KEY (id),
    INDEX idx_qa_answers_post (post_id),
    INDEX idx_qa_answers_user (user_id),
    INDEX idx_qa_answers_upvotes (upvotes DESC),
    
    CONSTRAINT fk_qa_answers_post FOREIGN KEY (post_id)
        REFERENCES qa_posts(id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_qa_answers_user FOREIGN KEY (user_id)
        REFERENCES users(id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- MARKS
-- ============================================================
CREATE TABLE marks (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    user_id CHAR(36) NOT NULL,
    subject_id BIGINT UNSIGNED NOT NULL,
    exam_type ENUM('quiz', 'mid-term', 'end-term', 'assignment', 'lab', 'project', 'viva') NOT NULL,
    marks_obtained DECIMAL(6,2) NOT NULL,
    max_marks DECIMAL(6,2) NOT NULL DEFAULT 100.00,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    PRIMARY KEY (id),
    INDEX idx_marks_user (user_id),
    INDEX idx_marks_subject (subject_id),
    INDEX idx_marks_exam_type (exam_type),
    INDEX idx_marks_user_subject (user_id, subject_id),
    
    CONSTRAINT fk_marks_user FOREIGN KEY (user_id)
        REFERENCES users(id) ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT fk_marks_subject FOREIGN KEY (subject_id)
        REFERENCES subjects(id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- ALERTS
-- ============================================================
CREATE TABLE alerts (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    user_id CHAR(36) NOT NULL,
    type ENUM('attendance_warning', 'job_deadline', 'mentor_reminder', 'quiz_due', 'marks_published', 'system', 'custom') NOT NULL,
    message TEXT NOT NULL,
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    
    PRIMARY KEY (id),
    INDEX idx_alerts_user_read (user_id, is_read),
    INDEX idx_alerts_type (type),
    INDEX idx_alerts_created (created_at),
    
    CONSTRAINT fk_alerts_user FOREIGN KEY (user_id)
        REFERENCES users(id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- GRANT PRIVILEGES
-- ============================================================
GRANT ALL PRIVILEGES ON campusiq.* TO 'campusiq_user'@'%';
FLUSH PRIVILEGES;
