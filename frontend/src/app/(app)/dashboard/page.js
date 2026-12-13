'use client';

import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { Plus } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { get, post, errMsg } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { fmtInt, fmtMoney, settingsOf } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useDrawers } from '@/components/zephyr/drawers';
import { CreatorInsightCards, useCreatorInsights } from '@/components/zephyr/creator-insights';
import { EmptyState } from '@/components/zephyr/empty-state';
import { MatchRows } from '@/components/zephyr/match-rows';
import { InlineError, SkeletonRows, StatTile, StatusPill, ZLabel, zb } from '@/components/zephyr/primitives';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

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

function RecentCard({ title, rows, loading, onOpen, action, banner, emptyText, testId, compact }) {
  return (
    <section data-testid={testId} className="rounded-xl border border-z-border bg-z-s1 px-5 pb-3 pt-4">
      <div className="mb-2 flex min-h-8 items-center justify-between gap-3">
        <ZLabel>{title}</ZLabel>
        {action}
      </div>
      {banner}
      {loading ? (
        <SkeletonRows />
      ) : rows?.length ? (
        <MatchRows rows={rows} onOpen={onOpen} compact={compact} testIdPrefix={`${testId}`} />
      ) : (
        <p className="py-6 font-sans text-[14px] text-z-t3" data-testid={`${testId}-empty`}>
          {emptyText}
        </p>
      )}
    </section>
  );
}

function BrandDashboard({ q }) {
  const { profile } = useAuth();
  const { compact_table } = settingsOf(profile);
  const { openMatch, openCreateBrief } = useDrawers();
  const qc = useQueryClient();
  const [retrying, setRetrying] = useState(false);
  const d = q.data;
  const loading = q.isLoading;
  const failedBriefs = useMemo(
    () => [...new Set((d?.recent || []).filter((r) => r.score_state === 'error').map((r) => r.brief_id))],
    [d],
  );

  const retry = async () => {
    setRetrying(true);
    try {
      await Promise.all(failedBriefs.map((id) => post(`/briefs/${id}/rescore`)));
      await qc.invalidateQueries({ queryKey: ['dashboard'] });
    } catch (e) {
      toast.error(errMsg(e, "Couldn't retry the scores"));
    } finally {
      setRetrying(false);
    }
  };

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
  return (
    <div className="space-y-4" data-testid="brand-dashboard">
      <div className="grid gap-4 md:grid-cols-2">
        <div className="grid gap-4">
          <StatTile testId="stat-active-matches" label="Active matches" value={fmtInt(s.active_matches)} size="xl" glow loading={loading} className="h-[150px]" />
          <StatTile testId="stat-offers" label="Offers" value={fmtInt(s.offers)} loading={loading} className="h-[104px]" />
        </div>
        <div className="grid gap-4">
          <StatTile testId="stat-campaigns" label="Campaigns" value={fmtInt(s.campaigns)} size="lg" loading={loading} className="h-[127px]" />
          <StatTile testId="stat-artists" label="Creators" value={fmtInt(s.artists)} size="lg" loading={loading} className="h-[127px]" />
        </div>
      </div>
      <RecentCard
        testId="recent-matches"
        title="Recent matches"
        rows={d?.recent}
        loading={loading}
        compact={compact_table}
        onOpen={(r) => openMatch(r.id)}
        emptyText="Matches appear here as soon as Fit Scores are computed."
        banner={
          failedBriefs.length > 0 && (
            <InlineError
              className="mb-2"
              message="Some Fit Scores couldn't be computed — every AI model is unavailable right now."
              onRetry={retry}
              retrying={retrying}
              testId="recent-matches-score-error"
            />
          )
        }
        action={
          <Button type="button" onClick={openCreateBrief} data-testid="dashboard-new-brief-button" className={cn(zb.ghost, 'h-8 gap-1.5 px-2.5 text-[14px]')}>
            <Plus className="size-4" /> New brief
          </Button>
        }
      />
    </div>
  );
}

const PLATFORM_NAMES = { tiktok: 'TikTok', youtube: 'YouTube', instagram: 'Instagram', spotify: 'Spotify' };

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

      <button
        type="button"
        onClick={() => setCampaignsOpen(true)}
        data-testid="creator-campaigns-card"
        className="block w-full rounded-xl border border-z-border bg-z-s1 px-5 pb-4 pt-4 text-left transition-colors duration-150 hover:bg-white/[0.03] z-focus"
      >
        <ZLabel className="mb-2">Campaigns</ZLabel>
        {loading ? (
          <SkeletonRows rows={2} />
        ) : (
          <p className="font-sans text-[14px] text-z-t3" data-testid="creator-campaigns-summary">
            {activeCount} active · {offerStats.total} offers received · {offerStats.acceptance_rate}% acceptance rate
          </p>
        )}
      </button>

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
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[720px] border-z-border-strong bg-z-s1 text-z-text" data-testid="creator-campaigns-dialog">
        <DialogHeader>
          <DialogTitle className="font-display text-[24px] font-normal">Campaigns</DialogTitle>
          <DialogDescription className="font-sans text-[14px] text-z-t3">Your active and past campaigns, offers, and how often you accept them.</DialogDescription>
        </DialogHeader>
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
      </DialogContent>
    </Dialog>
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
