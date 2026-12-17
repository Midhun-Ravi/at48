import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  ArrowLeftRight,
  Clock,
  Pencil,
  Ticket,
  TriangleAlert,
  X,
  Zap,
} from 'lucide-react';
import type { Destination, FeasibilityResult, TimetableEntry, UserConstraints } from '../../types';
import {
  findOotyAttractionById,
  findOotyAttractionByName,
  getOotyNearbyFoodAndFuel,
} from '../../data/ootyData';
import {
  buildFreeSlotSuggestions,
  hasFreeSlotSuggestions,
  type FreeSlotSuggestion,
} from '../../utils/freeTimeSuggestions';
import { getOotyEntryHoursAssessment } from '../../utils/ootyHoursWarnings';
import { parseIST } from '../../engine/scheduler';
import {
  formatDuration,
  formatTimeRange12h,
  formatTripTimeText,
  plural,
} from '../../utils/formatters';
import Button from '../ui/Button';
import TimelineCategoryIcon from '../TimelineCategoryIcon';
import FreeSlotSuggestionCard from './FreeSlotSuggestionCard';

export interface TripTimelineDayListProps {
  dest: Destination;
  currentInputs: UserConstraints;
  result: FeasibilityResult;
  availableDays: number[];
  activeDay: number;
  currentActiveDay: number;
  activeTab: 'schedule' | 'places';
  onSelectDay: (day: number) => void;
  onSelectTab: (tab: 'schedule' | 'places') => void;
  onOpenVisitEditorForActivity: (entry: TimetableEntry) => void;
  onOpenVisitEditorForFreeTime: (entry: TimetableEntry) => void;
  onOpenMoveModal: (activityId?: string) => void;
  onRemoveCustomActivity: (activityId: string) => void;
  onToggleActivity: (activityId: string) => void;
  onOpenTransferModal: (entry: TimetableEntry) => void;
  onAcceptCuratedSuggestion?: (stop: {
    name: string;
    durationMinutes: number;
    costPerPersonINR: number;
    slotStart?: string;
  }) => string | undefined;
  isGuestView?: boolean;
}

