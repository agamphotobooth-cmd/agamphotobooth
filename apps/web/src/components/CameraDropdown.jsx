import { useEffect, useState, useRef } from 'react';
import { Copy, Check, Wifi } from 'lucide-react';

const FTP_HOST = import.meta.env.VITE_FTP_HOST || '191.215.48.135';
const FTP_PORT = import.meta.env.VITE_FTP_PORT || '2121';

function CopyRow({ label, value, placeholder = '—' }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!value) return;
    await navigator.clipboard.writeText(value);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="flex items-center justify-between gap-2.5 rounded-lg bg-[#18181B] border border-zinc-800 px-3 py-2">
      <div className="min-w-0 flex-1">
        <div className="text-[10px] uppercase tracking-wider text-zinc-500">{label}</div>
        <div
          className={`text-xs font-mono truncate mt-0.5 ${
            value ? 'text-zinc-100' : 'text-zinc-500 italic'
          }`}
        >
          {value || placeholder}
        </div>
      </div>
      {value && (
        <button
          type="button"
          onClick={handleCopy}
          className="h-7 px-2.5 rounded bg-[#09090B] hover:bg-zinc-800 border border-zinc-800 text-[11px] text-zinc-300 inline-flex items-center gap-1 shrink-0 transition"
        >
          {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
          {copied ? 'Copied' : 'Copy'}
        </button>
      )}
    </div>
  );
}

export default function CameraDropdown({ open, onClose, anchorRef, event }) {
  const panelRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;

    const handlePointerDown = (e) => {
      if (
        panelRef.current?.contains(e.target) ||
        anchorRef?.current?.contains(e.target)
      ) {
        return;
      }
      onClose();
    };

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };

    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose, anchorRef]);

  if (!open || !event) return null;

  return (
    <div
      ref={panelRef}
      className="absolute right-0 top-full mt-2.5 z-50 w-[min(340px,calc(100vw-2rem))] sm:w-[390px] rounded-xl bg-[#111113] border border-zinc-800 shadow-2xl text-zinc-100"
    >
      {/* Top caret */}
      <div
        className="hidden sm:block absolute -top-1.5 right-10 w-3 h-3 rotate-45 bg-[#111113] border-l border-t border-zinc-800"
        aria-hidden="true"
      />

      {/* Header */}
      <div className="px-4 pt-4 pb-3 border-b border-zinc-800/80 flex items-center justify-between gap-2">
        <div>
          <div className="text-sm font-semibold text-zinc-100">Cloud DSLR FTP</div>
          <div className="text-xs text-zinc-400 mt-0.5">
            Enter these settings once in your camera.
          </div>
        </div>
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-[11px] font-medium text-emerald-400 shrink-0">
          <Wifi className="w-3 h-3" />
          Ready
        </span>
      </div>

      {/* Credentials */}
      <div className="p-3 space-y-2">
        <div className="grid grid-cols-1 sm:grid-cols-[1fr_140px] gap-2">
          <CopyRow label="Host / Server" value={FTP_HOST} />
          <CopyRow label="Port" value={FTP_PORT} />
        </div>

        <CopyRow label="FTP Username" value={event.ftp_username || event.slug} />
        <CopyRow
          label="FTP Password"
          value={event.ftp_password || ''}
          placeholder="Create a new event to generate"
        />

        <div className="rounded-lg bg-[#18181B]/60 border border-zinc-800/80 px-3 py-2 text-[11px] text-zinc-400 leading-relaxed">
          Set <strong className="text-zinc-200">Passive Mode: ON</strong> and{' '}
          <strong className="text-zinc-200">Auto Transfer: ON</strong> in your DSLR. Large photos are auto-resized and appear live.
        </div>
      </div>
    </div>
  );
}
