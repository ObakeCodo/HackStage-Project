'use client';

import Link from 'next/link';
import { homeFor, useAuth } from '@/lib/auth';
import { AuthMark } from '@/components/zephyr/brand';
import { cn } from '@/lib/utils';

/** Public landing page. Always shown at `/`; signed-in visitors get an "Open dashboard" button instead
 *  of being redirected, and logging out lands here. */

const EXAMPLE = {
  brief: 'Sugar-free energy drink launch',
  facts: ['Romania', '18–24', 'TikTok + Instagram', '€30,000 for 6 creators'],
  creators: [
    { name: 'Mara Vale', category: 'Music', score: 92, why: 'Romania 18–24 audience, short videos on TikTok' },
    { name: 'Tudor Ilie', category: 'Gaming', score: 87, why: 'Late-night streams fit the product, rate under budget' },
    { name: 'Ioana Marin', category: 'Lifestyle', score: 74, why: 'Strong engagement, audience skews older' },
    { name: 'Radu Stan', category: 'Comedy', score: 38, why: 'Explicit content, the brief rules it out', capped: true },
  ],
  breakdown: [
    ['Niche & content', 94],
    ['Audience match', 88],
    ['Budget fit', 92],
  ],
};

const STEPS = [
  { title: 'Describe the campaign', body: 'Product, audience, platforms, deliverables and budget, in a three-step brief.' },
  { title: 'Zephyr filters the roster', body: 'Creators who are over budget, on the wrong platforms or exclude your industry drop out first.' },
  { title: 'Every creator gets a Fit Score', body: 'Gemini scores seven criteria with a reason for each. You see the whole breakdown.' },
  { title: 'Send the offer', body: 'One click emails the creator. They accept or decline, and you can draft the UGC script.' },
];

const WEIGHTS = [
  { label: 'Niche & content', pct: 30, tone: 'bg-z-green' },
  { label: 'Audience match', pct: 25, tone: 'bg-[#6fd393]' },
  { label: 'Engagement', pct: 15, tone: 'bg-[#93dfad]' },
  { label: 'Budget fit', pct: 10, tone: 'bg-[#d4a94a]' },
  { label: 'Platform & deliverables', pct: 10, tone: 'bg-[#e2c27a]' },
  { label: 'Track record', pct: 5, tone: 'bg-[#8a9690]' },
  { label: 'Brand safety', pct: 5, tone: 'bg-[#b7c1bc]' },
];

const btnPrimary =
  'inline-flex h-11 items-center justify-center rounded-[10px] bg-z-green px-5 font-sans text-[15px] font-semibold text-z-on-green transition-colors duration-150 hover:bg-z-green-hover z-focus';
const btnQuiet =
  'inline-flex h-11 items-center justify-center rounded-[10px] border border-z-border-strong px-5 font-sans text-[15px] font-medium text-z-text transition-colors duration-150 hover:bg-white/[0.05] z-focus';

const scoreTone = (s) => (s >= 85 ? 'bg-[#d4a94a] text-[#1a1407]' : s >= 60 ? 'bg-[#c6cfca] text-[#111]' : 'bg-[#3a2622] text-[#f0b8ad]');

