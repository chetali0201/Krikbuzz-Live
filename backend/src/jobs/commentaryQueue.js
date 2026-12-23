const { AICommentaryJob, Ball, Commentary } = require('../models');
const { generateBallCommentary, buildFallbackCommentary } = require('../services/geminiService');

class CommentaryQueue {
  constructor() {
    this.timer = null;
    this.processing = false;
    this.wsHub = null;
    this.intervalMs = 1500;
    this.batchSize = 5;
  }

  attachWsHub(wsHub) {
    this.wsHub = wsHub;
  }

  async enqueue(matchId, seq) {
    try {
      await AICommentaryJob.updateOne(
        { matchId, seq },
        {
          $setOnInsert: {
            matchId,
            seq,
            status: 'pending',
            attempts: 0,
            maxAttempts: 3,
            nextRunAt: new Date(),
          },
        },
        { upsert: true }
      );
      // Kick off asynchronously without blocking caller (e.g. WebSocket broadcast)
      setImmediate(() => {
        this.processPending().catch(() => {});
      });
    } catch (_err) {
      // Never allow commentary queue enqueueing to disrupt live scoring
    }
  }

  start() {
    if (this.timer) return;
    this.timer = setInterval(() => {
      this.processPending().catch(() => {});
    }, this.intervalMs);
    if (this.timer.unref) this.timer.unref();
  }

  stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  async processPending() {
    if (this.processing) return;
    this.processing = true;

    try {
      for (let i = 0; i < this.batchSize; i += 1) {
        const now = new Date();
        const job = await AICommentaryJob.findOneAndUpdate(
          {
            status: 'pending',
            nextRunAt: { $lte: now },
          },
          {
            $set: { status: 'processing' },
            $inc: { attempts: 1 },
          },
          { sort: { nextRunAt: 1, seq: 1 }, new: true }
        );

        if (!job) break;

        await this._executeJob(job);
      }
    } finally {
      this.processing = false;
    }
  }

  async _executeJob(job) {
    const ball = await Ball.findOne({ matchId: job.matchId, seq: job.seq });
    if (!ball) {
      job.status = 'failed';
      job.lastError = 'Referenced ball not found';
      await job.save();
      return;
    }

    try {
      const result = await generateBallCommentary(ball);
      await this._saveCommentary(job, ball, result.text, result.source, result.model);
    } catch (err) {
      const errorMsg = err && err.message ? err.message : 'Commentary generation failed';
      const isRateLimited = /429|quota|rate/i.test(errorMsg);

      if (job.attempts < job.maxAttempts) {
        const backoffMs = isRateLimited ? 15000 * job.attempts : 3000 * job.attempts;
        job.status = 'pending';
        job.lastError = errorMsg;
        job.nextRunAt = new Date(Date.now() + backoffMs);
        await job.save();
        return;
      }

      // Max retries reached: store clearly tagged deterministic fallback commentary
      const fallbackText = buildFallbackCommentary(ball);
      await this._saveCommentary(job, ball, fallbackText, 'fallback', null, errorMsg);
    }
  }

  async _saveCommentary(job, ball, text, source, model = null, lastError = null) {
    await Commentary.updateOne(
      { matchId: ball.matchId, seq: ball.seq },
      {
        $set: {
          ballId: ball._id,
          text,
          source,
          model,
        },
      },
      { upsert: true }
    );

    ball.commentary = text;
    ball.commentarySource = source;
    await ball.save();

    job.status = 'completed';
    job.completedAt = new Date();
    if (lastError) job.lastError = lastError;
    await job.save();

    if (this.wsHub) {
      this.wsHub.broadcastEvent(ball.matchId, {
        type: 'commentary',
        matchId: ball.matchId,
        seq: ball.seq,
        commentary: text,
        commentarySource: source,
      });
    }
  }

  async getStats() {
    const [pending, processing, completed, failed] = await Promise.all([
      AICommentaryJob.countDocuments({ status: 'pending' }),
      AICommentaryJob.countDocuments({ status: 'processing' }),
      AICommentaryJob.countDocuments({ status: 'completed' }),
      AICommentaryJob.countDocuments({ status: 'failed' }),
    ]);
    return { pending, processing, completed, failed };
  }
}

const commentaryQueue = new CommentaryQueue();

module.exports = {
  CommentaryQueue,
  commentaryQueue,
};
