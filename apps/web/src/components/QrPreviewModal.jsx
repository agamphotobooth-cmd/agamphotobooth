import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { X, Download, Copy, Check } from 'lucide-react';

export default function QrPreviewModal({ event, onClose }) {
  const [dataUrl, setDataUrl] = useState('');
  const [copied, setCopied] = useState(false);

  const guestUrl = event ? `${window.location.origin}/g/${event.slug}` : '';

  useEffect(() => {
    if (!event) return;
    QRCode.toDataURL(guestUrl, {
      width: 600,
      margin: 2,
      color: { dark: '#09090B', light: '#FFFFFF' },
    })
      .then(setDataUrl)
      .catch(() => setDataUrl(''));
  }, [event, guestUrl]);

  if (!event) return null;

  const handleCopy = async () => {
    await navigator.clipboard.writeText(guestUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-[380px] rounded-xl bg-[#111113] border border-zinc-800 p-6 text-center text-zinc-100 relative shadow-2xl">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 text-zinc-400 hover:text-zinc-100 p-1 rounded-md transition"
          aria-label="Close QR modal"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="text-[11px] font-medium uppercase tracking-wider text-amber-500">
          {event.function_type}
        </div>
        <h3 className="text-lg font-semibold mt-1">{event.title}</h3>
        <p className="text-xs text-zinc-400 mt-0.5">{event.event_date}</p>

        <div className="my-5 inline-block p-3 bg-white rounded-xl">
          {dataUrl ? (
            <img src={dataUrl} alt={`QR code for ${event.title}`} className="w-48 h-48" />
          ) : (
            <div className="w-48 h-48 flex items-center justify-center text-zinc-500 text-xs">
              Generating...
            </div>
          )}
        </div>

        <div className="rounded-lg bg-[#18181B] border border-zinc-800 px-3 py-2 text-xs font-mono text-zinc-400 truncate mb-4">
          {guestUrl}
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleCopy}
            className="h-10 rounded-lg bg-[#18181B] hover:bg-zinc-800 border border-zinc-800 text-xs font-medium text-zinc-200 inline-flex items-center justify-center gap-1.5 transition"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : 'Copy Link'}
          </button>

          <a
            href={dataUrl || '#'}
            download={`${event.slug}-qr.png`}
            className="h-10 rounded-lg studio-primary-btn text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition"
          >
            <Download className="w-3.5 h-3.5" />
            Download PNG
          </a>
        </div>
      </div>
    </div>
  );
}
