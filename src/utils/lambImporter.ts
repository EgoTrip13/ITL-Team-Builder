import type {
  BoundPassiveType,
  BuiltTier,
  CombatTag,
  CorruptionType,
  Element,
  Faction,
  ImportedProfile,
  Invoker,
  InvokerClass,
  InvokerRarity,
  OwnedInvokerState,
  OwnedTitanState,
  Rarity,
  SubRole,
  TierGrade,
  Titan,
  TitanArchetype,
  TitanFaction,
  UserRoster,
} from '../types/game';
import {
  isValidLambSlug,
  sanitizeDisplayText,
  sanitizeMediaPath,
} from './sanitize';

interface RawLambCharacter {
  name?: string;
  shortName?: string;
  portraitUrl?: string | null;
  characterUrl?: string | null;
  rarity?: string;
  element?: string | null;
  class?: string | null;
  faction?: string | null;
  role?: string | null;
}

interface RawLambSkillLevel {
  kind?: string;
  level?: number;
}

interface RawLambHero {
  heroId?: number;
  character?: RawLambCharacter;
  rank?: number;
  level?: number;
  maxLevel?: number;
  awakeLevel?: number;
  power?: number;
  skillLevels?: RawLambSkillLevel[];
  stats?: {
    health?: number;
    attack?: number;
    defense?: number;
    accuracy?: number;
    criticalRate?: number;
    increaseHealingDone?: number;
    increaseShieldsDone?: number;
    blightTolerance?: number;
    dazeTolerance?: number;
    fatigueTolerance?: number;
    crushTolerance?: number;
    bloodRotTolerance?: number;
    manaShockTolerance?: number;
    frostTolerance?: number;
    mindFogTolerance?: number;
    nightmareTolerance?: number;
    atrophyTolerance?: number;
    manaBurnTolerance?: number;
    paralysisTolerance?: number;
  };
}

interface RawLambTitan {
  titanId?: number;
  character?: RawLambCharacter;
  rank?: number;
  level?: number;
  maxLevel?: number;
  empowerment?: number;
  power?: number;
  skillLevels?: RawLambSkillLevel[];
  boundEffect?: {
    stat?: string;
  };
}

export interface RawLambPayload {
  shareSlug?: string;
  profile?: {
    name?: string;
    level?: number;
    clanAbbreviation?: string | null;
    totalPower?: number;
    avatarUrl?: string | null;
  };
  heroes?: RawLambHero[];
  titans?: RawLambTitan[];
}

export interface LambImportResult {
  profile: ImportedProfile;
  sessionShareSlug: string;
  roster: UserRoster;
  customInvokers: Invoker[];
  customTitans: Titan[];
  matchedBaseInvokers: number;
  addedDynamicInvokers: number;
  matchedBaseTitans: number;
  addedDynamicTitans: number;
}

export function extractLambSlug(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  // Match ?b=<slug> query param in full URL
  try {
    const withProtocol = /^https?:\/\//i.test(trimmed)
      ? trimmed
      : trimmed.includes('invokers.com')
      ? `https://${trimmed}`
      : null;

    if (withProtocol) {
      const parsed = new URL(withProtocol);
      const b = parsed.searchParams.get('b');
      if (b && isValidLambSlug(b)) {
        return b;
      }
      // Also support /api/lamb/<slug>
      const apiMatch = parsed.pathname.match(/\/api\/lamb\/([a-zA-Z0-9_-]{4,80})\/?$/);
      if (apiMatch && isValidLambSlug(apiMatch[1])) return apiMatch[1];
    }
  } catch {
    // Fall through to regex extraction
  }

  const queryMatch = trimmed.match(/[?&]b=([a-zA-Z0-9_-]{4,80})/);
  if (queryMatch && isValidLambSlug(queryMatch[1])) return queryMatch[1];

  if (isValidLambSlug(trimmed)) {
    return trimmed;
  }

  return null;
}

function slugFromUrl(url?: string | null, fallbackName?: string): string {
  if (url) {
    const parts = url.split('/').filter(Boolean);
    const last = parts[parts.length - 1];
    if (last) return last.toLowerCase();
  }
  return (fallbackName ?? 'unknown')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
}

