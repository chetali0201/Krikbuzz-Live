import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { User, Trophy, Target, Mail, Shield, Loader2, ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export default function ProfilePage() {
  const { user, refreshProfile } = useAuth();
  const [recentPredictions, setRecentPredictions] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const data = await refreshProfile();
      if (data && data.recentPredictions) {
        setRecentPredictions(data.recentPredictions);
      }
      setLoading(false);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-blue-400" />
      </div>
    );
  }

  return (
    <main className="mx-auto max-w-4xl px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      <div className="card-surface p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-500/15 border border-blue-500/30 text-blue-300">
            <User className="w-7 h-7" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-white">{user?.name}</h1>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                  user?.role === 'admin'
                    ? 'bg-emerald-500/15 text-emerald-300'
                    : 'bg-blue-500/15 text-blue-300'
                }`}
              >
                {user?.role}
              </span>
            </div>
            <p className="text-sm text-slate-400 flex items-center gap-1.5 mt-0.5">
              <Mail className="w-3.5 h-3.5" />
              {user?.email}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link
            to="/predictions"
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-500"
          >
            Make Prediction
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
          {user?.role === 'admin' && (
            <Link
              to="/admin"
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20"
            >
              <Shield className="w-3.5 h-3.5" />
              Admin
            </Link>
          )}
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="card-surface p-5">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <Trophy className="w-4 h-4 text-emerald-400" />
            Total Points
          </div>
          <div className="mt-2 font-mono text-3xl font-bold text-emerald-300 tabular-nums">
            {user?.totalPoints ?? 0}
          </div>
        </div>
        <div className="card-surface p-5">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <Target className="w-4 h-4 text-blue-400" />
            Predictions Scored
          </div>
          <div className="mt-2 font-mono text-3xl font-bold text-white tabular-nums">
            {user?.totalPredictions ?? 0}
          </div>
        </div>
        <div className="card-surface p-5">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <Target className="w-4 h-4 text-blue-400" />
            Accuracy
          </div>
          <div className="mt-2 font-mono text-3xl font-bold text-blue-300 tabular-nums">
            {user?.accuracy ?? 0}%
          </div>
        </div>
      </div>

      {/* Recent Predictions */}
      <div className="card-surface overflow-hidden">
        <div className="border-b border-navy-700/80 px-5 py-3.5">
          <h2 className="text-sm font-semibold text-white">Recent Predictions</h2>
        </div>
        {recentPredictions.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-400">
            No predictions yet. Head to the Predictions page to earn points!
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-navy-850 text-slate-400">
                <tr>
                  <th className="py-2.5 px-4">Target</th>
                  <th className="py-2.5 px-3">Pick</th>
                  <th className="py-2.5 px-3">Actual</th>
                  <th className="py-2.5 px-4 text-right">Points</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-700/60">
                {recentPredictions.map((p) => (
                  <tr key={p._id}>
                    <td className="py-2.5 px-4 font-mono text-slate-200">
                      C{p.cycle} &middot; Inn {p.innings} Ov {p.over}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-blue-300">{p.bucket}</td>
                    <td className="py-2.5 px-3 font-mono text-slate-300">
                      {p.status === 'scored' ? `${p.actualRuns} (${p.actualBucket})` : 'Pending'}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono font-bold text-emerald-300">
                      {p.status === 'scored' ? `+${p.pointsEarned}` : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </main>
  );
}
