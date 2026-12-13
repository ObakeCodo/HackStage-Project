'use client';

import { useQuery } from '@tanstack/react-query';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { get, errMsg } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { STAGES, fmtMoney, settingsOf } from '@/lib/format';
import { cn } from '@/lib/utils';
import { useDrawers } from './drawers';
import { EmptyState } from './empty-state';
import { AvatarStack, InlineError, ThinProgress, zb } from './primitives';

const ACCENT = {
  prospecting: 'bg-[#6a9c76]',
  in_progress: 'bg-[#6a9c76]',
  live: 'bg-z-live',
  completed: 'bg-[#777b7e]',
};

/** The real Campaigns kanban — same component on its own page (`/campaigns/`) and embedded
 *  inside Analytics, so there is exactly one implementation to keep in sync. */
export function CampaignsBoard() {
  const { profile } = useAuth();
  const isBrand = profile?.role === 'brand';
  const { currency, compact_table } = settingsOf(profile);
  const { openCampaign, openCreateBrief } = useDrawers();
  const q = useQuery({
    queryKey: ['campaigns'],
    queryFn: () => get('/campaigns'),
    refetchInterval: (query) => (query.state.data?.some?.((c) => c.computing) ? 3000 : false),
  });
  const camps = q.data || [];

  return (
    <div data-testid="campaigns-page">
      <div className="mb-7 flex items-center justify-between gap-4">
        <h1 className="font-display text-[26px] font-normal text-z-text">Campaigns</h1>
        {isBrand && (
          <Button type="button" onClick={openCreateBrief} data-testid="campaigns-new-campaign-button" className={cn(zb.primary, 'h-10 gap-2 px-3.5 text-[15px] font-medium')}>
            New campaign <Plus className="size-[18px]" />
          </Button>
        )}
      </div>

      {q.isError ? (
        <InlineError message={errMsg(q.error, "Couldn't load campaigns")} onRetry={() => q.refetch()} testId="campaigns-error" />
      ) : !q.isLoading && camps.length === 0 ? (
        isBrand ? (
          <EmptyState
            testId="campaigns-empty-state"
            title="No campaigns yet"
            body="Each brief you create starts a campaign on this board."
            cta="Create your first brief"
            ctaTestId="campaigns-create-brief-button"
            onCta={openCreateBrief}
          />
        ) : (
          <EmptyState
            testId="campaigns-empty-state"
            title="No campaigns yet"
            body="Campaigns appear here once a brand sends you an offer."
          />
        )
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4" data-testid="campaigns-board">
          {STAGES.map((stage) => {
            const items = camps.filter((c) => c.stage === stage.key);
            const live = stage.key === 'live';
            return (
              <section key={stage.key} data-testid={`campaigns-column-${stage.key}`} className="min-w-0">
                <header className="flex h-11 items-center justify-between rounded-t-[10px] border border-b-0 border-z-border px-2.5">
                  <h2 className={cn('font-display text-[16px] font-normal', live ? 'text-z-live' : 'text-z-t3')}>{stage.label}</h2>
                  <span
                    data-testid={`campaigns-column-${stage.key}-count`}
                    className={cn(
                      'grid h-5 min-w-5 place-items-center rounded-[4px] px-1 font-sans text-[12px] font-medium',
                      live ? 'bg-[#2c4636] text-z-live' : 'bg-white/[0.09] text-z-t3',
                    )}
                  >
                    {q.isLoading ? '–' : items.length}
                  </span>
                </header>
                <div className="flex flex-col gap-3">
                  {q.isLoading
                    ? Array.from({ length: stage.key === 'prospecting' ? 2 : 1 }).map((_, i) => (
                        <Skeleton key={i} className="h-[112px] rounded-[10px] bg-white/[0.03]" />
                      ))
                    : items.map((c, i) => (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => openCampaign(c.id)}
                          data-testid={`campaign-card-${stage.key}-${i}`}
                          className={cn(
                            'relative w-full rounded-[10px] border border-z-border bg-z-s2 py-3.5 pl-6 pr-3.5 text-left transition-[border-color,transform] duration-150 ease-out hover:-translate-y-px hover:border-z-border-strong z-focus',
                            compact_table ? 'min-h-[92px]' : 'min-h-[112px]',
                          )}
                        >
                          <span className={cn('absolute bottom-3 left-2.5 top-3 w-1 rounded-full', ACCENT[c.stage])} aria-hidden="true" />
                          <p className="truncate font-sans text-[16px] text-z-text" data-testid={`campaign-card-${stage.key}-${i}-name`}>
                            {c.name}
                          </p>
                          <p className="mt-0.5 font-sans text-[15px] tabular-nums text-z-t3" data-testid={`campaign-card-${stage.key}-${i}-budget`}>
                            {fmtMoney(c.budget, currency)}
                          </p>
                          {!isBrand && c.brand_name && <p className="mt-0.5 truncate font-sans text-[12.5px] text-z-t4">{c.brand_name}</p>}
                          <div className="mt-2 flex items-center justify-end gap-2">
                            {c.computing && <ThinProgress className="mr-auto w-16" testId={`campaign-card-${stage.key}-${i}-progress`} />}
                            <AvatarStack people={c.avatars} size={22} ringClass="ring-z-s2" testId={`campaign-card-${stage.key}-${i}-avatars`} />
                          </div>
                        </button>
                      ))}
                  {!q.isLoading && items.length === 0 && (
                    <div className="rounded-b-[10px] border border-t-0 border-dashed border-z-divider px-3 py-5 text-center font-sans text-[13px] text-z-t4">
                      Nothing here yet
                    </div>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