function normalizeClass(raw?: string | null): InvokerClass {
  if (raw === 'Tank') return 'Tank';
  if (raw === 'Support') return 'Support';
  if (raw === 'RangedAttacker' || raw === 'Ranged Attacker') return 'Ranged Attacker';
  return 'Melee Attacker';
}

function normalizeElement(raw?: string | null): Element {
  const valid: Element[] = ['Fire', 'Water', 'Earth', 'Wind', 'Light', 'Dark'];
  return valid.includes(raw as Element) ? (raw as Element) : 'Earth';
}

function normalizeFaction(raw?: string | null): Faction {
  const valid: Faction[] = [
    'Lightseekers',
    'Eldrin',
    'Ironbands',
    'Nocturna',
    'Stonehearts',
    'Magi',
    'Cambion',
    'Freeborn',
    'Beastbloods',
  ];
  return valid.includes(raw as Faction) ? (raw as Faction) : 'Freeborn';
}

function normalizeTitanFaction(raw?: string | null): TitanFaction {
  if (raw === 'Dragons' || raw === 'Guardians') return 'Dragons';
  return normalizeFaction(raw);
}

function normalizeTitanRarity(raw?: string | null): Rarity {
  if (raw === 'Mythical' || raw === 'Mythic') return 'Mythic';
  if (raw === 'Legendary') return 'Legendary';
  if (raw === 'Epic') return 'Epic';
  return 'Rare';
}

function mapBoundPassive(stat?: string): BoundPassiveType {
  switch (stat) {
    case 'attack':
      return 'ATK Bonus';
    case 'comboSpeed':
      return 'Combo SPD Bonus';
    case 'skillSpeed':
      return 'Skill SPD Bonus';
    case 'accuracy':
      return 'ACC Bonus';
    case 'resistance':
      return 'RES Bonus';
    case 'health':
      return 'HP Bonus';
    case 'defense':
      return 'DEF Bonus';
    default:
      return 'ATK Bonus';
  }
}

const LAMB_TOLERANCE_KEY_MAP: ReadonlyArray<
  [keyof NonNullable<RawLambHero['stats']>, CorruptionType]
> = [
  ['blightTolerance', 'Blight'],
  ['dazeTolerance', 'Daze'],
  ['fatigueTolerance', 'Fatigue'],
  ['crushTolerance', 'Crush'],
  ['bloodRotTolerance', 'Bloodrot'],
  ['manaShockTolerance', 'Mana Shock'],
  ['frostTolerance', 'Frost'],
  ['mindFogTolerance', 'Mindfog'],
  ['nightmareTolerance', 'Nightmare'],
  ['atrophyTolerance', 'Atrophy'],
  ['manaBurnTolerance', 'Manaburn'],
  ['paralysisTolerance', 'Paralysis'],
];

const HERO_COMBAT_SKILL_KINDS = new Set([
  'ActiveSkill1',
  'ActiveSkill2',
  'ActiveSkill3',
  'Ultimate',
  'Combo',
]);

const HERO_TOLERANCE_SKILL_KINDS = new Set(['Tolerance1', 'Tolerance2']);

const TITAN_SKILL_KINDS = new Set([
  'ActiveSkill1',
  'ActiveSkill2',
  'Combo',
  'AnimaIn',
]);

function extractLiveTolerances(
  stats?: RawLambHero['stats']
): Partial<Record<CorruptionType, number>> {
  const result: Partial<Record<CorruptionType, number>> = {};
  if (!stats) return result;
  for (const [key, corruption] of LAMB_TOLERANCE_KEY_MAP) {
    const raw = stats[key];
    if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) {
      // LAMB stores tolerance as a ratio (0.5 = 50%, 1.5 = 150%), guard if already > 3
      const pct = raw <= 3 ? Math.round(raw * 100) : Math.round(raw);
      if (pct > 0) {
        result[corruption] = Math.min(300, pct);
      }
    }
  }
  return result;
}

