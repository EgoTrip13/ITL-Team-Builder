import { useMemo, useState } from 'react';
import {
  ChevronRight,
  Download,
  RefreshCw,
  Shield,
  ShieldCheck,
  Sparkles,
  Swords,
  Users,
  X,
} from 'lucide-react';
import type { PresetName } from '../store/useRosterStore';
import type {
  Encounter,
  EncounterMode,
  ExtendedElement,
  ImportedProfile,
} from '../types/game';
import { resolveEncounterContext } from '../utils/dungeonStages';
import { ELEMENT_DOT } from '../utils/styles';
import { APP_VERSION } from '../version';

interface SidebarNavProps {
  activeTab: 'optimizer' | 'roster';
  onTabChange: (tab: 'optimizer' | 'roster') => void;
  encounters: Encounter[];
  selectedEncounterId: string;
  selectedStageId?: string;
  selectedStageByEncounter: Record<string, string>;
  activeElement: ExtendedElement;
  onSelectEncounter: (id: string) => void;
  ownedInvokerCount: number;
  ownedTitanCount: number;
  totalInvokers: number;
  totalTitans: number;
  importedProfile: ImportedProfile | null;
  isSyncingLamb: boolean;
  onRefreshLamb: () => Promise<void>;
  onClearProfile: () => void;
  onApplyPreset: (preset: PresetName) => void;
  onOpenImportExport: () => void;
  onOpenPrivacy: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

const MODE_LABELS: { mode: EncounterMode; short: string }[] = [
  { mode: 'Relic Boss', short: 'Relic' },
  { mode: 'Clan Boss', short: 'Clan' },
  { mode: 'Crest Boss', short: 'Crest' },
  { mode: 'Omnissi', short: 'Omnissi' },
  { mode: 'Campaign', short: 'Story' },
  { mode: 'Spire', short: 'Spires' },
  { mode: 'Arena', short: 'Arena' },
];

export function SidebarNav({
  activeTab,
  onTabChange,
  encounters,
  selectedEncounterId,
  selectedStageId,
  selectedStageByEncounter,
  activeElement,
  onSelectEncounter,
  ownedInvokerCount,
  ownedTitanCount,
  totalInvokers,
  totalTitans,
  importedProfile,
  isSyncingLamb,
  onRefreshLamb,
  onClearProfile,
  onApplyPreset,
  onOpenImportExport,
  onOpenPrivacy,
  mobileOpen,
  onCloseMobile,
}: SidebarNavProps) {
  const selectedEnc = useMemo(
    () => encounters.find((e) => e.id === selectedEncounterId) ?? encounters[0],
    [encounters, selectedEncounterId]
  );

  const [modeFilter, setModeFilter] = useState<EncounterMode>(selectedEnc.mode);

  const visibleEncounters = useMemo(
    () => encounters.filter((e) => e.mode === modeFilter),
    [encounters, modeFilter]
  );

  const handleModeClick = (mode: EncounterMode) => {
    setModeFilter(mode);
    const first = encounters.find((e) => e.mode === mode);
    if (first && selectedEnc.mode !== mode) {
      onSelectEncounter(first.id);
      if (activeTab !== 'optimizer') onTabChange('optimizer');
    }
  };

  const handleEncounterClick = (id: string) => {
    onSelectEncounter(id);
    if (activeTab !== 'optimizer') onTabChange('optimizer');
    onCloseMobile();
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#0b1322] text-[#f6f6f6]">
      {/* Brand Crest */}
      <div className="flex items-center justify-between border-b border-[#d6bb63]/20 px-4 py-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#d6bb63]/55 bg-gradient-to-br from-[#ffdd6e]/20 via-[#16273f] to-[#0b1322] shadow-[0_0_16px_rgba(255,221,110,0.16)]">
            <Shield className="h-4.5 w-4.5 text-[#ffdd6e]" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="font-display truncate text-sm font-bold tracking-wider text-[#ffdd6e]">
                INVOKERS
              </span>
              <span className="shrink-0 rounded border border-[#d6bb63]/40 bg-[#ffdd6e]/12 px-1.5 py-0.2 text-[9px] font-bold tracking-wide text-[#ffe89a]">
                {APP_VERSION}
              </span>
            </div>
            <div className="truncate text-[10px] font-semibold uppercase tracking-[0.14em] text-[#e5e5c7]/80">
              Smart Team Builder
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="rounded-lg border border-[#20374f] bg-[#16273f] p-1 text-[#9aabbf] hover:text-white lg:hidden"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Primary Workspace Switcher */}
      <div className="space-y-1 border-b border-[#94aad2]/14 p-3">
        <button
          type="button"
          onClick={() => {
            onTabChange('optimizer');
            onCloseMobile();
          }}
          className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-bold transition ${
            activeTab === 'optimizer'
              ? 'itl-btn-gold'
              : 'text-[#d5deee] hover:bg-[#16273f]/80 hover:text-white'
          }`}
        >
          <span className="flex items-center gap-2">
            <Swords className="h-3.5 w-3.5" />
            Boss &amp; Team Solver
          </span>
          <ChevronRight className="h-3.5 w-3.5 opacity-75" />
        </button>

        <button
          type="button"
          onClick={() => {
            onTabChange('roster');
            onCloseMobile();
          }}
          className={`flex w-full items-center justify-between rounded-xl px-3 py-2 text-xs font-bold transition ${
            activeTab === 'roster'
              ? 'itl-btn-gold'
              : 'text-[#d5deee] hover:bg-[#16273f]/80 hover:text-white'
          }`}
        >
          <span className="flex items-center gap-2">
            <Users className="h-3.5 w-3.5" />
            My Roster Box
          </span>
          <span
            className={`tabular-nums rounded-md px-1.5 py-0.5 text-[10px] font-bold ${
              activeTab === 'roster'
                ? 'bg-[#3f291d]/20 text-[#3f291d]'
                : 'bg-[#16273f] text-[#e5e5c7]'
            }`}
          >
            {ownedInvokerCount}/{totalInvokers}
          </span>
        </button>
      </div>

      {/* Encounter Navigator */}
      <div className="flex min-h-0 flex-1 flex-col px-3 pt-3">
        <div className="mb-2 flex items-center justify-between px-1">
          <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#d6bb63]">
            Encounters
          </span>
          <span className="tabular-nums text-[10px] text-[#9aabbf]">
            {visibleEncounters.length} fights
          </span>
        </div>

        {/* Mode Pill Grid */}
        <div className="itl-pill-wrap mb-2.5 gap-1">
          {MODE_LABELS.map(({ mode, short }) => {
            const active = modeFilter === mode;
            return (
              <button
                key={mode}
                type="button"
                onClick={() => handleModeClick(mode)}
                className={`rounded-lg border px-2 py-1 text-[11px] font-semibold transition ${
                  active
                    ? 'border-[#d6bb63]/70 bg-[#ffdd6e]/16 text-[#ffdd6e]'
                    : 'border-[#20374f]/80 bg-[#0e1a2c] text-[#9aabbf] hover:border-[#3b5a8c] hover:text-white'
                }`}
              >
                {short}
              </button>
            );
          })}
        </div>

        {/* Scrollable Boss List */}
        <div className="itl-scroll-region flex-1 space-y-1 pb-3 pr-1">
          {visibleEncounters.map((enc) => {
            const isSelected = enc.id === selectedEnc.id && activeTab === 'optimizer';
            const ctx = resolveEncounterContext(
              enc,
              enc.id === selectedEnc.id
                ? selectedStageId
                : selectedStageByEncounter[enc.id],
              enc.rotatableElement ? activeElement : undefined
            );

            return (
              <button
                key={enc.id}
                type="button"
                onClick={() => handleEncounterClick(enc.id)}
                className={`group flex w-full items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-left transition ${
                  isSelected
                    ? 'border-[#d6bb63]/65 bg-gradient-to-r from-[#ffdd6e]/14 via-[#16273f]/90 to-[#0e1a2c] text-white shadow-sm'
                    : 'border-transparent bg-transparent text-[#c7d4e6] hover:border-[#20374f] hover:bg-[#0e1a2c]/90 hover:text-white'
                }`}
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className={`h-2 w-2 shrink-0 rounded-full ${ELEMENT_DOT[ctx.activeElement]}`}
                    title={ctx.activeElement}
                  />
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold">
                      {enc.name.replace(/,.*$/, '')}
                    </div>
                    <div className="truncate text-[10px] text-[#9aabbf]">
                      {ctx.stage ? `${ctx.stage.label} • ` : ''}
                      {ctx.activeElement} • {enc.teamSize}v
                    </div>
                  </div>
                </div>
                <span className="tabular-nums shrink-0 rounded bg-[#090f1b]/90 px-1.5 py-0.5 text-[10px] font-semibold text-[#e5e5c7]">
                  {ctx.effectiveEncounter.accuracyTarget}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Bottom Box Controls & Connected Player Plaque */}
      <div className="space-y-2.5 border-t border-[#d6bb63]/20 bg-[#090f1b]/80 p-3">
        {importedProfile ? (
          <div className="flex items-center gap-2 rounded-xl border border-[#7ad36a]/35 bg-[#7ad36a]/8 px-2.5 py-2">
            {importedProfile.avatarUrl && (
              <img
                src={importedProfile.avatarUrl}
                alt={importedProfile.name}
                className="block h-8 w-8 shrink-0 rounded-lg border border-[#d6bb63]/60 object-cover object-top"
              />
            )}
            <div className="min-w-0 flex-1 leading-tight">
              <div className="flex items-center gap-1 truncate text-xs font-bold text-white">
                {importedProfile.clanAbbreviation && (
                  <span className="text-[#ffdd6e]">
                    [{importedProfile.clanAbbreviation}]
                  </span>
                )}
                <span className="truncate">{importedProfile.name}</span>
              </div>
              <div className="tabular-nums truncate text-[10px] text-[#9aabbf]">
                Lv {importedProfile.level} •{' '}
                {(importedProfile.totalPower / 1000).toFixed(1)}K •{' '}
                {ownedTitanCount} Titans
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                disabled={isSyncingLamb}
                onClick={() => onRefreshLamb()}
                title="Refresh synced box from invokers.com"
                className="rounded-md border border-[#7ad36a]/40 bg-[#7ad36a]/15 p-1 text-[#7ad36a] transition hover:bg-[#7ad36a]/25 disabled:opacity-50"
              >
                <RefreshCw
                  className={`h-3 w-3 ${isSyncingLamb ? 'animate-spin' : ''}`}
                />
              </button>
              <button
                type="button"
                onClick={onClearProfile}
                title="Hide synced player banner"
                className="rounded-md border border-[#20374f] bg-[#16273f] p-1 text-[#9aabbf] hover:text-white"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between rounded-xl border border-[#20374f]/80 bg-[#0e1a2c] px-2.5 py-1.5 text-[11px] text-[#9aabbf]">
            <span className="flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5 text-[#8e7cff]" />
              Titans Owned
            </span>
            <span className="tabular-nums font-bold text-[#e5e5c7]">
              {ownedTitanCount}/{totalTitans}
            </span>
          </div>
        )}

        <div className="flex items-center gap-1.5">
          <label className="sr-only" htmlFor="preset-select">
            Load preset box
          </label>
          <select
            id="preset-select"
            defaultValue=""
            onChange={(e) => {
              const val = e.target.value as PresetName | '';
              if (val) {
                onApplyPreset(val);
                e.target.value = '';
              }
            }}
            className="min-w-0 flex-1 rounded-lg border border-[#20374f] bg-[#0e1a2c] px-2 py-1.5 text-[11px] font-semibold text-[#e5e5c7] transition hover:border-[#3b5a8c] focus:border-[#ffdd6e] focus:outline-none"
          >
            <option value="" disabled>
              Load Preset Box…
            </option>
            <option value="f2p">F2P Starter Box</option>
            <option value="midgame">Mid-Game Box</option>
            <option value="endgame">Endgame Full Box</option>
            <option value="empty">Clear All Owned</option>
          </select>

          <button
            type="button"
            onClick={onOpenImportExport}
            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#d6bb63]/35 bg-[#16273f] px-2.5 py-1.5 text-[11px] font-bold text-[#ffdd6e] transition hover:border-[#ffdd6e]/70 hover:bg-[#20374f]"
          >
            <Download className="h-3 w-3" />
            JSON
          </button>
        </div>

        <button
          type="button"
          onClick={onOpenPrivacy}
          className="flex w-full items-center justify-between rounded-lg border border-[#20374f]/80 bg-[#0e1a2c]/80 px-2.5 py-1.5 text-[10px] font-semibold text-[#9aabbf] transition hover:border-[#7ad36a]/45 hover:text-[#9be88d]"
        >
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-[#7ad36a]" />
            Privacy &amp; Data Protection
          </span>
          <span className="text-[9px] uppercase tracking-wider text-[#7ad36a]">
            Local Only
          </span>
        </button>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sticky Left Rail */}
      <aside className="hidden lg:sticky lg:top-0 lg:block lg:h-dvh lg:w-[272px] lg:shrink-0 lg:border-r lg:border-[#d6bb63]/20">
        {sidebarContent}
      </aside>

      {/* Mobile Slide-Over Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#040914]/75 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-dvh w-[280px] max-w-[85vw] border-r border-[#d6bb63]/30 shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
