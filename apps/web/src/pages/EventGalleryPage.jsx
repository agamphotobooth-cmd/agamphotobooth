import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Upload,
  QrCode,
  Eye,
  EyeOff,
  Trash2,
  Download,
  Loader2,
  X,
  ImagePlus,
  Wifi,
  Sparkles,
  Printer,
  Camera,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  fetchEventPhotos,
  signPhotoUpload,
  confirmPhotoUpload,
  togglePhotoVisibility,
  deletePhoto,
} from '../lib/api';
import { preparePhotoForUpload } from '../lib/imageCompress';
import { preloadBgRemovalEngine } from '../lib/bgRemoval';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { CameraLoader } from '../components/BrandMark';
import QrPreviewModal from '../components/QrPreviewModal';
import CameraDropdown from '../components/CameraDropdown';
import PrintPhotoModal from '../components/PrintPhotoModal';
import EditBackdropModal from '../components/EditBackdropModal';

export default function EventGalleryPage() {
  const { eventId } = useParams();
  const { user, accessToken, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const fileInputRef = useRef(null);
  const cameraBtnRef = useRef(null);

  const [event, setEvent] = useState(null);
  const [photos, setPhotos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState('');
  const [qrOpen, setQrOpen] = useState(false);
  const [cameraModalOpen, setCameraModalOpen] = useState(false);
  const [lightboxPhoto, setLightboxPhoto] = useState(null);
  const [printPhoto, setPrintPhoto] = useState(null);
  const [editPhoto, setEditPhoto] = useState(null);

  useEffect(() => {
    if (!authLoading && !user) {
      navigate('/', { replace: true });
    }
  }, [user, authLoading, navigate]);

  // Warm up BRIA RMBG-1.4 in the background Web Worker while viewing the gallery
  useEffect(() => {
    preloadBgRemovalEngine();
  }, []);

  useEffect(() => {
    if (!accessToken || !eventId) return;
    let active = true;

    setLoading(true);
    fetchEventPhotos(accessToken, eventId)
      .then((data) => {
        if (!active) return;
        setEvent(data.event);
        setPhotos(data.photos || []);
        setError('');
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || 'Could not load event gallery.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [accessToken, eventId]);

  // Real-time sync for DSLR Bridge / multi-device uploads
  useEffect(() => {
    if (!eventId || !isSupabaseConfigured || !supabase) return undefined;

    const channel = supabase
      .channel(`studio-event-${eventId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'photos',
          filter: `event_id=eq.${eventId}`,
        },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const row = payload.new;
            setPhotos((prev) =>
              prev.some((p) => p.id === row.id) ? prev : [row, ...prev]
            );
          } else if (payload.eventType === 'UPDATE') {
            const row = payload.new;
            setPhotos((prev) => prev.map((p) => (p.id === row.id ? row : p)));
          } else if (payload.eventType === 'DELETE') {
            setPhotos((prev) => prev.filter((p) => p.id !== payload.old.id));
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [eventId]);

  const handleFilesSelected = async (fileList) => {
    const files = Array.from(fileList || []);
    if (!files.length || !accessToken || !eventId) return;

    setError('');
    setUploading(true);

    try {
      for (let i = 0; i < files.length; i += 1) {
        setUploadProgress(`Uploading ${i + 1} of ${files.length}...`);
        const prepared = await preparePhotoForUpload(files[i]);

        const { signedUrl, storagePath } = await signPhotoUpload(accessToken, {
          eventId,
          mimeType: prepared.type,
          fileSize: prepared.size,
        });

        const putRes = await fetch(signedUrl, {
          method: 'PUT',
          headers: { 'Content-Type': prepared.type },
          body: prepared,
        });
        if (!putRes.ok) {
          throw new Error(`Storage upload failed (${putRes.status})`);
        }

        const { photo } = await confirmPhotoUpload(accessToken, {
          eventId,
          storagePath,
          fileSize: prepared.size,
        });

        setPhotos((prev) => (prev.some((p) => p.id === photo.id) ? prev : [photo, ...prev]));
      }
    } catch (err) {
      setError(err.message || 'Upload failed.');
    } finally {
      setUploading(false);
      setUploadProgress('');
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleToggleHidden = async (photo) => {
    try {
      const { photo: updated } = await togglePhotoVisibility(
        accessToken,
        photo.id,
        !photo.is_hidden
      );
      setPhotos((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      if (lightboxPhoto?.id === updated.id) setLightboxPhoto(updated);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDelete = async (photo) => {
    if (!window.confirm('Delete this photo permanently?')) return;
    try {
      await deletePhoto(accessToken, photo.id);
      setPhotos((prev) => prev.filter((p) => p.id !== photo.id));
      if (lightboxPhoto?.id === photo.id) setLightboxPhoto(null);
    } catch (err) {
      setError(err.message);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="min-h-screen bg-[#09090B] flex items-center justify-center">
        <CameraLoader size="lg" />
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] bg-[#09090B] text-zinc-100 flex flex-col">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-[#09090B]/95 backdrop-blur-sm">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-10 h-20 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 sm:gap-4 min-w-0">
            <button
              type="button"
              onClick={() => navigate('/dashboard')}
              className="h-10 px-3.5 rounded-lg studio-primary-btn text-xs sm:text-sm font-semibold inline-flex items-center gap-2 shrink-0 transition"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Events</span>
            </button>

            {event && (
              <div className="min-w-0">
                <div className="flex items-center gap-2.5">
                  <h1 className="text-base sm:text-xl font-semibold text-zinc-100 truncate">
                    {event.title}
                  </h1>
                  <span className="hidden md:inline-block text-xs font-medium text-amber-500 uppercase tracking-wider">
                    {event.function_type}
                  </span>
                </div>
                <div className="text-xs text-zinc-400 truncate mt-0.5">
                  {event.event_date} · {photos.length} photos
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            {event && (
              <>
                <button
                  type="button"
                  onClick={() => navigate(`/dashboard/events/${event.id}/kiosk`)}
                  className="h-10 px-3.5 sm:px-4 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-xs sm:text-sm font-semibold text-amber-300 inline-flex items-center gap-2 transition"
                  title="Launch Fullscreen Photo Booth"
                >
                  <Camera className="w-4 h-4 text-amber-400" />
                  <span className="hidden sm:inline">Photo Booth</span>
                </button>

                <div className="relative">
                  <button
                    ref={cameraBtnRef}
                    type="button"
                    onClick={() => setCameraModalOpen((o) => !o)}
                    className="h-10 px-3.5 sm:px-4 rounded-lg bg-[#18181B] hover:bg-zinc-800 border border-zinc-800 text-xs sm:text-sm font-medium text-zinc-200 inline-flex items-center gap-2 transition"
                    title="Cloud DSLR FTP Settings"
                  >
                    <Wifi className="w-4 h-4 text-amber-500" />
                    <span className="hidden sm:inline">Camera</span>
                  </button>

                  <CameraDropdown
                    open={cameraModalOpen}
                    onClose={() => setCameraModalOpen(false)}
                    anchorRef={cameraBtnRef}
                    event={event}
                  />
                </div>

                <button
                  type="button"
                  onClick={() => setQrOpen(true)}
                  className="h-10 px-3.5 sm:px-4 rounded-lg bg-[#18181B] hover:bg-zinc-800 border border-zinc-800 text-xs sm:text-sm font-medium text-zinc-200 inline-flex items-center gap-2 transition"
                  title="QR & Guest Link"
                >
                  <QrCode className="w-4 h-4 text-zinc-400" />
                  <span className="hidden sm:inline">QR</span>
                </button>
              </>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple
              className="hidden"
              onChange={(e) => handleFilesSelected(e.target.files)}
            />
            <button
              type="button"
              disabled={uploading || !event}
              onClick={() => fileInputRef.current?.click()}
              className="h-10 px-3.5 sm:px-4 rounded-lg studio-primary-btn font-semibold text-xs sm:text-sm inline-flex items-center gap-2 transition disabled:opacity-60"
            >
              {uploading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Upload className="w-4 h-4" />
              )}
              <span>{uploading ? uploadProgress : 'Upload Photos'}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Full-Width Live Photos Workspace */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-8 lg:px-10 py-6 sm:py-8 flex flex-col">
        {error && (
          <div className="mb-5 rounded-lg bg-red-500/10 border border-red-500/25 px-4 py-2.5 text-xs text-red-300">
            {error}
          </div>
        )}

        {photos.length === 0 ? (
          <div className="flex-1 flex items-center justify-center py-8">
            <div className="w-full max-w-md rounded-xl bg-[#111113] border border-zinc-800 p-8 sm:p-10 text-center">
              <div className="w-12 h-12 rounded-xl bg-[#18181B] border border-zinc-800 flex items-center justify-center text-zinc-400 mx-auto mb-4">
                <ImagePlus className="w-6 h-6" />
              </div>
              <h2 className="text-base font-semibold text-zinc-100">No photos in this event</h2>
              <p className="text-xs sm:text-sm text-zinc-400 mt-1.5">
                Upload photos or click Camera in the top bar to connect your DSLR.
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                {event && (
                  <button
                    type="button"
                    onClick={() => navigate(`/dashboard/events/${event.id}/kiosk`)}
                    className="h-10 px-4 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/40 text-xs sm:text-sm font-semibold text-amber-300 inline-flex items-center gap-2 transition"
                  >
                    <Camera className="w-4 h-4 text-amber-400" />
                    Launch Photo Booth
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setCameraModalOpen(true)}
                  className="h-10 px-4 rounded-lg bg-[#18181B] hover:bg-zinc-800 border border-zinc-800 text-xs sm:text-sm font-medium text-zinc-200 inline-flex items-center gap-2 transition"
                >
                  <Wifi className="w-4 h-4 text-amber-500" />
                  Connect Camera
                </button>
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => fileInputRef.current?.click()}
                  className="h-10 px-4 rounded-lg studio-primary-btn font-semibold text-xs sm:text-sm inline-flex items-center gap-2 transition"
                >
                  <Upload className="w-4 h-4" />
                  Upload Photos
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5 gap-3 sm:gap-4">
            {photos.map((photo) => (
              <div
                key={photo.id}
                className={`group relative rounded-xl overflow-hidden bg-[#111113] border border-zinc-800/90 hover:border-zinc-600 aspect-[4/3] shadow-sm transition-colors ${
                  photo.is_hidden ? 'opacity-60' : ''
                }`}
              >
                <img
                  src={photo.public_url}
                  alt="Event photo"
                  loading="lazy"
                  onClick={() => setLightboxPhoto(photo)}
                  className="w-full h-full object-cover cursor-pointer transition-transform duration-300 group-hover:scale-[1.03]"
                />

                {photo.is_hidden && (
                  <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded-md bg-black/80 backdrop-blur-sm border border-zinc-700/70 text-[10px] font-semibold tracking-wide uppercase text-zinc-200">
                    Hidden
                  </span>
                )}

                {/* Top-Right: Subtle Utility Actions Pill (Hide / Download / Delete) */}
                <div className="absolute top-2 right-2 flex items-center gap-0.5 p-1 rounded-lg bg-zinc-950/75 backdrop-blur-md border border-white/10 shadow-lg opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity duration-200">
                  <button
                    type="button"
                    onClick={() => handleToggleHidden(photo)}
                    className="h-7 w-7 rounded-md hover:bg-white/15 text-zinc-200 hover:text-white flex items-center justify-center transition"
                    title={photo.is_hidden ? 'Show to guests' : 'Hide from guests'}
                  >
                    {photo.is_hidden ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  </button>
                  <a
                    href={photo.public_url}
                    download={`agam-${photo.id}.jpg`}
                    target="_blank"
                    rel="noreferrer"
                    className="h-7 w-7 rounded-md hover:bg-white/15 text-zinc-200 hover:text-white flex items-center justify-center transition"
                    title="Download"
                  >
                    <Download className="w-3.5 h-3.5" />
                  </a>
                  <button
                    type="button"
                    onClick={() => handleDelete(photo)}
                    className="h-7 w-7 rounded-md hover:bg-red-500/85 text-zinc-200 hover:text-white flex items-center justify-center transition"
                    title="Delete"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Bottom: Clean Primary Actions Bar (Edit & Print) */}
                <div className="absolute inset-x-0 bottom-0 p-2.5 bg-gradient-to-t from-black/85 via-black/45 to-transparent opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity duration-200 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setEditPhoto(photo)}
                    className="flex-1 h-8 px-2.5 rounded-lg bg-zinc-950/80 hover:bg-zinc-900 backdrop-blur-md border border-white/15 hover:border-amber-400/60 text-zinc-100 hover:text-amber-300 font-semibold text-xs inline-flex items-center justify-center gap-1.5 shadow transition"
                    title="Edit Background & Backdrops"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPrintPhoto(photo)}
                    className="flex-1 h-8 px-2.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-zinc-950 font-bold text-xs inline-flex items-center justify-center gap-1.5 shadow transition"
                    title="Print 4×6 / Custom Size"
                  >
                    <Printer className="w-3.5 h-3.5 shrink-0" />
                    <span>Print</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Lightbox */}
      {lightboxPhoto && (
        <div
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center p-4"
          onClick={() => setLightboxPhoto(null)}
        >
          <div
            className="absolute top-4 right-4 flex items-center gap-2.5"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => {
                const target = lightboxPhoto;
                setLightboxPhoto(null);
                setEditPhoto(target);
              }}
              className="h-10 px-4 rounded-xl bg-zinc-900/90 hover:bg-zinc-800 border border-amber-500/40 text-amber-300 text-xs sm:text-sm font-semibold inline-flex items-center gap-2 shadow-lg transition"
            >
              <Sparkles className="w-4 h-4" />
              Edit BG
            </button>
            <button
              type="button"
              onClick={() => {
                const target = lightboxPhoto;
                setLightboxPhoto(null);
                setPrintPhoto(target);
              }}
              className="h-10 px-4 rounded-xl studio-primary-btn text-xs sm:text-sm font-bold inline-flex items-center gap-2 shadow-lg transition"
            >
              <Printer className="w-4 h-4" />
              Print Photo
            </button>
            <button
              type="button"
              onClick={() => setLightboxPhoto(null)}
              className="h-10 w-10 rounded-xl bg-zinc-900/90 hover:bg-zinc-800 border border-zinc-700 text-zinc-300 hover:text-white flex items-center justify-center"
              aria-label="Close lightbox"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <img
            src={lightboxPhoto.public_url}
            alt="Full view"
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[88vh] rounded-lg object-contain"
          />
        </div>
      )}

      <EditBackdropModal
        photo={editPhoto}
        event={event}
        accessToken={accessToken}
        onClose={() => setEditPhoto(null)}
        onSaved={(newPhoto) => {
          if (newPhoto) {
            setPhotos((prev) =>
              prev.some((p) => p.id === newPhoto.id) ? prev : [newPhoto, ...prev]
            );
          }
        }}
      />

      <PrintPhotoModal
        photo={printPhoto}
        event={event}
        accessToken={accessToken}
        onClose={() => setPrintPhoto(null)}
        onEventUpdated={(updated) => setEvent(updated)}
      />

      <QrPreviewModal event={qrOpen ? event : null} onClose={() => setQrOpen(false)} />
    </div>
  );
}
