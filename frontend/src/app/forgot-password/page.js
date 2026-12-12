'use client';

import { useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Mail } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { post, errMsg } from '@/lib/api';
import { cn } from '@/lib/utils';
import { AuthLogo, AuthShell, FieldLabel, FormError, authInput } from '@/components/zephyr/auth-shell';
import { zb } from '@/components/zephyr/primitives';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setError('Enter a valid email address');
    setBusy(true);
    try {
      await post('/auth/forgot', { email: email.trim() });
      setSent(true);
    } catch (err) {
      setError(errMsg(err, "Couldn't send the reset link"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell testId="forgot-password-card">
      <AuthLogo />
      <h1 className="mt-6 font-display text-[20px] font-medium text-z-text">Reset your password</h1>
      {sent ? (
        <div className="mt-3 space-y-4" data-testid="forgot-password-sent">
          <p className="flex items-start gap-2 font-sans text-[14px] leading-6 text-z-t2">
            <Mail className="mt-1 size-4 shrink-0 text-z-green" aria-hidden="true" />
            If an account exists for {email.trim()}, a reset link is on its way. The link works once.
          </p>
          <Link href="/login/" data-testid="forgot-password-back-link" className={cn(zb.quiet, 'inline-flex items-center gap-1.5 text-[13px] no-underline')}>
            <ArrowLeft className="size-3.5" /> Back to log in
          </Link>
        </div>
      ) : (
        <form onSubmit={submit} noValidate className="mt-3 space-y-4" data-testid="forgot-password-form">
          <p className="font-sans text-[14px] text-z-t3">Enter your account email and we&apos;ll send you a reset link.</p>
          <div>
            <FieldLabel htmlFor="fp-email">Email</FieldLabel>
            <Input id="fp-email" type="email" autoComplete="email" placeholder="Enter your email" value={email} onChange={(e) => setEmail(e.target.value)} data-testid="forgot-password-email-input" className={authInput} />
          </div>
          <FormError testId="forgot-password-error">{error}</FormError>
          <Button type="submit" disabled={busy} data-testid="forgot-password-submit-button" className={cn(zb.primary, 'w-full text-[14px] font-bold')}>
            {busy ? 'Sending…' : 'Send reset link'}
          </Button>
          <p className="text-center">
            <Link href="/login/" data-testid="forgot-password-login-link" className="font-sans text-[13px] text-z-t3 hover:text-z-t2">
              Back to log in
            </Link>
          </p>
        </form>
      )}
    </AuthShell>
  );
}
