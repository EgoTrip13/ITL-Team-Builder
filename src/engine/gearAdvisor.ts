import type {
  AccessoryRecommendation,
  Encounter,
  GearChecklist,
  GearRulesDatabase,
  Invoker,
  OwnedInvokerState,
  RecommendedGearSlot,
  RelicSlotName,
} from '../types/game';

const RELIC_SLOT_ORDER: RelicSlotName[] = [
  'Weapon',
  'Helmet',
  'Shield',
  'Pauldrons',
  'Gloves',
  'Chest',
  'Belt',
  'Boots',
];

function getGearArchetypeKey(invoker: Invoker): keyof GearRulesDatabase['slotMainStatDefaults'] {
  if (invoker.class === 'Tank') {
    return invoker.primaryScaling === 'HP%' ? 'tank_hp' : 'tank_def';
  }
  if (invoker.class === 'Support') {
    return invoker.primaryScaling === 'ATK%' ? 'support_atk' : 'support_hp';
  }
  if (invoker.primaryScaling === 'DEF%') return 'dps_def';
  if (invoker.primaryScaling === 'HP%') return 'dps_hp';
  return 'dps_atk';
}

function getAccessoryRole(invoker: Invoker): 'dps' | 'debuffer' | 'tank' | 'support' {
  if (invoker.class === 'Tank') return 'tank';
  if (invoker.class === 'Support') {
    return invoker.subRoles.includes('Debuffer') && !invoker.subRoles.includes('Healer')
      ? 'debuffer'
      : 'support';
  }
  if (invoker.subRoles.includes('Debuffer') && invoker.damageType === 'DoT') {
    return 'debuffer';
  }
  return 'dps';
}

export function buildGearChecklist(
  invoker: Invoker,
  state: OwnedInvokerState,
  encounter: Encounter,
  gearRules: GearRulesDatabase
): GearChecklist {
  const archetypeKey = getGearArchetypeKey(invoker);
  const baseSlots = gearRules.slotMainStatDefaults[archetypeKey];
  const needsAccuracy =
    invoker.gearProfile.needsAccuracy ||
    invoker.subRoles.includes('Debuffer') ||
    invoker.tags.includes('DEF Down') ||
    invoker.tags.includes('Weaken') ||
    invoker.tags.includes('Heal Reduction') ||
    invoker.tags.includes('RES Down');

  const flaskUnlocked = state.awakening >= 6;
  const highAccFight = encounter.accuracyTarget >= 100;

  // Build recommended set combo (8 Relic slots = 5pc + 3pc)
  const preferred = invoker.gearProfile.preferredSets ?? [];
  const primarySet = preferred[0] ?? (invoker.class === 'Tank' ? 'Health' : 'Critical Rate');
  let secondarySet = preferred[1] ?? (invoker.class === 'Support' ? 'Paragon' : 'Attack');

  if (needsAccuracy && highAccFight && !flaskUnlocked && primarySet !== 'Accuracy') {
    secondarySet = 'Accuracy';
  }

  const recommendedSets = [`5pc ${primarySet}`, `3pc ${secondarySet}`];
  const setReasoning =
    needsAccuracy && highAccFight && !flaskUnlocked
      ? `Pairs 5pc ${primarySet} with 3pc Accuracy to hit ${encounter.accuracyTarget}+ ACC before Awakening 6★ Flask unlocks.`
      : `Maximizes ${invoker.primaryScaling} scaling and encounter utility across all 8 Relic slots (5pc + 3pc bonuses).`;

  // Slot main stats with unit overrides & accuracy belt adjustment
  const relicMainStats: RecommendedGearSlot[] = RELIC_SLOT_ORDER.map((slot) => {
    let mainStat = invoker.gearProfile.slotOverrides?.[slot] ?? baseSlots[slot];
    if (
      slot === 'Belt' &&
      needsAccuracy &&
      highAccFight &&
      !flaskUnlocked &&
      !mainStat.toLowerCase().includes('accuracy')
    ) {
      mainStat = `Accuracy (or ${invoker.primaryScaling} w/ ACC subs)`;
    }
    return { slot, mainStat };
  });

  // Key stat targets
  const statTargets: { label: string; value: string; highlight?: boolean }[] = [
    {
      label: 'Primary Scaling',
      value: invoker.primaryScaling,
      highlight: true,
    },
  ];

  if (invoker.class === 'Melee Attacker' || invoker.class === 'Ranged Attacker') {
    statTargets.push({
      label: 'Crit Rate Target',
      value: invoker.gearProfile.targetCritRate ?? '70–75%',
      highlight: true,
    });
    statTargets.push({
      label: 'Crit DMG Goal',
      value: '160%+ after CR cap',
    });
  } else {
    statTargets.push({
      label: 'Survivability',
      value: invoker.primaryScaling === 'HP%' ? 'Stack Max HP% + Skill SPD' : 'Stack DEF% + HP%',
    });
  }

  if (needsAccuracy && encounter.accuracyTarget > 0) {
    statTargets.push({
      label: `Stage Accuracy Goal`,
      value: `≥ ${encounter.accuracyTarget} ACC`,
      highlight: true,
    });
  }

  if (
    encounter.resistanceTarget &&
    (invoker.class === 'Tank' ||
      invoker.subRoles.includes('Cleanser') ||
      invoker.subRoles.includes('Healer'))
  ) {
    statTargets.push({
      label: `Stage Resistance Goal`,
      value: `≥ ${encounter.resistanceTarget} RES`,
      highlight: !needsAccuracy,
    });
  } else if (
    !needsAccuracy &&
    (invoker.subRoles.includes('Cleanser') || invoker.subRoles.includes('Healer'))
  ) {
    statTargets.push({
      label: 'Resistance / Speed',
      value: encounter.accuracyTarget >= 120 ? 'High Skill SPD + 100+ RES' : 'High Skill SPD',
    });
  }

  // Awakening-gated Faction-Locked Accessories
  const accRole = getAccessoryRole(invoker);
  const accessories: AccessoryRecommendation[] = gearRules.accessorySlots.map((rule) => {
    let recommendedStat = rule.recommendedByRole[accRole];
    if (rule.slot === 'Flask' && needsAccuracy && highAccFight) {
      recommendedStat = `Accuracy (clears ≥${encounter.accuracyTarget} ACC threshold)`;
    } else if (rule.slot === 'Banner' && invoker.id === 'ruthos') {
      recommendedStat = 'HP% (scales Ruthos teamwide shield)';
    }

    return {
      slot: rule.slot,
      requiredAwakening: rule.requiredAwakening,
      unlocked: state.awakening >= rule.requiredAwakening,
      factionLock: invoker.faction,
      recommendedStat,
    };
  });

  return {
    recommendedSets,
    setReasoning,
    relicMainStats,
    statTargets,
    scalingNote: invoker.gearProfile.statNote,
    accessories,
  };
}
