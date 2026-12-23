/**
 * Optional Redis Pub/Sub bridge for horizontal scaling across multiple backend instances.
 * Gracefully stays disabled when REDIS_URL is not configured or `redis` package is absent.
 */
const env = require('../config/env');

const CHANNEL_PREFIX = 'krikbuzz:match:';

async function initRedisPubSub(wsHub) {
  if (!env.redisUrl) {
    return { enabled: false, close: async () => {} };
  }

  let redis;
  try {
    redis = require('redis');
  } catch (_err) {
    console.warn('[Redis] REDIS_URL provided but optional `redis` package is not installed.');
    return { enabled: false, close: async () => {} };
  }

  const pub = redis.createClient({ url: env.redisUrl });
  const sub = pub.duplicate();
  const instanceTag = `${process.pid}-${Math.random().toString(36).slice(2, 8)}`;

  pub.on('error', () => {});
  sub.on('error', () => {});

  await Promise.all([pub.connect(), sub.connect()]);

  await sub.pSubscribe(`${CHANNEL_PREFIX}*`, (message, channel) => {
    try {
      const envelope = JSON.parse(message);
      if (envelope.origin === instanceTag) return;
      const matchId = channel.slice(CHANNEL_PREFIX.length);
      if (envelope.payload && envelope.payload.type === 'ball') {
        wsHub.broadcastBall(matchId, envelope.payload, envelope.payload.match || null, {
          fromExternal: true,
        });
      } else if (envelope.payload) {
        wsHub.broadcastEvent(matchId, envelope.payload, { fromExternal: true });
      }
    } catch (_err) {
      // Ignore malformed pub/sub frames
    }
  });

  wsHub.setExternalPublisher(async ({ matchId, payload }) => {
    await pub.publish(
      `${CHANNEL_PREFIX}${matchId}`,
      JSON.stringify({ origin: instanceTag, payload })
    );
  });

  return {
    enabled: true,
    close: async () => {
      await Promise.allSettled([sub.quit(), pub.quit()]);
    },
  };
}

module.exports = { initRedisPubSub };
