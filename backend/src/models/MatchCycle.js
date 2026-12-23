const mongoose = require('mongoose');

const matchCycleSchema = new mongoose.Schema(
  {
    matchId: { type: String, required: true, index: true },
    cycle: { type: Number, required: true },
    teams: {
      teamA: { type: String, required: true },
      teamB: { type: String, required: true },
    },
    status: {
      type: String,
      enum: ['live', 'completed'],
      default: 'live',
    },
    winner: { type: String, default: null },
    resultText: { type: String, default: null },
    innings1Summary: {
      teamCode: String,
      teamName: String,
      runs: Number,
      wickets: Number,
      overs: String,
      runRate: String,
    },
    innings2Summary: {
      teamCode: String,
      teamName: String,
      runs: Number,
      wickets: Number,
      overs: String,
      runRate: String,
    },
    startedAt: { type: Date, default: Date.now },
    endedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

matchCycleSchema.index({ matchId: 1, cycle: 1 }, { unique: true });

module.exports = mongoose.model('MatchCycle', matchCycleSchema);
