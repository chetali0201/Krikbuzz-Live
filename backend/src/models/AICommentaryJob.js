const mongoose = require('mongoose');

const aiCommentaryJobSchema = new mongoose.Schema(
  {
    matchId: { type: String, required: true, index: true },
    seq: { type: Number, required: true },
    status: {
      type: String,
      enum: ['pending', 'processing', 'completed', 'failed'],
      default: 'pending',
      index: true,
    },
    attempts: { type: Number, default: 0 },
    maxAttempts: { type: Number, default: 3 },
    lastError: { type: String, default: null },
    nextRunAt: { type: Date, default: Date.now, index: true },
    completedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

aiCommentaryJobSchema.index({ matchId: 1, seq: 1 }, { unique: true });
aiCommentaryJobSchema.index({ status: 1, nextRunAt: 1 });

module.exports = mongoose.model('AICommentaryJob', aiCommentaryJobSchema);
