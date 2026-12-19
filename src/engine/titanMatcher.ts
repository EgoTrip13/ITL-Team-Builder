import type {
  CombatTag,
  Encounter,
  ExtendedElement,
  Invoker,
  OwnedTitanState,
  RecommendedSlot,
  TierGrade,
  Titan,
  TitanRecommendation,
  UserRoster,
} from '../types/game';
import { evaluateElementMatchup } from './hardRules';

const TITAN_GRADE_SCORE: Record<TierGrade, number> = {
  'S+': 34,
  S: 29,
  A: 24,
  B: 18,
  C: 12,
  D: 7,
  E: 4,
};

export function canBondTitanToInvoker(titan: Titan, invoker: Invoker): boolean {
  return Boolean(titan.universal || titan.faction === 'Dragons' || titan.faction === invoker.faction);
}

function scoreTitanInvokerPair(
  titan: Titan,
  state: OwnedTitanState,
  slot: RecommendedSlot,
  coveredSet: Set<CombatTag>,
  encounter: Encounter,
  activeElement: ExtendedElement
): { score: number; reasons: string[] } {
  const inv = slot.invoker;
  const reasons: string[] = [];

  let score = TITAN_GRADE_SCORE[titan.tierGrade] + state.awakening * 2.5;

  // 0. Titan Level, Skills, Empowerment & Live Power investment weighting
  const titanLevel = state.level ?? state.liveLevel;
  if (titanLevel != null) {
    const clampedLevel = Math.min(60, Math.max(1, titanLevel));
    const levelDelta =
      clampedLevel >= 30
        ? ((clampedLevel - 30) / 30) * 18 // 0 at Lv30 -> +18 at Lv60
        : -((30 - clampedLevel) / 29) * 16; // 0 at Lv30 -> -16 at Lv1
    score += levelDelta;
  }

  if (state.skillLevel != null) {
    const maxSkills = Math.max(1, state.skillMax ?? 20);
    const ratio = Math.min(1, Math.max(0, state.skillLevel / maxSkills));
    score += ratio * 16 - 2; // -2 at 0/20 -> +14 at 20/20
  }

  if (state.empowerment && state.empowerment > 0) {
    score += Math.min(6, state.empowerment) * 3.5;
  }

  if (state.livePower && state.livePower > 0) {
    score += Math.min(12, Math.round((state.livePower / 1000) * 1.1));
  }

  // Concise investment tag when level, skills, or empowerment are tracked
  const investParts: string[] = [];
  if (titanLevel != null) investParts.push(`Lv ${titanLevel}`);
  if (state.skillLevel != null) {
    investParts.push(`Skills ${state.skillLevel}/${state.skillMax ?? 20}`);
  }
  if (state.empowerment && state.empowerment > 0) {
    investParts.push(`Emp +${state.empowerment}`);
  }
  if (investParts.length > 0) {
    reasons.push(investParts.join(' • '));
  }

  // 1. Faction lock vs Universal Guardian Dragon
  if (titan.faction === inv.faction) {
    score += 14;
    reasons.push(`${titan.faction} faction bond`);
  } else if (titan.universal || titan.faction === 'Dragons') {
    score += 4;
    reasons.push(`Universal Dragon — bonds with any faction`);
  }

  const isAttacker =
    inv.class === 'Melee Attacker' || inv.class === 'Ranged Attacker';
  const isDebuffer =
    inv.gearProfile.needsAccuracy ||
    inv.subRoles.includes('Debuffer') ||
    inv.tags.includes('DEF Down') ||
    inv.tags.includes('Weaken') ||
    inv.tags.includes('Heal Reduction') ||
    inv.tags.includes('RES Down');
  const isTank = inv.class === 'Tank';
  const isSustain =
    inv.subRoles.includes('Healer') || inv.subRoles.includes('Shielder');

  // 2. Bound Passive & Stat Scaling Match (core reason a Titan fits an Invoker!)
  switch (titan.boundPassive) {
    case 'ATK Bonus': {
      if (isAttacker && inv.primaryScaling === 'ATK%') {
        score += 32;
        reasons.push(`ATK Bonus + Crit stats supercharge ATK% carry`);
      } else if (isAttacker) {
        score += 20;
        reasons.push(`ATK/Crit stats boost attacker output`);
      } else if (inv.primaryScaling === 'ATK%') {
        score += 14;
        reasons.push(`Matches ${inv.name}'s ATK% scaling`);
      } else {
        score -= 10;
      }
      break;
    }
    case 'Combo SPD Bonus': {
      if (isAttacker) {
        score += 30;
        reasons.push(`Combo SPD + Crit accelerates carry DPS`);
      } else if (isDebuffer) {
        score += 24;
        reasons.push(`Combo SPD speeds up debuff cycling`);
      } else {
        score += 6;
      }
      break;
    }
    case 'Skill SPD Bonus': {
      if (isSustain || isDebuffer || inv.class === 'Support') {
        score += 30;
        reasons.push(`Skill SPD speeds up heals, cleanses & debuffs`);
      } else if (isAttacker) {
        score += 22;
        reasons.push(`Skill SPD increases active skill cadence`);
      } else {
        score += 12;
      }
      break;
    }
    case 'RES Bonus': {
      if (isTank || isSustain || inv.subRoles.includes('Cleanser')) {
        score += 28;
        reasons.push(`RES Bonus protects Cleanser/Frontline from boss corruptions`);
      } else {
        score += 8;
      }
      break;
    }
    case 'ACC Bonus': {
      if (isDebuffer) {
        const highAccBonus =
          encounter.accuracyTarget >= 120 || slot.state.awakening < 6 ? 10 : 0;
        score += 28 + highAccBonus;
        reasons.push(
          `ACC Bonus helps hit ≥${encounter.accuracyTarget} ACC threshold`
        );
      } else if (isAttacker) {
        score += 14;
        reasons.push(`ATK/Crit stats support DPS output`);
      } else {
        score += 2;
      }
      break;
    }
    case 'HP Bonus': {
      if (inv.primaryScaling === 'HP%' && (isSustain || isTank)) {
        score += 34;
        reasons.push(`HP Bonus directly amplifies HP% Shield/Heal scaling`);
      } else if (inv.primaryScaling === 'HP%' || isSustain || isTank) {
        score += 20;
        reasons.push(`HP Bonus reinforces survivability & sustain`);
      } else {
        score -= 4;
      }
      break;
    }
    case 'DEF Bonus': {
      if (inv.primaryScaling === 'DEF%' && (isTank || isAttacker)) {
        score += 34;
        reasons.push(`DEF Bonus directly amplifies DEF% scaling`);
      } else if (isTank) {
        score += 24;
        reasons.push(`DEF Bonus reinforces frontline Tank`);
      } else if (isSustain) {
        score += 10;
      } else {
        score -= 6;
      }
      break;
    }
  }

  // 3. Archetype + Bearer Investment Weighting (prefers stronger/more-built carries)
  if (titan.archetype === 'Damage' && isAttacker) {
    score += 12 + Math.round(slot.individualScore * 0.16);
  } else if (titan.archetype === 'Tank' && (isTank || isSustain)) {
    score += 12 + Math.round(slot.individualScore * 0.1);
  } else {
    score += Math.round(slot.individualScore * 0.06);
  }

  // 4. Inherited Element Matchup (Titan adopts its bonded Invoker's Element!)
  const elem = evaluateElementMatchup(inv.element, activeElement);
  if (elem.delta > 0) {
    score += 6;
    reasons.push(`Inherits ${inv.element} advantage vs boss`);
  } else if (elem.delta < 0) {
    score -= 4;
  }

  // 5. Team Kit Synergy Overlap
  const matchedTags = titan.preferredTeamTags.filter((tag) => coveredSet.has(tag));
  if (matchedTags.length > 0) {
    score += Math.min(15, matchedTags.length * 4);
    reasons.push(`Synergizes with team ${matchedTags.slice(0, 2).join(' + ')}`);
  }

  return {
    score: Math.round(score),
    reasons: Array.from(new Set(reasons)).slice(0, 3),
  };
}

