export type Element = 'Fire' | 'Water' | 'Earth' | 'Wind' | 'Light' | 'Dark';
export type ExtendedElement = Element | 'Astral' | 'Neutral';

export type CorruptionType =
  | 'Blight'
  | 'Daze'
  | 'Fatigue'
  | 'Crush'
  | 'Bloodrot'
  | 'Mana Shock'
  | 'Frost'
  | 'Mindfog'
  | 'Nightmare'
  | 'Atrophy'
  | 'Manaburn'
  | 'Paralysis';

export type Faction =
  | 'Lightseekers'
  | 'Eldrin'
  | 'Ironbands'
  | 'Nocturna'
  | 'Stonehearts'
  | 'Magi'
  | 'Cambion'
  | 'Freeborn'
  | 'Beastbloods';

export type TitanFaction = Faction | 'Dragons';

export type BoundPassiveType =
  | 'ATK Bonus'
  | 'Combo SPD Bonus'
  | 'Skill SPD Bonus'
  | 'ACC Bonus'
  | 'RES Bonus'
  | 'HP Bonus'
  | 'DEF Bonus';

export type Rarity = 'Mythic' | 'Legendary' | 'Epic' | 'Rare';
export type InvokerRarity = 'Legendary' | 'Epic' | 'Rare';

export type InvokerClass =
  | 'Tank'
  | 'Melee Attacker'
  | 'Ranged Attacker'
  | 'Support';

export type SubRole =
  | 'Healer'
  | 'Shielder'
  | 'Buffer'
  | 'Debuffer'
  | 'Cleanser'
  | 'Bruiser'
  | 'Nuker'
  | 'Controller'
  | 'AoE';

export type PrimaryScaling = 'ATK%' | 'DEF%' | 'HP%';
export type DamageType = 'Physical' | 'Magical' | 'DoT';

export type CombatTag =
  | 'Weaken'
  | 'DEF Down'
  | 'RES Down'
  | 'Heal Reduction'
  | 'Burn'
  | 'Bleed'
  | 'Poison'
  | 'Cleanse'
  | 'Immunity'
  | 'Shield'
  | 'Heal'
  | 'ATK Up'
  | 'DEF Up'
  | 'Crit Rate Up'
  | 'Speed Up'
  | 'Taunt'
  | 'Launch'
  | 'Shock'
  | 'Slow'
  | 'AoE'
  | 'Single Target Burst'
  | 'Buff Strip';

export type TierGrade = 'S+' | 'S' | 'A' | 'B' | 'C' | 'D' | 'E';

export type AcquisitionSource = 'starter' | 'fusion' | 'login' | 'summon';

export type BuiltTier = 'unbuilt' | 'mid' | 'maxed';

export type EncounterMode =
  | 'Campaign'
  | 'Arena'
  | 'Spire'
  | 'Clan Boss'
  | 'Relic Boss'
  | 'Crest Boss'
  | 'Omnissi';

export type GearProfileOverride = {
  preferredSets?: string[];
  statNote: string;
  targetCritRate?: string;
  needsAccuracy?: boolean;
  slotOverrides?: Partial<Record<RelicSlotName, string>>;
};

export interface Invoker {
  id: string;
  slug?: string;
  name: string;
  title: string;
  iconUrl: string;
  rarity: InvokerRarity;
  element: Element;
  faction: Faction;
  class: InvokerClass;
  subRoles: SubRole[];
  primaryScaling: PrimaryScaling;
  damageType: DamageType;
  tags: CombatTag[];
  tolerances?: CorruptionType[];
  tierGrade: TierGrade;
  modeGrades?: Partial<Record<EncounterMode, TierGrade>>;
  acquisition: AcquisitionSource;
  acquisitionNote?: string;
  gearProfile: GearProfileOverride;
}

export type TitanArchetype = 'Damage' | 'Tank' | 'Support';
export type BondTargetRole = 'carry' | 'debuffer' | 'tank' | 'healer';

