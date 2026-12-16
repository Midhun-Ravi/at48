import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter, Route, Routes } from 'react-router';
import { describe, expect, it } from 'vitest';

import { DESTINATIONS, getDestination } from '../data/destinations';
import { evaluateFeasibility } from '../engine/scheduler';
import ReviewScreen from '../screens/ReviewScreen';
import type { UserConstraints } from '../types';
import { summarizeReturnDrive } from '../utils/returnDriveSummary';
import { buildShareableParams } from '../utils/tripShare';

function makeOotyInputs(
  overrides: Partial<UserConstraints> = {}
): UserConstraints {
  return {
    departureDateTime: '2026-12-19T08:00',
    returnDeadlineDateTime: '2026-12-20T20:30',
    pace: 'balanced',
    perPersonBudgetINR: 6000,
    partySize: 2,
    drivingAdjustmentMinutes: 0,
    simulateDelayMinutes: 0,
    disabledActivityIds: [],
    selectedPitstopIds: [],
    ...overrides,
  };
}

function renderReviewText(destId: string, inputs: UserConstraints): string {
  const params = buildShareableParams(destId, inputs);
  const html = renderToStaticMarkup(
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
  );
  return html.replace(/<[^>]+>/g, '');
}

describe('Return drive summary helper and ReviewScreen label', () => {
  it('formats unbroken Ooty return drive as Day 2 return drive: 10:42 am–6:30 pm (7h 48m)', () => {
    const ooty = getDestination('ooty')!;
    const inputs = makeOotyInputs();
    const result = evaluateFeasibility(ooty, inputs);

    const summary = summarizeReturnDrive(result.timeline);
    expect(summary).toMatchObject({
      day: 2,
      drivingMinutes: 468,
      stopMinutes: 0,
      rangeText: '10:42 am–6:30 pm',
      durationText: '7h 48m',
      fullText: 'Day 2 return drive: 10:42 am–6:30 pm (7h 48m)',
    });

    const text = renderReviewText('ooty', inputs);
    expect(text).toContain('Day 2 return drive: 10:42 am–6:30 pm (7h 48m)');
  });

  it('spans first-to-last return DRIVE legs when a return pitstop splits the drive', () => {
    const ooty = getDestination('ooty')!;
    const inputs = makeOotyInputs({
      selectedPitstopIds: ['maddur-tiffanys', 'shivalli-channapatna'],
    });
    const result = evaluateFeasibility(ooty, inputs);

    const summary = summarizeReturnDrive(result.timeline);
    expect(summary).toMatchObject({
      day: 2,
      drivingMinutes: 468,
      stopMinutes: 35,
      rangeText: '10:42 am–7:05 pm',
      durationText: '7h 48m driving, plus 35m stop',
      fullText: 'Day 2 return drive: 10:42 am–7:05 pm (7h 48m driving, plus 35m stop)',
    });

    const text = renderReviewText('ooty', inputs);
    expect(text).toContain('Day 2 return drive: 10:42 am–7:05 pm (7h 48m driving, plus 35m stop)');
    expect(text).not.toContain('3:39–7:05 pm (3h 26m)');
  });

  it('excludes Day 1 outbound drives on single-day trips', () => {
    const mysuru = getDestination('mysuru')!;
    const inputs = makeOotyInputs({
      departureDateTime: '2026-12-19T06:00',
      returnDeadlineDateTime: '2026-12-19T22:00',
    });
    const result = evaluateFeasibility(mysuru, inputs);
    const summary = summarizeReturnDrive(result.timeline);
    const day1Drives = result.timeline.filter(t => t.day === 1 && t.category === 'DRIVE');

    expect(day1Drives.length).toBeGreaterThanOrEqual(2);
    expect(summary).not.toBeNull();
    expect(summary!.day).toBe(1);
    expect(summary!.endTime).toBe(result.homeArrivalTime);
    expect(summary!.startTime).toBe(day1Drives[1].startTime);
    expect(summary!.startTime).not.toBe(day1Drives[0].startTime);
    expect(summary!.drivingMinutes).toBe(result.inboundDriveMinutes);
  });

  it('returns null when timeline contains no DRIVE entries', () => {
    expect(summarizeReturnDrive([])).toBeNull();
  });

  it('matches engine homeArrivalTime and inboundDriveMinutes for every destination across 1 to 4 days', () => {
    const endDateByDays: Record<1 | 2 | 3 | 4, string> = {
      1: '2026-12-19',
      2: '2026-12-20',
      3: '2026-12-21',
      4: '2026-12-22',
    };

    let checked = 0;
    for (const dest of DESTINATIONS) {
      for (const days of [1, 2, 3, 4] as const) {
        const result = evaluateFeasibility(
          dest,
          makeOotyInputs({
            returnDeadlineDateTime: `${endDateByDays[days]}T20:30`,
          })
        );
        const returnDrives = result.timeline.filter(
          t => t.category === 'DRIVE' && /^Return\b/i.test(t.label)
        );
        if (returnDrives.length === 0) continue;

        const summary = summarizeReturnDrive(result.timeline);
        expect(summary).not.toBeNull();
        expect(summary!.endTime).toBe(result.homeArrivalTime);
        expect(summary!.drivingMinutes).toBe(result.inboundDriveMinutes);
        checked += 1;
      }
    }

    expect(checked).toBe(DESTINATIONS.length * 4);
  });
});
