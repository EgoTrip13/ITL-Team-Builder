import { describe, expect, it } from 'vitest';
import encountersJson from '../../data/encounters.json';
import gearRulesJson from '../../data/gearRules.json';
import invokersJson from '../../data/invokers.json';
import titansJson from '../../data/titans.json';
import type {
  BuiltTier,
  Encounter,
  GearRulesDatabase,
  Invoker,
  Titan,
  UserRoster,
} from '../../types/game';
import { buildGearChecklist } from '../gearAdvisor';
import { evaluateHardRules } from '../hardRules';
import { computeInvestmentScore, solveTeam } from '../scorer';
import { evaluateToleranceFit } from '../tolerances';
import { extractLambSlug, parseLambPayload, type RawLambPayload } from '../../utils/lambImporter';
import { getTodaysBossElement } from '../../utils/bossRotation';
import { getEncounterStages, resolveEncounterContext } from '../../utils/dungeonStages';
import { parseSafeJson, sanitizeDisplayText, sanitizeMediaPath } from '../../utils/sanitize';

const invokers = invokersJson as Invoker[];
const titans = titansJson as Titan[];
const encounters = encountersJson as Encounter[];
const gearRules = gearRulesJson as GearRulesDatabase;

function makeRoster(
  ids: string[],
  options: { awakening?: number; builtTier?: BuiltTier } = {},
  titanIds: string[] = ['aratax', 'eldathir']
): UserRoster {
  const roster: UserRoster = { invokers: {}, titans: {} };
  for (const id of ids) {
    roster.invokers[id] = {
      owned: true,
      awakening: options.awakening ?? 3,
      builtTier: options.builtTier ?? 'mid',
    };
  }
  for (const tid of titanIds) {
    roster.titans[tid] = { owned: true, awakening: 2 };
  }
  return roster;
}

