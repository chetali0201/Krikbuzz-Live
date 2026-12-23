/**
 * Pure cricket arithmetic and formatting utilities.
 * Overs follow cricket notation (e.g. 1.5 + 1 legal ball = 2.0), never decimal math.
 */

function legalBallsToOvers(legalBalls) {
  const safeBalls = Math.max(0, Math.floor(Number(legalBalls) || 0));
  const completedOvers = Math.floor(safeBalls / 6);
  const ballsInOver = safeBalls % 6;
  return `${completedOvers}.${ballsInOver}`;
}

function legalBallsToOversFloat(legalBalls) {
  const safeBalls = Math.max(0, Math.floor(Number(legalBalls) || 0));
  return safeBalls / 6;
}

function calculateRunRate(runs, legalBalls) {
  const safeRuns = Math.max(0, Number(runs) || 0);
  const safeBalls = Math.max(0, Math.floor(Number(legalBalls) || 0));
  if (safeBalls === 0) return '0.00';
  return ((safeRuns * 6) / safeBalls).toFixed(2);
}

function calculateStrikeRate(runs, ballsFaced) {
  const safeRuns = Math.max(0, Number(runs) || 0);
  const safeBalls = Math.max(0, Math.floor(Number(ballsFaced) || 0));
  if (safeBalls === 0) return '0.00';
  return ((safeRuns * 100) / safeBalls).toFixed(2);
}

function calculateEconomy(runsConceded, oversBalls) {
  const safeRuns = Math.max(0, Number(runsConceded) || 0);
  const safeBalls = Math.max(0, Math.floor(Number(oversBalls) || 0));
  if (safeBalls === 0) return '0.00';
  return ((safeRuns * 6) / safeBalls).toFixed(2);
}

function getBucketForRuns(runs) {
  const safeRuns = Math.max(0, Number(runs) || 0);
  if (safeRuns <= 5) return '0-5';
  if (safeRuns <= 10) return '6-10';
  return '11+';
}

const BUCKETS = ['0-5', '6-10', '11+'];

function calculatePredictionPoints(predictedBucket, actualRuns) {
  const actualBucket = getBucketForRuns(actualRuns);
  const predictedIdx = BUCKETS.indexOf(predictedBucket);
  const actualIdx = BUCKETS.indexOf(actualBucket);

  if (predictedIdx === -1 || actualIdx === -1) {
    return { actualBucket, pointsEarned: 0, isCorrect: false };
  }

  const diff = Math.abs(predictedIdx - actualIdx);
  if (diff === 0) {
    return { actualBucket, pointsEarned: 10, isCorrect: true };
  }
  if (diff === 1) {
    return { actualBucket, pointsEarned: 3, isCorrect: false };
  }
  return { actualBucket, pointsEarned: 0, isCorrect: false };
}

function formatBallBadge(ball) {
  if (ball.isWicket) return 'W';
  if (ball.extraType === 'wide') {
    return ball.totalRuns > 1 ? `${ball.totalRuns}Wd` : 'Wd';
  }
  if (ball.extraType === 'noball') {
    return ball.runsOffBat > 0 ? `${ball.totalRuns}Nb` : 'Nb';
  }
  return String(ball.totalRuns);
}

module.exports = {
  BUCKETS,
  legalBallsToOvers,
  legalBallsToOversFloat,
  calculateRunRate,
  calculateStrikeRate,
  calculateEconomy,
  getBucketForRuns,
  calculatePredictionPoints,
  formatBallBadge,
};
