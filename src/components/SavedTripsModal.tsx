import { Link } from 'react-router';
import { Luggage, Trash2 } from 'lucide-react';
import type { SavedTrip } from '../utils/savedTrips';
import Modal from './ui/Modal';

interface SavedTripsModalProps {
  open: boolean;
  savedTrips: SavedTrip[];
  onClose: () => void;
  onDelete: (id: string) => void;
}

/**
 * Displays trips saved in the browser's localStorage on this device.
 */
export default function SavedTripsModal({
  open,
  savedTrips,
  onClose,
  onDelete,
}: SavedTripsModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      eyebrow="Account-Free Storage"
      title="Saved Trips on This Device"
      closeLabel="Close"
      maxWidth="xl"
      backdropClassName="items-end sm:items-center p-3"
      panelClassName="max-h-[85dvh] text-ink"
    >
      {savedTrips.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border p-8 text-center space-y-3">
          <Luggage className="mx-auto h-8 w-8 text-muted shrink-0" strokeWidth={1.75} aria-hidden="true" />
          <h4 className="type-title font-semibold text-ink">No saved trips yet</h4>
          <p className="text-xs text-muted max-w-xs mx-auto">
            When you review a trip in Share, click &quot;Save to this device&quot; to keep your customized itinerary right here without an account.
          </p>
          <div className="pt-2">
            <Link
              to="/"
              onClick={onClose}
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-brand-strong text-white px-4 py-2 text-xs font-semibold hover:bg-brand-strong-hover transition-colors"
            >
              Plan a New Trip →
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {savedTrips.map(trip => (
            <div
              key={trip.id}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-border bg-surface-peach p-4 text-xs"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <strong className="type-body font-semibold text-ink">{trip.destinationName}</strong>
                  {trip.organizerName && (
                    <span className="rounded bg-surface-peach border border-border px-2 py-0.5 text-xs font-semibold text-brand-strong">
                      By {trip.organizerName}
                    </span>
                  )}
                </div>
                <p className="text-muted">
                  {trip.departureDateTime.slice(0, 10)} → {trip.returnDeadlineDateTime.slice(0, 10)} ·{' '}
                  <span className="type-num">{trip.partySize}</span>{' '}
                  {trip.partySize === 1 ? 'traveler' : 'travelers'}
                </p>
                <p className="text-xs text-muted">
                  Budget: ₹{trip.perPersonBudgetINR.toLocaleString('en-IN')}/person · Saved{' '}
                  {new Date(trip.savedAt).toLocaleDateString()}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <Link
                  to={trip.shareUrl ? trip.shareUrl.replace(/^[a-z]+:\/\/[^/]+/i, '') : `/schedule/${trip.destinationId}`}
                  onClick={onClose}
                  className="inline-flex min-h-[44px] items-center justify-center rounded-lg bg-brand-strong text-white px-3 py-1.5 font-semibold hover:bg-brand-strong-hover transition-colors text-center"
                >
                  Open Itinerary
                </Link>
                <button
                  type="button"
                  onClick={() => onDelete(trip.id)}
                  className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-lg border border-border bg-white px-2.5 py-1.5 text-verdict-blocker hover:bg-verdict-blocker-bg font-semibold transition-colors cursor-pointer"
                  aria-label="Delete saved trip"
                  title="Delete saved trip"
                >
                  <Trash2 className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </Modal>
  );
}