/** Day selector tabs and chronological Day N itinerary cards inside the Trip fieldset. */
export default function TripTimelineDayList({
  dest,
  currentInputs,
  result: r,
  availableDays,
  activeDay,
  currentActiveDay,
  activeTab,
  onSelectDay,
  onSelectTab,
  onOpenVisitEditorForActivity,
  onOpenVisitEditorForFreeTime,
  onOpenMoveModal,
  onRemoveCustomActivity,
  onToggleActivity,
  onOpenTransferModal,
  onAcceptCuratedSuggestion,
  isGuestView = false,
}: TripTimelineDayListProps) {
  const [swapOffsets, setSwapOffsets] = useState<Record<string, number>>({});
  const [pendingFocusStopId, setPendingFocusStopId] = useState<string | null>(null);
  const timelineListRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!pendingFocusStopId || !timelineListRef.current) return;
    const nodes = timelineListRef.current.querySelectorAll<HTMLElement>('[data-timeline-stop]');
    for (const node of nodes) {
      if (node.dataset.timelineStop === pendingFocusStopId) {
        node.focus();
        setPendingFocusStopId(null);
        return;
      }
    }
  }, [pendingFocusStopId, r.timeline]);

  const handleSwapSlot = (slotId: string) => {
    setSwapOffsets(prev => ({
      ...prev,
      [slotId]: (prev[slotId] ?? 0) + 1,
    }));
  };

  const handleAcceptSuggestion = (suggestion: FreeSlotSuggestion) => {
    const createdId = onAcceptCuratedSuggestion?.({
      name: suggestion.name,
      durationMinutes: suggestion.durationMinutes,
      costPerPersonINR: suggestion.costPerPersonINR,
      slotStart: suggestion.slotStart,
    });
    if (createdId) {
      setPendingFocusStopId(createdId);
    }
  };
  return (
    <>
      {/* Day Selector Tabs & Action Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2">
        <div className="flex items-center gap-1.5 overflow-x-auto p-1.5 -m-1.5">
          {availableDays.map(dayNum => {
            const dayStopsCount = r.timeline.filter(
              t => t.day === dayNum && t.category === 'ACTIVITY' && !t.isRestBuffer
            ).length;

            return (
              <button
                key={dayNum}
                type="button"
                onClick={() => {
                  onSelectDay(dayNum);
                  onSelectTab('schedule');
                }}
                className={`min-h-[44px] rounded-xl px-3.5 py-2 text-xs font-semibold transition-all cursor-pointer ${
                  activeDay === dayNum && activeTab === 'schedule'
                    ? 'bg-brand-strong text-white shadow-xs'
                    : 'bg-surface-peach text-muted hover:text-ink border border-border'
                }`}
              >
                Day {dayNum} ({plural(dayStopsCount, 'stop')})
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => onSelectTab('places')}
            className={`min-h-[44px] rounded-xl px-3 py-2 text-xs font-semibold transition-all cursor-pointer flex items-center gap-1 ${
              activeTab === 'places'
                ? 'bg-ink text-white shadow-xs'
                : 'bg-surface-peach text-muted hover:text-ink border border-border'
            }`}
          >
            <span>+</span>
            <span>Add Place / Spot</span>
          </button>
        </div>

        <div className="text-xs text-muted hidden sm:block">
          Day {currentActiveDay} of {availableDays.length}
        </div>
      </div>

      {/* TAB 1: Chronological Timetable View */}
      {activeTab === 'schedule' && (
        <div ref={timelineListRef} data-timeline-list className="space-y-3.5">
          {(() => {
            const dayEntries = r.timeline.filter(t => t.day === currentActiveDay);
            const dayScheduledStops = dayEntries.filter(
              t => t.category === 'ACTIVITY' && !t.isRestBuffer
            );
            const freeSlotPlans =
              !isGuestView && hasFreeSlotSuggestions(dest.id)
                ? buildFreeSlotSuggestions({
                    destinationId: dest.id,
                    departureDateTime: currentInputs.departureDateTime,
                    day: currentActiveDay,
                    dayFreeSlots: dayEntries.filter(t => t.category === 'FREE'),
                    customActivities: currentInputs.customActivities,
                    activityOutcomes: r.activityOutcomes,
                    swapOffsets,
                  })
                : {};

            if (dayEntries.length === 0) {
              return (
                <div className="rounded-2xl border border-border bg-white p-8 text-center text-xs text-muted">
                  No events scheduled for Day {currentActiveDay}.
                </div>
              );
            }

            const rendered: ReactNode[] = [];
            let renderedEmptyReasonOnDay = false;
            for (let i = 0; i < dayEntries.length; i++) {
              const entry = dayEntries[i];

              // 1. TOURIST STOP / ACTIVITY
              if (entry.category === 'ACTIVITY' && !entry.isRestBuffer) {
                const stopIdx = dayScheduledStops.findIndex(s => s.id === entry.id);
                const stopNumber = stopIdx >= 0 ? stopIdx + 1 : 1;
                const actCost = dest.activities.find(a => a.id === entry.activityId)?.costPerPersonINR;
                const customCost = entry.isCustom
                  ? currentInputs.customActivities?.find(ca => ca.id === entry.activityId)?.costPerPersonINR
                  : undefined;
                const effectiveTicketCost = actCost ?? customCost;
                const ootyMatchedAttr =
                  dest.id === 'ooty'
                    ? (entry.activityId ? findOotyAttractionById(entry.activityId) : undefined) ??
                      (entry.isCustom ? findOotyAttractionByName(entry.label) : undefined)
                    : undefined;
                const ootyHoursAssessment = ootyMatchedAttr
                  ? getOotyEntryHoursAssessment(ootyMatchedAttr, entry.startTime, entry.endTime)
                  : undefined;
                const ootyMatchedNearby = ootyMatchedAttr
                  ? getOotyNearbyFoodAndFuel(ootyMatchedAttr.id)
                  : undefined;

                rendered.push(
                  <div
                    key={entry.id}
                    data-timeline-stop={entry.activityId}
                    tabIndex={-1}
                    className="group rounded-2xl border border-border bg-white p-3.5 sm:p-4 transition-all shadow-2xs hover:border-brand/40 space-y-2.5 focus:outline-2 focus:outline-brand-strong focus:outline-offset-2"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2.5">
                      <div
                        className={`flex items-start gap-2.5 flex-1 ${
                          dest.id === 'ooty' ? 'min-w-[165px]' : 'min-w-0'
                        }`}
                      >
                        <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-strong text-white type-num font-bold text-xs shrink-0">
                          #{stopNumber}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h2 className="type-body font-semibold text-ink">{entry.label}</h2>
                            {entry.isOptional && (
                              <span className="rounded-md bg-surface-peach border border-border px-2 py-0.5 text-xs font-medium text-muted">
                                Optional
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-muted mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                            <span className="inline-flex items-center gap-1 type-num font-bold text-ink">
                              <Clock className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                              <span>{formatTimeRange12h(entry.startTime, entry.endTime)}</span>
                            </span>
                            {effectiveTicketCost !== undefined && effectiveTicketCost > 0 && (
                              <span className="inline-flex items-center gap-1 type-num">
                                <Ticket className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                                <span>₹{effectiveTicketCost}/person</span>
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Stop Action Buttons (44px min height, sleek horizontal layout) */}
                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => onOpenVisitEditorForActivity(entry)}
                          className="min-h-[44px] bg-surface-peach hover:bg-surface-peach-strong !px-3 !py-2 !border !border-border-strong shadow-none active:!translate-y-0"
                          title="Edit visit timing & duration"
                          leftIcon={<Pencil className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />}
                        >
                          Edit
                        </Button>

                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => onOpenMoveModal(entry.activityId)}
                          className="min-h-[44px] !px-3 !py-2 text-brand-strong hover:bg-surface-peach !border !border-border-strong shadow-none active:!translate-y-0"
                          title="Move stop to another day"
                          leftIcon={<ArrowLeftRight className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />}
                        >
                          Move
                        </Button>

                        {(entry.isOptional || entry.isCustom) && (
                          <button
                            type="button"
                            onClick={() => {
                              if (entry.isCustom) {
                                onRemoveCustomActivity(entry.activityId!);
                              } else {
                                onToggleActivity(entry.activityId!);
                              }
                            }}
                            className="min-h-[44px] min-w-[44px] rounded-xl border border-verdict-blocker-border text-xs font-semibold text-verdict-blocker hover:bg-verdict-blocker-bg transition-colors flex items-center justify-center cursor-pointer"
                            aria-label={`Remove ${entry.label}`}
                            title={`Remove ${entry.label}`}
                          >
                            <X className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>

                    {ootyMatchedAttr && (
                      <div className="space-y-0.5 pl-9.5 type-label text-muted leading-relaxed">
                        {!ootyHoursAssessment?.embedsFullHoursText && (
                          <p>{ootyMatchedAttr.hours.displayText}</p>
                        )}
                        {entry.isCustom && <p>{ootyMatchedAttr.fee.displayText}</p>}
                        {ootyHoursAssessment?.notices.map(notice => (
                          <p
                            key={`${notice.code}-${notice.severity}`}
                            className={
                              notice.severity === 'warning'
                                ? 'text-verdict-tight font-semibold'
                                : 'text-muted'
                            }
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
                        {ootyMatchedNearby && (
                          <p>
                            {ootyMatchedNearby.places.length > 0
                              ? `Food & fuel within 5 km: ${ootyMatchedNearby.places
                                  .map(p => `${p.placeName} (${p.driveMinutes} min)`)
                                  .join(', ')}`
                              : ootyMatchedNearby.note ?? 'No food or fuel listed nearby'}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                );
                continue;
              }

              // 2. LOCAL TRANSFER (quiet row)
              if (entry.category === 'TRANSFER') {
                const transferMins = Math.round(
                  (parseIST(entry.endTime) - parseIST(entry.startTime)) / 60000
                );
                const drivePlaceLabel = entry.label.replace(/^Local transfer to /i, 'Local drive to ');

                rendered.push(
                  <div
                    key={entry.id}
                    className="border-l border-border pl-3 py-1.5 text-xs text-muted flex items-center justify-between gap-2.5"
                  >
                    <div className="flex items-start gap-2 min-w-0">
                      <TimelineCategoryIcon category={entry.category} isRestBuffer={entry.isRestBuffer} />
                      <span className="leading-relaxed">
                        {drivePlaceLabel} · about <span className="tabular-nums font-normal">{transferMins}</span> min
                      </span>
                    </div>

                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => onOpenTransferModal(entry)}
                      className="min-h-[44px] !px-3 !py-2 hover:bg-surface-peach !border !border-border-strong shrink-0 shadow-none active:!translate-y-0"
                      title="Review / Adjust local transfer allowance"
                    >
                      Review / Adjust
                    </Button>
                  </div>
                );
                continue;
              }

              // 3. FREE TIME SLOT
              if (entry.category === 'FREE') {
                const freeMins = Math.round(
                  (parseIST(entry.endTime) - parseIST(entry.startTime)) / 60000
                );
                const isEvening = entry.startTime.slice(11) >= '18:15';
                const slotPlan = freeSlotPlans[entry.id];
                const showEmptyReason =
                  !slotPlan?.suggestion && Boolean(slotPlan?.emptyReason) && !renderedEmptyReasonOnDay;
                if (showEmptyReason) {
                  renderedEmptyReasonOnDay = true;
                }

                rendered.push(
                  <div
                    key={entry.id}
                    className="rounded-xl border-2 border-dashed border-border-strong bg-surface-sage p-3.5 text-xs transition-all hover:border-ink"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-start gap-2.5">
                        <TimelineCategoryIcon
                          category={entry.category}
                          isRestBuffer={entry.isRestBuffer}
                          isEvening={isEvening}
                        />
                        <div>
                          <h2 className="type-label font-semibold text-ink">{entry.label}</h2>
                          <div className="flex items-start gap-1 type-label text-muted mt-0.5">
                            <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                            <span>
                              <span className="font-semibold tabular-nums whitespace-nowrap text-ink">{formatTimeRange12h(entry.startTime, entry.endTime)}</span>{' '}
                              <span className="whitespace-nowrap">({formatDuration(freeMins)} available)</span>
                            </span>
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => onOpenVisitEditorForFreeTime(entry)}
                        className="min-h-[44px] min-w-[44px] rounded-xl border border-border-strong bg-white hover:bg-surface-peach text-ink px-3 py-2 text-xs font-semibold transition-all shrink-0 flex items-center gap-1 cursor-pointer"
                        title="Use available free time to schedule a visit"
                      >
                        <Zap className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                        <span>Use This Time</span>
                      </button>
                    </div>

                    {slotPlan?.suggestion && (
                      <FreeSlotSuggestionCard
                        slotId={entry.id}
                        suggestion={slotPlan.suggestion}
                        canSwap={slotPlan.candidates.length > 1}
                        onAdd={handleAcceptSuggestion}
                        onSwap={handleSwapSlot}
                      />
                    )}

                    {showEmptyReason && (
                      <p data-free-empty-reason className="mt-2 type-label text-muted leading-relaxed">
                        {slotPlan!.emptyReason}
                      </p>
                    )}
                  </div>
                );
                continue;
              }

              // 4a. REST BUFFER (user-reserved custom buffer)
              if (entry.category === 'REST' && entry.isRestBuffer) {
                const bufferMins = Math.round(
                  (parseIST(entry.endTime) - parseIST(entry.startTime)) / 60000
                );
                rendered.push(
                  <div
                    key={entry.id}
                    className="rounded-xl border border-dashed border-border-strong bg-surface-peach p-3 text-xs flex items-center justify-between"
                  >
                    <div className="flex items-start gap-2.5">
                      <TimelineCategoryIcon category={entry.category} isRestBuffer={entry.isRestBuffer} />
                      <div>
                        <strong className="text-ink font-semibold">{entry.label}</strong>
                        <span className="block text-xs text-muted">
                          {formatTimeRange12h(entry.startTime, entry.endTime)} ({formatDuration(bufferMins)} reserved)
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onRemoveCustomActivity(entry.activityId!)}
                      className="min-h-[44px] min-w-[44px] rounded-xl border border-verdict-blocker-border text-xs font-semibold text-verdict-blocker hover:bg-verdict-blocker-bg flex items-center justify-center cursor-pointer"
                      aria-label={`Remove rest buffer: ${entry.label}`}
                      title={`Remove rest buffer: ${entry.label}`}
                    >
                      <X className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                    </button>
                  </div>
                );
                continue;
              }

              // 4b. MERGED CHECK-IN WINDOW (consecutive WAIT + CHECK_IN)
              if (entry.category === 'WAIT' && dayEntries[i + 1]?.category === 'CHECK_IN') {
                const checkInEntry = dayEntries[i + 1];
                const pitstopCheckIn = checkInEntry.label.toLowerCase().includes('meal taken at pitstop');
                rendered.push(
                  <div
                    key={`${entry.id}-${checkInEntry.id}`}
                    className="border-l border-border pl-3 py-1.5 text-xs text-muted flex items-start gap-2"
                  >
                    <TimelineCategoryIcon category="CHECK_IN" isRestBuffer={false} />
                    <span className="leading-relaxed">
                      <span className="tabular-nums whitespace-nowrap font-normal text-muted">{formatTimeRange12h(entry.startTime, checkInEntry.endTime)}</span> ·{' '}
                      {pitstopCheckIn
                        ? 'Check-in window (meal taken at pitstop)'
                        : 'Check-in window (est. wait, meal & check-in)'}
                    </span>
                  </div>
                );
                i += 1;
                continue;
              }

              // 4c. STANDALONE CHECK_IN (arriving at/after check-in window)
              if (entry.category === 'CHECK_IN') {
                const pitstopCheckIn = entry.label.toLowerCase().includes('meal taken at pitstop');
                rendered.push(
                  <div
                    key={entry.id}
                    className="border-l border-border pl-3 py-1.5 text-xs text-muted flex items-start gap-2"
                  >
                    <TimelineCategoryIcon category={entry.category} isRestBuffer={false} />
                    <span className="leading-relaxed">
                      <span className="tabular-nums whitespace-nowrap font-normal text-muted">{formatTimeRange12h(entry.startTime, entry.endTime)}</span> ·{' '}
                      {pitstopCheckIn
                        ? 'Check-in window (meal taken at pitstop)'
                        : 'Check-in window (est. meal & check-in)'}
                    </span>
                  </div>
                );
                continue;
              }

              // 5. QUIET MILESTONE ROWS (DRIVE, PITSTOP, MEAL, WAIT, OVERNIGHT REST)
              rendered.push(
                <div
                  key={entry.id}
                  className="border-l border-border pl-3 py-1.5 text-xs text-muted flex items-start gap-2"
                >
                  <TimelineCategoryIcon category={entry.category} isRestBuffer={entry.isRestBuffer} />
                  <span className="leading-relaxed">
                    <span className="tabular-nums whitespace-nowrap font-normal text-muted">{formatTimeRange12h(entry.startTime, entry.endTime)}</span> · {formatTripTimeText(entry.label)}
                  </span>
                </div>
              );
            }

            return rendered;
          })()}
        </div>
      )}
    </>
  );
}
