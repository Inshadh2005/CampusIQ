'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const MentorSession = sequelize.define('MentorSession', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
      allowNull: false
    },
    mentor_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: {
        model: 'mentors',
        key: 'id'
      }
    },
    mentee_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: {
        model: 'users',
        key: 'id'
      },
      comment: 'The student who booked the session'
    },
    scheduled_at: {
      type: DataTypes.DATE,
      allowNull: false
    },
    duration_minutes: {
      type: DataTypes.INTEGER,
      allowNull: false,
      defaultValue: 30,
      validate: {
        min: 15,
        max: 120
      }
    },
    topic: {
      type: DataTypes.STRING(300),
      allowNull: true
    },
    description: {
      type: DataTypes.TEXT,
      allowNull: true,
      comment: 'What the mentee wants to discuss'
    },
    status: {
      type: DataTypes.ENUM('pending', 'confirmed', 'in_progress', 'completed', 'cancelled', 'no_show'),
      defaultValue: 'pending',
      allowNull: false
    },
    meeting_link: {
      type: DataTypes.STRING(500),
      allowNull: true
    },
    mentor_notes: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    mentee_notes: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    rating: {
      type: DataTypes.INTEGER,
      allowNull: true,
      validate: {
        min: 1,
        max: 5
      }
    },
    review: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    cancelled_by: {
      type: DataTypes.ENUM('mentor', 'mentee'),
      allowNull: true
    },
    cancel_reason: {
      type: DataTypes.STRING(500),
      allowNull: true
    }
  }, {
    tableName: 'mentor_sessions',
    timestamps: true,
    underscored: true,
    indexes: [
      { fields: ['mentor_id'] },
      { fields: ['mentee_id'] },
      { fields: ['status'] },
      { fields: ['scheduled_at'] },
      { fields: ['mentor_id', 'scheduled_at'] }
    ]
  });

  return MentorSession;
};
