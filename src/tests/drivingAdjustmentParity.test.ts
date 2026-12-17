import { describe, expect, it } from 'vitest';
import { getDestination } from '../data/destinations';
import { evaluateFeasibility } from '../engine/scheduler';
import type { UserConstraints } from '../types';
import { buildShareableParams } from '../utils/tripShare';
import { applyTripDrivingAdjustment } from '../utils/tripUrlSync';

function makeInputs(drivingAdjustmentMinutes: number): UserConstraints {
  return {
    departureDateTime: '2026-12-19T08:00',
    returnDeadlineDateTime: '2026-12-20T20:30',
    pace: 'balanced',
    perPersonBudgetINR: 6000,
    partySize: 2,
    drivingAdjustmentMinutes,
    simulateDelayMinutes: 0,
    disabledActivityIds: [],
    selectedPitstopIds: [],
  };
}

describe('Driving adjustment parity across engine evaluation and URL sync (Commit C2)', () => {
  it('produces identical engine timelines and margins with and without destinationAdjustments across -60, 0, and +120 for Ooty and Mysuru', () => {
    for (const destId of ['ooty', 'mysuru'] as const) {
      const dest = getDestination(destId)!;
      for (const adj of [-60, 0, 120] as const) {
        const withoutDestAdj = makeInputs(adj);
        const withDestAdj: UserConstraints = {
          ...withoutDestAdj,
          destinationAdjustments: { [destId]: adj },
        };

        const r1 = evaluateFeasibility(dest, withoutDestAdj);
        const r2 = evaluateFeasibility(dest, withDestAdj);
        expect(r2).toEqual(r1);
      }
    }
  });

  it('writes both drivingAdjustmentMinutes and destinationAdjustments[destId] so buildShareableParams reflects Trip edits after Compare overrides', () => {
    const startingInputs: UserConstraints = {
      ...makeInputs(30),
      destinationAdjustments: { ooty: 30 },
    };

    const resetToZero = applyTripDrivingAdjustment(startingInputs, 'ooty', 0);
    expect(resetToZero.drivingAdjustmentMinutes).toBe(0);
    expect(resetToZero.destinationAdjustments?.ooty).toBe(0);
    expect(buildShareableParams('ooty', resetToZero).get('adj')).toBeNull();

    const raisedTo120 = applyTripDrivingAdjustment(resetToZero, 'ooty', 120);
    expect(raisedTo120.drivingAdjustmentMinutes).toBe(120);
    expect(raisedTo120.destinationAdjustments?.ooty).toBe(120);
    expect(buildShareableParams('ooty', raisedTo120).get('adj')).toBe('120');
  });
});
