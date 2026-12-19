import { useMemo, useState } from 'react';
import { Check, Filter, Search, Sparkles, Star, Users } from 'lucide-react';
import type {
  BuiltTier,
  Element,
  Invoker,
  InvokerClass,
  InvokerRarity,
  OwnedInvokerState,
  OwnedTitanState,
  Titan,
  UserRoster,
} from '../types/game';
import {
  ELEMENT_BADGE,
  GRADE_BADGE,
  RARITY_BORDER,
  RARITY_TEXT,
  RARITY_TOP_BAR,
} from '../utils/styles';
import { UnitAvatar } from './UnitAvatar';

interface RosterManagerProps {
  invokers: Invoker[];
  titans: Titan[];
  roster: UserRoster;
  onToggleInvoker: (id: string) => void;
  onUpdateInvoker: (id: string, patch: Partial<OwnedInvokerState>) => void;
  onToggleTitan: (id: string) => void;
  onUpdateTitanState: (id: string, patch: Partial<OwnedTitanState>) => void;
  onMarkFilteredOwned: (ids: string[], owned: boolean) => void;
  onContinueToSolver: () => void;
}

const ELEMENTS: Element[] = ['Fire', 'Water', 'Earth', 'Wind', 'Light', 'Dark'];
const CLASSES: InvokerClass[] = [
  'Tank',
  'Melee Attacker',
  'Ranged Attacker',
  'Support',
];
const RARITIES: InvokerRarity[] = ['Legendary', 'Epic', 'Rare'];
const BUILT_TIERS: { value: BuiltTier; label: string }[] = [
  { value: 'unbuilt', label: 'Unbuilt' },
  { value: 'mid', label: 'Mid' },
  { value: 'maxed', label: 'Maxed' },
];

