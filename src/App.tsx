import { useMemo, useState } from 'react';
import { GearingChecklistModal } from './components/GearingChecklistModal';
import { ImportExportModal } from './components/ImportExportModal';
import { PrivacyModal } from './components/PrivacyModal';
import { RosterManager } from './components/RosterManager';
import { SidebarNav } from './components/SidebarNav';
import { StageControlRibbon } from './components/StageControlRibbon';
import { TeamOutput } from './components/TeamOutput';
import { TopCommandBar } from './components/TopCommandBar';
import { useTeamSolver } from './hooks/useTeamSolver';
import { ENCOUNTERS, useRosterStore } from './store/useRosterStore';
import type { RecommendedSlot } from './types/game';
import { resolveEncounterContext } from './utils/dungeonStages';

export default function App() {
  const [activeTab, setActiveTab] = useState<'optimizer' | 'roster'>('optimizer');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [gearModalSlot, setGearModalSlot] = useState<RecommendedSlot | null>(null);
  const [importExportOpen, setImportExportOpen] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);

  const store = useRosterStore();

  const selectedEncounter = useMemo(
    () =>
      ENCOUNTERS.find((e) => e.id === store.selectedEncounterId) ?? ENCOUNTERS[0],
    [store.selectedEncounterId]
  );

  const resolvedEncounter = useMemo(
    () =>
      resolveEncounterContext(
        selectedEncounter,
        store.selectedStageId,
        store.activeElement
      ),
    [selectedEncounter, store.selectedStageId, store.activeElement]
  );

  const { result, isComputing } = useTeamSolver({
    encounterId: store.selectedEncounterId,
    stageId: store.selectedStageId,
    activeElement: store.activeElement,
    roster: store.roster,
    invokers: store.allInvokers,
    titans: store.allTitans,
    pinnedInvokerIds: store.pinnedInvokerIds,
    bannedInvokerIds: store.bannedInvokerIds,
    bannedTitanIds: store.bannedTitanIds,
  });

  return (
    <div className="flex min-h-dvh text-[#f6f6f6]">
      <SidebarNav
        activeTab={activeTab}
        onTabChange={setActiveTab}
        encounters={ENCOUNTERS}
        selectedEncounterId={store.selectedEncounterId}
        selectedStageId={store.selectedStageId}
        selectedStageByEncounter={store.selectedStageByEncounter}
        activeElement={store.activeElement}
        onSelectEncounter={store.selectEncounter}
        ownedInvokerCount={store.ownedInvokerCount}
        ownedTitanCount={store.ownedTitanCount}
        totalInvokers={store.allInvokers.length}
        totalTitans={store.allTitans.length}
        importedProfile={store.importedProfile}
        isSyncingLamb={store.isSyncingLamb}
        onRefreshLamb={store.refreshLambLink}
        onClearProfile={store.clearImportedProfile}
        onApplyPreset={store.applyPreset}
        onOpenImportExport={() => setImportExportOpen(true)}
        onOpenPrivacy={() => setPrivacyOpen(true)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopCommandBar
          activeTab={activeTab}
          encounter={selectedEncounter}
          stageLabel={resolvedEncounter.stage?.label}
          activeElement={resolvedEncounter.activeElement}
          isSyncing={store.isSyncingLamb}
          syncMessage={store.lambSyncMessage}
          onSyncLink={store.syncFromLambLink}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
        />

        <main className="mx-auto w-full max-w-[1440px] flex-1 space-y-4 px-4 py-4 sm:px-6 sm:py-5">
          {activeTab === 'roster' ? (
            <RosterManager
              invokers={store.allInvokers}
              titans={store.allTitans}
              roster={store.roster}
              onToggleInvoker={store.toggleInvokerOwned}
              onUpdateInvoker={store.updateInvokerState}
              onToggleTitan={store.toggleTitanOwned}
              onUpdateTitanState={store.updateTitanState}
              onMarkFilteredOwned={store.markFilteredOwned}
              onContinueToSolver={() => setActiveTab('optimizer')}
            />
          ) : (
            <>
              <StageControlRibbon
                encounter={selectedEncounter}
                selectedStageId={store.selectedStageId}
                activeElement={store.activeElement}
                onSelectStage={store.selectStage}
                onChangeActiveElement={store.setActiveElement}
                onResetElementToToday={store.resetActiveElementToToday}
              />

              <TeamOutput
                encounter={selectedEncounter}
                result={result}
                isComputing={isComputing}
                bannedInvokerIds={store.bannedInvokerIds}
                bannedTitanIds={store.bannedTitanIds}
                pinnedInvokerIds={store.pinnedInvokerIds}
                allInvokers={store.allInvokers}
                allTitans={store.allTitans}
                onTogglePin={store.togglePin}
                onToggleBan={store.toggleBan}
                onToggleBanTitan={store.toggleBanTitan}
                onResetOverrides={store.resetOverrides}
                onApplyBenchSwap={store.applyBenchSwap}
                onOpenGear={(slot) => setGearModalSlot(slot)}
                onQuickOwnInvoker={(id) =>
                  store.updateInvokerState(id, {
                    owned: true,
                    awakening: 3,
                    builtTier: 'mid',
                  })
                }
                onOpenRoster={() => setActiveTab('roster')}
              />
            </>
          )}
        </main>
      </div>

      <GearingChecklistModal
        slot={gearModalSlot}
        encounter={resolvedEncounter.effectiveEncounter}
        stageLabel={resolvedEncounter.stage?.label}
        onClose={() => setGearModalSlot(null)}
      />

      <ImportExportModal
        open={importExportOpen}
        onClose={() => setImportExportOpen(false)}
        roster={store.roster}
        onImport={store.importRosterJson}
      />

      <PrivacyModal
        open={privacyOpen}
        onClose={() => setPrivacyOpen(false)}
        hasSyncedProfile={Boolean(store.importedProfile)}
        hasSessionShareLink={store.hasSessionShareLink}
        onWipeLocalData={store.wipeAllLocalData}
      />
    </div>
  );
}
