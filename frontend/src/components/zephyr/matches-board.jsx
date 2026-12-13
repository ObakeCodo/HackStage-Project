'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Skeleton } from '@/components/ui/skeleton';
import { get, post, errMsg } from '@/lib/api';
import { getConfig } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/utils';
import { useDrawers } from './drawers';
import { EmptyState } from './empty-state';
import { FitBadge, GenreTag, InlineError, ThinProgress, ZAvatar } from './primitives';

const chip =
  'inline-flex h-8 items-center gap-1.5 rounded-full border px-3 font-sans text-[14px] transition-colors duration-150 z-focus';

function useDebounced(value, ms = 250) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}

/** The real Matches search + grid — same component on its own page (`/matches/`) and embedded
 *  inside Analytics. Reads `useSearchParams()`, so every call site must wrap it in <Suspense>. */
export function MatchesBoard() {
  const { profile } = useAuth();
  const isBrand = profile?.role === 'brand';
  const params = useSearchParams();
  const router = useRouter();
  const briefId = params.get('brief') || '';
  const { openMatch, openCreateBrief } = useDrawers();
  const qc = useQueryClient();

  const [search, setSearch] = useState('');
  const [genre, setGenre] = useState('');
  const [available, setAvailable] = useState(false);
  const [genreOpen, setGenreOpen] = useState(false);
  const q = useDebounced(search);

  const cfg = useQuery({ queryKey: ['config'], queryFn: getConfig, staleTime: Infinity });
  const genres = cfg.data?.genres || [];

  const matches = useQuery({
    queryKey: ['matches', { briefId, q, genre, available }],
    queryFn: () => get('/matches', { brief_id: briefId || undefined, q: q || undefined, genre: genre || undefined, available: available || undefined }),
    placeholderData: (prev) => prev,
    refetchInterval: (query) => (query.state.data?.matches?.some((m) => m.score_state === 'computing') ? 2000 : false),
  });

  const rescore = useMutation({
    mutationFn: (id) => post(`/matches/${id}/rescore`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['matches'] }),
    onError: (e) => toast.error(errMsg(e, "Couldn't retry the score")),
  });

  const rows = matches.data?.matches || [];
  const computing = rows.filter((r) => r.score_state === 'computing').length;
  const filtered = !!(q || genre || available);
  const brief = matches.data?.brief;

  return (
    <div className="space-y-5" data-testid="matches-page">
      <div className="z-glow flex min-h-[46px] flex-wrap items-center gap-x-2 gap-y-1 rounded-[10px] border border-[#3d5446] bg-z-s2 py-1.5 pl-4 pr-1.5 md:h-[46px] md:flex-nowrap md:py-0" data-testid="matches-search-bar">
        <Search className="size-[18px] shrink-0 text-z-t3" aria-hidden="true" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={isBrand ? 'Search creators' : 'Search brands or campaigns'}
          aria-label={isBrand ? 'Search creators' : 'Search brands or campaigns'}
          data-testid="matches-search-input"
          className="h-9 min-w-0 flex-1 basis-[calc(100%-48px)] rounded-none border-0 bg-transparent px-0 font-sans text-[15px] md:h-full md:basis-auto text-z-text shadow-none placeholder:text-z-t4 focus-visible:ring-0 md:text-[15px]"
        />
        {search && (
          <button type="button" onClick={() => setSearch('')} aria-label="Clear search" data-testid="matches-search-clear-button" className="grid size-7 place-items-center rounded-full text-z-t3 hover:text-z-text z-focus">
            <X className="size-4" />
          </button>
        )}
        <Popover open={genreOpen} onOpenChange={setGenreOpen}>
          <PopoverTrigger asChild>
            <button
              type="button"
              data-testid="matches-filter-all-genres"
              className={cn(chip, genre ? 'border-[#4f7a5b] bg-z-green-tint text-z-text' : 'border-transparent bg-white/[0.07] text-z-t2 hover:bg-white/[0.1]')}
            >
              {genre || 'All categories'} <ChevronDown className="size-3.5 opacity-70" />
            </button>
          </PopoverTrigger>
          <PopoverContent align="end" sideOffset={10} data-testid="matches-genre-popover" className="w-[220px] rounded-[10px] border-z-border-strong bg-z-s3 p-0 text-z-text shadow-none">
            <Command className="bg-transparent text-z-text">
              <CommandInput placeholder="Find a category" data-testid="matches-genre-search-input" className="font-sans text-[14px]" />
              <CommandList>
                <CommandEmpty className="py-4 text-center font-sans text-[13px] text-z-t3">No category found</CommandEmpty>
                <CommandGroup>
                  <CommandItem
                    value="All categories"
                    data-testid="matches-genre-option-all"
                    onSelect={() => {
                      setGenre('');
                      setGenreOpen(false);
                    }}
                    className="font-sans text-[14px]"
                  >
                    <Check className={cn('size-4', genre ? 'opacity-0' : 'opacity-100')} /> All categories
                  </CommandItem>
                  {genres.map((g) => (
                    <CommandItem
                      key={g}
                      value={g}
                      data-testid={`matches-genre-option-${g.toLowerCase()}`}
                      onSelect={() => {
                        setGenre(g);
                        setGenreOpen(false);
                      }}
                      className="font-sans text-[14px]"
                    >
                      <Check className={cn('size-4', genre === g ? 'opacity-100' : 'opacity-0')} /> {g}
                    </CommandItem>
                  ))}
                </CommandGroup>
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
        <button
          type="button"
          aria-pressed={available}
          onClick={() => setAvailable((v) => !v)}
          data-testid="matches-filter-available-now"
          className={cn(chip, available ? 'border-[#4f7a5b] bg-z-green-tint text-z-text' : 'border-transparent bg-white/[0.07] text-z-t2 hover:bg-white/[0.1]')}
        >
          {available && <span className="size-1.5 rounded-full bg-[#5fcb74]" aria-hidden="true" />}
          {isBrand ? 'Available now' : 'Open offers'}
        </button>
      </div>

      {briefId && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2" data-testid="matches-brief-scope">
          <p className="font-sans text-[14px] text-z-t3">
            Matches for <span className="text-z-text">{brief?.goal || 'this brief'}</span>
            {computing > 0 && (
              <span className="ml-2 text-z-t4" data-testid="matches-scoring-progress">
                · scoring {rows.length - computing} of {rows.length}…
              </span>
            )}
          </p>
          <Link href="/matches/" data-testid="matches-show-all-link" className="font-sans text-[13px] text-z-t3 underline underline-offset-4 hover:text-z-t2">
            Show all matches
          </Link>
        </div>
      )}

      {matches.isError ? (
        <InlineError message={errMsg(matches.error, "Couldn't load matches")} onRetry={() => matches.refetch()} testId="matches-error" />
      ) : matches.isLoading ? (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3" aria-hidden="true">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-[220px] rounded-xl bg-white/[0.03]" />
          ))}
        </div>
      ) : rows.length === 0 ? (
        filtered ? (
          <EmptyState
            compact
            testId="matches-filter-empty"
            title="No matches for these filters"
            body="Try another category or clear the search."
            cta="Clear filters"
            ctaTestId="matches-clear-filters-button"
            onCta={() => {
              setSearch('');
              setGenre('');
              setAvailable(false);
            }}
          />
        ) : isBrand ? (
          <EmptyState
            testId="matches-empty-state"
            title="No matches yet"
            body="Create a brief to start finding matches."
            cta="Create your first brief"
            ctaTestId="matches-create-brief-button"
            onCta={openCreateBrief}
          />
        ) : (
          <EmptyState
            testId="matches-empty-state"
            title="No matches yet"
            body="Brands appear here when your profile fits one of their briefs."
            cta="Edit creator profile"
            ctaTestId="matches-edit-profile-button"
            onCta={() => router.push('/setup/?edit=1')}
          />
        )
      ) : (
        <div className="grid gap-5 md:grid-cols-2 xl:grid-cols-3" data-testid="matches-grid">
          {rows.map((m, i) => (
            <MatchCard
              key={m.id}
              m={m}
              index={i}
              isBrand={isBrand}
              onOpen={() => openMatch(m.id)}
              onRetry={() => rescore.mutate(m.id)}
              retrying={rescore.isPending && rescore.variables === m.id}
            />
          ))}
        </div>
      )}
    </div>
  );
}

