import { ArrowLeftRight, Star } from 'lucide-react';
import type { BackupSwap } from '../types/game';
import { ELEMENT_BADGE, GRADE_BADGE, RARITY_TEXT } from '../utils/styles';
import { UnitAvatar } from './UnitAvatar';

interface BackupBenchProps {
  swaps: BackupSwap[];
  onApplySwap: (replacesId: string, candidateId: string) => void;
}

export function BackupBench({ swaps, onApplySwap }: BackupBenchProps) {
  if (swaps.length === 0) return null;

  return (
    <section className="itl-panel rounded-2xl p-4">
      <div className="mb-3">
        <h3 className="text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#59c3c9]">
          Backup Bench — Alternative Swaps
        </h3>
        <p className="mt-0.5 text-[11px] text-[#9aabbf]">
          Swap an alternate element or built hero from your box to re-score instantly.
        </p>
      </div>

      <div className="space-y-2.5">
        {swaps.map((swap) => (
          <div
            key={`${swap.replacesInvokerId}-${swap.candidate.id}`}
            className="flex flex-col justify-between gap-2.5 rounded-xl border border-[#20374f] bg-[#090f1b]/80 p-3 sm:flex-row sm:items-center"
          >
            <div className="flex min-w-0 items-start gap-2.5">
              <UnitAvatar
                src={swap.candidate.iconUrl}
                name={swap.candidate.name}
                rarity={swap.candidate.rarity}
                size="sm"
                levelBadge={swap.candidateState.liveLevel}
              />
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="text-xs font-extrabold text-white">
                    {swap.candidate.name}
                  </span>
                  <span
                    className={`rounded border px-1 py-0.2 text-[9px] font-extrabold ${GRADE_BADGE[swap.candidate.tierGrade]}`}
                  >
                    {swap.candidate.tierGrade}
                  </span>
                  <span
                    className={`rounded border px-1 py-0.2 text-[9px] font-semibold ${ELEMENT_BADGE[swap.candidate.element]}`}
                  >
                    {swap.candidate.element}
                  </span>
                  <span className="tabular-nums inline-flex items-center gap-0.5 rounded bg-[#8e7cff]/18 px-1 py-0.2 text-[9px] font-bold text-[#d0c7ff]">
                    <Star className="h-2.5 w-2.5 fill-[#d75cfb] text-[#d75cfb]" />
                    {swap.candidateState.awakening}★
                  </span>
                  <span
                    className={`text-[9px] font-bold uppercase ${RARITY_TEXT[swap.candidate.rarity]}`}
                  >
                    {swap.candidateState.builtTier}
                  </span>
                </div>
                <p className="text-[11px] leading-snug text-[#c7d4e6]">
                  Replaces{' '}
                  <strong className="text-[#ffdd6e]">
                    {swap.replacesInvokerName}
                  </strong>{' '}
                  — {swap.reason}
                </p>
                <div className="tabular-nums text-[10px] text-[#9aabbf]">
                  Score Delta:{' '}
                  <span
                    className={`font-bold ${
                      swap.scoreDelta >= 0 ? 'text-[#7ad36a]' : 'text-[#ffdd6e]'
                    }`}
                  >
                    {swap.scoreDelta >= 0 ? `+${swap.scoreDelta}` : swap.scoreDelta}{' '}
                    pts
                  </span>{' '}
                  (Total {swap.newTotalScore})
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                onApplySwap(swap.replacesInvokerId, swap.candidate.id)
              }
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg border border-[#59c3c9]/45 bg-[#59c3c9]/12 px-2.5 py-1.5 text-[11px] font-bold text-[#8ce8ed] transition hover:bg-[#59c3c9]/22"
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
              Swap
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}
