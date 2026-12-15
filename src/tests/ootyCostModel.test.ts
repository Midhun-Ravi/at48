import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router';
import { describe, expect, it } from 'vitest';

import { getDestination } from '../data/destinations';
import { evaluateFeasibility } from '../engine/scheduler';
import CompareScreen from '../screens/CompareScreen';
import ReviewScreen from '../screens/ReviewScreen';
import type { UserConstraints } from '../types';
import {
  OOTY_COST_INPUTS,
  OOTY_EXCLUDED_COST_DISCLOSURES,
  OOTY_FUEL_HIGH_INR,
  OOTY_FUEL_LOW_INR,
  OOTY_ROUND_TRIP_FUEL_INR,
  OOTY_ROUND_TRIP_TOLLS_INR,
  computeExpresswayTollsINR,
  computeFuelINR,
  computeOotyPerPersonRange,
  formatOotyCostBasisText,
  formatOotyCostRangeText,
  roundToNearest50,
} from '../utils/ootyCostModel';
import { buildShareableParams } from '../utils/tripShare';

function makeConstraints(days: 1 | 2 | 3 | 4, partySize = 2): UserConstraints {
  const endByDays: Record<1 | 2 | 3 | 4, string> = {
    1: '2026-12-12',
    2: '2026-12-13',
    3: '2026-12-14',
    4: '2026-12-15',
  };
  return {
    departureDateTime: '2026-12-12T08:00',
    returnDeadlineDateTime: `${endByDays[days]}T20:30`,
    pace: 'balanced',
    perPersonBudgetINR: 30000,
    partySize,
    drivingAdjustmentMinutes: 0,
    simulateDelayMinutes: 0,
    disabledActivityIds: [],
  };
}

