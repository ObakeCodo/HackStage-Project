export const STAGES = [
  { key: 'prospecting', label: 'Prospecting' },
  { key: 'in_progress', label: 'In progress' },
  { key: 'live', label: 'Live' },
  { key: 'completed', label: 'Completed' },
];

export const stageLabel = (k) => STAGES.find((s) => s.key === k)?.label || 'Prospecting';

export function fmtMoney(v, currency = 'EUR') {
  const n = Number(v || 0);
  try {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency, maximumFractionDigits: 0 }).format(n);
  } catch {
    return `${currency} ${Math.round(n).toLocaleString('en-US')}`;
  }
}

export const currencyPrefix = (currency) => (currency === 'RON' ? 'RON' : '€');

export function fmtCompact(v) {
  const n = Number(v || 0);
  if (n >= 1e6) return `${+(n / 1e6).toFixed(n >= 1e7 ? 0 : 1)}M`;
  if (n >= 1e3) return `${+(n / 1e3).toFixed(n >= 1e4 ? 0 : 1)}K`;
  return String(n);
}

export const fmtInt = (v) => Number(v || 0).toLocaleString('en-US');

export const digitsOnly = (s) => String(s ?? '').replace(/[^\d]/g, '');

export function initials(name = '') {
  return (
    String(name)
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((s) => s[0])
      .join('')
      .toUpperCase() || 'Z'
  );
}

export function timeAgo(iso) {
  if (!iso) return '';
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

export const settingsOf = (profile) => ({
  email_notifications: profile?.settings?.email_notifications ?? true,
  compact_table: profile?.settings?.compact_table ?? false,
  currency: profile?.settings?.currency || 'EUR',
  quarterly_goal: profile?.settings?.quarterly_goal ?? 50000,
});
