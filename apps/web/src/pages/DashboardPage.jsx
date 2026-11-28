import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  LogOut,
  Plus,
  QrCode,
  ArrowRight,
  Calendar,
  MapPin,
  Trash2,
  Camera,
  FolderPlus,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import {
  fetchAllocatedDashboard,
  fetchEvents,
  createEvent,
  deleteEvent,
} from '../lib/api';
import { BrandHeaderLogo, CameraLoader } from '../components/BrandMark';
import CreateEventModal from '../components/CreateEventModal';
import QrPreviewModal from '../components/QrPreviewModal';

export default function DashboardPage() {
  const { user, accessToken, loading: authLoading, signOut } = useAuth();
  const navigate = useNavigate();

  const [profile, setProfile] = useState(null);
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [createOpen, setCreateOpen] = useState(false);
  const [qrEvent, setQrEvent] = useState(null);

  useEffect(() => {
    if (!authLoading && !user) {
      navigate('/', { replace: true });
    }
  }, [user, authLoading, navigate]);

  useEffect(() => {
    if (!accessToken) return;
    let active = true;

    setLoading(true);
    Promise.all([fetchAllocatedDashboard(accessToken), fetchEvents(accessToken)])
      .then(([dashData, eventsData]) => {
        if (!active) return;
        setProfile(dashData.profile);
        setEvents(eventsData.events || []);
        setError('');
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message || 'Could not load studio data.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [accessToken]);

  const handleCreateEvent = async (payload) => {
    const { event } = await createEvent(accessToken, payload);
    setEvents((prev) => [event, ...prev]);
    setQrEvent(event);
  };

  const handleDeleteEvent = async (evt) => {
    if (!window.confirm(`Delete "${evt.title} (${evt.function_type})"?`)) return;
    try {
      await deleteEvent(accessToken, evt.id);
      setEvents((prev) => prev.filter((item) => item.id !== evt.id));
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
    <div className="min-h-[100dvh] bg-[#09090B] text-zinc-100 flex flex-col overflow-x-hidden">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 border-b border-zinc-800/80 bg-[#09090B]/95 backdrop-blur-sm">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-8 lg:px-10 h-16 flex items-center justify-between gap-3">
          <div className="shrink-0">
            <BrandHeaderLogo />
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="h-9 sm:h-10 px-3 sm:px-4 rounded-lg studio-primary-btn font-semibold text-xs sm:text-sm inline-flex items-center gap-1.5 shrink-0 transition"
            >
              <Plus className="w-4 h-4" />
              <span>New Event</span>
            </button>

            <div className="hidden sm:block pl-3 border-l border-zinc-800 text-right min-w-0">
              <div className="text-xs sm:text-[13px] font-medium text-zinc-200 truncate max-w-[180px] lg:max-w-[240px]">
                {profile?.studio_name || 'My Wedding Studio'}
              </div>
              <div className="text-[11px] text-zinc-500 truncate max-w-[180px] lg:max-w-[240px]">
                {user?.email}
              </div>
            </div>

            <button
              type="button"
              onClick={async () => {
                await signOut();
                navigate('/', { replace: true });
              }}
              className="h-9 sm:h-10 inline-flex items-center gap-1.5 rounded-lg bg-[#18181B] hover:bg-zinc-800 border border-zinc-800 px-2.5 sm:px-3.5 text-xs sm:text-sm font-medium text-zinc-300 shrink-0 transition"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-8 lg:px-10 py-6 sm:py-8 flex flex-col">
        {error && (
          <div className="mb-5 rounded-lg bg-red-500/10 border border-red-500/25 px-4 py-2.5 text-xs text-red-300">
            {error}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <div>
            <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-zinc-100">
              Events ({events.length})
            </h1>
            <p className="text-xs sm:text-sm text-zinc-400 mt-1">
              Select an event to manage its photos, DSLR link, and QR code.
            </p>
          </div>
        </div>

        {events.length === 0 ? (
          <div className="flex-1 flex items-center justify-center py-8">
            <div className="w-full max-w-lg rounded-xl bg-[#111113] border border-zinc-800 p-8 sm:p-10 text-center">
              <div className="w-12 h-12 rounded-xl bg-[#18181B] border border-zinc-800 flex items-center justify-center text-zinc-400 mx-auto mb-4">
                <FolderPlus className="w-6 h-6" />
              </div>
              <h2 className="text-base sm:text-lg font-semibold text-zinc-100">No events yet</h2>
              <p className="text-xs sm:text-sm text-zinc-400 mt-1.5 max-w-sm mx-auto">
                Create your first wedding or function to generate a dedicated Guest Gallery link and QR code.
              </p>
              <button
                type="button"
                onClick={() => setCreateOpen(true)}
                className="mt-6 h-10 px-5 rounded-lg studio-primary-btn font-semibold text-xs sm:text-sm inline-flex items-center gap-2 transition"
              >
                <Plus className="w-4 h-4" />
                Create First Event
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-5">
            {events.map((evt) => (
              <div
                key={evt.id}
                className="rounded-xl bg-[#111113] border border-zinc-800 hover:border-zinc-700 p-5 flex flex-col justify-between transition"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-medium text-amber-500 uppercase tracking-wider">
                      {evt.function_type}
                    </span>

                    <button
                      type="button"
                      onClick={() => handleDeleteEvent(evt)}
                      className="text-zinc-600 hover:text-red-400 p-1 rounded transition"
                      title="Delete event"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <h2 className="text-base font-semibold text-zinc-100 mt-2 truncate">
                    {evt.title}
                  </h2>

                  <div className="mt-2 space-y-1 text-xs text-zinc-400">
                    <div className="flex items-center gap-2">
                      <Calendar className="w-3.5 h-3.5 text-zinc-500" />
                      <span>{evt.event_date}</span>
                      <span className="text-zinc-600">·</span>
                      <span className="inline-flex items-center gap-1">
                        <Camera className="w-3.5 h-3.5 text-zinc-500" />
                        {evt.photo_count ?? 0}
                      </span>
                    </div>
                    {evt.venue && (
                      <div className="flex items-center gap-2 truncate">
                        <MapPin className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                        <span className="truncate">{evt.venue}</span>
                      </div>
                    )}
                  </div>

                  <div className="mt-3 rounded-md bg-[#18181B] border border-zinc-800/80 px-2.5 py-1.5 text-[11px] font-mono text-zinc-400 truncate">
                    /g/{evt.slug}
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-zinc-800/80 flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => navigate(`/dashboard/events/${evt.id}`)}
                    className="flex-1 h-9 rounded-lg studio-primary-btn font-semibold text-xs inline-flex items-center justify-center gap-1.5 transition"
                  >
                    <span>Open</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setQrEvent(evt)}
                    className="h-9 px-3 rounded-lg bg-[#18181B] hover:bg-zinc-800 border border-zinc-800 text-xs font-medium text-zinc-200 inline-flex items-center gap-1.5 transition"
                    title="QR & Guest Link"
                  >
                    <QrCode className="w-3.5 h-3.5 text-zinc-400" />
                    <span>QR</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      <CreateEventModal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        onCreate={handleCreateEvent}
      />

      <QrPreviewModal event={qrEvent} onClose={() => setQrEvent(null)} />
    </div>
  );
}
