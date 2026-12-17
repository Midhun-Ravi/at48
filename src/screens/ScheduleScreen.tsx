import { useState, useMemo, useRef } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import {
  RotateCcw,
  TriangleAlert,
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
import {
  formatDuration,
  formatTime12h,
  formatTimeRange12h,
} from '../utils/formatters';
import { hasFreeSlotSuggestions } from '../utils/freeTimeSuggestions';
import {
  buildShareableParams,
  parseShareableTrip,
  type ParseTripResult,
} from '../utils/tripShare';
import {
  applyTripDrivingAdjustment,
  markSelfWrittenQuery,
  resolveScheduleWorkspaceKey,
  type WorkspaceKeyState,
} from '../utils/tripUrlSync';
import TactileButton from '../components/ui/TactileButton';
import DestinationGuideModal from '../components/DestinationGuideModal';
import TripHeader from '../components/trip/TripHeader';
import TripVerdictBanner from '../components/trip/TripVerdictBanner';
import TripBottomSheet from '../components/trip/TripBottomSheet';
import type { SheetSnap } from '../components/trip/tripSheetGeometry';
import TripTimelineDayList from '../components/trip/TripTimelineDayList';
import TripAddPlacePanel from '../components/trip/TripAddPlacePanel';
import TripPitstopsAndDriveDrawers from '../components/trip/TripPitstopsAndDriveDrawers';
import MoveActivityModal from '../components/trip/MoveActivityModal';
import VisitEditorModal from '../components/trip/VisitEditorModal';
import TransferAdjustmentModal from '../components/trip/TransferAdjustmentModal';

type Props = { inputs: UserConstraints; setInputs: Dispatch<SetStateAction<UserConstraints>> };

interface WhatChangedNotice {
  message: string;
  timestamp: number;
}

type ValidParsedTrip = Extract<ParseTripResult, { valid: true }>;

interface WorkspaceProps extends Props {
  dest: Destination;
  parsedTrip: ValidParsedTrip | null;
  onSyncInputsToUrl: (nextInputs: UserConstraints) => void;
}

/**
 * Route wrapper. Every hook here runs before any early return (Rules of Hooks), and the
 * workspace below is keyed on the URL so external URL changes re-initialise state while
 * self-initiated replace-state URL sync keeps Undo history intact.
 */
export default function ScheduleScreen({ inputs, setInputs }: Props) {
  const { id } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const workspaceKeyRef = useRef<WorkspaceKeyState | null>(null);
  const currentQuery = searchParams.toString();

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
        <h2 className="type-title-lg text-verdict-blocker">Trip Link Could Not Be Loaded</h2>
        <p className="type-body text-verdict-blocker">{parsedTrip.error}</p>
        <p className="type-label text-verdict-blocker">
          The link may be corrupted, truncated, or contains out-of-range travel dates.
        </p>
        <div className="pt-2">
          <Link
            to="/"
            className="inline-flex min-h-[44px] items-center rounded-xl bg-brand-strong px-5 py-3 type-body font-semibold text-white hover:bg-brand-strong-hover transition-colors"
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
        <p className="type-title text-ink">Unknown destination.</p>
        <Link to="/compare" className="text-brand-strong underline font-semibold">
          ← Back to comparison
        </Link>
      </div>
    );
  }

  const nextKeyState = resolveScheduleWorkspaceKey(
    workspaceKeyRef.current,
    dest.id,
    currentQuery
  );
  workspaceKeyRef.current = nextKeyState;

  const handleSyncInputsToUrl = (nextInputs: UserConstraints) => {
    const keyState = workspaceKeyRef.current;
    if (!keyState) return;
    const nextParams = buildShareableParams(dest.id, nextInputs);
    if (parsedTrip?.valid && parsedTrip.data.isGuestView) {
      nextParams.set('guest', '1');
    }
    const nextQuery = nextParams.toString();
    const effectiveCurrent =
      keyState.pendingQueries.length > 0
        ? keyState.pendingQueries[keyState.pendingQueries.length - 1]
        : currentQuery;
    // Never queue or call setSearchParams when nextQuery matches currentQuery / latest queued query.
    if (nextQuery !== effectiveCurrent) {
      workspaceKeyRef.current = markSelfWrittenQuery(keyState, nextQuery);
      setSearchParams(nextParams, { replace: true });
    }
  };

  return (
    <ScheduleWorkspace
      key={nextKeyState.key}
      inputs={inputs}
      setInputs={setInputs}
      dest={dest}
      parsedTrip={parsedTrip}
      onSyncInputsToUrl={handleSyncInputsToUrl}
    />
  );
}

