import { useState, useMemo } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import {
  Map,
  RotateCcw,
  TriangleAlert,
  X,
} from 'lucide-react';
import type { Dispatch, SetStateAction } from 'react';
import type { CustomPlannedActivity, Destination, UserConstraints, TimetableEntry } from '../types';
import { getDestination } from '../data/destinations';
import { getDestinationGuide } from '../data/destinationGuides';
import { getCompatiblePitstops } from '../data/pitstops';
import { evaluateFeasibility, parseIST } from '../engine/scheduler';
import { evaluateActivityMove, getMoveCandidates, getInsertionSlotsForDay } from '../engine/moveActivity';
import {
  getTransferDetails,
  evaluateTransferAdjustment,
  evaluateVisitScheduling,
  type VisitSchedulingPreview,
} from '../engine/timelineEditing';
import TripMap from '../components/TripMap';
import ProgressBar from '../components/ProgressBar';
import {
  buildShareableParams,
  parseShareableTrip,
  type ParseTripResult,
} from '../utils/tripShare';
import TactileButton from '../components/ui/TactileButton';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import DestinationGuideModal from '../components/DestinationGuideModal';
import TripHeader from '../components/trip/TripHeader';
import TripVerdictBanner from '../components/trip/TripVerdictBanner';
import TripTimelineDayList from '../components/trip/TripTimelineDayList';
import TripAddPlacePanel from '../components/trip/TripAddPlacePanel';
import TripPitstopsAndDriveDrawers from '../components/trip/TripPitstopsAndDriveDrawers';

type Props = { inputs: UserConstraints; setInputs: Dispatch<SetStateAction<UserConstraints>> };

interface WhatChangedNotice {
  message: string;
  timestamp: number;
}

type ValidParsedTrip = Extract<ParseTripResult, { valid: true }>;

interface WorkspaceProps extends Props {
  dest: Destination;
  parsedTrip: ValidParsedTrip | null;
}

/**
 * Route wrapper. Every hook here runs before any early return (Rules of Hooks), and the
 * workspace below is keyed on the URL so its state is re-initialised whenever the trip link changes.
 */
export default function ScheduleScreen({ inputs, setInputs }: Props) {
  const { id } = useParams();
  const [searchParams] = useSearchParams();

  // Parse shareable URL query parameters if present
  const parsedTrip = useMemo(() => {
    if (!searchParams || searchParams.toString().length === 0) return null;
    return parseShareableTrip(searchParams, id ?? '');
  }, [searchParams, id]);

  // Defensive fallback: If URL parameters were provided but corrupted/invalid, render friendly error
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

  return (
    <ScheduleWorkspace
      key={`${dest.id}?${searchParams.toString()}`}
      inputs={inputs}
      setInputs={setInputs}
      dest={dest}
      parsedTrip={parsedTrip}
    />
  );
}

