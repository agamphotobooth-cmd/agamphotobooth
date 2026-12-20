import { useEffect, useState } from 'react';
import { Settings, X, Printer, Camera, LogOut, Plus, Trash2, Languages } from 'lucide-react';
import { KIOSK_LANGUAGES } from '../../i18n/kioskTranslations';
import {
  PRINT_PRESET_OPTIONS,
  loadCustomPrintSizes,
  saveCustomPrintSize,
  deleteCustomPrintSize,
  findMatchingCustomSize,
} from '../../lib/printEngine';
import { updateEventKioskSettings } from '../../lib/api';

export default function KioskSettingsModal({
  open,
  onClose,
  event,
  accessToken,
  onEventUpdated,
  defaultCaptureMode,
  onChangeDefaultCaptureMode,
  lang = 'en',
  onChangeLang,
  onExitKiosk,
}) {
  const [customSizes, setCustomSizes] = useState([]);
  const [selectedOption, setSelectedOption] = useState('4x6_landscape');
  const [widthMm, setWidthMm] = useState(Number(event?.print_width_mm) || 152.4);
  const [heightMm, setHeightMm] = useState(Number(event?.print_height_mm) || 101.6);
  const [customLabel, setCustomLabel] = useState('');
  const [brandingOverlay, setBrandingOverlay] = useState(event?.branding_overlay !== false);

  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState('');
  const [saveError, setSaveError] = useState('');

  useEffect(() => {
    if (open) {
      const saved = loadCustomPrintSizes();
      setCustomSizes(saved);
      setSaveMsg('');
      setSaveError('');
      setCustomLabel('');

      const w = Number(event?.print_width_mm) || 152.4;
      const h = Number(event?.print_height_mm) || 101.6;
      const preset = event?.print_preset || '4x6_landscape';

      if (preset === 'custom') {
        const match = findMatchingCustomSize(w, h, saved);
        setSelectedOption(match ? match.id : 'custom');
      } else {
        setSelectedOption(preset);
      }

      setWidthMm(w);
      setHeightMm(h);
      setBrandingOverlay(event?.branding_overlay !== false);
    }
  }, [open, event]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const isCustomInputOpen = selectedOption === 'custom';
  const activeSavedCustom = customSizes.find((s) => s.id === selectedOption) || null;

  const handleOptionChange = (val) => {
    setSaveError('');
    setSaveMsg('');
    setSelectedOption(val);

    const standard = PRINT_PRESET_OPTIONS.find((p) => p.id === val);
    if (standard && standard.widthMm && standard.heightMm) {
      setWidthMm(standard.widthMm);
      setHeightMm(standard.heightMm);
      return;
    }

    const saved = customSizes.find((s) => s.id === val);
    if (saved) {
      setWidthMm(saved.widthMm);
      setHeightMm(saved.heightMm);
    }
  };

  const handleAddCustomSize = () => {
    setSaveError('');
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
      setSaveMsg(`Added "${item.label}" to print sizes.`);
    } catch (err) {
      setSaveError(err.message || 'Invalid custom size.');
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

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSaveMsg('');
    setSaveError('');

    try {
      let targetPreset = selectedOption;
      let finalW = Number(widthMm);
      let finalH = Number(heightMm);

      // If user is on the custom form, auto-save it to the dropdown list too
      if (selectedOption === 'custom') {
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
      } else if (selectedOption.startsWith('saved_')) {
        targetPreset = 'custom';
      }

      const payload = {
        eventId: event.id,
        print_preset: targetPreset,
        print_width_mm: finalW,
        print_height_mm: finalH,
        branding_overlay: brandingOverlay,
      };
      const res = await updateEventKioskSettings(accessToken, payload);
      if (res?.event) {
        onEventUpdated(res.event);
      }
      setSaveMsg('Kiosk & print settings saved!');
    } catch (err) {
      setSaveError(err.message || 'Failed to save settings.');
    } finally {
      setSaving(false);
    }
  };

  const standardPresets = PRINT_PRESET_OPTIONS.filter((p) => p.id !== 'custom');

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-lg rounded-2xl bg-[#111113] border border-zinc-800 shadow-2xl text-zinc-100 overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-4 border-b border-zinc-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Settings className="w-4 h-4 text-amber-500" />
            <h2 className="text-base font-semibold">Studio Operator Controls</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-5 space-y-4 max-h-[78vh] overflow-y-auto">
          {/* Booth Language */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-zinc-300 flex items-center gap-1.5">
              <Languages className="w-3.5 h-3.5 text-amber-500" />
              Booth Language
            </label>
            <div className="grid grid-cols-3 gap-2">
              {KIOSK_LANGUAGES.map((item) => (
                <button
                  key={item.code}
                  type="button"
                  onClick={() => onChangeLang?.(item.code)}
                  className={`h-10 rounded-lg border text-xs font-semibold transition ${
                    lang === item.code
                      ? 'bg-amber-500/15 border-amber-500 text-amber-400'
                      : 'bg-[#18181B] border-zinc-800 text-zinc-300 hover:border-zinc-700'
                  }`}
                >
                  {item.nativeLabel}
                </button>
              ))}
            </div>
          </div>

          {/* Default Capture Mode */}
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-zinc-300 flex items-center gap-1.5">
              <Camera className="w-3.5 h-3.5 text-amber-500" />
              Default Booth Camera Source
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onChangeDefaultCaptureMode('webcam')}
                className={`h-10 rounded-lg border text-xs font-medium transition ${
                  defaultCaptureMode === 'webcam'
                    ? 'bg-amber-500/15 border-amber-500 text-amber-400'
                    : 'bg-[#18181B] border-zinc-800 text-zinc-300'
                }`}
              >
                Webcam / HDMI Capture
              </button>
              <button
                type="button"
                onClick={() => onChangeDefaultCaptureMode('dslr')}
                className={`h-10 rounded-lg border text-xs font-medium transition ${
                  defaultCaptureMode === 'dslr'
                    ? 'bg-amber-500/15 border-amber-500 text-amber-400'
                    : 'bg-[#18181B] border-zinc-800 text-zinc-300'
                }`}
              >
                Wireless DSLR (Cloud FTP)
              </button>
            </div>
          </div>

          {/* Print Size Preset & Saved Custom Sizes */}
          <div className="space-y-2">
            <label className="text-xs font-medium text-zinc-300 flex items-center gap-1.5">
              <Printer className="w-3.5 h-3.5 text-amber-500" />
              Print Paper Size (300-DPI Engine)
            </label>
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
              <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-[#18181B]/70 border border-zinc-800 text-[11px] text-zinc-300">
                <span>
                  {activeSavedCustom.label} · {activeSavedCustom.widthMm} × {activeSavedCustom.heightMm} mm (
                  {(activeSavedCustom.widthMm / 25.4).toFixed(1)}" ×{' '}
                  {(activeSavedCustom.heightMm / 25.4).toFixed(1)}")
                </span>
                <button
                  type="button"
                  onClick={() => handleDeleteSavedSize(activeSavedCustom.id)}
                  className="text-zinc-400 hover:text-red-400 inline-flex items-center gap-1 shrink-0 transition"
                  title="Remove saved size"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Remove
                </button>
              </div>
            )}

            {isCustomInputOpen && (
              <div className="p-3 rounded-xl bg-[#18181B]/80 border border-zinc-800 space-y-2.5">
                <div>
                  <span className="text-[11px] text-zinc-400">Size Name (optional)</span>
                  <input
                    type="text"
                    maxLength={40}
                    value={customLabel}
                    onChange={(e) => setCustomLabel(e.target.value)}
                    placeholder='e.g. 5×7" Portrait or A4'
                    className="mt-1 w-full h-9 px-3 rounded-lg bg-[#09090B] border border-zinc-800 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-amber-500"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <span className="text-[11px] text-zinc-400">
                      Width (mm) · {(Number(widthMm || 0) / 25.4).toFixed(1)}"
                    </span>
                    <input
                      type="number"
                      step="0.1"
                      min="30"
                      max="600"
                      value={widthMm}
                      onChange={(e) => setWidthMm(e.target.value)}
                      className="mt-1 w-full h-9 px-3 rounded-lg bg-[#09090B] border border-zinc-800 text-xs text-white focus:outline-none focus:border-amber-500"
                    />
                  </div>
                  <div>
                    <span className="text-[11px] text-zinc-400">
                      Height (mm) · {(Number(heightMm || 0) / 25.4).toFixed(1)}"
                    </span>
                    <input
                      type="number"
                      step="0.1"
                      min="30"
                      max="600"
                      value={heightMm}
                      onChange={(e) => setHeightMm(e.target.value)}
                      className="mt-1 w-full h-9 px-3 rounded-lg bg-[#09090B] border border-zinc-800 text-xs text-white focus:outline-none focus:border-amber-500"
                    />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleAddCustomSize}
                  className="w-full h-9 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-xs font-semibold text-amber-400 inline-flex items-center justify-center gap-1.5 transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add to Print Size List
                </button>
              </div>
            )}
          </div>

          {saveError && (
            <p className="text-xs text-red-400 font-medium text-center">{saveError}</p>
          )}
          {saveMsg && (
            <p className="text-xs text-emerald-400 font-medium text-center">{saveMsg}</p>
          )}

          <div className="flex items-center justify-between gap-2.5 pt-2 border-t border-zinc-800">
            <button
              type="button"
              onClick={onExitKiosk}
              className="h-10 px-4 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-500/30 text-red-300 text-xs font-semibold inline-flex items-center gap-1.5 transition"
            >
              <LogOut className="w-3.5 h-3.5" />
              Exit Booth
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-10 px-5 rounded-xl studio-primary-btn text-xs font-semibold transition disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Settings'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
