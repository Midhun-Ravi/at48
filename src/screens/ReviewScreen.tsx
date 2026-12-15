import { useState, useMemo } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import {
  Bookmark,
  Calendar,
  Car,
  Check,
  ChevronDown,
  ClipboardCopy,
  Coffee,
  IndianRupee,
  Info,
  Lightbulb,
  Link2,
  Lock,
  MapPin,
  MessageCircle,
  Sparkles,
  TriangleAlert,
} from 'lucide-react';
import type { Dispatch, SetStateAction } from 'react';
import type { Destination, TimetableEntry, UserConstraints } from '../types';
import { getDestination } from '../data/destinations';
import {
  findOotyAttractionById,
  findOotyAttractionByName,
  getOotyNearbyFoodAndFuel,
} from '../data/ootyData';
import { getOotyEntryHoursAssessment } from '../utils/ootyHoursWarnings';
import {
  computeOotyPerPersonRange,
  formatOotyCostBasisText,
  formatOotyCostRangeText,
} from '../utils/ootyCostModel';
import { getCompatiblePitstops } from '../data/pitstops';
import { evaluateFeasibility, getCalendarDaysCount, parseIST } from '../engine/scheduler';
import { getDestinationImage, getPlaceImage } from '../data/images';
import { saveTrip } from '../utils/savedTrips';
import {
  buildTripSummaryText,
  buildWhatsAppShareUrl,
  computeCostComponentBreakdown,
  formatDuration,
  formatReadableDate,
  formatReadableDateTime12h,
  formatTime12h,
  formatTimeRange12h,
  plural,
} from '../utils/formatters';
import {
  buildShareableParams,
  buildShareableTripUrl,
  buildWhatsAppInvitationMessage,
  buildWhatsAppRSVPMessage,
  cleanInputDisplayName,
  parseShareableTrip,
  sanitizeDisplayName,
} from '../utils/tripShare';
import Button from '../components/ui/Button';

type Props = { inputs: UserConstraints; setInputs: Dispatch<SetStateAction<UserConstraints>> };

interface WorkspaceProps {
  dest: Destination;
  activeInputs: UserConstraints;
  initialOrganizerName: string;
  isGuestView: boolean;
  editUrl: string;
  makeCopyUrl: string;
}

interface PlannedStopRow {
  entry: TimetableEntry;
  durationMinutes: number;
  transferBeforeMinutes: number | null;
}

/** Builds ordered planned stops alongside any engine-derived inter-stop TRANSFER duration. */
function buildPlannedStopRows(timeline: TimetableEntry[]): PlannedStopRow[] {
  const rows: PlannedStopRow[] = [];
  let sawActivity = false;
  let pendingTransferMinutes: number | null = null;

  for (const item of timeline) {
    if (item.category === 'TRANSFER') {
      if (sawActivity) {
        const mins = Math.round((parseIST(item.endTime) - parseIST(item.startTime)) / 60_000);
        pendingTransferMinutes = mins > 0 ? mins : null;
      }
    } else if (item.category === 'ACTIVITY') {
      const durationMinutes = Math.round((parseIST(item.endTime) - parseIST(item.startTime)) / 60_000);
      rows.push({
        entry: item,
        durationMinutes,
        transferBeforeMinutes: sawActivity ? pendingTransferMinutes : null,
      });
      sawActivity = true;
      pendingTransferMinutes = null;
    } else if (item.category === 'DRIVE' || item.category === 'REST') {
      pendingTransferMinutes = null;
    }
  }
  return rows;
}

/** Route wrapper runs all hooks unconditionally before early returns and keys workspace on URL state. */
export default function ReviewScreen({ inputs }: Props) {
  const { id } = useParams();
  const [searchParams] = useSearchParams();

  const parsedTrip = useMemo(() => {
    if (!searchParams || searchParams.toString().length === 0) return null;
    return parseShareableTrip(searchParams, id ?? '');
  }, [searchParams, id]);

  if (parsedTrip && !parsedTrip.valid) {
    return (
      <div className="mx-auto max-w-xl space-y-4 rounded-2xl border border-verdict-blocker-border bg-verdict-blocker-bg p-6 text-center text-verdict-blocker">
        <div className="flex justify-center">
          <TriangleAlert className="h-8 w-8 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        </div>
        <h1 className="type-title-lg font-semibold text-verdict-blocker">This trip link couldn&apos;t be loaded</h1>
        <p className="type-body text-verdict-blocker">{parsedTrip.error}</p>
        <p className="type-label text-verdict-blocker">
          The link may be damaged or cut off, or its dates may be outside what @48 can plan.
        </p>
        <div className="pt-2">
          <Link
            to="/"
            className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-brand-strong px-5 py-2.5 type-body font-semibold text-white hover:bg-brand-strong-hover transition-colors"
          >
            ← Create a new trip
          </Link>
        </div>
      </div>
    );
  }

  const dest = getDestination(id ?? '');
  if (!dest) {
    return (
      <div className="mx-auto max-w-xl space-y-4 py-8 text-center text-ink">
        <h1 className="type-title-lg font-semibold text-ink">Unknown destination.</h1>
        <Link to="/compare" className="type-body text-brand-strong underline font-semibold">
          ← Back to results
        </Link>
      </div>
    );
  }

  const activeInputs = parsedTrip?.valid ? parsedTrip.data.inputs : inputs;
  const organizerName = parsedTrip?.valid
    ? parsedTrip.data.organizerName
    : activeInputs.organizerName || '';
  const isGuestView = Boolean(parsedTrip?.valid && parsedTrip.data.isGuestView);

  const shareParams = buildShareableParams(dest.id, activeInputs);
  const editUrl = `/schedule/${dest.id}?${shareParams.toString()}`;
  const copyParams = new URLSearchParams(shareParams);
  copyParams.delete('guest');
  copyParams.delete('org');
  const makeCopyUrl = `/schedule/${dest.id}?${copyParams.toString()}`;
  const workspaceKey = `${dest.id}?${searchParams.toString()}`;

  return (
    <ReviewWorkspace
      key={workspaceKey}
      dest={dest}
      activeInputs={activeInputs}
      initialOrganizerName={organizerName}
      isGuestView={isGuestView}
      editUrl={editUrl}
      makeCopyUrl={makeCopyUrl}
    />
  );
}