function ScheduleWorkspace({ inputs, setInputs, dest, parsedTrip, onSyncInputsToUrl }: WorkspaceProps) {
  const nav = useNavigate();

  // Active day tab (1 to N) and mobile bottom sheet state
  const stageRef = useRef<HTMLDivElement>(null);
  const [sheetSnap, setSheetSnap] = useState<SheetSnap>('half');
  const [dragSheetHeightPx, setDragSheetHeightPx] = useState<number | null>(null);
  const [activeDay, setActiveDay] = useState<number>(1);
  const [activeTab, setActiveTab] = useState<'schedule' | 'places'>('schedule');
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
    onSyncInputsToUrl(newConstraints);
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
    onSyncInputsToUrl(previous);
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
      prev => applyTripDrivingAdjustment(prev, dest.id, next),
      `Updated travel allowance to ${formatDuration(next, true)}.`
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
    const afterMarginText =
      movePreview.after.returnMarginMinutes >= 0
        ? `+${formatDuration(movePreview.after.returnMarginMinutes)} spare`
        : `${formatDuration(Math.abs(movePreview.after.returnMarginMinutes))} past your return time`;
    const deltaMsg = movePreview.deltas.marginDeltaMinutes !== 0
      ? ` (${afterMarginText})`
      : ` (${afterMarginText} unchanged)`;

    const timeWindow =
      movePreview.after.activityStartTime && movePreview.after.activityEndTime
        ? ` (${formatTimeRange12h(movePreview.after.activityStartTime, movePreview.after.activityEndTime)})`
        : '';

    recordHistory(
      movePreview.proposedConstraints,
      `Moved "${movePreview.activityName}" to Day ${moveTargetDay}${timeWindow}.${deltaMsg}`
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
    const spareText =
      transferPreview.after.returnMarginMinutes >= 0
        ? `+${formatDuration(transferPreview.after.returnMarginMinutes)} spare`
        : `${formatDuration(Math.abs(transferPreview.after.returnMarginMinutes))} past your return time`;
    recordHistory(
      transferPreview.proposedConstraints,
      `Adjusted transfer to "${destName}" to ${formatDuration(transferPreview.proposedDurationMinutes)}. ${spareText}.`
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
    const time12h = formatTime12h(visitSchedulingPreview.details.visitStartTime);
    const dayNum = visitSchedulingPreview.details.day;

    const actionText =
      editorMode === 'edit_visit'
        ? `Updated visit timing for "${actName}" to ${time12h} on Day ${dayNum}.`
        : `Scheduled "${actName}" at ${time12h} on Day ${dayNum} (${formatDuration(visitSchedulingPreview.params.durationMinutes)} visit).`;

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

  const handleAddCuratedOotyStop = (stop: {
    name: string;
    durationMinutes: number;
    costPerPersonINR: number;
    slotStart?: string;
  }): string | undefined => {
    if (!hasFreeSlotSuggestions(dest.id)) return undefined;
    const newId = `custom_${Date.now()}`;
    const newActivity: CustomPlannedActivity = {
      id: newId,
      name: stop.name,
      day: currentActiveDay,
      durationMinutes: stop.durationMinutes,
      costPerPersonINR: stop.costPerPersonINR,
      transferMinutes: 0,
      ...(stop.slotStart ? { slotStart: stop.slotStart } : {}),
    };
    updateInputs(
      prev => ({
        ...prev,
        customActivities: [...(prev.customActivities ?? []), newActivity],
      }),
      `Added "${stop.name}" to Day ${currentActiveDay}.`
    );
    setActiveTab('schedule');
    return newId;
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

  const sheetSummaryLabel =
    r.returnDeadlineMarginMinutes >= 0
      ? `${dest.name} · +${formatDuration(r.returnDeadlineMarginMinutes)} spare`
      : `${dest.name} · ${formatDuration(Math.abs(r.returnDeadlineMarginMinutes))} past return`;

  const sheetCurrentHeightExpr =
    dragSheetHeightPx !== null
      ? `${dragSheetHeightPx}px`
      : sheetSnap === 'peek'
      ? 'var(--trip-sheet-peek)'
      : sheetSnap === 'full'
      ? 'var(--trip-sheet-full)'
      : 'var(--trip-sheet-half)';

  return (
    <section
      ref={stageRef}
      data-trip-stage
      style={{ '--trip-sheet-current-h': sheetCurrentHeightExpr } as React.CSSProperties}
      className="relative w-full min-w-0 h-[calc(100dvh_-_var(--app-header-h))] lg:h-[calc(100dvh_-_var(--app-header-h)_-_16px)] overflow-hidden"
    >
      {/* Mobile Stage (sheet over half-page map) <-> Desktop 2-Column Workspace (lg:) */}
      <div className="h-full relative lg:grid lg:grid-cols-12 lg:gap-6 lg:items-stretch">
        {/* 1. Primary DOM: Draggable Sheet on Mobile (< lg), Left Column (7/12) on Desktop (>= lg) */}
        <TripBottomSheet
          snap={sheetSnap}
          onSnapChange={setSheetSnap}
          stageRef={stageRef}
          onDraggingChange={setDragSheetHeightPx}
          summaryLabel={sheetSummaryLabel}
        >
          <TripHeader
            dest={dest}
            departureDateTime={currentInputs.departureDateTime}
            returnDeadlineDateTime={currentInputs.returnDeadlineDateTime}
            partySize={currentInputs.partySize}
            pace={currentInputs.pace}
            isGuestView={isGuestView}
          />

          {/* Persistent "What Changed?" Transactional Notification with Undo */}
          {whatChangedNotice && (
            <div className="rounded-2xl border border-border bg-white p-3.5 sm:p-4 shadow-sm flex items-start justify-between gap-3 animate-in fade-in duration-200">
              <div className="flex items-start gap-2.5 min-w-0">
                <span className="mt-1.5 h-2 w-2 rounded-full bg-sage-strong shrink-0" />
                <p className="type-secondary font-semibold text-ink leading-snug">
                  {whatChangedNotice.message}
                </p>
              </div>
              <button
                type="button"
                onClick={handleUndo}
                disabled={historyStack.length === 0}
                className="min-h-[44px] min-w-[44px] flex items-center gap-1.5 rounded-xl bg-surface-peach border border-border-strong hover:bg-surface-peach-strong px-3 py-2 type-label font-semibold text-brand-strong transition-colors shrink-0 shadow-2xs cursor-pointer"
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
            <div className="rounded-xl border border-verdict-tight-border bg-verdict-tight-bg p-3 type-label text-verdict-tight flex items-start gap-2">
              <TriangleAlert className="h-4 w-4 shrink-0 mt-0.5" strokeWidth={1.75} aria-hidden="true" />
              <p className="leading-relaxed">
                <strong className="font-semibold">Night Curfew in Effect:</strong> {dest.routeRestriction.name} gates close between {formatTime12h(dest.routeRestriction.startTime)} and {formatTime12h(dest.routeRestriction.endTime)}. Transit through the reserve must clear before {formatTime12h('21:00')}.
              </p>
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
                  className={`min-h-[44px] rounded-xl border px-4 py-2 type-body font-semibold ${currentActiveDay === day ? 'border-brand bg-surface-peach text-ink' : 'border-border bg-white text-ink'}`}
                >
                  Day {day}
                </button>
              ))}
            </nav>
          )}

          {/* Timeline, Tabs & Editing Tools */}
          <fieldset disabled={isGuestView} className="min-w-0 space-y-5 border-0 p-0">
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
              onAcceptCuratedSuggestion={handleAddCuratedOotyStop}
              isGuestView={isGuestView}
            />

            {/* TAB 2: Add Place or Custom Spot View */}
            {activeTab === 'places' && (
              <TripAddPlacePanel
                destinationId={dest.id}
                currentActiveDay={currentActiveDay}
                dayFreeSlots={r.timeline.filter(t => t.day === currentActiveDay && t.category === 'FREE')}
                existingCustomActivities={currentInputs.customActivities ?? []}
                onAddCuratedStop={handleAddCuratedOotyStop}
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
                className="min-h-[44px] type-title font-semibold shadow-md"
              >
                Review & share →
              </TactileButton>
            </div>
          </fieldset>
        </TripBottomSheet>

        {/* 2. Map Layer: Full-Stage Underlay on Mobile (< lg), Right Column (5/12) on Desktop (>= lg) */}
        <div className="at48-stage-map max-lg:absolute max-lg:inset-0 max-lg:z-10 lg:col-span-5 lg:sticky lg:top-0 lg:space-y-3 lg:self-start">
          <TripMap
            destination={dest}
            inputs={currentInputs}
            result={r}
            onTogglePitstop={isGuestView ? undefined : togglePitstop}
            sheetSnap={sheetSnap}
          />

          <div className="hidden lg:block rounded-xl border border-border bg-surface-peach p-3 type-label leading-relaxed text-muted space-y-1">
            <strong className="font-semibold text-ink block">Interactive Map & Waypoint Routing</strong>
            <p>
              Shows verified OpenStreetMap corridor routing from MG Road, Bengaluru with stops and pitstops plotted at exact geographic coordinates.
            </p>
          </div>
        </div>
      </div>

      {/* ===================== MODALS ===================== */}

      <MoveActivityModal
        open={!isGuestView && isMoveModalOpen}
        availableDays={availableDays}
        moveCandidates={moveCandidates}
        insertionSlots={insertionSlots}
        movePreview={movePreview}
        selectedMoveActivityId={selectedMoveActivityId}
        setSelectedMoveActivityId={setSelectedMoveActivityId}
        moveTargetDay={moveTargetDay}
        setMoveTargetDay={setMoveTargetDay}
        moveTargetPosition={moveTargetPosition}
        setMoveTargetPosition={setMoveTargetPosition}
        onClose={() => setIsMoveModalOpen(false)}
        onConfirm={handleConfirmMove}
      />

      <VisitEditorModal
        open={!isGuestView && isVisitEditorOpen}
        editorMode={editorMode}
        dest={dest}
        selectedFreeWindowInfo={selectedFreeWindowInfo}
        editorActivityType={editorActivityType}
        setEditorActivityType={setEditorActivityType}
        editorActivityId={editorActivityId}
        setEditorActivityId={setEditorActivityId}
        editorName={editorName}
        setEditorName={setEditorName}
        editorVisitStartTime={editorVisitStartTime}
        setEditorVisitStartTime={setEditorVisitStartTime}
        editorDurationMinutes={editorDurationMinutes}
        setEditorDurationMinutes={setEditorDurationMinutes}
        editorTransferMinutes={editorTransferMinutes}
        setEditorTransferMinutes={setEditorTransferMinutes}
        visitSchedulingPreview={visitSchedulingPreview}
        onClose={() => setIsVisitEditorOpen(false)}
        onConfirm={handleConfirmVisitScheduling}
      />

      <TransferAdjustmentModal
        open={!isGuestView && isTransferModalOpen && Boolean(selectedTransferEntry)}
        selectedTransferEntry={selectedTransferEntry}
        transferDetails={transferDetails}
        transferMinutesInput={transferMinutesInput}
        setTransferMinutesInput={setTransferMinutesInput}
        transferPreview={transferPreview}
        onClose={() => setIsTransferModalOpen(false)}
        onConfirm={handleConfirmTransferAdjustment}
      />

      {/* Destination Guide Modal */}
      <DestinationGuideModal
        guide={activeGuideId ? getDestinationGuide(activeGuideId, availableDays.length, currentInputs.pace) : null}
        onClose={() => setActiveGuideId(null)}
      />
    </section>
  );
}
