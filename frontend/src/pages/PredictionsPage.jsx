import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Target, Lock, CheckCircle2, Clock, AlertCircle, Loader2, Trophy } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useMatch } from '../context/MatchContext';

const BUCKET_META = [
  { id: '0-5', label: '0-5 runs', desc: 'Quiet / tight over' },
  { id: '6-10', label: '6-10 runs', desc: 'Balanced scoring over' },
  { id: '11+', label: '11+ runs', desc: 'Big boundary over' },
];

export default function PredictionsPage() {
  const { token, isAuthenticated } = useAuth();
  const { matchId, match, lastPredictionEvent } = useMatch();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [selectedOver, setSelectedOver] = useState(null);
  const [selectedBucket, setSelectedBucket] = useState('6-10');

  const fetchPredictions = useCallback(async () => {
    try {
      const res = await api.getPredictions(matchId, token);
      setData(res);
      setError('');
      setSelectedOver((prev) => {
        if (prev) {
          const stillOpen = res.upcomingOvers.find(
            (o) => o.innings === prev.innings && o.over === prev.over && o.isOpen
          );
          if (stillOpen) return prev;
        }
        const firstOpen = res.upcomingOvers.find((o) => o.isOpen);
        return firstOpen ? { innings: firstOpen.innings, over: firstOpen.over } : null;
      });
    } catch (err) {
      setError(err.message || 'Failed to load predictions.');
    } finally {
      setLoading(false);
    }
  }, [matchId, token]);

  useEffect(() => {
    fetchPredictions();
    const timer = setInterval(fetchPredictions, 6000);
    return () => clearInterval(timer);
  }, [fetchPredictions]);

  useEffect(() => {
    if (lastPredictionEvent) {
      fetchPredictions();
    }
  }, [lastPredictionEvent, fetchPredictions]);

  const handleSubmit = async () => {
    if (!isAuthenticated || !selectedOver || !selectedBucket) return;
    setSubmitting(true);
    setError('');
    setSuccess('');
    try {
      await api.submitPrediction(
        matchId,
        {
          innings: selectedOver.innings,
          over: selectedOver.over,
          bucket: selectedBucket,
        },
        token
      );
      setSuccess(
        `Prediction locked in: ${selectedBucket} runs for Innings ${selectedOver.innings}, Over ${selectedOver.over}.`
      );
      await fetchPredictions();
    } catch (err) {
      setError(err.message || 'Could not submit prediction.');
    } finally {
      setSubmitting(false);
    }
  };

  const openOvers = (data?.upcomingOvers || []).filter((o) => o.isOpen);
  const myPredictions = data?.predictions || [];
  const existingForSelected = selectedOver
    ? myPredictions.find(
        (p) =>
          p.cycle === data?.currentCycle &&
          p.innings === selectedOver.innings &&
          p.over === selectedOver.over
      )
    : null;

  return (
    <main className="mx-auto max-w-5xl px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2.5">
            <Target className="w-6 h-6 text-blue-400" />
            Over Predictions
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Predict total runs before an over begins. Exact = <span className="text-emerald-300 font-semibold">10 pts</span>, Adjacent = <span className="text-blue-300 font-semibold">3 pts</span>, Non-adjacent = 0 pts.
          </p>
        </div>
        {match && (
          <div className="rounded-xl border border-navy-700 bg-navy-900 px-3.5 py-2 text-xs font-mono text-slate-300">
            Cycle #{match.currentCycle} &middot; Inn {match.currentInnings} &middot;{' '}
            <span className="text-white font-bold">
              {match.runs}/{match.wickets} ({match.overs})
            </span>
          </div>
        )}
      </div>

      {loading ? (
        <div className="card-surface py-16 flex justify-center">
          <Loader2 className="w-6 h-6 animate-spin text-blue-400" />
        </div>
      ) : (
        <>
          {/* Prediction Builder */}
          <section className="card-surface p-5 sm:p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white">Upcoming Overs</h2>
              <span className="text-xs text-slate-400">
                {openOvers.length} open for predictions
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              {(data?.upcomingOvers || []).map((o) => {
                const isSelected =
                  selectedOver &&
                  selectedOver.innings === o.innings &&
                  selectedOver.over === o.over;
                const alreadyPicked = myPredictions.some(
                  (p) =>
                    p.cycle === o.cycle && p.innings === o.innings && p.over === o.over
                );

                return (
                  <button
                    key={`${o.innings}-${o.over}`}
                    type="button"
                    disabled={!o.isOpen}
                    onClick={() => setSelectedOver({ innings: o.innings, over: o.over })}
                    className={`rounded-xl border p-3 text-left transition-all ${
                      !o.isOpen
                        ? 'border-navy-700/60 bg-navy-900/50 text-slate-500 cursor-not-allowed'
                        : isSelected
                          ? 'border-blue-500 bg-blue-500/15 text-white'
                          : 'border-navy-700 bg-navy-850 text-slate-200 hover:border-navy-600'
                    }`}
                  >
                    <div className="flex items-center justify-between text-[11px] font-mono mb-1">
                      <span>INN {o.innings}</span>
                      {o.isOpen ? (
                        alreadyPicked ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <Clock className="w-3.5 h-3.5 text-blue-400" />
                        )
                      ) : (
                        <Lock className="w-3.5 h-3.5 text-slate-500" />
                      )}
                    </div>
                    <div className="text-sm font-bold">Over {o.over}</div>
                    <div className="text-[11px] mt-0.5">
                      {!o.isOpen ? 'Locked' : alreadyPicked ? 'Submitted' : 'Open'}
                    </div>
                  </button>
                );
              })}
            </div>

            {selectedOver && (
              <div className="pt-4 border-t border-navy-700/70 space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-medium text-slate-200">
                    Pick run range for <strong className="text-white">Innings {selectedOver.innings}, Over {selectedOver.over}</strong>
                  </span>
                  {existingForSelected && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2.5 py-0.5 text-xs text-emerald-300">
                      <CheckCircle2 className="w-3 h-3" />
                      Picked: {existingForSelected.bucket}
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {BUCKET_META.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      disabled={Boolean(existingForSelected) || submitting}
                      onClick={() => setSelectedBucket(b.id)}
                      className={`rounded-xl border p-4 text-left transition-all ${
                        selectedBucket === b.id
                          ? 'border-emerald-500 bg-emerald-500/15 text-white'
                          : 'border-navy-700 bg-navy-850 text-slate-300 hover:border-navy-600'
                      } disabled:opacity-60 disabled:cursor-not-allowed`}
                    >
                      <div className="font-mono text-lg font-bold">{b.label}</div>
                      <div className="text-xs text-slate-400 mt-0.5">{b.desc}</div>
                    </button>
                  ))}
                </div>

                {error && (
                  <div className="flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-200">
                    <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
                    <span>{error}</span>
                  </div>
                )}

                {success && (
                  <div className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
                    <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
                    <span>{success}</span>
                  </div>
                )}

                {isAuthenticated ? (
                  <button
                    type="button"
                    disabled={submitting || Boolean(existingForSelected)}
                    onClick={handleSubmit}
                    className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                    {existingForSelected ? 'Already Submitted for This Over' : 'Submit Prediction'}
                  </button>
                ) : (
                  <p className="text-sm text-slate-400">
                    <Link to="/login" className="text-blue-400 font-semibold hover:underline">
                      Log in
                    </Link>{' '}
                    or{' '}
                    <Link to="/signup" className="text-blue-400 font-semibold hover:underline">
                      create a free account
                    </Link>{' '}
                    to submit predictions and compete on the leaderboard.
                  </p>
                )}
              </div>
            )}
          </section>

          {/* Prediction History */}
          <section className="card-surface overflow-hidden">
            <div className="flex items-center justify-between border-b border-navy-700/80 px-5 py-3.5">
              <h2 className="text-sm font-semibold text-white">Your Prediction History</h2>
              <Link to="/leaderboard" className="inline-flex items-center gap-1.5 text-xs text-emerald-300 hover:underline">
                <Trophy className="w-3.5 h-3.5" />
                View Leaderboard
              </Link>
            </div>
            {!isAuthenticated ? (
              <p className="p-6 text-center text-sm text-slate-400">
                Sign in to view your prediction history and earned points.
              </p>
            ) : myPredictions.length === 0 ? (
              <p className="p-6 text-center text-sm text-slate-400">
                You have not placed any predictions yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-navy-850 text-slate-400">
                    <tr>
                      <th className="py-2.5 px-4 font-medium">Cycle / Over</th>
                      <th className="py-2.5 px-3 font-medium">Your Pick</th>
                      <th className="py-2.5 px-3 font-medium">Actual</th>
                      <th className="py-2.5 px-3 font-medium">Status</th>
                      <th className="py-2.5 px-4 font-medium text-right">Points</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-navy-700/60">
                    {myPredictions.map((p) => (
                      <tr key={p._id || p.id}>
                        <td className="py-3 px-4 font-mono text-slate-200">
                          C{p.cycle} &middot; Inn {p.innings} &middot; Ov {p.over}
                        </td>
                        <td className="py-3 px-3 font-mono font-semibold text-blue-300">
                          {p.bucket}
                        </td>
                        <td className="py-3 px-3 font-mono text-slate-300">
                          {p.status === 'scored' ? `${p.actualRuns} (${p.actualBucket})` : '—'}
                        </td>
                        <td className="py-3 px-3">
                          {p.status === 'scored' ? (
                            <span
                              className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ${
                                p.pointsEarned === 10
                                  ? 'bg-emerald-500/15 text-emerald-300'
                                  : p.pointsEarned === 3
                                    ? 'bg-blue-500/15 text-blue-300'
                                    : 'bg-navy-800 text-slate-400'
                              }`}
                            >
                              {p.pointsEarned === 10 ? 'Exact' : p.pointsEarned === 3 ? 'Close' : 'Missed'}
                            </span>
                          ) : (
                            <span className="inline-flex rounded-full bg-amber-500/15 px-2 py-0.5 text-[11px] text-amber-300">
                              Pending
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-white tabular-nums">
                          {p.status === 'scored' ? `+${p.pointsEarned}` : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </main>
  );
}
