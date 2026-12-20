import { useEffect, useRef, useState } from 'react';
import { X, Sparkles, CheckCircle2, Loader2 } from 'lucide-react';
import { removePhotoBackground, getCachedCutout } from '../lib/bgRemoval';
import { compositeStudioPortrait } from '../lib/compositor';
import { signPhotoUpload, confirmPhotoUpload } from '../lib/api';
import { READY_BACKDROPS } from '../data/backdrops';
import { getKioskStrings } from '../i18n/kioskTranslations';
import KioskBackdropStep from './kiosk/KioskBackdropStep';

async function urlToDataUrl(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Could not load photo (${res.status})`);
  const blob = await res.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

export default function EditBackdropModal({
  photo,
  event,
  accessToken,
  studioName = 'AGAM WEDDING STUDIO',
  onClose,
  onSaved,
}) {
  const [stage, setStage] = useState('removing'); // 'removing' | 'studio' | 'error'
  const [rawDataUrl, setRawDataUrl] = useState('');
  const [cutoutUrl, setCutoutUrl] = useState('');
  const [progress, setProgress] = useState(0);
  const [errorMsg, setErrorMsg] = useState('');
  const [saving, setSaving] = useState(false);

  const [selectedPresetId, setSelectedPresetId] = useState(null);
  const [customBackdrops, setCustomBackdrops] = useState([]);
  const [selectedCustomId, setSelectedCustomId] = useState(null);

  const targetProgressRef = useRef(0);
  const tickCountRef = useRef(0);
  const readyCutoutRef = useRef(null);

  const t = getKioskStrings('en');

  // Load saved custom backdrops for this event
  useEffect(() => {
    if (!event?.id || !photo) return;
    try {
      const saved = localStorage.getItem(`agam_custom_bgs_${event.id}`);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) setCustomBackdrops(parsed);
      }
    } catch {
      // Ignore malformed storage
    }
  }, [event?.id, photo]);

  const persistCustomBackdrops = (nextList) => {
    setCustomBackdrops(nextList);
    if (!event?.id) return;
    try {
      localStorage.setItem(`agam_custom_bgs_${event.id}`, JSON.stringify(nextList));
    } catch {
      // Keep in memory if quota exceeded
    }
  };

  // Smooth 60-FPS 1%->100% progress ticker while Web Worker runs RMBG-1.4
  useEffect(() => {
    if (!photo || stage !== 'removing') return undefined;
    let finishTimer = null;

    const ticker = setInterval(() => {
      tickCountRef.current += 1;
      const target = targetProgressRef.current;

      setProgress((prev) => {
        if (prev >= 100) return 100;
        if (target >= 100) {
          const next = Math.min(100, prev + 3);
          if (next === 100 && !finishTimer && readyCutoutRef.current) {
            finishTimer = setTimeout(() => {
              if (readyCutoutRef.current) {
                setCutoutUrl(readyCutoutRef.current);
                setStage('studio');
              }
            }, 180);
          }
          return next;
        }
        if (prev >= target) return prev;
        if (prev < 42) return prev + 1;
        if (prev < 68) return tickCountRef.current % 2 === 0 ? prev + 1 : prev;
        if (prev < 84) return tickCountRef.current % 3 === 0 ? prev + 1 : prev;
        return tickCountRef.current % 5 === 0 ? prev + 1 : prev;
      });
    }, 35);

    return () => {
      clearInterval(ticker);
      if (finishTimer) clearTimeout(finishTimer);
    };
  }, [photo, stage]);

  // Run BRIA RMBG-1.4 background removal when modal opens for a photo (instant if cached)
  useEffect(() => {
    if (!photo?.public_url) return undefined;
    let active = true;

    setSelectedPresetId(null);
    setSelectedCustomId(null);
    setErrorMsg('');

    const cachedCutout = getCachedCutout(photo.public_url);
    if (cachedCutout) {
      setRawDataUrl(photo.public_url);
      setCutoutUrl(cachedCutout);
      readyCutoutRef.current = cachedCutout;
      setProgress(100);
      targetProgressRef.current = 100;
      setStage('studio');
      return undefined;
    }

    setStage('removing');
    setRawDataUrl('');
    setCutoutUrl('');
    setProgress(1);
    targetProgressRef.current = 86;
    tickCountRef.current = 0;
    readyCutoutRef.current = null;

    async function run() {
      try {
        const dataUrl = await urlToDataUrl(photo.public_url);
        if (!active) return;
        setRawDataUrl(dataUrl);

        const cutout = await removePhotoBackground(dataUrl, {
          accessToken,
          cloudBgEnabled: false,
          cacheKey: photo.public_url,
          onProgress: (pct) => {
            if (active) {
              targetProgressRef.current = Math.max(targetProgressRef.current, Math.min(92, pct));
            }
          },
        });
        if (!active) return;
        readyCutoutRef.current = cutout;
        targetProgressRef.current = 100;
      } catch (err) {
        if (active) {
          setErrorMsg(err?.message || 'Background removal failed. Please try again.');
          setStage('error');
        }
      }
    }

    run();
    return () => {
      active = false;
    };
  }, [photo?.id, photo?.public_url, accessToken]);

  if (!photo || !event) return null;

  const handleSaveEditedPhoto = async () => {
    if (!cutoutUrl || (!selectedPresetId && !selectedCustomId)) return;
    setSaving(true);
    setErrorMsg('');

    try {
      const activeCustom = selectedCustomId
        ? customBackdrops.find((c) => c.id === selectedCustomId)
        : null;
      const activePreset = !activeCustom
        ? READY_BACKDROPS.find((b) => b.id === selectedPresetId) || READY_BACKDROPS[0]
        : null;

      const composited = await compositeStudioPortrait({
        cutoutDataUrl: cutoutUrl,
        backdropPreset: activePreset,
        customBackdropDataUrl: activeCustom?.dataUrl || null,
        previewOnly: false,
        groupType: 'couple',
        event,
        studioName,
      });

      const { signedUrl, storagePath } = await signPhotoUpload(accessToken, {
        eventId: event.id,
        mimeType: 'image/jpeg',
        fileSize: composited.blob.size,
      });

      const putRes = await fetch(signedUrl, {
        method: 'PUT',
        headers: { 'Content-Type': 'image/jpeg' },
        body: composited.blob,
      });
      if (!putRes.ok) {
        throw new Error(`Storage upload failed (${putRes.status})`);
      }

      const backdropId = selectedCustomId ? 'custom_upload' : selectedPresetId;
      const { photo: saved } = await confirmPhotoUpload(accessToken, {
        eventId: event.id,
        storagePath,
        fileSize: composited.blob.size,
        source: 'gallery_edit',
        backdropId,
      });

      onSaved?.(saved);
      onClose();
    } catch (err) {
      setErrorMsg(err?.message || 'Failed to save edited photo.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-6 overflow-y-auto"
      onClick={() => !saving && onClose()}
    >
      <div
        className="relative w-full max-w-7xl max-h-[94vh] overflow-y-auto rounded-2xl bg-[#0B0B0D] border border-zinc-800 shadow-2xl text-zinc-100"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Bar */}
        <div className="sticky top-0 z-20 px-5 py-3.5 border-b border-zinc-800 bg-[#0B0B0D]/95 backdrop-blur-md flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-4 h-4 text-amber-400" />
            <h2 className="text-sm sm:text-base font-bold text-white">
              Edit Photo — Remove BG & Change Backdrop
            </h2>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            aria-label="Close editor"
            className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 sm:p-6">
          {stage === 'removing' && (
            <div className="max-w-2xl mx-auto py-8">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-center bg-[#111113] border border-zinc-800/90 rounded-2xl p-5 sm:p-6">
                <div className="sm:col-span-5 relative rounded-xl overflow-hidden aspect-[3/4] max-h-[260px] mx-auto w-full max-w-[210px] sm:max-w-none bg-black border border-amber-500/40">
                  {rawDataUrl ? (
                    <img src={rawDataUrl} alt="Source" className="w-full h-full object-cover opacity-90" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <Loader2 className="w-6 h-6 text-amber-400 animate-spin" />
                    </div>
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-black/25" />
                  <div
                    className="absolute inset-x-0 h-1 bg-gradient-to-r from-transparent via-amber-400 to-transparent shadow-[0_0_16px_4px_rgba(245,158,11,0.85)] animate-laser-scan"
                    aria-hidden="true"
                  />
                </div>

                <div className="sm:col-span-7 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-[11px] font-semibold text-amber-400">
                      <Sparkles className="w-3 h-3" />
                      Removing Background
                    </span>
                    <span className="text-sm font-black font-mono text-amber-400">{progress}%</span>
                  </div>

                  <div>
                    <h3 className="text-lg font-extrabold text-white">Preparing Your Cutout...</h3>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      Faces, attire, and jewelry stay 100% original and untouched.
                    </p>
                  </div>

                  <div className="w-full h-2.5 rounded-full bg-zinc-800 overflow-hidden p-0.5">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-amber-600 via-amber-400 to-yellow-300 transition-[width] duration-75 ease-linear"
                      style={{ width: `${progress}%` }}
                    />
                  </div>

                  <div className="space-y-2 text-xs">
                    <div className="flex items-center gap-2 text-emerald-400 font-medium">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>Original photo loaded</span>
                    </div>
                    <div className="flex items-center gap-2 text-amber-300 font-medium">
                      <Loader2 className="w-4 h-4 shrink-0 animate-spin" />
                      <span>Cutting out subjects cleanly</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {stage === 'error' && (
            <div className="max-w-md mx-auto py-12 text-center space-y-4">
              <p className="text-sm text-red-400">{errorMsg}</p>
              <button
                type="button"
                onClick={onClose}
                className="h-10 px-5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-semibold text-white"
              >
                Close Editor
              </button>
            </div>
          )}

          {stage === 'studio' && cutoutUrl && (
            <div className="space-y-3">
              {errorMsg && <p className="text-xs text-red-400 text-center">{errorMsg}</p>}
              <KioskBackdropStep
                t={{
                  ...t,
                  continueWithBackdrop: 'Save New Photo to Gallery',
                  retakeBtn: 'Cancel',
                }}
                lang="en"
                event={event}
                studioName={studioName}
                groupType="couple"
                cutoutDataUrl={cutoutUrl}
                onCutoutUpdated={(nextUrl) => setCutoutUrl(nextUrl)}
                selectedPresetId={selectedPresetId}
                customBackdrops={customBackdrops}
                selectedCustomId={selectedCustomId}
                onSelectCutoutOnly={() => {
                  setSelectedPresetId(null);
                  setSelectedCustomId(null);
                }}
                onSelectPreset={(presetId) => {
                  setSelectedCustomId(null);
                  setSelectedPresetId(presetId);
                }}
                onSelectCustom={(customId) => {
                  setSelectedCustomId(customId);
                }}
                onAddCustomBackdrops={(items) => {
                  const next = [...items, ...customBackdrops];
                  persistCustomBackdrops(next);
                  setSelectedCustomId(items[0].id);
                }}
                onRemoveCustomBackdrop={(removeId) => {
                  const next = customBackdrops.filter((c) => c.id !== removeId);
                  persistCustomBackdrops(next);
                  if (selectedCustomId === removeId) {
                    setSelectedCustomId(null);
                  }
                }}
                onFinalize={handleSaveEditedPhoto}
                onRetake={onClose}
                finalizing={saving}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
