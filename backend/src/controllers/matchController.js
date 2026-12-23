const {
  Match,
  Ball,
  Innings,
  PlayerStatistics,
  MatchCycle,
  Prediction,
  ChatMessage,
} = require('../models');
const {
  calculateStrikeRate,
  calculateEconomy,
  legalBallsToOvers,
  BUCKETS,
} = require('../utils/cricket');
const { sanitizeText, safeErrorResponse } = require('../utils/validation');
const {
  getLeaderboard,
  isOverOpenForPrediction,
  getNextOpenOver,
} = require('../services/predictionService');
const { moderateChatMessage } = require('../services/geminiService');
const { answerMatchQuestion } = require('../services/matchFactsService');
const { matchSimulator } = require('../simulator/matchSimulator');
const { wsHub } = require('../websocket/wsHub');

function formatBatterStat(doc) {
  return {
    playerName: doc.playerName,
    teamCode: doc.teamCode,
    role: doc.role,
    battingOrder: doc.battingOrder,
    runs: doc.runs,
    ballsFaced: doc.ballsFaced,
    fours: doc.fours,
    sixes: doc.sixes,
    strikeRate: calculateStrikeRate(doc.runs, doc.ballsFaced),
    isOut: doc.isOut,
    dismissalText: doc.dismissalText || (doc.isBatting ? 'not out' : ''),
    isBatting: doc.isBatting,
  };
}

function formatBowlerStat(doc) {
  return {
    playerName: doc.playerName,
    teamCode: doc.teamCode,
    oversBalls: doc.oversBalls,
    overs: legalBallsToOvers(doc.oversBalls),
    runsConceded: doc.runsConceded,
    wickets: doc.wickets,
    wides: doc.wides,
    noBalls: doc.noBalls,
    dotBalls: doc.dotBalls,
    economy: calculateEconomy(doc.runsConceded, doc.oversBalls),
    isBowling: doc.isBowling,
  };
}

async function listMatches(_req, res, next) {
  try {
    await matchSimulator.ensureMatchInitialized();
    const matches = await Match.find().sort({ isAlwaysLive: -1, createdAt: 1 }).lean();

    const formatted = matches.map((m) => ({
      ...m,
      id: m.matchId,
      connectedFans: wsHub.getClientCount(m.matchId),
    }));

    return res.status(200).json({ matches: formatted });
  } catch (err) {
    return next(err);
  }
}

async function getMatchById(req, res, next) {
  try {
    const matchId = sanitizeText(req.params.id);
    let match = await Match.findOne({ matchId }).lean();
    if (!match && matchId === matchSimulator.matchId) {
      await matchSimulator.ensureMatchInitialized(matchId);
      match = await Match.findOne({ matchId }).lean();
    }
    if (!match) {
      return safeErrorResponse(res, 404, 'Match not found.', 'MATCH_NOT_FOUND');
    }

    const [recentBalls, battingDocs, bowlingDocs, inningsDocs, completedCycles] =
      await Promise.all([
        Ball.find({ matchId }).sort({ seq: -1 }).limit(30).lean(),
        PlayerStatistics.find({
          matchId,
          cycle: match.currentCycle,
          hasBatted: true,
        })
          .sort({ inningsNumber: 1, battingOrder: 1 })
          .lean(),
        PlayerStatistics.find({
          matchId,
          cycle: match.currentCycle,
          hasBowled: true,
        })
          .sort({ inningsNumber: 1, wickets: -1, runsConceded: 1 })
          .lean(),
        Innings.find({ matchId, cycle: match.currentCycle }).sort({ inningsNumber: 1 }).lean(),
        MatchCycle.find({ matchId, status: 'completed' }).sort({ cycle: -1 }).limit(5).lean(),
      ]);

    const groupByInnings = (docs, formatter) => ({
      1: docs.filter((d) => d.inningsNumber === 1).map(formatter),
      2: docs.filter((d) => d.inningsNumber === 2).map(formatter),
    });

    return res.status(200).json({
      match: {
        ...match,
        id: match.matchId,
        connectedFans: wsHub.getClientCount(matchId),
      },
      recentBalls: recentBalls.reverse(),
      scorecard: {
        batting: groupByInnings(battingDocs, formatBatterStat),
        bowling: groupByInnings(bowlingDocs, formatBowlerStat),
        innings: inningsDocs,
      },
      completedCycles,
      nextPredictionTarget: getNextOpenOver(match),
    });
  } catch (err) {
    return next(err);
  }
}

