export function getBallBadgeClasses(ball) {
  if (!ball) return 'bg-navy-800 text-slate-300 border-navy-700';
  if (ball.isWicket) {
    return 'bg-red-500/20 text-red-300 border-red-500/40';
  }
  if (ball.extraType === 'wide' || ball.extraType === 'noball') {
    return 'bg-amber-500/20 text-amber-300 border-amber-500/40';
  }
  if (ball.totalRuns === 6) {
    return 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50';
  }
  if (ball.totalRuns === 4) {
    return 'bg-blue-500/25 text-blue-300 border-blue-400/50';
  }
  if (ball.totalRuns === 0) {
    return 'bg-navy-800 text-slate-400 border-navy-700';
  }
  return 'bg-slate-700/40 text-slate-100 border-slate-600/50';
}

export function formatTime(isoOrDate) {
  if (!isoOrDate) return '';
  const date = new Date(isoOrDate);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export function formatShortTime(isoOrDate) {
  if (!isoOrDate) return '';
  const date = new Date(isoOrDate);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

export function calcStrikeRate(runs, balls) {
  if (!balls || balls <= 0) return '0.00';
  return ((runs * 100) / balls).toFixed(2);
}

export function calcEconomy(runs, oversBalls) {
  if (!oversBalls || oversBalls <= 0) return '0.00';
  return ((runs * 6) / oversBalls).toFixed(2);
}
