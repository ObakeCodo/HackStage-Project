'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Skeleton } from '@/components/ui/skeleton';
import { Sidebar } from '@/components/zephyr/sidebar';
import { DrawerHost } from '@/components/zephyr/drawers';
import { InlineError } from '@/components/zephyr/primitives';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/utils';

const KEY = 'zephyr-sidebar-collapsed';

export default function AppLayout({ children }) {
  const { loading, session, profile, bootError, loadProfile } = useAuth();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    const saved = window.localStorage.getItem(KEY);
    if (saved !== null) setCollapsed(saved === '1');
    else if (window.innerWidth < 1024) setCollapsed(true);
  }, []);

  useEffect(() => {
    if (loading) return;
    if (!session) router.replace('/login/');
    else if (profile?.needs_setup) router.replace('/setup/');
  }, [loading, session, profile, router]);

  const toggle = () =>
    setCollapsed((c) => {
      window.localStorage.setItem(KEY, c ? '0' : '1');
      return !c;
    });

  const ready = !!(session && profile && !profile.needs_setup);

  return (
    <DrawerHost>
      <div className="min-h-dvh bg-z-canvas">
        {ready && <Sidebar collapsed={collapsed} onToggle={toggle} />}
        <main
          data-testid="app-main"
          className={cn('min-h-dvh transition-[padding] duration-200 ease-out', ready ? (collapsed ? 'pl-[66px]' : 'pl-[246px]') : 'pl-0')}
        >
          <div className="w-full max-w-[1480px] px-5 py-8 md:px-8 lg:pb-12 lg:pt-[58px]">
            {ready ? (
              children
            ) : session && !profile && bootError ? (
              <InlineError message={bootError} onRetry={() => loadProfile().catch(() => {})} testId="app-boot-error" />
            ) : (
              <div className="space-y-4" aria-hidden="true">
                <Skeleton className="h-32 w-full bg-white/[0.03]" />
                <Skeleton className="h-72 w-full bg-white/[0.03]" />
              </div>
            )}
          </div>
        </main>
      </div>
    </DrawerHost>
  );
}
