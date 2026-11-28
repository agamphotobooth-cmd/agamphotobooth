import { useState } from 'react';
import { X, Loader2, AlertCircle } from 'lucide-react';

const FIELD_CLASS =
  'w-full h-10 rounded-lg bg-[#18181B] border border-zinc-800 px-3 text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-amber-500 transition';

export default function CreateEventModal({ open, onClose, onCreate }) {
  const today = new Date().toISOString().slice(0, 10);
  const [title, setTitle] = useState('');
  const [functionType, setFunctionType] = useState('Reception');
  const [eventDate, setEventDate] = useState(today);
  const [venue, setVenue] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    setSubmitting(true);
    try {
      await onCreate({
        title: title.trim(),
        function_type: functionType,
        event_date: eventDate,
        venue: venue.trim(),
      });
      setTitle('');
      setVenue('');
      onClose();
    } catch (err) {
      setError(err.message || 'Could not create event.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-[480px] rounded-xl bg-[#111113] border border-zinc-800 p-6 text-zinc-100 shadow-2xl">
        <div className="flex items-center justify-between pb-4 border-b border-zinc-800">
          <div>
            <h2 className="text-base font-semibold text-zinc-100">New Event</h2>
            <p className="text-xs text-zinc-400 mt-0.5">
              Creates a separate gallery and QR code for this function.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-zinc-400 hover:text-zinc-100 p-1 rounded-md transition"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {error && (
          <div className="mt-4 flex items-start gap-2 rounded-lg bg-red-500/10 border border-red-500/25 px-3 py-2 text-xs text-red-300">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-400" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1.5">
              Event / Couple Name
            </label>
            <input
              type="text"
              required
              maxLength={100}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ananya & Rohan"
              className={FIELD_CLASS}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                Function Type
              </label>
              <input
                type="text"
                required
                maxLength={50}
                value={functionType}
                onChange={(e) => setFunctionType(e.target.value)}
                placeholder="Reception, Muhurtham, etc."
                className={FIELD_CLASS}
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                Event Date
              </label>
              <input
                type="date"
                required
                value={eventDate}
                onChange={(e) => setEventDate(e.target.value)}
                className={FIELD_CLASS}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-300 mb-1.5">
              Venue / City
            </label>
            <input
              type="text"
              maxLength={120}
              value={venue}
              onChange={(e) => setVenue(e.target.value)}
              placeholder="Chennai Mandapam"
              className={FIELD_CLASS}
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="h-10 px-4 rounded-lg bg-[#18181B] hover:bg-zinc-800 border border-zinc-800 text-xs font-medium text-zinc-300 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="h-10 px-4 rounded-lg studio-primary-btn font-semibold text-xs inline-flex items-center gap-2 transition disabled:opacity-60"
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Create Event'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
