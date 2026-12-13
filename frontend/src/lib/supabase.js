'use client';

import { createClient } from '@supabase/supabase-js';
import { API_BASE } from './config';
import { DEMO_MODE } from './demo';
import { mockRoute } from './mock-data';

let clientPromise = null;
let cachedConfig = null;

/** Public (non-secret) config: Supabase URL + anon key + genre list, served by the backend. */
export async function getConfig() {
  if (cachedConfig) return cachedConfig;
  if (DEMO_MODE) {
    cachedConfig = await mockRoute('GET', 'config');
    return cachedConfig;
  }
  const res = await fetch(`${API_BASE}/config`);
  if (!res.ok) throw new Error('config_unavailable');
  cachedConfig = await res.json();
  return cachedConfig;
}

export function getSupabase() {
  if (!clientPromise) {
    clientPromise = getConfig().then((cfg) =>
      createClient(cfg.supabase_url, cfg.supabase_anon_key, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: false,
          storageKey: 'zephyr-auth',
        },
      }),
    );
    clientPromise.catch(() => {
      clientPromise = null;
    });
  }
  return clientPromise;
}
