import { useState } from 'react';
import { Sparkles } from 'lucide-react';

export default function ScorecardTable({ scorecard, activeInnings = 1 }) {
  const [selectedInnings, setSelectedInnings] = useState(activeInnings || 1);

  const inningsDocs = scorecard?.innings || [];
  const battingRows = scorecard?.batting?.[selectedInnings] || [];
  const bowlingRows = scorecard?.bowling?.[selectedInnings] || [];
  const currentInningsMeta = inningsDocs.find((d) => d.inningsNumber === selectedInnings);

  return (
    <div className="space-y-5">
      {/* Innings Switcher */}
      <div className="flex items-center gap-2">
        {[1, 2].map((num) => {
          const meta = inningsDocs.find((d) => d.inningsNumber === num);
          const hasData = (scorecard?.batting?.[num]?.length || 0) > 0;
          return (
            <button
              key={num}
              type="button"
              onClick={() => setSelectedInnings(num)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors border ${
                selectedInnings === num
                  ? 'bg-blue-500/15 border-blue-500/40 text-blue-300'
                  : 'bg-navy-850 border-navy-700 text-slate-400 hover:text-slate-200'
              }`}
            >
              Innings {num}
              {meta && (
                <span className="ml-1.5 font-mono text-[11px] opacity-80">
                  {meta.runs}/{meta.wickets} ({meta.overs})
                </span>
              )}
              {!meta && !hasData && <span className="ml-1.5 opacity-60">(Upcoming)</span>}
            </button>
          );
        })}
      </div>

      {/* AI / Verified Innings Highlights */}
      {currentInningsMeta?.highlights?.length > 0 && (
        <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/[0.06] p-3.5 space-y-2">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
            <Sparkles className="w-3.5 h-3.5" />
            Innings Highlights
            {currentInningsMeta.highlightsSource === 'fallback' && (
              <span className="ml-1 text-[10px] font-normal text-slate-400">(Verified summary)</span>
            )}
          </div>
          <ul className="space-y-1 text-xs text-slate-200 list-disc pl-4">
            {currentInningsMeta.highlights.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Batting Table */}
      <div>
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
          Batting
        </h3>
        {battingRows.length === 0 ? (
          <p className="text-xs text-slate-500 py-4">No batting records yet for this innings.</p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-navy-700/80">
            <table className="w-full text-left text-xs">
              <thead className="bg-navy-850 text-slate-400">
                <tr>
                  <th className="py-2.5 px-3 font-medium">Batter</th>
                  <th className="py-2.5 px-2 font-medium text-right">R</th>
                  <th className="py-2.5 px-2 font-medium text-right">B</th>
                  <th className="py-2.5 px-2 font-medium text-right">4s</th>
                  <th className="py-2.5 px-2 font-medium text-right">6s</th>
                  <th className="py-2.5 px-3 font-medium text-right">SR</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-700/60">
                {battingRows.map((row) => (
                  <tr key={row.playerName} className={row.isBatting ? 'bg-blue-500/[0.04]' : ''}>
                    <td className="py-2.5 px-3">
                      <div className="font-medium text-slate-100">
                        {row.playerName}
                        {row.isBatting && <span className="ml-1 text-emerald-400">*</span>}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {row.isOut ? row.dismissalText : row.isBatting ? 'batting' : 'not out'}
                      </div>
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono font-bold text-white tabular-nums">
                      {row.runs}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono text-slate-300 tabular-nums">
                      {row.ballsFaced}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono text-blue-300 tabular-nums">
                      {row.fours}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono text-emerald-300 tabular-nums">
                      {row.sixes}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-slate-300 tabular-nums">
                      {row.strikeRate}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Bowling Table */}
      <div>
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">
          Bowling
        </h3>
        {bowlingRows.length === 0 ? (
          <p className="text-xs text-slate-500 py-4">No bowling records yet for this innings.</p>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-navy-700/80">
            <table className="w-full text-left text-xs">
              <thead className="bg-navy-850 text-slate-400">
                <tr>
                  <th className="py-2.5 px-3 font-medium">Bowler</th>
                  <th className="py-2.5 px-2 font-medium text-right">O</th>
                  <th className="py-2.5 px-2 font-medium text-right">R</th>
                  <th className="py-2.5 px-2 font-medium text-right">W</th>
                  <th className="py-2.5 px-2 font-medium text-right">Wd/Nb</th>
                  <th className="py-2.5 px-3 font-medium text-right">Econ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-700/60">
                {bowlingRows.map((row) => (
                  <tr key={row.playerName} className={row.isBowling ? 'bg-emerald-500/[0.04]' : ''}>
                    <td className="py-2.5 px-3 font-medium text-slate-100">
                      {row.playerName}
                      {row.isBowling && <span className="ml-1.5 text-[10px] text-emerald-400">LIVE</span>}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono text-slate-300 tabular-nums">
                      {row.overs}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono text-slate-300 tabular-nums">
                      {row.runsConceded}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono font-bold text-emerald-300 tabular-nums">
                      {row.wickets}
                    </td>
                    <td className="py-2.5 px-2 text-right font-mono text-amber-300/80 tabular-nums">
                      {row.wides}/{row.noBalls}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-slate-300 tabular-nums">
                      {row.economy}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
