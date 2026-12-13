'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Skeleton } from '@/components/ui/skeleton';
import { Sidebar } from '@/components/zephyr/sidebar';
import { DrawerHost } from '@/components/zephyr/drawers';
import { InlineError } from '@/components/zephyr/primitives';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/utils';

const KEY = 'zephyr-sidebar-pinned';

export default function AppLayout({ children }) {
  const { loading, session, profile, bootError, loadProfile } = useAuth();
  const router = useRouter();
  // Pinned = the rail is locked open (persisted). Hovered = the rail is previewing open. Either one
  // means the rail is visibly open, so content shifts right for both — `open` below is what `main`'s
  // padding follows, while `pinned` alone is what's saved to localStorage.
  const [pinned, setPinned] = useState(true);
  const [hovered, setHovered] = useState(false);
  const open = pinned || hovered;

  useEffect(() => {
    const saved = window.localStorage.getItem(KEY);
    if (saved !== null) setPinned(saved === '1');
    else if (window.innerWidth < 1024) setPinned(false);
  }, []);

  useEffect(() => {
    if (loading) return;
    if (!session) router.replace('/');  // signed out (or logged out): back to the landing page
    else if (profile?.needs_setup) router.replace('/setup/');
  }, [loading, session, profile, router]);

  const onPin = () => {
    setPinned(true);
    window.localStorage.setItem(KEY, '1');
  };
  const onUnpin = () => {
    setPinned(false);
    window.localStorage.setItem(KEY, '0');
  };

  const ready = !!(session && profile && !profile.needs_setup);

  return (
    <DrawerHost>
      <div className="min-h-dvh bg-z-canvas">
        {ready && <Sidebar pinned={pinned} onPin={onPin} onUnpin={onUnpin} onHoverChange={setHovered} />}
        <main
          data-testid="app-main"
          className={cn('min-h-dvh transition-[padding] duration-200 ease-out', ready ? (open ? 'pl-[246px]' : 'pl-[66px]') : 'pl-0')}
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
