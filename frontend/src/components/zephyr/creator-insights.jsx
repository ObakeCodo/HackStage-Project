'use client';

import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { get, put, errMsg } from '@/lib/api';
import { fmtInt, fmtMoney } from '@/lib/format';
import { cn } from '@/lib/utils';
import { SkeletonRows, ZLabel, zb } from './primitives';

const PLATFORM_NAMES = { tiktok: 'TikTok', youtube: 'YouTube', instagram: 'Instagram', spotify: 'Spotify' };

export function useCreatorInsights() {
  return useQuery({ queryKey: ['creator-insights'], queryFn: () => get('/creator/insights') });
}

const SampleTag = () => (
  <span className="rounded-full border border-z-border-strong px-2 py-0.5 font-sans text-[11px] text-z-t4" data-testid="sample-data-tag">
    Sample data
  </span>
);

const NotConnected = ({ what }) => (
  <p className="py-6 font-sans text-[14px] text-z-t3">Connect TikTok on the Account page to see {what}. Until then it stays empty.</p>
);

const fmtDate = (iso) => (iso ? new Date(`${iso}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) : 'No date');

/* ---------- cards on the dashboard, each opens a pop-up ---------- */

const CARD_DEFS = [
  { key: 'posts', title: 'Post performance', summary: (i) => (i?.posts?.items?.length ? `${i.posts.items.length} posts · sample data` : 'Connect a platform to see posts') },
  { key: 'audience', title: 'Audience', summary: (i) => (i?.audience ? `Top country ${i.audience.countries[0].label} ${i.audience.countries[0].pct}% · sample` : 'Connect a platform to see your audience') },
  { key: 'payments', title: 'Earnings & payouts', summary: (i) => (i?.payments ? `${i.payments.items.filter((p) => p.status === 'pending').length} pending payout · sample data` : '') },
  { key: 'rates', title: 'Rate card', summary: (i) => (i?.preferences?.rate_card?.length ? `${i.preferences.rate_card.length} prices set` : 'Add your prices for brands') },
  { key: 'interest', title: 'Brand interest', summary: (i) => `${i?.brand_interest?.brands?.length || 0} brands reached out · ${fmtInt(i?.brand_interest?.profile_views)} profile views` },
  { key: 'deliverables', title: 'Deliverables', summary: (i) => (i?.deliverables?.length ? `${i.deliverables.filter((d) => d.status === 'todo').length} to do · ${i.deliverables.length} total` : 'Deliverables appear when you accept an offer') },
  { key: 'safety', title: 'Brand safety', summary: (i) => (i?.preferences?.brand_exclusions?.length ? `${i.preferences.brand_exclusions.length} categories excluded` : 'No exclusions set') },
];

export function CreatorInsightCards({ insights, loading, currency }) {
  const [open, setOpen] = useState(null);
  return (
    <>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2" data-testid="creator-insight-cards">
        {CARD_DEFS.map((c) => (
          <button
            key={c.key}
            type="button"
            onClick={() => setOpen(c.key)}
            data-testid={`creator-insight-card-${c.key}`}
            className="block w-full rounded-xl border border-z-border bg-z-s1 px-5 pb-4 pt-4 text-left transition-colors duration-150 hover:bg-white/[0.03] z-focus"
          >
            <ZLabel className="mb-2">{c.title}</ZLabel>
            {loading ? <SkeletonRows rows={1} /> : <p className="font-sans text-[14px] text-z-t3">{c.summary(insights)}</p>}
          </button>
        ))}
      </div>
      {open === 'posts' && <PostsDialog insights={insights} onClose={() => setOpen(null)} />}
      {open === 'audience' && <AudienceDialog insights={insights} onClose={() => setOpen(null)} />}
      {open === 'payments' && <PaymentsDialog insights={insights} currency={currency} onClose={() => setOpen(null)} />}
      {open === 'rates' && <RateCardDialog insights={insights} currency={currency} onClose={() => setOpen(null)} />}
      {open === 'interest' && <InterestDialog insights={insights} onClose={() => setOpen(null)} />}
      {open === 'deliverables' && <DeliverablesDialog insights={insights} onClose={() => setOpen(null)} />}
      {open === 'safety' && <SafetyDialog insights={insights} onClose={() => setOpen(null)} />}
    </>
  );
}

const Shell = ({ title, description, onClose, children, testId, wide }) => (
  <Dialog open onOpenChange={(v) => !v && onClose()}>
    <DialogContent className={cn('border-z-border-strong bg-z-s1 text-z-text', wide ? 'max-w-[900px]' : 'max-w-[640px]')} data-testid={testId}>
      <DialogHeader>
        <DialogTitle className="font-display text-[22px] font-normal">{title}</DialogTitle>
        <DialogDescription className="font-sans text-[14px] text-z-t3">{description}</DialogDescription>
      </DialogHeader>
      <div className="mt-2">{children}</div>
    </DialogContent>
  </Dialog>
);

function PostsDialog({ insights, onClose }) {
  const posts = insights?.posts?.items || [];
  return (
    <Shell title="Post performance" description="Posts from your connected platforms." onClose={onClose} testId="insight-dialog-posts" wide>
      <div className="mb-3 flex items-center gap-2"><SampleTag /></div>
      {posts.length ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] font-sans text-[13px]">
            <thead><tr className="border-b border-z-border text-left text-z-t4"><th className="py-2 font-normal">Post</th><th className="py-2 font-normal">Platform</th><th className="py-2 font-normal">Date</th><th className="py-2 text-right font-normal">Views</th><th className="py-2 text-right font-normal">Likes</th><th className="py-2 text-right font-normal">Comments</th><th className="py-2 text-right font-normal">Shares</th></tr></thead>
            <tbody>{posts.map((p) => (
              <tr key={p.id} className="border-b border-z-divider text-z-text">
                <td className="py-2.5">{p.title}</td><td className="py-2.5 text-z-t3">{PLATFORM_NAMES[p.platform] || p.platform}</td><td className="py-2.5 text-z-t3">{p.date}</td>
                <td className="py-2.5 text-right tabular-nums">{fmtInt(p.views)}</td><td className="py-2.5 text-right tabular-nums">{fmtInt(p.likes)}</td><td className="py-2.5 text-right tabular-nums">{fmtInt(p.comments)}</td><td className="py-2.5 text-right tabular-nums">{fmtInt(p.shares)}</td>
              </tr>))}</tbody>
          </table>
        </div>
      ) : <NotConnected what="your posts" />}
    </Shell>
  );
}

function AudienceDialog({ insights, onClose }) {
  const a = insights?.audience;
  const Bars = ({ title, rows }) => (
    <div>
      <ZLabel className="mb-2">{title}</ZLabel>
      <ul className="space-y-2">{rows.map((r) => (
        <li key={r.label} className="grid grid-cols-[110px_1fr_44px] items-center gap-3 font-sans text-[13px]">
          <span className="text-z-t3">{r.label}</span>
          <span className="h-2 rounded-full bg-z-s2"><span className="block h-2 rounded-full bg-z-green" style={{ width: `${r.pct}%` }} /></span>
          <span className="text-right tabular-nums text-z-text">{r.pct}%</span>
        </li>))}</ul>
    </div>
  );
  return (
    <Shell title="Audience" description="Who follows you, from your connected platforms." onClose={onClose} testId="insight-dialog-audience" wide>
      <div className="mb-4 flex items-center gap-2"><SampleTag /></div>
      {a ? (
        <div className="grid gap-6 md:grid-cols-3">
          <Bars title="Age" rows={a.age} />
          <Bars title="Gender" rows={a.gender} />
          <Bars title="Top countries" rows={a.countries} />
          <p className="font-sans text-[13px] text-z-t3 md:col-span-3">Most active: {a.active_hours}</p>
        </div>
      ) : <NotConnected what="your audience" />}
    </Shell>
  );
}

function PaymentsDialog({ insights, currency, onClose }) {
  const items = insights?.payments?.items || [];
  const total = items.reduce((s, p) => s + p.amount, 0);
  const pending = items.filter((p) => p.status === 'pending').reduce((s, p) => s + p.amount, 0);
  return (
    <Shell title="Earnings & payouts" description="What each campaign pays and its payout status." onClose={onClose} testId="insight-dialog-payments" wide>
      <div className="mb-4 flex items-center gap-3"><SampleTag /><span className="font-sans text-[13px] text-z-t3">Total {fmtMoney(total, currency)} · pending {fmtMoney(pending, currency)}</span></div>
      <ul className="divide-y divide-z-border">{items.map((p) => (
        <li key={p.id} className="flex items-center justify-between gap-4 py-3 font-sans text-[14px]">
          <div><p className="text-z-text">{p.campaign}</p><p className="text-[13px] text-z-t4">{p.brand} · {p.date}</p></div>
          <div className="flex items-center gap-4"><span className="capitalize text-z-t3">{p.status}</span><span className="tabular-nums text-z-text">{fmtMoney(p.amount, currency)}</span></div>
        </li>))}</ul>
    </Shell>
  );
}

function RateCardDialog({ insights, currency, onClose }) {
  const qc = useQueryClient();
  const [rows, setRows] = useState(() => (insights?.preferences?.rate_card || []).map((r) => ({ ...r, price: String(r.price) })));
  const save = useMutation({
    mutationFn: () => put('/me/creator-preferences', {
      rate_card: rows.filter((r) => r.label.trim()).map((r) => ({ label: r.label.trim(), price: Number(r.price) || 0 })),
      brand_exclusions: insights?.preferences?.brand_exclusions || [],
    }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['creator-insights'] }); toast.success('Rate card saved'); onClose(); },
    onError: (e) => toast.error(errMsg(e, "Couldn't save the rate card")),
  });
  const setRow = (i, patch) => setRows((r) => r.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  return (
    <Shell title="Rate card" description="Your prices, shown to brands when they build a campaign." onClose={onClose} testId="insight-dialog-rates">
      <ul className="space-y-2">{rows.map((r, i) => (
        <li key={i} className="flex items-center gap-2">
          <Input value={r.label} onChange={(e) => setRow(i, { label: e.target.value })} placeholder="e.g. TikTok video" maxLength={60} className="flex-1" data-testid={`rate-label-${i}`} />
          <Input value={r.price} onChange={(e) => setRow(i, { price: e.target.value })} inputMode="decimal" placeholder="0" className="w-[120px]" data-testid={`rate-price-${i}`} />
          <span className="w-6 text-center text-z-t4">{currency === 'RON' ? 'RON' : '€'}</span>
          <Button type="button" variant="outline" onClick={() => setRows((x) => x.filter((_, j) => j !== i))} className={cn(zb.outline, 'h-9')}>Remove</Button>
        </li>))}</ul>
      <div className="mt-4 flex items-center justify-between">
        <Button type="button" disabled={rows.length >= 12} onClick={() => setRows((x) => [...x, { label: '', price: '' }])} className={cn(zb.outline, 'h-9')} data-testid="rate-add-button">Add price</Button>
        <Button type="button" disabled={save.isPending} onClick={() => save.mutate()} className={cn(zb.primary, 'h-9')} data-testid="rate-save-button">{save.isPending ? 'Saving…' : 'Save'}</Button>
      </div>
    </Shell>
  );
}

function InterestDialog({ insights, onClose }) {
  const brands = insights?.brand_interest?.brands || [];
  const label = { offer: 'Offer sent', accepted: 'Accepted', declined: 'Declined', pending: 'Pending' };
  return (
    <Shell title="Brand interest" description="Brands that have sent you an offer, and how many people viewed your profile." onClose={onClose} testId="insight-dialog-interest">
      <p className="mb-4 font-sans text-[14px] text-z-text">Profile views: <span className="tabular-nums">{fmtInt(insights?.brand_interest?.profile_views)}</span></p>
      {brands.length ? (
        <ul className="divide-y divide-z-border">{brands.map((b, i) => (
          <li key={i} className="flex items-center justify-between gap-4 py-3 font-sans text-[14px]"><div><p className="text-z-text">{b.brand}</p><p className="text-[13px] text-z-t4">{b.goal}</p></div><span className="text-z-t3">{label[b.status] || b.status}</span></li>))}</ul>
      ) : <p className="py-6 font-sans text-[14px] text-z-t3">No brands have sent you an offer yet.</p>}
    </Shell>
  );
}

function DeliverablesDialog({ insights, onClose }) {
  return (
    <Shell title="Deliverables" description="What you owe each brand, with due dates and post links." onClose={onClose} testId="insight-dialog-deliverables" wide>
      <DeliverablesList items={insights?.deliverables || []} />
    </Shell>
  );
}

export function DeliverablesList({ items }) {
  const qc = useQueryClient();
  const save = useMutation({
    mutationFn: ({ id, body }) => put(`/deliverables/${id}`, body),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['creator-insights'] }); toast.success('Saved'); },
    onError: (e) => toast.error(errMsg(e, "Couldn't save")),
  });
  return items.length ? (
    <ul className="space-y-3">{items.map((d) => <DeliverableRow key={d.id} d={d} save={save} />)}</ul>
  ) : <p className="py-6 font-sans text-[14px] text-z-t3">Deliverables appear here when you accept an offer.</p>;
}

function DeliverableRow({ d, save }) {
  const [url, setUrl] = useState(d.post_url || '');
  return (
    <li className="rounded-lg border border-z-border p-4 font-sans text-[14px]" data-testid={`deliverable-${d.id}`}>
      <div className="flex items-center justify-between gap-4">
        <div><p className="text-z-text">{d.title} · {d.campaign || 'Campaign'}</p><p className="text-[13px] text-z-t4">{d.brand || ''} · due {fmtDate(d.due_date)}</p></div>
        <span className="capitalize text-z-t3" data-testid={`deliverable-status-${d.id}`}>{d.status}</span>
      </div>
      <div className="mt-3 flex items-center gap-2">
        <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="Paste your post link (https://…)" maxLength={500} className="flex-1" data-testid={`deliverable-url-${d.id}`} />
        <Button type="button" disabled={save.isPending} onClick={() => save.mutate({ id: d.id, body: url.trim() ? { post_url: url.trim(), status: 'submitted' } : { post_url: '' } })} className={cn(zb.outline, 'h-9')} data-testid={`deliverable-submit-${d.id}`}>
          Submit link
        </Button>
      </div>
    </li>
  );
}

function SafetyDialog({ insights, onClose }) {
  const qc = useQueryClient();
  const options = insights?.preferences?.options || [];
  const [picked, setPicked] = useState(() => new Set(insights?.preferences?.brand_exclusions || []));
  const save = useMutation({
    mutationFn: () => put('/me/creator-preferences', {
      rate_card: insights?.preferences?.rate_card || [],
      brand_exclusions: [...picked],
    }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['creator-insights'] }); toast.success('Brand safety saved'); onClose(); },
    onError: (e) => toast.error(errMsg(e, "Couldn't save")),
  });
  const toggle = (o) => setPicked((s) => { const n = new Set(s); n.has(o) ? n.delete(o) : n.add(o); return n; });
  return (
    <Shell title="Brand safety" description="Categories you'd rather not promote. Saved now; the matcher doesn't use them yet." onClose={onClose} testId="insight-dialog-safety">
      <ul className="grid grid-cols-2 gap-2">{options.map((o) => (
        <li key={o}><label className="flex cursor-pointer items-center gap-3 rounded-lg border border-z-border p-3 font-sans text-[14px] text-z-text">
          <input type="checkbox" checked={picked.has(o)} onChange={() => toggle(o)} data-testid={`safety-${o.toLowerCase().replace(/\s+/g, '-')}`} className="size-4 accent-[var(--z-green,#4f7a5b)]" />{o}
        </label></li>))}</ul>
      <div className="mt-4 flex justify-end"><Button type="button" disabled={save.isPending} onClick={() => save.mutate()} className={cn(zb.primary, 'h-9')} data-testid="safety-save-button">{save.isPending ? 'Saving…' : 'Save'}</Button></div>
    </Shell>
  );
}

/* ---------- pages: calendar and growth ---------- */

export function CalendarList({ items }) {
  const upcoming = items.filter((d) => d.status !== 'approved');
  if (!upcoming.length) return <p className="py-6 font-sans text-[14px] text-z-t3">No deadlines yet. They appear when you accept an offer.</p>;
  return (
    <ul className="divide-y divide-z-border rounded-xl border border-z-border bg-z-s1 px-5">{upcoming.map((d) => (
      <li key={d.id} className="flex items-center justify-between gap-4 py-3.5 font-sans text-[14px]">
        <div className="min-w-0"><p className="truncate text-z-text">{d.title}</p><p className="text-[13px] text-z-t4">{d.campaign || 'Campaign'}{d.brand ? ` · ${d.brand}` : ''}</p></div>
        <div className="shrink-0 text-right"><p className="text-z-text">{fmtDate(d.due_date)}</p><p className="text-[13px] capitalize text-z-t4">{d.status}</p></div>
      </li>))}</ul>
  );
}

export function GrowthChart({ growth }) {
  if (!growth) return <p className="py-6 font-sans text-[14px] text-z-t3">Connect TikTok on the Account page to see your follower growth.</p>;
  return (
    <div className="rounded-xl border border-z-border bg-z-s1 px-5 py-5">
      <div className="mb-3 flex items-center justify-between"><ZLabel>Followers</ZLabel><SampleTag /></div>
      <Sparkline points={growth.points} />
    </div>
  );
}

function Sparkline({ points }) {
  const min = Math.min(...points), max = Math.max(...points), w = 600, h = 180;
  const xy = points.map((v, i) => `${(i / (points.length - 1)) * w},${h - ((v - min) / (max - min || 1)) * (h - 12) - 6}`).join(' ');
  return (
    <div>
      <svg viewBox={`0 0 ${w} ${h}`} className="h-[180px] w-full" role="img" aria-label="Follower growth, sample data">
        <polyline points={xy} fill="none" stroke="var(--z-green, #4f7a5b)" strokeWidth="3" />
      </svg>
      <p className="mt-2 font-sans text-[13px] text-z-t3">{fmtInt(points[points.length - 1])} followers · sample data</p>
    </div>
  );
}
