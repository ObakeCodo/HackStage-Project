'use client';

import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { MatchDrawer } from './match-drawer';
import { CampaignDrawer } from './campaign-drawer';
import { UgcPanel } from './ugc-panel';
import { CreateBriefModal } from './create-brief-modal';

const DrawerCtx = createContext(null);

/** One host for the match/campaign drawers, the UGC panel and the brief modal, shared by every page. */
export function DrawerHost({ children }) {
  const [match, setMatch] = useState({ id: null, open: false });
  const [campaign, setCampaign] = useState({ id: null, open: false });
  const [script, setScript] = useState({ matchId: null, open: false, readOnly: false, autoGenerate: false });
  const [briefOpen, setBriefOpen] = useState(false);

  const openMatch = useCallback((id) => setMatch({ id, open: true }), []);
  const openCampaign = useCallback((id) => setCampaign({ id, open: true }), []);
  const openScript = useCallback((matchId, opts = {}) => {
    setMatch((m) => ({ ...m, open: false }));
    setCampaign((c) => ({ ...c, open: false }));
    setScript({ matchId, open: true, readOnly: !!opts.readOnly, autoGenerate: !!opts.autoGenerate });
  }, []);
  const openCreateBrief = useCallback(() => setBriefOpen(true), []);

  const value = useMemo(
    () => ({ openMatch, openCampaign, openScript, openCreateBrief }),
    [openMatch, openCampaign, openScript, openCreateBrief],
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
    </DrawerCtx.Provider>
  );
}

export function useDrawers() {
  const ctx = useContext(DrawerCtx);
  if (!ctx) throw new Error('useDrawers must be used inside DrawerHost');
  return ctx;
}
