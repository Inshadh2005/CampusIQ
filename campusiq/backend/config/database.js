'use strict';

const { Sequelize } = require('sequelize');

const env = process.env.NODE_ENV || 'development';

const dbConfig = {
  host: process.env.DB_HOST || 'localhost',
  port: parseInt(process.env.DB_PORT, 10) || 3306,
  database: process.env.DB_NAME || (env === 'test' ? 'campusiq_test' : 'campusiq'),
  username: process.env.DB_USER || 'root',
  dialect: 'mysql',
  logging: env === 'development' ? console.log : false,
  pool: {
    max: parseInt(process.env.DB_POOL_MAX, 10) || (env === 'production' ? 20 : 10),
    min: parseInt(process.env.DB_POOL_MIN, 10) || (env === 'production' ? 5 : 2),
    acquire: parseInt(process.env.DB_POOL_ACQUIRE, 10) || 30000,
    idle: parseInt(process.env.DB_POOL_IDLE, 10) || 10000
  },
  define: {
    timestamps: true,
    underscored: true,
    freezeTableName: true,
    charset: 'utf8mb4',
    collate: 'utf8mb4_unicode_ci'
  },
  dialectOptions: {
    charset: 'utf8mb4',
    dateStrings: true,
    typeCast: true,
    ...(env === 'production' ? {
      ssl: {
        require: true,
        rejectUnauthorized: false
      }
    } : {})
  },
  timezone: '+00:00'
};

const sequelize = new Sequelize(
  dbConfig.database,
  dbConfig.username,
  process.env.DB_PASSWORD || '',
  {
    host: dbConfig.host,
    port: dbConfig.port,
    dialect: dbConfig.dialect,
    logging: dbConfig.logging,
    pool: dbConfig.pool,
    define: dbConfig.define,
    dialectOptions: dbConfig.dialectOptions,
    timezone: dbConfig.timezone
  }
);

module.exports = { sequelize, config: dbConfig };
