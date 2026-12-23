const { Prediction, User, Ball } = require('../models');
const { calculatePredictionPoints, getBucketForRuns } = require('../utils/cricket');

async function getLeaderboard(limit = 50) {
  const users = await User.find({
    $or: [{ totalPredictions: { $gt: 0 } }, { totalPoints: { $gt: 0 } }],
  })
    .sort({ totalPoints: -1, correctPredictions: -1, totalPredictions: 1, name: 1 })
    .limit(limit)
    .lean();

  // If nobody has scored yet, still return an empty leaderboard gracefully
  return users.map((user, index) => {
    const totalPredictions = user.totalPredictions || 0;
    const correctPredictions = user.correctPredictions || 0;
    const accuracy =
      totalPredictions > 0
        ? Number(((correctPredictions / totalPredictions) * 100).toFixed(1))
        : 0;

    return {
      rank: index + 1,
      userId: String(user._id),
      name: user.name,
      totalPoints: user.totalPoints || 0,
      correctPredictions,
      totalPredictions,
      accuracy,
    };
  });
}

/**
 * Determine whether a target over is open for predictions.
 * An over is locked as soon as any delivery in that over has been bowled,
 * or if the match has moved past that innings/over.
 */
function isOverOpenForPrediction(match, innings, over) {
  if (!Number.isInteger(innings) || (innings !== 1 && innings !== 2)) {
    return { open: false, reason: 'Innings must be 1 or 2.' };
  }
  if (!Number.isInteger(over) || over < 1 || over > match.maxOvers) {
    return { open: false, reason: `Over must be between 1 and ${match.maxOvers}.` };
  }

  if (innings < match.currentInnings) {
    return { open: false, reason: `Innings ${innings} has already completed.` };
  }

  if (innings > match.currentInnings) {
    return { open: true, reason: null };
  }

  // Same innings: check if target over has already started
  const startedOver = Math.max(
    match.lastStartedOver || 0,
    match.legalBalls > 0 ? Math.floor((match.legalBalls - 1) / 6) + 1 : 0
  );

  if (over <= startedOver) {
    return { open: false, reason: `Over ${over} has already started and predictions are locked.` };
  }

  return { open: true, reason: null };
}

function getNextOpenOver(match) {
  const startedOver = Math.max(
    match.lastStartedOver || 0,
    match.legalBalls > 0 ? Math.floor((match.legalBalls - 1) / 6) + 1 : 0
  );

  if (startedOver < match.maxOvers) {
    return {
      cycle: match.currentCycle,
      innings: match.currentInnings,
      over: startedOver + 1,
    };
  }

  if (match.currentInnings === 1) {
    return {
      cycle: match.currentCycle,
      innings: 2,
      over: 1,
    };
  }

  return {
    cycle: match.currentCycle + 1,
    innings: 1,
    over: 1,
  };
}

/**
 * Atomically score all pending predictions for a completed over.
 * Prevents duplicate scoring via conditional status update ('pending' -> 'scored').
 */
async function scoreCompletedOver({ matchId, cycle, innings, over, wsHub = null }) {
  const overBalls = await Ball.find({ matchId, cycle, innings, over }).lean();
  const actualRuns = overBalls.reduce((sum, b) => sum + (b.totalRuns || 0), 0);
  const actualBucket = getBucketForRuns(actualRuns);

  const pendingPredictions = await Prediction.find({
    matchId,
    cycle,
    innings,
    over,
    status: 'pending',
  }).lean();

  let scoredCount = 0;
  const now = new Date();

  for (const pred of pendingPredictions) {
    const { pointsEarned, isCorrect } = calculatePredictionPoints(pred.bucket, actualRuns);

    // Atomic transition ensures a prediction can NEVER be scored twice
    const updated = await Prediction.findOneAndUpdate(
      { _id: pred._id, status: 'pending' },
      {
        $set: {
          status: 'scored',
          actualRuns,
          actualBucket,
          pointsEarned,
          isCorrect,
          scoredAt: now,
        },
      },
      { new: true }
    );

    if (!updated) continue;

    scoredCount += 1;
    await User.findByIdAndUpdate(pred.userId, {
      $inc: {
        totalPoints: pointsEarned,
        correctPredictions: isCorrect ? 1 : 0,
        totalPredictions: 1,
      },
    });
  }

  if (scoredCount > 0 && wsHub) {
    const leaderboard = await getLeaderboard(50);
    wsHub.broadcastEvent(matchId, {
      type: 'prediction_scored',
      matchId,
      cycle,
      innings,
      over,
      actualRuns,
      actualBucket,
      scoredCount,
      leaderboard,
    });
    wsHub.broadcastEvent(matchId, {
      type: 'leaderboard',
      matchId,
      leaderboard,
    });
  }

  return { actualRuns, actualBucket, scoredCount };
}

module.exports = {
  getLeaderboard,
  isOverOpenForPrediction,
  getNextOpenOver,
  scoreCompletedOver,
};
