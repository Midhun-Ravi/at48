import { describe, expect, it } from 'vitest';
import { getDestination } from '../data/destinations';
import { evaluateFeasibility } from '../engine/scheduler';
import type { UserConstraints } from '../types';
import { splitFreeTime } from '../utils/formatters';

const base: UserConstraints = {
  departureDateTime: '2027-01-02T08:00',
  returnDeadlineDateTime: '2027-01-03T20:30',
  pace: 'balanced',
  perPersonBudgetINR: 6000,
  partySize: 2,
  drivingAdjustmentMinutes: 0,
  simulateDelayMinutes: 0,
  disabledActivityIds: [],
};
const run = (id: string, over: Partial<UserConstraints> = {}) =>
  evaluateFeasibility(getDestination(id)!, { ...base, ...over });

describe('latest return departure', () => {
  it('separates trips that share the same 2h margin', () => {
    const mysuru = run('mysuru');
    const coorg = run('coorg-madikeri');
    expect(mysuru.returnDeadlineMarginMinutes).toBe(coorg.returnDeadlineMarginMinutes);
    expect(mysuru.latestReturnDepartureTime).toBe('2027-01-03T16:36');
    expect(coorg.latestReturnDepartureTime).toBe('2027-01-03T13:36');
  });

  it('moves earlier when the drive is longer', () => {
    // 30 extra minutes plus the 20% buffer
    expect(run('mysuru', { drivingAdjustmentMinutes: 30 }).latestReturnDepartureTime).toBe('2027-01-03T16:00');
  });

  it('is before the planned departure when the plan gets home late', () => {
    const late = run('ooty', { returnDeadlineDateTime: '2027-01-03T17:00' });
    expect(late.returnDeadlineMarginMinutes).toBeLessThan(0);
    expect(late.latestReturnDepartureTime < late.plannedReturnDepartureTime).toBe(true);
  });

  it('never suggests reaching Bandipur after the 21:00 closure', () => {
    const ooty = getDestination('ooty')!;
    const { inboundCheckpointOffsetMinutes, checkpointTraversalMinutes } = ooty.routeRestriction!;
    const r = run('ooty', { returnDeadlineDateTime: '2027-01-04T05:00' });
    const [h, m] = r.latestReturnDepartureTime.slice(11).split(':').map(Number);
    expect(h * 60 + m + inboundCheckpointOffsetMinutes + checkpointTraversalMinutes).toBeLessThanOrEqual(21 * 60);
  });

  it('splits free time from real free blocks and keeps the total', () => {
    const r = run('mysuru');
    const { daylightMinutes, eveningMinutes } = splitFreeTime(r);
    expect(daylightMinutes + eveningMinutes).toBe(r.destinationSlackMinutes);
    expect(eveningMinutes).toBeGreaterThanOrEqual(0);
  });
});
