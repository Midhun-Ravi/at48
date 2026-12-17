import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router';
import { describe, expect, it, vi } from 'vitest';

vi.mock('../components/TripMap', () => ({ default: () => null }));

import App, { upcomingWeekend } from '../App';
import InputScreen, {
  buildExampleTripPath,
  buildReturnTimeOptions,
  derivePlanningModeFromPartySize,
  validatePlanConstraints,
} from '../screens/InputScreen';
import { format12HourTime } from '../utils/formatters';
import { getDestination } from '../data/destinations';
import { evaluateFeasibility } from '../engine/scheduler';
import { parseShareableTrip } from '../utils/tripShare';
import type { UserConstraints } from '../types';

const SAMPLE_CONSTRAINTS: UserConstraints = {
  departureDateTime: '2026-12-12T08:00',
  returnDeadlineDateTime: '2026-12-13T20:30',
  pace: 'balanced',
  perPersonBudgetINR: 6000,
  partySize: 2,
  drivingAdjustmentMinutes: 0,
  simulateDelayMinutes: 0,
  disabledActivityIds: [],
  selectedPitstopIds: [],
  organizerName: '',
  planningMode: 'group',
  destinationAdjustments: {},
};

describe('P6-2 Merged Plan Flow & Clock Behaviour', () => {
  it('renders merged Plan at / with approved headline, supporting line, and single CTA (no destination cards or GPS)', () => {
    const html = renderToStaticMarkup(
      createElement(
        MemoryRouter,
        { initialEntries: ['/'] },
        createElement(App)
      )
    );

    const plainText = html.replace(/<!--[\s\S]*?-->|<[^>]+>/g, '').replace(/\s+/g, ' ');
    expect(plainText).toContain('Will you be back by Sunday?');
    expect(plainText).toContain(
      'Tell us when you leave and when you must be home. @48 checks the drive, a 20% traffic cushion and opening hours where known, before you go.'
    );
    expect(plainText).toContain('See results →');
    expect(plainText).toContain('See an example trip');
    expect(plainText).toContain('No account required · Free');
    expect(plainText).toContain('Return home by (IST)');
    expect(plainText).toContain('Adjust details (leave 8:00 am · budget ₹6,000/person)');

    expect(plainText).not.toContain('Step 1 of 4');
    expect(plainText).not.toContain('Four verified corridors');
    expect(plainText).not.toContain('Use current location');
    expect(plainText).not.toContain('Plan Weekend Road Trip');

    // Keep single <h1> on Plan, keep logo img + accessible link name, remove @48 text next to logo
    expect(html.match(/<h1\b/g)).toHaveLength(1);
    expect(html).toContain('alt="@48 Logo"');
    expect(html).not.toMatch(/<span[^>]*>\s*@48\s*<\/span>/);
  });

  it('keeps /plan route redirecting cleanly and preserves ?org= and ?mode= decoding in share URLs', () => {
    const appHtml = renderToStaticMarkup(
      createElement(
        MemoryRouter,
        { initialEntries: ['/plan'] },
        createElement(InputScreen, { inputs: SAMPLE_CONSTRAINTS, setInputs: () => {} })
      )
    );
    expect(appHtml).toContain('Will you be back by Sunday?');

    const parsedSolo = parseShareableTrip(
      'v=1&org=Ananya&mode=solo&dep=2026-12-12T08%3A00&ret=2026-12-13T20%3A30&budget=6000',
      'mysuru'
    );
    expect(parsedSolo.valid).toBe(true);
    if (parsedSolo.valid) {
      expect(parsedSolo.data.organizerName).toBe('Ananya');
      expect(parsedSolo.data.planningMode).toBe('solo');
    }

    expect(derivePlanningModeFromPartySize(1)).toBe('solo');
    expect(derivePlanningModeFromPartySize(2)).toBe('group');
    expect(derivePlanningModeFromPartySize(6)).toBe('group');
  });

  it('derives Return home by options from actual return date weekday in 30-min steps 4:00 pm–11:00 pm', () => {
    const sunOpts = buildReturnTimeOptions('2026-12-13T20:30');
    expect(sunOpts).toHaveLength(15);
    expect(sunOpts[0]).toEqual({ value: '16:00', label: 'Sun 4:00 pm' });
    expect(sunOpts.find(o => o.value === '20:30')).toEqual({ value: '20:30', label: 'Sun 8:30 pm' });
    expect(sunOpts[14]).toEqual({ value: '23:00', label: 'Sun 11:00 pm' });

    const monOpts = buildReturnTimeOptions('2026-12-14T20:30');
    expect(monOpts[0].label).toBe('Mon 4:00 pm');
    expect(monOpts.find(o => o.value === '20:30')?.label).toBe('Mon 8:30 pm');

    const satOpts = buildReturnTimeOptions('2026-12-12T20:30');
    expect(satOpts[0].label).toBe('Sat 4:00 pm');
    expect(format12HourTime('08:00')).toBe('8:00 am');
    expect(format12HourTime('20:30')).toBe('8:30 pm');
  });

  it('computes dynamic next-weekend example trip URL across Fri, Sat, Sun, and IST/UTC midnight boundary', () => {
    const cases: Array<{ label: string; isoUtc: string; expectedDep: string; expectedRet: string }> = [
      {
        label: 'Friday afternoon IST (Dec 11 15:00 IST = 09:30Z)',
        isoUtc: '2026-12-11T09:30:00Z',
        expectedDep: '2026-12-12T08:00',
        expectedRet: '2026-12-13T20:30',
      },
      {
        label: 'IST/UTC midnight boundary: 23:30 IST Fri Dec 11 (18:00Z)',
        isoUtc: '2026-12-11T18:00:00Z',
        expectedDep: '2026-12-12T08:00',
        expectedRet: '2026-12-13T20:30',
      },
      {
        label: 'IST/UTC midnight boundary: 00:30 IST Sat Dec 12 (still Dec 11 19:00Z in UTC!)',
        isoUtc: '2026-12-11T19:00:00Z',
        expectedDep: '2026-12-12T08:00',
        expectedRet: '2026-12-13T20:30',
      },
      {
        label: 'Saturday after 08:00 IST advances to next weekend (Dec 12 10:00 IST = 04:30Z)',
        isoUtc: '2026-12-12T04:30:00Z',
        expectedDep: '2026-12-19T08:00',
        expectedRet: '2026-12-20T20:30',
      },
      {
        label: 'Sunday morning IST picks upcoming Saturday (Dec 13 10:00 IST = 04:30Z)',
        isoUtc: '2026-12-13T04:30:00Z',
        expectedDep: '2026-12-19T08:00',
        expectedRet: '2026-12-20T20:30',
      },
    ];

    const mysuru = getDestination('mysuru')!;
    for (const c of cases) {
      const nowMs = Date.parse(c.isoUtc);
      const [dep, ret] = upcomingWeekend(nowMs);
      expect(dep, c.label).toBe(c.expectedDep);
      expect(ret, c.label).toBe(c.expectedRet);

      const urlPath = buildExampleTripPath(nowMs);
      expect(urlPath.startsWith('/schedule/mysuru?'), c.label).toBe(true);
      const query = urlPath.split('?')[1];
      const parsed = parseShareableTrip(query, 'mysuru');
      expect(parsed.valid, c.label).toBe(true);
      if (parsed.valid) {
        expect(parsed.data.isGuestView).toBe(true);
        expect(parsed.data.organizerName).toBe('');
        expect(parsed.data.inputs.departureDateTime).toBe(c.expectedDep);
        expect(parsed.data.inputs.returnDeadlineDateTime).toBe(c.expectedRet);
        const res = evaluateFeasibility(mysuru, parsed.data.inputs);
        expect(res.rating).toBe('Comfortable');
      }
    }
  });

  it('rejects 5+ calendar dates with exact approved message', () => {
    expect(() =>
      validatePlanConstraints({
        ...SAMPLE_CONSTRAINTS,
        departureDateTime: '2026-12-12T08:00',
        returnDeadlineDateTime: '2026-12-16T20:30',
      })
    ).toThrow('Trips covering 5 or more calendar dates are outside what @48 can plan today.');

    expect(() =>
      validatePlanConstraints({
        ...SAMPLE_CONSTRAINTS,
        departureDateTime: '2026-12-12T20:00',
        returnDeadlineDateTime: '2026-12-12T18:00',
      })
    ).toThrow('Return time must be after departure time in Indian Standard Time (IST).');
  });
});
