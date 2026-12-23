const express = require('express');
const {
  listMatches,
  getMatchById,
  getBallsSince,
  getPredictions,
  createPrediction,
  getMatchLeaderboard,
  getChatHistory,
  postChatMessage,
  askMatch,
  simulateDelivery,
} = require('../controllers/matchController');
const { authenticate, optionalAuth, requireRole } = require('../middleware/auth');
const { askLimiter, createChatRateLimiter } = require('../middleware/rateLimiter');

const router = express.Router();
const chatRateLimiter = createChatRateLimiter();

router.get('/', listMatches);
router.get('/:id', getMatchById);
router.get('/:id/balls', getBallsSince);

router.get('/:id/predictions', optionalAuth, getPredictions);
router.post('/:id/predictions', authenticate, createPrediction);

router.get('/:id/leaderboard', getMatchLeaderboard);

router.get('/:id/chat', getChatHistory);
router.post('/:id/chat', authenticate, chatRateLimiter, postChatMessage);

router.post('/:id/ask', askLimiter, askMatch);

// Strictly admin-only manual simulation endpoint
router.post('/:id/simulate', authenticate, requireRole('admin'), simulateDelivery);

module.exports = router;
