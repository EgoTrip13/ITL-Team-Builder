import { useCallback, useEffect, useMemo, useState } from 'react';
import encountersData from '../data/encounters.json';
import gearRulesData from '../data/gearRules.json';
import invokersData from '../data/invokers.json';
import titansData from '../data/titans.json';
import type {
  BuiltTier,
  Encounter,
  ExtendedElement,
  GearRulesDatabase,
  ImportedProfile,
  Invoker,
  OwnedInvokerState,
  OwnedTitanState,
  Titan,
  UserRoster,
} from '../types/game';
import { getTodaysBossElement } from '../utils/bossRotation';
import { getDefaultStageId } from '../utils/dungeonStages';
import { fetchLambBox } from '../utils/lambImporter';
import {
  parseSafeJson,
  sanitizeDisplayText,
  sanitizeMediaPath,
} from '../utils/sanitize';

export const INVOKERS = invokersData as Invoker[];
export const TITANS = titansData as Titan[];
export const ENCOUNTERS = encountersData as Encounter[];
export const GEAR_RULES = gearRulesData as GearRulesDatabase;

const LEGACY_STORAGE_KEYS = [
  'itl_team_builder_state_v1',
  'itl_team_builder_state_v2',
];
const STORAGE_KEY = 'itl_team_builder_state_v3';

export type PresetName = 'f2p' | 'midgame' | 'endgame' | 'empty';

export function buildPresetRoster(preset: PresetName): UserRoster {
  const invokers: Record<string, OwnedInvokerState> = {};
  const titans: Record<string, OwnedTitanState> = {};

  if (preset === 'empty') {
    return { invokers, titans };
  }

  if (preset === 'endgame') {
    for (const inv of INVOKERS) {
      invokers[inv.id] = { owned: true, awakening: 6, builtTier: 'maxed' };
    }
    for (const t of TITANS) {
      titans[t.id] = { owned: true, awakening: 5 };
    }
    return { invokers, titans };
  }

  if (preset === 'f2p') {
    const f2pUnits: [string, number, BuiltTier][] = [
      ['ruthos', 5, 'maxed'],
      ['ballus', 6, 'maxed'],
      ['droviss', 4, 'maxed'],
      ['pyla', 4, 'mid'],
      ['kalix', 5, 'maxed'],
      ['lumisa', 5, 'mid'],
      ['braith', 5, 'mid'],
      ['bea', 4, 'mid'],
      ['kimoku', 4, 'mid'],
      ['kaelis', 4, 'mid'],
      ['arissa', 3, 'mid'],
      ['almea', 3, 'mid'],
      ['hallea', 3, 'mid'],
      ['akara', 3, 'unbuilt'],
      ['bastrel', 3, 'unbuilt'],
    ];
    for (const [id, awakening, builtTier] of f2pUnits) {
      invokers[id] = { owned: true, awakening, builtTier };
    }
    titans['litria'] = { owned: true, awakening: 3 };
    titans['aratax'] = { owned: true, awakening: 3 };
    titans['eldathir'] = { owned: true, awakening: 3 };
    titans['visciant'] = { owned: true, awakening: 2 };
    return { invokers, titans };
  }

  // Default: Mid-Game Box (great showcase of investment weighting + boss counters)
  const midUnits: [string, number, BuiltTier][] = [
    ['ruthos', 5, 'maxed'],
    ['droviss', 5, 'maxed'],
    ['pyla', 4, 'maxed'],
    ['kalix', 6, 'maxed'],
    ['ballus', 5, 'maxed'],
    ['almea', 4, 'maxed'],
    ['arissa', 4, 'maxed'],
    ['hallea', 4, 'mid'],
    ['kaelis', 4, 'mid'],
    ['hasuna', 4, 'maxed'],
    ['granvil', 3, 'mid'],
    ['benkoro', 4, 'mid'],
    ['kalistia', 3, 'mid'],
    ['veyna', 4, 'mid'],
    ['dylaine', 4, 'mid'],
    ['lumisa', 5, 'mid'],
    ['bea', 5, 'mid'],
    ['ardell', 2, 'mid'],
    ['marilla', 1, 'mid'],
    ['walron', 0, 'unbuilt'],
    ['brandis', 2, 'mid'],
    ['gladstone', 1, 'mid'],
    ['plaxi', 3, 'mid'],
    ['kera', 3, 'mid'],
  ];
  for (const [id, awakening, builtTier] of midUnits) {
    invokers[id] = { owned: true, awakening, builtTier };
  }
  titans['litria'] = { owned: true, awakening: 4 };
  titans['aratax'] = { owned: true, awakening: 4 };
  titans['reltalis'] = { owned: true, awakening: 2 };
  titans['visciant'] = { owned: true, awakening: 3 };
  titans['baggodal'] = { owned: true, awakening: 2 };
  titans['eldathir'] = { owned: true, awakening: 3 };
  titans['cindrake'] = { owned: true, awakening: 1 };

  return { invokers, titans };
}

