'use client';

import { useAuth } from '@/lib/auth';
import { SkeletonRows } from '@/components/zephyr/primitives';
import { DeliverablesList, useCreatorInsights } from '@/components/zephyr/creator-insights';

export default function DeliverablesPage() {
  const { profile, loading: authLoading } = useAuth();
  const ins = useCreatorInsights();
  if (authLoading) return null;
  if (profile?.role !== 'artist') {
    return <p className="font-sans text-[14px] text-z-t3" data-testid="creator-only-page">This page is for creator accounts.</p>;
  }
  return (
    <div data-testid="deliverables-page">
      <h1 className="mb-7 font-display text-[26px] font-normal text-z-text">Deliverables</h1>
      {ins.isLoading ? <SkeletonRows rows={4} /> : <DeliverablesList items={ins.data?.deliverables || []} />}
    </div>
  );
}
