'use client';

import { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';

/** Display labels for option keys served by /api/config `options`. */
export const PLATFORM_LABELS = { tiktok: 'TikTok', instagram: 'Instagram', youtube: 'YouTube', spotify: 'Spotify' };
export const TIER_LABELS = {
  nano: 'Nano · under 10k',
  micro: 'Micro · 10k–100k',
  mid: 'Mid · 100k–500k',
  macro: 'Macro · 500k–1M',
  mega: 'Mega · 1M+',
};
export const GENDER_LABELS = { any: 'Any', mostly_female: 'Mostly female', mostly_male: 'Mostly male' };

/** Fallback when the backend config has no `options` yet (older backend). Mirrors backend/constants.py. */
export const DEFAULT_OPTIONS = {
  objectives: ['Awareness', 'Engagement', 'Sales & conversions', 'App installs', 'Event attendance'],
  platforms: ['tiktok', 'instagram', 'youtube', 'spotify'],
  formats: ['Short video', 'Story', 'Feed post', 'Long video', 'Live stream', 'Song placement', 'Event appearance'],
  size_tiers: ['nano', 'micro', 'mid', 'macro', 'mega'],
  age_ranges: ['13-17', '18-24', '25-34', '35-44', '45+'],
  gender_skews: ['any', 'mostly_female', 'mostly_male'],
  countries: ['Romania', 'Moldova', 'Bulgaria', 'Hungary', 'Serbia', 'Greece', 'Poland', 'Germany', 'Italy', 'Spain',
    'France', 'United Kingdom', 'United States', 'Other'],
  languages: ['Romanian', 'English', 'Hungarian', 'Spanish', 'Italian', 'French', 'German', 'Other'],
  content_rules: ['Family-friendly', 'No explicit language', 'No alcohol or smoking on camera', 'No political content',
    'Clear #ad disclosure'],
  industries: ['Beverages', 'Food', 'Fashion', 'Beauty', 'Tech', 'Gaming', 'Telecom', 'Automotive', 'Retail', 'Travel',
    'Entertainment', 'Sports', 'Education', 'Health & Fitness', 'Music', 'Alcohol', 'Gambling', 'Politics',
    'Weight loss', 'Adult content', 'Religion', 'Financial products', 'Other'],
};
export const optionsOf = (cfg) => ({ ...DEFAULT_OPTIONS, ...(cfg?.options || {}) });

const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-');

/** Toggle chips. `multi` picks a list (optionally capped by `max`), otherwise a single value. */
export function ChipGroup({ options, value, onChange, multi = true, max, labels, testId, invalid }) {
  const picked = multi ? value || [] : [value];
  const toggle = (opt) => {
    if (!multi) return onChange(opt);
    if (picked.includes(opt)) return onChange(picked.filter((x) => x !== opt));
    if (max && picked.length >= max) return;
    onChange([...picked, opt]);
  };
  return (
    <div className={cn('flex flex-wrap gap-2', invalid && 'rounded-[10px] ring-1 ring-z-err-border p-1')} data-testid={testId} role="group">
      {options.map((opt) => {
        const on = picked.includes(opt);
        return (
          <button
            key={opt}
            type="button"
            aria-pressed={on}
            onClick={() => toggle(opt)}
            data-testid={testId ? `${testId}-${slug(opt)}` : undefined}
            className={cn(
              'rounded-full border px-3 py-1.5 font-sans text-[13px] transition-colors duration-150 z-focus',
              on ? 'border-[#4f7a5b] bg-z-green-tint text-z-text' : 'border-z-border bg-white/[0.04] text-z-t2 hover:bg-white/[0.08]',
            )}
          >
            {labels?.[opt] || opt}
          </button>
        );
      })}
    </div>
  );
}

/** Label + control + hint/error. */
export function Field({ label, htmlFor, hint, error, optional, children }) {
  return (
    <div className="space-y-2">
      {label && (
        <Label htmlFor={htmlFor} className="font-sans text-[14px] font-normal text-z-t3">
          {label}
          {optional && <span className="ml-1.5 text-z-t4">· optional</span>}
        </Label>
      )}
      {children}
      {error ? (
        <p className="font-sans text-[12px] text-z-err">{error}</p>
      ) : hint ? (
        <p className="font-sans text-[12px] text-z-t4">{hint}</p>
      ) : null}
    </div>
  );
}

/** Collapsed "More options" section. */
export function MoreOptions({ children, testId, label = 'More options' }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-[10px] border border-z-border">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        data-testid={testId}
        className="flex w-full items-center justify-between px-3.5 py-2.5 font-sans text-[14px] text-z-t2 hover:text-z-text z-focus rounded-[10px]"
      >
        {label}
        <ChevronDown className={cn('size-4 transition-transform duration-150', open && 'rotate-180')} />
      </button>
      {open && <div className="space-y-4 border-t border-z-border px-3.5 pb-4 pt-3.5">{children}</div>}
    </div>
  );
}
