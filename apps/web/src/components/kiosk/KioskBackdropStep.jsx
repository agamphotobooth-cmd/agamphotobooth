import { useMemo, useState } from 'react';
import { Sparkles, Check, Wand2, ArrowRight } from 'lucide-react';
import {
  BACKDROP_CATEGORIES,
  READY_BACKDROPS,
  CUSTOM_STYLE_CHIPS,
  getPresetThumbnailDataUrl,
} from '../../data/backdrops';
import { generateCustomAiBackdrop } from '../../lib/api';
import { getPrintCanvasDimensions } from '../../lib/compositor';
import { CameraLoader } from '../BrandMark';

export default function KioskBackdropStep({
  t,
  lang = 'en',
  event,
  accessToken,
  selectedPresetId,
  customBackdrops,
  selectedCustomId,
  onSelectPreset,
  onSelectCustom,
  onAddCustomBackdrop,
  onContinue,
  onBack,
}) {
  const [category, setCategory] = useState('all');
  const [showCustomCreator, setShowCustomCreator] = useState(false);
  const [prompt, setPrompt] = useState('');
  const [selectedStyle, setSelectedStyle] = useState('Royal Palace');
  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState('');

  const filteredPresets = useMemo(() => {
    if (category === 'all') return READY_BACKDROPS;
    return READY_BACKDROPS.filter((b) => b.category === category);
  }, [category]);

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
    <div className="w-full max-w-6xl mx-auto flex flex-col gap-4">
      {/* Header & Custom AI Trigger */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-white">{t.backdropTitle}</h2>
          <p className="text-xs sm:text-sm text-zinc-400 mt-0.5">{t.backdropSub}</p>
        </div>

        <button
          type="button"
          onClick={() => setShowCustomCreator((v) => !v)}
          className="h-11 px-4 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/50 text-amber-300 text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition"
        >
          <Wand2 className="w-4 h-4 text-amber-400" />
          {t.customAiBtn}
        </button>
      </div>

      {/* Custom AI Backdrop Generator Drawer */}
      {showCustomCreator && (
        <form
          onSubmit={handleGenerateCustom}
          className="rounded-2xl bg-[#111113] border border-amber-500/40 p-4 sm:p-5 space-y-3.5 shadow-xl"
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
              className="flex-1 h-12 px-4 rounded-xl bg-[#18181B] border border-zinc-700 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-amber-500"
            />
            <button
              type="submit"
              disabled={generating || prompt.trim().length < 3}
              className="h-12 px-6 rounded-xl studio-primary-btn text-sm font-bold inline-flex items-center justify-center gap-2 shrink-0 transition disabled:opacity-50"
            >
              <Sparkles className="w-4 h-4" />
              {generating ? t.generatingBackdrop : t.generateBtn}
            </button>
          </div>

          {generating && (
            <div className="py-2 flex items-center gap-3 text-xs text-amber-300">
              <CameraLoader size="sm" />
              <span>{t.generatingBackdrop}</span>
            </div>
          )}
          {genError && <p className="text-xs text-red-400">{genError}</p>}
        </form>
      )}

      {/* Custom Generated Backdrops Row (if any created in this session) */}
      {customBackdrops.length > 0 && (
        <div className="space-y-2">
          <div className="text-xs font-semibold uppercase tracking-wider text-amber-400">
            Custom AI Backdrops
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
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
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/50 to-transparent p-2.5">
                    <div className="text-xs font-semibold text-white truncate">{cb.prompt}</div>
                  </div>
                  {active && (
                    <span className="absolute top-2 right-2 w-6 h-6 rounded-full bg-amber-500 text-zinc-950 flex items-center justify-center shadow">
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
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
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 max-h-[46vh] overflow-y-auto pr-1">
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
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/45 to-transparent p-2.5">
                <div className="text-xs font-semibold text-zinc-100 leading-snug line-clamp-1">
                  {preset.name[lang] || preset.name.en}
                </div>
              </div>
              {active && (
                <span className="absolute top-2 right-2 w-6 h-6 rounded-full bg-amber-500 text-zinc-950 flex items-center justify-center shadow">
                  <Check className="w-3.5 h-3.5 stroke-[3]" />
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Bottom Sticky Action Row */}
      <div className="flex items-center justify-between gap-3 pt-2 border-t border-zinc-800/80">
        <button
          type="button"
          onClick={onBack}
          className="h-12 px-5 rounded-xl bg-[#18181B] hover:bg-zinc-800 border border-zinc-800 text-sm font-medium text-zinc-300 transition"
        >
          ← {t.back}
        </button>

        <button
          type="button"
          onClick={onContinue}
          disabled={!selectedPresetId && !selectedCustomId}
          className="h-13 px-8 py-3.5 rounded-2xl studio-primary-btn text-sm sm:text-base font-extrabold inline-flex items-center gap-2 shadow-[0_0_25px_rgba(245,158,11,0.3)] transition disabled:opacity-50"
        >
          {t.continueWithBackdrop}
          <ArrowRight className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}
