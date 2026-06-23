'use strict';

const { ValidationError, DatabaseError, UniqueConstraintError, ForeignKeyConstraintError } = require('sequelize');

/**
 * Centralized Error Handler Middleware
 * Handles all types of errors and returns consistent responses
 */
const errorHandler = (err, req, res, next) => {
  // Log error for debugging
  console.error(`[ERROR] ${new Date().toISOString()} - ${req.method} ${req.originalUrl}`);
  console.error(`Message: ${err.message}`);
  if (process.env.NODE_ENV === 'development') {
    console.error(`Stack: ${err.stack}`);
  }

  // Default error response
  let statusCode = err.statusCode || err.status || 500;
  let response = {
    success: false,
    error: err.name || 'Internal Server Error',
    message: err.message || 'An unexpected error occurred',
    ...(process.env.NODE_ENV === 'development' && { stack: err.stack })
  };

  // Handle Sequelize Validation Errors
  if (err instanceof ValidationError) {
    statusCode = 422;
    response = {
      success: false,
      error: 'Validation Error',
      message: 'One or more fields failed validation',
      details: err.errors.map(e => ({
        field: e.path,
        message: e.message,
        type: e.type,
        value: e.value
      }))
    };
  }

  // Handle Unique Constraint Errors
  if (err instanceof UniqueConstraintError) {
    statusCode = 409;
    const fields = err.errors.map(e => e.path);
    response = {
      success: false,
      error: 'Duplicate Entry',
      message: `A record with this ${fields.join(', ')} already exists`,
      fields: fields
    };
  }

  // Handle Foreign Key Constraint Errors
  if (err instanceof ForeignKeyConstraintError) {
    statusCode = 400;
    response = {
      success: false,
      error: 'Reference Error',
      message: 'The referenced record does not exist or cannot be deleted due to existing references'
    };
  }

  // Handle Sequelize Database Errors
  if (err instanceof DatabaseError) {
    statusCode = 500;
    response = {
      success: false,
      error: 'Database Error',
      message: process.env.NODE_ENV === 'production'
        ? 'A database error occurred'
        : err.message
    };
  }

  // Handle Joi Validation Errors
  if (err.isJoi) {
    statusCode = 400;
    response = {
      success: false,
      error: 'Validation Error',
      message: 'Request validation failed',
      details: err.details.map(detail => ({
        field: detail.path.join('.'),
        message: detail.message.replace(/"/g, ''),
        type: detail.type
      }))
    };
  }

  // Handle Multer Errors
  if (err.code === 'LIMIT_FILE_SIZE') {
    statusCode = 413;
    response = {
      success: false,
      error: 'File Too Large',
      message: 'The uploaded file exceeds the maximum allowed size (10MB)'
    };
  }

  if (err.code === 'LIMIT_UNEXPECTED_FILE') {
    statusCode = 400;
    response = {
      success: false,
      error: 'Unexpected File',
      message: 'Unexpected file field in upload'
    };
  }

  // Handle JWT Errors
  if (err.name === 'JsonWebTokenError') {
    statusCode = 401;
    response = {
      success: false,
      error: 'Invalid Token',
      message: 'The provided token is invalid'
    };
  }

  if (err.name === 'TokenExpiredError') {
    statusCode = 401;
    response = {
      success: false,
      error: 'Token Expired',
      message: 'The provided token has expired',
      code: 'TOKEN_EXPIRED'
    };
  }

  // Handle CORS errors
  if (err.message === 'Not allowed by CORS') {
    statusCode = 403;
    response = {
      success: false,
      error: 'CORS Error',
      message: 'This origin is not allowed to access the API'
    };
  }

  // Handle SyntaxError (malformed JSON)
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    statusCode = 400;
    response = {
      success: false,
      error: 'Malformed JSON',
      message: 'The request body contains invalid JSON'
    };
  }

  // Send response
  res.status(statusCode).json(response);
};

module.exports = errorHandler;
