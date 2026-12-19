import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import QRCode from 'qrcode';
import {
  Sparkles,
  Languages,
  ShieldCheck,
  User,
  Users,
  UsersRound,
  Printer,
  QrCode as QrIcon,
  RotateCcw,
  Image as ImageIcon,
  CheckCircle2,
  Settings,
  Maximize2,
  Minimize2,
  Loader2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  fetchAllocatedDashboard,
  fetchEventPhotos,
  fetchAiCapabilities,
  signPhotoUpload,
  confirmPhotoUpload,
} from '../lib/api';
import { KIOSK_LANGUAGES, getKioskStrings } from '../i18n/kioskTranslations';
import { READY_BACKDROPS, getPresetThumbnailDataUrl } from '../data/backdrops';
import { preloadBgRemovalEngine, removePhotoBackground } from '../lib/bgRemoval';
import { compositeStudioPortrait } from '../lib/compositor';
import { printBoothPhoto, resolvePrintSizeMm } from '../lib/printEngine';
import { BrandHeaderLogo, CameraLoader, ApertureIcon } from '../components/BrandMark';
import KioskCaptureStep from '../components/kiosk/KioskCaptureStep';
import KioskBackdropStep from '../components/kiosk/KioskBackdropStep';
import KioskSettingsModal from '../components/kiosk/KioskSettingsModal';

// 10 Official Guest Steps:
// 1: welcome | 2: language | 3: consent | 4: group | 5: capture
// 6: backdrop | 7: preview | 8: approve | 9: print | 10: qr

