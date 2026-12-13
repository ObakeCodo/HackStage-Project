'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Blend, CalendarDays, ChartNoAxesColumnIncreasing, LayoutDashboard, ListChecks, Megaphone, PanelLeftClose, PanelLeftOpen, TrendingUp, User } from 'lucide-react';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/utils';
import { AccountBadge } from './account-badge';
import { Wordmark, ZephyrMark } from './brand';

// Creator items are grouped by purpose; the group heading is shown when the sidebar is expanded.
const GROUP_LABELS = { work: 'Work', insights: 'Insights' };

const NAV = [
  { key: 'dashboard', href: '/dashboard/', label: 'Dashboard', icon: LayoutDashboard, roles: ['brand', 'artist'] },
  { key: 'matches', href: '/matches/', label: 'Matches', artistLabel: 'Opportunities', icon: Blend, roles: ['brand', 'artist'], group: 'work' },
  { key: 'campaigns', href: '/campaigns/', label: 'Campaigns', icon: Megaphone, roles: ['brand', 'artist'], group: 'work' },
  { key: 'deliverables', href: '/deliverables/', label: 'Deliverables', icon: ListChecks, roles: ['artist'], group: 'work' },
  { key: 'calendar', href: '/calendar/', label: 'Calendar', icon: CalendarDays, roles: ['artist'], group: 'work' },
  { key: 'analytics', href: '/analytics/', label: 'Analytics', icon: ChartNoAxesColumnIncreasing, roles: ['brand', 'artist'], group: 'insights' },
  { key: 'growth', href: '/growth/', label: 'Growth', icon: TrendingUp, roles: ['artist'], group: 'insights' },
  { key: 'account', href: '/account/', label: 'Account', icon: User, roles: ['brand'] },
];

export const Sidebar = ({ collapsed, onToggle }) => {
  const { profile } = useAuth();
  const pathname = usePathname() || '';
  const items = NAV.filter((i) => i.roles.includes(profile?.role || 'brand'));
  const labelOf = (item) => (profile?.role === 'artist' && item.artistLabel ? item.artistLabel : item.label);
  // Headings are for creators only; brand navigation stays flat.
  const groupOf = (item) => (profile?.role === 'artist' ? item.group : undefined);

  return (
    <aside
      data-testid="sidebar"
      data-collapsed={collapsed ? 'true' : 'false'}
      className={cn(
        'fixed left-0 top-0 z-40 flex h-dvh flex-col border-r border-z-border bg-z-sidebar transition-[width] duration-200 ease-out',
        collapsed ? 'w-[66px]' : 'w-[246px]',
      )}
    >
      <div className={cn('flex h-[76px] items-center px-6', collapsed && 'justify-center px-0')}>
        <Link href="/dashboard/" data-testid="sidebar-wordmark-link" className="flex items-center gap-3 rounded-[6px] z-focus" aria-label="Zephyr home">
          <ZephyrMark className="size-[22px] shrink-0 text-[#8b958f]" />
          {!collapsed && <Wordmark />}
        </Link>
      </div>

      <nav aria-label="Main" className="mt-5 flex flex-col gap-1.5 px-3.5">
        {items.map((item, idx) => {
          const active = pathname.startsWith(item.href.replace(/\/$/, ''));
          const group = groupOf(item);
          const heading = group && groupOf(items[idx - 1] || {}) !== group ? GROUP_LABELS[group] : null;
          const link = (
            <Link
              key={item.key}
              href={item.href}
              data-testid={`sidebar-nav-${item.key}-link`}
              aria-current={active ? 'page' : undefined}
              className={cn(
                'group flex h-10 items-center gap-3 rounded-[6px] px-3 font-display text-[15px] transition-colors duration-150 z-focus',
                active ? 'bg-z-soft text-white' : 'text-z-t2 hover:bg-white/[0.04] hover:text-z-text',
                collapsed && 'justify-center px-0',
              )}
            >
              <item.icon
                className={cn('size-[18px] shrink-0', active ? 'text-white' : 'text-z-t3 group-hover:text-z-t2')}
                strokeWidth={1.6}
                aria-hidden="true"
              />
              {!collapsed && <span>{labelOf(item)}</span>}
              {collapsed && <span className="sr-only">{labelOf(item)}</span>}
            </Link>
          );
          const row = collapsed ? (
            <Tooltip key={item.key}>
              <TooltipTrigger asChild>{link}</TooltipTrigger>
              <TooltipContent side="right" className="rounded-[6px] border border-z-border-strong bg-z-s3 font-display text-[13px] text-z-text">
                {labelOf(item)}
              </TooltipContent>
            </Tooltip>
          ) : (
            link
          );
          return (
            <div key={item.key} className="flex flex-col gap-1.5">
              {heading && !collapsed && (
                <p data-testid={`sidebar-group-${group}`} className="mt-3 px-3 font-sans text-[11px] uppercase tracking-[0.08em] text-z-t4">{heading}</p>
              )}
              {heading && collapsed && <span className="mx-3 mt-2 border-t border-z-divider" aria-hidden="true" />}
              {row}
            </div>
          );
        })}
      </nav>

      <div className="mt-auto px-3.5 pb-4">
        <button
          type="button"
          onClick={onToggle}
          data-testid="sidebar-collapse-button"
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className={cn(
            'mb-3 flex h-9 w-full items-center gap-3 rounded-[6px] px-3 font-display text-[13px] text-z-t4 transition-colors duration-150 hover:bg-white/[0.04] hover:text-z-t2 z-focus',
            collapsed && 'justify-center px-0',
          )}
        >
          {collapsed ? <PanelLeftOpen className="size-[18px]" strokeWidth={1.6} /> : <PanelLeftClose className="size-[18px]" strokeWidth={1.6} />}
          {!collapsed && <span>Collapse</span>}
        </button>
        <div className="border-t border-z-divider pt-4">
          <AccountBadge collapsed={collapsed} />
        </div>
      </div>
    </aside>
  );
};