function MatchCard({ m, index, isBrand, onOpen, onRetry, retrying }) {
  return (
    <article data-testid={`match-card-${index}`} className="flex flex-col rounded-xl border border-z-border bg-z-s2 px-5 pb-5 pt-5">
      {m.score_state === 'error' && (
        <InlineError
          className="mb-3"
          message="Couldn't compute this Fit Score."
          onRetry={isBrand ? onRetry : undefined}
          retrying={retrying}
          testId={`match-card-${index}-error`}
        />
      )}
      <div className="flex items-start gap-3.5">
        <ZAvatar src={m.avatar_url} name={m.name} size={52} dot={!!m.available} ringClass="ring-z-s2" testId={`match-card-${index}-avatar`} />
        <div className="min-w-0 flex-1">
          <h3 data-testid={`match-card-${index}-name`} className="truncate font-display text-[21px] font-medium leading-tight text-z-text">
            {m.name}
          </h3>
          {m.genre && (
            <GenreTag className="mt-1" testId={`match-card-${index}-genre`}>
              {m.genre}
            </GenreTag>
          )}
        </div>
        <FitBadge score={m.fit_score} state={m.score_state} size="lg" testId={`match-card-${index}-fit-score`} />
      </div>
      <div className="mt-5 border-t border-z-divider" />
      <div className="flex min-h-[70px] items-center justify-center px-2 text-center">
        {m.score_state === 'computing' ? (
          <div className="w-full space-y-2.5">
            <p className="font-sans text-[14px] text-z-t4">Computing Fit Score…</p>
            <ThinProgress testId={`match-card-${index}-progress`} />
          </div>
        ) : (
          <p data-testid={`match-card-${index}-reason`} className="line-clamp-2 font-sans text-[15px] text-z-t2">
            {m.score_state === 'error' ? 'Score unavailable' : m.reason || (isBrand ? '' : m.brief_goal)}
          </p>
        )}
      </div>
      <div className="border-t border-z-divider" />
      <Button
        type="button"
        onClick={onOpen}
        data-testid={`matches-artist-card-view-profile-button-${index}`}
        className="mt-4 h-10 w-full shrink-0 rounded-lg border border-z-border bg-z-s3 px-4 py-0 font-display text-[14px] font-medium leading-none text-z-t2 shadow-none transition-colors duration-150 hover:border-z-border-strong hover:bg-z-s3/80 hover:text-z-text focus-visible:ring-2 focus-visible:ring-[var(--z-ring)]"
      >
        {isBrand ? 'View profile' : 'View details'}
      </Button>
    </article>
  );
}