function ReviewWorkspace({
  dest,
  activeInputs,
  initialOrganizerName,
  isGuestView,
  editUrl,
  makeCopyUrl,
}: WorkspaceProps) {
  const [toastMessage, setToastMessage] = useState('');
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [draftOrganizerName, setDraftOrganizerName] = useState(initialOrganizerName);
  const [guestName, setGuestName] = useState('');
  const [guestError, setGuestError] = useState('');
  const [whatsappOpened, setWhatsappOpened] = useState(false);

  const effectiveInputs = useMemo<UserConstraints>(() => {
    const cleanOrg = sanitizeDisplayName(draftOrganizerName);
    return {
      ...activeInputs,
      organizerName: cleanOrg || undefined,
    };
  }, [activeInputs, draftOrganizerName]);

  const organizerDisplayName = effectiveInputs.organizerName || '';
  const isGroup = (effectiveInputs.planningMode ?? 'group') === 'group';

  const r = useMemo(() => evaluateFeasibility(dest, effectiveInputs), [dest, effectiveInputs]);
  const isNotRecommended = r.rating === 'Not Recommended' || r.returnDeadlineMarginMinutes < 0;
  const isTight = r.rating === 'Tight' && !isNotRecommended;
  const blockers = r.violations.filter(v => v.severity === 'BLOCKER');
  const warnings = r.violations.filter(v => v.severity === 'WARNING');

  const availableDays = Array.from(new Set(r.timeline.map(t => t.day))).sort((a, b) => a - b);
  const outcomeByActivityId = new Map(r.activityOutcomes.map(o => [o.activityId, o]));
  const scheduledAttractionCount = dest.activities.filter(a => {
    const status = outcomeByActivityId.get(a.id)?.status;
    return status === 'day1' || status === 'day2' || status === 'day3' || status === 'day4';
  }).length;
  const plannedStopRows = useMemo(() => buildPlannedStopRows(r.timeline), [r.timeline]);
  const returnDriveEntry = useMemo(
    () => [...r.timeline].reverse().find(t => t.category === 'DRIVE'),
    [r.timeline]
  );
  const returnDriveMins = returnDriveEntry
    ? Math.round((parseIST(returnDriveEntry.endTime) - parseIST(returnDriveEntry.startTime)) / 60_000)
    : null;

  const heroImage = getDestinationImage(dest.id);
  const compatibleStops = getCompatiblePitstops(dest.id);
  const selectedStops = compatibleStops.filter(s =>
    (effectiveInputs.selectedPitstopIds ?? []).includes(s.id)
  );

  const googleMapsDirectionsUrl = `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(
    'MG Road, Bengaluru'
  )}&destination=${encodeURIComponent(dest.name + ', India')}&travelmode=driving`;

  const partySize = effectiveInputs.partySize;
  const numDays = getCalendarDaysCount(
    effectiveInputs.departureDateTime,
    effectiveInputs.returnDeadlineDateTime
  );
  const costBreakdown = computeCostComponentBreakdown(dest, partySize, numDays);
  const ootyCostRange =
    dest.id === 'ooty'
      ? computeOotyPerPersonRange(r.estimatedTripTotalINR, partySize, costBreakdown.vehicles)
      : null;
  const fleet = useMemo(() => {
    if (partySize <= 4) {
      return {
        label: '1 Standard Car (Hatchback/Sedan)',
        badge: '1 Car',
        vehicles: 1,
        note: 'Fits 1–4 adults comfortably. 1x fuel and toll calculations apply.',
      };
    }
    if (partySize <= 6) {
      return {
        label: '1 Large SUV (6-Seater Innova / Safari)',
        badge: '1 SUV',
        vehicles: 1,
        note: 'Single 6-seater SUV. 1x vehicle fuel and toll calculations apply.',
      };
    }
    const count = Math.ceil(partySize / 5);
    return {
      label: `${count} Vehicles (Multi-Car Convoy or Tempo Traveller)`,
      badge: `${count} Cars / Tempo`,
      vehicles: count,
      note: `For ${partySize} travelers, models ${count} vehicles or a 12/17-seater Tempo Traveller. Fuel and toll budgets scale proportionally.`,
    };
  }, [partySize]);

  const summaryText = buildTripSummaryText({
    destination: dest,
    inputs: effectiveInputs,
    result: r,
    originUrl: typeof window !== 'undefined' ? window.location.origin : undefined,
  });

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 4000);
  };

  const handleCopyTripLink = async () => {
    const shareUrl = buildShareableTripUrl(dest.id, effectiveInputs);
    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast('Trip invitation link copied to clipboard!');
    } catch {
      window.prompt('Copy trip invitation link:', shareUrl);
      showToast('Trip link ready to copy.');
    }
  };

  const handleShareInviteWhatsApp = () => {
    const shareUrl = buildShareableTripUrl(dest.id, effectiveInputs);
    const msg = buildWhatsAppInvitationMessage({
      destinationName: dest.name,
      inputs: effectiveInputs,
      tripUrl: shareUrl,
    });
    window.open(buildWhatsAppShareUrl(msg), '_blank', 'noopener,noreferrer');
  };

  const handleGuestRSVP = () => {
    const cleanGuest = sanitizeDisplayName(guestName);
    if (!cleanGuest) {
      setGuestError('Please enter your name so the organizer knows who is joining.');
      return;
    }
    setGuestError('');

    const tripUrl = buildShareableTripUrl(dest.id, effectiveInputs);
    const text = buildWhatsAppRSVPMessage({
      destinationName: dest.name,
      departureDateTime: effectiveInputs.departureDateTime,
      returnDeadlineDateTime: effectiveInputs.returnDeadlineDateTime,
      organizerName: organizerDisplayName || 'the organizer',
      guestName: cleanGuest,
      tripUrl,
    });

    setWhatsappOpened(true);
    window.open(buildWhatsAppShareUrl(text), '_blank', 'noopener,noreferrer');
  };

  const handleCopySummary = async () => {
    try {
      await navigator.clipboard.writeText(summaryText);
      showToast('Trip summary text copied to clipboard!');
    } catch {
      window.prompt('Copy trip summary:', summaryText);
      showToast('Trip summary ready to copy.');
    }
  };

  const handleSaveTrip = () => {
    const shareUrl = buildShareableTripUrl(dest.id, effectiveInputs);
    saveTrip({
      destinationId: dest.id,
      destinationName: dest.name,
      routeName: dest.routeName,
      departureDateTime: effectiveInputs.departureDateTime,
      returnDeadlineDateTime: effectiveInputs.returnDeadlineDateTime,
      pace: effectiveInputs.pace,
      partySize: effectiveInputs.partySize,
      perPersonBudgetINR: effectiveInputs.perPersonBudgetINR,
      planningMode: effectiveInputs.planningMode,
      organizerName: organizerDisplayName,
      shareUrl,
    });
    setSavedSuccess(true);
    showToast('Saved on this device.');
  };

  return (
    <section className="relative mx-auto max-w-5xl space-y-5 md:space-y-0 md:grid md:grid-cols-12 md:gap-6 md:items-start pb-sticky-share md:pb-0 w-full min-w-0">
      <div className="md:col-span-12 space-y-4">
      {/* Compact Header: one h1 + one clear back link */}
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
        <h1 className="type-title-lg font-semibold text-ink tracking-tight">
          {isNotRecommended
            ? 'This trip needs adjusting'
            : isTight
            ? 'This works, with little spare time'
            : 'Ready to hit the road?'}
        </h1>
        <Link
          to={editUrl}
          className="inline-flex items-center min-h-[44px] min-w-[44px] px-1 type-body font-semibold text-brand-strong underline hover:text-brand-strong-hover transition-colors"
        >
          ← Back to trip
        </Link>
      </header>

      {/* Blocker Alert Box when schedule violates constraints or deadline */}
      {isNotRecommended && (
        <div className="rounded-2xl border-2 border-verdict-blocker-border bg-verdict-blocker-bg p-4 text-verdict-blocker space-y-2.5 shadow-xs">
          <div className="flex items-center gap-2">
            <TriangleAlert className="h-5 w-5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <h2 className="type-body font-semibold text-verdict-blocker uppercase tracking-wide">
              Problems to fix
            </h2>
          </div>
          <ul className="space-y-1.5 type-label leading-relaxed text-verdict-blocker list-disc list-inside">
            {r.returnDeadlineMarginMinutes < 0 && (
              <li>
                <strong className="font-semibold">Past your return time:</strong> Projected home arrival is{' '}
                {formatReadableDateTime12h(r.homeArrivalTime)}, which is{' '}
                <strong className="font-semibold type-num">
                  {formatDuration(Math.abs(r.returnDeadlineMarginMinutes))}
                </strong>{' '}
                after your deadline ({formatReadableDateTime12h(effectiveInputs.returnDeadlineDateTime)}).
              </li>
            )}
            {blockers.map((b, i) => (
              <li key={`blocker-${i}`}>
                <strong className="font-semibold">{b.type.replace(/_/g, ' ')}:</strong> {b.message}
              </li>
            ))}
            {warnings.map((w, i) => (
              <li key={`warn-${i}`}>
                <strong className="font-semibold">{w.type.replace(/_/g, ' ')}:</strong> {w.message}
              </li>
            ))}
          </ul>
          <p className="type-label leading-relaxed text-verdict-blocker pt-1 border-t border-verdict-blocker-border">
            <Lightbulb className="inline h-3.5 w-3.5 mr-1 align-[-2px] shrink-0" strokeWidth={1.75} aria-hidden="true" />
            Use <strong className="font-semibold">← Back to trip</strong> above to trim or move stops, or adjust your return time on Plan.
          </p>
        </div>
      )}
      </div>

      {/* Left Column: Hero -> Planned stops -> Planning assumptions -> Accordions (single visual/DOM order at all widths) */}
      <div className="space-y-5 md:col-span-7">
      {/* Compact Destination Hero + 3 Primary Facts */}
      <div className="overflow-hidden rounded-2xl border border-border bg-white shadow-sm">
        <div className="relative h-40 sm:h-48 md:h-56 w-full bg-surface-peach overflow-hidden">
          {heroImage && (
            <img
              src={heroImage.src}
              alt={heroImage.alt}
              loading="lazy"
              className="h-full w-full object-cover"
            />
          )}
          <div className="pointer-events-none absolute inset-0 photo-card-scrim" />

          <div className="absolute top-3 left-3">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 type-label font-semibold uppercase tracking-wider shadow-xs ${
                r.rating === 'Not Recommended'
                  ? 'bg-verdict-blocker text-white'
                  : r.rating === 'Tight'
                  ? 'bg-verdict-tight text-white'
                  : 'bg-verdict-comfortable text-white'
              }`}
            >
              {r.rating === 'Tight' ? 'Tight Schedule' : r.rating}
            </span>
          </div>

          {heroImage && (
            <div className="absolute top-3 right-3">
              <span className="rounded-full bg-black/55 px-2.5 py-0.5 type-label text-white/90">
                {heroImage.author} · {heroImage.license}
              </span>
            </div>
          )}

          <div className="absolute bottom-3 left-4 right-4 text-white">
            <h2 className="type-title-lg font-semibold">{dest.name}</h2>
            <p className="type-label text-white/90 mt-0.5">
              {formatReadableDate(effectiveInputs.departureDateTime)} –{' '}
              {formatReadableDate(effectiveInputs.returnDeadlineDateTime)} ·{' '}
              <span className="type-num">
                {plural(effectiveInputs.partySize, 'traveler')}
              </span>{' '}
              ({isGroup ? 'Group' : 'Solo'}) ·{' '}
              <span className="type-num">{dest.oneWayDistanceKm} km</span>
            </p>
          </div>
        </div>

        {/* Immediate 3 Primary Facts Bar */}
        <div className="p-4 grid grid-cols-3 gap-2 text-center border-t border-border bg-surface-peach">
          <div>
            <span className="block type-label font-semibold text-muted">Home by</span>
            <span className="mt-0.5 block type-body type-num text-ink">
              {formatReadableDateTime12h(r.homeArrivalTime).replace(/^[A-Za-z]+,\s*\d+\s*[A-Za-z]+,\s*/, `${formatReadableDate(r.homeArrivalTime).slice(0, 3)} `)}
            </span>
            <span className="block type-label text-muted">
              Limit {formatTime12h(effectiveInputs.returnDeadlineDateTime)}
            </span>
          </div>

          <div className="border-x border-border px-1">
            <span className="block type-label font-semibold text-muted">Spare time</span>
            <span
              className={`mt-0.5 block type-body type-num ${
                r.returnDeadlineMarginMinutes < 0 ? 'text-verdict-blocker' : 'text-verdict-comfortable'
              }`}
            >
              {formatDuration(r.returnDeadlineMarginMinutes, true)}
            </span>
            <span className="block type-label text-muted">
              {r.returnDeadlineMarginMinutes >= 0 ? 'before deadline' : 'projected late'}
            </span>
          </div>

          <div>
            <span className="block type-label font-semibold text-muted">Per person</span>
            <span className="mt-0.5 block type-body type-num text-ink">
              ₹{r.estimatedCostPerPersonINR.toLocaleString('en-IN')}
            </span>
            <span className="block type-label text-muted">
              ₹{r.estimatedTripTotalINR.toLocaleString('en-IN')} total
            </span>
          </div>
        </div>

        {(dest.honestDriveRangeLabel || dest.beforeYouGoNote) && (
          <div className="px-4 py-3 border-t border-border bg-white space-y-1.5 type-label text-ink leading-relaxed">
            {dest.honestDriveRangeLabel && (
              <p className="text-muted">
                {dest.honestDriveRangeLabel}
              </p>
            )}
            {dest.beforeYouGoNote && (
              <p>
                <strong className="font-semibold">Before you go:</strong> {dest.beforeYouGoNote}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Planned Stops Card */}
      <div className="rounded-2xl border border-border bg-white p-4 space-y-2.5 shadow-2xs">
        <h2 className="type-title font-semibold text-ink">Planned stops</h2>
        {plannedStopRows.length === 0 ? (
          <p className="type-secondary text-muted">
            No scheduled stops added yet. Use <strong className="font-semibold text-ink">← Back to trip</strong> to add stops.
          </p>
        ) : (
          <ol className="space-y-2 list-none">
            {plannedStopRows.map((row, index) => {
              const rowOotyAttr =
                dest.id === 'ooty'
                  ? (row.entry.activityId ? findOotyAttractionById(row.entry.activityId) : undefined) ??
                    (row.entry.isCustom ? findOotyAttractionByName(row.entry.label) : undefined)
                  : undefined;
              const rowOotyAssessment = rowOotyAttr
                ? getOotyEntryHoursAssessment(rowOotyAttr, row.entry.startTime, row.entry.endTime)
                : undefined;

              return (
                <li key={row.entry.id} className="space-y-1">
                  {row.transferBeforeMinutes !== null && row.transferBeforeMinutes > 0 && (
                    <p className="type-label text-muted pl-1">
                      Local drive · about <span className="type-num">{row.transferBeforeMinutes}</span> min
                    </p>
                  )}
                  <div className="flex items-baseline justify-between gap-2 type-secondary text-ink">
                    <span className="min-w-0 font-semibold">
                      <span className="type-num">{index + 1}.</span> {row.entry.label}{' '}
                      <span className="type-label font-normal text-muted">· Day {row.entry.day}</span>
                    </span>
                    <span className="type-label type-num text-ink shrink-0">
                      {formatTimeRange12h(row.entry.startTime, row.entry.endTime)} ({formatDuration(row.durationMinutes)})
                    </span>
                  </div>
                  {rowOotyAssessment?.notices.map(notice => (
                    <p
                      key={`${notice.code}-${notice.severity}`}
                      className={`type-label leading-relaxed pl-3 ${
                        notice.severity === 'warning'
                          ? 'text-verdict-tight font-semibold'
                          : 'text-muted'
                      }`}
                    >
                      {notice.severity === 'warning' && (
                        <TriangleAlert
                          className="inline h-3.5 w-3.5 mr-1 align-[-2px] shrink-0"
                          strokeWidth={1.75}
                          aria-hidden="true"
                        />
                      )}
                      {notice.text}
                    </p>
                  ))}
                </li>
              );
            })}
          </ol>
        )}
        {returnDriveEntry && returnDriveMins !== null && (
          <p className="type-label text-muted pt-2 border-t border-border">
            Day <span className="type-num">{returnDriveEntry.day}</span> return drive:{' '}
            <span className="type-num text-ink">
              {formatTimeRange12h(returnDriveEntry.startTime, returnDriveEntry.endTime)} ({formatDuration(returnDriveMins)})
            </span>
          </p>
        )}
      </div>

      {/* Honest Planning Assumptions & Disclosures */}
      <div className="rounded-2xl border border-border bg-surface-peach/70 p-4 sm:p-5 space-y-2.5 type-label text-muted leading-relaxed">
        <h2 className="type-label font-semibold uppercase tracking-wider text-ink">
          Planning assumptions and disclosures
        </h2>
        <ul className="space-y-2 list-none">
          <li className="flex items-start gap-2">
            <Car className="mt-0.5 h-4 w-4 shrink-0 text-ink" strokeWidth={1.75} aria-hidden="true" />
            <span>
              <strong className="font-semibold text-ink">20% traffic cushion:</strong> Highway travel times include a mandatory 20% traffic buffer above Google Maps / OSM baseline times. This is a deterministic planning assumption, not live GPS traffic.
            </span>
          </li>
          <li className="flex items-start gap-2">
            <IndianRupee className="mt-0.5 h-4 w-4 shrink-0 text-ink" strokeWidth={1.75} aria-hidden="true" />
            <span>
              <strong className="font-semibold text-ink">Cost estimate:</strong> Cost per person assumes {plural(partySize, 'traveler')} sharing {plural(fleet.vehicles, 'vehicle')} and {plural(Math.ceil(partySize / 2), 'twin-sharing hotel room')}. Personal meals, activities, and discretionary shopping are excluded.
            </span>
          </li>
          <li className="flex items-start gap-2">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-ink" strokeWidth={1.75} aria-hidden="true" />
            <span>
              <strong className="font-semibold text-ink">Saved on this device only:</strong> Saving keeps your trip in this browser. There&apos;s no account or cloud copy, and clearing browser data removes it.
            </span>
          </li>
          <li className="flex items-start gap-2">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-ink" strokeWidth={1.75} aria-hidden="true" />
            <span>
              <strong className="font-semibold text-ink">Starting point:</strong> Calculations use MG Road, Bengaluru as the common origin and final arrival point.
            </span>
          </li>
          <li className="flex items-start gap-2">
            <Link2 className="mt-0.5 h-4 w-4 shrink-0 text-ink" strokeWidth={1.75} aria-hidden="true" />
            <span>
              <strong className="font-semibold text-ink">What the link includes:</strong> Shared trip links serialize dates, group size, budget, highway pitstops, custom stops, and timing edits. Guest links stay read-only without altering your saved trip.
            </span>
          </li>
        </ul>
      </div>

      {/* Sentence-case collapsed accordions */}
      <details className="group rounded-2xl border border-border bg-white p-4 sm:p-5 shadow-2xs">
        <summary className="flex items-center justify-between cursor-pointer select-none min-h-[44px]">
          <div className="flex items-center gap-2">
            <Car className="h-4 w-4 shrink-0 text-ink" strokeWidth={1.75} aria-hidden="true" />
            <div>
              <h2 className="type-body font-semibold text-ink">Vehicles and cost sharing</h2>
              <p className="type-label text-muted">
                <span className="type-num">{plural(partySize, 'traveler')}</span> ({fleet.badge}) ·{' '}
                <span className="type-num">₹{r.estimatedCostPerPersonINR.toLocaleString('en-IN')}</span>/person
              </p>
            </div>
          </div>
          <ChevronDown className="h-4 w-4 shrink-0 text-muted group-open:rotate-180 transition-transform duration-200 motion-reduce:transition-none" strokeWidth={2} aria-hidden="true" />
        </summary>
        <div className="mt-3 space-y-3 pt-3 border-t border-border type-label">
          <div className="rounded-xl border border-border bg-surface-peach p-3.5 space-y-2">
            <strong className="block type-secondary font-semibold text-ink">{fleet.label}</strong>
            <p className="text-muted leading-relaxed">{fleet.note}</p>
            <div className="pt-2 border-t border-border grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div>
                <span className="text-muted block">Round-trip fuel</span>
                <span className="type-num text-ink">₹{costBreakdown.fuelINR.toLocaleString('en-IN')}</span>
              </div>
              <div>
                <span className="text-muted block">Highway tolls</span>
                <span className="type-num text-ink">₹{costBreakdown.tollsINR.toLocaleString('en-IN')}</span>
              </div>
              <div>
                <span className="text-muted block">
                  Stays ({plural(costBreakdown.numNights, 'night')}, {plural(costBreakdown.rooms, 'room')})
                </span>
                <span className="type-num text-ink">₹{costBreakdown.stayINR.toLocaleString('en-IN')}</span>
              </div>
              <div>
                <span className="text-muted block">Per person</span>
                <span className="type-num text-ink">₹{r.estimatedCostPerPersonINR.toLocaleString('en-IN')}</span>
              </div>
            </div>
          </div>
          <p className="text-muted leading-relaxed">
            <Lightbulb className="inline h-3.5 w-3.5 mr-1 align-[-2px] shrink-0 text-brand-strong" strokeWidth={1.75} aria-hidden="true" />
            Fuel and toll expenses are divided equally {partySize === 1 ? `for ${plural(1, 'traveler')}` : `among all ${plural(partySize, 'traveler')}`}. Accommodation assumes twin sharing rooms. Personal dining and souvenir purchases are excluded.
          </p>
          {dest.id === 'ooty' && ootyCostRange && (
            <div className="space-y-1 text-muted leading-relaxed">
              <p>{formatOotyCostBasisText()}</p>
              <p>{formatOotyCostRangeText(ootyCostRange.perPersonLowINR, ootyCostRange.perPersonHighINR)}</p>
            </div>
          )}
        </div>
      </details>

      <details className="group rounded-2xl border border-border bg-white p-4 sm:p-5 shadow-2xs">
        <summary className="flex items-center justify-between cursor-pointer select-none min-h-[44px]">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 shrink-0 text-ink" strokeWidth={1.75} aria-hidden="true" />
            <div>
              <h2 className="type-body font-semibold text-ink">Day-by-day itinerary</h2>
              <p className="type-label text-muted">
                Hour-by-hour breakdown across {plural(availableDays.length, 'day')}
              </p>
            </div>
          </div>
          <ChevronDown className="h-4 w-4 shrink-0 text-muted group-open:rotate-180 transition-transform duration-200 motion-reduce:transition-none" strokeWidth={2} aria-hidden="true" />
        </summary>
        <div className="mt-3 space-y-3 pt-3 border-t border-border">
          {availableDays.map(day => {
            const items = r.timeline.filter(t => t.day === day && t.category !== 'REST');
            const dayDate = r.timeline.find(t => t.day === day)?.startTime;
            return (
              <div key={day} className="rounded-xl border border-border bg-surface-peach p-3.5 space-y-2">
                <div className="flex items-center justify-between border-b border-border pb-1.5">
                  <h3 className="type-secondary font-semibold text-ink">
                    Day {day} {dayDate && <span className="type-label font-normal text-muted">· {formatReadableDate(dayDate)}</span>}
                  </h3>
                  <span className="type-label text-muted">{plural(items.length, 'segment')}</span>
                </div>
                <div className="space-y-1.5">
                  {items.map(item => {
                    const duration = Math.round((parseIST(item.endTime) - parseIST(item.startTime)) / 60_000);
                    return (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-border bg-white p-2.5 type-label"
                      >
                        <span className="font-semibold text-ink">{item.label}</span>
                        <span className="type-num text-muted shrink-0">
                          {formatTime12h(item.startTime)} – {formatTime12h(item.endTime)} ({formatDuration(duration)})
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </details>

      <details className="group rounded-2xl border border-border bg-white p-4 sm:p-5 shadow-2xs">
        <summary className="flex items-center justify-between cursor-pointer select-none min-h-[44px]">
          <div className="flex items-center gap-2">
            <MapPin className="h-4 w-4 shrink-0 text-ink" strokeWidth={1.75} aria-hidden="true" />
            <div>
              <h2 className="type-body font-semibold text-ink">Route and planned places</h2>
              <p className="type-label text-muted">
                {plural(scheduledAttractionCount, 'attraction')}, {plural(selectedStops.length, 'highway pitstop')}, and custom stops
              </p>
            </div>
          </div>
          <ChevronDown className="h-4 w-4 shrink-0 text-muted group-open:rotate-180 transition-transform duration-200 motion-reduce:transition-none" strokeWidth={2} aria-hidden="true" />
        </summary>
        <div className="mt-3 space-y-3 pt-3 border-t border-border type-label">
          <div className="flex justify-end">
            <a
              href={googleMapsDirectionsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center min-h-[44px] min-w-[44px] px-1 type-label font-semibold text-brand-strong underline"
            >
              Open in Maps ↗
            </a>
          </div>
          {selectedStops.length > 0 && (
            <div className="rounded-xl border border-border bg-surface-peach p-3.5 space-y-2">
              <span className="flex items-center gap-1.5 font-semibold text-ink uppercase tracking-wider">
                <Coffee className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" /> Selected highway pitstops ({selectedStops.length})
              </span>
              {selectedStops.map(stop => (
                <div key={stop.id} className="flex gap-3 items-center pt-1.5 border-t border-border first:border-t-0">
                  <div className="text-muted flex-1">
                    <strong className="block type-secondary font-semibold text-ink">{stop.name}</strong>
                    <p>
                      Est. stop time: <span className="type-num">{stop.dwellMinutes}m</span> · Detour:{' '}
                      <span className="type-num">{stop.detourMinutes}m</span> (+{stop.dwellMinutes + stop.detourMinutes}m total)
                    </p>
                  </div>
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(stop.name)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex min-h-[44px] items-center rounded-lg bg-white border border-border-strong px-3 py-1.5 font-semibold text-brand-strong hover:bg-surface-peach transition-colors"
                  >
                    Directions ↗
                  </a>
                </div>
              ))}
            </div>
          )}

          <div className="grid gap-2 sm:grid-cols-2">
            {dest.activities.map(a => {
              const isSkipped = effectiveInputs.disabledActivityIds.includes(a.id);
              const outcome = outcomeByActivityId.get(a.id);
              const isNotFitted =
                !isSkipped && (outcome?.status === 'omitted' || outcome?.status === 'unavailable');
              const aImg = getPlaceImage(a.id);
              const ootyDefaultAttr =
                dest.id === 'ooty' && !isSkipped ? findOotyAttractionById(a.id) : undefined;
              const ootyDefaultNearby = ootyDefaultAttr
                ? getOotyNearbyFoodAndFuel(ootyDefaultAttr.id)
                : undefined;

              return (
                <div
                  key={a.id}
                  className={`flex items-start gap-3 rounded-xl border p-2.5 ${
                    isSkipped ? 'border-border bg-surface-peach opacity-60' : 'border-border bg-white'
                  }`}
                >
                  {aImg && (
                    <img src={aImg.src} alt={aImg.alt} className="h-10 w-10 rounded-lg object-cover shrink-0" />
                  )}
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <span className="block font-semibold text-ink">{a.name}</span>
                    <span className="block text-muted">
                      {isSkipped
                        ? 'Skipped'
                        : isNotFitted
                        ? "Doesn't fit this plan"
                        : `${formatDuration(a.durationMinutes)} planned visit`}
                    </span>
                    {ootyDefaultAttr && (
                      <span className="block text-muted">{ootyDefaultAttr.hours.displayText}</span>
                    )}
                    {ootyDefaultNearby && (
                      <span className="block text-muted">
                        {ootyDefaultNearby.places.length > 0
                          ? `Food & fuel within 5 km: ${ootyDefaultNearby.places
                              .map(p => `${p.placeName} (${p.driveMinutes} min)`)
                              .join(', ')}`
                          : ootyDefaultNearby.note ?? 'No food or fuel listed nearby'}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}

            {(effectiveInputs.customActivities ?? []).map(ca => {
              const ootyAttr =
                dest.id === 'ooty' ? findOotyAttractionByName(ca.name) : undefined;
              const ootyNearby = ootyAttr ? getOotyNearbyFoodAndFuel(ootyAttr.id) : undefined;
              const feeLine = ootyAttr
                ? ootyAttr.fee.displayText
                : ca.costPerPersonINR
                ? `₹${ca.costPerPersonINR}`
                : 'Free';

              return (
                <div key={ca.id} className="flex items-start gap-3 rounded-xl border border-border bg-surface-peach p-2.5">
                  <div className="h-10 w-10 rounded-lg bg-brand-strong text-white flex items-center justify-center shrink-0">
                    <Sparkles className="h-5 w-5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <span className="block font-semibold text-ink">{ca.name}</span>
                    <span className="block text-muted">
                      Day {ca.day} · {ootyAttr ? formatDuration(ca.durationMinutes) : `${ca.durationMinutes}m`} · {feeLine}
                    </span>
                    {ootyAttr && (
                      <span className="block text-muted">{ootyAttr.hours.displayText}</span>
                    )}
                    {ootyNearby && (
                      <span className="block text-muted">
                        {ootyNearby.places.length > 0
                          ? `Food & fuel within 5 km: ${ootyNearby.places
                              .map(p => `${p.placeName} (${p.driveMinutes} min)`)
                              .join(', ')}`
                          : ootyNearby.note ?? 'No food or fuel listed nearby'}
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </details>

      <details className="group rounded-2xl border border-border bg-white p-4 sm:p-5 shadow-2xs">
        <summary className="flex items-center justify-between cursor-pointer select-none min-h-[44px]">
          <div className="flex items-center gap-2">
            <ClipboardCopy className="h-4 w-4 shrink-0 text-ink" strokeWidth={1.75} aria-hidden="true" />
            <div>
              <h2 className="type-body font-semibold text-ink">Plain-text summary</h2>
              <p className="type-label text-muted">Unformatted text for messaging apps or notes</p>
            </div>
          </div>
          <ChevronDown className="h-4 w-4 shrink-0 text-muted group-open:rotate-180 transition-transform duration-200 motion-reduce:transition-none" strokeWidth={2} aria-hidden="true" />
        </summary>
        <div className="mt-3 space-y-2.5 pt-3 border-t border-border">
          <div className="flex justify-end">
            <Button
              variant="secondary"
              size="sm"
              touchTarget="min-44"
              onClick={handleCopySummary}
              leftIcon={<ClipboardCopy className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />}
            >
              Copy full text
            </Button>
          </div>
          <pre className="max-h-60 overflow-y-auto whitespace-pre-wrap rounded-xl border border-border bg-surface-peach p-3.5 type-label text-ink font-mono leading-relaxed">
            {summaryText}
          </pre>
        </div>
      </details>
      </div>

      {/* Right Column: Organizer Setup/Save (or Guest RSVP) + Share Bar (fixed above BottomNav on mobile; static in flow at md+) */}
      <div className="space-y-5 md:col-span-5">
      {!isGuestView ? (
        <div className="rounded-2xl border border-border bg-white p-4 space-y-3 shadow-2xs">
          <div className="space-y-3">
            <div className="space-y-1.5">
              <label htmlFor="organizer-name-input" className="block type-label font-semibold text-muted">
                Your name (shown on the invite)
              </label>
              <input
                id="organizer-name-input"
                type="text"
                maxLength={40}
                placeholder="e.g. Ananya (appears on WhatsApp link)"
                value={draftOrganizerName}
                onChange={e => setDraftOrganizerName(cleanInputDisplayName(e.target.value))}
                className="w-full min-h-[44px] rounded-xl border border-border-strong bg-white px-3 py-2 type-body text-ink placeholder:text-muted focus:border-brand-strong"
              />
            </div>

            <Button
              variant="secondary"
              size="sm"
              touchTarget="min-44"
              onClick={handleSaveTrip}
              leftIcon={
                savedSuccess ? (
                  <Check className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
                ) : (
                  <Bookmark className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                )
              }
            >
              {savedSuccess ? 'Saved on this device' : 'Save to this device'}
            </Button>
          </div>
          {savedSuccess && (
            <p className="type-label text-muted">Available under My Trip on this browser.</p>
          )}
        </div>
      ) : (
        <div id="guest-rsvp" className="rounded-2xl border border-border bg-white p-4 space-y-3 shadow-2xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="type-body font-semibold text-ink">
              Read-only invitation from {organizerDisplayName || 'the organizer'}
            </span>
            <Link
              to={makeCopyUrl}
              className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-border-strong bg-surface-peach px-3.5 py-2 type-label font-semibold text-ink hover:bg-surface-peach-strong transition-colors"
            >
              Make my own copy
            </Link>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="guest-rsvp-name" className="block type-label font-semibold text-muted">
              Your name to RSVP
            </label>
            <input
              id="guest-rsvp-name"
              type="text"
              maxLength={40}
              placeholder="e.g. Rohan"
              value={guestName}
              onChange={e => {
                setGuestError('');
                setGuestName(cleanInputDisplayName(e.target.value));
              }}
              className="w-full min-h-[44px] rounded-xl border border-border-strong bg-white px-3 py-2 type-body text-ink placeholder:text-muted focus:border-brand-strong"
            />
          </div>

          {guestError && <p className="type-label font-semibold text-verdict-blocker">{guestError}</p>}
          {whatsappOpened && (
            <p className="type-label font-semibold text-ink">
              ✓ WhatsApp opened. Send the message there to complete your RSVP.
            </p>
          )}
          <p className="type-label leading-relaxed text-muted pt-1 border-t border-border">
            <Info className="inline h-3.5 w-3.5 mr-1 align-[-2px] shrink-0 text-brand-strong" strokeWidth={1.75} aria-hidden="true" />
            WhatsApp opens with a prefilled reply. Opening WhatsApp does not confirm delivery automatically. Guest actions on this link never modify the organizer&apos;s original trip schedule.
          </p>
        </div>
      )}

      {toastMessage && (
        <p role="status" className="text-center type-body font-semibold text-brand-strong py-1">
          ✓ {toastMessage}
        </p>
      )}

      <div
        data-sticky-share-bar
        className="fixed sticky-above-bottom-nav left-1/2 -translate-x-1/2 w-[calc(100%-1.5rem)] max-w-3xl z-30 rounded-2xl border border-border-strong bg-surface-card p-2.5 shadow-lg flex items-center gap-2 md:static md:left-auto md:translate-x-0 md:w-full md:max-w-none md:p-3 md:shadow-xs"
      >
        <Button
          variant="secondary"
          size="md"
          touchTarget="min-44"
          onClick={handleCopyTripLink}
          leftIcon={<Link2 className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />}
          className="shrink-0 min-[360px]:px-3.5 justify-center whitespace-nowrap"
        >
          Copy link
        </Button>

        {isGuestView ? (
          <Button
            variant="whatsapp"
            size="md"
            touchTarget="min-44"
            onClick={handleGuestRSVP}
            leftIcon={<MessageCircle className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />}
            className="flex-1 min-w-0 px-3 justify-center text-center leading-tight"
          >
            Send RSVP via WhatsApp
          </Button>
        ) : (
          <Button
            variant="whatsapp"
            size="md"
            touchTarget="min-44"
            onClick={handleShareInviteWhatsApp}
            leftIcon={<MessageCircle className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />}
            className="flex-1 min-w-0 min-[360px]:px-3.5 justify-center min-[360px]:whitespace-nowrap"
          >
            WhatsApp invite
          </Button>
        )}
      </div>
      </div>
    </section>
  );
}
