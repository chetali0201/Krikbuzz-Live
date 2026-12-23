process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-ws-secret-12345';
process.env.GEMINI_API_KEY = '';

const http = require('http');
const WebSocket = require('ws');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { createApp } = require('../src/app');
const { MatchWebSocketHub } = require('../src/websocket/wsHub');
const { MatchSimulator } = require('../src/simulator/matchSimulator');

let mongoServer;
let server;
let wsHub;
let simulator;
let port;

function waitForMessage(ws, predicate, timeoutMs = 4000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      cleanup();
      reject(new Error('Timed out waiting for WebSocket message'));
    }, timeoutMs);

    const onMessage = (raw) => {
      const msg = JSON.parse(String(raw));
      if (predicate(msg)) {
        cleanup();
        resolve(msg);
      }
    };

    const cleanup = () => {
      clearTimeout(timer);
      ws.off('message', onMessage);
    };

    ws.on('message', onMessage);
  });
}

function connectClient(query) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(`ws://127.0.0.1:${port}/ws?${query}`);
    const received = [];
    ws.on('message', (raw) => {
      received.push(JSON.parse(String(raw)));
    });
    ws.once('open', () => resolve({ ws, received }));
    ws.once('error', reject);
  });
}

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());

  const app = createApp();
  server = http.createServer(app);
  wsHub = new MatchWebSocketHub();
  wsHub.attach(server);

  simulator = new MatchSimulator();
  simulator.configure({
    matchId: 'demo',
    maxOvers: 5,
    wsHub,
    commentaryQueue: null,
  });
  await simulator.ensureMatchInitialized('demo');

  await new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => {
      port = server.address().port;
      resolve();
    });
  });
});

afterAll(async () => {
  if (wsHub) wsHub.close();
  if (server) await new Promise((resolve) => server.close(resolve));
  await mongoose.disconnect();
  if (mongoServer) await mongoServer.stop();
});

describe('WebSocket broadcasting, replay, and deduplication', () => {
  test('broadcasts live balls containing { type: "ball", seq } to connected clients', async () => {
    const clientA = await connectClient('matchId=demo');
    const clientB = await connectClient('matchId=demo');

    const pA = waitForMessage(clientA.ws, (m) => m.type === 'ball' && m.seq === 1);
    const pB = waitForMessage(clientB.ws, (m) => m.type === 'ball' && m.seq === 1);

    await simulator.generateDelivery('demo', { extraType: 'none', runsOffBat: 4, extras: 0 });
    const [msgA, msgB] = await Promise.all([pA, pB]);

    expect(msgA.seq).toBe(1);
    expect(msgB.seq).toBe(1);
    expect(msgA.totalRuns).toBe(4);

    clientA.ws.close();
    clientB.ws.close();
  });

  test('replays missed balls strictly in ascending order on reconnect without duplicates', async () => {
    // Emit seq 2, 3, 4 while client is disconnected
    await simulator.generateDelivery('demo', { extraType: 'none', runsOffBat: 1, extras: 0 });
    await simulator.generateDelivery('demo', { extraType: 'none', runsOffBat: 6, extras: 0 });
    await simulator.generateDelivery('demo', { extraType: 'none', runsOffBat: 0, extras: 0 });

    const reconnecting = await connectClient('matchId=demo&since=1');
    await waitForMessage(reconnecting.ws, (m) => m.type === 'replay_complete');

    // Emit seq 5 live immediately after reconnect
    const livePromise = waitForMessage(reconnecting.ws, (m) => m.type === 'ball' && m.seq === 5);
    await simulator.generateDelivery('demo', { extraType: 'none', runsOffBat: 2, extras: 0 });
    await livePromise;

    const ballSeqs = reconnecting.received.filter((m) => m.type === 'ball').map((m) => m.seq);
    expect(ballSeqs).toEqual([2, 3, 4, 5]);

    reconnecting.ws.close();
  });

  test('handles 50 concurrent WebSocket clients receiving a delivery within 1 second', async () => {
    const clients = await Promise.all(
      Array.from({ length: 50 }, () => connectClient('matchId=demo&since=5'))
    );
    await Promise.all(
      clients.map((c) => waitForMessage(c.ws, (m) => m.type === 'replay_complete'))
    );

    const start = Date.now();
    const waiters = clients.map((c) =>
      waitForMessage(c.ws, (m) => m.type === 'ball' && m.seq === 6, 1500)
    );
    await simulator.generateDelivery('demo', { extraType: 'none', runsOffBat: 4, extras: 0 });
    await Promise.all(waiters);
    const elapsedMs = Date.now() - start;

    expect(elapsedMs).toBeLessThan(1000);

    for (const c of clients) c.ws.close();
  });
});
