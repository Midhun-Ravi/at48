import { useState, useMemo, type Dispatch, type SetStateAction } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { BookOpen, Camera, ChevronDown, CircleCheck, CircleX, Info, MapPin, TriangleAlert, X } from 'lucide-react';
import type { UserConstraints, PacePreference } from '../types';
import { formatDuration, formatReadableDateTime } from '../utils/formatters';
import { getDestinationImage } from '../data/images';
import ProgressBar from '../components/ProgressBar';
import DestinationGuideModal from '../components/DestinationGuideModal';
import { getDestinationGuide } from '../data/destinationGuides';
import { getCalendarDaysCount, parseIST, evaluateFeasibility } from '../engine/scheduler';
import { getDestinationRecommendations } from '../engine/recommendations';
import { buildShareableParams } from '../utils/tripShare';
import TactileButton from '../components/ui/TactileButton';
import ScenicBackground from '../components/scenic/ScenicBackground';

type Props = { inputs: UserConstraints; setInputs: Dispatch<SetStateAction<UserConstraints>> };

interface WhyModalData {
  dest: any;
  feasibility: any;
  baseFeasibility: any;
  adj: number;
}

export default function CompareScreen({ inputs, setInputs }: Props) {
  const [searchParams] = useSearchParams();
  const [activeGuideId, setActiveGuideId] = useState<string | null>(null);
  const [whyModalData, setWhyModalData] = useState<WhyModalData | null>(null);
  const [expandedCardId, setExpandedCardId] = useState<string | null>(() => searchParams.get('expand') || null);
  const navigate = useNavigate();
  const adjustments = inputs.destinationAdjustments ?? {};
  const getAdj = (destId: string) => adjustments[destId] ?? 0;

  const setExactAdj = (destId: string, value: number) => {
    const next = Math.max(-60, Math.min(120, value));
    setInputs(prev => ({
      ...prev,
      destinationAdjustments: {
        ...(prev.destinationAdjustments ?? {}),
        [destId]: next,
      },
    }));
  };

  const updateAdj = (destId: string, delta: number) => {
    const current = getAdj(destId);
    setExactAdj(destId, current + delta);
  };

  // If query params are present, defensively merge into activeInputs
  const activeInputs = useMemo<UserConstraints>(() => {
    const dep = searchParams.get('dep');
    const ret = searchParams.get('ret');
    if (!dep || !ret) {
      return {
        ...inputs,
        pace: inputs.pace || 'balanced',
      };
    }

    const party = parseInt(searchParams.get('party') || '', 10);
    const budget = parseInt(searchParams.get('budget') || '', 10);
    const rawPace = searchParams.get('pace');
    const pace = rawPace === 'relaxed' || rawPace === 'packed' || rawPace === 'balanced' ? rawPace : (inputs.pace || 'balanced');

    return {
      ...inputs,
      departureDateTime: dep,
      returnDeadlineDateTime: ret,
      partySize: !isNaN(party) && party >= 1 ? party : inputs.partySize,
      perPersonBudgetINR: !isNaN(budget) && budget >= 0 ? budget : inputs.perPersonBudgetINR,
      pace: pace as PacePreference,
    };
  }, [searchParams, inputs]);

  const numDays = getCalendarDaysCount(activeInputs.departureDateTime, activeInputs.returnDeadlineDateTime);
  const durationHours = Math.round(
    (parseIST(activeInputs.returnDeadlineDateTime) - parseIST(activeInputs.departureDateTime)) / 3600_000
  );

  const allRecommendations = getDestinationRecommendations(activeInputs);
  // GATE 2: Show only the 4 destinations that support complete feasibility calculations
  const verifiedRecs = allRecommendations.filter(r => r.isVerified && r.destination && r.feasibility);

  return (
    <section className="relative space-y-6 w-full min-w-0">
      {/* 4-part segmented progress meter */}
      <ProgressBar currentStep={2} />

      {/* Screen Hero Banner with Warm Scenic Layers */}
      <div className="relative overflow-hidden rounded-2xl sm:rounded-3xl bg-gradient-to-b from-surface-peach-strong/50 via-surface-peach to-surface-cream p-4 sm:p-6 border border-border">
        <ScenicBackground variant="compact" />
        <div className="relative z-10 flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-bold text-brand-strong border border-border shadow-2xs">
              <span className="h-1.5 w-1.5 rounded-full bg-brand" />
              Step 2 · Destination Chooser
            </span>
            <h1 className="text-2xl sm:text-3xl font-black text-ink tracking-tight leading-snug">
              Compare weekend escapes before you commit
            </h1>
            <p className="text-xs sm:text-sm text-muted max-w-2xl leading-relaxed">
              Deterministic feasibility calculations for your <strong className="text-ink">{numDays} calendar date(s)</strong> ({durationHours} hours).
              We calculate return buffers, daylight leisure, and toll traffic for Bengaluru weekend corridors.
            </p>
          </div>
          <Link
            to="/plan"
            className="inline-flex items-center gap-1 min-h-[44px] min-w-[44px] -my-2 px-1 -mx-1 text-xs font-bold text-brand-strong hover:text-brand-strong-hover hover:underline transition-colors"
          >
            ← Edit dates & limits
          </Link>
        </div>
      </div>

      {/* Comparison Grid Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2.5">
        <div>
          <h2 className="text-base sm:text-lg font-black text-ink">
            Weekend Escapes ({verifiedRecs.length} Corridors Evaluated)
          </h2>
          <p className="text-xs text-muted leading-relaxed">
            Ranked by return deadline safety margin, usable daylight leisure, and route curfews.
          </p>
        </div>
        <span className="rounded-full bg-surface-peach border border-border px-3 py-1 text-xs font-bold text-ink">
          ✓ Deterministic Reality Check
        </span>
      </div>

      {/* 2-Column Desktop / 1-Column Mobile Calm Comparison Grid */}
      <div className="grid gap-6 md:grid-cols-2">
        {verifiedRecs.map(rec => {
          const d = rec.destination!;
          const r = rec.feasibility!;
          const img = getDestinationImage(d.id);
          const adj = getAdj(d.id);

          // Calculate baseline feasibility (0 driving adjustment) to show clear before/after trade-offs
          const baseFeasibility = adj !== 0
            ? evaluateFeasibility(d, { ...activeInputs, drivingAdjustmentMinutes: 0 })
            : r;

          const baseDriveMinutes = d.baselineOneWayDriveMinutes;
          const trafficBufferMinutes = Math.round(baseDriveMinutes * 0.20);
          const totalOneWayMinutes = r.outboundDriveMinutes;

          // Distinguish daylight sightseeing from evening leisure
          const totalSlack = r.destinationSlackMinutes;
          const daylightMins = Math.min(totalSlack, Math.round(totalSlack * 0.72));
          const eveningMins = Math.max(0, totalSlack - daylightMins);

          const isComfortable = r.rating === 'Comfortable';
          const isTight = r.rating === 'Tight';
          const isExpanded = expandedCardId === d.id;

          return (
            <article
              key={d.id}
              className="group flex flex-col justify-between rounded-2xl sm:rounded-3xl border border-border bg-white overflow-hidden shadow-xs hover:shadow-md hover:border-brand/40 transition-all duration-300"
            >
              <div>
                {/* 1. Large Real Destination Photo Header with Subtle Bottom Gradient */}
                <div className="relative h-52 sm:h-60 w-full overflow-hidden bg-slate-100">
                  {img && (
                    <img
                      src={img.src}
                      alt={img.alt}
                      loading="lazy"
                      className="h-full w-full object-cover group-hover:scale-102 transition-transform duration-500 ease-out"
                    />
                  )}
                  <div className="pointer-events-none absolute inset-0 photo-card-scrim" />

                  {/* Grounded Feasibility Verdict Pill */}
                  <div className="absolute top-3 left-3">
                    <span
                      className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wider shadow-sm backdrop-blur-md ${
                        isComfortable
                          ? 'bg-verdict-comfortable text-white'
                          : isTight
                          ? 'bg-verdict-tight text-white'
                          : 'bg-verdict-blocker text-white'
                      }`}
                    >
                      <span
                        className={`h-2 w-2 rounded-full ${
                          isComfortable ? 'bg-sage' : isTight ? 'bg-verdict-tight-border' : 'bg-verdict-blocker-border'
                        }`}
                      />
                      <span>{isComfortable ? 'Comfortable' : isTight ? 'Tight Schedule' : 'Not Recommended'}</span>
                    </span>
                  </div>

                  {/* Verified Photo Attribution */}
                  {img && (
                    <div className="absolute top-3 right-3">
                      <span className="inline-flex items-center gap-1 rounded-full bg-black/50 backdrop-blur-md px-2.5 py-0.5 text-xs font-medium text-white/90">
                        <Camera className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                        <span>{img.author}</span>
                      </span>
                    </div>
                  )}

                  {/* 2. Destination Name, Short Subtitle & Distance */}
                  <div className="absolute bottom-3.5 left-4 right-4 text-white">
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="text-xl sm:text-2xl font-black tracking-tight drop-shadow-xs">{d.name}</h3>
                      {rec.tierLabel && (
                        <span className="text-xs font-bold text-white uppercase tracking-wider bg-black/55 px-2.5 py-0.5 rounded-full backdrop-blur-xs">
                          {rec.tierLabel}
                        </span>
                      )}
                    </div>
                    <p className="flex items-center gap-1 text-xs text-white/90 mt-0.5">
                      <MapPin className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                      <span className="truncate">{d.oneWayDistanceKm} km via {d.routeName}</span>
                    </p>
                  </div>
                </div>

                {/* Card Body — Calm Default View */}
                <div className="p-4 sm:p-5 space-y-4">
                  {/* Short Subtitle / Editorial Highlight */}
                  {rec.whyRecommended && (
                    <p className="text-xs sm:text-sm font-medium text-ink-soft leading-relaxed line-clamp-2">
                      {rec.whyRecommended}
                    </p>
                  )}

                  {/* 3. Three Prominent Metrics Bar */}
                  <div className="grid grid-cols-3 gap-2 bg-surface-peach p-3 sm:p-3.5 rounded-2xl border border-border text-center">
                    {/* Metric 1: One-Way Drive Time (including buffer) */}
                    <div className="space-y-0.5">
                      <span className="text-xs font-bold uppercase tracking-wider text-muted block">
                        One-Way Drive
                      </span>
                      <div className="text-base sm:text-lg font-black text-ink">
                        {formatDuration(totalOneWayMinutes)}
                      </div>
                      <span className="text-xs text-muted block">
                        incl. +20% traffic
                      </span>
                    </div>

                    {/* Metric 2: Usable Sightseeing Time */}
                    <div className="space-y-0.5 border-x border-border px-1">
                      <span className="text-xs font-bold uppercase tracking-wider text-muted block">
                        Sightseeing
                      </span>
                      <div className="text-base sm:text-lg font-black text-ink">
                        {formatDuration(totalSlack)}
                      </div>
                      <span className="text-xs text-muted block">
                        usable leisure
                      </span>
                    </div>

                    {/* Metric 3: Return-Deadline Margin */}
                    <div className="space-y-0.5">
                      <span className="text-xs font-bold uppercase tracking-wider text-muted block">
                        Return Margin
                      </span>
                      <div
                        className={`text-base sm:text-lg font-black ${
                          r.returnDeadlineMarginMinutes >= 60
                            ? 'text-verdict-comfortable'
                            : r.returnDeadlineMarginMinutes >= 0
                            ? 'text-verdict-tight'
                            : 'text-verdict-blocker'
                        }`}
                      >
                        {r.returnDeadlineMarginMinutes >= 0
                          ? `+${formatDuration(r.returnDeadlineMarginMinutes)}`
                          : `−${formatDuration(Math.abs(r.returnDeadlineMarginMinutes))}`}
                      </div>
                      <span className="text-xs text-muted block">
                        {r.returnDeadlineMarginMinutes >= 60
                          ? 'safe return buffer'
                          : r.returnDeadlineMarginMinutes >= 0
                          ? 'narrow margin'
                          : 'projected late'}
                      </span>
                    </div>
                  </div>

                  {/* 4. One Concise, Plain-Language Feasibility Explanation */}
                  <div className="rounded-xl bg-surface-peach/70 border border-border p-3 text-xs leading-relaxed text-ink">
                    {r.returnDeadlineMarginMinutes >= 60 ? (
                      <p>
                        <strong className="text-verdict-comfortable">
                          <CircleCheck className="inline h-3.5 w-3.5 mr-1 align-[-2px] shrink-0" strokeWidth={2} aria-hidden="true" />On schedule:
                        </strong> You arrive back in Bengaluru around{' '}
                        <strong>{formatReadableDateTime(r.homeArrivalTime)}</strong>, comfortably ahead of your{' '}
                        <strong>{formatReadableDateTime(activeInputs.returnDeadlineDateTime)}</strong> return deadline with traffic contingency included.
                      </p>
                    ) : r.returnDeadlineMarginMinutes >= 0 ? (
                      <p>
                        <strong className="text-verdict-tight">
                          <TriangleAlert className="inline h-3.5 w-3.5 mr-1 align-[-2px] shrink-0" strokeWidth={2} aria-hidden="true" />Narrow buffer:
                        </strong> You arrive back around{' '}
                        <strong>{formatReadableDateTime(r.homeArrivalTime)}</strong>, leaving only{' '}
                        <strong>{formatDuration(r.returnDeadlineMarginMinutes)}</strong> before your deadline. Highway slowdowns risk cutting into return buffer.
                      </p>
                    ) : (
                      <p>
                        <strong className="text-verdict-blocker">
                          <CircleX className="inline h-3.5 w-3.5 mr-1 align-[-2px] shrink-0" strokeWidth={2} aria-hidden="true" />Projected late:
                        </strong> Expected return arrival is{' '}
                        <strong>{formatReadableDateTime(r.homeArrivalTime)}</strong>, which exceeds your{' '}
                        <strong>{formatReadableDateTime(activeInputs.returnDeadlineDateTime)}</strong> deadline by{' '}
                        <strong>{formatDuration(Math.abs(r.returnDeadlineMarginMinutes))}</strong>.
                      </p>
                    )}
                  </div>

                  {/* EXPANDABLE DETAILS PANEL (Moved out of default view, fully accessible) */}
                  {isExpanded && (
                    <div className="rounded-2xl border border-border bg-surface-peach/40 p-4 space-y-4 text-xs animate-in fade-in duration-200">
                      {/* Checkpoint Timeline & Will I Return Box */}
                      <div className="rounded-xl border border-border bg-white p-3 space-y-2">
                        <div className="flex items-center justify-between font-bold text-ink">
                          <span>Will I return before my deadline?</span>
                          <span
                            className={`font-black ${
                              r.returnDeadlineMarginMinutes >= 60
                                ? 'text-verdict-comfortable'
                                : r.returnDeadlineMarginMinutes >= 0
                                ? 'text-verdict-tight'
                                : 'text-verdict-blocker'
                            }`}
                          >
                            {r.returnDeadlineMarginMinutes >= 0
                              ? `+${formatDuration(r.returnDeadlineMarginMinutes)} margin`
                              : `−${formatDuration(Math.abs(r.returnDeadlineMarginMinutes))} projected late`}
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-2 text-xs text-muted pt-1 border-t border-border">
                          <div>
                            <span className="block font-medium">Depart Bangalore:</span>
                            <strong className="text-ink">{formatReadableDateTime(activeInputs.departureDateTime)}</strong>
                          </div>
                          <div>
                            <span className="block font-medium">Return Arrival:</span>
                            <strong className="text-ink">{formatReadableDateTime(r.homeArrivalTime)}</strong>
                          </div>
                        </div>
                      </div>

                      {/* Usable Destination Leisure Time Breakdown */}
                      <div className="rounded-xl border border-border bg-white p-3 space-y-1.5">
                        <div className="flex items-center justify-between text-xs font-bold text-ink">
                          <span>Usable Destination Leisure Time</span>
                          <span className="text-ink font-black">{formatDuration(totalSlack)}</span>
                        </div>
                        <div className="flex items-center justify-between text-xs text-muted">
                          <span>Usable Daylight: <strong className="text-ink">{formatDuration(daylightMins)}</strong></span>
                          <span>Evening Leisure: <strong className="text-ink">+{formatDuration(eveningMins)} evening</strong></span>
                        </div>
                      </div>

                      {/* 20% Highway Traffic Buffer Breakdown */}
                      <div className="rounded-xl border border-border bg-white p-3 space-y-1">
                        <div className="flex items-center justify-between text-xs font-bold text-ink">
                          <span>Drive Breakdown (One Way):</span>
                          <span className="text-brand-strong">
                            {formatDuration(baseDriveMinutes)} base + {formatDuration(trafficBufferMinutes)} traffic buffer
                          </span>
                        </div>
                        <p className="text-xs text-muted leading-relaxed">
                          Includes 20% traffic contingency buffer to account for NICE Road toll plaza queues, highway construction, and weekend outbound congestion.
                        </p>
                      </div>

                      {/* Delay Scenarios: What if the drive takes longer? */}
                      <div className="rounded-xl border border-border bg-white p-3.5 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-1">
                          <div>
                            <h4 className="font-bold text-ink text-xs">
                              What if the drive takes longer?
                            </h4>
                            <p className="text-xs text-muted leading-relaxed mt-0.5">
                              Add extra travel time to see how it affects your itinerary and return deadline.
                            </p>
                          </div>
                          <span className="rounded-full bg-surface-peach border border-border px-2 py-0.5 text-xs font-semibold text-ink">
                            Planning scenario · Not live GPS
                          </span>
                        </div>

                        {/* Allowance Adjustment Controls & Presets */}
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <span className="text-xs font-bold text-ink">Extra travel allowance:</span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => updateAdj(d.id, -15)}
                              disabled={adj <= -60}
                              className="h-7 w-7 rounded-lg bg-surface-peach border border-border text-xs font-bold text-ink hover:bg-surface-peach-strong disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
                              title="Reduce allowance by 15m"
                            >
                              −15
                            </button>
                            <span className="min-w-12 text-center text-xs font-extrabold text-ink">
                              {adj > 0 ? `+${adj}m` : adj < 0 ? `${adj}m` : '0m'}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateAdj(d.id, 15)}
                              disabled={adj >= 120}
                              className="h-7 w-7 rounded-lg bg-surface-peach border border-border text-xs font-bold text-ink hover:bg-surface-peach-strong disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
                              title="Add 15m delay allowance"
                            >
                              +15
                            </button>
                          </div>

                          {/* Quick Presets */}
                          <div className="flex items-center gap-1.5 ml-auto">
                            {([0, 30, 45, 60] as const).map(preset => (
                              <button
                                key={preset}
                                type="button"
                                onClick={() => setExactAdj(d.id, preset)}
                                className={`rounded-lg px-2.5 py-1 text-xs font-bold cursor-pointer transition-colors ${
                                  adj === preset
                                    ? 'bg-brand-strong text-white shadow-xs'
                                    : 'bg-surface-peach border border-border text-ink hover:bg-white'
                                }`}
                              >
                                {preset === 0 ? 'Baseline' : `+${preset}m`}
                              </button>
                            ))}
                          </div>
                        </div>

                        {/* Trade-Off Impact */}
                        {adj !== 0 ? (
                          <div className="rounded-lg bg-surface-peach border border-border p-2.5 space-y-1.5 text-xs">
                            <div className="flex items-center justify-between font-bold text-brand-strong">
                              <span>Trade-Off Impact of {adj > 0 ? `+${adj}m delay scenario` : `${adj}m shorter drive`}:</span>
                              {baseFeasibility.rating !== r.rating && (
                                <span className="inline-flex items-center gap-1 text-verdict-blocker font-extrabold">
                                  <TriangleAlert className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                                  <span>Verdict shifts: {baseFeasibility.rating} → {r.rating}</span>
                                </span>
                              )}
                            </div>

                            <div className="grid grid-cols-3 gap-2 text-center">
                              <div className="bg-white p-2 rounded-lg border border-border">
                                <span className="block text-muted text-xs">One-Way Drive</span>
                                <span className="font-extrabold text-ink">
                                  {formatDuration(baseFeasibility.outboundDriveMinutes)} → {formatDuration(r.outboundDriveMinutes)}
                                </span>
                              </div>
                              <div className="bg-white p-2 rounded-lg border border-border">
                                <span className="block text-muted text-xs">Leisure Time</span>
                                <span className="font-extrabold text-ink">
                                  {formatDuration(baseFeasibility.destinationSlackMinutes)} → {formatDuration(r.destinationSlackMinutes)}
                                </span>
                              </div>
                              <div className="bg-white p-2 rounded-lg border border-border">
                                <span className="block text-muted text-xs">Return Margin</span>
                                <span
                                  className={`font-extrabold ${
                                    r.returnDeadlineMarginMinutes >= 60
                                      ? 'text-verdict-comfortable'
                                      : r.returnDeadlineMarginMinutes >= 0
                                      ? 'text-verdict-tight'
                                      : 'text-verdict-blocker'
                                  }`}
                                >
                                  {formatDuration(baseFeasibility.returnDeadlineMarginMinutes, true)} → {formatDuration(r.returnDeadlineMarginMinutes, true)}
                                </span>
                              </div>
                            </div>
                          </div>
                        ) : (
                          <p className="text-xs text-muted leading-relaxed">
                            Currently showing baseline calculation with standard 20% highway traffic buffer included. Select +30m or +45m above to test how highway delays impact your return deadline.
                          </p>
                        )}
                      </div>

                      {/* Curfew Warning (if present) */}
                      {d.routeRestriction && (
                        <div className="rounded-xl border border-verdict-tight-border bg-verdict-tight-bg p-2.5 text-xs text-verdict-tight leading-relaxed">
                          <TriangleAlert className="inline h-3.5 w-3.5 mr-1 align-[-2px] shrink-0" strokeWidth={1.75} aria-hidden="true" />
                          <strong>Night Curfew:</strong> {d.routeRestriction.name} ({d.routeRestriction.startTime}–{d.routeRestriction.endTime} closure). Transit through reserve must clear before 21:00.
                        </div>
                      )}

                      {/* Secondary Actions inside Expanded Drawer */}
                      <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-border">
                        <button
                          type="button"
                          onClick={() => setWhyModalData({ dest: d, feasibility: r, baseFeasibility, adj })}
                          className="inline-flex items-center gap-1.5 text-xs font-bold text-muted hover:text-brand-strong py-2 px-3 rounded-xl border border-border bg-white hover:bg-surface-peach transition-colors"
                        >
                          <span>Detailed Mathematical Breakdown</span>
                          <Info className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                        </button>

                        <button
                          type="button"
                          onClick={() => setActiveGuideId(d.id)}
                          className="inline-flex items-center gap-1.5 text-xs font-bold text-ink hover:text-brand-strong py-2 px-3 rounded-xl border border-border bg-white hover:bg-surface-peach transition-colors"
                        >
                          <span>Explore Guide</span>
                          <BookOpen className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                        </button>

                        <TactileButton
                          variant="secondary"
                          size="sm"
                          to={`/schedule/${d.id}?${buildShareableParams(d.id, activeInputs).toString()}`}
                          className="ml-auto text-xs"
                        >
                          Select & Build Itinerary →
                        </TactileButton>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* 5. Primary CTA and 6. Secondary Expandable Action Footer */}
              <div className="p-4 sm:p-5 pt-0 mt-1 border-t border-border flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-3.5">
                {/* Secondary Action: Why this result? / Trip details */}
                <button
                  type="button"
                  onClick={() => setExpandedCardId(isExpanded ? null : d.id)}
                  className="order-2 sm:order-1 text-xs font-bold text-ink hover:text-brand-strong flex items-center justify-center gap-1.5 py-2.5 px-3.5 rounded-xl border border-border bg-surface-peach/70 hover:bg-surface-peach-strong transition-colors cursor-pointer"
                  aria-expanded={isExpanded}
                >
                  <span>{isExpanded ? 'Hide details' : 'Why this result? / Trip details'}</span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 transition-transform duration-200 motion-reduce:transition-none ${isExpanded ? 'rotate-180' : ''}`}
                    strokeWidth={2}
                    aria-hidden="true"
                  />
                </button>

                {/* Primary CTA: Explore This Trip */}
                <TactileButton
                  variant="primary"
                  size="sm"
                  to={`/schedule/${d.id}?${buildShareableParams(d.id, activeInputs).toString()}`}
                  className="order-1 sm:order-2 sm:flex-1 justify-center text-xs font-bold"
                >
                  Explore This Trip →
                </TactileButton>
              </div>
            </article>
          );
        })}
      </div>

      {/* "Why this result?" Mathematical Breakdown Modal */}
      {whyModalData && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4 animate-in fade-in duration-200">
          <div className="relative w-full max-w-lg rounded-2xl sm:rounded-3xl bg-white p-5 sm:p-6 shadow-2xl border border-border space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between border-b border-border pb-3">
              <div>
                <span className="text-xs font-bold text-brand-strong uppercase tracking-wider">
                  Deterministic Feasibility Breakdown
                </span>
                <h3 className="text-lg sm:text-xl font-black text-ink">
                  Why {whyModalData.dest.name} is rated "{whyModalData.feasibility.rating}"
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setWhyModalData(null)}
                aria-label="Close mathematical breakdown"
                className="rounded-full h-8 w-8 flex items-center justify-center bg-surface-peach text-ink hover:bg-surface-peach-strong font-black text-sm cursor-pointer shrink-0"
              >
                <X className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-3.5 text-xs text-ink">
              {/* Checkpoint Timeline */}
              <div className="rounded-xl bg-surface-peach p-3.5 space-y-2 border border-border">
                <span className="font-black text-ink block uppercase tracking-wider text-xs">
                  Simulated Itinerary Checkpoints
                </span>
                <div className="grid grid-cols-2 gap-2 text-xs">
                  <div>
                    <span className="text-muted block">Outbound Departure:</span>
                    <strong>{formatReadableDateTime(activeInputs.departureDateTime)}</strong>
                  </div>
                  <div>
                    <span className="text-muted block">Destination Arrival:</span>
                    <strong>{formatReadableDateTime(whyModalData.feasibility.destinationArrivalDay1Time || whyModalData.feasibility.homeArrivalTime)}</strong>
                  </div>
                  <div>
                    <span className="text-muted block">Return Departure:</span>
                    <strong>{formatReadableDateTime(whyModalData.feasibility.inboundDepartureTime || whyModalData.feasibility.homeArrivalTime)}</strong>
                  </div>
                  <div>
                    <span className="text-muted block">Home Arrival (MG Road):</span>
                    <strong>{formatReadableDateTime(whyModalData.feasibility.homeArrivalTime)}</strong>
                  </div>
                </div>
              </div>

              {/* Driving Time & Buffer Math */}
              <div className="rounded-xl border border-border p-3.5 space-y-1.5">
                <span className="font-black text-ink block uppercase tracking-wider text-xs">
                  One-Way Highway Timing Math
                </span>
                <ul className="space-y-1 text-xs text-muted">
                  <li className="flex justify-between">
                    <span>Base highway drive time:</span>
                    <strong className="text-ink">{formatDuration(whyModalData.dest.baselineOneWayDriveMinutes)}</strong>
                  </li>
                  <li className="flex justify-between">
                    <span>+20% highway traffic & toll buffer:</span>
                    <strong className="text-ink">+{formatDuration(Math.round(whyModalData.dest.baselineOneWayDriveMinutes * 0.20))}</strong>
                  </li>
                  {whyModalData.adj !== 0 && (
                    <li className="flex justify-between">
                      <span>User-selected delay scenario:</span>
                      <strong className="text-ink">{whyModalData.adj > 0 ? `+${whyModalData.adj}m` : `${whyModalData.adj}m`}</strong>
                    </li>
                  )}
                  <li className="flex justify-between border-t border-border pt-1 font-bold text-ink">
                    <span>Total modeled one-way drive:</span>
                    <span className="text-ink">{formatDuration(whyModalData.feasibility.outboundDriveMinutes)}</span>
                  </li>
                </ul>
              </div>

              {/* Return Safety Margin */}
              <div className="rounded-xl border border-border p-3.5 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-ink">Return Deadline Safety Margin:</span>
                  <span
                    className={`font-black ${
                      whyModalData.feasibility.returnDeadlineMarginMinutes >= 60
                        ? 'text-verdict-comfortable'
                        : whyModalData.feasibility.returnDeadlineMarginMinutes >= 0
                        ? 'text-verdict-tight'
                        : 'text-verdict-blocker'
                    }`}
                  >
                    {whyModalData.feasibility.returnDeadlineMarginMinutes >= 0
                      ? `+${formatDuration(whyModalData.feasibility.returnDeadlineMarginMinutes)}`
                      : `−${formatDuration(Math.abs(whyModalData.feasibility.returnDeadlineMarginMinutes))} late`}
                  </span>
                </div>
                <p className="text-xs text-muted leading-relaxed">
                  Calculated against your hard return deadline of {formatReadableDateTime(activeInputs.returnDeadlineDateTime)}.
                  A positive margin means you have buffer for unexpected slowdowns. A negative margin indicates you cannot finish all stops and return in time.
                </p>
              </div>

              {/* Cost Estimate Breakdown */}
              <div className="rounded-xl border border-border p-3.5 space-y-1">
                <span className="font-black text-ink block uppercase tracking-wider text-xs">
                  Estimated Cost Per Traveler (₹{whyModalData.feasibility.estimatedCostPerPersonINR.toLocaleString('en-IN')})
                </span>
                <p className="text-xs text-muted leading-relaxed">
                  Includes shared round-trip fuel (₹{whyModalData.dest.approximateRoundTripFuelINR}), round-trip highway tolls (₹{whyModalData.dest.approximateRoundTripTollsINR}),
                  twin-sharing accommodation (₹{whyModalData.dest.approximateOneNightStayINR}/night), and official attraction entry tickets divided across {activeInputs.partySize} travelers.
                </p>
              </div>
            </div>

            <div className="pt-2">
              <TactileButton
                variant="primary"
                size="md"
                fullWidth
                onClick={() => {
                  const targetId = whyModalData.dest.id;
                  setWhyModalData(null);
                  navigate(`/schedule/${targetId}?${buildShareableParams(targetId, activeInputs).toString()}`);
                }}
              >
                Select & Build Itinerary →
              </TactileButton>
            </div>
          </div>
        </div>
      )}

      {/* Destination Guide Modal (Preserved for verified destinations) */}
      <DestinationGuideModal
        guide={activeGuideId ? getDestinationGuide(activeGuideId, numDays, activeInputs.pace) : null}
        onClose={() => setActiveGuideId(null)}
        onSelectDestination={destId => {
          setActiveGuideId(null);
          navigate(`/schedule/${destId}?${buildShareableParams(destId, activeInputs).toString()}`);
        }}
      />
    </section>
  );
}