export default function KioskPage() {
  const { eventId } = useParams();
  const navigate = useNavigate();
  const { accessToken, loading: authLoading } = useAuth();

  const [event, setEvent] = useState(null);
  const [studioName, setStudioName] = useState('AGAM WEDDING STUDIO');
  const [cloudBgEnabled, setCloudBgEnabled] = useState(false);
  const [bootLoading, setBootLoading] = useState(true);
  const [bootError, setBootError] = useState('');

  const [step, setStep] = useState(1);
  const [lang, setLang] = useState('en');
  const [consentAcceptedAt, setConsentAcceptedAt] = useState(null);
  const [groupType, setGroupType] = useState('solo');
  const [defaultCaptureMode, setDefaultCaptureMode] = useState('webcam');

  const [rawCapture, setRawCapture] = useState(null); // { dataUrl, source }
  const [cachedCutoutUrl, setCachedCutoutUrl] = useState(null);

  const [selectedPresetId, setSelectedPresetId] = useState(READY_BACKDROPS[0].id);
  const [customBackdrops, setCustomBackdrops] = useState([]);
  const [selectedCustomId, setSelectedCustomId] = useState(null);

  const [aiProgress, setAiProgress] = useState(0);
  const [aiStage, setAiStage] = useState('cutout'); // 'cutout' | 'composite' | 'done'
  const targetProgressRef = useRef(0);
  const tickCountRef = useRef(0);
  const readyCompositeRef = useRef(null);
  const [finalPortrait, setFinalPortrait] = useState(null); // { blob, previewUrl }
  const [processError, setProcessError] = useState('');

  const [approvingUpload, setApprovingUpload] = useState(false);
  const [savedPhoto, setSavedPhoto] = useState(null);
  const [qrDataUrl, setQrDataUrl] = useState('');

  const [copies, setCopies] = useState(1);
  const [printing, setPrinting] = useState(false);
  const [resetSeconds, setResetSeconds] = useState(45);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(Boolean(document.fullscreenElement));

  const t = useMemo(() => getKioskStrings(lang), [lang]);

  // Warm-start the WebGPU/WASM AI background removal engine right on Step 1 so there is zero cold-start delay!
  useEffect(() => {
    preloadBgRemovalEngine();
  }, []);

  // Redirect unauthenticated studio operators to login
  useEffect(() => {
    if (!authLoading && !accessToken) {
      navigate('/', { replace: true });
    }
  }, [authLoading, accessToken, navigate]);

  // Load Event, Studio Branding & AI Capabilities once
  useEffect(() => {
    if (!accessToken || !eventId) return;
    let active = true;
    setBootLoading(true);

    Promise.all([
      fetchEventPhotos(accessToken, eventId),
      fetchAllocatedDashboard(accessToken).catch(() => null),
      fetchAiCapabilities(accessToken).catch(() => null),
    ])
      .then(([eventData, dashData, capData]) => {
        if (!active) return;
        setEvent(eventData.event);
        if (dashData?.profile?.studio_name) {
          setStudioName(dashData.profile.studio_name);
        }
        if (capData?.capabilities?.bgRemovalMode === 'cloud') {
          setCloudBgEnabled(true);
        }
        setBootError('');
      })
      .catch((err) => {
        if (active) setBootError(err.message || 'Could not load event kiosk.');
      })
      .finally(() => {
        if (active) setBootLoading(false);
      });

    return () => {
      active = false;
    };
  }, [accessToken, eventId]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const toggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore browser fullscreen restriction errors
    }
  };

  const resetForNextGuest = useCallback(() => {
    setStep(1);
    setConsentAcceptedAt(null);
    setGroupType('solo');
    setRawCapture(null);
    setCachedCutoutUrl(null);
    setFinalPortrait(null);
    setSavedPhoto(null);
    setQrDataUrl('');
    setProcessError('');
    setCopies(1);
    setResetSeconds(45);
  }, []);

  // True 60-FPS smooth 1%-by-1% progress controller (main thread stays unblocked via Web Worker!)
  useEffect(() => {
    if (step !== 7 || processError) return undefined;
    let finishedTimeout = null;

    const ticker = setInterval(() => {
      tickCountRef.current += 1;
      const target = targetProgressRef.current;

      setAiProgress((prev) => {
        if (prev >= 100) return 100;

        // When pipeline is 100% complete, glide smoothly +3% per 35ms frame to 100%
        if (target >= 100) {
          const next = Math.min(100, prev + 3);
          if (next === 100 && !finishedTimeout && readyCompositeRef.current) {
            setAiStage('done');
            finishedTimeout = setTimeout(() => {
              if (readyCompositeRef.current) {
                setFinalPortrait(readyCompositeRef.current);
                setStep(8);
              }
            }, 220);
          }
          return next;
        }

        if (prev >= target) return prev;

        // Natural asymptotic pacing while Web Worker neural inference runs (1% increments, never jumps!)
        if (prev < 42) return prev + 1;
        if (prev < 68) return tickCountRef.current % 2 === 0 ? prev + 1 : prev;
        if (prev < 82) return tickCountRef.current % 3 === 0 ? prev + 1 : prev;
        return tickCountRef.current % 5 === 0 ? prev + 1 : prev;
      });
    }, 35);

    return () => {
      clearInterval(ticker);
      if (finishedTimeout) clearTimeout(finishedTimeout);
    };
  }, [step, processError]);

  // Step 7: Dedicated Luxury Studio Processing Screen (runs in Web Worker so UI glides 1% -> 100%)
  useEffect(() => {
    if (step !== 7 || !rawCapture?.dataUrl) return undefined;
    let active = true;

    async function runPipeline() {
      setProcessError('');
      readyCompositeRef.current = null;
      tickCountRef.current = 0;
      setAiProgress(1);
      targetProgressRef.current = 86;

      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      if (!active) return;

      try {
        let cutout = cachedCutoutUrl;
        if (!cutout) {
          setAiStage('cutout');
          cutout = await removePhotoBackground(rawCapture.dataUrl, {
            accessToken,
            cloudBgEnabled,
            onProgress: (pct) => {
              if (active) {
                targetProgressRef.current = Math.max(targetProgressRef.current, Math.min(88, pct));
              }
            },
          });
          if (!active) return;
          setCachedCutoutUrl(cutout);
        }

        setAiStage('composite');
        targetProgressRef.current = 94;

        const activeCustom = selectedCustomId
          ? customBackdrops.find((c) => c.id === selectedCustomId)
          : null;
        const activePreset = !activeCustom
          ? READY_BACKDROPS.find((b) => b.id === selectedPresetId) || READY_BACKDROPS[0]
          : null;

        const composited = await compositeStudioPortrait({
          cutoutDataUrl: cutout,
          backdropPreset: activePreset,
          customBackdropDataUrl: activeCustom?.dataUrl || null,
          groupType,
          event,
          studioName,
        });

        if (!active) return;
        readyCompositeRef.current = composited;
        targetProgressRef.current = 100;
      } catch (err) {
        if (active) {
          setProcessError(
            err?.message || 'AI processing failed. Please retake or pick another photo.'
          );
        }
      }
    }

    runPipeline();
    return () => {
      active = false;
    };
  }, [
    step,
    rawCapture,
    cachedCutoutUrl,
    selectedPresetId,
    selectedCustomId,
    customBackdrops,
    groupType,
    event,
    studioName,
    accessToken,
    cloudBgEnabled,
  ]);

  // Step 8 -> Approve Final Photo, Upload 300-DPI JPEG to Supabase, and build Instant Single-Photo QR
  const handleApprovePortrait = async () => {
    if (!finalPortrait?.blob || !accessToken || !event) return;
    setApprovingUpload(true);
    setProcessError('');

    try {
      const { blob } = finalPortrait;
      const { signedUrl, storagePath } = await signPhotoUpload(accessToken, {
        eventId: event.id,
        mimeType: 'image/jpeg',
        fileSize: blob.size,
      });

      const putRes = await fetch(signedUrl, {
        method: 'PUT',
        headers: { 'Content-Type': 'image/jpeg' },
        body: blob,
      });
      if (!putRes.ok) {
        throw new Error(`Cloud storage upload failed (${putRes.status})`);
      }

      const backdropId = selectedCustomId ? 'custom_ai' : selectedPresetId;
      const { photo } = await confirmPhotoUpload(accessToken, {
        eventId: event.id,
        storagePath,
        fileSize: blob.size,
        source: rawCapture?.source || 'kiosk_webcam',
        groupType,
        backdropId,
        consentAcceptedAt,
      });

      const singlePhotoUrl = `${window.location.origin}/p/${photo.id}`;
      const qrImg = await QRCode.toDataURL(singlePhotoUrl, {
        width: 420,
        margin: 2,
        color: {
          dark: '#09090B',
          light: '#FFFFFF',
        },
      });

      setSavedPhoto(photo);
      setQrDataUrl(qrImg);
      setStep(9);
    } catch (err) {
      setProcessError(err.message || 'Failed to save final photo.');
    } finally {
      setApprovingUpload(false);
    }
  };

  // Step 9 -> Trigger 4x6 / Custom Print and advance to Step 10 QR screen
  const handlePrintNow = async () => {
    if (!finalPortrait?.previewUrl) return;
    setPrinting(true);
    try {
      await printBoothPhoto({
        imageSrc: finalPortrait.previewUrl,
        event,
        copies,
      });
      setStep(10);
    } finally {
      setPrinting(false);
    }
  };

  // Step 10 -> 45-second Auto-Reset Countdown for Next Guest
  useEffect(() => {
    if (step !== 10) return undefined;
    setResetSeconds(45);
    const timer = setInterval(() => {
      setResetSeconds((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          resetForNextGuest();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [step, resetForNextGuest]);

  const activeBackdropThumb = useMemo(() => {
    if (selectedCustomId) {
      return customBackdrops.find((c) => c.id === selectedCustomId)?.dataUrl || '';
    }
    const preset = READY_BACKDROPS.find((b) => b.id === selectedPresetId) || READY_BACKDROPS[0];
    return getPresetThumbnailDataUrl(preset);
  }, [selectedCustomId, customBackdrops, selectedPresetId]);

  const activeBackdropName = useMemo(() => {
    if (selectedCustomId) {
      return customBackdrops.find((c) => c.id === selectedCustomId)?.prompt || 'Custom AI Backdrop';
    }
    const preset = READY_BACKDROPS.find((b) => b.id === selectedPresetId) || READY_BACKDROPS[0];
    return preset.name[lang] || preset.name.en;
  }, [selectedCustomId, customBackdrops, selectedPresetId, lang]);

  if (authLoading || bootLoading) {
    return (
      <div className="min-h-[100dvh] bg-[#09090B] flex items-center justify-center">
        <CameraLoader size="lg" label="Starting AGAM AI Photo Booth..." />
      </div>
    );
  }

  if (bootError || !event) {
    return (
      <div className="min-h-[100dvh] bg-[#09090B] text-zinc-100 flex flex-col items-center justify-center p-6 text-center gap-4">
        <p className="text-red-400 text-sm">{bootError || 'Event not found.'}</p>
        <button
          type="button"
          onClick={() => navigate('/dashboard')}
          className="h-10 px-4 rounded-xl studio-primary-btn text-xs font-semibold"
        >
          Back to Dashboard
        </button>
      </div>
    );
  }

  const printDimensions = resolvePrintSizeMm(event);

  return (
    <div className="min-h-[100dvh] bg-[#09090B] text-zinc-100 flex flex-col select-none overflow-x-hidden relative">
      {/* Ambient Gold Radial Glow */}
      <div
        className="pointer-events-none fixed inset-0 opacity-35"
        style={{
          background:
            'radial-gradient(circle at 50% 18%, rgba(245, 158, 11, 0.22), rgba(9, 9, 11, 0) 62%)',
        }}
      />

      {/* Top Kiosk Header (Never wraps pills on narrow tablets/windows) */}
      <header className="relative z-20 px-3 sm:px-8 h-18 sm:h-20 py-3 border-b border-zinc-800/80 bg-[#09090B]/90 backdrop-blur-md flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#141417] hover:bg-zinc-800 border border-zinc-800/90 flex items-center justify-center text-zinc-400 hover:text-amber-400 shrink-0 transition"
            title="Studio Operator Controls (PIN Protected)"
          >
            <Settings className="w-4 h-4" />
          </button>
          <div className="scale-90 sm:scale-100 origin-left">
            <BrandHeaderLogo />
          </div>
        </div>

        <div className="hidden lg:flex flex-col items-center">
          <div className="text-sm font-bold text-zinc-100">{event.title}</div>
          <div className="text-[11px] uppercase tracking-widest text-amber-500">
            {event.function_type} · {event.event_date}
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          {step > 1 && (
            <div className="px-2.5 sm:px-3.5 py-1.5 rounded-full bg-[#18181B] border border-zinc-800 text-[11px] sm:text-xs font-semibold text-amber-400 whitespace-nowrap">
              Step {step} / 10
            </div>
          )}
          {step > 1 && step < 10 && (
            <button
              type="button"
              onClick={resetForNextGuest}
              className="h-9 sm:h-10 px-3 sm:px-3.5 rounded-xl bg-[#18181B] hover:bg-zinc-800 border border-zinc-800 text-[11px] sm:text-xs font-medium text-zinc-300 whitespace-nowrap transition"
            >
              {t.startOver}
            </button>
          )}
          <button
            type="button"
            onClick={toggleFullscreen}
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-[#141417] hover:bg-zinc-800 border border-zinc-800 flex items-center justify-center text-zinc-300 shrink-0 transition"
            title="Toggle Fullscreen Kiosk"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Main Step Stage */}
      <main className="relative z-10 flex-1 flex items-center justify-center p-4 sm:p-8">
        {/* STEP 1: WELCOME SCREEN */}
        {step === 1 && (
          <div className="w-full max-w-3xl mx-auto text-center space-y-8 py-6">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-400 text-xs font-semibold uppercase tracking-widest">
              <Sparkles className="w-3.5 h-3.5" />
              AI Studio Photo Booth
            </div>

            <div className="flex justify-center">
              <ApertureIcon className="w-24 h-24 drop-shadow-[0_0_28px_rgba(245,158,11,0.55)] animate-[spin_28s_linear_infinite]" />
            </div>

            <div className="space-y-3">
              <div className="text-xs sm:text-sm uppercase tracking-[0.28em] text-amber-500 font-semibold">
                {event.function_type} · {event.venue || event.event_date}
              </div>
              <h1 className="text-4xl sm:text-6xl font-black tracking-tight text-white">
                {event.title}
              </h1>
              <p className="text-base sm:text-lg text-zinc-400 max-w-xl mx-auto">
                {t.welcomeSub}
              </p>
            </div>

            <div className="pt-2">
              <button
                type="button"
                onClick={() => setStep(2)}
                className="h-20 px-10 sm:px-12 rounded-3xl studio-primary-btn text-lg sm:text-2xl font-black tracking-wide shadow-[0_0_45px_rgba(245,158,11,0.45)] hover:scale-[1.02] active:scale-[0.99] transition inline-flex items-center gap-3"
              >
                <Sparkles className="w-6 h-6 shrink-0" />
                <span>{t.tapToStart}</span>
              </button>
            </div>
          </div>
        )}

        {/* STEP 2: SELECT LANGUAGE */}
        {step === 2 && (
          <div className="w-full max-w-3xl mx-auto text-center space-y-8">
            <div className="space-y-2">
              <Languages className="w-10 h-10 text-amber-500 mx-auto" />
              <h2 className="text-3xl sm:text-4xl font-extrabold text-white">
                {t.selectLanguage}
              </h2>
              <p className="text-sm text-zinc-400">{t.selectLanguageSub}</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {KIOSK_LANGUAGES.map((item) => (
                <button
                  key={item.code}
                  type="button"
                  onClick={() => {
                    setLang(item.code);
                    setStep(3);
                  }}
                  className={`p-7 rounded-2xl border-2 text-center transition hover:scale-[1.02] ${
                    lang === item.code
                      ? 'bg-amber-500/15 border-amber-500'
                      : 'bg-[#111113] border-zinc-800 hover:border-amber-500/60'
                  }`}
                >
                  <div className="text-3xl font-extrabold text-white">{item.nativeLabel}</div>
                  <div className="text-xs text-zinc-400 mt-2">{item.subLabel}</div>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* STEP 3: ACCEPT PHOTO & AI PROCESSING CONSENT */}
        {step === 3 && (
          <div className="w-full max-w-2xl mx-auto rounded-3xl bg-[#111113] border border-zinc-800 p-6 sm:p-9 shadow-2xl space-y-6">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-6 h-6 text-amber-400" />
              </div>
              <div>
                <h2 className="text-xl sm:text-2xl font-bold text-white">{t.consentTitle}</h2>
                <p className="text-xs sm:text-sm text-zinc-400 mt-0.5">{t.consentIntro}</p>
              </div>
            </div>

            <ul className="space-y-3 bg-[#18181B] border border-zinc-800/90 rounded-2xl p-5">
              {t.consentBullets.map((line) => (
                <li key={line} className="flex items-start gap-3 text-sm text-zinc-200 leading-relaxed">
                  <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>

            <div className="flex flex-col-reverse sm:flex-row items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={resetForNextGuest}
                className="w-full sm:w-auto h-12 px-6 rounded-xl bg-[#18181B] hover:bg-zinc-800 border border-zinc-800 text-sm font-semibold text-zinc-300 transition"
              >
                {t.consentDecline}
              </button>
              <button
                type="button"
                onClick={() => {
                  setConsentAcceptedAt(new Date().toISOString());
                  setStep(4);
                }}
                className="w-full sm:w-auto h-14 px-8 rounded-2xl studio-primary-btn text-base font-extrabold shadow-[0_0_25px_rgba(245,158,11,0.3)] transition"
              >
                {t.consentAccept} →
              </button>
            </div>
          </div>
        )}

        {/* STEP 4: CHOOSE SOLO, COUPLE OR GROUP */}
        {step === 4 && (
          <div className="w-full max-w-4xl mx-auto text-center space-y-8">
            <div className="space-y-2">
              <h2 className="text-3xl sm:text-4xl font-extrabold text-white">{t.groupTitle}</h2>
              <p className="text-sm text-zinc-400">{t.groupSub}</p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
              {[
                { id: 'solo', title: t.solo, desc: t.soloDesc, Icon: User },
                { id: 'couple', title: t.couple, desc: t.coupleDesc, Icon: Users },
                { id: 'group', title: t.group, desc: t.groupDesc, Icon: UsersRound },
              ].map(({ id, title, desc, Icon }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setGroupType(id);
                    setStep(5);
                  }}
                  className="group p-8 rounded-3xl bg-[#111113] hover:bg-amber-500/10 border-2 border-zinc-800 hover:border-amber-500 transition flex flex-col items-center gap-4 shadow-xl"
                >
                  <div className="w-16 h-16 rounded-2xl bg-[#18181B] group-hover:bg-amber-500/20 border border-zinc-700 group-hover:border-amber-400 flex items-center justify-center transition">
                    <Icon className="w-8 h-8 text-amber-400" />
                  </div>
                  <div>
                    <div className="text-xl font-bold text-white">{title}</div>
                    <div className="text-xs text-zinc-400 mt-1">{desc}</div>
                  </div>
                </button>
              ))}
            </div>

            <div>
              <button
                type="button"
                onClick={() => setStep(3)}
                className="h-11 px-5 rounded-xl bg-[#18181B] hover:bg-zinc-800 border border-zinc-800 text-xs font-medium text-zinc-300"
              >
                ← {t.back}
              </button>
            </div>
          </div>
        )}

        {/* STEP 5: CAPTURE PHOTOGRAPH (WEBCAM OR WIRELESS DSLR) */}
        {step === 5 && (
          <KioskCaptureStep
            t={t}
            groupType={groupType}
            defaultMode={defaultCaptureMode}
            event={event}
            accessToken={accessToken}
            onCaptured={({ dataUrl, source }) => {
              setRawCapture({ dataUrl, source });
              setCachedCutoutUrl(null);
              setFinalPortrait(null);
              setStep(6);
            }}
            onBack={() => setStep(4)}
          />
        )}

        {/* STEP 6: SELECT AI BACKDROP (20 READY-MADE + CUSTOM AI GENERATOR) */}
        {step === 6 && (
          <KioskBackdropStep
            t={t}
            lang={lang}
            event={event}
            accessToken={accessToken}
            selectedPresetId={selectedPresetId}
            customBackdrops={customBackdrops}
            selectedCustomId={selectedCustomId}
            onSelectPreset={(presetId) => {
              setSelectedCustomId(null);
              setSelectedPresetId(presetId);
            }}
            onSelectCustom={(customId) => {
              setSelectedCustomId(customId);
            }}
            onAddCustomBackdrop={(item) => {
              setCustomBackdrops((prev) => [item, ...prev]);
              setSelectedCustomId(item.id);
            }}
            onContinue={() => setStep(7)}
            onBack={() => setStep(5)}
          />
        )}

        {/* STEP 7: LUXURY STUDIO OPTICAL SCANNER & COMPOSITE PREVIEW */}
        {step === 7 && (
          <div className="w-full max-w-2xl mx-auto rounded-3xl bg-[#111113]/95 border border-zinc-800/90 p-5 sm:p-7 shadow-[0_25px_70px_rgba(0,0,0,0.85)]">
            {!processError ? (
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-5 items-center">
                {/* Live Portrait Viewfinder with Sweeping Gold Optical Laser */}
                <div className="sm:col-span-5 relative rounded-2xl overflow-hidden aspect-[3/4] max-h-[270px] mx-auto w-full max-w-[220px] sm:max-w-none bg-black border border-amber-500/40 shadow-[0_0_30px_rgba(245,158,11,0.18)]">
                  {rawCapture?.dataUrl && (
                    <img
                      src={rawCapture.dataUrl}
                      alt="Captured Portrait"
                      className="w-full h-full object-cover opacity-90"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/30" />

                  {/* Corner Viewfinder Brackets */}
                  <span className="absolute top-2.5 left-2.5 w-4 h-4 border-t-2 border-l-2 border-amber-400 rounded-tl-sm" />
                  <span className="absolute top-2.5 right-2.5 w-4 h-4 border-t-2 border-r-2 border-amber-400 rounded-tr-sm" />
                  <span className="absolute bottom-2.5 left-2.5 w-4 h-4 border-b-2 border-l-2 border-amber-400 rounded-bl-sm" />
                  <span className="absolute bottom-2.5 right-2.5 w-4 h-4 border-b-2 border-r-2 border-amber-400 rounded-br-sm" />

                  {/* Animated Golden Optical Laser Beam */}
                  <div
                    className="absolute inset-x-0 h-1 bg-gradient-to-r from-transparent via-amber-400 to-transparent shadow-[0_0_18px_4px_rgba(245,158,11,0.85)] animate-laser-scan"
                    aria-hidden="true"
                  />

                  {/* Selected Backdrop Mini Preview Chip */}
                  {activeBackdropThumb && (
                    <div className="absolute bottom-2.5 inset-x-2.5 flex items-center gap-2 p-1.5 rounded-xl bg-black/80 border border-zinc-700/80 backdrop-blur-md">
                      <img
                        src={activeBackdropThumb}
                        alt=""
                        className="w-8 h-6 rounded object-cover border border-amber-400/50 shrink-0"
                      />
                      <span className="text-[10px] font-semibold text-zinc-200 truncate">
                        {activeBackdropName}
                      </span>
                    </div>
                  )}
                </div>

                {/* Right-hand Live Studio Pipeline Telemetry */}
                <div className="sm:col-span-7 space-y-4 text-left">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-[11px] font-semibold text-amber-400">
                      <Sparkles className="w-3 h-3" />
                      100% Face-Preserving Studio Engine
                    </span>
                    <span className="text-sm font-black font-mono text-amber-400">
                      {aiProgress}%
                    </span>
                  </div>

                  <div>
                    <h2 className="text-lg sm:text-xl font-extrabold text-white">
                      {t.processingTitle}
                    </h2>
                    <p className="text-xs text-zinc-400 mt-0.5">
                      {aiStage === 'composite' ? t.processingComposite : t.processingCutout}
                    </p>
                  </div>

                  {/* Smooth Illuminated Progress Bar */}
                  <div className="w-full h-2.5 rounded-full bg-zinc-800/90 overflow-hidden p-0.5">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-amber-600 via-amber-400 to-yellow-300 shadow-[0_0_12px_rgba(245,158,11,0.7)] transition-[width] duration-75 ease-linear"
                      style={{ width: `${aiProgress}%` }}
                    />
                  </div>

                  {/* 3-Step Live Pipeline Checklist */}
                  <div className="space-y-2 pt-1">
                    <div className="flex items-center gap-2.5 text-xs text-emerald-400 font-medium">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>High-Resolution Portrait Locked</span>
                    </div>

                    <div
                      className={`flex items-center gap-2.5 text-xs font-medium ${
                        cachedCutoutUrl || aiStage === 'composite' || aiStage === 'done'
                          ? 'text-emerald-400'
                          : 'text-amber-300'
                      }`}
                    >
                      {cachedCutoutUrl || aiStage === 'composite' || aiStage === 'done' ? (
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                      ) : (
                        <Loader2 className="w-4 h-4 shrink-0 animate-spin" />
                      )}
                      <span>AI Subject Cutout (Faces 100% Untouched)</span>
                    </div>

                    <div
                      className={`flex items-center gap-2.5 text-xs font-medium ${
                        aiStage === 'done'
                          ? 'text-emerald-400'
                          : aiStage === 'composite'
                          ? 'text-amber-300'
                          : 'text-zinc-500'
                      }`}
                    >
                      {aiStage === 'done' ? (
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                      ) : aiStage === 'composite' ? (
                        <Loader2 className="w-4 h-4 shrink-0 animate-spin" />
                      ) : (
                        <span className="w-4 h-4 rounded-full border border-zinc-700 inline-block shrink-0" />
                      )}
                      <span>300-DPI Backdrop Lighting & AGAM Gold Frame</span>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-4 text-center py-4">
                <p className="text-sm text-red-400">{processError}</p>
                <div className="flex items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => setStep(5)}
                    className="h-11 px-5 rounded-xl bg-zinc-800 text-xs font-semibold text-white"
                  >
                    {t.retakeBtn}
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep(6)}
                    className="h-11 px-5 rounded-xl studio-primary-btn text-xs font-semibold"
                  >
                    {t.changeBackdropBtn}
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* STEP 8: APPROVE FINAL IMAGE */}
        {step === 8 && finalPortrait && (
          <div className="w-full max-w-5xl mx-auto flex flex-col items-center gap-5">
            <div className="text-center">
              <h2 className="text-2xl sm:text-3xl font-extrabold text-white">{t.approveTitle}</h2>
              <p className="text-xs sm:text-sm text-zinc-400 mt-1">{t.approveSub}</p>
            </div>

            <div className="rounded-2xl overflow-hidden border-2 border-amber-500/40 bg-black shadow-[0_20px_60px_rgba(0,0,0,0.85)] max-h-[58vh]">
              <img
                src={finalPortrait.previewUrl}
                alt="Final AI Studio Portrait"
                className="max-h-[58vh] w-auto object-contain"
              />
            </div>

            {processError && <p className="text-xs text-red-400">{processError}</p>}

            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                disabled={approvingUpload}
                onClick={() => setStep(5)}
                className="h-12 px-5 rounded-xl bg-[#18181B] hover:bg-zinc-800 border border-zinc-700 text-sm font-semibold text-zinc-200 inline-flex items-center gap-2 transition disabled:opacity-50"
              >
                <RotateCcw className="w-4 h-4" />
                {t.retakeBtn}
              </button>

              <button
                type="button"
                disabled={approvingUpload}
                onClick={() => setStep(6)}
                className="h-12 px-5 rounded-xl bg-[#18181B] hover:bg-zinc-800 border border-zinc-700 text-sm font-semibold text-amber-300 inline-flex items-center gap-2 transition disabled:opacity-50"
              >
                <ImageIcon className="w-4 h-4" />
                {t.changeBackdropBtn}
              </button>

              <button
                type="button"
                disabled={approvingUpload}
                onClick={handleApprovePortrait}
                className="h-14 px-8 rounded-2xl studio-primary-btn text-base font-extrabold shadow-[0_0_30px_rgba(245,158,11,0.35)] inline-flex items-center gap-2.5 transition disabled:opacity-50"
              >
                <CheckCircle2 className="w-5 h-5" />
                {approvingUpload ? t.uploadingFinal : t.approveBtn}
              </button>
            </div>
          </div>
        )}

        {/* STEP 9: PRINT PHOTO (4x6 & CUSTOM-SIZE PRINTING) */}
        {step === 9 && finalPortrait && (
          <div className="w-full max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-6 items-center bg-[#111113] border border-zinc-800 rounded-3xl p-6 sm:p-8 shadow-2xl">
            <div className="rounded-2xl overflow-hidden border border-zinc-800 bg-black flex items-center justify-center">
              <img
                src={finalPortrait.previewUrl}
                alt="Print Preview"
                className="max-h-[46vh] w-auto object-contain"
              />
            </div>

            <div className="space-y-6">
              <div>
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-400 text-[11px] font-semibold">
                  <Printer className="w-3.5 h-3.5" />
                  {(printDimensions.widthMm / 25.4).toFixed(1)}" ×{' '}
                  {(printDimensions.heightMm / 25.4).toFixed(1)}" ({printDimensions.widthMm}×
                  {printDimensions.heightMm} mm · 300 DPI)
                </div>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-white mt-3">
                  {t.printTitle}
                </h2>
                <p className="text-xs sm:text-sm text-zinc-400 mt-1">{t.printSub}</p>
              </div>

              {/* Copy Count Picker */}
              <div className="space-y-2">
                <div className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                  {t.copiesLabel}
                </div>
                <div className="flex items-center gap-3">
                  {[1, 2, 3].map((num) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => setCopies(num)}
                      className={`w-14 h-12 rounded-xl border-2 text-lg font-extrabold transition ${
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

              <div className="flex flex-col gap-3 pt-1">
                <button
                  type="button"
                  disabled={printing}
                  onClick={handlePrintNow}
                  className="w-full h-14 rounded-2xl studio-primary-btn text-base font-extrabold shadow-[0_0_25px_rgba(245,158,11,0.3)] inline-flex items-center justify-center gap-2.5 transition disabled:opacity-50"
                >
                  <Printer className="w-5 h-5" />
                  {printing ? t.printingStatus : t.printNowBtn}
                </button>

                <button
                  type="button"
                  onClick={() => setStep(10)}
                  className="w-full h-12 rounded-xl bg-[#18181B] hover:bg-zinc-800 border border-zinc-800 text-sm font-semibold text-zinc-200 inline-flex items-center justify-center gap-2 transition"
                >
                  <QrIcon className="w-4 h-4 text-amber-400" />
                  {t.skipPrintBtn} →
                </button>
              </div>
            </div>
          </div>
        )}

        {/* STEP 10: SCAN QR TO DOWNLOAD */}
        {step === 10 && finalPortrait && (
          <div className="w-full max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-6 items-center bg-[#111113] border border-zinc-800 rounded-3xl p-6 sm:p-8 shadow-2xl">
            <div className="rounded-2xl overflow-hidden border border-amber-500/30 bg-black flex items-center justify-center">
              <img
                src={finalPortrait.previewUrl}
                alt="Approved Portrait"
                className="max-h-[48vh] w-auto object-contain"
              />
            </div>

            <div className="flex flex-col items-center text-center space-y-5">
              <div>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-white">{t.qrTitle}</h2>
                <p className="text-xs sm:text-sm text-zinc-400 mt-1 max-w-sm">{t.qrSub}</p>
              </div>

              {qrDataUrl && (
                <div className="p-4 rounded-2xl bg-white shadow-2xl border-4 border-amber-400">
                  <img
                    src={qrDataUrl}
                    alt="Scan QR to Download Portrait"
                    className="w-48 h-48 sm:w-56 sm:h-56"
                  />
                </div>
              )}

              {savedPhoto && (
                <div className="text-[11px] font-mono text-zinc-500 break-all">
                  {window.location.origin}/p/{savedPhoto.id}
                </div>
              )}

              <div className="w-full flex flex-col sm:flex-row items-center justify-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setStep(9)}
                  className="w-full sm:w-auto h-12 px-5 rounded-xl bg-[#18181B] hover:bg-zinc-800 border border-zinc-800 text-xs sm:text-sm font-semibold text-zinc-200 inline-flex items-center justify-center gap-2"
                >
                  <Printer className="w-4 h-4 text-amber-400" />
                  Print Copy
                </button>

                <button
                  type="button"
                  onClick={resetForNextGuest}
                  className="w-full sm:w-auto h-13 px-8 py-3.5 rounded-2xl studio-primary-btn text-sm sm:text-base font-extrabold shadow-[0_0_25px_rgba(245,158,11,0.3)] transition"
                >
                  {t.newSessionBtn}
                </button>
              </div>

              <div className="text-xs text-zinc-500">
                {t.autoResetIn} <strong className="text-amber-400">{resetSeconds}s</strong>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* PIN-Locked Studio Operator Drawer */}
      <KioskSettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        event={event}
        accessToken={accessToken}
        onEventUpdated={(updated) => setEvent(updated)}
        defaultCaptureMode={defaultCaptureMode}
        onChangeDefaultCaptureMode={(m) => setDefaultCaptureMode(m)}
        onExitKiosk={() => {
          if (document.fullscreenElement) {
            document.exitFullscreen().catch(() => {});
          }
          navigate(`/dashboard/events/${event.id}`);
        }}
      />
    </div>
  );
}
