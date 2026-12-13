'use client';

import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { get, patch, errMsg } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { STAGES, currencyPrefix, digitsOnly, fmtCompact, fmtInt, fmtMoney, settingsOf, stageLabel } from '@/lib/format';
import { cn } from '@/lib/utils';
import { DrawerClose, SideDrawer, StatRow } from './side-drawer';
import { AvatarStack, FitBadge, InlineError, StatusPill, ThinProgress, zb } from './primitives';

export const CampaignDrawer = ({ campaignId, open, onOpenChange, onOpenScript }) => {
  const { profile } = useAuth();
  const isBrand = profile?.role === 'brand';
  const { currency } = settingsOf(profile);
  const qc = useQueryClient();
  const router = useRouter();

  const q = useQuery({ queryKey: ['campaigns'], queryFn: () => get('/campaigns'), enabled: open });
  const c = useMemo(() => (q.data || []).find((x) => x.id === campaignId), [q.data, campaignId]);

  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ name: '', budget: '', stage: 'prospecting' });
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (!open) setEditing(false);
  }, [open]);

  const startEdit = () => {
    setForm({ name: c.name, budget: String(Math.round(c.budget || 0)), stage: c.stage });
    setErrors({});
    setEditing(true);
  };

  const save = useMutation({
    mutationFn: (body) => patch(`/campaigns/${campaignId}`, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['campaigns'] });
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      qc.invalidateQueries({ queryKey: ['analytics'] });
      setEditing(false);
      toast.success('Campaign updated');
    },
    onError: (e) => toast.error(errMsg(e, "Couldn't save the campaign")),
  });

  const submit = (e) => {
    e.preventDefault();
    const errs = {};
    if (!form.name.trim()) errs.name = 'Give the campaign a name';
    const budget = Number(digitsOnly(form.budget));
    if (!form.budget || Number.isNaN(budget)) errs.budget = 'Enter a budget';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    save.mutate({ name: form.name.trim(), budget, stage: form.stage });
  };

  const artistLine = c
    ? c.accepted_artist?.name ||
      (isBrand ? (c.artist_count ? `${c.artist_count} matched · ${c.offers || 0} offers` : 'No matches yet') : c.brand_name)
    : '';

  return (
    <SideDrawer open={open} onOpenChange={onOpenChange} title={c?.name || 'Campaign'} testId="campaign-detail-drawer">
      <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col" noValidate>
        <div className="flex-1 overflow-y-auto px-6 pt-7">
          {!c ? (
            q.isError ? (
              <InlineError message={errMsg(q.error, "Couldn't load this campaign")} onRetry={() => q.refetch()} testId="campaign-drawer-error" />
            ) : (
              <div className="space-y-4" aria-hidden="true">
                <Skeleton className="h-8 w-40 bg-white/[0.06]" />
                <Skeleton className="h-36 w-full bg-white/[0.04]" />
              </div>
            )
          ) : (
            <>
              <div className="flex items-center gap-3.5 pb-6">
                <div className="min-w-0 flex-1">
                  {editing ? (
                    <div className="space-y-1.5">
                      <Label htmlFor="campaign-name" className="font-sans text-[13px] font-normal text-z-t3">
                        Name
                      </Label>
                      <Input
                        id="campaign-name"
                        value={form.name}
                        onChange={(e) => setForm({ ...form, name: e.target.value })}
                        aria-invalid={!!errors.name}
                        data-testid="campaign-drawer-name-input"
                        className="z-field"
                        maxLength={120}
                      />
                      {errors.name && <p className="font-sans text-[12px] text-z-err">{errors.name}</p>}
                    </div>
                  ) : (
                    <>
                      <h2 data-testid="campaign-drawer-name" className="font-display text-[24px] font-medium leading-tight text-z-text">
                        {c.name}
                      </h2>
                      <div className="mt-2">
                        <AvatarStack people={c.avatars} size={26} ringClass="ring-z-s3" testId="campaign-drawer-avatars" />
                      </div>
                    </>
                  )}
                </div>
                {!editing && (
                  <FitBadge
                    score={c.fit_score}
                    state={c.fit_score == null ? (c.computing ? 'computing' : 'error') : 'ready'}
                    size="xl"
                    testId="campaign-drawer-fit-score"
                  />
                )}
              </div>
              {c.computing && !editing && <ThinProgress className="mb-4" testId="campaign-drawer-progress" />}

              <div className="border-t border-z-divider">
                {editing ? (
                  <div className="space-y-4 pt-4">
                    <div className="space-y-1.5">
                      <Label htmlFor="campaign-budget" className="font-sans text-[13px] font-normal text-z-t3">
                        Budget
                      </Label>
                      <div className="relative">
                        <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-sans text-[15px] text-z-t3">
                          {currencyPrefix(currency)}
                        </span>
                        <Input
                          id="campaign-budget"
                          inputMode="numeric"
                          value={form.budget ? fmtInt(digitsOnly(form.budget)) : ''}
                          onChange={(e) => setForm({ ...form, budget: digitsOnly(e.target.value) })}
                          aria-invalid={!!errors.budget}
                          data-testid="campaign-drawer-budget-input"
                          className={cn('z-field', currency === 'RON' ? 'pl-14' : 'pl-8')}
                        />
                      </div>
                      {errors.budget && <p className="font-sans text-[12px] text-z-err">{errors.budget}</p>}
                    </div>
                    <div className="space-y-1.5">
                      <Label className="font-sans text-[13px] font-normal text-z-t3">Stage</Label>
                      <Select value={form.stage} onValueChange={(v) => setForm({ ...form, stage: v })}>
                        <SelectTrigger data-testid="campaign-drawer-stage-select" className="z-field">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="border-z-border-strong bg-z-s3 text-z-text">
                          {STAGES.map((s) => (
                            <SelectItem key={s.key} value={s.key} data-testid={`campaign-drawer-stage-option-${s.key}`}>
                              {s.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                ) : (
                  <>
                    <StatRow
                      label="Stage"
                      value={<StatusPill status={c.stage === 'live' ? 'matched' : 'reviewing'} label={stageLabel(c.stage)} testId="campaign-drawer-stage" />}
                      testId="campaign-drawer-stat-stage"
                    />
                    <StatRow label="Budget" value={fmtMoney(c.budget, currency)} testId="campaign-drawer-stat-budget" />
                    <StatRow label={isBrand ? 'Creator' : 'Brand'} value={artistLine} testId="campaign-drawer-stat-artist" />
                  </>
                )}
              </div>

              {!editing && (
                <>
                  <p data-testid="campaign-drawer-bio" className="pt-5 font-sans text-[15px] leading-6 text-z-t2">
                    {c.goal || c.name} — {c.target_genre || 'Any category'} audience, {fmtCompact(c.target_audience_size)}+ reach.
                  </p>
                  <section className="mt-6 rounded-[10px] border border-z-border bg-z-s2 p-4" data-testid="campaign-drawer-script-section">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="z-label text-[12px]">UGC script</h3>
                      {c.script_status && (
                        <StatusPill status={c.script_status} label={c.script_status} testId="campaign-drawer-script-status" />
                      )}
                    </div>
                    {isBrand ? (
                      c.accepted_artist ? (
                        <Button
                          type="button"
                          onClick={() => onOpenScript(c.accepted_artist.match_id, { autoGenerate: !c.script_status })}
                          data-testid="campaign-drawer-open-script-button"
                          className={cn(zb.outlineRect, 'mt-3 h-9 w-full text-[14px]')}
                        >
                          {c.script_status ? 'Open script' : `Generate script for ${c.accepted_artist.name}`}
                        </Button>
                      ) : (
                        <p className="mt-2 font-sans text-[13px] leading-5 text-z-t3">
                          Scripts unlock once a creator accepts your offer.{' '}
                          <button
                            type="button"
                            className={cn(zb.quiet, 'text-[13px]')}
                            data-testid="campaign-drawer-view-matches-link"
                            onClick={() => {
                              onOpenChange(false);
                              router.push(`/matches/?brief=${c.brief_id}`);
                            }}
                          >
                            View matches
                          </button>
                        </p>
                      )
                    ) : c.script_status === 'approved' && c.my_match_id ? (
                      <Button
                        type="button"
                        onClick={() => onOpenScript(c.my_match_id, { readOnly: true })}
                        data-testid="campaign-drawer-view-script-button"
                        className={cn(zb.outlineRect, 'mt-3 h-9 w-full text-[14px]')}
                      >
                        View approved script
                      </Button>
                    ) : (
                      <p className="mt-2 font-sans text-[13px] text-z-t3">The brand hasn&apos;t approved a script yet.</p>
                    )}
                  </section>
                </>
              )}
            </>
          )}
        </div>

        <footer className="flex items-center gap-3 border-t border-z-border px-6 py-5">
          {editing ? (
            <>
              <Button key="cancel-edit" type="button" onClick={() => setEditing(false)} data-testid="campaign-drawer-cancel-edit-button" className={cn(zb.outline, 'flex-1')}>
                Cancel
              </Button>
              <Button key="save-edit" type="submit" disabled={save.isPending} data-testid="campaign-drawer-save-button" className={cn(zb.soft, 'flex-1')}>
                {save.isPending ? 'Saving…' : 'Save changes'}
              </Button>
            </>
          ) : (
            <>
              <DrawerClose asChild>
                <Button type="button" data-testid="campaign-drawer-close-button" className={cn(zb.outline, 'flex-1')}>
                  Close
                </Button>
              </DrawerClose>
              {isBrand && c && (
                <Button key="start-edit" type="button" onClick={startEdit} data-testid="campaign-drawer-edit-button" className={cn(zb.soft, 'flex-1')}>
                  Edit campaign
                </Button>
              )}
            </>
          )}
        </footer>
      </form>
    </SideDrawer>
  );
};
