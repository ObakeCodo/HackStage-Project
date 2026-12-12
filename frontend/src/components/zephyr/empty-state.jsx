'use client';

import { Button } from '@/components/ui/button';
import { EmptyMark } from './brand';
import { zb } from './primitives';
import { cn } from '@/lib/utils';

export const EmptyState = ({ title, body, cta, onCta, ctaTestId, testId = 'empty-state', className, compact }) => (
  <div
    data-testid={testId}
    className={cn('flex flex-col items-center justify-center text-center', compact ? 'py-12' : 'min-h-[64vh] py-16', className)}
  >
    <EmptyMark className="size-[52px] text-z-t3" />
    <h2 className="mt-6 font-sans text-[30px] font-normal tracking-[-0.01em] text-z-text">{title}</h2>
    {body && <p className="mt-2 max-w-md font-sans text-[15px] text-z-t3">{body}</p>}
    {cta && (
      <Button type="button" onClick={onCta} data-testid={ctaTestId} className={cn(zb.soft, 'z-glow mt-7 px-6 text-z-on-green')}>
        {cta}
      </Button>
    )}
  </div>
);
