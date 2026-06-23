'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Application = sequelize.define('Application', {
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
    job_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: {
        model: 'jobs',
        key: 'id'
      }
    },
    status: {
      type: DataTypes.ENUM('wishlist', 'applied', 'interview', 'offer', 'rejected', 'withdrawn'),
      defaultValue: 'wishlist',
      allowNull: false
    },
    fit_score: {
      type: DataTypes.FLOAT,
      allowNull: true,
      validate: {
        min: 0,
        max: 100
      },
      comment: 'AI-calculated fit score percentage'
    },
    skill_gaps: {
      type: DataTypes.JSON,
      defaultValue: [],
      allowNull: true,
      comment: 'Skills the student needs to develop'
    },
    notes: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    applied_at: {
      type: DataTypes.DATE,
      allowNull: true
    },
    interview_date: {
      type: DataTypes.DATE,
      allowNull: true
    },
    offer_deadline: {
      type: DataTypes.DATE,
      allowNull: true
    },
    cover_letter_draft: {
      type: DataTypes.TEXT('long'),
      allowNull: true
    },
    email_draft: {
      type: DataTypes.TEXT('long'),
      allowNull: true
    }
  }, {
    tableName: 'applications',
    timestamps: true,
    underscored: true,
    indexes: [
      { fields: ['user_id'] },
      { fields: ['job_id'] },
      { fields: ['status'] },
      { fields: ['user_id', 'job_id'], unique: true },
      { fields: ['fit_score'] }
    ]
  });

  return Application;
};
