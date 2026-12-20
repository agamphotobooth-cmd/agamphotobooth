import { useEffect, useState } from 'react';
import { Printer, X, Plus, Trash2 } from 'lucide-react';
import {
  PRINT_PRESET_OPTIONS,
  printBoothPhoto,
  loadCustomPrintSizes,
  saveCustomPrintSize,
  deleteCustomPrintSize,
  findMatchingCustomSize,
} from '../lib/printEngine';
import { updateEventKioskSettings } from '../lib/api';

export default function PrintPhotoModal({
  photo,
  event,
  accessToken,
  onClose,
  onEventUpdated,
}) {
  const [customSizes, setCustomSizes] = useState([]);
  const [selectedOption, setSelectedOption] = useState(event?.print_preset || '4x6_landscape');
  const [widthMm, setWidthMm] = useState(Number(event?.print_width_mm) || 152.4);
  const [heightMm, setHeightMm] = useState(Number(event?.print_height_mm) || 101.6);
  const [customLabel, setCustomLabel] = useState('');
  const [copies, setCopies] = useState(1);
  const [fitMode, setFitMode] = useState('cover'); // 'cover' | 'contain'
  const [printing, setPrinting] = useState(false);
  const [sizeError, setSizeError] = useState('');

  useEffect(() => {
    if (photo && event) {
      const saved = loadCustomPrintSizes();
      setCustomSizes(saved);
      setSizeError('');
      setCustomLabel('');
      setCopies(1);

      const p = event.print_preset || '4x6_landscape';
      const found = PRINT_PRESET_OPTIONS.find((o) => o.id === p);
      const w = found?.widthMm || Number(event.print_width_mm) || 152.4;
      const h = found?.heightMm || Number(event.print_height_mm) || 101.6;

      setWidthMm(w);
      setHeightMm(h);

      if (p === 'custom') {
        const match = findMatchingCustomSize(w, h, saved);
        setSelectedOption(match ? match.id : 'custom');
      } else {
        setSelectedOption(p);
      }
    }
  }, [photo, event]);

  if (!photo || !event) return null;

  const isCustomInputOpen = selectedOption === 'custom';
  const activeSavedCustom = customSizes.find((s) => s.id === selectedOption) || null;
  const standardPresets = PRINT_PRESET_OPTIONS.filter((o) => o.id !== 'custom');

  const handleOptionChange = (val) => {
    setSizeError('');
    setSelectedOption(val);
    const found = PRINT_PRESET_OPTIONS.find((o) => o.id === val);
    if (found?.widthMm && found?.heightMm) {
      setWidthMm(found.widthMm);
      setHeightMm(found.heightMm);
      return;
    }
    const saved = customSizes.find((s) => s.id === val);
    if (saved) {
      setWidthMm(saved.widthMm);
      setHeightMm(saved.heightMm);
    }
  };

  const handleAddCustomSize = () => {
    setSizeError('');
    try {
      const { item, list } = saveCustomPrintSize({
        label: customLabel,
        widthMm,
        heightMm,
      });
      setCustomSizes(list);
      setSelectedOption(item.id);
      setWidthMm(item.widthMm);
      setHeightMm(item.heightMm);
      setCustomLabel('');
    } catch (err) {
      setSizeError(err.message || 'Invalid custom size.');
    }
  };

  const handleDeleteSavedSize = (id) => {
    const nextList = deleteCustomPrintSize(id);
    setCustomSizes(nextList);
    if (selectedOption === id) {
      setSelectedOption('4x6_landscape');
      setWidthMm(152.4);
      setHeightMm(101.6);
    }
  };

  const handlePrint = async () => {
    setPrinting(true);
    setSizeError('');

    let targetPreset = selectedOption;
    let finalW = Number(widthMm) || 152.4;
    let finalH = Number(heightMm) || 101.6;

    if (selectedOption === 'custom') {
      try {
        const { item, list } = saveCustomPrintSize({
          label: customLabel,
          widthMm: finalW,
          heightMm: finalH,
        });
        setCustomSizes(list);
        setSelectedOption(item.id);
        setCustomLabel('');
        targetPreset = 'custom';
        finalW = item.widthMm;
        finalH = item.heightMm;
      } catch (err) {
        setSizeError(err.message || 'Invalid custom size.');
        setPrinting(false);
        return;
      }
    } else if (selectedOption.startsWith('saved_')) {
      targetPreset = 'custom';
    }

    const printEventConfig = {
      ...event,
      print_preset: targetPreset,
      print_width_mm: finalW,
      print_height_mm: finalH,
    };

    try {
      if (
        accessToken &&
        (targetPreset !== event.print_preset ||
          finalW !== Number(event.print_width_mm) ||
          finalH !== Number(event.print_height_mm))
      ) {
        updateEventKioskSettings(accessToken, {
          eventId: event.id,
          print_preset: targetPreset,
          print_width_mm: finalW,
          print_height_mm: finalH,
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
              {selectedOption === '2x6_strip' ? (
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
            {/* Paper Preset & Saved Custom Sizes */}
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-zinc-300">Paper Size</label>
              <select
                value={selectedOption}
                onChange={(e) => handleOptionChange(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-[#18181B] border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-amber-500"
              >
                <optgroup label="Standard Sizes">
                  {standardPresets.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </optgroup>
                {customSizes.length > 0 && (
                  <optgroup label="Saved Custom Sizes">
                    {customSizes.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.label} — {s.widthMm} × {s.heightMm} mm
                      </option>
                    ))}
                  </optgroup>
                )}
                <option value="custom">+ Add Custom Size (mm / inches)</option>
              </select>

              {activeSavedCustom && (
                <div className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-[#18181B]/70 border border-zinc-800 text-[11px] text-zinc-300">
                  <span className="truncate">{activeSavedCustom.label}</span>
                  <button
                    type="button"
                    onClick={() => handleDeleteSavedSize(activeSavedCustom.id)}
                    className="text-zinc-400 hover:text-red-400 inline-flex items-center gap-1 shrink-0 transition"
                    title="Remove saved size"
                  >
                    <Trash2 className="w-3 h-3" />
                    Remove
                  </button>
                </div>
              )}

              {isCustomInputOpen && (
                <div className="p-2.5 rounded-lg bg-[#18181B]/80 border border-zinc-800 space-y-2">
                  <input
                    type="text"
                    maxLength={40}
                    value={customLabel}
                    onChange={(e) => setCustomLabel(e.target.value)}
                    placeholder='Size name (e.g. 5×7" Portrait)'
                    className="w-full h-8 px-2.5 rounded bg-[#09090B] border border-zinc-800 text-xs text-white placeholder:text-zinc-500"
                  />
                  <div className="grid grid-cols-2 gap-2">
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
                        className="mt-0.5 w-full h-8 px-2.5 rounded bg-[#09090B] border border-zinc-800 text-xs text-white"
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
                        className="mt-0.5 w-full h-8 px-2.5 rounded bg-[#09090B] border border-zinc-800 text-xs text-white"
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddCustomSize}
                    className="w-full h-8 rounded bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-[11px] font-semibold text-amber-400 inline-flex items-center justify-center gap-1 transition"
                  >
                    <Plus className="w-3 h-3" />
                    Add to List
                  </button>
                </div>
              )}

              {sizeError && <p className="text-[11px] text-red-400">{sizeError}</p>}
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
              <label htmlFor="print-copies-input" className="text-xs font-medium text-zinc-300">
                Copies
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCopies((prev) => Math.max(1, (Number(prev) || 1) - 1))}
                  className="h-10 w-10 shrink-0 rounded-lg bg-[#18181B] hover:bg-zinc-800 border border-zinc-800 hover:border-zinc-700 text-zinc-100 text-lg font-semibold flex items-center justify-center transition"
                  aria-label="Decrease copies"
                >
                  −
                </button>
                <input
                  id="print-copies-input"
                  type="number"
                  min={1}
                  max={999}
                  step={1}
                  inputMode="numeric"
                  value={copies}
                  onChange={(e) => {
                    const raw = e.target.value;
                    if (raw === '') {
                      setCopies('');
                      return;
                    }
                    const parsed = parseInt(raw, 10);
                    if (Number.isFinite(parsed)) {
                      setCopies(Math.min(999, Math.max(1, parsed)));
                    }
                  }}
                  onBlur={() => {
                    const parsed = parseInt(copies, 10);
                    setCopies(Number.isFinite(parsed) ? Math.min(999, Math.max(1, parsed)) : 1);
                  }}
                  className="h-10 flex-1 min-w-0 rounded-lg bg-[#18181B] border border-zinc-800 focus:border-amber-500 focus:outline-none text-center text-sm font-bold text-zinc-100 [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                />
                <button
                  type="button"
                  onClick={() => setCopies((prev) => Math.min(999, (Number(prev) || 0) + 1))}
                  className="h-10 w-10 shrink-0 rounded-lg bg-[#18181B] hover:bg-zinc-800 border border-zinc-800 hover:border-zinc-700 text-zinc-100 text-lg font-semibold flex items-center justify-center transition"
                  aria-label="Increase copies"
                >
                  +
                </button>
              </div>
            </div>

            {/* Actions */}
            <div className="pt-1">
              <button
                type="button"
                disabled={printing}
                onClick={handlePrint}
                className="w-full h-11 rounded-xl studio-primary-btn text-sm font-extrabold inline-flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(245,158,11,0.25)] transition disabled:opacity-50"
              >
                <Printer className="w-4 h-4" />
                {printing
                  ? 'Sending to Printer...'
                  : `Print ${Math.max(1, Number(copies) || 1)} ${
                      Math.max(1, Number(copies) || 1) > 1 ? 'Copies' : 'Copy'
                    }`}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
