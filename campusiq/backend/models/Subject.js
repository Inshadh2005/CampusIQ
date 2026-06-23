'use strict';

const { DataTypes } = require('sequelize');

module.exports = (sequelize) => {
  const Subject = sequelize.define('Subject', {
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
    name: {
      type: DataTypes.STRING(200),
      allowNull: false,
      validate: {
        notEmpty: { msg: 'Subject name is required' }
      }
    },
    code: {
      type: DataTypes.STRING(20),
      allowNull: true,
      comment: 'Subject code like CS301'
    },
    credits: {
      type: DataTypes.INTEGER,
      allowNull: true,
      validate: {
        min: 1,
        max: 10
      }
    },
    semester: {
      type: DataTypes.INTEGER,
      allowNull: true,
      validate: {
        min: 1,
        max: 12
      }
    },
    total_classes: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
      allowNull: false
    },
    attended_classes: {
      type: DataTypes.INTEGER,
      defaultValue: 0,
      allowNull: false
    },
    required_percentage: {
      type: DataTypes.FLOAT,
      defaultValue: 75.0,
      allowNull: false,
      comment: 'Minimum attendance percentage required'
    },
    schedule: {
      type: DataTypes.JSON,
      defaultValue: [],
      allowNull: true,
      comment: 'Weekly schedule array [{day: "Monday", time: "09:00", room: "A101"}]'
    },
    teacher: {
      type: DataTypes.STRING(100),
      allowNull: true
    },
    color: {
      type: DataTypes.STRING(7),
      allowNull: true,
      defaultValue: '#4A90D9',
      comment: 'Hex color for UI display'
    }
  }, {
    tableName: 'subjects',
    timestamps: true,
    underscored: true,
    indexes: [
      { fields: ['user_id'] },
      { fields: ['user_id', 'name'] },
      { fields: ['semester'] }
    ],
    getterMethods: {
      attendance_percentage() {
        if (this.total_classes === 0) return 0;
        return parseFloat(((this.attended_classes / this.total_classes) * 100).toFixed(2));
      }
    }
  });

  return Subject;
};
