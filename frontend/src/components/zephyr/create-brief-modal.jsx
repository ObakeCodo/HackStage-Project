'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { Plus, Trash2, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { post, errMsg } from '@/lib/api';
import { getConfig } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { currencyPrefix, digitsOnly, fmtInt, settingsOf } from '@/lib/format';
import { cn } from '@/lib/utils';
import { zb } from './primitives';
import { ChipGroup, Field, GENDER_LABELS, MoreOptions, PLATFORM_LABELS, TIER_LABELS, optionsOf } from './form-bits';

const STEPS = ['Campaign', 'Audience', 'Creators & content'];

const empty = (industry = '') => ({
  // step 1
  goal: '', description: '', objective: '', genre: '', related: [], start: '', end: '', industry,
  // step 2
  countries: ['Romania'], cities: '', ages: [], gender: 'any', languages: [],
  // step 3
  platforms: [], deliverables: [{ format: 'Short video', count: '1' }], creators: '1', tiers: [], budget: '',
  perCreator: '', minEng: '', paidAds: false, exclusivity: '', rules: [], mustHaves: '',
});

/** Why creators were filtered out before scoring (keys from the backend's hard_filter). */
const FILTER_LABELS = {
  unavailable: 'unavailable',
  excludes_industry: 'exclude your industry',
  size_tier: 'outside the size tiers',
  platform: 'not on your platforms',
  engagement: 'below the engagement minimum',
  over_budget: 'over budget',
};

function validate(step, f) {
  const e = {};
  if (step === 0) {
    if (f.goal.trim().length < 3) e.goal = 'Name the campaign (at least 3 characters)';
    if (f.description.trim().length < 20) e.description = 'Describe the product and campaign (at least 20 characters)';
    if (!f.objective) e.objective = 'Pick an objective';
    if (!f.genre) e.genre = 'Pick the main category';
    if (f.start && f.end && f.end < f.start) e.end = 'The end date must be on or after the start date';
  }
  if (step === 1) {
    if (!f.countries.length) e.countries = 'Pick at least one country';
    if (!f.ages.length) e.ages = 'Pick at least one age range';
  }
  if (step === 2) {
    if (!f.platforms.length) e.platforms = 'Pick at least one platform';
    if (!f.deliverables.length || f.deliverables.some((d) => !d.format || !(Number(d.count) >= 1)))
      e.deliverables = 'Each deliverable needs a format and a count of at least 1';
    if (!f.tiers.length) e.tiers = 'Pick at least one creator size';
    const n = Number(f.creators);
    if (!(n >= 1 && n <= 50)) e.creators = 'Between 1 and 50 creators';
    const budget = Number(f.budget);
    if (!(budget > 0)) e.budget = 'Enter a budget above zero';
    if (f.perCreator && Number(f.perCreator) > budget) e.perCreator = "Can't be more than the total budget";
    if (f.minEng !== '') {
      const m = Number(String(f.minEng).replace(',', '.'));
      if (Number.isNaN(m) || m < 0 || m > 100) e.minEng = 'A percentage between 0 and 100';
    }
  }
  return e;
}

function payload(f) {
  const criteria = {
    description: f.description.trim(),
    objective: f.objective,
    related_categories: f.related,
    start_date: f.start || null,
    end_date: f.end || null,
    countries: f.countries,
    cities: f.cities.trim(),
    age_ranges: f.ages,
    gender: f.gender,
    languages: f.languages,
    platforms: f.platforms,
    deliverables: f.deliverables.map((d) => ({ format: d.format, count: Number(d.count) })),
    creators_wanted: Number(f.creators),
    size_tiers: f.tiers,
    budget_per_creator: f.perCreator ? Number(f.perCreator) : null,
    min_engagement: f.minEng !== '' ? Number(String(f.minEng).replace(',', '.')) : null,
    paid_ads: f.paidAds,
    exclusivity: f.exclusivity.trim(),
    content_rules: f.rules,
    must_haves: f.mustHaves.trim(),
  };
  return {
    goal: f.goal.trim(),
    budget: Number(f.budget),
    target_genre: f.genre,
    ...(f.industry ? { industry: f.industry } : {}),
    criteria,
  };
}

