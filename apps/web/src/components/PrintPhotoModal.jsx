import { useEffect, useState } from 'react';
import { Printer, X, QrCode } from 'lucide-react';
import { PRINT_PRESET_OPTIONS, printBoothPhoto } from '../lib/printEngine';
import { updateEventKioskSettings } from '../lib/api';

export default function PrintPhotoModal({
  photo,
  event,
  accessToken,
  onClose,
  onEventUpdated,
}) {
  const [preset, setPreset] = useState(event?.print_preset || '4x6_landscape');
  const [widthMm, setWidthMm] = useState(Number(event?.print_width_mm) || 152.4);
  const [heightMm, setHeightMm] = useState(Number(event?.print_height_mm) || 101.6);
  const [copies, setCopies] = useState(1);
  const [fitMode, setFitMode] = useState('cover'); // 'cover' | 'contain'
  const [printing, setPrinting] = useState(false);

  useEffect(() => {
    if (photo && event) {
      const p = event.print_preset || '4x6_landscape';
      setPreset(p);
      const found = PRINT_PRESET_OPTIONS.find((o) => o.id === p);
      setWidthMm(found?.widthMm || Number(event.print_width_mm) || 152.4);
      setHeightMm(found?.heightMm || Number(event.print_height_mm) || 101.6);
      setCopies(1);
    }
  }, [photo, event]);

  if (!photo || !event) return null;

  const handlePresetChange = (nextId) => {
    setPreset(nextId);
    const found = PRINT_PRESET_OPTIONS.find((o) => o.id === nextId);
    if (found?.widthMm && found?.heightMm) {
      setWidthMm(found.widthMm);
      setHeightMm(found.heightMm);
    }
  };

  const handlePrint = async () => {
    setPrinting(true);
    const printEventConfig = {
      ...event,
      print_preset: preset,
      print_width_mm: Number(widthMm) || 152.4,
      print_height_mm: Number(heightMm) || 101.6,
    };

    try {
      // Save chosen preset/size to event defaults quietly in background if changed
      if (
        accessToken &&
        (preset !== event.print_preset ||
          Number(widthMm) !== Number(event.print_width_mm) ||
          Number(heightMm) !== Number(event.print_height_mm))
      ) {
        updateEventKioskSettings(accessToken, {
          eventId: event.id,
          print_preset: preset,
          print_width_mm: Number(widthMm) || 152.4,
          print_height_mm: Number(heightMm) || 101.6,
        })
          .then((res) => {
            if (res?.event) onEventUpdated?.(res.event);
          })
          .catch(() => {});
      }

      await printBoothPhoto({
        imageSrc: photo.public_url,
        event: printEventConfig,
        copies,
        fitMode,
      });
    } finally {
      setPrinting(false);
    }
  };

  const safeW = Math.max(30, Number(widthMm) || 152.4);
  const safeH = Math.max(30, Number(heightMm) || 101.6);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl bg-[#111113] border border-zinc-800 shadow-2xl text-zinc-100 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-zinc-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Printer className="w-4 h-4 text-amber-500" />
            <h2 className="text-base font-semibold">Print Studio Photo (300 DPI)</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 grid grid-cols-1 sm:grid-cols-12 gap-5 items-center">
          {/* Live Paper Ratio Preview */}
          <div className="sm:col-span-6 flex flex-col items-center justify-center bg-[#09090B] border border-zinc-800/90 rounded-xl p-4 min-h-[250px]">
            <div
              className="relative overflow-hidden rounded shadow-2xl border border-amber-500/40 bg-black flex items-center justify-center transition-all duration-200"
              style={{
                aspectRatio: `${safeW} / ${safeH}`,
                width: safeW >= safeH ? '100%' : 'auto',
                height: safeH > safeW ? '220px' : 'auto',
                maxHeight: '220px',
              }}
            >
              {preset === '2x6_strip' ? (
                <div className="w-full h-full flex flex-col justify-between p-1.5 gap-1 bg-[#09090B]">
                  <img
                    src={photo.public_url}
                    alt=""
                    className={`w-full h-[45%] rounded-sm ${
                      fitMode === 'contain' ? 'object-contain' : 'object-cover'
                    }`}
                  />
                  <img
                    src={photo.public_url}
                    alt=""
                    className={`w-full h-[45%] rounded-sm ${
                      fitMode === 'contain' ? 'object-contain' : 'object-cover'
                    }`}
                  />
                  <div className="text-[7px] font-bold tracking-widest uppercase text-amber-400 text-center">
                    {event.title}
                  </div>
                </div>
              ) : (
                <img
                  src={photo.public_url}
                  alt="Print preview"
                  className={`w-full h-full ${
                    fitMode === 'contain' ? 'object-contain' : 'object-cover'
                  }`}
                />
              )}
            </div>
            <div className="text-[11px] text-zinc-400 font-mono mt-2.5">
              {(safeW / 25.4).toFixed(1)}" × {(safeH / 25.4).toFixed(1)}" ({safeW} × {safeH} mm)
            </div>
          </div>

          {/* Print Controls */}
          <div className="sm:col-span-6 space-y-4">
            {/* Paper Preset */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-zinc-300">Paper Size</label>
              <select
                value={preset}
                onChange={(e) => handlePresetChange(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-[#18181B] border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-amber-500"
              >
                {PRINT_PRESET_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>

              {preset === 'custom' && (
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div>
                    <span className="text-[10px] text-zinc-400">
                      Width (mm) · {(safeW / 25.4).toFixed(1)}"
                    </span>
                    <input
                      type="number"
                      step="0.1"
                      min="30"
                      max="600"
                      value={widthMm}
                      onChange={(e) => setWidthMm(e.target.value)}
                      className="mt-0.5 w-full h-9 px-2.5 rounded-lg bg-[#18181B] border border-zinc-800 text-xs text-white"
                    />
                  </div>
                  <div>
                    <span className="text-[10px] text-zinc-400">
                      Height (mm) · {(safeH / 25.4).toFixed(1)}"
                    </span>
                    <input
                      type="number"
                      step="0.1"
                      min="30"
                      max="600"
                      value={heightMm}
                      onChange={(e) => setHeightMm(e.target.value)}
                      className="mt-0.5 w-full h-9 px-2.5 rounded-lg bg-[#18181B] border border-zinc-800 text-xs text-white"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Crop / Fit Mode */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-zinc-300">Framing</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setFitMode('cover')}
                  className={`h-9 rounded-lg border text-xs font-medium transition ${
                    fitMode === 'cover'
                      ? 'bg-amber-500/15 border-amber-500 text-amber-400'
                      : 'bg-[#18181B] border-zinc-800 text-zinc-300'
                  }`}
                >
                  Borderless Fill
                </button>
                <button
                  type="button"
                  onClick={() => setFitMode('contain')}
                  className={`h-9 rounded-lg border text-xs font-medium transition ${
                    fitMode === 'contain'
                      ? 'bg-amber-500/15 border-amber-500 text-amber-400'
                      : 'bg-[#18181B] border-zinc-800 text-zinc-300'
                  }`}
                >
                  Fit Full Image
                </button>
              </div>
            </div>

            {/* Copies */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-zinc-300">Copies</label>
              <div className="flex items-center gap-2">
                {[1, 2, 3, 4, 5].map((num) => (
                  <button
                    key={num}
                    type="button"
                    onClick={() => setCopies(num)}
                    className={`h-9 flex-1 rounded-lg border text-xs font-bold transition ${
                      copies === num
                        ? 'bg-amber-500 text-zinc-950 border-amber-400'
                        : 'bg-[#18181B] text-zinc-200 border-zinc-800 hover:border-zinc-700'
                    }`}
                  >
                    {num}
                  </button>
                ))}
              </div>
            </div>

            {/* Actions */}
            <div className="pt-1 space-y-2">
              <button
                type="button"
                disabled={printing}
                onClick={handlePrint}
                className="w-full h-11 rounded-xl studio-primary-btn text-sm font-extrabold inline-flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(245,158,11,0.25)] transition disabled:opacity-50"
              >
                <Printer className="w-4 h-4" />
                {printing ? 'Sending to Printer...' : `Print ${copies} ${copies > 1 ? 'Copies' : 'Copy'}`}
              </button>

              <a
                href={`/p/${photo.id}`}
                target="_blank"
                rel="noreferrer"
                className="w-full h-9 rounded-lg bg-[#18181B] hover:bg-zinc-800 border border-zinc-800 text-xs font-medium text-zinc-300 inline-flex items-center justify-center gap-1.5 transition"
              >
                <QrCode className="w-3.5 h-3.5 text-amber-400" />
                Open Guest Single-Photo Download Page
              </a>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
