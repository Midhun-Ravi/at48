import type { ActivityOutcome, CustomPlannedActivity, TimetableEntry } from '../types';
import {
  findOotyAttractionById,
  findOotyAttractionByName,
  getOotyCuratedAddAreas,
  type OotyCuratedAddItem,
} from '../data/ootyData';
import { parseIST } from '../engine/scheduler';
import {
  evaluateOotyHoursWarning,
  getWeekdayFromDateISO,
  parseClockMinutes,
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
  items: ReadonlyArray<OotyCuratedAddItem>,
  startHHMM: string,
  weekday: number
): boolean {
  const startMin = parseClockMinutes(startHHMM);
  if (startMin === null || startMin < 17 * 60) return false;
  return items.every(item => {
    const endHHMM = addMinutesClockHHMM(startHHMM, item.durationMinutes);
    const { status } = evaluateOotyHoursWarning(item.attraction, startHHMM, endHHMM, weekday);
    return (
      status === 'after-closing' ||
      status === 'near-closing' ||
      status === 'sunday-split' ||
      status === 'arrive-before'
    );
  });
}

function toSuggestion(
  item: OotyCuratedAddItem,
  day: number,
  slotStart: string
): FreeSlotSuggestion {
  return {
    attractionId: item.attraction.id,
    name: item.attraction.name,
    day,
    slotStart,
    durationMinutes: item.durationMinutes,
    costPerPersonINR: item.spec.costPerPersonINR,
    breakdownText: item.breakdownText,
    roleSummary: item.spec.roleSummary,
    feeText: item.attraction.fee.displayText,
    hoursText: item.attraction.hours.displayText,
  };
}

/**
 * Deterministic UI-layer selector mapping each Ooty free-time slot to cleanly open curated stops
 * (`hours status === 'none'`) or an evening-closed explanation when daytime sights have closed.
 */
export function buildOotyFreeSlotSuggestions({
  destinationId,
  departureDateTime,
  day,
  dayFreeSlots,
  customActivities = [],
  activityOutcomes = [],
  swapOffsets = {},
}: BuildFreeSlotSuggestionsParams): Record<string, FreeSlotSuggestionPlan> {
  if (destinationId !== 'ooty') return {};

  const curatedItems = getOotyCuratedAddAreas().flatMap(group => group.items);
  const weekday = getDayWeekday(departureDateTime, day);

  const excludedAttractionIds = new Set<string>();
  for (const outcome of activityOutcomes) {
    if (
      outcome.status === 'day1' ||
      outcome.status === 'day2' ||
      outcome.status === 'day3' ||
      outcome.status === 'day4'
    ) {
      const byId = findOotyAttractionById(outcome.activityId);
      if (byId) excludedAttractionIds.add(byId.id);
    }
  }
  for (const ca of customActivities) {
    const byName = findOotyAttractionByName(ca.name);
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

    const eligible = curatedItems
      .filter(item => {
        if (excludedAttractionIds.has(item.attraction.id)) return false;
        if (usedOnThisDayIds.has(item.attraction.id)) return false;
        if (item.durationMinutes > slotDurationMinutes) return false;
        const endHHMM = addMinutesClockHHMM(startHHMM, item.durationMinutes);
        const assessment = evaluateOotyHoursWarning(item.attraction, startHHMM, endHHMM, weekday);
        return assessment.status === 'none';
      })
      .sort((a, b) => {
        if (a.spec.kind !== b.spec.kind) {
          return a.spec.kind === 'one-way' ? -1 : 1;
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
      const closedEvening = isSightsClosedForEveningSlot(curatedItems, startHHMM, weekday);
      plans[slot.id] = {
        slotId: slot.id,
        candidates: [],
        selectedIndex: 0,
        suggestion: null,
        emptyReason: closedEvening ? OOTY_EVENING_CLOSED_EMPTY_LINE : null,
      };
    }
  }

  return plans;
}