export default function Landing() {
  const { session, profile } = useAuth();
  const signedIn = !!(session && profile);

  return (
    <main className="min-h-dvh overflow-x-clip bg-z-canvas text-z-text" data-testid="landing">
      <header className="mx-auto flex max-w-[1180px] items-center justify-between px-6 py-5">
        <Link href="/" className="flex items-center gap-2.5 rounded-md z-focus" aria-label="Zephyr home">
          <AuthMark className="size-7" />
          <span className="font-display text-[22px] font-semibold">Zephyr</span>
        </Link>
        <nav className="flex items-center gap-2">
          {signedIn ? (
            <Link href={homeFor(profile)} className={btnPrimary} data-testid="landing-open-dashboard">
              Open dashboard
            </Link>
          ) : (
            <>
              <Link href="/login/" className="hidden h-11 items-center rounded-[10px] px-4 font-sans text-[15px] text-z-t2 hover:text-z-text sm:inline-flex z-focus" data-testid="landing-login">
                Log in
              </Link>
              <Link href="/login/?tab=signup" className={btnPrimary} data-testid="landing-signup">
                Get started
              </Link>
            </>
          )}
        </nav>
      </header>

      {/* Hero: the headline on the left, an example brief resolving into ranked creators on the right */}
      <section className="mx-auto grid max-w-[1180px] grid-cols-[minmax(0,1fr)] items-center gap-12 px-6 pb-20 pt-10 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] lg:pt-16">
        <div>
          <h1 className="max-w-[13ch] font-display text-[44px] font-semibold leading-[1.04] tracking-[-0.02em] sm:text-[58px]">
            Find the creators your campaign is really about.
          </h1>
          <p className="mt-6 max-w-[46ch] font-sans text-[18px] leading-[1.6] text-z-t2">
            Describe the campaign once. Zephyr filters the roster, scores every creator on seven criteria and tells you
            why, so you send offers to the right people instead of the usual ones.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            {signedIn ? (
              <Link href={homeFor(profile)} className={btnPrimary}>Open dashboard</Link>
            ) : (
              <>
                <Link href="/login/?tab=signup&role=brand" className={btnPrimary} data-testid="landing-cta-brand">
                  Create a brand account
                </Link>
                <Link href="/login/?tab=signup&role=artist" className={btnQuiet} data-testid="landing-cta-creator">
                  Join as a creator
                </Link>
              </>
            )}
          </div>
          <p className="mt-5 font-sans text-[14px] text-z-t4">For brands, agencies, artists and content creators.</p>
        </div>

        <BriefDemo />
      </section>

      {/* How it works: a real four-step sequence */}
      <section className="border-t border-z-border" aria-labelledby="how-title">
        <div className="mx-auto max-w-[1180px] px-6 py-20">
          <h2 id="how-title" className="font-display text-[30px] font-semibold tracking-[-0.01em]">How a brief becomes a campaign</h2>
          <ol className="mt-10 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s, i) => (
              <li key={s.title} className="relative border-t border-z-border-strong pt-5">
                <span className="absolute -top-[13px] left-0 grid size-6 place-items-center rounded-full bg-z-canvas font-display text-[13px] font-semibold text-z-green ring-1 ring-z-border-strong">
                  {i + 1}
                </span>
                <h3 className="font-display text-[19px] font-semibold">{s.title}</h3>
                <p className="mt-2 max-w-[34ch] font-sans text-[15px] leading-[1.6] text-z-t3">{s.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Scoring transparency: one bar showing how the 100 points are split */}
      <section className="border-t border-z-border" aria-labelledby="score-title">
        <div className="mx-auto grid max-w-[1180px] gap-10 px-6 py-20 lg:grid-cols-[0.8fr_1.2fr] lg:items-center">
          <div>
            <h2 id="score-title" className="font-display text-[30px] font-semibold tracking-[-0.01em]">A score you can argue with</h2>
            <p className="mt-4 max-w-[44ch] font-sans text-[16px] leading-[1.65] text-z-t2">
              The AI judges each criterion and writes down why. The weights are fixed and the same for everyone, so two
              brands with the same brief get the same ranking. If a creator is a brand-safety risk, their score is capped,
              however well they fit otherwise.
            </p>
          </div>
          <div>
            <div className="flex h-12 overflow-hidden rounded-[10px]" role="img" aria-label="Fit Score weights: niche 30%, audience 25%, engagement 15%, budget 10%, platform 10%, track record 5%, brand safety 5%">
              {WEIGHTS.map((w) => (
                <div key={w.label} className={cn(w.tone, 'border-r border-z-canvas last:border-r-0')} style={{ width: `${w.pct}%` }} />
              ))}
            </div>
            <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-2.5 sm:grid-cols-4">
              {WEIGHTS.map((w) => (
                <div key={w.label} className="flex items-start gap-2">
                  <span className={cn('mt-[6px] size-2.5 shrink-0 rounded-[3px]', w.tone)} aria-hidden="true" />
                  <div>
                    <dt className="font-sans text-[13px] leading-snug text-z-t2">{w.label}</dt>
                    <dd className="font-display text-[15px] font-semibold">{w.pct}%</dd>
                  </div>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      {/* Two audiences, side by side */}
      <section className="border-t border-z-border" aria-label="Who Zephyr is for">
        <div className="mx-auto grid max-w-[1180px] gap-12 px-6 py-20 md:grid-cols-2 md:gap-0 md:divide-x md:divide-z-border">
          <Audience
            title="For brands and agencies"
            points={[
              'A three-step brief instead of a spreadsheet and a WhatsApp thread',
              'Ranked creators with the reasoning behind every score',
              'Offers sent by email, answers tracked in one place',
              'UGC scripts drafted for the creators who accept',
            ]}
            cta={{ href: '/login/?tab=signup&role=brand', label: 'Create a brand account', testId: 'landing-audience-brand' }}
            signedIn={signedIn}
            className="md:pr-12"
          />
          <Audience
            title="For artists and creators"
            points={[
              'Briefs that fit your audience, not just your follower count',
              'See exactly why you matched before you say yes',
              'Your rate card and the brands you won’t promote are respected',
              'Deliverables, deadlines and earnings in one dashboard',
            ]}
            cta={{ href: '/login/?tab=signup&role=artist', label: 'Join as a creator', testId: 'landing-audience-creator' }}
            signedIn={signedIn}
            className="md:pl-12"
          />
        </div>
      </section>

      <footer className="border-t border-z-border">
        <div className="mx-auto flex max-w-[1180px] flex-col gap-4 px-6 py-10 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <AuthMark className="size-5" />
            <span className="font-sans text-[14px] text-z-t3">Zephyr, built at Hackstage 2026 in Bucharest</span>
          </div>
          {!signedIn && (
            <Link href="/login/" className="font-sans text-[14px] text-z-t3 underline underline-offset-4 hover:text-z-t2 z-focus rounded-sm">
              Log in to your account
            </Link>
          )}
        </div>
      </footer>
    </main>
  );
}

function Audience({ title, points, cta, signedIn, className }) {
  return (
    <div className={className}>
      <h2 className="font-display text-[26px] font-semibold tracking-[-0.01em]">{title}</h2>
      <ul className="mt-6 space-y-3.5">
        {points.map((p) => (
          <li key={p} className="flex gap-3 font-sans text-[16px] leading-[1.55] text-z-t2">
            <span className="mt-[9px] size-1.5 shrink-0 rounded-full bg-z-green" aria-hidden="true" />
            {p}
          </li>
        ))}
      </ul>
      {!signedIn && (
        <Link href={cta.href} className={cn(btnQuiet, 'mt-8')} data-testid={cta.testId}>
          {cta.label}
        </Link>
      )}
    </div>
  );
}

/** Example brief resolving into a ranked list. The rows and bars animate once on load (see globals.css
 *  `.lz-*`); with reduced motion everything is simply shown. All names and numbers are an example. */
function BriefDemo() {
  return (
    <figure className="relative" aria-label="Example: a brief and its ranked creators">
      <div className="pointer-events-none absolute -inset-10 -z-0 rounded-[40px] bg-[radial-gradient(closest-side,rgba(76,194,116,0.14),transparent)]" aria-hidden="true" />
      <div className="relative rounded-2xl border border-z-border-strong bg-z-s1 p-5 sm:p-6">
        <div className="rounded-xl bg-z-s2 p-4">
          <p className="font-sans text-[13px] text-z-t4">Example brief</p>
          <p className="mt-1 font-display text-[19px] font-semibold">{EXAMPLE.brief}</p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {EXAMPLE.facts.map((f) => (
              <span key={f} className="rounded-full border border-z-border px-2.5 py-1 font-sans text-[12px] text-z-t2">{f}</span>
            ))}
          </div>
        </div>

        <ol className="mt-4 space-y-2" aria-label="Ranked creators">
          {EXAMPLE.creators.map((c, i) => (
            <li
              key={c.name}
              className="lz-row rounded-xl border border-z-border bg-z-canvas/40 px-4 py-3"
              style={{ '--lz-delay': `${250 + i * 140}ms` }}
            >
              <div className="flex items-center gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-z-s3 font-sans text-[12px] font-semibold text-z-t2">
                  {c.name.split(' ').map((w) => w[0]).join('')}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-sans text-[15px] font-medium">
                    {c.name} <span className="font-normal text-z-t4">{c.category}</span>
                  </p>
                  <p className="truncate font-sans text-[13px] text-z-t3">{c.why}</p>
                </div>
                <span className={cn('grid size-10 shrink-0 place-items-center rounded-full font-display text-[15px] font-bold', scoreTone(c.score))}>
                  {c.score}
                </span>
              </div>
              {i === 0 && (
                <div className="mt-3 space-y-2 border-t border-z-border pt-3">
                  {EXAMPLE.breakdown.map(([label, v], j) => (
                    <div key={label} className="grid grid-cols-[minmax(0,120px)_1fr_28px] items-center gap-3 font-sans text-[12px] text-z-t3">
                      <span>{label}</span>
                      <span className="h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                        <span className="lz-bar block h-full rounded-full bg-z-green" style={{ '--lz-w': `${v}%`, '--lz-delay': `${900 + j * 120}ms` }} />
                      </span>
                      <span className="text-right text-z-t2">{v}</span>
                    </div>
                  ))}
                </div>
              )}
              {c.capped && <p className="mt-2 font-sans text-[12px] text-[#f0b8ad]">Brand safety under 30, so the score is capped at 40</p>}
            </li>
          ))}
        </ol>
      </div>
    </figure>
  );
}
