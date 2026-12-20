import { useEffect, useMemo, useRef, useState } from 'react';
import { Check, Upload, ArrowRight, RotateCcw, Layers, X, Eraser, Undo2 } from 'lucide-react';
import {
  BACKDROP_CATEGORIES,
  READY_BACKDROPS,
  getPresetThumbnailDataUrl,
} from '../../data/backdrops';
import { compositeStudioPortrait } from '../../lib/compositor';
import { CameraLoader } from '../BrandMark';

/**
 * Optimizes an uploaded custom backdrop file to print-ready HD (max 1920px longest edge)
 * so huge 15-25 MB Photoshop/Canva files load instantaneously and save cleanly per event.
 */
function fileToOptimizedBackdropDataUrl(file, maxEdge = 1920) {
  return new Promise((resolve, reject) => {
    const objUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const srcW = img.naturalWidth || img.width;
        const srcH = img.naturalHeight || img.height;
        const scale = Math.min(1, maxEdge / Math.max(srcW, srcH));
        const w = Math.max(1, Math.round(srcW * scale));
        const h = Math.max(1, Math.round(srcH * scale));

        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, w, h);

        resolve(canvas.toDataURL('image/jpeg', 0.9));
      } catch (err) {
        reject(err);
      } finally {
        URL.revokeObjectURL(objUrl);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objUrl);
      reject(new Error('Could not decode uploaded backdrop image.'));
    };
    img.src = objUrl;
  });
}

