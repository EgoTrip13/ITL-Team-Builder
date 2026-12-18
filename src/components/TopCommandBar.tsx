import { useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Link2,
  Loader2,
  Menu,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import type { Encounter, ExtendedElement } from '../types/game';
import { ELEMENT_BADGE } from '../utils/styles';

interface TopCommandBarProps {
  activeTab: 'optimizer' | 'roster';
  encounter: Encounter;
  stageLabel?: string;
  activeElement: ExtendedElement;
  isSyncing: boolean;
  syncMessage: { ok: boolean; text: string } | null;
  onSyncLink: (input: string) => Promise<void>;
  onOpenMobileMenu: () => void;
}

export function TopCommandBar({
  activeTab,
  encounter,
  stageLabel,
  activeElement,
  isSyncing,
  syncMessage,
  onSyncLink,
  onOpenMobileMenu,
}: TopCommandBarProps) {
  const [linkInput, setLinkInput] = useState('');

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const submitted = linkInput.trim();
    if (!submitted || isSyncing) return;
    await onSyncLink(submitted);
    // Clear the capability URL from the input immediately after submission
    setLinkInput('');
  };

  return (
    <header className="sticky top-0 z-30 border-b border-[#94aad2]/16 bg-[#090f1b]/92 backdrop-blur-md">
      <div className="mx-auto max-w-[1440px] px-4 py-3 sm:px-6">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          {/* Left: Mobile Trigger + Active Encounter / View Title */}
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={onOpenMobileMenu}
              aria-label="Open encounters menu"
              className="rounded-xl border border-[#20374f] bg-[#0e1a2c] p-2 text-[#ffdd6e] hover:border-[#d6bb63]/60 lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>

            <div className="min-w-0">
              {activeTab === 'roster' ? (
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="font-display text-lg font-bold tracking-wide text-[#ffdd6e] sm:text-xl">
                    MY ROSTER BOX
                  </h1>
                  <span className="rounded-md border border-[#3b5a8c]/50 bg-[#16273f] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#e5e5c7]">
                    Invokers &amp; Titans
                  </span>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="font-display truncate text-lg font-bold tracking-wide text-[#f6f6f6] sm:text-xl">
                    {encounter.name}
                  </h1>
                  {stageLabel && (
                    <span className="rounded-md border border-[#d6bb63]/45 bg-[#ffdd6e]/12 px-2 py-0.5 text-[11px] font-bold text-[#ffdd6e]">
                      {stageLabel}
                    </span>
                  )}
                  <span
                    className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${ELEMENT_BADGE[activeElement]}`}
                  >
                    {activeElement}
                  </span>
                  {encounter.immunities.map((imm) => (
                    <span
                      key={imm}
                      className="hidden items-center gap-1 rounded-md border border-[#f05d56]/40 bg-[#f05d56]/12 px-2 py-0.5 text-[10px] font-semibold text-[#ff9b96] sm:inline-flex"
                    >
                      <ShieldAlert className="h-3 w-3" />
                      Immune: {imm}
                    </span>
                  ))}
                  {encounter.corruptions?.map((cor) => (
                    <span
                      key={cor}
                      className="hidden rounded-md border border-[#8e7cff]/35 bg-[#8e7cff]/12 px-2 py-0.5 text-[10px] font-medium text-[#c8bdff] md:inline-block"
                    >
                      {cor}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right: Inline Look At My Box Link Sync */}
          <form
            onSubmit={handleSubmit}
            className="flex w-full items-center gap-2 xl:w-auto xl:min-w-[440px]"
          >
            <div className="relative flex-1">
              <Link2 className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#d6bb63]" />
              <input
                type="text"
                autoComplete="off"
                spellCheck={false}
                value={linkInput}
                onChange={(e) => setLinkInput(e.target.value)}
                placeholder="Paste Look At My Box link (invokers.com/lamb/?b=...)"
                aria-label="Look At My Box share link"
                className="w-full rounded-xl border border-[#20374f] bg-[#060d1c]/90 py-1.5 pr-3 pl-8 text-xs text-[#f6f6f6] placeholder:text-[#6e829e] transition focus:border-[#d6bb63] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={isSyncing || !linkInput.trim()}
              className="itl-btn-gold inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-extrabold tracking-wide"
            >
              {isSyncing ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  Syncing…
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5" />
                  Import Box
                </>
              )}
            </button>
          </form>
        </div>

        {/* Live Sync Status Strip */}
        {syncMessage && (
          <div
            className={`mt-2 flex items-center gap-1.5 text-[11px] font-medium ${
              syncMessage.ok ? 'text-[#7ad36a]' : 'text-[#f05d56]'
            }`}
          >
            {syncMessage.ok && <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />}
            <span>{syncMessage.text}</span>
          </div>
        )}
      </div>
    </header>
  );
}
