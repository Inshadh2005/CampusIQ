'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Mentor = sequelize.define('Mentor', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
      allowNull: false
    },
    user_id: {
      type: DataTypes.UUID,
      allowNull: false,
      unique: true,
      references: {
        model: 'users',
        key: 'id'
      }
    },
    expertise: {
      type: DataTypes.JSON,
      defaultValue: [],
      allowNull: false,
      comment: 'Array of expertise areas/skills'
    },
    bio: {
      type: DataTypes.TEXT,
      allowNull: true
    },
    company: {
      type: DataTypes.STRING(200),
      allowNull: true
    },
    designation: {
      type: DataTypes.STRING(200),
      allowNull: true
    },
    years_experience: {
      type: DataTypes.INTEGER,
      allowNull: true,
      validate: {
        min: 0,
        max: 50
      }
    },
    linkedin_url: {
      type: DataTypes.STRING(500),
      allowNull: true
    },
    availability: {
      type: DataTypes.JSON,
      defaultValue: [],
      allowNull: true,
      comment: 'Array of available time slots [{day, startTime, endTime}]'
    },
    hourly_rate: {
      type: DataTypes.FLOAT,
      allowNull: true,
      defaultValue: 0,
      comment: '0 means free mentoring'
    },
    rating: {
      type: DataTypes.FLOAT,
      allowNull: false,
      defaultValue: 0,
      validate: {
        min: 0,
        max: 5
      }
    },
    total_sessions: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
      allowNull: false
    },
    total_reviews: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
      allowNull: false
    },
    is_verified: {
      type: DataTypes.BOOLEAN,
      defaultValue: false,
      allowNull: false
    },
    is_active: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
      allowNull: false
    },
    max_mentees: {
      type: DataTypes.INTEGER,
      defaultValue: 5,
      allowNull: false
    },
    current_mentees: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
      allowNull: false
    },
    topics: {
      type: DataTypes.JSON,
      defaultValue: [],
      allowNull: true,
      comment: 'Topics the mentor can help with'
    },
    embedding_vector: {
      type: DataTypes.JSON,
      allowNull: true,
      comment: 'Vector embedding for semantic matching'
    }
  }, {
    tableName: 'mentors',
    timestamps: true,
    underscored: true,
    indexes: [
      { unique: true, fields: ['user_id'] },
      { fields: ['is_active'] },
      { fields: ['is_verified'] },
      { fields: ['rating'] },
      { fields: ['company'] }
    ]
  });

  return Mentor;
};
