'use client';

import { useQuery } from '@tanstack/react-query';
import { Area, AreaChart, ResponsiveContainer, Tooltip, YAxis } from 'recharts';
import { get, errMsg } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { fmtInt, fmtMoney, settingsOf, stageLabel } from '@/lib/format';
import { cn } from '@/lib/utils';
import { ModalShell, STAGE_DOT, STAGE_PILL } from './dashboard-modals';
import { InlineError, StatusPill, ZLabel } from './primitives';
import { MatchRows } from './match-rows';

const ChartTip = ({ active, payload, currency }) => {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div className="rounded-[8px] border border-z-border-strong bg-z-s3 px-3 py-2 font-sans text-[12px]">
      <p className="text-z-t3">{p.month}</p>
      <p className="mt-0.5 font-semibold text-z-text">{fmtMoney(p.value, currency)}</p>
    </div>
  );
};

/* ---------- 1. Performance — full revenue trend + month-by-month table ---------- */
export function PerformanceModal({ open, onOpenChange }) {
  const { profile } = useAuth();
  const { currency } = settingsOf(profile);
  const q = useQuery({ queryKey: ['analytics'], queryFn: () => get('/analytics'), enabled: open });
  const series = q.data?.series || [];
  return (
    <ModalShell open={open} onOpenChange={onOpenChange} testId="performance-modal" title="Performance" subtitle="Revenue trend across the whole quarter." maxWidth="max-w-[600px]">
      {q.isError ? (
        <InlineError message={errMsg(q.error, "Couldn't load performance")} onRetry={() => q.refetch()} testId="performance-error" />
      ) : q.isLoading ? (
        <p className="py-6 font-sans text-[14px] text-z-t3">Loading…</p>
      ) : (
        <>
          <p className="font-sans text-[34px] font-bold tabular-nums text-white">{fmtMoney(q.data?.total, currency)}</p>
          <p className="mt-0.5 font-sans text-[13px] text-z-t4">total revenue this quarter</p>
          <div className="relative mt-4 h-[120px]" data-testid="performance-chart">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={series} margin={{ top: 6, right: 0, bottom: 0, left: 0 }}>
                <defs>
                  <linearGradient id="zAreaModal" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#6a9c76" stopOpacity={0.62} />
                    <stop offset="100%" stopColor="#6a9c76" stopOpacity={0.12} />
                  </linearGradient>
                </defs>
                <YAxis hide domain={[0, (max) => Math.max(1, max * 1.08)]} />
                <Tooltip content={<ChartTip currency={currency} />} cursor={{ stroke: 'rgba(255,255,255,0.12)' }} />
                <Area type="monotone" dataKey="value" stroke="#7fae8a" strokeWidth={2} fill="url(#zAreaModal)" isAnimationActive animationDuration={260} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="mt-4 space-y-1.5">
            {series.map((p) => (
              <div key={p.month} className="flex items-center justify-between font-sans text-[14px]" data-testid={`performance-row-${p.month.toLowerCase()}`}>
                <span className="text-z-t2">{p.month}</span>
                <span className="tabular-nums text-z-text">{fmtMoney(p.value, currency)}</span>
              </div>
            ))}
          </div>
        </>
      )}
    </ModalShell>
  );
}

/* ---------- 2. Campaigns — revenue, spend and ROI per campaign ---------- */
function CampaignMetricRow({ c, currency, onOpen }) {
  return (
    <button
      type="button"
      onClick={() => onOpen(c.id)}
      data-testid={`campaign-metric-row-${c.id}`}
      className="grid w-full grid-cols-[minmax(0,1fr)_84px_84px_64px] items-center gap-2 rounded-[6px] px-1 py-2.5 text-left transition-colors duration-150 hover:bg-white/[0.03] z-focus"
    >
      <span className="flex min-w-0 items-center gap-2.5">
        <span className={cn('size-2 shrink-0 rounded-full', STAGE_DOT[c.stage])} />
        <span className="min-w-0">
          <span className="block truncate font-sans text-[14.5px] text-z-text">{c.name}</span>
          <StatusPill status={STAGE_PILL[c.stage]} label={stageLabel(c.stage)} className="mt-0.5 h-[18px] px-1.5 text-[9.5px]" />
        </span>
      </span>
      <span className="text-right font-sans text-[13px] tabular-nums text-z-t2">{fmtMoney(c.revenue, currency)}</span>
      <span className="text-right font-sans text-[13px] tabular-nums text-z-t3">{fmtMoney(c.spent, currency)}</span>
      <span className="text-right font-sans text-[13.5px] font-semibold tabular-nums text-white">{c.roi.toFixed(1)}x</span>
    </button>
  );
}

