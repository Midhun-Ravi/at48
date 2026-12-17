import { describe, it, expect } from 'vitest';
import { getDestination } from '../data/destinations';
import { evaluateFeasibility, parseIST } from '../engine/scheduler';
import type { UserConstraints } from '../types';

const ooty = getDestination('ooty')!;

function makeInput(
  days: 1 | 2 | 3 | 4,
  depTime: string,
  retTime: string
): UserConstraints {
  const depDate = '2026-12-12';
  const retDates: Record<1 | 2 | 3 | 4, string> = {
    1: '2026-12-12',
    2: '2026-12-13',
    3: '2026-12-14',
    4: '2026-12-15',
  };
  return {
    departureDateTime: `${depDate}T${depTime}`,
    returnDeadlineDateTime: `${retDates[days]}T${retTime}`,
    pace: 'balanced',
    perPersonBudgetINR: 25000,
    partySize: 2,
    drivingAdjustmentMinutes: 0,
    simulateDelayMinutes: 0,
    disabledActivityIds: [],
  };
}

function isInCurfewWindow(epochMs: number): boolean {
  const istMs = epochMs + 330 * 60_000;
  const hhmm = new Date(istMs).toISOString().slice(11, 16);
  return hhmm >= '21:00' || hhmm < '06:00';
}

function segmentOverlapsCurfew(
  legStartMs: number,
  offsetMin: number,
  traversalMin: number
): boolean {
  const crossingMs = legStartMs + offsetMin * 60_000;
  const lastMinuteMs = crossingMs + (traversalMin - 1) * 60_000;
  return isInCurfewWindow(crossingMs) || isInCurfewWindow(lastMinuteMs);
}

describe('Ooty Bandipur night curfew black-box contract', () => {
  it('Guard A: raises POTENTIAL_NIGHT_CURFEW advisory when computed outbound or return crossing/leaving falls inside 21:00-06:00 across 1-4 days', () => {
    const r = ooty.routeRestriction!;

    // Outbound curfew cases across 1, 2, 3, 4 days (17:00 -> crosses at 22:18 IST; 23:30 -> 04:48 IST)
    for (const days of [1, 2, 3, 4] as const) {
      const retTime = days === 1 ? '23:59' : '20:30';
      for (const dep of ['17:00', '23:30'] as const) {
        const res = evaluateFeasibility(ooty, makeInput(days, dep, retTime));
        const curfews = res.violations.filter(
          v => v.type === 'POTENTIAL_NIGHT_CURFEW'
        );
        expect(curfews.length).toBeGreaterThanOrEqual(1);
        expect(curfews.every(v => v.severity === 'ADVISORY')).toBe(true);
      }
    }

    // Inbound curfew case (1-day 10:30 am departure -> outbound clears 15:48-16:19;
    // arrival at 18:18 pushes return departure to 18:18 -> inbound crossing at 21:26 IST).
    // Multi-day (2-4d) plans clamp returnDeparture <= latestReturnDeparture (<= 16:11 when ret <= 23:59),
    // so only 1-day late arrivals reach an inbound curfew departure.
    const lateOneDay = evaluateFeasibility(ooty, makeInput(1, '10:30', '23:30'));
    const lateOutLeg = lateOneDay.timeline.find(
      t => t.day === 1 && t.label.startsWith('Drive to')
    )!;
    const lateRetLeg = lateOneDay.timeline.find(
      t => t.day === 1 && t.label.startsWith('Return to')
    )!;
    expect(
      segmentOverlapsCurfew(
        parseIST(lateOutLeg.startTime),
        r.outboundCheckpointOffsetMinutes,
        r.checkpointTraversalMinutes
      )
    ).toBe(false);
    expect(
      segmentOverlapsCurfew(
        parseIST(lateRetLeg.startTime),
        r.inboundCheckpointOffsetMinutes,
        r.checkpointTraversalMinutes
      )
    ).toBe(true);
    const inboundCurfews = lateOneDay.violations.filter(
      v => v.type === 'POTENTIAL_NIGHT_CURFEW'
    );
    expect(inboundCurfews).toHaveLength(1);
    expect(inboundCurfews[0].severity).toBe('ADVISORY');
    expect(inboundCurfews[0].message).toContain('Return');
  });

  // Recomputed under 318 / 188 / 31:
  // 15:00 -> crosses 20:18, leaves 20:49 (last minute 20:48 < 21:00 -> no advisory).
  // 15:30 -> crosses 20:48, leaves 21:19 (last minute 21:18 >= 21:00 -> advisory triggers).
  it('Clock boundary (2-day): 15:00 departure has NO outbound POTENTIAL_NIGHT_CURFEW, 15:30 departure DOES', () => {
    const clean1500 = evaluateFeasibility(ooty, makeInput(2, '15:00', '20:30'));
    expect(
      clean1500.violations.some(v => v.type === 'POTENTIAL_NIGHT_CURFEW')
    ).toBe(false);

    const warn1530 = evaluateFeasibility(ooty, makeInput(2, '15:30', '20:30'));
    const curfews = warn1530.violations.filter(
      v => v.type === 'POTENTIAL_NIGHT_CURFEW'
    );
    expect(curfews).toHaveLength(1);
    expect(curfews[0].severity).toBe('ADVISORY');
    expect(curfews[0].message).toContain('Outbound');
  });

  it('Guard B: 6:00, 7:00, 8:00 am departures with 8:30 pm return never overlap forest closure across 1-4 days', () => {
    const r = ooty.routeRestriction!;

    for (const days of [1, 2, 3, 4] as const) {
      for (const dep of ['06:00', '07:00', '08:00'] as const) {
        const res = evaluateFeasibility(ooty, makeInput(days, dep, '20:30'));
        const outDrive = res.timeline.find(
          t => t.day === 1 && t.label.startsWith('Drive to')
        )!;
        const retDrive = res.timeline.find(
          t => t.day === days && t.label.startsWith('Return to')
        )!;

        expect(
          segmentOverlapsCurfew(
            parseIST(outDrive.startTime),
            r.outboundCheckpointOffsetMinutes,
            r.checkpointTraversalMinutes
          )
        ).toBe(false);
        expect(
          segmentOverlapsCurfew(
            parseIST(retDrive.startTime),
            r.inboundCheckpointOffsetMinutes,
            r.checkpointTraversalMinutes
          )
        ).toBe(false);
        expect(
          res.violations.some(v => v.type === 'POTENTIAL_NIGHT_CURFEW')
        ).toBe(false);

        if (dep === '08:00' && days >= 2) {
          expect(isInCurfewWindow(parseIST(outDrive.startTime))).toBe(false);
          expect(isInCurfewWindow(parseIST(outDrive.endTime))).toBe(false);
          expect(isInCurfewWindow(parseIST(retDrive.startTime))).toBe(false);
          expect(isInCurfewWindow(parseIST(retDrive.endTime))).toBe(false);
        }
      }
    }
  });
});