async function getBallsSince(req, res, next) {
  try {
    const matchId = sanitizeText(req.params.id);
    const matchExists = await Match.exists({ matchId });
    if (!matchExists) {
      return safeErrorResponse(res, 404, 'Match not found.', 'MATCH_NOT_FOUND');
    }

    const rawSince = req.query.since;
    let since = 0;
    if (rawSince !== undefined && rawSince !== '') {
      const parsed = Number.parseInt(rawSince, 10);
      if (!Number.isFinite(parsed) || parsed < 0) {
        return safeErrorResponse(res, 400, 'Query parameter "since" must be a non-negative integer.', 'INVALID_SINCE');
      }
      since = parsed;
    }

    const balls = await Ball.find({
      matchId,
      seq: { $gt: since },
    })
      .sort({ seq: 1 })
      .lean();

    return res.status(200).json({ balls });
  } catch (err) {
    return next(err);
  }
}

async function getPredictions(req, res, next) {
  try {
    const matchId = sanitizeText(req.params.id);
    const match = await Match.findOne({ matchId }).lean();
    if (!match) {
      return safeErrorResponse(res, 404, 'Match not found.', 'MATCH_NOT_FOUND');
    }

    const nextTarget = getNextOpenOver(match);
    const upcomingOvers = [];

    for (let inn = 1; inn <= 2; inn += 1) {
      for (let over = 1; over <= match.maxOvers; over += 1) {
        const status = isOverOpenForPrediction(match, inn, over);
        upcomingOvers.push({
          cycle: match.currentCycle,
          innings: inn,
          over,
          isOpen: status.open,
          lockReason: status.reason,
        });
      }
    }

    let userPredictions = [];
    if (req.user) {
      userPredictions = await Prediction.find({
        matchId,
        userId: req.user._id,
      })
        .sort({ createdAt: -1 })
        .limit(40)
        .lean();
    }

    return res.status(200).json({
      matchId,
      currentCycle: match.currentCycle,
      currentInnings: match.currentInnings,
      overs: match.overs,
      nextTarget,
      buckets: BUCKETS,
      upcomingOvers,
      predictions: userPredictions,
    });
  } catch (err) {
    return next(err);
  }
}

async function createPrediction(req, res, next) {
  try {
    const matchId = sanitizeText(req.params.id);
    const match = await Match.findOne({ matchId }).lean();
    if (!match) {
      return safeErrorResponse(res, 404, 'Match not found.', 'MATCH_NOT_FOUND');
    }

    const innings = Number(req.body && req.body.innings);
    const over = Number(req.body && req.body.over);
    const bucket = sanitizeText(req.body && req.body.bucket);

    if (!BUCKETS.includes(bucket)) {
      return safeErrorResponse(
        res,
        400,
        `Invalid prediction bucket. Allowed values: ${BUCKETS.join(', ')}.`,
        'INVALID_BUCKET'
      );
    }

    const check = isOverOpenForPrediction(match, innings, over);
    if (!check.open) {
      return safeErrorResponse(res, 409, check.reason, 'PREDICTION_LOCKED');
    }

    const existing = await Prediction.findOne({
      matchId,
      cycle: match.currentCycle,
      innings,
      over,
      userId: req.user._id,
    });
    if (existing) {
      return safeErrorResponse(
        res,
        409,
        'You have already submitted a prediction for this over.',
        'DUPLICATE_PREDICTION'
      );
    }

    const prediction = await Prediction.create({
      matchId,
      cycle: match.currentCycle,
      innings,
      over,
      userId: req.user._id,
      userName: req.user.name,
      bucket,
      status: 'pending',
    });

    return res.status(201).json({
      prediction: {
        id: String(prediction._id),
        matchId: prediction.matchId,
        cycle: prediction.cycle,
        innings: prediction.innings,
        over: prediction.over,
        bucket: prediction.bucket,
        status: prediction.status,
        pointsEarned: prediction.pointsEarned,
        createdAt: prediction.createdAt,
      },
    });
  } catch (err) {
    if (err && err.code === 11000) {
      return safeErrorResponse(
        res,
        409,
        'You have already submitted a prediction for this over.',
        'DUPLICATE_PREDICTION'
      );
    }
    return next(err);
  }
}

