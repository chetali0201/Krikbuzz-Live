const mongoose = require('mongoose');

const predictionSchema = new mongoose.Schema(
  {
    matchId: { type: String, required: true, index: true },
    cycle: { type: Number, required: true },
    innings: { type: Number, required: true, enum: [1, 2] },
    over: { type: Number, required: true, min: 1 },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    userName: { type: String, required: true },
    bucket: {
      type: String,
      enum: ['0-5', '6-10', '11+'],
      required: true,
    },
    status: {
      type: String,
      enum: ['pending', 'scored'],
      default: 'pending',
      index: true,
    },
    actualRuns: { type: Number, default: null },
    actualBucket: { type: String, enum: ['0-5', '6-10', '11+', null], default: null },
    pointsEarned: { type: Number, default: 0 },
    isCorrect: { type: Boolean, default: false },
    scoredAt: { type: Date, default: null },
  },
  { timestamps: true }
);

// Enforce one prediction per user per over per innings per cycle at DB level
predictionSchema.index(
  { matchId: 1, cycle: 1, innings: 1, over: 1, userId: 1 },
  { unique: true }
);
predictionSchema.index({ matchId: 1, cycle: 1, innings: 1, over: 1, status: 1 });

module.exports = mongoose.model('Prediction', predictionSchema);
