import { useState, useMemo, type Dispatch, type SetStateAction } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { BookOpen, Camera, CircleCheck, CircleX, Info, MapPin, TriangleAlert } from 'lucide-react';
import type { UserConstraints, PacePreference } from '../types';
import {
  computeCostComponentBreakdown,
  formatDuration,
  formatTime12h,
  formatReadableDateTime12h,
  formatInlineTimes12h,
  plural,
} from '../utils/formatters';
import { getDestinationImage } from '../data/images';
import DestinationGuideModal from '../components/DestinationGuideModal';
import ResultsMap from '../components/ResultsMap';
import { getDestinationGuide } from '../data/destinationGuides';
import { getOotyCompareSummary } from '../data/ootyData';
import {
  computeOotyPerPersonRange,
  formatOotyCostBasisText,
  formatOotyCostRangeText,
} from '../utils/ootyCostModel';
import { getCalendarDaysCount, parseIST, evaluateFeasibility } from '../engine/scheduler';
import { getDestinationRecommendations } from '../engine/recommendations';
import { buildShareableParams } from '../utils/tripShare';
import TactileButton from '../components/ui/TactileButton';
import Modal from '../components/ui/Modal';

type Props = { inputs: UserConstraints; setInputs: Dispatch<SetStateAction<UserConstraints>> };

function summaryAlreadyStatesRange(summary: string, rangeLabel: string): boolean {
  const normalize = (value: string) =>
    value.toLowerCase().replace(/\s*each way/g, '').replace(/\s+/g, ' ').trim();
  return normalize(summary).includes(normalize(rangeLabel));
}

const DELAY_PRESETS = [
  { value: -15, label: '−15' },
  { value: 0, label: 'Baseline' },
  { value: 15, label: '+15' },
  { value: 30, label: '+30' },
  { value: 60, label: '+60' },
] as const;

const BEST_FIT_RULE =
  'Best fit: the place that suits a trip this long, if it still gets you home on time. Others follow by free time at the destination.';

