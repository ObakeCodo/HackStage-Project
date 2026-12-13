'use client';

import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { MatchDrawer } from './match-drawer';
import { CampaignDrawer } from './campaign-drawer';
import { UgcPanel } from './ugc-panel';
import { CreateBriefModal } from './create-brief-modal';
import {
  MatchesOverviewModal,
  CampaignsOverviewModal,
  BudgetModal,
  LeaderboardModal,
  SalesModal,
} from './dashboard-modals';
import {
  PerformanceModal,
  CampaignsMetricsModal,
  BestMatchesModal,
  OutreachModal,
  RecentActivityModal,
} from './analytics-modals';

const DrawerCtx = createContext(null);

/** One host for the match/campaign drawers, the UGC panel, the brief modal and the
 *  brand-dashboard overview popups, shared by every page. */
export function DrawerHost({ children }) {
  const [match, setMatch] = useState({ id: null, open: false });
  const [campaign, setCampaign] = useState({ id: null, open: false });
  const [script, setScript] = useState({ matchId: null, open: false, readOnly: false, autoGenerate: false });
  const [briefOpen, setBriefOpen] = useState(false);
  const [matchesOverviewOpen, setMatchesOverviewOpen] = useState(false);
  const [campaignsOverviewOpen, setCampaignsOverviewOpen] = useState(false);
  const [budgetOpen, setBudgetOpen] = useState(false);
  const [leaderboardOpen, setLeaderboardOpen] = useState(false);
  const [salesOpen, setSalesOpen] = useState(false);
  const [performanceOpen, setPerformanceOpen] = useState(false);
  const [campaignsMetricsOpen, setCampaignsMetricsOpen] = useState(false);
  const [bestMatchesOpen, setBestMatchesOpen] = useState(false);
  const [outreachOpen, setOutreachOpen] = useState(false);
  const [recentActivityOpen, setRecentActivityOpen] = useState(false);

  const openMatch = useCallback((id) => setMatch({ id, open: true }), []);
  const openCampaign = useCallback((id) => setCampaign({ id, open: true }), []);
  const openScript = useCallback((matchId, opts = {}) => {
    setMatch((m) => ({ ...m, open: false }));
    setCampaign((c) => ({ ...c, open: false }));
    setScript({ matchId, open: true, readOnly: !!opts.readOnly, autoGenerate: !!opts.autoGenerate });
  }, []);
  const openCreateBrief = useCallback(() => setBriefOpen(true), []);
  const openMatchesOverview = useCallback(() => setMatchesOverviewOpen(true), []);
  const openCampaignsOverview = useCallback(() => setCampaignsOverviewOpen(true), []);
  const openBudget = useCallback(() => setBudgetOpen(true), []);
  const openLeaderboard = useCallback(() => setLeaderboardOpen(true), []);
  const openSales = useCallback(() => setSalesOpen(true), []);
  const openPerformance = useCallback(() => setPerformanceOpen(true), []);
  const openCampaignsMetrics = useCallback(() => setCampaignsMetricsOpen(true), []);
  const openBestMatches = useCallback(() => setBestMatchesOpen(true), []);
  const openOutreach = useCallback(() => setOutreachOpen(true), []);
  const openRecentActivity = useCallback(() => setRecentActivityOpen(true), []);

  const value = useMemo(
    () => ({
      openMatch,
      openCampaign,
      openScript,
      openCreateBrief,
      openMatchesOverview,
      openCampaignsOverview,
      openBudget,
      openLeaderboard,
      openSales,
      openPerformance,
      openCampaignsMetrics,
      openBestMatches,
      openOutreach,
      openRecentActivity,
    }),
    [
      openMatch,
      openCampaign,
      openScript,
      openCreateBrief,
      openMatchesOverview,
      openCampaignsOverview,
      openBudget,
      openLeaderboard,
      openSales,
      openPerformance,
      openCampaignsMetrics,
      openBestMatches,
      openOutreach,
      openRecentActivity,
    ],
  );

  return (
    <DrawerCtx.Provider value={value}>
      {children}
      <MatchDrawer
        matchId={match.id}
        open={match.open}
        onOpenChange={(open) => setMatch((m) => ({ ...m, open }))}
        onOpenScript={openScript}
      />
      <CampaignDrawer
        campaignId={campaign.id}
        open={campaign.open}
        onOpenChange={(open) => setCampaign((c) => ({ ...c, open }))}
        onOpenScript={openScript}
      />
      <UgcPanel
        matchId={script.matchId}
        open={script.open}
        readOnly={script.readOnly}
        autoGenerate={script.autoGenerate}
        onOpenChange={(open) => setScript((s) => ({ ...s, open, autoGenerate: false }))}
      />
      <CreateBriefModal open={briefOpen} onOpenChange={setBriefOpen} />
      <MatchesOverviewModal
        open={matchesOverviewOpen}
        onOpenChange={setMatchesOverviewOpen}
        onOpenMatch={(r) => {
          setMatchesOverviewOpen(false);
          openMatch(r.id);
        }}
        onNewBrief={() => {
          setMatchesOverviewOpen(false);
          openCreateBrief();
        }}
      />
      <CampaignsOverviewModal
        open={campaignsOverviewOpen}
        onOpenChange={setCampaignsOverviewOpen}
        onOpenCampaign={(id) => {
          setCampaignsOverviewOpen(false);
          openCampaign(id);
        }}
      />
      <BudgetModal open={budgetOpen} onOpenChange={setBudgetOpen} />
      <LeaderboardModal open={leaderboardOpen} onOpenChange={setLeaderboardOpen} />
      <SalesModal open={salesOpen} onOpenChange={setSalesOpen} />
      <PerformanceModal open={performanceOpen} onOpenChange={setPerformanceOpen} />
      <CampaignsMetricsModal
        open={campaignsMetricsOpen}
        onOpenChange={setCampaignsMetricsOpen}
        onOpenCampaign={(id) => {
          setCampaignsMetricsOpen(false);
          openCampaign(id);
        }}
      />
      <BestMatchesModal
        open={bestMatchesOpen}
        onOpenChange={setBestMatchesOpen}
        onOpenMatch={(r) => {
          setBestMatchesOpen(false);
          openMatch(r.id);
        }}
      />
      <OutreachModal open={outreachOpen} onOpenChange={setOutreachOpen} />
      <RecentActivityModal
        open={recentActivityOpen}
        onOpenChange={setRecentActivityOpen}
        onOpenMatch={(r) => {
          setRecentActivityOpen(false);
          openMatch(r.id);
        }}
      />
    </DrawerCtx.Provider>
  );
}

export function useDrawers() {
  const ctx = useContext(DrawerCtx);
  if (!ctx) throw new Error('useDrawers must be used inside DrawerHost');
  return ctx;
}
