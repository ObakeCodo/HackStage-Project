'use client';

/** Fully client-side mock backend — no network calls at all. Lets the app run and be demoed
 *  on localhost with zero backend/Supabase setup. Swap back to the real `api.js` once real
 *  credentials are wired up. */

const GENRES = ['Pop', 'Indie', 'Electronic', 'Hip-hop', 'Rock', 'Acoustic', 'R&B', 'Latin', 'Jazz', 'Country', 'Folk', 'Metal'];

const now = () => new Date().toISOString();

function seedBrand() {
  return {
    matches: [
      {
        id: 'm1', brief_id: 'b1', artist_id: 'a1', fit_score: 92, status: 'matched',
        reason: 'Strong genre and audience overlap', score_state: 'ready', updated_at: now(),
        name: 'Mara Vale', avatar_url: null, genre: 'Indie', available: true,
        brief_goal: 'Launch new sneaker line', brief_created_at: now(), offer_status: 'accepted',
      },
      {
        id: 'm2', brief_id: 'b1', artist_id: 'a2', fit_score: 78, status: 'reviewing',
        reason: 'Good reach, lighter engagement', score_state: 'ready', updated_at: now(),
        name: 'Noah Cruz', avatar_url: null, genre: 'Pop', available: true,
        brief_goal: 'Launch new sneaker line', brief_created_at: now(), offer_status: 'pending',
      },
      {
        id: 'm3', brief_id: 'b2', artist_id: 'a3', fit_score: null, status: 'pending',
        reason: '', score_state: 'computing', updated_at: now(),
        name: 'Juno Reyes', avatar_url: null, genre: 'Electronic', available: false,
        brief_goal: 'Festival activation', brief_created_at: now(), offer_status: null,
      },
    ],
    campaigns: [
      {
        id: 'c1', name: 'Sneaker Launch', budget: 15000, stage: 'in_progress', brief_id: 'b1',
        goal: 'Launch new sneaker line', target_genre: 'Indie', target_audience_size: 250000, created_at: now(),
        fit_score: 92, computing: false, avatars: [{ name: 'Mara Vale', avatar_url: null }],
        artist_count: 2, offers: 1, accepted_artist: { id: 'a1', name: 'Mara Vale', avatar_url: null, match_id: 'm1' },
        script_status: 'draft', revenue: 18400, spent: 4200,
      },
      {
        id: 'c2', name: 'Festival Activation', budget: 8000, stage: 'prospecting', brief_id: 'b2',
        goal: 'Festival activation', target_genre: 'Electronic', target_audience_size: 120000, created_at: now(),
        fit_score: null, computing: true, avatars: [], artist_count: 1, offers: 0, accepted_artist: null, script_status: null,
        revenue: 6100, spent: 2240,
      },
      {
        id: 'c3', name: 'Summer Pop-up', budget: 12000, stage: 'completed', brief_id: 'b3',
        goal: 'Summer retail pop-up', target_genre: 'Pop', target_audience_size: 180000, created_at: '2025-09-02T10:00:00.000Z',
        fit_score: 85, computing: false, avatars: [{ name: 'Juno Reyes', avatar_url: null }],
        artist_count: 1, offers: 1, accepted_artist: { id: 'a3', name: 'Juno Reyes', avatar_url: null, match_id: 'm3' },
        script_status: 'approved', revenue: 12000, spent: 3360,
      },
    ],
    profileViews: 0,
    budget: {
      monthly: [
        { month: 'Jul', spent: 3200, budget: 5000 },
        { month: 'Aug', spent: 4100, budget: 5000 },
        { month: 'Sep', spent: 4800, budget: 5000 },
        { month: 'Oct', spent: 5200, budget: 6000 },
        { month: 'Nov', spent: 5600, budget: 6000 },
        { month: 'Dec', spent: 3100, budget: 6000 },
      ],
    },
    leaderboard: [
      { id: 'a1', name: 'Mara Vale', avatar_url: null, revenue: 18400, retention: 92, churn: 4 },
      { id: 'a2', name: 'Noah Cruz', avatar_url: null, revenue: 12100, retention: 81, churn: 9 },
      { id: 'a3', name: 'Juno Reyes', avatar_url: null, revenue: 6100, retention: 70, churn: 14 },
    ],
    // revenue/spent per campaign and totals are no longer stored here — they're derived
    // straight from each campaign record (by id) wherever they're needed, see dashboardSales().
    sales: {
      totalCreatorsUsed: 3,
      newCxPerCreator: [
        { name: 'Mara Vale', newCustomers: 420 },
        { name: 'Noah Cruz', newCustomers: 180 },
        { name: 'Juno Reyes', newCustomers: 95 },
      ],
    },
  };
}

/** Derives revenue/spend/ROI figures from the campaigns themselves (by id), instead of a
 *  separately-maintained, name-matched list — so renaming or adding a campaign can't
 *  silently desync the numbers shown anywhere else in the app. */
