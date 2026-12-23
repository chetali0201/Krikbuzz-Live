const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

const parsePositiveInt = (value, fallback) => {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
};

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
  port: parsePositiveInt(process.env.PORT, 5000),
  corsOrigins: (process.env.CORS_ORIGIN || 'http://localhost:5173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/krikbuzz_live',
  jwtSecret: process.env.JWT_SECRET || (process.env.NODE_ENV === 'production' ? '' : 'dev-insecure-jwt-secret-change-in-production'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  adminEmail: process.env.ADMIN_EMAIL ? process.env.ADMIN_EMAIL.trim().toLowerCase() : '',
  adminPassword: process.env.ADMIN_PASSWORD || '',
  adminName: process.env.ADMIN_NAME || 'Match Admin',
  demoMatchId: process.env.DEMO_MATCH_ID || 'demo',
  simulatorEnabled: process.env.SIMULATOR_ENABLED !== 'false',
  simulatorIntervalMs: parsePositiveInt(process.env.SIMULATOR_INTERVAL_MS, 3000),
  matchMaxOvers: parsePositiveInt(process.env.MATCH_MAX_OVERS, 5),
  geminiApiKey: process.env.GEMINI_API_KEY || '',
  geminiModel: process.env.GEMINI_MODEL || 'gemini-2.0-flash',
  redisUrl: process.env.REDIS_URL || '',
  chatRateLimitMax: parsePositiveInt(process.env.CHAT_RATE_LIMIT_MAX, 5),
  chatRateLimitWindowMs: parsePositiveInt(process.env.CHAT_RATE_LIMIT_WINDOW_MS, 10000),
};

if (env.isProd && !env.jwtSecret) {
  throw new Error('JWT_SECRET environment variable must be set in production.');
}

module.exports = env;
