import { CheckCircle2, Lock, Shield, Sparkles, Star } from 'lucide-react';
import type { Encounter, RecommendedSlot } from '../types/game';
import { ELEMENT_BADGE, RARITY_TEXT } from '../utils/styles';
import { ModalDialog } from './ModalDialog';
import { UnitAvatar } from './UnitAvatar';

interface GearingChecklistModalProps {
  slot: RecommendedSlot | null;
  encounter: Encounter;
  stageLabel?: string;
  onClose: () => void;
}

export function GearingChecklistModal({
  slot,
  encounter,
  stageLabel,
  onClose,
}: GearingChecklistModalProps) {
  const invoker = slot?.invoker;
  const gear = slot?.gearChecklist;
  const state = slot?.state;

  return (
    <ModalDialog
      open={Boolean(slot)}
      onClose={onClose}
      title={invoker ? `${invoker.name} — Gearing & Stat Target Card` : 'Gearing Checklist'}
      subtitle={
        invoker && state
          ? `${invoker.rarity} ${invoker.element} ${invoker.class} • ${invoker.faction} • Awakening ${state.awakening}★ • Tuned for ${encounter.name}${stageLabel ? ` (${stageLabel})` : ''}`
          : undefined
      }
      maxWidthClass="max-w-3xl"
    >
      {slot && invoker && gear && state && (
        <div className="space-y-5">
          {/* Top Highlights */}
          <div className="flex flex-wrap items-center gap-3">
            <UnitAvatar
              src={invoker.iconUrl}
              name={invoker.name}
              rarity={invoker.rarity}
              size="lg"
            />
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`rounded-md border px-2 py-0.5 text-xs font-semibold ${ELEMENT_BADGE[invoker.element]}`}
              >
                {invoker.element}
              </span>
              <span className={`text-xs font-semibold ${RARITY_TEXT[invoker.rarity]}`}>
                {invoker.rarity}
              </span>
              <span className="rounded-md bg-slate-800 px-2 py-0.5 text-xs text-slate-200">
                {slot.roleLabel}
              </span>
              <span className="inline-flex items-center gap-1 rounded-md bg-purple-500/15 px-2 py-0.5 text-xs font-semibold text-purple-200">
                <Star className="h-3 w-3 fill-purple-400 text-purple-300" />
                Awakening {state.awakening}★
              </span>
            </div>
          </div>

          {/* Current Unit Investment, Skills & Boss Tolerance Readiness */}
          {((state.livePower != null && state.livePower > 0) ||
            (state.level ?? state.liveLevel) != null ||
            state.combatSkillLevel != null ||
            slot.toleranceSummary != null) && (
            <div className="space-y-2.5 rounded-xl border border-[#7ad36a]/35 bg-[#7ad36a]/10 p-3">
              <div className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#7ad36a]">
                {state.livePower != null && state.livePower > 0
                  ? 'Your Current Live Box Stats & Readiness'
                  : 'Unit Level, Skills & Tolerance Readiness'}
              </div>
              <div className="tabular-nums flex flex-wrap items-center gap-3 text-xs text-[#d5deee]">
                {(state.level ?? state.liveLevel) != null && (
                  <span>
                    Level:{' '}
                    <strong className="text-white">
                      {state.level ?? state.liveLevel}
                    </strong>
                  </span>
                )}
                {state.livePower != null && state.livePower > 0 && (
                  <span>
                    Power:{' '}
                    <strong className="text-[#ffdd6e]">
                      {state.livePower.toLocaleString()}
                    </strong>
                  </span>
                )}
                {state.combatSkillLevel != null && (
                  <span>
                    Combat Skills:{' '}
                    <strong className="text-[#8ce8ed]">
                      {state.combatSkillLevel}/{state.combatSkillMax ?? 30}
                    </strong>
                  </span>
                )}
                {state.toleranceSkillLevel != null && (
                  <span>
                    Tolerance Skills:{' '}
                    <strong className="text-[#d0c7ff]">
                      {state.toleranceSkillLevel}/12
                    </strong>
                  </span>
                )}
                {state.liveAccuracy != null && (
                  <span>
                    Current ACC:{' '}
                    <strong
                      className={
                        state.liveAccuracy >= encounter.accuracyTarget
                          ? 'text-[#7ad36a]'
                          : 'text-[#f05d56]'
                      }
                    >
                      {state.liveAccuracy}
                    </strong>{' '}
                    <span className="text-[#9aabbf]">
                      (Boss target: ≥{encounter.accuracyTarget})
                    </span>
                  </span>
                )}
                {state.liveCritRate != null && (
                  <span>
                    Current CR:{' '}
                    <strong className="text-[#8ce8ed]">{state.liveCritRate}%</strong>
                  </span>
                )}
              </div>

              {slot.toleranceSummary && (
                <div className="border-t border-[#7ad36a]/20 pt-2">
                  <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2 text-[10px] font-bold uppercase tracking-wider text-[#e5e5c7]">
                    <span>
                      Boss Corruption Tolerance ({slot.toleranceSummary.matchedCount}/
                      {slot.toleranceSummary.requiredCount} Matched)
                    </span>
                    <span className="tabular-nums text-[#9aabbf]">
                      Stage Mod:{' '}
                      {slot.toleranceSummary.stageModPct >= 0
                        ? `+${slot.toleranceSummary.stageModPct}%`
                        : `${slot.toleranceSummary.stageModPct}%`}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {slot.toleranceSummary.entries.map((entry) => {
                      const effGood = entry.effectiveTolerancePct >= 0;
                      return (
                        <div
                          key={entry.corruption}
                          className={`tabular-nums flex items-center justify-between rounded-lg border px-2.5 py-1.5 text-xs ${
                            entry.matched && effGood
                              ? 'border-[#7ad36a]/40 bg-[#0b1322]/85 text-[#9be88d]'
                              : entry.matched
                              ? 'border-[#d6bb63]/40 bg-[#0b1322]/85 text-[#ffe89a]'
                              : 'border-[#f05d56]/35 bg-[#0b1322]/85 text-[#ff9b96]'
                          }`}
                        >
                          <div>
                            <div className="font-bold text-white">
                              {entry.corruption}
                            </div>
                            <div className="text-[10px] text-[#9aabbf]">
                              Unit: {entry.unitTolerancePct}%
                              {entry.isLive ? ' (Live)' : ' (Est.)'}
                            </div>
                          </div>
                          <div className="text-right">
                            <div className="text-xs font-extrabold">
                              {entry.effectiveTolerancePct >= 0
                                ? `+${entry.effectiveTolerancePct}%`
                                : `${entry.effectiveTolerancePct}%`}
                            </div>
                            <div className="text-[9px] uppercase tracking-wider opacity-80">
                              Effective
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Unit-Specific Scaling Callout */}
          <div className="rounded-xl border border-[#d6bb63]/40 bg-[#ffdd6e]/10 p-3.5">
            <div className="flex items-center gap-2 text-xs font-bold text-[#ffdd6e]">
              <Sparkles className="h-4 w-4" />
              Unit Scaling &amp; Build Note
            </div>
            <p className="mt-1 text-xs leading-relaxed text-[#f6f6f6]">
              {gear.scalingNote}
            </p>
          </div>

          {/* Target Benchmarks */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {gear.statTargets.map((target) => (
              <div
                key={target.label}
                className={`rounded-xl border p-3 ${
                  target.highlight
                    ? 'border-[#59c3c9]/45 bg-[#16273f]/80'
                    : 'border-[#20374f] bg-[#090f1b]/80'
                }`}
              >
                <div className="text-[10px] font-bold uppercase tracking-wider text-[#9aabbf]">
                  {target.label}
                </div>
                <div className="tabular-nums mt-1 text-sm font-extrabold text-[#f6f6f6]">
                  {target.value}
                </div>
              </div>
            ))}
          </div>

          {/* Recommended Relic Sets */}
          <div className="rounded-xl border border-[#20374f] bg-[#090f1b]/80 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#e5e5c7]">
                <Shield className="h-4 w-4 text-[#ffdd6e]" />
                Recommended Relic Set Combo (8 Slots)
              </h2>
              <div className="flex gap-1.5">
                {gear.recommendedSets.map((setName) => (
                  <span
                    key={setName}
                    className="rounded-lg border border-[#d6bb63]/45 bg-[#ffdd6e]/14 px-2.5 py-0.5 text-xs font-extrabold text-[#ffdd6e]"
                  >
                    {setName}
                  </span>
                ))}
              </div>
            </div>
            <p className="mt-1.5 text-xs text-[#9aabbf]">{gear.setReasoning}</p>

            {/* 8 Relic Slot Main Stats */}
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {gear.relicMainStats.map((item) => (
                <div
                  key={item.slot}
                  className="rounded-lg border border-[#20374f] bg-[#0e1a2c] p-2.5"
                >
                  <div className="text-[10px] font-bold uppercase tracking-wider text-[#d6bb63]">
                    {item.slot}
                  </div>
                  <div className="mt-0.5 text-xs font-semibold text-[#f6f6f6]">
                    {item.mainStat}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Faction-Locked Awakening-Gated Accessories */}
          <div className="rounded-xl border border-[#20374f] bg-[#090f1b]/80 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-[#d0c7ff]">
                Faction-Locked Accessories ({invoker.faction} Only)
              </h2>
              <span className="text-[11px] text-[#9aabbf]">
                Slots unlock at Awakening 0★ / 2★ / 4★ / 5★ / 6★
              </span>
            </div>

            <div className="mt-3 space-y-2">
              {gear.accessories.map((acc) => (
                <div
                  key={acc.slot}
                  className={`flex flex-col justify-between gap-2 rounded-lg border px-3 py-2.5 sm:flex-row sm:items-center ${
                    acc.unlocked
                      ? 'border-[#8e7cff]/40 bg-[#8e7cff]/12'
                      : 'border-[#20374f]/80 bg-[#0e1a2c]/60 opacity-65'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    {acc.unlocked ? (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[#7ad36a]" />
                    ) : (
                      <Lock className="h-4 w-4 shrink-0 text-[#6e829e]" />
                    )}
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-white">
                          {acc.factionLock} {acc.slot}
                        </span>
                        <span className="rounded bg-[#16273f] px-1.5 py-0.5 text-[10px] font-semibold text-[#d0c7ff]">
                          {acc.requiredAwakening === 0
                            ? 'Base Slot'
                            : `Requires ${acc.requiredAwakening}★`}
                        </span>
                      </div>
                      <p className="text-[11px] text-[#d5deee]">
                        Target: {acc.recommendedStat}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 text-[10px] font-extrabold uppercase ${
                      acc.unlocked ? 'text-[#7ad36a]' : 'text-[#6e829e]'
                    }`}
                  >
                    {acc.unlocked ? 'Unlocked' : 'Locked'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </ModalDialog>
  );
}
