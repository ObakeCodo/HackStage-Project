'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api, errMsg } from './api';
import { getSupabase } from './supabase';
import { DEMO_MODE } from './demo';

const AuthCtx = createContext(null);

function RealAuthProvider({ children }) {
  const qc = useQueryClient();
  const [session, setSession] = useState(undefined); // undefined = still resolving
  const [profile, setProfile] = useState(null);
  const [bootError, setBootError] = useState(null);

  const loadProfile = useCallback(async () => {
    const { data } = await api.get('/me');
    setProfile(data);
    return data;
  }, []);

  useEffect(() => {
    let alive = true;
    let sub;
    getSupabase()
      .then(async (sb) => {
        const { data } = await sb.auth.getSession();
        if (data?.session) {
          try {
            await loadProfile();
          } catch (e) {
            if (e?.response?.status === 401) {
              await sb.auth.signOut();
              if (alive) setSession(null);
              return;
            }
            if (alive) setBootError(errMsg(e, "Couldn't load your account"));
          }
        }
        if (!alive) return;
        setSession(data?.session || null);
        sub = sb.auth.onAuthStateChange((event, s) => {
          if (event === 'SIGNED_OUT') {
            setSession(null);
            setProfile(null);
            qc.clear();
          } else if (s) {
            setSession(s);
          }
        }).data.subscription;
      })
      .catch(() => {
        if (!alive) return;
        setBootError("Can't reach Zephyr right now — check your connection");
        setSession(null);
      });
    return () => {
      alive = false;
      sub?.unsubscribe();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const signIn = useCallback(
    async (email, password) => {
      const sb = await getSupabase();
      const { data, error } = await sb.auth.signInWithPassword({ email: email.trim().toLowerCase(), password });
      if (error) {
        const m = /invalid login credentials/i.test(error.message) ? 'Wrong email or password' : error.message;
        throw new Error(m);
      }
      setSession(data.session);
      setBootError(null);
      try {
        return await loadProfile();
      } catch (e) {
        if (e?.response?.status === 403 && e?.response?.data?.detail === 'profile_missing') {
          // Signed in, but no Zephyr profile yet: keep the session so the user can pick a type.
          const err = new Error('This account has no Zephyr profile yet. Pick your account type to finish setup.');
          err.code = 'profile_missing';
          throw err;
        }
        await sb.auth.signOut();
        setSession(null);
        throw new Error(errMsg(e, "Couldn't load your account"));
      }
    },
    [loadProfile],
  );

  const completeProfile = useCallback(
    async (role) => {
      const sb = await getSupabase();
      const { data: s } = await sb.auth.getSession();
      if (!s?.session) throw new Error('Your sign-in expired — log in again');
      try {
        const { data } = await api.post('/auth/complete-profile', { role });
        setProfile(data);
        setSession(s.session);
        return data;
      } catch (e) {
        throw new Error(errMsg(e, "Couldn't finish setting up your account"));
      }
    },
    [],
  );

  const signUp = useCallback(
    async (email, password, role) => {
      try {
        await api.post('/auth/signup', { email: email.trim().toLowerCase(), password, role });
      } catch (e) {
        throw new Error(errMsg(e, "Couldn't create your account"));
      }
      return signIn(email, password);
    },
    [signIn],
  );

  const signOut = useCallback(async () => {
    const sb = await getSupabase();
    await sb.auth.signOut();
    setSession(null);
    setProfile(null);
    qc.clear();
  }, [qc]);

  const value = useMemo(
    () => ({
      session,
      profile,
      bootError,
      loading: session === undefined,
      signIn,
      signUp,
      signOut,
      completeProfile,
      loadProfile,
      setProfile,
      setSession,
    }),
    [session, profile, bootError, signIn, signUp, signOut, completeProfile, loadProfile],
  );

  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthCtx);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

/** Where a signed-in user belongs. */
export const homeFor = (profile) => (profile?.needs_setup ? '/setup/' : '/dashboard/');

/** Demo mode (NEXT_PUBLIC_DEMO_MODE=true): mock profiles and a role switch, no login. */
const KEY = 'zephyr-mock-role';

const BASE_PROFILES = {
  brand: {
    id: 'mock-brand-1', name: 'Alex Rivera', email: 'alex@brandco.test', company: 'Brandco',
    role: 'brand', avatar_url: null,
    settings: { email_notifications: true, compact_table: false, currency: 'EUR', quarterly_goal: 50000 },
    setup_complete: true, profile_views: 0, needs_setup: false, persona: null,
  },
  artist: {
    id: 'mock-artist-1', name: 'Mara Vale', email: 'mara@indie.test', company: 'Independent',
    role: 'artist', avatar_url: null,
    settings: { email_notifications: true, compact_table: false, currency: 'EUR' },
    setup_complete: true, profile_views: 482, needs_setup: false,
    persona: { genre: 'Indie', audience_size: 250000, engagement_rate: 6.4, bio: 'Indie singer-songwriter.', location: 'Lisbon, PT' },
  },
};

function DemoAuthProvider({ children }) {
  const [role, setRole] = useState('brand');
  const [overrides, setOverrides] = useState({});

  useEffect(() => {
    const saved = window.localStorage.getItem(KEY);
    if (saved === 'artist' || saved === 'brand') setRole(saved);
  }, []);

  const profile = useMemo(() => ({ ...BASE_PROFILES[role], ...overrides }), [role, overrides]);

  const switchRole = useCallback((next) => {
    const r = next === 'artist' || next === 'brand' ? next : role === 'brand' ? 'artist' : 'brand';
    window.localStorage.setItem(KEY, r);
    // Full reload: every page's query cache is keyed without role, so a hard nav guarantees
    // every panel refetches against the new mock profile instead of showing stale data.
    window.location.href = '/dashboard/';
  }, [role]);

  const setProfile = useCallback((patch) => setOverrides((o) => ({ ...o, ...patch })), []);

  const value = useMemo(() => ({
    session: { mock: true },
    profile,
    bootError: null,
    loading: false,
    role,
    switchRole,
    signIn: async () => profile,
    signUp: async () => profile,
    signOut: async () => {},
    loadProfile: async () => profile,
    setProfile,
    setSession: () => {},
  }), [profile, role, switchRole, setProfile]);

  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

/** Picks the demo or the real provider once, at build time. */
export function AuthProvider(props) {
  return DEMO_MODE ? <DemoAuthProvider {...props} /> : <RealAuthProvider {...props} />;
}

