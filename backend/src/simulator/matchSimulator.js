const crypto = require('crypto');
const env = require('../config/env');
const { TEAMS, getTeamByCode, getBowlers } = require('../config/teams');
const {
  Match,
  MatchCycle,
  Innings,
  PlayerStatistics,
  Ball,
} = require('../models');
const {
  legalBallsToOvers,
  calculateRunRate,
  formatBallBadge,
} = require('../utils/cricket');
const { scoreCompletedOver } = require('../services/predictionService');
const { generateInningsSummary } = require('../services/geminiService');

const WICKET_TYPES = ['caught', 'bowled', 'lbw', 'run out', 'stumped'];
const LEASE_DURATION_MS = 15000;

function pickWeightedOutcome(rng = Math.random) {
  const r = rng();
  if (r < 0.05) return { extraType: 'wide', runsOffBat: 0, extras: 1, isWicket: false };
  if (r < 0.08) {
    const batRun = rng() < 0.35 ? (rng() < 0.5 ? 1 : 4) : 0;
    return { extraType: 'noball', runsOffBat: batRun, extras: 1, isWicket: false };
  }
  if (r < 0.14) {
    const wicketType = WICKET_TYPES[Math.floor(rng() * WICKET_TYPES.length)];
    return { extraType: 'none', runsOffBat: 0, extras: 0, isWicket: true, wicketType };
  }
  if (r < 0.36) return { extraType: 'none', runsOffBat: 0, extras: 0, isWicket: false };
  if (r < 0.66) return { extraType: 'none', runsOffBat: 1, extras: 0, isWicket: false };
  if (r < 0.78) return { extraType: 'none', runsOffBat: 2, extras: 0, isWicket: false };
  if (r < 0.80) return { extraType: 'none', runsOffBat: 3, extras: 0, isWicket: false };
  if (r < 0.92) return { extraType: 'none', runsOffBat: 4, extras: 0, isWicket: false };
  return { extraType: 'none', runsOffBat: 6, extras: 0, isWicket: false };
}

class MatchSimulator {
  constructor() {
    this.instanceId = crypto.randomBytes(6).toString('hex');
    this.intervalHandle = null;
    this.isTicking = false;
    this.matchId = env.demoMatchId;
    this.intervalMs = env.simulatorIntervalMs;
    this.maxOvers = env.matchMaxOvers;
    this.wsHub = null;
    this.commentaryQueue = null;
    this.running = false;
    this.totalTicks = 0;
    this.lastError = null;
  }

  configure({ wsHub, commentaryQueue, matchId, intervalMs, maxOvers } = {}) {
    if (wsHub) this.wsHub = wsHub;
    if (commentaryQueue) this.commentaryQueue = commentaryQueue;
    if (matchId) this.matchId = matchId;
    if (intervalMs) this.intervalMs = intervalMs;
    if (maxOvers) this.maxOvers = maxOvers;
  }

