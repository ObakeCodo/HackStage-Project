'use client';

import { FitBadge, StatusPill, ThinProgress } from './primitives';
import { cn } from '@/lib/utils';

const statusLabel = (s) => (s === 'matched' ? 'Matched' : s === 'reviewing' ? 'Reviewing' : 'Pending');

/** Name + gold Fit Score + status pill rows (Recent matches / Recent activity / Incoming offers). */
export const MatchRows = ({ rows = [], onOpen, compact, testIdPrefix = 'match-list', showContext = true }) => (
  <ul data-testid={`${testIdPrefix}-list`}>
    {rows.map((r, i) => (
      <li key={r.id} className="border-b border-z-divider last:border-b-0">
        <button
          type="button"
          onClick={() => onOpen?.(r)}
          data-testid={`${testIdPrefix}-row-${i}`}
          className={cn(
            'grid w-full grid-cols-[minmax(0,1fr)_36px_100px] items-center gap-2 md:grid-cols-[minmax(0,1fr)_64px_136px] rounded-[6px] px-1 text-left transition-colors duration-150 hover:bg-white/[0.025] z-focus',
            compact ? 'h-10' : 'h-[46px]',
          )}
        >
          <span className="flex min-w-0 items-baseline gap-2">
            <span className="truncate font-sans text-[15px] text-z-text">{r.name}</span>
            {showContext && r.brief_goal && (
              <span className="hidden truncate font-sans text-[12.5px] text-z-t4 md:inline">{r.brief_goal}</span>
            )}
          </span>
          <span className="flex justify-center">
            <FitBadge score={r.fit_score} state={r.score_state} size="xs" testId={`${testIdPrefix}-fit-${i}`} />
          </span>
          <span className="flex items-center justify-end">
            {r.score_state === 'ready' ? (
              <StatusPill status={r.status} label={statusLabel(r.status)} testId={`${testIdPrefix}-status-${i}`} />
            ) : r.score_state === 'error' ? (
              <span className="font-sans text-[12px] text-z-err">Score failed</span>
            ) : (
              <ThinProgress className="w-24" testId={`${testIdPrefix}-progress-${i}`} />
            )}
          </span>
        </button>
      </li>
    ))}
  </ul>
);

export { statusLabel };
