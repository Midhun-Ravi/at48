import { createElement } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router';
import { getDestination } from '../data/destinations';
import { OOTY_ROUTE_BRIEF, getOotyCompareSummary } from '../data/ootyData';
import { getDestinationGuide } from '../data/destinationGuides';
import CompareScreen from '../screens/CompareScreen';
import ReviewScreen from '../screens/ReviewScreen';
import ScheduleScreen from '../screens/ScheduleScreen';
import type { UserConstraints } from '../types';

vi.mock('../components/TripMap', () => ({
  default: () => createElement('div', { 'data-testid': 'mock-trip-map' }),
}));

function buildConstraintsForDays(days: 1 | 2 | 3 | 4): UserConstraints {
  const endDateByDays: Record<1 | 2 | 3 | 4, string> = {
    1: '2026-12-12',
    2: '2026-12-13',
    3: '2026-12-14',
    4: '2026-12-15',
  };
  return {
    departureDateTime: '2026-12-12T08:00',
    returnDeadlineDateTime: `${endDateByDays[days]}T20:30`,
    partySize: 2,
    pace: 'balanced',
    perPersonBudgetINR: 25000,
    drivingAdjustmentMinutes: 0,
    simulateDelayMinutes: 0,
    disabledActivityIds: [],
  };
}

function renderCompareHtml(days: 1 | 2 | 3 | 4): string {
  const inputs = buildConstraintsForDays(days);
  return renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: ['/compare?select=ooty'] },
      createElement(
        Routes,
        null,
        createElement(Route, {
          path: '/compare',
          element: createElement(CompareScreen, {
            inputs,
            setInputs: () => {},
          }),
        })
      )
    )
  );
}

function renderReviewOotyHtml(): string {
  const inputs = buildConstraintsForDays(2);
  const url =
    '/review/ooty?dep=2026-12-12T08:00&ret=2026-12-13T20:30&party=2&pace=balanced&budget=25000&origin=MG%20Road%2C%20Bengaluru';
  return renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: [url] },
      createElement(
        Routes,
        null,
        createElement(Route, {
          path: '/review/:id',
          element: createElement(ReviewScreen, {
            inputs,
            setInputs: () => {},
          }),
        })
      )
    )
  );
}

function renderScheduleOotyHtml(): string {
  const inputs = buildConstraintsForDays(2);
  const url =
    '/schedule/ooty?dep=2026-12-12T08:00&ret=2026-12-13T20:30&party=2&pace=balanced&budget=25000&origin=MG%20Road%2C%20Bengaluru';
  return renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: [url] },
      createElement(
        Routes,
        null,
        createElement(Route, {
          path: '/schedule/:id',
          element: createElement(ScheduleScreen, {
            inputs,
            setInputs: () => {},
          }),
        })
      )
    )
  );
}

