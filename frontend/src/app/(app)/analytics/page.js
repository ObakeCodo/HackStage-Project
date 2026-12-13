'use client';

import { Suspense, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { get, errMsg } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { fmtInt, fmtMoney, settingsOf } from '@/lib/format';
import { useDrawers } from '@/components/zephyr/drawers';
import { ModalShell } from '@/components/zephyr/dashboard-modals';
import { DashCard, FitBadge, InlineError, SkeletonRows, ZAvatar, ZLabel } from '@/components/zephyr/primitives';
import { CampaignsBoard } from '@/components/zephyr/campaigns-board';
import { MatchesBoard } from '@/components/zephyr/matches-board';

export default function AnalyticsPage() {
  const { profile } = useAuth();
  if (!profile) return null;
  return profile.role === 'brand' ? <BrandAnalytics /> : <CreatorAnalytics />;
}

function BrandAnalytics() {
  const { profile } = useAuth();
  const { currency } = settingsOf(profile);
  const { openPerformance, openCampaignsMetrics, openBestMatches, openOutreach, openRecentActivity } = useDrawers();

  const q = useQuery({ queryKey: ['analytics'], queryFn: () => get('/analytics') });
  if (q.isError) return <InlineError message={errMsg(q.error, "Couldn't load analytics")} onRetry={() => q.refetch()} testId="analytics-error" />;

  const d = q.data;
  const loading = q.isLoading;
  const s = d?.stats || {};
  const topCampaign = (d?.campaigns || [])[0];
  const topMatch = (d?.matches || [])[0];
  const latest = (d?.recent || [])[0];

  return (
    <div className="space-y-8" data-testid="analytics-page">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Row 1 — the two whole-app rollups, paired as the hero tiles */}
        <DashCard
          testId="analytics-card-performance"
          label="Performance"
          onClick={openPerformance}
          loading={loading}
          className="min-h-[176px] sm:col-span-2 lg:col-span-2"
        >
          <p className="font-sans text-[34px] font-bold tabular-nums text-white">{fmtMoney(d?.total, currency)}</p>
          <p className="mt-1 font-sans text-[13px] text-z-t4">total revenue this quarter</p>
        </DashCard>

        <DashCard
          testId="analytics-card-campaigns"
          label="Campaigns"
          onClick={openCampaignsMetrics}
          loading={loading}
          className="min-h-[176px] sm:col-span-2 lg:col-span-2"
        >
          {topCampaign && (
            <>
              <p className="font-sans text-[34px] font-bold tabular-nums text-white">{topCampaign.roi.toFixed(1)}x</p>
              <p className="mt-1 font-sans text-[13px] text-z-t4">best ROI — {topCampaign.name}</p>
            </>
          )}
        </DashCard>

        {/* Row 2 — best match, outreach pipeline, then the full activity feed */}
        <DashCard testId="analytics-card-best-matches" label="Best matches" onClick={openBestMatches} loading={loading} className="lg:col-span-1">
          {topMatch && (
            <div className="flex items-center gap-2.5">
              <FitBadge score={topMatch.fit_score} state={topMatch.score_state} size="sm" testId="analytics-top-match-fit" />
              <span className="min-w-0">
                <span className="block truncate font-sans text-[15px] font-semibold text-white">{topMatch.name}</span>
                <span className="block truncate font-sans text-[12px] text-z-t4">{topMatch.genre}</span>
              </span>
            </div>
          )}
        </DashCard>

        <DashCard testId="analytics-card-outreach" label="Outreach" onClick={openOutreach} loading={loading} className="lg:col-span-1">
          <p className="font-sans text-[32px] font-bold tabular-nums text-white">{fmtInt(s.contacts)}</p>
          <p className="mt-0.5 font-sans text-[12.5px] text-z-t4">contacts · {s.avg_fit ? `${s.avg_fit}% avg fit` : '—'}</p>
        </DashCard>

        <DashCard
          testId="analytics-card-recent-activity"
          label="Recent activity"
          onClick={openRecentActivity}
          loading={loading}
          className="sm:col-span-2 lg:col-span-2"
        >
          {latest && (
            <div className="flex items-center gap-2.5">
              <ZAvatar name={latest.name} size={28} />
              <span className="min-w-0">
                <span className="block truncate font-sans text-[15px] font-semibold text-white">{latest.name}</span>
                <span className="block truncate font-sans text-[12.5px] text-z-t4">{latest.brief_goal}</span>
              </span>
            </div>
          )}
        </DashCard>
      </div>

      {/* Full embed — the real Campaigns board, same component as /campaigns/ */}
      <section data-testid="analytics-embedded-campaigns" className="border-t border-z-divider pt-8">
        <CampaignsBoard />
      </section>

      {/* Full embed — the real Matches board, same component as /matches/ */}
      <section data-testid="analytics-embedded-matches" className="space-y-5 border-t border-z-divider pt-8">
        <h1 className="font-display text-[26px] font-normal text-z-text">Matches</h1>
        <Suspense fallback={null}>
          <MatchesBoard />
        </Suspense>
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

      {/* Same open/click mechanism as every other card in the app — DashCard popping a curtain modal. */}
      <DashCard testId="creator-analytics-campaigns-card" label="Campaign analytics" onClick={() => setCampaignsOpen(true)}>
        <p className="font-sans text-[14px] text-z-t3">{campaigns.length} campaigns · open to see metrics per campaign</p>
      </DashCard>

      <ModalShell
        open={campaignsOpen}
        onOpenChange={setCampaignsOpen}
        testId="creator-campaign-analytics-dialog"
        title="Campaign analytics"
        subtitle="Metrics for each campaign you have worked on."
        maxWidth="max-w-[1000px]"
      >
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
      </ModalShell>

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
