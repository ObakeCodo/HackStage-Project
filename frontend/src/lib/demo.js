'use client';

/** DEMO_MODE: runs the whole app on client-side mock data. No backend, no Supabase, login bypassed,
 *  and a Brand / Creator switch on the Account page. Off by default. Enable with
 *  NEXT_PUBLIC_DEMO_MODE=true in frontend/.env.local. */
export const DEMO_MODE = process.env.NEXT_PUBLIC_DEMO_MODE === 'true';
