'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { getSupabase } from '@/lib/supabase';
import { homeFor, useAuth } from '@/lib/auth';
import { cn } from '@/lib/utils';
import { AuthLogo, AuthShell, FieldLabel, FormError, PasswordInput } from '@/components/zephyr/auth-shell';
import { zb } from '@/components/zephyr/primitives';

function ResetInner() {
  const params = useSearchParams();
  const router = useRouter();
  const { loadProfile, setSession } = useAuth();
  const tokenHash = params.get('token_hash');
  const [phase, setPhase] = useState('verifying'); // verifying | ready | invalid
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let alive = true;
    (async () => {
      if (!tokenHash) return setPhase('invalid');
      try {
        const sb = await getSupabase();
        const { data, error: err } = await sb.auth.verifyOtp({ token_hash: tokenHash, type: 'recovery' });
        if (!alive) return;
        if (err || !data?.session) return setPhase('invalid');
        setPhase('ready');
      } catch {
        if (alive) setPhase('invalid');
      }
    })();
    return () => {
      alive = false;
    };
  }, [tokenHash]);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (pw.length < 8) return setError('Use at least 8 characters');
    if (pw !== pw2) return setError("The passwords don't match");
    setBusy(true);
    try {
      const sb = await getSupabase();
      const { error: err } = await sb.auth.updateUser({ password: pw });
      if (err) throw err;
      const { data } = await sb.auth.getSession();
      const p = await loadProfile();
      setSession(data.session);
      toast.success('Password updated');
      router.replace(homeFor(p));
    } catch (err) {
      setError(err?.message || "Couldn't update your password");
      setBusy(false);
    }
  };

  return (
    <AuthShell testId="reset-password-card">
      <AuthLogo />
      <h1 className="mt-6 font-display text-[20px] font-medium text-z-text">Choose a new password</h1>
      {phase === 'verifying' ? (
        <div className="mt-4 space-y-3" aria-hidden="true">
          <Skeleton className="h-10 w-full bg-white/[0.05]" />
          <Skeleton className="h-10 w-full bg-white/[0.05]" />
        </div>
      ) : phase === 'invalid' ? (
        <div className="mt-3 space-y-4" data-testid="reset-password-invalid">
          <p className="font-sans text-[14px] text-z-t2">This reset link is invalid or has already been used.</p>
          <Link href="/forgot-password/" data-testid="reset-password-request-new-link" className={cn(zb.quiet, 'text-[13px]')}>
            Request a new link
          </Link>
        </div>
      ) : (
        <form onSubmit={submit} noValidate className="mt-4 space-y-4" data-testid="reset-password-form">
          <div>
            <FieldLabel htmlFor="rp-1">New password</FieldLabel>
            <PasswordInput id="rp-1" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="new-password" placeholder="At least 8 characters" testId="reset-password-new-input" />
          </div>
          <div>
            <FieldLabel htmlFor="rp-2">Confirm password</FieldLabel>
            <PasswordInput id="rp-2" value={pw2} onChange={(e) => setPw2(e.target.value)} autoComplete="new-password" placeholder="Repeat it" testId="reset-password-confirm-input" />
          </div>
          <FormError testId="reset-password-error">{error}</FormError>
          <Button type="submit" disabled={busy} data-testid="reset-password-save-button" className={cn(zb.primary, 'w-full text-[14px] font-bold')}>
            {busy ? 'Saving…' : 'Save password'}
          </Button>
        </form>
      )}
    </AuthShell>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={null}>
      <ResetInner />
    </Suspense>
  );
}
