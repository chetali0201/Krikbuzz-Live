/**
 * Krikbuzz Live - 50 Concurrent WebSocket Load Test
 *
 * Usage:
 *   node scripts/load-test-ws.js                     (auto-connects to ws://localhost:5000/ws)
 *   WS_URL=wss://your-app.onrender.com/ws node scripts/load-test-ws.js
 *   node scripts/load-test-ws.js --embedded          (starts an isolated in-memory server & tests 50 clients)
 */

const path = require('path');
const http = require('http');
const { createRequire } = require('module');

const backendRequire = createRequire(path.resolve(__dirname, '../backend/package.json'));
const WebSocket = backendRequire('ws');

const CLIENT_COUNT = Number.parseInt(process.env.CLIENTS || '50', 10);
const MATCH_ID = process.env.MATCH_ID || 'demo';
const TEST_BALLS = Number.parseInt(process.env.TEST_BALLS || '5', 10);
const USE_EMBEDDED = process.argv.includes('--embedded');

function median(arr) {
  if (arr.length === 0) return 0;
  const sorted = [...arr].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)];
}

function percentile(arr, p) {
  if (arr.length === 0) return 0;
  const sorted = [...arr].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
  return sorted[idx];
}

async function runEmbeddedServer() {
  process.env.NODE_ENV = 'test';
  process.env.JWT_SECRET = 'load-test-ephemeral-secret';
  process.env.GEMINI_API_KEY = '';

  const mongoose = backendRequire('mongoose');
  const { MongoMemoryServer } = backendRequire('mongodb-memory-server');
  const { createApp } = backendRequire('./src/app');
  const { MatchWebSocketHub } = backendRequire('./src/websocket/wsHub');
  const { MatchSimulator } = backendRequire('./src/simulator/matchSimulator');

  const mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());

  const app = createApp();
  const server = http.createServer(app);
  const wsHub = new MatchWebSocketHub();
  wsHub.attach(server);

  const simulator = new MatchSimulator();
  simulator.configure({ matchId: MATCH_ID, maxOvers: 5, wsHub, commentaryQueue: null });
  await simulator.ensureMatchInitialized(MATCH_ID);

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  return {
    wsUrl: `ws://127.0.0.1:${port}/ws`,
    triggerBall: async () => simulator.generateDelivery(MATCH_ID),
    cleanup: async () => {
      wsHub.close();
      await new Promise((resolve) => server.close(resolve));
      await mongoose.disconnect();
      await mongoServer.stop();
    },
  };
}

