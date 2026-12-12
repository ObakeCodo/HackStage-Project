'use client';

import axios from 'axios';
import { API_BASE } from './config';
import { getSupabase } from './supabase';

export const api = axios.create({ baseURL: API_BASE, timeout: 90000 });

api.interceptors.request.use(async (config) => {
  try {
    const sb = await getSupabase();
    const { data } = await sb.auth.getSession();
    const token = data?.session?.access_token;
    if (token) config.headers.Authorization = `Bearer ${token}`;
  } catch {
    /* public endpoints still work without a session */
  }
  return config;
});

export const get = (url, params) => api.get(url, { params }).then((r) => r.data);
export const post = (url, body) => api.post(url, body).then((r) => r.data);
export const put = (url, body) => api.put(url, body).then((r) => r.data);
export const patch = (url, body) => api.patch(url, body).then((r) => r.data);

export function errMsg(e, fallback = 'Something went wrong — please try again') {
  const d = e?.response?.data?.detail;
  if (typeof d === 'string' && d && d !== 'ai_unavailable') return d;
  if (Array.isArray(d) && d.length) {
    const m = d[0]?.msg || '';
    return m.replace(/^Value error, /, '') || fallback;
  }
  if (e?.response?.status === 429) return 'Too many attempts — try again in a minute';
  if (e?.message === 'Network Error' || e?.code === 'ECONNABORTED') return "Can't reach Zephyr right now — check your connection";
  return fallback;
}

export const isAiUnavailable = (e) => e?.response?.status === 503 || e?.response?.data?.detail === 'ai_unavailable';
