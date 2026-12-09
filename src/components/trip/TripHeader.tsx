import { Link } from 'react-router';
import { Calendar, Gauge, MapPin, Pencil, Users } from 'lucide-react';
import type { Destination, UserConstraints } from '../../types';
import { formatReadableDateTime } from '../../utils/formatters';
import ScenicBackground from '../scenic/ScenicBackground';
import TactileButton from '../ui/TactileButton';

export interface TripHeaderProps {
  dest: Destination;
  departureDateTime: string;
  returnDeadlineDateTime: string;
  partySize: number;
  pace: UserConstraints['pace'];
  isGuestView: boolean;
  onReview: () => void;
}

/** Top workspace header card displaying trip corridor metadata and quick actions. */
export default function TripHeader({
  dest,
  departureDateTime,
  returnDeadlineDateTime,
  partySize,
  pace,
  isGuestView,
  onReview,
}: TripHeaderProps) {
  return (
    <div className="relative overflow-hidden rounded-2xl sm:rounded-3xl bg-gradient-to-b from-surface-peach-strong/50 via-surface-peach to-surface-cream p-4 sm:p-6 border border-border">
      <ScenicBackground variant="compact" />
      <div className="relative z-10 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-bold text-brand-strong border border-border shadow-2xs">
              <span className="h-1.5 w-1.5 rounded-full bg-brand" />
              Step 3 · Trip Workspace
            </span>
            <span className="inline-flex items-start gap-1.5 rounded-full bg-white/80 border border-border px-2.5 py-0.5 text-xs font-semibold text-ink">
              <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-strong" strokeWidth={1.75} aria-hidden="true" />
              <span>{dest.name} ({dest.routeName})</span>
            </span>
          </div>

          <div className="flex items-center gap-2">
            <Link
              to="/compare"
              className="inline-flex min-h-[44px] items-center text-xs font-bold text-muted hover:text-brand-strong px-3 py-1.5 rounded-xl border border-border-strong bg-white transition-colors"
            >
              ← Other Destinations
            </Link>
            <TactileButton
              variant="primary"
              size="sm"
              onClick={onReview}
              className="!px-3.5 !py-1.5 text-xs font-bold"
            >
              Review & Share →
            </TactileButton>
          </div>
        </div>

        <div>
          <h1 className="text-2xl sm:text-3xl font-black text-ink tracking-tight leading-snug">
            What should we explore along the way?
          </h1>
          <p className="text-xs sm:text-sm text-muted max-w-2xl leading-relaxed mt-0.5">
            Connected itinerary and map workspace. Reorder activities, adjust transfer allowances, or reserve personal free time while maintaining deterministic return feasibility.
          </p>
        </div>

        {/* Editable Trip Summary Pill Bar */}
        <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
          <span className="inline-flex items-start gap-1.5 rounded-xl bg-white border border-border px-3 py-1.5 font-bold text-ink">
            <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-ink" strokeWidth={1.75} aria-hidden="true" />
            <span>
              {formatReadableDateTime(departureDateTime)} – {formatReadableDateTime(returnDeadlineDateTime)}
            </span>
          </span>

          <span className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-border px-3 py-1.5 font-bold text-ink">
            <Users className="h-4 w-4 shrink-0 text-ink" strokeWidth={1.75} aria-hidden="true" />
            <span>{partySize} {partySize === 1 ? 'Traveler' : 'Travelers'}</span>
          </span>

          <span className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-border px-3 py-1.5 font-bold text-ink">
            <Gauge className="h-4 w-4 shrink-0 text-ink" strokeWidth={1.75} aria-hidden="true" />
            <span className="capitalize">{pace} pace</span>
          </span>

          {!isGuestView && (
            <Link
              to="/plan"
              className="relative inline-flex items-center gap-1 text-xs font-bold text-brand-strong hover:underline px-2 py-1 transition-colors after:content-[''] after:absolute after:-inset-y-2.5 after:inset-x-0 after:min-h-[44px]"
            >
              <span>Edit dates & limits</span>
              <Pencil className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