  async ensureMatchInitialized(matchId = this.matchId) {
    let match = await Match.findOne({ matchId });
    const teamA = TEAMS[0];
    const teamB = TEAMS[1];

    if (match) {
      // Restore highest persisted sequence number from Ball collection after restart
      const latestBall = await Ball.findOne({ matchId }).sort({ seq: -1 }).lean();
      if (latestBall && latestBall.seq > match.lastSeq) {
        match.lastSeq = latestBall.seq;
        await match.save();
      }
      return match;
    }

    const latestBall = await Ball.findOne({ matchId }).sort({ seq: -1 }).lean();
    const initialSeq = latestBall ? latestBall.seq : 0;

    const battingTeam = teamA;
    const bowlingTeam = teamB;
    const bowlers = getBowlers(bowlingTeam);

    match = await Match.create({
      matchId,
      title: `${teamA.name} vs ${teamB.name}`,
      venue: 'Krikbuzz Arena, Bengaluru',
      format: `T${this.maxOvers} Live`,
      status: 'live',
      isAlwaysLive: true,
      maxOvers: this.maxOvers,
      teams: {
        teamA: {
          code: teamA.code,
          name: teamA.name,
          shortName: teamA.shortName,
          color: teamA.color,
        },
        teamB: {
          code: teamB.code,
          name: teamB.name,
          shortName: teamB.shortName,
          color: teamB.color,
        },
      },
      currentCycle: 1,
      currentInnings: 1,
      lastSeq: initialSeq,
      battingTeamCode: battingTeam.code,
      bowlingTeamCode: bowlingTeam.code,
      runs: 0,
      wickets: 0,
      legalBalls: 0,
      overs: '0.0',
      runRate: '0.00',
      extras: 0,
      target: null,
      lastStartedOver: 0,
      strikerIndex: 0,
      nonStrikerIndex: 1,
      nextBatterIndex: 2,
      currentBowlerIndex: 0,
      previousBowlerIndex: -1,
      currentBatters: [
        { name: battingTeam.players[0].name, runs: 0, ballsFaced: 0, fours: 0, sixes: 0, onStrike: true },
        { name: battingTeam.players[1].name, runs: 0, ballsFaced: 0, fours: 0, sixes: 0, onStrike: false },
      ],
      currentBowler: {
        name: bowlers[0].name,
        oversBalls: 0,
        overs: '0.0',
        runsConceded: 0,
        wickets: 0,
      },
      innings1: {
        battingTeamCode: battingTeam.code,
        battingTeamName: battingTeam.name,
        bowlingTeamCode: bowlingTeam.code,
        runs: 0,
        wickets: 0,
        legalBalls: 0,
        overs: '0.0',
        runRate: '0.00',
        extras: 0,
        status: 'live',
      },
      innings2: {
        battingTeamCode: bowlingTeam.code,
        battingTeamName: bowlingTeam.name,
        bowlingTeamCode: battingTeam.code,
        runs: 0,
        wickets: 0,
        legalBalls: 0,
        overs: '0.0',
        runRate: '0.00',
        extras: 0,
        status: 'upcoming',
      },
    });

    await this._ensureCycleAndInningsDocs(match);
    return match;
  }

  async _ensureCycleAndInningsDocs(match) {
    const battingTeam = getTeamByCode(match.battingTeamCode);
    const bowlingTeam = getTeamByCode(match.bowlingTeamCode);
    const bowlers = getBowlers(bowlingTeam);

    await MatchCycle.updateOne(
      { matchId: match.matchId, cycle: match.currentCycle },
      {
        $setOnInsert: {
          matchId: match.matchId,
          cycle: match.currentCycle,
          teams: {
            teamA: match.teams.teamA.code,
            teamB: match.teams.teamB.code,
          },
          status: 'live',
          startedAt: new Date(),
        },
      },
      { upsert: true }
    );

    await Innings.updateOne(
      {
        matchId: match.matchId,
        cycle: match.currentCycle,
        inningsNumber: match.currentInnings,
      },
      {
        $setOnInsert: {
          matchId: match.matchId,
          cycle: match.currentCycle,
          inningsNumber: match.currentInnings,
          battingTeamCode: battingTeam.code,
          battingTeamName: battingTeam.name,
          bowlingTeamCode: bowlingTeam.code,
          bowlingTeamName: bowlingTeam.name,
          target: match.target,
          status: 'live',
          startedAt: new Date(),
        },
      },
      { upsert: true }
    );

    // Ensure openers & opening bowler exist in PlayerStatistics
    const openers = [
      { player: battingTeam.players[match.strikerIndex], order: match.strikerIndex + 1 },
      { player: battingTeam.players[match.nonStrikerIndex], order: match.nonStrikerIndex + 1 },
    ];
    for (const { player, order } of openers) {
      if (!player) continue;
      await PlayerStatistics.updateOne(
        {
          matchId: match.matchId,
          cycle: match.currentCycle,
          inningsNumber: match.currentInnings,
          playerName: player.name,
        },
        {
          $setOnInsert: {
            teamCode: battingTeam.code,
            teamName: battingTeam.name,
            role: player.role,
            battingOrder: order,
            hasBatted: true,
            isBatting: true,
          },
        },
        { upsert: true }
      );
    }

    const bowler = bowlers[match.currentBowlerIndex] || bowlers[0];
    if (bowler) {
      await PlayerStatistics.updateOne(
        {
          matchId: match.matchId,
          cycle: match.currentCycle,
          inningsNumber: match.currentInnings,
          playerName: bowler.name,
        },
        {
          $setOnInsert: {
            teamCode: bowlingTeam.code,
            teamName: bowlingTeam.name,
            role: bowler.role,
            hasBowled: true,
            isBowling: true,
          },
        },
        { upsert: true }
      );
    }
  }

