'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { api, get, put, errMsg } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { DEMO_MODE } from '@/lib/demo';
import { fmtCompact, settingsOf } from '@/lib/format';
import { cn } from '@/lib/utils';
import { RolePill, ZAvatar, ZSwitch, zb } from '@/components/zephyr/primitives';
import { DEFAULT_OPTIONS } from '@/components/zephyr/form-bits';

const tabCls =
  'relative h-11 rounded-none bg-transparent px-0 pb-3 pt-0 font-display text-[19px] font-normal text-z-t4 shadow-none transition-colors duration-150 hover:text-z-t2 data-[state=active]:bg-transparent data-[state=active]:text-z-text data-[state=active]:shadow-none after:absolute after:inset-x-0 after:bottom-[-1px] after:h-[2px] after:rounded-full after:bg-transparent data-[state=active]:after:bg-z-soft focus-visible:ring-2 focus-visible:ring-[var(--z-ring)] focus-visible:ring-offset-0';
const labelCls = 'font-sans text-[16px] font-normal text-z-t3';

export default function AccountPage() {
  return (
    <div data-testid="account-page">
      <h1 className="font-display text-[44px] font-normal leading-tight text-z-text">Account</h1>
      <Tabs defaultValue="profile" className="mt-6">
        <TabsList className="h-auto w-full justify-start gap-8 rounded-none border-b border-z-divider bg-transparent p-0">
          <TabsTrigger value="profile" data-testid="account-tab-profile" className={tabCls}>
            Profile
          </TabsTrigger>
          <TabsTrigger value="general" data-testid="account-tab-general" className={tabCls}>
            General settings
          </TabsTrigger>
        </TabsList>
        <TabsContent value="profile" className="mt-10">
          {DEMO_MODE && <RoleSwitcher />}
          <ProfileTab />
          <SocialAccountsSection />
        </TabsContent>
        <TabsContent value="general" className="mt-10">
          <GeneralTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function ProfileTab() {
  const { profile, setProfile } = useAuth();
  const router = useRouter();
  const qc = useQueryClient();
  const fileRef = useRef(null);
  const [form, setForm] = useState({ name: '', email: '', company: '', industry: '' });
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    if (profile) setForm({ name: profile.name || '', email: profile.email || '', company: profile.company || '', industry: profile.industry || '' });
  }, [profile]);

  const dirty =
    !!profile && (form.name !== (profile.name || '') || form.email !== (profile.email || '') || form.company !== (profile.company || '') || form.industry !== (profile.industry || ''));

  const save = async (e) => {
    e.preventDefault();
    const errs = {};
    if (!form.name.trim()) errs.name = 'Enter your name';
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) errs.email = 'Enter a valid email';
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setSaving(true);
    try {
      const p = await put('/me', {
        name: form.name.trim(), email: form.email.trim(), company: form.company.trim(),
        ...(profile?.role === 'brand' ? { industry: form.industry } : {}),
      });
      setProfile(p);
      qc.invalidateQueries();
      toast.success('Profile saved');
    } catch (err) {
      toast.error(errMsg(err, "Couldn't save your profile"));
    } finally {
      setSaving(false);
    }
  };

  const upload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!/^image\/(png|jpeg|webp|gif)$/.test(file.type)) return toast.error('Use a PNG, JPG, WEBP or GIF image');
    if (file.size > 3 * 1024 * 1024) return toast.error('Image must be under 3 MB');
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const { data } = await api.post('/me/avatar', fd);
      setProfile(data);
      toast.success('Photo updated');
    } catch (err) {
      toast.error(errMsg(err, "Couldn't upload the photo"));
    } finally {
      setUploading(false);
    }
  };

  return (
    <form
      onSubmit={save}
      noValidate
      data-testid="account-profile-form"
      className="z-glow grid max-w-[884px] gap-10 rounded-xl border border-[#33463a] bg-z-s1 p-8 md:grid-cols-[minmax(0,330px)_1fr] md:p-10"
    >
      <div className="flex flex-col items-center">
        <div className="relative">
          <ZAvatar src={profile?.avatar_url} name={profile?.name} size={240} testId="account-avatar" className={cn(uploading && 'animate-z-pulse')} />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={uploading}
            aria-label="Change photo"
            data-testid="account-avatar-edit-button"
            className="absolute bottom-2 right-5 grid size-11 place-items-center rounded-full border border-z-border-strong bg-z-s4 text-z-t2 transition-colors duration-150 hover:bg-[#2c3236] hover:text-z-text disabled:opacity-60 z-focus"
          >
            <Pencil className="size-[18px]" strokeWidth={1.6} />
          </button>
          <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="hidden" onChange={upload} data-testid="account-avatar-file-input" />
        </div>
        {uploading && <p className="mt-3 font-sans text-[13px] text-z-t4">Uploading…</p>}
      </div>

      <div className="space-y-5">
        <div className="space-y-2">
          <Label htmlFor="acc-name" className={labelCls}>
            Full name
          </Label>
          <div className="relative">
            <Input
              id="acc-name"
              value={form.name}
              maxLength={80}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              aria-invalid={!!errors.name}
              data-testid="account-name-input"
              className="z-field h-[46px] pr-24 text-[17px]"
            />
            <RolePill role={profile?.role} testId="account-role-pill" className="absolute right-3.5 top-1/2 -translate-y-1/2" />
          </div>
          {errors.name && <p className="font-sans text-[12px] text-z-err">{errors.name}</p>}
        </div>
        <div className="space-y-2">
          <Label htmlFor="acc-email" className={labelCls}>
            Email
          </Label>
          <Input
            id="acc-email"
            type="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            aria-invalid={!!errors.email}
            data-testid="account-email-input"
            className="z-field h-[46px] text-[17px]"
          />
          {errors.email && <p className="font-sans text-[12px] text-z-err">{errors.email}</p>}
        </div>
        <div className="space-y-2">
          <Label htmlFor="acc-company" className={labelCls}>
            {profile?.role === 'artist' ? 'Label or management' : 'Company'}
          </Label>
          <Input
            id="acc-company"
            value={form.company}
            maxLength={80}
            placeholder={profile?.role === 'artist' ? 'Independent' : 'Your company'}
            onChange={(e) => setForm({ ...form, company: e.target.value })}
            data-testid="account-company-input"
            className="z-field h-[46px] text-[17px]"
          />
        </div>
        {profile?.role === 'brand' && (
          <div className="space-y-2">
            <Label className={labelCls}>Industry</Label>
            <Select value={form.industry} onValueChange={(v) => v && setForm({ ...form, industry: v })}>
              <SelectTrigger data-testid="account-industry-select" className="z-field h-[46px] text-[17px] data-[placeholder]:text-z-t4">
                <SelectValue placeholder="Pick your industry" />
              </SelectTrigger>
              <SelectContent className="border-z-border-strong bg-z-s3 text-z-text">
                {DEFAULT_OPTIONS.industries.map((o) => (
                  <SelectItem key={o} value={o}>{o}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="font-sans text-[12px] text-z-t4">Creators who don&apos;t promote your industry are left out of your matches.</p>
          </div>
        )}
        <div className="flex flex-wrap items-center gap-4 pt-1">
          <Button type="submit" disabled={saving || !dirty} data-testid="account-profile-save-button" className={cn(zb.outlineRect, 'h-[42px] text-[16px] font-normal')}>
            {saving ? 'Saving…' : 'Save changes'}
          </Button>
          {profile?.role === 'artist' && (
            <button type="button" onClick={() => router.push('/setup/?edit=1')} data-testid="account-edit-artist-profile-link" className={cn(zb.quiet, 'text-[14px]')}>
              Edit creator profile
              {profile?.persona ? ` (${profile.persona.genre} · ${fmtCompact(profile.persona.audience_size)})` : ''}
            </button>
          )}
        </div>
      </div>
    </form>
  );
}

function GeneralTab() {
  const { profile, setProfile } = useAuth();
  const qc = useQueryClient();
  const [s, setS] = useState(settingsOf(profile));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setS(settingsOf(profile));
  }, [profile]);

  const cur = settingsOf(profile);
  const dirty = s.email_notifications !== cur.email_notifications || s.compact_table !== cur.compact_table || s.currency !== cur.currency;

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const p = await put('/me/settings', s);
      setProfile(p);
      qc.invalidateQueries();
      toast.success('Settings saved');
    } catch (err) {
      toast.error(errMsg(err, "Couldn't save your settings"));
    } finally {
      setSaving(false);
    }
  };


  return (
    <form onSubmit={save} data-testid="account-general-form" className="z-glow max-w-[884px] rounded-xl border border-[#33463a] bg-z-s1 p-8 md:p-10">
      <div className="grid max-w-[404px] grid-cols-[1fr_auto] items-center gap-y-7">
        <Label htmlFor="set-notifications" className="font-sans text-[18px] font-normal text-z-text">
          Email notifications
        </Label>
        <ZSwitch
          id="set-notifications"
          checked={s.email_notifications}
          onCheckedChange={(v) => setS({ ...s, email_notifications: v })}
          data-testid="settings-email-notifications-switch"
        />
        <Label htmlFor="set-compact" className="font-sans text-[18px] font-normal text-z-text">
          Compact table view
        </Label>
        <ZSwitch
          id="set-compact"
          checked={s.compact_table}
          onCheckedChange={(v) => setS({ ...s, compact_table: v })}
          data-testid="settings-compact-table-switch"
        />
      </div>
      <div className="mt-8 max-w-[404px] space-y-2">
        <Label className="font-sans text-[17px] font-normal text-z-t3">Default currency</Label>
        <Select value={s.currency} onValueChange={(v) => setS({ ...s, currency: v })}>
          <SelectTrigger data-testid="settings-currency-select" className="z-field h-[50px] bg-z-s2 text-[17px]">
            <SelectValue />
          </SelectTrigger>
          <SelectContent className="border-z-border-strong bg-z-s3 text-z-text">
            <SelectItem value="EUR" data-testid="settings-currency-option-eur">
              EUR
            </SelectItem>
            <SelectItem value="RON" data-testid="settings-currency-option-ron">
              RON
            </SelectItem>
          </SelectContent>
        </Select>
      </div>
      <p className="mt-3 max-w-[404px] font-sans text-[13px] text-z-t4">
        Notifications email you when a creator accepts or declines an offer. Compact view tightens list rows.
      </p>
      <Button
        type="submit"
        disabled={saving || !dirty}
        data-testid="account-settings-save-button"
        className={cn(zb.primary, 'mt-8 h-[50px] rounded-[6px] px-5 text-[18px] font-normal')}
      >
        {saving ? 'Saving…' : 'Save changes'}
      </Button>
    </form>
  );
}