async function getMatchLeaderboard(req, res, next) {
  try {
    const matchId = sanitizeText(req.params.id);
    const matchExists = await Match.exists({ matchId });
    if (!matchExists) {
      return safeErrorResponse(res, 404, 'Match not found.', 'MATCH_NOT_FOUND');
    }

    const leaderboard = await getLeaderboard(50);
    return res.status(200).json({ matchId, leaderboard });
  } catch (err) {
    return next(err);
  }
}

async function getChatHistory(req, res, next) {
  try {
    const matchId = sanitizeText(req.params.id);
    const matchExists = await Match.exists({ matchId });
    if (!matchExists) {
      return safeErrorResponse(res, 404, 'Match not found.', 'MATCH_NOT_FOUND');
    }

    const messages = await ChatMessage.find({
      matchId,
      moderationStatus: 'approved',
    })
      .sort({ createdAt: -1 })
      .limit(60)
      .lean();

    return res.status(200).json({
      messages: messages.reverse().map((m) => ({
        id: String(m._id),
        matchId: m.matchId,
        userId: String(m.userId),
        userName: m.userName,
        text: m.text,
        createdAt: m.createdAt,
      })),
    });
  } catch (err) {
    return next(err);
  }
}

async function postChatMessage(req, res, next) {
  try {
    const matchId = sanitizeText(req.params.id);
    const matchExists = await Match.exists({ matchId });
    if (!matchExists) {
      return safeErrorResponse(res, 404, 'Match not found.', 'MATCH_NOT_FOUND');
    }

    const rawText = req.body && req.body.text;
    const text = sanitizeText(rawText);

    if (!text) {
      return safeErrorResponse(res, 400, 'Message text cannot be empty.', 'EMPTY_MESSAGE');
    }
    if (text.length > 300) {
      return safeErrorResponse(
        res,
        400,
        'Message cannot exceed 300 characters.',
        'MESSAGE_TOO_LONG'
      );
    }

    const moderation = await moderateChatMessage(text);
    if (!moderation.approved) {
      // Log rejection internally for admin review; never broadcast or return as approved chat
      await ChatMessage.create({
        matchId,
        userId: req.user._id,
        userName: req.user.name,
        text,
        moderationStatus: 'rejected',
        moderationReason: moderation.reason || 'Content violated moderation policy.',
        moderationSource: moderation.source,
      });

      return safeErrorResponse(
        res,
        422,
        moderation.reason || 'Message rejected by moderation.',
        'MODERATION_REJECTED'
      );
    }

    const saved = await ChatMessage.create({
      matchId,
      userId: req.user._id,
      userName: req.user.name,
      text,
      moderationStatus: 'approved',
      moderationSource: moderation.source,
    });

    const publicMessage = {
      id: String(saved._id),
      matchId: saved.matchId,
      userId: String(saved.userId),
      userName: saved.userName,
      text: saved.text,
      createdAt: saved.createdAt.toISOString(),
    };

    wsHub.broadcastEvent(matchId, {
      type: 'chat',
      matchId,
      message: publicMessage,
    });

    return res.status(201).json({ message: publicMessage });
  } catch (err) {
    return next(err);
  }
}

async function askMatch(req, res, next) {
  try {
    const matchId = sanitizeText(req.params.id);
    const matchExists = await Match.exists({ matchId });
    if (!matchExists) {
      return safeErrorResponse(res, 404, 'Match not found.', 'MATCH_NOT_FOUND');
    }

    const question = sanitizeText(req.body && req.body.question);
    if (!question) {
      return safeErrorResponse(res, 400, 'Question cannot be empty.', 'EMPTY_QUESTION');
    }
    if (question.length > 400) {
      return safeErrorResponse(
        res,
        400,
        'Question cannot exceed 400 characters.',
        'QUESTION_TOO_LONG'
      );
    }

    const result = await answerMatchQuestion(matchId, question);
    return res.status(200).json(result);
  } catch (err) {
    return next(err);
  }
}

async function simulateDelivery(req, res, next) {
  try {
    const matchId = sanitizeText(req.params.id);
    await matchSimulator.ensureMatchInitialized(matchId);
    const result = await matchSimulator.generateDelivery(matchId);
    if (!result) {
      return safeErrorResponse(res, 409, 'Simulator is currently processing another delivery.', 'SIMULATOR_BUSY');
    }

    return res.status(201).json({
      ball: result.ball,
      match: result.match,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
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
};
