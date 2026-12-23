const rateLimit = require('express-rate-limit');
const env = require('../config/env');
const { safeErrorResponse } = require('../utils/validation');

// Global API limiter (generous for automated tests & live dashboards)
const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 600,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
  message: { error: 'Too many requests. Please slow down.', code: 'RATE_LIMITED' },
});

// Ask-the-match limiter
const askLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
  message: { error: 'Too many AI questions. Please wait a moment.', code: 'RATE_LIMITED' },
});

// Strict per-user sliding window limiter for chat: 5 messages per 10 seconds
const chatBuckets = new Map();

function createChatRateLimiter({
  maxMessages = env.chatRateLimitMax,
  windowMs = env.chatRateLimitWindowMs,
} = {}) {
  return (req, res, next) => {
    const key = req.user ? String(req.user._id) : req.ip || 'anonymous';
    const now = Date.now();
    const cutoff = now - windowMs;
    const timestamps = (chatBuckets.get(key) || []).filter((ts) => ts > cutoff);

    if (timestamps.length >= maxMessages) {
      const retryAfterSec = Math.max(1, Math.ceil((timestamps[0] + windowMs - now) / 1000));
      res.setHeader('Retry-After', String(retryAfterSec));
      return safeErrorResponse(
        res,
        429,
        `Rate limit exceeded. Maximum ${maxMessages} messages per ${Math.round(windowMs / 1000)} seconds.`,
        'CHAT_RATE_LIMIT'
      );
    }

    timestamps.push(now);
    chatBuckets.set(key, timestamps);
    return next();
  };
}

// Periodic cleanup of stale entries
const cleanupTimer = setInterval(() => {
  const cutoff = Date.now() - Math.max(env.chatRateLimitWindowMs, 60000);
  for (const [key, timestamps] of chatBuckets.entries()) {
    const fresh = timestamps.filter((ts) => ts > cutoff);
    if (fresh.length === 0) chatBuckets.delete(key);
    else chatBuckets.set(key, fresh);
  }
}, 60000);
if (cleanupTimer.unref) cleanupTimer.unref();

function resetChatRateLimits() {
  chatBuckets.clear();
}

module.exports = {
  apiLimiter,
  askLimiter,
  createChatRateLimiter,
  resetChatRateLimits,
};
