'use client';

import { Suspense, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { get, errMsg } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { fmtInt, fmtMoney, settingsOf } from '@/lib/format';
import { useDrawers } from '@/components/zephyr/drawers';
import { DashCard, FitBadge, InlineError, ZAvatar } from '@/components/zephyr/primitives';
import { CampaignsBoard } from '@/components/zephyr/campaigns-board';
import { MatchesBoard } from '@/components/zephyr/matches-board';

export default function AnalyticsPage() {
  const { profile } = useAuth();
  const router = useRouter();
  const isBrand = profile?.role === 'brand';
  const { currency } = settingsOf(profile);
  const { openPerformance, openCampaignsMetrics, openBestMatches, openOutreach, openRecentActivity } = useDrawers();

  useEffect(() => {
    if (profile && !isBrand) router.replace('/dashboard/');
  }, [profile, isBrand, router]);

  const q = useQuery({ queryKey: ['analytics'], queryFn: () => get('/analytics'), enabled: isBrand });
  if (!isBrand) return null;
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