  async _acquireLease(matchId) {
    const now = new Date();
    const leaseUntil = new Date(now.getTime() + LEASE_DURATION_MS);

    const updated = await Match.findOneAndUpdate(
      {
        matchId,
        $or: [
          { simulatorInstanceId: this.instanceId },
          { simulatorLeaseUntil: null },
          { simulatorLeaseUntil: { $lt: now } },
        ],
      },
      {
        $set: {
          simulatorRunning: true,
          simulatorInstanceId: this.instanceId,
          simulatorLeaseUntil: leaseUntil,
        },
      },
      { new: true }
    );
    return Boolean(updated);
  }

  async start() {
    if (this.running) return;
    await this.ensureMatchInitialized(this.matchId);
    this.running = true;

    this.intervalHandle = setInterval(() => {
      this._scheduledTick().catch((err) => {
        this.lastError = err.message;
      });
    }, this.intervalMs);

    if (this.intervalHandle.unref) {
      this.intervalHandle.unref();
    }
  }

  async stop() {
    this.running = false;
    if (this.intervalHandle) {
      clearInterval(this.intervalHandle);
      this.intervalHandle = null;
    }
    try {
      await Match.updateOne(
        { matchId: this.matchId, simulatorInstanceId: this.instanceId },
        {
          $set: {
            simulatorRunning: false,
            simulatorLeaseUntil: null,
          },
        }
      );
    } catch (_err) {
      // Ignore cleanup error during shutdown
    }
  }

  async _scheduledTick() {
    if (this.isTicking) return;
    const hasLease = await this._acquireLease(this.matchId);
    if (!hasLease) return; // Another backend instance holds the simulator lease
    await this.generateDelivery(this.matchId);
  }

  buildMatchSnapshot(match) {
    return {
      matchId: match.matchId,
      title: match.title,
      status: match.status,
      currentCycle: match.currentCycle,
      currentInnings: match.currentInnings,
      lastSeq: match.lastSeq,
      battingTeamCode: match.battingTeamCode,
      bowlingTeamCode: match.bowlingTeamCode,
      runs: match.runs,
      wickets: match.wickets,
      legalBalls: match.legalBalls,
      overs: match.overs,
      maxOvers: match.maxOvers,
      runRate: match.runRate,
      extras: match.extras,
      target: match.target,
      lastStartedOver: match.lastStartedOver,
      currentBatters: match.currentBatters,
      currentBowler: match.currentBowler,
      innings1: match.innings1,
      innings2: match.innings2,
      lastResult: match.lastResult,
      teams: match.teams,
      lastBallAt: match.lastBallAt,
    };
  }

