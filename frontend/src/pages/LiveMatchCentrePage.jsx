import { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  MessageSquare,
  Sparkles,
  ListOrdered,
  Table2,
  Target,
  Trophy,
  Loader2,
  AlertCircle,
  RefreshCw,
} from 'lucide-react';
import Scoreboard from '../components/Scoreboard';
import CommentaryFeed from '../components/CommentaryFeed';
import ScorecardTable from '../components/ScorecardTable';
import FanChatPanel from '../components/FanChatPanel';
import AskMatchPanel from '../components/AskMatchPanel';
import { useMatch } from '../context/MatchContext';

export default function LiveMatchCentrePage() {
  const {
    match,
    balls,
    scorecard,
    leaderboard,
    completedCycles,
    connectionStatus,
    initialLoading,
    loadError,
    matchBanner,
    lastPredictionEvent,
    refreshMatch,
  } = useMatch();

  const [mainTab, setMainTab] = useState('commentary'); // commentary | scorecard
  const [sidebarTab, setSidebarTab] = useState('chat'); // chat | ask

  if (initialLoading) {
    return (
      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 py-24 flex flex-col items-center gap-3 text-slate-400">
        <Loader2 className="w-7 h-7 animate-spin text-blue-400" />
        <p className="text-sm">Connecting to Krikbuzz Live broadcast...</p>
      </div>
    );
  }

  if (loadError && !match) {
    return (
      <div className="mx-auto max-w-lg px-4 py-20 text-center">
        <div className="card-surface p-8 space-y-4">
          <AlertCircle className="w-8 h-8 text-red-400 mx-auto" />
          <h1 className="text-lg font-bold text-white">Unable to Load Live Match</h1>
          <p className="text-sm text-slate-400">{loadError}</p>
          <button
            type="button"
            onClick={refreshMatch}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500"
          >
            <RefreshCw className="w-4 h-4" />
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <main className="mx-auto max-w-[1440px] px-4 sm:px-6 py-5 sm:py-6 space-y-5">
      {/* Live Status Banners */}
      {matchBanner && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-sm font-medium text-emerald-200 flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{matchBanner.text}</span>
        </div>
      )}

      {lastPredictionEvent && Date.now() - lastPredictionEvent.receivedAt < 10000 && (
        <div className="rounded-xl border border-blue-500/40 bg-blue-500/10 px-4 py-2 text-xs text-blue-200 flex items-center justify-between gap-2">
          <span>
            Over {lastPredictionEvent.innings}.{lastPredictionEvent.over} settled:{' '}
            <strong className="font-mono">{lastPredictionEvent.actualRuns} runs</strong> (Bucket{' '}
            <strong className="font-mono">{lastPredictionEvent.actualBucket}</strong>). Leaderboard updated!
          </span>
          <Link to="/leaderboard" className="text-blue-300 underline shrink-0">
            View ranks
          </Link>
        </div>
      )}

      {/* Primary Broadcast Scoreboard */}
      <Scoreboard match={match} recentBalls={balls} connectionStatus={connectionStatus} />

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left: Commentary & Scorecard */}
        <div className="lg:col-span-8 space-y-5">
          <div className="card-surface overflow-hidden">
            <div className="flex items-center justify-between border-b border-navy-700/80 px-4 py-2.5">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setMainTab('commentary')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    mainTab === 'commentary'
                      ? 'bg-blue-500/15 text-blue-300 border border-blue-500/30'
                      : 'text-slate-400 hover:text-slate-200 border border-transparent'
                  }`}
                >
                  <ListOrdered className="w-3.5 h-3.5" />
                  Ball-by-Ball
                </button>
                <button
                  type="button"
                  onClick={() => setMainTab('scorecard')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                    mainTab === 'scorecard'
                      ? 'bg-blue-500/15 text-blue-300 border border-blue-500/30'
                      : 'text-slate-400 hover:text-slate-200 border border-transparent'
                  }`}
                >
                  <Table2 className="w-3.5 h-3.5" />
                  Scorecard
                </button>
              </div>
              <span className="text-[11px] font-mono text-slate-500 hidden sm:inline">
                {balls.length} recent deliveries
              </span>
            </div>
            <div className="p-4">
              {mainTab === 'commentary' ? (
                <CommentaryFeed balls={balls} />
              ) : (
                <ScorecardTable scorecard={scorecard} activeInnings={match?.currentInnings || 1} />
              )}
            </div>
          </div>

          {/* Quick Links Row: Predictions + Mini Leaderboard */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="card-surface p-4 flex flex-col justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-blue-300">
                  <Target className="w-4 h-4" />
                  Over Predictions
                </div>
                <p className="text-sm text-slate-200 font-medium">
                  Predict runs for upcoming overs
                </p>
                <p className="text-xs text-slate-400">
                  Score <strong className="text-emerald-300">10 pts</strong> for exact bucket,{' '}
                  <strong className="text-blue-300">3 pts</strong> for adjacent.
                </p>
              </div>
              <Link
                to="/predictions"
                className="inline-flex items-center justify-center rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-500 transition-colors"
              >
                Open Predictions
              </Link>
            </div>

            <div className="card-surface p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-300">
                  <Trophy className="w-4 h-4" />
                  Top Fans
                </span>
                <Link to="/leaderboard" className="text-xs text-blue-400 hover:underline">
                  Full board
                </Link>
              </div>
              {leaderboard.length === 0 ? (
                <p className="text-xs text-slate-500 py-3">
                  No scored predictions yet. Make a pick to claim #1!
                </p>
              ) : (
                <div className="space-y-1.5">
                  {leaderboard.slice(0, 3).map((entry) => (
                    <div
                      key={entry.userId}
                      className="flex items-center justify-between rounded-lg bg-navy-850 px-3 py-1.5 text-xs"
                    >
                      <span className="text-slate-200 truncate">
                        <span className="font-mono text-slate-400 mr-2">#{entry.rank}</span>
                        {entry.name}
                      </span>
                      <span className="font-mono font-bold text-emerald-300 tabular-nums">
                        {entry.totalPoints} pts
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Recent Completed Match Cycles */}
          {completedCycles.length > 0 && (
            <div className="card-surface p-4 space-y-2.5">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Recent Completed Cycles
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {completedCycles.slice(0, 4).map((cycle) => (
                  <div key={cycle.cycle} className="rounded-xl border border-navy-700/80 bg-navy-850 p-3 text-xs space-y-1">
                    <div className="flex items-center justify-between text-slate-400">
                      <span className="font-mono">Cycle #{cycle.cycle}</span>
                      <span className="text-emerald-300 font-medium">{cycle.winner}</span>
                    </div>
                    <p className="text-slate-200 font-medium">{cycle.resultText}</p>
                    <div className="text-[11px] font-mono text-slate-400">
                      {cycle.innings1Summary?.teamCode} {cycle.innings1Summary?.runs}/{cycle.innings1Summary?.wickets}{' '}
                      vs {cycle.innings2Summary?.teamCode} {cycle.innings2Summary?.runs}/{cycle.innings2Summary?.wickets}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right Sidebar: Fan Chat & Ask the Match */}
        <aside className="lg:col-span-4 card-surface overflow-hidden lg:sticky lg:top-20">
          <div className="grid grid-cols-2 border-b border-navy-700/80 bg-navy-900/70">
            <button
              type="button"
              onClick={() => setSidebarTab('chat')}
              className={`inline-flex items-center justify-center gap-2 py-3 text-xs font-semibold border-b-2 transition-colors ${
                sidebarTab === 'chat'
                  ? 'border-blue-500 text-blue-300 bg-blue-500/[0.06]'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              Fan Chat
            </button>
            <button
              type="button"
              onClick={() => setSidebarTab('ask')}
              className={`inline-flex items-center justify-center gap-2 py-3 text-xs font-semibold border-b-2 transition-colors ${
                sidebarTab === 'ask'
                  ? 'border-emerald-500 text-emerald-300 bg-emerald-500/[0.06]'
                  : 'border-transparent text-slate-400 hover:text-slate-200'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              Ask the Match
            </button>
          </div>
          <div className="p-4">
            {sidebarTab === 'chat' ? <FanChatPanel /> : <AskMatchPanel />}
          </div>
        </aside>
      </div>
    </main>
  );
}
