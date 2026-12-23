import { Activity, Target, Zap, Shield } from 'lucide-react';
import BallBadge from './BallBadge';
import { calcStrikeRate, calcEconomy } from '../utils/format';

export default function Scoreboard({ match, recentBalls = [], connectionStatus }) {
  if (!match) return null;

  const teamA = match.teams?.teamA || { code: 'COR', name: 'Coastal Royals', shortName: 'Royals', color: '#3b82f6' };
  const teamB = match.teams?.teamB || { code: 'DCT', name: 'Deccan Titans', shortName: 'Titans', color: '#10b981' };
  const battingTeam = match.battingTeamCode === teamA.code ? teamA : teamB;
  const bowlingTeam = match.bowlingTeamCode === teamA.code ? teamA : teamB;

  const currentBatters = match.currentBatters || [];
  const currentBowler = match.currentBowler;
  const lastTwelve = [...recentBalls].slice(0, 12).reverse();

  const ballsRemaining =
    match.currentInnings === 2 && match.target
      ? Math.max(0, (match.maxOvers || 5) * 6 - (match.legalBalls || 0))
      : null;
  const runsNeeded =
    match.currentInnings === 2 && match.target ? Math.max(0, match.target - match.runs) : null;

  return (
    <section className="card-surface overflow-hidden shadow-broadcast">
      {/* Top Broadcast Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-navy-700/80 bg-navy-900/90 px-4 sm:px-6 py-2.5">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="inline-flex items-center gap-1.5 rounded bg-emerald-500/15 border border-emerald-500/40 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-emerald-300">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 live-dot" />
            LIVE
          </span>
          <span className="text-xs font-mono text-slate-400">ID: {match.matchId}</span>
          <span className="hidden sm:inline text-navy-600">|</span>
          <span className="hidden sm:inline text-xs text-slate-300 truncate">
            {match.format || 'T5 Live'} &middot; Cycle {match.currentCycle} &middot; Innings {match.currentInnings}
          </span>
        </div>
        <div className="flex items-center gap-3 text-xs text-slate-400">
          <span className="hidden md:inline">{match.venue}</span>
          <span className="font-mono text-[11px] text-blue-300">
            Seq #{match.lastSeq || 0}
          </span>
          <span
            className={`text-[11px] font-medium ${
              connectionStatus === 'Live'
                ? 'text-emerald-400'
                : connectionStatus === 'Reconnecting'
                  ? 'text-amber-400'
                  : 'text-red-400'
            }`}
          >
            &bull; {connectionStatus}
          </span>
        </div>
      </div>

      {/* Main Score Block */}
      <div className="px-4 sm:px-6 py-5 sm:py-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          {/* Teams & Score */}
          <div className="space-y-2">
            <div className="flex items-center gap-2.5">
              <span
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-xs font-extrabold text-white"
                style={{ backgroundColor: battingTeam.color || '#3b82f6' }}
              >
                {battingTeam.code}
              </span>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-lg sm:text-xl font-bold text-white tracking-tight">
                    {battingTeam.name}
                  </h1>
                  <span className="text-xs font-medium text-slate-400">
                    vs {bowlingTeam.name}
                  </span>
                </div>
                <p className="text-xs text-slate-400">
                  {match.currentInnings === 1
                    ? `1st Innings Batting · Max ${match.maxOvers} Overs`
                    : `Chasing ${match.target} · 2nd Innings`}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 pt-1">
              <div className="font-mono text-4xl sm:text-5xl font-bold tracking-tight text-white tabular-nums">
                {match.runs}
                <span className="text-slate-500">/</span>
                {match.wickets}
              </div>
              <div className="font-mono text-lg sm:text-xl font-semibold text-blue-300 tabular-nums">
                ({match.overs} ov)
              </div>
              <div className="flex items-center gap-1.5 rounded-lg border border-navy-700 bg-navy-850 px-2.5 py-1 text-xs font-medium text-slate-300">
                <Activity className="w-3.5 h-3.5 text-emerald-400" />
                <span>CRR</span>
                <span className="font-mono font-semibold text-white tabular-nums">{match.runRate}</span>
              </div>
              <div className="rounded-lg border border-navy-700 bg-navy-850 px-2.5 py-1 text-xs text-slate-400">
                Extras <span className="font-mono font-semibold text-slate-200">{match.extras || 0}</span>
              </div>
            </div>

            {runsNeeded !== null && (
              <div className="inline-flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-200">
                <Target className="w-3.5 h-3.5 text-emerald-400" />
                <span>
                  Need <strong className="font-mono">{runsNeeded}</strong> run{runsNeeded === 1 ? '' : 's'} from{' '}
                  <strong className="font-mono">{ballsRemaining}</strong> ball{ballsRemaining === 1 ? '' : 's'}
                </span>
              </div>
            )}

            {match.currentInnings === 2 && match.innings1?.status === 'completed' && (
              <p className="text-xs text-slate-400">
                {match.innings1.battingTeamName}:{' '}
                <span className="font-mono text-slate-200">
                  {match.innings1.runs}/{match.innings1.wickets} ({match.innings1.overs})
                </span>
              </p>
            )}

            {match.lastResult && match.currentInnings === 1 && (
              <p className="text-xs text-slate-400">
                Previous result: <span className="text-slate-200">{match.lastResult}</span>
              </p>
            )}
          </div>

          {/* Active Batters & Bowler */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 lg:min-w-[400px]">
            {/* Current Batters */}
            <div className="rounded-xl border border-navy-700 bg-navy-850/80 p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                <Zap className="w-3 h-3 text-blue-400" />
                At The Crease
              </div>
              {currentBatters.length === 0 ? (
                <p className="text-xs text-slate-500">Waiting for batters...</p>
              ) : (
                <div className="space-y-2">
                  {currentBatters.map((batter) => (
                    <div key={batter.name} className="flex items-center justify-between gap-2 text-xs">
                      <span
                        className={`truncate font-medium ${
                          batter.onStrike ? 'text-white' : 'text-slate-300'
                        }`}
                      >
                        {batter.name}
                        {batter.onStrike && (
                          <span className="ml-1 text-emerald-400 font-bold" title="On strike">*</span>
                        )}
                      </span>
                      <div className="flex items-center gap-2 font-mono tabular-nums shrink-0">
                        <span className="font-semibold text-white">
                          {batter.runs}
                          <span className="text-slate-400 font-normal">({batter.ballsFaced})</span>
                        </span>
                        <span className="hidden sm:inline text-[11px] text-slate-500 w-12 text-right">
                          SR {calcStrikeRate(batter.runs, batter.ballsFaced)}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Current Bowler */}
            <div className="rounded-xl border border-navy-700 bg-navy-850/80 p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                <Shield className="w-3 h-3 text-emerald-400" />
                Current Bowler
              </div>
              {!currentBowler ? (
                <p className="text-xs text-slate-500">Waiting for bowler...</p>
              ) : (
                <div className="space-y-1.5">
                  <div className="text-xs font-semibold text-white truncate">{currentBowler.name}</div>
                  <div className="flex items-center justify-between font-mono text-xs tabular-nums">
                    <span className="text-emerald-300 font-bold">
                      {currentBowler.wickets}-{currentBowler.runsConceded}
                    </span>
                    <span className="text-slate-300">{currentBowler.overs} ov</span>
                    <span className="text-slate-400">
                      Econ {calcEconomy(currentBowler.runsConceded, currentBowler.oversBalls)}
                    </span>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Recent Deliveries Strip */}
        <div className="mt-5 pt-4 border-t border-navy-700/70">
          <div className="flex items-center justify-between gap-2 mb-2.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Recent Deliveries
            </span>
            <div className="hidden sm:flex items-center gap-3 text-[11px] text-slate-400">
              <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-slate-500" /> Dot</span>
              <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-blue-400" /> 4</span>
              <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-400" /> 6</span>
              <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-red-400" /> W</span>
              <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-400" /> Extra</span>
            </div>
          </div>
          {lastTwelve.length === 0 ? (
            <p className="text-xs text-slate-500">Deliveries will appear here as soon as the next ball is bowled.</p>
          ) : (
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {lastTwelve.map((ball) => (
                <BallBadge key={ball.seq} ball={ball} size="sm" />
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
