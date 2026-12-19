import {
  AlertTriangle,
  Ban,
  CheckCircle2,
  Link2,
  Lock,
  SlidersHorizontal,
  Star,
  Unlock,
} from 'lucide-react';
import type { RecommendedSlot, TitanRecommendation } from '../types/game';
import {
  ELEMENT_BADGE,
  GRADE_BADGE,
  RARITY_BORDER,
  RARITY_TEXT,
  RARITY_TOP_BAR,
} from '../utils/styles';
import { UnitAvatar } from './UnitAvatar';

interface SlotCardProps {
  slot: RecommendedSlot;
  slotIndex: number;
  titanPairing?: TitanRecommendation;
  onTogglePin: (id: string) => void;
  onBan: (id: string) => void;
  onBanTitan: (id: string) => void;
  onOpenGear: (slot: RecommendedSlot) => void;
}

export function SlotCard({
  slot,
  slotIndex,
  titanPairing,
  onTogglePin,
  onBan,
  onBanTitan,
  onOpenGear,
}: SlotCardProps) {
  const { invoker, state, gearChecklist } = slot;
  const unlockedAccessories = gearChecklist.accessories.filter(
    (a) => a.unlocked
  ).length;

  return (
    <article
      className={`relative flex flex-col justify-between overflow-clip rounded-2xl border bg-gradient-to-b from-[#12223b]/95 via-[#0e1a2c] to-[#0a1424] transition hover:-translate-y-0.5 ${
        slot.pinned
          ? 'border-[#ffdd6e]/80 ring-1 ring-[#ffdd6e]/35 shadow-[0_10px_28px_rgba(255,221,110,0.14)]'
          : RARITY_BORDER[invoker.rarity]
      }`}
    >
      {/* Official Rarity Top Highlight Strip */}
      <div
        className={`h-[3px] w-full bg-gradient-to-r ${RARITY_TOP_BAR[invoker.rarity]}`}
        aria-hidden="true"
      />

      <div className="flex flex-1 flex-col justify-between p-3.5">
        <div>
          {/* Slot Top Meta Row */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex min-w-0 items-center gap-1.5">
              <span className="tabular-nums rounded bg-[#16273f] px-1.5 py-0.5 text-[10px] font-extrabold text-[#ffdd6e] ring-1 ring-[#d6bb63]/25">
                #{slotIndex + 1}
              </span>
              <span className="truncate text-[11px] font-bold text-[#59c3c9]">
                {slot.roleLabel}
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => onTogglePin(invoker.id)}
                title={slot.pinned ? 'Unlock Invoker' : 'Pin Invoker into team'}
                className={`rounded-lg border p-1 transition ${
                  slot.pinned
                    ? 'border-[#ffdd6e]/65 bg-[#ffdd6e]/18 text-[#ffdd6e]'
                    : 'border-[#20374f] bg-[#0b1322]/90 text-[#9aabbf] hover:border-[#3b5a8c] hover:text-white'
                }`}
              >
                {slot.pinned ? (
                  <Lock className="h-3 w-3" />
                ) : (
                  <Unlock className="h-3 w-3" />
                )}
              </button>
              <button
                type="button"
                onClick={() => onBan(invoker.id)}
                title="Exclude from this fight & recompute"
                className="rounded-lg border border-[#20374f] bg-[#0b1322]/90 p-1 text-[#9aabbf] transition hover:border-[#f05d56]/55 hover:bg-[#f05d56]/15 hover:text-[#ff9b96]"
              >
                <Ban className="h-3 w-3" />
              </button>
            </div>
          </div>

          {/* Collectible Hero Identity */}
          <div className="mt-3 flex items-start gap-2.5">
            <UnitAvatar
              src={invoker.iconUrl}
              name={invoker.name}
              rarity={invoker.rarity}
              size="md"
              levelBadge={state.level ?? state.liveLevel}
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-1.5">
                <h3 className="truncate text-sm font-extrabold text-[#f6f6f6]">
                  {invoker.name}
                </h3>
                <span
                  className={`shrink-0 rounded border px-1.5 py-0.2 text-[10px] font-extrabold ${GRADE_BADGE[invoker.tierGrade]}`}
                >
                  {invoker.tierGrade}
                </span>
              </div>
              <p className="mt-0.5 truncate text-[11px] text-[#9aabbf]">
                <span className={`font-semibold ${RARITY_TEXT[invoker.rarity]}`}>
                  {invoker.rarity}
                </span>{' '}
                • {invoker.faction}
              </p>
              <div className="mt-1.5 flex flex-wrap items-center gap-1">
                <span
                  className={`rounded border px-1.5 py-0.2 text-[10px] font-semibold ${ELEMENT_BADGE[invoker.element]}`}
                >
                  {invoker.element}
                </span>
                <span className="tabular-nums inline-flex items-center gap-0.5 rounded bg-[#8e7cff]/18 px-1.5 py-0.2 text-[10px] font-bold text-[#d0c7ff]">
                  <Star className="h-2.5 w-2.5 fill-[#d75cfb] text-[#d75cfb]" />
                  {state.awakening}★
                </span>
                {state.livePower != null && state.livePower > 0 ? (
                  <span className="tabular-nums rounded bg-[#ffdd6e]/14 px-1.5 py-0.2 text-[10px] font-bold text-[#ffdd6e]">
                    {(state.livePower / 1000).toFixed(1)}K
                  </span>
                ) : (
                  <span
                    className={`rounded px-1.5 py-0.2 text-[9px] font-bold uppercase ${
                      state.builtTier === 'maxed'
                        ? 'bg-[#7ad36a]/15 text-[#9be88d]'
                        : state.builtTier === 'mid'
                        ? 'bg-[#34adef]/15 text-[#7fd3ff]'
                        : 'bg-[#16273f] text-[#9aabbf]'
                    }`}
                  >
                    {state.builtTier}
                  </span>
                )}
                {state.combatSkillLevel != null && (
                  <span
                    title="Combat skill upgrades (Active 1–3, Ultimate, Combo)"
                    className="tabular-nums rounded bg-[#16273f] px-1.5 py-0.2 text-[10px] font-bold text-[#8ce8ed] ring-1 ring-[#59c3c9]/25"
                  >
                    Sk {state.combatSkillLevel}/{state.combatSkillMax ?? 30}
                  </span>
                )}
                {slot.toleranceSummary && (
                  <span
                    title={slot.toleranceSummary.entries
                      .map(
                        (e) =>
                          `${e.corruption}: ${e.unitTolerancePct}% (${e.stageModPct >= 0 ? '+' : ''}${e.stageModPct}% stage = ${e.effectiveTolerancePct}%)`
                      )
                      .join(' • ')}
                    className={`tabular-nums rounded px-1.5 py-0.2 text-[10px] font-bold ${
                      slot.toleranceSummary.matchedCount ===
                      slot.toleranceSummary.requiredCount
                        ? 'bg-[#7ad36a]/18 text-[#9be88d] ring-1 ring-[#7ad36a]/35'
                        : slot.toleranceSummary.matchedCount > 0
                        ? 'bg-[#ffdd6e]/15 text-[#ffe89a] ring-1 ring-[#d6bb63]/35'
                        : 'bg-[#f05d56]/15 text-[#ff9b96] ring-1 ring-[#f05d56]/35'
                    }`}
                  >
                    {slot.toleranceSummary.matchedCount}/
                    {slot.toleranceSummary.requiredCount} Tol
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Bonded Titan Strip */}
          {titanPairing ? (
            <div
              className={`mt-3 flex items-center gap-2 rounded-xl border px-2.5 py-1.5 ${
                titanPairing.isPrimaryInvocation
                  ? 'border-[#d6bb63]/55 bg-gradient-to-r from-[#8e7cff]/20 via-[#16273f] to-[#ffdd6e]/10'
                  : 'border-[#8e7cff]/30 bg-[#0b1322]/90'
              }`}
            >
              <UnitAvatar
                src={titanPairing.titan.iconUrl}
                name={titanPairing.titan.name}
                rarity={titanPairing.titan.rarity}
                size="xs"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1 text-[10px]">
                  <Link2 className="h-2.5 w-2.5 shrink-0 text-[#d6bb63]" />
                  <span className="truncate font-bold text-white">
                    {titanPairing.titan.name}
                  </span>
                  {titanPairing.isPrimaryInvocation && (
                    <span className="shrink-0 rounded bg-[#ffdd6e]/20 px-1 py-0.2 text-[8px] font-extrabold uppercase tracking-wider text-[#ffdd6e]">
                      Primary
                    </span>
                  )}
                </div>
                <div className="truncate text-[9px] text-[#c7d4e6]">
                  {(titanPairing.state.level ?? titanPairing.state.liveLevel) !=
                    null && (
                    <span className="tabular-nums font-bold text-[#8ce8ed]">
                      Lv {titanPairing.state.level ?? titanPairing.state.liveLevel}{' '}
                      •{' '}
                    </span>
                  )}
                  {titanPairing.titan.universal
                    ? 'Universal Dragon'
                    : titanPairing.titan.faction}{' '}
                  • <span className="text-[#e5e5c7]">{titanPairing.titan.boundPassive}</span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onBanTitan(titanPairing.titan.id)}
                title={`Exclude ${titanPairing.titan.name} from this fight & recompute`}
                aria-label={`Exclude Titan ${titanPairing.titan.name}`}
                className="shrink-0 rounded-lg border border-[#20374f] bg-[#0b1322]/90 p-1 text-[#9aabbf] transition hover:border-[#f05d56]/55 hover:bg-[#f05d56]/15 hover:text-[#ff9b96]"
              >
                <Ban className="h-2.5 w-2.5" />
              </button>
            </div>
          ) : (
            <div className="mt-3 rounded-xl border border-dashed border-[#20374f] bg-[#090f1b]/65 px-2.5 py-1.5 text-[10px] text-[#6e829e]">
              No owned {invoker.faction} / Dragon Titan
            </div>
          )}

          {/* Why Picked */}
          <div className="mt-3 space-y-1.5 border-t border-[#94aad2]/14 pt-2.5">
            {slot.reasons.map((reason) => (
              <div
                key={reason}
                className="flex items-start gap-1.5 text-[11px] leading-snug text-[#d5deee]"
              >
                <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-[#7ad36a]" />
                <span>{reason}</span>
              </div>
            ))}
            {slot.warnings.map((warn) => (
              <div
                key={warn}
                className="flex items-start gap-1.5 text-[11px] leading-snug text-[#ff9b96]"
              >
                <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0 text-[#f05d56]" />
                <span>{warn}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Gearing Footer */}
        <div className="mt-3.5 border-t border-[#94aad2]/14 pt-2.5">
          <div className="mb-2 flex items-center justify-between gap-1 text-[10px] text-[#9aabbf]">
            <span className="truncate">
              <strong className="text-[#e5e5c7]">
                {gearChecklist.recommendedSets.join(' + ')}
              </strong>
            </span>
            <span className="tabular-nums shrink-0 font-semibold text-[#c2b8ff]">
              {unlockedAccessories}/5 Acc
            </span>
          </div>
          <button
            type="button"
            onClick={() => onOpenGear(slot)}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-[#d6bb63]/35 bg-[#16273f]/80 px-3 py-1.5 text-xs font-bold text-[#ffdd6e] transition hover:border-[#ffdd6e]/70 hover:bg-[#20374f]"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Gearing &amp; Stat Targets
          </button>
        </div>
      </div>
    </article>
  );
}
