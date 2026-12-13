'use client';

import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { get, errMsg } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { fmtInt, fmtMoney, settingsOf, stageLabel } from '@/lib/format';
import { cn } from '@/lib/utils';
import { InlineError, StatusPill, ZAvatar, ZLabel, zb } from './primitives';
import { MatchRows } from './match-rows';

/* ---------- shared popup chrome — same visual language as CreateBriefModal ---------- */
export function ModalShell({ open, onOpenChange, title, subtitle, testId, maxWidth = 'max-w-[520px]', children }) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-[var(--z-overlay)] duration-200 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0" />
        <DialogPrimitive.Content
          data-testid={testId}
          className={cn(
            'z-curtain-content fixed left-1/2 top-1/2 z-50 max-h-[82vh] w-[calc(100vw-32px)] overflow-y-auto rounded-xl border border-z-border-strong bg-z-s3 p-7 text-z-text outline-none',
            maxWidth,
          )}
        >
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <DialogPrimitive.Title className="font-sans text-[26px] font-normal leading-tight tracking-[-0.01em] text-z-text">
                {title}
              </DialogPrimitive.Title>
              {subtitle && <p className="mt-1 truncate font-sans text-[13px] text-z-t4">{subtitle}</p>}
            </div>
            <DialogPrimitive.Close asChild>
              <button
                type="button"
                aria-label="Close"
                className="mt-1 grid size-8 shrink-0 place-items-center rounded-[6px] text-z-t3 transition-colors duration-150 hover:bg-white/[0.06] hover:text-z-text z-focus"
              >
                <X className="size-5" />
              </button>
            </DialogPrimitive.Close>
          </div>
          <DialogPrimitive.Description className="sr-only">{title}</DialogPrimitive.Description>
          <div className="mt-5">{children}</div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

/* ---------- 1. Active matches ---------- */
export function MatchesOverviewModal({ open, onOpenChange, onOpenMatch, onNewBrief }) {
  const q = useQuery({ queryKey: ['dashboard'], queryFn: () => get('/dashboard'), enabled: open });
  const rows = q.data?.recent;
  return (
    <ModalShell open={open} onOpenChange={onOpenChange} testId="matches-overview-modal" title="Active matches" subtitle="Every match currently in play, newest first.">
      <div className="mb-2 flex justify-end">
        <Button type="button" onClick={onNewBrief} data-testid="matches-overview-new-brief-button" className={cn(zb.ghost, 'h-8 px-2.5 text-[13.5px]')}>
          + New brief
        </Button>
      </div>
      {q.isError ? (
        <InlineError message={errMsg(q.error, "Couldn't load matches")} onRetry={() => q.refetch()} testId="matches-overview-error" />
      ) : q.isLoading ? (
        <p className="py-6 font-sans text-[14px] text-z-t3">Loading…</p>
      ) : rows?.length ? (
        <MatchRows rows={rows} onOpen={onOpenMatch} testIdPrefix="matches-overview" />
      ) : (
        <p className="py-6 font-sans text-[14px] text-z-t3">No matches yet.</p>
      )}
    </ModalShell>
  );
}

/* ---------- 2. Campaigns — active vs past ---------- */
export const STAGE_PILL = { prospecting: 'pending', in_progress: 'reviewing', live: 'matched', completed: 'declined' };
export const STAGE_DOT = { prospecting: 'bg-[#6a9c76]', in_progress: 'bg-[#6a9c76]', live: 'bg-z-live', completed: 'bg-[#777b7e]' };

function CampaignRow({ c, currency, onOpen }) {
  return (
    <button
      type="button"
      onClick={() => onOpen(c.id)}
      data-testid={`campaign-row-${c.id}`}
      className="flex w-full items-center justify-between gap-3 rounded-[6px] px-1 py-2.5 text-left transition-colors duration-150 hover:bg-white/[0.03] z-focus"
    >
      <span className="flex min-w-0 items-center gap-2.5">
        <span className={cn('size-2 shrink-0 rounded-full', STAGE_DOT[c.stage])} />
        <span className="truncate font-sans text-[14.5px] text-z-text">{c.name}</span>
      </span>
      <span className="flex shrink-0 items-center gap-3">
        <span className="font-sans text-[13px] tabular-nums text-z-t3">{fmtMoney(c.budget, currency)}</span>
        <StatusPill status={STAGE_PILL[c.stage]} label={stageLabel(c.stage)} />
      </span>
    </button>
  );
}

