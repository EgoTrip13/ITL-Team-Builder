import type {
  AcquisitionSource,
  Encounter,
  Invoker,
  MissingPieceAlert,
  RecommendedSlot,
  UserRoster,
} from '../types/game';
import { getEncounterCorruptions } from './tolerances';

const ACQUISITION_PRIORITY: Record<AcquisitionSource, number> = {
  starter: 0,
  login: 1,
  fusion: 2,
  summon: 3,
};

function invokerSatisfiesCheck(
  invoker: Invoker,
  kind: 'tag' | 'subRole' | 'class',
  anyOf: string[]
): boolean {
  if (kind === 'class') {
    return anyOf.includes(invoker.class);
  }
  if (kind === 'subRole') {
    return invoker.subRoles.some((sr) => anyOf.includes(sr));
  }
  return invoker.tags.some((t) => anyOf.includes(t));
}

export function detectMissingPieces(
  team: RecommendedSlot[],
  encounter: Encounter,
  allInvokers: Invoker[],
  roster: UserRoster,
  toleranceMod?: number
): MissingPieceAlert[] {
  const alerts: MissingPieceAlert[] = [];

  for (const check of encounter.essentialChecks) {
    const covered = team.some((slot) =>
      invokerSatisfiesCheck(slot.invoker, check.kind, check.anyOf)
    );

    if (!covered) {
      // Find closest accessible Invokers (respecting Spire element restriction if any)
      const candidates = allInvokers
        .filter((inv) => {
          if (encounter.requiredElement && inv.element !== encounter.requiredElement) {
            return false;
          }
          return invokerSatisfiesCheck(inv, check.kind, check.anyOf);
        })
        .sort((a, b) => {
          const acqDiff =
            ACQUISITION_PRIORITY[a.acquisition] - ACQUISITION_PRIORITY[b.acquisition];
          if (acqDiff !== 0) return acqDiff;
          const aOwned = roster.invokers[a.id]?.owned ? 0 : 1;
          const bOwned = roster.invokers[b.id]?.owned ? 0 : 1;
          return aOwned - bOwned;
        })
        .slice(0, 3)
        .map((inv) => ({
          id: inv.id,
          name: inv.name,
          rarity: inv.rarity,
          acquisition: inv.acquisition,
          acquisitionNote: inv.acquisitionNote,
          ownedByUser: Boolean(roster.invokers[inv.id]?.owned),
        }));

      alerts.push({
        id: check.id,
        severity: check.severity,
        title: `Missing ${check.label}`,
        explanation: check.explanation,
        suggestedInvokers: candidates,
      });
    }
  }

  // Accuracy readiness check on high-accuracy encounters
  if (encounter.accuracyTarget >= 100 && team.length > 0) {
    const hasResDown = team.some((s) => s.invoker.tags.includes('RES Down'));
    const debuffersMissingFlask = team.filter(
      (s) =>
        (s.invoker.gearProfile.needsAccuracy || s.invoker.subRoles.includes('Debuffer')) &&
        s.state.awakening < 6
    );

    if (debuffersMissingFlask.length > 0 && !hasResDown) {
      const resDownHelpers = allInvokers
        .filter((inv) => {
          if (encounter.requiredElement && inv.element !== encounter.requiredElement) {
            return false;
          }
          return inv.tags.includes('RES Down');
        })
        .sort(
          (a, b) =>
            ACQUISITION_PRIORITY[a.acquisition] - ACQUISITION_PRIORITY[b.acquisition]
        )
        .slice(0, 2)
        .map((inv) => ({
          id: inv.id,
          name: inv.name,
          rarity: inv.rarity,
          acquisition: inv.acquisition,
          acquisitionNote: inv.acquisitionNote,
          ownedByUser: Boolean(roster.invokers[inv.id]?.owned),
        }));

      alerts.push({
        id: 'accuracy_flask_warning',
        severity: 'warning',
        title: `Accuracy Check (≥${encounter.accuracyTarget} ACC Required)`,
        explanation: `${debuffersMissingFlask
          .map((s) => s.invoker.name)
          .slice(0, 2)
          .join(', ')} are below Awakening 6★ (Flask locked). Run an Accuracy 3pc set + Accuracy Belt, or add a RES Down unit to land debuffs reliably.`,
        suggestedInvokers: resDownHelpers,
      });
    }
  }

  // Corruption Tolerance readiness check on high-stage bosses (Stage 11+, toleranceMod <= -30)
  const bossCorruptions = getEncounterCorruptions(encounter);
  if (
    bossCorruptions.length > 0 &&
    toleranceMod != null &&
    toleranceMod <= -30 &&
    team.length > 0
  ) {
    const vulnerableSlots = team.filter((s) => {
      const summary = s.toleranceSummary;
      if (!summary) return false;
      return (
        summary.matchedCount === 0 ||
        summary.entries.every((e) => e.effectiveTolerancePct < 0)
      );
    });

    if (vulnerableSlots.length >= Math.ceil(team.length * 0.6)) {
      const tolHelpers = allInvokers
        .filter((inv) => {
          if (encounter.requiredElement && inv.element !== encounter.requiredElement) {
            return false;
          }
          const innate = inv.tolerances ?? [];
          return bossCorruptions.some((c) => innate.includes(c));
        })
        .sort((a, b) => {
          const aMatches = (a.tolerances ?? []).filter((t) =>
            bossCorruptions.includes(t)
          ).length;
          const bMatches = (b.tolerances ?? []).filter((t) =>
            bossCorruptions.includes(t)
          ).length;
          if (bMatches !== aMatches) return bMatches - aMatches;
          const aOwned = roster.invokers[a.id]?.owned ? 0 : 1;
          const bOwned = roster.invokers[b.id]?.owned ? 0 : 1;
          if (aOwned !== bOwned) return aOwned - bOwned;
          return (
            ACQUISITION_PRIORITY[a.acquisition] - ACQUISITION_PRIORITY[b.acquisition]
          );
        })
        .slice(0, 3)
        .map((inv) => ({
          id: inv.id,
          name: inv.name,
          rarity: inv.rarity,
          acquisition: inv.acquisition,
          acquisitionNote: inv.acquisitionNote,
          ownedByUser: Boolean(roster.invokers[inv.id]?.owned),
        }));

      alerts.push({
        id: 'tolerance_stage_warning',
        severity: 'warning',
        title: `Low Boss Tolerance (${toleranceMod}% Stage Mod)`,
        explanation: `${vulnerableSlots.length} of ${team.length} squad members lack sufficient ${bossCorruptions.join(
          ' / '
        )} Tolerance for this stage (${toleranceMod}%). Level Tolerance skills or swap in Invokers with matching innate Tolerances.`,
        suggestedInvokers: tolHelpers,
      });
    }
  }

  return alerts;
}