  /**
   * Generate, persist, score, and broadcast one delivery.
   * Accepts an optional `forcedOutcome` for deterministic unit testing.
   */
  async generateDelivery(matchId = this.matchId, forcedOutcome = null) {
    if (this.isTicking) {
      return null;
    }
    this.isTicking = true;

    try {
      const match = await this.ensureMatchInitialized(matchId);
      await this._ensureCycleAndInningsDocs(match);

      const battingTeam = getTeamByCode(match.battingTeamCode);
      const bowlingTeam = getTeamByCode(match.bowlingTeamCode);
      const bowlers = getBowlers(bowlingTeam);

      const outcome = forcedOutcome || pickWeightedOutcome();
      const extraType = outcome.extraType || 'none';
      const isLegal = extraType === 'none';
      const isWicket = isLegal && Boolean(outcome.isWicket);
      const runsOffBat = extraType === 'wide' ? 0 : Math.max(0, Number(outcome.runsOffBat) || 0);
      const extras = extraType === 'none' ? 0 : Math.max(1, Number(outcome.extras) || 1);
      const totalRuns = runsOffBat + extras;
      const wicketType = isWicket ? outcome.wicketType || 'caught' : null;

      // Over & ball numbering (1-indexed over)
      const overNumber = Math.floor(match.legalBalls / 6) + 1;
      const ballInOver = isLegal
        ? (match.legalBalls % 6) + 1
        : (match.legalBalls % 6) + 1;

      const striker = battingTeam.players[match.strikerIndex] || battingTeam.players[0];
      const nonStriker = battingTeam.players[match.nonStrikerIndex] || battingTeam.players[1];
      const bowler = bowlers[match.currentBowlerIndex] || bowlers[0];

      // Strictly increasing sequence number across innings and match cycles
      const nextSeq = match.lastSeq + 1;
      const nextRuns = match.runs + totalRuns;
      const nextWickets = match.wickets + (isWicket ? 1 : 0);
      const nextLegalBalls = match.legalBalls + (isLegal ? 1 : 0);
      const nextExtras = match.extras + extras;
      const nextOvers = legalBallsToOvers(nextLegalBalls);
      const nextRunRate = calculateRunRate(nextRuns, nextLegalBalls);

      const badge = formatBallBadge({
        isWicket,
        extraType,
        totalRuns,
        runsOffBat,
      });

      let eventSummary;
      if (isWicket) {
        eventSummary = `WICKET! ${striker.name} ${wicketType} b ${bowler.name}`;
      } else if (extraType === 'wide') {
        eventSummary = `Wide ball from ${bowler.name} (+${totalRuns})`;
      } else if (extraType === 'noball') {
        eventSummary = `No-ball from ${bowler.name}${runsOffBat > 0 ? `, ${runsOffBat} off the bat` : ''} (+${totalRuns})`;
      } else if (totalRuns === 6) {
        eventSummary = `SIX! ${striker.name} smashes ${bowler.name} over the ropes`;
      } else if (totalRuns === 4) {
        eventSummary = `FOUR! ${striker.name} drives ${bowler.name} to the boundary`;
      } else if (totalRuns === 0) {
        eventSummary = `Dot ball from ${bowler.name} to ${striker.name}`;
      } else {
        eventSummary = `${striker.name} scores ${totalRuns} run${totalRuns === 1 ? '' : 's'} off ${bowler.name}`;
      }

      // Persist Ball document first so replay always sees every delivered seq
      const ballDoc = await Ball.create({
        matchId: match.matchId,
        seq: nextSeq,
        cycle: match.currentCycle,
        innings: match.currentInnings,
        over: overNumber,
        ballInOver,
        battingTeamCode: battingTeam.code,
        bowlingTeamCode: bowlingTeam.code,
        batter: striker.name,
        nonStriker: nonStriker.name,
        bowler: bowler.name,
        runsOffBat,
        extras,
        extraType,
        totalRuns,
        isLegal,
        isBoundary: extraType === 'none' && (runsOffBat === 4 || runsOffBat === 6),
        isWicket,
        wicketType,
        dismissedBatter: isWicket ? striker.name : null,
        badge,
        scoreAfter: nextRuns,
        wicketsAfter: nextWickets,
        legalBallsAfter: nextLegalBalls,
        oversAfter: nextOvers,
        runRateAfter: nextRunRate,
        eventSummary,
        commentary: null,
        commentarySource: 'pending',
        timestamp: new Date(),
      });

      // Update PlayerStatistics for striker (wides do not count as balls faced)
      const batterInc = {
        runs: runsOffBat,
        ballsFaced: extraType === 'wide' ? 0 : 1,
        fours: extraType === 'none' && runsOffBat === 4 ? 1 : 0,
        sixes: extraType === 'none' && runsOffBat === 6 ? 1 : 0,
      };
      const updatedStrikerStat = await PlayerStatistics.findOneAndUpdate(
        {
          matchId: match.matchId,
          cycle: match.currentCycle,
          inningsNumber: match.currentInnings,
          playerName: striker.name,
        },
        {
          $setOnInsert: {
            teamCode: battingTeam.code,
            teamName: battingTeam.name,
            role: striker.role,
            battingOrder: match.strikerIndex + 1,
          },
          $set: {
            hasBatted: true,
            isBatting: !isWicket,
            ...(isWicket
              ? { isOut: true, dismissalText: `${wicketType} b ${bowler.name}` }
              : {}),
          },
          $inc: batterInc,
        },
        { upsert: true, new: true }
      );

      // Update PlayerStatistics for bowler
      const updatedBowlerStat = await PlayerStatistics.findOneAndUpdate(
        {
          matchId: match.matchId,
          cycle: match.currentCycle,
          inningsNumber: match.currentInnings,
          playerName: bowler.name,
        },
        {
          $setOnInsert: {
            teamCode: bowlingTeam.code,
            teamName: bowlingTeam.name,
            role: bowler.role,
          },
          $set: {
            hasBowled: true,
            isBowling: true,
          },
          $inc: {
            oversBalls: isLegal ? 1 : 0,
            runsConceded: totalRuns,
            wickets: isWicket ? 1 : 0,
            wides: extraType === 'wide' ? 1 : 0,
            noBalls: extraType === 'noball' ? 1 : 0,
            dotBalls: isLegal && totalRuns === 0 ? 1 : 0,
          },
        },
        { upsert: true, new: true }
      );

      // Update Innings record
      await Innings.updateOne(
        {
          matchId: match.matchId,
          cycle: match.currentCycle,
          inningsNumber: match.currentInnings,
        },
        {
          $set: {
            runs: nextRuns,
            wickets: nextWickets,
            legalBalls: nextLegalBalls,
            overs: nextOvers,
            runRate: nextRunRate,
            extras: nextExtras,
          },
          $inc: {
            wides: extraType === 'wide' ? 1 : 0,
            noBalls: extraType === 'noball' ? 1 : 0,
          },
        }
      );

      // Update Match state
      match.lastSeq = nextSeq;
      match.runs = nextRuns;
      match.wickets = nextWickets;
      match.legalBalls = nextLegalBalls;
      match.overs = nextOvers;
      match.runRate = nextRunRate;
      match.extras = nextExtras;
      match.lastStartedOver = Math.max(match.lastStartedOver || 0, overNumber);
      match.lastBallAt = ballDoc.timestamp;

      // Update active innings snapshot on Match doc
      const inningsKey = match.currentInnings === 1 ? 'innings1' : 'innings2';
      match[inningsKey] = {
        battingTeamCode: battingTeam.code,
        battingTeamName: battingTeam.name,
        bowlingTeamCode: bowlingTeam.code,
        runs: nextRuns,
        wickets: nextWickets,
        legalBalls: nextLegalBalls,
        overs: nextOvers,
        runRate: nextRunRate,
        extras: nextExtras,
        status: 'live',
        highlights: match[inningsKey] ? match[inningsKey].highlights || [] : [],
      };

      const completedOver = isLegal && nextLegalBalls % 6 === 0;
      const isAllOut = nextWickets >= 10;
      const isOversComplete = nextLegalBalls >= match.maxOvers * 6;
      const isTargetChased = match.currentInnings === 2 && match.target && nextRuns >= match.target;
      const isInningsComplete = isAllOut || isOversComplete || isTargetChased;

      // Bring in new batter if wicket fell and innings continues
      if (isWicket && !isAllOut && match.nextBatterIndex < battingTeam.players.length) {
        const incomingIndex = match.nextBatterIndex;
        match.strikerIndex = incomingIndex;
        match.nextBatterIndex = incomingIndex + 1;
        const incomingPlayer = battingTeam.players[incomingIndex];
        await PlayerStatistics.updateOne(
          {
            matchId: match.matchId,
            cycle: match.currentCycle,
            inningsNumber: match.currentInnings,
            playerName: incomingPlayer.name,
          },
          {
            $setOnInsert: {
              teamCode: battingTeam.code,
              teamName: battingTeam.name,
              role: incomingPlayer.role,
              battingOrder: incomingIndex + 1,
            },
            $set: { hasBatted: true, isBatting: true },
          },
          { upsert: true }
        );
      } else if (!isWicket && runsOffBat % 2 === 1) {
        // Odd bat runs swap strike
        const tmp = match.strikerIndex;
        match.strikerIndex = match.nonStrikerIndex;
        match.nonStrikerIndex = tmp;
      }

      // End of over: swap strike & rotate bowler
      if (completedOver && !isInningsComplete) {
        const tmp = match.strikerIndex;
        match.strikerIndex = match.nonStrikerIndex;
        match.nonStrikerIndex = tmp;

        const prevBowlerIdx = match.currentBowlerIndex;
        await PlayerStatistics.updateOne(
          {
            matchId: match.matchId,
            cycle: match.currentCycle,
            inningsNumber: match.currentInnings,
            playerName: bowlers[prevBowlerIdx].name,
          },
          { $set: { isBowling: false } }
        );

        let nextBowlerIdx = (prevBowlerIdx + 1) % bowlers.length;
        if (nextBowlerIdx === prevBowlerIdx && bowlers.length > 1) {
          nextBowlerIdx = (prevBowlerIdx + 1) % bowlers.length;
        }
        match.previousBowlerIndex = prevBowlerIdx;
        match.currentBowlerIndex = nextBowlerIdx;

        const nextBowler = bowlers[nextBowlerIdx];
        await PlayerStatistics.updateOne(
          {
            matchId: match.matchId,
            cycle: match.currentCycle,
            inningsNumber: match.currentInnings,
            playerName: nextBowler.name,
          },
          {
            $setOnInsert: {
              teamCode: bowlingTeam.code,
              teamName: bowlingTeam.name,
              role: nextBowler.role,
            },
            $set: { hasBowled: true, isBowling: true },
          },
          { upsert: true }
        );
      }

      // Refresh embedded currentBatters and currentBowler
      await this._syncCurrentPlayersOnMatch(match, battingTeam, bowlingTeam);

      await match.save();

      // Immediately broadcast delivery BEFORE any AI processing
      const snapshot = this.buildMatchSnapshot(match);
      if (this.wsHub) {
        this.wsHub.broadcastBall(match.matchId, ballDoc, snapshot);
      }

      // Queue async AI commentary job (completely non-blocking)
      if (this.commentaryQueue) {
        this.commentaryQueue.enqueue(match.matchId, nextSeq).catch(() => {});
      }

      // Score predictions if an over completed (or innings ended mid-over)
      if (completedOver || isInningsComplete) {
        await scoreCompletedOver({
          matchId: match.matchId,
          cycle: match.currentCycle,
          innings: match.currentInnings,
          over: overNumber,
          wsHub: this.wsHub,
        });
      }

      // Transition innings or start new match cycle if needed
      if (isInningsComplete) {
        await this._handleInningsCompletion(match);
      }

      this.totalTicks += 1;
      this.lastError = null;
      return {
        ball: ballDoc,
        match: this.buildMatchSnapshot(match),
        updatedStrikerStat,
        updatedBowlerStat,
      };
    } catch (err) {
      this.lastError = err.message;
      throw err;
    } finally {
      this.isTicking = false;
    }
  }

