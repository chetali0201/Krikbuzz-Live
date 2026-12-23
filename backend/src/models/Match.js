const mongoose = require('mongoose');

const teamSummarySchema = new mongoose.Schema(
  {
    code: { type: String, required: true },
    name: { type: String, required: true },
    shortName: { type: String, required: true },
    color: { type: String, default: '#3b82f6' },
  },
  { _id: false }
);

const batterStateSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    runs: { type: Number, default: 0 },
    ballsFaced: { type: Number, default: 0 },
    fours: { type: Number, default: 0 },
    sixes: { type: Number, default: 0 },
    onStrike: { type: Boolean, default: false },
  },
  { _id: false }
);

const bowlerStateSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    oversBalls: { type: Number, default: 0 },
    overs: { type: String, default: '0.0' },
    runsConceded: { type: Number, default: 0 },
    wickets: { type: Number, default: 0 },
  },
  { _id: false }
);

const inningsSnapshotSchema = new mongoose.Schema(
  {
    battingTeamCode: { type: String, default: '' },
    battingTeamName: { type: String, default: '' },
    bowlingTeamCode: { type: String, default: '' },
    runs: { type: Number, default: 0 },
    wickets: { type: Number, default: 0 },
    legalBalls: { type: Number, default: 0 },
    overs: { type: String, default: '0.0' },
    runRate: { type: String, default: '0.00' },
    extras: { type: Number, default: 0 },
    status: { type: String, enum: ['upcoming', 'live', 'completed'], default: 'upcoming' },
    highlights: { type: [String], default: [] },
  },
  { _id: false }
);

const matchSchema = new mongoose.Schema(
  {
    matchId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    title: { type: String, required: true },
    venue: { type: String, default: 'Krikbuzz Arena, Bengaluru' },
    format: { type: String, default: 'T5 Live' },
    status: {
      type: String,
      enum: ['live', 'innings_break', 'completed'],
      default: 'live',
      index: true,
    },
    isAlwaysLive: { type: Boolean, default: true },
    maxOvers: { type: Number, default: 5 },
    teams: {
      teamA: { type: teamSummarySchema, required: true },
      teamB: { type: teamSummarySchema, required: true },
    },
    currentCycle: { type: Number, default: 1 },
    currentInnings: { type: Number, default: 1, enum: [1, 2] },
    lastSeq: { type: Number, default: 0 },
    battingTeamCode: { type: String, required: true },
    bowlingTeamCode: { type: String, required: true },
    runs: { type: Number, default: 0 },
    wickets: { type: Number, default: 0 },
    legalBalls: { type: Number, default: 0 },
    overs: { type: String, default: '0.0' },
    runRate: { type: String, default: '0.00' },
    extras: { type: Number, default: 0 },
    target: { type: Number, default: null },
    lastStartedOver: { type: Number, default: 0 },
    strikerIndex: { type: Number, default: 0 },
    nonStrikerIndex: { type: Number, default: 1 },
    nextBatterIndex: { type: Number, default: 2 },
    currentBowlerIndex: { type: Number, default: 0 },
    previousBowlerIndex: { type: Number, default: -1 },
    currentBatters: { type: [batterStateSchema], default: [] },
    currentBowler: { type: bowlerStateSchema, default: null },
    innings1: { type: inningsSnapshotSchema, default: () => ({}) },
    innings2: { type: inningsSnapshotSchema, default: () => ({}) },
    lastResult: { type: String, default: null },
    simulatorRunning: { type: Boolean, default: false },
    simulatorInstanceId: { type: String, default: null },
    simulatorLeaseUntil: { type: Date, default: null },
    lastBallAt: { type: Date, default: null },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Match', matchSchema);
