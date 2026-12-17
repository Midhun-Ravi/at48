import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { getDestination } from '../data/destinations';
import { COORG_WEEKDAY_CLOSURES, findCoorgAttractionById } from '../data/coorgData';
import { findNandiAttractionById } from '../data/nandiData';
import { evaluateFeasibility } from '../engine/scheduler';
import type { TimetableEntry, UserConstraints } from '../types';
import {
  OOTY_EVENING_CLOSED_EMPTY_LINE,
  buildFreeSlotSuggestions,
  hasFreeSlotSuggestions,
} from '../utils/freeTimeSuggestions';
import { buildShareableParams } from '../utils/tripShare';

vi.mock('../components/TripMap', () => ({
  default: () => null,
}));

import ScheduleScreen from '../screens/ScheduleScreen';

function makeInputs(
  departureDateTime: string,
  returnDeadlineDateTime: string,
  overrides: Partial<UserConstraints> = {}
): UserConstraints {
  return {
    departureDateTime,
    returnDeadlineDateTime,
    pace: 'balanced',
    perPersonBudgetINR: 8000,
    partySize: 2,
    drivingAdjustmentMinutes: 0,
    simulateDelayMinutes: 0,
    disabledActivityIds: [],
    ...overrides,
  };
}

function makeFreeSlot(
  id: string,
  day: number,
  startTime: string,
  endTime: string
): TimetableEntry {
  return {
    id,
    category: 'FREE',
    label: 'Daytime free time',
    startTime,
    endTime,
    day,
  };
}

function noop(): void {
  // Test callback stub
}

function renderScheduleRoute(destId: string, inputs: UserConstraints): string {
  const query = buildShareableParams(destId, inputs).toString();
  return renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: [`/schedule/${destId}?${query}`] },
      createElement(
        Routes,
        null,
        createElement(Route, {
          path: '/schedule/:id',
          element: createElement(ScheduleScreen, { inputs, setInputs: noop }),
        })
      )
    )
  );
}

