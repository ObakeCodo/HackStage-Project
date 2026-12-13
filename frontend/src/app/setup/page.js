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

function SetupInner() {
  const { loading, session, profile, setProfile } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const qc = useQueryClient();
  const editing = params.get('edit') === '1' && profile && !profile.needs_setup;
  const cfg = useQuery({ queryKey: ['config'], queryFn: getConfig, staleTime: Infinity });
  const genres = cfg.data?.genres || [];

  const [f, setF] = useState({ name: '', genre: '', audience: '', engagement: '', location: '', bio: '' });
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
    <AuthShell width={480} testId="artist-setup-card">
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
            placeholder="What you make and who listens"
            onChange={(e) => setF({ ...f, bio: e.target.value })}
            data-testid="artist-setup-bio-input"
            className="z-field h-auto min-h-[84px] resize-none bg-z-s2 py-2.5 text-[14px]"
          />
          <p className="mt-1 text-right font-sans text-[11px] text-z-t4">{f.bio.length}/280</p>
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
