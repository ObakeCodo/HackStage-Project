'use client';

import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Copy, Mail } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { get, post, errMsg } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { fmtCompact, fmtMoney, settingsOf, timeAgo } from '@/lib/format';
import { cn } from '@/lib/utils';
import { DrawerClose, SideDrawer, StatRow } from './side-drawer';
import { FitBadge, GenreTag, InlineError, StatusPill, ThinProgress, ZAvatar, ZLabel, zb } from './primitives';
import { statusLabel } from './match-rows';

const invalidateAll = (qc, id) => {
  qc.invalidateQueries({ queryKey: ['match', id] });
  qc.invalidateQueries({ queryKey: ['matches'] });
  qc.invalidateQueries({ queryKey: ['dashboard'] });
  qc.invalidateQueries({ queryKey: ['campaigns'] });
  qc.invalidateQueries({ queryKey: ['analytics'] });
};

export const MatchDrawer = ({ matchId, open, onOpenChange, onOpenScript }) => {
  const { profile } = useAuth();
  const qc = useQueryClient();
  const isBrand = profile?.role === 'brand';
  const { currency } = settingsOf(profile);

  const q = useQuery({
    queryKey: ['match', matchId],
    queryFn: () => get(`/matches/${matchId}`),
    enabled: !!matchId && open,
    refetchInterval: (query) => (query.state.data?.match?.score_state === 'computing' ? 2000 : false),
  });
  const d = q.data;
  const m = d?.match;
  const pc = d?.partnership;

  const offer = useMutation({
    mutationFn: () => post(`/matches/${matchId}/offer`),
    onSuccess: (res) => {
      invalidateAll(qc, matchId);
      if (res?.partnership?.email_error) toast.error('Offer created, but the email failed to send');
      else toast.success(`Offer sent — partnership code ${res?.partnership?.code}`);
    },
    onError: (e) => toast.error(errMsg(e, "Couldn't send the offer")),
  });
  const resend = useMutation({
    mutationFn: () => post(`/matches/${matchId}/offer/resend`),
    onSuccess: (res) => {
      invalidateAll(qc, matchId);
      if (res?.partnership?.email_error) toast.error('The email still failed to send');
      else toast.success('Partnership email re-sent');
    },
    onError: (e) => toast.error(errMsg(e, "Couldn't resend the email")),
  });
  const rescore = useMutation({
    mutationFn: () => post(`/matches/${matchId}/rescore`),
    onSuccess: () => invalidateAll(qc, matchId),
    onError: (e) => toast.error(errMsg(e, "Couldn't retry the score")),
  });

  const [copied, setCopied] = useState(false);
  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(pc.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    } catch {
      /* clipboard blocked */
    }
  };

  const person = isBrand ? d?.artist : d?.brand;
  const title = person?.name || 'Match details';

  return (
    <SideDrawer open={open} onOpenChange={onOpenChange} title={title} testId="match-detail-drawer">
      <div className="flex-1 overflow-y-auto px-6 pt-7">
        {q.isLoading || !d ? (
          q.isError ? (
            <InlineError message={errMsg(q.error, "Couldn't load this match")} onRetry={() => q.refetch()} testId="match-drawer-error" />
          ) : (
            <div className="space-y-5" aria-hidden="true">
              <div className="flex items-center gap-4">
                <Skeleton className="size-16 rounded-full bg-white/[0.06]" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-6 w-32 bg-white/[0.06]" />
                  <Skeleton className="h-5 w-16 rounded-full bg-white/[0.05]" />
                </div>
                <Skeleton className="size-14 rounded-full bg-white/[0.06]" />
              </div>
              <Skeleton className="h-36 w-full bg-white/[0.04]" />
            </div>
          )
        ) : (
          <>
            <div className="flex items-center gap-3.5 pb-6">
              <ZAvatar
                src={person?.avatar_url}
                name={person?.name}
                size={64}
                dot={isBrand ? !!d.artist?.available : undefined}
                ringClass="ring-z-s3"
                testId="match-drawer-avatar"
              />
              <div className="min-w-0 flex-1">
                <h2 data-testid="match-drawer-name" className="truncate font-display text-[24px] font-medium leading-tight text-z-text">
                  {person?.name}
                </h2>
                <GenreTag className="mt-1" testId="match-drawer-genre-tag">
                  {isBrand ? d.artist?.genre || '—' : d.brief?.target_genre}
                </GenreTag>
              </div>
              <FitBadge score={m.fit_score} state={m.score_state} size="xl" testId="match-drawer-fit-score" />
            </div>

            {m.score_state === 'error' && (
              <InlineError
                className="mb-4"
                message="We couldn't compute this Fit Score — every AI model is unavailable right now."
                onRetry={isBrand ? () => rescore.mutate() : undefined}
                retrying={rescore.isPending}
                testId="match-drawer-score-error"
              />
            )}
            {m.score_state === 'computing' && <ThinProgress className="mb-4" testId="match-drawer-score-progress" />}

            <div className="border-t border-z-divider">
              {isBrand ? (
                <>
                  <StatRow label="Category" value={d.artist?.genre || '—'} testId="match-drawer-stat-genre" />
                  <StatRow label="Audience size" value={fmtCompact(d.artist?.audience_size)} testId="match-drawer-stat-audience" />
                  <StatRow label="Past campaigns" value={d.artist?.past_campaigns_count ?? 0} testId="match-drawer-stat-past-campaigns" />
                </>
              ) : (
                <>
                  <StatRow label="Campaign" value={d.brief?.goal} testId="match-drawer-stat-campaign" />
                  <StatRow label="Budget" value={fmtMoney(d.brief?.budget, currency)} testId="match-drawer-stat-budget" />
                  <StatRow label="Target audience" value={`${fmtCompact(d.brief?.target_audience_size)}+`} testId="match-drawer-stat-audience" />
                </>
              )}
            </div>

            <p data-testid="match-drawer-bio" className="pt-5 font-sans text-[15px] leading-6 text-z-t2">
              {isBrand ? d.artist?.bio || 'No bio yet.' : m.reason || 'Fit Score reasoning will appear here.'}
            </p>

            {isBrand && m.score_state === 'ready' && m.reason && (
              <p className="mt-3 font-sans text-[13px] text-z-t4" data-testid="match-drawer-reason">
                Why this fit: {m.reason}
              </p>
            )}
            <p className="mt-1 font-sans text-[13px] text-z-t4" data-testid="match-drawer-brief">
              Brief: {d.brief?.goal}
            </p>

            {m.score_state === 'ready' && m.criteria_scores && <ScoreBreakdown scores={m.criteria_scores} />}

            {pc && (
              <section className="mt-6 rounded-[10px] border border-z-border bg-z-s2 p-4" data-testid="match-drawer-partnership">
                <div className="flex items-center justify-between gap-2">
                  <ZLabel as="h3" className="text-[12px]">
                    Partnership
                  </ZLabel>
                  <StatusPill
                    status={pc.status === 'pending' ? 'reviewing' : pc.status === 'accepted' ? 'matched' : 'declined'}
                    label={pc.status === 'pending' ? 'Awaiting reply' : pc.status}
                    testId="match-drawer-partnership-status"
                  />
                </div>
                <div className="mt-3 flex items-center gap-2">
                  <span data-testid="match-drawer-partnership-code" className="rounded-[6px] bg-z-s4 px-2 py-1 font-mono text-[13px] tracking-[0.04em] text-z-t2">
                    {pc.code}
                  </span>
                  <button
                    type="button"
                    onClick={copyCode}
                    data-testid="match-drawer-copy-code-button"
                    aria-label="Copy partnership code"
                    className="grid size-7 place-items-center rounded-[6px] text-z-t3 transition-colors duration-150 hover:bg-white/[0.06] hover:text-z-text z-focus"
                  >
                    {copied ? <Check className="size-3.5" /> : <Copy className="size-3.5" />}
                  </button>
                </div>
                {isBrand && (
                  <>
                    {pc.email_error ? (
                      <InlineError
                        className="mt-3"
                        message={`The partnership email didn't send: ${pc.email_error}`}
                        onRetry={pc.status === 'pending' ? () => resend.mutate() : undefined}
                        retrying={resend.isPending}
                        testId="match-drawer-email-error"
                      />
                    ) : (
                      <p className="mt-3 flex items-center gap-1.5 font-sans text-[13px] text-z-t3" data-testid="match-drawer-email-status">
                        <Mail className="size-3.5" aria-hidden="true" />
                        Email sent to {pc.email_to || 'the creator'} · {timeAgo(pc.email_sent_at)}
                      </p>
                    )}
                    {pc.sandboxed && (
                      <p className="mt-1.5 font-sans text-[12px] leading-5 text-z-t4" data-testid="match-drawer-sandbox-note">
                        Test sending: emails go to the workspace owner&apos;s inbox until a sending domain is verified.
                      </p>
                    )}
                    {pc.status === 'pending' && !pc.email_error && (
                      <button
                        type="button"
                        onClick={() => resend.mutate()}
                        disabled={resend.isPending}
                        data-testid="match-drawer-resend-email-button"
                        className={cn(zb.quiet, 'mt-2 text-[13px] disabled:opacity-50')}
                      >
                        {resend.isPending ? 'Resending…' : 'Resend email'}
                      </button>
                    )}
                  </>
                )}
              </section>
            )}
          </>
        )}
      </div>

      <footer className="flex items-center gap-3 border-t border-z-border px-6 py-5">
        <DrawerClose asChild>
          <Button type="button" data-testid="match-drawer-close-button" className={cn(zb.outline, 'flex-1')}>
            Close
          </Button>
        </DrawerClose>
        {isBrand && d && <BrandAction d={d} offer={offer} onOpenScript={onOpenScript} matchId={matchId} />}
        {!isBrand && d && m?.script_approved && (
          <Button
            type="button"
            onClick={() => onOpenScript(matchId, { readOnly: true })}
            data-testid="match-drawer-view-script-button"
            className={cn(zb.soft, 'flex-1')}
          >
            View script
          </Button>
        )}
        {!isBrand && d && pc?.status === 'pending' && <ArtistOfferActions matchId={matchId} />}
        {!isBrand && d && !m?.script_approved && pc?.status !== 'pending' && (
          <span className="flex-1 text-center font-sans text-[13px] text-z-t4" data-testid="match-drawer-artist-status">
            {statusLabel(m?.status)}
          </span>
        )}
      </footer>
    </SideDrawer>
  );
};