/** Demo mode only: flips between the seeded brand and creator profiles. */
function RoleSwitcher() {
  const { profile, switchRole } = useAuth();
  const isBrand = profile?.role === 'brand';
  return (
    <div className="z-glow mb-6 flex max-w-[884px] items-center justify-between gap-4 rounded-xl border border-[#33463a] bg-z-s1 p-5">
      <div>
        <p className="font-display text-[16px] text-z-text">Viewing as {isBrand ? 'Brand / Agency' : 'Creator'}</p>
        <p className="mt-0.5 font-sans text-[13px] text-z-t4">Demo mode: switch accounts instantly, no sign-out required.</p>
      </div>
      <Button type="button" onClick={() => switchRole()} data-testid="account-switch-role-button" className={cn(zb.outlineRect, 'h-10 shrink-0 text-[14px] font-normal')}>
        Switch to {isBrand ? 'Creator' : 'Brand'}
      </Button>
    </div>
  );
}

const SOCIAL_LABELS = { tiktok: 'TikTok', youtube: 'YouTube', instagram: 'Instagram', spotify: 'Spotify' };

function SocialAccountsSection() {
  const { profile } = useAuth();
  return profile?.role === 'artist' ? <SocialAccounts /> : null;
}

/** Creators connect their own platform accounts (with consent) to show analytics. */
function SocialAccounts() {
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ['analytics'], queryFn: () => get('/analytics') });
  const toggle = useMutation({
    mutationFn: ({ key, connected }) => put(`/me/social/${key}`, { connected }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['analytics'] }),
    onError: (e) => toast.error(errMsg(e, "Couldn't update that account")),
  });
  const social = q.data?.social || {};
  return (
    <section data-testid="account-social-accounts" className="mt-10 max-w-[884px] rounded-xl border border-z-border bg-z-s1 p-5">
      <h2 className="font-display text-[22px] font-normal text-z-text">Social accounts</h2>
      <p className="mt-1 font-sans text-[14px] text-z-t3">Connect your accounts to show their analytics on the Analytics page. You can disconnect at any time.</p>
      <ul className="mt-4 divide-y divide-z-border">
        {Object.keys(SOCIAL_LABELS).map((key) => {
          const a = social[key] || {};
          const restricted = key === 'spotify';
          return (
            <li key={key} className="flex items-center justify-between gap-4 py-3">
              <div>
                <p className="font-sans text-[15px] text-z-text">{SOCIAL_LABELS[key]}</p>
                <p className="font-sans text-[13px] text-z-t4">
                  {a.connected ? a.handle : restricted ? 'Needs Spotify approval before it can connect' : 'Not connected'}
                </p>
              </div>
              <Button
                type="button"
                disabled={restricted || toggle.isPending}
                onClick={() => toggle.mutate({ key, connected: !a.connected })}
                data-testid={`account-social-${key}-button`}
                className={cn(zb.outlineRect, 'h-9 text-[14px] font-normal')}
              >
                {a.connected ? 'Disconnect' : 'Connect'}
              </Button>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
