import { getBallBadgeClasses } from '../utils/format';

export default function BallBadge({ ball, size = 'md' }) {
  const sizeClass =
    size === 'sm'
      ? 'min-w-[28px] h-7 text-[11px] px-1.5'
      : 'min-w-[36px] h-9 text-xs px-2';

  return (
    <span
      title={ball.eventSummary}
      className={`inline-flex items-center justify-center rounded-full border font-mono font-bold tabular-nums shrink-0 ${sizeClass} ${getBallBadgeClasses(
        ball
      )}`}
    >
      {ball.badge}
    </span>
  );
}