describe('Ooty Gudalur route switch (Step 2b)', () => {
  it('Guard 1: destinations.ts Ooty values match OOTY_ROUTE_BRIEF and keep curfew offsets unchanged', () => {
    const ooty = getDestination('ooty');
    expect(ooty).toBeDefined();
    expect(ooty!.oneWayDistanceKm).toBe(OOTY_ROUTE_BRIEF.plannedOneWayDistanceKm);
    expect(ooty!.baselineOneWayDriveMinutes).toBe(
      OOTY_ROUTE_BRIEF.plannedBaselineOneWayDriveMinutes
    );
    expect(ooty!.routeName).toBe('Mysuru, Bandipur and Gudalur');
    expect(ooty!.honestDriveRangeLabel).toBe(OOTY_ROUTE_BRIEF.honestDriveRangeText);
    expect(ooty!.beforeYouGoNote).toBe(OOTY_ROUTE_BRIEF.preTripGuidanceNote);
    expect(ooty!.routeRestriction?.outboundCheckpointOffsetMinutes).toBe(318);
    expect(ooty!.routeRestriction?.inboundCheckpointOffsetMinutes).toBe(188);
    expect(ooty!.routeRestriction?.checkpointTraversalMinutes).toBe(31);
  });

  it('Guard 2a: /compare renders 305 km, Gudalur route, honest range, before-you-go note, and approved 1-4 day summaries with no Kalhatty/hairpin copy', () => {
    const expectedSummaryStarts: Record<1 | 2 | 3 | 4, string> = {
      1: 'About 15 hours or more of round-trip driving via Mysuru, Bandipur and Gudalur, plus the Bandipur night closure, make a 1-day trip impractical. Plan at least 2 to 4 days.',
      2: 'About 7h 45m each way, up to 9h on busy days, via Mysuru, Bandipur and Gudalur. Doable for a quick 2-day visit, though the Bandipur night closure needs careful timing. 3 to 4 days recommended.',
      3: 'Ideal duration for Ooty. Three days absorb the drive via Gudalur (about 7h 45m each way, up to 9h on busy days) and leave a full day for the hills.',
      4: 'A great fit for 4 days via Gudalur, with two full middle days to explore Ooty at an unhurried pace.',
    };

    const expectedRangeByDay: Record<1 | 2 | 3 | 4, string> = {
      1: 'about 7h 45m, up to 9h on busy days',
      2: '7h 45m each way, up to 9h on busy days',
      3: '7h 45m each way, up to 9h on busy days',
      4: 'about 7h 45m, up to 9h on busy days',
    };

    for (const days of [1, 2, 3, 4] as const) {
      const html = renderCompareHtml(days);
      expect(html).toContain('305 km');
      expect(html).toContain('via Mysuru, Bandipur and Gudalur');
      expect(html).toContain(expectedRangeByDay[days]);
      expect(html).toContain('Before you go');
      expect(html).toContain(OOTY_ROUTE_BRIEF.preTripGuidanceNote);
      expect(html).toContain(expectedSummaryStarts[days]);
      if (days === 1) {
        expect(html).toContain('Note:');
      }
      expect(html).not.toContain('36 hairpin bends');
      expect(html).not.toContain('6.5–7.5h');
      expect(html).not.toContain('6.5-7.5h');
    }
  });

  it('Guard 2c: getOotyCompareSummary keeps 4-day copy for 4 days and uses longer-trip copy for 5 and 6 day windows', () => {
    const longerTripSummary =
      'A great fit for a longer trip via Gudalur, with full middle days to explore Ooty at an unhurried pace.';
    expect(getOotyCompareSummary(4)).toBe(
      'A great fit for 4 days via Gudalur, with two full middle days to explore Ooty at an unhurried pace.'
    );
    expect(getOotyCompareSummary(5)).toBe(longerTripSummary);
    expect(getOotyCompareSummary(6)).toBe(longerTripSummary);
  });

  it('Guard 2b: /review renders the honest drive range and Before you go note, while /schedule does not', () => {
    const reviewHtml = renderReviewOotyHtml();
    expect(reviewHtml).toContain('305 km');
    expect(reviewHtml).toContain('about 7h 45m, up to 9h on busy days');
    expect(reviewHtml).toContain('Before you go:');
    expect(reviewHtml).toContain(OOTY_ROUTE_BRIEF.preTripGuidanceNote);

    const scheduleHtml = renderScheduleOotyHtml();
    expect(scheduleHtml).not.toContain('Before you go:');
    expect(scheduleHtml).not.toContain('about 7h 45m, up to 9h on busy days');
  });

  it('Guard 3: destinationGuides.ts Ooty guide uses Gudalur route and Kalhatty closure caution', () => {
    const guide = getDestinationGuide('ooty-nilgiris', 2, 'balanced');
    expect(guide).toBeDefined();
    expect(guide!.idealDuration).toBe(
      'Ideal for 2 to 4 calendar days. Route is via Mysuru, Bandipur and Gudalur, requiring strict daylight transit.'
    );
    expect(guide!.practicalCautions).toContain(
      'Route is via Gudalur. The Kalhatty road is reported closed to non-local vehicles, so check current rules before you go.'
    );
    expect(guide!.practicalCautions.join(' ')).not.toContain('36 steep hairpin bends');
  });
});
