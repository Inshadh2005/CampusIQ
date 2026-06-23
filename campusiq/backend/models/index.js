'use strict';

const { sequelize } = require('../config/database');

// Import model definitions
const UserModel = require('./User');
const JobModel = require('./Job');
const ApplicationModel = require('./Application');
const SubjectModel = require('./Subject');
const AttendanceModel = require('./Attendance');
const QuestionModel = require('./Question');
const QuizSessionModel = require('./QuizSession');
const MentorModel = require('./Mentor');
const MentorSessionModel = require('./MentorSession');
const FlashcardModel = require('./Flashcard');

// Initialize models
const User = UserModel(sequelize);
const Job = JobModel(sequelize);
const Application = ApplicationModel(sequelize);
const Subject = SubjectModel(sequelize);
const Attendance = AttendanceModel(sequelize);
const Question = QuestionModel(sequelize);
const QuizSession = QuizSessionModel(sequelize);
const Mentor = MentorModel(sequelize);
const MentorSession = MentorSessionModel(sequelize);
const Flashcard = FlashcardModel(sequelize);

// ===========================================
// Define Associations
// ===========================================

// User -> Applications (one-to-many)
User.hasMany(Application, { foreignKey: 'user_id', as: 'applications' });
Application.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

// Job -> Applications (one-to-many)
Job.hasMany(Application, { foreignKey: 'job_id', as: 'applications' });
Application.belongsTo(Job, { foreignKey: 'job_id', as: 'job' });

// User -> Subjects (one-to-many)
User.hasMany(Subject, { foreignKey: 'user_id', as: 'subjects' });
Subject.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

// User -> Attendance (one-to-many)
User.hasMany(Attendance, { foreignKey: 'user_id', as: 'attendanceRecords' });
Attendance.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

// Subject -> Attendance (one-to-many)
Subject.hasMany(Attendance, { foreignKey: 'subject_id', as: 'attendanceRecords' });
Attendance.belongsTo(Subject, { foreignKey: 'subject_id', as: 'subject' });

// User -> Questions (one-to-many)
User.hasMany(Question, { foreignKey: 'user_id', as: 'questions' });
Question.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

// User -> QuizSessions (one-to-many)
User.hasMany(QuizSession, { foreignKey: 'user_id', as: 'quizSessions' });
QuizSession.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

// User -> Mentor (one-to-one)
User.hasOne(Mentor, { foreignKey: 'user_id', as: 'mentorProfile' });
Mentor.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

// Mentor -> MentorSessions (one-to-many)
Mentor.hasMany(MentorSession, { foreignKey: 'mentor_id', as: 'sessions' });
MentorSession.belongsTo(Mentor, { foreignKey: 'mentor_id', as: 'mentor' });

// User (mentee) -> MentorSessions (one-to-many)
User.hasMany(MentorSession, { foreignKey: 'mentee_id', as: 'mentorSessions' });
MentorSession.belongsTo(User, { foreignKey: 'mentee_id', as: 'mentee' });

// User -> Flashcards (one-to-many)
User.hasMany(Flashcard, { foreignKey: 'user_id', as: 'flashcards' });
Flashcard.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

module.exports = {
  sequelize,
  User,
  Job,
  Application,
  Subject,
  Attendance,
  Question,
  QuizSession,
  Mentor,
  MentorSession,
  Flashcard
};
