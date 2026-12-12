'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api, errMsg } from './api';
import { getSupabase } from './supabase';

const AuthCtx = createContext(null);

export function AuthProvider({ children }) {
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
      const p = await loadProfile();
      setSession(data.session);
      setBootError(null);
      return p;
    },
    [loadProfile],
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
      loadProfile,
      setProfile,
      setSession,
    }),
    [session, profile, bootError, signIn, signUp, signOut, loadProfile],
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
