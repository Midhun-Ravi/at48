import { Link } from 'react-router';
import { Calendar, Gauge, MapPin, Pencil, Users } from 'lucide-react';
import type { Destination, UserConstraints } from '../../types';
import { formatReadableDateTime12h, plural } from '../../utils/formatters';

export interface TripHeaderProps {
  dest: Destination;
  departureDateTime: string;
  returnDeadlineDateTime: string;
  partySize: number;
  pace: UserConstraints['pace'];
  isGuestView: boolean;
}

/** Top workspace header card displaying destination name, back link, and trip summary pills. */
export default function TripHeader({
  dest,
  departureDateTime,
  returnDeadlineDateTime,
  partySize,
  pace,
  isGuestView,
}: TripHeaderProps) {
  return (
    <div className="max-lg:border-b max-lg:border-border max-lg:pb-2.5 max-lg:space-y-2 lg:rounded-3xl lg:bg-white lg:p-5 lg:border lg:border-border lg:shadow-2xs lg:space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          to="/compare"
          className="inline-flex min-h-[44px] items-center type-label font-semibold text-ink hover:text-brand-strong px-3 py-2 rounded-xl border border-border-strong bg-white transition-colors"
        >
          ← Results
        </Link>

        <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-peach border border-border px-3 py-1 text-xs font-semibold text-ink">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-brand-strong" strokeWidth={1.75} aria-hidden="true" />
          <span>{dest.routeName}</span>
        </span>
      </div>

      <div>
        <h1 className="type-title-lg text-ink tracking-tight leading-snug">
          {dest.name}
        </h1>
        <p className="type-secondary text-muted max-w-2xl leading-relaxed mt-0.5">
          Reorder stops, adjust local drives, or use open slots while checking when you get home.
        </p>
      </div>

      {/* Trip Summary Pill Bar */}
      <div className="flex flex-wrap items-center gap-2 pt-0.5 text-xs">
        <span className="inline-flex items-start gap-1.5 rounded-xl bg-surface-peach border border-border px-3 py-1.5 font-semibold text-ink">
          <Calendar className="mt-0.5 h-4 w-4 shrink-0 text-ink" strokeWidth={1.75} aria-hidden="true" />
          <span>
            {formatReadableDateTime12h(departureDateTime)} – {formatReadableDateTime12h(returnDeadlineDateTime)}
          </span>
        </span>

        <span className="inline-flex items-center gap-1.5 rounded-xl bg-surface-peach border border-border px-3 py-1.5 font-semibold text-ink">
          <Users className="h-4 w-4 shrink-0 text-ink" strokeWidth={1.75} aria-hidden="true" />
          <span>{plural(partySize, 'Traveler')}</span>
        </span>

        <span className="inline-flex items-center gap-1.5 rounded-xl bg-surface-peach border border-border px-3 py-1.5 font-semibold text-ink">
          <Gauge className="h-4 w-4 shrink-0 text-ink" strokeWidth={1.75} aria-hidden="true" />
          <span className="capitalize">{pace} pace</span>
        </span>

        {!isGuestView && (
          <Link
            to="/plan"
            className="inline-flex min-h-[44px] items-center gap-1 type-label font-semibold text-brand-strong underline px-2.5 py-2 transition-colors"
          >
            <span>Edit dates & limits</span>
            <Pencil className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
          </Link>
        )}
      </div>
    </div>
  );
}