export default function CompareScreen({ inputs, setInputs }: Props) {
  const [searchParams] = useSearchParams();
  const [activeGuideId, setActiveGuideId] = useState<string | null>(null);
  const [whyModalDestId, setWhyModalDestId] = useState<string | null>(() => searchParams.get('expand') || null);
  const [selectedDestId, setSelectedDestId] = useState<string>(() => searchParams.get('select') || searchParams.get('expand') || '');
  const [showBestFitRule, setShowBestFitRule] = useState(false);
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

  // Defensively merge URL query params if shared directly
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
    const pace = rawPace === 'relaxed' || rawPace === 'packed' || rawPace === 'balanced'
      ? rawPace
      : (inputs.pace || 'balanced');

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

  const selectedIndex = verifiedRecs.findIndex(r => r.id === selectedDestId);
  const activeSelectedIndex = selectedIndex >= 0 ? selectedIndex : 0;
  const activeSelectedRec = verifiedRecs[activeSelectedIndex];
  const resolvedSelectedDestId = activeSelectedRec?.id ?? '';

  const mapDestinations = useMemo(
    () =>
      verifiedRecs.map(r => ({
        id: r.destination!.id,
        name: r.destination!.name,
        distanceKm: r.destination!.oneWayDistanceKm,
        isNotRecommended: r.feasibility!.rating === 'Not Recommended',
      })),
    [verifiedRecs]
  );

  // Provable deterministic corridor comparisons across the 4 results (shown only when strictly unique)
  const { shortestDriveId, mostFreeTimeId } = useMemo(() => {
    if (verifiedRecs.length < 2) {
      return { shortestDriveId: null as string | null, mostFreeTimeId: null as string | null };
    }
    const minDrive = Math.min(...verifiedRecs.map(rec => rec.feasibility!.outboundDriveMinutes));
    const shortestMatches = verifiedRecs.filter(rec => rec.feasibility!.outboundDriveMinutes === minDrive);

    const maxSlack = Math.max(...verifiedRecs.map(rec => rec.feasibility!.destinationSlackMinutes));
    const mostFreeMatches = maxSlack > 0
      ? verifiedRecs.filter(rec => rec.feasibility!.destinationSlackMinutes === maxSlack)
      : [];

    return {
      shortestDriveId: shortestMatches.length === 1 ? shortestMatches[0].id : null,
      mostFreeTimeId: mostFreeMatches.length === 1 ? mostFreeMatches[0].id : null,
    };
  }, [verifiedRecs]);

  const topIsComfortable = verifiedRecs[0]?.feasibility?.rating === 'Comfortable';

  // Reactive modal data bound to whyModalDestId so delay chips update modal live
  const whyModalData = useMemo(() => {
    if (!whyModalDestId) return null;
    const rec = verifiedRecs.find(r => r.id === whyModalDestId);
    if (!rec?.destination || !rec.feasibility) return null;
    const adj = getAdj(rec.id);
    const baseFeasibility = adj !== 0
      ? evaluateFeasibility(rec.destination, { ...activeInputs, drivingAdjustmentMinutes: 0 })
      : rec.feasibility;
    return {
      rec,
      dest: rec.destination,
      feasibility: rec.feasibility,
      baseFeasibility,
      adj,
      isBestFit: verifiedRecs[0]?.id === rec.id && rec.feasibility.rating === 'Comfortable',
    };
  }, [whyModalDestId, verifiedRecs, adjustments, activeInputs]);

  return (
    <section className="relative space-y-5 w-full min-w-0">
      {/* Compact Header: one H1, one context line, one clear back link */}
      <header className="space-y-2 border-b border-border pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="type-title-lg font-semibold text-ink tracking-tight">
            Where to go
          </h1>
          <Link
            to="/"
            onClick={() => setInputs(activeInputs)}
            className="inline-flex items-center min-h-[44px] min-w-[44px] px-1 type-body font-semibold text-brand-strong underline hover:text-brand-strong-hover transition-colors"
          >
            ← Edit plan
          </Link>
        </div>

        <p className="type-secondary text-muted leading-relaxed">
          <span className="type-num">{numDays}</span> {numDays === 1 ? 'date' : 'dates'} (
          <span className="type-num">{durationHours}h</span>) · Leave{' '}
          <span className="type-num">{formatReadableDateTime12h(activeInputs.departureDateTime)}</span> · Home by{' '}
          <span className="type-num">{formatReadableDateTime12h(activeInputs.returnDeadlineDateTime)}</span> ·{' '}
          <span className="type-num">{activeInputs.partySize}</span>{' '}
          {activeInputs.partySize === 1 ? 'traveler' : 'travelers'} · Budget{' '}
          <span className="type-num">₹{activeInputs.perPersonBudgetINR.toLocaleString('en-IN')}</span>/person
        </p>

        {verifiedRecs.length > 0 && !topIsComfortable && (
          <p className="type-secondary text-ink rounded-xl border border-border bg-surface-peach px-3 py-2">
            Nothing fits comfortably in this window. Ranked by how well each place suits a trip this long, then by free time at the destination.
          </p>
        )}
      </header>

      {/* Interactive Routes Map + Compact Destination Picker + Selected Detail Panel */}
      <div className="flex flex-col gap-5 lg:grid lg:grid-cols-12 lg:gap-6 lg:items-start">
        <div className="order-1 lg:order-2 lg:col-span-5 sticky top-[var(--app-header-h)] lg:top-[calc(var(--app-header-h)+1rem)] z-20 -mx-3 sm:-mx-4 lg:mx-0 bg-surface-cream pb-2 lg:pb-0">
          <div className="h-[clamp(200px,34dvh,300px)] lg:h-[480px] w-full overflow-hidden border-y border-border lg:rounded-2xl lg:border shadow-xs">
            <ResultsMap
              destinations={mapDestinations}
              selectedDestId={resolvedSelectedDestId}
              onSelectDestination={setSelectedDestId}
            />
          </div>
        </div>

        <div className="order-2 lg:order-1 lg:col-span-7 space-y-5 min-w-0">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {verifiedRecs.map(rec => {
              const d = rec.destination!;
              const r = rec.feasibility!;
              const isSelected = d.id === resolvedSelectedDestId;
              const isComfortable = r.rating === 'Comfortable';
              const isTight = r.rating === 'Tight';
              const isNotRecommended = r.rating === 'Not Recommended';
              const badgeText = isComfortable ? 'Comfortable' : isTight ? 'Tight Schedule' : 'Not Recommended';
              const notRecommendedReason = isNotRecommended
                ? formatInlineTimes12h(
                    r.violations.find(v => v.severity === 'BLOCKER')?.message ?? r.ratingExplanation
                  )
                : null;

              return (
                <button
                  key={d.id}
                  type="button"
                  data-dest-picker={d.id}
                  aria-pressed={isSelected}
                  onClick={() => setSelectedDestId(d.id)}
                  className={`min-h-[44px] w-full text-left rounded-xl border p-3 transition-colors cursor-pointer flex ${
                    isNotRecommended
                      ? isSelected
                        ? 'flex-col items-stretch gap-1.5 border-2 border-brand bg-surface-peach shadow-xs'
                        : 'flex-col items-stretch gap-1.5 border-border-strong bg-surface-peach hover:bg-surface-peach-strong/60'
                      : isSelected
                      ? 'items-center justify-between gap-2 border-2 border-brand bg-white shadow-xs'
                      : 'items-center justify-between gap-2 border-border-strong bg-white hover:bg-surface-peach/60'
                  }`}
                >
                  {isNotRecommended ? (
                    <>
                      <span className="flex w-full items-center justify-between gap-2">
                        <span data-picker-name className="type-body font-semibold text-ink">
                          {d.name}
                        </span>
                        <span className="shrink-0 rounded-full px-2.5 py-0.5 type-label font-semibold bg-verdict-blocker-bg text-verdict-blocker border border-verdict-blocker-border">
                          {badgeText}
                        </span>
                      </span>
                      <span
                        data-picker-reason
                        className="block type-label text-muted leading-snug"
                      >
                        {notRecommendedReason}
                      </span>
                    </>
                  ) : (
                    <>
                      <span data-picker-name className="type-body font-semibold text-ink">
                        {d.name}
                      </span>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-0.5 type-label font-semibold ${
                          isComfortable
                            ? 'bg-verdict-comfortable-bg text-verdict-comfortable border border-verdict-comfortable-border'
                            : 'bg-verdict-tight-bg text-verdict-tight border border-verdict-tight-border'
                        }`}
                      >
                        {badgeText}
                      </span>
                    </>
                  )}
                </button>
              );
            })}
          </div>

          {activeSelectedRec && (() => {
            const d = activeSelectedRec.destination!;
            const r = activeSelectedRec.feasibility!;
            const img = getDestinationImage(d.id);
            const adj = getAdj(d.id);
            const totalOneWayMinutes = r.outboundDriveMinutes;
            const totalSlack = r.destinationSlackMinutes;

            const isComfortable = r.rating === 'Comfortable';
            const isTight = r.rating === 'Tight';
            const isBestFit = activeSelectedIndex === 0 && isComfortable;
            const scheduleUrl = `/schedule/${d.id}?${buildShareableParams(d.id, activeInputs).toString()}`;

            const facts: string[] = [];
            if (shortestDriveId === d.id) facts.push('Shortest drive of the four');
            if (mostFreeTimeId === d.id) facts.push('Most free time');

            const summaryText =
              d.id === 'ooty'
                ? getOotyCompareSummary(
                    numDays,
                    r.ratingExplanation,
                    r.rating === 'Not Recommended'
                  )
                : activeSelectedRec.whyRecommended;
            const showStandaloneRange = Boolean(
              d.honestDriveRangeLabel &&
                (!summaryText || !summaryAlreadyStatesRange(summaryText, d.honestDriveRangeLabel))
            );

            return (
              <article
                key={d.id}
                className="relative group flex flex-col justify-between rounded-2xl border border-border bg-white overflow-hidden shadow-xs transition-all duration-150 hover:border-border-strong hover:shadow-md has-[.at48-card-link:active]:translate-y-[1px] has-[.at48-card-link:active]:bg-surface-cream has-[.at48-card-link:focus-visible]:outline-2 has-[.at48-card-link:focus-visible]:outline-brand-strong has-[.at48-card-link:focus-visible]:outline-offset-2"
              >
                <div>
                  {/* Destination Photo Header */}
                  <div className="relative h-48 sm:h-52 w-full overflow-hidden bg-surface-peach">
                    {img && (
                      <img
                        src={img.src}
                        alt={img.alt}
                        loading="lazy"
                        className="h-full w-full object-cover group-hover:scale-102 transition-transform duration-500 ease-out motion-reduce:transition-none"
                      />
                    )}
                    <div className="pointer-events-none absolute inset-0 photo-card-scrim" />

                    {/* Verdict Pill */}
                    <div className="absolute top-3 left-3">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 type-label font-semibold uppercase tracking-wider shadow-sm backdrop-blur-md ${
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

                    {/* Photo Attribution */}
                    {img && (
                      <div className="absolute top-3 right-3">
                        <span className="inline-flex items-center gap-1 rounded-full bg-black/50 backdrop-blur-md px-2.5 py-0.5 type-label text-white/90">
                          <Camera className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                          <span>{img.author}</span>
                        </span>
                      </div>
                    )}

                    {/* Destination Name & Route */}
                    <div className="absolute bottom-3 left-4 right-4 text-white">
                      <h2 className="type-title-lg font-semibold tracking-tight">{d.name}</h2>
                      <p className="flex items-start gap-1 type-label text-white/90 mt-0.5">
                        <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                        <span>
                          <span className="type-num">{d.oneWayDistanceKm} km</span> via {d.routeName}
                        </span>
                      </p>
                    </div>
                  </div>

                  {/* Card Body */}
                  <div className="p-4 sm:p-5 space-y-3.5">
                    {/* Best fit badge + info button (outside card link) */}
                    {(isBestFit || facts.length > 0) && (
                      <div className="flex flex-wrap items-center gap-2">
                        {isBestFit && (
                          <div className="inline-flex items-center gap-1">
                            <span className="rounded-full bg-brand-strong text-white px-2.5 py-0.5 type-label font-semibold">
                              Best fit
                            </span>
                            <button
                              type="button"
                              onClick={() => setShowBestFitRule(v => !v)}
                              aria-label="How Best fit works"
                              aria-expanded={showBestFitRule}
                              className="relative z-10 inline-flex min-h-[44px] min-w-[44px] -my-2 items-center justify-center rounded-full text-brand-strong hover:bg-surface-peach transition-colors cursor-pointer"
                            >
                              <Info className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden="true" />
                            </button>
                          </div>
                        )}
                        {facts.map(fact => (
                          <span
                            key={fact}
                            className="rounded-full border border-border bg-surface-peach px-2.5 py-0.5 type-label font-semibold text-ink"
                          >
                            {fact}
                          </span>
                        ))}
                      </div>
                    )}

                    {isBestFit && showBestFitRule && (
                      <p className="relative z-10 rounded-xl border border-border bg-surface-peach p-2.5 type-label text-ink leading-relaxed">
                        {BEST_FIT_RULE}
                      </p>
                    )}

                    {summaryText && (
                      <p className="type-secondary text-ink-soft leading-relaxed">
                        {formatInlineTimes12h(summaryText)}
                      </p>
                    )}

                    {showStandaloneRange && (
                      <p className="type-label text-muted">
                        {d.honestDriveRangeLabel}
                      </p>
                    )}

                    {d.beforeYouGoNote && (
                      <div className="rounded-xl border border-border bg-surface-peach p-2.5 type-label text-ink leading-relaxed">
                        <strong className="font-semibold">Before you go:</strong> {d.beforeYouGoNote}
                      </div>
                    )}

                    {/* Three Prominent Metrics Bar */}
                    <div className="grid grid-cols-3 gap-2 bg-surface-peach p-3 rounded-xl border border-border text-center">
                      <div className="space-y-0.5">
                        <span className="type-label font-semibold uppercase tracking-wider text-muted block">
                          One-Way Drive
                        </span>
                        <div className="type-title type-num text-ink">
                          {formatDuration(totalOneWayMinutes)}
                        </div>
                        <span className="type-label text-muted block">
                          {adj !== 0 ? `${adj > 0 ? `+${adj}m` : `${adj}m`} delay test` : 'incl. +20% traffic'}
                        </span>
                      </div>

                      <div className="space-y-0.5 border-x border-border px-1">
                        <span className="type-label font-semibold uppercase tracking-wider text-muted block">
                          Free time
                        </span>
                        <div className="type-title type-num text-ink">
                          {formatDuration(totalSlack)}
                        </div>
                        <span className="type-label text-muted block">
                          usable at spot
                        </span>
                      </div>

                      <div className="space-y-0.5">
                        <span className="type-label font-semibold uppercase tracking-wider text-muted block">
                          Spare time
                        </span>
                        <div
                          className={`type-title type-num ${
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
                        <span className="type-label text-muted block">
                          {r.returnDeadlineMarginMinutes >= 60
                            ? 'safe return buffer'
                            : r.returnDeadlineMarginMinutes >= 0
                            ? 'narrow margin'
                            : 'projected late'}
                        </span>
                      </div>
                    </div>

                    {/* Plain-language feasibility explanation (12-hour times) */}
                    <div className="rounded-xl bg-surface-peach/70 border border-border p-3 type-label leading-relaxed text-ink">
                      {r.returnDeadlineMarginMinutes >= 60 ? (
                        <p>
                          <strong className="font-semibold text-verdict-comfortable">
                            <CircleCheck className="inline h-3.5 w-3.5 mr-1 align-[-2px] shrink-0" strokeWidth={2} aria-hidden="true" />
                            On schedule:
                          </strong>{' '}
                          You arrive back around{' '}
                          <span className="type-num text-ink">{formatReadableDateTime12h(r.homeArrivalTime)}</span>, ahead of your{' '}
                          <span className="type-num text-ink">{formatReadableDateTime12h(activeInputs.returnDeadlineDateTime)}</span> deadline.
                        </p>
                      ) : r.returnDeadlineMarginMinutes >= 0 ? (
                        <p>
                          <strong className="font-semibold text-verdict-tight">
                            <TriangleAlert className="inline h-3.5 w-3.5 mr-1 align-[-2px] shrink-0" strokeWidth={2} aria-hidden="true" />
                            Narrow buffer:
                          </strong>{' '}
                          Back around <span className="type-num text-ink">{formatReadableDateTime12h(r.homeArrivalTime)}</span>, leaving{' '}
                          <span className="type-num text-ink">{formatDuration(r.returnDeadlineMarginMinutes)}</span> before your deadline.
                        </p>
                      ) : (
                        <p>
                          <strong className="font-semibold text-verdict-blocker">
                            <CircleX className="inline h-3.5 w-3.5 mr-1 align-[-2px] shrink-0" strokeWidth={2} aria-hidden="true" />
                            Projected late:
                          </strong>{' '}
                          Expected return is{' '}
                          <span className="type-num text-ink">{formatReadableDateTime12h(r.homeArrivalTime)}</span>, past your{' '}
                          <span className="type-num text-ink">{formatReadableDateTime12h(activeInputs.returnDeadlineDateTime)}</span> deadline by{' '}
                          <span className="type-num text-ink">{formatDuration(Math.abs(r.returnDeadlineMarginMinutes))}</span>.
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                {/* Footer: Secondary Breakdown Modal Button (outside link) + Single Stretched Card Link */}
                <div className="p-4 sm:p-5 pt-3.5 mt-1 border-t border-border flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setWhyModalDestId(d.id)}
                    className="relative z-10 order-2 sm:order-1 min-h-[44px] type-body font-semibold text-ink hover:text-brand-strong flex items-center justify-center gap-1.5 py-2 px-3.5 rounded-xl border border-border-strong bg-white hover:bg-surface-peach transition-colors cursor-pointer"
                  >
                    <span>Why this result?</span>
                  </button>

                  <Link
                    to={scheduleUrl}
                    aria-label={`Plan this trip to ${d.name}`}
                    className="at48-card-link after:content-[''] after:absolute after:inset-0 after:z-0 order-1 sm:order-2 sm:flex-1 inline-flex items-center justify-center min-h-[44px] rounded-xl bg-brand-strong hover:bg-brand-strong-hover active:bg-brand-depth text-white px-4 py-2 type-body font-semibold border-b-[3px] border-brand-depth shadow-sm transition-colors duration-75 ease-out active:border-b-[1px] focus-visible:outline-none"
                  >
                    Plan this trip →
                  </Link>
                </div>
              </article>
            );
          })()}
        </div>
      </div>

      {/* Breakdown & Delay Simulation Modal ("Why this result?") */}
      <Modal
        open={Boolean(whyModalData)}
        onClose={() => setWhyModalDestId(null)}
        eyebrow="Deterministic Feasibility Breakdown"
        title={
          whyModalData
            ? `Why ${whyModalData.dest.name} is rated "${whyModalData.feasibility.rating}"`
            : ''
        }
        closeLabel="Close mathematical breakdown"
        maxWidth="lg"
        footer={
          whyModalData ? (
            <TactileButton
              variant="primary"
              size="md"
              fullWidth
              onClick={() => {
                const targetId = whyModalData.dest.id;
                setWhyModalDestId(null);
                navigate(`/schedule/${targetId}?${buildShareableParams(targetId, activeInputs).toString()}`);
              }}
            >
              Plan this trip →
            </TactileButton>
          ) : undefined
        }
      >
        {whyModalData && (() => {
          const { dest: d, feasibility: r, baseFeasibility, adj, isBestFit } = whyModalData;
          const baseDriveMinutes = d.baselineOneWayDriveMinutes;
          const trafficBufferMinutes = Math.round(baseDriveMinutes * 0.20);
          const totalSlack = r.destinationSlackMinutes;
          const daylightMins = Math.min(totalSlack, Math.round(totalSlack * 0.72));
          const eveningMins = Math.max(0, totalSlack - daylightMins);

          const modalBreakdown = computeCostComponentBreakdown(d, activeInputs.partySize, numDays);
          const ootyCostRange =
            d.id === 'ooty'
              ? computeOotyPerPersonRange(
                  r.estimatedTripTotalINR,
                  activeInputs.partySize,
                  modalBreakdown.vehicles
                )
              : null;
          return (
            <div className="space-y-3.5 type-label text-ink">
              {isBestFit && (
                <div className="rounded-xl bg-surface-peach border border-border p-3 type-secondary text-ink leading-relaxed">
                  {BEST_FIT_RULE}
                </div>
              )}

              {/* Checkpoint Timeline & Will I Return Box */}
              <div className="rounded-xl bg-surface-peach p-3.5 space-y-2 border border-border">
                <div className="flex items-center justify-between gap-2 font-semibold text-ink">
                  <span>Will I return before my deadline?</span>
                  <span
                    className={`type-num ${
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
                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border">
                  <div>
                    <span className="text-muted block">Depart Bengaluru:</span>
                    <span className="type-num text-ink">{formatReadableDateTime12h(activeInputs.departureDateTime)}</span>
                  </div>
                  <div>
                    <span className="text-muted block">Destination Arrival:</span>
                    <span className="type-num text-ink">
                      {formatReadableDateTime12h(
                        r.timeline.find(t => t.category === 'DRIVE')?.endTime || r.homeArrivalTime
                      )}
                    </span>
                  </div>
                  <div>
                    <span className="text-muted block">Return Departure:</span>
                    <span className="type-num text-ink">
                      {formatReadableDateTime12h(
                        [...r.timeline].reverse().find(t => t.category === 'DRIVE')?.startTime || r.homeArrivalTime
                      )}
                    </span>
                  </div>
                  <div>
                    <span className="text-muted block">Return Arrival:</span>
                    <span className="type-num text-ink">{formatReadableDateTime12h(r.homeArrivalTime)}</span>
                  </div>
                </div>
              </div>

              {/* Usable Destination Leisure Time */}
              <div className="rounded-xl border border-border bg-white p-3.5 space-y-1.5">
                <div className="flex items-center justify-between font-semibold text-ink">
                  <span>Usable Destination Leisure Time</span>
                  <span className="type-num text-ink">{formatDuration(totalSlack)}</span>
                </div>
                <div className="flex items-center justify-between text-muted">
                  <span>
                    Usable Daylight: <span className="type-num text-ink">{formatDuration(daylightMins)}</span>
                  </span>
                  <span>
                    Evening: <span className="type-num text-ink">+{formatDuration(eveningMins)} evening</span>
                  </span>
                </div>
              </div>

              {/* 20% Highway Traffic Buffer Breakdown */}
              <div className="rounded-xl border border-border bg-white p-3.5 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-1 font-semibold text-ink">
                  <span>Drive Breakdown (One Way):</span>
                  <span className="type-num text-ink">
                    {formatDuration(baseDriveMinutes)} base + {formatDuration(trafficBufferMinutes)} (+20% buffer)
                  </span>
                </div>
                <p className="text-muted leading-relaxed">
                  Includes 20% highway traffic contingency buffer for toll plazas and city exits. Planning assumption, not live traffic.
                </p>
              </div>

              {/* Delay Scenarios: trimmed wireframe set (-15 | Baseline | +15 | +30 | +60) */}
              <div className="rounded-xl border border-border bg-white p-3.5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <div>
                    <h3 className="type-secondary font-semibold text-ink">What if the drive takes longer?</h3>
                    <p className="text-muted leading-relaxed mt-0.5">
                      Add extra travel time to see how it affects your itinerary and return deadline.
                    </p>
                  </div>
                  <span className="rounded-full bg-surface-peach border border-border px-2.5 py-0.5 type-label font-semibold text-ink">
                    Planning scenario · Not live GPS
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="One-way delay simulation">
                  {DELAY_PRESETS.map(preset => {
                    const active = adj === preset.value;
                    return (
                      <button
                        key={preset.value}
                        type="button"
                        onClick={() => setExactAdj(d.id, preset.value)}
                        aria-pressed={active}
                        className={`min-h-[44px] min-w-[44px] rounded-xl border px-3 py-2 type-label type-num transition-colors cursor-pointer ${
                          active
                            ? 'bg-brand-strong text-white border-brand-strong'
                            : 'bg-white text-ink border-border-strong hover:bg-surface-peach'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </div>

                {adj !== 0 && (
                  <div className="rounded-xl bg-surface-peach border border-border p-3 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-1 font-semibold text-ink">
                      <span>
                        Trade-Off Impact of {adj > 0 ? `+${adj}m delay scenario` : `${adj}m shorter drive`}:
                      </span>
                      {baseFeasibility.rating !== r.rating && (
                        <span className="inline-flex items-center gap-1 text-verdict-blocker font-semibold">
                          <TriangleAlert className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                          <span>
                            Verdict shifts: {baseFeasibility.rating} → {r.rating}
                          </span>
                        </span>
                      )}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 sm:text-center">
                      <div className="bg-white p-2 rounded-lg border border-border flex items-center justify-between sm:block">
                        <span className="sm:block text-muted">Drive</span>
                        <span className="type-num text-ink">
                          {formatDuration(baseFeasibility.outboundDriveMinutes)} → {formatDuration(r.outboundDriveMinutes)}
                        </span>
                      </div>
                      <div className="bg-white p-2 rounded-lg border border-border flex items-center justify-between sm:block">
                        <span className="sm:block text-muted">Free time</span>
                        <span className="type-num text-ink">
                          {formatDuration(baseFeasibility.destinationSlackMinutes)} → {formatDuration(r.destinationSlackMinutes)}
                        </span>
                      </div>
                      <div className="bg-white p-2 rounded-lg border border-border flex items-center justify-between sm:block">
                        <span className="sm:block text-muted">Margin</span>
                        <span
                          className={`type-num ${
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
                )}
              </div>

              {d.routeRestriction && (
                <div className="rounded-xl border border-verdict-tight-border bg-verdict-tight-bg p-3 text-verdict-tight leading-relaxed">
                  <TriangleAlert className="inline h-3.5 w-3.5 mr-1 align-[-2px] shrink-0" strokeWidth={1.75} aria-hidden="true" />
                  <strong className="font-semibold">Night Curfew:</strong> {d.routeRestriction.name} (
                  {formatTime12h(d.routeRestriction.startTime)}–{formatTime12h(d.routeRestriction.endTime)} closure). Transit clears before{' '}
                  {formatTime12h(d.routeRestriction.startTime)}.
                </div>
              )}

              {/* Cost Estimate & Destination Guide */}
              <div className="rounded-xl border border-border p-3.5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-ink uppercase tracking-wider">
                    Estimated Cost (<span className="type-num">₹{r.estimatedCostPerPersonINR.toLocaleString('en-IN')}</span>/person)
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const guideDest = d.id;
                      setWhyModalDestId(null);
                      setActiveGuideId(guideDest);
                    }}
                    className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-border-strong bg-white px-3 py-1.5 type-label font-semibold text-ink hover:bg-surface-peach transition-colors cursor-pointer"
                  >
                    <BookOpen className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                    <span>Explore Guide</span>
                  </button>
                </div>
                <p className="text-muted leading-relaxed">
                  Assumes shared fuel (<span className="type-num">₹{modalBreakdown.fuelINR.toLocaleString('en-IN')}</span> for{' '}
                  {plural(modalBreakdown.vehicles, 'vehicle')}), round-trip tolls (
                  <span className="type-num">₹{modalBreakdown.tollsINR.toLocaleString('en-IN')}</span>), twin-sharing stay (
                  <span className="type-num">₹{modalBreakdown.stayINR.toLocaleString('en-IN')}</span> for{' '}
                  {plural(modalBreakdown.numNights, 'night')}, {plural(modalBreakdown.rooms, 'room')}), and attraction entries across{' '}
                  <span className="type-num">{activeInputs.partySize}</span> travelers.
                </p>
                {d.id === 'ooty' && ootyCostRange && (
                  <div className="space-y-1 pt-1 text-muted leading-relaxed">
                    <p>{formatOotyCostBasisText()}</p>
                    <p>{formatOotyCostRangeText(ootyCostRange.perPersonLowINR, ootyCostRange.perPersonHighINR)}</p>
                  </div>
                )}
              </div>
            </div>
          );
        })()}
      </Modal>

      {/* Destination Guide Modal */}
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