  async _syncCurrentPlayersOnMatch(match, battingTeam, bowlingTeam) {
    const bowlers = getBowlers(bowlingTeam);
    const strikerName = battingTeam.players[match.strikerIndex]?.name;
    const nonStrikerName = battingTeam.players[match.nonStrikerIndex]?.name;
    const bowlerName = bowlers[match.currentBowlerIndex]?.name;

    const names = [strikerName, nonStrikerName, bowlerName].filter(Boolean);
    const statsDocs = await PlayerStatistics.find({
      matchId: match.matchId,
      cycle: match.currentCycle,
      inningsNumber: match.currentInnings,
      playerName: { $in: names },
    }).lean();

    const byName = new Map(statsDocs.map((d) => [d.playerName, d]));

    const buildBatter = (name, onStrike) => {
      const s = byName.get(name) || {};
      return {
        name,
        runs: s.runs || 0,
        ballsFaced: s.ballsFaced || 0,
        fours: s.fours || 0,
        sixes: s.sixes || 0,
        onStrike,
      };
    };

    match.currentBatters = [
      strikerName ? buildBatter(strikerName, true) : null,
      nonStrikerName ? buildBatter(nonStrikerName, false) : null,
    ].filter(Boolean);

    if (bowlerName) {
      const bw = byName.get(bowlerName) || {};
      match.currentBowler = {
        name: bowlerName,
        oversBalls: bw.oversBalls || 0,
        overs: legalBallsToOvers(bw.oversBalls || 0),
        runsConceded: bw.runsConceded || 0,
        wickets: bw.wickets || 0,
      };
    }
  }

