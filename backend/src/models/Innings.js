const mongoose = require('mongoose');

const inningsSchema = new mongoose.Schema(
  {
    matchId: { type: String, required: true, index: true },
    cycle: { type: Number, required: true },
    inningsNumber: { type: Number, required: true, enum: [1, 2] },
    battingTeamCode: { type: String, required: true },
    battingTeamName: { type: String, required: true },
    bowlingTeamCode: { type: String, required: true },
    bowlingTeamName: { type: String, required: true },
    runs: { type: Number, default: 0 },
    wickets: { type: Number, default: 0 },
    legalBalls: { type: Number, default: 0 },
    overs: { type: String, default: '0.0' },
    runRate: { type: String, default: '0.00' },
    extras: { type: Number, default: 0 },
    wides: { type: Number, default: 0 },
    noBalls: { type: Number, default: 0 },
    target: { type: Number, default: null },
    status: {
      type: String,
      enum: ['live', 'completed'],
      default: 'live',
    },
    highlights: { type: [String], default: [] },
    highlightsSource: { type: String, enum: ['gemini', 'fallback', null], default: null },
    startedAt: { type: Date, default: Date.now },
    endedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

inningsSchema.index({ matchId: 1, cycle: 1, inningsNumber: 1 }, { unique: true });

module.exports = mongoose.model('Innings', inningsSchema);
