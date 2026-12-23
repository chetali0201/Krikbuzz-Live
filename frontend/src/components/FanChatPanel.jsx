import { useState, useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Send, MessageSquare, AlertCircle, ShieldCheck, Loader2 } from 'lucide-react';
import { api } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useMatch } from '../context/MatchContext';
import { formatShortTime } from '../utils/format';

export default function FanChatPanel() {
  const { token, user, isAuthenticated } = useAuth();
  const { matchId, chatMessages, addOptimisticChat } = useMatch();
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const bottomRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages.length]);

  const handleSend = async (e) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || !isAuthenticated || sending) return;

    setSending(true);
    setError('');
    try {
      const res = await api.sendChat(matchId, trimmed, token);
      if (res.message) addOptimisticChat(res.message);
      setText('');
    } catch (err) {
      if (err.status === 422) {
        setError(`Blocked by moderation: ${err.message}`);
      } else if (err.status === 429) {
        setError(err.message || 'Slow down! Max 5 messages per 10 seconds.');
      } else {
        setError(err.message || 'Could not send message.');
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="flex flex-col h-[460px]">
      <div className="flex items-center justify-between text-[11px] text-slate-400 pb-2 border-b border-navy-700/70">
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
          AI-moderated live chat
        </span>
        <span>{chatMessages.length} msgs</span>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto py-3 space-y-2.5 pr-1">
        {chatMessages.length === 0 ? (
          <div className="py-12 text-center">
            <MessageSquare className="w-6 h-6 text-slate-600 mx-auto mb-2" />
            <p className="text-xs text-slate-400">No messages yet. Start the conversation!</p>
          </div>
        ) : (
          chatMessages.map((msg) => {
            const isMine = user && msg.userId === user.id;
            return (
              <div
                key={msg.id}
                className={`rounded-xl border px-3 py-2 text-xs ${
                  isMine
                    ? 'border-blue-500/30 bg-blue-500/10 ml-6'
                    : 'border-navy-700/80 bg-navy-850/70 mr-6'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-0.5">
                  <span className={`font-semibold truncate ${isMine ? 'text-blue-300' : 'text-emerald-300'}`}>
                    {msg.userName}
                  </span>
                  <span className="text-[10px] text-slate-500 shrink-0 font-mono">
                    {formatShortTime(msg.createdAt)}
                  </span>
                </div>
                <p className="text-slate-200 break-words leading-relaxed">{msg.text}</p>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* Error */}
      {error && (
        <div className="mb-2 flex items-start gap-2 rounded-lg border border-red-500/30 bg-red-500/10 px-2.5 py-2 text-[11px] text-red-200">
          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-red-400" />
          <span>{error}</span>
        </div>
      )}

      {/* Composer */}
      {isAuthenticated ? (
        <form onSubmit={handleSend} className="flex items-center gap-2 pt-2 border-t border-navy-700/70">
          <input
            type="text"
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={300}
            placeholder="Share your reaction..."
            className="flex-1 min-w-0 rounded-lg border border-navy-700 bg-navy-850 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
          />
          <button
            type="submit"
            disabled={sending || !text.trim()}
            className="inline-flex items-center justify-center rounded-lg bg-blue-600 px-3 py-2 text-white hover:bg-blue-500 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            aria-label="Send chat message"
          >
            {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          </button>
        </form>
      ) : (
        <div className="pt-2 border-t border-navy-700/70 text-center">
          <p className="text-xs text-slate-400">
            <Link to="/login" className="text-blue-400 hover:underline font-medium">
              Log in
            </Link>{' '}
            to join the live fan chat.
          </p>
        </div>
      )}
    </div>
  );
}
