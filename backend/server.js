const http = require('http');
const env = require('./src/config/env');
const { connectDB, disconnectDB } = require('./src/config/db');
const { createApp } = require('./src/app');
const { wsHub } = require('./src/websocket/wsHub');
const { commentaryQueue } = require('./src/jobs/commentaryQueue');
const { matchSimulator } = require('./src/simulator/matchSimulator');
const { seedAdminFromEnv } = require('./src/services/authService');
const { initRedisPubSub } = require('./src/services/redisPubSub');

async function startServer() {
  await connectDB(env.mongoUri);
  await seedAdminFromEnv();

  const app = createApp();
  const server = http.createServer(app);

  wsHub.attach(server);
  commentaryQueue.attachWsHub(wsHub);
  commentaryQueue.start();

  const redisBridge = await initRedisPubSub(wsHub);

  matchSimulator.configure({
    wsHub,
    commentaryQueue,
    matchId: env.demoMatchId,
    intervalMs: env.simulatorIntervalMs,
    maxOvers: env.matchMaxOvers,
  });

  await matchSimulator.ensureMatchInitialized(env.demoMatchId);

  if (env.simulatorEnabled) {
    await matchSimulator.start();
  }

  server.listen(env.port, () => {
    console.log(
      `[Krikbuzz Live] Server listening on port ${env.port} | match=${env.demoMatchId} | simulator=${env.simulatorEnabled} (${env.simulatorIntervalMs}ms) | redis=${redisBridge.enabled}`
    );
  });

  const shutdown = async (signal) => {
    console.log(`[Krikbuzz Live] Received ${signal}. Shutting down gracefully...`);
    await matchSimulator.stop();
    commentaryQueue.stop();
    wsHub.close();
    await redisBridge.close();
    server.close(async () => {
      await disconnectDB();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 8000).unref();
  };

  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

startServer().catch((err) => {
  console.error('[Krikbuzz Live] Fatal startup error:', err.message);
  process.exit(1);
});
