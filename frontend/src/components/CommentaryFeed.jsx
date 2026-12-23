import { Radio, Sparkles, Clock } from 'lucide-react';
import BallBadge from './BallBadge';
import { formatTime } from '../utils/format';

export default function CommentaryFeed({ balls = [] }) {
  if (balls.length === 0) {
    return (
      <div className="py-12 text-center">
        <Radio className="w-7 h-7 text-slate-600 mx-auto mb-2" />
        <p className="text-sm text-slate-400">Waiting for the next live delivery...</p>
      </div>
    );
  }

  return (
    <div className="divide-y divide-navy-700/60 max-h-[520px] overflow-y-auto pr-1">
      {balls.map((ball, index) => (
        <article
          key={ball.seq}
          className={`flex gap-3.5 py-3.5 px-2 transition-colors ${
            index === 0 ? 'animate-ball-pop bg-blue-500/[0.04] rounded-lg' : 'hover:bg-navy-850/40'
          }`}
        >
          <div className="flex flex-col items-center gap-1 shrink-0 pt-0.5">
            <BallBadge ball={ball} />
            <span className="font-mono text-[10px] text-slate-400 tabular-nums">
              {ball.over}.{ball.ballInOver}
            </span>
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-semibold text-slate-200">
                {ball.bowler} to {ball.batter}
                <span className="ml-2 font-mono font-normal text-slate-400">
                  {ball.scoreAfter}/{ball.wicketsAfter}
                </span>
              </div>
              <div className="flex items-center gap-2 text-[11px] text-slate-500">
                <span className="font-mono">#{ball.seq}</span>
                <span className="inline-flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  {formatTime(ball.timestamp)}
                </span>
              </div>
            </div>

            <p className="text-sm text-slate-200 leading-relaxed">
              {ball.commentary || ball.eventSummary}
            </p>

            <div className="flex items-center gap-2 text-[11px]">
              {ball.commentarySource === 'gemini' && (
                <span className="inline-flex items-center gap-1 rounded bg-blue-500/15 px-1.5 py-0.5 text-blue-300">
                  <Sparkles className="w-2.5 h-2.5" />
                  Gemini AI
                </span>
              )}
              {ball.commentarySource === 'fallback' && (
                <span className="rounded bg-navy-800 px-1.5 py-0.5 text-slate-400">
                  Auto Commentary
                </span>
              )}
              {(!ball.commentary || ball.commentarySource === 'pending') && (
                <span className="text-slate-500">Commentary generating...</span>
              )}
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}
