const {
  Match,
  User,
  Ball,
  Prediction,
  ChatMessage,
  MatchCycle,
} = require('../models');
const { matchSimulator } = require('../simulator/matchSimulator');
const { wsHub } = require('../websocket/wsHub');
const { commentaryQueue } = require('../jobs/commentaryQueue');

async function getAdminOverview(_req, res, next) {
  try {
    const [
      match,
      userCount,
      ballCount,
      predictionTotal,
      predictionPending,
      predictionScored,
      chatApproved,
      chatRejected,
      cycleCount,
      queueStats,
    ] = await Promise.all([
      Match.findOne({ matchId: matchSimulator.matchId }).lean(),
      User.countDocuments(),
      Ball.countDocuments({ matchId: matchSimulator.matchId }),
      Prediction.countDocuments(),
      Prediction.countDocuments({ status: 'pending' }),
      Prediction.countDocuments({ status: 'scored' }),
      ChatMessage.countDocuments({ moderationStatus: 'approved' }),
      ChatMessage.countDocuments({ moderationStatus: 'rejected' }),
      MatchCycle.countDocuments({ matchId: matchSimulator.matchId }),
      commentaryQueue.getStats(),
    ]);

    return res.status(200).json({
      match,
      simulator: matchSimulator.getStatus(),
      websocket: wsHub.getStatus(),
      aiQueue: queueStats,
      stats: {
        users: userCount,
        balls: ballCount,
        cycles: cycleCount,
        predictions: {
          total: predictionTotal,
          pending: predictionPending,
          scored: predictionScored,
        },
        chat: {
          approved: chatApproved,
          rejected: chatRejected,
        },
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function listUsers(_req, res, next) {
  try {
    const users = await User.find()
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    return res.status(200).json({
      users: users.map((u) => ({
        id: String(u._id),
        name: u.name,
        email: u.email,
        role: u.role,
        totalPoints: u.totalPoints || 0,
        correctPredictions: u.correctPredictions || 0,
        totalPredictions: u.totalPredictions || 0,
        createdAt: u.createdAt,
      })),
    });
  } catch (err) {
    return next(err);
  }
}

async function listPredictions(_req, res, next) {
  try {
    const predictions = await Prediction.find()
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    return res.status(200).json({ predictions });
  } catch (err) {
    return next(err);
  }
}

async function listChatModeration(_req, res, next) {
  try {
    const messages = await ChatMessage.find()
      .sort({ createdAt: -1 })
      .limit(100)
      .lean();

    return res.status(200).json({
      messages: messages.map((m) => ({
        id: String(m._id),
        matchId: m.matchId,
        userName: m.userName,
        text: m.text,
        moderationStatus: m.moderationStatus,
        moderationReason: m.moderationReason,
        moderationSource: m.moderationSource,
        createdAt: m.createdAt,
      })),
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getAdminOverview,
  listUsers,
  listPredictions,
  listChatModeration,
};
