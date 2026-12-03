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
import type { UserConstraints } from '../types';
import { getDestination } from '../data/destinations';
import { getCompatiblePitstops } from '../data/pitstops';
import { evaluateFeasibility, parseIST } from '../engine/scheduler';
import { getDestinationImage, getPlaceImage } from '../data/images';
import ProgressBar from '../components/ProgressBar';
import { saveTrip } from '../utils/savedTrips';
import {
  buildTripSummaryText,
  buildWhatsAppShareUrl,
  formatDuration,
  formatReadableDate,
  formatReadableDateTime,
  formatTimelineTime,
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
import TactileButton from '../components/ui/TactileButton';
import ScenicBackground from '../components/scenic/ScenicBackground';

type Props = { inputs: UserConstraints; setInputs: Dispatch<SetStateAction<UserConstraints>> };

export default function ReviewScreen({ inputs }: Props) {
  const { id } = useParams();
  const [searchParams] = useSearchParams();

  const [toastMessage, setToastMessage] = useState('');
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [guestName, setGuestName] = useState('');
  const [guestError, setGuestError] = useState('');
  const [whatsappOpened, setWhatsappOpened] = useState(false);

  // Parse shareable query parameters if present
  const parsedTrip = useMemo(() => {
    if (!searchParams || searchParams.toString().length === 0) return null;
    return parseShareableTrip(searchParams, id ?? '');
  }, [searchParams, id]);

  // Defensive fallback if invalid or corrupted URL parameters
  if (parsedTrip && !parsedTrip.valid) {
    return (
      <div className="mx-auto max-w-xl space-y-4 rounded-2xl border border-verdict-blocker-border bg-verdict-blocker-bg p-6 text-center text-verdict-blocker">
        <div className="flex justify-center">
          <TriangleAlert className="h-8 w-8 shrink-0" strokeWidth={1.75} aria-hidden="true" />
        </div>
        <h2 className="text-xl font-bold text-verdict-blocker">Trip Link Could Not Be Loaded</h2>
        <p className="text-sm text-verdict-blocker">{parsedTrip.error}</p>
        <p className="text-xs text-verdict-blocker">
          The link may be corrupted, truncated, or contains out-of-range travel dates.
        </p>
        <div className="pt-2">
          <Link
            to="/"
            className="inline-block rounded-xl bg-brand-strong px-5 py-3 text-sm font-bold text-white hover:bg-brand-strong-hover transition-colors"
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
        <p className="text-lg font-bold text-ink">Unknown destination.</p>
        <Link to="/compare" className="text-brand-strong underline font-semibold">
          ← Back to comparison
        </Link>
      </div>
    );
  }

  // Active inputs: Reconstructed from validated URL parameters if present; otherwise use app inputs
  const activeInputs = parsedTrip?.valid ? parsedTrip.data.inputs : inputs;
  const organizerName = parsedTrip?.valid
    ? parsedTrip.data.organizerName
    : activeInputs.organizerName || '';
  const isGroup = (activeInputs.planningMode ?? 'group') === 'group';
  const isGuestView = Boolean(parsedTrip?.valid && parsedTrip.data.isGuestView);

  const handleGuestRSVP = () => {
    const cleanGuest = sanitizeDisplayName(guestName);
    if (!cleanGuest) {
      setGuestError('Please enter your name so the organizer knows who is joining.');
      return;
    }
    setGuestError('');

    const tripUrl = buildShareableTripUrl(dest.id, activeInputs);
    const text = buildWhatsAppRSVPMessage({
      destinationName: dest.name,
      departureDateTime: activeInputs.departureDateTime,
      returnDeadlineDateTime: activeInputs.returnDeadlineDateTime,
      organizerName: organizerName || 'the organizer',
      guestName: cleanGuest,
      tripUrl,
    });

    setWhatsappOpened(true);
    window.open(buildWhatsAppShareUrl(text), '_blank', 'noopener,noreferrer');
  };

  // Evaluate feasibility using the deterministic engine
  const r = evaluateFeasibility(dest, activeInputs);

  const isNotRecommended = r.rating === 'Not Recommended' || r.returnDeadlineMarginMinutes < 0;
  const isTight = r.rating === 'Tight' && !isNotRecommended;
  const blockers = r.violations.filter(v => v.severity === 'BLOCKER');
  const warnings = r.violations.filter(v => v.severity === 'WARNING');

  const availableDays = Array.from(new Set(r.timeline.map(t => t.day))).sort((a, b) => a - b);

  const heroImage = getDestinationImage(dest.id);
  const compatibleStops = getCompatiblePitstops(dest.id);
  const selectedStops = compatibleStops.filter(s =>
    (activeInputs.selectedPitstopIds ?? []).includes(s.id)
  );

  const shareParams = buildShareableParams(dest.id, activeInputs);
  const editUrl = `/schedule/${dest.id}?${shareParams.toString()}`;

  const summaryText = buildTripSummaryText({
    destination: dest,
    inputs: activeInputs,
    result: r,
    originUrl: typeof window !== 'undefined' ? window.location.origin : undefined,
  });

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(''), 4000);
  };

  const handleCopyTripLink = async () => {
    const shareUrl = buildShareableTripUrl(dest.id, activeInputs);
    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast('Trip invitation link copied to clipboard!');
    } catch {
      window.prompt('Copy trip invitation link:', shareUrl);
      showToast('Trip link ready to copy.');
    }
  };

  const handleShareInviteWhatsApp = () => {
    const shareUrl = buildShareableTripUrl(dest.id, activeInputs);
    const msg = buildWhatsAppInvitationMessage({
      destinationName: dest.name,
      inputs: activeInputs,
      tripUrl: shareUrl,
    });
    const url = buildWhatsAppShareUrl(msg);
    window.open(url, '_blank', 'noopener,noreferrer');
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

  const handleShareSummaryWhatsApp = () => {
    const url = buildWhatsAppShareUrl(summaryText);
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const handleSaveTrip = () => {
    const shareUrl = buildShareableTripUrl(dest.id, activeInputs);
    saveTrip({
      destinationId: dest.id,
      destinationName: dest.name,
      routeName: dest.routeName,
      departureDateTime: activeInputs.departureDateTime,
      returnDeadlineDateTime: activeInputs.returnDeadlineDateTime,
      pace: activeInputs.pace,
      partySize: activeInputs.partySize,
      perPersonBudgetINR: activeInputs.perPersonBudgetINR,
      planningMode: activeInputs.planningMode,
      organizerName: activeInputs.organizerName,
      shareUrl,
    });
    setSavedSuccess(true);
    showToast('Trip saved to this device! Reopen anytime from "My Trip".');
  };

  const googleMapsDirectionsUrl = `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent('MG Road, Bengaluru')}&destination=${encodeURIComponent(dest.name + ', India')}&travelmode=driving`;

  // Vehicle fleet modeling
  const partySize = activeInputs.partySize;
  const getFleetInfo = (size: number) => {
    if (size <= 4) {
      return {
        label: '1 Standard Car (Hatchback/Sedan)',
        badge: '1 Car',
        vehicles: 1,
        note: 'Fits 1–4 adults comfortably. 1x fuel and toll calculations apply.',
      };
    }
    if (size <= 6) {
      return {
        label: '1 Large SUV (6-Seater Innova / Safari)',
        badge: '1 SUV',
        vehicles: 1,
        note: 'Single 6-seater SUV. 1x vehicle fuel and toll calculations apply.',
      };
    }
    const count = Math.ceil(size / 5);
    return {
      label: `${count} Vehicles (Multi-Car Convoy or Tempo Traveller)`,
      badge: `${count} Cars / Tempo`,
      vehicles: count,
      note: `For ${size} travelers, models ${count} vehicles or a 12/17-seater Tempo Traveller. Fuel and toll budgets scale proportionally.`,
    };
  };

  const fleet = getFleetInfo(partySize);

  return (
    <section className="relative mx-auto max-w-3xl space-y-6 w-full min-w-0">
      {/* 4-part segmented progress meter */}
      <ProgressBar currentStep={4} />

      {/* Screen Hero Banner with Warm Scenic Layers - Honest Header based on Feasibility */}
      <div
        className={`relative overflow-hidden rounded-2xl sm:rounded-3xl border p-4 sm:p-6 transition-all ${
          isNotRecommended
            ? 'bg-gradient-to-b from-verdict-blocker-bg via-surface-peach to-surface-cream border-verdict-blocker-border'
            : isTight
            ? 'bg-gradient-to-b from-verdict-tight-bg via-surface-peach to-surface-cream border-verdict-tight-border'
            : 'bg-gradient-to-b from-surface-peach-strong/50 via-surface-peach to-surface-cream border-border'
        }`}
      >
        <ScenicBackground variant="compact" />
        <div className="relative z-10 flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold border shadow-2xs ${
                isNotRecommended
                  ? 'bg-verdict-blocker-bg text-verdict-blocker border-verdict-blocker-border'
                  : isTight
                  ? 'bg-verdict-tight-bg text-verdict-tight border-verdict-tight-border'
                  : 'bg-white text-brand-strong border-border'
              }`}
            >
              <span
                className={`h-1.5 w-1.5 rounded-full ${
                  isNotRecommended ? 'bg-verdict-blocker' : isTight ? 'bg-verdict-tight' : 'bg-brand'
                }`}
              />
              {isNotRecommended
                ? 'Schedule Alert · Return Blocker Detected'
                : isTight
                ? 'Step 4 · Trip Review · Tight Schedule'
                : 'Step 4 · Final Reality Check & RSVP'}
            </span>
            <h1 className="text-2xl sm:text-3xl font-black text-ink tracking-tight leading-snug">
              {isNotRecommended
                ? 'Schedule requires adjustments'
                : isTight
                ? 'Trip confirmed with narrow buffers'
                : 'Ready to hit the road?'}
            </h1>
            <p className="text-xs sm:text-sm text-muted max-w-xl leading-relaxed">
              {isNotRecommended
                ? 'Return blockers or timing conflicts detected. Review issues below before locking your road trip.'
                : isTight
                ? 'Review your tight return margin, transparent vehicle fleet costs, and invite your crew via WhatsApp.'
                : 'Review your return deadline margin, transparent vehicle fleet costs, and invite your crew via WhatsApp.'}
            </p>
          </div>

          <Link
            to={editUrl}
            className="inline-flex items-center min-h-[44px] min-w-[44px] -my-2 px-1 -mx-1 text-xs font-bold text-brand-strong hover:text-brand-strong-hover hover:underline transition-colors"
          >
            ← Edit Schedule
          </Link>
        </div>
      </div>

      {/* Guest Invitation Notice (if opening shared link) */}
      {isGuestView && (
        <div className="rounded-2xl border border-border bg-surface-peach p-4 text-xs leading-relaxed text-ink flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-2xs">
          <div className="flex items-start gap-2.5">
            <Car className="mt-0.5 h-5 w-5 shrink-0 text-ink" strokeWidth={1.75} aria-hidden="true" />
            <span>
              <strong>Trip Invitation from {organizerName || 'your organizer'}:</strong> Review the planned timeline below, then send your RSVP via WhatsApp.
            </span>
          </div>
          <a
            href="#guest-rsvp"
            className="rounded-xl bg-brand-strong text-white px-3.5 py-1.5 font-bold text-xs hover:bg-brand-strong-hover transition-colors whitespace-nowrap self-end sm:self-auto shadow-2xs"
          >
            Jump to RSVP ↓
          </a>
        </div>
      )}

      {/* Prominent Blocker Alert Box (if Not Recommended or violations exist) */}
      {isNotRecommended && (
        <div className="rounded-2xl border-2 border-verdict-blocker-border bg-verdict-blocker-bg p-4 sm:p-5 text-verdict-blocker space-y-3 shadow-xs">
          <div className="flex items-center gap-2">
            <TriangleAlert className="h-5 w-5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            <h2 className="text-sm sm:text-base font-extrabold text-verdict-blocker uppercase tracking-wide">
              Critical Schedule Blockers
            </h2>
          </div>
          <ul className="space-y-1.5 text-xs leading-relaxed text-verdict-blocker list-disc list-inside">
            {r.returnDeadlineMarginMinutes < 0 && (
              <li>
                <strong>Missed Return Deadline:</strong> Projected home arrival is {formatReadableDateTime(r.homeArrivalTime)}, which is <strong>{formatDuration(Math.abs(r.returnDeadlineMarginMinutes))} after your deadline</strong> ({formatReadableDateTime(activeInputs.returnDeadlineDateTime)}).
              </li>
            )}
            {blockers.map((b, i) => (
              <li key={`blocker-${i}`}>
                <strong>{b.type.replace(/_/g, ' ')}:</strong> {b.message}
              </li>
            ))}
            {warnings.map((w, i) => (
              <li key={`warn-${i}`}>
                <strong>{w.type.replace(/_/g, ' ')}:</strong> {w.message}
              </li>
            ))}
          </ul>
          <p className="text-xs leading-relaxed text-verdict-blocker pt-1 border-t border-verdict-blocker-border">
            <Lightbulb className="inline h-3.5 w-3.5 mr-1 align-[-2px] shrink-0" strokeWidth={1.75} aria-hidden="true" />Recommended action: Use <strong>← Edit Schedule</strong> above to adjust departure time, prune optional activities, or extend your return deadline.
          </p>
        </div>
      )}

      {/* Section A: Concise Destination Hero Card */}
      <div className="overflow-hidden rounded-2xl sm:rounded-3xl border border-border bg-white shadow-sm">
        {/* Destination Photo Header */}
        <div className="relative aspect-[16/9] sm:aspect-[21/9] w-full bg-slate-100 overflow-hidden">
          {heroImage && (
            <img
              src={heroImage.src}
              alt={heroImage.alt}
              loading="lazy"
              className="h-full w-full object-cover"
            />
          )}
          <div className="pointer-events-none absolute inset-0 photo-card-scrim" />
          <div className="absolute bottom-3 left-4 right-4 flex flex-wrap items-end justify-between gap-2 text-white">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-brand-strong px-2.5 py-0.5 text-xs font-bold uppercase tracking-wider backdrop-blur-xs">
                  {isGroup ? 'Group Escape' : 'Solo Road Trip'}
                </span>
                <span className="rounded-full bg-black/50 px-2.5 py-0.5 text-xs font-medium backdrop-blur-xs">
                  {formatReadableDate(activeInputs.departureDateTime)} – {formatReadableDate(activeInputs.returnDeadlineDateTime)}
                </span>
              </div>
              <h2 className="mt-1 text-2xl sm:text-3xl font-black">{dest.name}</h2>
              <p className="text-xs text-white/80">{dest.routeName}</p>
            </div>
            
            <div className="flex flex-col items-end gap-1">
              <span
                className={`rounded-xl px-3 py-1 text-xs font-extrabold uppercase tracking-wide border shadow-xs ${
                  r.rating === 'Not Recommended'
                    ? 'bg-verdict-blocker text-white border-verdict-blocker'
                    : r.rating === 'Tight'
                    ? 'bg-verdict-tight text-white border-verdict-tight'
                    : 'bg-verdict-comfortable text-white border-verdict-comfortable'
                }`}
              >
                {r.rating === 'Tight' ? 'Tight Schedule' : r.rating}
              </span>
              {heroImage && (
                <span className="text-xs text-white/70 bg-black/60 px-2 py-0.5 rounded backdrop-blur-xs">
                  Photo: {heroImage.author} · {heroImage.license}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Core Trip Parameters Bar */}
        <div className="p-4 sm:p-5 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs border-t border-border bg-surface-peach">
          <div>
            <span className="block text-muted font-medium">Organizer</span>
            <strong className="text-sm font-bold text-ink">
              {organizerName || (isGroup ? 'Trip Organizer' : 'Solo Traveler')}
            </strong>
          </div>
          <div>
            <span className="block text-muted font-medium">Party Size</span>
            <strong className="text-sm font-bold text-ink">
              {activeInputs.partySize} {activeInputs.partySize === 1 ? 'traveler' : 'travelers'}
            </strong>
          </div>
          <div>
            <span className="block text-muted font-medium">Corridor Distance</span>
            <strong className="text-sm font-bold text-ink">
              {dest.oneWayDistanceKm} km one-way
            </strong>
          </div>
          <div>
            <span className="block text-muted font-medium">Target Budget</span>
            <strong className="text-sm font-bold text-ink">
              ₹{activeInputs.perPersonBudgetINR.toLocaleString('en-IN')}/person
            </strong>
          </div>
        </div>
      </div>

      {/* Section B: Immediate 3 Primary Facts Bar */}
      <div className="rounded-2xl sm:rounded-3xl border border-border bg-white p-5 sm:p-6 shadow-sm">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 divide-y sm:divide-y-0 sm:divide-x divide-border">
          {/* Fact 1: Expected Home Arrival */}
          <div className="sm:pr-4 pt-2 sm:pt-0">
            <span className="block text-xs font-bold uppercase tracking-wider text-muted">
              Expected Home Arrival
            </span>
            <strong className="mt-1 block text-lg sm:text-xl font-black text-ink">
              {formatReadableDateTime(r.homeArrivalTime)}
            </strong>
            <span className="text-xs text-muted block mt-0.5">
              Deadline: {formatTimelineTime(activeInputs.returnDeadlineDateTime)} (IST)
            </span>
          </div>

          {/* Fact 2: Return Deadline Margin */}
          <div className="sm:px-4 pt-3 sm:pt-0">
            <span className="block text-xs font-bold uppercase tracking-wider text-muted">
              Return Deadline Margin
            </span>
            <strong
              className={`mt-1 block text-lg sm:text-xl font-black ${
                r.returnDeadlineMarginMinutes < 0 ? 'text-verdict-blocker' : 'text-verdict-comfortable'
              }`}
            >
              {formatDuration(r.returnDeadlineMarginMinutes, true)}
            </strong>
            <span className="text-xs text-muted block mt-0.5">
              {r.returnDeadlineMarginMinutes >= 0 ? 'Buffer before deadline' : 'Projected late return'}
            </span>
          </div>

          {/* Fact 3: Estimated Cost Per Traveler */}
          <div className="sm:pl-4 pt-3 sm:pt-0">
            <span className="block text-xs font-bold uppercase tracking-wider text-muted">
              Estimated Cost Per Traveler
            </span>
            <strong className="mt-1 block text-lg sm:text-xl font-black text-ink">
              ₹{r.estimatedCostPerPersonINR.toLocaleString('en-IN')}
            </strong>
            <span className="text-xs text-muted block mt-0.5">
              ₹{r.estimatedTripTotalINR.toLocaleString('en-IN')} total ({activeInputs.partySize} {activeInputs.partySize === 1 ? 'traveler' : 'travelers'})
            </span>
          </div>
        </div>
      </div>

      {/* Section C: Clear Action-Oriented Hierarchy (Save Trip, Share Trip, WhatsApp Invite) */}
      <div className="space-y-4 rounded-2xl sm:rounded-3xl border border-border bg-surface-peach/70 p-5 sm:p-6 shadow-sm">
        <div>
          <h2 className="text-base font-black text-ink">Save & Share Trip</h2>
          <p className="text-xs text-muted">
            Lock this verified itinerary locally to this device, or invite your group via WhatsApp.
          </p>
        </div>

        {/* Primary Action Buttons */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <TactileButton
            variant="primary"
            size="md"
            onClick={handleCopyTripLink}
            leftIcon={<Link2 className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />}
            className="w-full justify-center"
          >
            Share Trip (Copy Link)
          </TactileButton>

          <TactileButton
            variant="secondary"
            size="md"
            onClick={handleSaveTrip}
            leftIcon={
              savedSuccess
                ? <Check className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
                : <Bookmark className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            }
            className="w-full justify-center"
          >
            {savedSuccess ? 'Saved to My Trip!' : 'Save Trip (This Device)'}
          </TactileButton>
        </div>

        {/* Supporting Quick Options */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-1">
          <button
            type="button"
            onClick={handleShareInviteWhatsApp}
            className="flex items-center justify-center gap-2 rounded-xl bg-whatsapp px-3.5 py-2.5 text-xs font-bold text-whatsapp-ink shadow-xs hover:bg-whatsapp-hover active:scale-[0.99] transition-all cursor-pointer"
          >
            <MessageCircle className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" /> WhatsApp Invite
          </button>
          <button
            type="button"
            onClick={handleCopySummary}
            className="flex items-center justify-center gap-2 rounded-xl border border-border bg-white px-3.5 py-2.5 text-xs font-bold text-ink hover:bg-surface-peach shadow-xs active:scale-[0.99] transition-all cursor-pointer"
          >
            <ClipboardCopy className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" /> Copy Text Summary
          </button>
          <button
            type="button"
            onClick={handleShareSummaryWhatsApp}
            className="flex items-center justify-center gap-2 rounded-xl border border-border bg-white px-3.5 py-2.5 text-xs font-bold text-ink hover:bg-surface-peach shadow-xs active:scale-[0.99] transition-all cursor-pointer"
          >
            <MessageCircle className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" /> WhatsApp Summary
          </button>
        </div>

        {/* Guest RSVP Card (Active only on shared guest view) */}
        {isGuestView && (
          <div id="guest-rsvp" className="rounded-xl border border-border bg-white p-4 space-y-3 shadow-2xs mt-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-brand-strong">Trip Invitation & RSVP</span>
              <span className="text-xs text-muted">Confirm spot with {organizerName || 'organizer'}</span>
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-bold uppercase tracking-wider text-ink">
                Your Name to RSVP
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  maxLength={40}
                  placeholder="e.g. Arun or Priya"
                  value={guestName}
                  onChange={e => {
                    setGuestError('');
                    setGuestName(cleanInputDisplayName(e.target.value));
                  }}
                  className="flex-1 rounded-xl border border-border p-2.5 text-xs text-ink placeholder:text-muted focus:border-brand-strong"
                />
                <button
                  type="button"
                  onClick={handleGuestRSVP}
                  className="flex items-center justify-center gap-1.5 rounded-xl bg-whatsapp px-4 py-2.5 text-xs font-bold text-whatsapp-ink shadow-xs hover:bg-whatsapp-hover active:scale-[0.99] transition-all cursor-pointer whitespace-nowrap"
                >
                  <MessageCircle className="h-4 w-4 shrink-0" strokeWidth={1.75} aria-hidden="true" /> Join Trip & Send RSVP via WhatsApp
                </button>
              </div>
            </div>
            {guestError && <p className="text-xs font-semibold text-verdict-blocker">{guestError}</p>}
            {whatsappOpened && (
              <p className="text-xs font-semibold text-ink">
                ✓ WhatsApp opened. Send the message there to complete your RSVP.
              </p>
            )}
            <p className="text-xs leading-relaxed text-muted pt-1 border-t border-border">
              <Info className="inline h-3.5 w-3.5 mr-1 align-[-2px] shrink-0 text-brand-strong" strokeWidth={1.75} aria-hidden="true" />WhatsApp opens with a prefilled RSVP message. Choose the appropriate recipient and tap Send to complete your response. Guest actions on this link never modify the organizer's original trip schedule.
            </p>
          </div>
        )}

        {/* Toast confirmation feedback */}
        {toastMessage && (
          <p
            role="status"
            className="text-center text-sm font-semibold text-brand-strong animate-fade-in py-1"
          >
            ✓ {toastMessage}
          </p>
        )}
      </div>

      {/* Section D: Progressive Disclosure Accordion 1 - Vehicle Fleet & Cost Sharing */}
      <details className="group rounded-2xl sm:rounded-3xl border border-border bg-white p-5 sm:p-6 shadow-sm">
        <summary className="flex items-center justify-between cursor-pointer select-none">
          <div className="flex items-start gap-2">
            <Car className="mt-0.5 h-5 w-5 shrink-0 text-ink" strokeWidth={1.75} aria-hidden="true" />
            <div>
              <h2 className="text-base font-black text-ink">Vehicle Fleet & Cost Sharing</h2>
              <p className="text-xs text-muted">
                Transparent cost model for {activeInputs.partySize} {activeInputs.partySize === 1 ? 'traveler' : 'travelers'} ({fleet.badge})
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-surface-peach border border-border px-3 py-1 text-xs font-bold text-brand-strong">
              ₹{r.estimatedCostPerPersonINR.toLocaleString('en-IN')}/person
            </span>
            <ChevronDown className="h-4 w-4 shrink-0 text-muted group-open:rotate-180 transition-transform duration-200 motion-reduce:transition-none" strokeWidth={2} aria-hidden="true" />
          </div>
        </summary>
        <div className="mt-4 space-y-3 pt-3 border-t border-border">
          <div className="rounded-xl border border-border bg-surface-peach p-4 text-xs space-y-2">
            <strong className="block text-sm text-ink">{fleet.label}</strong>
            <p className="text-muted leading-relaxed">{fleet.note}</p>
            <div className="pt-2 border-t border-border grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
              <div>
                <span className="text-muted block">Round-Trip Fuel:</span>
                <strong className="text-ink">₹{(dest.approximateRoundTripFuelINR * fleet.vehicles).toLocaleString('en-IN')}</strong>
              </div>
              <div>
                <span className="text-muted block">Highway Tolls:</span>
                <strong className="text-ink">₹{(dest.approximateRoundTripTollsINR * fleet.vehicles).toLocaleString('en-IN')}</strong>
              </div>
              <div>
                <span className="text-muted block">Stays ({Math.ceil(activeInputs.partySize / 2)} rooms):</span>
                <strong className="text-ink">₹{(dest.approximateOneNightStayINR * Math.ceil(activeInputs.partySize / 2)).toLocaleString('en-IN')}</strong>
              </div>
              <div>
                <span className="text-muted block">Cost Per Traveler:</span>
                <strong className="text-ink font-black">₹{r.estimatedCostPerPersonINR.toLocaleString('en-IN')}</strong>
              </div>
            </div>
          </div>
          <p className="text-xs text-muted leading-relaxed">
            <Lightbulb className="inline h-3.5 w-3.5 mr-1 align-[-2px] shrink-0 text-brand-strong" strokeWidth={1.75} aria-hidden="true" />Fuel and toll expenses are divided equally among all {activeInputs.partySize} travelers. Accommodation assumes twin sharing rooms. Personal dining and souvenir purchases are excluded.
          </p>
        </div>
      </details>

      {/* Section E: Progressive Disclosure Accordion 2 - Day-by-Day Itinerary Review */}
      <details className="group rounded-2xl sm:rounded-3xl border border-border bg-white p-5 sm:p-6 shadow-sm">
        <summary className="flex items-center justify-between cursor-pointer select-none">
          <div className="flex items-start gap-2">
            <Calendar className="mt-0.5 h-5 w-5 shrink-0 text-ink" strokeWidth={1.75} aria-hidden="true" />
            <div>
              <h2 className="text-base font-black text-ink">Day-by-Day Itinerary Review</h2>
              <p className="text-xs text-muted">
                Hour-by-hour breakdown across {availableDays.length} {availableDays.length === 1 ? 'day' : 'days'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-surface-peach border border-border px-3 py-1 text-xs font-bold text-ink">
              Verified Schedule
            </span>
            <ChevronDown className="h-4 w-4 shrink-0 text-muted group-open:rotate-180 transition-transform duration-200 motion-reduce:transition-none" strokeWidth={2} aria-hidden="true" />
          </div>
        </summary>
        <div className="mt-4 space-y-4 pt-3 border-t border-border">
          {availableDays.map(day => {
            const items = r.timeline.filter(t => t.day === day && t.category !== 'REST');
            const dayDate = r.timeline.find(t => t.day === day)?.startTime;
            return (
              <div key={day} className="rounded-xl border border-border bg-surface-peach p-4 space-y-3">
                <div className="flex items-center justify-between border-b border-border pb-2">
                  <h3 className="text-sm font-extrabold text-ink uppercase tracking-wide">
                    Day {day} {dayDate && <span className="text-xs font-normal text-muted lowercase">· {formatReadableDate(dayDate)}</span>}
                  </h3>
                  <span className="text-xs font-semibold text-muted">
                    {items.length} segments
                  </span>
                </div>

                <div className="space-y-2">
                  {items.map(item => {
                    const duration = Math.round((parseIST(item.endTime) - parseIST(item.startTime)) / 60_000);

                    return (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-3 rounded-lg border border-border bg-white p-2.5 text-xs"
                      >
                        <div className="min-w-0 flex-1">
                          <span className="font-semibold text-ink">{item.label}</span>
                        </div>
                        <div className="flex items-center gap-2 flex-shrink-0 text-muted">
                          <span>
                            {formatTimelineTime(item.startTime)} - {formatTimelineTime(item.endTime)}
                          </span>
                          <span className="font-bold text-ink">({formatDuration(duration)})</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </details>

      {/* Section F: Progressive Disclosure Accordion 3 - Route & Planned Places */}
      <details className="group rounded-2xl sm:rounded-3xl border border-border bg-white p-5 sm:p-6 shadow-sm">
        <summary className="flex items-center justify-between cursor-pointer select-none">
          <div className="flex items-start gap-2">
            <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-ink" strokeWidth={1.75} aria-hidden="true" />
            <div>
              <h2 className="text-base font-black text-ink">Route & Planned Places</h2>
              <p className="text-xs text-muted">
                {dest.activities.length} attractions, {selectedStops.length} highway pitstops, and custom stops
              </p>
            </div>
          </div>
          <ChevronDown className="h-4 w-4 shrink-0 text-muted group-open:rotate-180 transition-transform duration-200 motion-reduce:transition-none" strokeWidth={2} aria-hidden="true" />
        </summary>
        <div className="mt-4 space-y-4 pt-3 border-t border-border">
          <div className="flex justify-end">
            <a
              href={googleMapsDirectionsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center min-h-[44px] min-w-[44px] -my-2 px-1 -mx-1 text-xs font-bold text-brand-strong hover:underline"
            >
              Open in Google Maps ↗
            </a>
          </div>
          {/* Selected Pitstop Highlight */}
          {selectedStops.length > 0 && (
            <div className="rounded-xl border border-border bg-surface-peach p-4 space-y-2 text-xs">
              <span className="flex items-start gap-1.5 font-bold text-ink uppercase tracking-wider text-xs">
                <Coffee className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" /> Selected Highway Pitstops ({selectedStops.length})
              </span>
              {selectedStops.map(stop => (
                <div key={stop.id} className="flex gap-3 items-center pt-1 border-t border-border first:border-t-0">
                  <div className="text-xs text-muted flex-1">
                    <strong className="block text-sm text-ink">{stop.name}</strong>
                    <p className="mt-0.5">
                      Est. Dwell: {stop.dwellMinutes}m · Detour: {stop.detourMinutes}m (+{stop.dwellMinutes + stop.detourMinutes}m total)
                    </p>
                  </div>
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(stop.name)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-lg bg-white border border-border px-3 py-1.5 text-xs font-bold text-brand-strong hover:bg-surface-peach transition-colors"
                  >
                    Directions ↗
                  </a>
                </div>
              ))}
            </div>
          )}

          {/* Planned Attractions & Custom Activities */}
          <div className="space-y-2 text-xs">
            <span className="block font-bold text-muted uppercase tracking-wider text-xs">
              Planned Attractions & Activities
            </span>
            <div className="grid gap-2 sm:grid-cols-2">
              {dest.activities.map(a => {
                const isSkipped = activeInputs.disabledActivityIds.includes(a.id);
                const aImg = getPlaceImage(a.id);
                return (
                  <div
                    key={a.id}
                    className={`flex items-center gap-3 rounded-xl border p-2.5 ${
                      isSkipped ? 'border-border bg-surface-peach opacity-60' : 'border-border bg-white'
                    }`}
                  >
                    {aImg && (
                      <img
                        src={aImg.src}
                        alt={aImg.alt}
                        className="h-10 w-10 rounded-lg object-cover flex-shrink-0"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <strong className="block text-ink">{a.name}</strong>
                      <span className="text-muted">
                        {isSkipped ? 'Skipped' : `${formatDuration(a.durationMinutes)} planned visit`}
                      </span>
                    </div>
                  </div>
                );
              })}

              {(activeInputs.customActivities ?? []).map(ca => (
                <div
                  key={ca.id}
                  className="flex items-center gap-3 rounded-xl border border-border bg-surface-peach p-2.5"
                >
                  <div className="h-10 w-10 rounded-lg bg-brand-strong text-white flex items-center justify-center flex-shrink-0">
                    <Sparkles className="h-5 w-5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <strong className="block text-ink">{ca.name}</strong>
                    <span className="text-muted">
                      Day {ca.day} · {ca.durationMinutes}m · {ca.costPerPersonINR ? `₹${ca.costPerPersonINR}` : 'Free'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </details>

      {/* Section G: Progressive Disclosure Accordion 4 - Plain-Text Messaging Summary */}
      <details className="group rounded-2xl sm:rounded-3xl border border-border bg-white p-5 sm:p-6 shadow-sm">
        <summary className="flex items-center justify-between cursor-pointer select-none">
          <div className="flex items-start gap-2">
            <ClipboardCopy className="mt-0.5 h-5 w-5 shrink-0 text-ink" strokeWidth={1.75} aria-hidden="true" />
            <div>
              <h2 className="text-base font-black text-ink">Plain-Text Messaging Summary</h2>
              <p className="text-xs text-muted">
                Clean unformatted text formatted for messaging apps, notes, or team chats
              </p>
            </div>
          </div>
          <ChevronDown className="h-4 w-4 shrink-0 text-muted group-open:rotate-180 transition-transform duration-200 motion-reduce:transition-none" strokeWidth={2} aria-hidden="true" />
        </summary>
        <div className="mt-4 space-y-3 pt-3 border-t border-border">
          <div className="flex justify-end">
            <button
              type="button"
              onClick={handleCopySummary}
              className="inline-flex items-center gap-1.5 min-h-[44px] min-w-[44px] -my-2 px-2 -mx-2 text-xs font-bold text-brand-strong hover:underline cursor-pointer"
            >
              <span>Copy Full Text</span>
              <ClipboardCopy className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>
          <pre className="max-h-60 overflow-y-auto whitespace-pre-wrap rounded-xl border border-border bg-surface-peach p-4 text-xs text-ink font-mono leading-relaxed">
            {summaryText}
          </pre>
        </div>
      </details>

      {/* Section H: Honest Planning Assumptions & Disclosures */}
      <div className="rounded-2xl sm:rounded-3xl border border-border bg-surface-peach/70 p-5 sm:p-6 space-y-3 text-xs text-muted leading-relaxed">
        <h3 className="text-xs font-bold uppercase tracking-wider text-ink">
          Planning Assumptions & Disclosures
        </h3>
        <ul className="space-y-2 list-none">
          <li className="flex items-start gap-2">
            <Car className="mt-0.5 h-4 w-4 shrink-0 text-ink" strokeWidth={1.75} aria-hidden="true" />
            <span>
              <strong>20% Driving Contingency:</strong> Highway travel times include a mandatory 20% traffic buffer above Google Maps / OSM baseline times. This is a deterministic planning assumption, not live GPS traffic.
            </span>
          </li>
          <li className="flex items-start gap-2">
            <IndianRupee className="mt-0.5 h-4 w-4 shrink-0 text-ink" strokeWidth={1.75} aria-hidden="true" />
            <span>
              <strong>Transparent Estimated Costs:</strong> Cost per person assumes {activeInputs.partySize} {activeInputs.partySize === 1 ? 'traveler' : 'travelers'} sharing {fleet.vehicles} vehicle{fleet.vehicles > 1 ? 's' : ''} and {Math.ceil(activeInputs.partySize / 2)} twin-sharing hotel room{Math.ceil(activeInputs.partySize / 2) > 1 ? 's' : ''}. Personal meals, activities, and discretionary shopping are excluded.
            </span>
          </li>
          <li className="flex items-start gap-2">
            <Lock className="mt-0.5 h-4 w-4 shrink-0 text-ink" strokeWidth={1.75} aria-hidden="true" />
            <span>
              <strong>Account-Free Device Storage:</strong> "Save Trip" saves your itinerary locally to this browser's <code>localStorage</code>. No account creation or cloud sync is involved. Clearing your browser data will delete it. To share across devices or with your crew, use the share link or WhatsApp invite.
            </span>
          </li>
          <li className="flex items-start gap-2">
            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-ink" strokeWidth={1.75} aria-hidden="true" />
            <span>
              <strong>Reference Corridor:</strong> Calculations use MG Road, Bengaluru as the common origin and final arrival point. Actual travel time within Bengaluru city limits before hitting the highway corridor may vary.
            </span>
          </li>
          <li className="flex items-start gap-2">
            <Link2 className="mt-0.5 h-4 w-4 shrink-0 text-ink" strokeWidth={1.75} aria-hidden="true" />
            <span>
              <strong>Shareable Link Fidelity:</strong> Shared trip links serialize your complete customized itinerary: departure/return dates, party size, budget, vehicle fleet, selected highway stops, reordered activities, moved days, custom visit times, and transfer allowances. Guests opening the link enter in read-only preview mode and can RSVP via WhatsApp without altering your saved itinerary.
            </span>
          </li>
        </ul>
      </div>
    </section>
  );
}
