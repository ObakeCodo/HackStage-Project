'use client';

import { CircleAlert } from 'lucide-react';
import * as SwitchPrimitive from '@radix-ui/react-switch';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';
import { initials } from '@/lib/format';

/* ---------- buttons (compose onto the shadcn Button) ---------- */
const base =
  'shadow-none font-display font-semibold transition-[background-color,color,border-color,transform] duration-150 ease-out active:translate-y-px disabled:pointer-events-none disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-[var(--z-ring)] focus-visible:ring-offset-0';
export const zb = {
  primary: cn(base, 'h-10 rounded-[8px] bg-z-green px-4 text-[15px] text-z-on-green hover:bg-z-green-hover'),
  soft: cn(base, 'h-11 rounded-full bg-z-soft px-5 text-[15px] font-medium text-white hover:bg-z-soft-hover'),
  outline: cn(base, 'h-11 rounded-full border border-z-border-strong bg-transparent px-5 text-[15px] font-medium text-z-t2 hover:bg-white/[0.05] hover:text-z-text'),
  ghost: cn(base, 'h-10 rounded-[8px] bg-transparent px-3 text-[15px] font-medium text-z-t3 hover:bg-white/[0.05] hover:text-z-text'),
  outlineRect: cn(base, 'h-10 rounded-[8px] border border-z-border-strong bg-transparent px-4 text-[15px] font-medium text-z-text hover:bg-white/[0.05]'),
  quiet: 'font-sans text-[14px] text-z-t3 underline underline-offset-4 transition-colors duration-150 hover:text-z-t2 z-focus rounded-sm',
};

/* ---------- Fit Score badge — identical everywhere ---------- */
const BADGE = {
  xs: 'size-6 text-[11px]',
  sm: 'size-7 text-[12px]',
  lg: 'size-[52px] text-[22px]',
  xl: 'size-14 text-[24px]',
  vault: 'size-[112px] text-[46px]',
};

export const FitBadge = ({ score, state = 'ready', size = 'xs', caption, className, testId = 'fit-score-badge' }) => {
  const pending = state !== 'ready' || score === null || score === undefined;
  return (
    <span
      data-testid={testId}
      data-state={pending ? state || 'computing' : 'ready'}
      role="img"
      aria-label={pending ? (state === 'error' ? 'Fit Score unavailable' : 'Fit Score computing') : `Fit Score ${score}`}
      className={cn(
        'inline-flex shrink-0 select-none flex-col items-center justify-center rounded-full font-sans font-extrabold tabular-nums leading-none tracking-[-0.02em]',
        BADGE[size],
        pending ? 'bg-white/10 text-white/35' : 'bg-z-gold text-z-on-gold',
        pending && state !== 'error' && 'animate-z-pulse',
        className,
      )}
    >
      {pending ? (state === 'error' ? '–' : '') : score}
      {caption && !pending && (
        <span className="mt-1.5 font-display text-[11px] font-extrabold uppercase tracking-[0.12em]">{caption}</span>
      )}
    </span>
  );
};

/* ---------- pills ---------- */
const PILL = {
  matched: 'bg-z-pill-green text-z-green-ink',
  reviewing: 'bg-z-gray text-z-on-gray',
  pending: 'bg-z-gray2 text-z-on-gray',
  declined: 'bg-z-s4 text-z-t3',
  accepted: 'bg-z-pill-green text-z-green-ink',
  approved: 'bg-z-pill-green text-z-green-ink',
  draft: 'bg-z-gray text-z-on-gray',
};

export const StatusPill = ({ status = 'pending', label, className, testId = 'status-pill' }) => (
  <span
    data-testid={testId}
    data-status={status}
    className={cn(
      'inline-flex h-[22px] items-center whitespace-nowrap rounded-full px-2.5 font-display text-[11px] font-bold uppercase leading-none tracking-[0.06em]',
      PILL[status] || PILL.pending,
      className,
    )}
  >
    {label || status}
  </span>
);

export const RolePill = ({ role, className, testId = 'role-pill' }) => (
  <span
    data-testid={testId}
    className={cn(
      'inline-flex h-[18px] items-center rounded-full bg-z-gold px-2 font-display text-[10px] font-extrabold uppercase leading-none tracking-[0.1em] text-z-on-gold',
      className,
    )}
  >
    {role === 'artist' ? 'Artist' : 'Brand'}
  </span>
);

export const GenreTag = ({ children, className, testId }) => (
  <span
    data-testid={testId}
    className={cn('inline-flex h-[22px] items-center rounded-full bg-white/[0.07] px-2.5 font-sans text-[12.5px] text-z-t2', className)}
  >
    {children}
  </span>
);

/* ---------- avatars ---------- */
export const ZAvatar = ({ src, name, size = 40, dot, ringClass = 'ring-z-s2', className, testId }) => (
  <span className={cn('relative inline-block shrink-0', className)} style={{ width: size, height: size }} data-testid={testId}>
    <Avatar className="size-full bg-z-s4">
      {src ? <AvatarImage src={src} alt={name || 'Avatar'} className="object-cover saturate-[0.55]" /> : null}
      <AvatarFallback
        className="bg-z-s4 font-display font-semibold text-z-t2"
        style={{ fontSize: size < 28 ? Math.max(8, Math.round(size * 0.38)) : Math.round(size * 0.34), letterSpacing: size < 28 ? '-0.02em' : undefined }}
      >
        {initials(name)}
      </AvatarFallback>
    </Avatar>
    {dot !== undefined && dot !== null && (
      <span
        aria-label={dot ? 'Available now' : 'Not available'}
        className={cn(
          'absolute right-[1px] top-[1px] rounded-full ring-2',
          ringClass,
          dot ? 'bg-[#5fcb74]' : 'bg-[#7d7f83]',
        )}
        style={{ width: Math.max(9, Math.round(size * 0.21)), height: Math.max(9, Math.round(size * 0.21)) }}
      />
    )}
  </span>
);