function ScheduleWorkspace({ inputs, setInputs, dest, parsedTrip }: WorkspaceProps) {
  const nav = useNavigate();

  // Active day tab (1 to N)
  const [activeDay, setActiveDay] = useState<number>(1);
  const [activeTab, setActiveTab] = useState<'schedule' | 'places'>('schedule');
  const [showMobileMap, setShowMobileMap] = useState<boolean>(false);
  const [activeGuideId, setActiveGuideId] = useState<string | null>(null);

  // Active inputs: Reconstructed from URL if valid share link opened; otherwise use props from planning flow
  const isGuestView = Boolean(parsedTrip?.valid && parsedTrip.data.isGuestView);
  const initialInputs = parsedTrip?.valid ? parsedTrip.data.inputs : inputs;
  const [currentInputs, setCurrentInputs] = useState<UserConstraints>(initialInputs);

  // Re-evaluate feasibility dynamically using deterministic scheduling engine
  const r = evaluateFeasibility(dest, currentInputs);

  // Progressive disclosure toggle states
  const selectedPitstopIds = currentInputs.selectedPitstopIds ?? [];
  const [isPitstopsOpen, setIsPitstopsOpen] = useState<boolean>(selectedPitstopIds.length > 0);
  const [isDelayScenarioOpen, setIsDelayScenarioOpen] = useState<boolean>(
    (currentInputs.drivingAdjustmentMinutes ?? 0) !== 0
  );

  // Pitstop dietary filter: 'all' | 'veg' | 'non-veg'
  const [dietaryFilter, setDietaryFilter] = useState<'all' | 'veg' | 'non-veg'>('all');

  // History stack for Transactional Undo
  const [historyStack, setHistoryStack] = useState<UserConstraints[]>([]);
  const [whatChangedNotice, setWhatChangedNotice] = useState<WhatChangedNotice | null>(null);

  // Move Activity Modal State
  const [isMoveModalOpen, setIsMoveModalOpen] = useState<boolean>(false);
  const [selectedMoveActivityId, setSelectedMoveActivityId] = useState<string>('');
  const [moveTargetDay, setMoveTargetDay] = useState<number>(2);
  const [moveTargetPosition, setMoveTargetPosition] = useState<number>(0);

  // Local Transfer Adjustment Modal State
  const [isTransferModalOpen, setIsTransferModalOpen] = useState<boolean>(false);
  const [selectedTransferEntry, setSelectedTransferEntry] = useState<TimetableEntry | null>(null);
  const [transferMinutesInput, setTransferMinutesInput] = useState<number>(30);

  // Traveler-Controlled Visit Scheduling Editor State ("Use This Time")
  const [isVisitEditorOpen, setIsVisitEditorOpen] = useState<boolean>(false);
  const [editorMode, setEditorMode] = useState<'schedule_free' | 'edit_visit'>('schedule_free');
  const [editorTargetDay, setEditorTargetDay] = useState<number>(1);
  const [editorActivityType, setEditorActivityType] = useState<'curated' | 'custom' | 'buffer'>('custom');
  const [editorActivityId, setEditorActivityId] = useState<string>('');
  const [editorCustomId, setEditorCustomId] = useState<string | undefined>(undefined);
  const [editorName, setEditorName] = useState<string>('');
  const [editorVisitStartTime, setEditorVisitStartTime] = useState<string>('15:00');
  const [editorDurationMinutes, setEditorDurationMinutes] = useState<number>(45);
  const [editorTransferMinutes, setEditorTransferMinutes] = useState<number>(15);
  const [editorCostPerPerson, setEditorCostPerPerson] = useState<number>(0);
  const [selectedFreeWindowInfo, setSelectedFreeWindowInfo] = useState<{ start: string; end: string; mins: number } | null>(null);

  // Add Custom Place Form State
  const [customPlaceName, setCustomPlaceName] = useState('');
  const [customPlaceCategory, setCustomPlaceCategory] = useState<'sightseeing' | 'food' | 'nature' | 'relaxation'>('sightseeing');
  const [customPlaceDuration, setCustomPlaceDuration] = useState<number>(45);
  const customPlaceCost = 0;
  const [customPlaceTransfer, setCustomPlaceTransfer] = useState<number>(15);

  // Available days dynamically extracted from timeline entries
  const availableDays = useMemo(() => {
    const days = Array.from(new Set(r.timeline.map(t => t.day))).sort((a, b) => a - b);
    return days.length > 0 ? days : [1];
  }, [r.timeline]);

  const currentActiveDay = availableDays.includes(activeDay) ? activeDay : availableDays[0] || 1;

  const compatibleStops = getCompatiblePitstops(dest.id);

  // Filter highway pitstops by dietary preference
  const filteredStops = useMemo(() => {
    if (dietaryFilter === 'all') return compatibleStops;
    return compatibleStops.filter(s => {
      const tag = s.dietary ?? (s.categoryLabel.toLowerCase().includes('veg') ? 'veg' : 'multi');
      if (dietaryFilter === 'veg') return tag === 'veg';
      if (dietaryFilter === 'non-veg') return tag === 'non-veg' || tag === 'multi';
      return true;
    });
  }, [compatibleStops, dietaryFilter]);

  // Transactional state modifier: pushes current snapshot to history stack
  const recordHistory = (newConstraints: UserConstraints, message: string) => {
    if (isGuestView) return;
    setHistoryStack(prev => [...prev, currentInputs]);
    setCurrentInputs(newConstraints);
    setInputs(newConstraints);
    setWhatChangedNotice({
      message,
      timestamp: Date.now(),
    });
  };

  // Undo handler
  const handleUndo = () => {
    if (isGuestView) return;
    if (historyStack.length === 0) return;
    const previous = historyStack[historyStack.length - 1];
    setHistoryStack(prev => prev.slice(0, -1));
    setCurrentInputs(previous);
    setInputs(previous);
    setWhatChangedNotice({
      message: 'Action undone. Schedule restored to previous state.',
      timestamp: Date.now(),
    });
  };

  const updateInputs = (updater: (prev: UserConstraints) => UserConstraints, changeMessage?: string) => {
    const next = updater(currentInputs);
    recordHistory(next, changeMessage || 'Schedule updated.');
  };

  // Pitstop toggle
  const togglePitstop = (pitstopId: string) => {
    const current = currentInputs.selectedPitstopIds ?? [];
    const isAdding = !current.includes(pitstopId);
    const next = isAdding
      ? [...current, pitstopId]
      : current.filter(s => s !== pitstopId);

    const stopName = compatibleStops.find(s => s.id === pitstopId)?.name || 'Highway Pitstop';
    updateInputs(
      prev => ({ ...prev, selectedPitstopIds: next }),
      isAdding ? `Added pitstop "${stopName}".` : `Removed pitstop "${stopName}".`
    );
  };

  // Activity enable/disable toggle
  const toggleActivity = (activityId: string) => {
    const current = currentInputs.disabledActivityIds ?? [];
    const isDisabling = !current.includes(activityId);
    const next = isDisabling
      ? [...current, activityId]
      : current.filter(id => id !== activityId);

    const actName = dest.activities.find(a => a.id === activityId)?.name || 'Stop';
    updateInputs(
      prev => ({ ...prev, disabledActivityIds: next }),
      isDisabling ? `Removed stop "${actName}".` : `Restored stop "${actName}".`
    );
  };

  // Extra travel allowance (delay simulation)
  const setDrivingAdjustment = (minutes: number) => {
    const next = Math.max(-60, Math.min(120, minutes));
    updateInputs(
      prev => ({ ...prev, drivingAdjustmentMinutes: next }),
      `Updated travel allowance to ${next > 0 ? `+${next}m` : `${next}m`}.`
    );
  };

  // 1. MOVE ACTIVITY ENGINE INTEGRATION
  const moveCandidates = useMemo(() => {
    return getMoveCandidates(dest, currentInputs, r);
  }, [dest, currentInputs, r]);

  const insertionSlots = useMemo(() => {
    return getInsertionSlotsForDay(dest, currentInputs, moveTargetDay);
  }, [dest, currentInputs, moveTargetDay]);

  const movePreview = useMemo(() => {
    if (!selectedMoveActivityId) return null;
    return evaluateActivityMove(
      dest,
      currentInputs,
      selectedMoveActivityId,
      moveTargetDay,
      moveTargetPosition
    );
  }, [dest, currentInputs, selectedMoveActivityId, moveTargetDay, moveTargetPosition]);

  const handleOpenMoveModal = (actId?: string) => {
    const candidateId = actId || moveCandidates[0]?.activityId || dest.activities[0]?.id || '';
    setSelectedMoveActivityId(candidateId);
    setMoveTargetDay(currentActiveDay === 1 ? 2 : 1);
    setMoveTargetPosition(0);
    setIsMoveModalOpen(true);
  };

  const handleConfirmMove = () => {
    if (!movePreview || !movePreview.isValid) return;
    const deltaMsg = movePreview.deltas.marginDeltaMinutes !== 0
      ? ` (Return margin: ${movePreview.after.returnMarginMinutes >= 0 ? '+' : ''}${movePreview.after.returnMarginMinutes}m)`
      : ` (Return margin unchanged at +${movePreview.after.returnMarginMinutes}m)`;

    recordHistory(
      movePreview.proposedConstraints,
      `Moved "${movePreview.activityName}" to Day ${moveTargetDay} (${movePreview.after.activityStartTime}–${movePreview.after.activityEndTime} IST).${deltaMsg}`
    );
    setIsMoveModalOpen(false);
  };

  // 2. LOCAL TRANSFER ADJUSTMENT ENGINE INTEGRATION
  const transferDetails = useMemo(() => {
    if (!selectedTransferEntry) return null;
    return getTransferDetails(selectedTransferEntry, r.timeline, dest, currentInputs);
  }, [selectedTransferEntry, r.timeline, dest, currentInputs]);

  const transferPreview = useMemo(() => {
    if (!selectedTransferEntry || !selectedTransferEntry.activityId) return null;
    return evaluateTransferAdjustment(
      selectedTransferEntry.activityId,
      transferMinutesInput,
      dest,
      currentInputs
    );
  }, [selectedTransferEntry, transferMinutesInput, dest, currentInputs]);

  const handleOpenTransferModal = (entry: TimetableEntry) => {
    setSelectedTransferEntry(entry);
    const details = getTransferDetails(entry, r.timeline, dest, currentInputs);
    setTransferMinutesInput(details?.currentDurationMinutes ?? 30);
    setIsTransferModalOpen(true);
  };

  const handleConfirmTransferAdjustment = () => {
    if (!transferPreview || !transferPreview.isValid) return;
    const destName = transferDetails?.destinationLabel || 'stop';
    recordHistory(
      transferPreview.proposedConstraints,
      `Adjusted transfer to "${destName}" to ${transferPreview.proposedDurationMinutes}m. Return margin: ${transferPreview.after.returnMarginMinutes >= 0 ? '+' : ''}${transferPreview.after.returnMarginMinutes}m.`
    );
    setIsTransferModalOpen(false);
    setSelectedTransferEntry(null);
  };

  // 3. VISIT SCHEDULING ENGINE INTEGRATION ("Use This Time")
  const visitSchedulingPreview: VisitSchedulingPreview | null = useMemo(() => {
    if (!isVisitEditorOpen) return null;
    const isBuffer = editorActivityType === 'buffer';
    const isCurated = editorActivityType === 'curated';
    const catalogAct = isCurated ? dest.activities.find(a => a.id === editorActivityId) : undefined;
    const displayName = isCurated
      ? catalogAct?.name || editorActivityId
      : editorName.trim() || (isBuffer ? 'Personal Rest Buffer' : 'Custom Stop');

    return evaluateVisitScheduling(
      {
        activityId: isCurated ? editorActivityId : undefined,
        customId: editorCustomId,
        name: displayName,
        day: editorTargetDay,
        visitStartTime: editorVisitStartTime,
        durationMinutes: editorDurationMinutes,
        transferMinutes: isBuffer ? 0 : editorTransferMinutes,
        costPerPersonINR: editorCostPerPerson,
        openTime: catalogAct?.openTime,
        closeTime: catalogAct?.closeTime,
        lastEntryTime: catalogAct?.lastEntryTime,
        isRestBuffer: isBuffer,
      },
      dest,
      currentInputs
    );
  }, [
    isVisitEditorOpen,
    editorActivityType,
    editorActivityId,
    editorCustomId,
    editorName,
    editorTargetDay,
    editorVisitStartTime,
    editorDurationMinutes,
    editorTransferMinutes,
    editorCostPerPerson,
    dest,
    currentInputs,
  ]);

  const handleOpenVisitEditorForFreeTime = (entry: TimetableEntry) => {
    const startEpoch = parseIST(entry.startTime);
    // Exact slot start preservation
    const exactSlotStart = entry.startTime.slice(11, 16);
    setSelectedFreeWindowInfo({
      start: exactSlotStart,
      end: entry.endTime.slice(11, 16),
      mins: Math.round((parseIST(entry.endTime) - startEpoch) / 60000),
    });
    setEditorMode('schedule_free');
    setEditorTargetDay(entry.day);
    setEditorActivityType('custom');
    setEditorActivityId(dest.activities[0]?.id || '');
    setEditorCustomId(undefined);
    setEditorName('');
    setEditorVisitStartTime(exactSlotStart);
    setEditorDurationMinutes(Math.min(45, Math.round((parseIST(entry.endTime) - startEpoch) / 60000)));
    setEditorTransferMinutes(15);
    setEditorCostPerPerson(0);
    setIsVisitEditorOpen(true);
  };

  const handleOpenVisitEditorForActivity = (entry: TimetableEntry) => {
    setEditorMode('edit_visit');
    setEditorTargetDay(entry.day);
    setSelectedFreeWindowInfo(null);

    if (entry.isCustom) {
      setEditorActivityType(entry.isRestBuffer ? 'buffer' : 'custom');
      setEditorCustomId(entry.activityId);
      setEditorActivityId('');
      setEditorName(entry.label);
    } else {
      setEditorActivityType('curated');
      setEditorActivityId(entry.activityId!);
      setEditorCustomId(undefined);
      setEditorName(entry.label);
    }

    setEditorVisitStartTime(entry.startTime.slice(11, 16));
    setEditorDurationMinutes(
      Math.round((parseIST(entry.endTime) - parseIST(entry.startTime)) / 60000)
    );

    const transferEntry = r.timeline.find(
      t => t.activityId === entry.activityId && t.category === 'TRANSFER'
    );
    const transMins = transferEntry
      ? Math.round((parseIST(transferEntry.endTime) - parseIST(transferEntry.startTime)) / 60000)
      : currentInputs.transferAdjustments?.[entry.activityId!] ?? 15;
    setEditorTransferMinutes(transMins);

    setIsVisitEditorOpen(true);
  };

  const handleConfirmVisitScheduling = () => {
    if (!visitSchedulingPreview || !visitSchedulingPreview.isValid) return;
    const actName = visitSchedulingPreview.details.activityName;
    const timeStr = visitSchedulingPreview.details.visitStartTime.slice(11);
    const dayNum = visitSchedulingPreview.details.day;

    const actionText =
      editorMode === 'edit_visit'
        ? `Updated visit timing for "${actName}" to ${timeStr} on Day ${dayNum}.`
        : `Scheduled "${actName}" at ${timeStr} on Day ${dayNum} (${visitSchedulingPreview.params.durationMinutes}m visit).`;

    recordHistory(visitSchedulingPreview.proposedConstraints, actionText);
    setIsVisitEditorOpen(false);
  };

  // 4. ADD CUSTOM SPOT DIRECTLY
  const handleAddCustomSpot = (e: React.FormEvent) => {
    e.preventDefault();
    const name = customPlaceName.trim();
    if (!name) return;

    const newId = `custom_${Date.now()}`;
    const newActivity: CustomPlannedActivity = {
      id: newId,
      name,
      day: currentActiveDay,
      durationMinutes: customPlaceDuration,
      costPerPersonINR: customPlaceCost,
    };

    updateInputs(
      prev => ({
        ...prev,
        customActivities: [...(prev.customActivities ?? []), newActivity],
        transferAdjustments: {
          ...(prev.transferAdjustments ?? {}),
          [newId]: customPlaceTransfer,
        },
      }),
      `Added custom stop "${name}" to Day ${currentActiveDay}.`
    );

    setCustomPlaceName('');
    setActiveTab('schedule');
  };

  const handleRemoveCustomActivity = (customId: string) => {
    updateInputs(
      prev => ({
        ...prev,
        customActivities: (prev.customActivities ?? []).filter(a => a.id !== customId),
      }),
      'Removed custom stop.'
    );
  };

  const isComfortable = r.rating === 'Comfortable';
  const isTight = r.rating === 'Tight';
  const activeBlockers = r.violations.filter(v => v.severity === 'BLOCKER');
  const hasBlocker = activeBlockers.length > 0;

  const goToReviewScreen = () => {
    const params = buildShareableParams(dest.id, currentInputs);
    // Carry explicit invitation context to the RSVP screen; normal planning stays editable.
    if (isGuestView) params.set('guest', '1');
    nav(`/review/${dest.id}?${params.toString()}`);
  };

  const handleEditOwnCopy = () => {
    const params = buildShareableParams(dest.id, currentInputs);
    // Make an independent editable copy, not another guest invitation.
    params.delete('guest');
    params.delete('org');
    const editableInputs = { ...currentInputs, organizerName: '' };
    setCurrentInputs(editableInputs);
    setInputs(editableInputs);
    nav(`/schedule/${dest.id}?${params.toString()}`);
  };

  return (
    <section className="relative space-y-5 w-full min-w-0">
      {/* 4-part segmented progress meter */}
      <ProgressBar currentStep={3} />

      <TripHeader
        dest={dest}
        departureDateTime={currentInputs.departureDateTime}
        returnDeadlineDateTime={currentInputs.returnDeadlineDateTime}
        partySize={currentInputs.partySize}
        pace={currentInputs.pace}
        isGuestView={isGuestView}
        onReview={goToReviewScreen}
      />

      {/* Persistent "What Changed?" Transactional Notification with Undo */}
      {whatChangedNotice && (
        <div className="rounded-2xl border border-border bg-white p-3.5 sm:p-4 shadow-sm flex items-start justify-between gap-3 animate-in fade-in duration-200">
          <div className="flex items-start gap-2.5 min-w-0">
            <span className="mt-1.5 h-2 w-2 rounded-full bg-sage-strong shrink-0" />
            <p className="text-xs sm:text-sm font-semibold text-ink leading-snug">
              {whatChangedNotice.message}
            </p>
          </div>
          <button
            type="button"
            onClick={handleUndo}
            disabled={historyStack.length === 0}
            className="relative flex items-center gap-1.5 rounded-xl bg-surface-peach border border-border-strong hover:bg-surface-peach-strong px-3 py-1.5 text-xs font-black text-brand-strong transition-colors shrink-0 shadow-2xs cursor-pointer after:content-[''] after:absolute after:-inset-y-2 after:inset-x-0 after:min-h-[44px]"
          >
            <RotateCcw className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
            <span>Undo</span>
          </button>
        </div>
      )}

      <TripVerdictBanner
        result={r}
        returnDeadlineDateTime={currentInputs.returnDeadlineDateTime}
        isComfortable={isComfortable}
        isTight={isTight}
        hasBlocker={hasBlocker}
        activeBlockersCount={activeBlockers.length}
        firstBlockerMessage={activeBlockers[0]?.message}
        isGuestView={isGuestView}
        onOpenMoveModal={() => handleOpenMoveModal()}
        onReview={goToReviewScreen}
        onEditOwnCopy={handleEditOwnCopy}
      />

      {/* Road & Operating Advisories Banner (if night curfew active) */}
      {dest.routeRestriction && (
        <div className="rounded-xl border border-verdict-tight-border bg-verdict-tight-bg p-3 text-xs text-verdict-tight flex items-start gap-2">
          <TriangleAlert className="h-4 w-4 shrink-0 mt-0.5" strokeWidth={1.75} aria-hidden="true" />
          <p className="leading-relaxed">
            <strong>Night Curfew in Effect:</strong> {dest.routeRestriction.name} gates close between {dest.routeRestriction.startTime} and {dest.routeRestriction.endTime}. Transit through the reserve must clear before 21:00.
          </p>
        </div>
      )}

      {/* Mobile Map Toggle Button (Collapsible) */}
      <div className="lg:hidden flex items-center justify-between bg-white border border-border p-2.5 rounded-2xl shadow-2xs">
        <span className="text-xs font-bold text-ink flex items-center gap-1.5">
          <Map className="h-4 w-4 shrink-0 text-brand-strong" strokeWidth={1.75} aria-hidden="true" />
          <span>Corridor Map & Stops</span>
        </span>
        <Button
          variant="secondary"
          size="sm"
          touchTarget="compact-44"
          onClick={() => setShowMobileMap(!showMobileMap)}
          className="bg-surface-peach hover:bg-surface-peach-strong text-brand-strong !border !border-border-strong shadow-2xs active:!translate-y-0"
          leftIcon={
            showMobileMap ? (
              <X className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden="true" />
            ) : (
              <Map className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} aria-hidden="true" />
            )
          }
        >
          {showMobileMap ? 'Hide Map' : 'Show Map'}
        </Button>
      </div>

      {/* Mobile Map View (Collapsible) */}
      {showMobileMap && (
        <div className="lg:hidden rounded-2xl border border-border overflow-hidden shadow-sm animate-in fade-in duration-200">
          <TripMap
            destination={dest}
            inputs={currentInputs}
            result={r}
            onTogglePitstop={isGuestView ? undefined : togglePitstop}
          />
        </div>
      )}

      {isGuestView && (
        <nav aria-label="Preview itinerary days" className="flex flex-wrap gap-2">
          {availableDays.map(day => (
            <button
              key={day}
              type="button"
              onClick={() => { setActiveDay(day); setActiveTab('schedule'); }}
              aria-current={currentActiveDay === day ? 'page' : undefined}
              className={`min-h-[44px] rounded-xl border px-4 py-2 text-sm font-semibold ${currentActiveDay === day ? 'border-brand bg-surface-peach text-ink' : 'border-border bg-white text-ink'}`}
            >
              Day {day}
            </button>
          ))}
        </nav>
      )}

      {/* Connected 2-Column Desktop Workspace (Left: Timeline & Tools, Right: Sticky Map) */}
      <div className="grid grid-cols-12 gap-6 items-start">
        {/* Left Column (7 of 12 cols): Timeline, Tabs & Editing Tools */}
        <fieldset disabled={isGuestView} className="col-span-12 lg:col-span-7 min-w-0 space-y-5 border-0 p-0">
          <TripTimelineDayList
            dest={dest}
            currentInputs={currentInputs}
            result={r}
            availableDays={availableDays}
            activeDay={activeDay}
            currentActiveDay={currentActiveDay}
            activeTab={activeTab}
            onSelectDay={setActiveDay}
            onSelectTab={setActiveTab}
            onOpenVisitEditorForActivity={handleOpenVisitEditorForActivity}
            onOpenVisitEditorForFreeTime={handleOpenVisitEditorForFreeTime}
            onOpenMoveModal={handleOpenMoveModal}
            onRemoveCustomActivity={handleRemoveCustomActivity}
            onToggleActivity={toggleActivity}
            onOpenTransferModal={handleOpenTransferModal}
          />

          {/* TAB 2: Add Place or Custom Spot View */}
          {activeTab === 'places' && (
            <TripAddPlacePanel
              currentActiveDay={currentActiveDay}
              customPlaceName={customPlaceName}
              setCustomPlaceName={setCustomPlaceName}
              customPlaceCategory={customPlaceCategory}
              setCustomPlaceCategory={setCustomPlaceCategory}
              customPlaceDuration={customPlaceDuration}
              setCustomPlaceDuration={setCustomPlaceDuration}
              customPlaceTransfer={customPlaceTransfer}
              setCustomPlaceTransfer={setCustomPlaceTransfer}
              onSubmit={handleAddCustomSpot}
              onClose={() => setActiveTab('schedule')}
            />
          )}

          <TripPitstopsAndDriveDrawers
            dest={dest}
            filteredStops={filteredStops}
            selectedPitstopIds={currentInputs.selectedPitstopIds ?? []}
            isPitstopsOpen={isPitstopsOpen}
            setIsPitstopsOpen={setIsPitstopsOpen}
            dietaryFilter={dietaryFilter}
            setDietaryFilter={setDietaryFilter}
            togglePitstop={togglePitstop}
            isDelayScenarioOpen={isDelayScenarioOpen}
            setIsDelayScenarioOpen={setIsDelayScenarioOpen}
            drivingAdjustmentMinutes={currentInputs.drivingAdjustmentMinutes ?? 0}
            setDrivingAdjustment={setDrivingAdjustment}
          />

          {/* Primary Footer Navigation CTA */}
          <div className="pt-2">
            <TactileButton
              variant="primary"
              size="lg"
              fullWidth
              onClick={goToReviewScreen}
              className="text-base font-black shadow-md"
            >
              Review Trip & Cost Sharing →
            </TactileButton>
          </div>
        </fieldset>

        {/* Right Column (5 of 12 cols): Sticky Connected Leaflet Map */}
        <div className="hidden lg:block col-span-5 sticky top-24 space-y-3 self-start">
          <div className="rounded-2xl sm:rounded-3xl border border-border bg-white overflow-hidden shadow-sm">
            <TripMap
              destination={dest}
              inputs={currentInputs}
              result={r}
              onTogglePitstop={isGuestView ? undefined : togglePitstop}
            />
          </div>

          <div className="rounded-xl border border-border bg-surface-peach p-3 text-xs leading-relaxed text-muted space-y-1">
            <strong className="text-ink block">Interactive Map & Waypoint Routing</strong>
            <p>
              Shows verified OpenStreetMap corridor routing from MG Road, Bengaluru with stops and pitstops plotted at exact geographic coordinates.
            </p>
          </div>
        </div>
      </div>

      {/* ===================== MODALS ===================== */}

      {/* 1. MOVE ACTIVITY MODAL ("Make This Trip Fit") */}
      <Modal
        open={!isGuestView && isMoveModalOpen}
        onClose={() => setIsMoveModalOpen(false)}
        eyebrow="Make This Trip Fit · Schedule Adjustment"
        title="Move an Activity Between Days"
        closeLabel="Close move activity dialog"
        maxWidth="2xl"
        initialFocus="cancel"
        footer={
          <div className="flex justify-end gap-2">
            <TactileButton
              variant="secondary"
              size="sm"
              onClick={() => setIsMoveModalOpen(false)}
            >
              Cancel
            </TactileButton>
            <TactileButton
              variant="primary"
              size="sm"
              disabled={!movePreview || !movePreview.isValid}
              onClick={handleConfirmMove}
            >
              Confirm & Apply Move →
            </TactileButton>
          </div>
        }
      >
        <div className="space-y-4 text-xs">
          <p className="text-xs leading-relaxed text-muted -mt-1">
            Simulate proposed activity insertion against opening hours, transfers, and your return deadline.
          </p>
              {/* Activity Selection */}
              <div>
                <label className="block text-xs font-bold text-muted mb-1.5 uppercase tracking-wider">
                  1. Choose Activity to Move
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {moveCandidates.map(cand => (
                    <button
                      key={cand.activityId}
                      type="button"
                      onClick={() => setSelectedMoveActivityId(cand.activityId)}
                      className={`rounded-xl border p-3 text-left transition-all cursor-pointer ${
                        selectedMoveActivityId === cand.activityId
                          ? 'border-brand bg-surface-peach ring-1 ring-brand'
                          : 'border-border bg-white hover:bg-surface-peach/60'
                      }`}
                    >
                      <strong className="font-bold text-ink block">{cand.name}</strong>
                      <span className="text-xs text-muted block mt-0.5">
                        Currently: Day {cand.currentDay} ({cand.durationMinutes}m duration)
                      </span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Target Day Selection */}
              <div>
                <label className="block text-xs font-bold text-muted mb-1.5 uppercase tracking-wider">
                  2. Target Day
                </label>
                <div className="flex gap-2">
                  {availableDays.map(dNum => (
                    <button
                      key={dNum}
                      type="button"
                      onClick={() => {
                        setMoveTargetDay(dNum);
                        setMoveTargetPosition(0);
                      }}
                      className={`min-h-[44px] flex-1 rounded-xl py-2 px-3 text-xs font-bold cursor-pointer transition-all ${
                        moveTargetDay === dNum
                          ? 'bg-brand-strong text-white shadow-xs'
                          : 'bg-surface-peach text-muted border border-border hover:text-ink'
                      }`}
                    >
                      Day {dNum}
                    </button>
                  ))}
                </div>
              </div>

              {/* Insertion Position */}
              <div>
                <label className="block text-xs font-bold text-muted mb-1.5 uppercase tracking-wider">
                  3. Insertion Position in Day {moveTargetDay}
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  {insertionSlots.map(slot => (
                    <button
                      key={slot.position}
                      type="button"
                      onClick={() => setMoveTargetPosition(slot.position)}
                      className={`min-h-[44px] rounded-xl border p-2.5 text-center text-xs font-bold transition-all cursor-pointer ${
                        moveTargetPosition === slot.position
                          ? 'border-brand bg-surface-peach text-brand-strong ring-1 ring-brand'
                          : 'border-border-strong bg-white text-muted hover:bg-surface-peach'
                      }`}
                    >
                      {slot.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Live Before / After Preview */}
              {movePreview && (
                <div className="rounded-xl border border-border bg-surface-peach p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-ink">Engine Feasibility Verdict:</span>
                    <span
                      className={`rounded-md px-2 py-0.5 text-xs font-black ${
                        movePreview.isValid
                          ? 'bg-verdict-comfortable-bg text-verdict-comfortable'
                          : 'bg-verdict-blocker-bg text-verdict-blocker'
                      }`}
                    >
                      {movePreview.resolutionLabel}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="bg-white p-2.5 rounded-lg border border-border">
                      <span className="text-muted block text-xs">Previous Home Arrival:</span>
                      <strong>{movePreview.before.homeArrival}</strong>
                      <span className="text-muted block mt-0.5">
                        Margin: {movePreview.before.returnMarginMinutes >= 0 ? '+' : ''}{movePreview.before.returnMarginMinutes}m
                      </span>
                    </div>

                    <div className="bg-white p-2.5 rounded-lg border border-border">
                      <span className="text-muted block text-xs">Proposed Home Arrival:</span>
                      <strong>{movePreview.after.homeArrival}</strong>
                      <span className="text-brand-strong block mt-0.5 font-bold">
                        Margin: {movePreview.after.returnMarginMinutes >= 0 ? '+' : ''}{movePreview.after.returnMarginMinutes}m
                      </span>
                    </div>
                  </div>

                  {(movePreview.validationError || movePreview.deltas.newConflicts.length > 0) && (
                    <div className="rounded-lg bg-verdict-blocker-bg border border-verdict-blocker-border p-2 text-xs leading-relaxed text-verdict-blocker space-y-0.5">
                      {movePreview.validationError && <div>• {movePreview.validationError}</div>}
                      {movePreview.deltas.newConflicts.map((c, idx) => (
                        <div key={idx}>• {c}</div>
                      ))}
                    </div>
                  )}
                </div>
              )}
        </div>
      </Modal>

      {/* 2. VISIT SCHEDULING MODAL ("Use This Time") */}
      <Modal
        open={!isGuestView && isVisitEditorOpen}
        onClose={() => setIsVisitEditorOpen(false)}
        eyebrow={editorMode === 'edit_visit' ? 'Edit Scheduled Stop' : 'Use Free Time Window'}
        title={editorMode === 'edit_visit' ? 'Adjust Stop Timing' : 'Schedule Activity or Buffer'}
        closeLabel="Close dialog"
        maxWidth="lg"
        initialFocus="cancel"
        footer={
          <div className="flex justify-end gap-2">
            <TactileButton
              variant="secondary"
              size="sm"
              onClick={() => setIsVisitEditorOpen(false)}
            >
              Cancel
            </TactileButton>
            <TactileButton
              variant="primary"
              size="sm"
              disabled={!visitSchedulingPreview || !visitSchedulingPreview.isValid}
              onClick={handleConfirmVisitScheduling}
            >
              Confirm & Apply →
            </TactileButton>
          </div>
        }
      >
        <div className="space-y-3.5 text-xs">
              {/* Free Window Info */}
              {selectedFreeWindowInfo && (
                <div className="rounded-xl bg-surface-peach p-3 border border-border text-xs text-ink flex justify-between items-center">
                  <span>Selected Free Window:</span>
                  <strong>{selectedFreeWindowInfo.start}–{selectedFreeWindowInfo.end} IST ({selectedFreeWindowInfo.mins}m available)</strong>
                </div>
              )}

              {/* Activity Type Selector */}
              <div>
                <label className="block text-xs font-bold text-muted mb-1">Type</label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setEditorActivityType('custom')}
                    className={`min-h-[44px] rounded-xl py-2 px-2 text-center font-bold text-xs cursor-pointer ${
                      editorActivityType === 'custom'
                        ? 'bg-brand-strong text-white shadow-2xs'
                        : 'bg-surface-peach text-muted border border-border'
                    }`}
                  >
                    Custom Spot
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditorActivityType('curated')}
                    className={`min-h-[44px] rounded-xl py-2 px-2 text-center font-bold text-xs cursor-pointer ${
                      editorActivityType === 'curated'
                        ? 'bg-brand-strong text-white shadow-2xs'
                        : 'bg-surface-peach text-muted border border-border'
                    }`}
                  >
                    Curated Spot
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditorActivityType('buffer')}
                    className={`min-h-[44px] rounded-xl py-2 px-2 text-center font-bold text-xs cursor-pointer ${
                      editorActivityType === 'buffer'
                        ? 'bg-brand-strong text-white shadow-2xs'
                        : 'bg-surface-peach text-muted border border-border'
                    }`}
                  >
                    Rest Buffer
                  </button>
                </div>
              </div>

              {/* Name or Selection */}
              {editorActivityType === 'curated' ? (
                <div>
                  <label htmlFor="schedule-editor-curated-stop" className="block text-xs font-bold text-muted mb-1">Select Curated Stop</label>
                  <select
                    id="schedule-editor-curated-stop"
                    value={editorActivityId}
                    onChange={e => setEditorActivityId(e.target.value)}
                    className="w-full rounded-xl border border-border-strong bg-surface-peach p-2 text-xs text-ink"
                  >
                    {dest.activities.map(a => (
                      <option key={a.id} value={a.id}>
                        {a.name} ({a.openTime}–{a.closeTime})
                      </option>
                    ))}
                  </select>
                </div>
              ) : editorActivityType === 'custom' ? (
                <div>
                  <label htmlFor="schedule-editor-custom-name" className="block text-xs font-bold text-muted mb-1">Place Name</label>
                  <input
                    id="schedule-editor-custom-name"
                    type="text"
                    value={editorName}
                    onChange={e => setEditorName(e.target.value)}
                    placeholder="e.g. Silk Store or Cafe"
                    className="w-full rounded-xl border border-border-strong bg-surface-peach p-2 text-xs text-ink focus:border-brand-strong focus:bg-white"
                  />
                </div>
              ) : null}

              {/* Start Time & Duration */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="schedule-editor-start-time" className="block text-xs font-bold text-muted mb-1">Visit Start Time (IST)</label>
                  <input
                    id="schedule-editor-start-time"
                    type="time"
                    value={editorVisitStartTime}
                    onChange={e => setEditorVisitStartTime(e.target.value)}
                    className="w-full rounded-xl border border-border-strong bg-surface-peach p-2 text-xs text-ink font-bold focus:border-brand-strong"
                  />
                </div>

                <div>
                  <label htmlFor="schedule-editor-duration" className="block text-xs font-bold text-muted mb-1">Visit Duration (Minutes)</label>
                  <select
                    id="schedule-editor-duration"
                    value={editorDurationMinutes}
                    onChange={e => setEditorDurationMinutes(Number(e.target.value))}
                    className="w-full rounded-xl border border-border-strong bg-surface-peach p-2 text-xs text-ink font-bold"
                  >
                    <option value={30}>30 minutes</option>
                    <option value={45}>45 minutes</option>
                    <option value={60}>60 minutes</option>
                    <option value={90}>90 minutes</option>
                    <option value={120}>2 hours</option>
                  </select>
                </div>
              </div>

              {/* Transfer Planning Allowance */}
              {editorActivityType !== 'buffer' && (
                <div>
                  <label htmlFor="schedule-editor-transfer" className="block text-xs font-bold text-muted mb-1">Transfer Planning Allowance</label>
                  <select
                    id="schedule-editor-transfer"
                    value={editorTransferMinutes}
                    onChange={e => setEditorTransferMinutes(Number(e.target.value))}
                    className="w-full rounded-xl border border-border-strong bg-surface-peach p-2 text-xs text-ink"
                  >
                    <option value={10}>10 minutes</option>
                    <option value={15}>15 minutes (Standard)</option>
                    <option value={20}>20 minutes</option>
                    <option value={30}>30 minutes</option>
                  </select>
                </div>
              )}

              {/* Feasibility Simulation Preview */}
              {visitSchedulingPreview && (
                <div className="rounded-xl border border-border bg-surface-peach p-3 space-y-1.5 text-xs">
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-ink">Engine Feasibility:</span>
                    <span
                      className={`rounded px-1.5 py-0.2 font-black ${
                        visitSchedulingPreview.isValid
                          ? 'bg-verdict-comfortable-bg text-verdict-comfortable'
                          : 'bg-verdict-blocker-bg text-verdict-blocker'
                      }`}
                    >
                      {visitSchedulingPreview.isValid ? 'Fits Schedule' : 'Schedule Conflict'}
                    </span>
                  </div>
                  <div className="flex justify-between text-muted">
                    <span>Proposed Return Margin:</span>
                    <strong className="text-ink">
                      {visitSchedulingPreview.after.returnMarginMinutes >= 0 ? '+' : ''}{visitSchedulingPreview.after.returnMarginMinutes}m
                    </strong>
                  </div>
                  {visitSchedulingPreview.validationError && (
                    <div className="text-verdict-blocker font-medium">
                      • {visitSchedulingPreview.validationError}
                    </div>
                  )}
                </div>
              )}
        </div>
      </Modal>

      {/* 3. LOCAL TRANSFER ADJUSTMENT MODAL */}
      <Modal
        open={!isGuestView && isTransferModalOpen && Boolean(selectedTransferEntry)}
        onClose={() => setIsTransferModalOpen(false)}
        eyebrow="Transfer Planning Allowance"
        title="Review & Adjust Transfer"
        closeLabel="Close dialog"
        maxWidth="md"
        initialFocus="cancel"
        footer={
          <div className="flex justify-end gap-2">
            <TactileButton
              variant="secondary"
              size="sm"
              onClick={() => setIsTransferModalOpen(false)}
            >
              Cancel
            </TactileButton>
            <TactileButton
              variant="primary"
              size="sm"
              disabled={!transferPreview || !transferPreview.isValid}
              onClick={handleConfirmTransferAdjustment}
            >
              Apply Allowance →
            </TactileButton>
          </div>
        }
      >
        {selectedTransferEntry && (
          <div className="space-y-3 text-xs">
              <div className="rounded-xl bg-surface-peach p-3 border border-border">
                <strong className="block text-ink">{selectedTransferEntry.label}</strong>
                <span className="text-xs text-muted">
                  Baseline time: {transferDetails?.currentDurationMinutes ?? 30}m ({selectedTransferEntry.startTime.slice(11)}–{selectedTransferEntry.endTime.slice(11)} IST)
                </span>
              </div>

              <div>
                <label className="block text-xs font-bold text-muted mb-1">
                  Custom Planning Allowance (Minutes)
                </label>
                <div className="flex items-center gap-2">
                  {[15, 20, 30, 45, 60].map(mins => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => setTransferMinutesInput(mins)}
                      className={`min-h-[44px] min-w-[44px] flex-1 rounded-xl py-2 text-xs font-bold transition-all cursor-pointer ${
                        transferMinutesInput === mins
                          ? 'bg-brand-strong text-white shadow-2xs'
                          : 'bg-surface-peach text-muted border border-border'
                      }`}
                    >
                      {mins}m
                    </button>
                  ))}
                </div>
              </div>

              {transferPreview && (
                <div className="rounded-xl border border-border bg-surface-peach p-3 text-xs flex justify-between items-center">
                  <span>Simulated Return Margin:</span>
                  <strong className="text-ink">
                    {transferPreview.after.returnMarginMinutes >= 0 ? '+' : ''}{transferPreview.after.returnMarginMinutes}m
                  </strong>
                </div>
              )}
          </div>
        )}
      </Modal>

      {/* Destination Guide Modal */}
      <DestinationGuideModal
        guide={activeGuideId ? getDestinationGuide(activeGuideId, availableDays.length, currentInputs.pace) : null}
        onClose={() => setActiveGuideId(null)}
      />
    </section>
  );
}
