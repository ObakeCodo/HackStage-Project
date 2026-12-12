'use client';

import axios from 'axios';
import { API_BASE } from './config';
import { getSupabase } from './supabase';
import { DEMO_MODE } from './demo';
import { mockRoute } from './mock-data';

/** `/me`, `/me/settings` and `/artist/setup` return `{__patch: {...}}` in demo mode. Unwrap it to a
 *  plain profile patch, which callers feed straight into useAuth().setProfile(). */
function unwrap(result) {
  if (result && typeof result === 'object' && '__patch' in result) return result.__patch;
  return result;
}

const realApi = axios.create({ baseURL: API_BASE, timeout: 90000 });

realApi.interceptors.request.use(async (config) => {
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

const demoApi = {
  get: async (url, cfg) => ({ data: await mockRoute('GET', url, { params: cfg?.params }) }),
  post: async (url, body) => ({ data: unwrap(await mockRoute('POST', url, { body })) }),
  put: async (url, body) => ({ data: unwrap(await mockRoute('PUT', url, { body })) }),
  patch: async (url, body) => ({ data: await mockRoute('PATCH', url, { body }) }),
};

export const api = DEMO_MODE ? demoApi : realApi;

export const get = (url, params) => (DEMO_MODE ? mockRoute('GET', url, { params }) : api.get(url, { params }).then((r) => r.data));
export const post = (url, body) => (DEMO_MODE ? mockRoute('POST', url, { body }).then(unwrap) : api.post(url, body).then((r) => r.data));
export const put = (url, body) => (DEMO_MODE ? mockRoute('PUT', url, { body }).then(unwrap) : api.put(url, body).then((r) => r.data));
export const patch = (url, body) => (DEMO_MODE ? mockRoute('PATCH', url, { body }) : api.patch(url, body).then((r) => r.data));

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
