'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Attendance = sequelize.define('Attendance', {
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
    subject_id: {
      type: DataTypes.UUID,
      allowNull: false,
      references: {
        model: 'subjects',
        key: 'id'
      }
    },
    date: {
      type: DataTypes.DATEONLY,
      allowNull: false
    },
    status: {
      type: DataTypes.ENUM('present', 'absent', 'late', 'excused'),
      allowNull: false,
      defaultValue: 'present'
    },
    slot: {
      type: DataTypes.INTEGER,
      allowNull: true,
      comment: 'Class slot/period number for that day'
    },
    notes: {
      type: DataTypes.STRING(500),
      allowNull: true
    }
  }, {
    tableName: 'attendance',
    timestamps: true,
    underscored: true,
    indexes: [
      { fields: ['user_id'] },
      { fields: ['subject_id'] },
      { fields: ['date'] },
      { fields: ['user_id', 'subject_id', 'date', 'slot'], unique: true },
      { fields: ['status'] }
    ]
  });

  return Attendance;
};