export function CampaignsMetricsModal({ open, onOpenChange, onOpenCampaign }) {
  const { profile } = useAuth();
  const { currency } = settingsOf(profile);
  const q = useQuery({ queryKey: ['analytics'], queryFn: () => get('/analytics'), enabled: open });
  const campaigns = q.data?.campaigns || [];
  return (
    <ModalShell open={open} onOpenChange={onOpenChange} testId="campaigns-metrics-modal" title="Campaigns" subtitle="Revenue, spend and ROI per campaign." maxWidth="max-w-[600px]">
      {q.isError ? (
        <InlineError message={errMsg(q.error, "Couldn't load campaigns")} onRetry={() => q.refetch()} testId="campaigns-metrics-error" />
      ) : q.isLoading ? (
        <p className="py-6 font-sans text-[14px] text-z-t3">Loading…</p>
      ) : (
        <div>
          <div className="grid grid-cols-[minmax(0,1fr)_84px_84px_64px] gap-2 px-1 pb-2 font-sans text-[11px] uppercase tracking-[0.06em] text-z-t4">
            <span>Campaign</span>
            <span className="text-right">Revenue</span>
            <span className="text-right">Spent</span>
            <span className="text-right">ROI</span>
          </div>
          {campaigns.map((c) => (
            <CampaignMetricRow key={c.id} c={c} currency={currency} onOpen={onOpenCampaign} />
          ))}
        </div>
      )}
    </ModalShell>
  );
}

/* ---------- 3. Best matches — sorted by Fit Score, top pick badged ---------- */
export function BestMatchesModal({ open, onOpenChange, onOpenMatch }) {
  const q = useQuery({ queryKey: ['analytics'], queryFn: () => get('/analytics'), enabled: open });
  const rows = q.data?.matches || [];
  return (
    <ModalShell open={open} onOpenChange={onOpenChange} testId="best-matches-modal" title="Best matches" subtitle="Ranked by Fit Score, highest first." maxWidth="max-w-[560px]">
      {q.isError ? (
        <InlineError message={errMsg(q.error, "Couldn't load matches")} onRetry={() => q.refetch()} testId="best-matches-error" />
      ) : q.isLoading ? (
        <p className="py-6 font-sans text-[14px] text-z-t3">Loading…</p>
      ) : rows.length ? (
        <>
          {rows[0]?.score_state === 'ready' && (
            <div className="mb-2 flex items-center gap-2">
              <span className="inline-flex h-[20px] items-center rounded-full bg-z-gold px-2 font-display text-[10.5px] font-bold uppercase tracking-[0.06em] text-z-on-gold">Top match</span>
              <span className="font-sans text-[13px] text-z-t3">{rows[0].name} is your strongest fit right now.</span>
            </div>
          )}
          <MatchRows rows={rows} onOpen={onOpenMatch} testIdPrefix="best-matches" />
        </>
      ) : (
        <p className="py-6 font-sans text-[14px] text-z-t3">No matches yet.</p>
      )}
    </ModalShell>
  );
}

/* ---------- 4. Outreach — contacts, outreach, avg fit ---------- */
export function OutreachModal({ open, onOpenChange }) {
  const q = useQuery({ queryKey: ['analytics'], queryFn: () => get('/analytics'), enabled: open });
  const s = q.data?.stats || {};
  return (
    <ModalShell open={open} onOpenChange={onOpenChange} testId="outreach-modal" title="Outreach" subtitle="Pipeline activity this quarter." maxWidth="max-w-[480px]">
      {q.isLoading ? (
        <p className="py-6 font-sans text-[14px] text-z-t3">Loading…</p>
      ) : (
        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-[8px] border border-z-border bg-z-s2 px-3 py-3" data-testid="outreach-contacts">
            <ZLabel>Contacts</ZLabel>
            <p className="mt-1 font-sans text-[24px] font-bold tabular-nums text-white">{fmtInt(s.contacts)}</p>
          </div>
          <div className="rounded-[8px] border border-z-border bg-z-s2 px-3 py-3" data-testid="outreach-outreach">
            <ZLabel>Outreach</ZLabel>
            <p className="mt-1 font-sans text-[24px] font-bold tabular-nums text-white">{fmtInt(s.outreach)}</p>
          </div>
          <div className="rounded-[8px] border border-z-border bg-z-s2 px-3 py-3" data-testid="outreach-avg-fit">
            <ZLabel>Avg Fit</ZLabel>
            <p className="mt-1 font-sans text-[24px] font-bold tabular-nums text-white">{s.avg_fit ? `${s.avg_fit}%` : '—'}</p>
          </div>
        </div>
      )}
    </ModalShell>
  );
}

/* ---------- 5. Recent activity — full list ---------- */
export function RecentActivityModal({ open, onOpenChange, onOpenMatch }) {
  const q = useQuery({ queryKey: ['analytics'], queryFn: () => get('/analytics'), enabled: open });
  const rows = q.data?.recent || [];
  return (
    <ModalShell open={open} onOpenChange={onOpenChange} testId="recent-activity-modal" title="Recent activity" subtitle="Every match update, newest first.">
      {q.isError ? (
        <InlineError message={errMsg(q.error, "Couldn't load activity")} onRetry={() => q.refetch()} testId="recent-activity-modal-error" />
      ) : q.isLoading ? (
        <p className="py-6 font-sans text-[14px] text-z-t3">Loading…</p>
      ) : rows.length ? (
        <MatchRows rows={rows} onOpen={onOpenMatch} testIdPrefix="recent-activity-modal" />
      ) : (
        <p className="py-6 font-sans text-[14px] text-z-t3">Activity shows up once you create a brief and send offers.</p>
      )}
    </ModalShell>
  );
}
