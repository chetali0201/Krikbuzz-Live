const { WebSocketServer, WebSocket } = require('ws');
const { Ball } = require('../models');

const HEARTBEAT_INTERVAL_MS = 25000;

class MatchWebSocketHub {
  constructor() {
    this.wss = null;
    this.rooms = new Map(); // matchId -> Set<clientMeta>
    this.clients = new Set();
    this.heartbeatTimer = null;
    this.externalPublisher = null; // Optional Redis pub/sub publisher
    this.stats = {
      totalConnections: 0,
      peakConnections: 0,
      messagesBroadcast: 0,
      replaysServed: 0,
      replayedBalls: 0,
    };
  }

  attach(server) {
    this.wss = new WebSocketServer({
      server,
      path: '/ws',
      perMessageDeflate: false, // Lower CPU & latency for small JSON broadcast frames
    });

    this.wss.on('connection', (ws, req) => {
      this._handleConnection(ws, req).catch(() => {
        if (ws.readyState === WebSocket.OPEN) {
          ws.close(1011, 'Internal server error');
        }
      });
    });

    this.heartbeatTimer = setInterval(() => {
      for (const meta of this.clients) {
        if (meta.isAlive === false) {
          meta.ws.terminate();
          this._removeClient(meta);
          continue;
        }
        meta.isAlive = false;
        if (meta.ws.readyState === WebSocket.OPEN) {
          meta.ws.ping();
        }
      }
    }, HEARTBEAT_INTERVAL_MS);

    if (this.heartbeatTimer.unref) {
      this.heartbeatTimer.unref();
    }

    return this.wss;
  }

  setExternalPublisher(publisherFn) {
    this.externalPublisher = publisherFn;
  }

  async _handleConnection(ws, req) {
    const url = new URL(req.url || '/ws', 'http://localhost');
    const matchId = (url.searchParams.get('matchId') || 'demo').trim();
    const rawSince = url.searchParams.get('since');
    const hasSince = rawSince !== null && rawSince !== '';
    const parsedSince = hasSince ? Number.parseInt(rawSince, 10) : NaN;
    const shouldReplay = hasSince && Number.isFinite(parsedSince) && parsedSince >= 0;

    const meta = {
      ws,
      matchId,
      isAlive: true,
      state: shouldReplay ? 'replaying' : 'live',
      lastSentSeq: shouldReplay ? parsedSince : -1,
      buffer: [],
      connectedAt: Date.now(),
    };

    this._addClient(meta);

    ws.on('pong', () => {
      meta.isAlive = true;
    });

    ws.on('message', (data) => {
      try {
        const msg = JSON.parse(String(data));
        if (msg && msg.type === 'ping') {
          this._sendRaw(meta, JSON.stringify({ type: 'pong', ts: Date.now() }));
        }
      } catch (_err) {
        // Ignore malformed client frames safely
      }
    });

    ws.on('close', () => {
      this._removeClient(meta);
    });

    ws.on('error', () => {
      this._removeClient(meta);
    });

    if (!shouldReplay) {
      this._sendRaw(
        meta,
        JSON.stringify({
          type: 'connected',
          matchId,
          mode: 'live',
          serverTime: Date.now(),
        })
      );
      return;
    }

    // Reconnection replay phase:
    // Fetch all missed deliveries strictly after `since` while buffering any concurrent live balls.
    let missedBalls = [];
    try {
      missedBalls = await Ball.find({
        matchId,
        seq: { $gt: parsedSince },
      })
        .sort({ seq: 1 })
        .lean();
    } catch (_err) {
      // On DB failure, send error and switch to live to avoid leaking memory
      this._sendRaw(meta, JSON.stringify({ type: 'error', message: 'Replay unavailable.' }));
      meta.state = 'live';
      meta.buffer = [];
      return;
    }

    if (ws.readyState !== WebSocket.OPEN) {
      this._removeClient(meta);
      return;
    }

    let replayedCount = 0;
    for (const ball of missedBalls) {
      if (ball.seq > meta.lastSentSeq) {
        this._sendRaw(meta, JSON.stringify(this.formatBallMessage(ball)));
        meta.lastSentSeq = ball.seq;
        replayedCount += 1;
      }
    }

    // Drain buffered live balls that arrived during replay in ascending order without duplicates
    while (meta.buffer.length > 0) {
      const pending = meta.buffer.splice(0, meta.buffer.length);
      const ballItems = pending
        .filter((item) => item.type === 'ball')
        .sort((a, b) => a.seq - b.seq);
      const nonBallItems = pending.filter((item) => item.type !== 'ball');

      for (const ballMsg of ballItems) {
        if (ballMsg.seq > meta.lastSentSeq) {
          this._sendRaw(meta, JSON.stringify(ballMsg));
          meta.lastSentSeq = ballMsg.seq;
        }
      }
      for (const otherMsg of nonBallItems) {
        this._sendRaw(meta, JSON.stringify(otherMsg));
      }
    }

    meta.state = 'live';
    this.stats.replaysServed += 1;
    this.stats.replayedBalls += replayedCount;

    this._sendRaw(
      meta,
      JSON.stringify({
        type: 'replay_complete',
        matchId,
        replayedCount,
        latestSeq: meta.lastSentSeq,
        serverTime: Date.now(),
      })
    );
  }

