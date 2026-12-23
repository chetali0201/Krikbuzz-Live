const mongoose = require('mongoose');

const chatMessageSchema = new mongoose.Schema(
  {
    matchId: { type: String, required: true, index: true },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    userName: { type: String, required: true },
    text: { type: String, required: true, maxlength: 300 },
    moderationStatus: {
      type: String,
      enum: ['approved', 'rejected'],
      default: 'approved',
      index: true,
    },
    moderationReason: { type: String, default: null },
    moderationSource: {
      type: String,
      enum: ['gemini', 'fallback'],
      default: 'fallback',
    },
  },
  { timestamps: true }
);

chatMessageSchema.index({ matchId: 1, moderationStatus: 1, createdAt: -1 });

module.exports = mongoose.model('ChatMessage', chatMessageSchema);
