const mongoose = require('mongoose');

const ballSchema = new mongoose.Schema(
  {
    matchId: { type: String, required: true, index: true },
    seq: { type: Number, required: true },
    cycle: { type: Number, required: true },
    innings: { type: Number, required: true, enum: [1, 2] },
    over: { type: Number, required: true }, // 1-indexed over number (1..maxOvers)
    ballInOver: { type: Number, required: true }, // 1..6 for legal balls (or current count for extras)
    battingTeamCode: { type: String, required: true },
    bowlingTeamCode: { type: String, required: true },
    batter: { type: String, required: true },
    nonStriker: { type: String, required: true },
    bowler: { type: String, required: true },
    runsOffBat: { type: Number, default: 0 },
    extras: { type: Number, default: 0 },
    extraType: {
      type: String,
      enum: ['none', 'wide', 'noball'],
      default: 'none',
    },
    totalRuns: { type: Number, required: true },
    isLegal: { type: Boolean, required: true },
    isBoundary: { type: Boolean, default: false },
    isWicket: { type: Boolean, default: false },
    wicketType: { type: String, default: null },
    dismissedBatter: { type: String, default: null },
    badge: { type: String, required: true },
    scoreAfter: { type: Number, required: true },
    wicketsAfter: { type: Number, required: true },
    legalBallsAfter: { type: Number, required: true },
    oversAfter: { type: String, required: true },
    runRateAfter: { type: String, required: true },
    eventSummary: { type: String, required: true },
    commentary: { type: String, default: null },
    commentarySource: {
      type: String,
      enum: ['gemini', 'fallback', 'pending'],
      default: 'pending',
    },
    timestamp: { type: Date, default: Date.now, index: true },
  },
  { timestamps: false }
);

ballSchema.index({ matchId: 1, seq: 1 }, { unique: true });
ballSchema.index({ matchId: 1, cycle: 1, innings: 1, over: 1 });

module.exports = mongoose.model('Ball', ballSchema);