export function CampaignsOverviewModal({ open, onOpenChange, onOpenCampaign }) {
  const q = useQuery({ queryKey: ['campaigns'], queryFn: () => get('/campaigns'), enabled: open });
  const campaigns = q.data || [];
  const active = campaigns.filter((c) => c.stage !== 'completed');
  const past = campaigns.filter((c) => c.stage === 'completed');
  return (
    <ModalShell
      open={open}
      onOpenChange={onOpenChange}
      testId="campaigns-overview-modal"
      title="Campaigns"
      subtitle={q.isLoading ? undefined : `${active.length} active · ${past.length} past`}
    >
      {q.isError ? (
        <InlineError message={errMsg(q.error, "Couldn't load campaigns")} onRetry={() => q.refetch()} testId="campaigns-overview-error" />
      ) : q.isLoading ? (
        <p className="py-6 font-sans text-[14px] text-z-t3">Loading…</p>
      ) : (
        <div className="space-y-5">
          <div>
            <ZLabel className="mb-1">Active</ZLabel>
            {active.length ? (
              active.map((c) => <CampaignRow key={c.id} c={c} currency="EUR" onOpen={onOpenCampaign} />)
            ) : (
              <p className="py-3 font-sans text-[13.5px] text-z-t4">None right now.</p>
            )}
          </div>
          <div>
            <ZLabel className="mb-1">Past</ZLabel>
            {past.length ? (
              past.map((c) => <CampaignRow key={c.id} c={c} currency="EUR" onOpen={onOpenCampaign} />)
            ) : (
              <p className="py-3 font-sans text-[13.5px] text-z-t4">Nothing completed yet.</p>
            )}
          </div>
        </div>
      )}
    </ModalShell>
  );
}

/* ---------- 3. Budget — spend vs. budget per month ---------- */
export function BudgetModal({ open, onOpenChange }) {
  const { profile } = useAuth();
  const { currency } = settingsOf(profile);
  const q = useQuery({ queryKey: ['dashboard'], queryFn: () => get('/dashboard'), enabled: open });
  const monthly = q.data?.budget?.monthly || [];
  const max = Math.max(1, ...monthly.map((m) => Math.max(m.spent, m.budget)));
  return (
    <ModalShell open={open} onOpenChange={onOpenChange} testId="budget-modal" title="Budget" subtitle="Spend against budget, month by month." maxWidth="max-w-[560px]">
      {q.isLoading ? (
        <p className="py-6 font-sans text-[14px] text-z-t3">Loading…</p>
      ) : (
        <div className="space-y-3">
          {monthly.map((m) => (
            <div key={m.month} className="flex items-center gap-3" data-testid={`budget-row-${m.month.toLowerCase()}`}>
              <span className="w-9 shrink-0 font-sans text-[13px] text-z-t3">{m.month}</span>
              <div className="relative h-6 flex-1 overflow-hidden rounded-[5px] bg-white/[0.05]">
                <div
                  className="absolute inset-y-0 left-0 rounded-[5px] bg-z-green"
                  style={{ width: `${Math.min(100, (m.spent / max) * 100)}%` }}
                />
                <div className="absolute inset-y-0 border-r-2 border-white/30" style={{ left: `${Math.min(100, (m.budget / max) * 100)}%` }} />
              </div>
              <span className="w-[116px] shrink-0 text-right font-sans text-[13px] tabular-nums text-z-t2">
                {fmtMoney(m.spent, currency)} <span className="text-z-t4">/ {fmtMoney(m.budget, currency)}</span>
              </span>
            </div>
          ))}
        </div>
      )}
    </ModalShell>
  );
}

/* ---------- 4. Creators leaderboard — retention/churn + locked rows behind an upgrade CTA ---------- */
export function LeaderboardModal({ open, onOpenChange }) {
  const { profile } = useAuth();
  const { currency } = settingsOf(profile);
  const q = useQuery({ queryKey: ['dashboard'], queryFn: () => get('/dashboard'), enabled: open });
  const visible = q.data?.leaderboard || [];
  // Real backend: no revenue tracked yet, so rank by accepted deals and average Fit Score.
  const byDeals = visible.length > 0 && visible[0].revenue == null;
  return (
    <ModalShell
      open={open}
      onOpenChange={onOpenChange}
      testId="leaderboard-modal"
      title="Creators leaderboard"
      subtitle={byDeals ? 'Ranked by accepted deals, then average Fit Score.' : 'Ranked by revenue generated this quarter.'}
      maxWidth="max-w-[560px]"
    >
      {q.isLoading ? (
        <p className="py-6 font-sans text-[14px] text-z-t3">Loading…</p>
      ) : (
        <div>
          <div className="grid grid-cols-[28px_minmax(0,1fr)_92px_80px_72px] items-center gap-2 px-1 pb-2 font-sans text-[11px] uppercase tracking-[0.06em] text-z-t4">
            <span>#</span>
            <span>Creator</span>
            <span className="text-right">{byDeals ? 'Deals' : 'Revenue'}</span>
            <span className="text-right">{byDeals ? 'Offers' : 'Retention'}</span>
            <span className="text-right">{byDeals ? 'Avg fit' : 'Churn'}</span>
          </div>
          {visible.map((c, i) => (
            <div
              key={c.id}
              data-testid={`leaderboard-row-${i}`}
              className="grid grid-cols-[28px_minmax(0,1fr)_92px_80px_72px] items-center gap-2 rounded-[6px] px-1 py-2 hover:bg-white/[0.03]"
            >
              <span className="font-display text-[13px] font-bold text-z-t3">{i + 1}</span>
              <span className="flex min-w-0 items-center gap-2">
                <ZAvatar name={c.name} size={26} />
                <span className="truncate font-sans text-[14px] text-z-text">{c.name}</span>
              </span>
              <span className="text-right font-sans text-[13.5px] tabular-nums text-z-text">{byDeals ? c.deals : fmtMoney(c.revenue, currency)}</span>
              <span className="text-right font-sans text-[13.5px] tabular-nums text-z-t2">{byDeals ? c.offers : `${c.retention}%`}</span>
              <span className="text-right font-sans text-[13.5px] tabular-nums text-z-t2">{byDeals ? c.avg_fit ?? '—' : `${c.churn}%`}</span>
            </div>
          ))}
        </div>
      )}
    </ModalShell>
  );
}

