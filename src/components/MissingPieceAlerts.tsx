import { AlertCircle, AlertTriangle, PlusCircle } from 'lucide-react';
import type { InvokerRarity, MissingPieceAlert } from '../types/game';
import { RARITY_TEXT } from '../utils/styles';
import { UnitAvatar } from './UnitAvatar';

interface MissingPieceAlertsProps {
  alerts: MissingPieceAlert[];
  onQuickOwnInvoker: (id: string) => void;
}

export function MissingPieceAlerts({
  alerts,
  onQuickOwnInvoker,
}: MissingPieceAlertsProps) {
  if (alerts.length === 0) return null;

  return (
    <section className="itl-panel rounded-2xl p-4">
      <h3 className="mb-2.5 text-[11px] font-extrabold uppercase tracking-[0.14em] text-[#ffdd6e]">
        &ldquo;Missing Piece&rdquo; Alerts
      </h3>
      <div className="space-y-2.5">
        {alerts.map((alert) => {
          const isCritical = alert.severity === 'critical';
          return (
            <div
              key={alert.id}
              className={`rounded-xl border p-3 ${
                isCritical
                  ? 'border-[#f05d56]/45 bg-[#f05d56]/10'
                  : 'border-[#d6bb63]/40 bg-[#ffdd6e]/8'
              }`}
            >
              <div className="flex items-start gap-2.5">
                {isCritical ? (
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#f05d56]" />
                ) : (
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#ffdd6e]" />
                )}
                <div className="min-w-0 flex-1">
                  <h4
                    className={`text-xs font-bold ${
                      isCritical ? 'text-[#ff9b96]' : 'text-[#ffe89a]'
                    }`}
                  >
                    {alert.title}
                  </h4>
                  <p className="mt-0.5 text-[11px] leading-relaxed text-[#d5deee]">
                    {alert.explanation}
                  </p>

                  {alert.suggestedInvokers.length > 0 && (
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] font-bold uppercase tracking-wide text-[#9aabbf]">
                        Fixes Gap:
                      </span>
                      {alert.suggestedInvokers.map((sug) => (
                        <div
                          key={sug.id}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-[#20374f] bg-[#0b1322] px-2 py-1 text-[11px]"
                        >
                          <UnitAvatar
                            src={`/icons/invokers/${sug.id}.webp`}
                            name={sug.name}
                            rarity={sug.rarity as InvokerRarity}
                            size="xs"
                          />
                          <span className="font-bold text-white">{sug.name}</span>
                          <span
                            className={`text-[10px] ${RARITY_TEXT[sug.rarity]}`}
                          >
                            {sug.acquisition}
                          </span>
                          {!sug.ownedByUser && (
                            <button
                              type="button"
                              onClick={() => onQuickOwnInvoker(sug.id)}
                              title={`Add ${sug.name} to owned roster to preview team`}
                              className="inline-flex items-center gap-0.5 rounded bg-[#7ad36a]/18 px-1.5 py-0.5 text-[10px] font-bold text-[#9be88d] transition hover:bg-[#7ad36a]/28"
                            >
                              <PlusCircle className="h-2.5 w-2.5" />
                              Try
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
