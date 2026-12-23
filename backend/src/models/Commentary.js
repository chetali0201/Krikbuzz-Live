const mongoose = require('mongoose');

const commentarySchema = new mongoose.Schema(
  {
    matchId: { type: String, required: true, index: true },
    seq: { type: Number, required: true },
    ballId: { type: mongoose.Schema.Types.ObjectId, ref: 'Ball', default: null },
    text: { type: String, required: true },
    source: {
      type: String,
      enum: ['gemini', 'fallback'],
      required: true,
    },
    model: { type: String, default: null },
  },
  { timestamps: true }
);

commentarySchema.index({ matchId: 1, seq: 1 }, { unique: true });

module.exports = mongoose.model('Commentary', commentarySchema);
