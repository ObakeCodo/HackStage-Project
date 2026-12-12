'use client';

import { cn } from '@/lib/utils';

/** Hexagonal Zephyr mark (sidebar wordmark). */
export const ZephyrMark = ({ className }) => (
  <svg viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth="1.25" strokeLinejoin="round" strokeLinecap="round" className={className} aria-hidden="true">
    <path d="M16 2.6 27.6 9.3v13.4L16 29.4 4.4 22.7V9.3Z" />
    <path d="M16 2.6 11 12.2l5 3.3 5.2-3.6Z" />
    <path d="M4.4 9.3 11 12.2M27.6 9.3l-6.4 2.6" />
    <path d="M11 12.2 7.4 19.6l8.6-4.1 8.4 4.3-3.2-7.9" />
    <path d="M7.4 19.6 16 29.4l8.4-9.6M4.4 22.7l3-3.1M27.6 22.7l-3.2-2.9" />
    <path d="M12.2 21.3h7.2l-6.4 3.4h6.4" />
  </svg>
);

/** Dotted icosahedron used on empty states. */
export const EmptyMark = ({ className }) => (
  <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.1" strokeLinejoin="round" className={className} aria-hidden="true">
    <path d="M24 3.5 41.8 13.75v20.5L24 44.5 6.2 34.25v-20.5Z" />
    <path d="M24 3.5 13.5 36 41.8 13.75M24 3.5 34.5 36 6.2 13.75" strokeDasharray="1.4 2.2" />
    <path d="M6.2 13.75h35.6M13.5 36 24 44.5l10.5-8.5M13.5 36h21" strokeDasharray="1.4 2.2" />
    <path d="m18 26.5 11-6-4.5 11" />
  </svg>
);

/** Small mark used on the auth card (two slate wedges + green diamond). */
export const AuthMark = ({ className }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path d="M3 3h18l-6.5 6.5H3z" fill="#3b4246" />
    <path d="M21 21H3l6.5-6.5H21z" fill="#3b4246" />
    <path d="M12 7.6 16.4 12 12 16.4 7.6 12z" fill="var(--z-green)" />
  </svg>
);

export const Wordmark = ({ className }) => (
  <span className={cn('font-display text-[15px] font-semibold uppercase tracking-[0.3em] text-z-t2', className)}>Zephyr</span>
);
