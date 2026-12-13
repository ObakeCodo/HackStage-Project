'use client';

import { useEffect, useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { get, post, errMsg, isAiUnavailable } from '@/lib/api';
import { cn } from '@/lib/utils';
import { DrawerClose, SideDrawer } from './side-drawer';
import { InlineError, zb } from './primitives';

const SECTIONS = [
  { key: 'hook', label: 'Hook' },
  { key: 'scene_1', label: 'Scene 1' },
  { key: 'scene_2', label: 'Scene 2' },
  { key: 'call_to_action', label: 'Call to action' },
];

const Chip = ({ children }) => (
  <span className="inline-flex h-6 items-center rounded-[5px] bg-[#22322a] px-1.5 font-display text-[13px] font-medium text-z-green-chip">
    {children}
  </span>
);

export const UgcPanel = ({ matchId, open, onOpenChange, readOnly, autoGenerate }) => {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['script', matchId], queryFn: () => get(`/matches/${matchId}/script`), enabled: !!matchId && open });

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['campaigns'] });
    qc.invalidateQueries({ queryKey: ['match', matchId] });
  };

  const gen = useMutation({
    mutationFn: () => post(`/matches/${matchId}/script`),
    onSuccess: (data) => {
      qc.setQueryData(['script', matchId], data);
      refresh();
    },
  });
  const approve = useMutation({
    mutationFn: () => post(`/matches/${matchId}/script/approve`),
    onSuccess: (data) => {
      qc.setQueryData(['script', matchId], data);
      refresh();
      toast.success('Script approved');
    },
    onError: (e) => toast.error(errMsg(e, "Couldn't approve the script")),
  });

  // Auto-generate the first draft when opened from "Create script".
  const fired = useRef(null);
  useEffect(() => {
    if (!open) {
      fired.current = null;
      return;
    }
    if (autoGenerate && !readOnly && q.isSuccess && !q.data?.script && fired.current !== matchId && !gen.isPending) {
      fired.current = matchId;
      gen.mutate();
    }
  }, [open, autoGenerate, readOnly, q.isSuccess, q.data, matchId, gen]);

  const script = q.data?.script;
  const approved = !!q.data?.approved;
  const generating = gen.isPending;
  const genError = gen.isError ? gen.error : null;

  return (
    <SideDrawer open={open} onOpenChange={onOpenChange} title="Generated script" testId="ugc-script-panel" width={340}>
      <header className="flex items-center justify-between px-6 pb-2 pt-6">
        <h2 className="font-sans text-[22px] font-normal text-z-text">Generated script</h2>
        <DrawerClose asChild>
          <button
            type="button"
            aria-label="Close script panel"
            data-testid="ugc-panel-close-button"
            className="grid size-8 place-items-center rounded-[6px] text-z-t3 transition-colors duration-150 hover:bg-white/[0.06] hover:text-z-text z-focus"
          >
            <X className="size-[18px]" />
          </button>
        </DrawerClose>
      </header>

      <div className="flex-1 overflow-y-auto px-6 pb-6 pt-3" data-testid="ugc-panel-body">
        {genError && (
          <InlineError
            className="mb-5"
            message={
              isAiUnavailable(genError)
                ? "Every AI model is unavailable right now, so we couldn't write the script."
                : errMsg(genError, "Couldn't generate the script")
            }
            onRetry={() => gen.mutate()}
            retrying={generating}
            testId="ugc-panel-error"
          />
        )}
        {q.isError ? (
          <InlineError message={errMsg(q.error, "Couldn't load the script")} onRetry={() => q.refetch()} testId="ugc-panel-load-error" />
        ) : q.isLoading || generating ? (
          <div className="space-y-7" data-testid="ugc-panel-loading">
            {SECTIONS.map((s) => (
              <div key={s.key} className="space-y-2.5">
                <span className="animate-z-pulse">
                  <Chip>{s.label}</Chip>
                </span>
                <Skeleton className="h-4 w-full bg-white/[0.05]" />
                <Skeleton className="h-4 w-3/4 bg-white/[0.05]" />
              </div>
            ))}
            {generating && <p className="font-sans text-[13px] text-z-t4">Writing a four-part script for this creator…</p>}
          </div>
        ) : script ? (
          <div className="space-y-7">
            {SECTIONS.map((s) => (
              <section key={s.key} data-testid={`ugc-section-${s.key}`}>
                <Chip>{s.label}</Chip>
                <p className="mt-2 font-sans text-[16px] leading-[1.45] text-z-text">{script[s.key]}</p>
              </section>
            ))}
            {approved && (
              <p className="flex items-center gap-1.5 font-sans text-[13px] text-z-green-chip" data-testid="ugc-panel-approved-note">
                <Check className="size-4" aria-hidden="true" /> Approved script
              </p>
            )}
          </div>
        ) : (
          <div className="pt-6" data-testid="ugc-panel-empty">
            <p className="font-sans text-[15px] text-z-t2">No script yet.</p>
            <p className="mt-1 font-sans text-[13px] text-z-t4">
              {readOnly ? 'The brand will share a script once it is ready.' : 'Generate a hook, two scenes and a call to action tailored to this creator.'}
            </p>
          </div>
        )}
      </div>

      {!readOnly && (
        <footer className="flex items-center justify-between gap-3 border-t border-z-border px-6 py-5">
          {script ? (
            <>
              <Button
                type="button"
                onClick={() => gen.mutate()}
                disabled={generating || approve.isPending}
                data-testid="ugc-regenerate-button"
                className={cn(zb.ghost, 'px-4')}
              >
                {generating ? 'Writing…' : 'Regenerate'}
              </Button>
              <Button
                type="button"
                onClick={() => approve.mutate()}
                disabled={approved || generating || approve.isPending}
                data-testid="ugc-approve-script-button"
                className={cn(zb.primary, 'h-11 px-4')}
              >
                {approved ? 'Approved' : approve.isPending ? 'Approving…' : 'Approve script'}
              </Button>
            </>
          ) : (
            <Button
              type="button"
              onClick={() => gen.mutate()}
              disabled={generating || q.isLoading}
              data-testid="ugc-generate-button"
              className={cn(zb.primary, 'ml-auto h-11 px-4')}
            >
              {generating ? 'Writing…' : 'Generate script'}
            </Button>
          )}
        </footer>
      )}
    </SideDrawer>
  );
};
