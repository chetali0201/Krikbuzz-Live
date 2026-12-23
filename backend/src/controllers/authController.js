const bcrypt = require('bcryptjs');
const { User, Prediction } = require('../models');
const { signToken, serializeUser } = require('../services/authService');
const { isValidEmail, sanitizeText, safeErrorResponse } = require('../utils/validation');

async function signup(req, res, next) {
  try {
    const rawEmail = req.body && req.body.email;
    const rawPassword = req.body && req.body.password;
    const rawName = req.body && req.body.name;

    const email = typeof rawEmail === 'string' ? rawEmail.trim().toLowerCase() : '';
    const password = typeof rawPassword === 'string' ? rawPassword : '';
    const name = sanitizeText(rawName);

    if (!isValidEmail(email)) {
      return safeErrorResponse(res, 400, 'Please provide a valid email address.', 'INVALID_EMAIL');
    }
    if (password.length < 8 || password.length > 128) {
      return safeErrorResponse(
        res,
        400,
        'Password must be between 8 and 128 characters.',
        'INVALID_PASSWORD'
      );
    }
    if (name.length < 2 || name.length > 60) {
      return safeErrorResponse(
        res,
        400,
        'Name must be between 2 and 60 characters.',
        'INVALID_NAME'
      );
    }

    const existing = await User.findOne({ email });
    if (existing) {
      return safeErrorResponse(
        res,
        409,
        'An account with this email already exists.',
        'EMAIL_EXISTS'
      );
    }

    const passwordHash = await bcrypt.hash(password, 10);

    // Explicitly enforce 'fan' role regardless of any client-supplied field
    const user = await User.create({
      name,
      email,
      passwordHash,
      role: 'fan',
    });

    const token = signToken(user);
    return res.status(201).json({
      token,
      user: {
        id: String(user._id),
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (err) {
    if (err && err.code === 11000) {
      return safeErrorResponse(
        res,
        409,
        'An account with this email already exists.',
        'EMAIL_EXISTS'
      );
    }
    return next(err);
  }
}

async function login(req, res, next) {
  try {
    const rawEmail = req.body && req.body.email;
    const rawPassword = req.body && req.body.password;

    const email = typeof rawEmail === 'string' ? rawEmail.trim().toLowerCase() : '';
    const password = typeof rawPassword === 'string' ? rawPassword : '';

    if (!email || !password) {
      return safeErrorResponse(res, 400, 'Email and password are required.', 'MISSING_CREDENTIALS');
    }

    const user = await User.findOne({ email }).select('+passwordHash');
    if (!user) {
      return safeErrorResponse(res, 401, 'Invalid email or password.', 'INVALID_CREDENTIALS');
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      return safeErrorResponse(res, 401, 'Invalid email or password.', 'INVALID_CREDENTIALS');
    }

    const token = signToken(user);
    return res.status(200).json({
      token,
      user: {
        id: String(user._id),
        name: user.name,
        email: user.email,
        role: user.role,
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function getMe(req, res, next) {
  try {
    const user = req.user;
    const predictions = await Prediction.find({ userId: user._id })
      .sort({ createdAt: -1 })
      .limit(20)
      .lean();

    const accuracy =
      user.totalPredictions > 0
        ? Number(((user.correctPredictions / user.totalPredictions) * 100).toFixed(1))
        : 0;

    return res.status(200).json({
      user: {
        ...serializeUser(user),
        accuracy,
        createdAt: user.createdAt,
      },
      recentPredictions: predictions,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  signup,
  login,
  getMe,
};