export interface Titan {
  id: string;
  slug?: string;
  name: string;
  title: string;
  iconUrl: string;
  rarity: Rarity;
  faction: TitanFaction;
  universal?: boolean;
  archetype: TitanArchetype;
  boundPassive: BoundPassiveType;
  synergyTags: string[];
  preferredTeamTags: CombatTag[];
  bondBonusSummary: string;
  manaSummary: string;
  recommendedBondTarget: BondTargetRole;
  tierGrade: TierGrade;
  acquisition: AcquisitionSource;
  acquisitionNote?: string;
}

export type TrapRuleType =
  | 'burn_immune'
  | 'burn_accelerates_boss'
  | 'control_immune'
  | 'non_melee_slowed'
  | 'bleed_immune'
  | 'poison_immune'
  | 'heal_punish';

export interface EncounterTrap {
  type: TrapRuleType;
  severity: 'hard_penalty' | 'medium_penalty';
  penaltyPoints: number;
  label: string;
  description: string;
}

export interface EncounterPriority {
  kind: 'tag' | 'class' | 'subRole';
  value: string;
  weight: number;
  reason: string;
}

export interface EssentialCheck {
  id: string;
  label: string;
  kind: 'tag' | 'subRole' | 'class';
  anyOf: string[];
  severity: 'critical' | 'warning';
  explanation: string;
}

export type StagePreset = 'standard_20' | 'sedula_5' | 'spire_5';

export interface DungeonStage {
  id: string;
  label: string;
  shortLabel: string;
  element?: ExtendedElement;
  accuracyTarget: number;
  resistanceTarget?: number;
  toleranceMod?: number;
}

export interface Encounter {
  id: string;
  name: string;
  subtitle: string;
  mode: EncounterMode;
  teamSize: 4 | 5;
  element: ExtendedElement;
  rotatableElement?: boolean;
  requiredElement?: Element;
  accuracyTarget: number;
  resistanceTarget?: number;
  stagePreset?: StagePreset;
  stageElements?: ExtendedElement[];
  defaultStageId?: string;
  immunities: string[];
  traps: EncounterTrap[];
  priorities: EncounterPriority[];
  essentialChecks: EssentialCheck[];
  corruptions?: string[];
  strategySummary: string;
}

export type RelicSlotName =
  | 'Weapon'
  | 'Helmet'
  | 'Shield'
  | 'Pauldrons'
  | 'Gloves'
  | 'Chest'
  | 'Belt'
  | 'Boots';

export type AccessorySlotName =
  | 'Amulet'
  | 'Earrings'
  | 'Banner'
  | 'Talisman'
  | 'Flask';

export interface RelicSetRule {
  id: string;
  name: string;
  threePieceBonus: string;
  fivePieceBonus: string;
  bestFor: string[];
}

export interface AccessorySlotRule {
  slot: AccessorySlotName;
  requiredAwakening: number;
  possibleMainStats: string[];
  recommendedByRole: Record<'dps' | 'debuffer' | 'tank' | 'support', string>;
}

export interface GearRulesDatabase {
  relicSets: RelicSetRule[];
  accessorySlots: AccessorySlotRule[];
  slotMainStatDefaults: Record<
    'dps_atk' | 'dps_def' | 'dps_hp' | 'tank_hp' | 'tank_def' | 'support_hp' | 'support_atk',
    Record<RelicSlotName, string>
  >;
}

export interface OwnedInvokerState {
  owned: boolean;
  awakening: number; // 0 to 6 purple stars
  builtTier: BuiltTier;
  level?: number; // 1 to 60 (editable manually or synced from LAMB)
  combatSkillLevel?: number; // sum of combat skills (Active1..3, Ult, Combo), 0 to 30
  combatSkillMax?: number; // default 30 (5 skills * max 6)
  toleranceSkillLevel?: number; // sum of Tolerance1 + Tolerance2, 0 to 12
  liveTolerances?: Partial<Record<CorruptionType, number>>; // exact % per corruption (e.g. 80, 140)
  liveLevel?: number;
  liveRank?: number;
  livePower?: number;
  liveAccuracy?: number;
  liveCritRate?: number;
}