export function RosterManager({
  invokers,
  titans,
  roster,
  onToggleInvoker,
  onUpdateInvoker,
  onToggleTitan,
  onUpdateTitanState,
  onMarkFilteredOwned,
  onContinueToSolver,
}: RosterManagerProps) {
  const [subTab, setSubTab] = useState<'invokers' | 'titans'>('invokers');
  const [search, setSearch] = useState('');
  const [elementFilter, setElementFilter] = useState<Element | 'All'>('All');
  const [classFilter, setClassFilter] = useState<InvokerClass | 'All'>('All');
  const [rarityFilter, setRarityFilter] = useState<InvokerRarity | 'All'>('All');
  const [ownedFilter, setOwnedFilter] = useState<'all' | 'owned' | 'unowned'>('all');

  const filteredInvokers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return invokers
      .filter((inv) => {
        const owned = Boolean(roster.invokers[inv.id]?.owned);
        if (ownedFilter === 'owned' && !owned) return false;
        if (ownedFilter === 'unowned' && owned) return false;
        if (elementFilter !== 'All' && inv.element !== elementFilter) return false;
        if (classFilter !== 'All' && inv.class !== classFilter) return false;
        if (rarityFilter !== 'All' && inv.rarity !== rarityFilter) return false;
        if (q) {
          const hay = `${inv.name} ${inv.title} ${inv.faction} ${inv.tags.join(' ')} ${inv.subRoles.join(' ')} ${(inv.tolerances ?? []).join(' ')}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const sa = roster.invokers[a.id];
        const sb = roster.invokers[b.id];
        const pa = sa?.livePower ?? (sa?.owned ? 1 : 0);
        const pb = sb?.livePower ?? (sb?.owned ? 1 : 0);
        if (pb !== pa) return pb - pa;
        return a.name.localeCompare(b.name);
      });
  }, [
    invokers,
    roster.invokers,
    search,
    elementFilter,
    classFilter,
    rarityFilter,
    ownedFilter,
  ]);

  const filteredTitans = useMemo(() => {
    const q = search.trim().toLowerCase();
    return titans
      .filter((t) => {
        const owned = Boolean(roster.titans[t.id]?.owned);
        if (ownedFilter === 'owned' && !owned) return false;
        if (ownedFilter === 'unowned' && owned) return false;
        if (q) {
          const hay = `${t.name} ${t.title} ${t.faction} ${t.boundPassive} ${t.synergyTags.join(' ')}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const sa = roster.titans[a.id];
        const sb = roster.titans[b.id];
        const pa = sa?.livePower ?? (sa?.owned ? 1 : 0);
        const pb = sb?.livePower ?? (sb?.owned ? 1 : 0);
        if (pb !== pa) return pb - pa;
        return a.name.localeCompare(b.name);
      });
  }, [titans, roster.titans, search, ownedFilter]);

  return (
    <section className="space-y-4">
      {/* Top Sub-Tab & Action Header */}
      <div className="itl-panel-gold flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
        <div>
          <h2 className="font-display text-base font-bold tracking-wide text-[#ffdd6e]">
            Manage Owned Invokers &amp; Titans
          </h2>
          <p className="mt-0.5 text-xs text-[#c7d4e6]">
            Toggle owned units, tune Level, Skill upgrades, Purple Awakening (0–6★), and Build Tier—or paste your Look At My Box link above to auto-sync Levels, Skills, and Tolerances.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex rounded-xl border border-[#20374f] bg-[#090f1b] p-1">
            <button
              type="button"
              onClick={() => setSubTab('invokers')}
              className={`tabular-nums flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                subTab === 'invokers'
                  ? 'bg-[#16273f] text-[#ffdd6e] ring-1 ring-[#d6bb63]/40'
                  : 'text-[#9aabbf] hover:text-white'
              }`}
            >
              <Users className="h-3.5 w-3.5" />
              Invokers ({Object.keys(roster.invokers).length}/{invokers.length})
            </button>
            <button
              type="button"
              onClick={() => setSubTab('titans')}
              className={`tabular-nums flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-bold transition ${
                subTab === 'titans'
                  ? 'bg-[#16273f] text-[#d0c7ff] ring-1 ring-[#8e7cff]/45'
                  : 'text-[#9aabbf] hover:text-white'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              Titans ({Object.keys(roster.titans).length}/{titans.length})
            </button>
          </div>

          <button
            type="button"
            onClick={onContinueToSolver}
            className="itl-btn-gold rounded-xl px-4 py-2 text-xs font-extrabold"
          >
            Build Teams →
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="itl-panel flex flex-wrap items-center gap-2 rounded-2xl p-3">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#9aabbf]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              subTab === 'invokers'
                ? 'Search name, faction, debuff (e.g. Heal Reduction, Ruthos)...'
                : 'Search Titan name, faction, or Bound Passive...'
            }
            className="w-full rounded-xl border border-[#20374f] bg-[#060d1c] py-1.5 pr-3 pl-8 text-xs text-[#f6f6f6] placeholder:text-[#6e829e] focus:border-[#d6bb63] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Filter className="h-3.5 w-3.5 text-[#9aabbf]" />
          {subTab === 'invokers' && (
            <>
              <select
                aria-label="Filter by element"
                value={elementFilter}
                onChange={(e) =>
                  setElementFilter(e.target.value as Element | 'All')
                }
                className="rounded-lg border border-[#20374f] bg-[#060d1c] px-2.5 py-1.5 text-xs text-[#e5e5c7] focus:border-[#d6bb63] focus:outline-none"
              >
                <option value="All">All Elements</option>
                {ELEMENTS.map((el) => (
                  <option key={el} value={el}>
                    {el}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by class"
                value={classFilter}
                onChange={(e) =>
                  setClassFilter(e.target.value as InvokerClass | 'All')
                }
                className="rounded-lg border border-[#20374f] bg-[#060d1c] px-2.5 py-1.5 text-xs text-[#e5e5c7] focus:border-[#d6bb63] focus:outline-none"
              >
                <option value="All">All Classes</option>
                {CLASSES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by rarity"
                value={rarityFilter}
                onChange={(e) =>
                  setRarityFilter(e.target.value as InvokerRarity | 'All')
                }
                className="rounded-lg border border-[#20374f] bg-[#060d1c] px-2.5 py-1.5 text-xs text-[#e5e5c7] focus:border-[#d6bb63] focus:outline-none"
              >
                <option value="All">All Rarities</option>
                {RARITIES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </>
          )}

          <select
            aria-label="Filter by ownership"
            value={ownedFilter}
            onChange={(e) =>
              setOwnedFilter(e.target.value as 'all' | 'owned' | 'unowned')
            }
            className="rounded-lg border border-[#20374f] bg-[#060d1c] px-2.5 py-1.5 text-xs text-[#e5e5c7] focus:border-[#d6bb63] focus:outline-none"
          >
            <option value="all">Owned &amp; Unowned</option>
            <option value="owned">Owned Only</option>
            <option value="unowned">Unowned Only</option>
          </select>

          {subTab === 'invokers' && filteredInvokers.length > 0 && (
            <div className="flex items-center gap-1 border-l border-[#20374f] pl-2">
              <button
                type="button"
                onClick={() =>
                  onMarkFilteredOwned(
                    filteredInvokers.map((i) => i.id),
                    true
                  )
                }
                className="rounded-lg border border-[#7ad36a]/35 bg-[#7ad36a]/12 px-2 py-1 text-[11px] font-bold text-[#9be88d] transition hover:bg-[#7ad36a]/22"
              >
                Own Shown
              </button>
              <button
                type="button"
                onClick={() =>
                  onMarkFilteredOwned(
                    filteredInvokers.map((i) => i.id),
                    false
                  )
                }
                className="rounded-lg border border-[#20374f] bg-[#16273f] px-2 py-1 text-[11px] font-semibold text-[#c7d4e6] transition hover:bg-[#20374f]"
              >
                Uncheck Shown
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Invokers Grid */}
      {subTab === 'invokers' ? (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {filteredInvokers.map((inv) => {
            const state = roster.invokers[inv.id];
            const owned = Boolean(state?.owned);

            return (
              <div
                key={inv.id}
                className={`relative flex flex-col justify-between overflow-clip rounded-2xl border transition ${
                  owned
                    ? `${RARITY_BORDER[inv.rarity]} bg-gradient-to-b from-[#12223b]/95 to-[#0b1322]`
                    : 'border-[#20374f]/70 bg-[#090f1b]/75 opacity-75 hover:opacity-100'
                }`}
              >
                {owned && (
                  <div
                    className={`h-[2px] w-full bg-gradient-to-r ${RARITY_TOP_BAR[inv.rarity]}`}
                    aria-hidden="true"
                  />
                )}
                <div className="flex flex-1 flex-col justify-between p-3.5">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onToggleInvoker(inv.id)}
                        className="flex min-w-0 flex-1 items-start gap-2.5 text-left"
                      >
                        <span
                          className={`mt-3 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${
                            owned
                              ? 'border-[#ffdd6e] bg-[#ffdd6e] text-[#3f291d]'
                              : 'border-[#3b5a8c] bg-[#060d1c] text-transparent'
                          }`}
                        >
                          <Check className="h-3.5 w-3.5 stroke-[3]" />
                        </span>
                        <UnitAvatar
                          src={inv.iconUrl}
                          name={inv.name}
                          rarity={inv.rarity}
                          size="md"
                          levelBadge={
                            owned ? (state?.level ?? state?.liveLevel) : undefined
                          }
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="truncate text-sm font-extrabold text-white">
                              {inv.name}
                            </span>
                            <span
                              className={`rounded border px-1.5 py-0.2 text-[10px] font-extrabold ${GRADE_BADGE[inv.tierGrade]}`}
                            >
                              {inv.tierGrade}
                            </span>
                          </div>
                          <p className="mt-0.5 truncate text-[11px] text-[#9aabbf]">
                            <span className={RARITY_TEXT[inv.rarity]}>
                              {inv.rarity}
                            </span>{' '}
                            • {inv.class} • {inv.faction}
                          </p>
                        </div>
                      </button>

                      <span
                        className={`shrink-0 rounded-md border px-2 py-0.5 text-[10px] font-semibold ${ELEMENT_BADGE[inv.element]}`}
                      >
                        {inv.element}
                      </span>
                    </div>

                    <div className="mt-2.5 flex flex-wrap gap-1">
                      <span className="rounded bg-[#16273f] px-1.5 py-0.5 text-[10px] font-bold text-[#ffdd6e]">
                        {inv.primaryScaling}
                      </span>
                      {owned && state?.livePower != null && state.livePower > 0 && (
                        <span className="tabular-nums rounded bg-[#7ad36a]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#9be88d]">
                          {(state.livePower / 1000).toFixed(1)}K Pwr
                        </span>
                      )}
                      {inv.tolerances && inv.tolerances.length > 0 && (
                        <span className="rounded bg-[#59c3c9]/15 px-1.5 py-0.5 text-[10px] font-semibold text-[#8ce8ed] ring-1 ring-[#59c3c9]/25">
                          Tol: {inv.tolerances.join(', ')}
                        </span>
                      )}
                      {inv.tags.slice(0, 3).map((tag) => (
                        <span
                          key={tag}
                          className="rounded bg-[#090f1b]/90 px-1.5 py-0.5 text-[10px] text-[#c7d4e6] ring-1 ring-[#20374f]/80"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>

                  {owned && state && (
                    <div className="mt-3 space-y-2 border-t border-[#94aad2]/14 pt-2.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div
                          className="flex items-center gap-0.5"
                          aria-label={`Awakening stars for ${inv.name}`}
                        >
                          {[1, 2, 3, 4, 5, 6].map((star) => {
                            const active = star <= state.awakening;
                            return (
                              <button
                                key={star}
                                type="button"
                                title={`Set Awakening to ${
                                  star === state.awakening ? star - 1 : star
                                }★`}
                                onClick={() =>
                                  onUpdateInvoker(inv.id, {
                                    awakening:
                                      star === state.awakening ? star - 1 : star,
                                  })
                                }
                                className="p-0.5 transition hover:scale-110"
                              >
                                <Star
                                  className={`h-3.5 w-3.5 ${
                                    active
                                      ? 'fill-[#d75cfb] text-[#e69bff]'
                                      : 'text-[#20374f] hover:text-[#3b5a8c]'
                                  }`}
                                />
                              </button>
                            );
                          })}
                          <span className="tabular-nums ml-1 text-[10px] font-bold text-[#d0c7ff]">
                            {state.awakening}★
                          </span>
                        </div>

                        <div className="flex rounded-lg border border-[#20374f] bg-[#060d1c] p-0.5">
                          {BUILT_TIERS.map((bt) => (
                            <button
                              key={bt.value}
                              type="button"
                              onClick={() =>
                                onUpdateInvoker(inv.id, { builtTier: bt.value })
                              }
                              className={`rounded-md px-2 py-0.5 text-[10px] font-bold transition ${
                                state.builtTier === bt.value
                                  ? bt.value === 'maxed'
                                    ? 'bg-[#7ad36a]/22 text-[#9be88d]'
                                    : bt.value === 'mid'
                                    ? 'bg-[#34adef]/22 text-[#7fd3ff]'
                                    : 'bg-[#20374f] text-[#e5e5c7]'
                                  : 'text-[#6e829e] hover:text-[#c7d4e6]'
                              }`}
                            >
                              {bt.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="tabular-nums flex flex-wrap items-center justify-between gap-2 text-[10px]">
                        <label className="flex items-center gap-1.5 text-[#9aabbf]">
                          <span className="font-semibold">Lv</span>
                          <input
                            type="number"
                            min={1}
                            max={60}
                            aria-label={`${inv.name} level`}
                            value={state.level ?? state.liveLevel ?? 45}
                            onChange={(e) => {
                              const n = Math.min(
                                60,
                                Math.max(1, Number(e.target.value) || 1)
                              );
                              onUpdateInvoker(inv.id, { level: n });
                            }}
                            className="w-12 rounded-md border border-[#20374f] bg-[#060d1c] px-1.5 py-0.5 text-center font-bold text-white focus:border-[#d6bb63] focus:outline-none"
                          />
                        </label>

                        <label className="flex items-center gap-1.5 text-[#9aabbf]">
                          <span className="font-semibold">Skills</span>
                          <select
                            aria-label={`${inv.name} average skill level`}
                            value={Math.min(
                              6,
                              Math.max(
                                0,
                                Math.round((state.combatSkillLevel ?? 15) / 5)
                              )
                            )}
                            onChange={(e) => {
                              const avg = Number(e.target.value);
                              onUpdateInvoker(inv.id, {
                                combatSkillLevel: avg * 5,
                                combatSkillMax: 30,
                              });
                            }}
                            className="rounded-md border border-[#20374f] bg-[#060d1c] px-1.5 py-0.5 font-bold text-[#8ce8ed] focus:border-[#d6bb63] focus:outline-none"
                          >
                            {[0, 1, 2, 3, 4, 5, 6].map((avg) => (
                              <option key={avg} value={avg}>
                                Avg {avg}/6 ({avg * 5}/30)
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Titans Grid */
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {filteredTitans.map((titan) => {
            const state = roster.titans[titan.id];
            const owned = Boolean(state?.owned);

            return (
              <div
                key={titan.id}
                className={`relative flex flex-col justify-between overflow-clip rounded-2xl border transition ${
                  owned
                    ? `${RARITY_BORDER[titan.rarity]} bg-gradient-to-b from-[#171c3d]/95 to-[#0b1322]`
                    : 'border-[#20374f]/70 bg-[#090f1b]/75 opacity-75 hover:opacity-100'
                }`}
              >
                {owned && (
                  <div
                    className={`h-[2px] w-full bg-gradient-to-r ${RARITY_TOP_BAR[titan.rarity]}`}
                    aria-hidden="true"
                  />
                )}
                <div className="flex flex-1 flex-col justify-between p-3.5">
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onToggleTitan(titan.id)}
                        className="flex min-w-0 flex-1 items-start gap-2.5 text-left"
                      >
                        <span
                          className={`mt-3 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${
                            owned
                              ? 'border-[#d75cfb] bg-[#8e7cff] text-white'
                              : 'border-[#3b5a8c] bg-[#060d1c] text-transparent'
                          }`}
                        >
                          <Check className="h-3.5 w-3.5 stroke-[3]" />
                        </span>
                        <UnitAvatar
                          src={titan.iconUrl}
                          name={titan.name}
                          rarity={titan.rarity}
                          size="md"
                          levelBadge={
                            owned ? (state?.level ?? state?.liveLevel) : undefined
                          }
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="truncate text-sm font-extrabold text-white">
                              {titan.name}
                            </span>
                            <span
                              className={`rounded border px-1.5 py-0.2 text-[10px] font-extrabold ${GRADE_BADGE[titan.tierGrade]}`}
                            >
                              {titan.tierGrade}
                            </span>
                          </div>
                          <p className="mt-0.5 truncate text-[11px] text-[#9aabbf]">
                            <span className={RARITY_TEXT[titan.rarity]}>
                              {titan.rarity}
                            </span>{' '}
                            • {titan.archetype} • {titan.faction}
                          </p>
                        </div>
                      </button>
                      <span className="shrink-0 rounded-md border border-[#d6bb63]/45 bg-[#ffdd6e]/12 px-2 py-0.5 text-[10px] font-bold text-[#ffdd6e]">
                        {titan.boundPassive}
                      </span>
                    </div>

                    <p className="mt-2.5 text-[11px] text-[#d5deee]">
                      {titan.bondBonusSummary}
                    </p>

                    <div className="mt-2 flex flex-wrap gap-1">
                      {titan.synergyTags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded bg-[#8e7cff]/15 px-1.5 py-0.5 text-[10px] font-medium text-[#d0c7ff] ring-1 ring-[#8e7cff]/25"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>

                  {owned && state && (
                    <div className="mt-3 space-y-2 border-t border-[#94aad2]/14 pt-2.5">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] text-[#9aabbf]">
                          Best Bond:{' '}
                          <strong className="capitalize text-[#e5e5c7]">
                            {titan.recommendedBondTarget}
                          </strong>
                        </span>
                        <div className="flex items-center gap-0.5">
                          {[1, 2, 3, 4, 5, 6].map((star) => (
                            <button
                              key={star}
                              type="button"
                              onClick={() =>
                                onUpdateTitanState(titan.id, {
                                  awakening:
                                    star === state.awakening ? star - 1 : star,
                                })
                              }
                              className="p-0.5 transition hover:scale-110"
                            >
                              <Star
                                className={`h-3.5 w-3.5 ${
                                  star <= state.awakening
                                    ? 'fill-[#d75cfb] text-[#e69bff]'
                                    : 'text-[#20374f] hover:text-[#3b5a8c]'
                                }`}
                              />
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="tabular-nums flex flex-wrap items-center justify-between gap-1.5 text-[10px]">
                        <label className="flex items-center gap-1 text-[#9aabbf]">
                          <span className="font-semibold">Lv</span>
                          <input
                            type="number"
                            min={1}
                            max={60}
                            aria-label={`${titan.name} level`}
                            value={state.level ?? state.liveLevel ?? 35}
                            onChange={(e) => {
                              const n = Math.min(
                                60,
                                Math.max(1, Number(e.target.value) || 1)
                              );
                              onUpdateTitanState(titan.id, { level: n });
                            }}
                            className="w-12 rounded-md border border-[#20374f] bg-[#060d1c] px-1.5 py-0.5 text-center font-bold text-white focus:border-[#d6bb63] focus:outline-none"
                          />
                        </label>

                        <label className="flex items-center gap-1 text-[#9aabbf]">
                          <span className="font-semibold">Sk</span>
                          <select
                            aria-label={`${titan.name} average skill level`}
                            value={Math.min(
                              5,
                              Math.max(0, Math.round((state.skillLevel ?? 8) / 4))
                            )}
                            onChange={(e) => {
                              const avg = Number(e.target.value);
                              onUpdateTitanState(titan.id, {
                                skillLevel: avg * 4,
                                skillMax: 20,
                              });
                            }}
                            className="rounded-md border border-[#20374f] bg-[#060d1c] px-1.5 py-0.5 font-bold text-[#8ce8ed] focus:border-[#d6bb63] focus:outline-none"
                          >
                            {[0, 1, 2, 3, 4, 5].map((avg) => (
                              <option key={avg} value={avg}>
                                {avg}/5 ({avg * 4}/20)
                              </option>
                            ))}
                          </select>
                        </label>

                        <label className="flex items-center gap-1 text-[#9aabbf]">
                          <span className="font-semibold">Emp</span>
                          <select
                            aria-label={`${titan.name} empowerment`}
                            value={state.empowerment ?? 0}
                            onChange={(e) =>
                              onUpdateTitanState(titan.id, {
                                empowerment: Number(e.target.value),
                              })
                            }
                            className="rounded-md border border-[#20374f] bg-[#060d1c] px-1.5 py-0.5 font-bold text-[#ffdd6e] focus:border-[#d6bb63] focus:outline-none"
                          >
                            {[0, 1, 2, 3, 4, 5, 6].map((emp) => (
                              <option key={emp} value={emp}>
                                +{emp}
                              </option>
                            ))}
                          </select>
                        </label>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
