import { useState, useRef, useEffect } from 'react';
import { Sparkles, Send, Loader2, AlertCircle, ShieldCheck } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useMatch } from '../context/MatchContext';

const SUGGESTED_QUESTIONS = [
  'What is the current score?',
  'Who is the top scorer?',
  'How many runs were scored in the last over?',
  'What happened in the last five deliveries?',
];

export default function AskMatchPanel() {
  const { token } = useAuth();
  const { matchId } = useMatch();
  const [question, setQuestion] = useState('');
  const [history, setHistory] = useState([
    {
      role: 'assistant',
      text: 'Ask me anything about the live match! Every answer is grounded directly in verified scoreboard data.',
      source: 'system',
    },
  ]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [history.length, loading]);

  const ask = async (rawQuestion) => {
    const trimmed = rawQuestion.trim();
    if (!trimmed || loading) return;

    setError('');
    setHistory((prev) => [...prev, { role: 'user', text: trimmed }]);
    setQuestion('');
    setLoading(true);

    try {
      const res = await api.askMatch(matchId, trimmed, token);
      setHistory((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: res.answer,
          source: res.source || 'verified-facts',
        },
      ]);
    } catch (err) {
      setError(err.message || 'Unable to get an answer right now.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    ask(question);
  };

  return (
    <div className="flex flex-col h-[460px]">
      <div className="flex items-center justify-between text-[11px] text-slate-400 pb-2 border-b border-navy-700/70">
        <span className="inline-flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-blue-400" />
          Grounded AI Match Assistant
        </span>
        <span className="inline-flex items-center gap-1 text-emerald-400">
          <ShieldCheck className="w-3 h-3" />
          Fact-checked
        </span>
      </div>

      {/* History */}
      <div className="flex-1 overflow-y-auto py-3 space-y-2.5 pr-1">
        {history.map((item, idx) => (
          <div
            key={idx}
            className={`rounded-xl border px-3 py-2.5 text-xs leading-relaxed ${
              item.role === 'user'
                ? 'border-blue-500/30 bg-blue-500/15 text-blue-50 ml-8'
                : 'border-navy-700 bg-navy-850 text-slate-200 mr-4'
            }`}
          >
            <p className="whitespace-pre-wrap">{item.text}</p>
            {item.role === 'assistant' && item.source && item.source !== 'system' && (
              <span className="mt-1.5 inline-block rounded bg-navy-800 px-1.5 py-0.5 text-[10px] text-slate-400">
                Source: {item.source === 'gemini' ? 'Gemini + DB Facts' : item.source === 'guardrail' ? 'Safety Guardrail' : 'Verified DB Facts'}
              </span>
            )}
          </div>
        ))}
        {loading && (
          <div className="flex items-center gap-2 rounded-xl border border-navy-700 bg-navy-850 px-3 py-2.5 text-xs text-slate-400 mr-8">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-400" />
            Checking verified match stats...
          </div>
        )}
        <div ref={bottomRef} />
      </div>

      {/* Quick Prompts */}
      <div className="flex gap-1.5 overflow-x-auto pb-2">
        {SUGGESTED_QUESTIONS.map((q) => (
          <button
            key={q}
            type="button"
            disabled={loading}
            onClick={() => ask(q)}
            className="shrink-0 rounded-full border border-navy-700 bg-navy-850 px-2.5 py-1 text-[11px] text-slate-300 hover:border-blue-500/40 hover:text-blue-200 transition-colors"
          >
            {q}
          </button>
        ))}
      </div>

      {error && (
        <div className="mb-2 flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-2.5 py-2 text-[11px] text-red-200">
          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-red-400" />
          <span>{error}</span>
        </div>
      )}

      {/* Input */}
      <form onSubmit={handleSubmit} className="flex items-center gap-2 pt-2 border-t border-navy-700/70">
        <input
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          maxLength={400}
          placeholder="Ask about score, wickets, top scorer..."
          className="flex-1 min-w-0 rounded-lg border border-navy-700 bg-navy-850 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
        />
        <button
          type="submit"
          disabled={loading || !question.trim()}
          className="inline-flex items-center justify-center rounded-lg bg-emerald-600 px-3 py-2 text-white hover:bg-emerald-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          aria-label="Ask match assistant"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
}
