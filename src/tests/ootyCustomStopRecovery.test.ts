import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router';
import { describe, expect, it, vi } from 'vitest';

vi.mock('../components/TripMap', () => ({ default: () => null }));

import { getDestination } from '../data/destinations';
import { findOotyAttractionByName } from '../data/ootyData';
import ReviewScreen from '../screens/ReviewScreen';
import ScheduleScreen from '../screens/ScheduleScreen';
import { buildShareableParams, parseShareableTrip } from '../utils/tripShare';
import type { UserConstraints } from '../types';

function makeConstraintsWithCustomOotyStops(): UserConstraints {
  return {
    departureDateTime: '2026-12-12T08:00',
    returnDeadlineDateTime: '2026-12-14T20:30',
    pace: 'balanced',
    perPersonBudgetINR: 20000,
    partySize: 2,
    drivingAdjustmentMinutes: 0,
    simulateDelayMinutes: 0,
    disabledActivityIds: [],
    customActivities: [
      {
        id: 'custom_1734200000001',
        day: 1,
        name: 'Ooty Lake and Boat House',
        durationMinutes: 75,
        costPerPersonINR: 0,
        transferMinutes: 0,
      },
      {
        id: 'custom_1734200000002',
        day: 2,
        name: 'Government Rose Garden',
        durationMinutes: 75,
        costPerPersonINR: 100,
        transferMinutes: 0,
      },
    ],
  };
}

describe('Ooty curated custom-stop share link name-match recovery (Commit 2)', () => {
  it('keeps destinations.ts Ooty activities strictly unchanged and decodes custom stops via ca= without modifying tripShare', () => {
    const ooty = getDestination('ooty')!;
    expect(ooty.activities.map(a => a.id)).toEqual(['ooty-botanical', 'ooty-doddabetta']);
    expect(ooty.activities[0]).toMatchObject({ durationMinutes: 120, costPerPersonINR: 50, localTransferMinutes: 30 });
    expect(ooty.activities[1]).toMatchObject({ durationMinutes: 90, costPerPersonINR: 30, localTransferMinutes: 45 });

    const params = buildShareableParams('ooty', makeConstraintsWithCustomOotyStops());
    const parsed = parseShareableTrip(params, 'ooty');
    expect(parsed.valid).toBe(true);
    if (!parsed.valid) return;

    expect(parsed.data.inputs.customActivities).toHaveLength(2);
    expect(parsed.data.inputs.customActivities![0]).toMatchObject({
      id: 'custom_1',
      name: 'Ooty Lake and Boat House',
      durationMinutes: 75,
      costPerPersonINR: 0,
    });
    expect(findOotyAttractionByName('Ooty Lake and Boat House')?.id).toBe('ooty-boat-house');
  });

  it('restores hours, fee text (never Free for check-at-gate), and nearby 5 km food/fuel on Trip & Review after share decode', () => {
    const params = buildShareableParams('ooty', makeConstraintsWithCustomOotyStops());
    const query = params.toString();

    const scheduleHtml = renderToStaticMarkup(
      createElement(
        MemoryRouter,
        { initialEntries: [`/schedule/ooty?${query}`] },
        createElement(
          Routes,
          null,
          createElement(Route, {
            path: '/schedule/:id',
            element: createElement(ScheduleScreen, {
              inputs: makeConstraintsWithCustomOotyStops(),
              setInputs: () => {},
            }),
          })
        )
      )
    ).replace(/&#x27;/g, "'");

    expect(scheduleHtml).toContain('Ooty Lake and Boat House');
    expect(scheduleHtml).toContain('Usually 9:00 am to 6:00 pm, seen Dec 2026, check locally');
    expect(scheduleHtml).toContain('Fees vary, check at the gate');
    expect(scheduleHtml).toContain('Food &amp; fuel within 5 km: Ooty Coffee House (10 min)');

    const reviewHtml = renderToStaticMarkup(
      createElement(
        MemoryRouter,
        { initialEntries: [`/review/ooty?${query}`] },
        createElement(
          Routes,
          null,
          createElement(Route, {
            path: '/review/:id',
            element: createElement(ReviewScreen, {
              inputs: makeConstraintsWithCustomOotyStops(),
              setInputs: () => {},
            }),
          })
        )
      )
    ).replace(/&#x27;/g, "'");

    expect(reviewHtml).toContain('Ooty Lake and Boat House');
    expect(reviewHtml).toContain('Fees vary, check at the gate');
    expect(reviewHtml).toContain('₹100 (official-site listing; additional fees might apply)');
    expect(reviewHtml).not.toContain('75m · Free');
    expect(reviewHtml).not.toContain('1h 15m · Free');
  });
});