function extractHeroSkillTotals(skillLevels?: RawLambSkillLevel[]): {
  combatSkillLevel?: number;
  combatSkillMax?: number;
  toleranceSkillLevel?: number;
} {
  if (!Array.isArray(skillLevels) || skillLevels.length === 0) {
    return {};
  }
  let combatSum = 0;
  let combatCount = 0;
  let tolSum = 0;
  let tolCount = 0;
  for (const s of skillLevels) {
    const kind = s?.kind ?? '';
    const lvl = Math.max(0, Math.min(10, Math.round(Number(s?.level ?? 0))));
    if (HERO_COMBAT_SKILL_KINDS.has(kind)) {
      combatSum += lvl;
      combatCount++;
    } else if (HERO_TOLERANCE_SKILL_KINDS.has(kind)) {
      tolSum += lvl;
      tolCount++;
    }
  }
  return {
    combatSkillLevel: combatCount > 0 ? combatSum : undefined,
    combatSkillMax: combatCount > 0 ? Math.max(30, combatCount * 6) : undefined,
    toleranceSkillLevel: tolCount > 0 ? tolSum : undefined,
  };
}

function extractTitanSkillTotals(skillLevels?: RawLambSkillLevel[]): {
  skillLevel?: number;
  skillMax?: number;
} {
  if (!Array.isArray(skillLevels) || skillLevels.length === 0) {
    return {};
  }
  let sum = 0;
  let count = 0;
  for (const s of skillLevels) {
    const kind = s?.kind ?? '';
    const lvl = Math.max(0, Math.min(10, Math.round(Number(s?.level ?? 0))));
    if (TITAN_SKILL_KINDS.has(kind) || kind) {
      sum += lvl;
      count++;
    }
  }
  return {
    skillLevel: count > 0 ? sum : undefined,
    skillMax: count > 0 ? Math.max(20, count * 5) : undefined,
  };
}

function deriveBuiltTier(hero: RawLambHero): BuiltTier {
  const level = hero.level ?? 1;
  const rank = hero.rank ?? 1;
  const power = hero.power ?? 0;
  if (level >= 55 || rank >= 6 || power >= 8000) return 'maxed';
  if (level >= 35 || rank >= 4 || power >= 2500) return 'mid';
  return 'unbuilt';
}

function splitTitle(fullName: string, shortName: string): string {
  if (fullName === shortName) return fullName;
  if (fullName.startsWith(shortName + ' ')) {
    return fullName.slice(shortName.length + 1).trim();
  }
  return fullName;
}

function synthesizeInvoker(hero: RawLambHero, slug: string): Invoker {
  const ch = hero.character ?? {};
  const fullName = ch.name ?? slug;
  const shortName = ch.shortName ?? fullName;
  const rarity: InvokerRarity =
    ch.rarity === 'Legendary' || ch.rarity === 'Epic' ? ch.rarity : 'Rare';
  const cls = normalizeClass(ch.class);
  const element = normalizeElement(ch.element);
  const faction = normalizeFaction(ch.faction);

  const stats = hero.stats ?? {};
  const highAcc = (stats.accuracy ?? 0) >= 120;
  const defHeavy = (stats.defense ?? 0) > (stats.attack ?? 0) * 0.75;

  const primaryScaling: 'ATK%' | 'DEF%' | 'HP%' =
    cls === 'Tank'
      ? defHeavy
        ? 'DEF%'
        : 'HP%'
      : cls === 'Support'
      ? 'HP%'
      : 'ATK%';

  const subRoles: SubRole[] = [];
  const tags: CombatTag[] = [];

  if (cls === 'Tank') {
    subRoles.push('Shielder');
    tags.push('Taunt', 'Shield', 'DEF Up');
    if (highAcc) {
      subRoles.push('Debuffer');
      tags.push('DEF Down');
    }
  } else if (cls === 'Support') {
    subRoles.push('Healer', 'Buffer');
    tags.push('Heal', 'Cleanse', 'ATK Up');
    if (highAcc) {
      subRoles.push('Debuffer');
      tags.push('Weaken');
    }
  } else if (cls === 'Melee Attacker') {
    subRoles.push(rarity === 'Legendary' ? 'Nuker' : 'Bruiser');
    tags.push('Single Target Burst');
    if (highAcc) {
      subRoles.push('Debuffer');
      tags.push('DEF Down');
    } else {
      tags.push('AoE');
    }
  } else {
    subRoles.push('Nuker', 'AoE');
    tags.push('AoE', 'Single Target Burst');
    if (highAcc) {
      subRoles.push('Debuffer');
      tags.push('Weaken');
    }
  }

  const tierGrade: TierGrade =
    rarity === 'Legendary' ? 'S' : rarity === 'Epic' ? 'A' : 'B';

  const preferredSets =
    cls === 'Tank'
      ? primaryScaling === 'DEF%'
        ? ['Defense', 'Health']
        : ['Health', 'Defense']
      : cls === 'Support'
      ? ['Paragon', 'Health']
      : highAcc
      ? ['Critical Rate', 'Accuracy']
      : ['Critical Damage', 'Critical Rate'];

  const liveTolerances = extractLiveTolerances(hero.stats);
  const innateTolerances = Object.keys(liveTolerances) as CorruptionType[];

  return {
    id: `lamb_${slug}`,
    slug,
    name: sanitizeDisplayText(shortName, 48) || slug,
    title: sanitizeDisplayText(splitTitle(fullName, shortName), 64),
    iconUrl: sanitizeMediaPath(ch.portraitUrl),
    rarity,
    element,
    faction,
    class: cls,
    subRoles,
    primaryScaling,
    damageType: cls === 'Support' ? 'Magical' : 'Physical',
    tags,
    tolerances: innateTolerances.length > 0 ? innateTolerances : undefined,
    tierGrade,
    acquisition: 'summon',
    gearProfile: {
      preferredSets,
      statNote: `Imported from Look At My Box (${fullName}). Build ${primaryScaling}${
        highAcc ? ' + encounter Accuracy' : ''
      } tuned to ${cls} role.`,
      targetCritRate:
        cls === 'Melee Attacker' || cls === 'Ranged Attacker'
          ? '70–75%'
          : undefined,
      needsAccuracy: highAcc,
    },
  };
}

