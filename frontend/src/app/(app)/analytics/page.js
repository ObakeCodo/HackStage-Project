'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Area, AreaChart, ResponsiveContainer, Tooltip, YAxis } from 'recharts';
import { Skeleton } from '@/components/ui/skeleton';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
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

function BrandAnalytics() {
  const { profile } = useAuth();
  const isBrand = profile?.role === 'brand';
  const { currency, compact_table } = settingsOf(profile);
  const { openMatch, openCreateBrief } = useDrawers();

  const q = useQuery({ queryKey: ['analytics'], queryFn: () => get('/analytics'), enabled: isBrand });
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

const PLATFORM_NAMES = { tiktok: 'TikTok', youtube: 'YouTube', instagram: 'Instagram', spotify: 'Spotify' };

const PLATFORMS = [
  { key: 'tiktok', label: 'TikTok' },
  { key: 'youtube', label: 'YouTube' },
  { key: 'instagram', label: 'Instagram' },
  { key: 'spotify', label: 'Spotify' },
];

function CreatorAnalytics() {
  const { profile } = useAuth();
  const { currency } = settingsOf(profile);
  const [platform, setPlatform] = useState('all');
  const [campaignsOpen, setCampaignsOpen] = useState(false);
  const q = useQuery({ queryKey: ['analytics'], queryFn: () => get('/analytics') });

  if (q.isError) return <InlineError message={errMsg(q.error, "Couldn't load analytics")} onRetry={() => q.refetch()} testId="analytics-error" />;

  const d = q.data;
  const social = d?.social || {};
  const shown = platform === 'all' ? PLATFORMS : PLATFORMS.filter((p) => p.key === platform);
  const posts = (d?.posts || []).filter((p) => platform === 'all' || p.platform === platform);
  const campaigns = d?.campaigns || [];
  const os = d?.offer_stats || { total: 0, accepted: 0, declined: 0, acceptance_rate: 0 };

  return (
    <div className="space-y-3" data-testid="creator-analytics-page">
      <div className="flex items-center gap-3">
        <Select value={platform} onValueChange={setPlatform}>
          <SelectTrigger className="h-10 w-[200px] border-z-border-strong bg-z-s1 font-sans text-[14px] text-z-text" data-testid="creator-analytics-platform-switcher" aria-label="Choose platform">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="border-z-border-strong bg-z-s2 text-z-text">
            <SelectItem value="all" data-testid="creator-analytics-platform-all">All platforms</SelectItem>
            {PLATFORMS.map((p) => (
              <SelectItem key={p.key} value={p.key} data-testid={`creator-analytics-platform-${p.key}`}>{p.label}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <section data-testid="creator-analytics-platforms" className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
        {shown.map((p) => {
          const a0 = social[p.key] || {};
          const a = a0.connected ? a0 : { ...a0, followers: null, views_30d: null, likes_30d: null, engagement_rate: null };
          const status = !a.connected ? 'Not connected' : a.source === 'restricted' ? 'Needs Spotify approval' : a.source === 'sample' ? 'Sample data' : 'Live';
          return (
            <div key={p.key} data-testid={`creator-analytics-card-${p.key}`} className="rounded-xl border border-z-border bg-z-s1 px-5 py-4">
              <div className="flex items-center justify-between">
                <p className="font-display text-[16px] text-z-text">{p.label}</p>
                <span className="font-sans text-[12px] text-z-t4" data-testid={`creator-analytics-status-${p.key}`}>{status}</span>
              </div>
              <p className="mt-0.5 font-sans text-[13px] text-z-t4">{a.handle || '—'}</p>
              <dl className="mt-3 grid grid-cols-2 gap-y-2 font-sans text-[14px]">
                <dt className="text-z-t3">Followers</dt><dd className="text-right tabular-nums text-white">{a.followers != null ? fmtInt(a.followers) : '—'}</dd>
                <dt className="text-z-t3">Views (30 days)</dt><dd className="text-right tabular-nums text-white">{a.views_30d != null ? fmtInt(a.views_30d) : '—'}</dd>
                <dt className="text-z-t3">Likes (30 days)</dt><dd className="text-right tabular-nums text-white">{a.likes_30d != null ? fmtInt(a.likes_30d) : '—'}</dd>
                <dt className="text-z-t3">Engagement</dt><dd className="text-right tabular-nums text-white">{a.engagement_rate != null ? `${a.engagement_rate}%` : '—'}</dd>
              </dl>
            </div>
          );
        })}
      </section>

      <section data-testid="creator-analytics-posts" className="rounded-xl border border-z-border bg-z-s1 px-5 pb-3 pt-4">
        <ZLabel className="mb-2">Posts</ZLabel>
        {q.isLoading ? (
          <SkeletonRows />
        ) : posts.length ? (
          <ul className="divide-y divide-z-border">
            {posts.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-4 py-3 font-sans text-[14px]">
                <div className="min-w-0">
                  <p className="truncate text-z-text">{p.title}</p>
                  <p className="text-[13px] text-z-t4">{PLATFORM_NAMES[p.platform] || p.platform} · {p.date}</p>
                </div>
                <div className="flex shrink-0 gap-5 tabular-nums text-z-t3">
                  <span>{fmtInt(p.views)} views</span>
                  <span>{fmtInt(p.likes)} likes</span>
                  <span>{fmtInt(p.comments)} comments</span>
                  <span>{fmtInt(p.shares)} shares</span>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="py-6 font-sans text-[14px] text-z-t3">No posts for this platform yet.</p>
        )}
      </section>

      <button type="button" onClick={() => setCampaignsOpen(true)} data-testid="creator-analytics-campaigns-card" className="block w-full rounded-xl border border-z-border bg-z-s1 px-5 pb-4 pt-4 text-left transition-colors duration-150 hover:bg-white/[0.03] z-focus">
        <ZLabel className="mb-2">Campaign analytics</ZLabel>
        <p className="font-sans text-[14px] text-z-t3">{campaigns.length} campaigns · open to see metrics per campaign</p>
      </button>

      <Dialog open={campaignsOpen} onOpenChange={setCampaignsOpen}>
        <DialogContent className="max-w-[1000px] border-z-border-strong bg-z-s1 text-z-text" data-testid="creator-campaign-analytics-dialog">
          <DialogHeader>
            <DialogTitle className="font-display text-[24px] font-normal">Campaign analytics</DialogTitle>
            <DialogDescription className="font-sans text-[14px] text-z-t3">Metrics for each campaign you have worked on.</DialogDescription>
          </DialogHeader>
          <div className="mt-2">
            {q.isLoading ? (
              <SkeletonRows />
            ) : campaigns.length ? (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[900px] font-sans text-[13px]">
                  <thead>
                    <tr className="border-b border-z-border text-left text-z-t4">
                      <th className="py-2 font-normal">Campaign</th>
                      <th className="py-2 font-normal">Brand</th>
                      <th className="py-2 font-normal">Dates</th>
                      <th className="py-2 font-normal">Status</th>
                      <th className="py-2 text-right font-normal">Payment</th>
                      <th className="py-2 text-right font-normal">Deliverables</th>
                      <th className="py-2 text-right font-normal">Views</th>
                      <th className="py-2 text-right font-normal">Likes</th>
                      <th className="py-2 text-right font-normal">Comments</th>
                      <th className="py-2 text-right font-normal">Shares</th>
                      <th className="py-2 text-right font-normal">Engagement</th>
                      <th className="py-2 text-right font-normal">Earnings</th>
                    </tr>
                  </thead>
                  <tbody>
                    {campaigns.map((c) => (
                      <tr key={c.id} className="border-b border-z-divider text-z-text" data-testid={`creator-campaign-row-${c.id}`}>
                        <td className="py-2.5">{c.name}</td>
                        <td className="py-2.5 text-z-t3">{c.brand}</td>
                        <td className="py-2.5 text-z-t3">{c.dates}</td>
                        <td className="py-2.5 capitalize text-z-t3">{String(c.status || '').replace('_', ' ')}</td>
                        <td className="py-2.5 text-right tabular-nums">{c.payment != null ? fmtMoney(c.payment, currency) : '—'}</td>
                        <td className="py-2.5 text-right tabular-nums">{c.deliverables}</td>
                        <td className="py-2.5 text-right tabular-nums">{c.views != null ? fmtInt(c.views) : '—'}</td>
                        <td className="py-2.5 text-right tabular-nums">{c.likes != null ? fmtInt(c.likes) : '—'}</td>
                        <td className="py-2.5 text-right tabular-nums">{c.comments != null ? fmtInt(c.comments) : '—'}</td>
                        <td className="py-2.5 text-right tabular-nums">{c.shares != null ? fmtInt(c.shares) : '—'}</td>
                        <td className="py-2.5 text-right tabular-nums">{c.engagement_rate != null ? `${c.engagement_rate}%` : '—'}</td>
                        <td className="py-2.5 text-right tabular-nums">{c.earnings != null ? fmtMoney(c.earnings, currency) : '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="py-6 font-sans text-[14px] text-z-t3">No campaigns yet.</p>
            )}
          </div>
        </DialogContent>
      </Dialog>

      <section data-testid="creator-analytics-offers" className="grid grid-cols-2 overflow-hidden rounded-xl border border-z-border bg-z-s1 md:grid-cols-4">
        {[
          ['Offers received', os.total],
          ['Accepted', os.accepted],
          ['Declined', os.declined],
          ['Acceptance rate', `${os.acceptance_rate}%`],
        ].map(([label, value]) => (
          <div key={label} className="px-5 py-3">
            <p className="font-sans text-[15px] text-z-t3">{label}</p>
            <p className="font-sans text-[22px] font-bold tabular-nums text-white">{value}</p>
          </div>
        ))}
      </section>
    </div>
  );
}

export default function AnalyticsPage() {
  const { profile } = useAuth();
  if (!profile) return null;
  return profile.role === 'brand' ? <BrandAnalytics /> : <CreatorAnalytics />;
}
