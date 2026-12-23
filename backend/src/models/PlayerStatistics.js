const mongoose = require('mongoose');

const playerStatisticsSchema = new mongoose.Schema(
  {
    matchId: { type: String, required: true, index: true },
    cycle: { type: Number, required: true },
    inningsNumber: { type: Number, required: true, enum: [1, 2] },
    teamCode: { type: String, required: true },
    teamName: { type: String, required: true },
    playerName: { type: String, required: true },
    role: { type: String, default: 'player' },
    battingOrder: { type: Number, default: 99 },
    // Batting
    hasBatted: { type: Boolean, default: false },
    runs: { type: Number, default: 0 },
    ballsFaced: { type: Number, default: 0 },
    fours: { type: Number, default: 0 },
    sixes: { type: Number, default: 0 },
    isOut: { type: Boolean, default: false },
    dismissalText: { type: String, default: '' },
    isBatting: { type: Boolean, default: false },
    // Bowling
    hasBowled: { type: Boolean, default: false },
    oversBalls: { type: Number, default: 0 },
    runsConceded: { type: Number, default: 0 },
    wickets: { type: Number, default: 0 },
    wides: { type: Number, default: 0 },
    noBalls: { type: Number, default: 0 },
    dotBalls: { type: Number, default: 0 },
    isBowling: { type: Boolean, default: false },
  },
  { timestamps: true }
);

playerStatisticsSchema.index(
  { matchId: 1, cycle: 1, inningsNumber: 1, playerName: 1 },
  { unique: true }
);
playerStatisticsSchema.index({ matchId: 1, cycle: 1, inningsNumber: 1, runs: -1 });
playerStatisticsSchema.index({ matchId: 1, cycle: 1, inningsNumber: 1, wickets: -1 });

module.exports = mongoose.model('PlayerStatistics', playerStatisticsSchema);
