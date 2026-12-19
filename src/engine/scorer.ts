import type {
  BackupSwap,
  BuiltTier,
  CombatTag,
  Encounter,
  EngineRequest,
  EngineResult,
  Invoker,
  OwnedInvokerState,
  RecommendedSlot,
  ScoreBreakdown,
  TierGrade,
} from '../types/game';
import { buildGearChecklist } from './gearAdvisor';
import { evaluateHardRules, type HardRuleEvaluation } from './hardRules';
import { detectMissingPieces } from './missingPieces';
import { matchTeamTitans } from './titanMatcher';
import { evaluateToleranceFit, type ToleranceEvaluation } from './tolerances';
import { resolveEncounterContext } from '../utils/dungeonStages';

const GRADE_BASE_SCORE: Record<TierGrade, number> = {
  'S+': 44,
  S: 38,
  A: 31,
  B: 24,
  C: 17,
  D: 11,
  E: 6,
};

const BUILT_MULTIPLIER: Record<BuiltTier, number> = {
  unbuilt: 0.5,
  mid: 0.85,
  maxed: 1.2,
};

export function computeInvestmentScore(
  invoker: Invoker,
  state: OwnedInvokerState,
  encounter: Encounter
): number {
  const effectiveGrade = invoker.modeGrades?.[encounter.mode] ?? invoker.tierGrade;
  const base = GRADE_BASE_SCORE[effectiveGrade];
  const scaled = base * BUILT_MULTIPLIER[state.builtTier];
  const awakeningBonus =
    state.awakening * 3.2 +
    (state.awakening >= 4 ? 3 : 0) +
    (state.awakening >= 6 ? 4 : 0);

  // Continuous Invoker Level curve (Lv 1 -> -12, Lv 40 -> 0, Lv 60 -> +14)
  const effectiveLevel =
    state.level ??
    state.liveLevel ??
    (state.builtTier === 'maxed' ? 60 : state.builtTier === 'mid' ? 45 : 20);
  const clampedLevel = Math.min(60, Math.max(1, effectiveLevel));
  const levelBonus =
    clampedLevel >= 40
      ? ((clampedLevel - 40) / 20) * 14
      : -((40 - clampedLevel) / 39) * 12;

  // Combat Skill investment bonus (Active 1-3, Ultimate, Combo: 0/30 -> -4, 30/30 -> +18)
  let skillBonus = 0;
  if (state.combatSkillLevel != null) {
    const maxSkills = Math.max(1, state.combatSkillMax ?? 30);
    const ratio = Math.min(1, Math.max(0, state.combatSkillLevel / maxSkills));
    skillBonus = ratio * 22 - 4;
  }

  // When imported from a live LAMB box, smoothly reward genuinely built/geared power
  const livePowerBonus = state.livePower
    ? Math.min(20, Math.round((state.livePower / 1000) * 1.35))
    : 0;
  return scaled + awakeningBonus + levelBonus + skillBonus + livePowerBonus;
}

interface PreparedCandidate {
  invoker: Invoker;
  state: OwnedInvokerState;
  pinned: boolean;
  hardEval: HardRuleEvaluation;
  tolEval: ToleranceEvaluation;
  investmentScore: number;
  prioritySoloScore: number;
  soloTotal: number;
  tagSet: Set<CombatTag>;
  subRoleSet: Set<string>;
}

function evaluatePrioritySolo(invoker: Invoker, encounter: Encounter): number {
  let score = 0;
  for (const p of encounter.priorities) {
    if (p.kind === 'class' && invoker.class === p.value) {
      score += p.weight * 0.7;
    } else if (p.kind === 'subRole' && invoker.subRoles.includes(p.value as never)) {
      score += p.weight * 0.7;
    } else if (p.kind === 'tag' && invoker.tags.includes(p.value as CombatTag)) {
      score += p.weight * 0.7;
    }
  }
  return score;
}

interface TeamScoreResult {
  hardRules: number;
  roleBalance: number;
  debuffSynergy: number;
  tierInvestment: number;
  total: number;
  coveredTags: CombatTag[];
}

