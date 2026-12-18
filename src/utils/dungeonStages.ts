import type { DungeonStage, Encounter, ExtendedElement } from '../types/game';

/**
 * Official Invokers: Titan Legacy Stages 1–20 ACC/RES/Tolerance progression table
 * (shared across Relic Bosses, Sorgott, Crest Bosses, Pentiax, and all 7 Omnissi Garudas).
 */
const STANDARD_20_ROWS: readonly [number, number, number, number][] = [
  // [stage, yourAccGoal, yourResGoal, toleranceMod]
  [1, 50, 120, 75],
  [2, 50, 120, 70],
  [3, 50, 125, 60],
  [4, 55, 130, 50],
  [5, 60, 135, 45],
  [6, 65, 140, 40],
  [7, 75, 145, 35],
  [8, 110, 145, 30],
  [9, 115, 150, 25],
  [10, 174, 160, 0],
  [11, 275, 170, -10],
  [12, 310, 180, -20],
  [13, 345, 190, -30],
  [14, 380, 200, -40],
  [15, 440, 210, -50],
  [16, 475, 225, -60],
  [17, 515, 235, -70],
  [18, 555, 260, -80],
  [19, 595, 270, -100],
  [20, 635, 295, -100],
];

const SEDULA_5_STAGES: readonly DungeonStage[] = [
  { id: 'easy', label: 'Easy', shortLabel: 'Easy', accuracyTarget: 310, resistanceTarget: 180 },
  { id: 'normal', label: 'Normal', shortLabel: 'Normal', accuracyTarget: 310, resistanceTarget: 180 },
  { id: 'hard', label: 'Hard', shortLabel: 'Hard', accuracyTarget: 380, resistanceTarget: 370 },
  { id: 'insane', label: 'Insane', shortLabel: 'Insane', accuracyTarget: 555, resistanceTarget: 470 },
  { id: 'nightmare', label: 'Nightmare', shortLabel: 'Nightmare', accuracyTarget: 635, resistanceTarget: 570 },
];

const SPIRE_5_STAGES: readonly DungeonStage[] = [
  { id: 'floors_1_20', label: 'Floors 1–20', shortLabel: '1–20', accuracyTarget: 60, resistanceTarget: 120 },
  { id: 'floors_21_40', label: 'Floors 21–40', shortLabel: '21–40', accuracyTarget: 110, resistanceTarget: 150 },
  { id: 'floors_41_60', label: 'Floors 41–60', shortLabel: '41–60', accuracyTarget: 220, resistanceTarget: 185 },
  { id: 'floors_61_80', label: 'Floors 61–80', shortLabel: '61–80', accuracyTarget: 380, resistanceTarget: 230 },
  { id: 'floors_81_100', label: 'Floors 81–100', shortLabel: '81–100', accuracyTarget: 520, resistanceTarget: 280 },
];

export function getEncounterStages(encounter: Encounter): DungeonStage[] {
  if (!encounter.stagePreset) return [];

  if (encounter.stagePreset === 'sedula_5') {
    return [...SEDULA_5_STAGES];
  }

  if (encounter.stagePreset === 'spire_5') {
    return SPIRE_5_STAGES.map((s) => ({
      ...s,
      element: encounter.element,
    }));
  }

  return STANDARD_20_ROWS.map(([stageNum, acc, res, tol], idx) => ({
    id: `stage_${stageNum}`,
    label: `Stage ${stageNum}`,
    shortLabel: String(stageNum),
    element: encounter.stageElements?.[idx] ?? encounter.element,
    accuracyTarget: acc,
    resistanceTarget: res,
    toleranceMod: tol,
  }));
}

export function getDefaultStageId(encounter: Encounter): string | undefined {
  if (encounter.defaultStageId) return encounter.defaultStageId;
  const stages = getEncounterStages(encounter);
  if (stages.length === 0) return undefined;
  if (encounter.stagePreset === 'standard_20') return 'stage_10';
  if (encounter.stagePreset === 'sedula_5') return 'hard';
  if (encounter.stagePreset === 'spire_5') return 'floors_21_40';
  return stages[0].id;
}

export interface ResolvedEncounterContext {
  effectiveEncounter: Encounter;
  stage: DungeonStage | null;
  activeElement: ExtendedElement;
}

export function resolveEncounterContext(
  encounter: Encounter,
  stageId?: string,
  rotatableElementOverride?: ExtendedElement
): ResolvedEncounterContext {
  const stages = getEncounterStages(encounter);
  const resolvedStageId = stageId ?? getDefaultStageId(encounter);
  const stage =
    stages.find((s) => s.id === resolvedStageId) ?? stages[0] ?? null;

  const activeElement: ExtendedElement = encounter.rotatableElement
    ? rotatableElementOverride ?? encounter.element
    : stage?.element ?? encounter.element;

  const effectiveEncounter: Encounter = stage
    ? {
        ...encounter,
        element: activeElement,
        accuracyTarget: stage.accuracyTarget,
        resistanceTarget: stage.resistanceTarget,
      }
    : {
        ...encounter,
        element: activeElement,
      };

  return {
    effectiveEncounter,
    stage,
    activeElement,
  };
}
