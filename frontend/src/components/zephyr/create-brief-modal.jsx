'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { post, errMsg } from '@/lib/api';
import { getConfig } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { currencyPrefix, digitsOnly, fmtInt, settingsOf } from '@/lib/format';
import { cn } from '@/lib/utils';
import { zb } from './primitives';

const EMPTY = { goal: '', budget: '', genre: '', audience: '' };

export const CreateBriefModal = ({ open, onOpenChange }) => {
  const { profile } = useAuth();
  const { currency } = settingsOf(profile);
  const router = useRouter();
  const qc = useQueryClient();
  const cfg = useQuery({ queryKey: ['config'], queryFn: getConfig, staleTime: Infinity });
  const genres = cfg.data?.genres || [];

  const [f, setF] = useState(EMPTY);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (open) {
      setF(EMPTY);
      setErrors({});
    }
  }, [open]);

  const create = useMutation({
    mutationFn: (body) => post('/briefs', body),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      qc.invalidateQueries({ queryKey: ['campaigns'] });
      qc.invalidateQueries({ queryKey: ['matches'] });
      qc.invalidateQueries({ queryKey: ['analytics'] });
      onOpenChange(false);
      toast.success('Brief created', { description: `Computing Fit Scores for ${res.match_count} creators…` });
      router.push(`/matches/?brief=${res.brief.id}`);
    },
    onError: (e) => setErrors({ form: errMsg(e, "Couldn't create the brief") }),
  });

  const submit = (e) => {
    e.preventDefault();
    const errs = {};
    if (f.goal.trim().length < 3) errs.goal = 'Describe the campaign goal (at least 3 characters)';
    const budget = Number(f.budget);
    if (!f.budget || budget <= 0) errs.budget = 'Enter a budget above zero';
    if (!f.genre) errs.genre = 'Pick a target category';
    if (f.audience === '') errs.audience = 'Enter the minimum audience size';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    create.mutate({ goal: f.goal.trim(), budget, target_genre: f.genre, target_audience_size: Number(f.audience) });
  };

  const field = 'z-field h-[42px] bg-z-s2';
  const label = 'font-sans text-[15px] font-normal text-z-t3';

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-[var(--z-overlay)] duration-200 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0" />
        <DialogPrimitive.Content
          data-testid="create-brief-modal"
          className="fixed left-1/2 top-1/2 z-50 w-[calc(100vw-32px)] max-w-[490px] -translate-x-1/2 -translate-y-1/2 rounded-xl border border-z-border-strong bg-z-s3 p-7 text-z-text outline-none [animation-duration:240ms] ease-out data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-[0.97] data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-[0.97]"
        >
          <div className="flex items-start justify-between">
            <DialogPrimitive.Title className="font-sans text-[32px] font-normal leading-tight tracking-[-0.01em] text-z-text">
              Create brief
            </DialogPrimitive.Title>
            <DialogPrimitive.Close asChild>
              <button
                type="button"
                aria-label="Close"
                data-testid="create-brief-close-button"
                className="mt-1 grid size-8 place-items-center rounded-[6px] text-z-t3 transition-colors duration-150 hover:bg-white/[0.06] hover:text-z-text z-focus"
              >
                <X className="size-5" />
              </button>
            </DialogPrimitive.Close>
          </div>
          <DialogPrimitive.Description className="sr-only">
            Describe the campaign and Zephyr will score matching creators.
          </DialogPrimitive.Description>

          <form onSubmit={submit} noValidate className="mt-5 space-y-[18px]" data-testid="create-brief-form">
            <div className="space-y-2">
              <Label htmlFor="brief-goal" className={label}>
                Campaign goal
              </Label>
              <Input
                id="brief-goal"
                value={f.goal}
                maxLength={120}
                autoFocus
                placeholder="Promote new single"
                onChange={(e) => setF({ ...f, goal: e.target.value })}
                aria-invalid={!!errors.goal}
                data-testid="create-brief-goal-input"
                className={field}
              />
              {errors.goal && <p className="font-sans text-[12px] text-z-err">{errors.goal}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="brief-budget" className={label}>
                Budget
              </Label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-sans text-[15px] text-z-text">
                  {currencyPrefix(currency)}
                </span>
                <Input
                  id="brief-budget"
                  inputMode="numeric"
                  placeholder="5,000"
                  value={f.budget ? fmtInt(f.budget) : ''}
                  onChange={(e) => setF({ ...f, budget: digitsOnly(e.target.value).slice(0, 10) })}
                  aria-invalid={!!errors.budget}
                  data-testid="create-brief-budget-input"
                  className={cn(field, currency === 'RON' ? 'pl-14' : 'pl-8')}
                />
              </div>
              {errors.budget && <p className="font-sans text-[12px] text-z-err">{errors.budget}</p>}
            </div>
            <div className="space-y-2">
              <Label className={label}>Target category</Label>
              <Select value={f.genre} onValueChange={(v) => setF({ ...f, genre: v })}>
                <SelectTrigger aria-invalid={!!errors.genre} data-testid="create-brief-genre-select" className={cn(field, 'data-[placeholder]:text-z-t4')}>
                  <SelectValue placeholder="Pick a category" />
                </SelectTrigger>
                <SelectContent className="border-z-border-strong bg-z-s3 text-z-text">
                  {genres.map((g) => (
                    <SelectItem key={g} value={g} data-testid={`create-brief-genre-option-${g.toLowerCase()}`}>
                      {g}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {errors.genre && <p className="font-sans text-[12px] text-z-err">{errors.genre}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="brief-audience" className={label}>
                Audience size
              </Label>
              <div className="relative">
                <Input
                  id="brief-audience"
                  inputMode="numeric"
                  placeholder="100,000+"
                  value={f.audience !== '' ? fmtInt(f.audience) : ''}
                  onChange={(e) => setF({ ...f, audience: digitsOnly(e.target.value).slice(0, 10) })}
                  aria-invalid={!!errors.audience}
                  data-testid="create-brief-audience-input"
                  className={field}
                />
              </div>
              {errors.audience && <p className="font-sans text-[12px] text-z-err">{errors.audience}</p>}
            </div>

            {errors.form && (
              <p role="alert" data-testid="create-brief-error" className="font-sans text-[13px] text-z-err">
                {errors.form}
              </p>
            )}

            <div className="flex items-center justify-between pt-2">
              <DialogPrimitive.Close asChild>
                <button type="button" data-testid="create-brief-cancel-link" className={cn(zb.quiet, 'text-[15px]')}>
                  Cancel
                </button>
              </DialogPrimitive.Close>
              <Button type="submit" disabled={create.isPending} data-testid="create-brief-submit-button" className={cn(zb.soft, 'px-5')}>
                {create.isPending ? 'Creating…' : 'Create brief'}
              </Button>
            </div>
          </form>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
};
