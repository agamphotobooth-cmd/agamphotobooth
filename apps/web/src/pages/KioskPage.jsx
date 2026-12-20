import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import QRCode from 'qrcode';
import {
  Camera,
  RotateCcw,
  CheckCircle2,
  Settings,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  fetchEventPhotos,
  signPhotoUpload,
  confirmPhotoUpload,
} from '../lib/api';
import { getKioskStrings } from '../i18n/kioskTranslations';
import { CameraLoader, ApertureIcon } from '../components/BrandMark';
import KioskCaptureStep from '../components/kiosk/KioskCaptureStep';
import KioskSettingsModal from '../components/kiosk/KioskSettingsModal';

// 4 Ultra-Fast Guest Steps (BG Removal, Backdrops & Printing live in Event Gallery):
// 1: welcome (with consent note) | 2: capture | 3: approve | 4: qr

function dataUrlToBlob(dataUrl) {
  const [header, b64] = dataUrl.split(',');
  const mimeMatch = header.match(/:(.*?);/);
  const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

async function compressDataUrlToMax3Mb(dataUrl) {
  const initialBlob = dataUrlToBlob(dataUrl);
  if (initialBlob.size <= 2.85 * 1024 * 1024 && initialBlob.type === 'image/jpeg') {
    return initialBlob;
  }

  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = async () => {
      const maxEdge = 2400;
      const scale = Math.min(1, maxEdge / Math.max(img.naturalWidth, img.naturalHeight));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      for (const q of [0.92, 0.84, 0.75, 0.65]) {
        // eslint-disable-next-line no-await-in-loop
        const blob = await new Promise((r) => canvas.toBlob(r, 'image/jpeg', q));
        if (blob && blob.size <= 2.85 * 1024 * 1024) {
          resolve(blob);
          return;
        }
      }
      canvas.toBlob((blob) => resolve(blob || initialBlob), 'image/jpeg', 0.55);
    };
    img.onerror = () => reject(new Error('Could not prepare photo for upload.'));
    img.src = dataUrl;
  });
}