interface PersistedState {
  roster: UserRoster;
  selectedEncounterId: string;
  selectedStageByEncounter?: Record<string, string>;
  activeElement: ExtendedElement;
  customInvokers?: Invoker[];
  customTitans?: Titan[];
  importedProfile?: ImportedProfile | null;
}

function sanitizeLoadedProfile(raw: unknown): ImportedProfile | null {
  if (!raw || typeof raw !== 'object') return null;
  const p = raw as Partial<ImportedProfile>;
  if (typeof p.name !== 'string') return null;
  return {
    name: sanitizeDisplayText(p.name, 40) || 'Synced Player',
    level: Math.max(0, Math.min(200, Math.round(Number(p.level ?? 0)))),
    clanAbbreviation: p.clanAbbreviation
      ? sanitizeDisplayText(p.clanAbbreviation, 12)
      : null,
    totalPower: Math.max(0, Math.round(Number(p.totalPower ?? 0))),
    avatarUrl: sanitizeMediaPath(p.avatarUrl) || null,
    importedAt: typeof p.importedAt === 'string' ? p.importedAt : '',
    uniqueInvokers: Math.max(0, Math.round(Number(p.uniqueInvokers ?? 0))),
    uniqueTitans: Math.max(0, Math.round(Number(p.uniqueTitans ?? 0))),
  };
}

function loadInitialState(): PersistedState {
  try {
    // Clean up legacy keys so old schema data is never left behind
    for (const oldKey of LEGACY_STORAGE_KEYS) {
      localStorage.removeItem(oldKey);
    }
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = parseSafeJson(raw) as Partial<PersistedState>;
      if (parsed.roster && parsed.roster.invokers && parsed.roster.titans) {
        const encounterId = parsed.selectedEncounterId ?? 'relic_ulgorim';
        const safeCustomInvokers = Array.isArray(parsed.customInvokers)
          ? parsed.customInvokers.map((inv) => ({
              ...inv,
              iconUrl: sanitizeMediaPath(inv.iconUrl),
            }))
          : [];
        const safeCustomTitans = Array.isArray(parsed.customTitans)
          ? parsed.customTitans.map((t) => ({
              ...t,
              iconUrl: sanitizeMediaPath(t.iconUrl),
            }))
          : [];
        return {
          roster: parsed.roster,
          selectedEncounterId: encounterId,
          selectedStageByEncounter: parsed.selectedStageByEncounter ?? {},
          activeElement:
            parsed.activeElement ?? getTodaysBossElement(encounterId),
          customInvokers: safeCustomInvokers,
          customTitans: safeCustomTitans,
          importedProfile: sanitizeLoadedProfile(parsed.importedProfile),
        };
      }
    }
  } catch {
    // Ignore storage read errors and fall back to default preset
  }
  return {
    roster: buildPresetRoster('midgame'),
    selectedEncounterId: 'relic_ulgorim',
    selectedStageByEncounter: {},
    activeElement: getTodaysBossElement('clan_sedula'),
    customInvokers: [],
    customTitans: [],
    importedProfile: null,
  };
}

