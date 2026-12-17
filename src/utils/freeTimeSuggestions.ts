import type {
  ActivityOutcome,
  CustomPlannedActivity,
  OotyAttraction,
  TimetableEntry,
} from '../types';
import {
  findOotyAttractionById,
  findOotyAttractionByName,
  getOotyCuratedAddAreas,
} from '../data/ootyData';
import {
  MYSURU_WEEKDAY_CLOSURES,
  findMysuruAttractionById,
  findMysuruAttractionByName,
  getMysuruSuggestibleItems,
} from '../data/mysuruData';
import {
  COORG_WEEKDAY_CLOSURES,
  findCoorgAttractionById,
  findCoorgAttractionByName,
  getCoorgSuggestibleItems,
} from '../data/coorgData';
import {
  findNandiAttractionById,
  findNandiAttractionByName,
  getNandiSuggestibleItems,
} from '../data/nandiData';
import { parseIST } from '../engine/scheduler';
import {
  evaluateOotyHoursWarning,
  getWeekdayFromDateISO,
  parseClockMinutes,
  type OotyHoursAssessment,
  type OotyHoursNotice,
} from './ootyHoursWarnings';

export const OOTY_EVENING_CLOSED_EMPTY_LINE =
  'Most Ooty sights close by 6:30 pm, so this evening is free for dinner and rest.';

export interface FreeSlotSuggestion {
  attractionId: string;
  name: string;
  day: number;
  slotStart: string;
  durationMinutes: number;
  costPerPersonINR: number;
  breakdownText: string;
  roleSummary: string;
  feeText: string;
  hoursText: string;
}

export interface FreeSlotSuggestionPlan {
  slotId: string;
  candidates: FreeSlotSuggestion[];
  selectedIndex: number;
  suggestion: FreeSlotSuggestion | null;
  emptyReason: string | null;
}

export interface BuildFreeSlotSuggestionsParams {
  destinationId: string;
  departureDateTime: string;
  day: number;
  dayFreeSlots: ReadonlyArray<TimetableEntry>;
  customActivities?: ReadonlyArray<CustomPlannedActivity>;
  activityOutcomes?: ReadonlyArray<ActivityOutcome>;
  swapOffsets?: Readonly<Record<string, number>>;
}

interface NormalizedCandidateItem {
  id: string;
  name: string;
  durationMinutes: number;
  costPerPersonINR: number;
  breakdownText: string;
  roleSummary: string;
  feeText: string;
  hoursText: string;
  kind: 'one-way' | 'round-trip';
  closedWeekdays?: readonly number[];
  hoursCheckTarget: Pick<
    OotyAttraction,
    'hours' | 'mustArriveBefore' | 'accessRuleStatus' | 'accessNote'
  >;
}

interface DestinationSuggestionConfig {
  items: NormalizedCandidateItem[];
  findById: (id: string) => { id: string } | undefined;
  findByName: (name: string) => { id: string } | undefined;
  eveningClosedEmptyLine: string | null;
  allowedInfoNoticeCodes: readonly OotyHoursNotice['code'][];
}

export const WEEKDAY_CLOSURES_BY_DESTINATION = new Map<
  string,
  Readonly<Record<string, readonly number[]>>
>([
  ['mysuru', MYSURU_WEEKDAY_CLOSURES],
  ['coorg-madikeri', COORG_WEEKDAY_CLOSURES],
]);

