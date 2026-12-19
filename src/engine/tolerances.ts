import type {
  CorruptionType,
  Encounter,
  Invoker,
  OwnedInvokerState,
  SlotToleranceSummary,
  ToleranceCheckEntry,
} from '../types/game';

const VALID_CORRUPTIONS: ReadonlySet<CorruptionType> = new Set([
  'Blight',
  'Daze',
  'Fatigue',
  'Crush',
  'Bloodrot',
  'Mana Shock',
  'Frost',
  'Mindfog',
  'Nightmare',
  'Atrophy',
  'Manaburn',
  'Paralysis',
]);

export function getEncounterCorruptions(encounter: Encounter): CorruptionType[] {
  if (!Array.isArray(encounter.corruptions) || encounter.corruptions.length === 0) {
    return [];
  }
  return encounter.corruptions.filter((c): c is CorruptionType =>
    VALID_CORRUPTIONS.has(c as CorruptionType)
  );
}

function estimateManualTolerancePct(
  invoker: Invoker,
  state: OwnedInvokerState,
  corruption: CorruptionType
): number {
  const innate = invoker.tolerances ?? [];
  if (!innate.includes(corruption)) return 0;

  if (state.toleranceSkillLevel != null) {
    const perSlotAvg = state.toleranceSkillLevel / Math.max(1, innate.length);
    return Math.min(150, Math.round(50 + perSlotAvg * 16.67));
  }

  const effectiveLevel = state.level ?? state.liveLevel;
  if (state.builtTier === 'maxed' || (effectiveLevel != null && effectiveLevel >= 55)) {
    return 110;
  }
  if (state.builtTier === 'mid' || (effectiveLevel != null && effectiveLevel >= 35)) {
    return 75;
  }
  return 50;
}

export interface ToleranceEvaluation {
  summary?: SlotToleranceSummary;
  scoreDelta: number;
  reasons: string[];
  warnings: string[];
}

export function evaluateToleranceFit(
  invoker: Invoker,
  state: OwnedInvokerState,
  encounter: Encounter,
  toleranceMod?: number
): ToleranceEvaluation {
  const bossCorruptions = getEncounterCorruptions(encounter);
  if (bossCorruptions.length === 0) {
    return { scoreDelta: 0, reasons: [], warnings: [] };
  }

  const stageModPct = toleranceMod ?? 0;
  const hasLiveMap =
    state.liveTolerances != null && Object.keys(state.liveTolerances).length > 0;

  const entries: ToleranceCheckEntry[] = bossCorruptions.map((corruption) => {
    const unitTolerancePct = hasLiveMap
      ? state.liveTolerances?.[corruption] ?? 0
      : estimateManualTolerancePct(invoker, state, corruption);
    const effectiveTolerancePct = unitTolerancePct + stageModPct;
    return {
      corruption,
      unitTolerancePct,
      stageModPct,
      effectiveTolerancePct,
      isLive: hasLiveMap,
      matched: unitTolerancePct > 0,
    };
  });

  const matchedEntries = entries.filter((e) => e.matched);
  const matchedCount = matchedEntries.length;
  const requiredCount = entries.length;

  let scoreDelta = 0;

  if (stageModPct > 0) {
    // Early stages (Stages 1-9) provide a positive Tolerance buffer: mild bonus for matches, no penalty
    for (const entry of entries) {
      if (entry.matched) {
        const gentleBonus = Math.max(2, 5 - stageModPct * 0.04);
        scoreDelta += gentleBonus;
      }
    }
  } else if (stageModPct === 0) {
    // Midpoint (Stage 10): solid reward for matching Tolerances
    for (const entry of entries) {
      if (entry.matched) {
        const extra = Math.min(4, Math.max(0, (entry.unitTolerancePct - 50) * 0.04));
        scoreDelta += 8 + extra;
      } else {
        scoreDelta -= 2;
      }
    }
  } else if (stageModPct > -60) {
    // Mid-High stages (Stages 11-15, -10% to -50%): clear progressive Tolerance scaling
    const severity = Math.min(1, Math.abs(stageModPct) / 50);
    for (const entry of entries) {
      if (entry.matched) {
        if (entry.effectiveTolerancePct >= 0) {
          const surplus = Math.min(5, Math.max(0, entry.effectiveTolerancePct * 0.06));
          scoreDelta += 12 + severity * 12 + surplus;
        } else {
          scoreDelta += 5 + severity * 6;
        }
      } else {
        scoreDelta -= 5 + severity * 10;
      }
    }
  } else {
    // High-End stages (Stages 16-20, -60% to -100%): heavy Tolerance enforcement
    const highSeverity = Math.min(1, (Math.abs(stageModPct) - 60) / 40);
    if (matchedCount === 0) {
      // Zero boss Tolerances on Stage 16-20: steep -55 (Stg 16) to -95 (Stg 20) vulnerability penalty
      // Still eligible as a fallback if the user's box lacks enough Tolerance units to form a full squad
      scoreDelta = -(55 + highSeverity * 40);
    } else {
      for (const entry of entries) {
        if (entry.matched) {
          if (entry.effectiveTolerancePct >= 0) {
            const surplus = Math.min(6, Math.max(0, entry.effectiveTolerancePct * 0.08));
            scoreDelta += 26 + highSeverity * 12 + surplus;
          } else {
            scoreDelta += 13 + highSeverity * 6;
          }
        } else {
          // 1/2 matched unit still stays positive while clearly favoring 2/2 matched units
          scoreDelta -= 8 + highSeverity * 6;
        }
      }
    }
  }

  const roundedDelta = Math.round(scoreDelta);

  const reasons: string[] = [];
  const warnings: string[] = [];

  if (matchedCount === requiredCount) {
    const names = matchedEntries.map((e) => e.corruption).join(' + ');
    const pcts = matchedEntries.map((e) => `${e.unitTolerancePct}%`).join(' / ');
    reasons.push(`Matches ${names} Tolerance (${pcts})`);
  } else if (matchedCount > 0) {
    const first = matchedEntries[0];
    reasons.push(`Covers ${first.corruption} Tolerance (${first.unitTolerancePct}%)`);
  }

  if (stageModPct <= -40 && matchedCount === 0) {
    warnings.push(
      `0% Tolerance vs ${bossCorruptions.join(' / ')} (${stageModPct}% stage mod)`
    );
  } else if (
    stageModPct <= -60 &&
    entries.every((e) => e.effectiveTolerancePct < 0)
  ) {
    warnings.push(
      `Low effective Tolerance vs ${stageModPct}% stage mod — level Tolerance skills`
    );
  }

  return {
    summary: {
      matchedCount,
      requiredCount,
      stageModPct,
      scoreDelta: roundedDelta,
      entries,
    },
    scoreDelta: roundedDelta,
    reasons,
    warnings,
  };
}
