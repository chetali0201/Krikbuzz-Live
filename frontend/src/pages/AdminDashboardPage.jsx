import { useState, useEffect, useCallback } from 'react';
import {
  Shield,
  Play,
  Users,
  Activity,
  MessageSquare,
  Target,
  Loader2,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
} from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useMatch } from '../context/MatchContext';
import { formatTime } from '../utils/format';

export default function AdminDashboardPage() {
  const { token } = useAuth();
  const { matchId, refreshMatch } = useMatch();
  const [overview, setOverview] = useState(null);
  const [users, setUsers] = useState([]);
  const [predictions, setPredictions] = useState([]);
  const [chatLogs, setChatLogs] = useState([]);
  const [tab, setTab] = useState('users');
  const [loading, setLoading] = useState(true);
  const [simulating, setSimulating] = useState(false);
  const [error, setError] = useState('');
  const [feedback, setFeedback] = useState('');

  const loadAdminData = useCallback(async () => {
    try {
      const [ovRes, usersRes, predRes, chatRes] = await Promise.all([
        api.adminOverview(token),
        api.adminUsers(token),
        api.adminPredictions(token),
        api.adminChat(token),
      ]);
      setOverview(ovRes);
      setUsers(usersRes.users || []);
      setPredictions(predRes.predictions || []);
      setChatLogs(chatRes.messages || []);
      setError('');
    } catch (err) {
      setError(err.message || 'Unable to load admin telemetry.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  const handleSimulateBall = async () => {
    setSimulating(true);
    setError('');
    setFeedback('');
    try {
      const res = await api.simulate(matchId, token);
      setFeedback(`Simulated delivery #${res.ball.seq}: ${res.ball.eventSummary}`);
      await Promise.all([loadAdminData(), refreshMatch()]);
    } catch (err) {
      setError(err.message || 'Simulation failed.');
    } finally {
      setSimulating(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-blue-400" />
      </div>
    );
  }

  return (
    <main className="mx-auto max-w-6xl px-4 sm:px-6 py-6 sm:py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-white flex items-center gap-2.5">
            <Shield className="w-6 h-6 text-emerald-400" />
            Admin Control Dashboard
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Monitor the simulator, WebSocket hub, users, predictions, and chat moderation.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={loadAdminData}
            className="inline-flex items-center gap-1.5 rounded-lg border border-navy-700 bg-navy-900 px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-navy-600"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
          <button
            type="button"
            onClick={handleSimulateBall}
            disabled={simulating}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
          >
            {simulating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
            Simulate Next Ball
          </button>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-xs text-red-200">
          <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
          <span>{error}</span>
        </div>
      )}

      {feedback && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-200">
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
          <span>{feedback}</span>
        </div>
      )}

      {/* Telemetry Cards */}
      {overview && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="card-surface p-4 space-y-1">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Match Status</span>
              <Activity className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="font-mono text-xl font-bold text-white">
              {overview.match?.runs ?? 0}/{overview.match?.wickets ?? 0}{' '}
              <span className="text-sm text-blue-300">({overview.match?.overs ?? '0.0'})</span>
            </div>
            <div className="text-[11px] text-slate-500">
              Cycle {overview.match?.currentCycle} &middot; Inn {overview.match?.currentInnings} &middot; Seq #{overview.match?.lastSeq}
            </div>
          </div>

          <div className="card-surface p-4 space-y-1">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Simulator &amp; WS</span>
              <Play className="w-4 h-4 text-blue-400" />
            </div>
            <div className="text-xl font-bold text-white">
              {overview.simulator?.running ? (
                <span className="text-emerald-300">Running</span>
              ) : (
                <span className="text-amber-300">Idle</span>
              )}
            </div>
            <div className="text-[11px] text-slate-500">
              {overview.websocket?.connectedClients ?? 0} live sockets &middot; {overview.stats?.balls ?? 0} balls stored
            </div>
          </div>

          <div className="card-surface p-4 space-y-1">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Users &amp; Predictions</span>
              <Users className="w-4 h-4 text-blue-400" />
            </div>
            <div className="font-mono text-xl font-bold text-white">
              {overview.stats?.users ?? 0}{' '}
              <span className="text-xs font-sans font-normal text-slate-400">users</span>
            </div>
            <div className="text-[11px] text-slate-500">
              {overview.stats?.predictions?.total ?? 0} predictions ({overview.stats?.predictions?.scored ?? 0} scored)
            </div>
          </div>

          <div className="card-surface p-4 space-y-1">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Chat Moderation</span>
              <MessageSquare className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="font-mono text-xl font-bold text-white">
              {overview.stats?.chat?.approved ?? 0}{' '}
              <span className="text-xs font-sans font-normal text-slate-400">approved</span>
            </div>
            <div className="text-[11px] text-red-300/80">
              {overview.stats?.chat?.rejected ?? 0} rejected &middot; AI Queue: {overview.aiQueue?.pending ?? 0} pending
            </div>
          </div>
        </div>
      )}

      {/* Detail Tables */}
      <div className="card-surface overflow-hidden">
        <div className="flex items-center gap-1 border-b border-navy-700/80 px-4 py-2.5 overflow-x-auto">
          {[
            { id: 'users', label: `Users (${users.length})`, icon: Users },
            { id: 'predictions', label: `Predictions (${predictions.length})`, icon: Target },
            { id: 'chat', label: `Chat Moderation (${chatLogs.length})`, icon: MessageSquare },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold shrink-0 transition-colors ${
                tab === id
                  ? 'bg-blue-500/15 text-blue-300 border border-blue-500/30'
                  : 'text-slate-400 hover:text-slate-200 border border-transparent'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {label}
            </button>
          ))}
        </div>

        <div className="overflow-x-auto">
          {tab === 'users' && (
            <table className="w-full text-left text-xs">
              <thead className="bg-navy-850 text-slate-400">
                <tr>
                  <th className="py-2.5 px-4">Name</th>
                  <th className="py-2.5 px-3">Email</th>
                  <th className="py-2.5 px-3">Role</th>
                  <th className="py-2.5 px-3 text-right">Points</th>
                  <th className="py-2.5 px-4 text-right">Predictions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-700/60">
                {users.map((u) => (
                  <tr key={u.id}>
                    <td className="py-2.5 px-4 font-medium text-slate-100">{u.name}</td>
                    <td className="py-2.5 px-3 text-slate-400">{u.email}</td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                          u.role === 'admin'
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : 'bg-blue-500/15 text-blue-300'
                        }`}
                      >
                        {u.role}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-white">{u.totalPoints}</td>
                    <td className="py-2.5 px-4 text-right font-mono text-slate-400">{u.totalPredictions}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {tab === 'predictions' && (
            <table className="w-full text-left text-xs">
              <thead className="bg-navy-850 text-slate-400">
                <tr>
                  <th className="py-2.5 px-4">User</th>
                  <th className="py-2.5 px-3">Target</th>
                  <th className="py-2.5 px-3">Pick</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-4 text-right">Points</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-700/60">
                {predictions.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-500">
                      No predictions recorded yet.
                    </td>
                  </tr>
                ) : (
                  predictions.map((p) => (
                    <tr key={p._id}>
                      <td className="py-2.5 px-4 text-slate-200">{p.userName}</td>
                      <td className="py-2.5 px-3 font-mono text-slate-400">
                        C{p.cycle} &middot; Inn {p.innings} Ov {p.over}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-blue-300">{p.bucket}</td>
                      <td className="py-2.5 px-3 text-slate-300">{p.status}</td>
                      <td className="py-2.5 px-4 text-right font-mono text-white">
                        {p.status === 'scored' ? `+${p.pointsEarned}` : '—'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}

          {tab === 'chat' && (
            <table className="w-full text-left text-xs">
              <thead className="bg-navy-850 text-slate-400">
                <tr>
                  <th className="py-2.5 px-4">User</th>
                  <th className="py-2.5 px-3">Message</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3">Source</th>
                  <th className="py-2.5 px-4 text-right">Time</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-700/60">
                {chatLogs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-500">
                      No chat activity yet.
                    </td>
                  </tr>
                ) : (
                  chatLogs.map((m) => (
                    <tr key={m.id}>
                      <td className="py-2.5 px-4 text-slate-200 whitespace-nowrap">{m.userName}</td>
                      <td className="py-2.5 px-3 text-slate-300 max-w-xs truncate">{m.text}</td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                            m.moderationStatus === 'approved'
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : 'bg-red-500/15 text-red-300'
                          }`}
                        >
                          {m.moderationStatus}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-400">{m.moderationSource}</td>
                      <td className="py-2.5 px-4 text-right font-mono text-slate-500 whitespace-nowrap">
                        {formatTime(m.createdAt)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </main>
  );
}
