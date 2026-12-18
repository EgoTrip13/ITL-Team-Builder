import type { Element, Encounter, ExtendedElement, Invoker } from '../types/game';

export interface HardRuleEvaluation {
  disqualified: boolean;
  disqualifyReason?: string;
  scoreDelta: number;
  reasons: string[];
  warnings: string[];
}

const ELEMENT_ADVANTAGE: Record<Element, Element> = {
  Water: 'Fire',
  Fire: 'Wind',
  Wind: 'Earth',
  Earth: 'Water',
  Light: 'Dark',
  Dark: 'Light',
};

export function evaluateElementMatchup(
  invokerElement: Element,
  bossElement: ExtendedElement
): { delta: number; label?: string; warning?: string } {
  if (bossElement === 'Neutral' || bossElement === 'Astral') {
    return { delta: 0 };
  }

  // Light and Dark have mutual advantage
  if (
    (invokerElement === 'Light' && bossElement === 'Dark') ||
    (invokerElement === 'Dark' && bossElement === 'Light')
  ) {
    return {
      delta: 9,
      label: `Elemental advantage (${invokerElement} vs ${bossElement})`,
    };
  }

  if (ELEMENT_ADVANTAGE[invokerElement] === bossElement) {
    return {
      delta: 11,
      label: `Strong element (${invokerElement} > ${bossElement})`,
    };
  }

  if (ELEMENT_ADVANTAGE[bossElement] === invokerElement) {
    return {
      delta: -9,
      warning: `Weak element (${invokerElement} vs ${bossElement})`,
    };
  }

  return { delta: 0 };
}

export function evaluateHardRules(
  invoker: Invoker,
  encounter: Encounter,
  activeElement: ExtendedElement
): HardRuleEvaluation {
  const reasons: string[] = [];
  const warnings: string[] = [];
  let scoreDelta = 0;

  // Hard Disqualification: Spire elemental lock
  if (encounter.requiredElement && invoker.element !== encounter.requiredElement) {
    return {
      disqualified: true,
      disqualifyReason: `Requires ${encounter.requiredElement} Invokers only`,
      scoreDelta: -999,
      reasons,
      warnings: [`Disqualified: ${encounter.name} allows ${encounter.requiredElement} Invokers only`],
    };
  }

  // Elemental matchup modifier (skip on mono-element Spires where all eligible units share element)
  if (!encounter.requiredElement) {
    const elem = evaluateElementMatchup(invoker.element, activeElement);
    scoreDelta += elem.delta;
    if (elem.label) reasons.push(elem.label);
    if (elem.warning) warnings.push(elem.warning);
  }

  const tagSet = new Set(invoker.tags);
  const subRoleSet = new Set(invoker.subRoles);

  for (const trap of encounter.traps) {
    switch (trap.type) {
      case 'burn_accelerates_boss': {
        if (tagSet.has('Burn')) {
          scoreDelta -= trap.penaltyPoints;
          warnings.push(`${trap.label}: Burn ticks accelerate this boss`);
        }
        break;
      }
      case 'burn_immune': {
        if (tagSet.has('Burn')) {
          // Heavily penalize DoT Burn carries; slightly smaller hit if Burn is secondary on a tank
          const multiplier = invoker.damageType === 'DoT' ? 1.0 : 0.72;
          scoreDelta -= Math.round(trap.penaltyPoints * multiplier);
          warnings.push(`${trap.label}: Burn effects deal 0 damage`);
        }
        break;
      }
      case 'poison_immune': {
        if (tagSet.has('Poison')) {
          const multiplier = invoker.damageType === 'DoT' ? 1.0 : 0.6;
          scoreDelta -= Math.round(trap.penaltyPoints * multiplier);
          warnings.push(`${trap.label}: Poison is ineffective here`);
        }
        break;
      }
      case 'bleed_immune': {
        if (tagSet.has('Bleed')) {
          scoreDelta -= trap.penaltyPoints;
          warnings.push(`${trap.label}: Bleed is penalized or triggers boss mechanic`);
        }
        break;
      }
      case 'heal_punish': {
        if (invoker.class === 'Support' && subRoleSet.has('Healer') && !subRoleSet.has('Shielder')) {
          scoreDelta -= trap.penaltyPoints;
          warnings.push(`${trap.label}: Favor Shields & high Attack output over heavy healing`);
        }
        break;
      }
      case 'control_immune': {
        const hasControl = tagSet.has('Launch') || tagSet.has('Shock');
        if (hasControl || subRoleSet.has('Controller')) {
          // Pure controllers lose more than units with rich secondary kits
          const nonControlUtilityCount = invoker.tags.filter(
            (t) => t !== 'Launch' && t !== 'Shock' && t !== 'Taunt'
          ).length;
          const factor = nonControlUtilityCount <= 1 ? 1.0 : 0.45;
          scoreDelta -= Math.round(trap.penaltyPoints * factor);
          warnings.push(`Control Immune boss reduces Launch/Shock value`);
        }
        break;
      }
      case 'non_melee_slowed': {
        if (invoker.class === 'Ranged Attacker') {
          scoreDelta -= trap.penaltyPoints;
          warnings.push(`Blizzard slows non-melee attackers`);
        } else if (invoker.class === 'Melee Attacker') {
          reasons.push(`Immune to Yskara's Blizzard ranged slow`);
        }
        break;
      }
      default:
        break;
    }
  }

  return {
    disqualified: false,
    scoreDelta,
    reasons,
    warnings,
  };
}
