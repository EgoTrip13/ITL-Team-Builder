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
    expect(invokers.length).toBe(54);
    expect(titans.length).toBe(17);

    for (const inv of invokers) {
      expect(inv.iconUrl).toBe(`/icons/invokers/${inv.id}.webp`);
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
      'gurgos',
      'ardell',
      'walron',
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
    const roster = makeRoster(['ballus', 'droviss', 'pyla', 'braith', 'rebelle']);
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

  it('Performance Benchmark: solves full 54-Invoker canonical roster on 5-slot boss in under 150ms', () => {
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
        // Non-curated Legendary hero (should synthesize dynamically)
        {
          character: { name: 'Elder King Thalbrennar', shortName: 'Thalbrennar', portraitUrl: '/media/abcdef1234567890.webp', characterUrl: '/invokers/stonehearts/elder-king-thalbrennar/', rarity: 'Legendary', element: 'Wind', class: 'MeleeAttacker', faction: 'Stonehearts' },
          level: 60, rank: 6, awakeLevel: 4, power: 15790, stats: { accuracy: 88, criticalRate: 0.27 },
        },
      ],
      titans: [
        {
          character: { name: 'Bragnott', shortName: 'Bragnott', portraitUrl: '/media/bragnott12345678.webp', characterUrl: '/titans/stonehearts/bragnott/', rarity: 'Epic', faction: 'Stonehearts', role: 'Damage' },
          level: 40, rank: 4, power: 8281, boundEffect: { stat: 'comboSpeed' },
        },
      ],
    };

    const parsed = parseLambPayload(mockPayload, invokers, titans, 'demoplayer-9abc1234');
    expect(parsed.profile.name).toBe('DemoPlayer');
    // Capability token must NOT be persisted inside profile metadata
    expect('shareSlug' in parsed.profile).toBe(false);
    // External tracking avatar URL must be stripped
    expect(parsed.profile.avatarUrl).toBeNull();
    expect(parsed.matchedBaseInvokers).toBe(1);
    expect(parsed.addedDynamicInvokers).toBe(1);
    expect(parsed.roster.invokers['ballus'].livePower).toBe(7119);
    expect(parsed.roster.invokers['ballus'].awakening).toBe(4);
    expect(parsed.roster.invokers['ballus'].builtTier).toBe('mid');
    expect(parsed.roster.invokers['lamb_elder-king-thalbrennar'].builtTier).toBe('maxed');
    expect(parsed.customTitans[0].boundPassive).toBe('Combo SPD Bonus');
    expect(parsed.customTitans[0].faction).toBe('Stonehearts');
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
});