describe('ITL Team Builder 5-Layer Scoring Engine', () => {
  it('Assets: every canonical Invoker and Titan defines a local WebP portrait icon path', () => {
    expect(invokers.length).toBe(221);
    expect(titans.length).toBe(45);

    for (const inv of invokers) {
      expect(inv.iconUrl).toBe(`/icons/invokers/${inv.id}.webp`);
      expect(['Tank', 'Melee Attacker', 'Ranged Attacker', 'Support']).toContain(inv.class);
    }

    for (const titan of titans) {
      expect(titan.iconUrl).toBe(`/icons/titans/${titan.id}.webp`);
    }
  });

  it('Layer A (Hard Rules): heavily penalizes Kalix vs Fire Omnissi (Burn immune) and Sakiel (Burn accelerates boss)', () => {
    const kalix = invokers.find((i) => i.id === 'kalix')!;
    const sakiel = encounters.find((e) => e.id === 'relic_sakiel')!;
    const fireOmnissi = encounters.find((e) => e.id === 'omnissi_fire')!;

    const evalSakiel = evaluateHardRules(kalix, sakiel, sakiel.element);
    const evalOmnissi = evaluateHardRules(kalix, fireOmnissi, fireOmnissi.element);

    expect(evalSakiel.scoreDelta).toBeLessThanOrEqual(-45);
    expect(evalSakiel.warnings.some((w) => w.toLowerCase().includes('burn'))).toBe(true);

    expect(evalOmnissi.scoreDelta).toBeLessThanOrEqual(-40);
    expect(evalOmnissi.warnings.some((w) => w.toLowerCase().includes('burn'))).toBe(true);

    // Ensure solver benches Kalix & Alasinthe in favor of clean direct-damage Water carries on Sakiel
    const roster = makeRoster([
      'ruthos',
      'arissa',
      'almea',
      'bea',
      'kalix',
      'alasinthe',
      'kaelis',
      'kalistia',
    ]);
    const res = solveTeam({
      encounterId: 'relic_sakiel',
      roster,
      pinnedInvokerIds: [],
      bannedInvokerIds: [],
      invokers,
      titans,
      encounters,
      gearRules,
    });
    const teamIds = res.team.map((s) => s.invoker.id);
    expect(teamIds).not.toContain('kalix');
    expect(teamIds).not.toContain('alasinthe');
  });

  it('Layer A (Hard Rules): strictly disqualifies off-element Invokers in Elemental Spires', () => {
    const allIds = invokers.map((i) => i.id);
    const res = solveTeam({
      encounterId: 'spire_fire',
      roster: makeRoster(allIds),
      pinnedInvokerIds: [],
      bannedInvokerIds: [],
      invokers,
      titans,
      encounters,
      gearRules,
    });

    expect(res.team).toHaveLength(4);
    expect(res.team.every((s) => s.invoker.element === 'Fire')).toBe(true);
  });

  it('Layer B (Role Balance): enforces balanced core (Tank + Melee + Ranged + Support/Healer) over 4 raw DPS in Campaign', () => {
    const roster = makeRoster([
      'marilla',
      'roxxi-gumm',
      'ardell',
      'kalix',
      'ruthos',
      'droviss',
    ]);

    const res = solveTeam({
      encounterId: 'campaign_insane',
      roster,
      pinnedInvokerIds: [],
      bannedInvokerIds: [],
      invokers,
      titans,
      encounters,
      gearRules,
    });

    const classes = res.team.map((s) => s.invoker.class);
    expect(classes).toContain('Tank');
    expect(classes).toContain('Support');
    expect(classes).toContain('Melee Attacker');
    expect(classes).toContain('Ranged Attacker');
  });

  it('Layer C (Boss Mechanics): prioritizes Heal Reduction (Pyla) against Ulgorim', () => {
    const roster = makeRoster([
      'gladstone',
      'droviss',
      'marilla',
      'gurgos',
      'lucentia',
      'pyla',
      'rebelle',
    ]);

    const res = solveTeam({
      encounterId: 'relic_ulgorim',
      roster,
      pinnedInvokerIds: [],
      bannedInvokerIds: [],
      invokers,
      titans,
      encounters,
      gearRules,
    });

    expect(res.coveredTags).toContain('Heal Reduction');
    expect(res.team.map((s) => s.invoker.id)).toContain('pyla');
  });

  it('Layer C (Boss Mechanics): favors Melee DPS over Ranged DPS against Yskara Blizzard slow', () => {
    const roster = makeRoster([
      'ruthos',
      'hallea',
      'gurgos',
      'ardell',
      'almea',
      'marilla',
      'walron',
      'lucentia',
    ]);

    const res = solveTeam({
      encounterId: 'crest_yskara',
      roster,
      pinnedInvokerIds: [],
      bannedInvokerIds: [],
      invokers,
      titans,
      encounters,
      gearRules,
    });

    const meleeCount = res.team.filter((s) => s.invoker.class === 'Melee Attacker').length;
    const rangedCount = res.team.filter((s) => s.invoker.class === 'Ranged Attacker').length;
    expect(meleeCount).toBeGreaterThanOrEqual(2);
    expect(meleeCount).toBeGreaterThan(rangedCount);
  });

  it('Layer D (Investment Weighting): Maxed 6★ Rare/Epic outscores Unbuilt 0★ S+ Legendary', () => {
    const campaign = encounters.find((e) => e.id === 'campaign_insane')!;
    const ballus = invokers.find((i) => i.id === 'ballus')!;
    const marilla = invokers.find((i) => i.id === 'marilla')!;

    const maxedRare = computeInvestmentScore(
      ballus,
      { owned: true, awakening: 6, builtTier: 'maxed' },
      campaign
    );
    const unbuiltLegend = computeInvestmentScore(
      marilla,
      { owned: true, awakening: 0, builtTier: 'unbuilt' },
      campaign
    );

    expect(maxedRare).toBeGreaterThan(unbuiltLegend);
  });

  it('Layer E (Titan Pairing): enforces faction lock, universal Dragon Litria, and stat/role matching across squad', () => {
    // 1. Strict faction lock: Wyvold (Eldrin) cannot bond when team has zero Eldrin Invokers
    const noEldrinRoster = makeRoster(
      ['ruthos', 'pyla', 'droviss', 'marilla', 'hasuna'],
      { awakening: 4, builtTier: 'maxed' },
      ['wyvold']
    );
    const noMatchRes = solveTeam({
      encounterId: 'clan_sorgott',
      roster: noEldrinRoster,
      pinnedInvokerIds: [],
      bannedInvokerIds: [],
      invokers,
      titans,
      encounters,
      gearRules,
    });
    expect(noMatchRes.titanRecommendation).toBeNull();
    expect(noMatchRes.titanPairings).toHaveLength(0);

    // 2. Lightseekers stat synergy: Reltalis (ATK Bonus) -> Kalix (ATK% DPS) & Visciant (HP Bonus) -> Ruthos (HP% Shield Tank)
    // Plus Ironbands Aratax -> Pyla (Ironbands Debuffer) & Universal Litria -> Hasuna (Cambion Melee DPS)
    const squadRoster = makeRoster(
      ['ruthos', 'kalix', 'pyla', 'droviss', 'hasuna'],
      { awakening: 5, builtTier: 'maxed' },
      ['reltalis', 'visciant', 'aratax', 'litria']
    );
    const res = solveTeam({
      encounterId: 'relic_ulgorim',
      roster: squadRoster,
      pinnedInvokerIds: [],
      bannedInvokerIds: [],
      invokers,
      titans,
      encounters,
      gearRules,
    });

    const byInvoker = new Map(res.titanPairings.map((p) => [p.bondedToInvokerId, p]));
    expect(byInvoker.get('kalix')?.titan.id).toBe('reltalis');
    expect(byInvoker.get('ruthos')?.titan.id).toBe('visciant');
    expect(byInvoker.get('pyla')?.titan.id).toBe('aratax');
    expect(byInvoker.get('hasuna')?.titan.id).toBe('litria');

    // Every non-universal pairing strictly matches faction
    for (const pair of res.titanPairings) {
      if (!pair.titan.universal) {
        expect(pair.titan.faction).toBe(pair.bondedToInvokerFaction);
      }
    }
  });

  it('Gearing & Awakening Accessories: recommends HP% on Ruthos and gates 5 Faction Accessories at 0/2/4/5/6★', () => {
    const ruthos = invokers.find((i) => i.id === 'ruthos')!;
    const ulgorim = encounters.find((e) => e.id === 'relic_ulgorim')!;

    const gearAt4Stars = buildGearChecklist(
      ruthos,
      { owned: true, awakening: 4, builtTier: 'mid' },
      ulgorim,
      gearRules
    );

    expect(gearAt4Stars.scalingNote).toContain('HP%');
    expect(gearAt4Stars.relicMainStats.find((s) => s.slot === 'Chest')?.mainStat).toBe('HP%');
    expect(gearAt4Stars.accessories.filter((a) => a.unlocked).map((a) => a.slot)).toEqual([
      'Amulet',
      'Earrings',
      'Banner',
    ]);
    expect(gearAt4Stars.accessories.filter((a) => !a.unlocked).map((a) => a.slot)).toEqual([
      'Talisman',
      'Flask',
    ]);
    expect(gearAt4Stars.accessories.every((a) => a.factionLock === 'Lightseekers')).toBe(true);
    expect(gearAt4Stars.recommendedSets.some((s) => s.includes('Accuracy'))).toBe(true);
  });

  it('Missing Piece Alerts: flags missing Cleanse on Sorgott and recommends accessible F2P/fusion Invokers', () => {
    const roster = makeRoster(['ballus', 'droviss', 'pyla', 'braith', 'kalix']);
    const res = solveTeam({
      encounterId: 'clan_sorgott',
      roster,
      pinnedInvokerIds: [],
      bannedInvokerIds: [],
      invokers,
      titans,
      encounters,
      gearRules,
    });

    const cleanseAlert = res.missingPieces.find((m) => m.id === 'sorgott_cleanse');
    expect(cleanseAlert).toBeDefined();
    expect(cleanseAlert?.severity).toBe('critical');
    expect(
      cleanseAlert?.suggestedInvokers.some((u) =>
        ['lumisa', 'hallea', 'arissa', 'ruthos'].includes(u.id)
      )
    ).toBe(true);
  });

  it('Performance Benchmark: solves full 221-Invoker canonical roster on 5-slot boss in under 150ms', () => {
    const allIds = invokers.map((i) => i.id);
    const allTitanIds = titans.map((t) => t.id);

    const res = solveTeam({
      encounterId: 'clan_sedula',
      activeElement: 'Fire',
      roster: makeRoster(allIds, { awakening: 4, builtTier: 'maxed' }, allTitanIds),
      pinnedInvokerIds: [],
      bannedInvokerIds: [],
      invokers,
      titans,
      encounters,
      gearRules,
    });

    expect(res.team).toHaveLength(5);
    expect(res.backupSwaps).toHaveLength(2);
    expect(res.combinationsEvaluated).toBeGreaterThan(1000);
    expect(res.elapsedMs).toBeLessThan(150);
  });

  it('LAMB Importer: parses share URLs, deduplicates copies, strips sensitive tokens, and dynamically adds heroes & titans', () => {
    expect(extractLambSlug('https://invokers.com/lamb/?b=demoplayer-9abc1234')).toBe('demoplayer-9abc1234');
    expect(extractLambSlug('invokers.com/lamb/?b=abc-123_XYZ')).toBe('abc-123_XYZ');
    expect(extractLambSlug('demoplayer-9abc1234')).toBe('demoplayer-9abc1234');
    expect(extractLambSlug('https://example.com/nope')).toBeNull();
    expect(extractLambSlug('../../etc/passwd')).toBeNull();

    const mockPayload: RawLambPayload = {
      shareSlug: 'demoplayer-9abc1234',
      profile: {
        name: 'DemoPlayer',
        level: 52,
        clanAbbreviation: 'DEMO',
        totalPower: 624568,
        avatarUrl: 'https://evil.example/tracker.png',
      },
      heroes: [
        // Two copies of Ballus (should keep stronger copy)
        {
          character: { name: 'Ballus the Bull', shortName: 'Ballus', characterUrl: '/invokers/lightseekers/ballus-the-bull/', rarity: 'Rare', element: 'Fire', class: 'Tank', faction: 'Lightseekers' },
          level: 10, rank: 3, awakeLevel: 0, power: 1100,
        },
        {
          character: { name: 'Ballus the Bull', shortName: 'Ballus', characterUrl: '/invokers/lightseekers/ballus-the-bull/', rarity: 'Rare', element: 'Fire', class: 'Tank', faction: 'Lightseekers' },
          level: 50, rank: 5, awakeLevel: 4, power: 7119, stats: { accuracy: 82, criticalRate: 0.13 },
        },
        // Canonical Legendary hero already in full catalog (matches directly)
        {
          character: { name: 'Elder King Thalbrennar', shortName: 'Thalbrennar', portraitUrl: '/media/abcdef1234567890.webp', characterUrl: '/invokers/stonehearts/elder-king-thalbrennar/', rarity: 'Legendary', element: 'Wind', class: 'MeleeAttacker', faction: 'Stonehearts' },
          level: 60, rank: 6, awakeLevel: 4, power: 15790, stats: { accuracy: 88, criticalRate: 0.27 },
        },
        // Unreleased / future hero not in static catalog (should synthesize dynamically)
        {
          character: { name: 'Chrono Vanguard Zephyra', shortName: 'Zephyra', portraitUrl: '/media/abcdef1234567891.webp', characterUrl: '/invokers/eldrin/chrono-vanguard-zephyra/', rarity: 'Legendary', element: 'Wind', class: 'RangedAttacker', faction: 'Eldrin' },
          level: 60, rank: 6, awakeLevel: 5, power: 16200, stats: { accuracy: 145, criticalRate: 0.32 },
        },
      ],
      titans: [
        // Canonical Titan already in catalog
        {
          character: { name: 'Bragnott', shortName: 'Bragnott', portraitUrl: '/media/bragnott12345678.webp', characterUrl: '/titans/stonehearts/bragnott/', rarity: 'Epic', faction: 'Stonehearts', role: 'Damage' },
          level: 40, rank: 4, power: 8281, boundEffect: { stat: 'comboSpeed' },
        },
        // Unreleased / future Titan (should synthesize dynamically)
        {
          character: { name: 'Astraloth', shortName: 'Astraloth', portraitUrl: '/media/astraloth1234567.webp', characterUrl: '/titans/magi/astraloth/', rarity: 'Legendary', faction: 'Magi', role: 'Damage' },
          level: 45, rank: 5, power: 9500, boundEffect: { stat: 'comboSpeed' },
        },
      ],
    };

    const parsed = parseLambPayload(mockPayload, invokers, titans, 'demoplayer-9abc1234');
    expect(parsed.profile.name).toBe('DemoPlayer');
    // Capability token must NOT be persisted inside profile metadata
    expect('shareSlug' in parsed.profile).toBe(false);
    // External tracking avatar URL must be stripped
    expect(parsed.profile.avatarUrl).toBeNull();
    expect(parsed.matchedBaseInvokers).toBe(2);
    expect(parsed.addedDynamicInvokers).toBe(1);
    expect(parsed.matchedBaseTitans).toBe(1);
    expect(parsed.addedDynamicTitans).toBe(1);
    expect(parsed.roster.invokers['ballus'].livePower).toBe(7119);
    expect(parsed.roster.invokers['ballus'].awakening).toBe(4);
    expect(parsed.roster.invokers['ballus'].builtTier).toBe('mid');
    expect(parsed.roster.invokers['elder-king-thalbrennar'].builtTier).toBe('maxed');
    expect(parsed.roster.invokers['lamb_chrono-vanguard-zephyra'].builtTier).toBe('maxed');
    expect(parsed.customTitans[0].boundPassive).toBe('Combo SPD Bonus');
    expect(parsed.customTitans[0].faction).toBe('Magi');
  });

  it('Privacy & Security Sanitizers: blocks unsafe URLs, prototype pollution, and control characters', () => {
    expect(sanitizeMediaPath('/icons/invokers/ruthos.webp')).toBe('/icons/invokers/ruthos.webp');
    expect(sanitizeMediaPath('/media/abcdef0123456789.webp')).toBe('/media/abcdef0123456789.webp');
    expect(sanitizeMediaPath('https://evil.example/pixel.png')).toBe('');
    expect(sanitizeMediaPath('javascript:alert(1)')).toBe('');
    expect(sanitizeMediaPath('/media/../../etc/passwd.webp')).toBe('');

    expect(sanitizeDisplayText('Hello\u0000World\u001f', 20)).toBe('HelloWorld');

    const polluted = parseSafeJson('{"__proto__":{"polluted":true},"ownedInvokerIds":["ruthos"]}') as Record<string, unknown>;
    expect(Object.prototype.hasOwnProperty.call(polluted, '__proto__')).toBe(false);
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(polluted.ownedInvokerIds).toEqual(['ruthos']);
  });

  it('Boss Rotation: maps exact UTC weekday schedule for Sedula and Astral Omnissi', () => {
    // 2026-12-13 is Sunday, 14 Mon, 15 Tue, 16 Wed, 17 Thu, 18 Fri, 19 Sat
    expect(getTodaysBossElement('clan_sedula', new Date('2026-12-13T12:00:00Z'))).toBe('Neutral');
    expect(getTodaysBossElement('clan_sedula', new Date('2026-12-14T12:00:00Z'))).toBe('Water');
    expect(getTodaysBossElement('clan_sedula', new Date('2026-12-15T12:00:00Z'))).toBe('Fire');
    expect(getTodaysBossElement('clan_sedula', new Date('2026-12-16T12:00:00Z'))).toBe('Light');
    expect(getTodaysBossElement('clan_sedula', new Date('2026-12-17T12:00:00Z'))).toBe('Earth');
    expect(getTodaysBossElement('clan_sedula', new Date('2026-12-18T12:00:00Z'))).toBe('Wind');
    expect(getTodaysBossElement('clan_sedula', new Date('2026-12-19T12:00:00Z'))).toBe('Dark');
    expect(getTodaysBossElement('omnissi_astral', new Date('2026-12-17T12:00:00Z'))).toBe('Astral');
  });

  it('Dungeon Stages & Omnissi Catalog: covers all 7 Omnissi Garudas, Hyxxis, Koltmos, and per-stage ACC/RES/Element scaling', () => {
    const omnissi = encounters.filter((e) => e.mode === 'Omnissi');
    expect(omnissi.map((e) => e.element).sort()).toEqual([
      'Astral',
      'Dark',
      'Earth',
      'Fire',
      'Light',
      'Water',
      'Wind',
    ]);

    const crestIds = encounters.filter((e) => e.mode === 'Crest Boss').map((e) => e.id);
    expect(crestIds).toContain('crest_hyxxis');
    expect(crestIds).toContain('crest_koltmos');

    const ulgorim = encounters.find((e) => e.id === 'relic_ulgorim')!;
    expect(getEncounterStages(ulgorim)).toHaveLength(20);

    const s1 = resolveEncounterContext(ulgorim, 'stage_1');
    expect(s1.activeElement).toBe('Earth');
    expect(s1.effectiveEncounter.accuracyTarget).toBe(50);
    expect(s1.stage?.toleranceMod).toBe(75);

    const s20 = resolveEncounterContext(ulgorim, 'stage_20');
    expect(s20.activeElement).toBe('Fire');
    expect(s20.effectiveEncounter.accuracyTarget).toBe(635);
    expect(s20.effectiveEncounter.resistanceTarget).toBe(295);
    expect(s20.stage?.toleranceMod).toBe(-100);

    const sedula = encounters.find((e) => e.id === 'clan_sedula')!;
    const sedNightmare = resolveEncounterContext(sedula, 'nightmare', 'Fire');
    expect(sedNightmare.activeElement).toBe('Fire');
    expect(sedNightmare.effectiveEncounter.accuracyTarget).toBe(635);
    expect(sedNightmare.effectiveEncounter.resistanceTarget).toBe(570);

    // Solver propagates stage element & accuracy target into EngineResult
    const res = solveTeam({
      encounterId: 'relic_ulgorim',
      stageId: 'stage_20',
      roster: makeRoster(['ruthos', 'pyla', 'droviss', 'almea', 'walron', 'kalix']),
      pinnedInvokerIds: [],
      bannedInvokerIds: [],
      invokers,
      titans,
      encounters,
      gearRules,
    });
    expect(res.stageLabel).toBe('Stage 20');
    expect(res.activeElement).toBe('Fire');
    expect(res.accuracyTarget).toBe(635);
    expect(res.toleranceMod).toBe(-100);
  });

  it('v0.2.0 Data Integrity: every curated Invoker has official innate Tolerances (1 for Rare, 2 for Epic/Legendary)', () => {
    for (const inv of invokers) {
      expect(Array.isArray(inv.tolerances)).toBe(true);
      const expectedCount = inv.rarity === 'Rare' ? 1 : 2;
      expect(inv.tolerances).toHaveLength(expectedCount);
    }
  });

  it('v0.2.0 Invoker Levels & Skills: higher level and booked skills decisively outscore underleveled / unbooked peers', () => {
    const ulgorim = encounters.find((e) => e.id === 'relic_ulgorim')!;
    const pyla = invokers.find((i) => i.id === 'pyla')!;

    const lv60Booked = computeInvestmentScore(
      pyla,
      {
        owned: true,
        awakening: 4,
        builtTier: 'mid',
        level: 60,
        combatSkillLevel: 30,
        combatSkillMax: 30,
      },
      ulgorim
    );
    const lv20Unbooked = computeInvestmentScore(
      pyla,
      {
        owned: true,
        awakening: 4,
        builtTier: 'mid',
        level: 20,
        combatSkillLevel: 0,
        combatSkillMax: 30,
      },
      ulgorim
    );

    expect(lv60Booked - lv20Unbooked).toBeGreaterThanOrEqual(35);
  });

  it('v0.2.0 Corruption Tolerances: scales lightly at Stage 1, strongly at Stage 20 (-100%), and stays neutral on Sedula', () => {
    const ulgorim = encounters.find((e) => e.id === 'relic_ulgorim')!; // Corruptions: Blight, Daze
    const sedula = encounters.find((e) => e.id === 'clan_sedula')!; // Corruptions: []
    const pyla = invokers.find((i) => i.id === 'pyla')!; // Innate: Blight, Daze

    const maxedTolState = {
      owned: true,
      awakening: 5,
      builtTier: 'maxed' as const,
      level: 60,
      liveTolerances: { Blight: 150, Daze: 140 },
    };
    const zeroTolState = {
      owned: true,
      awakening: 5,
      builtTier: 'maxed' as const,
      level: 60,
      liveTolerances: { Frost: 120 },
    };

    // Sedula has no Corruptions -> neutral
    const sedEval = evaluateToleranceFit(pyla, maxedTolState, sedula, 0);
    expect(sedEval.scoreDelta).toBe(0);
    expect(sedEval.summary).toBeUndefined();

    // Stage 1 (+75% mod): mild bonus for match, zero penalty for unmatched
    const s1Match = evaluateToleranceFit(pyla, maxedTolState, ulgorim, 75);
    const s1Miss = evaluateToleranceFit(pyla, zeroTolState, ulgorim, 75);
    expect(s1Match.scoreDelta).toBeGreaterThan(0);
    expect(s1Match.scoreDelta).toBeLessThanOrEqual(8);
    expect(s1Miss.scoreDelta).toBe(0);

    // Stage 16 (-60% mod): steep -55 penalty on 0/2 units, strong bonus on 2/2 matched
    const s16Match = evaluateToleranceFit(pyla, maxedTolState, ulgorim, -60);
    const s16Miss = evaluateToleranceFit(pyla, zeroTolState, ulgorim, -60);
    expect(s16Match.scoreDelta).toBeGreaterThanOrEqual(50);
    expect(s16Miss.scoreDelta).toBeLessThanOrEqual(-55);

    // Stage 20 (-100% mod): -95 penalty on 0/2 units, massive +75+ bonus on 2/2 maxed
    const s20Match = evaluateToleranceFit(pyla, maxedTolState, ulgorim, -100);
    const s20Miss = evaluateToleranceFit(pyla, zeroTolState, ulgorim, -100);
    expect(s20Match.scoreDelta).toBeGreaterThanOrEqual(75);
    expect(s20Miss.scoreDelta).toBeLessThanOrEqual(-95);
    expect(s20Miss.warnings.length).toBeGreaterThan(0);
  });

  it('v0.2.2 Stage 16+ Team Selection: strongly fills Stage 18/20 teams with Tolerance-matched Invokers while allowing fallback when scarce', () => {
    const allIds = invokers.map((i) => i.id);
    const fullRoster = makeRoster(allIds, { awakening: 5, builtTier: 'maxed' });

    // Full 54-Invoker box on Ulgorim Stage 20 (-100% Blight / Daze):
    // Every selected Invoker should have at least 1 matching boss Tolerance!
    const s20Full = solveTeam({
      encounterId: 'relic_ulgorim',
      stageId: 'stage_20',
      roster: fullRoster,
      pinnedInvokerIds: [],
      bannedInvokerIds: [],
      invokers,
      titans,
      encounters,
      gearRules,
    });
    expect(s20Full.team).toHaveLength(5);
    const matchedSlots = s20Full.team.filter(
      (s) => (s.toleranceSummary?.matchedCount ?? 0) >= 1
    ).length;
    expect(matchedSlots).toBe(5);

    // Small box with only 5 owned Invokers (mostly 0/2 Tolerance) still builds a full 5-unit fallback team
    const smallRoster = makeRoster(
      ['ruthos', 'almea', 'droviss', 'hasuna', 'pyla'],
      { awakening: 4, builtTier: 'maxed' }
    );
    const s20Fallback = solveTeam({
      encounterId: 'relic_ulgorim',
      stageId: 'stage_20',
      roster: smallRoster,
      pinnedInvokerIds: [],
      bannedInvokerIds: [],
      invokers,
      titans,
      encounters,
      gearRules,
    });
    expect(s20Fallback.team).toHaveLength(5);
  });

  it('v0.2.0 Titan Levels, Skills & Empowerment: built Lv 45 skilled Titan outscores unleveled Lv 1 Titan of same faction', () => {
    // Both Aratax (Epic) and Cindrake (Legendary) are Ironbands Titans; Pyla is Ironbands
    const roster: UserRoster = {
      invokers: {
        ruthos: { owned: true, awakening: 5, builtTier: 'maxed', level: 60, combatSkillLevel: 25, combatSkillMax: 30 },
        pyla: { owned: true, awakening: 5, builtTier: 'maxed', level: 60, combatSkillLevel: 25, combatSkillMax: 30 },
        droviss: { owned: true, awakening: 5, builtTier: 'maxed', level: 60, combatSkillLevel: 25, combatSkillMax: 30 },
        almea: { owned: true, awakening: 5, builtTier: 'maxed', level: 60, combatSkillLevel: 25, combatSkillMax: 30 },
        hasuna: { owned: true, awakening: 5, builtTier: 'maxed', level: 60, combatSkillLevel: 25, combatSkillMax: 30 },
      },
      titans: {
        aratax: { owned: true, awakening: 4, level: 50, empowerment: 2, skillLevel: 16, skillMax: 20, livePower: 9500 },
        cindrake: { owned: true, awakening: 1, level: 1, empowerment: 0, skillLevel: 0, skillMax: 20, livePower: 400 },
      },
    };

    const res = solveTeam({
      encounterId: 'relic_ulgorim',
      stageId: 'stage_15',
      roster,
      pinnedInvokerIds: [],
      bannedInvokerIds: [],
      invokers,
      titans,
      encounters,
      gearRules,
    });

    expect(res.titanRecommendation?.titan.id).toBe('aratax');
    expect(res.titanRecommendation?.reasons.some((r) => r.includes('Lv 50'))).toBe(true);
    expect(res.titanRecommendation?.reasons.some((r) => r.includes('Emp +2'))).toBe(true);
  });

  it('v0.2.0 LAMB Importer: extracts Invoker/Titan skillLevels, empowerment, and all 12 Corruption Tolerances', () => {
    const payload: RawLambPayload = {
      profile: { name: 'SyntheticTester', level: 48, totalPower: 310000 },
      heroes: [
        {
          character: {
            name: 'Pyla the Fumebanner',
            shortName: 'Pyla',
            characterUrl: '/invokers/ironbands/pyla-the-fumebanner/',
            rarity: 'Epic',
            element: 'Fire',
            class: 'Support',
            faction: 'Ironbands',
          },
          level: 55,
          rank: 6,
          awakeLevel: 4,
          power: 9200,
          skillLevels: [
            { kind: 'ActiveSkill1', level: 6 },
            { kind: 'ActiveSkill2', level: 5 },
            { kind: 'ActiveSkill3', level: 6 },
            { kind: 'Ultimate', level: 5 },
            { kind: 'Combo', level: 4 },
            { kind: 'Tolerance1', level: 5 },
            { kind: 'Tolerance2', level: 4 },
          ],
          stats: {
            accuracy: 210,
            criticalRate: 0.25,
            blightTolerance: 1.5,
            dazeTolerance: 1.4,
            frostTolerance: 0,
          },
        },
      ],
      titans: [
        {
          character: {
            name: 'Aratax',
            shortName: 'Aratax',
            characterUrl: '/titans/ironbands/aratax/',
            rarity: 'Epic',
            faction: 'Ironbands',
            role: 'Damage',
          },
          level: 45,
          rank: 4,
          empowerment: 2,
          power: 8400,
          skillLevels: [
            { kind: 'ActiveSkill1', level: 4 },
            { kind: 'ActiveSkill2', level: 5 },
            { kind: 'Combo', level: 3 },
            { kind: 'AnimaIn', level: 3 },
          ],
          boundEffect: { stat: 'accuracy' },
        },
      ],
    };

    const parsed = parseLambPayload(payload, invokers, titans, 'synthetic-test-1234');
    const pylaState = parsed.roster.invokers['pyla'];
    expect(pylaState.level).toBe(55);
    expect(pylaState.combatSkillLevel).toBe(26);
    expect(pylaState.combatSkillMax).toBe(30);
    expect(pylaState.toleranceSkillLevel).toBe(9);
    expect(pylaState.liveTolerances).toEqual({ Blight: 150, Daze: 140 });

    const arataxState = parsed.roster.titans['aratax'];
    expect(arataxState.level).toBe(45);
    expect(arataxState.empowerment).toBe(2);
    expect(arataxState.skillLevel).toBe(15);
    expect(arataxState.skillMax).toBe(20);
  });

  it('v0.2.1 Titan Exclusion: removes excluded Titans from Primary and Squad pairings and promotes the next-best legal Titan', () => {
    const roster = makeRoster(
      ['ruthos', 'kalix', 'pyla', 'droviss', 'hasuna'],
      { awakening: 5, builtTier: 'maxed' },
      ['reltalis', 'visciant', 'aratax', 'litria']
    );

    const baseline = solveTeam({
      encounterId: 'relic_ulgorim',
      roster,
      pinnedInvokerIds: [],
      bannedInvokerIds: [],
      bannedTitanIds: [],
      invokers,
      titans,
      encounters,
      gearRules,
    });
    const firstPrimaryId = baseline.titanRecommendation!.titan.id;
    expect(baseline.titanPairings.some((p) => p.titan.id === firstPrimaryId)).toBe(true);

    const withBan = solveTeam({
      encounterId: 'relic_ulgorim',
      roster,
      pinnedInvokerIds: [],
      bannedInvokerIds: [],
      bannedTitanIds: [firstPrimaryId],
      invokers,
      titans,
      encounters,
      gearRules,
    });
    expect(withBan.titanRecommendation).not.toBeNull();
    expect(withBan.titanRecommendation!.titan.id).not.toBe(firstPrimaryId);
    expect(withBan.titanPairings.some((p) => p.titan.id === firstPrimaryId)).toBe(false);

    // Excluding all owned Titans leaves titanRecommendation null cleanly
    const allBanned = solveTeam({
      encounterId: 'relic_ulgorim',
      roster,
      pinnedInvokerIds: [],
      bannedInvokerIds: [],
      bannedTitanIds: ['reltalis', 'visciant', 'aratax', 'litria'],
      invokers,
      titans,
      encounters,
      gearRules,
    });
    expect(allBanned.titanRecommendation).toBeNull();
    expect(allBanned.titanPairings).toHaveLength(0);
  });
});