const ArtistOfferActions = ({ matchId }) => {
  const qc = useQueryClient();
  const respond = useMutation({
    mutationFn: (action) => post(`/matches/${matchId}/respond`, { action }),
    onSuccess: (res, action) => {
      invalidateAll(qc, matchId);
      toast.success(action === 'accept' ? 'Offer accepted' : 'Offer declined');
    },
    onError: (e) => toast.error(errMsg(e, "Couldn't save your answer")),
  });
  return (
    <>
      <Button
        type="button"
        onClick={() => respond.mutate('decline')}
        disabled={respond.isPending}
        data-testid="match-drawer-decline-offer-button"
        className={cn(zb.outline, 'flex-1')}
      >
        Decline
      </Button>
      <Button
        type="button"
        onClick={() => respond.mutate('accept')}
        disabled={respond.isPending}
        data-testid="match-drawer-accept-offer-button"
        className={cn(zb.primary, 'flex-1')}
      >
        {respond.isPending ? 'Saving…' : 'Accept'}
      </Button>
    </>
  );
};

const BrandAction = ({ d, offer, onOpenScript, matchId }) => {
  const m = d.match;
  const pc = d.partnership;
  if (!pc) {
    const disabled = m.score_state !== 'ready' || offer.isPending;
    return (
      <Button
        type="button"
        onClick={() => offer.mutate()}
        disabled={disabled}
        data-testid="drawer-send-offer-button"
        className={cn(zb.soft, 'flex-1')}
      >
        {offer.isPending ? 'Sending…' : m.score_state === 'computing' ? 'Scoring…' : 'Send offer'}
      </Button>
    );
  }
  if (pc.status === 'accepted') {
    return (
      <Button
        type="button"
        onClick={() => onOpenScript(matchId, { autoGenerate: !d.has_script })}
        data-testid="match-drawer-ugc-script-button"
        className={cn(zb.soft, 'flex-1')}
      >
        {d.has_script ? 'UGC script' : 'Create script'}
      </Button>
    );
  }
  return (
    <Button type="button" disabled data-testid="drawer-offer-sent-button" className={cn(zb.soft, 'flex-1')}>
      {pc.status === 'declined' ? 'Declined' : 'Offer sent'}
    </Button>
  );
};

