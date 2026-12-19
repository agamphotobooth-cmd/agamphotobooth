import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Download, Share2, Images, Camera, Check } from 'lucide-react';
import { fetchSinglePublicPhoto } from '../lib/api';
import { BrandHeaderLogo, CameraLoader } from '../components/BrandMark';

export default function SinglePhotoPage() {
  const { photoId } = useParams();
  const [photo, setPhoto] = useState(null);
  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [downloading, setDownloading] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!photoId) return undefined;
    let active = true;
    setLoading(true);

    fetchSinglePublicPhoto(photoId)
      .then((data) => {
        if (!active) return;
        setPhoto(data.photo);
        setEvent(data.event);
        setError('');
      })
      .catch((err) => {
        if (active) setError(err.message || 'Portrait not found.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [photoId]);

  const handleDownload = async () => {
    if (!photo?.public_url) return;
    setDownloading(true);
    try {
      const res = await fetch(photo.public_url);
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = `${event?.slug || 'agam-portrait'}-${photo.id.slice(0, 6)}.jpg`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(blobUrl);
    } catch {
      window.open(photo.public_url, '_blank', 'noreferrer');
    } finally {
      setDownloading(false);
    }
  };

  const handleShare = async () => {
    const shareUrl = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({
          title: event?.title || 'AGAM AI Studio Portrait',
          text: `My AI Studio Portrait from ${event?.title || 'AGAM Wedding Studio'}`,
          url: shareUrl,
        });
        return;
      } catch {
        // Fall back to clipboard
      }
    }
    await navigator.clipboard.writeText(shareUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (loading) {
    return (
      <div className="min-h-[100dvh] bg-[#09090B] flex items-center justify-center">
        <CameraLoader size="lg" label="Loading your HD portrait..." />
      </div>
    );
  }

  if (error || !photo || !event) {
    return (
      <div className="min-h-[100dvh] bg-[#09090B] text-zinc-200 flex flex-col items-center justify-center p-6 text-center">
        <Camera className="w-9 h-9 text-zinc-500 mb-3" />
        <h1 className="text-lg font-semibold">Portrait Not Found</h1>
        <p className="text-xs text-zinc-400 mt-1">{error || 'Please scan the QR code again.'}</p>
      </div>
    );
  }

  return (
    <div className="min-h-[100dvh] bg-[#09090B] text-zinc-100 flex flex-col">
      <header className="border-b border-zinc-800/80 bg-[#09090B]/95 backdrop-blur-sm">
        <div className="max-w-3xl mx-auto px-4 py-4 flex items-center justify-between gap-3">
          <BrandHeaderLogo />
          <Link
            to={`/g/${event.slug}`}
            className="h-9 px-3.5 rounded-lg bg-[#18181B] hover:bg-zinc-800 border border-zinc-800 text-xs font-semibold text-zinc-200 inline-flex items-center gap-1.5 transition"
          >
            <Images className="w-3.5 h-3.5 text-amber-400" />
            Event Gallery
          </Link>
        </div>
      </header>

      <main className="flex-1 max-w-2xl w-full mx-auto px-4 py-6 flex flex-col items-center justify-center gap-5">
        <div className="text-center">
          <div className="text-[11px] font-semibold uppercase tracking-widest text-amber-500">
            {event.function_type} · {event.event_date}
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-white mt-0.5">{event.title}</h1>
        </div>

        <div className="w-full rounded-2xl overflow-hidden border border-amber-500/30 bg-black shadow-2xl">
          <img
            src={photo.public_url}
            alt={event.title}
            className="w-full h-auto max-h-[64vh] object-contain mx-auto"
          />
        </div>

        <div className="w-full flex flex-col sm:flex-row items-center gap-3">
          <button
            type="button"
            disabled={downloading}
            onClick={handleDownload}
            className="w-full h-13 py-3.5 px-6 rounded-2xl studio-primary-btn text-sm sm:text-base font-extrabold inline-flex items-center justify-center gap-2 shadow-[0_0_25px_rgba(245,158,11,0.3)] transition"
          >
            <Download className="w-5 h-5" />
            {downloading ? 'Preparing HD Photo...' : 'Download HD Photo'}
          </button>

          <button
            type="button"
            onClick={handleShare}
            className="w-full sm:w-auto h-13 py-3.5 px-5 rounded-2xl bg-[#18181B] hover:bg-zinc-800 border border-zinc-800 text-sm font-semibold text-zinc-200 inline-flex items-center justify-center gap-2 shrink-0 transition"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Share2 className="w-4 h-4 text-amber-400" />}
            {copied ? 'Link Copied' : 'Share'}
          </button>
        </div>
      </main>
    </div>
  );
}
