'use client';

import { Suspense } from 'react';
import { MatchesBoard } from '@/components/zephyr/matches-board';

export default function MatchesPage() {
  return (
    <Suspense fallback={null}>
      <MatchesBoard />
    </Suspense>
  );
}
