'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { homeFor, useAuth } from '@/lib/auth';

export default function Home() {
  const { loading, session, profile } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (loading) return;
    router.replace(session && profile ? homeFor(profile) : '/login/');
  }, [loading, session, profile, router]);
  return <main data-testid="home-redirect" className="min-h-dvh bg-z-canvas" />;
}