describe('Coorg & Nandi Hills free-slot suggestions selector', () => {
  const coorg = getDestination('coorg-madikeri')!;
  const nandi = getDestination('nandi-hills')!;

  it('registers Coorg and Nandi Hills while rejecting prototype keys and unknown destination ids', () => {
    expect(hasFreeSlotSuggestions('ooty')).toBe(true);
    expect(hasFreeSlotSuggestions('mysuru')).toBe(true);
    expect(hasFreeSlotSuggestions('coorg-madikeri')).toBe(true);
    expect(hasFreeSlotSuggestions('nandi-hills')).toBe(true);

    for (const invalidKey of [
      'constructor',
      '__proto__',
      'toString',
      'unknown-destination',
    ]) {
      expect(hasFreeSlotSuggestions(invalidKey)).toBe(false);
      const slot = makeFreeSlot('slot-invalid', 1, '2026-12-22T10:00', '2026-12-22T13:00');
      expect(
        buildFreeSlotSuggestions({
          destinationId: invalidKey,
          departureDateTime: '2026-12-22T08:00',
          day: 1,
          dayFreeSlots: [slot],
        })
      ).toEqual({});
    }
  });

  it('excludes Madikeri Fort on Mondays while allowing it on Tuesdays in the same slot', () => {
    expect(COORG_WEEKDAY_CLOSURES['coorg-madikeri-fort']).toEqual([1]);

    const monSlot = makeFreeSlot('mon-1', 1, '2026-12-21T10:00', '2026-12-21T11:30'); // Monday
    const tueSlot = makeFreeSlot('tue-1', 1, '2026-12-22T10:00', '2026-12-22T11:30'); // Tuesday

    const monIds = buildFreeSlotSuggestions({
      destinationId: 'coorg-madikeri',
      departureDateTime: '2026-12-21T08:00',
      day: 1,
      dayFreeSlots: [monSlot],
    })['mon-1'].candidates.map(c => c.attractionId);

    const tueIds = buildFreeSlotSuggestions({
      destinationId: 'coorg-madikeri',
      departureDateTime: '2026-12-22T08:00',
      day: 1,
      dayFreeSlots: [tueSlot],
    })['tue-1'].candidates.map(c => c.attractionId);

    expect(monIds).not.toContain('coorg-madikeri-fort');
    expect(tueIds).toContain('coorg-madikeri-fort');
  });

  it('models split Coorg temples as morning-only and enforces out-of-town durations and stored-only blocks', () => {
    const morningSlot = makeFreeSlot('coorg-am', 2, '2026-12-22T09:00', '2026-12-22T13:30'); // 270m
    const afternoonSlot = makeFreeSlot('coorg-pm', 2, '2026-12-22T14:00', '2026-12-22T17:30'); // 210m
    const shortSlot = makeFreeSlot('coorg-short', 2, '2026-12-22T09:00', '2026-12-22T11:00'); // 120m

    const plans = buildFreeSlotSuggestions({
      destinationId: 'coorg-madikeri',
      departureDateTime: '2026-12-21T08:00',
      day: 2,
      dayFreeSlots: [morningSlot, afternoonSlot],
    });

    const amIds = plans['coorg-am'].candidates.map(c => c.attractionId);
    expect(amIds).toContain('coorg-omkareshwara');
    expect(amIds).toContain('coorg-bhagamandala');
    expect(amIds).toContain('coorg-talakaveri');
    expect(amIds).not.toContain('coorg-dubare');
    expect(amIds).not.toContain('coorg-mandalpatti');

    // Stored-only entities must still exist in catalog
    expect(findCoorgAttractionById('coorg-dubare')).toBeDefined();
    expect(findCoorgAttractionById('coorg-mandalpatti')).toBeDefined();

    // Morning-window-only temples are closed/not eligible in afternoon slot
    const pmIds = plans['coorg-pm'].candidates.map(c => c.attractionId);
    expect(pmIds).not.toContain('coorg-omkareshwara');
    expect(pmIds).not.toContain('coorg-bhagamandala');
    expect(pmIds).toContain('coorg-namdroling');

    // Out-of-town Talakaveri (240m) does not fit in an isolated 120m slot
    const shortPlan = buildFreeSlotSuggestions({
      destinationId: 'coorg-madikeri',
      departureDateTime: '2026-12-21T08:00',
      day: 2,
      dayFreeSlots: [shortSlot],
    });
    const shortIds = shortPlan['coorg-short'].candidates.map(c => c.attractionId);
    expect(shortIds).not.toContain('coorg-talakaveri');
    expect(shortIds).toContain('coorg-omkareshwara');
  });

  it('allows Nandi Hills check-locally stops before 5:30 pm but rejects after/near 6:00 pm closing and stored-only stops', () => {
    const safeSlot = makeFreeSlot('nandi-safe', 1, '2026-12-22T10:00', '2026-12-22T12:00');
    const nearClosingSlot = makeFreeSlot('nandi-near', 1, '2026-12-22T17:00', '2026-12-22T18:30');
    const afterClosingSlot = makeFreeSlot('nandi-late', 1, '2026-12-22T18:15', '2026-12-22T20:00');

    const plans = buildFreeSlotSuggestions({
      destinationId: 'nandi-hills',
      departureDateTime: '2026-12-22T06:30',
      day: 1,
      dayFreeSlots: [safeSlot, nearClosingSlot, afterClosingSlot],
    });

    const safeIds = plans['nandi-safe'].candidates.map(c => c.attractionId);
    expect(safeIds).toEqual([
      'nandi-tipu-drop',
      'nandi-amruth-sarovar',
      'nandi-fort-ruins',
    ]);
    for (const storedId of [
      'nandi-yoga-nandeeshwara',
      'nandi-nehru-nilaya',
      'nandi-muddenahalli',
    ]) {
      expect(findNandiAttractionById(storedId)).toBeDefined();
      expect(safeIds).not.toContain(storedId);
    }

    expect(plans['nandi-near'].candidates).toHaveLength(0);
    expect(plans['nandi-late'].candidates).toHaveLength(0);
    expect(plans['nandi-late'].emptyReason).toBeNull();
  });

  it('never renders Ooty evening empty copy for Coorg or Nandi Hills in ScheduleScreen', () => {
    const coorgInputs = makeInputs('2026-12-26T08:00', '2026-12-28T20:30');
    const nandiInputs = makeInputs('2026-12-26T08:00', '2026-12-27T20:30');

    const coorgHtml = renderScheduleRoute(coorg.id, coorgInputs);
    expect(coorgHtml).toContain(coorg.name);
    expect(coorgHtml).not.toContain(OOTY_EVENING_CLOSED_EMPTY_LINE);
    expect(coorgHtml).not.toContain('data-free-empty-reason');

    const nandiHtml = renderScheduleRoute(nandi.id, nandiInputs);
    expect(nandiHtml).toContain(nandi.name);
    expect(nandiHtml).not.toContain(OOTY_EVENING_CLOSED_EMPTY_LINE);
    expect(nandiHtml).not.toContain('data-free-empty-reason');

    // Evening free slot selector stays silent (null) for Coorg too
    const coorgEveningSlot = makeFreeSlot('coorg-eve', 1, '2026-12-26T18:30', '2026-12-26T20:30');
    const coorgEvePlan = buildFreeSlotSuggestions({
      destinationId: coorg.id,
      departureDateTime: coorgInputs.departureDateTime,
      day: 1,
      dayFreeSlots: [coorgEveningSlot],
      activityOutcomes: evaluateFeasibility(coorg, coorgInputs).activityOutcomes,
    });
    expect(coorgEvePlan['coorg-eve'].suggestion).toBeNull();
    expect(coorgEvePlan['coorg-eve'].emptyReason).toBeNull();
  });
});
