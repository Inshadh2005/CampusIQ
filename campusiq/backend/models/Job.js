'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Job = sequelize.define('Job', {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
      allowNull: false
    },
    title: {
      type: DataTypes.STRING(200),
      allowNull: false,
      validate: {
        notEmpty: { msg: 'Job title is required' },
        len: { args: [2, 200], msg: 'Title must be between 2 and 200 characters' }
      }
    },
    company: {
      type: DataTypes.STRING(200),
      allowNull: false,
      validate: {
        notEmpty: { msg: 'Company name is required' }
      }
    },
    description: {
      type: DataTypes.TEXT('long'),
      allowNull: true
    },
    requirements: {
      type: DataTypes.JSON,
      defaultValue: [],
      allowNull: true,
      comment: 'Array of skill/requirement strings'
    },
    location: {
      type: DataTypes.STRING(200),
      allowNull: true
    },
    type: {
      type: DataTypes.ENUM('full-time', 'part-time', 'internship', 'contract', 'remote', 'hybrid'),
      defaultValue: 'full-time',
      allowNull: false
    },
    salary_min: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    salary_max: {
      type: DataTypes.INTEGER,
      allowNull: true
    },
    url: {
      type: DataTypes.STRING(500),
      allowNull: true,
      validate: {
        isUrl: { msg: 'Must be a valid URL' }
      }
    },
    embedding_vector: {
      type: DataTypes.JSON,
      allowNull: true,
      comment: 'Vector embedding for semantic matching'
    },
    skills_required: {
      type: DataTypes.JSON,
      defaultValue: [],
      allowNull: true,
      comment: 'Extracted skills from job description'
    },
    experience_level: {
      type: DataTypes.ENUM('entry', 'mid', 'senior', 'lead'),
      defaultValue: 'entry',
      allowNull: true
    },
    deadline: {
      type: DataTypes.DATE,
      allowNull: true
    },
    is_active: {
      type: DataTypes.BOOLEAN,
      defaultValue: true,
      allowNull: false
    },
    source: {
      type: DataTypes.STRING(100),
      allowNull: true,
      comment: 'Where the job was scraped/imported from'
    },
    posted_at: {
      type: DataTypes.DATE,
      allowNull: true
    }
  }, {
    tableName: 'jobs',
    timestamps: true,
    underscored: true,
    indexes: [
      { fields: ['company'] },
      { fields: ['type'] },
      { fields: ['location'] },
      { fields: ['is_active'] },
      { fields: ['experience_level'] },
      { fields: ['created_at'] }
    ]
  });

  return Job;
};