  async _handleInningsCompletion(match) {
    const completedCycle = match.currentCycle;
    const completedInnings = match.currentInnings;
    const completedTeam = getTeamByCode(match.battingTeamCode);
    const bowlingTeam = getTeamByCode(match.bowlingTeamCode);

    const completedInningsDoc = await Innings.findOneAndUpdate(
      { matchId: match.matchId, cycle: completedCycle, inningsNumber: completedInnings },
      { $set: { status: 'completed', endedAt: new Date() } },
      { new: true }
    );

    // Fire-and-forget AI innings summary with 3 verified highlights
    if (completedInningsDoc) {
      this._generateAndSaveHighlights(completedInningsDoc).catch(() => {});
    }

    if (completedInnings === 1) {
      // Save innings1 summary & start innings2
      const inn1Summary = {
        battingTeamCode: completedTeam.code,
        battingTeamName: completedTeam.name,
        bowlingTeamCode: bowlingTeam.code,
        runs: match.runs,
        wickets: match.wickets,
        legalBalls: match.legalBalls,
        overs: match.overs,
        runRate: match.runRate,
        extras: match.extras,
        status: 'completed',
        highlights: [],
      };

      const target = match.runs + 1;
      match.innings1 = inn1Summary;
      match.innings2 = {
        battingTeamCode: bowlingTeam.code,
        battingTeamName: bowlingTeam.name,
        bowlingTeamCode: completedTeam.code,
        runs: 0,
        wickets: 0,
        legalBalls: 0,
        overs: '0.0',
        runRate: '0.00',
        extras: 0,
        status: 'live',
        highlights: [],
      };
      match.currentInnings = 2;
      match.battingTeamCode = bowlingTeam.code;
      match.bowlingTeamCode = completedTeam.code;
      match.runs = 0;
      match.wickets = 0;
      match.legalBalls = 0;
      match.overs = '0.0';
      match.runRate = '0.00';
      match.extras = 0;
      match.target = target;
      match.lastStartedOver = 0;
      match.strikerIndex = 0;
      match.nonStrikerIndex = 1;
      match.nextBatterIndex = 2;
      match.currentBowlerIndex = 0;
      match.previousBowlerIndex = -1;

      await MatchCycle.updateOne(
        { matchId: match.matchId, cycle: completedCycle },
        {
          $set: {
            innings1Summary: {
              teamCode: completedTeam.code,
              teamName: completedTeam.name,
              runs: inn1Summary.runs,
              wickets: inn1Summary.wickets,
              overs: inn1Summary.overs,
              runRate: inn1Summary.runRate,
            },
          },
        }
      );

      await this._ensureCycleAndInningsDocs(match);
      await this._syncCurrentPlayersOnMatch(match, bowlingTeam, completedTeam);
      await match.save();

      if (this.wsHub) {
        this.wsHub.broadcastEvent(match.matchId, {
          type: 'match_state',
          event: 'innings_break',
          matchId: match.matchId,
          match: this.buildMatchSnapshot(match),
        });
      }
      return;
    }

    // Innings 2 completed -> finalize MatchCycle & start a fresh Cycle (seq continues strictly!)
    const inn1Runs = match.innings1.runs || 0;
    const inn2Runs = match.runs;
    let resultText;
    let winner = null;
    if (inn2Runs > inn1Runs) {
      const wicketsLeft = Math.max(1, 10 - match.wickets);
      winner = completedTeam.name;
      resultText = `${completedTeam.name} won by ${wicketsLeft} wicket${wicketsLeft === 1 ? '' : 's'}`;
    } else if (inn1Runs > inn2Runs) {
      const runMargin = inn1Runs - inn2Runs;
      winner = bowlingTeam.name;
      resultText = `${bowlingTeam.name} won by ${runMargin} run${runMargin === 1 ? '' : 's'}`;
    } else {
      resultText = 'Match Tied!';
      winner = 'Tie';
    }

    await MatchCycle.updateOne(
      { matchId: match.matchId, cycle: completedCycle },
      {
        $set: {
          status: 'completed',
          winner,
          resultText,
          innings2Summary: {
            teamCode: completedTeam.code,
            teamName: completedTeam.name,
            runs: match.runs,
            wickets: match.wickets,
            overs: match.overs,
            runRate: match.runRate,
          },
          endedAt: new Date(),
        },
      }
    );

    // Start next cycle, alternating which team bats first
    const nextCycle = completedCycle + 1;
    const nextBattingTeam = nextCycle % 2 === 1 ? TEAMS[0] : TEAMS[1];
    const nextBowlingTeam = nextCycle % 2 === 1 ? TEAMS[1] : TEAMS[0];

    match.currentCycle = nextCycle;
    match.currentInnings = 1;
    match.battingTeamCode = nextBattingTeam.code;
    match.bowlingTeamCode = nextBowlingTeam.code;
    match.runs = 0;
    match.wickets = 0;
    match.legalBalls = 0;
    match.overs = '0.0';
    match.runRate = '0.00';
    match.extras = 0;
    match.target = null;
    match.lastStartedOver = 0;
    match.lastResult = `Cycle ${completedCycle}: ${resultText}`;
    match.strikerIndex = 0;
    match.nonStrikerIndex = 1;
    match.nextBatterIndex = 2;
    match.currentBowlerIndex = 0;
    match.previousBowlerIndex = -1;
    match.innings1 = {
      battingTeamCode: nextBattingTeam.code,
      battingTeamName: nextBattingTeam.name,
      bowlingTeamCode: nextBowlingTeam.code,
      runs: 0,
      wickets: 0,
      legalBalls: 0,
      overs: '0.0',
      runRate: '0.00',
      extras: 0,
      status: 'live',
      highlights: [],
    };
    match.innings2 = {
      battingTeamCode: nextBowlingTeam.code,
      battingTeamName: nextBowlingTeam.name,
      bowlingTeamCode: nextBattingTeam.code,
      runs: 0,
      wickets: 0,
      legalBalls: 0,
      overs: '0.0',
      runRate: '0.00',
      extras: 0,
      status: 'upcoming',
      highlights: [],
    };

    await this._ensureCycleAndInningsDocs(match);
    await this._syncCurrentPlayersOnMatch(match, nextBattingTeam, nextBowlingTeam);
    await match.save();

    if (this.wsHub) {
      this.wsHub.broadcastEvent(match.matchId, {
        type: 'match_state',
        event: 'new_cycle',
        previousResult: resultText,
        matchId: match.matchId,
        match: this.buildMatchSnapshot(match),
      });
    }
  }

