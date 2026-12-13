'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { get, errMsg } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { fmtInt, fmtMoney, settingsOf } from '@/lib/format';
import { useDrawers } from '@/components/zephyr/drawers';
import { CreatorInsightCards, useCreatorInsights } from '@/components/zephyr/creator-insights';
import { ModalShell } from '@/components/zephyr/dashboard-modals';
import { EmptyState } from '@/components/zephyr/empty-state';
import { DashCard, InlineError, SkeletonRows, StatTile, StatusPill, ZAvatar, ZLabel } from '@/components/zephyr/primitives';

const PLATFORM_NAMES = { tiktok: 'TikTok', youtube: 'YouTube', instagram: 'Instagram', spotify: 'Spotify' };

export default function DashboardPage() {
  const { profile } = useAuth();
  const isBrand = profile?.role === 'brand';
  const q = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => get('/dashboard'),
    refetchInterval: (query) => (query.state.data?.recent?.some((r) => r.score_state === 'computing') ? 2500 : false),
  });

  if (q.isError) {
    return <InlineError message={errMsg(q.error, "Couldn't load your dashboard")} onRetry={() => q.refetch()} testId="dashboard-error" />;
  }
  return isBrand ? <BrandDashboard q={q} /> : <ArtistDashboard q={q} />;
}

function BrandDashboard({ q }) {
  const { profile } = useAuth();
  const { currency } = settingsOf(profile);
  const { openCreateBrief, openMatchesOverview, openCampaignsOverview, openBudget, openLeaderboard, openSales } = useDrawers();
  const d = q.data;
  const loading = q.isLoading;

  if (d && !d.has_data) {
    return (
      <EmptyState
        testId="dashboard-empty-state"
        title="No matches yet"
        body="Create a brief to start finding matches."
        cta="Create your first brief"
        onCta={openCreateBrief}
        ctaTestId="dashboard-create-first-brief-button"
      />
    );
  }

  const s = d?.stats || {};
  const currentMonth = d?.budget?.monthly?.[d.budget.monthly.length - 1];
  const topCreator = (d?.leaderboard || []).filter((c) => !c.locked)[0];
  const roi = d?.sales?.operationCosts ? d.sales.totalRevenue / d.sales.operationCosts : 0;

  return (
    <div className="space-y-4" data-testid="brand-dashboard">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Row 1 — the two money metrics, paired as the hero tiles */}
        <DashCard
          testId="stat-sales"
          label="Sales"
          onClick={openSales}
          loading={loading}
          className="min-h-[176px] sm:col-span-2 lg:col-span-2"
        >
          {d?.sales && d.sales.totalRevenue == null ? (
            <>
              <p className="font-sans text-[34px] font-bold tabular-nums text-white">{fmtMoney(d.sales.operationCosts, currency)}</p>
              <p className="mt-1 font-sans text-[13px] text-z-t4">committed this quarter · revenue tracking comes with conversion links</p>
            </>
          ) : (
            <>
              <p className="font-sans text-[34px] font-bold tabular-nums text-white">{roi.toFixed(1)}x ROI</p>
              <p className="mt-1 font-sans text-[13px] text-z-t4">{fmtMoney(d?.sales?.totalRevenue, currency)} revenue this quarter</p>
            </>
          )}
        </DashCard>

        <DashCard
          testId="stat-budget"
          label="Budget"
          onClick={openBudget}
          loading={loading}
          className="min-h-[176px] sm:col-span-2 lg:col-span-2"
        >
          {currentMonth && (
            <>
              <p className="font-sans text-[34px] font-bold tabular-nums text-white">{fmtMoney(currentMonth.spent, currency)}</p>
              <p className="mt-1 font-sans text-[13px] text-z-t4">of {fmtMoney(currentMonth.budget, currency)} this month</p>
              <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
                <div
                  className="h-full rounded-full bg-z-green"
                  style={{ width: `${Math.min(100, Math.round((currentMonth.spent / currentMonth.budget) * 100))}%` }}
                />
              </div>
            </>
          )}
        </DashCard>

        {/* Row 2 — two small counts, then the leaderboard filling the rest of the row */}
        <DashCard testId="stat-active-matches" label="Active matches" onClick={openMatchesOverview} loading={loading} className="lg:col-span-1">
          <p className="font-sans text-[32px] font-bold tabular-nums text-white">{fmtInt(s.active_matches)}</p>
        </DashCard>

        <DashCard testId="stat-campaigns" label="Campaigns" onClick={openCampaignsOverview} loading={loading} className="lg:col-span-1">
          <p className="font-sans text-[32px] font-bold tabular-nums text-white">{fmtInt(s.campaigns)}</p>
        </DashCard>

        <DashCard
          testId="stat-leaderboard"
          label="Creators leaderboard"
          onClick={openLeaderboard}
          loading={loading}
          className="sm:col-span-2 lg:col-span-2"
        >
          {topCreator && (
            <>
              <div className="flex items-center gap-2">
                <ZAvatar name={topCreator.name} size={28} />
                <span className="truncate font-sans text-[15px] font-semibold text-white">{topCreator.name}</span>
              </div>
              <p className="mt-1 font-sans text-[13px] tabular-nums text-z-t3">
                {topCreator.revenue == null
                  ? `${topCreator.deals} ${topCreator.deals === 1 ? 'deal' : 'deals'} · avg fit ${topCreator.avg_fit ?? '—'}`
                  : `${fmtMoney(topCreator.revenue, currency)} this quarter`}
              </p>
            </>
          )}
        </DashCard>
      </div>
    </div>
  );
}

