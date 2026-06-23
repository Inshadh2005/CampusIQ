'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Flashcard = sequelize.define('Flashcard', {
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
    front: {
      type: DataTypes.TEXT,
      allowNull: false,
      validate: {
        notEmpty: { msg: 'Front of flashcard is required' }
      },
      comment: 'Question/prompt side'
    },
    back: {
      type: DataTypes.TEXT,
      allowNull: false,
      validate: {
        notEmpty: { msg: 'Back of flashcard is required' }
      },
      comment: 'Answer side'
    },
    // SM-2 Algorithm Fields
    ease_factor: {
      type: DataTypes.FLOAT,
      defaultValue: 2.5,
      allowNull: false,
      comment: 'SM-2 ease factor (minimum 1.3)'
    },
    interval: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
      allowNull: false,
      comment: 'Current interval in days'
    },
    repetitions: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
      allowNull: false,
      comment: 'Number of consecutive correct answers'
    },
    next_review: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
      allowNull: false,
      comment: 'Next scheduled review date'
    },
    last_reviewed: {
      type: DataTypes.DATE,
      allowNull: true
    },
    quality_history: {
      type: DataTypes.JSON,
      defaultValue: [],
      allowNull: true,
      comment: 'Array of past quality ratings [0-5]'
    },
    total_reviews: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
      allowNull: false
    },
    correct_count: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
      allowNull: false
    },
    is_suspended: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
      allowNull: false,
      comment: 'Whether the card is temporarily suspended from reviews'
    },
    tags: {
      type: DataTypes.JSON,
      defaultValue: [],
      allowNull: true
    },
    source_question_id: {
      type: DataTypes.UUID,
      allowNull: true,
      comment: 'If generated from a question'
    }
  }, {
    tableName: 'flashcards',
    timestamps: true,
    underscored: true,
    indexes: [
      { fields: ['user_id'] },
      { fields: ['subject'] },
      { fields: ['next_review'] },
      { fields: ['user_id', 'next_review'] },
      { fields: ['is_suspended'] },
      { fields: ['topic'] }
    ]
  });

  return Flashcard;
};
