'use client';

import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import { AuthMark } from './brand';

/** Centered no-shell card (login, signup, reset, artist setup) with one soft focal glow behind it. */
export const AuthShell = ({ children, width = 420, testId }) => (
  <main className="relative grid min-h-dvh place-items-center overflow-hidden bg-z-canvas px-4 py-10">
    <div className="relative w-full" style={{ maxWidth: width }}>
      <div data-testid={testId} className="relative rounded-xl border border-z-border bg-z-s1 px-7 pb-7 pt-7 [box-shadow:var(--z-auth-glow)]">
        {children}
      </div>
    </div>
  </main>
);

export const AuthLogo = () => (
  <div className="flex items-center justify-center gap-2">
    <AuthMark className="size-[28px]" />
    <span className="font-display text-[26px] font-semibold text-z-text">Zephyr</span>
  </div>
);

export const FieldLabel = ({ htmlFor, children }) => (
  <label htmlFor={htmlFor} className="mb-2 block font-sans text-[14px] text-z-t2">
    {children}
  </label>
);

export const authInput = 'z-field h-10 bg-z-s2 text-[15px] md:text-[15px]';

export const PasswordInput = ({ id, value, onChange, testId, autoComplete = 'current-password', invalid, placeholder = '••••••••' }) => {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <Input
        id={id}
        type={show ? 'text' : 'password'}
        value={value}
        onChange={onChange}
        autoComplete={autoComplete}
        placeholder={placeholder}
        aria-invalid={invalid || undefined}
        data-testid={testId}
        className={cn(authInput, 'pr-11')}
      />
      <button
        type="button"
        onClick={() => setShow((s) => !s)}
        aria-label={show ? 'Hide password' : 'Show password'}
        data-testid={`${testId}-visibility-toggle`}
        className="absolute right-1.5 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-[6px] text-z-t3 transition-colors duration-150 hover:text-z-text z-focus"
      >
        {show ? <Eye className="size-[18px]" strokeWidth={1.6} /> : <EyeOff className="size-[18px]" strokeWidth={1.6} />}
      </button>
    </div>
  );
};

export const FormError = ({ children, testId = 'form-error' }) =>
  children ? (
    <p role="alert" data-testid={testId} className="rounded-[8px] border border-z-err-border bg-z-err-bg px-3 py-2 font-sans text-[13px] text-z-err">
      {children}
    </p>
  ) : null;