function scoreTeamCombination(
  members: PreparedCandidate[],
  encounter: Encounter
): TeamScoreResult {
  let hardRules = 0;
  let tierInvestment = 0;

  let tankCount = 0;
  let meleeCount = 0;
  let rangedCount = 0;
  let supportCount = 0;
  let healerCount = 0;
  let shielderCount = 0;
  let cleanserCount = 0;
  let bufferCount = 0;

  const damageTypes = new Set<string>();
  const tagCounts = new Map<CombatTag, number>();
  const subRoleCounts = new Map<string, number>();

  for (let i = 0; i < members.length; i++) {
    const m = members[i];
    hardRules += m.hardEval.scoreDelta + m.tolEval.scoreDelta;
    tierInvestment += m.investmentScore;

    const inv = m.invoker;
    if (inv.class === 'Tank') tankCount++;
    else if (inv.class === 'Melee Attacker') meleeCount++;
    else if (inv.class === 'Ranged Attacker') rangedCount++;
    else if (inv.class === 'Support') supportCount++;

    if (m.subRoleSet.has('Healer')) healerCount++;
    if (m.subRoleSet.has('Shielder')) shielderCount++;
    if (m.subRoleSet.has('Cleanser')) cleanserCount++;
    if (m.subRoleSet.has('Buffer')) bufferCount++;

    if (inv.class === 'Melee Attacker' || inv.class === 'Ranged Attacker') {
      damageTypes.add(inv.damageType);
    }

    for (const tag of inv.tags) {
      tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1);
    }
    for (const sr of inv.subRoles) {
      subRoleCounts.set(sr, (subRoleCounts.get(sr) ?? 0) + 1);
    }
  }

  // Layer B: Role Balance Coverage
  let roleBalance = 0;
  const isNonMeleePenalized = encounter.traps.some((t) => t.type === 'non_melee_slowed');
  const dpsCount = meleeCount + rangedCount;

  if (encounter.teamSize === 4) {
    if (encounter.mode === 'Arena') {
      // Arena allows aggressive speed/control comps while rewarding balanced sustain
      if (tankCount >= 1) roleBalance += 14;
      if (dpsCount >= 2) roleBalance += 28;
      else if (dpsCount === 1) roleBalance += 14;
      if (supportCount >= 1) roleBalance += 22;
      if (healerCount >= 1 || shielderCount >= 1) roleBalance += 12;
      if (dpsCount === 4) roleBalance -= 22;
    } else {
      // Classic 4-slot balanced core: 1 Tank + 1 Melee + 1 Ranged + 1 Healer/Support
      if (tankCount >= 1) roleBalance += 26;
      if (meleeCount >= 1) roleBalance += 20;
      if (rangedCount >= 1) roleBalance += 20;
      if (supportCount >= 1 || healerCount >= 1) roleBalance += 26;

      if (healerCount >= 1) roleBalance += 18;
      if (shielderCount >= 1) roleBalance += 12;

      // Penalties for glass-cannon or zero-DPS traps
      if (tankCount === 0 && shielderCount === 0) roleBalance -= 26;
      if (healerCount === 0 && shielderCount === 0) roleBalance -= 38;
      if (dpsCount === 4) roleBalance -= 40;
      if (dpsCount === 0) roleBalance -= 45;
      if (tankCount >= 3) roleBalance -= 20;
      if (supportCount >= 3) roleBalance -= 16;
    }
  } else {
    // 5-slot Boss Fights
    if (tankCount >= 1) roleBalance += 24;
    if (healerCount >= 1) roleBalance += 26;
    if (shielderCount >= 1) roleBalance += 16;

    if (isNonMeleePenalized) {
      // Yskara favors Melee stack instead of forcing a Ranged slot
      if (meleeCount >= 1) roleBalance += 24;
      if (meleeCount >= 2) roleBalance += 24;
      if (meleeCount >= 3) roleBalance += 10;
    } else {
      if (meleeCount >= 1) roleBalance += 18;
      if (rangedCount >= 1) roleBalance += 18;
      if (dpsCount >= 2) roleBalance += 14;
    }

    // Smart 5th-slot versatility: cleanser/buffer, dual sustain, or diverse damage types
    if (healerCount >= 2 || (healerCount >= 1 && shielderCount >= 1)) roleBalance += 12;
    if (cleanserCount >= 1 || bufferCount >= 1) roleBalance += 12;
    if (damageTypes.size >= 2) roleBalance += 10;

    // Anti-trap guardrails
    if (tankCount === 0 && shielderCount === 0) roleBalance -= 26;
    if (healerCount === 0 && shielderCount === 0) roleBalance -= 44;
    if (dpsCount <= 1) roleBalance -= 24;
    if (dpsCount >= 4) roleBalance -= 32;
    if (tankCount >= 3) roleBalance -= 22;
  }

  // Layer C: Debuff & Utility Synergy
  let debuffSynergy = 0;

  const hasDefDown = (tagCounts.get('DEF Down') ?? 0) > 0;
  const hasWeaken = (tagCounts.get('Weaken') ?? 0) > 0;
  const hasResDown = (tagCounts.get('RES Down') ?? 0) > 0;

  if (hasDefDown) debuffSynergy += 24;
  if (hasWeaken) debuffSynergy += 22;
  if (hasResDown) debuffSynergy += 14;
  // Multiplicative debuff combo bonus
  if (hasDefDown && hasWeaken) debuffSynergy += 12;
  if (hasDefDown && hasWeaken && hasResDown) debuffSynergy += 8;

  // Core team buffs & utility
  if ((tagCounts.get('ATK Up') ?? 0) > 0) debuffSynergy += 10;
  if ((tagCounts.get('Speed Up') ?? 0) > 0) debuffSynergy += 12;
  if ((tagCounts.get('Crit Rate Up') ?? 0) > 0) debuffSynergy += 8;
  if ((tagCounts.get('Cleanse') ?? 0) > 0) debuffSynergy += 12;
  if ((tagCounts.get('Immunity') ?? 0) > 0) debuffSynergy += 10;
  if ((tagCounts.get('DEF Up') ?? 0) > 0) debuffSynergy += 6;

  // Encounter-specific priority mechanics
  for (const p of encounter.priorities) {
    let count = 0;
    if (p.kind === 'class') {
      if (p.value === 'Melee Attacker') count = meleeCount;
      else if (p.value === 'Ranged Attacker') count = rangedCount;
      else if (p.value === 'Tank') count = tankCount;
      else if (p.value === 'Support') count = supportCount;
    } else if (p.kind === 'subRole') {
      count = subRoleCounts.get(p.value) ?? 0;
    } else {
      count = tagCounts.get(p.value as CombatTag) ?? 0;
    }

    if (count >= 1) {
      debuffSynergy += p.weight;
      if (count >= 2) {
        // Class stacks (like Melee on Yskara) get stronger 2nd-unit value than duplicate debuffs
        const extraFactor = p.kind === 'class' ? 0.55 : 0.22;
        debuffSynergy += Math.round(p.weight * extraFactor);
      }
    }
  }

  // Slight diminishing return for 3+ redundant copies of the same non-stacking debuff
  for (const tag of ['DEF Down', 'Weaken', 'RES Down', 'Heal Reduction'] as CombatTag[]) {
    const c = tagCounts.get(tag) ?? 0;
    if (c >= 3) debuffSynergy -= (c - 2) * 5;
  }

  // Average/normalized tier contribution so synergy & balance remain decisive
  const normalizedTier = Math.round(tierInvestment * 0.65);

  const total = Math.round(hardRules + roleBalance + debuffSynergy + normalizedTier);

  return {
    hardRules: Math.round(hardRules),
    roleBalance: Math.round(roleBalance),
    debuffSynergy: Math.round(debuffSynergy),
    tierInvestment: normalizedTier,
    total,
    coveredTags: Array.from(tagCounts.keys()),
  };
}

