'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Question = sequelize.define('Question', {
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
      allowNull: true,
      comment: 'Subject/topic the question belongs to'
    },
    source_document: {
      type: DataTypes.STRING(500),
      allowNull: true,
      comment: 'Original PDF/document filename'
    },
    question_text: {
      type: DataTypes.TEXT,
      allowNull: false,
      validate: {
        notEmpty: { msg: 'Question text is required' }
      }
    },
    question_type: {
      type: DataTypes.ENUM('mcq', 'true_false', 'short_answer', 'fill_blank', 'match'),
      defaultValue: 'mcq',
      allowNull: false
    },
    options: {
      type: DataTypes.JSON,
      defaultValue: [],
      allowNull: true,
      comment: 'MCQ options array ["option1", "option2", ...]'
    },
    correct_answer: {
      type: DataTypes.TEXT,
      allowNull: false
    },
    explanation: {
      type: DataTypes.TEXT,
      allowNull: true,
      comment: 'Explanation for the correct answer'
    },
    difficulty: {
      type: DataTypes.ENUM('easy', 'medium', 'hard'),
      defaultValue: 'medium',
      allowNull: false
    },
    topic: {
      type: DataTypes.STRING(200),
      allowNull: true
    },
    bloom_level: {
      type: DataTypes.ENUM('remember', 'understand', 'apply', 'analyze', 'evaluate', 'create'),
      defaultValue: 'understand',
      allowNull: true,
      comment: "Bloom's taxonomy level"
    },
    times_asked: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
      allowNull: false
    },
    times_correct: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
      allowNull: false
    }
  }, {
    tableName: 'questions',
    timestamps: true,
    underscored: true,
    indexes: [
      { fields: ['user_id'] },
      { fields: ['subject'] },
      { fields: ['difficulty'] },
      { fields: ['question_type'] },
      { fields: ['topic'] }
    ],
    getterMethods: {
      accuracy() {
        if (this.times_asked === 0) return 0;
        return parseFloat(((this.times_correct / this.times_asked) * 100).toFixed(2));
      }
    }
  });

  return Question;
};
