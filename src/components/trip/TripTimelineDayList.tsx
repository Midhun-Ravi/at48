import {
  ArrowLeftRight,
  Clock,
  Pencil,
  Ticket,
  Timer,
  X,
  Zap,
} from 'lucide-react';
import type { Destination, FeasibilityResult, TimetableEntry, UserConstraints } from '../../types';
import { parseIST } from '../../engine/scheduler';
import Button from '../ui/Button';
import TimelineCategoryIcon from '../TimelineCategoryIcon';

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
}: TripTimelineDayListProps) {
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
                className={`min-h-[44px] rounded-xl px-3.5 py-2 text-xs font-bold transition-all cursor-pointer ${
                  activeDay === dayNum && activeTab === 'schedule'
                    ? 'bg-brand-strong text-white shadow-xs'
                    : 'bg-surface-peach text-muted hover:text-ink border border-border'
                }`}
              >
                Day {dayNum} ({dayStopsCount} stops)
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => onSelectTab('places')}
            className={`min-h-[44px] rounded-xl px-3 py-2 text-xs font-bold transition-all cursor-pointer flex items-center gap-1 ${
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
        <div className="space-y-3.5">
          {(() => {
            const dayEntries = r.timeline.filter(t => t.day === currentActiveDay);
            const dayScheduledStops = dayEntries.filter(
              t => t.category === 'ACTIVITY' && !t.isRestBuffer
            );

            if (dayEntries.length === 0) {
              return (
                <div className="rounded-2xl border border-border bg-white p-8 text-center text-xs text-muted">
                  No events scheduled for Day {currentActiveDay}.
                </div>
              );
            }

            return dayEntries.map(entry => {
              // 1. TOURIST STOP / ACTIVITY
              if (entry.category === 'ACTIVITY' && !entry.isRestBuffer) {
                const stopIdx = dayScheduledStops.findIndex(s => s.id === entry.id);
                const stopNumber = stopIdx >= 0 ? stopIdx + 1 : 1;
                const actCost = dest.activities.find(a => a.id === entry.activityId)?.costPerPersonINR;

                return (
                  <div
                    key={entry.id}
                    className="group rounded-2xl border border-border bg-white p-4 sm:p-5 transition-all shadow-xs hover:border-brand/40 hover:shadow-md space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0 flex-1">
                        <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-brand-strong text-white font-black text-xs shrink-0 shadow-2xs">
                          #{stopNumber}
                        </div>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <h4 className="text-sm sm:text-base font-black text-ink">{entry.label}</h4>
                            <span className="rounded-md bg-surface-peach border border-border px-2 py-0.5 text-xs font-bold text-brand-strong uppercase tracking-wider">
                              Stop #{stopNumber}
                            </span>
                            {entry.isOptional && (
                              <span className="text-xs text-muted font-semibold">
                                (Optional)
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-muted mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                            <span className="inline-flex items-center gap-1 font-bold text-ink">
                              <Clock className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                              <span>{entry.startTime.slice(11)}–{entry.endTime.slice(11)} IST</span>
                            </span>
                            {actCost !== undefined && actCost > 0 && (
                              <span className="inline-flex items-center gap-1">
                                <Ticket className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                                <span>₹{actCost}/person</span>
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      {/* Stop Action Buttons */}
                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                        <Button
                          variant="secondary"
                          size="sm"
                          touchTarget="compact-44"
                          onClick={() => onOpenVisitEditorForActivity(entry)}
                          className="bg-surface-peach hover:bg-surface-peach-strong !px-2.5 !py-1 !border !border-border-strong shadow-2xs active:!translate-y-0"
                          title="Edit visit timing & duration"
                          leftIcon={<Pencil className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />}
                        >
                          Edit
                        </Button>

                        <Button
                          variant="secondary"
                          size="sm"
                          touchTarget="compact-44"
                          onClick={() => onOpenMoveModal(entry.activityId)}
                          className="!px-2.5 !py-1 text-brand-strong hover:bg-surface-peach !border !border-border-strong shadow-2xs active:!translate-y-0"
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
                            className="relative h-7 w-7 rounded-lg border border-verdict-blocker-border text-xs font-bold text-verdict-blocker hover:bg-verdict-blocker-bg transition-colors flex items-center justify-center cursor-pointer after:content-[''] after:absolute after:-inset-y-2 after:-left-1 after:-right-3 after:min-h-[44px] after:min-w-[44px]"
                            aria-label={`Remove ${entry.label}`}
                            title={`Remove ${entry.label}`}
                          >
                            <X className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              }

              // 2. LOCAL TRANSFER
              if (entry.category === 'TRANSFER') {
                const transferMins = Math.round(
                  (parseIST(entry.endTime) - parseIST(entry.startTime)) / 60000
                );
                const isAdjusted =
                  entry.activityId &&
                  currentInputs.transferAdjustments?.[entry.activityId] !== undefined;

                return (
                  <div
                    key={entry.id}
                    className="rounded-xl border border-border bg-surface-peach/60 p-3 text-xs transition-all shadow-2xs hover:border-brand/30 flex items-center justify-between gap-3"
                  >
                    <div className="flex items-start gap-2.5">
                      <TimelineCategoryIcon category={entry.category} isRestBuffer={entry.isRestBuffer} />
                      <div>
                        <div className="font-bold text-ink text-xs">
                          {entry.label}
                        </div>
                        <div className="text-xs text-muted mt-0.5 flex flex-wrap items-center gap-x-2">
                          <span className="inline-flex items-center gap-1">
                            <Timer className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                            <span><strong>{transferMins}m</strong> ({entry.startTime.slice(11)}–{entry.endTime.slice(11)} IST)</span>
                          </span>
                          <span>·</span>
                          <span className={isAdjusted ? 'text-brand-strong font-semibold' : 'text-muted'}>
                            {isAdjusted ? 'User planning allowance' : 'Corridor baseline estimate'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <Button
                      variant="secondary"
                      size="sm"
                      touchTarget="compact-44"
                      onClick={() => onOpenTransferModal(entry)}
                      className="!px-2.5 !py-1 hover:bg-surface-peach !border-b !border-border shrink-0 shadow-2xs active:!translate-y-0"
                      title="Review / Adjust local transfer allowance"
                    >
                      Review / Adjust
                    </Button>
                  </div>
                );
              }

              // 3. FREE TIME SLOT
              if (entry.category === 'FREE') {
                const freeMins = Math.round(
                  (parseIST(entry.endTime) - parseIST(entry.startTime)) / 60000
                );
                const isEvening = entry.startTime.slice(11) >= '18:15';

                return (
                  <div
                    key={entry.id}
                    className="rounded-xl border-2 border-dashed border-border-strong bg-surface-sage p-3.5 text-xs transition-all shadow-2xs hover:border-ink flex items-center justify-between gap-3"
                  >
                    <div className="flex items-start gap-2.5">
                      <TimelineCategoryIcon
                        category={entry.category}
                        isRestBuffer={entry.isRestBuffer}
                        isEvening={isEvening}
                      />
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h4 className="text-xs font-black text-ink">{entry.label}</h4>
                          <span className="rounded-md bg-white/80 border border-border px-1.5 py-0.5 text-xs font-semibold text-ink uppercase tracking-wider">
                            {isEvening ? 'Evening Leisure' : 'Daytime Free Time'}
                          </span>
                        </div>
                        <div className="flex items-start gap-1 text-xs text-muted mt-0.5">
                          <Clock className="mt-0.5 h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                          <span><strong>{entry.startTime.slice(11)}–{entry.endTime.slice(11)}</strong> IST ({freeMins}m available)</span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onOpenVisitEditorForFreeTime(entry)}
                      className="relative rounded-lg border border-border-strong bg-white hover:bg-surface-peach text-ink px-3 py-1.5 text-xs font-bold transition-all shadow-2xs shrink-0 flex items-center gap-1 cursor-pointer after:content-[''] after:absolute after:left-1/2 after:top-1/2 after:-translate-x-1/2 after:-translate-y-1/2 after:min-h-[44px] after:min-w-[44px] after:w-full after:h-full"
                      title="Use available free time to schedule a visit"
                    >
                      <Zap className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
                      <span>Use This Time</span>
                    </button>
                  </div>
                );
              }

              // 4. REST SLOTS
              if (entry.category === 'REST') {
                if (entry.isRestBuffer) {
                  const bufferMins = Math.round(
                    (parseIST(entry.endTime) - parseIST(entry.startTime)) / 60000
                  );
                  return (
                    <div
                      key={entry.id}
                      className="rounded-xl border border-dashed border-border-strong bg-surface-peach p-3 text-xs flex items-center justify-between"
                    >
                      <div className="flex items-start gap-2.5">
                        <TimelineCategoryIcon category={entry.category} isRestBuffer={entry.isRestBuffer} />
                        <div>
                          <strong className="text-ink font-bold">{entry.label}</strong>
                          <span className="block text-xs text-muted">
                            {entry.startTime.slice(11)}–{entry.endTime.slice(11)} IST ({bufferMins}m reserved)
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onRemoveCustomActivity(entry.activityId!)}
                        className="relative h-6 w-6 rounded-md border border-verdict-blocker-border text-xs font-bold text-verdict-blocker hover:bg-verdict-blocker-bg flex items-center justify-center cursor-pointer after:content-[''] after:absolute after:-inset-y-2.5 after:-left-1 after:-right-3 after:min-h-[44px] after:min-w-[44px]"
                        aria-label={`Remove rest buffer: ${entry.label}`}
                        title={`Remove rest buffer: ${entry.label}`}
                      >
                        <X className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
                      </button>
                    </div>
                  );
                }

                return (
                  <div
                    key={entry.id}
                    className="rounded-xl border border-border bg-surface-peach p-3 text-xs flex items-center justify-between"
                  >
                    <div className="flex items-start gap-2.5">
                      <TimelineCategoryIcon category={entry.category} isRestBuffer={entry.isRestBuffer} />
                      <div>
                        <strong className="text-ink font-bold">{entry.label}</strong>
                        <span className="block text-xs text-muted">
                          {entry.startTime.slice(11)}–{entry.endTime.slice(11)} IST (Night Anchor)
                        </span>
                      </div>
                    </div>
                    <span className="text-xs font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-white text-ink border border-border">
                      Overnight Stay
                    </span>
                  </div>
                );
              }

              // 5. MILESTONE DRIVES, PITSTOPS & MEALS
              return (
                <div
                  key={entry.id}
                  className="rounded-xl border border-border bg-white p-3 text-xs flex items-center justify-between text-ink"
                >
                  <div className="flex items-start gap-2.5">
                    <TimelineCategoryIcon category={entry.category} isRestBuffer={entry.isRestBuffer} />
                    <div>
                      <strong className="text-ink font-bold">{entry.label}</strong>
                      <span className="block text-xs text-muted">
                        {entry.startTime.slice(11)}–{entry.endTime.slice(11)} IST
                      </span>
                    </div>
                  </div>
                  <span className="text-xs font-bold uppercase tracking-wider px-1.5 py-0.5 rounded bg-surface-peach text-muted">
                    {entry.category}
                  </span>
                </div>
              );
            });
          })()}
        </div>
      )}
    </>
  );
}
