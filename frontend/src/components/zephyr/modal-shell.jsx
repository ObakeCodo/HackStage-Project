'use client';

import * as DialogPrimitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';

/* ---------- shared popup chrome — curtain-reveal, same mechanism every card uses ---------- */
export function ModalShell({ open, onOpenChange, title, subtitle, testId, maxWidth = 'max-w-[520px]', children }) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-[var(--z-overlay)] duration-200 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0" />
        <DialogPrimitive.Content
          data-testid={testId}
          className={cn(
            'z-curtain-content fixed left-1/2 top-1/2 z-50 max-h-[82vh] w-[calc(100vw-32px)] overflow-y-auto rounded-xl border border-z-border-strong bg-z-s3 p-7 text-z-text outline-none',
            maxWidth,
          )}
        >
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <DialogPrimitive.Title className="font-sans text-[26px] font-normal leading-tight tracking-[-0.01em] text-z-text">
                {title}
              </DialogPrimitive.Title>
              {subtitle && <p className="mt-1 truncate font-sans text-[13px] text-z-t4">{subtitle}</p>}
            </div>
            <DialogPrimitive.Close asChild>
              <button
                type="button"
                aria-label="Close"
                className="mt-1 grid size-8 shrink-0 place-items-center rounded-[6px] text-z-t3 transition-colors duration-150 hover:bg-white/[0.06] hover:text-z-text z-focus"
              >
                <X className="size-5" />
              </button>
            </DialogPrimitive.Close>
          </div>
          <DialogPrimitive.Description className="sr-only">{title}</DialogPrimitive.Description>
          <div className="mt-5">{children}</div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
