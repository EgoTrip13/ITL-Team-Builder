import { Cpu, RotateCcw, Sparkles, Trophy } from 'lucide-react';
import type {
  Encounter,
  EngineResult,
  Invoker,
  RecommendedSlot,
  Titan,
} from '../types/game';
import { BackupBench } from './BackupBench';
import { MissingPieceAlerts } from './MissingPieceAlerts';
import { SlotCard } from './SlotCard';
import { TitanPairingCard } from './TitanPairingCard';

interface TeamOutputProps {
  encounter: Encounter;
  result: EngineResult | null;
  isComputing: boolean;
  bannedInvokerIds: string[];
  bannedTitanIds: string[];
  pinnedInvokerIds: string[];
  allInvokers: Invoker[];
  allTitans: Titan[];
  onTogglePin: (id: string) => void;
  onToggleBan: (id: string) => void;
  onToggleBanTitan: (id: string) => void;
  onResetOverrides: () => void;
  onApplyBenchSwap: (replacesId: string, candidateId: string) => void;
  onOpenGear: (slot: RecommendedSlot) => void;
  onQuickOwnInvoker: (id: string) => void;
  onOpenRoster: () => void;
}

export function TeamOutput({
  encounter,
  result,
  isComputing,
  bannedInvokerIds,
  bannedTitanIds,
  pinnedInvokerIds,
  allInvokers,
  allTitans,
  onTogglePin,
  onToggleBan,
  onToggleBanTitan,
  onResetOverrides,
  onApplyBenchSwap,
  onOpenGear,
  onQuickOwnInvoker,
  onOpenRoster,
}: TeamOutputProps) {
  const hasOverrides =
    pinnedInvokerIds.length > 0 ||
    bannedInvokerIds.length > 0 ||
    bannedTitanIds.length > 0;

  if (!result) {
    return (
      <div className="itl-panel flex h-44 items-center justify-center rounded-2xl text-sm text-[#9aabbf]">
        Initializing client-side Web Worker scoring engine…
      </div>
    );
  }

  const { breakdown } = result;
  const layerChips = [
    { label: 'Rules/Tol', val: breakdown.hardRules },
    { label: 'Balance', val: breakdown.roleBalance },
    { label: 'Synergy', val: breakdown.debuffSynergy },
    { label: 'Lv/Skills', val: breakdown.tierInvestment },
    { label: 'Titan', val: breakdown.titanSynergy },
  ];

  return (
    <div className="space-y-4">
      {/* Compact Unified Score & Telemetry Banner */}
      <div className="itl-panel-gold rounded-2xl px-4 py-3">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#ffdd6e]/50 bg-gradient-to-br from-[#ffdd6e]/25 to-[#d9a13b]/10 text-[#ffdd6e]">
              <Trophy className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-sm font-bold tracking-wide text-[#f6f6f6] sm:text-base">
                  #1 Recommended Team for {encounter.name}
                  {result.stageLabel ? ` — ${result.stageLabel}` : ''}
                </h2>
                <span className="tabular-nums rounded-full border border-[#d6bb63]/65 bg-[#ffdd6e]/18 px-2.5 py-0.5 text-xs font-extrabold text-[#ffdd6e]">
                  Score: {breakdown.total}
                </span>
              </div>
              <div className="tabular-nums mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-[#9aabbf]">
                <span className="inline-flex items-center gap-1">
                  <Cpu className="h-3 w-3 text-[#59c3c9]" />
                  {isComputing
                    ? 'Scoring combinations…'
                    : `Evaluated ${result.combinationsEvaluated.toLocaleString()} comps from ${result.candidatePoolSize} finalists in ${result.elapsedMs}ms`}
                </span>
              </div>
            </div>
          </div>

          {/* Inline 5-Layer Score Pills + Reset Overrides */}
          <div className="flex flex-wrap items-center gap-1.5">
            {layerChips.map((chip) => (
              <div
                key={chip.label}
                className="tabular-nums flex items-center gap-1.5 rounded-lg border border-[#20374f] bg-[#090f1b]/85 px-2 py-1 text-[11px]"
              >
                <span className="text-[#9aabbf]">{chip.label}</span>
                <span
                  className={`font-extrabold ${
                    chip.val < 0 ? 'text-[#f05d56]' : 'text-[#e5e5c7]'
                  }`}
                >
                  {chip.val > 0 ? `+${chip.val}` : chip.val}
                </span>
              </div>
            ))}

            {hasOverrides && (
              <button
                type="button"
                onClick={onResetOverrides}
                className="inline-flex items-center gap-1 rounded-lg border border-[#d6bb63]/55 bg-[#ffdd6e]/15 px-2.5 py-1 text-[11px] font-bold text-[#ffdd6e] transition hover:bg-[#ffdd6e]/25"
              >
                <RotateCcw className="h-3 w-3" />
                Reset (
                {pinnedInvokerIds.length +
                  bannedInvokerIds.length +
                  bannedTitanIds.length}
                )
              </button>
            )}
          </div>
        </div>

        {/* Compact Kit Coverage & Excluded Chips */}
        {(result.coveredTags.length > 0 ||
          bannedInvokerIds.length > 0 ||
          bannedTitanIds.length > 0) && (
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-[#94aad2]/14 pt-2.5">
            <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-[#d6bb63]">
              <Sparkles className="h-3 w-3" />
              Kit:
            </span>
            {result.coveredTags.map((tag) => (
              <span
                key={tag}
                className="rounded-md border border-[#20374f] bg-[#16273f]/75 px-1.5 py-0.5 text-[10px] font-medium text-[#d5deee]"
              >
                {tag}
              </span>
            ))}

            {(bannedInvokerIds.length > 0 || bannedTitanIds.length > 0) && (
              <div className="ml-auto flex flex-wrap items-center gap-1">
                <span className="text-[10px] font-bold text-[#ff9b96]">
                  Excluded:
                </span>
                {bannedInvokerIds.map((id) => {
                  const name = allInvokers.find((i) => i.id === id)?.name ?? id;
                  return (
                    <button
                      key={`inv-${id}`}
                      type="button"
                      onClick={() => onToggleBan(id)}
                      className="rounded border border-[#f05d56]/45 bg-[#f05d56]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#ff9b96] hover:bg-[#f05d56]/25"
                    >
                      {name} ×
                    </button>
                  );
                })}
                {bannedTitanIds.map((id) => {
                  const name = allTitans.find((t) => t.id === id)?.name ?? id;
                  return (
                    <button
                      key={`tit-${id}`}
                      type="button"
                      onClick={() => onToggleBanTitan(id)}
                      title={`Restore Titan ${name}`}
                      className="rounded border border-[#8e7cff]/50 bg-[#8e7cff]/20 px-1.5 py-0.5 text-[10px] font-bold text-[#d0c7ff] hover:bg-[#8e7cff]/30"
                    >
                      Titan: {name} ×
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Insufficient Roster Notice */}
      {result.insufficientRosterMessage && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#d6bb63]/45 bg-[#ffdd6e]/10 p-3.5 text-xs text-[#ffe89a]">
          <span>{result.insufficientRosterMessage}</span>
          <button
            type="button"
            onClick={onOpenRoster}
            className="itl-btn-gold rounded-lg px-3 py-1 text-xs font-extrabold"
          >
            Open My Roster
          </button>
        </div>
      )}

      {/* #1 Recommended Team Cards (Front & Center Above the Fold) */}
      {result.team.length > 0 && (
        <section>
          <div
            className={`grid grid-cols-1 gap-3 sm:grid-cols-2 ${
              encounter.teamSize === 5
                ? 'lg:grid-cols-3 2xl:grid-cols-5'
                : 'lg:grid-cols-2 xl:grid-cols-4'
            }`}
          >
            {result.team.map((slot, idx) => {
              const slotTitan = result.titanPairings.find(
                (p) => p.bondedToInvokerId === slot.invoker.id
              );
              return (
                <SlotCard
                  key={slot.invoker.id}
                  slot={slot}
                  slotIndex={idx}
                  titanPairing={slotTitan}
                  onTogglePin={onTogglePin}
                  onBan={onToggleBan}
                  onBanTitan={onToggleBanTitan}
                  onOpenGear={onOpenGear}
                />
              );
            })}
          </div>
        </section>
      )}

      {/* Lower Two-Column Deck: Titans (Left) + Bench & Missing Pieces (Right) */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-12">
        <div className="xl:col-span-7">
          {result.team.length > 0 && (
            <TitanPairingCard
              recommendation={result.titanRecommendation}
              pairings={result.titanPairings}
              bannedTitanCount={bannedTitanIds.length}
              onBanTitan={onToggleBanTitan}
              onResetTitanBans={onResetOverrides}
              onOpenRoster={onOpenRoster}
            />
          )}
        </div>

        <div className="space-y-4 xl:col-span-5">
          <MissingPieceAlerts
            alerts={result.missingPieces}
            onQuickOwnInvoker={onQuickOwnInvoker}
          />
          <BackupBench
            swaps={result.backupSwaps}
            onApplySwap={onApplyBenchSwap}
          />
        </div>
      </div>
    </div>
  );
}