export interface OwnedTitanState {
  owned: boolean;
  awakening: number; // 0 to 6
  level?: number; // 1 to 60
  empowerment?: number; // 0 to 6
  skillLevel?: number; // sum of Active1, Active2, Combo, AnimaIn (0 to 20)
  skillMax?: number; // default 20
  liveLevel?: number;
  liveRank?: number;
  livePower?: number;
}

export interface ImportedProfile {
  name: string;
  level: number;
  clanAbbreviation?: string | null;
  totalPower: number;
  avatarUrl?: string | null;
  importedAt: string;
  uniqueInvokers: number;
  uniqueTitans: number;
}

export interface UserRoster {
  invokers: Record<string, OwnedInvokerState>;
  titans: Record<string, OwnedTitanState>;
}

export interface ScoreBreakdown {
  hardRules: number;
  roleBalance: number;
  debuffSynergy: number;
  tierInvestment: number;
  titanSynergy: number;
  total: number;
}

export interface RecommendedGearSlot {
  slot: RelicSlotName;
  mainStat: string;
}

export interface AccessoryRecommendation {
  slot: AccessorySlotName;
  requiredAwakening: number;
  unlocked: boolean;
  factionLock: Faction;
  recommendedStat: string;
}

export interface GearChecklist {
  recommendedSets: string[];
  setReasoning: string;
  relicMainStats: RecommendedGearSlot[];
  statTargets: { label: string; value: string; highlight?: boolean }[];
  scalingNote: string;
  accessories: AccessoryRecommendation[];
}

export interface ToleranceCheckEntry {
  corruption: CorruptionType;
  unitTolerancePct: number;
  stageModPct: number;
  effectiveTolerancePct: number;
  isLive: boolean;
  matched: boolean;
}

export interface SlotToleranceSummary {
  matchedCount: number;
  requiredCount: number;
  stageModPct: number;
  scoreDelta: number;
  entries: ToleranceCheckEntry[];
}

export interface RecommendedSlot {
  invoker: Invoker;
  state: OwnedInvokerState;
  roleLabel: string;
  individualScore: number;
  reasons: string[];
  warnings: string[];
  pinned: boolean;
  gearChecklist: GearChecklist;
  toleranceSummary?: SlotToleranceSummary;
}

export interface TitanRecommendation {
  titan: Titan;
  state: OwnedTitanState;
  score: number;
  bondedToInvokerId: string;
  bondedToInvokerName: string;
  bondedToInvokerFaction: Faction;
  inheritedElement: Element;
  isPrimaryInvocation: boolean;
  reasons: string[];
}

export interface BackupSwap {
  replacesInvokerId: string;
  replacesInvokerName: string;
  candidate: Invoker;
  candidateState: OwnedInvokerState;
  scoreDelta: number;
  newTotalScore: number;
  reason: string;
}

export interface MissingPieceAlert {
  id: string;
  severity: 'critical' | 'warning';
  title: string;
  explanation: string;
  suggestedInvokers: {
    id: string;
    name: string;
    rarity: InvokerRarity;
    acquisition: AcquisitionSource;
    acquisitionNote?: string;
    ownedByUser: boolean;
  }[];
}

export interface EngineRequest {
  encounterId: string;
  stageId?: string;
  activeElement?: ExtendedElement;
  roster: UserRoster;
  pinnedInvokerIds: string[];
  bannedInvokerIds: string[];
  bannedTitanIds?: string[];
  invokers: Invoker[];
  titans: Titan[];
  encounters: Encounter[];
  gearRules: GearRulesDatabase;
}

export interface EngineResult {
  encounterId: string;
  stageId?: string;
  stageLabel?: string;
  activeElement: ExtendedElement;
  accuracyTarget: number;
  resistanceTarget?: number;
  toleranceMod?: number;
  team: RecommendedSlot[];
  breakdown: ScoreBreakdown;
  titanRecommendation: TitanRecommendation | null;
  titanPairings: TitanRecommendation[];
  backupSwaps: BackupSwap[];
  missingPieces: MissingPieceAlert[];
  coveredTags: CombatTag[];
  combinationsEvaluated: number;
  candidatePoolSize: number;
  elapsedMs: number;
  insufficientRosterMessage?: string;
}