describe('Ooty 305 km sourced cost formula & UI disclosure (Commit 3)', () => {
  it('pins every sourced input with unit, checkedOn date, source metadata, and kind', () => {
    expect(OOTY_COST_INPUTS.roundTripKm).toMatchObject({
      value: 610,
      unit: 'km',
      checkedOn: '2026-12-10',
      kind: 'listing',
    });
    expect(OOTY_COST_INPUTS.petrolPricePerLitreINR).toMatchObject({
      value: 111.68,
      unit: 'INR/L',
      sourceUrl: 'https://www.businesstoday.in/fuel-price/petrol-price-in-bangalore-today',
      checkedOn: '2026-12-15',
      kind: 'listing',
    });
    expect(OOTY_COST_INPUTS.planningMileageKmPerLitre).toMatchObject({
      value: 12,
      unit: 'km/L',
      checkedOn: '2026-12-15',
      kind: 'assumption',
    });
    expect(OOTY_COST_INPUTS.mileageLowKmPerLitre.value).toBe(14);
    expect(OOTY_COST_INPUTS.mileageHighKmPerLitre.value).toBe(10);
    expect(OOTY_COST_INPUTS.expresswayTollPerSingleJourneyINR).toMatchObject({
      value: 370,
      unit: 'INR',
      sourceUrl:
        'https://newskarnataka.com/bengaluru/bengaluru-mysuru-toll-charges-hiked-again-in-just-three-months-2/24072026/',
      checkedOn: '2026-12-15',
      kind: 'listing',
    });
    expect(OOTY_COST_INPUTS.expresswaySingleJourneysCount.value).toBe(2);
    expect(OOTY_COST_INPUTS.stayPerNightINR.value).toBe(5000);
    expect(OOTY_COST_INPUTS.botanicalEntryINR.value).toBe(50);
    expect(OOTY_COST_INPUTS.doddabettaEntryINR.value).toBe(30);
    expect(OOTY_EXCLUDED_COST_DISCLOSURES.nilgirisEntryOrGreenTax).toContain('150 to ₹300');
  });

  it('rounds fuel to nearest 50, outputs 5700 / 740, syncs destinations.ts, and computes 14..10 km/L per-person range', () => {
    expect(roundToNearest50(5677.07)).toBe(5700);
    expect(roundToNearest50(4866.06)).toBe(4850);
    expect(roundToNearest50(6812.48)).toBe(6800);

    expect(computeFuelINR(610, 12, 111.68)).toBe(5700);
    expect(OOTY_ROUND_TRIP_FUEL_INR).toBe(5700);
    expect(OOTY_FUEL_LOW_INR).toBe(4850);
    expect(OOTY_FUEL_HIGH_INR).toBe(6800);
    expect(computeExpresswayTollsINR(370, 2)).toBe(740);
    expect(OOTY_ROUND_TRIP_TOLLS_INR).toBe(740);

    const ooty = getDestination('ooty')!;
    expect(ooty.approximateRoundTripFuelINR).toBe(OOTY_ROUND_TRIP_FUEL_INR);
    expect(ooty.approximateRoundTripTollsINR).toBe(OOTY_ROUND_TRIP_TOLLS_INR);

    // 2-day Ooty (1 night 5000 + Botanical 100): base 5700+740+5000+100 = 11540 (5770/person)
    // Low (14 km/L = 4850 fuel): 10690 -> 5345/person; High (10 km/L = 6800 fuel): 12640 -> 6320/person
    const r2 = evaluateFeasibility(ooty, makeConstraints(2));
    expect(r2.estimatedTripTotalINR).toBe(11540);
    expect(r2.estimatedCostPerPersonINR).toBe(5770);
    expect(computeOotyPerPersonRange(r2.estimatedTripTotalINR, 2, 1)).toEqual({
      perPersonLowINR: 5345,
      perPersonHighINR: 6320,
    });

    // 3-day Ooty (2 nights 10000 + tickets 160): base 5700+740+10000+160 = 16600 (8300/person)
    const r3 = evaluateFeasibility(ooty, makeConstraints(3));
    expect(r3.estimatedTripTotalINR).toBe(16600);
    expect(r3.estimatedCostPerPersonINR).toBe(8300);
    expect(computeOotyPerPersonRange(r3.estimatedTripTotalINR, 2, 1)).toEqual({
      perPersonLowINR: 7875,
      perPersonHighINR: 8850,
    });
  });

  it('renders approved Ooty basis & range lines on ReviewScreen, keeps Mysuru/Nandi/Coorg untouched, and leaves non-Ooty free of Ooty copy', () => {
    const ooty = getDestination('ooty')!;
    const inputs2 = makeConstraints(2);
    const params = buildShareableParams('ooty', inputs2);
    const reviewOotyHtml = renderToStaticMarkup(
      createElement(
        MemoryRouter,
        { initialEntries: [`/review/ooty?${params.toString()}`] },
        createElement(
          Routes,
          null,
          createElement(Route, {
            path: '/review/:id',
            element: createElement(ReviewScreen, { inputs: inputs2, setInputs: () => {} }),
          })
        )
      )
    ).replace(/&#x27;/g, "'");

    expect(reviewOotyHtml).toContain(formatOotyCostBasisText());
    expect(reviewOotyHtml).toContain(formatOotyCostRangeText(5345, 6320));
    expect(reviewOotyHtml).toContain('₹5,770');

    // Non-Ooty destinations keep their original fuel/tolls/stays and zero Ooty basis/range text
    const mysuru = getDestination('mysuru')!;
    const nandi = getDestination('nandi-hills')!;
    const coorg = getDestination('coorg-madikeri')!;
    expect([mysuru.approximateRoundTripFuelINR, mysuru.approximateRoundTripTollsINR]).toEqual([2800, 660]);
    expect([nandi.approximateRoundTripFuelINR, nandi.approximateRoundTripTollsINR]).toEqual([1200, 230]);
    expect([coorg.approximateRoundTripFuelINR, coorg.approximateRoundTripTollsINR]).toEqual([4800, 660]);

    const mysuruParams = buildShareableParams('mysuru', inputs2);
    const reviewMysuruHtml = renderToStaticMarkup(
      createElement(
        MemoryRouter,
        { initialEntries: [`/review/mysuru?${mysuruParams.toString()}`] },
        createElement(
          Routes,
          null,
          createElement(Route, {
            path: '/review/:id',
            element: createElement(ReviewScreen, { inputs: inputs2, setInputs: () => {} }),
          })
        )
      )
    );
    expect(reviewMysuruHtml).not.toContain('About 610 km round trip');
    expect(reviewMysuruHtml).not.toContain("depending on your car's mileage");
    expect(ooty).toBeDefined();
    expect(CompareScreen).toBeDefined();
  });
});
