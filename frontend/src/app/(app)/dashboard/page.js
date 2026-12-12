'use client';

import { useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'next/navigation';
import { Plus } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { get, post, errMsg } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { fmtInt, settingsOf } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useDrawers } from '@/components/zephyr/drawers';
import { EmptyState } from '@/components/zephyr/empty-state';
import { MatchRows } from '@/components/zephyr/match-rows';
import { InlineError, SkeletonRows, StatTile, ZLabel, zb } from '@/components/zephyr/primitives';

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
          <StatTile testId="stat-artists" label="Artists" value={fmtInt(s.artists)} size="lg" loading={loading} className="h-[127px]" />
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
