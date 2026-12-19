import { useEffect, useRef, useState } from 'react';
import { Camera, Wifi, RefreshCw, Upload, FlipHorizontal } from 'lucide-react';
import { fetchEventPhotos } from '../../lib/api';
import { supabase, isSupabaseConfigured } from '../../lib/supabase';
import { CameraLoader } from '../BrandMark';

async function urlToDataUrl(url) {
  const res = await fetch(url);
  const blob = await res.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

export default function KioskCaptureStep({
  t,
  groupType,
  defaultMode = 'webcam',
  event,
  accessToken,
  onCaptured,
  onBack,
}) {
  const [mode, setMode] = useState(defaultMode); // 'webcam' | 'dslr'
  const [devices, setDevices] = useState([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState('');
  const [mirrored, setMirrored] = useState(true);
  const [camError, setCamError] = useState('');
  const [countdown, setCountdown] = useState(0);
  const [flash, setFlash] = useState(false);

  const [latestDslrPhoto, setLatestDslrPhoto] = useState(null);
  const [loadingDslr, setLoadingDslr] = useState(false);

  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const fileInputRef = useRef(null);
  const baselineIdsRef = useRef(null);
  const triggeredDslrRef = useRef(false);

  // Start / switch WebRTC camera stream in Webcam / Capture Card mode
  useEffect(() => {
    if (mode !== 'webcam') {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((tr) => tr.stop());
        streamRef.current = null;
      }
      return undefined;
    }

    let cancelled = false;
    setCamError('');

    async function startCamera() {
      try {
        if (streamRef.current) {
          streamRef.current.getTracks().forEach((tr) => tr.stop());
        }
        const constraints = {
          audio: false,
          video: selectedDeviceId
            ? { deviceId: { exact: selectedDeviceId }, width: { ideal: 1920 }, height: { ideal: 1080 } }
            : { facingMode: 'user', width: { ideal: 1920 }, height: { ideal: 1080 } },
        };
        const stream = await navigator.mediaDevices.getUserMedia(constraints);
        if (cancelled) {
          stream.getTracks().forEach((tr) => tr.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }

        const allDevices = await navigator.mediaDevices.enumerateDevices();
        const cams = allDevices.filter((d) => d.kind === 'videoinput');
        setDevices(cams);
        if (!selectedDeviceId && cams[0]?.deviceId) {
          const activeTrack = stream.getVideoTracks()[0];
          const activeId = activeTrack?.getSettings?.()?.deviceId;
          setSelectedDeviceId(activeId || cams[0].deviceId);
        }
      } catch (err) {
        if (!cancelled) {
          setCamError(
            err?.message ||
              'Camera permission denied or no webcam found. Switch to Wireless DSLR or upload a photo.'
          );
        }
      }
    }

    startCamera();

    return () => {
      cancelled = true;
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((tr) => tr.stop());
        streamRef.current = null;
      }
    };
  }, [mode, selectedDeviceId]);

  // Wireless DSLR Cloud FTP live watcher (hostinger VPS -> Supabase -> Kiosk!)
  useEffect(() => {
    if (mode !== 'dslr' || !event?.id || !accessToken) return undefined;

    let active = true;
    baselineIdsRef.current = null;
    triggeredDslrRef.current = false;

    const handleIncomingPhoto = async (photo) => {
      if (!active || triggeredDslrRef.current || !photo?.public_url) return;
      triggeredDslrRef.current = true;
      setLoadingDslr(true);
      try {
        const dataUrl = await urlToDataUrl(photo.public_url);
        if (active) {
          onCaptured({ dataUrl, source: 'kiosk_dslr' });
        }
      } catch {
        triggeredDslrRef.current = false;
        if (active) setLoadingDslr(false);
      }
    };

    const pollPhotos = async () => {
      try {
        const data = await fetchEventPhotos(accessToken, event.id);
        if (!active) return;
        const list = data?.photos || [];
        if (list[0]) setLatestDslrPhoto(list[0]);

        if (baselineIdsRef.current === null) {
          baselineIdsRef.current = new Set(list.map((p) => p.id));
          return;
        }

        const fresh = list.find((p) => !baselineIdsRef.current.has(p.id));
        if (fresh) {
          await handleIncomingPhoto(fresh);
        }
      } catch {
        // Keep polling quietly
      }
    };

    pollPhotos();
    const interval = setInterval(pollPhotos, 2400);

    let channel = null;
    if (isSupabaseConfigured && supabase) {
      channel = supabase
        .channel(`kiosk-dslr-${event.id}`)
        .on(
          'postgres_changes',
          {
            event: 'INSERT',
            schema: 'public',
            table: 'photos',
            filter: `event_id=eq.${event.id}`,
          },
          (payload) => {
            if (payload?.new) {
              handleIncomingPhoto(payload.new);
            }
          }
        )
        .subscribe();
    }

    return () => {
      active = false;
      clearInterval(interval);
      if (channel && supabase) supabase.removeChannel(channel);
    };
  }, [mode, event?.id, accessToken, onCaptured]);

  const snapWebcamFrame = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');

    if (mirrored) {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    setFlash(true);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.94);
    setTimeout(() => {
      setFlash(false);
      onCaptured({ dataUrl, source: 'kiosk_webcam' });
    }, 220);
  };

  const startCountdown = () => {
    if (countdown > 0) return;
    let remaining = 3;
    setCountdown(remaining);
    const timer = setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        clearInterval(timer);
        setCountdown(0);
        snapWebcamFrame();
      } else {
        setCountdown(remaining);
      }
    }, 950);
  };

  const handleUseLatestDslr = async () => {
    if (!latestDslrPhoto?.public_url) return;
    setLoadingDslr(true);
    try {
      const dataUrl = await urlToDataUrl(latestDslrPhoto.public_url);
      onCaptured({ dataUrl, source: 'kiosk_dslr' });
    } finally {
      setLoadingDslr(false);
    }
  };

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        onCaptured({ dataUrl: reader.result, source: 'kiosk_webcam' });
      }
    };
    reader.readAsDataURL(file);
  };

  const frameWidthClass =
    groupType === 'solo' ? 'w-[44%]' : groupType === 'couple' ? 'w-[66%]' : 'w-[86%]';

  return (
    <div className="w-full max-w-5xl mx-auto flex flex-col items-center gap-4">
      {/* Mode Switcher Bar */}
      <div className="w-full flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold text-white">{t.captureTitle}</h2>
        </div>

        <div className="flex items-center gap-2 bg-[#111113] border border-zinc-800 p-1 rounded-xl">
          <button
            type="button"
            onClick={() => setMode('webcam')}
            className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition ${
              mode === 'webcam' ? 'studio-primary-btn' : 'text-zinc-300 hover:text-white'
            }`}
          >
            <Camera className="w-4 h-4" />
            {t.captureWebcamMode}
          </button>
          <button
            type="button"
            onClick={() => setMode('dslr')}
            className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold inline-flex items-center gap-2 transition ${
              mode === 'dslr' ? 'studio-primary-btn' : 'text-zinc-300 hover:text-white'
            }`}
          >
            <Wifi className="w-4 h-4" />
            {t.captureDslrMode}
          </button>
        </div>
      </div>

      {/* Main Viewfinder */}
      {mode === 'webcam' ? (
        <div className="relative w-full aspect-[4/3] max-h-[58vh] rounded-2xl overflow-hidden bg-black border-2 border-zinc-800 shadow-2xl flex items-center justify-center">
          {camError ? (
            <div className="p-6 text-center max-w-md space-y-4">
              <Camera className="w-10 h-10 text-amber-500 mx-auto" />
              <p className="text-sm text-zinc-300">{camError}</p>
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setMode('dslr')}
                  className="h-10 px-4 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-xs font-semibold text-white"
                >
                  Use Wireless DSLR
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="h-10 px-4 rounded-xl studio-primary-btn text-xs font-semibold"
                >
                  {t.uploadFallbackBtn}
                </button>
              </div>
            </div>
          ) : (
            <>
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className={`w-full h-full object-cover ${mirrored ? 'scale-x-[-1]' : ''}`}
              />

              {/* Framing Guide Box for Solo / Couple / Group */}
              <div className="pointer-events-none absolute inset-0 flex items-end justify-center pb-4">
                <div
                  className={`${frameWidthClass} h-[84%] border-2 border-dashed border-amber-400/55 rounded-t-3xl transition-all duration-300`}
                />
              </div>

              {/* Camera Device & Mirror Controls */}
              <div className="absolute top-3 right-3 flex items-center gap-2">
                {devices.length > 1 && (
                  <select
                    value={selectedDeviceId}
                    onChange={(e) => setSelectedDeviceId(e.target.value)}
                    className="h-9 px-2.5 rounded-lg bg-black/70 border border-zinc-700 text-xs text-zinc-200 backdrop-blur-md"
                  >
                    {devices.map((d, i) => (
                      <option key={d.deviceId} value={d.deviceId}>
                        {d.label || `Camera ${i + 1}`}
                      </option>
                    ))}
                  </select>
                )}
                <button
                  type="button"
                  onClick={() => setMirrored((m) => !m)}
                  className="h-9 px-2.5 rounded-lg bg-black/70 hover:bg-black/90 border border-zinc-700 text-xs text-zinc-200 inline-flex items-center gap-1.5 backdrop-blur-md"
                  title="Mirror Preview"
                >
                  <FlipHorizontal className="w-3.5 h-3.5 text-amber-400" />
                  Mirror
                </button>
              </div>

              {/* Big Countdown Overlay */}
              {countdown > 0 && (
                <div className="absolute inset-0 bg-black/45 backdrop-blur-[2px] flex items-center justify-center">
                  <div className="w-36 h-36 rounded-full bg-amber-500/20 border-4 border-amber-400 flex items-center justify-center shadow-[0_0_50px_rgba(245,158,11,0.6)] animate-pulse">
                    <span className="text-7xl font-black text-white">{countdown}</span>
                  </div>
                </div>
              )}

              {/* White Shutter Flash */}
              {flash && <div className="absolute inset-0 bg-white z-20" />}
            </>
          )}
        </div>
      ) : (
        <div className="w-full aspect-[4/3] max-h-[58vh] rounded-2xl bg-[#111113] border-2 border-zinc-800 shadow-2xl p-6 flex flex-col items-center justify-center text-center gap-4">
          {loadingDslr ? (
            <CameraLoader size="lg" label="Receiving high-res DSLR portrait..." />
          ) : (
            <>
              <div className="w-20 h-20 rounded-full bg-amber-500/15 border border-amber-500/40 flex items-center justify-center animate-pulse">
                <Wifi className="w-9 h-9 text-amber-400" />
              </div>
              <h3 className="text-xl sm:text-2xl font-bold text-white">{t.dslrWaitingTitle}</h3>
              <p className="text-sm text-zinc-400 max-w-md">{t.dslrWaitingSub}</p>
              <div className="px-3.5 py-1.5 rounded-full bg-zinc-900 border border-zinc-800 text-[11px] font-mono text-zinc-400">
                FTP: 191.215.48.135:2121 · User: {event?.ftp_username || event?.slug}
              </div>

              {latestDslrPhoto && (
                <div className="pt-2 flex flex-col items-center gap-2">
                  <button
                    type="button"
                    onClick={handleUseLatestDslr}
                    className="h-11 px-5 rounded-xl bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-xs sm:text-sm font-semibold text-amber-400 inline-flex items-center gap-2 transition"
                  >
                    <RefreshCw className="w-4 h-4" />
                    Use Most Recent DSLR Photo
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* Action Footer */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        onChange={handleFileUpload}
        className="hidden"
      />

      <div className="w-full flex flex-wrap items-center justify-between gap-3 pt-1">
        <button
          type="button"
          onClick={onBack}
          className="h-12 px-5 rounded-xl bg-[#18181B] hover:bg-zinc-800 border border-zinc-800 text-sm font-medium text-zinc-300 transition"
        >
          ← {t.back}
        </button>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="h-12 px-4 rounded-xl bg-[#18181B] hover:bg-zinc-800 border border-zinc-800 text-xs sm:text-sm font-medium text-zinc-300 inline-flex items-center gap-2 transition"
          >
            <Upload className="w-4 h-4 text-amber-500" />
            {t.uploadFallbackBtn}
          </button>

          {mode === 'webcam' && !camError && (
            <button
              type="button"
              disabled={countdown > 0}
              onClick={startCountdown}
              className="h-14 px-8 rounded-2xl studio-primary-btn text-base font-extrabold shadow-[0_0_30px_rgba(245,158,11,0.35)] inline-flex items-center gap-2.5 transition disabled:opacity-50"
            >
              <Camera className="w-5 h-5" />
              {t.captureBtn}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