function filteredSummary(res) {
  const out = res.filtered_out || {};
  const total = Object.values(out).reduce((a, b) => a + b, 0);
  if (!total) return '';
  const parts = Object.entries(out).map(([k, n]) => `${n} ${FILTER_LABELS[k] || k}`);
  return ` · ${total} filtered out (${parts.join(', ')})`;
}

export const CreateBriefModal = ({ open, onOpenChange }) => {
  const { profile } = useAuth();
  const { currency } = settingsOf(profile);
  const router = useRouter();
  const qc = useQueryClient();
  const cfg = useQuery({ queryKey: ['config'], queryFn: getConfig, staleTime: Infinity });
  const genres = cfg.data?.genres || [];
  const opt = optionsOf(cfg.data);

  const [step, setStep] = useState(0);
  const [f, setF] = useState(() => empty(profile?.industry || ''));
  const [errors, setErrors] = useState({});
  const set = (patch) => setF((prev) => ({ ...prev, ...patch }));

  useEffect(() => {
    if (open) {
      setStep(0);
      setF(empty(profile?.industry || ''));
      setErrors({});
    }
  }, [open, profile?.industry]);

  const create = useMutation({
    mutationFn: (body) => post('/briefs', body),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['dashboard'] });
      qc.invalidateQueries({ queryKey: ['campaigns'] });
      qc.invalidateQueries({ queryKey: ['matches'] });
      qc.invalidateQueries({ queryKey: ['analytics'] });
      onOpenChange(false);
      toast.success('Brief created', {
        description: res.match_count
          ? `Computing Fit Scores for ${res.match_count} creators${filteredSummary(res)}`
          : `No creators fit these requirements yet${filteredSummary(res)}`,
      });
      router.push(`/matches/?brief=${res.brief.id}`);
    },
    onError: (e) => setErrors({ form: errMsg(e, "Couldn't create the brief") }),
  });

  const next = (e) => {
    e?.preventDefault();
    const errs = validate(step, f);
    setErrors(errs);
    if (Object.keys(errs).length) return;
    if (step < STEPS.length - 1) setStep(step + 1);
    else create.mutate(payload(f));
  };

  const field = 'z-field h-[42px] bg-z-s2';
  const area = 'z-field min-h-[96px] w-full resize-y bg-z-s2 px-3 py-2.5 font-sans text-[15px]';
  const money = (key, testId, placeholder) => (
    <div className="relative">
      <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-sans text-[15px] text-z-text">
        {currencyPrefix(currency)}
      </span>
      <Input
        inputMode="numeric"
        placeholder={placeholder}
        value={f[key] ? fmtInt(f[key]) : ''}
        onChange={(e) => set({ [key]: digitsOnly(e.target.value).slice(0, 10) })}
        aria-invalid={!!errors[key]}
        data-testid={testId}
        className={cn(field, currency === 'RON' ? 'pl-14' : 'pl-8')}
      />
    </div>
  );
  const select = (key, options, placeholder, testId, labels) => (
    <Select value={f[key]} onValueChange={(v) => v && set({ [key]: v })}>
      <SelectTrigger aria-invalid={!!errors[key]} data-testid={testId} className={cn(field, 'data-[placeholder]:text-z-t4')}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent className="border-z-border-strong bg-z-s3 text-z-text">
        {options.map((o) => (
          <SelectItem key={o} value={o} data-testid={`${testId}-option-${String(o).toLowerCase().replace(/[^a-z0-9]+/g, '-')}`}>
            {labels?.[o] || o}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-[var(--z-overlay)] duration-200 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0" />
        <DialogPrimitive.Content
          data-testid="create-brief-modal"
          className="fixed left-1/2 top-1/2 z-50 flex max-h-[min(860px,calc(100vh-32px))] w-[calc(100vw-32px)] max-w-[600px] -translate-x-1/2 -translate-y-1/2 flex-col rounded-xl border border-z-border-strong bg-z-s3 text-z-text outline-none [animation-duration:240ms] ease-out data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-[0.97] data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-[0.97]"
        >
          <div className="px-7 pt-7">
            <div className="flex items-start justify-between">
              <DialogPrimitive.Title className="font-sans text-[28px] font-normal leading-tight tracking-[-0.01em] text-z-text">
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
              Describe the campaign in three steps and Zephyr will score matching creators.
            </DialogPrimitive.Description>
            <ol className="mt-4 grid grid-cols-3 gap-2" data-testid="create-brief-steps">
              {STEPS.map((s, i) => (
                <li key={s} data-testid={`create-brief-step-${i + 1}`} aria-current={i === step ? 'step' : undefined}>
                  <div className={cn('h-1 rounded-full', i <= step ? 'bg-z-green' : 'bg-white/[0.08]')} />
                  <p className={cn('mt-1.5 font-sans text-[12px]', i === step ? 'text-z-text' : 'text-z-t4')}>
                    {i + 1}. {s}
                  </p>
                </li>
              ))}
            </ol>
          </div>

          <form onSubmit={next} noValidate className="flex min-h-0 flex-1 flex-col" data-testid="create-brief-form">
            <div className="min-h-0 flex-1 space-y-[18px] overflow-y-auto px-7 py-5">
              {step === 0 && (
                <>
                  <Field label="Campaign name" htmlFor="brief-goal" error={errors.goal}>
                    <Input id="brief-goal" value={f.goal} maxLength={120} autoFocus placeholder="e.g. Voltare summer launch"
                      onChange={(e) => set({ goal: e.target.value })} aria-invalid={!!errors.goal}
                      data-testid="create-brief-goal-input" className={field} />
                  </Field>
                  <Field label="Product and campaign" htmlFor="brief-description" error={errors.description}
                    hint="What you sell, who it's for, and what the creators should get across. This is what the AI reads most closely.">
                    <textarea id="brief-description" value={f.description} maxLength={1500} rows={4}
                      placeholder="New sugar-free energy drink for students and gamers. We want fun, high-energy videos that show the can in a real moment."
                      onChange={(e) => set({ description: e.target.value })} aria-invalid={!!errors.description}
                      data-testid="create-brief-description-input" className={area} />
                  </Field>
                  <Field label="Objective" error={errors.objective}>
                    <ChipGroup multi={false} options={opt.objectives} value={f.objective} onChange={(v) => set({ objective: v })}
                      testId="create-brief-objective" invalid={!!errors.objective} />
                  </Field>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Main category" error={errors.genre}>
                      {select('genre', genres, 'Pick a category', 'create-brief-genre-select')}
                    </Field>
                    <Field label="Your industry" optional hint="Creators who exclude it are filtered out.">
                      {select('industry', opt.industries, 'Pick an industry', 'create-brief-industry-select')}
                    </Field>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Start date" htmlFor="brief-start" optional>
                      <Input id="brief-start" type="date" value={f.start} onChange={(e) => set({ start: e.target.value })}
                        data-testid="create-brief-start-input" className={field} />
                    </Field>
                    <Field label="End date / deadline" htmlFor="brief-end" optional error={errors.end}>
                      <Input id="brief-end" type="date" value={f.end} min={f.start || undefined}
                        onChange={(e) => set({ end: e.target.value })} aria-invalid={!!errors.end}
                        data-testid="create-brief-end-input" className={field} />
                    </Field>
                  </div>
                  <MoreOptions testId="create-brief-more-1">
                    <Field label="Related categories" hint="Up to 3. Creators in these get partial credit.">
                      <ChipGroup options={genres.filter((g) => g !== f.genre)} value={f.related} max={3}
                        onChange={(v) => set({ related: v })} testId="create-brief-related" />
                    </Field>
                  </MoreOptions>
                </>
              )}

              {step === 1 && (
                <>
                  <Field label="Target countries" error={errors.countries}>
                    <ChipGroup options={opt.countries} value={f.countries} max={10} onChange={(v) => set({ countries: v })}
                      testId="create-brief-countries" invalid={!!errors.countries} />
                  </Field>
                  <Field label="Age ranges" error={errors.ages}>
                    <ChipGroup options={opt.age_ranges} value={f.ages} onChange={(v) => set({ ages: v })}
                      testId="create-brief-ages" invalid={!!errors.ages} />
                  </Field>
                  <Field label="Audience gender">
                    <ChipGroup multi={false} options={opt.gender_skews} labels={GENDER_LABELS} value={f.gender}
                      onChange={(v) => set({ gender: v })} testId="create-brief-gender" />
                  </Field>
                  <MoreOptions testId="create-brief-more-2">
                    <Field label="Cities" htmlFor="brief-cities" optional>
                      <Input id="brief-cities" value={f.cities} maxLength={200} placeholder="e.g. Bucharest, Cluj-Napoca"
                        onChange={(e) => set({ cities: e.target.value })} data-testid="create-brief-cities-input" className={field} />
                    </Field>
                    <Field label="Content language" optional>
                      <ChipGroup options={opt.languages} value={f.languages} onChange={(v) => set({ languages: v })}
                        testId="create-brief-languages" />
                    </Field>
                  </MoreOptions>
                </>
              )}

              {step === 2 && (
                <>
                  <Field label="Platforms" error={errors.platforms}>
                    <ChipGroup options={opt.platforms} labels={PLATFORM_LABELS} value={f.platforms}
                      onChange={(v) => set({ platforms: v })} testId="create-brief-platforms" invalid={!!errors.platforms} />
                  </Field>
                  <Field label="Deliverables per creator" error={errors.deliverables}>
                    <div className="space-y-2" data-testid="create-brief-deliverables">
                      {f.deliverables.map((d, i) => (
                        <div key={i} className="flex items-center gap-2">
                          <Select value={d.format} onValueChange={(v) => v && set({ deliverables: f.deliverables.map((x, j) => (j === i ? { ...x, format: v } : x)) })}>
                            <SelectTrigger data-testid={`create-brief-deliverable-${i}-format`} className={cn(field, 'flex-1')}>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent className="border-z-border-strong bg-z-s3 text-z-text">
                              {opt.formats.map((o) => <SelectItem key={o} value={o}>{o}</SelectItem>)}
                            </SelectContent>
                          </Select>
                          <Input inputMode="numeric" aria-label="Count" value={d.count}
                            onChange={(e) => set({ deliverables: f.deliverables.map((x, j) => (j === i ? { ...x, count: digitsOnly(e.target.value).slice(0, 2) } : x)) })}
                            data-testid={`create-brief-deliverable-${i}-count`} className={cn(field, 'w-[72px] text-center')} />
                          <button type="button" aria-label="Remove deliverable" disabled={f.deliverables.length === 1}
                            onClick={() => set({ deliverables: f.deliverables.filter((_, j) => j !== i) })}
                            data-testid={`create-brief-deliverable-${i}-remove`}
                            className="grid size-9 place-items-center rounded-[6px] text-z-t3 hover:bg-white/[0.06] hover:text-z-text disabled:opacity-30 z-focus">
                            <Trash2 className="size-4" />
                          </button>
                        </div>
                      ))}
                      {f.deliverables.length < 8 && (
                        <button type="button" onClick={() => set({ deliverables: [...f.deliverables, { format: 'Story', count: '1' }] })}
                          data-testid="create-brief-deliverable-add" className={cn(zb.ghost, 'inline-flex h-8 flex-row items-center gap-1.5 px-2 text-[13px]')}>
                          <Plus className="size-4" /> Add deliverable
                        </button>
                      )}
                    </div>
                  </Field>
                  <Field label="Creator size" error={errors.tiers}>
                    <ChipGroup options={opt.size_tiers} labels={TIER_LABELS} value={f.tiers}
                      onChange={(v) => set({ tiers: v })} testId="create-brief-tiers" invalid={!!errors.tiers} />
                  </Field>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Total budget" error={errors.budget}>{money('budget', 'create-brief-budget-input', '10,000')}</Field>
                    <Field label="Creators wanted" htmlFor="brief-creators" error={errors.creators}>
                      <Input id="brief-creators" inputMode="numeric" value={f.creators}
                        onChange={(e) => set({ creators: digitsOnly(e.target.value).slice(0, 2) })}
                        aria-invalid={!!errors.creators} data-testid="create-brief-creators-input" className={field} />
                    </Field>
                  </div>
                  <MoreOptions testId="create-brief-more-3">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <Field label="Max per creator" optional error={errors.perCreator}
                        hint="Creators whose rates are far above this are filtered out.">
                        {money('perCreator', 'create-brief-per-creator-input', '2,000')}
                      </Field>
                      <Field label="Minimum engagement rate" htmlFor="brief-min-eng" optional error={errors.minEng}>
                        <div className="relative">
                          <Input id="brief-min-eng" inputMode="decimal" value={f.minEng} placeholder="3"
                            onChange={(e) => set({ minEng: e.target.value.replace(/[^\d.,]/g, '').slice(0, 5) })}
                            aria-invalid={!!errors.minEng} data-testid="create-brief-min-engagement-input" className={cn(field, 'pr-8')} />
                          <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 font-sans text-[15px] text-z-t3">%</span>
                        </div>
                      </Field>
                    </div>
                    <label className="flex items-center justify-between gap-4">
                      <span>
                        <span className="block font-sans text-[14px] text-z-t2">Run the content as paid ads</span>
                        <span className="block font-sans text-[12px] text-z-t4">Creators share a TikTok Spark or Meta Partnership code.</span>
                      </span>
                      <Switch checked={f.paidAds} onCheckedChange={(v) => set({ paidAds: v })} data-testid="create-brief-paid-ads-switch" />
                    </label>
                    <Field label="Exclusivity: competitor brands" htmlFor="brief-exclusivity" optional
                      hint="Creators shouldn't work with these during the campaign.">
                      <Input id="brief-exclusivity" value={f.exclusivity} maxLength={200} placeholder="e.g. Red Bull, Monster"
                        onChange={(e) => set({ exclusivity: e.target.value })} data-testid="create-brief-exclusivity-input" className={field} />
                    </Field>
                    <Field label="Content rules" optional>
                      <ChipGroup options={opt.content_rules} value={f.rules} onChange={(v) => set({ rules: v })} testId="create-brief-rules" />
                    </Field>
                    <Field label="Must-haves" htmlFor="brief-must" optional>
                      <textarea id="brief-must" value={f.mustHaves} maxLength={500} rows={2}
                        placeholder="Show the can in the first 3 seconds"
                        onChange={(e) => set({ mustHaves: e.target.value })} data-testid="create-brief-must-haves-input" className={cn(area, 'min-h-[64px]')} />
                    </Field>
                  </MoreOptions>
                </>
              )}

              {errors.form && (
                <p role="alert" data-testid="create-brief-error" className="font-sans text-[13px] text-z-err">
                  {errors.form}
                </p>
              )}
            </div>

            <div className="flex items-center justify-between border-t border-z-border px-7 py-4">
              {step === 0 ? (
                <DialogPrimitive.Close asChild>
                  <button type="button" data-testid="create-brief-cancel-link" className={cn(zb.quiet, 'text-[15px]')}>
                    Cancel
                  </button>
                </DialogPrimitive.Close>
              ) : (
                <button type="button" onClick={() => { setErrors({}); setStep(step - 1); }} data-testid="create-brief-back-button"
                  className={cn(zb.quiet, 'text-[15px]')}>
                  Back
                </button>
              )}
              <Button type="submit" disabled={create.isPending}
                data-testid={step === STEPS.length - 1 ? 'create-brief-submit-button' : 'create-brief-next-button'}
                className={cn(zb.soft, 'px-5')}>
                {step < STEPS.length - 1 ? 'Next' : create.isPending ? 'Creating…' : 'Create brief'}
              </Button>
            </div>
          </form>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
};
