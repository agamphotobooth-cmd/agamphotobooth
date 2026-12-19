import { useEffect, useState } from 'react';
import { Lock, X, Printer, Camera, ShieldCheck, LogOut, Check, Copy } from 'lucide-react';
import { PRINT_PRESET_OPTIONS } from '../../lib/printEngine';
import { updateEventKioskSettings } from '../../lib/api';

export default function KioskSettingsModal({
  open,
  onClose,
  event,
  accessToken,
  onEventUpdated,
  defaultCaptureMode,
  onChangeDefaultCaptureMode,
  onExitKiosk,
}) {
  const expectedPin = event?.kiosk_pin || '1234';
  const [unlocked, setUnlocked] = useState(false);
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState('');

  const [printPreset, setPrintPreset] = useState(event?.print_preset || '4x6_landscape');
  const [widthMm, setWidthMm] = useState(Number(event?.print_width_mm) || 152.4);
  const [heightMm, setHeightMm] = useState(Number(event?.print_height_mm) || 101.6);
  const [brandingOverlay, setBrandingOverlay] = useState(event?.branding_overlay !== false);
  const [newPin, setNewPin] = useState(expectedPin);

  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState('');
  const [copiedCmd, setCopiedCmd] = useState(false);

  useEffect(() => {
    if (open) {
      setUnlocked(false);
      setPinInput('');
      setPinError('');
      setSaveMsg('');
      setPrintPreset(event?.print_preset || '4x6_landscape');
      setWidthMm(Number(event?.print_width_mm) || 152.4);
      setHeightMm(Number(event?.print_height_mm) || 101.6);
      setBrandingOverlay(event?.branding_overlay !== false);
      setNewPin(event?.kiosk_pin || '1234');
    }
  }, [open, event]);

  if (!open) return null;

  const handleUnlock = (e) => {
    e.preventDefault();
    if (pinInput.trim() === expectedPin) {
      setUnlocked(true);
      setPinError('');
    } else {
      setPinError('Incorrect 4-digit operator PIN.');
    }
  };

  const handlePresetChange = (presetId) => {
    setPrintPreset(presetId);
    const found = PRINT_PRESET_OPTIONS.find((p) => p.id === presetId);
    if (found && found.widthMm && found.heightMm) {
      setWidthMm(found.widthMm);
      setHeightMm(found.heightMm);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setSaveMsg('');
    try {
      const payload = {
        eventId: event.id,
        kiosk_pin: newPin,
        print_preset: printPreset,
        print_width_mm: Number(widthMm),
        print_height_mm: Number(heightMm),
        branding_overlay: brandingOverlay,
      };
      const res = await updateEventKioskSettings(accessToken, payload);
      if (res?.event) {
        onEventUpdated(res.event);
      }
      setSaveMsg('Kiosk & print settings saved!');
    } catch (err) {
      setSaveMsg(err.message || 'Failed to save settings.');
    } finally {
      setSaving(false);
    }
  };

  const kioskChromeCmd = `chrome.exe --kiosk --kiosk-printing "${window.location.href}"`;

  const copyKioskCmd = async () => {
    await navigator.clipboard.writeText(kioskChromeCmd);
    setCopiedCmd(true);
    setTimeout(() => setCopiedCmd(false), 1800);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4">
      <div className="w-full max-w-lg rounded-2xl bg-[#111113] border border-zinc-800 shadow-2xl text-zinc-100 overflow-hidden">
        <div className="px-5 py-4 border-b border-zinc-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <Lock className="w-4 h-4 text-amber-500" />
            <h2 className="text-base font-semibold">Studio Operator Controls</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {!unlocked ? (
          <form onSubmit={handleUnlock} className="p-6 space-y-4">
            <p className="text-xs text-zinc-400">
              Enter your 4-digit Kiosk Operator PIN to change printer sizes, switch camera mode, or exit fullscreen booth mode. (Default PIN: <code className="text-amber-400">1234</code>)
            </p>
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              autoFocus
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
              placeholder="••••"
              className="w-full h-12 rounded-xl bg-[#18181B] border border-zinc-700 text-center text-2xl tracking-[0.5em] font-mono text-white focus:outline-none focus:border-amber-500"
            />
            {pinError && <p className="text-xs text-red-400 text-center">{pinError}</p>}
            <button
              type="submit"
              className="w-full h-11 rounded-xl studio-primary-btn font-semibold text-sm transition"
            >
              Unlock Operator Panel
            </button>
          </form>
        ) : (
          <form onSubmit={handleSave} className="p-5 space-y-4 max-h-[78vh] overflow-y-auto">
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

            {/* Print Size Preset & Custom Dimensions */}
            <div className="space-y-2">
              <label className="text-xs font-medium text-zinc-300 flex items-center gap-1.5">
                <Printer className="w-3.5 h-3.5 text-amber-500" />
                Print Paper Size (300-DPI Engine)
              </label>
              <select
                value={printPreset}
                onChange={(e) => handlePresetChange(e.target.value)}
                className="w-full h-10 px-3 rounded-lg bg-[#18181B] border border-zinc-800 text-xs text-zinc-100 focus:outline-none focus:border-amber-500"
              >
                {PRINT_PRESET_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>

              {printPreset === 'custom' && (
                <div className="grid grid-cols-2 gap-2.5 pt-1">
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
                      className="mt-1 w-full h-9 px-3 rounded-lg bg-[#18181B] border border-zinc-800 text-xs text-white"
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
                      className="mt-1 w-full h-9 px-3 rounded-lg bg-[#18181B] border border-zinc-800 text-xs text-white"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* AGAM Branding Frame Toggle */}
            <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-[#18181B] border border-zinc-800 cursor-pointer">
              <div>
                <div className="text-xs font-medium text-zinc-100">AGAM + Event Print Frame</div>
                <div className="text-[11px] text-zinc-400">
                  Adds luxury gold border, event title, date & AGAM signature on final print
                </div>
              </div>
              <input
                type="checkbox"
                checked={brandingOverlay}
                onChange={(e) => setBrandingOverlay(e.target.checked)}
                className="w-4 h-4 accent-amber-500"
              />
            </label>

            {/* Operator PIN */}
            <div>
              <label className="text-xs font-medium text-zinc-300 flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-amber-500" />
                4-Digit Kiosk Lock PIN
              </label>
              <input
                type="text"
                inputMode="numeric"
                maxLength={4}
                value={newPin}
                onChange={(e) => setNewPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                className="mt-1 w-32 h-9 px-3 rounded-lg bg-[#18181B] border border-zinc-800 text-xs font-mono tracking-widest text-white"
              />
            </div>

            {/* Silent 1-Tap Thermal Printing Tip */}
            <div className="p-3 rounded-xl bg-zinc-900/80 border border-zinc-800 space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-amber-400">
                  1-Tap Silent Kiosk Printing (Windows Chrome)
                </span>
                <button
                  type="button"
                  onClick={copyKioskCmd}
                  className="text-[11px] text-zinc-300 hover:text-white inline-flex items-center gap-1"
                >
                  {copiedCmd ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                  {copiedCmd ? 'Copied' : 'Copy'}
                </button>
              </div>
              <p className="text-[11px] text-zinc-400 leading-relaxed">
                Launch Chrome with <code className="text-zinc-200">--kiosk-printing</code> so Step 9 prints to your default 4×6 thermal printer immediately with zero popup dialog.
              </p>
            </div>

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
                Exit Kiosk to Admin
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
        )}
      </div>
    </div>
  );
}
