'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { put, errMsg } from '@/lib/api';
import { getConfig } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { digitsOnly, fmtInt } from '@/lib/format';
import { cn } from '@/lib/utils';
import { AuthLogo, AuthShell, FieldLabel, FormError, authInput } from '@/components/zephyr/auth-shell';
import { zb } from '@/components/zephyr/primitives';
import { ChipGroup, GENDER_LABELS, PLATFORM_LABELS, optionsOf } from '@/components/zephyr/form-bits';

function SetupInner() {
  const { loading, session, profile, setProfile } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const qc = useQueryClient();
  const editing = params.get('edit') === '1' && profile && !profile.needs_setup;
  const cfg = useQuery({ queryKey: ['config'], queryFn: getConfig, staleTime: Infinity });
  const genres = cfg.data?.genres || [];
  const opt = optionsOf(cfg.data);

  const [f, setF] = useState({
    name: '', genre: '', audience: '', engagement: '', location: '', bio: '',
    platforms: {}, formats: [], languages: [], countries: [], ages: [], gender: 'any',
  });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (loading) return;
    if (!session) router.replace('/login/');
    else if (profile && profile.role !== 'artist') router.replace('/dashboard/');
  }, [loading, session, profile, router]);

  useEffect(() => {
    if (!profile) return;
    const p = profile.persona || {};
    setF({
      name: profile.name || '',
      genre: p.genre || '',
      audience: p.audience_size != null ? String(p.audience_size) : '',
      engagement: p.engagement_rate != null ? String(p.engagement_rate) : '',
      location: p.location || '',
      bio: p.bio || '',
      platforms: Object.fromEntries((p.extras?.platforms || []).map((x) => [x.platform, String(x.followers ?? '')])),
      formats: p.extras?.formats || [],
      languages: p.extras?.languages || [],
      countries: p.extras?.audience?.countries || [],
      ages: p.extras?.audience?.age_ranges || [],
      gender: p.extras?.audience?.gender || 'any',
    });
  }, [profile]);

  const submit = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!f.name.trim()) errs.name = 'Enter your creator name';
    if (!f.genre) errs.genre = 'Pick your main category';
    if (f.audience === '') errs.audience = 'Enter your total audience size';
    const eng = Number(String(f.engagement).replace(',', '.'));
    if (f.engagement === '' || Number.isNaN(eng) || eng < 0 || eng > 100) errs.engagement = 'Enter a percentage between 0 and 100';
    const plats = Object.keys(f.platforms);
    if (!plats.length) errs.platforms = 'Pick at least one platform you post on';
    else if (plats.some((k) => f.platforms[k] === '')) errs.platforms = 'Enter your followers for each platform';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    try {
      const p = await put('/artist/setup', {
        name: f.name.trim(),
        genre: f.genre,
        audience_size: Number(f.audience),
        engagement_rate: eng,
        location: f.location.trim(),
        bio: f.bio.trim(),
        extras: {
          platforms: Object.entries(f.platforms).map(([platform, followers]) => ({ platform, followers: Number(followers) })),
          formats: f.formats,
          languages: f.languages,
          audience: { countries: f.countries, age_ranges: f.ages, gender: f.gender },
        },
      });
      setProfile(p);
      qc.invalidateQueries();
      toast.success(editing ? 'Creator profile updated' : 'You’re all set');
      router.replace(editing ? '/account/' : '/dashboard/');
    } catch (err) {
      setErrors({ form: errMsg(err, "Couldn't save your profile") });
      setBusy(false);
    }
  };

  if (!profile || profile.role !== 'artist') return <main className="min-h-dvh bg-z-canvas" />;

  return (
    <AuthShell width={560} testId="artist-setup-card">
      <AuthLogo />
      <h1 className="mt-6 font-display text-[22px] font-medium text-z-text">{editing ? 'Edit creator profile' : 'Set up your creator profile'}</h1>
      <p className="mt-1 font-sans text-[14px] text-z-t3">
        {editing ? 'Fit Scores use these details for every new brief.' : 'One quick step so brands can match with you. You can change it later.'}
      </p>
      <form onSubmit={submit} noValidate className="mt-6 space-y-4" data-testid="artist-setup-form">
        <div>
          <FieldLabel htmlFor="su-name">Creator name</FieldLabel>
          <Input id="su-name" value={f.name} maxLength={80} onChange={(e) => setF({ ...f, name: e.target.value })} aria-invalid={!!errors.name} data-testid="artist-setup-name-input" className={authInput} />
          {errors.name && <p className="mt-1 font-sans text-[12px] text-z-err">{errors.name}</p>}
        </div>
        <div>
          <FieldLabel>Category</FieldLabel>
          <Select value={f.genre} onValueChange={(v) => v && setF((prev) => ({ ...prev, genre: v }))}>
            <SelectTrigger aria-invalid={!!errors.genre} data-testid="artist-setup-genre-select" className={cn(authInput, 'data-[placeholder]:text-z-t4')}>
              <SelectValue placeholder="Pick your main category" />
            </SelectTrigger>
            <SelectContent className="border-z-border-strong bg-z-s3 text-z-text">
              {genres.map((g) => (
                <SelectItem key={g} value={g} data-testid={`artist-setup-genre-option-${g.toLowerCase()}`}>
                  {g}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {errors.genre && <p className="mt-1 font-sans text-[12px] text-z-err">{errors.genre}</p>}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <FieldLabel htmlFor="su-aud">Audience size</FieldLabel>
            <Input
              id="su-aud"
              inputMode="numeric"
              placeholder="250,000"
              value={f.audience !== '' ? fmtInt(f.audience) : ''}
              onChange={(e) => setF({ ...f, audience: digitsOnly(e.target.value).slice(0, 10) })}
              aria-invalid={!!errors.audience}
              data-testid="artist-setup-audience-input"
              className={authInput}
            />
            {errors.audience && <p className="mt-1 font-sans text-[12px] text-z-err">{errors.audience}</p>}
          </div>
          <div>
            <FieldLabel htmlFor="su-eng">Engagement rate %</FieldLabel>
            <Input
              id="su-eng"
              inputMode="decimal"
              placeholder="6.5"
              value={f.engagement}
              onChange={(e) => setF({ ...f, engagement: e.target.value.replace(/[^\d.,]/g, '').slice(0, 6) })}
              aria-invalid={!!errors.engagement}
              data-testid="artist-setup-engagement-input"
              className={authInput}
            />
            {errors.engagement && <p className="mt-1 font-sans text-[12px] text-z-err">{errors.engagement}</p>}
          </div>
        </div>
        <div>
          <FieldLabel htmlFor="su-loc">Location (optional)</FieldLabel>
          <Input id="su-loc" value={f.location} maxLength={80} placeholder="City, country" onChange={(e) => setF({ ...f, location: e.target.value })} data-testid="artist-setup-location-input" className={authInput} />
        </div>
        <div>
          <FieldLabel htmlFor="su-bio">Short bio (optional)</FieldLabel>
          <Textarea
            id="su-bio"
            value={f.bio}
            maxLength={280}
            rows={3}
            placeholder="What you make and who watches or listens"
            onChange={(e) => setF({ ...f, bio: e.target.value })}
            data-testid="artist-setup-bio-input"
            className="z-field h-auto min-h-[84px] resize-none bg-z-s2 py-2.5 text-[14px]"
          />
          <p className="mt-1 text-right font-sans text-[11px] text-z-t4">{f.bio.length}/280</p>
        </div>
        <div className="space-y-3 border-t border-z-border pt-4" data-testid="artist-setup-platforms-section">
          <div>
            <FieldLabel>Where you post</FieldLabel>
            <ChipGroup
              options={opt.platforms}
              labels={PLATFORM_LABELS}
              value={Object.keys(f.platforms)}
              onChange={(list) => setF((prev) => ({ ...prev, platforms: Object.fromEntries(list.map((k) => [k, prev.platforms[k] ?? ''])) }))}
              testId="artist-setup-platforms"
              invalid={!!errors.platforms}
            />
          </div>
          {Object.keys(f.platforms).length > 0 && (
            <div className="grid grid-cols-2 gap-3">
              {Object.keys(f.platforms).map((k) => (
                <div key={k}>
                  <FieldLabel htmlFor={`su-fol-${k}`}>{PLATFORM_LABELS[k] || k} followers</FieldLabel>
                  <Input
                    id={`su-fol-${k}`}
                    inputMode="numeric"
                    placeholder="50,000"
                    value={f.platforms[k] !== '' ? fmtInt(f.platforms[k]) : ''}
                    onChange={(e) => setF((prev) => ({ ...prev, platforms: { ...prev.platforms, [k]: digitsOnly(e.target.value).slice(0, 10) } }))}
                    data-testid={`artist-setup-followers-${k}`}
                    className={authInput}
                  />
                </div>
              ))}
            </div>
          )}
          {errors.platforms && <p className="font-sans text-[12px] text-z-err">{errors.platforms}</p>}
          <div>
            <FieldLabel>Content you make (optional)</FieldLabel>
            <ChipGroup options={opt.formats} value={f.formats} onChange={(v) => setF((prev) => ({ ...prev, formats: v }))} testId="artist-setup-formats" />
          </div>
          <div>
            <FieldLabel>Languages (optional)</FieldLabel>
            <ChipGroup options={opt.languages} value={f.languages} onChange={(v) => setF((prev) => ({ ...prev, languages: v }))} testId="artist-setup-languages" />
          </div>
        </div>
        <div className="space-y-3 border-t border-z-border pt-4" data-testid="artist-setup-audience-section">
          <div>
            <p className="font-sans text-[14px] text-z-t2">Your audience (optional)</p>
            <p className="font-sans text-[12px] text-z-t4">Self-reported until you connect your accounts. Brands match on this.</p>
          </div>
          <div>
            <FieldLabel>Top countries, up to 5</FieldLabel>
            <ChipGroup options={opt.countries} value={f.countries} max={5} onChange={(v) => setF((prev) => ({ ...prev, countries: v }))} testId="artist-setup-countries" />
          </div>
          <div>
            <FieldLabel>Main age ranges</FieldLabel>
            <ChipGroup options={opt.age_ranges} value={f.ages} onChange={(v) => setF((prev) => ({ ...prev, ages: v }))} testId="artist-setup-ages" />
          </div>
          <div>
            <FieldLabel>Gender split</FieldLabel>
            <ChipGroup multi={false} options={opt.gender_skews} labels={GENDER_LABELS} value={f.gender} onChange={(v) => setF((prev) => ({ ...prev, gender: v }))} testId="artist-setup-gender" />
          </div>
        </div>
        <FormError testId="artist-setup-error">{errors.form}</FormError>
        <div className="flex items-center justify-between gap-3 pt-1">
          {editing ? (
            <Link href="/account/" data-testid="artist-setup-cancel-link" className={cn(zb.quiet, 'text-[14px]')}>
              Cancel
            </Link>
          ) : (
            <span />
          )}
          <Button type="submit" disabled={busy} data-testid="artist-setup-submit-button" className={cn(zb.primary, 'px-5 text-[14px] font-bold', !editing && 'w-full')}>
            {busy ? 'Saving…' : editing ? 'Save changes' : 'Save and continue'}
          </Button>
        </div>
      </form>
    </AuthShell>
  );
}

export default function SetupPage() {
  return (
    <Suspense fallback={null}>
      <SetupInner />
    </Suspense>
  );
}