export function useRosterStore() {
  const [initial] = useState(loadInitialState);
  const [roster, setRoster] = useState<UserRoster>(initial.roster);
  const [customInvokers, setCustomInvokers] = useState<Invoker[]>(
    initial.customInvokers ?? []
  );
  const [customTitans, setCustomTitans] = useState<Titan[]>(
    initial.customTitans ?? []
  );
  const [importedProfile, setImportedProfile] = useState<ImportedProfile | null>(
    initial.importedProfile ?? null
  );
  // Keep LAMB capability token strictly in volatile memory — NEVER persisted to localStorage
  const [sessionShareSlug, setSessionShareSlug] = useState<string>('');
  const [isSyncingLamb, setIsSyncingLamb] = useState(false);
  const [lambSyncMessage, setLambSyncMessage] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);
  const [selectedEncounterId, setSelectedEncounterId] = useState<string>(
    initial.selectedEncounterId
  );
  const [selectedStageByEncounter, setSelectedStageByEncounter] = useState<
    Record<string, string>
  >(initial.selectedStageByEncounter ?? {});
  const [activeElement, setActiveElement] = useState<ExtendedElement>(
    initial.activeElement
  );
  const [pinnedInvokerIds, setPinnedInvokerIds] = useState<string[]>([]);
  const [bannedInvokerIds, setBannedInvokerIds] = useState<string[]>([]);

  const allInvokers = useMemo(
    () => [...INVOKERS, ...customInvokers],
    [customInvokers]
  );
  const allTitans = useMemo(
    () => [...TITANS, ...customTitans],
    [customTitans]
  );

  const selectedStageId = useMemo(() => {
    const enc = ENCOUNTERS.find((e) => e.id === selectedEncounterId) ?? ENCOUNTERS[0];
    return selectedStageByEncounter[enc.id] ?? getDefaultStageId(enc);
  }, [selectedEncounterId, selectedStageByEncounter]);

  useEffect(() => {
    try {
      const payload: PersistedState = {
        roster,
        selectedEncounterId,
        selectedStageByEncounter,
        activeElement,
        customInvokers,
        customTitans,
        importedProfile,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore storage quota issues
    }
  }, [
    roster,
    selectedEncounterId,
    selectedStageByEncounter,
    activeElement,
    customInvokers,
    customTitans,
    importedProfile,
  ]);

  // Clear encounter-specific pins/bans & default to today's UTC element when switching encounters
  const selectEncounter = useCallback((encounterId: string) => {
    setSelectedEncounterId(encounterId);
    const enc = ENCOUNTERS.find((e) => e.id === encounterId);
    if (enc?.rotatableElement) {
      setActiveElement(getTodaysBossElement(encounterId));
    }
    setPinnedInvokerIds([]);
    setBannedInvokerIds([]);
  }, []);

  const selectStage = useCallback(
    (stageId: string) => {
      setSelectedStageByEncounter((prev) => ({
        ...prev,
        [selectedEncounterId]: stageId,
      }));
    },
    [selectedEncounterId]
  );

  const resetActiveElementToToday = useCallback(() => {
    setActiveElement(getTodaysBossElement(selectedEncounterId));
  }, [selectedEncounterId]);

  const toggleInvokerOwned = useCallback((id: string) => {
    setRoster((prev) => {
      const existing = prev.invokers[id];
      if (existing?.owned) {
        const next = { ...prev.invokers };
        delete next[id];
        return { ...prev, invokers: next };
      }
      return {
        ...prev,
        invokers: {
          ...prev.invokers,
          [id]: {
            owned: true,
            awakening: existing?.awakening ?? 2,
            builtTier: existing?.builtTier ?? 'mid',
          },
        },
      };
    });
  }, []);

  const updateInvokerState = useCallback(
    (id: string, patch: Partial<OwnedInvokerState>) => {
      setRoster((prev) => {
        const current = prev.invokers[id] ?? {
          owned: true,
          awakening: 0,
          builtTier: 'mid' as BuiltTier,
        };
        return {
          ...prev,
          invokers: {
            ...prev.invokers,
            [id]: { ...current, ...patch, owned: true },
          },
        };
      });
    },
    []
  );

  const toggleTitanOwned = useCallback((id: string) => {
    setRoster((prev) => {
      const existing = prev.titans[id];
      if (existing?.owned) {
        const next = { ...prev.titans };
        delete next[id];
        return { ...prev, titans: next };
      }
      return {
        ...prev,
        titans: {
          ...prev.titans,
          [id]: { owned: true, awakening: existing?.awakening ?? 1 },
        },
      };
    });
  }, []);

  const updateTitanAwakening = useCallback((id: string, awakening: number) => {
    setRoster((prev) => ({
      ...prev,
      titans: {
        ...prev.titans,
        [id]: { owned: true, awakening },
      },
    }));
  }, []);

  const applyPreset = useCallback((preset: PresetName) => {
    setRoster(buildPresetRoster(preset));
    setCustomInvokers([]);
    setCustomTitans([]);
    setImportedProfile(null);
    setSessionShareSlug('');
    setLambSyncMessage(null);
    setPinnedInvokerIds([]);
    setBannedInvokerIds([]);
  }, []);

  const syncFromLambLink = useCallback(async (input: string) => {
    setIsSyncingLamb(true);
    setLambSyncMessage(null);
    try {
      const res = await fetchLambBox(input, INVOKERS, TITANS);
      setCustomInvokers(res.customInvokers);
      setCustomTitans(res.customTitans);
      setRoster(res.roster);
      setImportedProfile(res.profile);
      setSessionShareSlug(res.sessionShareSlug);
      setPinnedInvokerIds([]);
      setBannedInvokerIds([]);
      setLambSyncMessage({
        ok: true,
        text: `Synced ${res.profile.name}'s box: ${res.profile.uniqueInvokers} unique Rare+ Invokers (${res.matchedBaseInvokers} curated + ${res.addedDynamicInvokers} synced) and ${res.profile.uniqueTitans} Titans. Share link is kept in memory only.`,
      });
    } catch (err) {
      setLambSyncMessage({
        ok: false,
        text:
          err instanceof Error
            ? err.message
            : 'Could not import Look At My Box link.',
      });
    } finally {
      setIsSyncingLamb(false);
    }
  }, []);

  const refreshLambLink = useCallback(async () => {
    if (!sessionShareSlug) {
      setLambSyncMessage({
        ok: false,
        text: 'For your privacy, share links are not saved across reloads. Paste your Look At My Box link above to re-sync.',
      });
      return;
    }
    await syncFromLambLink(sessionShareSlug);
  }, [sessionShareSlug, syncFromLambLink]);

  const clearImportedProfile = useCallback(() => {
    setImportedProfile(null);
    setSessionShareSlug('');
    setLambSyncMessage(null);
  }, []);

  const wipeAllLocalData = useCallback(() => {
    try {
      localStorage.removeItem(STORAGE_KEY);
      for (const oldKey of LEGACY_STORAGE_KEYS) {
        localStorage.removeItem(oldKey);
      }
    } catch {
      // Ignore storage removal errors
    }
    setRoster(buildPresetRoster('empty'));
    setCustomInvokers([]);
    setCustomTitans([]);
    setImportedProfile(null);
    setSessionShareSlug('');
    setLambSyncMessage({
      ok: true,
      text: 'All local browser data, synced profile metadata, and roster entries have been permanently cleared.',
    });
    setPinnedInvokerIds([]);
    setBannedInvokerIds([]);
  }, []);

  const markFilteredOwned = useCallback((ids: string[], owned: boolean) => {
    setRoster((prev) => {
      const next = { ...prev.invokers };
      for (const id of ids) {
        if (owned) {
          next[id] = next[id] ?? { owned: true, awakening: 2, builtTier: 'mid' };
        } else {
          delete next[id];
        }
      }
      return { ...prev, invokers: next };
    });
  }, []);

  const togglePin = useCallback((id: string) => {
    setPinnedInvokerIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
    setBannedInvokerIds((prev) => prev.filter((x) => x !== id));
  }, []);

  const toggleBan = useCallback((id: string) => {
    setBannedInvokerIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
    setPinnedInvokerIds((prev) => prev.filter((x) => x !== id));
  }, []);

  const applyBenchSwap = useCallback((replacesId: string, candidateId: string) => {
    setBannedInvokerIds((prev) =>
      prev.includes(replacesId) ? prev : [...prev, replacesId]
    );
    setPinnedInvokerIds((prev) => {
      const withoutOld = prev.filter((x) => x !== replacesId);
      return withoutOld.includes(candidateId)
        ? withoutOld
        : [...withoutOld, candidateId];
    });
  }, []);

  const resetOverrides = useCallback(() => {
    setPinnedInvokerIds([]);
    setBannedInvokerIds([]);
  }, []);

  const importRosterJson = useCallback((rawJson: string): { ok: boolean; message: string } => {
    try {
      const parsed = parseSafeJson(rawJson) as Record<string, unknown> | null;
      // Support either full { invokers: {...}, titans: {...} } or simple { ownedInvokerIds: [...], ownedTitanIds: [...] }
      if (parsed && typeof parsed === 'object') {
        if (Array.isArray(parsed.ownedInvokerIds)) {
          const nextInv: Record<string, OwnedInvokerState> = {};
          for (const id of parsed.ownedInvokerIds) {
            if (typeof id === 'string' && /^[a-zA-Z0-9_-]{1,80}$/.test(id)) {
              nextInv[id] = { owned: true, awakening: 3, builtTier: 'mid' };
            }
          }
          const nextTit: Record<string, OwnedTitanState> = {};
          if (Array.isArray(parsed.ownedTitanIds)) {
            for (const tid of parsed.ownedTitanIds) {
              if (typeof tid === 'string' && /^[a-zA-Z0-9_-]{1,80}$/.test(tid)) {
                nextTit[tid] = { owned: true, awakening: 2 };
              }
            }
          }
          setRoster({ invokers: nextInv, titans: nextTit });
          setPinnedInvokerIds([]);
          setBannedInvokerIds([]);
          return {
            ok: true,
            message: `Imported ${Object.keys(nextInv).length} Invokers and ${Object.keys(nextTit).length} Titans.`,
          };
        }

        const rosterObj = parsed.roster as Record<string, unknown> | undefined;
        const invMap = rosterObj?.invokers ?? parsed.invokers;
        const titMap = rosterObj?.titans ?? parsed.titans ?? {};
        if (invMap && typeof invMap === 'object' && !Array.isArray(invMap)) {
          const validInv: Record<string, OwnedInvokerState> = {};
          for (const [id, val] of Object.entries(invMap)) {
            if (!/^[a-zA-Z0-9_-]{1,80}$/.test(id)) continue;
            if (val && typeof val === 'object') {
              const v = val as Partial<OwnedInvokerState>;
              if (v.owned !== false) {
                validInv[id] = {
                  owned: true,
                  awakening: Math.min(6, Math.max(0, Number(v.awakening ?? 0))),
                  builtTier:
                    v.builtTier === 'unbuilt' || v.builtTier === 'maxed'
                      ? v.builtTier
                      : 'mid',
                };
              }
            }
          }
          const validTit: Record<string, OwnedTitanState> = {};
          if (titMap && typeof titMap === 'object' && !Array.isArray(titMap)) {
            for (const [id, val] of Object.entries(titMap)) {
              if (!/^[a-zA-Z0-9_-]{1,80}$/.test(id)) continue;
              if (val && typeof val === 'object') {
                const v = val as Partial<OwnedTitanState>;
                if (v.owned !== false) {
                  validTit[id] = {
                    owned: true,
                    awakening: Math.min(6, Math.max(0, Number(v.awakening ?? 0))),
                  };
                }
              }
            }
          }
          setRoster({ invokers: validInv, titans: validTit });
          setPinnedInvokerIds([]);
          setBannedInvokerIds([]);
          return {
            ok: true,
            message: `Imported ${Object.keys(validInv).length} Invokers and ${Object.keys(validTit).length} Titans.`,
          };
        }
      }
      return {
        ok: false,
        message:
          'Invalid JSON structure. Expected { "invokers": { ... }, "titans": { ... } } or { "ownedInvokerIds": [...] }.',
      };
    } catch (err) {
      return {
        ok: false,
        message: err instanceof Error ? `JSON parse error: ${err.message}` : 'Invalid JSON',
      };
    }
  }, []);

  const ownedInvokerCount = Object.values(roster.invokers).filter((s) => s.owned).length;
  const ownedTitanCount = Object.values(roster.titans).filter((s) => s.owned).length;

  return {
    roster,
    allInvokers,
    allTitans,
    importedProfile,
    hasSessionShareLink: Boolean(sessionShareSlug),
    isSyncingLamb,
    lambSyncMessage,
    selectedEncounterId,
    selectedStageId,
    selectedStageByEncounter,
    activeElement,
    pinnedInvokerIds,
    bannedInvokerIds,
    ownedInvokerCount,
    ownedTitanCount,
    selectEncounter,
    selectStage,
    setActiveElement,
    resetActiveElementToToday,
    toggleInvokerOwned,
    updateInvokerState,
    toggleTitanOwned,
    updateTitanAwakening,
    applyPreset,
    syncFromLambLink,
    refreshLambLink,
    clearImportedProfile,
    wipeAllLocalData,
    markFilteredOwned,
    togglePin,
    toggleBan,
    applyBenchSwap,
    resetOverrides,
    importRosterJson,
  };
}