  _addClient(meta) {
    this.clients.add(meta);
    if (!this.rooms.has(meta.matchId)) {
      this.rooms.set(meta.matchId, new Set());
    }
    this.rooms.get(meta.matchId).add(meta);
    this.stats.totalConnections += 1;
    if (this.clients.size > this.stats.peakConnections) {
      this.stats.peakConnections = this.clients.size;
    }
  }

  _removeClient(meta) {
    this.clients.delete(meta);
    const room = this.rooms.get(meta.matchId);
    if (room) {
      room.delete(meta);
      if (room.size === 0) {
        this.rooms.delete(meta.matchId);
      }
    }
  }

  _sendRaw(meta, serialized) {
    if (meta.ws.readyState === WebSocket.OPEN) {
      meta.ws.send(serialized);
    }
  }

  formatBallMessage(ball, matchSnapshot = null) {
    const plain = typeof ball.toObject === 'function' ? ball.toObject() : ball;
    const msg = {
      type: 'ball',
      seq: plain.seq,
      matchId: plain.matchId,
      cycle: plain.cycle,
      innings: plain.innings,
      over: plain.over,
      ballInOver: plain.ballInOver,
      battingTeamCode: plain.battingTeamCode,
      bowlingTeamCode: plain.bowlingTeamCode,
      batter: plain.batter,
      nonStriker: plain.nonStriker,
      bowler: plain.bowler,
      runsOffBat: plain.runsOffBat,
      extras: plain.extras,
      extraType: plain.extraType,
      totalRuns: plain.totalRuns,
      isLegal: plain.isLegal,
      isBoundary: plain.isBoundary,
      isWicket: plain.isWicket,
      wicketType: plain.wicketType,
      dismissedBatter: plain.dismissedBatter,
      badge: plain.badge,
      scoreAfter: plain.scoreAfter,
      wicketsAfter: plain.wicketsAfter,
      legalBallsAfter: plain.legalBallsAfter,
      oversAfter: plain.oversAfter,
      runRateAfter: plain.runRateAfter,
      eventSummary: plain.eventSummary,
      commentary: plain.commentary || null,
      commentarySource: plain.commentarySource || 'pending',
      timestamp: plain.timestamp instanceof Date ? plain.timestamp.toISOString() : plain.timestamp,
      emittedAt: Date.now(),
    };

    if (matchSnapshot) {
      msg.match = matchSnapshot;
    }

    return msg;
  }

  broadcastBall(matchId, ball, matchSnapshot = null, { fromExternal = false } = {}) {
    const msg = this.formatBallMessage(ball, matchSnapshot);
    this._deliverToRoom(matchId, msg);

    if (!fromExternal && this.externalPublisher) {
      this.externalPublisher({ matchId, payload: msg }).catch(() => {});
    }
    return msg;
  }

  broadcastEvent(matchId, payload, { fromExternal = false } = {}) {
    this._deliverToRoom(matchId, payload);

    if (!fromExternal && this.externalPublisher) {
      this.externalPublisher({ matchId, payload }).catch(() => {});
    }
  }

  _deliverToRoom(matchId, payload) {
    const room = this.rooms.get(matchId);
    if (!room || room.size === 0) return;

    const serialized = JSON.stringify(payload);
    for (const meta of room) {
      if (meta.ws.readyState !== WebSocket.OPEN) {
        this._removeClient(meta);
        continue;
      }

      if (meta.state === 'replaying') {
        meta.buffer.push(payload);
        continue;
      }

      if (payload.type === 'ball') {
        if (payload.seq <= meta.lastSentSeq) {
          continue; // Strict duplicate prevention
        }
        meta.lastSentSeq = payload.seq;
      }

      this._sendRaw(meta, serialized);
      this.stats.messagesBroadcast += 1;
    }
  }

  getClientCount(matchId = null) {
    if (matchId) {
      const room = this.rooms.get(matchId);
      return room ? room.size : 0;
    }
    return this.clients.size;
  }

  getStatus() {
    return {
      connectedClients: this.clients.size,
      activeRooms: this.rooms.size,
      ...this.stats,
    };
  }

  close() {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
    for (const meta of this.clients) {
      try {
        meta.ws.terminate();
      } catch (_err) {
        // Ignore close errors
      }
    }
    this.clients.clear();
    this.rooms.clear();
    if (this.wss) {
      this.wss.close();
      this.wss = null;
    }
  }
}

const wsHub = new MatchWebSocketHub();

module.exports = {
  MatchWebSocketHub,
  wsHub,
};
