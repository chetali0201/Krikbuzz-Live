import { Trophy, Medal, RefreshCw } from 'lucide-react';
import { useMatch } from '../context/MatchContext';
import { useAuth } from '../context/AuthContext';

export default function LeaderboardPage() {
  const { leaderboard, refreshLeaderboard } = useMatch();
  const { user } = useAuth();

  const rankBadge = (rank) => {
    if (rank === 1) {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/15 border border-amber-400/40 px-2 py-0.5 font-mono text-xs font-bold text-amber-300">
          <Medal className="w-3.5 h-3.5" /> 1
        </span>
      );
    }
    if (rank === 2) {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-slate-300/15 border border-slate-300/40 px-2 py-0.5 font-mono text-xs font-bold text-slate-200">
          <Medal className="w-3.5 h-3.5" /> 2
        </span>
      );
    }
    if (rank === 3) {
      return (
        <span className="inline-flex items-center gap-1 rounded-full bg-orange-400/15 border border-orange-400/40 px-2 py-0.5 font-mono text-xs font-bold text-orange-300">
          <Medal className="w-3.5 h-3.5" /> 3
        </span>
      );
    }
    return <span className="font-mono text-xs text-slate-400 pl-2">#{rank}</span>;
  };

  return (
    <main className="mx-auto max-w-5xl px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2.5">
            <Trophy className="w-6 h-6 text-emerald-400" />
            Live Leaderboard
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Rankings update automatically after every completed over.
          </p>
        </div>
        <button
          type="button"
          onClick={refreshLeaderboard}
          className="inline-flex items-center gap-2 rounded-lg border border-navy-700 bg-navy-900 px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-navy-600"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh
        </button>
      </div>

      <div className="card-surface overflow-hidden">
        {leaderboard.length === 0 ? (
          <div className="py-16 text-center space-y-2">
            <Trophy className="w-8 h-8 text-slate-600 mx-auto" />
            <p className="text-sm font-medium text-slate-300">No leaderboard entries yet</p>
            <p className="text-xs text-slate-500">
              Submit over predictions and earn points once overs complete.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-navy-850 text-xs text-slate-400 uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-4 font-medium">Rank</th>
                  <th className="py-3 px-4 font-medium">Fan</th>
                  <th className="py-3 px-3 font-medium text-right">Points</th>
                  <th className="py-3 px-3 font-medium text-right">Correct</th>
                  <th className="py-3 px-3 font-medium text-right">Total</th>
                  <th className="py-3 px-4 font-medium text-right">Accuracy</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-700/60">
                {leaderboard.map((row) => {
                  const isMe = user && row.userId === user.id;
                  return (
                    <tr
                      key={row.userId}
                      className={`transition-colors ${
                        isMe
                          ? 'bg-blue-500/15'
                          : row.rank === 1
                            ? 'bg-amber-400/[0.04]'
                            : row.rank === 2
                              ? 'bg-slate-300/[0.03]'
                              : row.rank === 3
                                ? 'bg-orange-400/[0.03]'
                                : 'hover:bg-navy-850/50'
                      }`}
                    >
                      <td className="py-3.5 px-4">{rankBadge(row.rank)}</td>
                      <td className="py-3.5 px-4 font-medium text-slate-100">
                        {row.name}
                        {isMe && (
                          <span className="ml-2 rounded bg-blue-500/25 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-blue-300">
                            You
                          </span>
                        )}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono font-bold text-emerald-300 tabular-nums">
                        {row.totalPoints}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono text-slate-200 tabular-nums">
                        {row.correctPredictions}
                      </td>
                      <td className="py-3.5 px-3 text-right font-mono text-slate-400 tabular-nums">
                        {row.totalPredictions}
                      </td>
                      <td className="py-3.5 px-4 text-right font-mono text-slate-200 tabular-nums">
                        {row.accuracy}%
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </main>
  );
}
