'use client';

import { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Building2, MicVocal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { homeFor, useAuth } from '@/lib/auth';
import { cn } from '@/lib/utils';
import { AuthLogo, AuthShell, FieldLabel, FormError, PasswordInput, authInput } from '@/components/zephyr/auth-shell';
import { zb } from '@/components/zephyr/primitives';

const tab =
  'relative h-11 flex-1 rounded-none bg-transparent px-0 font-sans text-[17px] font-normal text-z-t4 shadow-none transition-colors duration-150 hover:text-z-t2 data-[state=active]:bg-transparent data-[state=active]:text-z-text data-[state=active]:shadow-none after:absolute after:inset-x-0 after:bottom-[-1px] after:h-[2px] after:bg-transparent data-[state=active]:after:bg-z-green focus-visible:ring-2 focus-visible:ring-[var(--z-ring)] focus-visible:ring-offset-0';

const ROLES = [
  { key: 'brand', label: 'Brand / Agency', icon: Building2 },
  { key: 'artist', label: 'Creator', icon: MicVocal },
];

function LoginInner() {
  const { loading, session, profile, signIn, signUp, completeProfile } = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const [mode, setMode] = useState(params.get('tab') === 'signup' ? 'signup' : 'login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState(params.get('role') === 'artist' ? 'artist' : 'brand');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [needsProfile, setNeedsProfile] = useState(false);

  useEffect(() => {
    if (!loading && session && profile && !busy) router.replace(homeFor(profile));
  }, [loading, session, profile, busy, router]);

  const switchMode = (m) => {
    setMode(m);
    setError('');
    setNeedsProfile(false);
  };

  const finishSetup = async () => {
    setError('');
    setBusy(true);
    try {
      const p = await completeProfile(role);
      router.replace(homeFor(p));
    } catch (err) {
      setError(err?.message || 'Something went wrong — please try again');
      setBusy(false);
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError('Enter a valid email address');
    if (mode === 'signup' && password.length < 8) return setError('Use at least 8 characters for your password');
    if (!password) return setError('Enter your password');
    setBusy(true);
    try {
      const p = mode === 'login' ? await signIn(email, password) : await signUp(email, password, role);
      router.replace(homeFor(p));
    } catch (err) {
      if (err?.code === 'profile_missing') setNeedsProfile(true);
      setError(err?.message || 'Something went wrong — please try again');
      setBusy(false);
    }
  };

  return (
    <AuthShell testId="auth-card">
      <Link href="/" className="block rounded-md z-focus" aria-label="Back to the Zephyr home page" data-testid="auth-home-link">
        <AuthLogo />
      </Link>
      <Tabs value={mode} onValueChange={switchMode} className="mt-5">
        <TabsList className="h-auto w-full gap-0 rounded-none border-b border-z-divider bg-transparent p-0">
          <TabsTrigger value="login" data-testid="auth-tab-login" className={tab}>
            Log in
          </TabsTrigger>
          <TabsTrigger value="signup" data-testid="auth-tab-signup" className={tab}>
            Sign up
          </TabsTrigger>
        </TabsList>

        <form onSubmit={needsProfile ? (e) => { e.preventDefault(); finishSetup(); } : submit} noValidate className="mt-6 space-y-4" data-testid={`${mode}-form`}>
          {(mode === 'signup' || needsProfile) && (
            <div>
            <p className="mb-1.5 font-sans text-[13px] text-z-t2">I am a</p>
            <div role="radiogroup" aria-label="Account type" className="grid grid-cols-2 gap-2">
              {ROLES.map((r) => {
                const on = role === r.key;
                return (
                  <button
                    key={r.key}
                    type="button"
                    role="radio"
                    aria-checked={on}
                    onClick={() => setRole(r.key)}
                    data-testid={`signup-role-toggle-${r.key}`}
                    className={cn(
                      'flex h-[68px] flex-col items-start justify-center gap-1.5 rounded-[8px] border px-3 text-left transition-colors duration-150 z-focus',
                      on ? 'border-[#4f7a5b] bg-z-green-tint text-z-text' : 'border-z-border-strong bg-z-s2 text-z-t3 hover:border-[#454b50] hover:text-z-t2',
                    )}
                  >
                    <r.icon className={cn('size-[18px]', on ? 'text-z-green' : 'text-z-t4')} strokeWidth={1.6} />
                    <span className="font-display text-[14px] font-medium">{r.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
          )}

          {!needsProfile && (
            <>
          <div>
            <FieldLabel htmlFor="auth-email">Email</FieldLabel>
            <Input
              id="auth-email"
              type="email"
              autoComplete="email"
              placeholder="Enter your email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              data-testid={`${mode}-email-input`}
              className={authInput}
            />
          </div>
          <div>
            <FieldLabel htmlFor="auth-password">Password</FieldLabel>
            <PasswordInput
              id="auth-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              placeholder={mode === 'login' ? '••••••••' : 'At least 8 characters'}
              testId={`${mode}-password-input`}
            />
          </div>

            </>
          )}

          <FormError testId="auth-error">{error}</FormError>

          <Button type="submit" disabled={busy} data-testid={needsProfile ? 'finish-setup-submit-button' : mode === 'login' ? 'login-form-submit-button' : 'signup-form-submit-button'} className={cn(zb.primary, 'mt-2 h-[42px] w-full text-[16px] font-bold')}>
            {needsProfile ? (busy ? 'Finishing…' : 'Finish setup') : busy ? (mode === 'login' ? 'Logging in…' : 'Creating account…') : mode === 'login' ? 'Log in' : 'Create account'}
          </Button>

          {needsProfile ? null : mode === 'login' ? (
            <p className="pt-1 text-center">
              <Link href="/forgot-password/" data-testid="forgot-password-link" className="rounded-sm font-sans text-[14px] text-z-t3 transition-colors duration-150 hover:text-z-t2 z-focus">
                Forgot password?
              </Link>
            </p>
          ) : (
            <p className="pt-1 text-center font-sans text-[12px] text-z-t4">
              {role === 'artist' ? 'Next: a one-time step for your category, audience and engagement.' : 'You’ll land on your dashboard right away.'}
            </p>
          )}
        </form>
      </Tabs>
    </AuthShell>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginInner />
    </Suspense>
  );
}