export default function KioskPage() {
  const { eventId } = useParams();
  const navigate = useNavigate();
  const { accessToken, loading: authLoading } = useAuth();

  const [event, setEvent] = useState(null);
  const [bootLoading, setBootLoading] = useState(true);
  const [bootError, setBootError] = useState('');

  const [step, setStep] = useState(1);
  const [lang, setLang] = useState(() => {
    try {
      return localStorage.getItem('agam_kiosk_lang') || 'en';
    } catch {
      return 'en';
    }
  });
  const handleChangeLang = useCallback((nextLang) => {
    setLang(nextLang);
    try {
      localStorage.setItem('agam_kiosk_lang', nextLang);
    } catch {
      // Ignore storage errors
    }
  }, []);

  const [consentAcceptedAt, setConsentAcceptedAt] = useState(null);
  const [defaultCaptureMode, setDefaultCaptureMode] = useState('webcam');
  const [rawCapture, setRawCapture] = useState(null); // { dataUrl, source }

  const [approvingUpload, setApprovingUpload] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [savedPhoto, setSavedPhoto] = useState(null);
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [resetSeconds, setResetSeconds] = useState(45);

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(Boolean(document.fullscreenElement));

  const t = useMemo(() => getKioskStrings(lang), [lang]);

  useEffect(() => {
    if (!authLoading && !accessToken) {
      navigate('/', { replace: true });
    }
  }, [authLoading, accessToken, navigate]);

  useEffect(() => {
    if (!accessToken || !eventId) return;
    let active = true;
    setBootLoading(true);

    fetchEventPhotos(accessToken, eventId)
      .then((eventData) => {
        if (!active) return;
        setEvent(eventData.event);
        setBootError('');
      })
      .catch((err) => {
        if (active) setBootError(err.message || 'Could not load event booth.');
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
      // Ignore fullscreen restriction errors
    }
  };

  const resetForNextGuest = useCallback(() => {
    setStep(1);
    setConsentAcceptedAt(null);
    setRawCapture(null);
    setUploadError('');
    setSavedPhoto(null);
    setQrDataUrl('');
    setResetSeconds(45);
  }, []);

  // Step 3 -> Approve Photo, Upload directly to Event Gallery & generate Instant QR
  const handleApprovePhoto = async () => {
    if (!rawCapture?.dataUrl || !accessToken || !event) return;
    setApprovingUpload(true);
    setUploadError('');

    try {
      const blob = await compressDataUrlToMax3Mb(rawCapture.dataUrl);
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

      const { photo } = await confirmPhotoUpload(accessToken, {
        eventId: event.id,
        storagePath,
        fileSize: blob.size,
        source: rawCapture.source || 'kiosk_webcam',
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
      setStep(4);
    } catch (err) {
      setUploadError(err?.message || 'Failed to save photo. Please try again.');
    } finally {
      setApprovingUpload(false);
    }
  };

  // Step 4 -> 45-second Auto-Reset Countdown for Next Guest
  useEffect(() => {
    if (step !== 4) return undefined;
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

  if (authLoading || bootLoading) {
    return (
      <div className="min-h-[100dvh] bg-[#09090B] flex items-center justify-center">
        <CameraLoader size="lg" label="Starting AGAM Photo Booth..." />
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

      {/* Top Booth Header: balanced 3-column nav (settings | event name | controls) */}
      <header className="relative z-20 px-3 sm:px-8 h-16 sm:h-[72px] border-b border-zinc-800/80 bg-[#09090B]/90 backdrop-blur-md grid grid-cols-[1fr_auto_1fr] items-center gap-3">
        <div className="flex items-center justify-start">
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="w-10 h-10 rounded-xl bg-[#141417] hover:bg-zinc-800 border border-zinc-800/90 flex items-center justify-center text-zinc-400 hover:text-amber-400 shrink-0 transition"
            title="Studio Operator Controls"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-col items-center text-center min-w-0 max-w-[40vw]">
          {step > 1 && (
            <>
              <div className="text-sm sm:text-base font-bold text-zinc-100 truncate max-w-full">
                {event.title}
              </div>
              <div className="text-[10px] sm:text-[11px] uppercase tracking-widest text-amber-500 truncate max-w-full">
                {event.function_type} · {event.event_date}
              </div>
            </>
          )}
        </div>

        <div className="flex items-center justify-end gap-1.5 sm:gap-2.5">
          {step > 1 && (
            <div className="px-2.5 sm:px-3.5 py-1.5 rounded-full bg-[#18181B] border border-zinc-800 text-[11px] sm:text-xs font-semibold text-amber-400 whitespace-nowrap">
              Step {step} / 4
            </div>
          )}
          {step > 1 && step < 4 && (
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

      {/* Main Stage */}
      <main className="relative z-10 flex-1 flex items-center justify-center p-4 sm:p-8">
        {/* STEP 1: WELCOME SCREEN — big centered brand */}
        {step === 1 && (
          <div className="w-full max-w-3xl mx-auto text-center flex flex-col items-center gap-7 py-4">
            <div className="flex flex-col items-center gap-3">
              <ApertureIcon className="w-28 h-28 sm:w-32 sm:h-32 drop-shadow-[0_0_34px_rgba(245,158,11,0.55)]" />
              <div className="text-6xl sm:text-8xl font-black tracking-[0.08em] text-white leading-none">
                AGAM
              </div>
              <div className="text-xs sm:text-base font-semibold tracking-[0.55em] text-amber-500 uppercase pl-[0.55em]">
                Wedding Studio
              </div>
            </div>

            <div className="w-24 h-px bg-gradient-to-r from-transparent via-amber-500/70 to-transparent" />

            <div className="space-y-2">
              <div className="text-[11px] sm:text-xs uppercase tracking-[0.3em] text-zinc-400 font-semibold">
                {event.function_type} · {event.venue || event.event_date}
              </div>
              <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight text-white">
                {event.title}
              </h1>
              <p className="text-sm sm:text-base text-zinc-400 max-w-xl mx-auto pt-1">
                {t.welcomeSub}
              </p>
            </div>

            <div className="flex flex-col items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setConsentAcceptedAt(new Date().toISOString());
                  setStep(2);
                }}
                className="h-16 sm:h-20 px-9 sm:px-12 rounded-3xl studio-primary-btn text-lg sm:text-2xl font-black tracking-wide shadow-[0_0_45px_rgba(245,158,11,0.45)] hover:scale-[1.02] active:scale-[0.99] transition inline-flex items-center gap-3"
              >
                <Camera className="w-6 h-6 shrink-0" />
                <span>{t.tapToStart}</span>
              </button>
              <p className="text-[11px] sm:text-xs text-zinc-500 max-w-md mx-auto">
                {t.consentFooter}
              </p>
            </div>
          </div>
        )}

        {/* STEP 2: CAPTURE PHOTOGRAPH (WEBCAM OR WIRELESS DSLR) */}
        {step === 2 && (
          <KioskCaptureStep
            t={t}
            groupType="couple"
            defaultMode={defaultCaptureMode}
            event={event}
            accessToken={accessToken}
            onCaptured={({ dataUrl, source }) => {
              setRawCapture({ dataUrl, source });
              setUploadError('');
              setStep(3);
            }}
            onBack={() => setStep(1)}
          />
        )}

        {/* STEP 3: REVIEW & APPROVE */}
        {step === 3 && rawCapture?.dataUrl && (
          <div className="w-full max-w-5xl mx-auto flex flex-col items-center gap-5">
            <div className="text-center">
              <h2 className="text-2xl sm:text-3xl font-extrabold text-white">{t.approveTitle}</h2>
              <p className="text-xs sm:text-sm text-zinc-400 mt-1">
                Happy with your photo? Tap approve to save and scan your instant QR.
              </p>
            </div>

            <div className="rounded-2xl overflow-hidden border border-zinc-800 bg-black shadow-[0_20px_60px_rgba(0,0,0,0.85)] max-h-[58vh]">
              <img
                src={rawCapture.dataUrl}
                alt="Captured Portrait"
                className="max-h-[58vh] w-auto object-contain"
              />
            </div>

            {uploadError && <p className="text-xs text-red-400">{uploadError}</p>}

            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                disabled={approvingUpload}
                onClick={() => setStep(2)}
                className="h-12 px-5 rounded-xl bg-[#18181B] hover:bg-zinc-800 border border-zinc-700 text-sm font-semibold text-zinc-200 inline-flex items-center gap-2 transition disabled:opacity-50"
              >
                <RotateCcw className="w-4 h-4" />
                {t.retakeBtn}
              </button>

              <button
                type="button"
                disabled={approvingUpload}
                onClick={handleApprovePhoto}
                className="h-14 px-8 rounded-2xl studio-primary-btn text-base font-extrabold shadow-[0_0_30px_rgba(245,158,11,0.35)] inline-flex items-center gap-2.5 transition disabled:opacity-50"
              >
                <CheckCircle2 className="w-5 h-5" />
                {approvingUpload ? t.uploadingFinal : t.approveBtn}
              </button>
            </div>
          </div>
        )}

        {/* STEP 4: SCAN QR TO DOWNLOAD */}
        {step === 4 && rawCapture?.dataUrl && (
          <div className="w-full max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-6 items-center bg-[#111113] border border-zinc-800 rounded-3xl p-6 sm:p-8 shadow-2xl">
            <div className="rounded-2xl overflow-hidden border border-zinc-800 bg-black flex items-center justify-center">
              <img
                src={savedPhoto?.public_url || rawCapture.dataUrl}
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

              <button
                type="button"
                onClick={resetForNextGuest}
                className="w-full sm:w-auto h-13 px-8 py-3.5 rounded-2xl studio-primary-btn text-sm sm:text-base font-extrabold shadow-[0_0_25px_rgba(245,158,11,0.3)] transition"
              >
                {t.newSessionBtn}
              </button>

              <div className="text-xs text-zinc-500">
                {t.autoResetIn} <strong className="text-amber-400">{resetSeconds}s</strong>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Studio Operator Settings Drawer */}
      <KioskSettingsModal
        open={settingsOpen}
        onClose={() => setSettingsOpen(false)}
        event={event}
        accessToken={accessToken}
        onEventUpdated={(updated) => setEvent(updated)}
        defaultCaptureMode={defaultCaptureMode}
        onChangeDefaultCaptureMode={(m) => setDefaultCaptureMode(m)}
        lang={lang}
        onChangeLang={handleChangeLang}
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
