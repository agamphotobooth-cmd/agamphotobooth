import { useEffect, useMemo, useState } from 'react';
import { Sparkles, Check, Wand2, ArrowRight, RotateCcw, Layers } from 'lucide-react';
import {
  BACKDROP_CATEGORIES,
  READY_BACKDROPS,
  CUSTOM_STYLE_CHIPS,
  getPresetThumbnailDataUrl,
} from '../../data/backdrops';
import { generateCustomAiBackdrop } from '../../lib/api';
import { compositeStudioPortrait, getPrintCanvasDimensions } from '../../lib/compositor';
import { CameraLoader } from '../BrandMark';

export default function KioskBackdropStep({
  t,
  lang = 'en',
  event,
  studioName,
  groupType,
  cutoutDataUrl,
  accessToken,
  selectedPresetId,
  customBackdrops,
  selectedCustomId,
  onSelectCutoutOnly,
  onSelectPreset,
  onSelectCustom,
  onAddCustomBackdrop,
  onFinalize,
  onRetake,
  finalizing = false,
}) {
  const [category, setCategory] = useState('all');
  const [showCustomCreator, setShowCustomCreator] = useState(false);
  const [prompt, setPrompt] = useState('');
  const [selectedStyle, setSelectedStyle] = useState('Royal Palace');
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState('');
  const [livePreviewUrl, setLivePreviewUrl] = useState('');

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
      return customBackdrops.find((c) => c.id === selectedCustomId)?.prompt || 'Custom AI Backdrop';
    }
    if (selectedPresetId) {
      const found = READY_BACKDROPS.find((b) => b.id === selectedPresetId);
      return found ? found.name[lang] || found.name.en : '';
    }
    return t.viewCutoutBtn || 'Removed BG Cutout';
  }, [selectedCustomId, customBackdrops, selectedPresetId, lang, t]);

  const handleGenerateCustom = async (e) => {
    e.preventDefault();
    if (!prompt.trim() || prompt.trim().length < 3) return;
    setGenerating(true);
    setGenError('');
    try {
      const { orientation } = getPrintCanvasDimensions(event);
      const res = await generateCustomAiBackdrop(accessToken, {
        prompt: prompt.trim(),
        style: selectedStyle,
        orientation,
      });
      const item = {
        id: `custom-${Date.now()}`,
        prompt: prompt.trim(),
        dataUrl: res.dataUrl,
        provider: res.provider,
      };
      onAddCustomBackdrop(item);
      setShowCustomCreator(false);
      setPrompt('');
    } catch (err) {
      setGenError(err.message || 'Could not generate custom backdrop.');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="w-full max-w-7xl mx-auto flex flex-col gap-4">
      {/* Top Studio Title & Custom AI Trigger */}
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

        <button
          type="button"
          onClick={() => setShowCustomCreator((v) => !v)}
          className="h-10 px-4 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/50 text-amber-300 text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition"
        >
          <Wand2 className="w-4 h-4 text-amber-400" />
          {t.customAiBtn}
        </button>
      </div>

      {/* Custom AI Backdrop Generator Drawer */}
      {showCustomCreator && (
        <form
          onSubmit={handleGenerateCustom}
          className="rounded-2xl bg-[#111113] border border-amber-500/40 p-4 space-y-3 shadow-xl"
        >
          <div className="flex flex-wrap items-center gap-2">
            {CUSTOM_STYLE_CHIPS.map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={() => setSelectedStyle(chip.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium border transition ${
                  selectedStyle === chip.id
                    ? 'bg-amber-500 text-zinc-950 border-amber-400 font-semibold'
                    : 'bg-[#18181B] text-zinc-300 border-zinc-800 hover:border-zinc-700'
                }`}
              >
                {chip.label[lang] || chip.label.en}
              </button>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              maxLength={240}
              placeholder={t.customPromptPlaceholder}
              disabled={generating}
              className="flex-1 h-11 px-4 rounded-xl bg-[#18181B] border border-zinc-700 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-amber-500"
            />
            <button
              type="submit"
              disabled={generating || prompt.trim().length < 3}
              className="h-11 px-5 rounded-xl studio-primary-btn text-xs sm:text-sm font-bold inline-flex items-center justify-center gap-2 shrink-0 transition disabled:opacity-50"
            >
              <Sparkles className="w-4 h-4" />
              {generating ? t.generatingBackdrop : t.generateBtn}
            </button>
          </div>

          {generating && (
            <div className="py-1 flex items-center gap-3 text-xs text-amber-300">
              <CameraLoader size="sm" />
              <span>{t.generatingBackdrop}</span>
            </div>
          )}
          {genError && <p className="text-xs text-red-400">{genError}</p>}
        </form>
      )}

      {/* Split Interactive Live Studio: Left = Live Subject Preview, Right = 20 Backdrops Picker */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* LEFT: LIVE PORTRAIT STAGE (Shows Removed-BG Cutout first, then swaps backdrops live!) */}
        <div className="lg:col-span-5 rounded-2xl bg-[#111113] border border-zinc-800 p-3.5 sm:p-4 flex flex-col items-center gap-3 shadow-2xl">
          <div className="w-full flex items-center justify-between gap-2 px-1">
            <span className="text-xs font-semibold text-zinc-200 truncate">
              {activeStageLabel}
            </span>
            <button
              type="button"
              onClick={onSelectCutoutOnly}
              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border inline-flex items-center gap-1.5 shrink-0 transition ${
                isViewingCutoutOnly
                  ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                  : 'bg-[#18181B] border-zinc-800 text-zinc-300 hover:border-zinc-700'
              }`}
            >
              <Layers className="w-3 h-3" />
              {t.viewCutoutBtn}
            </button>
          </div>

          <div className="relative w-full rounded-xl overflow-hidden bg-[#09090B] border border-amber-500/35 flex items-center justify-center min-h-[260px] max-h-[48vh]">
            {livePreviewUrl ? (
              <img
                src={livePreviewUrl}
                alt="Live AI Backdrop Try-On"
                className="max-h-[48vh] w-auto object-contain transition-opacity duration-150"
              />
            ) : (
              <div className="py-16">
                <CameraLoader size="md" />
              </div>
            )}
          </div>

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

        {/* RIGHT: CATEGORY FILTERS + CUSTOM & 20 READY-MADE BACKDROPS */}
        <div className="lg:col-span-7 flex flex-col gap-3">
          {/* Custom Generated Backdrops Row (if any created in this session) */}
          {customBackdrops.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-amber-400">
                Custom AI Backdrops
              </div>
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                {customBackdrops.map((cb) => {
                  const active = selectedCustomId === cb.id;
                  return (
                    <button
                      key={cb.id}
                      type="button"
                      onClick={() => onSelectCustom(cb.id)}
                      className={`group relative rounded-xl overflow-hidden aspect-[3/2] border-2 text-left transition ${
                        active
                          ? 'border-amber-400 ring-2 ring-amber-500/40 scale-[1.01]'
                          : 'border-zinc-800 hover:border-zinc-600'
                      }`}
                    >
                      <img src={cb.dataUrl} alt={cb.prompt} className="w-full h-full object-cover" />
                      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/50 to-transparent p-2">
                        <div className="text-[11px] font-semibold text-white truncate">
                          {cb.prompt}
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
              const thumb = getPresetThumbnailDataUrl(preset);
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
                    src={thumb}
                    alt={preset.name[lang] || preset.name.en}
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