function synthesizeTitan(rawTitan: RawLambTitan, slug: string): Titan {
  const ch = rawTitan.character ?? {};
  const name = ch.shortName ?? ch.name ?? slug;
  const rarity = normalizeTitanRarity(ch.rarity);
  const faction = normalizeTitanFaction(ch.faction);
  const universal = faction === 'Dragons';
  const archetype: TitanArchetype = ch.role === 'Tank' ? 'Tank' : 'Damage';
  const boundPassive = mapBoundPassive(rawTitan.boundEffect?.stat);

  const tierGrade: TierGrade =
    rarity === 'Mythic'
      ? 'S+'
      : rarity === 'Legendary'
      ? 'S'
      : rarity === 'Epic'
      ? 'A'
      : 'B';

  const recommendedBondTarget =
    boundPassive === 'ACC Bonus'
      ? 'debuffer'
      : boundPassive === 'HP Bonus' || boundPassive === 'Skill SPD Bonus'
      ? 'healer'
      : boundPassive === 'DEF Bonus' || archetype === 'Tank'
      ? 'tank'
      : 'carry';

  const preferredTeamTags: CombatTag[] =
    archetype === 'Tank'
      ? ['Shield', 'Heal', 'DEF Up', 'Taunt']
      : boundPassive === 'ACC Bonus'
      ? ['DEF Down', 'Weaken', 'RES Down', 'Heal Reduction']
      : ['DEF Down', 'Weaken', 'ATK Up', 'Single Target Burst'];

  return {
    id: `lamb_titan_${slug}`,
    slug,
    name: sanitizeDisplayText(name, 48) || slug,
    title: universal ? 'Universal Dragon' : `${faction} ${archetype} Titan`,
    iconUrl: sanitizeMediaPath(ch.portraitUrl),
    rarity,
    faction,
    universal: universal || undefined,
    archetype,
    boundPassive,
    synergyTags: [
      universal ? 'Universal Dragon' : faction,
      boundPassive,
      archetype,
    ],
    preferredTeamTags,
    bondBonusSummary: `Bound Passive: ${boundPassive} • ${
      universal ? 'Fits any faction' : `${faction} faction bond`
    }`,
    manaSummary: `Imported from Look At My Box (Lv ${rawTitan.level ?? 1}, Power ${(
      rawTitan.power ?? 0
    ).toLocaleString()}). Inherits bearer's Element.`,
    recommendedBondTarget,
    tierGrade,
    acquisition: 'summon',
  };
}

