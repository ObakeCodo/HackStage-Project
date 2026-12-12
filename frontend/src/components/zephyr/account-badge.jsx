'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { LogOut, UserRound } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Separator } from '@/components/ui/separator';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/utils';
import { RolePill, ZAvatar } from './primitives';

/** Bottom-of-sidebar account badge. Click pins the popover; hover previews it and it closes
 *  220ms after the pointer leaves unless pinned. Escape / outside click / choosing an item close it. */
export const AccountBadge = ({ collapsed }) => {
  const { profile, signOut } = useAuth();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pinned, setPinned] = useState(false);
  const timer = useRef(null);

  useEffect(() => () => clearTimeout(timer.current), []);

  const enter = () => {
    clearTimeout(timer.current);
    setOpen(true);
  };
  const leave = () => {
    if (pinned) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpen(false), 220);
  };
  const close = () => {
    clearTimeout(timer.current);
    setOpen(false);
    setPinned(false);
  };

  const logout = async () => {
    close();
    await signOut();
    router.replace('/login/');
  };

  const name = profile?.name || 'Account';

  return (
    <Popover open={open} onOpenChange={(v) => (v ? setOpen(true) : close())}>
      <PopoverTrigger asChild>
        <button
          type="button"
          data-testid="sidebar-account-badge"
          aria-label="Account menu"
          onMouseEnter={enter}
          onMouseLeave={leave}
          onClick={(e) => {
            e.preventDefault();
            clearTimeout(timer.current);
            if (pinned) close();
            else {
              setPinned(true);
              setOpen(true);
            }
          }}
          className={cn(
            'flex h-11 w-full items-center gap-2.5 rounded-[8px] px-1.5 text-left transition-colors duration-150 hover:bg-white/[0.04] z-focus',
            collapsed && 'justify-center px-0',
            open && 'bg-white/[0.04]',
          )}
        >
          <ZAvatar src={profile?.avatar_url} name={name} size={30} />
          {!collapsed && (
            <>
              <span className="min-w-0 flex-1 truncate font-sans text-[15px] text-z-text" data-testid="sidebar-account-name">
                {name}
              </span>
              <RolePill role={profile?.role} testId="sidebar-account-role-pill" />
            </>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent
        side="right"
        align="end"
        sideOffset={14}
        onMouseEnter={enter}
        onMouseLeave={leave}
        data-testid="sidebar-account-popover"
        className="w-[218px] rounded-[10px] border-z-border-strong bg-z-s3 p-1.5 text-z-text shadow-none duration-200 ease-out"
      >
        <div className="px-2.5 pb-2 pt-1.5">
          <p className="truncate font-sans text-[14px] text-z-text">{name}</p>
          <p className="truncate font-sans text-[12px] text-z-t4">{profile?.email}</p>
        </div>
        <Separator className="bg-z-divider" />
        <Link
          href="/account/"
          onClick={close}
          data-testid="sidebar-account-popover-account"
          className="mt-1 flex h-9 items-center gap-2.5 rounded-[6px] px-2.5 font-display text-[14px] text-z-t2 transition-colors duration-150 hover:bg-white/[0.05] hover:text-z-text z-focus"
        >
          <UserRound className="size-4" strokeWidth={1.6} /> Account
        </Link>
        <Separator className="my-1 bg-z-divider" />
        <button
          type="button"
          onClick={logout}
          data-testid="sidebar-account-popover-logout"
          className="flex h-9 w-full items-center gap-2.5 rounded-[6px] px-2.5 font-display text-[14px] text-z-danger transition-colors duration-150 hover:bg-[rgba(220,38,38,0.08)] z-focus"
        >
          <LogOut className="size-4" strokeWidth={1.6} /> Log out
        </button>
      </PopoverContent>
    </Popover>
  );
};
