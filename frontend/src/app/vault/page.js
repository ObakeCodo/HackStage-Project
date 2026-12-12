'use client';

import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useMutation, useQuery } from '@tanstack/react-query';
import { CircleCheck } from 'lucide-react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { get, post, errMsg } from '@/lib/api';
import { cn } from '@/lib/utils';
import { FitBadge, InlineError, zb } from '@/components/zephyr/primitives';

function VaultInner() {
  const params = useSearchParams();
  const token = params.get('t') || '';
  const [confirmDecline, setConfirmDecline] = useState(false);

  const q = useQuery({
    queryKey: ['vault', token],
    queryFn: () => get(`/vault/${encodeURIComponent(token)}`),
    enabled: token.length >= 20,
    retry: (n, e) => e?.response?.status !== 404 && n < 1,
  });
  const respond = useMutation({
    mutationFn: (action) => post(`/vault/${encodeURIComponent(token)}/respond`, { action }),
    onSuccess: () => q.refetch(),
  });

  const invalid = token.length < 20 || q.error?.response?.status === 404;
  const v = q.data;

  return (
    <main className="relative grid min-h-dvh place-items-center overflow-hidden bg-z-canvas px-4 py-10">
      <div className="relative w-full max-w-[380px]">
        <section data-testid="vault-card" className="relative rounded-[14px] border border-z-border bg-[#141517] px-8 pb-9 pt-7 text-center [box-shadow:var(--z-vault-glow)]">
          <p className="font-display text-[22px] font-semibold text-z-text">Zephyr</p>

          {invalid ? (
            <div className="py-8" data-testid="vault-invalid">
              <h1 className="font-sans text-[22px] font-normal text-z-text">This link isn&apos;t valid</h1>
              <p className="mt-2 font-sans text-[14px] leading-6 text-z-t3">
                The partnership link is invalid or has expired. Ask the brand to resend your offer email.
              </p>
            </div>
          ) : q.isError ? (
            <div className="py-8">
              <InlineError message={errMsg(q.error, "Couldn't open your vault")} onRetry={() => q.refetch()} testId="vault-error" />
            </div>
          ) : q.isLoading || !v ? (
            <div className="flex flex-col items-center gap-3 py-6" aria-hidden="true">
              <Skeleton className="h-7 w-52 bg-white/[0.06]" />
              <Skeleton className="h-5 w-40 bg-white/[0.05]" />
              <Skeleton className="mt-3 size-[112px] rounded-full bg-white/[0.06]" />
              <Skeleton className="mt-3 h-7 w-24 bg-white/[0.05]" />
            </div>
          ) : (
            <>
              <h1 data-testid="vault-headline" className="mt-6 font-sans text-[26px] font-normal leading-tight tracking-[-0.01em] text-z-text">
                {v.status === 'accepted' ? 'Partnership accepted' : v.status === 'declined' ? 'Partnership declined' : 'You’ve been matched'}
              </h1>
              <p data-testid="vault-brand-name" className="mt-0.5 font-sans text-[20px] text-z-t2">
                with {v.brand_name}
              </p>
              <p data-testid="vault-campaign-name" className="mt-1 font-sans text-[14px] text-z-t3">
                {v.campaign_name}
              </p>
              <div className="mt-6 flex justify-center">
                <FitBadge score={v.fit_score} size="vault" caption="Fit score" testId="vault-fit-score" />
              </div>
              <span data-testid="vault-partnership-code" className="mt-6 inline-block rounded-[6px] bg-[#1f2125] px-2 py-1 font-mono text-[13px] tracking-[0.04em] text-z-t3">
                {v.code}
              </span>

              {respond.isError && (
                <InlineError className="mt-5 text-left" message={errMsg(respond.error, "Couldn't save your answer")} onRetry={() => respond.mutate(respond.variables)} testId="vault-respond-error" />
              )}

              {v.status === 'pending' ? (
                <div className="mt-7 flex items-center justify-center gap-4">
                  <Button
                    type="button"
                    onClick={() => respond.mutate('accept')}
                    disabled={respond.isPending}
                    data-testid="accept-partnership-button"
                    className={cn(zb.primary, 'h-[34px] rounded-[6px] bg-z-green-strong px-3.5 font-sans text-[14px] font-medium text-white hover:bg-z-green-strong-hover')}
                  >
                    {respond.isPending && respond.variables === 'accept' ? 'Accepting…' : 'Accept partnership'}
                  </Button>
                  <button
                    type="button"
                    onClick={() => setConfirmDecline(true)}
                    disabled={respond.isPending}
                    data-testid="vault-decline-link"
                    className={cn(zb.quiet, 'disabled:opacity-50')}
                  >
                    Decline
                  </button>
                </div>
              ) : (
                <p
                  data-testid="vault-status-note"
                  className={cn('mt-7 flex items-center justify-center gap-1.5 font-sans text-[14px]', v.status === 'accepted' ? 'text-z-green-chip' : 'text-z-t3')}
                >
                  {v.status === 'accepted' && <CircleCheck className="size-4" aria-hidden="true" />}
                  {v.status === 'accepted' ? 'The brand has been notified and will be in touch.' : 'You declined this offer. Nothing else is needed.'}
                </p>
              )}
            </>
          )}
        </section>
      </div>

      <AlertDialog open={confirmDecline} onOpenChange={setConfirmDecline}>
        <AlertDialogContent data-testid="vault-decline-dialog" className="max-w-[380px] rounded-xl border-z-border-strong bg-z-s3 text-z-text">
          <AlertDialogHeader>
            <AlertDialogTitle className="font-display text-[18px] font-medium">Decline this partnership?</AlertDialogTitle>
            <AlertDialogDescription className="font-sans text-[14px] text-z-t3">
              The brand will be told you passed. This can&apos;t be undone from this link.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="vault-decline-cancel-button" className={cn(zb.outline, 'h-10 rounded-[8px]')}>
              Keep offer
            </AlertDialogCancel>
            <AlertDialogAction
              data-testid="vault-decline-confirm-button"
              onClick={() => respond.mutate('decline')}
              className="h-10 rounded-[8px] border border-z-err-border bg-z-err-bg font-display text-[14px] font-semibold text-z-err shadow-none hover:bg-[rgba(220,38,38,0.18)]"
            >
              Decline
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  );
}

export default function VaultPage() {
  return (
    <Suspense fallback={null}>
      <VaultInner />
    </Suspense>
  );
}
