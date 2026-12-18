import { CheckCircle2, Lock, ShieldCheck, Trash2 } from 'lucide-react';
import { ModalDialog } from './ModalDialog';

interface PrivacyModalProps {
  open: boolean;
  onClose: () => void;
  hasSyncedProfile: boolean;
  hasSessionShareLink: boolean;
  onWipeLocalData: () => void;
}

export function PrivacyModal({
  open,
  onClose,
  hasSyncedProfile,
  hasSessionShareLink,
  onWipeLocalData,
}: PrivacyModalProps) {
  const handleWipe = () => {
    onWipeLocalData();
    onClose();
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="Privacy & Data Protection"
      subtitle="Zero accounts, zero tracking, and client-side team computation."
      maxWidthClass="max-w-xl"
    >
      <div className="space-y-4 text-xs text-[#d5deee]">
        <div className="rounded-xl border border-[#7ad36a]/35 bg-[#7ad36a]/10 p-3.5">
          <div className="flex items-center gap-2 font-bold text-[#9be88d]">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            Privacy-First Architecture
          </div>
          <ul className="mt-2 space-y-1.5 text-[11px] leading-relaxed text-[#e5e5c7]">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#7ad36a]" />
              <span>
                <strong>100% Client-Side Computation:</strong> Your roster and team combinations are scored locally in a browser Web Worker—no database, no user accounts, no analytics, and no cookies.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#7ad36a]" />
              <span>
                <strong>Share Links Stay in Memory Only:</strong> Your &ldquo;Look At My Box&rdquo; share URL is never saved to <code className="rounded bg-[#090f1b] px-1 text-[#ffdd6e]">localStorage</code>, browser history, or JSON exports, and is cleared automatically when you close this tab.
              </span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#7ad36a]" />
              <span>
                <strong>Minimized Proxy &amp; Zero Third-Party Trackers:</strong> When syncing a box link, the proxy strips visitor headers, sets <code className="rounded bg-[#090f1b] px-1 text-[#ffdd6e]">Cache-Control: no-store</code>, and drops sensitive fields (<code className="rounded bg-[#090f1b] px-1">playerId</code>, <code className="rounded bg-[#090f1b] px-1">wallet</code>, <code className="rounded bg-[#090f1b] px-1">startDate</code>) before returning roster data.
              </span>
            </li>
          </ul>
        </div>

        <div className="rounded-xl border border-[#20374f] bg-[#090f1b]/80 p-3.5">
          <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[#d6bb63]">
            <Lock className="h-3.5 w-3.5" />
            Current Browser Storage Status
          </div>
          <div className="mt-2 space-y-1 text-[11px] text-[#c7d4e6]">
            <div>
              Synced display profile in browser:{' '}
              <strong className="text-white">
                {hasSyncedProfile ? 'Present (stored locally)' : 'None'}
              </strong>
            </div>
            <div>
              Active share link token:{' '}
              <strong className="text-white">
                {hasSessionShareLink
                  ? 'Volatile RAM only (clears on tab close)'
                  : 'Not held'}
              </strong>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#f05d56]/40 bg-[#f05d56]/10 p-3.5">
          <div className="max-w-sm">
            <div className="font-bold text-[#ff9b96]">
              Using a Shared Computer?
            </div>
            <p className="mt-0.5 text-[11px] text-[#d5deee]">
              Permanently remove your saved roster, display profile, and session state from this browser.
            </p>
          </div>
          <button
            type="button"
            onClick={handleWipe}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#f05d56]/60 bg-[#f05d56]/20 px-3.5 py-2 text-xs font-extrabold text-[#ffb4b0] transition hover:bg-[#f05d56]/30 hover:text-white"
          >
            <Trash2 className="h-3.5 w-3.5" />
            Wipe All Local Data
          </button>
        </div>
      </div>
    </ModalDialog>
  );
}
