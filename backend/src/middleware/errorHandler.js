const env = require('../config/env');
const { safeErrorResponse } = require('../utils/validation');

function notFoundHandler(req, res) {
  return safeErrorResponse(res, 404, `Route not found: ${req.method} ${req.originalUrl}`, 'NOT_FOUND');
}

// eslint-disable-next-line no-unused-vars
function errorHandler(err, _req, res, _next) {
  // MongoDB duplicate key
  if (err && err.code === 11000) {
    return safeErrorResponse(res, 409, 'A record with these unique details already exists.', 'DUPLICATE_KEY');
  }

  // Mongoose validation error
  if (err && err.name === 'ValidationError') {
    const message = Object.values(err.errors)
      .map((e) => e.message)
      .join(', ');
    return safeErrorResponse(res, 400, message || 'Invalid request payload.', 'VALIDATION_ERROR');
  }

  // Invalid ObjectId
  if (err && err.name === 'CastError') {
    return safeErrorResponse(res, 400, 'Invalid resource identifier.', 'INVALID_ID');
  }

  // Malformed JSON body
  if (err && err.type === 'entity.parse.failed') {
    return safeErrorResponse(res, 400, 'Malformed JSON payload.', 'INVALID_JSON');
  }

  const statusCode = err && err.statusCode ? err.statusCode : 500;
  const message =
    statusCode >= 500 && env.isProd
      ? 'An internal server error occurred.'
      : err.message || 'An internal server error occurred.';

  if (statusCode >= 500 && !env.isProd && process.env.NODE_ENV !== 'test') {
    console.error('[ServerError]', err.message);
  }

  return safeErrorResponse(res, statusCode, message, err.code);
}

module.exports = {
  notFoundHandler,
  errorHandler,
};