export function parseLambPayload(
  payload: RawLambPayload,
  baseInvokers: Invoker[],
  baseTitans: Titan[],
  fallbackSlug: string
): LambImportResult {
  // Build fast lookup maps for curated Invokers & Titans
  const baseInvByKey = new Map<string, Invoker>();
  for (const inv of baseInvokers) {
    baseInvByKey.set(inv.id.toLowerCase(), inv);
    if (inv.slug) baseInvByKey.set(inv.slug.toLowerCase(), inv);
    baseInvByKey.set(inv.name.toLowerCase(), inv);
    const full = inv.title && inv.title !== inv.name ? `${inv.name} ${inv.title}` : inv.name;
    baseInvByKey.set(full.toLowerCase(), inv);
  }

  const baseTitByKey = new Map<string, Titan>();
  for (const tit of baseTitans) {
    baseTitByKey.set(tit.id.toLowerCase(), tit);
    if (tit.slug) baseTitByKey.set(tit.slug.toLowerCase(), tit);
    baseTitByKey.set(tit.name.toLowerCase(), tit);
  }

  // 1. Deduplicate heroes (keep highest power -> level -> rank -> awakeLevel copy of each unique Rare+ hero)
  const bestHeroBySlug = new Map<string, RawLambHero>();
  for (const hero of payload.heroes ?? []) {
    const rarity = hero.character?.rarity;
    if (rarity !== 'Legendary' && rarity !== 'Epic' && rarity !== 'Rare') {
      continue;
    }
    const slug = slugFromUrl(hero.character?.characterUrl, hero.character?.name);
    const prev = bestHeroBySlug.get(slug);
    const scoreHero = (h: RawLambHero) =>
      (h.power ?? 0) * 100 + (h.level ?? 0) * 10 + (h.awakeLevel ?? 0);
    if (!prev || scoreHero(hero) > scoreHero(prev)) {
      bestHeroBySlug.set(slug, hero);
    }
  }

  const invokerRoster: Record<string, OwnedInvokerState> = {};
  const customInvokers: Invoker[] = [];
  let matchedBaseInvokers = 0;

  for (const [slug, hero] of bestHeroBySlug.entries()) {
    const ch = hero.character ?? {};
    const matched =
      baseInvByKey.get(slug) ??
      baseInvByKey.get((ch.name ?? '').toLowerCase()) ??
      baseInvByKey.get((ch.shortName ?? '').toLowerCase());

    const invokerId = matched ? matched.id : `lamb_${slug}`;
    if (matched) {
      matchedBaseInvokers++;
    } else {
      customInvokers.push(synthesizeInvoker(hero, slug));
    }

    const heroLevel = Math.min(60, Math.max(1, Math.round(hero.level ?? 1)));
    const heroSkills = extractHeroSkillTotals(hero.skillLevels);
    const liveTolerances = extractLiveTolerances(hero.stats);

    invokerRoster[invokerId] = {
      owned: true,
      awakening: Math.min(6, Math.max(0, Math.round(hero.awakeLevel ?? 0))),
      builtTier: deriveBuiltTier(hero),
      level: heroLevel,
      combatSkillLevel: heroSkills.combatSkillLevel,
      combatSkillMax: heroSkills.combatSkillMax,
      toleranceSkillLevel: heroSkills.toleranceSkillLevel,
      liveTolerances:
        Object.keys(liveTolerances).length > 0 ? liveTolerances : undefined,
      liveLevel: heroLevel,
      liveRank: hero.rank ?? 1,
      livePower: Math.round(hero.power ?? 0),
      liveAccuracy:
        hero.stats?.accuracy != null ? Math.round(hero.stats.accuracy) : undefined,
      liveCritRate:
        hero.stats?.criticalRate != null
          ? Math.round(hero.stats.criticalRate * 100)
          : undefined,
    };
  }

  // 2. Deduplicate Titans (keep highest power -> rank -> level copy)
  const bestTitanBySlug = new Map<string, RawLambTitan>();
  for (const tit of payload.titans ?? []) {
    const slug = slugFromUrl(tit.character?.characterUrl, tit.character?.name);
    const prev = bestTitanBySlug.get(slug);
    const scoreTit = (t: RawLambTitan) =>
      (t.power ?? 0) * 100 + (t.rank ?? 0) * 10 + (t.level ?? 0);
    if (!prev || scoreTit(tit) > scoreTit(prev)) {
      bestTitanBySlug.set(slug, tit);
    }
  }

  const titanRoster: Record<string, OwnedTitanState> = {};
  const customTitans: Titan[] = [];
  let matchedBaseTitans = 0;

  for (const [slug, rawTit] of bestTitanBySlug.entries()) {
    const ch = rawTit.character ?? {};
    const matched =
      baseTitByKey.get(slug) ??
      baseTitByKey.get((ch.name ?? '').toLowerCase()) ??
      baseTitByKey.get((ch.shortName ?? '').toLowerCase());

    const titanId = matched ? matched.id : `lamb_titan_${slug}`;
    if (matched) {
      matchedBaseTitans++;
    } else {
      customTitans.push(synthesizeTitan(rawTit, slug));
    }

    const titanLevel = Math.min(60, Math.max(1, Math.round(rawTit.level ?? 1)));
    const titanEmp = Math.min(6, Math.max(0, Math.round(rawTit.empowerment ?? 0)));
    const titanSkills = extractTitanSkillTotals(rawTit.skillLevels);

    titanRoster[titanId] = {
      owned: true,
      awakening: Math.min(6, Math.max(0, Math.round(rawTit.rank ?? 1))),
      level: titanLevel,
      empowerment: titanEmp,
      skillLevel: titanSkills.skillLevel,
      skillMax: titanSkills.skillMax,
      liveLevel: titanLevel,
      liveRank: rawTit.rank ?? 1,
      livePower: Math.round(rawTit.power ?? 0),
    };
  }

  const safeName = sanitizeDisplayText(payload.profile?.name, 40) || 'Synced Player';
  const safeClan = sanitizeDisplayText(payload.profile?.clanAbbreviation, 12) || null;
  const safeAvatar = sanitizeMediaPath(payload.profile?.avatarUrl) || null;

  // Never store shareSlug, playerId, wallet, or startDate in persisted profile metadata.
  const profile: ImportedProfile = {
    name: safeName,
    level: Math.max(0, Math.min(200, Math.round(payload.profile?.level ?? 0))),
    clanAbbreviation: safeClan,
    totalPower: Math.max(0, Math.round(payload.profile?.totalPower ?? 0)),
    avatarUrl: safeAvatar,
    importedAt: new Date().toISOString(),
    uniqueInvokers: Object.keys(invokerRoster).length,
    uniqueTitans: Object.keys(titanRoster).length,
  };

  return {
    profile,
    sessionShareSlug: isValidLambSlug(fallbackSlug) ? fallbackSlug : '',
    roster: {
      invokers: invokerRoster,
      titans: titanRoster,
    },
    customInvokers,
    customTitans,
    matchedBaseInvokers,
    addedDynamicInvokers: customInvokers.length,
    matchedBaseTitans,
    addedDynamicTitans: customTitans.length,
  };
}

export async function fetchLambBox(
  input: string,
  baseInvokers: Invoker[],
  baseTitans: Titan[]
): Promise<LambImportResult> {
  const slug = extractLambSlug(input);
  if (!slug) {
    throw new Error(
      'Could not find a valid box ID in that link. Paste a Look At My Box URL from Hub → My Box (e.g., https://invokers.com/lamb/?b=your-box-id).'
    );
  }

  const response = await fetch(`/api/lamb/${encodeURIComponent(slug)}`, {
    method: 'GET',
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    cache: 'no-store',
    headers: { Accept: 'application/json' },
  });

  if (response.status === 404) {
    throw new Error(
      'Shared box was not found or has expired. Click "Refresh Link" in Invokers Hub → My Box and paste the new link.'
    );
  }

  if (!response.ok) {
    throw new Error(`Failed to fetch shared box (HTTP ${response.status}).`);
  }

  const payload = (await response.json()) as RawLambPayload;
  if (!payload || (!Array.isArray(payload.heroes) && !Array.isArray(payload.titans))) {
    throw new Error('Unexpected response format from the Look At My Box endpoint.');
  }

  return parseLambPayload(payload, baseInvokers, baseTitans, slug);
}
