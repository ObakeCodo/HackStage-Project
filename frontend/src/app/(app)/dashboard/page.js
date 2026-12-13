'use client';

import { useQuery } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { get, errMsg } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { fmtInt, fmtMoney, settingsOf } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useDrawers } from '@/components/zephyr/drawers';
import { EmptyState } from '@/components/zephyr/empty-state';
import { MatchRows } from '@/components/zephyr/match-rows';
import { DashCard, InlineError, SkeletonRows, StatTile, ZAvatar, ZLabel, zb } from '@/components/zephyr/primitives';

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
          <p className="font-sans text-[34px] font-bold tabular-nums text-white">{roi.toFixed(1)}x ROI</p>
          <p className="mt-1 font-sans text-[13px] text-z-t4">{fmtMoney(d?.sales?.totalRevenue, currency)} revenue this quarter</p>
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
              <p className="mt-1 font-sans text-[13px] tabular-nums text-z-t3">{fmtMoney(topCreator.revenue, currency)} this quarter</p>
            </>
          )}
        </DashCard>
      </div>
    </div>
  );
}

function ArtistDashboard({ q }) {
  const { profile } = useAuth();
  const { compact_table } = settingsOf(profile);
  const { openMatch } = useDrawers();
  const router = useRouter();
  const d = q.data;
  const loading = q.isLoading;
  const s = d?.stats || {};
  return (
    <div className="space-y-4" data-testid="artist-dashboard">
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatTile testId="stat-profile-views" label="Profile views" value={fmtInt(s.profile_views)} size="lg" glow loading={loading} className="h-[142px]" />
        <StatTile testId="stat-offers-received" label="Offers received" value={fmtInt(s.offers_received)} size="lg" loading={loading} className="h-[142px]" />
        <StatTile testId="stat-active-campaigns" label="Active campaigns" value={fmtInt(s.active_campaigns)} size="lg" loading={loading} className="h-[142px]" />
        <StatTile testId="stat-avg-fit-score" label="Avg fit score" value={s.avg_fit ? s.avg_fit : '—'} size="lg" loading={loading} className="h-[142px]" />
      </div>
      <section data-testid="incoming-offers" className="rounded-xl border border-z-border bg-z-s1 px-5 pb-3 pt-4">
        <ZLabel className="mb-2">Incoming offers</ZLabel>
        {loading ? (
          <SkeletonRows />
        ) : d?.recent?.length ? (
          <MatchRows rows={d.recent} onOpen={(r) => openMatch(r.id)} compact={compact_table} testIdPrefix="incoming-offers" />
        ) : (
          <div className="flex flex-col items-start gap-3 py-6" data-testid="incoming-offers-empty">
            <p className="font-sans text-[14px] text-z-t3">
              No offers yet. Brands see you as soon as your profile fits one of their briefs.
            </p>
            <Button type="button" onClick={() => router.push('/setup/?edit=1')} data-testid="artist-edit-profile-button" className={cn(zb.outlineRect, 'h-9 text-[14px]')}>
              Edit artist profile
            </Button>
          </div>
        )}
      </section>
    </div>
  );
}