/** The 7 sub-scores behind a Fit Score (weights match backend/constants.py FIT_WEIGHTS). */
const CRITERIA_LABELS = [
  ['niche', 'Niche & content', 30],
  ['audience', 'Audience match', 25],
  ['engagement', 'Engagement', 15],
  ['budget', 'Budget fit', 10],
  ['platform', 'Platform & deliverables', 10],
  ['track_record', 'Track record', 5],
  ['safety', 'Brand safety', 5],
];

const barColor = (v) => (v >= 70 ? 'bg-z-green' : v >= 40 ? 'bg-[#c9a24a]' : 'bg-[#c26b5a]');

function ScoreBreakdown({ scores }) {
  const capped = (scores.safety?.score ?? 100) < 30;
  return (
    <section className="mt-5 rounded-[10px] border border-z-border p-4" data-testid="match-drawer-score-breakdown">
      <ZLabel as="h3" className="text-[12px]">Score breakdown</ZLabel>
      <ul className="mt-3 space-y-3">
        {CRITERIA_LABELS.map(([key, label, weight]) => {
          const item = scores[key];
          if (!item) return null;
          return (
            <li key={key} data-testid={`match-drawer-criterion-${key}`}>
              <div className="flex items-baseline justify-between gap-3 font-sans text-[13px]">
                <span className="text-z-t2">
                  {label} <span className="text-z-t4">· {weight}%</span>
                </span>
                <span className="tabular-nums text-z-text">{item.score}</span>
              </div>
              <div className="mt-1 h-1.5 rounded-full bg-white/[0.06]">
                <div className={`h-1.5 rounded-full ${barColor(item.score)}`} style={{ width: `${item.score}%` }} />
              </div>
              {item.reason && <p className="mt-1 font-sans text-[12px] text-z-t4">{item.reason}</p>}
            </li>
          );
        })}
      </ul>
      {capped && (
        <p className="mt-3 font-sans text-[12px] text-z-err" data-testid="match-drawer-safety-cap">
          Brand safety is under 30, so the Fit Score is capped at 40.
        </p>
      )}
    </section>
  );
}