function selectCandidatePool(
  eligible: PreparedCandidate[],
  teamSize: number,
  toleranceMod?: number
): PreparedCandidate[] {
  const MAX_POOL = teamSize === 5 ? 22 : 26;
  if (eligible.length <= MAX_POOL) return eligible;

  const pickedIds = new Set<string>();
  const pool: PreparedCandidate[] = [];

  const addCandidate = (c: PreparedCandidate) => {
    if (!pickedIds.has(c.invoker.id) && pool.length < MAX_POOL) {
      pickedIds.add(c.invoker.id);
      pool.push(c);
    }
  };

  // 1. Always include pinned Invokers
  for (const c of eligible) {
    if (c.pinned) addCandidate(c);
  }

  // 1b. On high-tolerance stages (Stage 11+, toleranceMod < 0), reserve class-stratified slots
  // for Tolerance-matched Invokers so they are never crowded out of large LAMB boxes
  const bySolo = [...eligible].sort((a, b) => b.soloTotal - a.soloTotal);
  if (toleranceMod != null && toleranceMod < 0) {
    const tolMatched = eligible
      .filter((c) => (c.tolEval.summary?.matchedCount ?? 0) > 0)
      .sort((a, b) => {
        const mDiff =
          (b.tolEval.summary?.matchedCount ?? 0) -
          (a.tolEval.summary?.matchedCount ?? 0);
        if (mDiff !== 0) return mDiff;
        return b.soloTotal - a.soloTotal;
      });

    const tolQuotas: Record<string, number> = {
      Tank: 2,
      'Melee Attacker': 3,
      'Ranged Attacker': 3,
      Support: 3,
    };
    for (const [cls, limit] of Object.entries(tolQuotas)) {
      let added = 0;
      for (const c of tolMatched) {
        if (c.invoker.class === cls) {
          addCandidate(c);
          added++;
          if (added >= limit) break;
        }
      }
    }
  }

  // 2. Role-stratified top picks to guarantee balanced coverage
  const quotas: Record<string, number> = {
    Tank: 4,
    'Melee Attacker': 6,
    'Ranged Attacker': 5,
    Support: 6,
  };

  for (const [cls, limit] of Object.entries(quotas)) {
    let added = 0;
    for (const c of bySolo) {
      if (c.invoker.class === cls) {
        addCandidate(c);
        added++;
        if (added >= limit) break;
      }
    }
  }

  // 3. Fill remaining slots with highest overall solo scorers
  for (const c of bySolo) {
    addCandidate(c);
    if (pool.length >= MAX_POOL) break;
  }

  return pool;
}

