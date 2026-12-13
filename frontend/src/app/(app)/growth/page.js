'use client';

import { useAuth } from '@/lib/auth';
import { SkeletonRows } from '@/components/zephyr/primitives';
import { GrowthChart, useCreatorInsights } from '@/components/zephyr/creator-insights';

export default function GrowthPage() {
  const { profile, loading: authLoading } = useAuth();
  const ins = useCreatorInsights();
  if (authLoading) return null;
  if (profile?.role !== 'artist') {
    return <p className="font-sans text-[14px] text-z-t3" data-testid="creator-only-page">This page is for creator accounts.</p>;
  }
  return (
    <div data-testid="growth-page">
      <h1 className="mb-7 font-display text-[26px] font-normal text-z-text">Growth</h1>
      {ins.isLoading ? <SkeletonRows rows={4} /> : <GrowthChart growth={ins.data?.growth} />}
    </div>
  );
}
