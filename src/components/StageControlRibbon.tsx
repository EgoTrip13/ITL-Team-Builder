import { useMemo } from 'react';
import {
  AlertTriangle,
  Crosshair,
  Layers,
  RotateCcw,
  Shield,
} from 'lucide-react';
import type { Encounter, ExtendedElement } from '../types/game';
import {
  getSelectableRotationElements,
  getTodaysBossElement,
  getUtcDayShortLabel,
} from '../utils/bossRotation';
import {
  getEncounterStages,
  resolveEncounterContext,
} from '../utils/dungeonStages';
import { ELEMENT_BADGE, ELEMENT_DOT } from '../utils/styles';

interface StageControlRibbonProps {
  encounter: Encounter;
  selectedStageId?: string;
  activeElement: ExtendedElement;
  onSelectStage: (stageId: string) => void;
  onChangeActiveElement: (el: ExtendedElement) => void;
  onResetElementToToday: () => void;
}

export function StageControlRibbon({
  encounter,
  selectedStageId,
  activeElement,
  onSelectStage,
  onChangeActiveElement,
  onResetElementToToday,
}: StageControlRibbonProps) {
  const stages = useMemo(() => getEncounterStages(encounter), [encounter]);
  const resolved = useMemo(
    () => resolveEncounterContext(encounter, selectedStageId, activeElement),
    [encounter, selectedStageId, activeElement]
  );

  return (
    <section className="itl-panel rounded-2xl p-3.5">
      {/* Top Row: Strategy Summary + Live Stage Stat Goals */}
      <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#d6bb63]">
              Boss Strategy
            </span>
            {encounter.traps.slice(0, 2).map((trap) => (
              <span
                key={trap.label}
                className="inline-flex items-center gap-1 rounded border border-[#f05d56]/40 bg-[#f05d56]/12 px-1.5 py-0.5 text-[10px] font-semibold text-[#ff9b96]"
              >
                <AlertTriangle className="h-2.5 w-2.5" />
                {trap.label}
              </span>
            ))}
            {encounter.requiredElement && (
              <span className="rounded border border-[#d6bb63]/45 bg-[#ffdd6e]/12 px-1.5 py-0.5 text-[10px] font-semibold text-[#ffdd6e]">
                {encounter.requiredElement} Only
              </span>
            )}
          </div>
          <p className="text-xs leading-relaxed text-[#c7d4e6]">
            {encounter.strategySummary}
          </p>
        </div>

        {/* Stat Telemetry Pills */}
        <div className="tabular-nums flex shrink-0 flex-wrap items-center gap-1.5 text-[11px]">
          <span className="inline-flex items-center gap-1 rounded-lg border border-[#d6bb63]/35 bg-[#ffdd6e]/10 px-2.5 py-1 font-bold text-[#ffdd6e]">
            <Crosshair className="h-3.5 w-3.5" />
            ACC ≥{resolved.effectiveEncounter.accuracyTarget}
          </span>
          {resolved.effectiveEncounter.resistanceTarget != null && (
            <span className="inline-flex items-center gap-1 rounded-lg border border-[#59c3c9]/35 bg-[#59c3c9]/10 px-2.5 py-1 font-bold text-[#8ce8ed]">
              <Shield className="h-3.5 w-3.5" />
              RES ≥{resolved.effectiveEncounter.resistanceTarget}
            </span>
          )}
          {resolved.stage?.toleranceMod != null && (
            <span
              className={`rounded-lg border px-2.5 py-1 font-bold ${
                resolved.stage.toleranceMod < 0
                  ? 'border-[#f05d56]/40 bg-[#f05d56]/12 text-[#ff9b96]'
                  : resolved.stage.toleranceMod === 0
                  ? 'border-[#3b5a8c]/50 bg-[#16273f] text-[#d5deee]'
                  : 'border-[#7ad36a]/35 bg-[#7ad36a]/10 text-[#9be88d]'
              }`}
            >
              Tol {resolved.stage.toleranceMod > 0 ? '+' : ''}
              {resolved.stage.toleranceMod}
            </span>
          )}
        </div>
      </div>

      {/* Bottom Row: Compact Stage / Difficulty Selector + Daily UTC Rotation (Sedula) */}
      {(stages.length > 0 || encounter.rotatableElement) && (
        <div className="mt-3 flex flex-col gap-3 border-t border-[#94aad2]/14 pt-3 xl:flex-row xl:items-center xl:justify-between">
          {stages.length > 0 && resolved.stage && (
            <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
              <span className="inline-flex shrink-0 items-center gap-1 text-[10px] font-bold uppercase tracking-[0.12em] text-[#e5e5c7]">
                <Layers className="h-3 w-3 text-[#d6bb63]" />
                {encounter.stagePreset === 'sedula_5'
                  ? 'Difficulty'
                  : encounter.stagePreset === 'spire_5'
                  ? 'Floors'
                  : 'Stage'}
              </span>
              <div className="itl-pill-wrap gap-1">
                {stages.map((stage) => {
                  const active = stage.id === resolved.stage?.id;
                  return (
                    <button
                      key={stage.id}
                      type="button"
                      onClick={() => onSelectStage(stage.id)}
                      title={`${stage.label}${stage.element ? ` (${stage.element})` : ''} — ACC ≥${stage.accuracyTarget}${stage.resistanceTarget ? `, RES ≥${stage.resistanceTarget}` : ''}${stage.toleranceMod != null ? `, Tol ${stage.toleranceMod > 0 ? '+' : ''}${stage.toleranceMod}` : ''}`}
                      className={`tabular-nums inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[11px] font-bold transition ${
                        active
                          ? 'border-[#ffdd6e]/80 bg-[#ffdd6e]/18 text-[#ffdd6e] shadow-[0_0_10px_rgba(255,221,110,0.16)]'
                          : 'border-[#20374f] bg-[#090f1b]/90 text-[#9aabbf] hover:border-[#3b5a8c] hover:bg-[#16273f] hover:text-white'
                      }`}
                    >
                      {encounter.stageElements && stage.element && (
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${ELEMENT_DOT[stage.element]}`}
                          aria-hidden="true"
                        />
                      )}
                      <span>{stage.shortLabel}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Daily UTC Rotation Picker (Sedula) */}
          {encounter.rotatableElement &&
            (() => {
              const todaysElement = getTodaysBossElement(encounter.id);
              const isToday = activeElement === todaysElement;
              const selectableElements = getSelectableRotationElements(
                encounter.id
              );
              const utcDayLabel = getUtcDayShortLabel();

              return (
                <div className="flex shrink-0 flex-wrap items-center gap-2 rounded-xl border border-[#20374f] bg-[#090f1b]/85 px-2.5 py-1.5">
                  <div className="flex items-center gap-1">
                    {selectableElements.map((el) => {
                      const isTodayChip = el === todaysElement;
                      return (
                        <button
                          key={el}
                          type="button"
                          onClick={() => onChangeActiveElement(el)}
                          title={
                            isTodayChip
                              ? `Today's ${utcDayLabel} rotation`
                              : `Preview ${el} rotation`
                          }
                          className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-bold transition ${
                            activeElement === el
                              ? ELEMENT_BADGE[el]
                              : 'border-[#20374f] bg-[#0e1a2c] text-[#9aabbf] hover:text-white'
                          }`}
                        >
                          {isTodayChip && (
                            <span
                              className="h-1.5 w-1.5 rounded-full bg-[#7ad36a]"
                              aria-hidden="true"
                            />
                          )}
                          {el}
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={onResetElementToToday}
                    disabled={isToday}
                    title={`Reset to today's ${utcDayLabel} element (${todaysElement})`}
                    className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-bold transition ${
                      isToday
                        ? 'cursor-default border-[#7ad36a]/35 bg-[#7ad36a]/10 text-[#7ad36a]'
                        : 'border-[#d6bb63]/60 bg-[#ffdd6e]/15 text-[#ffdd6e] hover:bg-[#ffdd6e]/25'
                    }`}
                  >
                    <RotateCcw className="h-2.5 w-2.5" />
                    {isToday
                      ? `Today (${utcDayLabel})`
                      : `Reset to Today (${todaysElement})`}
                  </button>
                </div>
              );
            })()}
        </div>
      )}
    </section>
  );
}
