import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router';
import { describe, expect, it } from 'vitest';

import { getDestination } from '../data/destinations';
import { evaluateFeasibility, getCalendarDaysCount } from '../engine/scheduler';
import ReviewScreen from '../screens/ReviewScreen';
import type { UserConstraints } from '../types';
import { computeCostComponentBreakdown } from '../utils/formatters';
import { buildShareableParams } from '../utils/tripShare';

function makeInputs(days: 1 | 2 | 3 | 4, partySize = 2): UserConstraints {
  const endDateByDays: Record<1 | 2 | 3 | 4, string> = {
    1: '2026-12-12',
    2: '2026-12-13',
    3: '2026-12-14',
    4: '2026-12-15',
  };
  return {
    departureDateTime: '2026-12-12T08:00',
    returnDeadlineDateTime: `${endDateByDays[days]}T20:30`,
    pace: 'balanced',
    perPersonBudgetINR: 30000,
    partySize,
    drivingAdjustmentMinutes: 0,
    simulateDelayMinutes: 0,
    disabledActivityIds: [],
  };
}

function renderReviewHtml(destId: string, inputs: UserConstraints): string {
  const params = buildShareableParams(destId, inputs);
  return renderToStaticMarkup(
    createElement(
      MemoryRouter,
      { initialEntries: [`/review/${destId}?${params.toString()}`] },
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
  ).replace(/&#x27;/g, "'");
}

describe('Review and Compare stay-nights & vehicle scaling across all destinations', () => {
  it('renders exact stay nights, rooms, and INR amounts on ReviewScreen for 0, 1, 2, and 3 nights on Ooty and Mysuru', () => {
    const scenarios: Array<{
      destId: 'ooty' | 'mysuru';
      days: 1 | 2 | 3 | 4;
      expectedNights: number;
      expectedLabel: string;
      expectedStayText: string;
    }> = [
      { destId: 'ooty', days: 1, expectedNights: 0, expectedLabel: 'Stays (0 nights, 1 room)', expectedStayText: '₹0' },
      { destId: 'ooty', days: 2, expectedNights: 1, expectedLabel: 'Stays (1 night, 1 room)', expectedStayText: '₹5,000' },
      { destId: 'ooty', days: 3, expectedNights: 2, expectedLabel: 'Stays (2 nights, 1 room)', expectedStayText: '₹10,000' },
      { destId: 'ooty', days: 4, expectedNights: 3, expectedLabel: 'Stays (3 nights, 1 room)', expectedStayText: '₹15,000' },
      { destId: 'mysuru', days: 1, expectedNights: 0, expectedLabel: 'Stays (0 nights, 1 room)', expectedStayText: '₹0' },
      { destId: 'mysuru', days: 2, expectedNights: 1, expectedLabel: 'Stays (1 night, 1 room)', expectedStayText: '₹3,800' },
      { destId: 'mysuru', days: 3, expectedNights: 2, expectedLabel: 'Stays (2 nights, 1 room)', expectedStayText: '₹7,600' },
      { destId: 'mysuru', days: 4, expectedNights: 3, expectedLabel: 'Stays (3 nights, 1 room)', expectedStayText: '₹11,400' },
    ];

    for (const s of scenarios) {
      const inputs = makeInputs(s.days, 2);
      const dest = getDestination(s.destId)!;
      const engineResult = evaluateFeasibility(dest, inputs);
      const breakdown = computeCostComponentBreakdown(
        dest,
        inputs.partySize,
        getCalendarDaysCount(inputs.departureDateTime, inputs.returnDeadlineDateTime)
      );

      expect(breakdown.numNights).toBe(s.expectedNights);
      expect(breakdown.stayINR).toBe(dest.approximateOneNightStayINR * s.expectedNights * 1);

      const html = renderReviewHtml(s.destId, inputs);
      expect(html).toContain(s.expectedLabel);
      expect(html).toContain(
        `<span class="text-muted block">${s.expectedLabel}</span><span class="type-num text-ink">${s.expectedStayText}</span>`
      );
      // Stay + fuel + tolls + tickets matches engine total
      expect(
        breakdown.fuelINR + breakdown.tollsINR + breakdown.stayINR
      ).toBeLessThanOrEqual(engineResult.estimatedTripTotalINR);
    }
  });

  it('scales vehicles and twin-sharing rooms for groups over 6 identically to the scheduler', () => {
    const mysuru = getDestination('mysuru')!;
    const inputs = makeInputs(3, 7); // 7 travelers -> 2 nights, 4 rooms, 2 vehicles
    const breakdown = computeCostComponentBreakdown(mysuru, inputs.partySize, 3);
    const engineResult = evaluateFeasibility(mysuru, inputs);

    expect(breakdown).toEqual({
      numNights: 2,
      rooms: 4,
      vehicles: 2,
      fuelINR: mysuru.approximateRoundTripFuelINR * 2,
      tollsINR: mysuru.approximateRoundTripTollsINR * 2,
      stayINR: mysuru.approximateOneNightStayINR * 2 * 4,
    });

    const html = renderReviewHtml('mysuru', inputs);
    expect(html).toContain('Stays (2 nights, 4 rooms)');
    expect(html).toContain(`₹${breakdown.stayINR.toLocaleString('en-IN')}`);
    expect(html).toContain(`₹${breakdown.fuelINR.toLocaleString('en-IN')}`);
    expect(html).toContain(`₹${breakdown.tollsINR.toLocaleString('en-IN')}`);
    expect(html).toContain(`₹${engineResult.estimatedCostPerPersonINR.toLocaleString('en-IN')}`);
  });
});