function buildSlotReasons(
  candidate: PreparedCandidate,
  encounter: Encounter
): string[] {
  const reasons: string[] = [
    ...candidate.hardEval.reasons,
    ...candidate.tolEval.reasons,
  ];
  const inv = candidate.invoker;

  // Encounter priority matches
  for (const p of encounter.priorities) {
    const matches =
      (p.kind === 'class' && inv.class === p.value) ||
      (p.kind === 'subRole' && inv.subRoles.includes(p.value as never)) ||
      (p.kind === 'tag' && inv.tags.includes(p.value as CombatTag));
    if (matches) {
      reasons.push(p.reason);
    }
  }

  // Core debuff / utility highlights
  const keyTags = inv.tags.filter((t) =>
    ['DEF Down', 'Weaken', 'RES Down', 'Heal Reduction', 'Cleanse', 'Immunity', 'Shield', 'AoE'].includes(t)
  );
  if (keyTags.length > 0 && reasons.length < 2) {
    reasons.push(`Brings ${keyTags.slice(0, 3).join(' + ')}`);
  }

  // Level, Skill & Investment highlight
  const effectiveLevel = candidate.state.level ?? candidate.state.liveLevel;
  const skillLvl = candidate.state.combatSkillLevel;
  const skillMax = candidate.state.combatSkillMax ?? 30;
  if (
    (effectiveLevel != null && effectiveLevel >= 55) ||
    (skillLvl != null && skillLvl >= Math.round(skillMax * 0.7))
  ) {
    const parts: string[] = [];
    if (effectiveLevel != null) parts.push(`Lv ${effectiveLevel}`);
    if (skillLvl != null) parts.push(`Skills ${skillLvl}/${skillMax}`);
    if (candidate.state.awakening > 0) parts.push(`${candidate.state.awakening}★`);
    reasons.push(`High investment (${parts.join(' • ')})`);
  } else if (candidate.state.builtTier === 'maxed') {
    reasons.push(
      `Maxed investment (${candidate.state.awakening}★) boosts real combat output`
    );
  }

  // Deduplicate & cap to 3 concise reasons
  return Array.from(new Set(reasons)).slice(0, 3);
}

