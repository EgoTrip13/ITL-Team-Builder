import { useState } from 'react';
import { Check, Copy, Download, Upload } from 'lucide-react';
import type { UserRoster } from '../types/game';
import { ModalDialog } from './ModalDialog';

interface ImportExportModalProps {
  open: boolean;
  onClose: () => void;
  roster: UserRoster;
  onImport: (rawJson: string) => { ok: boolean; message: string };
}

export function ImportExportModal({
  open,
  onClose,
  roster,
  onImport,
}: ImportExportModalProps) {
  const [importText, setImportText] = useState('');
  const [copied, setCopied] = useState(false);
  const [status, setStatus] = useState<{ ok: boolean; message: string } | null>(null);

  const exportString = JSON.stringify(
    {
      schema: 'itl-team-builder-roster-v1',
      exportedAt: new Date().toISOString(),
      roster,
    },
    null,
    2
  );

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(exportString);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setStatus({ ok: false, message: 'Could not access clipboard.' });
    }
  };

  const handleDownload = () => {
    const blob = new Blob([exportString], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'itl-roster-export.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportSubmit = () => {
    if (!importText.trim()) {
      setStatus({ ok: false, message: 'Paste your JSON export first.' });
      return;
    }
    const result = onImport(importText);
    setStatus(result);
    if (result.ok) {
      setImportText('');
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result ?? '');
      const result = onImport(content);
      setStatus(result);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      title="Import / Export Roster JSON"
      subtitle="Back up your owned Invokers & Titans locally, share your box, or paste an exported JSON."
      maxWidthClass="max-w-2xl"
    >
      <div className="space-y-5">
        {/* Export */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#ffdd6e]">
              Export Current Roster
            </h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#20374f] bg-[#16273f] px-2.5 py-1 text-xs font-semibold text-[#e5e5c7] transition hover:border-[#d6bb63]/60 hover:text-white"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-[#7ad36a]" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied!' : 'Copy JSON'}
              </button>
              <button
                type="button"
                onClick={handleDownload}
                className="itl-btn-gold inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-extrabold"
              >
                <Download className="h-3.5 w-3.5" />
                Download .json
              </button>
            </div>
          </div>
          <textarea
            readOnly
            rows={5}
            value={exportString}
            className="w-full rounded-xl border border-[#20374f] bg-[#060d1c] p-3 font-mono text-[11px] text-[#c7d4e6] focus:outline-none"
          />
        </div>

        {/* Import */}
        <div className="space-y-2 border-t border-[#94aad2]/16 pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#59c3c9]">
              Import Roster JSON
            </h2>
            <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[#20374f] bg-[#16273f] px-2.5 py-1 text-xs font-semibold text-[#e5e5c7] transition hover:border-[#59c3c9]/60 hover:text-white">
              <Upload className="h-3.5 w-3.5" />
              Upload .json File
              <input
                type="file"
                accept="application/json,.json"
                onChange={handleFileUpload}
                className="sr-only"
              />
            </label>
          </div>

          <p className="text-[11px] text-[#9aabbf]">
            Accepts full ITL Team Builder exports or quick arrays like{' '}
            <code className="rounded bg-[#16273f] px-1 py-0.5 text-[#e5e5c7]">
              {`{"ownedInvokerIds": ["ruthos","pyla","droviss"], "ownedTitanIds": ["aratax"]}`}
            </code>
            .
          </p>

          <textarea
            rows={5}
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            placeholder="Paste roster JSON here..."
            className="w-full rounded-xl border border-[#20374f] bg-[#060d1c] p-3 font-mono text-[11px] text-[#f6f6f6] placeholder:text-[#6e829e] focus:border-[#59c3c9] focus:outline-none"
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            {status ? (
              <p
                className={`text-xs font-medium ${
                  status.ok ? 'text-[#7ad36a]' : 'text-[#f05d56]'
                }`}
              >
                {status.message}
              </p>
            ) : (
              <span />
            )}

            <button
              type="button"
              onClick={handleImportSubmit}
              className="itl-btn-gold rounded-lg px-4 py-1.5 text-xs font-extrabold"
            >
              Import Pasted JSON
            </button>
          </div>
        </div>
      </div>
    </ModalDialog>
  );
}