function dashboardSales(s) {
  const revenuePerCampaign = s.campaigns.map((c) => ({ id: c.id, name: c.name, revenue: c.revenue || 0 }));
  const operationCosts = s.campaigns.reduce((sum, c) => sum + (c.spent || 0), 0);
  const totalRevenue = s.campaigns.reduce((sum, c) => sum + (c.revenue || 0), 0);
  return { ...s.sales, revenuePerCampaign, operationCosts, totalRevenue };
}

function seedArtist() {
  return {
    matches: [
      {
        id: 'm1', brief_id: 'b1', artist_id: 'mock-artist-1', fit_score: 92, status: 'matched',
        reason: '', score_state: 'ready', updated_at: now(),
        name: 'Brandco', avatar_url: null, genre: 'Indie', brief_goal: 'Launch new sneaker line',
        offer_status: 'accepted', available: false,
      },
    ],
    campaigns: [
      {
        id: 'c1', name: 'Sneaker Launch', budget: 15000, stage: 'in_progress', brief_id: 'b1',
        goal: 'Launch new sneaker line', target_genre: 'Indie', target_audience_size: 250000, created_at: now(),
        fit_score: 92, computing: false, brand_name: 'Brandco',
        avatars: [{ name: 'Brandco', avatar_url: null }, { name: 'Mara Vale', avatar_url: null }],
        artist_count: 1, my_match_id: 'm1', my_offer_status: 'accepted', script_status: 'approved',
      },
    ],
    profileViews: 482,
  };
}

const store = { brand: seedBrand(), artist: seedArtist() };

function getRole() {
  if (typeof window === 'undefined') return 'brand';
  return window.localStorage.getItem('zephyr-mock-role') === 'artist' ? 'artist' : 'brand';
}

const SCRIPT = { hook: "Hey — it's me.", scene_1: 'Quick cut of the product in daily use.', scene_2: 'Close-up reaction, genuine smile.', call_to_action: 'Link in bio, link in bio!' };

function matchDetail(id, role) {
  const s = store[role];
  const m = s.matches.find((x) => x.id === id) || s.matches[0];
  if (!m) return null;
  const partnership = m.offer_status
    ? { id: 'pc1', code: 'ZPH-4821', status: m.offer_status, email_sent_at: now(), email_to: 'a***@indie.test', email_error: null, created_at: now(), responded_at: m.offer_status === 'accepted' ? now() : null, sandboxed: true }
    : null;
  if (role === 'brand') {
    return {
      match: { id: m.id, brief_id: m.brief_id, artist_id: m.artist_id, fit_score: m.fit_score, status: m.status, reason: m.reason, score_state: m.score_state, script_approved: m.offer_status === 'accepted' },
      brief: { id: m.brief_id, goal: m.brief_goal, budget: 15000, target_genre: m.genre, target_audience_size: 250000 },
      has_script: m.offer_status === 'accepted',
      artist: { id: m.artist_id, name: m.name, avatar_url: m.avatar_url, genre: m.genre, audience_size: 250000, engagement_rate: 6.1, bio: 'Independent artist focused on authentic brand fits.', location: 'Lisbon, PT', past_campaigns: [], past_campaigns_count: 0 },
      partnership,
    };
  }
  return {
    match: { id: m.id, brief_id: m.brief_id, artist_id: m.artist_id, fit_score: m.fit_score, status: m.status, reason: m.reason, score_state: m.score_state, script_approved: true },
    brief: { id: m.brief_id, goal: m.brief_goal, budget: 15000, target_genre: m.genre, target_audience_size: 250000 },
    has_script: true,
    brand: { id: 'brand1', name: 'Brandco', contact: 'Alex Rivera', avatar_url: null },
    partnership,
  };
}