/* ---------- 5. Sales — revenue, cost, ROI and quarter goal progress ---------- */
export function SalesModal({ open, onOpenChange }) {
  const router = useRouter();
  const { profile } = useAuth();
  const { currency, quarterly_goal } = settingsOf(profile);
  const q = useQuery({ queryKey: ['dashboard'], queryFn: () => get('/dashboard'), enabled: open });
  const sales = q.data?.sales;
  const untracked = !!sales && sales.totalRevenue == null;
  const totalRevenue = sales?.totalRevenue ?? 0;
  const roi = sales?.operationCosts ? totalRevenue / sales.operationCosts : 0;
  const progress = quarterly_goal ? Math.min(100, Math.round((totalRevenue / quarterly_goal) * 100)) : 0;

  return (
    <ModalShell open={open} onOpenChange={onOpenChange} testId="sales-modal" title="Sales" subtitle="Revenue, cost and performance this quarter." maxWidth="max-w-[600px]">
      {q.isLoading ? (
        <p className="py-6 font-sans text-[14px] text-z-t3">Loading…</p>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-4">
            <div className="rounded-[8px] border border-z-border bg-z-s2 px-4 py-3" data-testid="sales-roi">
              <ZLabel>ROI</ZLabel>
              <p className="mt-1 font-sans text-[30px] font-bold tabular-nums text-white">{untracked ? '—' : `${roi.toFixed(1)}x`}</p>
              {untracked && <p className="mt-1 font-sans text-[12px] text-z-t4">Needs revenue tracking (conversion links)</p>}
            </div>
            <div className="rounded-[8px] border border-z-border bg-z-s2 px-4 py-3" data-testid="sales-operation-costs">
              <ZLabel>{untracked ? 'Committed spend' : 'Operation costs'}</ZLabel>
              <p className="mt-1 font-sans text-[24px] font-bold tabular-nums text-white">{fmtMoney(sales?.operationCosts, currency)}</p>
            </div>
          </div>

          <div className="mt-5">
            <ZLabel className="mb-2">{untracked ? 'Committed spend per campaign' : 'Revenue per campaign'}</ZLabel>
            <div className="space-y-2">
              {(untracked ? sales?.committedPerCampaign || [] : sales?.revenuePerCampaign || []).map((c) => (
                <div key={c.name} className="flex items-center justify-between font-sans text-[14px]">
                  <span className="text-z-t2">{c.name}</span>
                  <span className="tabular-nums text-z-text">{fmtMoney(untracked ? c.value : c.revenue, currency)}</span>
                </div>
              ))}
              {untracked && !(sales?.committedPerCampaign || []).length && (
                <p className="font-sans text-[13px] text-z-t4">No accepted offers this quarter yet.</p>
              )}
            </div>
          </div>

          <div className="mt-5">
            {!untracked && <ZLabel className="mb-2">New customers per creator</ZLabel>}
            <div className="space-y-2">
              {(sales?.newCxPerCreator || []).map((c) => (
                <div key={c.name} className="flex items-center justify-between font-sans text-[14px]">
                  <span className="text-z-t2">{c.name}</span>
                  <span className="tabular-nums text-z-text">+{fmtInt(c.newCustomers)}</span>
                </div>
              ))}
            </div>
            <p className="mt-2 font-sans text-[13px] text-z-t4">{sales?.totalCreatorsUsed} creators used this quarter.</p>
          </div>

          {!untracked && (
          <div className="mt-5">
            <div className="mb-1.5 flex items-center justify-between">
              <ZLabel>Quarter progress</ZLabel>
              <button
                type="button"
                onClick={() => {
                  onOpenChange(false);
                  router.push('/account/');
                }}
                data-testid="sales-edit-goal-link"
                className={cn(zb.quiet, 'text-[12.5px]')}
              >
                Edit goal
              </button>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
              <div className="h-full rounded-full bg-z-green" style={{ width: `${progress}%` }} />
            </div>
            <p className="mt-1.5 font-sans text-[13px] text-z-t3" data-testid="sales-quarter-progress-text">
              {fmtMoney(totalRevenue, currency)} of {fmtMoney(quarterly_goal, currency)} goal ({progress}%)
            </p>
          </div>
          )}
        </>
      )}
    </ModalShell>
  );
}
