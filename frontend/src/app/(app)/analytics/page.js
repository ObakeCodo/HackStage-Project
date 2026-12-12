'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { Area, AreaChart, ResponsiveContainer, Tooltip, YAxis } from 'recharts';
import { Skeleton } from '@/components/ui/skeleton';
import { get, errMsg } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { fmtInt, fmtMoney, settingsOf } from '@/lib/format';
import { useDrawers } from '@/components/zephyr/drawers';
import { MatchRows } from '@/components/zephyr/match-rows';
import { InlineError, SkeletonRows, ZLabel } from '@/components/zephyr/primitives';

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

export default function AnalyticsPage() {
  const { profile } = useAuth();
  const router = useRouter();
  const isBrand = profile?.role === 'brand';
  const { currency, compact_table } = settingsOf(profile);
  const { openMatch, openCreateBrief } = useDrawers();

  useEffect(() => {
    if (profile && !isBrand) router.replace('/dashboard/');
  }, [profile, isBrand, router]);

  const q = useQuery({ queryKey: ['analytics'], queryFn: () => get('/analytics'), enabled: isBrand });
  if (!isBrand) return null;
  if (q.isError) return <InlineError message={errMsg(q.error, "Couldn't load analytics")} onRetry={() => q.refetch()} testId="analytics-error" />;

  const d = q.data;
  const s = d?.stats || {};
  const hasData = (d?.total || 0) > 0;
  const kpis = [
    { key: 'contacts', label: 'Contacts', value: fmtInt(s.contacts) },
    { key: 'outreach', label: 'Outreach', value: fmtInt(s.outreach) },
    { key: 'avg-fit', label: 'Avg Fit', value: s.avg_fit ? `${s.avg_fit}%` : '—' },
    { key: 'campaigns', label: 'Campaigns', value: fmtInt(s.campaigns) },
  ];

  return (
    <div className="space-y-3" data-testid="analytics-page">
      <section data-testid="analytics-performance-card" className="z-glow rounded-xl border border-[#3d5446] bg-z-s1 px-5 pb-4 pt-5">
        <ZLabel>Campaign performance</ZLabel>
        {q.isLoading ? (
          <Skeleton className="mt-3 h-12 w-48 bg-white/[0.06]" />
        ) : (
          <p data-testid="analytics-total" className="mt-1.5 font-sans text-[44px] font-bold tabular-nums leading-tight tracking-[-0.02em] text-white">
            {fmtMoney(d?.total, currency)}
          </p>
        )}
        <div className="relative mt-1 h-[118px]" data-testid="analytics-chart">
          {q.isLoading ? (
            <Skeleton className="h-full w-full bg-white/[0.03]" />
          ) : (
            <>
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={d?.series || []} margin={{ top: 6, right: 0, bottom: 0, left: 0 }}>
                  <defs>
                    <linearGradient id="zArea" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#6a9c76" stopOpacity={0.62} />
                      <stop offset="100%" stopColor="#6a9c76" stopOpacity={0.12} />
                    </linearGradient>
                  </defs>
                  <YAxis hide domain={[0, (max) => Math.max(1, max * 1.08)]} />
                  <Tooltip content={<ChartTip currency={currency} />} cursor={{ stroke: 'rgba(255,255,255,0.12)' }} />
                  <Area type="monotone" dataKey="value" stroke="#7fae8a" strokeWidth={2} fill="url(#zArea)" isAnimationActive animationDuration={260} />
                </AreaChart>
              </ResponsiveContainer>
              {!hasData && (
                <div className="absolute inset-0 flex items-center justify-center">
                  <p className="font-sans text-[14px] text-z-t3">
                    No campaign budget yet —{' '}
                    <button type="button" onClick={openCreateBrief} data-testid="analytics-create-brief-link" className="underline underline-offset-4 hover:text-z-t2">
                      create a brief
                    </button>
                  </p>
                </div>
              )}
            </>
          )}
        </div>
        <div className="mt-2 flex justify-between font-sans text-[14px] text-z-t3">
          {(d?.series || Array.from({ length: 6 }, () => ({ month: '' }))).map((p, i) => (
            <span key={`${p.month}-${i}`}>{p.month}</span>
          ))}
        </div>
      </section>

      <section data-testid="analytics-kpi-strip" className="grid grid-cols-2 overflow-hidden rounded-xl border border-z-border bg-z-s1 md:grid-cols-4">
        {kpis.map((k, i) => (
          <div key={k.key} className={`px-5 py-3 ${i > 0 ? 'md:border-l md:border-z-border' : ''} ${i % 2 === 1 ? 'border-l border-z-border md:border-l' : ''} ${i > 1 ? 'border-t border-z-border md:border-t-0' : ''}`}>
            <p className="font-sans text-[15px] text-z-t3">{k.label}</p>
            {q.isLoading ? (
              <Skeleton className="mt-1.5 h-6 w-14 bg-white/[0.06]" />
            ) : (
              <p data-testid={`analytics-kpi-${k.key}`} className="font-sans text-[22px] font-bold tabular-nums text-white">
                {k.value}
              </p>
            )}
          </div>
        ))}
      </section>

      <section data-testid="recent-activity" className="rounded-xl border border-z-border bg-z-s1 px-5 pb-3 pt-4">
        <ZLabel className="mb-2">Recent activity</ZLabel>
        {q.isLoading ? (
          <SkeletonRows />
        ) : d?.recent?.length ? (
          <MatchRows rows={d.recent.slice(0, 5)} onOpen={(r) => openMatch(r.id)} compact={compact_table} testIdPrefix="recent-activity" />
        ) : (
          <p className="py-6 font-sans text-[14px] text-z-t3" data-testid="recent-activity-empty">
            Activity shows up once you create a brief and send offers.
          </p>
        )}
      </section>
    </div>
  );
}