export function matchTeamTitans(
  team: RecommendedSlot[],
  coveredTags: CombatTag[],
  encounter: Encounter,
  activeElement: ExtendedElement,
  titans: Titan[],
  roster: UserRoster,
  bannedTitanIds: string[] = []
): { primary: TitanRecommendation | null; pairings: TitanRecommendation[] } {
  if (team.length === 0) return { primary: null, pairings: [] };

  const bannedSet = new Set(bannedTitanIds);
  const ownedTitans = titans.filter(
    (t) => roster.titans[t.id]?.owned && !bannedSet.has(t.id)
  );
  if (ownedTitans.length === 0) return { primary: null, pairings: [] };

  const coveredSet = new Set(coveredTags);

  // Precompute legal candidate pairings per Invoker slot
  type Edge = {
    titanIdx: number;
    titan: Titan;
    state: OwnedTitanState;
    score: number;
    reasons: string[];
  };

  const slotEdges: Edge[][] = team.map((slot) => {
    const edges: Edge[] = [];
    ownedTitans.forEach((titan, titanIdx) => {
      if (!canBondTitanToInvoker(titan, slot.invoker)) return;
      const state = roster.titans[titan.id] ?? { owned: true, awakening: 0 };
      const evaluated = scoreTitanInvokerPair(
        titan,
        state,
        slot,
        coveredSet,
        encounter,
        activeElement
      );
      edges.push({
        titanIdx,
        titan,
        state,
        score: evaluated.score,
        reasons: evaluated.reasons,
      });
    });
    // Keep top 6 options per slot to keep backtracking instantaneous
    edges.sort((a, b) => b.score - a.score);
    return edges.slice(0, 6);
  });

  // Exact optimal 1-to-1 assignment (at most 5 slots -> <= ~1000 states, <0.5ms)
  const usedTitans = new Array<boolean>(ownedTitans.length).fill(false);
  const currentAssign: (Edge | null)[] = new Array(team.length).fill(null);
  let bestAssign: (Edge | null)[] = new Array(team.length).fill(null);
  let bestTotal = -1;
  let bestCount = 0;

  const dfs = (slotIdx: number, totalScore: number, assignedCount: number) => {
    if (slotIdx === team.length) {
      if (
        totalScore > bestTotal ||
        (totalScore === bestTotal && assignedCount > bestCount)
      ) {
        bestTotal = totalScore;
        bestCount = assignedCount;
        bestAssign = [...currentAssign];
      }
      return;
    }

    const edges = slotEdges[slotIdx];
    let triedAny = false;
    for (const edge of edges) {
      if (usedTitans[edge.titanIdx]) continue;
      triedAny = true;
      usedTitans[edge.titanIdx] = true;
      currentAssign[slotIdx] = edge;
      dfs(slotIdx + 1, totalScore + edge.score, assignedCount + 1);
      currentAssign[slotIdx] = null;
      usedTitans[edge.titanIdx] = false;
    }

    // Also allow leaving this slot unbound (e.g., if freeing a Titan yields a better slot later)
    if (!triedAny || edges.length > 0) {
      currentAssign[slotIdx] = null;
      dfs(slotIdx + 1, totalScore, assignedCount);
    }
  };

  dfs(0, 0, 0);

  const pairings: TitanRecommendation[] = [];
  for (let i = 0; i < team.length; i++) {
    const edge = bestAssign[i];
    if (!edge) continue;
    const slot = team[i];
    pairings.push({
      titan: edge.titan,
      state: edge.state,
      score: edge.score,
      bondedToInvokerId: slot.invoker.id,
      bondedToInvokerName: slot.invoker.name,
      bondedToInvokerFaction: slot.invoker.faction,
      inheritedElement: slot.invoker.element,
      isPrimaryInvocation: false,
      reasons: edge.reasons,
    });
  }

  if (pairings.length === 0) {
    return { primary: null, pairings: [] };
  }

  // Pick Primary Invocation Titan: highest score (with slight tie-break preference for Damage Titans)
  pairings.sort((a, b) => {
    const aPriority = a.score + (a.titan.archetype === 'Damage' ? 4 : 0);
    const bPriority = b.score + (b.titan.archetype === 'Damage' ? 4 : 0);
    return bPriority - aPriority;
  });

  pairings[0].isPrimaryInvocation = true;

  return {
    primary: pairings[0],
    pairings,
  };
}