export const AvatarStack = ({ people = [], size = 24, max = 3, ringClass = 'ring-z-s2', testId }) => {
  const shown = people.slice(0, max);
  if (!shown.length) return null;
  return (
    <span className="flex items-center" data-testid={testId}>
      {shown.map((p, i) => (
        <span key={`${p.name}-${i}`} className={cn('rounded-full ring-2', ringClass, i > 0 && '-ml-[5px]')} style={{ zIndex: max - i }}>
          <ZAvatar src={p.avatar_url} name={p.name} size={size} />
        </span>
      ))}
    </span>
  );
};

/* ---------- feedback ---------- */
export const InlineError = ({ message, onRetry, retrying, className, testId = 'inline-error' }) => (
  <div
    role="alert"
    data-testid={testId}
    className={cn(
      'flex items-start gap-2 rounded-[8px] border border-z-err-border bg-z-err-bg px-3 py-2 font-sans text-[13px] leading-5 text-z-err',
      className,
    )}
  >
    <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
    <span className="flex-1">{message}</span>
    {onRetry && (
      <button
        type="button"
        onClick={onRetry}
        disabled={retrying}
        data-testid={`${testId}-retry-button`}
        className="shrink-0 rounded-sm font-medium underline underline-offset-2 transition-colors duration-150 hover:text-white disabled:opacity-60 z-focus"
      >
        {retrying ? 'Retrying…' : 'Retry'}
      </button>
    )}
  </div>
);

export const ThinProgress = ({ className, testId }) => (
  <div
    data-testid={testId}
    role="progressbar"
    aria-label="Working"
    className={cn('relative h-[2px] w-full overflow-hidden rounded-full bg-white/[0.06]', className)}
  >
    <div className="absolute inset-y-0 left-0 w-2/5 rounded-full bg-z-soft animate-z-progress" />
  </div>
);

export const ZLabel = ({ as: Tag = 'h2', className, children, ...rest }) => (
  <Tag className={cn('z-label', className)} {...rest}>
    {children}
  </Tag>
);

export const StatTile = ({ label, value, size = 'md', glow, loading, testId, className }) => (
  <div
    data-testid={testId}
    className={cn(
      'flex min-w-0 flex-col justify-center rounded-xl border bg-z-s1 px-5 py-4',
      glow ? 'z-glow border-[#3d5446]' : 'border-z-border',
      className,
    )}
  >
    <ZLabel as="p" className="truncate">
      {label}
    </ZLabel>
    {loading ? (
      <Skeleton className={cn('mt-3 bg-white/[0.06]', size === 'xl' ? 'h-16 w-28' : 'h-11 w-20')} />
    ) : (
      <p
        data-testid={testId ? `${testId}-value` : undefined}
        className={cn(
          'mt-1 truncate font-sans font-bold tabular-nums leading-[1.05] tracking-[-0.02em] text-white',
          size === 'xl' ? 'text-[64px] lg:text-[72px]' : size === 'lg' ? 'text-[48px] lg:text-[56px]' : 'text-[44px]',
        )}
      >
        {value}
      </p>
    )}
  </div>
);

/** A dashboard stat tile that is itself a button — clicking it opens the card's detail popup.
 *  Chrome (border/padding/radius/hover) is identical across every card for a symmetric grid;
 *  each card controls its own body via children so Budget/Leaderboard/Sales can show a bar,
 *  a mini-ranking, etc. instead of being forced into a single giant number. */
export const DashCard = ({ label, onClick, loading, testId, className, children }) => (
  <button
    type="button"
    onClick={onClick}
    data-testid={testId}
    className={cn(
      'flex min-h-[136px] flex-col justify-between rounded-xl border border-z-border bg-z-s1 px-5 py-4 text-left transition-colors duration-150 hover:border-z-border-strong hover:bg-white/[0.03] z-focus',
      className,
    )}
  >
    <ZLabel as="p" className="truncate">
      {label}
    </ZLabel>
    {loading ? <Skeleton className="mt-3 h-9 w-24 bg-white/[0.06]" /> : <div className="mt-1">{children}</div>}
  </button>
);

export const SkeletonRows = ({ rows = 5, className }) => (
  <div className={cn('space-y-3 py-2', className)} aria-hidden="true">
    {Array.from({ length: rows }).map((_, i) => (
      <div key={i} className="flex items-center gap-4">
        <Skeleton className="h-4 flex-1 bg-white/[0.05]" />
        <Skeleton className="size-6 rounded-full bg-white/[0.06]" />
        <Skeleton className="h-[22px] w-24 rounded-full bg-white/[0.05]" />
      </div>
    ))}
  </div>
);

/* ---------- large toggle (Account > General settings) ---------- */
export const ZSwitch = ({ className, ...props }) => (
  <SwitchPrimitive.Root
    className={cn(
      'peer inline-flex h-[34px] w-[70px] shrink-0 cursor-pointer items-center rounded-full transition-colors duration-150 ease-out',
      'data-[state=checked]:bg-z-green data-[state=unchecked]:bg-z-s4 disabled:cursor-not-allowed disabled:opacity-50 z-focus',
      className,
    )}
    {...props}
  >
    <SwitchPrimitive.Thumb className="pointer-events-none block size-[26px] rounded-full transition-[transform,background-color] duration-150 ease-out data-[state=checked]:translate-x-[40px] data-[state=checked]:bg-white data-[state=unchecked]:translate-x-[4px] data-[state=unchecked]:bg-[#73787d]" />
  </SwitchPrimitive.Root>
);
