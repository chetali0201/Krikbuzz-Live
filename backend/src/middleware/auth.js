const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { User } = require('../models');
const { safeErrorResponse } = require('../utils/validation');

function extractBearerToken(req) {
  const header = req.headers.authorization || '';
  if (!header.startsWith('Bearer ')) return null;
  return header.slice(7).trim() || null;
}

async function authenticate(req, res, next) {
  try {
    const token = extractBearerToken(req);
    if (!token) {
      return safeErrorResponse(res, 401, 'Authentication required.', 'AUTH_REQUIRED');
    }

    const decoded = jwt.verify(token, env.jwtSecret);
    if (!decoded || !decoded.sub) {
      return safeErrorResponse(res, 401, 'Invalid authentication token.', 'INVALID_TOKEN');
    }

    const user = await User.findById(decoded.sub);
    if (!user) {
      return safeErrorResponse(res, 401, 'User account not found.', 'USER_NOT_FOUND');
    }

    req.user = user;
    return next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return safeErrorResponse(res, 401, 'Authentication token expired.', 'TOKEN_EXPIRED');
    }
    return safeErrorResponse(res, 401, 'Invalid authentication token.', 'INVALID_TOKEN');
  }
}

async function optionalAuth(req, _res, next) {
  try {
    const token = extractBearerToken(req);
    if (!token) return next();
    const decoded = jwt.verify(token, env.jwtSecret);
    if (decoded && decoded.sub) {
      const user = await User.findById(decoded.sub);
      if (user) req.user = user;
    }
  } catch (_err) {
    // Ignore invalid optional token and continue as guest
  }
  return next();
}

function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return safeErrorResponse(res, 401, 'Authentication required.', 'AUTH_REQUIRED');
    }
    if (!allowedRoles.includes(req.user.role)) {
      return safeErrorResponse(
        res,
        403,
        'You do not have permission to perform this action.',
        'FORBIDDEN'
      );
    }
    return next();
  };
}

module.exports = {
  authenticate,
  optionalAuth,
  requireRole,
};
