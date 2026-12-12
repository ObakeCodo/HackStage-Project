'use client';

import * as DialogPrimitive from '@radix-ui/react-dialog';
import { cn } from '@/lib/utils';

/** Right-docked, opaque drawer. Slides from the right edge (its trigger side), < 300ms ease-out. */
export const SideDrawer = ({ open, onOpenChange, title, description, width = 344, testId, className, children }) => (
  <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-[var(--z-overlay)] duration-200 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0" />
      <DialogPrimitive.Content
        data-testid={testId}
        style={{ width }}
        className={cn(
          'fixed right-0 top-0 z-50 flex h-dvh max-w-[100vw] flex-col border-l border-z-border bg-z-s3 text-z-text outline-none',
          '[animation-duration:260ms] ease-out data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:slide-in-from-right-[35%]',
          'data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:slide-out-to-right-[35%]',
          className,
        )}
      >
        <DialogPrimitive.Title className="sr-only">{title}</DialogPrimitive.Title>
        <DialogPrimitive.Description className="sr-only">{description || title}</DialogPrimitive.Description>
        {children}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  </DialogPrimitive.Root>
);

export const DrawerClose = DialogPrimitive.Close;

export const StatRow = ({ label, value, testId }) => (
  <div className="flex min-h-[46px] items-center justify-between gap-4 border-b border-z-divider py-2" data-testid={testId}>
    <span className="font-sans text-[15px] text-z-t2">{label}</span>
    <span className="min-w-0 truncate text-right font-sans text-[15px] text-z-text">{value}</span>
  </div>
);