async function main() {
  let embedded = null;
  let wsBaseUrl = process.env.WS_URL || 'ws://localhost:5000/ws';

  if (USE_EMBEDDED) {
    console.log('[LoadTest] Starting embedded in-memory server...');
    embedded = await runEmbeddedServer();
    wsBaseUrl = embedded.wsUrl;
  }

  console.log(`[LoadTest] Connecting ${CLIENT_COUNT} concurrent WebSocket clients to ${wsBaseUrl}?matchId=${MATCH_ID}`);

  const clients = [];
  const connectErrors = [];

  await Promise.all(
    Array.from({ length: CLIENT_COUNT }, (_, id) =>
      new Promise((resolve) => {
        const ws = new WebSocket(`${wsBaseUrl}?matchId=${encodeURIComponent(MATCH_ID)}`);
        const record = {
          id,
          ws,
          seqs: [],
          seen: new Set(),
          duplicates: 0,
          outOfOrder: 0,
          latencies: [],
        };

        ws.on('message', (raw) => {
          const receivedAt = Date.now();
          let msg;
          try {
            msg = JSON.parse(String(raw));
          } catch (_err) {
            return;
          }
          if (msg.type === 'ball') {
            if (record.seen.has(msg.seq)) {
              record.duplicates += 1;
            } else {
              record.seen.add(msg.seq);
            }
            if (record.seqs.length > 0 && msg.seq < record.seqs[record.seqs.length - 1]) {
              record.outOfOrder += 1;
            }
            record.seqs.push(msg.seq);
            if (msg.emittedAt) {
              record.latencies.push(Math.max(0, receivedAt - msg.emittedAt));
            }
          }
        });

        ws.once('open', () => {
          clients.push(record);
          resolve();
        });
        ws.once('error', (err) => {
          connectErrors.push(err.message);
          resolve();
        });
      })
    )
  );

  console.log(`[LoadTest] Connected: ${clients.length}/${CLIENT_COUNT} (errors: ${connectErrors.length})`);
  if (clients.length === 0) {
    if (embedded) await embedded.cleanup();
    process.exit(1);
  }

  const emittedSeqs = [];
  if (embedded) {
    for (let i = 0; i < TEST_BALLS; i += 1) {
      const result = await embedded.triggerBall();
      emittedSeqs.push(result.ball.seq);
      await new Promise((r) => setTimeout(r, 150));
    }
  } else {
    const waitMs = TEST_BALLS * 3400;
    console.log(`[LoadTest] Listening for ${Math.round(waitMs / 1000)}s of live deliveries...`);
    await new Promise((r) => setTimeout(r, waitMs));
    const allSeen = new Set();
    for (const c of clients) for (const s of c.seqs) allSeen.add(s);
    emittedSeqs.push(...Array.from(allSeen).sort((a, b) => a - b));
  }

  await new Promise((r) => setTimeout(r, 300));

  // Reconnection recovery test: drop client 0, emit 2 balls (if embedded), reconnect with since
  let reconnectRecovered = 'N/A (live mode)';
  if (embedded && clients.length > 0) {
    const lastSeqBeforeDrop = emittedSeqs[emittedSeqs.length - 1];
    clients[0].ws.close();
    const b1 = await embedded.triggerBall();
    const b2 = await embedded.triggerBall();
    const expectedMissed = [b1.ball.seq, b2.ball.seq];

    const replayed = await new Promise((resolve) => {
      const ws = new WebSocket(`${wsBaseUrl}?matchId=${MATCH_ID}&since=${lastSeqBeforeDrop}`);
      const got = [];
      const timer = setTimeout(() => {
        ws.close();
        resolve(got);
      }, 2000);
      ws.on('message', (raw) => {
        const m = JSON.parse(String(raw));
        if (m.type === 'ball') got.push(m.seq);
        if (m.type === 'replay_complete') {
          clearTimeout(timer);
          ws.close();
          resolve(got);
        }
      });
    });

    reconnectRecovered =
      JSON.stringify(replayed) === JSON.stringify(expectedMissed)
        ? `PASS (replayed ${replayed.join(', ')})`
        : `FAIL (got ${replayed.join(', ')}, expected ${expectedMissed.join(', ')})`;
  }

  const allLatencies = clients.flatMap((c) => c.latencies);
  const avgLatency = allLatencies.length
    ? (allLatencies.reduce((a, b) => a + b, 0) / allLatencies.length).toFixed(2)
    : '0.00';
  const maxLatency = allLatencies.length ? Math.max(...allLatencies) : 0;
  const p95Latency = allLatencies.length ? percentile(allLatencies, 95) : 0;
  const medLatency = allLatencies.length ? median(allLatencies) : 0;

  let totalMissing = 0;
  let totalDuplicates = 0;
  let totalOutOfOrder = 0;

  for (let i = 0; i < clients.length; i += 1) {
    const c = clients[i];
    totalDuplicates += c.duplicates;
    totalOutOfOrder += c.outOfOrder;
    // Skip client 0 during final missing check if we intentionally disconnected it
    if (embedded && i === 0) continue;
    for (const seq of emittedSeqs) {
      if (!c.seen.has(seq)) totalMissing += 1;
    }
  }

  console.log('\n=================================================');
  console.log('   KRIKBUZZ LIVE - WEBSOCKET LOAD TEST REPORT');
  console.log('=================================================');
  console.log(`Connected clients    : ${clients.length}/${CLIENT_COUNT}`);
  console.log(`Deliveries observed  : ${emittedSeqs.length}`);
  console.log(`Average latency      : ${avgLatency} ms`);
  console.log(`Median latency       : ${medLatency} ms`);
  console.log(`P95 latency          : ${p95Latency} ms`);
  console.log(`Max latency          : ${maxLatency} ms (target < 1000 ms)`);
  console.log(`Missing deliveries   : ${totalMissing}`);
  console.log(`Duplicate deliveries : ${totalDuplicates}`);
  console.log(`Out-of-order frames  : ${totalOutOfOrder}`);
  console.log(`Reconnect recovery   : ${reconnectRecovered}`);
  console.log(`Result               : ${maxLatency < 1000 && totalMissing === 0 && totalDuplicates === 0 && totalOutOfOrder === 0 ? 'PASS' : 'FAIL'}`);
  console.log('=================================================\n');

  for (const c of clients) {
    try {
      c.ws.close();
    } catch (_err) {
      // Ignore
    }
  }
  if (embedded) await embedded.cleanup();

  if (maxLatency >= 1000 || totalMissing > 0 || totalDuplicates > 0 || totalOutOfOrder > 0) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('[LoadTest] Fatal error:', err.message);
  process.exit(1);
});