export async function mockRoute(method, url, { params, body } = {}) {
  const role = getRole();
  const s = store[role];
  const path = url.replace(/^\/+|\/+$/g, '');
  const seg = path.split('/');

  await new Promise((r) => setTimeout(r, 90)); // feels like a real request

  if (method === 'GET' && path === 'config') return { supabase_url: '', supabase_anon_key: '', genres: GENRES };
  if (method === 'GET' && path === 'genres') return GENRES;

  if (method === 'GET' && path === 'dashboard') {
    if (role === 'brand') {
      return {
        role: 'brand', has_data: true,
        stats: { active_matches: s.matches.filter((m) => m.score_state === 'ready').length, campaigns: s.campaigns.length },
        recent: s.matches,
        budget: s.budget,
        leaderboard: s.leaderboard,
        sales: dashboardSales(s),
      };
    }
    return {
      role: 'artist', has_data: true,
      stats: { profile_views: s.profileViews, offers_received: s.matches.filter((m) => m.offer_status).length, active_campaigns: s.campaigns.filter((c) => c.stage === 'in_progress' || c.stage === 'live').length, avg_fit: 88 },
      recent: s.matches,
    };
  }

  if (method === 'GET' && path === 'matches') {
    let rows = [...s.matches];
    if (params?.q) rows = rows.filter((r) => (r.name || '').toLowerCase().includes(String(params.q).toLowerCase()));
    if (params?.genre) rows = rows.filter((r) => r.genre === params.genre);
    if (params?.available) rows = rows.filter((r) => r.available);
    if (params?.brief_id) rows = rows.filter((r) => r.brief_id === params.brief_id);
    return { matches: rows, brief: params?.brief_id ? { id: params.brief_id, goal: rows[0]?.brief_goal || 'this brief' } : null };
  }

  if (seg[0] === 'matches' && seg.length === 2 && method === 'GET') return matchDetail(seg[1], role);
  if (seg[0] === 'matches' && seg[2] === 'offer' && seg.length === 3 && method === 'POST') {
    const m = s.matches.find((x) => x.id === seg[1]); if (m) m.offer_status = 'pending';
    return { partnership: matchDetail(seg[1], role)?.partnership };
  }
  if (seg[0] === 'matches' && seg[2] === 'offer' && seg[3] === 'resend' && method === 'POST') return { partnership: matchDetail(seg[1], role)?.partnership };
  if (seg[0] === 'matches' && seg[2] === 'rescore' && method === 'POST') {
    const m = s.matches.find((x) => x.id === seg[1]);
    if (m) { m.score_state = 'computing'; setTimeout(() => { m.score_state = 'ready'; m.fit_score = Math.floor(60 + Math.random() * 35); }, 1800); }
    return { ok: true };
  }
  if (seg[0] === 'matches' && seg[2] === 'script' && seg.length === 3 && method === 'GET') return { script: SCRIPT, approved: false, model: 'mock' };
  if (seg[0] === 'matches' && seg[2] === 'script' && seg.length === 3 && method === 'POST') return { script: SCRIPT, approved: false, model: 'mock' };
  if (seg[0] === 'matches' && seg[3] === 'approve' && method === 'POST') return { script: SCRIPT, approved: true, model: 'mock' };

  if (method === 'GET' && path === 'campaigns') return s.campaigns;
  if (method === 'PATCH' && seg[0] === 'campaigns') {
    const c = s.campaigns.find((x) => x.id === seg[1]);
    if (c) Object.assign(c, body);
    return c;
  }

  if (method === 'GET' && path === 'analytics') {
    const months = ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    // Same revenue total as the Dashboard's Sales card — both now read straight off the
    // campaign records instead of keeping two separately-maintained numbers in sync by hand.
    const totalRevenue = s.campaigns.reduce((sum, c) => sum + (c.revenue || 0), 0);
    const totalSpent = s.campaigns.reduce((sum, c) => sum + (c.spent || 0), 0);
    const weight = months.length * (months.length + 1) / 2; // 1+2+...+6 = 21
    const series = months.map((m, i) => ({ month: m, value: Math.round((totalRevenue * (i + 1)) / weight / 50) * 50 }));
    const campaigns = s.campaigns
      .map((c) => ({
        id: c.id, name: c.name, stage: c.stage, budget: c.budget,
        spent: c.spent || 0, revenue: c.revenue || 0,
        roi: c.spent ? c.revenue / c.spent : 0,
      }))
      .sort((a, b) => b.roi - a.roi); // best ROI first, so the Analytics card's headline is never coincidental
    const matches = [...s.matches].sort((a, b) => (b.fit_score ?? -1) - (a.fit_score ?? -1));
    return {
      total: totalRevenue,
      series,
      stats: { contacts: 12, outreach: 5, avg_fit: 86, campaigns: s.campaigns.length },
      recent: s.matches,
      campaigns,
      matches,
      totalSpent,
    };
  }

  if (method === 'POST' && path === 'briefs') {
    const n = s.campaigns.length + 1;
    const id = `b${n}`;
    const camp = {
      id: `c${n}`, name: body.goal, budget: body.budget, stage: 'prospecting', brief_id: id, goal: body.goal,
      target_genre: body.target_genre, target_audience_size: body.target_audience_size, created_at: now(),
      fit_score: null, computing: true, avatars: [], artist_count: 0, offers: 0, accepted_artist: null, script_status: null,
    };
    store.brand.campaigns.unshift(camp);
    return { brief: { id, goal: body.goal, budget: body.budget, target_genre: body.target_genre, target_audience_size: body.target_audience_size, created_at: now() }, campaign_id: camp.id, match_count: 0 };
  }

  if (method === 'PUT' && path === 'me') return { __patch: { name: body.name, email: body.email, company: body.company } };
  if (method === 'PUT' && path === 'me/settings') return { __patch: { settings: body } };
  if (method === 'POST' && path === 'me/avatar') return { __patch: {} };
  if (method === 'PUT' && path === 'artist/setup') return { __patch: { needs_setup: false, name: body.name, persona: body } };

  return {};
}

export const GENRE_LIST = GENRES;