function ArtistDashboard({ q }) {
  const { profile } = useAuth();
  const { currency } = settingsOf(profile);
  const [campaignsOpen, setCampaignsOpen] = useState(false);
  const ins = useCreatorInsights();
  const d = q.data;
  const loading = q.isLoading;
  const s = d?.stats || {};
  const offerStats = d?.offer_stats || { total: 0, acceptance_rate: 0 };
  const activeCount = s.active_campaigns || 0;
  return (
    <div className="space-y-4" data-testid="artist-dashboard">
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatTile testId="stat-profile-views" label="Profile views" value={fmtInt(s.profile_views)} size="lg" glow loading={loading} className="h-[142px]" />
        <StatTile testId="stat-earnings" label={d?.sample ? 'Earnings · sample' : 'Earnings'} value={fmtMoney(s.earnings_total, currency)} size="lg" loading={loading} className="h-[142px]" />
        <StatTile testId="stat-offers-received" label="Offers received" value={fmtInt(s.offers_received)} size="lg" loading={loading} className="h-[142px]" />
        <StatTile testId="stat-active-campaigns" label="Active campaigns" value={fmtInt(s.active_campaigns)} size="lg" loading={loading} className="h-[142px]" />
      </div>

      {/* Same open/click mechanism as every other card in the app — a DashCard that pops a curtain modal. */}
      <DashCard testId="creator-campaigns-card" label="Campaigns" onClick={() => setCampaignsOpen(true)} loading={loading}>
        <p className="font-sans text-[14px] text-z-t3" data-testid="creator-campaigns-summary">
          {activeCount} active · {offerStats.total} offers received · {offerStats.acceptance_rate}% acceptance rate
        </p>
      </DashCard>

      <section data-testid="creator-posts-analytics" className="rounded-xl border border-z-border bg-z-s1 px-5 pb-3 pt-4">
        <ZLabel className="mb-2">Posts analytics{d?.posts?.length ? ' · sample data' : ''}</ZLabel>
        {loading ? (
          <SkeletonRows />
        ) : d?.posts?.length ? (
          <ul className="divide-y divide-z-border">
            {d.posts.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-4 py-3 font-sans text-[14px]" data-testid={`creator-post-${p.id}`}>
                <div className="min-w-0">
                  <p className="truncate text-z-text">{p.title}</p>
                  <p className="text-[13px] text-z-t4">
                    {PLATFORM_NAMES[p.platform] || p.platform} · {p.date}
                  </p>
                </div>
                <div className="flex shrink-0 gap-5 tabular-nums text-z-t3">
                  <span>{fmtInt(p.views)} views</span>
                  <span>{fmtInt(p.likes)} likes</span>
                  <span>{fmtInt(p.comments)} comments</span>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="py-6 font-sans text-[14px] text-z-t3">Connect a social account on the Account page to see your posts here.</p>
        )}
      </section>

      <CreatorInsightCards insights={ins.data} loading={ins.isLoading} currency={currency} />

      <CampaignsDialog open={campaignsOpen} onOpenChange={setCampaignsOpen} d={d} currency={currency} />
    </div>
  );
}

function CampaignsDialog({ open, onOpenChange, d, currency }) {
  const offers = d?.offers || [];
  const active = (d?.campaigns || []).filter((c) => c.stage === 'in_progress' || c.stage === 'live');
  const past = d?.pastCampaigns || [];
  const os = d?.offer_stats || { total: 0, accepted: 0, declined: 0, pending: 0, acceptance_rate: 0 };
  return (
    <ModalShell
      open={open}
      onOpenChange={onOpenChange}
      testId="creator-campaigns-dialog"
      title="Campaigns"
      subtitle="Your active and past campaigns, offers, and how often you accept them."
      maxWidth="max-w-[720px]"
    >
      <Tabs defaultValue="active" className="mt-2">
        <TabsList className="h-auto w-full justify-start gap-6 rounded-none border-b border-z-divider bg-transparent p-0">
          <TabsTrigger value="active" data-testid="creator-campaigns-tab-active" className="rounded-none bg-transparent px-0 pb-2 font-sans text-[15px] data-[state=active]:text-z-text data-[state=active]:shadow-none">Active</TabsTrigger>
          <TabsTrigger value="past" data-testid="creator-campaigns-tab-past" className="rounded-none bg-transparent px-0 pb-2 font-sans text-[15px] data-[state=active]:text-z-text data-[state=active]:shadow-none">Past</TabsTrigger>
          <TabsTrigger value="offers" data-testid="creator-campaigns-tab-offers" className="rounded-none bg-transparent px-0 pb-2 font-sans text-[15px] data-[state=active]:text-z-text data-[state=active]:shadow-none">Offers received</TabsTrigger>
          <TabsTrigger value="analytics" data-testid="creator-campaigns-tab-analytics" className="rounded-none bg-transparent px-0 pb-2 font-sans text-[15px] data-[state=active]:text-z-text data-[state=active]:shadow-none">Offer analytics</TabsTrigger>
        </TabsList>

        <TabsContent value="active" className="mt-4 max-h-[360px] overflow-y-auto">
          <CampaignList rows={active} empty="No active campaigns." currency={currency} testId="creator-campaigns-active" />
        </TabsContent>
        <TabsContent value="past" className="mt-4 max-h-[360px] overflow-y-auto">
          <CampaignList rows={past} empty="No past campaigns yet." currency={currency} testId="creator-campaigns-past" />
        </TabsContent>
        <TabsContent value="offers" className="mt-4 max-h-[360px] overflow-y-auto">
          {offers.length ? (
            <ul className="divide-y divide-z-border">
              {offers.map((o) => (
                <li key={o.id} className="flex items-center justify-between gap-4 py-3 font-sans text-[14px]" data-testid={`creator-offer-${o.id}`}>
                  <div>
                    <p className="text-z-text">{o.campaign}</p>
                    <p className="text-[13px] text-z-t4">{o.brand}</p>
                  </div>
                  <div className="flex items-center gap-4">
                    <span className="tabular-nums text-z-t3">{fmtMoney(o.payment, currency)}</span>
                    <StatusPill status={o.status} />
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-6 font-sans text-[14px] text-z-t3">No offers yet.</p>
          )}
        </TabsContent>
        <TabsContent value="analytics" className="mt-4">
          <div className="grid grid-cols-2 gap-4 md:grid-cols-4" data-testid="creator-offer-analytics">
            <OfferStat label="Offers received" value={os.total} testId="offer-stat-total" />
            <OfferStat label="Accepted" value={os.accepted} testId="offer-stat-accepted" />
            <OfferStat label="Declined" value={os.declined} testId="offer-stat-declined" />
            <OfferStat label="Acceptance rate" value={`${os.acceptance_rate}%`} testId="offer-stat-rate" />
          </div>
        </TabsContent>
      </Tabs>
    </ModalShell>
  );
}

function CampaignList({ rows, empty, currency, testId }) {
  if (!rows.length) return <p className="py-6 font-sans text-[14px] text-z-t3">{empty}</p>;
  return (
    <ul className="divide-y divide-z-border" data-testid={testId}>
      {rows.map((c) => (
        <li key={c.id} className="flex items-center justify-between gap-4 py-3 font-sans text-[14px]">
          <div>
            <p className="text-z-text">{c.name || c.goal}</p>
            <p className="text-[13px] text-z-t4">{c.brand || c.brand_name || 'Brandco'}{c.dates ? ` · ${c.dates}` : ''}</p>
          </div>
          <span className="tabular-nums text-z-t3">{c.payment != null ? fmtMoney(c.payment, currency) : '—'}</span>
        </li>
      ))}
    </ul>
  );
}

function OfferStat({ label, value, testId }) {
  return (
    <div className="rounded-lg border border-z-border p-4">
      <p className="font-sans text-[13px] text-z-t3">{label}</p>
      <p data-testid={testId} className="mt-1 font-sans text-[22px] font-bold tabular-nums text-white">{value}</p>
    </div>
  );
}
