'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const QuizSession = sequelize.define('QuizSession', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
      allowNull: false
    },
    user_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: {
        model: 'users',
        key: 'id'
      }
    },
    subject: {
      type: DataTypes.STRING(200),
      allowNull: true
    },
    topic: {
      type: DataTypes.STRING(200),
      allowNull: true
    },
    total_questions: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0
    },
    correct_answers: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0
    },
    wrong_answers: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0
    },
    skipped: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 0
    },
    score: {
      type: DataTypes.FLOAT,
      allowNull: true,
      comment: 'Score as percentage'
    },
    time_taken_seconds: {
      type: DataTypes.INTEGER,
      allowNull: true,
      comment: 'Total time in seconds'
    },
    difficulty: {
      type: DataTypes.ENUM('easy', 'medium', 'hard', 'mixed'),
      defaultValue: 'mixed',
      allowNull: false
    },
    answers: {
      type: DataTypes.JSON,
      defaultValue: [],
      allowNull: true,
      comment: 'Array of {questionId, userAnswer, isCorrect, timeTaken}'
    },
    status: {
      type: DataTypes.ENUM('in_progress', 'completed', 'abandoned'),
      defaultValue: 'in_progress',
      allowNull: false
    },
    started_at: {
      type: DataTypes.DATE,
      allowNull: false,
      defaultValue: DataTypes.NOW
    },
    completed_at: {
      type: DataTypes.DATE,
      allowNull: true
    },
    weak_topics: {
      type: DataTypes.JSON,
      defaultValue: [],
      allowNull: true,
      comment: 'Topics where student performed poorly'
    }
  }, {
    tableName: 'quiz_sessions',
    timestamps: true,
    underscored: true,
    indexes: [
      { fields: ['user_id'] },
      { fields: ['subject'] },
      { fields: ['status'] },
      { fields: ['score'] },
      { fields: ['created_at'] }
    ]
  });

  return QuizSession;
};