export default function KioskBackdropStep({
  t,
  lang = 'en',
  event,
  studioName,
  groupType,
  cutoutDataUrl,
  onCutoutUpdated,
  selectedPresetId,
  customBackdrops,
  selectedCustomId,
  onSelectCutoutOnly,
  onSelectPreset,
  onSelectCustom,
  onAddCustomBackdrops,
  onRemoveCustomBackdrop,
  onFinalize,
  onRetake,
  finalizing = false,
}) {
  const [category, setCategory] = useState('all');
  const [uploadingBg, setUploadingBg] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [livePreviewUrl, setLivePreviewUrl] = useState('');
  const [eraseMode, setEraseMode] = useState(false);
  const [brushSize, setBrushSize] = useState(44);
  const [canUndoErase, setCanUndoErase] = useState(false);
  const [cursorPos, setCursorPos] = useState(null);
  const fileInputRef = useRef(null);
  const eraseCanvasRef = useRef(null);
  const eraseHistoryRef = useRef([]);
  const isDrawingRef = useRef(false);
  const lastPointRef = useRef(null);
  const initialCutoutRef = useRef(cutoutDataUrl);

  useEffect(() => {
    if (!initialCutoutRef.current && cutoutDataUrl) {
      initialCutoutRef.current = cutoutDataUrl;
    }
  }, [cutoutDataUrl]);

  // Load current cutout onto the interactive eraser canvas whenever Erase Mode is turned on
  useEffect(() => {
    if (!eraseMode || !cutoutDataUrl) return undefined;
    let active = true;
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (!active || !eraseCanvasRef.current) return;
      const canvas = eraseCanvasRef.current;
      canvas.width = img.naturalWidth || img.width;
      canvas.height = img.naturalHeight || img.height;
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      eraseHistoryRef.current = [];
      setCanUndoErase(false);
    };
    img.src = cutoutDataUrl;
    return () => {
      active = false;
    };
  }, [eraseMode, cutoutDataUrl]);

  const getCanvasPoint = (e) => {
    const canvas = eraseCanvasRef.current;
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
      displayX: e.clientX - rect.left,
      displayY: e.clientY - rect.top,
      scale: canvas.width / rect.width,
    };
  };

  const eraseDabAt = (ctx, x, y, radiusPx) => {
    ctx.save();
    ctx.globalCompositeOperation = 'destination-out';
    const grad = ctx.createRadialGradient(x, y, radiusPx * 0.45, x, y, radiusPx);
    grad.addColorStop(0, 'rgba(0,0,0,1)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, radiusPx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  const handleErasePointerDown = (e) => {
    const canvas = eraseCanvasRef.current;
    if (!canvas) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const pt = getCanvasPoint(e);
    if (!pt) return;

    const ctx = canvas.getContext('2d');
    // Save snapshot for Undo (keep up to 10 steps)
    try {
      const snap = ctx.getImageData(0, 0, canvas.width, canvas.height);
      eraseHistoryRef.current.push(snap);
      if (eraseHistoryRef.current.length > 10) {
        eraseHistoryRef.current.shift();
      }
      setCanUndoErase(true);
    } catch {
      // Ignore memory errors on very huge canvases
    }

    isDrawingRef.current = true;
    lastPointRef.current = pt;
    eraseDabAt(ctx, pt.x, pt.y, (brushSize / 2) * pt.scale);
  };

  const handleErasePointerMove = (e) => {
    const pt = getCanvasPoint(e);
    if (!pt) return;
    setCursorPos({ x: pt.displayX, y: pt.displayY });
    if (!isDrawingRef.current || !eraseCanvasRef.current) return;

    const ctx = eraseCanvasRef.current.getContext('2d');
    const prev = lastPointRef.current || pt;
    const dx = pt.x - prev.x;
    const dy = pt.y - prev.y;
    const dist = Math.hypot(dx, dy);
    const radiusPx = (brushSize / 2) * pt.scale;
    const step = Math.max(2, radiusPx * 0.25);
    const steps = Math.max(1, Math.ceil(dist / step));

    for (let i = 1; i <= steps; i += 1) {
      const t = i / steps;
      eraseDabAt(ctx, prev.x + dx * t, prev.y + dy * t, radiusPx);
    }
    lastPointRef.current = pt;
  };

  const handleErasePointerUp = () => {
    isDrawingRef.current = false;
    lastPointRef.current = null;
  };

  const handleUndoErase = () => {
    const canvas = eraseCanvasRef.current;
    const snap = eraseHistoryRef.current.pop();
    if (!canvas || !snap) return;
    canvas.getContext('2d').putImageData(snap, 0, 0);
    setCanUndoErase(eraseHistoryRef.current.length > 0);
  };

  const handleApplyErasedCutout = () => {
    const canvas = eraseCanvasRef.current;
    if (!canvas || !onCutoutUpdated) {
      setEraseMode(false);
      return;
    }
    canvas.toBlob((blob) => {
      if (blob) {
        onCutoutUpdated(URL.createObjectURL(blob));
      } else {
        onCutoutUpdated(canvas.toDataURL('image/png'));
      }
      setEraseMode(false);
      setCursorPos(null);
    }, 'image/png');
  };

  const handleResetCutout = () => {
    if (initialCutoutRef.current && onCutoutUpdated) {
      onCutoutUpdated(initialCutoutRef.current);
    }
    setEraseMode(false);
    setCursorPos(null);
  };

  const isViewingCutoutOnly = !selectedPresetId && !selectedCustomId;
  const hasChosenBackdrop = Boolean(selectedPresetId || selectedCustomId);

  const filteredPresets = useMemo(() => {
    if (category === 'all') return READY_BACKDROPS;
    return READY_BACKDROPS.filter((b) => b.category === category);
  }, [category]);

  // Instant (<15ms) Live Studio Preview whenever the guest taps any backdrop or "Removed BG Cutout"!
  useEffect(() => {
    if (!cutoutDataUrl) return undefined;
    let active = true;

    const activeCustom = selectedCustomId
      ? customBackdrops.find((c) => c.id === selectedCustomId)
      : null;
    const activePreset =
      !activeCustom && selectedPresetId
        ? READY_BACKDROPS.find((b) => b.id === selectedPresetId) || null
        : null;

    compositeStudioPortrait({
      cutoutDataUrl,
      backdropPreset: activePreset,
      customBackdropDataUrl: activeCustom?.dataUrl || null,
      cutoutOnly: !activeCustom && !activePreset,
      previewOnly: true,
      groupType,
      event,
      studioName,
    })
      .then((res) => {
        if (active && res?.previewUrl) {
          setLivePreviewUrl(res.previewUrl);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [
    cutoutDataUrl,
    selectedPresetId,
    selectedCustomId,
    customBackdrops,
    groupType,
    event,
    studioName,
  ]);

  const activeStageLabel = useMemo(() => {
    if (selectedCustomId) {
      return customBackdrops.find((c) => c.id === selectedCustomId)?.name || 'Custom Backdrop';
    }
    if (selectedPresetId) {
      const found = READY_BACKDROPS.find((b) => b.id === selectedPresetId);
      return found ? found.name[lang] || found.name.en : '';
    }
    return t.viewCutoutBtn || 'Removed BG Cutout';
  }, [selectedCustomId, customBackdrops, selectedPresetId, lang, t]);

  const handleBackdropFilesSelected = async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setUploadingBg(true);
    setUploadError('');

    try {
      const added = [];
      for (let i = 0; i < files.length; i += 1) {
        const f = files[i];
        // eslint-disable-next-line no-await-in-loop
        const dataUrl = await fileToOptimizedBackdropDataUrl(f);
        const cleanName = f.name.replace(/\.[^.]+$/, '').slice(0, 40) || 'Custom Backdrop';
        added.push({
          id: `custom-${Date.now()}-${i}`,
          name: cleanName,
          dataUrl,
        });
      }
      if (added.length > 0) {
        onAddCustomBackdrops(added);
      }
    } catch (err) {
      setUploadError(err?.message || 'Failed to load backdrop image.');
    } finally {
      setUploadingBg(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="w-full max-w-7xl mx-auto flex flex-col gap-4">
      {/* Top Studio Title & 1-Click Upload Custom Backdrop Trigger */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h2 className="text-xl sm:text-2xl font-extrabold text-white">{t.backdropTitle}</h2>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-[11px] font-semibold text-emerald-300">
              <Check className="w-3 h-3 stroke-[3]" />
              {t.cutoutReadyBadge}
            </span>
          </div>
          <p className="text-xs sm:text-sm text-zinc-400 mt-0.5">{t.backdropSub}</p>
        </div>

        <div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            onChange={handleBackdropFilesSelected}
            className="hidden"
          />
          <button
            type="button"
            disabled={uploadingBg}
            onClick={() => fileInputRef.current?.click()}
            className="h-11 px-4 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/50 text-amber-300 text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition disabled:opacity-50"
          >
            <Upload className="w-4 h-4 text-amber-400" />
            {uploadingBg ? 'Loading Backdrop...' : t.uploadBackdropBtn}
          </button>
        </div>
      </div>

      {uploadError && <p className="text-xs text-red-400">{uploadError}</p>}

      {/* Split Interactive Live Studio: Left = Live Subject Preview, Right = Uploaded & 20 Ready-Made Backdrops */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT: LIVE PORTRAIT STAGE (Shows Removed-BG Cutout first, then swaps backdrops live!) */}
        <div className="lg:col-span-5 rounded-2xl bg-[#111113] border border-zinc-800 p-3.5 sm:p-4 flex flex-col items-center gap-3 shadow-2xl">
          <div className="w-full flex items-center justify-between gap-2 px-1">
            <span className="text-xs font-semibold text-zinc-200 truncate">
              {eraseMode ? 'Swipe over objects to erase' : activeStageLabel}
            </span>
            <div className="flex items-center gap-1.5 shrink-0">
              {onCutoutUpdated && (
                <button
                  type="button"
                  onClick={() => {
                    if (eraseMode) {
                      handleApplyErasedCutout();
                    } else {
                      setEraseMode(true);
                    }
                  }}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border inline-flex items-center gap-1.5 transition ${
                    eraseMode
                      ? 'bg-amber-500 text-zinc-950 border-amber-400'
                      : 'bg-[#18181B] border-zinc-800 text-zinc-300 hover:border-amber-500/60 hover:text-amber-300'
                  }`}
                >
                  <Eraser className="w-3 h-3" />
                  {eraseMode ? 'Done' : 'Erase'}
                </button>
              )}
              {!eraseMode && (
                <button
                  type="button"
                  onClick={onSelectCutoutOnly}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border inline-flex items-center gap-1.5 transition ${
                    isViewingCutoutOnly
                      ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                      : 'bg-[#18181B] border-zinc-800 text-zinc-300 hover:border-zinc-700'
                  }`}
                >
                  <Layers className="w-3 h-3" />
                  {t.viewCutoutBtn}
                </button>
              )}
            </div>
          </div>

          <div
            className="relative w-full rounded-xl overflow-hidden bg-[#09090B] border border-zinc-800 flex items-center justify-center min-h-[260px] max-h-[48vh]"
            style={
              eraseMode
                ? {
                    backgroundImage:
                      'linear-gradient(45deg, #18181b 25%, transparent 25%), linear-gradient(-45deg, #18181b 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #18181b 75%), linear-gradient(-45deg, transparent 75%, #18181b 75%)',
                    backgroundSize: '20px 20px',
                    backgroundPosition: '0 0, 0 10px, 10px -10px, -10px 0',
                  }
                : undefined
            }
          >
            {eraseMode ? (
              <div className="relative flex items-center justify-center max-h-[48vh] overflow-hidden">
                <canvas
                  ref={eraseCanvasRef}
                  onPointerDown={handleErasePointerDown}
                  onPointerMove={handleErasePointerMove}
                  onPointerUp={handleErasePointerUp}
                  onPointerCancel={handleErasePointerUp}
                  onPointerLeave={() => {
                    handleErasePointerUp();
                    setCursorPos(null);
                  }}
                  className="max-h-[48vh] max-w-full w-auto h-auto touch-none cursor-none select-none block"
                />
                {cursorPos && (
                  <div
                    className="pointer-events-none absolute rounded-full border-2 border-amber-400 bg-amber-400/20 shadow-[0_0_8px_rgba(251,191,36,0.5)]"
                    style={{
                      width: `${brushSize}px`,
                      height: `${brushSize}px`,
                      left: `${cursorPos.x - brushSize / 2}px`,
                      top: `${cursorPos.y - brushSize / 2}px`,
                    }}
                  />
                )}
              </div>
            ) : livePreviewUrl ? (
              <img
                src={livePreviewUrl}
                alt="Live Backdrop Try-On"
                className="max-h-[48vh] w-auto object-contain transition-opacity duration-150"
              />
            ) : (
              <div className="py-16">
                <CameraLoader size="md" />
              </div>
            )}
          </div>

          {eraseMode && (
            <div className="w-full flex items-center justify-between gap-2 px-1 py-1 rounded-xl bg-[#18181B] border border-zinc-800">
              <div className="flex items-center gap-2 pl-2 flex-1 min-w-0">
                <span className="text-[11px] font-medium text-zinc-400 shrink-0">Brush</span>
                <input
                  type="range"
                  min={16}
                  max={120}
                  value={brushSize}
                  onChange={(e) => setBrushSize(Number(e.target.value))}
                  className="w-full accent-amber-500 h-1.5"
                />
              </div>
              <div className="flex items-center gap-1 pr-1 shrink-0">
                <button
                  type="button"
                  disabled={!canUndoErase}
                  onClick={handleUndoErase}
                  className="h-7 px-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-[11px] font-semibold text-zinc-200 inline-flex items-center gap-1 disabled:opacity-40"
                >
                  <Undo2 className="w-3 h-3" />
                  Undo
                </button>
                <button
                  type="button"
                  onClick={handleResetCutout}
                  className="h-7 px-2 rounded-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700 text-[11px] font-semibold text-zinc-300"
                >
                  Reset
                </button>
              </div>
            </div>
          )}

          {/* Primary Actions Right Under the Live Portrait */}
          <div className="w-full flex flex-wrap items-center justify-between gap-2.5 pt-1">
            <button
              type="button"
              disabled={finalizing}
              onClick={onRetake}
              className="h-11 px-4 rounded-xl bg-[#18181B] hover:bg-zinc-800 border border-zinc-700 text-xs sm:text-sm font-semibold text-zinc-200 inline-flex items-center gap-1.5 transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              {t.retakeBtn}
            </button>

            <button
              type="button"
              onClick={onFinalize}
              disabled={!hasChosenBackdrop || finalizing}
              className="flex-1 h-12 px-5 rounded-xl studio-primary-btn text-xs sm:text-sm font-extrabold inline-flex items-center justify-center gap-2 shadow-[0_0_25px_rgba(245,158,11,0.3)] transition disabled:opacity-40"
            >
              <span>
                {finalizing
                  ? 'Rendering 300-DPI Print...'
                  : hasChosenBackdrop
                  ? t.continueWithBackdrop
                  : t.pickBackdropPrompt}
              </span>
              {hasChosenBackdrop && <ArrowRight className="w-4 h-4 shrink-0" />}
            </button>
          </div>
        </div>

        {/* RIGHT: UPLOADED CUSTOM BACKDROPS + CATEGORY FILTERS + 20 READY-MADE BACKDROPS */}
        <div className="lg:col-span-7 flex flex-col gap-3">
          {/* Uploaded Custom Backdrops Row (Saved per Event!) */}
          {customBackdrops.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-400">
                {t.uploadedBackdropsLabel || 'Uploaded Custom Backdrops'}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-2.5">
                {customBackdrops.map((cb) => {
                  const active = selectedCustomId === cb.id;
                  return (
                    <div
                      key={cb.id}
                      onClick={() => onSelectCustom(cb.id)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') onSelectCustom(cb.id);
                      }}
                      className={`group relative rounded-xl overflow-hidden aspect-[3/2] border-2 text-left cursor-pointer transition ${
                        active
                          ? 'border-amber-400 ring-2 ring-amber-500/40 scale-[1.01]'
                          : 'border-zinc-800 hover:border-zinc-600'
                      }`}
                    >
                      <img src={cb.dataUrl} alt={cb.name} className="w-full h-full object-cover" />
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/50 to-transparent p-2">
                        <div className="text-[11px] font-semibold text-white truncate">
                          {cb.name}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          onRemoveCustomBackdrop?.(cb.id);
                        }}
                        title="Remove uploaded backdrop"
                        className="absolute top-1.5 left-1.5 w-5 h-5 rounded-full bg-black/75 hover:bg-red-600 text-zinc-200 flex items-center justify-center opacity-0 group-hover:opacity-100 transition"
                      >
                        <X className="w-3 h-3" />
                      </button>

                      {active && (
                        <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-amber-500 text-zinc-950 flex items-center justify-center shadow">
                          <Check className="w-3 h-3 stroke-[3]" />
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Category Filter Tabs */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {BACKDROP_CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap border transition ${
                  category === cat.id
                    ? 'bg-amber-500 text-zinc-950 border-amber-400'
                    : 'bg-[#111113] text-zinc-300 border-zinc-800 hover:border-zinc-700'
                }`}
              >
                {cat.label[lang] || cat.label.en}
              </button>
            ))}
          </div>

          {/* 20 Ready-Made Studio Backdrops Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-2.5 max-h-[48vh] overflow-y-auto pr-1">
            {filteredPresets.map((preset) => {
              const active = !selectedCustomId && selectedPresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onSelectPreset(preset.id)}
                  className={`group relative rounded-xl overflow-hidden aspect-[3/2] border-2 text-left transition ${
                    active
                      ? 'border-amber-400 ring-2 ring-amber-500/40 scale-[1.01]'
                      : 'border-zinc-800 hover:border-zinc-600'
                  }`}
                >
                  <img
                    src={preset.imageUrl || getPresetThumbnailDataUrl(preset)}
                    onError={(e) => {
                      const fallback = getPresetThumbnailDataUrl(preset);
                      if (e.currentTarget.src !== fallback) {
                        e.currentTarget.src = fallback;
                      }
                    }}
                    alt={preset.name[lang] || preset.name.en}
                    loading="lazy"
                    className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                  />
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/45 to-transparent p-2">
                    <div className="text-[11px] font-semibold text-zinc-100 leading-snug line-clamp-1">
                      {preset.name[lang] || preset.name.en}
                    </div>
                  </div>
                  {active && (
                    <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-amber-500 text-zinc-950 flex items-center justify-center shadow">
                      <Check className="w-3 h-3 stroke-[3]" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
