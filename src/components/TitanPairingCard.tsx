import { Ban, Link2, Sparkles, Star } from 'lucide-react';
import type { TitanRecommendation } from '../types/game';
import { ELEMENT_BADGE, GRADE_BADGE, RARITY_TEXT } from '../utils/styles';
import { UnitAvatar } from './UnitAvatar';

interface TitanPairingCardProps {
  recommendation: TitanRecommendation | null;
  pairings: TitanRecommendation[];
  bannedTitanCount?: number;
  onBanTitan: (id: string) => void;
  onResetTitanBans?: () => void;
  onOpenRoster: () => void;
}

export function TitanPairingCard({
  recommendation,
  pairings,
  bannedTitanCount = 0,
  onBanTitan,
  onResetTitanBans,
  onOpenRoster,
}: TitanPairingCardProps) {
  if (!recommendation) {
    return (
      <div className="itl-panel flex flex-col items-start justify-between gap-3 rounded-2xl border-dashed p-4 sm:flex-row sm:items-center">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#8e7cff]/15 text-[#c2b8ff]">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-white">
              {bannedTitanCount > 0
                ? 'All Compatible Owned Titans Are Excluded'
                : "No Compatible Owned Titans for This Squad's Factions"}
            </h3>
            <p className="text-xs text-[#9aabbf]">
              {bannedTitanCount > 0
                ? 'Un-exclude one or more Titans above (or click Reset) to re-enable Titan pairings for this fight.'
                : (
                  <>
                    Titans bond strictly to Invokers of their own faction (except universal Dragon{' '}
                    <strong className="text-[#e5e5c7]">Litria</strong>). Add matching-faction Titans or Litria in My Roster.
                  </>
                )}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {bannedTitanCount > 0 && onResetTitanBans && (
            <button
              type="button"
              onClick={onResetTitanBans}
              className="rounded-xl border border-[#f05d56]/45 bg-[#f05d56]/15 px-3 py-1.5 text-xs font-bold text-[#ff9b96] transition hover:bg-[#f05d56]/25"
            >
              Restore Excluded
            </button>
          )}
          <button
            type="button"
            onClick={onOpenRoster}
            className="itl-btn-gold shrink-0 rounded-xl px-3 py-1.5 text-xs font-extrabold"
          >
            Manage Titans
          </button>
        </div>
      </div>
    );
  }

  const { titan, state } = recommendation;
  const secondaryPairings = pairings.filter((p) => !p.isPrimaryInvocation);

  return (
    <section className="relative overflow-clip rounded-2xl border border-[#8e7cff]/40 bg-gradient-to-br from-[#1d1c44]/75 via-[#0e1a2c] to-[#0b1322] p-4 shadow-[0_12px_32px_rgba(0,0,0,0.45)]">
      {/* Primary Invocation Header */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <UnitAvatar
            src={titan.iconUrl}
            name={titan.name}
            rarity={titan.rarity}
            size="lg"
            levelBadge={state.level ?? state.liveLevel}
          />
          <div>
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#ffdd6e]">
                Primary Invokation Titan
              </span>
              <span
                className={`rounded border px-1.5 py-0.2 text-[10px] font-extrabold ${GRADE_BADGE[titan.tierGrade]}`}
              >
                {titan.tierGrade}
              </span>
              <span className="rounded border border-[#8e7cff]/45 bg-[#8e7cff]/15 px-1.5 py-0.2 text-[10px] font-semibold text-[#d0c7ff]">
                {titan.universal ? 'Universal Dragon' : `${titan.faction} Only`}
              </span>
              <span className="rounded border border-[#d6bb63]/45 bg-[#ffdd6e]/12 px-1.5 py-0.2 text-[10px] font-semibold text-[#ffe89a]">
                {titan.boundPassive}
              </span>
            </div>

            <div className="mt-1 flex flex-wrap items-center gap-2">
              <h3 className="font-display text-base font-bold text-[#f6f6f6]">
                {titan.name}
                <span className="font-sans ml-1.5 text-xs font-normal text-[#9aabbf]">
                  — {titan.title}
                </span>
              </h3>
              <span className={`text-xs font-bold ${RARITY_TEXT[titan.rarity]}`}>
                {titan.rarity}
              </span>
              <span className="tabular-nums inline-flex items-center gap-0.5 rounded bg-[#8e7cff]/18 px-1.5 py-0.5 text-[10px] font-bold text-[#d0c7ff]">
                <Star className="h-2.5 w-2.5 fill-[#d75cfb] text-[#d75cfb]" />
                {state.awakening}★
              </span>
              {(state.level ?? state.liveLevel) != null && (
                <span className="tabular-nums rounded bg-[#16273f] px-1.5 py-0.5 text-[10px] font-bold text-[#8ce8ed] ring-1 ring-[#59c3c9]/25">
                  Lv {state.level ?? state.liveLevel}
                </span>
              )}
              {state.skillLevel != null && (
                <span className="tabular-nums rounded bg-[#16273f] px-1.5 py-0.5 text-[10px] font-bold text-[#e5e5c7] ring-1 ring-[#d6bb63]/25">
                  Sk {state.skillLevel}/{state.skillMax ?? 20}
                </span>
              )}
              {state.empowerment != null && state.empowerment > 0 && (
                <span className="tabular-nums rounded bg-[#ffdd6e]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#ffdd6e]">
                  Emp +{state.empowerment}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2 rounded-xl border border-[#d6bb63]/40 bg-[#090f1b]/85 px-3 py-2">
            <Link2 className="h-4 w-4 text-[#ffdd6e]" />
            <div>
              <div className="text-[9px] font-bold uppercase tracking-wider text-[#d6bb63]">
                Bonded Bearer ({recommendation.bondedToInvokerFaction})
              </div>
              <div className="mt-0.5 flex items-center gap-1.5 text-xs font-bold text-white">
                <span>{recommendation.bondedToInvokerName}</span>
                <span
                  className={`rounded border px-1.5 py-0.2 text-[9px] font-semibold ${ELEMENT_BADGE[recommendation.inheritedElement]}`}
                >
                  Inherits {recommendation.inheritedElement}
                </span>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onBanTitan(titan.id)}
            title={`Exclude ${titan.name} from this fight & recompute`}
            aria-label={`Exclude Titan ${titan.name}`}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#20374f] bg-[#090f1b]/85 text-[#9aabbf] transition hover:border-[#f05d56]/55 hover:bg-[#f05d56]/15 hover:text-[#ff9b96]"
          >
            <Ban className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Primary Details */}
      <div className="mt-3.5 grid grid-cols-1 gap-2.5 text-xs md:grid-cols-2">
        <div className="rounded-xl border border-[#94aad2]/16 bg-[#090f1b]/75 p-3">
          <div className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#d6bb63]">
            Bond Stat Inheritance &amp; Passive
          </div>
          <p className="mt-1 text-[#f6f6f6]">{titan.bondBonusSummary}</p>
          <p className="mt-1 text-[11px] text-[#9aabbf]">{titan.manaSummary}</p>
        </div>
        <div className="rounded-xl border border-[#94aad2]/16 bg-[#090f1b]/75 p-3">
          <div className="tabular-nums text-[10px] font-bold uppercase tracking-[0.12em] text-[#59c3c9]">
            Why Paired With {recommendation.bondedToInvokerName} (+{recommendation.score} pts)
          </div>
          <ul className="mt-1 space-y-1 text-[#d5deee]">
            {recommendation.reasons.map((r) => (
              <li key={r} className="flex items-center gap-1.5 text-[11px]">
                <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#ffdd6e]" />
                {r}
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Secondary Squad Passive Bonds */}
      {secondaryPairings.length > 0 && (
        <div className="mt-3.5 border-t border-[#94aad2]/16 pt-3">
          <div className="mb-2 text-[10px] font-bold uppercase tracking-[0.14em] text-[#d6bb63]">
            Squad Passive Titan Bonds (Faction-Matched Across Team)
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {secondaryPairings.map((pair) => (
              <div
                key={`${pair.titan.id}-${pair.bondedToInvokerId}`}
                className="flex items-center gap-2.5 rounded-xl border border-[#20374f] bg-[#090f1b]/80 p-2.5"
              >
                <UnitAvatar
                  src={pair.titan.iconUrl}
                  name={pair.titan.name}
                  rarity={pair.titan.rarity}
                  size="sm"
                  levelBadge={pair.state.level ?? pair.state.liveLevel}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="truncate text-xs font-bold text-white">
                      {pair.titan.name}
                    </span>
                    <div className="flex shrink-0 items-center gap-1">
                      <span className="rounded bg-[#ffdd6e]/14 px-1.5 py-0.5 text-[9px] font-bold text-[#ffdd6e]">
                        {pair.titan.boundPassive}
                      </span>
                      <button
                        type="button"
                        onClick={() => onBanTitan(pair.titan.id)}
                        title={`Exclude ${pair.titan.name} from this fight & recompute`}
                        aria-label={`Exclude Titan ${pair.titan.name}`}
                        className="rounded-md border border-[#20374f] bg-[#0b1322] p-1 text-[#9aabbf] transition hover:border-[#f05d56]/55 hover:bg-[#f05d56]/15 hover:text-[#ff9b96]"
                      >
                        <Ban className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                  <div className="truncate text-[11px] text-[#e5e5c7]">
                    → <strong className="text-white">{pair.bondedToInvokerName}</strong>{' '}
                    <span className="text-[#9aabbf]">({pair.bondedToInvokerFaction})</span>
                  </div>
                  <div className="tabular-nums truncate text-[10px] text-[#9aabbf]">
                    {[
                      (pair.state.level ?? pair.state.liveLevel) != null
                        ? `Lv ${pair.state.level ?? pair.state.liveLevel}`
                        : null,
                      pair.state.skillLevel != null
                        ? `Sk ${pair.state.skillLevel}/${pair.state.skillMax ?? 20}`
                        : null,
                      pair.state.empowerment && pair.state.empowerment > 0
                        ? `Emp +${pair.state.empowerment}`
                        : null,
                    ]
                      .filter(Boolean)
                      .join(' • ') ||
                      pair.reasons[1] ||
                      pair.reasons[0]}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