  async _generateAndSaveHighlights(inningsDoc) {
    const [topBatters, topBowlers] = await Promise.all([
      PlayerStatistics.find({
        matchId: inningsDoc.matchId,
        cycle: inningsDoc.cycle,
        inningsNumber: inningsDoc.inningsNumber,
        hasBatted: true,
      })
        .sort({ runs: -1, ballsFaced: 1 })
        .limit(3)
        .lean(),
      PlayerStatistics.find({
        matchId: inningsDoc.matchId,
        cycle: inningsDoc.cycle,
        inningsNumber: inningsDoc.inningsNumber,
        hasBowled: true,
      })
        .sort({ wickets: -1, runsConceded: 1 })
        .limit(3)
        .lean(),
    ]);

    const { highlights, source } = await generateInningsSummary(inningsDoc, topBatters, topBowlers);
    await Innings.updateOne(
      { _id: inningsDoc._id },
      { $set: { highlights, highlightsSource: source } }
    );
    if (this.wsHub) {
      this.wsHub.broadcastEvent(inningsDoc.matchId, {
        type: 'innings_highlights',
        matchId: inningsDoc.matchId,
        cycle: inningsDoc.cycle,
        inningsNumber: inningsDoc.inningsNumber,
        highlights,
        source,
      });
    }
  }

  getStatus() {
    return {
      running: this.running,
      instanceId: this.instanceId,
      matchId: this.matchId,
      intervalMs: this.intervalMs,
      maxOvers: this.maxOvers,
      totalTicks: this.totalTicks,
      lastError: this.lastError,
    };
  }
}

const matchSimulator = new MatchSimulator();

module.exports = {
  MatchSimulator,
  matchSimulator,
  pickWeightedOutcome,
};
