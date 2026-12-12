'use client';

import { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AuthProvider } from '@/lib/auth';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';

export function Providers({ children }) {
  const [qc] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { staleTime: 15000, retry: 1, refetchOnWindowFocus: false },
          mutations: { retry: 0 },
        },
      }),
  );
  return (
    <QueryClientProvider client={qc}>
      <AuthProvider>
        <TooltipProvider delayDuration={250}>{children}</TooltipProvider>
        <Toaster
          theme="dark"
          position="bottom-right"
          visibleToasts={3}
          closeButton
          toastOptions={{
            classNames: {
              toast:
                'group toast !rounded-[10px] !border !border-[var(--z-border-strong)] !bg-[var(--z-surface-3)] !text-[var(--z-text)] !font-sans !shadow-none',
              title: '!text-[14px] !font-medium',
              description: '!text-[var(--z-text-3)] !text-[13px]',
              success: '[&_[data-icon]]:!text-[var(--z-green)]',
              error: '!border-[var(--z-error-border)] [&_[data-icon]]:!text-[var(--z-error-text)]',
              closeButton: '!bg-[var(--z-surface-4)] !border-[var(--z-border-strong)] !text-[var(--z-text-3)]',
            },
          }}
        />
      </AuthProvider>
    </QueryClientProvider>
  );
}