function getSlotRoleLabel(invoker: Invoker): string {
  if (invoker.class === 'Tank') {
    if (invoker.subRoles.includes('Shielder')) return 'Shield Tank';
    return 'Frontline Tank';
  }
  if (invoker.class === 'Support') {
    if (invoker.subRoles.includes('Healer') && invoker.subRoles.includes('Cleanser')) {
      return 'Healer / Cleanser';
    }
    if (invoker.subRoles.includes('Healer')) return 'Healer / Support';
    if (invoker.subRoles.includes('Debuffer')) return 'Debuff Support';
    return 'Buffer / Support';
  }
  if (invoker.class === 'Melee Attacker') {
    return invoker.subRoles.includes('Bruiser') ? 'Melee Bruiser' : 'Melee DPS';
  }
  return invoker.subRoles.includes('Debuffer') ? 'Ranged Debuffer' : 'Ranged DPS';
}

export function solveTeam(request: EngineRequest): EngineResult {
  const t0 = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const baseEncounter =
    request.encounters.find((e) => e.id === request.encounterId) ??
    request.encounters[0];

  const { effectiveEncounter: encounter, stage, activeElement } =
    resolveEncounterContext(baseEncounter, request.stageId, request.activeElement);

  const pinnedSet = new Set(request.pinnedInvokerIds);
  const bannedSet = new Set(request.bannedInvokerIds);

  // Filter owned & eligible Invokers
  const allEligible: PreparedCandidate[] = [];
  for (const inv of request.invokers) {
    const state = request.roster.invokers[inv.id];
    if (!state?.owned) continue;
    if (bannedSet.has(inv.id) && !pinnedSet.has(inv.id)) continue;

    const hardEval = evaluateHardRules(inv, encounter, activeElement);
    if (hardEval.disqualified) continue;

    const tolEval = evaluateToleranceFit(inv, state, encounter, stage?.toleranceMod);
    const investmentScore = computeInvestmentScore(inv, state, encounter);
    const prioritySoloScore = evaluatePrioritySolo(inv, encounter);
    const soloTotal =
      investmentScore + hardEval.scoreDelta + tolEval.scoreDelta + prioritySoloScore;

    allEligible.push({
      invoker: inv,
      state,
      pinned: pinnedSet.has(inv.id),
      hardEval,
      tolEval,
      investmentScore,
      prioritySoloScore,
      soloTotal,
      tagSet: new Set(inv.tags),
      subRoleSet: new Set(inv.subRoles),
    });
  }

  const teamSize = encounter.teamSize;
  const elapsedNow = () =>
    Math.max(1, Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - t0));

  if (allEligible.length === 0) {
    return {
      encounterId: encounter.id,
      stageId: stage?.id,
      stageLabel: stage?.label,
      activeElement,
      accuracyTarget: encounter.accuracyTarget,
      resistanceTarget: encounter.resistanceTarget,
      toleranceMod: stage?.toleranceMod,
      team: [],
      breakdown: {
        hardRules: 0,
        roleBalance: 0,
        debuffSynergy: 0,
        tierInvestment: 0,
        titanSynergy: 0,
        total: 0,
      },
      titanRecommendation: null,
      titanPairings: [],
      backupSwaps: [],
      missingPieces: detectMissingPieces(
        [],
        encounter,
        request.invokers,
        request.roster,
        stage?.toleranceMod
      ),
      coveredTags: [],
      combinationsEvaluated: 0,
      candidatePoolSize: 0,
      elapsedMs: elapsedNow(),
      insufficientRosterMessage: encounter.requiredElement
        ? `No owned ${encounter.requiredElement} Invokers available for ${encounter.name}. Paste your Look At My Box link above or toggle ${encounter.requiredElement} Invokers in My Roster Box.`
        : 'Your roster box is empty. Paste your Look At My Box link above (Hub → My Box) or toggle owned Invokers in My Roster Box to generate a team.',
    };
  }

  // If fewer eligible units than teamSize, return all eligible units as partial team
  if (allEligible.length <= teamSize) {
    const scored = scoreTeamCombination(allEligible, encounter);
    const slots: RecommendedSlot[] = allEligible.map((c) => ({
      invoker: c.invoker,
      state: c.state,
      roleLabel: getSlotRoleLabel(c.invoker),
      individualScore: Math.round(c.soloTotal),
      reasons: buildSlotReasons(c, encounter),
      warnings: [...c.hardEval.warnings, ...c.tolEval.warnings],
      pinned: c.pinned,
      gearChecklist: buildGearChecklist(c.invoker, c.state, encounter, request.gearRules),
      toleranceSummary: c.tolEval.summary,
    }));

    const { primary: titanRec, pairings: titanPairings } = matchTeamTitans(
      slots,
      scored.coveredTags,
      encounter,
      activeElement,
      request.titans,
      request.roster,
      request.bannedTitanIds ?? []
    );
    const titanScore = titanRec ? titanRec.score : 0;

    return {
      encounterId: encounter.id,
      stageId: stage?.id,
      stageLabel: stage?.label,
      activeElement,
      accuracyTarget: encounter.accuracyTarget,
      resistanceTarget: encounter.resistanceTarget,
      toleranceMod: stage?.toleranceMod,
      team: slots,
      breakdown: {
        hardRules: scored.hardRules,
        roleBalance: scored.roleBalance,
        debuffSynergy: scored.debuffSynergy,
        tierInvestment: scored.tierInvestment,
        titanSynergy: titanScore,
        total: scored.total + titanScore,
      },
      titanRecommendation: titanRec,
      titanPairings,
      backupSwaps: [],
      missingPieces: detectMissingPieces(
        slots,
        encounter,
        request.invokers,
        request.roster,
        stage?.toleranceMod
      ),
      coveredTags: scored.coveredTags,
      combinationsEvaluated: 1,
      candidatePoolSize: allEligible.length,
      elapsedMs: elapsedNow(),
      insufficientRosterMessage:
        allEligible.length < teamSize
          ? `Only ${allEligible.length} eligible Invoker(s) owned for this ${teamSize}-slot fight.`
          : undefined,
    };
  }

  // Stage 1: Build candidate pool
  const pool = selectCandidatePool(allEligible, teamSize, stage?.toleranceMod);
  const pinnedMembers = pool.filter((c) => c.pinned).slice(0, teamSize);
  const freePool = pool.filter((c) => !c.pinned);
  const slotsToFill = teamSize - pinnedMembers.length;

  // Stage 2: Exact combinatorial search over candidate pool
  let bestMembers: PreparedCandidate[] = [];
  let bestScore: TeamScoreResult | null = null;
  let combinationsEvaluated = 0;

  if (slotsToFill === 0) {
    bestMembers = pinnedMembers;
    bestScore = scoreTeamCombination(bestMembers, encounter);
    combinationsEvaluated = 1;
  } else {
    const current: PreparedCandidate[] = [...pinnedMembers];

    const search = (startIdx: number, remaining: number) => {
      if (remaining === 0) {
        combinationsEvaluated++;
        const res = scoreTeamCombination(current, encounter);
        if (!bestScore || res.total > bestScore.total) {
          bestScore = res;
          bestMembers = [...current];
        }
        return;
      }

      const maxStart = freePool.length - remaining;
      for (let i = startIdx; i <= maxStart; i++) {
        current.push(freePool[i]);
        search(i + 1, remaining - 1);
        current.pop();
      }
    };

    search(0, slotsToFill);
  }

  // Order slots cleanly for display: Tank -> Melee -> Ranged -> Support
  const CLASS_ORDER: Record<string, number> = {
    Tank: 0,
    'Melee Attacker': 1,
    'Ranged Attacker': 2,
    Support: 3,
  };
  bestMembers.sort((a, b) => {
    const clsDiff = CLASS_ORDER[a.invoker.class] - CLASS_ORDER[b.invoker.class];
    if (clsDiff !== 0) return clsDiff;
    return b.soloTotal - a.soloTotal;
  });

  const finalScore = bestScore!;
  const recommendedSlots: RecommendedSlot[] = bestMembers.map((c) => ({
    invoker: c.invoker,
    state: c.state,
    roleLabel: getSlotRoleLabel(c.invoker),
    individualScore: Math.round(c.soloTotal),
    reasons: buildSlotReasons(c, encounter),
    warnings: [...c.hardEval.warnings, ...c.tolEval.warnings],
    pinned: c.pinned,
    gearChecklist: buildGearChecklist(c.invoker, c.state, encounter, request.gearRules),
    toleranceSummary: c.tolEval.summary,
  }));

  // Stage 3: Team-wide Faction-Legal Titan Pairing
  const { primary: titanRec, pairings: titanPairings } = matchTeamTitans(
    recommendedSlots,
    finalScore.coveredTags,
    encounter,
    activeElement,
    request.titans,
    request.roster,
    request.bannedTitanIds ?? []
  );
  const titanSynergy = titanRec ? titanRec.score : 0;

  const breakdown: ScoreBreakdown = {
    hardRules: finalScore.hardRules,
    roleBalance: finalScore.roleBalance,
    debuffSynergy: finalScore.debuffSynergy,
    tierInvestment: finalScore.tierInvestment,
    titanSynergy,
    total: finalScore.total + titanSynergy,
  };

  // Backup Bench: find top 2 single-slot swaps from remaining owned eligible roster
  const selectedIds = new Set(bestMembers.map((m) => m.invoker.id));
  const benchCandidates = allEligible
    .filter((c) => !selectedIds.has(c.invoker.id))
    .sort((a, b) => b.soloTotal - a.soloTotal)
    .slice(0, 14);

  const swapOptions: BackupSwap[] = [];
  for (const bench of benchCandidates) {
    let bestSwapForBench: BackupSwap | null = null;
    for (let idx = 0; idx < bestMembers.length; idx++) {
      const target = bestMembers[idx];
      if (target.pinned) continue;

      const trialTeam = [...bestMembers];
      trialTeam[idx] = bench;
      const trialScore = scoreTeamCombination(trialTeam, encounter);
      const delta = trialScore.total - finalScore.total;

      const swapReason =
        bench.invoker.element !== target.invoker.element
          ? `Alt ${bench.invoker.element} ${getSlotRoleLabel(bench.invoker)} swap if ${target.invoker.name} isn't ready`
          : `Strong ${getSlotRoleLabel(bench.invoker)} substitute (${bench.invoker.tags.slice(0, 2).join(', ')})`;

      const option: BackupSwap = {
        replacesInvokerId: target.invoker.id,
        replacesInvokerName: target.invoker.name,
        candidate: bench.invoker,
        candidateState: bench.state,
        scoreDelta: delta,
        newTotalScore: trialScore.total + titanSynergy,
        reason: swapReason,
      };

      if (!bestSwapForBench || option.scoreDelta > bestSwapForBench.scoreDelta) {
        bestSwapForBench = option;
      }
    }
    if (bestSwapForBench) {
      swapOptions.push(bestSwapForBench);
    }
  }

  swapOptions.sort((a, b) => b.scoreDelta - a.scoreDelta);
  const backupSwaps = swapOptions.slice(0, 2);

  // Missing Piece Alerts
  const missingPieces = detectMissingPieces(
    recommendedSlots,
    encounter,
    request.invokers,
    request.roster,
    stage?.toleranceMod
  );

  return {
    encounterId: encounter.id,
    stageId: stage?.id,
    stageLabel: stage?.label,
    activeElement,
    accuracyTarget: encounter.accuracyTarget,
    resistanceTarget: encounter.resistanceTarget,
    toleranceMod: stage?.toleranceMod,
    team: recommendedSlots,
    breakdown,
    titanRecommendation: titanRec,
    titanPairings,
    backupSwaps,
    missingPieces,
    coveredTags: finalScore.coveredTags,
    combinationsEvaluated,
    candidatePoolSize: pool.length,
    elapsedMs: elapsedNow(),
  };
}