function addMinutesClockHHMM(startHHMM: string, durationMinutes: number): string {
  const startMin = parseClockMinutes(startHHMM);
  if (startMin === null) return startHHMM;
  const totalMin = startMin + durationMinutes;
  const wrapped = ((totalMin % (24 * 60)) + 24 * 60) % (24 * 60);
  const hh = String(Math.floor(wrapped / 60)).padStart(2, '0');
  const mm = String(wrapped % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

function getDayWeekday(departureDateTime: string, day: number): number {
  const datePart = departureDateTime.slice(0, 10);
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(datePart);
  if (!match) return getWeekdayFromDateISO(departureDateTime);
  const [, yyyy, mm, dd] = match.map(Number);
  const dt = new Date(Date.UTC(yyyy, mm - 1, dd + (day - 1), 12, 0, 0));
  const iso = dt.toISOString().slice(0, 10);
  return getWeekdayFromDateISO(iso);
}

function isSightsClosedForEveningSlot(
  items: ReadonlyArray<NormalizedCandidateItem>,
  startHHMM: string,
  weekday: number
): boolean {
  const startMin = parseClockMinutes(startHHMM);
  if (startMin === null || startMin < 17 * 60) return false;
  return items.every(item => {
    if (item.closedWeekdays?.includes(weekday)) return true;
    const endHHMM = addMinutesClockHHMM(startHHMM, item.durationMinutes);
    const { status } = evaluateOotyHoursWarning(
      item.hoursCheckTarget,
      startHHMM,
      endHHMM,
      weekday
    );
    return (
      status === 'after-closing' ||
      status === 'near-closing' ||
      status === 'sunday-split' ||
      status === 'arrive-before'
    );
  });
}

function toSuggestion(
  item: NormalizedCandidateItem,
  day: number,
  slotStart: string
): FreeSlotSuggestion {
  return {
    attractionId: item.id,
    name: item.name,
    day,
    slotStart,
    durationMinutes: item.durationMinutes,
    costPerPersonINR: item.costPerPersonINR,
    breakdownText: item.breakdownText,
    roleSummary: item.roleSummary,
    feeText: item.feeText,
    hoursText: item.hoursText,
  };
}

function getWeekdayClosures(
  destinationId: string,
  attractionId: string
): readonly number[] | undefined {
  const map = WEEKDAY_CLOSURES_BY_DESTINATION.get(destinationId);
  if (!map || !Object.prototype.hasOwnProperty.call(map, attractionId)) {
    return undefined;
  }
  return map[attractionId];
}

function buildOotySuggestionConfig(): DestinationSuggestionConfig {
  const ootyItems: NormalizedCandidateItem[] = getOotyCuratedAddAreas()
    .flatMap(group => group.items)
    .map(item => ({
      id: item.attraction.id,
      name: item.attraction.name,
      durationMinutes: item.durationMinutes,
      costPerPersonINR: item.spec.costPerPersonINR,
      breakdownText: item.breakdownText,
      roleSummary: item.spec.roleSummary,
      feeText: item.attraction.fee.displayText,
      hoursText: item.attraction.hours.displayText,
      kind: item.spec.kind,
      hoursCheckTarget: item.attraction,
    }));
  return {
    items: ootyItems,
    findById: findOotyAttractionById,
    findByName: findOotyAttractionByName,
    eveningClosedEmptyLine: OOTY_EVENING_CLOSED_EMPTY_LINE,
    allowedInfoNoticeCodes: [],
  };
}

function buildPlaceItemsSuggestionConfig(params: {
  destinationId: string;
  suggestibleItems: ReadonlyArray<{
    attraction: {
      id: string;
      name: string;
      hours: Omit<OotyAttraction['hours'], 'source'> & { source: string };
      fee: { displayText: string };
      mustArriveBefore?: string;
    };
    spec: {
      costPerPersonINR: number;
      roleSummary: string;
      kind: 'one-way' | 'round-trip';
    };
    durationMinutes: number;
    breakdownText: string;
  }>;
  findById: (id: string) => { id: string } | undefined;
  findByName: (name: string) => { id: string } | undefined;
  allowedInfoNoticeCodes: readonly OotyHoursNotice['code'][];
}): DestinationSuggestionConfig {
  const items: NormalizedCandidateItem[] = params.suggestibleItems.map(item => ({
    id: item.attraction.id,
    name: item.attraction.name,
    durationMinutes: item.durationMinutes,
    costPerPersonINR: item.spec.costPerPersonINR,
    breakdownText: item.breakdownText,
    roleSummary: item.spec.roleSummary,
    feeText: item.attraction.fee.displayText,
    hoursText: item.attraction.hours.displayText,
    kind: item.spec.kind,
    closedWeekdays: getWeekdayClosures(params.destinationId, item.attraction.id),
    hoursCheckTarget: {
      hours: {
        ...item.attraction.hours,
        source: 'google-maps',
      },
      mustArriveBefore: item.attraction.mustArriveBefore,
    },
  }));
  return {
    items,
    findById: params.findById,
    findByName: params.findByName,
    eveningClosedEmptyLine: null,
    allowedInfoNoticeCodes: params.allowedInfoNoticeCodes,
  };
}

const DESTINATION_SUGGESTION_BUILDERS = new Map<string, () => DestinationSuggestionConfig>([
  ['ooty', buildOotySuggestionConfig],
  [
    'mysuru',
    () =>
      buildPlaceItemsSuggestionConfig({
        destinationId: 'mysuru',
        suggestibleItems: getMysuruSuggestibleItems(),
        findById: findMysuruAttractionById,
        findByName: findMysuruAttractionByName,
        allowedInfoNoticeCodes: ['check-locally', 'arrive-before'],
      }),
  ],
  [
    'coorg-madikeri',
    () =>
      buildPlaceItemsSuggestionConfig({
        destinationId: 'coorg-madikeri',
        suggestibleItems: getCoorgSuggestibleItems(),
        findById: findCoorgAttractionById,
        findByName: findCoorgAttractionByName,
        allowedInfoNoticeCodes: ['check-locally'],
      }),
  ],
  [
    'nandi-hills',
    () =>
      buildPlaceItemsSuggestionConfig({
        destinationId: 'nandi-hills',
        suggestibleItems: getNandiSuggestibleItems(),
        findById: findNandiAttractionById,
        findByName: findNandiAttractionByName,
        allowedInfoNoticeCodes: ['check-locally'],
      }),
  ],
]);

function getDestinationSuggestionConfig(
  destinationId: string
): DestinationSuggestionConfig | null {
  const builder = DESTINATION_SUGGESTION_BUILDERS.get(destinationId);
  return builder ? builder() : null;
}

/** True when a destination ships curated inline free-slot suggestions. */
export function hasFreeSlotSuggestions(destinationId: string): boolean {
  return DESTINATION_SUGGESTION_BUILDERS.has(destinationId);
}

function isCandidateEligibleByNotices(
  assessment: OotyHoursAssessment,
  allowedInfoNoticeCodes: readonly OotyHoursNotice['code'][]
): boolean {
  if (allowedInfoNoticeCodes.length === 0) {
    return assessment.status === 'none';
  }
  return assessment.notices.every(
    notice => notice.severity === 'info' && allowedInfoNoticeCodes.includes(notice.code)
  );
}

/**
 * Deterministic UI-layer selector mapping each eligible free-time slot to cleanly open curated stops
 * (`status === 'none'`, or allowed destination `info` notices only with no warnings) or an optional destination empty note.
 */
export function buildFreeSlotSuggestions({
  destinationId,
  departureDateTime,
  day,
  dayFreeSlots,
  customActivities = [],
  activityOutcomes = [],
  swapOffsets = {},
}: BuildFreeSlotSuggestionsParams): Record<string, FreeSlotSuggestionPlan> {
  const config = getDestinationSuggestionConfig(destinationId);
  if (!config) return {};

  const weekday = getDayWeekday(departureDateTime, day);

  const excludedAttractionIds = new Set<string>();
  for (const outcome of activityOutcomes) {
    if (
      outcome.status === 'day1' ||
      outcome.status === 'day2' ||
      outcome.status === 'day3' ||
      outcome.status === 'day4'
    ) {
      const byId = config.findById(outcome.activityId);
      if (byId) excludedAttractionIds.add(byId.id);
    }
  }
  for (const ca of customActivities) {
    const byName = config.findByName(ca.name);
    if (byName) excludedAttractionIds.add(byName.id);
  }

  const sortedSlots = [...dayFreeSlots].sort(
    (a, b) => parseIST(a.startTime) - parseIST(b.startTime)
  );

  const usedOnThisDayIds = new Set<string>();
  const plans: Record<string, FreeSlotSuggestionPlan> = {};

  for (const slot of sortedSlots) {
    const slotDurationMinutes = Math.round(
      (parseIST(slot.endTime) - parseIST(slot.startTime)) / 60_000
    );
    const startHHMM = slot.startTime.slice(11, 16);

    const eligible = config.items
      .filter(item => {
        if (excludedAttractionIds.has(item.id)) return false;
        if (usedOnThisDayIds.has(item.id)) return false;
        if (item.closedWeekdays?.includes(weekday)) return false;
        if (item.durationMinutes > slotDurationMinutes) return false;
        const endHHMM = addMinutesClockHHMM(startHHMM, item.durationMinutes);
        const assessment = evaluateOotyHoursWarning(
          item.hoursCheckTarget,
          startHHMM,
          endHHMM,
          weekday
        );
        return isCandidateEligibleByNotices(assessment, config.allowedInfoNoticeCodes);
      })
      .sort((a, b) => {
        if (a.kind !== b.kind) {
          return a.kind === 'one-way' ? -1 : 1;
        }
        return a.durationMinutes - b.durationMinutes;
      });

    const candidates = eligible.map(item => toSuggestion(item, day, slot.startTime));

    if (candidates.length > 0) {
      const rawOffset = swapOffsets[slot.id] ?? 0;
      const selectedIndex = ((rawOffset % candidates.length) + candidates.length) % candidates.length;
      const suggestion = candidates[selectedIndex];
      usedOnThisDayIds.add(suggestion.attractionId);
      plans[slot.id] = {
        slotId: slot.id,
        candidates,
        selectedIndex,
        suggestion,
        emptyReason: null,
      };
    } else {
      const closedEvening =
        config.eveningClosedEmptyLine !== null &&
        isSightsClosedForEveningSlot(config.items, startHHMM, weekday);
      plans[slot.id] = {
        slotId: slot.id,
        candidates: [],
        selectedIndex: 0,
        suggestion: null,
        emptyReason: closedEvening ? config.eveningClosedEmptyLine : null,
      };
    }
  }

  return plans;
}

/** Backwards-compatible Ooty selector alias. */
export const buildOotyFreeSlotSuggestions = buildFreeSlotSuggestions;
