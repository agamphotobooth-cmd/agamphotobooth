import { useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import { Heart, Download, Share2, X, Camera, Check } from 'lucide-react';
import { fetchPublicGallery } from '../lib/api';
import { supabase, isSupabaseConfigured } from '../lib/supabase';
import { CameraLoader } from '../components/BrandMark';

function loadFavourites(slug) {
  try {
    const raw = localStorage.getItem(`agam_favs_${slug}`);
    return raw ? new Set(JSON.parse(raw)) : new Set();
  } catch {
    return new Set();
  }
}

export default function GuestGalleryPage() {
  const { slug } = useParams();

  const [event, setEvent] = useState(null);
  const [photos, setPhotos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [filter, setFilter] = useState('all'); // 'all' | 'favs'
  const [favs, setFavs] = useState(() => loadFavourites(slug));
  const [activePhoto, setActivePhoto] = useState(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!slug) return undefined;
    let active = true;
    setLoading(true);

    const loadGallery = (isInitial = false) => {
      fetchPublicGallery(slug)
        .then((data) => {
          if (!active) return;
          setEvent(data.event);
          setPhotos(data.photos || []);
          setError('');
        })
        .catch((err) => {
          if (!active || !isInitial) return;
          setError(err.message || 'Gallery not found.');
        })
        .finally(() => {
          if (active && isInitial) setLoading(false);
        });
    };

    loadGallery(true);
    // Fallback sync every 4s in addition to Supabase Realtime
    const pollTimer = setInterval(() => loadGallery(false), 4000);

    return () => {
      active = false;
      clearInterval(pollTimer);
    };
  }, [slug]);

  // Real-time live sync when new photos are added/hidden/deleted
  useEffect(() => {
    if (!event?.id || !isSupabaseConfigured || !supabase) return undefined;

    const channel = supabase
      .channel(`guest-gallery-${event.id}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'photos',
          filter: `event_id=eq.${event.id}`,
        },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            const row = payload.new;
            if (!row.is_hidden) {
              setPhotos((prev) =>
                prev.some((p) => p.id === row.id) ? prev : [row, ...prev]
              );
            }
          } else if (payload.eventType === 'UPDATE') {
            const row = payload.new;
            setPhotos((prev) => {
              if (row.is_hidden) return prev.filter((p) => p.id !== row.id);
              const exists = prev.some((p) => p.id === row.id);
              return exists ? prev.map((p) => (p.id === row.id ? row : p)) : [row, ...prev];
            });
          } else if (payload.eventType === 'DELETE') {
            setPhotos((prev) => prev.filter((p) => p.id !== payload.old.id));
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [event?.id]);

  const toggleFav = (photoId) => {
    setFavs((prev) => {
      const next = new Set(prev);
      if (next.has(photoId)) next.delete(photoId);
      else next.add(photoId);
      try {
        localStorage.setItem(`agam_favs_${slug}`, JSON.stringify([...next]));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  };

  const visiblePhotos = useMemo(() => {
    if (filter === 'favs') return photos.filter((p) => favs.has(p.id));
    return photos;
  }, [photos, filter, favs]);

  const handleDownload = async (photo) => {
    try {
      const res = await fetch(photo.public_url);
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = `${event?.slug || 'agam'}-${photo.id.slice(0, 6)}.jpg`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(blobUrl);
    } catch {
      window.open(photo.public_url, '_blank', 'noreferrer');
    }
  };

  const handleShare = async (photo) => {
    const shareUrl = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({
          title: event?.title || 'AGAM Event Gallery',
          text: `Photos from ${event?.title || 'our event'}`,
          url: photo?.public_url || shareUrl,
        });
        return;
      } catch {
        // User cancelled or fallback to copy
      }
    }
    await navigator.clipboard.writeText(photo?.public_url || shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (loading) {
    return (
      <div className="min-h-[100dvh] bg-[#09090B] flex items-center justify-center">
        <CameraLoader size="lg" />
      </div>
    );
  }

  if (error || !event) {
    return (
      <div className="min-h-[100dvh] bg-[#09090B] text-zinc-200 flex flex-col items-center justify-center p-6 text-center">
        <Camera className="w-8 h-8 text-zinc-500 mb-3" />
        <h1 className="text-lg font-semibold">Gallery Not Found</h1>
        <p className="text-xs text-zinc-400 mt-1">{error || 'Please check the QR code link.'}</p>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] bg-[#09090B] text-zinc-100 flex flex-col">
      {/* Clean Mobile-First Header */}
      <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-[#09090B]/95 backdrop-blur-sm">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[11px] font-medium uppercase tracking-wider text-amber-500">
              {event.function_type}
            </div>
            <h1 className="text-lg sm:text-xl font-bold text-zinc-100 truncate">
              {event.title}
            </h1>
            <p className="text-xs text-zinc-400 truncate">
              {event.event_date}
              {event.venue ? ` · ${event.venue}` : ''}
            </p>
          </div>

          <div className="flex items-center gap-1.5 bg-[#18181B] border border-zinc-800 p-1 rounded-lg">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition ${
                filter === 'all'
                  ? 'bg-amber-500 text-zinc-950 font-semibold'
                  : 'text-zinc-400 hover:text-zinc-100'
              }`}
            >
              All ({photos.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter('favs')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium transition ${
                filter === 'favs'
                  ? 'bg-amber-500 text-zinc-950 font-semibold'
                  : 'text-zinc-400 hover:text-zinc-100'
              }`}
            >
              Favourites ({favs.size})
            </button>
          </div>
        </div>
      </header>

      {/* Photo Grid */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-3 sm:px-6 py-5">
        {visiblePhotos.length === 0 ? (
          <div className="py-20 text-center text-zinc-400 text-sm">
            {filter === 'favs'
              ? 'No favourites yet. Tap the heart on any photo to save it here.'
              : 'Photos will appear here live as soon as they are captured.'}
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 sm:gap-3">
            {visiblePhotos.map((photo) => {
              const isFav = favs.has(photo.id);
              return (
                <div
                  key={photo.id}
                  className="relative rounded-lg overflow-hidden bg-[#111113] border border-zinc-800/80 aspect-[4/3]"
                >
                  <img
                    src={photo.public_url}
                    alt={event.title}
                    loading="lazy"
                    onClick={() => setActivePhoto(photo)}
                    className="w-full h-full object-cover cursor-pointer"
                  />
                  <button
                    type="button"
                    onClick={() => toggleFav(photo.id)}
                    className="absolute top-2 right-2 h-7 w-7 rounded-full bg-black/60 backdrop-blur-sm flex items-center justify-center"
                    aria-label="Toggle favourite"
                  >
                    <Heart
                      className={`w-3.5 h-3.5 ${
                        isFav ? 'fill-red-500 text-red-500' : 'text-zinc-200'
                      }`}
                    />
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Guest Lightbox */}
      {activePhoto && (
        <div
          className="fixed inset-0 z-50 bg-black/95 flex flex-col justify-between p-4"
          onClick={() => setActivePhoto(null)}
        >
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => setActivePhoto(null)}
              className="text-zinc-300 hover:text-white p-2"
              aria-label="Close"
            >
              <X className="w-6 h-6" />
            </button>
          </div>

          <div
            className="flex-1 flex items-center justify-center overflow-hidden my-2"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={activePhoto.public_url}
              alt={event.title}
              className="max-w-full max-h-[75vh] rounded-lg object-contain"
            />
          </div>

          <div
            className="flex items-center justify-center gap-3 pb-2"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => toggleFav(activePhoto.id)}
              className="h-10 px-4 rounded-lg bg-[#18181B] border border-zinc-800 text-xs font-medium text-zinc-100 inline-flex items-center gap-2"
            >
              <Heart
                className={`w-4 h-4 ${
                  favs.has(activePhoto.id) ? 'fill-red-500 text-red-500' : 'text-zinc-300'
                }`}
              />
              Favourite
            </button>

            <button
              type="button"
              onClick={() => handleDownload(activePhoto)}
              className="h-10 px-4 rounded-lg studio-primary-btn text-xs font-semibold inline-flex items-center gap-2"
            >
              <Download className="w-4 h-4" />
              Save
            </button>

            <button
              type="button"
              onClick={() => handleShare(activePhoto)}
              className="h-10 px-4 rounded-lg bg-[#18181B] border border-zinc-800 text-xs font-medium text-zinc-100 inline-flex items-center gap-2"
            >
              {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Share2 className="w-4 h-4" />}
              {copied ? 'Link Copied' : 'Share'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
