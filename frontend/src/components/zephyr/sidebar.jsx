'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Blend, CalendarDays, ChartNoAxesColumnIncreasing, LayoutDashboard, ListChecks, PanelLeftClose, TrendingUp } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/utils';
import { AccountBadge } from './account-badge';
import { Wordmark, ZephyrMark } from './brand';

// Creator items are grouped by purpose; the group heading is shown only when the rail is open.
const GROUP_LABELS = { work: 'Work', insights: 'Insights' };

// For brands, Matches, Campaigns and Account are deliberately not top-level rows: Matches/Campaigns live
// embedded in Analytics, and Account is reached only through the bottom account badge. Creators keep
// Opportunities (their view of /matches/) as a top-level row, since it has no other entry point.
const NAV = [
  { key: 'dashboard', href: '/dashboard/', label: 'Dashboard', icon: LayoutDashboard, roles: ['brand', 'artist'] },
  { key: 'opportunities', href: '/matches/', label: 'Opportunities', icon: Blend, roles: ['artist'], group: 'work' },
  { key: 'deliverables', href: '/deliverables/', label: 'Deliverables', icon: ListChecks, roles: ['artist'], group: 'work' },
  { key: 'calendar', href: '/calendar/', label: 'Calendar', icon: CalendarDays, roles: ['artist'], group: 'work' },
  { key: 'analytics', href: '/analytics/', label: 'Analytics', icon: ChartNoAxesColumnIncreasing, roles: ['brand', 'artist'], group: 'insights' },
  { key: 'growth', href: '/growth/', label: 'Growth', icon: TrendingUp, roles: ['artist'], group: 'insights' },
];

/** Left rail. Hovering anywhere on it previews the open (246px) state, and the page content shifts
 *  right for that preview too (via the parent's onHoverChange) — so the rail never overlaps the
 *  page, hovered or pinned. Clicking anywhere inside pins it open (persists via onPin/onUnpin); the
 *  only control that un-pins is the top-right collapse arrow, which stops its click from bubbling so
 *  the aside's own "click anywhere pins" handler never re-pins it in the same gesture. */
export const Sidebar = ({ pinned, onPin, onUnpin, onHoverChange }) => {
  const { profile } = useAuth();
  const pathname = usePathname() || '';
  const [hovered, setHoveredState] = useState(false);
  const open = pinned || hovered;
  const items = NAV.filter((i) => i.roles.includes(profile?.role || 'brand'));
  // Headings are for creators only; brand navigation stays flat.
  const groupOf = (item) => (profile?.role === 'artist' ? item.group : undefined);

  const setHovered = (value) => {
    setHoveredState(value);
    onHoverChange?.(value);
  };

  const handleCollapse = (e) => {
    e.stopPropagation();
    e.currentTarget.blur();
    setHovered(false);
    onUnpin();
  };

  return (
    <aside
      data-testid="sidebar"
      data-collapsed={open ? 'false' : 'true'}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onClick={() => { if (!pinned) onPin(); }}
      className={cn(
        'fixed left-0 top-0 z-40 flex h-dvh flex-col border-r border-z-border bg-z-sidebar transition-[width] duration-200 ease-out',
        open ? 'w-[246px]' : 'w-[66px]',
      )}
    >
      <div className={cn('flex h-[76px] items-center', open ? 'justify-between px-5' : 'justify-center px-0')}>
        {open ? (
          <>
            {/* Open state shows the app name only — no mark — per the current brand treatment. */}
            <Link href="/dashboard/" data-testid="sidebar-wordmark-link" className="rounded-[6px] z-focus" aria-label="Zephyr home">
              <Wordmark />
            </Link>
            <button
              type="button"
              onClick={handleCollapse}
              data-testid="sidebar-collapse-button"
              aria-label="Collapse sidebar"
              className="flex size-7 shrink-0 items-center justify-center rounded-[6px] text-z-t4 transition-colors duration-150 hover:bg-white/[0.06] hover:text-z-t2 z-focus"
            >
              <PanelLeftClose className="size-[16px]" strokeWidth={1.6} aria-hidden="true" />
            </button>
          </>
        ) : (
          <Link href="/dashboard/" data-testid="sidebar-wordmark-link" className="flex items-center justify-center rounded-[6px] z-focus" aria-label="Zephyr home">
            <ZephyrMark className="size-[22px] shrink-0 text-[#8b958f]" />
          </Link>
        )}
      </div>

      <nav aria-label="Main" className="mt-5 flex flex-col gap-1.5 px-3.5">
        {items.map((item, idx) => {
          const active = pathname.startsWith(item.href.replace(/\/$/, ''));
          const group = groupOf(item);
          const heading = group && groupOf(items[idx - 1] || {}) !== group ? GROUP_LABELS[group] : null;
          return (
            <div key={item.key} className="flex flex-col gap-1.5">
              {heading && open && (
                <p data-testid={`sidebar-group-${group}`} className="mt-3 px-3 font-sans text-[11px] uppercase tracking-[0.08em] text-z-t4">
                  {heading}
                </p>
              )}
              {heading && !open && <span className="mx-3 mt-2 border-t border-z-divider" aria-hidden="true" />}
              <Link
                href={item.href}
                data-testid={`sidebar-nav-${item.key}-link`}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'group flex h-10 items-center gap-3 rounded-[6px] px-3 font-display text-[15px] transition-colors duration-150 z-focus',
                  active ? 'bg-z-soft text-white' : 'text-z-t2 hover:bg-white/[0.04]',
                  !open && 'justify-center px-0',
                )}
              >
                <item.icon
                  className={cn(
                    'size-[18px] shrink-0 transition-[color,filter] duration-150',
                    active
                      ? 'text-white'
                      : 'text-z-t3 group-hover:text-z-green group-hover:[filter:drop-shadow(0_0_6px_rgba(76,194,116,0.55))]',
                  )}
                  strokeWidth={1.6}
                  aria-hidden="true"
                />
                {open && (
                  <span
                    className={cn(
                      'transition-[color,text-shadow] duration-150',
                      !active && 'group-hover:text-z-green group-hover:[text-shadow:0_0_12px_rgba(76,194,116,0.5)]',
                    )}
                  >
                    {item.label}
                  </span>
                )}
                {!open && <span className="sr-only">{item.label}</span>}
              </Link>
            </div>
          );
        })}
      </nav>

      <div className="mt-auto px-3.5 pb-4">
        <div className="border-t border-z-divider pt-4">
          <AccountBadge collapsed={!open} />
        </div>
      </div>
    </aside>
  );
};
