const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { User } = require('../models');

function signToken(user) {
  return jwt.sign(
    {
      sub: String(user._id),
      role: user.role,
      name: user.name,
    },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
}

function serializeUser(user) {
  return {
    id: String(user._id),
    name: user.name,
    email: user.email,
    role: user.role,
    totalPoints: user.totalPoints || 0,
    correctPredictions: user.correctPredictions || 0,
    totalPredictions: user.totalPredictions || 0,
  };
}

async function seedAdminFromEnv() {
  if (!env.adminEmail || !env.adminPassword) {
    return null;
  }

  const existing = await User.findOne({ email: env.adminEmail });
  if (existing) {
    if (existing.role !== 'admin') {
      existing.role = 'admin';
      await existing.save();
    }
    return existing;
  }

  const passwordHash = await bcrypt.hash(env.adminPassword, 10);
  const admin = await User.create({
    name: env.adminName || 'Match Admin',
    email: env.adminEmail,
    passwordHash,
    role: 'admin',
  });
  return admin;
}

module.exports = {
  signToken,
  serializeUser,
  seedAdminFromEnv,
};
