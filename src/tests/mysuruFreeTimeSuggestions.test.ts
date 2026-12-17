import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router';
import { describe, expect, it, vi } from 'vitest';
import { getDestination } from '../data/destinations';
import { findOotyAttractionById } from '../data/ootyData';
import { evaluateFeasibility } from '../engine/scheduler';
import type { TimetableEntry, UserConstraints } from '../types';
import {
  OOTY_EVENING_CLOSED_EMPTY_LINE,
  buildFreeSlotSuggestions,
  buildOotyFreeSlotSuggestions,
  hasFreeSlotSuggestions,
} from '../utils/freeTimeSuggestions';
import { evaluateOotyHoursWarning } from '../utils/ootyHoursWarnings';
import { buildShareableParams } from '../utils/tripShare';

vi.mock('../components/TripMap', () => ({
  default: () => null,
}));

import TripTimelineDayList from '../components/trip/TripTimelineDayList';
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

describe('Mysuru free-slot suggestions & generic selector parity', () => {
  const mysuru = getDestination('mysuru')!;
  const ooty = getDestination('ooty')!;

  it('reports destination suggestion support cleanly and leaves Ooty output byte-identical', () => {
    expect(hasFreeSlotSuggestions('ooty')).toBe(true);
    expect(hasFreeSlotSuggestions('mysuru')).toBe(true);
    expect(hasFreeSlotSuggestions('coorg-madikeri')).toBe(true);
    expect(hasFreeSlotSuggestions('nandi-hills')).toBe(true);
    expect(hasFreeSlotSuggestions('unknown-destination')).toBe(false);

    for (const inputs of [
      makeInputs('2026-12-12T08:00', '2026-12-13T20:30'),
      makeInputs('2026-12-26T08:00', '2026-12-28T20:30'),
    ]) {
      const ootyRes = evaluateFeasibility(ooty, inputs);
      for (const day of [1, 2, 3]) {
        const daySlots = ootyRes.timeline.filter(t => t.day === day && t.category === 'FREE');
        if (daySlots.length === 0) continue;
        const viaOoty = buildOotyFreeSlotSuggestions({
          destinationId: 'ooty',
          departureDateTime: inputs.departureDateTime,
          day,
          dayFreeSlots: daySlots,
          customActivities: [],
          activityOutcomes: ootyRes.activityOutcomes,
        });
        const viaGeneric = buildFreeSlotSuggestions({
          destinationId: 'ooty',
          departureDateTime: inputs.departureDateTime,
          day,
          dayFreeSlots: daySlots,
          customActivities: [],
          activityOutcomes: ootyRes.activityOutcomes,
        });
        expect(JSON.stringify(viaGeneric)).toBe(JSON.stringify(viaOoty));
      }
    }
  });

  it('excludes Tuesday-closed attractions (Zoo, Karanji Lake, Rail Museum) only on Tuesdays', () => {
    const monSlot = makeFreeSlot('mon-day', 1, '2026-12-14T10:15', '2026-12-14T15:00');
    const tueSlot = makeFreeSlot('tue-day', 1, '2026-12-15T10:15', '2026-12-15T15:00');

    const monPlans = buildFreeSlotSuggestions({
      destinationId: 'mysuru',
      departureDateTime: '2026-12-14T08:00',
      day: 1,
      dayFreeSlots: [monSlot],
    });
    const tuePlans = buildFreeSlotSuggestions({
      destinationId: 'mysuru',
      departureDateTime: '2026-12-15T08:00',
      day: 1,
      dayFreeSlots: [tueSlot],
    });

    const monIds = monPlans['mon-day'].candidates.map(c => c.attractionId);
    const tueIds = tuePlans['tue-day'].candidates.map(c => c.attractionId);

    // Control: on Monday, Zoo, Karanji, Rail Museum are all eligible
    expect(monIds).toContain('mysuru-zoo');
    expect(monIds).toContain('mysuru-karanji-lake');
    expect(monIds).toContain('mysuru-rail-museum');

    // Tuesday: all three Tuesday-closed attractions are excluded cleanly
    expect(tueIds).not.toContain('mysuru-zoo');
    expect(tueIds).not.toContain('mysuru-karanji-lake');
    expect(tueIds).not.toContain('mysuru-rail-museum');

    // Open Tuesday attractions remain eligible (St. Philomena's, Jaganmohan)
    expect(tueIds).toContain('mysuru-st-philomenas');
    expect(tueIds).toContain('mysuru-jaganmohan-palace');
  });

  it('never suggests stored-only Lalitha Mahal, Daria Daulat, or Brindavan Gardens and emits no Mysuru evening-closed line', () => {
    const daySlots = [
      makeFreeSlot('morning', 1, '2026-12-12T08:00', '2026-12-12T12:30'),
      makeFreeSlot('afternoon', 1, '2026-12-12T12:45', '2026-12-12T17:00'),
      makeFreeSlot('evening', 1, '2026-12-12T18:45', '2026-12-12T21:00'),
    ];
    for (const date of ['2026-12-12', '2026-12-13', '2026-12-14', '2026-12-15']) {
      const slots = daySlots.map(s => ({
        ...s,
        startTime: `${date}${s.startTime.slice(10)}`,
        endTime: `${date}${s.endTime.slice(10)}`,
      }));
      const plans = buildFreeSlotSuggestions({
        destinationId: 'mysuru',
        departureDateTime: `${date}T08:00`,
        day: 1,
        dayFreeSlots: slots,
      });
      for (const plan of Object.values(plans)) {
        const ids = plan.candidates.map(c => c.attractionId);
        expect(ids).not.toContain('mysuru-lalitha-mahal');
        expect(ids).not.toContain('mysuru-daria-daulat');
        expect(ids).not.toContain('mysuru-brindavan-gardens');
        expect(plan.emptyReason).toBeNull();
      }
      expect(plans['evening'].suggestion).toBeNull();
      expect(plans['evening'].emptyReason).toBeNull();
    }
  });

  it('enforces Sunday Mass gap for St. Philomena, Zoo 16:30 cutoff, and split-day morning windows', () => {
    // Sunday 10:00-12:00 (2h): St. Philomena opens at 11:30 Sun -> excluded at 10:00
    // Sunday 12:45-14:36 (1h 51m): St. Philomena fits cleanly -> included; Chamundi/Srirangapatna closed afternoon
    const sunSlots = [
      makeFreeSlot('sun-morning', 2, '2026-12-13T10:00', '2026-12-13T12:00'),
      makeFreeSlot('sun-midday', 2, '2026-12-13T12:45', '2026-12-13T14:36'),
      makeFreeSlot('mon-late-afternoon', 3, '2026-12-14T14:15', '2026-12-14T18:00'),
    ];
    const plans = buildFreeSlotSuggestions({
      destinationId: 'mysuru',
      departureDateTime: '2026-12-12T08:00',
      day: 2,
      dayFreeSlots: [sunSlots[0], sunSlots[1]],
    });
    expect(plans['sun-morning'].candidates.map(c => c.attractionId)).not.toContain(
      'mysuru-st-philomenas'
    );
    expect(plans['sun-midday'].candidates.map(c => c.attractionId)).toContain(
      'mysuru-st-philomenas'
    );
    expect(plans['sun-midday'].candidates.map(c => c.attractionId)).not.toContain(
      'mysuru-chamundi-hill'
    );
    expect(plans['sun-midday'].candidates.map(c => c.attractionId)).not.toContain(
      'mysuru-srirangapatna-temple'
    );

    // Late Monday afternoon: Zoo (195m ending 17:30 > close-30m / 16:30 cutoff) and morning temples excluded
    const latePlans = buildFreeSlotSuggestions({
      destinationId: 'mysuru',
      departureDateTime: '2026-12-12T08:00',
      day: 3,
      dayFreeSlots: [sunSlots[2]],
    });
    const lateIds = latePlans['mon-late-afternoon'].candidates.map(c => c.attractionId);
    expect(lateIds).not.toContain('mysuru-zoo');
    expect(lateIds).not.toContain('mysuru-chamundi-hill');
    expect(lateIds).not.toContain('mysuru-srirangapatna-temple');
  });

  it('renders Mysuru Day 2 suggestions silently on Day 1 evening, respects guest=1, and keeps ScheduleScreen wiring parity', () => {
    const weekendInputs = makeInputs('2026-12-12T08:00', '2026-12-13T20:30');
    const res = evaluateFeasibility(mysuru, weekendInputs);

    const day2Html = renderToStaticMarkup(
      createElement(TripTimelineDayList, {
        dest: mysuru,
        currentInputs: weekendInputs,
        result: res,
        availableDays: [1, 2],
        activeDay: 2,
        currentActiveDay: 2,
        activeTab: 'schedule',
        onSelectDay: noop,
        onSelectTab: noop,
        onOpenVisitEditorForActivity: noop,
        onOpenVisitEditorForFreeTime: noop,
        onOpenMoveModal: noop,
        onRemoveCustomActivity: noop,
        onToggleActivity: noop,
        onOpenTransferModal: noop,
        onAcceptCuratedSuggestion: () => 'custom_mys_1',
        isGuestView: false,
      })
    );
    expect(day2Html).toContain('data-free-suggestion-card="mysuru-chamundi-hill"');
    expect(day2Html).toContain('data-free-suggestion-card="mysuru-st-philomenas"');
    expect(day2Html).toContain('Suggested');
    expect(day2Html).toContain('Add to Day 2');
    expect(day2Html).toContain('Swap');
    expect(day2Html).not.toContain('data-free-suggestion-card="mysuru-brindavan-gardens"');
    expect(day2Html).not.toContain('data-free-empty-reason');
    expect(day2Html).not.toContain(OOTY_EVENING_CLOSED_EMPTY_LINE);

    // Day 1 ScheduleScreen on Mysuru has zero evening empty line & zero Lalitha/Daria suggestions
    const query = buildShareableParams('mysuru', weekendInputs).toString();
    const day1RouteHtml = renderToStaticMarkup(
      createElement(
        MemoryRouter,
        { initialEntries: [`/schedule/mysuru?${query}`] },
        createElement(
          Routes,
          null,
          createElement(Route, {
            path: '/schedule/:id',
            element: createElement(ScheduleScreen, { inputs: weekendInputs, setInputs: noop }),
          })
        )
      )
    );
    expect(day1RouteHtml).toContain('Mysuru');
    expect(day1RouteHtml).not.toContain('data-free-empty-reason');
    expect(day1RouteHtml).not.toContain(OOTY_EVENING_CLOSED_EMPTY_LINE);
    expect(day1RouteHtml).not.toContain('data-free-suggestion-card=');

    // Guest=1 hides Mysuru Day 2 suggestion cards completely
    const guestDay2Html = renderToStaticMarkup(
      createElement(TripTimelineDayList, {
        dest: mysuru,
        currentInputs: weekendInputs,
        result: res,
        availableDays: [1, 2],
        activeDay: 2,
        currentActiveDay: 2,
        activeTab: 'schedule',
        onSelectDay: noop,
        onSelectTab: noop,
        onOpenVisitEditorForActivity: noop,
        onOpenVisitEditorForFreeTime: noop,
        onOpenMoveModal: noop,
        onRemoveCustomActivity: noop,
        onToggleActivity: noop,
        onOpenTransferModal: noop,
        onAcceptCuratedSuggestion: () => undefined,
        isGuestView: true,
      })
    );
    expect(guestDay2Html).not.toContain('data-free-suggestion-card=');
  });

  it('does not suggest a check-locally place (Jaganmohan) in slots ending inside the near-closing margin or after 5:00 pm', () => {
    const safeSlot = makeFreeSlot('safe-pm', 1, '2026-12-14T14:30', '2026-12-14T16:15');
    const nearClosingSlot = makeFreeSlot('near-close-pm', 1, '2026-12-14T15:15', '2026-12-14T17:00');
    const pastClosingSlot = makeFreeSlot('after-close-pm', 1, '2026-12-14T16:00', '2026-12-14T18:00');

    const safeIds = buildFreeSlotSuggestions({
      destinationId: 'mysuru',
      departureDateTime: '2026-12-14T08:00',
      day: 1,
      dayFreeSlots: [safeSlot],
    })['safe-pm'].candidates.map(c => c.attractionId);
    expect(safeIds).toContain('mysuru-jaganmohan-palace');

    const nearClosingIds = buildFreeSlotSuggestions({
      destinationId: 'mysuru',
      departureDateTime: '2026-12-14T08:00',
      day: 1,
      dayFreeSlots: [nearClosingSlot],
    })['near-close-pm'].candidates.map(c => c.attractionId);
    expect(nearClosingIds).not.toContain('mysuru-jaganmohan-palace');

    const pastClosingIds = buildFreeSlotSuggestions({
      destinationId: 'mysuru',
      departureDateTime: '2026-12-14T08:00',
      day: 1,
      dayFreeSlots: [pastClosingSlot],
    })['after-close-pm'].candidates.map(c => c.attractionId);
    expect(pastClosingIds).not.toContain('mysuru-jaganmohan-palace');
  });

  it('suggests Zoo at 10:15 am Monday but excludes it in a late-afternoon slot', () => {
    const monMorningSlot = makeFreeSlot('zoo-am', 1, '2026-12-14T10:15', '2026-12-14T14:00');
    const monCutoffSlot = makeFreeSlot('zoo-cutoff', 1, '2026-12-14T16:30', '2026-12-14T20:15');

    const amIds = buildFreeSlotSuggestions({
      destinationId: 'mysuru',
      departureDateTime: '2026-12-14T08:00',
      day: 1,
      dayFreeSlots: [monMorningSlot],
    })['zoo-am'].candidates.map(c => c.attractionId);
    expect(amIds).toContain('mysuru-zoo');

    const cutoffIds = buildFreeSlotSuggestions({
      destinationId: 'mysuru',
      departureDateTime: '2026-12-14T08:00',
      day: 1,
      dayFreeSlots: [monCutoffSlot],
    })['zoo-cutoff'].candidates.map(c => c.attractionId);
    expect(cutoffIds).not.toContain('mysuru-zoo');
  });

  it('keeps Ooty on the strict status === "none" rule so excluded info-notice cases remain excluded', () => {
    const needleRock = findOotyAttractionById('ooty-needle-rock');
    expect(needleRock).toBeDefined();
    const assessment = evaluateOotyHoursWarning(needleRock!, '09:30', '13:15', 0);
    expect(assessment.status).toBe('arrive-before');
    expect(assessment.notices).toEqual([
      {
        code: 'arrive-before',
        severity: 'info',
        text: 'Arrive before 5:00 pm (seen Dec 2026, check locally)',
      },
    ]);

    // Needle Rock (225m, 07:00-17:00, mustArriveBefore 17:00) emits only arrive-before info at 09:30,
    // which Mysuru allows via allowedInfoNoticeCodes but Ooty must keep excluded.
    const ootyFullSunSlot = makeFreeSlot('ooty-strict-sun', 2, '2026-12-27T09:30', '2026-12-27T17:00');
    const ootyIds = buildFreeSlotSuggestions({
      destinationId: 'ooty',
      departureDateTime: '2026-12-26T08:00',
      day: 2,
      dayFreeSlots: [ootyFullSunSlot],
    })['ooty-strict-sun'].candidates.map(c => c.attractionId);
    expect(ootyIds).not.toContain('ooty-needle-rock');
  });
});
