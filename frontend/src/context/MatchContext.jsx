import { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { api, buildWsUrl } from '../services/api';

const MatchContext = createContext(null);
const MATCH_ID = 'demo';

export function MatchProvider({ children }) {
  const [match, setMatch] = useState(null);
  const [balls, setBalls] = useState([]);
  const [scorecard, setScorecard] = useState({ batting: { 1: [], 2: [] }, bowling: { 1: [], 2: [] }, innings: [] });
  const [completedCycles, setCompletedCycles] = useState([]);
  const [chatMessages, setChatMessages] = useState([]);
  const [leaderboard, setLeaderboard] = useState([]);
  const [connectionStatus, setConnectionStatus] = useState('Reconnecting'); // Live | Reconnecting | Offline
  const [initialLoading, setInitialLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [lastPredictionEvent, setLastPredictionEvent] = useState(null);
  const [matchBanner, setMatchBanner] = useState(null);

  const lastSeqRef = useRef(0);
  const seenSeqsRef = useRef(new Set());
  const wsRef = useRef(null);
  const reconnectAttemptRef = useRef(0);
  const reconnectTimerRef = useRef(null);
  const mountedRef = useRef(true);

  const fetchMatchSnapshot = useCallback(async () => {
    try {
      const data = await api.getMatch(MATCH_ID);
      if (!mountedRef.current) return;
      setMatch(data.match);
      setScorecard(data.scorecard || { batting: { 1: [], 2: [] }, bowling: { 1: [], 2: [] }, innings: [] });
      setCompletedCycles(data.completedCycles || []);

      const fetchedBalls = Array.isArray(data.recentBalls) ? data.recentBalls : [];
      for (const b of fetchedBalls) {
        seenSeqsRef.current.add(b.seq);
        if (b.seq > lastSeqRef.current) lastSeqRef.current = b.seq;
      }
      if (data.match && data.match.lastSeq > lastSeqRef.current) {
        lastSeqRef.current = data.match.lastSeq;
      }

      setBalls((prev) => {
        const merged = new Map();
        for (const b of prev) merged.set(b.seq, b);
        for (const b of fetchedBalls) {
          const existing = merged.get(b.seq);
          merged.set(b.seq, existing ? { ...existing, ...b } : b);
        }
        return Array.from(merged.values())
          .sort((a, b) => b.seq - a.seq)
          .slice(0, 60);
      });
      setLoadError('');
    } catch (err) {
      if (!mountedRef.current) return;
      setLoadError(err.message || 'Unable to load match data.');
    }
  }, []);

  const fetchChatAndLeaderboard = useCallback(async () => {
    const [chatRes, lbRes] = await Promise.allSettled([
      api.getChat(MATCH_ID),
      api.getLeaderboard(MATCH_ID),
    ]);
    if (!mountedRef.current) return;
    if (chatRes.status === 'fulfilled') {
      setChatMessages(chatRes.value.messages || []);
    }
    if (lbRes.status === 'fulfilled') {
      setLeaderboard(lbRes.value.leaderboard || []);
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    (async () => {
      setInitialLoading(true);
      await Promise.all([fetchMatchSnapshot(), fetchChatAndLeaderboard()]);
      if (mountedRef.current) setInitialLoading(false);
    })();

    const connectWebSocket = () => {
      if (!mountedRef.current) return;
      if (wsRef.current) {
        try {
          wsRef.current.onclose = null;
          wsRef.current.close();
        } catch (_err) {
          // Ignore close error
        }
      }

      const since = lastSeqRef.current > 0 ? lastSeqRef.current : null;
      const wsUrl = buildWsUrl(MATCH_ID, since);
      setConnectionStatus(reconnectAttemptRef.current === 0 ? 'Reconnecting' : 'Reconnecting');

      let socket;
      try {
        socket = new WebSocket(wsUrl);
      } catch (_err) {
        setConnectionStatus('Offline');
        scheduleReconnect();
        return;
      }

      wsRef.current = socket;

      socket.onopen = () => {
        if (!mountedRef.current) return;
        reconnectAttemptRef.current = 0;
        setConnectionStatus('Live');
      };

      socket.onmessage = (event) => {
        if (!mountedRef.current) return;
        let msg;
        try {
          msg = JSON.parse(event.data);
        } catch (_err) {
          return;
        }

        if (msg.type === 'ball') {
          if (seenSeqsRef.current.has(msg.seq)) return;
          seenSeqsRef.current.add(msg.seq);
          if (msg.seq > lastSeqRef.current) {
            lastSeqRef.current = msg.seq;
          }

          setBalls((prev) => [msg, ...prev.filter((b) => b.seq !== msg.seq)].slice(0, 60));

          if (msg.match) {
            setMatch((prev) => ({ ...(prev || {}), ...msg.match, id: msg.match.matchId }));
          }

          // Refresh detailed scorecard cleanly on wicket, over completion, or first delivery
          if (msg.isWicket || (msg.isLegal && msg.legalBallsAfter % 6 === 0) || seenSeqsRef.current.size <= 2) {
            fetchMatchSnapshot();
          }
          return;
        }

        if (msg.type === 'commentary') {
          setBalls((prev) =>
            prev.map((b) =>
              b.seq === msg.seq
                ? { ...b, commentary: msg.commentary, commentarySource: msg.commentarySource }
                : b
            )
          );
          return;
        }

        if (msg.type === 'chat' && msg.message) {
          setChatMessages((prev) => {
            if (prev.some((m) => m.id === msg.message.id)) return prev;
            return [...prev, msg.message].slice(-80);
          });
          return;
        }

        if (msg.type === 'leaderboard' && Array.isArray(msg.leaderboard)) {
          setLeaderboard(msg.leaderboard);
          return;
        }

        if (msg.type === 'prediction_scored') {
          if (Array.isArray(msg.leaderboard)) setLeaderboard(msg.leaderboard);
          setLastPredictionEvent({
            ...msg,
            receivedAt: Date.now(),
          });
          return;
        }

        if (msg.type === 'match_state' && msg.match) {
          setMatch((prev) => ({ ...(prev || {}), ...msg.match, id: msg.match.matchId }));
          if (msg.event === 'innings_break') {
            setMatchBanner({ type: 'innings', text: 'Innings Complete! Second innings underway.' });
          } else if (msg.event === 'new_cycle') {
            setMatchBanner({
              type: 'cycle',
              text: `${msg.previousResult || 'Match complete.'} Starting Cycle ${msg.match.currentCycle}!`,
            });
          }
          setTimeout(() => {
            if (mountedRef.current) setMatchBanner(null);
          }, 8000);
          fetchMatchSnapshot();
          return;
        }

        if (msg.type === 'innings_highlights') {
          fetchMatchSnapshot();
        }
      };

      socket.onerror = () => {
        if (!mountedRef.current) return;
        setConnectionStatus('Reconnecting');
      };

      socket.onclose = () => {
        if (!mountedRef.current) return;
        scheduleReconnect();
      };
    };

    const scheduleReconnect = () => {
      if (!mountedRef.current) return;
      const attempt = reconnectAttemptRef.current;
      reconnectAttemptRef.current += 1;

      if (attempt >= 4) {
        setConnectionStatus('Offline');
      } else {
        setConnectionStatus('Reconnecting');
      }

      const delay = Math.min(15000, 1000 * 2 ** Math.min(attempt, 4));
      clearTimeout(reconnectTimerRef.current);
      reconnectTimerRef.current = setTimeout(() => {
        connectWebSocket();
      }, delay);
    };

    connectWebSocket();

    // Gentle fallback sync every 30s to keep detailed batting/bowling stats aligned
    const syncTimer = setInterval(() => {
      fetchMatchSnapshot();
    }, 30000);

    return () => {
      mountedRef.current = false;
      clearTimeout(reconnectTimerRef.current);
      clearInterval(syncTimer);
      if (wsRef.current) {
        wsRef.current.onclose = null;
        wsRef.current.close();
      }
    };
  }, [fetchMatchSnapshot, fetchChatAndLeaderboard]);

  return (
    <MatchContext.Provider
      value={{
        matchId: MATCH_ID,
        match,
        balls,
        scorecard,
        completedCycles,
        chatMessages,
        leaderboard,
        connectionStatus,
        initialLoading,
        loadError,
        lastPredictionEvent,
        matchBanner,
        refreshMatch: fetchMatchSnapshot,
        refreshLeaderboard: fetchChatAndLeaderboard,
        addOptimisticChat: (msg) =>
          setChatMessages((prev) => (prev.some((m) => m.id === msg.id) ? prev : [...prev, msg])),
      }}
    >
      {children}
    </MatchContext.Provider>
  );
}

export function useMatch() {
  const ctx = useContext(MatchContext);
  if (!ctx) {
    throw new Error('useMatch must be used inside MatchProvider');
  }
  return ctx;
}
